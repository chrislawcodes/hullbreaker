(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  const TWO_PI = Math.PI * 2;
  const DEG_TO_RAD = Math.PI / 180;
  const RAD_TO_DEG = 180 / Math.PI;

  function clamp(value, min, max) {
    return value < min ? min : value > max ? max : value;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  /** Frame-rate independent exponential smoothing */
  function damp(current, target, lambda, dt) {
    return lerp(current, target, 1 - Math.exp(-lambda * dt));
  }

  /** Normalize an angle in radians to [-PI, PI] */
  function normalizeAngle(angle) {
    let a = angle % TWO_PI;
    if (a > Math.PI) a -= TWO_PI;
    if (a < -Math.PI) a += TWO_PI;
    return a;
  }

  /** Shortest signed angular delta from angle a to angle b in [-PI, PI] */
  function angleDelta(from, to) {
    return normalizeAngle(to - from);
  }

  /** Shortest-arc angular interpolation from angle a toward angle b by factor t */
  function lerpAngle(a, b, t) {
    return normalizeAngle(a + angleDelta(a, b) * t);
  }

  function hypot2(dx, dy) {
    return Math.sqrt(dx * dx + dy * dy);
  }

  function distSq(x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    return dx * dx + dy * dy;
  }

  function dist(x1, y1, x2, y2) {
    return Math.sqrt(distSq(x1, y1, x2, y2));
  }

  function randRange(min, max) {
    return HB.RNG && typeof HB.RNG.simRange === 'function'
      ? HB.RNG.simRange(min, max)
      : min + Math.random() * (max - min);
  }

  /**
   * Transform a ship-local point (localX = forward, localY = starboard)
   * into world coordinates given ship position and heading angle.
   */
  function localToWorld(originX, originY, angle, localX, localY) {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    return {
      x: originX + localX * cos - localY * sin,
      y: originY + localX * sin + localY * cos
    };
  }

  /**
   * Closest distance squared from point (px, py) to segment (ax, ay) -> (bx, by).
   * Used for reliable fast-projectile swept collision detection.
   */
  function pointToSegmentDistSq(px, py, ax, ay, bx, by) {
    const abx = bx - ax;
    const aby = by - ay;
    const abLenSq = abx * abx + aby * aby;
    if (abLenSq <= 1e-8) {
      return distSq(px, py, ax, ay);
    }
    const t = clamp(((px - ax) * abx + (py - ay) * aby) / abLenSq, 0, 1);
    const cx = ax + abx * t;
    const cy = ay + aby * t;
    return distSq(px, py, cx, cy);
  }

  /**
   * Ray-vs-circle intersection from origin (ox, oy) along unit vector (dx, dy) up to maxDist.
   * Returns the nearest non-negative hit distance t in [0, maxDist], or null if no hit.
   */
  function rayCircleIntersect(ox, oy, dx, dy, maxDist, cx, cy, radius) {
    const fx = ox - cx;
    const fy = oy - cy;
    const b = 2 * (fx * dx + fy * dy);
    const c = fx * fx + fy * fy - radius * radius;

    if (c <= 0) {
      return 0;
    }

    const disc = b * b - 4 * c;
    if (disc < 0) return null;

    const sqrtDisc = Math.sqrt(disc);
    const t1 = (-b - sqrtDisc) * 0.5;
    if (t1 >= 0 && t1 <= maxDist) {
      return t1;
    }
    const t2 = (-b + sqrtDisc) * 0.5;
    if (t2 >= 0 && t2 <= maxDist) {
      return t2;
    }
    return null;
  }

  HB.Math = {
    TWO_PI,
    DEG_TO_RAD,
    RAD_TO_DEG,
    clamp,
    lerp,
    damp,
    normalizeAngle,
    angleDelta,
    lerpAngle,
    hypot2,
    distSq,
    dist,
    randRange,
    localToWorld,
    pointToSegmentDistSq,
    rayCircleIntersect
  };
})(window);
