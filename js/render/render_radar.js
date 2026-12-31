(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  if (!HB.Renderer) return;

  const P = HB.Palette || {};
  const RGB = P.RGB || {
    ORANGE: '251, 146, 60',
    AMBER: '251, 191, 36',
    HOSTILE: '239, 83, 80'
  };
  const rgba = P.rgba || ((rgb, a) => `rgba(${rgb}, ${a.toFixed(3)})`);

  function computeTargetRadarRange(world, player, isConvoy, hasPlanets) {
    const cfg = (HB.Data && HB.Data.SENSORS) || {};
    const baseRange = isConvoy
      ? cfg.radarMinRangeConvoy || 4600
      : hasPlanets
        ? cfg.radarMinRangePlanets || 4200
        : cfg.radarMinRangeDefault || 3500;
    const maxCap = cfg.radarMaxRange || 14000;
    let maxContactDist = 0;
    const ships = world.ships || [];
    for (let i = 0; i < ships.length; i++) {
      const s = ships[i];
      if (!s || !s.alive || s === player || s.isOrbitalBase) continue;
      if (s.team !== player.team) {
        const st = s.radarStatePlayer || (s.detectedByPlayer ? 'tracked' : 'dark');
        if (st === 'dark') continue;
        if (typeof s.isCloakedFrom === 'function' && s.isCloakedFrom(player.team)) continue;
      }
      const rx = s.radarStatePlayer === 'faint' && s.faintRadarPos ? s.faintRadarPos.x : s.body.x;
      const ry = s.radarStatePlayer === 'faint' && s.faintRadarPos ? s.faintRadarPos.y : s.body.y;
      const d = HB.Math.dist(player.body.x, player.body.y, rx, ry);
      if (d > maxContactDist) maxContactDist = d;
    }
    return Math.min(maxCap, Math.max(baseRange, Math.ceil((maxContactDist * 1.12) / 500) * 500));
  }

  function clampToScopeRim(cx, cy, rRad, rx, ry, pad) {
    const dx = rx - cx;
    const dy = ry - cy;
    const d = Math.hypot(dx, dy);
    const maxR = rRad - (pad || 5);
    if (d <= maxR || d < 0.001) return { x: rx, y: ry, clamped: false };
    return { x: cx + (dx / d) * maxR, y: cy + (dy / d) * maxR, clamped: true };
  }

  function drawOctagon(ctx, x, y, r, fill, stroke, lineW) {
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineW || 1;
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * HB.Math.TWO_PI + Math.PI / 8;
      const ox = x + Math.cos(a) * r;
      const oy = y + Math.sin(a) * r;
      if (k === 0) ctx.moveTo(ox, oy);
      else ctx.lineTo(ox, oy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  function classBlipRadius(shipClass, hostile) {
    if (shipClass === 'Cruiser') return hostile ? 6.4 : 6.0;
    if (shipClass === 'Destroyer') return hostile ? 5.6 : 5.3;
    if (shipClass === 'Frigate') return hostile ? 5.0 : 4.8;
    if (shipClass === 'Corvette') return hostile ? 3.8 : 3.4;
    return hostile ? 2.7 : 2.5;
  }

  function drawRadarTerrainAndObjectives(ctx, world, toRadar, scale, cx, cy, rRad, mobilePerfMode) {
    // 1. Planets (horizon discs)
    const planets = world.planets;
    if (planets && planets.length > 0) {
      for (let i = 0; i < planets.length; i++) {
        const pl = planets[i];
        if (!pl) continue;
        const pt = toRadar(pl.x, pl.y);
        const pr = pl.radius * scale;
        ctx.fillStyle = mobilePerfMode ? 'rgba(20, 48, 84, 0.34)' : 'rgba(20, 48, 84, 0.55)';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pr, 0, HB.Math.TWO_PI);
        ctx.fill();
        ctx.strokeStyle = 'rgba(92, 214, 255, 0.65)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    }

    // 2. Asteroids (uniform muted rock outlines so players can read cover lanes)
    const asteroids = world.asteroids;
    if (asteroids && asteroids.length > 0) {
      const limSq = (rRad + 16) * (rRad + 16);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.40)';
      ctx.lineWidth = 0.8;
      for (let i = 0; i < asteroids.length; i++) {
        const a = asteroids[i];
        if (!a || !a.alive || !a.body) continue;
        const pt = toRadar(a.body.x, a.body.y);
        if (HB.Math.distSq(pt.x, pt.y, cx, cy) > limSq) continue;
        const ar = Math.max(1.4, (a.radius || 40) * scale);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, ar, 0, HB.Math.TWO_PI);
        ctx.fill();
        if (ar >= 2.6) ctx.stroke();
      }
    }

    // 3. Mid-range ring & subtle crosshairs
    ctx.strokeStyle = 'rgba(138, 174, 214, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, rRad * 0.5, 0, HB.Math.TWO_PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - rRad, cy);
    ctx.lineTo(cx + rRad, cy);
    ctx.moveTo(cx, cy - rRad);
    ctx.lineTo(cx, cy + rRad);
    ctx.stroke();

    // 4. Convoy Route & Friendly Starbase
    const isConvoy = Boolean(world.convoy && world.convoy.active);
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

    if (isConvoy && world.convoy.starbase) {
      const sb = world.convoy.starbase;
      const rawPt = toRadar(sb.x, sb.y);
      const pt = clampToScopeRim(cx, cy, rRad, rawPt.x, rawPt.y, 7);
      if (!pt.clamped) {
        ctx.strokeStyle = 'rgba(82, 229, 183, 0.42)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.max(6, sb.safetyRadius * scale), 0, HB.Math.TWO_PI);
        ctx.stroke();
      }
      drawOctagon(ctx, pt.x, pt.y, pt.clamped ? 4.5 : 5.5, '#52e5b7', '#d9fff3', 1);
    }
  }

  function drawRadarShips(ctx, world, player, toRadar, cx, cy, rRad, nowSec) {
    const ships = world.ships || [];
    const lastKnownMax = (HB.Data && HB.Data.SENSORS && HB.Data.SENSORS.lastKnownDuration) || 4.0;
    const innerSq = (rRad - 2) * (rRad - 2);

    for (let i = 0; i < ships.length; i++) {
      const sh = ships[i];
      if (!sh || !sh.alive || sh.isPlayer) continue;

      const isAlly = sh.team === player.team;
      const radarState = isAlly
        ? 'tracked'
        : sh.radarStatePlayer || (sh.detectedByPlayer === false ? 'dark' : 'tracked');

      // 1. DARK contact: only draw 4s fading last-known ghost ring
      if (radarState === 'dark') {
        if (sh.lastKnownPlayerPos && sh.lastKnownPlayerPos.age < lastKnownMax) {
          const gPt = toRadar(sh.lastKnownPlayerPos.x, sh.lastKnownPlayerPos.y);
          if (HB.Math.distSq(gPt.x, gPt.y, cx, cy) <= innerSq) {
            const fade = HB.Math.clamp(1 - sh.lastKnownPlayerPos.age / lastKnownMax, 0, 1);
            ctx.strokeStyle = rgba(RGB.ORANGE, 0.72 * fade);
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.arc(gPt.x, gPt.y, 3.6, 0, HB.Math.TWO_PI);
            ctx.stroke();
          }
        }
        continue;
      }

      // 2. FAINT contact ("Something's out there"): uniform pulsing hollow '?' ring
      if (radarState === 'faint') {
        const fx = sh.faintRadarPos ? sh.faintRadarPos.x : sh.body.x;
        const fy = sh.faintRadarPos ? sh.faintRadarPos.y : sh.body.y;
        const fPt = toRadar(fx, fy);
        if (HB.Math.distSq(fPt.x, fPt.y, cx, cy) <= innerSq) {
          const pulse = 0.48 + 0.42 * Math.sin(nowSec * 5.2 + i * 1.7);
          ctx.strokeStyle = rgba(RGB.AMBER, pulse);
          ctx.lineWidth = 1.25;
          ctx.setLineDash([2.2, 2.2]);
          ctx.beginPath();
          ctx.arc(fPt.x, fPt.y, 4.4, 0, HB.Math.TWO_PI);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = rgba(RGB.AMBER, Math.min(1, pulse + 0.15));
          ctx.font = HB.Draw.monoFont(800, 7.5);
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('?', fPt.x, fPt.y + 0.5);
        }
        continue;
      }

      // 3. TRACKED contact (full lock)
      if (!isAlly && typeof sh.isCloakedFrom === 'function' && sh.isCloakedFrom(player.team)) {
        continue;
      }

      const rawPt = toRadar(sh.body.x, sh.body.y);
      const shouldClamp = Boolean(
        sh.isFreighter || sh.isSiegeBastion || (sh.team === 'union' && sh.isOrbitalBase)
      );
      const pt = shouldClamp ? clampToScopeRim(cx, cy, rRad, rawPt.x, rawPt.y, 6) : rawPt;
      if (!shouldClamp && HB.Math.distSq(pt.x, pt.y, cx, cy) > innerSq) continue;

      if (sh.isFreighter) {
        ctx.fillStyle = '#ffd166';
        ctx.strokeStyle = '#141a24';
        ctx.lineWidth = 1;
        ctx.fillRect(pt.x - 3.2, pt.y - 3.2, 6.4, 6.4);
        ctx.strokeRect(pt.x - 3.2, pt.y - 3.2, 6.4, 6.4);
      } else if (sh.team === 'union' && sh.isOrbitalBase) {
        const hostileP = Boolean(sh._diplomacy && sh._diplomacy.unionHostileToPlayer);
        drawOctagon(ctx, pt.x, pt.y, pt.clamped ? 4.6 : 5.8, hostileP ? '#f97316' : '#34d399', hostileP ? '#fecaca' : '#d1fae5', 1.25);
      } else if (sh.isSiegeBastion) {
        drawOctagon(ctx, pt.x, pt.y, pt.clamped ? 4.8 : 6.0, isAlly ? '#4cc9f0' : '#ff5c4d', isAlly ? '#d9fbff' : '#ffd8cc', 1.25);
      } else if (sh.isOrbitalBase) {
        const dSz = sh.def.baseTier === 'bastion' ? 5.2 : sh.def.baseTier === 'outpost' ? 3.8 : 2.7;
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
        const hostileP = Boolean(sh._diplomacy && sh._diplomacy.unionHostileToPlayer);
        ctx.fillStyle = hostileP ? '#fb923c' : '#34d399';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, classBlipRadius(sh.def.shipClass, false), 0, HB.Math.TWO_PI);
        ctx.fill();
      } else if (isAlly) {
        ctx.fillStyle = sh.cloaked ? '#a78bfa' : '#4cc9f0';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, classBlipRadius(sh.def.shipClass, false), 0, HB.Math.TWO_PI);
        ctx.fill();
      } else {
        const rad = classBlipRadius(sh.def.shipClass, true);
        ctx.fillStyle = '#ef5350';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, rad, 0, HB.Math.TWO_PI);
        ctx.fill();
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
  }

  const radarMethods = {
    /**
     * Render in-world translucent radar markers when a hostile is visually hidden
     * (behind terrain cover or outside optical sight range) yet detected on radar,
     * plus 4-second fading LAST CONTACT diamonds when a tracked contact goes dark.
     */
    _drawInWorldRadarMarkers(ctx, world, camera) {
      if (!world || !world.player || !Array.isArray(world.ships)) return;
      const player = world.player;
      const ships = world.ships;
      const invZ = 1 / Math.max(camera.zoom || 1, 0.22);
      const nowSec = typeof performance !== 'undefined' ? performance.now() * 0.001 : 0;
      const lastKnownMax = (HB.Data && HB.Data.SENSORS && HB.Data.SENSORS.lastKnownDuration) || 4.0;
      const labelFontPx = HB.Math.clamp(9.5 * invZ, 9.5, 22);

      for (let i = 0; i < ships.length; i++) {
        const sh = ships[i];
        if (!sh || !sh.alive || sh.isPlayer || sh.team === player.team) continue;

        const radarState = sh.radarStatePlayer || (sh.detectedByPlayer === false ? 'dark' : 'tracked');
        const visA = sh.visualAlpha !== undefined ? sh.visualAlpha : 1;

        // 1. FAINT radar contact ("Something's out there") when hull is not clearly seen
        if (radarState === 'faint' && visA < 0.45) {
          const fx = sh.faintRadarPos ? sh.faintRadarPos.x : sh.body.x;
          const fy = sh.faintRadarPos ? sh.faintRadarPos.y : sh.body.y;
          const pulse = 0.42 + 0.34 * Math.sin(nowSec * 5.2 + i * 1.9);
          const rM = Math.max(18 * invZ, 26);
          ctx.save();
          ctx.translate(fx, fy);
          ctx.strokeStyle = rgba(RGB.AMBER, pulse);
          ctx.lineWidth = Math.max(1.5, 1.7 * invZ);
          ctx.setLineDash([7 * invZ, 6 * invZ]);
          ctx.beginPath();
          ctx.arc(0, 0, rM, 0, HB.Math.TWO_PI);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.font = HB.Draw.monoFont(800, HB.Math.clamp(13 * invZ, 12, 28));
          ctx.fillStyle = rgba(RGB.AMBER, Math.min(0.92, pulse + 0.16));
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('?', 0, 1);
          ctx.font = HB.Draw.monoFont(700, labelFontPx);
          ctx.fillStyle = rgba(RGB.AMBER, Math.min(0.82, pulse + 0.08));
          ctx.fillText('FAINT CONTACT', 0, -rM - Math.max(8, 5 * invZ));
          ctx.restore();
          continue;
        }

        // 2. TRACKED radar contact behind visual terrain cover (hull occluded, radar bleeds through)
        if (radarState === 'tracked' && visA < 0.35 && !(typeof sh.isCloakedFrom === 'function' && sh.isCloakedFrom(player.team))) {
          const pulse = 0.56 + 0.24 * Math.sin(nowSec * 6.5 + i);
          const rM = Math.max(18 * invZ, (sh.body.radius || 22) * 0.85);
          ctx.save();
          ctx.translate(sh.body.x, sh.body.y);
          ctx.strokeStyle = rgba(RGB.HOSTILE, pulse);
          ctx.fillStyle = rgba(RGB.HOSTILE, 0.12);
          ctx.lineWidth = Math.max(1.5, 1.8 * invZ);
          ctx.setLineDash([6 * invZ, 4 * invZ]);
          ctx.beginPath();
          ctx.moveTo(0, -rM);
          ctx.lineTo(rM, 0);
          ctx.lineTo(0, rM);
          ctx.lineTo(-rM, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.font = HB.Draw.monoFont(700, labelFontPx);
          ctx.fillStyle = rgba(RGB.HOSTILE, Math.min(0.9, pulse + 0.12));
          ctx.textAlign = 'center';
          ctx.fillText('RADAR CONTACT', 0, -rM - Math.max(8, 5 * invZ));
          ctx.restore();
          continue;
        }

        // 3. Fading 4-second LAST CONTACT ghost diamond when a tracked enemy went dark or cloaked
        if (radarState === 'dark' && sh.lastKnownPlayerPos && sh.lastKnownPlayerPos.age < lastKnownMax) {
          const gp = sh.lastKnownPlayerPos;
          const fade = HB.Math.clamp(1 - gp.age / lastKnownMax, 0, 1);
          const rG = Math.max(16, (sh.body.radius || 22) * 0.95);
          ctx.save();
          ctx.translate(gp.x, gp.y);
          ctx.strokeStyle = rgba(RGB.ORANGE, 0.55 * fade);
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
          ctx.font = HB.Draw.monoFont(700, labelFontPx);
          ctx.fillStyle = `rgba(253, 186, 116, ${(0.62 * fade).toFixed(3)})`;
          ctx.textAlign = 'center';
          ctx.fillText('LAST CONTACT', 0, -rG - Math.max(8, 5 * invZ));
          ctx.restore();
        }
      }
    },

    /**
     * Render crisp bottom-right Tactical Sector Radar (<canvas id="sector-radar">).
     * Plots: Planets, Asteroids (muted cover lanes), Convoy route, Starbase,
     * Allies, Detected Hostiles (FAINT '?' & TRACKED class dots), 4s ghost rings, Player arrow.
     * Never plots ordnance.
     */
    renderSectorRadar(radarCanvas, world) {
      if (!radarCanvas || !world || !world.player) return;
      const ctx = radarCanvas.getContext('2d');
      if (!ctx) return;

      const baseW = Number(radarCanvas._logicalW || radarCanvas.width) || 168;
      const baseH = Number(radarCanvas._logicalH || radarCanvas.height) || 168;
      radarCanvas._logicalW = baseW;
      radarCanvas._logicalH = baseH;
      const radarMaxDpr = this.mobilePerfMode ? 1.5 : 3;
      const { dpr } = HB.Draw.ensureHiDPI(radarCanvas, baseW, baseH, radarMaxDpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const cx = baseW * 0.5;
      const cy = baseH * 0.5;
      const rRad = Math.min(cx, cy) - 6;
      const player = world.player;
      const isConvoy = Boolean(world.convoy && world.convoy.active);
      const hasPlanets = Boolean(world.planets && world.planets.length > 0);

      const targetRange = computeTargetRadarRange(world, player, isConvoy, hasPlanets);
      const prevRange = typeof world.radarRange === 'number' && world.radarRange > 0 ? world.radarRange : targetRange;
      const radarRange = Math.abs(targetRange - prevRange) > 50
        ? prevRange + (targetRange - prevRange) * 0.14
        : targetRange;
      world.radarRange = radarRange;
      const scale = rRad / radarRange;

      ctx.clearRect(0, 0, baseW, baseH);

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, rRad, 0, HB.Math.TWO_PI);
      ctx.fillStyle = this.mobilePerfMode ? 'rgba(6, 12, 24, 0.40)' : 'rgba(6, 12, 24, 0.88)';
      ctx.fill();
      ctx.clip();

      const toRadar = (wx, wy) => ({
        x: cx + (wx - player.body.x) * scale,
        y: cy + (wy - player.body.y) * scale
      });

      const nowSec = typeof performance !== 'undefined' ? performance.now() * 0.001 : 0;
      drawRadarTerrainAndObjectives(ctx, world, toRadar, scale, cx, cy, rRad, this.mobilePerfMode);
      drawRadarShips(ctx, world, player, toRadar, cx, cy, rRad, nowSec);

      // Player directional arrow at radar center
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
  };

  Object.assign(HB.Renderer.prototype, radarMethods);

  HB.RenderRadar = {
    methods: radarMethods,
    computeTargetRadarRange
  };
})(window);
