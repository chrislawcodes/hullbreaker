(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  const nativeRandom = Math.random.bind(Math);

  function createMulberry32(seed) {
    let a = (Number(seed) >>> 0) || 1;
    return function next() {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function createStream(seed) {
    const fn = createMulberry32(seed);
    return {
      next: fn,
      range(min, max) {
        return min + fn() * (max - min);
      },
      int(min, maxInclusive) {
        return min + Math.floor(fn() * (maxInclusive - min + 1));
      },
      chance(p) {
        return fn() < p;
      },
      pick(arr) {
        return arr && arr.length > 0 ? arr[Math.floor(fn() * arr.length)] : undefined;
      }
    };
  }

  let simSeed = null;
  let simFn = () => Math.random();
  let vfxSeed = null;
  let vfxFn = () => nativeRandom();

  function sim() {
    return simFn();
  }

  function simRange(min, max) {
    return min + simFn() * (max - min);
  }

  function simInt(min, maxInclusive) {
    return min + Math.floor(simFn() * (maxInclusive - min + 1));
  }

  function simChance(p) {
    return simFn() < p;
  }

  function simPick(arr) {
    return arr && arr.length > 0 ? arr[Math.floor(simFn() * arr.length)] : undefined;
  }

  function seedSim(seed) {
    simSeed = (Number(seed) >>> 0) || 1;
    simFn = createMulberry32(simSeed);
    return simSeed;
  }

  function resetSim() {
    simSeed = null;
    simFn = () => Math.random();
  }

  function getSimSeed() {
    return simSeed;
  }

  function vfx() {
    return vfxFn();
  }

  function vfxRange(min, max) {
    return min + vfxFn() * (max - min);
  }

  function vfxInt(min, maxInclusive) {
    return min + Math.floor(vfxFn() * (maxInclusive - min + 1));
  }

  function vfxChance(p) {
    return vfxFn() < p;
  }

  function seedVfx(seed) {
    vfxSeed = (Number(seed) >>> 0) || 1;
    vfxFn = createMulberry32(vfxSeed);
    return vfxSeed;
  }

  function resetVfx() {
    vfxSeed = null;
    vfxFn = () => nativeRandom();
  }

  HB.RNG = {
    sim,
    simRange,
    simInt,
    simChance,
    simPick,
    seedSim,
    resetSim,
    getSimSeed,
    vfx,
    vfxRange,
    vfxInt,
    vfxChance,
    seedVfx,
    resetVfx,
    createStream
  };
})(window);
