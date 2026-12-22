(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  /** Shared RGB tuples and canonical ink literal used across renderer, HUD, and particles. */
  const Palette = {
    INK: '#090d16',
    RGB: {
      PLAYER: [76, 201, 240],
      SKY: [56, 189, 248],
      SKY_LIGHT: [125, 211, 252],
      SECONDARY: [82, 229, 183],
      UNION_OK: [52, 211, 153],
      EMERALD: [16, 185, 129],
      ENERGY: [244, 185, 66],
      AMBER: [251, 191, 36],
      WARN: [245, 158, 11],
      ORANGE: [251, 146, 60],
      CRIT: [255, 112, 67],
      HOSTILE: [239, 68, 68],
      HOSTILE_SOFT: [248, 113, 113],
      ION: [192, 132, 252],
      PLASMA: [43, 228, 200],
      STEEL: [148, 175, 206],
      SLATE: [148, 163, 184],
      WHITE: [255, 255, 255],
      BLACK: [0, 0, 0],
      PANEL_DARK: [7, 11, 18]
    }
  };

  const rgbaCache = new Map();
  const MAX_RGBA_CACHE = 4096;

  function formatAlpha(alpha) {
    const a = alpha < 0 ? 0 : alpha > 1 ? 1 : alpha;
    const q = Math.round(a * 1000);
    return q === 0 ? '0' : q === 1000 ? '1' : (q / 1000).toFixed(3);
  }

  /**
   * Build and cache an `rgba(r, g, b, a)` CSS color string.
   * Accepts either `rgba([r, g, b], alpha)` or `rgba(r, g, b, alpha)`.
   */
  function rgba(rgbOrR, alphaOrG, b, alpha) {
    let r;
    let g;
    let bl;
    let a;
    if (Array.isArray(rgbOrR)) {
      r = rgbOrR[0];
      g = rgbOrR[1];
      bl = rgbOrR[2];
      a = alphaOrG;
    } else {
      r = rgbOrR;
      g = alphaOrG;
      bl = b;
      a = alpha;
    }
    const q = Math.round((a < 0 ? 0 : a > 1 ? 1 : a) * 1000);
    const exactKey = `${r},${g},${bl},${q}`;
    const hit = rgbaCache.get(exactKey);
    if (hit !== undefined) return hit;
    if (rgbaCache.size > MAX_RGBA_CACHE) {
      rgbaCache.clear();
    }
    const out = `rgba(${r}, ${g}, ${bl}, ${formatAlpha(a)})`;
    rgbaCache.set(exactKey, out);
    return out;
  }

  HB.Palette = Palette;
  HB.Color = { rgba };
})(window);
