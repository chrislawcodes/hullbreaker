'use strict';

/**
 * Shared statistics & formatting helpers for Node balance/playtest tools.
 */

function wilsonCI(wins, n, z = 1.96) {
  if (n <= 0) return { pct: 0, lo: 0, hi: 0 };
  const p = wins / n;
  const denom = 1 + (z * z) / n;
  const center = (p + (z * z) / (2 * n)) / denom;
  const half = (z * Math.sqrt((p * (1 - p) + (z * z) / (4 * n)) / n)) / denom;
  return {
    pct: p * 100,
    lo: Math.max(0, (center - half) * 100),
    hi: Math.min(100, (center + half) * 100)
  };
}

function avg(xs) {
  if (!xs || xs.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < xs.length; i++) sum += xs[i];
  return sum / xs.length;
}

function pct(num, denom) {
  return denom > 0 ? (num / denom) * 100 : 0;
}

function fmtNum(val, decimals = 1) {
  return Number.isFinite(val) ? val.toFixed(decimals) : '-';
}

module.exports = {
  wilsonCI,
  avg,
  pct,
  fmtNum
};
