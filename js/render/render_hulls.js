(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  if (!HB.Renderer) return;
  const INK = HB.Palette.INK;
  const RGB = HB.Palette.RGB;
  const rgba = HB.Color.rgba;


  function _drawPdOrTailTurretBody(renderer, ctx, t) {
    const { mStyle, pal, heat, recEase, isFlashing, flags: { isShrapnelWep } } = t;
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
  }

  function _drawHardpointTurretBody(renderer, ctx, t) {
    const { sl, pal, grpColor, heat, recEase, chargePct, isFlashing, flags: { isChargeGun, isMissilePod } } = t;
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
  }

  function _drawFixedPodTurretBody(renderer, ctx, t) {
    const { sl, pal, grpColor, recEase, isFlashing } = t;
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
  }

  function _drawMediumTurretBody(renderer, ctx, t) {
    const { sl, ship, pal, grpColor, heat, recEase, chargePct, isFlashing, isBaseStyle, flags: { isChargeGun, isMissilePod } } = t;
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
        renderer._drawOVAOpticalGlint(ctx, tipX, 0, sLen, sW, cCol, '#ffffff', chargePct * 0.7);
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
  }

  function _drawSmallTurretBody(renderer, ctx, t) {
    const { sl, ship, pal, grpColor, heat, recEase, chargePct, isFlashing, isBaseStyle, flags: { isChargeGun } } = t;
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

  const TURRET_KIND_DRAWERS = {
    broadside_heavy: (renderer, ctx, t) => {
      const { pal, heat, recEase, chargePct, isFlashing, flags: { isLanceWep, isMissilePod, isMortarWep, isPlasmaBoltWep }, isReady } = t;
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
      } else if (isPlasmaBoltWep) {
        // Coiled Heavy Broadside Plasma Cannon (chunky containment barrel + glowing emerald accelerator rings)
        const pLen = 25.5;
        ctx.fillStyle = barrelCol;
        ctx.strokeStyle = isFlashing ? '#ffffff' : pal.ink;
        ctx.lineWidth = 1.55;
        ctx.fillRect(5 - bKick * 0.78, -5.2, pLen, 10.4);
        ctx.strokeRect(5 - bKick * 0.78, -5.2, pLen, 10.4);
        if (!isFlashing) {
          ctx.fillStyle = '#0c1622';
          ctx.fillRect(8 - bKick * 0.78, -2.5, pLen - 4, 5.0);
          ctx.fillStyle = isReady ? '#4ade80' : '#15803d';
          ctx.fillRect(9 - bKick * 0.78, -1.6, pLen - 5.5, 3.2);
          const ringXs = [10, 17, 24];
          for (let ri = 0; ri < ringXs.length; ri++) {
            const rx = ringXs[ri] - bKick * 0.78;
            ctx.fillStyle = pal.sleeve;
            ctx.fillRect(rx, -6.8, 3.0, 13.6);
            ctx.strokeRect(rx, -6.8, 3.0, 13.6);
            ctx.fillStyle = isReady ? '#86efac' : '#22c55e';
            ctx.fillRect(rx + 0.7, -5.8, 1.5, 11.6);
          }
          ctx.fillStyle = '#dcfce7';
          ctx.fillRect(5 + pLen - 2.6 - bKick * 0.78, -3.4, 2.4, 6.8);
        }
      } else {
        // Heavy Twin Broadside Railgun Accelerator Rails + Magnetic Ribs + Silver-Blue Channel
        const railLen = 29.5;
        ctx.fillStyle = barrelCol;
        ctx.strokeStyle = isFlashing ? '#ffffff' : pal.ink;
        ctx.lineWidth = 1.5;
        ctx.fillRect(5 - bKick, -6.6, railLen, 3.5);
        ctx.strokeRect(5 - bKick, -6.6, railLen, 3.5);
        ctx.fillRect(5 - bKick, 3.1, railLen, 3.5);
        ctx.strokeRect(5 - bKick, 3.1, railLen, 3.5);

        if (!isFlashing) {
          const ribXs = [10, 18.5, 26.5];
          const isLockCommit = chargePct >= 0.62;
          for (let ri = 0; ri < ribXs.length; ri++) {
            const rx = ribXs[ri] - bKick;
            const coilLit = chargePct > 0.02 && chargePct >= (ri + 0.15) / 3.4;
            ctx.fillStyle = isLockCommit ? '#fef08a' : coilLit ? '#bae6fd' : pal.sleeve;
            ctx.fillRect(rx, -7.2, 2.9, 14.4);
            ctx.strokeRect(rx, -7.2, 2.9, 14.4);
          }
        }

        if (!isFlashing && (chargePct > 0.02 || isReady)) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = chargePct >= 0.62 ? '#fef08a' : chargePct > 0.02 ? '#bae6fd' : '#60a5fa';
          ctx.globalAlpha = chargePct > 0.02 ? 0.62 + chargePct * 0.38 : 0.36;
          const gLen = chargePct > 0.02 ? (railLen + 1) * (0.25 + chargePct * 0.75) : railLen - 2;
          ctx.fillRect(6 - bKick, -2.2, gLen, 4.4);
          if (chargePct > 0.1) {
            ctx.fillStyle = '#ffffff';
            ctx.globalAlpha = 0.55 + chargePct * 0.45;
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
    },
    prow_heavy: (renderer, ctx, t) => {
      const { sl, ship, pal, grpColor, heat, recEase, chargePct, isFlashing, flags: { isLanceWep, isMissilePod, isMortarWep, isPlasmaBoltWep }, isReady } = t;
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
      } else if (isPlasmaBoltWep) {
        // Coiled Spinal Prow Plasma Cannon (Containment barrel + emerald magnetic rings)
        const pLen = 24.5;
        ctx.fillStyle = barrelCol;
        ctx.strokeStyle = isFlashing ? '#ffffff' : pal.ink;
        ctx.lineWidth = 1.45;
        ctx.fillRect(4 - bKick * 0.78, -4.4, pLen, 8.8);
        ctx.strokeRect(4 - bKick * 0.78, -4.4, pLen, 8.8);
        if (!isFlashing) {
          ctx.fillStyle = '#0c1622';
          ctx.fillRect(7 - bKick * 0.78, -2.0, pLen - 3.5, 4.0);
          ctx.fillStyle = isReady ? '#4ade80' : '#15803d';
          ctx.fillRect(8 - bKick * 0.78, -1.3, pLen - 5.0, 2.6);
          const ringXs = [9, 16, 22.5];
          for (let ri = 0; ri < ringXs.length; ri++) {
            const rx = ringXs[ri] - bKick * 0.78;
            ctx.fillStyle = pal.sleeve;
            ctx.fillRect(rx, -5.8, 2.6, 11.6);
            ctx.strokeRect(rx, -5.8, 2.6, 11.6);
            ctx.fillStyle = isReady ? '#86efac' : '#22c55e';
            ctx.fillRect(rx + 0.6, -4.9, 1.3, 9.8);
          }
          ctx.fillStyle = '#dcfce7';
          ctx.fillRect(4 + pLen - 2.4 - bKick * 0.78, -2.9, 2.2, 5.8);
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
          const ribXs = [9, 17, 24.5];
          const isLockCommit = chargePct >= 0.62;
          for (let ri = 0; ri < ribXs.length; ri++) {
            const rx = ribXs[ri] - bKick;
            const coilLit = chargePct > 0.02 && chargePct >= (ri + 0.15) / 3.4;
            ctx.fillStyle = isLockCommit ? '#fef08a' : coilLit ? '#bae6fd' : pal.sleeve;
            ctx.fillRect(rx, -6.1, 2.6, 12.2);
            ctx.strokeRect(rx, -6.1, 2.6, 12.2);
          }
        }

        if (!isFlashing && (chargePct > 0.02 || isReady)) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = chargePct >= 0.62 ? '#fef08a' : chargePct > 0.02 ? '#bae6fd' : '#60a5fa';
          ctx.globalAlpha = chargePct > 0.02 ? 0.60 + chargePct * 0.40 : 0.36;
          const gLen = chargePct > 0.02 ? (railLen + 2) * (0.25 + chargePct * 0.75) : railLen - 2;
          ctx.fillRect(5 - bKick, -2.0, gLen, 4.0);
          if (chargePct > 0.1) {
            ctx.fillStyle = '#ffffff';
            ctx.globalAlpha = 0.50 + chargePct * 0.50;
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
    },
    tactical_bay: (renderer, ctx, t) => {
      const { sl, pal, recEase, isFlashing, flags: { isIonWep, isMissilePod, isFieldWep, isMineWep } } = t;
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
    },
    steady_turret: (renderer, ctx, t) => {
      const { sl, ship, m, pal, grpColor, heat, recEase, isFlashing, flags: { isChargeGun, isRotaryWep, isBeamWep } } = t;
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
          const coilCol = (sl.def && sl.def.color) || '#4ade80';
          ctx.fillStyle = coilCol;
          ctx.fillRect(4 + bLen * 0.56 - bKick, -by + 0.4, 2.0, bh - 0.8);
          ctx.fillRect(4 + bLen * 0.56 - bKick, by - bh + 0.4, 2.0, bh - 0.8);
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
    },
    pd_turret: _drawPdOrTailTurretBody,
    tail_turret: _drawPdOrTailTurretBody,
    bomber_strike_bay: (renderer, ctx, t) => {
      const {
        sl,
        pal,
        recEase,
        isFlashing,
        flags: { isMissilePod, isIonWep },
        isReady
      } = t;
      // Harrier Bomber heavy centerline recessed ordnance bay (Thermite Assault Rockets vs Ion Cannon)
      const bKick = recEase * 3.2;
      ctx.fillStyle = isFlashing ? '#ffffff' : pal.shade;
      ctx.strokeStyle = isFlashing ? '#ffffff' : pal.ink;
      ctx.lineWidth = 1.6;
      ctx.fillRect(-10.5, -6.4, 18.0, 12.8);
      ctx.strokeRect(-10.5, -6.4, 18.0, 12.8);
      if (!isFlashing) {
        // Sunlit upper armored clamshell frame & recessed bay well
        ctx.fillStyle = pal.base;
        ctx.fillRect(-9.5, -5.6, 16.0, 2.2);
        ctx.fillStyle = '#0a101d';
        ctx.fillRect(-7.2, -4.2, 13.6, 8.4);

        if (isIonWep) {
          // Twin-prong forked Ion / Tesla emitter emerging from the Bomber strike bay
          ctx.fillStyle = pal.barrel;
          ctx.strokeStyle = pal.ink;
          ctx.lineWidth = 1.15;
          ctx.beginPath();
          ctx.moveTo(-2 - bKick * 0.4, -4.6);
          ctx.lineTo(9.2 - bKick * 0.4, -4.0);
          ctx.lineTo(11.4 - bKick * 0.4, -1.8);
          ctx.lineTo(7.4 - bKick * 0.4, -2.0);
          ctx.lineTo(-2 - bKick * 0.4, -2.6);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(-2 - bKick * 0.4, 4.6);
          ctx.lineTo(9.2 - bKick * 0.4, 4.0);
          ctx.lineTo(11.4 - bKick * 0.4, 1.8);
          ctx.lineTo(7.4 - bKick * 0.4, 2.0);
          ctx.lineTo(-2 - bKick * 0.4, 2.6);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Glowing electric-violet Ion capacitor core orb
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = 'rgba(168, 85, 247, 0.55)';
          ctx.beginPath();
          ctx.arc(0.8, 0, 4.6, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.restore();

          ctx.fillStyle = '#a855f7';
          ctx.beginPath();
          ctx.arc(0.8, 0, 2.9, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#f3e8ff';
          ctx.beginPath();
          ctx.arc(1.2, -0.5, 1.15, 0, HB.Math.TWO_PI);
          ctx.fill();
        } else if (isMissilePod) {
          // 3-tube recessed Thermite Assault Rocket rack with molten orange warheads peeking when ready
          const isTherm = Boolean(sl.def && (sl.def.quadBurnDamage || 0) > 0);
          ctx.fillStyle = '#243044';
          ctx.strokeStyle = pal.ink;
          ctx.lineWidth = 0.9;
          ctx.fillRect(-6.0 - bKick * 0.35, -3.6, 12.2, 7.2);
          ctx.strokeRect(-6.0 - bKick * 0.35, -3.6, 12.2, 7.2);
          const tubeYs = [-2.4, 0, 2.4];
          for (let ti = 0; ti < 3; ti++) {
            const ty = tubeYs[ti];
            ctx.fillStyle = '#090d16';
            ctx.fillRect(-4.6 - bKick * 0.35, ty - 0.85, 9.8, 1.7);
            if (isReady) {
              ctx.fillStyle = isTherm ? '#ff6428' : '#fbbf24';
              ctx.fillRect(2.6 - bKick * 0.35, ty - 0.72, 3.6, 1.44);
              ctx.fillStyle = '#fff3d6';
              ctx.fillRect(5.2 - bKick * 0.35, ty - 0.45, 1.2, 0.9);
            }
          }
        } else {
          ctx.fillStyle = (sl.def && sl.def.color) || '#ff7a33';
          ctx.fillRect(0 - bKick * 0.6, -2.2, 9.5, 4.4);
        }
      }
    },
    bomber_nose_gun: (renderer, ctx, t) => {
      const {
        pal,
        heat,
        recEase,
        isFlashing,
        flags: { isShrapnelWep }
      } = t;
      // Harrier Bomber asymmetric port-side nose gun blister (Autocannon twin barrel vs Shrapnel scatter bell)
      const bKick = recEase * 2.6;
      const barrelCol = isFlashing ? '#ffffff' : heat > 0.25 ? '#ffc478' : pal.barrel;
      ctx.fillStyle = barrelCol;
      ctx.strokeStyle = isFlashing ? '#ffffff' : pal.ink;
      ctx.lineWidth = 1.2;

      if (isShrapnelWep) {
        // Flared wide-bore dark-steel Shrapnel canister muzzle bell
        ctx.beginPath();
        ctx.moveTo(0 - bKick, -1.7);
        ctx.lineTo(10.8 - bKick, -3.5);
        ctx.lineTo(10.8 - bKick, 3.5);
        ctx.lineTo(0 - bKick, 1.7);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        if (!isFlashing) {
          ctx.fillStyle = '#f97316';
          ctx.fillRect(7.4 - bKick, -2.6, 2.2, 5.2);
          ctx.fillStyle = '#090d16';
          ctx.fillRect(9.8 - bKick, -2.4, 1.2, 4.8);
        }
      } else {
        // Twin rapid-fire nose autocannon barrels + perforated cooling clamp
        ctx.fillRect(0 - bKick, -2.15, 11.4, 1.55);
        ctx.strokeRect(0 - bKick, -2.15, 11.4, 1.55);
        ctx.fillRect(0 - bKick, 0.6, 11.4, 1.55);
        ctx.strokeRect(0 - bKick, 0.6, 11.4, 1.55);
        if (!isFlashing) {
          ctx.fillStyle = pal.sleeve;
          ctx.fillRect(5.2 - bKick, -2.5, 2.4, 5.0);
          ctx.strokeRect(5.2 - bKick, -2.5, 2.4, 5.0);
          ctx.fillStyle = '#fbbf24';
          ctx.fillRect(9.6 - bKick, -1.9, 1.4, 1.0);
          ctx.fillRect(9.6 - bKick, 0.9, 1.4, 1.0);
        }
      }

      // 2-tone cel-shaded armored blister fairing
      ctx.fillStyle = isFlashing ? '#ffffff' : pal.base;
      ctx.strokeStyle = isFlashing ? '#ffffff' : pal.ink;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(2.4, -2.8);
      ctx.lineTo(2.4, 2.8);
      ctx.lineTo(-4.8, 3.3);
      ctx.lineTo(-6.2, 1.8);
      ctx.lineTo(-6.2, -1.8);
      ctx.lineTo(-4.8, -3.3);
      ctx.closePath();
      ctx.fill();
      if (!isFlashing) {
        ctx.fillStyle = pal.shade;
        ctx.beginPath();
        ctx.moveTo(2.4, 0);
        ctx.lineTo(2.4, 2.8);
        ctx.lineTo(-4.8, 3.3);
        ctx.lineTo(-6.2, 1.8);
        ctx.lineTo(-6.2, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = pal.trim;
        ctx.fillRect(-4.6, -2.2, 1.8, 4.4);
      }
      ctx.stroke();
    },
    wing_pylon: (renderer, ctx, t) => {
      const {
        sl,
        pal,
        recEase,
        isFlashing,
        flags: { isMissilePod, isShrapnelWep }
      } = t;
      // Kestrel Fighter weapon-typed underwing hardpoint pylon (Autocannon · Shrapnel · Assault Rockets · Interceptors)
      const bKick = recEase * 1.9;
      const wId = (sl.def && sl.def.id) || '';
      ctx.strokeStyle = isFlashing ? '#ffffff' : pal.ink;
      ctx.lineWidth = 0.9;

      if (wId === 'interceptor_missiles' || (isMissilePod && sl.def && sl.def.trailStyle === 'swarm')) {
        // Sleek twin-rail Interceptor Missile rack with pale ice-cyan seeker dart peeking forward
        ctx.fillStyle = isFlashing ? '#ffffff' : pal.shade;
        ctx.fillRect(-4.2 - bKick * 0.35, -2.0, 7.6, 4.0);
        ctx.strokeRect(-4.2 - bKick * 0.35, -2.0, 7.6, 4.0);
        if (!isFlashing) {
          ctx.fillStyle = '#e0f2fe';
          ctx.beginPath();
          ctx.moveTo(6.2 - bKick * 0.35, 0);
          ctx.lineTo(1.8 - bKick * 0.35, -1.45);
          ctx.lineTo(-2.6 - bKick * 0.35, -1.2);
          ctx.lineTo(-2.6 - bKick * 0.35, 1.2);
          ctx.lineTo(1.8 - bKick * 0.35, 1.45);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.moveTo(6.2 - bKick * 0.35, 0);
          ctx.lineTo(3.2 - bKick * 0.35, -1.15);
          ctx.lineTo(3.2 - bKick * 0.35, 1.15);
          ctx.closePath();
          ctx.fill();
        }
      } else if (isMissilePod) {
        // Chunky 2-tone gunmetal Assault Rocket HE pod with dual amber-gold warhead ports
        ctx.fillStyle = isFlashing ? '#ffffff' : pal.base;
        ctx.fillRect(-4.4 - bKick * 0.4, -2.55, 9.6, 5.1);
        if (!isFlashing) {
          ctx.fillStyle = pal.shade;
          ctx.fillRect(-4.4 - bKick * 0.4, 0, 9.6, 2.55);
        }
        ctx.strokeRect(-4.4 - bKick * 0.4, -2.55, 9.6, 5.1);
        if (!isFlashing) {
          ctx.fillStyle = '#090d16';
          ctx.fillRect(2.2 - bKick * 0.4, -1.85, 2.6, 1.4);
          ctx.fillRect(2.2 - bKick * 0.4, 0.45, 2.6, 1.4);
          ctx.fillStyle = '#fbbf24';
          ctx.fillRect(3.4 - bKick * 0.4, -1.6, 1.6, 0.9);
          ctx.fillRect(3.4 - bKick * 0.4, 0.7, 1.6, 0.9);
          ctx.fillStyle = pal.trim;
          ctx.fillRect(-3.4 - bKick * 0.4, -2.1, 1.6, 4.2);
        }
      } else if (isShrapnelWep) {
        // Flared wide-bore Shrapnel Cannon canister scatter bell + amber hazard collar
        ctx.fillStyle = isFlashing ? '#ffffff' : pal.barrel;
        ctx.beginPath();
        ctx.moveTo(-2.8 - bKick, -1.4);
        ctx.lineTo(6.8 - bKick, -2.7);
        ctx.lineTo(6.8 - bKick, 2.7);
        ctx.lineTo(-2.8 - bKick, 1.4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        if (!isFlashing) {
          ctx.fillStyle = '#f97316';
          ctx.fillRect(3.8 - bKick, -2.05, 1.8, 4.1);
          ctx.fillStyle = pal.base;
          ctx.fillRect(-3.8, -1.9, 3.6, 3.8);
          ctx.strokeRect(-3.8, -1.9, 3.6, 3.8);
        }
      } else {
        // Streamlined 2-tone cel Autocannon gunpod with muzzle collar & brass feed accent
        ctx.fillStyle = isFlashing ? '#ffffff' : pal.barrel;
        ctx.fillRect(0.2 - bKick, -1.15, 7.6, 2.3);
        ctx.strokeRect(0.2 - bKick, -1.15, 7.6, 2.3);
        ctx.fillStyle = isFlashing ? '#ffffff' : pal.base;
        ctx.fillRect(-3.8, -1.85, 5.2, 3.7);
        if (!isFlashing) {
          ctx.fillStyle = pal.shade;
          ctx.fillRect(-3.8, 0, 5.2, 1.85);
        }
        ctx.strokeRect(-3.8, -1.85, 5.2, 3.7);
        if (!isFlashing) {
          ctx.fillStyle = '#fbbf24';
          ctx.fillRect(5.8 - bKick, -0.8, 1.6, 1.6);
          ctx.fillStyle = pal.sleeve;
          ctx.fillRect(2.6 - bKick, -1.45, 1.4, 2.9);
        }
      }
    }
  };

  const mixinMethods = {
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
      if (fid === 'farline') {
        return {
          base: '#cfd6df',
          shade: '#8b96a6',
          trim: '#ea580c',
          barrel: '#7c8798',
          sleeve: '#475569',
          ink: '#090d16'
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
    },

    /** Shared sprite, recoil, thrust, and exhaust context for hull draw routines */
    _hullDrawCtx(ship, defaultSize, opts) {
      const o = opts || {};
      const isFlashing = ship.hitFlashTimer > 0;
      const baseDrawSize =
        (HB.Sprites && HB.Sprites.HULL_DRAW_SIZE && HB.Sprites.HULL_DRAW_SIZE[ship.def.id]) || defaultSize;
      const sprScale = baseDrawSize / defaultSize;
      const targetDevPx = baseDrawSize * (this._currentZoom || 1) * (this.scaleX || this.dpr || 1);
      const ovaSpr = HB.Sprites && HB.Sprites.getShipSprite(ship, 0, targetDevPx);
      const fid = ship.factionId || (ship.team === 'enemy' ? 'concord' : 'treaty');
      const turnV = ship.turnVisual || 0;
      const boostThrust = o.boostThrust !== undefined ? o.boostThrust : 1.5;
      const idleThrust = o.idleThrust !== undefined ? o.idleThrust : 0.3;
      const thrustV =
        ship.thrustVisual !== undefined
          ? ship.thrustVisual
          : ship.boosting
            ? boostThrust
            : ship.thrustingForward
              ? 1.0
              : idleThrust;
      const recoilX = -(ship.recoilVisual || 0) * (o.recoilMult !== undefined ? o.recoilMult : 3.0);
      const isHiEng = ship.hasQuadShields && ship.shieldMode === 'high_engines';
      const isHiShd = ship.hasQuadShields && ship.shieldMode === 'high_shields';
      const exhaustCol =
        ship.boosting || isHiEng
          ? (ship.colors && ship.colors.boost) || '#ffd166'
          : (ship.colors && ship.colors.engine) || (ship.team === 'enemy' ? '#f97316' : '#38bdf8');
      const plumeLenScale = isHiEng ? 1.48 : isHiShd ? 0.66 : 1.0;
      const plumeWScale = isHiEng ? 1.24 : isHiShd ? 0.85 : 1.0;
      return {
        isFlashing,
        baseDrawSize,
        sprScale,
        targetDevPx,
        ovaSpr,
        fid,
        turnV,
        thrustV,
        recoilX,
        isHiEng,
        isHiShd,
        exhaustCol,
        plumeLenScale,
        plumeWScale
      };
    },

    /** Classify a turret weapon definition into visual silhouette flags */
    _classifyTurretWeapon(def) {
      return {
        isChargeGun: Boolean(
          def &&
            (def.chargeTime > 0 ||
              def.fireMode === 'flash_lance' ||
              def.id === 'railgun' ||
              def.id === 'heavy_railgun')
        ),
        isMissilePod: Boolean(
          def &&
            (def.category === 'ordnance' ||
              def.category === 'torpedo' ||
              def.category === 'mlrs' ||
              def.category === 'missile')
        ),
        isIonWep: Boolean(def && def.isIon),
        isFieldWep: Boolean(
          def &&
            (def.fireMode === 'vortex' ||
              def.fireMode === 'cone' ||
              def.fireMode === 'cone_wave' ||
              def.fireMode === 'decoy' ||
              def.fireMode === 'tractor' ||
              def.id === 'gravity_vortex' ||
              def.id === 'repulsor_cone' ||
              def.id === 'wild_weasel' ||
              def.id === 'tractor_beam')
        ),
        isMineWep: Boolean(def && (def.fireMode === 'mine' || def.id === 'drift_mine')),
        isLanceWep: Boolean(
          def && (def.fireMode === 'flash_lance' || def.id === 'particle_lance' || def.id === 'heavy_lance')
        ),
        isMortarWep: Boolean(def && def.id === 'plasma_mortar'),
        isRotaryWep: Boolean(def && (def.fireMode === 'rotary' || def.id === 'flak_cannon')),
        isBeamWep: Boolean(def && (def.fireMode === 'beam' || def.id === 'channeled_laser')),
        isShrapnelWep: Boolean(def && (def.id === 'shrapnel_cannon' || (def.pelletCount || 0) > 1)),
        isPlasmaBoltWep: Boolean(
          def && (def.id === 'plasma_cannon' || def.id === 'plasma_jet' || def.weaponFamily === 'plasma')
        )
      };
    },

    /** Draw a faction-matched 1984 OVA hand-inked cel turret or fixed bow hardpoint */
    /** Deck-reflected muzzle flash light cast onto surrounding capital hull armor */
    _drawTurretMuzzleLight(ctx, sl, m, cls, isFlashing, turretScale) {
      // Deck-reflected muzzle flash light cast onto surrounding capital hull armor when this turret fires
      if ((sl.muzzleGlowTimer || 0) > 0 && !isFlashing && cls && cls !== 'Fighter') {
        const gFrac = HB.Math.clamp((sl.muzzleGlowTimer || 0) / (m.size === 'large' ? 0.24 : 0.14), 0, 1);
        const gR = (m.size === 'large' ? 56 : 24) * turretScale;
        const gCol = sl.muzzleGlowColor || (sl.def && sl.def.color) || '#38bdf8';
        HB.Draw.glow(
          ctx,
          0,
          0,
          2,
          gR,
          [
            [0, '#ffffff'],
            [0.28, gCol],
            [1, 'rgba(0,0,0,0)']
          ],
          { alpha: gFrac * (m.size === 'large' ? 0.42 : 0.30) }
        );
      }
    },

    /** Stationary hull-bolted prow gimbal trough, tactical hex bay, or broadside sponson barbette */
    _drawProwGimbalTrough(ctx, mStyle, pal, ship, isFlashing, isBaseStyle, strokeNorm, grpColor, isReady) {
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
    },

    /** Disabled (knocked offline or Ion-fried) mount visual with scorch, lightning arcs & recovery ring */
    _drawDisabledMountOverlay(ctx, sl, ship, m) {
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
    },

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
      const flags = this._classifyTurretWeapon(sl.def);
      const isReady = Boolean(ship.isSlotReadyToFire && ship.isSlotReadyToFire(sl));
      const mStyle = m.mountStyle || '';

      ctx.save();
      ctx.translate(m.x, m.y);
      const cls = ship && ship.def && ship.def.shipClass;
      const isSecBankMount = mStyle === 'steady_turret' || sl.controlGroup === 'secondary_bank';
      const ts = !isBaseStyle && cls && HB.Data.CLASS_VISUALS[cls] && HB.Data.CLASS_VISUALS[cls].turretScale;
      const turretScale = isBaseStyle
        ? 2.2
        : !ts
          ? 1.0
          : isSecBankMount && ts.secBank !== undefined
            ? ts.secBank
            : mStyle === 'tactical_bay' && ts.tacticalBay !== undefined
              ? ts.tacticalBay
              : m.subStyle === 'fore_broadside' && ts.foreBroadside !== undefined
                ? ts.foreBroadside
                : ts.main;

      this._drawTurretMuzzleLight(ctx, sl, m, cls, isFlashing, turretScale);

      if (Math.abs(turretScale - 1.0) > 0.02) {
        ctx.scale(turretScale, turretScale);
      }
      const strokeNorm = cls === 'Cruiser' ? 1 / Math.pow(Math.max(1, turretScale), 0.38) : 1.0;

      this._drawProwGimbalTrough(ctx, mStyle, pal, ship, isFlashing, isBaseStyle, strokeNorm, grpColor, isReady);

      ctx.rotate(sl.localAimAngle || 0);
      // +44% monumental scale for Large (L) capital turrets; +16% on M/S capital mounts
      if (!isBaseStyle && mStyle !== 'wing_pylon' && mStyle !== 'bomber_nose_gun' && mStyle !== 'bomber_strike_bay' && mStyle !== 'tail_turret') {
        const tScale = m.size === 'large' ? 1.44 : 1.16;
        ctx.scale(tScale, tScale);
      }

      const turretCtx = {
        sl,
        ship,
        m,
        mStyle,
        pal,
        grpColor,
        heat,
        recEase,
        chargePct,
        isFlashing,
        isBaseStyle,
        isReady,
        flags
      };
      const styleDrawer = Object.prototype.hasOwnProperty.call(TURRET_KIND_DRAWERS, mStyle)
        ? TURRET_KIND_DRAWERS[mStyle]
        : null;
      if (styleDrawer) {
        styleDrawer(this, ctx, turretCtx);
      } else if (m.kind === 'hardpoint') {
        _drawHardpointTurretBody(this, ctx, turretCtx);
      } else if (m.size === 'medium' && sl.def && sl.def.fixedPodLaunch) {
        _drawFixedPodTurretBody(this, ctx, turretCtx);
      } else if (m.size === 'medium') {
        _drawMediumTurretBody(this, ctx, turretCtx);
      } else {
        _drawSmallTurretBody(this, ctx, turretCtx);
      }

      // World-space Railgun windup targeting sightline (readable even in tight Corvette/Fighter close fights)
      if (
        chargePct > 0.03 &&
        !isFlashing &&
        sl.def &&
        (sl.def.id === 'railgun' || sl.def.id === 'heavy_railgun')
      ) {
        const isCommit = chargePct >= (sl.def.chargeLockFrac || 0.62);
        const laserLen = sl.def.id === 'heavy_railgun' ? 520 : 380;
        const startX = m.size === 'large' ? 28 : 20;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        ctx.strokeStyle = isCommit ? 'rgba(254, 240, 138, 0.82)' : 'rgba(125, 211, 252, 0.46)';
        ctx.lineWidth = isCommit ? 2.6 : 1.5;
        if (!isCommit) {
          ctx.setLineDash([12, 8]);
        }
        ctx.beginPath();
        ctx.moveTo(startX, 0);
        ctx.lineTo(startX + laserLen * (0.45 + chargePct * 0.55), 0);
        ctx.stroke();
        ctx.setLineDash([]);

        // Muzzle optical charge star (grows hot amber-white right before discharge)
        if (typeof this._drawOVAOpticalGlint === 'function') {
          this._drawOVAOpticalGlint(
            ctx,
            startX,
            0,
            (8 + chargePct * 18) * (isCommit ? 1.25 : 1.0),
            1.4 + chargePct * 2.2,
            isCommit ? '#fde047' : '#7dd3fc',
            '#ffffff',
            0.55 + chargePct * 0.45
          );
        }
        ctx.restore();
      }

      this._drawDisabledMountOverlay(ctx, sl, ship, m);
      ctx.restore();
    },

    /** Crisp 3x Corvette warship hull (80s OVA HD Sprite + live rotating turrets, with vector fallback) */
    _drawCorvetteHull(ctx, ship) {
      const {
        isFlashing,
        sprScale,
        ovaSpr,
        fid,
        turnV,
        thrustV,
        recoilX,
        isHiEng,
        isHiShd,
        exhaustCol,
        plumeLenScale,
        plumeWScale
      } = this._hullDrawCtx(ship, 164, { boostThrust: 1.52, idleThrust: 0.3, recoilMult: 3.0 });
      ctx.save();
      // Rigid armored warship hull: rotates cleanly in-plane via RCS thrusters (no shear or Y-squash warping!)
      ctx.translate(recoilX, 0);

      if (ovaSpr) {
        ctx.save();
        ctx.scale(sprScale, sprScale);
        const nozzles =
          fid === 'treaty'
            ? [
                { x: -73, y: -14.5, w: 3.6 },
                { x: -73, y: -4.8, w: 4.1 },
                { x: -73, y: 4.8, w: 4.1 },
                { x: -73, y: 14.5, w: 3.6 }
              ]
            : fid === 'farline'
              ? [
                  { x: -73.8, y: -43.3, w: 4.5 },
                  { x: -73.8, y: -27.5, w: 4.5 },
                  { x: -73.8, y: 27.5, w: 4.5 },
                  { x: -73.8, y: 43.3, w: 4.5 }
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
        const half = 82;
        for (let i = 0; i < nozzles.length; i++) {
          const nz = nozzles[i];
          const nSt = this._getPointHullDamageState(ship, nz.x / half, nz.y / half, true);
          if (nSt.detached) {
            this._drawSeveredThrusterLeak(
              ctx,
              (nSt.seamX !== null ? nSt.seamX : -0.44) * half,
              nz.y,
              nz.w,
              exhaustCol,
              (ship.animPhase || 0) + i * 1.3
            );
            continue;
          }
          // Outer-turn nozzles brighten slightly to visually drive Corvette yaw torque without bending fixed bells
          const sideBias = nz.y < 0 ? 1 : -1;
          const lever = Math.abs(nz.y) > 10 ? 0.30 : 0.16;
          const diffMult = HB.Math.clamp(1 + turnV * sideBias * lever, 0.70, 1.32);
          const dmgMult = nSt.shattered ? 0.76 + 0.14 * Math.sin(performance.now() * 0.031 + i) : 1.0;
          this._drawOVAThrusterPlume(
            ctx,
            nz.x,
            nz.y,
            27.5 * thrustV * diffMult * plumeLenScale * dmgMult,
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
          color: exhaustCol,
          half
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
          retroLen: 23,
          half
        });

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        const hasCut = Boolean((ship.hasDetachedParts || ship.hasShatteredParts) && !ship._isBlueprint);
        if (hasCut) {
          ctx.save();
          this._applyDetachedPartsClip(ctx, ship.getHullPartLayout(), ship.detachedParts, half, ship.shatteredParts);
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
            const fLen = (ship.boosting ? 42 : 24) * n.lenScale + HB.RNG.vfx() * 9;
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
    },

    /** Epic 6x Frigate capital hull (80s OVA HD Sprite + 9 live rotating turrets, with vector fallback) */
    _drawFrigateHull(ctx, ship) {
      const {
        isFlashing,
        sprScale,
        ovaSpr,
        fid,
        turnV,
        thrustV,
        recoilX,
        isHiEng,
        isHiShd,
        exhaustCol,
        plumeLenScale,
        plumeWScale
      } = this._hullDrawCtx(ship, 312, { boostThrust: 1.56, idleThrust: 0.34, recoilMult: 3.6 });
      ctx.save();
      // Rigid capital battleship hull: rotates cleanly in-plane via heavy RCS clusters (no shear or Y-squash warping!)
      ctx.translate(recoilX, 0);

      if (ovaSpr) {
        ctx.save();
        ctx.scale(sprScale, sprScale);
        const nozzles =
          fid === 'treaty'
            ? [
                { x: -143, y: -37.5, w: 6.8 },
                { x: -143, y: -17.5, w: 7.4 },
                { x: -143, y: 20.0, w: 7.4 },
                { x: -143, y: 40.0, w: 6.8 }
              ]
            : fid === 'concord'
              ? [
                  { x: -141, y: -25, w: 7.8 },
                  { x: -141, y: 0, w: 8.8 },
                  { x: -141, y: 25, w: 7.8 }
                ]
              : fid === 'farline'
                ? [
                    { x: -141.5, y: -47.0, w: 6.8 },
                    { x: -143.0, y: -24.4, w: 7.4 },
                    { x: -144.0, y: 0.0, w: 8.0 },
                    { x: -143.0, y: 24.4, w: 7.4 },
                    { x: -141.5, y: 47.0, w: 6.8 }
                  ]
                : [
                    { x: -141, y: -35, w: 9.2 },
                    { x: -141, y: 35, w: 9.2 }
                  ];
        const half = 156;
        for (let i = 0; i < nozzles.length; i++) {
          const nz = nozzles[i];
          const nSt = this._getPointHullDamageState(ship, nz.x / half, nz.y / half, true);
          if (nSt.detached) {
            this._drawSeveredThrusterLeak(
              ctx,
              (nSt.seamX !== null ? nSt.seamX : -0.46) * half,
              nz.y,
              nz.w,
              exhaustCol,
              (ship.animPhase || 0) + i * 1.1
            );
            continue;
          }
          const sideBias = nz.y < 0 ? 1 : -1;
          const lever = Math.abs(nz.y) > 22 ? 0.28 : 0.14;
          const diffMult = HB.Math.clamp(1 + turnV * sideBias * lever, 0.72, 1.30);
          const dmgMult = nSt.shattered ? 0.76 + 0.14 * Math.sin(performance.now() * 0.031 + i) : 1.0;
          this._drawOVAThrusterPlume(
            ctx,
            nz.x,
            nz.y,
            45 * thrustV * diffMult * plumeLenScale * dmgMult,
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
          color: exhaustCol,
          half
        });

        // Crisp opposing capital bow & stern RCS maneuvering thruster clusters + twin retro-braking cones
        this._drawShipVernierRCS(ctx, ship, {
          bowX: fid === 'treaty' ? 60 : fid === 'farline' ? 124 : 108,
          bowY: fid === 'treaty' ? 38 : fid === 'farline' ? 54 : 31,
          sternX: -112,
          sternY: fid === 'farline' ? 54 : 44,
          retroX: fid === 'treaty' ? 62 : fid === 'farline' ? 126 : 110,
          retroY: fid === 'treaty' ? 36 : fid === 'farline' ? 46 : 33,
          len: 36,
          halfW: 4.8,
          retroLen: 38,
          half
        });

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        const hasCut = Boolean((ship.hasDetachedParts || ship.hasShatteredParts) && !ship._isBlueprint);
        if (hasCut) {
          ctx.save();
          this._applyDetachedPartsClip(ctx, ship.getHullPartLayout(), ship.detachedParts, half, ship.shatteredParts);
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
          const fLen = (ship.boosting ? 68 : 38) * n.lenScale + HB.RNG.vfx() * 14;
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
    },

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
          : fid === 'farline'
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
          const nSt = this._getPointHullDamageState(ship, n.x / 138, n.y / 138, true);
          if (nSt.detached) {
            this._drawSeveredThrusterLeak(
              ctx,
              (nSt.seamX !== null ? nSt.seamX : -0.45) * 138,
              n.y,
              9.5,
              pal.glow,
              (ship.animPhase || 0) + i * 1.4
            );
            continue;
          }
          const dmgMult = nSt.shattered ? 0.76 + 0.14 * Math.sin(performance.now() * 0.031 + i) : 1.0;
          const flameLen = baseFlameLen * dmgMult;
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
      const ddHasCut = Boolean((ship.hasDetachedParts || ship.hasShatteredParts) && !ship._isBlueprint);
      if (ddHasCut) {
        ctx.save();
        this._applyDetachedPartsClip(ctx, ship.getHullPartLayout(), ship.detachedParts, 138, ship.shatteredParts);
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
      } else if (fid === 'farline') {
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
    },

    /** Monumental 9x Capital Cruiser hull (4 Faction 1984 OVA HD Sprites + 12 Live Turrets, with procedural fallback) */
    _drawCruiserHull(ctx, ship) {
      const {
        isFlashing,
        baseDrawSize,
        ovaSpr,
        fid,
        turnV,
        thrustV,
        recoilX,
        isHiEng,
        isHiShd,
        exhaustCol,
        plumeLenScale,
        plumeWScale
      } = this._hullDrawCtx(ship, 432, { boostThrust: 1.58, idleThrust: 0.34, recoilMult: 3.0 });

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
            : fid === 'farline'
              ? [
                  { x: -766 * sc, y: -345 * sc, w: 32 * sc },
                  { x: -766 * sc, y: -232 * sc, w: 32 * sc },
                  { x: -826 * sc, y: -114 * sc, w: 28 * sc },
                  { x: -816 * sc, y: 0 * sc, w: 26 * sc },
                  { x: -826 * sc, y: 114 * sc, w: 28 * sc },
                  { x: -766 * sc, y: 232 * sc, w: 32 * sc },
                  { x: -766 * sc, y: 345 * sc, w: 32 * sc }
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
          const nSt = this._getPointHullDamageState(ship, nz.x / halfDraw, nz.y / halfDraw, true);
          if (nSt.detached) {
            this._drawSeveredThrusterLeak(
              ctx,
              (nSt.seamX !== null ? nSt.seamX : -0.46) * halfDraw,
              nz.y,
              nz.w,
              exhaustCol,
              (ship.animPhase || 0) + i * 1.15
            );
            continue;
          }
          const sideBias = nz.y < 0 ? 1 : -1;
          const lever = Math.abs(nz.y) > 100 * sc ? 0.28 : 0.14;
          const diffMult = HB.Math.clamp(1 + turnV * sideBias * lever, 0.72, 1.32);
          const dmgMult = nSt.shattered ? 0.76 + 0.14 * Math.sin(performance.now() * 0.031 + i) : 1.0;
          this._drawOVAThrusterPlume(
            ctx,
            nz.x,
            nz.y,
            195 * sc * thrustV * diffMult * plumeLenScale * dmgMult,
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
          color: exhaustCol,
          half: halfDraw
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
          retroLen: 88 * sc,
          half: halfDraw
        });

        const crHasCut = Boolean((ship.hasDetachedParts || ship.hasShatteredParts) && !ship._isBlueprint);
        if (crHasCut) {
          ctx.save();
          this._applyDetachedPartsClip(ctx, ship.getHullPartLayout(), ship.detachedParts, halfDraw, ship.shatteredParts);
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
              : fid === 'farline'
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
            : fid === 'farline'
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
        if (fid === 'farline') {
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
        ctx.strokeStyle = rgba(RGB.SKY, 0.45 + 0.35 * Math.sin(t));
        ctx.lineWidth = 2.4;
        ctx.setLineDash([12, 8, 4, 8]);
        ctx.beginPath();
        ctx.arc(0, 0, (ship.body.radius || 154) + 14, t * 0.3, t * 0.3 + HB.Math.TWO_PI);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      ctx.restore();
    },

    /** Compact 2x industrial Convoy Freighter (80s OVA HD Sprite + amber thrusters & nav beacons) */
    _drawFreighterHull(ctx, ship) {
      const { isFlashing, baseDrawSize, sprScale, ovaSpr } = this._hullDrawCtx(ship, 108);
      const nowSec = performance.now() * 0.001;
      const blink = Math.sin(nowSec * 5.2 + (ship.body.x * 0.01)) > 0;

      if (ovaSpr) {
        ctx.save();
        ctx.scale(sprScale, sprScale);
        const tScale = ship.thrustingForward ? 0.90 : 0.30;
        const half = 54;
        const frNozzles = [
          { x: -44, y: -14 },
          { x: -44, y: 14 }
        ];
        for (let i = 0; i < frNozzles.length; i++) {
          const fn = frNozzles[i];
          const nSt = this._getPointHullDamageState(ship, fn.x / half, fn.y / half, true);
          if (nSt.detached) {
            this._drawSeveredThrusterLeak(
              ctx,
              (nSt.seamX !== null ? nSt.seamX : -0.46) * half,
              fn.y,
              3.9,
              '#f4b942',
              (ship.animPhase || 0) + i * 1.5
            );
            continue;
          }
          const dmgMult = nSt.shattered ? 0.76 + 0.14 * Math.sin(performance.now() * 0.031 + i) : 1.0;
          this._drawOVAThrusterPlume(ctx, fn.x, fn.y, 18 * tScale * dmgMult, 3.9, '#f4b942');
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        const frHasCut = Boolean((ship.hasDetachedParts || ship.hasShatteredParts) && !ship._isBlueprint);
        if (frHasCut) {
          ctx.save();
          this._applyDetachedPartsClip(ctx, ship.getHullPartLayout(), ship.detachedParts, half, ship.shatteredParts);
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
        const fLen = 14 + HB.RNG.vfx() * 5;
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
    },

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
            ? rgba(RGB.HOSTILE, 0.55 + pulse * 0.35)
            : rgba(RGB.UNION_OK, 0.45 + pulse * 0.35);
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
      const ink = INK;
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
  };

  Object.assign(HB.Renderer.prototype, mixinMethods);

  HB.RenderHulls = {
    methods: mixinMethods
  };
})(window);
