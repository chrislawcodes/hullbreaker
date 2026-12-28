(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  /**
   * Strictly force-based 2D Newtonian rigid body.
   * All propulsion, drag, recoil, knockback, and future Phase 5 planetary gravity
   * act exclusively through applyForce / applyImpulse so mass scaling from Fighters
   * (~100) to Dreadnoughts (~100,000) works naturally without special cases.
   */
  class PhysicsBody {
    constructor(config) {
      this.x = config.x || 0;
      this.y = config.y || 0;
      this.vx = config.vx || 0;
      this.vy = config.vy || 0;
      this.ax = 0;
      this.ay = 0;

      // Force accumulator cleared after each fixed integration step
      this.fx = 0;
      this.fy = 0;

      if (config.mass === Infinity || config.mass === 0 && config.isStatic) {
        this.mass = Infinity;
        this.invMass = 0;
      } else {
        this.mass = Math.max(0.001, config.mass || 100);
        this.invMass = 1 / this.mass;
      }
      this.radius = config.radius || 20;

      // Low coasting linear drag (F_drag = -linearDrag * mass * v) preserves real space glide momentum.
      this.linearDrag = config.linearDrag !== undefined ? config.linearDrag : 0.24;

      // Soft cruise-speed governor: gentle opposing drag applied ONLY to speed exceeding activeSpeedCap.
      this.maxCruiseSpeed = config.maxCruiseSpeed !== undefined ? config.maxCruiseSpeed : Infinity;
      this.maxBoostSpeed = config.maxBoostSpeed !== undefined ? config.maxBoostSpeed : Infinity;
      this.overspeedDrag = config.overspeedDrag !== undefined ? config.overspeedDrag : 2.8;
      this.activeSpeedCap = this.maxCruiseSpeed;

      // Rotational dynamics with inertia
      this.angle = config.angle || 0;
      this.angularVelocity = config.angularVelocity || 0;
      this.angularAccel = 0;
      this.maxTurnRate = config.maxTurnRate || 2.6;
      this.angularDrag = config.angularDrag !== undefined ? config.angularDrag : 5.5;
    }

    /** Accumulate a continuous force vector (Newtons / world force units) */
    applyForce(fx, fy) {
      if (this.invMass === 0) return;
      this.fx += fx;
      this.fy += fy;
    }

    /** Apply an instantaneous momentum change (J = m * dv) */
    applyImpulse(ix, iy) {
      if (this.invMass === 0) return;
      this.vx += ix * this.invMass;
      this.vy += iy * this.invMass;
    }

    /** Accumulate rotational acceleration (rad/s^2) */
    applyAngularAccel(alpha) {
      this.angularAccel += alpha;
    }

    /** Apply an instantaneous rotational spin kick (rad/s), e.g., from Repulsor Wave */
    applyAngularImpulse(deltaOmega) {
      if (this.invMass === 0) return;
      const hardCap = this.maxTurnRate * 2.4;
      this.angularVelocity = HB.Math.clamp(
        this.angularVelocity + deltaOmega,
        -hardCap,
        hardCap
      );
    }

    getSpeed() {
      return Math.sqrt(this.vx * this.vx + this.vy * this.vy);
    }

    /**
     * Semi-implicit Euler integration of forces -> acceleration -> velocity -> position.
     * Optional gravitySources array is accepted for Phase 6 planetary gravity wells.
     */
    integrate(dt, gravitySources) {
      // Immovable static bodies (e.g., Giant Monolith asteroids) only rotate cleanly
      if (this.invMass === 0) {
        if (Math.abs(this.angularVelocity) > 1e-6) {
          this.angle = HB.Math.normalizeAngle(this.angle + this.angularVelocity * dt);
        }
        this.fx = 0;
        this.fy = 0;
        this.angularAccel = 0;
        return;
      }

      // Phase 6 Planetary gravity wells applied cleanly as forces (delegates to Planet.getGravityAccelAt when available)
      if (gravitySources && gravitySources.length > 0) {
        const g = accumulateGravity(this.x, this.y, gravitySources, 1, true, _bodyGravScratch);
        this.fx += g.ax * this.mass;
        this.fy += g.ay * this.mass;
      }

      // 1. Near-vacuum coasting linear drag (preserves ~95%+ speed over 5s when cutting engines)
      if (this.linearDrag > 0) {
        this.fx += -this.vx * this.linearDrag * this.mass;
        this.fy += -this.vy * this.linearDrag * this.mass;
      }

      // 2. Clean cruise-speed governor above activeSpeedCap:
      //    - Prevents forward thrust from running away past maxCruiseSpeed under near-vacuum space drift
      //    - Preserves 100% of perpendicular thrust so ships carve true Newtonian drift arcs at full speed
      //    - Gently decays post-boost overspeed back down to cruise for smooth slingshot glides
      const cap = this.activeSpeedCap !== undefined ? this.activeSpeedCap : this.maxCruiseSpeed;
      if (isFinite(cap) && cap > 0) {
        const speed = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
        if (speed > cap) {
          const vxHat = this.vx / speed;
          const vyHat = this.vy / speed;
          const fAlongV = this.fx * vxHat + this.fy * vyHat;
          if (fAlongV > 0) {
            this.fx -= vxHat * fAlongV;
            this.fy -= vyHat * fAlongV;
          }
          if (this.overspeedDrag > 0) {
            const excess = speed - cap;
            const oppMag = excess * this.overspeedDrag * this.mass;
            this.fx += -vxHat * oppMag;
            this.fy += -vyHat * oppMag;
          }
        }
      }

      // F = m * a => a = F / m
      this.ax = this.fx * this.invMass;
      this.ay = this.fy * this.invMass;

      // Integrate linear velocity and position (unbounded world space)
      this.vx += this.ax * dt;
      this.vy += this.ay * dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;

      // Rotational integration with damping so turning has weight while external spin kicks damp cleanly
      const turnCap =
        this.activeMaxTurnRate !== undefined && this.activeMaxTurnRate > 0
          ? this.activeMaxTurnRate
          : this.maxTurnRate;
      const prevAbsOmega = Math.abs(this.angularVelocity);
      const netAlpha = this.angularAccel - this.angularVelocity * this.angularDrag;
      this.angularVelocity += netAlpha * dt;
      const effectiveCap = Math.min(Math.max(turnCap, prevAbsOmega), this.maxTurnRate * 2.4);
      this.angularVelocity = HB.Math.clamp(
        this.angularVelocity,
        -effectiveCap,
        effectiveCap
      );
      this.angle = HB.Math.normalizeAngle(this.angle + this.angularVelocity * dt);

      // Clear accumulators for next frame
      this.fx = 0;
      this.fy = 0;
      this.angularAccel = 0;
    }
  }

  /**
   * Resolve circle-circle ship collision using mass-weighted impulse exchange.
   * Ensures fighters bounce off heavier ships naturally in future phases.
   */
  function resolveCircleCollision(bodyA, bodyB, restitution) {
    const dx = bodyB.x - bodyA.x;
    const dy = bodyB.y - bodyA.y;
    const minDist = bodyA.radius + bodyB.radius;
    const distSq = dx * dx + dy * dy;

    if (distSq >= minDist * minDist || distSq <= 1e-8) {
      return null;
    }

    const dist = Math.sqrt(distSq);
    const nx = dx / dist;
    const ny = dy / dist;
    const overlap = minDist - dist;

    // Positional separation weighted by inverse mass
    const totalInvMass = bodyA.invMass + bodyB.invMass;
    if (totalInvMass <= 0) return null;

    const correctionA = overlap * (bodyA.invMass / totalInvMass);
    const correctionB = overlap * (bodyB.invMass / totalInvMass);
    bodyA.x -= nx * correctionA;
    bodyA.y -= ny * correctionA;
    bodyB.x += nx * correctionB;
    bodyB.y += ny * correctionB;

    // Relative velocity along collision normal
    const rvx = bodyB.vx - bodyA.vx;
    const rvy = bodyB.vy - bodyA.vy;
    const velAlongNormal = rvx * nx + rvy * ny;

    // Only apply impulse if moving toward each other
    if (velAlongNormal < 0) {
      const e = restitution !== undefined ? restitution : 0.45;
      const j = (-(1 + e) * velAlongNormal) / totalInvMass;
      const ix = j * nx;
      const iy = j * ny;
      bodyA.applyImpulse(-ix, -iy);
      bodyB.applyImpulse(ix, iy);

      return {
        x: bodyA.x + nx * bodyA.radius,
        y: bodyA.y + ny * bodyA.radius,
        impactSpeed: -velAlongNormal
      };
    }

    return null;
  }

  const _polyClosestScratch = { x: 0, y: 0, distSq: Infinity, edgeIndex: -1 };

  /**
   * Resolve circle-vs-polygon collision (convex or concave) using a fast bounding-circle
   * broadphase and exact closest-boundary-point narrowphase with mass-weighted impulse exchange.
   */
  function resolveCirclePolygonCollision(circleBody, polyBody, worldPoly, boundingRadius, restitution) {
    if (!worldPoly || worldPoly.length < 3) {
      return resolveCircleCollision(circleBody, polyBody, restitution);
    }

    const r = circleBody.radius;
    const bR = boundingRadius > 0 ? boundingRadius : polyBody.radius;
    const maxD = r + bR;
    const bdx = polyBody.x - circleBody.x;
    const bdy = polyBody.y - circleBody.y;
    if (bdx * bdx + bdy * bdy >= maxD * maxD) {
      return null;
    }

    const inside = HB.Math.pointInPolygon(circleBody.x, circleBody.y, worldPoly);
    const cp = HB.Math.closestPointOnPolygon(circleBody.x, circleBody.y, worldPoly, _polyClosestScratch);
    if (!inside && cp.distSq >= r * r) {
      return null;
    }

    const totalInvMass = circleBody.invMass + polyBody.invMass;
    if (totalInvMass <= 0) return null;

    const dist = Math.sqrt(cp.distSq);
    let nx;
    let ny;
    let overlap;

    if (inside) {
      overlap = r + dist;
      if (dist > 1e-6) {
        nx = -(cp.x - circleBody.x) / dist;
        ny = -(cp.y - circleBody.y) / dist;
      } else {
        const cLen = Math.hypot(bdx, bdy);
        nx = cLen > 1e-6 ? bdx / cLen : 1;
        ny = cLen > 1e-6 ? bdy / cLen : 0;
      }
    } else {
      overlap = r - dist;
      if (dist > 1e-6) {
        nx = (cp.x - circleBody.x) / dist;
        ny = (cp.y - circleBody.y) / dist;
      } else {
        const cLen = Math.hypot(bdx, bdy);
        nx = cLen > 1e-6 ? bdx / cLen : 1;
        ny = cLen > 1e-6 ? bdy / cLen : 0;
      }
    }

    const correctionA = overlap * (circleBody.invMass / totalInvMass);
    const correctionB = overlap * (polyBody.invMass / totalInvMass);
    circleBody.x -= nx * correctionA;
    circleBody.y -= ny * correctionA;
    polyBody.x += nx * correctionB;
    polyBody.y += ny * correctionB;

    const rvx = polyBody.vx - circleBody.vx;
    const rvy = polyBody.vy - circleBody.vy;
    const velAlongNormal = rvx * nx + rvy * ny;

    if (velAlongNormal < 0) {
      const e = restitution !== undefined ? restitution : 0.45;
      const j = (-(1 + e) * velAlongNormal) / totalInvMass;
      const ix = j * nx;
      const iy = j * ny;
      circleBody.applyImpulse(-ix, -iy);
      polyBody.applyImpulse(ix, iy);

      return {
        x: cp.x,
        y: cp.y,
        impactSpeed: -velAlongNormal
      };
    }

    return null;
  }

  const _bodyGravScratch = { ax: 0, ay: 0 };
  const _wellGravScratch = { ax: 0, ay: 0, mag: 0, dirX: 0, dirY: 1, dist: 0, altitude: 0 };

  /**
   * Accumulate gravitational acceleration at world point (x, y) from gravitySources.
   * When allowWellMethod is true (default), delegates to well.getGravityAccelAt(x, y, _wellGravScratch) when present;
   * otherwise uses the inverse-square formula (well.gravityConstant * well.mass) / rSq outside radius * 0.5.
   * Optional `out` object is mutated in place to avoid per-tick allocations.
   */
  function accumulateGravity(x, y, gravitySources, factor, allowWellMethod, out) {
    let ax = 0;
    let ay = 0;
    const target = out || { ax: 0, ay: 0 };
    if (!gravitySources || gravitySources.length === 0) {
      target.ax = 0;
      target.ay = 0;
      return target;
    }
    const f = factor !== undefined ? factor : 1;
    const useWell = allowWellMethod !== undefined ? Boolean(allowWellMethod) : true;
    for (let i = 0; i < gravitySources.length; i++) {
      const well = gravitySources[i];
      if (useWell && typeof well.getGravityAccelAt === 'function') {
        const g = well.getGravityAccelAt(x, y, _wellGravScratch);
        ax += g.ax * f;
        ay += g.ay * f;
      } else {
        const dx = well.x - x;
        const dy = well.y - y;
        const rSq = dx * dx + dy * dy;
        const minR = well.radius * 0.5;
        if (rSq > minR * minR) {
          const r = Math.sqrt(rSq);
          const accel = ((well.gravityConstant * well.mass) / rSq) * f;
          ax += (dx / r) * accel;
          ay += (dy / r) * accel;
        }
      }
    }
    target.ax = ax;
    target.ay = ay;
    return target;
  }

  HB.Physics = {
    PhysicsBody,
    resolveCircleCollision,
    resolveCirclePolygonCollision,
    accumulateGravity
  };
})(window);
