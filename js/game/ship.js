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

      // Modular Weapon Slots built from custom Pre-Round Loadout or ShipDef default
      const loadoutIds =
        Array.isArray(config.weaponLoadout) && config.weaponLoadout.length > 0
          ? config.weaponLoadout
          : this.def.weaponLoadout;

      this.weapons = loadoutIds.map((weaponId) => ({
        weaponId,
        def: HB.Data.getWeapon(weaponId),
        cooldownTimer: 0
      }));
      this.activeWeaponIndex = 0;
      this.hardpointCursor = 0;

      // Pending burst shots (Salvo Rockets, 4x Robotech Swarm Missiles)
      this.burstQueue = [];

      // Active weapon charge telegraph (e.g., Railgun 0.38s magnetic spool-up)
      this.weaponCharge = null; // { slot, slotIndex, weaponDef, elapsed, duration, targetShip }

      // Dual-trigger control inputs applied each tick by Player or AI
      this.controls = {
        thrust: 0, // -1 (retro) to +1 (forward)
        turn: 0, // -1 (left/CCW) to +1 (right/CW)
        boost: false,
        shield: false,
        firePrimary: false, // Slot 0 (LMB / Space)
        fireSecondary: false // Slot 1 (RMB / F)
      };
    }

    getWeaponSlot(index) {
      return this.weapons[index] || null;
    }

    getActiveWeaponSlot() {
      return this.weapons[this.activeWeaponIndex] || this.weapons[0];
    }

    selectWeapon(index) {
      if (index >= 0 && index < this.weapons.length) {
        this.activeWeaponIndex = index;
      }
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

      if (hitInfo.impulseX || hitInfo.impulseY) {
        this.body.applyImpulse(hitInfo.impulseX || 0, hitInfo.impulseY || 0);
      }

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

    /** Spawn a single projectile from alternating wing pods (or prow centerline for Railgun) */
    _spawnWeaponShot(weaponDef, projectiles, effects, audio, camera, targetShip, shotIndex) {
      const hardpoints = this.def.hardpoints;
      const idx = shotIndex || 0;
      const hp =
        weaponDef.launchFanAngles
          ? hardpoints[idx % hardpoints.length]
          : hardpoints[this.hardpointCursor % hardpoints.length];
      this.hardpointCursor = (this.hardpointCursor + 1) % hardpoints.length;

      const localX = weaponDef.category === 'kinetic' ? 25 : hp.x;
      const localY = weaponDef.category === 'kinetic' ? 0 : hp.y;

      const worldPos = HB.Math.localToWorld(
        this.body.x,
        this.body.y,
        this.body.angle,
        localX * this.def.scale,
        localY * this.def.scale
      );

      let spread = HB.Math.randRange(-weaponDef.spreadRad, weaponDef.spreadRad);
      if (weaponDef.launchFanAngles && weaponDef.launchFanAngles.length > 0) {
        // Wide Robotech fan bloom off port/starboard pods
        spread += weaponDef.launchFanAngles[idx % weaponDef.launchFanAngles.length];
      } else if (weaponDef.launchSpreadBias) {
        const sideSign = (idx % 2 === 0 ? -1 : 1) * (hp.y < 0 ? 1 : -1);
        spread += sideSign * weaponDef.launchSpreadBias;
      }
      const fireAngle = this.body.angle + spread;

      const proj = new HB.Projectile({
        owner: this,
        team: this.team,
        weapon: weaponDef,
        target: weaponDef.homingTurnRate > 0 ? targetShip : null,
        x: worldPos.x,
        y: worldPos.y,
        angle: fireAngle,
        inheritVx: this.body.vx * weaponDef.inheritVelocityFactor,
        inheritVy: this.body.vy * weaponDef.inheritVelocityFactor,
        swirlPhase: idx * 1.65 + HB.Math.randRange(-0.25, 0.25),
        swirlSign: idx % 2 === 0 ? 1 : -1
      });
      projectiles.push(proj);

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

    /** Fire a specific weapon slot (0 = Primary LMB, 1 = Secondary RMB) */
    tryFireSlot(slotIndex, projectiles, effects, audio, camera, targetShip) {
      if (this.weaponCharge) return false;
      const slot = this.weapons[slotIndex];
      if (!slot || slot.cooldownTimer > 0) return false;

      const weaponDef = slot.def;
      if (!this.consumeEnergy(weaponDef.energyCost)) {
        return false;
      }

      // Charged telegraph weapon (e.g., MK-I Railgun)
      if (weaponDef.chargeTime > 0) {
        this.weaponCharge = {
          slot,
          slotIndex,
          weaponDef,
          elapsed: 0,
          duration: weaponDef.chargeTime,
          targetShip
        };
        if (audio) {
          audio.playRailgunCharge(
            this.def.scale,
            this.body.x,
            this.body.y,
            camera,
            weaponDef.chargeTime
          );
        }
        return true;
      }

      slot.cooldownTimer = weaponDef.cooldown;
      this._spawnWeaponShot(weaponDef, projectiles, effects, audio, camera, targetShip, 0);

      // Queue follow-up shots for multi-round salvos (Salvo Rockets, 4x Swarm Missiles)
      const extraShots = (weaponDef.burstCount || 1) - 1;
      for (let i = 1; i <= extraShots; i++) {
        this.burstQueue.push({
          weaponDef,
          targetShip,
          shotIndex: i,
          timer: i * (weaponDef.burstInterval || 0.12)
        });
      }

      return true;
    }

    update(dt, projectiles, effects, gravitySources, audio, camera, targetShip) {
      if (!this.alive) return;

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

      for (let i = this.shieldImpactRipples.length - 1; i >= 0; i--) {
        this.shieldImpactRipples[i].life -= dt;
        if (this.shieldImpactRipples[i].life <= 0) {
          this.shieldImpactRipples.splice(i, 1);
        }
      }

      // Advance active weapon charge telegraph (e.g., Railgun)
      if (this.weaponCharge) {
        this.weaponCharge.elapsed += dt;
        this.energyRegenDelayTimer = this.def.energyRegenDelay;
        if (this.weaponCharge.elapsed >= this.weaponCharge.duration) {
          const ch = this.weaponCharge;
          this.weaponCharge = null;
          ch.slot.cooldownTimer = ch.weaponDef.cooldown;
          this._spawnWeaponShot(
            ch.weaponDef,
            projectiles,
            effects,
            audio,
            camera,
            ch.targetShip || targetShip,
            0
          );
        }
      }

      // Process queued burst follow-up shots
      for (let i = this.burstQueue.length - 1; i >= 0; i--) {
        this.burstQueue[i].timer -= dt;
        if (this.burstQueue[i].timer <= 0) {
          const item = this.burstQueue[i];
          this.burstQueue.splice(i, 1);
          this._spawnWeaponShot(
            item.weaponDef,
            projectiles,
            effects,
            audio,
            camera,
            item.targetShip || targetShip,
            item.shotIndex
          );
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
          const f = this.def.retroForce * thrustInput;
          this.body.applyForce(cos * f, sin * f);
        }
      }

      // --- Dual-Trigger Weapon Firing (Primary LMB / Space + Secondary RMB / F) ---
      if (this.controls.firePrimary) {
        this.tryFireSlot(0, projectiles, effects, audio, camera, targetShip);
      }
      if (this.controls.fireSecondary) {
        this.tryFireSlot(1, projectiles, effects, audio, camera, targetShip);
      }

      // --- Unified Reactor Energy Regeneration ---
      if (!this.shieldActive && !this.boosting && !this.weaponCharge && this.energyRegenDelayTimer <= 0) {
        this.energy = Math.min(this.maxEnergy, this.energy + this.def.energyRegenPerSec * dt);
      }

      this.body.integrate(dt, gravitySources);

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
