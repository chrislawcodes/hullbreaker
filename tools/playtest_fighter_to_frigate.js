#!/usr/bin/env node
'use strict';

/**
 * BITTER ORBIT — Fighter-to-Frigate Automated Playtest & Loadout Parity Suite
 *
 * Covers the full Fighter (1pt) -> Bomber (2pt) -> Corvette (3pt) -> Frigate (9pt)
 * Core-15 combat ladder across weapon loadout combinations:
 *
 *   Section 1: Fighter Internal Weapon Parity (LMB Autocannon vs Shrapnel, RMB Rockets vs Interceptors)
 *   Section 2: Fighter vs Bomber Counter Hierarchy (1v1 across all loadouts & 2v1)
 *   Section 3: Bombers vs Warships (PD CIWS counterplay, Pincer anti-ship evasion, Ion Beam support)
 *   Section 4: Corvette Anti-Craft Screen & Internal Weapon Parity (vs 3 Fighters + LMB/RMB/MMB 1v1)
 *   Section 5: Frigate Internal Weapon Parity & 9pt Tier Parity (LMB/RMB/MMB 1v1 + 3 Corvettes vs Frigate)
 *
 * Usage:
 *   node tools/playtest_fighter_to_frigate.js                 # Full suite (31 brackets, ~40s)
 *   node tools/playtest_fighter_to_frigate.js --fast          # Quick iteration (~16s)
 *   node tools/playtest_fighter_to_frigate.js --section 3     # Run single section (1..5)
 *   node tools/playtest_fighter_to_frigate.js --json out.json # Export structured JSON report
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');

const REPO_ROOT = path.resolve(__dirname, '..');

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
        } else if (f) {
          classes.add(c);
        } else {
          classes.delete(c);
        }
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
  const indexHtml = fs.readFileSync(path.join(REPO_ROOT, 'index.html'), 'utf8');
  const scriptFiles = [...indexHtml.matchAll(/<script[^>]*src="([^"]+)"/g)]
    .map((m) => m[1].split('?')[0])
    .filter((f) => f !== 'js/main.js');
  return scriptFiles.map((rel) => ({
    rel,
    code: fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8')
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
  if (HB.EffectsManager && HB.EffectsManager.prototype) {
    for (const k of Object.getOwnPropertyNames(HB.EffectsManager.prototype)) {
      if (k !== 'constructor' && typeof HB.EffectsManager.prototype[k] === 'function') {
        HB.EffectsManager.prototype[k] = () => {};
      }
    }
  }
  if (HB.AudioEngine && HB.AudioEngine.prototype) {
    for (const k of Object.getOwnPropertyNames(HB.AudioEngine.prototype)) {
      if (k !== 'constructor' && typeof HB.AudioEngine.prototype[k] === 'function') {
        HB.AudioEngine.prototype[k] = () => {};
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

function buildShipOpts(HB, spec, team, diplomacy, id, name, x, y, angle, colors) {
  const hull = spec.hull;
  let weaponLoadout = null;
  let mountConfigs = null;
  if (hull === 'fighter_mk1') {
    weaponLoadout = [spec.lmb || 'ballistic_stream', spec.rmb || 'dumbfire_rocket'];
  } else if (hull === 'bomber_mk1') {
    mountConfigs = HB.Data.cloneBomberPresetMounts(spec.preset || 'torpedo_striker');
  } else if (hull === 'corvette_mk1') {
    mountConfigs = HB.Data.cloneCorvettePresetMounts(spec.preset || 'escort_flak');
  } else if (hull === 'frigate_mk1') {
    mountConfigs = HB.Data.cloneFrigatePresetMounts(spec.preset || 'broadside_brawler');
  }
  if (mountConfigs && spec.overrides) {
    for (const [mountId, patch] of Object.entries(spec.overrides)) {
      mountConfigs[mountId] = Object.assign({}, mountConfigs[mountId], patch);
    }
  }
  const subsystems = HB.Data.normalizeSubsystems(
    { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'standard', targeting: 'standard' },
    'treaty'
  );
  const opts = {
    id,
    name,
    team,
    factionId: 'treaty',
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

function runMatch(env, job) {
  const { HB, game } = env;
  env.reseed(job.seed);
  const dt = 1 / 30;
  const maxSteps = Math.round((job.maxSec || 110) / dt);
  const swapSides = Boolean(job.swapSides);
  const sideLeft = swapSides ? job.sideB : job.sideA;
  const sideRight = swapSides ? job.sideA : job.sideB;

  game.arenaMode = 'open';
  game.gameMode = 'skirmish';
  game.playerFaction = 'treaty';
  game.enemyFaction = 'treaty';
  game.allyAiDifficulty = 'veteran';
  game.enemyAiDifficulty = 'veteran';
  game.aiDifficulty = 'veteran';
  game.world.allyAiDifficulty = 'veteran';
  game.world.enemyAiDifficulty = 'veteran';
  game.world.aiDifficulty = 'veteran';
  game.applyMatchupPreset('fighter_1v1', false);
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

  const leftColors = { hull: '#58b8ff', trim: '#7dd3fc', glow: '#38bdf8' };
  const rightColors = { hull: '#ff6b6b', trim: '#fca5a5', glow: '#ef4444' };
  const leftShips = [];
  const rightShips = [];
  const sepX = job.sep || 800;

  const spawnSide = (specs, team, baseX, baseAngle, colors, prefix, bucket) => {
    for (let i = 0; i < specs.length; i++) {
      const yOff = (i - (specs.length - 1) * 0.5) * 220 + (Math.random() - 0.5) * 70;
      const sh = new HB.Ship(
        buildShipOpts(
          HB,
          specs[i],
          team,
          game.world.diplomacy,
          `${prefix}_${i}`,
          `${prefix.toUpperCase()}-${i + 1}`,
          baseX,
          yOff,
          baseAngle,
          colors
        )
      );
      game.world.ships.push(sh);
      bucket.push(sh);
      game.world.ais.push(HB.createShipAI(sh, { difficulty: 'veteran' }));
    }
  };

  spawnSide(sideLeft, 'player', -sepX, 0, leftColors, 'l', leftShips);
  spawnSide(sideRight, 'enemy', sepX, Math.PI, rightColors, 'r', rightShips);
  game.world.player = leftShips[0];
  game.world.enemy = rightShips[0];
  game.playerShip = leftShips[0];
  game.enemyShip = rightShips[0];

  // Track ordnance telemetry (Thermite PD kills & Pincer hits on Bombers) when requested
  let thermiteFired = 0;
  let thermitePdKills = 0;
  let pincerFired = 0;
  let pincerBomberHits = 0;
  const origSpawn = HB.Ship.prototype._spawnWeaponShot;
  const origDmgI = game._damageInterceptable.bind(game);
  const origApplyHit = HB.Ship.prototype.applyHit;

  if (job.trackOrdnance) {
    HB.Ship.prototype._spawnWeaponShot = function (slot, ...rest) {
      const wid = slot && slot.def ? slot.def.id : null;
      if (wid === 'rocket_salvo') thermiteFired++;
      else if (wid === 'flanker_missiles') pincerFired++;
      return origSpawn.call(this, slot, ...rest);
    };
    game._damageInterceptable = function (missile, dmg, owner, ...rest) {
      const res = origDmgI(missile, dmg, owner, ...rest);
      if (res && res.destroyed && missile && missile.weapon && missile.weapon.id === 'rocket_salvo') {
        thermitePdKills++;
      }
      return res;
    };
    HB.Ship.prototype.applyHit = function (hitInfo) {
      if (
        this.def &&
        this.def.shipClass === 'Bomber' &&
        hitInfo &&
        hitInfo.weapon &&
        hitInfo.weapon.id === 'flanker_missiles'
      ) {
        pincerBomberHits++;
      }
      return origApplyHit.call(this, hitInfo);
    };
  }

  let elapsed = 0;
  try {
    for (let step = 0; step < maxSteps; step++) {
      game._fixedUpdate(dt);
      elapsed += dt;
      if (!leftShips.some((s) => s.alive) || !rightShips.some((s) => s.alive)) break;
    }
  } finally {
    if (job.trackOrdnance) {
      HB.Ship.prototype._spawnWeaponShot = origSpawn;
      game._damageInterceptable = origDmgI;
      HB.Ship.prototype.applyHit = origApplyHit;
    }
  }

  const aShips = swapSides ? rightShips : leftShips;
  const bShips = swapSides ? leftShips : rightShips;
  const aliveA = aShips.filter((s) => s.alive).length;
  const aliveB = bShips.filter((s) => s.alive).length;
  const hpPctA = aShips.reduce((s, sh) => s + (sh.alive ? Math.max(0, sh.hull) / sh.maxHull : 0), 0) / aShips.length;
  const hpPctB = bShips.reduce((s, sh) => s + (sh.alive ? Math.max(0, sh.hull) / sh.maxHull : 0), 0) / bShips.length;

  let winner = 'draw';
  if (aliveA > 0 && aliveB === 0) winner = 'A';
  else if (aliveB > 0 && aliveA === 0) winner = 'B';

  return {
    winner,
    elapsed,
    hpPctA,
    hpPctB,
    thermiteFired,
    thermitePdKills,
    pincerFired,
    pincerBomberHits,
    meta: job.meta || ''
  };
}

// Helper loadout constructors
const fighter = (lmb, rmb) => ({ hull: 'fighter_mk1', lmb, rmb });
const bomber = (preset = 'torpedo_striker', overrides = null) => ({ hull: 'bomber_mk1', preset, overrides });
const corvette = (lmb, rmb, mmb) => ({
  hull: 'corvette_mk1',
  preset: 'escort_flak',
  overrides: {
    bow_port: { weaponId: lmb, group: 'primary' },
    bow_stbd: { weaponId: rmb, group: 'secondary' },
    wing_port: { weaponId: mmb, group: 'secondary_bank' },
    wing_stbd: { weaponId: mmb, group: 'secondary_bank' }
  }
});
const frigate = (lmb, rmb, mmb) => ({
  hull: 'frigate_mk1',
  preset: 'broadside_brawler',
  overrides: {
    broad_port: { weaponId: lmb, group: 'primary' },
    broad_stbd: { weaponId: lmb, group: 'primary' },
    dorsal_mid: { weaponId: rmb, group: 'secondary' },
    dorsal_fore: { weaponId: mmb, group: 'secondary_bank' },
    sec_aft: { weaponId: mmb, group: 'secondary_bank' }
  }
});

const FRIGATE_PRESETS = ['broadside_brawler', 'lance_escort', 'tempo_cruiser', 'beam_guardian'];

/**
 * 31 Automated Fighter-to-Frigate Brackets (covering all Core-15 Small & Medium weapon combinations)
 * Target bands check Side A win % (or decisive Side A win % when metric === 'decisive').
 */
const BRACKETS = [
  // === SECTION 1: FIGHTER INTERNAL WEAPON PARITY (1pt vs 1pt) ===
  {
    section: 1,
    sectionTitle: '1) FIGHTER INTERNAL WEAPON PARITY (1pt vs 1pt)',
    id: 'f_lmb_rkt',
    name: 'Fighter LMB: Autocannon vs Shrapnel (w/ Assault Rkt)',
    n: 24, sep: 650, maxSec: 90,
    target: { min: 35, max: 65, metric: 'all' },
    sideA: [fighter('ballistic_stream', 'dumbfire_rocket')],
    sideB: [fighter('shrapnel_cone', 'dumbfire_rocket')]
  },
  {
    section: 1,
    id: 'f_lmb_int',
    name: 'Fighter LMB: Autocannon vs Shrapnel (w/ Interceptors)',
    n: 24, sep: 650, maxSec: 90,
    target: { min: 35, max: 65, metric: 'all' },
    sideA: [fighter('ballistic_stream', 'swarm_missile')],
    sideB: [fighter('shrapnel_cone', 'swarm_missile')]
  },
  {
    section: 1,
    id: 'f_rmb_auto',
    name: 'Fighter RMB: Assault Rkt vs Interceptors (w/ Autocannon)',
    n: 24, sep: 650, maxSec: 90,
    target: { min: 35, max: 65, metric: 'all' },
    sideA: [fighter('ballistic_stream', 'dumbfire_rocket')],
    sideB: [fighter('ballistic_stream', 'swarm_missile')]
  },
  {
    section: 1,
    id: 'f_rmb_shrap',
    name: 'Fighter RMB: Assault Rkt vs Interceptors (w/ Shrapnel)',
    n: 24, sep: 650, maxSec: 90,
    target: { min: 35, max: 65, metric: 'all' },
    sideA: [fighter('shrapnel_cone', 'dumbfire_rocket')],
    sideB: [fighter('shrapnel_cone', 'swarm_missile')]
  },

  // === SECTION 2: FIGHTER vs BOMBER COUNTER HIERARCHY (1pt vs 2pt) ===
  {
    section: 2,
    sectionTitle: '2) FIGHTER vs BOMBER COUNTER HIERARCHY (1pt vs 2pt)',
    id: 'fvb_auto_int',
    name: '1x Fighter [Auto+Int] vs 1x Bomber [Thermite]',
    n: 20, sep: 650, maxSec: 95,
    target: { min: 60, max: 100, metric: 'decisive' },
    sideA: [fighter('ballistic_stream', 'swarm_missile')],
    sideB: [bomber('torpedo_striker')]
  },
  {
    section: 2,
    id: 'fvb_shrap_int',
    name: '1x Fighter [Shrap+Int] vs 1x Bomber [Thermite]',
    n: 20, sep: 650, maxSec: 95,
    target: { min: 60, max: 100, metric: 'decisive' },
    sideA: [fighter('shrapnel_cone', 'swarm_missile')],
    sideB: [bomber('torpedo_striker')]
  },
  {
    section: 2,
    id: 'fvb_auto_rkt',
    name: '1x Fighter [Auto+Rkt] vs 1x Bomber [Thermite]',
    n: 20, sep: 650, maxSec: 95,
    target: { min: 55, max: 100, metric: 'decisive' },
    sideA: [fighter('ballistic_stream', 'dumbfire_rocket')],
    sideB: [bomber('torpedo_striker')]
  },
  {
    section: 2,
    id: 'fvb_ion_bomber',
    name: '1x Fighter [Auto+Int] vs 1x Bomber [Ion Beam]',
    n: 16, sep: 650, maxSec: 95,
    target: { min: 65, max: 100, metric: 'decisive' },
    sideA: [fighter('ballistic_stream', 'swarm_missile')],
    sideB: [bomber('siphon_raider')]
  },
  {
    section: 2,
    id: '2fvb_thermite',
    name: '2x Fighters (2pt) vs 1x Bomber [Thermite] (2pt)',
    n: 16, sep: 650, maxSec: 95,
    target: { min: 85, max: 100, metric: 'all' },
    sideA: [fighter('ballistic_stream', 'dumbfire_rocket'), fighter('shrapnel_cone', 'swarm_missile')],
    sideB: [bomber('torpedo_striker')]
  },

  // === SECTION 3: BOMBERS vs WARSHIPS (PD CIWS, PINCER EVASION & ION SUPPORT) ===
  {
    section: 3,
    sectionTitle: '3) BOMBERS vs WARSHIPS (PD COUNTERPLAY, PINCER EVASION & ION SUPPORT)',
    id: '2b_vs_corv_ciws',
    name: '2x Bombers [Thermite] vs 1x Corvette [HeavyAuto CIWS]',
    n: 16, sep: 820, maxSec: 100, trackOrdnance: true,
    target: { min: 0, max: 25, metric: 'all' }, // Corvette anti-craft screen should dominate (>=75%)
    sideA: [bomber('torpedo_striker'), bomber('torpedo_striker')],
    sideB: [corvette('railgun', 'flanker_missiles', 'heavy_rotary')]
  },
  {
    section: 3,
    id: '2b_vs_corv_plas',
    name: '2x Bombers [Thermite] vs 1x Corvette [Plasma MMB]',
    n: 16, sep: 820, maxSec: 100, trackOrdnance: true,
    target: { info: true },
    sideA: [bomber('torpedo_striker'), bomber('torpedo_striker')],
    sideB: [corvette('plasma_bolt', 'siphon_tether', 'plasma_battery')]
  },
  {
    section: 3,
    id: '3b_vs_frig_ciws_ion',
    name: '3x Bombers [Thermite] vs 1x Frigate [Rail+Ion+CIWS]',
    n: 16, sep: 950, maxSec: 120, trackOrdnance: true,
    target: { min: 0, max: 35, metric: 'all' }, // 9pt CIWS Frigate should hold vs 6pt Bombers
    sideA: [bomber('torpedo_striker'), bomber('torpedo_striker'), bomber('torpedo_striker')],
    sideB: [frigate('railgun', 'siphon_tether', 'heavy_rotary')]
  },
  {
    section: 3,
    id: '3b_vs_frig_ciws_pinc',
    name: '3x Bombers [Thermite] vs 1x Frigate [Plasma+Pincer+CIWS]',
    n: 16, sep: 950, maxSec: 120, trackOrdnance: true,
    target: { min: 0, max: 35, metric: 'all' },
    sideA: [bomber('torpedo_striker'), bomber('torpedo_striker'), bomber('torpedo_striker')],
    sideB: [frigate('plasma_bolt', 'flanker_missiles', 'heavy_rotary')]
  },
  {
    section: 3,
    id: '3b_vs_frig_nopd',
    name: '3x Bombers [Thermite] vs 1x Frigate [Rail+Pincer+PlasmaMMB]',
    n: 16, sep: 950, maxSec: 120, trackOrdnance: true,
    target: { min: 30, max: 70, metric: 'all' }, // Non-PD Frigate should be threatened even by 3 Bombers
    sideA: [bomber('torpedo_striker'), bomber('torpedo_striker'), bomber('torpedo_striker')],
    sideB: [frigate('railgun', 'flanker_missiles', 'plasma_battery')]
  },
  {
    section: 3,
    id: '4b_vs_frig_ciws',
    name: '4x Bombers [Thermite] (8pt) vs 1x Frigate [CIWS] (9pt)',
    n: 16, sep: 950, maxSec: 120, trackOrdnance: true,
    target: { min: 55, max: 95, metric: 'all' }, // 4 Bombers should saturate & sink unescorted Frigate
    sideA: [bomber('torpedo_striker'), bomber('torpedo_striker'), bomber('torpedo_striker'), bomber('torpedo_striker')],
    sideB: [frigate('railgun', 'siphon_tether', 'heavy_rotary')]
  },
  {
    section: 3,
    id: '4b_vs_frig_nopd',
    name: '4x Bombers [Thermite] (8pt) vs 1x Frigate [PlasmaMMB] (9pt)',
    n: 16, sep: 950, maxSec: 120, trackOrdnance: true,
    target: { min: 65, max: 100, metric: 'all' },
    sideA: [bomber('torpedo_striker'), bomber('torpedo_striker'), bomber('torpedo_striker'), bomber('torpedo_striker')],
    sideB: [frigate('railgun', 'flanker_missiles', 'plasma_battery')]
  },
  {
    section: 3,
    id: '3b_mixed_ion_vs_frig',
    name: '3x Bombers [2x Thermite + 1x Ion] vs 1x Frigate [PlasmaMMB]',
    n: 16, sep: 950, maxSec: 120, trackOrdnance: true,
    target: { info: true }, // Compares mixed Ion-support Bomber wing vs pure 3x Thermite
    sideA: [bomber('torpedo_striker'), bomber('torpedo_striker'), bomber('siphon_raider')],
    sideB: [frigate('railgun', 'flanker_missiles', 'plasma_battery')]
  },
  {
    section: 3,
    id: '3b_all_ion_vs_frig',
    name: '3x Bombers [All Ion Beam] vs 1x Frigate [PlasmaMMB]',
    n: 12, sep: 950, maxSec: 120,
    target: { info: true }, // Checks solo viability of pure Ion Bombers
    sideA: [bomber('siphon_raider'), bomber('siphon_raider'), bomber('ion_gunship')],
    sideB: [frigate('railgun', 'flanker_missiles', 'plasma_battery')]
  },

  // === SECTION 4: CORVETTE ANTI-CRAFT SCREEN & INTERNAL WEAPON PARITY (3pt) ===
  {
    section: 4,
    sectionTitle: '4) CORVETTE ANTI-CRAFT SCREEN & INTERNAL WEAPON PARITY (3pt)',
    id: 'corv_ciws_vs_3f',
    name: '1x Corvette [HeavyAuto CIWS] (3pt) vs 3x Fighters (3pt)',
    n: 16, sep: 760, maxSec: 95,
    target: { min: 45, max: 80, metric: 'all' }, // Dedicated anti-fighter screen should hold/win
    sideA: [corvette('railgun', 'flanker_missiles', 'heavy_rotary')],
    sideB: [
      fighter('ballistic_stream', 'dumbfire_rocket'),
      fighter('shrapnel_cone', 'swarm_missile'),
      fighter('ballistic_stream', 'swarm_missile')
    ]
  },
  {
    section: 4,
    id: 'corv_plas_vs_3f',
    name: '1x Corvette [Plasma MMB] (3pt) vs 3x Fighters (3pt)',
    n: 16, sep: 760, maxSec: 95,
    target: { min: 0, max: 45, metric: 'all' }, // Non-CIWS Corvette should struggle against 3 Fighters
    sideA: [corvette('railgun', 'siphon_tether', 'plasma_battery')],
    sideB: [
      fighter('ballistic_stream', 'dumbfire_rocket'),
      fighter('shrapnel_cone', 'swarm_missile'),
      fighter('ballistic_stream', 'swarm_missile')
    ]
  },
  {
    section: 4,
    id: 'corv_lmb_pinc_ciws',
    name: 'Corvette 1v1 LMB: Plasma Cannon vs Railgun (Pincer+CIWS)',
    n: 20, sep: 760, maxSec: 100,
    target: { min: 35, max: 65, metric: 'all' },
    sideA: [corvette('plasma_bolt', 'flanker_missiles', 'heavy_rotary')],
    sideB: [corvette('railgun', 'flanker_missiles', 'heavy_rotary')]
  },
  {
    section: 4,
    id: 'corv_lmb_ion_plas',
    name: 'Corvette 1v1 LMB: Plasma Cannon vs Railgun (Ion+PlasmaMMB)',
    n: 20, sep: 760, maxSec: 100,
    target: { min: 35, max: 65, metric: 'all' },
    sideA: [corvette('plasma_bolt', 'siphon_tether', 'plasma_battery')],
    sideB: [corvette('railgun', 'siphon_tether', 'plasma_battery')]
  },
  {
    section: 4,
    id: 'corv_rmb',
    name: 'Corvette 1v1 RMB: Pincer Cruise vs Ion Beam (Rail+CIWS)',
    n: 20, sep: 760, maxSec: 100,
    target: { min: 35, max: 65, metric: 'all' },
    sideA: [corvette('railgun', 'flanker_missiles', 'heavy_rotary')],
    sideB: [corvette('railgun', 'siphon_tether', 'heavy_rotary')]
  },
  {
    section: 4,
    id: 'corv_mmb',
    name: 'Corvette 1v1 MMB: Plasma Battery vs Heavy Auto (Rail+Pincer)',
    n: 20, sep: 760, maxSec: 100,
    target: { min: 55, max: 100, metric: 'all' }, // Plasma Battery should win warship-vs-warship MMB duels!
    sideA: [corvette('railgun', 'flanker_missiles', 'plasma_battery')],
    sideB: [corvette('railgun', 'flanker_missiles', 'heavy_rotary')]
  },

  // === SECTION 5: FRIGATE INTERNAL WEAPON PARITY & 9pt TIER PARITY ===
  {
    section: 5,
    sectionTitle: '5) FRIGATE INTERNAL WEAPON PARITY & 9pt TIER PARITY',
    id: 'frig_lmb_pinc_plas',
    name: 'Frigate 1v1 LMB: Plasma Cannon vs Railgun (Pincer+PlasmaMMB)',
    n: 20, sep: 950, maxSec: 120,
    target: { min: 35, max: 65, metric: 'all' },
    sideA: [frigate('plasma_bolt', 'flanker_missiles', 'plasma_battery')],
    sideB: [frigate('railgun', 'flanker_missiles', 'plasma_battery')]
  },
  {
    section: 5,
    id: 'frig_lmb_ion_ciws',
    name: 'Frigate 1v1 LMB: Plasma Cannon vs Railgun (Ion+CIWS)',
    n: 20, sep: 950, maxSec: 120,
    target: { min: 35, max: 65, metric: 'all' },
    sideA: [frigate('plasma_bolt', 'siphon_tether', 'heavy_rotary')],
    sideB: [frigate('railgun', 'siphon_tether', 'heavy_rotary')]
  },
  {
    section: 5,
    id: 'frig_rmb_rail_plas',
    name: 'Frigate 1v1 RMB: Pincer Cruise vs Ion Beam (Rail+PlasmaMMB)',
    n: 20, sep: 950, maxSec: 120,
    target: { min: 35, max: 65, metric: 'all' },
    sideA: [frigate('railgun', 'flanker_missiles', 'plasma_battery')],
    sideB: [frigate('railgun', 'siphon_tether', 'plasma_battery')]
  },
  {
    section: 5,
    id: 'frig_rmb_plas_ciws',
    name: 'Frigate 1v1 RMB: Pincer Cruise vs Ion Beam (Plasma+CIWS)',
    n: 20, sep: 950, maxSec: 120,
    target: { min: 35, max: 65, metric: 'all' },
    sideA: [frigate('plasma_bolt', 'flanker_missiles', 'heavy_rotary')],
    sideB: [frigate('plasma_bolt', 'siphon_tether', 'heavy_rotary')]
  },
  {
    section: 5,
    id: 'frig_mmb_rail_pinc',
    name: 'Frigate 1v1 MMB: Plasma Battery vs Heavy Auto (Rail+Pincer)',
    n: 20, sep: 950, maxSec: 120,
    target: { min: 55, max: 100, metric: 'all' }, // Plasma Battery should beat anti-fighter CIWS in warship 1v1!
    sideA: [frigate('railgun', 'flanker_missiles', 'plasma_battery')],
    sideB: [frigate('railgun', 'flanker_missiles', 'heavy_rotary')]
  },
  {
    section: 5,
    id: 'frig_mmb_plas_ion',
    name: 'Frigate 1v1 MMB: Plasma Battery vs Heavy Auto (Plasma+Ion)',
    n: 20, sep: 950, maxSec: 120,
    target: { min: 55, max: 100, metric: 'all' },
    sideA: [frigate('plasma_bolt', 'siphon_tether', 'plasma_battery')],
    sideB: [frigate('plasma_bolt', 'siphon_tether', 'heavy_rotary')]
  },
  {
    section: 5,
    id: '3corv_vs_1frig',
    name: '3x Corvettes (9pt mixed) vs 1x Frigate (9pt all 4 presets)',
    n: 24, sep: 950, maxSec: 125,
    target: { min: 35, max: 65, metric: 'all' }, // True 9pt tier parity!
    rotateSideBPreset: FRIGATE_PRESETS,
    sideA: [
      { hull: 'corvette_mk1', preset: 'escort_flak' },
      { hull: 'corvette_mk1', preset: 'lance_rotary' },
      { hull: 'corvette_mk1', preset: 'railgun_sniper' }
    ],
    sideB: [{ hull: 'frigate_mk1', preset: 'broadside_brawler' }]
  }
];

function evaluateTarget(target, aW, bW, n) {
  if (!target || target.info) return { status: 'INFO', metricPct: (aW / Math.max(1, n)) * 100 };
  const decided = aW + bW;
  const metricPct =
    target.metric === 'decisive'
      ? decided > 0
        ? (aW / decided) * 100
        : 0
      : (aW / Math.max(1, n)) * 100;
  if (metricPct >= target.min && metricPct <= target.max) {
    return { status: 'PASS', metricPct };
  }
  const margin = Math.min(Math.abs(metricPct - target.min), Math.abs(metricPct - target.max));
  return { status: margin <= 8 ? 'WARN' : 'FAIL', metricPct };
}

if (!isMainThread) {
  const { scriptSources, jobs } = workerData;
  const env = createHeadlessEngine(scriptSources, 404);
  const out = jobs.map((j) => ({
    bracketIdx: j.bracketIdx,
    ...runMatch(env, j)
  }));
  parentPort.postMessage(out);
} else {
  const args = process.argv.slice(2);
  const fastMode = args.includes('--fast');
  const secIdx = args.indexOf('--section');
  const filterSection = secIdx >= 0 ? Number(args[secIdx + 1]) : null;
  const jsonIdx = args.indexOf('--json');
  const jsonOutPath = jsonIdx >= 0 ? args[jsonIdx + 1] : null;

  const activeBrackets = BRACKETS.filter((b) => !filterSection || b.section === filterSection);
  const t0 = Date.now();
  const scriptSources = loadScriptSources();

  // Read version tag from version.js for report header
  const verSrc = fs.readFileSync(path.join(REPO_ROOT, 'js/data/version.js'), 'utf8');
  const verMatch = verSrc.match(/tag:\s*'([^']+)'/);
  const versionTag = verMatch ? verMatch[1] : 'unknown';

  const jobs = [];
  activeBrackets.forEach((b, bi) => {
    const count = fastMode ? Math.max(8, Math.round(b.n * 0.5)) : b.n;
    for (let i = 0; i < count; i++) {
      let sideB = b.sideB;
      let meta = '';
      if (b.rotateSideBPreset && b.rotateSideBPreset.length > 0) {
        const presetId = b.rotateSideBPreset[i % b.rotateSideBPreset.length];
        sideB = [{ hull: b.sideB[0].hull, preset: presetId }];
        meta = presetId;
      }
      jobs.push({
        bracketIdx: bi,
        sideA: b.sideA,
        sideB,
        sep: b.sep,
        maxSec: b.maxSec,
        trackOrdnance: Boolean(b.trackOrdnance),
        seed: 77000 + bi * 1009 + i * 43,
        swapSides: i % 2 === 1,
        meta
      });
    }
  });

  const numWorkers = Math.min(os.cpus().length, 8, Math.max(1, jobs.length));
  const buckets = Array.from({ length: numWorkers }, () => []);
  jobs.forEach((j, idx) => buckets[idx % numWorkers].push(j));

  const workers = [];
  const allRows = [];
  let done = 0;

  for (let w = 0; w < numWorkers; w++) {
    const wk = new Worker(__filename, { workerData: { scriptSources, jobs: buckets[w] } });
    workers.push(wk);
    wk.on('message', (rows) => {
      allRows.push(...rows);
      done++;
      if (done === numWorkers) {
        const elapsedSec = (Date.now() - t0) / 1000;
        console.log(
          `\n========================================================================================================`
        );
        console.log(
          `BITTER ORBIT — FIGHTER-TO-FRIGATE AUTOMATED PLAYTEST (${versionTag} | ${jobs.length} matches in ${elapsedSec.toFixed(1)}s)`
        );
        console.log(
          `========================================================================================================`
        );

        let curSec = -1;
        let passCount = 0;
        let warnCount = 0;
        let failCount = 0;
        const flagged = [];
        const jsonReport = { version: versionTag, matches: jobs.length, elapsedSec, brackets: [] };

        activeBrackets.forEach((b, bi) => {
          if (b.section !== curSec) {
            curSec = b.section;
            const title =
              b.sectionTitle ||
              (BRACKETS.find((x) => x.section === b.section && x.sectionTitle) || {}).sectionTitle ||
              `SECTION ${b.section}`;
            console.log(`\n--- ${title} ---`);
          }

          const rows = allRows.filter((r) => r.bracketIdx === bi);
          const n = rows.length;
          const aW = rows.filter((r) => r.winner === 'A').length;
          const bW = rows.filter((r) => r.winner === 'B').length;
          const dr = rows.filter((r) => r.winner === 'draw').length;
          const avgT = rows.reduce((s, r) => s + r.elapsed, 0) / Math.max(1, n);
          const avgHpA = (rows.reduce((s, r) => s + r.hpPctA, 0) / Math.max(1, n)) * 100;
          const avgHpB = (rows.reduce((s, r) => s + r.hpPctB, 0) / Math.max(1, n)) * 100;
          const ci = wilsonCI(aW, n);
          const evalRes = evaluateTarget(b.target, aW, bW, n);

          if (evalRes.status === 'PASS') passCount++;
          else if (evalRes.status === 'WARN') warnCount++;
          else if (evalRes.status === 'FAIL') failCount++;

          const tag = `[${evalRes.status.padEnd(4)}]`;
          const tgtStr = b.target.info
            ? 'INFO'
            : `${b.target.min}-${b.target.max}%${b.target.metric === 'decisive' ? ' dec' : ''}`;

          let extra = '';
          if (b.trackOrdnance) {
            const tFired = rows.reduce((s, r) => s + r.thermiteFired, 0);
            const tPd = rows.reduce((s, r) => s + r.thermitePdKills, 0);
            const pFired = rows.reduce((s, r) => s + r.pincerFired, 0);
            const pHits = rows.reduce((s, r) => s + r.pincerBomberHits, 0);
            if (tFired > 0) extra += ` | PD ${Math.round((tPd / tFired) * 100)}%`;
            if (pFired > 0) extra += ` | PincHit ${Math.round((pHits / pFired) * 100)}%`;
          }

          console.log(
            `  ${tag} ${b.name.padEnd(60)} | A ${String(Math.round(ci.pct)).padStart(3)}% (${String(aW).padStart(2)}/${n}) B ${String(Math.round((bW / n) * 100)).padStart(3)}% D ${String(dr).padStart(2)} | HP ${String(Math.round(avgHpA)).padStart(2)}/${String(Math.round(avgHpB)).padStart(2)}% | ${avgT.toFixed(0).padStart(3)}s | tgt ${tgtStr}${extra}`
          );

          if (b.rotateSideBPreset) {
            for (const presetId of b.rotateSideBPreset) {
              const sub = rows.filter((r) => r.meta === presetId);
              const sa = sub.filter((r) => r.winner === 'A').length;
              const sb = sub.filter((r) => r.winner === 'B').length;
              console.log(
                `           └─ vs Frigate [${presetId.padEnd(18)}]: Corvettes ${Math.round((sa / Math.max(1, sub.length)) * 100)}% (${sa}/${sub.length}) vs Frigate ${Math.round((sb / Math.max(1, sub.length)) * 100)}%`
              );
            }
          }

          if (evalRes.status === 'FAIL' || evalRes.status === 'WARN') {
            flagged.push({ status: evalRes.status, id: b.id, name: b.name, pct: evalRes.metricPct, tgtStr });
          }

          jsonReport.brackets.push({
            id: b.id,
            section: b.section,
            name: b.name,
            n,
            winsA: aW,
            winsB: bW,
            draws: dr,
            winPctA: Number(ci.pct.toFixed(1)),
            ci95: [Number(ci.lo.toFixed(1)), Number(ci.hi.toFixed(1))],
            avgElapsedSec: Number(avgT.toFixed(1)),
            avgHpPctA: Number(avgHpA.toFixed(1)),
            avgHpPctB: Number(avgHpB.toFixed(1)),
            status: evalRes.status,
            target: b.target
          });
        });

        console.log(`\n=== SUMMARY: ${passCount} PASS · ${warnCount} WARN · ${failCount} FAIL ===`);
        if (flagged.length > 0) {
          console.log('Flagged balance issues:');
          for (const f of flagged) {
            console.log(`  [${f.status}] ${f.name} -> ${f.pct.toFixed(1)}% (target ${f.tgtStr})`);
          }
        }

        if (jsonOutPath) {
          fs.writeFileSync(jsonOutPath, JSON.stringify(jsonReport, null, 2));
          console.log(`Saved JSON report -> ${jsonOutPath}`);
        }

        workers.forEach((x) => x.terminate());
        process.exit(failCount > 0 ? 1 : 0);
      }
    });
    wk.on('error', (err) => {
      console.error(err);
      process.exit(1);
    });
  }
}
