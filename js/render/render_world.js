(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  if (!HB.Renderer) return;
  const INK = HB.Palette.INK;
  const RGB = HB.Palette.RGB;
  const rgba = HB.Color.rgba;

  const AST_SHADE_ANGLE_EPS = 0.085; // ~4.9 deg before re-baking world-space sun/planetshine gradient
  const AST_SHADE_BOUNCE_EPS = 0.03;
  const AST_MAX_REBAKES_PER_FRAME = 4;

  function pickAsteroidShadeSize(approxDevPx, prevSize) {
    const raw = Math.max(64, Math.min(384, approxDevPx));
    // Hysteresis around bucket edges prevents thrashing during smooth camera zoom easing
    if (prevSize) {
      if (prevSize === 64 && raw <= 78) return 64;
      if (prevSize === 128 && raw >= 54 && raw <= 148) return 128;
      if (prevSize === 192 && raw >= 112 && raw <= 216) return 192;
      if (prevSize === 256 && raw >= 172 && raw <= 292) return 256;
      if (prevSize === 384 && raw >= 232) return 384;
    }
    if (raw <= 68) return 64;
    if (raw <= 132) return 128;
    if (raw <= 196) return 192;
    if (raw <= 264) return 256;
    return 384;
  }

  function angleDeltaAbs(a, b) {
    let d = (a - b) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    else if (d < -Math.PI) d += Math.PI * 2;
    return Math.abs(d);
  }

  /**
   * Returns a cached per-asteroid offscreen canvas holding the unrotated asteroid sprite
   * composited with its silhouette-masked NW sun & optional planetshine gradient in asteroid-local space.
   * Re-bakes only on mip/bucket change or when tumble rotation drifts > ~5 deg (every 40–300 frames);
   * main draw still applies exact live ast.body.angle rotation every frame for 100% smooth motion.
   */
  function getOrBakeShadedAsteroid(
    ast,
    astSpr,
    approxDevPx,
    isMonolith,
    sunAngleWorld,
    bounceAngle,
    bounceAlpha,
    budget
  ) {
    if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null;
    let cache = ast._shadeCache;
    const bufPx = pickAsteroidShadeSize(approxDevPx, cache ? cache.size : 0);
    const curAngle = ast.body.angle || 0;
    const needsBake =
      !cache ||
      cache.size !== bufPx ||
      cache.img !== astSpr.img ||
      cache.flipX !== astSpr.flipX ||
      cache.isMonolith !== isMonolith ||
      angleDeltaAbs(curAngle, cache.angle) > AST_SHADE_ANGLE_EPS ||
      Math.abs(bounceAlpha - cache.bounceAlpha) > AST_SHADE_BOUNCE_EPS ||
      (bounceAlpha > 0.01 && angleDeltaAbs(bounceAngle, cache.bounceAngle) > AST_SHADE_ANGLE_EPS);

    if (!needsBake) return cache.canvas;

    // Spread steady-state re-bakes across frames so smooth zooming never spikes worst-frame time
    if (cache && budget) {
      if (budget.remaining <= 0) return cache.canvas;
      budget.remaining--;
    }

    if (!cache) {
      const canvas = document.createElement('canvas');
      const sctx = canvas.getContext && canvas.getContext('2d');
      if (!sctx) return null;
      cache = {
        canvas,
        ctx: sctx,
        size: 0,
        img: null,
        flipX: 1,
        isMonolith: false,
        angle: 0,
        bounceAngle: 0,
        bounceAlpha: 0
      };
      ast._shadeCache = cache;
    }

    const sc = cache.canvas;
    const sctx = cache.ctx;
    if (sc.width !== bufPx || sc.height !== bufPx) {
      sc.width = bufPx;
      sc.height = bufPx;
    }

    const sHalf = bufPx * 0.5;
    const diag = bufPx * 0.75; // Covers all corners at any local sun rotation
    sctx.setTransform(1, 0, 0, 1, 0, 0);
    sctx.globalCompositeOperation = 'source-over';
    sctx.clearRect(0, 0, bufPx, bufPx);

    // 1. Draw axis-aligned asteroid sprite (single rotation pass happens on main ctx)
    sctx.save();
    sctx.translate(sHalf, sHalf);
    if (astSpr.flipX < 0) sctx.scale(-1, 1);
    sctx.imageSmoothingEnabled = true;
    sctx.imageSmoothingQuality = 'high';
    sctx.drawImage(astSpr.img, -sHalf, -sHalf, bufPx, bufPx);
    sctx.restore();

    // 2. Apply world-space NW sun glaze & SE terminator shadow in asteroid-local coordinates
    sctx.save();
    sctx.globalCompositeOperation = 'source-atop';
    sctx.translate(sHalf, sHalf);
    sctx.rotate(sunAngleWorld - curAngle);

    const shadowGrad = sctx.createLinearGradient(sHalf * 0.55, 0, -sHalf * 0.92, 0);
    shadowGrad.addColorStop(0, isMonolith ? 'rgba(208, 226, 245, 0.13)' : 'rgba(255, 228, 178, 0.11)');
    shadowGrad.addColorStop(0.35, 'rgba(0, 0, 0, 0)');
    shadowGrad.addColorStop(0.68, 'rgba(5, 11, 24, 0.18)');
    shadowGrad.addColorStop(1, 'rgba(4, 9, 20, 0.44)');
    sctx.fillStyle = shadowGrad;
    sctx.fillRect(-diag, -diag, diag * 2, diag * 2);

    // Silhouette-masked orbital planetshine bounce strictly on rock pixels (zero empty-space halo!)
    if (bounceAlpha > 0.01) {
      sctx.rotate(-sunAngleWorld + bounceAngle);
      const bounceGrad = sctx.createLinearGradient(sHalf * 0.92, 0, sHalf * 0.12, 0);
      bounceGrad.addColorStop(0, `rgba(96, 214, 255, ${bounceAlpha.toFixed(3)})`);
      bounceGrad.addColorStop(1, 'rgba(96, 214, 255, 0)');
      sctx.fillStyle = bounceGrad;
      sctx.fillRect(-diag, -diag, diag * 2, diag * 2);
    }
    sctx.restore();

    cache.size = bufPx;
    cache.img = astSpr.img;
    cache.flipX = astSpr.flipX;
    cache.isMonolith = isMonolith;
    cache.angle = curAngle;
    cache.bounceAngle = bounceAngle;
    cache.bounceAlpha = bounceAlpha;
    return sc;
  }

  const mixinMethods = {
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
    },

    /** Phase 2 + Campaign 2.0: Bounded Sector Perimeter Ring (GREEN when Tier 1 Safe Extraction is open!) */
    _drawCampaignPerimeterRing(ctx, perim, camera) {
      if (!perim || !perim.active) return;
      const invZoom = 1 / Math.max(camera.zoom || 1, 0.2);
      const warning = perim.timer > 0.05;
      const extract = Boolean(perim.extractReady);
      const pulse = 0.5 + 0.5 * Math.sin((typeof performance !== 'undefined' ? performance.now() : 0) * 0.008);
      ctx.save();
      ctx.strokeStyle = extract
        ? rgba(RGB.UNION_OK, warning ? 0.85 : 0.42 + pulse * 0.22)
        : warning
          ? rgba(RGB.WARN, 0.55 + pulse * 0.35)
          : 'rgba(148, 175, 206, 0.16)';
      ctx.lineWidth = Math.max(1.8, (warning || extract ? 3.2 : 1.6) * invZoom);
      ctx.setLineDash([28 * invZoom, 18 * invZoom]);
      ctx.beginPath();
      ctx.arc(0, 0, perim.radius || 2500, 0, HB.Math.TWO_PI);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    },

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
          grad.addColorStop(0, rgba(RGB.SKY, 0.08 + pulse * 0.08));
          grad.addColorStop(0.78, rgba(RGB.SKY, 0.22 + pulse * 0.14));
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
          ctx.font = HB.Draw.monoFont(800, Math.round(12 * invZoom));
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

          ctx.font = HB.Draw.monoFont(700, Math.round(10.5 * invZoom));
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
    },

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
        ctx.font = HB.Draw.monoFont(700, Math.round(11 * invZoom));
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
        apertureGrad.addColorStop(0, rgba(RGB.SKY, 0.16 + pulse * 0.08));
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

        ctx.font = HB.Draw.monoFont(800, Math.round(12 * invZoom));
        ctx.textAlign = 'center';
        ctx.fillStyle = '#7dd3fc';
        ctx.fillText(`ANCIENT ARAVEL GATE · INTEGRITY ${Math.round(g.integrity)}%`, g.x, g.y - r - 24 * invZoom);
        ctx.restore();
      }
    },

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
          ? rgba(RGB.SKY, 0.72 + pulse * 0.24)
          : rgba(RGB.SKY, 0.38 + pulse * 0.25);
      } else {
        ctx.strokeStyle = rgba(RGB.WARN, 0.24 + pulse * 0.14);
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
      ctx.font = HB.Draw.monoFont(800, Math.round(11 * Math.min(invZoom, 1.5)));
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = col;
      ctx.fillText(label, st.body.x, st.body.y + r + 10 * Math.min(invZoom, 1.4));
      ctx.restore();
    },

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
    },

    _drawBackground(ctx) {
      this._ensureBackdropCaches();
      if (this._bgCache) {
        ctx.drawImage(this._bgCache, 0, 0, this.width, this.height);
      } else {
        ctx.fillStyle = '#070e1d';
        ctx.fillRect(0, 0, this.width, this.height);
      }
    },

    _drawVignette() {
      // Handled with zero 2D-canvas overdraw by CSS .game-shell::after
    },

    _drawStarfield(ctx, camera) {
      const nowSec = typeof performance !== 'undefined' ? performance.now() * 0.001 : 0;
      const startLayer = this.mobilePerfMode ? 1 : 0;

      for (let l = startLayer; l < this.starLayers.length; l++) {
        const layer = this.starLayers[l];
        const tile = layer.tileSize;
        const p = layer.parallax;
        const layerAlpha = l === 0 ? 0.42 : l === 1 ? 0.62 : 0.85;

        // Subtle parallax shift modulated softly by zoom so zooming feels deep
        const offsetX = -camera.x * p * Math.pow(camera.zoom, 0.35);
        const offsetY = -camera.y * p * Math.pow(camera.zoom, 0.35);

        const startX = ((offsetX % tile) + tile) % tile;
        const startY = ((offsetY % tile) + tile) % tile;
        ctx.fillStyle = layer.color;

        for (let i = 0; i < layer.stars.length; i++) {
          const st = layer.stars[i];
          const sx = (st.x + startX) % tile;
          const sy = (st.y + startY) % tile;

          for (let tx = sx - tile; tx < this.width + 6; tx += tile) {
            if (tx < -6) continue;
            for (let ty = sy - tile; ty < this.height + 6; ty += tile) {
              if (ty < -6) continue;
              if (st.glint && !this.mobilePerfMode) {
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
                ctx.fillStyle = layer.color;
              } else {
                ctx.fillRect(tx, ty, st.size, st.size);
              }
            }
          }
        }
      }
    },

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
          ctx.font = HB.Draw.monoFont(0, 10 / camera.zoom);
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
    },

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
          ctx.font = HB.Draw.monoFont(700, fontPx.toFixed(1));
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
        ctx.font = HB.Draw.monoFont(700, fontPx);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';

        ctx.fillStyle = 'rgba(255, 184, 120, 0.48)';
        ctx.fillText(`ATMOSPHERE · ${atmAltLbl}`, 0, -atmR - fontPx * 0.35);

        ctx.fillStyle = 'rgba(116, 212, 248, 0.42)';
        ctx.fillText(`LOW ORBIT · ${lowAltKm}km · ${pl.name}`, 0, -lowOrbitR - fontPx * 0.35);

        ctx.restore();
        ctx.restore();
      }
    },

    /** Render Oil-Impasto Matte-Painted Asteroids (15 variants across Monoliths, Fractured Rocks w/ cracks, Split Chunks) */
    _drawAsteroids(ctx, asteroids, camera, planets) {
      const bounds = camera.getVisibleWorldBounds(280);
      const invZoom = 1 / Math.max(camera.zoom, 0.25);
      const sunAngleWorld = -2.25; // Consistent NW key-light matching planets & ships
      const hasPlanets = Boolean(planets && planets.length > 0);
      const nowSec = typeof performance !== 'undefined' ? performance.now() * 0.001 : 0;
      const devPxMult = (this._currentZoom || 1) * (this.scaleX || this.dpr || 1);
      const rebakeBudget = { remaining: AST_MAX_REBAKES_PER_FRAME };

      for (let i = 0; i < asteroids.length; i++) {
        const ast = asteroids[i];
        if (!ast || !ast.alive) continue;
        const ax = ast.body.x;
        const ay = ast.body.y;
        const r = ast.radius;
        const cullR = ast.boundingRadius || r * 1.4;
        if (
          ax + cullR < bounds.left ||
          ax - cullR > bounds.right ||
          ay + cullR < bounds.top ||
          ay - cullR > bounds.bottom
        ) {
          continue;
        }

        const isMonolith = ast.indestructible;
        const isFlashing = ast.hitFlashTimer > 0;
        const dmgFrac = ast.getDamageFraction();

        // Try crisp mipmapped oil-impasto asteroid sprite first
        const approxDevPx = r * (ast.drawScale || 2.5) * devPxMult;
        const astSpr =
          HB.Sprites && typeof HB.Sprites.getAsteroidSprite === 'function'
            ? HB.Sprites.getAsteroidSprite(ast, approxDevPx)
            : null;

        if (astSpr) {
          const drawSize = r * astSpr.drawScale;
          const half = drawSize * 0.5;

          // Pre-compute optional planet bounce direction/intensity when orbiting near a planet
          let bounceAngle = 0;
          let bounceAlpha = 0;
          if (hasPlanets) {
            const pl = planets[0];
            const dist = Math.hypot(pl.x - ax, pl.y - ay);
            const alt = dist - (pl.radius || 40000);
            if (dist < (pl.gravityWellRadius || pl.radius + 36000)) {
              const altFrac = HB.Math.clamp(1 - Math.max(0, alt) / 26000, 0.2, 0.9);
              bounceAngle = Math.atan2(pl.y - ay, pl.x - ax);
              bounceAlpha = 0.24 * altFrac;
            }
          }

          ctx.save();
          ctx.translate(ax, ay);

          // 1 & 2. Oil-Impasto Asteroid Sprite + cached silhouette-masked world-space NW sun & planetshine shading.
          // Cached per asteroid and re-baked only when rotation drifts >~5 deg or zoom crosses a mip bucket;
          // live rotation is applied directly on main ctx so motion stays 100% smooth at 60 FPS.
          let drawnShaded = false;
          if (!this.mobilePerfMode) {
            const shadedCanvas = getOrBakeShadedAsteroid(
              ast,
              astSpr,
              approxDevPx,
              isMonolith,
              sunAngleWorld,
              bounceAngle,
              bounceAlpha,
              rebakeBudget
            );
            if (shadedCanvas) {
              ctx.save();
              ctx.rotate(ast.body.angle);
              ctx.imageSmoothingEnabled = true;
              ctx.imageSmoothingQuality = 'medium';
              ctx.drawImage(shadedCanvas, -half, -half, drawSize, drawSize);
              ctx.restore();
              drawnShaded = true;
            }
          }

          if (!drawnShaded) {
            ctx.save();
            ctx.rotate(ast.body.angle);
            if (astSpr.flipX < 0) ctx.scale(-1, 1);
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'medium';
            ctx.drawImage(astSpr.img, -half, -half, drawSize, drawSize);
            ctx.restore();
          }

          // 3. Dynamic Progressive Glowing Molten Fracture Cracks clipped strictly to the rock's exact polygon hull!
          if (!isMonolith && dmgFrac > 0.04 && ast.cracks && ast.cracks.length > 0) {
            ctx.save();
            ctx.rotate(ast.body.angle);
            if (ast.localHull && ast.localHull.length >= 3) {
              ctx.beginPath();
              for (let v = 0; v < ast.localHull.length; v++) {
                const pt = ast.localHull[v];
                if (v === 0) ctx.moveTo(pt.x, pt.y);
                else ctx.lineTo(pt.x, pt.y);
              }
              ctx.closePath();
              ctx.clip();
            }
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

          // 4. Crisp Hit Flash Flare when struck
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
          const by = ay - cullR - 12 * Math.min(invZoom, 1.8);
          ctx.save();
          ctx.fillStyle = 'rgba(7, 11, 18, 0.78)';
          ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
          ctx.fillStyle = ast.canSplit ? '#e59a32' : '#c4ab8e';
          ctx.fillRect(bx, by, barW * (1 - dmgFrac), barH);
          ctx.restore();
        }
      }
    },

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
    },

    /** Render 1984 OVA Cel-Shaded Orbital Colony Starbase (octagonal docking hub, emerald safe zone, OVA cel turrets) */
    _drawStarbase(ctx, starbase, camera) {
      const nowSec = (typeof performance !== 'undefined' ? performance.now() : 0) * 0.001;
      const r = starbase.radius || 150;
      const safeR = starbase.safetyRadius || 260;
      const ink = INK;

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

      ctx.strokeStyle = rgba(RGB.SECONDARY, 0.45 + pulse * 0.28);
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
      ctx.fillStyle = rgba(RGB.SECONDARY, 0.32 + pulse * 0.24);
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
      ctx.font = HB.Draw.monoFont(700, Math.round(11 * Math.min(invZ, 1.8)));
      ctx.textAlign = 'center';
      ctx.fillStyle = '#7bf5ce';
      ctx.fillText('STARBASE SAFE ZONE', 0, -safeR - 10 * Math.min(invZ, 1.8));

      ctx.restore();
    }
  };

  Object.assign(HB.Renderer.prototype, mixinMethods);

  HB.RenderWorld = {
    methods: mixinMethods
  };
})(window);
