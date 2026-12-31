(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  /**
   * Deterministic Signal-Points Radar, Two-Tier Detection, and Player Visual LOS engine.
   * Implements docs/RADAR_AND_SENSORS.md as a single source of truth across Skirmish, Playtest, and Campaign.
   */
  function getSensorCfg() {
    return (HB.Data && HB.Data.SENSORS) || {
      metersPerPoint: 100,
      faintRangeMult: 1.6,
      closeVisualLockMeters: 500,
      lastKnownDuration: 4.0,
      asteroidCoverPenaltyPts: 35,
      asteroidOcclusionRadiusFactor: 0.88,
      visualFadeRate: 10.0,
      thrustMultOfHull: 0.8,
      boostMultOfThrust: 2.5,
      shieldMultOfHull: { high_engines: 0, off: 0, balanced: 0.5, front: 0.5, high_shields: 0.9 },
      velocityMaxMult: 1.65,
      velocityMinSpeed: 3.0
    };
  }

  function isAlwaysTrackedEntity(target) {
    return Boolean(
      target &&
        (target.isOrbitalBase ||
          target.isCaptureTarget ||
          target.isSiegeBastion ||
          target.isGateDemolisher)
    );
  }

  function isLineBlockedByPlanet(ax, ay, bx, by, planets) {
    if (!planets || planets.length === 0) return false;
    if (HB.PlanetUtils && typeof HB.PlanetUtils.segmentBlockedByPlanet === 'function') {
      return Boolean(HB.PlanetUtils.segmentBlockedByPlanet(ax, ay, bx, by, planets, 0));
    }
    return false;
  }

  /**
   * Uniform Asteroid LOS Check: treats ALL living asteroids identically (no size/tier exceptions).
   */
  function isLineBlockedByAsteroid(ax, ay, bx, by, asteroids) {
    if (!asteroids || asteroids.length === 0) return false;
    const cfg = getSensorCfg();
    const rFactor = cfg.asteroidOcclusionRadiusFactor || 0.88;
    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    if (lenSq <= 1) return false;
    for (let i = 0; i < asteroids.length; i++) {
      const a = asteroids[i];
      if (!a || !a.alive || !a.body) continue;
      const t = HB.Math.clamp(((a.body.x - ax) * dx + (a.body.y - ay) * dy) / lenSq, 0.04, 0.96);
      const cx = ax + dx * t;
      const cy = ay + dy * t;
      const occR = Math.max(12, (a.radius || a.body.radius || 30) * rFactor);
      if (HB.Math.distSq(cx, cy, a.body.x, a.body.y) < occR * occR) {
        return true;
      }
    }
    return false;
  }

  function isTerrainBlocked(ax, ay, bx, by, world) {
    if (!world) return false;
    if (isLineBlockedByPlanet(ax, ay, bx, by, world.planets)) return true;
    return isLineBlockedByAsteroid(ax, ay, bx, by, world.asteroids);
  }

  /**
   * Compute a ship's target Signal Points breakdown from live hull, velocity, thrust/boost, shields, and weapon fire.
   */
  function computeShipSignalBreakdown(ship, out) {
    const cfg = getSensorCfg();
    const res = out || { hull: 0, velocity: 0, thrust: 0, shields: 0, weapons: 0, total: 0 };
    if (!ship) {
      res.hull = res.velocity = res.thrust = res.shields = res.weapons = res.total = 0;
      return res;
    }
    const hullPts =
      HB.Data && typeof HB.Data.getHullBaseSignalPoints === 'function'
        ? HB.Data.getHullBaseSignalPoints(ship)
        : 10;
    if (isAlwaysTrackedEntity(ship)) {
      res.hull = hullPts;
      res.velocity = 0;
      res.thrust = 0;
      res.shields = 0;
      res.weapons = 0;
      res.total = hullPts;
      return res;
    }

    // 1. Velocity (Doppler return): 0 when parked, scales smoothly up through cruise & boost speed
    let velPts = 0;
    const speed = ship.body && typeof ship.body.getSpeed === 'function' ? ship.body.getSpeed() : 0;
    if (speed > (cfg.velocityMinSpeed || 3.0)) {
      const cruiseSpd = Math.max(40, (ship.def && ship.def.maxCruiseSpeed) || 200);
      const cruisePts =
        HB.Data && typeof HB.Data.getVelocityCruisePoints === 'function'
          ? HB.Data.getVelocityCruisePoints(ship)
          : 10;
      const ratio = Math.min(cfg.velocityMaxMult || 1.65, speed / cruiseSpd);
      velPts = cruisePts * ratio;
    }

    // 2. Thrust & Afterburner (scaled by hull size; decays via timers)
    const normalThrustPts = hullPts * (cfg.thrustMultOfHull || 0.8);
    let thrustPts = 0;
    if ((ship.sensorBoostTimer || 0) > 0) {
      thrustPts = normalThrustPts * (cfg.boostMultOfThrust || 2.5);
    } else if ((ship.sensorThrustTimer || 0) > 0) {
      thrustPts = normalThrustPts;
    }

    // 3. Shields (HI ENGINES / cloaked / shieldless = +0)
    let shieldPts = 0;
    if (ship.def && ship.def.hasShield !== false && ship.shieldActive && !ship.cloaked) {
      const mode = ship.shieldMode || (ship.hasQuadShields ? 'balanced' : 'front');
      const multMap = cfg.shieldMultOfHull || {};
      const sMult = multMap[mode] !== undefined ? multMap[mode] : 0.5;
      shieldPts = hullPts * sMult;
    }

    // 4. Weapon Fire (weapon-specific signal spike, held while firing/decaying)
    const weaponPts = (ship.sensorWeaponTimer || 0) > 0 ? Math.max(0, ship.sensorWeaponPoints || 0) : 0;

    res.hull = hullPts;
    res.velocity = velPts;
    res.thrust = thrustPts;
    res.shields = shieldPts;
    res.weapons = weaponPts;
    res.total = hullPts + velPts + thrustPts + shieldPts + weaponPts;
    return res;
  }

  /**
   * Evaluate single-observer radar detection state for a target:
   * returns 0 ('dark'), 1 ('faint'), or 2 ('tracked').
   */
  function evaluateObserverDetection(obs, target, world, isAptitude) {
    if (!obs || !target || !target.alive) return 0;
    if (isAptitude || isAlwaysTrackedEntity(target)) return 2;
    if (typeof target.isCloakedFrom === 'function' && target.isCloakedFrom(obs.team)) {
      return 0;
    }
    const ax = obs.body.x;
    const ay = obs.body.y;
    const bx = target.body.x;
    const by = target.body.y;

    // Planets are an absolute hard horizon block
    if (world && isLineBlockedByPlanet(ax, ay, bx, by, world.planets)) {
      return 0;
    }

    const cfg = getSensorCfg();
    const d = HB.Math.dist(ax, ay, bx, by);
    const asteroidBlocked = world ? isLineBlockedByAsteroid(ax, ay, bx, by, world.asteroids) : false;

    // Close unobstructed visual/optical lock (hull-to-hull)
    if (!asteroidBlocked) {
      const surfDist = Math.max(0, d - (obs.body.radius || 22) - (target.body.radius || 22));
      if (surfDist <= (cfg.closeVisualLockMeters || 500)) {
        return 2;
      }
    }

    const baseRange =
      typeof target.sensorDetectRange === 'number'
        ? target.sensorDetectRange
        : (target.signalPoints || 10) * (cfg.metersPerPoint || 100);
    const coverDrop = asteroidBlocked
      ? (cfg.asteroidCoverPenaltyPts || 35) * (cfg.metersPerPoint || 100)
      : 0;
    const fullRange = Math.max(0, baseRange - coverDrop);
    if (fullRange <= 0) return 0;

    if (d <= fullRange) return 2;
    const faintRange = fullRange * (cfg.faintRangeMult || 1.6);
    if (d <= faintRange) return 1;
    return 0;
  }

  /**
   * Evaluate best radar state across a team's living observers (shared allied datalink).
   * returns 0 ('dark'), 1 ('faint'), or 2 ('tracked').
   */
  function evaluateTeamDetection(observers, target, world, isAptitude) {
    if (isAptitude || isAlwaysTrackedEntity(target)) return 2;
    let best = 0;
    for (let o = 0; o < observers.length; o++) {
      const state = evaluateObserverDetection(observers[o], target, world, false);
      if (state > best) {
        best = state;
        if (best === 2) return 2;
      }
    }
    return best;
  }

  /**
   * Evaluate whether the player has direct Visual Sight of a ship on the main canvas.
   * Strictly checks player's own terrain LOS + (Optical Sight Range OR clear-LOS radar track).
   * Prevents zooming out to visually spot distant hidden ships.
   */
  function evaluatePlayerVisualSight(player, target, world, isAptitude) {
    if (!player || !target || !target.alive) return false;
    if (isAptitude || target === player || target.team === player.team) return true;
    if (isAlwaysTrackedEntity(target)) {
      return !isLineBlockedByPlanet(player.body.x, player.body.y, target.body.x, target.body.y, world && world.planets);
    }
    if (isTerrainBlocked(player.body.x, player.body.y, target.body.x, target.body.y, world)) {
      return false;
    }
    if (target.detectedByPlayer) {
      return true;
    }
    const opticalRange =
      HB.Data && typeof HB.Data.getOpticalSightRange === 'function'
        ? HB.Data.getOpticalSightRange(target)
        : 1200;
    const d = HB.Math.dist(player.body.x, player.body.y, target.body.x, target.body.y);
    return d <= opticalRange;
  }

  function hashShipId(id) {
    const s = String(id || 's');
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0) % 10000;
  }

  /**
   * Deterministic slow-drifting positional fuzz for FAINT ('?') contacts so they feel
   * genuinely uncertain without 60Hz jitter or unseeded Math.random().
   */
  function updateFaintPos(ship, simTime) {
    const seed = ship._sensorHash || (ship._sensorHash = hashShipId(ship.id));
    const phase = simTime * 0.55 + seed * 0.013;
    const r = 110 + 55 * Math.sin(phase * 1.7 + seed);
    const fx = ship.body.x + Math.cos(phase) * r;
    const fy = ship.body.y + Math.sin(phase * 1.31) * r;
    if (!ship.faintRadarPos) {
      ship.faintRadarPos = { x: fx, y: fy };
    } else {
      ship.faintRadarPos.x = fx;
      ship.faintRadarPos.y = fy;
    }
  }

  function stateNumToName(n) {
    return n >= 2 ? 'tracked' : n === 1 ? 'faint' : 'dark';
  }

  const _playerObservers = [];
  const _enemyObservers = [];

  /**
   * Master per-tick sensor & visual-LOS update for the entire world.
   */
  function updateWorldSensors(world, dt, opts) {
    if (!world || !world.player || !Array.isArray(world.ships) || world.ships.length === 0) return;
    const o = opts || {};
    const instant = Boolean(o.instant);
    const isAptitude = Boolean(o.isAptitude);
    const audio = o.audio || null;
    const cfg = getSensorCfg();
    const lastKnownMax = cfg.lastKnownDuration || 4.0;
    const fadeRate = cfg.visualFadeRate || 10.0;

    const ships = world.ships;
    const player = world.player;
    const playerTeam = player.team || 'player';
    const simTime = world.matchTime || 0;

    _playerObservers.length = 0;
    _enemyObservers.length = 0;
    for (let i = 0; i < ships.length; i++) {
      const s = ships[i];
      if (!s || !s.alive) continue;
      if (s.team === playerTeam) _playerObservers.push(s);
      else if (s.team === 'enemy' && !s.isFreighter) _enemyObservers.push(s);
    }

    for (let i = 0; i < ships.length; i++) {
      const sh = ships[i];
      if (!sh || !sh.alive) continue;

      if (sh.team === playerTeam) {
        sh.radarStatePlayer = 'tracked';
        sh.detectedByPlayer = true;
        sh.faintByPlayer = false;
        sh.visualVisibleToPlayer = true;
        sh.visualAlpha = 1;
        sh.sensorAlpha = 1;
        const enemyState = evaluateTeamDetection(_enemyObservers, sh, world, isAptitude);
        sh.radarStateEnemy = stateNumToName(enemyState);
        sh.detectedByEnemy = enemyState >= 2;
        sh.faintByEnemy = enemyState === 1;
        continue;
      }

      const prevRadar = sh.radarStatePlayer || (sh.detectedByPlayer ? 'tracked' : 'dark');
      const nowStateNum = evaluateTeamDetection(_playerObservers, sh, world, isAptitude);
      const nowRadar = stateNumToName(nowStateNum);
      sh.radarStatePlayer = nowRadar;
      sh.detectedByPlayer = nowStateNum >= 2;
      sh.faintByPlayer = nowStateNum === 1;
      sh.radarStateEnemy = 'tracked';
      sh.detectedByEnemy = true;
      sh.faintByEnemy = false;

      if (nowStateNum === 1) {
        updateFaintPos(sh, simTime);
        if (prevRadar === 'dark' && !instant && !sh._sensorHintTriggered && !sh.isFreighter) {
          sh._sensorHintTriggered = true;
          if (audio && typeof audio.triggerSensorContactSting === 'function') {
            audio.triggerSensorContactSting(sh.def ? sh.def.shipClass : 'Fighter', true);
          }
        }
      } else {
        sh.faintRadarPos = null;
      }

      if (nowStateNum >= 2 && prevRadar !== 'tracked' && !instant) {
        sh.radarPingFlash = 1.0;
        sh._sensorHintTriggered = true;
        if (!sh.isFreighter && audio && typeof audio.triggerSensorContactSting === 'function') {
          audio.triggerSensorContactSting(sh.def ? sh.def.shipClass : 'Fighter', false);
        }
      }

      if (nowStateNum >= 2) {
        sh.lastKnownPlayerPos = {
          x: sh.body.x,
          y: sh.body.y,
          angle: sh.body.angle,
          age: 0
        };
      } else if (sh.lastKnownPlayerPos) {
        sh.lastKnownPlayerPos.age += dt;
        if (sh.lastKnownPlayerPos.age >= lastKnownMax) {
          sh.lastKnownPlayerPos = null;
        }
      }

      // Separate Player Visual Sight (terrain LOS + Optical Sight Range or clear-LOS radar track)
      const nowVis = evaluatePlayerVisualSight(player, sh, world, isAptitude);
      sh.visualVisibleToPlayer = nowVis;
      const targetVisAlpha = nowVis ? 1 : 0;
      sh.visualAlpha = instant
        ? targetVisAlpha
        : HB.Math.damp(sh.visualAlpha !== undefined ? sh.visualAlpha : targetVisAlpha, targetVisAlpha, fadeRate, dt);
      sh.sensorAlpha = sh.visualAlpha;
    }
  }

  HB.RadarSensors = {
    getSensorCfg,
    isAlwaysTrackedEntity,
    isLineBlockedByPlanet,
    isLineBlockedByAsteroid,
    isTerrainBlocked,
    computeShipSignalBreakdown,
    evaluateObserverDetection,
    evaluateTeamDetection,
    evaluatePlayerVisualSight,
    updateWorldSensors
  };
})(window);
