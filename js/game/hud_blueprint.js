(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  const rgba = HB.Color.rgba;

  const GROUP_COLORS = {
    primary: '#fde047',
    secondary: '#52e5b7',
    secondary_bank: '#38bdf8',
    steady: '#a78bfa',
    auto: '#f4b942'
  };

  const GROUP_LABELS = {
    primary: 'LMB',
    secondary: 'RMB',
    secondary_bank: 'MMB',
    steady: 'STEADY',
    auto: 'AUTO'
  };

  /**
   * Ensure a UI <canvas> has Retina HiDPI backing pixels (up to 3x DPR) while preserving
   * exact logical coordinates for drawing & mouse hit-testing.
   */
  function ensureHiDPICanvas(canvas, fallbackW, fallbackH) {
    const w = Number(canvas._logicalW || canvas.width) || fallbackW || 400;
    const h = Number(canvas._logicalH || canvas.height) || fallbackH || 300;
    canvas._logicalW = w;
    canvas._logicalH = h;
    const { dpr } = HB.Draw.ensureHiDPI(canvas, w, h, 3);
    const ctx = canvas.getContext('2d');
    if (ctx && typeof ctx.setTransform === 'function') {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    return { ctx, w, h, dpr };
  }

  /**
   * Compute centered upward-pointing local-to-canvas transform for any hull & canvas size.
   * Local coords: lx = forward (maps to -Y), ly = starboard (maps to +X).
   */
  function computeBlueprintTransform(canvas, hullId, mode) {
    const w = Number(canvas._logicalW || canvas.width) || 400;
    const h = Number(canvas._logicalH || canvas.height) || 300;
    const cx = w * 0.5;
    let cy = h * 0.52;
    let scale = 1.0;

    if (hullId === 'fighter_mk1') {
      if (mode === 'subsystems') {
        cy = h * 0.54;
        scale = Math.min(w / 136, h / 118);
      } else if (mode === 'mission') {
        cy = h * 0.55;
        scale = Math.min(w / 130, h / 108);
      } else {
        cy = h * 0.58;
        scale = Math.min(w / 126, h / 112);
      }
    } else if (hullId === 'bomber_mk1') {
      if (mode === 'subsystems') {
        cy = h * 0.54;
        scale = Math.min(w / 188, h / 164);
      } else if (mode === 'mission') {
        cy = h * 0.55;
        scale = Math.min(w / 176, h / 148);
      } else {
        cy = h * 0.56;
        scale = Math.min(w / 170, h / 152);
      }
    } else if (hullId === 'cruiser_mk1') {
      if (mode === 'subsystems') {
        cy = h * 0.56;
        scale = Math.min(w / 2740, h / 2540);
      } else if (mode === 'mission') {
        cy = h * 0.54;
        scale = Math.min(w / 2300, h / 2020);
      } else {
        cy = h * 0.54;
        scale = Math.min(w / 2620, h / 2340);
      }
    } else if (hullId === 'destroyer_mk1') {
      if (mode === 'subsystems') {
        cy = h * 0.54;
        scale = Math.min(w / 1280, h / 1145);
      } else if (mode === 'mission') {
        cy = h * 0.54;
        scale = Math.min(w / 1080, h / 920);
      } else {
        cy = h * 0.54;
        scale = Math.min(w / 1250, h / 1105);
      }
    } else if (hullId === 'frigate_mk1') {
      if (mode === 'subsystems') {
        cy = h * 0.57;
        scale = Math.min(w / 1180, h / 1110);
      } else if (mode === 'mission') {
        cy = h * 0.54;
        scale = Math.min(w / 906, h / 804);
      } else {
        cy = h * 0.55;
        scale = Math.min(w / 1068, h / 948);
      }
    } else {
      // corvette_mk1
      if (mode === 'subsystems') {
        cy = h * 0.54;
        scale = Math.min(w / 452, h / 398);
      } else if (mode === 'mission') {
        cy = h * 0.54;
        scale = Math.min(w / 382, h / 328);
      } else {
        cy = h * 0.53;
        scale = Math.min(w / 420, h / 376);
      }
    }

    return { cx, cy, scale };
  }

  function localToCanvasPt(xform, lx, ly) {
    return {
      x: xform.cx + ly * xform.scale,
      y: xform.cy - lx * xform.scale
    };
  }


  function _drawBlueprintGrid(bp) {
    const { ctx, w, h, xform } = bp;
    // 1. 1984 OVA Mecha Technical Manual (Settei) Grid, Centerline & Corner Registration Ticks
    ctx.save();
    const bgGrad = ctx.createLinearGradient(0, 0, w, h);
    bgGrad.addColorStop(0, 'rgba(7, 13, 26, 0.92)');
    bgGrad.addColorStop(1, 'rgba(11, 18, 34, 0.88)');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(138, 174, 214, 0.08)';
    ctx.lineWidth = 1;
    const gridStep = 24;
    for (let gx = gridStep; gx < w; gx += gridStep) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();
    }
    for (let gy = gridStep; gy < h; gy += gridStep) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(76, 201, 240, 0.16)';
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.moveTo(xform.cx, 10);
    ctx.lineTo(xform.cx, h - 10);
    ctx.stroke();
    ctx.setLineDash([]);

    // Crisp 1984 anime cel registration corner ticks
    ctx.strokeStyle = 'rgba(126, 212, 248, 0.34)';
    ctx.lineWidth = 1.4;
    const cPad = 8;
    const cLen = 11;
    ctx.beginPath();
    ctx.moveTo(cPad, cPad + cLen);
    ctx.lineTo(cPad, cPad);
    ctx.lineTo(cPad + cLen, cPad);
    ctx.moveTo(w - cPad - cLen, cPad);
    ctx.lineTo(w - cPad, cPad);
    ctx.lineTo(w - cPad, cPad + cLen);
    ctx.moveTo(w - cPad, h - cPad - cLen);
    ctx.lineTo(w - cPad, h - cPad);
    ctx.lineTo(w - cPad - cLen, h - cPad);
    ctx.moveTo(cPad + cLen, h - cPad);
    ctx.lineTo(cPad, h - cPad);
    ctx.lineTo(cPad, h - cPad - cLen);
    ctx.stroke();
    ctx.restore();
  }

  function _drawBlueprintShieldPreview(bp) {
    const { ctx, xform, shipDef, subsystems, showShieldArc, showSubsystemVisuals, isFrigate, isDestroyer, isCruiser } = bp;
    // 2. 4-Quadrant Shield Preview (Warships only; Fighters/Bombers are shield-free)
    if (showShieldArc && shipDef.hasShield !== false) {
      const sr = (shipDef.shieldRadius || 60) * xform.scale;
      const fh =
        (shipDef.directionalArmor && shipDef.directionalArmor.frontHalfDeg
          ? shipDef.directionalArmor.frontHalfDeg
          : 45) * HB.Math.DEG_TO_RAD;
      const rh =
        (shipDef.directionalArmor && shipDef.directionalArmor.rearHalfDeg
          ? shipDef.directionalArmor.rearHalfDeg
          : 45) * HB.Math.DEG_TO_RAD;
      const gap = 4.5 * HB.Math.DEG_TO_RAD;
      const up = -Math.PI * 0.5;
      const qs = shipDef.quadShields || null;
      const quads = [
        { key: 'front', a0: up - fh + gap, a1: up + fh - gap, val: qs ? qs.front : 100 },
        { key: 'right', a0: up + fh + gap, a1: up + Math.PI - rh - gap, val: qs ? qs.right : 100 },
        { key: 'rear', a0: up + Math.PI - rh + gap, a1: up + Math.PI + rh - gap, val: qs ? qs.rear : 75 },
        { key: 'left', a0: up - (Math.PI - rh) + gap, a1: up - fh - gap, val: qs ? qs.left : 100 }
      ];
      const shieldId = subsystems.shield || 'standard';
      const isDeepBank = shieldId === 'focused' || shieldId === 'bastion_barrier';
      const isFastCycle = shieldId === 'wide_arc' || shieldId === 'phase_aegis';

      ctx.save();
      ctx.lineCap = 'round';
      if (showSubsystemVisuals) {
        const maxQ = Math.max(1, qs ? Math.max(qs.front, qs.left, qs.right, qs.rear) : 100);
        for (let qi = 0; qi < quads.length; qi++) {
          const q = quads[qi];
          const rel = HB.Math.clamp(q.val / maxQ, 0.55, 1.0);
          const wScale = (isDeepBank ? 1.35 : isFastCycle ? 0.92 : 1.0) * (0.72 + rel * 0.42);

          // Soft quadrant glow
          ctx.strokeStyle = 'rgba(76, 201, 240, 0.24)';
          ctx.lineWidth = 9.5 * wScale;
          ctx.beginPath();
          ctx.arc(xform.cx, xform.cy, sr, q.a0, q.a1);
          ctx.stroke();

          // Primary quadrant band
          ctx.strokeStyle = isDeepBank ? '#7dd3fc' : isFastCycle ? '#52e5b7' : '#5ce1ff';
          ctx.lineWidth = 3.1 * wScale;
          if (isFastCycle) ctx.setLineDash([12, 4]);
          ctx.beginPath();
          ctx.arc(xform.cx, xform.cy, sr, q.a0, q.a1);
          ctx.stroke();
          ctx.setLineDash([]);

          // Inner reinforced double-ring for Fortress / Bastion banks
          if (isDeepBank && q.val >= maxQ * 0.85) {
            ctx.strokeStyle = 'rgba(224, 247, 255, 0.65)';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(xform.cx, xform.cy, sr - 6, q.a0 + 0.04, q.a1 - 0.04);
            ctx.stroke();
          }
        }

        // Crisp 4-Quadrant Shield Generator badge at top
        const shieldOpt = HB.Data.getSubsystemOption
          ? HB.Data.getSubsystemOption('shield', subsystems.shield)
          : null;
        const badgeText = `${(shieldOpt ? shieldOpt.name : 'BALANCED GRID').toUpperCase()} · 4-QUAD SHIELDS`;
        ctx.font = HB.Draw.monoFont(800, 10);
        const bw = ctx.measureText(badgeText).width + 14;
        const by = isCruiser ? 11 : isDestroyer || !isFrigate ? 13 : Math.max(13, xform.cy - sr - 16);
        ctx.fillStyle = 'rgba(7, 16, 28, 0.9)';
        ctx.strokeStyle = 'rgba(92, 225, 255, 0.72)';
        ctx.lineWidth = 1.1;
        ctx.fillRect(xform.cx - bw * 0.5, by - 9, bw, 18);
        ctx.strokeRect(xform.cx - bw * 0.5, by - 9, bw, 18);
        ctx.fillStyle = '#a4f0ff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(badgeText, xform.cx, by + 0.5);
      } else {
        // Subtle 4-quadrant ring on Mission & Weapons canvases
        for (let qi = 0; qi < quads.length; qi++) {
          const q = quads[qi];
          ctx.strokeStyle = 'rgba(76, 201, 240, 0.14)';
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.arc(xform.cx, xform.cy, sr, q.a0, q.a1);
          ctx.stroke();

          ctx.strokeStyle = 'rgba(92, 225, 255, 0.45)';
          ctx.lineWidth = 1.7;
          ctx.beginPath();
          ctx.arc(xform.cx, xform.cy, sr, q.a0, q.a1);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  function _drawBlueprintEnginePlumes(bp) {
    const { ctx, pt, xform, facId, subsystems, ovaSpr, mode, showSubsystemVisuals, isFighter, isBomber, isFrigate, isDestroyer, isCruiser } = bp;
    // 3. 1984 OVA Additive Engine Thruster Plumes & Agile Vernier Jets (Under Hull)
    const engineId = subsystems.engine || 'balanced';
    const drawPlume = (lx, ly, halfW, len, isHighSpeed) => {
      const base = pt(lx, ly);
      const baseL = pt(lx, ly - halfW);
      const baseR = pt(lx, ly + halfW);
      const tip = pt(lx - len, ly);
      const innerL = pt(lx, ly - halfW * 0.48);
      const innerR = pt(lx, ly + halfW * 0.48);
      const innerTip = pt(lx - len * 0.62, ly);
      const pLenPx = Math.hypot(tip.x - base.x, tip.y - base.y);
      const pW = Math.hypot(baseR.x - baseL.x, baseR.y - baseL.y) * 0.5;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glow = ctx.createRadialGradient(
        base.x,
        base.y + pLenPx * 0.25,
        1,
        base.x,
        base.y + pLenPx * 0.45,
        Math.max(4, pLenPx * 0.95)
      );
      glow.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
      glow.addColorStop(0.38, isHighSpeed ? 'rgba(255, 209, 102, 0.85)' : 'rgba(56, 189, 248, 0.82)');
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.ellipse(base.x, base.y + pLenPx * 0.42, pW * 1.5, Math.max(3, pLenPx * 0.82), 0, 0, HB.Math.TWO_PI);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(innerL.x, innerL.y);
      ctx.lineTo(innerTip.x, innerTip.y);
      ctx.lineTo(innerR.x, innerR.y);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const drawVernierJet = (lx, ly, dirSide, len) => {
      const baseA = pt(lx + 3, ly);
      const baseB = pt(lx - 3, ly);
      const tip = pt(lx, ly + dirSide * len);
      ctx.fillStyle = 'rgba(82, 229, 183, 0.88)';
      ctx.beginPath();
      ctx.moveTo(baseA.x, baseA.y);
      ctx.lineTo(tip.x, tip.y);
      ctx.lineTo(baseB.x, baseB.y);
      ctx.closePath();
      ctx.fill();
    };
    if (showSubsystemVisuals || mode === 'mission' || ovaSpr) {
      ctx.save();
      const isHi = engineId === 'high_speed';
      const isAgile = engineId === 'agile';
      const lenMult = showSubsystemVisuals ? (isHi ? 1.7 : isAgile ? 0.78 : 1.05) : 0.68;

      if (isFighter) {
        if (ovaSpr) {
          drawPlume(-22, -7.2, isHi ? 3.8 : 2.9, 14 * lenMult, isHi);
          drawPlume(-22, 7.2, isHi ? 3.8 : 2.9, 14 * lenMult, isHi);
        } else {
          drawPlume(-20, 0, isHi ? 4.4 : 3.2, 13 * lenMult, isHi);
        }
        if (showSubsystemVisuals && isAgile) {
          drawVernierJet(8, -11, -1, 9);
          drawVernierJet(8, 11, 1, 9);
          drawVernierJet(-10, -18, -1, 8);
          drawVernierJet(-10, 18, 1, 8);
        }
      } else if (isBomber) {
        drawPlume(-35, -11, isHi ? 4.8 : 3.8, 18 * lenMult, isHi);
        drawPlume(-35, 11, isHi ? 4.8 : 3.8, 18 * lenMult, isHi);
        if (showSubsystemVisuals && isAgile) {
          drawVernierJet(12, -17, -1, 11);
          drawVernierJet(12, 17, 1, 11);
          drawVernierJet(-18, -26, -1, 10);
          drawVernierJet(-18, 26, 1, 10);
        }
      } else if (isCruiser) {
        const cruiserNozzles = ovaSpr
          ? facId === 'concord'
            ? [
                { x: -188, y: -53.8, w: 9.0 },
                { x: -194.5, y: -18.5, w: 9.6 },
                { x: -194.5, y: 18.5, w: 9.6 },
                { x: -188, y: 53.8, w: 9.0 }
              ]
            : facId === 'farline'
              ? [
                  { x: -169, y: -78.6, w: 9.6 },
                  { x: -196, y: -26.8, w: 11.6 },
                  { x: -196, y: 26.8, w: 11.6 },
                  { x: -169, y: 78.6, w: 9.6 }
                ]
              : facId === 'union'
                ? [
                    { x: -198.7, y: -69.8, w: 8.2 },
                    { x: -198.7, y: -40.1, w: 8.5 },
                    { x: -198.7, y: 40.1, w: 8.5 },
                    { x: -198.7, y: 69.8, w: 8.2 }
                  ]
                : [
                    { x: -196, y: -57.8, w: 6.4 },
                    { x: -196, y: -36.3, w: 6.4 },
                    { x: -196, y: -13.7, w: 7.4 },
                    { x: -196, y: 13.7, w: 7.4 },
                    { x: -196, y: 36.3, w: 6.4 },
                    { x: -196, y: 57.8, w: 6.4 }
                  ]
          : [
              { x: -156, y: -44, w: 8.2 },
              { x: -156, y: -16, w: 10.5 },
              { x: -156, y: 16, w: 10.5 },
              { x: -156, y: 44, w: 8.2 }
            ];
        for (let i = 0; i < cruiserNozzles.length; i++) {
          const nz = cruiserNozzles[i];
          const center = Math.abs(nz.y) < 30;
          drawPlume(nz.x, nz.y, nz.w * (isHi ? 1.2 : 1.0), (center ? 46 : 36) * lenMult, isHi);
        }
        if (showSubsystemVisuals && isAgile) {
          drawVernierJet(116, -54, -1, 24);
          drawVernierJet(116, 54, 1, 24);
          drawVernierJet(-118, -66, -1, 22);
          drawVernierJet(-118, 66, 1, 22);
        }
      } else if (isDestroyer) {
        const engYs = [-24, 24];
        const engX = -114;
        for (let i = 0; i < engYs.length; i++) {
          drawPlume(engX, engYs[i], 9.2 * (isHi ? 1.2 : 1.0), 38 * lenMult, isHi);
        }
        if (showSubsystemVisuals && isAgile) {
          drawVernierJet(72, -32, -1, 19);
          drawVernierJet(72, 32, 1, 19);
          drawVernierJet(-64, -46, -1, 18);
          drawVernierJet(-64, 46, 1, 18);
        }
      } else if (isFrigate) {
        const engYs = ovaSpr ? [-42, -16, 16, 42] : [-32, -12, 12, 32];
        const engX = ovaSpr ? -122 : -104;
        for (let i = 0; i < engYs.length; i++) {
          const center = Math.abs(engYs[i]) < 24;
          drawPlume(engX, engYs[i], (center ? 7.8 : 6.0) * (isHi ? 1.2 : 1.0), (center ? 32 : 24) * lenMult, isHi);
        }
        if (showSubsystemVisuals && isAgile) {
          drawVernierJet(68, -54, -1, 20);
          drawVernierJet(68, 54, 1, 20);
          drawVernierJet(-64, -58, -1, 18);
          drawVernierJet(-64, 58, 1, 18);
        }
      } else {
        if (ovaSpr) {
          drawPlume(-62, -22, isHi ? 5.2 : 4.0, 18 * lenMult, isHi);
          drawPlume(-62, -8, isHi ? 6.2 : 4.8, 22 * lenMult, isHi);
          drawPlume(-62, 8, isHi ? 6.2 : 4.8, 22 * lenMult, isHi);
          drawPlume(-62, 22, isHi ? 5.2 : 4.0, 18 * lenMult, isHi);
        } else {
          drawPlume(-53, -16, isHi ? 6.4 : 4.8, 18 * lenMult, isHi);
          drawPlume(-56, 0, isHi ? 8.2 : 6.4, 24 * lenMult, isHi);
          drawPlume(-53, 16, isHi ? 6.4 : 4.8, 18 * lenMult, isHi);
        }
        if (showSubsystemVisuals && isAgile) {
          drawVernierJet(32, -29, -1, 14);
          drawVernierJet(32, 29, 1, 14);
          drawVernierJet(-34, -33, -1, 13);
          drawVernierJet(-34, 33, 1, 13);
        }
      }
      ctx.restore();
    }
  }

  function _drawBlueprintFiringArcs(bp) {
    const { ctx, opts, mode, w, h, xform, shipDef, mounts, mountsMap, pairHighlightId, activeMountSet, activePreviewWeaponId, showSubsystemVisuals, isFighter, isFrigate, isDestroyer, isCruiser } = bp;
    if (!isFighter && (mode === 'weapons' || showSubsystemVisuals)) {
      const hasShipShield = shipDef.hasShield !== false;
      const baseShieldR = hasShipShield
        ? (shipDef.shieldRadius || 60) * xform.scale
        : 52 * xform.scale;
      const fh =
        (shipDef.directionalArmor && shipDef.directionalArmor.frontHalfDeg
          ? shipDef.directionalArmor.frontHalfDeg
          : 45) * HB.Math.DEG_TO_RAD;
      const rh =
        (shipDef.directionalArmor && shipDef.directionalArmor.rearHalfDeg
          ? shipDef.directionalArmor.rearHalfDeg
          : 45) * HB.Math.DEG_TO_RAD;
      const qGap = 4.5 * HB.Math.DEG_TO_RAD;
      const up = -Math.PI * 0.5;
      const quadArcBounds = {
        front: { a0: up - fh + qGap, a1: up + fh - qGap },
        right: { a0: up + fh + qGap, a1: up + Math.PI - rh - qGap },
        rear: { a0: up + Math.PI - rh + qGap, a1: up + Math.PI + rh - qGap },
        left: { a0: up - (Math.PI - rh) + qGap, a1: up - fh - qGap }
      };

      const mountQuadKey = (m) => {
        const ac = m.arcCenter || 0;
        if (Math.abs(ac) < 0.45) return 'front';
        if (ac > 0.45 && ac < Math.PI - 0.45) return 'right';
        if (ac < -0.45 && ac > -(Math.PI - 0.45)) return 'left';
        return 'rear';
      };

      const drawConcentricBand = (a0, a1, innerR, outerR, col, fillAlpha, strokeAlpha, lineW, drawEdges) => {
        const span = a1 - a0;
        const isFullRing = span >= HB.Math.TWO_PI - 0.04;
        ctx.save();
        ctx.lineCap = 'round';

        // Translucent concentric annular band hugging outside the shield arc
        if (fillAlpha > 0.005) {
          ctx.beginPath();
          if (isFullRing) {
            ctx.arc(xform.cx, xform.cy, outerR, 0, HB.Math.TWO_PI);
            ctx.arc(xform.cx, xform.cy, innerR, HB.Math.TWO_PI, 0, true);
          } else {
            ctx.arc(xform.cx, xform.cy, outerR, a0, a1);
            ctx.arc(xform.cx, xform.cy, innerR, a1, a0, true);
          }
          ctx.closePath();
          ctx.fillStyle = col;
          ctx.globalAlpha = fillAlpha;
          ctx.fill();
        }

        // Crisp concentric outer arc rim matching shield arc curvature
        ctx.strokeStyle = col;
        ctx.globalAlpha = strokeAlpha;
        ctx.lineWidth = lineW;
        ctx.beginPath();
        if (isFullRing) {
          ctx.arc(xform.cx, xform.cy, outerR, 0, HB.Math.TWO_PI);
        } else {
          ctx.arc(xform.cx, xform.cy, outerR, a0, a1);
        }
        ctx.stroke();

        // Subtle radial end-ticks anchoring the firing arc cleanly to the shield ring
        if (drawEdges && !isFullRing) {
          ctx.globalAlpha = Math.min(1, strokeAlpha * 0.72);
          ctx.lineWidth = Math.max(1.1, lineW * 0.58);
          ctx.beginPath();
          ctx.moveTo(xform.cx + Math.cos(a0) * innerR, xform.cy + Math.sin(a0) * innerR);
          ctx.lineTo(xform.cx + Math.cos(a0) * outerR, xform.cy + Math.sin(a0) * outerR);
          ctx.moveTo(xform.cx + Math.cos(a1) * innerR, xform.cy + Math.sin(a1) * innerR);
          ctx.lineTo(xform.cx + Math.cos(a1) * outerR, xform.cy + Math.sin(a1) * outerR);
          ctx.stroke();
        }
        ctx.restore();
      };

      const innerBase = baseShieldR + (showSubsystemVisuals ? 5.5 : 4.5);
      const maxOuterLimit = Math.min(w * 0.47, h * 0.45);
      const drawnIdleQuads = new Set();

      // Pass 1: Idle Primary LMB concentric arcs (deduplicated per quadrant so paired prows draw ONE clean Fore band)
      for (let i = 0; i < mounts.length; i++) {
        const m = mounts[i];
        const cfg = mountsMap[m.id] || { weaponId: m.defaultWeapon, group: m.defaultGroup };
        if (cfg.group !== 'primary') continue;
        if (!hasShipShield && m.kind !== 'turret') continue;

        const isActive =
          mode === 'weapons' &&
          (m.id === opts.hoveredMountId || m.id === opts.selectedMountId || activeMountSet.has(m.id));
        const isPair = mode === 'weapons' && m.id === pairHighlightId;
        if (isActive || isPair) continue;

        const qKey = mountQuadKey(m);
        if (drawnIdleQuads.has(qKey)) continue;
        drawnIdleQuads.add(qKey);

        const qb = quadArcBounds[qKey];
        const grpCol = GROUP_COLORS.primary;
        const outerR = Math.min(maxOuterLimit, innerBase + (showSubsystemVisuals ? 8.5 : 7.5));
        drawConcentricBand(
          qb.a0,
          qb.a1,
          innerBase,
          outerR,
          grpCol,
          showSubsystemVisuals ? 0.14 : 0.09,
          showSubsystemVisuals ? 0.68 : 0.44,
          showSubsystemVisuals ? 2.2 : 1.7,
          showSubsystemVisuals
        );
      }

      // Pass 2: Active Battery / Hovered / Mirrored Pair / Linked Secondary Bank concentric arcs in Weapons mode
      if (mode === 'weapons') {
        const activeIdPass2 = opts.hoveredMountId || opts.selectedMountId;
        const activeObjPass2 = activeIdPass2 ? mounts.find((mm) => mm.id === activeIdPass2) : null;
        const highlightLinkedBankPass2 = Boolean(activeObjPass2 && activeObjPass2.linkedBank);
        const drawnActiveKeys = new Set();
        const bpQuads = [
          { key: 'fore', shipCenter: 0, a0: -Math.PI * 0.75, a1: -Math.PI * 0.25, canvasCenter: -Math.PI * 0.5 },
          { key: 'port', shipCenter: -Math.PI * 0.5, a0: -Math.PI * 1.25, a1: -Math.PI * 0.75, canvasCenter: -Math.PI },
          { key: 'stbd', shipCenter: Math.PI * 0.5, a0: -Math.PI * 0.25, a1: Math.PI * 0.25, canvasCenter: 0 },
          { key: 'aft', shipCenter: Math.PI, a0: Math.PI * 0.25, a1: Math.PI * 0.75, canvasCenter: Math.PI * 0.5 }
        ];
        const quadCounts = { fore: 0, port: 0, stbd: 0, aft: 0 };
        const quadGroup = { fore: null, port: null, stbd: null, aft: null };
        const quadCol = { fore: null, port: null, stbd: null, aft: null };
        const quadOuterR = { fore: 0, port: 0, stbd: 0, aft: 0 };

        for (let i = 0; i < mounts.length; i++) {
          const m = mounts[i];
          const isActive =
            m.id === opts.hoveredMountId ||
            (!opts.hoveredMountId && activeMountSet.has(m.id)) ||
            m.id === opts.selectedMountId;
          const isLinkedSibling = highlightLinkedBankPass2 && Boolean(m.linkedBank) && !isActive;
          const isPair = m.id === pairHighlightId || isLinkedSibling;
          if (!isActive && !isPair) continue;

          const cfg = mountsMap[m.id] || { weaponId: m.defaultWeapon, group: m.defaultGroup };
          const grpCol = GROUP_COLORS[cfg.group] || GROUP_COLORS.secondary;

          const arcCenterCanvas = (m.arcCenter || 0) - Math.PI * 0.5;
          const effW =
            activePreviewWeaponId && activeMountSet.has(m.id)
              ? HB.Data.getWeapon(activePreviewWeaponId)
              : HB.Data.getWeapon(cfg.weaponId);
          const halfArc =
            effW && effW.fixedForwardBow
              ? 0.12
              : effW && effW.vlsOmniLaunch
                ? Math.PI
                : m.kind === 'hardpoint'
                  ? 0.24
                  : (m.arcWidth || 2.75) * 0.5;
          const a0 = arcCenterCanvas - halfArc;
          const a1 = arcCenterCanvas + halfArc;
          const radialW = isActive ? 15.5 : 11.5;
          const outerR = Math.min(maxOuterLimit, innerBase + radialW);

          // Accumulate per-quadrant gun counts across all highlighted turret mounts
          if (m.kind === 'turret' && !(effW && effW.fixedForwardBow)) {
            const mCenter = m.arcCenter || 0;
            const mHalf = effW && effW.vlsOmniLaunch ? Math.PI : (m.arcWidth || 2.75) * 0.5;
            for (let qi = 0; qi < bpQuads.length; qi++) {
              const q = bpQuads[qi];
              const covers =
                mHalf >= Math.PI * 0.96 ||
                Math.abs(HB.Math.angleDelta(mCenter, q.shipCenter)) <= mHalf + 0.05;
              if (covers) {
                quadCounts[q.key]++;
                quadGroup[q.key] = cfg.group;
                quadCol[q.key] = grpCol;
                if (outerR > quadOuterR[q.key]) quadOuterR[q.key] = outerR;
              }
            }
          }

          const dedupKey = `${cfg.group}:${Math.round(a0 * 100)}:${Math.round(a1 * 100)}`;
          if (drawnActiveKeys.has(dedupKey)) continue;
          drawnActiveKeys.add(dedupKey);

          drawConcentricBand(
            a0,
            a1,
            innerBase,
            outerR,
            grpCol,
            isActive ? 0.22 : isLinkedSibling ? 0.16 : 0.13,
            isActive ? 0.92 : isLinkedSibling ? 0.72 : 0.58,
            isActive ? 2.6 : 1.9,
            true
          );
        }

        // Draw overlap accent rails & crisp ×2 / ×3 quadrant count badges on multi-gun quadrants
        for (let qi = 0; qi < bpQuads.length; qi++) {
          const q = bpQuads[qi];
          let cnt = quadCounts[q.key];
          if (quadGroup[q.key] === 'secondary_bank' && cnt > 3) cnt = 3;
          if (cnt < 2) continue;

          const col = quadCol[q.key] || GROUP_COLORS.secondary;
          const qOuter = quadOuterR[q.key] || Math.min(maxOuterLimit, innerBase + 14);
          const inset = 0.04;

          ctx.save();
          ctx.strokeStyle = col;
          ctx.globalAlpha = 0.78;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.arc(xform.cx, xform.cy, Math.max(innerBase + 2, qOuter - 4.2), q.a0 + inset, q.a1 - inset);
          ctx.stroke();
          if (cnt >= 3) {
            ctx.globalAlpha = 0.62;
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.arc(xform.cx, xform.cy, Math.max(innerBase + 1, qOuter - 8.0), q.a0 + inset, q.a1 - inset);
            ctx.stroke();
          }

          if (!opts.compact) {
            const badgeText = `×${cnt}`;
            const badgeR = Math.min(maxOuterLimit + 10, qOuter + 9.5);
            const bx = HB.Math.clamp(xform.cx + Math.cos(q.canvasCenter) * badgeR, 20, w - 20);
            const by = HB.Math.clamp(xform.cy + Math.sin(q.canvasCenter) * badgeR, 18, h - 16);
            ctx.globalAlpha = 1;
            ctx.font = HB.Draw.monoFont(800, 9.5);
            const bw = ctx.measureText(badgeText).width + 10;
            const bh = 15;
            ctx.fillStyle = 'rgba(7, 13, 24, 0.94)';
            ctx.strokeStyle = col;
            ctx.lineWidth = 1.25;
            ctx.beginPath();
            if (typeof ctx.roundRect === 'function') {
              ctx.roundRect(bx - bw * 0.5, by - bh * 0.5, bw, bh, 3.5);
            } else {
              ctx.rect(bx - bw * 0.5, by - bh * 0.5, bw, bh);
            }
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = col;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(badgeText, bx, by + 0.5);
          }
          ctx.restore();
        }
      }
    }
  }

  function _drawBlueprintLightVectorHull(bp, armorId, armorStrokeBoost, hullStrokeCol) {
    const { ctx, opts, pt, tracePoly, xform, showSubsystemVisuals, isFighter, isBomber } = bp;
    if (isFighter) {
      const fighterHull = [
        [26, 0],
        [10, 8],
        [-4, 21],
        [-17, 17],
        [-13, 7],
        [-20, 5],
        [-20, -5],
        [-13, -7],
        [-17, -17],
        [-4, -21],
        [10, -8]
      ];
      ctx.fillStyle = 'rgba(25, 38, 58, 0.95)';
      ctx.strokeStyle = hullStrokeCol;
      ctx.lineWidth = Math.max(1.3, 2.2 + armorStrokeBoost);
      tracePoly(fighterHull);
      ctx.fill();
      ctx.stroke();

      // Reinforced Heavy Armor Shoulder Plates OR Sleek Light Trim
      if (showSubsystemVisuals && armorId === 'heavy') {
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        let a = pt(12, -9);
        let b = pt(-5, -21);
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        a = pt(12, 9);
        b = pt(-5, 21);
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      } else if (showSubsystemVisuals && armorId === 'light') {
        ctx.strokeStyle = 'rgba(82, 229, 183, 0.72)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        let a = pt(16, -4);
        let b = pt(-12, -14);
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        a = pt(16, 4);
        b = pt(-12, 14);
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      // Nose Trim Chevron
      ctx.fillStyle = '#4cc9f0';
      tracePoly([[25, 0], [9, 5.5], [13, 0], [9, -5.5]]);
      ctx.fill();

      // Wing Weapon Pods
      ctx.fillStyle = '#8fa8c6';
      tracePoly([[19, -12.5], [19, -9.8], [10, -9.8], [10, -12.5]]);
      ctx.fill();
      tracePoly([[19, 9.8], [19, 12.5], [10, 12.5], [10, 9.8]]);
      ctx.fill();

      // Cockpit Canopy
      ctx.fillStyle = '#091220';
      ctx.strokeStyle = 'rgba(76, 201, 240, 0.55)';
      ctx.lineWidth = 1.2;
      tracePoly([[10, 0], [1, 3.6], [-4.5, 0], [1, -3.6]]);
      ctx.fill();
      ctx.stroke();

      // Aft Engine Exhaust
      ctx.fillStyle = '#ff8a4c';
      tracePoly([[-19.5, -3.5], [-19.5, 3.5], [-21.8, 3.5], [-21.8, -3.5]]);
      ctx.fill();
    } else if (isBomber) {
      const bomberHull = [
        [40, 0], [22, 7], [6, 12], [-6, 32], [-24, 32], [-20, 15],
        [-34, 14], [-34, -14], [-20, -15], [-24, -32], [-6, -32], [6, -12], [22, -7]
      ];
      ctx.fillStyle = 'rgba(25, 38, 58, 0.95)';
      ctx.strokeStyle = hullStrokeCol;
      ctx.lineWidth = Math.max(1.3, 2.4 + armorStrokeBoost);
      tracePoly(bomberHull);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#091220';
      ctx.strokeStyle = 'rgba(76, 201, 240, 0.55)';
      ctx.lineWidth = 1.2;
      tracePoly([[18, 0], [8, 4.5], [0, 0], [8, -4.5]]);
      ctx.fill();
      ctx.stroke();
    }
  }

  function _drawBlueprintWarshipVectorHull(bp, armorId, armorStrokeBoost, hullStrokeCol) {
    const { ctx, opts, pt, tracePoly, xform, showSubsystemVisuals, isCruiser, isDestroyer, isFrigate } = bp;
    if (isCruiser) {
      const cruiserHull = [
        [168, -10], [168, 10], [134, 34], [78, 56], [44, 60],
        [24, 86], [-56, 92], [-82, 74], [-82, 60], [-142, 40],
        [-158, 56], [-158, 30], [-162, 26], [-162, -26], [-158, -30],
        [-158, -56], [-142, -40], [-82, -60], [-82, -74], [-56, -92],
        [24, -86], [44, -60], [78, -56], [134, -34]
      ];
      ctx.fillStyle = 'rgba(20, 32, 50, 0.96)';
      ctx.strokeStyle = hullStrokeCol;
      ctx.lineWidth = Math.max(1.4, 2.2 + armorStrokeBoost);
      tracePoly(cruiserHull);
      ctx.fill();
      ctx.stroke();

      // Broadside Capital Barbette Sponsons
      ctx.fillStyle = 'rgba(30, 48, 72, 0.92)';
      ctx.strokeStyle =
        showSubsystemVisuals && armorId === 'heavy' ? '#ffd166' : 'rgba(138, 174, 214, 0.42)';
      ctx.lineWidth = showSubsystemVisuals && armorId === 'heavy' ? 2.4 : 1.2;
      tracePoly([[36, -56], [22, -84], [-54, -88], [-76, -56]]);
      ctx.fill();
      ctx.stroke();
      tracePoly([[36, 56], [22, 84], [-54, 88], [-76, 56]]);
      ctx.fill();
      ctx.stroke();

      // Raised Central Spine & Command Citadel
      tracePoly([
        [134, -14], [134, 14], [82, 28], [-104, 28],
        [-124, 18], [-124, -18], [-104, -28], [82, -28]
      ]);
      ctx.fillStyle = 'rgba(34, 52, 78, 0.85)';
      ctx.strokeStyle = 'rgba(138, 174, 214, 0.38)';
      ctx.lineWidth = 1.2;
      ctx.fill();
      ctx.stroke();

      tracePoly([[-24, -18], [-24, 18], [-62, 20], [-68, 0], [-62, -20]]);
      ctx.fillStyle = 'rgba(18, 28, 44, 0.92)';
      ctx.fill();
      ctx.stroke();
    } else if (isDestroyer) {
      if (HB.Renderer && typeof HB.Renderer.drawProceduralDestroyerHull === 'function') {
        ctx.save();
        ctx.translate(xform.cx, xform.cy);
        ctx.rotate(-Math.PI * 0.5);
        ctx.scale(xform.scale, xform.scale);
        HB.Renderer.drawProceduralDestroyerHull(ctx, opts.factionId || 'treaty');
        ctx.restore();
      } else {
        const destHull = [
          [136, -8], [136, 8], [108, 26], [62, 42], [28, 56],
          [-14, 62], [-66, 52], [-102, 44], [-116, 32], [-112, 16],
          [-118, 12], [-118, -12], [-112, -16], [-116, -32], [-102, -44],
          [-66, -52], [-14, -62], [28, -56], [62, -42], [108, -26]
        ];
        ctx.fillStyle = 'rgba(20, 32, 52, 0.96)';
        ctx.strokeStyle = hullStrokeCol;
        ctx.lineWidth = Math.max(1.35, 2.15 + armorStrokeBoost);
        tracePoly(destHull);
        ctx.fill();
        ctx.stroke();
      }
    } else if (isFrigate) {
      const frigHull = [
        [116, -24], [100, -10], [94, 0], [100, 10], [116, 24],
        [94, 42], [66, 54], [44, 58], [34, 78], [-18, 78],
        [-32, 62], [-74, 58], [-94, 44], [-102, 24], [-104, 0],
        [-102, -24], [-94, -44], [-74, -58], [-32, -62], [-18, -78],
        [34, -78], [44, -58], [66, -54], [94, -42]
      ];
      ctx.fillStyle = 'rgba(20, 32, 50, 0.95)';
      ctx.strokeStyle = hullStrokeCol;
      ctx.lineWidth = Math.max(1.3, 2.1 + armorStrokeBoost);
      tracePoly(frigHull);
      ctx.fill();
      ctx.stroke();

      // Broadside Sponsons
      ctx.fillStyle = 'rgba(30, 46, 70, 0.9)';
      ctx.strokeStyle = showSubsystemVisuals && armorId === 'heavy'
        ? '#ffd166'
        : 'rgba(138, 174, 214, 0.38)';
      ctx.lineWidth = showSubsystemVisuals && armorId === 'heavy' ? 2.4 : 1.2;
      tracePoly([[32, -48], [28, -74], [-14, -74], [-22, -48]]);
      ctx.fill();
      ctx.stroke();
      tracePoly([[32, 48], [28, 74], [-14, 74], [-22, 48]]);
      ctx.fill();
      ctx.stroke();

      // Central Armored Spine
      tracePoly([
        [90, 0], [74, 24], [42, 34], [-56, 36], [-86, 22], [-92, 0],
        [-86, -22], [-56, -36], [42, -34], [74, -24]
      ]);
      ctx.fillStyle = 'rgba(34, 52, 78, 0.85)';
      ctx.strokeStyle = 'rgba(138, 174, 214, 0.38)';
      ctx.lineWidth = 1.2;
      ctx.fill();
      ctx.stroke();

      // Command Citadel
      tracePoly([
        [34, 0], [22, 18], [-42, 20], [-54, 10], [-54, -10], [-42, -20], [22, -18]
      ]);
      ctx.fillStyle = 'rgba(42, 64, 96, 0.88)';
      ctx.strokeStyle = 'rgba(76, 201, 240, 0.48)';
      ctx.lineWidth = 1.3;
      ctx.fill();
      ctx.stroke();

      // Heavy Armor Prow Plates OR Light Trim
      if (showSubsystemVisuals && armorId === 'heavy') {
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 2.8;
        tracePoly([[114, -24], [93, -42], [66, -54]]);
        ctx.stroke();
        tracePoly([[114, 24], [93, 42], [66, 54]]);
        ctx.stroke();
      } else if (showSubsystemVisuals && armorId === 'light') {
        ctx.strokeStyle = 'rgba(82, 229, 183, 0.65)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        let a = pt(84, -18);
        let b = pt(-64, -24);
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        a = pt(84, 18);
        b = pt(-64, 24);
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      // Twin Prow Chevrons
      ctx.fillStyle = '#4cc9f0';
      tracePoly([[112, -24], [84, -36], [90, -24], [96, -15]]);
      ctx.fill();
      tracePoly([[112, 24], [84, 36], [90, 24], [96, 15]]);
      ctx.fill();

      // Quad Stern Engine Nozzles
      ctx.fillStyle = '#ff8a4c';
      const engYs = [-32, -12, 12, 32];
      for (let e = 0; e < engYs.length; e++) {
        const ep = pt(-104, engYs[e]);
        ctx.fillRect(ep.x - 4, ep.y - 2, 8, 4);
      }
    } else {
      // 3x Corvette Hull Silhouette
      const hullPts = [
        [68, 0], [54, 15], [54, 24], [28, 30], [14, 51], [-14, 48],
        [-24, 34], [-46, 31], [-54, 21], [-56, 8], [-56, -8], [-54, -21],
        [-46, -31], [-24, -34], [-14, -48], [14, -51], [28, -30], [54, -24], [54, -15]
      ];
      ctx.fillStyle = 'rgba(24, 37, 56, 0.94)';
      ctx.strokeStyle = hullStrokeCol;
      ctx.lineWidth = Math.max(1.3, 2.1 + armorStrokeBoost);
      tracePoly(hullPts);
      ctx.fill();
      ctx.stroke();

      const deckPts = [
        [55, 0], [35, 13], [-34, 16], [-47, 9], [-47, -9], [-34, -16], [35, -13]
      ];
      ctx.fillStyle = 'rgba(34, 52, 78, 0.88)';
      ctx.strokeStyle = 'rgba(138, 174, 214, 0.38)';
      ctx.lineWidth = 1.2;
      tracePoly(deckPts);
      ctx.fill();
      ctx.stroke();

      if (showSubsystemVisuals && armorId === 'heavy') {
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 3.0;
        ctx.beginPath();
        let a = pt(54, -24);
        let b = pt(14, -51);
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        a = pt(54, 24);
        b = pt(14, 51);
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      } else if (showSubsystemVisuals && armorId === 'light') {
        ctx.strokeStyle = 'rgba(82, 229, 183, 0.68)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        let a = pt(42, -10);
        let b = pt(-34, -13);
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        a = pt(42, 10);
        b = pt(-34, 13);
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      ctx.fillStyle = '#4cc9f0';
      tracePoly([[65, 0], [46, 8], [51, 0], [46, -8]]);
      ctx.fill();
    }
  }

  function _drawBlueprintHull(bp) {
    const { ctx, hi, xform, shipDef, subsystems, ovaSpr, showSubsystemVisuals, isFighter, isBomber } = bp;
    // 5. Upward-Pointing 1984 OVA HD Ship Sprite (with Vector Blueprint Fallback) + Armor Preview
    const armorId = subsystems.armor || 'standard';
    const armorStrokeBoost = showSubsystemVisuals
      ? armorId === 'heavy'
        ? 1.5
        : armorId === 'light'
          ? -0.6
          : 0
      : 0;
    const hullStrokeCol =
      showSubsystemVisuals && armorId === 'heavy'
        ? '#e4eefc'
        : showSubsystemVisuals && armorId === 'light'
          ? '#7ed8f8'
          : '#9bb6d6';

    ctx.save();
    if (ovaSpr) {
      const drawPx = ovaSpr.drawSize * xform.scale;
      const dpr = hi.dpr;
      const mipImg =
        (HB.Sprites && HB.Sprites.getMipImage && HB.Sprites.getMipImage(ovaSpr.key, drawPx * dpr)) ||
        ovaSpr.img;
      ctx.save();
      ctx.translate(xform.cx, xform.cy);
      ctx.rotate(-Math.PI * 0.5); // Rotate nose (+X in sprite) cleanly UP (-Y on blueprint canvas)
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(mipImg, -drawPx * 0.5, -drawPx * 0.5, drawPx, drawPx);
      ctx.restore();

      // Clean Subsystem Armor Overlay Ring / Brackets on top of OVA sprite
      if (showSubsystemVisuals && armorId === 'heavy') {
        const rArm = (shipDef.radius || 28) * xform.scale * 1.12;
        ctx.strokeStyle = 'rgba(255, 209, 102, 0.85)';
        ctx.lineWidth = 3.0;
        ctx.beginPath();
        ctx.arc(xform.cx, xform.cy, rArm, -Math.PI * 0.85, -Math.PI * 0.15);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(xform.cx, xform.cy, rArm, Math.PI * 0.15, Math.PI * 0.85);
        ctx.stroke();
      } else if (showSubsystemVisuals && armorId === 'light') {
        const rArm = (shipDef.radius || 28) * xform.scale * 1.06;
        ctx.strokeStyle = 'rgba(82, 229, 183, 0.72)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.arc(xform.cx, xform.cy, rArm, 0, HB.Math.TWO_PI);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    } else if (isFighter || isBomber) {
      _drawBlueprintLightVectorHull(bp, armorId, armorStrokeBoost, hullStrokeCol);
    } else {
      _drawBlueprintWarshipVectorHull(bp, armorId, armorStrokeBoost, hullStrokeCol);
    }
    ctx.restore();
  }

  function _drawBlueprintMountSocketGlyph(bp, m, st) {
    const { ctx, isFighter, isFrigate, isCruiser } = bp;
    const { pos, wDef, grpCol, compact, isSelected, isHovered, isLinkedSibling, isPair, isPreviewTarget, isLarge, isMed } = st;
        ctx.save();
        ctx.translate(pos.x, pos.y);

        // Live weapon-specific preview geometry (Spinal bow beam / Missile Storm 360° VLS starburst / PPD waves / Plasma orb)
        if (!compact && isSelected && wDef) {
          if (wDef.isSpinalSiege) {
            ctx.save();
            ctx.strokeStyle = 'rgba(255, 209, 102, 0.78)';
            ctx.lineWidth = 4.5;
            ctx.setLineDash([8, 6]);
            ctx.beginPath();
            ctx.moveTo(0, -14);
            ctx.lineTo(0, -132);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(0, -14);
            ctx.lineTo(0, -132);
            ctx.stroke();
            ctx.restore();
          } else if (wDef.isMissileStorm) {
            ctx.save();
            ctx.strokeStyle = 'rgba(251, 146, 60, 0.72)';
            ctx.lineWidth = 1.6;
            for (let mk = 0; mk < 8; mk++) {
              const a = (mk / 8) * HB.Math.TWO_PI;
              ctx.beginPath();
              ctx.moveTo(Math.cos(a) * 14, Math.sin(a) * 14);
              ctx.quadraticCurveTo(
                Math.cos(a + 0.35) * 34,
                Math.sin(a + 0.35) * 34,
                Math.cos(a) * 48,
                Math.sin(a) * 48
              );
              ctx.stroke();
            }
            ctx.restore();
          } else if (wDef.isPpd) {
            ctx.save();
            ctx.strokeStyle = 'rgba(192, 132, 252, 0.78)';
            ctx.lineWidth = 2.0;
            for (let pk = 0; pk < 3; pk++) {
              ctx.beginPath();
              ctx.arc(0, -24 - pk * 18, 14 + pk * 6, -Math.PI * 0.82, -Math.PI * 0.18);
              ctx.stroke();
            }
            ctx.restore();
          } else if (wDef.isHellbore) {
            ctx.save();
            ctx.strokeStyle = 'rgba(255, 82, 102, 0.75)';
            ctx.lineWidth = 2.0;
            ctx.setLineDash([5, 4]);
            ctx.beginPath();
            ctx.arc(0, 0, 26, 0, HB.Math.TWO_PI);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();
          } else if (wDef.isPlasmaTorpedo) {
            HB.Draw.glow(
              ctx,
              0,
              -28,
              2,
              18,
              [
                [0, 'rgba(255, 255, 250, 0.92)'],
                [0.5, 'rgba(52, 245, 197, 0.65)'],
                [1, 'rgba(16, 185, 129, 0)']
              ],
              { additive: false }
            );
          }
        }

        // Selection / hover / live-preview halo
        if (isSelected || isHovered || isPair) {
          ctx.strokeStyle = isPreviewTarget ? wDef.color : isSelected ? '#ffffff' : grpCol;
          ctx.globalAlpha = isPreviewTarget ? 0.98 : isSelected ? 0.94 : isHovered ? 0.82 : isLinkedSibling ? 0.78 : 0.48;
          ctx.lineWidth = isPreviewTarget ? 2.8 : isSelected ? 2.3 : isLinkedSibling ? 2.0 : 1.6;
          ctx.beginPath();
          ctx.arc(0, 0, isLarge ? 19 : isMed ? 17 : isFighter ? 12 : 13, 0, HB.Math.TWO_PI);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        if (m.kind === 'hardpoint') {
          const dirAngle = (m.arcCenter || 0) - Math.PI * 0.5;
          ctx.save();
          ctx.rotate(dirAngle + Math.PI * 0.5);

          // Forward sightline on Fighter or selected/hovered Corvette hardpoint
          if ((isFighter && !compact) || isSelected || isHovered || isPair) {
            ctx.strokeStyle = grpCol;
            ctx.globalAlpha = isSelected ? 0.82 : isFighter ? 0.55 : 0.42;
            ctx.setLineDash([4, 4]);
            ctx.lineWidth = isSelected ? 1.8 : 1.4;
            ctx.beginPath();
            ctx.moveTo(0, isFighter ? -10 : -13);
            ctx.lineTo(0, isFighter ? -58 : -50);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.globalAlpha = 1;
          }

          const s = compact ? (isFighter ? 0.60 : 0.72) : isFighter ? 0.76 : 1.0;
          ctx.fillStyle = '#0c1626';
          ctx.strokeStyle = grpCol;
          ctx.lineWidth = compact ? 1.7 : isFighter ? 2.0 : 2.5;
          ctx.beginPath();
          ctx.moveTo(0, -12.5 * s);
          ctx.lineTo(10.5 * s, 8.5 * s);
          ctx.lineTo(-10.5 * s, 8.5 * s);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = wDef.color;
          ctx.beginPath();
          ctx.moveTo(0, -6 * s);
          ctx.lineTo(5 * s, 4.5 * s);
          ctx.lineTo(-5 * s, 4.5 * s);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        } else if (m.mountStyle === 'prow_heavy') {
          // Centerline spinal prow heavy railgun icon (angular breech + long parallel forward rails)
          const barrelAng = (m.arcCenter || 0) - Math.PI * 0.5;
          const s = compact ? 0.72 : 1.0;
          ctx.save();
          ctx.rotate(barrelAng);
          ctx.fillStyle = '#0c1524';
          ctx.strokeStyle = grpCol;
          ctx.lineWidth = compact ? 1.9 : 2.5;
          ctx.beginPath();
          ctx.moveTo(9 * s, -5.5 * s);
          ctx.lineTo(-9 * s, -8.2 * s);
          ctx.lineTo(-12 * s, -4.5 * s);
          ctx.lineTo(-12 * s, 4.5 * s);
          ctx.lineTo(-9 * s, 8.2 * s);
          ctx.lineTo(9 * s, 5.5 * s);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#e2edf8';
          ctx.fillRect(3 * s, -4.5 * s, 17 * s, 2.5 * s);
          ctx.fillRect(3 * s, 2.0 * s, 17 * s, 2.5 * s);
          ctx.fillStyle = wDef.color;
          ctx.fillRect(-3.5 * s, -2.0 * s, 10 * s, 4.0 * s);
          ctx.restore();
        } else if (m.mountStyle === 'tactical_bay') {
          // Hexagonal dorsal tactical bay icon (visually distinct from gun turrets)
          const s = compact ? 0.72 : isLarge ? 1.12 : 1.0;
          ctx.fillStyle = '#0c1524';
          ctx.strokeStyle = grpCol;
          ctx.lineWidth = compact ? 1.9 : 2.5;
          ctx.beginPath();
          for (let hi = 0; hi < 6; hi++) {
            const ha = (hi * Math.PI) / 3 - Math.PI * 0.5;
            const hx = Math.cos(ha) * 11.4 * s;
            const hy = Math.sin(ha) * 11.4 * s;
            if (hi === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = wDef.color;
          ctx.beginPath();
          ctx.arc(0, 0, 4.4 * s, 0, HB.Math.TWO_PI);
          ctx.fill();
        } else if (isLarge) {
          // Capital Large armored broadside barbette (heavier ring + twin capital barrels)
          const barrelAng = (m.arcCenter || 0) - Math.PI * 0.5;
          const s = compact ? 0.74 : 1.0;
          ctx.fillStyle = '#0c1524';
          ctx.strokeStyle = grpCol;
          ctx.lineWidth = compact ? 2.2 : 2.9;
          ctx.beginPath();
          ctx.arc(0, 0, 13.8 * s, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.stroke();

          if (!compact) {
            ctx.strokeStyle = 'rgba(253, 224, 71, 0.36)';
            ctx.lineWidth = 1.25;
            ctx.beginPath();
            ctx.arc(0, 0, 9.8, 0, HB.Math.TWO_PI);
            ctx.stroke();
          }

          ctx.save();
          ctx.rotate(barrelAng);
          ctx.fillStyle = '#eaf2fb';
          ctx.fillRect(2 * s, -5.2 * s, 16 * s, 3.2 * s);
          ctx.fillRect(2 * s, 2.0 * s, 16 * s, 3.2 * s);
          ctx.restore();

          ctx.fillStyle = wDef.color;
          ctx.beginPath();
          ctx.arc(0, 0, 5.4 * s, 0, HB.Math.TWO_PI);
          ctx.fill();
        } else if (isMed) {
          const barrelAng = (m.arcCenter || 0) - Math.PI * 0.5;
          const s = compact ? 0.72 : 1.0;
          ctx.fillStyle = '#0c1524';
          ctx.strokeStyle = grpCol;
          ctx.lineWidth = compact ? 2.0 : 2.6;
          ctx.beginPath();
          ctx.arc(0, 0, 11.8 * s, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.stroke();

          if (!compact) {
            ctx.strokeStyle = 'rgba(200, 222, 245, 0.35)';
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.arc(0, 0, 8.2, 0, HB.Math.TWO_PI);
            ctx.stroke();
          }

          ctx.save();
          ctx.rotate(barrelAng);
          ctx.fillStyle = '#dce8f5';
          ctx.fillRect(2 * s, -4.2 * s, 13 * s, 2.6 * s);
          ctx.fillRect(2 * s, 1.6 * s, 13 * s, 2.6 * s);
          ctx.restore();

          ctx.fillStyle = wDef.color;
          ctx.beginPath();
          ctx.arc(0, 0, 4.8 * s, 0, HB.Math.TWO_PI);
          ctx.fill();
        } else {
          const isCruiserSec = isCruiser && m.linkedBank;
          const sockR = compact
            ? isCruiserSec
              ? 3.8
              : isFrigate
                ? 5.6
                : 6.8
            : isCruiserSec
              ? 5.6
              : isFrigate
                ? 8.2
                : m.mountStyle === 'steady_turret'
                  ? 10.2
                  : 8.4;
          ctx.fillStyle = '#0e1828';
          ctx.strokeStyle = grpCol;
          ctx.lineWidth = compact || isCruiserSec ? 1.5 : 2.2;
          ctx.beginPath();
          ctx.arc(0, 0, sockR, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.stroke();

          const barrelAng = (m.arcCenter || 0) - Math.PI * 0.5;
          if (m.mountStyle === 'steady_turret') {
            const bW = isCruiserSec ? 1.3 : 2.0;
            const bOff = isCruiserSec ? 1.9 : 3.2;
            ctx.save();
            ctx.rotate(barrelAng);
            ctx.fillStyle = '#dce8f5';
            ctx.fillRect(1.5, -bOff, sockR + (isCruiserSec ? 1.8 : 3), bW);
            ctx.fillRect(1.5, bOff - bW, sockR + (isCruiserSec ? 1.8 : 3), bW);
            ctx.restore();
          } else {
            ctx.strokeStyle = '#dce8f5';
            ctx.lineWidth = compact ? 1.8 : 2.3;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(barrelAng) * (sockR + 3), Math.sin(barrelAng) * (sockR + 3));
            ctx.stroke();
          }

          ctx.fillStyle = wDef.color;
          ctx.beginPath();
          ctx.arc(0, 0, compact ? 2.4 : isCruiserSec ? 2.5 : isFrigate ? 3.8 : 4.2, 0, HB.Math.TWO_PI);
          ctx.fill();
        }
        ctx.restore();
  }

  function _drawBlueprintMountLabelPill(bp, m, st) {
    const { ctx, w, h, xform, mounts, showMountLabels, isFighter, isBomber, isFrigate, isDestroyer, isCruiser } = bp;
    const { pos, cfg, wDef, grpCol, isSelected, isPreviewTarget, isMed } = st;
        // Crisp leader-line station + role callout pills in Weapons mode
        // On Cruisers with 8 spread-out linked MMB turrets, collapse all 8 into one clean 'MMB BANK (8x)' pill on steady_port
        const skipDuplicateCruiserSecLabel = isCruiser && m.linkedBank && m.id !== 'steady_port';
        if (showMountLabels && !skipDuplicateCruiserSecLabel) {
          const grpLabel = GROUP_LABELS[cfg.group] || 'LMB';
          const isCenterline = Math.abs(m.y) < 4 || (isFrigate && (m.id === 'dorsal_fore' || m.id === 'sec_aft'));

          ctx.save();
          if (isCenterline) {
            const isCorvette = !isFighter && !isBomber && !isFrigate && !isDestroyer && !isCruiser;
            const isProw = m.id === 'bow_port' || m.id === 'dorsal_fore' || m.id === 'nose_gun' || m.id === 'strike_bay';
            const isStern = m.id === 'pd_stern' || m.id === 'tail_gunner' || m.id === 'sec_aft';
            const rawPillY = isStern
              ? isBomber
                ? pos.y + 44
                : pos.y + 26
              : isProw
                ? isCorvette
                  ? pos.y - 36
                  : pos.y - 30
                : isCruiser && m.id === 'dorsal_mid'
                  ? Math.max(34, pos.y - 118)
                  : isFrigate && m.id === 'dorsal_mid'
                    ? pos.y - 29
                    : isDestroyer && m.id === 'dorsal_mid'
                      ? pos.y + 48
                      : isCorvette && m.id === 'bow_stbd'
                        ? pos.y + 42
                        : pos.y + 30;
            const pillY = Math.max(38, Math.min(h - 14, rawPillY));
            const locTag =
              m.mountStyle === 'prow_heavy'
                ? 'PROW'
                : m.mountStyle === 'bomber_strike_bay'
                  ? 'BAY'
                  : m.mountStyle === 'tactical_bay'
                    ? 'DORSAL'
                    : m.linkedBank
                      ? m.id === 'dorsal_fore'
                        ? 'FORE'
                        : m.id === 'tail_gunner'
                          ? 'TAIL'
                          : m.id === 'sec_aft'
                            ? 'AFT'
                            : 'BANK'
                      : '';
            const txt = locTag ? `${locTag} ${grpLabel} · ${wDef.shortName}` : `${grpLabel} · ${wDef.shortName}`;
            ctx.font = HB.Draw.monoFont(800, 9.5);
            const tw = ctx.measureText(txt).width + 14;

            // Leader stem from socket to pill
            ctx.strokeStyle = isSelected ? '#ffffff' : grpCol;
            ctx.globalAlpha = isSelected ? 0.92 : 0.58;
            ctx.lineWidth = isSelected ? 1.5 : 1.0;
            ctx.beginPath();
            ctx.moveTo(pos.x, pos.y + (pillY < pos.y ? -11 : 11));
            ctx.lineTo(pos.x, pillY + (pillY < pos.y ? 8 : -8));
            ctx.stroke();
            ctx.globalAlpha = 1;

            ctx.fillStyle = 'rgba(7, 13, 24, 0.94)';
            ctx.strokeStyle = isSelected ? '#ffffff' : grpCol;
            ctx.lineWidth = isSelected ? 1.5 : 1.0;
            ctx.fillRect(pos.x - tw * 0.5, pillY - 8.5, tw, 17);
            ctx.strokeRect(pos.x - tw * 0.5, pillY - 8.5, tw, 17);

            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = isSelected ? '#ffffff' : grpCol;
            ctx.fillText(txt, pos.x, pillY + 0.5);
          } else {
            const isCorvette = !isFighter && !isBomber && !isFrigate && !isDestroyer && !isCruiser;
            const isPort = m.y < 0;
            const isSteadyWing = m.mountStyle === 'steady_turret' || cfg.group === 'steady' || cfg.group === 'secondary_bank';
            const isForeBroad = (isCruiser || isFrigate) && (m.id === 'broad_port_fore' || m.id === 'broad_stbd_fore');
            const isAftBroad = (isCruiser || isFrigate) && (m.id === 'broad_port' || m.id === 'broad_stbd');
            const offset = isFighter
              ? 24
              : isBomber
                ? 32
                : isCruiser && isSteadyWing
                  ? 52
                  : isCruiser && isForeBroad
                    ? 46
                    : isFrigate && isForeBroad
                      ? 26
                      : (isDestroyer || isCorvette) && isSteadyWing
                        ? 32
                        : isMed
                          ? 24
                          : isSteadyWing
                            ? 28
                            : isDestroyer
                              ? 22
                              : isFrigate
                                ? 18
                                : 24;
            const tagX = isPort ? pos.x - offset : pos.x + offset;
            let tagYOff = m.id === 'stern_port' || m.id === 'stern_stbd' ? 8 : 0;
            if (isCorvette && isSteadyWing) {
              tagYOff = 14;
            } else if (isCorvette && (m.id === 'bow_port' || m.id === 'bow_stbd')) {
              tagYOff = -16;
            } else if (isCorvette && (m.id === 'pod_port' || m.id === 'pod_stbd')) {
              tagYOff = -2;
            } else if (isBomber && m.id === 'nose_gun') {
              tagYOff = 2;
            } else if (isCruiser && isSteadyWing) {
              tagYOff = -24;
            } else if (isForeBroad) {
              tagYOff = -10;
            } else if (isAftBroad) {
              tagYOff = 14;
            } else if (isDestroyer) {
              if (m.id === 'prow_port' || m.id === 'prow_stbd') tagYOff = -24;
              else if (m.id === 'pd_bow_port' || m.id === 'pd_bow_stbd') tagYOff = 2;
              else if (m.id === 'steady_port' || m.id === 'steady_stbd') tagYOff = -2;
              else if (m.id === 'pd_aft_port' || m.id === 'pd_aft_stbd') tagYOff = 12;
            }
            const tagY = pos.y + tagYOff;

            const linkedBankCount = isCruiser && m.linkedBank ? mounts.filter((lm) => lm.linkedBank).length : 0;
            const line1 =
              isCruiser && m.linkedBank
                ? `${grpLabel} BANK (${linkedBankCount}x)`
                : isForeBroad
                  ? `FORE ${grpLabel}`
                  : isAftBroad
                    ? `AFT ${grpLabel}`
                    : isSteadyWing
                      ? `${isPort ? 'PORT' : 'STBD'} ${grpLabel}`
                      : isCorvette && (m.id === 'bow_port' || m.id === 'bow_stbd')
                        ? `PROW ${grpLabel}`
                        : isCorvette && (m.id === 'pod_port' || m.id === 'pod_stbd')
                          ? `POD ${grpLabel}`
                          : isBomber && m.id === 'nose_gun'
                            ? `NOSE ${grpLabel}`
                            : m.id === 'stern_port' || m.id === 'stern_stbd'
                              ? `AFT ${grpLabel}`
                              : grpLabel;
            const line2 = wDef.shortName;

            // Crisp leader line connecting mount socket to callout pill
            ctx.strokeStyle = isSelected ? '#ffffff' : grpCol;
            ctx.globalAlpha = isSelected ? 0.92 : isSteadyWing ? 0.72 : 0.45;
            ctx.lineWidth = isSelected ? 1.5 : 1.0;
            ctx.beginPath();
            ctx.moveTo(pos.x + (isPort ? -10 : 10), pos.y);
            ctx.lineTo(tagX + (isPort ? 3 : -3), tagY);
            ctx.stroke();
            ctx.globalAlpha = 1;

            ctx.font = HB.Draw.monoFont(800, 9);
            const w1 = ctx.measureText(line1).width;
            ctx.font = HB.Draw.monoFont(700, 9.5);
            const w2 = ctx.measureText(line2).width;
            const pillW = Math.max(w1, w2) + 12;
            const pillH = 24;
            const boxX = isPort ? tagX - pillW : tagX;
            const boxY = tagY - pillH * 0.5;

            ctx.fillStyle = 'rgba(7, 13, 24, 0.90)';
            ctx.strokeStyle = isSelected ? '#ffffff' : grpCol;
            ctx.lineWidth = isSelected ? 1.5 : isSteadyWing ? 1.15 : 0.85;
            ctx.fillRect(boxX, boxY, pillW, pillH);
            ctx.strokeRect(boxX, boxY, pillW, pillH);

            ctx.textAlign = isPort ? 'right' : 'left';
            ctx.textBaseline = 'middle';
            const tx = isPort ? tagX - 6 : tagX + 6;
            ctx.font = HB.Draw.monoFont(800, 9);
            ctx.fillStyle = grpCol;
            ctx.fillText(line1, tx, tagY - 5);
            ctx.font = HB.Draw.monoFont(700, 9.5);
            ctx.fillStyle = isSelected ? '#ffffff' : '#dbeafe';
            ctx.fillText(line2, tx, tagY + 5.5);
          }
          ctx.restore();
        }
  }

  function _drawBlueprintMounts(bp) {
    const { ctx, opts, mode, pt, shipDef, mounts, mountsMap, pairHighlightId, activeMountSet, activePreviewWeaponId, showMountSockets, isFighter } = bp;
    // 7. Weapon Mount Sockets & Crisp Labels
    if (showMountSockets) {
      const compact = mode === 'mission';
      const fighterWeapons = opts.fighterWeapons || {
        primary: 'autocannon',
        secondary: 'assault_rockets'
      };

      const activeMountObj = !compact
        ? mounts.find((m) => m.id === (opts.hoveredMountId || opts.selectedMountId))
        : null;
      const highlightLinkedBank = Boolean(activeMountObj && activeMountObj.linkedBank);
      if (!compact && shipDef && shipDef.usesSecondaryCapacitor) {
        const linkedMounts = mounts.filter((m) => m.linkedBank);
        if (linkedMounts.length >= 2) {
          ctx.save();
          ctx.strokeStyle = highlightLinkedBank ? 'rgba(125, 211, 252, 0.72)' : 'rgba(56, 189, 248, 0.24)';
          ctx.lineWidth = highlightLinkedBank ? 1.8 : 1.1;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          for (let li = 0; li < linkedMounts.length; li++) {
            const lp = pt(linkedMounts[li].x, linkedMounts[li].y);
            if (li === 0) ctx.moveTo(lp.x, lp.y);
            else ctx.lineTo(lp.x, lp.y);
          }
          if (linkedMounts.length >= 3) ctx.closePath();
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }
      }

      for (let i = 0; i < mounts.length; i++) {
        const m = mounts[i];
        const pos = pt(m.x, m.y);
        let cfg;
        if (isFighter) {
          const isPort = m.id === 'wing_port' || m.y < 0;
          cfg = {
            weaponId: isPort ? fighterWeapons.primary : fighterWeapons.secondary,
            group: isPort ? 'primary' : 'secondary'
          };
        } else {
          cfg = mountsMap[m.id] || { weaponId: m.defaultWeapon, group: m.defaultGroup };
        }
        const isPreviewTarget =
          Boolean(activePreviewWeaponId) && activeMountSet.has(m.id);
        const effWeaponId = isPreviewTarget ? activePreviewWeaponId : cfg.weaponId;
        const wDef = HB.Data.getWeapon(effWeaponId);
        const grpCol =
          isFighter && cfg.group === 'primary'
            ? '#4cc9f0'
            : GROUP_COLORS[cfg.group] || GROUP_COLORS.primary;
        const isSelected = !compact && (m.id === opts.selectedMountId || activeMountSet.has(m.id));
        const isHovered = !compact && m.id === opts.hoveredMountId;
        const isLinkedSibling = !compact && highlightLinkedBank && Boolean(m.linkedBank) && !isSelected;
        const isPair = !compact && (m.id === pairHighlightId || isLinkedSibling);
        const isLarge = m.size === 'large';
        const isMed = m.size === 'medium';

        const st = { pos, cfg, wDef, grpCol, compact, isSelected, isHovered, isLinkedSibling, isPair, isPreviewTarget, isLarge, isMed };
        _drawBlueprintMountSocketGlyph(bp, m, st);
        _drawBlueprintMountLabelPill(bp, m, st);
      }
    }
  }

  function _drawBlueprintTitleAndBanner(bp) {
    const { ctx, opts, mode, id, h, xform, shipDef, mounts, activeMountSet, activePreviewWeaponId, isFighter, isBomber, isFrigate, isDestroyer, isCruiser } = bp;
    // 8. Subtle Top Blueprint Title Watermark (Weapons mode)
    if (opts.showTitle !== false && mode === 'weapons') {
      ctx.save();
      ctx.font = HB.Draw.monoFont(700, 10);
      ctx.fillStyle = 'rgba(148, 175, 206, 0.62)';
      ctx.textAlign = 'center';
      const facObj = HB.Factions && HB.Factions.get ? HB.Factions.get(opts.factionId || 'treaty') : null;
      const hullTitle = (
        shipDef.factionHullName ||
        (facObj && facObj.shipNames && facObj.shipNames[id]) ||
        (isFighter
          ? 'Kestrel'
          : isBomber
            ? 'Harrier'
            : isCruiser
              ? 'Sovereign'
              : isDestroyer
                ? 'Valkyrie'
                : isFrigate
                  ? 'Aegis'
                  : 'Vanguard')
      ).toUpperCase();
      const mCnt = mounts.length;
      const titleText = isFighter
        ? `▲ ${hullTitle} · LIGHT FIGHTER (${mCnt} HARDPOINTS)`
        : isBomber
          ? `▲ ${hullTitle} · STRIKE BOMBER (${mCnt} HARDPOINTS)`
          : isCruiser
            ? `▲ ${hullTitle} · CAPITAL CRUISER (${mCnt} TURRETS)`
            : isDestroyer
              ? `▲ ${hullTitle} · STEALTH DESTROYER (${mCnt} TURRETS)`
              : isFrigate
                ? `▲ ${hullTitle} · HEAVY FRIGATE (${mCnt} TURRETS)`
                : `▲ ${hullTitle} · MEDIUM CORVETTE (${mCnt} TURRETS)`;
      ctx.fillText(titleText, xform.cx, 15);
      ctx.restore();
    }

    // 9. Live Hover Preview Banner at bottom of blueprint when browsing weapons in the picker
    if (activePreviewWeaponId) {
      const pw = HB.Data.getWeapon(activePreviewWeaponId);
      if (pw) {
        const cnt = activeMountSet.size || 1;
        const label = `PREVIEWING · ${cnt > 1 ? `${cnt}× ` : ''}${pw.name.toUpperCase()}`;
        ctx.save();
        ctx.font = HB.Draw.monoFont(800, 10);
        const tw = ctx.measureText(label).width;
        const bw = tw + 20;
        const bh = 20;
        const bx = xform.cx - bw * 0.5;
        const by = h - bh - 6;
        ctx.fillStyle = 'rgba(7, 14, 24, 0.90)';
        ctx.strokeStyle = pw.color || '#4cc9f0';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(bx, by, bw, bh, 4) : ctx.rect(bx, by, bw, bh);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = pw.color || '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, xform.cx, by + bh * 0.5 + 0.5);
        ctx.restore();
      }
    }
  }

  /**
   * Shared Blueprint / Schematic Renderer for ALL Ship Classes
   * (`fighter_mk1`, `bomber_mk1`, `corvette_mk1`, `frigate_mk1`, `destroyer_mk1`, `cruiser_mk1`) across all Command Deck tabs:
   */
  function drawShipBlueprintCanvas(canvas, hullId, options) {
    if (!canvas) return;
    const hi = ensureHiDPICanvas(canvas, 400, 320);
    const ctx = hi.ctx;
    if (!ctx) return;

    const opts = options || {};
    const mode = opts.mode || 'weapons';
    const id =
      hullId === 'fighter_mk1' ||
      hullId === 'frigate_mk1' ||
      hullId === 'destroyer_mk1' ||
      hullId === 'cruiser_mk1' ||
      hullId === 'bomber_mk1'
        ? hullId
        : 'corvette_mk1';
    const isFighter = id === 'fighter_mk1';
    const isCruiser = id === 'cruiser_mk1';
    const isDestroyer = id === 'destroyer_mk1';
    const isFrigate = id === 'frigate_mk1';
    const isBomber = id === 'bomber_mk1';
    const facId = opts.factionId || 'treaty';
    const subsystems = HB.Data.normalizeSubsystems
      ? HB.Data.normalizeSubsystems(opts.subsystems, facId)
      : { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'standard' };
    const shipDef = HB.Data.buildEffectiveShipDef
      ? HB.Data.buildEffectiveShipDef(id, subsystems, facId)
      : HB.Data.getShipDef(id);
    const mounts = shipDef.mounts || [];
    const xform = computeBlueprintTransform(canvas, id, mode);
    const w = hi.w;
    const h = hi.h;

    const showSubsystemVisuals = Boolean(opts.showSubsystemVisuals || mode === 'subsystems');
    const showShieldArc = opts.showShieldArc !== undefined ? opts.showShieldArc : true;
    const showMountLabels =
      opts.showMountLabels !== undefined ? opts.showMountLabels : mode === 'weapons';
    const showMountSockets =
      opts.showMountSockets !== undefined ? opts.showMountSockets : mode !== 'subsystems';

    const pt = (lx, ly) => localToCanvasPt(xform, lx, ly);
    const tracePoly = (pts) => {
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const p = pt(pts[i][0], pts[i][1]);
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.closePath();
    };

    ctx.clearRect(0, 0, w, h);

    const sprVariant = (options && options.factionId) || 'ally';
    const ovaSpr = HB.Sprites && HB.Sprites.getPreviewSprite
      ? HB.Sprites.getPreviewSprite(id, sprVariant)
      : null;
    const mountsMap = opts.mountsMap || {};
    const selMount = mounts.find((m) => m.id === opts.selectedMountId) || mounts[0];
    const pairHighlightId =
      opts.mirrorPairs && selMount && selMount.pairId ? selMount.pairId : null;
    const activeMountSet = new Set(
      Array.isArray(opts.activeMountIds) && opts.activeMountIds.length > 0
        ? opts.activeMountIds
        : selMount
          ? [selMount.id]
          : []
    );
    // Only show hover preview highlights & banner when the hovered weapon differs from at least one active mount
    let activePreviewWeaponId = null;
    if (!opts.compact && mode === 'weapons' && opts.previewWeaponId && !opts.hoveredMountId) {
      for (let i = 0; i < mounts.length; i++) {
        const m = mounts[i];
        if (!activeMountSet.has(m.id)) continue;
        const cfg = mountsMap[m.id] || { weaponId: m.defaultWeapon, group: m.defaultGroup };
        if (cfg.weaponId !== opts.previewWeaponId) {
          activePreviewWeaponId = opts.previewWeaponId;
          break;
        }
      }
    }

    const bp = {
      hi, ctx, opts, mode, id, facId, subsystems, shipDef, mounts, mountsMap,
      xform, w, h, pt, tracePoly, ovaSpr,
      isFighter, isBomber, isFrigate, isDestroyer, isCruiser,
      showSubsystemVisuals, showShieldArc, showMountLabels, showMountSockets,
      pairHighlightId, activeMountSet, activePreviewWeaponId
    };

    _drawBlueprintGrid(bp);
    _drawBlueprintShieldPreview(bp);
    _drawBlueprintEnginePlumes(bp);
    _drawBlueprintFiringArcs(bp);
    _drawBlueprintHull(bp);
    _drawBlueprintMounts(bp);
    _drawBlueprintTitleAndBanner(bp);
  }

  HB.HudBlueprint = {
    ensureHiDPICanvas,
    computeBlueprintTransform,
    localToCanvasPt,
    drawShipBlueprintCanvas
  };
  HB.drawShipBlueprintCanvas = drawShipBlueprintCanvas;
})(window);
