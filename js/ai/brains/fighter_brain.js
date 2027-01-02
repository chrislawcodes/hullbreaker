(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  HB.AI = HB.AI || {};
  HB.AI.Brains = HB.AI.Brains || {};

  const Sensors = HB.AI.Sensors;
  const Gunnery = HB.AI.Gunnery;

  const MAX_FIRE_CANDIDATES = 4;
  const TARGETABLE_OPTS = Object.freeze({
    requireDetected: true,
    checkCloak: true,
    skipNeutralBases: true
  });

  const findMineSlotIndex = Gunnery.findMineSlotIndex;

  /** Pre-allocated Layer 2 -> Layer 3 intent buffer (zero hot-path allocations). */
  function createRawIntent() {
    const candidates = [];
    for (let i = 0; i < MAX_FIRE_CANDIDATES; i++) {
      candidates.push({
        slotIndex: -1,
        group: 'primary',
        exactX: 0,
        exactY: 0,
        noLead: false,
        tol: 0.2
      });
    }
    return {
      state: 'APPROACH',
      desiredAngle: 0,
      thrust: 0,
      boost: false,
      shield: false,
      safetyBypass: false,
      maxDanger: 0,
      obstacleUrgency: 0,
      useThrottleScale: true,
      throttleScaleFloor: undefined,
      minFinalThrust: undefined,
      target: null,
      distance: Infinity,
      clearLOS: true,
      stationWeight: 0,

      hasGunAim: false,
      gunAimWeight: 0,
      aimMode: 'none',
      exactAimX: 0,
      exactAimY: 0,
      aimNoLead: false,
      rawAimAngle: 0,

      fireCandidates: candidates,
      fireCandidateCount: 0,

      interceptSlotIndex: -1,
      interceptGroup: 'primary',
      interceptAngle: 0,
      interceptTol: 0.24,

      mineDropSlotIndex: -1,
      mineDropGroup: 'secondary'
    };
  }

  function resetRawIntent(intent) {
    intent.state = 'APPROACH';
    intent.desiredAngle = 0;
    intent.thrust = 0;
    intent.boost = false;
    intent.shield = false;
    intent.safetyBypass = false;
    intent.maxDanger = 0;
    intent.obstacleUrgency = 0;
    intent.useThrottleScale = true;
    intent.throttleScaleFloor = undefined;
    intent.minFinalThrust = undefined;
    intent.target = null;
    intent.distance = Infinity;
    intent.clearLOS = true;
    intent.stationWeight = 0;

    intent.hasGunAim = false;
    intent.gunAimWeight = 0;
    intent.aimMode = 'none';
    intent.exactAimX = 0;
    intent.exactAimY = 0;
    intent.aimNoLead = false;
    intent.rawAimAngle = 0;

    intent.fireCandidateCount = 0;
    intent.interceptSlotIndex = -1;
    intent.interceptGroup = 'primary';
    intent.interceptAngle = 0;
    intent.interceptTol = 0.24;

    intent.mineDropSlotIndex = -1;
    intent.mineDropGroup = 'secondary';
  }

  const isCapitalTarget = Sensors.isCapitalTarget;

  function getTargetClassPad(target) {
    const cls = target && target.def ? target.def.shipClass : '';
    if (cls === 'Cruiser') return 215;
    if (cls === 'Frigate') return 145;
    if (cls === 'Corvette') return 65;
    return 0;
  }

  function getOwnRangeOrigin(ship) {
    return HB.Data.getShipRangeOriginRadius(ship);
  }

  function getInterceptTol(def) {
    if (!def) return 0.24;
    if (def.fireMode === 'cone') return 0.64;
    if (def.fireMode === 'arc') return 0.48;
    if (def.id === 'shrapnel_cannon') return 0.28;
    if (def.fireMode === 'beam') return 0.16;
    return 0.24;
  }

  const computeExactLead = Gunnery.computeExactLead;

  /**
   * Pure Layer 2 Ace-level Fighter Brain (Slice 4A/5A).
   * - ZERO pilot-tier or level-conditional branches; always computes optimal tactical intent.
   * - Consumes FleetDirective via single atomic 16-bin Context Steering resolve.
   * - Handles CAP station-keeping, 2-ship/3-ship Vic cruise, Clear-My-Six peels,
   *   2v1 pincer bracketing, anti-kite pursuit, missile/mine intercepts, and anti-capital slashing runs.
   */
  class FighterBrain {
    constructor(ship, options) {
      const opts = options || {};
      this.ship = ship;
      this.role = opts.role || 'skirmish';

      this.orbitDir = HB.RNG.sim() < 0.5 ? 1 : -1;
      this.orbitSwapTimer = HB.RNG.simRange(3.2, 5.8);
      this.shieldHoldTimer = 0;
      this.state = 'APPROACH';

      // Anti-capital slashing pass state
      this.passPhase = 'STRIKE';
      this.passTimer = 0;
      this.passOffset = HB.RNG.simRange(-1.15, 1.15);
      this.jinkTimer = 0;
      this.jinkDir = this.orbitDir;
      this.railEvadeTimer = 0;

      // Patrol & last-known-position memory
      this.patrolAnchorX = 0;
      this.patrolAnchorY = 0;
      this.hasPatrolAnchor = false;
      this.patrolPhase = 0;
      this.lastKnownX = 0;
      this.lastKnownY = 0;
      this.lastKnownAge = 999;

      // Pre-allocated scratch buffers (zero hot-path allocations)
      this._liveAnchor = { x: 0, y: 0, vx: 0, vy: 0, dBubble: 0, dSurf: 0, stationWeight: 0 };
      this._kiterCtx = {
        target: null,
        isBackpedaling: false,
        isKiting: false,
        orbitDir: 1,
        obliqueOffset: 0
      };
      this._leadScratch = { x: 0, y: 0, noLead: false };
      this._threatScratch = { projectile: null, timeToHit: 0, distance: 0, threatAngle: 0 };
      this._mineScratch = { projectile: null, distance: 0, threatAngle: 0 };
      this._turretScratch = { targetChargingAtUs: false, targetBeamingUs: false };
      this._steerOut = {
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
      this._combatCtx = {};
    }

    /** Check whether a hostile stays inside the defended protectee's live anti-kite leash. */
    _isTargetInsideProtecteeLeash(target, directive) {
      if (!directive || directive.anchorType === 'CENTROID' || directive.anchorType === 'NONE') {
        return true;
      }
      if (!directive.surfLeashRadius || directive.surfLeashRadius <= 0) return true;
      const anchorShip = directive.anchorShip;
      let px;
      let py;
      let pvx;
      let pvy;
      if (anchorShip && anchorShip.alive && anchorShip.body) {
        px = anchorShip.body.x;
        py = anchorShip.body.y;
        pvx = anchorShip.body.vx || 0;
        pvy = anchorShip.body.vy || 0;
      } else {
        px = directive.anchorX - directive.anchorOffsetX;
        py = directive.anchorY - directive.anchorOffsetY;
        pvx = directive.anchorVx || 0;
        pvy = directive.anchorVy || 0;
      }
      const dx = target.body.x - px;
      const dy = target.body.y - py;
      const d = Math.hypot(dx, dy);
      const dSurf = Math.max(0, d - (directive.anchorPad || 0));
      if (d <= 1) return true;
      const ux = dx / d;
      const uy = dy / d;
      const hOwnOutSpd = (target.body.vx || 0) * ux + (target.body.vy || 0) * uy;
      const relOutSpd = ((target.body.vx || 0) - pvx) * ux + ((target.body.vy || 0) - pvy) * uy;
      if ((relOutSpd > 15 || hOwnOutSpd > 15) && dSurf > directive.surfLeashRadius - 100) return false;
      if (dSurf > directive.surfLeashRadius) return false;
      return true;
    }

    /** Add standard Tier 1 danger masks and resolve once into rawIntent. */
    _finishResolve(steering, sensors, rawIntent, skipWeakSep, minAvoidThrust, suppressFireOnHeavyObs) {
      const s = this.ship;
      steering.addObstacleDanger(s, sensors.asteroids, sensors.starbase);
      steering.addSeparationDanger(s, sensors.allShips, Boolean(skipWeakSep));
      if (!sensors.fleetCtx || sensors.fleetCtx.hasActiveMines !== false) {
        steering.addMineDanger(s, sensors.projectiles);
      }
      steering.addPlanetDanger(s, sensors.planetSafety);

      const out = this._steerOut;
      out.thrust = rawIntent.thrust;
      steering.resolve(s, out);

      rawIntent.desiredAngle = out.desiredAngle;
      rawIntent.maxDanger = out.maxDanger;
      rawIntent.obstacleUrgency = out.obstacleUrgency;
      if (out.safetyBypass) rawIntent.safetyBypass = true;

      if (out.obstacleUrgency > 0.14 && minAvoidThrust > 0) {
        rawIntent.thrust = Math.max(rawIntent.thrust, minAvoidThrust);
      }
      if (suppressFireOnHeavyObs && out.obstacleUrgency >= 0.78) {
        rawIntent.fireCandidateCount = 0;
        rawIntent.interceptSlotIndex = -1;
        rawIntent.hasGunAim = false;
      }

      const planetSafe = sensors.planetSafety;
      if (planetSafe && planetSafe.active) {
        rawIntent.thrust = Math.max(rawIntent.thrust, planetSafe.emergency ? 1.0 : 0.88);
        if (planetSafe.forceBoost) rawIntent.boost = true;
        if (planetSafe.emergency) {
          rawIntent.state = 'ORBIT CLIMB';
          rawIntent.safetyBypass = true;
          rawIntent.fireCandidateCount = 0;
          rawIntent.interceptSlotIndex = -1;
          rawIntent.hasGunAim = false;
        }
      }

      if (
        rawIntent.boost &&
        !(planetSafe && planetSafe.forceBoost) &&
        Math.abs(HB.Math.angleDelta(s.body.angle, rawIntent.desiredAngle)) > 0.78
      ) {
        rawIntent.boost = false;
      }

      this.state = rawIntent.state;
    }

    _pushFireCandidate(rawIntent, slotIndex, slot, exactX, exactY, noLead, tol) {
      if (rawIntent.fireCandidateCount >= MAX_FIRE_CANDIDATES) return;
      const c = rawIntent.fireCandidates[rawIntent.fireCandidateCount++];
      c.slotIndex = slotIndex;
      c.group = slot.controlGroup === 'secondary' ? 'secondary' : 'primary';
      c.exactX = exactX;
      c.exactY = exactY;
      c.noLead = Boolean(noLead);
      c.tol = tol;
    }

    /** No-target CAP station-keeping, formation cruise, escort follow, or patrol. */
    _thinkNoTarget(dt, sensors, directive, hasCap, liveAnchor, steering, rawIntent) {
      const s = this.ship;
      const planetSafe = sensors.planetSafety;
      const energyRatio = s.energy / Math.max(1, s.maxEnergy);
      const fleetCtx = sensors.fleetCtx;
      const isAlliedFollow = Boolean(sensors.isAlliedFollow);

      if (planetSafe && planetSafe.emergency) {
        rawIntent.state = 'ORBIT CLIMB';
        rawIntent.safetyBypass = true;
        rawIntent.thrust = 1.0;
        rawIntent.boost = Boolean(planetSafe.forceBoost);
        this._finishResolve(steering, sensors, rawIntent, false, 0.88, true);
        return;
      }

      if (hasCap) {
        const hasDefendAnchor = directive.anchorType !== 'CENTROID' && directive.anchorType !== 'NONE';
        if (hasDefendAnchor && liveAnchor.stationWeight >= 0.45) {
          let retX = liveAnchor.x;
          let retY = liveAnchor.y;
          if (directive.anchorShip && directive.anchorShip.alive && liveAnchor.dSurf > directive.surfFreeRadius - 120) {
            retX = directive.anchorShip.body.x + directive.anchorOffsetX * 0.35;
            retY = directive.anchorShip.body.y + directive.anchorOffsetY * 0.35;
          }
          const rdx = retX - s.body.x;
          const rdy = retY - s.body.y;
          const rDist = Math.max(1, Math.hypot(rdx, rdy));
          const retSpd = (s.def && s.def.maxCruiseSpeed) || 350;
          steering.addVelocityMatch(
            s,
            liveAnchor.vx + (rdx / rDist) * retSpd,
            liveAnchor.vy + (rdy / rDist) * retSpd,
            2.60
          );
          steering.addEscortTether(s, retX, retY, 0, 1.65);
          rawIntent.state = 'CAP RETURN';
          rawIntent.thrust = 1.0;
          rawIntent.boost = energyRatio > 0.08;
          this._finishResolve(steering, sensors, rawIntent, false, 0.72, false);
          if (!(planetSafe && planetSafe.active) && rawIntent.obstacleUrgency <= 0.14) {
            const retAlign = Math.cos(HB.Math.angleDelta(s.body.angle, rawIntent.desiredAngle));
            if (retAlign < -0.15) {
              rawIntent.thrust = -1.0;
            } else if (retAlign < 0.25) {
              rawIntent.thrust = 0.15;
            }
          }
          return;
        }

        const isWingman =
          directive.elementRole !== 'LEAD' &&
          directive.elementRole !== 'SOLO' &&
          directive.wingmate &&
          directive.wingmate.alive;
        if (isWingman) {
          const lead = directive.wingmate;
          const lSpd = lead.body.getSpeed();
          const refAng = lSpd >= 60 ? Math.atan2(lead.body.vy, lead.body.vx) : lead.body.angle;
          const cosR = Math.cos(refAng);
          const sinR = Math.sin(refAng);
          const slotX = lead.body.x + directive.formationLocalX * cosR - directive.formationLocalY * sinR;
          const slotY = lead.body.y + directive.formationLocalX * sinR + directive.formationLocalY * cosR;
          const dSlot = Math.hypot(slotX - s.body.x, slotY - s.body.y);
          if (dSlot > 40) {
            steering.addSeek(Math.atan2(slotY - s.body.y, slotX - s.body.x), HB.Math.clamp(dSlot / 160, 0.45, 1.35), 1.5);
          } else {
            steering.addSeek(Math.atan2(directive.threatAxisY, directive.threatAxisX), 0.95, 1.5);
          }
          steering.addVelocityMatch(s, lead.body.vx || 0, lead.body.vy || 0, 0.85);
          if (liveAnchor.stationWeight > 0.05) {
            steering.addEscortTether(s, liveAnchor.x, liveAnchor.y, 0, 1.2 * liveAnchor.stationWeight);
          }
          rawIntent.state = directive.posture === 'ESCORT_CLOSE' ? 'ESCORT' : 'CAP CRUISE';
          rawIntent.thrust = dSlot > 180 ? 0.96 : dSlot > 65 ? 0.65 : HB.Math.clamp(lSpd / Math.max(1, s.def.maxCruiseSpeed), 0.25, 0.9);
          rawIntent.boost = dSlot > 340 && energyRatio > 0.44;
          this._finishResolve(steering, sensors, rawIntent, false, 0.72, false);
          return;
        }

        // Lead / Solo CAP station hold around forward CAP screen center, pointing nose-out along threat axis!
        const adx = liveAnchor.x - s.body.x;
        const ady = liveAnchor.y - s.body.y;
        const dBubble = Math.hypot(adx, ady);
        if (dBubble > 140) {
          steering.addSeek(Math.atan2(ady, adx), 1.45, 1.5);
          steering.addVelocityMatch(s, liveAnchor.vx, liveAnchor.vy, 0.65);
          rawIntent.thrust = dBubble > 220 ? 1.0 : 0.65;
          rawIntent.boost = dBubble > 260 && energyRatio > 0.40;
        } else {
          // Hold nose-out along incoming threat axis ready to engage raiders crossing the screen
          const threatAng = Math.atan2(directive.threatAxisY, directive.threatAxisX);
          steering.addSeek(threatAng, 1.15, 1.5);
          steering.addVelocityMatch(s, liveAnchor.vx, liveAnchor.vy, 0.75);
          const anchorSpd = Math.hypot(liveAnchor.vx, liveAnchor.vy);
          rawIntent.thrust = HB.Math.clamp(anchorSpd / Math.max(1, s.def.maxCruiseSpeed), 0.24, 0.85);
        }
        rawIntent.state = directive.posture === 'ESCORT_CLOSE' ? 'ESCORT' : 'CAP PATROL';
        this._finishResolve(steering, sensors, rawIntent, false, 0.72, false);
        return;
      }

      // Non-CAP fallbacks (Allied [1] ESCORT, Convoy escort, Union platform orbit, Search, Patrol)
      if (isAlliedFollow && fleetCtx && fleetCtx.player) {
        const esc = Sensors.computeEscortContext(s, fleetCtx.player, null, sensors.allShips, this.orbitDir, false);
        const wantAng = esc.distToAnchor > 90 ? esc.angleToAnchor : esc.fp.body.angle;
        steering.addSeek(wantAng, 1.35, 1.5);
        rawIntent.state = 'ESCORT';
        rawIntent.thrust =
          esc.distToAnchor > 210 ? 0.96 : esc.distToAnchor > 90 ? Math.max(0.48, esc.matchCruise) : esc.matchCruise;
        rawIntent.boost = esc.distToPlayer > 520 && energyRatio > 0.50;
        this._finishResolve(steering, sensors, rawIntent, false, 0.72, false);
        return;
      }

      const convoyCenter = this.role === 'escort' ? Sensors.getConvoyCentroid(sensors.convoy) : null;
      if (convoyCenter) {
        const dConv = Math.hypot(convoyCenter.x - s.body.x, convoyCenter.y - s.body.y);
        let baseAng = Math.atan2(convoyCenter.y - s.body.y, convoyCenter.x - s.body.x);
        if (dConv < 230) baseAng = HB.Math.normalizeAngle(baseAng + this.orbitDir * 1.15);
        steering.addSeek(baseAng, 1.35, 1.5);
        rawIntent.state = 'ESCORT';
        rawIntent.thrust = dConv > 260 ? 0.80 : 0.35;
        this._finishResolve(steering, sensors, rawIntent, false, 0.72, false);
        return;
      }

      if (s.team === 'union') {
        const plat = fleetCtx && fleetCtx.unionPlatform && fleetCtx.unionPlatform.alive ? fleetCtx.unionPlatform : null;
        const px = plat ? plat.body.x : 0;
        const py = plat ? plat.body.y : 0;
        const dx = s.body.x - px;
        const dy = s.body.y - py;
        const dist = Math.hypot(dx, dy) || 1;
        const tang = Math.atan2(dy, dx) + this.orbitDir * (Math.PI * 0.5);
        const corr = HB.Math.clamp((280 - dist) / 220, -0.55, 0.55);
        steering.addSeek(HB.Math.normalizeAngle(tang - this.orbitDir * corr), 1.35, 1.5);
        rawIntent.state = 'PATROL';
        rawIntent.thrust = dist > 500 ? 0.78 : 0.42;
        this._finishResolve(steering, sensors, rawIntent, false, 0.72, false);
        return;
      }

      // Search last-known contact or mission nav point
      let searchX = 0;
      let searchY = 0;
      let hasSearch = false;
      if (this.lastKnownAge < 18) {
        this.lastKnownAge += dt;
        searchX = this.lastKnownX;
        searchY = this.lastKnownY;
        hasSearch = true;
      } else if (s.team === 'player' && fleetCtx && fleetCtx.missionNavPoint) {
        searchX = fleetCtx.missionNavPoint.x;
        searchY = fleetCtx.missionNavPoint.y;
        hasSearch = true;
      } else if (s.team === 'enemy') {
        hasSearch = true;
      }

      if (hasSearch) {
        const sdx = searchX - s.body.x;
        const sdy = searchY - s.body.y;
        const sdist = Math.hypot(sdx, sdy);
        if (sdist > 340) {
          steering.addSeek(Math.atan2(sdy, sdx), 1.35, 1.5);
          rawIntent.state = 'SEARCH';
          rawIntent.thrust = 0.78;
          this._finishResolve(steering, sensors, rawIntent, false, 0.72, false);
          return;
        }
        this.lastKnownAge = 999;
      }

      // Default patrol circle
      if (!this.hasPatrolAnchor) {
        this.patrolAnchorX = s.body.x;
        this.patrolAnchorY = s.body.y;
        this.patrolPhase = HB.RNG.sim() * HB.Math.TWO_PI;
        this.hasPatrolAnchor = true;
      }
      this.patrolPhase += dt * 0.42 * this.orbitDir;
      const wpX = this.patrolAnchorX + Math.cos(this.patrolPhase) * 480;
      const wpY = this.patrolAnchorY + Math.sin(this.patrolPhase) * 480;
      steering.addSeek(Math.atan2(wpY - s.body.y, wpX - s.body.x), 1.35, 1.5);
      rawIntent.state = 'PATROL';
      rawIntent.thrust = 0.42;
      this._finishResolve(steering, sensors, rawIntent, false, 0.65, false);
    }

    /** 3-phase anti-capital slashing pass composed cleanly through Context Steering + CAP spring. */
    _thinkCapitalRaider(dt, target, sensors, directive, hasCap, liveAnchor, steering, rawIntent) {
      const s = this.ship;
      const stationWeight = liveAnchor.stationWeight;
      const combatScale = hasCap ? 1.0 - 0.85 * stationWeight : 1.0;
      const isLeashBreak = Boolean(hasCap && stationWeight >= 0.85);

      const dx = target.body.x - s.body.x;
      const dy = target.body.y - s.body.y;
      const distance = Math.max(1, Math.hypot(dx, dy));
      const angleToTarget = Math.atan2(dy, dx);
      const angleFromTargetToUs = HB.Math.normalizeAngle(angleToTarget + Math.PI);
      const targetExposedArc = target.classifyHitArc(s.body.x, s.body.y);
      const clearLOS = Sensors.hasClearLOS(s, target, sensors.asteroids, sensors.planets);
      rawIntent.distance = distance;
      rawIntent.clearLOS = clearLOS;

      this.passTimer += dt;
      if (this.jinkTimer > 0) this.jinkTimer = Math.max(0, this.jinkTimer - dt);
      if (this.railEvadeTimer > 0) this.railEvadeTimer = Math.max(0, this.railEvadeTimer - dt);

      const defendShip = hasCap
        ? directive.peelProtectee || directive.anchorShip
        : sensors.isAlliedFollow && sensors.fleetCtx && sensors.fleetCtx.player
          ? sensors.fleetCtx.player
          : null;
      const hasMines = !sensors.fleetCtx || sensors.fleetCtx.hasActiveMines !== false;
      const threat = Sensors.findIncomingThreat(s, sensors.projectiles, defendShip, this._threatScratch);
      const mineHazard = hasMines ? Sensors.findMineHazard(s, sensors.projectiles, this._mineScratch) : null;
      const mineSlotIdx = findMineSlotIndex(s);

      const turretThreats = Sensors.scanTargetTurretThreats(target, distance, angleFromTargetToUs, this._turretScratch);
      const incomingRailThreat =
        threat &&
        !threat.projectile.isInterceptable() &&
        threat.timeToHit < 1.20 &&
        Boolean(threat.projectile.weapon.aiEvadeThreat || threat.projectile.weapon.id === 'railgun');

      if ((turretThreats.targetChargingAtUs || incomingRailThreat) && sensors.canDecide) {
        if (this.railEvadeTimer <= 0.1) {
          this.jinkDir = this.jinkDir ? -this.jinkDir : (HB.RNG.sim() < 0.5 ? 1 : -1);
        }
        this.railEvadeTimer = Math.max(this.railEvadeTimer, 1.0);
      }

      const hotThreat =
        threat &&
        !threat.projectile.isInterceptable() &&
        threat.timeToHit < 0.58 &&
        threat.distance > 55 &&
        Boolean(threat.projectile.weapon.aiRaiderThreat);

      if ((hotThreat || (s.hitFlashTimer > 0.08 && distance < 680)) && this.jinkTimer <= 0 && sensors.canDecide) {
        this.jinkTimer = HB.RNG.simRange(0.76, 1.12);
        if (HB.RNG.sim() < 0.72) this.jinkDir *= -1;
      }

      const targetRad = target.body.radius || 64;
      const hasShortBeam = s.weapons.some((sl) => sl && !sl.offline && sl.def && sl.def.fireMode === 'beam' && (sl.def.range || 600) <= 450);
      const setupDist = targetRad + (hasShortBeam ? 410 : 610);
      const egressDist = targetRad + (hasShortBeam ? 380 : 570);
      const breakDist = targetRad + (hasShortBeam ? 135 : 185);
      const energyRatio = s.energy / Math.max(1, s.maxEnergy);
      const boostRatio =
        typeof s.boostFuel === 'number' && s.maxBoostFuel > 0 ? s.boostFuel / s.maxBoostFuel : energyRatio;

      const activeBeamHold = s.weapons.some((sl) => sl && sl.beamActive && sl.def && sl.def.fireMode === 'beam');
      if (this.passPhase === 'SETUP') {
        if ((boostRatio >= 0.40 && distance >= breakDist + 180 && distance <= setupDist + 360 && this.passTimer >= 0.85) || this.passTimer >= 3.8) {
          this.passPhase = 'STRIKE';
          this.passTimer = 0;
        }
      } else if (this.passPhase === 'STRIKE') {
        const tookCloseHits = s.hitFlashTimer > 0.08 && distance < targetRad + 420 && this.passTimer > 0.65;
        const effBreakDist = activeBeamHold ? targetRad + 115 : breakDist;
        const effMaxTime = activeBeamHold ? 3.5 : 2.65;
        if (distance < effBreakDist || boostRatio < 0.14 || this.passTimer >= effMaxTime || (!activeBeamHold && tookCloseHits)) {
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

      // Tier 2 overrides
      const interceptSlotIdx =
        threat && threat.projectile.isInterceptable() && threat.distance < 210 && threat.distance > 65
          ? Gunnery.findBestInterceptSlot(s, threat.distance)
          : -1;

      if (mineHazard && mineHazard.distance < 130) {
        rawIntent.state = 'EVADE MINE';
        steering.addSeek(HB.Math.normalizeAngle(mineHazard.threatAngle + Math.PI), 2.1, 1.5);
        rawIntent.thrust = 1.0;
        rawIntent.boost = boostRatio > 0.25;
      } else if (turretThreats.targetChargingAtUs || turretThreats.targetBeamingUs || this.railEvadeTimer > 0) {
        rawIntent.state = 'EVADE';
        steering.addSeek(HB.Math.normalizeAngle(angleToTarget + this.jinkDir * (Math.PI * 0.55)), 2.1, 1.5);
        rawIntent.thrust = 1.0;
        rawIntent.boost = boostRatio > 0.14;
      } else if (interceptSlotIdx >= 0) {
        rawIntent.state = 'INTERCEPT';
        steering.addSeek(threat.threatAngle, 2.2, 2.0);
        rawIntent.thrust = 0.80;
        rawIntent.aimMode = 'intercept';
        rawIntent.interceptSlotIndex = interceptSlotIdx;
        rawIntent.interceptGroup = s.weapons[interceptSlotIdx].controlGroup === 'secondary' ? 'secondary' : 'primary';
        rawIntent.interceptAngle = threat.threatAngle;
        rawIntent.interceptTol = 0.28;
      } else {
        // Tier 4 CAP Elastic Spring
        if (hasCap && stationWeight > 0.02) {
          steering.addEscortTether(s, liveAnchor.x, liveAnchor.y, 0, 1.75 * stationWeight);
          steering.addVelocityMatch(s, liveAnchor.vx, liveAnchor.vy, 0.55 * stationWeight);
        }

        if (isLeashBreak) {
          rawIntent.state = 'CAP RETURN';
          rawIntent.thrust = 1.0;
          rawIntent.boost = energyRatio > 0.44;
        } else if (this.passPhase === 'SETUP') {
          rawIntent.state = 'SETUP RUN';
          const stageBearing = HB.Math.normalizeAngle(target.body.angle + Math.PI + this.passOffset);
          const wpX = target.body.x + Math.cos(stageBearing) * setupDist;
          const wpY = target.body.y + Math.sin(stageBearing) * setupDist;
          let wantAng = Math.atan2(wpY - s.body.y, wpX - s.body.x);
          if (this.jinkTimer > 0) wantAng = HB.Math.normalizeAngle(wantAng + this.jinkDir * 0.32);
          steering.addSeek(wantAng, 1.5 * combatScale, 1.5);
          rawIntent.thrust = 0.92;
          rawIntent.boost = distance > setupDist + 280 && boostRatio > 0.55;
        } else if (this.passPhase === 'EGRESS') {
          rawIntent.state = 'EGRESS';
          let wantAng = HB.Math.normalizeAngle(angleToTarget + Math.PI + this.orbitDir * 0.52);
          if (this.jinkTimer > 0) wantAng = HB.Math.normalizeAngle(wantAng + this.jinkDir * 0.34);
          steering.addSeek(wantAng, 1.5 * combatScale, 1.5);
          rawIntent.thrust = 1.0;
          rawIntent.boost = boostRatio > 0.18 && distance < targetRad + 760;
          if (mineSlotIdx >= 0 && energyRatio > 0.30 && Gunnery.shouldDropMine(s, mineSlotIdx, distance, target, sensors.projectiles)) {
            rawIntent.mineDropSlotIndex = mineSlotIdx;
            rawIntent.mineDropGroup = s.weapons[mineSlotIdx].controlGroup === 'secondary' ? 'secondary' : 'primary';
          }
        } else {
          // STRIKE
          rawIntent.state = activeBeamHold ? 'BEAM CUT' : 'ATTACK RUN';
          const chosenSlotIdx = Gunnery.pickBestSlot(s, distance, targetExposedArc, target, sensors.projectiles);
          const chosenSlot = s.weapons[chosenSlotIdx] || s.weapons[0];
          const activeWeapon = chosenSlot ? chosenSlot.def : null;
          const leadPt = computeExactLead(s, target, activeWeapon, this._leadScratch);
          const exactAimAng = Math.atan2(leadPt.y - s.body.y, leadPt.x - s.body.x);
          const maxFireDist = activeWeapon
            ? activeWeapon.fireMode === 'beam'
              ? activeWeapon.range * 0.96
              : activeWeapon.aiRaiderMaxRange || activeWeapon.range * 0.86
            : 520;
          const closeWindow = maxFireDist + targetRad;

          let wantAng;
          if (distance > closeWindow) {
            wantAng = HB.Math.normalizeAngle(exactAimAng + this.orbitDir * 0.24);
            if (this.jinkTimer > 0) wantAng = HB.Math.normalizeAngle(wantAng + this.jinkDir * 0.36);
            rawIntent.thrust = 1.0;
            rawIntent.boost = boostRatio > 0.50 && Math.abs(HB.Math.angleDelta(s.body.angle, wantAng)) < 0.65;
          } else {
            const readyToSnap = Boolean(activeWeapon && Gunnery.isSlotReady(s, chosenSlotIdx, 12));
            const jinkBias = activeBeamHold
              ? 0
              : this.jinkTimer > 0 && distance > targetRad + 290
                ? this.jinkDir * 0.28
                : readyToSnap
                  ? this.orbitDir * 0.08
                  : this.orbitDir * 0.14;
            wantAng = HB.Math.normalizeAngle(exactAimAng + jinkBias);
            rawIntent.thrust = activeBeamHold ? (distance < targetRad + 230 ? 0.32 : 0.68) : 1.0;
            rawIntent.boost = !activeBeamHold && Boolean(hotThreat && boostRatio > 0.25);
            rawIntent.hasGunAim = true;
            rawIntent.gunAimWeight = (activeBeamHold ? 1.0 : 0.85) * combatScale;
            rawIntent.aimMode = 'combat';
            rawIntent.exactAimX = leadPt.x;
            rawIntent.exactAimY = leadPt.y;
            rawIntent.aimNoLead = leadPt.noLead;
            rawIntent.rawAimAngle = angleToTarget;
          }
          steering.addSeek(wantAng, (activeBeamHold ? 2.2 : 1.75) * combatScale, 1.8);

          if (activeWeapon && !activeWeapon.isMine && clearLOS && distance <= closeWindow) {
            const rayTol = Math.max(0.14, Math.atan2(targetRad + 14, Math.max(80, distance)) * 1.35);
            if (Gunnery.isSlotReady(s, chosenSlotIdx, 12)) {
              const cIsRay = activeWeapon.fireMode === 'beam' || activeWeapon.fireMode === 'flash_lance';
              const cTol = cIsRay
                ? Math.min(activeWeapon.aiRaiderAimTolerance || 0.22, rayTol)
                : activeWeapon.aiRaiderAimTolerance || 0.22;
              this._pushFireCandidate(
                rawIntent,
                chosenSlotIdx,
                chosenSlot,
                leadPt.x,
                leadPt.y,
                leadPt.noLead,
                cTol
              );
            }
            for (let i = 0; i < s.weapons.length; i++) {
              if (i === chosenSlotIdx) continue;
              const other = s.weapons[i];
              if (!other || other.controlGroup === 'auto' || other.controlGroup === 'secondary_bank' || other.offline || !other.def || other.def.isMine) {
                continue;
              }
              const otherMax =
                other.def.fireMode === 'beam'
                  ? other.def.range * 0.96
                  : other.def.aiRaiderMaxRange || other.def.range * 0.82;
              if (distance <= otherMax + targetRad && Gunnery.isSlotReady(s, i, 14)) {
                const oPt = computeExactLead(s, target, other.def, this._leadScratch);
                const oIsRay = other.def.fireMode === 'beam' || other.def.fireMode === 'flash_lance';
                this._pushFireCandidate(rawIntent, i, other, oPt.x, oPt.y, oPt.noLead, oIsRay ? Math.min(0.24, rayTol) : 0.28);
              }
            }
          }
        }
      }

      rawIntent.throttleScaleFloor = 0.84;
      rawIntent.minFinalThrust = 0.72;
      this._finishResolve(steering, sensors, rawIntent, rawIntent.fireCandidateCount > 0, 0.82, true);
    }

    /** Refresh live CAP anchor, orbit/shield timers, and active target (peel > CAP > sensor). */
    _refreshCapAndResolveTarget(dt, sensors, directive, rawIntent) {
      const s = this.ship;
      this.orbitSwapTimer -= dt;
      if (this.orbitSwapTimer <= 0 && sensors.canDecide) {
        this.orbitDir *= -1;
        this.orbitSwapTimer = HB.RNG.simRange(3.4, 6.2);
      }
      if (this.shieldHoldTimer > 0) {
        this.shieldHoldTimer = Math.max(0, this.shieldHoldTimer - dt);
      }

      const hasCap = Boolean(directive && directive.posture !== 'NONE');
      const liveAnchor = this._liveAnchor;
      if (hasCap) {
        HB.AI.FleetDirector.computeLiveAnchorAndWeight(s, directive, liveAnchor);
      } else {
        liveAnchor.x = 0;
        liveAnchor.y = 0;
        liveAnchor.vx = 0;
        liveAnchor.vy = 0;
        liveAnchor.dBubble = 0;
        liveAnchor.dSurf = 0;
        liveAnchor.stationWeight = 0;
      }
      rawIntent.stationWeight = liveAnchor.stationWeight;

      let target = null;
      if (hasCap) {
        const dirTgt = directive.peelTarget || directive.assignedTarget;
        if (
          dirTgt &&
          dirTgt.alive &&
          HB.Targeting.isTargetable(s.team, dirTgt, s._diplomacy, TARGETABLE_OPTS) &&
          this._isTargetInsideProtecteeLeash(dirTgt, directive)
        ) {
          target = dirTgt;
        } else if (
          sensors.target &&
          sensors.target.alive &&
          (directive.anchorType === 'CENTROID' || this._isTargetInsideProtecteeLeash(sensors.target, directive))
        ) {
          target = sensors.target;
        }
      } else {
        target = sensors.target && sensors.target.alive ? sensors.target : null;
      }
      rawIntent.target = target;
      return hasCap;
    }

    /** Active Newtonian drift-canceling return vector radially back onto CAP screen. */
    _executeCapReturn(s, sensors, directive, liveAnchor, planetSafe, energyRatio, steering, rawIntent) {
      let retX = liveAnchor.x;
      let retY = liveAnchor.y;
      if (directive.anchorShip && directive.anchorShip.alive) {
        retX = directive.anchorShip.body.x + directive.anchorOffsetX * 0.45;
        retY = directive.anchorShip.body.y + directive.anchorOffsetY * 0.45;
      }
      const rdx = retX - s.body.x;
      const rdy = retY - s.body.y;
      const rDist = Math.max(1, Math.hypot(rdx, rdy));
      const retSpd = (s.def && s.def.maxCruiseSpeed) || 350;
      steering.addVelocityMatch(
        s,
        liveAnchor.vx + (rdx / rDist) * retSpd,
        liveAnchor.vy + (rdy / rDist) * retSpd,
        2.40
      );
      steering.addEscortTether(s, retX, retY, 0, 1.55);
      rawIntent.state = 'CAP RETURN';
      rawIntent.thrust = 1.0;
      rawIntent.boost = energyRatio > 0.30;
      this._finishResolve(steering, sensors, rawIntent, false, 0.72, false);
      if (!(planetSafe && planetSafe.active) && rawIntent.obstacleUrgency <= 0.14) {
        const retAlign = Math.cos(HB.Math.angleDelta(s.body.angle, rawIntent.desiredAngle));
        if (retAlign < -0.15) {
          rawIntent.thrust = -1.0;
        } else if (retAlign < 0.25) {
          rawIntent.thrust = 0.15;
        }
      }
    }

    /** Tier 2: lethal evade, missile/mine intercept, rail/beam/orb dodge, and shield defend. */
    _evaluateTier2Defenses(s, sensors, gun, steering, rawIntent, c) {
      const {
        threat,
        mineHazard,
        defendShip,
        hasShield,
        canShield,
        energyRatio,
        angleToTarget,
        targetChargingRail,
        targetBeamingUs
      } = c;

      const threatIsHomingOrHeavy = Boolean(
        threat &&
          threat.projectile &&
          threat.projectile.weapon &&
          ((threat.projectile.weapon.homingTurnRate || 0) > 0 ||
            (threat.projectile.weapon.damage || 0) >= 32)
      );
      let threatClosingOnUs = false;
      if (threat && threat.projectile) {
        const tp = threat.projectile;
        const tdx = s.body.x - tp.x;
        const tdy = s.body.y - tp.y;
        const td = Math.max(1, Math.hypot(tdx, tdy));
        threatClosingOnUs = ((tp.vx || 0) * tdx + (tp.vy || 0) * tdy) / td > 25;
      }

      const interceptSlotIdx =
        threat &&
        threat.projectile.isInterceptable() &&
        threatIsHomingOrHeavy &&
        (threatClosingOnUs || Boolean(defendShip)) &&
        threat.distance > 65 &&
        threat.distance <= (defendShip ? 380 : 270)
          ? gun.findBestInterceptSlot(s, threat.distance)
          : -1;
      const mineClearSlotIdx = mineHazard ? gun.findBestInterceptSlot(s, mineHazard.distance) : -1;

      if (interceptSlotIdx >= 0) {
        const iSlot = s.weapons[interceptSlotIdx];
        rawIntent.state = 'INTERCEPT';
        steering.addSeek(threat.threatAngle, 2.2, 2.0);
        rawIntent.thrust = 0.30;
        rawIntent.aimMode = 'intercept';
        rawIntent.interceptSlotIndex = interceptSlotIdx;
        rawIntent.interceptGroup = iSlot.controlGroup === 'secondary' ? 'secondary' : 'primary';
        rawIntent.interceptAngle = threat.threatAngle;
        rawIntent.interceptTol = getInterceptTol(iSlot.def);
        this._finishResolve(steering, sensors, rawIntent, false, 0.72, true);
        return true;
      }

      if (mineHazard && mineClearSlotIdx >= 0) {
        const mSlot = s.weapons[mineClearSlotIdx];
        rawIntent.state = 'MINE CLEAR';
        steering.addSeek(mineHazard.threatAngle, 2.2, 2.0);
        rawIntent.thrust = mineHazard.distance < 110 ? -0.50 : 0.15;
        rawIntent.aimMode = 'mine';
        rawIntent.interceptSlotIndex = mineClearSlotIdx;
        rawIntent.interceptGroup = mSlot.controlGroup === 'secondary' ? 'secondary' : 'primary';
        rawIntent.interceptAngle = mineHazard.threatAngle;
        rawIntent.interceptTol =
          mSlot.def && mSlot.def.fireMode === 'cone'
            ? 0.64
            : mSlot.def && mSlot.def.fireMode === 'arc'
              ? 0.48
              : mSlot.def && mSlot.def.id === 'shrapnel_cannon'
                ? 0.28
                : 0.20;
        this._finishResolve(steering, sensors, rawIntent, false, 0.72, true);
        return true;
      }

      if (mineHazard && mineHazard.distance < 120) {
        rawIntent.state = 'EVADE MINE';
        steering.addSeek(HB.Math.normalizeAngle(mineHazard.threatAngle + Math.PI), 2.1, 1.5);
        rawIntent.thrust = 1.0;
        rawIntent.boost = energyRatio > 0.50;
        this._finishResolve(steering, sensors, rawIntent, false, 0.72, true);
        return true;
      }

      if (targetChargingRail && canShield) {
        rawIntent.state = 'DEFEND';
        steering.addSeek(angleToTarget, 2.0, 1.5);
        if (Math.abs(HB.Math.angleDelta(s.body.angle, angleToTarget)) <= s.def.frontArcHalfAngle * 0.9) {
          rawIntent.shield = true;
          this.shieldHoldTimer = 0.22;
        }
        rawIntent.thrust = 0.50;
        this._finishResolve(steering, sensors, rawIntent, false, 0.72, true);
        return true;
      }

      if (targetChargingRail && !hasShield) {
        rawIntent.state = 'EVADE';
        steering.addSeek(HB.Math.normalizeAngle(angleToTarget + this.orbitDir * (Math.PI * 0.52)), 2.1, 1.5);
        rawIntent.thrust = 1.0;
        rawIntent.boost = energyRatio > 0.50;
        this._finishResolve(steering, sensors, rawIntent, false, 0.72, true);
        return true;
      }

      if (
        targetBeamingUs &&
        energyRatio > 0.35 &&
        (!hasShield || Math.abs(HB.Math.angleDelta(s.body.angle, angleToTarget)) > 0.7)
      ) {
        rawIntent.state = 'EVADE';
        steering.addSeek(HB.Math.normalizeAngle(angleToTarget + this.orbitDir * 1.15), 2.1, 1.5);
        rawIntent.thrust = 1.0;
        rawIntent.boost = energyRatio > 0.50;
        this._finishResolve(steering, sensors, rawIntent, false, 0.72, true);
        return true;
      }

      if (
        threat &&
        (threat.projectile.weapon.category === 'orb' ||
          threat.projectile.weapon.category === 'vortex' ||
          (threat.projectile.weapon.aiEvadeThreat &&
            !(threat.projectile.weapon.homingTurnRate > 0) &&
            threatClosingOnUs)) &&
        energyRatio > 0.24 &&
        threat.distance > 65 &&
        threat.timeToHit < 0.72
      ) {
        const isOrbOrVortex =
          threat.projectile.weapon.category === 'orb' || threat.projectile.weapon.category === 'vortex';
        rawIntent.state = 'EVADE ORB';
        steering.addSeek(
          HB.Math.normalizeAngle(threat.threatAngle + this.orbitDir * (isOrbOrVortex ? Math.PI * 0.54 : 0.88)),
          2.1,
          1.5
        );
        rawIntent.thrust = 1.0;
        rawIntent.boost = threat.distance < 340 && energyRatio > 0.26;
        this._finishResolve(steering, sensors, rawIntent, false, 0.72, true);
        return true;
      }

      if (hasShield && threat && canShield && threat.timeToHit < 0.41) {
        rawIntent.state = 'DEFEND';
        steering.addSeek(threat.threatAngle, 2.0, 1.5);
        if (
          Math.abs(HB.Math.angleDelta(s.body.angle, threat.threatAngle)) <= s.def.frontArcHalfAngle * 0.92 &&
          threat.timeToHit < 0.29
        ) {
          rawIntent.shield = true;
          this.shieldHoldTimer = 0.16;
        }
        rawIntent.thrust = 0.45;
        this._finishResolve(steering, sensors, rawIntent, false, 0.72, true);
        return true;
      }

      if (hasShield && this.shieldHoldTimer > 0 && canShield) {
        rawIntent.state = 'DEFEND';
        rawIntent.shield = true;
        steering.addSeek(angleToTarget, 1.8, 1.5);
        rawIntent.thrust = 0.35;
        this._finishResolve(steering, sensors, rawIntent, false, 0.72, true);
        return true;
      }

      return false;
    }

    /** Tier 3 APPROACH combat phase: anti-kite pursuit, intercept, and opportunistic approach pokes. */
    _thinkApproachCombat(s, target, directive, gun, steering, rawIntent, c) {
      const {
        hasCap,
        hasDefendAnchor,
        stationWeight,
        combatScale,
        wantCruiseFormation,
        inPeel,
        distance,
        angleToTarget,
        preferredRange,
        kite,
        energyRatio,
        targetAimedAtUs,
        chosenSlotIdx,
        chosenSlot,
        activeWeapon,
        chosenExactX,
        chosenExactY,
        chosenNoLead,
        exactAimAngle,
        canFireThroughLOS,
        cruiseSpd,
        targetIsBomber,
        kitingTarget,
        bracketOff,
        effOrbitDir,
        ownRangeOrigin,
        effActiveRange
      } = c;

      if (kitingTarget && (!hasDefendAnchor || stationWeight < 0.60)) {
        rawIntent.state = inPeel ? 'PEEL' : 'PURSUIT';
        const kctx = this._kiterCtx;
        kctx.target = target;
        kctx.isBackpedaling = kite.isBackpedaling;
        kctx.isKiting = kite.isKiting;
        kctx.orbitDir = effOrbitDir;
        kctx.obliqueOffset = bracketOff !== 0 ? bracketOff * 0.40 : effOrbitDir * (kite.isBackpedaling ? 0.40 : 0.14);
        steering.addAntiKitePursuit(s, kctx, preferredRange, 1.60 * combatScale);
      } else {
        const oblique =
          bracketOff !== 0
            ? bracketOff * 0.36
            : targetIsBomber
              ? effOrbitDir * 0.34
              : hasCap
                ? 0.0
                : effOrbitDir * 0.10;
        const closeSpd = inPeel ? cruiseSpd * 1.08 : cruiseSpd * 0.98;
        steering.addIntercept(s, target, oblique, closeSpd, 1.60 * combatScale, 1.25);
        rawIntent.state = inPeel
          ? 'PEEL'
          : wantCruiseFormation
            ? directive.posture === 'ESCORT_CLOSE'
              ? 'ESCORT'
              : 'CAP CRUISE'
            : bracketOff !== 0
              ? 'BRACKET'
              : 'APPROACH';
      }
      rawIntent.thrust = 1.0;
      if (distance > preferredRange + 60 && energyRatio > (inPeel ? 0.24 : kitingTarget ? 0.28 : 0.42)) {
        rawIntent.boost = true;
      }

      if (
        canFireThroughLOS &&
        !activeWeapon.isMine &&
        !(activeWeapon.id === 'assault_rockets' && (distance < 75 || distance > 680)) &&
        !(kite && kite.isBackpedaling && distance > 340) &&
        distance <= effActiveRange * (activeWeapon.aiApproachPoke ? 0.84 : 0.88) &&
        gun.isSlotReady(s, chosenSlotIdx, activeWeapon.aiApproachPoke ? 18 : 14) &&
        !(targetIsBomber && targetAimedAtUs && distance < 720 && !activeWeapon.aiApproachPoke)
      ) {
        steering.reset();
        steering.addSeek(exactAimAngle, 2.0, 2.0);
        rawIntent.hasGunAim = true;
        rawIntent.gunAimWeight = 1.0;
        rawIntent.aimMode = 'combat';
        rawIntent.exactAimX = chosenExactX;
        rawIntent.exactAimY = chosenExactY;
        rawIntent.aimNoLead = chosenNoLead;
        rawIntent.rawAimAngle = angleToTarget;
        const activeIsRay = activeWeapon.fireMode === 'beam' || activeWeapon.fireMode === 'flash_lance';
        const rayTol = Math.max(0.14, Math.atan2((target.body.radius || 18) + 14, Math.max(80, distance)) * 1.35);
        const tol = activeWeapon.id === 'interceptor_missiles'
          ? 0.38
          : activeIsRay
            ? Math.min(activeWeapon.aiAimTolerance || 0.20, rayTol)
            : activeWeapon.aiAimTolerance || 0.20;
        this._pushFireCandidate(rawIntent, chosenSlotIdx, chosenSlot, chosenExactX, chosenExactY, chosenNoLead, tol);
        if (hasCap) {
          for (let si = 0; si < s.weapons.length; si++) {
            if (si === chosenSlotIdx) continue;
            const sl = s.weapons[si];
            if (!sl || sl.offline || sl.controlGroup === 'auto' || sl.controlGroup === 'secondary_bank') continue;
            const sw = sl.def;
            if (!sw || sw.isMine) continue;
            if (sw.id === 'assault_rockets' && (distance < 75 || distance > 680)) continue;
            const slMax = ownRangeOrigin + (sw.range || 680) * 0.86 + target.body.radius;
            if (distance > slMax || !gun.isSlotReady(s, si, 14)) continue;
            const sPt = computeExactLead(s, target, sw, this._leadScratch);
            const swIsRay = sw.fireMode === 'beam' || sw.fireMode === 'flash_lance';
            this._pushFireCandidate(
              rawIntent,
              si,
              sl,
              sPt.x,
              sPt.y,
              sPt.noLead,
              sw.id === 'interceptor_missiles'
                ? 0.38
                : swIsRay
                  ? Math.min(sw.aiAimTolerance || 0.20, rayTol)
                  : sw.aiAimTolerance || 0.20
            );
          }
        }
      }
    }

    /** Populate hardware-ready combat firing candidates for Layer 3 SkillFilter evaluation. */
    _collectCombatFireCandidates(s, target, gun, rawIntent, c) {
      const { canFireThroughLOS, distance, ownRangeOrigin, chosenSlotIdx, chosenExactX, chosenExactY, chosenNoLead } = c;
      if (!canFireThroughLOS) return;

      for (let si = 0; si < s.weapons.length; si++) {
        const sl = s.weapons[si];
        if (!sl || sl.offline || sl.controlGroup === 'auto' || sl.controlGroup === 'secondary_bank') continue;
        const sw = sl.def;
        if (!sw || sw.isMine) continue;
        if (sw.id === 'assault_rockets' && (distance < 75 || distance > 680)) continue;
        const slEffRange = ownRangeOrigin + (sw.range || 680);
        const slMaxFire =
          sw.fireMode === 'beam'
            ? slEffRange - 15
            : sw.fireMode === 'arc'
              ? slEffRange - 10
              : sw.fireMode === 'cone' || sw.id === 'shrapnel_cannon'
                ? slEffRange - 15
                : slEffRange * 0.88;
        if (distance > slMaxFire + target.body.radius) continue;
        if (!gun.isSlotReady(s, si, sw.fireMode === 'beam' ? 12 : 14)) continue;

        let slX = chosenExactX;
        let slY = chosenExactY;
        let slNoLead = chosenNoLead;
        if (si !== chosenSlotIdx) {
          const sPt = computeExactLead(s, target, sw, this._leadScratch);
          slX = sPt.x;
          slY = sPt.y;
          slNoLead = sPt.noLead;
        }

        const slBaseTol = sw.aiAimTolerance || 0.20;
        const slIsRay = sw.fireMode === 'beam' || sw.fireMode === 'flash_lance';
        const slPrecision = Boolean(
          slIsRay || (sw.fireMode === 'projectile' && !(sw.homingTurnRate > 0) && sw.id !== 'shrapnel_cannon')
        );
        const slAngTol = slIsRay
          ? Math.max(0.14, Math.atan2((target.body.radius || 18) + 14, Math.max(80, distance)) * 1.35)
          : Math.max(0.125, Math.atan2((target.body.radius || 22) + 18, Math.max(80, distance)) * 1.4);
        const slTol = slPrecision ? Math.min(slBaseTol, slAngTol) : slBaseTol;
        this._pushFireCandidate(rawIntent, si, sl, slX, slY, slNoLead, slTol);
      }
    }

    /** Tier 3 close dogfight / peel / bracket / anti-kite steering & firing candidate dispatch. */
    _thinkCloseDogfight(s, target, sensors, gun, steering, rawIntent, c) {
      const {
        hasCap,
        hasDefendAnchor,
        stationWeight,
        combatScale,
        inPeel,
        distance,
        angleToTarget,
        targetExposedArc,
        preferredRange,
        kite,
        energyRatio,
        mineSlotIdx,
        hasMineKiter,
        targetAimedAtUs,
        chosenSlotIdx,
        chosenSlot,
        activeWeapon,
        chosenExactX,
        chosenExactY,
        chosenNoLead,
        exactAimAngle,
        canFireThroughLOS,
        radSpd,
        cruiseSpd,
        targetIsBomber,
        kitingTarget,
        bracketOff,
        effOrbitDir,
        ownRangeOrigin,
        effActiveRange
      } = c;

      const closeDist = Math.max(145, preferredRange * 0.62);
      const farDist = preferredRange + 80;
      const maxFireDist =
        activeWeapon.fireMode === 'beam'
          ? effActiveRange - 15
          : activeWeapon.fireMode === 'arc'
            ? effActiveRange - 10
            : activeWeapon.fireMode === 'cone' || activeWeapon.id === 'shrapnel_cannon'
              ? effActiveRange - 15
              : activeWeapon.isMine
                ? 450
                : effActiveRange * 0.88;

      const readyToAim = gun.isSlotReady(s, chosenSlotIdx, activeWeapon.fireMode === 'beam' ? 12 : 14);
      const burstActive = Boolean(s.burstQueue && s.burstQueue.length > 0);

      let anyDirectReady = false;
      let rapidSlotIdx = -1;
      for (let ri = 0; ri < s.weapons.length; ri++) {
        const rsl = s.weapons[ri];
        if (!rsl || rsl.offline || rsl.controlGroup === 'auto' || rsl.controlGroup === 'secondary_bank') continue;
        const rw = rsl.def;
        if (!rw || rw.isMine) continue;
        const rMax = ownRangeOrigin + (rw.range || 680) * 0.88 + target.body.radius;
        if (distance <= rMax && gun.isSlotReady(s, ri, rw.fireMode === 'beam' ? 12 : 14)) {
          anyDirectReady = true;
        }
        if (rw.fireMode !== 'projectile' || (rw.cooldown || 9) > 0.65) continue;
        if ((rsl.reloadTimer || 0) > 0.05) continue;
        if (distance <= rMax && rapidSlotIdx < 0) {
          rapidSlotIdx = ri;
        }
      }

      const rapidTracking = Boolean(
        canFireThroughLOS &&
          (burstActive ||
            (rapidSlotIdx >= 0 &&
              distance >= 105 &&
              !(targetIsBomber && targetAimedAtUs && distance < 640)))
      );

      let trackExactX = chosenExactX;
      let trackExactY = chosenExactY;
      let trackNoLead = chosenNoLead;
      let trackAimAng = exactAimAngle;
      if (!readyToAim && rapidSlotIdx >= 0 && rapidSlotIdx !== chosenSlotIdx) {
        const rPt = computeExactLead(s, target, s.weapons[rapidSlotIdx].def, this._leadScratch);
        trackExactX = rPt.x;
        trackExactY = rPt.y;
        trackNoLead = rPt.noLead;
        trackAimAng = Math.atan2(trackExactY - s.body.y, trackExactX - s.body.x);
      }

      if (
        hasMineKiter &&
        distance < 385 &&
        (activeWeapon.isMine || gun.shouldDropMine(s, mineSlotIdx, distance, target, sensors.projectiles))
      ) {
        rawIntent.state = 'KITE';
        steering.addSeek(HB.Math.normalizeAngle(angleToTarget + Math.PI + this.orbitDir * 0.45), 1.55 * combatScale, 1.5);
        rawIntent.thrust = 1.0;
        rawIntent.boost = distance < 250 && energyRatio > 0.50;
        if (gun.shouldDropMine(s, mineSlotIdx, distance, target, sensors.projectiles)) {
          rawIntent.mineDropSlotIndex = mineSlotIdx;
          rawIntent.mineDropGroup = s.weapons[mineSlotIdx].controlGroup === 'secondary' ? 'secondary' : 'primary';
        }
      } else if (activeWeapon.isMine) {
        rawIntent.state = 'FLANK';
        if (distance < 460) {
          steering.addSeek(HB.Math.normalizeAngle(angleToTarget + Math.PI + this.orbitDir * 0.65), 1.45 * combatScale, 1.5);
        } else {
          steering.addOrbit(s, target, preferredRange, effOrbitDir, 1.35 * combatScale);
        }
        rawIntent.thrust = 0.92;
        if (gun.shouldDropMine(s, chosenSlotIdx, distance, target, sensors.projectiles)) {
          rawIntent.mineDropSlotIndex = chosenSlotIdx;
          rawIntent.mineDropGroup = chosenSlot.controlGroup === 'secondary' ? 'secondary' : 'primary';
        }
      } else if (
        activeWeapon.fireMode === 'beam' &&
        chosenSlot.beamActive &&
        canFireThroughLOS &&
        distance <= maxFireDist + target.body.radius
      ) {
        rawIntent.state = 'BEAM LOCK';
        steering.addSeek(angleToTarget, 2.4, 2.0);
        rawIntent.thrust = distance < 170 ? 0.35 : 0.85;
        rawIntent.hasGunAim = true;
        rawIntent.gunAimWeight = 1.0;
        rawIntent.aimMode = 'combat';
        rawIntent.exactAimX = target.body.x;
        rawIntent.exactAimY = target.body.y;
        rawIntent.aimNoLead = true;
        rawIntent.rawAimAngle = angleToTarget;
      } else if (
        kitingTarget &&
        (!hasDefendAnchor || stationWeight < 0.60) &&
        !readyToAim &&
        (!rapidTracking || distance > preferredRange * 1.15)
      ) {
        rawIntent.state = inPeel ? 'PEEL' : 'PURSUIT';
        const kctx = this._kiterCtx;
        kctx.target = target;
        kctx.isBackpedaling = kite.isBackpedaling;
        kctx.isKiting = kite.isKiting;
        kctx.orbitDir = effOrbitDir;
        kctx.obliqueOffset = bracketOff !== 0 ? bracketOff * 0.44 : effOrbitDir * (kite.isBackpedaling ? 0.36 : 0.14);
        steering.addAntiKitePursuit(s, kctx, preferredRange, 1.60 * combatScale);
        rawIntent.thrust = 1.0;
        rawIntent.boost = energyRatio > 0.26;
      } else if (
        (anyDirectReady || readyToAim || rapidTracking) &&
        canFireThroughLOS &&
        (burstActive || distance <= maxFireDist + target.body.radius || rapidSlotIdx >= 0)
      ) {
        // Unobstructed fixed-forward gun lead alignment (never distorted by tether/orbit while firing!)
        steering.addSeek(trackAimAng, 2.40, 2.0);
        rawIntent.hasGunAim = true;
        rawIntent.gunAimWeight = 1.0;
        rawIntent.aimMode = 'combat';
        rawIntent.exactAimX = trackExactX;
        rawIntent.exactAimY = trackExactY;
        rawIntent.aimNoLead = trackNoLead;
        rawIntent.rawAimAngle = angleToTarget;

        if (kitingTarget) {
          rawIntent.state = inPeel ? 'PEEL' : 'PURSUIT';
          rawIntent.thrust = 1.0;
          if (distance > preferredRange * 0.55 && energyRatio > 0.24 && Math.abs(HB.Math.angleDelta(s.body.angle, trackAimAng)) < 0.65) {
            rawIntent.boost = true;
          }
        } else if (radSpd < -25 && distance > closeDist * 0.85) {
          rawIntent.state = inPeel ? 'PEEL' : bracketOff !== 0 ? 'BRACKET' : 'FLANK';
          rawIntent.thrust = 1.0;
          if (distance > preferredRange * 0.88 && energyRatio > 0.42 && Math.abs(HB.Math.angleDelta(s.body.angle, trackAimAng)) < 0.65) {
            rawIntent.boost = true;
          }
        } else if (distance < closeDist * 0.72) {
          rawIntent.state = inPeel ? 'PEEL' : bracketOff !== 0 ? 'BRACKET' : 'FLANK';
          steering.addOrbit(s, target, closeDist, effOrbitDir, 0.45);
          rawIntent.thrust = 0.85;
        } else if (distance > preferredRange * 0.92) {
          rawIntent.state = inPeel ? 'PEEL' : bracketOff !== 0 ? 'BRACKET' : 'FLANK';
          rawIntent.thrust = 0.95;
          if (radSpd < 40 && energyRatio > 0.44 && Math.abs(HB.Math.angleDelta(s.body.angle, trackAimAng)) < 0.65) {
            rawIntent.boost = true;
          }
        } else {
          rawIntent.state = inPeel ? 'PEEL' : bracketOff !== 0 ? 'BRACKET' : 'FLANK';
          rawIntent.thrust = inPeel ? 0.82 : 0.62;
        }
      } else if (distance > farDist) {
        rawIntent.state = inPeel ? 'PEEL' : bracketOff !== 0 ? 'BRACKET' : 'APPROACH';
        const oblique =
          bracketOff !== 0
            ? bracketOff * 0.42
            : targetIsBomber
              ? effOrbitDir * 0.34
              : hasCap
                ? 0.0
                : effOrbitDir * 0.10;
        steering.addIntercept(s, target, oblique, cruiseSpd * 0.98, 1.60 * combatScale, 1.25);
        rawIntent.thrust = 1.0;
        rawIntent.boost = energyRatio > 0.42;
      } else {
        rawIntent.state = inPeel ? 'PEEL' : bracketOff !== 0 ? 'BRACKET' : 'FLANK';
        steering.addOrbit(s, target, preferredRange * 0.84, effOrbitDir, 1.45 * combatScale);
        rawIntent.thrust = 0.95;
        if (
          targetExposedArc === 'FRONT' &&
          distance > 200 &&
          distance < 560 &&
          energyRatio > 0.50 &&
          Math.abs(HB.Math.angleDelta(s.body.angle, angleToTarget)) < 0.72
        ) {
          rawIntent.boost = true;
        }
      }

      // Anti-kiter boost closure inside CAP leash
      if (
        (kitingTarget || radSpd < -25) &&
        (!hasDefendAnchor || stationWeight < 0.55) &&
        distance > preferredRange * 0.72 &&
        distance > 170 &&
        energyRatio > 0.24
      ) {
        rawIntent.thrust = 1.0;
        if (Math.abs(HB.Math.angleDelta(s.body.angle, angleToTarget)) < 0.72) {
          rawIntent.boost = true;
        }
      }

      this._collectCombatFireCandidates(s, target, gun, rawIntent, c);
    }

    /**
     * Layer 2 entry point: populate `rawIntent` at pure Ace capability (zero skill conditionals).
     */
    think(dt, sensors, directive, gunnery, steering, rawIntent) {
      const s = this.ship;
      const gun = gunnery || Gunnery;
      resetRawIntent(rawIntent);
      steering.reset();

      // 1. Live 60 Hz CAP anchor refresh & target resolution (Peel > CAP > Sensor)
      const hasCap = this._refreshCapAndResolveTarget(dt, sensors, directive, rawIntent);
      const liveAnchor = this._liveAnchor;
      const stationWeight = liveAnchor.stationWeight;
      const target = rawIntent.target;

      if (!target) {
        this._thinkNoTarget(dt, sensors, directive, hasCap, liveAnchor, steering, rawIntent);
        return;
      }

      this.lastKnownX = target.body.x;
      this.lastKnownY = target.body.y;
      this.lastKnownAge = 0;

      // TIER 1: PLANET EMERGENCY SURVIVAL (Hard Mask — Always Beats Combat & CAP)
      const planetSafe = sensors.planetSafety;
      if (planetSafe && planetSafe.emergency) {
        rawIntent.state = 'ORBIT CLIMB';
        rawIntent.safetyBypass = true;
        rawIntent.thrust = 1.0;
        rawIntent.boost = Boolean(planetSafe.forceBoost);
        this._finishResolve(steering, sensors, rawIntent, false, 0.88, true);
        return;
      }

      // Anti-capital slashing run sub-tactic when engaging Warships/Bastions
      if (isCapitalTarget(target) && !s.weaponCharge) {
        this._thinkCapitalRaider(dt, target, sensors, directive, hasCap, liveAnchor, steering, rawIntent);
        return;
      }

      const dx = target.body.x - s.body.x;
      const dy = target.body.y - s.body.y;
      const distance = Math.max(1, Math.hypot(dx, dy));
      const angleToTarget = Math.atan2(dy, dx);
      const targetExposedArc = target.classifyHitArc(s.body.x, s.body.y);
      const preferredRange = gun.getPreferredRange(s) + getTargetClassPad(target);
      const kite = Sensors.updateKiteTelemetry(sensors.kiteState, dt, s, target, preferredRange);
      const clearLOS = Sensors.hasClearLOS(s, target, sensors.asteroids, sensors.planets);
      rawIntent.distance = distance;
      rawIntent.clearLOS = clearLOS;

      // Weapon charge hold (e.g. Railgun)
      if (s.weaponCharge) {
        const pt = computeExactLead(s, target, s.weaponCharge.weaponDef, this._leadScratch);
        rawIntent.state = 'RAIL LOCK';
        rawIntent.desiredAngle = Math.atan2(pt.y - s.body.y, pt.x - s.body.x);
        rawIntent.thrust = 0.20;
        rawIntent.hasGunAim = true;
        rawIntent.gunAimWeight = 1.0;
        rawIntent.aimMode = 'charge';
        rawIntent.exactAimX = pt.x;
        rawIntent.exactAimY = pt.y;
        rawIntent.aimNoLead = pt.noLead;
        rawIntent.rawAimAngle = angleToTarget;
        this.state = rawIntent.state;
        return;
      }

      const inPeel = Boolean(hasCap && directive.peelTarget && target === directive.peelTarget);
      const defendShip = hasCap
        ? directive.anchorShip ||
          (directive.peelProtectee && directive.peelProtectee.def && directive.peelProtectee.def.shipClass !== 'Fighter'
            ? directive.peelProtectee
            : null)
        : sensors.isAlliedFollow && sensors.fleetCtx && sensors.fleetCtx.player
          ? sensors.fleetCtx.player
          : null;
      const threat = Sensors.findIncomingThreat(s, sensors.projectiles, defendShip, this._threatScratch);
      const hasMines = !sensors.fleetCtx || sensors.fleetCtx.hasActiveMines !== false;
      const mineHazard = hasMines ? Sensors.findMineHazard(s, sensors.projectiles, this._mineScratch) : null;
      const hasShield = s.def.hasShield !== false;
      const energyRatio = s.energy / Math.max(1, s.maxEnergy);
      const mineSlotIdx = findMineSlotIndex(s);
      const targetAimedAtUs = Math.abs(HB.Math.angleDelta(target.body.angle, Math.atan2(-dy, -dx))) < 0.34;

      // HARD OUTER CAP LEASH GUARD (prevents sideways Tier 2 evades from blowing past 2km!)
      const hasDefendAnchor = Boolean(
        hasCap && directive.anchorType !== 'CENTROID' && directive.anchorType !== 'NONE'
      );
      let liveOutSpd = 0;
      if (hasDefendAnchor) {
        const ax = directive.anchorShip && directive.anchorShip.alive ? directive.anchorShip.body.x : directive.anchorX - directive.anchorOffsetX;
        const ay = directive.anchorShip && directive.anchorShip.alive ? directive.anchorShip.body.y : directive.anchorY - directive.anchorOffsetY;
        const odx = s.body.x - ax;
        const ody = s.body.y - ay;
        const od = Math.hypot(odx, ody);
        if (od > 1) {
          liveOutSpd = (((s.body.vx || 0) - liveAnchor.vx) * odx + ((s.body.vy || 0) - liveAnchor.vy) * ody) / od;
        }
      }
      const hardLeashBreak = Boolean(
        hasDefendAnchor &&
          liveAnchor.dSurf > directive.surfFreeRadius &&
          ((stationWeight >= 0.84 && liveAnchor.dSurf > directive.surfFreeRadius + 140) ||
            liveAnchor.dSurf > directive.surfLeashRadius - 40 ||
            (liveOutSpd > 80 && liveAnchor.dSurf + liveOutSpd * 1.15 > directive.surfLeashRadius + 40))
      );

      const c = this._combatCtx;
      c.hasCap = hasCap;
      c.hasDefendAnchor = hasDefendAnchor;
      c.stationWeight = stationWeight;
      c.inPeel = inPeel;
      c.defendShip = defendShip;
      c.threat = threat;
      c.mineHazard = mineHazard;
      c.hasShield = hasShield;
      c.canShield = hasShield && energyRatio > 0.26;
      c.energyRatio = energyRatio;
      c.mineSlotIdx = mineSlotIdx;
      c.hasMineKiter = mineSlotIdx >= 0;
      c.distance = distance;
      c.angleToTarget = angleToTarget;
      c.targetExposedArc = targetExposedArc;
      c.preferredRange = preferredRange;
      c.kite = kite;
      c.targetAimedAtUs = targetAimedAtUs;
      c.targetChargingRail = Boolean(target.weaponCharge && targetAimedAtUs);
      c.targetBeamingUs = Boolean(target.isFiringBeam && target.isFiringBeam() && distance < 470 && targetAimedAtUs);

      // Hard outer leash return beats Tier 2 once past outer rim; inside rim, still dodge lethal rockets/orbs
      if (hardLeashBreak && liveAnchor.dSurf > directive.surfLeashRadius + 20) {
        this._executeCapReturn(s, sensors, directive, liveAnchor, planetSafe, energyRatio, steering, rawIntent);
        return;
      }

      // TIER 2: LETHAL EVADE & MISSILE / MINE INTERCEPT
      if (this._evaluateTier2Defenses(s, sensors, gun, steering, rawIntent, c)) return;

      if (hardLeashBreak) {
        this._executeCapReturn(s, sensors, directive, liveAnchor, planetSafe, energyRatio, steering, rawIntent);
        return;
      }

      // TIER 3 & TIER 4: UNIFIED CONTEXT STEERING COMPOSITION
      const combatScale = hasDefendAnchor
        ? stationWeight > 0.45
          ? 1.0 - 0.85 * ((stationWeight - 0.45) / 0.55)
          : 1.0
        : 1.0;
      const wantCruiseFormation = Boolean(
        hasCap &&
          !inPeel &&
          directive.elementRole !== 'LEAD' &&
          directive.elementRole !== 'SOLO' &&
          directive.wingmate &&
          directive.wingmate.alive &&
          distance > 2200 &&
          (hasDefendAnchor ||
            Math.hypot(directive.wingmate.body.x - s.body.x, directive.wingmate.body.y - s.body.y) < 1200)
      );
      c.combatScale = combatScale;
      c.wantCruiseFormation = wantCruiseFormation;

      // Tier 4B: Long-range transit 2-Ship / 3-Ship Vic Wingman Formation Cruise
      if (wantCruiseFormation) {
        const lead = directive.wingmate;
        const refAng = lead.body.getSpeed() >= 60 ? Math.atan2(lead.body.vy, lead.body.vx) : lead.body.angle;
        const cosR = Math.cos(refAng);
        const sinR = Math.sin(refAng);
        const slotX = lead.body.x + directive.formationLocalX * cosR - directive.formationLocalY * sinR;
        const slotY = lead.body.y + directive.formationLocalX * sinR + directive.formationLocalY * cosR;
        const dSlot = Math.hypot(slotX - s.body.x, slotY - s.body.y);
        if (dSlot > 45) {
          steering.addSeek(Math.atan2(slotY - s.body.y, slotX - s.body.x), HB.Math.clamp(dSlot / 180, 0.35, 1.05), 1.5);
        }
        steering.addVelocityMatch(s, lead.body.vx || 0, lead.body.vy || 0, 0.85);
      }

      if (!s.weapons || s.weapons.length === 0) {
        rawIntent.state = 'EVADE';
        steering.addSeek(HB.Math.normalizeAngle(angleToTarget + Math.PI + this.orbitDir * 0.45), 1.35 * combatScale, 1.5);
        rawIntent.thrust = 0.42;
      } else {
        let needsWeaponEnergy = false;
        for (let i = 0; i < s.weapons.length; i++) {
          const sl = s.weapons[i];
          if (sl && sl.def && !sl.def.zeroEnergy && (sl.def.energyCost || 0) > 0) {
            needsWeaponEnergy = true;
            break;
          }
        }
        let phase = this.state;
        if (needsWeaponEnergy && s.energy < Math.max(12, s.maxEnergy * 0.16) && !(s.isFiringBeam && s.isFiringBeam())) {
          phase = 'RECHARGE';
        } else if (phase === 'RECHARGE' && (!needsWeaponEnergy || energyRatio > 0.46)) {
          phase = 'FLANK';
        } else if (distance > preferredRange + 175) {
          phase = 'APPROACH';
        } else if (phase !== 'RECHARGE') {
          phase = 'FLANK';
        }

        const chosenSlotIdx = gun.pickBestSlot(s, distance, targetExposedArc, target, sensors.projectiles);
        const chosenSlot = s.weapons[chosenSlotIdx] || s.weapons[0];
        const activeWeapon = chosenSlot && chosenSlot.def ? chosenSlot.def : null;
        if (!activeWeapon) {
          this._finishResolve(steering, sensors, rawIntent, false, 0.72, false);
          return;
        }

        const chosenLead = computeExactLead(s, target, activeWeapon, this._leadScratch);
        const invD = 1 / distance;
        const bracketOff = hasCap && distance > 220 ? directive.bracketAngleRad || 0 : 0;
        const ownRangeOrigin = getOwnRangeOrigin(s);
        c.chosenSlotIdx = chosenSlotIdx;
        c.chosenSlot = chosenSlot;
        c.activeWeapon = activeWeapon;
        c.chosenExactX = chosenLead.x;
        c.chosenExactY = chosenLead.y;
        c.chosenNoLead = chosenLead.noLead;
        c.exactAimAngle = Math.atan2(chosenLead.y - s.body.y, chosenLead.x - s.body.x);
        c.canFireThroughLOS =
          clearLOS ||
          (!activeWeapon.isMine &&
            activeWeapon.fireMode !== 'beam' &&
            activeWeapon.fireMode !== 'tether' &&
            (activeWeapon.energyCost || 0) < 14);
        c.radSpd = ((s.body.vx || 0) - (target.body.vx || 0)) * (dx * invD) + ((s.body.vy || 0) - (target.body.vy || 0)) * (dy * invD);
        c.cruiseSpd = (s.def && s.def.maxCruiseSpeed) || 350;
        c.targetIsBomber = Boolean(target.def && target.def.shipClass === 'Bomber');
        c.kitingTarget = Boolean(kite && (kite.isBackpedaling || kite.isKiting));
        c.bracketOff = bracketOff;
        c.effOrbitDir = bracketOff !== 0 ? (bracketOff > 0 ? 1 : -1) : this.orbitDir;
        c.ownRangeOrigin = ownRangeOrigin;
        c.effActiveRange = ownRangeOrigin + (activeWeapon.range || 680);

        if (phase === 'RECHARGE') {
          rawIntent.state = 'RECHARGE';
          steering.addSeek(angleToTarget, 1.35 * combatScale, 1.5);
          rawIntent.thrust = distance < 300 ? -0.60 : distance > 620 ? 0.50 : 0.25;
        } else if (phase === 'APPROACH') {
          this._thinkApproachCombat(s, target, directive, gun, steering, rawIntent, c);
        } else {
          this._thinkCloseDogfight(s, target, sensors, gun, steering, rawIntent, c);
        }

        // Tier 4A: Soft CAP Elastic Return Spring when NOT actively bore-sighting a ready weapon inside leash!
        if (hasDefendAnchor && stationWeight > 0.05 && !rawIntent.hasGunAim) {
          steering.addEscortTether(s, liveAnchor.x, liveAnchor.y, 0, 1.75 * stationWeight);
          steering.addVelocityMatch(s, liveAnchor.vx, liveAnchor.vy, 0.55 * stationWeight);
        }
      }

      // Non-CAP legacy [1] ESCORT fallback (only active if FleetCoordinator is disabled for player team)
      if (!hasCap && sensors.isAlliedFollow && sensors.fleetCtx && sensors.fleetCtx.player) {
        const esc = Sensors.computeEscortContext(s, sensors.fleetCtx.player, target, sensors.allShips, this.orbitDir, false);
        if (esc.distTargetToPlayer > 950 || esc.distToPlayer > 460) {
          steering.reset();
          steering.addSeek(esc.distToAnchor > 95 ? esc.angleToAnchor : esc.fp.body.angle, 1.45, 1.5);
          rawIntent.state = 'ESCORT';
          rawIntent.thrust = esc.distToPlayer > 460 ? 0.98 : esc.distToAnchor > 220 ? 0.98 : Math.max(0.50, esc.matchCruise);
          rawIntent.boost = esc.distToPlayer > 500 && energyRatio > 0.48;
          if (distance > 620 || Math.abs(HB.Math.angleDelta(s.body.angle, angleToTarget)) > 0.35) {
            rawIntent.fireCandidateCount = 0;
            rawIntent.hasGunAim = false;
          }
        } else if (esc.distToPlayer > 360 && esc.anchor) {
          steering.addEscortTether(s, esc.anchor.x, esc.anchor.y, 120, HB.Math.clamp((esc.distToPlayer - 360) / 110, 0.35, 1.35));
          rawIntent.thrust = Math.max(rawIntent.thrust, 0.55);
        }
      }

      // Opportunistic Drift Mine drop
      if (
        mineSlotIdx >= 0 &&
        rawIntent.mineDropSlotIndex < 0 &&
        rawIntent.state !== 'RECHARGE' &&
        s.energy > 34 &&
        gun.shouldDropMine(s, mineSlotIdx, distance, target, sensors.projectiles)
      ) {
        rawIntent.mineDropSlotIndex = mineSlotIdx;
        rawIntent.mineDropGroup = s.weapons[mineSlotIdx].controlGroup === 'secondary' ? 'secondary' : 'primary';
      }

      // Leash-rim boost discipline: never ignite outward afterburner past the free-combat rim
      if (hasDefendAnchor && stationWeight > 0.20 && rawIntent.boost) {
        const toAx = liveAnchor.x - s.body.x;
        const toAy = liveAnchor.y - s.body.y;
        const toAD = Math.hypot(toAx, toAy);
        if (toAD > 1 && (Math.cos(s.body.angle) * toAx + Math.sin(s.body.angle) * toAy) / toAD < 0.25) {
          rawIntent.boost = false;
        }
      }

      // Single Atomic Steering Resolution (with Tier 1 danger masks)
      this._finishResolve(steering, sensors, rawIntent, rawIntent.fireCandidateCount > 0, 0.72, true);
    }
  }

  FighterBrain.createRawIntent = createRawIntent;
  FighterBrain.resetRawIntent = resetRawIntent;
  HB.AI.Brains.FighterBrain = FighterBrain;
})(window);
