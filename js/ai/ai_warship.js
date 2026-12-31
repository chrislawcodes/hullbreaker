(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  if (!HB.FighterAI) return;

  const STEERING_TUNING = HB.AI_STEERING_TUNING;
  const Sensors = HB.AI && HB.AI.Sensors;
  const Gunnery = HB.AI && HB.AI.Gunnery;
  const SkillFilter = HB.AI && HB.AI.SkillFilter;

  const warshipMethods = {
    /** Rational [Q] 3-State Power Shift selector for AI Corvettes & Frigates (HIGH SHIELDS / BALANCED / HIGH ENGINES) */
    _updateWarshipShieldPosture(dt, target, distance, allShips, forceOff, broadsideActive, preferredRange) {
      const s = this.ship;
      if (!s || s.def.hasShield === false || s.isOrbitalBase) return;
      this.shieldModeTimer = Math.max(0, (this.shieldModeTimer || 0) - dt);
      if ((this.shieldModeTimer > 0 || !SkillFilter.canDecide(this)) && !forceOff) return;

      void Sensors.countNearbyHostiles(s, allShips, 780);

      if (s.hasQuadShields && s.shields) {
        const qs = s.shields;
        const facingKey = target ? s.classifyArmorArc(target.body.x, target.body.y) : 'front';
        const facingDown = (qs.downTimers[facingKey] || 0) > 0 || (qs[facingKey] || 0) <= 0;
        const anyOtherHealthy =
          facingDown &&
          ['front', 'left', 'right', 'rear'].some(
            (k) => k !== facingKey && (qs.downTimers[k] || 0) <= 0 && s.getQuadShieldRatio(k) > 0.25
          );
        const minRatio = Math.min(
          s.getQuadShieldRatio('front'),
          s.getQuadShieldRatio('left'),
          s.getQuadShieldRatio('right'),
          s.getQuadShieldRatio('rear')
        );

        const facingHitTimer = (qs.hitTimers && qs.hitTimers[facingKey]) || 0;
        const isCruiserHull = Boolean(s.def && s.def.shipClass === 'Cruiser');
        const isCorvetteHull = Boolean(s.def && s.def.shipClass === 'Corvette');
        const pref = preferredRange > 0 ? preferredRange : this._getPreferredRange();
        const farEngDist = isCruiserHull
          ? 1050
          : isCorvetteHull
            ? Math.min(820, Math.max(400, pref * 1.28))
            : 940;
        const isApproaching = this.state === 'APPROACH' || this.state === 'PURSUIT';
        const kite = this._kiteState;
        let targetReceding = Boolean(kite && (kite.isKiting || kite.isBackpedaling));
        if (!targetReceding && target && target.body && distance > 1) {
          const rX = (target.body.x - s.body.x) / distance;
          const rY = (target.body.y - s.body.y) / distance;
          const targetOutSpd = (target.body.vx || 0) * rX + (target.body.vy || 0) * rY;
          targetReceding = targetOutSpd > 38;
        }
        const pursuitDist = isCruiserHull
          ? 740
          : isCorvetteHull
            ? Math.min(560, Math.max(245, pref * 0.88))
            : Math.min(620, Math.max(340, pref * 0.85));

        const underRecentFire = facingHitTimer < 2.6 || (s.hitFlashTimer || 0) > 0.01;
        const safeSprintDist = Math.max(
          farEngDist,
          pref * 1.45,
          isCruiserHull ? 3600 : isCorvetteHull ? 1650 : 2100
        );
        let desired = 'balanced';
        if (forceOff) {
          desired = 'high_engines';
        } else if (!underRecentFire && distance > safeSprintDist) {
          desired = 'high_engines';
        } else if (!underRecentFire && targetReceding && distance > Math.max(pursuitDist, pref * 1.25)) {
          // Actively pursuing a kiting/receding target out of fire -> HIGH ENGINES sprint to close distance
          desired = 'high_engines';
        } else if (!isCorvetteHull && facingDown && anyOtherHealthy && (this.flipCommitTimer || 0) > 1.0) {
          // Broadside facing shield is ALREADY DOWN mid-flip -> brief HIGH ENGINES burst to finish 180° swing!
          desired = 'high_engines';
        } else if (
          !isApproaching &&
          !broadsideActive &&
          !facingDown &&
          minRatio < 0.72 &&
          facingHitTimer >= 6.0 &&
          distance > 960
        ) {
          // Truly disengaged (not pursuing) with depleted quadrants -> brief HIGH SHIELDS recharge
          desired = 'high_shields';
        } else {
          // BALANCED gives active shields, full turn authority, and steady regen
          desired = 'balanced';
        }

        if (s.shieldMode !== desired) {
          s.setShieldMode(desired, null, null, null, true);
          this.shieldModeTimer = SkillFilter.getCadenceDelay(this, 0.85, 2.5);
        }
        return;
      }

      let desired = forceOff || distance > 1180 ? 'off' : 'front';
      if (s.shieldMode !== desired) {
        s.setShieldMode(desired);
        this.shieldModeTimer = SkillFilter.getCadenceDelay(this, 0.85, 1.5);
      }
    },

    _updateCorvette(dt, target, allShips, projectiles, asteroids, convoy, planets, fleetCtx) {
      const s = this.ship;
      if (fleetCtx && fleetCtx.enemyAlerted === false && s.team === 'enemy') {
        this._updatePatrolLoop(dt, asteroids, convoy, planets);
        return;
      }
      const dx = target.body.x - s.body.x;
      const dy = target.body.y - s.body.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const angleToTarget = Math.atan2(dy, dx);
      const preferredRange = this._getPreferredRange();
      const kite = Sensors.updateKiteTelemetry(this._kiteState, dt, s, target, preferredRange);
      const clearLOS = this._hasClearLOS(target, asteroids, planets);
      const starbase = convoy ? convoy.starbase : null;
      const planetSafe = this._computePlanetSafety(planets);
      const followPlayer =
        this._isAlliedCombatShip(fleetCtx) &&
        (fleetCtx.fleetOrder === 'escort' || fleetCtx.fleetOrder === 'follow')
          ? fleetCtx.player
          : null;

      this.flipCommitTimer = Math.max(0, (this.flipCommitTimer || 0) - dt);

      // Pick exact primary weapon lead speed (hitscan Burst Laser aims directly at target!)
      let prowLeadSpeed = 760;
      let prowHitscan = false;
      let primaryDef = null;
      for (let i = 0; i < s.weapons.length; i++) {
        const sl = s.weapons[i];
        if (sl.controlGroup !== 'primary') continue;
        primaryDef = sl.def;
        if (this._isInstantBeamWeapon(sl.def)) {
          prowHitscan = true;
          break;
        }
        if (sl.def.aiLeadSpeed > 0 || sl.def.projectileSpeed > 0) {
          prowLeadSpeed = sl.def.aiLeadSpeed || sl.def.projectileSpeed;
          break;
        }
      }
      const turretLead = primaryDef
        ? this._computeTurretAimPoint(target, primaryDef, true)
        : this._computeLeadPoint(target, prowLeadSpeed, true);
      Gunnery.applyTurretAimToControls(s, turretLead, distance, 130);

      const prowInherit =
        primaryDef && typeof primaryDef.inheritVelocityFactor === 'number'
          ? primaryDef.inheritVelocityFactor
          : 0.25;
      // Keep bow lined up while charging Railguns / Burst Lasers — still allow paired prow gun to fire!
      if (s.isAnyCharging() && !planetSafe.emergency) {
        this.state = 'RAIL LOCK';
        const leadAngle = prowHitscan
          ? angleToTarget
          : this._computeLeadAngle(target, prowLeadSpeed, prowInherit);
        s.controls.turn = this._steerToward(leadAngle);
        s.controls.thrust = s.def.shipClass === 'Destroyer' ? 0.72 : 0.4;
        s.controls.boost = false;
        s.controls.shield = false;
        s.controls.firePrimary = true;
        s.controls.fireSecondary = false;
        this._updateWarshipShieldPosture(dt, target, distance, allShips, false, false, preferredRange);
        return;
      }

      const threat = this._findIncomingThreat(projectiles, followPlayer);
      const shieldWin = 0.29;
      const canShield = s.energy > s.maxEnergy * 0.26;

      // Determine primary bow weapon lead speed
      let primarySpeed = 690;
      let primaryInherit = prowInherit;
      let hasSiphonPrimary = false;
      for (let i = 0; i < s.weapons.length; i++) {
        const sl = s.weapons[i];
        if (sl.def.id === 'ion_cannon' && sl.controlGroup !== 'auto') hasSiphonPrimary = true;
        if (sl.controlGroup === 'primary') {
          if (sl.def.projectileSpeed > 0 && sl.def.projectileSpeed < 5000) {
            primarySpeed = sl.def.projectileSpeed;
          }
          if (typeof sl.def.inheritVelocityFactor === 'number') {
            primaryInherit = sl.def.inheritVelocityFactor;
          }
          break;
        }
      }
      const effPreferredRange =
        hasSiphonPrimary && target.shieldActive ? Math.min(preferredRange, 385) : preferredRange;

      const bowAimAngle = hasSiphonPrimary
        ? angleToTarget
        : this._computeLeadAngle(target, primarySpeed, primaryInherit, primaryDef);
      const solver = this._steering;
      solver.reset();
      let precomposed = false;

      let desiredAngle = bowAimAngle;
      let thrust = 0.45;
      let boost = false;
      let shield = false;
      let firePrimary = false;
      let fireSecondary = false;

      // [1] ESCORT mode: hold protective formation near player (~240-400m), matching cruise speed & defending against nearby threats
      const convoyCenter = !followPlayer && this.role === 'escort' ? this._getConvoyCentroid(convoy) : null;
      if (followPlayer) {
        const escortIntent = { desiredAngle, thrust, boost, shield, firePrimary, fireSecondary };
        this._applyEscortTether(followPlayer, target, allShips, escortIntent, {
          mode: 'corvette',
          bowAimAngle,
          distance,
          threat,
          canShield,
          shieldWin
        });
        ({ desiredAngle, thrust, boost, shield } = escortIntent);
      } else if (convoyCenter && distance > 1050) {
        this.state = 'ESCORT';
        const distToConvoy = HB.Math.dist(s.body.x, s.body.y, convoyCenter.x, convoyCenter.y);
        const angleToConvoy = Math.atan2(convoyCenter.y - s.body.y, convoyCenter.x - s.body.x);
        desiredAngle = distToConvoy > 260 ? angleToConvoy : angleToConvoy + this.orbitDir * 0.7;
        thrust = distToConvoy > 300 ? 0.85 : 0.35;
      } else {
        // Energy management (only for legacy energy-weapon hulls; zero-energy quad-shield warships mirror
        // total shield HP into s.energy and must NEVER disarm their guns when shields drop low!)
        const needsWeaponEnergy =
          !s.hasQuadShields &&
          Array.isArray(s.weapons) &&
          s.weapons.some((sl) => sl && sl.def && !sl.def.zeroEnergy && (sl.def.energyCost || 0) > 0);
        if (needsWeaponEnergy && s.energy < s.maxEnergy * 0.18 && !s.isFiringBeam() && !s.isFiringTether()) {
          this.state = 'RECHARGE';
        } else if (this.state === 'RECHARGE' && (!needsWeaponEnergy || s.energy > s.maxEnergy * 0.5)) {
          this.state = 'ENGAGE';
        } else if (distance > effPreferredRange + 220) {
          this.state = 'APPROACH';
        } else if (this.state !== 'RECHARGE') {
          this.state = 'ENGAGE';
        }

        // Reactive Q-Shield against heavy incoming fire (dropped while siphoning, except imminent lethal parries!)
        const imminentLethalHit = Boolean(
          threat &&
            !threat.projectile.isInterceptable() &&
            threat.timeToHit < 0.24 &&
            (threat.projectile.weapon.damage || 0) >= 12
        );
        const activeSiphonLeech =
          hasSiphonPrimary &&
          target.shieldActive &&
          distance <= 510 &&
          s.energy < s.maxEnergy * 0.94 &&
          !imminentLethalHit;
        if (!activeSiphonLeech && threat && canShield && threat.timeToHit < shieldWin && !threat.projectile.isInterceptable()) {
          const threatErr = Math.abs(HB.Math.angleDelta(s.body.angle, threat.threatAngle));
          if (threatErr <= s.def.frontArcHalfAngle * 0.92) {
            shield = true;
            this.shieldHoldTimer = 0.18;
            this.state = 'DEFEND';
          }
        } else if (!activeSiphonLeech && this.shieldHoldTimer > 0 && canShield) {
          shield = true;
        }

        if (s.canTriggerRepair && s.canTriggerRepair() && (s.getOfflineMountCount() >= 1 || s.engineDamage >= 0.45)) {
          s.triggerRepair(null, null, null);
        }

        // Corvette / Destroyer prow-hunter positioning: weave-orbit inside prow arc while keeping guns bearing!
        const isDestHull = s.def.shipClass === 'Destroyer';
        const isAgileTarget = Boolean(
          target && target.def && (target.def.shipClass === 'Fighter' || target.def.shipClass === 'Bomber')
        );
        const isBomberTarget = Boolean(target && target.def && target.def.shipClass === 'Bomber');
        const isGunboatCorvette = !isDestHull && !s.usesSecondaryCapacitor;
        const rvx = s.body.vx - (target.body.vx || 0);
        const rvy = s.body.vy - (target.body.vy || 0);
        const invD = distance > 1 ? 1 / distance : 0;
        const rX = dx * invD;
        const rY = dy * invD;
        const radSpd = rvx * rX + rvy * rY; // + closing, - drifting away
        const boostFuelGate = 24;
        const kitingTarget = Boolean(kite && (kite.isKiting || kite.isBackpedaling));

        if (this.state === 'RECHARGE') {
          desiredAngle = angleToTarget;
          thrust = distance < 340 ? -0.55 : 0.25;
        } else if (isGunboatCorvette && isAgileTarget) {
          // Anti-craft screen / pursuit stance: close aggressively on standoff Bombers / kiters,
          // and pivot smoothly inside primary weapon range so bow turrets track continuously!
          let bowOnline = false;
          for (let wi = 0; wi < s.weapons.length; wi++) {
            if (s.weapons[wi].armorArc === 'front' && !s.weapons[wi].offline) {
              bowOnline = true;
              break;
            }
          }
          desiredAngle = bowAimAngle;

          const primaryRange = primaryDef && primaryDef.range ? primaryDef.range : 600;
          const screenOuter = Math.max(effPreferredRange * 1.12, primaryRange * 0.88);
          const foreShieldDownAgile = Boolean(s.hasQuadShields && !s.isShieldUpOnArc('front'));
          const leftShAgile = s.hasQuadShields ? s.getQuadShieldRatio('left') : 0;
          const rightShAgile = s.hasQuadShields ? s.getQuadShieldRatio('right') : 0;
          const bestFlankShAgile = Math.max(leftShAgile, rightShAgile);

          if (distance > screenOuter) {
            // Outside gun envelope (e.g. standoff ThermiteSniper Bombers):
            // weave obliquely on approach so slow 2-stage Thermite salvos miss while closing fast!
            this.state = kitingTarget ? 'PURSUIT' : 'APPROACH';
            const hasHeavyInbound = Boolean(
              threat &&
                threat.projectile &&
                threat.projectile.weapon &&
                (threat.projectile.weapon.damage || 0) >= 24
            );
            const bomberOblique = isBomberTarget
              ? this.orbitDir * (hasHeavyInbound ? 0.52 : 0.28)
              : this.orbitDir * 0.12;
            solver.addAntiKitePursuit(
              s,
              {
                target,
                isBackpedaling: kite && kite.isBackpedaling,
                isKiting: true,
                orbitDir: this.orbitDir,
                obliqueOffset: bomberOblique
              },
              effPreferredRange,
              1.6
            );
            precomposed = true;
            thrust = 1.0;
            if ((distance > screenOuter + 70 || kitingTarget || hasHeavyInbound) && s.boostFuel > 18) {
              boost = true;
            }
          } else if (distance < effPreferredRange * 0.72 || radSpd > 35 || radSpd > 0) {
            // Inside screenOuter and closing: retro-brake cleanly while keeping 180° bow turrets bearing
            if (foreShieldDownAgile && bestFlankShAgile > 0.22 && (isBomberTarget || !bowOnline)) {
              if (this.flipCommitTimer <= 0 || !this._corvFlankSign) {
                if (SkillFilter.canDecide(this) || !this._corvFlankSign) {
                  this._corvFlankSign = leftShAgile >= rightShAgile ? 1 : -1;
                  this.flipCommitTimer = 1.9;
                }
              }
              const flankSign = this._corvFlankSign || (leftShAgile >= rightShAgile ? 1 : -1);
              desiredAngle = HB.Math.normalizeAngle(angleToTarget + flankSign * 0.96);
            }
            thrust = radSpd > 45 || distance < effPreferredRange * 0.68 ? -0.85 : -0.55;
          } else {
            // Steady gun platform inside [0.72x, screenOuter]
            if (foreShieldDownAgile && bestFlankShAgile > 0.22 && (isBomberTarget || !bowOnline)) {
              if (this.flipCommitTimer <= 0 || !this._corvFlankSign) {
                if (SkillFilter.canDecide(this) || !this._corvFlankSign) {
                  this._corvFlankSign = leftShAgile >= rightShAgile ? 1 : -1;
                  this.flipCommitTimer = 1.9;
                }
              }
              const flankSign = this._corvFlankSign || (leftShAgile >= rightShAgile ? 1 : -1);
              desiredAngle = HB.Math.normalizeAngle(angleToTarget + flankSign * 0.96);
            }
            const alignErr = Math.abs(HB.Math.angleDelta(s.body.angle, desiredAngle));
            thrust = radSpd > 10 ? -0.45 : radSpd < -20 ? (alignErr < 0.75 ? 0.78 : -0.25) : 0.12;
            if (kitingTarget && radSpd < -20 && alignErr < 0.55 && s.boostFuel > boostFuelGate) {
              thrust = 1.0;
              boost = true;
            }
          }
        } else if (this.state === 'APPROACH') {
          this.state = kitingTarget ? 'PURSUIT' : 'APPROACH';
          if (kitingTarget) {
            solver.addAntiKitePursuit(
              s,
              {
                target,
                isBackpedaling: kite.isBackpedaling,
                isKiting: kite.isKiting,
                orbitDir: this.orbitDir,
                obliqueOffset: this.orbitDir * 0.10
              },
              effPreferredRange,
              1.6
            );
            precomposed = true;
            thrust = 1.0;
            if (s.boostFuel > 16) boost = true;
          } else {
            const wantSpd = (s.def.maxCruiseSpeed || 225) * 0.94;
            solver.addIntercept(s, target, this.orbitDir * 0.12, wantSpd, 1.55, 2.0);
            precomposed = true;
            const predD = distance - radSpd * 1.45;
            if (predD < effPreferredRange * 0.92 && radSpd > 75) {
              thrust = -0.75;
            } else {
              thrust = 1.0;
              if (distance > effPreferredRange + 150 && radSpd < 175 && s.boostFuel > 24) {
                boost = true;
              }
            }
          }
        } else {
          // Gentle weave-offset inside 90° Front quadrant (±45°) so Destroyer stays mobile & keeps all 3 prow guns on target
          const weaveOffset = isDestHull ? this.orbitDir * 0.28 : 0;
          desiredAngle = HB.Math.normalizeAngle(bowAimAngle + weaveOffset);

          // Rotate a fresh flank shield deep into the Port/Stbd quadrant (±71° = 1.24 rad) when front shield cracks:
          // - Corvette bow_port (-135°..+45°) & bow_stbd (-45°..+135°) still fire cleanly at ±71° while
          //   Port/Stbd shields absorb 100% of incoming fire (well clear of the ±45° front quadrant) so Front reboots!
          let primaryReadyNow = false;
          for (let wi = 0; wi < s.weapons.length; wi++) {
            if (s.weapons[wi].controlGroup === 'primary' && this._isSlotReady(wi, 0)) {
              primaryReadyNow = true;
              break;
            }
          }
          let bowOnline = false;
          for (let wi = 0; wi < s.weapons.length; wi++) {
            if (s.weapons[wi].armorArc === 'front' && !s.weapons[wi].offline) {
              bowOnline = true;
              break;
            }
          }
          const foreShieldDown = Boolean(s.hasQuadShields && !s.isShieldUpOnArc('front'));
          const foreShieldRatio = s.hasQuadShields ? s.getQuadShieldRatio('front') : 1;
          const leftShieldRatio = s.hasQuadShields ? s.getQuadShieldRatio('left') : 0;
          const rightShieldRatio = s.hasQuadShields ? s.getQuadShieldRatio('right') : 0;
          const bestFlankShield = Math.max(leftShieldRatio, rightShieldRatio);

          let flankAngled = false;
          if (kitingTarget && distance > effPreferredRange * 0.85) {
            // Anti-kiter pursuit: stay locked on Newtonian intercept until inside weapon range!
            this.state = 'PURSUIT';
            solver.addAntiKitePursuit(
              s,
              {
                target,
                isBackpedaling: kite.isBackpedaling,
                isKiting: kite.isKiting,
                orbitDir: this.orbitDir,
                obliqueOffset: this.orbitDir * 0.08
              },
              effPreferredRange,
              1.6
            );
            precomposed = true;
            thrust = 1.0;
            if (s.boostFuel > 16) {
              boost = true;
            }
          } else {
            const tgtSpinning = Boolean(kite && kite.isSpinning);
            const combatRange = tgtSpinning ? effPreferredRange * 0.56 : effPreferredRange;
            const flankMaxDist = tgtSpinning ? effPreferredRange * 1.15 : combatRange * 1.25;
            if (
              distance <= flankMaxDist &&
              ((foreShieldDown && bestFlankShield > 0.16) ||
                (isDestHull && !primaryReadyNow && foreShieldRatio < 0.32 && bestFlankShield > foreShieldRatio + 0.28)) &&
              (!isGunboatCorvette || !isAgileTarget || !bowOnline)
            ) {
              const curFlankRatio =
                this._corvFlankSign > 0 ? leftShieldRatio : this._corvFlankSign < 0 ? rightShieldRatio : 0;
              if (this.flipCommitTimer <= 0 || !this._corvFlankSign || curFlankRatio <= 0.14) {
                if (SkillFilter.canDecide(this) || !this._corvFlankSign || curFlankRatio <= 0.14) {
                  this._corvFlankSign = leftShieldRatio >= rightShieldRatio ? 1 : -1;
                  this.flipCommitTimer = isDestHull ? 2.2 : 2.1;
                }
              }
              const flankSign = this._corvFlankSign || (leftShieldRatio >= rightShieldRatio ? 1 : -1);
              const flankRad = isDestHull ? 1.14 : tgtSpinning && distance > combatRange * 1.15 ? 0.96 : 1.24;
              desiredAngle = HB.Math.normalizeAngle(angleToTarget + flankSign * flankRad);
              flankAngled = true;
            } else if (distance <= flankMaxDist && s.hasDirectionalArmor && s.armor) {
              const bestFlankArmor = Math.max(s.armor.left || 0, s.armor.right || 0);
              if ((!bowOnline || (s.armor.front <= 0 && !s.isShieldUpOnArc('front'))) && bestFlankArmor > 12) {
                const flankSign = (s.armor.left || 0) >= (s.armor.right || 0) ? 1 : -1;
                const armorAngle = isDestHull ? 1.14 : tgtSpinning && distance > combatRange * 1.15 ? 0.96 : 1.24;
                desiredAngle = HB.Math.normalizeAngle(angleToTarget + flankSign * armorAngle);
                flankAngled = true;
              }
            }

            const predD = distance - radSpd * 1.4;
            if (tgtSpinning && predD < combatRange * 0.92 && radSpd > 48) {
              // Brake early before overshooting past a spinning Corvette
              thrust = -0.95;
            } else if (flankAngled) {
              // Close gently at 54° vs spinning targets when outside combatRange; hold station at 71° inside!
              thrust =
                tgtSpinning && distance > combatRange * 1.15
                  ? 0.65
                  : radSpd > 35
                    ? -0.45
                    : 0.10;
            } else if (distance > combatRange * 1.25 && radSpd < 25) {
              // Overspeed-safe intercept burn so Corvettes close crisply without orbiting out of range
              const wantSpd = (s.def.maxCruiseSpeed || 200) * 0.96;
              solver.addIntercept(s, target, 0, wantSpd, 1.55, 2.0);
              precomposed = true;
              thrust = 1.0;
              if (s.boostFuel > boostFuelGate) boost = true;
            } else if (predD < combatRange * 0.72 && radSpd > 65) {
              // Predictive braking before overshooting past low-speed targets
              thrust = -0.85;
            } else if (distance < combatRange * 0.62) {
              thrust = radSpd > 25 ? -0.85 : isDestHull ? 0.35 : -0.45;
              if (isDestHull && radSpd <= 25 && !flankAngled) {
                desiredAngle = HB.Math.normalizeAngle(angleToTarget + this.orbitDir * 0.72);
              }
            } else if (distance > combatRange * 1.08) {
              thrust = 0.95;
              if (distance > combatRange * 1.18 && radSpd < 15 && s.boostFuel > boostFuelGate) {
                boost = true;
              }
            } else {
              // Keep steady speed-matched engagement distance without blasting 500m past a spinning Corvette
              thrust = radSpd > 38 ? -0.65 : radSpd < -22 ? 0.92 : isDestHull ? 0.55 : 0.22;
              if (radSpd < -30 && distance > combatRange * 0.90 && s.boostFuel > boostFuelGate) {
                thrust = 1.0;
                boost = true;
              }
            }
          }
        }
      }

      const steerIntent = { desiredAngle, thrust, boost, firePrimary, fireSecondary };
      this._applySteeringModifiers(
        steerIntent,
        { asteroids, starbase, allShips, projectiles, planetSafe, precomposed },
        STEERING_TUNING.corvette
      );
      if (steerIntent.boost && Math.abs(HB.Math.angleDelta(s.body.angle, steerIntent.desiredAngle)) > 0.78 && !planetSafe.forceBoost) {
        steerIntent.boost = false;
      }
      ({ desiredAngle, thrust, boost } = steerIntent);

      // Submarine Cloak Field steering: orbit cleanly for ~1.25s to break lock, then turn in for a +40% ambush volley!
      const cloakElapsed = (s.cloakMaxDuration || 6.5) - (s.cloakTimer || 0);
      if (s.cloaked && !planetSafe.emergency) {
        this.state = 'STEALTH FLANK';
        const safeStandOff = Math.max(430, (s.body.radius || 120) + (target.body.radius || 100) + 140);
        if (cloakElapsed < 1.15 || distance < safeStandOff * 0.85) {
          const tangentAngle = HB.Math.normalizeAngle(
            angleToTarget + this.orbitDir * (distance < safeStandOff ? 1.65 : 0.95)
          );
          desiredAngle = tangentAngle;
          thrust = 1.0;
          if (s.boostFuel > 35) boost = true;
        } else {
          desiredAngle = prowHitscan ? angleToTarget : this._computeLeadAngle(target, prowLeadSpeed, prowInherit);
          thrust = distance > safeStandOff + 140 ? 0.9 : 0.5;
        }
      }

      // Evaluate firing for 'primary' (LMB Knockout) and 'secondary' (RMB Tactical / Cloak Field) independently
      if (this.state !== 'RECHARGE' && this.state !== 'ESCORT') {
        const angleFromTargetToUs = Math.atan2(s.body.y - target.body.y, s.body.x - target.body.x);
        const onEnemyStern = Math.abs(HB.Math.angleDelta(target.body.angle, angleFromTargetToUs)) > 2.1;
        let primaryLoadedForAmbush = false;
        for (let pi = 0; pi < s.weapons.length; pi++) {
          if (s.weapons[pi].controlGroup === 'primary' && this._isSlotReady(pi, 0)) {
            primaryLoadedForAmbush = true;
            break;
          }
        }
        const readyToAmbush =
          !s.cloaked ||
          (cloakElapsed >= 1.08 && primaryLoadedForAmbush && (onEnemyStern || cloakElapsed >= 1.35 || (s.cloakTimer || 0) <= 1.3));

        for (let i = 0; i < s.weapons.length; i++) {
          const sl = s.weapons[i];
          if (sl.controlGroup === 'auto' || sl.controlGroup === 'steady' || sl.controlGroup === 'secondary_bank') continue;
          const w = sl.def;

          if (w.fireMode === 'cloak' || w.isCloak) {
            if (!s.cloaked && (sl.cooldownTimer || 0) <= 0 && !sl.offline && SkillFilter.canDecide(this)) {
              const ct = Sensors.scanCloakThreats(s, distance, allShips, projectiles);
              const safeDistance = ct.nearestHostileDist >= 400 && !ct.inboundDirect;
              const safeMulti = ct.closeHostiles <= 1;
              const frontShieldDown =
                s.hasQuadShields &&
                !s.isShieldUpOnArc('front') &&
                ct.nearestHostileDist >= 440 &&
                safeMulti &&
                !ct.inboundDirect;
              const ambushReady =
                primaryLoadedForAmbush &&
                safeDistance &&
                safeMulti &&
                !ct.ecmThreat &&
                distance >= 460 &&
                distance <= 880 &&
                s.hull / Math.max(1, s.maxHull) > 0.42;
              const dodgeHoming =
                (ct.inboundHeavyHoming && ct.nearestHostileDist >= 260 && !ct.inboundDirect) ||
                (ct.inboundHoming && safeDistance && safeMulti);

              if (dodgeHoming || frontShieldDown || ambushReady) {
                fireSecondary = true;
              }
            }
            continue;
          }

          if (sl.controlGroup === 'primary' && !readyToAmbush) continue;
          if (!SkillFilter.isSlotReady(this, i)) continue;

          const slotAimPt = this._computeTurretAimPoint(target, w, true);
          const fireGroup = Gunnery.evaluateWarshipMountFire(
            s,
            i,
            sl,
            target,
            distance,
            clearLOS,
            projectiles,
            'corvette',
            slotAimPt
          );
          if (fireGroup === 'primary') firePrimary = true;
          else if (fireGroup === 'secondary') fireSecondary = true;
        }
      }

      // Rational [Q] 3-State Power Shift for Corvette
      const corvBroadsideAngle = Math.abs(HB.Math.angleDelta(s.body.angle, angleToTarget)) > 0.72;
      this._updateWarshipShieldPosture(
        dt,
        target,
        distance,
        allShips,
        false,
        corvBroadsideAngle,
        effPreferredRange
      );

      this._commitControls(
        { desiredAngle, thrust, boost, firePrimary, fireSecondary, safetyBypass: steerIntent.safetyBypass },
        {
          markedTarget: target,
          shield: s.shieldMode !== 'off',
          suppressSecondaryWhenCloaked: true,
          useThrottleScale: true,
          throttleScaleFloor: 0.78,
          planetSafe,
          target,
          distance,
          allShips,
          projectiles,
          clearLOS
        }
      );
    },

    /**
     * SFB Overlapping-Arc Warship AI (Frigates & Cruisers):
     * - Uses 3 active combat facings ('front' Bow Pass, 'left' Port Flank, 'right' Starboard Flank).
     * - Closes bow-in (unmasking twin LF/RF Fore LMB guns + Cruiser Spinal Siege + strongest front shield),
     *   then shield-dances onto its healthiest flank (~86° beam -> twin Fore+Aft LMB guns) whenever the bow
     *   shield cracks, gets chewed down, or distance tightens into a sweeping pass.
     */
    _updateFrigate(dt, target, allShips, projectiles, asteroids, convoy, planets, fleetCtx) {
      const s = this.ship;
      const isCruiser = s.def.shipClass === 'Cruiser';
      const dx = target.body.x - s.body.x;
      const dy = target.body.y - s.body.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const angleToTarget = Math.atan2(dy, dx);
      const preferredRange = this._getPreferredRange();
      const kite = Sensors.updateKiteTelemetry(this._kiteState, dt, s, target, preferredRange);
      const clearLOS = this._hasClearLOS(target, asteroids, planets);
      const starbase = convoy ? convoy.starbase : null;
      const planetSafe = this._computePlanetSafety(planets);
      const followPlayer =
        this._isAlliedCombatShip(fleetCtx) &&
        (fleetCtx.fleetOrder === 'escort' || fleetCtx.fleetOrder === 'follow')
          ? fleetCtx.player
          : null;

      this.flipCommitTimer = Math.max(0, (this.flipCommitTimer || 0) - dt);
      if (!this.sfbFacing) this.sfbFacing = 'front';

      // Cache static SFB LMB/RMB battery groupings once per ship (eliminates 10+ array/closure allocs per 60Hz tick!)
      let mCache = this._frigateMountCache;
      if (!mCache) {
        const foreBroads = [];
        const portBroads = [];
        const stbdBroads = [];
        const portRmb = [];
        const stbdRmb = [];
        let spinalSlot = null;
        const mountBearsAt = (m, localRad) => {
          if (!m) return false;
          if (typeof s.isLocalAngleInMountArc === 'function') return s.isLocalAngleInMountArc(m, localRad, 0.02);
          const half = ((m.arcWidth || Math.PI) * 0.5) + 0.02;
          return Math.abs(HB.Math.angleDelta(m.arcCenter || 0, localRad)) <= half;
        };
        for (let i = 0; i < s.weapons.length; i++) {
          const w = s.weapons[i];
          if (!w) continue;
          if (w.controlGroup === 'primary') {
            if (mountBearsAt(w.mount, 0)) foreBroads.push(w);
            if (mountBearsAt(w.mount, -Math.PI * 0.5)) portBroads.push(w);
            if (mountBearsAt(w.mount, Math.PI * 0.5)) stbdBroads.push(w);
          } else if (w.controlGroup === 'secondary') {
            if (mountBearsAt(w.mount, -Math.PI * 0.5)) portRmb.push(w);
            if (mountBearsAt(w.mount, Math.PI * 0.5)) stbdRmb.push(w);
            if (!spinalSlot && w.def && (w.def.fireMode === 'spinal_siege' || w.def.isSpinalSiege)) {
              spinalSlot = w;
            }
          }
        }
        mCache = {
          foreBroads,
          portBroads,
          stbdBroads,
          portRmb,
          stbdRmb,
          spinalSlot,
          hasFlankLmb: portBroads.length > 0 || stbdBroads.length > 0
        };
        this._frigateMountCache = mCache;
      }
      const foreBroads = mCache.foreBroads;
      const portBroads = mCache.portBroads;
      const stbdBroads = mCache.stbdBroads;
      const portRmb = mCache.portRmb;
      const stbdRmb = mCache.stbdRmb;
      const spinalSlot = mCache.spinalSlot;
      const hasFlankLmb = mCache.hasFlankLmb;

      let foreReady = false;
      let portReady = false;
      let stbdReady = false;
      if (s.isSlotReadyToFire) {
        for (let i = 0; i < foreBroads.length; i++) {
          if (s.isSlotReadyToFire(foreBroads[i])) { foreReady = true; break; }
        }
        const pList = hasFlankLmb ? portBroads : portRmb;
        for (let i = 0; i < pList.length; i++) {
          if (s.isSlotReadyToFire(pList[i])) { portReady = true; break; }
        }
        const sList = hasFlankLmb ? stbdBroads : stbdRmb;
        for (let i = 0; i < sList.length; i++) {
          if (s.isSlotReadyToFire(sList[i])) { stbdReady = true; break; }
        }
      }
      const spinalReady = Boolean(spinalSlot && !spinalSlot.offline && (spinalSlot.cooldownTimer || 0) <= 0.6);

      // Pick dominant lead speed from active facing's primary turrets for aim convergence
      let leadSpeed = 760;
      let primaryDef = null;
      const preferredSlots =
        this.sfbFacing === 'front' ? foreBroads : this.sfbFacing === 'left' ? portBroads : stbdBroads;
      for (let i = 0; i < preferredSlots.length; i++) {
        const sl = preferredSlots[i];
        if (!primaryDef || !sl.offline) {
          primaryDef = sl.def;
          if (!this._isInstantBeamWeapon(sl.def) && (sl.def.aiLeadSpeed > 0 || sl.def.projectileSpeed > 0)) {
            leadSpeed = sl.def.aiLeadSpeed || sl.def.projectileSpeed;
          }
          if (!sl.offline) break;
        }
      }
      if (!primaryDef) {
        for (let i = 0; i < s.weapons.length; i++) {
          const sl = s.weapons[i];
          if (sl.controlGroup !== 'primary') continue;
          primaryDef = sl.def;
          if (!this._isInstantBeamWeapon(sl.def) && (sl.def.aiLeadSpeed > 0 || sl.def.projectileSpeed > 0)) {
            leadSpeed = sl.def.aiLeadSpeed || sl.def.projectileSpeed;
          }
          if (!sl.offline) break;
        }
      }
      const aimPt = primaryDef
        ? this._computeTurretAimPoint(target, primaryDef, true)
        : this._computeLeadPoint(target, leadSpeed, true);
      Gunnery.applyTurretAimToControls(s, aimPt, distance, 135);
      s.controls.markedTarget = target;

      if (s.canTriggerRepair && s.canTriggerRepair() && (s.getOfflineMountCount() >= 1 || s.engineDamage >= 0.4)) {
        s.triggerRepair(null, null, null);
      }

      const facingScore = (arcKey) => {
        const guns =
          arcKey === 'front'
            ? foreBroads
            : arcKey === 'left'
              ? hasFlankLmb
                ? portBroads
                : portRmb
              : hasFlankLmb
                ? stbdBroads
                : stbdRmb;
        const ready = arcKey === 'front' ? foreReady : arcKey === 'left' ? portReady : stbdReady;
        const shRatio = s.hasQuadShields ? s.getQuadShieldRatio(arcKey) : 0.7;
        const shDown = s.hasQuadShields && !s.isShieldUpOnArc(arcKey);
        const armMax =
          arcKey === 'front'
            ? (s.armor && s.armor.maxFront) || 1
            : arcKey === 'left'
              ? (s.armor && s.armor.maxLeft) || 1
              : (s.armor && s.armor.maxRight) || 1;
        const armRatio =
          s.hasDirectionalArmor && s.armor ? (s.armor[arcKey] || 0) / Math.max(1, armMax) : 1.0;
        let offCnt = 0;
        for (let gi = 0; gi < guns.length; gi++) {
          const b = guns[gi];
          if (b.offline || (b.ionFriedTimer || 0) > 1.5) offCnt++;
        }
        const offlineFrac = guns.length > 0 ? offCnt / guns.length : 0;
        const spinalBonus = arcKey === 'front' && spinalReady && !shDown && shRatio >= 0.25 ? 0.35 : 0;
        const frontLmbBonus = !hasFlankLmb && arcKey === 'front' && foreReady && !shDown ? 0.42 : 0;
        return (
          shRatio * 1.40 +
          armRatio * 0.65 +
          (ready ? 0.55 : 0) +
          spinalBonus +
          frontLmbBonus -
          (shDown ? 0.90 : 0) -
          offlineFrac * 1.05
        );
      };

      const scoreFront = facingScore('front');
      const scoreLeft = facingScore('left');
      const scoreRight = facingScore('right');
      const bestFlankKey = scoreLeft >= scoreRight ? 'left' : 'right';
      const bestFlankSign = bestFlankKey === 'left' ? -1 : 1;
      const bestFlankScore = Math.max(scoreLeft, scoreRight);

      const curArc = this.sfbFacing;
      const curGuns =
        curArc === 'front'
          ? foreBroads
          : curArc === 'left'
            ? hasFlankLmb
              ? portBroads
              : portRmb
            : hasFlankLmb
              ? stbdBroads
              : stbdRmb;
      const curShRatio = s.hasQuadShields ? s.getQuadShieldRatio(curArc) : 1;
      const curShDown = s.hasQuadShields && !s.isShieldUpOnArc(curArc);
      const curArmMax =
        curArc === 'front'
          ? (s.armor && s.armor.maxFront) || 1
          : curArc === 'left'
            ? (s.armor && s.armor.maxLeft) || 1
            : (s.armor && s.armor.maxRight) || 1;
      const curArmRatio = s.hasDirectionalArmor && s.armor ? (s.armor[curArc] || 0) / Math.max(1, curArmMax) : 1;
      const allCurDisabled =
        curGuns.length > 0 && curGuns.every((b) => b.offline || (b.ionFriedTimer || 0) > 1.5);

      // Compute engagement envelope before facing switch so close passes naturally wheel onto a flank
      const targetSpeed = target && target.body ? target.body.getSpeed() : 120;
      const targetTurtling = Boolean(
        target &&
          target.hasQuadShields &&
          (target.shieldMode === 'high_shields' || (targetSpeed < 42 && distance < 950))
      );
      const targetIsCruiser = Boolean(target && target.def && target.def.shipClass === 'Cruiser');
      const targetShd = (target && target.def && (target.def.shieldRadius || target.body.radius)) || 40;
      const ownShd = (s.def && (s.def.shieldRadius || s.body.radius)) || 40;
      const standoffPad = isCruiser
        ? Math.max(460, ownShd + targetShd * 0.72)
        : targetIsCruiser
          ? targetShd + ownShd * 0.5
          : Math.max(0, (ownShd + targetShd) * 0.45);
      const standoffMin = (targetTurtling ? 420 : Math.max(420, preferredRange * 0.68)) + standoffPad;
      const standoffMax = (targetTurtling ? 620 : Math.max(620, preferredRange * 0.96)) + standoffPad;

      const hasAftBroads = hasFlankLmb && (portBroads.length > 1 || stbdBroads.length > 1);
      // Detect head-on bow-charger (FaceTankRam / aggressive joust) so AI cuts oblique before ramming range
      const invDPre = distance > 1 ? 1 / distance : 0;
      const rXPre = dx * invDPre;
      const rYPre = dy * invDPre;
      const rvxPre = s.body.vx - (target.body.vx || 0);
      const rvyPre = s.body.vy - (target.body.vy || 0);
      const radSpdPre = rvxPre * rXPre + rvyPre * rYPre;
      const cruiseSpdPre = s.def.maxCruiseSpeed || 160;
      const angleFromTargetToUs = HB.Math.normalizeAngle(angleToTarget + Math.PI);
      const targetNoseErr =
        target && target.body ? Math.abs(HB.Math.angleDelta(target.body.angle, angleFromTargetToUs)) : Math.PI;
      const targetChargingBow = Boolean(
        target &&
          target.hasQuadShields &&
          targetNoseErr < 0.42 &&
          radSpdPre > cruiseSpdPre * 0.52 &&
          distance < standoffMax * 1.18
      );

      const targetIsSmallOrEscort = Boolean(target && target.body && target.body.radius < 150);

      // SFB 4×90° Quadrant Shield-Dancing transition logic (hysteresis via flipCommitTimer + SkillFilter cadence)
      if ((this.flipCommitTimer <= 0 && SkillFilter.canDecide(this)) || allCurDisabled) {
        if (curArc === 'front') {
          const bestFlankSh = s.hasQuadShields ? s.getQuadShieldRatio(bestFlankKey) : 0;
          const bestFlankUp = !s.hasQuadShields || s.isShieldUpOnArc(bestFlankKey);
          const bowCracked =
            bestFlankUp &&
            (hasFlankLmb
              ? (curShDown && bestFlankSh >= 0.30) ||
                (curShRatio < 0.28 && bestFlankSh >= curShRatio + 0.28) ||
                (curShDown && curArmRatio < 0.65 && bestFlankScore > scoreFront + 0.10)
              : (curShDown && bestFlankSh >= 0.30 && (!foreReady || curArmRatio < 0.72)) ||
                (!foreReady && curShRatio < 0.38 && bestFlankSh >= curShRatio + 0.28));
          const antiRamCut =
            !targetIsSmallOrEscort &&
            targetChargingBow &&
            bestFlankUp &&
            (curShDown || curShRatio < 0.46 || distance < standoffMin + 85);
          const closeBreak = hasFlankLmb && distance < standoffMin + 55 && bestFlankUp;
          if (allCurDisabled || bowCracked || antiRamCut || closeBreak) {
            this.sfbFacing = bestFlankKey;
            this.broadsideSide = bestFlankSign;
            this.flipCommitTimer = antiRamCut
              ? isCruiser
                ? 5.2
                : 2.5
              : isCruiser
                ? 6.5
                : hasFlankLmb
                  ? 4.8
                  : 1.8;
          }
        } else {
          const oppFlankKey = curArc === 'left' ? 'right' : 'left';
          const oppFlankSign = oppFlankKey === 'left' ? -1 : 1;
          const frontSh = s.hasQuadShields ? s.getQuadShieldRatio('front') : 0;
          const frontUp = !s.hasQuadShields || s.isShieldUpOnArc('front');
          const oppSh = s.hasQuadShields ? s.getQuadShieldRatio(oppFlankKey) : 0;
          const oppUp = !s.hasQuadShields || s.isShieldUpOnArc(oppFlankKey);
          const curScore = curArc === 'left' ? scoreLeft : scoreRight;
          const oppScore = curArc === 'left' ? scoreRight : scoreLeft;

          const flankCracked =
            (curShDown && curArmRatio < 0.65) || (curShRatio < 0.22 && (frontSh > 0.45 || oppSh > 0.55));
          const bowRecoveredForPass = hasFlankLmb
            ? !targetChargingBow &&
              distance > standoffMin + 130 &&
              frontUp &&
              frontSh >= 0.72 &&
              curShRatio < 0.45 &&
              scoreFront > curScore + 0.18
            : !targetChargingBow &&
              ((foreReady && (frontUp || curShDown || curShRatio < 0.30)) ||
                (frontUp && frontSh >= 0.52));

          if (allCurDisabled || flankCracked) {
            // Prefer swinging back to BOW if front is healthy (~70-85° turn vs ~160° full broadside flip!)
            if (frontUp && frontSh >= 0.28 && (scoreFront >= oppScore - 0.15 || !hasFlankLmb) && (distance > standoffMin || !hasFlankLmb) && !targetChargingBow) {
              this.sfbFacing = 'front';
              this.flipCommitTimer = isCruiser ? 5.5 : 2.4;
            } else if (oppUp && (oppSh >= 0.35 || oppScore > curScore + 0.25)) {
              this.sfbFacing = oppFlankKey;
              this.broadsideSide = oppFlankSign;
              this.flipCommitTimer = isCruiser ? 7.5 : 3.2;
            } else if (frontUp || !hasFlankLmb) {
              this.sfbFacing = 'front';
              this.flipCommitTimer = isCruiser ? 5.0 : 2.2;
            }
          } else if (bowRecoveredForPass) {
            this.sfbFacing = 'front';
            this.flipCommitTimer = isCruiser ? 5.2 : 2.4;
          }
        }
      }

      if (this.sfbFacing === 'left') this.broadsideSide = -1;
      else if (this.sfbFacing === 'right') this.broadsideSide = 1;

      const activeBroadReady =
        this.sfbFacing === 'front' ? foreReady : this.sfbFacing === 'left' ? portReady : stbdReady;
      const activeBroadSlot =
        (this.sfbFacing === 'front'
          ? foreBroads
          : this.sfbFacing === 'left'
            ? hasFlankLmb
              ? portBroads
              : portRmb
            : hasFlankLmb
              ? stbdBroads
              : stbdRmb
        ).find((b) => !b.offline) || null;
      // 4×90° Quadrant Offsets:
      // - 4-mount Cruiser (FP/FS + P/S): ~88° (1.54 rad) sits dead-center in 45°..135° Port/Stbd quadrant for full 2-gun beam salvos!
      // - 2-mount Front-LMB Frigate (F ±45° LMB + FP/FS RMB): ~72° (1.25 rad) cleanly crosses ±45° onto fresh flank shield while side RMB + MMB fire!
      const broadsideOffset = hasAftBroads
        ? activeBroadReady
          ? 1.54
          : 1.40
        : activeBroadReady
          ? 1.25
          : 1.18;

      let desiredAngle =
        this.sfbFacing === 'front'
          ? HB.Math.normalizeAngle(angleToTarget - this.broadsideSide * 0.14)
          : HB.Math.normalizeAngle(angleToTarget - this.broadsideSide * broadsideOffset);
      let thrust = 0.42;
      let boost = false;
      let firePrimary = false;
      let fireSecondary = false;
      let steerPrecomposed = false;

      // [1] ESCORT order holds protective formation near player (~240-400m) while defending against nearby threats
      const convoyCenter = !followPlayer && this.role === 'escort' ? this._getConvoyCentroid(convoy) : null;
      if (followPlayer) {
        const escortIntent = { desiredAngle, thrust, boost, firePrimary, fireSecondary };
        this._applyEscortTether(followPlayer, target, allShips, escortIntent, {
          mode: 'frigate',
          angleToTarget,
          distance,
          broadsideOffset: this.sfbFacing === 'front' ? 0.14 : broadsideOffset
        });
        ({ desiredAngle, thrust, boost } = escortIntent);
      } else if (convoyCenter && distance > 1250) {
        this.state = 'ESCORT';
        const distToConvoy = HB.Math.dist(s.body.x, s.body.y, convoyCenter.x, convoyCenter.y);
        const angleToConvoy = Math.atan2(convoyCenter.y - s.body.y, convoyCenter.x - s.body.x);
        desiredAngle = distToConvoy > 340 ? angleToConvoy : angleToConvoy + this.broadsideSide * 0.75;
        thrust = distToConvoy > 380 ? 0.85 : 0.3;
      } else {
        // Relative velocity along target line-of-sight (+ closing, - drifting outward)
        const rvx = rvxPre;
        const rvy = rvyPre;
        const rX = rXPre;
        const rY = rYPre;
        const radSpd = radSpdPre;
        const predDist = distance - radSpd * 1.15;
        const midRange = (standoffMin + standoffMax) * 0.5;
        // Tangential unit vector in shield-dance orbit direction (perp to LOS)
        const tX = rY * this.broadsideSide;
        const tY = -rX * this.broadsideSide;
        const cruiseSpd = cruiseSpdPre;
        const orbitSpd = cruiseSpd * (targetTurtling ? 0.62 : 0.68);
        const radWant = HB.Math.clamp((distance - midRange) * 0.48, -75, cruiseSpd * 0.85);
        const wantVx = (target.body.vx || 0) + tX * orbitSpd + rX * radWant;
        const wantVy = (target.body.vy || 0) + tY * orbitSpd + rY * radWant;
        const errX = wantVx - s.body.vx;
        const errY = wantVy - s.body.vy;
        const fwdErr = errX * Math.cos(s.body.angle) + errY * Math.sin(s.body.angle);

        const kitingTarget = Boolean(kite && (kite.isKiting || kite.isBackpedaling));
        const solver = this._steering;
        solver.reset();
        let precomposed = false;

        if (distance > standoffMax + 140) {
          this.state = kitingTarget ? 'PURSUIT' : 'APPROACH';
        } else if (this.sfbFacing === 'front') {
          this.state = 'BOW_PASS';
        } else {
          this.state = targetTurtling ? 'FLANK' : 'BROADSIDE';
        }

        if (this.state === 'APPROACH' || this.state === 'PURSUIT') {
          // SFB bow-in approach / anti-kiter pursuit: close cleanly using Context Steering velocity match
          if (kitingTarget) {
            solver.addAntiKitePursuit(
              s,
              {
                target,
                isBackpedaling: kite.isBackpedaling,
                isKiting: kite.isKiting,
                orbitDir: -this.broadsideSide,
                obliqueOffset: -this.broadsideSide * (hasAftBroads ? 0.24 : 0.16),
                maxLatFactor: 0.95
              },
              standoffMax * 0.85,
              1.6
            );
            precomposed = true;
          } else {
            solver.addIntercept(s, target, -this.broadsideSide * 0.12, cruiseSpd * 0.98, 1.55);
            precomposed = true;
          }
          const primaryRange =
            (activeBroadSlot && activeBroadSlot.def && activeBroadSlot.def.range) || (isCruiser ? 1400 : 1050);
          const bowAlignLimit = hasAftBroads ? 0.36 : 0.30;
          if (foreReady && distance <= primaryRange * 0.94 && !kitingTarget) {
            solver.addSeek(
              HB.Math.normalizeAngle(angleToTarget - this.broadsideSide * (bowAlignLimit * 0.45)),
              1.2,
              2.0
            );
          }
          thrust = !kitingTarget && radSpd > cruiseSpd * 0.92 && distance < standoffMax + 300 ? 0.42 : 1.0;
          if ((distance > standoffMax + 110 || kitingTarget) && radSpd < cruiseSpd * 0.95 && s.boostFuel > 18) {
            boost = true;
          }
        } else if (this.state === 'BOW_PASS') {
          // SFB Bow Attack Run: crisp bow alignment (±8°–12°) cleanly inside 90° Front LMB + Front Shield quadrant
          const bowSweep = spinalReady ? 0.10 : targetIsSmallOrEscort ? 0.08 : hasAftBroads ? 0.20 : 0.14;
          desiredAngle = HB.Math.normalizeAngle(angleToTarget - this.broadsideSide * bowSweep);
          if (kitingTarget && distance > standoffMin * 0.95) {
            // Anti-kiter bow pursuit: keep full throttle + boost to cut inside Plasma/broadside range
            solver.addAntiKitePursuit(
              s,
              {
                target,
                isBackpedaling: kite.isBackpedaling,
                isKiting: kite.isKiting,
                orbitDir: -this.broadsideSide,
                obliqueOffset: -this.broadsideSide * bowSweep,
                maxLatFactor: 0.95
              },
              standoffMin,
              1.5
            );
            precomposed = true;
            thrust = 1.0;
            if (distance > standoffMax * 0.85 && s.boostFuel > 20) boost = true;
          } else if (targetIsSmallOrEscort && !hasFlankLmb) {
            thrust = distance < standoffMin ? -0.45 : radSpd > 25 ? 0.15 : 0.68;
          } else if (distance < standoffMin + 55) {
            // Smoothly wheel past 45° onto healthiest flank instead of stalling or ramming
            desiredAngle = HB.Math.normalizeAngle(angleToTarget - this.broadsideSide * (hasAftBroads ? 1.48 : 1.24));
            thrust = 0.72;
          } else if (predDist > standoffMax) {
            thrust = 0.92;
          } else {
            // Brisk forward sweeping momentum (never stalling in front of heavy guns or FaceTankRam!)
            thrust = radSpd > cruiseSpd * 0.72 ? 0.35 : 0.68;
          }
        } else {
          // SFB Flank Shield-Dance Orbit (stays cleanly inside 45°..135° Port/Stbd quadrant!)
          const minOrbitOff = hasAftBroads ? 1.15 : 1.04;
          const maxOrbitOff = hasAftBroads ? 1.98 : 1.72;
          const inwardBias = HB.Math.clamp((predDist - midRange) / 300, -0.34, 0.48);
          const orbitOff = HB.Math.clamp(broadsideOffset - inwardBias, minOrbitOff, maxOrbitOff);
          desiredAngle = HB.Math.normalizeAngle(angleToTarget - this.broadsideSide * orbitOff);
          if (kitingTarget && distance > standoffMax * 0.86) {
            // Closing broadside tack: tighten intercept angle while maintaining broadside arc & High Engines!
            const tackOff = hasAftBroads ? 0.88 : 0.65;
            desiredAngle = HB.Math.normalizeAngle(angleToTarget - this.broadsideSide * tackOff);
            thrust = 1.0;
            if (distance > standoffMax * 0.95 && s.boostFuel > 20) boost = true;
          } else if (targetChargingBow && distance < standoffMax * 0.95) {
            // Cut laterally at full throttle (+ brief boost if close) so the bow-rammer overshoots past our nose!
            desiredAngle = HB.Math.normalizeAngle(angleToTarget - this.broadsideSide * (hasAftBroads ? 1.50 : 1.32));
            thrust = 1.0;
            if (distance < standoffMin + 120 && s.boostFuel > 28) boost = true;
          } else if (distance < standoffMin) {
            desiredAngle = HB.Math.normalizeAngle(
              angleToTarget - this.broadsideSide * Math.min(maxOrbitOff + 0.12, broadsideOffset + 0.32)
            );
            thrust = radSpd > 30 ? 0.32 : HB.Math.clamp(fwdErr / 80, 0.25, 0.78);
          } else if (predDist > standoffMax) {
            desiredAngle = HB.Math.normalizeAngle(
              angleToTarget - this.broadsideSide * (distance > standoffMax + 65 ? 0.88 : 1.05)
            );
            thrust = HB.Math.clamp(fwdErr / 70, 0.32, 0.92);
          } else {
            // Centripetal velocity throttle: keep brisk 65-68% cruise orbit without reverse-camping
            thrust = fwdErr >= 0 ? HB.Math.clamp(fwdErr / 75, 0.24, 0.85) : HB.Math.clamp(fwdErr / 110, -0.20, 0);
          }
        }
        steerPrecomposed = precomposed;
      }

      const steerIntent = { desiredAngle, thrust, boost, firePrimary, fireSecondary };
      this._applySteeringModifiers(
        steerIntent,
        { asteroids, starbase, allShips, projectiles, planetSafe, precomposed: steerPrecomposed },
        STEERING_TUNING.frigate
      );
      ({ desiredAngle, thrust, boost } = steerIntent);

      // Evaluate 'primary' (broadside knockout) and 'secondary' (dorsal tactical) independently
      if (this.state !== 'ESCORT') {
        for (let i = 0; i < s.weapons.length; i++) {
          const sl = s.weapons[i];
          if (sl.controlGroup === 'auto' || sl.controlGroup === 'steady' || sl.controlGroup === 'secondary_bank') continue;
          if (!SkillFilter.isSlotReady(this, i)) continue;
          const slotAimPt = this._computeTurretAimPoint(target, sl.def, true);
          const fireGroup = Gunnery.evaluateWarshipMountFire(
            s,
            i,
            sl,
            target,
            distance,
            clearLOS,
            projectiles,
            'frigate',
            slotAimPt
          );
          if (fireGroup === 'primary') firePrimary = true;
          else if (fireGroup === 'secondary') fireSecondary = true;
        }
      }

      // Rational [Q] 3-State Power Shift for Frigate / Cruiser
      const frigBroadsidePose = this.state === 'BROADSIDE' || this.state === 'BOW_PASS';
      this._updateWarshipShieldPosture(
        dt,
        target,
        distance,
        allShips,
        false,
        frigBroadsidePose,
        preferredRange
      );

      this._commitControls(
        { desiredAngle, thrust, boost, firePrimary, fireSecondary, safetyBypass: steerIntent.safetyBypass },
        {
          shield: s.shieldMode !== 'off',
          useThrottleScale: true,
          throttleScaleFloor: 0.80,
          planetSafe,
          target,
          distance,
          allShips,
          projectiles,
          clearLOS
        }
      );
    },

    /**
     * AI Secondary Capacitor Bank manager for Frigates, Destroyers & Cruisers:
     * Layer 2 (Gunnery.solveSecondaryBank) computes exact Ace PD/offense;
     * Layer 3 (SkillFilter.applySecondaryBank) applies monotonic lead, wander, and burst duty.
     */
    _updateSecondaryBankAI(target, distance, allShips, projectiles, clearLOS) {
      const scratch = this._secBankScratch || (this._secBankScratch = {});
      const bankSlots = Gunnery.solveSecondaryBank(
        this.ship,
        this,
        target,
        distance,
        allShips,
        projectiles,
        clearLOS,
        scratch
      );
      SkillFilter.applySecondaryBank(this, this.ship, scratch, bankSlots);
    },

    /**
     * Rational 3-Phase Slashing Attack-Run AI for Fighters & Strike Bombers against Warships
     * (Corvettes, Frigates, Siege Bastions):
     * - SETUP: Loops wide to a staggered flank/rear bearing at full cruise, recharging Reactor & Strike Bay.
     * - STRIKE: Slashes in at full throttle (never reverse-hovering!), unleashes Nose Gun + Strike Bay / Rockets
     *   while jinking laterally to outrun slow medium turrets and maximize AUTO tracking lag.
     * - EGRESS: Hard-banks away on afterburners after release or close pass (Bomber AUTO tail gunner covers astern),
     *   then picks a fresh flank vector for the next run.
     */
    _updateCapitalRaider(
      dt,
      target,
      shipsOrTarget,
      projectiles,
      asteroids,
      convoy,
      planets,
      fleetCtx,
      planetSafe,
      isAlliedFollow
    ) {
      const s = this.ship;
      const isBomber = s.def.shipClass === 'Bomber';
      const starbase = convoy ? convoy.starbase : null;

      const dx = target.body.x - s.body.x;
      const dy = target.body.y - s.body.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const angleToTarget = Math.atan2(dy, dx);
      const angleFromTargetToUs = HB.Math.normalizeAngle(angleToTarget + Math.PI);
      const targetExposedArc = target.classifyHitArc(s.body.x, s.body.y);
      const clearLOS = this._hasClearLOS(target, asteroids, planets);
      const boostThresh = 0.50;

      this.passTimer += dt;
      if (this.jinkTimer > 0) {
        this.jinkTimer = Math.max(0, this.jinkTimer - dt);
      }
      this.railEvadeTimer = Math.max(0, (this.railEvadeTimer || 0) - dt);

      const defendPlayer = isAlliedFollow && fleetCtx && fleetCtx.player ? fleetCtx.player : null;
      const threat = this._findIncomingThreat(projectiles, defendPlayer);
      const mineHazard = this._findMineHazard(projectiles);
      const mineSlotIdx = this._findSlotByPredicate((sl) => sl.weaponId === 'drift_mine');

      // Find Bomber's primary Strike Bay (medium secondary slot) if present
      let strikeSlotIdx = -1;
      for (let i = 0; i < s.weapons.length; i++) {
        const sl = s.weapons[i];
        if (sl && sl.controlGroup !== 'auto' && sl.mount && sl.mount.size === 'medium') {
          strikeSlotIdx = i;
          break;
        }
      }
      const strikeSlot = strikeSlotIdx >= 0 ? s.weapons[strikeSlotIdx] : null;

      // Check ALL rotating turrets on the target for Railgun/Lance charges or active beams aimed near us
      const turretThreats = Sensors.scanTargetTurretThreats(target, distance, angleFromTargetToUs);
      const targetChargingAtUs = turretThreats.targetChargingAtUs;
      const targetBeamingUs = turretThreats.targetBeamingUs;

      // Sticky Railgun/heavy-ordnance evasion (initiation & direction flips paced by SkillFilter cadence)
      const incomingRailThreat =
        threat &&
        !threat.projectile.isInterceptable() &&
        threat.timeToHit < 1.20 &&
        Boolean(threat.projectile.weapon.aiEvadeThreat || threat.projectile.weapon.id === 'railgun');

      if ((targetChargingAtUs || incomingRailThreat) && SkillFilter.canDecide(this)) {
        if (this.railEvadeTimer <= 0.1) {
          this.jinkDir = this.jinkDir ? -this.jinkDir : (HB.RNG.sim() < 0.5 ? 1 : -1);
        }
        this.railEvadeTimer = Math.max(this.railEvadeTimer, 1.0);
      }

      // Trigger crisp lateral jink weaves when taking fire or under incoming Flak/Rotary/Plasma/Ordnance
      const hotThreat =
        threat &&
        !threat.projectile.isInterceptable() &&
        threat.timeToHit < 0.58 &&
        threat.distance > 55 &&
        Boolean(threat.projectile.weapon.aiRaiderThreat);

      if ((hotThreat || (s.hitFlashTimer > 0.08 && distance < 680)) && this.jinkTimer <= 0 && SkillFilter.canDecide(this)) {
        this.jinkTimer = HB.RNG.simRange(0.76, 1.12);
        if (HB.RNG.sim() < 0.72) this.jinkDir *= -1;
      }

      const targetRad = target.body.radius || 64;
      const setupDist = targetRad + (isBomber ? 840 : 610);
      const egressDist = targetRad + (isBomber ? 860 : 570);
      const breakDist = targetRad + (isBomber ? 260 : 185);
      const energyRatio = s.energy / Math.max(1, s.maxEnergy);
      const boostRatio =
        typeof s.boostFuel === 'number' && s.maxBoostFuel > 0
          ? s.boostFuel / s.maxBoostFuel
          : energyRatio;
      const strikeBurstActive = Boolean(
        strikeSlot &&
          Array.isArray(s.burstQueue) &&
          s.burstQueue.some((item) => item && item.slot === strikeSlot)
      );

      // State transitions: SETUP -> STRIKE -> EGRESS -> SETUP
      if (this.passPhase === 'SETUP') {
        const strikeReady = !strikeSlot || strikeSlot.cooldownTimer <= (isBomber ? 0.85 : 0.65);
        const charged = boostRatio >= (isBomber ? 0.42 : 0.40);
        if (
          (charged && strikeReady && distance >= breakDist + 180 && distance <= setupDist + 360 && this.passTimer >= 0.85) ||
          this.passTimer >= 3.8
        ) {
          this.passPhase = 'STRIKE';
          this.passTimer = 0;
        }
      } else if (this.passPhase === 'STRIKE') {
        const bomberPayloadFired = Boolean(
          isBomber && strikeSlot && strikeSlot.cooldownTimer > 1.2 && !strikeBurstActive
        );
        const tookCloseHits =
          s.hitFlashTimer > 0.08 && distance < targetRad + 420 && this.passTimer > 0.65;
        const runTimedOut = this.passTimer >= (isBomber ? 4.8 : 2.65);
        if (distance < breakDist || bomberPayloadFired || boostRatio < 0.16 || runTimedOut || tookCloseHits) {
          this.passPhase = 'EGRESS';
          this.passTimer = 0;
          this.orbitDir = HB.RNG.sim() < 0.5 ? 1 : -1;
        }
      } else {
        // EGRESS
        if (distance >= egressDist || this.passTimer >= 3.2) {
          this.passPhase = 'SETUP';
          this.passTimer = 0;
          let nextOff = this.passOffset + this.orbitDir * HB.RNG.simRange(0.85, 1.45);
          nextOff = HB.Math.normalizeAngle(nextOff);
          if (Math.abs(nextOff) > 1.45) {
            nextOff = HB.RNG.simRange(-1.25, 1.25);
          }
          this.passOffset = nextOff;
        }
      }

      let desiredAngle = angleToTarget;
      let thrust = 0.92;
      let boost = false;
      let firePrimary = false;
      let fireSecondary = false;

      const triggerSlot = (idx) => {
        const sl = s.weapons[idx];
        if (!sl || sl.controlGroup === 'auto' || sl.controlGroup === 'secondary_bank' || sl.offline) return;
        if (sl.controlGroup === 'secondary') fireSecondary = true;
        else firePrimary = true;
      };

      const interceptSlotIdx =
        !isBomber && threat && threat.projectile.isInterceptable() && threat.distance < 210
          ? this._findBestInterceptSlot(threat.distance)
          : -1;

      const bomberBoostFloor = 0.18;
      const strikeReleaseRange =
        strikeSlot && strikeSlot.def ? (strikeSlot.def.aiRaiderMaxRange || strikeSlot.def.range * 0.86) + targetRad : 760;
      const bomberCommittedToRelease = Boolean(
        isBomber &&
          this.passPhase === 'STRIKE' &&
          distance <= strikeReleaseRange * 1.05 &&
          (strikeBurstActive || (strikeSlot && !strikeSlot.offline && (strikeSlot.cooldownTimer || 0) <= 0.45))
      );

      if (mineHazard && mineHazard.distance < 130) {
        this.state = 'EVADE MINE';
        desiredAngle = HB.Math.normalizeAngle(mineHazard.threatAngle + Math.PI);
        thrust = 1.0;
        if (boostRatio > 0.25) boost = true;
      } else if (!bomberCommittedToRelease && (targetChargingAtUs || targetBeamingUs || this.railEvadeTimer > 0)) {
        this.state = 'EVADE';
        desiredAngle = HB.Math.normalizeAngle(angleToTarget + this.jinkDir * (Math.PI * 0.55));
        thrust = 1.0;
        if (boostRatio > 0.14) boost = true;
      } else if (threat && threat.projectile.isInterceptable() && threat.distance < 210 && interceptSlotIdx >= 0) {
        this.state = 'INTERCEPT';
        desiredAngle = threat.threatAngle;
        thrust = 0.80;
        const aimErr = Math.abs(HB.Math.angleDelta(s.body.angle, threat.threatAngle));
        if (aimErr <= 0.28) triggerSlot(interceptSlotIdx);
      } else if (this.passPhase === 'SETUP') {
        this.state = 'SETUP RUN';
        // Stage around target's flank/rear away from its Q-Shield
        const stageBearing = HB.Math.normalizeAngle(target.body.angle + Math.PI + this.passOffset);
        const wpX = target.body.x + Math.cos(stageBearing) * setupDist;
        const wpY = target.body.y + Math.sin(stageBearing) * setupDist;
        desiredAngle = Math.atan2(wpY - s.body.y, wpX - s.body.x);
        if (this.jinkTimer > 0) {
          desiredAngle = HB.Math.normalizeAngle(desiredAngle + this.jinkDir * 0.32);
        } else if (isBomber && distance < 1450) {
          desiredAngle = HB.Math.normalizeAngle(desiredAngle + Math.sin(this.passTimer * 3.4) * 0.30);
        }
        thrust = isBomber && distance < 1450 ? 1.0 : 0.92;
        if (distance > setupDist + 280 && boostRatio > Math.max(0.55, boostThresh * 0.85)) {
          boost = true;
        } else if (isBomber && distance < 1450 && boostRatio > 0.58 && Math.sin(this.passTimer * 3.0) > 0.1) {
          boost = true;
        }
      } else if (this.passPhase === 'EGRESS') {
        this.state = 'EGRESS';
        // Hard-bank away at 125-155 deg on afterburners to open transversal velocity and break Railgun locks
        desiredAngle = HB.Math.normalizeAngle(angleToTarget + Math.PI + this.orbitDir * 0.52);
        if (this.jinkTimer > 0) {
          desiredAngle = HB.Math.normalizeAngle(desiredAngle + this.jinkDir * 0.34);
        }
        thrust = 1.0;
        if (boostRatio > bomberBoostFloor && distance < targetRad + 760) {
          boost = true;
        }
        if (mineSlotIdx >= 0 && energyRatio > 0.30 && this._shouldDropMine(mineSlotIdx, distance, target, projectiles)) {
          triggerSlot(mineSlotIdx);
        }
      } else {
        // STRIKE: High-speed afterburner slashing attack run (never cruises dead-straight into Railguns!)
        this.state = 'ATTACK RUN';
        const chosenSlotIdx = this._pickBestSlot(distance, targetExposedArc, target, projectiles);
        const chosenSlot = s.weapons[chosenSlotIdx] || s.weapons[0];
        const activeWeapon = chosenSlot ? chosenSlot.def : null;
        const leadWeapon = strikeBurstActive && strikeSlot && strikeSlot.def ? strikeSlot.def : activeWeapon;
        const aimAngle = this._aimAngleForWeapon(leadWeapon, target, angleToTarget);

        const maxFireDist = activeWeapon
          ? activeWeapon.aiRaiderMaxRange || activeWeapon.range * 0.86
          : 520;

        // Slash in obliquely on afterburners, weave laterally to throw off Railguns, and fire across the pass
        const closeWindow = maxFireDist + targetRad;
        if (distance > closeWindow) {
          desiredAngle = HB.Math.normalizeAngle(aimAngle + this.orbitDir * (isBomber ? 0.30 : 0.24));
          if (this.jinkTimer > 0) {
            desiredAngle = HB.Math.normalizeAngle(desiredAngle + this.jinkDir * 0.36);
          }
          thrust = 1.0;
          if (isBomber) {
            if (boostRatio > bomberBoostFloor && Math.abs(HB.Math.angleDelta(s.body.angle, desiredAngle)) < 0.85) {
              boost = true;
            }
          } else if (
            boostRatio > Math.max(0.50, boostThresh * 0.85) &&
            Math.abs(HB.Math.angleDelta(s.body.angle, desiredAngle)) < 0.65
          ) {
            boost = true;
          }
        } else {
          // Inside strike window: keep boosting & slashing laterally so Railguns can't pick off slow straight-line approaches
          const readyToSnap = Boolean(strikeBurstActive || (activeWeapon && Gunnery.isSlotReady(s, chosenSlotIdx, 12)));
          const jinkBias =
            this.jinkTimer > 0 && distance > targetRad + 290 && !strikeBurstActive
              ? this.jinkDir * 0.28
              : readyToSnap
                ? this.orbitDir * 0.08
                : this.orbitDir * (isBomber ? 0.24 : 0.14);
          desiredAngle = HB.Math.normalizeAngle(aimAngle + jinkBias);
          thrust = 1.0;
          if ((isBomber && boostRatio > bomberBoostFloor) || (hotThreat && boostRatio > 0.25)) {
            boost = true;
          }
        }

        if (activeWeapon && !activeWeapon.isMine && clearLOS && distance <= closeWindow) {
          const aimErr = Math.abs(HB.Math.angleDelta(s.body.angle, aimAngle));
          const baseTol = activeWeapon.aiRaiderAimTolerance || 0.22;
          if (aimErr <= baseTol && this._isSlotReady(chosenSlotIdx, 12)) {
            triggerSlot(chosenSlotIdx);
          }

          // Opportunistic dual-fire on slashing pass: Bomber fires Strike Bay + Nose Gun; Fighter chains Rockets/Pods
          for (let i = 0; i < s.weapons.length; i++) {
            if (i === chosenSlotIdx) continue;
            const other = s.weapons[i];
            if (!other || other.controlGroup === 'auto' || other.controlGroup === 'secondary_bank' || other.offline || !other.def || other.def.isMine) continue;
            const otherMax = other.def.aiRaiderMaxRange || other.def.range * 0.82;
            if (distance <= otherMax + targetRad && this._isSlotReady(i, 14)) {
              const otherLead = this._aimAngleForWeapon(other.def, target, angleToTarget);
              const otherErr = Math.abs(HB.Math.angleDelta(s.body.angle, otherLead));
              if (otherErr <= 0.28) {
                triggerSlot(i);
              }
            }
          }
        }
      }

      const steerIntent = {
        desiredAngle,
        thrust,
        boost,
        shield: false,
        firePrimary,
        fireSecondary
      };

      // Preserve Allied [1] ESCORT tether when player is outside danger zone
      if (isAlliedFollow && fleetCtx && fleetCtx.player && this.state !== 'INTERCEPT') {
        this._applyEscortTether(fleetCtx.player, target, shipsOrTarget, steerIntent, {
          mode: 'raider',
          energyRatio
        });
      }

      this._applySteeringModifiers(
        steerIntent,
        { asteroids, starbase, allShips: shipsOrTarget, projectiles, planetSafe },
        STEERING_TUNING.raider
      );

      this._commitControls(steerIntent, {
        useThrottleScale: true,
        throttleScaleFloor: 0.84,
        minFinalThrust: 0.72,
        planetSafe,
        shield: false,
        target,
        distance,
        allShips: shipsOrTarget,
        projectiles,
        clearLOS
      });
    }
  };

  Object.assign(HB.FighterAI.prototype, warshipMethods);

  HB.AIWarship = {
    methods: warshipMethods
  };
})(window);
