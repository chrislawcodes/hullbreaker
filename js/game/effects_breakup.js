(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  if (!HB.EffectsManager) return;
  const HullParts = HB.HullParts;
  const INK = HB.Palette.INK;

  const mixinMethods = {
    /** Multi-stage critical death cascade for Corvettes, Frigates, Destroyers, Cruisers & Freighters culminating in chunky split hulks */
    spawnCapitalDeathCascade(ship, spriteSnap, onFinalDetonate, attacker) {
      if (!ship) return;
      const isCruiser = ship.def.shipClass === 'Cruiser';
      const isDestroyer = ship.def.shipClass === 'Destroyer';
      const isFreighter = Boolean(ship.isFreighter || ship.def.shipClass === 'Freighter');
      const isFrigate = isCruiser || isDestroyer || ship.def.shipClass === 'Frigate' || ship.def.shipClass === 'Bastion';
      const duration = isCruiser ? 1.62 : isDestroyer ? 1.32 : isFrigate ? 1.18 : isFreighter ? 1.05 : 0.82;
      const drawSize =
        (spriteSnap && spriteSnap.size) ||
        (HB.Sprites && HB.Sprites.HULL_DRAW_SIZE && HB.Sprites.HULL_DRAW_SIZE[ship.def.id]) ||
        Math.round((ship.body.radius || 90) * 2.9);

      const detachedMap = {};
      if (ship.detachedParts) {
        const ks = Object.keys(ship.detachedParts);
        for (let i = 0; i < ks.length; i++) {
          if (ship.detachedParts[ks[i]]) detachedMap[ks[i]] = true;
        }
      }
      const shatteredMap = {};
      if (ship.shatteredParts) {
        const sk = Object.keys(ship.shatteredParts);
        for (let i = 0; i < sk.length; i++) {
          if (ship.shatteredParts[sk[i]]) shatteredMap[sk[i]] = true;
        }
      }

      const mountSnaps = HB.HullParts ? HB.HullParts.snapshotMounts(ship) : [];
      const layout = HB.HullParts
        ? HB.HullParts.getShipLayout(ship.def.id, ship.def.shipClass, ship.hullBreakSeed || 1, ship.factionId)
        : null;

      // Pick 1-2 still-attached outer chunks to shear off mid-cascade for dramatic progressive breakup!
      const midShearQueue = [];
      if (layout && (isCruiser || isFrigate || isFreighter)) {
        const detKeys = layout.detachableKeys || ['left', 'right', 'front', 'rear'];
        const candidates = detKeys.filter((k) => layout.parts[k] && !detachedMap[k]);
        const wantCount = isCruiser ? 2 : isDestroyer ? 2 : 1;
        for (let si = 0; si < wantCount && candidates.length > 0; si++) {
          const pickIdx = Math.floor(HB.RNG.vfx() * candidates.length);
          const pickKey = candidates.splice(pickIdx, 1)[0];
          midShearQueue.push({
            key: pickKey,
            atFrac: wantCount === 2 ? (si === 0 ? 0.34 : 0.68) : 0.48,
            done: false
          });
        }
      }

      const cascade = {
        x: ship.body.x,
        y: ship.body.y,
        vx: ship.body.vx * 0.68,
        vy: ship.body.vy * 0.68,
        angle: ship.body.angle,
        spin:
          (ship.body.angularVelocity || 0) * 0.52 +
          (HB.RNG.vfx() < 0.5 ? -1 : 1) * (isCruiser ? 0.14 : isDestroyer ? 0.22 : isFrigate ? 0.24 : 0.44),
        radius: ship.body.radius || (isCruiser ? 590 : isDestroyer ? 320 : isFrigate ? 212 : 92),
        scale: ship.def.scale || (isCruiser ? 22 : isDestroyer ? 11.7 : isFrigate ? 7.8 : 3.4),
        sourceShipId: ship.id || null,
        sourceTeam: ship.team || null,
        sourceAttacker: attacker && attacker !== ship ? attacker : null,
        shipDefId: ship.def.id,
        shipClass: ship.def.shipClass,
        factionId: ship.factionId || 'treaty',
        hullBreakSeed: ship.hullBreakSeed || 1,
        layout,
        detachedParts: detachedMap,
        shatteredParts: shatteredMap,
        midShearQueue,
        mounts: mountSnaps,
        spriteImg: spriteSnap && spriteSnap.img ? spriteSnap.img : null,
        spriteSize: drawSize,
        hullColor: (ship.colors && ship.colors.hull) || '#94a3b8',
        trimColor: (ship.colors && ship.colors.trim) || '#ff7043',
        elapsed: 0,
        duration,
        nextPopAt: 0.04,
        flashTimer: 0.14,
        popsDone: 0,
        onFinalDetonate: typeof onFinalDetonate === 'function' ? onFinalDetonate : null
      };
      this.deathCascades.push(cascade);
      // Immediate first rupture blast so the kill moment feels instantly responsive
      this.spawnHitBurst(
        ship.body.x,
        ship.body.y,
        HB.RNG.vfx() * HB.Math.TWO_PI,
        '#ffd166',
        isCruiser ? 26 : isDestroyer ? 22 : 18,
        isCruiser ? 110 : isDestroyer ? 84 : isFrigate ? 72 : 46
      );
    },

    /** Derive physical hitbox radius, mass, structural HP, and grace timers for a solid drifting hull chunk */
    _initChunkPhysics(chunk) {
      if (!chunk) return chunk;
      const half = (chunk.spriteSize || 120) * 0.5;
      const partDef = chunk.partDef || null;
      const isBite = Boolean(chunk.isBite);

      // Compute tight collision radius matching visible sprite polygon extents (clamped inside opaque hull bounds)
      if (chunk.hitRadius === undefined) {
        let computedR = Math.max(10, (chunk.radius || 40) * (isBite ? 0.24 : 0.34));
        if (partDef && Array.isArray(partDef.poly) && partDef.poly.length >= 3) {
          const cx = HB.Math.clamp(partDef.cx || 0, -0.82, 0.82);
          const cy = HB.Math.clamp(partDef.cy || 0, -0.82, 0.82);
          let distSum = 0;
          for (let i = 0; i < partDef.poly.length; i++) {
            const vx = HB.Math.clamp(partDef.poly[i][0], -0.85, 0.85);
            const vy = HB.Math.clamp(partDef.poly[i][1], -0.85, 0.85);
            distSum += Math.hypot(vx - cx, vy - cy);
          }
          const meanNormR = distSum / partDef.poly.length;
          computedR = meanNormR * half * (isBite ? 0.78 : 0.82);
        }
        chunk.hitRadius = HB.Math.clamp(computedR, 10, Math.max(14, half * 0.44));
      }

      const sc = chunk.shipClass || 'Corvette';
      const isCore = chunk.partKey === 'core_fore' || chunk.partKey === 'core_aft';
      if (chunk.mass === undefined) {
        let baseMass = 95;
        if (sc === 'Cruiser' || (chunk.radius || 0) >= 480) baseMass = 420;
        else if (sc === 'Destroyer') baseMass = 260;
        else if (sc === 'Frigate' || sc === 'Bastion') baseMass = 210;
        else if (sc === 'Freighter') baseMass = 90;
        else if (sc === 'Corvette') baseMass = 95;
        else if (sc === 'Bomber') baseMass = 64;
        else if (sc === 'Fighter') baseMass = 26;
        const sizeMult = isBite ? 0.48 : isCore ? 1.18 : 1.0;
        chunk.mass = Math.max(16, Math.round(baseMass * sizeMult));
      }
      chunk.invMass = chunk.mass > 0 ? 1 / chunk.mass : 0;

      if (chunk.maxHp === undefined) {
        let baseHp = 95;
        if (sc === 'Cruiser' || (chunk.radius || 0) >= 480) baseHp = 340;
        else if (sc === 'Destroyer') baseHp = 240;
        else if (sc === 'Frigate' || sc === 'Bastion') baseHp = 190;
        else if (sc === 'Freighter') baseHp = 95;
        else if (sc === 'Corvette') baseHp = 95;
        else if (sc === 'Bomber') baseHp = 48;
        else if (sc === 'Fighter') baseHp = 24;
        chunk.maxHp = Math.max(14, Math.round(baseHp * (isBite ? 0.52 : isCore ? 1.2 : 1.0)));
      }
      if (chunk.hp === undefined) {
        chunk.hp = chunk.maxHp;
      }

      if (chunk.ownerGraceTimer === undefined) {
        chunk.ownerGraceTimer = (chunk.radius || 0) >= 140 ? 1.15 : 0.85;
      }
      if (chunk.spawnGraceTimer === undefined) {
        chunk.spawnGraceTimer = 0.07;
      }
      if (!chunk.hitCooldowns) {
        chunk.hitCooldowns = Object.create(null);
      }
      if (chunk.hitFlashTimer === undefined) {
        chunk.hitFlashTimer = 0;
      }
      if (chunk.solidCutoffFrac === undefined) {
        chunk.solidCutoffFrac = 0.22;
      }
      return chunk;
    },

    /** Push a chunky broken hull section into the drifting hulks list with cap enforcement */
    _pushHullChunk(chunk) {
      this._initChunkPhysics(chunk);
      const maxHulks = 84;
      if (this.hulks.length >= maxHulks) {
        let oldestIdx = 0;
        let lowestFrac = 2;
        for (let i = 0; i < this.hulks.length; i++) {
          const f = this.hulks[i].life / Math.max(0.1, this.hulks[i].maxLife);
          if (f < lowestFrac) {
            lowestFrac = f;
            oldestIdx = i;
          }
        }
        this.hulks.splice(oldestIdx, 1);
      }
      this.hulks.push(chunk);
    },

    /** Shatter a damaged/slammed drifting hull chunk into flying steel plates, sparks, and a crunch ring */
    shatterHullChunk(index, impactX, impactY, audio, camera) {
      if (index < 0 || index >= this.hulks.length) return false;
      const h = this.hulks[index];
      this.hulks.splice(index, 1);
      if (!h) return false;

      const cx = impactX !== undefined && impactX !== null ? h.x * 0.65 + impactX * 0.35 : h.x;
      const cy = impactY !== undefined && impactY !== null ? h.y * 0.65 + impactY * 0.35 : h.y;
      const hitR = h.hitRadius || 28;
      const isHeavy = hitR >= 65;
      const blastR = HB.Math.clamp(hitR * 1.15, 22, 115);

      this.spawnHitBurst(cx, cy, HB.RNG.vfx() * HB.Math.TWO_PI, '#ff9f43', isHeavy ? 18 : 11, blastR);
      this.spawnRing(cx, cy, blastR * 0.18, blastR * 1.15, '#ffd166', 0.32, isHeavy ? 3.4 : 2.2);

      const shardCount = HB.Math.clamp(Math.round(hitR / 10) + 4, 6, 16);
      const szScale = HB.Math.clamp(hitR / 42, 0.7, 2.3);
      for (let i = 0; i < shardCount; i++) {
        const a = HB.RNG.vfx() * HB.Math.TWO_PI;
        const spd = HB.RNG.vfxRange(85, 240) * Math.min(1.6, 0.75 + szScale * 0.35);
        this.spawnParticle({
          x: cx + HB.RNG.vfxRange(-hitR * 0.32, hitR * 0.32),
          y: cy + HB.RNG.vfxRange(-hitR * 0.32, hitR * 0.32),
          vx: (h.vx || 0) * 0.55 + Math.cos(a) * spd,
          vy: (h.vy || 0) * 0.55 + Math.sin(a) * spd,
          drag: HB.RNG.vfxRange(0.75, 1.45),
          size: HB.RNG.vfxRange(3.6, 7.4) * szScale,
          endSize: 1.8,
          life: HB.RNG.vfxRange(0.55, 1.35),
          color: i % 3 === 0 ? h.trimColor || '#ff7043' : i % 2 === 0 ? h.hullColor || '#cbd5e1' : '#475569',
          strokeColor: INK,
          alpha: 0.96,
          shape: 'debris',
          angle: HB.RNG.vfx() * HB.Math.TWO_PI,
          spin: HB.RNG.vfxRange(-14, 14)
        });
      }

      if (audio && typeof audio.playExplosion === 'function') {
        audio.playExplosion(HB.Math.clamp(hitR / 95, 0.45, 1.35), cx, cy, camera);
      }
      return true;
    },

    /** Spawn a single chunky sheared-off side part flying off a still-living ship (or mid-cascade) */
    spawnDetachedHullPart(source, partKey, spriteSnap, impactX, impactY, attacker) {
      if (!source || !partKey || !HB.HullParts) return;
      const isShip = Boolean(source.body && source.def);
      const x = isShip ? source.body.x : source.x;
      const y = isShip ? source.body.y : source.y;
      const vx = isShip ? source.body.vx : source.vx || 0;
      const vy = isShip ? source.body.vy : source.vy || 0;
      const angle = isShip ? source.body.angle : source.angle || 0;
      const angVel = isShip ? source.body.angularVelocity || 0 : source.spin || 0;
      const defId = isShip ? source.def.id : source.shipDefId;
      const shipClass = isShip ? source.def.shipClass : source.shipClass;
      const radius = isShip ? source.body.radius : source.radius || 90;
      const sourceShipId = isShip ? source.id || null : source.sourceShipId || null;
      const sourceTeam = isShip ? source.team || null : source.sourceTeam || null;
      const sourceAttacker =
        attacker && attacker !== source ? attacker : !isShip ? source.sourceAttacker || null : null;
      const trimColor = isShip ? (source.colors && source.colors.trim) || '#ff7043' : source.trimColor || '#ff7043';
      const hullColor = isShip ? (source.colors && source.colors.hull) || '#94a3b8' : source.hullColor || '#94a3b8';
      const seed = source.hullBreakSeed || 1;
      const layout = source.layout || HB.HullParts.getShipLayout(defId, shipClass, seed, source.factionId);
      const partDef = layout && layout.parts ? layout.parts[partKey] : null;
      if (!partDef) return;

      const drawSize =
        (spriteSnap && spriteSnap.size) ||
        source.spriteSize ||
        (HB.Sprites && HB.Sprites.HULL_DRAW_SIZE && HB.Sprites.HULL_DRAW_SIZE[defId]) ||
        Math.round(radius * 2.8);
      const half = drawSize * 0.5;
      const spriteImg = (spriteSnap && spriteSnap.img) || source.spriteImg || null;

      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      // Part center of mass in local world units (shifted to origin of chunk so it spins around its own center!)
      const pivotLX = partDef.cx * half;
      const pivotLY = partDef.cy * half;
      const worldX = x + cosA * pivotLX - sinA * pivotLY;
      const worldY = y + sinA * pivotLX + cosA * pivotLY;

      // Outward shear direction in ship-local space
      const outLen = Math.max(0.01, Math.hypot(partDef.pushX, partDef.pushY));
      const locPushX = partDef.pushX / outLen;
      const locPushY = partDef.pushY / outLen;
      const wPushX = cosA * locPushX - sinA * locPushY;
      const wPushY = sinA * locPushX + cosA * locPushY;

      const isCruiser = shipClass === 'Cruiser';
      const isDestroyer = shipClass === 'Destroyer';
      const isFrigate = shipClass === 'Frigate';
      const isBomber = shipClass === 'Bomber';
      // Scale separation speed with actual hull half-size so large warships (Frigate 640px, Cruiser 1800px)
      // visibly kick detached flanks well clear of their own shield rings instead of hugging the hull!
      const sizeKick = HB.Math.clamp(half * 0.78, 85, 440);
      const sepSpeed = sizeKick * HB.RNG.vfxRange(0.86, 1.22);
      const spinMag = isCruiser
        ? HB.RNG.vfxRange(0.32, 0.65)
        : isDestroyer
          ? HB.RNG.vfxRange(0.48, 0.92)
          : isFrigate
            ? HB.RNG.vfxRange(0.58, 1.15)
            : isBomber
              ? HB.RNG.vfxRange(1.5, 3.0)
              : HB.RNG.vfxRange(0.75, 1.45);
      const partArc = (partDef && partDef.arc) || partKey;
      const spinSign =
        partArc === 'left' ? -1 : partArc === 'right' ? 1 : HB.RNG.vfx() < 0.5 ? -1 : 1;

      // Collect any mounts sitting physically on this sheared chunk
      const allMounts = isShip ? HB.HullParts.snapshotMounts(source) : source.mounts || [];
      const partMounts = HB.HullParts.filterMountsInPart(allMounts, partDef, half);

      const life = isCruiser ? 14.0 : isDestroyer ? 11.5 : isFrigate ? 11.0 : isBomber ? 5.6 : 7.8;
      this._pushHullChunk({
        x: worldX,
        y: worldY,
        vx: vx * 0.84 + wPushX * sepSpeed + HB.RNG.vfxRange(-18, 18),
        vy: vy * 0.84 + wPushY * sepSpeed + HB.RNG.vfxRange(-18, 18),
        angle,
        spin: angVel * 0.65 + spinSign * spinMag,
        drag: isCruiser ? 0.16 : isFrigate || isDestroyer ? 0.20 : 0.30,
        sourceShipId,
        sourceTeam,
        sourceAttacker,
        partKey,
        partDef,
        shattered: Boolean(source.shatteredParts && source.shatteredParts[partKey]),
        pivotLX,
        pivotLY,
        shipClass,
        spriteImg,
        spriteSize: drawSize,
        radius,
        hullColor,
        trimColor,
        mounts: partMounts,
        smokeTimer: HB.RNG.vfxRange(0.02, 0.08),
        sparkTimer: HB.RNG.vfxRange(0.08, 0.25),
        cookoffTimer: isCruiser || isFrigate || isDestroyer ? HB.RNG.vfxRange(0.75, 2.2) : -1,
        cookoffsLeft: isCruiser ? 2 : isFrigate || isDestroyer ? 1 : 0,
        heatLife: 4.2,
        maxHeatLife: 4.2,
        life,
        maxLife: life
      });

      // Explosive tear right along the fracture seam!
      const seamMidLX = partDef.seamMidX * half;
      const seamMidLY = partDef.seamMidY * half;
      const seamWX = impactX !== undefined && impactX !== null ? (x + cosA * seamMidLX - sinA * seamMidLY) * 0.65 + impactX * 0.35 : x + cosA * seamMidLX - sinA * seamMidLY;
      const seamWY = impactY !== undefined && impactY !== null ? (y + sinA * seamMidLX + cosA * seamMidLY) * 0.65 + impactY * 0.35 : y + sinA * seamMidLX + cosA * seamMidLY;
      const outAng = Math.atan2(wPushY, wPushX);
      const blastR = HB.Math.clamp(radius * 0.36, 26, 130);
      this.spawnHitBurst(seamWX, seamWY, outAng, '#ff8b38', isCruiser ? 22 : isFrigate || isDestroyer ? 18 : 14, blastR);
      this.spawnRing(seamWX, seamWY, blastR * 0.2, blastR * 1.15, '#ffd166', 0.36, isCruiser ? 4.2 : 2.8);

      // Extra chunky metal rivets/plates bursting from the sheared bulkhead seam
      const shardCount = isCruiser ? 10 : isFrigate || isDestroyer ? 8 : 6;
      for (let i = 0; i < shardCount; i++) {
        const a = outAng + HB.RNG.vfxRange(-1.15, 1.15);
        const spd = HB.RNG.vfxRange(sepSpeed * 0.85, sepSpeed * 2.25);
        this.spawnParticle({
          x: seamWX + HB.RNG.vfxRange(-blastR * 0.25, blastR * 0.25),
          y: seamWY + HB.RNG.vfxRange(-blastR * 0.25, blastR * 0.25),
          vx: vx * 0.55 + Math.cos(a) * spd,
          vy: vy * 0.55 + Math.sin(a) * spd,
          drag: HB.RNG.vfxRange(0.75, 1.35),
          size: HB.RNG.vfxRange(3.4, 6.8) * HB.Math.clamp(radius / 90, 0.75, 2.4),
          endSize: 2.0,
          life: HB.RNG.vfxRange(0.65, 1.45),
          color: i % 3 === 0 ? trimColor : i % 2 === 0 ? '#cbd5e1' : '#64748b',
          strokeColor: INK,
          alpha: 0.96,
          shape: 'debris',
          angle: HB.RNG.vfx() * HB.Math.TWO_PI,
          spin: HB.RNG.vfxRange(-12, 12)
        });
      }
    },

    /** Chunky armor-plate shatter burst when outer armor hits 0 on a side whose hull slabs all hold guns */
    spawnArmorBreachPlates(ship, arcKey, impactX, impactY) {
      if (!ship || !ship.body) return;
      const radius = ship.body.radius || 48;
      const hullColor = (ship.colors && ship.colors.hull) || '#cbd5e1';
      const trimColor = (ship.colors && ship.colors.trim) || '#38bdf8';
      const arcAngleOff =
        arcKey === 'left' ? -Math.PI * 0.5 : arcKey === 'right' ? Math.PI * 0.5 : arcKey === 'rear' ? Math.PI : 0;
      const outAng = ship.body.angle + arcAngleOff;
      const ox =
        impactX !== undefined && impactX !== null
          ? impactX
          : ship.body.x + Math.cos(outAng) * radius * 0.72;
      const oy =
        impactY !== undefined && impactY !== null
          ? impactY
          : ship.body.y + Math.sin(outAng) * radius * 0.72;
      const szScale = HB.Math.clamp(radius / 95, 0.75, 2.5);
      const count = ship.def.shipClass === 'Cruiser' ? 10 : ship.def.shipClass === 'Destroyer' || ship.def.shipClass === 'Frigate' ? 8 : 6;
      this.spawnRing(ox, oy, Math.max(8, radius * 0.12), Math.max(36, radius * 0.62), '#ff9f43', 0.30, 2.6);
      for (let i = 0; i < count; i++) {
        const a = outAng + HB.RNG.vfxRange(-0.95, 0.95);
        const spd = HB.RNG.vfxRange(110, 260) * HB.Math.clamp(radius / 110, 0.75, 2.0);
        this.spawnParticle({
          x: ox + HB.RNG.vfxRange(-radius * 0.18, radius * 0.18),
          y: oy + HB.RNG.vfxRange(-radius * 0.18, radius * 0.18),
          vx: (ship.body.vx || 0) * 0.6 + Math.cos(a) * spd,
          vy: (ship.body.vy || 0) * 0.6 + Math.sin(a) * spd,
          drag: HB.RNG.vfxRange(0.45, 0.95),
          size: HB.RNG.vfxRange(5.5, 10.5) * szScale,
          endSize: 3.2 * szScale,
          life: HB.RNG.vfxRange(1.2, 2.4),
          color: i % 3 === 0 ? trimColor : i % 2 === 0 ? hullColor : '#64748b',
          strokeColor: INK,
          alpha: 0.98,
          shape: 'debris',
          angle: HB.RNG.vfx() * HB.Math.TWO_PI,
          spin: HB.RNG.vfxRange(-10, 10)
        });
      }
    },

    /** Blast the exact sprite-clipped bite chunks off a shattered bow or stern without decapitating or stripping all engines */
    spawnShatteredProwDebris(ship, partKey, spriteSnap, impactX, impactY, attacker) {
      if (!ship || !ship.body || !HB.HullParts) return;
      const defId = ship.def.id;
      const shipClass = ship.def.shipClass;
      const layout = HB.HullParts.getShipLayout(defId, shipClass, ship.hullBreakSeed || 1, ship.factionId);
      const partDef = layout && layout.parts ? layout.parts[partKey] : null;
      if (!partDef) return;

      const drawSize =
        (spriteSnap && spriteSnap.size) ||
        (typeof ship.getHullDrawSize === 'function' ? ship.getHullDrawSize() : Math.round((ship.body.radius || 60) * 2.8));
      const half = drawSize * 0.5;
      const spriteImg = (spriteSnap && spriteSnap.img) || null;
      const radius = ship.body.radius || 60;
      const hullColor = (ship.colors && ship.colors.hull) || '#cbd5e1';
      const trimColor = (ship.colors && ship.colors.trim) || '#38bdf8';
      const sourceShipId = ship.id || null;
      const sourceTeam = ship.team || null;
      const sourceAttacker = attacker && attacker !== ship ? attacker : null;
      const cosA = Math.cos(ship.body.angle);
      const sinA = Math.sin(ship.body.angle);
      const isCruiser = shipClass === 'Cruiser';
      const isBig = isCruiser || shipClass === 'Destroyer' || shipClass === 'Frigate';
      const isRear = partDef.arc === 'rear';
      const sizeKick = HB.Math.clamp(half * 0.78, 95, 420);

      // Spawn the EXACT bite polygons carved out of the living ship silhouette so every missing piece physically tumbles away!
      const bites = HB.HullParts.getShatterBites(partDef);
      if (bites.length > 0) {
        const allMounts = HB.HullParts.snapshotMounts(ship);
        for (let i = 0; i < bites.length; i++) {
          const bite = bites[i];
          const pivotLX = (bite.cx || partDef.cx || 0) * half;
          const pivotLY = (bite.cy || partDef.cy || 0) * half;
          const wx = ship.body.x + cosA * pivotLX - sinA * pivotLY;
          const wy = ship.body.y + sinA * pivotLX + cosA * pivotLY;
          const pLen = Math.max(0.01, Math.hypot(bite.pushX || 1, bite.pushY || 0));
          const locPX = (bite.pushX || (isRear ? -1 : 1)) / pLen;
          const locPY = (bite.pushY || 0) / pLen;
          const wPushX = cosA * locPX - sinA * locPY;
          const wPushY = sinA * locPX + cosA * locPY;
          const sepSpd = sizeKick * HB.RNG.vfxRange(0.86, 1.26);
          const life = isCruiser ? 12.5 : isBig ? 9.8 : 7.0;
          const spinSign = (bite.pushY || 0) < 0 ? -1 : 1;

          this._pushHullChunk({
            x: wx,
            y: wy,
            vx: (ship.body.vx || 0) * 0.82 + wPushX * sepSpd + HB.RNG.vfxRange(-20, 20),
            vy: (ship.body.vy || 0) * 0.82 + wPushY * sepSpd + HB.RNG.vfxRange(-20, 20),
            angle: ship.body.angle,
            spin: (ship.body.angularVelocity || 0) * 0.55 + spinSign * HB.RNG.vfxRange(0.75, 1.75),
            drag: isCruiser ? 0.18 : isBig ? 0.22 : 0.30,
            sourceShipId,
            sourceTeam,
            sourceAttacker,
            isBite: true,
            partKey: bite.key || `${partKey}_bite_${i}`,
            partDef: bite,
            pivotLX,
            pivotLY,
            shipClass,
            spriteImg,
            spriteSize: drawSize,
            radius: radius * 0.55,
            hullColor,
            trimColor,
            mounts: HB.HullParts.filterMountsInPart(allMounts, bite, half),
            smokeTimer: HB.RNG.vfxRange(0.03, 0.10),
            sparkTimer: HB.RNG.vfxRange(0.08, 0.24),
            cookoffTimer: isBig ? HB.RNG.vfxRange(0.6, 1.8) : -1,
            cookoffsLeft: isBig ? 1 : 0,
            heatLife: isBig ? 4.4 : 3.4,
            maxHeatLife: isBig ? 4.4 : 3.4,
            life,
            maxLife: life
          });
        }
      } else {
        const baseCX = partDef.cx || (isRear ? -0.56 : 0.56);
        const baseCY = partDef.cy || 0;
        const dirX = isRear ? -1 : 1;
        const chunkDefs = [
          { ox: baseCX + dirX * 0.08, oy: baseCY - 0.16, r: 0.17, pushX: dirX * 0.82, pushY: -0.68 },
          { ox: baseCX + dirX * 0.08, oy: baseCY + 0.16, r: 0.17, pushX: dirX * 0.82, pushY: 0.68 }
        ];
        for (let i = 0; i < chunkDefs.length; i++) {
          const cd = chunkDefs[i];
          const poly = [];
          const sides = 6;
          for (let s = 0; s < sides; s++) {
            const ang = (s / sides) * HB.Math.TWO_PI;
            const rad = cd.r * HB.RNG.vfxRange(0.72, 1.18);
            poly.push([cd.ox + Math.cos(ang) * rad, cd.oy + Math.sin(ang) * rad]);
          }
          const pivotLX = cd.ox * half;
          const pivotLY = cd.oy * half;
          const wx = ship.body.x + cosA * pivotLX - sinA * pivotLY;
          const wy = ship.body.y + sinA * pivotLX + cosA * pivotLY;
          const wPushX = cosA * cd.pushX - sinA * cd.pushY;
          const wPushY = sinA * cd.pushX + cosA * cd.pushY;
          const sepSpd = sizeKick * HB.RNG.vfxRange(0.82, 1.25);
          const life = isCruiser ? 11.0 : isBig ? 8.5 : 6.2;

          this._pushHullChunk({
            x: wx,
            y: wy,
            vx: (ship.body.vx || 0) * 0.8 + wPushX * sepSpd + HB.RNG.vfxRange(-24, 24),
            vy: (ship.body.vy || 0) * 0.8 + wPushY * sepSpd + HB.RNG.vfxRange(-24, 24),
            angle: ship.body.angle,
            spin: (ship.body.angularVelocity || 0) * 0.5 + (i % 2 === 0 ? -1 : 1) * HB.RNG.vfxRange(1.1, 2.4),
            drag: 0.24,
            sourceShipId,
            sourceTeam,
            sourceAttacker,
            isBite: true,
            partKey: `${partKey}_plate_${i}`,
            partDef: {
              key: `${partKey}_plate_${i}`,
              arc: partDef.arc || 'front',
              poly,
              seam: [poly[0], poly[1], poly[2], poly[3]],
              cx: cd.ox,
              cy: cd.oy,
              seamMidX: cd.ox,
              seamMidY: cd.oy,
              pushX: cd.pushX,
              pushY: cd.pushY,
              ribs: []
            },
            pivotLX,
            pivotLY,
            shipClass,
            spriteImg,
            spriteSize: drawSize,
            radius: radius * 0.5,
            hullColor,
            trimColor,
            mounts: [],
            smokeTimer: HB.RNG.vfxRange(0.04, 0.12),
            sparkTimer: HB.RNG.vfxRange(0.10, 0.28),
            cookoffTimer: -1,
            cookoffsLeft: 0,
            heatLife: 3.6,
            maxHeatLife: 3.6,
            life,
            maxLife: life
          });
        }
      }

      // Explosive fracture burst right across the shattered bow or stern
      const baseCX = partDef.cx || (isRear ? -0.56 : 0.56);
      const baseCY = partDef.cy || 0;
      const partWX = ship.body.x + cosA * (baseCX * half) - sinA * (baseCY * half);
      const partWY = ship.body.y + sinA * (baseCX * half) + cosA * (baseCY * half);
      const fxX = impactX !== undefined && impactX !== null ? partWX * 0.6 + impactX * 0.4 : partWX;
      const fxY = impactY !== undefined && impactY !== null ? partWY * 0.6 + impactY * 0.4 : partWY;
      const blastR = HB.Math.clamp(radius * 0.38, 28, 125);
      const burstAngle = ship.body.angle + (isRear ? Math.PI : 0);
      this.spawnHitBurst(fxX, fxY, burstAngle, '#ff8b38', isCruiser ? 22 : isBig ? 18 : 14, blastR);
      this.spawnRing(fxX, fxY, blastR * 0.22, blastR * 1.15, '#ffd166', 0.36, isCruiser ? 4.0 : 2.8);

      const shardCount = isCruiser ? 12 : isBig ? 9 : 7;
      for (let i = 0; i < shardCount; i++) {
        const a = burstAngle + HB.RNG.vfxRange(-1.25, 1.25);
        const spd = HB.RNG.vfxRange(sizeKick * 0.8, sizeKick * 2.1);
        this.spawnParticle({
          x: fxX + HB.RNG.vfxRange(-blastR * 0.3, blastR * 0.3),
          y: fxY + HB.RNG.vfxRange(-blastR * 0.3, blastR * 0.3),
          vx: (ship.body.vx || 0) * 0.55 + Math.cos(a) * spd,
          vy: (ship.body.vy || 0) * 0.55 + Math.sin(a) * spd,
          drag: HB.RNG.vfxRange(0.7, 1.3),
          size: HB.RNG.vfxRange(3.6, 7.2) * HB.Math.clamp(radius / 90, 0.75, 2.3),
          endSize: 2.0,
          life: HB.RNG.vfxRange(0.7, 1.5),
          color: i % 3 === 0 ? trimColor : i % 2 === 0 ? hullColor : '#475569',
          strokeColor: INK,
          alpha: 0.96,
          shape: 'debris',
          angle: HB.RNG.vfx() * HB.Math.TWO_PI,
          spin: HB.RNG.vfxRange(-12, 12)
        });
      }
    },

    /** Immediate chunky breakup for Fighters, Bombers, Orbital Satellites & non-cascade ships */
    spawnDirectShipBreakup(ship, spriteSnap, attacker) {
      if (!ship || !HB.HullParts) return;
      const defId = ship.def.id;
      const shipClass = ship.def.shipClass;
      const layout = HB.HullParts.getShipLayout(defId, shipClass, ship.hullBreakSeed || 1, ship.factionId);
      if (!layout || !layout.parts) return;

      const drawSize =
        (spriteSnap && spriteSnap.size) ||
        (HB.Sprites && HB.Sprites.HULL_DRAW_SIZE && HB.Sprites.HULL_DRAW_SIZE[defId]) ||
        Math.round((ship.body.radius || 24) * 3.4);
      const half = drawSize * 0.5;
      const spriteImg = (spriteSnap && spriteSnap.img) || null;
      const sourceShipId = ship.id || null;
      const sourceTeam = ship.team || null;
      const sourceAttacker = attacker && attacker !== ship ? attacker : null;
      const cosA = Math.cos(ship.body.angle);
      const sinA = Math.sin(ship.body.angle);
      const isFighter = shipClass === 'Fighter';
      const isBomber = shipClass === 'Bomber';
      const isBase = Boolean(ship.isOrbitalBase);
      const allMounts = HB.HullParts.snapshotMounts(ship);

      const partKeys = layout.allKeys || Object.keys(layout.parts);
      for (let i = 0; i < partKeys.length; i++) {
        const key = partKeys[i];
        // Skip any wing/part that already flew off earlier in the fight!
        if (ship.detachedParts && ship.detachedParts[key]) continue;
        const partDef = layout.parts[key];
        if (!partDef) continue;

        const pivotLX = partDef.cx * half;
        const pivotLY = partDef.cy * half;
        const wx = ship.body.x + cosA * pivotLX - sinA * pivotLY;
        const wy = ship.body.y + sinA * pivotLX + cosA * pivotLY;

        const outLen = Math.max(0.01, Math.hypot(partDef.pushX, partDef.pushY));
        const wPushX = cosA * (partDef.pushX / outLen) - sinA * (partDef.pushY / outLen);
        const wPushY = sinA * (partDef.pushX / outLen) + cosA * (partDef.pushY / outLen);

        const sepSpeed = isFighter
          ? HB.RNG.vfxRange(105, 185)
          : isBomber
            ? HB.RNG.vfxRange(105, 175)
            : isBase
              ? HB.RNG.vfxRange(Math.max(110, half * 0.42), Math.max(190, half * 0.68))
              : HB.RNG.vfxRange(95, 165);
        const spinMag = isFighter
          ? HB.RNG.vfxRange(2.4, 5.6)
          : isBomber
            ? HB.RNG.vfxRange(1.5, 3.4)
            : isBase
              ? HB.RNG.vfxRange(0.25, 0.62)
              : HB.RNG.vfxRange(0.9, 2.1);
        const spinSign = (i % 2 === 0 ? -1 : 1) * (partDef.pushY < 0 ? 1 : -1);
        const life = isFighter
          ? HB.RNG.vfxRange(3.4, 4.6)
          : isBomber
            ? HB.RNG.vfxRange(4.4, 5.8)
            : isBase
              ? HB.RNG.vfxRange(8.5, 11.5)
              : HB.RNG.vfxRange(5.0, 6.8);

        this._pushHullChunk({
          x: wx,
          y: wy,
          vx: ship.body.vx * 0.78 + wPushX * sepSpeed + HB.RNG.vfxRange(-26, 26),
          vy: ship.body.vy * 0.78 + wPushY * sepSpeed + HB.RNG.vfxRange(-26, 26),
          angle: ship.body.angle,
          spin: (ship.body.angularVelocity || 0) * 0.45 + spinSign * spinMag,
          drag: isFighter ? 0.50 : isBomber ? 0.40 : 0.22,
          sourceShipId,
          sourceTeam,
          sourceAttacker,
          partKey: key,
          partDef,
          shattered: Boolean(ship.shatteredParts && ship.shatteredParts[key]),
          pivotLX,
          pivotLY,
          shipClass,
          spriteImg,
          spriteSize: drawSize,
          radius: ship.body.radius || 22,
          hullColor: (ship.colors && ship.colors.hull) || '#cbd5e1',
          trimColor: (ship.colors && ship.colors.trim) || '#ff7043',
          mounts: HB.HullParts.filterMountsInPart(allMounts, partDef, half),
          smokeTimer: HB.RNG.vfxRange(0.02, 0.10),
          sparkTimer: HB.RNG.vfxRange(0.08, 0.28),
          cookoffTimer: isBase ? HB.RNG.vfxRange(0.8, 2.4) : -1,
          cookoffsLeft: isBase ? 2 : 0,
          heatLife: isFighter ? 2.4 : 3.4,
          maxHeatLife: isFighter ? 2.4 : 3.4,
          life,
          maxLife: life
        });
      }
    },

    _spawnSplitHulksFromCascade(c) {
      const isCruiser = c.shipClass === 'Cruiser';
      const isDestroyer = c.shipClass === 'Destroyer';
      const isFrigate =
        isCruiser || isDestroyer || c.shipClass === 'Frigate' || c.shipClass === 'Bastion';
      const isFreighter = c.shipClass === 'Freighter';
      const layout =
        c.layout ||
        (HB.HullParts ? HB.HullParts.getShipLayout(c.shipDefId, c.shipClass, c.hullBreakSeed || 1, c.factionId) : null);

      const cosA = Math.cos(c.angle);
      const sinA = Math.sin(c.angle);
      const half = (c.spriteSize || 280) * 0.5;
      // Scale separation impulse with real world half-size so Frigate (640px) & Cruiser (1800px) chunks
      // visibly blast clear of the detonation fireball instead of overlapping in place!
      const sepBase = HB.Math.clamp(half * 0.72, 115, 395);
      const baseLife = isCruiser ? 14.2 : isDestroyer ? 11.5 : isFrigate ? 11.0 : isFreighter ? 9.0 : 7.8;

      if (layout && layout.parts) {
        const partKeys = layout.allKeys || Object.keys(layout.parts);
        for (let i = 0; i < partKeys.length; i++) {
          const key = partKeys[i];
          // Do NOT respawn parts that already sheared off mid-combat or mid-cascade!
          if (c.detachedParts && c.detachedParts[key]) continue;
          const partDef = layout.parts[key];
          if (!partDef) continue;

          const pivotLX = partDef.cx * half;
          const pivotLY = partDef.cy * half;
          const wx = c.x + cosA * pivotLX - sinA * pivotLY;
          const wy = c.y + sinA * pivotLX + cosA * pivotLY;

          const outLen = Math.max(0.01, Math.hypot(partDef.pushX, partDef.pushY));
          const wPushX = cosA * (partDef.pushX / outLen) - sinA * (partDef.pushY / outLen);
          const wPushY = sinA * (partDef.pushX / outLen) + cosA * (partDef.pushY / outLen);

          const isCore = key === 'core_fore' || key === 'core_aft';
          const spdMult = (isCore ? 0.68 : 1.12) * HB.RNG.vfxRange(0.86, 1.24);
          const spinBase = isCruiser ? 0.42 : isDestroyer ? 0.62 : isFrigate ? 0.72 : 0.95;
          const spinSign =
            key === 'left' || key === 'core_fore'
              ? -1
              : key === 'right' || key === 'core_aft'
                ? 1
                : i % 2 === 0
                  ? -1
                  : 1;
          const life = baseLife * HB.RNG.vfxRange(0.88, 1.14);

          this._pushHullChunk({
            x: wx,
            y: wy,
            vx: c.vx * 0.76 + wPushX * sepBase * spdMult + HB.RNG.vfxRange(-18, 18),
            vy: c.vy * 0.76 + wPushY * sepBase * spdMult + HB.RNG.vfxRange(-18, 18),
            angle: c.angle,
            spin: c.spin * 0.7 + spinSign * spinBase * HB.RNG.vfxRange(0.68, 1.35) * (isCore ? 0.72 : 1.15),
            drag: isCruiser ? 0.15 : isFrigate || isDestroyer ? 0.20 : 0.28,
            sourceShipId: c.sourceShipId || null,
            sourceTeam: c.sourceTeam || null,
            sourceAttacker: c.sourceAttacker || null,
            partKey: key,
            partDef,
            shattered: Boolean(c.shatteredParts && c.shatteredParts[key]),
            pivotLX,
            pivotLY,
            shipClass: c.shipClass,
            spriteImg: c.spriteImg,
            spriteSize: c.spriteSize,
            radius: c.radius,
            hullColor: c.hullColor,
            trimColor: c.trimColor,
            mounts: HB.HullParts.filterMountsInPart(c.mounts || [], partDef, half),
            smokeTimer: HB.RNG.vfxRange(0, 0.14),
            sparkTimer: HB.RNG.vfxRange(0.08, 0.35),
            cookoffTimer: isCruiser || isFrigate || isDestroyer ? HB.RNG.vfxRange(0.55, 2.4) : -1,
            cookoffsLeft: isCruiser ? (isCore ? 3 : 2) : isFrigate || isDestroyer ? 1 : 0,
            heatLife: isCruiser ? 5.6 : 4.4,
            maxHeatLife: isCruiser ? 5.6 : 4.4,
            life,
            maxLife: life
          });
        }
      }
    },

    /** Advance active capital death cascades, mid-cascade chunk shears, and drifting split hulks */
    _updateDeathCascadesAndHulks(dt, audio, camera) {
      for (let i = this.deathCascades.length - 1; i >= 0; i--) {
        const c = this.deathCascades[i];
        c.elapsed += dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.vx *= Math.exp(-0.85 * dt);
        c.vy *= Math.exp(-0.85 * dt);
        c.angle += c.spin * dt;
        if (c.flashTimer > 0) c.flashTimer = Math.max(0, c.flashTimer - dt);

        // Mid-cascade progressive chunk shears: blow 1-2 outer sections off before final reactor split!
        if (Array.isArray(c.midShearQueue)) {
          for (let mq = 0; mq < c.midShearQueue.length; mq++) {
            const item = c.midShearQueue[mq];
            if (item && !item.done && c.elapsed >= c.duration * item.atFrac) {
              item.done = true;
              c.detachedParts[item.key] = true;
              c.flashTimer = 0.11;
              this.spawnDetachedHullPart(c, item.key, null);
              if (audio && typeof audio.playHullShear === 'function') {
                audio.playHullShear(c.scale * 0.55, c.x, c.y, camera);
              } else if (audio && typeof audio.playExplosion === 'function') {
                audio.playExplosion(Math.max(0.85, c.scale * 0.4), c.x, c.y, camera);
              }
              if (camera && typeof camera.addShake === 'function') {
                camera.addShake(c.shipClass === 'Cruiser' ? 0.36 : 0.24);
              }
            }
          }
        }

        if (c.elapsed >= c.nextPopAt && c.elapsed < c.duration) {
          const isFrig =
            c.shipClass === 'Cruiser' || c.shipClass === 'Destroyer' || c.shipClass === 'Frigate' || c.shipClass === 'Bastion';
          c.nextPopAt = c.elapsed + (isFrig ? HB.RNG.vfxRange(0.14, 0.21) : HB.RNG.vfxRange(0.13, 0.19));
          c.popsDone += 1;
          c.flashTimer = 0.085;
          const lx = HB.RNG.vfxRange(-c.radius * 0.68, c.radius * 0.68);
          const ly = HB.RNG.vfxRange(-c.radius * 0.32, c.radius * 0.32);
          const cosA = Math.cos(c.angle);
          const sinA = Math.sin(c.angle);
          const px = c.x + cosA * lx - sinA * ly;
          const py = c.y + sinA * lx + cosA * ly;
          this.spawnHitBurst(px, py, HB.RNG.vfx() * HB.Math.TWO_PI, '#ff9f43', isFrig ? 16 : 12, isFrig ? 52 : 32);
          this.spawnParticle({
            x: px,
            y: py,
            vx: c.vx * 0.4 + HB.RNG.vfxRange(-40, 40),
            vy: c.vy * 0.4 + HB.RNG.vfxRange(-40, 40),
            drag: 2.2,
            size: isFrig ? HB.RNG.vfxRange(16, 28) : HB.RNG.vfxRange(10, 18),
            endSize: isFrig ? 38 : 24,
            life: HB.RNG.vfxRange(0.42, 0.72),
            color: c.popsDone % 2 === 0 ? '#ff8b38' : '#ef4b3c',
            coreColor: '#fff3c4',
            strokeColor: '#0b0e16',
            alpha: 0.94,
            shape: 'cel_puff'
          });
          if (audio && typeof audio.playExplosion === 'function') {
            audio.playExplosion(Math.max(0.8, c.scale * 0.35), px, py, camera);
          }
          if (camera && typeof camera.addShake === 'function') {
            camera.addShake(isFrig ? 0.18 : 0.12);
          }
        }

        if (c.elapsed >= c.duration) {
          this.deathCascades.splice(i, 1);
          this.spawnShipExplosion(c.x, c.y, c.trimColor, Math.min(6.0, c.scale * 0.65 + 1.0));
          this.spawnRing(c.x, c.y, c.radius * 0.35, c.radius * 1.9, '#fffaf0', 0.55, 5.2);
          this._spawnSplitHulksFromCascade(c);
          if (audio && typeof audio.playExplosion === 'function') {
            audio.playExplosion(c.scale * 1.15, c.x, c.y, camera);
          }
          if (c.onFinalDetonate) {
            c.onFinalDetonate(c);
          }
        }
      }

      for (let i = this.hulks.length - 1; i >= 0; i--) {
        const h = this.hulks[i];
        h.life -= dt;
        if (h.life <= 0) {
          this.hulks.splice(i, 1);
          continue;
        }
        if (h.heatLife > 0) {
          h.heatLife = Math.max(0, h.heatLife - dt);
        }
        if (h.ownerGraceTimer > 0) {
          h.ownerGraceTimer = Math.max(0, h.ownerGraceTimer - dt);
        }
        if (h.spawnGraceTimer > 0) {
          h.spawnGraceTimer = Math.max(0, h.spawnGraceTimer - dt);
        }
        if (h.hitFlashTimer > 0) {
          h.hitFlashTimer = Math.max(0, h.hitFlashTimer - dt);
        }
        if (h.hitCooldowns) {
          for (const shipKey in h.hitCooldowns) {
            const rem = h.hitCooldowns[shipKey] - dt;
            if (rem <= 0) {
              delete h.hitCooldowns[shipKey];
            } else {
              h.hitCooldowns[shipKey] = rem;
            }
          }
        }
        const damp = Math.exp(-(h.drag !== undefined ? h.drag : 0.32) * dt);
        h.vx *= damp;
        h.vy *= damp;
        h.x += h.vx * dt;
        h.y += h.vy * dt;
        h.angle += h.spin * dt;
        h.spin *= Math.exp(-0.08 * dt);

        // Compute world position of the exposed fracture seam for authentic smoke/spark venting
        const half = (h.spriteSize || 120) * 0.5;
        const seamOffLX = h.partDef ? h.partDef.seamMidX * half - (h.pivotLX || 0) : 0;
        const seamOffLY = h.partDef ? h.partDef.seamMidY * half - (h.pivotLY || 0) : 0;
        const cosA = Math.cos(h.angle);
        const sinA = Math.sin(h.angle);
        const seamWX = h.x + cosA * seamOffLX - sinA * seamOffLY;
        const seamWY = h.y + sinA * seamOffLX + cosA * seamOffLY;
        const sizeScale = HB.Math.clamp(half / 120, 0.42, 3.2);
        const lifeFrac = HB.Math.clamp(h.life / Math.max(0.1, h.maxLife), 0, 1);

        h.smokeTimer -= dt;
        if (h.smokeTimer <= 0 && h.life > 0.7) {
          h.smokeTimer = h.shipClass === 'Fighter' ? 0.19 : h.shipClass === 'Cruiser' ? 0.13 : 0.16;
          const jitter = 10 * sizeScale;
          const isHot = (h.heatLife || 0) > 0.35;
          this.spawnParticle({
            x: seamWX + HB.RNG.vfxRange(-jitter, jitter),
            y: seamWY + HB.RNG.vfxRange(-jitter, jitter),
            vx: h.vx * 0.25 + HB.RNG.vfxRange(-22, 22),
            vy: h.vy * 0.25 + HB.RNG.vfxRange(-22, 22),
            drag: 1.5,
            size: HB.RNG.vfxRange(5.5, 10.5) * Math.min(2.4, sizeScale),
            endSize: HB.RNG.vfxRange(12, 20) * Math.min(2.4, sizeScale),
            life: HB.RNG.vfxRange(0.55, 0.92),
            color: isHot ? '#3c3d49' : '#2a2e38',
            coreColor: isHot ? '#ff8a4c' : '#586070',
            strokeColor: INK,
            alpha: (isHot ? 0.52 : 0.34) * lifeFrac,
            shape: 'cel_puff'
          });
        }

        if (h.sparkTimer !== undefined) {
          h.sparkTimer -= dt;
          if (h.sparkTimer <= 0 && (h.heatLife || 0) > 0.15 && h.life > 0.8) {
            h.sparkTimer = HB.RNG.vfxRange(0.18, 0.45);
            const a = HB.RNG.vfx() * HB.Math.TWO_PI;
            const spd = HB.RNG.vfxRange(35, 115) * Math.min(1.8, sizeScale);
            this.spawnParticle({
              x: seamWX,
              y: seamWY,
              vx: h.vx * 0.45 + Math.cos(a) * spd,
              vy: h.vy * 0.45 + Math.sin(a) * spd,
              drag: 2.6,
              size: HB.RNG.vfxRange(1.8, 3.6) * Math.min(1.8, sizeScale),
              endSize: 0.35,
              life: HB.RNG.vfxRange(0.22, 0.45),
              color: HB.RNG.vfx() < 0.35 ? '#fff5cc' : '#ff9442',
              alpha: 0.92 * lifeFrac,
              shape: 'spark',
              additive: true
            });
          }
        }

        // Secondary ammunition/conduit cook-off pops on drifting capital slabs
        if (h.cookoffsLeft > 0 && h.cookoffTimer !== undefined) {
          h.cookoffTimer -= dt;
          if (h.cookoffTimer <= 0 && h.life > 1.2) {
            h.cookoffsLeft -= 1;
            h.cookoffTimer = HB.RNG.vfxRange(1.1, 2.8);
            h.heatLife = Math.min(h.maxHeatLife || 4.0, (h.heatLife || 0) + 1.1);
            const popR = HB.Math.clamp(half * 0.22, 20, 72);
            this.spawnHitBurst(seamWX, seamWY, HB.RNG.vfx() * HB.Math.TWO_PI, '#ff8b38', 10, popR);
            if (audio && typeof audio.playExplosion === 'function') {
              audio.playExplosion(0.65, seamWX, seamWY, camera);
            }
          }
        }
      }
    }
  };

  Object.assign(HB.EffectsManager.prototype, mixinMethods);
})(window);
