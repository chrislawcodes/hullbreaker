(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  if (!HB.FighterAI) return;

  const STEERING_TUNING = HB.AI_STEERING_TUNING;

  const warshipMethods = {
    /** Rational [Q] 3-State Power Shift selector for AI Corvettes & Frigates (HIGH SHIELDS / BALANCED / HIGH ENGINES) */
    _updateWarshipShieldPosture(dt, target, distance, allShips, forceOff, broadsideActive) {
      const s = this.ship;
      if (!s || s.def.hasShield === false || s.isOrbitalBase) return;
      this.shieldModeTimer = Math.max(0, (this.shieldModeTimer || 0) - dt);
      if (this.shieldModeTimer > 0 && !forceOff) return;

      let nearbyHostiles = 0;
      if (Array.isArray(allShips)) {
        for (let i = 0; i < allShips.length; i++) {
          const sh = allShips[i];
          if (!sh || !sh.alive || sh === s) continue;
          const hostile = HB.Targeting.isHostileTeam(s.team, sh.team, s._diplomacy);
          if (!hostile || sh.isFreighter) continue;
          if (HB.Math.dist(s.body.x, s.body.y, sh.body.x, sh.body.y) <= 780) {
            nearbyHostiles++;
          }
        }
      }

      if (s.hasQuadShields && s.shields) {
        const qs = s.shields;
        const facingKey = target ? s.classifyArmorArc(target.body.x, target.body.y) : 'front';
        const facingRatio = s.getQuadShieldRatio(facingKey);
        const facingDown = (qs.downTimers[facingKey] || 0) > 0 || (qs[facingKey] || 0) <= 0;
        const anyOtherHealthy =
          (!facingDown ? false : true) &&
          (['front', 'left', 'right', 'rear'].some(
            (k) => k !== facingKey && (qs.downTimers[k] || 0) <= 0 && s.getQuadShieldRatio(k) > 0.25
          ));
        const targetSpeed = target && target.body ? target.body.getSpeed() : 120;
        const targetTurtling = Boolean(
          target &&
            target.hasQuadShields &&
            (target.shieldMode === 'high_shields' || (targetSpeed < 42 && distance < 950))
        );
        const minRatio = Math.min(
          s.getQuadShieldRatio('front'),
          s.getQuadShieldRatio('left'),
          s.getQuadShieldRatio('right'),
          s.getQuadShieldRatio('rear')
        );

        const facingHitTimer = (qs.hitTimers && qs.hitTimers[facingKey]) || 0;
        const isCruiserHull = Boolean(s.def && s.def.shipClass === 'Cruiser');
        const farEngDist = isCruiserHull ? 1050 : 940;
        const isApproaching = this.state === 'APPROACH';
        let targetReceding = false;
        if (target && target.body && distance > 1) {
          const rX = (target.body.x - s.body.x) / distance;
          const rY = (target.body.y - s.body.y) / distance;
          const targetOutSpd = (target.body.vx || 0) * rX + (target.body.vy || 0) * rY;
          targetReceding = targetOutSpd > 45;
        }
        const shieldSkill =
          this.skill && typeof this.skill.shieldSkill === 'number' ? this.skill.shieldSkill : 0.7;
        const antiKite =
          this.skill && typeof this.skill.antiKiteSkill === 'number' ? this.skill.antiKiteSkill : 0.65;
        let desired = 'balanced';
        if (forceOff || distance > farEngDist + (1 - shieldSkill) * 380) {
          desired = 'high_engines';
        } else if (
          antiKite >= 0.45 &&
          (isApproaching || targetReceding) &&
          targetReceding &&
          distance > (isCruiserHull ? 740 : 620)
        ) {
          // Actively pursuing a kiting/receding target -> use HIGH ENGINES to close into broadside & MMB range
          desired = 'high_engines';
        } else if (shieldSkill >= 0.50 && facingDown && anyOtherHealthy && (this.flipCommitTimer || 0) > 1.0) {
          // Facing shield is DOWN mid-flip -> brief HIGH ENGINES burst to finish swinging a fresh shield in!
          desired = 'high_engines';
        } else if (
          shieldSkill >= 0.35 &&
          !isApproaching &&
          !broadsideActive &&
          !facingDown &&
          minRatio < 0.72 &&
          facingHitTimer >= 6.0 &&
          distance > 960
        ) {
          // Truly disengaged (not pursuing) with depleted quadrants -> brief HIGH SHIELDS recharge
          desired = 'high_shields';
        } else if (shieldSkill >= 0.40 && minRatio > 0.80 && distance > 860 && !broadsideActive) {
          desired = 'high_engines';
        } else {
          // BALANCED gives full turn authority, 1.0x shield integrity, and steady regen
          desired = 'balanced';
        }

        if (s.shieldMode !== desired) {
          s.setShieldMode(desired, null, null, null, true);
          this.shieldModeTimer = HB.Math.clamp(2.55 - shieldSkill * 1.65, 0.85, 2.55);
        }
        return;
      }

      let desired = forceOff || distance > 1180 ? 'off' : 'front';
      if (s.shieldMode !== desired) {
        s.setShieldMode(desired);
        this.shieldModeTimer = 0.85;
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
      const clearLOS = this._hasClearLOS(target, asteroids, planets);
      const starbase = convoy ? convoy.starbase : null;
      const planetSafe = this._computePlanetSafety(planets);
      const followPlayer =
        this._isAlliedCombatShip(fleetCtx) &&
        (fleetCtx.fleetOrder === 'escort' || fleetCtx.fleetOrder === 'follow')
          ? fleetCtx.player
          : null;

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
      if ((s.ecmJammedTimer || 0) > 0) {
        const jamAng = (s.animPhase || 0) * 3.7;
        const jamDist = Math.min(130, distance * 0.135);
        s.controls.aimWorldX = turretLead.x + Math.cos(jamAng) * jamDist;
        s.controls.aimWorldY = turretLead.y + Math.sin(jamAng) * jamDist;
      } else {
        s.controls.aimWorldX = turretLead.x;
        s.controls.aimWorldY = turretLead.y;
      }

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
        this._updateWarshipShieldPosture(dt, target, distance, allShips, false, false);
        return;
      }

      const threat = this._findIncomingThreat(projectiles, followPlayer);
      const shieldWin = this.skill ? this.skill.shieldWindow : 0.52;
      const boostThresh = this.skill ? this.skill.boostThreshold : 0.65;
      const canShield = s.energy > s.maxEnergy * (this.skill ? this.skill.shieldMinEnergyRatio : 0.2);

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
        : this._computeLeadAngle(target, primarySpeed, primaryInherit);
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
        const isGunboatCorvette = !isDestHull && !s.usesSecondaryCapacitor;
        const rvx = s.body.vx - (target.body.vx || 0);
        const rvy = s.body.vy - (target.body.vy || 0);
        const invD = distance > 1 ? 1 / distance : 0;
        const rX = dx * invD;
        const rY = dy * invD;
        const radSpd = rvx * rX + rvy * rY; // + closing, - drifting away
        const shieldSkill =
          this.skill && typeof this.skill.shieldSkill === 'number' ? this.skill.shieldSkill : 0.7;
        const antiKite =
          this.skill && typeof this.skill.antiKiteSkill === 'number' ? this.skill.antiKiteSkill : 0.65;
        const boostFuelGate = HB.Math.clamp(55 - antiKite * 28, 22, 58);

        if (this.state === 'RECHARGE') {
          desiredAngle = angleToTarget;
          thrust = distance < 340 ? -0.55 : 0.25;
        } else if (isGunboatCorvette && isAgileTarget) {
          // Anti-craft screen / pivot stance: keep agile Fighters & Bombers inside the 110° forward bow turret cone
          // instead of charging past them or accelerating in the wrong direction while turning!
          let bowOnline = false;
          for (let wi = 0; wi < s.weapons.length; wi++) {
            if (s.weapons[wi].armorArc === 'front' && !s.weapons[wi].offline) {
              bowOnline = true;
              break;
            }
          }
          desiredAngle = bowAimAngle;

          if (!bowOnline) {
            const foreShieldDown = Boolean(s.hasQuadShields && !s.isShieldUpOnArc('front'));
            const leftShieldRatio = s.hasQuadShields ? s.getQuadShieldRatio('left') : 0;
            const rightShieldRatio = s.hasQuadShields ? s.getQuadShieldRatio('right') : 0;
            if (shieldSkill >= 0.42 && foreShieldDown && Math.max(leftShieldRatio, rightShieldRatio) > 0.25) {
              const flankSign = leftShieldRatio >= rightShieldRatio ? 1 : -1;
              desiredAngle = HB.Math.normalizeAngle(angleToTarget + flankSign * 1.12);
            }
          }

          const primaryRange = primaryDef && primaryDef.range ? primaryDef.range : 600;
          const screenOuter = Math.max(effPreferredRange * 1.15, primaryRange * 0.88);
          if (distance > screenOuter && radSpd <= 35) {
            // Close with Newtonian lateral-velocity cancellation so Fighters/Bombers stay inside Autocannon range
            const wantSpd = (s.def.maxCruiseSpeed || 225) * 0.92;
            const perpX = -rY;
            const perpY = rX;
            const latSpd = rvx * perpX + rvy * perpY;
            const bvx = rX * wantSpd - perpX * HB.Math.clamp(latSpd * 0.70, -wantSpd * 0.72, wantSpd * 0.72);
            const bvy = rY * wantSpd - perpY * HB.Math.clamp(latSpd * 0.70, -wantSpd * 0.72, wantSpd * 0.72);
            if (Math.hypot(bvx, bvy) > 12) {
              desiredAngle = Math.atan2(bvy, bvx);
            }
            const alignErr = Math.abs(HB.Math.angleDelta(s.body.angle, desiredAngle));
            if (alignErr > 0.82) {
              // Still turning around: brake drift instead of rocketing away from the target!
              thrust = -0.35;
            } else if (alignErr > 0.45) {
              thrust = 0.45;
            } else {
              thrust = distance > screenOuter + 130 || radSpd < -15 ? 1.0 : 0.72;
              if (
                distance > Math.max(760, screenOuter + 140) &&
                radSpd < 25 &&
                s.boostFuel > boostFuelGate
              ) {
                boost = true;
              }
            }
          } else if (distance < effPreferredRange * 0.75 || radSpd > 35 || (distance < screenOuter && radSpd > 0)) {
            // Retro-brake (strictly governed by ship.js 42% bow-jet cap) and pivot nose onto lead angle
            // so diving Fighters remain inside the 110° forward bow turret cone
            thrust = radSpd > 45 || distance < effPreferredRange * 0.70 ? -0.85 : -0.60;
          } else {
            // Steady gun platform between 0.75x and screenOuter
            const alignErr = Math.abs(HB.Math.angleDelta(s.body.angle, desiredAngle));
            thrust = radSpd > 10 ? -0.45 : radSpd < -25 ? (alignErr < 0.70 ? 0.62 : -0.25) : 0.10;
          }
        } else if (this.state === 'APPROACH') {
          desiredAngle = angleToTarget + this.orbitDir * 0.14;
          thrust = 1.0;
          if (distance > effPreferredRange + 300 && s.boostFuel > 45) boost = true;
        } else {
          // Gentle weave-offset inside 90° Front quadrant (±45°) so Destroyer stays mobile & keeps all 3 prow guns on target
          const weaveOffset = isDestHull ? this.orbitDir * 0.28 : 0;
          desiredAngle = HB.Math.normalizeAngle(bowAimAngle + weaveOffset);

          // Rotate a fresh flank shield across the ±45° quadrant divider when front shield cracks or during LMB reload:
          // - Paired FP/FS RMB pods + 360° MMB keep firing cleanly while the flank shield absorbs incoming fire!
          // - Against agile Fighters/Bombers, a Gunboat Corvette stays nose-on while bow guns are online so Twin Autocannons keep tracking.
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

          if (
            shieldSkill >= 0.42 &&
            ((foreShieldDown && bestFlankShield > 0.25 && (!primaryReadyNow || (s.armor && s.armor.front < 45))) ||
              (isDestHull && !primaryReadyNow && foreShieldRatio < 0.32 && bestFlankShield > foreShieldRatio + 0.28)) &&
            (!isGunboatCorvette || !isAgileTarget || !bowOnline)
          ) {
            if (isDestHull) {
              // Cross cleanly past ±45° (1.14 rad ≈ 65°) onto fresh Port/Stbd shield between prow salvos while FP/FS RMB + MMB fire!
              const flankSign = leftShieldRatio >= rightShieldRatio ? 1 : -1;
              desiredAngle = HB.Math.normalizeAngle(angleToTarget + flankSign * 1.14);
            } else if (!primaryReadyNow) {
              const flankSign = leftShieldRatio >= rightShieldRatio ? 1 : -1;
              const shieldAngle = 1.12;
              desiredAngle = HB.Math.normalizeAngle(angleToTarget + flankSign * shieldAngle);
            }
          } else if (shieldSkill >= 0.35 && s.hasDirectionalArmor && s.armor) {
            const bestFlankArmor = Math.max(s.armor.left || 0, s.armor.right || 0);
            if ((!bowOnline || (s.armor.front <= 0 && !s.isShieldUpOnArc('front'))) && bestFlankArmor > 15 && !primaryReadyNow) {
              const flankSign = (s.armor.left || 0) >= (s.armor.right || 0) ? 1 : -1;
              const armorAngle = isDestHull ? 1.14 : 1.12;
              desiredAngle = HB.Math.normalizeAngle(angleToTarget + flankSign * armorAngle);
            }
          }
          // Newtonian drift compensation: reserve lateral-cancelling intercept burn for >1.45x range so prow guns keep bearing in combat!
          if (distance > effPreferredRange * 1.45 && radSpd < 15) {
            const wantSpd = (s.def.maxCruiseSpeed || 200) * 0.92;
            const perpX = -rY;
            const perpY = rX;
            const latSpd = rvx * perpX + rvy * perpY;
            const bvx = rX * wantSpd - perpX * HB.Math.clamp(latSpd * 0.65, -wantSpd * 0.72, wantSpd * 0.72);
            const bvy = rY * wantSpd - perpY * HB.Math.clamp(latSpd * 0.65, -wantSpd * 0.72, wantSpd * 0.72);
            if (Math.hypot(bvx, bvy) > 12) {
              desiredAngle = Math.atan2(bvy, bvx);
            }
            thrust = 1.0;
            if (s.boostFuel > boostFuelGate) boost = true;
          } else if (distance < effPreferredRange * 0.58) {
            thrust = radSpd > 25 ? -0.85 : isDestHull ? 0.35 : -0.45;
            if (isDestHull && radSpd <= 25) {
              desiredAngle = HB.Math.normalizeAngle(angleToTarget + this.orbitDir * 0.72);
            }
          } else if (distance > effPreferredRange * 1.08) {
            thrust = 0.95;
            if (distance > effPreferredRange * (1.35 - antiKite * 0.18) && radSpd < 10 && s.boostFuel > boostFuelGate) {
              boost = true;
            }
          } else {
            thrust = radSpd > 55 ? -0.55 : radSpd < -25 ? 0.90 : isDestHull ? 0.55 : 0.32;
            if (antiKite >= 0.60 && radSpd < -35 && distance > effPreferredRange * 0.95 && s.boostFuel > boostFuelGate) {
              thrust = 1.0;
              boost = true;
            }
          }
        }
      }

      const steerIntent = { desiredAngle, thrust, boost, firePrimary, fireSecondary };
      this._applySteeringModifiers(
        steerIntent,
        { asteroids, starbase, allShips, planetSafe },
        STEERING_TUNING.corvette
      );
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
            if (!s.cloaked && (sl.cooldownTimer || 0) <= 0 && !sl.offline) {
              let nearestHostileDist = distance;
              let closeHostiles = 0;
              let ecmThreat = false;
              if (Array.isArray(allShips)) {
                for (let hi = 0; hi < allShips.length; hi++) {
                  const h = allShips[hi];
                  if (!h || !h.alive || h === s) continue;
                  const hostile = HB.Targeting.isHostileTeam(s.team, h.team, s._diplomacy);
                  if (!hostile) continue;
                  const hd = HB.Math.dist(s.body.x, s.body.y, h.body.x, h.body.y);
                  if (hd < nearestHostileDist) nearestHostileDist = hd;
                  if (hd <= 640) closeHostiles++;
                  if (
                    hd <= 840 &&
                    Array.isArray(h.weapons) &&
                    h.weapons.some((hw) => hw && hw.def && hw.def.isEcm && !hw.offline)
                  ) {
                    ecmThreat = true;
                  }
                }
              }

              let inboundHoming = false;
              let inboundHeavyHoming = false;
              let inboundDirect = false;
              if (Array.isArray(projectiles)) {
                for (let pi = 0; pi < projectiles.length; pi++) {
                  const pr = projectiles[pi];
                  if (!pr || !pr.alive || !HB.Targeting.isHostileTeam(s.team, pr.team, s._diplomacy) || !pr.weapon) continue;
                  const pdx = s.body.x - pr.x;
                  const pdy = s.body.y - pr.y;
                  const pd = Math.hypot(pdx, pdy);
                  if (pr.weapon.homingTurnRate > 0) {
                    if (pd <= 440) {
                      inboundHoming = true;
                      if ((pr.weapon.damage || 0) >= 45) inboundHeavyHoming = true;
                    }
                  } else if (pd <= 290) {
                    const pspd = Math.hypot(pr.vx || 0, pr.vy || 0);
                    if (pspd > 40) {
                      const closing = ((pr.vx || 0) * pdx + (pr.vy || 0) * pdy) / Math.max(1, pd * pspd);
                      if (closing > 0.72) inboundDirect = true;
                    }
                  }
                }
              }

              const safeDistance = nearestHostileDist >= 400 && !inboundDirect;
              const safeMulti = closeHostiles <= 1;
              const frontShieldDown =
                s.hasQuadShields &&
                !s.isShieldUpOnArc('front') &&
                nearestHostileDist >= 440 &&
                safeMulti &&
                !inboundDirect;
              const ambushReady =
                primaryLoadedForAmbush &&
                safeDistance &&
                safeMulti &&
                !ecmThreat &&
                distance >= 460 &&
                distance <= 880 &&
                (s.hull / Math.max(1, s.maxHull)) > 0.42;
              const dodgeHoming =
                (inboundHeavyHoming && nearestHostileDist >= 260 && !inboundDirect) ||
                (inboundHoming && safeDistance && safeMulti);

              if (dodgeHoming || frontShieldDown || ambushReady) {
                fireSecondary = true;
              }
            }
            continue;
          }

          if (sl.controlGroup === 'primary' && !readyToAmbush) continue;

          const ownRangeOrigin =
            HB.Data && typeof HB.Data.getShipRangeOriginRadius === 'function'
              ? HB.Data.getShipRangeOriginRadius(s)
              : (s.def && s.def.shieldRadius) || (s.body && s.body.radius) || 0;
          const tgtSurf =
            (target.def && target.def.hasShield !== false && target.def.shieldRadius > 0
              ? target.def.shieldRadius
              : target.body && target.body.radius) || 0;
          const maxR = ownRangeOrigin + (w.range || 600) + tgtSurf;
          if (distance > maxR * 0.94) continue;
          if ((this.warshipFireDelayTimer || 0) > 0 && !sl.beamActive && !sl.tetherActive && !sl.charge) continue;
          if (!this._isSlotReady(i, s.maxEnergy * 0.12)) continue;

          if (!clearLOS && (w.fireMode === 'tether' || w.fireMode === 'beam' || w.fireMode === 'flash_lance')) {
            continue;
          }

          const mountPos = s.getMountWorldPos(sl);
          const targetShieldUp =
            typeof target.isShieldUpFacingPoint === 'function'
              ? target.isShieldUpFacingPoint(mountPos.x, mountPos.y)
              : Boolean(target.shieldActive);
          // Hold Breacher Pod (and legacy shield-blocked Ion) if target's facing shield is UP; hold Shield Disruptor if DOWN
          if (((w.isIon && !w.ionFiresThroughShields) || w.isBreacher) && targetShieldUp) {
            continue;
          }
          if (w.isShieldDisruptor && !targetShieldUp) {
            continue;
          }

          const aimPt = this._computeTurretAimPoint(target, w, false);
          const wantedAngle = Math.atan2(aimPt.y - mountPos.y, aimPt.x - mountPos.x);
          const aimErr = Math.abs(HB.Math.angleDelta(sl.worldAimAngle, wantedAngle));
          const tolScale = this.skill && this.skill.aimTolScale ? this.skill.aimTolScale : 1.0;
          const baseTol =
            w.fireMode === 'tether'
              ? 0.56
              : w.fireMode === 'cone'
                ? 0.62
                : w.fireMode === 'arc'
                  ? 0.48
                  : w.fireMode === 'beam' || w.fireMode === 'flash_lance'
                    ? 0.19
                    : w.id === 'railgun' || w.id === 'particle_lance'
                      ? 0.19
                      : w.id === 'interceptor_missiles' || w.id === 'pincer_cruise'
                        ? 0.40
                        : w.id === 'assault_rockets' || w.id === 'thermite_rockets'
                          ? 0.34
                          : w.id === 'shrapnel_cannon'
                            ? 0.32
                            : w.id === 'autocannon'
                              ? 0.28
                              : 0.24;
          const tol = baseTol * tolScale;

          const wantedLocal = HB.Math.angleDelta(s.body.angle, wantedAngle);
          const inFixedArc = Boolean(
            w.fixedPodLaunch &&
              s.isLocalAngleInMountArc(sl.mount, wantedLocal, 0.12)
          );
          if (inFixedArc || aimErr <= tol) {
            if (sl.controlGroup === 'primary') firePrimary = true;
            else if (sl.controlGroup === 'secondary') fireSecondary = true;
          }
        }
      }

      // Rational [Q] 3-State Power Shift for Corvette
      const corvBroadsideAngle = Math.abs(HB.Math.angleDelta(s.body.angle, angleToTarget)) > 0.72;
      this._updateWarshipShieldPosture(dt, target, distance, allShips, false, corvBroadsideAngle);

      this._commitControls(
        { desiredAngle, thrust, boost, firePrimary, fireSecondary },
        {
          markedTarget: target,
          shield: s.shieldMode !== 'off',
          suppressSecondaryWhenCloaked: true,
          useWarshipFireSlack: true,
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

      // Group 4 SFB LMB batteries by firing overlap: Fore (LF+RF), Port Beam (Port Fore+Aft), Stbd Beam (Stbd Fore+Aft)
      const mountBearsAt = (m, localRad) => {
        if (!m) return false;
        if (typeof s.isLocalAngleInMountArc === 'function') return s.isLocalAngleInMountArc(m, localRad, 0.02);
        const half = ((m.arcWidth || Math.PI) * 0.5) + 0.02;
        return Math.abs(HB.Math.angleDelta(m.arcCenter || 0, localRad)) <= half;
      };
      const foreBroads = s.weapons.filter((w) => w.controlGroup === 'primary' && mountBearsAt(w.mount, 0));
      const portBroads = s.weapons.filter((w) => w.controlGroup === 'primary' && mountBearsAt(w.mount, -Math.PI * 0.5));
      const stbdBroads = s.weapons.filter((w) => w.controlGroup === 'primary' && mountBearsAt(w.mount, Math.PI * 0.5));
      const portRmb = s.weapons.filter((w) => w.controlGroup === 'secondary' && mountBearsAt(w.mount, -Math.PI * 0.5));
      const stbdRmb = s.weapons.filter((w) => w.controlGroup === 'secondary' && mountBearsAt(w.mount, Math.PI * 0.5));
      const hasFlankLmb = portBroads.length > 0 || stbdBroads.length > 0;
      const foreReady = foreBroads.some((b) => s.isSlotReadyToFire && s.isSlotReadyToFire(b));
      const portReady = (hasFlankLmb ? portBroads : portRmb).some((b) => s.isSlotReadyToFire && s.isSlotReadyToFire(b));
      const stbdReady = (hasFlankLmb ? stbdBroads : stbdRmb).some((b) => s.isSlotReadyToFire && s.isSlotReadyToFire(b));
      const spinalSlot = s.weapons.find(
        (w) => w.controlGroup === 'secondary' && w.def && (w.def.fireMode === 'spinal_siege' || w.def.isSpinalSiege)
      );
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
      if ((s.ecmJammedTimer || 0) > 0) {
        const jamAng = (s.animPhase || 0) * 3.7;
        const jamDist = Math.min(135, distance * 0.135);
        s.controls.aimWorldX = aimPt.x + Math.cos(jamAng) * jamDist;
        s.controls.aimWorldY = aimPt.y + Math.sin(jamAng) * jamDist;
      } else {
        s.controls.aimWorldX = aimPt.x;
        s.controls.aimWorldY = aimPt.y;
      }
      s.controls.markedTarget = target;

      if (s.canTriggerRepair && s.canTriggerRepair() && (s.getOfflineMountCount() >= 1 || s.engineDamage >= 0.4)) {
        s.triggerRepair(null, null, null);
      }

      const shieldSkill =
        this.skill && typeof this.skill.shieldSkill === 'number' ? this.skill.shieldSkill : 0.7;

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
        const offlineFrac =
          guns.length > 0 ? guns.filter((b) => b.offline || (b.ionFriedTimer || 0) > 1.5).length / guns.length : 0;
        const shWeight = 0.55 + 0.85 * shieldSkill;
        const downPen = 0.35 + 0.55 * shieldSkill;
        const spinalBonus = arcKey === 'front' && spinalReady && !shDown && shRatio >= 0.25 ? 0.35 : 0;
        const frontLmbBonus = !hasFlankLmb && arcKey === 'front' && foreReady && !shDown ? 0.42 : 0;
        return (
          shRatio * shWeight +
          armRatio * 0.65 +
          (ready ? 0.55 : 0) +
          spinalBonus +
          frontLmbBonus -
          (shDown ? downPen : 0) -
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

      // SFB 4×90° Quadrant Shield-Dancing transition logic (hysteresis via flipCommitTimer prevents shimmying)
      if (this.flipCommitTimer <= 0 || allCurDisabled) {
        if (curArc === 'front') {
          const bestFlankSh = s.hasQuadShields ? s.getQuadShieldRatio(bestFlankKey) : 0;
          const bestFlankUp = !s.hasQuadShields || s.isShieldUpOnArc(bestFlankKey);
          const bowCracked =
            shieldSkill >= 0.40 &&
            bestFlankUp &&
            (hasFlankLmb
              ? (curShDown && bestFlankSh >= 0.30) ||
                (curShRatio < 0.28 && bestFlankSh >= curShRatio + 0.28) ||
                (curShDown && curArmRatio < 0.65 && bestFlankScore > scoreFront + 0.10)
              : (curShDown && bestFlankSh >= 0.30 && (!foreReady || curArmRatio < 0.72)) ||
                (!foreReady && curShRatio < 0.38 && bestFlankSh >= curShRatio + 0.28));
          const antiRamCut =
            shieldSkill >= 0.40 &&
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
            shieldSkill >= 0.45 &&
            ((curShDown && curArmRatio < 0.65) || (curShRatio < 0.22 && (frontSh > 0.45 || oppSh > 0.55)));
          const bowRecoveredForPass = hasFlankLmb
            ? shieldSkill >= 0.45 &&
              !targetChargingBow &&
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

        if (distance > standoffMax + 140) {
          this.state = 'APPROACH';
        } else if (this.sfbFacing === 'front') {
          this.state = 'BOW_PASS';
        } else {
          this.state = targetTurtling ? 'FLANK' : 'BROADSIDE';
        }

        if (this.state === 'APPROACH') {
          // SFB bow-in approach: close cleanly inside ±45° Front quadrant while firing Fore LMB + paired RMB!
          const wantSpd = cruiseSpd * 0.98;
          const perpX = -rY;
          const perpY = rX;
          const latSpd = rvx * perpX + rvy * perpY;
          const bvx = rX * wantSpd - perpX * HB.Math.clamp(latSpd * 0.65, -wantSpd * 0.55, wantSpd * 0.55);
          const bvy = rY * wantSpd - perpY * HB.Math.clamp(latSpd * 0.65, -wantSpd * 0.55, wantSpd * 0.55);
          const rawApproach = Math.hypot(bvx, bvy) > 12 ? Math.atan2(bvy, bvx) : angleToTarget;
          const primaryRange =
            (activeBroadSlot && activeBroadSlot.def && activeBroadSlot.def.range) || (isCruiser ? 1400 : 1050);
          const bowAlignLimit = hasAftBroads ? 0.36 : 0.30;
          if (foreReady && distance <= primaryRange * 0.94) {
            const clampedOff = HB.Math.clamp(HB.Math.angleDelta(angleToTarget, rawApproach), -bowAlignLimit, bowAlignLimit);
            desiredAngle = HB.Math.normalizeAngle(angleToTarget + clampedOff);
          } else {
            desiredAngle = rawApproach;
          }
          thrust = radSpd > cruiseSpd * 0.92 && distance < standoffMax + 300 ? 0.42 : 1.0;
          if (distance > standoffMax + 120 && radSpd < cruiseSpd * 0.95 && s.boostFuel > 20) {
            boost = true;
          }
        } else if (this.state === 'BOW_PASS') {
          // SFB Bow Attack Run: crisp bow alignment (±8°–12°) cleanly inside 90° Front LMB + Front Shield quadrant
          const bowSweep = spinalReady ? 0.10 : targetIsSmallOrEscort ? 0.08 : hasAftBroads ? 0.20 : 0.14;
          desiredAngle = HB.Math.normalizeAngle(angleToTarget - this.broadsideSide * bowSweep);
          if (targetIsSmallOrEscort && !hasFlankLmb) {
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
          if (targetChargingBow && distance < standoffMax * 0.95) {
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
      }

      const steerIntent = { desiredAngle, thrust, boost, firePrimary, fireSecondary };
      this._applySteeringModifiers(
        steerIntent,
        { asteroids, starbase, allShips, planetSafe },
        STEERING_TUNING.frigate
      );
      ({ desiredAngle, thrust, boost } = steerIntent);

      // Evaluate 'primary' (broadside knockout) and 'secondary' (dorsal tactical) independently
      if (this.state !== 'ESCORT') {
        const ownRangeOrigin =
          HB.Data && typeof HB.Data.getShipRangeOriginRadius === 'function'
            ? HB.Data.getShipRangeOriginRadius(s)
            : (s.def && s.def.shieldRadius) || (s.body && s.body.radius) || 0;
        const targetSurfaceR =
          (target.def && target.def.hasShield !== false && target.def.shieldRadius > 0
            ? target.def.shieldRadius
            : target.body && target.body.radius) || 0;
        for (let i = 0; i < s.weapons.length; i++) {
          const sl = s.weapons[i];
          if (sl.controlGroup === 'auto' || sl.controlGroup === 'steady' || sl.controlGroup === 'secondary_bank') continue;
          const w = sl.def;
          const maxR = ownRangeOrigin + (w.range || 680) + targetSurfaceR;
          if (distance > maxR * 0.96) continue;
          if ((this.warshipFireDelayTimer || 0) > 0 && !sl.beamActive && !sl.tetherActive && !sl.charge) continue;
          if (!this._isSlotReady(i, 0)) continue;

          if (w.fireMode === 'decoy' || w.isDecoy) {
            const pullR = w.decoyPullRadius || 920;
            let inboundOrdnance = false;
            if (Array.isArray(projectiles)) {
              for (let pi = 0; pi < projectiles.length; pi++) {
                const pr = projectiles[pi];
                if (!pr || !pr.alive || !HB.Targeting.isHostileTeam(s.team, pr.team, s._diplomacy) || !pr.weapon || !(pr.weapon.homingTurnRate > 0)) continue;
                if (HB.Math.dist(s.body.x, s.body.y, pr.x, pr.y) <= pullR * 0.92) {
                  inboundOrdnance = true;
                  break;
                }
              }
            }
            const cloakedNear = Boolean(target && target.cloaked && distance <= (w.decoyRevealRadius || 820));
            const lowShieldPressure = Boolean(s.shields && distance <= 760 && (s.hull / Math.max(1, s.maxHull)) < 0.85);
            if (inboundOrdnance || cloakedNear || lowShieldPressure) {
              if (sl.controlGroup === 'secondary') fireSecondary = true;
              else firePrimary = true;
            }
            continue;
          }

          if (w.fireMode === 'tractor' || w.isTractor) {
            if (!target.cloaked && clearLOS && distance <= (ownRangeOrigin + (w.range || 760) + targetSurfaceR) * 0.96) {
              const mountPos = s.getMountWorldPos(sl);
              const wantedAngle = Math.atan2(target.body.y - mountPos.y, target.body.x - mountPos.x);
              const aimErr = Math.abs(HB.Math.angleDelta(sl.worldAimAngle, wantedAngle));
              if (aimErr <= 0.55) {
                if (sl.controlGroup === 'secondary') fireSecondary = true;
                else firePrimary = true;
              }
            }
            continue;
          }

          if (w.fireMode === 'ppd' || w.isPpd) {
            const minR = (w.ppdMinRange || 650) + 40;
            const maxR = (w.ppdMaxRange || 2550) * 0.96;
            const edgeDist = Math.max(0, distance - ownRangeOrigin - targetSurfaceR);
            if (!target.cloaked && clearLOS && edgeDist >= minR && edgeDist <= maxR) {
              const mountPos = s.getMountWorldPos(sl);
              const wantedAngle = Math.atan2(target.body.y - mountPos.y, target.body.x - mountPos.x);
              const aimErr = Math.abs(HB.Math.angleDelta(sl.worldAimAngle, wantedAngle));
              if (aimErr <= 0.52) {
                if (sl.controlGroup === 'secondary') fireSecondary = true;
                else firePrimary = true;
              }
            }
            continue;
          }

          if (w.fireMode === 'spinal_siege' || w.isSpinalSiege) {
            if (!target.cloaked && distance <= (ownRangeOrigin + (w.range || 3400) + targetSurfaceR) * 0.94) {
              const wantedAngle = Math.atan2(target.body.y - s.body.y, target.body.x - s.body.x);
              const bowErr = Math.abs(HB.Math.angleDelta(s.body.angle, wantedAngle));
              if (bowErr <= 0.24) {
                if (sl.controlGroup === 'secondary') fireSecondary = true;
                else firePrimary = true;
              }
            }
            continue;
          }

          if (w.isMissileStorm) {
            if (!target.cloaked && distance <= (ownRangeOrigin + (w.range || 2850) + targetSurfaceR) * 0.94) {
              if (sl.controlGroup === 'secondary') fireSecondary = true;
              else firePrimary = true;
            }
            continue;
          }

          if (w.isPlasmaTorpedo && distance > Math.min(2150 + ownRangeOrigin, (ownRangeOrigin + (w.range || 2750)) * 0.80)) {
            continue;
          }

          if (!clearLOS && (w.fireMode === 'tether' || w.fireMode === 'beam' || w.fireMode === 'flash_lance')) {
            continue;
          }

          const mountPos = s.getMountWorldPos(sl);
          const targetShieldUp =
            typeof target.isShieldUpFacingPoint === 'function'
              ? target.isShieldUpFacingPoint(mountPos.x, mountPos.y)
              : Boolean(target.shieldActive);
          // Hold Breacher Pod (and legacy shield-blocked Ion) if target's facing shield is UP; hold Shield Disruptor if DOWN
          if (((w.isIon && !w.ionFiresThroughShields) || w.isBreacher) && targetShieldUp) {
            continue;
          }
          if (w.isShieldDisruptor && !targetShieldUp) {
            continue;
          }

          const shotPt = this._computeTurretAimPoint(target, w, false);
          const wantedAngle = Math.atan2(shotPt.y - mountPos.y, shotPt.x - mountPos.x);
          const aimErr = Math.abs(HB.Math.angleDelta(sl.worldAimAngle, wantedAngle));
          const tolScale = this.skill && this.skill.aimTolScale ? this.skill.aimTolScale : 1.0;
          const baseTol =
            w.fireMode === 'tether'
              ? 0.56
              : w.fireMode === 'cone'
                ? 0.62
                : w.fireMode === 'arc'
                  ? 0.52
                  : w.fireMode === 'flash_lance' ||
                      w.id === 'railgun' ||
                      w.id === 'heavy_railgun' ||
                      w.id === 'heavy_lance'
                    ? 0.185
                    : w.fireMode === 'beam'
                      ? 0.19
                      : w.id === 'pincer_cruise' || w.id === 'missile_storm'
                        ? 0.38
                        : w.fireMode === 'rotary' || w.id === 'flak_curtain' || w.id === 'mlrs_barrage'
                          ? 0.28
                          : 0.24;
          const tol = baseTol * tolScale;

          const wantedLocal = HB.Math.angleDelta(s.body.angle, wantedAngle);
          const inFixedArc = Boolean(
            w.fixedPodLaunch &&
              s.isLocalAngleInMountArc(sl.mount, wantedLocal, 0.12)
          );
          if (inFixedArc || aimErr <= tol) {
            if (sl.controlGroup === 'primary') firePrimary = true;
            else if (sl.controlGroup === 'secondary') fireSecondary = true;
          }
        }
      }

      // Rational [Q] 3-State Power Shift for Frigate / Cruiser
      const frigBroadsidePose = this.state === 'BROADSIDE' || this.state === 'BOW_PASS';
      this._updateWarshipShieldPosture(dt, target, distance, allShips, false, frigBroadsidePose);

      this._commitControls(
        { desiredAngle, thrust, boost, firePrimary, fireSecondary },
        {
          shield: s.shieldMode !== 'off',
          useWarshipFireSlack: true,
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
     * Priority 1: Intercept incoming hostile torpedoes/missiles and close Fighters/Bombers.
     * Priority 2: Suppress enemy warship shields/armor while keeping a capacitor reserve if target carries ordnance.
     * Scales smoothly across pilot skill Levels 1–10 via skill.secBankSkill.
     */
    _updateSecondaryBankAI(target, distance, allShips, projectiles, clearLOS) {
      const s = this.ship;
      s.controls.fireSecondaryBank = false;
      s.controls.secondaryAimWorldX = null;
      s.controls.secondaryAimWorldY = null;

      if (!s.usesSecondaryCapacitor) return;
      const bankDef = typeof s.getSecondaryBankWeaponDef === 'function' ? s.getSecondaryBankWeaponDef() : null;
      if (!bankDef) return;

      const bankSlots = [];
      for (let i = 0; i < s.weapons.length; i++) {
        const sl = s.weapons[i];
        if (sl && sl.controlGroup === 'secondary_bank' && !sl.offline && (sl.ionFriedTimer || 0) <= 0) {
          bankSlots.push(sl);
        }
      }
      if (bankSlots.length === 0) return;

      const secSkill =
        this.skill && typeof this.skill.secBankSkill === 'number' ? this.skill.secBankSkill : 0.75;
      const leadScale = this.skill ? this.skill.leadFactor : 1.0;
      const secAimErr = (1 - secSkill) * 0.46;
      const applySecNoise = (wx, wy) => {
        if (secAimErr <= 0.005) return { x: wx, y: wy };
        const rdx = wx - s.body.x;
        const rdy = wy - s.body.y;
        const rD = Math.hypot(rdx, rdy);
        if (rD < 1) return { x: wx, y: wy };
        const ang = Math.atan2(rdy, rdx) + this._aimWanderOffset() * secAimErr;
        return { x: s.body.x + Math.cos(ang) * rD, y: s.body.y + Math.sin(ang) * rD };
      };
      // Novice MMB gunners fire in hesitant bursts; Ace L10 gunners maintain continuous 100% disciplined fire
      const secDutyActive = secSkill >= 0.99 || ((this._secBankCycle || 0) < 2.4 * (0.20 + 0.80 * secSkill));

      const cap = s.secCap || 0;
      const isContinuous = (bankDef.secCapMode || 'tap') === 'continuous';
      const minShotCap = isContinuous ? 12 : Math.max(10, bankDef.secCapCost || 20);
      if (s.secCapLocked || cap < minShotCap) {
        this._secCapCharging = true;
      }

      const isInSecBankArc = (wx, wy) => {
        for (let i = 0; i < bankSlots.length; i++) {
          const sl = bankSlots[i];
          const m = sl.mount;
          if (!m || (m.arcWidth || Math.PI * 2) >= Math.PI * 1.95) return true;
          const mPos = s.getMountWorldPos(sl);
          const worldAng = Math.atan2(wy - mPos.y, wx - mPos.x);
          const localAng = HB.Math.angleDelta(s.body.angle, worldAng);
          const rel = HB.Math.angleDelta(m.arcCenter || 0, localAng);
          if (Math.abs(rel) <= (m.arcWidth || Math.PI) * 0.5 + 0.14) return true;
        }
        return false;
      };

      const maxRange =
        HB.Data && typeof HB.Data.getWeaponOuterRange === 'function'
          ? HB.Data.getWeaponOuterRange(s, bankDef, bankDef.range || 680)
          : bankDef.range || 680;

      // Priority 1: Hostile interceptable ordnance or strike craft inside bank range & arc
      let bestThreat = null;
      let bestScore = -1;

      const targetInBankRange = Boolean(
        target &&
          target.alive &&
          !target.cloaked &&
          distance <= maxRange * 0.96 + (target.body.radius || 0) &&
          isInSecBankArc(target.body.x, target.body.y)
      );

      const bankInherit =
        typeof bankDef.inheritVelocityFactor === 'number' ? bankDef.inheritVelocityFactor : 0.25;

      if (Array.isArray(projectiles) && secSkill >= 0.52) {
        const pdRangeMult = 1.05 + 0.55 * secSkill;
        const selfVx = (s.body && s.body.vx) || 0;
        const selfVy = (s.body && s.body.vy) || 0;
        for (let i = 0; i < projectiles.length; i++) {
          const p = projectiles[i];
          if (!p || !p.alive || !HB.Targeting.isHostileTeam(s.team, p.team, s._diplomacy)) continue;
          if (typeof p.isInterceptable !== 'function' || !p.isInterceptable()) continue;
          const dmg = (p.weapon && p.weapon.damage) || 24;
          const isHeavyOrdnance = Boolean(
            p.weapon && (p.weapon.id === 'thermite_rockets' || p.weapon.category === 'torpedo' || p.weapon.category === 'ordnance')
          );
          // During a close warship broadside duel, always divert MMB PD for Thermite / heavy anti-ship ordnance (>=20 dmg)
          if (targetInBankRange && !isHeavyOrdnance && dmg < 28) continue;
          const d = HB.Math.dist(s.body.x, s.body.y, p.x, p.y);
          // v0.19.14 PD: engage inbound ordnance where the shells will MEET it, not where it is now.
          if (d > maxRange * pdRangeMult) continue;
          const closing =
            (p.vx * (s.body.x - p.x) + p.vy * (s.body.y - p.y)) / Math.max(1, d);
          if (closing < -40) continue; // Ignore ordnance flying away
          const shellSpd = Math.max(350, bankDef.projectileSpeed || 740);
          const interceptD = (d * shellSpd) / (shellSpd + Math.max(0, closing));
          if (interceptD > maxRange * 0.95) continue;
          const tLead = HB.Math.clamp(d / (shellSpd + Math.max(0, closing)), 0.02, 0.7) * leadScale;
          const leadPt = applySecNoise(
            p.x + ((p.vx || 0) - selfVx * bankInherit) * tLead,
            p.y + ((p.vy || 0) - selfVy * bankInherit) * tLead
          );
          if (!isInSecBankArc(leadPt.x, leadPt.y)) continue;
          const score = 150 + dmg * 1.4 + (1 - Math.min(1, interceptD / maxRange)) * 120 + (closing > 30 ? 80 : 0);
          if (score > bestScore) {
            bestScore = score;
            bestThreat = { x: leadPt.x, y: leadPt.y, vx: p.vx || 0, vy: p.vy || 0, dist: d, isOrdnance: true };
          }
        }
      }

      let preTrackThreat = null;
      let preTrackDist = Infinity;

      if (!bestThreat && Array.isArray(allShips)) {
        const shellSpd = Math.max(420, bankDef.projectileSpeed || 960);
        const selfR = (s.body && s.body.radius) || 0;
        const selfVx = (s.body && s.body.vx) || 0;
        const selfVy = (s.body && s.body.vy) || 0;
        for (let i = 0; i < allShips.length; i++) {
          const e = allShips[i];
          if (!e || !e.alive || !HB.Targeting.isHostileTeam(s.team, e.team, s._diplomacy) || e.cloaked) continue;
          const d = HB.Math.dist(s.body.x, s.body.y, e.body.x, e.body.y);
          const effMaxD = maxRange * 0.96 + selfR + ((e.body && e.body.radius) || 0);
          const tLead = HB.Math.clamp(Math.max(0, d - selfR) / shellSpd, 0.02, 0.65) * leadScale;
          const leadPt = applySecNoise(
            e.body.x + ((e.body.vx || 0) - selfVx * bankInherit) * tLead,
            e.body.y + ((e.body.vy || 0) - selfVy * bankInherit) * tLead
          );
          if (!isInSecBankArc(leadPt.x, leadPt.y)) continue;
          if (d <= effMaxD) {
            const score = 80 + (1 - Math.min(1, d / Math.max(1, effMaxD))) * 60;
            if (score > bestScore) {
              bestScore = score;
              bestThreat = { x: leadPt.x, y: leadPt.y, vx: e.body.vx || 0, vy: e.body.vy || 0, dist: d, isOrdnance: false };
            }
          } else if (secSkill >= 0.55 && d <= effMaxD * 1.45 && d < preTrackDist) {
            preTrackDist = d;
            preTrackThreat = { x: leadPt.x, y: leadPt.y };
          }
        }
      }

      if (bestThreat) {
        // Always track the threat so turrets pre-slew onto the lead point
        s.controls.secondaryAimWorldX = bestThreat.x;
        s.controls.secondaryAimWorldY = bestThreat.y;
        const capSlack = Math.round((1 - secSkill) * 26);
        const resumeCap = bestThreat.isOrdnance
          ? Math.max(minShotCap, (isContinuous ? 28 : (bankDef.secCapCost || 16)) + capSlack)
          : Math.max(minShotCap, (isContinuous ? 34 : Math.min(48, (bankDef.secCapCost || 16) * 2)) + capSlack);
        if (s.secCapLocked) return;
        if (this._secCapCharging) {
          if (cap < resumeCap) return;
          this._secCapCharging = false;
        }
        // Skilled gunners hold fire until turret aligns within ~16 deg so AI Flak never wastes cap mid-slew
        const alignTol = (bestThreat.isOrdnance ? 0.34 : 0.28) * (1.85 - 0.85 * secSkill);
        let turretAligned = false;
        for (let i = 0; i < bankSlots.length; i++) {
          const sl = bankSlots[i];
          const mPos = s.getMountWorldPos(sl);
          const wantAng = Math.atan2(bestThreat.y - mPos.y, bestThreat.x - mPos.x);
          if (Math.abs(HB.Math.angleDelta(sl.worldAimAngle, wantAng)) <= alignTol) {
            turretAligned = true;
            break;
          }
        }
        if (turretAligned && secDutyActive) {
          s.controls.fireSecondaryBank = true;
        }
        return;
      }

      if (preTrackThreat) {
        // Pre-slew Flak turrets toward approaching strike craft before they cross maxRange
        s.controls.secondaryAimWorldX = preTrackThreat.x;
        s.controls.secondaryAimWorldY = preTrackThreat.y;
      }

      // Priority 2: Offensive shield-pin / sustained pressure on primary warship target (when inside bank arc)
      if (!target || !target.alive || target.cloaked || this.state === 'ESCORT') return;
      if (distance > maxRange * 0.96 + (target.body.radius || 0)) return;
      if (!isInSecBankArc(target.body.x, target.body.y)) return;
      if (!clearLOS && !(bankDef.homingTurnRate > 0)) return;

      // Keep a PD capacitor reserve when dueling an ordnance-armed opponent (skilled gunners manage reserve better)
      let targetHasOrdnance = false;
      if (secSkill >= 0.45 && Array.isArray(target.weapons)) {
        for (let i = 0; i < target.weapons.length; i++) {
          const tw = target.weapons[i] && target.weapons[i].def;
          if (tw && (tw.category === 'ordnance' || tw.category === 'torpedo' || tw.category === 'missile' || tw.category === 'mlrs')) {
            targetHasOrdnance = true;
            break;
          }
        }
      }

      const reserve =
        bankDef.id === 'interceptor_pods'
          ? targetHasOrdnance
            ? 74
            : 50
          : targetHasOrdnance
            ? Math.round(18 + 18 * secSkill)
            : Math.round(10 + 10 * secSkill);
      if (s.secCapLocked || cap < reserve) {
        this._secCapCharging = true;
        return;
      }
      if (this._secCapCharging) {
        const resumeOffense =
          Math.max(reserve + 24, isContinuous ? 62 : Math.min(60, (bankDef.secCapCost || 20) * 2)) +
          Math.round((1 - secSkill) * 18);
        if (cap < resumeOffense) return;
        this._secCapCharging = false;
      }

      const projSpd = bankDef.fireMode === 'beam' ? 9999 : Math.max(380, bankDef.projectileSpeed || 740);
      const rawAimPt =
        projSpd > 5000
          ? { x: target.body.x, y: target.body.y }
          : this._computeLeadPoint(target, projSpd, true, bankInherit);
      const aimPt = applySecNoise(rawAimPt.x, rawAimPt.y);
      s.controls.secondaryAimWorldX = aimPt.x;
      s.controls.secondaryAimWorldY = aimPt.y;
      if (secDutyActive) {
        s.controls.fireSecondaryBank = true;
      }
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
      const boostThresh = this.skill ? this.skill.boostThreshold : 0.62;
      const allowIntercept = this.skill ? this.skill.interceptMissiles : true;
      const jinkSkill =
        this.skill && typeof this.skill.jinkSkill === 'number' ? this.skill.jinkSkill : 0.7;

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
      let targetChargingAtUs = false;
      let targetBeamingUs = false;
      if (jinkSkill >= 0.35 && target.weapons && target.weapons.length > 0) {
        for (let i = 0; i < target.weapons.length; i++) {
          const tw = target.weapons[i];
          if (!tw || tw.offline) continue;
          const aimDiff = Math.abs(HB.Math.angleDelta(tw.worldAimAngle, angleFromTargetToUs));
          if (tw.charge && aimDiff < 0.68) targetChargingAtUs = true;
          if (tw.beamActive && distance < (tw.def.range || 520) + 50 && aimDiff < 0.34) {
            targetBeamingUs = true;
          }
        }
      }

      // Sticky Railgun/heavy-ordnance evasion so skilled Bombers keep breaking off while slugs are in flight
      const incomingRailThreat =
        jinkSkill >= 0.35 &&
        threat &&
        !threat.projectile.isInterceptable() &&
        threat.timeToHit < 0.55 + 0.65 * jinkSkill &&
        Boolean(threat.projectile.weapon.aiEvadeThreat || threat.projectile.weapon.id === 'railgun');

      if (targetChargingAtUs || incomingRailThreat) {
        if (this.railEvadeTimer <= 0.1) {
          this.jinkDir = this.jinkDir ? -this.jinkDir : (HB.RNG.sim() < 0.5 ? 1 : -1);
        }
        this.railEvadeTimer = Math.max(this.railEvadeTimer, 0.55 + 0.45 * jinkSkill);
      }

      // Trigger crisp lateral jink weaves when taking fire or under incoming Flak/Rotary/Plasma/Ordnance
      const hotThreat =
        jinkSkill >= 0.25 &&
        threat &&
        !threat.projectile.isInterceptable() &&
        threat.timeToHit < 0.58 &&
        threat.distance > 55 &&
        Boolean(threat.projectile.weapon.aiRaiderThreat);

      if (jinkSkill >= 0.20 && (hotThreat || (s.hitFlashTimer > 0.08 && distance < 680)) && this.jinkTimer <= 0) {
        this.jinkTimer = HB.RNG.simRange(0.72, 1.08) * (0.65 + 0.40 * jinkSkill);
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
        !isBomber && allowIntercept && threat && threat.projectile.isInterceptable() && threat.distance < 210
          ? this._findBestInterceptSlot(threat.distance)
          : -1;

      const bomberBoostFloor = HB.Math.clamp(0.68 - 0.50 * jinkSkill, 0.18, 0.72);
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
        if (boostRatio > Math.max(0.14, bomberBoostFloor - 0.10)) boost = true;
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
          desiredAngle = HB.Math.normalizeAngle(desiredAngle + this.jinkDir * (0.32 * jinkSkill));
        } else if (isBomber && jinkSkill >= 0.40 && distance < 1450) {
          desiredAngle = HB.Math.normalizeAngle(desiredAngle + Math.sin(this.passTimer * 3.4) * (0.30 * jinkSkill));
        }
        thrust = isBomber && distance < 1450 ? 1.0 : 0.92;
        if (distance > setupDist + 280 && boostRatio > Math.max(0.55, boostThresh * 0.85)) {
          boost = true;
        } else if (isBomber && jinkSkill >= 0.45 && distance < 1450 && boostRatio > 0.58 && Math.sin(this.passTimer * 3.0) > 0.1) {
          boost = true;
        }
      } else if (this.passPhase === 'EGRESS') {
        this.state = 'EGRESS';
        // Hard-bank away at 125-155 deg on afterburners to open transversal velocity and break Railgun locks
        desiredAngle = HB.Math.normalizeAngle(angleToTarget + Math.PI + this.orbitDir * 0.52);
        if (this.jinkTimer > 0) {
          desiredAngle = HB.Math.normalizeAngle(desiredAngle + this.jinkDir * (0.34 * jinkSkill));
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
          desiredAngle = HB.Math.normalizeAngle(aimAngle + this.orbitDir * (isBomber ? 0.30 * (0.35 + 0.65 * jinkSkill) : 0.24));
          if (this.jinkTimer > 0) {
            desiredAngle = HB.Math.normalizeAngle(desiredAngle + this.jinkDir * (0.36 * jinkSkill));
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
          const readyToSnap = Boolean(strikeBurstActive || (activeWeapon && this._isSlotReady(chosenSlotIdx, 12)));
          const jinkBias =
            this.jinkTimer > 0 && distance > targetRad + 290 && !strikeBurstActive
              ? this.jinkDir * (0.28 * jinkSkill)
              : readyToSnap
                ? this.orbitDir * 0.08
                : this.orbitDir * (isBomber ? 0.24 * (0.35 + 0.65 * jinkSkill) : 0.14);
          desiredAngle = HB.Math.normalizeAngle(aimAngle + jinkBias);
          thrust = 1.0;
          if ((isBomber && boostRatio > bomberBoostFloor) || (hotThreat && boostRatio > 0.25)) {
            boost = true;
          }
        }

        if (activeWeapon && !activeWeapon.isMine && clearLOS && distance <= closeWindow) {
          const aimErr = Math.abs(HB.Math.angleDelta(s.body.angle, aimAngle));
          const tolScale = this.skill && this.skill.aimTolScale ? this.skill.aimTolScale : 1.0;
          const baseTol = activeWeapon.aiRaiderAimTolerance || 0.22;
          if (aimErr <= baseTol * tolScale && this._isSlotReady(chosenSlotIdx, 12)) {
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
              if (otherErr <= 0.28 * tolScale) {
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
        { asteroids, starbase, allShips: shipsOrTarget, planetSafe },
        STEERING_TUNING.raider
      );

      this._commitControls(steerIntent, {
        applyFireSlack: true,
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
