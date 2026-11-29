(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  /**
   * Data-driven Projectile entity.
   * Supports fixed-velocity energy bolts, thrust-accelerated ordnance (rockets),
   * splash detonations, and optional Phase 5 gravity well deflection.
   */
  class Projectile {
    constructor(config) {
      this.owner = config.owner;
      this.team = config.team;
      this.weapon = config.weapon;

      this.x = config.x;
      this.y = config.y;
      this.prevX = config.x;
      this.prevY = config.y;

      this.angle = config.angle;
      this.speed = config.weapon.projectileSpeed;
      this.vx = Math.cos(this.angle) * this.speed + (config.inheritVx || 0);
      this.vy = Math.sin(this.angle) * this.speed + (config.inheritVy || 0);

      // Update facing angle to match actual velocity vector
      this.angle = Math.atan2(this.vy, this.vx);
      this.mass = config.weapon.category === 'ordnance' ? 6 : 1;

      this.radius = config.weapon.projectileRadius;
      this.distanceTraveled = 0;
      this.maxRange = config.weapon.range;
      this.age = 0;
      this.alive = true;

      // Trail breadcrumb history for readable visual tracers
      this.trail = [{ x: this.x, y: this.y }];
      this.trailSampleTimer = 0;
      this.smokeTimer = 0;
    }

    update(dt, effects, gravitySources) {
      if (!this.alive) return;

      this.prevX = this.x;
      this.prevY = this.y;
      this.age += dt;

      // Rocket motor acceleration along current travel heading
      if (this.weapon.projectileAccel > 0) {
        const curSpeed = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
        if (curSpeed < this.weapon.maxProjectileSpeed) {
          const dirX = curSpeed > 0.001 ? this.vx / curSpeed : Math.cos(this.angle);
          const dirY = curSpeed > 0.001 ? this.vy / curSpeed : Math.sin(this.angle);
          this.vx += dirX * this.weapon.projectileAccel * dt;
          this.vy += dirY * this.weapon.projectileAccel * dt;
        }
      }

      // Phase 5 hook: planetary gravity bends projectile trajectories
      if (gravitySources && gravitySources.length > 0) {
        for (let i = 0; i < gravitySources.length; i++) {
          const well = gravitySources[i];
          const dx = well.x - this.x;
          const dy = well.y - this.y;
          const rSq = dx * dx + dy * dy;
          if (rSq > well.radius * well.radius) {
            const r = Math.sqrt(rSq);
            const accel = (well.gravityConstant * well.mass) / rSq;
            this.vx += (dx / r) * accel * dt;
            this.vy += (dy / r) * accel * dt;
          }
        }
      }

      const stepX = this.vx * dt;
      const stepY = this.vy * dt;
      this.x += stepX;
      this.y += stepY;
      this.angle = Math.atan2(this.vy, this.vx);
      this.distanceTraveled += Math.sqrt(stepX * stepX + stepY * stepY);

      // Record trail samples
      this.trailSampleTimer += dt;
      if (this.trailSampleTimer >= 0.016) {
        this.trailSampleTimer = 0;
        this.trail.push({ x: this.x, y: this.y });
        const maxPoints = this.weapon.trailStyle === 'rocket' ? 14 : 8;
        if (this.trail.length > maxPoints) {
          this.trail.shift();
        }
      }

      // Rocket exhaust particles for high visibility
      if (this.weapon.trailStyle === 'rocket' && effects) {
        this.smokeTimer += dt;
        if (this.smokeTimer >= 0.025) {
          this.smokeTimer = 0;
          const tailX = this.x - Math.cos(this.angle) * (this.weapon.projectileLength * 0.5);
          const tailY = this.y - Math.sin(this.angle) * (this.weapon.projectileLength * 0.5);
          effects.spawnRocketTrail(tailX, tailY, this.angle + Math.PI);
        }
      }

      if (this.distanceTraveled >= this.maxRange) {
        this.alive = false;
      }
    }

    /** Swept segment-vs-circle intersection against a target ship */
    checkHitShip(ship) {
      if (!this.alive || !ship.alive || ship.team === this.team) return false;
      // Use shield radius if shield is active and hit is within front arc, else hull radius
      const hitRadius = ship.body.radius + this.radius;
      const dSq = HB.Math.pointToSegmentDistSq(
        ship.body.x,
        ship.body.y,
        this.prevX,
        this.prevY,
        this.x,
        this.y
      );
      if (dSq <= hitRadius * hitRadius) {
        return true;
      }

      // Check front shield intercept slightly ahead of hull when shield is raised
      if (ship.shieldActive) {
        const shieldHitRadius = ship.def.shieldRadius + this.radius;
        if (dSq <= shieldHitRadius * shieldHitRadius) {
          const hitArc = ship.classifyHitArc(this.x, this.y);
          if (hitArc === 'FRONT') {
            return true;
          }
        }
      }

      return false;
    }
  }

  HB.Projectile = Projectile;
})(window);
