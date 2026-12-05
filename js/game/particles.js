(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  /**
   * Lightweight visual effects manager:
   * - Exhaust/thruster/hit sparks/debris particles
   * - Expanding impact/explosion shockwave rings
   * - Crisp floating combat callouts (SHIELD, RESISTED, SHIELD BREAK!, hull damage)
   */
  class EffectsManager {
    constructor() {
      this.particles = [];
      this.rings = [];
      this.callouts = [];
      this.lightningBolts = [];
      this.coneWaves = [];
      this.flashLances = [];
      this.maxParticles = 760;
    }

    clear() {
      this.particles.length = 0;
      this.rings.length = 0;
      this.callouts.length = 0;
      this.lightningBolts.length = 0;
      this.coneWaves.length = 0;
      this.flashLances.length = 0;
    }

    spawnParticle(opts) {
      if (this.particles.length >= this.maxParticles) {
        this.particles.shift();
      }
      this.particles.push({
        x: opts.x,
        y: opts.y,
        vx: opts.vx || 0,
        vy: opts.vy || 0,
        drag: opts.drag !== undefined ? opts.drag : 1.8,
        size: opts.size || 2.5,
        endSize: opts.endSize !== undefined ? opts.endSize : 0.4,
        life: opts.life || 0.4,
        maxLife: opts.life || 0.4,
        color: opts.color || '#ffffff',
        alpha: opts.alpha !== undefined ? opts.alpha : 1,
        shape: opts.shape || 'circle'
      });
    }

    spawnRing(x, y, startRadius, endRadius, color, life, lineWidth) {
      this.rings.push({
        x,
        y,
        startRadius,
        endRadius,
        color,
        life,
        maxLife: life,
        lineWidth: lineWidth || 2
      });
    }

    spawnCallout(x, y, text, color, scale) {
      this.callouts.push({
        x: x + HB.Math.randRange(-10, 10),
        y: y - 16,
        vy: -38,
        text,
        color: color || '#e7eef7',
        scale: scale || 1,
        life: 0.95,
        maxLife: 0.95
      });
    }

    spawnThrusterPlume(x, y, backAngle, shipVx, shipVy, isBoosting, accentColor) {
      const spread = isBoosting ? 0.28 : 0.18;
      const angle = backAngle + HB.Math.randRange(-spread, spread);
      const speed = isBoosting ? HB.Math.randRange(160, 290) : HB.Math.randRange(80, 160);
      this.spawnParticle({
        x,
        y,
        vx: shipVx * 0.35 + Math.cos(angle) * speed,
        vy: shipVy * 0.35 + Math.sin(angle) * speed,
        drag: 2.6,
        size: isBoosting ? HB.Math.randRange(3.5, 6.2) : HB.Math.randRange(2.2, 4.0),
        endSize: 0.5,
        life: isBoosting ? HB.Math.randRange(0.22, 0.38) : HB.Math.randRange(0.14, 0.26),
        color: isBoosting ? '#ffd166' : accentColor || '#4cc9f0',
        alpha: isBoosting ? 0.92 : 0.72
      });
    }

    spawnRocketIgnitionFlash(x, y, backAngle) {
      this.spawnRing(x, y, 4, 28, '#ff8a3d', 0.24, 2.4);
      for (let i = 0; i < 12; i++) {
        const a = backAngle + HB.Math.randRange(-0.55, 0.55);
        const spd = HB.Math.randRange(90, 240);
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 3.4,
          size: HB.Math.randRange(2.5, 5.2),
          endSize: 0.6,
          life: HB.Math.randRange(0.18, 0.34),
          color: i % 3 === 0 ? '#fff4c2' : '#ff6b35',
          alpha: 0.95
        });
      }
    }

    spawnRocketTrail(x, y, backAngle, ignited) {
      const a = backAngle + HB.Math.randRange(-0.22, 0.22);
      if (!ignited) {
        // Subtle cold-launch drift puff before Stage-2 ignition
        const spd = HB.Math.randRange(15, 40);
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 1.8,
          size: HB.Math.randRange(2.0, 3.2),
          endSize: 5.0,
          life: HB.Math.randRange(0.22, 0.34),
          color: '#8899ad',
          alpha: 0.28
        });
        return;
      }

      const spd = HB.Math.randRange(65, 140);
      // Blazing fiery booster core
      this.spawnParticle({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        drag: 2.6,
        size: HB.Math.randRange(3.2, 5.2),
        endSize: 0.8,
        life: HB.Math.randRange(0.16, 0.28),
        color: Math.random() < 0.35 ? '#fff1b5' : '#ff7b3a',
        alpha: 0.92
      });
      // Thick billowing military smoke plume
      this.spawnParticle({
        x,
        y,
        vx: Math.cos(a) * (spd * 0.45),
        vy: Math.sin(a) * (spd * 0.45),
        drag: 1.35,
        size: HB.Math.randRange(4.4, 6.8),
        endSize: 12.5,
        life: HB.Math.randRange(0.45, 0.78),
        color: '#6e7e94',
        alpha: 0.36
      });
    }

    spawnSwarmContrail(x, y, backAngle, accentColor) {
      const a = backAngle + HB.Math.randRange(-0.15, 0.15);
      const spd = HB.Math.randRange(16, 48);
      // Tiny crisp thruster spark
      this.spawnParticle({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        drag: 2.2,
        size: HB.Math.randRange(1.6, 2.5),
        endSize: 0.4,
        life: HB.Math.randRange(0.14, 0.24),
        color: accentColor || '#52e5b7',
        alpha: 0.85
      });
      // Long lingering pale-silver Robotech smoke puff
      this.spawnParticle({
        x,
        y,
        vx: Math.cos(a) * (spd * 0.32),
        vy: Math.sin(a) * (spd * 0.32),
        drag: 1.2,
        size: HB.Math.randRange(2.2, 3.4),
        endSize: 6.2,
        life: HB.Math.randRange(0.55, 0.88),
        color: '#b8c8dc',
        alpha: 0.3
      });
    }

    spawnInterceptPop(x, y, accentColor) {
      const popColor = accentColor || '#ffd166';
      this.spawnRing(x, y, 4, 26, popColor, 0.22, 2.2);
      for (let i = 0; i < 10; i++) {
        const a = Math.random() * HB.Math.TWO_PI;
        const spd = HB.Math.randRange(50, 175);
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 3.2,
          size: HB.Math.randRange(2.0, 3.8),
          endSize: 0.4,
          life: HB.Math.randRange(0.18, 0.34),
          color: i % 2 === 0 ? '#fff5d6' : popColor,
          alpha: 0.95
        });
      }
    }

    spawnMuzzleFlash(x, y, angle, color, size) {
      const count = 4;
      for (let i = 0; i < count; i++) {
        const a = angle + HB.Math.randRange(-0.4, 0.4);
        const spd = HB.Math.randRange(70, 180);
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 6.0,
          size: size * HB.Math.randRange(0.25, 0.48),
          endSize: 0.3,
          life: HB.Math.randRange(0.08, 0.16),
          color,
          alpha: 0.9
        });
      }
    }

    spawnBallisticMuzzle(x, y, angle, shipVx, shipVy, sideSign) {
      // Crisp white-hot muzzle flash + brass sparks
      for (let i = 0; i < 3; i++) {
        const a = angle + HB.Math.randRange(-0.32, 0.32);
        const spd = HB.Math.randRange(90, 210);
        this.spawnParticle({
          x,
          y,
          vx: shipVx * 0.2 + Math.cos(a) * spd,
          vy: shipVy * 0.2 + Math.sin(a) * spd,
          drag: 7.5,
          size: HB.Math.randRange(1.8, 3.4),
          endSize: 0.3,
          life: HB.Math.randRange(0.05, 0.1),
          color: i === 0 ? '#fff9e0' : '#ffb84d',
          alpha: 0.95
        });
      }
      // Subtle ejected brass casing glint drifting laterally off the wing pod
      const ejectAngle = angle + (sideSign || 1) * HB.Math.randRange(1.45, 2.05);
      const ejectSpd = HB.Math.randRange(42, 78);
      this.spawnParticle({
        x,
        y,
        vx: shipVx * 0.55 + Math.cos(ejectAngle) * ejectSpd,
        vy: shipVy * 0.55 + Math.sin(ejectAngle) * ejectSpd,
        drag: 1.4,
        size: 1.7,
        endSize: 1.2,
        life: HB.Math.randRange(0.24, 0.42),
        color: '#e6c278',
        alpha: 0.72
      });
    }

    /**
     * Distinct Front Shield impact visuals:
     * - resisted = true (Kinetic/Explosive 0.75x): muted steel-amber tangential glancing ricochet sparks
     * - resisted = false (Energy 1.5x): bright electric cyan/white crackling plasma flare
     */
    spawnShieldDeflect(x, y, normalAngle, resisted, shieldColor, ringRadius) {
      if (resisted) {
        for (let i = 0; i < 8; i++) {
          // Glancing tangential bounce off the electromagnetic repulsor arc
          const side = i % 2 === 0 ? 1 : -1;
          const a = normalAngle + side * HB.Math.randRange(0.85, 1.45);
          const spd = HB.Math.randRange(95, 225);
          this.spawnParticle({
            x,
            y,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            drag: 3.8,
            size: HB.Math.randRange(1.6, 3.0),
            endSize: 0.3,
            life: HB.Math.randRange(0.14, 0.28),
            color: i % 3 === 0 ? '#d8c39e' : '#9fb1c6',
            alpha: 0.85
          });
        }
        if (ringRadius > 0) {
          this.spawnRing(x, y, 3, Math.max(14, ringRadius * 0.75), '#baa684', 0.2, 1.5);
        }
      } else {
        // High-energy resonant shield destabilization flare (1.5x)
        for (let i = 0; i < 12; i++) {
          const a = normalAngle + HB.Math.randRange(-1.15, 1.15);
          const spd = HB.Math.randRange(80, 265);
          this.spawnParticle({
            x,
            y,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            drag: 2.9,
            size: HB.Math.randRange(2.0, 4.2),
            endSize: 0.4,
            life: HB.Math.randRange(0.18, 0.38),
            color: i % 3 === 0 ? '#ffffff' : shieldColor || '#5ce1ff',
            alpha: 0.96
          });
        }
        if (ringRadius > 0) {
          this.spawnRing(x, y, 4, ringRadius + 6, '#7be0ff', 0.24, 2.4);
        }
      }
    }

    spawnBeamSizzle(x, y, normalAngle, color) {
      for (let i = 0; i < 3; i++) {
        const a = normalAngle + HB.Math.randRange(-1.2, 1.2);
        const spd = HB.Math.randRange(70, 210);
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 4.5,
          size: HB.Math.randRange(1.5, 3.2),
          endSize: 0.3,
          life: HB.Math.randRange(0.09, 0.2),
          color: i === 0 ? '#ffffff' : color || '#38c6ff',
          alpha: 0.95
        });
      }
    }

    /**
     * Spawn a brief jagged electric lightning bolt with forked tendrils (Arc Emitter).
     */
    spawnLightningBolt(x1, y1, x2, y2, color, coreColor, life, width, isChain) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const nx = -dy / dist;
      const ny = dx / dist;
      const segments = HB.Math.clamp(Math.round(dist / 26), 5, 12);
      const jitterMag = isChain ? Math.min(18, dist * 0.14) : Math.min(24, dist * 0.12);

      const points = [{ x: x1, y: y1 }];
      for (let i = 1; i < segments; i++) {
        const t = i / segments;
        const envelope = Math.sin(t * Math.PI);
        const offset = HB.Math.randRange(-jitterMag, jitterMag) * (0.45 + 0.55 * envelope);
        points.push({
          x: x1 + dx * t + nx * offset,
          y: y1 + dy * t + ny * offset
        });
      }
      points.push({ x: x2, y: y2 });

      // Forked side tendrils for crisp electric readability (heavier Multi-Arc gets richer branching)
      const forks = [];
      const isHeavy = (width || 0) >= 3.3;
      const forkCount = isHeavy ? (isChain ? 2 : 3) : isChain ? 1 : 2;
      for (let f = 0; f < forkCount; f++) {
        if (points.length < 4) break;
        const startIdx = Math.floor(HB.Math.randRange(1, points.length - 2));
        const origin = points[startIdx];
        const baseAngle = Math.atan2(dy, dx) + (f % 2 === 0 ? 1 : -1) * HB.Math.randRange(0.4, 0.98);
        const forkLen = HB.Math.randRange(isHeavy ? 24 : 18, Math.min(isHeavy ? 64 : 48, dist * 0.32));
        const midX = origin.x + Math.cos(baseAngle) * forkLen * 0.5 + HB.Math.randRange(-7, 7);
        const midY = origin.y + Math.sin(baseAngle) * forkLen * 0.5 + HB.Math.randRange(-7, 7);
        const endX = origin.x + Math.cos(baseAngle) * forkLen;
        const endY = origin.y + Math.sin(baseAngle) * forkLen;
        forks.push([origin, { x: midX, y: midY }, { x: endX, y: endY }]);
      }

      if (isHeavy) {
        for (let sp = 0; sp < 5; sp++) {
          const a = Math.random() * HB.Math.TWO_PI;
          const spd = HB.Math.randRange(65, 195);
          this.spawnParticle({
            x: x2,
            y: y2,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            drag: 4.2,
            size: HB.Math.randRange(1.8, 3.6),
            endSize: 0.3,
            life: HB.Math.randRange(0.14, 0.28),
            color: sp % 2 === 0 ? '#ffffff' : color || '#8f6bff',
            alpha: 0.95
          });
        }
      }

      this.lightningBolts.push({
        points,
        forks,
        color: color || '#9b7bff',
        coreColor: coreColor || '#f2f6ff',
        life: life || 0.15,
        maxLife: life || 0.15,
        width: width || (isChain ? 2.1 : 2.8)
      });
    }

    spawnHitBurst(x, y, normalAngle, color, count, ringRadius) {
      for (let i = 0; i < count; i++) {
        const a = normalAngle + HB.Math.randRange(-1.1, 1.1);
        const spd = HB.Math.randRange(75, 250);
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 3.0,
          size: HB.Math.randRange(2.0, 4.2),
          endSize: 0.4,
          life: HB.Math.randRange(0.2, 0.48),
          color,
          alpha: 0.95
        });
      }
      if (ringRadius > 0) {
        this.spawnRing(x, y, 4, ringRadius, color, 0.26, 2.2);
      }
    }

    spawnShipExplosion(x, y, primaryColor, shipScale) {
      const sc = HB.Math.clamp(shipScale || 1.0, 1.0, 6.0);
      const radMult = 1 + (sc - 1) * 0.42; // 1.0x Fighter, 1.84x Corvette, 3.1x Frigate
      const count = Math.round(46 + (sc - 1) * 14);

      this.spawnRing(x, y, 10 * radMult, 110 * radMult, '#ffd166', 0.55 + (sc - 1) * 0.06, 3.5 + (sc - 1) * 0.45);
      this.spawnRing(x, y, 6 * radMult, 75 * radMult, primaryColor || '#ef5350', 0.42 + (sc - 1) * 0.05, 2.5 + (sc - 1) * 0.35);
      if (sc >= 3.0) {
        this.spawnRing(x, y, 16 * radMult, 148 * radMult, '#fff5d6', 0.72, 4.2);
      }

      const colors = ['#fff3c4', '#ffb74d', '#ff7043', primaryColor || '#ef5350', '#98abc4'];
      const spread = 8 * radMult;
      for (let i = 0; i < count; i++) {
        const a = Math.random() * HB.Math.TWO_PI;
        const spd = HB.Math.randRange(45, 340) * (1 + (sc - 1) * 0.14);
        this.spawnParticle({
          x: x + HB.Math.randRange(-spread, spread),
          y: y + HB.Math.randRange(-spread, spread),
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: HB.Math.randRange(1.0, 2.2),
          size: HB.Math.randRange(2.5, 7.5) * (1 + (sc - 1) * 0.16),
          endSize: 0.6,
          life: HB.Math.randRange(0.45, 1.15) * (1 + (sc - 1) * 0.12),
          color: colors[i % colors.length],
          alpha: 0.95
        });
      }
    }

    spawnShrapnelMuzzle(x, y, angle, coneHalfAngle) {
      const half = coneHalfAngle || 0.34;
      this.spawnRing(x, y, 4, 24, '#ffd27d', 0.14, 2.2);
      for (let i = 0; i < 14; i++) {
        const a = angle + HB.Math.randRange(-half * 1.05, half * 1.05);
        const spd = HB.Math.randRange(130, 340);
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 7.2,
          size: HB.Math.randRange(2.0, 4.4),
          endSize: 0.3,
          life: HB.Math.randRange(0.07, 0.16),
          color: i % 3 === 0 ? '#fff9e0' : i % 2 === 0 ? '#ffaa44' : '#ff7b38',
          alpha: 0.96
        });
      }
    }

    spawnConeWave(x, y, angle, halfAngle, range, color, coreColor, life) {
      const dur = life || 0.24;
      this.coneWaves.push({
        x,
        y,
        angle,
        halfAngle,
        range,
        color: color || '#48d6ff',
        coreColor: coreColor || '#ebfcff',
        life: dur,
        maxLife: dur
      });

      // Shimmering electromagnetic spark spray along the forward wave cone
      for (let i = 0; i < 14; i++) {
        const a = angle + HB.Math.randRange(-halfAngle, halfAngle);
        const spd = HB.Math.randRange(180, 420);
        this.spawnParticle({
          x: x + Math.cos(a) * 14,
          y: y + Math.sin(a) * 14,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 3.4,
          size: HB.Math.randRange(1.8, 3.6),
          endSize: 0.3,
          life: HB.Math.randRange(0.16, 0.32),
          color: i % 3 === 0 ? '#ffffff' : color || '#48d6ff',
          alpha: 0.9
        });
      }
    }

    spawnOrbWake(x, y, color, radius) {
      const r = radius || 15;
      const a = Math.random() * HB.Math.TWO_PI;
      const offsetR = HB.Math.randRange(0, r * 0.65);
      const spd = HB.Math.randRange(12, 42);
      this.spawnParticle({
        x: x + Math.cos(a) * offsetR,
        y: y + Math.sin(a) * offsetR,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        drag: 2.2,
        size: HB.Math.randRange(2.2, 4.4),
        endSize: 0.4,
        life: HB.Math.randRange(0.24, 0.46),
        color: Math.random() < 0.3 ? '#e8fdff' : color || '#2be4ff',
        alpha: 0.72
      });
    }

    spawnPlasmaOrbBurst(x, y, splashRadius, color) {
      const r = splashRadius || 56;
      const c = color || '#2be4ff';
      this.spawnRing(x, y, 8, r, c, 0.34, 3.2);
      this.spawnRing(x, y, 4, r * 0.62, '#ffffff', 0.22, 2.0);
      for (let i = 0; i < 20; i++) {
        const a = Math.random() * HB.Math.TWO_PI;
        const spd = HB.Math.randRange(65, 270);
        this.spawnParticle({
          x: x + HB.Math.randRange(-6, 6),
          y: y + HB.Math.randRange(-6, 6),
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 3.0,
          size: HB.Math.randRange(2.4, 5.4),
          endSize: 0.4,
          life: HB.Math.randRange(0.22, 0.48),
          color: i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? c : '#7ef0ff',
          alpha: 0.95
        });
      }
    }

    spawnMineExplosion(x, y, splashRadius) {
      const r = splashRadius || 72;
      this.spawnRing(x, y, 8, r, '#ff7b38', 0.38, 3.6);
      this.spawnRing(x, y, 5, r * 0.58, '#fff0b8', 0.24, 2.2);
      const colors = ['#fff5cc', '#ffb84d', '#ff7b38', '#ef5350', '#8b99ac'];
      for (let i = 0; i < 24; i++) {
        const a = Math.random() * HB.Math.TWO_PI;
        const spd = HB.Math.randRange(60, 290);
        this.spawnParticle({
          x: x + HB.Math.randRange(-5, 5),
          y: y + HB.Math.randRange(-5, 5),
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: HB.Math.randRange(2.0, 3.6),
          size: HB.Math.randRange(2.2, 6.2),
          endSize: 0.5,
          life: HB.Math.randRange(0.26, 0.62),
          color: colors[i % colors.length],
          alpha: 0.95
        });
      }
    }

    spawnMineFizzle(x, y) {
      this.spawnRing(x, y, 4, 20, 'rgba(255, 168, 92, 0.72)', 0.22, 1.5);
      for (let i = 0; i < 7; i++) {
        const a = Math.random() * HB.Math.TWO_PI;
        const spd = HB.Math.randRange(24, 92);
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 3.4,
          size: HB.Math.randRange(1.6, 3.0),
          endSize: 0.3,
          life: HB.Math.randRange(0.16, 0.3),
          color: i % 2 === 0 ? '#ffd8a8' : '#ff8c42',
          alpha: 0.8
        });
      }
    }

    spawnFlakAirburst(x, y, splashRadius) {
      const r = splashRadius || 90;
      // Crisp bright detonation core ring + dark smoky perimeter ring
      this.spawnRing(x, y, 8, r, 'rgba(255, 168, 72, 0.9)', 0.34, 3.4);
      this.spawnRing(x, y, 4, r * 0.56, '#fff3d0', 0.18, 2.4);

      // Billowing dark-amber flak smoke cloud puffs
      for (let i = 0; i < 12; i++) {
        const a = Math.random() * HB.Math.TWO_PI;
        const distOff = HB.Math.randRange(0, r * 0.35);
        const spd = HB.Math.randRange(22, 95);
        this.spawnParticle({
          x: x + Math.cos(a) * distOff,
          y: y + Math.sin(a) * distOff,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 2.6,
          size: HB.Math.randRange(7, 13),
          endSize: HB.Math.randRange(14, 22),
          life: HB.Math.randRange(0.42, 0.72),
          color: i % 3 === 0 ? '#5b4c42' : '#3a3c44',
          alpha: 0.44
        });
      }

      // Radiating hot steel shrapnel streaks
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * HB.Math.TWO_PI + HB.Math.randRange(-0.14, 0.14);
        const spd = HB.Math.randRange(180, 390);
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 4.2,
          size: HB.Math.randRange(2.0, 3.8),
          endSize: 0.4,
          life: HB.Math.randRange(0.18, 0.36),
          color: i % 3 === 0 ? '#fff7dc' : i % 2 === 0 ? '#ffb14a' : '#ff7b38',
          alpha: 0.96
        });
      }
    }

    spawnVortexBloom(x, y, radius) {
      const r = radius || 145;
      this.spawnRing(x, y, r * 0.95, 16, '#9b7bff', 0.38, 3.2);
      this.spawnRing(x, y, 8, r * 0.72, 'rgba(176, 138, 255, 0.78)', 0.32, 2.2);
      for (let i = 0; i < 18; i++) {
        const a = Math.random() * HB.Math.TWO_PI;
        const startR = HB.Math.randRange(r * 0.35, r * 0.9);
        const px = x + Math.cos(a) * startR;
        const py = y + Math.sin(a) * startR;
        const spd = HB.Math.randRange(90, 210);
        this.spawnParticle({
          x: px,
          y: py,
          vx: -Math.cos(a) * spd + Math.sin(a) * spd * 0.45,
          vy: -Math.sin(a) * spd - Math.cos(a) * spd * 0.45,
          drag: 1.8,
          size: HB.Math.randRange(2.2, 4.4),
          endSize: 0.4,
          life: HB.Math.randRange(0.28, 0.56),
          color: i % 3 === 0 ? '#f0e8ff' : i % 2 === 0 ? '#9b7bff' : '#5ce1ff',
          alpha: 0.9
        });
      }
    }

    spawnTetherSnap(x, y) {
      this.spawnRing(x, y, 4, 28, '#9b7bff', 0.2, 2.0);
      for (let i = 0; i < 10; i++) {
        const a = Math.random() * HB.Math.TWO_PI;
        const spd = HB.Math.randRange(60, 180);
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 3.6,
          size: HB.Math.randRange(1.8, 3.4),
          endSize: 0.3,
          life: HB.Math.randRange(0.16, 0.3),
          color: i % 2 === 0 ? '#b8f4ff' : '#9b7bff',
          alpha: 0.92
        });
      }
    }

    spawnRockImpact(x, y, normalAngle, isMonolith) {
      const count = isMonolith ? 7 : 9;
      const colors = isMonolith
        ? ['#a8b6c7', '#6d7b8c', '#dce6f2']
        : ['#b8a58e', '#8e7d69', '#ffd18a'];
      for (let i = 0; i < count; i++) {
        const a = normalAngle + HB.Math.randRange(-1.15, 1.15);
        const spd = HB.Math.randRange(55, 195);
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 3.2,
          size: HB.Math.randRange(1.8, 3.8),
          endSize: 0.5,
          life: HB.Math.randRange(0.18, 0.42),
          color: colors[i % colors.length],
          alpha: 0.9
        });
      }
      this.spawnRing(x, y, 3, isMonolith ? 18 : 22, isMonolith ? '#8b99ac' : '#c9b498', 0.18, 1.6);
    }

    spawnAsteroidSplit(x, y, radius) {
      const r = radius || 80;
      this.spawnRing(x, y, 10, r * 1.45, '#d6bf9e', 0.45, 2.8);
      const colors = ['#c4b197', '#8f7f6b', '#6d6256', '#ffd28a', '#9eaab8'];
      for (let i = 0; i < 28; i++) {
        const a = Math.random() * HB.Math.TWO_PI;
        const spd = HB.Math.randRange(35, 210);
        const isDust = i % 3 === 0;
        this.spawnParticle({
          x: x + HB.Math.randRange(-r * 0.35, r * 0.35),
          y: y + HB.Math.randRange(-r * 0.35, r * 0.35),
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: isDust ? 1.4 : 2.1,
          size: isDust ? HB.Math.randRange(6, 12) : HB.Math.randRange(2.4, 5.2),
          endSize: isDust ? HB.Math.randRange(14, 22) : 0.6,
          life: isDust ? HB.Math.randRange(0.55, 1.05) : HB.Math.randRange(0.35, 0.72),
          color: colors[i % colors.length],
          alpha: isDust ? 0.38 : 0.92
        });
      }
    }

    spawnAsteroidShatter(x, y, radius) {
      const r = radius || 42;
      this.spawnRing(x, y, 6, r * 1.7, '#bda88e', 0.38, 2.2);
      const colors = ['#b4a28b', '#7f7160', '#5c544b', '#d9c6ab'];
      for (let i = 0; i < 22; i++) {
        const a = Math.random() * HB.Math.TWO_PI;
        const spd = HB.Math.randRange(30, 185);
        const isDust = i % 2 === 0;
        this.spawnParticle({
          x: x + HB.Math.randRange(-r * 0.3, r * 0.3),
          y: y + HB.Math.randRange(-r * 0.3, r * 0.3),
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: isDust ? 1.5 : 2.2,
          size: isDust ? HB.Math.randRange(5, 10) : HB.Math.randRange(2.0, 4.2),
          endSize: isDust ? HB.Math.randRange(12, 18) : 0.5,
          life: isDust ? HB.Math.randRange(0.5, 0.92) : HB.Math.randRange(0.32, 0.65),
          color: colors[i % colors.length],
          alpha: isDust ? 0.36 : 0.88
        });
      }
    }

    spawnDockWarpFlash(x, y) {
      this.spawnRing(x, y, 8, 92, '#52e5b7', 0.55, 3.2);
      this.spawnRing(x, y, 4, 56, '#d9fff3', 0.36, 2.0);
      for (let i = 0; i < 22; i++) {
        const a = Math.random() * HB.Math.TWO_PI;
        const spd = HB.Math.randRange(45, 220);
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 2.6,
          size: HB.Math.randRange(2.2, 4.8),
          endSize: 0.4,
          life: HB.Math.randRange(0.28, 0.62),
          color: i % 3 === 0 ? '#ffffff' : '#52e5b7',
          alpha: 0.94
        });
      }
    }

    /** Blinding cyan-white Tachyon Flash Lance with radial lens burst & lingering dissipation trail */
    spawnFlashLance(x1, y1, x2, y2, color, coreColor, life, width, hitType) {
      const dur = life || 0.28;
      this.flashLances.push({
        x1,
        y1,
        x2,
        y2,
        color: color || '#62e8ff',
        coreColor: coreColor || '#ffffff',
        life: dur,
        maxLife: dur,
        width: width || 9.0,
        hitType: hitType || 'none'
      });

      // Radial lens-burst ring at aperture
      this.spawnRing(x1, y1, 5, 42, '#9cf4ff', 0.22, 2.8);
      this.spawnRing(x1, y1, 3, 24, '#ffffff', 0.14, 2.0);
      const beamAngle = Math.atan2(y2 - y1, x2 - x1);
      for (let i = 0; i < 12; i++) {
        const a = beamAngle + HB.Math.randRange(-0.85, 0.85);
        const spd = HB.Math.randRange(80, 260);
        this.spawnParticle({
          x: x1,
          y: y1,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 4.5,
          size: HB.Math.randRange(2.0, 4.2),
          endSize: 0.3,
          life: HB.Math.randRange(0.14, 0.3),
          color: i % 2 === 0 ? '#ffffff' : color || '#62e8ff',
          alpha: 0.95
        });
      }

      // Impact radial lens burst when lance terminates on ship, shield, or rock
      if (hitType && hitType !== 'none') {
        this.spawnRing(x2, y2, 6, hitType === 'shield' ? 56 : 44, '#7beeff', 0.28, 3.2);
        this.spawnRing(x2, y2, 3, 28, '#ffffff', 0.16, 2.2);
        for (let i = 0; i < 16; i++) {
          const a = Math.random() * HB.Math.TWO_PI;
          const spd = HB.Math.randRange(75, 290);
          this.spawnParticle({
            x: x2,
            y: y2,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            drag: 3.4,
            size: HB.Math.randRange(2.0, 4.6),
            endSize: 0.3,
            life: HB.Math.randRange(0.18, 0.38),
            color: i % 3 === 0 ? '#ffffff' : '#62e8ff',
            alpha: 0.96
          });
        }
      }
    }

    /** Trailing glowing teal-cyan embers behind MK-II Plasma Mortar shell */
    spawnMortarEmber(x, y, backAngle, color) {
      const a = backAngle + HB.Math.randRange(-0.5, 0.5);
      const spd = HB.Math.randRange(24, 88);
      this.spawnParticle({
        x: x + HB.Math.randRange(-5, 5),
        y: y + HB.Math.randRange(-5, 5),
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        drag: 2.0,
        size: HB.Math.randRange(2.2, 4.6),
        endSize: 0.4,
        life: HB.Math.randRange(0.26, 0.5),
        color: Math.random() < 0.35 ? '#ebfffe' : color || '#22e3d0',
        alpha: 0.84
      });
    }

    /** Expanding double-ring cyan-teal shield-shock wave for MK-II Plasma Mortar (82m) */
    spawnPlasmaMortarBurst(x, y, splashRadius, color) {
      const r = splashRadius || 82;
      const c = color || '#22e3d0';
      this.spawnRing(x, y, 10, r, c, 0.42, 4.0);
      this.spawnRing(x, y, 6, r * 0.72, '#8ef8ff', 0.32, 2.8);
      this.spawnRing(x, y, 4, r * 0.42, '#ffffff', 0.2, 2.2);
      for (let i = 0; i < 28; i++) {
        const a = Math.random() * HB.Math.TWO_PI;
        const spd = HB.Math.randRange(70, 320);
        this.spawnParticle({
          x: x + HB.Math.randRange(-7, 7),
          y: y + HB.Math.randRange(-7, 7),
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 2.8,
          size: HB.Math.randRange(2.4, 5.8),
          endSize: 0.4,
          life: HB.Math.randRange(0.24, 0.54),
          color: i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? c : '#5ce1ff',
          alpha: 0.96
        });
      }
    }

    /** Hot amber-white spinning-barrel muzzle flash + heavy brass sparks for MK-II Heavy Rotary */
    spawnRotaryMuzzle(x, y, angle, shipVx, shipVy, sideSign, spoolLevel) {
      const sp = HB.Math.clamp(spoolLevel || 0, 0, 1);
      const count = sp > 0.5 ? 5 : 3;
      for (let i = 0; i < count; i++) {
        const a = angle + HB.Math.randRange(-0.42, 0.42);
        const spd = HB.Math.randRange(110, 260 + sp * 90);
        this.spawnParticle({
          x,
          y,
          vx: shipVx * 0.2 + Math.cos(a) * spd,
          vy: shipVy * 0.2 + Math.sin(a) * spd,
          drag: 7.0,
          size: HB.Math.randRange(2.2, 4.4 + sp * 1.4),
          endSize: 0.3,
          life: HB.Math.randRange(0.05, 0.11),
          color: i === 0 ? '#fff9e6' : i % 2 === 0 ? '#ff9e3b' : '#ff6b2b',
          alpha: 0.96
        });
      }
      // Heavy ejected brass casing glinting outward
      const ejectAngle = angle + (sideSign || 1) * HB.Math.randRange(1.4, 2.0);
      const ejectSpd = HB.Math.randRange(55, 105);
      this.spawnParticle({
        x,
        y,
        vx: shipVx * 0.5 + Math.cos(ejectAngle) * ejectSpd,
        vy: shipVy * 0.5 + Math.sin(ejectAngle) * ejectSpd,
        drag: 1.3,
        size: 2.2,
        endSize: 1.4,
        life: HB.Math.randRange(0.26, 0.45),
        color: '#f0cb78',
        alpha: 0.78
      });
    }

    /** Thick billowing booster plume for MK-II Siege Torpedo */
    spawnTorpedoTrail(x, y, backAngle, ignited) {
      const a = backAngle + HB.Math.randRange(-0.24, 0.24);
      if (!ignited) {
        const spd = HB.Math.randRange(16, 44);
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 1.6,
          size: HB.Math.randRange(3.2, 4.8),
          endSize: 7.5,
          life: HB.Math.randRange(0.28, 0.45),
          color: '#93a2b5',
          alpha: 0.34
        });
        return;
      }

      const spd = HB.Math.randRange(75, 165);
      this.spawnParticle({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        drag: 2.4,
        size: HB.Math.randRange(4.8, 7.2),
        endSize: 1.2,
        life: HB.Math.randRange(0.18, 0.32),
        color: Math.random() < 0.38 ? '#fff4c8' : '#ff662e',
        alpha: 0.95
      });
      this.spawnParticle({
        x,
        y,
        vx: Math.cos(a) * (spd * 0.4),
        vy: Math.sin(a) * (spd * 0.4),
        drag: 1.15,
        size: HB.Math.randRange(6.4, 9.6),
        endSize: 18.0,
        life: HB.Math.randRange(0.55, 0.96),
        color: '#677487',
        alpha: 0.42
      });
    }

    /** Massive fiery 112m seismic explosion for MK-II Siege Torpedo */
    spawnSiegeTorpedoExplosion(x, y, splashRadius) {
      const r = splashRadius || 112;
      this.spawnRing(x, y, 12, r, '#ff5232', 0.56, 4.8);
      this.spawnRing(x, y, 8, r * 0.72, '#ffb347', 0.42, 3.6);
      this.spawnRing(x, y, 5, r * 0.42, '#fff7d6', 0.26, 2.8);

      const colors = ['#fff8dc', '#ffd166', '#ff8c38', '#ff5232', '#6e7b8c'];
      for (let i = 0; i < 40; i++) {
        const a = Math.random() * HB.Math.TWO_PI;
        const isSmoke = i % 5 === 4;
        const spd = isSmoke ? HB.Math.randRange(28, 125) : HB.Math.randRange(80, 380);
        this.spawnParticle({
          x: x + HB.Math.randRange(-10, 10),
          y: y + HB.Math.randRange(-10, 10),
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: isSmoke ? 1.4 : HB.Math.randRange(1.8, 3.2),
          size: isSmoke ? HB.Math.randRange(9, 15) : HB.Math.randRange(3.2, 7.8),
          endSize: isSmoke ? HB.Math.randRange(20, 28) : 0.6,
          life: isSmoke ? HB.Math.randRange(0.6, 1.05) : HB.Math.randRange(0.32, 0.78),
          color: colors[i % colors.length],
          alpha: isSmoke ? 0.44 : 0.96
        });
      }
    }

    /** Crisp white-orange smoke ribbon exhaust for MK-II MLRS Barrage */
    spawnMlrsTrail(x, y, backAngle, ignited) {
      const a = backAngle + HB.Math.randRange(-0.18, 0.18);
      const spd = ignited ? HB.Math.randRange(55, 115) : HB.Math.randRange(16, 36);
      if (ignited) {
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 2.8,
          size: HB.Math.randRange(2.4, 3.8),
          endSize: 0.6,
          life: HB.Math.randRange(0.14, 0.24),
          color: Math.random() < 0.4 ? '#fff5d4' : '#ff7a33',
          alpha: 0.92
        });
      }
      this.spawnParticle({
        x,
        y,
        vx: Math.cos(a) * (spd * 0.35),
        vy: Math.sin(a) * (spd * 0.35),
        drag: 1.25,
        size: HB.Math.randRange(3.2, 5.2),
        endSize: 10.5,
        life: HB.Math.randRange(0.45, 0.8),
        color: '#c2ccd8',
        alpha: ignited ? 0.34 : 0.24
      });
    }

    /** Snappy fiery 42m corridor explosion for MK-II MLRS Barrage */
    spawnMlrsExplosion(x, y, splashRadius) {
      const r = splashRadius || 42;
      this.spawnRing(x, y, 5, r, '#ff7a33', 0.28, 2.8);
      this.spawnRing(x, y, 3, r * 0.56, '#fff4cc', 0.18, 1.8);
      const colors = ['#fff5d4', '#ffb84d', '#ff7a33', '#ef5350', '#7e8b9c'];
      for (let i = 0; i < 14; i++) {
        const a = Math.random() * HB.Math.TWO_PI;
        const spd = HB.Math.randRange(45, 220);
        this.spawnParticle({
          x: x + HB.Math.randRange(-4, 4),
          y: y + HB.Math.randRange(-4, 4),
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 2.9,
          size: HB.Math.randRange(2.0, 4.8),
          endSize: 0.5,
          life: HB.Math.randRange(0.2, 0.46),
          color: colors[i % colors.length],
          alpha: 0.94
        });
      }
    }

    /** Fiery orange-white re-entry plasma streaks peeling off a ship's velocity leading edge inside upper atmosphere */
    spawnReentryStreak(x, y, velAngle, shipVx, shipVy, shipRadius, intensity) {
      const inten = HB.Math.clamp(intensity || 0.5, 0.1, 1);
      const rad = shipRadius || 24;
      const fwdX = Math.cos(velAngle);
      const fwdY = Math.sin(velAngle);
      const perpX = -fwdY;
      const perpY = fwdX;
      const count = inten > 0.65 ? 3 : 2;
      for (let i = 0; i < count; i++) {
        const sideOff = HB.Math.randRange(-rad * 0.82, rad * 0.82);
        const leadOff = rad * (0.45 + Math.random() * 0.45);
        const px = x + fwdX * leadOff + perpX * sideOff;
        const py = y + fwdY * leadOff + perpY * sideOff;
        const backAng = velAngle + Math.PI + HB.Math.randRange(-0.26, 0.26);
        const spd = HB.Math.randRange(120, 260) * (0.7 + inten * 0.5);
        this.spawnParticle({
          x: px,
          y: py,
          vx: shipVx * 0.25 + Math.cos(backAng) * spd,
          vy: shipVy * 0.25 + Math.sin(backAng) * spd,
          drag: 2.2,
          size: HB.Math.randRange(2.2, 4.6) * (0.75 + inten * 0.45),
          endSize: 0.4,
          life: HB.Math.randRange(0.16, 0.34),
          color: i === 0 ? '#fff5d6' : Math.random() < 0.5 ? '#ffaa44' : '#ff6b2b',
          alpha: 0.82 + inten * 0.16
        });
      }
    }

    /** Dramatic atmospheric scorch burst when a ship bounces off the planetary surface */
    spawnPlanetSurfaceImpact(x, y, outNormalAngle, shipScale) {
      const sc = HB.Math.clamp(shipScale || 1.0, 1.0, 6.0);
      const radMult = 1 + (sc - 1) * 0.28;
      this.spawnRing(x, y, 8 * radMult, 78 * radMult, '#ff8a3d', 0.44, 3.4);
      this.spawnRing(x, y, 5 * radMult, 46 * radMult, '#fff2c2', 0.26, 2.2);
      const colors = ['#fff5d6', '#ffb84d', '#ff7b38', '#ff5232', '#64d2ff'];
      for (let i = 0; i < 26; i++) {
        const a = outNormalAngle + HB.Math.randRange(-1.25, 1.25);
        const spd = HB.Math.randRange(70, 310) * (1 + (sc - 1) * 0.12);
        this.spawnParticle({
          x: x + HB.Math.randRange(-8, 8),
          y: y + HB.Math.randRange(-8, 8),
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: HB.Math.randRange(1.8, 3.2),
          size: HB.Math.randRange(2.4, 5.8) * (1 + (sc - 1) * 0.1),
          endSize: 0.5,
          life: HB.Math.randRange(0.28, 0.72),
          color: colors[i % colors.length],
          alpha: 0.94
        });
      }
    }

    /** Crisp atmospheric entry burn-up flash when a projectile strikes the planet surface */
    spawnPlanetEntryBurn(x, y, outNormalAngle, accentColor) {
      this.spawnRing(x, y, 4, 32, '#ff9848', 0.26, 2.2);
      for (let i = 0; i < 10; i++) {
        const a = outNormalAngle + HB.Math.randRange(-1.1, 1.1);
        const spd = HB.Math.randRange(55, 195);
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 3.0,
          size: HB.Math.randRange(1.8, 3.8),
          endSize: 0.4,
          life: HB.Math.randRange(0.16, 0.38),
          color: i % 3 === 0 ? '#fff5d6' : i % 2 === 0 ? '#ff8438' : accentColor || '#ffb84d',
          alpha: 0.92
        });
      }
    }

    /** Crisp Fighter Evasive Thruster RCS burst + shimmering Chaff Flare countermeasure cloud */
    spawnEvadeChaffBurst(x, y, dodgeAngle, chaffRadius, accentColor) {
      const r = chaffRadius || 120;
      const jetAngle = dodgeAngle + Math.PI;

      // 1. Expanding warm silver-gold Chaff Flare shock ring showing exact disruption radius
      this.spawnRing(x, y, 10, r, 'rgba(255, 224, 138, 0.72)', 0.34, 2.2);
      this.spawnRing(x, y, 6, r * 0.54, '#fff4cc', 0.22, 1.8);

      // 2. Shimmering metallic chaff flare cloud drifting in space
      const flareCount = r >= 160 ? 22 : r <= 90 ? 12 : 16;
      for (let i = 0; i < flareCount; i++) {
        const a = Math.random() * HB.Math.TWO_PI;
        const spd = HB.Math.randRange(45, r * 1.45);
        this.spawnParticle({
          x: x + HB.Math.randRange(-8, 8),
          y: y + HB.Math.randRange(-8, 8),
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 3.1,
          size: HB.Math.randRange(2.0, 4.2),
          endSize: 0.6,
          life: HB.Math.randRange(0.45, 0.78),
          color: i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? '#ffd166' : '#dce8f8',
          alpha: 0.92
        });
      }

      // 3. Punchy lateral RCS vernier thruster jet shooting opposite the dodge vector
      for (let i = 0; i < 12; i++) {
        const a = jetAngle + HB.Math.randRange(-0.34, 0.34);
        const spd = HB.Math.randRange(180, 380);
        this.spawnParticle({
          x: x + Math.cos(jetAngle) * 10,
          y: y + Math.sin(jetAngle) * 10,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 3.6,
          size: HB.Math.randRange(2.4, 4.8),
          endSize: 0.4,
          life: HB.Math.randRange(0.16, 0.3),
          color: i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? accentColor || '#4cc9f0' : '#ffe29a',
          alpha: 0.95
        });
      }
    }

    update(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        const damp = Math.exp(-p.drag * dt);
        p.vx *= damp;
        p.vy *= damp;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }

      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i];
        r.life -= dt;
        if (r.life <= 0) {
          this.rings.splice(i, 1);
        }
      }

      for (let i = this.callouts.length - 1; i >= 0; i--) {
        const c = this.callouts[i];
        c.life -= dt;
        if (c.life <= 0) {
          this.callouts.splice(i, 1);
          continue;
        }
        c.y += c.vy * dt;
        c.vy *= Math.exp(-2.2 * dt);
      }

      for (let i = this.lightningBolts.length - 1; i >= 0; i--) {
        const b = this.lightningBolts[i];
        b.life -= dt;
        if (b.life <= 0) {
          this.lightningBolts.splice(i, 1);
        }
      }

      for (let i = this.coneWaves.length - 1; i >= 0; i--) {
        const w = this.coneWaves[i];
        w.life -= dt;
        if (w.life <= 0) {
          this.coneWaves.splice(i, 1);
        }
      }

      for (let i = this.flashLances.length - 1; i >= 0; i--) {
        const fl = this.flashLances[i];
        fl.life -= dt;
        if (fl.life <= 0) {
          this.flashLances.splice(i, 1);
        }
      }
    }
  }

  HB.EffectsManager = EffectsManager;
})(window);
