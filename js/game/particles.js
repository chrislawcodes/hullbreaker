(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  /**
   * Lightweight visual effects manager:
   * - Exhaust/thruster/hit sparks/debris particles
   * - Expanding impact/explosion shockwave rings
   * - Crisp floating combat callouts (SHIELD, FLANK, REAR CRIT, OVERLOAD)
   */
  class EffectsManager {
    constructor() {
      this.particles = [];
      this.rings = [];
      this.callouts = [];
      this.maxParticles = 450;
    }

    clear() {
      this.particles.length = 0;
      this.rings.length = 0;
      this.callouts.length = 0;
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

    spawnInterceptPop(x, y) {
      this.spawnRing(x, y, 4, 26, '#52e5b7', 0.22, 2.2);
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
          color: i % 2 === 0 ? '#fff3c4' : '#52e5b7',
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

    spawnShipExplosion(x, y, primaryColor) {
      this.spawnRing(x, y, 10, 110, '#ffd166', 0.55, 3.5);
      this.spawnRing(x, y, 6, 75, primaryColor || '#ef5350', 0.42, 2.5);

      const colors = ['#fff3c4', '#ffb74d', '#ff7043', primaryColor || '#ef5350', '#98abc4'];
      for (let i = 0; i < 46; i++) {
        const a = Math.random() * HB.Math.TWO_PI;
        const spd = HB.Math.randRange(45, 340);
        this.spawnParticle({
          x: x + HB.Math.randRange(-8, 8),
          y: y + HB.Math.randRange(-8, 8),
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: HB.Math.randRange(1.1, 2.4),
          size: HB.Math.randRange(2.5, 7.5),
          endSize: 0.6,
          life: HB.Math.randRange(0.45, 1.15),
          color: colors[i % colors.length],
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
    }
  }

  HB.EffectsManager = EffectsManager;
})(window);
