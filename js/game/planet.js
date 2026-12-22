(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  /** Deterministic LCG PRNG for consistent procedural planetary continents, craters, clouds & city lights */
  function createSeededRand(seed) {
    let s = (Math.floor(seed) >>> 0) || 42073;
    return function () {
      s = (Math.imul(1664525, s) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  /**
   * True-to-Scale Celestial Planet Entity (compatible with PhysicsBody.integrate gravitySources!).
   * - Colossal Dreadnought-Ready Scale: radius 40,000m (80km diameter — ~160x Dreadnought, ~370x Frigate, ~1,818x Fighter)
   * - Upper Atmosphere Re-Entry Layer: atmosphereRadius 41,700m (1.7km glowing drag/plasma band)
   * - Doubled Multi-Tier Orbital Shells: Low Orbit 45,200m (+5.2km), Mid Orbit 49,800m (+9.8km), GSO 55,200m (+15.2km)
   * - Gravity Well: real Newtonian F = G * M * m / r^2 across unbounded space (mu = 5.45e10 -> ~26.7 m/s² at Low Orbit)
   * - Deterministic procedural surface features: sunlit cyan-ochre continents, craters,
   *   drifting curved cloud bands, midnight-indigo terminator shadow & warm nightside city lights.
   */
  class Planet {
    constructor(config) {
      const cfg = config || {};
      this.id = cfg.id || 'planet_aurelia';
      this.name = cfg.name || 'AURELIA-IV';

      // Colossal 40km Dreadnought-ready true-to-scale radii (single source of truth)
      this.radius = cfg.radius !== undefined ? cfg.radius : 40000;
      this.atmosphereRadius =
        cfg.atmosphereRadius !== undefined ? cfg.atmosphereRadius : this.radius + 1700;
      this.atmosphereHeight = Math.max(1, this.atmosphereRadius - this.radius);
      this.lowOrbitRadius =
        cfg.lowOrbitRadius !== undefined ? cfg.lowOrbitRadius : this.radius + 5200;
      this.midOrbitRadius =
        cfg.midOrbitRadius !== undefined ? cfg.midOrbitRadius : this.radius + 9800;
      this.geoSyncRadius =
        cfg.geoSyncRadius !== undefined ? cfg.geoSyncRadius : this.radius + 15200;
      this.gravityWellRadius =
        cfg.gravityWellRadius !== undefined ? cfg.gravityWellRadius : this.radius + 36000;

      this.x = cfg.x !== undefined ? cfg.x : 0;
      this.y = cfg.y !== undefined ? cfg.y : this.lowOrbitRadius;

      // Newtonian gravity constants scaled so Low Orbit pull stays smooth & playable (~26.7 m/s²)
      this.gravityConstant = cfg.gravityConstant !== undefined ? cfg.gravityConstant : 1.0;
      this.mass = cfg.mass !== undefined ? cfg.mass : 5.45e10;
      this.mu = this.gravityConstant * this.mass;

      // Axial spin locked to Geosynchronous Orbit (72 m/s at r = geoSyncRadius)
      this.geoSyncSpeed = cfg.geoSyncSpeed !== undefined ? cfg.geoSyncSpeed : 72;
      this.geoSyncAngularSpeed = this.geoSyncSpeed / Math.max(this.geoSyncRadius, 1);

      // Upper-left solar illumination angle (-0.68 rad relative to north -> dramatic sunlit NW limb & SE terminator)
      this.sunAngle = cfg.sunAngle !== undefined ? cfg.sunAngle : -0.68;
      // World-space unit direction toward the sun (upper-left quadrant)
      this.sunDirAngle = this.sunAngle - Math.PI * 0.5;
      this.sunDirX = Math.cos(this.sunDirAngle);
      this.sunDirY = Math.sin(this.sunDirAngle);

      this.seed = cfg.seed !== undefined ? cfg.seed : 42073;
      this.surfacePhase = cfg.surfacePhase || 0;
      this.cloudPhase = cfg.cloudPhase || 0;

      this._buildProceduralFeatures();
    }

    _buildProceduralFeatures() {
      const rand = createSeededRand(this.seed);

      // 1. Deterministic continental landmasses / highland basins (normalized to planet radius)
      this.continents = [];
      const continentSeeds = [
        { cx: -0.32, cy: -0.56, r: 0.34, tone: 'ochre' },
        { cx: 0.24, cy: -0.44, r: 0.28, tone: 'teal' },
        { cx: -0.62, cy: -0.06, r: 0.31, tone: 'ochre' },
        { cx: -0.06, cy: 0.08, r: 0.38, tone: 'slate' },
        { cx: 0.52, cy: 0.14, r: 0.29, tone: 'teal' },
        { cx: -0.34, cy: 0.54, r: 0.32, tone: 'slate' },
        { cx: 0.26, cy: 0.58, r: 0.27, tone: 'ochre' }
      ];

      for (let i = 0; i < continentSeeds.length; i++) {
        const base = continentSeeds[i];
        const cx = base.cx + (rand() - 0.5) * 0.1;
        const cy = base.cy + (rand() - 0.5) * 0.1;
        const vertCount = 11 + Math.floor(rand() * 4);
        const verts = [];
        const aspectX = 0.85 + rand() * 0.55;
        const aspectY = 0.72 + rand() * 0.45;
        const rot = rand() * HB.Math.TWO_PI;
        const cosR = Math.cos(rot);
        const sinR = Math.sin(rot);

        for (let v = 0; v < vertCount; v++) {
          const a = (v / vertCount) * HB.Math.TWO_PI;
          const wobble = 0.62 + rand() * 0.54;
          const lx = Math.cos(a) * base.r * wobble * aspectX;
          const ly = Math.sin(a) * base.r * wobble * aspectY;
          verts.push({
            x: cx + lx * cosR - ly * sinR,
            y: cy + lx * sinR + ly * cosR
          });
        }
        this.continents.push({
          cx,
          cy,
          tone: base.tone,
          vertices: verts
        });
      }

      // 2. Deterministic crisp impact craters (normalized coordinates inside disc)
      this.craters = [];
      for (let i = 0; i < 14; i++) {
        const a = rand() * HB.Math.TWO_PI;
        const d = Math.sqrt(rand()) * 0.84;
        const r = 0.022 + rand() * 0.055;
        this.craters.push({
          x: Math.cos(a) * d,
          y: Math.sin(a) * d,
          r
        });
      }

      // 3. Deterministic drifting curved atmospheric cloud strata bands
      this.cloudBands = [];
      for (let i = 0; i < 11; i++) {
        const lat = -0.82 + (i / 10) * 1.64 + (rand() - 0.5) * 0.06;
        const width = 0.045 + rand() * 0.075;
        const alpha = 0.065 + rand() * 0.085;
        const speedMult = 0.75 + rand() * 0.65;
        const phaseOffset = rand() * HB.Math.TWO_PI;
        const arcSpan = 0.6 + rand() * 0.9;
        this.cloudBands.push({
          lat,
          width,
          alpha,
          speedMult,
          phaseOffset,
          arcSpan
        });
      }

      // 4. Deterministic warm amber city-light clusters (rendered only on the dark nightside!)
      this.cityClusters = [];
      for (let c = 0; c < 14; c++) {
        // Place clusters predominantly in the nightside / terminator hemisphere (opposite sunDir)
        const baseAng = this.sunDirAngle + Math.PI + (rand() - 0.5) * 2.35;
        const distFrac = 0.18 + rand() * 0.68;
        const cx = Math.cos(baseAng) * distFrac;
        const cy = Math.sin(baseAng) * distFrac;
        const lights = [];
        const count = 6 + Math.floor(rand() * 9);
        for (let l = 0; l < count; l++) {
          const la = rand() * HB.Math.TWO_PI;
          const ld = Math.pow(rand(), 0.7) * (0.025 + rand() * 0.065);
          lights.push({
            x: cx + Math.cos(la) * ld,
            y: cy + Math.sin(la) * ld,
            size: 0.0014 + rand() * 0.0022,
            brightness: 0.45 + rand() * 0.55
          });
        }
        this.cityClusters.push({ cx, cy, lights });
      }
    }

    /** Advance axial planetary rotation (locked to GSO) & upper cloud drift */
    update(dt) {
      this.surfacePhase = (this.surfacePhase + dt * this.geoSyncAngularSpeed) % HB.Math.TWO_PI;
      this.cloudPhase = (this.cloudPhase + dt * 0.008) % (HB.Math.TWO_PI * 100);
    }

    /** Surface altitude in meters (0 at planet surface, negative inside) */
    getAltitude(x, y) {
      return Math.hypot(x - this.x, y - this.y) - this.radius;
    }

    /**
     * Compute planetary gravitational acceleration vector & telemetry at world point (x, y).
     * Combines a light orbital baseline with a steep surface-anchored altitude well so:
     * - GSO (15.2km alt) feels airy & nearly weightless (~9 m/s²)
     * - Low Orbit (5.2km alt) feels crisp & responsive (~26 m/s²)
     * - Upper Atmosphere (1.7km alt) grabs noticeably harder (~77 m/s²)
     * - Deep Atmosphere (<0.8km alt) demands thrusters/afterburner (~128-238 m/s²)
     */
    getGravityAccelAt(x, y, out) {
      const target = out || { ax: 0, ay: 0, mag: 0, dirX: 0, dirY: 1, dist: 0, altitude: 0 };
      const dx = this.x - x;
      const dy = this.y - y;
      const rSq = dx * dx + dy * dy;
      const dist = Math.sqrt(rSq);
      const altitude = dist - this.radius;

      if (dist < 1e-4) {
        target.ax = 0;
        target.ay = 0;
        target.mag = 0;
        target.dirX = 0;
        target.dirY = 1;
        target.dist = 0;
        target.altitude = -this.radius;
        return target;
      }

      const alt = Math.max(0, altitude);
      const lowR = this.lowOrbitRadius || this.radius + 5200;
      const baseOrbG = 10.5 * Math.pow(lowR / Math.max(dist, this.radius), 2);
      const wellScale = 2300;
      const wellG = 225 * Math.pow(wellScale / (alt + wellScale), 2.25);
      const mag = baseOrbG + wellG;
      const dirX = dx / dist;
      const dirY = dy / dist;

      target.ax = dirX * mag;
      target.ay = dirY * mag;
      target.mag = mag;
      target.dirX = dirX;
      target.dirY = dirY;
      target.dist = dist;
      target.altitude = altitude;
      return target;
    }

    /** Circular orbital velocity magnitude at distance r from planet center */
    getCircularOrbitSpeed(distFromCenter) {
      const r = Math.max(this.radius, distFromCenter || this.radius + 950);
      return Math.sqrt(this.mu / r);
    }

    /**
     * Playable Kepler-ordered orbital speed for orbiting bases at radius r:
     * - Exactly matches planetary rotation at geoSyncRadius (72 m/s at 5,280m)
     * - Scales faster in lower orbits (~92 m/s Mid Orbit, ~118 m/s Low Orbit)
     *   so inner satellites visibly overtake outer bastions while remaining fightable by all hull classes.
     */
    getStationOrbitSpeed(distFromCenter) {
      const r = Math.max(this.atmosphereRadius + 200, distFromCenter || this.geoSyncRadius);
      const ratio = this.geoSyncRadius / r;
      return HB.Math.clamp(this.geoSyncSpeed * Math.pow(ratio, 2.05), 48, 132);
    }

    /** Raycast against planetary solid surface (radius) for beam/lance/sightline horizon occlusion */
    raycastPlanet(ox, oy, dx, dy, maxDist) {
      const t = HB.Math.rayCircleIntersect(
        ox,
        oy,
        dx,
        dy,
        maxDist,
        this.x,
        this.y,
        this.radius
      );
      if (t === null) return null;
      return {
        planet: this,
        t,
        x: ox + dx * t,
        y: oy + dy * t
      };
    }

    /** Check whether segment (x1,y1)->(x2,y2) is occluded by this planet's solid disc */
    blocksSegment(x1, y1, x2, y2, extraPad) {
      const r = this.radius + (extraPad || 0);
      const dSq = HB.Math.pointToSegmentDistSq(this.x, this.y, x1, y1, x2, y2);
      return dSq <= r * r;
    }
  }

  /** Multi-planet raycast & line-of-sight utilities */
  function raycastPlanets(ox, oy, dx, dy, maxDist, planets) {
    if (!planets || planets.length === 0) return null;
    let bestT = maxDist;
    let bestHit = null;
    for (let i = 0; i < planets.length; i++) {
      const pl = planets[i];
      if (!pl || typeof pl.raycastPlanet !== 'function') continue;
      const hit = pl.raycastPlanet(ox, oy, dx, dy, bestT);
      if (hit && hit.t < bestT) {
        bestT = hit.t;
        bestHit = hit;
      }
    }
    return bestHit;
  }

  function segmentBlockedByPlanet(x1, y1, x2, y2, planets, extraPad) {
    if (!planets || planets.length === 0) return null;
    for (let i = 0; i < planets.length; i++) {
      const pl = planets[i];
      if (!pl) continue;
      const r = pl.radius + (extraPad || 0);
      const dSq = HB.Math.pointToSegmentDistSq(pl.x, pl.y, x1, y1, x2, y2);
      if (dSq <= r * r) {
        return pl;
      }
    }
    return null;
  }

  function getNearestPlanet(x, y, planets) {
    if (!planets || planets.length === 0) return null;
    let best = null;
    let bestAlt = Infinity;
    for (let i = 0; i < planets.length; i++) {
      const pl = planets[i];
      if (!pl) continue;
      const dist = Math.hypot(x - pl.x, y - pl.y);
      const alt = dist - pl.radius;
      if (alt < bestAlt) {
        bestAlt = alt;
        best = { planet: pl, dist, altitude: alt };
      }
    }
    return best;
  }

  HB.Planet = Planet;
  HB.PlanetUtils = {
    raycastPlanets,
    segmentBlockedByPlanet,
    getNearestPlanet
  };
})(window);
