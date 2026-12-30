(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  const _gravScratch = { ax: 0, ay: 0 };

  function _isHostileTeam(teamA, teamB, diplomacy) {
    return HB.Targeting && typeof HB.Targeting.isHostileTeam === 'function'
      ? HB.Targeting.isHostileTeam(teamA, teamB, diplomacy)
      : teamA !== teamB;
  }

  /**
   * Data-driven Projectile entity.
   * Supports:
   * - Constant-velocity Plasma bolts, Autocannon tracers, Shrapnel pellets, & Railgun lances
   * - Large crackling drifting Plasma Orbs with proximity burst & plasma wake
   * - Floating proximity Drift Mines (heavy drag, arming delay, shootable mid-flight)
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
      this.speed =
        config.speedOverride !== undefined ? config.speedOverride : config.weapon.projectileSpeed;
      this.launchInheritVx = config.inheritVx || 0;
      this.launchInheritVy = config.inheritVy || 0;
      this.vx = Math.cos(this.angle) * this.speed + this.launchInheritVx;
      this.vy = Math.sin(this.angle) * this.speed + this.launchInheritVy;
      if (Math.abs(this.vx) > 0.001 || Math.abs(this.vy) > 0.001) {
        this.angle = Math.atan2(this.vy, this.vx);
      }

      this.mass =
        config.weapon.category === 'torpedo'
          ? 16
          : config.weapon.category === 'ordnance' ||
              config.weapon.category === 'missile' ||
              config.weapon.category === 'mlrs' ||
              config.weapon.category === 'mine'
            ? 6
            : 1;
      this.radius = config.weapon.projectileRadius;
      this.distanceTraveled = 0;
      this.maxRange =
        config.maxRangeOverride !== undefined ? config.maxRangeOverride : config.weapon.range;
      this.maxLifetime =
        config.maxLifetimeOverride !== undefined
          ? config.maxLifetimeOverride
          : config.weapon.maxLifetime || 4.0;
      this.age = 0;
      this.alive = true;

      // Armored interceptable HP (1 for Swarm Missiles / Mines, 22 for Thermite Torpedoes)
      this.maxInterceptHp =
        config.weapon.interceptHp !== undefined
          ? config.weapon.interceptHp
          : config.weapon.interceptable
            ? 1
            : 0;
      this.interceptHp = this.maxInterceptHp;
      this.hitFlashTimer = 0;

      // Drift Mine state (arming delay, heavy drag settle, gentle spin)
      this.isMine = Boolean(config.weapon.isMine);
      this.armDelay = config.weapon.armDelay || 0;
      this.armed = !this.isMine || this.armDelay <= 0;
      this.mineSpin = HB.RNG.vfx() * HB.Math.TWO_PI;
      this.mineSpinRate = (HB.RNG.vfx() < 0.5 ? 1 : -1) * HB.RNG.vfxRange(0.75, 1.35);
      this.fizzled = false;

      // Two-stage rocket ignition state (starts false when ignitionDelay > 0)
      this.ignited = !(config.weapon.ignitionDelay > 0);
      this.coldDropSide = config.coldDropSide || 0;
      this.coldDropTier = config.coldDropTier || 0;
      this.coldDropAxisX = typeof config.coldDropAxisX === 'number' ? config.coldDropAxisX : this.x;
      this.coldDropAxisY = typeof config.coldDropAxisY === 'number' ? config.coldDropAxisY : this.y;
      this.corkscrewAmp = config.weapon.corkscrewAmp || 0;
      this.corkscrewFreq = config.weapon.corkscrewFreq || 0;
      this.corkscrewFunnelDist = config.weapon.corkscrewFunnelDist || 780;
      this.corkscrewPhase =
        (this.coldDropSide < 0 ? -Math.PI * 0.5 : Math.PI * 0.5) + this.coldDropTier * 0.85;
      this.corkIgnAge = 0;
      this.corkFwdDist = 0;
      this.corkFwdSpeed = 0;
      this.corkDropLat = 0;
      this.corkCurLat = 0;
      this.corkLatVel = 0;
      this.corkGravVx = 0;
      this.corkGravVy = 0;
      this.isColdDropping = Boolean(
        !this.ignited && config.weapon.coldDropSideSpeed > 0 && this.coldDropSide !== 0
      );
      if (this.isColdDropping) {
        const fwdSpd =
          typeof config.weapon.coldDropForwardSpeed === 'number'
            ? config.weapon.coldDropForwardSpeed
            : 56;
        const tierMult = 1.0 + this.coldDropTier * 0.24;
        const latSpd = this.coldDropSide * config.weapon.coldDropSideSpeed * tierMult;
        this.coldDropBaseVx = config.inheritVx || 0;
        this.coldDropBaseVy = config.inheritVy || 0;
        this.coldDropRelFwd = fwdSpd;
        this.coldDropRelLat = latSpd;
        const cosL = Math.cos(this.launchAngle);
        const sinL = Math.sin(this.launchAngle);
        this.vx = this.coldDropBaseVx + cosL * fwdSpd - sinL * latSpd;
        this.vy = this.coldDropBaseVy + sinL * fwdSpd + cosL * latSpd;
        this.coldDropYaw = this.coldDropSide * (config.weapon.coldDropYawRad || 0.15);
        this.angle = HB.Math.normalizeAngle(this.launchAngle + this.coldDropYaw);
      } else {
        this.coldDropYaw = 0;
      }

      // Unique per-missile swirl phase & Pincer dogleg hook direction
      this.swirlPhase =
        config.swirlPhase !== undefined ? config.swirlPhase : HB.RNG.sim() * HB.Math.TWO_PI;
      this.swirlSign = config.swirlSign !== undefined ? config.swirlSign : HB.RNG.sim() < 0.5 ? 1 : -1;
      this.doglegSign = config.doglegSign !== undefined ? config.doglegSign : this.swirlSign;
      this.doglegAngleOverride = config.doglegAngleOverride;
      this.doglegDurationOverride = config.doglegDurationOverride;
      this.bloomHoldOverride = config.bloomHoldOverride;

      // Two-stage Pincer Cruise booster-drop & 1-time snap-lock state
      this.boosterStaged = false;
      this.snapTurnTimer = 0;
      this.lockedBearing = this.angle;
      this.lockTargetX = this.x;
      this.lockTargetY = this.y;
      this.seekerPaintTimer = 0;
      this.stageGlintTimer = 0;

      // Shrapnel Canister Crack state (slug cracks open off the nose into 5 tumbling shards)
      this.canisterCrackTime = config.canisterCrackTime || 0;
      this.canisterCracked = !(this.canisterCrackTime > 0);
      this.canisterSplitAngle =
        typeof config.canisterSplitAngle === 'number' ? config.canisterSplitAngle : this.angle;
      this.canisterSplitSpeed =
        typeof config.canisterSplitSpeed === 'number' ? config.canisterSplitSpeed : this.speed;
      this.canisterConeHalf = config.canisterConeHalf || 0.23;
      this.isCanisterCore = Boolean(config.isCanisterCore);
      this.canisterBaseVx = config.inheritVx || 0;
      this.canisterBaseVy = config.inheritVy || 0;
      this.shardSpinAngle = this.angle;
      this.shardSpinRate =
        config.weapon.trailStyle === 'shrapnel'
          ? (HB.RNG.vfx() < 0.5 ? 1 : -1) * HB.RNG.vfxRange(12, 21)
          : 0;

      this.trail = this.isMine ? [] : [{ x: this.x, y: this.y, ignited: this.ignited, staged: false }];
      this.trailSampleTimer = 0;
      this.smokeTimer = 0;
    }

    isInterceptable() {
      return Boolean(this.weapon.interceptable);
    }

    /** Live SFB Plasma Torpedo warhead energy ratio [0.15..1.0] combining travel-distance bleed and PD damage */
    getPlasmaEnergyMult() {
      if (!this.weapon || !this.weapon.isPlasmaTorpedo) return 1.0;
      const startD = this.weapon.plasmaDecayStartDist || 700;
      const maxD = Math.max(startD + 100, this.maxRange || 2750);
      const minM = this.weapon.plasmaMinMult !== undefined ? this.weapon.plasmaMinMult : 0.22;
      const distFrac = HB.Math.clamp((this.distanceTraveled - startD) / (maxD - startD), 0, 1);
      const distDecay = 1.0 - (1.0 - minM) * distFrac;
      const hpRatio =
        this.maxInterceptHp > 0
          ? HB.Math.clamp(this.interceptHp / this.maxInterceptHp, 0.15, 1.0)
          : 1.0;
      return HB.Math.clamp(distDecay * hpRatio, 0.15, 1.0);
    }

    /** Apply interception damage to shootable ordnance (1-HP missiles die instantly; 28-HP Siege Torpedoes take sustained hits/Flak) */
    applyInterceptDamage(amount) {
      if (!this.alive || !this.isInterceptable()) {
        return { destroyed: false, remainingHp: 0 };
      }
      const dmg = Math.max(0.01, amount || 1);
      this.interceptHp = Math.max(0, this.interceptHp - dmg);
      this.hitFlashTimer = 0.09;
      if (this.weapon && this.weapon.isPlasmaTorpedo) {
        const mult = this.getPlasmaEnergyMult();
        this.radius = Math.max(15, (this.weapon.projectileRadius || 44) * (0.36 + 0.64 * Math.sqrt(mult)));
      }
      if (this.interceptHp <= 0.001) {
        this.interceptHp = 0;
        this.alive = false;
        return { destroyed: true, remainingHp: 0 };
      }
      return { destroyed: false, remainingHp: this.interceptHp };
    }

    /** Weapon-class planetary gravity multiplier so ordnance visibly curves around the horizon */
    _getGravityFactor() {
      if (this.weapon.projectileGravityFactor !== undefined) {
        return this.weapon.projectileGravityFactor;
      }
      if (this.weapon.id === 'railgun' || this.weapon.trailStyle === 'rail') {
        return 0.55;
      }
      if (this.weapon.id === 'interceptor_missiles' || this.weapon.trailStyle === 'swarm' || this.weapon.trailStyle === 'missile_storm') {
        return 1.2;
      }
      return 1.85;
    }

    _updateDriftMine(dt, gravitySources, effects, audio, camera) {
      if (gravitySources && gravitySources.length > 0) {
        const g = HB.Physics.accumulateGravity(
          this.x,
          this.y,
          gravitySources,
          this._getGravityFactor(),
          false,
          _gravScratch
        );
        this.vx += g.ax * dt;
        this.vy += g.ay * dt;
      }
      const drag = this.weapon.mineDrag || 2.8;
      const damp = Math.exp(-drag * dt);
      this.vx *= damp;
      this.vy *= damp;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.mineSpin = HB.Math.normalizeAngle(this.mineSpin + this.mineSpinRate * dt);
      this.angle = this.mineSpin;

      if (!this.armed && this.age >= this.armDelay) {
        this.armed = true;
        if (effects) {
          effects.spawnRing(this.x, this.y, 10, this.weapon.triggerRadius || 56, 'rgba(255, 140, 68, 0.72)', 0.28, 1.6);
        }
        if (audio && typeof audio.playMineArm === 'function') {
          audio.playMineArm(this.x, this.y, camera);
        }
      }

      if (this.age >= this.maxLifetime) {
        this.alive = false;
        this.fizzled = true;
      }
    }

    _updateBoosterAndGuidance(dt, targetShip, effects, audio, camera) {
      // 0b. Shrapnel Canister Crack (slug splits ~35px off the nose into 5 tumbling steel shards)
      if (!this.canisterCracked && this.age >= this.canisterCrackTime) {
        this.canisterCracked = true;
        const preVx = this.vx;
        const preVy = this.vy;
        this.vx = this.canisterBaseVx + Math.cos(this.canisterSplitAngle) * this.canisterSplitSpeed;
        this.vy = this.canisterBaseVy + Math.sin(this.canisterSplitAngle) * this.canisterSplitSpeed;
        this.angle = Math.atan2(this.vy, this.vx);
        this.shardSpinAngle = this.angle;
        this.trail = [{ x: this.x, y: this.y, ignited: true, staged: false }];
        if (this.isCanisterCore && effects && typeof effects.spawnCanisterCrack === 'function') {
          effects.spawnCanisterCrack(this.x, this.y, this.launchAngle, preVx, preVy, this.canisterConeHalf);
        }
      }

      // 1a. Stage-1 Lateral Cold-Drop Glide & Yaw Settle (Fighter Wing-Peel / Bomber Heavy Bay Sag)
      if (!this.ignited && this.isColdDropping) {
        const latDrag = this.weapon.coldDropLatDrag || 2.4;
        this.coldDropRelLat *= Math.exp(-latDrag * dt);
        this.coldDropRelFwd *= Math.exp(-0.65 * dt);
        this.coldDropAxisX += this.coldDropBaseVx * dt;
        this.coldDropAxisY += this.coldDropBaseVy * dt;
        const cosL = Math.cos(this.launchAngle);
        const sinL = Math.sin(this.launchAngle);
        this.vx = this.coldDropBaseVx + cosL * this.coldDropRelFwd - sinL * this.coldDropRelLat;
        this.vy = this.coldDropBaseVy + sinL * this.coldDropRelFwd + cosL * this.coldDropRelLat;
        // Smoothly straighten drop yaw back to 0 right before booster kick
        this.coldDropYaw += (0 - this.coldDropYaw) * Math.min(1, dt * 6.5);
        this.angle = HB.Math.normalizeAngle(this.launchAngle + this.coldDropYaw);
      }

      // 1b. Two-Stage Rocket Booster Ignition (slow cold-launch drop -> explosive acceleration)
      if (!this.ignited && this.age >= (this.weapon.ignitionDelay || 0)) {
        const wasColdDrop = this.isColdDropping;
        this.ignited = true;
        this.isColdDropping = false;
        this.coldDropYaw = 0;

        // Align booster burn cleanly along launch heading with a crisp speed kick
        const cosL = Math.cos(this.launchAngle);
        const sinL = Math.sin(this.launchAngle);
        const fwdProj = this.vx * cosL + this.vy * sinL;
        const kickSpd = wasColdDrop
          ? Math.max(fwdProj + 165, this.weapon.projectileSpeed * 1.45)
          : Math.max(Math.hypot(this.vx, this.vy), this.weapon.projectileSpeed * 1.45);
        this.vx = cosL * kickSpd;
        this.vy = sinL * kickSpd;
        this.angle = this.launchAngle;
        if (this.corkscrewAmp > 0) {
          const perpX = -sinL;
          const perpY = cosL;
          const relX = this.x - this.coldDropAxisX;
          const relY = this.y - this.coldDropAxisY;
          this.corkDropLat = relX * perpX + relY * perpY;
          this.corkCurLat = this.corkDropLat;
          this.corkFwdSpeed = kickSpd;
          this.corkIgnAge = 0;
          this.corkFwdDist = 0;
        }

        if (effects) {
          const tailX = this.x - cosL * (this.weapon.projectileLength * 0.48);
          const tailY = this.y - sinL * (this.weapon.projectileLength * 0.48);
          effects.spawnRocketIgnitionFlash(
            tailX,
            tailY,
            this.angle + Math.PI,
            (this.weapon.quadBurnDamage || 0) > 0
          );
        }
        if (audio && (!this.weapon.isMissileStorm || HB.RNG.vfx() < 0.22)) {
          audio.playRocketIgnition(
            this.owner ? this.owner.def.scale : 1,
            this.x,
            this.y,
            camera
          );
        }
      }

      // 2. Curved Dogleg Outward Hook (Pincer Cruise), Two-Stage Booster-Drop Snap-Lock, & Homing Guidance
      const effDoglegDur =
        typeof this.doglegDurationOverride === 'number'
          ? this.doglegDurationOverride
          : this.weapon.doglegDuration || 0;
      if (this.weapon.boosterDropStage && effDoglegDur > 0) {
        if (!this.boosterStaged && this.age < effDoglegDur) {
          // Stage 1: Wide sweeping Macross outward climb-out on heavy solid rocket booster
          const curSpeed = Math.max(1, Math.sqrt(this.vx * this.vx + this.vy * this.vy));
          const curAngle = Math.atan2(this.vy, this.vx);
          const effDoglegAng =
            typeof this.doglegAngleOverride === 'number'
              ? this.doglegAngleOverride
              : this.weapon.doglegAngleRad || 0.92;
          const weave = Math.sin(this.age * (this.weapon.swirlFrequency || 5.2) + this.swirlPhase) * (this.weapon.swirlAmplitude || 0.08);
          const hookAngle = HB.Math.normalizeAngle(this.launchAngle + this.doglegSign * effDoglegAng + weave);
          const delta = HB.Math.angleDelta(curAngle, hookAngle);
          const maxTurn = 3.2 * dt;
          const newAngle = curAngle + HB.Math.clamp(delta, -maxTurn, maxTurn);
          this.vx = Math.cos(newAngle) * curSpeed;
          this.vy = Math.sin(newAngle) * curSpeed;
        } else {
          const curSpeed = Math.max(1, Math.sqrt(this.vx * this.vx + this.vy * this.vy));
          let curAngle = Math.atan2(this.vy, this.vx);
          const stage2Spd = this.weapon.stage2Speed || 540;

          // Stage Separation Trigger at the Pincer Elbow!
          if (!this.boosterStaged) {
            this.boosterStaged = true;
            this.snapTurnTimer = this.weapon.stage2SnapDuration || 0.14;
            this.seekerPaintTimer = this.weapon.seekerPaintDuration || 0.34;
            this.stageGlintTimer = 0.28;

            // Compute 1-time predictive lead intercept vector at booster drop
            if (targetShip && targetShip.alive) {
              const tx = targetShip.body ? targetShip.body.x : targetShip.x;
              const ty = targetShip.body ? targetShip.body.y : targetShip.y;
              const tvx = targetShip.body ? targetShip.body.vx : targetShip.vx || 0;
              const tvy = targetShip.body ? targetShip.body.vy : targetShip.vy || 0;
              const estSpd = Math.max(200, stage2Spd * 0.90);
              let leadT = HB.Math.clamp(HB.Math.dist(this.x, this.y, tx, ty) / estSpd, 0.05, 1.35);
              for (let it = 0; it < 3; it++) {
                const px = tx + tvx * leadT;
                const py = ty + tvy * leadT;
                leadT = HB.Math.clamp(HB.Math.dist(this.x, this.y, px, py) / estSpd, 0.05, 1.35);
              }
              this.lockTargetX = tx + tvx * leadT;
              this.lockTargetY = ty + tvy * leadT;
              this.lockedBearing = Math.atan2(this.lockTargetY - this.y, this.lockTargetX - this.x);
            } else {
              // Dumbfire convergence: angle gently inward across launch axis
              this.lockedBearing = HB.Math.normalizeAngle(this.launchAngle - this.doglegSign * 0.24);
              this.lockTargetX = this.x + Math.cos(this.lockedBearing) * 320;
              this.lockTargetY = this.y + Math.sin(this.lockedBearing) * 320;
            }

            // Physically jettison spent cel-inked solid booster canister + crimson ramjet flash!
            if (effects && typeof effects.spawnCruiseBoosterDrop === 'function') {
              const tailX = this.x - Math.cos(curAngle) * ((this.weapon.projectileLength || 27) * 0.44);
              const tailY = this.y - Math.sin(curAngle) * ((this.weapon.projectileLength || 27) * 0.44);
              effects.spawnCruiseBoosterDrop(tailX, tailY, curAngle, this.vx, this.vy, this.doglegSign);
            }
            if (audio && HB.RNG.vfx() < 0.36) {
              audio.playRocketIgnition(
                this.owner ? this.owner.def.scale : 1,
                this.x,
                this.y,
                camera
              );
            }

            // Crisp Stage-2 ramjet ignition kick
            const kickSpd = Math.max(curSpeed, stage2Spd * 0.78);
            this.vx = Math.cos(curAngle) * kickSpd;
            this.vy = Math.sin(curAngle) * kickSpd;
          }

          if (this.seekerPaintTimer > 0) this.seekerPaintTimer = Math.max(0, this.seekerPaintTimer - dt);
          if (this.stageGlintTimer > 0) this.stageGlintTimer = Math.max(0, this.stageGlintTimer - dt);

          const postKickSpd = Math.max(1, Math.sqrt(this.vx * this.vx + this.vy * this.vy));
          if (this.snapTurnTimer > 0) {
            // Fast initial attitude snap onto 1-time locked intercept bearing
            this.snapTurnTimer = Math.max(0, this.snapTurnTimer - dt);
            const delta = HB.Math.angleDelta(curAngle, this.lockedBearing);
            const maxSnap = 16.0 * dt;
            curAngle = curAngle + HB.Math.clamp(delta, -maxSnap, maxSnap);
            this.vx = Math.cos(curAngle) * postKickSpd;
            this.vy = Math.sin(curAngle) * postKickSpd;
          } else if (
            this.weapon.homingTurnRate > 0 &&
            targetShip &&
            targetShip.alive
          ) {
            // Option 2: Light Terminal Trim (0.45 rad/s) only within forward cone so boost-dodges & jinking Fighters slip past!
            const tx = targetShip.body ? targetShip.body.x : targetShip.x;
            const ty = targetShip.body ? targetShip.body.y : targetShip.y;
            const tvx = targetShip.body ? targetShip.body.vx : targetShip.vx || 0;
            const tvy = targetShip.body ? targetShip.body.vy : targetShip.vy || 0;
            const distToTarget = HB.Math.dist(this.x, this.y, tx, ty);
            const leadT = HB.Math.clamp(distToTarget / Math.max(postKickSpd, 220), 0, 0.55);
            const desiredAngle = Math.atan2(ty + tvy * leadT - this.y, tx + tvx * leadT - this.x);
            const delta = HB.Math.angleDelta(curAngle, desiredAngle);
            const trimCone = this.weapon.stage2TrimConeRad || 0.78;
            if (Math.abs(delta) <= trimCone) {
              const maxTrim = this.weapon.homingTurnRate * dt;
              curAngle = curAngle + HB.Math.clamp(delta, -maxTrim, maxTrim);
              this.vx = Math.cos(curAngle) * postKickSpd;
              this.vy = Math.sin(curAngle) * postKickSpd;
            }
          }
        }
      } else if (effDoglegDur > 0 && this.age < effDoglegDur) {
        const curSpeed = Math.max(1, Math.sqrt(this.vx * this.vx + this.vy * this.vy));
        const curAngle = Math.atan2(this.vy, this.vx);
        const effDoglegAng =
          typeof this.doglegAngleOverride === 'number'
            ? this.doglegAngleOverride
            : this.weapon.doglegAngleRad || 1.0;
        const hookAngle = HB.Math.normalizeAngle(this.launchAngle + this.doglegSign * effDoglegAng);
        const delta = HB.Math.angleDelta(curAngle, hookAngle);
        const maxTurn = Math.max(4.4, this.weapon.homingTurnRate || 4.8) * dt;
        const newAngle = curAngle + HB.Math.clamp(delta, -maxTurn, maxTurn);
        this.vx = Math.cos(newAngle) * curSpeed;
        this.vy = Math.sin(newAngle) * curSpeed;
      } else if (
        this.weapon.homingTurnRate > 0 &&
        !this.seekerLost &&
        this.age >=
          (typeof this.bloomHoldOverride === 'number'
            ? this.bloomHoldOverride
            : this.weapon.homingDelay || 0)
      ) {
        const effHomingDelay =
          typeof this.bloomHoldOverride === 'number'
            ? this.bloomHoldOverride
            : this.weapon.homingDelay || 0;
        const isWhipWindow =
          this.weapon.butterflyWhipTurnMult > 1 && this.age < effHomingDelay + 0.44;
        const turnRate =
          this.weapon.homingTurnRate * (isWhipWindow ? this.weapon.butterflyWhipTurnMult : 1.0);

        if (targetShip && targetShip.alive) {
          const curSpeed = Math.max(1, Math.sqrt(this.vx * this.vx + this.vy * this.vy));
          const curAngle = Math.atan2(this.vy, this.vx);

          const tx = targetShip.body ? targetShip.body.x : targetShip.x;
          const ty = targetShip.body ? targetShip.body.y : targetShip.y;
          const tvx = targetShip.body ? targetShip.body.vx : targetShip.vx || 0;
          const tvy = targetShip.body ? targetShip.body.vy : targetShip.vy || 0;
          const distToTarget = HB.Math.dist(this.x, this.y, tx, ty);

          // Heavy anti-ship cruise missiles lose seeker lock if a nimble Bomber/Fighter slips behind their nose cone after turn-in
          if (
            this.weapon.seekerBreakConeRad > 0 &&
            this.age >= effDoglegDur + (this.weapon.seekerBreakGraceSec || 0.55)
          ) {
            const rawBearing = Math.atan2(ty - this.y, tx - this.x);
            if (Math.abs(HB.Math.angleDelta(curAngle, rawBearing)) > this.weapon.seekerBreakConeRad) {
              this.seekerLost = true;
            }
          }

          if (!this.seekerLost) {
            const leadT = HB.Math.clamp(distToTarget / Math.max(curSpeed, 180), 0, 0.52);
            const leadFactor = this.weapon.butterflyWhipTurnMult > 1 ? 0.68 : 0.45;
            const aimX = tx + tvx * leadT * leadFactor;
            const aimY = ty + tvy * leadT * leadFactor;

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
            const maxTurn = turnRate * dt;
            const newAngle = curAngle + HB.Math.clamp(delta, -maxTurn, maxTurn);

            this.vx = Math.cos(newAngle) * curSpeed;
            this.vy = Math.sin(newAngle) * curSpeed;
          }
        } else if (isWhipWindow && this.owner && this.owner.body) {
          // Unlocked Butterfly-Bloom still whips cleanly forward along fighter heading
          const curSpeed = Math.max(1, Math.sqrt(this.vx * this.vx + this.vy * this.vy));
          const curAngle = Math.atan2(this.vy, this.vx);
          const fwdAngle = this.owner.body.angle;
          const delta = HB.Math.angleDelta(curAngle, fwdAngle);
          const maxTurn = turnRate * dt;
          const newAngle = curAngle + HB.Math.clamp(delta, -maxTurn, maxTurn);
          this.vx = Math.cos(newAngle) * curSpeed;
          this.vy = Math.sin(newAngle) * curSpeed;
        }
      }
    }

    _updateMotionAndGravity(dt, gravitySources) {
      // 3. Motor Acceleration (only after Stage-2 ignition for Two-Stage Rockets!)
      // 3b. Wide-to-Tight Funnel Corkscrew kinematics (Bomber Thermite Furnace Barrels)
      const hasCorkscrew = this.ignited && this.corkscrewAmp > 0;
      if (hasCorkscrew) {
        if (this.weapon.projectileAccel > 0) {
          this.corkFwdSpeed = Math.min(
            this.weapon.maxProjectileSpeed,
            this.corkFwdSpeed + this.weapon.projectileAccel * dt
          );
        }
        this.corkIgnAge += dt;
        this.corkFwdDist += this.corkFwdSpeed * dt;
      } else if (this.boosterStaged && this.weapon.stage2Speed > 0) {
        const curSpeed = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
        if (curSpeed < this.weapon.stage2Speed) {
          const dirX = curSpeed > 0.001 ? this.vx / curSpeed : Math.cos(this.angle);
          const dirY = curSpeed > 0.001 ? this.vy / curSpeed : Math.sin(this.angle);
          const nextSpeed = Math.min(
            this.weapon.stage2Speed,
            curSpeed + (this.weapon.stage2Accel || 420) * dt
          );
          this.vx = dirX * nextSpeed;
          this.vy = dirY * nextSpeed;
        }
      } else if (this.ignited && this.weapon.projectileAccel > 0) {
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

      // 4. Real Newtonian planetary gravity bends projectile trajectories around the horizon
      if (gravitySources && gravitySources.length > 0) {
        const g = HB.Physics.accumulateGravity(
          this.x,
          this.y,
          gravitySources,
          this._getGravityFactor(),
          false,
          _gravScratch
        );
        if (hasCorkscrew) {
          this.corkGravVx += g.ax * dt;
          this.corkGravVy += g.ay * dt;
        } else {
          this.vx += g.ax * dt;
          this.vy += g.ay * dt;
        }
      }

      if (hasCorkscrew) {
        const cosL = Math.cos(this.launchAngle);
        const sinL = Math.sin(this.launchAngle);
        const perpX = -sinL;
        const perpY = cosL;
        const blendIn = Math.min(1, this.corkIgnAge * 5.2);
        const prog = HB.Math.clamp(this.corkFwdDist / this.corkscrewFunnelDist, 0, 1);
        const funnel = Math.pow(Math.max(0.14, 1 - prog * 0.86), 1.15);
        const spiralLat =
          Math.sin(this.corkscrewPhase + this.corkIgnAge * this.corkscrewFreq) *
          this.corkscrewAmp *
          funnel;
        const nextLat = this.corkDropLat * (1 - blendIn) + spiralLat * blendIn;
        const latVel = (nextLat - this.corkCurLat) / Math.max(0.004, dt);
        this.corkCurLat = nextLat;
        this.corkLatVel = latVel;
        this.vx = cosL * this.corkFwdSpeed + perpX * latVel + this.corkGravVx;
        this.vy = sinL * this.corkFwdSpeed + perpY * latVel + this.corkGravVy;
      }

      const stepX = this.vx * dt;
      const stepY = this.vy * dt;
      this.x += stepX;
      this.y += stepY;
      if (this.isColdDropping) {
        this.angle = HB.Math.normalizeAngle(this.launchAngle + (this.coldDropYaw || 0));
      } else if (Math.abs(this.vx) > 0.001 || Math.abs(this.vy) > 0.001) {
        this.angle = Math.atan2(this.vy, this.vx);
      }
      const effDoglegDur =
        typeof this.doglegDurationOverride === 'number'
          ? this.doglegDurationOverride
          : (this.weapon && this.weapon.doglegDuration) || 0;
      const isDoglegLaunch = effDoglegDur > 0 && this.age < effDoglegDur && !this.boosterStaged;
      if (!this.isColdDropping && !isDoglegLaunch) {
        if (hasCorkscrew) {
          this.distanceTraveled += this.corkFwdSpeed * dt;
        } else {
          const w = this.weapon;
          const useLaunchFrame =
            w &&
            !w.homingTurnRate &&
            !w.cursorDetonate &&
            !(effDoglegDur > 0) &&
            !(w.ignitionDelay > 0);
          if (useLaunchFrame) {
            const relVx = this.vx - (this.launchInheritVx || 0);
            const relVy = this.vy - (this.launchInheritVy || 0);
            this.distanceTraveled += Math.hypot(relVx, relVy) * dt;
          } else {
            this.distanceTraveled += Math.sqrt(stepX * stepX + stepY * stepY);
          }
        }
      }
      if (this.weapon && this.weapon.isPlasmaTorpedo) {
        const pMult = this.getPlasmaEnergyMult();
        this.radius = Math.max(15, (this.weapon.projectileRadius || 44) * (0.36 + 0.64 * Math.sqrt(pMult)));
      }
    }

    _recordTrailAndEmitPlume(dt, effects) {
      // Record trail samples (crisp slender anime contrails for Missiles, Torpedoes, MLRS, Rockets, Plasma & Railgun wakes)
      const isThermiteRocket = (this.weapon.quadBurnDamage || 0) > 0;
      this.trailSampleTimer += dt;
      if (this.trailSampleTimer >= 0.014) {
        this.trailSampleTimer = 0;
        this.trail.push({ x: this.x, y: this.y, ignited: this.ignited, staged: this.boosterStaged });
        const ts = this.weapon.trailStyle;
        const maxPoints =
          ts === 'pincer'
            ? 54
            : ts === 'swarm'
              ? 42
            : ts === 'rail'
              ? 24
              : ts === 'photon_torpedo'
                ? 20
                : ts === 'torpedo' || ts === 'plasma_torpedo'
                  ? 18
                  : ts === 'mlrs'
                    ? 16
                    : ts === 'missile_storm'
                      ? 15
                      : ts === 'hellbore'
                        ? 16
                        : ts === 'rocket'
                          ? isThermiteRocket
                            ? 26
                            : 22
                          : ts === 'breacher'
                            ? 13
                          : ts === 'orb' || ts === 'vortex' || ts === 'mortar' || ts === 'shield_disruptor'
                            ? 14
                            : ts === 'twin_cannon' || ts === 'plasma_cannon'
                              ? 14
                              : ts === 'plasma_jet'
                                ? 12
                                : ts === 'flak'
                                  ? 10
                                  : ts === 'rotary'
                                    ? 8
                                    : ts === 'ballistic'
                                      ? 9
                                      : ts === 'shrapnel'
                                        ? 6
                                        : 9;
        if (this.trail.length > maxPoints) {
          this.trail.shift();
        }
      }

      // Exhaust, contrail, flak smoke, mortar embers, torpedo/mlrs/pincer/missile_storm plumes, plasma sparks & rail Mach rings
      const ts = this.weapon.trailStyle;
      const isVolatilePlasma =
        ts === 'plasma_cannon' || (ts === 'plasma' && !this.weapon.isIon);
      if (
        effects &&
        (isVolatilePlasma ||
          ts === 'rail' ||
          ts === 'rocket' ||
          ts === 'torpedo' ||
          ts === 'photon_torpedo' ||
          ts === 'plasma_torpedo' ||
          ts === 'hellbore' ||
          ts === 'missile_storm' ||
          ts === 'mlrs' ||
          ts === 'pincer' ||
          ts === 'breacher' ||
          ts === 'swarm' ||
          ts === 'orb' ||
          ts === 'mortar' ||
          ts === 'vortex' ||
          ts === 'flak' ||
          ts === 'plasma_jet' ||
          ts === 'shield_disruptor')
      ) {
        this.smokeTimer += dt;
        const interval =
          ts === 'rail'
            ? 0.044
            : ts === 'plasma_cannon'
              ? 0.022
            : isVolatilePlasma
              ? 0.040
            : ts === 'missile_storm'
              ? this.ignited
                ? 0.085
                : 0.16
            : ts === 'rocket' && isThermiteRocket
              ? this.ignited
                ? 0.022
                : 0.095
            : ts === 'pincer'
              ? this.boosterStaged
                ? 0.036
                : 0.040
            : ts === 'rocket' || ts === 'mlrs' || ts === 'breacher'
              ? this.ignited
                ? 0.048
                : 0.11
              : ts === 'photon_torpedo'
                ? 0.028
                : ts === 'torpedo'
                  ? this.ignited
                    ? 0.045
                    : 0.1
                  : ts === 'plasma_torpedo' || ts === 'hellbore'
                    ? 0.032
                    : ts === 'orb' || ts === 'vortex' || ts === 'mortar' || ts === 'shield_disruptor'
                      ? 0.036
                      : ts === 'plasma_jet'
                        ? 0.032
                        : ts === 'flak'
                          ? 0.035
                          : 0.058;
        if (this.smokeTimer >= interval) {
          this.smokeTimer = 0;
          if (ts === 'rail') {
            if (typeof effects.spawnRailgunMachRing === 'function') {
              const tailX = this.x - Math.cos(this.angle) * (this.weapon.projectileLength * 0.32);
              const tailY = this.y - Math.sin(this.angle) * (this.weapon.projectileLength * 0.32);
              effects.spawnRailgunMachRing(tailX, tailY, this.angle, this.weapon.mountSize === 'large');
            }
          } else if (isVolatilePlasma) {
            if (typeof effects.spawnPlasmaGlobuleSparks === 'function') {
              const tailX = this.x - Math.cos(this.angle) * (this.weapon.projectileLength * 0.28);
              const tailY = this.y - Math.sin(this.angle) * (this.weapon.projectileLength * 0.28);
              effects.spawnPlasmaGlobuleSparks(
                tailX,
                tailY,
                this.angle + Math.PI,
                ts === 'plasma_cannon'
              );
            }
          } else if (
            ts === 'orb' ||
            ts === 'vortex' ||
            ts === 'shield_disruptor' ||
            ts === 'plasma_torpedo' ||
            ts === 'photon_torpedo' ||
            ts === 'hellbore'
          ) {
            if (typeof effects.spawnOrbWake === 'function') {
              effects.spawnOrbWake(this.x, this.y, this.weapon.color, this.radius);
            }
          } else if (ts === 'mortar' || ts === 'plasma_jet') {
            if (typeof effects.spawnMortarEmber === 'function') {
              effects.spawnMortarEmber(this.x, this.y, this.angle + Math.PI, this.weapon.color);
            } else if (typeof effects.spawnOrbWake === 'function') {
              effects.spawnOrbWake(this.x, this.y, this.weapon.color, this.radius);
            }
          } else if (ts === 'flak') {
            effects.spawnParticle({
              x: this.x,
              y: this.y,
              vx: -Math.cos(this.angle) * 28 + HB.RNG.vfxRange(-14, 14),
              vy: -Math.sin(this.angle) * 28 + HB.RNG.vfxRange(-14, 14),
              drag: 2.2,
              size: HB.RNG.vfxRange(2.4, 3.8),
              endSize: 6.2,
              life: HB.RNG.vfxRange(0.22, 0.36),
              color: '#5a5047',
              alpha: 0.38
            });
          } else {
            const tailX = this.x - Math.cos(this.angle) * (this.weapon.projectileLength * 0.52);
            const tailY = this.y - Math.sin(this.angle) * (this.weapon.projectileLength * 0.52);
            if (ts === 'pincer') {
              const pSc = typeof HB.getWeaponVisualScale === 'function' ? Math.min(1.6, HB.getWeaponVisualScale(this.owner, this.weapon)) : 1.0;
              if (!this.boosterStaged) {
                // Stage 1: Iconic 1984 Macross cel-inked ivory/slate smoke knuckles + warm solid-booster sparks
                if (typeof effects.spawnCruiseMacrossPuff === 'function') {
                  effects.spawnCruiseMacrossPuff(tailX, tailY, this.angle, pSc);
                }
                if (HB.RNG.vfx() < 0.55) {
                  effects.spawnParticle({
                    x: tailX,
                    y: tailY,
                    vx: -Math.cos(this.angle) * HB.RNG.vfxRange(55, 115) + HB.RNG.vfxRange(-18, 18),
                    vy: -Math.sin(this.angle) * HB.RNG.vfxRange(55, 115) + HB.RNG.vfxRange(-18, 18),
                    drag: 3.6,
                    size: HB.RNG.vfxRange(1.4, 2.3) * pSc,
                    endSize: 0.25,
                    life: HB.RNG.vfxRange(0.10, 0.18),
                    color: HB.RNG.vfx() < 0.45 ? '#fffbeb' : '#fbbf24',
                    alpha: 0.92,
                    shape: 'spark',
                    additive: true
                  });
                }
              } else if (HB.RNG.vfx() < 0.72) {
                // Stage 2: Clean crimson-rose ramjet embers (zero heavy smoke so the terminal spear reads razor-sharp)
                effects.spawnParticle({
                  x: tailX,
                  y: tailY,
                  vx: -Math.cos(this.angle) * HB.RNG.vfxRange(85, 155) + HB.RNG.vfxRange(-14, 14),
                  vy: -Math.sin(this.angle) * HB.RNG.vfxRange(85, 155) + HB.RNG.vfxRange(-14, 14),
                  drag: 3.4,
                  size: HB.RNG.vfxRange(1.5, 2.5) * pSc,
                  endSize: 0.25,
                  life: HB.RNG.vfxRange(0.09, 0.17),
                  color: HB.RNG.vfx() < 0.42 ? '#ffe4e6' : '#fb7185',
                  alpha: 0.95,
                  shape: 'spark',
                  additive: true
                });
              }
            } else if (ts === 'swarm' || ts === 'missile_storm') {
              effects.spawnSwarmContrail(tailX, tailY, this.angle + Math.PI, this.weapon.color);
            } else if (ts === 'torpedo' && typeof effects.spawnTorpedoTrail === 'function') {
              effects.spawnTorpedoTrail(tailX, tailY, this.angle + Math.PI, this.ignited);
            } else if ((ts === 'mlrs' || ts === 'breacher') && typeof effects.spawnMlrsTrail === 'function') {
              effects.spawnMlrsTrail(tailX, tailY, this.angle + Math.PI, this.ignited);
            } else {
              const latVx = -Math.sin(this.launchAngle) * (this.corkLatVel || 0);
              const latVy = Math.cos(this.launchAngle) * (this.corkLatVel || 0);
              effects.spawnRocketTrail(
                tailX,
                tailY,
                this.angle + Math.PI,
                this.ignited,
                isThermiteRocket,
                latVx,
                latVy
              );
            }
          }
        }
      }
    }

    update(dt, effects, gravitySources, audio, camera) {
      if (!this.alive) return;

      this.prevX = this.x;
      this.prevY = this.y;
      this.age += dt;
      if (this.hitFlashTimer > 0) {
        this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
      }

      // 0. Drift Mine physics (heavy drag settle, slow spin, arming transition + planetary gravity)
      if (this.isMine) {
        this._updateDriftMine(dt, gravitySources, effects, audio, camera);
        return;
      }

      this._updateBoosterAndGuidance(dt, this.target, effects, audio, camera);
      this._updateMotionAndGravity(dt, gravitySources);
      if (this.canisterCracked && this.shardSpinRate) {
        this.shardSpinAngle = HB.Math.normalizeAngle(this.shardSpinAngle + this.shardSpinRate * dt);
      }
      this._recordTrailAndEmitPlume(dt, effects);

      if (this.distanceTraveled >= this.maxRange || this.age >= this.maxLifetime) {
        if (
          this.weapon.trailStyle === 'shrapnel' &&
          this.canisterCracked &&
          effects &&
          typeof effects.spawnShrapnelCoolSlag === 'function'
        ) {
          effects.spawnShrapnelCoolSlag(this.x, this.y, this.vx, this.vy, this.shardSpinAngle, this.shardSpinRate);
        }
        this.alive = false;
      }
    }

    /** Check if this projectile shoots down an opposing interceptable Swarm Missile, Torpedo, or Drift Mine */
    checkInterceptMissile(missile, diplomacy) {
      if (!this.alive || !missile.alive || !_isHostileTeam(this.team, missile.team, diplomacy)) return false;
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

    /** Check if a Flak shell comes within its proximity airburst radius of an opposing Swarm Missile, Siege Torpedo, or Drift Mine */
    checkFlakProximityMissile(missile, diplomacy) {
      if (!this.alive || !missile.alive || !_isHostileTeam(this.team, missile.team, diplomacy)) return false;
      if (!this.weapon.airburstFlak || !missile.isInterceptable()) return false;
      const trigR = (this.weapon.proximityTriggerRadius || 56) + (missile.radius || 0);
      const dSq = HB.Math.pointToSegmentDistSq(
        missile.x,
        missile.y,
        this.prevX,
        this.prevY,
        this.x,
        this.y
      );
      return dSq <= trigR * trigR;
    }

    /** Check if an armed Drift Mine, Plasma Orb, Plasma Mortar, Flak shell, or Gravity Vortex proximity-triggers on a hostile ship */
    checkProximityTrigger(ship, diplomacy) {
      if (!this.alive || !ship.alive || !_isHostileTeam(this.team, ship.team, diplomacy)) return false;
      if (this.isMine) {
        if (!this.armed) return false;
        const trigR = this.weapon.triggerRadius || 56;
        return HB.Math.distSq(this.x, this.y, ship.body.x, ship.body.y) <= trigR * trigR;
      }
      if (this.weapon.proximityTriggerRadius > 0) {
        const trigR =
          this.weapon.proximityTriggerRadius +
          (this.weapon.airburstFlak ? ship.body.radius * 0.55 : ship.body.radius);
        const dSq = this.weapon.airburstFlak
          ? HB.Math.pointToSegmentDistSq(
              ship.body.x,
              ship.body.y,
              this.prevX,
              this.prevY,
              this.x,
              this.y
            )
          : HB.Math.distSq(this.x, this.y, ship.body.x, ship.body.y);
        return dSq <= trigR * trigR;
      }
      return false;
    }

    /** Swept segment-vs-rotated-polygon intersection against an Asteroid */
    checkHitAsteroid(asteroid) {
      if (!this.alive || !asteroid || !asteroid.alive) return false;
      if (typeof asteroid.intersectsSegment === 'function') {
        return asteroid.intersectsSegment(this.prevX, this.prevY, this.x, this.y, this.radius);
      }
      const hitRadius = asteroid.radius + this.radius;
      const dSq = HB.Math.pointToSegmentDistSq(
        asteroid.body.x,
        asteroid.body.y,
        this.prevX,
        this.prevY,
        this.x,
        this.y
      );
      return dSq <= hitRadius * hitRadius;
    }

    /** Compute the exact surface impact point along this projectile's swept segment against an Asteroid */
    getAsteroidImpactPoint(asteroid) {
      if (asteroid && typeof asteroid.raycast === 'function') {
        const dx = this.x - this.prevX;
        const dy = this.y - this.prevY;
        const segLen = Math.hypot(dx, dy);
        if (segLen > 1e-5) {
          const ux = dx / segLen;
          const uy = dy / segLen;
          const t = asteroid.raycast(this.prevX, this.prevY, ux, uy, segLen, this.radius);
          if (t !== null) {
            return { x: this.prevX + ux * t, y: this.prevY + uy * t };
          }
        }
      }
      return { x: this.x, y: this.y };
    }

    /** Swept segment-vs-circle intersection against a Planet surface */
    checkHitPlanet(planet) {
      if (!this.alive || !planet) return false;
      const hitRadius = planet.radius + this.radius * 0.5;
      const dSq = HB.Math.pointToSegmentDistSq(
        planet.x,
        planet.y,
        this.prevX,
        this.prevY,
        this.x,
        this.y
      );
      return dSq <= hitRadius * hitRadius;
    }

    /** Swept segment-vs-circle intersection against a target ship (intercepting active 4-quadrant shields at shieldRadius!) */
    checkHitShip(ship, diplomacy) {
      if (!this.alive || !ship.alive || !_isHostileTeam(this.team, ship.team, diplomacy)) return false;
      if (this.isMine && !this.armed) return false;
      const dSq = HB.Math.pointToSegmentDistSq(
        ship.body.x,
        ship.body.y,
        this.prevX,
        this.prevY,
        this.x,
        this.y
      );

      // 1. Intercept at the outer shield rim first if the impacted shield facing is UP!
      if (ship.def.hasShield !== false && ship.def.shieldRadius > 0) {
        const shieldHitRadius = ship.def.shieldRadius + this.radius;
        if (dSq <= shieldHitRadius * shieldHitRadius) {
          // Use the earliest point along the projectile segment near the shield wall for accurate arc/quadrant lookup
          let testX = this.x;
          let testY = this.y;
          const segX = this.x - this.prevX;
          const segY = this.y - this.prevY;
          const segLenSq = segX * segX + segY * segY;
          if (segLenSq > 1e-4) {
            const segLen = Math.sqrt(segLenSq);
            const hitDist = HB.Math.rayCircleIntersect(
              this.prevX,
              this.prevY,
              segX / segLen,
              segY / segLen,
              segLen,
              ship.body.x,
              ship.body.y,
              shieldHitRadius
            );
            if (hitDist !== null && hitDist > 0) {
              const tEntry = hitDist / segLen;
              testX = this.prevX + segX * tEntry;
              testY = this.prevY + segY * tEntry;
            }
          }
          if (typeof ship.isShieldUpFacingPoint === 'function') {
            if (ship.isShieldUpFacingPoint(testX, testY)) {
              return true;
            }
          } else {
            const shieldOnline = !ship.cloaked && (ship.cloakShieldLockTimer || 0) <= 0;
            if (shieldOnline) {
              if (ship.hasQuadShields && ship.shields) {
                const q =
                  typeof ship.classifyArmorArc === 'function'
                    ? ship.classifyArmorArc(testX, testY)
                    : 'front';
                if ((ship.shields[q] || 0) > 0 && (ship.shields.downTimers[q] || 0) <= 0) {
                  return true;
                }
              } else if (ship.shieldActive && ship.energy > 0) {
                const hitArc = ship.classifyHitArc(testX, testY);
                if (hitArc === 'FRONT') {
                  return true;
                }
              }
            }
          }
        }
      }

      // 2. Otherwise check physical hull intersection
      const hitRadius = ship.body.radius + this.radius;
      if (dSq <= hitRadius * hitRadius) {
        return true;
      }

      return false;
    }
  }

  HB.Projectile = Projectile;
})(window);
