(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  const TWO_PI = (HB.Math && HB.Math.TWO_PI) || Math.PI * 2;

  const MONO_FONT = 'ui-monospace, Menlo, Consolas, monospace';

  /** Format a canvas monospace font string. */
  function monoFont(weight, sizePx) {
    return weight ? `${weight} ${sizePx}px ${MONO_FONT}` : `${sizePx}px ${MONO_FONT}`;
  }

  /** Execute drawing callback inside ctx.save()/ctx.restore(). */
  function withState(ctx, fn) {
    ctx.save();
    try {
      return fn(ctx);
    } finally {
      ctx.restore();
    }
  }

  /** Draw a filled circle (disc). */
  function disc(ctx, x, y, r, fill) {
    if (fill !== undefined && fill !== null) ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TWO_PI);
    ctx.fill();
  }

  /** Draw a stroked circle (ring), optionally with a dash pattern that is cleanly reset. */
  function ring(ctx, x, y, r, stroke, lineWidth, dash) {
    if (stroke !== undefined && stroke !== null) ctx.strokeStyle = stroke;
    if (lineWidth !== undefined && lineWidth !== null) ctx.lineWidth = lineWidth;
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TWO_PI);
    ctx.stroke();
    if (dash) ctx.setLineDash([]);
  }

  /** Draw a two-point stroked line segment. */
  function line(ctx, x1, y1, x2, y2, stroke, lineWidth) {
    if (stroke !== undefined && stroke !== null) ctx.strokeStyle = stroke;
    if (lineWidth !== undefined && lineWidth !== null) ctx.lineWidth = lineWidth;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  /** Run callback with a temporary line dash pattern, resetting dash afterward. */
  function dashed(ctx, pattern, fn) {
    ctx.setLineDash(pattern);
    try {
      return fn(ctx);
    } finally {
      ctx.setLineDash([]);
    }
  }

  /**
   * Draw a radial gradient glow (circle or ellipse).
   * opts: { save=true, additive=true, alpha, ellipseRx, ellipseRy, rotation=0 }
   */
  function glow(ctx, x, y, r0, r1, stops, opts) {
    const o = opts || {};
    const doSave = o.save !== false;
    if (doSave) ctx.save();
    if (doSave && o.additive !== false) ctx.globalCompositeOperation = 'lighter';
    if (o.alpha !== undefined) ctx.globalAlpha = o.alpha;

    const grad = ctx.createRadialGradient(x, y, r0, x, y, r1);
    for (let i = 0; i < stops.length; i++) {
      grad.addColorStop(stops[i][0], stops[i][1]);
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    if (o.ellipseRx !== undefined || o.ellipseRy !== undefined) {
      const rx = o.ellipseRx !== undefined ? o.ellipseRx : r1;
      const ry = o.ellipseRy !== undefined ? o.ellipseRy : r1;
      ctx.ellipse(x, y, rx, ry, o.rotation || 0, 0, TWO_PI);
    } else {
      ctx.arc(x, y, r1, 0, TWO_PI);
    }
    ctx.fill();

    if (doSave) ctx.restore();
  }

  HB.Draw = {
    MONO_FONT,
    monoFont,
    withState,
    disc,
    ring,
    line,
    dashed,
    glow
  };
})(window);
