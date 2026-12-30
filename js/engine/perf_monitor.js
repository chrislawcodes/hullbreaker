(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  const MAX_SAMPLES = 3600; // 60 seconds at 60 Hz, pre-allocated zero-GC ring buffer

  function round2(v) {
    return Math.round((Number(v) || 0) * 100) / 100;
  }

  function computeStats(arr) {
    const n = arr.length;
    if (n === 0) {
      return {
        count: 0,
        avg: 0,
        p50: 0,
        p95: 0,
        p99: 0,
        max: 0,
        over20: 0,
        over33: 0,
        over50: 0
      };
    }
    const sorted = arr.slice().sort((a, b) => a - b);
    let sum = 0;
    let over20 = 0;
    let over33 = 0;
    let over50 = 0;
    for (let i = 0; i < n; i++) {
      const v = sorted[i];
      sum += v;
      if (v > 20) over20++;
      if (v > 33.34) over33++;
      if (v > 50) over50++;
    }
    const pct = (p) => sorted[Math.min(n - 1, Math.max(0, Math.floor((n - 1) * p)))];
    return {
      count: n,
      avg: round2(sum / n),
      p50: round2(pct(0.5)),
      p95: round2(pct(0.95)),
      p99: round2(pct(0.99)),
      max: round2(sorted[n - 1]),
      over20,
      over33,
      over50
    };
  }

  class PerfMonitor {
    constructor() {
      this.enabled = false;
      this.capacity = MAX_SAMPLES;
      this.count = 0;
      this.writeIdx = 0;
      this.startedAtMs = 0;
      this.label = 'default';

      // Pre-allocated typed arrays: zero per-frame object allocations during capture
      this._tMs = new Float64Array(MAX_SAMPLES);
      this._rafMs = new Float64Array(MAX_SAMPLES);
      this._tickMs = new Float64Array(MAX_SAMPLES);
      this._renderMs = new Float64Array(MAX_SAMPLES);
      this._radarMs = new Float64Array(MAX_SAMPLES);
      this._steps = new Uint16Array(MAX_SAMPLES);
      this._ships = new Uint16Array(MAX_SAMPLES);
      this._projs = new Uint16Array(MAX_SAMPLES);
      this._parts = new Uint16Array(MAX_SAMPLES);
      this._asts = new Uint16Array(MAX_SAMPLES);

      this._checkUrlAutoEnable();
    }

    _checkUrlAutoEnable() {
      try {
        if (global.location && typeof global.location.search === 'string') {
          const qs = new URLSearchParams(global.location.search);
          if (qs.get('perf') === '1') {
            this.start('url_perf');
          }
        }
      } catch (_) {
        // Non-browser or sandboxed URL context
      }
    }

    start(label) {
      this.reset();
      this.label = label ? String(label) : 'capture';
      this.startedAtMs = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
      this.enabled = true;
      return true;
    }

    stop() {
      this.enabled = false;
      return this.summary();
    }

    reset() {
      this.count = 0;
      this.writeIdx = 0;
      this.startedAtMs = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
    }

    recordFrame(nowMs, rafMs, tickMs, renderMs, radarMs, steps, world) {
      if (!this.enabled) return;
      const idx = this.writeIdx;
      this._tMs[idx] = Math.max(0, nowMs - this.startedAtMs);
      this._rafMs[idx] = rafMs;
      this._tickMs[idx] = tickMs;
      this._renderMs[idx] = renderMs;
      this._radarMs[idx] = radarMs;
      this._steps[idx] = steps > 65535 ? 65535 : steps < 0 ? 0 : steps;
      this._ships[idx] = world && world.ships ? world.ships.length : 0;
      this._projs[idx] = world && world.projectiles ? world.projectiles.length : 0;
      this._parts[idx] = world && world.particles ? world.particles.length : 0;
      this._asts[idx] = world && world.asteroids ? world.asteroids.length : 0;

      this.writeIdx = (idx + 1) % this.capacity;
      if (this.count < this.capacity) {
        this.count++;
      }
    }

    _orderedIndices() {
      const n = this.count;
      const out = new Array(n);
      const start = n < this.capacity ? 0 : this.writeIdx;
      for (let i = 0; i < n; i++) {
        out[i] = (start + i) % this.capacity;
      }
      return out;
    }

    _summarizeSlice(indices) {
      const n = indices.length;
      const raf = new Array(n);
      const work = new Array(n);
      const tick = new Array(n);
      const render = new Array(n);
      const radar = new Array(n);

      let sumShips = 0;
      let peakShips = 0;
      let sumProjs = 0;
      let peakProjs = 0;
      let sumParts = 0;
      let peakParts = 0;
      let peakAsts = 0;
      let totalSteps = 0;

      const worstCandidates = [];

      for (let i = 0; i < n; i++) {
        const idx = indices[i];
        const rMs = this._rafMs[idx];
        const tMs = this._tickMs[idx];
        const renMs = this._renderMs[idx];
        const radMs = this._radarMs[idx];
        const wMs = tMs + renMs + radMs;

        raf[i] = rMs;
        tick[i] = tMs;
        render[i] = renMs;
        radar[i] = radMs;
        work[i] = wMs;

        const sh = this._ships[idx];
        const pr = this._projs[idx];
        const pa = this._parts[idx];
        const as = this._asts[idx];
        sumShips += sh;
        sumProjs += pr;
        sumParts += pa;
        totalSteps += this._steps[idx];
        if (sh > peakShips) peakShips = sh;
        if (pr > peakProjs) peakProjs = pr;
        if (pa > peakParts) peakParts = pa;
        if (as > peakAsts) peakAsts = as;

        worstCandidates.push({
          tMs: Math.round(this._tMs[idx]),
          rafMs: round2(rMs),
          workMs: round2(wMs),
          tickMs: round2(tMs),
          renderMs: round2(renMs),
          radarMs: round2(radMs),
          steps: this._steps[idx],
          ships: sh,
          projectiles: pr,
          particles: pa
        });
      }

      worstCandidates.sort((a, b) => b.workMs - a.workMs || b.rafMs - a.rafMs);
      const rafStats = computeStats(raf);
      const workStats = computeStats(work);
      const elapsedSec =
        n >= 2 ? round2(Math.max(0.001, (this._tMs[indices[n - 1]] - this._tMs[indices[0]]) / 1000)) : 0;

      return {
        frames: n,
        elapsedSec,
        fps: elapsedSec > 0 ? round2(n / elapsedSec) : 0,
        avgStepsPerFrame: n > 0 ? round2(totalSteps / n) : 0,
        rafMs: rafStats,
        frameWorkMs: workStats,
        tickMs: computeStats(tick),
        renderMs: computeStats(render),
        radarMs: computeStats(radar),
        entities: {
          avgShips: n > 0 ? round2(sumShips / n) : 0,
          peakShips,
          avgProjectiles: n > 0 ? round2(sumProjs / n) : 0,
          peakProjectiles: peakProjs,
          avgParticles: n > 0 ? round2(sumParts / n) : 0,
          peakParticles: peakParts,
          peakAsteroids: peakAsts
        },
        worstFrames: worstCandidates.slice(0, 5)
      };
    }

    summary(opts) {
      const coldWindowMs = opts && typeof opts.coldWindowMs === 'number' ? opts.coldWindowMs : 1500;
      const allIdx = this._orderedIndices();
      const coldIdx = [];
      const steadyIdx = [];

      for (let i = 0; i < allIdx.length; i++) {
        const idx = allIdx[i];
        if (this._tMs[idx] <= coldWindowMs) {
          coldIdx.push(idx);
        } else {
          steadyIdx.push(idx);
        }
      }

      return {
        schema: 'bitter_orbit_perf_v1',
        label: this.label,
        enabled: this.enabled,
        totalFrames: allIdx.length,
        coldWindowMs,
        cold: this._summarizeSlice(coldIdx),
        steady: this._summarizeSlice(steadyIdx.length > 0 ? steadyIdx : allIdx),
        all: this._summarizeSlice(allIdx)
      };
    }
  }

  HB.PerfMonitor = PerfMonitor;
  HB.perf = new PerfMonitor();
})(window);
