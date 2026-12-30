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
    const hw = Math.max(2.4, (w.projectileRadius || 4) * (w.trailStyle === 'orb' ? 0.55 : 0.78)) * vs;
    r._drawTaperedRibbon(ctx, p.trail, p.x, p.y, hw, rgba(RGB.PLASMA, 0.66), rgba(RGB.PLASMA, 0), true);
    r._drawTaperedRibbon(ctx, p.trail.slice(-5), p.x, p.y, hw * 0.48, 'rgba(236, 255, 251, 0.90)', rgba(RGB.PLASMA, 0), true);
  }

  const PROJECTILE_TRAIL_DRAWERS = {
    swarm: (r, ctx, p, w, vs) => {
      // Class 1 — Interceptor Missiles: razor-clean Butterfly-Bloom ice-cyan & backlit white vapor contrail (zero heavy smoke!)
      r._drawTaperedRibbon(ctx, p.trail, p.x, p.y, 1.55 * vs, rgba(RGB.SKY_LIGHT, 0.64), rgba(RGB.SKY, 0), false);
      r._drawTaperedRibbon(ctx, p.trail.slice(-14), p.x, p.y, 1.25 * vs, 'rgba(224, 247, 255, 0.96)', rgba(RGB.SKY, 0), true);
    },
    rocket: (r, ctx, p, w, vs) => {
      // Class 2 — Fighter Assault Rockets vs Bomber Thermite Assault Rockets: unmistakable 2-stage contrast
      const isThermiteRibbon = (w.quadBurnDamage || 0) > 0;
      const tr = p.trail;
      if (!p.ignited) {
        r._drawTaperedRibbon(
          ctx,
          tr,
          p.x,
          p.y,
          (isThermiteRibbon ? 1.5 : 1.25) * vs,
          'rgba(148, 163, 184, 0.30)',
          'rgba(140, 160, 182, 0)',
          false
        );
        return;
      }

      // Separate pre-ignition cold-drop curve from post-ignition booster burn so ignition pops cleanly!
      let firstHot = -1;
      for (let i = 0; i < tr.length; i++) {
        if (tr[i].ignited !== false) {
          firstHot = i;
          break;
        }
      }
      if (firstHot > 0) {
        const coldSlice = tr.slice(0, firstHot);
        const pivot = tr[firstHot];
        r._drawTaperedRibbon(
          ctx,
          coldSlice,
          pivot.x,
          pivot.y,
          (isThermiteRibbon ? 1.4 : 1.15) * vs,
          'rgba(148, 163, 184, 0.24)',
          'rgba(140, 160, 182, 0)',
          false
        );
      }
      const hotTrail = firstHot > 0 ? tr.slice(firstHot) : tr;
      if (isThermiteRibbon) {
        // Glowing crimson furnace core winding INSIDE the cel-inked black charcoal smoke coils!
        r._drawTaperedRibbon(ctx, hotTrail.slice(-18), p.x, p.y, 3.9 * vs, 'rgba(220, 38, 38, 0.76)', 'rgba(127, 29, 29, 0)', true);
        r._drawTaperedRibbon(ctx, hotTrail.slice(-10), p.x, p.y, 2.3 * vs, 'rgba(255, 115, 56, 0.90)', 'rgba(220, 38, 38, 0)', true);
        r._drawTaperedRibbon(ctx, hotTrail.slice(-6), p.x, p.y, 1.3 * vs, 'rgba(254, 226, 200, 0.96)', 'rgba(255, 115, 56, 0)', true);
      } else {
        r._drawTaperedRibbon(ctx, hotTrail, p.x, p.y, 3.8 * vs, 'rgba(251, 191, 36, 0.44)', rgba(RGB.AMBER, 0), true);
        r._drawTaperedRibbon(ctx, hotTrail.slice(-12), p.x, p.y, 2.5 * vs, rgba(RGB.AMBER, 0.88), rgba(RGB.WARN, 0), true);
        r._drawTaperedRibbon(ctx, hotTrail.slice(-7), p.x, p.y, 1.3 * vs, 'rgba(255, 251, 224, 0.96)', 'rgba(253, 224, 71, 0)', true);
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
      // Class 3 — Two-Stage Pincer Cruise Missiles:
      // Stage 1: 1984 Macross sculpted 2-tone cel-shaded smoke ribbon (dark ink edge + slate shadow + ivory sunlit rim + golden solid-booster tail)
      // Stage 2: Razor backlit crimson-rose ramjet spear + fading hairline snap-lock sightline!
      const fSc = Math.min(vs, 1.65);
      const tr = p.trail;
      let firstStaged = -1;
      for (let i = 0; i < tr.length; i++) {
        if (tr[i].staged) {
          firstStaged = i;
          break;
        }
      }
      const s1Pts = firstStaged >= 0 ? tr.slice(0, firstStaged + 1) : tr;
      const s1HeadX = firstStaged >= 0 ? tr[firstStaged].x : p.x;
      const s1HeadY = firstStaged >= 0 ? tr[firstStaged].y : p.y;

      if (s1Pts.length >= 2) {
        // Dark cel ink silhouette rim -> cool slate shadow underside -> bright ivory sunlit upper ribbon
        r._drawTaperedRibbon(ctx, s1Pts, s1HeadX, s1HeadY, 5.6 * fSc, 'rgba(9, 13, 22, 0.62)', 'rgba(9, 13, 22, 0)', false);
        r._drawTaperedRibbon(ctx, s1Pts, s1HeadX, s1HeadY, 4.3 * fSc, 'rgba(148, 163, 184, 0.84)', 'rgba(100, 116, 139, 0)', false);
        r._drawTaperedRibbon(ctx, s1Pts, s1HeadX, s1HeadY, 2.5 * fSc, 'rgba(248, 250, 252, 0.94)', 'rgba(226, 232, 240, 0)', false);
        if (!p.boosterStaged) {
          r._drawTaperedRibbon(ctx, s1Pts.slice(-9), p.x, p.y, 2.3 * fSc, 'rgba(251, 191, 36, 0.92)', 'rgba(245, 158, 11, 0)', true);
          r._drawTaperedRibbon(ctx, s1Pts.slice(-5), p.x, p.y, 1.15 * fSc, 'rgba(255, 251, 235, 0.96)', 'rgba(251, 191, 36, 0)', true);
        }
      }

      if (p.boosterStaged) {
        const s2Pts = firstStaged >= 0 ? tr.slice(firstStaged) : tr.slice(-6);
        if (s2Pts.length >= 1) {
          r._drawTaperedRibbon(ctx, s2Pts, p.x, p.y, 3.6 * fSc, 'rgba(244, 63, 94, 0.90)', 'rgba(225, 29, 72, 0)', true);
          r._drawTaperedRibbon(ctx, s2Pts.slice(-10), p.x, p.y, 1.45 * fSc, 'rgba(255, 228, 230, 0.98)', 'rgba(251, 113, 133, 0)', true);
        }

        // Brief hairline crimson snap-lock sightline + intercept diamond flashed on booster separation
        if (p.seekerPaintTimer > 0 && isFinite(p.lockTargetX) && isFinite(p.lockTargetY)) {
          const paintDur = (w && w.seekerPaintDuration) || 0.34;
          const a = HB.Math.clamp(p.seekerPaintTimer / Math.max(0.05, paintDur), 0, 1);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = `rgba(251, 113, 133, ${(a * 0.68).toFixed(2)})`;
          ctx.lineWidth = 1.25 * fSc;
          ctx.setLineDash([7 * fSc, 5 * fSc]);
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.lockTargetX, p.lockTargetY);
          ctx.stroke();

          ctx.setLineDash([]);
          const dr = 5.5 * fSc;
          ctx.strokeStyle = `rgba(255, 228, 230, ${(a * 0.85).toFixed(2)})`;
          ctx.beginPath();
          ctx.moveTo(p.lockTargetX, p.lockTargetY - dr);
          ctx.lineTo(p.lockTargetX + dr, p.lockTargetY);
          ctx.lineTo(p.lockTargetX, p.lockTargetY + dr);
          ctx.lineTo(p.lockTargetX - dr, p.lockTargetY);
          ctx.closePath();
          ctx.stroke();
          ctx.restore();
        }
      }
    },
    plasma_jet: (r, ctx, p, w, vs) => {
      // Superheated emerald-teal Plasma Torch wake
      r._drawTaperedRibbon(ctx, p.trail, p.x, p.y, 3.8 * vs, rgba(RGB.PLASMA, 0.72), rgba(RGB.EMERALD, 0), true);
      r._drawTaperedRibbon(ctx, p.trail.slice(-5), p.x, p.y, 1.9 * vs, 'rgba(236, 255, 251, 0.94)', rgba(RGB.PLASMA, 0), true);
    },
    shield_disruptor: (r, ctx, p, w, vs) => {
      // Electric resonant cyan-white phase pulse wake
      r._drawTaperedRibbon(ctx, p.trail, p.x, p.y, 4.2 * vs, 'rgba(34, 211, 238, 0.66)', 'rgba(34, 211, 238, 0)', true);
      r._drawTaperedRibbon(ctx, p.trail.slice(-5), p.x, p.y, 2.0 * vs, 'rgba(236, 254, 255, 0.92)', rgba(RGB.SKY, 0), true);
    },
    macross: (r, ctx, p) => {
      // Capital Pincer Cruise (Missile Storm — 32× 360° VLS)
      r._drawTaperedRibbon(ctx, p.trail, p.x, p.y, 9.4, rgba(RGB.SLATE, 0.36), rgba(RGB.SLATE, 0), false);
      r._drawTaperedRibbon(ctx, p.trail, p.x, p.y, 5.4, 'rgba(248, 250, 252, 0.88)', 'rgba(226, 232, 240, 0)', false);
      if (p.ignited) {
        r._drawTaperedRibbon(ctx, p.trail.slice(-11), p.x, p.y, 4.4, 'rgba(255, 82, 50, 0.95)', rgba(RGB.HOSTILE, 0), true);
        r._drawTaperedRibbon(ctx, p.trail.slice(-5), p.x, p.y, 2.0, 'rgba(255, 240, 224, 0.98)', 'rgba(255, 122, 68, 0)', true);
      }
    },
    plasma_torpedo: (r, ctx, p) => {
      // Colossal SFB emerald-cyan solar plasma sun wake (scales with live warhead energy!)
      const pMult = typeof p.getPlasmaEnergyMult === 'function' ? p.getPlasmaEnergyMult() : 1.0;
      const hw = Math.max(10, (p.radius || 32) * (0.72 + 0.32 * pMult));
      r._drawTaperedRibbon(ctx, p.trail, p.x, p.y, hw, `rgba(52, 245, 197, ${(0.42 + 0.34 * pMult).toFixed(3)})`, rgba(RGB.EMERALD, 0), true);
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
      r._drawTaperedRibbon(ctx, p.trail.slice(-6), p.x, p.y, hw * 0.46, 'rgba(255, 248, 214, 0.94)', rgba(RGB.AMBER, 0), true);
    },
    plasma_bolt: (r, ctx, p, w, vs) => {
      // Short luminous Reactor Viridian vapor wake behind volatile LMB plasma globule (no rigid laser stick!)
      const hw = Math.max(4.4, (w.projectileRadius || 6.4) * 1.15) * vs;
      r._drawTaperedRibbon(ctx, p.trail.slice(-7), p.x, p.y, hw, rgba(RGB.PLASMA, 0.52), rgba(RGB.EMERALD, 0), true);
      r._drawTaperedRibbon(ctx, p.trail.slice(-4), p.x, p.y, hw * 0.42, 'rgba(240, 253, 244, 0.78)', rgba(RGB.PLASMA, 0), true);
    },
    rotary: (r, ctx, p, w, vs) => {
      // Flak Cannon: crisp hot-amber AA tracer streak with slate-smoke wake (high readability from Bomber/Fighter zoom without whiteout)
      const hw = Math.max(2.35, (w.projectileRadius || 3.2) * 0.82) * vs;
      r._drawTaperedRibbon(ctx, p.trail.slice(-8), p.x, p.y, hw, 'rgba(245, 158, 11, 0.82)', 'rgba(148, 163, 184, 0)', false);
      r._drawTaperedRibbon(ctx, p.trail.slice(-5), p.x, p.y, hw * 0.52, 'rgba(255, 251, 235, 0.96)', 'rgba(251, 191, 36, 0)', true);
    },
    ballistic: (r, ctx, p, w, vs) => {
      // Autocannon (Small LMB): Hard-Sci-Fi Needle Stitch — razor-long tungsten-orange & incandescent white optical motion-blur streak
      const hw = 2.0 * vs;
      r._drawTaperedRibbon(ctx, p.trail, p.x, p.y, hw, 'rgba(249, 115, 22, 0.76)', 'rgba(234, 88, 12, 0)', true);
      r._drawTaperedRibbon(ctx, p.trail.slice(-6), p.x, p.y, hw * 0.48, 'rgba(255, 251, 235, 0.98)', 'rgba(251, 191, 36, 0)', true);
    },
    shrapnel: (r, ctx, p, w, vs) => {
      // Shrapnel Cannon ("Canister Crack"): pre-crack glowing slug tail -> 5 cooling orange-amber tumbling shard streaks
      if (p.canisterCracked === false && !p.isCanisterCore) return;
      const hw = 2.0 * vs;
      if (p.canisterCracked === false) {
        r._drawTaperedRibbon(ctx, p.trail, p.x, p.y, hw * 1.15, 'rgba(251, 191, 36, 0.90)', 'rgba(249, 115, 22, 0)', true);
        return;
      }
      const heat = HB.Math.clamp(1 - (p.distanceTraveled || 0) / Math.max(1, p.maxRange || 340), 0, 1);
      r._drawTaperedRibbon(ctx, p.trail, p.x, p.y, hw * 0.95, rgba(RGB.SLATE, 0.28), rgba(RGB.SLATE, 0), false);
      r._drawTaperedRibbon(
        ctx,
        p.trail.slice(-5),
        p.x,
        p.y,
        hw * (0.55 + 0.35 * heat),
        `rgba(251, 146, 60, ${(0.35 + 0.55 * heat).toFixed(2)})`,
        'rgba(234, 88, 12, 0)',
        true
      );
    },
    orb: _drawOrbOrMortarTrail,
    mortar: _drawOrbOrMortarTrail,
    plasma: (r, ctx, p, w, vs) => {
      // Compact luminous Viridian vapor wake behind rapid MMB Plasma Battery globlets
      const hw = (w.mountSize === 'small' ? 1.8 : 3.2) * vs;
      r._drawTaperedRibbon(ctx, p.trail.slice(-5), p.x, p.y, hw, rgba(RGB.PLASMA, 0.48), rgba(RGB.EMERALD, 0), true);
      r._drawTaperedRibbon(ctx, p.trail.slice(-3), p.x, p.y, hw * 0.44, 'rgba(240, 253, 244, 0.74)', rgba(RGB.PLASMA, 0), true);
    }
  };

  function _drawMlrsOrBreacherBody(renderer, ctx, p, w) {
    // Hand-inked 1984 OVA MLRS / Heavy Breacher Rocket Pod
    const isBreach = w.trailStyle === 'breacher';
    const halfL = w.projectileLength * (isBreach ? 0.62 : 0.54);
    const bodyW = isBreach ? 4.4 : 3.1;

    if (p.ignited) {
      renderer._drawOVAThrusterPlume(
        ctx,
        -halfL,
        0,
        (isBreach ? 18 : 14) + HB.RNG.vfx() * 5,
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
  }

  function _drawIonBoltBody(renderer, ctx, p, w) {
    // Airbrushed Nebula-Braid Double-Helix compressed into a sleek tapered bolt shape
    // Sized proportionally to Medium Plasma Cannon / Railgun before ctx.scale(vs, vs)
    const isSmallIon = w.mountSize === 'small';
    const boltLen = isSmallIon
      ? Math.max(22, (w.projectileLength || 13) * 1.65)
      : Math.max(42, (w.projectileLength || 28) * 1.5);
    const xTail = -boltLen * 0.74;
    const xHead = boltLen * 0.26;
    const span = xHead - xTail;
    const maxAmp = isSmallIon
      ? Math.max(3.0, w.projectileRadius * 0.96)
      : Math.max(5.4, w.projectileRadius * 0.98);
    const waves = isSmallIon ? 1.5 : 1.85;
    const phase = -(p.age || 0) * 16.5 + (p.swirlPhase || 0);
    const sprites = renderer && typeof renderer._getIonGlowSprites === 'function'
      ? renderer._getIonGlowSprites()
      : null;

    const stamp = (sp, x, y, r, alpha) => {
      if (!sp || alpha <= 0.005 || r <= 0.5) return;
      ctx.globalAlpha = alpha;
      ctx.drawImage(sp, x - r, y - r, r * 2, r * 2);
    };

    // Bolt-shaped envelope: fine trailing tail -> widest around u≈0.64 -> crisp spearhead pinch at nose
    const boltEnv = (u) => {
      const clamped = Math.max(0.0001, Math.min(0.9999, u));
      return Math.min(1.0, Math.pow(clamped, 0.58) * Math.pow(1 - clamped, 0.34) * 1.92);
    };

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 1. Soft backlit violet halation enveloping the bolt spine
    const auraGrad = ctx.createLinearGradient(xTail, 0, xHead + 5, 0);
    auraGrad.addColorStop(0, 'rgba(139, 92, 246, 0)');
    auraGrad.addColorStop(0.45, 'rgba(139, 92, 246, 0.14)');
    auraGrad.addColorStop(0.82, 'rgba(168, 85, 247, 0.26)');
    auraGrad.addColorStop(1, 'rgba(233, 213, 255, 0.16)');
    ctx.strokeStyle = auraGrad;
    ctx.lineWidth = maxAmp * 2.4;
    ctx.beginPath();
    ctx.moveTo(xTail + span * 0.1, 0);
    ctx.lineTo(xHead - 1, 0);
    ctx.stroke();

    const samples = isSmallIon ? 14 : 20;

    // 2. Slower, wider 3rd smoky plasma veil helix drifting around the bolt
    if (sprites && sprites.violet) {
      const veilCount = Math.round(samples * 0.65);
      for (let i = 0; i <= veilCount; i++) {
        const u = i / veilCount;
        const env = boltEnv(u);
        const theta = u * waves * 0.62 * HB.Math.TWO_PI + phase * 0.58 + 1.1;
        const px = xTail + span * u;
        const py = Math.sin(theta) * maxAmp * 1.28 * env;
        const rad = (isSmallIon ? 3.8 : 6.2) * (0.35 + 0.65 * env);
        stamp(sprites.violet, px, py, rad, 0.24 * (0.25 + 0.75 * env));
      }
      ctx.globalAlpha = 1;
    }

    // 3. Primary double-helix braid of overlapping airbrushed violet/magenta puffs + crisp twin filaments
    for (let strand = 0; strand < 2; strand++) {
      const sOff = strand === 0 ? 0 : Math.PI;
      if (sprites && sprites.violet && sprites.magenta) {
        for (let i = 0; i <= samples; i++) {
          const u = i / samples;
          const env = boltEnv(u);
          const theta = u * waves * HB.Math.TWO_PI + phase + sOff;
          const z = Math.cos(theta);
          const py = Math.sin(theta) * maxAmp * env;
          const px = xTail + span * u;
          const depth = 0.56 + 0.44 * ((z + 1) * 0.5);
          const swell = 1 + 0.36 * (1 - Math.abs(Math.sin(theta)));
          const sizeEnv = 0.32 + 0.68 * env;
          const fadeTail = Math.min(1, u * 3.2);

          stamp(sprites.violet, px, py, (isSmallIon ? 3.2 : 5.2) * sizeEnv * depth * swell, 0.44 * depth * fadeTail);
          stamp(sprites.magenta, px, py, (isSmallIon ? 1.7 : 2.7) * sizeEnv * depth * swell, 0.42 * depth * fadeTail);
        }
        ctx.globalAlpha = 1;
      }

      // Crisp lavender-white core filament along each helix strand so the braid reads sharply at capital zoom
      const filGrad = ctx.createLinearGradient(xTail, 0, xHead, 0);
      filGrad.addColorStop(0, 'rgba(168, 85, 247, 0)');
      filGrad.addColorStop(0.28, 'rgba(192, 132, 252, 0.55)');
      filGrad.addColorStop(0.75, strand === 0 ? 'rgba(245, 208, 254, 0.92)' : 'rgba(216, 180, 254, 0.86)');
      filGrad.addColorStop(1, 'rgba(255, 255, 255, 0.96)');
      ctx.strokeStyle = filGrad;
      ctx.lineWidth = isSmallIon ? 0.9 : 1.35;
      ctx.beginPath();
      for (let i = 0; i <= samples; i++) {
        const u = i / samples;
        const env = boltEnv(u);
        const theta = u * waves * HB.Math.TWO_PI + phase + sOff;
        const px = xTail + span * u;
        const py = Math.sin(theta) * maxAmp * env;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // 4. Glowing white-hot blooms at natural helix crossing knots along the bolt spine
    const kMin = Math.floor((phase / HB.Math.TWO_PI) * 2) - 1;
    const kMax = kMin + Math.ceil(waves * 2) + 3;
    for (let k = kMin; k <= kMax; k++) {
      const u = (k * 0.5 - phase / HB.Math.TWO_PI) / waves;
      if (u > 0.10 && u < 0.95) {
        const kx = xTail + span * u;
        const env = boltEnv(u);
        if (sprites && sprites.whiteCore) {
          stamp(sprites.whiteCore, kx, 0, (isSmallIon ? 2.6 : 4.2) * (0.45 + 0.55 * env), 0.52 * env);
        } else {
          ctx.fillStyle = `rgba(255, 255, 255, ${(0.55 * env).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(kx, 0, (isSmallIon ? 1.2 : 1.9) * env, 0, HB.Math.TWO_PI);
          ctx.fill();
        }
      }
    }
    ctx.globalAlpha = 1;

    // 5. Focused white-hot spearhead core at the leading tip of the bolt
    if (sprites && sprites.magenta && sprites.whiteCore) {
      stamp(sprites.magenta, xHead - 1, 0, isSmallIon ? 3.8 : 6.0, 0.78);
      stamp(sprites.whiteCore, xHead - 0.5, 0, isSmallIon ? 2.6 : 4.2, 0.92);
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(xHead - 1.2, 0, isSmallIon ? 2.4 : 3.8, isSmallIon ? 1.0 : 1.55, 0, 0, HB.Math.TWO_PI);
    ctx.fill();
    ctx.restore();
  }

  function _drawVolatilePlasmaGlobule(ctx, p, w, isHeavy) {
    // Unified Reactor Viridian Emerald Volatile Spitting Plasma Globule (zero hard ink outline, soft backlit halation)
    const isSmallPlasma = w.mountSize === 'small';
    const len = isHeavy
      ? Math.max(18, (w.projectileLength || 34) * 0.56)
      : Math.max(10, (w.projectileLength || 24) * (isSmallPlasma ? 0.44 : 0.48));
    const rad = isHeavy
      ? Math.max(7.6, (w.projectileRadius || 6.4) * 1.24)
      : Math.max(4.4, (w.projectileRadius || 5.0) * (isSmallPlasma ? 0.82 : 0.96));
    const seed = p.swirlPhase || 0;
    const t = p.age || 0;
    const m = isHeavy ? 1.0 : 0.60;
    const wob1 = Math.sin(t * 34 + seed) * 2.3 * m;
    const wob2 = Math.cos(t * 28 + seed * 1.7) * 2.0 * m;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Soft backlit Viridian Emerald outer halation
    const bg = ctx.createRadialGradient(len * 0.08, 0, 1.0, -len * 0.18, 0, len * 1.42);
    bg.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
    bg.addColorStop(0.35, 'rgba(74, 222, 128, 0.84)');
    bg.addColorStop(0.70, 'rgba(22, 163, 74, 0.38)');
    bg.addColorStop(1, 'rgba(21, 128, 61, 0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.ellipse(-len * 0.16, 0, len * 1.42, rad * 2.05, 0, 0, HB.Math.TWO_PI);
    ctx.fill();

    // Irregular wobbling viscous plasma globule body
    ctx.fillStyle = 'rgba(74, 222, 128, 0.92)';
    ctx.beginPath();
    ctx.moveTo(len * 0.56, 0);
    ctx.bezierCurveTo(len * 0.24, -rad + wob1, -len * 0.35, -rad * 0.76 - wob2, -len * 1.14, wob2 * 0.6);
    ctx.bezierCurveTo(-len * 0.35, rad * 0.76 + wob1, len * 0.24, rad - wob2, len * 0.56, 0);
    ctx.closePath();
    ctx.fill();

    // Incandescent churning white-viridian molten core
    ctx.fillStyle = w.coreColor || '#f0fdf4';
    ctx.beginPath();
    ctx.ellipse(len * 0.08, wob1 * 0.24, len * 0.38, rad * 0.52, 0, 0, HB.Math.TWO_PI);
    ctx.fill();

    // Snapping crackling edge filament along heavy LMB Plasma Cannon globules
    if (isHeavy) {
      ctx.strokeStyle = '#f0fdf4';
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      ctx.moveTo(len * 0.40, -rad * 0.30);
      ctx.lineTo(-len * 0.10, -rad * 1.12 + wob1);
      ctx.lineTo(-len * 0.74, wob2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function _drawPlasmaBoltDefaultBody(renderer, ctx, p, w) {
    _drawVolatilePlasmaGlobule(ctx, p, w, false);
  }

  const PROJECTILE_BODY_DRAWERS = {
    rail: (renderer, ctx, p, w) => {
      // Sabot-Peel Kinetic Flechette: cel-inked finned APFSDS tungsten needle dart + soft ice-blue slipstream glow
      const isLargeRail = w.mountSize === 'large' || (w.projectileRadius || 0) >= 12;
      const hl = (w.projectileLength || 42) * (isLargeRail ? 0.52 : 0.42);
      const bw = isLargeRail ? 4.6 : 2.6;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const rg = ctx.createRadialGradient(hl * 0.18, 0, 1.0, -hl * 0.14, 0, hl * 1.45);
      rg.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
      rg.addColorStop(0.38, 'rgba(186, 230, 253, 0.76)');
      rg.addColorStop(0.74, 'rgba(56, 189, 248, 0.30)');
      rg.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.ellipse(-hl * 0.14, 0, hl * 1.55, bw * 3.8, 0, 0, HB.Math.TWO_PI);
      ctx.fill();
      ctx.restore();

      // Physical cel-inked finned tungsten APFSDS needle flechette
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = INK;
      ctx.lineWidth = isLargeRail ? 1.8 : 1.35;
      ctx.beginPath();
      ctx.moveTo(hl * 1.02, 0);
      ctx.lineTo(hl * 0.25, bw);
      ctx.lineTo(-hl * 0.85, bw * 0.82);
      ctx.lineTo(-hl * 1.04, bw * 2.05);
      ctx.lineTo(-hl * 1.18, bw * 2.05);
      ctx.lineTo(-hl * 0.98, 0);
      ctx.lineTo(-hl * 1.18, -bw * 2.05);
      ctx.lineTo(-hl * 1.04, -bw * 2.05);
      ctx.lineTo(-hl * 0.85, -bw * 0.82);
      ctx.lineTo(hl * 0.25, -bw);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Blinding white-hot superheated tungsten core rod
      ctx.fillStyle = '#ffffff';
      const coreH = Math.max(2.2, bw * 0.88);
      ctx.fillRect(-hl * 0.32, -coreH * 0.5, hl * 1.24, coreH);

      // Crisp 1984 OVA 4-point electromagnetic nose glint
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      renderer._drawOVAOpticalGlint(
        ctx,
        hl * 0.86,
        0,
        isLargeRail ? hl * 0.82 : hl * 0.68,
        isLargeRail ? bw * 0.72 : bw * 0.62,
        '#bae6fd',
        '#ffffff',
        0
      );
      ctx.restore();
    },
    swarm: (renderer, ctx, p, w) => {
      // Class 1 — Interceptor Missiles: 1984 OVA cel-shaded silver-cyan needle dart + crisp cyan nozzle glint
      const halfL = (w.projectileLength || 15) * 0.56;
      const rW = (w.projectileRadius || 3.4) * 0.52;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const nGrad = ctx.createRadialGradient(-halfL * 0.65, 0, 0.5, -halfL * 0.65, 0, (w.projectileRadius || 3.4) * 1.65);
      nGrad.addColorStop(0, 'rgba(224, 247, 255, 0.88)');
      nGrad.addColorStop(0.45, 'rgba(56, 189, 248, 0.46)');
      nGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = nGrad;
      ctx.beginPath();
      ctx.arc(-halfL * 0.65, 0, (w.projectileRadius || 3.4) * 1.65, 0, HB.Math.TWO_PI);
      ctx.fill();
      ctx.restore();

      // Razor-sleek 2-tone pearl/slate needle body + crisp dark ink outline
      ctx.fillStyle = '#f0f9ff';
      ctx.strokeStyle = '#082032';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(halfL * 1.18, 0);
      ctx.lineTo(0, rW);
      ctx.lineTo(-halfL * 0.88, rW * 1.9);
      ctx.lineTo(-halfL * 0.52, 0);
      ctx.lineTo(-halfL * 0.88, -rW * 1.9);
      ctx.lineTo(0, -rW);
      ctx.closePath();
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = '#94b8d8';
      ctx.fillRect(-halfL, 0, halfL * 2.4, rW * 2.2);
      ctx.restore();
      ctx.stroke();

      // Luminous ice-cyan warhead tip + dark seeker collar
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(halfL * 1.18, 0);
      ctx.lineTo(halfL * 0.28, rW * 0.86);
      ctx.lineTo(halfL * 0.28, -rW * 0.86);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(halfL * 0.16, -rW * 0.82, 1.2, rW * 1.64);

      // Crisp 4-point cyan-white optical micro-thruster glint
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      renderer._drawOVAOpticalGlint(ctx, -halfL * 0.68, 0, rW * 2.5, rW * 0.62, '#38bdf8', '#ffffff', 0);
      ctx.restore();
    },
    rocket: (renderer, ctx, p, w) => {
      // Class 2 — Fighter Assault Rockets (sleek gold HE dart) vs Bomber Thermite Rockets (iron-caged crimson furnace barrel)
      const isSmallRocket = w.mountSize === 'small';
      const isThermite = (w.quadBurnDamage || 0) > 0;

      if (isThermite) {
        const hl = (w.projectileLength || 23) * 0.44;
        const bw = 5.2;

        if (p.ignited) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const bGrad = ctx.createRadialGradient(-hl - 2, 0, 1.0, -hl - 2, 0, bw * 3.1);
          bGrad.addColorStop(0, 'rgba(254, 240, 215, 0.96)');
          bGrad.addColorStop(0.42, 'rgba(220, 38, 38, 0.76)');
          bGrad.addColorStop(1, 'rgba(127, 29, 29, 0)');
          ctx.fillStyle = bGrad;
          ctx.beginPath();
          ctx.arc(-hl - 2, 0, bw * 3.1, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.restore();

          renderer._drawOVAThrusterPlume(
            ctx,
            -hl,
            0,
            18 + HB.RNG.vfx() * 7,
            4.2,
            '#dc2626'
          );
        } else {
          const delay = Math.max(0.15, w.ignitionDelay || 0.42);
          const urgency = HB.Math.clamp((p.age || 0) / delay, 0, 1);
          const blink = Math.sin((p.age || 0) * (15 + urgency * 28)) > -0.2 ? 1.0 : 0.38;
          const glowR = (4.8 + urgency * 4.8) * blink;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const pGrad = ctx.createRadialGradient(-hl - 1.5, 0, 0.4, -hl - 1.5, 0, glowR + 1.0);
          pGrad.addColorStop(0, `rgba(255, 238, 210, ${(0.90 * blink).toFixed(3)})`);
          pGrad.addColorStop(0.48, `rgba(220, 38, 38, ${(0.70 * blink).toFixed(3)})`);
          pGrad.addColorStop(1, 'rgba(127, 29, 29, 0)');
          ctx.fillStyle = pGrad;
          ctx.beginPath();
          ctx.arc(-hl - 1.5, 0, glowR + 1.0, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.restore();
        }

        // Stubby iron-caged furnace drum body (2-tone dark cel iron + crisp ink outline)
        ctx.fillStyle = '#475569';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') {
          ctx.roundRect(-hl, -bw, hl * 2, bw * 2, 2.5);
        } else {
          ctx.rect(-hl, -bw, hl * 2, bw * 2);
        }
        ctx.fill();
        ctx.save();
        ctx.clip();
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(-hl - 1, 0, hl * 2 + 2, bw + 2);
        ctx.restore();
        ctx.stroke();

        // Glowing crimson furnace core visible behind iron cage ribs
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(-hl + 3.0, -bw + 1.9, hl * 1.18, bw * 2 - 3.8);
        ctx.fillStyle = '#fecaca';
        ctx.fillRect(-hl + 4.4, -bw + 3.2, hl * 0.92, bw * 2 - 6.4);

        // Heavy dark iron cage ribs across glowing drum
        ctx.fillStyle = INK;
        ctx.fillRect(-3.6, -bw, 2.0, bw * 2);
        ctx.fillRect(2.0, -bw, 2.0, bw * 2);
        return;
      }

      const halfL = (w.projectileLength || 19) * 0.54;
      const bodyW = isSmallRocket ? Math.max(3.1, Math.min(3.5, (w.projectileRadius || 4.2) * 0.78)) : 4.7;

      if (p.ignited) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const bGrad = ctx.createRadialGradient(-halfL - 1.5, 0, 0.7, -halfL - 1.5, 0, bodyW * 3.2);
        bGrad.addColorStop(0, 'rgba(255, 252, 224, 0.94)');
        bGrad.addColorStop(0.38, 'rgba(251, 191, 36, 0.56)');
        bGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
        ctx.fillStyle = bGrad;
        ctx.beginPath();
        ctx.arc(-halfL - 1.5, 0, bodyW * 3.2, 0, HB.Math.TWO_PI);
        ctx.fill();
        ctx.restore();

        renderer._drawOVAThrusterPlume(
          ctx,
          -halfL,
          0,
          isSmallRocket ? 15 + HB.RNG.vfx() * 5 : 22 + HB.RNG.vfx() * 8,
          isSmallRocket ? 2.9 : 4.0,
          '#fbbf24'
        );
      } else {
        // Stage 1 cold-drop: pulsing amber pilot-igniter spark building urgency right before Stage-2 kick!
        const delay = Math.max(0.15, w.ignitionDelay || 0.25);
        const urgency = HB.Math.clamp((p.age || 0) / delay, 0, 1);
        const blink = Math.sin((p.age || 0) * (14 + urgency * 28)) > -0.25 ? 1.0 : 0.35;
        const glowR = (isSmallRocket ? 3.8 : 5.2) + urgency * 4.2;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const pGrad = ctx.createRadialGradient(-halfL - 1.4, 0, 0.3, -halfL - 1.4, 0, glowR * blink + 0.8);
        pGrad.addColorStop(0, `rgba(255, 250, 224, ${(0.88 * blink).toFixed(3)})`);
        pGrad.addColorStop(0.45, `rgba(251, 191, 36, ${(0.58 * blink).toFixed(3)})`);
        pGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
        ctx.fillStyle = pGrad;
        ctx.beginPath();
        ctx.arc(-halfL - 1.4, 0, glowR * blink + 0.8, 0, HB.Math.TWO_PI);
        ctx.fill();
        ctx.restore();
      }

      // Stubby squared rocket pod tail fins
      ctx.fillStyle = '#475569';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(-halfL + 5.5, bodyW * 0.65);
      ctx.lineTo(-halfL - 0.5, bodyW * 1.82);
      ctx.lineTo(-halfL - 2.0, bodyW * 0.68);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-halfL + 5.5, -bodyW * 0.65);
      ctx.lineTo(-halfL - 0.5, -bodyW * 1.82);
      ctx.lineTo(-halfL - 2.0, -bodyW * 0.68);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 2-tone armored aerospace rocket fuselage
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
      ctx.fillRect(-halfL - 1, 0, halfL * 2.4, bodyW + 1);
      ctx.restore();
      ctx.stroke();

      // Sun-gold HE warhead cone & collar
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.moveTo(halfL + 1.0, 0);
      ctx.lineTo(halfL * 0.30, bodyW * 0.96);
      ctx.lineTo(halfL * 0.30, -bodyW * 0.96);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-1.5, -bodyW * 0.84, 2.8, bodyW * 1.68);
      ctx.stroke();
    },
    shrapnel: (renderer, ctx, p, w) => {
      // Shrapnel Cannon ("Canister Crack"):
      // Pre-crack (~35px off nose): single cel-inked glowing brass/amber canister slug
      // Post-crack: 5 jagged tumbling steel shards with cooling incandescent orange edge!
      if (p.canisterCracked === false) {
        if (!p.isCanisterCore) return;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = 'rgba(251, 191, 36, 0.55)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 10, 5.5, 0, 0, HB.Math.TWO_PI);
        ctx.fill();
        ctx.restore();

        ctx.fillStyle = '#fbbf24';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.3;
        ctx.fillRect(-6.0, -3.0, 12.0, 6.0);
        ctx.fillStyle = '#f97316';
        ctx.fillRect(-1.5, -3.0, 4.2, 6.0);
        ctx.strokeRect(-6.0, -3.0, 12.0, 6.0);
        return;
      }

      const halfL = (w.projectileLength || 13) * 0.62;
      const r = (w.projectileRadius || 2.6) * 1.12;
      const heat = HB.Math.clamp(1 - (p.distanceTraveled || 0) / Math.max(1, p.maxRange || 340), 0, 1);

      ctx.save();
      if (typeof p.shardSpinAngle === 'number') {
        ctx.rotate(p.shardSpinAngle - (p.angle || 0));
      }

      if (heat > 0.22) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = `rgba(249, 115, 22, ${(heat * 0.48).toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(halfL * 0.1, 0, halfL * 1.15, r * 1.4, 0, 0, HB.Math.TWO_PI);
        ctx.fill();
        ctx.restore();
      }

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

      // Sunlit cool-steel upper bevel + cooling superheated red-orange leading tip
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.moveTo(halfL * 0.9, -0.3);
      ctx.lineTo(halfL * 0.2, -r * 0.72);
      ctx.lineTo(-halfL * 0.52, -r * 0.78);
      ctx.lineTo(-halfL * 0.65, 0);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = heat > 0.35 ? '#f97316' : heat > 0.15 ? '#c2410c' : '#94a3b8';
      ctx.beginPath();
      ctx.moveTo(halfL * 1.15, -0.2);
      ctx.lineTo(halfL * 0.25, r * 0.78);
      ctx.lineTo(halfL * 0.05, 0);
      ctx.lineTo(halfL * 0.28, -r * 0.72);
      ctx.closePath();
      ctx.fill();

      if (heat > 0.30) {
        ctx.fillStyle = '#fff7ed';
        ctx.fillRect(halfL * 0.28, -0.85, halfL * 0.68, 1.7);
      }

      // Tiny crisp superheated ember glint on leading nose edge while hot
      if (heat > 0.35) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = heat;
        renderer._drawOVAOpticalGlint(ctx, halfL * 0.88, -0.2, halfL * 0.55, r * 0.28, '#fb923c', '#fff7ed', 0);
        ctx.restore();
      }
      ctx.restore();
    },
    orb: (renderer, ctx, p, w) => {
      // Reactor Viridian Emerald Volatile Plasma Orb (soft backlit halation, zero hard black ink outline)
      const pulse = 1 + 0.07 * Math.sin(p.age * 11);
      const r = w.projectileRadius * pulse;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const grad = ctx.createRadialGradient(0, 0, r * 0.20, 0, 0, r * 1.62);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
      grad.addColorStop(0.35, 'rgba(74, 222, 128, 0.78)');
      grad.addColorStop(0.68, 'rgba(22, 163, 74, 0.34)');
      grad.addColorStop(1, 'rgba(21, 128, 61, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.62, 0, HB.Math.TWO_PI);
      ctx.fill();

      ctx.fillStyle = 'rgba(74, 222, 128, 0.90)';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.74, 0, HB.Math.TWO_PI);
      ctx.fill();

      ctx.fillStyle = '#f0fdf4';
      ctx.beginPath();
      ctx.arc(-r * 0.12, -r * 0.12, r * 0.42, 0, HB.Math.TWO_PI);
      ctx.fill();

      renderer._drawOVAOpticalGlint(ctx, 0, 0, r * 1.18, r * 0.24, '#86efac', '#ffffff', p.age * 1.8);

      // Two calm volatile Viridian arcs orbiting the shell
      ctx.strokeStyle = '#bbf7d0';
      ctx.lineWidth = 1.25;
      for (let k = 0; k < 2; k++) {
        const baseA = p.age * (k === 0 ? 4.2 : -3.4) + k * Math.PI;
        const arcR = r * 1.04;
        ctx.globalAlpha = 0.56;
        ctx.beginPath();
        ctx.arc(0, 0, arcR, baseA, baseA + 1.25);
        ctx.stroke();
      }
      ctx.restore();
    },
    mine: (renderer, ctx, p, w, vs) => {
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
    },
    flak: (renderer, ctx, p, w) => {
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
    },
    vortex: (renderer, ctx, p, w) => {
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
    },
    mortar: (renderer, ctx, p, w) => {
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
    },
    photon_torpedo: (renderer, ctx, p, w) => {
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
    },
    torpedo: (renderer, ctx, p, w) => {
      // 1984 OVA Hand-Inked MK-II Siege Torpedo with additive Mach booster & cel-shaded hull
      const halfL = w.projectileLength * 0.54;
      const bodyW = 6.8;
      const isFlashing = p.hitFlashTimer > 0;

      if (p.ignited) {
        renderer._drawOVAThrusterPlume(ctx, -halfL, 0, 28 + HB.RNG.vfx() * 10, 5.4, '#ff6a2b');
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
      renderer._drawOVAOpticalGlint(ctx, halfL * 0.74, 0, 6.2 + seekerPulse * 2.4, 1.25, '#ff7a45', '#fff8d6', 0);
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
    },
    flanker: (renderer, ctx, p, w) => {
      // Class 3 — Two-Stage Pincer Cruise Missiles:
      // Stage 1 (!boosterStaged): Longer cruise airframe with attached slate/amber solid booster + golden plume
      // Stage 2 (boosterStaged): Sleek shortened pearl-white & crimson-rose ramjet dart + blazing crimson plume & separation lock-glint!
      const isRamjet = Boolean(p.boosterStaged);
      const halfL = (w.projectileLength || 27) * (isRamjet ? 0.50 : 0.64);
      const bodyW = isRamjet ? 3.45 : 4.05;

      if (p.ignited) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const nGrad = ctx.createRadialGradient(-halfL - 2, 0, 0.8, -halfL - 2, 0, bodyW * (isRamjet ? 4.4 : 3.7));
        nGrad.addColorStop(0, isRamjet ? 'rgba(255, 228, 230, 0.96)' : 'rgba(255, 251, 235, 0.94)');
        nGrad.addColorStop(0.38, isRamjet ? 'rgba(244, 63, 94, 0.68)' : 'rgba(245, 158, 11, 0.60)');
        nGrad.addColorStop(1, isRamjet ? 'rgba(225, 29, 72, 0)' : 'rgba(217, 119, 6, 0)');
        ctx.fillStyle = nGrad;
        ctx.beginPath();
        ctx.arc(-halfL - 2, 0, bodyW * (isRamjet ? 4.4 : 3.7), 0, HB.Math.TWO_PI);
        ctx.fill();
        ctx.restore();

        renderer._drawOVAThrusterPlume(
          ctx,
          -halfL,
          0,
          (isRamjet ? 26 : 19) + HB.RNG.vfx() * 6,
          isRamjet ? 3.5 : 3.9,
          isRamjet ? '#f43f5e' : '#f59e0b'
        );
      }

      // Swept dark-slate rear delta stabilizer fins + forward pincer guidance canards
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.3;
      const finSpan = isRamjet ? 1.95 : 2.2;
      ctx.beginPath();
      ctx.moveTo(-halfL * 0.14, -bodyW * 0.72);
      ctx.lineTo(-halfL - 1.6, -bodyW * finSpan);
      ctx.lineTo(-halfL - 3.0, -bodyW * (finSpan - 0.25));
      ctx.lineTo(-halfL, -bodyW * 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-halfL * 0.14, bodyW * 0.72);
      ctx.lineTo(-halfL - 1.6, bodyW * finSpan);
      ctx.lineTo(-halfL - 3.0, bodyW * (finSpan - 0.25));
      ctx.lineTo(-halfL, bodyW * 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Forward cruise guidance canards
      ctx.beginPath();
      ctx.moveTo(halfL * 0.36, -bodyW * 0.8);
      ctx.lineTo(halfL * 0.10, -bodyW * 1.48);
      ctx.lineTo(halfL * 0.0, -bodyW * 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(halfL * 0.36, bodyW * 0.8);
      ctx.lineTo(halfL * 0.10, bodyW * 1.48);
      ctx.lineTo(halfL * 0.0, bodyW * 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Two-tone cel-shaded crisp pearl-white cruise missile fuselage
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.45;
      ctx.beginPath();
      ctx.moveTo(halfL + 3.0, 0);
      ctx.lineTo(halfL * 0.42, -bodyW);
      ctx.lineTo(-halfL, -bodyW * 0.84);
      ctx.lineTo(-halfL, bodyW * 0.84);
      ctx.lineTo(halfL * 0.42, bodyW);
      ctx.closePath();
      ctx.fill();

      // Lower cel-shadow half of fuselage
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.moveTo(halfL + 2.4, 0);
      ctx.lineTo(halfL * 0.42, bodyW);
      ctx.lineTo(-halfL, bodyW * 0.84);
      ctx.lineTo(-halfL, 0);
      ctx.closePath();
      ctx.fill();

      // Stage-1 attached slate-and-amber solid rocket booster canister (physically dropped on separation!)
      if (!isRamjet) {
        const bLen = halfL * 0.82;
        ctx.fillStyle = '#64748b';
        ctx.fillRect(-halfL, -bodyW * 0.88, bLen, bodyW * 1.76);
        ctx.fillStyle = '#475569';
        ctx.fillRect(-halfL, 0, bLen, bodyW * 0.88);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(-halfL * 0.62, -bodyW * 0.88, 3.0, bodyW * 1.76);
      }

      // Bold crimson-rose anti-ship warhead cone
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.moveTo(halfL + 3.0, 0);
      ctx.lineTo(halfL * 0.36, -bodyW);
      ctx.lineTo(halfL * 0.36, bodyW);
      ctx.closePath();
      ctx.fill();

      // Hot rose-white upper warhead facet
      ctx.fillStyle = '#fda4af';
      ctx.beginPath();
      ctx.moveTo(halfL + 2.5, 0);
      ctx.lineTo(halfL * 0.38, -bodyW * 0.92);
      ctx.lineTo(halfL * 0.38, 0);
      ctx.closePath();
      ctx.fill();

      // Inked outer silhouette + dark armored collar + rear crimson stripe
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.45;
      ctx.beginPath();
      ctx.moveTo(halfL + 3.0, 0);
      ctx.lineTo(halfL * 0.42, -bodyW);
      ctx.lineTo(-halfL, -bodyW * 0.84);
      ctx.lineTo(-halfL, bodyW * 0.84);
      ctx.lineTo(halfL * 0.42, bodyW);
      ctx.closePath();
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(halfL * 0.22, -bodyW * 0.92, 2.4, bodyW * 1.84);
      if (isRamjet) {
        ctx.fillStyle = '#f43f5e';
        ctx.fillRect(-halfL * 0.48, -bodyW * 0.84, 2.4, bodyW * 1.68);
      }

      // Crisp 4-point anime optical glint at ignited nozzle
      if (p.ignited) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        renderer._drawOVAOpticalGlint(
          ctx,
          -halfL - 1.2,
          0,
          bodyW * (isRamjet ? 2.6 : 2.15),
          bodyW * 0.56,
          isRamjet ? '#fb7185' : '#fbbf24',
          isRamjet ? '#ffe4e6' : '#fffbeb',
          0
        );
        ctx.restore();
      }

      // Bright 4-point backlit optical lock-glint on warhead right at booster separation!
      if (isRamjet && p.stageGlintTimer > 0) {
        const gFrac = HB.Math.clamp(p.stageGlintTimer / 0.28, 0, 1);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = gFrac;
        renderer._drawOVAOpticalGlint(
          ctx,
          halfL * 0.72,
          0,
          bodyW * (3.8 * gFrac + 1.2),
          bodyW * (0.75 * gFrac + 0.25),
          '#fb7185',
          '#ffffff',
          0
        );
        ctx.restore();
      }
    },
    mlrs: _drawMlrsOrBreacherBody,
    breacher: _drawMlrsOrBreacherBody,
    macross: (renderer, ctx, p, w) => {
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

        renderer._drawOVAThrusterPlume(ctx, -halfL, 0, 27 + HB.RNG.vfx() * 8, 4.9, '#ff5232');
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
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        renderer._drawOVAOpticalGlint(ctx, -halfL - 1.5, 0, bodyW * 2.5, bodyW * 0.60, '#ff8a65', '#fff7ed', 0);
        ctx.restore();
      }
    },
    plasma_torpedo: (renderer, ctx, p, w) => {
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
    },
    hellbore: (renderer, ctx, p, w) => {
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
    },
    twin_cannon: (renderer, ctx, p, w) => {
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
    },
    shield_disruptor: (renderer, ctx, p, w) => {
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

      renderer._drawOVAOpticalGlint(ctx, 0, 0, r * 2.2, r * 0.34, '#22d3ee', '#ffffff', p.age * 2.4);
      ctx.restore();

      // Cel-inked inner capacitor bead for crisp silhouette readability
      ctx.fillStyle = '#ecfeff';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.54, 0, HB.Math.TWO_PI);
      ctx.fill();
      ctx.stroke();
    },
    plasma_jet: (renderer, ctx, p, w) => {
      // Roaring superheated Reactor Viridian Plasma Torch globule
      _drawVolatilePlasmaGlobule(ctx, p, w, false);
    },
    plasma_bolt: (renderer, ctx, p, w) => {
      // Heavy LMB Plasma Cannon: menacing Reactor Viridian Volatile Spitting Globule with crackling flank filament
      _drawVolatilePlasmaGlobule(ctx, p, w, true);
    },
    rotary: (renderer, ctx, p, w) => {
      // Flak Cannon: high-contrast slate AA shell with glowing hot-amber tracer plug (clearly visible at Bomber/Fighter zoom without whiteout)
      const halfL = (w.projectileLength || 16) * 0.62;
      const boltR = (w.projectileRadius || 3.2) * 0.82;

      // Subtle hot-amber tracer halation around the shell
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glow = ctx.createRadialGradient(-halfL * 0.2, 0, 0.5, 0, 0, halfL * 1.45);
      glow.addColorStop(0, 'rgba(255, 251, 235, 0.78)');
      glow.addColorStop(0.45, 'rgba(245, 158, 11, 0.42)');
      glow.addColorStop(1, 'rgba(217, 119, 6, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, halfL * 1.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 2-tone matte slate/gunmetal AA shell ogive
      ctx.fillStyle = '#cbd5e1';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(halfL * 1.05, 0);
      ctx.lineTo(halfL * 0.25, boltR);
      ctx.lineTo(-halfL * 0.85, boltR * 0.78);
      ctx.lineTo(-halfL, 0);
      ctx.lineTo(-halfL * 0.85, -boltR * 0.78);
      ctx.lineTo(halfL * 0.25, -boltR);
      ctx.closePath();
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = '#475569';
      ctx.fillRect(-halfL - 1, 0, halfL * 2.3, boltR * 1.3);
      ctx.restore();
      ctx.stroke();

      // Bright amber-white timed-fuse tracer base plug
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-halfL * 0.90, -boltR * 0.55, halfL * 0.65, boltR * 1.1);
      ctx.fillStyle = '#fffbeb';
      ctx.fillRect(-halfL * 0.88, -boltR * 0.30, halfL * 0.34, boltR * 0.60);
    },
    ballistic: (renderer, ctx, p, w) => {
      // Autocannon (Small LMB): Hard-Sci-Fi Needle Stitch — pinpoint incandescent white nose + soft tungsten-orange optical halation
      const halfL = (w.projectileLength || 12) * 0.62;
      const rB = Math.max(1.15, (w.projectileRadius || 2.2) * 0.56);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const nGrad = ctx.createRadialGradient(halfL * 0.15, 0, 0.4, 0, 0, halfL * 1.45);
      nGrad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
      nGrad.addColorStop(0.38, 'rgba(251, 146, 60, 0.62)');
      nGrad.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = nGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, halfL * 1.45, rB * 2.4, 0, 0, HB.Math.TWO_PI);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(halfL * 0.12, 0, halfL * 0.96, rB * 0.92, 0, 0, HB.Math.TWO_PI);
      ctx.fill();
      ctx.restore();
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

    _drawProjectileBody(ctx, p, w, vs) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      if (vs > 1.01 && w.trailStyle !== 'mine') {
        const bodySc = w.trailStyle === 'torpedo' ? Math.min(vs, 1.85) : vs;
        ctx.scale(bodySc, bodySc);
      }

      const bodyDrawer = Object.prototype.hasOwnProperty.call(PROJECTILE_BODY_DRAWERS, w.trailStyle)
        ? PROJECTILE_BODY_DRAWERS[w.trailStyle]
        : null;
      if (bodyDrawer) {
        bodyDrawer(this, ctx, p, w, vs);
      } else if (w.isIon) {
        _drawIonBoltBody(this, ctx, p, w);
      } else {
        _drawPlasmaBoltDefaultBody(this, ctx, p, w);
      }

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
          } else if (w.isIon) {
            ctx.globalCompositeOperation = 'lighter';
            ctx.strokeStyle = 'rgba(139, 92, 246, 0.24)';
            ctx.lineWidth = w.projectileRadius * (w.mountSize === 'small' ? 0.55 : 0.62) * vs;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(p.trail[0].x, p.trail[0].y);
            for (let t = 1; t < p.trail.length; t++) {
              ctx.lineTo(p.trail[t].x, p.trail[t].y);
            }
            ctx.lineTo(p.x, p.y);
            ctx.stroke();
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
        this._drawProjectileBody(ctx, p, w, vs);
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
            const jx = isEnd ? 0 : (HB.RNG.vfx() - 0.5) * jitter;
            const jy = isEnd ? 0 : (HB.RNG.vfx() - 0.5) * jitter;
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

    /** Lazily bake tiny 64x64 soft radial glow sprites for fuzzy airbrushed Ion plasma rendering */
    _getIonGlowSprites() {
      if (this._ionSprites) return this._ionSprites;
      if (typeof document === 'undefined') return null;
      const bake = (stops) => {
        const s = 64;
        const off = document.createElement('canvas');
        off.width = s;
        off.height = s;
        const gctx = off.getContext && off.getContext('2d');
        if (!gctx) return null;
        const g = gctx.createRadialGradient(s * 0.5, s * 0.5, 0, s * 0.5, s * 0.5, s * 0.5);
        for (let i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
        gctx.fillStyle = g;
        gctx.fillRect(0, 0, s, s);
        return off;
      };
      this._ionSprites = {
        violet: bake([
          [0.0, 'rgba(192, 132, 252, 0.36)'],
          [0.32, 'rgba(168, 85, 247, 0.23)'],
          [0.65, 'rgba(139, 92, 246, 0.08)'],
          [1.0, 'rgba(139, 92, 246, 0)']
        ]),
        magenta: bake([
          [0.0, 'rgba(245, 224, 255, 0.44)'],
          [0.28, 'rgba(216, 180, 254, 0.25)'],
          [0.62, 'rgba(168, 85, 247, 0.08)'],
          [1.0, 'rgba(168, 85, 247, 0)']
        ]),
        indigo: bake([
          [0.0, 'rgba(199, 210, 254, 0.40)'],
          [0.30, 'rgba(129, 140, 248, 0.24)'],
          [0.64, 'rgba(99, 102, 241, 0.08)'],
          [1.0, 'rgba(99, 102, 241, 0)']
        ]),
        whiteCore: bake([
          [0.0, 'rgba(255, 250, 255, 0.74)'],
          [0.32, 'rgba(233, 213, 255, 0.30)'],
          [0.68, 'rgba(192, 132, 252, 0.07)'],
          [1.0, 'rgba(192, 132, 252, 0)']
        ]),
        cyan: bake([
          [0.0, 'rgba(224, 242, 254, 0.38)'],
          [0.34, 'rgba(125, 211, 252, 0.19)'],
          [0.68, 'rgba(148, 163, 184, 0.06)'],
          [1.0, 'rgba(148, 163, 184, 0)']
        ])
      };
      return this._ionSprites;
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

    /** Render Airbrushed Nebula-Braid Helix Ion Beam + smooth crawling branching hull electricity (with v0.19.14 Ion Jam & fry-charge cues) */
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
