(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  const Sensors = HB.AI && HB.AI.Sensors;
  const Gunnery = HB.AI && HB.AI.Gunnery;
  const Steering = HB.AI && HB.AI.Steering;
  const SkillFilter = HB.AI && HB.AI.SkillFilter;

  const STEERING_TUNING = {
    corvette: {
      avoidMinMag: 0.12, avoidScale: 0.62, avoidMinBlend: 0.22, avoidMaxBlend: 0.88, avoidMinThrust: 0.55,
      avoidSuppressFireMag: 0,
      sepMinMag: 0.15, sepBlend: 0.3, sepSkipWhenFiring: false,
      planetBaseBlend: 0.45, planetUrgencyScale: 0.55, planetMaxBlend: 0.94, planetMinThrust: 0.85,
      planetEmergencySuppressFire: false
    },
    frigate: {
      avoidMinMag: 0.1, avoidScale: 0.68, avoidMinBlend: 0.25, avoidMaxBlend: 0.9, avoidMinThrust: 0.62,
      avoidSuppressFireMag: 0,
      sepMinMag: 0.15, sepBlend: 0.28, sepSkipWhenFiring: false,
      planetBaseBlend: 0.48, planetUrgencyScale: 0.52, planetMaxBlend: 0.95, planetMinThrust: 0.88,
      planetEmergencySuppressFire: false
    },
    raider: {
      avoidMinMag: 0.12, avoidScale: 0.68, avoidMinBlend: 0.28, avoidMaxBlend: 0.92, avoidMinThrust: 0.82,
      avoidSuppressFireMag: 0.85,
      sepMinMag: 0.16, sepBlend: 0.44, sepSkipWhenFiring: true,
      planetBaseBlend: 0.48, planetUrgencyScale: 0.52, planetMaxBlend: 0.94, planetMinThrust: 0.9,
      planetEmergencySuppressFire: true
    },
    fighter: {
      avoidMinMag: 0.12, avoidScale: 0.68, avoidMinBlend: 0.28, avoidMaxBlend: 0.92, avoidMinThrust: 0.72,
      avoidSuppressFireMag: 0.85,
      sepMinMag: 0.18, sepBlend: 0.38, sepSkipWhenFiring: true,
      planetBaseBlend: 0.48, planetUrgencyScale: 0.52, planetMaxBlend: 0.94, planetMinThrust: 0.88,
      planetEmergencySuppressFire: true
    }
  };

  /**
   * Generalized Tactical Warship AI (Fighters, Bombers, Corvettes, Frigates, Destroyers & Cruisers).
   * - Tactical loops run at pure Ace (Lv 10) rationality; all Lv 1-10 humanization flows through HB.AI.SkillFilter.
   * - Operates for any team ('enemy' or allied 'player' wingmen) across multi-ship battles.
   * - Respects strict 1.5x / 0.75x Shield vs. Hull law, 4-quadrant shields, MMB Secondary Capacitor Banks,
   *   and planetary orbital flight safety.
   */
  class FighterAI {
    constructor(ship, options) {
      const opts = options || {};
      this.ship = ship;
      this.role = opts.role || 'skirmish'; // 'skirmish' | 'escort' | 'raider'
      const resolved = SkillFilter.resolveProfile(ship, opts);
      this.skillLevel = resolved.skillLevel;
      this.skill = resolved.skill;
      this.difficulty = resolved.difficulty;
      this.isNeural = false;
      this.state = 'APPROACH';
      this.orbitDir = HB.RNG.sim() < 0.5 ? 1 : -1;
      this.orbitSwapTimer = HB.RNG.simRange(3.2, 5.8);
      this.broadsideSide = HB.RNG.sim() < 0.5 ? -1 : 1;
      this.broadsideSwapTimer = HB.RNG.simRange(7.0, 12.0);
      this.flipCommitTimer = 0;
      this.shieldHoldTimer = 0;
      this.currentTarget = null;
      this.passPhase = 'STRIKE';
      this.passTimer = 0;
      this.passOffset = HB.RNG.simRange(-1.15, 1.15);
      this.jinkTimer = 0;
      this.jinkDir = this.orbitDir;
      this._steering = Steering ? Steering.createSolver(ship) : null;
      this._steeringOut = {
        desiredAngle: 0,
        maxDanger: 0,
        safetyBypass: false,
        emergencyAvoid: false,
        planetEmergency: false,
        forceBoost: false,
        obstacleUrgency: 0,
        recommendedThrust: 0
      };
      this._kiteState = Sensors.createKiteState();
      SkillFilter.initState(this);
    }

    _findSlotByPredicate(predicate) {
      return Gunnery.findSlotByPredicate(this.ship, predicate);
    }

    _isSlotReady(index, energyBuffer) {
      return Gunnery.isSlotReady(this.ship, index, energyBuffer) && SkillFilter.isSlotReady(this, index);
    }

    /** Count active Drift Mines currently owned by this ship and locate oldest mine */
    _getOwnMineStats(projectiles) {
      return Sensors.getOwnMineStats(this.ship, projectiles);
    }

    /** Compute centroid of living Freighters in an active Convoy mission */
    _getConvoyCentroid(convoy) {
      return Sensors.getConvoyCentroid(convoy);
    }

    /** True when this AI controls a friendly combat escort/wingman obeying player fleet orders */
    _isAlliedCombatShip(fleetCtx) {
      return Sensors.isAlliedCombatShip(this.ship, fleetCtx);
    }

    /** Compute a staggered protective formation anchor around the player ship (~250-330m) */
    _computeFollowFormationAnchor(player, allShips) {
      return Sensors.computeFollowFormationAnchor(this.ship, player, allShips, this.orbitDir);
    }

    /** Pick best living opposing ship from multi-ship array (role-aware & Fleet Order-aware) */
    _acquireTarget(shipsOrTarget, convoy, fleetCtx) {
      const best = Sensors.acquireTarget(this.ship, shipsOrTarget, convoy, fleetCtx, this);
      this.currentTarget = best;
      return best;
    }

    /** Smooth obstacle avoidance steering vector around asteroids & Starbase hull */
    _computeObstacleAvoidance(asteroids, starbase) {
      return Sensors.computeObstacleAvoidance(this.ship, asteroids, starbase);
    }

    /** Planetary Orbital Flight Safety (preserves W3 Planet.getGravityAccelAt contract via Sensors). */
    _computePlanetSafety(planets) {
      return Sensors.computePlanetSafety(this.ship, planets);
    }

    /** Check whether line-of-sight to target is clear of both asteroids AND planetary horizon */
    _hasClearLOS(target, asteroids, planets) {
      return Sensors.hasClearLOS(this.ship, target, asteroids, planets);
    }

    /** Gentle repulsion vector away from nearby same-team allies & neutral orbital base hulls */
    _computeAllySeparation(allShips) {
      return Sensors.computeAllySeparation(this.ship, allShips);
    }

    /** Pick best manual slot for intercepting incoming Swarm Missile or Drift Mine */
    _findBestInterceptSlot(threatDist) {
      return Gunnery.findBestInterceptSlot(this.ship, threatDist, (idx) => SkillFilter.isSlotReady(this, idx));
    }

    /** Compute ideal engagement distance from the ship's non-auto weapons & hull class */
    _getPreferredRange() {
      return Gunnery.getPreferredRange(this.ship);
    }

    /** Detect hostile armed Drift Mines obstructing the AI's flight path */
    _findMineHazard(projectiles) {
      return Sensors.findMineHazard(this.ship, projectiles);
    }

    /** Scan for incoming hostile projectiles likely to strike soon */
    _findIncomingThreat(projectiles, defendShip) {
      return Sensors.findIncomingThreat(this.ship, projectiles, defendShip);
    }

    _aimWanderOffset() {
      return SkillFilter.aimWanderOffset(this.aimNoisePhase);
    }

    _computeLeadPoint(target, projectileSpeed, applyTurretNoise, inheritFactor, weaponDef) {
      const exact = Gunnery.computeLeadPoint(this.ship, target, projectileSpeed, inheritFactor, weaponDef);
      return SkillFilter.humanizeAimPoint(
        this,
        this.ship,
        target.body.x,
        target.body.y,
        exact,
        applyTurretNoise
      );
    }

    _computeTurretAimPoint(target, weaponDef, applyNoise) {
      const exact = Gunnery.computeTurretAimPoint(this.ship, target, weaponDef);
      return SkillFilter.humanizeAimPoint(
        this,
        this.ship,
        target.body.x,
        target.body.y,
        exact,
        applyNoise
      );
    }

    _computeLeadAngle(target, projectileSpeed, inheritFactor, weaponDef) {
      const exact = Gunnery.computeLeadPoint(this.ship, target, projectileSpeed, inheritFactor, weaponDef);
      const rawAngle = Math.atan2(target.body.y - this.ship.body.y, target.body.x - this.ship.body.x);
      return SkillFilter.humanizeLeadAngle(this, this.ship, target, exact, rawAngle);
    }

    _isInstantBeamWeapon(w) {
      return Gunnery.isInstantBeamWeapon(w);
    }

    _aimAngleForWeapon(weaponDef, target, angleToTarget) {
      if (!weaponDef || weaponDef.aiNoLead) {
        return SkillFilter.humanizeLeadAngle(
          this,
          this.ship,
          target,
          { x: target.body.x, y: target.body.y, noLead: true },
          angleToTarget
        );
      }
      const inheritFactor =
        typeof weaponDef.inheritVelocityFactor === 'number' ? weaponDef.inheritVelocityFactor : 0.25;
      return this._computeLeadAngle(
        target,
        weaponDef.aiLeadSpeed || weaponDef.projectileSpeed || 750,
        inheritFactor,
        weaponDef
      );
    }

    _steerToward(desiredAngle, safetyBypass) {
      return SkillFilter.steerToward(this, desiredAngle, safetyBypass);
    }

    /** Shared escort geometry and speed-matching context for allied wingmen. */
    _computeEscortContext(fp, target, allShips, skipAnchor) {
      return Sensors.computeEscortContext(this.ship, fp, target, allShips, this.orbitDir, skipAnchor);
    }

    /** Shared speed-matched formation cruise angle and thrust calculation. */
    _applyEscortCruise(esc, intent, opts) {
      const holdDist = opts.holdDist;
      intent.desiredAngle = esc.distToAnchor > holdDist ? esc.angleToAnchor : esc.fp.body.angle;
      if (opts.fastDist !== undefined && esc.distToAnchor > opts.fastDist) {
        intent.thrust = opts.fastThrust;
      } else if (esc.distToAnchor > holdDist) {
        intent.thrust = Math.max(opts.midThrust, esc.matchCruise);
      } else {
        intent.thrust = esc.matchCruise;
      }
    }

    /** Unified allied [1] ESCORT tether across Corvette, Frigate, Capital Raider, and Fighter. */
    _applyEscortTether(fp, target, allShips, intent, cfg) {
      const s = this.ship;
      const esc = this._computeEscortContext(fp, target, allShips);
      if (cfg.mode === 'corvette') {
        this.state = 'ESCORT';
        const playerSpd = Math.hypot(fp.body.vx, fp.body.vy);
        if (esc.distToPlayer > 380 || esc.distToAnchor > 180) {
          intent.desiredAngle = esc.angleToAnchor;
          intent.thrust = esc.distToAnchor > 220 ? 1.0 : 0.6;
          if (esc.distToPlayer > 520 && s.energy > s.maxEnergy * 0.45) intent.boost = true;
        } else if (cfg.distance <= 880 || esc.distTargetToPlayer <= 950) {
          intent.desiredAngle = cfg.bowAimAngle;
          intent.thrust = esc.distToPlayer < 220 ? -0.25 : 0.28;
        } else {
          intent.desiredAngle = fp.body.angle;
          intent.thrust =
            playerSpd > 60
              ? HB.Math.clamp(playerSpd / (s.def.maxCruiseSpeed || 225), 0.35, 1.0)
              : esc.distToAnchor > 90
                ? 0.35
                : 0.1;
        }
        if (
          cfg.threat &&
          cfg.canShield &&
          cfg.threat.timeToHit < cfg.shieldWin &&
          !cfg.threat.projectile.isInterceptable()
        ) {
          const threatErr = Math.abs(HB.Math.angleDelta(s.body.angle, cfg.threat.threatAngle));
          if (threatErr <= s.def.frontArcHalfAngle * 0.92) {
            intent.shield = true;
            this.shieldHoldTimer = 0.18;
          }
        } else if (this.shieldHoldTimer > 0 && cfg.canShield) {
          intent.shield = true;
        }
        return esc;
      }

      if (cfg.mode === 'frigate') {
        this.state = 'ESCORT';
        const followClear =
          Math.max(fp.body.radius, (fp.def && fp.def.shieldRadius) || 0) + s.body.radius;
        if (esc.distToPlayer > followClear + 320 || esc.distToAnchor > 220) {
          intent.desiredAngle = esc.angleToAnchor;
          intent.thrust = esc.distToAnchor > 240 ? 0.96 : Math.max(0.48, esc.matchCruise);
          if (esc.distToPlayer > followClear + 460 && s.boostFuel > 45) intent.boost = true;
        } else if (esc.distTargetToPlayer <= 950 || cfg.distance <= 880) {
          this.state = 'DEFEND';
          intent.desiredAngle = HB.Math.normalizeAngle(
            cfg.angleToTarget - this.broadsideSide * cfg.broadsideOffset
          );
          intent.thrust =
            esc.distToPlayer < followClear + 115 ? -0.18 : Math.max(0.24, esc.matchCruise * 0.55);
        } else {
          this._applyEscortCruise(esc, intent, { holdDist: 105, midThrust: 0.4 });
        }
        return esc;
      }

      if (cfg.mode === 'raider') {
        if (esc.distTargetToPlayer > 1100) {
          this.state = 'ESCORT';
          this._applyEscortCruise(esc, intent, {
            holdDist: 95,
            fastDist: 220,
            fastThrust: 0.98,
            midThrust: 0.5
          });
          intent.boost = esc.distToPlayer > 520 && cfg.energyRatio > 0.48;
          intent.firePrimary = false;
          intent.fireSecondary = false;
          intent._escortHard = true;
        } else if (esc.distToPlayer > 780 && esc.anchor) {
          intent._escortAnchor = esc.anchor;
          intent._escortLeash = 320;
          intent._escortWeight = 1.1;
        }
        return esc;
      }

      // mode === 'fighter'
      const playerUnderThreat = esc.distTargetToPlayer <= 950;
      if (!playerUnderThreat) {
        this.state = 'ESCORT';
        this._applyEscortCruise(esc, intent, {
          holdDist: 95,
          fastDist: 220,
          fastThrust: 0.98,
          midThrust: 0.5
        });
        intent.boost = esc.distToPlayer > 500 && s.energy > s.maxEnergy * 0.48;
        if (cfg.distance > 650 || Math.abs(HB.Math.angleDelta(s.body.angle, cfg.angleToTarget)) > 0.34) {
          intent.firePrimary = false;
          intent.fireSecondary = false;
        }
        intent._escortHard = true;
      } else if (esc.distToPlayer > 460) {
        this.state = 'ESCORT';
        intent.desiredAngle = esc.angleToAnchor;
        intent.thrust = 0.98;
        intent.boost = esc.distToPlayer > 560 && s.energy > s.maxEnergy * 0.5;
        if (cfg.distance > 620 || Math.abs(HB.Math.angleDelta(s.body.angle, cfg.angleToTarget)) > 0.35) {
          intent.firePrimary = false;
          intent.fireSecondary = false;
        }
        intent._escortHard = true;
      } else {
        this.state = 'DEFEND';
        if (esc.distToPlayer > 360 && esc.anchor) {
          intent._escortAnchor = esc.anchor;
          intent._escortLeash = 120;
          intent._escortWeight = HB.Math.clamp((esc.distToPlayer - 360) / 110, 0.35, 1.35);
          intent.thrust = Math.max(intent.thrust, 0.55);
        }
      }
      return esc;
    }

    /**
     * Resolve 16-Vector Context Steering: composes tactical interest (or precomposed solver maps)
     * with escort tether spring and obstacle/mine/separation/planet danger masks in one atomic pass.
     */
    _applySteeringModifiers(intent, ctx, tuning) {
      const s = this.ship;
      const solver = this._steering;
      if (!ctx.precomposed || intent._escortHard) {
        solver.reset();
        solver.addSeek(intent.desiredAngle, 1.35, 1.5);
      }
      if (intent._escortAnchor && !intent._escortHard) {
        solver.addEscortTether(
          s,
          intent._escortAnchor.x,
          intent._escortAnchor.y,
          intent._escortLeash || 0,
          intent._escortWeight || 1.0
        );
      }

      const skipWeakSep = Boolean(
        tuning && tuning.sepSkipWhenFiring && (intent.firePrimary || intent.fireSecondary)
      );
      solver.addObstacleDanger(s, ctx.asteroids, ctx.starbase);
      solver.addSeparationDanger(s, ctx.allShips, skipWeakSep);
      if (this._hasActiveMines !== false) {
        solver.addMineDanger(s, ctx.projectiles);
      }
      solver.addPlanetDanger(s, ctx.planetSafe);

      const out = this._steeringOut;
      out.thrust = intent.thrust;
      solver.resolve(s, out);

      intent.desiredAngle = out.desiredAngle;
      if (out.safetyBypass) {
        intent.safetyBypass = true;
      }
      if (out.obstacleUrgency > 0.14) {
        intent.thrust = Math.max(intent.thrust, tuning.avoidMinThrust);
      }
      if (tuning.avoidSuppressFireMag > 0 && out.obstacleUrgency >= 0.78) {
        intent.firePrimary = false;
        intent.fireSecondary = false;
      }

      const planetSafe = ctx.planetSafe;
      if (planetSafe && planetSafe.active) {
        intent.thrust = Math.max(intent.thrust, planetSafe.emergency ? 1.0 : tuning.planetMinThrust);
        if (planetSafe.forceBoost) intent.boost = true;
        if (planetSafe.emergency) {
          this.state = 'ORBIT CLIMB';
          if (tuning.planetEmergencySuppressFire) {
            intent.firePrimary = false;
            intent.fireSecondary = false;
          }
        }
      }
    }

    /** Context Steering helper for patrol, search, and no-target transit headings. */
    _resolveNavSteering(baseAngle, asteroids, starbase, planetSafe) {
      const s = this.ship;
      const solver = this._steering;
      solver.reset();
      solver.addSeek(baseAngle, 1.35, 1.5);
      solver.addObstacleDanger(s, asteroids, starbase);
      solver.addPlanetDanger(s, planetSafe);
      const out = this._steeringOut;
      out.thrust = 0.5;
      return solver.resolve(s, out);
    }

    /** Commit Layer 2 intent to ship.controls via Layer 3 monotonic SkillFilter. */
    _commitControls(intent, opts) {
      SkillFilter.commitControls(this, intent, opts);
    }

    _shouldDropMine(mineSlotIdx, distance, target, projectiles) {
      return Gunnery.shouldDropMine(this.ship, mineSlotIdx, distance, target, projectiles, (idx) =>
        SkillFilter.isSlotReady(this, idx)
      );
    }

    _pickBestSlot(distance, targetExposedArc, target, projectiles) {
      return Gunnery.pickBestSlot(this.ship, distance, targetExposedArc, target, projectiles);
    }

    /** Cruise a smooth unalerted patrol pattern until picking up the player on radar */
    _updatePatrolLoop(dt, asteroids, convoy, planets) {
      const s = this.ship;
      if (!this.patrolAnchor) {
        this.patrolAnchor = { x: s.body.x, y: s.body.y };
        this.patrolPhase = HB.RNG.sim() * HB.Math.TWO_PI;
      }
      this.patrolPhase += dt * (s.def.shipClass === 'Fighter' ? 0.42 : 0.24) * this.orbitDir;
      const convoyCenter = this.role === 'escort' ? this._getConvoyCentroid(convoy) : null;
      const cx = convoyCenter ? convoyCenter.x : this.patrolAnchor.x;
      const cy = convoyCenter ? convoyCenter.y : this.patrolAnchor.y;
      const patrolRad = convoyCenter ? 340 : 480;
      const wpX = cx + Math.cos(this.patrolPhase) * patrolRad;
      const wpY = cy + Math.sin(this.patrolPhase) * patrolRad;
      const baseAngle = Math.atan2(wpY - s.body.y, wpX - s.body.x);
      let thrust = 0.42;

      const starbase = convoy ? convoy.starbase : null;
      const planetSafe = this._computePlanetSafety(planets);
      const nav = this._resolveNavSteering(baseAngle, asteroids, starbase, planetSafe);
      if (nav.obstacleUrgency > 0.14) thrust = Math.max(thrust, 0.65);
      if (planetSafe.active) thrust = Math.max(thrust, 0.88);

      this.state = 'PATROL';
      s.controls.turn = this._steerToward(nav.desiredAngle, Boolean(planetSafe.active || nav.safetyBypass));
      s.controls.thrust = thrust;
      s.controls.boost = Boolean(planetSafe.forceBoost);
      s.controls.shield = false;
      s.controls.firePrimary = false;
      s.controls.fireSecondary = false;
    }

    update(dt, shipsOrTarget, projectiles, asteroids, convoy, planets, fleetCtx) {
      const s = this.ship;
      this._hasActiveMines = !fleetCtx || fleetCtx.hasActiveMines !== false;
      const target = this._acquireTarget(shipsOrTarget, convoy, fleetCtx);
      const starbase = convoy ? convoy.starbase : null;

      if (!s.alive) {
        s.controls.thrust = 0;
        s.controls.turn = 0;
        s.controls.boost = false;
        s.controls.shield = false;
        s.controls.firePrimary = false;
        s.controls.fireSecondary = false;
        return;
      }

      if (fleetCtx && fleetCtx.enemyAlerted === false && s.team === 'enemy') {
        this._updatePatrolLoop(dt, asteroids, convoy, planets);
        return;
      }

      const planetSafe = this._computePlanetSafety(planets);
      const isAlliedFollow =
        this._isAlliedCombatShip(fleetCtx) &&
        (fleetCtx.fleetOrder === 'escort' || fleetCtx.fleetOrder === 'follow');

      // If no living hostiles yet (e.g., between Convoy waves), hold Escort formation or escort Convoy!
      if (!target || !target.alive) {
        if (isAlliedFollow && fleetCtx.player) {
          this.state = 'ESCORT';
          const esc = this._computeEscortContext(fleetCtx.player, null, shipsOrTarget);
          const followIntent = { desiredAngle: 0, thrust: 0 };
          this._applyEscortCruise(esc, followIntent, {
            holdDist: 90,
            fastDist: 210,
            fastThrust: 0.96,
            midThrust: 0.48
          });
          const nav = this._resolveNavSteering(followIntent.desiredAngle, asteroids, starbase, planetSafe);
          let followThrust = followIntent.thrust;
          if (planetSafe.active) followThrust = Math.max(followThrust, 0.9);
          s.controls.turn = this._steerToward(nav.desiredAngle, Boolean(planetSafe.active || nav.safetyBypass));
          s.controls.thrust = followThrust;
          s.controls.boost = Boolean(
            planetSafe.forceBoost || (esc.distToPlayer > 520 && s.energy > s.maxEnergy * 0.5)
          );
          s.controls.shield = false;
          s.controls.firePrimary = false;
          s.controls.fireSecondary = false;
          return;
        }
        const convoyCenter = this.role === 'escort' ? this._getConvoyCentroid(convoy) : null;
        if (convoyCenter) {
          this.state = 'ESCORT';
          const distToConvoy = HB.Math.dist(s.body.x, s.body.y, convoyCenter.x, convoyCenter.y);
          let baseAngle = Math.atan2(convoyCenter.y - s.body.y, convoyCenter.x - s.body.x);
          if (distToConvoy < 230) {
            baseAngle = HB.Math.normalizeAngle(baseAngle + this.orbitDir * 1.15);
          }
          const nav = this._resolveNavSteering(baseAngle, asteroids, starbase, planetSafe);
          let escortThrust = distToConvoy > 260 ? 0.8 : 0.35;
          if (planetSafe.active) escortThrust = Math.max(escortThrust, 0.9);
          s.controls.turn = this._steerToward(nav.desiredAngle, Boolean(planetSafe.active || nav.safetyBypass));
          s.controls.thrust = escortThrust;
          s.controls.boost = Boolean(planetSafe.forceBoost);
          s.controls.shield = false;
          s.controls.firePrimary = false;
          s.controls.fireSecondary = false;
          return;
        }
        // Neutral Aravel Union patrol boats smoothly orbit their home Defense Platform until provoked
        if (s.team === 'union') {
          this.state = 'PATROL';
          const plat =
            fleetCtx && fleetCtx.unionPlatform && fleetCtx.unionPlatform.alive
              ? fleetCtx.unionPlatform
              : null;
          const px = plat ? plat.body.x : 0;
          const py = plat ? plat.body.y : 0;
          const orbitR =
            s.def.shipClass === 'Cruiser'
              ? 460
              : s.def.shipClass === 'Frigate'
                ? 360
                : s.def.shipClass === 'Corvette'
                  ? 320
                  : 280;
          const dx = s.body.x - px;
          const dy = s.body.y - py;
          const dist = Math.hypot(dx, dy) || 1;
          const radialAng = Math.atan2(dy, dx);
          const tangentAng = radialAng + this.orbitDir * (Math.PI * 0.5);
          const radialCorrection = HB.Math.clamp((orbitR - dist) / 220, -0.55, 0.55);
          const baseAngle = HB.Math.normalizeAngle(tangentAng - this.orbitDir * radialCorrection);
          const nav = this._resolveNavSteering(baseAngle, asteroids, starbase, planetSafe);
          s.controls.turn = this._steerToward(nav.desiredAngle, Boolean(planetSafe.active || nav.safetyBypass));
          s.controls.thrust = dist > orbitR + 220 ? 0.78 : 0.42;
          s.controls.boost = Boolean(planetSafe.forceBoost);
          s.controls.shield = false;
          s.controls.firePrimary = false;
          s.controls.fireSecondary = false;
          return;
        }
        // Sensor Search / Investigate: sweep toward last-known contact or sector intel point instead of sitting dead still
        const searchPt =
          this._lastKnownTargetPos && this._lastKnownTargetPos.age < 18
            ? this._lastKnownTargetPos
            : s.team === 'player' && fleetCtx && fleetCtx.missionNavPoint
              ? fleetCtx.missionNavPoint
              : s.team === 'enemy'
                ? { x: 0, y: 0 }
                : null;
        if (this._lastKnownTargetPos) {
          this._lastKnownTargetPos.age += dt;
          if (this._lastKnownTargetPos.age >= 18) this._lastKnownTargetPos = null;
        }
        if (searchPt) {
          const sdx = searchPt.x - s.body.x;
          const sdy = searchPt.y - s.body.y;
          const sdist = Math.hypot(sdx, sdy);
          if (sdist > 340) {
            this.state = 'SEARCH';
            const nav = this._resolveNavSteering(Math.atan2(sdy, sdx), asteroids, starbase, planetSafe);
            s.controls.turn = this._steerToward(nav.desiredAngle, Boolean(planetSafe.active || nav.safetyBypass));
            s.controls.thrust = planetSafe.active ? 1.0 : 0.78;
            s.controls.boost = Boolean(planetSafe.forceBoost);
            s.controls.shield = false;
            s.controls.firePrimary = false;
            s.controls.fireSecondary = false;
            return;
          }
          if (this._lastKnownTargetPos === searchPt) this._lastKnownTargetPos = null;
        }
        if (planetSafe.active) {
          s.controls.turn = this._steerToward(planetSafe.climbAngle, true);
          s.controls.thrust = 1.0;
          s.controls.boost = Boolean(planetSafe.forceBoost);
        } else {
          this._updatePatrolLoop(dt, asteroids, convoy, planets);
          return;
        }
        s.controls.shield = false;
        s.controls.firePrimary = false;
        s.controls.fireSecondary = false;
        return;
      }

      // Refresh last-known hostile position while actively detected on scanners
      this._lastKnownTargetPos = { x: target.body.x, y: target.body.y, age: 0 };

      SkillFilter.tick(this, dt);
      this.orbitSwapTimer -= dt;
      if (this.orbitSwapTimer <= 0 && SkillFilter.canDecide(this)) {
        this.orbitDir *= -1;
        this.orbitSwapTimer = HB.RNG.simRange(3.4, 6.2);
      }

      if (this.shieldHoldTimer > 0) {
        this.shieldHoldTimer = Math.max(0, this.shieldHoldTimer - dt);
      }

      // Dedicated multi-mount capital warship controllers for Cruisers, Frigates, Destroyers & Corvettes
      if (s.def.shipClass === 'Cruiser' || s.def.shipClass === 'Frigate') {
        this._updateFrigate(dt, target, shipsOrTarget, projectiles, asteroids, convoy, planets, fleetCtx);
        return;
      }
      if (s.def.shipClass === 'Corvette' || s.def.shipClass === 'Destroyer') {
        this._updateCorvette(dt, target, shipsOrTarget, projectiles, asteroids, convoy, planets, fleetCtx);
        return;
      }

      // Rational 3-phase slashing attack-run AI for Fighters & Strike Bombers against Warships/Bastions
      const targetIsCapital =
        target.def &&
        (target.def.shipClass === 'Cruiser' ||
          target.def.shipClass === 'Destroyer' ||
          target.def.shipClass === 'Frigate' ||
          target.def.shipClass === 'Corvette' ||
          target.isSiegeBastion);
      if (
        (s.def.shipClass === 'Fighter' || s.def.shipClass === 'Bomber') &&
        targetIsCapital &&
        !s.weaponCharge
      ) {
        this._updateCapitalRaider(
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
        );
        return;
      }

      // --- Agile Fighter AI (enemy OR allied wingman / escort / raider) ---
      const dx = target.body.x - s.body.x;
      const dy = target.body.y - s.body.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const angleToTarget = Math.atan2(dy, dx);
      const targetExposedArc = target.classifyHitArc(s.body.x, s.body.y);
      const targetClassPad =
        target.def.shipClass === 'Cruiser'
          ? 215
          : target.def.shipClass === 'Frigate'
            ? 145
            : target.def.shipClass === 'Corvette'
              ? 65
              : 0;
      const preferredRange = this._getPreferredRange() + targetClassPad;
      const kite = Sensors.updateKiteTelemetry(this._kiteState, dt, s, target, preferredRange);
      const clearLOS = this._hasClearLOS(target, asteroids, planets);
      const shieldWin = 0.29;
      const boostThresh = 0.50;

      if (s.weaponCharge && !planetSafe.emergency) {
        this.state = 'RAIL LOCK';
        const chargeDef = s.weaponCharge.weaponDef;
        const leadAngle = this._computeLeadAngle(
          target,
          chargeDef.projectileSpeed,
          chargeDef.inheritVelocityFactor
        );
        s.controls.turn = this._steerToward(leadAngle);
        s.controls.thrust = 0.2;
        s.controls.boost = false;
        s.controls.shield = false;
        s.controls.firePrimary = false;
        s.controls.fireSecondary = false;
        return;
      }

      const defendPlayer = isAlliedFollow && fleetCtx && fleetCtx.player ? fleetCtx.player : null;
      const threat = this._findIncomingThreat(projectiles, defendPlayer);
      const mineHazard = this._findMineHazard(projectiles);
      const hasShield = s.def.hasShield !== false;
      const canShield = hasShield && s.energy > s.maxEnergy * 0.26;
      const mineSlotIdx = this._findSlotByPredicate((sl) => sl.weaponId === 'drift_mine');
      const hasMineKiter = mineSlotIdx >= 0;

      const targetAimedAtUs =
        Math.abs(
          HB.Math.angleDelta(
            target.body.angle,
            Math.atan2(s.body.y - target.body.y, s.body.x - target.body.x)
          )
        ) < 0.34;
      const targetChargingRail = Boolean(target.weaponCharge && targetAimedAtUs);
      const targetBeamingUs = Boolean(
        target.isFiringBeam && target.isFiringBeam() && distance < 470 && targetAimedAtUs
      );

      const solver = this._steering;
      solver.reset();
      let precomposed = false;

      let desiredAngle = angleToTarget;
      let thrust = 0;
      let boost = false;
      let shield = false;
      let firePrimary = false;
      let fireSecondary = false;

      const triggerSlot = (idx) => {
        const sl = s.weapons[idx];
        if (!sl) return;
        if (sl.controlGroup === 'secondary') fireSecondary = true;
        else firePrimary = true;
      };

      const isAgileInterceptor = s.def.shipClass === 'Fighter';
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
        isAgileInterceptor &&
        threat &&
        threat.projectile.isInterceptable() &&
        threatIsHomingOrHeavy &&
        (threatClosingOnUs || Boolean(defendPlayer)) &&
        threat.distance <= (defendPlayer ? 345 : 270)
          ? this._findBestInterceptSlot(threat.distance)
          : -1;
      const mineClearSlotIdx =
        isAgileInterceptor && mineHazard
          ? this._findBestInterceptSlot(mineHazard.distance)
          : -1;

      if (
        threat &&
        threat.projectile.isInterceptable() &&
        threat.distance > 65 &&
        interceptSlotIdx >= 0
      ) {
        const iDef = s.weapons[interceptSlotIdx].def;
        this.state = 'INTERCEPT';
        desiredAngle = threat.threatAngle;
        const aimErr = Math.abs(HB.Math.angleDelta(s.body.angle, threat.threatAngle));
        thrust = 0.3;
        const interceptTol =
          iDef.fireMode === 'cone'
            ? 0.64
            : iDef.fireMode === 'arc'
              ? 0.48
              : iDef.id === 'shrapnel_cannon'
                ? 0.28
                : iDef.fireMode === 'beam'
                  ? 0.16
                  : 0.24;
        if (aimErr <= interceptTol) {
          triggerSlot(interceptSlotIdx);
        }
      } else if (mineHazard && mineClearSlotIdx >= 0) {
        const mDef = s.weapons[mineClearSlotIdx].def;
        this.state = 'MINE CLEAR';
        desiredAngle = mineHazard.threatAngle;
        const aimErr = Math.abs(HB.Math.angleDelta(s.body.angle, mineHazard.threatAngle));
        thrust = mineHazard.distance < 110 ? -0.5 : 0.15;
        const clearTol =
          mDef.fireMode === 'cone'
            ? 0.64
            : mDef.fireMode === 'arc'
              ? 0.48
              : mDef.id === 'shrapnel_cannon'
                ? 0.28
                : 0.2;
        if (aimErr <= clearTol) {
          triggerSlot(mineClearSlotIdx);
        }
      } else if (mineHazard && mineHazard.distance < 120) {
        this.state = 'EVADE MINE';
        desiredAngle = HB.Math.normalizeAngle(mineHazard.threatAngle + Math.PI);
        thrust = 1.0;
        if (s.energy > s.maxEnergy * boostThresh) boost = true;
      } else if (targetChargingRail && canShield) {
        this.state = 'DEFEND';
        desiredAngle = angleToTarget;
        if (Math.abs(HB.Math.angleDelta(s.body.angle, angleToTarget)) <= s.def.frontArcHalfAngle * 0.9) {
          shield = true;
          this.shieldHoldTimer = 0.22;
        }
        thrust = 0.5;
      } else if (targetChargingRail && !hasShield) {
        // Shield-free Fighter jukes hard perpendicular instead of nose-tanking Railguns/Lances
        this.state = 'EVADE';
        desiredAngle = HB.Math.normalizeAngle(angleToTarget + this.orbitDir * (Math.PI * 0.52));
        thrust = 1.0;
        if (s.energy > s.maxEnergy * boostThresh) boost = true;
      } else if (
        targetBeamingUs &&
        s.energy > s.maxEnergy * 0.35 &&
        (!hasShield || Math.abs(HB.Math.angleDelta(s.body.angle, angleToTarget)) > 0.7)
      ) {
        this.state = 'EVADE';
        desiredAngle = angleToTarget + this.orbitDir * 1.15;
        thrust = 1.0;
        if (s.energy > s.maxEnergy * boostThresh) boost = true;
      } else if (
        threat &&
        ((threat.projectile.weapon.category === 'orb' || threat.projectile.weapon.category === 'vortex') ||
          (isAgileInterceptor &&
            threat.projectile.weapon.aiEvadeThreat &&
            !(threat.projectile.weapon.homingTurnRate > 0) &&
            threatClosingOnUs)) &&
        s.energy > s.maxEnergy * 0.24 &&
        threat.distance > 65 &&
        threat.timeToHit < 0.72
      ) {
        const isOrbOrVortex =
          threat.projectile.weapon.category === 'orb' || threat.projectile.weapon.category === 'vortex';
        this.state = 'EVADE ORB';
        desiredAngle = HB.Math.normalizeAngle(
          threat.threatAngle + this.orbitDir * (isOrbOrVortex ? Math.PI * 0.54 : 0.88)
        );
        thrust = 1.0;
        if (threat.distance < 340 && s.energy > s.maxEnergy * 0.26) boost = true;
      } else if (hasShield && threat && canShield && threat.timeToHit < shieldWin + 0.12) {
        this.state = 'DEFEND';
        desiredAngle = threat.threatAngle;
        const angleErr = Math.abs(HB.Math.angleDelta(s.body.angle, threat.threatAngle));
        if (angleErr <= s.def.frontArcHalfAngle * 0.92 && threat.timeToHit < shieldWin) {
          shield = true;
          this.shieldHoldTimer = 0.16;
        }
        thrust = 0.45;
      } else if (hasShield && this.shieldHoldTimer > 0 && canShield) {
        this.state = 'DEFEND';
        shield = true;
        desiredAngle = angleToTarget;
        thrust = 0.35;
      } else {
        const needsWeaponEnergy =
          Array.isArray(s.weapons) &&
          s.weapons.some((sl) => sl && sl.def && !sl.def.zeroEnergy && (sl.def.energyCost || 0) > 0);
        if (needsWeaponEnergy && s.energy < Math.max(12, s.maxEnergy * 0.16) && !s.isFiringBeam()) {
          this.state = 'RECHARGE';
        } else if (this.state === 'RECHARGE' && (!needsWeaponEnergy || s.energy > s.maxEnergy * 0.46)) {
          this.state = 'FLANK';
        } else if (distance > preferredRange + 175) {
          this.state = 'APPROACH';
        } else if (this.state !== 'RECHARGE') {
          this.state = 'FLANK';
        }

        if (!s.weapons || s.weapons.length === 0) {
          this.state = 'EVADE';
          desiredAngle = HB.Math.normalizeAngle(angleToTarget + Math.PI + this.orbitDir * 0.45);
          thrust = 0.42;
          s.controls.turn = this._steerToward(desiredAngle);
          s.controls.thrust = thrust;
          s.controls.boost = false;
          s.controls.shield = false;
          s.controls.firePrimary = false;
          s.controls.fireSecondary = false;
          return;
        }
        const chosenSlotIdx = this._pickBestSlot(distance, targetExposedArc, target, projectiles);
        const chosenSlot = s.weapons[chosenSlotIdx] || s.weapons[0];
        if (!chosenSlot || !chosenSlot.def) return;
        const activeWeapon = chosenSlot.def;
        const aimAngle = this._aimAngleForWeapon(activeWeapon, target, angleToTarget);

        const canFireThroughLOS =
          clearLOS ||
          (!activeWeapon.isMine &&
            activeWeapon.fireMode !== 'beam' &&
            activeWeapon.fireMode !== 'tether' &&
            activeWeapon.energyCost < 14);

        const invD = distance > 1 ? 1 / distance : 0;
        const rX = dx * invD;
        const rY = dy * invD;
        const rvx = s.body.vx - (target.body.vx || 0);
        const rvy = s.body.vy - (target.body.vy || 0);
        const radSpd = rvx * rX + rvy * rY; // + closing, - separating
        const cruiseSpd = s.def.maxCruiseSpeed || 350;
        const targetIsBomber = Boolean(target.def && target.def.shipClass === 'Bomber');
        const kitingTarget = Boolean(kite && (kite.isBackpedaling || kite.isKiting));
        const eRatio = s.energy / Math.max(1, s.maxEnergy);

        if (this.state === 'RECHARGE') {
          desiredAngle = angleToTarget;
          if (distance < 300) thrust = -0.6;
          else if (distance > 620) thrust = 0.5;
          else thrust = 0.25;
        } else if (this.state === 'APPROACH') {
          if (kitingTarget) {
            this.state = 'PURSUIT';
            solver.addAntiKitePursuit(
              s,
              {
                target,
                isBackpedaling: kite.isBackpedaling,
                isKiting: kite.isKiting,
                orbitDir: this.orbitDir,
                obliqueOffset: this.orbitDir * (kite.isBackpedaling ? 0.40 : 0.14)
              },
              preferredRange,
              1.6
            );
            precomposed = true;
          } else {
            // Overspeed-safe Newtonian intercept
            const oblique = this.orbitDir * (targetIsBomber ? 0.34 : 0.10);
            solver.addIntercept(s, target, oblique, cruiseSpd * 0.98, 1.6, 1.25);
            precomposed = true;
          }
          thrust = 1.0;
          if (distance > preferredRange + 60 && eRatio > (kitingTarget ? 0.26 : 0.42)) {
            boost = true;
          }

          const ownRangeOrigin =
            HB.Data && typeof HB.Data.getShipRangeOriginRadius === 'function'
              ? HB.Data.getShipRangeOriginRadius(s)
              : (s.def && s.def.shieldRadius) || (s.body && s.body.radius) || 0;
          const effActiveRange = ownRangeOrigin + (activeWeapon.range || 680);

          if (
            canFireThroughLOS &&
            !activeWeapon.isMine &&
            !(kite && kite.isBackpedaling && distance > 340) &&
            distance <= effActiveRange * (activeWeapon.aiApproachPoke ? 0.84 : 0.88) &&
            this._isSlotReady(chosenSlotIdx, activeWeapon.aiApproachPoke ? 18 : 14) &&
            !(targetIsBomber && targetAimedAtUs && distance < 720 && !activeWeapon.aiApproachPoke)
          ) {
            solver.reset();
            solver.addSeek(aimAngle, 2.0, 2.0);
            precomposed = true;
            const aimErr = Math.abs(HB.Math.angleDelta(s.body.angle, aimAngle));
            const tol =
              activeWeapon.id === 'interceptor_missiles'
                ? 0.38
                : activeWeapon.aiAimTolerance || 0.20;
            if (aimErr <= tol) {
              triggerSlot(chosenSlotIdx);
            }
          }
        } else {
          const closeDist = Math.max(145, preferredRange * 0.62);
          const farDist = preferredRange + 80;
          const ownRangeOrigin =
            HB.Data && typeof HB.Data.getShipRangeOriginRadius === 'function'
              ? HB.Data.getShipRangeOriginRadius(s)
              : (s.def && s.def.shieldRadius) || (s.body && s.body.radius) || 0;
          const effActiveRange = ownRangeOrigin + (activeWeapon.range || 680);

          const maxFireDist =
            activeWeapon.fireMode === 'beam'
              ? effActiveRange - 15
              : activeWeapon.fireMode === 'arc'
                ? effActiveRange - 10
                : activeWeapon.fireMode === 'cone'
                  ? effActiveRange - 12
                  : activeWeapon.id === 'shrapnel_cannon'
                    ? effActiveRange - 15
                    : activeWeapon.isMine
                      ? 450
                      : effActiveRange * 0.88;

          const readyToAim = Gunnery.isSlotReady(
            s,
            chosenSlotIdx,
            activeWeapon.fireMode === 'beam' ? 12 : 14
          );
          const burstActive = Boolean(s.burstQueue && s.burstQueue.length > 0);
          const backpedalingTarget = Boolean(kite && kite.isBackpedaling);

          // Check if ANY manual non-mine weapon slot is ready to fire right now, and whether a rapid gun is recycling
          let anyDirectReady = false;
          let rapidSlotIdx = -1;
          for (let ri = 0; ri < s.weapons.length; ri++) {
            const rsl = s.weapons[ri];
            if (!rsl || rsl.offline || rsl.controlGroup === 'auto' || rsl.controlGroup === 'secondary_bank') continue;
            const rw = rsl.def;
            if (!rw || rw.isMine) continue;
            const rMax = ownRangeOrigin + (rw.range || 680) * 0.88 + target.body.radius;
            if (distance <= rMax && this._isSlotReady(ri, rw.fireMode === 'beam' ? 12 : 14)) {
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
          const trackAimAngle =
            !readyToAim && rapidSlotIdx >= 0 && rapidSlotIdx !== chosenSlotIdx
              ? this._aimAngleForWeapon(s.weapons[rapidSlotIdx].def, target, angleToTarget)
              : aimAngle;

          // Drift Mine kiter pulls obliquely away when enemy closes inside 385m,
          // laying mines across the pursuer's chase vector instead of nose-charging!
          if (hasMineKiter && distance < 385 && (activeWeapon.isMine || this._shouldDropMine(mineSlotIdx, distance, target, projectiles))) {
            this.state = 'KITE';
            desiredAngle = HB.Math.normalizeAngle(angleToTarget + Math.PI + this.orbitDir * 0.45);
            thrust = 1.0;
            if (distance < 250 && s.energy > s.maxEnergy * boostThresh) boost = true;
            if (this._shouldDropMine(mineSlotIdx, distance, target, projectiles)) {
              triggerSlot(mineSlotIdx);
            }
          } else if (activeWeapon.isMine) {
            if (distance < 460) {
              desiredAngle = HB.Math.normalizeAngle(angleToTarget + Math.PI + this.orbitDir * 0.65);
            } else {
              solver.addOrbit(s, target, preferredRange, this.orbitDir, 1.35);
              precomposed = true;
            }
            thrust = 0.92;
            if (this._shouldDropMine(chosenSlotIdx, distance, target, projectiles)) {
              triggerSlot(chosenSlotIdx);
            }
          } else if (activeWeapon.fireMode === 'beam' && chosenSlot.beamActive && canFireThroughLOS && distance <= maxFireDist + target.body.radius) {
            // Smooth beam commitment: hold nose locked steadily while Channeled Laser is burning
            this.state = 'BEAM LOCK';
            desiredAngle = angleToTarget;
            thrust = distance < 230 ? -0.45 : distance > 395 ? 0.85 : 0.2;
          } else if (kitingTarget && !readyToAim && (!rapidTracking || distance > preferredRange * 1.15)) {
            // Against a kiter when not rapid-firing (e.g. Shrapnel cooldown or outside range):
            // hard oblique Newtonian pursuit + boost to close fast!
            this.state = 'PURSUIT';
            solver.addAntiKitePursuit(
              s,
              {
                target,
                isBackpedaling: kite.isBackpedaling,
                isKiting: kite.isKiting,
                orbitDir: this.orbitDir,
                obliqueOffset: this.orbitDir * (kite.isBackpedaling ? 0.36 : 0.14)
              },
              preferredRange,
              1.6
            );
            precomposed = true;
            thrust = 1.0;
            if (eRatio > 0.26) {
              boost = true;
            }
          } else if ((anyDirectReady || readyToAim || rapidTracking) && canFireThroughLOS && (burstActive || distance <= maxFireDist + target.body.radius || rapidSlotIdx >= 0)) {
            // Maintain crisp gun lead alignment through bursts & rapid Autocannon cycles
            solver.addSeek(trackAimAngle, 2.4, 2.0);
            precomposed = true;
            if (kitingTarget) {
              this.state = 'PURSUIT';
              thrust = 1.0;
              if (
                distance > preferredRange * 0.55 &&
                eRatio > 0.24 &&
                Math.abs(HB.Math.angleDelta(s.body.angle, trackAimAngle)) < 0.65
              ) {
                boost = true;
              }
            } else if (radSpd < -25 && distance > closeDist * 0.85) {
              thrust = 1.0;
              if (distance > preferredRange * 0.88 && eRatio > 0.42 && Math.abs(HB.Math.angleDelta(s.body.angle, trackAimAngle)) < 0.65) {
                boost = true;
              }
            } else if (distance < closeDist * 0.72) {
              // Inside close brawl range: sweep laterally instead of parking in front of FaceTankRam!
              solver.addOrbit(s, target, closeDist, this.orbitDir, 0.45);
              thrust = 0.85;
            } else if (distance > preferredRange * 0.92) {
              thrust = 0.95;
              if (radSpd < 40 && eRatio > 0.44 && Math.abs(HB.Math.angleDelta(s.body.angle, trackAimAngle)) < 0.65) {
                boost = true;
              }
            } else {
              thrust = 0.62;
            }
          } else if (distance > farDist) {
            // Overspeed-safe Newtonian intercept
            const oblique = this.orbitDir * (targetIsBomber ? 0.34 : 0.10);
            solver.addIntercept(s, target, oblique, cruiseSpd * 0.98, 1.6, 1.25);
            precomposed = true;
            thrust = 1.0;
            if (eRatio > 0.42) {
              boost = true;
            }
          } else {
            solver.addOrbit(s, target, preferredRange * 0.84, this.orbitDir, 1.45);
            precomposed = true;
            thrust = 0.95;
            if (
              targetExposedArc === 'FRONT' &&
              distance > 200 &&
              distance < 560 &&
              s.energy > s.maxEnergy * boostThresh &&
              Math.abs(HB.Math.angleDelta(s.body.angle, angleToTarget)) < 0.72
            ) {
              boost = true;
            }
          }

          // Anti-kiter boost push when target pulls away beyond preferred range
          if ((kitingTarget || radSpd < -25) && distance > preferredRange * 0.72 && distance > 170) {
            if (eRatio > 0.24) {
              thrust = 1.0;
              if (Math.abs(HB.Math.angleDelta(s.body.angle, angleToTarget)) < 0.72) {
                boost = true;
              }
            }
          }

          if (canFireThroughLOS) {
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
              if (!this._isSlotReady(si, sw.fireMode === 'beam' ? 12 : 14)) continue;

              const slAim = si === chosenSlotIdx ? aimAngle : this._aimAngleForWeapon(sw, target, angleToTarget);
              const slErr = Math.abs(HB.Math.angleDelta(s.body.angle, slAim));
              const slBaseTol = sw.aiAimTolerance || 0.2;
              const slPrecision = Boolean(
                sw.fireMode === 'projectile' && !(sw.homingTurnRate > 0) && sw.id !== 'shrapnel_cannon'
              );
              const slAngTol = Math.max(
                0.125,
                Math.atan2((target.body.radius || 22) + 18, Math.max(80, distance)) * 1.4
              );
              const slTol = slPrecision ? Math.min(slBaseTol, slAngTol) : slBaseTol;
              if (slErr <= slTol) {
                triggerSlot(si);
              }
            }
          }
        }
      }

      const steerIntent = {
        desiredAngle,
        thrust,
        boost,
        shield: hasShield ? shield : false,
        firePrimary,
        fireSecondary
      };

      // [1] ESCORT order tether for Allied Fighters:
      // - During approach (no hostile within 950m of player), hold crisp speed-matched formation around the player.
      // - When a hostile closes within 950m of the player, actively intercept & defend them while staying within 460m!
      if (isAlliedFollow && fleetCtx && fleetCtx.player && this.state !== 'INTERCEPT') {
        this._applyEscortTether(fleetCtx.player, target, shipsOrTarget, steerIntent, {
          mode: 'fighter',
          angleToTarget,
          distance
        });
      }

      this._applySteeringModifiers(
        steerIntent,
        { asteroids, starbase, allShips: shipsOrTarget, projectiles, planetSafe, precomposed },
        STEERING_TUNING.fighter
      );
      if (steerIntent.boost && Math.abs(HB.Math.angleDelta(s.body.angle, steerIntent.desiredAngle)) > 0.78 && !planetSafe.forceBoost) {
        steerIntent.boost = false;
      }

      if (
        mineSlotIdx >= 0 &&
        this.state !== 'RECHARGE' &&
        !planetSafe.emergency &&
        s.energy > 34 &&
        this._shouldDropMine(mineSlotIdx, distance, target, projectiles)
      ) {
        triggerSlot(mineSlotIdx);
      }

      this._commitControls(steerIntent, {
        useThrottleScale: true,
        planetSafe,
        shield: hasShield ? steerIntent.shield : false,
        target,
        distance,
        allShips: shipsOrTarget,
        projectiles,
        clearLOS
      });
    }
  }

  /**
   * Dedicated Convoy Freighter Navigation AI:
   * - Follows gently curving convoy route waypoints steadily (~50-52 u/s).
   * - Maintains staggered formation lateral offset until approaching the Starbase dock.
   * - Steers cleanly around any asteroids or split chunks without getting stuck.
   * - In Planetary Orbit mode, uses ventral orbital-stabilizer force thrusters + climb safety
   *   to stay cleanly on its curved orbital slingshot arc above the atmosphere.
   */
  class FreighterAI {
    constructor(ship, options) {
      const opts = options || {};
      this.ship = ship;
      this.state = 'CRUISING';
      this.waypointIndex = 1;
      this.formationLateral = opts.formationLateral || 0;
      this.targetCruiseSpeed = opts.targetCruiseSpeed || 52;
    }

    _steerToward(desiredAngle) {
      return SkillFilter.steerTowardBody(this.ship.body, desiredAngle, 2.8, 0.45);
    }

    update(dt, allShips, projectiles, asteroids, convoy, planets) {
      void dt;
      const s = this.ship;
      if (!s.alive || !convoy || !convoy.waypoints || convoy.waypoints.length < 2) {
        s.controls.thrust = 0;
        s.controls.turn = 0;
        s.controls.boost = false;
        s.controls.shield = false;
        s.controls.firePrimary = false;
        s.controls.fireSecondary = false;
        return;
      }

      const wps = convoy.waypoints;
      if (this.waypointIndex >= wps.length) {
        this.waypointIndex = wps.length - 1;
      }

      const isFinalWp = this.waypointIndex === wps.length - 1;
      const prevWp = wps[Math.max(0, this.waypointIndex - 1)];
      const curWp = wps[this.waypointIndex];

      // Compute route tangent normal for formation offset (tapers to 0 at final Starbase dock)
      const segDx = curWp.x - prevWp.x;
      const segDy = curWp.y - prevWp.y;
      const segLen = Math.max(1, Math.hypot(segDx, segDy));
      const nx = -segDy / segLen;
      const ny = segDx / segLen;
      const latOffset = isFinalWp ? 0 : this.formationLateral;

      const goalX = curWp.x + nx * latOffset;
      const goalY = curWp.y + ny * latOffset;
      const distToGoal = HB.Math.dist(s.body.x, s.body.y, goalX, goalY);

      if (!isFinalWp && distToGoal < 220) {
        this.waypointIndex = Math.min(wps.length - 1, this.waypointIndex + 1);
      }

      let desiredAngle = Math.atan2(goalY - s.body.y, goalX - s.body.x);

      // Gentle asteroid avoidance so Freighters glide cleanly past rocks & split chunks
      if (asteroids && asteroids.length > 0) {
        let ax = 0;
        let ay = 0;
        const fwdX = Math.cos(desiredAngle);
        const fwdY = Math.sin(desiredAngle);
        const probeX = s.body.x + fwdX * 260;
        const probeY = s.body.y + fwdY * 260;

        for (let i = 0; i < asteroids.length; i++) {
          const ast = asteroids[i];
          if (!ast || !ast.alive) continue;
          const dx = s.body.x - ast.body.x;
          const dy = s.body.y - ast.body.y;
          const dist = Math.hypot(dx, dy);
          const astBound = ast.boundingRadius || ast.radius;
          const safeR = astBound + s.body.radius + 78;
          if (dist > safeR + 280 || dist < 1) continue;

          const pathDistSq = HB.Math.pointToSegmentDistSq(ast.body.x, ast.body.y, s.body.x, s.body.y, probeX, probeY);
          const clearR = astBound + s.body.radius + 45;
          if (dist < safeR || pathDistSq <= clearR * clearR) {
            const rx = dx / dist;
            const ry = dy / dist;
            const cross = fwdX * (-ry) - fwdY * (-rx);
            const tangSign = cross >= 0 ? 1 : -1;
            const tx = -ry * tangSign;
            const ty = rx * tangSign;
            const weight = dist < safeR ? 1.5 : 0.85;
            ax += (rx * 0.6 + tx * 0.9) * weight;
            ay += (ry * 0.6 + ty * 0.9) * weight;
          }
        }
        const aMag = Math.hypot(ax, ay);
        if (aMag > 0.1) {
          const avoidAngle = Math.atan2(ay, ax);
          desiredAngle = HB.Math.lerpAngle(desiredAngle, avoidAngle, HB.Math.clamp(aMag * 0.55, 0.25, 0.85));
        }
      }

      // Soft separation between sibling Freighters so the 3-ship convoy stays tidy
      if (Array.isArray(allShips)) {
        let sx = 0;
        let sy = 0;
        for (let i = 0; i < allShips.length; i++) {
          const other = allShips[i];
          if (!other || !other.alive || other === s || !other.isFreighter) continue;
          const dx = s.body.x - other.body.x;
          const dy = s.body.y - other.body.y;
          const d = Math.hypot(dx, dy);
          const minSep = 115;
          if (d > 1 && d < minSep) {
            const w = (minSep - d) / minSep;
            sx += (dx / d) * w;
            sy += (dy / d) * w;
          }
        }
        if (Math.hypot(sx, sy) > 0.15) {
          const sepAngle = Math.atan2(sy, sx);
          desiredAngle = HB.Math.lerpAngle(desiredAngle, sepAngle, 0.28);
        }
      }

      // Planetary Orbit station-keeping: ventral repulsor stabilizers counteract radial gravity
      // via pure force accumulation (applyForce), plus radial climb safety if knocked below 560m!
      if (planets && planets.length > 0) {
        for (let p = 0; p < planets.length; p++) {
          const pl = planets[p];
          if (!pl) continue;
          const grav = pl.getGravityAccelAt(s.body.x, s.body.y);
          if (grav.dist > pl.radius * 0.5) {
            // Ventral orbital station-keeping force (~96% radial counter-thrust)
            s.body.applyForce(-grav.ax * s.body.mass * 0.96, -grav.ay * s.body.mass * 0.96);
          }
          if (grav.altitude < 580) {
            const outAng = Math.atan2(-grav.dirY, -grav.dirX);
            const urg = HB.Math.clamp((580 - grav.altitude) / 260, 0.35, 0.95);
            desiredAngle = HB.Math.lerpAngle(desiredAngle, outAng, urg);
            // Extra emergency lift thruster force
            s.body.applyForce(-grav.dirX * s.body.mass * 22 * urg, -grav.dirY * s.body.mass * 22 * urg);
          }
        }
      }

      const speed = s.body.getSpeed();
      const angleErr = Math.abs(HB.Math.angleDelta(s.body.angle, desiredAngle));
      const effTargetSpeed = this.targetCruiseSpeed * (1 - 0.58 * (s.engineDamage || 0));
      const speedErr = effTargetSpeed - speed;
      const throttle = angleErr > 1.1
        ? 0.25
        : HB.Math.clamp(0.75 + speedErr * 0.04, 0.2, 1.0);

      this.state = isFinalWp && distToGoal < 700 ? 'DOCKING' : 'CRUISING';

      s.controls.turn = this._steerToward(desiredAngle);
      s.controls.thrust = throttle;
      s.controls.boost = false;
      s.controls.shield = false;
      s.controls.fireSecondary = false;
      Gunnery.aimAndFireDefensiveAI(s, allShips, projectiles, planets);
    }
  }

  /** Normal AI controller for stationary / orbital-rail defensive stations & satellites */
  class StationAI {
    constructor(ship) {
      this.ship = ship;
      this.state = 'DEFEND';
    }

    update(dt, allShips, projectiles, asteroids, convoy, planets) {
      void dt;
      void asteroids;
      void convoy;
      const s = this.ship;
      if (!s || !s.alive) {
        if (s && s.controls) {
          s.controls.firePrimary = false;
          s.controls.fireSecondary = false;
        }
        return;
      }
      s.controls.thrust = 0;
      s.controls.turn = 0;
      s.controls.boost = false;
      s.controls.fireSecondary = false;
      Gunnery.aimAndFireDefensiveAI(s, allShips, projectiles, planets);
    }
  }

  HB.AI_STEERING_TUNING = STEERING_TUNING;
  HB.FighterAI = FighterAI;
  HB.ShipAI = FighterAI;
  HB.FreighterAI = FreighterAI;
  HB.StationAI = StationAI;
})(window);
