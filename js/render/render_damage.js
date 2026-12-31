(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  if (!HB.Renderer) return;
  const INK = HB.Palette.INK;
  const RGB = HB.Palette.RGB;
  const rgba = HB.Color.rgba;

  const mixinMethods = {
    /** Trace a normalized [-1..+1] polygon scaled by half-size */
    _traceNormalizedPoly(ctx, poly, half) {
      if (!poly || poly.length < 3) return;
      ctx.moveTo(poly[0][0] * half, poly[0][1] * half);
      for (let i = 1; i < poly.length; i++) {
        ctx.lineTo(poly[i][0] * half, poly[i][1] * half);
      }
      ctx.closePath();
    },

    /** Apply evenodd clipping to cleanly cut out any detached sections AND carved shatter-bites from a live or dying ship */
    _applyDetachedPartsClip(ctx, layout, detachedMap, half, shatteredMap) {
      if (!layout || !layout.parts) return false;
      const dKeys = detachedMap ? Object.keys(detachedMap) : [];
      const sKeys = shatteredMap ? Object.keys(shatteredMap) : [];
      let any = false;
      for (let i = 0; i < dKeys.length; i++) {
        if (detachedMap[dKeys[i]] && layout.parts[dKeys[i]]) {
          any = true;
          break;
        }
      }
      if (!any) {
        for (let i = 0; i < sKeys.length; i++) {
          const sk = sKeys[i];
          if (shatteredMap[sk] && !(detachedMap && detachedMap[sk]) && layout.parts[sk] && layout.parts[sk].shatterBites && layout.parts[sk].shatterBites.length > 0) {
            any = true;
            break;
          }
        }
      }
      if (!any) return false;

      const B = (HB.HullParts && HB.HullParts.BOUND) || 1.08;
      const ext = B * half * 1.15;
      ctx.beginPath();
      // Outer cover rect (clockwise)
      ctx.rect(-ext, -ext, ext * 2, ext * 2);
      // 1. Cut out each disjoint detached part polygon via evenodd parity!
      for (let i = 0; i < dKeys.length; i++) {
        const k = dKeys[i];
        if (!detachedMap[k]) continue;
        const pDef = layout.parts[k];
        if (pDef && pDef.poly) {
          this._traceNormalizedPoly(ctx, pDef.poly, half);
        }
      }
      // 2. Cut out each strictly-disjoint shatter-bite polygon on shattered bow/stern sections!
      for (let i = 0; i < sKeys.length; i++) {
        const sk = sKeys[i];
        if (!shatteredMap[sk] || (detachedMap && detachedMap[sk])) continue;
        const pDef = layout.parts[sk];
        if (pDef && Array.isArray(pDef.shatterBites)) {
          for (let b = 0; b < pDef.shatterBites.length; b++) {
            const bite = pDef.shatterBites[b];
            if (bite && bite.poly) {
              this._traceNormalizedPoly(ctx, bite.poly, half);
            }
          }
        }
      }
      ctx.clip('evenodd');
      return true;
    },

    /** Check whether a normalized hull-space point (nx, ny) sits inside a detached part or carved shatter-bite */
    _getPointHullDamageState(ship, nx, ny, isCenterlineNozzle) {
      const res = { detached: false, shattered: false, seamX: null };
      if (!ship || ship._isBlueprint || (!ship.hasDetachedParts && !ship.hasShatteredParts) || !HB.HullParts) {
        return res;
      }
      const layout = typeof ship.getHullPartLayout === 'function' ? ship.getHullPartLayout() : null;
      if (!layout || !layout.parts) return res;

      // Centerline rear thruster (e.g. Concord Frigate y=0) stays lit unless ALL rear banks are detached
      if (isCenterlineNozzle && Math.abs(ny) < 0.015 && layout.arcParts && Array.isArray(layout.arcParts.rear) && layout.arcParts.rear.length > 1) {
        let allRearDetached = true;
        for (let i = 0; i < layout.arcParts.rear.length; i++) {
          const rk = layout.arcParts.rear[i];
          if (!(ship.detachedParts && ship.detachedParts[rk])) {
            allRearDetached = false;
            if (ship.shatteredParts && ship.shatteredParts[rk]) res.shattered = true;
          }
        }
        if (allRearDetached) {
          res.detached = true;
          res.seamX = -0.46;
        }
        return res;
      }

      if (ship.detachedParts) {
        const dKeys = Object.keys(ship.detachedParts);
        for (let i = 0; i < dKeys.length; i++) {
          const k = dKeys[i];
          if (!ship.detachedParts[k]) continue;
          const pDef = layout.parts[k];
          if (pDef && pDef.poly && HB.HullParts.pointInPoly(nx, ny, pDef.poly)) {
            res.detached = true;
            res.seamX = pDef.seamMidX !== undefined ? pDef.seamMidX : -0.46;
            return res;
          }
        }
      }
      if (ship.shatteredParts) {
        const sKeys = Object.keys(ship.shatteredParts);
        for (let i = 0; i < sKeys.length; i++) {
          const k = sKeys[i];
          if (!ship.shatteredParts[k] || (ship.detachedParts && ship.detachedParts[k])) continue;
          const pDef = layout.parts[k];
          if (!pDef) continue;
          if (Array.isArray(pDef.shatterBites)) {
            for (let b = 0; b < pDef.shatterBites.length; b++) {
              const bite = pDef.shatterBites[b];
              if (bite && bite.poly && HB.HullParts.pointInPoly(nx, ny, bite.poly)) {
                res.detached = true;
                res.shattered = true;
                res.seamX = bite.seamMidX !== undefined ? bite.seamMidX : (pDef.seamMidX !== undefined ? pDef.seamMidX : -0.64);
                return res;
              }
            }
          }
          if (pDef.poly && HB.HullParts.pointInPoly(nx, ny, pDef.poly)) {
            res.shattered = true;
          }
        }
      }
      return res;
    },

    /** Draw a compact sputtering plasma-conduit leak right on the torn bulkhead when a thruster chunk has broken off */
    _drawSeveredThrusterLeak(ctx, x, y, halfW, color, phase) {
      const t = performance.now() * 0.022 + (phase || 0) * 3.1;
      const pulse = Math.sin(t) * Math.sin(t * 1.73 + 0.8);
      if (pulse < -0.15) return; // Intermittent sputtering fuel-line arcs, never a steady thruster cone!
      const inten = HB.Math.clamp(0.35 + pulse * 0.65, 0.2, 1.0);
      const len = Math.max(4.5, halfW * (1.8 + inten * 1.9));
      const w = Math.max(1.5, halfW * 0.58);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.72 * inten;
      const g = ctx.createLinearGradient(x, y, x - len, y);
      g.addColorStop(0, '#fff7ed');
      g.addColorStop(0.35, '#fb923c');
      g.addColorStop(0.72, color || '#38bdf8');
      g.addColorStop(1, 'rgba(255, 120, 40, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x, y - w);
      ctx.lineTo(x - len, y + Math.sin(t * 2.1) * w * 0.55);
      ctx.lineTo(x, y + w);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    },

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
    },

    /** Draw chunky armored cutaway wall, exposed bent girders/ribs & cooling molten fracture rim along a shear seam */
    _drawChunkyFractureSeam(ctx, partDef, half, heatFrac, isLiveShip, skipRibs) {
      if (!partDef || !partDef.seam || partDef.seam.length < 2) return;
      const seam = partDef.seam;
      const lwBase = HB.Math.clamp(half * 0.015, 1.3, 6.4);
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
    },

    /** Draw shattered bow/stern battle damage (glowing bitten fracture seams, bent ribs, localized edge scorch, spiderweb cracks & dead-turret sockets) */
    _drawShatteredProwOverlay(ctx, ship, pDef, half, heatFrac) {
      if (!pDef || !pDef.poly) return;
      const heat = HB.Math.clamp(heatFrac || 0.28, 0, 1);
      const lw = HB.Math.clamp(half * 0.022, 1.8, 10.5);
      const bites = Array.isArray(pDef.shatterBites) ? pDef.shatterBites : [];
      const cx = (pDef.cx || (pDef.arc === 'rear' ? -0.54 : 0.54)) * half;
      const cy = (pDef.cy || 0) * half;

      // 1. Interior surface detail clipped strictly to SURVIVING metal (pDef.poly MINUS shatterBites via evenodd)
      ctx.save();
      ctx.beginPath();
      this._traceNormalizedPoly(ctx, pDef.poly, half);
      for (let b = 0; b < bites.length; b++) {
        if (bites[b] && bites[b].poly) {
          this._traceNormalizedPoly(ctx, bites[b].poly, half);
        }
      }
      ctx.clip('evenodd');

      // Subtle localized battle-scorch right along each bitten fracture edge (keeps surviving armor bright & readable!)
      if (bites.length > 0) {
        for (let b = 0; b < bites.length; b++) {
          const bt = bites[b];
          const bx = (bt.seamMidX !== undefined ? bt.seamMidX : pDef.cx || 0) * half;
          const by = (bt.seamMidY !== undefined ? bt.seamMidY : pDef.cy || 0) * half;
          const sg = ctx.createRadialGradient(bx, by, half * 0.02, bx, by, half * 0.34);
          sg.addColorStop(0, 'rgba(8, 11, 18, 0.42)');
          sg.addColorStop(0.55, 'rgba(12, 16, 24, 0.18)');
          sg.addColorStop(1, 'rgba(12, 16, 24, 0)');
          ctx.fillStyle = sg;
          ctx.fillRect(-half, -half, half * 2, half * 2);
        }
      } else {
        const g = ctx.createRadialGradient(cx, cy, half * 0.04, cx, cy, half * 0.44);
        g.addColorStop(0, 'rgba(8, 11, 18, 0.48)');
        g.addColorStop(0.6, 'rgba(14, 18, 26, 0.22)');
        g.addColorStop(1, 'rgba(18, 24, 34, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(-half, -half, half * 2, half * 2);
      }

      // 2. Fine molten fracture fault lines radiating back into the surviving hull stub
      const flicker = 0.84 + 0.16 * Math.sin(performance.now() * 0.017 + (pDef.cx || 0) * 19);
      const dirX = pDef.arc === 'rear' ? -1 : 1;
      const sx0 = (pDef.seamMidX !== undefined ? pDef.seamMidX : dirX * 0.36) * half;
      const sy0 = (pDef.seamMidY !== undefined ? pDef.seamMidY : 0) * half;
      const cracks = [
        [
          [sx0 + dirX * half * 0.04, sy0 - half * 0.06],
          [sx0 + dirX * half * 0.16, sy0 + half * 0.02],
          [sx0 + dirX * half * 0.30, sy0 - half * 0.05]
        ],
        [
          [sx0 + dirX * half * 0.10, sy0 + half * 0.08],
          [sx0 + dirX * half * 0.22, sy0 + half * 0.01],
          [sx0 + dirX * half * 0.34, sy0 + half * 0.07]
        ]
      ];
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let c = 0; c < cracks.length; c++) {
        const pts = cracks[c];
        ctx.strokeStyle = '#060910';
        ctx.lineWidth = lw * 1.05;
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 118, 42, ${(Math.max(0.24, heat * 0.72) * flicker).toFixed(3)})`;
        ctx.lineWidth = lw * (0.48 + heat * 0.25);
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.stroke();

        if (heat > 0.28) {
          ctx.strokeStyle = `rgba(255, 244, 198, ${((heat - 0.18) * 0.78 * flicker).toFixed(3)})`;
          ctx.lineWidth = lw * 0.22;
          ctx.beginPath();
          ctx.moveTo(pts[0][0], pts[0][1]);
          for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
          ctx.stroke();
        }
      }

      // 3. Blackened dead-turret sockets for any sheared mounts seated inside this shattered section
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
          const sr = Math.max(3.5, lw * 2.0);
          ctx.fillStyle = '#070a10';
          ctx.beginPath();
          ctx.arc(mx, my, sr, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.strokeStyle = `rgba(255, 128, 48, ${(Math.max(0.35, heat * 0.85) * flicker).toFixed(3)})`;
          ctx.lineWidth = Math.max(1.2, lw * 0.52);
          ctx.stroke();
          ctx.strokeStyle = '#475569';
          ctx.lineWidth = Math.max(1.1, lw * 0.44);
          ctx.beginPath();
          ctx.moveTo(mx - sr * 0.65, my - sr * 0.55);
          ctx.lineTo(mx + sr * 0.65, my + sr * 0.55);
          ctx.moveTo(mx + sr * 0.6, my - sr * 0.6);
          ctx.lineTo(mx - sr * 0.6, my + sr * 0.6);
          ctx.stroke();
        }
      }
      ctx.restore();

      // 4. Chunky glowing molten fracture seams right along every carved shatterBite edge!
      if (bites.length > 0) {
        for (let b = 0; b < bites.length; b++) {
          this._drawChunkyFractureSeam(ctx, bites[b], half, Math.max(0.35, heat), true, false);
        }
      } else {
        this._drawChunkyFractureSeam(ctx, pDef, half, heat * 0.72, true, true);
      }
    },

    /** Draw exposed chunky jagged cutaways & shattered prow damage on a living ship, pixel-masked strictly to the surviving hull silhouette */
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

        // 1. Build exact alpha mask of the SURVIVING living hull (clipped by detachedParts & shatterBites so zero molten edges bleed into missing space!)
        cctx.save();
        cctx.setTransform(1, 0, 0, 1, 0, 0);
        cctx.clearRect(0, 0, px, px);
        cctx.translate(cHalf, cHalf);
        this._applyDetachedPartsClip(cctx, layout, ship.detachedParts, cHalf, ship.shatteredParts);
        cctx.drawImage(maskImg, -cHalf, -cHalf, px, px);
        cctx.restore();

        // 2. Render chunky fracture seams & shattered prows onto _chunkSlabCanvas, then mask strictly to surviving hull silhouette via destination-in!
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
          const sx = (pDef.seamMidX || 0) * cHalf;
          const sy = (pDef.seamMidY || 0) * cHalf;
          const sg = sctx.createRadialGradient(sx, sy, cHalf * 0.04, sx, sy, cHalf * 0.36);
          sg.addColorStop(0, 'rgba(8, 10, 16, 0.62)');
          sg.addColorStop(0.55, 'rgba(14, 16, 24, 0.28)');
          sg.addColorStop(1, 'rgba(0, 0, 0, 0)');
          sctx.fillStyle = sg;
          sctx.fillRect(-cHalf, -cHalf, px, px);
          this._drawChunkyFractureSeam(sctx, pDef, cHalf, heat, true, true);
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

      // Fallback when no mask image is available (clip strictly to surviving hull!)
      ctx.save();
      this._applyDetachedPartsClip(ctx, layout, ship.detachedParts, half, ship.shatteredParts);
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
      ctx.restore();
    },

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
      ctx.globalAlpha = alpha;

      const slabOff = HB.Math.clamp(half * 0.046, 2.8, 16.0);
      const hitFlash = h.hitFlashTimer > 0 ? HB.Math.clamp(h.hitFlashTimer / 0.14, 0, 1) : 0;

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
        if (h.shattered && Array.isArray(partDef.shatterBites)) {
          for (let b = 0; b < partDef.shatterBites.length; b++) {
            const bt = partDef.shatterBites[b];
            if (bt && bt.poly) this._traceNormalizedPoly(cctx, bt.poly, cHalf);
          }
          cctx.clip('evenodd');
        } else {
          cctx.clip();
        }
        cctx.imageSmoothingEnabled = true;
        cctx.imageSmoothingQuality = 'high';
        cctx.drawImage(h.spriteImg, -cHalf, -cHalf, px, px);

        // Directional battle-scorch gradient centered at fracture seam (keeps outer faction paint bright & readable!)
        cctx.globalCompositeOperation = 'source-atop';
        const sx = (partDef.seamMidX || 0) * cHalf;
        const sy = (partDef.seamMidY || 0) * cHalf;
        const sg = cctx.createRadialGradient(sx, sy, cHalf * 0.05, sx, sy, cHalf * 0.95);
        sg.addColorStop(0, 'rgba(8, 10, 16, 0.56)');
        sg.addColorStop(0.45, 'rgba(14, 18, 26, 0.22)');
        sg.addColorStop(1, 'rgba(10, 14, 22, 0.04)');
        cctx.fillStyle = sg;
        cctx.fillRect(-cHalf, -cHalf, px, px);

        // Draw chunky bulkhead bevel + incandescent molten fracture rim strictly masked to the chunk's opaque pixels!
        this._drawChunkyFractureSeam(cctx, partDef, cHalf, heatFrac, false, true);
        if (h.shattered && Array.isArray(partDef.shatterBites)) {
          for (let b = 0; b < partDef.shatterBites.length; b++) {
            this._drawChunkyFractureSeam(cctx, partDef.shatterBites[b], cHalf, Math.max(0.3, heatFrac), false, true);
          }
        }
        // Brief warm-white kinetic impact flash when slammed by a ship or shot
        if (hitFlash > 0.02) {
          cctx.globalCompositeOperation = 'source-atop';
          cctx.fillStyle = `rgba(255, 226, 170, ${(hitFlash * 0.58).toFixed(3)})`;
          cctx.fillRect(-cHalf, -cHalf, px, px);
        }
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
        ctx.fillStyle = hitFlash > 0.05 ? '#cbd5e1' : '#475569';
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
    },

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
    },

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
          const jx = (HB.RNG.vfx() * 2 - 1) * jitter;
          const jy = (HB.RNG.vfx() * 2 - 1) * jitter;
          ctx.save();
          ctx.translate(c.x + jx, c.y + jy);
          ctx.rotate(c.angle);

          ctx.save();
          this._applyDetachedPartsClip(ctx, c.layout, c.detachedParts, half, c.shatteredParts);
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
    },

    /** Compact world-space directional Armor Cross (+) beside warship hull bar (replaces redundant shield bar) */
    _drawWorldArmorCross(ctx, ship, cx, cy, invZoom) {
      const a = ship && ship.armor;
      if (!a) return;
      const s = invZoom;
      const hub = 2.8 * s;
      const armL = 9.5 * s;
      const armT = 3.8 * s;
      const halfT = armT * 0.5;
      const pad = 1.1 * s;
      const arms = [
        { val: a.front, max: a.maxFront, dx: 0, dy: -1, vert: true },
        { val: a.right, max: a.maxRight, dx: 1, dy: 0, vert: false },
        { val: a.rear, max: a.maxRear, dx: 0, dy: 1, vert: true },
        { val: a.left, max: a.maxLeft, dx: -1, dy: 0, vert: false }
      ];

      ctx.save();
      ctx.fillStyle = 'rgba(7, 11, 18, 0.78)';
      ctx.fillRect(cx - halfT - pad, cy - hub - armL - pad, armT + pad * 2, (hub + armL + pad) * 2);
      ctx.fillRect(cx - hub - armL - pad, cy - halfT - pad, (hub + armL + pad) * 2, armT + pad * 2);

      for (let i = 0; i < arms.length; i++) {
        const ar = arms[i];
        const pct = ar.max > 0 ? HB.Math.clamp((ar.val || 0) / ar.max, 0, 1) : 0;
        const bx = ar.vert ? cx - halfT : ar.dx > 0 ? cx + hub : cx - hub - armL;
        const by = ar.vert ? (ar.dy < 0 ? cy - hub - armL : cy + hub) : cy - halfT;
        const bw = ar.vert ? armT : armL;
        const bh = ar.vert ? armL : armT;

        if (pct <= 0) {
          ctx.strokeStyle = 'rgba(244, 63, 94, 0.96)';
          ctx.lineWidth = Math.max(1.0, 1.15 * s);
          ctx.strokeRect(bx, by, bw, bh);
        } else {
          ctx.fillStyle = pct > 0.6 ? '#52e5b7' : '#fbbf24';
          const fillLen = Math.max(1.6 * s, armL * pct);
          if (ar.vert) {
            const fy = ar.dy < 0 ? cy - hub - fillLen : cy + hub;
            ctx.fillRect(bx, fy, armT, fillLen);
          } else {
            const fx = ar.dx > 0 ? cx + hub : cx - hub - fillLen;
            ctx.fillRect(fx, by, fillLen, armT);
          }
        }
      }

      ctx.fillStyle = 'rgba(241, 245, 249, 0.95)';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 2.0 * s);
      ctx.lineTo(cx + 1.8 * s, cy + 1.4 * s);
      ctx.lineTo(cx - 1.8 * s, cy + 1.4 * s);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  };

  Object.assign(HB.Renderer.prototype, mixinMethods);

  HB.RenderDamage = {
    methods: mixinMethods
  };
})(window);
