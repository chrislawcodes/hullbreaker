(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  const TWO_PI = Math.PI * 2;
  const DEG_TO_RAD = Math.PI / 180;
  const RAD_TO_DEG = 180 / Math.PI;

  /** Round to 1 / 2 decimals, coercing non-numbers to 0 (telemetry, perf & bug reports). */
  function round1(v) {
    return Math.round((Number(v) || 0) * 10) / 10;
  }

  function round2(v) {
    return Math.round((Number(v) || 0) * 100) / 100;
  }

  /** Escape &, <, > and " for safe innerHTML interpolation (null/undefined -> ''). */
  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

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

  /**
   * Ray-casting point-in-polygon test for any simple polygon (convex or concave).
   * Vertices may be `{ x, y }` objects.
   */
  function pointInPolygon(px, py, poly) {
    if (!poly || poly.length < 3) return false;
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i].x;
      const yi = poly[i].y;
      const xj = poly[j].x;
      const yj = poly[j].y;
      if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) {
        inside = !inside;
      }
    }
    return inside;
  }

  /**
   * Find the closest point on a closed polygon's perimeter to (px, py).
   * Populates optional `out` object `{ x, y, distSq, edgeIndex }` to avoid allocations.
   */
  function closestPointOnPolygon(px, py, poly, out) {
    const res = out || { x: px, y: py, distSq: Infinity, edgeIndex: -1 };
    let bestDistSq = Infinity;
    let bestX = px;
    let bestY = py;
    let bestEdge = -1;
    const n = poly.length;
    for (let i = 0; i < n; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % n];
      const abx = b.x - a.x;
      const aby = b.y - a.y;
      const abLenSq = abx * abx + aby * aby;
      let t = 0;
      if (abLenSq > 1e-8) {
        t = clamp(((px - a.x) * abx + (py - a.y) * aby) / abLenSq, 0, 1);
      }
      const cx = a.x + abx * t;
      const cy = a.y + aby * t;
      const dx = px - cx;
      const dy = py - cy;
      const dSq = dx * dx + dy * dy;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestX = cx;
        bestY = cy;
        bestEdge = i;
      }
    }
    res.x = bestX;
    res.y = bestY;
    res.distSq = bestDistSq;
    res.edgeIndex = bestEdge;
    return res;
  }

  /**
   * Ray-vs-segment intersection from (ox, oy) along unit vector (dx, dy) up to maxDist.
   * Returns hit distance t in [0, maxDist] or null.
   */
  function raySegmentIntersect(ox, oy, dx, dy, maxDist, ax, ay, bx, by) {
    const sx = bx - ax;
    const sy = by - ay;
    const denom = dx * sy - dy * sx;
    if (Math.abs(denom) <= 1e-9) return null;
    const qpx = ax - ox;
    const qpy = ay - oy;
    const t = (qpx * sy - qpy * sx) / denom;
    if (t < 0 || t > maxDist) return null;
    const u = (qpx * dy - qpy * dx) / denom;
    if (u < 0 || u > 1) return null;
    return t;
  }

  /**
   * Ray-vs-capsule (inflated segment of radius `pad`) intersection from (ox, oy) along unit (dx, dy).
   * Returns earliest hit distance t in [0, maxDist] or null.
   */
  function rayCapsuleIntersect(ox, oy, dx, dy, maxDist, ax, ay, bx, by, pad) {
    const abx = bx - ax;
    const aby = by - ay;
    const abLen = Math.hypot(abx, aby);
    let bestT = null;

    // 1. Check both rounded endpoint circles
    const tA = rayCircleIntersect(ox, oy, dx, dy, maxDist, ax, ay, pad);
    if (tA !== null && (bestT === null || tA < bestT)) bestT = tA;
    const tB = rayCircleIntersect(ox, oy, dx, dy, maxDist, bx, by, pad);
    if (tB !== null && (bestT === null || tB < bestT)) bestT = tB;

    if (abLen <= 1e-6) return bestT;

    // 2. Check both parallel offset edge segments (normal +/- pad)
    const nx = (-aby / abLen) * pad;
    const ny = (abx / abLen) * pad;
    const limit = bestT !== null ? bestT : maxDist;
    const t1 = raySegmentIntersect(ox, oy, dx, dy, limit, ax + nx, ay + ny, bx + nx, by + ny);
    if (t1 !== null && (bestT === null || t1 < bestT)) bestT = t1;
    const limit2 = bestT !== null ? bestT : maxDist;
    const t2 = raySegmentIntersect(ox, oy, dx, dy, limit2, ax - nx, ay - ny, bx - nx, by - ny);
    if (t2 !== null && (bestT === null || t2 < bestT)) bestT = t2;

    return bestT;
  }

  /**
   * Exact ray-vs-polygon intersection (works for convex AND concave simple polygons).
   * Supports optional inflation radius `pad` (for projectile radius or beam half-width).
   * Returns nearest hit distance t in [0, maxDist], 0 if starting inside, or null if missed.
   */
  function rayPolygonIntersect(ox, oy, dx, dy, maxDist, poly, pad) {
    if (!poly || poly.length < 3) return null;
    if (pointInPolygon(ox, oy, poly)) return 0;

    const p = pad > 0 ? pad : 0;
    const n = poly.length;
    let bestT = null;

    if (p > 0) {
      for (let i = 0; i < n; i++) {
        const a = poly[i];
        const b = poly[(i + 1) % n];
        const limit = bestT !== null ? bestT : maxDist;
        const t = rayCapsuleIntersect(ox, oy, dx, dy, limit, a.x, a.y, b.x, b.y, p);
        if (t !== null && (bestT === null || t < bestT)) {
          bestT = t;
          if (bestT === 0) return 0;
        }
      }
      return bestT;
    }

    for (let i = 0; i < n; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % n];
      const limit = bestT !== null ? bestT : maxDist;
      const t = raySegmentIntersect(ox, oy, dx, dy, limit, a.x, a.y, b.x, b.y);
      if (t !== null && (bestT === null || t < bestT)) {
        bestT = t;
      }
    }
    return bestT;
  }

  /**
   * Exact swept segment-vs-polygon test (convex or concave) with optional inflation radius `pad`.
   */
  function segmentIntersectsPolygon(x1, y1, x2, y2, poly, pad) {
    if (!poly || poly.length < 3) return false;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len <= 1e-6) {
      if (pointInPolygon(x1, y1, poly)) return true;
      if (pad > 0) {
        const cp = closestPointOnPolygon(x1, y1, poly);
        return cp.distSq <= pad * pad;
      }
      return false;
    }
    return rayPolygonIntersect(x1, y1, dx / len, dy / len, len, poly, pad) !== null;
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
    rayCircleIntersect,
    pointInPolygon,
    closestPointOnPolygon,
    raySegmentIntersect,
    rayCapsuleIntersect,
    rayPolygonIntersect,
    segmentIntersectsPolygon,
    round1,
    round2
  };

  // Tiny shared string helpers (kept here so every script can use them without another <script> tag).
  HB.Text = {
    escapeHtml
  };
})(window);
