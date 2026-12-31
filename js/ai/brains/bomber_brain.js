(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  HB.AI = HB.AI || {};
  HB.AI.Brains = HB.AI.Brains || {};

  const Sensors = HB.AI.Sensors;
  const Gunnery = HB.AI.Gunnery;
  const FighterBrain = HB.AI.Brains.FighterBrain;

  function isCapitalTarget(target) {
    if (!target) return false;
    if (target.isSiegeBastion) return true;
    const cls = target.def ? target.def.shipClass : '';
    return cls === 'Cruiser' || cls === 'Destroyer' || cls === 'Frigate' || cls === 'Corvette';
  }

  function findStrikeSlotIndex(ship) {
    const weps = ship && ship.weapons;
    if (!weps) return -1;
    for (let i = 0; i < weps.length; i++) {
      const sl = weps[i];
      if (sl && sl.controlGroup !== 'auto' && sl.mount && sl.mount.size === 'medium') {
        return i;
      }
    }
    return -1;
  }

  function findMineSlotIndex(ship) {
    const weps = ship && ship.weapons;
    if (!weps) return -1;
    for (let i = 0; i < weps.length; i++) {
      if (weps[i] && weps[i].weaponId === 'drift_mine') return i;
    }
    return -1;
  }

  function computeExactLead(ship, target, weaponDef, outPt) {
    if (!weaponDef || weaponDef.aiNoLead || Gunnery.isInstantBeamWeapon(weaponDef)) {
      outPt.x = target.body.x;
      outPt.y = target.body.y;
      outPt.noLead = true;
      return outPt;
    }
    const inheritFactor =
      typeof weaponDef.inheritVelocityFactor === 'number' ? weaponDef.inheritVelocityFactor : 0.25;
    const spd = weaponDef.aiLeadSpeed || weaponDef.projectileSpeed || 750;
    return Gunnery.computeLeadPoint(ship, target, spd, inheritFactor, weaponDef, outPt);
  }

  function pushFireCandidate(outIntent, slotIndex, group, exactPt, tol) {
    const idx = outIntent.fireCandidateCount;
    if (idx >= outIntent.fireCandidates.length) return;
    const c = outIntent.fireCandidates[idx];
    c.slotIndex = slotIndex;
    c.group = group;
    c.exactX = exactPt.x;
    c.exactY = exactPt.y;
    c.noLead = Boolean(exactPt.noLead);
    c.tol = tol;
    outIntent.fireCandidateCount = idx + 1;
  }

  /**
   * Pure Layer 2 Ace-level Strike Bomber Brain (Slice 4B/5B).
   * - ZERO skill-level branches; Layer 3 SkillFilter applies all monotonic humanization.
   * - Two tactical stances:
   *   1. Anti-Capital 3-phase slashing run (SETUP -> STRIKE -> EGRESS) with FleetDirector
   *      Wave Sync (`STRIKE_STAGE` / `STRIKE_GO`) pincer bearings to saturate Flak/PD.
   *   2. Anti-Peer Context-Steering dogfight stance (for Bomber 1v1 ladders & self-defense).
   */
  class BomberBrain {
    constructor(ship) {
      this.ship = ship;
      this.orbitDir = HB.RNG.sim() < 0.5 ? 1 : -1;
      this.jinkDir = HB.RNG.sim() < 0.5 ? 1 : -1;
      this.jinkTimer = 0;
      this.railEvadeTimer = 0;
      this.passPhase = 'SETUP';
      this.passTimer = 0;
      this.passOffset = HB.RNG.simRange(-1.1, 1.1);

      this.hasPatrolAnchor = false;
      this.patrolAnchorX = 0;
      this.patrolAnchorY = 0;
      this.patrolPhase = HB.RNG.sim() * HB.Math.TWO_PI;

      this._leadScratch = { x: 0, y: 0, noLead: false };
      this._slotLeadScratch = { x: 0, y: 0, noLead: false };
      this._navOut = {
        desiredAngle: 0,
        maxDanger: 0,
        safetyBypass: false,
        emergencyAvoid: false,
        planetEmergency: false,
        forceBoost: false,
        obstacleUrgency: 0,
        recommendedThrust: 0,
        thrust: 0
      };
    }

    think(dt, snap, directive, gunnery, steering, outIntent) {
      if (FighterBrain && typeof FighterBrain.resetRawIntent === 'function') {
        FighterBrain.resetRawIntent(outIntent);
      }

      const s = this.ship;
      const target = snap.target;
      if (!target || !target.alive) {
        this._thinkIdleOrFollow(dt, snap, steering, outIntent);
        return;
      }

      this.passTimer += dt;
      if (this.jinkTimer > 0) this.jinkTimer = Math.max(0, this.jinkTimer - dt);
      if (this.railEvadeTimer > 0) this.railEvadeTimer = Math.max(0, this.railEvadeTimer - dt);

      if (isCapitalTarget(target)) {
        this._thinkAntiCapital(dt, snap, directive, gunnery, steering, outIntent);
      } else {
        this._thinkPeerDogfight(dt, snap, gunnery, steering, outIntent);
      }
    }

    _thinkIdleOrFollow(dt, snap, steering, outIntent) {
      const s = this.ship;
      const fleetCtx = snap.fleetCtx;
      if (snap.isAlliedFollow && fleetCtx && fleetCtx.player && fleetCtx.player.alive) {
        const escort = Sensors.computeEscortContext(s, fleetCtx.player, null, snap.allShips, this.orbitDir, false);
        steering.reset();
        steering.addSeek(escort.anchorAngle, 1.35, 1.5);
        steering.addObstacleDanger(s, snap.asteroids, snap.starbase);
        steering.addSeparationDanger(s, snap.allShips, 0.8);
        steering.addPlanetDanger(s, snap.planetSafety);
        const nav = this._navOut;
        nav.thrust = escort.anchorDist > 120 ? 0.82 : 0.35;
        steering.resolve(s, nav);
        outIntent.state = 'ESCORT';
        outIntent.desiredAngle = nav.desiredAngle;
        outIntent.thrust = nav.thrust;
        outIntent.boost = Boolean(nav.forceBoost || (escort.anchorDist > 480 && s.boostFuel > s.maxBoostFuel * 0.45));
        outIntent.safetyBypass = nav.safetyBypass;
        outIntent.maxDanger = nav.maxDanger;
        return;
      }
      outIntent.state = 'IDLE';
      outIntent.desiredAngle = s.body.angle;
      outIntent.thrust = 0.2;
    }

    _thinkAntiCapital(dt, snap, directive, gunnery, steering, outIntent) {
      const s = this.ship;
      const target = snap.target;
      const dx = target.body.x - s.body.x;
      const dy = target.body.y - s.body.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const angleToTarget = Math.atan2(dy, dx);
      const angleFromTargetToUs = HB.Math.normalizeAngle(angleToTarget + Math.PI);
      const targetExposedArc = target.classifyHitArc(s.body.x, s.body.y);
      const clearLOS = Sensors.hasClearLOS(s, target, snap.asteroids, snap.planets);

      const defendPlayer = snap.isAlliedFollow && snap.fleetCtx && snap.fleetCtx.player ? snap.fleetCtx.player : null;
      const threat = Sensors.findIncomingThreat(s, snap.projectiles, defendPlayer);
      const mineHazard = Sensors.findMineHazard(s, snap.projectiles);
      const mineSlotIdx = findMineSlotIndex(s);
      const strikeSlotIdx = findStrikeSlotIndex(s);
      const strikeSlot = strikeSlotIdx >= 0 ? s.weapons[strikeSlotIdx] : null;

      const turretThreats = Sensors.scanTargetTurretThreats(target, distance, angleFromTargetToUs);
      const incomingRailThreat =
        threat &&
        !threat.projectile.isInterceptable() &&
        threat.timeToHit < 1.20 &&
        Boolean(threat.projectile.weapon.aiEvadeThreat || threat.projectile.weapon.id === 'railgun');

      if ((turretThreats.targetChargingAtUs || incomingRailThreat) && snap.canDecide) {
        if (this.railEvadeTimer <= 0.1) {
          this.jinkDir = this.jinkDir ? -this.jinkDir : HB.RNG.sim() < 0.5 ? 1 : -1;
        }
        this.railEvadeTimer = Math.max(this.railEvadeTimer, 1.0);
      }

      const hotThreat =
        threat &&
        !threat.projectile.isInterceptable() &&
        threat.timeToHit < 0.58 &&
        threat.distance > 55 &&
        Boolean(threat.projectile.weapon.aiRaiderThreat);

      if ((hotThreat || (s.hitFlashTimer > 0.08 && distance < 680)) && this.jinkTimer <= 0 && snap.canDecide) {
        this.jinkTimer = HB.RNG.simRange(0.76, 1.12);
        if (HB.RNG.sim() < 0.72) this.jinkDir *= -1;
      }

      const targetRad = target.body.radius || 64;
      const setupDist = targetRad + 840;
      const egressDist = targetRad + 860;
      const breakDist = targetRad + 260;
      const energyRatio = s.energy / Math.max(1, s.maxEnergy);
      const boostRatio =
        typeof s.boostFuel === 'number' && s.maxBoostFuel > 0 ? s.boostFuel / s.maxBoostFuel : energyRatio;
      const strikeBurstActive = Boolean(
        strikeSlot &&
          Array.isArray(s.burstQueue) &&
          s.burstQueue.some((item) => item && item.slot === strikeSlot)
      );

      // FleetDirector Slice 5B Wave Sync (soft directive: never blocks survival or solo flights)
      const isSyncStage = Boolean(directive && directive.posture === 'STRIKE_STAGE' && directive.holdFireUntilSync);
      const isSyncGo = Boolean(directive && directive.posture === 'STRIKE_GO');

      if (this.passPhase === 'SETUP') {
        const strikeReady = !strikeSlot || strikeSlot.cooldownTimer <= 0.85;
        const charged = boostRatio >= 0.42;
        if (isSyncGo && strikeReady && boostRatio >= 0.28) {
          this.passPhase = 'STRIKE';
          this.passTimer = 0;
        } else if (
          !isSyncStage &&
          ((charged && strikeReady && distance >= breakDist + 180 && distance <= setupDist + 360 && this.passTimer >= 0.85) ||
            this.passTimer >= 3.8)
        ) {
          this.passPhase = 'STRIKE';
          this.passTimer = 0;
        }
      } else if (this.passPhase === 'STRIKE') {
        const payloadFired = Boolean(strikeSlot && strikeSlot.cooldownTimer > 1.2 && !strikeBurstActive);
        const tookCloseHits = s.hitFlashTimer > 0.08 && distance < targetRad + 420 && this.passTimer > 0.65;
        const runTimedOut = this.passTimer >= 4.8;
        if (distance < breakDist || payloadFired || boostRatio < 0.16 || runTimedOut || tookCloseHits) {
          this.passPhase = 'EGRESS';
          this.passTimer = 0;
          this.orbitDir = HB.RNG.sim() < 0.5 ? 1 : -1;
        }
      } else if (distance >= egressDist || this.passTimer >= 3.2) {
        this.passPhase = 'SETUP';
        this.passTimer = 0;
        let nextOff = HB.Math.normalizeAngle(this.passOffset + this.orbitDir * HB.RNG.simRange(0.85, 1.45));
        if (Math.abs(nextOff) > 1.45) nextOff = HB.RNG.simRange(-1.25, 1.25);
        this.passOffset = nextOff;
      }

      const bomberBoostFloor = 0.18;
      const strikeReleaseRange =
        strikeSlot && strikeSlot.def
          ? (strikeSlot.def.aiRaiderMaxRange || strikeSlot.def.range * 0.86) + targetRad
          : 760;
      const committedToRelease = Boolean(
        this.passPhase === 'STRIKE' &&
          distance <= strikeReleaseRange * 1.15 &&
          (strikeBurstActive || (strikeSlot && !strikeSlot.offline && (strikeSlot.cooldownTimer || 0) <= 0.65))
      );
      const urgentFiredRail = Boolean(incomingRailThreat && threat.timeToHit < 0.72);
      const shouldHardEvade =
        !committedToRelease &&
        (turretThreats.targetBeamingUs ||
          urgentFiredRail ||
          (this.passPhase !== 'STRIKE' && (turretThreats.targetChargingAtUs || this.railEvadeTimer > 0)));

      let desiredAngle = angleToTarget;
      let thrust = 0.96;
      let boost = false;
      let state = 'ATTACK RUN';
      let hasGunAim = false;
      let gunAimWeight = 0;
      const leadPt = this._leadScratch;

      if (mineHazard && mineHazard.distance < 130) {
        state = 'EVADE MINE';
        desiredAngle = HB.Math.normalizeAngle(mineHazard.threatAngle + Math.PI);
        thrust = 1.0;
        if (boostRatio > 0.25) boost = true;
      } else if (shouldHardEvade) {
        state = 'EVADE';
        desiredAngle = HB.Math.normalizeAngle(angleToTarget + this.jinkDir * (Math.PI * 0.55));
        thrust = 1.0;
        if (boostRatio > 0.14) boost = true;
      } else if (this.passPhase === 'SETUP') {
        state = isSyncStage ? 'SYNC STAGE' : 'SETUP RUN';
        const stageBearing =
          directive && directive.hasPreferredBearing
            ? directive.preferredBearing
            : HB.Math.normalizeAngle(target.body.angle + Math.PI + this.passOffset);
        const wpX = target.body.x + Math.cos(stageBearing) * setupDist;
        const wpY = target.body.y + Math.sin(stageBearing) * setupDist;
        desiredAngle = Math.atan2(wpY - s.body.y, wpX - s.body.x);
        if (this.jinkTimer > 0) {
          desiredAngle = HB.Math.normalizeAngle(desiredAngle + this.jinkDir * 0.32);
        } else if (distance < 1450) {
          desiredAngle = HB.Math.normalizeAngle(desiredAngle + Math.sin(this.passTimer * 3.4) * 0.30);
        }
        thrust = distance < 1450 ? 1.0 : 0.92;
        if (distance > setupDist + 280 && boostRatio > 0.55) {
          boost = true;
        } else if (distance < 1450 && boostRatio > 0.58 && Math.sin(this.passTimer * 3.0) > 0.1) {
          boost = true;
        }
      } else if (this.passPhase === 'EGRESS') {
        state = 'EGRESS';
        desiredAngle = HB.Math.normalizeAngle(angleToTarget + Math.PI + this.orbitDir * 0.52);
        if (this.jinkTimer > 0) {
          desiredAngle = HB.Math.normalizeAngle(desiredAngle + this.jinkDir * 0.34);
        }
        thrust = 1.0;
        if (boostRatio > bomberBoostFloor && distance < targetRad + 760) boost = true;
        if (mineSlotIdx >= 0 && energyRatio > 0.30 && gunnery.shouldDropMine(s, mineSlotIdx, distance, target, snap.projectiles)) {
          outIntent.mineDropSlotIndex = mineSlotIdx;
          outIntent.mineDropGroup = s.weapons[mineSlotIdx].controlGroup === 'secondary' ? 'secondary' : 'primary';
        }
      } else {
        // STRIKE: High-speed slashing attack pass
        state = isSyncGo ? 'SYNC STRIKE' : 'ATTACK RUN';
        const chosenSlotIdx = gunnery.pickBestSlot(s, distance, targetExposedArc, target, snap.projectiles);
        const chosenSlot = s.weapons[chosenSlotIdx] || s.weapons[0];
        const activeWeapon = chosenSlot ? chosenSlot.def : null;
        const leadWeapon = strikeBurstActive && strikeSlot && strikeSlot.def ? strikeSlot.def : activeWeapon;
        computeExactLead(s, target, leadWeapon, leadPt);
        const exactAimAng = Math.atan2(leadPt.y - s.body.y, leadPt.x - s.body.x);
        const maxFireDist = activeWeapon ? activeWeapon.aiRaiderMaxRange || activeWeapon.range * 0.86 : 520;
        const closeWindow = maxFireDist + targetRad;

        if (distance > closeWindow) {
          const pincerBias =
            directive && directive.hasPreferredBearing
              ? HB.Math.clamp(HB.Math.angleDelta(angleToTarget, directive.preferredBearing) * 0.28, -0.34, 0.34)
              : this.orbitDir * 0.30;
          desiredAngle = HB.Math.normalizeAngle(exactAimAng + pincerBias);
          if (this.jinkTimer > 0) desiredAngle = HB.Math.normalizeAngle(desiredAngle + this.jinkDir * 0.36);
          thrust = 1.0;
          if (boostRatio > bomberBoostFloor && Math.abs(HB.Math.angleDelta(s.body.angle, desiredAngle)) < 0.85) {
            boost = true;
          }
        } else {
          const readyToSnap = Boolean(strikeBurstActive || (activeWeapon && gunnery.isSlotReady(s, chosenSlotIdx, 12)));
          const jinkBias =
            this.jinkTimer > 0 && distance > targetRad + 290 && !strikeBurstActive
              ? this.jinkDir * 0.28
              : readyToSnap
                ? this.orbitDir * 0.08
                : this.orbitDir * 0.24;
          desiredAngle = HB.Math.normalizeAngle(exactAimAng + jinkBias);
          thrust = 1.0;
          if (boostRatio > bomberBoostFloor || (hotThreat && boostRatio > 0.25)) boost = true;
          hasGunAim = true;
          gunAimWeight = readyToSnap ? 0.88 : 0.45;
        }

        if (activeWeapon && !activeWeapon.isMine && clearLOS && distance <= closeWindow) {
          const baseTol = activeWeapon.aiRaiderAimTolerance || 0.22;
          pushFireCandidate(
            outIntent,
            chosenSlotIdx,
            chosenSlot.controlGroup === 'secondary' ? 'secondary' : 'primary',
            leadPt,
            baseTol
          );
          // Opportunistic dual-fire: Bomber fires Strike Bay + Nose Gun across the pass
          const altPt = this._slotLeadScratch;
          for (let i = 0; i < s.weapons.length; i++) {
            if (i === chosenSlotIdx) continue;
            const other = s.weapons[i];
            if (!other || other.controlGroup === 'auto' || other.controlGroup === 'secondary_bank' || other.offline || !other.def || other.def.isMine) {
              continue;
            }
            const otherMax = other.def.aiRaiderMaxRange || other.def.range * 0.82;
            if (distance <= otherMax + targetRad) {
              computeExactLead(s, target, other.def, altPt);
              pushFireCandidate(
                outIntent,
                i,
                other.controlGroup === 'secondary' ? 'secondary' : 'primary',
                altPt,
                0.28
              );
            }
          }
        }
      }

      // Single atomic 16-bin Context Steering resolve
      steering.reset();
      steering.addSeek(desiredAngle, 1.40, 1.6);
      steering.addObstacleDanger(s, snap.asteroids, snap.starbase);
      steering.addMineDanger(s, snap.projectiles);
      steering.addSeparationDanger(s, snap.allShips, 0.72);
      steering.addPlanetDanger(s, snap.planetSafety);
      if (snap.isAlliedFollow && snap.fleetCtx && snap.fleetCtx.player && state !== 'EVADE') {
        const escort = Sensors.computeEscortContext(s, snap.fleetCtx.player, target, snap.allShips, this.orbitDir, false);
        steering.addEscortTether(s, escort, 1.0);
      }
      const nav = this._navOut;
      nav.thrust = thrust;
      steering.resolve(s, nav);

      outIntent.state = state;
      outIntent.desiredAngle = nav.desiredAngle;
      outIntent.thrust = Math.max(0.72, nav.thrust);
      outIntent.boost = Boolean(boost || nav.forceBoost);
      outIntent.safetyBypass = Boolean(nav.safetyBypass || (snap.planetSafety && snap.planetSafety.active));
      outIntent.maxDanger = nav.maxDanger;
      outIntent.obstacleUrgency = nav.obstacleUrgency;
      outIntent.useThrottleScale = true;
      outIntent.throttleScaleFloor = 0.84;
      outIntent.minFinalThrust = 0.72;
      outIntent.target = target;
      outIntent.distance = distance;
      outIntent.clearLOS = clearLOS;
      if (hasGunAim) {
        outIntent.hasGunAim = true;
        outIntent.gunAimWeight = gunAimWeight;
        outIntent.aimMode = 'combat';
        outIntent.exactAimX = leadPt.x;
        outIntent.exactAimY = leadPt.y;
        outIntent.aimNoLead = Boolean(leadPt.noLead);
        outIntent.rawAimAngle = angleToTarget;
      }
    }

    _thinkPeerDogfight(dt, snap, gunnery, steering, outIntent) {
      const s = this.ship;
      const target = snap.target;
      const dx = target.body.x - s.body.x;
      const dy = target.body.y - s.body.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const angleToTarget = Math.atan2(dy, dx);
      const targetExposedArc = target.classifyHitArc(s.body.x, s.body.y);
      const clearLOS = Sensors.hasClearLOS(s, target, snap.asteroids, snap.planets);

      const preferredRange = gunnery.getPreferredRange(s);
      const kite = Sensors.updateKiteTelemetry(snap.kiteState, dt, s, target, preferredRange);
      const chosenSlotIdx = gunnery.pickBestSlot(s, distance, targetExposedArc, target, snap.projectiles);
      const chosenSlot = s.weapons[chosenSlotIdx] || s.weapons[0];
      const activeWeapon = chosenSlot ? chosenSlot.def : null;

      const leadPt = this._leadScratch;
      computeExactLead(s, target, activeWeapon, leadPt);
      const exactAimAng = Math.atan2(leadPt.y - s.body.y, leadPt.x - s.body.x);

      const energyRatio = s.energy / Math.max(1, s.maxEnergy);
      const boostRatio =
        typeof s.boostFuel === 'number' && s.maxBoostFuel > 0 ? s.boostFuel / s.maxBoostFuel : energyRatio;
      const maxFireRange = activeWeapon ? (activeWeapon.range || 680) * 0.92 : 680;
      const ready = chosenSlotIdx >= 0 && gunnery.isSlotReady(s, chosenSlotIdx, 10);

      steering.reset();
      let thrust = 0.88;
      let boost = false;
      let state = 'ENGAGE';

      if (kite.isKiting || kite.isBackpedaling || distance > preferredRange * 1.15) {
        state = 'PURSUE';
        steering.addAntiKitePursuit(s, kite, preferredRange, 1.55);
        steering.addSeek(exactAimAng, 0.75, 1.5);
        thrust = 1.0;
        if (boostRatio > 0.35 && distance > preferredRange * 0.85) boost = true;
      } else if (distance < preferredRange * 0.55) {
        state = 'ORBIT';
        steering.addOrbit(s, target, preferredRange * 0.85, this.orbitDir, 1.45);
        if (ready) steering.addSeek(exactAimAng, 0.95, 1.6);
        thrust = 0.90;
      } else {
        steering.addOrbit(s, target, preferredRange * 0.90, this.orbitDir, 1.10);
        steering.addSeek(exactAimAng, ready ? 1.45 : 0.85, 1.8);
        thrust = 0.86;
      }

      steering.addObstacleDanger(s, snap.asteroids, snap.starbase);
      steering.addMineDanger(s, snap.projectiles);
      steering.addSeparationDanger(s, snap.allShips, 0.75);
      steering.addPlanetDanger(s, snap.planetSafety);

      const nav = this._navOut;
      nav.thrust = thrust;
      steering.resolve(s, nav);

      if (activeWeapon && !activeWeapon.isMine && clearLOS && distance <= maxFireRange) {
        pushFireCandidate(
          outIntent,
          chosenSlotIdx,
          chosenSlot.controlGroup === 'secondary' ? 'secondary' : 'primary',
          leadPt,
          activeWeapon.aiAimTolerance || 0.24
        );
        const altPt = this._slotLeadScratch;
        for (let i = 0; i < s.weapons.length; i++) {
          if (i === chosenSlotIdx) continue;
          const other = s.weapons[i];
          if (!other || other.controlGroup === 'auto' || other.offline || !other.def || other.def.isMine) continue;
          if (distance <= (other.def.range || 680) * 0.90) {
            computeExactLead(s, target, other.def, altPt);
            pushFireCandidate(
              outIntent,
              i,
              other.controlGroup === 'secondary' ? 'secondary' : 'primary',
              altPt,
              other.def.aiAimTolerance || 0.26
            );
          }
        }
      }

      outIntent.state = state;
      outIntent.desiredAngle = nav.desiredAngle;
      outIntent.thrust = nav.thrust;
      outIntent.boost = Boolean(boost || nav.forceBoost);
      outIntent.safetyBypass = Boolean(nav.safetyBypass || (snap.planetSafety && snap.planetSafety.active));
      outIntent.maxDanger = nav.maxDanger;
      outIntent.obstacleUrgency = nav.obstacleUrgency;
      outIntent.useThrottleScale = true;
      outIntent.target = target;
      outIntent.distance = distance;
      outIntent.clearLOS = clearLOS;
      outIntent.hasGunAim = true;
      outIntent.gunAimWeight = ready ? 0.85 : 0.45;
      outIntent.aimMode = 'combat';
      outIntent.exactAimX = leadPt.x;
      outIntent.exactAimY = leadPt.y;
      outIntent.aimNoLead = Boolean(leadPt.noLead);
      outIntent.rawAimAngle = angleToTarget;
    }
  }

  HB.AI.Brains.BomberBrain = BomberBrain;
})(window);
