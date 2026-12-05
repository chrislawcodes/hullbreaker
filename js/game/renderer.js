(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  /**
   * 2D Canvas Renderer for Hullbreaker.
   * Built around true world-space coordinates, zoom-adaptive multi-scale parallax grid,
   * readable geometric warship hulls, directional shield/armor arcs, and off-screen telemetry.
   */
  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.dpr = 1;
      this.width = 1280;
      this.height = 720;

      // Pre-seeded deterministic parallax star layers for crisp zero-allocation rendering
      this.starLayers = [
        this._createStarLayer(70, 0.06, 0.9, 1.5, 'rgba(190, 210, 235, 0.28)'),
        this._createStarLayer(55, 0.16, 1.0, 1.9, 'rgba(218, 232, 248, 0.42)'),
        this._createStarLayer(30, 0.3, 1.3, 2.3, 'rgba(238, 244, 252, 0.62)')
      ];
    }

    _createStarLayer(count, parallax, minSize, maxSize, color) {
      const tileSize = 1400;
      const stars = [];
      let seed = Math.floor(parallax * 100000) + count * 97;
      const nextRand = () => {
        seed = (seed * 1664525 + 1013904223) % 4294967296;
        return seed / 4294967296;
      };
      for (let i = 0; i < count; i++) {
        stars.push({
          x: nextRand() * tileSize,
          y: nextRand() * tileSize,
          size: minSize + nextRand() * (maxSize - minSize)
        });
      }
      return { parallax, tileSize, color, stars };
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = Math.max(1, Math.floor(rect.width));
      this.height = Math.max(1, Math.floor(rect.height));

      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    render(world, camera) {
      const ctx = this.ctx;
      ctx.save();
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      // 1. Deep void backdrop
      this._drawBackground(ctx);

      // 2. Multi-layer parallax starfield (screen-wrapped)
      this._drawStarfield(ctx, camera);

      // 3. World-space render pass
      ctx.save();
      camera.applyTransform(ctx);

      // Zoom-adaptive subtle world grid (scales smoothly from fighter to planetary 0.025x zoom)
      this._drawAdaptiveWorldGrid(ctx, camera);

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

      // Size-tiered 1-split Asteroid Field Terrain
      if (world.asteroids && world.asteroids.length > 0) {
        this._drawAsteroids(ctx, world.asteroids, camera);
      }

      // Effects underneath ships (shockwave rings)
      this._drawRings(ctx, world.effects.rings);

      // Toggleable In-Battle Weapon Range & Turret Arc Overlay ([V] or auto-on in Tactical Pause)
      if (world.player && world.player.alive && (world.showTacticalArcs || world.tacticalPaused)) {
        this._drawPlayerTacticalArcs(ctx, world.player, camera);
      }

      // Projectiles & trails
      this._drawProjectiles(ctx, world.projectiles);

      // Ships (player, wingmen, freighters & enemies)
      const isRaidConvoy = Boolean(
        world.convoy && world.convoy.active && world.convoy.side === 'raid'
      );
      for (let i = 0; i < world.ships.length; i++) {
        const ship = world.ships[i];
        if (ship.alive) {
          this._drawShip(ctx, ship, camera, world.asteroids, world.planets);
          if (isRaidConvoy && ship.isFreighter) {
            this._drawRaidFreighterObjectiveRing(ctx, ship, camera);
          }
        }
      }

      // Continuous Channeled Laser beams, Particle Lances, Guarded Siphon Tethers, Repulsor cones & Arc lightning
      this._drawActiveBeams(ctx, world.ships);
      this._drawFlashLances(ctx, world.effects.flashLances);
      this._drawActiveTethers(ctx, world.ships);
      this._drawConeWaves(ctx, world.effects.coneWaves);
      this._drawLightningBolts(ctx, world.effects.lightningBolts);

      // Fixed-Hardpoint Nose Bore-Sight Guide (Fighters & Corvettes with fixed forward guns)
      if (world.player && world.player.alive) {
        this._drawPlayerBoreSight(ctx, world.player, camera);
      }

      // Manual Target Lock Bracket & First-Order Intercept Lead Diamond Pip
      if (world.lockedTarget && world.lockedTarget.alive) {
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

      // Particles (sparks, thruster plumes, explosions)
      this._drawParticles(ctx, world.effects.particles);

      // Floating directional combat callouts
      this._drawCallouts(ctx, world.effects.callouts, camera);

      ctx.restore();

      // 4. Screen-space tactical overlays (multi-ship off-screen indicators, vignette)
      if (world.player && world.player.alive) {
        for (let i = 0; i < world.ships.length; i++) {
          const sh = world.ships[i];
          if (!sh || !sh.alive || sh.isPlayer) continue;
          this._drawOffscreenTargetIndicator(ctx, world.player, sh, camera, world);
        }
        if (world.convoy && world.convoy.active && world.convoy.starbase) {
          this._drawOffscreenStarbaseIndicator(ctx, world.player, world.convoy.starbase, camera);
        }
      }

      this._drawVignette(ctx);
      ctx.restore();
    }

    _drawBackground(ctx) {
      ctx.fillStyle = '#070b12';
      ctx.fillRect(0, 0, this.width, this.height);
    }

    _drawVignette(ctx) {
      const cx = this.width * 0.5;
      const cy = this.height * 0.5;
      const outerR = Math.max(this.width, this.height) * 0.72;
      const grad = ctx.createRadialGradient(cx, cy, outerR * 0.45, cx, cy, outerR);
      grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
      grad.addColorStop(1, 'rgba(2, 4, 8, 0.48)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    _drawStarfield(ctx, camera) {
      const halfW = this.width * 0.5;
      const halfH = this.height * 0.5;

      for (let l = 0; l < this.starLayers.length; l++) {
        const layer = this.starLayers[l];
        const tile = layer.tileSize;
        const p = layer.parallax;
        ctx.fillStyle = layer.color;

        // Subtle parallax shift modulated softly by zoom so zooming feels deep
        const offsetX = -camera.x * p * Math.pow(camera.zoom, 0.35);
        const offsetY = -camera.y * p * Math.pow(camera.zoom, 0.35);

        const startX = ((offsetX % tile) + tile) % tile;
        const startY = ((offsetY % tile) + tile) % tile;

        for (let i = 0; i < layer.stars.length; i++) {
          const st = layer.stars[i];
          let sx = (st.x + startX) % tile;
          let sy = (st.y + startY) % tile;

          // Tile across viewport if larger than tileSize
          for (let tx = sx - tile; tx < this.width + 4; tx += tile) {
            if (tx < -4) continue;
            for (let ty = sy - tile; ty < this.height + 4; ty += tile) {
              if (ty < -4) continue;
              ctx.fillRect(tx, ty, st.size, st.size);
            }
          }
        }
      }

      // Avoid unused var warning clarity
      void halfW;
      void halfH;
    }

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
          ctx.font = `${10 / camera.zoom}px ui-monospace, Menlo, Consolas, monospace`;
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
    }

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

        // 1b. Geosynchronous Orbit (GSO · 2,080m) & Lower Orbital Shell Hairlines
        const gsoR = pl.geoSyncRadius || 5280;
        if (gsoR > atmR + 300) {
          ctx.save();
          // Faint Mid-Orbit & Low-Orbit altitude tracks
          const midR = Math.round((atmR + gsoR) * 0.5 + 320);
          const lowR = r + 960;
          ctx.strokeStyle = 'rgba(192, 132, 252, 0.09)';
          ctx.lineWidth = Math.max(1.2, 0.9 * Math.min(invZoom, 5));
          ctx.setLineDash([14 * Math.min(invZoom, 6), 18 * Math.min(invZoom, 6)]);
          ctx.beginPath();
          ctx.arc(0, 0, lowR, 0, HB.Math.TWO_PI);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(0, 0, midR, 0, HB.Math.TWO_PI);
          ctx.stroke();

          // Crisp Geosynchronous Orbit (GSO) Ring
          ctx.strokeStyle = 'rgba(255, 196, 94, 0.24)';
          ctx.lineWidth = Math.max(1.8, 1.35 * Math.min(invZoom, 6));
          ctx.setLineDash([24 * Math.min(invZoom, 8), 16 * Math.min(invZoom, 8)]);
          ctx.beginPath();
          ctx.arc(0, 0, gsoR, 0, HB.Math.TWO_PI);
          ctx.stroke();
          ctx.setLineDash([]);

          // Subtle tactical GSO callout label on the northern horizon
          const gsoAlt = Math.round(gsoR - r);
          const fontPx = HB.Math.clamp(11 * invZoom, 11, 88);
          ctx.font = `700 ${fontPx.toFixed(1)}px monospace`;
          ctx.fillStyle = 'rgba(255, 206, 118, 0.55)';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          ctx.fillText(`GSO · ${gsoAlt}m`, 0, -gsoR - Math.max(10, 6 * invZoom));
          ctx.restore();
        }

        // 2. Multi-Layer Outer Rayleigh Atmospheric Glow (3,200m -> 3,620m)
        const haloOuterR = r + 420;
        const haloGrad = ctx.createRadialGradient(0, 0, r * 0.96, 0, 0, haloOuterR);
        haloGrad.addColorStop(0, 'rgba(64, 186, 245, 0.34)');
        haloGrad.addColorStop(0.32, 'rgba(54, 162, 235, 0.22)');
        haloGrad.addColorStop(0.68, 'rgba(42, 118, 212, 0.09)');
        haloGrad.addColorStop(1, 'rgba(24, 68, 156, 0)');
        ctx.fillStyle = haloGrad;
        ctx.beginPath();
        ctx.arc(0, 0, haloOuterR, 0, HB.Math.TWO_PI);
        ctx.fill();

        // Bright sunlit NW upper-atmosphere crescent bloom
        const litHaloX = sunX * r * 0.18;
        const litHaloY = sunY * r * 0.18;
        const litHaloGrad = ctx.createRadialGradient(
          litHaloX,
          litHaloY,
          r * 0.88,
          litHaloX,
          litHaloY,
          r + 360
        );
        litHaloGrad.addColorStop(0, 'rgba(128, 228, 255, 0.28)');
        litHaloGrad.addColorStop(0.45, 'rgba(76, 201, 240, 0.14)');
        litHaloGrad.addColorStop(1, 'rgba(76, 201, 240, 0)');
        ctx.fillStyle = litHaloGrad;
        ctx.beginPath();
        ctx.arc(0, 0, r + 380, 0, HB.Math.TWO_PI);
        ctx.fill();

        // 3. Planetary Sphere Disc (clipped strictly to r = 3,200m)
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, HB.Math.TWO_PI);
        ctx.clip();

        // 3a. Deep oceanic base planetary gradient illuminated from sunward NW limb
        const baseGrad = ctx.createRadialGradient(
          sunX * r * 0.56,
          sunY * r * 0.56,
          r * 0.08,
          0,
          0,
          r * 1.18
        );
        baseGrad.addColorStop(0, '#3a7a9e');
        baseGrad.addColorStop(0.32, '#224f72');
        baseGrad.addColorStop(0.68, '#102642');
        baseGrad.addColorStop(1, '#071122');
        ctx.fillStyle = baseGrad;
        ctx.fillRect(-r, -r, r * 2, r * 2);

        // 3b & 3c. Deterministic Continents & Craters (rotating in exact geosynchronous lockstep with GSO!)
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
              ctx.fillStyle = 'rgba(138, 114, 82, 0.36)';
              ctx.strokeStyle = 'rgba(196, 166, 122, 0.2)';
            } else if (cont.tone === 'teal') {
              ctx.fillStyle = 'rgba(46, 118, 126, 0.36)';
              ctx.strokeStyle = 'rgba(118, 206, 214, 0.18)';
            } else {
              ctx.fillStyle = 'rgba(74, 96, 126, 0.34)';
              ctx.strokeStyle = 'rgba(148, 178, 212, 0.18)';
            }
            ctx.lineWidth = Math.max(4, 2.2 * Math.min(invZoom, 8));
            ctx.fill();
            ctx.stroke();
          }
        }

        if (pl.craters && pl.craters.length > 0) {
          for (let c = 0; c < pl.craters.length; c++) {
            const cr = pl.craters[c];
            const cx = cr.x * r;
            const cy = cr.y * r;
            const crR = cr.r * r;

            ctx.fillStyle = 'rgba(8, 16, 28, 0.32)';
            ctx.beginPath();
            ctx.arc(cx, cy, crR, 0, HB.Math.TWO_PI);
            ctx.fill();

            ctx.strokeStyle = 'rgba(182, 214, 236, 0.22)';
            ctx.lineWidth = Math.max(2.4, crR * 0.08);
            ctx.beginPath();
            ctx.arc(cx, cy, crR, sunAng - 1.15, sunAng + 1.15);
            ctx.stroke();
          }
        }
        ctx.restore();

        // 3d. Subtle Curved Drifting Atmospheric Cloud Strata Bands
        if (pl.cloudBands && pl.cloudBands.length > 0) {
          ctx.save();
          // Gently tilt cloud latitudes slightly relative to horizontal horizon
          ctx.rotate(-0.18);
          for (let b = 0; b < pl.cloudBands.length; b++) {
            const band = pl.cloudBands[b];
            const yLat = band.lat * r;
            const bandH = band.width * r;
            const drift = Math.sin(pl.cloudPhase * band.speedMult + band.phaseOffset) * r * 0.28;
            const spanW = r * (0.95 + band.arcSpan * 0.55);

            ctx.strokeStyle = `rgba(218, 240, 255, ${band.alpha.toFixed(3)})`;
            ctx.lineWidth = bandH;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(-spanW + drift, yLat + bandH * 0.22);
            ctx.quadraticCurveTo(drift, yLat - bandH * 0.45, spanW + drift, yLat + bandH * 0.22);
            ctx.stroke();
          }
          ctx.restore();
        }

        // 3e. Dramatic Sunward-to-Nightside Terminator Shadow
        // Linear gradient along the sun axis creating bright NW sunlit hemisphere,
        // subtle warm amber-violet dusk penumbra, and deep midnight-indigo nightside
        const termGrad = ctx.createLinearGradient(
          sunX * r * 1.05,
          sunY * r * 1.05,
          -sunX * r * 1.02,
          -sunY * r * 1.02
        );
        termGrad.addColorStop(0, 'rgba(180, 238, 255, 0.06)');
        termGrad.addColorStop(0.36, 'rgba(12, 24, 42, 0.02)');
        termGrad.addColorStop(0.54, 'rgba(72, 46, 68, 0.26)');
        termGrad.addColorStop(0.68, 'rgba(12, 16, 34, 0.72)');
        termGrad.addColorStop(1, 'rgba(4, 7, 16, 0.92)');
        ctx.fillStyle = termGrad;
        ctx.fillRect(-r, -r, r * 2, r * 2);

        // Subtle spherical limb darkening around edges of the globe
        const edgeGrad = ctx.createRadialGradient(0, 0, r * 0.72, 0, 0, r);
        edgeGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
        edgeGrad.addColorStop(0.84, 'rgba(4, 10, 22, 0.22)');
        edgeGrad.addColorStop(1, 'rgba(3, 8, 18, 0.54)');
        ctx.fillStyle = edgeGrad;
        ctx.fillRect(-r, -r, r * 2, r * 2);

        // 3f. Faint Warm Amber Orbital City-Light Flecks (strictly on the dark nightside!)
        if (pl.cityClusters && pl.cityClusters.length > 0) {
          for (let c = 0; c < pl.cityClusters.length; c++) {
            const cl = pl.cityClusters[c];
            for (let l = 0; l < cl.lights.length; l++) {
              const lt = cl.lights[l];
              const sunDot = lt.x * sunX + lt.y * sunY;
              // Only illuminate clusters past the dusk terminator
              if (sunDot > 0.06) continue;
              const nightStrength = HB.Math.clamp((0.06 - sunDot) / 0.24, 0, 1);
              const lx = lt.x * r;
              const ly = lt.y * r;
              const lr = Math.max(2.8, lt.size * r, 1.15 * Math.min(invZoom, 6));

              ctx.fillStyle = `rgba(255, 194, 104, ${(0.22 * lt.brightness * nightStrength).toFixed(3)})`;
              ctx.beginPath();
              ctx.arc(lx, ly, lr * 2.3, 0, HB.Math.TWO_PI);
              ctx.fill();

              ctx.fillStyle = `rgba(255, 224, 152, ${(0.68 * lt.brightness * nightStrength).toFixed(3)})`;
              ctx.beginPath();
              ctx.arc(lx, ly, lr, 0, HB.Math.TWO_PI);
              ctx.fill();
            }
          }
        }

        // 3g. Crisp Sunlit Inner Atmospheric Limb Rim Highlight
        ctx.strokeStyle = 'rgba(138, 232, 255, 0.72)';
        ctx.lineWidth = Math.max(6, 4.5 * Math.min(invZoom, 12));
        ctx.beginPath();
        ctx.arc(0, 0, r - 2, sunAng - 1.48, sunAng + 1.48);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(230, 250, 255, 0.55)';
        ctx.lineWidth = Math.max(2.5, 1.8 * Math.min(invZoom, 10));
        ctx.beginPath();
        ctx.arc(0, 0, r - 1, sunAng - 1.15, sunAng + 1.15);
        ctx.stroke();

        ctx.restore(); // end planetary disc clip

        // Subtle dark rim around full horizon so nightside silhouette stays readable against stars
        ctx.strokeStyle = 'rgba(72, 134, 196, 0.36)';
        ctx.lineWidth = Math.max(2.2, 1.6 * Math.min(invZoom, 10));
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, HB.Math.TWO_PI);
        ctx.stroke();

        // 4. Faint Dashed Tactical Altitude Rings (ATMOSPHERE 3,480m & LOW ORBIT 4,150m)
        const dashScale = Math.min(invZoom, 12);
        ctx.save();
        // Upper Atmosphere Re-Entry Threshold Ring (3,480m)
        ctx.strokeStyle = 'rgba(255, 166, 94, 0.24)';
        ctx.lineWidth = Math.max(1.8, 1.25 * dashScale);
        ctx.setLineDash([14 * dashScale, 12 * dashScale]);
        ctx.beginPath();
        ctx.arc(0, 0, atmR, 0, HB.Math.TWO_PI);
        ctx.stroke();

        // Low Orbit Tactical Guide Ring (r + 950m = 4,150m)
        const lowOrbitR = r + 950;
        ctx.strokeStyle = 'rgba(92, 206, 248, 0.16)';
        ctx.lineWidth = Math.max(1.5, 1.1 * dashScale);
        ctx.setLineDash([20 * dashScale, 18 * dashScale]);
        ctx.beginPath();
        ctx.arc(0, 0, lowOrbitR, 0, HB.Math.TWO_PI);
        ctx.stroke();
        ctx.setLineDash([]);

        // Subtle Northern Horizon Tactical Ring Labels
        const fontPx = HB.Math.clamp(10.5 * invZoom, 11, 220);
        ctx.font = `700 ${fontPx.toFixed(1)}px ui-monospace, Menlo, Consolas, monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';

        ctx.fillStyle = 'rgba(255, 184, 120, 0.42)';
        ctx.fillText('ATMOSPHERE · 280m', 0, -atmR - fontPx * 0.35);

        ctx.fillStyle = 'rgba(116, 212, 248, 0.34)';
        ctx.fillText(`LOW ORBIT · ${pl.name}`, 0, -lowOrbitR - fontPx * 0.35);

        ctx.restore();
        ctx.restore();
      }
    }

    _drawShip(ctx, ship, camera, asteroids, planets) {
      const b = ship.body;
      const scale = ship.def.scale;
      const frontHalf = ship.def.frontArcHalfAngle;

      ctx.save();
      ctx.translate(b.x, b.y);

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
          const jitter = 0.94 + Math.random() * 0.14;
          ctx.save();
          ctx.rotate(velAngle);

          // Outer warm orange plasma shock wave
          ctx.strokeStyle = `rgba(255, 118, 42, ${(0.42 * inten * jitter).toFixed(3)})`;
          ctx.lineWidth = (ship.def.shipClass === 'Frigate' ? 14 : ship.def.shipClass === 'Corvette' ? 10 : 7) * (0.7 + inten * 0.45);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(0, 0, bowR + 2, -1.05, 1.05);
          ctx.stroke();

          // Inner incandescent yellow-white bow compression arc
          ctx.strokeStyle = `rgba(255, 232, 178, ${(0.78 * inten * jitter).toFixed(3)})`;
          ctx.lineWidth = (ship.def.shipClass === 'Frigate' ? 5.2 : ship.def.shipClass === 'Corvette' ? 3.8 : 2.6);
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

      ctx.rotate(b.angle);

      // 2. Subtle Front Shield arc coverage guide (dynamically matches 120° / 180° / 240° subsystem or Dual Opposing Base Shields!)
      if (!ship.isFreighter && ship.def.hasShield !== false) {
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

      // 3 & 4. Hull Geometry + Thrusters (Orbital Bases, Frigate 6x, Corvette 3x, Freighter 2x, Fighter 1x)
      if (ship.isOrbitalBase) {
        this._drawOrbitalBaseHull(ctx, ship);
      } else if (ship.def.shipClass === 'Frigate') {
        this._drawFrigateHull(ctx, ship);
      } else if (ship.def.shipClass === 'Corvette') {
        this._drawCorvetteHull(ctx, ship);
      } else if (ship.isFreighter) {
        this._drawFreighterHull(ctx, ship);
      } else {
        const ovaSpr = HB.Sprites && HB.Sprites.getShipSprite(ship, ship.bankVisual || 0);
        if (ovaSpr) {
          const bank = ship.bankVisual || 0;
          // Gentle cos(14°) whisper so hand-inked ±20° roll frames shine without double-squashing
          const rollRad = bank * (14 * HB.Math.DEG_TO_RAD);
          ctx.save();
          ctx.scale(1, Math.cos(rollRad));

          // Twin 1980s OVA additive afterburner plumes behind rear engine bells
          const exhaustCol = ship.boosting
            ? '#ffd166'
            : ship.team === 'enemy'
              ? '#f97316'
              : '#38bdf8';
          const thrustScale = ship.boosting ? 1.45 : ship.thrustingForward ? 0.95 : 0.38;
          this._drawOVAThrusterPlume(ctx, -23 * scale, -7.2 * scale, 22 * thrustScale * scale, 4.4 * scale, exhaustCol);
          this._drawOVAThrusterPlume(ctx, -23 * scale, 7.2 * scale, 22 * thrustScale * scale, 4.4 * scale, exhaustCol);

          if (ship.thrustingReverse) {
            ctx.fillStyle = 'rgba(224, 242, 254, 0.72)';
            ctx.fillRect(14 * scale, -13 * scale, 5 * scale, 2.2 * scale);
            ctx.fillRect(14 * scale, 10.8 * scale, 5 * scale, 2.2 * scale);
          }

          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          const half = ovaSpr.size * 0.5;
          ctx.drawImage(ovaSpr.img, -half, -half, ovaSpr.size, ovaSpr.size);

          if (ship.hitFlashTimer > 0) {
            this._drawAnamorphicFlare(ctx, 0, 0, 26 * scale, '#fff7ed', Math.min(0.85, ship.hitFlashTimer * 6));
          }
          ctx.restore();
        } else {
          // Fallback procedural Fighter hull if sprite hasn't finished decoding
          if (ship.thrustingForward || ship.boosting) {
            const flameLen = (ship.boosting ? 26 : 14) * scale + Math.random() * 6;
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

      // 5. Active Shield Arc(s) (Q-Shield on Warships or Dual Opposing Spinning Base Shields)
      if (ship.def.hasShield !== false && ship.shieldActive) {
        const sr = ship.def.shieldRadius;
        const shieldColor = ship.colors.shield;
        const arcOffsets = ship.dualShieldArcs ? [0, Math.PI] : [0];
        const isLargeHull =
          ship.def.shipClass === 'Frigate' || ship.def.shipClass === 'Bastion';
        const isMidHull =
          ship.def.shipClass === 'Corvette' || ship.def.shipClass === 'Outpost';

        ctx.save();
        ctx.lineCap = 'round';
        for (let ai = 0; ai < arcOffsets.length; ai++) {
          const baseA = arcOffsets[ai];
          ctx.strokeStyle = shieldColor;
          ctx.globalAlpha = 0.25;
          ctx.lineWidth = isLargeHull ? 16 : isMidHull ? 12 : 9;
          ctx.beginPath();
          ctx.arc(0, 0, sr, baseA - frontHalf, baseA + frontHalf);
          ctx.stroke();

          ctx.globalAlpha = 0.92;
          ctx.lineWidth = isLargeHull ? 4.8 : isMidHull ? 3.8 : 3;
          ctx.beginPath();
          ctx.arc(0, 0, sr, baseA - frontHalf, baseA + frontHalf);
          ctx.stroke();

          ctx.globalAlpha = 0.45;
          ctx.lineWidth = 1.4;
          ctx.strokeStyle = '#e8fbff';
          ctx.beginPath();
          ctx.arc(0, 0, sr - 4.5, baseA - frontHalf * 0.92, baseA + frontHalf * 0.92);
          ctx.stroke();
        }

        for (let i = 0; i < ship.shieldImpactRipples.length; i++) {
          const rip = ship.shieldImpactRipples[i];
          const progress = 1 - rip.life / rip.maxLife;
          const span = (rip.resisted ? 0.16 : 0.24) + progress * (rip.resisted ? 0.24 : 0.38);
          // Clamp ripple cleanly to whichever shield arc (front 0 or opposing PI) was struck
          const hitOpp =
            ship.dualShieldArcs &&
            Math.abs(HB.Math.angleDelta(Math.PI, rip.localAngle)) <
              Math.abs(HB.Math.angleDelta(0, rip.localAngle));
          const centerA = hitOpp ? Math.PI : 0;
          const relLocal = HB.Math.angleDelta(centerA, rip.localAngle);
          const aStart = centerA + HB.Math.clamp(relLocal - span, -frontHalf, frontHalf);
          const aEnd = centerA + HB.Math.clamp(relLocal + span, -frontHalf, frontHalf);
          ctx.globalAlpha = (1 - progress) * (rip.resisted ? 0.72 : 0.96);
          ctx.strokeStyle = rip.resisted ? '#d4bc94' : '#ffffff';
          ctx.lineWidth = (rip.resisted ? 3.2 : 4.8) * (1 - progress * 0.5);
          ctx.beginPath();
          ctx.arc(0, 0, sr + progress * (rip.resisted ? 1.8 : 3.5), aStart, aEnd);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 5b. Active Per-Slot Weapon Charge Telegraphs (e.g., Twin Bow Railguns aiming lasers — occluded by Asteroids!)
      for (let wIdx = 0; wIdx < ship.weapons.length; wIdx++) {
        const sl = ship.weapons[wIdx];
        if (!sl.charge) continue;
        const pct = HB.Math.clamp(sl.charge.elapsed / Math.max(sl.charge.duration, 0.001), 0, 1);
        const mx = sl.mount ? sl.mount.x : 26 * scale;
        const my = sl.mount ? sl.mount.y : 0;
        const ang = sl.localAimAngle || 0;
        const isLance = sl.def.fireMode === 'flash_lance';
        let beamLen = isLance ? sl.def.range || 1400 : (sl.def.range || 1400) * 0.72;
        if (
          (asteroids && asteroids.length > 0) ||
          (planets && planets.length > 0)
        ) {
          const originW = HB.Math.localToWorld(b.x, b.y, b.angle, mx, my);
          const worldAng = b.angle + ang;
          const rdx = Math.cos(worldAng);
          const rdy = Math.sin(worldAng);
          if (asteroids && asteroids.length > 0 && HB.AsteroidUtils && HB.AsteroidUtils.raycastAsteroids) {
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
        ctx.translate(mx, my);
        ctx.rotate(ang);

        if (isLance) {
          // Twin converging cyan prism sightlines narrowing onto exact firing axis
          const lanceRgb = ship.team === 'player' ? '98, 232, 255' : '150, 224, 255';
          const spreadAngle = (1 - pct) * 0.085;
          const nearOff = (1 - pct) * 14;
          ctx.strokeStyle = `rgba(${lanceRgb}, ${(0.22 + pct * 0.68).toFixed(3)})`;
          ctx.lineWidth = (1.5 + pct * 1.4) / Math.max(camera.zoom, 0.45);
          ctx.beginPath();
          ctx.moveTo(8, -nearOff);
          ctx.lineTo(8 + Math.cos(-spreadAngle) * beamLen, -nearOff * 0.2 + Math.sin(-spreadAngle) * beamLen);
          ctx.moveTo(8, nearOff);
          ctx.lineTo(8 + Math.cos(spreadAngle) * beamLen, nearOff * 0.2 + Math.sin(spreadAngle) * beamLen);
          ctx.stroke();

          // Faint central convergence lock beam as prism nears 100%
          if (pct > 0.35) {
            ctx.strokeStyle = `rgba(255, 255, 255, ${((pct - 0.35) * 0.85).toFixed(3)})`;
            ctx.lineWidth = (1.2 + pct * 1.5) / Math.max(camera.zoom, 0.45);
            ctx.beginPath();
            ctx.moveTo(8, 0);
            ctx.lineTo(8 + beamLen, 0);
            ctx.stroke();
          }

          // Contracting prism diamond + bright focal star
          const prismR = 18 - pct * 11;
          ctx.save();
          ctx.translate(8, 0);
          ctx.rotate(pct * Math.PI * 1.25);
          ctx.strokeStyle = `rgba(${lanceRgb}, ${(0.45 + pct * 0.55).toFixed(3)})`;
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.moveTo(prismR, 0);
          ctx.lineTo(0, prismR);
          ctx.lineTo(-prismR, 0);
          ctx.lineTo(0, -prismR);
          ctx.closePath();
          ctx.stroke();
          ctx.restore();

          ctx.fillStyle = '#ffffff';
          ctx.globalAlpha = 0.5 + pct * 0.5;
          ctx.beginPath();
          ctx.arc(8, 0, 2.8 + pct * 5.2, 0, HB.Math.TWO_PI);
          ctx.fill();
        } else {
          const beamColor = ship.team === 'player' ? '184, 236, 255' : '255, 132, 118';

          ctx.strokeStyle = `rgba(${beamColor}, ${(0.18 + pct * 0.58).toFixed(3)})`;
          ctx.lineWidth = (2.6 - pct * 1.4) / Math.max(camera.zoom, 0.45);
          ctx.setLineDash([10, 7]);
          ctx.beginPath();
          ctx.moveTo(8, 0);
          ctx.lineTo(8 + beamLen, 0);
          ctx.stroke();
          ctx.setLineDash([]);

          const ringR = 16 - pct * 11;
          ctx.strokeStyle = `rgba(${beamColor}, ${(0.35 + pct * 0.65).toFixed(3)})`;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(8, 0, Math.max(2, ringR), 0, HB.Math.TWO_PI);
          ctx.stroke();

          ctx.fillStyle = '#ffffff';
          ctx.globalAlpha = 0.45 + pct * 0.55;
          ctx.beginPath();
          ctx.arc(8, 0, 2.4 + pct * 4.4, 0, HB.Math.TWO_PI);
          ctx.fill();
        }
        ctx.restore();
      }

      ctx.restore();

      // 6. Compact world-space Hull & Energy bar above all non-player ships
      if (!ship.isPlayer) {
        this._drawWorldMiniBars(ctx, ship, camera);
      }
    }

    /** Classic 1980s Macross OVA additive thruster plume with crisp white Mach needle */
    _drawOVAThrusterPlume(ctx, x, y, len, halfW, color) {
      if (len <= 1) return;
      const flick = 0.88 + Math.random() * 0.24;
      const l = len * flick;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(x - l * 0.15, y, 0.5, x - l * 0.35, y, l * 0.95);
      g.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
      g.addColorStop(0.35, color);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(x - l * 0.35, y, l * 0.92, halfW * 1.45, 0, 0, HB.Math.TWO_PI);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(x, y - halfW * 0.55);
      ctx.lineTo(x - l * 0.92, y);
      ctx.lineTo(x, y + halfW * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    /** Subtle 1984 Macross OVA film horizontal anamorphic lens flare */
    _drawAnamorphicFlare(ctx, x, y, radius, color, alpha) {
      const a = HB.Math.clamp(alpha === undefined ? 0.85 : alpha, 0, 1);
      if (a <= 0.02 || radius <= 1) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = a;
      const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.32, color);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, HB.Math.TWO_PI);
      ctx.fill();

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

    /** Crisp 3x Corvette warship hull (80s OVA HD Sprite + live rotating turrets, with vector fallback) */
    _drawCorvetteHull(ctx, ship) {
      const isFlashing = ship.hitFlashTimer > 0;
      const ovaSpr = HB.Sprites && HB.Sprites.getShipSprite(ship, 0);

      if (ovaSpr) {
        const leanRad = (ship.bankVisual || 0) * (8 * HB.Math.DEG_TO_RAD);
        ctx.save();
        ctx.scale(1, Math.cos(leanRad));

        const exhaustCol = ship.boosting
          ? '#ffd166'
          : ship.team === 'enemy'
            ? '#f97316'
            : '#38bdf8';
        const tScale = ship.boosting ? 1.48 : ship.thrustingForward ? 0.96 : 0.34;
        const nozzles =
          ship.team === 'enemy'
            ? [
                { x: -64, y: -17, w: 6.2 },
                { x: -64, y: 17, w: 6.2 }
              ]
            : [
                { x: -64, y: -22, w: 4.8 },
                { x: -64, y: -8, w: 5.5 },
                { x: -64, y: 8, w: 5.5 },
                { x: -64, y: 22, w: 4.8 }
              ];
        for (let i = 0; i < nozzles.length; i++) {
          this._drawOVAThrusterPlume(ctx, nozzles[i].x, nozzles[i].y, 34 * tScale, nozzles[i].w, exhaustCol);
        }
        if (ship.thrustingReverse) {
          ctx.fillStyle = 'rgba(224, 242, 254, 0.72)';
          ctx.fillRect(46, -26, 9, 3.5);
          ctx.fillRect(46, 22.5, 9, 3.5);
        }

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        const half = ovaSpr.size * 0.5;
        ctx.drawImage(ovaSpr.img, -half, -half, ovaSpr.size, ovaSpr.size);
        if (isFlashing) {
          this._drawAnamorphicFlare(ctx, 0, 0, 44, '#fff7ed', Math.min(0.8, ship.hitFlashTimer * 5.5));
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
            const fLen = (ship.boosting ? 42 : 24) * n.lenScale + Math.random() * 9;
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

      // Live 6 Weapon Mounts (Bow Fixed Medium Cannons + 4 Rotating Small Turrets)
      for (let i = 0; i < ship.weapons.length; i++) {
        const sl = ship.weapons[i];
        const m = sl.mount;
        if (!m) continue;
        const grpColor =
          sl.controlGroup === 'auto'
            ? '#f4b942'
            : sl.controlGroup === 'secondary'
              ? '#52e5b7'
              : '#4cc9f0';

        ctx.save();
        ctx.translate(m.x, m.y);
        ctx.rotate(sl.localAimAngle || 0);

        if (m.kind === 'hardpoint') {
          // Fixed Medium Bow Weapon Housing + Twin Heavy Barrels
          ctx.fillStyle = isFlashing ? '#ffffff' : '#2a3a52';
          ctx.strokeStyle = isFlashing ? '#ffffff' : grpColor;
          ctx.lineWidth = 1.4;
          ctx.fillRect(-7, -5.5, 14, 11);
          ctx.strokeRect(-7, -5.5, 14, 11);

          // Heavy Medium barrel(s)
          const heat = sl.spoolLevel || 0;
          ctx.fillStyle = isFlashing ? '#ffffff' : heat > 0.25 ? '#ffc478' : '#a8bdd4';
          ctx.fillRect(5, -3.4, 11, 2.4);
          ctx.fillRect(5, 1.0, 11, 2.4);
          if (heat > 0.12 && !isFlashing) {
            ctx.fillStyle = `rgba(255, 146, 48, ${(heat * 0.72).toFixed(3)})`;
            ctx.fillRect(6, -3.8, 10, 7.6);
          }
          // Weapon energy/ordnance core accent
          ctx.fillStyle = sl.def.color;
          ctx.fillRect(1, -1.6, 5, 3.2);
        } else {
          // Rotating Small Turret Barbette + Live Tracking Barrel
          ctx.fillStyle = isFlashing ? '#ffffff' : '#24344c';
          ctx.strokeStyle = isFlashing ? '#ffffff' : grpColor;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(0, 0, 6.2, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.stroke();

          // Turret barrel(s) aimed at live localAimAngle
          ctx.fillStyle = isFlashing ? '#ffffff' : '#c5d7eb';
          ctx.fillRect(2, -1.8, 10.5, 3.6);
          ctx.fillStyle = sl.def.color;
          ctx.beginPath();
          ctx.arc(0, 0, 2.3, 0, HB.Math.TWO_PI);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    /** Epic 6x Frigate capital hull (80s OVA HD Sprite + 9 live rotating turrets, with vector fallback) */
    _drawFrigateHull(ctx, ship) {
      const isFlashing = ship.hitFlashTimer > 0;
      const ovaSpr = HB.Sprites && HB.Sprites.getShipSprite(ship, 0);
      if (ovaSpr) {
        const exhaustCol = ship.boosting
          ? '#ffd166'
          : ship.team === 'enemy'
            ? '#f97316'
            : '#38bdf8';
        const tScale = ship.boosting ? 1.55 : ship.thrustingForward ? 1.0 : 0.36;
        const nozzles =
          ship.team === 'enemy'
            ? [
                { x: -126, y: -38, w: 10.5 },
                { x: -126, y: 38, w: 10.5 }
              ]
            : [
                { x: -124, y: -42, w: 8.2 },
                { x: -128, y: -16, w: 9.5 },
                { x: -128, y: 16, w: 9.5 },
                { x: -124, y: 42, w: 8.2 }
              ];
        for (let i = 0; i < nozzles.length; i++) {
          this._drawOVAThrusterPlume(ctx, nozzles[i].x, nozzles[i].y, 56 * tScale, nozzles[i].w, exhaustCol);
        }
        if (ship.thrustingReverse) {
          ctx.fillStyle = 'rgba(224, 242, 254, 0.72)';
          ctx.fillRect(92, -40, 14, 5.5);
          ctx.fillRect(92, 34.5, 14, 5.5);
        }

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        const half = ovaSpr.size * 0.5;
        ctx.drawImage(ovaSpr.img, -half, -half, ovaSpr.size, ovaSpr.size);
        if (isFlashing) {
          this._drawAnamorphicFlare(ctx, 0, 0, 74, '#fff7ed', Math.min(0.75, ship.hitFlashTimer * 5.0));
        }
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
          const fLen = (ship.boosting ? 68 : 38) * n.lenScale + Math.random() * 14;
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

      // 8. Live 9 Rotating Weapon Turrets (4 Heavy Twin-Barrel Medium Turrets + 5 Small PD Turrets)
      for (let i = 0; i < ship.weapons.length; i++) {
        const sl = ship.weapons[i];
        const m = sl.mount;
        if (!m) continue;
        const grpColor =
          sl.controlGroup === 'auto'
            ? '#f4b942'
            : sl.controlGroup === 'secondary'
              ? '#52e5b7'
              : '#4cc9f0';

        ctx.save();
        ctx.translate(m.x, m.y);
        ctx.rotate(sl.localAimAngle || 0);

        if (m.size === 'medium') {
          // Heavy Rotating Twin-Barrel Medium Turret Barbette
          const heat = sl.spoolLevel || 0;
          ctx.fillStyle = isFlashing ? '#ffffff' : '#1b283c';
          ctx.strokeStyle = isFlashing ? '#ffffff' : 'rgba(155, 185, 218, 0.45)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(0, 0, 14.5, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.stroke();

          // Armored turret housing octagon
          ctx.fillStyle = isFlashing ? '#ffffff' : '#293b55';
          ctx.strokeStyle = isFlashing ? '#ffffff' : grpColor;
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.moveTo(11, -7);
          ctx.lineTo(13, 0);
          ctx.lineTo(11, 7);
          ctx.lineTo(-9, 10.5);
          ctx.lineTo(-12.5, 5.5);
          ctx.lineTo(-12.5, -5.5);
          ctx.lineTo(-9, -10.5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Twin Heavy Medium Barrels
          ctx.fillStyle = isFlashing ? '#ffffff' : heat > 0.25 ? '#ffc478' : '#c0d4ea';
          ctx.fillRect(8, -6.2, 20, 3.6);
          ctx.fillRect(8, 2.6, 20, 3.6);
          // Barrel recoil sleeves
          ctx.fillStyle = isFlashing ? '#ffffff' : '#7c94b2';
          ctx.fillRect(8, -6.8, 7, 4.8);
          ctx.fillRect(8, 2.0, 7, 4.8);

          if (heat > 0.12 && !isFlashing) {
            ctx.fillStyle = `rgba(255, 146, 48, ${(heat * 0.72).toFixed(3)})`;
            ctx.fillRect(10, -6.8, 17, 13.6);
          }

          // Weapon energy/ordnance core crystal
          ctx.fillStyle = sl.def.color;
          ctx.fillRect(-3, -3.2, 8.5, 6.4);
        } else {
          // Compact Rotating Small PD Turret
          ctx.fillStyle = isFlashing ? '#ffffff' : '#24344c';
          ctx.strokeStyle = isFlashing ? '#ffffff' : grpColor;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(0, 0, 6.8, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = isFlashing ? '#ffffff' : '#c5d7eb';
          ctx.fillRect(2, -1.9, 11.5, 3.8);
          ctx.fillStyle = sl.def.color;
          ctx.beginPath();
          ctx.arc(0, 0, 2.5, 0, HB.Math.TWO_PI);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    /** Compact 2x industrial Convoy Freighter (80s OVA HD Sprite + amber thrusters & nav beacons) */
    _drawFreighterHull(ctx, ship) {
      const isFlashing = ship.hitFlashTimer > 0;
      const nowSec = performance.now() * 0.001;
      const blink = Math.sin(nowSec * 5.2 + (ship.body.x * 0.01)) > 0;
      const ovaSpr = HB.Sprites && HB.Sprites.getShipSprite(ship, 0);

      if (ovaSpr) {
        const tScale = ship.thrustingForward ? 0.95 : 0.35;
        this._drawOVAThrusterPlume(ctx, -44, -14, 22 * tScale, 4.6, '#f4b942');
        this._drawOVAThrusterPlume(ctx, -44, 14, 22 * tScale, 4.6, '#f4b942');
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        const half = ovaSpr.size * 0.5;
        ctx.drawImage(ovaSpr.img, -half, -half, ovaSpr.size, ovaSpr.size);
        if (isFlashing) {
          this._drawAnamorphicFlare(ctx, 0, 0, 32, '#fff7ed', Math.min(0.8, ship.hitFlashTimer * 5.5));
        } else {
          ctx.fillStyle = blink ? '#ffd166' : 'rgba(255, 209, 102, 0.28)';
          ctx.beginPath();
          ctx.arc(22, -24, 2.3, 0, HB.Math.TWO_PI);
          ctx.arc(22, 24, 2.3, 0, HB.Math.TWO_PI);
          ctx.fill();
        }
        return;
      }

      // Twin industrial utility thrusters
      if (ship.thrustingForward) {
        const fLen = 14 + Math.random() * 5;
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
    }

    /**
     * Render Neutral Multi-Size Orbiting Defense Bases:
     * - satellite (1x Fighter size): Compact octagonal sentry + radiator vanes + central turret
     * - outpost   (3x Corvette size): Armored cross-truss relay + shield emitter booms + core medium turret + flank PD
     * - bastion   (6x Frigate size): Massive hex-ring GSO fortress + dual heavy emitter pylons + dorsal Flak/Repulsor pods + flank PD
     */
    _drawOrbitalBaseHull(ctx, ship) {
      const isFlashing = ship.hitFlashTimer > 0;
      const tier = ship.def.baseTier || 'satellite';
      const isSiege = Boolean(ship.isSiegeBastion);
      const isPlayerSiege = isSiege && ship.team === 'player';
      const failed = Boolean(ship.orbitalRail && ship.orbitalRail.failed);
      const tNow = performance.now();
      const pulse = 0.65 + 0.35 * Math.sin(tNow * 0.006);
      const blink = Math.floor(tNow / 520) % 2 === 0;

      const baseFill = isFlashing
        ? '#ffffff'
        : isSiege
          ? isPlayerSiege
            ? '#1c2d42'
            : '#382026'
          : '#25263a';
      const darkFill = isFlashing
        ? '#ffffff'
        : isSiege
          ? isPlayerSiege
            ? '#111d2e'
            : '#241318'
          : '#161727';
      const trimStroke = isFlashing
        ? '#ffffff'
        : failed
          ? '#ff6b4a'
          : isSiege
            ? ship.colors.trim
            : '#ffb347';
      const hullStroke = isFlashing
        ? '#ffffff'
        : isSiege
          ? ship.colors.hull
          : '#a8a6c8';
      const emitterColor = isFlashing
        ? '#ffffff'
        : failed
          ? '#ff6b4a'
          : isSiege
            ? ship.colors.shield
            : '#c084fc';

      ctx.save();
      if (isSiege) {
        ctx.scale(1.12, 1.12);
      }

      if (tier === 'bastion') {
        // --- FRIGATE-SIZED (6x) GSO DEFENSE BASTION / FORTRESS SIEGE BASTION ---
        // Outer industrial octagonal superstructure ring
        ctx.fillStyle = darkFill;
        ctx.strokeStyle = hullStroke;
        ctx.lineWidth = isSiege ? 2.8 : 2.4;
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * HB.Math.TWO_PI + Math.PI / 8;
          const rr = k % 2 === 0 ? 86 : 78;
          const px = Math.cos(a) * rr;
          const py = Math.sin(a) * rr;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Heavy armored East/West Shield Projector Booms (aligned to 0 and PI spinning shield arcs!)
        ctx.fillStyle = baseFill;
        ctx.strokeStyle = trimStroke;
        ctx.lineWidth = 2.0;
        ctx.fillRect(-94, -22, 188, 44);
        ctx.strokeRect(-94, -22, 188, 44);

        // Glowing dual shield emitter dishes at +X and -X tips
        ctx.fillStyle = emitterColor;
        ctx.globalAlpha = ship.shieldActive ? 0.92 : 0.32;
        ctx.fillRect(88, -16, 7, 32);
        ctx.fillRect(-95, -16, 7, 32);
        ctx.globalAlpha = 1;

        // Open North/South weapon bay platforms (visually readable exposed flanks between spinning shields!)
        ctx.fillStyle = baseFill;
        ctx.strokeStyle = hullStroke;
        ctx.lineWidth = 1.8;
        ctx.fillRect(-26, -74, 52, 148);
        ctx.strokeRect(-26, -74, 52, 148);

        // Central Reactor Core Drum
        ctx.fillStyle = darkFill;
        ctx.strokeStyle = trimStroke;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, 28, 0, HB.Math.TWO_PI);
        ctx.fill();
        ctx.stroke();

        if (!isFlashing) {
          ctx.fillStyle = failed
            ? `rgba(255, 107, 74, ${pulse.toFixed(2)})`
            : isSiege
              ? isPlayerSiege
                ? `rgba(76, 201, 240, ${pulse.toFixed(2)})`
                : `rgba(255, 112, 67, ${pulse.toFixed(2)})`
              : `rgba(192, 132, 252, ${pulse.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(0, 0, 12, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.fillStyle = '#fff5e0';
          ctx.beginPath();
          ctx.arc(0, 0, 5, 0, HB.Math.TWO_PI);
          ctx.fill();
        }
      } else if (tier === 'outpost') {
        // --- CORVETTE-SIZED (3x) MID-ORBIT AEGIS OUTPOST (r = 50) ---
        // Recessed hexagonal deck
        ctx.fillStyle = darkFill;
        ctx.strokeStyle = hullStroke;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * HB.Math.TWO_PI;
          const px = Math.cos(a) * 44;
          const py = Math.sin(a) * 44;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Twin Shield Emitter Booms aligned to 0 and PI
        ctx.fillStyle = baseFill;
        ctx.strokeStyle = trimStroke;
        ctx.lineWidth = 1.7;
        ctx.fillRect(-50, -13, 100, 26);
        ctx.strokeRect(-50, -13, 100, 26);

        ctx.fillStyle = emitterColor;
        ctx.globalAlpha = ship.shieldActive ? 0.9 : 0.3;
        ctx.fillRect(46, -10, 5, 20);
        ctx.fillRect(-51, -10, 5, 20);
        ctx.globalAlpha = 1;

        // Exposed transverse truss bar
        ctx.fillStyle = baseFill;
        ctx.strokeStyle = hullStroke;
        ctx.lineWidth = 1.4;
        ctx.fillRect(-13, -38, 26, 76);
        ctx.strokeRect(-13, -38, 26, 76);

        // Central turret ring
        ctx.fillStyle = darkFill;
        ctx.strokeStyle = trimStroke;
        ctx.beginPath();
        ctx.arc(0, 0, 16, 0, HB.Math.TWO_PI);
        ctx.fill();
        ctx.stroke();
      } else {
        // --- FIGHTER-SIZED (1x) LOW-ORBIT SENTINEL SATELLITE (r = 22) ---
        // Transverse solar/radiator vanes (exposed flanks)
        ctx.fillStyle = isFlashing ? '#ffffff' : '#1d2d44';
        ctx.strokeStyle = isFlashing ? '#ffffff' : '#6488b0';
        ctx.lineWidth = 1.2;
        ctx.fillRect(-5, -22, 10, 44);
        ctx.strokeRect(-5, -22, 10, 44);

        // Octagonal armored sentry chassis + twin shield emitter fins along 0 / PI
        ctx.fillStyle = baseFill;
        ctx.strokeStyle = trimStroke;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(21, -5);
        ctx.lineTo(21, 5);
        ctx.lineTo(9, 13);
        ctx.lineTo(-9, 13);
        ctx.lineTo(-21, 5);
        ctx.lineTo(-21, -5);
        ctx.lineTo(-9, -13);
        ctx.lineTo(9, -13);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = emitterColor;
        ctx.globalAlpha = ship.shieldActive ? 0.9 : 0.3;
        ctx.fillRect(19, -5, 3, 10);
        ctx.fillRect(-22, -5, 3, 10);
        ctx.globalAlpha = 1;
      }

      // Blinking orbital navigation strobes
      if (!isFlashing && tier !== 'satellite') {
        const bOff = tier === 'bastion' ? 70 : 34;
        ctx.fillStyle = blink ? trimStroke : 'rgba(255, 255, 255, 0.18)';
        ctx.beginPath();
        ctx.arc(0, -bOff, 2.6, 0, HB.Math.TWO_PI);
        ctx.arc(0, bOff, 2.6, 0, HB.Math.TWO_PI);
        ctx.fill();
      }

      ctx.restore();

      // Rotating Base Turrets (drawn on top of station pods at exact mount coordinates!)
      for (let i = 0; i < ship.weapons.length; i++) {
        const sl = ship.weapons[i];
        const m = sl.mount;
        if (!m) continue;
        const isMed = m.size === 'medium';

        ctx.save();
        ctx.translate(m.x, m.y);
        ctx.rotate(sl.localAimAngle || 0);

        if (isMed) {
          ctx.fillStyle = isFlashing ? '#ffffff' : baseFill;
          ctx.strokeStyle = isFlashing ? '#ffffff' : trimStroke;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(10, -6.5);
          ctx.lineTo(12, 0);
          ctx.lineTo(10, 6.5);
          ctx.lineTo(-8, 9.5);
          ctx.lineTo(-11, 4.5);
          ctx.lineTo(-11, -4.5);
          ctx.lineTo(-8, -9.5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = isFlashing ? '#ffffff' : '#d2d4e8';
          ctx.fillRect(7, -5.5, 17, 3.2);
          ctx.fillRect(7, 2.3, 17, 3.2);
          ctx.fillStyle = sl.def.color;
          ctx.fillRect(-3, -2.8, 7.5, 5.6);
        } else {
          ctx.fillStyle = isFlashing ? '#ffffff' : baseFill;
          ctx.strokeStyle = isFlashing ? '#ffffff' : trimStroke;
          ctx.lineWidth = 1.45;
          ctx.beginPath();
          ctx.arc(0, 0, 6.2, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = isFlashing ? '#ffffff' : '#d4d8ec';
          ctx.fillRect(2, -1.7, 10.5, 3.4);
          ctx.fillStyle = sl.def.color;
          ctx.beginPath();
          ctx.arc(0, 0, 2.3, 0, HB.Math.TWO_PI);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    _drawWorldMiniBars(ctx, ship, camera) {
      const invZoom = 1 / Math.max(camera.zoom, 0.28);
      const isFrigate = ship.def.shipClass === 'Frigate' || ship.def.shipClass === 'Bastion';
      const isCorvette = ship.def.shipClass === 'Corvette' || ship.def.shipClass === 'Outpost';
      const isFreighter = Boolean(ship.isFreighter);
      const isSiege = Boolean(ship.isSiegeBastion);
      const isBase = Boolean(ship.isOrbitalBase);
      const barW = (isSiege ? 132 : isFrigate ? 104 : isCorvette ? 72 : isFreighter ? 58 : 46) * invZoom;
      const barH = (isSiege ? 7 : isFrigate ? 6 : isCorvette || isFreighter ? 5 : 4) * invZoom;
      const yOffset = -((ship.def.shieldRadius || ship.body.radius + 12) + 18 * invZoom);
      const x = ship.body.x - barW * 0.5;
      const y = ship.body.y + yOffset;

      ctx.save();
      // Pulsing tactical objective perimeter ring + header callout on Fortress Siege Bastion
      if (isSiege) {
        const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.005);
        const isAllyBastion = ship.team === 'player';
        const ringR = (ship.def.shieldRadius || 146) + 22;
        ctx.strokeStyle = isAllyBastion
          ? `rgba(76, 201, 240, ${(0.28 + pulse * 0.25).toFixed(3)})`
          : `rgba(255, 112, 67, ${(0.34 + pulse * 0.3).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.8, 2.2 * invZoom);
        ctx.setLineDash([14 * invZoom, 10 * invZoom]);
        ctx.beginPath();
        ctx.arc(ship.body.x, ship.body.y, ringR, 0, HB.Math.TWO_PI);
        ctx.stroke();
        ctx.setLineDash([]);

        const tagText = isAllyBastion ? `DEFEND · ${ship.name}` : `OBJECTIVE · ${ship.name}`;
        ctx.font = `800 ${Math.round(10.5 * Math.min(invZoom, 1.8))}px ui-monospace, Menlo, Consolas, monospace`;
        ctx.textAlign = 'center';
        ctx.fillStyle = isAllyBastion ? '#8ce8ff' : '#ffab91';
        ctx.fillText(tagText, ship.body.x, y - 7 * Math.min(invZoom, 1.8));
      }

      ctx.fillStyle = 'rgba(7, 11, 18, 0.78)';
      ctx.fillRect(x - 1 * invZoom, y - 1 * invZoom, barW + 2 * invZoom, barH + (isFreighter ? 2 : 5) * invZoom);

      const hullPct = HB.Math.clamp(ship.hull / ship.maxHull, 0, 1);
      ctx.fillStyle = isFreighter
        ? '#f4b942'
        : isBase && !isSiege
          ? '#ffb347'
          : ship.team === 'player'
            ? '#52e5b7'
            : '#ef5350';
      ctx.fillRect(x, y, barW * hullPct, barH);

      if (!isFreighter) {
        const energyPct = HB.Math.clamp(ship.energy / ship.maxEnergy, 0, 1);
        ctx.fillStyle = isSiege
          ? ship.team === 'player'
            ? '#4cc9f0'
            : '#ff9442'
          : isBase
            ? '#c084fc'
            : '#f4b942';
        ctx.fillRect(x, y + barH + 1 * invZoom, barW * energyPct, 2 * invZoom);
      }
      ctx.restore();
    }

    _drawProjectiles(ctx, projectiles) {
      for (let i = 0; i < projectiles.length; i++) {
        const p = projectiles[i];
        if (!p.alive) continue;
        const w = p.weapon;

        // 1. Contrails & tracer ribbons
        if (p.trail.length > 1) {
          ctx.save();
          if (w.trailStyle === 'swarm') {
            // Crisp slender Robotech swirling tapered silver-white anime contrail ribbon
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            const total = p.trail.length;
            for (let t = 1; t < total; t++) {
              const frac = t / total;
              ctx.strokeStyle = `rgba(220, 236, 250, ${(frac * 0.34).toFixed(3)})`;
              ctx.lineWidth = 0.6 + frac * 1.45;
              ctx.beginPath();
              ctx.moveTo(p.trail[t - 1].x, p.trail[t - 1].y);
              ctx.lineTo(p.trail[t].x, p.trail[t].y);
              ctx.stroke();
            }
            ctx.strokeStyle = w.glowColor;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(p.trail[total - 1].x, p.trail[total - 1].y);
            ctx.lineTo(p.x, p.y);
            ctx.stroke();
          } else if (w.trailStyle === 'rocket') {
            // Slender tapered booster contrail once Stage-2 ignites
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            const total = p.trail.length;
            for (let t = 1; t < total; t++) {
              const frac = t / total;
              ctx.strokeStyle = p.ignited
                ? `rgba(255, 148, 74, ${(frac * 0.36).toFixed(3)})`
                : `rgba(165, 182, 202, ${(frac * 0.16).toFixed(3)})`;
              ctx.lineWidth = p.ignited ? 0.9 + frac * 2.1 : 0.7 + frac * 1.0;
              ctx.beginPath();
              ctx.moveTo(p.trail[t - 1].x, p.trail[t - 1].y);
              ctx.lineTo(p.trail[t].x, p.trail[t].y);
              ctx.stroke();
            }
            if (p.ignited) {
              ctx.strokeStyle = 'rgba(255, 188, 112, 0.62)';
              ctx.lineWidth = 2.2;
              ctx.beginPath();
              ctx.moveTo(p.trail[total - 1].x, p.trail[total - 1].y);
              ctx.lineTo(p.x, p.y);
              ctx.stroke();
            }
          } else if (w.trailStyle === 'torpedo') {
            // Crisp slender orange-white booster contrail for Siege Torpedo
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            const total = p.trail.length;
            for (let t = 1; t < total; t++) {
              const frac = t / total;
              ctx.strokeStyle = p.ignited
                ? `rgba(255, 132, 72, ${(frac * 0.38).toFixed(3)})`
                : `rgba(175, 190, 206, ${(frac * 0.18).toFixed(3)})`;
              ctx.lineWidth = (p.ignited ? 1.5 : 1.0) + frac * (p.ignited ? 3.0 : 1.2);
              ctx.beginPath();
              ctx.moveTo(p.trail[t - 1].x, p.trail[t - 1].y);
              ctx.lineTo(p.trail[t].x, p.trail[t].y);
              ctx.stroke();
            }
          } else if (w.trailStyle === 'mlrs') {
            // Slender readable silver-orange contrail ribbon for MLRS rockets
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            const total = p.trail.length;
            for (let t = 1; t < total; t++) {
              const frac = t / total;
              ctx.strokeStyle = `rgba(235, 226, 214, ${(frac * 0.3).toFixed(3)})`;
              ctx.lineWidth = 0.7 + frac * 1.8;
              ctx.beginPath();
              ctx.moveTo(p.trail[t - 1].x, p.trail[t - 1].y);
              ctx.lineTo(p.trail[t].x, p.trail[t].y);
              ctx.stroke();
            }
            if (p.ignited) {
              ctx.strokeStyle = 'rgba(255, 146, 72, 0.58)';
              ctx.lineWidth = 1.9;
              ctx.beginPath();
              ctx.moveTo(p.trail[total - 1].x, p.trail[total - 1].y);
              ctx.lineTo(p.x, p.y);
              ctx.stroke();
            }
          } else if (w.trailStyle === 'orb' || w.trailStyle === 'mortar') {
            // Soft glowing cyan / teal plasma wake ribbon
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            const total = p.trail.length;
            const rgb = w.trailStyle === 'mortar' ? '34, 227, 208' : '43, 228, 255';
            for (let t = 1; t < total; t++) {
              const frac = t / total;
              ctx.strokeStyle = `rgba(${rgb}, ${(frac * 0.42).toFixed(3)})`;
              ctx.lineWidth = 3.0 + frac * (w.projectileRadius * 0.78);
              ctx.beginPath();
              ctx.moveTo(p.trail[t - 1].x, p.trail[t - 1].y);
              ctx.lineTo(p.trail[t].x, p.trail[t].y);
              ctx.stroke();
            }
          } else {
            ctx.strokeStyle = w.glowColor;
            ctx.lineWidth = w.trailStyle === 'rail' ? w.projectileRadius * 1.65 : w.projectileRadius * 1.15;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(p.trail[0].x, p.trail[0].y);
            for (let t = 1; t < p.trail.length; t++) {
              ctx.lineTo(p.trail[t].x, p.trail[t].y);
            }
            ctx.lineTo(p.x, p.y);
            ctx.stroke();

            if (w.trailStyle === 'rail') {
              ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
              ctx.lineWidth = 2.0;
              ctx.stroke();
            }
          }
          ctx.restore();
        }

        // 2. Projectile body silhouettes
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);

        if (w.trailStyle === 'rail') {
          // Hypervelocity kinetic railgun lance
          ctx.fillStyle = w.glowColor;
          ctx.beginPath();
          ctx.ellipse(0, 0, w.projectileLength * 0.65, w.projectileRadius * 1.65, 0, 0, HB.Math.TWO_PI);
          ctx.fill();

          ctx.fillStyle = w.color;
          ctx.beginPath();
          ctx.moveTo(w.projectileLength * 0.58, 0);
          ctx.lineTo(-w.projectileLength * 0.45, w.projectileRadius * 0.75);
          ctx.lineTo(-w.projectileLength * 0.32, 0);
          ctx.lineTo(-w.projectileLength * 0.45, -w.projectileRadius * 0.75);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = w.coreColor;
          ctx.fillRect(-w.projectileLength * 0.25, -1.4, w.projectileLength * 0.72, 2.8);
        } else if (w.trailStyle === 'swarm') {
          // Compact Robotech micro-missile dart
          ctx.fillStyle = w.glowColor;
          ctx.beginPath();
          ctx.arc(-2, 0, w.projectileRadius * 1.65, 0, HB.Math.TWO_PI);
          ctx.fill();

          ctx.fillStyle = '#e7eef7';
          ctx.beginPath();
          ctx.moveTo(w.projectileLength * 0.6, 0);
          ctx.lineTo(0, w.projectileRadius * 0.52);
          ctx.lineTo(-w.projectileLength * 0.48, w.projectileRadius * 0.9);
          ctx.lineTo(-w.projectileLength * 0.32, 0);
          ctx.lineTo(-w.projectileLength * 0.48, -w.projectileRadius * 0.9);
          ctx.lineTo(0, -w.projectileRadius * 0.52);
          ctx.closePath();
          ctx.fill();

          // Glowing thruster tip & seeker nose
          ctx.fillStyle = w.color;
          ctx.beginPath();
          ctx.arc(w.projectileLength * 0.3, 0, 2.0, 0, HB.Math.TWO_PI);
          ctx.fill();

          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(-w.projectileLength * 0.42, 0, 2.1, 0, HB.Math.TWO_PI);
          ctx.fill();

          // Crisp shootable target diamond on hostile Swarm Missiles
          if (p.team !== 'player') {
            const pulse = 0.5 + 0.5 * Math.sin(p.age * 16 + p.swirlPhase);
            ctx.strokeStyle = `rgba(255, 118, 76, ${(0.34 + pulse * 0.5).toFixed(3)})`;
            ctx.lineWidth = 1.25;
            const d = 10.5 + pulse * 2.5;
            ctx.beginPath();
            ctx.moveTo(d, 0);
            ctx.lineTo(0, d);
            ctx.lineTo(-d, 0);
            ctx.lineTo(0, -d);
            ctx.closePath();
            ctx.stroke();
          }
        } else if (w.trailStyle === 'rocket') {
          // Chunky military Two-Stage Salvo Rocket (dramatically distinct from Plasma!)
          const halfL = w.projectileLength * 0.52;
          const bodyW = 4.4;

          // Stage-2 blazing booster flame jet (or tiny amber pilot spark during Stage-1 drop)
          if (p.ignited) {
            const flameLen = 18 + Math.random() * 10;
            ctx.fillStyle = 'rgba(255, 108, 42, 0.72)';
            ctx.beginPath();
            ctx.moveTo(-halfL, -5.2);
            ctx.lineTo(-halfL - flameLen, 0);
            ctx.lineTo(-halfL, 5.2);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = '#fff5cc';
            ctx.beginPath();
            ctx.moveTo(-halfL, -2.5);
            ctx.lineTo(-halfL - flameLen * 0.58, 0);
            ctx.lineTo(-halfL, 2.5);
            ctx.closePath();
            ctx.fill();
          } else {
            ctx.fillStyle = 'rgba(255, 180, 90, 0.7)';
            ctx.beginPath();
            ctx.arc(-halfL - 2, 0, 2.6, 0, HB.Math.TWO_PI);
            ctx.fill();
          }

          // Swept stabilizer tail fins
          ctx.fillStyle = '#6d7f96';
          ctx.beginPath();
          ctx.moveTo(-halfL + 6, bodyW * 0.6);
          ctx.lineTo(-halfL - 1, bodyW * 1.95);
          ctx.lineTo(-halfL - 2, bodyW * 0.7);
          ctx.closePath();
          ctx.fill();

          ctx.beginPath();
          ctx.moveTo(-halfL + 6, -bodyW * 0.6);
          ctx.lineTo(-halfL - 1, -bodyW * 1.95);
          ctx.lineTo(-halfL - 2, -bodyW * 0.7);
          ctx.closePath();
          ctx.fill();

          // Armored metallic rocket fuselage
          ctx.fillStyle = '#dce6f2';
          ctx.beginPath();
          ctx.moveTo(halfL, 0);
          ctx.lineTo(halfL * 0.35, bodyW);
          ctx.lineTo(-halfL, bodyW * 0.85);
          ctx.lineTo(-halfL, -bodyW * 0.85);
          ctx.lineTo(halfL * 0.35, -bodyW);
          ctx.closePath();
          ctx.fill();

          // Bold high-visibility crimson-orange warhead cone & stripe
          ctx.fillStyle = w.color;
          ctx.beginPath();
          ctx.moveTo(halfL + 1, 0);
          ctx.lineTo(halfL * 0.32, bodyW * 0.98);
          ctx.lineTo(halfL * 0.32, -bodyW * 0.98);
          ctx.closePath();
          ctx.fill();
          ctx.fillRect(-2, -bodyW * 0.85, 3, bodyW * 1.7);
        } else if (w.trailStyle === 'shrapnel') {
          // Bright warm steel/amber staggered kinetic shrapnel needle
          const halfL = w.projectileLength * 0.58;
          ctx.fillStyle = w.glowColor;
          ctx.beginPath();
          ctx.ellipse(0, 0, halfL * 1.15, w.projectileRadius * 1.35, 0, 0, HB.Math.TWO_PI);
          ctx.fill();

          ctx.fillStyle = '#dce6f2';
          ctx.beginPath();
          ctx.moveTo(halfL, 0);
          ctx.lineTo(-halfL * 0.65, w.projectileRadius * 0.72);
          ctx.lineTo(-halfL, 0);
          ctx.lineTo(-halfL * 0.65, -w.projectileRadius * 0.72);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = w.color;
          ctx.beginPath();
          ctx.moveTo(halfL + 1, 0);
          ctx.lineTo(0, w.projectileRadius * 0.55);
          ctx.lineTo(-halfL * 0.4, 0);
          ctx.lineTo(0, -w.projectileRadius * 0.55);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = w.coreColor;
          ctx.fillRect(-1, -0.85, halfL * 0.9, 1.7);
        } else if (w.trailStyle === 'orb') {
          // Restrained 1980s OVA deep-teal Plasma Orb (rich silhouette, toned-down glow, calm orbiting arcs)
          const pulse = 1 + 0.06 * Math.sin(p.age * 11);
          const r = w.projectileRadius * pulse;

          // Subtle soft outer halation (toned down — never blinding white-out)
          const grad = ctx.createRadialGradient(0, 0, r * 0.25, 0, 0, r * 1.48);
          grad.addColorStop(0, 'rgba(56, 217, 255, 0.36)');
          grad.addColorStop(0.55, 'rgba(14, 165, 233, 0.18)');
          grad.addColorStop(1, 'rgba(14, 165, 233, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(0, 0, r * 1.48, 0, HB.Math.TWO_PI);
          ctx.fill();

          // Dark-inked deep-cyan plasma body
          ctx.fillStyle = '#0e6d8a';
          ctx.strokeStyle = '#081421';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.84, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#25b8d9';
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.64, 0, HB.Math.TWO_PI);
          ctx.fill();

          // Modest soft pale-cyan inner core
          ctx.fillStyle = '#d4f7ff';
          ctx.globalAlpha = 0.86;
          ctx.beginPath();
          ctx.arc(-r * 0.12, -r * 0.12, r * 0.32, 0, HB.Math.TWO_PI);
          ctx.fill();

          // Two calm slender electric arcs orbiting the shell
          ctx.strokeStyle = '#9beeff';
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

            // Subtle hostile shootable target reticle diamond
            if (isHostile) {
              const d = 17 + blink * 2.2;
              ctx.strokeStyle = `rgba(255, 118, 76, ${(0.36 + blink * 0.42).toFixed(3)})`;
              ctx.lineWidth = 1.25;
              ctx.beginPath();
              ctx.moveTo(d, 0);
              ctx.lineTo(0, d);
              ctx.lineTo(-d, 0);
              ctx.lineTo(0, -d);
              ctx.closePath();
              ctx.stroke();
            }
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

          // 8 protruding proximity spikes
          const rBody = w.projectileRadius || 11;
          ctx.strokeStyle = '#9db0c6';
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          for (let s = 0; s < 8; s++) {
            const a = (s / 8) * HB.Math.TWO_PI;
            ctx.moveTo(Math.cos(a) * (rBody * 0.72), Math.sin(a) * (rBody * 0.72));
            ctx.lineTo(Math.cos(a) * (rBody + 4.8), Math.sin(a) * (rBody + 4.8));
          }
          ctx.stroke();

          // Spiked octagonal armored casing
          ctx.fillStyle = '#243247';
          ctx.strokeStyle = isHostile ? '#e6a89c' : '#c9d9eb';
          ctx.lineWidth = 1.6;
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
          ctx.stroke();

          // Inner recessed collar
          ctx.strokeStyle = 'rgba(255, 152, 82, 0.45)';
          ctx.lineWidth = 1.2;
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
          // Dark-steel heavy Flak shell with glowing amber proximity-fuse tip
          const halfL = w.projectileLength * 0.52;
          ctx.fillStyle = w.glowColor;
          ctx.beginPath();
          ctx.ellipse(0, 0, halfL * 1.15, w.projectileRadius * 1.35, 0, 0, HB.Math.TWO_PI);
          ctx.fill();

          ctx.fillStyle = '#3b424c';
          ctx.strokeStyle = '#9aa6b5';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(halfL, 0);
          ctx.lineTo(halfL * 0.25, w.projectileRadius * 0.8);
          ctx.lineTo(-halfL, w.projectileRadius * 0.65);
          ctx.lineTo(-halfL, -w.projectileRadius * 0.65);
          ctx.lineTo(halfL * 0.25, -w.projectileRadius * 0.8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Glowing amber proximity-fuse warhead cap
          ctx.fillStyle = w.color;
          ctx.beginPath();
          ctx.arc(halfL * 0.45, 0, 3.0, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.fillStyle = w.coreColor;
          ctx.beginPath();
          ctx.arc(halfL * 0.55, 0, 1.4, 0, HB.Math.TWO_PI);
          ctx.fill();
        } else if (w.trailStyle === 'vortex') {
          // Crackling violet Gravity Vortex launcher orb
          const pulse = 1 + 0.12 * Math.sin(p.age * 16);
          const r = w.projectileRadius * pulse;
          const grad = ctx.createRadialGradient(0, 0, r * 0.15, 0, 0, r * 2.0);
          grad.addColorStop(0, 'rgba(245, 238, 255, 0.96)');
          grad.addColorStop(0.45, 'rgba(138, 102, 255, 0.68)');
          grad.addColorStop(1, 'rgba(98, 56, 224, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(0, 0, r * 2.0, 0, HB.Math.TWO_PI);
          ctx.fill();

          ctx.fillStyle = '#5e35cc';
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.78, 0, HB.Math.TWO_PI);
          ctx.fill();

          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.36, 0, HB.Math.TWO_PI);
          ctx.fill();

          ctx.strokeStyle = '#c8b6ff';
          ctx.lineWidth = 1.6;
          for (let k = 0; k < 3; k++) {
            const a0 = p.age * (k % 2 === 0 ? 5.5 : -4.4) + k * 2.09;
            ctx.beginPath();
            ctx.arc(0, 0, r * 1.15, a0, a0 + 1.15);
            ctx.stroke();
          }
        } else if (w.trailStyle === 'mortar') {
          // Big unstable pulsing teal-cyan Plasma Mortar shell with thermal containment rings
          const pulse = 1 + 0.14 * Math.sin(p.age * 18);
          const r = w.projectileRadius * pulse;

          const grad = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 2.15);
          grad.addColorStop(0, 'rgba(235, 255, 254, 0.96)');
          grad.addColorStop(0.42, 'rgba(34, 227, 208, 0.68)');
          grad.addColorStop(1, 'rgba(34, 227, 208, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(0, 0, r * 2.15, 0, HB.Math.TWO_PI);
          ctx.fill();

          ctx.fillStyle = '#0e5e68';
          ctx.strokeStyle = '#6cf7eb';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.88, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = w.color;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.66, 0, HB.Math.TWO_PI);
          ctx.fill();

          ctx.fillStyle = w.coreColor;
          ctx.beginPath();
          ctx.arc(1.5, 0, r * 0.38, 0, HB.Math.TWO_PI);
          ctx.fill();

          // Orbiting unstable plasma shell containment arcs
          ctx.strokeStyle = '#a8fff6';
          ctx.lineWidth = 1.5;
          for (let k = 0; k < 2; k++) {
            const a0 = p.age * (k === 0 ? 5.2 : -4.6) + k * Math.PI;
            ctx.beginPath();
            ctx.arc(0, 0, r * 1.18, a0, a0 + 1.4);
            ctx.stroke();
          }
        } else if (w.trailStyle === 'torpedo') {
          // Unmistakable chunky armored MK-II Siege Torpedo with huge booster flame & damaged HP bar
          const halfL = w.projectileLength * 0.54;
          const bodyW = 6.8;
          const isFlashing = p.hitFlashTimer > 0;

          // Blazing orange-white heavy booster jet once ignited
          if (p.ignited) {
            const flameLen = 26 + Math.random() * 14;
            ctx.fillStyle = 'rgba(255, 92, 38, 0.78)';
            ctx.beginPath();
            ctx.moveTo(-halfL, -7.2);
            ctx.lineTo(-halfL - flameLen, 0);
            ctx.lineTo(-halfL, 7.2);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = '#fff6cf';
            ctx.beginPath();
            ctx.moveTo(-halfL, -3.5);
            ctx.lineTo(-halfL - flameLen * 0.62, 0);
            ctx.lineTo(-halfL, 3.5);
            ctx.closePath();
            ctx.fill();
          } else {
            ctx.fillStyle = 'rgba(255, 196, 108, 0.8)';
            ctx.beginPath();
            ctx.arc(-halfL - 2, 0, 3.4, 0, HB.Math.TWO_PI);
            ctx.fill();
          }

          // Heavy swept stabilizer tail fins
          ctx.fillStyle = isFlashing ? '#ffffff' : '#58687d';
          ctx.beginPath();
          ctx.moveTo(-halfL + 9, bodyW * 0.65);
          ctx.lineTo(-halfL - 2, bodyW * 1.85);
          ctx.lineTo(-halfL - 4, bodyW * 0.72);
          ctx.closePath();
          ctx.fill();

          ctx.beginPath();
          ctx.moveTo(-halfL + 9, -bodyW * 0.65);
          ctx.lineTo(-halfL - 2, -bodyW * 1.85);
          ctx.lineTo(-halfL - 4, -bodyW * 0.72);
          ctx.closePath();
          ctx.fill();

          // Armored heavy torpedo fuselage
          ctx.fillStyle = isFlashing ? '#ffffff' : '#313f54';
          ctx.strokeStyle = isFlashing ? '#ffffff' : '#c8d6e6';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(halfL + 2, 0);
          ctx.lineTo(halfL * 0.42, bodyW);
          ctx.lineTo(-halfL, bodyW * 0.88);
          ctx.lineTo(-halfL, -bodyW * 0.88);
          ctx.lineTo(halfL * 0.42, -bodyW);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // High-visibility crimson-orange armored warhead cap & band
          ctx.fillStyle = isFlashing ? '#ffffff' : w.color;
          ctx.beginPath();
          ctx.moveTo(halfL + 2, 0);
          ctx.lineTo(halfL * 0.36, bodyW * 0.96);
          ctx.lineTo(halfL * 0.36, -bodyW * 0.96);
          ctx.closePath();
          ctx.fill();
          ctx.fillRect(-3, -bodyW * 0.84, 4.5, bodyW * 1.68);

          // Glowing amber-white warhead seeker nose
          ctx.fillStyle = '#fff6cf';
          ctx.beginPath();
          ctx.arc(halfL * 0.72, 0, 2.3, 0, HB.Math.TWO_PI);
          ctx.fill();

          // Unrotate for pulsing red hostile warning diamond + mini HP bar if damaged!
          if (p.team !== 'player') {
            ctx.save();
            ctx.rotate(-p.angle);
            const pulse = 0.5 + 0.5 * Math.sin(p.age * 14);
            const d = 19 + pulse * 3.5;
            ctx.strokeStyle = `rgba(255, 82, 56, ${(0.45 + pulse * 0.48).toFixed(3)})`;
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(d, 0);
            ctx.lineTo(0, d);
            ctx.lineTo(-d, 0);
            ctx.lineTo(0, -d);
            ctx.closePath();
            ctx.stroke();

            if (p.maxInterceptHp > 1 && p.interceptHp < p.maxInterceptHp) {
              const bw = 28;
              const bh = 3.5;
              const pct = HB.Math.clamp(p.interceptHp / p.maxInterceptHp, 0, 1);
              ctx.fillStyle = 'rgba(7, 11, 18, 0.85)';
              ctx.fillRect(-bw * 0.5 - 1, -26 - 1, bw + 2, bh + 2);
              ctx.fillStyle = pct > 0.45 ? '#ffb84d' : '#ff5232';
              ctx.fillRect(-bw * 0.5, -26, bw * pct, bh);
            }
            ctx.restore();
          }
        } else if (w.trailStyle === 'mlrs') {
          // Sleek rapid-ripple MK-II MLRS corridor rocket
          const halfL = w.projectileLength * 0.54;
          const bodyW = 3.1;

          if (p.ignited) {
            const flameLen = 12 + Math.random() * 6;
            ctx.fillStyle = 'rgba(255, 134, 54, 0.82)';
            ctx.beginPath();
            ctx.moveTo(-halfL, -3.4);
            ctx.lineTo(-halfL - flameLen, 0);
            ctx.lineTo(-halfL, 3.4);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#fff5d4';
            ctx.beginPath();
            ctx.moveTo(-halfL, -1.6);
            ctx.lineTo(-halfL - flameLen * 0.55, 0);
            ctx.lineTo(-halfL, 1.6);
            ctx.closePath();
            ctx.fill();
          }

          ctx.fillStyle = '#dce6f2';
          ctx.beginPath();
          ctx.moveTo(halfL, 0);
          ctx.lineTo(halfL * 0.3, bodyW);
          ctx.lineTo(-halfL, bodyW * 0.85);
          ctx.lineTo(-halfL, -bodyW * 0.85);
          ctx.lineTo(halfL * 0.3, -bodyW);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = w.color;
          ctx.beginPath();
          ctx.moveTo(halfL + 1, 0);
          ctx.lineTo(halfL * 0.25, bodyW);
          ctx.lineTo(halfL * 0.25, -bodyW);
          ctx.closePath();
          ctx.fill();
        } else if (w.trailStyle === 'rotary') {
          // Chunky glowing white-hot amber-orange MK-II Heavy Rotary tracer round
          const halfL = w.projectileLength * 0.58;
          ctx.fillStyle = w.glowColor;
          ctx.beginPath();
          ctx.ellipse(0, 0, halfL * 1.2, w.projectileRadius * 1.55, 0, 0, HB.Math.TWO_PI);
          ctx.fill();

          ctx.fillStyle = w.color;
          ctx.beginPath();
          ctx.moveTo(halfL, 0);
          ctx.lineTo(-halfL * 0.8, w.projectileRadius * 0.8);
          ctx.lineTo(-halfL, 0);
          ctx.lineTo(-halfL * 0.8, -w.projectileRadius * 0.8);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = w.coreColor;
          ctx.fillRect(-halfL * 0.3, -1.35, halfL * 1.2, 2.7);
        } else if (w.trailStyle === 'ballistic') {
          // Warm amber-gold & white-hot autocannon kinetic tracer needle
          const halfL = w.projectileLength * 0.56;
          ctx.fillStyle = w.glowColor;
          ctx.beginPath();
          ctx.ellipse(0, 0, halfL * 1.15, w.projectileRadius * 1.4, 0, 0, HB.Math.TWO_PI);
          ctx.fill();

          ctx.fillStyle = w.color;
          ctx.beginPath();
          ctx.moveTo(halfL, 0);
          ctx.lineTo(-halfL * 0.85, w.projectileRadius * 0.65);
          ctx.lineTo(-halfL, 0);
          ctx.lineTo(-halfL * 0.85, -w.projectileRadius * 0.65);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = w.coreColor;
          ctx.fillRect(-halfL * 0.25, -1.0, halfL * 1.15, 2.0);
        } else {
          // 1984 80s OVA Film plasma bolt (soft additive cyan halation + crisp white core filament)
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const pg = ctx.createRadialGradient(0, 0, 1, 0, 0, w.projectileLength * 0.78);
          pg.addColorStop(0, '#ffffff');
          pg.addColorStop(0.38, w.color);
          pg.addColorStop(1, 'rgba(56, 217, 255, 0)');
          ctx.fillStyle = pg;
          ctx.beginPath();
          ctx.ellipse(0, 0, w.projectileLength * 0.82, w.projectileRadius * 1.45, 0, 0, HB.Math.TWO_PI);
          ctx.fill();

          ctx.fillStyle = w.coreColor;
          ctx.beginPath();
          ctx.ellipse(1.5, 0, w.projectileLength * 0.44, w.projectileRadius * 0.44, 0, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.restore();
        }

        ctx.restore();
      }
    }

    /** Render lingering blinding cyan-white Tachyon Flash Lance beams & cross-star lens flares */
    _drawFlashLances(ctx, lances) {
      if (!lances || lances.length === 0) return;

      for (let i = 0; i < lances.length; i++) {
        const fl = lances[i];
        const t = HB.Math.clamp(fl.life / Math.max(fl.maxLife, 0.001), 0, 1);
        const w = (fl.width || 9.0) * (0.28 + 0.72 * t);

        ctx.save();
        ctx.lineCap = 'round';

        // Wide luminous cyan outer bloom
        ctx.strokeStyle = fl.color || '#62e8ff';
        ctx.globalAlpha = 0.36 * t;
        ctx.lineWidth = w * 3.4;
        ctx.beginPath();
        ctx.moveTo(fl.x1, fl.y1);
        ctx.lineTo(fl.x2, fl.y2);
        ctx.stroke();

        // Saturated cyan-white flash sheath
        ctx.strokeStyle = '#9cf4ff';
        ctx.globalAlpha = 0.86 * t;
        ctx.lineWidth = w * 1.45;
        ctx.beginPath();
        ctx.moveTo(fl.x1, fl.y1);
        ctx.lineTo(fl.x2, fl.y2);
        ctx.stroke();

        // Blinding pure-white tachyon core
        ctx.strokeStyle = fl.coreColor || '#ffffff';
        ctx.globalAlpha = Math.min(1, t * 1.25);
        ctx.lineWidth = Math.max(1.2, w * 0.65);
        ctx.beginPath();
        ctx.moveTo(fl.x1, fl.y1);
        ctx.lineTo(fl.x2, fl.y2);
        ctx.stroke();

        // Radial cross-star lens burst at origin & impact point
        const drawLensStar = (x, y, rad) => {
          ctx.save();
          ctx.translate(x, y);
          ctx.fillStyle = '#ffffff';
          ctx.globalAlpha = 0.92 * t;
          ctx.beginPath();
          ctx.arc(0, 0, rad * 0.34, 0, HB.Math.TWO_PI);
          ctx.fill();

          ctx.strokeStyle = '#a8f6ff';
          ctx.globalAlpha = 0.78 * t;
          ctx.lineWidth = 2.0 * t;
          ctx.beginPath();
          ctx.moveTo(-rad, 0);
          ctx.lineTo(rad, 0);
          ctx.moveTo(0, -rad);
          ctx.lineTo(0, rad);
          ctx.stroke();
          ctx.restore();
        };

        drawLensStar(fl.x1, fl.y1, 22 * (0.45 + 0.55 * t));
        if (fl.hitType && fl.hitType !== 'none') {
          drawLensStar(fl.x2, fl.y2, 30 * (0.45 + 0.55 * t));
        }

        ctx.restore();
      }
    }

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
          const baseW = (w.beamWidth || 3.4) * pulse;

          ctx.save();
          ctx.lineCap = 'round';

          // Soft wide thermal outer glow
          ctx.strokeStyle = w.glowColor || 'rgba(56, 198, 255, 0.56)';
          ctx.globalAlpha = 0.34;
          ctx.lineWidth = baseW * 4.4;
          ctx.beginPath();
          ctx.moveTo(b.startX, b.startY);
          ctx.lineTo(b.endX, b.endY);
          ctx.stroke();

          // Saturated cyan-blue thermal sheath
          ctx.strokeStyle = w.color || '#38c6ff';
          ctx.globalAlpha = 0.85;
          ctx.lineWidth = baseW * 1.9;
          ctx.beginPath();
          ctx.moveTo(b.startX, b.startY);
          ctx.lineTo(b.endX, b.endY);
          ctx.stroke();

          // Blinding white-hot coherent laser core
          ctx.strokeStyle = w.coreColor || '#ffffff';
          ctx.globalAlpha = 0.98;
          ctx.lineWidth = baseW * 0.72;
          ctx.beginPath();
          ctx.moveTo(b.startX, b.startY);
          ctx.lineTo(b.endX, b.endY);
          ctx.stroke();

          // Prow focusing aperture glow
          ctx.globalAlpha = 0.9;
          ctx.fillStyle = w.color || '#38c6ff';
          ctx.beginPath();
          ctx.arc(b.startX, b.startY, 5.5 * pulse, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(b.startX, b.startY, 2.8 * pulse, 0, HB.Math.TWO_PI);
          ctx.fill();

          // Sizzling impact flare at exact beam termination point
          if (b.hitType === 'shield' || b.hitType === 'ship') {
            const flareR = (b.hitType === 'shield' ? 13 : 10) * pulse;
            ctx.globalAlpha = 0.45;
            ctx.fillStyle = b.hitType === 'shield' ? '#7be0ff' : '#38c6ff';
            ctx.beginPath();
            ctx.arc(b.endX, b.endY, flareR, 0, HB.Math.TWO_PI);
            ctx.fill();

            ctx.globalAlpha = 0.96;
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(b.endX, b.endY, flareR * 0.44, 0, HB.Math.TWO_PI);
            ctx.fill();
          } else {
            // Subtle beam dispersion tip at max mid-close range (~460m)
            ctx.globalAlpha = 0.55;
            ctx.fillStyle = w.color || '#38c6ff';
            ctx.beginPath();
            ctx.arc(b.endX, b.endY, 3.2 * pulse, 0, HB.Math.TWO_PI);
            ctx.fill();
          }

          ctx.restore();
        }
      }
    }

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
    }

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
    }

    _drawParticles(ctx, particles) {
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const t = HB.Math.clamp(p.life / p.maxLife, 0, 1);
        const radius = HB.Math.lerp(p.endSize, p.size, t);
        ctx.save();
        ctx.globalAlpha = p.alpha * t;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.4, radius), 0, HB.Math.TWO_PI);
        ctx.fill();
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
        ctx.font = `700 ${fontSize}px ui-monospace, Menlo, Consolas, monospace`;

        // Crisp dark outline for legibility against bright impacts
        ctx.lineWidth = 3 * invZoom;
        ctx.strokeStyle = 'rgba(7, 11, 18, 0.85)';
        ctx.strokeText(c.text, c.x, c.y);

        ctx.fillStyle = c.color;
        ctx.fillText(c.text, c.x, c.y);
      }
      ctx.restore();
    }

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

        ctx.fillStyle = `rgba(255, 255, 255, ${(0.95 * fade).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(0, 0, 8.5 + Math.sin(spin * 4) * 1.4, 0, HB.Math.TWO_PI);
        ctx.fill();

        ctx.restore();
      }
    }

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
          const isLeeching = Boolean(td.isLeeching);
          const hasLatch = Boolean(td.hitTarget);

          const dx = ex - sx;
          const dy = ey - sy;
          const dist = Math.max(1, Math.hypot(dx, dy));
          const nx = -dy / dist;
          const ny = dx / dist;

          // Gentle undulating curved Bézier control point
          const wave = Math.sin(nowSec * 9.5 + s * 1.7) * Math.min(34, dist * 0.14);
          const cpx = (sx + ex) * 0.5 + nx * wave;
          const cpy = (sy + ey) * 0.5 + ny * wave;

          ctx.save();
          ctx.lineCap = 'round';

          // Outer violet-cyan sheath
          ctx.strokeStyle = isLeeching ? 'rgba(92, 225, 255, 0.42)' : 'rgba(124, 92, 255, 0.28)';
          ctx.lineWidth = hasLatch ? (isLeeching ? 11 : 7.5) : 5;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.quadraticCurveTo(cpx, cpy, ex, ey);
          ctx.stroke();

          // Saturated ribbon body
          ctx.strokeStyle = isLeeching ? '#7ee8ff' : '#9b7bff';
          ctx.globalAlpha = hasLatch ? (isLeeching ? 0.92 : 0.62) : 0.42;
          ctx.lineWidth = hasLatch ? (isLeeching ? 4.0 : 2.6) : 1.8;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.quadraticCurveTo(cpx, cpy, ex, ey);
          ctx.stroke();

          // Bright coherent inner filament
          ctx.strokeStyle = isLeeching ? '#ffffff' : '#d8ccff';
          ctx.globalAlpha = hasLatch ? (isLeeching ? 0.95 : 0.55) : 0.35;
          ctx.lineWidth = isLeeching ? 1.6 : 1.1;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.quadraticCurveTo(cpx, cpy, ex, ey);
          ctx.stroke();

          // Bright glowing energy orbs visibly streaming BACKWARD from Target -> Ship ONLY when leeching!
          if (hasLatch && isLeeching) {
            const orbCount = 5;
            for (let k = 0; k < orbCount; k++) {
              // t goes 1 -> 0 (target to ship!)
              const raw = (nowSec * 2.1 + k / orbCount) % 1;
              const t = 1 - raw;
              const invT = 1 - t;
              const ox = invT * invT * sx + 2 * invT * t * cpx + t * t * ex;
              const oy = invT * invT * sy + 2 * invT * t * cpy + t * t * ey;

              ctx.globalAlpha = 0.52;
              ctx.fillStyle = '#5ce1ff';
              ctx.beginPath();
              ctx.arc(ox, oy, 6.2, 0, HB.Math.TWO_PI);
              ctx.fill();

              ctx.globalAlpha = 0.98;
              ctx.fillStyle = '#ffffff';
              ctx.beginPath();
              ctx.arc(ox, oy, 2.8, 0, HB.Math.TWO_PI);
              ctx.fill();
            }
          }

          // Contact flare on target
          if (hasLatch) {
            ctx.globalAlpha = isLeeching ? 0.88 : 0.52;
            ctx.fillStyle = isLeeching ? '#7ee8ff' : '#9b7bff';
            ctx.beginPath();
            ctx.arc(ex, ey, isLeeching ? 9.5 : 6.5, 0, HB.Math.TWO_PI);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(ex, ey, isLeeching ? 4.2 : 2.6, 0, HB.Math.TWO_PI);
            ctx.fill();
          }

          ctx.restore();
        }
      }
    }

    /**
     * Toggleable In-Battle Weapon Range & Turret Arc Overlay ([V] or auto-visible in Tactical Pause):
     * - Subtle dashed max-range rings per active weapon group (LMB cyan, RMB emerald, AUTO amber)
     * - Translucent firing arc wedges for every rotating turret on the player's ship
     */
    _drawPlayerTacticalArcs(ctx, player, camera) {
      if (!player || !player.alive || !player.weapons) return;
      const b = player.body;
      const invZ = 1 / Math.max(camera.zoom, 0.12);
      const groupPalette = {
        primary: { rgb: '76, 201, 240', tag: 'LMB' },
        secondary: { rgb: '82, 229, 183', tag: 'RMB' },
        auto: { rgb: '244, 185, 66', tag: 'AUTO' }
      };

      ctx.save();

      // 1. Turret Firing Arc Wedges (underneath ship hull so broadside & wing coverage reads instantly)
      const capWedgeR = player.def && player.def.shipClass === 'Frigate' ? 310 : 240;
      for (let i = 0; i < player.weapons.length; i++) {
        const sl = player.weapons[i];
        if (!sl || !sl.mount || sl.mount.kind !== 'turret') continue;
        const pal = groupPalette[sl.controlGroup] || groupPalette.secondary;
        const mountPos = player.getMountWorldPos(sl);
        const wRange =
          sl.def && sl.def.range && sl.def.range < 5000 && !sl.def.isMine
            ? sl.def.range
            : capWedgeR;
        const wedgeR = Math.min(wRange, capWedgeR);
        const worldArcCenter = b.angle + (sl.mount.arcCenter || 0);
        const halfArc = (sl.mount.arcWidth || 2.75) * 0.5;
        const startA = worldArcCenter - halfArc;
        const endA = worldArcCenter + halfArc;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(mountPos.x, mountPos.y);
        ctx.arc(mountPos.x, mountPos.y, wedgeR, startA, endA);
        ctx.closePath();
        ctx.fillStyle = `rgba(${pal.rgb}, 0.08)`;
        ctx.fill();

        ctx.strokeStyle = `rgba(${pal.rgb}, 0.34)`;
        ctx.lineWidth = Math.max(1.0, 1.15 * Math.min(invZ, 3.0));
        ctx.stroke();
        ctx.restore();
      }

      // 2. Dashed Max-Range Rings per active weapon group (skipping infinite-range Drift Mines)
      const groupOrder = ['primary', 'secondary', 'auto'];
      const rings = [];
      for (let g = 0; g < groupOrder.length; g++) {
        const grp = groupOrder[g];
        let maxR = 0;
        for (let i = 0; i < player.weapons.length; i++) {
          const sl = player.weapons[i];
          if (!sl || sl.controlGroup !== grp || !sl.def) continue;
          if (sl.def.isMine || !sl.def.range || sl.def.range > 5000) continue;
          if (sl.def.range > maxR) maxR = sl.def.range;
        }
        if (maxR > 0) {
          rings.push({ grp, range: maxR, pal: groupPalette[grp] });
        }
      }

      const fontPx = HB.Math.clamp(10.5 * invZ, 10, 44);
      ctx.font = `700 ${fontPx.toFixed(1)}px ui-monospace, Menlo, Consolas, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';

      for (let rIdx = 0; rIdx < rings.length; rIdx++) {
        const ring = rings[rIdx];
        const r = ring.range;
        ctx.save();
        ctx.strokeStyle = `rgba(${ring.pal.rgb}, 0.22)`;
        ctx.lineWidth = Math.max(1.0, 1.25 * Math.min(invZ, 3.5));
        ctx.setLineDash([8 * Math.min(invZ, 4.0), 7 * Math.min(invZ, 4.0)]);
        ctx.beginPath();
        ctx.arc(b.x, b.y, r, 0, HB.Math.TWO_PI);
        ctx.stroke();
        ctx.setLineDash([]);

        // Stagger label horizontally if another ring has nearly identical radius
        let xShift = 0;
        for (let prev = 0; prev < rIdx; prev++) {
          if (Math.abs(rings[prev].range - r) < 42) {
            xShift += 74 * Math.min(invZ, 2.5);
          }
        }
        const lx = b.x + xShift;
        const ly = b.y - r - 4 * Math.min(invZ, 2.5);
        ctx.fillStyle = `rgba(${ring.pal.rgb}, 0.78)`;
        ctx.fillText(`${ring.pal.tag} ${Math.round(r)}m`, lx, ly);
        ctx.restore();
      }

      ctx.restore();
    }

    /**
     * Fixed-Hardpoint Nose Bore-Sight Guide:
     * Drawn whenever the player's ship has at least one fixed forward hardpoint (Fighter / Corvette bow guns)
     * so nose-gun aim line is immediately readable against the mouse turret reticle.
     */
    _drawPlayerBoreSight(ctx, player, camera) {
      if (!player || !player.alive || !player.weapons) return;
      let hasFixedHardpoint = false;
      for (let i = 0; i < player.weapons.length; i++) {
        const sl = player.weapons[i];
        if (sl && sl.mount && sl.mount.kind === 'hardpoint') {
          hasFixedHardpoint = true;
          break;
        }
      }
      if (!hasFixedHardpoint) return;

      const b = player.body;
      const invZ = 1 / Math.max(camera.zoom, 0.22);
      const startDist = (player.def.shieldRadius || b.radius + 12) + 12;
      const guideLen = 260;
      const endDist = startDist + guideLen;
      const midDist = startDist + guideLen * 0.5;
      const tick = 5.5 * invZ;
      const midTick = 3.0 * invZ;

      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);

      // Subtle clean dashed bore-sight beam extending ~260m ahead of ship nose
      ctx.strokeStyle = 'rgba(126, 232, 255, 0.28)';
      ctx.lineWidth = 1.15 * invZ;
      ctx.setLineDash([6 * invZ, 6 * invZ]);
      ctx.beginPath();
      ctx.moveTo(startDist, 0);
      ctx.lineTo(endDist, 0);
      ctx.stroke();
      ctx.setLineDash([]);

      // Tiny crisp midpoint reference tick
      ctx.strokeStyle = 'rgba(126, 232, 255, 0.34)';
      ctx.lineWidth = 1.1 * invZ;
      ctx.beginPath();
      ctx.moveTo(midDist, -midTick);
      ctx.lineTo(midDist, midTick);
      ctx.stroke();

      // Tiny crisp crosshair tick at ~260m nose bore-sight tip
      ctx.strokeStyle = 'rgba(126, 232, 255, 0.68)';
      ctx.lineWidth = 1.35 * invZ;
      ctx.beginPath();
      ctx.moveTo(endDist, -tick);
      ctx.lineTo(endDist, tick);
      ctx.moveTo(endDist - tick * 0.75, 0);
      ctx.lineTo(endDist + tick * 0.85, 0);
      ctx.stroke();

      ctx.restore();
    }

    /** Crisp pulsing hostile corner brackets around the manually locked target */
    _drawTargetLockBracket(ctx, target, camera) {
      if (!target || !target.alive) return;
      const b = target.body;
      const invZ = 1 / Math.max(camera.zoom, 0.12);
      const pulse = 0.5 + 0.5 * Math.sin(Date.now() * 0.0075);
      const baseR = Math.max(
        (target.def && target.def.shieldRadius ? target.def.shieldRadius : b.radius + 10) + 6,
        b.radius + 12
      );
      const pad = (3.5 + pulse * 3.5) * Math.min(invZ, 3.0);
      const half = baseR + pad;
      const arm = HB.Math.clamp(half * 0.34, 9 * Math.min(invZ, 2.5), 28 * Math.min(invZ, 2.5));

      ctx.save();
      ctx.translate(b.x, b.y);

      // Outer subtle glow pass
      ctx.strokeStyle = `rgba(255, 92, 88, ${(0.28 + pulse * 0.2).toFixed(3)})`;
      ctx.lineWidth = 3.8 * Math.min(invZ, 2.6);
      ctx.lineCap = 'square';
      const drawCorners = () => {
        ctx.beginPath();
        // Top-left
        ctx.moveTo(-half, -half + arm);
        ctx.lineTo(-half, -half);
        ctx.lineTo(-half + arm, -half);
        // Top-right
        ctx.moveTo(half - arm, -half);
        ctx.lineTo(half, -half);
        ctx.lineTo(half, -half + arm);
        // Bottom-right
        ctx.moveTo(half, half - arm);
        ctx.lineTo(half, half);
        ctx.lineTo(half - arm, half);
        // Bottom-left
        ctx.moveTo(-half + arm, half);
        ctx.lineTo(-half, half);
        ctx.lineTo(-half, half - arm);
        ctx.stroke();
      };
      drawCorners();

      // Crisp bright inner corner brackets
      ctx.strokeStyle = `rgba(255, 118, 102, ${(0.78 + pulse * 0.2).toFixed(3)})`;
      ctx.lineWidth = 1.6 * Math.min(invZ, 2.6);
      drawCorners();

      // Tiny top center lock diamond chevron
      const pipS = 3.2 * Math.min(invZ, 2.2);
      const pipY = -half - 4.5 * Math.min(invZ, 2.2);
      ctx.fillStyle = '#ff6b5e';
      ctx.beginPath();
      ctx.moveTo(0, pipY - pipS);
      ctx.lineTo(pipS, pipY);
      ctx.lineTo(0, pipY + pipS);
      ctx.lineTo(-pipS, pipY);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }

    /** Pick representative projectile weapon for the player's target lead indicator pip */
    _getPlayerLeadWeaponDef(player) {
      if (!player || !player.weapons) return null;
      const isProjectileLeadable = (w, allowHoming) => {
        if (!w || w.isMine) return false;
        if (w.fireMode !== 'projectile' && w.fireMode !== 'rotary') return false;
        if (!w.projectileSpeed || w.projectileSpeed >= 5000) return false;
        if (!allowHoming && w.homingTurnRate) return false;
        return true;
      };

      // Priority 1: Non-homing projectile weapon in Primary, then Secondary
      const groups = ['primary', 'secondary'];
      for (let g = 0; g < groups.length; g++) {
        for (let i = 0; i < player.weapons.length; i++) {
          const sl = player.weapons[i];
          if (sl && sl.controlGroup === groups[g] && isProjectileLeadable(sl.def, false)) {
            return sl.def;
          }
        }
      }
      // Priority 2: Homing projectile weapon in Primary, then Secondary (if player has only missiles/torpedoes)
      for (let g = 0; g < groups.length; g++) {
        for (let i = 0; i < player.weapons.length; i++) {
          const sl = player.weapons[i];
          if (sl && sl.controlGroup === groups[g] && isProjectileLeadable(sl.def, true)) {
            return sl.def;
          }
        }
      }
      return null;
    }

    /**
     * First-Order Target Lead Indicator Pip:
     * Shows where to aim manual projectile weapons (Rockets, Plasma, Flak, Autocannon, Railgun, Mortar)
     * accounting for relative velocity (target.v - player.v * inheritFactor), clamped <= 2.2s.
     */
    _drawTargetLeadPip(ctx, player, target, camera) {
      if (!player || !player.alive || !target || !target.alive) return;
      const dx = target.body.x - player.body.x;
      const dy = target.body.y - player.body.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 1650 || dist < 12) return;

      const w = this._getPlayerLeadWeaponDef(player);
      if (!w) return;

      const effSpeed =
        w.maxProjectileSpeed && w.maxProjectileSpeed > w.projectileSpeed
          ? w.projectileSpeed * 0.35 + w.maxProjectileSpeed * 0.65
          : w.projectileSpeed;
      if (!effSpeed || effSpeed <= 1) return;

      const inheritFactor = w.inheritVelocityFactor !== undefined ? w.inheritVelocityFactor : 0.25;
      const rvx = target.body.vx - player.body.vx * inheritFactor;
      const rvy = target.body.vy - player.body.vy * inheritFactor;

      // Two-pass first-order intercept time, clamped cleanly to <= 2.2s
      let t = HB.Math.clamp(dist / effSpeed, 0, 2.2);
      const px1 = target.body.x + rvx * t;
      const py1 = target.body.y + rvy * t;
      t = HB.Math.clamp(HB.Math.dist(player.body.x, player.body.y, px1, py1) / effSpeed, 0, 2.2);

      const leadX = target.body.x + rvx * t;
      const leadY = target.body.y + rvy * t;

      const invZ = 1 / Math.max(camera.zoom, 0.14);
      const r = 8 * invZ;

      ctx.save();

      // Clean thin dotted connector from locked target center to lead pip
      const leadShift = HB.Math.dist(target.body.x, target.body.y, leadX, leadY);
      if (leadShift > r * 0.8) {
        ctx.strokeStyle = 'rgba(255, 198, 108, 0.42)';
        ctx.lineWidth = 1.1 * invZ;
        ctx.setLineDash([3 * invZ, 4 * invZ]);
        ctx.beginPath();
        ctx.moveTo(target.body.x, target.body.y);
        ctx.lineTo(leadX, leadY);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Crisp open Lead Diamond Pip (~8px screen-invariant radius)
      ctx.translate(leadX, leadY);
      ctx.strokeStyle = 'rgba(255, 214, 118, 0.9)';
      ctx.lineWidth = 1.55 * invZ;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r, 0);
      ctx.closePath();
      ctx.stroke();

      // Tiny crisp center aim dot
      ctx.fillStyle = '#ffe7a3';
      ctx.beginPath();
      ctx.arc(0, 0, 1.55 * invZ, 0, HB.Math.TWO_PI);
      ctx.fill();

      ctx.restore();
    }

    /** Subtle world-space turret convergence cursor cue for Corvettes & Frigates */
    _drawTurretAimReticle(ctx, player, camera) {
      const ax = player.controls.aimWorldX;
      const ay = player.controls.aimWorldY;
      if (ax === null || ay === null) return;
      const invZ = 1 / Math.max(camera.zoom, 0.28);
      const r = 10 * invZ;

      ctx.save();
      ctx.translate(ax, ay);
      ctx.strokeStyle = 'rgba(82, 229, 183, 0.55)';
      ctx.lineWidth = 1.35 * invZ;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, HB.Math.TWO_PI);
      ctx.stroke();

      // Bearing pips for each manual turret showing whether it can bear on cursor (color-coded LMB/RMB)
      const manualTurrets = [];
      for (let i = 0; i < player.weapons.length; i++) {
        const sl = player.weapons[i];
        if (!sl.mount || sl.mount.kind !== 'turret' || sl.controlGroup === 'auto') continue;
        manualTurrets.push(sl);
      }
      const total = manualTurrets.length;
      for (let pipIdx = 0; pipIdx < total; pipIdx++) {
        const sl = manualTurrets[pipIdx];
        const angle =
          total <= 2
            ? -Math.PI * 0.5 + pipIdx * 0.55 - 0.275
            : -Math.PI * 0.5 + (pipIdx / total) * HB.Math.TWO_PI;
        const px = Math.cos(angle) * (r + 5.5 * invZ);
        const py = Math.sin(angle) * (r + 5.5 * invZ);
        const activeCol = sl.controlGroup === 'primary' ? '#4cc9f0' : '#52e5b7';
        ctx.fillStyle = sl.canBearOnCursor ? activeCol : 'rgba(148, 175, 206, 0.32)';
        ctx.beginPath();
        ctx.arc(px, py, (sl.mount.size === 'medium' ? 2.6 : 2.1) * invZ, 0, HB.Math.TWO_PI);
        ctx.fill();
      }
      ctx.restore();
    }

    /** Subtle pulsing amber objective ring around living Convoy Freighters in RAID mode */
    _drawRaidFreighterObjectiveRing(ctx, freighter, camera) {
      if (!freighter || !freighter.alive) return;
      const b = freighter.body;
      const invZ = 1 / Math.max(camera.zoom, 0.14);
      const pulse = 0.5 + 0.5 * Math.sin(Date.now() * 0.0068 + b.x * 0.01);
      const r = b.radius + 11 + pulse * 4;

      ctx.save();
      ctx.translate(b.x, b.y);

      // Soft pulsing amber dashed target ring
      ctx.strokeStyle = `rgba(255, 190, 74, ${(0.38 + pulse * 0.34).toFixed(3)})`;
      ctx.lineWidth = Math.max(1.5, 1.8 * Math.min(invZ, 2.4));
      ctx.setLineDash([7 * Math.min(invZ, 2.2), 5 * Math.min(invZ, 2.2)]);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, HB.Math.TWO_PI);
      ctx.stroke();
      ctx.setLineDash([]);

      // 4 crisp amber cardinal diamond pips on ring
      const pip = 3.2 * Math.min(invZ, 2.1);
      ctx.fillStyle = `rgba(255, 212, 108, ${(0.72 + pulse * 0.25).toFixed(3)})`;
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI * 0.5;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        ctx.beginPath();
        ctx.moveTo(px, py - pip);
        ctx.lineTo(px + pip, py);
        ctx.lineTo(px, py + pip);
        ctx.lineTo(px - pip, py);
        ctx.closePath();
        ctx.fill();
      }

      // Subtle overhead TARGET tag
      const fontSize = HB.Math.clamp(9.5 * Math.min(invZ, 2.1), 9, 18);
      ctx.font = `800 ${fontSize.toFixed(1)}px ui-monospace, Menlo, Consolas, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = `rgba(255, 214, 118, ${(0.76 + pulse * 0.2).toFixed(3)})`;
      ctx.fillText(`TARGET · ${freighter.shortTag || 'CVY'}`, 0, -r - 4 * Math.min(invZ, 2.0));
      ctx.restore();
    }

    /** Screen-edge directional chevron whenever an enemy, Siege Bastion, or allied wingman leaves the viewport */
    _drawOffscreenTargetIndicator(ctx, player, targetShip, camera, world) {
      const isSiegeBastion = Boolean(targetShip.isSiegeBastion);
      if (targetShip.isOrbitalBase && !isSiegeBastion && (!world || world.lockedTarget !== targetShip)) {
        return;
      }
      const screenPos = camera.worldToScreen(targetShip.body.x, targetShip.body.y);
      const isFreighter = Boolean(targetShip.isFreighter);
      const isRaidObjective = Boolean(
        isFreighter && world && world.convoy && world.convoy.active && world.convoy.side === 'raid'
      );
      const margin = isRaidObjective || isSiegeBastion ? 54 : 44;

      if (
        screenPos.x >= margin &&
        screenPos.x <= this.width - margin &&
        screenPos.y >= margin &&
        screenPos.y <= this.height - margin
      ) {
        return;
      }

      const cx = this.width * 0.5;
      const cy = this.height * 0.5;
      const dx = screenPos.x - cx;
      const dy = screenPos.y - cy;
      const angle = Math.atan2(dy, dx);

      const maxX = cx - margin;
      const maxY = cy - margin;
      const scaleX = Math.abs(dx) > 0.001 ? maxX / Math.abs(dx) : Infinity;
      const scaleY = Math.abs(dy) > 0.001 ? maxY / Math.abs(dy) : Infinity;
      const t = Math.min(scaleX, scaleY);

      const ix = cx + dx * t;
      const iy = cy + dy * t;
      const distance = Math.round(
        HB.Math.dist(player.body.x, player.body.y, targetShip.body.x, targetShip.body.y)
      );

      // Orbital Siege: prominent faction-colored Bastion objective indicator
      if (isSiegeBastion) {
        const isAllyB = targetShip.team === player.team;
        const pulse = 0.5 + 0.5 * Math.sin(Date.now() * 0.0075);
        const colMain = isAllyB ? '#4cc9f0' : '#ff7043';
        const colLight = isAllyB ? '#a6f0ff' : '#ffbfa8';
        ctx.save();
        ctx.translate(ix, iy);

        const haloR = 13 + pulse * 3.5;
        ctx.strokeStyle = isAllyB
          ? `rgba(76, 201, 240, ${(0.35 + pulse * 0.45).toFixed(3)})`
          : `rgba(255, 112, 67, ${(0.38 + pulse * 0.45).toFixed(3)})`;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * HB.Math.TWO_PI + Math.PI / 8;
          const ox = Math.cos(a) * haloR;
          const oy = Math.sin(a) * haloR;
          if (k === 0) ctx.moveTo(ox, oy);
          else ctx.lineTo(ox, oy);
        }
        ctx.closePath();
        ctx.stroke();

        ctx.fillStyle = isAllyB ? 'rgba(76, 201, 240, 0.25)' : 'rgba(255, 112, 67, 0.28)';
        ctx.strokeStyle = colMain;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * HB.Math.TWO_PI + Math.PI / 8;
          const ox = Math.cos(a) * 8.5;
          const oy = Math.sin(a) * 8.5;
          if (k === 0) ctx.moveTo(ox, oy);
          else ctx.lineTo(ox, oy);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.save();
        ctx.rotate(angle);
        ctx.fillStyle = colMain;
        ctx.beginPath();
        ctx.moveTo(16.5, 0);
        ctx.lineTo(9.5, 4.5);
        ctx.lineTo(11.5, 0);
        ctx.lineTo(9.5, -4.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        const labelY = iy > this.height - 76 ? -24 : 21;
        ctx.font = '800 9.5px ui-monospace, Menlo, Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = colLight;
        ctx.fillText(isAllyB ? 'DEFEND · BASTION' : 'TARGET · BASTION', 0, labelY);
        ctx.font = '700 9.5px ui-monospace, Menlo, Consolas, monospace';
        ctx.fillStyle = '#e7eef7';
        ctx.fillText(`${distance}m`, 0, labelY + (iy > this.height - 76 ? -12 : 12));
        ctx.restore();
        return;
      }

      // Convoy RAID mode: pulsing amber TARGET · CONVOY diamond chevron + distance readout
      if (isRaidObjective) {
        const pulse = 0.5 + 0.5 * Math.sin(Date.now() * 0.0085 + (targetShip.body.x || 0) * 0.02);
        ctx.save();
        ctx.translate(ix, iy);

        // Pulsing outer amber diamond halo
        const haloR = 12 + pulse * 4;
        ctx.strokeStyle = `rgba(255, 188, 66, ${(0.35 + pulse * 0.45).toFixed(3)})`;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(0, -haloR);
        ctx.lineTo(haloR, 0);
        ctx.lineTo(0, haloR);
        ctx.lineTo(-haloR, 0);
        ctx.closePath();
        ctx.stroke();

        // Crisp inner amber diamond + directional tip
        ctx.fillStyle = 'rgba(255, 180, 56, 0.28)';
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.lineTo(8, 0);
        ctx.lineTo(0, 8);
        ctx.lineTo(-8, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.save();
        ctx.rotate(angle);
        ctx.fillStyle = '#ffbe42';
        ctx.beginPath();
        ctx.moveTo(16, 0);
        ctx.lineTo(9, 4.5);
        ctx.lineTo(11, 0);
        ctx.lineTo(9, -4.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // Crisp TARGET · CONVOY + distance readout clamped comfortably inside screen edges
        const labelY = iy > this.height - 76 ? -24 : 21;
        ctx.font = '800 9.5px ui-monospace, Menlo, Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffd670';
        ctx.fillText(`TARGET · CONVOY`, 0, labelY);
        ctx.font = '700 9.5px ui-monospace, Menlo, Consolas, monospace';
        ctx.fillStyle = '#fff0c2';
        ctx.fillText(`${targetShip.shortTag || 'CVY'} · ${distance}m`, 0, labelY + 11);
        ctx.restore();
        return;
      }

      const isAlly = targetShip.team === player.team;
      const isFrigate = targetShip.def && targetShip.def.shipClass === 'Frigate';
      const isCorvette = targetShip.def && targetShip.def.shipClass === 'Corvette';
      const chevScale = isFrigate ? 1.54 : isCorvette ? 1.28 : isFreighter ? 1.1 : isAlly ? 0.88 : 1.0;

      ctx.save();
      ctx.translate(ix, iy);

      // Directional chevron (gold for Freighters, cyan-mint for friendly wingmen, red for enemies)
      ctx.save();
      ctx.rotate(angle);
      ctx.fillStyle = isFreighter
        ? '#f4b942'
        : isAlly
          ? 'rgba(82, 229, 183, 0.82)'
          : '#ef5350';
      ctx.beginPath();
      ctx.moveTo(12 * chevScale, 0);
      ctx.lineTo(-7 * chevScale, 7 * chevScale);
      ctx.lineTo(-3 * chevScale, 0);
      ctx.lineTo(-7 * chevScale, -7 * chevScale);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Distance tag
      ctx.font = '700 10px ui-monospace, Menlo, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = isFreighter ? '#ffd166' : isAlly ? '#9ff2d8' : '#e7eef7';
      ctx.fillText(isFreighter ? `${targetShip.shortTag || 'CVY'} ${distance}m` : `${distance}m`, 0, 20);
      ctx.restore();
    }

    /** Screen-edge Starbase destination cue in Convoy Escort */
    _drawOffscreenStarbaseIndicator(ctx, player, starbase, camera) {
      const screenPos = camera.worldToScreen(starbase.x, starbase.y);
      const margin = 48;
      if (
        screenPos.x >= margin &&
        screenPos.x <= this.width - margin &&
        screenPos.y >= margin &&
        screenPos.y <= this.height - margin
      ) {
        return;
      }

      const cx = this.width * 0.5;
      const cy = this.height * 0.5;
      const dx = screenPos.x - cx;
      const dy = screenPos.y - cy;
      const maxX = cx - margin;
      const maxY = cy - margin;
      const scaleX = Math.abs(dx) > 0.001 ? maxX / Math.abs(dx) : Infinity;
      const scaleY = Math.abs(dy) > 0.001 ? maxY / Math.abs(dy) : Infinity;
      const t = Math.min(scaleX, scaleY);
      const ix = cx + dx * t;
      const iy = cy + dy * t;
      const distance = Math.round(HB.Math.dist(player.body.x, player.body.y, starbase.x, starbase.y));

      ctx.save();
      ctx.translate(ix, iy);
      ctx.strokeStyle = '#52e5b7';
      ctx.fillStyle = 'rgba(82, 229, 183, 0.2)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * HB.Math.TWO_PI + Math.PI / 8;
        const px = Math.cos(a) * 9;
        const py = Math.sin(a) * 9;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.font = '700 9.5px ui-monospace, Menlo, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#7bf5ce';
      ctx.fillText(`BASE ${(distance / 1000).toFixed(1)}km`, 0, 20);
      ctx.restore();
    }

    /** Render Size-Tiered 1-Split Asteroids (Giant Monoliths, Fractured Rocks w/ cracks, Split Chunks) */
    _drawAsteroids(ctx, asteroids, camera) {
      const bounds = camera.getVisibleWorldBounds(280);
      const invZoom = 1 / Math.max(camera.zoom, 0.25);

      for (let i = 0; i < asteroids.length; i++) {
        const ast = asteroids[i];
        if (!ast || !ast.alive) continue;
        const ax = ast.body.x;
        const ay = ast.body.y;
        const r = ast.radius;
        if (
          ax + r < bounds.left ||
          ax - r > bounds.right ||
          ay + r < bounds.top ||
          ay - r > bounds.bottom
        ) {
          continue;
        }

        const isMonolith = ast.indestructible;
        const isFlashing = ast.hitFlashTimer > 0;
        const dmgFrac = ast.getDamageFraction();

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

        if (isMonolith) {
          // Dark iron-slate indestructible bedrock with subtle metallic core gradient
          const grad = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, r * 1.1);
          grad.addColorStop(0, isFlashing ? '#526275' : '#354152');
          grad.addColorStop(0.65, isFlashing ? '#3b4859' : '#202836');
          grad.addColorStop(1, '#121822');
          ctx.fillStyle = grad;
          ctx.fill();
          ctx.strokeStyle = isFlashing ? '#9cb2c9' : '#586a82';
          ctx.lineWidth = 2.6;
          ctx.stroke();
        } else if (ast.tier === 'fractured') {
          const grad = ctx.createRadialGradient(-r * 0.2, -r * 0.2, r * 0.08, 0, 0, r * 1.08);
          grad.addColorStop(0, isFlashing ? '#7c7062' : '#4a433c');
          grad.addColorStop(0.7, isFlashing ? '#5e554b' : '#302c28');
          grad.addColorStop(1, '#1d1b19');
          ctx.fillStyle = grad;
          ctx.fill();
          ctx.strokeStyle = isFlashing ? '#ffd49c' : dmgFrac > 0.35 ? '#9e866b' : '#73685d';
          ctx.lineWidth = 2.0;
          ctx.stroke();
        } else {
          // Split Chunk (lighter drifting mineral rock)
          ctx.fillStyle = isFlashing ? '#7a6f62' : '#3e3934';
          ctx.fill();
          ctx.strokeStyle = isFlashing ? '#ffd49c' : '#85776a';
          ctx.lineWidth = 1.7;
          ctx.stroke();
        }

        // Subtle metallic mineral ridges on Giant Monoliths
        if (isMonolith && ast.ridges && ast.ridges.length > 0) {
          ctx.strokeStyle = 'rgba(155, 182, 212, 0.2)';
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          for (let j = 0; j < ast.ridges.length; j++) {
            const rg = ast.ridges[j];
            ctx.moveTo(rg.x1, rg.y1);
            ctx.lineTo(rg.x2, rg.y2);
          }
          ctx.stroke();
        }

        // Craters
        if (ast.craters && ast.craters.length > 0) {
          for (let c = 0; c < ast.craters.length; c++) {
            const cr = ast.craters[c];
            ctx.fillStyle = isMonolith ? 'rgba(10, 14, 22, 0.45)' : 'rgba(15, 13, 12, 0.44)';
            ctx.strokeStyle = isMonolith ? 'rgba(128, 148, 174, 0.2)' : 'rgba(155, 140, 122, 0.18)';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.arc(cr.x, cr.y, cr.r, 0, HB.Math.TWO_PI);
            ctx.fill();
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

            // Warm glowing stress fissure under heavy damage
            if (dmgFrac > 0.45) {
              ctx.strokeStyle = `rgba(255, 168, 86, ${(0.5 * intensity).toFixed(3)})`;
              ctx.lineWidth = 3.2;
              ctx.beginPath();
              ctx.moveTo(crack.pts[0].x, crack.pts[0].y);
              for (let p = 1; p < crack.pts.length; p++) {
                ctx.lineTo(crack.pts[p].x, crack.pts[p].y);
              }
              ctx.stroke();
            }

            ctx.strokeStyle = `rgba(14, 12, 10, ${(0.88 * intensity).toFixed(3)})`;
            ctx.lineWidth = 1.7;
            ctx.beginPath();
            ctx.moveTo(crack.pts[0].x, crack.pts[0].y);
            for (let p = 1; p < crack.pts.length; p++) {
              ctx.lineTo(crack.pts[p].x, crack.pts[p].y);
            }
            ctx.stroke();
          }
        }

        ctx.restore();

        // Compact hull integrity bar above damaged destructible rocks
        if (!isMonolith && dmgFrac > 0.01) {
          const barW = Math.min(72, Math.max(36, r * 0.85)) * Math.min(invZoom, 1.8);
          const barH = 3.5 * Math.min(invZoom, 1.8);
          const bx = ax - barW * 0.5;
          const by = ay - r - 12 * Math.min(invZoom, 1.8);
          ctx.save();
          ctx.fillStyle = 'rgba(7, 11, 18, 0.72)';
          ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
          ctx.fillStyle = ast.canSplit ? '#e0a96d' : '#b8a58e';
          ctx.fillRect(bx, by, barW * (1 - dmgFrac), barH);
          ctx.restore();
        }
      }
    }

    /** Render subtle dashed convoy lane & directional chevrons along Convoy Escort route */
    _drawConvoyRoute(ctx, convoy, camera) {
      const wps = convoy.waypoints;
      if (!wps || wps.length < 2) return;
      const invZ = 1 / Math.max(camera.zoom, 0.25);

      ctx.save();
      ctx.strokeStyle = 'rgba(244, 185, 66, 0.16)';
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
      ctx.fillStyle = 'rgba(244, 185, 66, 0.28)';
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
    }

    /** Render massive Friendly Starbase (octagonal hull, emerald 260m safety perimeter ring, 2 defense turrets) */
    _drawStarbase(ctx, starbase, camera) {
      const nowSec = performance.now() * 0.001;
      const r = starbase.radius || 150;
      const safeR = starbase.safetyRadius || 260;

      ctx.save();
      ctx.translate(starbase.x, starbase.y);

      // 1. Glowing Emerald Safety Perimeter Ring (260m docking sanctuary!)
      const pulse = 0.5 + 0.5 * Math.sin(nowSec * 2.4);
      const safeGrad = ctx.createRadialGradient(0, 0, r * 0.7, 0, 0, safeR);
      safeGrad.addColorStop(0, 'rgba(82, 229, 183, 0.02)');
      safeGrad.addColorStop(0.75, 'rgba(82, 229, 183, 0.08)');
      safeGrad.addColorStop(1, 'rgba(82, 229, 183, 0.22)');
      ctx.fillStyle = safeGrad;
      ctx.beginPath();
      ctx.arc(0, 0, safeR, 0, HB.Math.TWO_PI);
      ctx.fill();

      ctx.strokeStyle = `rgba(82, 229, 183, ${(0.45 + pulse * 0.28).toFixed(3)})`;
      ctx.lineWidth = 2.6;
      ctx.setLineDash([16, 12]);
      ctx.beginPath();
      ctx.arc(0, 0, safeR, nowSec * 0.12, nowSec * 0.12 + HB.Math.TWO_PI);
      ctx.stroke();
      ctx.setLineDash([]);

      // 2. Massive Octagonal Armored Station Hull
      ctx.fillStyle = '#172436';
      ctx.strokeStyle = '#7bf5ce';
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * HB.Math.TWO_PI + Math.PI / 8;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner structural struts & docking spokes
      ctx.strokeStyle = 'rgba(138, 178, 212, 0.35)';
      ctx.lineWidth = 2.0;
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9);
        ctx.lineTo(-Math.cos(a) * r * 0.9, -Math.sin(a) * r * 0.9);
        ctx.stroke();
      }

      // Slowly rotating inner docking ring
      ctx.save();
      ctx.rotate(nowSec * 0.18);
      ctx.strokeStyle = 'rgba(82, 229, 183, 0.58)';
      ctx.lineWidth = 4.0;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.56, 0, HB.Math.TWO_PI);
      ctx.stroke();

      // 4 glowing docking bay pads
      ctx.fillStyle = '#52e5b7';
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * HB.Math.TWO_PI;
        ctx.save();
        ctx.rotate(a);
        ctx.fillRect(r * 0.52, -7, 16, 14);
        ctx.restore();
      }
      ctx.restore();

      // Central reactor core
      ctx.fillStyle = '#0d1828';
      ctx.strokeStyle = '#52e5b7';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.28, 0, HB.Math.TWO_PI);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = `rgba(82, 229, 183, ${(0.55 + pulse * 0.35).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.14, 0, HB.Math.TWO_PI);
      ctx.fill();

      // 3. Two Automated Base Defense Turrets
      if (starbase.turrets && starbase.turrets.length > 0) {
        for (let i = 0; i < starbase.turrets.length; i++) {
          const t = starbase.turrets[i];
          ctx.save();
          ctx.translate(t.localX, t.localY);
          ctx.rotate(t.angle || 0);
          ctx.fillStyle = '#24364e';
          ctx.strokeStyle = '#52e5b7';
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.arc(0, 0, 12, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#d4e4f4';
          ctx.fillRect(4, -4.2, 18, 3);
          ctx.fillRect(4, 1.2, 18, 3);
          ctx.restore();
        }
      }

      // Station beacon label
      const invZ = 1 / Math.max(camera.zoom, 0.3);
      ctx.font = `700 ${Math.round(11 * Math.min(invZ, 1.8))}px ui-monospace, Menlo, Consolas, monospace`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#7bf5ce';
      ctx.fillText('STARBASE SAFE ZONE', 0, -safeR - 10 * Math.min(invZ, 1.8));

      ctx.restore();
    }

    /**
     * Render crisp bottom-right Tactical Sector Radar (<canvas id="sector-radar">).
     * Plots: Asteroids (muted gray), Route line, Starbase (emerald octagon),
     * 3 Freighters (gold squares), Allies (cyan), Enemies (red), and Player (bright white arrow).
     */
    renderSectorRadar(radarCanvas, world) {
      if (!radarCanvas || !world || !world.player) return;
      const ctx = radarCanvas.getContext('2d');
      if (!ctx) return;

      const w = radarCanvas.width;
      const h = radarCanvas.height;
      const cx = w * 0.5;
      const cy = h * 0.5;
      const rRad = Math.min(cx, cy) - 6;
      const player = world.player;
      const isConvoy = Boolean(world.convoy && world.convoy.active);
      const hasPlanets = Boolean(world.planets && world.planets.length > 0);
      const radarRange = isConvoy ? 4200 : hasPlanets ? 3500 : 2500;
      const scale = rRad / radarRange;

      ctx.clearRect(0, 0, w, h);

      // Circular radar scope backdrop
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, rRad, 0, HB.Math.TWO_PI);
      ctx.fillStyle = 'rgba(7, 12, 20, 0.88)';
      ctx.fill();
      ctx.clip();

      const toRadar = (wx, wy) => ({
        x: cx + (wx - player.body.x) * scale,
        y: cy + (wy - player.body.y) * scale
      });

      // 0. True-to-Scale Planet Disc & Atmosphere Horizon on Radar (underneath grid & contacts!)
      if (hasPlanets) {
        for (let i = 0; i < world.planets.length; i++) {
          const pl = world.planets[i];
          if (!pl) continue;
          const pt = toRadar(pl.x, pl.y);
          const pr = pl.radius * scale;
          const atmPr = (pl.atmosphereRadius || pl.radius + 280) * scale;

          // Subtle midnight-indigo planetary body fill
          const pGrad = ctx.createRadialGradient(
            pt.x + (pl.sunDirX || -0.6) * pr * 0.45,
            pt.y + (pl.sunDirY || -0.78) * pr * 0.45,
            pr * 0.1,
            pt.x,
            pt.y,
            pr * 1.15
          );
          pGrad.addColorStop(0, 'rgba(46, 114, 158, 0.52)');
          pGrad.addColorStop(0.55, 'rgba(20, 46, 82, 0.62)');
          pGrad.addColorStop(1, 'rgba(8, 16, 36, 0.78)');
          ctx.fillStyle = pGrad;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pr, 0, HB.Math.TWO_PI);
          ctx.fill();

          // Luminous cyan planetary horizon limb
          ctx.strokeStyle = 'rgba(92, 214, 255, 0.72)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pr, 0, HB.Math.TWO_PI);
          ctx.stroke();

          // Dashed upper-atmosphere re-entry threshold ring
          ctx.strokeStyle = 'rgba(255, 174, 96, 0.42)';
          ctx.lineWidth = 1.0;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, atmPr, 0, HB.Math.TWO_PI);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      // Concentric range rings & crosshairs
      ctx.strokeStyle = 'rgba(138, 174, 214, 0.14)';
      ctx.lineWidth = 1;
      for (let ring = 1; ring <= 3; ring++) {
        ctx.beginPath();
        ctx.arc(cx, cy, (rRad * ring) / 3, 0, HB.Math.TWO_PI);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(cx - rRad, cy);
      ctx.lineTo(cx + rRad, cy);
      ctx.moveTo(cx, cy - rRad);
      ctx.lineTo(cx, cy + rRad);
      ctx.stroke();

      const clampToEdge = (rx, ry, pad) => {
        const dx = rx - cx;
        const dy = ry - cy;
        const d = Math.hypot(dx, dy);
        const maxR = rRad - (pad || 5);
        if (d <= maxR || d < 0.001) return { x: rx, y: ry, clamped: false };
        return { x: cx + (dx / d) * maxR, y: cy + (dy / d) * maxR, clamped: true };
      };

      // 1. Convoy Route dashed line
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

      // 2. Asteroids (muted slate gray circles)
      if (world.asteroids && world.asteroids.length > 0) {
        for (let i = 0; i < world.asteroids.length; i++) {
          const ast = world.asteroids[i];
          if (!ast || !ast.alive) continue;
          const pt = toRadar(ast.body.x, ast.body.y);
          if (HB.Math.distSq(pt.x, pt.y, cx, cy) > (rRad + 12) * (rRad + 12)) continue;
          const ar = Math.max(1.8, ast.radius * scale);
          ctx.fillStyle = ast.indestructible
            ? 'rgba(126, 146, 170, 0.58)'
            : 'rgba(138, 130, 120, 0.44)';
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, ar, 0, HB.Math.TWO_PI);
          ctx.fill();
        }
      }

      // 3. Friendly Starbase (emerald octagon — clamped to radar rim if distant!)
      if (isConvoy && world.convoy.starbase) {
        const sb = world.convoy.starbase;
        const rawPt = toRadar(sb.x, sb.y);
        const pt = clampToEdge(rawPt.x, rawPt.y, 7);
        if (!pt.clamped) {
          ctx.strokeStyle = 'rgba(82, 229, 183, 0.42)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, Math.max(6, sb.safetyRadius * scale), 0, HB.Math.TWO_PI);
          ctx.stroke();
        }
        ctx.fillStyle = '#52e5b7';
        ctx.strokeStyle = '#d9fff3';
        ctx.lineWidth = 1;
        ctx.beginPath();
        const octR = pt.clamped ? 4.5 : 5.5;
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * HB.Math.TWO_PI + Math.PI / 8;
          const ox = pt.x + Math.cos(a) * octR;
          const oy = pt.y + Math.sin(a) * octR;
          if (k === 0) ctx.moveTo(ox, oy);
          else ctx.lineTo(ox, oy);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // 4. Ships (Freighters = gold squares, Siege Bastion = faction octagon, Neutral Bases = violet-amber diamonds, Allies = cyan, Enemies = red)
      const ships = world.ships || [];
      for (let i = 0; i < ships.length; i++) {
        const sh = ships[i];
        if (!sh || !sh.alive || sh.isPlayer) continue;
        const rawPt = toRadar(sh.body.x, sh.body.y);
        const shouldClamp = Boolean(sh.isFreighter || sh.isSiegeBastion);
        const pt = shouldClamp ? clampToEdge(rawPt.x, rawPt.y, 6) : rawPt;
        if (!shouldClamp && HB.Math.distSq(pt.x, pt.y, cx, cy) > (rRad - 2) * (rRad - 2)) {
          continue;
        }

        if (sh.isFreighter) {
          ctx.fillStyle = '#ffd166';
          ctx.strokeStyle = '#141a24';
          ctx.lineWidth = 1;
          ctx.fillRect(pt.x - 3.2, pt.y - 3.2, 6.4, 6.4);
          ctx.strokeRect(pt.x - 3.2, pt.y - 3.2, 6.4, 6.4);
        } else if (sh.isSiegeBastion) {
          const isAllyB = sh.team === player.team;
          const octR = pt.clamped ? 4.8 : 6.0;
          ctx.fillStyle = isAllyB ? '#4cc9f0' : '#ff5c4d';
          ctx.strokeStyle = isAllyB ? '#d9fbff' : '#ffd8cc';
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          for (let k = 0; k < 8; k++) {
            const a = (k / 8) * HB.Math.TWO_PI + Math.PI / 8;
            const ox = pt.x + Math.cos(a) * octR;
            const oy = pt.y + Math.sin(a) * octR;
            if (k === 0) ctx.moveTo(ox, oy);
            else ctx.lineTo(ox, oy);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (sh.isOrbitalBase) {
          const dSz =
            sh.def.baseTier === 'bastion' ? 5.2 : sh.def.baseTier === 'outpost' ? 3.8 : 2.7;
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
        } else if (sh.team === player.team) {
          ctx.fillStyle = '#4cc9f0';
          ctx.beginPath();
          const rad = sh.def.shipClass === 'Frigate' ? 4.8 : sh.def.shipClass === 'Corvette' ? 3.4 : 2.5;
          ctx.arc(pt.x, pt.y, rad, 0, HB.Math.TWO_PI);
          ctx.fill();
        } else {
          ctx.fillStyle = '#ef5350';
          ctx.beginPath();
          const rad = sh.def.shipClass === 'Frigate' ? 5.2 : sh.def.shipClass === 'Corvette' ? 3.8 : 2.7;
          ctx.arc(pt.x, pt.y, rad, 0, HB.Math.TWO_PI);
          ctx.fill();
        }

        if (world.lockedTarget && sh === world.lockedTarget) {
          ctx.strokeStyle = '#ff9c9a';
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 7.2, 0, HB.Math.TWO_PI);
          ctx.stroke();
        }
      }

      // 5. Player (bright white directional arrow at radar center)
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
  }

  HB.Renderer = Renderer;
})(window);
