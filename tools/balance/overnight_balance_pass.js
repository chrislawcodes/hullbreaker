#!/usr/bin/env node
'use strict';

/**
 * BITTER ORBIT — Overnight Balance Pass (132 Configurations × 50 Runs = 6,600 Matches)
 *
 * High-power statistical balance suite running the EXACT production engine headlessly
 * in Node.js worker threads with deterministic Mulberry32 seeding and symmetric 25/25
 * side-swapping (zero spawn-side or update-order bias):
 *
 *   - Block 1 (Same-Class vs Same-Class): 66 configs × 50 = 3,300 matches
 *       All 6 ship classes (Fighter, Bomber, Corvette, Frigate, Destroyer, Cruiser)
 *       1v1 preset round-robins + same-class multi-ship skirmishes (2v2 / 3v3)
 *   - Block 2 (Cross-Class Multi-Ship Equal-Point Parity): 54 configs × 50 = 2,700 matches
 *       1pt Fighter · 2pt Bomber · 3pt Corvette · 9pt Frigate · 18pt Destroyer · 27pt Cruiser
 *   - Block 3 (Faction Base-Hull Parity): 12 configs × 50 = 600 matches
 *       Bellar Treaty · Meridian Concord · Farline Freehold on pure base hulls
 *
 * Usage:
 *   node tools/balance/overnight_balance_pass.js [--runs=50] [--block=all|same_class|cross_class|factions] [--out=path.json] [--workers=N]
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');

const ROOT = path.resolve(__dirname, '..', '..');

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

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

function makeMockCtx() {
  return new Proxy(
    {},
    {
      get(target, prop) {
        if (prop === 'measureText') return () => ({ width: 20 });
        if (prop === 'createRadialGradient' || prop === 'createLinearGradient') {
          return () => ({ addColorStop() {} });
        }
        return () => {};
      },
      set() {
        return true;
      }
    }
  );
}

function makeMockEl(id) {
  const classes = new Set();
  return {
    id,
    dataset: {},
    style: {},
    textContent: '',
    innerHTML: '',
    checked: true,
    value: '',
    width: 1280,
    height: 800,
    clientWidth: 1280,
    clientHeight: 800,
    className: '',
    classList: {
      add: (...c) => c.forEach((x) => classes.add(x)),
      remove: (...c) => c.forEach((x) => classes.delete(x)),
      toggle: (c, f) => {
        if (f === undefined) {
          if (classes.has(c)) classes.delete(c);
          else classes.add(c);
        } else if (f) classes.add(c);
        else classes.delete(c);
      },
      contains: (c) => classes.has(c)
    },
    appendChild: (c) => c,
    querySelector: () => makeMockEl('q'),
    querySelectorAll: () => [],
    addEventListener: () => {},
    contains: () => false,
    getContext: () => makeMockCtx(),
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 800 }),
    focus: () => {},
    setAttribute: () => {}
  };
}

function loadScriptSources() {
  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const scriptFiles = [...indexHtml.matchAll(/<script[^>]*src="([^"]+)"/g)]
    .map((m) => m[1].split('?')[0])
    .filter((f) => f !== 'js/main.js');
  return scriptFiles.map((rel) => ({
    rel,
    code: fs.readFileSync(path.join(ROOT, rel), 'utf8')
  }));
}

function createHeadlessEngine(scriptSources, initialSeed) {
  let rng = mulberry32(initialSeed);
  Math.random = () => rng();

  const elMap = new Map();
  globalThis.window = globalThis;
  globalThis.devicePixelRatio = 1;
  globalThis.innerWidth = 1280;
  globalThis.innerHeight = 800;
  globalThis.Image = function MockImage() {
    this.onload = null;
    this.onerror = null;
    this.complete = false;
    this.naturalWidth = 0;
    this.naturalHeight = 0;
  };
  globalThis.localStorage = {
    _d: {},
    getItem(k) {
      return this._d[k] !== undefined ? this._d[k] : null;
    },
    setItem(k, v) {
      this._d[k] = String(v);
    },
    removeItem(k) {
      delete this._d[k];
    }
  };
  globalThis.document = {
    getElementById: (id) => {
      if (!elMap.has(id)) elMap.set(id, makeMockEl(id));
      return elMap.get(id);
    },
    addEventListener: () => {},
    querySelector: () => null,
    querySelectorAll: () => [],
    createElement: (tag) => makeMockEl(tag),
    body: makeMockEl('body')
  };
  globalThis.addEventListener = () => {};
  globalThis.requestAnimationFrame = () => {};

  for (const s of scriptSources) {
    vm.runInThisContext(s.code, { filename: s.rel });
  }
  const HB = globalThis.Hullbreaker;

  // Stub purely visual EffectsManager & AudioEngine methods (zero combat physics effect)
  if (HB.EffectsManager && HB.EffectsManager.prototype) {
    const noop = () => {};
    for (const k of Object.getOwnPropertyNames(HB.EffectsManager.prototype)) {
      if (k !== 'constructor' && typeof HB.EffectsManager.prototype[k] === 'function') {
        HB.EffectsManager.prototype[k] = noop;
      }
    }
  }
  if (HB.AudioEngine && HB.AudioEngine.prototype) {
    const noop = () => {};
    for (const k of Object.getOwnPropertyNames(HB.AudioEngine.prototype)) {
      if (k !== 'constructor' && typeof HB.AudioEngine.prototype[k] === 'function') {
        HB.AudioEngine.prototype[k] = noop;
      }
    }
  }

  const game = new HB.Game(globalThis.document.getElementById('game-canvas'));
  game.hud.update = () => {};
  game.hud.setScreenState = () => {};
  if (game.camera) {
    game.camera.addShake = () => {};
    game.camera.update = () => {};
  }
  game._applyPlayerInputs = () => {};
  game._updateCamera = () => {};
  game._finishMatch = () => {};

  return {
    HB,
    game,
    reseed(seed) {
      rng = mulberry32(seed);
    }
  };
}

function getSepX(sideA, sideB) {
  const all = sideA.concat(sideB);
  let maxRank = 0;
  for (const s of all) {
    const r =
      s.hull === 'cruiser_mk1'
        ? 5
        : s.hull === 'destroyer_mk1'
          ? 4
          : s.hull === 'frigate_mk1'
            ? 3
            : s.hull === 'corvette_mk1'
              ? 2
              : s.hull === 'bomber_mk1'
                ? 1
                : 0;
    if (r > maxRank) maxRank = r;
  }
  if (maxRank >= 5) return 1280;
  if (maxRank >= 4) return 1150;
  if (maxRank >= 3) return 1050;
  if (maxRank >= 2) return 860;
  return 680;
}

function getMaxTime(sideA, sideB) {
  const all = sideA.concat(sideB);
  const hasCapital = all.some(
    (s) => s.hull === 'cruiser_mk1' || s.hull === 'destroyer_mk1' || s.hull === 'frigate_mk1'
  );
  if (hasCapital) return 240;
  const hasCorvette = all.some((s) => s.hull === 'corvette_mk1');
  if (hasCorvette) return 180;
  return 130;
}

function buildShipSpecOpts(HB, spec, team, factionId, diplomacy, id, name, x, y, angle, colors) {
  const hull = spec.hull;
  const preset = spec.preset;
  let weaponLoadout = null;
  let mountConfigs = null;
  let presetSubsystems = null;

  if (hull === 'fighter_mk1') {
    const p = HB.Data.FIGHTER_PRESETS[preset] || HB.Data.FIGHTER_PRESETS.dogfighter;
    weaponLoadout = [p.primary, p.secondary];
    presetSubsystems = p.subsystems || null;
  } else if (hull === 'bomber_mk1') {
    const p = HB.Data.BOMBER_PRESETS[preset] || HB.Data.BOMBER_PRESETS.torpedo_striker;
    mountConfigs = HB.Data.cloneBomberPresetMounts(p.id);
    presetSubsystems = p.subsystems || null;
  } else if (hull === 'corvette_mk1') {
    const p = HB.Data.CORVETTE_PRESETS[preset] || HB.Data.CORVETTE_PRESETS.escort_flak;
    mountConfigs = HB.Data.cloneCorvettePresetMounts(p.id);
    presetSubsystems = p.subsystems || null;
  } else if (hull === 'frigate_mk1') {
    const p = HB.Data.FRIGATE_PRESETS[preset] || HB.Data.FRIGATE_PRESETS.broadside_brawler;
    mountConfigs = HB.Data.cloneFrigatePresetMounts(p.id);
    presetSubsystems = p.subsystems || null;
  } else if (hull === 'destroyer_mk1') {
    const p = HB.Data.DESTROYER_PRESETS[preset] || HB.Data.DESTROYER_PRESETS.ghost_sub;
    mountConfigs = HB.Data.cloneDestroyerPresetMounts(p.id);
    presetSubsystems = p.subsystems || null;
  } else if (hull === 'cruiser_mk1') {
    const p = HB.Data.CRUISER_PRESETS[preset] || HB.Data.CRUISER_PRESETS.line_breaker;
    mountConfigs = HB.Data.cloneCruiserPresetMounts(p.id);
    presetSubsystems = p.subsystems || null;
  }

  // Note: normalizeSubsystems guarantees locked base-hull shield/engine/armor while preserving targeting
  const subsystems = HB.Data.normalizeSubsystems(presetSubsystems, factionId);
  const opts = {
    id,
    name,
    team,
    factionId,
    diplomacy,
    isPlayer: false,
    shipDefId: hull,
    autoSafetyFloor: 0.25,
    subsystems,
    x,
    y,
    angle,
    colors
  };
  if (weaponLoadout) opts.weaponLoadout = weaponLoadout;
  if (mountConfigs) opts.mountConfigs = mountConfigs;
  return opts;
}

function runSingleMatch(env, cfg, seed, swapSides) {
  const { HB, game } = env;
  env.reseed(seed);

  const dt = 1 / 30;
  const maxTime = cfg.maxTime || getMaxTime(cfg.sideA, cfg.sideB);
  const maxSteps = Math.round(maxTime / dt);
  const sepX = cfg.sepX || getSepX(cfg.sideA, cfg.sideB);

  const sideLeft = swapSides ? cfg.sideB : cfg.sideA;
  const sideRight = swapSides ? cfg.sideA : cfg.sideB;
  const facLeft = swapSides ? cfg.facB || 'treaty' : cfg.facA || 'treaty';
  const facRight = swapSides ? cfg.facA || 'treaty' : cfg.facB || 'treaty';

  game.arenaMode = 'open';
  game.gameMode = 'skirmish';
  game.playerFaction = facLeft;
  game.enemyFaction = facRight;
  game.allyAiDifficulty = 'veteran';
  game.enemyAiDifficulty = 'veteran';
  game.aiDifficulty = 'veteran';
  game.world.allyAiDifficulty = 'veteran';
  game.world.enemyAiDifficulty = 'veteran';
  game.world.aiDifficulty = 'veteran';
  game.applyMatchupPreset('cruiser_1v1', false);
  game._initMatchEntities();
  game.state = 'PLAYING';
  game.world.ships = [];
  game.world.ais = [];
  game.world.projectiles = [];
  game.world.asteroids = [];
  game.world.beams = [];
  game.world.tethers = [];
  game.world.vortices = [];
  game.world.burnZones = [];
  game.world.fleetOrder = 'engage';
  game.fleetOrder = 'engage';
  game.world.enemyAlerted = true;
  game.world.launchGraceTimer = 0;

  const leftColors = (HB.Factions.getFaction(facLeft) && HB.Factions.getFaction(facLeft).colors) || {
    hull: '#58b8ff',
    trim: '#7dd3fc',
    glow: '#38bdf8'
  };
  const rightColors = (HB.Factions.getFaction(facRight) && HB.Factions.getFaction(facRight).colors) || {
    hull: '#ff6b6b',
    trim: '#fca5a5',
    glow: '#ef4444'
  };

  const leftShips = [];
  const rightShips = [];

  const spawnSide = (specs, team, fac, baseX, baseAngle, colors, prefix, bucket) => {
    const n = specs.length;
    const spacing = n <= 3 ? 280 : n <= 6 ? 190 : 140;
    for (let i = 0; i < n; i++) {
      const col = Math.floor(i / 5);
      const row = i % 5;
      const rowsInCol = Math.min(5, n - col * 5);
      const yOff = (row - (rowsInCol - 1) * 0.5) * spacing;
      const xOff = (baseX < 0 ? -1 : 1) * col * 180;
      const sh = new HB.Ship(
        buildShipSpecOpts(
          HB,
          specs[i],
          team,
          fac,
          game.world.diplomacy,
          `${prefix}_${i}`,
          `${prefix.toUpperCase()}-${i + 1}`,
          baseX + xOff,
          yOff,
          baseAngle,
          colors
        )
      );
      game.world.ships.push(sh);
      bucket.push(sh);
      const ai = HB.createShipAI
        ? HB.createShipAI(sh, { difficulty: 'veteran' })
        : new HB.ShipAI(sh, 'veteran');
      game.world.ais.push(ai);
    }
  };

  spawnSide(sideLeft, 'player', facLeft, -sepX, 0, leftColors, 'l', leftShips);
  spawnSide(sideRight, 'enemy', facRight, sepX, Math.PI, rightColors, 'r', rightShips);

  game.world.player = leftShips[0];
  game.world.enemy = rightShips[0];
  game.playerShip = leftShips[0];
  game.enemyShip = rightShips[0];

  let elapsed = 0;
  let firstContactT = null;
  let firstHullDmgT = null;

  for (let step = 0; step < maxSteps; step++) {
    game._fixedUpdate(dt);
    elapsed += dt;

    if (firstContactT === null || firstHullDmgT === null) {
      for (let i = 0; i < game.world.ships.length; i++) {
        const sh = game.world.ships[i];
        if (firstContactT === null) {
          if (sh.shields) {
            const s = sh.shields;
            if (
              s.front < s.maxFront - 1 ||
              s.left < s.maxLeft - 1 ||
              s.right < s.maxRight - 1 ||
              s.rear < s.maxRear - 1
            ) {
              firstContactT = elapsed;
            }
          } else if (sh.hull < sh.maxHull - 1) {
            firstContactT = elapsed;
          }
        }
        if (firstHullDmgT === null && sh.hull < sh.maxHull - 5) {
          firstHullDmgT = elapsed;
        }
      }
    }

    let aliveL = 0;
    let aliveR = 0;
    for (let i = 0; i < leftShips.length; i++) if (leftShips[i].alive) aliveL++;
    for (let i = 0; i < rightShips.length; i++) if (rightShips[i].alive) aliveR++;
    if (aliveL === 0 || aliveR === 0) break;
  }

  let aliveL = 0;
  let aliveR = 0;
  let hpL = 0;
  let hpR = 0;
  for (let i = 0; i < leftShips.length; i++) {
    if (leftShips[i].alive) aliveL++;
    hpL += Math.max(0, leftShips[i].hull) / leftShips[i].maxHull;
  }
  for (let i = 0; i < rightShips.length; i++) {
    if (rightShips[i].alive) aliveR++;
    hpR += Math.max(0, rightShips[i].hull) / rightShips[i].maxHull;
  }
  hpL /= leftShips.length;
  hpR /= rightShips.length;

  let leftWinner = 'DRAW';
  if (aliveL > 0 && aliveR === 0) leftWinner = 'L';
  else if (aliveR > 0 && aliveL === 0) leftWinner = 'R';

  // Map back to original Side A / Side B
  let winner = 'DRAW';
  if (leftWinner === 'L') winner = swapSides ? 'B' : 'A';
  else if (leftWinner === 'R') winner = swapSides ? 'A' : 'B';

  const hpFracA = swapSides ? hpR : hpL;
  const hpFracB = swapSides ? hpL : hpR;
  const aliveA = swapSides ? aliveR : aliveL;
  const aliveB = swapSides ? aliveL : aliveR;

  return {
    winner,
    elapsed,
    combatT: firstContactT !== null ? elapsed - firstContactT : elapsed,
    firstHullLag: firstContactT !== null && firstHullDmgT !== null ? firstHullDmgT - firstContactT : null,
    hpFracA,
    hpFracB,
    aliveA,
    aliveB
  };
}

// =========================================================================
// WORKER THREAD EXECUTION
// =========================================================================
if (!isMainThread) {
  const { configs, runsPerConfig, workerId } = workerData;
  const scriptSources = loadScriptSources();
  const env = createHeadlessEngine(scriptSources, 100001 + workerId * 7919);

  const results = [];
  for (let ci = 0; ci < configs.length; ci++) {
    const cfg = configs[ci];
    let winsA = 0;
    let winsB = 0;
    let draws = 0;
    let sumElapsed = 0;
    let sumCombat = 0;
    let sumHullLag = 0;
    let hullLagN = 0;
    let sumHpAWin = 0;
    let sumHpBWin = 0;
    const halfRuns = Math.floor(runsPerConfig / 2);

    for (let r = 0; r < runsPerConfig; r++) {
      const swap = r >= halfRuns;
      const seed = ((cfg.idx + 1) * 100003 + r * 9973 + (swap ? 31337 : 0)) >>> 0;
      const m = runSingleMatch(env, cfg, seed, swap);
      if (m.winner === 'A') {
        winsA++;
        sumHpAWin += m.hpFracA;
      } else if (m.winner === 'B') {
        winsB++;
        sumHpBWin += m.hpFracB;
      } else {
        draws++;
      }
      sumElapsed += m.elapsed;
      sumCombat += m.combatT;
      if (m.firstHullLag !== null) {
        sumHullLag += m.firstHullLag;
        hullLagN++;
      }
    }

    const summary = {
      idx: cfg.idx,
      id: cfg.id,
      block: cfg.block,
      category: cfg.category,
      label: cfg.label,
      hullA: cfg.hullA || null,
      presetA: cfg.presetA || null,
      presetB: cfg.presetB || null,
      facA: cfg.facA || 'treaty',
      facB: cfg.facB || 'treaty',
      runs: runsPerConfig,
      winsA,
      winsB,
      draws,
      avgTime: Number((sumElapsed / runsPerConfig).toFixed(1)),
      avgCombatT: Number((sumCombat / runsPerConfig).toFixed(1)),
      avgHullLag: hullLagN > 0 ? Number((sumHullLag / hullLagN).toFixed(1)) : null,
      avgHpAWin: winsA > 0 ? Number(((sumHpAWin / winsA) * 100).toFixed(1)) : null,
      avgHpBWin: winsB > 0 ? Number(((sumHpBWin / winsB) * 100).toFixed(1)) : null
    };
    results.push(summary);
    parentPort.postMessage({ type: 'progress', summary });
  }

  parentPort.postMessage({ type: 'done', results });
  process.exit(0);
}

// =========================================================================
// MAIN THREAD: CONFIG GENERATION + WORKER DISPATCH + STATISTICAL REPORT
// =========================================================================
function buildConfigurations(blockFilter) {
  const configs = [];
  const add = (cfg) => {
    cfg.idx = configs.length;
    configs.push(cfg);
  };

  const F = ['dogfighter', 'swarm_striker', 'close_brawler', 'shield_hunter', 'ion_disruptor'];
  const B = ['torpedo_striker', 'shield_breaker', 'salvo_carpet', 'rail_breacher'];
  const C = [
    'escort_flak',
    'gravity_brawler',
    'storm_mortar',
    'siege_barrage',
    'lance_rotary',
    'railgun_sniper',
    'siphon_duelist',
    'beam_repulsor'
  ];
  const Fr = [
    'broadside_brawler',
    'lance_escort',
    'siphon_fortress',
    'siege_artillery',
    'rocket_salvo_line',
    'beam_guardian',
    'tempo_cruiser',
    'plasma_brawler'
  ];
  const DD = ['ghost_sub', 'rail_lancer', 'breach_hound', 'ion_stalker'];
  const CL = ['line_breaker', 'photon_flagship', 'lance_command', 'siege_mortar'];

  const ship = (hull, preset) => ({ hull, preset });
  const fleet = (hull, presets) => presets.map((p) => ship(hull, p));

  // -----------------------------------------------------------------------
  // BLOCK 1: SAME-CLASS vs SAME-CLASS (66 CONFIGURATIONS)
  // -----------------------------------------------------------------------
  if (blockFilter === 'all' || blockFilter === 'same_class') {
    // 1A. Fighter 1v1 — All C(5,2) = 10 pairs
    for (let i = 0; i < F.length; i++) {
      for (let j = i + 1; j < F.length; j++) {
        add({
          id: `f1v1_${F[i]}_vs_${F[j]}`,
          block: 'same_class',
          category: 'Fighter 1v1',
          label: `Fighter: ${F[i]} vs ${F[j]}`,
          hullA: 'fighter_mk1',
          presetA: F[i],
          presetB: F[j],
          sideA: [ship('fighter_mk1', F[i])],
          sideB: [ship('fighter_mk1', F[j])]
        });
      }
    }

    // 1B. Bomber 1v1 — All C(4,2) = 6 pairs
    for (let i = 0; i < B.length; i++) {
      for (let j = i + 1; j < B.length; j++) {
        add({
          id: `b1v1_${B[i]}_vs_${B[j]}`,
          block: 'same_class',
          category: 'Bomber 1v1',
          label: `Bomber: ${B[i]} vs ${B[j]}`,
          hullA: 'bomber_mk1',
          presetA: B[i],
          presetB: B[j],
          sideA: [ship('bomber_mk1', B[i])],
          sideB: [ship('bomber_mk1', B[j])]
        });
      }
    }

    // 1C. Corvette 1v1 — Balanced 4-regular graph across all 8 presets (16 pairs, each preset plays 4 opponents)
    const corvOffsets = [1, 2];
    const corvSeen = new Set();
    for (let i = 0; i < C.length; i++) {
      for (const off of corvOffsets) {
        const j = (i + off) % C.length;
        const lo = Math.min(i, j);
        const hi = Math.max(i, j);
        const key = `${lo}_${hi}`;
        if (corvSeen.has(key)) continue;
        corvSeen.add(key);
        add({
          id: `c1v1_${C[lo]}_vs_${C[hi]}`,
          block: 'same_class',
          category: 'Corvette 1v1',
          label: `Corvette: ${C[lo]} vs ${C[hi]}`,
          hullA: 'corvette_mk1',
          presetA: C[lo],
          presetB: C[hi],
          sideA: [ship('corvette_mk1', C[lo])],
          sideB: [ship('corvette_mk1', C[hi])]
        });
      }
    }

    // 1D. Frigate 1v1 — Balanced 4-regular graph across all 8 presets (16 pairs, each preset plays 4 opponents)
    const frigSeen = new Set();
    for (let i = 0; i < Fr.length; i++) {
      for (const off of [1, 2]) {
        const j = (i + off) % Fr.length;
        const lo = Math.min(i, j);
        const hi = Math.max(i, j);
        const key = `${lo}_${hi}`;
        if (frigSeen.has(key)) continue;
        frigSeen.add(key);
        add({
          id: `fr1v1_${Fr[lo]}_vs_${Fr[hi]}`,
          block: 'same_class',
          category: 'Frigate 1v1',
          label: `Frigate: ${Fr[lo]} vs ${Fr[hi]}`,
          hullA: 'frigate_mk1',
          presetA: Fr[lo],
          presetB: Fr[hi],
          sideA: [ship('frigate_mk1', Fr[lo])],
          sideB: [ship('frigate_mk1', Fr[hi])]
        });
      }
    }

    // 1E. Destroyer 1v1 — All C(4,2) = 6 pairs
    for (let i = 0; i < DD.length; i++) {
      for (let j = i + 1; j < DD.length; j++) {
        add({
          id: `dd1v1_${DD[i]}_vs_${DD[j]}`,
          block: 'same_class',
          category: 'Destroyer 1v1',
          label: `Destroyer: ${DD[i]} vs ${DD[j]}`,
          hullA: 'destroyer_mk1',
          presetA: DD[i],
          presetB: DD[j],
          sideA: [ship('destroyer_mk1', DD[i])],
          sideB: [ship('destroyer_mk1', DD[j])]
        });
      }
    }

    // 1F. Cruiser 1v1 — All C(4,2) = 6 pairs
    for (let i = 0; i < CL.length; i++) {
      for (let j = i + 1; j < CL.length; j++) {
        add({
          id: `cl1v1_${CL[i]}_vs_${CL[j]}`,
          block: 'same_class',
          category: 'Cruiser 1v1',
          label: `Cruiser: ${CL[i]} vs ${CL[j]}`,
          hullA: 'cruiser_mk1',
          presetA: CL[i],
          presetB: CL[j],
          sideA: [ship('cruiser_mk1', CL[i])],
          sideB: [ship('cruiser_mk1', CL[j])]
        });
      }
    }

    // 1G. Same-Class Squad vs Squad (6 configs)
    add({
      id: 'same_3v3_fighters',
      block: 'same_class',
      category: 'Same-Class Squads',
      label: '3v3 Fighters (Dogfighter/Swarm/Brawler vs Hunter/Ion/Dogfighter)',
      sideA: fleet('fighter_mk1', ['dogfighter', 'swarm_striker', 'close_brawler']),
      sideB: fleet('fighter_mk1', ['shield_hunter', 'ion_disruptor', 'dogfighter'])
    });
    add({
      id: 'same_3v3_bombers',
      block: 'same_class',
      category: 'Same-Class Squads',
      label: '3v3 Bombers (Torp/Breaker/Salvo vs Rail/Torp/Breaker)',
      sideA: fleet('bomber_mk1', ['torpedo_striker', 'shield_breaker', 'salvo_carpet']),
      sideB: fleet('bomber_mk1', ['rail_breacher', 'torpedo_striker', 'shield_breaker'])
    });
    add({
      id: 'same_2v2_corvettes',
      block: 'same_class',
      category: 'Same-Class Squads',
      label: '2v2 Corvettes (Escort+Rail vs Brawler+Siege)',
      sideA: fleet('corvette_mk1', ['escort_flak', 'railgun_sniper']),
      sideB: fleet('corvette_mk1', ['gravity_brawler', 'siege_barrage'])
    });
    add({
      id: 'same_2v2_frigates',
      block: 'same_class',
      category: 'Same-Class Squads',
      label: '2v2 Frigates (Brawler+Lance vs Artillery+Rocket)',
      sideA: fleet('frigate_mk1', ['broadside_brawler', 'lance_escort']),
      sideB: fleet('frigate_mk1', ['siege_artillery', 'rocket_salvo_line'])
    });
    add({
      id: 'same_2v2_destroyers',
      block: 'same_class',
      category: 'Same-Class Squads',
      label: '2v2 Destroyers (Ghost+Rail vs Breach+Ion)',
      sideA: fleet('destroyer_mk1', ['ghost_sub', 'rail_lancer']),
      sideB: fleet('destroyer_mk1', ['breach_hound', 'ion_stalker'])
    });
    add({
      id: 'same_2v2_cruisers',
      block: 'same_class',
      category: 'Same-Class Squads',
      label: '2v2 Cruisers (Line+Photon vs Lance+Mortar)',
      sideA: fleet('cruiser_mk1', ['line_breaker', 'photon_flagship']),
      sideB: fleet('cruiser_mk1', ['lance_command', 'siege_mortar'])
    });
  }

  // -----------------------------------------------------------------------
  // BLOCK 2: CROSS-CLASS MULTI-SHIP EQUAL-POINT PARITY (54 CONFIGURATIONS)
  // Point scale: Fighter=1, Bomber=2, Corvette=3, Frigate=9, Destroyer=18, Cruiser=27
  // -----------------------------------------------------------------------
  if (blockFilter === 'all' || blockFilter === 'cross_class') {
    // 2A. 1 Bomber (2pt) vs 2 Fighters (2pt) — 4 configs
    const fighterPairs = [
      ['dogfighter', 'close_brawler'],
      ['swarm_striker', 'shield_hunter'],
      ['dogfighter', 'ion_disruptor'],
      ['close_brawler', 'swarm_striker']
    ];
    for (let i = 0; i < B.length; i++) {
      add({
        id: `cross_1b_vs_2f_${i}`,
        block: 'cross_class',
        category: '1 Bomber (2pt) vs 2 Fighters (2pt)',
        label: `1 Bomber (${B[i]}) vs 2 Fighters (${fighterPairs[i].join('+')})`,
        sideA: [ship('bomber_mk1', B[i])],
        sideB: fleet('fighter_mk1', fighterPairs[i])
      });
    }

    // 2B. 1 Corvette (3pt) vs 3 Fighters (3pt) — 6 configs
    const corvVsF = [
      ['escort_flak', ['dogfighter', 'swarm_striker', 'close_brawler']],
      ['gravity_brawler', ['dogfighter', 'shield_hunter', 'ion_disruptor']],
      ['lance_rotary', ['swarm_striker', 'close_brawler', 'shield_hunter']],
      ['railgun_sniper', ['dogfighter', 'dogfighter', 'close_brawler']],
      ['storm_mortar', ['swarm_striker', 'ion_disruptor', 'shield_hunter']],
      ['siphon_duelist', ['dogfighter', 'close_brawler', 'ion_disruptor']]
    ];
    corvVsF.forEach(([cp, fps], i) => {
      add({
        id: `cross_1c_vs_3f_${i}`,
        block: 'cross_class',
        category: '1 Corvette (3pt) vs 3 Fighters (3pt)',
        label: `1 Corvette (${cp}) vs 3 Fighters`,
        sideA: [ship('corvette_mk1', cp)],
        sideB: fleet('fighter_mk1', fps)
      });
    });

    // 2C. 2 Corvettes (6pt) vs 3 Bombers (6pt) — 4 configs
    const c2vB3 = [
      [['escort_flak', 'lance_rotary'], ['torpedo_striker', 'shield_breaker', 'salvo_carpet']],
      [['gravity_brawler', 'railgun_sniper'], ['rail_breacher', 'torpedo_striker', 'salvo_carpet']],
      [['storm_mortar', 'siege_barrage'], ['shield_breaker', 'rail_breacher', 'torpedo_striker']],
      [['siphon_duelist', 'beam_repulsor'], ['torpedo_striker', 'shield_breaker', 'rail_breacher']]
    ];
    c2vB3.forEach(([cs, bs], i) => {
      add({
        id: `cross_2c_vs_3b_${i}`,
        block: 'cross_class',
        category: '2 Corvettes (6pt) vs 3 Bombers (6pt)',
        label: `2 Corvettes (${cs.join('+')}) vs 3 Bombers`,
        sideA: fleet('corvette_mk1', cs),
        sideB: fleet('bomber_mk1', bs)
      });
    });

    // 2D. 1 Frigate (9pt) vs 3 Corvettes (9pt) — 8 configs (every Frigate preset!)
    const corvTrios = [
      ['escort_flak', 'railgun_sniper', 'gravity_brawler'],
      ['lance_rotary', 'siege_barrage', 'siphon_duelist'],
      ['storm_mortar', 'beam_repulsor', 'escort_flak'],
      ['railgun_sniper', 'lance_rotary', 'siege_barrage'],
      ['gravity_brawler', 'siphon_duelist', 'storm_mortar'],
      ['escort_flak', 'beam_repulsor', 'railgun_sniper'],
      ['siege_barrage', 'gravity_brawler', 'lance_rotary'],
      ['siphon_duelist', 'storm_mortar', 'beam_repulsor']
    ];
    for (let i = 0; i < Fr.length; i++) {
      add({
        id: `cross_1fr_vs_3c_${i}`,
        block: 'cross_class',
        category: '1 Frigate (9pt) vs 3 Corvettes (9pt)',
        label: `1 Frigate (${Fr[i]}) vs 3 Corvettes`,
        sideA: [ship('frigate_mk1', Fr[i])],
        sideB: fleet('corvette_mk1', corvTrios[i])
      });
    }

    // 2E. 1 Frigate (9pt) vs 4 Bombers + 1 Fighter (9pt) — 4 configs
    const frigVsBombers = ['broadside_brawler', 'lance_escort', 'siege_artillery', 'plasma_brawler'];
    frigVsBombers.forEach((fp, i) => {
      add({
        id: `cross_1fr_vs_4b1f_${i}`,
        block: 'cross_class',
        category: '1 Frigate (9pt) vs 4 Bombers + 1 Fighter (9pt)',
        label: `1 Frigate (${fp}) vs 4 Bombers + 1 Fighter`,
        sideA: [ship('frigate_mk1', fp)],
        sideB: fleet('bomber_mk1', B).concat([ship('fighter_mk1', F[i])])
      });
    });

    // 2F. 1 Frigate (9pt) vs 1 Corvette + 6 Fighters (9pt) — 4 configs
    const frigVsScreen = [
      ['broadside_brawler', 'escort_flak'],
      ['beam_guardian', 'lance_rotary'],
      ['rocket_salvo_line', 'railgun_sniper'],
      ['tempo_cruiser', 'gravity_brawler']
    ];
    frigVsScreen.forEach(([fp, cp], i) => {
      add({
        id: `cross_1fr_vs_1c6f_${i}`,
        block: 'cross_class',
        category: '1 Frigate (9pt) vs 1 Corvette + 6 Fighters (9pt)',
        label: `1 Frigate (${fp}) vs 1 Corvette (${cp}) + 6 Fighters`,
        sideA: [ship('frigate_mk1', fp)],
        sideB: [ship('corvette_mk1', cp)].concat(
          fleet('fighter_mk1', [
            'dogfighter',
            'swarm_striker',
            'close_brawler',
            'shield_hunter',
            'ion_disruptor',
            'dogfighter'
          ])
        )
      });
    });

    // 2G. 1 Destroyer (18pt) vs 2 Frigates (18pt) — 6 configs (all 4 DD presets!)
    const ddVs2Fr = [
      ['ghost_sub', ['broadside_brawler', 'lance_escort']],
      ['rail_lancer', ['siege_artillery', 'plasma_brawler']],
      ['breach_hound', ['siphon_fortress', 'rocket_salvo_line']],
      ['ion_stalker', ['beam_guardian', 'tempo_cruiser']],
      ['ghost_sub', ['rocket_salvo_line', 'plasma_brawler']],
      ['rail_lancer', ['broadside_brawler', 'beam_guardian']]
    ];
    ddVs2Fr.forEach(([dp, frs], i) => {
      add({
        id: `cross_1dd_vs_2fr_${i}`,
        block: 'cross_class',
        category: '1 Destroyer (18pt) vs 2 Frigates (18pt)',
        label: `1 Destroyer (${dp}) vs 2 Frigates (${frs.join('+')})`,
        sideA: [ship('destroyer_mk1', dp)],
        sideB: fleet('frigate_mk1', frs)
      });
    });

    // 2H. 1 Destroyer (18pt) vs 1 Frigate + 3 Corvettes (18pt) — 4 configs
    const ddVsMixed = [
      ['ghost_sub', 'broadside_brawler', ['escort_flak', 'railgun_sniper', 'lance_rotary']],
      ['rail_lancer', 'lance_escort', ['gravity_brawler', 'siege_barrage', 'storm_mortar']],
      ['breach_hound', 'siege_artillery', ['escort_flak', 'siphon_duelist', 'beam_repulsor']],
      ['ion_stalker', 'plasma_brawler', ['railgun_sniper', 'gravity_brawler', 'escort_flak']]
    ];
    ddVsMixed.forEach(([dp, fp, cs], i) => {
      add({
        id: `cross_1dd_vs_1fr3c_${i}`,
        block: 'cross_class',
        category: '1 Destroyer (18pt) vs 1 Frigate + 3 Corvettes (18pt)',
        label: `1 Destroyer (${dp}) vs 1 Frigate (${fp}) + 3 Corvettes`,
        sideA: [ship('destroyer_mk1', dp)],
        sideB: [ship('frigate_mk1', fp)].concat(fleet('corvette_mk1', cs))
      });
    });

    // 2I. 1 Cruiser (27pt) vs 3 Frigates (27pt) — 6 configs (all 4 CL presets!)
    const clVs3Fr = [
      ['line_breaker', ['broadside_brawler', 'lance_escort', 'siege_artillery']],
      ['photon_flagship', ['rocket_salvo_line', 'beam_guardian', 'plasma_brawler']],
      ['lance_command', ['siphon_fortress', 'tempo_cruiser', 'broadside_brawler']],
      ['siege_mortar', ['lance_escort', 'siege_artillery', 'plasma_brawler']],
      ['line_breaker', ['rocket_salvo_line', 'siphon_fortress', 'tempo_cruiser']],
      ['photon_flagship', ['broadside_brawler', 'beam_guardian', 'siege_artillery']]
    ];
    clVs3Fr.forEach(([clp, frs], i) => {
      add({
        id: `cross_1cl_vs_3fr_${i}`,
        block: 'cross_class',
        category: '1 Cruiser (27pt) vs 3 Frigates (27pt)',
        label: `1 Cruiser (${clp}) vs 3 Frigates`,
        sideA: [ship('cruiser_mk1', clp)],
        sideB: fleet('frigate_mk1', frs)
      });
    });

    // 2J. 1 Cruiser (27pt) vs 1 Destroyer + 1 Frigate (27pt) — 4 configs
    const clVsDdFr = [
      ['line_breaker', 'ghost_sub', 'broadside_brawler'],
      ['photon_flagship', 'rail_lancer', 'lance_escort'],
      ['lance_command', 'breach_hound', 'siege_artillery'],
      ['siege_mortar', 'ion_stalker', 'plasma_brawler']
    ];
    clVsDdFr.forEach(([clp, dp, fp], i) => {
      add({
        id: `cross_1cl_vs_1dd1fr_${i}`,
        block: 'cross_class',
        category: '1 Cruiser (27pt) vs 1 Destroyer + 1 Frigate (27pt)',
        label: `1 Cruiser (${clp}) vs ${dp} + ${fp}`,
        sideA: [ship('cruiser_mk1', clp)],
        sideB: [ship('destroyer_mk1', dp), ship('frigate_mk1', fp)]
      });
    });

    // 2K. 1 Cruiser (27pt) vs 2 Frigates + 3 Corvettes (27pt) — 2 configs
    add({
      id: 'cross_1cl_vs_2fr3c_0',
      block: 'cross_class',
      category: '1 Cruiser (27pt) vs 2 Frigates + 3 Corvettes (27pt)',
      label: '1 Cruiser (line_breaker) vs 2 Frigates + 3 Corvettes',
      sideA: [ship('cruiser_mk1', 'line_breaker')],
      sideB: fleet('frigate_mk1', ['broadside_brawler', 'lance_escort']).concat(
        fleet('corvette_mk1', ['escort_flak', 'railgun_sniper', 'gravity_brawler'])
      )
    });
    add({
      id: 'cross_1cl_vs_2fr3c_1',
      block: 'cross_class',
      category: '1 Cruiser (27pt) vs 2 Frigates + 3 Corvettes (27pt)',
      label: '1 Cruiser (photon_flagship) vs 2 Frigates + 3 Corvettes',
      sideA: [ship('cruiser_mk1', 'photon_flagship')],
      sideB: fleet('frigate_mk1', ['siege_artillery', 'plasma_brawler']).concat(
        fleet('corvette_mk1', ['lance_rotary', 'siege_barrage', 'storm_mortar'])
      )
    });

    // 2L. 2 Destroyers (36pt) vs 1 Cruiser + 1 Frigate (36pt) — 2 configs
    add({
      id: 'cross_2dd_vs_1cl1fr_0',
      block: 'cross_class',
      category: '2 Destroyers (36pt) vs 1 Cruiser + 1 Frigate (36pt)',
      label: '2 Destroyers (ghost+rail) vs Cruiser (line) + Frigate (brawler)',
      sideA: fleet('destroyer_mk1', ['ghost_sub', 'rail_lancer']),
      sideB: [ship('cruiser_mk1', 'line_breaker'), ship('frigate_mk1', 'broadside_brawler')]
    });
    add({
      id: 'cross_2dd_vs_1cl1fr_1',
      block: 'cross_class',
      category: '2 Destroyers (36pt) vs 1 Cruiser + 1 Frigate (36pt)',
      label: '2 Destroyers (breach+ion) vs Cruiser (photon) + Frigate (lance)',
      sideA: fleet('destroyer_mk1', ['breach_hound', 'ion_stalker']),
      sideB: [ship('cruiser_mk1', 'photon_flagship'), ship('frigate_mk1', 'lance_escort')]
    });
  }

  // -----------------------------------------------------------------------
  // BLOCK 3: FACTION BASE-HULL PARITY (12 CONFIGURATIONS)
  // Pure base hulls + faction traits, mirrored presets across all 4 warship tiers
  // -----------------------------------------------------------------------
  if (blockFilter === 'all' || blockFilter === 'factions') {
    const facPairs = [
      ['treaty', 'concord'],
      ['treaty', 'freehold'],
      ['concord', 'freehold']
    ];
    const hullSamples = [
      ['corvette_mk1', 'escort_flak', 'Corvette'],
      ['frigate_mk1', 'broadside_brawler', 'Frigate'],
      ['destroyer_mk1', 'breach_hound', 'Destroyer'],
      ['cruiser_mk1', 'line_breaker', 'Cruiser']
    ];
    for (const [hull, preset, hLabel] of hullSamples) {
      for (const [fa, fb] of facPairs) {
        add({
          id: `fac_${hull}_${fa}_vs_${fb}`,
          block: 'factions',
          category: `Faction Parity (${hLabel})`,
          label: `${hLabel} (${preset}): ${fa} vs ${fb}`,
          hullA: hull,
          presetA: preset,
          presetB: preset,
          facA: fa,
          facB: fb,
          sideA: [ship(hull, preset)],
          sideB: [ship(hull, preset)]
        });
      }
    }
  }

  return configs;
}

function summarizeResults(results, runsPerConfig, elapsedSec) {
  console.log('\n================================================================================');
  console.log(
    `BITTER ORBIT — OVERNIGHT BALANCE PASS SUMMARY (${results.length} configs × ${runsPerConfig} = ${
      results.length * runsPerConfig
    } matches in ${elapsedSec.toFixed(1)}s)`
  );
  console.log('================================================================================');

  // 1. Same-Class Preset Leaderboards
  const sameClassCats = [
    'Fighter 1v1',
    'Bomber 1v1',
    'Corvette 1v1',
    'Frigate 1v1',
    'Destroyer 1v1',
    'Cruiser 1v1'
  ];
  const presetStatsByCat = {};
  const outliers = [];

  for (const cat of sameClassCats) {
    const rows = results.filter((r) => r.category === cat);
    if (rows.length === 0) continue;
    const byPreset = {};
    const ensure = (p) => {
      if (!byPreset[p]) byPreset[p] = { preset: p, wins: 0, losses: 0, draws: 0, total: 0, sumT: 0 };
      return byPreset[p];
    };
    for (const r of rows) {
      const a = ensure(r.presetA);
      const b = ensure(r.presetB);
      a.wins += r.winsA;
      a.losses += r.winsB;
      a.draws += r.draws;
      a.total += r.runs;
      a.sumT += r.avgTime * r.runs;
      b.wins += r.winsB;
      b.losses += r.winsA;
      b.draws += r.draws;
      b.total += r.runs;
      b.sumT += r.avgTime * r.runs;
    }
    const list = Object.values(byPreset).sort((x, y) => y.wins / y.total - x.wins / x.total);
    presetStatsByCat[cat] = list;
    const avgCatTime = rows.reduce((s, r) => s + r.avgTime, 0) / rows.length;
    const avgDrawPct = (rows.reduce((s, r) => s + r.draws, 0) / (rows.length * runsPerConfig)) * 100;
    console.log(`\n--- ${cat} (avg time ${avgCatTime.toFixed(1)}s, draws ${avgDrawPct.toFixed(1)}%) ---`);
    console.log(`  ${'Preset'.padEnd(22)} ${'W-L-D'.padStart(12)} ${'Win%'.padStart(7)} ${'95% CI'.padStart(15)} ${'AvgT'.padStart(7)}  Flag`);
    for (const p of list) {
      const ci = wilsonCI(p.wins, p.total);
      const avgT = p.sumT / p.total;
      let flag = '';
      if (ci.pct < 32) {
        flag = 'WEAK';
        outliers.push(`${cat} / ${p.preset}: ${ci.pct.toFixed(1)}% [${ci.lo.toFixed(1)}-${ci.hi.toFixed(1)}%] (WEAK)`);
      } else if (ci.pct > 68) {
        flag = 'STRONG';
        outliers.push(`${cat} / ${p.preset}: ${ci.pct.toFixed(1)}% [${ci.lo.toFixed(1)}-${ci.hi.toFixed(1)}%] (STRONG)`);
      }
      console.log(
        `  ${p.preset.padEnd(22)} ${`${p.wins}-${p.losses}-${p.draws}`.padStart(12)} ${ci.pct
          .toFixed(1)
          .padStart(6)}% ${`[${ci.lo.toFixed(1)}-${ci.hi.toFixed(1)}%]`.padStart(15)} ${avgT
          .toFixed(1)
          .padStart(6)}s  ${flag}`
      );
    }
  }

  // Same-Class Squads
  const squads = results.filter((r) => r.category === 'Same-Class Squads');
  if (squads.length > 0) {
    console.log('\n--- Same-Class Multi-Ship Squads ---');
    for (const r of squads) {
      const ci = wilsonCI(r.winsA, r.runs);
      console.log(
        `  ${r.label.padEnd(60)} A:${r.winsA}/${r.runs} (${ci.pct.toFixed(1)}% [${ci.lo.toFixed(
          1
        )}-${ci.hi.toFixed(1)}%]) D:${r.draws} T:${r.avgTime}s`
      );
    }
  }

  // 2. Cross-Class Multi-Ship Equal-Point Parity Table
  const crossRows = results.filter((r) => r.block === 'cross_class');
  const crossByCat = {};
  if (crossRows.length > 0) {
    console.log('\n--- CROSS-CLASS MULTI-SHIP EQUAL-POINT PARITY ---');
    console.log(
      `  ${'Matchup Bracket'.padEnd(50)} ${'N'.padStart(5)} ${'SideA%'.padStart(7)} ${'95% CI'.padStart(
        15
      )} ${'Draws'.padStart(6)} ${'AvgT'.padStart(7)}  Status`
    );
    const catOrder = [];
    for (const r of crossRows) {
      if (!crossByCat[r.category]) {
        crossByCat[r.category] = { winsA: 0, winsB: 0, draws: 0, runs: 0, sumT: 0, configs: [] };
        catOrder.push(r.category);
      }
      const g = crossByCat[r.category];
      g.winsA += r.winsA;
      g.winsB += r.winsB;
      g.draws += r.draws;
      g.runs += r.runs;
      g.sumT += r.avgTime * r.runs;
      g.configs.push(r);
    }
    for (const cat of catOrder) {
      const g = crossByCat[cat];
      const ci = wilsonCI(g.winsA, g.runs);
      const avgT = g.sumT / g.runs;
      const drawPct = (g.draws / g.runs) * 100;
      let status = 'OK';
      if (ci.pct < 38 || ci.pct > 62) {
        status = ci.pct < 38 ? 'SIDE-B FAV' : 'SIDE-A FAV';
        outliers.push(`${cat}: Side A ${ci.pct.toFixed(1)}% [${ci.lo.toFixed(1)}-${ci.hi.toFixed(1)}%] (${status})`);
      }
      console.log(
        `  ${cat.padEnd(50)} ${String(g.runs).padStart(5)} ${ci.pct.toFixed(1).padStart(6)}% ${`[${ci.lo.toFixed(
          1
        )}-${ci.hi.toFixed(1)}%]`.padStart(15)} ${`${drawPct.toFixed(0)}%`.padStart(6)} ${avgT
          .toFixed(1)
          .padStart(6)}s  ${status}`
      );
    }
  }

  // 3. Faction Base-Hull Parity
  const facRows = results.filter((r) => r.block === 'factions');
  const facAgg = {};
  if (facRows.length > 0) {
    console.log('\n--- FACTION BASE-HULL PARITY (NO CUSTOM ARMOR/SHIELD/ENGINE) ---');
    for (const f of ['treaty', 'concord', 'freehold']) {
      facAgg[f] = { wins: 0, losses: 0, draws: 0, total: 0 };
    }
    for (const r of facRows) {
      facAgg[r.facA].wins += r.winsA;
      facAgg[r.facA].losses += r.winsB;
      facAgg[r.facA].draws += r.draws;
      facAgg[r.facA].total += r.runs;
      facAgg[r.facB].wins += r.winsB;
      facAgg[r.facB].losses += r.winsA;
      facAgg[r.facB].draws += r.draws;
      facAgg[r.facB].total += r.runs;
      const ci = wilsonCI(r.winsA, r.runs);
      console.log(
        `  ${r.label.padEnd(46)} ${r.facA} ${r.winsA}/${r.runs} (${ci.pct.toFixed(1)}% [${ci.lo.toFixed(
          1
        )}-${ci.hi.toFixed(1)}%]) D:${r.draws} T:${r.avgTime}s`
      );
    }
    console.log('  -- Overall Faction Win Rate --');
    for (const f of ['treaty', 'concord', 'freehold']) {
      const s = facAgg[f];
      const ci = wilsonCI(s.wins, s.total);
      const flag = ci.pct < 40 || ci.pct > 60 ? 'SKEW' : 'OK';
      if (flag === 'SKEW') outliers.push(`Faction ${f}: ${ci.pct.toFixed(1)}% [${ci.lo.toFixed(1)}-${ci.hi.toFixed(1)}%]`);
      console.log(
        `    ${f.toUpperCase().padEnd(10)} ${s.wins}-${s.losses}-${s.draws}  ${ci.pct.toFixed(
          1
        )}% [${ci.lo.toFixed(1)}-${ci.hi.toFixed(1)}%]  ${flag}`
      );
    }
  }

  console.log(`\n--- OUTLIERS FLAGGED (${outliers.length}) ---`);
  if (outliers.length === 0) {
    console.log('  NONE — All brackets within healthy parity!');
  } else {
    outliers.forEach((o) => console.log(`  * ${o}`));
  }

  return { presetStatsByCat, crossByCat, facAgg, outliers };
}

async function main() {
  const args = process.argv.slice(2);
  const runsArg = args.find((a) => a.startsWith('--runs='));
  const blockArg = args.find((a) => a.startsWith('--block='));
  const outArg = args.find((a) => a.startsWith('--out='));
  const workersArg = args.find((a) => a.startsWith('--workers='));
  const shardArg = args.find((a) => a.startsWith('--shard='));
  const mergeArg = args.find((a) => a.startsWith('--merge='));
  const matchArg = args.find((a) => a.startsWith('--match='));

  const outPath = outArg ? outArg.split('=')[1] : '';

  if (mergeArg) {
    const files = mergeArg
      .split('=')[1]
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const byIdx = new Map();
    let totalElapsed = 0;
    let runsPerConfig = 50;
    for (const f of files) {
      const data = JSON.parse(fs.readFileSync(path.resolve(ROOT, f), 'utf8'));
      runsPerConfig = data.runsPerConfig || runsPerConfig;
      totalElapsed += Number(data.elapsedSec || 0);
      if (Array.isArray(data.results)) {
        for (const r of data.results) byIdx.set(r.idx, r);
      }
    }
    const mergedResults = Array.from(byIdx.values()).sort((a, b) => a.idx - b.idx);
    const summary = summarizeResults(mergedResults, runsPerConfig, totalElapsed);
    if (outPath) {
      const absOut = path.resolve(ROOT, outPath);
      fs.mkdirSync(path.dirname(absOut), { recursive: true });
      fs.writeFileSync(
        absOut,
        JSON.stringify(
          {
            generatedAt: new Date().toISOString(),
            configCount: mergedResults.length,
            runsPerConfig,
            totalMatches: mergedResults.reduce((s, r) => s + r.runs, 0),
            elapsedSec: Number(totalElapsed.toFixed(2)),
            results: mergedResults,
            outliers: summary.outliers
          },
          null,
          2
        )
      );
      console.log(`\nSaved merged JSON report -> ${absOut}`);
    }
    return;
  }

  const runsPerConfig = runsArg ? Math.max(2, parseInt(runsArg.split('=')[1], 10)) : 50;
  const blockFilter = blockArg ? blockArg.split('=')[1] : 'all';
  const numWorkers = workersArg
    ? Math.max(1, parseInt(workersArg.split('=')[1], 10))
    : Math.max(1, Math.min(os.cpus().length, 4));

  let configs = buildConfigurations(blockFilter);
  let shardLabel = '';
  if (matchArg) {
    const needle = matchArg.split('=')[1];
    configs = configs.filter((c) => JSON.stringify(c).includes(needle));
    shardLabel += ` [match=${needle}]`;
  }
  if (shardArg) {
    const [kStr, mStr] = shardArg.split('=')[1].split('/');
    const shardK = Math.max(1, parseInt(kStr, 10));
    const shardM = Math.max(1, parseInt(mStr, 10));
    configs = configs.filter((_, i) => i % shardM === shardK - 1);
    shardLabel += ` [shard ${shardK}/${shardM}]`;
  }
  const totalMatches = configs.length * runsPerConfig;
  console.log(
    `Starting Overnight Balance Pass${shardLabel}: ${configs.length} configs × ${runsPerConfig} runs = ${totalMatches} matches across ${numWorkers} worker(s)...`
  );

  // Interleave configs across workers so heavy Cruiser/multi-ship configs balance evenly
  const buckets = Array.from({ length: numWorkers }, () => []);
  configs.forEach((cfg, i) => buckets[i % numWorkers].push(cfg));

  const t0 = Date.now();
  let completedConfigs = 0;
  const allResults = [];

  await Promise.all(
    buckets.map(
      (bucket, workerId) =>
        new Promise((resolve, reject) => {
          if (bucket.length === 0) return resolve();
          const w = new Worker(__filename, {
            workerData: { configs: bucket, runsPerConfig, workerId }
          });
          w.on('message', (msg) => {
            if (msg.type === 'progress') {
              completedConfigs++;
              if (completedConfigs % 12 === 0 || completedConfigs === configs.length) {
                const elapsed = (Date.now() - t0) / 1000;
                const pct = ((completedConfigs / configs.length) * 100).toFixed(0);
                console.log(
                  `  [${pct.padStart(3)}%] ${completedConfigs}/${configs.length} configs (${
                    completedConfigs * runsPerConfig
                  }/${totalMatches} matches) — ${elapsed.toFixed(1)}s`
                );
              }
            } else if (msg.type === 'done') {
              allResults.push(...msg.results);
            }
          });
          w.on('error', reject);
          w.on('exit', (code) => {
            if (code !== 0) reject(new Error(`Worker ${workerId} exited with code ${code}`));
            else resolve();
          });
        })
    )
  );

  allResults.sort((a, b) => a.idx - b.idx);
  const elapsedSec = (Date.now() - t0) / 1000;
  const summary = summarizeResults(allResults, runsPerConfig, elapsedSec);

  if (outPath) {
    const absOut = path.resolve(ROOT, outPath);
    fs.mkdirSync(path.dirname(absOut), { recursive: true });
    fs.writeFileSync(
      absOut,
      JSON.stringify(
        {
          generatedAt: new Date().toISOString(),
          configCount: configs.length,
          runsPerConfig,
          totalMatches,
          elapsedSec: Number(elapsedSec.toFixed(2)),
          results: allResults,
          outliers: summary.outliers
        },
        null,
        2
      )
    );
    console.log(`\nSaved full JSON report -> ${absOut}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
