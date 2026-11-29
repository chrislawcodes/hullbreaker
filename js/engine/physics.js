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

      this.mass = Math.max(0.001, config.mass || 100);
      this.invMass = 1 / this.mass;
      this.radius = config.radius || 20;

      // Gentle linear space-arcade drag coefficient (F_drag = -linearDrag * mass * v)
      // Keeps high-drift momentum while providing readable tactical top speed.
      this.linearDrag = config.linearDrag !== undefined ? config.linearDrag : 0.75;

      // Rotational dynamics with inertia
      this.angle = config.angle || 0;
      this.angularVelocity = config.angularVelocity || 0;
      this.angularAccel = 0;
      this.maxTurnRate = config.maxTurnRate || 2.6;
      this.angularDrag = config.angularDrag !== undefined ? config.angularDrag : 5.5;
    }

    /** Accumulate a continuous force vector (Newtons / world force units) */
    applyForce(fx, fy) {
      this.fx += fx;
      this.fy += fy;
    }

    /** Apply an instantaneous momentum change (J = m * dv) */
    applyImpulse(ix, iy) {
      this.vx += ix * this.invMass;
      this.vy += iy * this.invMass;
    }

    /** Accumulate rotational acceleration (rad/s^2) */
    applyAngularAccel(alpha) {
      this.angularAccel += alpha;
    }

    getSpeed() {
      return Math.sqrt(this.vx * this.vx + this.vy * this.vy);
    }

    /**
     * Semi-implicit Euler integration of forces -> acceleration -> velocity -> position.
     * Optional gravitySources array is accepted for Phase 5 planetary gravity wells.
     */
    integrate(dt, gravitySources) {
      // Phase 5 hook: Newtonian gravity wells applied cleanly as forces
      if (gravitySources && gravitySources.length > 0) {
        for (let i = 0; i < gravitySources.length; i++) {
          const well = gravitySources[i];
          const dx = well.x - this.x;
          const dy = well.y - this.y;
          const rSq = dx * dx + dy * dy;
          const minR = well.radius + this.radius;
          if (rSq > minR * minR) {
            const r = Math.sqrt(rSq);
            const forceMag = (well.gravityConstant * well.mass * this.mass) / rSq;
            this.fx += (dx / r) * forceMag;
            this.fy += (dy / r) * forceMag;
          }
        }
      }

      // Linear space-drag as a genuine opposing force proportional to velocity & mass
      if (this.linearDrag > 0) {
        this.fx += -this.vx * this.linearDrag * this.mass;
        this.fy += -this.vy * this.linearDrag * this.mass;
      }

      // F = m * a => a = F / m
      this.ax = this.fx * this.invMass;
      this.ay = this.fy * this.invMass;

      // Integrate linear velocity and position (unbounded world space)
      this.vx += this.ax * dt;
      this.vy += this.ay * dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;

      // Rotational integration with damping so turning has weight
      const netAlpha = this.angularAccel - this.angularVelocity * this.angularDrag;
      this.angularVelocity += netAlpha * dt;
      this.angularVelocity = HB.Math.clamp(
        this.angularVelocity,
        -this.maxTurnRate,
        this.maxTurnRate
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

  HB.Physics = {
    PhysicsBody,
    resolveCircleCollision
  };
})(window);
