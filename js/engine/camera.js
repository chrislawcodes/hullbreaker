(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  /**
   * True 2D world-space camera built for unbounded arenas and massive scale shifts.
   * Supports smooth player tracking, subtle velocity look-ahead, exponential wheel zoom
   * from fighter closeup (2.0x) to dreadnought/planetary scale (0.10x), and screen shake.
   */
  class Camera2D {
    constructor(options) {
      const opts = options || {};
      this.x = opts.x || 0;
      this.y = opts.y || 0;

      this.zoom = opts.zoom || 0.95;
      this.targetZoom = this.zoom;
      this.minZoom = opts.minZoom || 0.006;
      this.maxZoom = opts.maxZoom || 2.0;
      this.defaultZoom = opts.defaultZoom || 0.95;

      this.followStiffness = opts.followStiffness || 6.5;
      this.zoomStiffness = opts.zoomStiffness || 9.0;
      this.lookAheadFactor = opts.lookAheadFactor || 0.28;

      this.viewportWidth = 1280;
      this.viewportHeight = 720;

      // Trauma-based screen shake + spring-damped directional impact/recoil punch
      this.shakeTrauma = 0;
      this.shakeOffsetX = 0;
      this.shakeOffsetY = 0;
      this.punchX = 0;
      this.punchY = 0;
      this.punchVx = 0;
      this.punchVy = 0;

      // Subtle dynamic zoom pull-back during afterburner boost (preserves user's targetZoom)
      this.boostZoomMult = 1.0;
      // Optional viewport-based zoom scale (1.0 on desktop; scaled down on compact mobile viewports)
      this.viewportZoomScale = 1.0;
    }

    setViewport(width, height) {
      this.viewportWidth = Math.max(1, width);
      this.viewportHeight = Math.max(1, height);
    }

    setViewportZoomScale(scale) {
      this.viewportZoomScale = HB.Math.clamp(scale || 1.0, 0.30, 1.0);
    }

    snapTo(x, y, zoom) {
      this.x = x;
      this.y = y;
      this.punchX = 0;
      this.punchY = 0;
      this.punchVx = 0;
      this.punchVy = 0;
      this.boostZoomMult = 1.0;
      if (zoom !== undefined) {
        this.zoom = HB.Math.clamp(zoom, this.minZoom, this.maxZoom);
        this.targetZoom = this.zoom;
      }
    }

    /** Smooth multiplicative zoom step driven by mouse wheel */
    adjustZoom(wheelDeltaY) {
      const zoomFactor = wheelDeltaY > 0 ? 0.88 : 1.135;
      this.targetZoom = HB.Math.clamp(
        this.targetZoom * zoomFactor,
        this.minZoom,
        this.maxZoom
      );
    }

    resetZoom() {
      this.targetZoom = this.defaultZoom;
    }

    addShake(amount) {
      this.shakeTrauma = HB.Math.clamp(this.shakeTrauma + amount, 0, 1);
    }

    /** Crisp directional camera shove (screen px) that springs cleanly back to rest */
    addImpulse(dirX, dirY, pixels) {
      const mag = Math.hypot(dirX || 0, dirY || 0);
      if (mag < 1e-4 || !pixels) return;
      const nx = dirX / mag;
      const ny = dirY / mag;
      const kick = HB.Math.clamp(pixels, 0, 34);
      // Immediate slight displacement + velocity kick for snappy bridge-jolt impact punch
      this.punchX = HB.Math.clamp(this.punchX + nx * kick * 0.5, -34, 34);
      this.punchY = HB.Math.clamp(this.punchY + ny * kick * 0.5, -34, 34);
      this.punchVx = HB.Math.clamp(this.punchVx + nx * kick * 15, -460, 460);
      this.punchVy = HB.Math.clamp(this.punchVy + ny * kick * 15, -460, 460);
    }

    getEffectiveZoom() {
      return this.zoom * (this.boostZoomMult || 1.0) * (this.viewportZoomScale || 1.0);
    }

    update(dt, targetBody, opts) {
      const stepDt = Math.min(Math.max(dt || 0, 0), 0.05);
      const isBoosting = Boolean(opts && opts.boosting);
      const desiredBoostMult = isBoosting ? 0.945 : 1.0;
      this.boostZoomMult = HB.Math.damp(
        this.boostZoomMult || 1.0,
        desiredBoostMult,
        isBoosting ? 5.2 : 3.8,
        stepDt
      );

      if (targetBody) {
        // Look slightly ahead along velocity vector so drifting stays readable
        const effZ = this.getEffectiveZoom();
        const maxLead = 160 / Math.max(effZ, 0.35);
        const leadFactor = isBoosting ? this.lookAheadFactor * 1.18 : this.lookAheadFactor;
        const leadX = HB.Math.clamp(targetBody.vx * leadFactor, -maxLead, maxLead);
        const leadY = HB.Math.clamp(targetBody.vy * leadFactor, -maxLead, maxLead);

        const desiredX = targetBody.x + leadX;
        const desiredY = targetBody.y + leadY;

        this.x = HB.Math.damp(this.x, desiredX, this.followStiffness, stepDt);
        this.y = HB.Math.damp(this.y, desiredY, this.followStiffness, stepDt);
      }

      this.zoom = HB.Math.damp(this.zoom, this.targetZoom, this.zoomStiffness, stepDt);

      // Update spring-damped directional punch (crisp snap back, zero muddy wobble)
      if (
        Math.abs(this.punchX) > 0.02 ||
        Math.abs(this.punchY) > 0.02 ||
        Math.abs(this.punchVx) > 0.1 ||
        Math.abs(this.punchVy) > 0.1
      ) {
        const k = 280;
        const damp = 22;
        const ax = -k * this.punchX - damp * this.punchVx;
        const ay = -k * this.punchY - damp * this.punchVy;
        this.punchVx += ax * stepDt;
        this.punchVy += ay * stepDt;
        this.punchX = HB.Math.clamp(this.punchX + this.punchVx * stepDt, -36, 36);
        this.punchY = HB.Math.clamp(this.punchY + this.punchVy * stepDt, -36, 36);
      } else {
        this.punchX = 0;
        this.punchY = 0;
        this.punchVx = 0;
        this.punchVy = 0;
      }

      if (this.shakeTrauma > 0) {
        this.shakeTrauma = Math.max(0, this.shakeTrauma - stepDt * 1.95);
        const mag = Math.pow(this.shakeTrauma, 1.55) * 28;
        this.shakeOffsetX = (HB.RNG.vfx() * 2 - 1) * mag;
        this.shakeOffsetY = (HB.RNG.vfx() * 2 - 1) * mag;
      } else {
        this.shakeOffsetX = 0;
        this.shakeOffsetY = 0;
      }
    }

    worldToScreen(wx, wy) {
      const z = this.getEffectiveZoom();
      const ox = this.shakeOffsetX + this.punchX;
      const oy = this.shakeOffsetY + this.punchY;
      return {
        x: (wx - this.x) * z + this.viewportWidth * 0.5 + ox,
        y: (wy - this.y) * z + this.viewportHeight * 0.5 + oy
      };
    }

    screenToWorld(sx, sy) {
      const z = this.getEffectiveZoom();
      const ox = this.shakeOffsetX + this.punchX;
      const oy = this.shakeOffsetY + this.punchY;
      return {
        x: (sx - this.viewportWidth * 0.5 - ox) / z + this.x,
        y: (sy - this.viewportHeight * 0.5 - oy) / z + this.y
      };
    }

    getVisibleWorldBounds(marginWorld) {
      const z = this.getEffectiveZoom();
      const margin = marginWorld || 0;
      const halfW = (this.viewportWidth * 0.5) / z + margin;
      const halfH = (this.viewportHeight * 0.5) / z + margin;
      return {
        left: this.x - halfW,
        right: this.x + halfW,
        top: this.y - halfH,
        bottom: this.y + halfH,
        width: halfW * 2,
        height: halfH * 2
      };
    }

    /** Apply camera transform to a 2D canvas context */
    applyTransform(ctx) {
      const z = this.getEffectiveZoom();
      ctx.translate(
        this.viewportWidth * 0.5 + this.shakeOffsetX + this.punchX,
        this.viewportHeight * 0.5 + this.shakeOffsetY + this.punchY
      );
      ctx.scale(z, z);
      ctx.translate(-this.x, -this.y);
    }
  }

  HB.Camera2D = Camera2D;
})(window);
