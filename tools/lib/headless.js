'use strict';

/**
 * Shared headless bootstrap for Node balance / playtest tools.
 *
 * Loads the production game scripts (in index.html order) into a VM realm with a
 * minimal DOM/canvas mock, seeds Math.random deterministically, and constructs a
 * Hullbreaker Game with HUD/audio churn disabled.
 *
 *   const { createHeadlessGame } = require('../lib/headless');
 *   const env = createHeadlessGame({ seed: 42 });
 *   env.reseed(1001);            // re-seed Math.random between matches
 *   env.game.update(1 / 60);
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const DEFAULT_EXCLUDE = ['js/main.js'];

/** Deterministic Mulberry32 PRNG. Returns a function yielding floats in [0, 1). */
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

/** Canvas 2D context mock: every method is a no-op, every property write is accepted. */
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

/** Set-backed `Element.classList` mock (add/remove/toggle/contains). */
function makeMockClassList(initial) {
  const classes = new Set(initial || []);
  return {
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
  };
}

/** Minimal DOM element mock (1280x800) with a working classList. */
function makeMockEl(id) {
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
    classList: makeMockClassList(),
    appendChild: (c) => c,
    querySelector: () => makeMockEl('q'),
    querySelectorAll: () => [],
    addEventListener: () => {},
    contains: () => false,
    closest: () => null,
    getContext: () => makeMockCtx(),
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 800 }),
    focus: () => {},
    setAttribute: () => {}
  };
}

/** In-memory localStorage mock. */
function makeMockStorage() {
  const data = new Map();
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k),
    clear: () => data.clear()
  };
}

function MockImage() {
  this.onload = null;
  this.onerror = null;
  this.complete = false;
  this.naturalWidth = 0;
  this.naturalHeight = 0;
}

function makeMockDocument() {
  const elMap = new Map();
  return {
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
}

/**
 * Production script paths in index.html load order, relative to the repo root.
 * Cache-busting query strings (`?v=46`) are stripped.
 */
function getIndexScripts({ root = REPO_ROOT, exclude = DEFAULT_EXCLUDE } = {}) {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  return [...html.matchAll(/<script[^>]*\bsrc="([^"]+)"/g)]
    .map((m) => m[1].split('?')[0])
    .filter((rel) => !exclude.includes(rel));
}

const sourceCache = new Map();

/**
 * Read script sources as `[{ rel, code }]`. Defaults to every index.html script
 * except js/main.js. Pass `files` to load an explicit subset (in the given order).
 * Results are cached per process; the returned array is structured-clone safe
 * (can be passed to worker threads via workerData).
 */
function loadScriptSources({ root = REPO_ROOT, files = null, exclude = DEFAULT_EXCLUDE } = {}) {
  const rels = files || getIndexScripts({ root, exclude });
  return rels.map((rel) => {
    const abs = path.join(root, rel);
    if (!sourceCache.has(abs)) sourceCache.set(abs, fs.readFileSync(abs, 'utf8'));
    return { rel, code: sourceCache.get(abs) };
  });
}

function noopPrototype(Ctor) {
  if (!Ctor || !Ctor.prototype) return;
  const noop = () => {};
  for (const k of Object.getOwnPropertyNames(Ctor.prototype)) {
    if (k !== 'constructor' && typeof Ctor.prototype[k] === 'function') {
      Ctor.prototype[k] = noop;
    }
  }
}

/**
 * Evaluate game scripts into a realm and return `{ HB, global, reseed }` without
 * constructing a Game. Useful for data-only tools.
 *
 * @param {object}   [opts]
 * @param {number}   [opts.seed=1]          Initial Math.random seed.
 * @param {'sandbox'|'global'} [opts.realm='sandbox']
 *        'sandbox' runs scripts in a fresh vm context (isolated; several per process OK).
 *        'global' runs them in this Node realm, patching globalThis (and the real
 *        Math.random). One per process/worker; slightly faster hot loops.
 * @param {boolean}  [opts.localStorage=false] Provide an in-memory localStorage.
 * @param {boolean}  [opts.mockImage=false]    Provide a no-op `Image` constructor.
 * @param {object}   [opts.extraGlobals]       Extra globals to expose to the scripts.
 * @param {Array}    [opts.sources]            Preloaded `[{ rel, code }]` (default: loadScriptSources()).
 * @param {string[]} [opts.files]              Explicit script subset (ignored if `sources` given).
 */
function loadGame(opts = {}) {
  const {
    seed = 1,
    realm = 'sandbox',
    localStorage = false,
    mockImage = false,
    extraGlobals = null,
    files = null
  } = opts;
  const sources = opts.sources || loadScriptSources({ files });

  let rng = mulberry32(seed);
  const random = () => rng();

  const globals = {
    devicePixelRatio: 1,
    innerWidth: 1280,
    innerHeight: 800,
    document: makeMockDocument(),
    addEventListener: () => {},
    requestAnimationFrame: () => {}
  };
  if (localStorage) globals.localStorage = makeMockStorage();
  if (mockImage) globals.Image = MockImage;
  if (extraGlobals) Object.assign(globals, extraGlobals);

  let global;
  if (realm === 'global') {
    Math.random = random;
    global = globalThis;
    Object.assign(global, globals);
    global.window = global;
    for (const s of sources) vm.runInThisContext(s.code, { filename: s.rel });
  } else if (realm === 'sandbox') {
    const seededMath = Object.create(Math);
    seededMath.random = random;
    global = Object.assign(
      { console, Math: seededMath, Date, performance: { now: () => 0 } },
      globals
    );
    global.window = global;
    vm.createContext(global);
    for (const s of sources) vm.runInContext(s.code, global, { filename: s.rel });
  } else {
    throw new Error(`Unknown realm '${realm}' (expected 'sandbox' or 'global')`);
  }

  const HB = global.Hullbreaker;
  if (HB && HB.RNG) {
    HB.RNG.seedSim(seed);
    HB.RNG.seedVfx((seed ^ 0x9e3779b9) >>> 0);
  }

  return {
    HB,
    global,
    reseed(nextSeed) {
      rng = mulberry32(nextSeed);
      if (HB && HB.RNG) {
        HB.RNG.seedSim(nextSeed);
        HB.RNG.seedVfx((nextSeed ^ 0x9e3779b9) >>> 0);
      }
    }
  };
}

/**
 * Load the game scripts and construct a headless `HB.Game`.
 *
 * Accepts every `loadGame` option, plus:
 * @param {boolean}  [opts.stubVisuals=false]  No-op every EffectsManager/AudioEngine method
 *        and the camera (shake/update/_updateCamera). No combat-physics effect.
 * @param {string[]} [opts.gameStubs=[]]       Game methods to replace with no-ops
 *        (e.g. '_applyPlayerInputs', '_finishMatch').
 * @param {string[]} [opts.hudStubs=[]]        Extra HUD methods to no-op
 *        (`update` and `setScreenState` are always stubbed).
 *
 * @returns {{ HB, game, global, reseed(seed: number): void }}
 */
function createHeadlessGame(opts = {}) {
  const { stubVisuals = false, gameStubs = [], hudStubs = [] } = opts;
  const env = loadGame(opts);
  const { HB } = env;
  if (!HB || !HB.Game) throw new Error('Hullbreaker.Game not found after loading scripts');

  if (stubVisuals) {
    noopPrototype(HB.EffectsManager);
    noopPrototype(HB.AudioEngine);
  }

  const game = new HB.Game(env.global.document.getElementById('game-canvas'));
  const noop = () => {};

  // Disable HUD/audio DOM churn during headless batch ticks.
  for (const k of ['update', 'setScreenState', ...hudStubs]) game.hud[k] = noop;
  if (game.audio) game.audio._canPlay = () => false;

  if (stubVisuals) {
    if (game.camera) {
      game.camera.addShake = noop;
      game.camera.update = noop;
    }
    game._updateCamera = noop;
  }
  for (const k of gameStubs) game[k] = noop;

  env.game = game;
  return env;
}

/**
 * Standard batch-simulation game used by the balance / playtest suites: global realm,
 * mocked storage + images, visuals stubbed, and player input / match-finish disabled so
 * AI-vs-AI duels run unattended.
 */
function createBatchSimGame(sources, seed, realm) {
  return createHeadlessGame({
    seed,
    sources,
    realm: realm || 'global',
    localStorage: true,
    mockImage: true,
    stubVisuals: true,
    gameStubs: ['_applyPlayerInputs', '_finishMatch']
  });
}

module.exports = {
  REPO_ROOT,
  mulberry32,
  makeMockCtx,
  makeMockClassList,
  makeMockEl,
  makeMockStorage,
  getIndexScripts,
  loadScriptSources,
  loadGame,
  createHeadlessGame,
  createBatchSimGame
};
