(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  /**
   * Data-driven Projectile entity.
   * Supports:
   * - Constant-velocity Plasma bolts & Railgun hypervelocity lances
   * - Two-Stage Salvo Rockets (slow pod drop -> booster ignition flash & hard acceleration)
   * - Robotech-style Swirling Swarm Missiles (sinusoidal weave + bounded homing, shootable mid-flight)
   * - Optional Phase 6 gravity well deflection
   */
  class Projectile {
    constructor(config) {
      this.owner = config.owner;
      this.team = config.team;
      this.weapon = config.weapon;
      this.target = config.target || null;

      this.x = config.x;
      this.y = config.y;
      this.prevX = config.x;
      this.prevY = config.y;

      this.launchAngle = config.angle;
      this.angle = config.angle;
      this.speed = config.weapon.projectileSpeed;
      this.vx = Math.cos(this.angle) * this.speed + (config.inheritVx || 0);
      this.vy = Math.sin(this.angle) * this.speed + (config.inheritVy || 0);
      this.angle = Math.atan2(this.vy, this.vx);

      this.mass = config.weapon.category === 'ordnance' || config.weapon.category === 'missile' ? 6 : 1;
      this.radius = config.weapon.projectileRadius;
      this.distanceTraveled = 0;
      this.maxRange = config.weapon.range;
      this.maxLifetime = config.weapon.maxLifetime || 4.0;
      this.age = 0;
      this.alive = true;

      // Two-stage rocket ignition state (starts false when ignitionDelay > 0)
      this.ignited = !(config.weapon.ignitionDelay > 0);

      // Unique per-missile swirl phase so a 4-missile Robotech salvo weaves in intersecting arcs
      this.swirlPhase =
        config.swirlPhase !== undefined ? config.swirlPhase : Math.random() * HB.Math.TWO_PI;
      this.swirlSign = config.swirlSign !== undefined ? config.swirlSign : Math.random() < 0.5 ? 1 : -1;

      this.trail = [{ x: this.x, y: this.y }];
      this.trailSampleTimer = 0;
      this.smokeTimer = 0;
    }

    isInterceptable() {
      return Boolean(this.weapon.interceptable);
    }

    update(dt, effects, gravitySources, audio, camera) {
      if (!this.alive) return;

      this.prevX = this.x;
      this.prevY = this.y;
      this.age += dt;

      // 1. Two-Stage Rocket Booster Ignition (slow cold-launch drop -> explosive acceleration)
      if (!this.ignited && this.age >= (this.weapon.ignitionDelay || 0)) {
        this.ignited = true;
        // Align booster burn cleanly along launch heading with a crisp speed kick
        const curSpd = Math.hypot(this.vx, this.vy);
        const kickSpd = Math.max(curSpd, this.weapon.projectileSpeed * 1.45);
        this.vx = Math.cos(this.launchAngle) * kickSpd;
        this.vy = Math.sin(this.launchAngle) * kickSpd;
        this.angle = this.launchAngle;

        if (effects) {
          const tailX = this.x - Math.cos(this.angle) * (this.weapon.projectileLength * 0.45);
          const tailY = this.y - Math.sin(this.angle) * (this.weapon.projectileLength * 0.45);
          effects.spawnRocketIgnitionFlash(tailX, tailY, this.angle + Math.PI);
        }
        if (audio) {
          audio.playRocketIgnition(
            this.owner ? this.owner.def.scale : 1,
            this.x,
            this.y,
            camera
          );
        }
      }

      // 2. Robotech-Style Swirling Homing Guidance
      if (
        this.weapon.homingTurnRate > 0 &&
        this.age >= (this.weapon.homingDelay || 0) &&
        this.target &&
        this.target.alive
      ) {
        const curSpeed = Math.max(1, Math.sqrt(this.vx * this.vx + this.vy * this.vy));
        const curAngle = Math.atan2(this.vy, this.vx);

        const distToTarget = HB.Math.dist(this.x, this.y, this.target.body.x, this.target.body.y);
        const leadT = HB.Math.clamp(distToTarget / Math.max(curSpeed, 180), 0, 0.5);
        const aimX = this.target.body.x + this.target.body.vx * leadT * 0.45;
        const aimY = this.target.body.y + this.target.body.vy * leadT * 0.45;

        let desiredAngle = Math.atan2(aimY - this.y, aimX - this.x);

        // Layer sinusoidal Robotech corkscrew weave that tapers gracefully near impact
        if (this.weapon.swirlAmplitude > 0) {
          const distTaper = HB.Math.clamp((distToTarget - 65) / 190, 0.14, 1.0);
          const swirlOffset =
            Math.sin(this.age * (this.weapon.swirlFrequency || 5.2) + this.swirlPhase) *
            this.weapon.swirlAmplitude *
            distTaper *
            this.swirlSign;
          desiredAngle = HB.Math.normalizeAngle(desiredAngle + swirlOffset);
        }

        const delta = HB.Math.angleDelta(curAngle, desiredAngle);
        const maxTurn = this.weapon.homingTurnRate * dt;
        const newAngle = curAngle + HB.Math.clamp(delta, -maxTurn, maxTurn);

        this.vx = Math.cos(newAngle) * curSpeed;
        this.vy = Math.sin(newAngle) * curSpeed;
      }

      // 3. Motor Acceleration (only after Stage-2 ignition for Two-Stage Rockets!)
      if (this.ignited && this.weapon.projectileAccel > 0) {
        const curSpeed = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
        if (curSpeed < this.weapon.maxProjectileSpeed) {
          const dirX = curSpeed > 0.001 ? this.vx / curSpeed : Math.cos(this.angle);
          const dirY = curSpeed > 0.001 ? this.vy / curSpeed : Math.sin(this.angle);
          const nextSpeed = Math.min(
            this.weapon.maxProjectileSpeed,
            curSpeed + this.weapon.projectileAccel * dt
          );
          this.vx = dirX * nextSpeed;
          this.vy = dirY * nextSpeed;
        }
      }

      // 4. Phase 6 hook: planetary gravity bends projectile trajectories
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

      // Record trail samples (long curving smoke ribbons for Swarm Missiles & Railgun wakes)
      this.trailSampleTimer += dt;
      if (this.trailSampleTimer >= 0.014) {
        this.trailSampleTimer = 0;
        this.trail.push({ x: this.x, y: this.y });
        const maxPoints =
          this.weapon.trailStyle === 'swarm'
            ? 28
            : this.weapon.trailStyle === 'rail'
              ? 20
              : this.weapon.trailStyle === 'rocket'
                ? 18
                : 8;
        if (this.trail.length > maxPoints) {
          this.trail.shift();
        }
      }

      // Exhaust & contrail particles
      if (effects && (this.weapon.trailStyle === 'rocket' || this.weapon.trailStyle === 'swarm')) {
        this.smokeTimer += dt;
        const interval = this.weapon.trailStyle === 'rocket' ? (this.ignited ? 0.018 : 0.055) : 0.022;
        if (this.smokeTimer >= interval) {
          this.smokeTimer = 0;
          const tailX = this.x - Math.cos(this.angle) * (this.weapon.projectileLength * 0.5);
          const tailY = this.y - Math.sin(this.angle) * (this.weapon.projectileLength * 0.5);
          if (this.weapon.trailStyle === 'swarm') {
            effects.spawnSwarmContrail(tailX, tailY, this.angle + Math.PI, this.weapon.color);
          } else {
            effects.spawnRocketTrail(tailX, tailY, this.angle + Math.PI, this.ignited);
          }
        }
      }

      if (this.distanceTraveled >= this.maxRange || this.age >= this.maxLifetime) {
        this.alive = false;
      }
    }

    /** Check if this projectile shoots down an opposing interceptable Swarm Missile */
    checkInterceptMissile(missile) {
      if (!this.alive || !missile.alive || this.team === missile.team) return false;
      if (!missile.isInterceptable() || this.isInterceptable()) return false;

      const hitR = (missile.weapon.interceptRadius || 14) + this.radius;
      const dSq = HB.Math.pointToSegmentDistSq(
        missile.x,
        missile.y,
        this.prevX,
        this.prevY,
        this.x,
        this.y
      );
      return dSq <= hitR * hitR;
    }

    /** Swept segment-vs-circle intersection against a target ship */
    checkHitShip(ship) {
      if (!this.alive || !ship.alive || ship.team === this.team) return false;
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
