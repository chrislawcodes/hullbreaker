(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  /**
   * Modular Warship Entity.
   * Built strictly on PhysicsBody force accumulation, Unified Reactor Energy,
   * directional Front Shield & Side/Rear armor arcs, and data-driven weapon slots.
   */
  class Ship {
    constructor(config) {
      this.id = config.id;
      this.name = config.name || 'Fighter';
      this.team = config.team || 'player';
      this.isPlayer = Boolean(config.isPlayer);
      this.def = HB.Data.getShipDef(config.shipDefId || 'fighter_mk1');

      this.colors = config.colors || {
        hull: '#dce6f2',
        trim: '#4cc9f0',
        engine: '#4cc9f0',
        shield: '#4cc9f0'
      };

      // Force-based rigid body
      this.body = new HB.Physics.PhysicsBody({
        x: config.x || 0,
        y: config.y || 0,
        vx: config.vx || 0,
        vy: config.vy || 0,
        angle: config.angle || 0,
        mass: this.def.mass,
        radius: this.def.radius,
        linearDrag: this.def.linearDrag,
        maxTurnRate: this.def.maxTurnRate,
        angularDrag: this.def.angularDrag
      });

      // Hull & Unified Reactor Energy
      this.maxHull = this.def.maxHull;
      this.hull = this.maxHull;
      this.maxEnergy = this.def.maxEnergy;
      this.energy = this.maxEnergy;
      this.energyRegenDelayTimer = 0;
      this.alive = true;

      // Active states
      this.thrustingForward = false;
      this.thrustingReverse = false;
      this.boosting = false;
      this.shieldActive = false;
      this.shieldOverloadTimer = 0;
      this.shieldImpactRipples = []; // { localAngle, life, maxLife }
      this.hitFlashTimer = 0;
      this.thrusterParticleTimer = 0;

      // Modular Weapon Slots built from ShipDef.weaponLoadout
      this.weapons = this.def.weaponLoadout.map((weaponId) => ({
        weaponId,
        def: HB.Data.getWeapon(weaponId),
        cooldownTimer: 0
      }));
      this.activeWeaponIndex = 0;
      this.hardpointCursor = 0;

      // Pending burst shots (e.g., twin Salvo Rockets)
      this.burstQueue = [];

      // Control inputs applied each tick by Player or AI
      this.controls = {
        thrust: 0, // -1 (retro) to +1 (forward)
        turn: 0, // -1 (left/CCW) to +1 (right/CW)
        boost: false,
        shield: false,
        fire: false
      };
    }

    getActiveWeaponSlot() {
      return this.weapons[this.activeWeaponIndex] || this.weapons[0];
    }

    selectWeapon(index) {
      if (index >= 0 && index < this.weapons.length) {
        this.activeWeaponIndex = index;
      }
    }

    cycleWeapon() {
      this.activeWeaponIndex = (this.activeWeaponIndex + 1) % this.weapons.length;
    }

    /** Spend from the Unified Reactor Energy pool */
    consumeEnergy(amount) {
      if (amount <= 0) return true;
      if (this.energy < amount) return false;
      this.energy = Math.max(0, this.energy - amount);
      this.energyRegenDelayTimer = this.def.energyRegenDelay;
      return true;
    }

    /**
     * Classify which directional arc of this ship faces the given world point.
     * Returns 'FRONT' | 'SIDE' | 'REAR'.
     */
    classifyHitArc(worldX, worldY) {
      const impactAngle = Math.atan2(worldY - this.body.y, worldX - this.body.x);
      const rel = Math.abs(HB.Math.angleDelta(this.body.angle, impactAngle));

      if (rel <= this.def.frontArcHalfAngle) {
        return 'FRONT';
      }
      if (rel >= this.def.rearArcStartAngle) {
        return 'REAR';
      }
      return 'SIDE';
    }

    /**
     * Unified directional damage & shield resolver.
     * Returns a structured telemetry event so HUD, particles, and match stats stay decoupled.
     */
    applyHit(hitInfo) {
      if (!this.alive) return null;

      const hitX = hitInfo.x;
      const hitY = hitInfo.y;
      const baseDamage = hitInfo.damage;
      const weapon = hitInfo.weapon;
      const arc = this.classifyHitArc(hitX, hitY);

      // Apply physical impact impulse along projectile direction
      if (hitInfo.impulseX || hitInfo.impulseY) {
        this.body.applyImpulse(hitInfo.impulseX || 0, hitInfo.impulseY || 0);
      }

      // Check Front Shield interception
      if (arc === 'FRONT' && this.shieldActive && this.shieldOverloadTimer <= 0 && this.energy > 0) {
        const shieldScaledDmg = baseDamage * (weapon ? weapon.shieldDamageMult : 1.0);
        const energyCost = shieldScaledDmg * this.def.shieldEnergyPerDamage;
        const impactAngle = Math.atan2(hitY - this.body.y, hitX - this.body.x);
        const localImpactAngle = HB.Math.angleDelta(this.body.angle, impactAngle);

        this.shieldImpactRipples.push({
          localAngle: localImpactAngle,
          life: 0.34,
          maxLife: 0.34
        });

        this.energyRegenDelayTimer = this.def.energyRegenDelay;

        if (this.energy >= energyCost) {
          // Clean full shield block!
          this.energy -= energyCost;
          return {
            arc,
            blocked: true,
            shieldBreak: false,
            damageBlocked: baseDamage,
            hullDamage: 0,
            killed: false,
            x: hitX,
            y: hitY
          };
        } else {
          // Shield breaks under load: absorb partial damage, bleed remainder into hull, trigger lockout
          const absorbRatio = this.energy / Math.max(energyCost, 0.001);
          const damageBlocked = baseDamage * absorbRatio;
          const bleedDamage = Math.max(1, Math.round(baseDamage * (1 - absorbRatio)));
          this.energy = 0;
          this.shieldActive = false;
          this.shieldOverloadTimer = this.def.shieldOverloadDuration;

          this.hull = Math.max(0, this.hull - bleedDamage);
          this.hitFlashTimer = 0.18;
          const killed = this.hull <= 0;
          if (killed) this.alive = false;

          return {
            arc,
            blocked: false,
            shieldBreak: true,
            damageBlocked,
            hullDamage: bleedDamage,
            killed,
            x: hitX,
            y: hitY
          };
        }
      }

      // Unshielded hull hit with directional multiplier
      let mult = this.def.damageMultipliers[arc] || 1.0;
      if (weapon && weapon.flankBonusAllowed === false) {
        mult = 1.0;
      }

      const finalDamage = Math.max(1, Math.round(baseDamage * mult));
      this.hull = Math.max(0, this.hull - finalDamage);
      this.hitFlashTimer = 0.16;

      const killed = this.hull <= 0;
      if (killed) {
        this.alive = false;
      }

      return {
        arc,
        blocked: false,
        shieldBreak: false,
        damageBlocked: 0,
        hullDamage: finalDamage,
        multiplier: mult,
        killed,
        x: hitX,
        y: hitY
      };
    }

    /** Spawn a single projectile from the next alternating hardpoint */
    _spawnWeaponShot(weaponDef, projectiles, effects, audio, camera) {
      const hardpoints = this.def.hardpoints;
      const hp = hardpoints[this.hardpointCursor % hardpoints.length];
      this.hardpointCursor = (this.hardpointCursor + 1) % hardpoints.length;

      const worldPos = HB.Math.localToWorld(
        this.body.x,
        this.body.y,
        this.body.angle,
        hp.x * this.def.scale,
        hp.y * this.def.scale
      );

      const spread = HB.Math.randRange(-weaponDef.spreadRad, weaponDef.spreadRad);
      const fireAngle = this.body.angle + spread;

      const proj = new HB.Projectile({
        owner: this,
        team: this.team,
        weapon: weaponDef,
        x: worldPos.x,
        y: worldPos.y,
        angle: fireAngle,
        inheritVx: this.body.vx * weaponDef.inheritVelocityFactor,
        inheritVy: this.body.vy * weaponDef.inheritVelocityFactor
      });
      projectiles.push(proj);

      // Force-based weapon recoil impulse
      if (weaponDef.recoilImpulse > 0) {
        this.body.applyImpulse(
          -Math.cos(fireAngle) * weaponDef.recoilImpulse,
          -Math.sin(fireAngle) * weaponDef.recoilImpulse
        );
      }

      if (effects) {
        effects.spawnMuzzleFlash(
          worldPos.x,
          worldPos.y,
          fireAngle,
          weaponDef.color,
          weaponDef.muzzleFlashSize
        );
      }

      if (audio) {
        audio.playWeaponFire(weaponDef, this.def.scale, worldPos.x, worldPos.y, camera);
      }
    }

    tryFire(projectiles, effects, audio, camera) {
      const slot = this.getActiveWeaponSlot();
      if (!slot || slot.cooldownTimer > 0) return false;

      const weaponDef = slot.def;
      if (!this.consumeEnergy(weaponDef.energyCost)) {
        return false;
      }

      slot.cooldownTimer = weaponDef.cooldown;
      this._spawnWeaponShot(weaponDef, projectiles, effects, audio, camera);

      // Queue follow-up shots for multi-round salvos (e.g., twin rockets)
      const extraShots = (weaponDef.burstCount || 1) - 1;
      for (let i = 1; i <= extraShots; i++) {
        this.burstQueue.push({
          weaponDef,
          timer: i * (weaponDef.burstInterval || 0.12)
        });
      }

      return true;
    }

    update(dt, projectiles, effects, gravitySources, audio, camera) {
      if (!this.alive) return;

      // Cooldown & status timers
      if (this.hitFlashTimer > 0) {
        this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
      }
      if (this.shieldOverloadTimer > 0) {
        this.shieldOverloadTimer = Math.max(0, this.shieldOverloadTimer - dt);
      }
      if (this.energyRegenDelayTimer > 0) {
        this.energyRegenDelayTimer = Math.max(0, this.energyRegenDelayTimer - dt);
      }

      for (let i = 0; i < this.weapons.length; i++) {
        if (this.weapons[i].cooldownTimer > 0) {
          this.weapons[i].cooldownTimer = Math.max(0, this.weapons[i].cooldownTimer - dt);
        }
      }

      // Decay shield ripple rings
      for (let i = this.shieldImpactRipples.length - 1; i >= 0; i--) {
        this.shieldImpactRipples[i].life -= dt;
        if (this.shieldImpactRipples[i].life <= 0) {
          this.shieldImpactRipples.splice(i, 1);
        }
      }

      // Process queued burst follow-up shots
      for (let i = this.burstQueue.length - 1; i >= 0; i--) {
        this.burstQueue[i].timer -= dt;
        if (this.burstQueue[i].timer <= 0) {
          const item = this.burstQueue[i];
          this.burstQueue.splice(i, 1);
          this._spawnWeaponShot(item.weaponDef, projectiles, effects, audio, camera);
        }
      }

      // --- Directional Q-Shield (Unified Reactor Energy) ---
      const wasShieldActive = this.shieldActive;
      const wantsShield = Boolean(this.controls.shield) && this.shieldOverloadTimer <= 0;
      if (wantsShield) {
        const minThreshold = this.shieldActive ? 0.5 : this.def.shieldMinActivateEnergy;
        if (this.energy >= minThreshold) {
          this.shieldActive = true;
          const drain = this.def.shieldUpkeepPerSec * dt;
          this.energy = Math.max(0, this.energy - drain);
          this.energyRegenDelayTimer = this.def.energyRegenDelay;
          if (this.energy <= 0.1) {
            this.shieldActive = false;
          }
        } else {
          this.shieldActive = false;
        }
      } else {
        this.shieldActive = false;
      }

      if (this.shieldActive && !wasShieldActive && audio) {
        audio.playShieldEngage(this.def.scale, this.body.x, this.body.y, camera);
      }

      // --- Rotational Force / Angular Acceleration ---
      const turnInput = HB.Math.clamp(this.controls.turn, -1, 1);
      if (Math.abs(turnInput) > 0.01) {
        this.body.applyAngularAccel(turnInput * this.def.turnAccel);
      }

      // --- Force-Based Thrust & Boost (Unified Reactor Energy) ---
      const thrustInput = HB.Math.clamp(this.controls.thrust, -1, 1);
      const wantsBoost = Boolean(this.controls.boost) && thrustInput >= 0;

      this.boosting = false;
      this.thrustingForward = false;
      this.thrustingReverse = false;

      const cos = Math.cos(this.body.angle);
      const sin = Math.sin(this.body.angle);

      if (wantsBoost && this.energy > 1) {
        const boostCost = this.def.boostEnergyPerSec * dt;
        if (this.energy >= boostCost) {
          this.energy -= boostCost;
          this.energyRegenDelayTimer = this.def.energyRegenDelay;
          this.boosting = true;
          this.thrustingForward = true;
          this.body.applyForce(cos * this.def.boostForce, sin * this.def.boostForce);
        }
      }

      if (!this.boosting) {
        if (thrustInput > 0.01) {
          this.thrustingForward = true;
          const f = this.def.thrustForce * thrustInput;
          this.body.applyForce(cos * f, sin * f);
        } else if (thrustInput < -0.01) {
          this.thrustingReverse = true;
          const f = this.def.retroForce * thrustInput; // negative -> reverse force
          this.body.applyForce(cos * f, sin * f);
        }
      }

      // --- Weapon Firing ---
      if (this.controls.fire) {
        this.tryFire(projectiles, effects, audio, camera);
      }

      // --- Unified Reactor Energy Regeneration ---
      // Regenerates only when not actively holding shield or boost and after brief spend delay
      if (!this.shieldActive && !this.boosting && this.energyRegenDelayTimer <= 0) {
        this.energy = Math.min(this.maxEnergy, this.energy + this.def.energyRegenPerSec * dt);
      }

      // Integrate Newtonian force-based physics
      this.body.integrate(dt, gravitySources);

      // Thruster exhaust particles
      if (effects && (this.thrustingForward || this.boosting)) {
        this.thrusterParticleTimer += dt;
        const interval = this.boosting ? 0.016 : 0.032;
        if (this.thrusterParticleTimer >= interval) {
          this.thrusterParticleTimer = 0;
          const stern = HB.Math.localToWorld(
            this.body.x,
            this.body.y,
            this.body.angle,
            -21 * this.def.scale,
            0
          );
          effects.spawnThrusterPlume(
            stern.x,
            stern.y,
            this.body.angle + Math.PI,
            this.body.vx,
            this.body.vy,
            this.boosting,
            this.colors.engine
          );
        }
      }
    }
  }

  HB.Ship = Ship;
})(window);
