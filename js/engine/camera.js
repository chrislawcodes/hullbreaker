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
      this.minZoom = opts.minZoom || 0.015;
      this.maxZoom = opts.maxZoom || 2.0;
      this.defaultZoom = opts.defaultZoom || 0.95;

      this.followStiffness = opts.followStiffness || 6.5;
      this.zoomStiffness = opts.zoomStiffness || 9.0;
      this.lookAheadFactor = opts.lookAheadFactor || 0.28;

      this.viewportWidth = 1280;
      this.viewportHeight = 720;

      // Trauma-based screen shake
      this.shakeTrauma = 0;
      this.shakeOffsetX = 0;
      this.shakeOffsetY = 0;
    }

    setViewport(width, height) {
      this.viewportWidth = Math.max(1, width);
      this.viewportHeight = Math.max(1, height);
    }

    snapTo(x, y, zoom) {
      this.x = x;
      this.y = y;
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

    update(dt, targetBody) {
      if (targetBody) {
        // Look slightly ahead along velocity vector so drifting stays readable
        const maxLead = 150 / Math.max(this.zoom, 0.35);
        const leadX = HB.Math.clamp(targetBody.vx * this.lookAheadFactor, -maxLead, maxLead);
        const leadY = HB.Math.clamp(targetBody.vy * this.lookAheadFactor, -maxLead, maxLead);

        const desiredX = targetBody.x + leadX;
        const desiredY = targetBody.y + leadY;

        this.x = HB.Math.damp(this.x, desiredX, this.followStiffness, dt);
        this.y = HB.Math.damp(this.y, desiredY, this.followStiffness, dt);
      }

      this.zoom = HB.Math.damp(this.zoom, this.targetZoom, this.zoomStiffness, dt);

      if (this.shakeTrauma > 0) {
        this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 2.4);
        const mag = this.shakeTrauma * this.shakeTrauma * 14;
        this.shakeOffsetX = (Math.random() * 2 - 1) * mag;
        this.shakeOffsetY = (Math.random() * 2 - 1) * mag;
      } else {
        this.shakeOffsetX = 0;
        this.shakeOffsetY = 0;
      }
    }

    worldToScreen(wx, wy) {
      return {
        x: (wx - this.x) * this.zoom + this.viewportWidth * 0.5 + this.shakeOffsetX,
        y: (wy - this.y) * this.zoom + this.viewportHeight * 0.5 + this.shakeOffsetY
      };
    }

    screenToWorld(sx, sy) {
      return {
        x: (sx - this.viewportWidth * 0.5 - this.shakeOffsetX) / this.zoom + this.x,
        y: (sy - this.viewportHeight * 0.5 - this.shakeOffsetY) / this.zoom + this.y
      };
    }

    getVisibleWorldBounds(marginWorld) {
      const margin = marginWorld || 0;
      const halfW = (this.viewportWidth * 0.5) / this.zoom + margin;
      const halfH = (this.viewportHeight * 0.5) / this.zoom + margin;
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
      ctx.translate(
        this.viewportWidth * 0.5 + this.shakeOffsetX,
        this.viewportHeight * 0.5 + this.shakeOffsetY
      );
      ctx.scale(this.zoom, this.zoom);
      ctx.translate(-this.x, -this.y);
    }
  }

  HB.Camera2D = Camera2D;
})(window);
