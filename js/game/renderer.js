(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  const INK = HB.Palette.INK;
  const RGB = HB.Palette.RGB;
  const rgba = HB.Color.rgba;

  const HULL_DRAWERS = {
    Cruiser: '_drawCruiserHull',
    Destroyer: '_drawDestroyerHull',
    Frigate: '_drawFrigateHull',
    Corvette: '_drawCorvetteHull'
  };

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false }) || canvas.getContext('2d');
      this.dpr = 1;
      this.maxDpr = 2;
      this.mobilePerfMode = false;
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

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      const rawW = Math.max(1, rect.width || this.width || 1280);
      const rawH = Math.max(1, rect.height || this.height || 720);
      const hi = HB.Draw.ensureHiDPI(this.canvas, rawW, rawH, this.maxDpr || 2);
      this.dpr = hi.dpr;
      this.width = hi.cssW;
      this.height = hi.cssH;
      if (hi.resized) {
        this._bgCache = null;
      }
      this.scaleX = hi.width / rawW;
      this.scaleY = hi.height / rawH;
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
        cctx.strokeStyle = INK;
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
          const inten = isBoost ? 1.0 : HB.Math.clamp(newest.intensity !== undefined ? newest.intensity : 0.75, 0.2, 1.0);
          const ribbonHead = isBoost
            ? headCol
            : ship.team === 'enemy'
              ? `rgba(255, 198, 170, ${(0.42 * inten * alpha).toFixed(3)})`
              : `rgba(196, 238, 255, ${(0.46 * inten * alpha).toFixed(3)})`;
          const hw = (isBoost ? 2.15 : 0.75 + 0.85 * inten) * sc * fade;
          this._drawTaperedRibbon(ctx, pts, null, null, hw, ribbonHead, tailCol, true);
        }
      }
    }

    /** #4 — Brief 2-6 frame additive muzzle & explosion light washes illuminating ships & nearby asteroids */
    _drawDynamicLightFlashes(ctx, lightFlashes) {
      if (!lightFlashes || lightFlashes.length === 0) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const maxFlashes = this.mobilePerfMode ? Math.min(4, lightFlashes.length) : lightFlashes.length;
      const startIdx = lightFlashes.length - maxFlashes;
      for (let i = startIdx; i < lightFlashes.length; i++) {
        const lf = lightFlashes[i];
        const frac = HB.Math.clamp(lf.life / Math.max(lf.maxLife, 0.001), 0, 1);
        const alpha = lf.intensity * frac * frac;
        if (alpha <= 0.01) continue;
        const r = lf.radius * (0.78 + (1 - frac) * 0.35);
        HB.Draw.glow(
          ctx,
          lf.x,
          lf.y,
          1,
          r,
          [
            [0, lf.color],
            [0.38, lf.color],
            [1, 'rgba(0, 0, 0, 0)']
          ],
          { save: false, alpha: HB.Math.clamp(alpha, 0, 0.72) }
        );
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
      const strobeR = strobeOn ? haloR : haloR * 0.48;
      // Port (Left, -Y): Aviation Red
      HB.Draw.glow(
        ctx,
        sx,
        -sy,
        0.4,
        strobeR,
        [
          [0, `rgba(255, 220, 220, ${markerAlpha.toFixed(3)})`],
          [0.32, `rgba(255, 68, 78, ${(markerAlpha * 0.85).toFixed(3)})`],
          [1, 'rgba(255, 48, 60, 0)']
        ],
        { save: false }
      );

      // Starboard (Right, +Y): Aviation Emerald Green
      HB.Draw.glow(
        ctx,
        sx,
        sy,
        0.4,
        strobeR,
        [
          [0, `rgba(220, 255, 236, ${markerAlpha.toFixed(3)})`],
          [0.32, `rgba(52, 238, 152, ${(markerAlpha * 0.85).toFixed(3)})`],
          [1, 'rgba(34, 211, 130, 0)']
        ],
        { save: false }
      );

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

      // Toggleable In-Battle Weapon Range & Turret Arc Overlay ([V] / RNG or auto-on in Tactical Pause)
      // Warships also display their merged firing arcs with upright weapon names by default in combat.
      this._tacticalArcsOverlayActive = Boolean(
        world.player && world.player.alive && (world.showTacticalArcs || world.tacticalPaused)
      );
      this._defaultWarshipArcsDrawn = false;
      if (this._tacticalArcsOverlayActive) {
        this._drawPlayerTacticalArcs(ctx, world.player, camera, { world });
      } else if (
        world.player &&
        world.player.alive &&
        world.player.hasQuadShields &&
        HB.TacticalArcs &&
        typeof this._drawPlayerTacticalArcs === 'function'
      ) {
        this._drawPlayerTacticalArcs(ctx, world.player, camera, { compact: true });
        this._defaultWarshipArcsDrawn = true;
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
              ? rgba(RGB.SKY_LIGHT, 0.62 + pulse * 0.30)
              : isAllyView
                ? `rgba(167, 139, 250, ${(0.52 + pulse * 0.28).toFixed(3)})`
                : revealed
                  ? rgba(RGB.SKY, 0.58 + pulse * 0.32)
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
              ctx.font = HB.Draw.monoFont(800, Math.round(10 * invZ));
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
          const fp = HB.Math.clamp(9.5 * invZ, 9.5, 22);
          ctx.font = HB.Draw.monoFont(700, fp);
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

      // Continuous Channeled Laser beams, Particle Lances, Ion Tethers, Repulsor cones & Arc lightning
      this._drawActiveBeams(ctx, world.ships);
      this._drawFlashLances(ctx, world.effects.flashLances);
      this._drawActiveTethers(ctx, world.ships);
      this._drawConeWaves(ctx, world.effects.coneWaves);
      this._drawLightningBolts(ctx, world.effects.lightningBolts);

      // Fixed-Hardpoint Nose Bore-Sight Guide (hidden while Option A Range Mode shows true-range nose brackets)
      if (world.player && world.player.alive) {
        if (!this._tacticalArcsOverlayActive) {
          this._drawPlayerBoreSight(ctx, world.player, camera);
        }
        if (this.mobilePerfMode && typeof this._drawMobileDiegeticArcs === 'function') {
          this._drawMobileDiegeticArcs(ctx, world.player, camera, world.planets);
        }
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
        grad.addColorStop(0, rgba(RGB.AMBER, 0.18 + pulse * 0.08));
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
        if (this.mobilePerfMode && typeof this._drawMobileMissileEdgeAlerts === 'function') {
          this._drawMobileMissileEdgeAlerts(ctx, world.player, world.projectiles, camera);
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
            ctx.font = HB.Draw.monoFont(this.mobilePerfMode ? 800 : 700, 10.5);
            const intelText = this.mobilePerfMode
              ? dMeters >= 1000
                ? `${(dMeters / 1000).toFixed(1)}km`
                : `${dMeters}m`
              : `${np.label} ${(dMeters / 1000).toFixed(1)}km`;
            const halfTextW = ctx.measureText(intelText).width * 0.5 + 8;
            const labelX = HB.Math.clamp(ex, halfTextW, this.width - halfTextW);
            const labelY = ey > this.height - 52 ? ey - 18 : ey + 20;
            ctx.textAlign = 'center';
            if (this.mobilePerfMode) {
              ctx.strokeStyle = 'rgba(5, 10, 18, 0.92)';
              ctx.lineWidth = 2.6;
              ctx.lineJoin = 'round';
              ctx.strokeText(intelText, labelX, labelY);
            }
            ctx.fillStyle = 'rgba(253, 224, 71, 0.9)';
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

    _drawShip(ctx, ship, camera, asteroids, planets) {
      const b = ship.body;
      const frontHalf =
        ship.shieldArcVisualRad > 0.01
          ? ship.shieldArcVisualRad
          : typeof ship.getActiveShieldHalfAngle === 'function'
            ? ship.getActiveShieldHalfAngle()
            : ship.def.frontArcHalfAngle;

      ctx.save();
      ctx.translate(b.x, b.y);

      // 1, 1b & 1c. Velocity vector, gravity pull chevron & bow re-entry plasma shock arcs
      this._drawShipVelocityAndReentry(ctx, ship, camera, planets);

      ctx.rotate(b.angle);

      // 1d. Tactical Firing-Arc Reload Indicators (Player Warship ONLY)
      this._drawShipReloadArcIndicators(ctx, ship, camera);

      // 2 & 2b. Shield arc guide & 4-Arc Cardinal Directional Armor ring
      this._drawShipDirectionalArmorRing(ctx, ship, frontHalf);

      // 3, 4, 4b & 4c. Hull geometry, thrusters, ambient life, rim light & EMP crackle
      this._drawShipHullAndThrusters(ctx, ship, planets);

      // 5. Active Shield Arc(s) — 4-Quadrant Warship Shields & Legacy Orbital Base Shields
      const shieldVis = ship.shieldActive ? Math.max(ship.shieldDeployVisual || 0, 0.08) : ship.shieldDeployVisual || 0;
      if (ship.hasQuadShields && ship.shields && ship.def.hasShield !== false) {
        this._drawQuadShieldWalls(ctx, ship);
      } else if (ship.def.hasShield !== false && shieldVis > 0.02) {
        this._drawLegacyShieldArc(ctx, ship, frontHalf, shieldVis);
      }

      // 5b. Crisp 4-Beat LoL Weapon Charge Telegraphs & Rotary Spool Halo
      this._drawShipChargeTelegraphs(ctx, ship, camera, asteroids, planets);

      ctx.restore();

      // 6. Compact world-space Hull & Energy bar above all non-player ships
      if (!ship.isPlayer) {
        this._drawWorldMiniBars(ctx, ship, camera);
      }
    }

    /** Sections 1, 1b & 1c: Player velocity drift vector, gravity pull chevron, and bow re-entry shock arcs */
    _drawShipVelocityAndReentry(ctx, ship, camera, planets) {
      const b = ship.body;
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
          const jitter = 0.94 + HB.RNG.vfx() * 0.14;
          ctx.save();
          ctx.rotate(velAngle);

          const cv = HB.Data.getClassVisuals(ship);
          // Outer warm orange plasma shock wave
          ctx.strokeStyle = `rgba(255, 118, 42, ${(0.42 * inten * jitter).toFixed(3)})`;
          ctx.lineWidth = cv.bowShockW * (0.7 + inten * 0.45);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(0, 0, bowR + 2, -1.05, 1.05);
          ctx.stroke();

          // Inner incandescent yellow-white bow compression arc
          ctx.strokeStyle = `rgba(255, 232, 178, ${(0.78 * inten * jitter).toFixed(3)})`;
          ctx.lineWidth = cv.bowCoreW;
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
    }

    /** Section 1d: Tactical Firing-Arc Reload Indicators (fallback when world-space warship arcs were not drawn) */
    _drawShipReloadArcIndicators(ctx, ship, camera) {
      if (this._tacticalArcsOverlayActive || this._defaultWarshipArcsDrawn) return;
      const b = ship.body;
      if (ship.isPlayer && ship.hasQuadShields && Array.isArray(ship.weapons)) {
        if (HB.TacticalArcs && typeof HB.TacticalArcs.buildDescriptorsFromShip === 'function') {
          const descriptors = HB.TacticalArcs.buildDescriptorsFromShip(ship);
          if (descriptors.length > 0) {
            const shieldR = (ship.def && ship.def.shieldRadius) || b.radius + 16;
            const rangeOrigin =
              HB.Data && typeof HB.Data.getShipRangeOriginRadius === 'function'
                ? HB.Data.getShipRangeOriginRadius(ship)
                : shieldR;
            const zoom = Math.max(camera.zoom || 0.3, 0.10);
            ctx.save();
            ctx.globalAlpha = 0.52;
            HB.TacticalArcs.drawOptionAArcs(ctx, {
              cx: 0,
              cy: 0,
              angle: 0,
              innerRadius: shieldR,
              rangeOrigin,
              descriptors,
              unitScale: 1,
              screenZoom: zoom,
              muted: true,
              showLabels: false
            });
            ctx.restore();
          }
          return;
        }
        const hasAim =
          ship.controls &&
          typeof ship.controls.aimWorldX === 'number' &&
          typeof ship.controls.aimWorldY === 'number' &&
          isFinite(ship.controls.aimWorldX) &&
          isFinite(ship.controls.aimWorldY);
        const forgivingRad = 5 * HB.Math.DEG_TO_RAD;
        const invZ = 1 / Math.max(camera.zoom, 0.25);
        const lwScale = Math.min(invZ, 1.8);
        const dashScale = Math.min(invZ, 1.6);
        const shieldR = (ship.def && ship.def.shieldRadius) || ship.body.radius + 16;
        const qGap = 3.5 * HB.Math.DEG_TO_RAD;
        const quadArcBounds = {};
        for (const qa of HB.Geom.quadArcs(ship.armor, qGap)) {
          quadArcBounds[qa.key] = { a0: qa.start, a1: qa.end };
        }
        const shieldThickScale = HB.Math.clamp(ship.shieldThicknessVisual || 1.0, 0.32, 2.25);
        const baseWallT = HB.Math.clamp(shieldR * 0.092, 11.5, 76);
        const shieldSwell = HB.Math.clamp((shieldThickScale - 1.0) * (baseWallT * 0.28), -baseWallT * 0.18, baseWallT * 0.28);
        const timingClearance = Math.max(28, shieldR * 0.052);
        const timingRingR = shieldR + shieldSwell + timingClearance;
        const drawnQuadTiming = {};
        const drawnArcKeys = new Set();
        const shipAimLocal = hasAim
          ? HB.Math.angleDelta(
              b.angle,
              Math.atan2(ship.controls.aimWorldY - b.y, ship.controls.aimWorldX - b.x)
            )
          : null;

        for (let wi = 0; wi < ship.weapons.length; wi++) {
          const rawSl = ship.weapons[wi];
          if (!rawSl || rawSl.controlGroup !== 'primary') continue;
          const rawM = rawSl.mount;
          const rawW = rawSl.def;
          if (!rawM || !rawW) continue;

          // Ship-centered arcs: deduplicate primary mounts sharing identical (arcCenter, arcWidth, weaponId)
          // (e.g. Frigate 2× Front or Destroyer 3× Front batteries) so they render one crisp unified cone.
          const arcKey = `${rawW.id}:${Math.round((rawM.arcCenter || 0) * 100)}:${Math.round((rawM.arcWidth || 0) * 100)}`;
          if (drawnArcKeys.has(arcKey)) continue;
          drawnArcKeys.add(arcKey);

          const groupSlots = ship.weapons.filter(
            (s2) =>
              s2 &&
              s2.controlGroup === 'primary' &&
              s2.mount &&
              s2.def &&
              `${s2.def.id}:${Math.round((s2.mount.arcCenter || 0) * 100)}:${Math.round((s2.mount.arcWidth || 0) * 100)}` ===
                arcKey
          );
          const isUnifiedGroup = groupSlots.length > 1;

          // Pick the best online/ready representative slot in this shared arc group so one knocked/fried mount
          // never masks active sibling barrels as OFFLINE or FRIED.
          let sl = rawSl;
          let unifiedReboot = rawSl.rebootProgress || 0;
          let unifiedIonFried = rawSl.ionFriedTimer || 0;
          if (isUnifiedGroup) {
            const onlineSlots = groupSlots.filter((s2) => !s2.offline);
            if (onlineSlots.length === 0) {
              unifiedReboot = Math.max(...groupSlots.map((s2) => s2.rebootProgress || 0));
              sl = groupSlots[0];
            } else {
              const unfried = onlineSlots.filter((s2) => (s2.ionFriedTimer || 0) <= 0.05);
              if (unfried.length === 0) {
                unifiedIonFried = Math.min(...onlineSlots.map((s2) => s2.ionFriedTimer || 0));
                sl = onlineSlots[0];
              } else {
                unifiedIonFried = 0;
                sl = unfried.reduce((best, cur) =>
                  (cur.cooldownTimer || 0) < (best.cooldownTimer || 0) ? cur : best
                );
              }
            }
          }

          const m = sl.mount;
          const w = sl.def;
          if (!m || !w) continue;

          // Ship-centered cone anchor (flush with 4×90° shield dividers, zero turret parallax)
          const mx = 0;
          const my = 0;
          const arcCenter = m.arcCenter || 0;
          const halfArc = (m.arcWidth || 90 * HB.Math.DEG_TO_RAD) * 0.5;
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
          const drawTimingOnThisSlot = !drawnQuadTiming[quadKey];
          if (drawTimingOnThisSlot) drawnQuadTiming[quadKey] = true;

          let hovered = false;
          if (shipAimLocal !== null) {
            const rel = Math.abs(HB.Math.angleDelta(arcCenter, shipAimLocal));
            hovered = rel <= halfArc + forgivingRad;
          }

          if (sl.offline) {
            this._drawReloadArcOfflineCone(ctx, {
              sl,
              isSamePairedProw: isUnifiedGroup,
              unifiedReboot,
              mx,
              my,
              a0,
              a1,
              coneRange,
              qa0,
              qa1,
              qCenter,
              timingRingR,
              dashScale,
              lwScale,
              drawTimingOnThisSlot
            });
            continue;
          }

          const ionFriedRem = isUnifiedGroup ? unifiedIonFried : sl.ionFriedTimer || 0;
          if (ionFriedRem > 0.05) {
            this._drawReloadArcIonFriedCone(ctx, {
              ionFriedRem,
              mx,
              my,
              a0,
              a1,
              coneRange,
              qa0,
              qa1,
              qCenter,
              timingRingR,
              dashScale,
              lwScale,
              drawTimingOnThisSlot
            });
            continue;
          }

          this._drawReloadArcActiveCone(ctx, {
            sl,
            w,
            ship,
            mx,
            my,
            arcCenter,
            a0,
            a1,
            coneRange,
            qa0,
            qa1,
            qCenter,
            timingRingR,
            hovered,
            dashScale,
            lwScale,
            drawTimingOnThisSlot
          });
        }
      }
    }

    _drawReloadArcOfflineCone(ctx, arc) {
      const { sl, mx, my, a0, a1, coneRange, dashScale, lwScale } = arc;
      // Knocked offline (45s/60s passive repair, resets to 0 on hit) — quiet dashed crimson outline (zero fill bleed)
      const resetFlash = sl.arcResetFlash || 0;
      const outlineAlpha = 0.24 + resetFlash * 0.48;
      ctx.save();
      ctx.translate(mx, my);
      ctx.setLineDash([8 * dashScale, 9 * dashScale]);
      ctx.strokeStyle = rgba(RGB.HOSTILE_SOFT, outlineAlpha);
      ctx.lineWidth = (1.2 + resetFlash * 0.9) * lwScale;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a0) * 18, Math.sin(a0) * 18);
      ctx.lineTo(Math.cos(a0) * coneRange, Math.sin(a0) * coneRange);
      ctx.arc(0, 0, coneRange, a0, a1);
      ctx.lineTo(Math.cos(a1) * 18, Math.sin(a1) * 18);
      ctx.stroke();
      ctx.restore();
    }

    _drawReloadArcIonFriedCone(ctx, arc) {
      const { mx, my, a0, a1, coneRange, dashScale, lwScale } = arc;
      // Temporarily disabled by Capital Ion / Ion hit — dashed pulsing violet outline
      const nowSec = typeof performance !== 'undefined' ? performance.now() * 0.001 : 0;
      const pulse = 0.5 + 0.5 * Math.sin(nowSec * 9.5);
      const outlineAlpha = 0.36 + pulse * 0.24;
      ctx.save();
      ctx.translate(mx, my);
      ctx.setLineDash([7 * dashScale, 7 * dashScale]);
      ctx.strokeStyle = rgba(RGB.ION, outlineAlpha);
      ctx.lineWidth = 1.45 * lwScale;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a0) * 18, Math.sin(a0) * 18);
      ctx.lineTo(Math.cos(a0) * coneRange, Math.sin(a0) * coneRange);
      ctx.arc(0, 0, coneRange, a0, a1);
      ctx.lineTo(Math.cos(a1) * 18, Math.sin(a1) * 18);
      ctx.stroke();
      ctx.restore();
    }

    _drawReloadArcActiveCone(ctx, arc) {
      const { sl, w, ship, mx, my, arcCenter, a0, a1, coneRange, hovered, dashScale, lwScale } = arc;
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
      let edgeAlpha;
      let rimAlpha;

      if (ready || isCharging) {
        // Crisp emerald-green when ready (brightening slightly on active charge telegraph)
        r = isCharging ? 110 : 34;
        g = isCharging ? 231 : 229;
        bl = isCharging ? 183 : 138;
        edgeAlpha = hovered ? 0.58 : 0.28;
        rimAlpha = Math.min(1, (hovered ? 0.90 : 0.62) + readyFlash * 0.35);
      } else {
        // Calm amber while recharging (outer arc sweep shows progress directly, zero interior fill)
        const t = Math.pow(frac, 1.35);
        r = Math.round(HB.Math.lerp(245, 224, t));
        g = Math.round(HB.Math.lerp(158, 198, t));
        bl = Math.round(HB.Math.lerp(11, 56, t));
        edgeAlpha = hovered ? 0.34 : 0.16;
        rimAlpha = hovered ? 0.80 : 0.56;
      }

      ctx.save();
      ctx.translate(mx, my);

      // 1. Side boundary rays (Option A: clean outlines only, zero fill wash)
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

      // 2. Outer range rim with symmetric reload sweep (no hull-rim holsters)
      ctx.setLineDash([]);
      const span = (a1 - a0) * frac;
      const s0 = arcCenter - span * 0.5;
      const s1 = arcCenter + span * 0.5;

      // Quiet full outer baseline
      ctx.strokeStyle = `rgba(${r}, ${g}, ${bl}, ${(edgeAlpha * 0.62).toFixed(3)})`;
      ctx.lineWidth = 1.05 * lwScale;
      ctx.beginPath();
      ctx.arc(0, 0, coneRange, a0, a1);
      ctx.stroke();

      // Crisp symmetric progress sweep along outer arc
      if (frac > 0.005) {
        ctx.strokeStyle = `rgba(${r}, ${g}, ${bl}, ${rimAlpha.toFixed(3)})`;
        ctx.lineWidth = (ready ? (hovered ? 2.35 : 1.85) : 2.1) * lwScale;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, coneRange, s0, s1);
        ctx.stroke();
      }

      // 3. Brief 0.25s emerald lock-in pulse along outer arc right as bank hits 100% ready
      if (ready && readyFlash > 0.01) {
        const pulseAlpha = readyFlash * 0.62;
        const pulseExpand = (1 - readyFlash) * 9 * lwScale;
        ctx.strokeStyle = `rgba(110, 231, 183, ${pulseAlpha.toFixed(3)})`;
        ctx.lineWidth = 2.4 * lwScale;
        ctx.beginPath();
        ctx.arc(0, 0, coneRange + pulseExpand, a0, a1);
        ctx.stroke();
      }

      // 4. Live barrel bearing sightline inside hovered ready cone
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
    }

    /** Sections 2 & 2b: Shield coverage guide and 4-arc directional armor ring / breach rims */
    _drawShipDirectionalArmorRing(ctx, ship, frontHalf) {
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
        const gap = 0.065;
        const arcSpecs = HB.Geom.quadArcs(a, gap).map((qa) => ({
          key: qa.key,
          val: qa.val,
          max: qa.max,
          s: qa.start,
          e: qa.end
        }));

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
              ctx.strokeStyle = rgba(RGB.AMBER, 0.38 + wear * 0.48);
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
    }

    /** Sections 3, 4, 4b & 4c: Hull geometry, thrusters, ambient nav strobes, planet rim light & EMP crackle */
    _drawShipHullAndThrusters(ctx, ship, planets) {
      const b = ship.body;
      const scale = ship.def.scale;
      // 3 & 4. Hull Geometry + Thrusters (Orbital Bases, Cruiser 9x, Destroyer 7x, Frigate 6x, Corvette 3x, Freighter 2x, Fighter 1x)
      const hullDrawer = !ship.isOrbitalBase && HULL_DRAWERS[ship.def.shipClass];
      if (ship.isOrbitalBase) {
        this._drawOrbitalBaseHull(ctx, ship);
      } else if (hullDrawer) {
        this[hullDrawer](ctx, ship);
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

          // Fighters roll smoothly up to 35° (+5° extra roll) using baked ±20°/±30° frames; heavier Strike Bombers
          // keep a restrained 14° bank so their aft turret and heavy hull stay rigid and legible.
          const isBomber = ship.def.shipClass === 'Bomber';
          const bakedDeg = ovaSpr.bankStage || 0;
          const extraDeg = isBomber ? 14 : Math.max(15, 35 - bakedDeg * 0.55);
          const rollRad = absB * (extraDeg * HB.Math.DEG_TO_RAD);
          const ySquash = Math.cos(rollRad);
          const skewY = bank * (isBomber ? 0.025 : bakedDeg >= 30 ? 0.068 : 0.115);
          const dipOffsetY = bank * (isBomber ? 0.9 : 2.4) * scale;
          ctx.save();
          ctx.transform(1, 0, skewY, ySquash, recoilX, dipOffsetY);

          // Twin 1984 OVA differential thrust-vectoring main engines (faction-matched exhaust palette)
          const exhaustCol = ship.boosting
            ? (ship.colors && ship.colors.boost) || '#ffd166'
            : (ship.colors && ship.colors.engine) || (ship.team === 'enemy' ? '#f97316' : '#38bdf8');
          const diffGain = isBomber ? 0.36 : 0.44;
          const portMult = HB.Math.clamp(1 + turnV * diffGain, 1 - diffGain, 1 + diffGain);
          const stbdMult = HB.Math.clamp(1 - turnV * diffGain, 1 - diffGain, 1 + diffGain);
          const gimbalRad = -turnV * ((isBomber ? 8.5 : 11.5) * HB.Math.DEG_TO_RAD);
          const fighterCruisePop = isBomber ? 0 : HB.Math.clamp((thrustV - 0.28) / 0.69, 0, 1);
          const fighterBoostNorm = isBomber ? 0 : HB.Math.clamp((thrustV - 1.0) / 0.38, 0, 1);
          const lenCoeff = 19.0 + 6.2 * fighterCruisePop - 1.6 * fighterBoostNorm;
          const baseLen = lenCoeff * thrustV * scale;
          const plumeW = (3.8 + 0.65 * fighterCruisePop) * scale;
          const half = ovaSpr.size * 0.5;
          const fid = ship.factionId || (ship.team === 'union' ? 'union' : ship.team === 'enemy' ? 'concord' : 'treaty');
          const bNozzles =
            fid === 'farline' && isBomber
              ? [
                  { x: -55, y: -13, mult: portMult, ph: 0, wScale: 1.0 },
                  { x: -53, y: 0, mult: 0.9, ph: 0.95, wScale: 0.78 },
                  { x: -55, y: 13, mult: stbdMult, ph: 1.9, wScale: 1.0 }
                ]
              : fid === 'farline'
                ? [
                    { x: -35, y: -8, mult: portMult, ph: 0, wScale: 0.95 },
                    { x: -34, y: 0, mult: 0.88, ph: 0.95, wScale: 0.76 },
                    { x: -35, y: 8, mult: stbdMult, ph: 1.9, wScale: 0.95 }
                  ]
                : [
                    { x: -23 * scale, y: -7.2 * scale, mult: portMult, ph: 0, wScale: 1.0 },
                    { x: -23 * scale, y: 7.2 * scale, mult: stbdMult, ph: 1.9, wScale: 1.0 }
                  ];
          for (let bi = 0; bi < bNozzles.length; bi++) {
            const bn = bNozzles[bi];
            const nSt = this._getPointHullDamageState(ship, bn.x / half, bn.y / half, false);
            const nw = plumeW * (bn.wScale || 1.0);
            if (nSt.detached) {
              this._drawSeveredThrusterLeak(ctx, (nSt.seamX !== null ? nSt.seamX : -0.44) * half, bn.y, nw, exhaustCol, (ship.animPhase || 0) + bn.ph);
            } else {
              this._drawOVAThrusterPlume(ctx, bn.x, bn.y, baseLen * bn.mult, nw, exhaustCol, gimbalRad, ship.boosting, (ship.animPhase || 0) + bn.ph);
            }
          }

          // Crisp boost ignition Mach ring + slender wingtip speed streaks
          this._drawBoostAndBankFX(ctx, ship, {
            nozzleX: -26 * scale,
            ringR: 11.8 * scale,
            wingX: -12 * scale,
            wingY: 23 * scale,
            streakLen: 21 * scale,
            color: exhaustCol,
            half
          });

          // Balanced 1984 OVA pressurized RCS side vernier jets (bow/stern turning couple + twin retro brakes)
          this._drawShipVernierRCS(ctx, ship, {
            bowX: 14.5 * scale,
            bowY: 5.5 * scale,
            sternX: -17.5 * scale,
            sternY: 12.5 * scale,
            retroX: 15 * scale,
            retroY: 8.5 * scale,
            len: (isBomber ? 12.8 : 15.2) * scale,
            halfW: (isBomber ? 1.95 : 2.25) * scale,
            retroLen: 13.2 * scale,
            half
          });

          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          const hasCut = Boolean((ship.hasDetachedParts || ship.hasShatteredParts) && !ship._isBlueprint);
          if (hasCut) {
            ctx.save();
            this._applyDetachedPartsClip(ctx, ship.getHullPartLayout(), ship.detachedParts, half, ship.shatteredParts);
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
            const flameLen = (ship.boosting ? 26 : 14) * scale + HB.RNG.vfx() * 6;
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
    }

    /** Section 5 (quadrant warships): 4-quadrant thick plasma shield walls + [Q] wave & ripples */
    _drawQuadShieldWalls(ctx, ship) {
      const s = ship.shields;
      const baseSr = ship.def.shieldRadius;
      const shieldColor = ship.colors.shield;
      const isLargeHull = HB.Data.isLargeHullClass(ship);
      const gap = 3.5 * HB.Math.DEG_TO_RAD;
      const thickScale = HB.Math.clamp(ship.shieldThicknessVisual || 1.0, 0.32, 2.25);
      const isHighShields = thickScale > 1.38 || ship.shieldMode === 'high_shields';
      const isHighEngines = thickScale < 0.65 || ship.shieldMode === 'high_engines';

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
      const strokeUnit = Math.max(1.0, baseWallThick / 15.5);

      const pulseT = HB.Math.clamp((ship.shieldModePulseTimer || 0) / 0.50, 0, 1);
      const pulseProg = 1 - pulseT;
      const modeAlphaScale = isHighEngines ? 0.58 : isHighShields ? 1.15 : 1.0;
      const nowSec = typeof performance !== 'undefined' ? performance.now() * 0.001 : 0;

      const quadDefs = HB.Geom.quadArcs(ship.armor, gap).map((qa) => ({
        key: qa.key,
        a0: qa.start,
        a1: qa.end
      }));
      const quadOuterR = { front: outerMaxR, right: outerMaxR, rear: outerMaxR, left: outerMaxR };
      const cfg = {
        s,
        baseSr,
        shieldColor,
        isLargeHull,
        isHighShields,
        isHighEngines,
        baseWallThick,
        minWallThick,
        outerMaxR,
        innerR,
        effectiveSpanThick,
        strokeUnit,
        pulseT,
        pulseProg,
        modeAlphaScale,
        nowSec,
        isCloakedOff: Boolean(ship.cloaked),
        isCloakWarmup: !Boolean(ship.cloaked) && (ship.cloakShieldLockTimer || 0) > 0
      };

      ctx.save();
      ctx.lineCap = 'round';

      for (let qi = 0; qi < quadDefs.length; qi++) {
        const qd = quadDefs[qi];
        const nextOuterR = this._drawQuadShieldQuadrant(ctx, ship, qd, qi, cfg);
        if (nextOuterR !== null) quadOuterR[qd.key] = nextOuterR;
      }

      this._drawQuadShieldEffects(ctx, ship, cfg, quadOuterR);
      ctx.restore();
    }

    _drawQuadShieldQuadrant(ctx, ship, qd, qi, cfg) {
      const {
        s,
        shieldColor,
        isHighShields,
        isHighEngines,
        baseWallThick,
        minWallThick,
        outerMaxR,
        innerR,
        effectiveSpanThick,
        strokeUnit,
        pulseT,
        modeAlphaScale,
        nowSec,
        isCloakedOff,
        isCloakWarmup
      } = cfg;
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
        return null;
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
        return null;
      }

      if (isDown) {
        // SHIELDS DOWN quadrant: translucent red breach trench spanning innerR -> outerMaxR + bold pulsing dashed outer breach + inner amber reboot fill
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
        return innerR;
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
      // curOuterR returned to caller for quadOuterR[k]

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
      return curOuterR;
    }

    _drawQuadShieldEffects(ctx, ship, cfg, quadOuterR) {
      const {
        baseSr,
        shieldColor,
        isLargeHull,
        baseWallThick,
        outerMaxR,
        strokeUnit,
        pulseT,
        pulseProg
      } = cfg;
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
    }

    /** Section 5 (legacy single/dual shield arcs): Orbital Bases & non-quad warships */
    _drawLegacyShieldArc(ctx, ship, frontHalf, shieldVis) {
      const sr = ship.def.shieldRadius;
      const shieldColor = ship.colors.shield;
      const arcOffsets = ship.dualShieldArcs ? [0, Math.PI] : [0];
      const isLargeHull = HB.Data.isLargeHullClass(ship);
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

    /** Section 5b: Crisp 4-Beat LoL Weapon Charge Telegraphs & Rotary Spool Halo */
    _drawShipChargeTelegraphs(ctx, ship, camera, asteroids, planets) {
      const b = ship.body;
      const scale = ship.def.scale;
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
        const lockThresh = sl.def && sl.def.chargeLockFrac > 0 ? sl.def.chargeLockFrac : 0.72;
        const isLockedFinal = pct >= lockThresh;
        const drawMx = isSpinal ? (b.radius || 120) * 0.88 : mx;
        const drawMy = isSpinal ? 0 : my;
        const drawAng = isSpinal ? 0 : ang;
        const drawMuzzleX = isSpinal ? 0 : muzzleX;
        let beamLen = isSpinal
          ? sl.def.range || 3400
          : isLance
            ? sl.def.range || 1400
            : sl.def.range || 1150;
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
        const rawZoom =
          camera && typeof camera === 'object'
            ? (typeof camera.getEffectiveZoom === 'function' ? camera.getEffectiveZoom() : camera.zoom) || 1
            : 1;
        const invZ = 1 / Math.max(rawZoom, 0.42);
        // Spinal = blazing gold-amber hazard corridor; Particle Lance = electric cyan; Railgun = ice-blue -> white-gold lock
        const rgb = isSpinal
          ? ship.team === 'player' ? '255, 209, 102' : '255, 96, 82'
          : isLance
            ? ship.team === 'player' ? '92, 234, 255' : '150, 224, 255'
            : isLockedFinal
              ? ship.team === 'player' ? '253, 224, 71' : '255, 132, 92'
              : ship.team === 'player' ? '186, 230, 253' : '255, 168, 128';

        // 1. Forward targeting telegraph (Spinal = hazard lane; Lance = prism; Rail = Option 3 Narrowing Danger Corridor!)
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
          ctx.strokeStyle = rgba(RGB.WHITE, 0.32 + pct * 0.68);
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
            ctx.strokeStyle = rgba(RGB.WHITE, (pct - 0.32) * 1.15);
            ctx.lineWidth = (1.2 + pct * 2.0) * invZ;
            ctx.beginPath();
            ctx.moveTo(drawMuzzleX, 0);
            ctx.lineTo(drawMuzzleX + beamLen, 0);
            ctx.stroke();
          }
        } else {
          // Option 3: Soft translucent narrowing danger corridor -> locked white-gold commit lane!
          const trackFrac = HB.Math.clamp(pct / Math.max(0.05, lockThresh), 0, 1);
          const lockFrac = isLockedFinal ? HB.Math.clamp((pct - lockThresh) / Math.max(0.05, 1 - lockThresh), 0, 1) : 0;
          const pulse = 0.74 + 0.26 * Math.sin(pct * Math.PI * (isLockedFinal ? 22 : 10));
          const halfW = (isLockedFinal ? 2.4 + (1 - lockFrac) * 3.2 : 18 - trackFrac * 12.5) * invZ;
          const cGrad = ctx.createLinearGradient(drawMuzzleX, 0, drawMuzzleX + beamLen, 0);
          cGrad.addColorStop(
            0,
            isLockedFinal
              ? `rgba(${rgb}, ${(0.38 + lockFrac * 0.32).toFixed(3)})`
              : `rgba(${rgb}, ${(0.14 + trackFrac * 0.22).toFixed(3)})`
          );
          cGrad.addColorStop(0.76, `rgba(${rgb}, ${(isLockedFinal ? 0.22 : 0.08).toFixed(3)})`);
          cGrad.addColorStop(1, `rgba(${rgb}, 0)`);
          ctx.fillStyle = cGrad;
          ctx.beginPath();
          ctx.moveTo(drawMuzzleX, -halfW * 0.38);
          ctx.lineTo(drawMuzzleX + beamLen, -halfW);
          ctx.lineTo(drawMuzzleX + beamLen, halfW);
          ctx.lineTo(drawMuzzleX, halfW * 0.38);
          ctx.closePath();
          ctx.fill();

          if (isLockedFinal) {
            ctx.strokeStyle = rgba(RGB.WHITE, (0.78 + lockFrac * 0.22) * pulse);
            ctx.lineWidth = (1.4 + lockFrac * 0.8) * invZ;
            ctx.beginPath();
            ctx.moveTo(drawMuzzleX, 0);
            ctx.lineTo(drawMuzzleX + beamLen, 0);
            ctx.stroke();
          }
        }

        // 2. Iconic 1984 OVA 4-point optical muzzle star-glint (Railgun) OR convergence ring (Spinal/Lance)
        if (!isSpinal && !isLance) {
          const lockPulse = isLockedFinal ? 0.94 + 0.24 * Math.sin(pct * Math.PI * 24) : 1.0;
          const glintR = (12 + pct * 30) * invZ * lockPulse;
          const bGrad = ctx.createRadialGradient(drawMuzzleX, 0, 1, drawMuzzleX, 0, glintR * 0.78);
          bGrad.addColorStop(0, rgba(RGB.WHITE, 0.72 + pct * 0.28));
          bGrad.addColorStop(0.42, `rgba(${rgb}, ${(0.45 + pct * 0.45).toFixed(3)})`);
          bGrad.addColorStop(1, `rgba(${rgb}, 0)`);
          ctx.fillStyle = bGrad;
          ctx.beginPath();
          ctx.arc(drawMuzzleX, 0, glintR * 0.78, 0, HB.Math.TWO_PI);
          ctx.fill();

          // Sharp 4-point anime star-glint (readable even zoomed way out!)
          ctx.strokeStyle = isLockedFinal ? (ship.team === 'player' ? '#fef08a' : '#fed7aa') : '#e0f2fe';
          ctx.lineWidth = (1.5 + pct * 1.4) * invZ;
          ctx.beginPath();
          ctx.moveTo(drawMuzzleX - glintR * 1.18, 0);
          ctx.lineTo(drawMuzzleX + glintR * 1.18, 0);
          ctx.moveTo(drawMuzzleX, -glintR * 0.90);
          ctx.lineTo(drawMuzzleX, glintR * 0.90);
          ctx.stroke();
        } else {
          const bloomR = (isSpinal ? 46 : 14) + pct * (isSpinal ? 82 : 24);
          const bGrad = ctx.createRadialGradient(drawMuzzleX, 0, 1, drawMuzzleX, 0, bloomR);
          bGrad.addColorStop(0, rgba(RGB.WHITE, 0.55 + pct * 0.45));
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
        }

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
      const flick = 0.90 + HB.RNG.vfx() * 0.20;
      const l = len * (0.44 + inten * 0.62) * flick;
      const w = halfW * (0.72 + inten * 0.32);

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angleRad);
      ctx.globalCompositeOperation = 'lighter';

      // Pressurized gas cone (ice-cyan for allies, warm amber-white for hostiles)
      const outerCol = isEnemy ? 'rgba(253, 186, 116, ' : 'rgba(125, 211, 252, ';
      const tipGrad = ctx.createLinearGradient(0, 0, l, 0);
      tipGrad.addColorStop(0, rgba(RGB.WHITE, 0.68 * inten));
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
      ctx.fillStyle = rgba(RGB.WHITE, 0.72 * inten);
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

    /** Opposing bow/stern RCS rotational verniers + angled twin retro-braking jets (skips ports on broken-off hull chunks!) */
    _drawShipVernierRCS(ctx, ship, ports) {
      if (!ports) return;
      const turnV = ship.turnVisual || 0;
      const absTurn = Math.abs(turnV);
      const isEnemy = ship.team === 'enemy';
      const half = ports.half || 0;
      const isGone = (x, y) =>
        half > 0 && this._getPointHullDamageState(ship, x / half, y / half, false).detached;

      // Rotational torque couple:
      // Turning right (CW, +Y) -> Bow Port fires -Y, Stern Starboard fires +Y!
      // Turning left (CCW, -Y) -> Bow Starboard fires +Y, Stern Port fires -Y!
      if (absTurn > 0.08) {
        const dir = turnV > 0 ? 1 : -1;
        const inten = HB.Math.clamp(absTurn * 1.05, 0.14, 0.94);
        if (dir > 0) {
          if (!isGone(ports.bowX, -ports.bowY)) {
            this._drawOVAVernierJet(ctx, ports.bowX, -ports.bowY, -Math.PI * 0.52, ports.len, ports.halfW, inten, isEnemy);
          }
          if (!isGone(ports.sternX, ports.sternY)) {
            this._drawOVAVernierJet(ctx, ports.sternX, ports.sternY, Math.PI * 0.48, ports.len * 0.90, ports.halfW * 0.92, inten * 0.90, isEnemy);
          }
        } else {
          if (!isGone(ports.bowX, ports.bowY)) {
            this._drawOVAVernierJet(ctx, ports.bowX, ports.bowY, Math.PI * 0.52, ports.len, ports.halfW, inten, isEnemy);
          }
          if (!isGone(ports.sternX, -ports.sternY)) {
            this._drawOVAVernierJet(ctx, ports.sternX, -ports.sternY, -Math.PI * 0.48, ports.len * 0.90, ports.halfW * 0.92, inten * 0.90, isEnemy);
          }
        }
      }

      // Twin angled forward retro-braking verniers when reversing (S)
      const retroV = ship.retroVisual !== undefined ? ship.retroVisual : ship.thrustingReverse ? 1 : 0;
      if (retroV > 0.06) {
        const rLen = ports.retroLen || ports.len * 1.05;
        if (!isGone(ports.retroX, -ports.retroY)) {
          this._drawOVAVernierJet(ctx, ports.retroX, -ports.retroY, -0.34, rLen, ports.halfW * 1.04, retroV * 0.94, isEnemy);
        }
        if (!isGone(ports.retroX, ports.retroY)) {
          this._drawOVAVernierJet(ctx, ports.retroX, ports.retroY, 0.34, rLen, ports.halfW * 1.04, retroV * 0.94, isEnemy);
        }
      }
    }

    /** Crisp Mach ring on boost ignition + sleek wingtip speed streaks (respecting detached hull sections) */
    _drawBoostAndBankFX(ctx, ship, cfg) {
      if (!cfg) return;
      const half = cfg.half || 0;
      const rearBroken = Boolean(
        ship && ship.hasDetachedParts && typeof ship.isArcDetached === 'function' && ship.isArcDetached('rear')
      );
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // 1. Crisp translucent Mach-cone shock ring when Shift Boost first ignites (suppressed when stern engine bank is missing!)
      if (ship.boostIgniteTimer > 0 && !rearBroken) {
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

      // 2. Sleek wingtip plasma speed streaks while actively boosting (only on intact wings)
      if (ship.boosting && cfg.wingY) {
        const sl = cfg.streakLen * (0.86 + HB.RNG.vfx() * 0.24);
        const portGone = half > 0 && this._getPointHullDamageState(ship, cfg.wingX / half, -cfg.wingY / half, false).detached;
        const stbdGone = half > 0 && this._getPointHullDamageState(ship, cfg.wingX / half, cfg.wingY / half, false).detached;
        if (!portGone || !stbdGone) {
          const g = ctx.createLinearGradient(cfg.wingX, 0, cfg.wingX - sl, 0);
          g.addColorStop(0, 'rgba(255, 251, 235, 0.52)');
          g.addColorStop(0.42, cfg.color || '#ffd166');
          g.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.globalAlpha = 0.72;
          ctx.strokeStyle = g;
          ctx.lineWidth = Math.max(1.0, cfg.ringR * 0.09);
          ctx.lineCap = 'round';
          ctx.beginPath();
          if (!portGone) {
            ctx.moveTo(cfg.wingX, -cfg.wingY);
            ctx.lineTo(cfg.wingX - sl, -cfg.wingY * 1.05);
          }
          if (!stbdGone) {
            ctx.moveTo(cfg.wingX, cfg.wingY);
            ctx.lineTo(cfg.wingX - sl, cfg.wingY * 1.05);
          }
          ctx.stroke();
        }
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
      HB.Draw.glow(
        ctx,
        x,
        y,
        0,
        radius,
        [
          [0, '#ffffff'],
          [0.32, color],
          [1, 'rgba(0, 0, 0, 0)']
        ],
        { save: false }
      );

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
      HB.Draw.glow(
        ctx,
        ox,
        0,
        1,
        r * (ship.overheated ? 1.35 : 1.0),
        [
          [0, ship.overheated ? `rgba(255, 110, 64, ${intensity.toFixed(3)})` : `rgba(253, 186, 116, ${intensity.toFixed(3)})`],
          [0.55, ship.overheated ? rgba(RGB.HOSTILE, intensity * 0.55) : `rgba(249, 115, 22, ${(intensity * 0.4).toFixed(3)})`],
          [1, 'rgba(0, 0, 0, 0)']
        ],
        { save: false, ellipseRx: r * 1.15, ellipseRy: Math.max(r * 0.75, sy * 1.6) }
      );
      // Glowing port & starboard radiator slits
      ctx.fillStyle = ship.overheated ? 'rgba(255, 232, 194, 0.85)' : 'rgba(253, 186, 116, 0.62)';
      ctx.fillRect(ox - r * 0.28, -sy - 1.4, r * 0.56, 2.4);
      ctx.fillRect(ox - r * 0.28, sy - 1.0, r * 0.56, 2.4);
      ctx.restore();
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
      const cv = HB.Data.getClassVisuals(ship);
      const isFreighter = Boolean(ship.isFreighter);
      const isSiege = Boolean(ship.isSiegeBastion);
      const isBase = Boolean(ship.isOrbitalBase);
      const hasArmorCross = Boolean(!isFreighter && ship.hasDirectionalArmor && ship.armor);
      const barW = cv.barW * invZoom;
      const barH = cv.barH * invZoom;
      const yOffset = -((ship.def.shieldRadius || ship.body.radius + 8) + cv.barPadY * invZoom);
      const x = ship.body.x - barW * 0.5 - (hasArmorCross ? 7 * invZoom : 0);
      const y = ship.body.y + yOffset;

      ctx.save();
      // Pulsing tactical objective perimeter ring + header callout on Fortress Siege Bastion
      if (isSiege) {
        const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.005);
        const isAllyBastion = ship.team === 'player';
        const ringR = (ship.def.shieldRadius || 146) + 22;
        HB.Draw.ring(
          ctx,
          ship.body.x,
          ship.body.y,
          ringR,
          isAllyBastion ? rgba(RGB.PLAYER, 0.28 + pulse * 0.25) : rgba(RGB.CRIT, 0.34 + pulse * 0.3),
          Math.max(1.8, 2.2 * invZoom),
          [14 * invZoom, 10 * invZoom]
        );

        const tagText = isAllyBastion ? `DEFEND · ${ship.name}` : `OBJECTIVE · ${ship.name}`;
        ctx.font = HB.Draw.monoFont(800, Math.round(10.5 * Math.min(invZoom, 1.8)));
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
        const perimCol = hostileToPlayer
          ? rgba(RGB.HOSTILE, 0.32 + pulse * 0.25)
          : warnToPlayer
            ? rgba(RGB.WARN, 0.36 + pulse * 0.3)
            : rgba(RGB.UNION_OK, 0.22 + pulse * 0.14);
        HB.Draw.ring(
          ctx,
          ship.body.x,
          ship.body.y,
          perimR,
          perimCol,
          Math.max(1.6, 2.0 * invZoom),
          [16 * invZoom, 12 * invZoom]
        );

        const uTag = hostileToPlayer
          ? `ARAVEL UNION · HOSTILE`
          : warnToPlayer
            ? `ARAVEL UNION · LEAVE PERIMETER`
            : `ARAVEL UNION · NEUTRAL TERRITORY`;
        ctx.font = HB.Draw.monoFont(800, Math.round(10 * Math.min(invZoom, 1.8)));
        ctx.textAlign = 'center';
        ctx.fillStyle = hostileToPlayer ? '#fca5a5' : warnToPlayer ? '#fde68a' : '#6ee7b7';
        ctx.fillText(uTag, ship.body.x, y - 7 * Math.min(invZoom, 1.8));
      }

      const showEnergyBar = !isFreighter && !hasArmorCross && !ship.hasQuadShields;
      ctx.fillStyle = 'rgba(7, 11, 18, 0.76)';
      ctx.fillRect(x - 1 * invZoom, y - 1 * invZoom, barW + 2 * invZoom, barH + (showEnergyBar ? 5 : 2) * invZoom);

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
      if (cv.barNotches > 0) {
        const notches = cv.barNotches;
        ctx.fillStyle = 'rgba(7, 11, 18, 0.65)';
        const tickW = Math.max(1.0, 1.0 * invZoom);
        for (let ni = 1; ni < notches; ni++) {
          ctx.fillRect(x + (barW * ni) / notches - tickW * 0.5, y, tickW, barH);
        }
      }

      if (hasArmorCross && typeof this._drawWorldArmorCross === 'function') {
        this._drawWorldArmorCross(ctx, ship, x + barW + 17 * invZoom, y + barH * 0.5, invZoom);
      } else if (showEnergyBar) {
        const energyPct = HB.Math.clamp(ship.energy / ship.maxEnergy, 0, 1);
        ctx.fillStyle = isSiege
          ? ship.team === 'player' ? '#4cc9f0' : '#ff9442'
          : isUnion ? '#6ee7b7' : isBase ? '#c084fc' : '#f4b942';
        ctx.fillRect(x, y + barH + 1 * invZoom, barW * energyPct, 2 * invZoom);
      }

      // Crisp OVERHEAT status pill above any ship currently venting thermal overload
      if (ship.overheated && !isBase && !isFreighter) {
        const flash = 0.65 + 0.35 * Math.sin(performance.now() * 0.018);
        ctx.font = HB.Draw.monoFont(800, Math.round(9 * Math.min(invZoom, 1.6)));
        ctx.textAlign = 'center';
        ctx.fillStyle = `rgba(255, 138, 76, ${flash.toFixed(3)})`;
        ctx.fillText('OVERHEAT', ship.body.x, y - 5 * Math.min(invZoom, 1.6));
      }
      ctx.restore();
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
          ctx.strokeStyle = p.strokeColor || INK;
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
          ctx.strokeStyle = p.strokeColor || INK;
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(radius * 1.15, -radius * 0.25);
          ctx.lineTo(radius * 0.3, radius * 0.85);
          ctx.lineTo(-radius * 1.05, radius * 0.4);
          ctx.lineTo(-radius * 0.65, -radius * 0.8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (p.shape === 'plasma_glow') {
          // Soft backlit radial airbrush plasma globule (zero hard disc border!)
          const gr = radius * 1.95;
          ctx.globalAlpha = HB.Math.clamp(p.alpha * Math.pow(t, 0.72), 0, 1);
          const g = ctx.createRadialGradient(p.x, p.y, Math.max(0.4, radius * 0.14), p.x, p.y, gr);
          g.addColorStop(0, p.coreColor || '#f0fdf4');
          g.addColorStop(0.42, p.color || '#4ade80');
          g.addColorStop(1, 'rgba(21, 128, 61, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(p.x, p.y, gr, 0, HB.Math.TWO_PI);
          ctx.fill();
        } else if (p.shape === 'sabot') {
          // Tumbling cel-inked metallic Railgun sabot petal with superheated orange inner rail-scorch strip
          ctx.globalAlpha = HB.Math.clamp(p.alpha * Math.min(1, t * 1.8), 0, 1);
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle || 0);
          ctx.fillStyle = p.color || '#94a3b8';
          ctx.strokeStyle = p.strokeColor || INK;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(radius * 1.25, -radius * 0.36);
          ctx.lineTo(-radius * 1.25, -radius * 0.54);
          ctx.lineTo(-radius * 0.90, radius * 0.48);
          ctx.lineTo(radius * 0.96, radius * 0.34);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = p.coreColor || '#fb923c';
          ctx.fillRect(-radius * 0.78, radius * 0.08, radius * 1.56, radius * 0.28);
        } else if (p.shape === 'mach_ring') {
          // Perpendicular elliptical hypersonic Mach shock disc left behind Railgun flechettes
          ctx.globalAlpha = HB.Math.clamp(p.alpha * t, 0, 1);
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle || 0);
          ctx.strokeStyle = p.color || '#bae6fd';
          ctx.lineWidth = Math.max(0.85, (1.4 + t * 1.2));
          ctx.beginPath();
          ctx.ellipse(0, 0, radius * 0.32, radius, 0, 0, HB.Math.TWO_PI);
          ctx.stroke();
        } else if (p.shape === 'booster_canister') {
          // Tumbling cel-inked spent Pincer Cruise solid booster canister with amber band & dying aft ember
          ctx.globalAlpha = HB.Math.clamp(p.alpha * Math.min(1, t * 1.55), 0, 1);
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle || 0);
          const bl = radius * 2.15;
          const bw = radius * 0.72;
          ctx.fillStyle = p.color || '#94a3b8';
          ctx.fillRect(-bl * 0.5, -bw * 0.5, bl, bw);
          ctx.fillStyle = '#475569';
          ctx.fillRect(-bl * 0.5, 0, bl, bw * 0.5);
          ctx.fillStyle = p.coreColor || '#f59e0b';
          ctx.fillRect(-bl * 0.16, -bw * 0.5, bl * 0.34, bw);
          ctx.strokeStyle = p.strokeColor || INK;
          ctx.lineWidth = 1.25;
          ctx.strokeRect(-bl * 0.5, -bw * 0.5, bl, bw);
          if (t > 0.48) {
            const emberA = (t - 0.48) / 0.52;
            ctx.globalCompositeOperation = 'lighter';
            ctx.fillStyle = `rgba(251, 146, 60, ${(emberA * 0.92).toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(-bl * 0.56, 0, radius * 0.48, 0, HB.Math.TWO_PI);
            ctx.fill();
          }
        } else if (p.shape === 'canister_half') {
          // Tumbling cel-inked split Shrapnel canister shell half with ordnance orange stripe
          ctx.globalAlpha = HB.Math.clamp(p.alpha * Math.min(1, t * 1.45), 0, 1);
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle || 0);
          const cw = radius * 2.05;
          const ch = radius * 0.78;
          ctx.fillStyle = p.color || '#94a3b8';
          ctx.fillRect(-cw * 0.5, -ch * 0.5, cw, ch);
          ctx.fillStyle = p.coreColor || '#f97316';
          ctx.fillRect(-cw * 0.24, -ch * 0.5, cw * 0.36, ch);
          ctx.strokeStyle = p.strokeColor || INK;
          ctx.lineWidth = 1.15;
          ctx.strokeRect(-cw * 0.5, -ch * 0.5, cw, ch);
        } else if (p.shape === 'flak_wisp') {
          // Subtle non-additive dark slate-charcoal vacuum dust puff (zero cartoon ink rim)
          const fade = Math.min(1, t * 1.45);
          const gr = radius;
          const wg = ctx.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, gr);
          wg.addColorStop(0, `rgba(42, 50, 64, ${(p.alpha * fade).toFixed(3)})`);
          wg.addColorStop(0.6, `rgba(22, 28, 38, ${(p.alpha * 0.65 * fade).toFixed(3)})`);
          wg.addColorStop(1, 'rgba(10, 14, 22, 0)');
          ctx.fillStyle = wg;
          ctx.beginPath();
          ctx.arc(p.x, p.y, gr, 0, HB.Math.TWO_PI);
          ctx.fill();
        } else if (p.shape === 'flak_core') {
          // Compact non-additive burnt-amber core crack inside Matte Slate flak burst
          const fade = Math.pow(t, 0.9);
          const gr = radius;
          const fg = ctx.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, gr);
          fg.addColorStop(0, `rgba(254, 215, 170, ${(p.alpha * 1.15 * fade).toFixed(3)})`);
          fg.addColorStop(0.42, `rgba(194, 95, 28, ${(p.alpha * 0.58 * fade).toFixed(3)})`);
          fg.addColorStop(1, 'rgba(124, 45, 18, 0)');
          ctx.fillStyle = fg;
          ctx.beginPath();
          ctx.arc(p.x, p.y, gr, 0, HB.Math.TWO_PI);
          ctx.fill();
        } else if (p.shape === 'flak_chip') {
          // Angular matte iron/charcoal shrapnel chip cooling from burnt copper to slate steel
          ctx.globalAlpha = HB.Math.clamp(p.alpha * Math.min(1, t * 1.45), 0, 1);
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle || 0);
          const hot = Math.pow(t, 2.2);
          ctx.fillStyle = hot > 0.62 ? p.coreColor || '#c2601e' : p.color || '#334155';
          ctx.beginPath();
          ctx.moveTo(radius, 0);
          ctx.lineTo(-radius * 0.42, -radius * 0.72);
          ctx.lineTo(-radius * 0.92, radius * 0.42);
          ctx.closePath();
          ctx.fill();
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
        ctx.font = HB.Draw.monoFont(700, fontSize);

        // Crisp dark outline for legibility against bright impacts
        ctx.lineWidth = 3 * invZoom;
        ctx.strokeStyle = 'rgba(7, 11, 18, 0.85)';
        ctx.strokeText(c.text, c.x, c.y);

        ctx.fillStyle = c.color;
        ctx.fillText(c.text, c.x, c.y);
      }
      ctx.restore();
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
