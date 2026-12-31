(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  HB.AI = HB.AI || {};

  const Sensors = HB.AI.Sensors;
  const Gunnery = HB.AI.Gunnery;
  const Steering = HB.AI.Steering;
  const SkillFilter = HB.AI.SkillFilter;
  const FighterBrain = HB.AI.Brains && HB.AI.Brains.FighterBrain;
  const BomberBrain = HB.AI.Brains && HB.AI.Brains.BomberBrain;

  const NO_PLANET_SAFETY = Object.freeze({
    active: false,
    climbAngle: 0,
    urgency: 0,
    forceBoost: false,
    emergency: false
  });
  const TARGETABLE_OPTS = Object.freeze({
    requireDetected: true,
    checkCloak: true,
    skipNeutralBases: true
  });

  function zeroControls(ship) {
    if (!ship || !ship.controls) return;
    ship.controls.thrust = 0;
    ship.controls.turn = 0;
    ship.controls.boost = false;
    ship.controls.shield = false;
    ship.controls.firePrimary = false;
    ship.controls.fireSecondary = false;
  }

  /**
   * Thin 4-Layer AI Orchestrator (`FleetDirective` -> `Sensors` -> Role `Brain` -> `SkillFilter`).
   * Owns pre-allocated per-ship perception, steering, intent, and Layer 3 humanizer buffers.
   * Slices 4A/5A + 4B/5B route Fighters (FighterBrain) and Bombers (BomberBrain) through the 4-layer stack.
   */
  class ShipAIController {
    constructor(ship, options) {
      const opts = options || {};
      this.ship = ship;
      this.role = opts.role || 'skirmish';

      const resolved = SkillFilter.resolveProfile(ship, opts);
      this.skillLevel = resolved.skillLevel;
      this.skill = resolved.skill;
      this.difficulty = resolved.difficulty;
      this.isNeural = false;
      this.state = 'APPROACH';
      this.currentTarget = null;
      this.broadsideSide = 1;

      const cls = ship && ship.def ? ship.def.shipClass : '';
      this.brain =
        opts.brain ||
        (cls === 'Bomber' && BomberBrain
          ? new BomberBrain(ship, opts)
          : FighterBrain
            ? new FighterBrain(ship, opts)
            : null);
      this._steering = Steering ? Steering.createSolver(ship) : null;
      this._rawIntent = FighterBrain ? FighterBrain.createRawIntent() : null;
      this._kiteState = Sensors.createKiteState();

      // Pre-allocated Layer 1 snapshot & Layer 3 commit buffers (zero hot-path allocations)
      this._sensorSnap = {
        target: null,
        allShips: null,
        projectiles: null,
        asteroids: null,
        convoy: null,
        starbase: null,
        planets: null,
        fleetCtx: null,
        planetSafety: NO_PLANET_SAFETY,
        kiteState: this._kiteState,
        isAlliedFollow: false,
        canDecide: true
      };
      this._leadPtScratch = { x: 0, y: 0, noLead: false };
      this._commitIntent = {
        desiredAngle: 0,
        thrust: 0,
        boost: false,
        shield: false,
        safetyBypass: false,
        firePrimary: false,
        fireSecondary: false
      };
      this._commitOpts = {
        useThrottleScale: true,
        throttleScaleFloor: undefined,
        minFinalThrust: undefined,
        planetSafe: NO_PLANET_SAFETY,
        shield: false,
        target: null,
        distance: Infinity,
        allShips: null,
        projectiles: null,
        clearLOS: true
      };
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

      SkillFilter.initState(this);
    }

    /** W3 regression compatibility: delegate planetary orbital safety to Layer 1 Sensors. */
    _computePlanetSafety(planets) {
      return Sensors.computePlanetSafety(this.ship, planets);
    }

    _acquireTarget(shipsOrTarget, convoy, fleetCtx) {
      const best = Sensors.acquireTarget(this.ship, shipsOrTarget, convoy, fleetCtx, this);
      this.currentTarget = best;
      return best;
    }

    _isAlliedCombatShip(fleetCtx) {
      return Sensors.isAlliedCombatShip(this.ship, fleetCtx);
    }

    _computeEscortContext(fp, target, allShips, skipAnchor) {
      const orbitDir = this.brain ? this.brain.orbitDir : 1;
      return Sensors.computeEscortContext(this.ship, fp, target, allShips, orbitDir, skipAnchor);
    }

    _computeObstacleAvoidance(asteroids, starbase) {
      return Sensors.computeObstacleAvoidance(this.ship, asteroids, starbase);
    }

    _hasClearLOS(target, asteroids, planets) {
      return Sensors.hasClearLOS(this.ship, target, asteroids, planets);
    }

    _steerToward(desiredAngle, safetyBypass) {
      return SkillFilter.steerToward(this, desiredAngle, safetyBypass);
    }

    /** Smooth unalerted enemy patrol loop (also called by NeuralPilot when enemyAlerted === false). */
    _updatePatrolLoop(dt, asteroids, convoy, planets) {
      const s = this.ship;
      const b = this.brain;
      if (b && !b.hasPatrolAnchor) {
        b.patrolAnchorX = s.body.x;
        b.patrolAnchorY = s.body.y;
        b.hasPatrolAnchor = true;
      }
      if (b) {
        b.patrolPhase += dt * 0.42 * (b.orbitDir || 1);
      }
      const convoyCenter = this.role === 'escort' ? Sensors.getConvoyCentroid(convoy) : null;
      const cx = convoyCenter ? convoyCenter.x : b ? b.patrolAnchorX : s.body.x;
      const cy = convoyCenter ? convoyCenter.y : b ? b.patrolAnchorY : s.body.y;
      const rad = convoyCenter ? 340 : 480;
      const phase = b ? b.patrolPhase : 0;
      const wpX = cx + Math.cos(phase) * rad;
      const wpY = cy + Math.sin(phase) * rad;
      const baseAngle = Math.atan2(wpY - s.body.y, wpX - s.body.x);

      const starbase = convoy ? convoy.starbase : null;
      const planetSafe =
        planets && planets.length > 0 ? Sensors.computePlanetSafety(s, planets) : NO_PLANET_SAFETY;
      const solver = this._steering;
      solver.reset();
      solver.addSeek(baseAngle, 1.35, 1.5);
      solver.addObstacleDanger(s, asteroids, starbase);
      solver.addPlanetDanger(s, planetSafe);
      const nav = this._navOut;
      nav.thrust = 0.42;
      solver.resolve(s, nav);

      let thrust = 0.42;
      if (nav.obstacleUrgency > 0.14) thrust = Math.max(thrust, 0.65);
      if (planetSafe.active) thrust = Math.max(thrust, 0.88);

      this.state = 'PATROL';
      s.controls.turn = SkillFilter.steerToward(this, nav.desiredAngle, Boolean(planetSafe.active || nav.safetyBypass));
      s.controls.thrust = thrust;
      s.controls.boost = Boolean(planetSafe.forceBoost);
      s.controls.shield = false;
      s.controls.firePrimary = false;
      s.controls.fireSecondary = false;
    }

    update(dt, shipsOrTarget, projectiles, asteroids, convoy, planets, fleetCtx) {
      const s = this.ship;
      if (!s || !s.alive) {
        zeroControls(s);
        return;
      }

      if (fleetCtx && fleetCtx.enemyAlerted === false && s.team === 'enemy') {
        this._updatePatrolLoop(dt, asteroids, convoy, planets);
        return;
      }

      // Layer 3 monotonic clock tick (aim wander, reaction holds, tactical cadence)
      SkillFilter.tick(this, dt);

      // Layer 0 read-only CAP directive
      const directive =
        fleetCtx && typeof fleetCtx.getDirective === 'function' ? fleetCtx.getDirective(s) : null;
      const hasCap = Boolean(directive && directive.posture !== 'NONE');

      // Layer 1 perception snapshot (skip O(N) autonomous target scan when FleetDirector already assigned a live target)
      const dirTgt = hasCap ? directive.peelTarget || directive.assignedTarget : null;
      let sensorTarget = null;
      if (dirTgt && dirTgt.alive && HB.Targeting.isTargetable(s.team, dirTgt, s._diplomacy, TARGETABLE_OPTS)) {
        sensorTarget = dirTgt;
      } else {
        sensorTarget = Sensors.acquireTarget(s, shipsOrTarget, convoy, fleetCtx, this);
      }

      const planetSafety =
        planets && planets.length > 0 ? Sensors.computePlanetSafety(s, planets) : NO_PLANET_SAFETY;
      const isAlliedFollow = Boolean(
        Sensors.isAlliedCombatShip(s, fleetCtx) &&
          (fleetCtx.fleetOrder === 'escort' || fleetCtx.fleetOrder === 'follow')
      );

      const snap = this._sensorSnap;
      snap.target = sensorTarget;
      snap.allShips = Array.isArray(shipsOrTarget) ? shipsOrTarget : null;
      snap.projectiles = projectiles || null;
      snap.asteroids = asteroids || null;
      snap.convoy = convoy || null;
      snap.starbase = convoy ? convoy.starbase : null;
      snap.planets = planets || null;
      snap.fleetCtx = fleetCtx || null;
      snap.planetSafety = planetSafety;
      snap.isAlliedFollow = isAlliedFollow;
      snap.canDecide = SkillFilter.canDecide(this);

      // Layer 2 pure Ace tactical brain
      const rawIntent = this._rawIntent;
      this.brain.think(dt, snap, directive, Gunnery, this._steering, rawIntent);
      this.currentTarget = rawIntent.target;

      // Layer 3 single monotonic SkillFilter humanization & control commitment
      let desiredAngle = rawIntent.desiredAngle;
      const activeTarget = rawIntent.target;
      const ptScratch = this._leadPtScratch;

      if (rawIntent.hasGunAim && !rawIntent.safetyBypass && activeTarget && activeTarget.alive) {
        ptScratch.x = rawIntent.exactAimX;
        ptScratch.y = rawIntent.exactAimY;
        ptScratch.noLead = rawIntent.aimNoLead;
        const humanAim = SkillFilter.humanizeLeadAngle(this, s, activeTarget, ptScratch, rawIntent.rawAimAngle);

        if (rawIntent.aimMode === 'charge') {
          desiredAngle = humanAim;
        } else if (rawIntent.aimMode === 'combat' && rawIntent.gunAimWeight > 0.05) {
          const exactAng = Math.atan2(rawIntent.exactAimY - s.body.y, rawIntent.exactAimX - s.body.x);
          const aimShift = HB.Math.angleDelta(exactAng, humanAim);
          const dangerScale = 1.0 - HB.Math.clamp(rawIntent.maxDanger, 0, 1);
          desiredAngle = HB.Math.normalizeAngle(desiredAngle + aimShift * rawIntent.gunAimWeight * dangerScale);
        }
      }

      let firePrimary = false;
      let fireSecondary = false;

      if (rawIntent.interceptSlotIndex >= 0 && SkillFilter.isSlotReady(this, rawIntent.interceptSlotIndex)) {
        const aimErr = Math.abs(HB.Math.angleDelta(s.body.angle, rawIntent.interceptAngle));
        if (aimErr <= rawIntent.interceptTol) {
          if (rawIntent.interceptGroup === 'secondary') fireSecondary = true;
          else firePrimary = true;
        }
      } else if (rawIntent.fireCandidateCount > 0 && activeTarget && activeTarget.alive) {
        const candidates = rawIntent.fireCandidates;
        for (let i = 0; i < rawIntent.fireCandidateCount; i++) {
          const c = candidates[i];
          if (!SkillFilter.isSlotReady(this, c.slotIndex)) continue;
          ptScratch.x = c.exactX;
          ptScratch.y = c.exactY;
          ptScratch.noLead = c.noLead;
          const humanSlotAim = SkillFilter.humanizeLeadAngle(this, s, activeTarget, ptScratch, rawIntent.rawAimAngle);
          if (Math.abs(HB.Math.angleDelta(s.body.angle, humanSlotAim)) <= c.tol) {
            if (c.group === 'secondary') fireSecondary = true;
            else firePrimary = true;
          }
        }
      }

      if (rawIntent.mineDropSlotIndex >= 0 && SkillFilter.isSlotReady(this, rawIntent.mineDropSlotIndex)) {
        if (rawIntent.mineDropGroup === 'secondary') fireSecondary = true;
        else firePrimary = true;
      }

      let boost = rawIntent.boost;
      if (
        boost &&
        !(planetSafety && planetSafety.forceBoost) &&
        Math.abs(HB.Math.angleDelta(s.body.angle, desiredAngle)) > 0.78
      ) {
        boost = false;
      }

      const commit = this._commitIntent;
      commit.desiredAngle = desiredAngle;
      commit.thrust = rawIntent.thrust;
      commit.boost = boost;
      commit.shield = rawIntent.shield;
      commit.safetyBypass = rawIntent.safetyBypass;
      commit.firePrimary = firePrimary;
      commit.fireSecondary = fireSecondary;

      const cOpts = this._commitOpts;
      cOpts.useThrottleScale = rawIntent.useThrottleScale;
      cOpts.throttleScaleFloor = rawIntent.throttleScaleFloor;
      cOpts.minFinalThrust = rawIntent.minFinalThrust;
      cOpts.planetSafe = planetSafety;
      cOpts.shield = rawIntent.shield;
      cOpts.target = activeTarget;
      cOpts.distance = rawIntent.distance;
      cOpts.allShips = snap.allShips;
      cOpts.projectiles = snap.projectiles;
      cOpts.clearLOS = rawIntent.clearLOS;

      this.state = rawIntent.state;
      this.currentTarget = activeTarget;
      SkillFilter.commitControls(this, commit, cOpts);
    }
  }

  /**
   * Unified Ship AI Factory (Slice 4A/5A):
   * - Assigns monotonic Lv 1-10 skill rating across all combat ship classes.
   * - Routes Ace Fighter skirmishers with trained weights to HB.NeuralPilot (backed by ShipAIController + CAP handoff).
   * - Routes all other Fighters cleanly to HB.AI.ShipAIController + FighterBrain.
   * - Delegates non-Fighter combat classes (Bomber, Corvette, Frigate, Destroyer, Cruiser) to HB.FighterAI
   *   until Slices 4B-4D extract their dedicated role brains.
   */
  function createShipAI(ship, options) {
    const opts = options ? Object.assign({}, options) : {};
    let diff = opts.difficulty || 'veteran';
    const isLeveled = HB.isLeveledCombatClass
      ? HB.isLeveledCombatClass(ship)
      : Boolean(ship && ship.def && ship.def.shipClass === 'Fighter');

    if (isLeveled) {
      if (!(typeof opts.skillLevel === 'number' && opts.skillLevel >= 1 && opts.skillLevel <= 10)) {
        if (Array.isArray(opts.levelRange) && opts.levelRange.length === 2) {
          const lo = HB.Math.clamp(Math.round(opts.levelRange[0]), 1, 10);
          const hi = HB.Math.clamp(Math.round(opts.levelRange[1]), lo, 10);
          opts.skillLevel = lo + Math.floor(HB.RNG.sim() * (hi - lo + 1));
        } else {
          opts.skillLevel = HB.rollPilotSkillLevel
            ? HB.rollPilotSkillLevel(diff)
            : HB.rollFighterPilotLevel
              ? HB.rollFighterPilotLevel(diff)
              : 5;
        }
      }
      if (HB.getPilotSkillProfile) {
        diff = HB.getPilotSkillProfile(opts.skillLevel).id || diff;
        opts.difficulty = diff;
      }
    }

    const shipClass = ship && ship.def ? ship.def.shipClass : '';
    const wantNeural = Boolean(opts.forceNeural || (diff === 'ace' && opts.useNeural !== false));
    const allowNeural = wantNeural && (!opts.role || opts.role === 'skirmish');
    if (allowNeural && HB.NeuralPilot && typeof HB.NeuralPilot.findTrainedGenome === 'function') {
      const genome = HB.NeuralPilot.findTrainedGenome(ship, diff);
      if (genome) {
        return new HB.NeuralPilot(ship, genome, opts);
      }
    }

    if ((shipClass === 'Fighter' && FighterBrain) || (shipClass === 'Bomber' && BomberBrain)) {
      return new ShipAIController(ship, opts);
    }

    return new HB.FighterAI(ship, opts);
  }

  HB.AI.ShipAIController = ShipAIController;
  HB.createShipAI = createShipAI;
})(window);
