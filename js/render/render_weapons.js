(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  if (!HB.Renderer) return;
  const INK = HB.Palette.INK;
  const RGB = HB.Palette.RGB;
  const rgba = HB.Color.rgba;

  function _drawMlrsOrBreacherTrail(r, ctx, p, w, vs) {
    const isBreacher = w.trailStyle === 'breacher';
    r._drawTaperedRibbon(ctx, p.trail, p.x, p.y, (isBreacher ? 2.3 : 1.85) * vs, 'rgba(242, 232, 218, 0.50)', 'rgba(220, 210, 198, 0)', false);
    if (p.ignited) {
      r._drawTaperedRibbon(ctx, p.trail.slice(-5), p.x, p.y, (isBreacher ? 1.5 : 1.1) * vs, 'rgba(255, 168, 86, 0.84)', 'rgba(255, 128, 56, 0)', true);
    }
  }

  function _drawOrbOrMortarTrail(r, ctx, p, w, vs) {
    const rgb = '43, 228, 200';
    const hw = Math.max(2.4, (w.projectileRadius || 4) * (w.trailStyle === 'orb' ? 0.55 : 0.78)) * vs;
    r._drawTaperedRibbon(ctx, p.trail, p.x, p.y, hw, `rgba(${rgb}, 0.66)`, `rgba(${rgb}, 0)`, true);
    r._drawTaperedRibbon(ctx, p.trail.slice(-5), p.x, p.y, hw * 0.48, 'rgba(236, 255, 251, 0.90)', `rgba(${rgb}, 0)`, true);
  }

  const PROJECTILE_TRAIL_DRAWERS = {
    swarm: (r, ctx, p, w, vs) => {
      // Class 1 — Interceptor Missiles: razor-thin ice-cyan/silver vapor thread (zero heavy smoke!)
      r._drawTaperedRibbon(ctx, p.trail, p.x, p.y, 1.05 * vs, 'rgba(125, 211, 252, 0.56)', 'rgba(56, 189, 248, 0)', false);
      r._drawTaperedRibbon(ctx, p.trail.slice(-5), p.x, p.y, 0.85 * vs, 'rgba(224, 247, 255, 0.90)', 'rgba(56, 189, 248, 0)', true);
    },
    rocket: (r, ctx, p, w, vs) => {
      // Class 2 — Assault Rockets: unmistakable 2-stage contrast
      if (p.ignited) {
        r._drawTaperedRibbon(ctx, p.trail, p.x, p.y, 3.0 * vs, 'rgba(253, 230, 138, 0.44)', 'rgba(251, 191, 36, 0)', false);
        r._drawTaperedRibbon(ctx, p.trail.slice(-10), p.x, p.y, 2.35 * vs, 'rgba(251, 191, 36, 0.86)', 'rgba(245, 158, 11, 0)', true);
        r._drawTaperedRibbon(ctx, p.trail.slice(-5), p.x, p.y, 1.2 * vs, 'rgba(255, 251, 224, 0.96)', 'rgba(253, 224, 71, 0)', true);
      } else {
        r._drawTaperedRibbon(ctx, p.trail, p.x, p.y, 1.15 * vs, 'rgba(160, 178, 198, 0.24)', 'rgba(140, 160, 182, 0)', false);
      }
    },
    torpedo: (r, ctx, p, w, vs) => {
      // Bold tapered amber-white Siege Torpedo booster ribbon
      const tSc = Math.min(vs, 1.85);
      r._drawTaperedRibbon(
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
        r._drawTaperedRibbon(ctx, p.trail.slice(-6), p.x, p.y, 1.5 * tSc, 'rgba(255, 248, 216, 0.90)', 'rgba(255, 165, 84, 0)', true);
      }
    },
    mlrs: _drawMlrsOrBreacherTrail,
    breacher: _drawMlrsOrBreacherTrail,
    flanker: (r, ctx, p, w, vs) => {
      // Class 3 — Pincer Cruise Missiles: thick billowing ivory-grey curling Macross smoke + fiery crimson-orange nozzle flare!
      const fSc = Math.min(vs, 1.65);
      r._drawTaperedRibbon(ctx, p.trail, p.x, p.y, 5.0 * fSc, 'rgba(148, 163, 184, 0.34)', 'rgba(148, 163, 184, 0)', false);
      r._drawTaperedRibbon(ctx, p.trail, p.x, p.y, 2.9 * fSc, 'rgba(248, 250, 252, 0.84)', 'rgba(226, 232, 240, 0)', false);
      if (p.ignited) {
        r._drawTaperedRibbon(ctx, p.trail.slice(-11), p.x, p.y, 2.4 * fSc, 'rgba(255, 82, 50, 0.94)', 'rgba(239, 68, 68, 0)', true);
        r._drawTaperedRibbon(ctx, p.trail.slice(-5), p.x, p.y, 1.15 * fSc, 'rgba(255, 238, 224, 0.98)', 'rgba(255, 122, 68, 0)', true);
      }
    },
    plasma_jet: (r, ctx, p, w, vs) => {
      // Superheated emerald-teal Plasma Torch wake
      r._drawTaperedRibbon(ctx, p.trail, p.x, p.y, 3.8 * vs, 'rgba(43, 228, 200, 0.72)', 'rgba(16, 185, 129, 0)', true);
      r._drawTaperedRibbon(ctx, p.trail.slice(-5), p.x, p.y, 1.9 * vs, 'rgba(236, 255, 251, 0.94)', 'rgba(43, 228, 200, 0)', true);
    },
    shield_disruptor: (r, ctx, p, w, vs) => {
      // Electric resonant cyan-white phase pulse wake
      r._drawTaperedRibbon(ctx, p.trail, p.x, p.y, 4.2 * vs, 'rgba(34, 211, 238, 0.66)', 'rgba(34, 211, 238, 0)', true);
      r._drawTaperedRibbon(ctx, p.trail.slice(-5), p.x, p.y, 2.0 * vs, 'rgba(236, 254, 255, 0.92)', 'rgba(56, 189, 248, 0)', true);
    },
    macross: (r, ctx, p) => {
      // Capital Pincer Cruise (Missile Storm — 32× 360° VLS)
      r._drawTaperedRibbon(ctx, p.trail, p.x, p.y, 9.4, 'rgba(148, 163, 184, 0.36)', 'rgba(148, 163, 184, 0)', false);
      r._drawTaperedRibbon(ctx, p.trail, p.x, p.y, 5.4, 'rgba(248, 250, 252, 0.88)', 'rgba(226, 232, 240, 0)', false);
      if (p.ignited) {
        r._drawTaperedRibbon(ctx, p.trail.slice(-11), p.x, p.y, 4.4, 'rgba(255, 82, 50, 0.95)', 'rgba(239, 68, 68, 0)', true);
        r._drawTaperedRibbon(ctx, p.trail.slice(-5), p.x, p.y, 2.0, 'rgba(255, 240, 224, 0.98)', 'rgba(255, 122, 68, 0)', true);
      }
    },
    plasma_torpedo: (r, ctx, p) => {
      // Colossal SFB emerald-cyan solar plasma sun wake (scales with live warhead energy!)
      const pMult = typeof p.getPlasmaEnergyMult === 'function' ? p.getPlasmaEnergyMult() : 1.0;
      const hw = Math.max(10, (p.radius || 32) * (0.72 + 0.32 * pMult));
      r._drawTaperedRibbon(ctx, p.trail, p.x, p.y, hw, `rgba(52, 245, 197, ${(0.42 + 0.34 * pMult).toFixed(3)})`, 'rgba(16, 185, 129, 0)', true);
      r._drawTaperedRibbon(ctx, p.trail.slice(-7), p.x, p.y, hw * 0.45, 'rgba(240, 255, 250, 0.92)', 'rgba(52, 245, 197, 0)', true);
    },
    photon_torpedo: (r, ctx, p, w) => {
      // Iconic Star Trek blazing crimson-red photon torpedo wake + molten rose-white core streak
      const hw = Math.max(18, (w.projectileRadius || 44) * 0.62);
      r._drawTaperedRibbon(ctx, p.trail, p.x, p.y, hw, 'rgba(235, 22, 48, 0.80)', 'rgba(180, 12, 32, 0)', true);
      r._drawTaperedRibbon(ctx, p.trail.slice(-8), p.x, p.y, hw * 0.44, 'rgba(255, 210, 218, 0.96)', 'rgba(255, 48, 76, 0)', true);
    },
    hellbore: (r, ctx, p) => {
      // Blazing Hydran crimson-gold enveloping fusion comet tail
      r._drawTaperedRibbon(ctx, p.trail, p.x, p.y, 22, 'rgba(255, 76, 98, 0.78)', 'rgba(255, 62, 72, 0)', true);
      r._drawTaperedRibbon(ctx, p.trail.slice(-7), p.x, p.y, 9.5, 'rgba(255, 238, 178, 0.96)', 'rgba(255, 148, 72, 0)', true);
    },
    rail: (r, ctx, p, w, vs) => {
      // Hypervelocity electromagnetic silver-white & pale-blue Railgun / Heavy Railgun ionized wake
      const hw = Math.max(4.8, (w.projectileRadius || 6) * 1.18) * vs;
      r._drawTaperedRibbon(ctx, p.trail, p.x, p.y, hw, 'rgba(147, 197, 253, 0.82)', 'rgba(59, 130, 246, 0)', true);
      r._drawTaperedRibbon(ctx, p.trail.slice(-9), p.x, p.y, hw * 0.46, 'rgba(248, 252, 255, 0.98)', 'rgba(186, 230, 253, 0)', true);
    },
    twin_cannon: (r, ctx, p, w, vs) => {
      // Heavy naval artillery golden-amber tracer ribbon
      const hw = Math.max(4.2, (w.projectileRadius || 5) * 1.15) * vs;
      r._drawTaperedRibbon(ctx, p.trail, p.x, p.y, hw, 'rgba(251, 176, 48, 0.74)', 'rgba(249, 115, 22, 0)', true);
      r._drawTaperedRibbon(ctx, p.trail.slice(-6), p.x, p.y, hw * 0.46, 'rgba(255, 248, 214, 0.94)', 'rgba(251, 191, 36, 0)', true);
    },
    plasma_bolt: (r, ctx, p, w, vs) => {
      // Menacing luminous emerald-teal Plasma Bolt spear ribbon
      const hw = Math.max(5.2, (w.projectileRadius || 5.8) * 1.45) * vs;
      r._drawTaperedRibbon(ctx, p.trail, p.x, p.y, hw, 'rgba(43, 228, 200, 0.84)', 'rgba(16, 185, 129, 0)', true);
      r._drawTaperedRibbon(ctx, p.trail.slice(-7), p.x, p.y, hw * 0.48, 'rgba(236, 255, 251, 0.96)', 'rgba(43, 228, 200, 0)', true);
    },
    rotary: (r, ctx, p, w, vs) => {
      // Heavy Autocannon: naval Phalanx / Expanse PDC 1-in-3 tracer cadence!
      const isHotTracer = Math.floor((p.swirlPhase || 0) * 10) % 3 === 0;
      const hw = Math.max(2.6, (w.projectileRadius || 3.5) * (isHotTracer ? 1.15 : 0.72)) * vs;
      if (isHotTracer) {
        r._drawTaperedRibbon(ctx, p.trail, p.x, p.y, hw, 'rgba(255, 124, 36, 0.88)', 'rgba(234, 88, 12, 0)', true);
        r._drawTaperedRibbon(ctx, p.trail.slice(-5), p.x, p.y, hw * 0.46, 'rgba(255, 248, 210, 0.96)', 'rgba(255, 130, 42, 0)', true);
      } else {
        r._drawTaperedRibbon(ctx, p.trail.slice(-6), p.x, p.y, hw, 'rgba(148, 163, 184, 0.42)', 'rgba(100, 116, 139, 0)', false);
      }
    },
    ballistic: (r, ctx, p, w, vs) => {
      // Autocannon (Small LMB): crisp ultra-slender pale-gold gunpod needle streak
      const hw = 1.35 * vs;
      r._drawTaperedRibbon(ctx, p.trail.slice(-6), p.x, p.y, hw, 'rgba(255, 206, 108, 0.54)', 'rgba(255, 184, 77, 0)', true);
      r._drawTaperedRibbon(ctx, p.trail.slice(-4), p.x, p.y, hw * 0.48, 'rgba(255, 250, 228, 0.88)', 'rgba(255, 214, 128, 0)', true);
    },
    shrapnel: (r, ctx, p, w, vs) => {
      // Shrapnel Cannon (Small LMB): short smoky gunsmoke wisp + hot ember-orange spark tail
      const hw = 2.0 * vs;
      r._drawTaperedRibbon(ctx, p.trail, p.x, p.y, hw * 1.15, 'rgba(148, 163, 184, 0.34)', 'rgba(100, 116, 139, 0)', false);
      r._drawTaperedRibbon(ctx, p.trail.slice(-5), p.x, p.y, hw * 0.72, 'rgba(249, 115, 22, 0.82)', 'rgba(234, 88, 12, 0)', true);
    },
    orb: _drawOrbOrMortarTrail,
    mortar: _drawOrbOrMortarTrail,
    plasma: (r, ctx, p, w, vs) => {
      // Sleek tapered emerald-teal turbolaser ribbon (Plasma Cannon & Plasma Battery)
      const hw = (w.mountSize === 'small' ? 2.0 : 4.6) * vs;
      r._drawTaperedRibbon(ctx, p.trail, p.x, p.y, hw, 'rgba(43, 228, 200, 0.78)', 'rgba(16, 185, 129, 0)', true);
      r._drawTaperedRibbon(ctx, p.trail.slice(-6), p.x, p.y, hw * 0.46, 'rgba(236, 255, 251, 0.94)', 'rgba(43, 228, 200, 0)', true);
    }
  };

  /**
   * 2D Canvas Renderer for Hullbreaker.
   * Built around true world-space coordinates, zoom-adaptive multi-scale parallax grid,
   * readable geometric warship hulls, directional shield/armor arcs, and off-screen telemetry.
   */

  const mixinMethods = {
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
    },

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
          const trailDrawer =
            w.trailStyle === 'plasma' && w.isIon ? null : PROJECTILE_TRAIL_DRAWERS[w.trailStyle];
          if (trailDrawer) {
            trailDrawer(this, ctx, p, w, vs);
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
          ctx.strokeStyle = INK;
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
          ctx.strokeStyle = INK;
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
          ctx.strokeStyle = INK;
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
          ctx.strokeStyle = INK;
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
          ctx.strokeStyle = INK;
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
          ctx.strokeStyle = INK;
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
          ctx.strokeStyle = INK;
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
          ctx.strokeStyle = INK;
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
          ctx.strokeStyle = isFlashing ? '#ffffff' : INK;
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
          ctx.strokeStyle = INK;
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
          ctx.strokeStyle = INK;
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
          ctx.strokeStyle = INK;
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
          ctx.strokeStyle = INK;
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
          ctx.strokeStyle = INK;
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
          ctx.strokeStyle = INK;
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
          ctx.strokeStyle = INK;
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
          ctx.strokeStyle = INK;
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
          ctx.strokeStyle = INK;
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
    },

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
    },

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
    },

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
  };

  Object.assign(HB.Renderer.prototype, mixinMethods);

  HB.RenderWeapons = {
    methods: mixinMethods
  };
})(window);
