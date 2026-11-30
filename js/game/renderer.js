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

      // Zoom-adaptive subtle world grid (scales smoothly from fighter to dreadnought zoom)
      this._drawAdaptiveWorldGrid(ctx, camera);

      // Effects underneath ships (shockwave rings)
      this._drawRings(ctx, world.effects.rings);

      // Projectiles & trails
      this._drawProjectiles(ctx, world.projectiles);

      // Ships (player & enemy)
      for (let i = 0; i < world.ships.length; i++) {
        const ship = world.ships[i];
        if (ship.alive) {
          this._drawShip(ctx, ship, camera);
        }
      }

      // Particles (sparks, thruster plumes, explosions)
      this._drawParticles(ctx, world.effects.particles);

      // Floating directional combat callouts
      this._drawCallouts(ctx, world.effects.callouts, camera);

      ctx.restore();

      // 4. Screen-space tactical overlays (off-screen target indicator, vignette)
      if (world.player && world.enemy && world.player.alive && world.enemy.alive) {
        this._drawOffscreenTargetIndicator(ctx, world.player, world.enemy, camera);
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
     * Dynamically cross-fades power-of-4 grid levels (160, 640, 2560, 10240)
     * so zooming out to 0.10x (Dreadnought/Planetary scale) stays crystal clear.
     */
    _drawAdaptiveWorldGrid(ctx, camera) {
      const bounds = camera.getVisibleWorldBounds(120);
      const scales = [160, 640, 2560, 10240];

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

    _drawShip(ctx, ship, camera) {
      const b = ship.body;
      const scale = ship.def.scale;
      const frontHalf = ship.def.frontArcHalfAngle;
      const rearStart = ship.def.rearArcStartAngle;

      ctx.save();
      ctx.translate(b.x, b.y);

      // 1. Subtle player momentum/velocity vector indicator (shows real drift!)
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
      }

      ctx.rotate(b.angle);

      // 2. Subtle tactical directional arc cues (shows Front shield arc & Rear vulnerable cone)
      const cueR = ship.def.shieldRadius;
      ctx.save();
      // Faint Front Shield coverage guide
      ctx.strokeStyle = ship.shieldActive
        ? 'rgba(76, 201, 240, 0.22)'
        : ship.isPlayer
          ? 'rgba(148, 175, 206, 0.14)'
          : 'rgba(239, 83, 80, 0.13)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(0, 0, cueR, -frontHalf, frontHalf);
      ctx.stroke();

      // Faint Rear vulnerable stern arc bracket (especially useful on enemy ship!)
      ctx.strokeStyle = ship.isPlayer
        ? 'rgba(255, 112, 67, 0.14)'
        : 'rgba(255, 112, 67, 0.28)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, b.radius + 7, rearStart, HB.Math.TWO_PI - rearStart);
      ctx.stroke();
      ctx.restore();

      // 3. Main Thruster Flame Glow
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
        // Subtle retro brake jets on forward shoulders
        ctx.fillStyle = 'rgba(230, 240, 255, 0.65)';
        ctx.fillRect(14 * scale, -13 * scale, 5 * scale, 2.2 * scale);
        ctx.fillRect(14 * scale, 10.8 * scale, 5 * scale, 2.2 * scale);
      }

      // 4. Crisp Geometric Warship Fighter Hull (Armored Prow + Swept Flank Wings + Stern Engine)
      const isFlashing = ship.hitFlashTimer > 0;
      const hullFill = isFlashing ? '#ffffff' : '#1b2638';
      const hullStroke = isFlashing ? '#ffffff' : ship.colors.hull;
      const trimColor = isFlashing ? '#ffffff' : ship.colors.trim;

      // Swept flank wings (Side vulnerable zone silhouette)
      ctx.fillStyle = hullFill;
      ctx.strokeStyle = hullStroke;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(26 * scale, 0); // Armored nose prow
      ctx.lineTo(10 * scale, 8 * scale);
      ctx.lineTo(-4 * scale, 21 * scale); // Starboard wingtip
      ctx.lineTo(-17 * scale, 17 * scale);
      ctx.lineTo(-13 * scale, 7 * scale);
      ctx.lineTo(-20 * scale, 5 * scale); // Stern engine housing
      ctx.lineTo(-20 * scale, -5 * scale);
      ctx.lineTo(-13 * scale, -7 * scale);
      ctx.lineTo(-17 * scale, -17 * scale);
      ctx.lineTo(-4 * scale, -21 * scale); // Port wingtip
      ctx.lineTo(10 * scale, -8 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Armored prow chevron & wing gun pods
      ctx.fillStyle = trimColor;
      ctx.beginPath();
      ctx.moveTo(25 * scale, 0);
      ctx.lineTo(9 * scale, 5.5 * scale);
      ctx.lineTo(13 * scale, 0);
      ctx.lineTo(9 * scale, -5.5 * scale);
      ctx.closePath();
      ctx.fill();

      // Twin wing weapon emitters
      ctx.fillStyle = '#9bb0ca';
      ctx.fillRect(11 * scale, -12.5 * scale, 8 * scale, 2.5 * scale);
      ctx.fillRect(11 * scale, 10 * scale, 8 * scale, 2.5 * scale);

      // Cockpit canopy slit
      ctx.fillStyle = isFlashing ? '#ffffff' : '#0a1220';
      ctx.beginPath();
      ctx.moveTo(9 * scale, 0);
      ctx.lineTo(1 * scale, 3.2 * scale);
      ctx.lineTo(-4 * scale, 0);
      ctx.lineTo(1 * scale, -3.2 * scale);
      ctx.closePath();
      ctx.fill();

      // Exposed Stern Reactor Core (visual hint for Rear 1.75x critical arc)
      ctx.fillStyle = '#ff8a4c';
      ctx.fillRect(-20.5 * scale, -3.5 * scale, 3 * scale, 7 * scale);

      // 5. Active Front Shield Arc (Q-Shield)
      if (ship.shieldActive) {
        const sr = ship.def.shieldRadius;
        const shieldColor = ship.colors.shield;

        // Soft outer energy halo
        ctx.save();
        ctx.strokeStyle = shieldColor;
        ctx.globalAlpha = 0.25;
        ctx.lineWidth = 9;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, sr, -frontHalf, frontHalf);
        ctx.stroke();

        // Crisp core barrier arc
        ctx.globalAlpha = 0.92;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, sr, -frontHalf, frontHalf);
        ctx.stroke();

        // Inner energy lattice arc
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = '#e8fbff';
        ctx.beginPath();
        ctx.arc(0, 0, sr - 3.5, -frontHalf * 0.92, frontHalf * 0.92);
        ctx.stroke();

        // Impact ripples where shots struck the shield
        for (let i = 0; i < ship.shieldImpactRipples.length; i++) {
          const rip = ship.shieldImpactRipples[i];
          const progress = 1 - rip.life / rip.maxLife;
          const span = 0.22 + progress * 0.35;
          const aStart = HB.Math.clamp(rip.localAngle - span, -frontHalf, frontHalf);
          const aEnd = HB.Math.clamp(rip.localAngle + span, -frontHalf, frontHalf);
          ctx.globalAlpha = (1 - progress) * 0.95;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 4.5 * (1 - progress * 0.5);
          ctx.beginPath();
          ctx.arc(0, 0, sr + progress * 3, aStart, aEnd);
          ctx.stroke();
        }
        ctx.restore();
      } else if (ship.shieldOverloadTimer > 0) {
        // Flickering broken-arc warning when shield is overloaded
        if (Math.floor(ship.shieldOverloadTimer * 14) % 2 === 0) {
          ctx.save();
          ctx.strokeStyle = 'rgba(239, 83, 80, 0.55)';
          ctx.lineWidth = 1.8;
          ctx.setLineDash([5, 6]);
          ctx.beginPath();
          ctx.arc(0, 0, ship.def.shieldRadius, -frontHalf, frontHalf);
          ctx.stroke();
          ctx.restore();
        }
      }

      // 5b. Active Weapon Charge Telegraph (e.g., MK-I Railgun aiming laser + converging core)
      if (ship.weaponCharge) {
        const pct = HB.Math.clamp(ship.weaponCharge.elapsed / ship.weaponCharge.duration, 0, 1);
        const noseX = 26 * scale;
        const beamLen = ship.weaponCharge.weaponDef.range * 0.72;
        const beamColor = ship.isPlayer ? '184, 236, 255' : '255, 132, 118';

        ctx.save();
        // Readable converging aiming sightline so opponent can angle Q-shield or dodge!
        ctx.strokeStyle = `rgba(${beamColor}, ${(0.18 + pct * 0.58).toFixed(3)})`;
        ctx.lineWidth = (2.6 - pct * 1.4) / Math.max(camera.zoom, 0.45);
        ctx.setLineDash([10, 7]);
        ctx.beginPath();
        ctx.moveTo(noseX, 0);
        ctx.lineTo(noseX + beamLen, 0);
        ctx.stroke();
        ctx.setLineDash([]);

        // Converging magnetic charge ring + bright core at barrel muzzle
        const ringR = (16 - pct * 11) * scale;
        ctx.strokeStyle = `rgba(${beamColor}, ${(0.35 + pct * 0.65).toFixed(3)})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(noseX, 0, Math.max(2, ringR), 0, HB.Math.TWO_PI);
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = 0.45 + pct * 0.55;
        ctx.beginPath();
        ctx.arc(noseX, 0, (2.2 + pct * 4.2) * scale, 0, HB.Math.TWO_PI);
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();

      // 6. Compact world-space Hull & Energy bar above Enemy ship (and scale-independent readability)
      if (!ship.isPlayer) {
        this._drawWorldMiniBars(ctx, ship, camera);
      }
    }

    _drawWorldMiniBars(ctx, ship, camera) {
      const invZoom = 1 / Math.max(camera.zoom, 0.32);
      const barW = 46 * invZoom;
      const barH = 4 * invZoom;
      const yOffset = -(ship.def.shieldRadius + 16 * invZoom);
      const x = ship.body.x - barW * 0.5;
      const y = ship.body.y + yOffset;

      ctx.save();
      // Hull track
      ctx.fillStyle = 'rgba(7, 11, 18, 0.78)';
      ctx.fillRect(x - 1 * invZoom, y - 1 * invZoom, barW + 2 * invZoom, barH + 5 * invZoom);

      const hullPct = HB.Math.clamp(ship.hull / ship.maxHull, 0, 1);
      ctx.fillStyle = '#ef5350';
      ctx.fillRect(x, y, barW * hullPct, barH);

      // Energy thin bar directly below
      const energyPct = HB.Math.clamp(ship.energy / ship.maxEnergy, 0, 1);
      ctx.fillStyle = ship.shieldOverloadTimer > 0 ? '#ef5350' : '#f4b942';
      ctx.fillRect(x, y + barH + 1 * invZoom, barW * energyPct, 2 * invZoom);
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
            // Iconic Robotech swirling tapered silver-white contrail ribbon
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            const total = p.trail.length;
            for (let t = 1; t < total; t++) {
              const frac = t / total;
              ctx.strokeStyle = `rgba(216, 232, 248, ${(frac * 0.52).toFixed(3)})`;
              ctx.lineWidth = 1.0 + frac * 2.6;
              ctx.beginPath();
              ctx.moveTo(p.trail[t - 1].x, p.trail[t - 1].y);
              ctx.lineTo(p.trail[t].x, p.trail[t].y);
              ctx.stroke();
            }
            ctx.strokeStyle = w.glowColor;
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.moveTo(p.trail[total - 1].x, p.trail[total - 1].y);
            ctx.lineTo(p.x, p.y);
            ctx.stroke();
          } else if (w.trailStyle === 'rocket') {
            // Heavy flaming wake only once Stage-2 booster ignites
            ctx.strokeStyle = p.ignited ? 'rgba(255, 134, 58, 0.55)' : 'rgba(150, 168, 190, 0.25)';
            ctx.lineWidth = p.ignited ? 6.2 : 2.2;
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
        } else {
          // Sleek glowing plasma bolt
          ctx.fillStyle = w.glowColor;
          ctx.beginPath();
          ctx.ellipse(0, 0, w.projectileLength * 0.72, w.projectileRadius * 1.55, 0, 0, HB.Math.TWO_PI);
          ctx.fill();

          ctx.fillStyle = w.color;
          ctx.beginPath();
          ctx.ellipse(0, 0, w.projectileLength * 0.5, w.projectileRadius * 0.85, 0, 0, HB.Math.TWO_PI);
          ctx.fill();

          ctx.fillStyle = w.coreColor;
          ctx.beginPath();
          ctx.ellipse(1.5, 0, w.projectileLength * 0.28, w.projectileRadius * 0.42, 0, 0, HB.Math.TWO_PI);
          ctx.fill();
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

    /** Screen-edge directional chevron whenever enemy fighter leaves the viewport */
    _drawOffscreenTargetIndicator(ctx, player, enemy, camera) {
      const screenPos = camera.worldToScreen(enemy.body.x, enemy.body.y);
      const margin = 44;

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
        HB.Math.dist(player.body.x, player.body.y, enemy.body.x, enemy.body.y)
      );

      ctx.save();
      ctx.translate(ix, iy);

      // Directional chevron
      ctx.save();
      ctx.rotate(angle);
      ctx.fillStyle = '#ef5350';
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.lineTo(-7, 7);
      ctx.lineTo(-3, 0);
      ctx.lineTo(-7, -7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Distance tag
      ctx.font = '700 10px ui-monospace, Menlo, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#e7eef7';
      ctx.fillText(`${distance}m`, 0, 20);
      ctx.restore();
    }
  }

  HB.Renderer = Renderer;
})(window);
