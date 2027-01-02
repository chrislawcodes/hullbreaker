(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  if (!HB.Renderer) return;
  const INK = HB.Palette.INK;
  const RGB = HB.Palette.RGB;
  const rgba = HB.Color.rgba;

  /**
   * Vaulted Weapon Visual Renderers (lossless quarantine from render_weapons.js).
   * Keeps all 29 non-Core-15 weapon effects live if un-vaulted without cluttering Core-15 rendering.
   */
  const vaultMethods = {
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
              ? w.rampGlowColor || 'rgba(165, 243, 252, 0.84)'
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
    },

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
    },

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
    },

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

        ctx.fillStyle = rgba(RGB.WHITE, 0.95 * fade);
        ctx.beginPath();
        ctx.arc(0, 0, 8.5 + Math.sin(spin * 4) * 1.4, 0, HB.Math.TWO_PI);
        ctx.fill();

        ctx.restore();
      }
    },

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
            ? rgba(RGB.WHITE, 0.9 * fade)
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
    },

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
        ctx.fillStyle = rgba(RGB.UNION_OK, 0.14 * fade);
        ctx.beginPath();
        ctx.moveTo(sx + nx * 6, sy + ny * 6);
        ctx.lineTo(ex + nx * endHalfW, ey + ny * endHalfW);
        ctx.lineTo(ex - nx * endHalfW, ey - ny * endHalfW);
        ctx.lineTo(sx - nx * 6, sy - ny * 6);
        ctx.closePath();
        ctx.fill();

        // Central glowing tractor beam
        ctx.strokeStyle = rgba(RGB.UNION_OK, 0.72 * fade);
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
        ctx.strokeStyle = rgba(RGB.UNION_OK, 0.65 * fade);
        ctx.lineWidth = 2.0;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(ex, ey, (tb.target.body.radius || 36) + 10, tb.phase, tb.phase + HB.Math.TWO_PI);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    },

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
        ctx.strokeStyle = rgba(RGB.ION, 0.38 * fade);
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

        ctx.strokeStyle = rgba(RGB.WHITE, 0.95 * fade);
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
          ctx.strokeStyle = rgba(RGB.ION, 0.76 * arcFade);
          ctx.lineWidth = 14 * scale * (0.60 + 0.40 * arcFade);
          ctx.beginPath();
          ctx.arc(-arcR * 0.44, 0, arcR, -0.82, 0.82);
          ctx.stroke();

          // Incandescent cyan-white leading shockwave crescent
          ctx.strokeStyle = k === 0
            ? rgba(RGB.WHITE, 0.98 * arcFade)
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
          g.addColorStop(0, rgba(RGB.WHITE, 0.96 * fade));
          g.addColorStop(0.38, `rgba(165, 243, 252, ${(0.82 * fade).toFixed(3)})`);
          g.addColorStop(0.75, rgba(RGB.ION, 0.42 * fade));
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
    },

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
    },

    /** Draw a soft fuzzy electric arc polyline (saturated violet under-glow for bright hull contrast + additive core) */
    _drawFuzzyElectricArc(ctx, pts, glowW, coreW, alpha, tint) {
      if (!pts || pts.length < 2 || alpha <= 0.01) return;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const trace = () => {
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      };

      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle =
        tint === 'cyan'
          ? `rgba(56, 189, 248, ${(alpha * 0.34).toFixed(3)})`
          : `rgba(147, 51, 234, ${(alpha * 0.48).toFixed(3)})`;
      ctx.lineWidth = glowW * 1.05;
      trace();
      ctx.stroke();

      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle =
        tint === 'cyan'
          ? `rgba(125, 211, 252, ${(alpha * 0.28).toFixed(3)})`
          : `rgba(168, 85, 247, ${(alpha * 0.34).toFixed(3)})`;
      ctx.lineWidth = glowW * 0.82;
      trace();
      ctx.stroke();

      ctx.strokeStyle =
        tint === 'cyan'
          ? `rgba(186, 230, 253, ${(alpha * 0.56).toFixed(3)})`
          : `rgba(216, 180, 254, ${(alpha * 0.66).toFixed(3)})`;
      ctx.lineWidth = glowW * 0.42;
      trace();
      ctx.stroke();

      ctx.strokeStyle = `rgba(252, 245, 255, ${(alpha * 0.92).toFixed(3)})`;
      ctx.lineWidth = coreW;
      trace();
      ctx.stroke();
      ctx.restore();
    },

    /** Render Airbrushed Nebula-Braid Helix Ion Cannon + smooth crawling branching hull electricity (with v0.19.14 Ion Jam & fry-charge cues) */
    _drawActiveTethers(ctx, ships) {
      const nowSec = performance.now() * 0.001;
      const sprites = this._getIonGlowSprites();
      if (!sprites || !sprites.violet) return;

      const stamp = (sp, x, y, r, alpha) => {
        if (!sp || alpha <= 0.005 || r <= 0.5) return;
        ctx.globalAlpha = alpha;
        ctx.drawImage(sp, x - r, y - r, r * 2, r * 2);
      };

      const drawCloudHelix = (sx, sy, dx, dy, nx, ny, waves, thetaOff, amp, count, cfg) => {
        for (let i = 0; i <= count; i++) {
          const u = i / count;
          const env = Math.sin(u * Math.PI);
          const theta = u * waves * HB.Math.TWO_PI + thetaOff;
          const z = Math.cos(theta);
          const off = Math.sin(theta) * amp * (0.26 + 0.74 * Math.pow(env, 0.40));
          const px = sx + dx * u + nx * off;
          const py = sy + dy * u + ny * off;
          const depth = 0.55 + 0.45 * ((z + 1) * 0.5);
          const swell = cfg.crossSwell ? 1 + cfg.crossSwell * (1 - Math.abs(Math.sin(theta))) : 1;

          stamp(cfg.outerSprite, px, py, cfg.outerR * depth * swell, cfg.outerA * depth);
          if (cfg.innerSprite) {
            stamp(cfg.innerSprite, px, py, cfg.innerR * depth * swell, cfg.innerA * depth);
          }
        }
        ctx.globalAlpha = 1;
      };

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
          const isJamming = Boolean(td.isJamming);
          // v0.19.14: through-shield Ion "jam" renders as a live indigo-violet helix instead of a dead grey deflection
          const isBlocked = Boolean(td.isBlocked) && !isJamming;
          const ionCharge = HB.Math.clamp(td.ionCharge || 0, 0, 1);
          const hasLatch = Boolean(td.hitTarget);
          const target = td.hitTarget || null;

          const dx = ex - sx;
          const dy = ey - sy;
          const dist = Math.max(1, Math.hypot(dx, dy));
          const nx = -dy / dist;
          const ny = dx / dist;

          // Hull-proportional visual scale (Bomber ~0.85, Corvette ~1.05, Frigate ~1.50, Destroyer ~1.64)
          const rawScale =
            typeof HB.getWeaponVisualScale === 'function'
              ? HB.getWeaponVisualScale(ship, slot.weaponDef)
              : 1.0;
          const sc = 0.85 + Math.max(0, rawScale - 1.0) * 0.45;
          const jamBoost = isJamming ? 0.78 + ionCharge * 0.22 : 1.0;
          const latchBoost = hasLatch ? (isBlocked ? 0.62 : jamBoost) : 0.68;

          // Airbrushed Nebula-Braid Helix at smooth brisk spin speed (8.5 rad/s exposed, 6.8->8.8 jamming, 5.2 blocked)
          const amp = (isBlocked ? 7.2 : isJamming ? 10.5 + ionCharge * 2.5 : 13.0) * sc * (hasLatch ? 1.0 : 0.72);
          const waves = Math.max(1.8, dist / (92 * sc));
          const spinRate = isBlocked ? 5.2 : isJamming ? 6.8 + ionCharge * 2.0 : 8.5;
          const phase = -nowSec * spinRate + s * 1.17;
          const count = Math.max(32, Math.min(92, Math.round(dist / (5.8 * sc))));

          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';

          // 1. Lush backlit-cel halation cloud enveloping the beam axis
          const haloPasses = isBlocked
            ? [
                [38 * sc, 'rgba(148, 163, 184, 0.05)'],
                [22 * sc, 'rgba(125, 211, 252, 0.09)']
              ]
            : isJamming
              ? [
                  [48 * sc * latchBoost, 'rgba(99, 102, 241, 0.08)'],
                  [28 * sc * latchBoost, 'rgba(139, 92, 246, 0.13)'],
                  [15 * sc * latchBoost, 'rgba(199, 210, 254, 0.11)']
                ]
              : [
                  [54 * sc * latchBoost, 'rgba(139, 92, 246, 0.08)'],
                  [32 * sc * latchBoost, 'rgba(168, 85, 247, 0.13)'],
                  [17 * sc * latchBoost, 'rgba(216, 180, 254, 0.11)']
                ];
          for (let g = 0; g < haloPasses.length; g++) {
            ctx.strokeStyle = haloPasses[g][1];
            ctx.lineWidth = haloPasses[g][0];
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(ex, ey);
            ctx.stroke();
          }

          // 2. Slower, wider 3rd smoky plasma veil helix drifting behind the primary braid
          if (!isBlocked) {
            drawCloudHelix(
              sx,
              sy,
              dx,
              dy,
              nx,
              ny,
              waves * 0.62,
              phase * 0.58 + 1.1,
              amp * 1.38,
              Math.max(24, Math.round(count * 0.72)),
              {
                outerSprite: isJamming ? sprites.indigo : sprites.violet,
                innerSprite: null,
                outerR: 17.5 * sc * latchBoost,
                innerR: 0,
                outerA: 0.28 * latchBoost,
                innerA: 0
              }
            );
          }

          // 3. Primary continuous double-helix of overlapping airbrushed plasma puffs (swells at crossings!)
          const braidCfg = isBlocked
            ? {
                outerSprite: sprites.cyan,
                innerSprite: sprites.cyan,
                outerR: 11.2 * sc,
                innerR: 5.0 * sc,
                outerA: 0.36,
                innerA: 0.26,
                crossSwell: 0.25
              }
            : {
                outerSprite: isJamming ? sprites.indigo : sprites.violet,
                innerSprite: sprites.magenta,
                outerR: 15.2 * sc * latchBoost,
                innerR: 7.2 * sc * latchBoost,
                outerA: 0.44 * latchBoost,
                innerA: 0.40 * latchBoost,
                crossSwell: 0.38
              };
          drawCloudHelix(sx, sy, dx, dy, nx, ny, waves, phase, amp, count, braidCfg);
          drawCloudHelix(sx, sy, dx, dy, nx, ny, waves, phase + Math.PI, amp, count, braidCfg);

          // 4. Soft glowing blooms at the natural helix crossing knots
          if (!isBlocked) {
            const kMin = Math.floor((phase / HB.Math.TWO_PI) * 2) - 1;
            const kMax = kMin + Math.ceil(waves * 2) + 3;
            for (let k = kMin; k <= kMax; k++) {
              const u = (k * 0.5 - phase / HB.Math.TWO_PI) / waves;
              if (u > 0.04 && u < 0.96) {
                const kx = sx + dx * u;
                const ky = sy + dy * u;
                stamp(sprites.whiteCore, kx, ky, 9.8 * sc * latchBoost, 0.36 * latchBoost * Math.sin(u * Math.PI));
              }
            }
            ctx.globalAlpha = 1;
          }

          // 5. Soft emitter aperture glow right between the Ion prongs
          const origPulse = 0.86 + 0.14 * Math.sin(nowSec * 11 + s);
          stamp(isBlocked ? sprites.cyan : sprites.violet, sx, sy, 20 * sc * origPulse, hasLatch ? 0.88 : 0.65);
          stamp(isBlocked ? sprites.cyan : sprites.magenta, sx, sy, 11 * sc * origPulse, hasLatch ? 0.78 : 0.55);
          ctx.globalAlpha = 1;

          this._drawTetherImpactResponse(ctx, sprites, stamp, td, target, { ex, ey, sc, s, nowSec, hasLatch, isBlocked, isJamming, isDisrupting, ionCharge });

          ctx.restore();
        }
      }
    },

    _drawTetherImpactResponse(ctx, sprites, stamp, td, target, st) {
      const { ex, ey, sc, s, nowSec, hasLatch, isBlocked, isJamming, isDisrupting, ionCharge } = st;
      // 6. Impact response: Shield Blocked / Through-Shield Ion Jam vs. Exposed Hull smooth crawling branching arcs!
      if (hasLatch && target && target.body) {
        const tx = target.body.x;
        const ty = target.body.y;
        const tAng = target.body.angle || 0;
        const hullR = Math.max(18, target.body.radius || (target.def && target.def.radius) || 36);

        if (isBlocked || isJamming) {
          // Shield-rim mist splash + curved rim glow (muted cyan when blocked; bright violet-indigo when jamming!)
          stamp(isJamming ? sprites.violet : sprites.cyan, ex, ey, (isJamming ? 42 : 30) * sc, isJamming ? 0.96 : 0.88);
          stamp(sprites.magenta, ex, ey, (isJamming ? 28 : 20) * sc, isJamming ? 0.82 : 0.38);
          if (isJamming) stamp(sprites.whiteCore, ex, ey, 15 * sc, 0.90);
          ctx.globalAlpha = 1;

          const sr = (target.def && target.def.shieldRadius) || hullR * 1.32;
          const hitAng = Math.atan2(ey - ty, ex - tx);
          const arcSpan = Math.min(0.56, (44 * sc) / Math.max(24, sr));
          ctx.strokeStyle = isJamming ? 'rgba(192, 132, 252, 0.62)' : 'rgba(186, 230, 253, 0.36)';
          ctx.lineWidth = (isJamming ? 12 : 9.5) * sc;
          ctx.beginPath();
          ctx.arc(tx, ty, sr, hitAng - arcSpan, hitAng + arcSpan);
          ctx.stroke();

          ctx.strokeStyle = isJamming ? 'rgba(245, 208, 254, 0.90)' : 'rgba(224, 242, 254, 0.62)';
          ctx.lineWidth = (isJamming ? 3.4 : 2.6) * sc;
          ctx.beginPath();
          ctx.arc(tx, ty, sr, hitAng - arcSpan * 0.78, hitAng + arcSpan * 0.78);
          ctx.stroke();
        }

        // Crawling branching surface electricity ONLY on exposed hull when actually frying an active system on that arc (NEVER on shields!)
        const isFrying = Boolean(td.isFrying);
        const showHullArcs = !isBlocked && !isJamming && isFrying;
        if (showHullArcs) {
          stamp(sprites.violet, ex, ey, 42 * sc, 0.94);
          stamp(sprites.magenta, ex, ey, 25 * sc, 0.85);
          stamp(sprites.whiteCore, ex, ey, 14 * sc, 0.90);
          ctx.globalAlpha = 1;

          // Transform impact point into target ship's local hull frame
          const cosA = Math.cos(-tAng);
          const sinA = Math.sin(-tAng);
          const impLX = (ex - tx) * cosA - (ey - ty) * sinA;
          const impLY = (ex - tx) * sinA + (ey - ty) * cosA;
          const impDist = Math.max(1, Math.hypot(impLX, impLY));
          const inX = -impLX / impDist;
          const inY = -impLY / impDist;
          const latX = -inY;
          const latY = inX;

          const isElongated = hullR >= 80;
          const clipRx = hullR * 1.02;
          const clipRy = hullR * (isElongated ? 0.44 : 0.70);
          const dests = [];
          if (target.weapons && target.weapons.length > 0) {
            for (let w = 0; w < target.weapons.length && dests.length < 4; w++) {
              const tw = target.weapons[w];
              const m = tw && tw.mount;
              if (!m) continue;
              const mx = typeof m.offsetX === 'number' ? m.offsetX : typeof m.x === 'number' ? m.x : 0;
              const my = typeof m.offsetY === 'number' ? m.offsetY : typeof m.y === 'number' ? m.y : 0;
              dests.push([
                HB.Math.clamp(mx, -clipRx * 0.86, clipRx * 0.86),
                HB.Math.clamp(my, -clipRy * 0.88, clipRy * 0.88)
              ]);
            }
          }
          const fallbackPts = [
            [inX * clipRx * 0.25, clipRy * 0.42],
            [inX * clipRx * 0.25, -clipRy * 0.42],
            [inX * clipRx * 0.62, clipRy * 0.24],
            [inX * clipRx * 0.62, -clipRy * 0.24],
            [inX * clipRx * 0.78, 0],
            [0, 0]
          ];
          for (let f = 0; dests.length < 6 && f < fallbackPts.length; f++) {
            dests.push(fallbackPts[f]);
          }

          const arcScale = Math.max(0.75, Math.min(2.2, hullR / 78));
          const arcCount = 5;

          ctx.save();
          ctx.translate(tx, ty);
          ctx.rotate(tAng);

          ctx.beginPath();
          ctx.ellipse(0, 0, clipRx, clipRy, 0, 0, HB.Math.TWO_PI);
          ctx.clip();

          for (let k = 0; k < arcCount; k++) {
            const speed = 1.48 + (k % 3) * 0.34;
            const rawPhase = nowSec * speed + k * 0.217 + s * 0.37;
            const cycle = rawPhase - Math.floor(rawPhase);
            const cycleId = Math.floor(rawPhase);
            const seed = cycleId * 13.37 + k * 7.91 + (target.id || 1) * 3.13;

            const headU = Math.min(1, cycle / 0.62);
            const tailU = Math.max(0, (cycle - 0.30) / 0.70);
            if (headU <= tailU + 0.02) continue;

            const fadeIn = Math.sin(Math.min(1, cycle / 0.14) * Math.PI * 0.5);
            const alpha = fadeIn * (1 - tailU) * 0.94;
            if (alpha <= 0.02) continue;

            const dest = dests[(cycleId + k) % dests.length];
            const dX = dest[0];
            const dY = dest[1];

            const sideSign = Math.sin(seed * 4.7) >= 0 ? 1 : -1;
            const bend = sideSign * clipRy * (0.32 + 0.30 * Math.abs(Math.cos(seed * 2.3)));
            const midX = HB.Math.clamp((impLX + dX) * 0.5 + latX * bend * 0.5, -clipRx * 0.9, clipRx * 0.9);
            const midY = HB.Math.clamp((impLY + dY) * 0.5 + latY * bend, -clipRy * 0.85, clipRy * 0.85);

            const segs = 10;
            const pts = [];
            const jitterAmp = clipRy * 0.16;
            for (let j = 0; j <= segs; j++) {
              const u = tailU + (headU - tailU) * (j / segs);
              const inv = 1 - u;
              const bx = inv * inv * impLX + 2 * inv * u * midX + u * u * dX;
              const by = inv * inv * impLY + 2 * inv * u * midY + u * u * dY;
              const env = Math.sin(u * Math.PI);
              const w1 = Math.sin(nowSec * 14.5 + u * 11.0 + seed) * 0.65;
              const w2 = Math.cos(nowSec * 21.0 - u * 17.5 + seed * 1.7) * 0.35;
              const off = (w1 + w2) * jitterAmp * env;
              pts.push([bx + latX * off, by + latY * off]);
            }

            this._drawFuzzyElectricArc(ctx, pts, 7.6 * arcScale, 1.45 * arcScale, alpha, 'violet');

            const tip = pts[pts.length - 1];
            if (headU < 0.98 && tip) {
              stamp(sprites.magenta, tip[0], tip[1], 11.0 * arcScale, alpha * 0.85);
              stamp(sprites.whiteCore, tip[0], tip[1], 5.0 * arcScale, alpha * 0.72);
              ctx.globalAlpha = 1;
            }

            if (headU > 0.44 && tailU < 0.56) {
              const bU = 0.46;
              const bInv = 1 - bU;
              const bsx = bInv * bInv * impLX + 2 * bInv * bU * midX + bU * bU * dX;
              const bsy = bInv * bInv * impLY + 2 * bInv * bU * midY + bU * bU * dY;
              const branchGrowth = Math.min(1, (headU - 0.44) / 0.36);
              const bLen = clipRy * (0.48 + 0.24 * Math.abs(Math.sin(seed * 3.1))) * branchGrowth;
              const bAng = Math.atan2(dY - impLY, dX - impLX) + sideSign * (0.65 + 0.25 * Math.sin(seed));
              const bex = bsx + Math.cos(bAng) * bLen;
              const bey = bsy + Math.sin(bAng) * bLen;
              const bNx = -Math.sin(bAng);
              const bNy = Math.cos(bAng);
              const bPts = [];
              for (let bj = 0; bj <= 4; bj++) {
                const bu = bj / 4;
                const bEnv = Math.sin(bu * Math.PI);
                const bOff = Math.sin(nowSec * 16 + bu * 9 + seed * 2.1) * (clipRy * 0.09) * bEnv;
                bPts.push([bsx + (bex - bsx) * bu + bNx * bOff, bsy + (bey - bsy) * bu + bNy * bOff]);
              }
              this._drawFuzzyElectricArc(ctx, bPts, 4.8 * arcScale, 0.95 * arcScale, alpha * 0.76, 'violet');
            }
          }

          ctx.restore();
        } else if (!isBlocked && !isJamming) {
          // Non-frying exposed hull contact glow (no eligible unfried mounts on this arc): soft violet tip spark, zero fake frying arcs
          stamp(sprites.violet, ex, ey, 26 * sc, 0.72);
          stamp(sprites.magenta, ex, ey, 14 * sc, 0.62);
          ctx.globalAlpha = 1;
        }

        // Ion fry-charge ring: ONLY draws when actively charging a real mount fry on an exposed arc!
        if (!isBlocked && !isJamming && isFrying && ionCharge > 0.02) {
          const ringR = (15 + ionCharge * 9) * Math.max(0.85, sc * 0.85);
          const flicker = ionCharge > 0.8 ? 0.65 + 0.35 * Math.sin(nowSec * 42) : 1;
          ctx.globalAlpha = 0.32 * flicker;
          ctx.strokeStyle = '#818cf8';
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.arc(ex, ey, ringR, 0, HB.Math.TWO_PI);
          ctx.stroke();
          ctx.globalAlpha = 0.95 * flicker;
          ctx.strokeStyle = '#e9d5ff';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.arc(ex, ey, ringR, -Math.PI / 2, -Math.PI / 2 + ionCharge * HB.Math.TWO_PI);
          ctx.stroke();
        }
      } else if (!hasLatch) {
        // Soft probing airbrushed tip glow when firing into open space
        stamp(sprites.violet, ex, ey, 16 * sc, 0.58);
        stamp(sprites.magenta, ex, ey, 8 * sc, 0.50);
        ctx.globalAlpha = 1;
      }
    }
  };

  Object.assign(HB.Renderer.prototype, vaultMethods);
})(window);
