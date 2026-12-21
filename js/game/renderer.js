(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  /**
   * 2D Canvas Renderer for Hullbreaker.
   * Built around true world-space coordinates, zoom-adaptive multi-scale parallax grid,
   * readable geometric warship hulls, directional shield/armor arcs, and off-screen telemetry.
   */
  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false }) || canvas.getContext('2d');
      this.dpr = 1;
      this.scaleX = 1;
      this.scaleY = 1;
      this.width = 1280;
      this.height = 720;
      this._currentZoom = 1;
      this._bgCache = null;
      this._flashCanvas = null;
      this._flashCtx = null;
      this._lastLockedTargetId = null;
      this._lockAcquireAt = 0;

      // Pre-seeded deterministic 1984 OVA cel parallax star layers (tinted starlight + hero 4-point glints)
      this.starLayers = [
        this._createStarLayer(74, 0.06, 0.9, 1.5, 'rgba(182, 206, 240, 0.34)', 0.05),
        this._createStarLayer(58, 0.16, 1.1, 2.0, 'rgba(220, 236, 255, 0.52)', 0.11),
        this._createStarLayer(32, 0.3, 1.4, 2.5, 'rgba(246, 250, 255, 0.78)', 0.22)
      ];
    }

    _createStarLayer(count, parallax, minSize, maxSize, color, glintChance) {
      const tileSize = 1400;
      const stars = [];
      const tints = ['#dbeafe', '#f8fafc', '#bae6fd', '#fde68a', '#e0e7ff'];
      let seed = Math.floor(parallax * 100000) + count * 97;
      const nextRand = () => {
        seed = (seed * 1664525 + 1013904223) % 4294967296;
        return seed / 4294967296;
      };
      for (let i = 0; i < count; i++) {
        const size = minSize + nextRand() * (maxSize - minSize);
        const glint = nextRand() < (glintChance || 0);
        const tint = tints[Math.floor(nextRand() * tints.length)];
        const phase = nextRand() * HB.Math.TWO_PI;
        stars.push({
          x: nextRand() * tileSize,
          y: nextRand() * tileSize,
          size,
          glint,
          tint,
          phase
        });
      }
      return { parallax, tileSize, color, stars };
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      const rawW = Math.max(1, rect.width || this.width || 1280);
      const rawH = Math.max(1, rect.height || this.height || 720);
      // True native Retina up to 2x (caps 3x mobile/zoom fill-rate while guaranteeing full Retina crispness)
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = rawW;
      this.height = rawH;

      const targetW = Math.max(1, Math.round(rawW * this.dpr));
      const targetH = Math.max(1, Math.round(rawH * this.dpr));

      if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
        this.canvas.width = targetW;
        this.canvas.height = targetH;
        this._bgCache = null;
      }
      this.scaleX = targetW / rawW;
      this.scaleY = targetH / rawH;
      this.ctx.setTransform(this.scaleX, 0, 0, this.scaleY, 0, 0);
    }

    /** Bake a clean offscreen snapshot of procedural warships (e.g. Destroyer) for chunky breakup & detached parts */
    _getProceduralHullSnapshot(ship) {
      if (!ship || !ship.def || typeof document === 'undefined') return null;
      const defId = ship.def.id;
      const fid =
        ship.factionId ||
        (ship.def && ship.def.factionId) ||
        (ship.team === 'player' ? 'treaty' : ship.team === 'union' ? 'union' : 'concord');
      const cacheKey = `${defId}_${fid}`;
      if (!this._procHullCache) this._procHullCache = {};
      const drawSize = typeof ship.getHullDrawSize === 'function' ? ship.getHullDrawSize() : Math.round((ship.body.radius || 120) * 2.3);
      if (this._procHullCache[cacheKey]) {
        return { img: this._procHullCache[cacheKey], size: drawSize, key: cacheKey };
      }

      const px = 384;
      const c = document.createElement('canvas');
      c.width = px;
      c.height = px;
      const cctx = c.getContext && c.getContext('2d');
      if (!cctx) return null;

      cctx.save();
      cctx.translate(px * 0.5, px * 0.5);
      if (ship.def.shipClass === 'Destroyer') {
        const halfUnscaled = 138;
        const s = (px * 0.5) / halfUnscaled;
        cctx.scale(s, s);
        const mockShip = {
          def: Object.assign({}, ship.def, { radius: 120 }),
          body: { radius: 120, angle: 0 },
          factionId: fid,
          team: ship.team,
          colors: ship.colors,
          hitFlashTimer: 0,
          recoilVisual: 0,
          cloaked: false,
          hasDetachedParts: false,
          _skipThrusters: true,
          _isBlueprint: true,
          weapons: []
        };
        this._drawDestroyerHull(cctx, mockShip);
      } else {
        // Generic procedural fallback for orbital bases / satellites without PNG sprite
        const r = px * 0.36;
        cctx.fillStyle = '#253244';
        cctx.strokeStyle = '#090d16';
        cctx.lineWidth = 4;
        cctx.beginPath();
        cctx.arc(0, 0, r, 0, HB.Math.TWO_PI);
        cctx.fill();
        cctx.stroke();
        cctx.strokeStyle = (ship.colors && ship.colors.trim) || '#ff7043';
        cctx.lineWidth = 3;
        cctx.beginPath();
        cctx.arc(0, 0, r * 0.7, 0, HB.Math.TWO_PI);
        cctx.stroke();
      }
      cctx.restore();
      this._procHullCache[cacheKey] = c;
      return { img: c, size: drawSize, key: cacheKey };
    }

    /** Capture active ship sprite (or baked procedural hull) + true world draw size for chunky breakup & detached parts */
    getShipSpriteSnapshot(ship) {
      if (!ship || !ship.def) return null;
      const drawSize =
        typeof ship.getHullDrawSize === 'function'
          ? ship.getHullDrawSize()
          : (HB.Sprites && HB.Sprites.HULL_DRAW_SIZE && HB.Sprites.HULL_DRAW_SIZE[ship.def.id]) ||
            Math.round(((ship.body && ship.body.radius) || 60) * 2.8);
      if (HB.Sprites && typeof HB.Sprites.getShipSprite === 'function') {
        const targetDevPx = Math.max(96, drawSize * (this._currentZoom || 1) * (this.dpr || 1));
        const snap = HB.Sprites.getShipSprite(ship, 0, targetDevPx);
        if (snap && snap.img) {
          return { img: snap.img, size: drawSize, key: snap.key };
        }
      }
      return this._getProceduralHullSnapshot(ship);
    }

    /** Trace a normalized [-1..+1] polygon scaled by half-size */
    _traceNormalizedPoly(ctx, poly, half) {
      if (!poly || poly.length < 3) return;
      ctx.moveTo(poly[0][0] * half, poly[0][1] * half);
      for (let i = 1; i < poly.length; i++) {
        ctx.lineTo(poly[i][0] * half, poly[i][1] * half);
      }
      ctx.closePath();
    }

    /** Apply evenodd clipping to cleanly cut out any detached side sections from a live or dying ship */
    _applyDetachedPartsClip(ctx, layout, detachedMap, half) {
      if (!layout || !layout.parts || !detachedMap) return false;
      const keys = Object.keys(detachedMap);
      let any = false;
      for (let i = 0; i < keys.length; i++) {
        if (detachedMap[keys[i]] && layout.parts[keys[i]]) {
          any = true;
          break;
        }
      }
      if (!any) return false;

      const B = (HB.HullParts && HB.HullParts.BOUND) || 1.08;
      const ext = B * half * 1.15;
      ctx.beginPath();
      // Outer cover rect (clockwise)
      ctx.rect(-ext, -ext, ext * 2, ext * 2);
      // Cut out each disjoint detached part polygon via evenodd parity!
      for (let i = 0; i < keys.length; i++) {
        const k = keys[i];
        if (!detachedMap[k]) continue;
        const pDef = layout.parts[k];
        if (pDef && pDef.poly) {
          this._traceNormalizedPoly(ctx, pDef.poly, half);
        }
      }
      ctx.clip('evenodd');
      return true;
    }

    /** Ensure reusable 256x256 offscreen scratch canvases exist for silhouette-masked chunks & cutaways */
    _ensureChunkCanvases() {
      if (this._chunkCanvas) return true;
      if (typeof document === 'undefined') return false;
      this._chunkCanvas = document.createElement('canvas');
      this._chunkCanvas.width = 256;
      this._chunkCanvas.height = 256;
      this._chunkCtx = this._chunkCanvas.getContext('2d');
      this._chunkSlabCanvas = document.createElement('canvas');
      this._chunkSlabCanvas.width = 256;
      this._chunkSlabCanvas.height = 256;
      this._chunkSlabCtx = this._chunkSlabCanvas.getContext('2d');
      return Boolean(this._chunkCtx && this._chunkSlabCtx);
    }

    /** Draw chunky armored cutaway wall, exposed bent girders/ribs & cooling molten fracture rim along a shear seam */
    _drawChunkyFractureSeam(ctx, partDef, half, heatFrac, isLiveShip, skipRibs) {
      if (!partDef || !partDef.seam || partDef.seam.length < 2) return;
      const seam = partDef.seam;
      const lwBase = HB.Math.clamp(half * 0.024, 1.8, 12.0);
      const heat = HB.Math.clamp(heatFrac || 0, 0, 1);

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // 1. Protruding bent steel structural girders / bulkhead ribs poking out of the sheared hull wall
      if (!skipRibs && partDef.ribs && partDef.ribs.length > 0) {
        const dirSign = isLiveShip ? -1 : 1;
        for (let i = 0; i < partDef.ribs.length; i++) {
          const rb = partDef.ribs[i];
          const x0 = rb.x * half;
          const y0 = rb.y * half;
          const ribLen = rb.len * half * (isLiveShip ? 0.8 : 0.95);
          const ang = Math.atan2(rb.ny * dirSign, rb.nx * dirSign) + rb.bent;
          const x1 = x0 + Math.cos(ang) * ribLen;
          const y1 = y0 + Math.sin(ang) * ribLen;
          const rw = Math.max(1.4, rb.thick * half);

          ctx.strokeStyle = '#070a10';
          ctx.lineWidth = rw + Math.max(1.4, lwBase * 0.45);
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          ctx.stroke();

          ctx.strokeStyle = i % 2 === 0 ? '#7c8da6' : '#516075';
          ctx.lineWidth = rw;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          ctx.stroke();
        }
      }

      // 2. Dark recessed armored bulkhead thickness along the jagged shear edge
      ctx.strokeStyle = '#070a10';
      ctx.lineWidth = lwBase * 2.4;
      ctx.beginPath();
      ctx.moveTo(seam[0][0] * half, seam[0][1] * half);
      for (let i = 1; i < seam.length; i++) {
        ctx.lineTo(seam[i][0] * half, seam[i][1] * half);
      }
      ctx.stroke();

      ctx.strokeStyle = '#38485e';
      ctx.lineWidth = lwBase * 1.25;
      ctx.beginPath();
      ctx.moveTo(seam[0][0] * half, seam[0][1] * half);
      for (let i = 1; i < seam.length; i++) {
        ctx.lineTo(seam[i][0] * half, seam[i][1] * half);
      }
      ctx.stroke();

      // 3. Incandescent cooling molten orange-gold fracture glow along sheared plate edge
      if (heat > 0.04) {
        const flicker = 0.84 + 0.16 * Math.sin(performance.now() * 0.019 + (partDef.cx || 0) * 17);
        ctx.strokeStyle = `rgba(255, 108, 36, ${(heat * 0.88 * flicker).toFixed(3)})`;
        ctx.lineWidth = lwBase * (1.5 + heat * 0.75);
        ctx.beginPath();
        ctx.moveTo(seam[0][0] * half, seam[0][1] * half);
        for (let i = 1; i < seam.length; i++) {
          ctx.lineTo(seam[i][0] * half, seam[i][1] * half);
        }
        ctx.stroke();

        if (heat > 0.22) {
          ctx.strokeStyle = `rgba(255, 245, 200, ${((heat - 0.15) * 0.98 * flicker).toFixed(3)})`;
          ctx.lineWidth = lwBase * 0.58;
          ctx.beginPath();
          ctx.moveTo(seam[0][0] * half, seam[0][1] * half);
          for (let i = 1; i < seam.length; i++) {
            ctx.lineTo(seam[i][0] * half, seam[i][1] * half);
          }
          ctx.stroke();
        }

        // Occasional live blue-white electrical conduit arc glint along open torn hull wall
        if (isLiveShip && seam.length >= 3) {
          const arcPulse = Math.sin(performance.now() * 0.023 + (partDef.seamMidX || 0) * 29);
          if (arcPulse > 0.75) {
            const idx = Math.floor(seam.length * 0.5);
            const sx = seam[idx][0] * half;
            const sy = seam[idx][1] * half;
            ctx.strokeStyle = 'rgba(125, 211, 252, 0.95)';
            ctx.lineWidth = Math.max(1.2, lwBase * 0.5);
            ctx.beginPath();
            ctx.moveTo(sx - lwBase * 1.4, sy - lwBase * 0.9);
            ctx.lineTo(sx, sy + lwBase * 0.4);
            ctx.lineTo(sx + lwBase * 1.6, sy - lwBase * 0.6);
            ctx.stroke();
          }
        }
      }
      ctx.restore();
    }

    /** Draw heavy in-place shattered prow battle damage (charred crater, spiderweb molten cracks, exposed girders & blackened dead-turret socket) */
    _drawShatteredProwOverlay(ctx, ship, pDef, half, heatFrac) {
      if (!pDef || !pDef.poly) return;
      const heat = HB.Math.clamp(heatFrac || 0.28, 0, 1);
      const lw = HB.Math.clamp(half * 0.022, 1.8, 10.5);
      const cx = (pDef.cx || 0.54) * half;
      const cy = (pDef.cy || 0) * half;

      ctx.save();
      this._traceNormalizedPoly(ctx, pDef.poly, half);
      ctx.clip();

      // 1. Deep charred armor-plate blowout shading across the shattered prow
      const g = ctx.createRadialGradient(cx, cy, half * 0.04, cx, cy, half * 0.56);
      g.addColorStop(0, 'rgba(6, 9, 14, 0.86)');
      g.addColorStop(0.58, 'rgba(12, 16, 24, 0.62)');
      g.addColorStop(1, 'rgba(18, 24, 34, 0.26)');
      ctx.fillStyle = g;
      ctx.fillRect(-half, -half, half * 2, half * 2);

      // 2. Exposed recessed gunmetal structural framing / stripped armor panel cavities
      const ribOffsets = [-0.14, 0, 0.14];
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = Math.max(1.5, lw * 0.68);
      for (let i = 0; i < ribOffsets.length; i++) {
        const ry = cy + ribOffsets[i] * half;
        ctx.beginPath();
        ctx.moveTo(cx - half * 0.22, ry - half * 0.03);
        ctx.lineTo(cx + half * 0.18, ry + half * 0.02);
        ctx.stroke();
      }

      // 3. Spiderweb jagged molten fracture fault lines across the bow hull
      const flicker = 0.84 + 0.16 * Math.sin(performance.now() * 0.017 + (pDef.cx || 0) * 19);
      const cracks = [
        [
          [cx - half * 0.24, cy - half * 0.16],
          [cx - half * 0.06, cy - half * 0.04],
          [cx + half * 0.10, cy - half * 0.11],
          [cx + half * 0.26, cy - half * 0.02]
        ],
        [
          [cx - half * 0.22, cy + half * 0.15],
          [cx - half * 0.04, cy + half * 0.02],
          [cx + half * 0.12, cy + half * 0.12],
          [cx + half * 0.25, cy + half * 0.04]
        ],
        [
          [cx - half * 0.06, cy - half * 0.04],
          [cx + half * 0.04, cy + half * 0.01],
          [cx - half * 0.04, cy + half * 0.02]
        ]
      ];
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let c = 0; c < cracks.length; c++) {
        const pts = cracks[c];
        // Deep dark fault trench
        ctx.strokeStyle = '#060910';
        ctx.lineWidth = lw * 2.1;
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.stroke();

        // Glowing molten orange crack interior
        ctx.strokeStyle = `rgba(255, 112, 38, ${(Math.max(0.32, heat * 0.92) * flicker).toFixed(3)})`;
        ctx.lineWidth = lw * (1.05 + heat * 0.55);
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.stroke();

        // White-hot hairline core
        if (heat > 0.25) {
          ctx.strokeStyle = `rgba(255, 244, 198, ${((heat - 0.12) * 0.95 * flicker).toFixed(3)})`;
          ctx.lineWidth = lw * 0.42;
          ctx.beginPath();
          ctx.moveTo(pts[0][0], pts[0][1]);
          for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
          ctx.stroke();
        }
      }

      // 4. Blackened dead-turret sockets for any sheared mounts seated inside this shattered bow
      if (ship && Array.isArray(ship.weapons) && HB.HullParts && typeof ship.getHullDrawSize === 'function') {
        const shipHalf = Math.max(1, ship.getHullDrawSize() * 0.5);
        for (let i = 0; i < ship.weapons.length; i++) {
          const sl = ship.weapons[i];
          if (!sl || !sl.mount || !sl.sheared) continue;
          const nmx = (sl.mount.x || 0) / shipHalf;
          const nmy = (sl.mount.y || 0) / shipHalf;
          if (!HB.HullParts.pointInPoly(nmx, nmy, pDef.poly)) continue;
          const mx = nmx * half;
          const my = nmy * half;
          const sr = Math.max(3.5, lw * 2.1);
          ctx.fillStyle = '#070a10';
          ctx.beginPath();
          ctx.arc(mx, my, sr, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.strokeStyle = `rgba(255, 128, 48, ${(Math.max(0.35, heat * 0.85) * flicker).toFixed(3)})`;
          ctx.lineWidth = Math.max(1.2, lw * 0.55);
          ctx.stroke();
          // Broken jagged turret ring X-cracks
          ctx.strokeStyle = '#475569';
          ctx.lineWidth = Math.max(1.1, lw * 0.45);
          ctx.beginPath();
          ctx.moveTo(mx - sr * 0.65, my - sr * 0.55);
          ctx.lineTo(mx + sr * 0.65, my + sr * 0.55);
          ctx.moveTo(mx + sr * 0.6, my - sr * 0.6);
          ctx.lineTo(mx - sr * 0.6, my + sr * 0.6);
          ctx.stroke();
        }
      }

      // 5. Subtle fracture seam edge along the prow-to-core bulkhead so the cracked bow reads clearly
      this._drawChunkyFractureSeam(ctx, pDef, half, heat * 0.72, true, true);
      ctx.restore();
    }

    /** Draw exposed chunky jagged cutaways & shattered prow damage on a living ship, pixel-masked cleanly to the ship's exact silhouette */
    _drawLiveDetachedCutaways(ctx, ship, half, spriteImg) {
      if (!ship || (!ship.hasDetachedParts && !ship.hasShatteredParts) || ship._isBlueprint) return;
      const layout = typeof ship.getHullPartLayout === 'function' ? ship.getHullPartLayout() : null;
      if (!layout || !layout.parts) return;
      const dKeys = ship.detachedParts ? Object.keys(ship.detachedParts) : [];
      const sKeys = ship.shatteredParts ? Object.keys(ship.shatteredParts) : [];

      let maskImg = spriteImg || null;
      if (!maskImg && ship.def && ship.def.shipClass === 'Destroyer') {
        const snap = this._getProceduralHullSnapshot(ship);
        if (snap && snap.img) maskImg = snap.img;
      }

      if (maskImg && this._ensureChunkCanvases()) {
        const px = 256;
        const cHalf = px * 0.5;
        const cctx = this._chunkCtx;
        const sctx = this._chunkSlabCtx;

        // 1. Build exact alpha mask of the living hull (using intact sprite so seam pixels along cut edge are preserved!)
        cctx.save();
        cctx.setTransform(1, 0, 0, 1, 0, 0);
        cctx.clearRect(0, 0, px, px);
        cctx.drawImage(maskImg, 0, 0, px, px);
        cctx.restore();

        // 2. Render chunky fracture seams & shattered prows onto _chunkSlabCanvas, then mask strictly to ship silhouette via destination-in!
        sctx.save();
        sctx.setTransform(1, 0, 0, 1, 0, 0);
        sctx.clearRect(0, 0, px, px);
        sctx.translate(cHalf, cHalf);
        for (let i = 0; i < dKeys.length; i++) {
          const k = dKeys[i];
          if (!ship.detachedParts[k]) continue;
          const pDef = layout.parts[k];
          if (!pDef) continue;
          const heat = (ship.detachedPartGlow && ship.detachedPartGlow[k]) || 0.22;
          // Dark localized scorch halo right next to the tear on the living hull
          const sx = (pDef.seamMidX || 0) * cHalf;
          const sy = (pDef.seamMidY || 0) * cHalf;
          const sg = sctx.createRadialGradient(sx, sy, cHalf * 0.04, sx, sy, cHalf * 0.42);
          sg.addColorStop(0, 'rgba(8, 10, 16, 0.72)');
          sg.addColorStop(0.55, 'rgba(14, 16, 24, 0.35)');
          sg.addColorStop(1, 'rgba(0, 0, 0, 0)');
          sctx.fillStyle = sg;
          sctx.fillRect(-cHalf, -cHalf, px, px);
          this._drawChunkyFractureSeam(sctx, pDef, cHalf, heat, true, false);
        }
        for (let i = 0; i < sKeys.length; i++) {
          const k = sKeys[i];
          if (!ship.shatteredParts[k]) continue;
          const pDef = layout.parts[k];
          if (!pDef) continue;
          const heat = (ship.shatteredPartGlow && ship.shatteredPartGlow[k]) || 0.28;
          this._drawShatteredProwOverlay(sctx, ship, pDef, cHalf, heat);
        }
        sctx.setTransform(1, 0, 0, 1, 0, 0);
        sctx.globalCompositeOperation = 'destination-in';
        sctx.drawImage(this._chunkCanvas, 0, 0, px, px);
        sctx.restore();

        ctx.drawImage(this._chunkSlabCanvas, 0, 0, px, px, -half, -half, half * 2, half * 2);
        return;
      }

      // Fallback when no mask image is available
      for (let i = 0; i < dKeys.length; i++) {
        const k = dKeys[i];
        if (!ship.detachedParts[k]) continue;
        const pDef = layout.parts[k];
        if (!pDef) continue;
        const heat = (ship.detachedPartGlow && ship.detachedPartGlow[k]) || 0.22;
        this._drawChunkyFractureSeam(ctx, pDef, half, heat, true, true);
      }
      for (let i = 0; i < sKeys.length; i++) {
        const k = sKeys[i];
        if (!ship.shatteredParts[k]) continue;
        const pDef = layout.parts[k];
        if (!pDef) continue;
        const heat = (ship.shatteredPartGlow && ship.shatteredPartGlow[k]) || 0.28;
        this._drawShatteredProwOverlay(ctx, ship, pDef, half, heat);
      }
    }

    /** Draw one tumbling chunky broken hull piece with 3D extruded armored slab, silhouette-masked molten seam & bolted turrets */
    _drawChunkyHulkPiece(ctx, h) {
      const frac = HB.Math.clamp(h.life / Math.max(0.1, h.maxLife), 0, 1);
      const alpha = frac < 0.25 ? frac / 0.25 : 1.0;
      const half = (h.spriteSize || 120) * 0.5;
      const heatFrac = h.maxHeatLife > 0 ? HB.Math.clamp((h.heatLife || 0) / h.maxHeatLife, 0, 1) : frac;
      const partDef = h.partDef || null;

      ctx.save();
      ctx.translate(h.x, h.y);
      ctx.rotate(h.angle);
      ctx.translate(-(h.pivotLX || 0), -(h.pivotLY || 0));
      ctx.globalAlpha = alpha * 0.96;

      const slabOff = HB.Math.clamp(half * 0.046, 2.8, 16.0);

      if (h.spriteImg && partDef && partDef.poly && this._ensureChunkCanvases()) {
        const px = Math.min(256, Math.max(96, Math.ceil(h.spriteSize * (this._currentZoom || 1) * 1.15)));
        const cctx = this._chunkCtx;
        const sctx = this._chunkSlabCtx;
        const cHalf = px * 0.5;

        // 1. Render exact clipped ship-part silhouette onto scratch canvas + edge-focused charring + masked molten seam!
        cctx.save();
        cctx.setTransform(1, 0, 0, 1, 0, 0);
        cctx.clearRect(0, 0, px, px);
        cctx.translate(cHalf, cHalf);
        cctx.beginPath();
        this._traceNormalizedPoly(cctx, partDef.poly, cHalf);
        cctx.clip();
        cctx.imageSmoothingEnabled = true;
        cctx.imageSmoothingQuality = 'high';
        cctx.drawImage(h.spriteImg, -cHalf, -cHalf, px, px);

        // Directional battle-scorch gradient centered at fracture seam (keeps outer faction paint bright & readable!)
        cctx.globalCompositeOperation = 'source-atop';
        const sx = (partDef.seamMidX || 0) * cHalf;
        const sy = (partDef.seamMidY || 0) * cHalf;
        const sg = cctx.createRadialGradient(sx, sy, cHalf * 0.05, sx, sy, cHalf * 0.95);
        sg.addColorStop(0, 'rgba(8, 10, 16, 0.62)');
        sg.addColorStop(0.45, 'rgba(14, 18, 26, 0.28)');
        sg.addColorStop(1, 'rgba(10, 14, 22, 0.08)');
        cctx.fillStyle = sg;
        cctx.fillRect(-cHalf, -cHalf, px, px);

        // Draw chunky bulkhead bevel + incandescent molten fracture rim strictly masked to the chunk's opaque pixels!
        this._drawChunkyFractureSeam(cctx, partDef, cHalf, heatFrac, false, true);
        cctx.restore();

        // 2. Build solid steel-gunmetal extruded 3D under-slab from exact chunk alpha silhouette
        sctx.save();
        sctx.setTransform(1, 0, 0, 1, 0, 0);
        sctx.clearRect(0, 0, px, px);
        sctx.globalCompositeOperation = 'source-over';
        sctx.drawImage(this._chunkCanvas, 0, 0, px, px, 0, 0, px, px);
        sctx.globalCompositeOperation = 'source-atop';
        sctx.fillStyle = '#33445a';
        sctx.fillRect(0, 0, px, px);
        sctx.restore();

        // 3. Draw thick beveled 3D armored steel side-wall offset along structural depth vector
        const depthX = -(partDef.pushX || 0) * slabOff * 0.45 + slabOff * 0.6;
        const depthY = -(partDef.pushY || 0) * slabOff * 0.45 + slabOff * 0.78;
        ctx.drawImage(this._chunkSlabCanvas, 0, 0, px, px, -half + depthX, -half + depthY, h.spriteSize, h.spriteSize);
        if (half >= 95) {
          ctx.drawImage(
            this._chunkSlabCanvas,
            0,
            0,
            px,
            px,
            -half + depthX * 0.52,
            -half + depthY * 0.52,
            h.spriteSize,
            h.spriteSize
          );
        }

        // 4. Draw crisp painted, edge-scorched, molten-rimmed top hull chunk
        ctx.drawImage(this._chunkCanvas, 0, 0, px, px, -half, -half, h.spriteSize, h.spriteSize);
      } else if (partDef && partDef.poly) {
        ctx.save();
        ctx.fillStyle = '#2d3b4e';
        ctx.beginPath();
        this._traceNormalizedPoly(ctx, partDef.poly, half * 0.74);
        ctx.fill();
        ctx.translate(-slabOff * 0.4, -slabOff * 0.4);
        ctx.fillStyle = '#475569';
        ctx.strokeStyle = '#070a10';
        ctx.lineWidth = Math.max(2, half * 0.025);
        ctx.beginPath();
        this._traceNormalizedPoly(ctx, partDef.poly, half * 0.72);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // 5. Render charred wrecked turrets still bolted onto this tumbling hull chunk!
      if (h.mounts && h.mounts.length > 0) {
        ctx.save();
        for (let mi = 0; mi < h.mounts.length; mi++) {
          const mt = h.mounts[mi];
          const sz = mt.mount && mt.mount.size === 'large' ? 17 : mt.mount && mt.mount.size === 'medium' ? 11 : 6.5;
          ctx.save();
          ctx.translate(mt.x, mt.y);
          ctx.rotate(mt.localAimAngle || 0);
          ctx.fillStyle = '#1b2433';
          ctx.strokeStyle = '#070a10';
          ctx.lineWidth = Math.max(1.5, sz * 0.18);
          ctx.beginPath();
          ctx.arc(0, 0, sz, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#334155';
          ctx.fillRect(sz * 0.2, -sz * 0.28, sz * 1.45, sz * 0.56);
          ctx.strokeRect(sz * 0.2, -sz * 0.28, sz * 1.45, sz * 0.56);
          ctx.restore();
        }
        ctx.restore();
      }
      ctx.restore();
    }

    /** Crisp 2-frame LoL/Hades white-gold exact-alpha silhouette hit-flash (reuses 1 offscreen scratch canvas) */
    _drawWhiteSilhouetteFlash(ctx, img, half, size, alpha, tintColor) {
      if (!img || alpha <= 0.02) return;
      const px = Math.min(256, Math.max(64, Math.ceil(size * 1.1)));
      if (!this._flashCanvas) {
        this._flashCanvas = document.createElement('canvas');
        this._flashCanvas.width = 256;
        this._flashCanvas.height = 256;
        this._flashCtx = this._flashCanvas.getContext('2d');
      }
      const fctx = this._flashCtx;
      if (!fctx) return;
      fctx.save();
      fctx.setTransform(1, 0, 0, 1, 0, 0);
      fctx.clearRect(0, 0, px, px);
      fctx.globalCompositeOperation = 'source-over';
      fctx.drawImage(img, 0, 0, px, px);
      fctx.globalCompositeOperation = 'source-atop';
      fctx.fillStyle = tintColor || '#fff9eb';
      fctx.fillRect(0, 0, px, px);
      fctx.restore();

      ctx.save();
      ctx.globalAlpha = HB.Math.clamp(alpha, 0, 0.92);
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(this._flashCanvas, 0, 0, px, px, -half, -half, size, size);
      ctx.restore();
    }

    /** Single-fill smooth tapered polygon ribbon (eliminates beaded segments & 10x faster than per-segment strokes) */
    _drawTaperedRibbon(ctx, pts, headX, headY, maxHalfW, headRgba, tailRgba, additive) {
      if (!pts || pts.length < 1) return;
      const count = pts.length + (headX !== null && headX !== undefined ? 1 : 0);
      if (count < 2) return;
      const tailPt = pts[0];
      const tipX = headX !== null && headX !== undefined ? headX : pts[pts.length - 1].x;
      const tipY = headY !== null && headY !== undefined ? headY : pts[pts.length - 1].y;
      if (Math.hypot(tipX - tailPt.x, tipY - tailPt.y) < 1.2) return;

      const leftX = new Array(count);
      const leftY = new Array(count);
      const rightX = new Array(count);
      const rightY = new Array(count);

      const getPt = (idx) => (idx < pts.length ? pts[idx] : { x: tipX, y: tipY });
      for (let i = 0; i < count; i++) {
        const cur = getPt(i);
        const prev = i > 0 ? getPt(i - 1) : cur;
        const next = i < count - 1 ? getPt(i + 1) : cur;
        let dx = next.x - prev.x;
        let dy = next.y - prev.y;
        const len = Math.hypot(dx, dy);
        if (len < 1e-4) {
          dx = 1;
          dy = 0;
        } else {
          dx /= len;
          dy /= len;
        }
        const nx = -dy;
        const ny = dx;
        const t = i / (count - 1);
        // Smooth quadratic taper from 0 at tail to maxHalfW near head, slight pinch at very tip
        const w = maxHalfW * Math.pow(t, 0.85) * (i === count - 1 ? 0.82 : 1.0);
        leftX[i] = cur.x + nx * w;
        leftY[i] = cur.y + ny * w;
        rightX[i] = cur.x - nx * w;
        rightY[i] = cur.y - ny * w;
      }

      ctx.save();
      if (additive) ctx.globalCompositeOperation = 'lighter';
      const grad = ctx.createLinearGradient(tailPt.x, tailPt.y, tipX, tipY);
      grad.addColorStop(0, tailRgba);
      grad.addColorStop(0.55, headRgba);
      grad.addColorStop(1, headRgba);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(leftX[0], leftY[0]);
      for (let i = 1; i < count; i++) {
        ctx.lineTo(leftX[i], leftY[i]);
      }
      for (let i = count - 1; i >= 0; i--) {
        ctx.lineTo(rightX[i], rightY[i]);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    /** Draw smooth Macross/LoL tapered wingtip contrail ribbons behind banking/boosting Fighters & Bombers */
    _drawShipWingTrails(ctx, ships) {
      if (!ships) return;
      for (let i = 0; i < ships.length; i++) {
        const ship = ships[i];
        if (!ship.alive || !ship.wingTrails) continue;
        const alpha = ship.sensorAlpha !== undefined ? ship.sensorAlpha : 1;
        if (alpha < 0.08) continue;
        const sc = ship.def.scale || 1;
        const isBoost = Boolean(ship.boosting);
        const headCol = isBoost
          ? `rgba(255, 224, 150, ${(0.52 * alpha).toFixed(3)})`
          : ship.team === 'enemy'
            ? `rgba(255, 198, 170, ${(0.36 * alpha).toFixed(3)})`
            : `rgba(196, 238, 255, ${(0.40 * alpha).toFixed(3)})`;
        const tailCol = isBoost
          ? 'rgba(255, 178, 92, 0)'
          : ship.team === 'enemy'
            ? 'rgba(255, 148, 110, 0)'
            : 'rgba(120, 210, 255, 0)';
        for (let s = 0; s < 2; s++) {
          // Suppress contrail ribbon on a Bomber wing that was sheared off!
          if (ship.detachedParts && ((s === 0 && ship.detachedParts.left) || (s === 1 && ship.detachedParts.right))) {
            continue;
          }
          const pts = ship.wingTrails[s];
          if (!pts || pts.length < 2) continue;
          const newest = pts[pts.length - 1];
          const fade = HB.Math.clamp(newest.life / newest.maxLife, 0, 1);
          if (fade <= 0.04) continue;
          const hw = (isBoost ? 2.15 : 1.45) * sc * fade;
          this._drawTaperedRibbon(ctx, pts, null, null, hw, headCol, tailCol, true);
        }
      }
    }

    /** Draw multi-stage critical death cascades & spinning chunky broken ship parts */
    _drawDeathCascadesAndHulks(ctx, effects) {
      if (!effects) return;
      // 1. Drifting chunky broken hull sections (mid-combat detached parts + destroyed ship pieces)
      if (effects.hulks && effects.hulks.length > 0) {
        for (let i = 0; i < effects.hulks.length; i++) {
          this._drawChunkyHulkPiece(ctx, effects.hulks[i]);
        }
      }

      // 2. Active capital death-throes cascades (listing dark hull with already-missing sides clipped out & glowing fracture lines)
      if (effects.deathCascades && effects.deathCascades.length > 0) {
        for (let i = 0; i < effects.deathCascades.length; i++) {
          const c = effects.deathCascades[i];
          const prog = HB.Math.clamp(c.elapsed / c.duration, 0, 1);
          const half = c.spriteSize * 0.5;
          const jitter = (1.2 + prog * 3.2) * (c.flashTimer > 0 ? 1.8 : 0.65) * HB.Math.clamp(half / 180, 0.7, 2.2);
          const jx = (Math.random() * 2 - 1) * jitter;
          const jy = (Math.random() * 2 - 1) * jitter;
          ctx.save();
          ctx.translate(c.x + jx, c.y + jy);
          ctx.rotate(c.angle);

          ctx.save();
          this._applyDetachedPartsClip(ctx, c.layout, c.detachedParts, half);
          if (c.spriteImg) {
            ctx.drawImage(c.spriteImg, -half, -half, c.spriteSize, c.spriteSize);
            if (c.flashTimer > 0) {
              this._drawWhiteSilhouetteFlash(
                ctx,
                c.spriteImg,
                half,
                c.spriteSize,
                Math.min(0.85, c.flashTimer * 9.5),
                '#fff4d6'
              );
            }
          }
          ctx.restore();

          // Draw glowing molten cutaway seams along any flanks already sheared off before/during the cascade
          if (c.layout && c.layout.parts && c.detachedParts) {
            const dkList = Object.keys(c.detachedParts);
            for (let di = 0; di < dkList.length; di++) {
              const dk = dkList[di];
              if (c.detachedParts[dk] && c.layout.parts[dk]) {
                this._drawChunkyFractureSeam(ctx, c.layout.parts[dk], half, 0.88, true);
              }
            }
          }

          // Glowing fault-line stress cracks spreading along the impending core split seam as detonation nears!
          if (prog > 0.35 && c.layout && c.layout.parts && c.layout.parts.core_fore && c.layout.parts.core_fore.seam) {
            const crackAlpha = HB.Math.clamp((prog - 0.35) / 0.65, 0, 1);
            const seam = c.layout.parts.core_fore.seam;
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.strokeStyle = `rgba(255, 180, 72, ${(crackAlpha * 0.92).toFixed(3)})`;
            ctx.lineWidth = HB.Math.clamp(half * 0.022, 2.2, 11) * (0.6 + crackAlpha * 0.9);
            ctx.beginPath();
            ctx.moveTo(seam[0][0] * half, seam[0][1] * half);
            for (let si = 1; si < seam.length; si++) {
              ctx.lineTo(seam[si][0] * half, seam[si][1] * half);
            }
            ctx.stroke();
            ctx.restore();
          }

          // Rising molten reactor breach glow building toward final core detonation
          ctx.globalCompositeOperation = 'lighter';
          const coreR = c.radius * (0.28 + prog * 0.68);
          const g = ctx.createRadialGradient(0, 0, 2, 0, 0, coreR);
          g.addColorStop(0, `rgba(255, 250, 224, ${(0.35 + prog * 0.62).toFixed(3)})`);
          g.addColorStop(0.45, `rgba(255, 140, 56, ${(0.28 + prog * 0.45).toFixed(3)})`);
          g.addColorStop(1, 'rgba(255, 90, 30, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, coreR, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.restore();
        }
      }
    }

    /** Draw flying curved Q-Shield shatter fragments */
    _drawShieldShards(ctx, shards) {
      if (!shards || shards.length === 0) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (let i = 0; i < shards.length; i++) {
        const sh = shards[i];
        const frac = HB.Math.clamp(sh.life / sh.maxLife, 0, 1);
        const chord = Math.max(8, sh.radius * sh.arcSpan * 0.5);
        ctx.save();
        ctx.translate(sh.x, sh.y);
        ctx.rotate(sh.angle + Math.PI * 0.5);
        ctx.globalAlpha = frac * 0.92;
        ctx.strokeStyle = sh.color || '#4cc9f0';
        ctx.lineWidth = 4.2 * frac + 1.2;
        ctx.beginPath();
        ctx.moveTo(-chord, 0);
        ctx.quadraticCurveTo(0, -4.5, chord, 0);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6 * frac + 0.6;
        ctx.beginPath();
        ctx.moveTo(-chord * 0.72, -1);
        ctx.quadraticCurveTo(0, -4.2, chord * 0.72, -1);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    /** #4 — Brief 2-6 frame additive muzzle & explosion light washes illuminating ships & nearby asteroids */
    _drawDynamicLightFlashes(ctx, lightFlashes) {
      if (!lightFlashes || lightFlashes.length === 0) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < lightFlashes.length; i++) {
        const lf = lightFlashes[i];
        const frac = HB.Math.clamp(lf.life / Math.max(lf.maxLife, 0.001), 0, 1);
        const alpha = lf.intensity * frac * frac;
        if (alpha <= 0.01) continue;
        const r = lf.radius * (0.78 + (1 - frac) * 0.35);
        const grad = ctx.createRadialGradient(lf.x, lf.y, 1, lf.x, lf.y, r);
        grad.addColorStop(0, lf.color);
        grad.addColorStop(0.38, lf.color);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.globalAlpha = HB.Math.clamp(alpha, 0, 0.72);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(lf.x, lf.y, r, 0, HB.Math.TWO_PI);
        ctx.fill();
      }
      ctx.restore();
    }

    /** #6a — Ambient ship life: blinking red port / green starboard nav strobes + breathing reactor vent */
    _drawShipAmbientLife(ctx, ship, scale) {
      if (!ship || ship.isOrbitalBase) return;
      const nowSec = performance.now() * 0.001;
      const phase = (ship.animPhase || 0) * 0.37;
      const cycle = (nowSec + phase) % 1.85;
      const strobeOn = (cycle < 0.085) || (cycle > 0.175 && cycle < 0.255);

      const cls = ship.def.shipClass;
      const isFrig = cls === 'Frigate';
      const isCorv = cls === 'Corvette';
      const isBomb = cls === 'Bomber';
      const isFreight = Boolean(ship.isFreighter);

      // Wingtip / sponson coordinates in ship-local space
      const sx = isFrig ? -14 : isCorv ? -6 : isFreight ? 16 : isBomb ? -9 * scale : -10 * scale;
      const sy = isFrig ? 52 : isCorv ? 28 : isFreight ? 18 : isBomb ? 21 * scale : 19 * scale;
      const dotR = isFrig ? 2.4 : isCorv ? 1.85 : 1.35;
      const haloR = isFrig ? 11.5 : isCorv ? 8.2 : 5.8;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // Subtle always-on running marker dots, flaring crisply on double-blink strobe beats
      const markerAlpha = strobeOn ? 0.95 : 0.28;
      // Port (Left, -Y): Aviation Red
      const pGrad = ctx.createRadialGradient(sx, -sy, 0.4, sx, -sy, strobeOn ? haloR : haloR * 0.48);
      pGrad.addColorStop(0, `rgba(255, 220, 220, ${markerAlpha.toFixed(3)})`);
      pGrad.addColorStop(0.32, `rgba(255, 68, 78, ${(markerAlpha * 0.85).toFixed(3)})`);
      pGrad.addColorStop(1, 'rgba(255, 48, 60, 0)');
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.arc(sx, -sy, strobeOn ? haloR : haloR * 0.48, 0, HB.Math.TWO_PI);
      ctx.fill();

      // Starboard (Right, +Y): Aviation Emerald Green
      const sGrad = ctx.createRadialGradient(sx, sy, 0.4, sx, sy, strobeOn ? haloR : haloR * 0.48);
      sGrad.addColorStop(0, `rgba(220, 255, 236, ${markerAlpha.toFixed(3)})`);
      sGrad.addColorStop(0.32, `rgba(52, 238, 152, ${(markerAlpha * 0.85).toFixed(3)})`);
      sGrad.addColorStop(1, 'rgba(34, 211, 130, 0)');
      ctx.fillStyle = sGrad;
      ctx.beginPath();
      ctx.arc(sx, sy, strobeOn ? haloR : haloR * 0.48, 0, HB.Math.TWO_PI);
      ctx.fill();

      if (strobeOn) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(sx, -sy, dotR * 0.72, 0, HB.Math.TWO_PI);
        ctx.arc(sx, sy, dotR * 0.72, 0, HB.Math.TWO_PI);
        ctx.fill();
      }

      // Breathing reactor spine vent glow (synced to reactor energy & thermal state)
      if (!isFreight) {
        const enFrac = HB.Math.clamp((ship.energy || 0) / Math.max(ship.maxEnergy || 100, 1), 0.15, 1);
        const breath = 0.58 + 0.42 * Math.sin(nowSec * (ship.runningHot ? 9.0 : 2.6) + (ship.animPhase || 0));
        const vx = isFrig ? -46 : isCorv ? -20 : isBomb ? -11 * scale : -9 * scale;
        const vr = isFrig ? 16 : isCorv ? 10.5 : 6.2 * scale;
        const ventRgb = ship.overheated
          ? '255, 118, 52'
          : ship.runningHot
            ? '255, 198, 86'
            : ship.team === 'enemy'
              ? '255, 156, 98'
              : '96, 222, 255';
        const vAlpha = (0.14 + 0.18 * enFrac * breath) * (ship.runningHot ? 1.45 : 1.0);
        const vGrad = ctx.createRadialGradient(vx, 0, 0.5, vx, 0, vr);
        vGrad.addColorStop(0, `rgba(255, 252, 240, ${(vAlpha * 1.15).toFixed(3)})`);
        vGrad.addColorStop(0.45, `rgba(${ventRgb}, ${vAlpha.toFixed(3)})`);
        vGrad.addColorStop(1, `rgba(${ventRgb}, 0)`);
        ctx.fillStyle = vGrad;
        ctx.beginPath();
        ctx.arc(vx, 0, vr, 0, HB.Math.TWO_PI);
        ctx.fill();
      }

      ctx.restore();
    }

    /** #6b — Directional atmospheric planet-bounce rim light on planet-facing ship edge */
    _drawPlanetRimLight(ctx, ship, planets) {
      if (!ship || !planets || planets.length === 0) return;
      const b = ship.body;
      let nearest = null;
      let bestAlt = Infinity;
      for (let i = 0; i < planets.length; i++) {
        const pl = planets[i];
        const dist = Math.hypot(pl.x - b.x, pl.y - b.y);
        const alt = dist - (pl.radius || 40000);
        if (alt < bestAlt && dist < (pl.gravityWellRadius || pl.radius + 36000)) {
          bestAlt = alt;
          nearest = pl;
        }
      }
      if (!nearest) return;

      const altFrac = HB.Math.clamp(1 - Math.max(0, bestAlt) / 26000, 0.24, 1.0);
      const localAngle = Math.atan2(nearest.y - b.y, nearest.x - b.x) - b.angle;
      const r = Math.max(18, b.radius * 0.96);
      const span = 1.08;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      // Soft atmospheric bounce sheen
      ctx.strokeStyle = `rgba(92, 214, 255, ${(0.22 * altFrac).toFixed(3)})`;
      ctx.lineWidth = Math.max(4.5, r * 0.14);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.92, localAngle - span, localAngle + span);
      ctx.stroke();

      // Crisp pale-cyan sunlit limb edge highlight
      ctx.strokeStyle = `rgba(204, 245, 255, ${(0.36 * altFrac).toFixed(3)})`;
      ctx.lineWidth = Math.max(1.6, r * 0.045);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.95, localAngle - span * 0.72, localAngle + span * 0.72);
      ctx.stroke();
      ctx.restore();
    }

    render(world, camera) {
      const ctx = this.ctx;
      const sx = this.scaleX || this.dpr || 1;
      const sy = this.scaleY || this.dpr || 1;
      this._currentZoom = camera ? (camera.getEffectiveZoom ? camera.getEffectiveZoom() : camera.zoom || 1) : 1;

      ctx.save();
      ctx.setTransform(sx, 0, 0, sy, 0, 0);

      // 1. Deep void backdrop (cached 1984 OVA hand-painted cel indigo-nebula wash)
      this._drawBackground(ctx, camera);

      // 2. Multi-layer parallax starfield (screen-wrapped with 4-point anime cross-star glints)
      this._drawStarfield(ctx, camera);

      // 3. World-space render pass (silky smooth continuous camera transform)
      ctx.save();
      camera.applyTransform(ctx);

      // True-to-Scale Celestial Planets & Gravity Wells (rendered behind asteroids, routes & ships!)
      if (world.planets && world.planets.length > 0) {
        this._drawPlanets(ctx, world.planets, camera);
      }

      // Convoy Escort route line & Friendly Starbase underneath ships
      if (world.convoy && world.convoy.active) {
        this._drawConvoyRoute(ctx, world.convoy, camera);
        if (world.convoy.starbase) {
          this._drawStarbase(ctx, world.convoy.starbase, camera);
        }
      }

      // Active Gravity Vortices (swirling violet singularities under ships)
      if (world.vortices && world.vortices.length > 0) {
        this._drawVortices(ctx, world.vortices);
      }
      if (world.plasmaClouds && world.plasmaClouds.length > 0) {
        this._drawPlasmaClouds(ctx, world.plasmaClouds);
      }
      if (world.tractorBeams && world.tractorBeams.length > 0) {
        this._drawTractorBeams(ctx, world.tractorBeams);
      }
      if (
        (world.ppdVolleys && world.ppdVolleys.length > 0) ||
        (world.ppdWaves && world.ppdWaves.length > 0) ||
        (world.player && world.player.alive && world.player.weapons && world.player.weapons.some((sl) => sl && sl.def && sl.def.isPpd))
      ) {
        this._drawPpdVolleys(ctx, world.ppdVolleys || [], world.ppdWaves || [], world.player, world.ships);
      }
      if (world.decoys && world.decoys.length > 0) {
        this._drawWildWeaselDecoys(ctx, world.decoys);
      }

      // Size-tiered 1-split Asteroid Field Terrain
      if (world.asteroids && world.asteroids.length > 0) {
        this._drawAsteroids(ctx, world.asteroids, camera, world.planets);
      }

      // Fighter/Bomber wingtip contrail ribbons underneath ships
      this._drawShipWingTrails(ctx, world.ships);

      // Toggleable In-Battle Weapon Range & Turret Arc Overlay ([V] or auto-on in Tactical Pause)
      if (world.player && world.player.alive && (world.showTacticalArcs || world.tacticalPaused)) {
        this._drawPlayerTacticalArcs(ctx, world.player, camera);
      }

      // Projectiles & trails
      this._drawProjectiles(ctx, world.projectiles);

      // Multi-stage dying capital ships & spinning split hulks
      this._drawDeathCascadesAndHulks(ctx, world.effects);

      // Ships (player, wingmen, freighters & detected enemies; undetected contacts fade behind sensor fog)
      const isRaidConvoy = Boolean(
        world.convoy && world.convoy.active && world.convoy.side === 'raid'
      );
      for (let i = 0; i < world.ships.length; i++) {
        const ship = world.ships[i];
        if (!ship.alive) continue;
        const baseAlpha = ship.sensorAlpha !== undefined ? ship.sensorAlpha : 1;
        const isAllyView = world.player && ship.team === world.player.team;
        let cloakVis = 1.0;
        if (ship.cloaked || (ship.cloakAlpha !== undefined && ship.cloakAlpha < 0.99)) {
          const cA = ship.cloakAlpha !== undefined ? ship.cloakAlpha : 1.0;
          if (isAllyView) {
            cloakVis = HB.Math.lerp(0.38, 1.0, cA);
          } else {
            cloakVis = HB.Math.lerp(0.11, 1.0, cA);
          }
        }
        const alpha = baseAlpha * cloakVis;
        if (alpha >= 0.04) {
          if (alpha < 0.99) {
            ctx.save();
            ctx.globalAlpha = alpha;
            this._drawShip(ctx, ship, camera, world.asteroids, world.planets);
            ctx.restore();
          } else {
            this._drawShip(ctx, ship, camera, world.asteroids, world.planets);
          }
          // Hellbore 360° Enveloping Plasma Cage wrapping all 4 shield quadrants + flaring weakest quadrant!
          if ((ship.hellboreCageTimer || 0) > 0) {
            this._drawHellboreCage(ctx, ship);
          }
          // Ghostly violet-cyan cloak phase shimmer halo (bright timer arc + ambush-armed cue for player)
          if (ship.cloaked) {
            const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.011 + (ship.animPhase || 0));
            const rr = (ship.body.radius || 80) * 1.12;
            const revealed = (ship.cloakRevealTimer || 0) > 0;
            const elapsedStealth = (ship.cloakMaxDuration || 6.5) - (ship.cloakTimer || 0);
            const ambushArmed = Boolean(isAllyView && ship.isPlayer && elapsedStealth >= 1.0 && !revealed);
            ctx.save();
            ctx.translate(ship.body.x, ship.body.y);
            ctx.strokeStyle = ambushArmed
              ? `rgba(125, 211, 252, ${(0.62 + pulse * 0.30).toFixed(3)})`
              : isAllyView
                ? `rgba(167, 139, 250, ${(0.52 + pulse * 0.28).toFixed(3)})`
                : revealed
                  ? `rgba(56, 189, 248, ${(0.58 + pulse * 0.32).toFixed(3)})`
                  : `rgba(167, 139, 250, ${(0.14 + pulse * 0.10).toFixed(3)})`;
            ctx.lineWidth = isAllyView || revealed ? 2.4 : 1.4;
            ctx.setLineDash([12, 8]);
            ctx.beginPath();
            ctx.arc(0, 0, rr, 0, HB.Math.TWO_PI);
            ctx.stroke();
            ctx.setLineDash([]);
            if (isAllyView && ship.cloakMaxDuration > 0) {
              const frac = HB.Math.clamp((ship.cloakTimer || 0) / ship.cloakMaxDuration, 0, 1);
              ctx.strokeStyle = ambushArmed ? '#7dd3fc' : '#c4b5fd';
              ctx.lineWidth = 3.2;
              ctx.beginPath();
              ctx.arc(0, 0, rr + 6, -Math.PI * 0.5, -Math.PI * 0.5 + HB.Math.TWO_PI * frac);
              ctx.stroke();
            }
            if (ambushArmed) {
              const invZ = 1 / Math.max(camera.zoom || 1, 0.32);
              const labelY = -(rr + 22);
              ctx.font = `800 ${Math.round(10 * invZ)}px ui-monospace, Menlo, Consolas, monospace`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              const txt = 'AMBUSH +40% ARMED';
              const tw = ctx.measureText(txt).width + 12 * invZ;
              const th = 16 * invZ;
              ctx.fillStyle = 'rgba(12, 22, 42, 0.86)';
              ctx.strokeStyle = 'rgba(125, 211, 252, 0.82)';
              ctx.lineWidth = 1.2 * invZ;
              ctx.fillRect(-tw * 0.5, labelY - th * 0.5, tw, th);
              ctx.strokeRect(-tw * 0.5, labelY - th * 0.5, tw, th);
              ctx.fillStyle = '#bae6fd';
              ctx.fillText(txt, 0, labelY + 0.5 * invZ);
            }
            ctx.restore();
          }
          if (isRaidConvoy && ship.isFreighter && ship.detectedByPlayer !== false) {
            this._drawRaidFreighterObjectiveRing(ctx, ship, camera);
          }
        }
        // Fading 4-second ghost contact marker at last-known position when an enemy goes cold or behind cover
        if (ship.detectedByPlayer === false && ship.lastKnownPlayerPos && ship.lastKnownPlayerPos.age < 4.0) {
          const gp = ship.lastKnownPlayerPos;
          const fade = HB.Math.clamp(1 - gp.age / 4.0, 0, 1);
          const invZ = 1 / Math.max(camera.zoom || 1, 0.25);
          const rG = Math.max(16, (ship.body.radius || 22) * 0.95);
          ctx.save();
          ctx.translate(gp.x, gp.y);
          ctx.strokeStyle = `rgba(251, 146, 60, ${(0.55 * fade).toFixed(3)})`;
          ctx.lineWidth = Math.max(1.4, 1.6 * invZ);
          ctx.setLineDash([6 * invZ, 5 * invZ]);
          ctx.beginPath();
          ctx.moveTo(0, -rG);
          ctx.lineTo(rG, 0);
          ctx.lineTo(0, rG);
          ctx.lineTo(-rG, 0);
          ctx.closePath();
          ctx.stroke();
          ctx.setLineDash([]);
          const fp = HB.Math.clamp(9.5 * invZ, 9.5, 22);
          ctx.font = `700 ${fp.toFixed(1)}px ui-monospace, Menlo, Consolas, monospace`;
          ctx.fillStyle = `rgba(253, 186, 116, ${(0.62 * fade).toFixed(3)})`;
          ctx.textAlign = 'center';
          ctx.fillText('LAST CONTACT', 0, -rG - Math.max(8, 5 * invZ));
          ctx.restore();
        }
      }

      // Shattered Q-Shield arc fragments & dynamic 2-6 frame muzzle/explosion light washes
      this._drawShieldShards(ctx, world.effects.shieldShards);
      this._drawDynamicLightFlashes(ctx, world.effects.lightFlashes);

      if (world.perimeter && world.perimeter.active) {
        this._drawCampaignPerimeterRing(ctx, world.perimeter, camera);
      }
      if (world.capture && world.capture.active) {
        this._drawCaptureObjectiveOverlay(ctx, world.capture, camera);
      }
      if (Array.isArray(world.aptitudeRings) && world.aptitudeRings.length > 0) {
        this._drawAptitudeRings(ctx, world, camera);
      }
      this._drawCampaign2WorldOverlays(ctx, world, camera);

      // Continuous Channeled Laser beams, Particle Lances, Guarded Siphon Tethers, Repulsor cones & Arc lightning
      this._drawActiveBeams(ctx, world.ships);
      this._drawFlashLances(ctx, world.effects.flashLances);
      this._drawActiveTethers(ctx, world.ships);
      this._drawConeWaves(ctx, world.effects.coneWaves);
      this._drawLightningBolts(ctx, world.effects.lightningBolts);

      // Fixed-Hardpoint Nose Bore-Sight Guide (Fighters & Corvettes with fixed forward guns)
      if (world.player && world.player.alive) {
        this._drawPlayerBoreSight(ctx, world.player, camera);
      }

      // Manual Target Lock Bracket & First-Order Intercept Lead Diamond Pip
      if (world.lockedTarget && world.lockedTarget.alive && world.lockedTarget.detectedByPlayer !== false) {
        this._drawTargetLockBracket(ctx, world.lockedTarget, camera);
        if (world.player && world.player.alive) {
          this._drawTargetLeadPip(ctx, world.player, world.lockedTarget, camera);
        }
      }

      // Subtle Corvette/Frigate turret cursor convergence reticle
      if (
        world.player &&
        world.player.alive &&
        world.player.hasTurrets &&
        world.player.hasTurrets() &&
        typeof world.player.controls.aimWorldX === 'number'
      ) {
        this._drawTurretAimReticle(ctx, world.player, camera);
      }

      // Impact shockwave rings & particles (drawn ABOVE ships so shield hits & hull explosions pop!)
      this._drawRings(ctx, world.effects.rings);
      this._drawParticles(ctx, world.effects.particles);

      // Floating directional combat callouts
      this._drawCallouts(ctx, world.effects.callouts, camera);

      ctx.restore();

      // 4. Screen-space tactical overlays (multi-ship off-screen indicators & Solar Flare edge wash)
      if ((world.solarFlareTimer || 0) > 0) {
        const pulse = 0.5 + 0.5 * Math.sin((typeof performance !== 'undefined' ? performance.now() : 0) * 0.01);
        const grad = ctx.createRadialGradient(
          this.width * 0.5,
          0,
          40,
          this.width * 0.5,
          0,
          Math.max(this.width, this.height) * 0.72
        );
        grad.addColorStop(0, `rgba(251, 191, 36, ${(0.18 + pulse * 0.08).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(251, 191, 36, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, this.width, this.height);
      }
      if (world.player && world.player.alive) {
        let detectedEnemies = 0;
        const placedIndicators = [];
        for (let i = 0; i < world.ships.length; i++) {
          const sh = world.ships[i];
          if (!sh || !sh.alive || sh.isPlayer || sh.detectedByPlayer === false) continue;
          if (sh.team === 'enemy' && !sh.isOrbitalBase) detectedEnemies++;
          this._drawOffscreenTargetIndicator(ctx, world.player, sh, camera, world, placedIndicators);
        }
        // When all hostiles are hidden in sensor fog, show subtle LAST INTEL bearing so player knows where to search
        if (detectedEnemies === 0 && world.missionNavPoint) {
          const np = world.missionNavPoint;
          const sp = camera.worldToScreen(np.x, np.y);
          const margin = 46;
          const inView =
            sp.x >= margin && sp.x <= this.width - margin && sp.y >= margin && sp.y <= this.height - margin;
          if (!inView) {
            const cx = this.width * 0.5;
            const cy = this.height * 0.5;
            const ang = Math.atan2(sp.y - cy, sp.x - cx);
            const maxX = cx - margin;
            const maxY = cy - margin;
            const dx = Math.cos(ang);
            const dy = Math.sin(ang);
            const tx = Math.abs(dx) > 1e-4 ? maxX / Math.abs(dx) : 1e6;
            const ty = Math.abs(dy) > 1e-4 ? maxY / Math.abs(dy) : 1e6;
            const tEdge = Math.min(tx, ty);
            const ex = cx + dx * tEdge;
            const ey = cy + dy * tEdge;
            const dMeters = Math.round(HB.Math.dist(world.player.body.x, world.player.body.y, np.x, np.y));
            ctx.save();
            ctx.translate(ex, ey);
            ctx.rotate(ang);
            ctx.strokeStyle = 'rgba(251, 191, 36, 0.78)';
            ctx.fillStyle = 'rgba(251, 191, 36, 0.18)';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(11, 0);
            ctx.lineTo(-7, -7);
            ctx.lineTo(-4, 0);
            ctx.lineTo(-7, 7);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.restore();
            ctx.save();
            ctx.font = '700 10.5px ui-monospace, Menlo, Consolas, monospace';
            ctx.fillStyle = 'rgba(253, 224, 71, 0.85)';
            const intelText = `${np.label} ${(dMeters / 1000).toFixed(1)}km`;
            const halfTextW = ctx.measureText(intelText).width * 0.5 + 8;
            const labelX = HB.Math.clamp(ex, halfTextW, this.width - halfTextW);
            const labelY = ey > this.height - 52 ? ey - 18 : ey + 20;
            ctx.textAlign = 'center';
            ctx.fillText(intelText, labelX, labelY);
            ctx.restore();
          }
        }
        if (world.convoy && world.convoy.active && world.convoy.starbase) {
          this._drawOffscreenStarbaseIndicator(ctx, world.player, world.convoy.starbase, camera);
        }
      }

      ctx.restore();
    }

    /** Phase 2 + Campaign 2.0: Bounded Sector Perimeter Ring (GREEN when Tier 1 Safe Extraction is open!) */
    _drawCampaignPerimeterRing(ctx, perim, camera) {
      if (!perim || !perim.active) return;
      const invZoom = 1 / Math.max(camera.zoom || 1, 0.2);
      const warning = perim.timer > 0.05;
      const extract = Boolean(perim.extractReady);
      const pulse = 0.5 + 0.5 * Math.sin((typeof performance !== 'undefined' ? performance.now() : 0) * 0.008);
      ctx.save();
      ctx.strokeStyle = extract
        ? `rgba(52, 211, 153, ${(warning ? 0.85 : 0.42 + pulse * 0.22).toFixed(3)})`
        : warning
          ? `rgba(245, 158, 11, ${(0.55 + pulse * 0.35).toFixed(3)})`
          : 'rgba(148, 175, 206, 0.16)';
      ctx.lineWidth = Math.max(1.8, (warning || extract ? 3.2 : 1.6) * invZoom);
      ctx.setLineDash([28 * invZoom, 18 * invZoom]);
      ctx.beginPath();
      ctx.arc(0, 0, perim.radius || 2500, 0, HB.Math.TWO_PI);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    /** Phase 1 Aptitude Test: Glowing OVA Flight Rings, course guide line, clear flash & directional chevron */
    _drawAptitudeRings(ctx, world, camera) {
      const rings = world.aptitudeRings;
      if (!Array.isArray(rings) || rings.length === 0) return;
      const invZoom = 1 / Math.max(camera.zoom || 1, 0.25);
      const now = typeof performance !== 'undefined' ? performance.now() : 0;
      const pulse = 0.5 + 0.5 * Math.sin(now * 0.008);
      const spin = now * 0.0014;

      const activeIdx = rings.findIndex((r) => !r.cleared);

      // 1. Subtle dashed flight-path curve connecting remaining gates
      if (activeIdx >= 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.24)';
        ctx.lineWidth = Math.max(1.2, 1.8 * invZoom);
        ctx.setLineDash([12 * invZoom, 12 * invZoom]);
        ctx.beginPath();
        for (let i = activeIdx; i < rings.length; i++) {
          const r = rings[i];
          if (i === activeIdx) ctx.moveTo(r.x, r.y);
          else ctx.lineTo(r.x, r.y);
        }
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // 2. Draw each ring (cleared flash, active glowing gate, or upcoming preview gate)
      for (let i = 0; i < rings.length; i++) {
        const ring = rings[i];
        const rad = ring.radius || 76;
        const isActive = i === activeIdx;

        if (ring.cleared) {
          if ((ring.clearFlash || 0) <= 0) continue;
          const t = ring.clearFlash / 0.65;
          const expRad = rad + (1 - t) * 44;
          ctx.save();
          ctx.globalAlpha = t;
          ctx.strokeStyle = '#34d399';
          ctx.lineWidth = Math.max(2.2, 4.0 * invZoom);
          ctx.beginPath();
          ctx.arc(ring.x, ring.y, expRad, 0, HB.Math.TWO_PI);
          ctx.stroke();
          ctx.restore();
          continue;
        }

        ctx.save();
        if (isActive) {
          // Luminous cyan center aperture glow
          const grad = ctx.createRadialGradient(ring.x, ring.y, rad * 0.25, ring.x, ring.y, rad * 1.15);
          grad.addColorStop(0, `rgba(56, 189, 248, ${(0.08 + pulse * 0.08).toFixed(3)})`);
          grad.addColorStop(0.78, `rgba(56, 189, 248, ${(0.22 + pulse * 0.14).toFixed(3)})`);
          grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(ring.x, ring.y, rad * 1.15, 0, HB.Math.TWO_PI);
          ctx.fill();

          // Outer solid ring + rotating cyan bracket arcs
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = Math.max(2.2, 3.2 * invZoom);
          ctx.beginPath();
          ctx.arc(ring.x, ring.y, rad, 0, HB.Math.TWO_PI);
          ctx.stroke();

          ctx.strokeStyle = '#e0f2fe';
          ctx.lineWidth = Math.max(1.6, 2.2 * invZoom);
          for (let b = 0; b < 4; b++) {
            const a0 = spin + b * (Math.PI * 0.5) - 0.22;
            const a1 = spin + b * (Math.PI * 0.5) + 0.22;
            ctx.beginPath();
            ctx.arc(ring.x, ring.y, rad + 9 * invZoom, a0, a1);
            ctx.stroke();
          }

          // Crisp OVA gate callout label
          ctx.font = `800 ${Math.round(12 * invZoom)}px ui-monospace, Menlo, Consolas, monospace`;
          ctx.textAlign = 'center';
          ctx.fillStyle = '#7dd3fc';
          ctx.fillText(`FLY THROUGH · ${ring.label || `GATE 0${i + 1}`}`, ring.x, ring.y - rad - 16 * invZoom);
        } else {
          // Upcoming ring preview (soft dimmed dotted outline)
          ctx.strokeStyle = 'rgba(125, 211, 252, 0.36)';
          ctx.lineWidth = Math.max(1.4, 2.0 * invZoom);
          ctx.setLineDash([8 * invZoom, 8 * invZoom]);
          ctx.beginPath();
          ctx.arc(ring.x, ring.y, rad, 0, HB.Math.TWO_PI);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.font = `700 ${Math.round(10.5 * invZoom)}px ui-monospace, Menlo, Consolas, monospace`;
          ctx.textAlign = 'center';
          ctx.fillStyle = 'rgba(148, 175, 206, 0.65)';
          ctx.fillText(ring.label || `GATE 0${i + 1}`, ring.x, ring.y - rad - 12 * invZoom);
        }
        ctx.restore();
      }

      // 3. Directional cyan chevron around the player pointing toward the active ring
      if (activeIdx >= 0 && world.player && world.player.alive) {
        const target = rings[activeIdx];
        const px = world.player.body.x;
        const py = world.player.body.y;
        const dist = HB.Math.dist(px, py, target.x, target.y);
        if (dist > 140) {
          const ang = Math.atan2(target.y - py, target.x - px);
          const orbitR = 54 * invZoom;
          const cx = px + Math.cos(ang) * orbitR;
          const cy = py + Math.sin(ang) * orbitR;
          const sz = 7.5 * invZoom;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(ang);
          ctx.fillStyle = '#38bdf8';
          ctx.strokeStyle = '#06131f';
          ctx.lineWidth = 1.4 * invZoom;
          ctx.beginPath();
          ctx.moveTo(sz * 1.25, 0);
          ctx.lineTo(-sz * 0.8, -sz * 0.75);
          ctx.lineTo(-sz * 0.35, 0);
          ctx.lineTo(-sz * 0.8, sz * 0.75);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    /** Campaign 2.0: Render Wreck Recovery Pod, Living Sector Event Hold-Rings & Ancient Aravel Gate Megastructure */
    _drawCampaign2WorldOverlays(ctx, world, camera) {
      const invZoom = 1 / Math.max(camera.zoom || 1, 0.25);
      const now = typeof performance !== 'undefined' ? performance.now() : 0;
      const pulse = 0.5 + 0.5 * Math.sin(now * 0.007);

      const drawHoldRing = (x, y, radius, progress, color, label, inside, done) => {
        ctx.save();
        ctx.strokeStyle = done ? 'rgba(82, 229, 183, 0.45)' : color;
        ctx.globalAlpha = done ? 0.45 : 0.55 + pulse * 0.3;
        ctx.lineWidth = Math.max(1.6, 2.2 * invZoom);
        ctx.setLineDash([12 * invZoom, 8 * invZoom]);
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, HB.Math.TWO_PI);
        ctx.stroke();
        ctx.setLineDash([]);

        if (progress > 0 && !done) {
          ctx.globalAlpha = 0.95;
          ctx.lineWidth = Math.max(3, 4.2 * invZoom);
          ctx.beginPath();
          ctx.arc(x, y, radius + 7 * invZoom, -Math.PI * 0.5, -Math.PI * 0.5 + HB.Math.TWO_PI * progress);
          ctx.stroke();
        }

        // Core beacon diamond
        ctx.globalAlpha = 0.95;
        ctx.fillStyle = color;
        const sz = Math.max(7, 10 * invZoom);
        ctx.beginPath();
        ctx.moveTo(x, y - sz);
        ctx.lineTo(x + sz, y);
        ctx.lineTo(x, y + sz);
        ctx.lineTo(x - sz, y);
        ctx.closePath();
        ctx.fill();

        // Crisp tactical label
        ctx.font = `700 ${Math.round(11 * invZoom)}px ui-monospace, Menlo, Consolas, monospace`;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#f8fafc';
        const pct = progress > 0 && !done ? ` · ${Math.round(progress * 100)}%` : done ? ' · COMPLETE' : '';
        ctx.fillText(`${label}${pct}`, x, y - radius - 10 * invZoom);
        ctx.restore();
      };

      // 1. Optional Wreck Recovery Pod (Section 11)
      if (world.wreckPod && world.wreckPod.active) {
        const wp = world.wreckPod;
        drawHoldRing(
          wp.x,
          wp.y,
          wp.radius || 210,
          wp.progress || 0,
          '#facc15',
          `WRECK POD: ${(wp.modName || 'FIELD MOD').toUpperCase()}`,
          wp.playerInside,
          wp.recovered
        );
      }

      // 2. Living Sector Deck Proximity Event Rings (Events #4, #7, #11, #13, #15)
      if (world.sectorEvents && Array.isArray(world.sectorEvents.rings)) {
        for (let i = 0; i < world.sectorEvents.rings.length; i++) {
          const r = world.sectorEvents.rings[i];
          if (r.completed) continue;
          drawHoldRing(r.x, r.y, r.radius, r.progress || 0, r.color || '#38bdf8', r.label, r.playerInside, false);
        }
      }

      // 3. Act 3 Finale: The Ancient Aravel Gate Megastructure
      if (world.aravelGate && world.aravelGate.active) {
        const g = world.aravelGate;
        const r = g.radius || 210;
        ctx.save();
        // Luminous cyan alien transit aperture glow
        const apertureGrad = ctx.createRadialGradient(g.x, g.y, r * 0.25, g.x, g.y, r * 1.12);
        apertureGrad.addColorStop(0, `rgba(56, 189, 248, ${(0.16 + pulse * 0.08).toFixed(3)})`);
        apertureGrad.addColorStop(0.75, 'rgba(14, 165, 233, 0.26)');
        apertureGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = apertureGrad;
        ctx.beginPath();
        ctx.arc(g.x, g.y, r * 1.12, 0, HB.Math.TWO_PI);
        ctx.fill();

        // Seamless dark-obsidian alien transit ring
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 26;
        ctx.beginPath();
        ctx.arc(g.x, g.y, r, 0, HB.Math.TWO_PI);
        ctx.stroke();

        // Ancient glowing cyan inner rail + ink cel outline
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(g.x, g.y, r - 11, 0, HB.Math.TWO_PI);
        ctx.stroke();

        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(g.x, g.y, r + 13, 0, HB.Math.TWO_PI);
        ctx.stroke();

        // Clunky human-bolted control modules, floodlights & radar rigs around the ring
        for (let k = 0; k < 6; k++) {
          const ang = (k / 6) * HB.Math.TWO_PI + 0.3;
          const mx = g.x + Math.cos(ang) * (r + 8);
          const my = g.y + Math.sin(ang) * (r + 8);
          ctx.save();
          ctx.translate(mx, my);
          ctx.rotate(ang);
          ctx.fillStyle = '#5c4b3b';
          ctx.strokeStyle = '#070b14';
          ctx.lineWidth = 2;
          ctx.fillRect(-10, -16, 22, 32);
          ctx.strokeRect(-10, -16, 22, 32);
          // Amber human floodlight lamp
          ctx.fillStyle = '#fbbf24';
          ctx.fillRect(-8, -4, 4, 8);
          ctx.restore();
        }

        ctx.font = `800 ${Math.round(12 * invZoom)}px ui-monospace, Menlo, Consolas, monospace`;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#7dd3fc';
        ctx.fillText(`ANCIENT ARAVEL GATE · INTEGRITY ${Math.round(g.integrity)}%`, g.x, g.y - r - 24 * invZoom);
        ctx.restore();
      }
    }

    /** Phase 2: Intact Station Capture Ring, Suppression Prompt & Radial Boarding Progress Arc */
    _drawCaptureObjectiveOverlay(ctx, cap, camera) {
      if (!cap || !cap.active || !cap.station || !cap.station.alive) return;
      const st = cap.station;
      const invZoom = 1 / Math.max(camera.zoom || 1, 0.25);
      const pulse = 0.5 + 0.5 * Math.sin((typeof performance !== 'undefined' ? performance.now() : 0) * 0.007);
      const r = cap.radius || 270;

      ctx.save();
      // Outer boarding zone circle
      if (cap.state === 'captured') {
        ctx.strokeStyle = 'rgba(82, 229, 183, 0.55)';
      } else if (cap.state === 'suppressed') {
        ctx.strokeStyle = cap.playerInside
          ? `rgba(56, 189, 248, ${(0.72 + pulse * 0.24).toFixed(3)})`
          : `rgba(56, 189, 248, ${(0.38 + pulse * 0.25).toFixed(3)})`;
      } else {
        ctx.strokeStyle = `rgba(245, 158, 11, ${(0.24 + pulse * 0.14).toFixed(3)})`;
      }
      ctx.lineWidth = Math.max(1.8, 2.2 * invZoom);
      ctx.setLineDash([14 * invZoom, 10 * invZoom]);
      ctx.beginPath();
      ctx.arc(st.body.x, st.body.y, r, 0, HB.Math.TWO_PI);
      ctx.stroke();
      ctx.setLineDash([]);

      // Radial capture fill arc when suppressed / boarding
      if (cap.state === 'suppressed' && cap.progress > 0.01) {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = Math.max(3.5, 4.5 * invZoom);
        ctx.beginPath();
        ctx.arc(
          st.body.x,
          st.body.y,
          r - 6 * invZoom,
          -Math.PI * 0.5,
          -Math.PI * 0.5 + HB.Math.TWO_PI * Math.min(1, cap.progress)
        );
        ctx.stroke();
      }

      // Crisp overhead tactical objective tag
      const label =
        cap.state === 'captured'
          ? `${cap.name} · CAPTURED INTACT`
          : cap.state === 'suppressed'
            ? cap.playerInside
              ? `BOARDING ${cap.name} · ${Math.round(cap.progress * 100)}%`
              : `${cap.name} DISABLED — ENTER RING TO CAPTURE`
            : `${cap.name} · SUPPRESS <35% HULL TO BOARD`;
      const col =
        cap.state === 'captured'
          ? '#6ee7b7'
          : cap.state === 'suppressed'
            ? '#7dd3fc'
            : '#fde68a';
      ctx.font = `800 ${Math.round(11 * Math.min(invZoom, 1.5))}px ui-monospace, Menlo, Consolas, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = col;
      ctx.fillText(label, st.body.x, st.body.y + r + 10 * Math.min(invZoom, 1.4));
      ctx.restore();
    }

    _ensureBackdropCaches() {
      if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
        return;
      }
      const cw = Math.max(64, Math.round(this.width * 0.25));
      const ch = Math.max(64, Math.round(this.height * 0.25));

      if (!this._bgCache || this._bgCache.width !== cw || this._bgCache.height !== ch) {
        const bg = document.createElement('canvas');
        bg.width = cw;
        bg.height = ch;
        const bctx = bg.getContext && bg.getContext('2d');
        if (bctx) {
          const bgGrad = bctx.createLinearGradient(0, 0, cw, ch);
          bgGrad.addColorStop(0, '#050914');
          bgGrad.addColorStop(0.52, '#081022');
          bgGrad.addColorStop(1, '#0b0e1e');
          bctx.fillStyle = bgGrad;
          bctx.fillRect(0, 0, cw, ch);

          const radA = Math.max(cw, ch) * 0.56;
          const g1 = bctx.createRadialGradient(cw * 0.26, ch * 0.3, radA * 0.06, cw * 0.26, ch * 0.3, radA);
          g1.addColorStop(0, 'rgba(34, 82, 148, 0.17)');
          g1.addColorStop(0.45, 'rgba(24, 54, 112, 0.08)');
          g1.addColorStop(1, 'rgba(10, 20, 46, 0)');
          bctx.fillStyle = g1;
          bctx.fillRect(0, 0, cw, ch);

          const g2 = bctx.createRadialGradient(cw * 0.78, ch * 0.74, radA * 0.04, cw * 0.78, ch * 0.74, radA * 0.88);
          g2.addColorStop(0, 'rgba(116, 52, 118, 0.11)');
          g2.addColorStop(0.5, 'rgba(54, 34, 92, 0.06)');
          g2.addColorStop(1, 'rgba(10, 14, 34, 0)');
          bctx.fillStyle = g2;
          bctx.fillRect(0, 0, cw, ch);
          this._bgCache = bg;
        }
      }
    }

    _drawBackground(ctx) {
      this._ensureBackdropCaches();
      if (this._bgCache) {
        ctx.drawImage(this._bgCache, 0, 0, this.width, this.height);
      } else {
        ctx.fillStyle = '#070e1d';
        ctx.fillRect(0, 0, this.width, this.height);
      }
    }

    _drawVignette() {
      // Handled with zero 2D-canvas overdraw by CSS .game-shell::after
    }

    _drawStarfield(ctx, camera) {
      const nowSec = typeof performance !== 'undefined' ? performance.now() * 0.001 : 0;

      for (let l = 0; l < this.starLayers.length; l++) {
        const layer = this.starLayers[l];
        const tile = layer.tileSize;
        const p = layer.parallax;
        const layerAlpha = l === 0 ? 0.42 : l === 1 ? 0.62 : 0.85;

        // Subtle parallax shift modulated softly by zoom so zooming feels deep
        const offsetX = -camera.x * p * Math.pow(camera.zoom, 0.35);
        const offsetY = -camera.y * p * Math.pow(camera.zoom, 0.35);

        const startX = ((offsetX % tile) + tile) % tile;
        const startY = ((offsetY % tile) + tile) % tile;

        for (let i = 0; i < layer.stars.length; i++) {
          const st = layer.stars[i];
          const sx = (st.x + startX) % tile;
          const sy = (st.y + startY) % tile;

          for (let tx = sx - tile; tx < this.width + 6; tx += tile) {
            if (tx < -6) continue;
            for (let ty = sy - tile; ty < this.height + 6; ty += tile) {
              if (ty < -6) continue;
              if (st.glint) {
                // Iconic 1984 anime 4-point cross-star diamond glint
                const tw = 0.65 + 0.35 * Math.sin(nowSec * 2.4 + st.phase);
                const arm = (st.size * 2.4 + 1.8) * tw;
                ctx.save();
                ctx.globalAlpha = layerAlpha * (0.72 + 0.28 * tw);
                ctx.strokeStyle = st.tint;
                ctx.lineWidth = 1.0;
                ctx.beginPath();
                ctx.moveTo(tx - arm, ty);
                ctx.lineTo(tx + arm, ty);
                ctx.moveTo(tx, ty - arm);
                ctx.lineTo(tx, ty + arm);
                ctx.stroke();
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.arc(tx, ty, Math.max(1.0, st.size * 0.52), 0, HB.Math.TWO_PI);
                ctx.fill();
                ctx.restore();
              } else {
                ctx.fillStyle = layer.color;
                ctx.fillRect(tx, ty, st.size, st.size);
              }
            }
          }
        }
      }
    }

    /**
     * Multi-scale adaptive world grid.
     * Dynamically cross-fades power-of-4 grid levels (160, 640, 2560, 10240, 40960)
     * so zooming out all the way to 0.025x (Full Planetary Scale) stays crystal clear.
     */
    _drawAdaptiveWorldGrid(ctx, camera) {
      const bounds = camera.getVisibleWorldBounds(120);
      const scales = [160, 640, 2560, 10240, 40960];

      ctx.save();
      for (let sIdx = 0; sIdx < scales.length; sIdx++) {
        const spacing = scales[sIdx];
        const screenStep = spacing * camera.zoom;

        // Fade grid level in/out smoothly based on apparent pixel spacing
        if (screenStep < 26 || screenStep > 680) continue;

        let alpha = 1;
        if (screenStep < 75) {
          alpha = (screenStep - 26) / 49;
        } else if (screenStep > 360) {
          alpha = 1 - (screenStep - 360) / 320;
        }
        alpha = HB.Math.clamp(alpha, 0, 1);

        const isMajor = sIdx >= 1;
        const baseOpacity = isMajor ? 0.085 : 0.055;
        ctx.strokeStyle = `rgba(138, 168, 204, ${(baseOpacity * alpha).toFixed(4)})`;
        ctx.lineWidth = 1 / camera.zoom;

        const firstX = Math.floor(bounds.left / spacing) * spacing;
        const firstY = Math.floor(bounds.top / spacing) * spacing;

        ctx.beginPath();
        for (let x = firstX; x <= bounds.right; x += spacing) {
          ctx.moveTo(x, bounds.top);
          ctx.lineTo(x, bounds.bottom);
        }
        for (let y = firstY; y <= bounds.bottom; y += spacing) {
          ctx.moveTo(bounds.left, y);
          ctx.lineTo(bounds.right, y);
        }
        ctx.stroke();

        // Subtle intersection crosshairs & coordinate labels on comfortable major scale
        if (screenStep >= 110 && screenStep <= 360) {
          const tick = 5 / camera.zoom;
          ctx.strokeStyle = `rgba(160, 192, 228, ${(0.18 * alpha).toFixed(4)})`;
          ctx.beginPath();
          for (let x = firstX; x <= bounds.right; x += spacing) {
            for (let y = firstY; y <= bounds.bottom; y += spacing) {
              ctx.moveTo(x - tick, y);
              ctx.lineTo(x + tick, y);
              ctx.moveTo(x, y - tick);
              ctx.lineTo(x, y + tick);
            }
          }
          ctx.stroke();

          ctx.fillStyle = `rgba(128, 154, 186, ${(0.28 * alpha).toFixed(4)})`;
          ctx.font = `${10 / camera.zoom}px ui-monospace, Menlo, Consolas, monospace`;
          for (let x = firstX; x <= bounds.right; x += spacing) {
            for (let y = firstY; y <= bounds.bottom; y += spacing) {
              const gx = Math.round(x / 100);
              const gy = Math.round(y / 100);
              ctx.fillText(`${gx},${gy}`, x + 7 / camera.zoom, y - 6 / camera.zoom);
            }
          }
        }
      }
      ctx.restore();
    }

    /**
     * Render True-to-Scale Celestial Planets (3,200m radius) with:
     * - Faint outer GRAVITY WELL ring (9,600m)
     * - Multi-layer Rayleigh atmospheric cobalt-cyan limb halo (3,200m -> 3,620m)
     * - Clipped procedural sphere: oceanic gradient, continents, craters, drifting cloud bands,
     *   dramatic NW sunlit limb -> SE midnight-indigo terminator shadow & nightside city lights
     * - Crisp tactical ATMOSPHERE (3,480m) & LOW ORBIT (4,150m) altitude rings
     */
    _drawPlanets(ctx, planets, camera) {
      if (!planets || planets.length === 0) return;
      const bounds = camera.getVisibleWorldBounds(500);
      const invZoom = 1 / Math.max(camera.zoom, 0.02);

      for (let i = 0; i < planets.length; i++) {
        const pl = planets[i];
        if (!pl) continue;

        const r = pl.radius;
        const atmR = pl.atmosphereRadius || r + 280;
        const wellR = pl.gravityWellRadius || 9600;
        const cullR = Math.max(wellR, atmR + 500);

        if (
          pl.x + cullR < bounds.left ||
          pl.x - cullR > bounds.right ||
          pl.y + cullR < bounds.top ||
          pl.y - cullR > bounds.bottom
        ) {
          continue;
        }

        const sunX = pl.sunDirX !== undefined ? pl.sunDirX : Math.cos(-2.25);
        const sunY = pl.sunDirY !== undefined ? pl.sunDirY : Math.sin(-2.25);
        const sunAng = pl.sunDirAngle !== undefined ? pl.sunDirAngle : Math.atan2(sunY, sunX);

        ctx.save();
        ctx.translate(pl.x, pl.y);

        // 1. Faint Outer Gravity Well Guide Ring (9,600m — readable especially when zoomed out!)
        if (wellR > atmR + 200) {
          const wellAlpha = HB.Math.clamp(0.16 - camera.zoom * 0.14, 0.045, 0.14);
          ctx.save();
          ctx.strokeStyle = `rgba(104, 152, 232, ${wellAlpha.toFixed(3)})`;
          ctx.lineWidth = Math.max(2.0, 1.3 * invZoom);
          ctx.setLineDash([28 * Math.min(invZoom, 14), 22 * Math.min(invZoom, 14)]);
          ctx.beginPath();
          ctx.arc(0, 0, wellR, 0, HB.Math.TWO_PI);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }

        // 1b. Geosynchronous Orbit (GSO) & Lower Orbital Shell Hairlines (single source of truth on Planet)
        const gsoR = pl.geoSyncRadius || r + 7600;
        if (gsoR > atmR + 300) {
          ctx.save();
          const lowR = pl.lowOrbitRadius || r + 2600;
          const midR = pl.midOrbitRadius || Math.round((lowR + gsoR) * 0.5);
          ctx.strokeStyle = 'rgba(192, 132, 252, 0.11)';
          ctx.lineWidth = Math.max(1.4, 0.95 * Math.min(invZoom, 6));
          ctx.setLineDash([20 * Math.min(invZoom, 8), 22 * Math.min(invZoom, 8)]);
          ctx.beginPath();
          ctx.arc(0, 0, lowR, 0, HB.Math.TWO_PI);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(0, 0, midR, 0, HB.Math.TWO_PI);
          ctx.stroke();

          // Crisp Geosynchronous Orbit (GSO) Ring
          ctx.strokeStyle = 'rgba(255, 196, 94, 0.26)';
          ctx.lineWidth = Math.max(2.0, 1.45 * Math.min(invZoom, 8));
          ctx.setLineDash([28 * Math.min(invZoom, 10), 18 * Math.min(invZoom, 10)]);
          ctx.beginPath();
          ctx.arc(0, 0, gsoR, 0, HB.Math.TWO_PI);
          ctx.stroke();
          ctx.setLineDash([]);

          // Subtle tactical GSO callout label on the northern horizon
          const gsoAlt = Math.round(gsoR - r);
          const fontPx = HB.Math.clamp(11 * invZoom, 11, 110);
          ctx.font = `700 ${fontPx.toFixed(1)}px monospace`;
          ctx.fillStyle = 'rgba(255, 206, 118, 0.6)';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          ctx.fillText(`GSO · ${(gsoAlt / 1000).toFixed(1)}km`, 0, -gsoR - Math.max(12, 8 * invZoom));
          ctx.restore();
        }

        // 2. Multi-Layer Outer Rayleigh Atmospheric Glow proportional to atmosphere height
        const atmBand = Math.max(360, pl.atmosphereHeight || atmR - r || 850);
        const haloOuterR = atmR + Math.round(atmBand * 0.72);
        const haloGrad = ctx.createRadialGradient(0, 0, r * 0.97, 0, 0, haloOuterR);
        haloGrad.addColorStop(0, 'rgba(64, 186, 245, 0.34)');
        haloGrad.addColorStop(0.32, 'rgba(54, 162, 235, 0.22)');
        haloGrad.addColorStop(0.68, 'rgba(42, 118, 212, 0.09)');
        haloGrad.addColorStop(1, 'rgba(24, 68, 156, 0)');
        ctx.fillStyle = haloGrad;
        ctx.beginPath();
        ctx.arc(0, 0, haloOuterR, 0, HB.Math.TWO_PI);
        ctx.fill();

        // Bright sunlit NW upper-atmosphere crescent bloom proportional to atmosphere band
        const litHaloX = sunX * r * 0.18;
        const litHaloY = sunY * r * 0.18;
        const litHaloOuter = atmR + Math.round(atmBand * 0.45);
        const litHaloGrad = ctx.createRadialGradient(
          litHaloX,
          litHaloY,
          r * 0.9,
          litHaloX,
          litHaloY,
          litHaloOuter
        );
        litHaloGrad.addColorStop(0, 'rgba(128, 228, 255, 0.28)');
        litHaloGrad.addColorStop(0.45, 'rgba(76, 201, 240, 0.14)');
        litHaloGrad.addColorStop(1, 'rgba(76, 201, 240, 0)');
        ctx.fillStyle = litHaloGrad;
        ctx.beginPath();
        ctx.arc(0, 0, litHaloOuter + 60, 0, HB.Math.TWO_PI);
        ctx.fill();

        // 3. Planetary Sphere Disc (clipped strictly to r = 3,200m)
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, HB.Math.TWO_PI);
        ctx.clip();

        // 3a. 1984 OVA painted-cel deep cobalt-cerulean ocean gradient illuminated from NW sun
        const baseGrad = ctx.createRadialGradient(
          sunX * r * 0.54,
          sunY * r * 0.54,
          r * 0.08,
          0,
          0,
          r * 1.18
        );
        baseGrad.addColorStop(0, '#4ea3c8');
        baseGrad.addColorStop(0.28, '#28648f');
        baseGrad.addColorStop(0.62, '#133058');
        baseGrad.addColorStop(1, '#071126');
        ctx.fillStyle = baseGrad;
        ctx.fillRect(-r, -r, r * 2, r * 2);

        // 3b & 3c. Deterministic Hand-Inked Cel Continents & Craters (locked to GSO rotation)
        ctx.save();
        ctx.rotate(pl.surfacePhase || 0);
        if (pl.continents && pl.continents.length > 0) {
          for (let c = 0; c < pl.continents.length; c++) {
            const cont = pl.continents[c];
            const verts = cont.vertices;
            if (!verts || verts.length < 3) continue;

            ctx.beginPath();
            for (let v = 0; v < verts.length; v++) {
              const vx = verts[v].x * r;
              const vy = verts[v].y * r;
              if (v === 0) ctx.moveTo(vx, vy);
              else ctx.lineTo(vx, vy);
            }
            ctx.closePath();

            if (cont.tone === 'ochre') {
              ctx.fillStyle = 'rgba(176, 144, 102, 0.52)';
              ctx.strokeStyle = 'rgba(18, 28, 46, 0.44)';
            } else if (cont.tone === 'teal') {
              ctx.fillStyle = 'rgba(52, 138, 132, 0.50)';
              ctx.strokeStyle = 'rgba(14, 28, 46, 0.42)';
            } else {
              ctx.fillStyle = 'rgba(96, 120, 152, 0.48)';
              ctx.strokeStyle = 'rgba(14, 22, 38, 0.42)';
            }
            ctx.lineWidth = Math.max(4.5, 2.5 * Math.min(invZoom, 8));
            ctx.fill();
            ctx.stroke();

            // Subtle crisp sunlit shelf highlight along inner shoreline
            ctx.strokeStyle =
              cont.tone === 'ochre'
                ? 'rgba(232, 206, 162, 0.28)'
                : 'rgba(148, 226, 232, 0.24)';
            ctx.lineWidth = Math.max(2.2, 1.3 * Math.min(invZoom, 7));
            ctx.stroke();
          }
        }

        if (pl.craters && pl.craters.length > 0) {
          for (let c = 0; c < pl.craters.length; c++) {
            const cr = pl.craters[c];
            const cx = cr.x * r;
            const cy = cr.y * r;
            const crR = cr.r * r;

            ctx.fillStyle = 'rgba(9, 16, 30, 0.40)';
            ctx.beginPath();
            ctx.arc(cx, cy, crR, 0, HB.Math.TWO_PI);
            ctx.fill();

            ctx.strokeStyle = 'rgba(10, 16, 28, 0.46)';
            ctx.lineWidth = Math.max(2.2, crR * 0.06);
            ctx.stroke();

            ctx.strokeStyle = 'rgba(202, 232, 250, 0.32)';
            ctx.lineWidth = Math.max(2.6, crR * 0.085);
            ctx.beginPath();
            ctx.arc(cx, cy, crR, sunAng - 1.15, sunAng + 1.15);
            ctx.stroke();
          }
        }
        ctx.restore();

        // 3d. Stylized 1984 OVA Painted Atmospheric Cloud Swirl Ribbons (soft cel body + crisp sunlit crest)
        if (pl.cloudBands && pl.cloudBands.length > 0) {
          ctx.save();
          ctx.rotate(-0.18);
          for (let b = 0; b < pl.cloudBands.length; b++) {
            const band = pl.cloudBands[b];
            const yLat = band.lat * r;
            const bandH = band.width * r;
            const drift = Math.sin(pl.cloudPhase * band.speedMult + band.phaseOffset) * r * 0.28;
            const spanW = r * (0.95 + band.arcSpan * 0.55);

            // Soft cool-blue cel cloud underside shadow
            ctx.strokeStyle = `rgba(92, 152, 206, ${(band.alpha * 0.48).toFixed(3)})`;
            ctx.lineWidth = bandH * 1.06;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(-spanW + drift + bandH * 0.12, yLat + bandH * 0.34);
            ctx.quadraticCurveTo(drift + bandH * 0.12, yLat - bandH * 0.3, spanW + drift + bandH * 0.12, yLat + bandH * 0.34);
            ctx.stroke();

            // Crisp cream-white painted OVA cloud ribbon
            ctx.strokeStyle = `rgba(232, 246, 255, ${(band.alpha * 1.22).toFixed(3)})`;
            ctx.lineWidth = bandH * 0.82;
            ctx.beginPath();
            ctx.moveTo(-spanW + drift, yLat + bandH * 0.22);
            ctx.quadraticCurveTo(drift, yLat - bandH * 0.45, spanW + drift, yLat + bandH * 0.22);
            ctx.stroke();
          }
          ctx.restore();
        }

        // 3e. Iconic 1984 OVA Stepped Dusk Terminator (sunlit cyan -> warm rose-violet dusk band -> midnight cel indigo)
        const termGrad = ctx.createLinearGradient(
          sunX * r * 1.05,
          sunY * r * 1.05,
          -sunX * r * 1.02,
          -sunY * r * 1.02
        );
        termGrad.addColorStop(0, 'rgba(202, 244, 255, 0.08)');
        termGrad.addColorStop(0.38, 'rgba(12, 24, 42, 0.02)');
        termGrad.addColorStop(0.50, 'rgba(138, 66, 98, 0.30)');
        termGrad.addColorStop(0.60, 'rgba(34, 26, 66, 0.68)');
        termGrad.addColorStop(0.74, 'rgba(10, 14, 34, 0.86)');
        termGrad.addColorStop(1, 'rgba(4, 7, 18, 0.94)');
        ctx.fillStyle = termGrad;
        ctx.fillRect(-r, -r, r * 2, r * 2);

        // Subtle spherical limb darkening around edges of the globe
        const edgeGrad = ctx.createRadialGradient(0, 0, r * 0.72, 0, 0, r);
        edgeGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
        edgeGrad.addColorStop(0.84, 'rgba(4, 10, 22, 0.22)');
        edgeGrad.addColorStop(1, 'rgba(3, 8, 18, 0.58)');
        ctx.fillStyle = edgeGrad;
        ctx.fillRect(-r, -r, r * 2, r * 2);

        // 3f. Faint Warm Amber Orbital City-Light Flecks (strictly on the dark nightside!)
        if (pl.cityClusters && pl.cityClusters.length > 0) {
          for (let c = 0; c < pl.cityClusters.length; c++) {
            const cl = pl.cityClusters[c];
            for (let l = 0; l < cl.lights.length; l++) {
              const lt = cl.lights[l];
              const sunDot = lt.x * sunX + lt.y * sunY;
              if (sunDot > 0.06) continue;
              const nightStrength = HB.Math.clamp((0.06 - sunDot) / 0.24, 0, 1);
              const lx = lt.x * r;
              const ly = lt.y * r;
              const lr = Math.max(2.8, lt.size * r, 1.15 * Math.min(invZoom, 6));

              ctx.fillStyle = `rgba(255, 194, 104, ${(0.22 * lt.brightness * nightStrength).toFixed(3)})`;
              ctx.beginPath();
              ctx.arc(lx, ly, lr * 2.3, 0, HB.Math.TWO_PI);
              ctx.fill();

              ctx.fillStyle = `rgba(255, 224, 152, ${(0.72 * lt.brightness * nightStrength).toFixed(3)})`;
              ctx.beginPath();
              ctx.arc(lx, ly, lr, 0, HB.Math.TWO_PI);
              ctx.fill();
            }
          }
        }

        // 3g. Crisp 1984 OVA Sunlit Atmospheric Limb Highlight Crescent
        ctx.strokeStyle = 'rgba(136, 234, 255, 0.82)';
        ctx.lineWidth = Math.max(6.5, 5.0 * Math.min(invZoom, 12));
        ctx.beginPath();
        ctx.arc(0, 0, r - 2, sunAng - 1.48, sunAng + 1.48);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(240, 252, 255, 0.72)';
        ctx.lineWidth = Math.max(2.6, 2.0 * Math.min(invZoom, 10));
        ctx.beginPath();
        ctx.arc(0, 0, r - 1, sunAng - 1.12, sunAng + 1.12);
        ctx.stroke();

        ctx.restore(); // end planetary disc clip

        // Hand-inked dark rim + cool azure outer edge around full horizon
        ctx.strokeStyle = 'rgba(8, 14, 26, 0.88)';
        ctx.lineWidth = Math.max(3.6, 2.8 * Math.min(invZoom, 10));
        ctx.beginPath();
        ctx.arc(0, 0, r + 1.5, 0, HB.Math.TWO_PI);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(92, 166, 232, 0.42)';
        ctx.lineWidth = Math.max(2.0, 1.4 * Math.min(invZoom, 10));
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, HB.Math.TWO_PI);
        ctx.stroke();

        // 4. Faint Dashed Tactical Altitude Rings (ATMOSPHERE & LOW ORBIT from Planet single source of truth)
        const dashScale = Math.min(invZoom, 12);
        ctx.save();
        // Upper Atmosphere Re-Entry Threshold Ring
        ctx.strokeStyle = 'rgba(255, 166, 94, 0.26)';
        ctx.lineWidth = Math.max(1.8, 1.25 * dashScale);
        ctx.setLineDash([14 * dashScale, 12 * dashScale]);
        ctx.beginPath();
        ctx.arc(0, 0, atmR, 0, HB.Math.TWO_PI);
        ctx.stroke();

        // Low Orbit Tactical Guide Ring (matches Planet.lowOrbitRadius, e.g. +2.6km)
        const lowOrbitR = pl.lowOrbitRadius || r + 2600;
        ctx.strokeStyle = 'rgba(92, 206, 248, 0.18)';
        ctx.lineWidth = Math.max(1.5, 1.1 * dashScale);
        ctx.setLineDash([20 * dashScale, 18 * dashScale]);
        ctx.beginPath();
        ctx.arc(0, 0, lowOrbitR, 0, HB.Math.TWO_PI);
        ctx.stroke();
        ctx.setLineDash([]);

        // Subtle Northern Horizon Tactical Ring Labels
        const atmAltM = Math.round(Math.max(1, atmR - r));
        const atmAltLbl = atmAltM >= 1000 ? `${(atmAltM / 1000).toFixed(1)}km` : `${atmAltM}m`;
        const lowAltKm = ((lowOrbitR - r) / 1000).toFixed(1);
        const fontPx = HB.Math.clamp(10.5 * invZoom, 11, 220);
        ctx.font = `700 ${fontPx.toFixed(1)}px ui-monospace, Menlo, Consolas, monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';

        ctx.fillStyle = 'rgba(255, 184, 120, 0.48)';
        ctx.fillText(`ATMOSPHERE · ${atmAltLbl}`, 0, -atmR - fontPx * 0.35);

        ctx.fillStyle = 'rgba(116, 212, 248, 0.42)';
        ctx.fillText(`LOW ORBIT · ${lowAltKm}km · ${pl.name}`, 0, -lowOrbitR - fontPx * 0.35);

        ctx.restore();
        ctx.restore();
      }
    }

    _drawShip(ctx, ship, camera, asteroids, planets) {
      const b = ship.body;
      const scale = ship.def.scale;
      const frontHalf =
        ship.shieldArcVisualRad > 0.01
          ? ship.shieldArcVisualRad
          : typeof ship.getActiveShieldHalfAngle === 'function'
            ? ship.getActiveShieldHalfAngle()
            : ship.def.frontArcHalfAngle;

      ctx.save();
      ctx.translate(b.x, b.y);

      // 1. Subtle player momentum/velocity vector indicator (shows real space glide drift!)
      if (ship.isPlayer) {
        const speed = b.getSpeed();
        if (speed > 28) {
          const velAngle = Math.atan2(b.vy, b.vx);
          const len = HB.Math.clamp(speed * 0.22, 16, 72);
          ctx.save();
          ctx.strokeStyle = 'rgba(76, 201, 240, 0.26)';
          ctx.lineWidth = Math.max(1.2, 1.4 / camera.zoom);
          ctx.setLineDash([4 / camera.zoom, 4 / camera.zoom]);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(velAngle) * (b.radius + len), Math.sin(velAngle) * (b.radius + len));
          ctx.stroke();
          ctx.restore();
        }

        // 1b. Subtle Indigo-Cyan Downward Gravity Pull Chevron around player ship
        if (planets && planets.length > 0 && HB.PlanetUtils && HB.PlanetUtils.getNearestPlanet) {
          const near = HB.PlanetUtils.getNearestPlanet(b.x, b.y, planets);
          if (near && near.planet) {
            const gInfo = near.planet.getGravityAccelAt(b.x, b.y);
            if (gInfo.mag > 1.2) {
              const gAng = Math.atan2(gInfo.dirY, gInfo.dirX);
              const invZ = 1 / Math.max(camera.zoom, 0.22);
              const chevDist = (ship.def.shieldRadius || b.radius + 12) + 14 * Math.min(invZ, 2.2);
              const chevSz = 5.5 * Math.min(invZ, 2.0);
              const alpha = HB.Math.clamp(0.28 + (gInfo.mag / 45) * 0.48, 0.28, 0.78);
              ctx.save();
              ctx.rotate(gAng);
              ctx.strokeStyle = ship.inAtmosphere
                ? `rgba(255, 164, 88, ${Math.min(0.95, alpha + 0.18).toFixed(3)})`
                : `rgba(116, 186, 255, ${alpha.toFixed(3)})`;
              ctx.lineWidth = Math.max(1.6, 1.8 * Math.min(invZ, 1.8));
              ctx.lineCap = 'round';
              ctx.lineJoin = 'round';
              ctx.beginPath();
              ctx.moveTo(chevDist - chevSz, -chevSz * 1.1);
              ctx.lineTo(chevDist + chevSz * 0.45, 0);
              ctx.lineTo(chevDist - chevSz, chevSz * 1.1);
              ctx.stroke();
              ctx.restore();
            }
          }
        }
      }

      // 1c. Fiery Orange-White Bow Re-Entry Plasma Shock Arcs along velocity vector when in upper atmosphere!
      if (ship.inAtmosphere && ship.atmosphereIntensity > 0.02) {
        const speed = b.getSpeed();
        if (speed > 20) {
          const velAngle = Math.atan2(b.vy, b.vx);
          const inten = HB.Math.clamp(ship.atmosphereIntensity * HB.Math.clamp(speed / 140, 0.35, 1.35), 0.08, 1);
          const bowR = (ship.def.shieldRadius || b.radius + 10) * 0.96;
          const jitter = 0.94 + Math.random() * 0.14;
          ctx.save();
          ctx.rotate(velAngle);

          // Outer warm orange plasma shock wave
          ctx.strokeStyle = `rgba(255, 118, 42, ${(0.42 * inten * jitter).toFixed(3)})`;
          ctx.lineWidth =
            (ship.def.shipClass === 'Cruiser'
              ? 18
              : ship.def.shipClass === 'Frigate'
                ? 14
                : ship.def.shipClass === 'Corvette'
                  ? 10
                  : 7) *
            (0.7 + inten * 0.45);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(0, 0, bowR + 2, -1.05, 1.05);
          ctx.stroke();

          // Inner incandescent yellow-white bow compression arc
          ctx.strokeStyle = `rgba(255, 232, 178, ${(0.78 * inten * jitter).toFixed(3)})`;
          ctx.lineWidth =
            ship.def.shipClass === 'Cruiser'
              ? 6.8
              : ship.def.shipClass === 'Frigate'
                ? 5.2
                : ship.def.shipClass === 'Corvette'
                  ? 3.8
                  : 2.6;
          ctx.beginPath();
          ctx.arc(0, 0, bowR, -0.78, 0.78);
          ctx.stroke();

          // Trailing swept plasma streamers along flanks
          ctx.strokeStyle = `rgba(255, 148, 66, ${(0.35 * inten).toFixed(3)})`;
          ctx.lineWidth = 2.0;
          const tailLen = bowR * (0.9 + inten * 0.85);
          ctx.beginPath();
          ctx.moveTo(Math.cos(-0.92) * bowR, Math.sin(-0.92) * bowR);
          ctx.lineTo(-tailLen, Math.sin(-0.92) * bowR * 1.15);
          ctx.moveTo(Math.cos(0.92) * bowR, Math.sin(0.92) * bowR);
          ctx.lineTo(-tailLen, Math.sin(0.92) * bowR * 1.15);
          ctx.stroke();

          ctx.restore();
        }
      }

      ctx.rotate(b.angle);

      // 1d. Tactical Firing-Arc Reload Indicators (Player Warship ONLY — zero text in space!)
      // Static whisper-faint fill shifts warm amber-yellow -> crisp emerald-green at 100% ready;
      // symmetric progress rim sweeps both the outer range edge and a near-hull mirror arc (always visible even when 1580m range is off-screen).
      if (ship.isPlayer && ship.hasQuadShields && Array.isArray(ship.weapons)) {
        const hasAim =
          ship.controls &&
          typeof ship.controls.aimWorldX === 'number' &&
          typeof ship.controls.aimWorldY === 'number' &&
          isFinite(ship.controls.aimWorldX) &&
          isFinite(ship.controls.aimWorldY);
        const forgivingRad = 13 * HB.Math.DEG_TO_RAD;
        const invZ = 1 / Math.max(camera.zoom, 0.25);
        const lwScale = Math.min(invZ, 1.8);
        const dashScale = Math.min(invZ, 1.6);
        const shieldR = (ship.def && ship.def.shieldRadius) || ship.body.radius + 16;
        const frontHalfRad = (ship.armor && ship.armor.frontHalfRad) || 35 * HB.Math.DEG_TO_RAD;
        const rearHalfRad = (ship.armor && ship.armor.rearHalfRad) || 35 * HB.Math.DEG_TO_RAD;
        const qGap = 3.5 * HB.Math.DEG_TO_RAD;
        const quadArcBounds = {
          front: { a0: -frontHalfRad + qGap, a1: frontHalfRad - qGap },
          right: { a0: frontHalfRad + qGap, a1: Math.PI - rearHalfRad - qGap },
          rear: { a0: Math.PI - rearHalfRad + qGap, a1: Math.PI + rearHalfRad - qGap },
          left: { a0: -(Math.PI - rearHalfRad) + qGap, a1: -frontHalfRad - qGap }
        };
        const shieldThickScale = HB.Math.clamp(ship.shieldThicknessVisual || 1.0, 0.32, 2.25);
        const baseWallT = HB.Math.clamp(shieldR * 0.092, 11.5, 76);
        const shieldSwell = HB.Math.clamp((shieldThickScale - 1.0) * (baseWallT * 0.28), -baseWallT * 0.18, baseWallT * 0.28);
        const timingClearance = Math.max(28, shieldR * 0.052);
        const timingRingR = shieldR + shieldSwell + timingClearance;
        const drawnQuadTiming = {};
        let drawnUnifiedProwCone = false;

        for (let wi = 0; wi < ship.weapons.length; wi++) {
          const rawSl = ship.weapons[wi];
          if (!rawSl || rawSl.controlGroup !== 'primary') continue;
          const rawM = rawSl.mount;
          const rawW = rawSl.def;
          if (!rawM || !rawW) continue;

          // Paired spinal prow mounts share an identical forward cone when mirrored with the same weapon
          const isPairedProw = Boolean(rawM.mountStyle === 'prow_heavy' && rawM.pairId);
          const pairSlot = isPairedProw
            ? ship.weapons.find((s2) => s2 && s2 !== rawSl && s2.mount && s2.mount.id === rawM.pairId)
            : null;
          const isSamePairedProw = Boolean(
            isPairedProw && pairSlot && pairSlot.def && pairSlot.def.id === rawW.id
          );
          if (isSamePairedProw && drawnUnifiedProwCone) continue;
          if (isSamePairedProw) drawnUnifiedProwCone = true;

          // Pick the representative active slot for a unified paired prow so one knocked/fried tube
          // never masks the other online tube as OFFLINE or FRIED
          let sl = rawSl;
          let unifiedReboot = rawSl.rebootProgress || 0;
          let unifiedIonFried = rawSl.ionFriedTimer || 0;
          if (isSamePairedProw && pairSlot) {
            const aOff = Boolean(rawSl.offline);
            const bOff = Boolean(pairSlot.offline);
            if (aOff && bOff) {
              unifiedReboot = Math.max(rawSl.rebootProgress || 0, pairSlot.rebootProgress || 0);
            } else if (aOff && !bOff) {
              sl = pairSlot;
            } else if (!aOff && bOff) {
              sl = rawSl;
            } else {
              const aFried = (rawSl.ionFriedTimer || 0) > 0.05;
              const bFried = (pairSlot.ionFriedTimer || 0) > 0.05;
              if (aFried && bFried) {
                unifiedIonFried = Math.min(rawSl.ionFriedTimer || 0, pairSlot.ionFriedTimer || 0);
              } else if (aFried && !bFried) {
                sl = pairSlot;
              } else if (!aFried && bFried) {
                sl = rawSl;
              } else if ((pairSlot.cooldownTimer || 0) < (rawSl.cooldownTimer || 0)) {
                sl = pairSlot;
              }
            }
          }

          const m = sl.mount;
          const w = sl.def;
          if (!m || !w) continue;

          const mx = m.x || 0;
          const my = isSamePairedProw ? 0 : m.y || 0;
          const arcCenter = m.arcCenter || 0;
          const halfArc = (m.arcWidth || 68 * HB.Math.DEG_TO_RAD) * 0.5;
          const coneRange = Math.max(220, w.range || 1000);
          const a0 = arcCenter - halfArc;
          const a1 = arcCenter + halfArc;
          const quadKey =
            sl.armorArc ||
            m.armorArc ||
            (Math.abs(arcCenter) < 0.7
              ? 'front'
              : Math.abs(arcCenter) > 2.4
                ? 'rear'
                : arcCenter < 0
                  ? 'left'
                  : 'right');
          const qb = quadArcBounds[quadKey] || { a0, a1 };
          const qa0 = qb.a0;
          const qa1 = qb.a1;
          const qCenter = (qa0 + qa1) * 0.5;
          const otherUnmirroredOnline = Boolean(
            isPairedProw && !isSamePairedProw && pairSlot && !pairSlot.offline && (pairSlot.ionFriedTimer || 0) <= 0.05
          );
          const deferTimingToOnlinePair = Boolean(
            otherUnmirroredOnline && (sl.offline || (sl.ionFriedTimer || 0) > 0.05)
          );
          const drawTimingOnThisSlot = !drawnQuadTiming[quadKey] && !deferTimingToOnlinePair;
          if (drawTimingOnThisSlot) drawnQuadTiming[quadKey] = true;

          let hovered = false;
          if (hasAim) {
            const worldPos = ship.getMountWorldPos(sl);
            const desiredWorld = Math.atan2(
              ship.controls.aimWorldY - worldPos.y,
              ship.controls.aimWorldX - worldPos.x
            );
            const desiredLocal = HB.Math.angleDelta(b.angle, desiredWorld);
            const rel = Math.abs(HB.Math.angleDelta(arcCenter, desiredLocal));
            hovered = rel <= halfArc + forgivingRad;
          }

          if (sl.offline) {
            // Knocked offline (45s/60s passive repair, resets to 0 on hit) — quiet dashed crimson cone
            const resetFlash = sl.arcResetFlash || 0;
            const outlineAlpha = 0.20 + resetFlash * 0.48;
            ctx.save();
            ctx.translate(mx, my);
            ctx.setLineDash([8 * dashScale, 9 * dashScale]);
            ctx.strokeStyle = `rgba(248, 113, 113, ${outlineAlpha.toFixed(3)})`;
            ctx.lineWidth = (1.15 + resetFlash * 0.9) * lwScale;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a0) * 18, Math.sin(a0) * 18);
            ctx.lineTo(Math.cos(a0) * coneRange, Math.sin(a0) * coneRange);
            ctx.arc(0, 0, coneRange, a0, a1);
            ctx.lineTo(Math.cos(a1) * 18, Math.sin(a1) * 18);
            ctx.stroke();
            ctx.restore();

            // Concentric near-hull passive repair rim hugging the matching shield quadrant arc
            if (drawTimingOnThisSlot) {
              ctx.save();
              ctx.lineCap = 'round';
              ctx.strokeStyle = `rgba(248, 113, 113, ${(0.22 + resetFlash * 0.45).toFixed(3)})`;
              ctx.lineWidth = 1.6 * lwScale;
              ctx.beginPath();
              ctx.arc(0, 0, timingRingR, qa0, qa1);
              ctx.stroke();

              const rb = HB.Math.clamp(isSamePairedProw ? unifiedReboot : sl.rebootProgress || 0, 0, 1);
              if (rb > 0.01) {
                const span = (qa1 - qa0) * rb;
                ctx.strokeStyle = 'rgba(251, 146, 60, 0.85)';
                ctx.lineWidth = 2.4 * lwScale;
                ctx.beginPath();
                ctx.arc(0, 0, timingRingR, qCenter - span * 0.5, qCenter + span * 0.5);
                ctx.stroke();
              }
              ctx.restore();
            }
            continue;
          }

          const ionFriedRem = isSamePairedProw ? unifiedIonFried : sl.ionFriedTimer || 0;
          if (ionFriedRem > 0.05) {
            // Temporarily disabled by Capital Ion / Ion hit — dashed violet cone & shrinking countdown rim
            const nowSec = typeof performance !== 'undefined' ? performance.now() * 0.001 : 0;
            const pulse = 0.5 + 0.5 * Math.sin(nowSec * 9.5);
            const outlineAlpha = 0.34 + pulse * 0.24;
            ctx.save();
            ctx.translate(mx, my);
            ctx.setLineDash([7 * dashScale, 7 * dashScale]);
            ctx.strokeStyle = `rgba(192, 132, 252, ${outlineAlpha.toFixed(3)})`;
            ctx.lineWidth = 1.45 * lwScale;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a0) * 18, Math.sin(a0) * 18);
            ctx.lineTo(Math.cos(a0) * coneRange, Math.sin(a0) * coneRange);
            ctx.arc(0, 0, coneRange, a0, a1);
            ctx.lineTo(Math.cos(a1) * 18, Math.sin(a1) * 18);
            ctx.stroke();
            ctx.restore();

            if (drawTimingOnThisSlot) {
              ctx.save();
              ctx.lineCap = 'round';
              ctx.strokeStyle = 'rgba(139, 92, 246, 0.28)';
              ctx.lineWidth = 1.8 * lwScale;
              ctx.beginPath();
              ctx.arc(0, 0, timingRingR, qa0, qa1);
              ctx.stroke();

              const friedFrac = HB.Math.clamp(ionFriedRem / 6.0, 0.05, 1);
              const span = (qa1 - qa0) * friedFrac;
              ctx.strokeStyle = 'rgba(216, 180, 254, 0.92)';
              ctx.lineWidth = 2.6 * lwScale;
              ctx.beginPath();
              ctx.arc(0, 0, timingRingR, qCenter - span * 0.5, qCenter + span * 0.5);
              ctx.stroke();
              ctx.restore();
            }
            continue;
          }

          const isCharging = Boolean(sl.charge);
          const ready =
            !isCharging &&
            (sl.reloadTimer || 0) <= 0 &&
            (typeof ship.isSlotReadyToFire === 'function' ? ship.isSlotReadyToFire(sl) : (sl.cooldownTimer || 0) <= 0);

          let frac = 1;
          if (!ready && !isCharging) {
            if ((sl.reloadTimer || 0) > 0 && w.reloadTime > 0) {
              frac = HB.Math.clamp(1 - sl.reloadTimer / w.reloadTime, 0, 1);
            } else if ((sl.cooldownTimer || 0) > 0) {
              const cdMult = typeof ship.getWeaponCooldownMult === 'function' ? ship.getWeaponCooldownMult() : 1;
              const denom = Math.max(0.05, (w.cooldown || 1) * cdMult);
              frac = HB.Math.clamp(1 - sl.cooldownTimer / denom, 0, 1);
            }
          }

          const readyFlash = sl.arcReadyFlash || 0;
          let r;
          let g;
          let bl;
          let fillInner;
          let fillMid;
          let fillOuter;
          let edgeAlpha;
          let rimAlpha;

          if (ready || isCharging) {
            // Crisp emerald-green when ready (brightening slightly on active charge telegraph)
            const chBoost = isCharging ? 0.04 : 0;
            r = isCharging ? 110 : 52;
            g = isCharging ? 231 : 211;
            bl = isCharging ? 183 : 153;
            fillInner = (hovered ? 0.138 : 0.062) + chBoost + readyFlash * 0.12;
            fillMid = (hovered ? 0.062 : 0.025) + chBoost * 0.5 + readyFlash * 0.055;
            fillOuter = 0.007;
            edgeAlpha = hovered ? 0.58 : 0.26;
            rimAlpha = Math.min(1, (hovered ? 0.88 : 0.54) + readyFlash * 0.35);
          } else {
            // Calm amber-yellow -> soft yellow-lime while recharging (static fill, very low alpha)
            const t = Math.pow(frac, 1.35);
            r = Math.round(HB.Math.lerp(245, 198, t));
            g = Math.round(HB.Math.lerp(178, 214, t));
            bl = Math.round(HB.Math.lerp(52, 78, t));
            fillInner = hovered ? 0.068 : 0.032;
            fillMid = hovered ? 0.028 : 0.012;
            fillOuter = 0.002;
            edgeAlpha = hovered ? 0.30 : 0.14;
            rimAlpha = hovered ? 0.72 : 0.44;
          }

          ctx.save();
          ctx.translate(mx, my);

          // 1. Static radial fill (zero sweeping motion inside the cone)
          const grad = ctx.createRadialGradient(0, 0, 20, 0, 0, coneRange);
          grad.addColorStop(0, `rgba(${r}, ${g}, ${bl}, ${fillInner.toFixed(3)})`);
          grad.addColorStop(0.58, `rgba(${r}, ${g}, ${bl}, ${fillMid.toFixed(3)})`);
          grad.addColorStop(1, `rgba(${r}, ${g}, ${bl}, ${fillOuter.toFixed(3)})`);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, coneRange, a0, a1);
          ctx.closePath();
          ctx.fill();

          // 2. Side boundary rays
          ctx.strokeStyle = `rgba(${r}, ${g}, ${bl}, ${edgeAlpha.toFixed(3)})`;
          ctx.lineWidth = (hovered && ready ? 1.55 : 1.05) * lwScale;
          if (!ready || !hovered) {
            ctx.setLineDash([11 * dashScale, 10 * dashScale]);
          }
          ctx.beginPath();
          ctx.moveTo(Math.cos(a0) * 18, Math.sin(a0) * 18);
          ctx.lineTo(Math.cos(a0) * coneRange, Math.sin(a0) * coneRange);
          ctx.moveTo(Math.cos(a1) * 18, Math.sin(a1) * 18);
          ctx.lineTo(Math.cos(a1) * coneRange, Math.sin(a1) * coneRange);
          ctx.stroke();

          // 3. Outer range rim with symmetric reload sweep
          ctx.setLineDash([]);
          const span = (a1 - a0) * frac;
          const s0 = arcCenter - span * 0.5;
          const s1 = arcCenter + span * 0.5;

          // Quiet full outer baseline
          ctx.strokeStyle = `rgba(${r}, ${g}, ${bl}, ${(edgeAlpha * 0.55).toFixed(3)})`;
          ctx.lineWidth = 1.05 * lwScale;
          ctx.beginPath();
          ctx.arc(0, 0, coneRange, a0, a1);
          ctx.stroke();

          // Crisp symmetric progress sweep along outer arc
          if (frac > 0.005) {
            ctx.strokeStyle = `rgba(${r}, ${g}, ${bl}, ${rimAlpha.toFixed(3)})`;
            ctx.lineWidth = (ready ? (hovered ? 2.3 : 1.8) : 2.0) * lwScale;
            ctx.beginPath();
            ctx.arc(0, 0, coneRange, s0, s1);
            ctx.stroke();
          }

          // 4a. Brief 0.25s emerald lock-in pulse along outer arc right as bank hits 100% ready
          if (ready && readyFlash > 0.01) {
            const pulseAlpha = readyFlash * 0.62;
            const pulseExpand = (1 - readyFlash) * 9 * lwScale;
            ctx.strokeStyle = `rgba(110, 231, 183, ${pulseAlpha.toFixed(3)})`;
            ctx.lineWidth = 2.4 * lwScale;
            ctx.beginPath();
            ctx.arc(0, 0, coneRange + pulseExpand, a0, a1);
            ctx.stroke();
          }

          // 5. Live barrel bearing sightline inside hovered ready cone
          if (hovered && (ready || isCharging)) {
            ctx.setLineDash([6 * dashScale, 8 * dashScale]);
            ctx.strokeStyle = 'rgba(167, 243, 208, 0.44)';
            ctx.lineWidth = 1.2 * lwScale;
            ctx.beginPath();
            ctx.moveTo(Math.cos(sl.localAimAngle) * 20, Math.sin(sl.localAimAngle) * 20);
            ctx.lineTo(Math.cos(sl.localAimAngle) * coneRange, Math.sin(sl.localAimAngle) * coneRange);
            ctx.stroke();
          }

          ctx.restore();

          // 3b & 4b. Concentric near-hull timing arc hugging the exact matching 4-quadrant shield arc!
          if (drawTimingOnThisSlot) {
            ctx.save();
            ctx.lineCap = 'round';
            const qSpan = (qa1 - qa0) * frac;
            const qs0 = qCenter - qSpan * 0.5;
            const qs1 = qCenter + qSpan * 0.5;
            const isCruiserTiming = Boolean(ship.def && ship.def.shipClass === 'Cruiser');

            // Subtle dark contrast track so reload arc pops cleanly over stars/glow
            ctx.strokeStyle = 'rgba(7, 13, 24, 0.62)';
            ctx.lineWidth = (isCruiserTiming ? 4.4 : 3.9) * lwScale;
            ctx.beginPath();
            ctx.arc(0, 0, timingRingR, qa0, qa1);
            ctx.stroke();

            ctx.strokeStyle = `rgba(${r}, ${g}, ${bl}, ${(ready ? 0.36 : 0.24).toFixed(3)})`;
            ctx.lineWidth = (isCruiserTiming ? 1.6 : 1.5) * lwScale;
            ctx.beginPath();
            ctx.arc(0, 0, timingRingR, qa0, qa1);
            ctx.stroke();

            if (frac > 0.005) {
              ctx.strokeStyle = `rgba(${r}, ${g}, ${bl}, ${(ready ? (hovered ? 0.94 : 0.80) : (hovered ? 0.92 : 0.78)).toFixed(3)})`;
              ctx.lineWidth = (ready ? (isCruiserTiming ? 2.9 : 2.65) : (isCruiserTiming ? 2.6 : 2.4)) * lwScale;
              ctx.beginPath();
              ctx.arc(0, 0, timingRingR, qs0, qs1);
              ctx.stroke();
            }

            if (ready && readyFlash > 0.01) {
              const pulseAlpha = readyFlash * 0.68;
              const pulseExpand = (1 - readyFlash) * 8 * lwScale;
              ctx.strokeStyle = `rgba(110, 231, 183, ${pulseAlpha.toFixed(3)})`;
              ctx.lineWidth = 2.6 * lwScale;
              ctx.beginPath();
              ctx.arc(0, 0, timingRingR + pulseExpand, qa0, qa1);
              ctx.stroke();
            }
            ctx.restore();
          }
        }
      }

      // 2. Subtle Front Shield arc coverage guide (for Orbital Bases; 4-quadrant warships draw full quad-shields directly)
      if (!ship.isFreighter && ship.def.hasShield !== false && !ship.hasQuadShields) {
        const cueR = ship.def.shieldRadius;
        const arcOffsets = ship.dualShieldArcs ? [0, Math.PI] : [0];
        ctx.save();
        ctx.strokeStyle = ship.isSiegeBastion
          ? ship.team === 'player'
            ? ship.shieldActive
              ? 'rgba(76, 201, 240, 0.36)'
              : 'rgba(76, 201, 240, 0.16)'
            : ship.shieldActive
              ? 'rgba(255, 112, 67, 0.36)'
              : 'rgba(255, 112, 67, 0.16)'
          : ship.isOrbitalBase
            ? ship.shieldActive
              ? 'rgba(192, 132, 252, 0.34)'
              : 'rgba(192, 132, 252, 0.16)'
            : ship.shieldActive
              ? 'rgba(76, 201, 240, 0.28)'
              : ship.isPlayer
                ? 'rgba(148, 175, 206, 0.2)'
                : 'rgba(239, 83, 80, 0.17)';
        ctx.lineWidth = 1.25;
        const tickIn = cueR - 3.5;
        const tickOut = cueR + 2.5;
        for (let ai = 0; ai < arcOffsets.length; ai++) {
          const baseA = arcOffsets[ai];
          ctx.beginPath();
          ctx.arc(0, 0, cueR, baseA - frontHalf, baseA + frontHalf);
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(Math.cos(baseA - frontHalf) * tickIn, Math.sin(baseA - frontHalf) * tickIn);
          ctx.lineTo(Math.cos(baseA - frontHalf) * tickOut, Math.sin(baseA - frontHalf) * tickOut);
          ctx.moveTo(Math.cos(baseA + frontHalf) * tickIn, Math.sin(baseA + frontHalf) * tickIn);
          ctx.lineTo(Math.cos(baseA + frontHalf) * tickOut, Math.sin(baseA + frontHalf) * tickOut);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 2b. 4-Arc Cardinal Directional Armor: Player inner Q-Shield HUD ring + diegetic stripped-side breach rims
      if (ship.hasDirectionalArmor && ship.armor) {
        const a = ship.armor;
        const fh = a.frontHalfRad || 35 * HB.Math.DEG_TO_RAD;
        const rh = a.rearHalfRad || 35 * HB.Math.DEG_TO_RAD;
        const gap = 0.065;
        const arcSpecs = [
          { key: 'front', val: a.front, max: a.maxFront, s: -fh + gap, e: fh - gap },
          { key: 'right', val: a.right, max: a.maxRight, s: fh + gap, e: Math.PI - rh - gap },
          { key: 'rear', val: a.rear, max: a.maxRear, s: Math.PI - rh + gap, e: Math.PI + rh - gap },
          { key: 'left', val: a.left, max: a.maxLeft, s: Math.PI + rh + gap, e: HB.Math.TWO_PI - fh - gap }
        ];

        ctx.save();
        // Player ship: crisp 4-arc segmented armor ring tucked neatly inside Q-Shield radius
        if (ship.isPlayer) {
          const ringR = Math.max(ship.body.radius + 7, (ship.def.shieldRadius || ship.body.radius + 20) - 10);
          for (let i = 0; i < arcSpecs.length; i++) {
            const sp = arcSpecs[i];
            const pct = sp.max > 0 ? HB.Math.clamp(sp.val / sp.max, 0, 1) : 0;
            const flash = (a.breachFlash && a.breachFlash[sp.key]) || 0;
            if (pct <= 0) {
              ctx.strokeStyle = flash > 0.1 ? 'rgba(255, 138, 76, 0.92)' : 'rgba(244, 63, 94, 0.62)';
              ctx.lineWidth = 2.0;
              ctx.setLineDash([5, 5]);
              ctx.beginPath();
              ctx.arc(0, 0, ringR, sp.s, sp.e);
              ctx.stroke();
              ctx.setLineDash([]);
            } else {
              ctx.strokeStyle =
                flash > 0.25
                  ? 'rgba(255, 255, 255, 0.92)'
                  : pct > 0.5
                    ? 'rgba(82, 229, 183, 0.68)'
                    : 'rgba(251, 191, 36, 0.82)';
              ctx.lineWidth = flash > 0.25 ? 4.4 : 3.2;
              ctx.lineCap = 'butt';
              ctx.beginPath();
              ctx.arc(0, 0, ringR, sp.s, sp.e);
              ctx.stroke();
            }
          }
        }

        // Progressive diegetic armor wear on ANY warship (no cluttered floating enemy bars!):
        // - 100%-72%: clean armored plate
        // - 71%-1%:   visible shrinking amber armor rim + subtle amber fracture ticks along that flank
        // - 0%:       pulsing crimson-orange dashed breach glow + drifting smoke/sparks
        const breachR = ship.body.radius + 3.5;
        const pulse = 0.68 + 0.32 * Math.sin(performance.now() * 0.008);
        const isFrig = ship.def.shipClass === 'Cruiser' || ship.def.shipClass === 'Frigate';
        for (let i = 0; i < arcSpecs.length; i++) {
          const sp = arcSpecs[i];
          const pct = sp.max > 0 ? HB.Math.clamp(sp.val / sp.max, 0, 1) : 0;
          const flash = (a.breachFlash && a.breachFlash[sp.key]) || 0;
          if (pct <= 0) {
            ctx.strokeStyle = `rgba(255, 96, 56, ${(0.56 * pulse + flash * 0.44).toFixed(3)})`;
            ctx.lineWidth = isFrig ? 4.6 : 3.4;
            ctx.setLineDash([8, 4]);
            ctx.beginPath();
            ctx.arc(0, 0, breachR, sp.s, sp.e);
            ctx.stroke();
            ctx.setLineDash([]);
          } else if (pct < 0.72 || (flash > 0.14 && !ship.isPlayer)) {
            const midA = (sp.s + sp.e) * 0.5;
            const halfSpan = ((sp.e - sp.s) * 0.5) * Math.max(0.18, pct);
            if (!ship.isPlayer) {
              // Faint full-arc track showing how much plate has worn away
              ctx.strokeStyle = 'rgba(251, 191, 36, 0.20)';
              ctx.lineWidth = isFrig ? 2.8 : 2.2;
              ctx.beginPath();
              ctx.arc(0, 0, breachR, sp.s, sp.e);
              ctx.stroke();

              // Shrinking solid remaining-armor rim (gold -> coral as plate nears breach!)
              ctx.strokeStyle =
                flash > 0.32
                  ? 'rgba(255, 255, 255, 0.92)'
                  : pct > 0.35
                    ? 'rgba(251, 191, 36, 0.86)'
                    : 'rgba(251, 113, 133, 0.90)';
              ctx.lineWidth = flash > 0.32 ? (isFrig ? 4.8 : 3.6) : isFrig ? 3.5 : 2.7;
              ctx.beginPath();
              ctx.arc(0, 0, breachR, midA - halfSpan, midA + halfSpan);
              ctx.stroke();
            }
            // Glowing amber scorch/fracture notches on the hull rim when cracked <65%
            if (pct < 0.65) {
              const wear = 1 - pct;
              const crackR = ship.body.radius * 0.78;
              ctx.strokeStyle = `rgba(251, 191, 36, ${(0.38 + wear * 0.48).toFixed(3)})`;
              ctx.lineWidth = isFrig ? 2.0 : 1.5;
              ctx.beginPath();
              const a1 = midA - halfSpan * 0.55;
              const a2 = midA + halfSpan * 0.55;
              ctx.moveTo(Math.cos(a1) * crackR, Math.sin(a1) * crackR);
              ctx.lineTo(Math.cos(midA) * (crackR * 0.86), Math.sin(midA) * (crackR * 0.86));
              ctx.lineTo(Math.cos(a2) * crackR, Math.sin(a2) * crackR);
              ctx.stroke();
            }
          }

          // Active Quadrant Burn DoT visual (Thermite Torpedo / Plasma Jet)
          const burn = ship.quadBurns && ship.quadBurns[sp.key];
          if (burn && burn.remaining > 0) {
            const flicker = 0.72 + 0.28 * Math.sin(performance.now() * 0.026 + i * 2.1);
            const burnFrac = HB.Math.clamp(burn.remaining / Math.max(0.5, burn.duration || 3.0), 0.25, 1.0);
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.strokeStyle = `rgba(255, 122, 41, ${(0.78 * flicker * burnFrac).toFixed(3)})`;
            ctx.lineWidth = (isFrig ? 6.8 : 5.0) * (0.82 + 0.22 * flicker);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.arc(0, 0, breachR + 2.5, sp.s, sp.e);
            ctx.stroke();

            ctx.strokeStyle = `rgba(255, 245, 204, ${(0.88 * flicker * burnFrac).toFixed(3)})`;
            ctx.lineWidth = isFrig ? 2.4 : 1.8;
            ctx.setLineDash([6, 4]);
            ctx.beginPath();
            ctx.arc(0, 0, breachR + 2.5, sp.s, sp.e);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();
          }
        }
        ctx.restore();
      }

      // 3 & 4. Hull Geometry + Thrusters (Orbital Bases, Cruiser 9x, Destroyer 7x, Frigate 6x, Corvette 3x, Freighter 2x, Fighter 1x)
      if (ship.isOrbitalBase) {
        this._drawOrbitalBaseHull(ctx, ship);
      } else if (ship.def.shipClass === 'Cruiser') {
        this._drawCruiserHull(ctx, ship);
      } else if (ship.def.shipClass === 'Destroyer') {
        this._drawDestroyerHull(ctx, ship);
      } else if (ship.def.shipClass === 'Frigate') {
        this._drawFrigateHull(ctx, ship);
      } else if (ship.def.shipClass === 'Corvette') {
        this._drawCorvetteHull(ctx, ship);
      } else if (ship.isFreighter) {
        this._drawFreighterHull(ctx, ship);
      } else {
        const baseDrawSize =
          (HB.Sprites && HB.Sprites.HULL_DRAW_SIZE && HB.Sprites.HULL_DRAW_SIZE[ship.def.id]) || 68;
        const targetDevPx = baseDrawSize * (this._currentZoom || 1) * (this.scaleX || this.dpr || 1);
        const ovaSpr = HB.Sprites && HB.Sprites.getShipSprite(ship, ship.bankVisual || 0, targetDevPx);
        if (ovaSpr) {
          const bank = ship.bankVisual || 0;
          const absB = Math.abs(bank);
          const turnV = ship.turnVisual || 0;
          const thrustV = ship.thrustVisual !== undefined ? ship.thrustVisual : ship.boosting ? 1.54 : ship.thrustingForward ? 1.0 : 0.28;
          const recoilX = -(ship.recoilVisual || 0) * 2.4 * scale;

          // Fighters roll smoothly up to 30° using baked ±20°/±30° frames; heavier Strike Bombers
          // keep a restrained 14° bank so their aft turret and heavy hull stay rigid and legible.
          const isBomber = ship.def.shipClass === 'Bomber';
          const bakedDeg = ovaSpr.bankStage || 0;
          const extraDeg = isBomber ? 14 : Math.max(10, 30 - bakedDeg * 0.55);
          const rollRad = absB * (extraDeg * HB.Math.DEG_TO_RAD);
          const ySquash = Math.cos(rollRad);
          const skewY = bank * (isBomber ? 0.025 : bakedDeg >= 30 ? 0.045 : 0.085);
          const dipOffsetY = bank * (isBomber ? 0.9 : 1.6) * scale;
          ctx.save();
          ctx.transform(1, 0, skewY, ySquash, recoilX, dipOffsetY);

          // Twin 1984 OVA differential thrust-vectoring main engines (faction-matched exhaust palette)
          const exhaustCol = ship.boosting
            ? (ship.colors && ship.colors.boost) || '#ffd166'
            : (ship.colors && ship.colors.engine) || (ship.team === 'enemy' ? '#f97316' : '#38bdf8');
          const portMult = HB.Math.clamp(1 + turnV * 0.36, 0.64, 1.36);
          const stbdMult = HB.Math.clamp(1 - turnV * 0.36, 0.64, 1.36);
          const gimbalRad = -turnV * (8.5 * HB.Math.DEG_TO_RAD);
          const baseLen = 19.0 * thrustV * scale;
          this._drawOVAThrusterPlume(ctx, -23 * scale, -7.2 * scale, baseLen * portMult, 3.8 * scale, exhaustCol, gimbalRad, ship.boosting, (ship.animPhase || 0));
          this._drawOVAThrusterPlume(ctx, -23 * scale, 7.2 * scale, baseLen * stbdMult, 3.8 * scale, exhaustCol, gimbalRad, ship.boosting, (ship.animPhase || 0) + 1.9);

          // Crisp boost ignition Mach ring + slender wingtip speed streaks
          this._drawBoostAndBankFX(ctx, ship, {
            nozzleX: -26 * scale,
            ringR: 11.8 * scale,
            wingX: -12 * scale,
            wingY: 23 * scale,
            streakLen: 21 * scale,
            color: exhaustCol
          });

          // Balanced 1984 OVA pressurized RCS side vernier jets (bow/stern turning couple + twin retro brakes)
          this._drawShipVernierRCS(ctx, ship, {
            bowX: 14.5 * scale,
            bowY: 5.5 * scale,
            sternX: -17.5 * scale,
            sternY: 12.5 * scale,
            retroX: 15 * scale,
            retroY: 8.5 * scale,
            len: 12.8 * scale,
            halfW: 1.95 * scale,
            retroLen: 13.2 * scale
          });

          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          const half = ovaSpr.size * 0.5;
          const hasCut = Boolean(ship.hasDetachedParts && !ship._isBlueprint);
          if (hasCut) {
            ctx.save();
            this._applyDetachedPartsClip(ctx, ship.getHullPartLayout(), ship.detachedParts, half);
          }
          ctx.drawImage(ovaSpr.img, -half, -half, ovaSpr.size, ovaSpr.size);
          this._drawThermalGlow(ctx, ship, 14 * scale, -14 * scale, 6 * scale);
          if (ship.hitFlashTimer > 0) {
            const flashAlpha = HB.Math.clamp(ship.hitFlashTimer / 0.085, 0, 1);
            this._drawWhiteSilhouetteFlash(ctx, ovaSpr.img, half, ovaSpr.size, flashAlpha * 0.88, '#fffaf0');
          }
          if (hasCut) {
            ctx.restore();
            this._drawLiveDetachedCutaways(ctx, ship, half, ovaSpr.img);
          }

          // Live weapon mount overlays on Strike Bombers (nose gun, strike bay, aft tail turret) and Fighters (wing pylons)
          if ((ship.def.shipClass === 'Bomber' || ship.def.shipClass === 'Fighter') && Array.isArray(ship.weapons)) {
            for (let wi = 0; wi < ship.weapons.length; wi++) {
              const sl = ship.weapons[wi];
              if (sl && sl.mount) {
                this._drawOVATurret(ctx, sl, ship, ship.hitFlashTimer > 0, false);
              }
            }
          }
          ctx.restore();

          // Crisp zoom-compensated tactical diamond pip when Fighter/Bomber gnats shrink < 24px at capital zoom
          const onScreenPx = baseDrawSize * (this._currentZoom || 1);
          if (onScreenPx < 24 && !ship._isBlueprint) {
            const invZ = 1 / Math.max(this._currentZoom || 0.25, 0.08);
            const atCapZoom = (this._currentZoom || 1) < 0.24;
            const pipR = (isBomber ? (atCapZoom ? 4.8 : 6.4) : atCapZoom ? 3.2 : 4.8) * invZ;
            const pipCol =
              ship.isPlayer
                ? '#38bdf8'
                : ship.team === 'player'
                  ? '#34d399'
                  : ship.team === 'union'
                    ? '#4ade80'
                    : '#f97316';
            ctx.save();
            ctx.strokeStyle = pipCol;
            ctx.globalAlpha = HB.Math.clamp((24 - onScreenPx) / 14, 0.24, atCapZoom ? 0.68 : 0.84);
            ctx.lineWidth = (atCapZoom ? 1.05 : 1.25) * invZ;
            ctx.beginPath();
            ctx.moveTo(pipR * 1.25, 0);
            ctx.lineTo(0, pipR * 0.82);
            ctx.lineTo(-pipR * 0.95, 0);
            ctx.lineTo(0, -pipR * 0.82);
            ctx.closePath();
            ctx.stroke();
            ctx.restore();
          }
        } else {
          // Fallback procedural Fighter hull if sprite hasn't finished decoding
          if (ship.thrustingForward || ship.boosting) {
            const flameLen = (ship.boosting ? 26 : 14) * scale + Math.random() * 6;
            const flameW = (ship.boosting ? 7.5 : 5) * scale;
            ctx.save();
            ctx.fillStyle = ship.boosting ? 'rgba(255, 209, 102, 0.88)' : ship.colors.engine;
            ctx.beginPath();
            ctx.moveTo(-18 * scale, -flameW);
            ctx.lineTo(-18 * scale - flameLen, 0);
            ctx.lineTo(-18 * scale, flameW);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.moveTo(-18 * scale, -flameW * 0.45);
            ctx.lineTo(-18 * scale - flameLen * 0.55, 0);
            ctx.lineTo(-18 * scale, flameW * 0.45);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          } else if (ship.thrustingReverse) {
            ctx.fillStyle = 'rgba(230, 240, 255, 0.65)';
            ctx.fillRect(14 * scale, -13 * scale, 5 * scale, 2.2 * scale);
            ctx.fillRect(14 * scale, 10.8 * scale, 5 * scale, 2.2 * scale);
          }

          const isFlashing = ship.hitFlashTimer > 0;
          const armorId = ship.subsystems && ship.subsystems.ids ? ship.subsystems.ids.armor : 'standard';
          const hullFill = isFlashing ? '#ffffff' : '#1b2638';
          const hullStroke = isFlashing ? '#ffffff' : ship.colors.hull;
          const trimColor = isFlashing ? '#ffffff' : ship.colors.trim;

          ctx.fillStyle = hullFill;
          ctx.strokeStyle = hullStroke;
          ctx.lineWidth = armorId === 'heavy' ? 2.4 : armorId === 'light' ? 1.45 : 1.8;
          ctx.beginPath();
          ctx.moveTo(26 * scale, 0);
          ctx.lineTo(10 * scale, 8 * scale);
          ctx.lineTo(-4 * scale, 21 * scale);
          ctx.lineTo(-17 * scale, 17 * scale);
          ctx.lineTo(-13 * scale, 7 * scale);
          ctx.lineTo(-20 * scale, 5 * scale);
          ctx.lineTo(-20 * scale, -5 * scale);
          ctx.lineTo(-13 * scale, -7 * scale);
          ctx.lineTo(-17 * scale, -17 * scale);
          ctx.lineTo(-4 * scale, -21 * scale);
          ctx.lineTo(10 * scale, -8 * scale);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          if (armorId === 'heavy' && !isFlashing) {
            ctx.strokeStyle = hullStroke;
            ctx.lineWidth = 2.0;
            ctx.beginPath();
            ctx.moveTo(11 * scale, -9 * scale);
            ctx.lineTo(-3 * scale, -19 * scale);
            ctx.moveTo(11 * scale, 9 * scale);
            ctx.lineTo(-3 * scale, 19 * scale);
            ctx.stroke();
          }

          ctx.fillStyle = trimColor;
          ctx.beginPath();
          ctx.moveTo(25 * scale, 0);
          ctx.lineTo(9 * scale, 5.5 * scale);
          ctx.lineTo(13 * scale, 0);
          ctx.lineTo(9 * scale, -5.5 * scale);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#9bb0ca';
          ctx.fillRect(11 * scale, -12.5 * scale, 8 * scale, 2.5 * scale);
          ctx.fillRect(11 * scale, 10 * scale, 8 * scale, 2.5 * scale);

          ctx.fillStyle = isFlashing ? '#ffffff' : '#0a1220';
          ctx.beginPath();
          ctx.moveTo(9 * scale, 0);
          ctx.lineTo(1 * scale, 3.2 * scale);
          ctx.lineTo(-4 * scale, 0);
          ctx.lineTo(1 * scale, -3.2 * scale);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#ff8a4c';
          ctx.fillRect(-20.5 * scale, -3.5 * scale, 3 * scale, 7 * scale);
        }
      }

      // 4b. Ambient Ship Life (red/green aviation nav strobes + breathing reactor vent) & Planet-Bounce Rim Light
      this._drawShipAmbientLife(ctx, ship, scale);
      if (planets && planets.length > 0) {
        this._drawPlanetRimLight(ctx, ship, planets);
      }

      // 4c. EMP DISRUPTED electric cyan arc crackle (-35% turn rate & turret traverse speed)
      if ((ship.disruptedTimer || 0) > 0.02) {
        const t = Date.now() * 0.018;
        const rad = b.radius * 0.85;
        const fade = HB.Math.clamp(ship.disruptedTimer / 0.5, 0.35, 1.0);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = '#62e8ff';
        ctx.lineWidth = Math.max(1.5, 1.8 * Math.min(scale * 0.55, 1.6));
        ctx.globalAlpha = 0.72 * fade;
        const boltCount = scale >= 3 ? 4 : 2;
        for (let bi = 0; bi < boltCount; bi++) {
          const a0 = (bi / boltCount) * HB.Math.TWO_PI + Math.sin(t + bi * 2.1) * 0.45;
          const a1 = a0 + 0.75;
          ctx.beginPath();
          for (let s = 0; s <= 4; s++) {
            const f = s / 4;
            const ang = a0 + (a1 - a0) * f;
            const jitter = s === 0 || s === 4 ? 0 : Math.sin(t * 2.7 + bi * 5 + s * 3.1) * (rad * 0.18);
            const rr = rad + jitter;
            const px = Math.cos(ang) * rr;
            const py = Math.sin(ang) * rr;
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
        ctx.restore();
      }

      // 5. Active Shield Arc(s) — 4-Quadrant Warship Shields (FORE/PORT/STBD/AFT) with [Q] thickness + Legacy Orbital Base Shields
      const shieldVis = ship.shieldActive ? Math.max(ship.shieldDeployVisual || 0, 0.08) : ship.shieldDeployVisual || 0;
      if (ship.hasQuadShields && ship.shields && ship.def.hasShield !== false) {
        const s = ship.shields;
        const baseSr = ship.def.shieldRadius;
        const shieldColor = ship.colors.shield;
        const isLargeHull =
          ship.def.shipClass === 'Cruiser' ||
          ship.def.shipClass === 'Destroyer' ||
          ship.def.shipClass === 'Frigate' ||
          ship.def.shipClass === 'Bastion';
        const frontHalfRad = (ship.armor && ship.armor.frontHalfRad) || 35 * HB.Math.DEG_TO_RAD;
        const rearHalfRad = (ship.armor && ship.armor.rearHalfRad) || 35 * HB.Math.DEG_TO_RAD;
        const gap = 3.5 * HB.Math.DEG_TO_RAD;
        const thickScale = HB.Math.clamp(ship.shieldThicknessVisual || 1.0, 0.32, 2.25);
        const isHighShields = thickScale > 1.38 || ship.shieldMode === 'high_shields';
        const isHighEngines = thickScale < 0.65 || ship.shieldMode === 'high_engines';

        // Proportional thick plasma wall scaled to ship shieldRadius (reads boldly at Cruiser zoom too!)
        // Inner edge stays anchored near the hull; outer edge starts at outerMaxR (100%) and collapses
        // INWARD toward innerR as shield strength drains!
        const baseWallThick = HB.Math.clamp(baseSr * 0.105, 12.5, 94);
        const modeWallMult = isHighEngines ? 0.36 : HB.Math.clamp(thickScale, 0.45, 1.32);
        const wallThick = baseWallThick * modeWallMult;
        const minWallThick = Math.max(2.8, baseWallThick * (isHighEngines ? 0.12 : 0.14));
        const outerSwell = HB.Math.clamp(
          (thickScale - 1.0) * (baseWallThick * 0.24),
          -baseWallThick * 0.16,
          baseWallThick * 0.24
        );
        const outerMaxR = baseSr + outerSwell;
        const innerR = Math.max(ship.body.radius + 8, outerMaxR - wallThick);
        const effectiveSpanThick = Math.max(minWallThick, outerMaxR - innerR);
        const sr = outerMaxR;
        const strokeUnit = Math.max(1.0, baseWallThick / 15.5);

        const pulseT = HB.Math.clamp((ship.shieldModePulseTimer || 0) / 0.50, 0, 1);
        const pulseProg = 1 - pulseT;
        const modeAlphaScale = isHighEngines ? 0.58 : isHighShields ? 1.15 : 1.0;
        const nowSec = typeof performance !== 'undefined' ? performance.now() * 0.001 : 0;

        const quadDefs = [
          { key: 'front', a0: -frontHalfRad + gap, a1: frontHalfRad - gap },
          { key: 'right', a0: frontHalfRad + gap, a1: Math.PI - rearHalfRad - gap },
          { key: 'rear', a0: Math.PI - rearHalfRad + gap, a1: Math.PI + rearHalfRad - gap },
          { key: 'left', a0: -(Math.PI - rearHalfRad) + gap, a1: -frontHalfRad - gap }
        ];
        const quadOuterR = { front: outerMaxR, right: outerMaxR, rear: outerMaxR, left: outerMaxR };

        ctx.save();
        ctx.lineCap = 'round';

        const isCloakedOff = Boolean(ship.cloaked);
        const isCloakWarmup = !isCloakedOff && (ship.cloakShieldLockTimer || 0) > 0;

        for (let qi = 0; qi < quadDefs.length; qi++) {
          const qd = quadDefs[qi];
          const k = qd.key;
          const downT = s.downTimers[k] || 0;
          const isDown = downT > 0 || (s[k] || 0) <= 0;
          const ratio = ship.getQuadShieldRatio(k);
          const ghostRatio =
            s.ghostRatios && typeof s.ghostRatios[k] === 'number'
              ? HB.Math.clamp(s.ghostRatios[k], ratio, 1)
              : ratio;

          // While Cloaked, shields are DROPPED (recharging silently) — faint violet ghost outline for player only
          if (isCloakedOff) {
            if (ship.isPlayer) {
              ctx.save();
              ctx.strokeStyle = 'rgba(167, 139, 250, 0.28)';
              ctx.lineWidth = Math.max(1.8, strokeUnit * 1.6);
              ctx.setLineDash([Math.max(5, strokeUnit * 5), Math.max(8, strokeUnit * 8)]);
              ctx.beginPath();
              ctx.arc(0, 0, outerMaxR, qd.a0, qd.a1);
              ctx.stroke();
              ctx.restore();
            }
            continue;
          }

          // While decloaking shield-warmup lock is active, show pulsing amber dashed arcs
          if (isCloakWarmup) {
            const pulseW = 0.38 + 0.24 * Math.sin(nowSec * 16 + qi * 1.1);
            ctx.save();
            ctx.strokeStyle = 'rgba(251, 191, 36, 0.78)';
            ctx.globalAlpha = pulseW;
            ctx.lineWidth = Math.max(2.6, strokeUnit * 2.4);
            ctx.setLineDash([Math.max(8, strokeUnit * 7), Math.max(6, strokeUnit * 5)]);
            ctx.beginPath();
            ctx.arc(0, 0, outerMaxR, qd.a0, qd.a1);
            ctx.stroke();
            ctx.restore();
            continue;
          }

          if (isDown) {
            // SHIELDS DOWN quadrant: translucent red breach trench spanning innerR -> outerMaxR + bold pulsing dashed outer breach + inner amber reboot fill
            quadOuterR[k] = innerR;
            const downDur = Math.max(1, s.downDuration || 5.0);
            const prog = 1 - HB.Math.clamp(downT / downDur, 0, 1);
            const pulse = 0.42 + 0.34 * Math.sin(nowSec * 8.5 + qi * 1.4);
            ctx.save();

            // Subtle hollow red breach trench showing the entire collapsed shield bay
            ctx.fillStyle = 'rgba(239, 68, 68, 0.14)';
            ctx.globalAlpha = 0.65 + pulse * 0.35;
            ctx.beginPath();
            ctx.arc(0, 0, outerMaxR, qd.a0, qd.a1);
            ctx.arc(0, 0, innerR, qd.a1, qd.a0, true);
            ctx.closePath();
            ctx.fill();

            // Shaved-off ghost flash on the very instant a quadrant breaks to 0%
            if (ghostRatio > 0.015) {
              const gOuterR = innerR + minWallThick + (effectiveSpanThick - minWallThick) * ghostRatio;
              ctx.fillStyle = 'rgba(255, 180, 160, 0.46)';
              ctx.globalAlpha = Math.min(1, ghostRatio * 1.4);
              ctx.beginPath();
              ctx.arc(0, 0, gOuterR, qd.a0, qd.a1);
              ctx.arc(0, 0, innerR, qd.a1, qd.a0, true);
              ctx.closePath();
              ctx.fill();
            }

            // Bold pulsing crimson outer breach dashes at outerMaxR
            ctx.strokeStyle = 'rgba(248, 113, 113, 0.92)';
            ctx.globalAlpha = pulse;
            ctx.lineWidth = Math.max(2.4, strokeUnit * 2.2);
            ctx.setLineDash([Math.max(8, strokeUnit * 6.5), Math.max(7, strokeUnit * 5.5)]);
            ctx.beginPath();
            ctx.arc(0, 0, outerMaxR, qd.a0, qd.a1);
            ctx.stroke();
            ctx.setLineDash([]);

            // Reboot progress sweep along inner track (hugging innerR)
            if (prog > 0.03) {
              ctx.strokeStyle = '#fb923c';
              ctx.globalAlpha = 0.85;
              ctx.lineWidth = Math.max(3.2, strokeUnit * 3.0);
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.arc(0, 0, innerR + Math.max(2, strokeUnit * 1.5), qd.a0, qd.a0 + (qd.a1 - qd.a0) * prog);
              ctx.stroke();
            }
            ctx.restore();
            continue;
          }

          const isStrained = ratio <= 0.55 && ratio > 0.25;
          const isCritical = ratio <= 0.25;
          const flicker = isCritical
            ? 0.56 + 0.44 * Math.abs(Math.sin(nowSec * 26 + qi * 2.3 + ship.body.x * 0.01))
            : isStrained
              ? 0.88 + 0.12 * Math.sin(nowSec * 16 + qi * 1.7)
              : 1.0;
          const effColor = isCritical
            ? '#ff5e57'
            : isStrained
              ? '#f5b841'
              : isHighShields && ship.team === 'player'
                ? '#7dd3fc'
                : shieldColor;
          const coreColor = isCritical ? '#ffe4dc' : isStrained ? '#fff4cc' : '#ecfcff';
          const effAlpha = HB.Math.clamp(flicker * modeAlphaScale, 0.28, 1.0);
          const surgeBoost =
            pulseT > 0 && ship.shieldModePulseMode === 'high_shields' ? pulseT * 0.55 : 0;

          // Outer-to-inner radial collapse: at 100% outer edge reaches outerMaxR; as ratio drops,
          // curOuterR shrinks INWARD toward the anchored innerR edge!
          const curThick = minWallThick + (effectiveSpanThick - minWallThick) * ratio;
          const curOuterR = innerR + curThick;
          quadOuterR[k] = curOuterR;

          const mid = (qd.a0 + qd.a1) * 0.5;
          const span = qd.a1 - qd.a0;
          const drawSegs = isCritical
            ? [
                [qd.a0, qd.a0 + span * 0.28],
                [qd.a0 + span * 0.35, qd.a0 + span * 0.65],
                [qd.a0 + span * 0.72, qd.a1]
              ]
            : [[qd.a0, qd.a1]];

          // 1. Faint 100% outer benchmark rim whenever shield has started receding inward
          if (ratio < 0.97) {
            ctx.save();
            ctx.strokeStyle = isCritical
              ? 'rgba(248, 113, 113, 0.54)'
              : isStrained
                ? 'rgba(251, 191, 36, 0.44)'
                : 'rgba(148, 197, 238, 0.38)';
            ctx.lineWidth = Math.max(1.5, strokeUnit * 1.55);
            ctx.setLineDash([Math.max(6, strokeUnit * 5.2), Math.max(5, strokeUnit * 4.5)]);
            ctx.beginPath();
            ctx.arc(0, 0, outerMaxR, qd.a0, qd.a1);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();
          }

          // 2. Shaved-off outer hit-drain ghost band (shows the radial slice just stripped by incoming fire!)
          if (ghostRatio > ratio + 0.012) {
            const ghostThick = minWallThick + (effectiveSpanThick - minWallThick) * ghostRatio;
            const ghostOuterR = innerR + ghostThick;
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.fillStyle = isCritical ? 'rgba(255, 196, 176, 0.56)' : 'rgba(255, 245, 200, 0.54)';
            ctx.globalAlpha = HB.Math.clamp((ghostRatio - ratio) * 3.8 + 0.25, 0.25, 0.85);
            ctx.beginPath();
            ctx.arc(0, 0, ghostOuterR, qd.a0, qd.a1);
            ctx.arc(0, 0, curOuterR, qd.a1, qd.a0, true);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }

          // 3. Draw each active shield wall segment (single smooth wall normally, 3 crackling ribs at critical <=25%)
          for (let si = 0; si < drawSegs.length; si++) {
            const sa0 = drawSegs[si][0];
            const sa1 = drawSegs[si][1];
            if (sa1 <= sa0 + 0.01) continue;

            if (isHighEngines && !isCritical) {
              // HIGH ENGINES: noticeably thin, faint dashed low-power wall hugging innerR
              ctx.save();
              ctx.fillStyle = effColor;
              ctx.globalAlpha = 0.24 * effAlpha;
              ctx.beginPath();
              ctx.arc(0, 0, curOuterR, sa0, sa1);
              ctx.arc(0, 0, innerR, sa1, sa0, true);
              ctx.closePath();
              ctx.fill();

              ctx.setLineDash([Math.max(10, strokeUnit * 9), Math.max(8, strokeUnit * 7)]);
              ctx.strokeStyle = effColor;
              ctx.globalAlpha = 0.72 * effAlpha;
              ctx.lineWidth = Math.max(2.0, strokeUnit * 1.9);
              ctx.beginPath();
              ctx.arc(0, 0, curOuterR, sa0, sa1);
              ctx.stroke();
              ctx.restore();
              continue;
            }

            const midR = (innerR + curOuterR) * 0.5;

            // Additive outer halation wrapping the active plasma band
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.strokeStyle = effColor;
            ctx.globalAlpha = ((isHighShields ? 0.34 + surgeBoost * 0.24 : 0.24) * (0.45 + 0.55 * ratio)) * effAlpha;
            ctx.lineWidth = curThick + Math.max(8, baseWallThick * 0.42);
            ctx.lineCap = 'butt';
            ctx.beginPath();
            ctx.arc(0, 0, midR, sa0, sa1);
            ctx.stroke();
            ctx.restore();

            // Dark-inked cel backing so the thick plasma wall pops cleanly against nebula/asteroids
            ctx.save();
            ctx.fillStyle = 'rgba(5, 12, 24, 0.55)';
            ctx.globalAlpha = 0.76 * effAlpha;
            ctx.beginPath();
            ctx.arc(0, 0, curOuterR + Math.max(1.5, strokeUnit * 1.2), sa0, sa1);
            ctx.arc(0, 0, Math.max(1, innerR - Math.max(1.2, strokeUnit * 0.9)), sa1, sa0, true);
            ctx.closePath();
            ctx.fill();

            // Thick radial-gradient plasma wall (denser luminous outer edge, softer inner core near hull)
            const rg = ctx.createRadialGradient(0, 0, Math.max(1, innerR), 0, 0, Math.max(innerR + 1, curOuterR));
            rg.addColorStop(0, 'rgba(12, 24, 44, 0.22)');
            rg.addColorStop(0.28, effColor);
            rg.addColorStop(0.84, effColor);
            rg.addColorStop(1, coreColor);
            ctx.fillStyle = rg;
            ctx.globalAlpha = (isHighShields ? 0.96 : 0.90) * effAlpha;
            ctx.beginPath();
            ctx.arc(0, 0, curOuterR, sa0, sa1);
            ctx.arc(0, 0, innerR, sa1, sa0, true);
            ctx.closePath();
            ctx.fill();

            // Crisp bright specular outer leading shell (tracks curOuterR as it collapses inward!)
            ctx.strokeStyle = coreColor;
            ctx.globalAlpha = (isCritical ? 0.78 : isHighShields ? 0.98 : 0.88) * effAlpha;
            ctx.lineWidth = Math.max(1.9, strokeUnit * (isHighShields ? 2.8 : 2.1) * (0.7 + 0.3 * ratio));
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.arc(0, 0, curOuterR - Math.max(0.8, strokeUnit * 0.5), sa0, sa1);
            ctx.stroke();

            // Crisp inner anchor rim at innerR so the base of the wall stays grounded
            ctx.strokeStyle = effColor;
            ctx.globalAlpha = 0.68 * effAlpha;
            ctx.lineWidth = Math.max(1.4, strokeUnit * 1.25);
            ctx.beginPath();
            ctx.arc(0, 0, innerR, sa0, sa1);
            ctx.stroke();

            // Radial endcap struts tying innerR -> curOuterR (makes remaining radial thickness instantly readable!)
            ctx.strokeStyle = coreColor;
            ctx.globalAlpha = 0.78 * effAlpha;
            ctx.lineWidth = Math.max(1.6, strokeUnit * 1.45);
            const caps = [sa0, sa1];
            for (let ci = 0; ci < caps.length; ci++) {
              const ca = caps[ci];
              ctx.beginPath();
              ctx.moveTo(Math.cos(ca) * innerR, Math.sin(ca) * innerR);
              ctx.lineTo(Math.cos(ca) * curOuterR, Math.sin(ca) * curOuterR);
              ctx.stroke();
            }

            // HIGH SHIELDS: extra luminous segmented containment core running inside the thickened wall
            if (isHighShields && !isCritical && curThick > minWallThick * 1.6) {
              ctx.globalCompositeOperation = 'lighter';
              ctx.strokeStyle = '#e0f7ff';
              ctx.globalAlpha = (0.62 + surgeBoost * 0.3) * effAlpha;
              ctx.lineWidth = Math.max(2.2, strokeUnit * 2.1);
              ctx.setLineDash([Math.max(10, strokeUnit * 9), Math.max(6, strokeUnit * 5.5)]);
              ctx.beginPath();
              ctx.arc(0, 0, midR, sa0 + 0.02, sa1 - 0.02);
              ctx.stroke();
              ctx.setLineDash([]);
            }
            ctx.restore();
          }

          // Crackling static arcs peeling off the thin inner rim when critical (<=25%)
          if (isCritical && flicker > 0.65) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.strokeStyle = '#ffd166';
            ctx.globalAlpha = 0.85;
            ctx.lineWidth = Math.max(1.8, strokeUnit * 1.5);
            const ka = mid + Math.sin(nowSec * 35 + qi * 2.5) * (span * 0.26);
            const r0 = innerR - Math.max(3, strokeUnit * 2);
            const r1 = curOuterR + Math.max(8, baseWallThick * 0.36) + ((qi + Math.floor(nowSec * 16)) % 3) * strokeUnit * 2.2;
            ctx.beginPath();
            ctx.moveTo(Math.cos(ka) * r0, Math.sin(ka) * r0);
            ctx.lineTo(Math.cos(ka + 0.06) * ((r0 + r1) * 0.5), Math.sin(ka + 0.06) * ((r0 + r1) * 0.5));
            ctx.lineTo(Math.cos(ka - 0.05) * r1, Math.sin(ka - 0.05) * r1);
            ctx.stroke();
            ctx.restore();
          }
        }

        // Active [Q] Power-Shift Transition Energy Wave (visibly surges OUT for HIGH SHIELDS, collapses INWARD for HIGH ENGINES!)
        if (pulseT > 0.01) {
          const easeOut = 1 - Math.pow(1 - pulseProg, 3);
          const pMode = ship.shieldModePulseMode || ship.shieldMode;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          if (pMode === 'high_shields') {
            const waveR = ship.body.radius * 0.82 + (outerMaxR + baseWallThick * 0.25 - ship.body.radius * 0.82) * easeOut;
            ctx.strokeStyle = '#bae6fd';
            ctx.globalAlpha = pulseT * 0.88;
            ctx.lineWidth = Math.max(6.2, strokeUnit * 6.5) * pulseT;
            ctx.beginPath();
            ctx.arc(0, 0, waveR, 0, HB.Math.TWO_PI);
            ctx.stroke();
          } else if (pMode === 'high_engines') {
            const drainR = (baseSr + 4) * (1 - easeOut * 0.58);
            ctx.strokeStyle = '#ffd166';
            ctx.globalAlpha = pulseT * 0.86;
            ctx.lineWidth = Math.max(4.8, strokeUnit * 5.0) * pulseT;
            ctx.setLineDash([Math.max(12, strokeUnit * 10), Math.max(8, strokeUnit * 7)]);
            ctx.beginPath();
            ctx.arc(0, 0, drainR, 0, HB.Math.TWO_PI);
            ctx.stroke();
            ctx.setLineDash([]);

            const sternX = isLargeHull ? -ship.body.radius * 0.62 : -ship.body.radius * 0.72;
            ctx.fillStyle = '#ffd166';
            ctx.globalAlpha = pulseT * 0.58;
            ctx.beginPath();
            ctx.arc(sternX, 0, Math.max(24, baseWallThick * 0.95) * (0.6 + easeOut * 0.8), 0, HB.Math.TWO_PI);
            ctx.fill();
          } else {
            ctx.strokeStyle = '#52e5b7';
            ctx.globalAlpha = pulseT * 0.72;
            ctx.lineWidth = Math.max(3.8, strokeUnit * 4.2) * pulseT;
            ctx.beginPath();
            ctx.arc(0, 0, baseSr + (easeOut - 0.5) * baseWallThick * 0.35, 0, HB.Math.TWO_PI);
            ctx.stroke();
          }
          ctx.restore();
        }

        // Localized impact ripples right on the impacted quadrant's current outer shield rim
        for (let i = 0; i < ship.shieldImpactRipples.length; i++) {
          const rip = ship.shieldImpactRipples[i];
          const progress = 1 - rip.life / rip.maxLife;
          const easeOut = 1 - Math.pow(1 - progress, 3);
          const span = (rip.resisted ? 0.18 : 0.30) + easeOut * (rip.resisted ? 0.28 : 0.48);
          const fade = 1 - progress;
          const aStart = rip.localAngle - span;
          const aEnd = rip.localAngle + span;
          const ripR = (rip.quadKey && quadOuterR[rip.quadKey]) || outerMaxR;

          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = fade * (rip.resisted ? 0.55 : 0.88);
          ctx.strokeStyle = rip.resisted ? '#93c5fd' : shieldColor;
          ctx.lineWidth = Math.max(12, baseWallThick * (rip.resisted ? 0.50 : 0.82)) * (1 - progress * 0.40);
          ctx.beginPath();
          ctx.arc(0, 0, ripR + easeOut * Math.max(4.0, baseWallThick * 0.18), aStart, aEnd);
          ctx.stroke();

          ctx.globalAlpha = fade;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = Math.max(4.0, baseWallThick * (rip.resisted ? 0.20 : 0.34)) * (1 - progress * 0.48);
          ctx.beginPath();
          ctx.arc(0, 0, ripR + easeOut * Math.max(4.4, baseWallThick * 0.20), aStart, aEnd);
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
      } else if (ship.def.hasShield !== false && shieldVis > 0.02) {
        const sr = ship.def.shieldRadius;
        const shieldColor = ship.colors.shield;
        const arcOffsets = ship.dualShieldArcs ? [0, Math.PI] : [0];
        const isLargeHull =
          ship.def.shipClass === 'Cruiser' || ship.def.shipClass === 'Frigate' || ship.def.shipClass === 'Bastion';
        // Smooth cubic-out unzip from bow outward (0 -> 1 over ~0.15s)
        const easeDeploy = 1 - Math.pow(1 - HB.Math.clamp(shieldVis, 0, 1), 3);
        const activeHalf = Math.max(0.05, frontHalf * easeDeploy);
        const deployAlpha = HB.Math.clamp(easeDeploy * 1.15, 0, 1);

        const shieldRatio = HB.Math.clamp(ship.energy / Math.max(1, ship.maxEnergy), 0, 1);
        const isStrained = shieldRatio <= 0.55 && shieldRatio > 0.25;
        const isCritical = shieldRatio <= 0.25;
        const nowSec = typeof performance !== 'undefined' ? performance.now() * 0.001 : 0;
        const flicker = isCritical
          ? 0.54 + 0.46 * Math.abs(Math.sin(nowSec * 27 + (ship.body.x * 0.01)))
          : isStrained
            ? 0.86 + 0.14 * Math.sin(nowSec * 17 + (ship.body.y * 0.01))
            : 1.0;
        const effShieldColor = isCritical ? '#ff5e57' : isStrained ? '#f5b841' : shieldColor;
        const coreColor = isCritical ? '#ffe4dc' : isStrained ? '#fff4cc' : '#ecfcff';
        const effAlpha = deployAlpha * flicker;

        // Matching proportional thick outer-to-inner radial collapse wall
        const baseWallThick = HB.Math.clamp(sr * 0.088, 9.5, 62);
        const minWallThick = Math.max(2.6, baseWallThick * 0.15);
        const innerR = Math.max(ship.body.radius + 6, sr - baseWallThick);
        const spanThick = Math.max(minWallThick, sr - innerR);
        const curThick = minWallThick + (spanThick - minWallThick) * shieldRatio;
        const curOuterR = innerR + curThick;
        const strokeUnit = Math.max(1.0, baseWallThick / 15.5);

        ctx.save();
        ctx.lineCap = 'round';
        for (let ai = 0; ai < arcOffsets.length; ai++) {
          const baseA = arcOffsets[ai];

          // Faint 100% outer benchmark rim when partially depleted
          if (shieldRatio < 0.97) {
            ctx.save();
            ctx.strokeStyle = isCritical
              ? 'rgba(248, 113, 113, 0.36)'
              : isStrained
                ? 'rgba(251, 191, 36, 0.28)'
                : 'rgba(148, 197, 238, 0.24)';
            ctx.lineWidth = Math.max(1.3, strokeUnit * 1.1);
            ctx.setLineDash([Math.max(5, strokeUnit * 4.5), Math.max(5, strokeUnit * 4.5)]);
            ctx.beginPath();
            ctx.arc(0, 0, sr, baseA - activeHalf, baseA + activeHalf);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();
          }

          const drawSegments = isCritical
            ? [
                [baseA - activeHalf, baseA - activeHalf * 0.58],
                [baseA - activeHalf * 0.42, baseA - activeHalf * 0.06],
                [baseA + activeHalf * 0.08, baseA + activeHalf * 0.46],
                [baseA + activeHalf * 0.60, baseA + activeHalf]
              ]
            : [[baseA - activeHalf, baseA + activeHalf]];

          for (let si = 0; si < drawSegments.length; si++) {
            const a0 = drawSegments[si][0];
            const a1 = drawSegments[si][1];
            if (a1 <= a0 + 0.01) continue;
            const midR = (innerR + curOuterR) * 0.5;

            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.strokeStyle = effShieldColor;
            ctx.globalAlpha = (isCritical ? 0.28 : 0.24) * (0.45 + 0.55 * shieldRatio) * effAlpha;
            ctx.lineWidth = curThick + Math.max(7, baseWallThick * 0.40);
            ctx.lineCap = 'butt';
            ctx.beginPath();
            ctx.arc(0, 0, midR, a0, a1);
            ctx.stroke();
            ctx.restore();

            ctx.save();
            const rg = ctx.createRadialGradient(0, 0, Math.max(1, innerR), 0, 0, Math.max(innerR + 1, curOuterR));
            rg.addColorStop(0, 'rgba(12, 24, 44, 0.22)');
            rg.addColorStop(0.30, effShieldColor);
            rg.addColorStop(0.84, effShieldColor);
            rg.addColorStop(1, coreColor);
            ctx.fillStyle = rg;
            ctx.globalAlpha = 0.88 * effAlpha;
            ctx.beginPath();
            ctx.arc(0, 0, curOuterR, a0, a1);
            ctx.arc(0, 0, innerR, a1, a0, true);
            ctx.closePath();
            ctx.fill();

            ctx.strokeStyle = coreColor;
            ctx.globalAlpha = (isCritical ? 0.75 : 0.88) * effAlpha;
            ctx.lineWidth = Math.max(1.8, strokeUnit * 2.0);
            ctx.beginPath();
            ctx.arc(0, 0, curOuterR - Math.max(0.8, strokeUnit * 0.5), a0, a1);
            ctx.stroke();

            ctx.strokeStyle = effShieldColor;
            ctx.globalAlpha = 0.65 * effAlpha;
            ctx.lineWidth = Math.max(1.3, strokeUnit * 1.2);
            ctx.beginPath();
            ctx.arc(0, 0, innerR, a0, a1);
            ctx.stroke();
            ctx.restore();
          }

          // Crackling static arcs peeling off the rim when shields are critical (<=25%)
          if (isCritical && flicker > 0.65) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.strokeStyle = '#ffd166';
            ctx.globalAlpha = 0.78 * deployAlpha;
            ctx.lineWidth = 1.6;
            const sparkAngles = [baseA - activeHalf * 0.5, baseA, baseA + activeHalf * 0.52];
            for (let ki = 0; ki < sparkAngles.length; ki++) {
              const ka = sparkAngles[ki] + Math.sin(nowSec * 37 + ki * 2.1) * 0.14;
              const r0 = sr - 5;
              const r1 = sr + 8 + ((ki + Math.floor(nowSec * 16)) % 3) * 3;
              ctx.beginPath();
              ctx.moveTo(Math.cos(ka) * r0, Math.sin(ka) * r0);
              ctx.lineTo(Math.cos(ka + 0.06) * ((r0 + r1) * 0.5), Math.sin(ka + 0.06) * ((r0 + r1) * 0.5));
              ctx.lineTo(Math.cos(ka - 0.05) * r1, Math.sin(ka - 0.05) * r1);
              ctx.stroke();
            }
            ctx.restore();
          }

          // Bright unzip leading-edge tips while deploying
          if (easeDeploy < 0.98) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.fillStyle = '#ffffff';
            ctx.globalAlpha = (1 - easeDeploy) * 0.95;
            const tipR = isLargeHull ? 6.0 : 4.2;
            const aL = baseA - activeHalf;
            const aR = baseA + activeHalf;
            ctx.beginPath();
            ctx.arc(Math.cos(aL) * sr, Math.sin(aL) * sr, tipR, 0, HB.Math.TWO_PI);
            ctx.arc(Math.cos(aR) * sr, Math.sin(aR) * sr, tipR, 0, HB.Math.TWO_PI);
            ctx.fill();
            ctx.restore();
          }

          // Subtle OVA pinpoint-barrier facet tick marks along arc
          if (!isCritical) {
            const segs = isLargeHull ? 6 : 4;
            ctx.strokeStyle = isStrained ? '#fde68a' : '#ffffff';
            ctx.globalAlpha = 0.36 * effAlpha;
            ctx.lineWidth = 1.25;
            ctx.beginPath();
            for (let s = 1; s < segs; s++) {
              const ang = baseA - activeHalf + (s / segs) * activeHalf * 2;
              ctx.moveTo(Math.cos(ang) * (sr - 5.5), Math.sin(ang) * (sr - 5.5));
              ctx.lineTo(Math.cos(ang) * (sr + 2.5), Math.sin(ang) * (sr + 2.5));
            }
            ctx.stroke();
          }
        }

        for (let i = 0; i < ship.shieldImpactRipples.length; i++) {
          const rip = ship.shieldImpactRipples[i];
          const progress = 1 - rip.life / rip.maxLife;
          const easeOut = 1 - Math.pow(1 - progress, 3);
          const span = (rip.resisted ? 0.14 : 0.20) + easeOut * (rip.resisted ? 0.26 : 0.44);
          const hitOpp =
            ship.dualShieldArcs &&
            Math.abs(HB.Math.angleDelta(Math.PI, rip.localAngle)) <
              Math.abs(HB.Math.angleDelta(0, rip.localAngle));
          const centerA = hitOpp ? Math.PI : 0;
          const relLocal = HB.Math.angleDelta(centerA, rip.localAngle);
          const aStart = centerA + HB.Math.clamp(relLocal - span, -activeHalf, activeHalf);
          const aEnd = centerA + HB.Math.clamp(relLocal + span, -activeHalf, activeHalf);
          const fade = 1 - progress;

          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          // Wide additive shockwave crescent racing along shield rim
          ctx.globalAlpha = fade * (rip.resisted ? 0.42 : 0.62);
          ctx.strokeStyle = rip.resisted ? '#f4d39e' : shieldColor;
          ctx.lineWidth = (rip.resisted ? 9.5 : 14.0) * (1 - progress * 0.45);
          ctx.beginPath();
          ctx.arc(0, 0, sr + easeOut * 3.5, aStart, aEnd);
          ctx.stroke();

          // Crisp incandescent white-core impact crescent
          ctx.globalAlpha = fade * (rip.resisted ? 0.82 : 1.0);
          ctx.strokeStyle = rip.resisted ? '#fff0cf' : '#ffffff';
          ctx.lineWidth = (rip.resisted ? 3.2 : 5.2) * (1 - progress * 0.55);
          ctx.beginPath();
          ctx.arc(0, 0, sr + easeOut * (rip.resisted ? 1.8 : 3.8), aStart, aEnd);
          ctx.stroke();

          // Snappy 2-frame pinpoint impact diamond directly at hit point on rim
          if (progress < 0.45) {
            const pA = centerA + HB.Math.clamp(relLocal, -activeHalf, activeHalf);
            const px = Math.cos(pA) * sr;
            const py = Math.sin(pA) * sr;
            const pFade = 1 - progress / 0.45;
            const flR = (rip.resisted ? 9 : 14) * (0.65 + pFade * 0.55);
            ctx.globalAlpha = pFade * 0.95;
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.moveTo(px - flR, py);
            ctx.lineTo(px, py - flR * 0.35);
            ctx.lineTo(px + flR, py);
            ctx.lineTo(px, py + flR * 0.35);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();

          if (progress < 0.32 && !rip.resisted) {
            const hitA = centerA + HB.Math.clamp(relLocal, -frontHalf, frontHalf);
            this._drawAnamorphicFlare(
              ctx,
              Math.cos(hitA) * sr,
              Math.sin(hitA) * sr,
              isLargeHull ? 22 : 15,
              shieldColor,
              (1 - progress / 0.32) * 0.65
            );
          }
        }
        ctx.restore();
      }

      // 5b. Crisp 4-Beat LoL Weapon Charge Telegraphs & Rotary Spool Halo (anchored at exact muzzle tip, occluded by Asteroids/Planets!)
      for (let wIdx = 0; wIdx < ship.weapons.length; wIdx++) {
        const sl = ship.weapons[wIdx];
        if (!sl || sl.offline) continue;
        const m = sl.mount;
        const mx = m ? m.x : 26 * scale;
        const my = m ? m.y : 0;
        const ang = sl.localAimAngle || 0;
        const mOff =
          typeof ship.getMountMuzzleOffset === 'function'
            ? ship.getMountMuzzleOffset(sl, 0)
            : { fwd: !m ? 8 : m.kind === 'hardpoint' ? 21 : m.size === 'medium' ? 33 : 16, lat: 0 };
        const muzzleX = mOff.fwd;

        // Visible Rotary cannon spool-up glow right at the barrel tip
        if (!sl.charge && sl.def && sl.def.fireMode === 'rotary' && (sl.spoolLevel || 0) > 0.18) {
          const sp = HB.Math.clamp(sl.spoolLevel, 0, 1);
          ctx.save();
          ctx.translate(mx, my);
          ctx.rotate(ang);
          ctx.globalCompositeOperation = 'lighter';
          const haloR = 7 + sp * 11;
          const rg = ctx.createRadialGradient(muzzleX, 0, 1, muzzleX, 0, haloR);
          rg.addColorStop(0, `rgba(255, 248, 220, ${(0.35 + sp * 0.55).toFixed(3)})`);
          rg.addColorStop(0.5, `rgba(255, 146, 52, ${(0.25 + sp * 0.45).toFixed(3)})`);
          rg.addColorStop(1, 'rgba(255, 96, 30, 0)');
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.arc(muzzleX, 0, haloR, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.restore();
          continue;
        }

        if (!sl.charge) continue;
        const pct = HB.Math.clamp(sl.charge.elapsed / Math.max(sl.charge.duration, 0.001), 0, 1);
        const easeOut = 1 - Math.pow(1 - pct, 2.2);
        const isSpinal = sl.def.fireMode === 'spinal_siege';
        const isLance = sl.def.fireMode === 'flash_lance';
        const isLockedFinal = pct >= 0.72;
        const drawMx = isSpinal ? (b.radius || 120) * 0.88 : mx;
        const drawMy = isSpinal ? 0 : my;
        const drawAng = isSpinal ? 0 : ang;
        const drawMuzzleX = isSpinal ? 0 : muzzleX;
        let beamLen = isSpinal
          ? sl.def.range || 3400
          : isLance
            ? sl.def.range || 1400
            : (sl.def.range || 1400) * 0.78;
        if (
          (asteroids && asteroids.length > 0) ||
          (planets && planets.length > 0)
        ) {
          const originW =
            typeof ship.getMountMuzzleWorldPos === 'function'
              ? ship.getMountMuzzleWorldPos(sl, 0)
              : HB.Math.localToWorld(b.x, b.y, b.angle, drawMx, drawMy);
          const worldAng = b.angle + drawAng;
          const rdx = Math.cos(worldAng);
          const rdy = Math.sin(worldAng);
          if (asteroids && asteroids.length > 0) {
            if (isSpinal) {
              // Spinal Siege Cannon vaporizes destructible rocks; telegraph only clips on indestructible monoliths!
              for (let ai = 0; ai < asteroids.length; ai++) {
                const a = asteroids[ai];
                if (!a || !a.alive || !a.indestructible) continue;
                const tA = HB.Math.rayCircleIntersect(originW.x, originW.y, rdx, rdy, beamLen + 8, a.body.x, a.body.y, a.body.radius);
                if (tA !== null && tA < beamLen) beamLen = Math.max(0, tA - 8);
              }
            } else if (HB.AsteroidUtils && HB.AsteroidUtils.raycastAsteroids) {
              const hit = HB.AsteroidUtils.raycastAsteroids(
                originW.x,
                originW.y,
                rdx,
                rdy,
                beamLen + 8,
                asteroids
              );
              if (hit) {
                beamLen = Math.max(0, hit.t - 8);
              }
            }
          }
          if (planets && planets.length > 0 && HB.PlanetUtils && HB.PlanetUtils.raycastPlanets) {
            const pHit = HB.PlanetUtils.raycastPlanets(
              originW.x,
              originW.y,
              rdx,
              rdy,
              beamLen + 8,
              planets
            );
            if (pHit) {
              beamLen = Math.max(0, pHit.t - 8);
            }
          }
        }

        ctx.save();
        ctx.translate(drawMx, drawMy);
        ctx.rotate(drawAng);
        const invZ = 1 / Math.max(camera.getEffectiveZoom ? camera.getEffectiveZoom() : camera.zoom, 0.42);
        // Spinal = blazing gold-amber hazard corridor; Particle Lance = electric cyan; Railgun = tungsten-gold
        const rgb = isSpinal
          ? ship.team === 'player' ? '255, 209, 102' : '255, 96, 82'
          : isLance
            ? ship.team === 'player' ? '92, 234, 255' : '150, 224, 255'
            : ship.team === 'player' ? '255, 206, 110' : '255, 114, 86';

        // 1. Forward targeting laser sightline (Spinal = full 68px tightening hazard lane; Lance = converging prism; Rail = sightline)
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        if (isSpinal) {
          const halfLane = HB.Math.lerp(72, 34, easeOut);
          const pulse = 0.5 + 0.5 * Math.sin(pct * Math.PI * 16);
          // Translucent hazard warning corridor so enemies can read & sidestep!
          ctx.fillStyle = `rgba(${rgb}, ${(0.06 + pct * 0.14 + (isLockedFinal ? pulse * 0.08 : 0)).toFixed(3)})`;
          ctx.fillRect(drawMuzzleX, -halfLane, beamLen, halfLane * 2);

          // Twin tightening outer hazard rails (dashed -> solid white-hot lock)
          ctx.strokeStyle = `rgba(${rgb}, ${(0.45 + pct * 0.52).toFixed(3)})`;
          ctx.lineWidth = (2.2 + pct * 2.4) * invZ;
          if (!isLockedFinal) ctx.setLineDash([28 * invZ, 16 * invZ]);
          ctx.beginPath();
          ctx.moveTo(drawMuzzleX, -halfLane);
          ctx.lineTo(drawMuzzleX + beamLen, -halfLane);
          ctx.moveTo(drawMuzzleX, halfLane);
          ctx.lineTo(drawMuzzleX + beamLen, halfLane);
          ctx.stroke();
          ctx.setLineDash([]);

          // White-hot centerline core lock line
          ctx.strokeStyle = `rgba(255, 255, 255, ${(0.32 + pct * 0.68).toFixed(3)})`;
          ctx.lineWidth = (1.6 + pct * 3.4) * invZ;
          ctx.beginPath();
          ctx.moveTo(drawMuzzleX, 0);
          ctx.lineTo(drawMuzzleX + beamLen, 0);
          ctx.stroke();
        } else if (isLance) {
          const spreadAngle = (1 - easeOut) * 0.095;
          const nearOff = (1 - easeOut) * 16;
          ctx.strokeStyle = `rgba(${rgb}, ${(0.24 + pct * 0.72).toFixed(3)})`;
          ctx.lineWidth = (1.6 + pct * 1.6) * invZ;
          ctx.beginPath();
          ctx.moveTo(drawMuzzleX, -nearOff);
          ctx.lineTo(drawMuzzleX + Math.cos(-spreadAngle) * beamLen, -nearOff * 0.2 + Math.sin(-spreadAngle) * beamLen);
          ctx.moveTo(drawMuzzleX, nearOff);
          ctx.lineTo(drawMuzzleX + Math.cos(spreadAngle) * beamLen, nearOff * 0.2 + Math.sin(spreadAngle) * beamLen);
          ctx.stroke();

          if (pct > 0.32) {
            ctx.strokeStyle = `rgba(255, 255, 255, ${((pct - 0.32) * 1.15).toFixed(3)})`;
            ctx.lineWidth = (1.2 + pct * 2.0) * invZ;
            ctx.beginPath();
            ctx.moveTo(drawMuzzleX, 0);
            ctx.lineTo(drawMuzzleX + beamLen, 0);
            ctx.stroke();
          }
        } else {
          if (!isLockedFinal) {
            ctx.strokeStyle = `rgba(${rgb}, ${(0.22 + pct * 0.48).toFixed(3)})`;
            ctx.lineWidth = (2.4 - pct * 0.8) * invZ;
            ctx.setLineDash([12 * invZ, 7 * invZ]);
            ctx.beginPath();
            ctx.moveTo(drawMuzzleX, 0);
            ctx.lineTo(drawMuzzleX + beamLen, 0);
            ctx.stroke();
            ctx.setLineDash([]);
          } else {
            // Final lock-on beat: solid outer beam + white-hot core sightline
            const lockFrac = (pct - 0.72) / 0.28;
            ctx.strokeStyle = `rgba(${rgb}, ${(0.62 + lockFrac * 0.36).toFixed(3)})`;
            ctx.lineWidth = (3.4 + lockFrac * 1.6) * invZ;
            ctx.beginPath();
            ctx.moveTo(drawMuzzleX, 0);
            ctx.lineTo(drawMuzzleX + beamLen, 0);
            ctx.stroke();

            ctx.strokeStyle = `rgba(255, 255, 255, ${(0.72 + lockFrac * 0.28).toFixed(3)})`;
            ctx.lineWidth = (1.3 + lockFrac * 0.9) * invZ;
            ctx.beginPath();
            ctx.moveTo(drawMuzzleX, 0);
            ctx.lineTo(drawMuzzleX + beamLen, 0);
            ctx.stroke();
          }
        }

        // 2. Additive bloom glow + shrinking convergence ring + 4 inward-pulling anime charge streaks
        const bloomR = (isSpinal ? 46 : 14) + pct * (isSpinal ? 82 : 24);
        const bGrad = ctx.createRadialGradient(drawMuzzleX, 0, 1, drawMuzzleX, 0, bloomR);
        bGrad.addColorStop(0, `rgba(255, 255, 255, ${(0.55 + pct * 0.45).toFixed(3)})`);
        bGrad.addColorStop(0.38, `rgba(${rgb}, ${(0.36 + pct * 0.48).toFixed(3)})`);
        bGrad.addColorStop(1, `rgba(${rgb}, 0)`);
        ctx.fillStyle = bGrad;
        ctx.beginPath();
        ctx.arc(drawMuzzleX, 0, bloomR, 0, HB.Math.TWO_PI);
        ctx.fill();

        const outerR = Math.max(isSpinal ? 16 : 5.5, (isSpinal ? 115 : 34) - easeOut * (isSpinal ? 86 : 27));
        ctx.strokeStyle = `rgba(${rgb}, ${(0.38 + pct * 0.62).toFixed(3)})`;
        ctx.lineWidth = isSpinal ? 4.2 : isLockedFinal ? 2.4 : 1.8;
        ctx.beginPath();
        ctx.arc(drawMuzzleX, 0, outerR, 0, HB.Math.TWO_PI);
        ctx.stroke();

        // 4 inward-rushing energy streaks pulling into the muzzle core
        const streakInner = Math.max(3, outerR * 0.36);
        const streakOuter = outerR + (isSpinal ? 28 : 7) * (1 - pct * 0.5);
        ctx.strokeStyle = `rgba(255, 252, 240, ${(0.45 + pct * 0.55).toFixed(3)})`;
        ctx.lineWidth = isSpinal ? 3.2 : 1.6;
        const rotBase = pct * Math.PI * 1.4;
        ctx.beginPath();
        for (let k = 0; k < 4; k++) {
          const sa = rotBase + k * (Math.PI * 0.5);
          ctx.moveTo(drawMuzzleX + Math.cos(sa) * streakOuter, Math.sin(sa) * streakOuter);
          ctx.lineTo(drawMuzzleX + Math.cos(sa) * streakInner, Math.sin(sa) * streakInner);
        }
        ctx.stroke();

        // 3. Incandescent focal muzzle orb + crisp cross-glint on final lock beat
        const orbR = 3.2 + pct * 6.2;
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = 0.65 + pct * 0.35;
        ctx.beginPath();
        ctx.arc(muzzleX, 0, orbR, 0, HB.Math.TWO_PI);
        ctx.fill();

        if (isLockedFinal) {
          const gLen = 14 + ((pct - 0.72) / 0.28) * 14;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.moveTo(muzzleX - gLen, 0);
          ctx.lineTo(muzzleX, -2.2);
          ctx.lineTo(muzzleX + gLen, 0);
          ctx.lineTo(muzzleX, 2.2);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
        ctx.restore();
      }

      ctx.restore();

      // 6. Compact world-space Hull & Energy bar above all non-player ships
      if (!ship.isPlayer) {
        this._drawWorldMiniBars(ctx, ship, camera);
      }
    }

    /** Balanced 1984 OVA additive thruster plume with gimbal vectoring, crisp inner core & subtle Mach rings */
    _drawOVAThrusterPlume(ctx, x, y, len, halfW, color, gimbalRad, isBoosting, phase) {
      if (len <= 1) return;
      const nowSec = typeof performance !== 'undefined' ? performance.now() * 0.001 : 0;
      const ph = phase || 0;
      const wave = Math.sin(nowSec * 44 + ph) * 0.065 + Math.sin(nowSec * 97 + ph * 1.7) * 0.03;
      const l = len * (0.97 + wave);
      const w = halfW * (isBoosting ? 1.12 : 1.0);

      ctx.save();
      ctx.translate(x, y);
      if (gimbalRad) ctx.rotate(gimbalRad);
      ctx.globalCompositeOperation = 'lighter';

      // 1. Clean ambient exhaust glow (luminous without overwhelming the hull)
      ctx.globalAlpha = isBoosting ? 0.58 : 0.42;
      const g = ctx.createRadialGradient(-l * 0.14, 0, 0.4, -l * 0.30, 0, l * 0.76);
      g.addColorStop(0, 'rgba(255, 255, 255, 0.74)');
      g.addColorStop(0.40, color);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(-l * 0.30, 0, l * 0.74, w * 1.15, 0, 0, HB.Math.TWO_PI);
      ctx.fill();

      // 2. Crisp tapered colored jet silhouette
      ctx.fillStyle = color;
      ctx.globalAlpha = isBoosting ? 0.72 : 0.58;
      ctx.beginPath();
      ctx.moveTo(0, -w * 0.78);
      ctx.quadraticCurveTo(-l * 0.33, -w * 0.58, -l * 1.02, 0);
      ctx.quadraticCurveTo(-l * 0.33, w * 0.58, 0, w * 0.78);
      ctx.closePath();
      ctx.fill();

      // 3. Bright tapered inner Mach core
      ctx.globalAlpha = isBoosting ? 0.82 : 0.66;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, -w * 0.42);
      ctx.lineTo(-l * 0.76, 0);
      ctx.lineTo(0, w * 0.42);
      ctx.closePath();
      ctx.fill();

      // 4. Crisp Mach-diamond shock rings on boost (and subtle single pulse at full cruise)
      if (isBoosting ? l > 14 : l > 17) {
        const ringCount = isBoosting ? 2 : 1;
        const speed = isBoosting ? 5.2 : 3.4;
        for (let r = 0; r < ringCount; r++) {
          const frac = ((nowSec * speed + ph * 0.2 + r / ringCount) % 1);
          const rx = -l * (0.16 + frac * 0.60);
          const rw = w * (0.54 - frac * 0.34);
          if (rw <= 0.5) continue;
          ctx.globalAlpha = (1 - frac) * (isBoosting ? 0.48 : 0.24);
          ctx.strokeStyle = isBoosting ? '#fff7d6' : '#e0f7ff';
          ctx.lineWidth = Math.max(0.9, w * 0.17);
          ctx.beginPath();
          ctx.ellipse(rx, 0, Math.max(1.0, rw * 0.36), rw, 0, 0, HB.Math.TWO_PI);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    /** Crisp 1984 Gundam/Macross pressurized RCS side/retro vernier gas jet */
    _drawOVAVernierJet(ctx, x, y, angleRad, len, halfW, intensity, isEnemy) {
      const inten = HB.Math.clamp(intensity || 0, 0, 1);
      if (inten <= 0.06 || len <= 1) return;
      const flick = 0.90 + Math.random() * 0.20;
      const l = len * (0.44 + inten * 0.62) * flick;
      const w = halfW * (0.72 + inten * 0.32);

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angleRad);
      ctx.globalCompositeOperation = 'lighter';

      // Pressurized gas cone (ice-cyan for allies, warm amber-white for hostiles)
      const outerCol = isEnemy ? 'rgba(253, 186, 116, ' : 'rgba(125, 211, 252, ';
      const tipGrad = ctx.createLinearGradient(0, 0, l, 0);
      tipGrad.addColorStop(0, `rgba(255, 255, 255, ${(0.68 * inten).toFixed(3)})`);
      tipGrad.addColorStop(0.43, `${outerCol}${(0.48 * inten).toFixed(3)})`);
      tipGrad.addColorStop(1, `${outerCol}0)`);
      ctx.fillStyle = tipGrad;
      ctx.beginPath();
      ctx.moveTo(0, -w * 0.39);
      ctx.lineTo(l, -w * 1.24);
      ctx.lineTo(l * 1.12, 0);
      ctx.lineTo(l, w * 1.24);
      ctx.lineTo(0, w * 0.39);
      ctx.closePath();
      ctx.fill();

      // Crisp white core needle right out of the RCS port
      ctx.fillStyle = `rgba(255, 255, 255, ${(0.72 * inten).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(0, -w * 0.28);
      ctx.lineTo(l * 0.50, 0);
      ctx.lineTo(0, w * 0.28);
      ctx.closePath();
      ctx.fill();

      // Small nozzle exit glint
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(1.0, w * 0.46), 0, HB.Math.TWO_PI);
      ctx.fill();

      ctx.restore();
    }

    /** Opposing bow/stern RCS rotational verniers + angled twin retro-braking jets */
    _drawShipVernierRCS(ctx, ship, ports) {
      if (!ports) return;
      const turnV = ship.turnVisual || 0;
      const absTurn = Math.abs(turnV);
      const isEnemy = ship.team === 'enemy';

      // Rotational torque couple:
      // Turning right (CW, +Y) -> Bow Port fires -Y, Stern Starboard fires +Y!
      // Turning left (CCW, -Y) -> Bow Starboard fires +Y, Stern Port fires -Y!
      if (absTurn > 0.08) {
        const dir = turnV > 0 ? 1 : -1;
        const inten = HB.Math.clamp(absTurn * 1.05, 0.14, 0.94);
        if (dir > 0) {
          this._drawOVAVernierJet(ctx, ports.bowX, -ports.bowY, -Math.PI * 0.52, ports.len, ports.halfW, inten, isEnemy);
          this._drawOVAVernierJet(ctx, ports.sternX, ports.sternY, Math.PI * 0.48, ports.len * 0.90, ports.halfW * 0.92, inten * 0.90, isEnemy);
        } else {
          this._drawOVAVernierJet(ctx, ports.bowX, ports.bowY, Math.PI * 0.52, ports.len, ports.halfW, inten, isEnemy);
          this._drawOVAVernierJet(ctx, ports.sternX, -ports.sternY, -Math.PI * 0.48, ports.len * 0.90, ports.halfW * 0.92, inten * 0.90, isEnemy);
        }
      }

      // Twin angled forward retro-braking verniers when reversing (S)
      const retroV = ship.retroVisual !== undefined ? ship.retroVisual : ship.thrustingReverse ? 1 : 0;
      if (retroV > 0.06) {
        const rLen = ports.retroLen || ports.len * 1.05;
        this._drawOVAVernierJet(ctx, ports.retroX, -ports.retroY, -0.34, rLen, ports.halfW * 1.04, retroV * 0.94, isEnemy);
        this._drawOVAVernierJet(ctx, ports.retroX, ports.retroY, 0.34, rLen, ports.halfW * 1.04, retroV * 0.94, isEnemy);
      }
    }

    /** Crisp Mach ring on boost ignition + sleek wingtip speed streaks */
    _drawBoostAndBankFX(ctx, ship, cfg) {
      if (!cfg) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // 1. Crisp translucent Mach-cone shock ring when Shift Boost first ignites
      if (ship.boostIgniteTimer > 0) {
        const prog = 1 - HB.Math.clamp(ship.boostIgniteTimer / 0.23, 0, 1);
        const rx = cfg.nozzleX - prog * cfg.ringR * 1.02;
        const ry = cfg.ringR * (0.52 + prog * 0.85);
        ctx.globalAlpha = (1 - prog) * 0.56;
        ctx.strokeStyle = '#fef3c7';
        ctx.lineWidth = Math.max(1.0, (1 - prog) * 2.2);
        ctx.beginPath();
        ctx.ellipse(rx, 0, Math.max(1.4, ry * 0.26), ry, 0, 0, HB.Math.TWO_PI);
        ctx.stroke();
      }

      // 2. Sleek wingtip plasma speed streaks while actively boosting
      if (ship.boosting && cfg.wingY) {
        const sl = cfg.streakLen * (0.86 + Math.random() * 0.24);
        const g = ctx.createLinearGradient(cfg.wingX, 0, cfg.wingX - sl, 0);
        g.addColorStop(0, 'rgba(255, 251, 235, 0.52)');
        g.addColorStop(0.42, cfg.color || '#ffd166');
        g.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.globalAlpha = 0.72;
        ctx.strokeStyle = g;
        ctx.lineWidth = Math.max(1.0, cfg.ringR * 0.09);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cfg.wingX, -cfg.wingY);
        ctx.lineTo(cfg.wingX - sl, -cfg.wingY * 1.05);
        ctx.moveTo(cfg.wingX, cfg.wingY);
        ctx.lineTo(cfg.wingX - sl, cfg.wingY * 1.05);
        ctx.stroke();
      }

      ctx.restore();
    }

    /** Subtle 1984 Macross OVA film horizontal anamorphic lens flare */
    _drawAnamorphicFlare(ctx, x, y, radius, color, alpha) {
      const a = HB.Math.clamp(alpha === undefined ? 0.85 : alpha, 0, 1);
      if (a <= 0.02 || radius <= 1) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = a;
      const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.32, color);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, HB.Math.TWO_PI);
      ctx.fill();

      const span = radius * 2.2;
      const lg = ctx.createLinearGradient(x - span, y, x + span, y);
      lg.addColorStop(0, 'rgba(255, 255, 255, 0)');
      lg.addColorStop(0.38, color);
      lg.addColorStop(0.5, '#ffffff');
      lg.addColorStop(0.62, color);
      lg.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = lg;
      const h = Math.max(1.4, radius * 0.1);
      ctx.fillRect(x - span, y - h * 0.5, span * 2, h);
      ctx.restore();
    }

    /** Faction-matched 1984 OVA hand-inked armor palette for turrets & station mounts */
    /** Visual radiator glow on hull stern ONLY when a "Run Hot" reactor is running hot or venting overheat */
    _drawThermalGlow(ctx, ship, radius, offsetX, spreadY) {
      if (!ship || ship.isOrbitalBase || ship.isFreighter) return;
      if (!ship.overheated && !ship.runningHot) return;
      const pulse = Math.sin((typeof performance !== 'undefined' ? performance.now() : 0) * 0.018);
      const intensity = ship.overheated
        ? 0.62 + 0.25 * pulse
        : 0.34 + 0.12 * pulse;
      const ox = offsetX || -14;
      const sy = spreadY || 6;
      const r = radius || 14;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(ox, 0, 1, ox, 0, r * (ship.overheated ? 1.35 : 1.0));
      g.addColorStop(0, ship.overheated ? `rgba(255, 110, 64, ${intensity.toFixed(3)})` : `rgba(253, 186, 116, ${intensity.toFixed(3)})`);
      g.addColorStop(0.55, ship.overheated ? `rgba(239, 68, 68, ${(intensity * 0.55).toFixed(3)})` : `rgba(249, 115, 22, ${(intensity * 0.4).toFixed(3)})`);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(ox, 0, r * 1.15, Math.max(r * 0.75, sy * 1.6), 0, 0, HB.Math.TWO_PI);
      ctx.fill();
      // Glowing port & starboard radiator slits
      ctx.fillStyle = ship.overheated ? 'rgba(255, 232, 194, 0.85)' : 'rgba(253, 186, 116, 0.62)';
      ctx.fillRect(ox - r * 0.28, -sy - 1.4, r * 0.56, 2.4);
      ctx.fillRect(ox - r * 0.28, sy - 1.0, r * 0.56, 2.4);
      ctx.restore();
    }

    _getOVATurretPalette(ship) {
      const fid = ship.factionId || (ship.team === 'union' ? 'union' : null);
      if (fid === 'union') {
        return {
          base: '#6b8e5a',
          shade: '#3e5936',
          trim: '#e5e2d5',
          barrel: '#b5bfa8',
          sleeve: '#56694c',
          ink: '#090e0a'
        };
      }
      if (ship.isOrbitalBase && !ship.isSiegeBastion) {
        return {
          base: '#d8d6ce',
          shade: '#9396a2',
          trim: '#e59a32',
          barrel: '#c6ccd8',
          sleeve: '#7d8394',
          ink: '#090c14'
        };
      }
      if (fid === 'concord') {
        return {
          base: '#8a1c33',
          shade: '#4c1020',
          trim: '#eab308',
          barrel: '#9aa4b2',
          sleeve: '#263452',
          ink: '#080a0f'
        };
      }
      if (fid === 'freehold') {
        return {
          base: '#d99b26',
          shade: '#8f4719',
          trim: '#ea580c',
          barrel: '#8b929e',
          sleeve: '#4a4f59',
          ink: '#0a0908'
        };
      }
      if (ship.team === 'enemy' && fid !== 'treaty') {
        return {
          base: '#8a1c33',
          shade: '#4c1020',
          trim: '#eab308',
          barrel: '#9aa4b2',
          sleeve: '#58606e',
          ink: '#080a0f'
        };
      }
      if (ship.isPlayer || ship.isSiegeBastion || fid === 'treaty') {
        return {
          base: '#e4eaf2',
          shade: '#9fb2c9',
          trim: '#2563eb',
          barrel: '#cbd8e8',
          sleeve: '#7289a6',
          ink: '#090e18'
        };
      }
      // Allied Wingman (Off-White & Squadron Teal)
      return {
        base: '#e4eceb',
        shade: '#9bb8b4',
        trim: '#0d9488',
        barrel: '#c7dce0',
        sleeve: '#6b8e8d',
        ink: '#090e18'
      };
    }

    /** Draw a faction-matched 1984 OVA hand-inked cel turret or fixed bow hardpoint */
    _drawOVATurret(ctx, sl, ship, isFlashing, isBaseStyle) {
      if (!sl || sl.sheared) return;
      const m = sl.mount;
      if (!m) return;
      const pal = this._getOVATurretPalette(ship);
      const grpColor = isBaseStyle
        ? pal.trim
        : sl.controlGroup === 'auto'
          ? '#f4b942'
          : sl.controlGroup === 'secondary_bank'
            ? '#38bdf8'
            : sl.controlGroup === 'steady'
              ? '#a78bfa'
              : sl.controlGroup === 'secondary'
                ? '#52e5b7'
                : '#4cc9f0';
      const heat = Math.max(sl.spoolLevel || 0, (sl.barrelHeat || 0) * 0.9);
      const rawRec = HB.Math.clamp(sl.barrelRecoil || 0, 0, 1);
      // Cubic snap-in / smooth spring-return barrel kick
      const recEase = rawRec * rawRec;
      const chargePct = sl.charge
        ? HB.Math.clamp(sl.charge.elapsed / Math.max(sl.charge.duration, 0.001), 0, 1)
        : 0;
      const isChargeGun = Boolean(
        sl.def &&
          (sl.def.chargeTime > 0 ||
            sl.def.fireMode === 'flash_lance' ||
            sl.def.id === 'railgun' ||
            sl.def.id === 'mass_driver')
      );
      const isMissilePod = Boolean(
        sl.def &&
          (sl.def.category === 'ordnance' ||
            sl.def.category === 'torpedo' ||
            sl.def.category === 'mlrs' ||
            sl.def.category === 'missile')
      );
      const isIonWep = Boolean(sl.def && sl.def.isIon);
      const isFieldWep = Boolean(
        sl.def &&
          (sl.def.fireMode === 'vortex' ||
            sl.def.fireMode === 'cone' ||
            sl.def.fireMode === 'cone_wave' ||
            sl.def.fireMode === 'decoy' ||
            sl.def.fireMode === 'tractor' ||
            sl.def.id === 'gravity_vortex' ||
            sl.def.id === 'repulsor_cone' ||
            sl.def.id === 'wild_weasel' ||
            sl.def.id === 'tractor_beam')
      );
      const isMineWep = Boolean(sl.def && (sl.def.fireMode === 'mine' || sl.def.id === 'drift_mine'));
      const isLanceWep = Boolean(
        sl.def && (sl.def.fireMode === 'flash_lance' || sl.def.id === 'particle_lance' || sl.def.id === 'heavy_lance')
      );
      const isMortarWep = Boolean(sl.def && sl.def.id === 'plasma_mortar');
      const isRotaryWep = Boolean(sl.def && (sl.def.fireMode === 'rotary' || sl.def.id === 'heavy_rotary'));
      const isBeamWep = Boolean(sl.def && (sl.def.fireMode === 'beam' || sl.def.id === 'channeled_laser'));
      const isShrapnelWep = Boolean(sl.def && (sl.def.id === 'shrapnel_cone' || (sl.def.pelletCount || 0) > 1));
      const isReady = Boolean(ship.isSlotReadyToFire && ship.isSlotReadyToFire(sl));
      const mStyle = m.mountStyle || '';

      ctx.save();
      ctx.translate(m.x, m.y);
      const cls = ship && ship.def && ship.def.shipClass;
      const isSecBankMount = mStyle === 'steady_turret' || sl.controlGroup === 'secondary_bank';
      const turretScale = isBaseStyle
        ? 2.2
        : cls === 'Cruiser'
          ? isSecBankMount
            ? 1.32
            : mStyle === 'tactical_bay'
              ? 2.25
              : m.subStyle === 'fore_broadside'
                ? 1.95
                : 2.65
          : cls === 'Destroyer'
            ? isSecBankMount
              ? 1.24
              : 2.55
            : cls === 'Frigate'
              ? isSecBankMount
                ? 0.98
                : 1.98
              : cls === 'Corvette'
                ? isSecBankMount
                  ? 0.92
                  : 1.56
                : cls === 'Bomber'
                  ? 1.08
                  : cls === 'Fighter'
                    ? 0.68
                    : 1.0;

      // Deck-reflected muzzle flash light cast onto surrounding capital hull armor when this turret fires
      if ((sl.muzzleGlowTimer || 0) > 0 && !isFlashing && cls && cls !== 'Fighter') {
        const gFrac = HB.Math.clamp((sl.muzzleGlowTimer || 0) / (m.size === 'large' ? 0.24 : 0.14), 0, 1);
        const gR = (m.size === 'large' ? 56 : 24) * turretScale;
        const gCol = sl.muzzleGlowColor || (sl.def && sl.def.color) || '#38bdf8';
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = gFrac * (m.size === 'large' ? 0.42 : 0.30);
        const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, gR);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.28, gCol);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, gR, 0, HB.Math.TWO_PI);
        ctx.fill();
        ctx.restore();
      }

      if (Math.abs(turretScale - 1.0) > 0.02) {
        ctx.scale(turretScale, turretScale);
      }
      const strokeNorm = cls === 'Cruiser' ? 1 / Math.pow(Math.max(1, turretScale), 0.38) : 1.0;

      // Stationary hull-bolted prow gimbal trough for spinal prow_heavy mounts (anchored to bow spine before slewing!)
      if (mStyle === 'prow_heavy') {
        ctx.save();
        if (!isBaseStyle) ctx.scale(1.12, 1.12);
        ctx.fillStyle = isFlashing ? '#ffffff' : pal.shade;
        ctx.strokeStyle = isFlashing ? '#ffffff' : pal.ink;
        ctx.lineWidth = 1.8 * strokeNorm;
        ctx.beginPath();
        ctx.moveTo(14, -9.5);
        ctx.lineTo(-14, -10.5);
        ctx.lineTo(-17, -6.5);
        ctx.lineTo(-17, 6.5);
        ctx.lineTo(-14, 10.5);
        ctx.lineTo(14, 9.5);
        ctx.lineTo(10, 6.0);
        ctx.lineTo(-11, 6.5);
        ctx.lineTo(-11, -6.5);
        ctx.lineTo(10, -6.0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        if (!isFlashing) {
          ctx.fillStyle = pal.trim;
          ctx.fillRect(-13.5, -8.8, 7.5, 2.2);
          ctx.fillRect(-13.5, 6.6, 7.5, 2.2);
        }
        ctx.restore();
      } else if (mStyle === 'tactical_bay') {
        // Stationary hull-bolted hexagonal deck well — stays rigidly aligned to hull while inner emitter aims!
        ctx.save();
        if (!isBaseStyle) ctx.scale(1.12, 1.12);
        ctx.fillStyle = isFlashing ? '#ffffff' : '#141d2e';
        ctx.strokeStyle = isFlashing ? '#ffffff' : pal.ink;
        ctx.lineWidth = 1.8 * strokeNorm;
        ctx.beginPath();
        ctx.moveTo(11.5, -5.2);
        ctx.lineTo(11.5, 5.2);
        ctx.lineTo(4.0, 11.2);
        ctx.lineTo(-8.2, 11.2);
        ctx.lineTo(-12.4, 5.4);
        ctx.lineTo(-12.4, -5.4);
        ctx.lineTo(-8.2, -11.2);
        ctx.lineTo(4.0, -11.2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        if (!isFlashing) {
          ctx.strokeStyle = ship.isPlayer ? grpColor : pal.trim;
          ctx.lineWidth = 1.25 * strokeNorm;
          ctx.beginPath();
          ctx.moveTo(-7.6, -9.8);
          ctx.lineTo(3.4, -9.8);
          ctx.moveTo(-7.6, 9.8);
          ctx.lineTo(3.4, 9.8);
          ctx.stroke();
        }
        ctx.restore();
      } else if (mStyle === 'broadside_heavy') {
        // Stationary armored broadside sponson deck barbette bolted to capital flank
        ctx.save();
        if (!isBaseStyle) ctx.scale(1.12, 1.12);
        ctx.fillStyle = isFlashing ? '#ffffff' : '#162033';
        ctx.strokeStyle = isFlashing ? '#ffffff' : pal.ink;
        ctx.lineWidth = 1.8 * strokeNorm;
        ctx.beginPath();
        ctx.arc(0, 0, 15.8, 0, HB.Math.TWO_PI);
        ctx.fill();
        ctx.stroke();
        if (ship.isPlayer && !isFlashing) {
          ctx.strokeStyle = isReady ? '#fde047' : 'rgba(250, 204, 21, 0.35)';
          ctx.lineWidth = 1.45 * strokeNorm;
          ctx.beginPath();
          ctx.arc(0, 0, 14.4, 0, HB.Math.TWO_PI);
          ctx.stroke();
        }
        ctx.restore();
      }

      ctx.rotate(sl.localAimAngle || 0);
      // +44% monumental scale for Large (L) capital turrets; +16% on M/S capital mounts
      if (!isBaseStyle && mStyle !== 'wing_pylon' && mStyle !== 'bomber_nose_gun' && mStyle !== 'bomber_strike_bay' && mStyle !== 'tail_turret') {
        const tScale = m.size === 'large' ? 1.44 : 1.16;
        ctx.scale(tScale, tScale);
      }

      if (mStyle === 'broadside_heavy') {
        // MASSIVE FRIGATE BROADSIDE KNOCKOUT CASEMATE (unmistakable LMB capital battery!)
        const bKick = recEase * 7.8;
        const barrelCol = isFlashing ? '#ffffff' : heat > 0.25 ? '#ffc478' : pal.barrel;

        if (isLanceWep) {
          // Twin angled focusing prism blades converging on a bright cyan tachyon aperture
          const pLen = 29.0;
          ctx.fillStyle = barrelCol;
          ctx.strokeStyle = isFlashing ? '#ffffff' : pal.ink;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(6 - bKick * 0.6, -7.8);
          ctx.lineTo(6 + pLen - bKick * 0.6, -3.2);
          ctx.lineTo(6 + pLen - bKick * 0.6, -1.6);
          ctx.lineTo(6 - bKick * 0.6, -4.0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(6 - bKick * 0.6, 7.8);
          ctx.lineTo(6 + pLen - bKick * 0.6, 3.2);
          ctx.lineTo(6 + pLen - bKick * 0.6, 1.6);
          ctx.lineTo(6 - bKick * 0.6, 4.0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          if (!isFlashing) {
            ctx.fillStyle = chargePct > 0.15 ? '#ffffff' : '#62e8ff';
            ctx.fillRect(8 - bKick * 0.6, -1.5, pLen - 2, 3.0);
          }
        } else if (isMissilePod) {
          // Twin heavy armored Siege Torpedo broadside launch tubes with crimson warhead tips
          const tLen = 19.5;
          ctx.fillStyle = barrelCol;
          ctx.strokeStyle = isFlashing ? '#ffffff' : pal.ink;
          ctx.lineWidth = 1.6;
          ctx.fillRect(5 - bKick * 0.45, -8.2, tLen, 16.4);
          ctx.strokeRect(5 - bKick * 0.45, -8.2, tLen, 16.4);
          if (!isFlashing) {
            ctx.fillStyle = pal.sleeve;
            ctx.fillRect(5 - bKick * 0.45, -8.2, 8.0, 16.4);
            ctx.strokeRect(5 - bKick * 0.45, -8.2, 8.0, 16.4);
            // Twin recessed launch bores with crimson warheads peeking when ready
            ctx.fillStyle = '#0c1322';
            ctx.fillRect(14 - bKick * 0.45, -6.2, 8.5, 4.6);
            ctx.fillRect(14 - bKick * 0.45, 1.6, 8.5, 4.6);
            if (isReady) {
              ctx.fillStyle = '#ff5733';
              ctx.fillRect(19 - bKick * 0.45, -5.4, 4.8, 3.0);
              ctx.fillRect(19 - bKick * 0.45, 2.4, 4.8, 3.0);
            }
          }
        } else if (isMortarWep) {
          // Chunky wide-bore flared emerald Plasma Mortar siege bell
          const mLen = 19.5;
          ctx.fillStyle = barrelCol;
          ctx.strokeStyle = isFlashing ? '#ffffff' : pal.ink;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(5 - bKick * 0.65, -5.4);
          ctx.lineTo(5 + mLen - bKick * 0.65, -7.8);
          ctx.lineTo(5 + mLen - bKick * 0.65, 7.8);
          ctx.lineTo(5 - bKick * 0.65, 5.4);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          if (!isFlashing) {
            ctx.fillStyle = '#1cc2b4';
            ctx.fillRect(5 + mLen - 3.6 - bKick * 0.65, -5.5, 3.4, 11.0);
            ctx.fillStyle = pal.sleeve;
            ctx.fillRect(10 - bKick * 0.65, -6.4, 3.2, 12.8);
          }
        } else {
          // Heavy Twin Broadside Railgun Accelerator Rails + Magnetic Ribs + Gold/White Channel
          const railLen = 29.5;
          ctx.fillStyle = barrelCol;
          ctx.strokeStyle = isFlashing ? '#ffffff' : pal.ink;
          ctx.lineWidth = 1.5;
          ctx.fillRect(5 - bKick, -6.6, railLen, 3.5);
          ctx.strokeRect(5 - bKick, -6.6, railLen, 3.5);
          ctx.fillRect(5 - bKick, 3.1, railLen, 3.5);
          ctx.strokeRect(5 - bKick, 3.1, railLen, 3.5);

          if (!isFlashing) {
            ctx.fillStyle = pal.sleeve;
            const ribXs = [10, 18.5, 26.5];
            for (let ri = 0; ri < ribXs.length; ri++) {
              const rx = ribXs[ri] - bKick;
              ctx.fillRect(rx, -7.2, 2.9, 14.4);
              ctx.strokeRect(rx, -7.2, 2.9, 14.4);
            }
          }

          if (!isFlashing && (chargePct > 0.02 || isReady)) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.fillStyle = chargePct > 0.02 ? '#ffd070' : '#f59e0b';
            ctx.globalAlpha = chargePct > 0.02 ? 0.58 + chargePct * 0.42 : 0.34;
            const gLen = chargePct > 0.02 ? (railLen + 1) * (0.25 + chargePct * 0.75) : railLen - 2;
            ctx.fillRect(6 - bKick, -2.2, gLen, 4.4);
            if (chargePct > 0.1) {
              ctx.fillStyle = '#ffffff';
              ctx.globalAlpha = 0.5 + chargePct * 0.5;
              ctx.fillRect(7 - bKick, -1.0, railLen * chargePct, 2.0);
            }
            ctx.restore();
          }
        }

        // Oversized slab-sided naval casemate armor housing (wider & heavier than any other turret!)
        ctx.fillStyle = isFlashing ? '#ffffff' : pal.base;
        ctx.strokeStyle = isFlashing ? '#ffffff' : pal.ink;
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.moveTo(12.5, -7.8);
        ctx.lineTo(14.5, -4.4);
        ctx.lineTo(14.5, 4.4);
        ctx.lineTo(12.5, 7.8);
        ctx.lineTo(-10.5, 11.4);
        ctx.lineTo(-14.5, 6.8);
        ctx.lineTo(-14.5, -6.8);
        ctx.lineTo(-10.5, -11.4);
        ctx.closePath();
        ctx.fill();

        if (!isFlashing) {
          ctx.fillStyle = pal.shade;
          ctx.beginPath();
          ctx.moveTo(14.5, 0);
          ctx.lineTo(14.5, 4.4);
          ctx.lineTo(12.5, 7.8);
          ctx.lineTo(-10.5, 11.4);
          ctx.lineTo(-14.5, 6.8);
          ctx.lineTo(-14.5, 0);
          ctx.closePath();
          ctx.fill();

          // Bold LMB gold ready-status flank bars + faction armor trim
          ctx.fillStyle = pal.trim;
          ctx.fillRect(-12.0, -7.2, 4.0, 14.4);
          ctx.fillStyle = chargePct > 0.25 ? '#ffffff' : isReady ? '#fde047' : '#475569';
          ctx.fillRect(-5.0, -3.4, 11.5, 6.8);
          ctx.strokeStyle = pal.ink;
          ctx.lineWidth = 1.1;
          ctx.strokeRect(-5.0, -3.4, 11.5, 6.8);
        }
        ctx.stroke();
      } else if (mStyle === 'prow_heavy') {
        // SPINAL PROW HEAVY CANNON / RAILGUN / LANCE / TORPEDO / MORTAR CRADLE
        const bKick = recEase * 6.8;
        const railLen = isMissilePod || isMortarWep ? 18.0 : 28.5;
        const barrelCol = isFlashing ? '#ffffff' : heat > 0.25 ? '#ffc478' : pal.barrel;

        if (isLanceWep) {
          // Twin angled cyan focusing prism blades for Particle Lance
          ctx.fillStyle = barrelCol;
          ctx.strokeStyle = isFlashing ? '#ffffff' : pal.ink;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(4 - bKick * 0.6, -6.8);
          ctx.lineTo(4 + railLen - bKick * 0.6, -2.5);
          ctx.lineTo(4 + railLen - bKick * 0.6, -1.2);
          ctx.lineTo(4 - bKick * 0.6, -3.5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(4 - bKick * 0.6, 6.8);
          ctx.lineTo(4 + railLen - bKick * 0.6, 2.5);
          ctx.lineTo(4 + railLen - bKick * 0.6, 1.2);
          ctx.lineTo(4 - bKick * 0.6, 3.5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          if (!isFlashing) {
            ctx.fillStyle = chargePct > 0.1 ? '#ffffff' : '#62e8ff';
            ctx.fillRect(6 - bKick * 0.6, -1.3, railLen - 2, 2.6);
          }
        } else if (isMortarWep) {
          // Flared wide-bore emerald Plasma Mortar prow bell
          ctx.fillStyle = barrelCol;
          ctx.strokeStyle = isFlashing ? '#ffffff' : pal.ink;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(3 - bKick * 0.6, -4.6);
          ctx.lineTo(3 + railLen - bKick * 0.6, -7.2);
          ctx.lineTo(3 + railLen - bKick * 0.6, 7.2);
          ctx.lineTo(3 - bKick * 0.6, 4.6);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          if (!isFlashing) {
            ctx.fillStyle = '#1cc2b4';
            ctx.fillRect(3 + railLen - 3.4 - bKick * 0.6, -5.0, 3.2, 10.0);
          }
        } else if (isMissilePod) {
          // Oversized recessed heavy Siege Torpedo prow launch tube
          ctx.fillStyle = barrelCol;
          ctx.strokeStyle = isFlashing ? '#ffffff' : pal.ink;
          ctx.lineWidth = 1.6;
          ctx.fillRect(3 - bKick * 0.55, -6.4, railLen, 12.8);
          ctx.strokeRect(3 - bKick * 0.55, -6.4, railLen, 12.8);
          if (!isFlashing) {
            ctx.fillStyle = pal.sleeve;
            ctx.fillRect(3 - bKick * 0.55, -6.4, 7.5, 12.8);
            ctx.strokeRect(3 - bKick * 0.55, -6.4, 7.5, 12.8);
            ctx.fillStyle = '#0c1322';
            ctx.fillRect(11.5 - bKick * 0.55, -4.2, 8.5, 8.4);
            if (isReady) {
              ctx.fillStyle = '#ff5733';
              ctx.fillRect(16.5 - bKick * 0.55, -3.0, 4.5, 6.0);
            }
          }
        } else {
          // Long twin parallel electromagnetic Railgun accelerator rails!
          ctx.fillStyle = barrelCol;
          ctx.strokeStyle = isFlashing ? '#ffffff' : pal.ink;
          ctx.lineWidth = 1.45;
          ctx.fillRect(4 - bKick, -5.6, railLen, 3.0);
          ctx.strokeRect(4 - bKick, -5.6, railLen, 3.0);
          ctx.fillRect(4 - bKick, 2.6, railLen, 3.0);
          ctx.strokeRect(4 - bKick, 2.6, railLen, 3.0);

          if (!isFlashing) {
            ctx.fillStyle = pal.sleeve;
            const ribXs = [9, 17, 24.5];
            for (let ri = 0; ri < ribXs.length; ri++) {
              const rx = ribXs[ri] - bKick;
              ctx.fillRect(rx, -6.1, 2.6, 12.2);
              ctx.strokeRect(rx, -6.1, 2.6, 12.2);
            }
          }

          if (!isFlashing && (chargePct > 0.02 || isReady)) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.fillStyle = chargePct > 0.02 ? '#ffd070' : '#f59e0b';
            ctx.globalAlpha = chargePct > 0.02 ? 0.55 + chargePct * 0.45 : 0.34;
            const gLen = chargePct > 0.02 ? (railLen + 2) * (0.25 + chargePct * 0.75) : railLen - 2;
            ctx.fillRect(5 - bKick, -2.0, gLen, 4.0);
            if (chargePct > 0.1) {
              ctx.fillStyle = '#ffffff';
              ctx.globalAlpha = 0.45 + chargePct * 0.55;
              ctx.fillRect(6 - bKick, -0.9, railLen * chargePct, 1.8);
            }
            ctx.restore();
          } else if (heat > 0.14 && !isFlashing) {
            ctx.fillStyle = `rgba(255, 152, 54, ${(heat * 0.72).toFixed(3)})`;
            ctx.fillRect(6 - bKick, -2.2, railLen - 3, 4.4);
          }
        }

        // Sleek armored trapezoidal prow breech housing
        ctx.fillStyle = isFlashing ? '#ffffff' : pal.base;
        ctx.strokeStyle = isFlashing ? '#ffffff' : pal.ink;
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.moveTo(9.5, -5.2);
        ctx.lineTo(12.5, -3.2);
        ctx.lineTo(12.5, 3.2);
        ctx.lineTo(9.5, 5.2);
        ctx.lineTo(-10.5, 7.6);
        ctx.lineTo(-14.0, 4.4);
        ctx.lineTo(-14.0, -4.4);
        ctx.lineTo(-10.5, -7.6);
        ctx.closePath();
        ctx.fill();

        if (!isFlashing) {
          ctx.fillStyle = pal.shade;
          ctx.beginPath();
          ctx.moveTo(12.5, 0);
          ctx.lineTo(12.5, 3.2);
          ctx.lineTo(9.5, 5.2);
          ctx.lineTo(-10.5, 7.6);
          ctx.lineTo(-14.0, 4.4);
          ctx.lineTo(-14.0, 0);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = pal.trim;
          ctx.fillRect(-11.5, -4.8, 3.8, 9.6);
          ctx.fillStyle = chargePct > 0.25 ? '#ffffff' : isReady ? '#fde047' : (sl.def ? sl.def.color : '#4cc9f0');
          ctx.fillRect(-4.5, -2.3, 10.0, 4.6);
          ctx.strokeStyle = pal.ink;
          ctx.lineWidth = 1.0;
          ctx.strokeRect(-4.5, -2.3, 10.0, 4.6);
        }
        ctx.stroke();

        if (ship.isPlayer && !isFlashing) {
          ctx.strokeStyle = isReady ? '#fde047' : grpColor;
          ctx.lineWidth = 1.7;
          ctx.beginPath();
          ctx.moveTo(-13.2, -4.2);
          ctx.lineTo(-13.2, 4.2);
          ctx.stroke();
        }
      } else if (mStyle === 'tactical_bay') {
        // DORSAL SPINE TACTICAL BAY INNER ASSEMBLY (rotates cleanly inside the hull-fixed hex bay!)
        const bKick = recEase * 2.8;
        const coreCol = isFlashing ? '#ffffff' : (sl.def && sl.def.color) || '#52e5b7';
        if (isIonWep) {
          // Forked twin-prong Ion / Tesla arc projector with crackling violet emitter
          ctx.strokeStyle = isFlashing ? '#ffffff' : pal.ink;
          ctx.fillStyle = isFlashing ? '#ffffff' : pal.barrel;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(2 - bKick * 0.5, -6.8);
          ctx.lineTo(14.5 - bKick * 0.5, -5.6);
          ctx.lineTo(16.8 - bKick * 0.5, -2.8);
          ctx.lineTo(12.2 - bKick * 0.5, -3.0);
          ctx.lineTo(2 - bKick * 0.5, -4.2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(2 - bKick * 0.5, 6.8);
          ctx.lineTo(14.5 - bKick * 0.5, 5.6);
          ctx.lineTo(16.8 - bKick * 0.5, 2.8);
          ctx.lineTo(12.2 - bKick * 0.5, 3.0);
          ctx.lineTo(2 - bKick * 0.5, 4.2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#a78bfa';
          ctx.beginPath();
          ctx.arc(3.0, 0, 4.5, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.strokeStyle = pal.ink;
          ctx.lineWidth = 1.0;
          ctx.stroke();
        } else if (isMissilePod) {
          // Recessed 2x4 VLS tactical missile deck launcher block
          ctx.fillStyle = isFlashing ? '#ffffff' : pal.base;
          ctx.strokeStyle = isFlashing ? '#ffffff' : pal.ink;
          ctx.lineWidth = 1.4;
          ctx.fillRect(-6.8 - bKick * 0.3, -7.8, 13.6, 15.6);
          ctx.strokeRect(-6.8 - bKick * 0.3, -7.8, 13.6, 15.6);
          ctx.fillStyle = coreCol;
          ctx.lineWidth = 0.85;
          for (let row = 0; row < 3; row++) {
            const cy = -6.0 + row * 4.4;
            ctx.fillRect(-4.6 - bKick * 0.3, cy, 3.6, 3.2);
            ctx.strokeRect(-4.6 - bKick * 0.3, cy, 3.6, 3.2);
            ctx.fillRect(1.2 - bKick * 0.3, cy, 3.6, 3.2);
            ctx.strokeRect(1.2 - bKick * 0.3, cy, 3.6, 3.2);
          }
        } else if (isFieldWep) {
          // Concentric Grav / Repulsor wave projector dish
          ctx.strokeStyle = coreCol;
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.arc(2.0, 0, 6.8, -1.2, 1.2);
          ctx.stroke();
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.arc(4.2, 0, 4.4, -1.0, 1.0);
          ctx.stroke();
          ctx.fillStyle = coreCol;
          ctx.beginPath();
          ctx.arc(0, 0, 3.5, 0, HB.Math.TWO_PI);
          ctx.fill();
        } else if (isMineWep) {
          ctx.fillStyle = '#0c1322';
          ctx.fillRect(-6.5, -4.6, 12.0, 9.2);
          ctx.fillStyle = coreCol;
          ctx.beginPath();
          ctx.arc(-1, 0, 3.4, 0, HB.Math.TWO_PI);
          ctx.fill();
        } else {
          ctx.fillStyle = isFlashing ? '#ffffff' : pal.barrel;
          ctx.strokeStyle = isFlashing ? '#ffffff' : pal.ink;
          ctx.lineWidth = 1.2;
          ctx.fillRect(4 - bKick, -4.2, 10.5, 2.8);
          ctx.strokeRect(4 - bKick, -4.2, 10.5, 2.8);
          ctx.fillRect(4 - bKick, 1.4, 10.5, 2.8);
          ctx.strokeRect(4 - bKick, 1.4, 10.5, 2.8);
          ctx.fillStyle = coreCol;
          ctx.fillRect(-3.5, -3.0, 6.5, 6.0);
        }
      } else if (mStyle === 'steady_turret') {
        // STEADY AUTO-TURRET (Corvette flank wings + Frigate dorsal_fore) — dark ring + violet tracking bezel + weapon-specific barrels!
        const medScale = m.size === 'medium' ? 1.18 : 1.0;
        const ringR = 11.4 * medScale;
        const bKick = recEase * 3.8;
        const bLen = (isChargeGun ? 17.5 : 16.0) * medScale;

        ctx.fillStyle = isFlashing ? '#ffffff' : '#182235';
        ctx.strokeStyle = isFlashing ? '#ffffff' : pal.ink;
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.arc(0, 0, ringR, 0, HB.Math.TWO_PI);
        ctx.fill();
        ctx.stroke();

        if (ship.isPlayer && !isFlashing) {
          ctx.strokeStyle = grpColor;
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.arc(0, 0, ringR - 1.4, 0, HB.Math.TWO_PI);
          ctx.stroke();
        }

        ctx.fillStyle = isFlashing ? '#ffffff' : heat > 0.25 ? '#ffc478' : pal.barrel;
        ctx.strokeStyle = isFlashing ? '#ffffff' : pal.ink;
        ctx.lineWidth = 1.35;
        if (isRotaryWep) {
          // 3-barrel Gatling rotary cluster with perforated muzzle clamp
          const ys = [-4.4, 0, 4.4];
          for (let ri = 0; ri < 3; ri++) {
            ctx.fillRect(4 - bKick * 0.7, ys[ri] - 1.1, bLen, 2.2);
            ctx.strokeRect(4 - bKick * 0.7, ys[ri] - 1.1, bLen, 2.2);
          }
          if (!isFlashing) {
            ctx.fillStyle = '#27364f';
            ctx.fillRect(4 + bLen * 0.55 - bKick * 0.7, -5.6, 3.0, 11.2);
            ctx.strokeRect(4 + bLen * 0.55 - bKick * 0.7, -5.6, 3.0, 11.2);
          }
        } else if (isBeamWep) {
          // Slotted thermal Cutting Beam focusing emitter shroud
          ctx.fillRect(4, -4.4, bLen * 0.92, 8.8);
          ctx.strokeRect(4, -4.4, bLen * 0.92, 8.8);
          if (!isFlashing) {
            ctx.fillStyle = sl.beamActive ? '#fff3c4' : '#ffae42';
            ctx.fillRect(6, -1.7, bLen * 0.85, 3.4);
          }
        } else {
          // Twin parallel Plasma Battery barrels + glowing cyan tips
          const by = 4.8 * medScale;
          const bh = 3.0 * medScale;
          ctx.fillRect(4 - bKick, -by, bLen, bh);
          ctx.strokeRect(4 - bKick, -by, bLen, bh);
          ctx.fillRect(4 - bKick, by - bh, bLen, bh);
          ctx.strokeRect(4 - bKick, by - bh, bLen, bh);
          if (!isFlashing) {
            ctx.fillStyle = '#27364f';
            ctx.fillRect(4.5, -by - 0.4, 5.6 * medScale, bh + 0.8);
            ctx.strokeRect(4.5, -by - 0.4, 5.6 * medScale, bh + 0.8);
            ctx.fillRect(4.5, by - bh - 0.4, 5.6 * medScale, bh + 0.8);
            ctx.strokeRect(4.5, by - bh - 0.4, 5.6 * medScale, bh + 0.8);
            ctx.fillStyle = (sl.def && sl.def.color) || '#38bdf8';
            ctx.fillRect(4 + bLen - 2.6 - bKick, -by + 0.5, 2.2, bh - 1.0);
            ctx.fillRect(4 + bLen - 2.6 - bKick, by - bh + 0.5, 2.2, bh - 1.0);
          }
        }

        if (heat > 0.18 && !isFlashing) {
          ctx.fillStyle = `rgba(255, 152, 54, ${(heat * 0.65).toFixed(3)})`;
          ctx.fillRect(7 - bKick, -4.5 * medScale, bLen - 3, 9.0 * medScale);
        }

        // Faceted octagonal cupola
        const cs = medScale;
        ctx.fillStyle = isFlashing ? '#ffffff' : pal.base;
        ctx.strokeStyle = isFlashing ? '#ffffff' : pal.ink;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(8.0 * cs, -5.2 * cs);
        ctx.lineTo(9.4 * cs, 0);
        ctx.lineTo(8.0 * cs, 5.2 * cs);
        ctx.lineTo(-5.8 * cs, 7.6 * cs);
        ctx.lineTo(-8.8 * cs, 4.2 * cs);
        ctx.lineTo(-8.8 * cs, -4.2 * cs);
        ctx.lineTo(-5.8 * cs, -7.6 * cs);
        ctx.closePath();
        ctx.fill();

        if (!isFlashing) {
          ctx.fillStyle = pal.shade;
          ctx.beginPath();
          ctx.moveTo(9.4 * cs, 0);
          ctx.lineTo(8.0 * cs, 5.2 * cs);
          ctx.lineTo(-5.8 * cs, 7.6 * cs);
          ctx.lineTo(-8.8 * cs, 4.2 * cs);
          ctx.lineTo(-8.8 * cs, 0);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(-7.2 * cs, -5.6 * cs, 3.2 * cs, 11.2 * cs);
        }
        ctx.stroke();

        ctx.fillStyle = (sl.def && sl.def.color) || '#38bdf8';
        ctx.strokeStyle = pal.ink;
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.arc(1.2 * cs, 0, 3.1 * cs, 0, HB.Math.TWO_PI);
        ctx.fill();
        ctx.stroke();
      } else if (mStyle === 'pd_turret' || mStyle === 'tail_turret') {
        // Compact low-contrast Point-Defense cupola (recedes visually behind Heavy/Steady mounts!)
        const isTail = mStyle === 'tail_turret';
        const rad = isTail ? 6.2 : 5.6;
        const bKick = recEase * 2.4;
        const bLen = isShrapnelWep ? 9.2 : 10.4;

        ctx.fillStyle = isFlashing ? '#ffffff' : heat > 0.35 ? '#f5b870' : '#64748b';
        ctx.strokeStyle = isFlashing ? '#ffffff' : pal.ink;
        ctx.lineWidth = 1.2;
        if (isShrapnelWep) {
          // Distinctive flared wide-bore Shrapnel Cone scatter funnel
          ctx.beginPath();
          ctx.moveTo(2 - bKick, -2.0);
          ctx.lineTo(2 + bLen - bKick, -4.2);
          ctx.lineTo(2 + bLen - bKick, 4.2);
          ctx.lineTo(2 - bKick, 2.0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else {
          // Slender twin PD autocannon needles
          ctx.fillRect(2 - bKick, -2.1, bLen, 1.5);
          ctx.strokeRect(2 - bKick, -2.1, bLen, 1.5);
          ctx.fillRect(2 - bKick, 0.6, bLen, 1.5);
          ctx.strokeRect(2 - bKick, 0.6, bLen, 1.5);
        }

        // Low-contrast slate cupola (teardrop on Bomber tail_turret, compact dome on Warship PD)
        ctx.fillStyle = isFlashing ? '#ffffff' : '#334155';
        ctx.strokeStyle = isFlashing ? '#ffffff' : pal.ink;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        if (isTail) {
          ctx.moveTo(rad + 1.5, 0);
          ctx.quadraticCurveTo(rad * 0.4, rad, -rad * 1.1, rad * 0.72);
          ctx.lineTo(-rad * 1.1, -rad * 0.72);
          ctx.quadraticCurveTo(rad * 0.4, -rad, rad + 1.5, 0);
        } else {
          ctx.arc(0, 0, rad, 0, HB.Math.TWO_PI);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        if (!isFlashing) {
          ctx.fillStyle = isShrapnelWep ? '#fbbf24' : '#94a3b8';
          ctx.beginPath();
          ctx.arc(0.8, 0, 1.8, 0, HB.Math.TWO_PI);
          ctx.fill();
        }
      } else if (mStyle === 'bomber_strike_bay') {
        // Harrier Bomber heavy centerline recessed ordnance bay (torpedo / mortar / lance)
        const bKick = recEase * 3.2;
        ctx.fillStyle = isFlashing ? '#ffffff' : pal.shade;
        ctx.strokeStyle = isFlashing ? '#ffffff' : pal.ink;
        ctx.lineWidth = 1.6;
        ctx.fillRect(-10, -5.8, 17, 11.6);
        ctx.strokeRect(-10, -5.8, 17, 11.6);
        if (!isFlashing) {
          ctx.fillStyle = '#0c1322';
          ctx.fillRect(-6, -3.8, 12, 7.6);
          if (isMissilePod && isReady) {
            // Visible armored torpedo nose peeking from bay clamshell
            ctx.fillStyle = '#dce4ef';
            ctx.fillRect(-3 - bKick * 0.4, -2.5, 11.5, 5.0);
            ctx.fillStyle = '#ff5733';
            ctx.fillRect(6 - bKick * 0.4, -2.5, 4.2, 5.0);
          } else {
            ctx.fillStyle = (sl.def && sl.def.color) || '#ff7a33';
            ctx.fillRect(0 - bKick * 0.6, -2.2, 9.5, 4.4);
          }
        }
      } else if (mStyle === 'bomber_nose_gun') {
        // Harrier Bomber asymmetric port-side nose gun blister
        const bKick = recEase * 2.6;
        ctx.fillStyle = isFlashing ? '#ffffff' : pal.barrel;
        ctx.strokeStyle = isFlashing ? '#ffffff' : pal.ink;
        ctx.lineWidth = 1.25;
        ctx.fillRect(0 - bKick, -1.8, 11.5, 3.6);
        ctx.strokeRect(0 - bKick, -1.8, 11.5, 3.6);
        ctx.fillStyle = isFlashing ? '#ffffff' : pal.base;
        ctx.fillRect(-5.5, -3.0, 6.8, 6.0);
        ctx.strokeRect(-5.5, -3.0, 6.8, 6.0);
        if (!isFlashing) {
          ctx.fillStyle = (sl.def && sl.def.color) || '#4cc9f0';
          ctx.fillRect(8.5 - bKick, -1.1, 2.4, 2.2);
        }
      } else if (mStyle === 'wing_pylon') {
        // Kestrel Fighter compact weapon-typed underwing hardpoint pylon (Port = LMB, Stbd = RMB)
        const bKick = recEase * 1.9;
        ctx.fillStyle = isFlashing ? '#ffffff' : pal.barrel;
        ctx.strokeStyle = isFlashing ? '#ffffff' : pal.ink;
        ctx.lineWidth = 0.9;
        if (isMissilePod) {
          // Compact rocket / swarm pod box
          ctx.fillRect(-4.0 - bKick * 0.4, -2.3, 9.2, 4.6);
          ctx.strokeRect(-4.0 - bKick * 0.4, -2.3, 9.2, 4.6);
          if (!isFlashing) {
            ctx.fillStyle = (sl.def && sl.def.color) || '#ff8a4c';
            ctx.fillRect(2.8 - bKick * 0.4, -1.45, 2.0, 2.9);
          }
        } else {
          // Compact blaster / autocannon barrel pod
          ctx.fillRect(-2.6 - bKick, -1.35, 9.6, 2.7);
          ctx.strokeRect(-2.6 - bKick, -1.35, 9.6, 2.7);
          if (!isFlashing) {
            ctx.fillStyle = (sl.def && sl.def.color) || '#4cc9f0';
            ctx.fillRect(4.8 - bKick, -0.8, 2.0, 1.6);
          }
        }
      } else if (m.kind === 'hardpoint') {
        // Fixed Medium Bow Cannon Housing — hand-inked 2-tone cel plating + recoiling twin heavy barrels
        const bKick = recEase * 4.2;
        const bLen = isChargeGun ? 15.0 : isMissilePod ? 10.0 : 12.2;
        ctx.fillStyle = isFlashing ? '#ffffff' : pal.shade;
        ctx.strokeStyle = isFlashing ? '#ffffff' : pal.ink;
        ctx.lineWidth = 1.9;
        ctx.fillRect(-7.5, -6.2, 15.0, 12.4);
        ctx.strokeRect(-7.5, -6.2, 15.0, 12.4);

        // Sunlit top cel bevel
        if (!isFlashing) {
          ctx.fillStyle = pal.base;
          ctx.fillRect(-6.5, -5.2, 13.0, 5.4);
          ctx.fillStyle = pal.trim;
          ctx.fillRect(-6.5, -5.2, 3.4, 10.4);
        }

        // Inked recoiling twin barrels (or armored missile pod cells)
        const barrelCol = isFlashing ? '#ffffff' : heat > 0.25 ? '#ffc478' : pal.barrel;
        ctx.fillStyle = barrelCol;
        ctx.strokeStyle = isFlashing ? '#ffffff' : pal.ink;
        ctx.lineWidth = 1.3;
        if (isMissilePod) {
          ctx.fillRect(4 - bKick * 0.5, -5.0, bLen, 10.0);
          ctx.strokeRect(4 - bKick * 0.5, -5.0, bLen, 10.0);
          ctx.fillStyle = sl.def.color;
          ctx.fillRect(6 - bKick * 0.5, -3.5, 4.5, 2.5);
          ctx.fillRect(6 - bKick * 0.5, 1.0, 4.5, 2.5);
        } else {
          ctx.fillRect(5 - bKick, -4.1, bLen, 2.9);
          ctx.strokeRect(5 - bKick, -4.1, bLen, 2.9);
          ctx.fillRect(5 - bKick, 1.2, bLen, 2.9);
          ctx.strokeRect(5 - bKick, 1.2, bLen, 2.9);
        }

        // Live glowing accelerator channel along barrels while charging
        if (chargePct > 0.02 && !isFlashing) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = sl.def.color || '#62e8ff';
          ctx.globalAlpha = 0.45 + chargePct * 0.55;
          ctx.fillRect(4, -1.6, (bLen + 2) * (0.25 + chargePct * 0.75), 3.2);
          ctx.fillStyle = '#ffffff';
          ctx.globalAlpha = 0.35 + chargePct * 0.65;
          ctx.fillRect(5, -0.8, (bLen + 1) * chargePct, 1.6);
          ctx.restore();
        } else if (heat > 0.14 && !isFlashing) {
          ctx.fillStyle = `rgba(255, 152, 54, ${(heat * 0.68).toFixed(3)})`;
          ctx.fillRect(6.5 - bKick, -4.0, bLen - 2, 8.0);
        }

        // Bright weapon core emitter lens + crisp group pip
        ctx.fillStyle = sl.def.color;
        ctx.fillRect(0.6, -2.0, 5.2, 4.0);
        ctx.strokeStyle = grpColor;
        ctx.lineWidth = 1.2;
        ctx.strokeRect(-7.5, -6.2, 15.0, 12.4);
      } else if (m.size === 'medium' && sl.def && sl.def.fixedPodLaunch) {
        // Fixed Armored 8-Cell Broadside / Bay MLRS Launcher Pod (locked to mount arcCenter, never slews)
        const bKick = recEase * 2.2;
        ctx.fillStyle = isFlashing ? '#ffffff' : pal.shade;
        ctx.strokeStyle = isFlashing ? '#ffffff' : pal.ink;
        ctx.lineWidth = 2.0;
        ctx.fillRect(-10.5 - bKick * 0.4, -12.5, 22.0, 25.0);
        ctx.strokeRect(-10.5 - bKick * 0.4, -12.5, 22.0, 25.0);

        if (!isFlashing) {
          ctx.fillStyle = pal.base;
          ctx.fillRect(-9.2 - bKick * 0.4, -11.2, 11.5, 22.4);
          ctx.fillStyle = pal.trim;
          ctx.fillRect(-9.2 - bKick * 0.4, -11.2, 3.6, 22.4);
        }

        // 2x4 glowing launch cells facing straight along mount arcCenter
        const cellCol = isFlashing ? '#ffffff' : sl.def.color || '#ff7a33';
        ctx.fillStyle = cellCol;
        ctx.strokeStyle = isFlashing ? '#ffffff' : pal.ink;
        ctx.lineWidth = 1.0;
        for (let row = 0; row < 4; row++) {
          const cy = -9.6 + row * 5.2;
          ctx.fillRect(3.2 - bKick * 0.4, cy, 3.2, 3.4);
          ctx.strokeRect(3.2 - bKick * 0.4, cy, 3.2, 3.4);
          ctx.fillRect(7.4 - bKick * 0.4, cy, 3.2, 3.4);
          ctx.strokeRect(7.4 - bKick * 0.4, cy, 3.2, 3.4);
        }

        ctx.strokeStyle = grpColor;
        ctx.lineWidth = 1.25;
        ctx.strokeRect(-10.5 - bKick * 0.4, -12.5, 22.0, 25.0);
      } else if (m.size === 'medium') {
        // Heavy Rotating Twin-Barrel Medium Turret Barbette (Frigate / Bastion / Outpost)
        const barbR = isBaseStyle ? 12.5 : 14.8;
        const bKick = recEase * (isBaseStyle ? 4.4 : 5.6);
        ctx.fillStyle = isFlashing ? '#ffffff' : pal.shade;
        ctx.strokeStyle = isFlashing ? '#ffffff' : pal.ink;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(0, 0, barbR, 0, HB.Math.TWO_PI);
        ctx.fill();
        ctx.stroke();

        // Twin heavy inked barrels sliding inside stationary recoil sleeves
        const bLen = (isBaseStyle ? 17.5 : 21.5) * (isChargeGun ? 1.22 : isMissilePod ? 0.78 : 1.0);
        const bY = isBaseStyle ? 5.2 : 6.3;
        const bH = isBaseStyle ? 3.2 : 3.8;
        ctx.fillStyle = isFlashing ? '#ffffff' : heat > 0.25 ? '#ffc478' : pal.barrel;
        ctx.strokeStyle = isFlashing ? '#ffffff' : pal.ink;
        ctx.lineWidth = 1.4;
        if (isMissilePod) {
          ctx.fillRect(6 - bKick * 0.45, -bY - 0.8, bLen, bY * 2 + 1.6);
          ctx.strokeRect(6 - bKick * 0.45, -bY - 0.8, bLen, bY * 2 + 1.6);
          ctx.fillStyle = sl.def.color;
          ctx.fillRect(9 - bKick * 0.45, -bY + 0.8, 6.2, 3.0);
          ctx.fillRect(9 - bKick * 0.45, bY - 3.8, 6.2, 3.0);
        } else {
          ctx.fillRect(7 - bKick, -bY, bLen, bH);
          ctx.strokeRect(7 - bKick, -bY, bLen, bH);
          ctx.fillRect(7 - bKick, bY - bH, bLen, bH);
          ctx.strokeRect(7 - bKick, bY - bH, bLen, bH);

          if (!isFlashing) {
            ctx.fillStyle = pal.sleeve;
            ctx.fillRect(7.5, -bY - 0.5, 6.8, bH + 1.0);
            ctx.strokeRect(7.5, -bY - 0.5, 6.8, bH + 1.0);
            ctx.fillRect(7.5, bY - bH - 0.5, 6.8, bH + 1.0);
            ctx.strokeRect(7.5, bY - bH - 0.5, 6.8, bH + 1.0);
          }
        }

        // Live glowing accelerator channel + 1984 OVA optical charge star at barrel tip while charging
        if (chargePct > 0.02 && !isFlashing) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const cCol = sl.def.color || '#62e8ff';
          ctx.fillStyle = cCol;
          ctx.globalAlpha = 0.5 + chargePct * 0.5;
          ctx.fillRect(8, -2.5, (bLen + 1) * (0.22 + chargePct * 0.78), 5.0);
          ctx.fillStyle = '#ffffff';
          ctx.globalAlpha = 0.4 + chargePct * 0.6;
          ctx.fillRect(9, -1.1, bLen * chargePct, 2.2);
          if (chargePct > 0.18) {
            const tipX = 9 + bLen - bKick;
            const sLen = (5.5 + chargePct * 14.5);
            const sW = 1.1 + chargePct * 1.9;
            ctx.globalAlpha = 0.45 + chargePct * 0.55;
            this._drawOVAOpticalGlint(ctx, tipX, 0, sLen, sW, cCol, '#ffffff', chargePct * 0.7);
          }
          ctx.restore();
        } else if (heat > 0.14 && !isFlashing) {
          ctx.fillStyle = `rgba(255, 132, 46, ${(heat * 0.74).toFixed(3)})`;
          ctx.fillRect(10 - bKick, -bY - 0.4, bLen - 3, bY * 2 + 0.8);
        }

        // Armored cel-shaded turret housing octagon
        const s = isBaseStyle ? 0.9 : 1.0;
        ctx.fillStyle = isFlashing ? '#ffffff' : pal.base;
        ctx.strokeStyle = isFlashing ? '#ffffff' : pal.ink;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(11 * s, -7 * s);
        ctx.lineTo(13 * s, 0);
        ctx.lineTo(11 * s, 7 * s);
        ctx.lineTo(-9 * s, 10.5 * s);
        ctx.lineTo(-12.5 * s, 5.5 * s);
        ctx.lineTo(-12.5 * s, -5.5 * s);
        ctx.lineTo(-9 * s, -10.5 * s);
        ctx.closePath();
        ctx.fill();

        // Lower cel shadow facet + faction stripe
        if (!isFlashing) {
          ctx.fillStyle = pal.shade;
          ctx.beginPath();
          ctx.moveTo(13 * s, 0);
          ctx.lineTo(11 * s, 7 * s);
          ctx.lineTo(-9 * s, 10.5 * s);
          ctx.lineTo(-12.5 * s, 5.5 * s);
          ctx.lineTo(-12.5 * s, 0);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = pal.trim;
          ctx.fillRect(-10 * s, -5.8 * s, 3.6 * s, 11.6 * s);
        }
        ctx.stroke();

        // Subtle player weapon-group indicator arc on rear turret collar
        if (!isBaseStyle && ship.isPlayer && !isFlashing) {
          ctx.strokeStyle = grpColor;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(0, 0, barbR - 0.5, Math.PI * 0.62, Math.PI * 1.38);
          ctx.stroke();
        }

        // Bright weapon energy/ordnance core lens (pulses incandescent during charge)
        ctx.fillStyle = chargePct > 0.35 ? '#ffffff' : sl.def.color;
        ctx.strokeStyle = pal.ink;
        ctx.lineWidth = 1.1;
        ctx.fillRect(-3.4 * s, -3.4 * s, 9.0 * s, 6.8 * s);
        ctx.strokeRect(-3.4 * s, -3.4 * s, 9.0 * s, 6.8 * s);
      } else {
        // Compact Rotating Small PD Turret (Corvette / Frigate / Base)
        const rad = isBaseStyle ? 6.2 : 6.8;
        const bKick = recEase * 3.0;
        const bLen = isChargeGun ? 13.5 : 11.5;

        // Inked recoiling tracking barrel
        ctx.fillStyle = isFlashing ? '#ffffff' : heat > 0.3 ? '#ffc478' : pal.barrel;
        ctx.strokeStyle = isFlashing ? '#ffffff' : pal.ink;
        ctx.lineWidth = 1.25;
        ctx.fillRect(2 - bKick, -2.1, bLen, 4.2);
        ctx.strokeRect(2 - bKick, -2.1, bLen, 4.2);
        if (chargePct > 0.02 && !isFlashing) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = sl.def.color || '#62e8ff';
          ctx.globalAlpha = 0.5 + chargePct * 0.5;
          ctx.fillRect(3, -1.4, bLen * chargePct, 2.8);
          ctx.restore();
        } else if (heat > 0.18 && !isFlashing) {
          ctx.fillStyle = `rgba(255, 152, 54, ${(heat * 0.65).toFixed(3)})`;
          ctx.fillRect(5.5 - bKick, -2.0, bLen - 3.5, 4.0);
        }

        // Hand-inked 2-tone cel cupola
        ctx.fillStyle = isFlashing ? '#ffffff' : pal.base;
        ctx.strokeStyle = isFlashing ? '#ffffff' : pal.ink;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, HB.Math.TWO_PI);
        ctx.fill();

        if (!isFlashing) {
          ctx.fillStyle = pal.shade;
          ctx.beginPath();
          ctx.arc(0, 0, rad - 0.5, 0.15, Math.PI - 0.15);
          ctx.closePath();
          ctx.fill();
        }
        ctx.stroke();

        // Group accent ring for player ships so LMB/RMB/AUTO stays instantly legible
        if (!isBaseStyle && ship.isPlayer && !isFlashing) {
          ctx.strokeStyle = grpColor;
          ctx.lineWidth = 1.35;
          ctx.beginPath();
          ctx.arc(0, 0, rad - 1.1, Math.PI * 0.55, Math.PI * 1.45);
          ctx.stroke();
        }

        ctx.fillStyle = sl.def.color;
        ctx.beginPath();
        ctx.arc(0, 0, 2.3, 0, HB.Math.TWO_PI);
        ctx.fill();
      }

      // Disabled (knocked offline or Ion-fried) mount visual: charred scorch + vivid multi-arc electric crackle + spark glint + recovery ring
      const isIonFried = !sl.offline && (sl.ionFriedTimer || 0) > 0.05;
      if (sl.offline || isIonFried) {
        const offR = m.size === 'large' ? 23.5 : m.size === 'medium' ? 15.5 : 9.5;
        const isRepairing = (ship.repairActiveTimer || 0) > 0;
        const nowMs = performance.now();
        const seedStep = Math.floor(nowMs / 68) + (sl.index || 0) * 17;
        const hash = (n) => {
          const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
          return v - Math.floor(v);
        };

        // Dark charred scorch wash + subtle hot ember flicker on knocked-offline mounts
        ctx.fillStyle = isIonFried ? 'rgba(34, 14, 62, 0.56)' : 'rgba(7, 10, 16, 0.70)';
        ctx.beginPath();
        ctx.arc(0, 0, offR, 0, HB.Math.TWO_PI);
        ctx.fill();

        if (sl.offline) {
          const emberPulse = 0.45 + 0.55 * Math.sin(nowMs * 0.012 + (sl.index || 0) * 1.9);
          ctx.fillStyle = `rgba(255, 104, 42, ${(0.22 + emberPulse * 0.24).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(0, 0, offR * 0.58, 0, HB.Math.TWO_PI);
          ctx.fill();
        }

        // Vivid live multi-arc crackling lightning bolts snapping across the disabled turret housing & barrels
        const arcOuterCol = isIonFried ? '#a855f7' : isRepairing ? '#34d399' : '#38bdf8';
        const arcAltCol = isIonFried ? '#e879f9' : '#fbbf24';
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        const arcCount = m.size === 'large' ? 3 : 2;
        for (let aIdx = 0; aIdx < arcCount; aIdx++) {
          const sKey = seedStep * 13 + aIdx * 31;
          if (hash(sKey + 99) < 0.14) continue; // brief organic flicker beat
          const startA = hash(sKey + 1) * HB.Math.TWO_PI;
          const endA = startA + (hash(sKey + 2) < 0.5 ? 1 : -1) * (0.9 + hash(sKey + 3) * 1.6);
          const rStart = offR * (0.12 + hash(sKey + 4) * 0.35);
          const rEnd = offR * (0.95 + hash(sKey + 5) * 0.48);
          const x0 = Math.cos(startA) * rStart;
          const y0 = Math.sin(startA) * rStart;
          const x3 = Math.cos(endA) * rEnd;
          const y3 = Math.sin(endA) * rEnd;
          const perpX = -(y3 - y0);
          const perpY = x3 - x0;
          const segL = Math.max(1, Math.hypot(perpX, perpY));
          const nx = perpX / segL;
          const ny = perpY / segL;
          const j1 = (hash(sKey + 6) - 0.5) * offR * 0.95;
          const j2 = (hash(sKey + 7) - 0.5) * offR * 0.95;
          const x1 = x0 + (x3 - x0) * 0.34 + nx * j1;
          const y1 = y0 + (y3 - y0) * 0.34 + ny * j1;
          const x2 = x0 + (x3 - x0) * 0.68 + nx * j2;
          const y2 = y0 + (y3 - y0) * 0.68 + ny * j2;

          const boltCol = aIdx === 1 && !isIonFried ? arcAltCol : arcOuterCol;
          // Outer luminous electric bloom
          ctx.strokeStyle = boltCol;
          ctx.globalAlpha = 0.85;
          ctx.lineWidth = m.size === 'large' ? 4.4 : m.size === 'medium' ? 3.4 : 2.6;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.lineTo(x3, y3);
          ctx.stroke();

          // Blinding white-hot inner lightning filament
          ctx.strokeStyle = '#ffffff';
          ctx.globalAlpha = 0.98;
          ctx.lineWidth = m.size === 'large' ? 1.8 : 1.35;
          ctx.stroke();

          // Sharp 1984 OVA 4-point short-circuit spark star popping at the arc tip
          if (aIdx === 0 || hash(sKey + 11) > 0.45) {
            ctx.globalAlpha = 0.92;
            this._drawOVAOpticalGlint(
              ctx,
              x3,
              y3,
              offR * 0.62,
              offR * 0.14,
              boltCol,
              '#ffffff',
              hash(sKey + 12) * Math.PI
            );
          }
        }
        ctx.restore();

        // Crisp recovery / countdown progress ring around the disabled mount
        if (sl.offline) {
          const prog = HB.Math.clamp(sl.rebootProgress || 0, 0, 1);
          ctx.strokeStyle = 'rgba(248, 113, 113, 0.55)';
          ctx.lineWidth = m.size === 'large' ? 2.4 : 1.8;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.arc(0, 0, offR + 2.4, 0, HB.Math.TWO_PI);
          ctx.stroke();
          ctx.setLineDash([]);
          if (prog > 0.01) {
            ctx.strokeStyle = isRepairing ? '#52e5b7' : '#38bdf8';
            ctx.lineWidth = m.size === 'large' ? 3.0 : 2.2;
            ctx.beginPath();
            ctx.arc(0, 0, offR + 2.4, -Math.PI * 0.5, -Math.PI * 0.5 + prog * HB.Math.TWO_PI);
            ctx.stroke();
          }
        } else if (isIonFried) {
          const ionFrac = HB.Math.clamp((sl.ionFriedTimer || 0) / 6.0, 0.06, 1);
          ctx.strokeStyle = '#c084fc';
          ctx.lineWidth = m.size === 'large' ? 3.0 : 2.2;
          ctx.beginPath();
          ctx.arc(0, 0, offR + 2.4, -Math.PI * 0.5, -Math.PI * 0.5 + ionFrac * HB.Math.TWO_PI);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    /** Crisp 3x Corvette warship hull (80s OVA HD Sprite + live rotating turrets, with vector fallback) */
    _drawCorvetteHull(ctx, ship) {
      const isFlashing = ship.hitFlashTimer > 0;
      const baseDrawSize =
        (HB.Sprites && HB.Sprites.HULL_DRAW_SIZE && HB.Sprites.HULL_DRAW_SIZE[ship.def.id]) || 164;
      const targetDevPx = baseDrawSize * (this._currentZoom || 1) * (this.scaleX || this.dpr || 1);
      const ovaSpr = HB.Sprites && HB.Sprites.getShipSprite(ship, 0, targetDevPx);

      const turnV = ship.turnVisual || 0;
      const thrustV = ship.thrustVisual !== undefined ? ship.thrustVisual : ship.boosting ? 1.52 : ship.thrustingForward ? 1.0 : 0.3;
      const recoilX = -(ship.recoilVisual || 0) * 3.0;
      ctx.save();
      // Rigid armored warship hull: rotates cleanly in-plane via RCS thrusters (no shear or Y-squash warping!)
      ctx.translate(recoilX, 0);

      if (ovaSpr) {
        const sprScale = baseDrawSize / 164;
        ctx.save();
        ctx.scale(sprScale, sprScale);
        const fid = ship.factionId || (ship.team === 'enemy' ? 'concord' : 'treaty');
        const isHiEng = ship.hasQuadShields && ship.shieldMode === 'high_engines';
        const isHiShd = ship.hasQuadShields && ship.shieldMode === 'high_shields';
        const exhaustCol =
          ship.boosting || isHiEng
            ? (ship.colors && ship.colors.boost) || '#ffd166'
            : (ship.colors && ship.colors.engine) || (ship.team === 'enemy' ? '#f97316' : '#38bdf8');
        const plumeLenScale = isHiEng ? 1.48 : isHiShd ? 0.66 : 1.0;
        const plumeWScale = isHiEng ? 1.24 : isHiShd ? 0.85 : 1.0;
        const nozzles =
          fid === 'treaty'
            ? [
                { x: -73, y: -14.5, w: 3.6 },
                { x: -73, y: -4.8, w: 4.1 },
                { x: -73, y: 4.8, w: 4.1 },
                { x: -73, y: 14.5, w: 3.6 }
              ]
            : fid === 'freehold'
              ? [
                  { x: -74, y: -17.0, w: 5.4 },
                  { x: -74, y: 17.0, w: 5.4 }
                ]
              : fid === 'union'
                ? [
                    { x: -74, y: -12.2, w: 4.6 },
                    { x: -74, y: 12.2, w: 4.6 }
                  ]
                : [
                    { x: -74, y: -15.6, w: 5.0 },
                    { x: -74, y: 15.6, w: 5.0 }
                  ];
        for (let i = 0; i < nozzles.length; i++) {
          const nz = nozzles[i];
          // Outer-turn nozzles brighten slightly to visually drive Corvette yaw torque without bending fixed bells
          const sideBias = nz.y < 0 ? 1 : -1;
          const lever = Math.abs(nz.y) > 10 ? 0.30 : 0.16;
          const diffMult = HB.Math.clamp(1 + turnV * sideBias * lever, 0.70, 1.32);
          this._drawOVAThrusterPlume(
            ctx,
            nz.x,
            nz.y,
            27.5 * thrustV * diffMult * plumeLenScale,
            nz.w * plumeWScale,
            exhaustCol,
            0,
            ship.boosting || isHiEng,
            (ship.animPhase || 0) + i * 1.3
          );
        }

        // Crisp boost Mach ring + slender sponson speed streaks
        this._drawBoostAndBankFX(ctx, ship, {
          nozzleX: -78,
          ringR: 24,
          wingX: -14,
          wingY: 42,
          streakLen: 38,
          color: exhaustCol
        });

        // Crisp opposing bow & stern RCS maneuvering vernier jets + twin forward retro-braking jets
        this._drawShipVernierRCS(ctx, ship, {
          bowX: 52,
          bowY: 16,
          sternX: -58,
          sternY: 25,
          retroX: 54,
          retroY: 18,
          len: 22,
          halfW: 3.0,
          retroLen: 23
        });

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        const half = 82;
        const hasCut = Boolean(ship.hasDetachedParts && !ship._isBlueprint);
        if (hasCut) {
          ctx.save();
          this._applyDetachedPartsClip(ctx, ship.getHullPartLayout(), ship.detachedParts, half);
        }
        ctx.drawImage(ovaSpr.img, -half, -half, 164, 164);
        this._drawThermalGlow(ctx, ship, 32, -44, 15);
        if (isFlashing) {
          const flashAlpha = HB.Math.clamp(ship.hitFlashTimer / 0.085, 0, 1);
          this._drawWhiteSilhouetteFlash(ctx, ovaSpr.img, half, 164, flashAlpha * 0.84, '#fffaf0');
        }
        if (hasCut) {
          ctx.restore();
          this._drawLiveDetachedCutaways(ctx, ship, half, ovaSpr.img);
        }
        ctx.restore();
      } else {
        const armorId = ship.subsystems && ship.subsystems.ids ? ship.subsystems.ids.armor : 'standard';
        const hullFill = isFlashing ? '#ffffff' : '#182334';
        const deckFill = isFlashing ? '#ffffff' : '#223149';
        const hullStroke = isFlashing ? '#ffffff' : ship.colors.hull;
        const trimColor = isFlashing ? '#ffffff' : ship.colors.trim;

        // Triple Main Thruster Plumes
        if (ship.thrustingForward || ship.boosting) {
          const nozzles = [
            { x: -53, y: -16, w: 6.5, lenScale: 0.85 },
            { x: -56, y: 0, w: 9.0, lenScale: 1.15 },
            { x: -53, y: 16, w: 6.5, lenScale: 0.85 }
          ];
          ctx.save();
          for (let i = 0; i < nozzles.length; i++) {
            const n = nozzles[i];
            const fLen = (ship.boosting ? 42 : 24) * n.lenScale + Math.random() * 9;
            const fW = n.w * (ship.boosting ? 1.25 : 0.92);
            ctx.fillStyle = ship.boosting ? 'rgba(255, 209, 102, 0.88)' : ship.colors.engine;
            ctx.beginPath();
            ctx.moveTo(n.x, n.y - fW);
            ctx.lineTo(n.x - fLen, n.y);
            ctx.lineTo(n.x, n.y + fW);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.moveTo(n.x, n.y - fW * 0.45);
            ctx.lineTo(n.x - fLen * 0.56, n.y);
            ctx.lineTo(n.x, n.y + fW * 0.45);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        } else if (ship.thrustingReverse) {
          ctx.fillStyle = 'rgba(230, 240, 255, 0.68)';
          ctx.fillRect(46, -26, 9, 3.5);
          ctx.fillRect(46, 22.5, 9, 3.5);
        }

        // Main Armored Corvette Hull Silhouette (length ~126, span ~104)
        ctx.fillStyle = hullFill;
        ctx.strokeStyle = hullStroke;
        ctx.lineWidth = armorId === 'heavy' ? 3.0 : armorId === 'light' ? 1.8 : 2.3;
        ctx.beginPath();
        ctx.moveTo(68, 0);
        ctx.lineTo(54, 15);
        ctx.lineTo(54, 24);
        ctx.lineTo(28, 30);
        ctx.lineTo(14, 51);
        ctx.lineTo(-14, 48);
        ctx.lineTo(-24, 34);
        ctx.lineTo(-46, 31);
        ctx.lineTo(-54, 21);
        ctx.lineTo(-56, 8);
        ctx.lineTo(-56, -8);
        ctx.lineTo(-54, -21);
        ctx.lineTo(-46, -31);
        ctx.lineTo(-24, -34);
        ctx.lineTo(-14, -48);
        ctx.lineTo(14, -51);
        ctx.lineTo(28, -30);
        ctx.lineTo(54, -24);
        ctx.lineTo(54, -15);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Secondary Armored Center Deck & Shoulder Bulkheads
        ctx.fillStyle = deckFill;
        ctx.strokeStyle = isFlashing ? '#ffffff' : 'rgba(155, 180, 212, 0.35)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(56, 0);
        ctx.lineTo(36, 13);
        ctx.lineTo(-34, 16);
        ctx.lineTo(-48, 9);
        ctx.lineTo(-48, -9);
        ctx.lineTo(-34, -16);
        ctx.lineTo(36, -13);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Reinforced shoulder belt ribs when Heavy Armor fitted
        if (armorId === 'heavy' && !isFlashing) {
          ctx.strokeStyle = hullStroke;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(26, -31);
          ctx.lineTo(12, -48);
          ctx.lineTo(-12, -45);
          ctx.moveTo(26, 31);
          ctx.lineTo(12, 48);
          ctx.lineTo(-12, 45);
          ctx.stroke();
        }

        // Prow Armored Chevron & Tactical Stripe
        ctx.fillStyle = trimColor;
        ctx.beginPath();
        ctx.moveTo(66, 0);
        ctx.lineTo(44, 10);
        ctx.lineTo(50, 0);
        ctx.lineTo(44, -10);
        ctx.closePath();
        ctx.fill();

        // Recessed Command Bridge Superstructure
        ctx.fillStyle = isFlashing ? '#ffffff' : '#0b1424';
        ctx.strokeStyle = trimColor;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(24, 0);
        ctx.lineTo(10, 7.5);
        ctx.lineTo(-12, 6);
        ctx.lineTo(-16, 0);
        ctx.lineTo(-12, -6);
        ctx.lineTo(10, -7.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Glowing Reactor Spine Vents
        if (!isFlashing) {
          ctx.fillStyle = ship.colors.engine;
          ctx.globalAlpha = 0.72;
          ctx.fillRect(-30, -3.5, 11, 2.4);
          ctx.fillRect(-30, 1.1, 11, 2.4);
          ctx.globalAlpha = 1;
        }

        // Triple Stern Engine Nozzle Cores
        ctx.fillStyle = '#ff8a4c';
        ctx.fillRect(-56.5, -19.5, 4, 7);
        ctx.fillRect(-58, -4.5, 4.5, 9);
        ctx.fillRect(-56.5, 12.5, 4, 7);
      }

      // Live 6 Weapon Mounts (Faction-Matched 1984 OVA Hand-Inked Bow Cannons & Rotating Turrets)
      for (let i = 0; i < ship.weapons.length; i++) {
        this._drawOVATurret(ctx, ship.weapons[i], ship, isFlashing, false);
      }
      ctx.restore();
    }

    /** Epic 6x Frigate capital hull (80s OVA HD Sprite + 9 live rotating turrets, with vector fallback) */
    _drawFrigateHull(ctx, ship) {
      const isFlashing = ship.hitFlashTimer > 0;
      const baseDrawSize =
        (HB.Sprites && HB.Sprites.HULL_DRAW_SIZE && HB.Sprites.HULL_DRAW_SIZE[ship.def.id]) || 312;
      const targetDevPx = baseDrawSize * (this._currentZoom || 1) * (this.scaleX || this.dpr || 1);
      const ovaSpr = HB.Sprites && HB.Sprites.getShipSprite(ship, 0, targetDevPx);

      const turnV = ship.turnVisual || 0;
      const thrustV = ship.thrustVisual !== undefined ? ship.thrustVisual : ship.boosting ? 1.56 : ship.thrustingForward ? 1.0 : 0.34;
      const recoilX = -(ship.recoilVisual || 0) * 3.6;
      ctx.save();
      // Rigid capital battleship hull: rotates cleanly in-plane via heavy RCS clusters (no shear or Y-squash warping!)
      ctx.translate(recoilX, 0);

      if (ovaSpr) {
        const sprScale = baseDrawSize / 312;
        ctx.save();
        ctx.scale(sprScale, sprScale);
        const fid = ship.factionId || (ship.team === 'enemy' ? 'concord' : 'treaty');
        const isHiEng = ship.hasQuadShields && ship.shieldMode === 'high_engines';
        const isHiShd = ship.hasQuadShields && ship.shieldMode === 'high_shields';
        const exhaustCol =
          ship.boosting || isHiEng
            ? (ship.colors && ship.colors.boost) || '#ffd166'
            : (ship.colors && ship.colors.engine) || (ship.team === 'enemy' ? '#f97316' : '#38bdf8');
        const plumeLenScale = isHiEng ? 1.48 : isHiShd ? 0.66 : 1.0;
        const plumeWScale = isHiEng ? 1.24 : isHiShd ? 0.85 : 1.0;
        const nozzles =
          fid === 'treaty'
            ? [
                { x: -141, y: -33, w: 7.0 },
                { x: -141, y: -11, w: 7.8 },
                { x: -141, y: 11, w: 7.8 },
                { x: -141, y: 33, w: 7.0 }
              ]
            : fid === 'concord'
              ? [
                  { x: -141, y: -25, w: 7.8 },
                  { x: -141, y: 0, w: 8.8 },
                  { x: -141, y: 25, w: 7.8 }
                ]
              : fid === 'freehold'
                ? [
                    { x: -120, y: -56, w: 7.6 },
                    { x: -141, y: -19.5, w: 8.8 },
                    { x: -141, y: 19.5, w: 8.8 },
                    { x: -120, y: 56, w: 7.6 }
                  ]
                : [
                    { x: -141, y: -35, w: 9.2 },
                    { x: -141, y: 35, w: 9.2 }
                  ];
        for (let i = 0; i < nozzles.length; i++) {
          const nz = nozzles[i];
          const sideBias = nz.y < 0 ? 1 : -1;
          const lever = Math.abs(nz.y) > 22 ? 0.28 : 0.14;
          const diffMult = HB.Math.clamp(1 + turnV * sideBias * lever, 0.72, 1.30);
          this._drawOVAThrusterPlume(
            ctx,
            nz.x,
            nz.y,
            45 * thrustV * diffMult * plumeLenScale,
            nz.w * plumeWScale,
            exhaustCol,
            0,
            ship.boosting || isHiEng,
            (ship.animPhase || 0) + i * 1.1
          );
        }

        // Crisp capital afterburner Mach ring + slender broadside speed streaks
        this._drawBoostAndBankFX(ctx, ship, {
          nozzleX: -148,
          ringR: 46,
          wingX: -24,
          wingY: 82,
          streakLen: 68,
          color: exhaustCol
        });

        // Crisp opposing capital bow & stern RCS maneuvering thruster clusters + twin retro-braking cones
        this._drawShipVernierRCS(ctx, ship, {
          bowX: 108,
          bowY: 31,
          sternX: -112,
          sternY: 44,
          retroX: 110,
          retroY: 33,
          len: 36,
          halfW: 4.8,
          retroLen: 38
        });

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        const half = 156;
        const hasCut = Boolean(ship.hasDetachedParts && !ship._isBlueprint);
        if (hasCut) {
          ctx.save();
          this._applyDetachedPartsClip(ctx, ship.getHullPartLayout(), ship.detachedParts, half);
        }
        ctx.drawImage(ovaSpr.img, -half, -half, 312, 312);
        this._drawThermalGlow(ctx, ship, 56, -88, 30);
        if (isFlashing) {
          const flashAlpha = HB.Math.clamp(ship.hitFlashTimer / 0.085, 0, 1);
          this._drawWhiteSilhouetteFlash(ctx, ovaSpr.img, half, 312, flashAlpha * 0.80, '#fffaf0');
        }
        if (hasCut) {
          ctx.restore();
          this._drawLiveDetachedCutaways(ctx, ship, half, ovaSpr.img);
        }
        ctx.restore();
      } else {
      const armorId = ship.subsystems && ship.subsystems.ids ? ship.subsystems.ids.armor : 'standard';
      const hullFill = isFlashing ? '#ffffff' : '#141e2e';
      const deckFill = isFlashing ? '#ffffff' : '#1f2e45';
      const citadelFill = isFlashing ? '#ffffff' : '#263956';
      const hullStroke = isFlashing ? '#ffffff' : ship.colors.hull;
      const trimColor = isFlashing ? '#ffffff' : ship.colors.trim;

      // 1. Quad Heavy Main Thruster Plumes
      if (ship.thrustingForward || ship.boosting) {
        const nozzles = [
          { x: -100, y: -32, w: 9.5, lenScale: 0.92 },
          { x: -104, y: -12, w: 11.5, lenScale: 1.18 },
          { x: -104, y: 12, w: 11.5, lenScale: 1.18 },
          { x: -100, y: 32, w: 9.5, lenScale: 0.92 }
        ];
        ctx.save();
        for (let i = 0; i < nozzles.length; i++) {
          const n = nozzles[i];
          const fLen = (ship.boosting ? 68 : 38) * n.lenScale + Math.random() * 14;
          const fW = n.w * (ship.boosting ? 1.28 : 0.94);
          ctx.fillStyle = ship.boosting ? 'rgba(255, 209, 102, 0.88)' : ship.colors.engine;
          ctx.beginPath();
          ctx.moveTo(n.x, n.y - fW);
          ctx.lineTo(n.x - fLen, n.y);
          ctx.lineTo(n.x, n.y + fW);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.moveTo(n.x, n.y - fW * 0.45);
          ctx.lineTo(n.x - fLen * 0.56, n.y);
          ctx.lineTo(n.x, n.y + fW * 0.45);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      } else if (ship.thrustingReverse) {
        ctx.fillStyle = 'rgba(230, 240, 255, 0.72)';
        ctx.fillRect(92, -40, 14, 5.5);
        ctx.fillRect(92, 34.5, 14, 5.5);
      }

      // 2. Main Armored 6x Twin-Prow Capital Hull Silhouette (length ~224, beam ~158)
      ctx.fillStyle = hullFill;
      ctx.strokeStyle = hullStroke;
      ctx.lineWidth = armorId === 'heavy' ? 3.8 : armorId === 'light' ? 2.2 : 2.9;
      ctx.beginPath();
      ctx.moveTo(116, -24); // Port armored twin-prow tip
      ctx.lineTo(100, -10);
      ctx.lineTo(94, 0); // Recessed armored bow notch
      ctx.lineTo(100, 10);
      ctx.lineTo(116, 24); // Starboard armored twin-prow tip
      ctx.lineTo(94, 42);
      ctx.lineTo(66, 54);
      ctx.lineTo(44, 58);
      ctx.lineTo(34, 78); // Starboard broadside weapon sponson fore
      ctx.lineTo(-18, 78); // Starboard broadside weapon sponson aft
      ctx.lineTo(-32, 62);
      ctx.lineTo(-74, 58); // Starboard aft quarter
      ctx.lineTo(-94, 44);
      ctx.lineTo(-102, 24);
      ctx.lineTo(-104, 0);
      ctx.lineTo(-102, -24);
      ctx.lineTo(-94, -44);
      ctx.lineTo(-74, -58); // Port aft quarter
      ctx.lineTo(-32, -62);
      ctx.lineTo(-18, -78); // Port broadside weapon sponson aft
      ctx.lineTo(34, -78); // Port broadside weapon sponson fore
      ctx.lineTo(44, -58);
      ctx.lineTo(66, -54);
      ctx.lineTo(94, -42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 3. Armored Port & Starboard Broadside Sponson Bulkheads
      ctx.fillStyle = deckFill;
      ctx.strokeStyle = isFlashing ? '#ffffff' : 'rgba(155, 185, 218, 0.36)';
      ctx.lineWidth = 1.6;
      const drawSponson = (sign) => {
        ctx.beginPath();
        ctx.moveTo(32, sign * 48);
        ctx.lineTo(28, sign * 74);
        ctx.lineTo(-14, sign * 74);
        ctx.lineTo(-22, sign * 48);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      };
      drawSponson(-1);
      drawSponson(1);

      // 4. Secondary Central Spine Deck & Dorsal Superstructure
      ctx.fillStyle = deckFill;
      ctx.strokeStyle = isFlashing ? '#ffffff' : 'rgba(155, 185, 218, 0.42)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(90, 0);
      ctx.lineTo(74, 24);
      ctx.lineTo(42, 34);
      ctx.lineTo(-56, 36);
      ctx.lineTo(-86, 22);
      ctx.lineTo(-92, 0);
      ctx.lineTo(-86, -22);
      ctx.lineTo(-56, -36);
      ctx.lineTo(42, -34);
      ctx.lineTo(74, -24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Reinforced belt armor ribs when Heavy Armor fitted
      if (armorId === 'heavy' && !isFlashing) {
        ctx.strokeStyle = hullStroke;
        ctx.lineWidth = 3.6;
        ctx.beginPath();
        ctx.moveTo(92, -40);
        ctx.lineTo(42, -55);
        ctx.lineTo(32, -75);
        ctx.lineTo(-16, -75);
        ctx.moveTo(92, 40);
        ctx.lineTo(42, 55);
        ctx.lineTo(32, 75);
        ctx.lineTo(-16, 75);
        ctx.stroke();
      }

      // 5. Twin Armored Prow Trim Stripes
      ctx.fillStyle = trimColor;
      ctx.beginPath();
      ctx.moveTo(112, -24);
      ctx.lineTo(84, -36);
      ctx.lineTo(90, -24);
      ctx.lineTo(96, -15);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(112, 24);
      ctx.lineTo(84, 36);
      ctx.lineTo(90, 24);
      ctx.lineTo(96, 15);
      ctx.closePath();
      ctx.fill();

      // 6. Raised Central Command Citadel
      ctx.fillStyle = citadelFill;
      ctx.strokeStyle = trimColor;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(34, 0);
      ctx.lineTo(22, 18);
      ctx.lineTo(-42, 20);
      ctx.lineTo(-54, 10);
      ctx.lineTo(-54, -10);
      ctx.lineTo(-42, -20);
      ctx.lineTo(22, -18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Recessed Command Bridge Viewport
      ctx.fillStyle = isFlashing ? '#ffffff' : '#0a1220';
      ctx.strokeStyle = trimColor;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(26, 0);
      ctx.lineTo(14, 9.5);
      ctx.lineTo(4, 7.5);
      ctx.lineTo(4, -7.5);
      ctx.lineTo(14, -9.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glowing Capital Reactor Radiator Vents
      if (!isFlashing) {
        ctx.fillStyle = ship.colors.engine;
        ctx.globalAlpha = 0.72;
        ctx.fillRect(-66, -16, 18, 3.6);
        ctx.fillRect(-66, 12.4, 18, 3.6);
        ctx.fillRect(36, -24, 14, 2.8);
        ctx.fillRect(36, 21.2, 14, 2.8);
        ctx.globalAlpha = 1;
      }

      // 7. Quad Heavy Glowing Engine Nozzle Cores
      ctx.fillStyle = '#ff8a4c';
      ctx.fillRect(-102, -37.5, 6, 11);
      ctx.fillRect(-106, -18.5, 6.5, 13);
      ctx.fillRect(-106, 5.5, 6.5, 13);
      ctx.fillRect(-102, 26.5, 6, 11);
      }

      // 8. Live 9 Rotating Weapon Turrets (Faction-Matched 1984 OVA Hand-Inked Cel Turrets)
      for (let i = 0; i < ship.weapons.length; i++) {
        this._drawOVATurret(ctx, ship.weapons[i], ship, isFlashing, false);
      }
      ctx.restore();
    }

    /** Sleek 7.1x Twin-Prow Stealth Destroyer hull (1984 OVA Cel-Shaded Procedural Hunter + 9 Live Turrets) */
    _drawDestroyerHull(ctx, ship) {
      const isFlashing = ship.hitFlashTimer > 0;
      const thrustV =
        ship.thrustVisual !== undefined ? ship.thrustVisual : ship.boosting ? 1.48 : ship.thrustingForward ? 1.0 : 0.28;
      const fid =
        ship.factionId ||
        (ship.def && ship.def.factionId) ||
        (ship.team === 'player' ? 'treaty' : ship.team === 'union' ? 'union' : 'concord');

      const pal =
        fid === 'concord'
          ? { base: '#5f1826', light: '#99263c', dark: '#2b0912', trim: '#eab308', accent: '#fde047', glow: '#f59e0b' }
          : fid === 'freehold'
            ? { base: '#573620', light: '#875534', dark: '#2a180d', trim: '#f59e0b', accent: '#fde68a', glow: '#fb923c' }
            : fid === 'union'
              ? { base: '#21473b', light: '#356f5d', dark: '#0f241e', trim: '#34d399', accent: '#a7f3d0', glow: '#4ade80' }
              : { base: '#253958', light: '#3e5d8c', dark: '#111c2e', trim: '#38bdf8', accent: '#bae6fd', glow: '#38bdf8' };

      ctx.save();
      const ddRadius = (ship.def && ship.def.radius) || (ship.body && ship.body.radius) || 120;
      const ddScale = ddRadius / 120;
      const recoilX = -(ship.recoilVisual || 0) * 6.5 * ddScale;
      ctx.translate(recoilX, 0);
      if (Math.abs(ddScale - 1.0) > 0.01) {
        ctx.scale(ddScale, ddScale);
      }

      // 1. Twin High-Output Aft Thruster Cones (suppressed when silent-running cloaked or blueprint-rendered)
      if (!ship._skipThrusters && !(ship.cloaked && (ship.cloakRevealTimer || 0) <= 0)) {
        const nozzles = [
          { x: -116, y: -22 },
          { x: -116, y: 22 }
        ];
        const flicker = 0.88 + 0.12 * Math.sin(performance.now() * 0.024 + (ship.animPhase || 0));
        const baseFlameLen = (ship.boosting ? 72 : 34) * HB.Math.clamp(thrustV, 0.25, 1.55) * flicker;
        for (let i = 0; i < nozzles.length; i++) {
          const n = nozzles[i];
          const sideRearKey = i === 0 ? 'rear_port' : 'rear_stbd';
          const nozzleGone = Boolean(
            ship.detachedParts && (ship.detachedParts.rear || ship.detachedParts[sideRearKey])
          );
          const flameLen = baseFlameLen * (nozzleGone ? 0.24 : 1.0);
          const g = ctx.createLinearGradient(n.x, n.y, n.x - flameLen, n.y);
          g.addColorStop(0, '#ffffff');
          g.addColorStop(0.28, ship.boosting ? '#fde68a' : pal.glow);
          g.addColorStop(1, 'rgba(56, 189, 248, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(n.x, n.y - 11);
          ctx.lineTo(n.x - flameLen, n.y);
          ctx.lineTo(n.x, n.y + 11);
          ctx.closePath();
          ctx.fill();
        }
      }

      // 2. Main Predatory Twin-Prow Hull Silhouette (split bow fangs + swept hunting wings)
      const ddHasCut = Boolean(ship.hasDetachedParts && !ship._isBlueprint);
      if (ddHasCut) {
        ctx.save();
        this._applyDetachedPartsClip(ctx, ship.getHullPartLayout(), ship.detachedParts, 138);
      }
      ctx.fillStyle = isFlashing ? '#ffffff' : pal.base;
      ctx.strokeStyle = '#090e18';
      ctx.lineWidth = 3.2;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      if (fid === 'concord') {
        ctx.moveTo(128, -9);
        ctx.lineTo(94, -28);
        ctx.lineTo(54, -36);
        ctx.lineTo(24, -64);
        ctx.lineTo(-34, -62);
        ctx.lineTo(-76, -42);
        ctx.lineTo(-114, -34);
        ctx.lineTo(-120, -14);
        ctx.lineTo(-104, 0);
        ctx.lineTo(-120, 14);
        ctx.lineTo(-114, 34);
        ctx.lineTo(-76, 42);
        ctx.lineTo(-34, 62);
        ctx.lineTo(24, 64);
        ctx.lineTo(54, 36);
        ctx.lineTo(94, 28);
        ctx.lineTo(128, 9);
        ctx.lineTo(106, 0);
      } else if (fid === 'freehold') {
        ctx.moveTo(124, -14);
        ctx.lineTo(102, -32);
        ctx.lineTo(44, -40);
        ctx.lineTo(20, -64);
        ctx.lineTo(-42, -60);
        ctx.lineTo(-68, -42);
        ctx.lineTo(-114, -38);
        ctx.lineTo(-118, -12);
        ctx.lineTo(-98, 0);
        ctx.lineTo(-118, 12);
        ctx.lineTo(-114, 38);
        ctx.lineTo(-68, 42);
        ctx.lineTo(-42, 60);
        ctx.lineTo(20, 64);
        ctx.lineTo(44, 40);
        ctx.lineTo(102, 32);
        ctx.lineTo(124, 14);
        ctx.lineTo(86, 8);
        ctx.lineTo(86, -8);
      } else {
        ctx.moveTo(132, -8);
        ctx.lineTo(98, -26);
        ctx.lineTo(52, -34);
        ctx.lineTo(26, -62);
        ctx.lineTo(-28, -58);
        ctx.lineTo(-64, -40);
        ctx.lineTo(-112, -32);
        ctx.lineTo(-118, -14);
        ctx.lineTo(-102, 0);
        ctx.lineTo(-118, 14);
        ctx.lineTo(-112, 32);
        ctx.lineTo(-64, 40);
        ctx.lineTo(-28, 58);
        ctx.lineTo(26, 62);
        ctx.lineTo(52, 34);
        ctx.lineTo(98, 26);
        ctx.lineTo(132, 8);
        ctx.lineTo(102, 4);
        ctx.lineTo(102, -4);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 3. Cel-Shaded Upper Dorsal Spine, Recessed Prow Channels & Swept Wing Sponsons
      if (!isFlashing) {
        ctx.fillStyle = pal.light;
        ctx.beginPath();
        ctx.moveTo(108, -7);
        ctx.lineTo(46, -24);
        ctx.lineTo(-48, -24);
        ctx.lineTo(-92, -16);
        ctx.lineTo(-92, 0);
        ctx.lineTo(108, 0);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = pal.dark;
        ctx.beginPath();
        ctx.moveTo(108, 7);
        ctx.lineTo(46, 24);
        ctx.lineTo(-48, 24);
        ctx.lineTo(-92, 16);
        ctx.lineTo(-92, 0);
        ctx.lineTo(108, 0);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#0d1522';
        ctx.strokeStyle = pal.trim;
        ctx.lineWidth = 1.4;
        ctx.fillRect(46, -29, 44, 14);
        ctx.strokeRect(46, -29, 44, 14);
        ctx.fillRect(46, 15, 44, 14);
        ctx.strokeRect(46, 15, 44, 14);

        ctx.fillStyle = pal.dark;
        ctx.strokeStyle = '#090e18';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.ellipse(16, -46, 20, 11, 0, 0, HB.Math.TWO_PI);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(16, 46, 20, 11, 0, 0, HB.Math.TWO_PI);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = pal.light;
        ctx.strokeStyle = '#090e18';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(32, -11);
        ctx.lineTo(-42, -16);
        ctx.lineTo(-56, 0);
        ctx.lineTo(-42, 16);
        ctx.lineTo(32, 11);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = pal.trim;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(96, -15);
        ctx.lineTo(-78, -22);
        ctx.moveTo(96, 15);
        ctx.lineTo(-78, 22);
        ctx.stroke();

        ctx.fillStyle = ship.cloaked ? '#c4b5fd' : pal.accent;
        ctx.fillRect(-16, -6, 10, 12);
      }

      if (ddHasCut) {
        ctx.restore();
        this._drawLiveDetachedCutaways(ctx, ship, 138);
      }

      // 4. Live Rotating OVA Turrets (9 mounts)
      for (let i = 0; i < ship.weapons.length; i++) {
        this._drawOVATurret(ctx, ship.weapons[i], ship, isFlashing, false);
      }
      ctx.restore();
    }

    /** Monumental 9x Capital Cruiser hull (4 Faction 1984 OVA HD Sprites + 12 Live Turrets, with procedural fallback) */
    _drawCruiserHull(ctx, ship) {
      const isFlashing = ship.hitFlashTimer > 0;
      const baseDrawSize =
        (HB.Sprites && HB.Sprites.HULL_DRAW_SIZE && HB.Sprites.HULL_DRAW_SIZE[ship.def.id]) || 432;
      const targetDevPx = baseDrawSize * (this._currentZoom || 1) * (this.scaleX || this.dpr || 1);
      const ovaSpr = HB.Sprites && HB.Sprites.getShipSprite(ship, 0, targetDevPx);

      const fid = ship.factionId || (ship.team === 'enemy' ? 'concord' : 'treaty');
      const turnV = ship.turnVisual || 0;
      const thrustV =
        ship.thrustVisual !== undefined
          ? ship.thrustVisual
          : ship.boosting
            ? 1.58
            : ship.thrustingForward
              ? 1.0
              : 0.34;
      const recoilX = -(ship.recoilVisual || 0) * 3.0;
      const isHiEng = ship.hasQuadShields && ship.shieldMode === 'high_engines';
      const isHiShd = ship.hasQuadShields && ship.shieldMode === 'high_shields';

      const exhaustCol =
        ship.boosting || isHiEng
          ? (ship.colors && ship.colors.boost) || '#ffd166'
          : (ship.colors && ship.colors.engine) || (ship.team === 'enemy' ? '#f97316' : '#38bdf8');
      const plumeLenScale = isHiEng ? 1.48 : isHiShd ? 0.66 : 1.0;
      const plumeWScale = isHiEng ? 1.24 : isHiShd ? 0.85 : 1.0;

      ctx.save();
      ctx.translate(recoilX, 0);

      if (ovaSpr) {
        const halfDraw = baseDrawSize * 0.5;
        const sc = baseDrawSize / 1800;

        // Pixel-calibrated stern engine nozzles for all 4 1984 OVA Cruiser masterplates (world space)
        const nozzles =
          fid === 'concord'
            ? [
                { x: -768 * sc, y: -158 * sc, w: 28 * sc },
                { x: -816 * sc, y: -64 * sc, w: 34 * sc },
                { x: -816 * sc, y: 64 * sc, w: 34 * sc },
                { x: -768 * sc, y: 158 * sc, w: 28 * sc }
              ]
            : fid === 'freehold'
              ? [
                  { x: -808 * sc, y: -152 * sc, w: 34 * sc },
                  { x: -828 * sc, y: -52 * sc, w: 36 * sc },
                  { x: -828 * sc, y: 52 * sc, w: 36 * sc },
                  { x: -808 * sc, y: 152 * sc, w: 34 * sc }
                ]
              : fid === 'union'
                ? [
                    { x: -806 * sc, y: -216 * sc, w: 30 * sc },
                    { x: -818 * sc, y: -98 * sc, w: 34 * sc },
                    { x: -818 * sc, y: 98 * sc, w: 34 * sc },
                    { x: -806 * sc, y: 216 * sc, w: 30 * sc }
                  ]
                : [
                    { x: -812 * sc, y: -152 * sc, w: 21 * sc },
                    { x: -812 * sc, y: -92 * sc, w: 21 * sc },
                    { x: -812 * sc, y: -31 * sc, w: 23 * sc },
                    { x: -812 * sc, y: 31 * sc, w: 23 * sc },
                    { x: -812 * sc, y: 92 * sc, w: 21 * sc },
                    { x: -812 * sc, y: 152 * sc, w: 21 * sc }
                  ];
        for (let i = 0; i < nozzles.length; i++) {
          const nz = nozzles[i];
          const sideBias = nz.y < 0 ? 1 : -1;
          const lever = Math.abs(nz.y) > 100 * sc ? 0.28 : 0.14;
          const diffMult = HB.Math.clamp(1 + turnV * sideBias * lever, 0.72, 1.32);
          this._drawOVAThrusterPlume(
            ctx,
            nz.x,
            nz.y,
            195 * sc * thrustV * diffMult * plumeLenScale,
            nz.w * plumeWScale,
            exhaustCol,
            0,
            ship.boosting || isHiEng,
            (ship.animPhase || 0) + i * 1.15
          );
        }

        // Crisp capital afterburner Mach ring + broadside speed streaks (world-scaled, never bloated)
        this._drawBoostAndBankFX(ctx, ship, {
          nozzleX: -835 * sc,
          ringR: 185 * sc,
          wingX: -140 * sc,
          wingY: 310 * sc,
          streakLen: 260 * sc,
          color: exhaustCol
        });

        // Compact, realistic capital bow & stern RCS maneuvering verniers (sized to true warship scale)
        this._drawShipVernierRCS(ctx, ship, {
          bowX: 540 * sc,
          bowY: 118 * sc,
          sternX: -620 * sc,
          sternY: 185 * sc,
          retroX: 600 * sc,
          retroY: 122 * sc,
          len: 82 * sc,
          halfW: 11 * sc,
          retroLen: 88 * sc
        });

        const crHasCut = Boolean(ship.hasDetachedParts && !ship._isBlueprint);
        if (crHasCut) {
          ctx.save();
          this._applyDetachedPartsClip(ctx, ship.getHullPartLayout(), ship.detachedParts, halfDraw);
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(ovaSpr.img, -halfDraw, -halfDraw, baseDrawSize, baseDrawSize);
        this._drawThermalGlow(ctx, ship, 240 * sc, -480 * sc, 130 * sc);

        // Live Capital-Ship Surface Polish (Reactor Vents, Sweeping Bridge Radar, Nav Beacons, Quadrant Battle Damage)
        if (!isFlashing) {
          const nowS = performance.now() * 0.001;
          const phase = (ship.animPhase || 0) * 0.7;
          const engPulse = 0.52 + 0.48 * Math.sin(nowS * (ship.boosting || isHiEng ? 9.5 : 3.2) + phase);
          const reactorBoost = ship.boosting ? 1.0 : isHiEng ? 0.85 : isHiShd ? 0.35 : 0.55;

          const fxSpec =
            fid === 'concord'
              ? {
                  ventCol: '#fb923c',
                  vents: [{ x: -435, y: -125, w: 96, h: 24 }, { x: -435, y: 125, w: 96, h: 24 }],
                  radar: { x: -490, y: 0, r: 30, col: '#fde047' },
                  navPort: { x: -425, y: -338 },
                  navStbd: { x: -425, y: 338 },
                  navBow: [{ x: 830, y: 0 }]
                }
              : fid === 'freehold'
                ? {
                    ventCol: '#f59e0b',
                    vents: [{ x: 290, y: -68, w: 145, h: 22 }, { x: 290, y: 68, w: 145, h: 22 }],
                    radar: { x: -515, y: 0, r: 28, col: '#fde68a' },
                    navPort: { x: -88, y: -302 },
                    navStbd: { x: -88, y: 302 },
                    navBow: [{ x: 820, y: -74 }, { x: 820, y: 74 }]
                  }
                : fid === 'union'
                  ? {
                      ventCol: '#34d399',
                      vents: [{ x: -355, y: -152, w: 72, h: 20 }, { x: -355, y: 152, w: 72, h: 20 }],
                      radar: { x: -342, y: 0, r: 32, col: '#a7f3d0' },
                      navPort: { x: -268, y: -414 },
                      navStbd: { x: -268, y: 414 },
                      navBow: [{ x: 830, y: -88 }, { x: 830, y: 88 }]
                    }
                  : {
                      ventCol: '#38bdf8',
                      vents: [{ x: -265, y: -118, w: 108, h: 20 }, { x: -265, y: 118, w: 108, h: 20 }],
                      radar: { x: -388, y: 0, r: 30, col: '#bae6fd' },
                      navPort: { x: -272, y: -302 },
                      navStbd: { x: -272, y: 302 },
                      navBow: [{ x: 832, y: -44 }, { x: 832, y: 44 }]
                    };

          // 1. Pulsing Reactor Radiator Vents (intensify under Boost or [Q] High Engines)
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          for (let vi = 0; vi < fxSpec.vents.length; vi++) {
            const v = fxSpec.vents[vi];
            const vx = v.x * sc;
            const vy = v.y * sc;
            const vw = v.w * sc;
            const vh = v.h * sc;
            const vg = ctx.createRadialGradient(vx, vy, vh * 0.2, vx, vy, vw * 0.72);
            vg.addColorStop(0, '#ffffff');
            vg.addColorStop(0.32, fxSpec.ventCol);
            vg.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.globalAlpha = (0.18 + 0.24 * engPulse) * reactorBoost;
            ctx.fillStyle = vg;
            ctx.fillRect(vx - vw * 0.75, vy - vh * 1.9, vw * 1.5, vh * 3.8);
          }
          ctx.restore();

          // 2. Rotating Bridge Command Radar Mast
          if (fxSpec.radar) {
            const rx = fxSpec.radar.x * sc;
            const ry = fxSpec.radar.y * sc;
            const rr = fxSpec.radar.r * sc;
            const rAng = nowS * 1.35 + phase;
            ctx.save();
            ctx.translate(rx, ry);
            ctx.rotate(rAng);
            ctx.strokeStyle = '#0c1320';
            ctx.lineWidth = 4.5 * sc;
            ctx.beginPath();
            ctx.moveTo(-rr, 0);
            ctx.lineTo(rr, 0);
            ctx.stroke();
            ctx.strokeStyle = fxSpec.radar.col;
            ctx.lineWidth = 2.0 * sc;
            ctx.beginPath();
            ctx.moveTo(-rr * 0.85, 0);
            ctx.lineTo(rr * 0.85, 0);
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(0, 0, 3.2 * sc, 0, HB.Math.TWO_PI);
            ctx.fill();
            ctx.restore();
          }

          // 3. Tiny Real-Scale Navigation Strobes (Port Red, Starboard Green, Bow White)
          const strobeCycle = (nowS + phase * 0.3) % 1.8;
          const strobeOn = strobeCycle < 0.16 || (strobeCycle > 0.28 && strobeCycle < 0.42);
          if (!ship._isBlueprint) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            const drawBeacon = (bx, by, col, bright) => {
              const rHalo = (bright ? 22 : 11) * sc;
              const bg = ctx.createRadialGradient(bx, by, 1 * sc, bx, by, rHalo);
              bg.addColorStop(0, '#ffffff');
              bg.addColorStop(0.35, col);
              bg.addColorStop(1, 'rgba(0,0,0,0)');
              ctx.globalAlpha = bright ? 0.92 : 0.44;
              ctx.fillStyle = bg;
              ctx.beginPath();
              ctx.arc(bx, by, rHalo, 0, HB.Math.TWO_PI);
              ctx.fill();
            };
            drawBeacon(fxSpec.navPort.x * sc, fxSpec.navPort.y * sc, '#ef4444', strobeOn);
            drawBeacon(fxSpec.navStbd.x * sc, fxSpec.navStbd.y * sc, '#22c55e', strobeOn);
            for (let bi = 0; bi < fxSpec.navBow.length; bi++) {
              const nb = fxSpec.navBow[bi];
              drawBeacon(nb.x * sc, nb.y * sc, '#e0f2fe', strobeCycle > 0.9 && strobeCycle < 1.06);
            }
            ctx.restore();
          }

          // 4. Quadrant Battle-Damage Scarring & Flickering Hull Breach Embers (< 55% armor)
          if (ship.armor && !ship._isBlueprint) {
            const quadAnchors = {
              front: [{ x: 460, y: -38 }, { x: 265, y: 46 }, { x: 590, y: 22 }],
              rear: [{ x: -580, y: -48 }, { x: -690, y: 42 }, { x: -450, y: 18 }],
              left: [{ x: -40, y: -165 }, { x: -240, y: -155 }, { x: 180, y: -115 }],
              right: [{ x: -40, y: 165 }, { x: -240, y: 155 }, { x: 180, y: 115 }]
            };
            const qKeys = ['front', 'rear', 'left', 'right'];
            const qMaxKeys = { front: 'maxFront', rear: 'maxRear', left: 'maxLeft', right: 'maxRight' };
            for (let qi = 0; qi < qKeys.length; qi++) {
              const qk = qKeys[qi];
              const qm = Math.max(1, ship.armor[qMaxKeys[qk]] || 100);
              const qf = HB.Math.clamp((ship.armor[qk] || 0) / qm, 0, 1);
              if (qf >= 0.58) continue;
              const sev = HB.Math.clamp((0.58 - qf) / 0.58, 0, 1);
              const pts = quadAnchors[qk];
              const scarCount = sev > 0.65 ? 3 : sev > 0.3 ? 2 : 1;
              for (let si = 0; si < scarCount; si++) {
                const sp = pts[si];
                const sx = sp.x * sc;
                const sy = sp.y * sc;
                const sr = (34 + si * 9) * sc * (0.7 + 0.5 * sev);
                // Charred scorch plate
                ctx.save();
                const scGrad = ctx.createRadialGradient(sx, sy, 2 * sc, sx, sy, sr);
                scGrad.addColorStop(0, `rgba(12, 8, 8, ${(0.72 * sev).toFixed(3)})`);
                scGrad.addColorStop(0.55, `rgba(28, 16, 12, ${(0.45 * sev).toFixed(3)})`);
                scGrad.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = scGrad;
                ctx.beginPath();
                ctx.arc(sx, sy, sr, 0, HB.Math.TWO_PI);
                ctx.fill();
                // Glowing breach embers
                const flick = 0.6 + 0.4 * Math.sin(nowS * (13 + si * 4.7) + qi * 2.1);
                ctx.globalCompositeOperation = 'lighter';
                const emGrad = ctx.createRadialGradient(sx, sy, 1 * sc, sx, sy, sr * 0.55);
                emGrad.addColorStop(0, '#fff7ed');
                emGrad.addColorStop(0.35, '#f97316');
                emGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
                ctx.globalAlpha = (0.35 + 0.55 * sev) * flick;
                ctx.fillStyle = emGrad;
                ctx.beginPath();
                ctx.arc(sx, sy, sr * 0.55, 0, HB.Math.TWO_PI);
                ctx.fill();
                ctx.restore();
              }
            }
          }
        }

        if (isFlashing) {
          const flashAlpha = HB.Math.clamp(ship.hitFlashTimer / 0.085, 0, 1);
          this._drawWhiteSilhouetteFlash(ctx, ovaSpr.img, halfDraw, baseDrawSize, flashAlpha * 0.80, '#fffaf0');
        }
        if (crHasCut) {
          ctx.restore();
          this._drawLiveDetachedCutaways(ctx, ship, halfDraw, ovaSpr.img);
        }
      } else {
        // Faction-authentic 1984 OVA cel-shaded steel palettes (procedural fallback)
        const pal =
          fid === 'concord'
            ? {
                hull: '#6e2336',
                light: '#9f334d',
                shade: '#431220',
                deck: '#291018',
                trim: '#eab308',
                accent: '#f59e0b',
                ink: '#17070c',
                bridge: '#fde047'
              }
            : fid === 'freehold'
              ? {
                  hull: '#6c5a44',
                  light: '#937b5e',
                  shade: '#453829',
                  deck: '#2c2319',
                  trim: '#f59e0b',
                  accent: '#fb923c',
                  ink: '#18120c',
                  bridge: '#fde68a'
                }
              : fid === 'union'
                ? {
                    hull: '#3b574c',
                    light: '#547868',
                    shade: '#23362f',
                    deck: '#16241f',
                    trim: '#34d399',
                    accent: '#6ee7b7',
                    ink: '#0c1713',
                    bridge: '#a7f3d0'
                  }
                : {
                    hull: '#475e78',
                    light: '#6b87a8',
                    shade: '#2b3b4e',
                    deck: '#1b2636',
                    trim: '#38bdf8',
                    accent: '#7dd3fc',
                    ink: '#0d1522',
                    bridge: '#bae6fd'
                  };

        // 1. Quad Heavy Capital Thruster Plumes (drawn behind stern engine bells)
        const nozzles = [
          { x: -156, y: -44, w: 10.5 },
          { x: -162, y: -16, w: 12.2 },
          { x: -162, y: 16, w: 12.2 },
          { x: -156, y: 44, w: 10.5 }
        ];
        for (let i = 0; i < nozzles.length; i++) {
          const nz = nozzles[i];
          const sideBias = nz.y < 0 ? 1 : -1;
          const lever = Math.abs(nz.y) > 28 ? 0.28 : 0.14;
          const diffMult = HB.Math.clamp(1 + turnV * sideBias * lever, 0.72, 1.32);
          this._drawOVAThrusterPlume(
            ctx,
            nz.x,
            nz.y,
            62 * thrustV * diffMult * plumeLenScale,
            nz.w * plumeWScale,
            exhaustCol,
            0,
            ship.boosting || isHiEng,
            (ship.animPhase || 0) + i * 1.15
          );
        }

        // 2. Armored Engine Nacelle Pods & Stern Transom
        ctx.fillStyle = isFlashing ? '#ffffff' : pal.shade;
        ctx.strokeStyle = isFlashing ? '#ffffff' : pal.ink;
        ctx.lineWidth = 2.6;
        const drawNacelle = (sign) => {
          ctx.beginPath();
          ctx.moveTo(-78, sign * 24);
          ctx.lineTo(-148, sign * 28);
          ctx.lineTo(-158, sign * 35);
          ctx.lineTo(-158, sign * 56);
          ctx.lineTo(-136, sign * 64);
          ctx.lineTo(-76, sign * 62);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        };
        drawNacelle(-1);
        drawNacelle(1);

        // Center stern engine block
        ctx.beginPath();
        ctx.moveTo(-110, -28);
        ctx.lineTo(-162, -26);
        ctx.lineTo(-162, 26);
        ctx.lineTo(-110, 28);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 3. Broadside Heavy Barbette Sponsons (Port & Stbd L-class gun decks)
        ctx.fillStyle = isFlashing ? '#ffffff' : pal.shade;
        const drawSponson = (sign) => {
          ctx.beginPath();
          ctx.moveTo(42, sign * 54);
          ctx.lineTo(24, sign * 86);
          ctx.lineTo(-56, sign * 92);
          ctx.lineTo(-82, sign * 74);
          ctx.lineTo(-82, sign * 54);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Recessed heavy barbette deck trim
          if (!isFlashing) {
            ctx.fillStyle = pal.deck;
            ctx.beginPath();
            ctx.arc(-20, sign * 78, 22, 0, HB.Math.TWO_PI);
            ctx.fill();
            ctx.strokeStyle = pal.trim;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(-20, sign * 78, 20, 0, HB.Math.TWO_PI);
            ctx.stroke();
            ctx.strokeStyle = pal.ink;
            ctx.lineWidth = 2.6;
            ctx.fillStyle = pal.shade;
          }
        };
        drawSponson(-1);
        drawSponson(1);

        // 4. Primary Monumental Armored Keel Silhouette (1984 OVA Battleship Proportions)
        ctx.fillStyle = isFlashing ? '#ffffff' : pal.hull;
        ctx.strokeStyle = isFlashing ? '#ffffff' : pal.ink;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        if (fid === 'freehold') {
          ctx.moveTo(156, -24);
          ctx.lineTo(164, -14);
          ctx.lineTo(164, 14);
          ctx.lineTo(156, 24);
          ctx.lineTo(116, 48);
          ctx.lineTo(54, 62);
          ctx.lineTo(-96, 62);
          ctx.lineTo(-142, 40);
          ctx.lineTo(-142, -40);
          ctx.lineTo(-96, -62);
          ctx.lineTo(54, -62);
          ctx.lineTo(116, -48);
        } else if (fid === 'concord') {
          ctx.moveTo(172, 0);
          ctx.lineTo(136, 24);
          ctx.lineTo(94, 48);
          ctx.lineTo(48, 60);
          ctx.lineTo(-96, 64);
          ctx.lineTo(-144, 42);
          ctx.lineTo(-144, -42);
          ctx.lineTo(-96, -64);
          ctx.lineTo(48, -60);
          ctx.lineTo(94, -48);
          ctx.lineTo(136, -24);
        } else {
          ctx.moveTo(168, -8);
          ctx.lineTo(168, 8);
          ctx.lineTo(134, 34);
          ctx.lineTo(78, 56);
          ctx.lineTo(-96, 60);
          ctx.lineTo(-142, 38);
          ctx.lineTo(-142, -38);
          ctx.lineTo(-96, -60);
          ctx.lineTo(78, -56);
          ctx.lineTo(134, -34);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        if (!isFlashing) {
          ctx.fillStyle = pal.light;
          ctx.beginPath();
          ctx.moveTo(156, -4);
          ctx.lineTo(126, -26);
          ctx.lineTo(72, -46);
          ctx.lineTo(-92, -48);
          ctx.lineTo(-132, -28);
          ctx.lineTo(-132, -2);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = pal.shade;
          ctx.beginPath();
          ctx.moveTo(156, 4);
          ctx.lineTo(126, 26);
          ctx.lineTo(72, 46);
          ctx.lineTo(-92, 48);
          ctx.lineTo(-132, 28);
          ctx.lineTo(-132, 2);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = pal.deck;
          ctx.strokeStyle = pal.ink;
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.moveTo(134, -14);
          ctx.lineTo(134, 14);
          ctx.lineTo(82, 28);
          ctx.lineTo(-104, 28);
          ctx.lineTo(-124, 18);
          ctx.lineTo(-124, -18);
          ctx.lineTo(-104, -28);
          ctx.lineTo(82, -28);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = pal.hull;
          ctx.beginPath();
          ctx.moveTo(-24, -18);
          ctx.lineTo(-24, 18);
          ctx.lineTo(-58, 22);
          ctx.lineTo(-68, 12);
          ctx.lineTo(-68, -12);
          ctx.lineTo(-58, -22);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = pal.light;
          ctx.fillRect(-56, -13, 26, 13);
          ctx.fillStyle = pal.bridge;
          ctx.fillRect(-30, -10, 4.5, 20);

          ctx.strokeStyle = pal.trim;
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.arc(8, 0, 21, 0, HB.Math.TWO_PI);
          ctx.stroke();

          ctx.strokeStyle = pal.ink;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(106, -38);
          ctx.lineTo(106, 38);
          ctx.moveTo(46, -56);
          ctx.lineTo(46, 56);
          ctx.moveTo(-14, -58);
          ctx.lineTo(-14, -28);
          ctx.moveTo(-14, 28);
          ctx.lineTo(-14, 58);
          ctx.moveTo(-76, -56);
          ctx.lineTo(-76, 56);
          ctx.stroke();

          ctx.fillStyle = pal.trim;
          ctx.fillRect(92, -32, 34, 4.5);
          ctx.fillRect(92, 27.5, 34, 4.5);
          ctx.fillRect(-114, -36, 22, 4.0);
          ctx.fillRect(-114, 32, 22, 4.0);

          ctx.fillStyle = exhaustCol;
          ctx.globalAlpha = 0.78;
          ctx.fillRect(-108, -22, 26, 4.5);
          ctx.fillRect(-108, 17.5, 26, 4.5);
          ctx.fillRect(54, -44, 18, 3.6);
          ctx.fillRect(54, 40.4, 18, 3.6);
          ctx.globalAlpha = 1;

          ctx.fillStyle = '#ff9a52';
          ctx.fillRect(-158, -50, 7, 12);
          ctx.fillRect(-163, -23, 8, 14);
          ctx.fillRect(-163, 9, 8, 14);
          ctx.fillRect(-158, 38, 7, 12);
        }
      }

      // 7. Live 12 Rotating Capital Weapon Turrets (2x Large Broadsides + 1x Large Dorsal + 2x M Steady + 1x M Flak + 6x S PD)
      for (let i = 0; i < ship.weapons.length; i++) {
        this._drawOVATurret(ctx, ship.weapons[i], ship, isFlashing, false);
      }

      // 8. ECM Jammed Static Interference Halo (visual indicator when ship fire-control is scrambled!)
      if ((ship.ecmJammedTimer || 0) > 0 && !isFlashing) {
        const t = performance.now() * 0.012;
        ctx.save();
        ctx.strokeStyle = `rgba(56, 189, 248, ${(0.45 + 0.35 * Math.sin(t)).toFixed(3)})`;
        ctx.lineWidth = 2.4;
        ctx.setLineDash([12, 8, 4, 8]);
        ctx.beginPath();
        ctx.arc(0, 0, (ship.body.radius || 154) + 14, t * 0.3, t * 0.3 + HB.Math.TWO_PI);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      ctx.restore();
    }

    /** Compact 2x industrial Convoy Freighter (80s OVA HD Sprite + amber thrusters & nav beacons) */
    _drawFreighterHull(ctx, ship) {
      const isFlashing = ship.hitFlashTimer > 0;
      const nowSec = performance.now() * 0.001;
      const blink = Math.sin(nowSec * 5.2 + (ship.body.x * 0.01)) > 0;
      const baseDrawSize =
        (HB.Sprites && HB.Sprites.HULL_DRAW_SIZE && HB.Sprites.HULL_DRAW_SIZE[ship.def.id]) || 108;
      const targetDevPx = baseDrawSize * (this._currentZoom || 1) * (this.scaleX || this.dpr || 1);
      const ovaSpr = HB.Sprites && HB.Sprites.getShipSprite(ship, 0, targetDevPx);

      if (ovaSpr) {
        const sprScale = baseDrawSize / 108;
        ctx.save();
        ctx.scale(sprScale, sprScale);
        const tScale = ship.thrustingForward ? 0.90 : 0.30;
        this._drawOVAThrusterPlume(ctx, -44, -14, 18 * tScale, 3.9, '#f4b942');
        this._drawOVAThrusterPlume(ctx, -44, 14, 18 * tScale, 3.9, '#f4b942');
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        const half = 54;
        const frHasCut = Boolean(ship.hasDetachedParts && !ship._isBlueprint);
        if (frHasCut) {
          ctx.save();
          this._applyDetachedPartsClip(ctx, ship.getHullPartLayout(), ship.detachedParts, half);
        }
        ctx.drawImage(ovaSpr.img, -half, -half, 108, 108);
        if (isFlashing) {
          this._drawAnamorphicFlare(ctx, 0, 0, 32, '#fff7ed', Math.min(0.8, ship.hitFlashTimer * 5.5));
        } else {
          ctx.fillStyle = blink ? '#ffd166' : 'rgba(255, 209, 102, 0.28)';
          ctx.beginPath();
          ctx.arc(22, -24, 2.3, 0, HB.Math.TWO_PI);
          ctx.arc(22, 24, 2.3, 0, HB.Math.TWO_PI);
          ctx.fill();
        }
        if (frHasCut) {
          ctx.restore();
          this._drawLiveDetachedCutaways(ctx, ship, half, ovaSpr.img);
        }
        ctx.restore();
        for (let i = 0; i < ship.weapons.length; i++) {
          this._drawOVATurret(ctx, ship.weapons[i], ship, isFlashing, false);
        }
        return;
      }

      // Twin industrial utility thrusters
      if (ship.thrustingForward) {
        const fLen = 14 + Math.random() * 5;
        ctx.save();
        const ys = [-11, 11];
        for (let i = 0; i < ys.length; i++) {
          ctx.fillStyle = 'rgba(244, 185, 66, 0.8)';
          ctx.beginPath();
          ctx.moveTo(-36, ys[i] - 4.2);
          ctx.lineTo(-36 - fLen, ys[i]);
          ctx.lineTo(-36, ys[i] + 4.2);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#fff5d6';
          ctx.beginPath();
          ctx.moveTo(-36, ys[i] - 2);
          ctx.lineTo(-36 - fLen * 0.55, ys[i]);
          ctx.lineTo(-36, ys[i] + 2);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // Central reinforced industrial spine & armored prow
      ctx.fillStyle = isFlashing ? '#ffffff' : '#222e40';
      ctx.strokeStyle = isFlashing ? '#ffffff' : '#9fb2c7';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(42, 0);
      ctx.lineTo(31, 13);
      ctx.lineTo(18, 15);
      ctx.lineTo(18, 22);
      ctx.lineTo(-28, 22);
      ctx.lineTo(-36, 15);
      ctx.lineTo(-36, -15);
      ctx.lineTo(-28, -22);
      ctx.lineTo(18, -22);
      ctx.lineTo(18, -15);
      ctx.lineTo(31, -13);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Twin Amber/Gold Cargo Container Pods (port & starboard)
      const podColor = isFlashing ? '#ffffff' : '#c98a2b';
      const podStroke = isFlashing ? '#ffffff' : '#ffd166';
      ctx.fillStyle = podColor;
      ctx.strokeStyle = podStroke;
      ctx.lineWidth = 1.35;
      // Port container bays
      ctx.fillRect(-23, -20, 17, 11);
      ctx.strokeRect(-23, -20, 17, 11);
      ctx.fillRect(-3, -20, 17, 11);
      ctx.strokeRect(-3, -20, 17, 11);
      // Starboard container bays
      ctx.fillRect(-23, 9, 17, 11);
      ctx.strokeRect(-23, 9, 17, 11);
      ctx.fillRect(-3, 9, 17, 11);
      ctx.strokeRect(-3, 9, 17, 11);

      // Spine bulkhead & forward armored prow chevron
      ctx.fillStyle = isFlashing ? '#ffffff' : ship.colors.trim || '#f4b942';
      ctx.beginPath();
      ctx.moveTo(40, 0);
      ctx.lineTo(27, 8);
      ctx.lineTo(31, 0);
      ctx.lineTo(27, -8);
      ctx.closePath();
      ctx.fill();

      // Forward Command Bridge
      ctx.fillStyle = isFlashing ? '#ffffff' : '#0f1928';
      ctx.strokeStyle = '#d8e6f5';
      ctx.lineWidth = 1.2;
      ctx.fillRect(15, -6, 11, 12);
      ctx.strokeRect(15, -6, 11, 12);

      // Blinking industrial navigation beacons (amber/emerald)
      if (!isFlashing) {
        ctx.fillStyle = blink ? '#ffd166' : 'rgba(255, 209, 102, 0.25)';
        ctx.beginPath();
        ctx.arc(20, -21, 2.3, 0, HB.Math.TWO_PI);
        ctx.arc(20, 21, 2.3, 0, HB.Math.TWO_PI);
        ctx.fill();

        ctx.fillStyle = !blink ? '#52e5b7' : 'rgba(82, 229, 183, 0.25)';
        ctx.beginPath();
        ctx.arc(-32, -16, 2.0, 0, HB.Math.TWO_PI);
        ctx.arc(-32, 16, 2.0, 0, HB.Math.TWO_PI);
        ctx.fill();
      }

      if (Array.isArray(ship.weapons) && ship.weapons.length > 0) {
        for (let i = 0; i < ship.weapons.length; i++) {
          this._drawOVATurret(ctx, ship.weapons[i], ship, isFlashing, false);
        }
      }
    }

    /**
     * Render 1984 OVA Hand-Inked Cel Orbiting Defense Bases & Siege Bastions:
     * - satellite (1x Fighter size): Compact cel-inked octagonal sentry + solar louver vanes + central turret
     * - outpost   (3x Corvette size): Armored hex-ring relay + dual cel emitter booms + core medium turret + flank PD
     * - bastion   (6x Frigate size): Massive cel-inked GSO fortress + dual heavy emitter pylons + dorsal Flak/Repulsor pods + flank PD
     */
    _drawOrbitalBaseHull(ctx, ship) {
      const isFlashing = ship.hitFlashTimer > 0;
      const tier = ship.def.baseTier || 'satellite';
      const isSiege = Boolean(ship.isSiegeBastion);
      const isUnionPlatform = ship.factionId === 'union' || ship.team === 'union';
      const isPlayerSiege = isSiege && ship.team === 'player';
      const failed = Boolean(ship.orbitalRail && ship.orbitalRail.failed);
      const tNow = typeof performance !== 'undefined' ? performance.now() : 0;
      const pulse = 0.65 + 0.35 * Math.sin(tNow * 0.006);
      const blink = Math.floor(tNow / 520) % 2 === 0;

      // Hand-inked 1984 OVA Octagonal Aravel Union Orbital Defense Platform
      if (isUnionPlatform && HB.Sprites && typeof HB.Sprites.getShipSprite === 'function') {
        const baseDrawSize = Math.round((ship.body.radius || 180) * 2.55);
        const targetDevPx = baseDrawSize * (this._currentZoom || 1) * (this.scaleX || this.dpr || 1);
        const uSpr = HB.Sprites.getShipSprite(ship, 0, targetDevPx);
        if (uSpr) {
          ctx.save();
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          const half = baseDrawSize * 0.5;
          ctx.drawImage(uSpr.img, -half, -half, baseDrawSize, baseDrawSize);
          if (isFlashing) {
            this._drawAnamorphicFlare(ctx, 0, 0, baseDrawSize * 0.28, '#fff7ed', Math.min(0.8, ship.hitFlashTimer * 5.0));
          }
          // Subtle central docking beacon pulse
          const hostileToPlayer = Boolean(ship._diplomacy && ship._diplomacy.unionHostileToPlayer);
          ctx.fillStyle = hostileToPlayer
            ? `rgba(239, 68, 68, ${(0.55 + pulse * 0.35).toFixed(3)})`
            : `rgba(52, 211, 153, ${(0.45 + pulse * 0.35).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(0, 0, 9, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.restore();
          // Draw active rotating turrets on top of platform sprite
          for (let i = 0; i < ship.weapons.length; i++) {
            this._drawOVATurret(ctx, ship.weapons[i], ship, isFlashing, true);
          }
          return;
        }
      }

      // Faction-matched 1984 OVA cel palettes (identical art language to our HD PNG warships!)
      const ink = '#090d16';
      const litPlate = isFlashing
        ? '#ffffff'
        : isSiege
          ? isPlayerSiege
            ? '#e3eaf3'
            : '#484f5c'
          : '#dbd8ce';
      const midPlate = isFlashing
        ? '#ffffff'
        : isSiege
          ? isPlayerSiege
            ? '#b4c5d9'
            : '#323844'
          : '#abaab4';
      const shadePlate = isFlashing
        ? '#ffffff'
        : isSiege
          ? isPlayerSiege
            ? '#6c84a3'
            : '#1e222b'
          : '#686b7a';
      const darkRecess = isFlashing
        ? '#ffffff'
        : isSiege
          ? isPlayerSiege
            ? '#1c2b42'
            : '#14171f'
          : '#26293a';
      const trimColor = isFlashing
        ? '#ffffff'
        : failed
          ? '#ff5a3c'
          : isSiege
            ? isPlayerSiege
              ? '#2563eb'
              : '#d93829'
            : '#e59a32';
      const emitterColor = isFlashing
        ? '#ffffff'
        : failed
          ? '#ff6b4a'
          : isSiege
            ? isPlayerSiege
              ? '#38bdf8'
              : '#fb7145'
            : '#c084fc';

      ctx.save();
      const baseScale =
        tier === 'bastion'
          ? (ship.body.radius || 180) / 96
          : tier === 'outpost'
            ? (ship.body.radius || 84) / 50
            : 1.0;
      if (Math.abs(baseScale - 1.0) > 0.02) {
        ctx.scale(baseScale, baseScale);
      }

      if (tier === 'bastion') {
        // --- FRIGATE-SIZED (6x) 1984 OVA GSO DEFENSE BASTION / FORTRESS SIEGE BASTION ---
        // 1. Outer heavy armored octagonal ring deck with cel shadow & bold ink contour
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * HB.Math.TWO_PI + Math.PI / 8;
          const rr = k % 2 === 0 ? 88 : 80;
          const px = Math.cos(a) * rr;
          const py = Math.sin(a) * rr;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = shadePlate;
        ctx.fill();

        // Sunlit NW cel-shaded half of octagonal deck
        if (!isFlashing) {
          ctx.save();
          ctx.clip();
          ctx.fillStyle = midPlate;
          ctx.fillRect(-95, -95, 190, 102);
          ctx.fillStyle = litPlate;
          ctx.beginPath();
          ctx.arc(-26, -26, 78, 0, HB.Math.TWO_PI);
          ctx.fill();

          // Recessed mechanical trench ring + inked radial bulkhead ribs
          ctx.strokeStyle = darkRecess;
          ctx.lineWidth = 7;
          ctx.beginPath();
          ctx.arc(0, 0, 56, 0, HB.Math.TWO_PI);
          ctx.stroke();

          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(0, 0, 60, 0, HB.Math.TWO_PI);
          ctx.arc(0, 0, 52, 0, HB.Math.TWO_PI);
          ctx.stroke();

          // Crisp radial panel seam hatching
          ctx.strokeStyle = 'rgba(9, 13, 22, 0.58)';
          ctx.lineWidth = 1.4;
          for (let k = 0; k < 8; k++) {
            const a = (k / 8) * HB.Math.TWO_PI + Math.PI / 8;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * 32, Math.sin(a) * 32);
            ctx.lineTo(Math.cos(a) * 86, Math.sin(a) * 86);
            ctx.stroke();
          }
          ctx.restore();
        }
        ctx.strokeStyle = isFlashing ? '#ffffff' : ink;
        ctx.lineWidth = isSiege ? 3.2 : 2.8;
        ctx.stroke();

        // 2. Open North/South weapon bay platforms (cel-shaded exposed flanks between spinning shields)
        ctx.fillStyle = midPlate;
        ctx.strokeStyle = isFlashing ? '#ffffff' : ink;
        ctx.lineWidth = 2.4;
        ctx.fillRect(-28, -76, 56, 152);
        if (!isFlashing) {
          ctx.fillStyle = litPlate;
          ctx.fillRect(-26, -74, 28, 148);
          ctx.fillStyle = shadePlate;
          ctx.fillRect(14, -74, 12, 148);
          // Inked deck seam grooves & caution bands
          ctx.fillStyle = trimColor;
          ctx.fillRect(-25, -72, 50, 5.5);
          ctx.fillRect(-25, 66.5, 50, 5.5);
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(-28, -36);
          ctx.lineTo(28, -36);
          ctx.moveTo(-28, 36);
          ctx.lineTo(28, 36);
          ctx.stroke();
        }
        ctx.strokeStyle = isFlashing ? '#ffffff' : ink;
        ctx.lineWidth = 2.4;
        ctx.strokeRect(-28, -76, 56, 152);

        // 3. Heavy Armored East/West Shield Projector Booms (aligned to 0 and PI spinning shield arcs!)
        ctx.fillStyle = litPlate;
        ctx.fillRect(-95, -22, 190, 44);
        if (!isFlashing) {
          ctx.fillStyle = shadePlate;
          ctx.fillRect(-95, 4, 190, 18);
          // Bold faction trim stripes along emitter pylons
          ctx.fillStyle = trimColor;
          ctx.fillRect(-84, -18, 22, 36);
          ctx.fillRect(62, -18, 22, 36);
          // Recessed cooling louvers
          ctx.fillStyle = darkRecess;
          for (let lx = -54; lx <= 42; lx += 14) {
            if (Math.abs(lx) < 24) continue;
            ctx.fillRect(lx, -13, 8, 26);
          }
        }
        ctx.strokeStyle = isFlashing ? '#ffffff' : ink;
        ctx.lineWidth = 2.6;
        ctx.strokeRect(-95, -22, 190, 44);

        // Glowing dual shield emitter dishes at +X and -X tips with subtle additive OVA film bloom
        if (ship.shieldActive && !isFlashing) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = emitterColor;
          ctx.globalAlpha = 0.34;
          ctx.beginPath();
          ctx.ellipse(92, 0, 11, 22, 0, 0, HB.Math.TWO_PI);
          ctx.ellipse(-92, 0, 11, 22, 0, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.restore();
        }
        ctx.fillStyle = emitterColor;
        ctx.globalAlpha = ship.shieldActive ? 0.96 : 0.34;
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.6;
        ctx.fillRect(88, -16, 8, 32);
        ctx.strokeRect(88, -16, 8, 32);
        ctx.fillRect(-96, -16, 8, 32);
        ctx.strokeRect(-96, -16, 8, 32);
        ctx.globalAlpha = 1;

        // 4. Central Cel-Shaded Reactor Citadel Drum
        ctx.fillStyle = midPlate;
        ctx.strokeStyle = isFlashing ? '#ffffff' : ink;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, 30, 0, HB.Math.TWO_PI);
        ctx.fill();
        if (!isFlashing) {
          ctx.fillStyle = litPlate;
          ctx.beginPath();
          ctx.arc(0, 0, 28, Math.PI * 0.9, Math.PI * 1.9);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = darkRecess;
          ctx.beginPath();
          ctx.arc(0, 0, 21, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.strokeStyle = trimColor;
          ctx.lineWidth = 2.2;
          ctx.stroke();
        }
        ctx.strokeStyle = isFlashing ? '#ffffff' : ink;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, 30, 0, HB.Math.TWO_PI);
        ctx.stroke();

        // Pulsing OVA reactor core lens + crisp specular crescent
        if (!isFlashing) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = emitterColor;
          ctx.globalAlpha = 0.28 * pulse;
          ctx.beginPath();
          ctx.arc(0, 0, 19, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.restore();

          ctx.fillStyle = emitterColor;
          ctx.globalAlpha = 0.85 + 0.15 * pulse;
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(0, 0, 12.5, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.stroke();
          ctx.globalAlpha = 1;

          ctx.fillStyle = '#fff9e6';
          ctx.beginPath();
          ctx.arc(-3.2, -3.2, 4.6, 0, HB.Math.TWO_PI);
          ctx.fill();
        }
      } else if (tier === 'outpost') {
        // --- CORVETTE-SIZED (3x) 1984 OVA MID-ORBIT AEGIS OUTPOST (r = 50) ---
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * HB.Math.TWO_PI;
          const px = Math.cos(a) * 45;
          const py = Math.sin(a) * 45;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = shadePlate;
        ctx.fill();
        if (!isFlashing) {
          ctx.save();
          ctx.clip();
          ctx.fillStyle = midPlate;
          ctx.fillRect(-48, -48, 96, 52);
          ctx.strokeStyle = 'rgba(9, 13, 22, 0.5)';
          ctx.lineWidth = 1.3;
          for (let k = 0; k < 3; k++) {
            const a = (k / 6) * HB.Math.TWO_PI;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * 45, Math.sin(a) * 45);
            ctx.lineTo(-Math.cos(a) * 45, -Math.sin(a) * 45);
            ctx.stroke();
          }
          ctx.restore();
        }
        ctx.strokeStyle = isFlashing ? '#ffffff' : ink;
        ctx.lineWidth = 2.4;
        ctx.stroke();

        // Exposed transverse weapon truss bar
        ctx.fillStyle = midPlate;
        ctx.fillRect(-14, -39, 28, 78);
        if (!isFlashing) {
          ctx.fillStyle = litPlate;
          ctx.fillRect(-13, -38, 13, 76);
          ctx.fillStyle = trimColor;
          ctx.fillRect(-13, -36, 26, 4);
          ctx.fillRect(-13, 32, 26, 4);
        }
        ctx.strokeStyle = isFlashing ? '#ffffff' : ink;
        ctx.lineWidth = 2.1;
        ctx.strokeRect(-14, -39, 28, 78);

        // Twin cel-inked Shield Emitter Booms aligned to 0 and PI
        ctx.fillStyle = litPlate;
        ctx.fillRect(-51, -13, 102, 26);
        if (!isFlashing) {
          ctx.fillStyle = shadePlate;
          ctx.fillRect(-51, 2, 102, 11);
          ctx.fillStyle = trimColor;
          ctx.fillRect(-44, -11, 11, 22);
          ctx.fillRect(33, -11, 11, 22);
        }
        ctx.strokeStyle = isFlashing ? '#ffffff' : ink;
        ctx.lineWidth = 2.2;
        ctx.strokeRect(-51, -13, 102, 26);

        ctx.fillStyle = emitterColor;
        ctx.globalAlpha = ship.shieldActive ? 0.94 : 0.32;
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.4;
        ctx.fillRect(46, -10, 6, 20);
        ctx.strokeRect(46, -10, 6, 20);
        ctx.fillRect(-52, -10, 6, 20);
        ctx.strokeRect(-52, -10, 6, 20);
        ctx.globalAlpha = 1;

        // Central armored turret drum
        ctx.fillStyle = darkRecess;
        ctx.strokeStyle = isFlashing ? '#ffffff' : ink;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, 17, 0, HB.Math.TWO_PI);
        ctx.fill();
        ctx.stroke();
        if (!isFlashing) {
          ctx.strokeStyle = trimColor;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(0, 0, 14, 0, HB.Math.TWO_PI);
          ctx.stroke();
        }
      } else {
        // --- FIGHTER-SIZED (1x) 1984 OVA LOW-ORBIT SENTINEL SATELLITE (r = 22) ---
        // Deep-blue solar/radiator vane panels with hand-inked cell grids
        ctx.fillStyle = isFlashing ? '#ffffff' : '#254a78';
        ctx.strokeStyle = isFlashing ? '#ffffff' : ink;
        ctx.lineWidth = 1.8;
        ctx.fillRect(-6, -23, 12, 46);
        if (!isFlashing) {
          ctx.fillStyle = '#3b73b5';
          ctx.fillRect(-5, -22, 5.5, 44);
          ctx.strokeStyle = 'rgba(9, 13, 22, 0.65)';
          ctx.lineWidth = 1.0;
          for (let vy = -16; vy <= 16; vy += 8) {
            ctx.beginPath();
            ctx.moveTo(-6, vy);
            ctx.lineTo(6, vy);
            ctx.stroke();
          }
        }
        ctx.strokeStyle = isFlashing ? '#ffffff' : ink;
        ctx.lineWidth = 1.8;
        ctx.strokeRect(-6, -23, 12, 46);

        // Hand-inked cel-shaded octagonal armored sentry chassis
        ctx.beginPath();
        ctx.moveTo(21, -5.5);
        ctx.lineTo(21, 5.5);
        ctx.lineTo(9, 13.5);
        ctx.lineTo(-9, 13.5);
        ctx.lineTo(-21, 5.5);
        ctx.lineTo(-21, -5.5);
        ctx.lineTo(-9, -13.5);
        ctx.lineTo(9, -13.5);
        ctx.closePath();
        ctx.fillStyle = litPlate;
        ctx.fill();
        if (!isFlashing) {
          ctx.fillStyle = shadePlate;
          ctx.beginPath();
          ctx.moveTo(21, 0);
          ctx.lineTo(21, 5.5);
          ctx.lineTo(9, 13.5);
          ctx.lineTo(-9, 13.5);
          ctx.lineTo(-21, 5.5);
          ctx.lineTo(-21, 0);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = trimColor;
          ctx.fillRect(-15, -4, 4, 8);
          ctx.fillRect(11, -4, 4, 8);
        }
        ctx.strokeStyle = isFlashing ? '#ffffff' : ink;
        ctx.lineWidth = 2.0;
        ctx.stroke();

        ctx.fillStyle = emitterColor;
        ctx.globalAlpha = ship.shieldActive ? 0.94 : 0.32;
        ctx.fillRect(19, -5, 3.5, 10);
        ctx.fillRect(-22.5, -5, 3.5, 10);
        ctx.globalAlpha = 1;
      }

      // Blinking orbital navigation strobes
      if (!isFlashing && tier !== 'satellite') {
        const bOff = tier === 'bastion' ? 72 : 35;
        ctx.fillStyle = blink ? trimColor : 'rgba(255, 255, 255, 0.18)';
        ctx.beginPath();
        ctx.arc(0, -bOff, 2.8, 0, HB.Math.TWO_PI);
        ctx.arc(0, bOff, 2.8, 0, HB.Math.TWO_PI);
        ctx.fill();
      }

      if (isFlashing) {
        this._drawAnamorphicFlare(
          ctx,
          0,
          0,
          tier === 'bastion' ? 68 : tier === 'outpost' ? 40 : 24,
          '#fff7ed',
          Math.min(0.75, ship.hitFlashTimer * 5.0)
        );
      }

      ctx.restore();

      // Rotating Base Turrets (1984 OVA hand-inked cel turrets at exact mount coordinates!)
      for (let i = 0; i < ship.weapons.length; i++) {
        this._drawOVATurret(ctx, ship.weapons[i], ship, isFlashing, true);
      }
    }

    _drawWorldMiniBars(ctx, ship, camera) {
      if (ship.team !== 'player' && typeof ship.isCloakedFrom === 'function' && ship.isCloakedFrom('player')) {
        return;
      }
      const isFighterClass = ship.def && ship.def.shipClass === 'Fighter';
      if (isFighterClass && !ship.isPlayer && camera && camera.zoom < 0.24 && ship.hull >= ship.maxHull * 0.99) {
        return;
      }
      const invZoom = 1 / Math.max(camera.zoom, 0.24);
      const isCruiser = ship.def.shipClass === 'Cruiser';
      const isDestroyer = ship.def.shipClass === 'Destroyer';
      const isFrigate = ship.def.shipClass === 'Frigate' || ship.def.shipClass === 'Bastion';
      const isCorvette = ship.def.shipClass === 'Corvette' || ship.def.shipClass === 'Outpost';
      const isBomber = ship.def.shipClass === 'Bomber';
      const isFreighter = Boolean(ship.isFreighter);
      const isSiege = Boolean(ship.isSiegeBastion);
      const isBase = Boolean(ship.isOrbitalBase);
      const barW =
        (isSiege ? 124 : isCruiser ? 114 : isDestroyer ? 92 : isFrigate ? 74 : isCorvette ? 48 : isFreighter ? 46 : isBomber ? 28 : 20) * invZoom;
      const barH = (isSiege || isCruiser ? 6 : isDestroyer || isFrigate ? 5 : isCorvette || isFreighter ? 4 : 3) * invZoom;
      const yOffset = -((ship.def.shieldRadius || ship.body.radius + 8) + (isCruiser || isSiege || isDestroyer || isFrigate ? 18 : 13) * invZoom);
      const x = ship.body.x - barW * 0.5;
      const y = ship.body.y + yOffset;

      ctx.save();
      // Pulsing tactical objective perimeter ring + header callout on Fortress Siege Bastion
      if (isSiege) {
        const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.005);
        const isAllyBastion = ship.team === 'player';
        const ringR = (ship.def.shieldRadius || 146) + 22;
        ctx.strokeStyle = isAllyBastion
          ? `rgba(76, 201, 240, ${(0.28 + pulse * 0.25).toFixed(3)})`
          : `rgba(255, 112, 67, ${(0.34 + pulse * 0.3).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.8, 2.2 * invZoom);
        ctx.setLineDash([14 * invZoom, 10 * invZoom]);
        ctx.beginPath();
        ctx.arc(ship.body.x, ship.body.y, ringR, 0, HB.Math.TWO_PI);
        ctx.stroke();
        ctx.setLineDash([]);

        const tagText = isAllyBastion ? `DEFEND · ${ship.name}` : `OBJECTIVE · ${ship.name}`;
        ctx.font = `800 ${Math.round(10.5 * Math.min(invZoom, 1.8))}px ui-monospace, Menlo, Consolas, monospace`;
        ctx.textAlign = 'center';
        ctx.fillStyle = isAllyBastion ? '#8ce8ff' : '#ffab91';
        ctx.fillText(tagText, ship.body.x, y - 7 * Math.min(invZoom, 1.8));
      }

      // Aravel Union Orbital Defense Platform territorial exclusion ring & standing tag (skip small belt clearing buoys)
      const isUnion = ship.team === 'union';
      if (isUnion && isBase && !ship.isBeltSatellite) {
        const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.005);
        const dip = ship._diplomacy || {};
        const hostileToPlayer = Boolean(dip.unionHostileToPlayer);
        const warnToPlayer = Boolean(dip.unionWarnPlayer);
        const perimR = (dip.unionPerimeterRadius || 460);
        ctx.strokeStyle = hostileToPlayer
          ? `rgba(239, 68, 68, ${(0.32 + pulse * 0.25).toFixed(3)})`
          : warnToPlayer
            ? `rgba(245, 158, 11, ${(0.36 + pulse * 0.30).toFixed(3)})`
            : `rgba(52, 211, 153, ${(0.22 + pulse * 0.14).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.6, 2.0 * invZoom);
        ctx.setLineDash([16 * invZoom, 12 * invZoom]);
        ctx.beginPath();
        ctx.arc(ship.body.x, ship.body.y, perimR, 0, HB.Math.TWO_PI);
        ctx.stroke();
        ctx.setLineDash([]);

        const uTag = hostileToPlayer
          ? `ARAVEL UNION · HOSTILE`
          : warnToPlayer
            ? `ARAVEL UNION · LEAVE PERIMETER`
            : `ARAVEL UNION · NEUTRAL TERRITORY`;
        ctx.font = `800 ${Math.round(10 * Math.min(invZoom, 1.8))}px ui-monospace, Menlo, Consolas, monospace`;
        ctx.textAlign = 'center';
        ctx.fillStyle = hostileToPlayer ? '#fca5a5' : warnToPlayer ? '#fde68a' : '#6ee7b7';
        ctx.fillText(uTag, ship.body.x, y - 7 * Math.min(invZoom, 1.8));
      }

      ctx.fillStyle = 'rgba(7, 11, 18, 0.84)';
      ctx.fillRect(x - 1 * invZoom, y - 1 * invZoom, barW + 2 * invZoom, barH + (isFreighter ? 2 : 5) * invZoom);

      const hullPct = HB.Math.clamp(ship.hull / ship.maxHull, 0, 1);
      const drainPct = HB.Math.clamp(
        (ship.hullDrainVisual !== undefined ? ship.hullDrainVisual : ship.hull) / ship.maxHull,
        hullPct,
        1
      );
      if (drainPct > hullPct + 0.004) {
        ctx.fillStyle = '#fff5e0';
        ctx.fillRect(x + barW * hullPct, y, barW * (drainPct - hullPct), barH);
      }

      ctx.fillStyle = isFreighter
        ? '#f4b942'
        : isUnion
          ? ship._diplomacy && ship._diplomacy.unionHostileToPlayer
            ? '#f97316'
            : '#34d399'
          : isBase && !isSiege
            ? '#ffb347'
            : ship.team === 'player'
              ? '#52e5b7'
              : '#ef5350';
      ctx.fillRect(x, y, barW * hullPct, barH);

      // Crisp LoL-style segmented HP tick notches on Corvettes, Frigates, Cruisers & Siege Bastions
      if (isCorvette || isFrigate || isCruiser || isSiege) {
        const notches = isSiege || isCruiser ? 8 : isFrigate ? 6 : 4;
        ctx.fillStyle = 'rgba(7, 11, 18, 0.65)';
        const tickW = Math.max(1.0, 1.0 * invZoom);
        for (let ni = 1; ni < notches; ni++) {
          ctx.fillRect(x + (barW * ni) / notches - tickW * 0.5, y, tickW, barH);
        }
      }

      if (!isFreighter) {
        const energyPct = HB.Math.clamp(ship.energy / ship.maxEnergy, 0, 1);
        ctx.fillStyle = isSiege
          ? ship.team === 'player'
            ? '#4cc9f0'
            : '#ff9442'
          : isUnion
            ? '#6ee7b7'
            : isBase
              ? '#c084fc'
              : '#f4b942';
        ctx.fillRect(x, y + barH + 1 * invZoom, barW * energyPct, 2 * invZoom);
      }

      // Crisp OVERHEAT status pill above any ship currently venting thermal overload
      if (ship.overheated && !isBase && !isFreighter) {
        const flash = 0.65 + 0.35 * Math.sin(performance.now() * 0.018);
        ctx.font = `800 ${Math.round(9 * Math.min(invZoom, 1.6))}px ui-monospace, Menlo, Consolas, monospace`;
        ctx.textAlign = 'center';
        ctx.fillStyle = `rgba(255, 138, 76, ${flash.toFixed(3)})`;
        ctx.fillText('OVERHEAT', ship.body.x, y - 5 * Math.min(invZoom, 1.6));
      }
      ctx.restore();
    }

    /** 1984 OVA crisp 4-point optical lens glint (clean tapered diamond spikes + bright jewel core) */
    _drawOVAOpticalGlint(ctx, x, y, len, halfW, outerCol, coreCol, rot) {
      ctx.save();
      ctx.translate(x, y);
      if (rot) ctx.rotate(rot);
      const drawStar = (l, w, col) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(l, 0);
        ctx.lineTo(w * 0.46, w * 0.46);
        ctx.lineTo(0, l * 0.72);
        ctx.lineTo(-w * 0.46, w * 0.46);
        ctx.lineTo(-l, 0);
        ctx.lineTo(-w * 0.46, -w * 0.46);
        ctx.lineTo(0, -l * 0.72);
        ctx.lineTo(w * 0.46, -w * 0.46);
        ctx.closePath();
        ctx.fill();
      };
      drawStar(len, halfW, outerCol || '#ffffff');
      drawStar(len * 0.56, halfW * 0.52, coreCol || '#ffffff');
      ctx.restore();
    }

    _drawProjectiles(ctx, projectiles) {
      for (let i = 0; i < projectiles.length; i++) {
        const p = projectiles[i];
        if (!p.alive) continue;
        const w = p.weapon;
        const vs =
          typeof HB.getWeaponVisualScale === 'function' ? HB.getWeaponVisualScale(p.owner, w) : 1.0;

        // 1. Contrails & tracer ribbons
        if (p.trail.length > 1) {
          ctx.save();
          if (w.trailStyle === 'swarm') {
            // Class 1 — Interceptor Missiles: razor-thin ice-cyan/silver vapor thread (zero heavy smoke!)
            this._drawTaperedRibbon(ctx, p.trail, p.x, p.y, 1.05 * vs, 'rgba(125, 211, 252, 0.56)', 'rgba(56, 189, 248, 0)', false);
            this._drawTaperedRibbon(ctx, p.trail.slice(-5), p.x, p.y, 0.85 * vs, 'rgba(224, 247, 255, 0.90)', 'rgba(56, 189, 248, 0)', true);
          } else if (w.trailStyle === 'rocket') {
            // Class 2 — Assault Rockets: unmistakable 2-stage contrast (dim wispy cold-drop -> blazing gold-amber straight booster smoke!)
            if (p.ignited) {
              this._drawTaperedRibbon(ctx, p.trail, p.x, p.y, 3.0 * vs, 'rgba(253, 230, 138, 0.44)', 'rgba(251, 191, 36, 0)', false);
              this._drawTaperedRibbon(ctx, p.trail.slice(-10), p.x, p.y, 2.35 * vs, 'rgba(251, 191, 36, 0.86)', 'rgba(245, 158, 11, 0)', true);
              this._drawTaperedRibbon(ctx, p.trail.slice(-5), p.x, p.y, 1.2 * vs, 'rgba(255, 251, 224, 0.96)', 'rgba(253, 224, 71, 0)', true);
            } else {
              // Stage-1 cold drop: faint slate-grey venting wisp so Stage-2 ignition pops dramatically!
              this._drawTaperedRibbon(ctx, p.trail, p.x, p.y, 1.15 * vs, 'rgba(160, 178, 198, 0.24)', 'rgba(140, 160, 182, 0)', false);
            }
          } else if (w.trailStyle === 'torpedo') {
            // Bold tapered amber-white Siege Torpedo booster ribbon
            const tSc = Math.min(vs, 1.85);
            this._drawTaperedRibbon(
              ctx,
              p.trail,
              p.x,
              p.y,
              (p.ignited ? 3.2 : 1.6) * tSc,
              p.ignited ? 'rgba(255, 148, 76, 0.56)' : 'rgba(190, 206, 222, 0.28)',
              p.ignited ? 'rgba(255, 100, 44, 0)' : 'rgba(165, 185, 204, 0)',
              Boolean(p.ignited)
            );
            if (p.ignited) {
              this._drawTaperedRibbon(ctx, p.trail.slice(-6), p.x, p.y, 1.5 * tSc, 'rgba(255, 248, 216, 0.90)', 'rgba(255, 165, 84, 0)', true);
            }
          } else if (w.trailStyle === 'mlrs' || w.trailStyle === 'breacher') {
            // Clean tapered silver-orange MLRS / Breacher barrage ribbon
            this._drawTaperedRibbon(ctx, p.trail, p.x, p.y, (w.trailStyle === 'breacher' ? 2.3 : 1.85) * vs, 'rgba(242, 232, 218, 0.50)', 'rgba(220, 210, 198, 0)', false);
            if (p.ignited) {
              this._drawTaperedRibbon(ctx, p.trail.slice(-5), p.x, p.y, (w.trailStyle === 'breacher' ? 1.5 : 1.1) * vs, 'rgba(255, 168, 86, 0.84)', 'rgba(255, 128, 56, 0)', true);
            }
          } else if (w.trailStyle === 'flanker') {
            // Class 3 — Pincer Cruise Missiles: thick billowing ivory-grey curling Macross smoke + fiery crimson-orange nozzle flare!
            const fSc = Math.min(vs, 1.65);
            this._drawTaperedRibbon(ctx, p.trail, p.x, p.y, 5.0 * fSc, 'rgba(148, 163, 184, 0.34)', 'rgba(148, 163, 184, 0)', false);
            this._drawTaperedRibbon(ctx, p.trail, p.x, p.y, 2.9 * fSc, 'rgba(248, 250, 252, 0.84)', 'rgba(226, 232, 240, 0)', false);
            if (p.ignited) {
              this._drawTaperedRibbon(ctx, p.trail.slice(-11), p.x, p.y, 2.4 * fSc, 'rgba(255, 82, 50, 0.94)', 'rgba(239, 68, 68, 0)', true);
              this._drawTaperedRibbon(ctx, p.trail.slice(-5), p.x, p.y, 1.15 * fSc, 'rgba(255, 238, 224, 0.98)', 'rgba(255, 122, 68, 0)', true);
            }
          } else if (w.trailStyle === 'plasma_jet') {
            // Superheated emerald-teal Plasma Torch wake
            this._drawTaperedRibbon(ctx, p.trail, p.x, p.y, 3.8 * vs, 'rgba(43, 228, 200, 0.72)', 'rgba(16, 185, 129, 0)', true);
            this._drawTaperedRibbon(ctx, p.trail.slice(-5), p.x, p.y, 1.9 * vs, 'rgba(236, 255, 251, 0.94)', 'rgba(43, 228, 200, 0)', true);
          } else if (w.trailStyle === 'shield_disruptor') {
            // Electric resonant cyan-white phase pulse wake
            this._drawTaperedRibbon(ctx, p.trail, p.x, p.y, 4.2 * vs, 'rgba(34, 211, 238, 0.66)', 'rgba(34, 211, 238, 0)', true);
            this._drawTaperedRibbon(ctx, p.trail.slice(-5), p.x, p.y, 2.0 * vs, 'rgba(236, 254, 255, 0.92)', 'rgba(56, 189, 248, 0)', true);
          } else if (w.trailStyle === 'macross') {
            // Capital Pincer Cruise (Missile Storm — 32× 360° VLS): oversized billowing ivory-grey cruise smoke + fiery crimson-orange nozzle flare!
            this._drawTaperedRibbon(ctx, p.trail, p.x, p.y, 9.4, 'rgba(148, 163, 184, 0.36)', 'rgba(148, 163, 184, 0)', false);
            this._drawTaperedRibbon(ctx, p.trail, p.x, p.y, 5.4, 'rgba(248, 250, 252, 0.88)', 'rgba(226, 232, 240, 0)', false);
            if (p.ignited) {
              this._drawTaperedRibbon(ctx, p.trail.slice(-11), p.x, p.y, 4.4, 'rgba(255, 82, 50, 0.95)', 'rgba(239, 68, 68, 0)', true);
              this._drawTaperedRibbon(ctx, p.trail.slice(-5), p.x, p.y, 2.0, 'rgba(255, 240, 224, 0.98)', 'rgba(255, 122, 68, 0)', true);
            }
          } else if (w.trailStyle === 'plasma_torpedo') {
            // Colossal SFB emerald-cyan solar plasma sun wake (scales with live warhead energy!)
            const pMult = typeof p.getPlasmaEnergyMult === 'function' ? p.getPlasmaEnergyMult() : 1.0;
            const hw = Math.max(10, (p.radius || 32) * (0.72 + 0.32 * pMult));
            this._drawTaperedRibbon(ctx, p.trail, p.x, p.y, hw, `rgba(52, 245, 197, ${(0.42 + 0.34 * pMult).toFixed(3)})`, 'rgba(16, 185, 129, 0)', true);
            this._drawTaperedRibbon(ctx, p.trail.slice(-7), p.x, p.y, hw * 0.45, 'rgba(240, 255, 250, 0.92)', 'rgba(52, 245, 197, 0)', true);
          } else if (w.trailStyle === 'photon_torpedo') {
            // Iconic Star Trek blazing crimson-red photon torpedo wake + molten rose-white core streak
            const hw = Math.max(18, (w.projectileRadius || 44) * 0.62);
            this._drawTaperedRibbon(ctx, p.trail, p.x, p.y, hw, 'rgba(235, 22, 48, 0.80)', 'rgba(180, 12, 32, 0)', true);
            this._drawTaperedRibbon(ctx, p.trail.slice(-8), p.x, p.y, hw * 0.44, 'rgba(255, 210, 218, 0.96)', 'rgba(255, 48, 76, 0)', true);
          } else if (w.trailStyle === 'hellbore') {
            // Blazing Hydran crimson-gold enveloping fusion comet tail
            this._drawTaperedRibbon(ctx, p.trail, p.x, p.y, 22, 'rgba(255, 76, 98, 0.78)', 'rgba(255, 62, 72, 0)', true);
            this._drawTaperedRibbon(ctx, p.trail.slice(-7), p.x, p.y, 9.5, 'rgba(255, 238, 178, 0.96)', 'rgba(255, 148, 72, 0)', true);
          } else if (w.trailStyle === 'rail') {
            // Hypervelocity electromagnetic silver-white & pale-blue Railgun / Heavy Railgun ionized wake
            const hw = Math.max(4.8, (w.projectileRadius || 6) * 1.18) * vs;
            this._drawTaperedRibbon(ctx, p.trail, p.x, p.y, hw, 'rgba(147, 197, 253, 0.82)', 'rgba(59, 130, 246, 0)', true);
            this._drawTaperedRibbon(ctx, p.trail.slice(-9), p.x, p.y, hw * 0.46, 'rgba(248, 252, 255, 0.98)', 'rgba(186, 230, 253, 0)', true);
          } else if (w.trailStyle === 'twin_cannon') {
            // Heavy naval artillery golden-amber tracer ribbon
            const hw = Math.max(4.2, (w.projectileRadius || 5) * 1.15) * vs;
            this._drawTaperedRibbon(ctx, p.trail, p.x, p.y, hw, 'rgba(251, 176, 48, 0.74)', 'rgba(249, 115, 22, 0)', true);
            this._drawTaperedRibbon(ctx, p.trail.slice(-6), p.x, p.y, hw * 0.46, 'rgba(255, 248, 214, 0.94)', 'rgba(251, 191, 36, 0)', true);
          } else if (w.trailStyle === 'plasma_bolt') {
            // Menacing luminous emerald-teal Plasma Bolt spear ribbon
            const hw = Math.max(5.2, (w.projectileRadius || 5.8) * 1.45) * vs;
            this._drawTaperedRibbon(ctx, p.trail, p.x, p.y, hw, 'rgba(43, 228, 200, 0.84)', 'rgba(16, 185, 129, 0)', true);
            this._drawTaperedRibbon(ctx, p.trail.slice(-7), p.x, p.y, hw * 0.48, 'rgba(236, 255, 251, 0.96)', 'rgba(43, 228, 200, 0)', true);
          } else if (w.trailStyle === 'rotary') {
            // Heavy Autocannon: naval Phalanx / Expanse PDC 1-in-3 tracer cadence!
            const isHotTracer = Math.floor((p.swirlPhase || 0) * 10) % 3 === 0;
            const hw = Math.max(2.6, (w.projectileRadius || 3.5) * (isHotTracer ? 1.15 : 0.72)) * vs;
            if (isHotTracer) {
              this._drawTaperedRibbon(ctx, p.trail, p.x, p.y, hw, 'rgba(255, 124, 36, 0.88)', 'rgba(234, 88, 12, 0)', true);
              this._drawTaperedRibbon(ctx, p.trail.slice(-5), p.x, p.y, hw * 0.46, 'rgba(255, 248, 210, 0.96)', 'rgba(255, 130, 42, 0)', true);
            } else {
              this._drawTaperedRibbon(ctx, p.trail.slice(-6), p.x, p.y, hw, 'rgba(148, 163, 184, 0.42)', 'rgba(100, 116, 139, 0)', false);
            }
          } else if (w.trailStyle === 'ballistic') {
            // Autocannon (Small LMB): crisp ultra-slender pale-gold gunpod needle streak
            const hw = 1.35 * vs;
            this._drawTaperedRibbon(ctx, p.trail.slice(-6), p.x, p.y, hw, 'rgba(255, 206, 108, 0.54)', 'rgba(255, 184, 77, 0)', true);
            this._drawTaperedRibbon(ctx, p.trail.slice(-4), p.x, p.y, hw * 0.48, 'rgba(255, 250, 228, 0.88)', 'rgba(255, 214, 128, 0)', true);
          } else if (w.trailStyle === 'shrapnel') {
            // Shrapnel Cannon (Small LMB): short smoky gunsmoke wisp + hot ember-orange spark tail
            const hw = 2.0 * vs;
            this._drawTaperedRibbon(ctx, p.trail, p.x, p.y, hw * 1.15, 'rgba(148, 163, 184, 0.34)', 'rgba(100, 116, 139, 0)', false);
            this._drawTaperedRibbon(ctx, p.trail.slice(-5), p.x, p.y, hw * 0.72, 'rgba(249, 115, 22, 0.82)', 'rgba(234, 88, 12, 0)', true);
          } else if (w.trailStyle === 'orb' || w.trailStyle === 'mortar') {
            // Smooth glowing emerald-teal plasma wake ribbon
            const rgb = '43, 228, 200';
            const hw = Math.max(2.4, (w.projectileRadius || 4) * (w.trailStyle === 'orb' ? 0.55 : 0.78)) * vs;
            this._drawTaperedRibbon(ctx, p.trail, p.x, p.y, hw, `rgba(${rgb}, 0.66)`, `rgba(${rgb}, 0)`, true);
            this._drawTaperedRibbon(ctx, p.trail.slice(-5), p.x, p.y, hw * 0.48, 'rgba(236, 255, 251, 0.90)', `rgba(${rgb}, 0)`, true);
          } else if (w.trailStyle === 'plasma' && !w.isIon) {
            // Sleek tapered emerald-teal turbolaser ribbon (Plasma Cannon & Plasma Battery)
            const hw = (w.mountSize === 'small' ? 2.0 : 4.6) * vs;
            this._drawTaperedRibbon(ctx, p.trail, p.x, p.y, hw, 'rgba(43, 228, 200, 0.78)', 'rgba(16, 185, 129, 0)', true);
            this._drawTaperedRibbon(ctx, p.trail.slice(-6), p.x, p.y, hw * 0.46, 'rgba(236, 255, 251, 0.94)', 'rgba(43, 228, 200, 0)', true);
          } else {
            ctx.strokeStyle = w.glowColor;
            ctx.lineWidth = w.projectileRadius * (w.mountSize === 'small' ? 0.92 : 1.25) * vs;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(p.trail[0].x, p.trail[0].y);
            for (let t = 1; t < p.trail.length; t++) {
              ctx.lineTo(p.trail[t].x, p.trail[t].y);
            }
            ctx.lineTo(p.x, p.y);
            ctx.stroke();
          }
          ctx.restore();
        }

        // 2. Projectile body silhouettes (scaled proportionally for Medium warship calibers!)
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        if (vs > 1.01 && w.trailStyle !== 'mine') {
          const bodySc = w.trailStyle === 'torpedo' ? Math.min(vs, 1.85) : vs;
          ctx.scale(bodySc, bodySc);
        }

        if (w.trailStyle === 'rail') {
          // Hypervelocity Electromagnetic Silver-Blue Railgun / Heavy Railgun Lance + crisp double Mach shock-cones
          const isLargeRail = w.mountSize === 'large' || (w.projectileRadius || 0) >= 12;
          const len = w.projectileLength * (isLargeRail ? 1.32 : 1.22);
          const rad = w.projectileRadius * (isLargeRail ? 1.38 : 1.28);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const rg = ctx.createRadialGradient(len * 0.1, 0, 1, 0, 0, len * 0.82);
          rg.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
          rg.addColorStop(0.38, 'rgba(186, 230, 253, 0.78)');
          rg.addColorStop(0.75, 'rgba(96, 165, 250, 0.34)');
          rg.addColorStop(1, 'rgba(59, 130, 246, 0)');
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.ellipse(0, 0, len * 0.88, rad * 2.45, 0, 0, HB.Math.TWO_PI);
          ctx.fill();

          // Crisp swept hypersonic Mach chevrons (double shock cone for capital Heavy Railgun!)
          ctx.strokeStyle = 'rgba(224, 242, 254, 0.95)';
          ctx.lineWidth = isLargeRail ? 3.2 : 2.0;
          ctx.beginPath();
          ctx.moveTo(len * 0.66, 0);
          ctx.lineTo(-len * 0.22, rad * 2.15);
          ctx.moveTo(len * 0.66, 0);
          ctx.lineTo(-len * 0.22, -rad * 2.15);
          if (isLargeRail) {
            ctx.moveTo(len * 0.28, 0);
            ctx.lineTo(-len * 0.56, rad * 2.5);
            ctx.moveTo(len * 0.28, 0);
            ctx.lineTo(-len * 0.56, -rad * 2.5);
          }
          ctx.stroke();
          ctx.restore();

          ctx.fillStyle = '#bae6fd';
          ctx.strokeStyle = '#090d16';
          ctx.lineWidth = isLargeRail ? 2.0 : 1.2;
          ctx.beginPath();
          ctx.moveTo(len * 0.66, 0);
          ctx.lineTo(-len * 0.50, rad * 0.96);
          ctx.lineTo(-len * 0.34, 0);
          ctx.lineTo(-len * 0.50, -rad * 0.96);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#ffffff';
          const coreH = Math.max(3.8, rad * 0.44);
          ctx.fillRect(-len * 0.32, -coreH * 0.5, len * 0.92, coreH);

          // Crisp 1984 OVA 4-point electromagnetic nose glint
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          this._drawOVAOpticalGlint(
            ctx,
            len * 0.58,
            0,
            isLargeRail ? len * 0.62 : len * 0.52,
            isLargeRail ? rad * 0.46 : rad * 0.40,
            '#bae6fd',
            '#ffffff',
            0
          );
          ctx.restore();
        } else if (w.trailStyle === 'swarm') {
          // Class 1 — Interceptor Missiles: sleek ice-cyan & silver needle dart with cyan seeker & bright tail spark (zero distracting diamond box!)
          const halfL = (w.projectileLength || 15) * 0.56;
          const rW = (w.projectileRadius || 3.4) * 0.52;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = 'rgba(56, 189, 248, 0.42)';
          ctx.beginPath();
          ctx.arc(-halfL * 0.65, 0, (w.projectileRadius || 3.4) * 1.45, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.restore();

          // Razor-sleek silver-white needle body + crisp dark ink outline
          ctx.fillStyle = '#f0f9ff';
          ctx.strokeStyle = '#082032';
          ctx.lineWidth = 1.05;
          ctx.beginPath();
          ctx.moveTo(halfL * 1.15, 0);
          ctx.lineTo(0, rW);
          ctx.lineTo(-halfL * 0.85, rW * 1.85);
          ctx.lineTo(-halfL * 0.52, 0);
          ctx.lineTo(-halfL * 0.85, -rW * 1.85);
          ctx.lineTo(0, -rW);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Luminous ice-cyan warhead tip
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.moveTo(halfL * 1.15, 0);
          ctx.lineTo(halfL * 0.28, rW * 0.85);
          ctx.lineTo(halfL * 0.28, -rW * 0.85);
          ctx.closePath();
          ctx.fill();

          // Crisp white-cyan ion engine pinpoint
          ctx.fillStyle = '#e0f7ff';
          ctx.beginPath();
          ctx.arc(-halfL * 0.68, 0, 1.55, 0, HB.Math.TWO_PI);
          ctx.fill();
        } else if (w.trailStyle === 'rocket') {
          // Class 2 — Assault Rockets: chunky gunmetal 2-stage HE pod with bright gold warhead collar (dim cold-drop -> roaring golden booster!)
          const isSmallRocket = w.mountSize === 'small';
          const halfL = (w.projectileLength || 19) * 0.54;
          const bodyW = isSmallRocket ? Math.max(3.1, Math.min(3.5, (w.projectileRadius || 4.2) * 0.78)) : 4.5;

          if (p.ignited) {
            // Stage 2 ignited: bright radial gold-amber booster bloom + roaring thruster plume
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            const bGrad = ctx.createRadialGradient(-halfL - 1.5, 0, 0.7, -halfL - 1.5, 0, bodyW * 3.2);
            bGrad.addColorStop(0, 'rgba(255, 252, 224, 0.92)');
            bGrad.addColorStop(0.4, 'rgba(251, 191, 36, 0.56)');
            bGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
            ctx.fillStyle = bGrad;
            ctx.beginPath();
            ctx.arc(-halfL - 1.5, 0, bodyW * 3.2, 0, HB.Math.TWO_PI);
            ctx.fill();
            ctx.restore();

            this._drawOVAThrusterPlume(
              ctx,
              -halfL,
              0,
              isSmallRocket ? 15 + Math.random() * 5 : 22 + Math.random() * 8,
              isSmallRocket ? 2.9 : 4.0,
              '#fbbf24'
            );
          } else {
            // Stage 1 cold-drop: subtle pilot ember spark before Stage-2 ignition kick
            ctx.fillStyle = 'rgba(251, 191, 36, 0.58)';
            ctx.beginPath();
            ctx.arc(-halfL - 1.2, 0, isSmallRocket ? 1.4 : 2.1, 0, HB.Math.TWO_PI);
            ctx.fill();
          }

          // Stubby squared rocket pod tail fins (gunmetal)
          ctx.fillStyle = '#475569';
          ctx.strokeStyle = '#090d16';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(-halfL + 5.5, bodyW * 0.65);
          ctx.lineTo(-halfL - 0.5, bodyW * 1.75);
          ctx.lineTo(-halfL - 1.8, bodyW * 0.68);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(-halfL + 5.5, -bodyW * 0.65);
          ctx.lineTo(-halfL - 0.5, -bodyW * 1.75);
          ctx.lineTo(-halfL - 1.8, -bodyW * 0.68);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Chunky dark gunmetal 2-tone armored rocket casing (contrasts clearly against white Pincer Cruise!)
          ctx.fillStyle = '#94a3b8';
          ctx.strokeStyle = '#090d16';
          ctx.lineWidth = 1.45;
          ctx.beginPath();
          ctx.moveTo(halfL, 0);
          ctx.lineTo(halfL * 0.36, bodyW);
          ctx.lineTo(-halfL, bodyW * 0.90);
          ctx.lineTo(-halfL, -bodyW * 0.90);
          ctx.lineTo(halfL * 0.36, -bodyW);
          ctx.closePath();
          ctx.fill();
          ctx.save();
          ctx.clip();
          ctx.fillStyle = '#475569';
          ctx.fillRect(-halfL - 1, 0, halfL * 2.2, bodyW + 1);
          ctx.restore();
          ctx.stroke();

          // Bold amber-gold HE warhead cone & hazard collar band (hotter orange-gold thermite band on Thermite Assault Rockets!)
          const isThermite = (w.quadBurnDamage || 0) > 0;
          ctx.fillStyle = isThermite ? '#ff7a2b' : '#fbbf24';
          ctx.beginPath();
          ctx.moveTo(halfL + 1, 0);
          ctx.lineTo(halfL * 0.32, bodyW * 0.96);
          ctx.lineTo(halfL * 0.32, -bodyW * 0.96);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = isThermite ? '#fbbf24' : '#fef08a';
          ctx.fillRect(-1.5, -bodyW * 0.84, isThermite ? 3.4 : 2.8, bodyW * 1.68);
          ctx.stroke();
          if (isThermite) {
            ctx.fillStyle = '#fff7ed';
            ctx.beginPath();
            ctx.arc(halfL * 0.65, 0, 1.5, 0, HB.Math.TWO_PI);
            ctx.fill();
          }
        } else if (w.trailStyle === 'shrapnel') {
          // Shrapnel Cannon: chunky jagged dark-steel flechette shard with incandescent red-orange superheated leading edge!
          const halfL = (w.projectileLength || 13) * 0.62;
          const r = (w.projectileRadius || 2.6) * 1.12;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = 'rgba(249, 115, 22, 0.44)';
          ctx.beginPath();
          ctx.ellipse(halfL * 0.1, 0, halfL * 1.18, r * 1.45, 0, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.restore();

          // Asymmetric jagged dark-steel canister splinter (inked 1984 OVA silhouette)
          ctx.fillStyle = '#64748b';
          ctx.strokeStyle = '#090d16';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(halfL * 1.05, -0.3);
          ctx.lineTo(halfL * 0.15, r * 1.02);
          ctx.lineTo(-halfL * 0.72, r * 0.62);
          ctx.lineTo(-halfL * 0.96, -0.2);
          ctx.lineTo(-halfL * 0.55, -r * 0.88);
          ctx.lineTo(halfL * 0.25, -r * 0.78);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Sunlit cool-steel upper bevel + superheated red-orange leading tip
          ctx.fillStyle = '#cbd5e1';
          ctx.beginPath();
          ctx.moveTo(halfL * 0.9, -0.3);
          ctx.lineTo(halfL * 0.2, -r * 0.72);
          ctx.lineTo(-halfL * 0.52, -r * 0.78);
          ctx.lineTo(-halfL * 0.65, 0);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#f97316';
          ctx.beginPath();
          ctx.moveTo(halfL * 1.15, -0.2);
          ctx.lineTo(halfL * 0.25, r * 0.78);
          ctx.lineTo(halfL * 0.05, 0);
          ctx.lineTo(halfL * 0.28, -r * 0.72);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#fff7ed';
          ctx.fillRect(halfL * 0.28, -0.85, halfL * 0.68, 1.7);
        } else if (w.trailStyle === 'orb') {
          // Restrained 1980s OVA deep-teal Plasma Orb (rich silhouette, toned-down glow, calm orbiting arcs)
          const pulse = 1 + 0.06 * Math.sin(p.age * 11);
          const r = w.projectileRadius * pulse;

          // Subtle soft outer halation (emerald-teal Plasma family palette)
          const grad = ctx.createRadialGradient(0, 0, r * 0.25, 0, 0, r * 1.48);
          grad.addColorStop(0, 'rgba(43, 228, 200, 0.42)');
          grad.addColorStop(0.55, 'rgba(16, 185, 129, 0.20)');
          grad.addColorStop(1, 'rgba(16, 185, 129, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(0, 0, r * 1.48, 0, HB.Math.TWO_PI);
          ctx.fill();

          // Dark-inked deep-emerald plasma body
          ctx.fillStyle = '#0d7a6c';
          ctx.strokeStyle = '#081421';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.84, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#2be4c8';
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.64, 0, HB.Math.TWO_PI);
          ctx.fill();

          // Glossy specular jewel highlight + rotating 1984 OVA optical star inside cel-inked emerald orb
          ctx.fillStyle = '#ecfffb';
          ctx.globalAlpha = 0.92;
          ctx.beginPath();
          ctx.arc(-r * 0.16, -r * 0.16, r * 0.30, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(-r * 0.24, -r * 0.24, r * 0.13, 0, HB.Math.TWO_PI);
          ctx.fill();

          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.78;
          this._drawOVAOpticalGlint(ctx, 0, 0, r * 1.18, r * 0.24, '#5eead4', '#ffffff', p.age * 1.8);
          ctx.restore();

          // Two calm slender electric arcs orbiting the shell
          ctx.strokeStyle = '#99f6e4';
          ctx.lineWidth = 1.25;
          for (let k = 0; k < 2; k++) {
            const baseA = p.age * (k === 0 ? 4.2 : -3.4) + k * Math.PI;
            const arcR = r * 1.04;
            ctx.globalAlpha = 0.56;
            ctx.beginPath();
            ctx.arc(0, 0, arcR, baseA, baseA + 1.25);
            ctx.stroke();
          }
          ctx.globalAlpha = 1;
        } else if (w.trailStyle === 'mine') {
          // Floating spiked octagonal Drift Mine with subtle proximity ring & pulsing arming LED
          const isHostile = p.team !== 'player';
          const trigR = w.triggerRadius || 56;
          const blink = 0.5 + 0.5 * Math.sin(p.age * (p.armed ? 9.5 : 16));

          // Undo spin temporarily to draw steady dashed proximity ring & hostile shootable reticle
          ctx.save();
          ctx.rotate(-p.angle);
          if (p.armed) {
            ctx.strokeStyle = isHostile
              ? `rgba(255, 108, 66, ${(0.22 + blink * 0.14).toFixed(3)})`
              : `rgba(255, 178, 86, ${(0.17 + blink * 0.1).toFixed(3)})`;
            ctx.lineWidth = 1.25;
            ctx.setLineDash([6, 6]);
            ctx.beginPath();
            ctx.arc(0, 0, trigR, 0, HB.Math.TWO_PI);
            ctx.stroke();
            ctx.setLineDash([]);
          } else {
            // Soft contracting arming ring during 0.65s arm delay
            const armFrac = HB.Math.clamp(p.age / Math.max(p.armDelay || 0.65, 0.01), 0, 1);
            const armR = HB.Math.lerp(trigR * 0.9, 14, armFrac);
            ctx.strokeStyle = `rgba(255, 198, 102, ${(0.18 + blink * 0.25).toFixed(3)})`;
            ctx.lineWidth = 1.1;
            ctx.setLineDash([4, 5]);
            ctx.beginPath();
            ctx.arc(0, 0, armR, 0, HB.Math.TWO_PI);
            ctx.stroke();
            ctx.setLineDash([]);
          }
          ctx.restore();

          // Scale physical mine casing cleanly for warships while keeping the dashed gameplay trigger ring exact
          if (vs > 1.01) {
            const mSc = Math.min(vs, 1.75);
            ctx.scale(mSc, mSc);
          }

          // 8 protruding hand-inked proximity spikes
          const rBody = w.projectileRadius || 7.5;
          ctx.strokeStyle = '#090d16';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          for (let s = 0; s < 8; s++) {
            const a = (s / 8) * HB.Math.TWO_PI;
            ctx.moveTo(Math.cos(a) * (rBody * 0.72), Math.sin(a) * (rBody * 0.72));
            ctx.lineTo(Math.cos(a) * (rBody + 3.0), Math.sin(a) * (rBody + 3.0));
          }
          ctx.stroke();
          ctx.strokeStyle = '#c8d4e2';
          ctx.lineWidth = 1.6;
          ctx.stroke();

          // Spiked 1984 OVA cel-shaded octagonal armored casing
          ctx.fillStyle = isHostile ? '#3f434e' : '#cfd7e3';
          ctx.strokeStyle = '#090d16';
          ctx.lineWidth = 1.9;
          ctx.beginPath();
          for (let s = 0; s < 8; s++) {
            const a = (s / 8) * HB.Math.TWO_PI + Math.PI / 8;
            const px = Math.cos(a) * rBody;
            const py = Math.sin(a) * rBody;
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.save();
          ctx.clip();
          ctx.fillStyle = isHostile ? '#262932' : '#8596ac';
          ctx.fillRect(-rBody, 1, rBody * 2, rBody);
          ctx.restore();
          ctx.stroke();

          // Inner recessed collar
          ctx.strokeStyle = isHostile ? '#dc2626' : '#e59a32';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.arc(0, 0, rBody * 0.56, 0, HB.Math.TWO_PI);
          ctx.stroke();

          // Pulsing center arming / armed LED beacon
          const ledGlowR = p.armed ? 5.6 + blink * 2.2 : 3.4 + blink * 1.5;
          ctx.fillStyle = p.armed
            ? isHostile
              ? `rgba(255, 82, 62, ${(0.38 + blink * 0.36).toFixed(3)})`
              : `rgba(255, 140, 56, ${(0.35 + blink * 0.35).toFixed(3)})`
            : `rgba(255, 206, 98, ${(0.22 + blink * 0.28).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(0, 0, ledGlowR, 0, HB.Math.TWO_PI);
          ctx.fill();

          ctx.fillStyle = p.armed ? (isHostile ? '#ff5744' : '#ff9442') : '#ffd166';
          ctx.beginPath();
          ctx.arc(0, 0, p.armed ? 3.2 : 2.2, 0, HB.Math.TWO_PI);
          ctx.fill();
        } else if (w.trailStyle === 'flak') {
          // Hand-inked 1984 OVA heavy steel Flak shell with warm glowing proximity-fuse tip
          const halfL = w.projectileLength * 0.52;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = w.glowColor;
          ctx.beginPath();
          ctx.ellipse(0, 0, halfL * 1.15, w.projectileRadius * 1.3, 0, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.restore();

          ctx.fillStyle = '#4c5563';
          ctx.strokeStyle = '#090d16';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(halfL, 0);
          ctx.lineTo(halfL * 0.25, w.projectileRadius * 0.85);
          ctx.lineTo(-halfL, w.projectileRadius * 0.68);
          ctx.lineTo(-halfL, -w.projectileRadius * 0.68);
          ctx.lineTo(halfL * 0.25, -w.projectileRadius * 0.85);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = w.color;
          ctx.beginPath();
          ctx.arc(halfL * 0.45, 0, 3.0, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.fillStyle = w.coreColor;
          ctx.beginPath();
          ctx.arc(halfL * 0.55, 0, 1.4, 0, HB.Math.TWO_PI);
          ctx.fill();
        } else if (w.trailStyle === 'vortex') {
          // Restrained moody 1984 OVA deep-violet Gravity Vortex orb (inked rim, calm glow)
          const pulse = 1 + 0.08 * Math.sin(p.age * 13);
          const r = w.projectileRadius * pulse;
          const grad = ctx.createRadialGradient(0, 0, r * 0.25, 0, 0, r * 1.55);
          grad.addColorStop(0, 'rgba(155, 118, 255, 0.38)');
          grad.addColorStop(0.55, 'rgba(104, 62, 224, 0.20)');
          grad.addColorStop(1, 'rgba(82, 42, 196, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(0, 0, r * 1.55, 0, HB.Math.TWO_PI);
          ctx.fill();

          ctx.fillStyle = '#3f1e9c';
          ctx.strokeStyle = '#090c18';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.84, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#7c4dff';
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.62, 0, HB.Math.TWO_PI);
          ctx.fill();

          ctx.fillStyle = '#e5dbff';
          ctx.globalAlpha = 0.86;
          ctx.beginPath();
          ctx.arc(-r * 0.12, -r * 0.12, r * 0.3, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.globalAlpha = 1;

          ctx.strokeStyle = '#c8b6ff';
          ctx.lineWidth = 1.35;
          for (let k = 0; k < 2; k++) {
            const a0 = p.age * (k === 0 ? 4.8 : -3.8) + k * Math.PI;
            ctx.beginPath();
            ctx.arc(0, 0, r * 1.08, a0, a0 + 1.2);
            ctx.stroke();
          }
        } else if (w.trailStyle === 'mortar') {
          // Tumbling armored brass-and-emerald Plasma Mortar artillery shell + crisp splash danger ring
          const pulse = 1 + 0.08 * Math.sin(p.age * 14);
          const r = w.projectileRadius * pulse;
          const splashR = w.splashRadius || 82;
          const warnPulse = 0.5 + 0.5 * Math.sin(p.age * 16);
          ctx.save();
          ctx.strokeStyle =
            p.team === 'enemy'
              ? `rgba(255, 118, 92, ${(0.22 + warnPulse * 0.16).toFixed(3)})`
              : `rgba(34, 227, 208, ${(0.18 + warnPulse * 0.14).toFixed(3)})`;
          ctx.lineWidth = 1.5;
          ctx.setLineDash([8, 6]);
          ctx.beginPath();
          ctx.arc(0, 0, splashR, 0, HB.Math.TWO_PI);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();

          // Hot trailing emerald ember halo
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const grad = ctx.createRadialGradient(-r * 0.4, 0, r * 0.2, 0, 0, r * 1.85);
          grad.addColorStop(0, 'rgba(94, 255, 236, 0.45)');
          grad.addColorStop(0.55, 'rgba(20, 184, 166, 0.24)');
          grad.addColorStop(1, 'rgba(14, 152, 158, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(0, 0, r * 1.85, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.restore();

          // Chunky armored mortar canister shell (octagonal warhead + brass casing collar + glowing green vents)
          const cw = r * 1.15;
          const ch = r * 0.82;
          ctx.fillStyle = '#2d3a4b';
          ctx.strokeStyle = '#070b12';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(cw, -ch * 0.55);
          ctx.lineTo(cw * 1.25, 0);
          ctx.lineTo(cw, ch * 0.55);
          ctx.lineTo(-cw * 0.85, ch);
          ctx.lineTo(-cw * 1.1, ch * 0.45);
          ctx.lineTo(-cw * 1.1, -ch * 0.45);
          ctx.lineTo(-cw * 0.85, -ch);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Brass ordnance band & incandescent emerald containment window
          ctx.fillStyle = '#d99b38';
          ctx.fillRect(-cw * 0.72, -ch * 0.88, cw * 0.44, ch * 1.76);
          ctx.fillStyle = '#2ee8d4';
          ctx.beginPath();
          ctx.arc(cw * 0.22, 0, r * 0.52, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.fillStyle = '#e6fffc';
          ctx.beginPath();
          ctx.arc(cw * 0.28, -r * 0.08, r * 0.24, 0, HB.Math.TWO_PI);
          ctx.fill();
        } else if (w.trailStyle === 'photon_torpedo') {
          // Iconic Star Trek shiny, crimson-red, menacing Photon Torpedo (Wrath of Khan / TNG optical star-flare)
          const r = Math.max(22, w.projectileRadius || 44);
          const isFlashing = p.hitFlashTimer > 0;
          const pulse = 0.92 + 0.14 * Math.sin(p.age * 24 + (p.swirlPhase || 0));
          const spin = p.age * 2.2;

          ctx.save();
          ctx.globalCompositeOperation = 'lighter';

          // 1. Deep menacing crimson-scarlet outer aura corona
          const auraR = r * 2.75 * pulse;
          const corona = ctx.createRadialGradient(0, 0, r * 0.12, 0, 0, auraR);
          corona.addColorStop(0, 'rgba(255, 245, 248, 0.98)');
          corona.addColorStop(0.22, 'rgba(255, 68, 92, 0.94)');
          corona.addColorStop(0.52, 'rgba(220, 18, 42, 0.62)');
          corona.addColorStop(0.80, 'rgba(150, 8, 24, 0.22)');
          corona.addColorStop(1, 'rgba(120, 0, 18, 0)');
          ctx.fillStyle = corona;
          ctx.beginPath();
          ctx.arc(0, 0, auraR, 0, HB.Math.TWO_PI);
          ctx.fill();

          // 2. Iconic 4-point primary + 4-point secondary Star Trek rotating lens-flare spikes!
          const drawFlareSpike = (ang, len, halfW, col) => {
            ctx.save();
            ctx.rotate(ang);
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.moveTo(len, 0);
            ctx.quadraticCurveTo(len * 0.18, halfW, 0, halfW * 1.15);
            ctx.quadraticCurveTo(-len * 0.18, halfW, -len, 0);
            ctx.quadraticCurveTo(-len * 0.18, -halfW, 0, -halfW * 1.15);
            ctx.quadraticCurveTo(len * 0.18, -halfW, len, 0);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          };

          // Outer crimson diagonal spikes
          const diagLen = r * 2.25 * pulse;
          drawFlareSpike(spin + Math.PI * 0.25, diagLen, r * 0.16, 'rgba(255, 36, 60, 0.78)');
          drawFlareSpike(spin + Math.PI * 0.75, diagLen, r * 0.16, 'rgba(255, 36, 60, 0.78)');

          // Razor-sharp long primary crimson-to-white cross spikes
          const mainLen = r * 3.25 * pulse;
          drawFlareSpike(spin, mainLen, r * 0.22, 'rgba(255, 52, 74, 0.92)');
          drawFlareSpike(spin + Math.PI * 0.5, mainLen, r * 0.22, 'rgba(255, 52, 74, 0.92)');
          drawFlareSpike(spin, mainLen * 0.76, r * 0.10, 'rgba(255, 232, 238, 0.96)');
          drawFlareSpike(spin + Math.PI * 0.5, mainLen * 0.76, r * 0.10, 'rgba(255, 232, 238, 0.96)');

          // 3. Shiny glossy ruby-red orb + blinding incandescent rose-white molten core
          const orbR = r * 0.92;
          const orbGrad = ctx.createRadialGradient(-orbR * 0.22, -orbR * 0.22, orbR * 0.08, 0, 0, orbR);
          orbGrad.addColorStop(0, '#ffffff');
          orbGrad.addColorStop(0.32, isFlashing ? '#ffffff' : '#ffccd5');
          orbGrad.addColorStop(0.65, '#ff1f3d');
          orbGrad.addColorStop(1, '#9e001b');
          ctx.fillStyle = orbGrad;
          ctx.beginPath();
          ctx.arc(0, 0, orbR, 0, HB.Math.TWO_PI);
          ctx.fill();

          // Glossy specular sheen glint + white-hot center
          ctx.fillStyle = '#fff5f7';
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.44, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.restore();

          // Unrotate for damaged intercept HP bar only (no distracting strobing target diamond)
          if (p.team !== 'player' && p.maxInterceptHp > 1 && p.interceptHp < p.maxInterceptHp) {
            ctx.save();
            ctx.rotate(-p.angle);
            const bw = Math.max(36, r * 1.1);
            const bh = 5.0;
            const pct = HB.Math.clamp(p.interceptHp / p.maxInterceptHp, 0, 1);
            ctx.fillStyle = 'rgba(7, 11, 18, 0.85)';
            ctx.fillRect(-bw * 0.5 - 1.5, -r * 1.25 - 10, bw + 3, bh + 3);
            ctx.fillStyle = pct > 0.45 ? '#ff6b7a' : '#ff2438';
            ctx.fillRect(-bw * 0.5, -r * 1.25 - 8.5, bw * pct, bh);
            ctx.restore();
          }
        } else if (w.trailStyle === 'torpedo') {
          // 1984 OVA Hand-Inked MK-II Siege Torpedo with additive Mach booster & cel-shaded hull
          const halfL = w.projectileLength * 0.54;
          const bodyW = 6.8;
          const isFlashing = p.hitFlashTimer > 0;

          if (p.ignited) {
            this._drawOVAThrusterPlume(ctx, -halfL, 0, 28 + Math.random() * 10, 5.4, '#ff6a2b');
          } else {
            ctx.fillStyle = 'rgba(255, 196, 108, 0.8)';
            ctx.beginPath();
            ctx.arc(-halfL - 2, 0, 3.2, 0, HB.Math.TWO_PI);
            ctx.fill();
          }

          // Hand-inked swept stabilizer tail fins
          ctx.fillStyle = isFlashing ? '#ffffff' : '#64748b';
          ctx.strokeStyle = '#090d16';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(-halfL + 9, bodyW * 0.65);
          ctx.lineTo(-halfL - 2, bodyW * 1.85);
          ctx.lineTo(-halfL - 4, bodyW * 0.72);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(-halfL + 9, -bodyW * 0.65);
          ctx.lineTo(-halfL - 2, -bodyW * 1.85);
          ctx.lineTo(-halfL - 4, -bodyW * 0.72);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Armored 2-tone cel torpedo fuselage (off-white/slate body + dark ink contour)
          ctx.fillStyle = isFlashing ? '#ffffff' : '#dce4ef';
          ctx.strokeStyle = isFlashing ? '#ffffff' : '#090d16';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(halfL + 2, 0);
          ctx.lineTo(halfL * 0.42, bodyW);
          ctx.lineTo(-halfL, bodyW * 0.88);
          ctx.lineTo(-halfL, -bodyW * 0.88);
          ctx.lineTo(halfL * 0.42, -bodyW);
          ctx.closePath();
          ctx.fill();
          if (!isFlashing) {
            ctx.save();
            ctx.clip();
            ctx.fillStyle = '#92a5bd';
            ctx.fillRect(-halfL - 2, 0, halfL * 2.3, bodyW + 2);
            ctx.restore();
          }
          ctx.stroke();

          // High-visibility crimson-vermilion warhead cap & band
          ctx.fillStyle = isFlashing ? '#ffffff' : w.color;
          ctx.beginPath();
          ctx.moveTo(halfL + 2, 0);
          ctx.lineTo(halfL * 0.36, bodyW * 0.94);
          ctx.lineTo(halfL * 0.36, -bodyW * 0.94);
          ctx.closePath();
          ctx.fill();
          ctx.fillRect(-3, -bodyW * 0.82, 4.5, bodyW * 1.64);
          ctx.stroke();

          const seekerPulse = 0.5 + 0.5 * Math.sin(p.age * 16);
          ctx.fillStyle = '#fff6cf';
          ctx.beginPath();
          ctx.arc(halfL * 0.72, 0, 2.3, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.72 + 0.28 * seekerPulse;
          this._drawOVAOpticalGlint(ctx, halfL * 0.74, 0, 6.2 + seekerPulse * 2.4, 1.25, '#ff7a45', '#fff8d6', 0);
          ctx.restore();

          // Unrotate for damaged intercept HP bar only (no distracting strobing target diamond)
          if (p.team !== 'player' && p.maxInterceptHp > 1 && p.interceptHp < p.maxInterceptHp) {
            ctx.save();
            ctx.rotate(-p.angle);
            const bw = 28;
            const bh = 3.5;
            const pct = HB.Math.clamp(p.interceptHp / p.maxInterceptHp, 0, 1);
            ctx.fillStyle = 'rgba(7, 11, 18, 0.85)';
            ctx.fillRect(-bw * 0.5 - 1, -22 - 1, bw + 2, bh + 2);
            ctx.fillStyle = pct > 0.45 ? '#ffb84d' : '#ff5232';
            ctx.fillRect(-bw * 0.5, -22, bw * pct, bh);
            ctx.restore();
          }
        } else if (w.trailStyle === 'flanker') {
          // Class 3 — Pincer Cruise Missiles: chunkier pearl-white anti-ship cruise frame with bold crimson-orange warhead cone & fiery orange nozzle flare
          const halfL = (w.projectileLength || 27) * 0.56;
          const bodyW = 3.85;

          if (p.ignited) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            const nGrad = ctx.createRadialGradient(-halfL - 2, 0, 0.8, -halfL - 2, 0, bodyW * 3.9);
            nGrad.addColorStop(0, 'rgba(255, 244, 232, 0.92)');
            nGrad.addColorStop(0.38, 'rgba(255, 82, 50, 0.58)');
            nGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
            ctx.fillStyle = nGrad;
            ctx.beginPath();
            ctx.arc(-halfL - 2, 0, bodyW * 3.9, 0, HB.Math.TWO_PI);
            ctx.fill();
            ctx.restore();

            this._drawOVAThrusterPlume(
              ctx,
              -halfL,
              0,
              21 + Math.random() * 6,
              3.7,
              '#ff5232'
            );
          }

          // Swept dark-slate rear delta stabilizer fins + forward pincer guidance canards
          ctx.fillStyle = '#334155';
          ctx.strokeStyle = '#090d16';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(-halfL * 0.12, -bodyW * 0.72);
          ctx.lineTo(-halfL - 1.8, -bodyW * 2.15);
          ctx.lineTo(-halfL - 3.4, -bodyW * 1.9);
          ctx.lineTo(-halfL, -bodyW * 0.65);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(-halfL * 0.12, bodyW * 0.72);
          ctx.lineTo(-halfL - 1.8, bodyW * 2.15);
          ctx.lineTo(-halfL - 3.4, bodyW * 1.9);
          ctx.lineTo(-halfL, bodyW * 0.65);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Forward cruise guidance canards
          ctx.beginPath();
          ctx.moveTo(halfL * 0.36, -bodyW * 0.8);
          ctx.lineTo(halfL * 0.10, -bodyW * 1.52);
          ctx.lineTo(halfL * 0.0, -bodyW * 0.8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(halfL * 0.36, bodyW * 0.8);
          ctx.lineTo(halfL * 0.10, bodyW * 1.52);
          ctx.lineTo(halfL * 0.0, bodyW * 0.8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Two-tone cel-shaded crisp pearl-white cruise missile fuselage
          ctx.fillStyle = '#f8fafc';
          ctx.strokeStyle = '#090d16';
          ctx.lineWidth = 1.45;
          ctx.beginPath();
          ctx.moveTo(halfL + 2.8, 0);
          ctx.lineTo(halfL * 0.42, -bodyW);
          ctx.lineTo(-halfL, -bodyW * 0.84);
          ctx.lineTo(-halfL, bodyW * 0.84);
          ctx.lineTo(halfL * 0.42, bodyW);
          ctx.closePath();
          ctx.fill();

          // Lower cel-shadow half of fuselage
          ctx.fillStyle = '#94a3b8';
          ctx.beginPath();
          ctx.moveTo(halfL + 2.2, 0);
          ctx.lineTo(halfL * 0.42, bodyW);
          ctx.lineTo(-halfL, bodyW * 0.84);
          ctx.lineTo(-halfL, 0);
          ctx.closePath();
          ctx.fill();

          // Bold crimson-orange anti-ship warhead cone + crisp dark collar band
          ctx.fillStyle = '#ff5232';
          ctx.beginPath();
          ctx.moveTo(halfL + 2.8, 0);
          ctx.lineTo(halfL * 0.36, -bodyW);
          ctx.lineTo(halfL * 0.36, bodyW);
          ctx.closePath();
          ctx.fill();

          // Hot coral-white upper warhead facet
          ctx.fillStyle = '#ffb4a2';
          ctx.beginPath();
          ctx.moveTo(halfL + 2.4, 0);
          ctx.lineTo(halfL * 0.38, -bodyW * 0.92);
          ctx.lineTo(halfL * 0.38, 0);
          ctx.closePath();
          ctx.fill();

          // Inked outer silhouette + dark armored collar + rear crimson stripe
          ctx.strokeStyle = '#090d16';
          ctx.lineWidth = 1.45;
          ctx.beginPath();
          ctx.moveTo(halfL + 2.8, 0);
          ctx.lineTo(halfL * 0.42, -bodyW);
          ctx.lineTo(-halfL, -bodyW * 0.84);
          ctx.lineTo(-halfL, bodyW * 0.84);
          ctx.lineTo(halfL * 0.42, bodyW);
          ctx.closePath();
          ctx.stroke();

          ctx.fillStyle = '#0f172a';
          ctx.fillRect(halfL * 0.22, -bodyW * 0.92, 2.4, bodyW * 1.84);
          ctx.fillStyle = '#ff5232';
          ctx.fillRect(-halfL * 0.46, -bodyW * 0.84, 2.2, bodyW * 1.68);

          // Crisp 4-point anime optical glint at ignited nozzle
          if (p.ignited) {
            this._drawOVAOpticalGlint(ctx, -halfL - 1.2, 0, bodyW * 2.2, bodyW * 0.55, '#ff8a65', 0.92);
          }
        } else if (w.trailStyle === 'mlrs' || w.trailStyle === 'breacher') {
          // Hand-inked 1984 OVA MLRS / Heavy Breacher Rocket Pod
          const isBreach = w.trailStyle === 'breacher';
          const halfL = w.projectileLength * (isBreach ? 0.62 : 0.54);
          const bodyW = isBreach ? 4.4 : 3.1;

          if (p.ignited) {
            this._drawOVAThrusterPlume(
              ctx,
              -halfL,
              0,
              (isBreach ? 18 : 14) + Math.random() * 5,
              isBreach ? 3.4 : 2.6,
              '#ff7a33'
            );
          }

          ctx.fillStyle = isBreach ? '#78350f' : '#e2e9f2';
          ctx.strokeStyle = '#090d16';
          ctx.lineWidth = isBreach ? 1.6 : 1.3;
          ctx.beginPath();
          ctx.moveTo(halfL + (isBreach ? 2 : 0), 0);
          ctx.lineTo(halfL * 0.3, bodyW);
          ctx.lineTo(-halfL, bodyW * 0.85);
          ctx.lineTo(-halfL, -bodyW * 0.85);
          ctx.lineTo(halfL * 0.3, -bodyW);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = w.color;
          ctx.beginPath();
          ctx.moveTo(halfL + (isBreach ? 3 : 1), 0);
          ctx.lineTo(halfL * 0.25, bodyW);
          ctx.lineTo(halfL * 0.25, -bodyW);
          ctx.closePath();
          ctx.fill();
        } else if (w.trailStyle === 'macross') {
          // Capital Pincer Cruise (Missile Storm — 32× 360° VLS): oversized pearl-white & crimson-orange cruise frame matching Medium Pincer Cruise family!
          const halfL = (w.projectileLength || 38) * 0.56;
          const bodyW = 5.2;
          if (p.ignited) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            const mGrad = ctx.createRadialGradient(-halfL - 2.5, 0, 1.2, -halfL - 2.5, 0, bodyW * 4.0);
            mGrad.addColorStop(0, 'rgba(255, 244, 232, 0.94)');
            mGrad.addColorStop(0.38, 'rgba(255, 82, 50, 0.62)');
            mGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
            ctx.fillStyle = mGrad;
            ctx.beginPath();
            ctx.arc(-halfL - 2.5, 0, bodyW * 4.0, 0, HB.Math.TWO_PI);
            ctx.fill();
            ctx.restore();

            this._drawOVAThrusterPlume(ctx, -halfL, 0, 27 + Math.random() * 8, 4.9, '#ff5232');
          }

          // Heavy swept dark-slate rear delta stabilizer fins + forward cruise guidance canards
          ctx.fillStyle = '#334155';
          ctx.strokeStyle = '#090d16';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(-halfL * 0.12, -bodyW * 0.72);
          ctx.lineTo(-halfL - 2.4, -bodyW * 2.15);
          ctx.lineTo(-halfL - 4.4, -bodyW * 1.9);
          ctx.lineTo(-halfL, -bodyW * 0.65);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(-halfL * 0.12, bodyW * 0.72);
          ctx.lineTo(-halfL - 2.4, bodyW * 2.15);
          ctx.lineTo(-halfL - 4.4, bodyW * 1.9);
          ctx.lineTo(-halfL, bodyW * 0.65);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(halfL * 0.36, -bodyW * 0.8);
          ctx.lineTo(halfL * 0.10, -bodyW * 1.52);
          ctx.lineTo(halfL * 0.0, -bodyW * 0.8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(halfL * 0.36, bodyW * 0.8);
          ctx.lineTo(halfL * 0.10, bodyW * 1.52);
          ctx.lineTo(halfL * 0.0, bodyW * 0.8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Two-tone cel-shaded crisp pearl-white heavy cruise fuselage
          ctx.fillStyle = '#f8fafc';
          ctx.beginPath();
          ctx.moveTo(halfL + 3.4, 0);
          ctx.lineTo(halfL * 0.42, -bodyW);
          ctx.lineTo(-halfL, -bodyW * 0.84);
          ctx.lineTo(-halfL, bodyW * 0.84);
          ctx.lineTo(halfL * 0.42, bodyW);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#94a3b8';
          ctx.beginPath();
          ctx.moveTo(halfL + 2.8, 0);
          ctx.lineTo(halfL * 0.42, bodyW);
          ctx.lineTo(-halfL, bodyW * 0.84);
          ctx.lineTo(-halfL, 0);
          ctx.closePath();
          ctx.fill();

          // Bold crimson-orange anti-ship warhead cone + sunlit coral facet
          ctx.fillStyle = '#ff5232';
          ctx.beginPath();
          ctx.moveTo(halfL + 3.4, 0);
          ctx.lineTo(halfL * 0.34, -bodyW);
          ctx.lineTo(halfL * 0.34, bodyW);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#ffb4a2';
          ctx.beginPath();
          ctx.moveTo(halfL + 3.0, 0);
          ctx.lineTo(halfL * 0.36, -bodyW * 0.92);
          ctx.lineTo(halfL * 0.36, 0);
          ctx.closePath();
          ctx.fill();

          // Inked outer contour + dark armored collar + dual crimson hull bands
          ctx.strokeStyle = '#090d16';
          ctx.lineWidth = 1.65;
          ctx.beginPath();
          ctx.moveTo(halfL + 3.4, 0);
          ctx.lineTo(halfL * 0.42, -bodyW);
          ctx.lineTo(-halfL, -bodyW * 0.84);
          ctx.lineTo(-halfL, bodyW * 0.84);
          ctx.lineTo(halfL * 0.42, bodyW);
          ctx.closePath();
          ctx.stroke();

          ctx.fillStyle = '#0f172a';
          ctx.fillRect(halfL * 0.20, -bodyW * 0.92, 3.0, bodyW * 1.84);
          ctx.fillStyle = '#ff5232';
          ctx.fillRect(-halfL * 0.46, -bodyW * 0.84, 3.0, bodyW * 1.68);
          ctx.fillRect(-halfL * 0.20, -bodyW * 0.86, 2.2, bodyW * 1.72);

          if (p.ignited) {
            this._drawOVAOpticalGlint(ctx, -halfL - 1.5, 0, bodyW * 2.4, bodyW * 0.58, '#ff8a65', 0.94);
          }
        } else if (w.trailStyle === 'plasma_torpedo') {
          // Colossal SFB Decaying Plasma Sun — visibly shrinks as distance bleeds energy or PD damages it!
          const pMult = typeof p.getPlasmaEnergyMult === 'function' ? p.getPlasmaEnergyMult() : 1.0;
          const r = Math.max(15, p.radius || 38);
          const spin = p.age * 3.8;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const halo = ctx.createRadialGradient(0, 0, r * 0.15, 0, 0, r * 2.15);
          halo.addColorStop(0, 'rgba(255, 255, 250, 0.96)');
          halo.addColorStop(0.28, 'rgba(110, 255, 218, 0.86)');
          halo.addColorStop(0.62, 'rgba(16, 185, 129, 0.42)');
          halo.addColorStop(1, 'rgba(16, 185, 129, 0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(0, 0, r * 2.15, 0, HB.Math.TWO_PI);
          ctx.fill();

          // Swirling solar plasma corona arcs
          ctx.strokeStyle = 'rgba(167, 243, 208, 0.88)';
          ctx.lineWidth = Math.max(2.2, r * 0.11);
          for (let k = 0; k < 3; k++) {
            const a0 = spin + k * (HB.Math.TWO_PI / 3);
            ctx.beginPath();
            ctx.arc(0, 0, r * 0.92, a0, a0 + 1.15);
            ctx.stroke();
          }

          // White-hot solar core
          ctx.fillStyle = p.hitFlashTimer > 0 ? '#ffffff' : '#ecfdf5';
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.56, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.restore();

          // Live SFB warhead energy gauge arc around the plasma sun (world-aligned)
          ctx.save();
          ctx.rotate(-p.angle);
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)';
          ctx.lineWidth = 4.2;
          ctx.beginPath();
          ctx.arc(0, 0, r + 10, 0, HB.Math.TWO_PI);
          ctx.stroke();
          ctx.strokeStyle = pMult > 0.55 ? '#34f5c5' : pMult > 0.30 ? '#fbbf24' : '#f87171';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.arc(0, 0, r + 10, -Math.PI * 0.5, -Math.PI * 0.5 + HB.Math.TWO_PI * pMult);
          ctx.stroke();
          ctx.restore();
        } else if (w.trailStyle === 'hellbore') {
          // Classic SFB Hydran Hellbore: blazing crimson-gold enveloping fusion bolt with twin counter-rotating rings
          const r = w.projectileRadius || 24;
          const spin = p.age * 7.5;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const hg = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 2.1);
          hg.addColorStop(0, 'rgba(255, 250, 224, 0.98)');
          hg.addColorStop(0.32, 'rgba(255, 138, 76, 0.88)');
          hg.addColorStop(0.66, 'rgba(255, 58, 92, 0.46)');
          hg.addColorStop(1, 'rgba(220, 38, 38, 0)');
          ctx.fillStyle = hg;
          ctx.beginPath();
          ctx.arc(0, 0, r * 2.1, 0, HB.Math.TWO_PI);
          ctx.fill();

          // Twin counter-rotating enveloping plasma rings
          ctx.strokeStyle = 'rgba(255, 214, 102, 0.92)';
          ctx.lineWidth = 3.4;
          ctx.beginPath();
          ctx.ellipse(0, 0, r * 1.18, r * 0.52, spin, 0, HB.Math.TWO_PI);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255, 76, 108, 0.92)';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.ellipse(0, 0, r * 1.18, r * 0.52, -spin, 0, HB.Math.TWO_PI);
          ctx.stroke();

          ctx.fillStyle = '#fff9db';
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.48, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.restore();
        } else if (w.trailStyle === 'twin_cannon') {
          // 1984 OVA 2-tone cel-shaded hand-inked brass naval AP shell + supersonic chevron + molten tracer
          const halfL = w.projectileLength * 0.58;
          const r = w.projectileRadius * 1.18;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = 'rgba(251, 191, 36, 0.46)';
          ctx.beginPath();
          ctx.ellipse(0, 0, halfL * 1.35, r * 1.75, 0, 0, HB.Math.TWO_PI);
          ctx.fill();
          // Subtle supersonic amber bow-shock V-chevron
          ctx.strokeStyle = 'rgba(254, 240, 138, 0.72)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(halfL + 2.5, 0);
          ctx.lineTo(halfL * 0.05, r * 1.85);
          ctx.moveTo(halfL + 2.5, 0);
          ctx.lineTo(halfL * 0.05, -r * 1.85);
          ctx.stroke();
          ctx.restore();

          // 2-tone cel-shaded brass AP ogive body (upper sunlit brass, lower burnt-umber shadow)
          ctx.fillStyle = '#fbbf24';
          ctx.strokeStyle = '#090d16';
          ctx.lineWidth = 1.45;
          ctx.beginPath();
          ctx.moveTo(halfL + 2.4, 0);
          ctx.lineTo(halfL * 0.25, r);
          ctx.lineTo(-halfL * 0.9, r * 0.85);
          ctx.lineTo(-halfL * 0.9, -r * 0.85);
          ctx.lineTo(halfL * 0.25, -r);
          ctx.closePath();
          ctx.fill();
          ctx.save();
          ctx.clip();
          ctx.fillStyle = '#b45309';
          ctx.fillRect(-halfL, 0, halfL * 2.5, r * 1.4);
          ctx.fillStyle = '#fef3c7';
          ctx.fillRect(-halfL * 0.2, -r * 0.62, halfL * 0.95, r * 0.32);
          ctx.restore();
          ctx.stroke();

          // Blazing molten-gold tracer tail plug
          ctx.fillStyle = '#fffbeb';
          ctx.fillRect(-halfL * 0.92, -1.7, halfL * 0.56, 3.4);
        } else if (w.trailStyle === 'shield_disruptor') {
          // Resonant electric-aqua phase capacitor with live counter-rotating rings + 4-point OVA glint
          const r = Math.max(6.5, w.projectileRadius * 1.15);
          const pulse = 1 + 0.12 * Math.sin(p.age * 32);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const sg = ctx.createRadialGradient(0, 0, 1, 0, 0, r * 2.35);
          sg.addColorStop(0, '#ffffff');
          sg.addColorStop(0.38, '#22d3ee');
          sg.addColorStop(0.76, 'rgba(56, 189, 248, 0.38)');
          sg.addColorStop(1, 'rgba(56, 189, 248, 0)');
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.arc(0, 0, r * 2.35, 0, HB.Math.TWO_PI);
          ctx.fill();

          // Counter-rotating gyroscopic phase rings
          ctx.save();
          ctx.rotate(p.age * 7.5);
          ctx.strokeStyle = '#ecfeff';
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.ellipse(0, 0, r * 1.52 * pulse, r * 0.86 * pulse, 0, 0, HB.Math.TWO_PI);
          ctx.stroke();
          ctx.restore();

          ctx.save();
          ctx.rotate(-p.age * 5.8);
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 1.7;
          ctx.beginPath();
          ctx.ellipse(0, 0, r * 0.86 * pulse, r * 1.52 * pulse, 0, 0, HB.Math.TWO_PI);
          ctx.stroke();
          ctx.restore();

          this._drawOVAOpticalGlint(ctx, 0, 0, r * 2.2, r * 0.34, '#22d3ee', '#ffffff', p.age * 2.4);
          ctx.restore();

          // Cel-inked inner capacitor bead for crisp silhouette readability
          ctx.fillStyle = '#ecfeff';
          ctx.strokeStyle = '#090d16';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.54, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.stroke();
        } else if (w.trailStyle === 'plasma_jet') {
          // Roaring superheated emerald-teal Plasma Torch globule (flickering corona + crisp OVA glint)
          const halfL = w.projectileLength * 0.58;
          const r = w.projectileRadius * 1.15;
          const flick = 0.92 + 0.14 * Math.sin(p.age * 46 + (p.swirlPhase || 0));
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const jg = ctx.createRadialGradient(0, 0, 1, 0, 0, halfL * 1.3 * flick);
          jg.addColorStop(0, '#ffffff');
          jg.addColorStop(0.35, '#99f6e4');
          jg.addColorStop(0.68, 'rgba(43, 228, 200, 0.74)');
          jg.addColorStop(1, 'rgba(16, 185, 129, 0)');
          ctx.fillStyle = jg;
          ctx.beginPath();
          ctx.ellipse(0, 0, halfL * 1.32 * flick, r * 1.82 * flick, 0, 0, HB.Math.TWO_PI);
          ctx.fill();

          this._drawOVAOpticalGlint(ctx, halfL * 0.34, 0, halfL * 0.78 * flick, r * 0.32, '#2be4c8', '#ffffff', 0);
          ctx.restore();

          // Tapered emerald-white plasma core teardrop
          ctx.fillStyle = '#ecfffb';
          ctx.beginPath();
          ctx.moveTo(halfL * 0.72, 0);
          ctx.quadraticCurveTo(halfL * 0.15, r * 0.72, -halfL * 0.58, 0);
          ctx.quadraticCurveTo(halfL * 0.15, -r * 0.72, halfL * 0.72, 0);
          ctx.closePath();
          ctx.fill();
        } else if (w.trailStyle === 'plasma_bolt') {
          // Menacing 1984 OVA superheated emerald-teal Plasma Bolt spear + crisp 4-point mint glint
          const halfL = w.projectileLength * 0.72;
          const r = w.projectileRadius * 1.32;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const bg = ctx.createRadialGradient(halfL * 0.20, 0, 1, 0, 0, halfL * 1.32);
          bg.addColorStop(0, '#ffffff');
          bg.addColorStop(0.36, '#5eead4');
          bg.addColorStop(0.68, 'rgba(43, 228, 200, 0.72)');
          bg.addColorStop(1, 'rgba(16, 185, 129, 0)');
          ctx.fillStyle = bg;
          ctx.beginPath();
          ctx.ellipse(0, 0, halfL * 1.35, r * 1.88, 0, 0, HB.Math.TWO_PI);
          ctx.fill();

          this._drawOVAOpticalGlint(ctx, halfL * 0.48, 0, halfL * 0.92, r * 0.38, '#5eead4', '#ffffff', 0);
          ctx.restore();

          // Emerald containment sheath + blazing white-mint plasma teardrop core
          ctx.fillStyle = '#2be4c8';
          ctx.beginPath();
          ctx.moveTo(halfL * 0.94, 0);
          ctx.quadraticCurveTo(halfL * 0.24, r * 0.84, -halfL * 0.84, 0);
          ctx.quadraticCurveTo(halfL * 0.24, -r * 0.84, halfL * 0.94, 0);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#ecfffb';
          ctx.beginPath();
          ctx.moveTo(halfL * 0.82, 0);
          ctx.quadraticCurveTo(halfL * 0.20, r * 0.52, -halfL * 0.66, 0);
          ctx.quadraticCurveTo(halfL * 0.20, -r * 0.52, halfL * 0.82, 0);
          ctx.closePath();
          ctx.fill();
        } else if (w.trailStyle === 'rotary') {
          // Heavy Autocannon: naval Phalanx / Expanse PDC 1-in-3 cadence (2/3 dark steel-brass slugs, every 3rd round blazing molten amber tracer!)
          const halfL = w.projectileLength * 0.68;
          const boltR = w.projectileRadius * 1.24;
          const isHotTracer = Math.floor((p.swirlPhase || 0) * 10) % 3 === 0;
          if (isHotTracer) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            const tGrad = ctx.createRadialGradient(halfL * 0.1, 0, 0.8, 0, 0, halfL * 1.65);
            tGrad.addColorStop(0, 'rgba(255, 250, 224, 0.90)');
            tGrad.addColorStop(0.4, 'rgba(255, 152, 48, 0.52)');
            tGrad.addColorStop(1, 'rgba(234, 88, 12, 0)');
            ctx.fillStyle = tGrad;
            ctx.beginPath();
            ctx.ellipse(0, 0, halfL * 1.65, boltR * 2.2, 0, 0, HB.Math.TWO_PI);
            ctx.fill();
            this._drawOVAOpticalGlint(ctx, halfL * 0.44, 0, halfL * 0.98, boltR * 0.44, '#fbbf24', '#ffffff', 0);
            ctx.restore();
          }

          ctx.fillStyle = isHotTracer ? '#fbbf24' : '#94a3b8';
          ctx.strokeStyle = '#090d16';
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(halfL, 0);
          ctx.lineTo(-halfL * 0.76, boltR * 0.88);
          ctx.lineTo(-halfL, 0);
          ctx.lineTo(-halfL * 0.76, -boltR * 0.88);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = isHotTracer ? '#ffffff' : '#e2e8f0';
          ctx.fillRect(-halfL * 0.35, isHotTracer ? -1.8 : -1.1, halfL * 1.25, isHotTracer ? 3.6 : 2.2);
        } else if (w.trailStyle === 'ballistic') {
          // Crisp slender pale-gold Point-Defense autocannon tracer needle (restrained so heavy weapons pop!)
          const halfL = w.projectileLength * 0.48;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = 'rgba(255, 204, 102, 0.28)';
          ctx.beginPath();
          ctx.ellipse(0, 0, halfL * 1.05, w.projectileRadius * 1.05, 0, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.restore();

          ctx.fillStyle = '#f5c26b';
          ctx.beginPath();
          ctx.moveTo(halfL, 0);
          ctx.lineTo(-halfL * 0.85, w.projectileRadius * 0.48);
          ctx.lineTo(-halfL, 0);
          ctx.lineTo(-halfL * 0.85, -w.projectileRadius * 0.48);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#fff9e6';
          ctx.fillRect(-halfL * 0.2, -0.75, halfL * 1.08, 1.5);
        } else if (w.isIon) {
          // Crackling electric-violet Ion Blaster bolt with live zig-zag lightning arcs (distinct from smooth emerald plasma!)
          const isSmallIon = w.mountSize === 'small';
          const halfL = w.projectileLength * (isSmallIon ? 0.54 : 0.6);
          const r = isSmallIon ? Math.max(2.6, w.projectileRadius * 0.95) : Math.max(3.6, w.projectileRadius * 1.15);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const ig = ctx.createRadialGradient(0, 0, 1, 0, 0, halfL * (isSmallIon ? 0.92 : 1.1));
          ig.addColorStop(0, '#ffffff');
          ig.addColorStop(0.36, '#a78bfa');
          ig.addColorStop(0.75, 'rgba(139, 92, 246, 0.42)');
          ig.addColorStop(1, 'rgba(139, 92, 246, 0)');
          ctx.fillStyle = ig;
          ctx.beginPath();
          ctx.ellipse(0, 0, halfL * (isSmallIon ? 0.92 : 1.1), r * (isSmallIon ? 1.35 : 1.8), 0, 0, HB.Math.TWO_PI);
          ctx.fill();

          // Live crackling dual micro-lightning arcs wrapping the ion bolt
          const phase = p.age * 38 + (p.swirlPhase || 0);
          ctx.strokeStyle = '#e9d5ff';
          ctx.lineWidth = isSmallIon ? 1.15 : 1.45;
          for (let k = -1; k <= 1; k += 2) {
            ctx.beginPath();
            ctx.moveTo(-halfL * 0.7, 0);
            ctx.lineTo(-halfL * 0.2, k * (r * 0.8 + Math.sin(phase + k) * (isSmallIon ? 1.5 : 2.2)));
            ctx.lineTo(halfL * 0.25, k * (r * 0.5 + Math.cos(phase * 1.3 - k) * (isSmallIon ? 1.6 : 2.4)));
            ctx.lineTo(halfL * 0.75, 0);
            ctx.stroke();
          }

          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.ellipse(1.2, 0, halfL * 0.42, r * 0.42, 0, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.restore();
        } else {
          // 1984 OVA glossy emerald-teal turbolaser teardrop bolt (Plasma Cannon & Plasma Battery)
          const isSmallPlasma = w.mountSize === 'small';
          const halfL = w.projectileLength * (isSmallPlasma ? 0.58 : 0.72);
          const rad = w.projectileRadius * (isSmallPlasma ? 1.05 : 1.32);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const pg = ctx.createRadialGradient(halfL * 0.18, 0, 0.8, 0, 0, halfL * 1.28);
          pg.addColorStop(0, '#ffffff');
          pg.addColorStop(0.38, w.color || '#2be4c8');
          pg.addColorStop(1, 'rgba(43, 228, 200, 0)');
          ctx.fillStyle = pg;
          ctx.beginPath();
          ctx.ellipse(0, 0, halfL * 1.28, rad * 1.45, 0, 0, HB.Math.TWO_PI);
          ctx.fill();

          // Glossy tapered turbolaser teardrop core
          ctx.fillStyle = w.coreColor || '#ecfffb';
          ctx.beginPath();
          ctx.moveTo(halfL * 0.84, 0);
          ctx.quadraticCurveTo(halfL * 0.18, rad * 0.60, -halfL * 0.74, 0);
          ctx.quadraticCurveTo(halfL * 0.18, -rad * 0.60, halfL * 0.84, 0);
          ctx.closePath();
          ctx.fill();

          // Leading specular jewel + compact 4-point optical glint on Medium/Heavy plasma batteries
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(halfL * 0.44, 0, Math.max(1.2, rad * 0.34), 0, HB.Math.TWO_PI);
          ctx.fill();
          if (!isSmallPlasma) {
            this._drawOVAOpticalGlint(ctx, halfL * 0.46, 0, halfL * 0.78, rad * 0.34, w.color || '#2be4c8', '#ffffff', 0);
          }
          ctx.restore();
        }

        ctx.restore();
      }
    }

    /** Render lingering blinding Tachyon / Capital Flash Lance beams & cross-star lens flares */
    _drawFlashLances(ctx, lances) {
      if (!lances || lances.length === 0) return;

      for (let i = 0; i < lances.length; i++) {
        const fl = lances[i];
        const t = HB.Math.clamp(fl.life / Math.max(fl.maxLife, 0.001), 0, 1);
        const baseW = fl.width || 9.0;
        const w = baseW * (0.30 + 0.70 * t);
        const beamCol = fl.color || '#62e8ff';

        ctx.save();
        ctx.lineCap = 'round';
        ctx.globalCompositeOperation = 'lighter';

        // Wide luminous outer bloom
        ctx.strokeStyle = beamCol;
        ctx.globalAlpha = 0.42 * t;
        ctx.lineWidth = w * 3.8;
        ctx.beginPath();
        ctx.moveTo(fl.x1, fl.y1);
        ctx.lineTo(fl.x2, fl.y2);
        ctx.stroke();

        // Saturated flash sheath
        ctx.strokeStyle = beamCol;
        ctx.globalAlpha = 0.88 * t;
        ctx.lineWidth = w * 1.65;
        ctx.beginPath();
        ctx.moveTo(fl.x1, fl.y1);
        ctx.lineTo(fl.x2, fl.y2);
        ctx.stroke();

        // Blinding pure-white core
        ctx.strokeStyle = fl.coreColor || '#ffffff';
        ctx.globalAlpha = Math.min(1, t * 1.3);
        ctx.lineWidth = Math.max(1.8, w * 0.72);
        ctx.beginPath();
        ctx.moveTo(fl.x1, fl.y1);
        ctx.lineTo(fl.x2, fl.y2);
        ctx.stroke();

        // Radial cross-star lens burst scaled proportionally with beam width (huge for Heavy Lance & Spinal!)
        const drawLensStar = (x, y, rad) => {
          ctx.save();
          ctx.translate(x, y);
          const g = ctx.createRadialGradient(0, 0, rad * 0.08, 0, 0, rad * 0.95);
          g.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
          g.addColorStop(0.45, beamCol);
          g.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = g;
          ctx.globalAlpha = 0.85 * t;
          ctx.beginPath();
          ctx.arc(0, 0, rad * 0.95, 0, HB.Math.TWO_PI);
          ctx.fill();

          ctx.fillStyle = '#ffffff';
          ctx.globalAlpha = 0.96 * t;
          ctx.beginPath();
          ctx.arc(0, 0, rad * 0.28, 0, HB.Math.TWO_PI);
          ctx.fill();

          ctx.strokeStyle = '#ffffff';
          ctx.globalAlpha = 0.88 * t;
          ctx.lineWidth = Math.max(2.2, rad * 0.085) * t;
          ctx.beginPath();
          ctx.moveTo(-rad, 0);
          ctx.lineTo(rad, 0);
          ctx.moveTo(0, -rad);
          ctx.lineTo(0, rad);
          ctx.stroke();
          ctx.restore();
        };

        const originStarR = Math.max(26, baseW * 2.5) * (0.45 + 0.55 * t);
        const impactStarR = Math.max(36, baseW * 3.6) * (0.45 + 0.55 * t);
        drawLensStar(fl.x1, fl.y1, originStarR);
        if (fl.hitType && fl.hitType !== 'none') {
          drawLensStar(fl.x2, fl.y2, impactStarR);
        }

        ctx.restore();
      }
    }

    /** Render continuous Channeled Focus Laser beams (bright white core + cyan-blue thermal halo + sizzling impact flare) */
    _drawActiveBeams(ctx, ships) {
      const pulse = 0.88 + 0.12 * Math.sin(performance.now() * 0.045);

      for (let i = 0; i < ships.length; i++) {
        const ship = ships[i];
        if (!ship || !ship.alive) continue;

        for (let s = 0; s < ship.weapons.length; s++) {
          const slot = ship.weapons[s];
          if (!slot.beamActive || !slot.beamData) continue;

          const b = slot.beamData;
          const w = slot.def;
          const vs =
            typeof HB.getWeaponVisualScale === 'function' ? HB.getWeaponVisualScale(ship, w) : 1.0;
          const ramp = HB.Math.clamp(b.ramp !== undefined ? b.ramp : slot.beamRamp || 0, 0, 1);
          const rampScale = 1.0 + ramp * 0.95;
          const baseW = (w.beamWidth || 3.4) * pulse * rampScale * vs;
          const sheathColor = w.color || '#5ce1ff';
          const hotGlow =
            ramp > 0.55
              ? 'rgba(165, 243, 252, 0.84)'
              : w.glowColor || 'rgba(92, 225, 255, 0.58)';

          ctx.save();
          ctx.lineCap = 'round';
          ctx.globalCompositeOperation = 'lighter';

          // Soft wide optical outer glow (swells dramatically as beam ramps toward 1.8x!)
          ctx.strokeStyle = hotGlow;
          ctx.globalAlpha = 0.28 + ramp * 0.26;
          ctx.lineWidth = baseW * (4.0 + ramp * 1.4);
          ctx.beginPath();
          ctx.moveTo(b.startX, b.startY);
          ctx.lineTo(b.endX, b.endY);
          ctx.stroke();

          // Saturated ice-cyan beam sheath
          ctx.strokeStyle = sheathColor;
          ctx.globalAlpha = 0.82 + ramp * 0.16;
          ctx.lineWidth = baseW * 1.85;
          ctx.beginPath();
          ctx.moveTo(b.startX, b.startY);
          ctx.lineTo(b.endX, b.endY);
          ctx.stroke();

          // Blinding white-hot coherent laser core
          ctx.strokeStyle = w.coreColor || '#ffffff';
          ctx.globalAlpha = 0.98;
          ctx.lineWidth = baseW * (0.68 + ramp * 0.34);
          ctx.beginPath();
          ctx.moveTo(b.startX, b.startY);
          ctx.lineTo(b.endX, b.endY);
          ctx.stroke();

          // Focusing aperture glow + crisp 1984 OVA 4-point optical lens star
          const nowSpin = performance.now() * 0.0024;
          const apSc = Math.min(vs, 2.2);
          ctx.globalAlpha = 0.9;
          ctx.fillStyle = sheathColor;
          ctx.beginPath();
          ctx.arc(b.startX, b.startY, (5.5 + ramp * 3.5) * pulse * apSc, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(b.startX, b.startY, (2.8 + ramp * 1.8) * pulse * apSc, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.globalAlpha = 0.78 + ramp * 0.20;
          this._drawOVAOpticalGlint(
            ctx,
            b.startX,
            b.startY,
            (10.5 + ramp * 8.5) * pulse * apSc,
            (1.9 + ramp * 1.2) * pulse * apSc,
            sheathColor,
            '#ffffff',
            nowSpin
          );

          // Sizzling impact flare + sharp anime contact star at exact beam termination point
          if (b.hitType === 'shield' || b.hitType === 'ship') {
            const flareR = (b.hitType === 'shield' ? 13 : 11) * (1 + ramp * 0.65) * pulse * apSc;
            const flareCol = b.hitType === 'shield' ? '#7be0ff' : sheathColor;
            ctx.globalAlpha = 0.45 + ramp * 0.25;
            ctx.fillStyle = flareCol;
            ctx.beginPath();
            ctx.arc(b.endX, b.endY, flareR, 0, HB.Math.TWO_PI);
            ctx.fill();

            ctx.globalAlpha = 0.96;
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(b.endX, b.endY, flareR * 0.46, 0, HB.Math.TWO_PI);
            ctx.fill();

            ctx.globalAlpha = 0.85 + ramp * 0.15;
            this._drawOVAOpticalGlint(
              ctx,
              b.endX,
              b.endY,
              flareR * 2.05,
              flareR * 0.26,
              flareCol,
              '#ffffff',
              -nowSpin * 1.35
            );
          } else {
            ctx.globalAlpha = 0.55;
            ctx.fillStyle = sheathColor;
            ctx.beginPath();
            ctx.arc(b.endX, b.endY, 3.2 * pulse * apSc, 0, HB.Math.TWO_PI);
            ctx.fill();
          }

          ctx.restore();
        }
      }
    }

    /** Render expanding translucent cyan-blue Repulsor Wave shockwave arcs across ±42° */
    _drawConeWaves(ctx, waves) {
      if (!waves || waves.length === 0) return;

      for (let i = 0; i < waves.length; i++) {
        const w = waves[i];
        const rawProgress = HB.Math.clamp(1 - w.life / w.maxLife, 0, 1);
        const eased = 1 - Math.pow(1 - rawProgress, 2.2);
        const fade = HB.Math.clamp(1 - rawProgress, 0, 1);
        const leadR = HB.Math.lerp(24, w.range, eased);
        const aStart = w.angle - w.halfAngle;
        const aEnd = w.angle + w.halfAngle;

        ctx.save();

        // Translucent cyan-blue sweeping energy wedge
        const grad = ctx.createRadialGradient(w.x, w.y, 12, w.x, w.y, Math.max(26, leadR));
        grad.addColorStop(0, `rgba(72, 214, 255, ${(0.04 * fade).toFixed(3)})`);
        grad.addColorStop(0.65, `rgba(72, 214, 255, ${(0.18 * fade).toFixed(3)})`);
        grad.addColorStop(1, `rgba(180, 245, 255, ${(0.34 * fade).toFixed(3)})`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(w.x, w.y);
        ctx.arc(w.x, w.y, leadR, aStart, aEnd);
        ctx.closePath();
        ctx.fill();

        // Subtle boundary edge rays defining the ±42° cone
        ctx.strokeStyle = `rgba(110, 224, 255, ${(0.34 * fade).toFixed(3)})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(w.x + Math.cos(aStart) * 16, w.y + Math.sin(aStart) * 16);
        ctx.lineTo(w.x + Math.cos(aStart) * leadR, w.y + Math.sin(aStart) * leadR);
        ctx.moveTo(w.x + Math.cos(aEnd) * 16, w.y + Math.sin(aEnd) * 16);
        ctx.lineTo(w.x + Math.cos(aEnd) * leadR, w.y + Math.sin(aEnd) * leadR);
        ctx.stroke();

        // 3 layered expanding curved shockwave wavefront arcs
        ctx.lineCap = 'round';
        const layers = [
          { scale: 1.0, width: 6.5, alpha: 0.42, color: w.color },
          { scale: 1.0, width: 2.6, alpha: 0.96, color: w.coreColor },
          { scale: 0.78, width: 3.4, alpha: 0.62, color: w.color },
          { scale: 0.54, width: 2.0, alpha: 0.44, color: w.coreColor }
        ];
        for (let l = 0; l < layers.length; l++) {
          const lay = layers[l];
          const r = leadR * lay.scale;
          if (r < 18) continue;
          ctx.strokeStyle = lay.color;
          ctx.globalAlpha = lay.alpha * fade;
          ctx.lineWidth = lay.width * (0.65 + 0.35 * fade);
          ctx.beginPath();
          ctx.arc(w.x, w.y, r, aStart, aEnd);
          ctx.stroke();
        }

        ctx.restore();
      }
    }

    /** Render animated jagged electric-violet / blue-white Arc Lightning bolts & forked tendrils */
    _drawLightningBolts(ctx, bolts) {
      if (!bolts || bolts.length === 0) return;

      for (let i = 0; i < bolts.length; i++) {
        const bolt = bolts[i];
        const t = HB.Math.clamp(bolt.life / bolt.maxLife, 0, 1);
        const pts = bolt.points;
        if (!pts || pts.length < 2) continue;

        // Subtle frame-to-frame micro-crackle on interior vertices so bolts feel electrically alive
        const drawPolyline = (poly, jitter) => {
          ctx.beginPath();
          ctx.moveTo(poly[0].x, poly[0].y);
          for (let p = 1; p < poly.length; p++) {
            const isEnd = p === poly.length - 1;
            const jx = isEnd ? 0 : (Math.random() - 0.5) * jitter;
            const jy = isEnd ? 0 : (Math.random() - 0.5) * jitter;
            ctx.lineTo(poly[p].x + jx, poly[p].y + jy);
          }
          ctx.stroke();
        };

        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Outer electric-violet ionized glow
        ctx.strokeStyle = bolt.color;
        ctx.globalAlpha = 0.34 * t;
        ctx.lineWidth = bolt.width * 3.8;
        drawPolyline(pts, 4.5);

        // Mid electric blue-violet plasma arc
        ctx.strokeStyle = '#7bb8ff';
        ctx.globalAlpha = 0.82 * t;
        ctx.lineWidth = bolt.width * 1.45;
        drawPolyline(pts, 3.2);

        // Crisp white-hot core discharge
        ctx.strokeStyle = bolt.coreColor;
        ctx.globalAlpha = 0.98 * t;
        ctx.lineWidth = bolt.width * 0.65;
        drawPolyline(pts, 2.0);

        // Forked side tendrils
        if (bolt.forks && bolt.forks.length > 0) {
          for (let f = 0; f < bolt.forks.length; f++) {
            const fk = bolt.forks[f];
            ctx.strokeStyle = bolt.color;
            ctx.globalAlpha = 0.55 * t;
            ctx.lineWidth = bolt.width * 1.1;
            drawPolyline(fk, 2.5);

            ctx.strokeStyle = bolt.coreColor;
            ctx.globalAlpha = 0.85 * t;
            ctx.lineWidth = bolt.width * 0.45;
            drawPolyline(fk, 1.5);
          }
        }

        ctx.restore();
      }
    }

    _drawParticles(ctx, particles) {
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const t = HB.Math.clamp(p.life / p.maxLife, 0, 1);
        const radius = Math.max(0.4, HB.Math.lerp(p.endSize, p.size, t));

        ctx.save();
        if (p.additive) {
          ctx.globalCompositeOperation = 'lighter';
        }

        if (p.shape === 'cel_puff') {
          // Iconic 1984 OVA dark-inked billowing cel explosion puff with warm inner crescent
          const puffAlpha = p.alpha * (t < 0.25 ? t / 0.25 : 1);
          ctx.globalAlpha = HB.Math.clamp(puffAlpha, 0, 1);
          ctx.fillStyle = p.color;
          ctx.strokeStyle = p.strokeColor || '#090d16';
          ctx.lineWidth = Math.max(1.2, radius * 0.14);
          ctx.beginPath();
          ctx.arc(p.x, p.y, radius, 0, HB.Math.TWO_PI);
          ctx.fill();

          if (p.coreColor && t > 0.22) {
            ctx.fillStyle = p.coreColor;
            ctx.beginPath();
            ctx.arc(
              p.x - radius * 0.18,
              p.y - radius * 0.18,
              radius * (0.48 + 0.18 * t),
              0,
              HB.Math.TWO_PI
            );
            ctx.fill();
          }

          ctx.beginPath();
          ctx.arc(p.x, p.y, radius, 0, HB.Math.TWO_PI);
          ctx.stroke();
        } else if (p.shape === 'spark') {
          // Directional tapered 1980s anime velocity spark needle
          const spd = Math.hypot(p.vx, p.vy);
          const ang = spd > 4 ? Math.atan2(p.vy, p.vx) : p.angle || 0;
          const tailLen = Math.min(28, Math.max(radius * 2.2, spd * 0.048));
          ctx.globalAlpha = p.alpha * t;
          ctx.translate(p.x, p.y);
          ctx.rotate(ang);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.moveTo(radius * 1.15, 0);
          ctx.lineTo(-tailLen, radius * 0.55);
          ctx.lineTo(-tailLen * 0.65, 0);
          ctx.lineTo(-tailLen, -radius * 0.55);
          ctx.closePath();
          ctx.fill();
        } else if (p.shape === 'debris') {
          // Tumbling hand-inked angular hull/rock shard
          ctx.globalAlpha = p.alpha * Math.min(1, t * 1.4);
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle || 0);
          ctx.fillStyle = p.color;
          ctx.strokeStyle = p.strokeColor || '#090d16';
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(radius * 1.15, -radius * 0.25);
          ctx.lineTo(radius * 0.3, radius * 0.85);
          ctx.lineTo(-radius * 1.05, radius * 0.4);
          ctx.lineTo(-radius * 0.65, -radius * 0.8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.globalAlpha = p.alpha * t;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, radius, 0, HB.Math.TWO_PI);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    _drawRings(ctx, rings) {
      for (let i = 0; i < rings.length; i++) {
        const r = rings[i];
        const progress = 1 - r.life / r.maxLife;
        const radius = HB.Math.lerp(r.startRadius, r.endRadius, progress);
        // Crisp 1984 OVA film anamorphic lens flash on fresh explosions & heavy ordnance impacts
        if (progress < 0.38 && r.endRadius >= 26) {
          const flashAlpha = (1 - progress / 0.38) * 0.62;
          const flareR = Math.min(54, r.endRadius * 0.42);
          this._drawAnamorphicFlare(ctx, r.x, r.y, flareR, r.color || '#fb923c', flashAlpha);
        }
        ctx.save();
        ctx.globalAlpha = (1 - progress) * 0.8;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = r.lineWidth * (1 - progress * 0.5);
        ctx.beginPath();
        ctx.arc(r.x, r.y, radius, 0, HB.Math.TWO_PI);
        ctx.stroke();
        ctx.restore();
      }
    }

    _drawCallouts(ctx, callouts, camera) {
      const invZoom = 1 / Math.max(camera.zoom, 0.35);
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      for (let i = 0; i < callouts.length; i++) {
        const c = callouts[i];
        const t = HB.Math.clamp(c.life / c.maxLife, 0, 1);
        const fontSize = Math.round(11 * c.scale * invZoom);
        ctx.globalAlpha = Math.min(1, t * 1.45);
        ctx.font = `700 ${fontSize}px ui-monospace, Menlo, Consolas, monospace`;

        // Crisp dark outline for legibility against bright impacts
        ctx.lineWidth = 3 * invZoom;
        ctx.strokeStyle = 'rgba(7, 11, 18, 0.85)';
        ctx.strokeText(c.text, c.x, c.y);

        ctx.fillStyle = c.color;
        ctx.fillText(c.text, c.x, c.y);
      }
      ctx.restore();
    }

    /** Render persistent 140m burning cyan-teal Plasma Mortar shield-melt clouds */
    _drawPlasmaClouds(ctx, clouds) {
      for (let i = 0; i < clouds.length; i++) {
        const c = clouds[i];
        const lifeFrac = HB.Math.clamp(c.life / Math.max(c.maxLife, 0.01), 0, 1);
        const fade = lifeFrac < 0.25 ? lifeFrac / 0.25 : lifeFrac > 0.92 ? (1 - lifeFrac) / 0.08 : 1;
        const r = c.radius || 140;
        const ph = c.phase || 0;

        ctx.save();
        ctx.translate(c.x, c.y);

        // Big translucent teal-cyan plasma hazard dome
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const grad = ctx.createRadialGradient(0, 0, r * 0.12, 0, 0, r);
        grad.addColorStop(0, `rgba(142, 248, 255, ${(0.28 * fade).toFixed(3)})`);
        grad.addColorStop(0.55, `rgba(34, 227, 208, ${(0.22 * fade).toFixed(3)})`);
        grad.addColorStop(0.88, `rgba(20, 184, 166, ${(0.12 * fade).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(20, 184, 166, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, HB.Math.TWO_PI);
        ctx.fill();

        // Swirling plasma eddies inside cloud so it reads as an active burning AoE
        ctx.strokeStyle = `rgba(142, 248, 255, ${(0.34 * fade).toFixed(3)})`;
        ctx.lineWidth = 2.4;
        for (let b = 0; b < 3; b++) {
          const a0 = ph * (b % 2 === 0 ? 0.65 : -0.48) + b * 2.1;
          ctx.beginPath();
          ctx.arc(0, 0, r * (0.42 + b * 0.22), a0, a0 + 1.45);
          ctx.stroke();
        }
        ctx.restore();

        // Crisp outer boundary ring so captains can judge whether their hull is inside the 140m cloud
        ctx.strokeStyle = `rgba(34, 227, 208, ${(0.52 * fade).toFixed(3)})`;
        ctx.lineWidth = 2.0;
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, HB.Math.TWO_PI);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.restore();
      }
    }

    /** Render active swirling violet-indigo Gravity Vortices */
    _drawVortices(ctx, vortices) {
      for (let i = 0; i < vortices.length; i++) {
        const v = vortices[i];
        const lifeFrac = HB.Math.clamp(v.life / Math.max(v.maxLife, 0.01), 0, 1);
        const fade = lifeFrac < 0.2 ? lifeFrac / 0.2 : lifeFrac > 0.92 ? (1 - lifeFrac) / 0.08 : 1;
        const r = v.radius;
        const spin = v.spin || 0;

        ctx.save();
        ctx.translate(v.x, v.y);

        // Translucent violet-indigo gravity well field
        const grad = ctx.createRadialGradient(0, 0, 6, 0, 0, r);
        grad.addColorStop(0, `rgba(245, 238, 255, ${(0.55 * fade).toFixed(3)})`);
        grad.addColorStop(0.22, `rgba(148, 108, 255, ${(0.34 * fade).toFixed(3)})`);
        grad.addColorStop(0.68, `rgba(88, 52, 206, ${(0.14 * fade).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(60, 32, 168, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, HB.Math.TWO_PI);
        ctx.fill();

        // Outer pull boundary dashed ring
        ctx.strokeStyle = `rgba(164, 132, 255, ${(0.42 * fade).toFixed(3)})`;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.arc(0, 0, r, spin * 0.4, spin * 0.4 + HB.Math.TWO_PI);
        ctx.stroke();
        ctx.setLineDash([]);

        // 4 Swirling spiral inward-pulling energy tendrils
        ctx.lineCap = 'round';
        for (let arm = 0; arm < 4; arm++) {
          const baseA = spin + (arm * Math.PI) * 0.5;
          ctx.strokeStyle = arm % 2 === 0 ? `rgba(176, 146, 255, ${(0.62 * fade).toFixed(3)})` : `rgba(116, 224, 255, ${(0.48 * fade).toFixed(3)})`;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          for (let s = 0; s <= 12; s++) {
            const frac = s / 12;
            const sr = r * (0.94 - frac * 0.84);
            const sa = baseA + frac * 2.35;
            const px = Math.cos(sa) * sr;
            const py = Math.sin(sa) * sr;
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }

        // Orbiting inner ring + glowing white singularity core
        ctx.strokeStyle = `rgba(220, 206, 255, ${(0.75 * fade).toFixed(3)})`;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(0, 0, 22 + Math.sin(spin * 2.5) * 3, -spin * 1.4, -spin * 1.4 + 4.4);
        ctx.stroke();

        ctx.fillStyle = `rgba(255, 255, 255, ${(0.95 * fade).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(0, 0, 8.5 + Math.sin(spin * 4) * 1.4, 0, HB.Math.TWO_PI);
        ctx.fill();

        ctx.restore();
      }
    }

    /** Render Wild Weasel Holo-Decoy Shuttles (shimmering wireframe echo + pulsing lure ring + HP arc) */
    _drawWildWeaselDecoys(ctx, decoys) {
      for (let i = 0; i < decoys.length; i++) {
        const dec = decoys[i];
        if (!dec || !dec.alive || !dec.body) continue;
        const x = dec.body.x;
        const y = dec.body.y;
        const ang = dec.body.angle || 0;
        const r = dec.body.radius || 34;
        const fade = HB.Math.clamp(dec.life / 0.7, 0.15, 1.0);
        const pulse = 0.72 + 0.28 * Math.sin(dec.phase * 2.4);
        const hpFrac = HB.Math.clamp((dec.hp || 0) / Math.max(1, dec.maxHp || 1), 0, 1);

        ctx.save();
        ctx.translate(x, y);

        // Outer pulsing lure beacon ring
        ctx.strokeStyle =
          dec.hitFlash > 0
            ? `rgba(255, 255, 255, ${(0.9 * fade).toFixed(3)})`
            : `rgba(56, 242, 216, ${(0.34 * pulse * fade).toFixed(3)})`;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.arc(0, 0, r * (1.28 + 0.08 * Math.sin(dec.phase * 1.8)), dec.phase * 0.4, dec.phase * 0.4 + HB.Math.TWO_PI);
        ctx.stroke();
        ctx.setLineDash([]);

        // HP arc around decoy core
        ctx.strokeStyle = `rgba(253, 224, 71, ${(0.75 * fade).toFixed(3)})`;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.94, -Math.PI * 0.5, -Math.PI * 0.5 + HB.Math.TWO_PI * hpFrac);
        ctx.stroke();

        // Holographic mini-cruiser echo silhouette
        ctx.rotate(ang);
        ctx.fillStyle = `rgba(56, 242, 216, ${(0.22 * pulse * fade).toFixed(3)})`;
        ctx.strokeStyle = `rgba(186, 255, 244, ${(0.88 * fade).toFixed(3)})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(r * 0.78, 0);
        ctx.lineTo(r * 0.18, -r * 0.34);
        ctx.lineTo(-r * 0.62, -r * 0.44);
        ctx.lineTo(-r * 0.76, -r * 0.16);
        ctx.lineTo(-r * 0.76, r * 0.16);
        ctx.lineTo(-r * 0.62, r * 0.44);
        ctx.lineTo(r * 0.18, r * 0.34);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Holographic emitter core + scanlines
        ctx.fillStyle = `rgba(255, 246, 204, ${(0.92 * fade).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(0, 0, 5.2, 0, HB.Math.TWO_PI);
        ctx.fill();

        ctx.restore();
      }
    }

    /** Render active Capital Tractor Beams (glowing emerald-cyan lock beam + animated sliding hold rings) */
    _drawTractorBeams(ctx, tractorBeams) {
      for (let i = 0; i < tractorBeams.length; i++) {
        const tb = tractorBeams[i];
        if (!tb || !tb.owner || !tb.owner.alive || !tb.target || !tb.target.alive) continue;
        const sx = tb.slot && typeof tb.owner.getMountMuzzleWorldPos === 'function'
          ? tb.owner.getMountMuzzleWorldPos(tb.slot).x
          : tb.owner.body.x;
        const sy = tb.slot && typeof tb.owner.getMountMuzzleWorldPos === 'function'
          ? tb.owner.getMountMuzzleWorldPos(tb.slot).y
          : tb.owner.body.y;
        const ex = tb.target.body.x;
        const ey = tb.target.body.y;
        const dx = ex - sx;
        const dy = ey - sy;
        const dist = Math.max(1, Math.hypot(dx, dy));
        const ang = Math.atan2(dy, dx);
        const fade = HB.Math.clamp(tb.life / 0.45, 0.2, 1.0);

        ctx.save();
        // Outer translucent emerald corridor cone
        const nx = -dy / dist;
        const ny = dx / dist;
        const endHalfW = Math.min(44, (tb.target.body.radius || 32) * 0.55);
        ctx.fillStyle = `rgba(52, 211, 153, ${(0.14 * fade).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(sx + nx * 6, sy + ny * 6);
        ctx.lineTo(ex + nx * endHalfW, ey + ny * endHalfW);
        ctx.lineTo(ex - nx * endHalfW, ey - ny * endHalfW);
        ctx.lineTo(sx - nx * 6, sy - ny * 6);
        ctx.closePath();
        ctx.fill();

        // Central glowing tractor beam
        ctx.strokeStyle = `rgba(52, 211, 153, ${(0.72 * fade).toFixed(3)})`;
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        ctx.strokeStyle = `rgba(209, 250, 229, ${(0.88 * fade).toFixed(3)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        // Animated rings sliding from target back toward the Cruiser
        const ringCount = Math.max(4, Math.min(9, Math.floor(dist / 78)));
        ctx.strokeStyle = `rgba(110, 231, 183, ${(0.78 * fade).toFixed(3)})`;
        ctx.lineWidth = 1.8;
        for (let rIdx = 0; rIdx < ringCount; rIdx++) {
          const t = ((rIdx / ringCount) - ((tb.phase * 0.24) % 1) + 1) % 1;
          const rx = sx + dx * t;
          const ry = sy + dy * t;
          const halfH = HB.Math.lerp(7, endHalfW * 0.92, t);
          ctx.save();
          ctx.translate(rx, ry);
          ctx.rotate(ang);
          ctx.beginPath();
          ctx.ellipse(0, 0, Math.max(3, halfH * 0.28), halfH, 0, 0, HB.Math.TWO_PI);
          ctx.stroke();
          ctx.restore();
        }

        // Target lock ring
        ctx.strokeStyle = `rgba(52, 211, 153, ${(0.65 * fade).toFixed(3)})`;
        ctx.lineWidth = 2.0;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(ex, ey, (tb.target.body.radius || 36) + 10, tb.phase, tb.phase + HB.Math.TWO_PI);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    }

    /**
     * Render classic SFB ISC Plasmatic Pulsar Device (PPD):
     * - Subtle 850m amber min-range ring around player Cruiser when an enemy closes inside 1150m
     * - Active lock tether + remaining-pulse pips
     * - Racing concentric violet-cyan shock-wave arcs streaking to target on each pulse!
     */
    _drawPpdVolleys(ctx, volleys, waves, player, ships) {
      // 0. Clear dead-zone warning ring when player equips PPD and a hostile approaches the <650m arming band
      if (player && player.alive && Array.isArray(ships)) {
        const ppdSlot = player.weapons && player.weapons.find((sl) => sl && sl.def && sl.def.isPpd);
        if (ppdSlot) {
          const minR = ppdSlot.def.ppdMinRange || 650;
          const pRad = player.body.radius || 0;
          const unit = Math.max(1.0, (player.def && player.def.shieldRadius ? player.def.shieldRadius : pRad) / 180);
          let nearEnemy = false;
          let insideDeadZone = false;
          for (let i = 0; i < ships.length; i++) {
            const s = ships[i];
            if (!s || !s.alive || s.team === player.team || s.cloaked) continue;
            const edgeD = Math.max(0, HB.Math.dist(player.body.x, player.body.y, s.body.x, s.body.y) - pRad - (s.body.radius || 0));
            if (edgeD < minR + 550) nearEnemy = true;
            if (edgeD < minR) insideDeadZone = true;
          }
          if (nearEnemy) {
            ctx.save();
            ctx.strokeStyle = insideDeadZone ? 'rgba(245, 158, 11, 0.56)' : 'rgba(192, 132, 252, 0.30)';
            ctx.lineWidth = (insideDeadZone ? 3.2 : 2.0) * unit;
            ctx.setLineDash([22 * unit, 16 * unit]);
            ctx.beginPath();
            ctx.arc(player.body.x, player.body.y, pRad + minR, 0, HB.Math.TWO_PI);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();
          }
        }
      }

      // 1. Active PPD harmonic lock conduit + rotating capital lock brackets + remaining-pulse pips
      for (let i = 0; i < volleys.length; i++) {
        const v = volleys[i];
        if (!v || !v.owner || !v.owner.alive || !v.target || !v.target.alive) continue;
        const orig = v.slot ? v.owner.getMountMuzzleWorldPos(v.slot, 0) : { x: v.owner.body.x, y: v.owner.body.y };
        const ex = v.target.body.x;
        const ey = v.target.body.y;
        const tSr = v.target.def && v.target.def.shieldRadius ? v.target.def.shieldRadius : v.target.body.radius || 60;
        const unit = Math.max(1.4, tSr / 170);

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        // Outer luminous violet harmonic tether
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.42)';
        ctx.lineWidth = 8.5 * unit;
        ctx.beginPath();
        ctx.moveTo(orig.x, orig.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        // Crisp streaming cyan dashed harmonic lock guide
        ctx.strokeStyle = 'rgba(165, 243, 252, 0.84)';
        ctx.lineWidth = 2.8 * unit;
        ctx.setLineDash([28 * unit, 18 * unit]);
        ctx.lineDashOffset = -v.phase * 26 * unit;
        ctx.beginPath();
        ctx.moveTo(orig.x, orig.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.lineDashOffset = 0;

        // Rotating chunky violet-cyan harmonic lock brackets around target shields
        const lockR = tSr + 26 * unit;
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.88)';
        ctx.lineWidth = 5.5 * unit;
        ctx.lineCap = 'round';
        for (let k = 0; k < 4; k++) {
          const a = v.phase * 0.48 + k * (Math.PI * 0.5);
          ctx.beginPath();
          ctx.arc(ex, ey, lockR, a - 0.30, a + 0.30);
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(236, 254, 255, 0.92)';
        ctx.lineWidth = 2.2 * unit;
        for (let k = 0; k < 4; k++) {
          const a = v.phase * 0.48 + k * (Math.PI * 0.5);
          ctx.beginPath();
          ctx.arc(ex, ey, lockR, a - 0.24, a + 0.24);
          ctx.stroke();
        }

        // Orbiting remaining-pulse orbs showing how many shock-waves are left in the lock
        const rem = Math.max(0, v.pulsesRemaining || 0);
        for (let pIdx = 0; pIdx < rem; pIdx++) {
          const pa = -v.phase * 0.8 + pIdx * (HB.Math.TWO_PI / Math.max(1, v.pulsesTotal || 4));
          const px = ex + Math.cos(pa) * (lockR + 22 * unit);
          const py = ey + Math.sin(pa) * (lockR + 22 * unit);
          ctx.fillStyle = '#a5f3fc';
          ctx.beginPath();
          ctx.arc(px, py, 6.5 * unit, 0, HB.Math.TWO_PI);
          ctx.fill();
        }
        ctx.restore();
      }

      // 2. Colossal racing violet-cyan pulsar shock-wave packets streaking from Cruiser to target!
      for (let i = 0; i < waves.length; i++) {
        const wv = waves[i];
        const frac = 1 - HB.Math.clamp(wv.life / Math.max(0.01, wv.maxLife), 0, 1);
        const fade = HB.Math.clamp(wv.life / Math.max(0.01, wv.maxLife), 0, 1);
        const dx = wv.x2 - wv.x1;
        const dy = wv.y2 - wv.y1;
        const dist = Math.max(1, Math.hypot(dx, dy));
        const ang = Math.atan2(dy, dx);
        const scale = HB.Math.clamp(dist / 900, 1.4, 3.6);

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';

        // Blazing triple-layered pulsar beam spine across full shot vector
        ctx.strokeStyle = `rgba(192, 132, 252, ${(0.38 * fade).toFixed(3)})`;
        ctx.lineWidth = 24 * scale * fade;
        ctx.beginPath();
        ctx.moveTo(wv.x1, wv.y1);
        ctx.lineTo(wv.x2, wv.y2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(165, 243, 252, ${(0.76 * fade).toFixed(3)})`;
        ctx.lineWidth = 10 * scale * fade;
        ctx.beginPath();
        ctx.moveTo(wv.x1, wv.y1);
        ctx.lineTo(wv.x2, wv.y2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 255, 255, ${(0.95 * fade).toFixed(3)})`;
        ctx.lineWidth = 4.0 * scale * fade;
        ctx.beginPath();
        ctx.moveTo(wv.x1, wv.y1);
        ctx.lineTo(wv.x2, wv.y2);
        ctx.stroke();

        // 4 colossal racing parabolic bow-shock plasma wave crescents surging down the beam!
        for (let k = 0; k < 4; k++) {
          const t = HB.Math.clamp(frac * 1.32 - k * 0.14, 0, 1);
          if (t <= 0.01 || t >= 0.99) continue;
          const px = wv.x1 + dx * t;
          const py = wv.y1 + dy * t;
          const arcR = (48 + t * 95 + k * 14) * scale;
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(ang);

          // Wide violet plasma wave aura (stays vivid throughout flight!)
          const arcFade = Math.pow(fade, 0.55);
          ctx.strokeStyle = `rgba(192, 132, 252, ${(0.76 * arcFade).toFixed(3)})`;
          ctx.lineWidth = 14 * scale * (0.60 + 0.40 * arcFade);
          ctx.beginPath();
          ctx.arc(-arcR * 0.44, 0, arcR, -0.82, 0.82);
          ctx.stroke();

          // Incandescent cyan-white leading shockwave crescent
          ctx.strokeStyle = k === 0
            ? `rgba(255, 255, 255, ${(0.98 * arcFade).toFixed(3)})`
            : `rgba(165, 243, 252, ${(0.94 * arcFade).toFixed(3)})`;
          ctx.lineWidth = (k === 0 ? 6.8 : 4.6) * scale * (0.60 + 0.40 * arcFade);
          ctx.beginPath();
          ctx.arc(-arcR * 0.44, 0, arcR, -0.76, 0.76);
          ctx.stroke();
          ctx.restore();
        }

        // Blazing emitter & target sunburst flares
        const drawBurst = (bx, by, br) => {
          const g = ctx.createRadialGradient(bx, by, br * 0.08, bx, by, br);
          g.addColorStop(0, `rgba(255, 255, 255, ${(0.96 * fade).toFixed(3)})`);
          g.addColorStop(0.38, `rgba(165, 243, 252, ${(0.82 * fade).toFixed(3)})`);
          g.addColorStop(0.75, `rgba(192, 132, 252, ${(0.42 * fade).toFixed(3)})`);
          g.addColorStop(1, 'rgba(192, 132, 252, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(bx, by, br, 0, HB.Math.TWO_PI);
          ctx.fill();
        };
        drawBurst(wv.x1, wv.y1, 76 * scale * (0.5 + 0.5 * fade));
        drawBurst(wv.x2, wv.y2, 118 * scale * (0.5 + 0.5 * fade));
        ctx.restore();
      }
    }

    /** Render Hellbore 3-phase seeking plasma tendrils: wrap 360° scanning shields -> converge on weakest facing -> breach eruption! */
    _drawHellboreCage(ctx, ship) {
      const dur = Math.max(0.2, ship.hellboreCageDuration || 1.35);
      const timer = ship.hellboreCageTimer || 0;
      const lifeLeft = HB.Math.clamp(timer / dur, 0, 1);
      if (lifeLeft <= 0.01) return;
      const prog = 1 - lifeLeft; // 0.0 -> 1.0 over 1.35s

      const b = ship.body;
      const r = (ship.def && ship.def.shieldRadius ? ship.def.shieldRadius : b.radius) * 1.03;
      const hullR = Math.max(16, (b.radius || 40) * 0.88);
      const unit = Math.max(1.0, r / 145);
      const q = ship.hellboreCageQuad || 'front';
      const qLocalAng =
        q === 'front' ? 0 : q === 'right' ? Math.PI * 0.5 : q === 'left' ? -Math.PI * 0.5 : Math.PI;
      const startAng =
        typeof ship.hellboreImpactLocalAngle === 'number'
          ? ship.hellboreImpactLocalAngle
          : HB.Math.normalizeAngle(qLocalAng + Math.PI);
      const nowSec = typeof performance !== 'undefined' ? performance.now() * 0.001 : 0;

      // Helper: draw a jagged plasma tendril arc between two angles on radius rad
      const drawWavyArc = (aStart, aEnd, rad, lw, strokeCol, alpha, amp) => {
        const span = aEnd - aStart;
        if (Math.abs(span) < 0.01 || alpha <= 0.01) return;
        const steps = Math.max(8, Math.min(40, Math.ceil(Math.abs(span) * 14)));
        ctx.save();
        ctx.strokeStyle = strokeCol;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = lw;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let s = 0; s <= steps; s++) {
          const f = s / steps;
          const a = aStart + span * f;
          const env = Math.sin(f * Math.PI);
          const wob =
            amp *
            env *
            (Math.sin(a * 9 + nowSec * 28) * 0.65 + Math.cos(a * 17 - nowSec * 40) * 0.35);
          const rr = rad + wob;
          const x = Math.cos(a) * rr;
          const y = Math.sin(a) * rr;
          if (s === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();
      };

      // Helper: blazing seeker head orb + inward probe lightning bolt
      const drawSeekerHead = (ang, rad, headScale, probeInward, alpha) => {
        if (alpha <= 0.01) return;
        const hx = Math.cos(ang) * rad;
        const hy = Math.sin(ang) * rad;
        const hr = 11 * unit * headScale;
        ctx.save();
        const g = ctx.createRadialGradient(hx, hy, hr * 0.1, hx, hy, hr * 2.4);
        g.addColorStop(0, `rgba(255, 252, 232, ${(0.98 * alpha).toFixed(3)})`);
        g.addColorStop(0.35, `rgba(255, 198, 88, ${(0.88 * alpha).toFixed(3)})`);
        g.addColorStop(0.72, `rgba(255, 56, 86, ${(0.52 * alpha).toFixed(3)})`);
        g.addColorStop(1, 'rgba(255, 40, 64, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(hx, hy, hr * 2.4, 0, HB.Math.TWO_PI);
        ctx.fill();

        // Inward scanning probe tendril testing shield integrity as it sweeps past!
        if (probeInward > 0.05) {
          const targetR = HB.Math.lerp(rad, hullR, probeInward);
          const midR = (rad + targetR) * 0.5;
          const jag = (Math.sin(nowSec * 52 + ang * 7) * 0.12) * probeInward;
          ctx.strokeStyle = `rgba(255, 232, 152, ${(0.88 * alpha * probeInward).toFixed(3)})`;
          ctx.lineWidth = Math.max(2.0, 2.8 * unit);
          ctx.beginPath();
          ctx.moveTo(hx, hy);
          ctx.lineTo(Math.cos(ang + jag) * midR, Math.sin(ang + jag) * midR);
          ctx.lineTo(Math.cos(ang - jag * 0.6) * targetR, Math.sin(ang - jag * 0.6) * targetR);
          ctx.stroke();
        }
        ctx.restore();
      };

      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      ctx.globalCompositeOperation = 'lighter';

      // PHASE 1 (prog 0.00 -> 0.44): Dual plasma tendrils erupt from exact impact point & RACE 360° around ship scanning all 4 shields!
      if (prog < 0.56) {
        const huntT = HB.Math.clamp(prog / 0.44, 0, 1);
        const easeHunt = 1 - Math.pow(1 - huntT, 2.2);
        const fadeOut = prog > 0.44 ? HB.Math.clamp(1 - (prog - 0.44) / 0.12, 0, 1) : 1;
        const sweep = Math.PI * easeHunt; // both CW and CCW reach opposite side at huntT=1

        // Crimson outer wrapping envelope + molten gold inner filament racing in BOTH directions
        drawWavyArc(startAng, startAng + sweep, r, 8.5 * unit, '#ff3b5c', 0.85 * fadeOut, 8 * unit);
        drawWavyArc(startAng, startAng - sweep, r, 8.5 * unit, '#ff3b5c', 0.85 * fadeOut, 8 * unit);
        drawWavyArc(startAng + Math.max(0, sweep - 1.35), startAng + sweep, r, 4.2 * unit, '#ffe89e', 0.95 * fadeOut, 6 * unit);
        drawWavyArc(startAng - Math.max(0, sweep - 1.35), startAng - sweep, r, 4.2 * unit, '#ffe89e', 0.95 * fadeOut, 6 * unit);

        // Two blazing seeker heads actively probing shields inward as they sweep around the ship!
        const probePulse = 0.55 + 0.45 * Math.abs(Math.sin(huntT * Math.PI * 5));
        drawSeekerHead(startAng + sweep, r, 1.05, probePulse * 0.72, fadeOut);
        drawSeekerHead(startAng - sweep, r, 1.05, probePulse * 0.72, fadeOut);

        // Brief impact flash at initial strike point
        if (prog < 0.22) {
          drawSeekerHead(startAng, r, 1.3 * (1 - prog / 0.22), 0, 1 - prog / 0.22);
        }
      }

      // PHASE 2 (prog 0.36 -> 0.70): Both tendrils LOCK ON & WHIP AROUND from opposite sides converging onto the WEAKEST quadrant!
      if (prog >= 0.36 && prog < 0.76) {
        const convT = HB.Math.clamp((prog - 0.36) / 0.32, 0, 1);
        const easeConv = convT * convT * (3 - 2 * convT);
        const fadeOut = prog > 0.68 ? HB.Math.clamp(1 - (prog - 0.68) / 0.08, 0, 1) : 1;

        // Faint fading full-ship scan ring showing the rest of the hull releasing energy into the weak arc
        ctx.strokeStyle = `rgba(255, 76, 102, ${(0.36 * (1 - easeConv) * fadeOut).toFixed(3)})`;
        ctx.lineWidth = 4.2 * unit;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, HB.Math.TWO_PI);
        ctx.stroke();

        // Twin plasma tendrils whipping from opposite side (qLocalAng ± PI) -> slamming into qLocalAng!
        const gapFromWeak = HB.Math.lerp(Math.PI * 0.95, 0.06, easeConv);
        const tailLen = HB.Math.lerp(1.45, 0.62, easeConv);
        const cwHead = qLocalAng - gapFromWeak;
        const ccwHead = qLocalAng + gapFromWeak;

        drawWavyArc(cwHead - tailLen, cwHead, r, 10.0 * unit, '#ff4d6d', 0.90 * fadeOut, 9 * unit);
        drawWavyArc(ccwHead + tailLen, ccwHead, r, 10.0 * unit, '#ff4d6d', 0.90 * fadeOut, 9 * unit);
        drawWavyArc(cwHead - tailLen * 0.55, cwHead, r, 4.8 * unit, '#fff3b8', 0.98 * fadeOut, 5 * unit);
        drawWavyArc(ccwHead + tailLen * 0.55, ccwHead, r, 4.8 * unit, '#fff3b8', 0.98 * fadeOut, 5 * unit);

        drawSeekerHead(cwHead, r, 1.15 + 0.35 * easeConv, 0.45 + 0.50 * easeConv, fadeOut);
        drawSeekerHead(ccwHead, r, 1.15 + 0.35 * easeConv, 0.45 + 0.50 * easeConv, fadeOut);
      }

      // PHASE 3 (prog 0.62 -> 1.00): WEAK-SHIELD FUSION BREACH ERUPTION! Molten crimson-gold detonation hammering into qLocalAng!
      if (prog >= 0.62) {
        const burstT = HB.Math.clamp((prog - 0.62) / 0.38, 0, 1);
        const peak = burstT < 0.24 ? burstT / 0.24 : Math.pow(1 - (burstT - 0.24) / 0.76, 1.15);
        const arcHalf = Math.PI * (0.24 + 0.16 * (1 - burstT));

        // Blinding crimson-gold enveloping breach arc clamped across the weakest quadrant
        drawWavyArc(qLocalAng - arcHalf, qLocalAng + arcHalf, r, (28 * peak + 6) * unit, '#ff2448', 0.94 * peak, 12 * unit);
        drawWavyArc(qLocalAng - arcHalf * 0.85, qLocalAng + arcHalf * 0.85, r, (16 * peak + 3.5) * unit, '#ffd166', 0.98 * peak, 8 * unit);
        drawWavyArc(qLocalAng - arcHalf * 0.62, qLocalAng + arcHalf * 0.62, r, (8.5 * peak + 2.0) * unit, '#fff9e6', 1.0 * peak, 5 * unit);

        // 5 bold jagged fusion lightning forks punching deep INWARD from the weak shield straight into the hull!
        for (let fi = -2; fi <= 2; fi++) {
          const fa = qLocalAng + fi * 0.19;
          const rStart = r + 10 * unit * peak;
          const rMid = (r + hullR * 0.55) * 0.5;
          const rEnd = hullR * (0.48 + Math.abs(fi) * 0.08);
          const j1 = Math.sin(nowSec * 48 + fi * 2.7) * 0.10;
          const j2 = Math.cos(nowSec * 62 - fi * 3.1) * 0.09;
          ctx.strokeStyle = fi === 0 ? `rgba(255, 252, 232, ${(0.98 * peak).toFixed(3)})` : `rgba(255, 198, 92, ${(0.92 * peak).toFixed(3)})`;
          ctx.lineWidth = (fi === 0 ? 8.0 : 4.8) * unit * Math.max(0.4, peak);
          ctx.beginPath();
          ctx.moveTo(Math.cos(fa) * rStart, Math.sin(fa) * rStart);
          ctx.lineTo(Math.cos(fa + j1) * rMid, Math.sin(fa + j1) * rMid);
          ctx.lineTo(Math.cos(fa - j2) * rEnd, Math.sin(fa - j2) * rEnd);
          ctx.stroke();
        }

        // Blazing convergence starburst centered right on the weak shield facing
        drawSeekerHead(qLocalAng, r, 2.55 * peak, 0, peak);
      }

      ctx.restore();
    }

    /** Render curved animated Bézier Siphon Tether ribbons + backward-streaming energy leech orbs */
    _drawActiveTethers(ctx, ships) {
      const nowSec = performance.now() * 0.001;

      for (let i = 0; i < ships.length; i++) {
        const ship = ships[i];
        if (!ship || !ship.alive) continue;

        for (let s = 0; s < ship.weapons.length; s++) {
          const slot = ship.weapons[s];
          if (!slot.tetherActive || !slot.tetherData) continue;

          const td = slot.tetherData;
          const sx = td.startX;
          const sy = td.startY;
          const ex = td.endX;
          const ey = td.endY;
          const isDisrupting = Boolean(td.isLeeching);
          const isBlocked = Boolean(td.isBlocked);
          const hasLatch = Boolean(td.hitTarget);

          const dx = ex - sx;
          const dy = ey - sy;
          const dist = Math.max(1, Math.hypot(dx, dy));
          const nx = -dy / dist;
          const ny = dx / dist;

          // Build jagged forward electric-violet ion lightning path (Ship -> Target)
          const segs = Math.max(5, Math.min(12, Math.round(dist / 36)));
          const jagAmp = hasLatch ? (isBlocked ? 5.5 : 13.5) : 7.0;
          const pts = [{ x: sx, y: sy }];
          for (let j = 1; j < segs; j++) {
            const t = j / segs;
            const env = Math.sin(t * Math.PI);
            const jitter =
              Math.sin(nowSec * 36 + j * 2.7 + s * 1.9) * 0.65 +
              Math.cos(nowSec * 58 - j * 4.1) * 0.35;
            pts.push({
              x: sx + dx * t + nx * jitter * jagAmp * env,
              y: sy + dy * t + ny * jitter * jagAmp * env
            });
          }
          pts.push({ x: ex, y: ey });

          const strokePts = () => {
            ctx.beginPath();
            ctx.moveTo(pts[0].x, pts[0].y);
            for (let j = 1; j < pts.length; j++) {
              ctx.lineTo(pts[j].x, pts[j].y);
            }
            ctx.stroke();
          };

          ctx.save();
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.globalCompositeOperation = 'lighter';

          // Outer electric-violet sheath (muted pale slate when blocked by active shields)
          ctx.strokeStyle = isBlocked
            ? 'rgba(148, 163, 184, 0.28)'
            : isDisrupting
              ? 'rgba(167, 139, 250, 0.50)'
              : 'rgba(139, 92, 246, 0.32)';
          ctx.lineWidth = hasLatch ? (isDisrupting ? 12 : 7.0) : 5.0;
          strokePts();

          // Saturated crackling arc body
          ctx.strokeStyle = isBlocked ? '#cbd5e1' : isDisrupting ? '#c4b5fd' : '#a78bfa';
          ctx.globalAlpha = hasLatch ? (isDisrupting ? 0.94 : 0.62) : 0.45;
          ctx.lineWidth = hasLatch ? (isDisrupting ? 4.2 : 2.4) : 1.8;
          strokePts();

          // White-hot ionized inner filament
          ctx.strokeStyle = isBlocked ? '#e2e8f0' : '#ffffff';
          ctx.globalAlpha = hasLatch ? (isDisrupting ? 0.98 : 0.58) : 0.38;
          ctx.lineWidth = isDisrupting ? 1.8 : 1.1;
          strokePts();

          // Forward-surging ion charge pulses racing Ship -> Target when frying unshielded hull!
          if (hasLatch && isDisrupting && !isBlocked) {
            const pulseCount = 4;
            for (let k = 0; k < pulseCount; k++) {
              const t = (nowSec * 3.1 + k / pulseCount) % 1;
              const fIdx = t * (pts.length - 1);
              const i0 = Math.floor(fIdx);
              const i1 = Math.min(pts.length - 1, i0 + 1);
              const frac = fIdx - i0;
              const ox = HB.Math.lerp(pts[i0].x, pts[i1].x, frac);
              const oy = HB.Math.lerp(pts[i0].y, pts[i1].y, frac);

              ctx.globalAlpha = 0.6;
              ctx.fillStyle = '#a78bfa';
              ctx.beginPath();
              ctx.arc(ox, oy, 6.4, 0, HB.Math.TWO_PI);
              ctx.fill();

              ctx.globalAlpha = 0.98;
              ctx.fillStyle = '#ffffff';
              ctx.beginPath();
              ctx.arc(ox, oy, 2.7, 0, HB.Math.TWO_PI);
              ctx.fill();
            }
          }

          // Contact flare on target (crackling violet arc burst on exposed hull, muted deflection glint on shield)
          if (hasLatch) {
            ctx.globalAlpha = isDisrupting ? 0.92 : 0.55;
            ctx.fillStyle = isBlocked ? '#94a3b8' : isDisrupting ? '#c4b5fd' : '#a78bfa';
            ctx.beginPath();
            ctx.arc(ex, ey, isDisrupting ? 11.0 : 6.5, 0, HB.Math.TWO_PI);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(ex, ey, isDisrupting ? 4.6 : 2.6, 0, HB.Math.TWO_PI);
            ctx.fill();
          }

          ctx.restore();
        }
      }
    }

    /**
     * Toggleable In-Battle Weapon Range & Turret Arc Overlay ([V] or auto-visible in Tactical Pause):
     * - Subtle dashed max-range rings per active weapon group (LMB cyan, RMB emerald, AUTO amber)
     * - Translucent firing arc wedges for every rotating turret on the player's ship
     */
    _drawPlayerTacticalArcs(ctx, player, camera) {
      if (!player || !player.alive || !player.weapons) return;
      const b = player.body;
      const invZ = 1 / Math.max(camera.zoom, 0.12);
      const groupPalette = {
        primary: { rgb: '76, 201, 240', tag: 'LMB' },
        secondary: { rgb: '82, 229, 183', tag: 'RMB' },
        auto: { rgb: '244, 185, 66', tag: 'AUTO' }
      };

      ctx.save();

      // 1. Turret Firing Arc Wedges (underneath ship hull so broadside & wing coverage reads instantly)
      const capWedgeR =
        player.def && player.def.shipClass === 'Cruiser'
          ? 390
          : player.def && player.def.shipClass === 'Frigate'
            ? 310
            : 240;
      for (let i = 0; i < player.weapons.length; i++) {
        const sl = player.weapons[i];
        if (!sl || !sl.mount || sl.mount.kind !== 'turret') continue;
        const pal = groupPalette[sl.controlGroup] || groupPalette.secondary;
        const mountPos = player.getMountWorldPos(sl);
        const wRange =
          sl.def && sl.def.range && sl.def.range < 5000 && !sl.def.isMine
            ? sl.def.range
            : capWedgeR;
        const wedgeR = Math.min(wRange, capWedgeR);
        const worldArcCenter = b.angle + (sl.mount.arcCenter || 0);
        const halfArc = (sl.mount.arcWidth || 2.75) * 0.5;
        const startA = worldArcCenter - halfArc;
        const endA = worldArcCenter + halfArc;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(mountPos.x, mountPos.y);
        ctx.arc(mountPos.x, mountPos.y, wedgeR, startA, endA);
        ctx.closePath();
        ctx.fillStyle = `rgba(${pal.rgb}, 0.08)`;
        ctx.fill();

        ctx.strokeStyle = `rgba(${pal.rgb}, 0.34)`;
        ctx.lineWidth = Math.max(1.0, 1.15 * Math.min(invZ, 3.0));
        ctx.stroke();
        ctx.restore();
      }

      // 2. Dashed Max-Range Rings per active weapon group (skipping infinite-range Drift Mines)
      const groupOrder = ['primary', 'secondary', 'auto'];
      const rings = [];
      for (let g = 0; g < groupOrder.length; g++) {
        const grp = groupOrder[g];
        let maxR = 0;
        for (let i = 0; i < player.weapons.length; i++) {
          const sl = player.weapons[i];
          if (!sl || sl.controlGroup !== grp || !sl.def) continue;
          if (sl.def.isMine || !sl.def.range || sl.def.range > 5000) continue;
          if (sl.def.range > maxR) maxR = sl.def.range;
        }
        if (maxR > 0) {
          rings.push({ grp, range: maxR, pal: groupPalette[grp] });
        }
      }

      const fontPx = HB.Math.clamp(10.5 * invZ, 10, 44);
      ctx.font = `700 ${fontPx.toFixed(1)}px ui-monospace, Menlo, Consolas, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';

      for (let rIdx = 0; rIdx < rings.length; rIdx++) {
        const ring = rings[rIdx];
        const r = ring.range;
        ctx.save();
        ctx.strokeStyle = `rgba(${ring.pal.rgb}, 0.22)`;
        ctx.lineWidth = Math.max(1.0, 1.25 * Math.min(invZ, 3.5));
        ctx.setLineDash([8 * Math.min(invZ, 4.0), 7 * Math.min(invZ, 4.0)]);
        ctx.beginPath();
        ctx.arc(b.x, b.y, r, 0, HB.Math.TWO_PI);
        ctx.stroke();
        ctx.setLineDash([]);

        // Stagger label horizontally if another ring has nearly identical radius
        let xShift = 0;
        for (let prev = 0; prev < rIdx; prev++) {
          if (Math.abs(rings[prev].range - r) < 42) {
            xShift += 74 * Math.min(invZ, 2.5);
          }
        }
        const lx = b.x + xShift;
        const ly = b.y - r - 4 * Math.min(invZ, 2.5);
        ctx.fillStyle = `rgba(${ring.pal.rgb}, 0.78)`;
        ctx.fillText(`${ring.pal.tag} ${Math.round(r)}m`, lx, ly);
        ctx.restore();
      }

      ctx.restore();
    }

    /**
     * Fixed-Hardpoint Nose Bore-Sight Guide:
     * Drawn whenever the player's ship has at least one fixed forward hardpoint (Fighter / Corvette bow guns)
     * so nose-gun aim line is immediately readable against the mouse turret reticle.
     */
    _drawPlayerBoreSight(ctx, player, camera) {
      if (!player || !player.alive || !player.weapons) return;
      let hasFixedHardpoint = false;
      for (let i = 0; i < player.weapons.length; i++) {
        const sl = player.weapons[i];
        if (sl && sl.mount && sl.mount.kind === 'hardpoint') {
          hasFixedHardpoint = true;
          break;
        }
      }
      if (!hasFixedHardpoint) return;

      const b = player.body;
      const invZ = 1 / Math.max(camera.zoom, 0.22);
      const startDist = (player.def.shieldRadius || b.radius + 12) + 12;
      const guideLen = 260;
      const endDist = startDist + guideLen;
      const midDist = startDist + guideLen * 0.5;
      const tick = 5.5 * invZ;
      const midTick = 3.0 * invZ;

      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);

      // Subtle clean dashed bore-sight beam extending ~260m ahead of ship nose
      ctx.strokeStyle = 'rgba(126, 232, 255, 0.28)';
      ctx.lineWidth = 1.15 * invZ;
      ctx.setLineDash([6 * invZ, 6 * invZ]);
      ctx.beginPath();
      ctx.moveTo(startDist, 0);
      ctx.lineTo(endDist, 0);
      ctx.stroke();
      ctx.setLineDash([]);

      // Tiny crisp midpoint reference tick
      ctx.strokeStyle = 'rgba(126, 232, 255, 0.34)';
      ctx.lineWidth = 1.1 * invZ;
      ctx.beginPath();
      ctx.moveTo(midDist, -midTick);
      ctx.lineTo(midDist, midTick);
      ctx.stroke();

      // Tiny crisp crosshair tick at ~260m nose bore-sight tip
      ctx.strokeStyle = 'rgba(126, 232, 255, 0.68)';
      ctx.lineWidth = 1.35 * invZ;
      ctx.beginPath();
      ctx.moveTo(endDist, -tick);
      ctx.lineTo(endDist, tick);
      ctx.moveTo(endDist - tick * 0.75, 0);
      ctx.lineTo(endDist + tick * 0.85, 0);
      ctx.stroke();

      ctx.restore();
    }

    /** Crisp pulsing hostile corner brackets around the manually locked target */
    _drawTargetLockBracket(ctx, target, camera) {
      if (!target || !target.alive) {
        this._lastLockedTargetId = null;
        return;
      }
      const now = performance.now();
      const targetKey = target.id || target.name;
      if (this._lastLockedTargetId !== targetKey) {
        this._lastLockedTargetId = targetKey;
        this._lockAcquireAt = now;
      }
      const acquireAge = Math.max(0, (now - (this._lockAcquireAt || 0)) * 0.001);
      // Crisp LoL-style damped spring: snaps inward from 1.46x with slight overshoot and settles cleanly in 0.28s
      const springScale =
        acquireAge < 0.36
          ? 1.0 + 0.46 * Math.exp(-13.5 * acquireAge) * Math.cos(22.0 * acquireAge)
          : 1.0;
      const acquireFlash = acquireAge < 0.16 ? 1 - acquireAge / 0.16 : 0;

      const b = target.body;
      const invZ = 1 / Math.max(camera.getEffectiveZoom ? camera.getEffectiveZoom() : camera.zoom, 0.12);
      const pulse = 0.5 + 0.5 * Math.sin(now * 0.0075);
      const baseR = Math.max(
        (target.def && target.def.shieldRadius ? target.def.shieldRadius : b.radius + 10) + 6,
        b.radius + 12
      );
      const pad = (3.5 + pulse * 3.0) * Math.min(invZ, 3.0);
      const half = (baseR + pad) * springScale;
      const arm = HB.Math.clamp(half * 0.34, 9 * Math.min(invZ, 2.5), 28 * Math.min(invZ, 2.5));

      ctx.save();
      ctx.translate(b.x, b.y);

      // Outer subtle glow pass (brightens crisp white-coral during acquire snap)
      ctx.strokeStyle = acquireFlash > 0.15
        ? `rgba(255, 226, 210, ${(0.34 + acquireFlash * 0.55).toFixed(3)})`
        : `rgba(255, 92, 88, ${(0.28 + pulse * 0.2).toFixed(3)})`;
      ctx.lineWidth = (3.8 + acquireFlash * 2.2) * Math.min(invZ, 2.6);
      ctx.lineCap = 'square';
      const drawCorners = () => {
        ctx.beginPath();
        // Top-left
        ctx.moveTo(-half, -half + arm);
        ctx.lineTo(-half, -half);
        ctx.lineTo(-half + arm, -half);
        // Top-right
        ctx.moveTo(half - arm, -half);
        ctx.lineTo(half, -half);
        ctx.lineTo(half, -half + arm);
        // Bottom-right
        ctx.moveTo(half, half - arm);
        ctx.lineTo(half, half);
        ctx.lineTo(half - arm, half);
        // Bottom-left
        ctx.moveTo(-half + arm, half);
        ctx.lineTo(-half, half);
        ctx.lineTo(-half, half - arm);
        ctx.stroke();
      };
      drawCorners();

      // Crisp bright inner corner brackets
      ctx.strokeStyle = acquireFlash > 0.2
        ? `rgba(255, 248, 240, ${(0.85 + acquireFlash * 0.15).toFixed(3)})`
        : `rgba(255, 118, 102, ${(0.78 + pulse * 0.2).toFixed(3)})`;
      ctx.lineWidth = 1.6 * Math.min(invZ, 2.6);
      drawCorners();

      // Tiny top center lock diamond chevron
      const pipS = 3.2 * Math.min(invZ, 2.2);
      const pipY = -half - 4.5 * Math.min(invZ, 2.2);
      ctx.fillStyle = '#ff6b5e';
      ctx.beginPath();
      ctx.moveTo(0, pipY - pipS);
      ctx.lineTo(pipS, pipY);
      ctx.lineTo(0, pipY + pipS);
      ctx.lineTo(-pipS, pipY);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }

    /** Pick representative projectile weapon for the player's target lead indicator pip */
    _getPlayerLeadWeaponDef(player) {
      if (!player || !player.weapons) return null;
      const isProjectileLeadable = (w, allowHoming) => {
        if (!w || w.isMine) return false;
        if (w.fireMode !== 'projectile' && w.fireMode !== 'rotary') return false;
        if (!w.projectileSpeed || w.projectileSpeed >= 5000) return false;
        if (!allowHoming && w.homingTurnRate) return false;
        return true;
      };

      // Priority 1: Non-homing projectile weapon in Primary, then Secondary
      const groups = ['primary', 'secondary'];
      for (let g = 0; g < groups.length; g++) {
        for (let i = 0; i < player.weapons.length; i++) {
          const sl = player.weapons[i];
          if (sl && sl.controlGroup === groups[g] && isProjectileLeadable(sl.def, false)) {
            return sl.def;
          }
        }
      }
      // Priority 2: Homing projectile weapon in Primary, then Secondary (if player has only missiles/torpedoes)
      for (let g = 0; g < groups.length; g++) {
        for (let i = 0; i < player.weapons.length; i++) {
          const sl = player.weapons[i];
          if (sl && sl.controlGroup === groups[g] && isProjectileLeadable(sl.def, true)) {
            return sl.def;
          }
        }
      }
      return null;
    }

    /**
     * First-Order Target Lead Indicator Pip:
     * Shows where to aim manual projectile weapons (Rockets, Plasma, Flak, Autocannon, Railgun, Mortar)
     * accounting for relative velocity (target.v - player.v * inheritFactor), clamped <= 2.2s.
     */
    _drawTargetLeadPip(ctx, player, target, camera) {
      if (!player || !player.alive || !target || !target.alive) return;
      const dx = target.body.x - player.body.x;
      const dy = target.body.y - player.body.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 1650 || dist < 12) return;

      const w = this._getPlayerLeadWeaponDef(player);
      if (!w) return;

      const effSpeed =
        w.maxProjectileSpeed && w.maxProjectileSpeed > w.projectileSpeed
          ? w.projectileSpeed * 0.35 + w.maxProjectileSpeed * 0.65
          : w.projectileSpeed;
      if (!effSpeed || effSpeed <= 1) return;

      const inheritFactor = w.inheritVelocityFactor !== undefined ? w.inheritVelocityFactor : 0.25;
      const rvx = target.body.vx - player.body.vx * inheritFactor;
      const rvy = target.body.vy - player.body.vy * inheritFactor;

      // Two-pass first-order intercept time, clamped cleanly to <= 2.2s
      let t = HB.Math.clamp(dist / effSpeed, 0, 2.2);
      const px1 = target.body.x + rvx * t;
      const py1 = target.body.y + rvy * t;
      t = HB.Math.clamp(HB.Math.dist(player.body.x, player.body.y, px1, py1) / effSpeed, 0, 2.2);

      const leadX = target.body.x + rvx * t;
      const leadY = target.body.y + rvy * t;

      const invZ = 1 / Math.max(camera.zoom, 0.14);
      const r = 8 * invZ;

      ctx.save();

      // Clean thin dotted connector from locked target center to lead pip
      const leadShift = HB.Math.dist(target.body.x, target.body.y, leadX, leadY);
      if (leadShift > r * 0.8) {
        ctx.strokeStyle = 'rgba(255, 198, 108, 0.42)';
        ctx.lineWidth = 1.1 * invZ;
        ctx.setLineDash([3 * invZ, 4 * invZ]);
        ctx.beginPath();
        ctx.moveTo(target.body.x, target.body.y);
        ctx.lineTo(leadX, leadY);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Crisp open Lead Diamond Pip (~8px screen-invariant radius)
      ctx.translate(leadX, leadY);
      ctx.strokeStyle = 'rgba(255, 214, 118, 0.9)';
      ctx.lineWidth = 1.55 * invZ;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r, 0);
      ctx.closePath();
      ctx.stroke();

      // Tiny crisp center aim dot
      ctx.fillStyle = '#ffe7a3';
      ctx.beginPath();
      ctx.arc(0, 0, 1.55 * invZ, 0, HB.Math.TWO_PI);
      ctx.fill();

      ctx.restore();
    }

    /**
     * World-of-Warships style Naval Broadside Reticle & Active-Arc Hull Wedge:
     * - Draws subtle active-arc firing sector(s) around player Corvette/Frigate ONLY for manual turrets whose arc covers the cursor.
     * - Draws crisp turret bearing pips orbiting the aim reticle:
     *   ● Solid glowing dot = In arc + aimed (< 10°) + loaded & ready to fire
     *   ○ Hollow crisp ring = In arc, turret still slewing onto cursor
     *   ◔ Radial reload pie = Reloading magazine or salvo cooldown
     *   · Faint slate tick  = Out of firing arc
     *   × Dim red cross     = Mount knocked offline
     */
    _drawTurretAimReticle(ctx, player, camera) {
      const ax = player.controls.aimWorldX;
      const ay = player.controls.aimWorldY;
      if (ax === null || ay === null) return;
      const invZ = 1 / Math.max(camera.zoom, 0.28);
      const r = 11.5 * invZ;

      const manualSlots = [];
      for (let i = 0; i < player.weapons.length; i++) {
        const sl = player.weapons[i];
        if (
          !sl.mount ||
          sl.controlGroup === 'auto' ||
          sl.controlGroup === 'steady' ||
          sl.controlGroup === 'secondary_bank'
        ) {
          continue;
        }
        manualSlots.push(sl);
      }

      // 1. Subtle Active-Arc Hull Wedge around player Corvette/Frigate/Destroyer/Cruiser for manual turrets that can bear on cursor
      if (
        player.def &&
        (player.def.shipClass === 'Corvette' ||
          player.def.shipClass === 'Frigate' ||
          player.def.shipClass === 'Destroyer' ||
          player.def.shipClass === 'Cruiser') &&
        manualSlots.length > 0
      ) {
        ctx.save();
        ctx.translate(player.body.x, player.body.y);
        ctx.rotate(player.body.angle);
        const wedgeInner = player.body.radius * 0.92;
        const wedgeOuter =
          (player.def.shieldRadius || player.body.radius + 26) +
          (player.def.shipClass === 'Cruiser'
            ? 92
            : player.def.shipClass === 'Destroyer'
              ? 78
              : player.def.shipClass === 'Frigate'
                ? 68
                : 48);
        for (let i = 0; i < manualSlots.length; i++) {
          const sl = manualSlots[i];
          if (sl.offline || !sl.canBearOnCursor || sl.mount.kind !== 'turret') continue;
          const arcW = sl.mount.arcWidth || Math.PI;
          if (arcW >= Math.PI * 1.92) continue;
          const cA = sl.mount.arcCenter || 0;
          const halfA = arcW * 0.5;
          const isPrimary = sl.controlGroup === 'primary';
          const fillRgba = isPrimary ? 'rgba(76, 201, 240, 0.055)' : 'rgba(82, 229, 183, 0.065)';
          const edgeRgba = isPrimary ? 'rgba(76, 201, 240, 0.24)' : 'rgba(82, 229, 183, 0.28)';

          ctx.fillStyle = fillRgba;
          ctx.beginPath();
          ctx.arc(0, 0, wedgeOuter, cA - halfA, cA + halfA);
          ctx.arc(0, 0, wedgeInner, cA + halfA, cA - halfA, true);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = edgeRgba;
          ctx.lineWidth = Math.max(1.0, 1.2 * invZ);
          ctx.beginPath();
          ctx.moveTo(Math.cos(cA - halfA) * wedgeInner, Math.sin(cA - halfA) * wedgeInner);
          ctx.lineTo(Math.cos(cA - halfA) * wedgeOuter, Math.sin(cA - halfA) * wedgeOuter);
          ctx.moveTo(Math.cos(cA + halfA) * wedgeInner, Math.sin(cA + halfA) * wedgeInner);
          ctx.lineTo(Math.cos(cA + halfA) * wedgeOuter, Math.sin(cA + halfA) * wedgeOuter);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 2. Aim Reticle + World-of-Warships Bearing Pips
      ctx.save();
      ctx.translate(ax, ay);

      // Subtle crosshair ticks
      ctx.strokeStyle = 'rgba(200, 232, 255, 0.52)';
      ctx.lineWidth = 1.25 * invZ;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, HB.Math.TWO_PI);
      ctx.moveTo(-r - 3 * invZ, 0);
      ctx.lineTo(-r + 2.5 * invZ, 0);
      ctx.moveTo(r - 2.5 * invZ, 0);
      ctx.lineTo(r + 3 * invZ, 0);
      ctx.moveTo(0, -r - 3 * invZ);
      ctx.lineTo(0, -r + 2.5 * invZ);
      ctx.moveTo(0, r - 2.5 * invZ);
      ctx.lineTo(0, r + 3 * invZ);
      ctx.stroke();

      const total = manualSlots.length;
      const orbitR = r + 7.5 * invZ;
      for (let pipIdx = 0; pipIdx < total; pipIdx++) {
        const sl = manualSlots[pipIdx];
        const w = sl.def;
        const angle =
          total <= 2
            ? -Math.PI * 0.5 + (pipIdx === 0 ? -0.42 : 0.42)
            : -Math.PI * 0.5 + (pipIdx / total) * HB.Math.TWO_PI;
        const px = Math.cos(angle) * orbitR;
        const py = Math.sin(angle) * orbitR;
        const pipR = (sl.mount.size === 'medium' ? 3.4 : 2.6) * invZ;
        const activeCol = sl.controlGroup === 'primary' ? '#4cc9f0' : '#52e5b7';

        if (sl.offline) {
          // Knocked offline: dim red ×
          ctx.strokeStyle = 'rgba(248, 113, 113, 0.85)';
          ctx.lineWidth = 1.4 * invZ;
          ctx.beginPath();
          ctx.moveTo(px - pipR * 0.75, py - pipR * 0.75);
          ctx.lineTo(px + pipR * 0.75, py + pipR * 0.75);
          ctx.moveTo(px + pipR * 0.75, py - pipR * 0.75);
          ctx.lineTo(px - pipR * 0.75, py + pipR * 0.75);
          ctx.stroke();
          continue;
        }

        if (!sl.canBearOnCursor) {
          // Out of firing arc: faint slate dash tick
          ctx.fillStyle = 'rgba(148, 175, 206, 0.28)';
          ctx.beginPath();
          ctx.arc(px, py, pipR * 0.55, 0, HB.Math.TWO_PI);
          ctx.fill();
          continue;
        }

        // Compute reload / salvo cooldown progress (0 -> 1 ready) using hull cooldown multiplier
        const cdMult = typeof player.getWeaponCooldownMult === 'function' ? player.getWeaponCooldownMult() : 1;
        let reloadFrac = 1;
        if ((sl.reloadTimer || 0) > 0 && w && w.reloadTime > 0) {
          reloadFrac = HB.Math.clamp(1 - sl.reloadTimer / Math.max(0.05, w.reloadTime * cdMult), 0, 1);
        } else if ((sl.cooldownTimer || 0) > 0.14 && w && (w.cooldown || 0) > 0.35) {
          reloadFrac = HB.Math.clamp(1 - sl.cooldownTimer / Math.max(0.05, w.cooldown * cdMult), 0, 1);
        }

        if (reloadFrac < 0.99) {
          // Reloading / cooling down: radial pie ◔
          ctx.strokeStyle = 'rgba(148, 175, 206, 0.45)';
          ctx.lineWidth = 1.15 * invZ;
          ctx.beginPath();
          ctx.arc(px, py, pipR, 0, HB.Math.TWO_PI);
          ctx.stroke();

          ctx.strokeStyle = w && w.zeroEnergy ? '#fbbf24' : activeCol;
          ctx.lineWidth = 1.85 * invZ;
          ctx.beginPath();
          ctx.arc(px, py, pipR, -Math.PI * 0.5, -Math.PI * 0.5 + reloadFrac * HB.Math.TWO_PI);
          ctx.stroke();
          continue;
        }

        const isSlewing = sl.mount.kind === 'turret' && (sl.aimErrorRad || 0) > 0.18;
        if (isSlewing) {
          // In arc, slewing onto cursor: hollow crisp ring ○
          ctx.strokeStyle = activeCol;
          ctx.lineWidth = 1.65 * invZ;
          ctx.beginPath();
          ctx.arc(px, py, pipR, 0, HB.Math.TWO_PI);
          ctx.stroke();
        } else {
          // In arc + aimed + loaded & READY: solid glowing dot ●
          ctx.fillStyle = activeCol;
          ctx.beginPath();
          ctx.arc(px, py, pipR, 0, HB.Math.TWO_PI);
          ctx.fill();

          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(px, py, pipR * 0.42, 0, HB.Math.TWO_PI);
          ctx.fill();
        }
      }
      ctx.restore();

      if (player.usesSecondaryCapacitor) {
        ctx.save();
        const capFrac = HB.Math.clamp(
          (player.secCap || 0) / Math.max(1, player.secCapMax || 100),
          0,
          1
        );
        const locked = Boolean(player.secCapLocked);
        const firing = Boolean(player.secCapFiring);
        const arcR = 23 * invZ;
        const span = Math.PI * 0.72;
        const startA = Math.PI * 0.5 - span * 0.5;
        const endA = startA + span;

        // Subtle track under cursor reticle
        ctx.strokeStyle = 'rgba(148, 175, 206, 0.24)';
        ctx.lineWidth = 2.0 * invZ;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(ax, ay, arcR, startA, endA);
        ctx.stroke();

        // Live charge fill (cyan when ready, bright cyan when firing, amber during 0->25% lockout)
        if (capFrac > 0.005) {
          ctx.strokeStyle = locked
            ? 'rgba(251, 191, 36, 0.88)'
            : firing
              ? 'rgba(125, 211, 252, 0.96)'
              : 'rgba(56, 189, 248, 0.72)';
          ctx.lineWidth = (firing ? 2.6 : 2.1) * invZ;
          ctx.beginPath();
          ctx.arc(ax, ay, arcR, startA, startA + span * capFrac);
          ctx.stroke();
        }

        // Faint cone-generosity ticks around ship->cursor aim line so 10° vs 46° feels tactile
        const bankDef =
          typeof player.getSecondaryBankWeaponDef === 'function'
            ? player.getSecondaryBankWeaponDef()
            : null;
        if (bankDef && bankDef.pdConeDeg > 0) {
          const secRangeMult = (player.def && player.def.secondaryRangeMult) || 1.0;
          const aimAng = Math.atan2(ay - player.body.y, ax - player.body.x);
          const localAim = HB.Math.angleDelta(player.body.angle, aimAng);
          const bankSlots = (player.weapons || []).filter(
            (sl) => sl && sl.controlGroup === 'secondary_bank' && !sl.offline && (sl.ionFriedTimer || 0) <= 0
          );
          let canBearSec = bankSlots.length > 0;
          let restrictedMount = null;
          if (bankSlots.length > 0) {
            canBearSec = false;
            for (let i = 0; i < bankSlots.length; i++) {
              const m = bankSlots[i].mount;
              const arcW = (m && m.arcWidth) || Math.PI * 2;
              if (arcW < Math.PI * 1.92) restrictedMount = m;
              if (arcW >= Math.PI * 1.92) {
                canBearSec = true;
                break;
              }
              const rel = HB.Math.angleDelta((m && m.arcCenter) || 0, localAim);
              if (Math.abs(rel) <= arcW * 0.5 + 0.16) {
                canBearSec = true;
                break;
              }
            }
          }

          // For restricted-arc secondary banks (e.g. Bomber 165° aft tail turret), show subtle aft firing-arc guide
          if (restrictedMount && (canBearSec || player.secCapOutOfArc || firing)) {
            const cA = player.body.angle + (restrictedMount.arcCenter || Math.PI);
            const hA = (restrictedMount.arcWidth || Math.PI * 0.9) * 0.5;
            const guideR = (player.body.radius || 32) + 38;
            ctx.save();
            ctx.strokeStyle = player.secCapOutOfArc
              ? 'rgba(251, 191, 36, 0.52)'
              : firing
                ? 'rgba(56, 189, 248, 0.42)'
                : 'rgba(56, 189, 248, 0.18)';
            ctx.lineWidth = (player.secCapOutOfArc || firing ? 1.7 : 1.1) * invZ;
            if (player.secCapOutOfArc) ctx.setLineDash([5 * invZ, 4 * invZ]);
            ctx.beginPath();
            ctx.arc(player.body.x, player.body.y, guideR, cA - hA, cA + hA);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();
          }

          if (canBearSec) {
            const halfCone = (bankDef.pdConeDeg * 0.5) * HB.Math.DEG_TO_RAD;
            const effRange = (bankDef.range || 680) * secRangeMult;
            const coneR = Math.min(Math.hypot(ax - player.body.x, ay - player.body.y), effRange);
            if (coneR > (player.body.radius || 32) + 28) {
              ctx.strokeStyle = firing
                ? 'rgba(56, 189, 248, 0.34)'
                : 'rgba(56, 189, 248, 0.11)';
              ctx.lineWidth = (firing ? 1.5 : 1.0) * invZ;
              ctx.beginPath();
              ctx.arc(player.body.x, player.body.y, coneR, aimAng - halfCone, aimAng + halfCone);
              ctx.stroke();
            }
          }
        }
        ctx.restore();
      }
    }

    /** Subtle pulsing amber objective ring around living Convoy Freighters in RAID mode */
    _drawRaidFreighterObjectiveRing(ctx, freighter, camera) {
      if (!freighter || !freighter.alive) return;
      const b = freighter.body;
      const invZ = 1 / Math.max(camera.zoom, 0.14);
      const pulse = 0.5 + 0.5 * Math.sin(Date.now() * 0.0068 + b.x * 0.01);
      const r = b.radius + 11 + pulse * 4;

      ctx.save();
      ctx.translate(b.x, b.y);

      // Soft pulsing amber dashed target ring
      ctx.strokeStyle = `rgba(255, 190, 74, ${(0.38 + pulse * 0.34).toFixed(3)})`;
      ctx.lineWidth = Math.max(1.5, 1.8 * Math.min(invZ, 2.4));
      ctx.setLineDash([7 * Math.min(invZ, 2.2), 5 * Math.min(invZ, 2.2)]);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, HB.Math.TWO_PI);
      ctx.stroke();
      ctx.setLineDash([]);

      // 4 crisp amber cardinal diamond pips on ring
      const pip = 3.2 * Math.min(invZ, 2.1);
      ctx.fillStyle = `rgba(255, 212, 108, ${(0.72 + pulse * 0.25).toFixed(3)})`;
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI * 0.5;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        ctx.beginPath();
        ctx.moveTo(px, py - pip);
        ctx.lineTo(px + pip, py);
        ctx.lineTo(px, py + pip);
        ctx.lineTo(px - pip, py);
        ctx.closePath();
        ctx.fill();
      }

      // Subtle overhead TARGET tag
      const fontSize = HB.Math.clamp(9.5 * Math.min(invZ, 2.1), 9, 18);
      ctx.font = `800 ${fontSize.toFixed(1)}px ui-monospace, Menlo, Consolas, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = `rgba(255, 214, 118, ${(0.76 + pulse * 0.2).toFixed(3)})`;
      ctx.fillText(`TARGET · ${freighter.shortTag || 'CVY'}`, 0, -r - 4 * Math.min(invZ, 2.0));
      ctx.restore();
    }

    /** Screen-edge directional chevron whenever an enemy, Siege Bastion, or allied wingman leaves the viewport */
    _drawOffscreenTargetIndicator(ctx, player, targetShip, camera, world, placedIndicators) {
      if (
        player &&
        typeof targetShip.isCloakedFrom === 'function' &&
        targetShip.isCloakedFrom(player.team)
      ) {
        return;
      }
      const isSiegeBastion = Boolean(targetShip.isSiegeBastion);
      if (targetShip.isOrbitalBase && !isSiegeBastion && (!world || world.lockedTarget !== targetShip)) {
        return;
      }
      const screenPos = camera.worldToScreen(targetShip.body.x, targetShip.body.y);
      const isFreighter = Boolean(targetShip.isFreighter);
      const isRaidObjective = Boolean(
        isFreighter && world && world.convoy && world.convoy.active && world.convoy.side === 'raid'
      );
      const margin = isRaidObjective || isSiegeBastion ? 54 : 44;

      if (
        screenPos.x >= margin &&
        screenPos.x <= this.width - margin &&
        screenPos.y >= margin &&
        screenPos.y <= this.height - margin
      ) {
        return;
      }

      const cx = this.width * 0.5;
      const cy = this.height * 0.5;
      const dx = screenPos.x - cx;
      const dy = screenPos.y - cy;
      const angle = Math.atan2(dy, dx);

      const maxX = cx - margin;
      const maxY = cy - margin;
      const scaleX = Math.abs(dx) > 0.001 ? maxX / Math.abs(dx) : Infinity;
      const scaleY = Math.abs(dy) > 0.001 ? maxY / Math.abs(dy) : Infinity;
      const t = Math.min(scaleX, scaleY);

      let ix = cx + dx * t;
      let iy = cy + dy * t;
      if (Array.isArray(placedIndicators)) {
        const onVerticalEdge = scaleX <= scaleY;
        const step = onVerticalEdge ? 34 : 52;
        const collides = (px, py) => {
          for (let k = 0; k < placedIndicators.length; k++) {
            const p = placedIndicators[k];
            if (Math.abs(px - p.x) < 40 && Math.abs(py - p.y) < 30) return true;
          }
          return false;
        };
        if (collides(ix, iy)) {
          for (let attempt = 1; attempt <= 8; attempt++) {
            const sign = attempt % 2 === 1 ? 1 : -1;
            const mult = Math.ceil(attempt / 2);
            const nx = onVerticalEdge ? ix : HB.Math.clamp(ix + sign * mult * step, margin, this.width - margin);
            const ny = onVerticalEdge ? HB.Math.clamp(iy + sign * mult * step, margin, this.height - margin) : iy;
            if (!collides(nx, ny)) {
              ix = nx;
              iy = ny;
              break;
            }
          }
        }
        placedIndicators.push({ x: ix, y: iy });
      }
      const distance = Math.round(
        HB.Math.dist(player.body.x, player.body.y, targetShip.body.x, targetShip.body.y)
      );

      // Orbital Siege: prominent faction-colored Bastion objective indicator
      if (isSiegeBastion) {
        const isAllyB = targetShip.team === player.team;
        const pulse = 0.5 + 0.5 * Math.sin(Date.now() * 0.0075);
        const colMain = isAllyB ? '#4cc9f0' : '#ff7043';
        const colLight = isAllyB ? '#a6f0ff' : '#ffbfa8';
        ctx.save();
        ctx.translate(ix, iy);

        const haloR = 13 + pulse * 3.5;
        ctx.strokeStyle = isAllyB
          ? `rgba(76, 201, 240, ${(0.35 + pulse * 0.45).toFixed(3)})`
          : `rgba(255, 112, 67, ${(0.38 + pulse * 0.45).toFixed(3)})`;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * HB.Math.TWO_PI + Math.PI / 8;
          const ox = Math.cos(a) * haloR;
          const oy = Math.sin(a) * haloR;
          if (k === 0) ctx.moveTo(ox, oy);
          else ctx.lineTo(ox, oy);
        }
        ctx.closePath();
        ctx.stroke();

        ctx.fillStyle = isAllyB ? 'rgba(76, 201, 240, 0.25)' : 'rgba(255, 112, 67, 0.28)';
        ctx.strokeStyle = colMain;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * HB.Math.TWO_PI + Math.PI / 8;
          const ox = Math.cos(a) * 8.5;
          const oy = Math.sin(a) * 8.5;
          if (k === 0) ctx.moveTo(ox, oy);
          else ctx.lineTo(ox, oy);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.save();
        ctx.rotate(angle);
        ctx.fillStyle = colMain;
        ctx.beginPath();
        ctx.moveTo(16.5, 0);
        ctx.lineTo(9.5, 4.5);
        ctx.lineTo(11.5, 0);
        ctx.lineTo(9.5, -4.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        const labelY = iy > this.height - 76 ? -24 : 21;
        ctx.font = '800 9.5px ui-monospace, Menlo, Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = colLight;
        ctx.fillText(isAllyB ? 'DEFEND · BASTION' : 'TARGET · BASTION', 0, labelY);
        ctx.font = '700 9.5px ui-monospace, Menlo, Consolas, monospace';
        ctx.fillStyle = '#e7eef7';
        ctx.fillText(`${distance}m`, 0, labelY + (iy > this.height - 76 ? -12 : 12));
        ctx.restore();
        return;
      }

      // Convoy RAID mode: pulsing amber TARGET · CONVOY diamond chevron + distance readout
      if (isRaidObjective) {
        const pulse = 0.5 + 0.5 * Math.sin(Date.now() * 0.0085 + (targetShip.body.x || 0) * 0.02);
        ctx.save();
        ctx.translate(ix, iy);

        // Pulsing outer amber diamond halo
        const haloR = 12 + pulse * 4;
        ctx.strokeStyle = `rgba(255, 188, 66, ${(0.35 + pulse * 0.45).toFixed(3)})`;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(0, -haloR);
        ctx.lineTo(haloR, 0);
        ctx.lineTo(0, haloR);
        ctx.lineTo(-haloR, 0);
        ctx.closePath();
        ctx.stroke();

        // Crisp inner amber diamond + directional tip
        ctx.fillStyle = 'rgba(255, 180, 56, 0.28)';
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.lineTo(8, 0);
        ctx.lineTo(0, 8);
        ctx.lineTo(-8, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.save();
        ctx.rotate(angle);
        ctx.fillStyle = '#ffbe42';
        ctx.beginPath();
        ctx.moveTo(16, 0);
        ctx.lineTo(9, 4.5);
        ctx.lineTo(11, 0);
        ctx.lineTo(9, -4.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // Crisp TARGET · CONVOY + distance readout clamped comfortably inside screen edges
        const labelY = iy > this.height - 76 ? -24 : 21;
        ctx.font = '800 9.5px ui-monospace, Menlo, Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffd670';
        ctx.fillText(`TARGET · CONVOY`, 0, labelY);
        ctx.font = '700 9.5px ui-monospace, Menlo, Consolas, monospace';
        ctx.fillStyle = '#fff0c2';
        ctx.fillText(`${targetShip.shortTag || 'CVY'} · ${distance}m`, 0, labelY + 11);
        ctx.restore();
        return;
      }

      const isAlly = targetShip.team === player.team;
      const isCruiser = targetShip.def && targetShip.def.shipClass === 'Cruiser';
      const isFrigate = targetShip.def && targetShip.def.shipClass === 'Frigate';
      const isCorvette = targetShip.def && targetShip.def.shipClass === 'Corvette';
      const chevScale = isCruiser ? 1.82 : isFrigate ? 1.54 : isCorvette ? 1.28 : isFreighter ? 1.1 : isAlly ? 0.88 : 1.0;

      ctx.save();
      ctx.translate(ix, iy);

      // Directional chevron (gold for Freighters, cyan-mint for friendly wingmen, red for enemies)
      ctx.save();
      ctx.rotate(angle);
      ctx.fillStyle = isFreighter
        ? '#f4b942'
        : isAlly
          ? 'rgba(82, 229, 183, 0.82)'
          : '#ef5350';
      ctx.beginPath();
      ctx.moveTo(12 * chevScale, 0);
      ctx.lineTo(-7 * chevScale, 7 * chevScale);
      ctx.lineTo(-3 * chevScale, 0);
      ctx.lineTo(-7 * chevScale, -7 * chevScale);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Distance tag
      ctx.font = '700 10px ui-monospace, Menlo, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = isFreighter ? '#ffd166' : isAlly ? '#9ff2d8' : '#e7eef7';
      ctx.fillText(isFreighter ? `${targetShip.shortTag || 'CVY'} ${distance}m` : `${distance}m`, 0, 20);
      ctx.restore();
    }

    /** Screen-edge Starbase destination cue in Convoy Escort */
    _drawOffscreenStarbaseIndicator(ctx, player, starbase, camera) {
      const screenPos = camera.worldToScreen(starbase.x, starbase.y);
      const margin = 48;
      if (
        screenPos.x >= margin &&
        screenPos.x <= this.width - margin &&
        screenPos.y >= margin &&
        screenPos.y <= this.height - margin
      ) {
        return;
      }

      const cx = this.width * 0.5;
      const cy = this.height * 0.5;
      const dx = screenPos.x - cx;
      const dy = screenPos.y - cy;
      const maxX = cx - margin;
      const maxY = cy - margin;
      const scaleX = Math.abs(dx) > 0.001 ? maxX / Math.abs(dx) : Infinity;
      const scaleY = Math.abs(dy) > 0.001 ? maxY / Math.abs(dy) : Infinity;
      const t = Math.min(scaleX, scaleY);
      const ix = cx + dx * t;
      const iy = cy + dy * t;
      const distance = Math.round(HB.Math.dist(player.body.x, player.body.y, starbase.x, starbase.y));

      ctx.save();
      ctx.translate(ix, iy);
      ctx.strokeStyle = '#52e5b7';
      ctx.fillStyle = 'rgba(82, 229, 183, 0.2)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * HB.Math.TWO_PI + Math.PI / 8;
        const px = Math.cos(a) * 9;
        const py = Math.sin(a) * 9;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.font = '700 9.5px ui-monospace, Menlo, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#7bf5ce';
      ctx.fillText(`BASE ${(distance / 1000).toFixed(1)}km`, 0, 20);
      ctx.restore();
    }

    /** Render 1984 OVA Hand-Inked 3-Tone Cel Asteroids (Giant Monoliths, Fractured Rocks w/ cracks, Split Chunks) */
    _drawAsteroids(ctx, asteroids, camera, planets) {
      const bounds = camera.getVisibleWorldBounds(280);
      const invZoom = 1 / Math.max(camera.zoom, 0.25);
      const sunAngleWorld = -2.25; // Consistent NW key-light matching planets & ships
      const hasPlanets = Boolean(planets && planets.length > 0);

      for (let i = 0; i < asteroids.length; i++) {
        const ast = asteroids[i];
        if (!ast || !ast.alive) continue;
        const ax = ast.body.x;
        const ay = ast.body.y;
        const r = ast.radius;
        if (
          ax + r < bounds.left ||
          ax - r > bounds.right ||
          ay + r < bounds.top ||
          ay - r > bounds.bottom
        ) {
          continue;
        }

        const isMonolith = ast.indestructible;
        const isFlashing = ast.hitFlashTimer > 0;
        const dmgFrac = ast.getDamageFraction();
        const nowSec = typeof performance !== 'undefined' ? performance.now() * 0.001 : 0;

        // Try crisp mipmapped 1984 OVA hand-inked asteroid sprite first
        const approxDevPx = r * 2.2 * (this._currentZoom || 1) * (this.scaleX || this.dpr || 1);
        const astSpr =
          HB.Sprites && typeof HB.Sprites.getAsteroidSprite === 'function'
            ? HB.Sprites.getAsteroidSprite(ast, approxDevPx)
            : null;

        if (astSpr) {
          const drawSize = r * astSpr.drawScale;
          const half = drawSize * 0.5;

          ctx.save();
          ctx.translate(ax, ay);

          // 1 & 2. Hand-inked 1984 OVA Asteroid Sprite + exact silhouette-masked world-space NW sun shading
          // Using a reusable scratch canvas with 'source-atop' ensures zero glow/shadow bleeds into empty space!
          let drawnShaded = false;
          if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
            const bufPx = Math.max(64, Math.min(384, Math.round(approxDevPx)));
            if (!this._astShadeCanvas) {
              this._astShadeCanvas = document.createElement('canvas');
            }
            const sc = this._astShadeCanvas;
            if (sc.width !== bufPx || sc.height !== bufPx) {
              sc.width = bufPx;
              sc.height = bufPx;
            }
            const sctx = sc.getContext && sc.getContext('2d');
            if (sctx) {
              const sHalf = bufPx * 0.5;
              sctx.setTransform(1, 0, 0, 1, 0, 0);
              sctx.globalCompositeOperation = 'source-over';
              sctx.clearRect(0, 0, bufPx, bufPx);

              // Draw rock sprite rotated into its current tumble angle
              sctx.save();
              sctx.translate(sHalf, sHalf);
              sctx.rotate(ast.body.angle);
              if (astSpr.flipX < 0) sctx.scale(-1, 1);
              sctx.imageSmoothingEnabled = true;
              sctx.imageSmoothingQuality = 'high';
              sctx.drawImage(astSpr.img, -sHalf, -sHalf, bufPx, bufPx);
              sctx.restore();

              // Apply subtle world-space NW sun glaze & SE terminator shadow strictly ON rock pixels only
              sctx.save();
              sctx.globalCompositeOperation = 'source-atop';
              sctx.translate(sHalf, sHalf);
              sctx.rotate(sunAngleWorld);

              const shadowGrad = sctx.createLinearGradient(sHalf * 0.55, 0, -sHalf * 0.92, 0);
              shadowGrad.addColorStop(0, isMonolith ? 'rgba(204, 232, 255, 0.14)' : 'rgba(255, 224, 168, 0.12)');
              shadowGrad.addColorStop(0.35, 'rgba(0, 0, 0, 0)');
              shadowGrad.addColorStop(0.68, 'rgba(4, 9, 20, 0.16)');
              shadowGrad.addColorStop(1, 'rgba(3, 7, 16, 0.44)');
              sctx.fillStyle = shadowGrad;
              sctx.fillRect(-sHalf, -sHalf, bufPx, bufPx);
              sctx.restore();

              ctx.imageSmoothingEnabled = true;
              ctx.imageSmoothingQuality = 'high';
              ctx.drawImage(sc, -half, -half, drawSize, drawSize);
              drawnShaded = true;
            }
          }

          if (!drawnShaded) {
            ctx.save();
            ctx.rotate(ast.body.angle);
            if (astSpr.flipX < 0) ctx.scale(-1, 1);
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(astSpr.img, -half, -half, drawSize, drawSize);
            ctx.restore();
          }

          // 3. Dynamic Progressive Glowing Molten Fracture Cracks on damaged destructible asteroids!
          if (!isMonolith && dmgFrac > 0.04 && ast.cracks && ast.cracks.length > 0) {
            ctx.save();
            ctx.rotate(ast.body.angle);
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            const pulse = dmgFrac > 0.55 ? 0.8 + 0.25 * Math.sin(nowSec * 9.5 + (ast.seed || 0)) : 1;

            for (let k = 0; k < ast.cracks.length; k++) {
              const crack = ast.cracks[k];
              if (dmgFrac < crack.threshold * 0.62) continue;
              const inten = HB.Math.clamp((dmgFrac - crack.threshold * 0.48) / 0.44, 0.28, 1);

              // Charred black ink fissure border
              ctx.strokeStyle = `rgba(9, 10, 16, ${(0.92 * inten).toFixed(3)})`;
              ctx.lineWidth = Math.max(2.6, r * 0.055);
              ctx.beginPath();
              ctx.moveTo(crack.pts[0].x, crack.pts[0].y);
              for (let p = 1; p < crack.pts.length; p++) {
                ctx.lineTo(crack.pts[p].x, crack.pts[p].y);
              }
              ctx.stroke();

              // Glowing molten-amber heat seam
              ctx.save();
              ctx.globalCompositeOperation = 'lighter';
              ctx.strokeStyle = `rgba(255, 132, 42, ${(0.78 * inten * pulse).toFixed(3)})`;
              ctx.lineWidth = Math.max(2.4, r * 0.045);
              ctx.stroke();

              // White-hot molten inner core when heavily fractured
              if (dmgFrac > 0.35) {
                ctx.strokeStyle = `rgba(255, 244, 204, ${(0.82 * inten * pulse).toFixed(3)})`;
                ctx.lineWidth = Math.max(1.2, r * 0.018);
                ctx.stroke();
              }
              ctx.restore();
            }
            ctx.restore();
          }

          // 3b. Subtle directional planet-bounce rim highlight when orbiting near a planet
          if (hasPlanets) {
            const pl = planets[0];
            const dist = Math.hypot(pl.x - ax, pl.y - ay);
            const alt = dist - (pl.radius || 40000);
            if (dist < (pl.gravityWellRadius || pl.radius + 36000)) {
              const altFrac = HB.Math.clamp(1 - Math.max(0, alt) / 26000, 0.2, 0.9);
              const toPl = Math.atan2(pl.y - ay, pl.x - ax);
              ctx.save();
              ctx.globalCompositeOperation = 'lighter';
              ctx.lineCap = 'round';
              ctx.strokeStyle = `rgba(96, 214, 255, ${(0.20 * altFrac).toFixed(3)})`;
              ctx.lineWidth = Math.max(2.6, r * 0.085);
              ctx.beginPath();
              ctx.arc(0, 0, r * 0.95, toPl - 0.92, toPl + 0.92);
              ctx.stroke();
              ctx.restore();
            }
          }

          // 4. Crisp OVA Hit Flash Flare when struck
          if (isFlashing) {
            this._drawAnamorphicFlare(
              ctx,
              0,
              0,
              Math.min(72, r * 0.72),
              isMonolith ? '#bae6fd' : '#fed7aa',
              Math.min(0.65, ast.hitFlashTimer * 5.2)
            );
          }

          ctx.restore();
        } else {
        // Fallback procedural 3-tone cel rock while sprites decode or in headless simulations
        const pal = isMonolith
          ? {
              lit: isFlashing ? '#9ab0c8' : '#657a94',
              mid: isFlashing ? '#71869e' : '#3d4d63',
              shade: isFlashing ? '#4a5a6e' : '#1b2434',
              craterFill: 'rgba(10, 15, 26, 0.56)',
              craterRim: 'rgba(164, 192, 224, 0.42)',
              ink: isFlashing ? '#dbeafe' : '#080c14'
            }
          : ast.tier === 'fractured'
            ? {
                lit: isFlashing ? '#c2ad92' : '#8a7a68',
                mid: isFlashing ? '#9c8a74' : '#5e5347',
                shade: isFlashing ? '#6e6050' : '#2b2521',
                craterFill: 'rgba(18, 14, 12, 0.56)',
                craterRim: 'rgba(210, 190, 162, 0.36)',
                ink: isFlashing ? '#ffebd2' : '#090b12'
              }
            : {
                lit: isFlashing ? '#c9b69e' : '#968572',
                mid: isFlashing ? '#9e8d79' : '#685c50',
                shade: isFlashing ? '#706354' : '#302924',
                craterFill: 'rgba(18, 14, 12, 0.52)',
                craterRim: 'rgba(218, 200, 174, 0.34)',
                ink: isFlashing ? '#ffebd2' : '#090b12'
              };

        ctx.save();
        ctx.translate(ax, ay);
        ctx.rotate(ast.body.angle);

        // Main jagged rocky polygon silhouette
        ctx.beginPath();
        for (let v = 0; v < ast.vertices.length; v++) {
          const pt = ast.vertices[v];
          if (v === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.closePath();

        // Base midtone fill
        ctx.fillStyle = pal.mid;
        ctx.fill();

        // Clipped 2-step hard cel lighting oriented consistently to NW world sun!
        ctx.save();
        ctx.clip();
        ctx.rotate(-ast.body.angle + sunAngleWorld);

        // Hard-edged NW sunlit facet plane
        ctx.fillStyle = pal.lit;
        ctx.beginPath();
        ctx.ellipse(r * 0.42, 0, r * 0.88, r * 1.15, 0, 0, HB.Math.TWO_PI);
        ctx.fill();

        // Crisp SE deep terminator cel shadow crescent
        ctx.fillStyle = pal.shade;
        ctx.beginPath();
        ctx.ellipse(-r * 0.52, 0, r * 0.92, r * 1.25, 0, 0, HB.Math.TWO_PI);
        ctx.fill();
        ctx.restore();

        // Hand-inked faceted geological ridge lines on Giant Monoliths
        if (isMonolith && ast.ridges && ast.ridges.length > 0) {
          ctx.strokeStyle = 'rgba(9, 14, 24, 0.62)';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          for (let j = 0; j < ast.ridges.length; j++) {
            const rg = ast.ridges[j];
            ctx.moveTo(rg.x1, rg.y1);
            ctx.lineTo(rg.x2, rg.y2);
          }
          ctx.stroke();

          ctx.strokeStyle = 'rgba(176, 204, 236, 0.32)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          for (let j = 0; j < ast.ridges.length; j++) {
            const rg = ast.ridges[j];
            ctx.moveTo(rg.x1 - 1.5, rg.y1 - 1.5);
            ctx.lineTo(rg.x2 - 1.5, rg.y2 - 1.5);
          }
          ctx.stroke();
        }

        // Hand-inked Craters with crescent rim highlights
        if (ast.craters && ast.craters.length > 0) {
          const localSunA = sunAngleWorld - ast.body.angle;
          for (let c = 0; c < ast.craters.length; c++) {
            const cr = ast.craters[c];
            ctx.fillStyle = pal.craterFill;
            ctx.strokeStyle = pal.ink;
            ctx.lineWidth = 1.3;
            ctx.beginPath();
            ctx.arc(cr.x, cr.y, cr.r, 0, HB.Math.TWO_PI);
            ctx.fill();
            ctx.stroke();

            ctx.strokeStyle = pal.craterRim;
            ctx.lineWidth = 1.35;
            ctx.beginPath();
            ctx.arc(cr.x, cr.y, cr.r * 0.94, localSunA - 1.05, localSunA + 1.05);
            ctx.stroke();
          }
        }

        // Progressive Fracture Cracks on destructible rocks as hull drops!
        if (!isMonolith && dmgFrac > 0.04 && ast.cracks && ast.cracks.length > 0) {
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          for (let k = 0; k < ast.cracks.length; k++) {
            const crack = ast.cracks[k];
            if (dmgFrac < crack.threshold * 0.65) continue;
            const intensity = HB.Math.clamp((dmgFrac - crack.threshold * 0.5) / 0.45, 0.25, 1);

            if (dmgFrac > 0.42) {
              ctx.strokeStyle = `rgba(255, 146, 56, ${(0.64 * intensity).toFixed(3)})`;
              ctx.lineWidth = 3.6;
              ctx.beginPath();
              ctx.moveTo(crack.pts[0].x, crack.pts[0].y);
              for (let p = 1; p < crack.pts.length; p++) {
                ctx.lineTo(crack.pts[p].x, crack.pts[p].y);
              }
              ctx.stroke();
            }

            ctx.strokeStyle = `rgba(10, 10, 14, ${(0.92 * intensity).toFixed(3)})`;
            ctx.lineWidth = 1.9;
            ctx.beginPath();
            ctx.moveTo(crack.pts[0].x, crack.pts[0].y);
            for (let p = 1; p < crack.pts.length; p++) {
              ctx.lineTo(crack.pts[p].x, crack.pts[p].y);
            }
            ctx.stroke();
          }
        }

        // Bold 1984 OVA hand-inked outer rock contour + subtle sunlit rim highlight
        ctx.beginPath();
        for (let v = 0; v < ast.vertices.length; v++) {
          const pt = ast.vertices[v];
          if (v === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.closePath();
        ctx.strokeStyle = pal.ink;
        ctx.lineWidth = isMonolith ? 3.2 : ast.tier === 'fractured' ? 2.5 : 2.1;
        ctx.lineJoin = 'round';
        ctx.stroke();

        ctx.restore();
        }

        // Compact hull integrity bar above damaged destructible rocks
        if (!isMonolith && dmgFrac > 0.01) {
          const barW = Math.min(72, Math.max(36, r * 0.85)) * Math.min(invZoom, 1.8);
          const barH = 3.5 * Math.min(invZoom, 1.8);
          const bx = ax - barW * 0.5;
          const by = ay - r - 12 * Math.min(invZoom, 1.8);
          ctx.save();
          ctx.fillStyle = 'rgba(7, 11, 18, 0.78)';
          ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
          ctx.fillStyle = ast.canSplit ? '#e59a32' : '#c4ab8e';
          ctx.fillRect(bx, by, barW * (1 - dmgFrac), barH);
          ctx.restore();
        }
      }
    }

    /** Render subtle dashed convoy lane & directional chevrons along Convoy Escort route */
    _drawConvoyRoute(ctx, convoy, camera) {
      const wps = convoy.waypoints;
      if (!wps || wps.length < 2) return;
      const invZ = 1 / Math.max(camera.zoom, 0.25);

      ctx.save();
      ctx.strokeStyle = 'rgba(244, 185, 66, 0.18)';
      ctx.lineWidth = Math.max(1.6, 2.0 * invZ);
      ctx.setLineDash([18 * invZ, 18 * invZ]);
      ctx.beginPath();
      ctx.moveTo(wps[0].x, wps[0].y);
      for (let i = 1; i < wps.length; i++) {
        ctx.lineTo(wps[i].x, wps[i].y);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Subtle route waypoint diamonds
      ctx.fillStyle = 'rgba(244, 185, 66, 0.30)';
      for (let i = 1; i < wps.length - 1; i++) {
        const pt = wps[i];
        const sz = 6 * Math.min(invZ, 2.2);
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y - sz);
        ctx.lineTo(pt.x + sz, pt.y);
        ctx.lineTo(pt.x, pt.y + sz);
        ctx.lineTo(pt.x - sz, pt.y);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    /** Render 1984 OVA Cel-Shaded Orbital Colony Starbase (octagonal docking hub, emerald safe zone, OVA cel turrets) */
    _drawStarbase(ctx, starbase, camera) {
      const nowSec = (typeof performance !== 'undefined' ? performance.now() : 0) * 0.001;
      const r = starbase.radius || 150;
      const safeR = starbase.safetyRadius || 260;
      const ink = '#090d16';

      ctx.save();
      ctx.translate(starbase.x, starbase.y);

      // 1. Glowing Emerald Safety Perimeter Ring (260m docking sanctuary!)
      const pulse = 0.5 + 0.5 * Math.sin(nowSec * 2.4);
      const safeGrad = ctx.createRadialGradient(0, 0, r * 0.7, 0, 0, safeR);
      safeGrad.addColorStop(0, 'rgba(82, 229, 183, 0.02)');
      safeGrad.addColorStop(0.75, 'rgba(82, 229, 183, 0.09)');
      safeGrad.addColorStop(1, 'rgba(82, 229, 183, 0.24)');
      ctx.fillStyle = safeGrad;
      ctx.beginPath();
      ctx.arc(0, 0, safeR, 0, HB.Math.TWO_PI);
      ctx.fill();

      ctx.strokeStyle = `rgba(82, 229, 183, ${(0.45 + pulse * 0.28).toFixed(3)})`;
      ctx.lineWidth = 2.6;
      ctx.setLineDash([16, 12]);
      ctx.beginPath();
      ctx.arc(0, 0, safeR, nowSec * 0.12, nowSec * 0.12 + HB.Math.TWO_PI);
      ctx.stroke();
      ctx.setLineDash([]);

      // 2. Massive 1984 OVA Hand-Inked Octagonal Colony Port Hull (Off-White / Steel-Slate / Squadron Teal)
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * HB.Math.TWO_PI + Math.PI / 8;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = '#6f87a3';
      ctx.fill();

      ctx.save();
      ctx.clip();
      ctx.fillStyle = '#b9c9dc';
      ctx.fillRect(-r, -r, r * 2, r * 1.12);
      ctx.fillStyle = '#e3eaf2';
      ctx.beginPath();
      ctx.arc(-r * 0.32, -r * 0.32, r * 0.92, 0, HB.Math.TWO_PI);
      ctx.fill();

      // Recessed dark orbital docking trench + teal perimeter accent stripe
      ctx.strokeStyle = '#1b2b42';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.72, 0, HB.Math.TWO_PI);
      ctx.stroke();

      ctx.strokeStyle = '#0d9488';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.88, 0, HB.Math.TWO_PI);
      ctx.stroke();

      // Hand-inked structural radial gantry spokes
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.96, Math.sin(a) * r * 0.96);
        ctx.lineTo(-Math.cos(a) * r * 0.96, -Math.sin(a) * r * 0.96);
        ctx.stroke();
      }
      ctx.restore();

      ctx.strokeStyle = ink;
      ctx.lineWidth = 3.4;
      ctx.stroke();

      // Slowly rotating cel-inked inner docking ring & illuminated bay pads
      ctx.save();
      ctx.rotate(nowSec * 0.18);
      ctx.strokeStyle = ink;
      ctx.lineWidth = 9.0;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.56, 0, HB.Math.TWO_PI);
      ctx.stroke();

      ctx.strokeStyle = '#d7e2ee';
      ctx.lineWidth = 5.4;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.56, 0, HB.Math.TWO_PI);
      ctx.stroke();

      // 4 glowing emerald-teal docking gantries with warm amber viewport lights
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * HB.Math.TWO_PI;
        ctx.save();
        ctx.rotate(a);
        ctx.fillStyle = '#14b8a6';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.8;
        ctx.fillRect(r * 0.49, -9, 22, 18);
        ctx.strokeRect(r * 0.49, -9, 22, 18);
        ctx.fillStyle = '#fde68a';
        ctx.fillRect(r * 0.55, -3.5, 9, 7);
        ctx.restore();
      }
      ctx.restore();

      // Central cel-shaded Colony Command Dome & Reactor Core
      ctx.fillStyle = '#dce5f0';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.30, 0, HB.Math.TWO_PI);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#152438';
      ctx.strokeStyle = '#14b8a6';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.22, 0, HB.Math.TWO_PI);
      ctx.fill();
      ctx.stroke();

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(82, 229, 183, ${(0.32 + pulse * 0.24).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.19, 0, HB.Math.TWO_PI);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = '#52e5b7';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.13, 0, HB.Math.TWO_PI);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ecfff9';
      ctx.beginPath();
      ctx.arc(-r * 0.035, -r * 0.035, r * 0.045, 0, HB.Math.TWO_PI);
      ctx.fill();

      // 3. Two Automated 1984 OVA Cel Base Defense Turrets
      if (starbase.turrets && starbase.turrets.length > 0) {
        for (let i = 0; i < starbase.turrets.length; i++) {
          const t = starbase.turrets[i];
          ctx.save();
          ctx.translate(t.localX, t.localY);
          ctx.rotate(t.angle || 0);

          // Twin inked barrels
          ctx.fillStyle = '#cbd8e8';
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.4;
          ctx.fillRect(4, -5.2, 20, 3.6);
          ctx.strokeRect(4, -5.2, 20, 3.6);
          ctx.fillRect(4, 1.6, 20, 3.6);
          ctx.strokeRect(4, 1.6, 20, 3.6);

          // Hand-inked 2-tone cel cupola
          ctx.fillStyle = '#e3eaf2';
          ctx.strokeStyle = ink;
          ctx.lineWidth = 2.1;
          ctx.beginPath();
          ctx.arc(0, 0, 12.5, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.fillStyle = '#8fa6c2';
          ctx.beginPath();
          ctx.arc(0, 0, 11.8, 0.15, Math.PI - 0.15);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#14b8a6';
          ctx.beginPath();
          ctx.arc(0, 0, 4.2, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.restore();
        }
      }

      // Station beacon label
      const invZ = 1 / Math.max(camera.zoom, 0.3);
      ctx.font = `700 ${Math.round(11 * Math.min(invZ, 1.8))}px ui-monospace, Menlo, Consolas, monospace`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#7bf5ce';
      ctx.fillText('STARBASE SAFE ZONE', 0, -safeR - 10 * Math.min(invZ, 1.8));

      ctx.restore();
    }

    /**
     * Render crisp bottom-right 1984 OVA Cockpit CRT Tactical Sector Radar (<canvas id="sector-radar">).
     * Plots: Asteroids (muted gray), Route line, Starbase (emerald octagon),
     * Freighters (gold squares), Allies (cyan), Enemies (red), and Player (bright white arrow).
     */
    renderSectorRadar(radarCanvas, world) {
      if (!radarCanvas || !world || !world.player) return;
      const ctx = radarCanvas.getContext('2d');
      if (!ctx) return;

      const dpr = Math.min(
        typeof global.devicePixelRatio === 'number' && global.devicePixelRatio > 0
          ? global.devicePixelRatio
          : 1,
        3
      );
      const baseW = Number(radarCanvas._logicalW || radarCanvas.width) || 168;
      const baseH = Number(radarCanvas._logicalH || radarCanvas.height) || 168;
      radarCanvas._logicalW = baseW;
      radarCanvas._logicalH = baseH;
      const targetW = Math.round(baseW * dpr);
      const targetH = Math.round(baseH * dpr);
      if (radarCanvas.width !== targetW || radarCanvas.height !== targetH) {
        radarCanvas.width = targetW;
        radarCanvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const w = baseW;
      const h = baseH;
      const cx = w * 0.5;
      const cy = h * 0.5;
      const rRad = Math.min(cx, cy) - 6;
      const player = world.player;
      const isConvoy = Boolean(world.convoy && world.convoy.active);
      const hasPlanets = Boolean(world.planets && world.planets.length > 0);
      const baseRadarRange = isConvoy ? 4600 : hasPlanets ? 4200 : 3200;
      let maxContactDist = Math.max(baseRadarRange, (player.sensorDetectRange || 1800) * 1.15);
      const ships = world.ships || [];
      for (let i = 0; i < ships.length; i++) {
        const s = ships[i];
        if (!s || !s.alive || s === player || s.isOrbitalBase || s.detectedByPlayer === false) continue;
        const d = HB.Math.dist(player.body.x, player.body.y, s.body.x, s.body.y);
        if (d > maxContactDist) maxContactDist = d;
      }
      const radarRange = Math.min(13500, Math.max(baseRadarRange, Math.ceil((maxContactDist * 1.1) / 500) * 500));
      world.radarRange = radarRange;
      const scale = rRad / radarRange;

      ctx.clearRect(0, 0, w, h);

      // Circular 1984 OVA CRT radar scope backdrop + subtle phosphor sweep
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, rRad, 0, HB.Math.TWO_PI);
      ctx.fillStyle = 'rgba(6, 12, 24, 0.90)';
      ctx.fill();
      ctx.clip();

      const sweepAng = ((typeof performance !== 'undefined' ? performance.now() : 0) * 0.0011) % HB.Math.TWO_PI;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, rRad, sweepAng - 0.52, sweepAng);
      ctx.closePath();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.075)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.24)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(sweepAng) * rRad, cy + Math.sin(sweepAng) * rRad);
      ctx.stroke();
      ctx.restore();

      const toRadar = (wx, wy) => ({
        x: cx + (wx - player.body.x) * scale,
        y: cy + (wy - player.body.y) * scale
      });

      // 0. True-to-Scale Planet Disc & Atmosphere Horizon on Radar (underneath grid & contacts!)
      if (hasPlanets) {
        for (let i = 0; i < world.planets.length; i++) {
          const pl = world.planets[i];
          if (!pl) continue;
          const pt = toRadar(pl.x, pl.y);
          const pr = pl.radius * scale;
          const atmPr = (pl.atmosphereRadius || pl.radius + 1700) * scale;

          // Subtle midnight-indigo planetary body fill
          const pGrad = ctx.createRadialGradient(
            pt.x + (pl.sunDirX || -0.6) * pr * 0.45,
            pt.y + (pl.sunDirY || -0.78) * pr * 0.45,
            pr * 0.1,
            pt.x,
            pt.y,
            pr * 1.15
          );
          pGrad.addColorStop(0, 'rgba(46, 114, 158, 0.52)');
          pGrad.addColorStop(0.55, 'rgba(20, 46, 82, 0.62)');
          pGrad.addColorStop(1, 'rgba(8, 16, 36, 0.78)');
          ctx.fillStyle = pGrad;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pr, 0, HB.Math.TWO_PI);
          ctx.fill();

          // Luminous cyan planetary horizon limb
          ctx.strokeStyle = 'rgba(92, 214, 255, 0.72)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pr, 0, HB.Math.TWO_PI);
          ctx.stroke();

          // Dashed upper-atmosphere re-entry threshold ring
          ctx.strokeStyle = 'rgba(255, 174, 96, 0.42)';
          ctx.lineWidth = 1.0;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, atmPr, 0, HB.Math.TWO_PI);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      // Concentric range rings & crosshairs
      ctx.strokeStyle = 'rgba(138, 174, 214, 0.14)';
      ctx.lineWidth = 1;
      for (let ring = 1; ring <= 3; ring++) {
        ctx.beginPath();
        ctx.arc(cx, cy, (rRad * ring) / 3, 0, HB.Math.TWO_PI);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(cx - rRad, cy);
      ctx.lineTo(cx + rRad, cy);
      ctx.moveTo(cx, cy - rRad);
      ctx.lineTo(cx, cy + rRad);
      ctx.stroke();

      // 0b. Live Player Emission / Detectability Signature Ring (COLD cyan / THRUST sky / HOT orange-red)
      if (player.alive && player.sensorDetectRange > 0) {
        const sigR = Math.min(rRad - 2, Math.max(8, player.sensorDetectRange * scale));
        const sigState = player.sensorState || 'cold';
        ctx.save();
        if (sigState === 'hot') {
          ctx.fillStyle = 'rgba(251, 146, 60, 0.07)';
          ctx.beginPath();
          ctx.arc(cx, cy, sigR, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.strokeStyle = 'rgba(251, 146, 60, 0.85)';
          ctx.lineWidth = 1.45;
          ctx.setLineDash([6, 3]);
        } else if (sigState === 'thrust') {
          ctx.strokeStyle = 'rgba(125, 211, 252, 0.58)';
          ctx.lineWidth = 1.15;
          ctx.setLineDash([4, 4]);
        } else {
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.48)';
          ctx.lineWidth = 1.1;
          ctx.setLineDash([2.5, 3.5]);
        }
        ctx.beginPath();
        ctx.arc(cx, cy, sigR, 0, HB.Math.TWO_PI);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      const clampToEdge = (rx, ry, pad) => {
        const dx = rx - cx;
        const dy = ry - cy;
        const d = Math.hypot(dx, dy);
        const maxR = rRad - (pad || 5);
        if (d <= maxR || d < 0.001) return { x: rx, y: ry, clamped: false };
        return { x: cx + (dx / d) * maxR, y: cy + (dy / d) * maxR, clamped: true };
      };

      // 1. Convoy Route dashed line
      if (isConvoy && world.convoy.waypoints && world.convoy.waypoints.length >= 2) {
        const wps = world.convoy.waypoints;
        ctx.strokeStyle = 'rgba(244, 185, 66, 0.34)';
        ctx.lineWidth = 1.25;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        for (let i = 0; i < wps.length; i++) {
          const pt = toRadar(wps[i].x, wps[i].y);
          if (i === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // 2. Asteroids (muted slate gray circles)
      if (world.asteroids && world.asteroids.length > 0) {
        for (let i = 0; i < world.asteroids.length; i++) {
          const ast = world.asteroids[i];
          if (!ast || !ast.alive) continue;
          const pt = toRadar(ast.body.x, ast.body.y);
          if (HB.Math.distSq(pt.x, pt.y, cx, cy) > (rRad + 12) * (rRad + 12)) continue;
          const ar = Math.max(1.8, ast.radius * scale);
          ctx.fillStyle = ast.indestructible
            ? 'rgba(126, 146, 170, 0.58)'
            : 'rgba(138, 130, 120, 0.44)';
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, ar, 0, HB.Math.TWO_PI);
          ctx.fill();
        }
      }

      // 3. Friendly Starbase (emerald octagon — clamped to radar rim if distant!)
      if (isConvoy && world.convoy.starbase) {
        const sb = world.convoy.starbase;
        const rawPt = toRadar(sb.x, sb.y);
        const pt = clampToEdge(rawPt.x, rawPt.y, 7);
        if (!pt.clamped) {
          ctx.strokeStyle = 'rgba(82, 229, 183, 0.42)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, Math.max(6, sb.safetyRadius * scale), 0, HB.Math.TWO_PI);
          ctx.stroke();
        }
        ctx.fillStyle = '#52e5b7';
        ctx.strokeStyle = '#d9fff3';
        ctx.lineWidth = 1;
        ctx.beginPath();
        const octR = pt.clamped ? 4.5 : 5.5;
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * HB.Math.TWO_PI + Math.PI / 8;
          const ox = pt.x + Math.cos(a) * octR;
          const oy = pt.y + Math.sin(a) * octR;
          if (k === 0) ctx.moveTo(ox, oy);
          else ctx.lineTo(ox, oy);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // 4. Ships (Respect thermal scanner detection; draw 4s ghost rings when contacts go dark!)
      for (let i = 0; i < ships.length; i++) {
        const sh = ships[i];
        if (!sh || !sh.alive || sh.isPlayer) continue;

        if (sh.detectedByPlayer === false) {
          if (sh.lastKnownPlayerPos && sh.lastKnownPlayerPos.age < 4.0) {
            const gPt = toRadar(sh.lastKnownPlayerPos.x, sh.lastKnownPlayerPos.y);
            if (HB.Math.distSq(gPt.x, gPt.y, cx, cy) <= (rRad - 2) * (rRad - 2)) {
              const fade = HB.Math.clamp(1 - sh.lastKnownPlayerPos.age / 4.0, 0, 1);
              ctx.strokeStyle = `rgba(251, 146, 60, ${(0.72 * fade).toFixed(3)})`;
              ctx.lineWidth = 1.1;
              ctx.beginPath();
              ctx.arc(gPt.x, gPt.y, 3.6, 0, HB.Math.TWO_PI);
              ctx.stroke();
            }
          }
          continue;
        }

        const rawPt = toRadar(sh.body.x, sh.body.y);
        const shouldClamp = Boolean(
          sh.isFreighter || sh.isSiegeBastion || (sh.team === 'union' && sh.isOrbitalBase)
        );
        const pt = shouldClamp ? clampToEdge(rawPt.x, rawPt.y, 6) : rawPt;
        if (!shouldClamp && HB.Math.distSq(pt.x, pt.y, cx, cy) > (rRad - 2) * (rRad - 2)) {
          continue;
        }

        if (sh.isFreighter) {
          ctx.fillStyle = '#ffd166';
          ctx.strokeStyle = '#141a24';
          ctx.lineWidth = 1;
          ctx.fillRect(pt.x - 3.2, pt.y - 3.2, 6.4, 6.4);
          ctx.strokeRect(pt.x - 3.2, pt.y - 3.2, 6.4, 6.4);
        } else if (sh.team === 'union' && sh.isOrbitalBase) {
          const hostileP = Boolean(sh._diplomacy && sh._diplomacy.unionHostileToPlayer);
          const octR = pt.clamped ? 4.6 : 5.8;
          ctx.fillStyle = hostileP ? '#f97316' : '#34d399';
          ctx.strokeStyle = hostileP ? '#fecaca' : '#d1fae5';
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          for (let k = 0; k < 8; k++) {
            const a = (k / 8) * HB.Math.TWO_PI + Math.PI / 8;
            const ox = pt.x + Math.cos(a) * octR;
            const oy = pt.y + Math.sin(a) * octR;
            if (k === 0) ctx.moveTo(ox, oy);
            else ctx.lineTo(ox, oy);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (sh.isSiegeBastion) {
          const isAllyB = sh.team === player.team;
          const octR = pt.clamped ? 4.8 : 6.0;
          ctx.fillStyle = isAllyB ? '#4cc9f0' : '#ff5c4d';
          ctx.strokeStyle = isAllyB ? '#d9fbff' : '#ffd8cc';
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          for (let k = 0; k < 8; k++) {
            const a = (k / 8) * HB.Math.TWO_PI + Math.PI / 8;
            const ox = pt.x + Math.cos(a) * octR;
            const oy = pt.y + Math.sin(a) * octR;
            if (k === 0) ctx.moveTo(ox, oy);
            else ctx.lineTo(ox, oy);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (sh.isOrbitalBase) {
          const dSz =
            sh.def.baseTier === 'bastion' ? 5.2 : sh.def.baseTier === 'outpost' ? 3.8 : 2.7;
          ctx.fillStyle = '#c084fc';
          ctx.strokeStyle = '#ffb347';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(pt.x, pt.y - dSz);
          ctx.lineTo(pt.x + dSz, pt.y);
          ctx.lineTo(pt.x, pt.y + dSz);
          ctx.lineTo(pt.x - dSz, pt.y);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (sh.team === 'union') {
          if (typeof sh.isCloakedFrom === 'function' && sh.isCloakedFrom(player.team)) continue;
          const hostileP = Boolean(sh._diplomacy && sh._diplomacy.unionHostileToPlayer);
          ctx.fillStyle = hostileP ? '#fb923c' : '#34d399';
          ctx.beginPath();
          const rad =
            sh.def.shipClass === 'Cruiser'
              ? 6.2
              : sh.def.shipClass === 'Destroyer'
                ? 5.4
                : sh.def.shipClass === 'Frigate'
                  ? 4.8
                  : sh.def.shipClass === 'Corvette'
                    ? 3.6
                    : 2.6;
          ctx.arc(pt.x, pt.y, rad, 0, HB.Math.TWO_PI);
          ctx.fill();
        } else if (sh.team === player.team) {
          ctx.fillStyle = sh.cloaked ? '#a78bfa' : '#4cc9f0';
          ctx.beginPath();
          const rad =
            sh.def.shipClass === 'Cruiser'
              ? 6.0
              : sh.def.shipClass === 'Destroyer'
                ? 5.3
                : sh.def.shipClass === 'Frigate'
                  ? 4.8
                  : sh.def.shipClass === 'Corvette'
                    ? 3.4
                    : 2.5;
          ctx.arc(pt.x, pt.y, rad, 0, HB.Math.TWO_PI);
          ctx.fill();
        } else {
          if (typeof sh.isCloakedFrom === 'function' && sh.isCloakedFrom(player.team)) continue;
          ctx.fillStyle = '#ef5350';
          ctx.beginPath();
          const rad =
            sh.def.shipClass === 'Cruiser'
              ? 6.6
              : sh.def.shipClass === 'Destroyer'
                ? 5.8
                : sh.def.shipClass === 'Frigate'
                  ? 5.2
                  : sh.def.shipClass === 'Corvette'
                    ? 3.8
                    : 2.7;
          ctx.arc(pt.x, pt.y, rad, 0, HB.Math.TWO_PI);
          ctx.fill();
          // Brief expanding contact acquisition ripple when a dark contact flares onto scanners
          if ((sh.radarPingFlash || 0) > 0.02) {
            const p = 1 - sh.radarPingFlash;
            ctx.strokeStyle = `rgba(255, 196, 148, ${(sh.radarPingFlash * 0.85).toFixed(3)})`;
            ctx.lineWidth = 1.25;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, rad + 2 + p * 10, 0, HB.Math.TWO_PI);
            ctx.stroke();
          }
        }

        if (world.lockedTarget && sh === world.lockedTarget) {
          ctx.strokeStyle = '#ff9c9a';
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 7.2, 0, HB.Math.TWO_PI);
          ctx.stroke();
        }
      }

      // 5. Player (bright white directional arrow at radar center)
      if (player.alive) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(player.body.angle);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(6.5, 0);
        ctx.lineTo(-4.2, 4.0);
        ctx.lineTo(-2.2, 0);
        ctx.lineTo(-4.2, -4.0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();

      // Crisp radar rim border
      ctx.strokeStyle = 'rgba(148, 175, 206, 0.36)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, rRad, 0, HB.Math.TWO_PI);
      ctx.stroke();
    }
  }

  Renderer.drawProceduralDestroyerHull = function (ctx, factionId) {
    const ddDef = HB.Data && HB.Data.getShipDef ? HB.Data.getShipDef('destroyer_mk1') : { radius: 180 };
    Renderer.prototype._drawDestroyerHull.call(Renderer.prototype, ctx, {
      def: ddDef,
      factionId: factionId || 'treaty',
      team: 'player',
      hitFlashTimer: 0,
      recoilVisual: 0,
      cloaked: false,
      _skipThrusters: true,
      weapons: []
    });
  };

  HB.Renderer = Renderer;
})(window);
