(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  let _nextAsteroidId = 1;

  /** Deterministic LCG PRNG for consistent jagged rock polygons, craters, and fracture lines */
  function createSeededRand(seed) {
    let s = (Math.floor(seed) >>> 0) || 123456789;
    return function () {
      s = (Math.imul(1664525, s) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  /**
   * Size-Tiered 1-Split Asteroid Entity.
   *
   * 3 Tiers:
   * 1. 'monolith'  (radius 140-240m): Indestructible permanent cover (mass = Infinity).
   * 2. 'fractured' (radius 60-105m):  Destructible (~200-340 HP, 1.5x Kinetic/Explosive, 0.75x Energy).
   *                                   Shows progressive cracks; splits cleanly ONCE into 2 'chunk' asteroids.
   * 3. 'chunk'     (radius 34-52m):   Light drifting split rock (95 HP, mass 260 — shoved by Repulsor/Vortex/rams).
   *                                   Shatters completely into visual debris + dust without further splitting.
   */
  class Asteroid {
    constructor(config) {
      const cfg = config || {};
      this.id = cfg.id || `ast_${_nextAsteroidId++}`;
      this.tier = cfg.tier || (cfg.indestructible ? 'monolith' : cfg.canSplit === false ? 'chunk' : 'fractured');
      this.seed = cfg.seed !== undefined ? cfg.seed : Math.floor(HB.RNG.sim() * 1e9);

      const rand = createSeededRand(this.seed);

      if (this.tier === 'monolith') {
        this.radius = cfg.radius !== undefined ? cfg.radius : Math.round(520 + rand() * 340);
        this.indestructible = true;
        this.canSplit = false;
        this.maxHull = Infinity;
        this.hull = Infinity;
      } else if (this.tier === 'chunk') {
        this.radius = cfg.radius !== undefined ? cfg.radius : Math.round(95 + rand() * 60);
        this.indestructible = false;
        this.canSplit = false;
        this.maxHull = cfg.maxHull !== undefined ? cfg.maxHull : 140;
        this.hull = this.maxHull;
      } else {
        this.tier = 'fractured';
        this.radius = cfg.radius !== undefined ? cfg.radius : Math.round(220 + rand() * 160);
        this.indestructible = false;
        this.canSplit = cfg.canSplit !== undefined ? Boolean(cfg.canSplit) : true;
        this.maxHull = cfg.maxHull !== undefined ? cfg.maxHull : Math.round(this.radius * 1.75);
        this.hull = this.maxHull;
      }

      const mass =
        cfg.mass !== undefined
          ? cfg.mass
          : this.indestructible
            ? Infinity
            : this.tier === 'chunk'
              ? 260
              : Math.round(this.radius * 35);

      const linearDrag =
        cfg.linearDrag !== undefined
          ? cfg.linearDrag
          : this.indestructible
            ? 0
            : this.tier === 'chunk'
              ? 0.22
              : 0.45;

      const defaultSpin =
        this.tier === 'monolith'
          ? (rand() < 0.5 ? 1 : -1) * (0.015 + rand() * 0.025)
          : this.tier === 'chunk'
            ? (rand() < 0.5 ? 1 : -1) * (0.28 + rand() * 0.42)
            : (rand() < 0.5 ? 1 : -1) * (0.05 + rand() * 0.09);

      this.body = new HB.Physics.PhysicsBody({
        x: cfg.x || 0,
        y: cfg.y || 0,
        vx: cfg.vx || 0,
        vy: cfg.vy || 0,
        angle: cfg.angle !== undefined ? cfg.angle : rand() * HB.Math.TWO_PI,
        angularVelocity: cfg.angularVelocity !== undefined ? cfg.angularVelocity : defaultSpin,
        mass,
        isStatic: this.indestructible,
        radius: this.radius,
        linearDrag,
        maxCruiseSpeed: this.tier === 'chunk' ? 240 : 90,
        maxBoostSpeed: this.tier === 'chunk' ? 240 : 90,
        overspeedDrag: 1.8,
        maxTurnRate: 1.8,
        angularDrag: this.indestructible ? 0 : 0.35
      });

      this.alive = true;
      this.hitFlashTimer = 0;
      if (cfg.variant !== undefined) this.variant = cfg.variant;
      if (cfg.flipX === -1 || cfg.flipX === 1) this.flipX = cfg.flipX;

      // Resolve deterministic sprite variant & exact alpha-extracted collision polygon hull
      const variantInfo =
        HB.Sprites && typeof HB.Sprites.getAsteroidVariantInfo === 'function'
          ? HB.Sprites.getAsteroidVariantInfo(this)
          : null;

      this.variant = variantInfo ? variantInfo.variant : (Math.abs(Math.floor(this.seed || 1)) % 5) + 1;
      this.flipX = variantInfo ? variantInfo.flipX : ((Math.abs(Math.floor(this.seed || 1)) >> 3) & 1) === 1 ? -1 : 1;
      this.spriteKey = variantInfo ? variantInfo.key : `asteroid_${this.tier}_${this.variant}`;
      this.drawScale = variantInfo ? variantInfo.drawScale : 2.4;

      this.localHull = [];
      if (variantInfo && variantInfo.vertices && variantInfo.vertices.length >= 3) {
        const rawVerts = variantInfo.vertices;
        for (let i = 0; i < rawVerts.length; i++) {
          this.localHull.push({
            x: rawVerts[i][0] * this.flipX * this.radius,
            y: rawVerts[i][1] * this.radius
          });
        }
        // Preserve clockwise winding when horizontally mirrored
        if (this.flipX < 0) {
          this.localHull.reverse();
        }
        this.boundingRadius = this.radius * variantInfo.boundingRadius;
        this.innerRadius = this.radius * variantInfo.innerRadius;
      } else {
        // Fallback deterministic rocky polygon when sprite hull table is unavailable
        const vertexCount = this.tier === 'monolith'
          ? 13 + Math.floor(rand() * 3)
          : this.tier === 'fractured'
            ? 11 + Math.floor(rand() * 3)
            : 10 + Math.floor(rand() * 3);
        let maxR = 0;
        let minR = Infinity;
        for (let i = 0; i < vertexCount; i++) {
          const baseA = (i / vertexCount) * HB.Math.TWO_PI;
          const aJitter = (rand() - 0.5) * (HB.Math.TWO_PI / vertexCount) * 0.34;
          const rScale = this.tier === 'monolith'
            ? 0.84 + rand() * 0.24
            : 0.78 + rand() * 0.3;
          const a = baseA + aJitter;
          const r = this.radius * rScale;
          if (r > maxR) maxR = r;
          if (r < minR) minR = r;
          this.localHull.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
        }
        this.boundingRadius = maxR || this.radius;
        this.innerRadius = isFinite(minR) ? minR : this.radius * 0.8;
      }

      // Keep `vertices` aliased to the exact collision polygon so fallback rendering matches 1:1
      this.vertices = this.localHull;

      // Pre-allocated world-space polygon cache (updated lazily on position/rotation change)
      this._worldHull = new Array(this.localHull.length);
      for (let i = 0; i < this.localHull.length; i++) {
        this._worldHull[i] = { x: 0, y: 0 };
      }
      this._hullCacheX = NaN;
      this._hullCacheY = NaN;
      this._hullCacheAngle = NaN;
      this._closestScratch = { x: 0, y: 0, distSq: Infinity, edgeIndex: -1 };

      // Deterministic interior craters (strictly inside localHull for fallback rendering)
      const craterCount = this.tier === 'monolith' ? 5 : this.tier === 'fractured' ? 3 : 2;
      this.craters = [];
      for (let i = 0; i < craterCount; i++) {
        const ca = rand() * HB.Math.TWO_PI;
        const cd = (0.14 + rand() * 0.36) * this.innerRadius;
        const cr = (0.1 + rand() * 0.14) * this.innerRadius;
        this.craters.push({
          x: Math.cos(ca) * cd,
          y: Math.sin(ca) * cd,
          r: cr
        });
      }

      // Deterministic mineral ridge highlights (for fallback rendering)
      this.ridges = [];
      const ridgeCount = this.tier === 'monolith' ? 4 : 2;
      for (let i = 0; i < ridgeCount; i++) {
        const a1 = rand() * HB.Math.TWO_PI;
        const a2 = a1 + (0.6 + rand() * 1.4);
        const r1 = (0.2 + rand() * 0.42) * this.innerRadius;
        const r2 = (0.2 + rand() * 0.42) * this.innerRadius;
        this.ridges.push({
          x1: Math.cos(a1) * r1,
          y1: Math.sin(a1) * r1,
          x2: Math.cos(a2) * r2,
          y2: Math.sin(a2) * r2
        });
      }

      // Deterministic fracture crack polylines anchored on actual hull vertices & kept strictly inside silhouette
      this.cracks = [];
      if (!this.indestructible && this.localHull.length >= 3) {
        const crackCount = this.tier === 'fractured' ? 6 : 4;
        const nVerts = this.localHull.length;
        for (let i = 0; i < crackCount; i++) {
          const vIdx = Math.floor(((i + 0.25 + rand() * 0.5) / crackCount) * nVerts) % nVerts;
          const vPt = this.localHull[vIdx];
          const sx = vPt.x * 0.9;
          const sy = vPt.y * 0.9;
          const mx = sx * (0.46 + rand() * 0.18) + (rand() - 0.5) * this.innerRadius * 0.26;
          const my = sy * (0.46 + rand() * 0.18) + (rand() - 0.5) * this.innerRadius * 0.26;
          const ex = (rand() - 0.5) * this.innerRadius * 0.36;
          const ey = (rand() - 0.5) * this.innerRadius * 0.36;
          this.cracks.push({
            threshold: (i + 0.5) / (crackCount + 0.6),
            pts: [
              { x: sx, y: sy },
              { x: mx, y: my },
              { x: ex, y: ey }
            ]
          });
        }
      }
    }

    // Convenience kinematic proxies delegating to PhysicsBody
    get x() { return this.body.x; }
    set x(v) { this.body.x = v; }
    get y() { return this.body.y; }
    set y(v) { this.body.y = v; }
    get vx() { return this.body.vx; }
    set vx(v) { this.body.vx = v; }
    get vy() { return this.body.vy; }
    set vy(v) { this.body.vy = v; }
    get mass() { return this.body.mass; }
    get invMass() { return this.body.invMass; }
    get angle() { return this.body.angle; }
    set angle(v) { this.body.angle = v; }
    get angularVelocity() { return this.body.angularVelocity; }
    set angularVelocity(v) { this.body.angularVelocity = v; }

    /**
     * Return this asteroid's rotated, translated world-space collision polygon.
     * Reuses a pre-allocated vertex array and only recomputes when position or rotation changes.
     */
    getWorldHull() {
      const bx = this.body.x;
      const by = this.body.y;
      const ang = this.body.angle;
      if (bx !== this._hullCacheX || by !== this._hullCacheY || ang !== this._hullCacheAngle) {
        const cos = Math.cos(ang);
        const sin = Math.sin(ang);
        const local = this.localHull;
        const world = this._worldHull;
        for (let i = 0; i < local.length; i++) {
          const lx = local[i].x;
          const ly = local[i].y;
          world[i].x = bx + lx * cos - ly * sin;
          world[i].y = by + lx * sin + ly * cos;
        }
        this._hullCacheX = bx;
        this._hullCacheY = by;
        this._hullCacheAngle = ang;
      }
      return this._worldHull;
    }

    /** True if world point (wx, wy) is inside or within `pad` meters of the asteroid's polygon surface. */
    containsPoint(wx, wy, pad) {
      const p = pad > 0 ? pad : 0;
      const maxR = this.boundingRadius + p;
      const dx = wx - this.body.x;
      const dy = wy - this.body.y;
      if (dx * dx + dy * dy > maxR * maxR) return false;
      const hull = this.getWorldHull();
      if (HB.Math.pointInPolygon(wx, wy, hull)) return true;
      if (p <= 0) return false;
      const cp = HB.Math.closestPointOnPolygon(wx, wy, hull, this._closestScratch);
      return cp.distSq <= p * p;
    }

    /**
     * Exact distance from world point (wx, wy) to the asteroid's polygon surface (0 if inside).
     * Optional `out` receives the closest surface point `{ x, y, inside }`.
     */
    distanceToPoint(wx, wy, out) {
      const hull = this.getWorldHull();
      const inside = HB.Math.pointInPolygon(wx, wy, hull);
      const cp = HB.Math.closestPointOnPolygon(wx, wy, hull, this._closestScratch);
      if (out) {
        out.x = inside ? wx : cp.x;
        out.y = inside ? wy : cp.y;
        out.inside = inside;
      }
      return inside ? 0 : Math.sqrt(cp.distSq);
    }

    /** Exact raycast against this asteroid's rotated polygon hull with bounding-circle broadphase. */
    raycast(ox, oy, dx, dy, maxDist, pad) {
      const p = pad > 0 ? pad : 0;
      const broadT = HB.Math.rayCircleIntersect(
        ox,
        oy,
        dx,
        dy,
        maxDist,
        this.body.x,
        this.body.y,
        this.boundingRadius + p
      );
      if (broadT === null) return null;
      return HB.Math.rayPolygonIntersect(ox, oy, dx, dy, maxDist, this.getWorldHull(), p);
    }

    /** Exact swept segment-vs-polygon test with bounding-circle broadphase. */
    intersectsSegment(x1, y1, x2, y2, pad) {
      const p = pad > 0 ? pad : 0;
      const broadR = this.boundingRadius + p;
      const dSq = HB.Math.pointToSegmentDistSq(this.body.x, this.body.y, x1, y1, x2, y2);
      if (dSq > broadR * broadR) return false;
      return HB.Math.segmentIntersectsPolygon(x1, y1, x2, y2, this.getWorldHull(), p);
    }

    getDamageFraction() {
      if (this.indestructible || !isFinite(this.maxHull) || this.maxHull <= 0) return 0;
      return HB.Math.clamp(1 - this.hull / this.maxHull, 0, 1);
    }

    update(dt, gravitySources) {
      if (!this.alive) return;
      if (this.hitFlashTimer > 0) {
        this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
      }
      this.body.integrate(dt, gravitySources);
    }

    /**
     * Resolve weapon impact against this asteroid.
     * - Monoliths are indestructible cover (0 damage, immovable).
     * - Fractured rocks & Split chunks take 1.5x from Kinetic/Explosive and 0.75x from Energy.
     * - When a Fractured rock reaches 0 hull, it splits cleanly ONCE into 2 drifting Split Chunks!
     * - When a Split Chunk reaches 0 hull, it shatters completely (splitChildren: null).
     */
    applyHit(hitInfo) {
      if (!this.alive) return null;

      const hitX = hitInfo.x !== undefined ? hitInfo.x : this.body.x;
      const hitY = hitInfo.y !== undefined ? hitInfo.y : this.body.y;
      const baseDamage = hitInfo.damage || 0;
      const weapon = hitInfo.weapon || null;
      const isContinuous = Boolean(hitInfo.continuous);

      // Apply physical knockback impulse to destructible rocks (especially light Split Chunks)
      if (!this.indestructible && (hitInfo.impulseX || hitInfo.impulseY)) {
        this.body.applyImpulse(hitInfo.impulseX || 0, hitInfo.impulseY || 0);
      }

      if (this.indestructible) {
        return {
          indestructible: true,
          damage: 0,
          destroyed: false,
          splitChildren: null,
          x: hitX,
          y: hitY
        };
      }

      // Strict combat law against rock: 1.5x Kinetic/Explosive, 0.75x Energy
      let mult = 1.0;
      if (weapon) {
        if (weapon.hullDamageMult !== undefined) {
          mult = weapon.hullDamageMult;
        } else if (weapon.damageType === 'energy') {
          mult = 0.75;
        } else {
          mult = 1.5;
        }
      }

      const rawDamage = baseDamage * mult;
      const finalDamage = isContinuous ? rawDamage : Math.max(1, Math.round(rawDamage));

      this.hull = Math.max(0, this.hull - finalDamage);
      if (!isContinuous) {
        this.hitFlashTimer = 0.09;
      } else if (this.hitFlashTimer <= 0.02) {
        this.hitFlashTimer = 0.04;
      }

      if (this.hull > 0) {
        return {
          indestructible: false,
          damage: finalDamage,
          multiplier: mult,
          destroyed: false,
          splitChildren: null,
          x: hitX,
          y: hitY
        };
      }

      // Destroyed!
      this.alive = false;
      let splitChildren = null;

      if (this.canSplit) {
        // Compute split axis perpendicular to impact direction
        let impactAngle = 0;
        if (hitInfo.dirX || hitInfo.dirY) {
          impactAngle = Math.atan2(hitInfo.dirY || 0, hitInfo.dirX || 1);
        } else {
          impactAngle = Math.atan2(this.body.y - hitY, this.body.x - hitX);
        }
        const perpAngle = impactAngle + Math.PI * 0.5;
        const px = Math.cos(perpAngle);
        const py = Math.sin(perpAngle);

        const childRadius = HB.Math.clamp(Math.round(this.radius * 0.55), 34, 52);
        const sepDist = childRadius * 1.05;
        const pushSpeed = 68;
        const chunkCount = (HB.Sprites && HB.Sprites.ASTEROID_VARIANT_COUNTS && HB.Sprites.ASTEROID_VARIANT_COUNTS.chunk) || 5;
        const baseVar = Math.abs(Math.floor(this.seed || 1)) % chunkCount;
        const varA = (baseVar % chunkCount) + 1;
        const varB = ((baseVar + 2) % chunkCount) + 1;

        const childA = new Asteroid({
          tier: 'chunk',
          variant: varA,
          canSplit: false,
          radius: childRadius,
          maxHull: 95,
          mass: 260,
          x: this.body.x + px * sepDist,
          y: this.body.y + py * sepDist,
          vx: this.body.vx + px * pushSpeed,
          vy: this.body.vy + py * pushSpeed,
          angularVelocity: 0.45,
          seed: (this.seed * 31 + 17) >>> 0
        });

        const childB = new Asteroid({
          tier: 'chunk',
          variant: varB,
          canSplit: false,
          radius: childRadius,
          maxHull: 95,
          mass: 260,
          x: this.body.x - px * sepDist,
          y: this.body.y - py * sepDist,
          vx: this.body.vx - px * pushSpeed,
          vy: this.body.vy - py * pushSpeed,
          angularVelocity: -0.45,
          seed: (this.seed * 67 + 91) >>> 0
        });

        splitChildren = [childA, childB];
      }

      return {
        indestructible: false,
        damage: finalDamage,
        multiplier: mult,
        destroyed: true,
        splitChildren,
        x: this.body.x,
        y: this.body.y
      };
    }
  }

  /**
   * Asteroid Raycast & Line-of-Sight Occlusion Helpers (exact rotated polygon hulls)
   */
  function raycastAsteroids(ox, oy, dx, dy, maxDist, asteroids, pad) {
    if (!asteroids || asteroids.length === 0) return null;
    let bestT = maxDist;
    let bestAst = null;
    const extraPad = pad > 0 ? pad : 0;

    for (let i = 0; i < asteroids.length; i++) {
      const ast = asteroids[i];
      if (!ast || !ast.alive) continue;
      const t =
        typeof ast.raycast === 'function'
          ? ast.raycast(ox, oy, dx, dy, bestT, extraPad)
          : HB.Math.rayCircleIntersect(ox, oy, dx, dy, bestT, ast.body.x, ast.body.y, ast.radius + extraPad);
      if (t !== null && t < bestT) {
        bestT = t;
        bestAst = ast;
      }
    }

    if (!bestAst) return null;
    return {
      asteroid: bestAst,
      t: bestT,
      x: ox + dx * bestT,
      y: oy + dy * bestT
    };
  }

  function segmentBlockedByAsteroid(x1, y1, x2, y2, asteroids, extraPad) {
    if (!asteroids || asteroids.length === 0) return null;
    const pad = extraPad || 0;
    for (let i = 0; i < asteroids.length; i++) {
      const ast = asteroids[i];
      if (!ast || !ast.alive) continue;
      if (typeof ast.intersectsSegment === 'function') {
        if (ast.intersectsSegment(x1, y1, x2, y2, pad)) return ast;
      } else {
        const r = ast.radius + pad;
        const dSq = HB.Math.pointToSegmentDistSq(ast.body.x, ast.body.y, x1, y1, x2, y2);
        if (dSq <= r * r) return ast;
      }
    }
    return null;
  }

  /** Deterministic shuffled variant dealer so fields showcase all 5 variants per tier before repeating */
  function createVariantDealer(tier, rand) {
    const count =
      (HB.Sprites && HB.Sprites.ASTEROID_VARIANT_COUNTS && HB.Sprites.ASTEROID_VARIANT_COUNTS[tier]) || 5;
    let bag = [];
    const refill = () => {
      bag = [];
      for (let i = 1; i <= count; i++) bag.push(i);
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        const tmp = bag[i];
        bag[i] = bag[j];
        bag[j] = tmp;
      }
    };
    return () => {
      if (bag.length === 0) refill();
      return bag.pop();
    };
  }

  /**
   * Balanced Asteroid Field Generator for both Skirmish Arenas and Convoy Escort Corridors.
   */
  const AsteroidFieldGenerator = {
    /**
     * Generate a balanced Skirmish Asteroid Field (~3,600m play zone):
     * - 3-5 Giant Monoliths (520-840m indestructible cover)
     * - 7-10 Destructible Fractured Rocks (220-370m 1-split cover)
     * - 10-14 Small Destructible Chunks (55-108m reference boulders)
     * Keeps spawn bubbles & direct center sightline fair and open.
     */
    generateSkirmishField(options) {
      const opts = options || {};
      const seed = opts.seed !== undefined ? opts.seed : Math.floor(HB.RNG.sim() * 1e9);
      const rand = createSeededRand(seed);
      const asteroids = [];
      const nextMonolithVar = createVariantDealer('monolith', rand);
      const nextFracturedVar = createVariantDealer('fractured', rand);
      const nextChunkVar = createVariantDealer('chunk', rand);

      const spawnZones = opts.spawnZones || [
        { x: -500, y: 0, clearRadius: 340 },
        { x: 500, y: 0, clearRadius: 340 }
      ];

      const isClear = (x, y, radius, minGap) => {
        const effR = radius * 1.32;
        // Keep direct central start sightline fair (narrow band between spawns)
        if (Math.abs(x) < 620 && Math.abs(y) < effR + 165) {
          return false;
        }
        // Keep spawn bubbles completely clear
        for (let i = 0; i < spawnZones.length; i++) {
          const z = spawnZones[i];
          const minD = z.clearRadius + effR;
          if (HB.Math.distSq(x, y, z.x, z.y) < minD * minD) return false;
        }
        // Keep generous Corvette-passable gaps between all asteroids
        for (let i = 0; i < asteroids.length; i++) {
          const a = asteroids[i];
          const aBound = a.boundingRadius || a.radius;
          const minD = aBound + effR + minGap;
          if (HB.Math.distSq(x, y, a.body.x, a.body.y) < minD * minD) return false;
        }
        return true;
      };

      // 1. Place 3-5 Monumental Monoliths (520-840m indestructible cover that shelters 1800px Cruisers)
      const monolithTarget = 3 + Math.floor(rand() * 3); // 3..5
      const anchorAngles = [
        Math.PI * 0.48,
        -Math.PI * 0.48,
        Math.PI * 0.19,
        -Math.PI * 0.81,
        Math.PI * 0.81
      ];
      for (let i = 0; i < monolithTarget; i++) {
        const radius = Math.round(520 + rand() * 320); // 520..840m
        let placed = false;
        for (let attempt = 0; attempt < 40; attempt++) {
          const baseA = anchorAngles[i % anchorAngles.length] + (rand() - 0.5) * 0.55;
          const dist = i < 2 ? 1550 + rand() * 950 : 2450 + rand() * 1950;
          const x = Math.cos(baseA) * dist;
          const y = Math.sin(baseA) * dist;
          if (isClear(x, y, radius, 720)) {
            asteroids.push(
              new Asteroid({
                tier: 'monolith',
                variant: nextMonolithVar(),
                radius,
                x,
                y,
                seed: Math.floor(rand() * 1e9)
              })
            );
            placed = true;
            break;
          }
        }
        void placed;
      }

      // 2. Place 7-10 Destructible Fractured Rocks (220-370m): Fighters/Corvettes/Frigates weave through; 1180m Cruisers blast lanes open!
      const fracturedTarget = 7 + Math.floor(rand() * 4); // 7..10
      for (let i = 0; i < fracturedTarget; i++) {
        const radius = Math.round(220 + rand() * 150); // 220..370m
        for (let attempt = 0; attempt < 50; attempt++) {
          const a = rand() * HB.Math.TWO_PI;
          const dist = 1050 + rand() * 3250;
          const x = Math.cos(a) * dist;
          const y = Math.sin(a) * dist;
          if (isClear(x, y, radius, 540)) {
            asteroids.push(
              new Asteroid({
                tier: 'fractured',
                variant: nextFracturedVar(),
                radius,
                x,
                y,
                seed: Math.floor(rand() * 1e9)
              })
            );
            break;
          }
        }
      }

      // 3. Scatter 10-14 Small Destructible Reference Boulders (55-108m): crisp Fighter-sized rocks drifting near giant monoliths so Cruisers feel truly massive
      const chunkTarget = 10 + Math.floor(rand() * 5); // 10..14
      for (let i = 0; i < chunkTarget; i++) {
        const radius = Math.round(55 + rand() * 53); // 55..108m
        const parent = asteroids.length > 0 ? asteroids[Math.floor(rand() * asteroids.length)] : null;
        for (let attempt = 0; attempt < 30; attempt++) {
          let x, y;
          if (parent && attempt < 20) {
            const ang = rand() * HB.Math.TWO_PI;
            const ringDist = (parent.boundingRadius || parent.radius) + radius * 1.4 + 160 + rand() * 440;
            x = parent.x + Math.cos(ang) * ringDist;
            y = parent.y + Math.sin(ang) * ringDist;
          } else {
            const a = rand() * HB.Math.TWO_PI;
            const dist = 950 + rand() * 3400;
            x = Math.cos(a) * dist;
            y = Math.sin(a) * dist;
          }
          if (isClear(x, y, radius, 120)) {
            asteroids.push(
              new Asteroid({
                tier: 'chunk',
                variant: nextChunkVar(),
                radius,
                x,
                y,
                vx: (rand() - 0.5) * 14,
                vy: (rand() - 0.5) * 14,
                seed: Math.floor(rand() * 1e9)
              })
            );
            break;
          }
        }
      }

      return asteroids;
    },

    /**
     * Generate a Convoy Corridor Asteroid Field framing the waypoint route:
     * - Keeps a clean central highway lane for the 3 Freighters to cruise through smoothly.
     * - Places flanking Giant Monoliths (ambush cover) & Corvette-sized Fractured Rocks along corridor sides.
     * - Keeps Convoy spawn area and Starbase safety perimeter completely clear.
     */
    generateConvoyField(waypoints, starbase, options) {
      const opts = options || {};
      const seed = opts.seed !== undefined ? opts.seed : Math.floor(HB.RNG.sim() * 1e9);
      const rand = createSeededRand(seed);
      const asteroids = [];
      const nextMonolithVar = createVariantDealer('monolith', rand);
      const nextFracturedVar = createVariantDealer('fractured', rand);

      if (!waypoints || waypoints.length < 2) return asteroids;

      const startPt = waypoints[0];
      const basePt = starbase || waypoints[waypoints.length - 1];
      const baseClearR = (starbase && starbase.safetyRadius ? starbase.safetyRadius : 260) + 460;
      const planets = opts.planets || [];

      // Helper: shortest distance from (x,y) to any segment of the convoy route polyline
      const distToRoute = (x, y) => {
        let minSq = Infinity;
        for (let i = 0; i < waypoints.length - 1; i++) {
          const dSq = HB.Math.pointToSegmentDistSq(
            x,
            y,
            waypoints[i].x,
            waypoints[i].y,
            waypoints[i + 1].x,
            waypoints[i + 1].y
          );
          if (dSq < minSq) minSq = dSq;
        }
        return Math.sqrt(minSq);
      };

      const isClear = (x, y, radius, lanePad, minGap) => {
        const effR = radius * 1.32;
        // Keep convoy launch staging area clear
        if (HB.Math.dist(x, y, startPt.x, startPt.y) < 780 + effR) return false;
        // Keep Starbase perimeter clear
        if (HB.Math.dist(x, y, basePt.x, basePt.y) < baseClearR + effR) return false;
        // Keep planet atmosphere & low surface clear when orbiting a planet
        for (let p = 0; p < planets.length; p++) {
          const pl = planets[p];
          const minPlanetR = (pl.atmosphereRadius || pl.radius + 280) + effR + 160;
          if (HB.Math.distSq(x, y, pl.x, pl.y) < minPlanetR * minPlanetR) return false;
        }
        // Keep central Freighter highway lane navigable
        if (distToRoute(x, y) < lanePad + effR) return false;
        // Keep gap between asteroids
        for (let i = 0; i < asteroids.length; i++) {
          const a = asteroids[i];
          const aBound = a.boundingRadius || a.radius;
          const minD = aBound + effR + minGap;
          if (HB.Math.distSq(x, y, a.body.x, a.body.y) < minD * minD) return false;
        }
        return true;
      };

      // Walk along route segments placing alternating ambush monoliths & fractured rocks
      for (let seg = 0; seg < waypoints.length - 1; seg++) {
        const p0 = waypoints[seg];
        const p1 = waypoints[seg + 1];
        const segLen = HB.Math.dist(p0.x, p0.y, p1.x, p1.y);
        const ux = (p1.x - p0.x) / Math.max(segLen, 1);
        const uy = (p1.y - p0.y) / Math.max(segLen, 1);
        const nx = -uy;
        const ny = ux;

        // Place ~1 monolith per ~2,200m of corridor + ~2 fractured rocks per ~1,050m
        const monolithSlices = Math.max(1, Math.round(segLen / 2200));
        for (let m = 0; m < monolithSlices; m++) {
          const t = (m + 0.35 + rand() * 0.35) / monolithSlices;
          const side = (seg + m) % 2 === 0 ? 1 : -1;
          const radius = Math.round(480 + rand() * 280);
          for (let attempt = 0; attempt < 18; attempt++) {
            const lateral = side * (720 + radius + rand() * 760);
            const x = p0.x + ux * (segLen * t) + nx * lateral;
            const y = p0.y + uy * (segLen * t) + ny * lateral;
            if (isClear(x, y, radius, 540, 480)) {
              const ast = new Asteroid({
                tier: 'monolith',
                variant: nextMonolithVar(),
                radius,
                x,
                y,
                seed: Math.floor(rand() * 1e9)
              });
              ast.inOrbitRing = planets.length > 0;
              asteroids.push(ast);
              break;
            }
          }
        }

        const rockSlices = Math.max(2, Math.round(segLen / 1050));
        for (let r = 0; r < rockSlices; r++) {
          const t = (r + 0.2 + rand() * 0.6) / rockSlices;
          const side = r % 2 === 0 ? -1 : 1;
          const radius = Math.round(210 + rand() * 130);
          for (let attempt = 0; attempt < 18; attempt++) {
            const lateral = side * (480 + radius + rand() * 820);
            const x = p0.x + ux * (segLen * t) + nx * lateral;
            const y = p0.y + uy * (segLen * t) + ny * lateral;
            if (isClear(x, y, radius, 440, 420)) {
              const ast = new Asteroid({
                tier: 'fractured',
                variant: nextFracturedVar(),
                radius,
                x,
                y,
                seed: Math.floor(rand() * 1e9)
              });
              ast.inOrbitRing = planets.length > 0;
              asteroids.push(ast);
              break;
            }
          }
        }
      }

      return asteroids;
    },

    /**
     * Generate a curated Orbital Asteroid Ring around a True-to-Scale Planet:
     * - Curves gracefully along the ~750–1,450m orbital altitude band (r = 3,950..4,650m).
     * - Mix of indestructible Giant Monoliths & 1-Split Fractured Rocks, clear of spawn bubbles
     *   and central starting sightline.
     */
    generateOrbitalRing(planet, options) {
      const opts = options || {};
      const seed = opts.seed !== undefined ? opts.seed : Math.floor(HB.RNG.sim() * 1e9);
      const rand = createSeededRand(seed);
      const asteroids = [];
      if (!planet) return asteroids;
      const nextMonolithVar = createVariantDealer('monolith', rand);
      const nextFracturedVar = createVariantDealer('fractured', rand);

      const spawnZones = opts.spawnZones || [
        { x: -540, y: 0, clearRadius: 360 },
        { x: 540, y: 0, clearRadius: 360 }
      ];

      const isClear = (x, y, radius, minGap) => {
        const effR = radius * 1.32;
        // Keep central low-orbit starting duel lane open
        if (Math.abs(x) < 760 && Math.abs(y) < effR + 190) {
          return false;
        }
        // Keep spawn bubbles completely clear
        for (let i = 0; i < spawnZones.length; i++) {
          const z = spawnZones[i];
          const minD = z.clearRadius + effR;
          if (HB.Math.distSq(x, y, z.x, z.y) < minD * minD) return false;
        }
        // Keep safely above upper atmosphere
        const minPlanetR = (planet.atmosphereRadius || planet.radius + 280) + effR + 160;
        if (HB.Math.distSq(x, y, planet.x, planet.y) < minPlanetR * minPlanetR) return false;

        // Keep generous warship-passable gaps between asteroids
        for (let i = 0; i < asteroids.length; i++) {
          const a = asteroids[i];
          const aBound = a.boundingRadius || a.radius;
          const minD = aBound + effR + minGap;
          if (HB.Math.distSq(x, y, a.body.x, a.body.y) < minD * minD) return false;
        }
        return true;
      };

      const lowR = planet.lowOrbitRadius || planet.radius + 5200;
      const lowAlt = Math.max(1600, lowR - planet.radius);
      const atmAlt = Math.max(400, (planet.atmosphereRadius || planet.radius + 1700) - planet.radius);
      const bandMinAlt = Math.max(atmAlt + 950, lowAlt - 1800);
      const bandMaxAlt = lowAlt + 3200;
      const arcRad = (meters) => meters / Math.max(lowR, 1);

      // Place 6 Giant Monoliths distributed around the 40km orbital ring (wide Dreadnought-passable gaps)
      const monolithAngles = [
        -Math.PI * 0.5 - arcRad(2400),
        -Math.PI * 0.5 + arcRad(2400),
        -Math.PI * 0.5 - arcRad(5800),
        -Math.PI * 0.5 + arcRad(5800),
        Math.PI * 0.18,
        Math.PI * 0.82
      ];
      for (let i = 0; i < monolithAngles.length; i++) {
        const radius = Math.round(520 + rand() * 300);
        for (let attempt = 0; attempt < 30; attempt++) {
          const ang = monolithAngles[i] + (rand() - 0.5) * arcRad(1400);
          const alt = bandMinAlt + rand() * (bandMaxAlt - bandMinAlt);
          const rOrb = planet.radius + alt;
          const x = planet.x + Math.cos(ang) * rOrb;
          const y = planet.y + Math.sin(ang) * rOrb;
          if (isClear(x, y, radius, 820)) {
            const ast = new Asteroid({
              tier: 'monolith',
              variant: nextMonolithVar(),
              radius,
              x,
              y,
              seed: Math.floor(rand() * 1e9)
            });
            ast.inOrbitRing = true;
            asteroids.push(ast);
            break;
          }
        }
      }

      // Place 14 Fractured 1-Split Rocks curving along the doubled Low-to-Mid orbital band
      const fracturedCount = 14;
      for (let i = 0; i < fracturedCount; i++) {
        const radius = Math.round(220 + rand() * 145);
        // Concentrate first 8 near northern orbital horizon for immediate tactical cover, rest around full ring
        const nearNorth = i < 8;
        for (let attempt = 0; attempt < 36; attempt++) {
          const ang = nearNorth
            ? -Math.PI * 0.5 + (rand() - 0.5) * arcRad(11000)
            : rand() * HB.Math.TWO_PI;
          const alt = bandMinAlt + rand() * (bandMaxAlt - bandMinAlt);
          const rOrb = planet.radius + alt;
          const x = planet.x + Math.cos(ang) * rOrb;
          const y = planet.y + Math.sin(ang) * rOrb;
          if (isClear(x, y, radius, 260)) {
            const ast = new Asteroid({
              tier: 'fractured',
              variant: nextFracturedVar(),
              radius,
              x,
              y,
              seed: Math.floor(rand() * 1e9)
            });
            ast.inOrbitRing = true;
            asteroids.push(ast);
            break;
          }
        }
      }

      return asteroids;
    },

    raycastAsteroids,
    segmentBlockedByAsteroid
  };

  HB.Asteroid = Asteroid;
  HB.AsteroidFieldGenerator = AsteroidFieldGenerator;
  HB.AsteroidUtils = {
    raycastAsteroids,
    segmentBlockedByAsteroid
  };
})(window);
