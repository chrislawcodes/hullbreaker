(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  /** True when two teams are hostile under current diplomacy (falls back to team inequality). */
  function isHostileTeam(teamA, teamB, diplomacy) {
    if (HB.Factions && typeof HB.Factions.areTeamsHostile === 'function') {
      return HB.Factions.areTeamsHostile(teamA, teamB, diplomacy);
    }
    return Boolean(teamA && teamB && teamA !== teamB);
  }

  /** True when a ship is an active hostile capture outpost. */
  function isHostileCaptureStation(ship) {
    return Boolean(ship && ship.isCaptureTarget && ship.captureState === 'hostile');
  }

  /**
   * True when a ship is a non-combat orbital base (not a Siege Bastion and not a hostile capture outpost).
   * When allowUnion is true (default), Union platforms are excluded so diplomacy controls them.
   */
  function isNonCombatOrbitalBase(ship, allowUnion) {
    if (!ship || !ship.isOrbitalBase || ship.isSiegeBastion || isHostileCaptureStation(ship)) {
      return false;
    }
    return allowUnion === false ? true : ship.team !== 'union';
  }

  /**
   * Unified targetability predicate across Game and AI.
   * opts: { requireDetected=false, checkCloak=false, skipNeutralBases=true, rawTeamOnly=false }
   */
  function isTargetable(observerTeam, cand, diplomacy, opts) {
    if (!cand || !cand.alive) return false;
    const o = opts || {};
    const hostile = o.rawTeamOnly
      ? cand.team !== observerTeam
      : isHostileTeam(observerTeam, cand.team, diplomacy);
    if (!hostile) return false;
    if (o.checkCloak && typeof cand.isCloakedFrom === 'function' && cand.isCloakedFrom(observerTeam)) {
      return false;
    }
    if (o.requireDetected) {
      if (observerTeam === 'enemy' && cand.detectedByEnemy === false) return false;
      if (observerTeam === 'player' && cand.detectedByPlayer === false) return false;
    }
    if (o.skipNeutralBases !== false && isNonCombatOrbitalBase(cand, true)) {
      return false;
    }
    return true;
  }

  /**
   * Return `{ ship, dist }` for the nearest ship satisfying `predicate` within `maxRange`, or null.
   * opts: { maxRange=Infinity, subtractRadius=false, defaultRadius=20 }
   */
  function findNearest(originX, originY, ships, predicate, opts) {
    if (!ships || ships.length === 0) return null;
    const o = opts || {};
    const maxRange = o.maxRange !== undefined ? o.maxRange : Infinity;
    const subtractRadius = Boolean(o.subtractRadius);
    const defaultRadius = o.defaultRadius !== undefined ? o.defaultRadius : 20;
    let best = null;
    let bestDist = maxRange;
    for (let i = 0; i < ships.length; i++) {
      const sh = ships[i];
      if (predicate && !predicate(sh)) continue;
      const d =
        HB.Math.dist(originX, originY, sh.body.x, sh.body.y) -
        (subtractRadius ? sh.body.radius || defaultRadius : 0);
      if (d < bestDist) {
        bestDist = d;
        best = sh;
      }
    }
    return best ? { ship: best, dist: bestDist } : null;
  }

  /**
   * True if segment (x1, y1)->(x2, y2) is occluded by any asteroid or planet.
   * Accepts `(x1, y1, x2, y2, world)` or `(x1, y1, x2, y2, asteroids, planets)`.
   */
  function isSegmentOccluded(x1, y1, x2, y2, worldOrAsteroids, planets) {
    let asteroids = worldOrAsteroids;
    let planetList = planets;
    if (worldOrAsteroids && !Array.isArray(worldOrAsteroids)) {
      asteroids = worldOrAsteroids.asteroids;
      planetList = worldOrAsteroids.planets;
    }
    return Boolean(
      (asteroids &&
        asteroids.length > 0 &&
        HB.AsteroidUtils &&
        HB.AsteroidUtils.segmentBlockedByAsteroid &&
        HB.AsteroidUtils.segmentBlockedByAsteroid(x1, y1, x2, y2, asteroids)) ||
        (planetList &&
          planetList.length > 0 &&
          HB.PlanetUtils &&
          HB.PlanetUtils.segmentBlockedByPlanet &&
          HB.PlanetUtils.segmentBlockedByPlanet(x1, y1, x2, y2, planetList))
    );
  }

  function segmentClear(x1, y1, x2, y2, worldOrAsteroids, planets) {
    return !isSegmentOccluded(x1, y1, x2, y2, worldOrAsteroids, planets);
  }

  HB.Targeting = {
    isHostileTeam,
    isHostileCaptureStation,
    isNonCombatOrbitalBase,
    isTargetable,
    findNearest,
    isSegmentOccluded,
    segmentClear
  };
})(window);
