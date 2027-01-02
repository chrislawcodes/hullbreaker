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
    pincer: (r, ctx, p, w, vs) => {
      // Class 3 — Two-Stage Pincer Cruise:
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
      // Viridian Emerald resonant phase-pulse wake (4-Color Job Law: Anti-Shield = Emerald)
      r._drawTaperedRibbon(ctx, p.trail, p.x, p.y, 4.2 * vs, rgba(RGB.PLASMA, 0.70), rgba(RGB.EMERALD, 0), true);
      r._drawTaperedRibbon(ctx, p.trail.slice(-5), p.x, p.y, 2.0 * vs, 'rgba(240, 253, 244, 0.94)', rgba(RGB.PLASMA, 0), true);
    },
    laser_rod: () => {
      // A2 Uniform Laser Rods: intentionally zero tapered comet tail so silhouette never reads like Autocannon needle-stitch
    },
    missile_storm: (r, ctx, p) => {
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
    plasma_cannon: (r, ctx, p, w, vs) => {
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
    pincer: (renderer, ctx, p, w) => {
      // Class 3 — Two-Stage Pincer Cruise:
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
    missile_storm: (renderer, ctx, p, w) => {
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
      // Resonant Viridian Emerald phase capacitor with counter-rotating rings + 4-point OVA glint (Anti-Shield = Emerald)
      const r = Math.max(6.5, w.projectileRadius * 1.15);
      const pulse = 1 + 0.12 * Math.sin(p.age * 32);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const sg = ctx.createRadialGradient(0, 0, 1, 0, 0, r * 2.35);
      sg.addColorStop(0, '#f0fdf4');
      sg.addColorStop(0.38, '#4ade80');
      sg.addColorStop(0.76, 'rgba(74, 222, 128, 0.38)');
      sg.addColorStop(1, 'rgba(22, 163, 74, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(0, 0, r * 2.35, 0, HB.Math.TWO_PI);
      ctx.fill();

      // Counter-rotating gyroscopic phase rings
      ctx.save();
      ctx.rotate(p.age * 7.5);
      ctx.strokeStyle = '#f0fdf4';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.52 * pulse, r * 0.86 * pulse, 0, 0, HB.Math.TWO_PI);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.rotate(-p.age * 5.8);
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.86 * pulse, r * 1.52 * pulse, 0, 0, HB.Math.TWO_PI);
      ctx.stroke();
      ctx.restore();

      renderer._drawOVAOpticalGlint(ctx, 0, 0, r * 2.2, r * 0.34, '#4ade80', '#f0fdf4', p.age * 2.4);
      ctx.restore();

      // Cel-inked inner capacitor bead for crisp silhouette readability
      ctx.fillStyle = '#f0fdf4';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.54, 0, HB.Math.TWO_PI);
      ctx.fill();
      ctx.stroke();
    },
    laser_rod: (renderer, ctx, p, w) => {
      // Treaty Pulse Repeater (A2 Uniform Laser Rods): rigid, non-tapered cyan-white laser bar with rounded caps
      const len = w.projectileLength || 26;
      const halfL = len * 0.5;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
      ctx.lineWidth = 5.4;
      ctx.beginPath();
      ctx.moveTo(-halfL, 0);
      ctx.lineTo(halfL, 0);
      ctx.stroke();

      ctx.strokeStyle = w.coreColor || '#ffffff';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(-halfL + 1.2, 0);
      ctx.lineTo(halfL - 1.2, 0);
      ctx.stroke();
      ctx.restore();
    },
    plasma_jet: (renderer, ctx, p, w) => {
      // Roaring superheated Reactor Viridian Plasma Torch globule
      _drawVolatilePlasmaGlobule(ctx, p, w, false);
    },
    plasma_cannon: (renderer, ctx, p, w) => {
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
