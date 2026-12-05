#!/usr/bin/env node
'use strict';

/**
 * HULLBREAKER — Zero-Token Balance v3 Suite (All 20 Weapons + Ship Class Ratios + All 4 Missions)
 *
 * Runs the EXACT production 60Hz HULLBREAKER engine headlessly in Node.js with:
 * - Deterministic Mulberry32 PRNG seeding & symmetric side-swapping (0 spawn bias)
 * - Single reused VM context per run (~10x faster, zero LLM token burn)
 * - Suite A: All 8 Small Weapons (1v1 Fighter Round-Robin, Open + Asteroids)
 * - Suite B: All 12 Medium Weapons (1v1 Corvette Round-Robin, 1v3 Anti-Swarm, 1v1 Frigate Turrets)
 * - Suite C: Ship Class Ratio Matrix (2/3/4F vs 1C, 2/3/4C vs 1Fr, 6/9/12F vs 1Fr)
 * - Suite D: All 4 Missions Audit (Skirmish, Convoy Escort/Raid, Orbital Siege Def/Off, Last Stand)
 *
 * Usage:
 *   node tools/balance/balance_v3_suite.js [--only=weapons|ratios|missions] [--out=path.json] [--fast]
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..', '..');
const ARGS = process.argv.slice(2);
const FAST_MODE = ARGS.includes('--fast');
const ONLY_ARG = (ARGS.find((a) => a.startsWith('--only=')) || '').split('=')[1] || 'all';
const OUT_ARG = (ARGS.find((a) => a.startsWith('--out=')) || '').split('=')[1] || '';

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

const INDEX_HTML = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const SCRIPT_FILES = [...INDEX_HTML.matchAll(/<script[^>]*src="([^"]+)"/g)]
  .map((m) => m[1])
  .filter((f) => f !== 'js/main.js');
const SCRIPT_SOURCES = SCRIPT_FILES.map((rel) => ({
  rel,
  code: fs.readFileSync(path.join(ROOT, rel), 'utf8')
}));

function createReusableEnv(initialSeed) {
  let rng = mulberry32(initialSeed);
  const seededMath = Object.create(Math);
  seededMath.random = () => rng();

  const elMap = new Map();
  const sandbox = {
    window: null,
    devicePixelRatio: 1,
    innerWidth: 1280,
    innerHeight: 800,
    document: {
      getElementById: (id) => {
        if (!elMap.has(id)) elMap.set(id, makeMockEl(id));
        return elMap.get(id);
      },
      addEventListener: () => {},
      querySelector: () => null,
      querySelectorAll: () => [],
      createElement: (tag) => makeMockEl(tag),
      body: makeMockEl('body')
    },
    addEventListener: () => {},
    console,
    Math: seededMath,
    Date,
    Number,
    String,
    Boolean,
    Array,
    Object,
    Set,
    Map,
    RegExp,
    Error,
    JSON,
    parseFloat,
    parseInt,
    isNaN,
    isFinite,
    performance: { now: () => 0 },
    requestAnimationFrame: () => {}
  };
  sandbox.window = sandbox;
  const ctx = vm.createContext(sandbox);

  for (const s of SCRIPT_SOURCES) {
    vm.runInContext(s.code, ctx, { filename: s.rel });
  }
  const HB = ctx.Hullbreaker;
  const game = new HB.Game(ctx.document.getElementById('game-canvas'));
  game.hud.update = () => {};
  game.hud.setScreenState = () => {};
  game.audio._canPlay = () => false;
  game._applyPlayerInputs = () => {};

  const origFighterRes = game._resolveEnemyFighterBuild.bind(game);
  const origCorvRes = game._resolveEnemyCorvetteBuild.bind(game);
  const origFrigRes = game._resolveEnemyFrigateBuild.bind(game);

  return {
    HB,
    game,
    ctx,
    origFighterRes,
    origCorvRes,
    origFrigRes,
    reseed(seed) {
      rng = mulberry32(seed);
    }
  };
}

function cloneMounts(m) {
  const out = {};
  for (const k of Object.keys(m)) out[k] = Object.assign({}, m[k]);
  return out;
}

function makeControlCorvetteMounts(mediumWeaponId) {
  return {
    bow_port: { weaponId: mediumWeaponId, group: 'primary' },
    bow_stbd: { weaponId: mediumWeaponId, group: 'primary' },
    wing_port: { weaponId: 'plasma_cannon', group: 'secondary' },
    wing_stbd: { weaponId: 'plasma_cannon', group: 'secondary' },
    stern_port: { weaponId: 'ballistic_stream', group: 'auto' },
    stern_stbd: { weaponId: 'ballistic_stream', group: 'auto' }
  };
}

function makeControlFrigateMounts(mediumWeaponId) {
  return {
    dorsal_fore: { weaponId: mediumWeaponId, group: 'primary' },
    dorsal_mid: { weaponId: mediumWeaponId, group: 'primary' },
    broad_port: { weaponId: mediumWeaponId, group: 'secondary' },
    broad_stbd: { weaponId: mediumWeaponId, group: 'secondary' },
    pd_bow_port: { weaponId: 'plasma_cannon', group: 'auto' },
    pd_bow_stbd: { weaponId: 'plasma_cannon', group: 'auto' },
    pd_aft_port: { weaponId: 'ballistic_stream', group: 'auto' },
    pd_aft_stbd: { weaponId: 'ballistic_stream', group: 'auto' },
    pd_stern: { weaponId: 'shrapnel_cone', group: 'auto' }
  };
}

function computeEloRatings(ids, matches) {
  const elo = {};
  for (const id of ids) elo[id] = 1500;
  for (let pass = 0; pass < 14; pass++) {
    const K = pass < 7 ? 24 : 10;
    for (const m of matches) {
      const ra = elo[m.a];
      const rb = elo[m.b];
      const ea = 1 / (1 + Math.pow(10, (rb - ra) / 400));
      const sa = m.winner === 'A' ? 1 : m.winner === 'B' ? 0 : 0.5;
      elo[m.a] = ra + K * (sa - ea);
      elo[m.b] = rb + K * ((1 - sa) - (1 - ea));
    }
  }
  return elo;
}

function makeTracker(ids) {
  const map = {};
  for (const id of ids) {
    map[id] = {
      id,
      wins: 0,
      losses: 0,
      draws: 0,
      games: 0,
      totalDur: 0,
      timeouts: 0,
      totalStarved: 0,
      totalHullRem: 0
    };
  }
  return map;
}

function recordPair(tracker, matches, idA, idB, res) {
  matches.push({ a: idA, b: idB, winner: res.winner });
  const a = tracker[idA];
  const b = tracker[idB];
  a.games++;
  b.games++;
  a.totalDur += res.duration;
  b.totalDur += res.duration;
  if (res.timeout) {
    a.timeouts++;
    b.timeouts++;
  }
  a.totalStarved += res.aStarvedPct || 0;
  b.totalStarved += res.bStarvedPct || 0;
  a.totalHullRem += res.aHullPct || 0;
  b.totalHullRem += res.bHullPct || 0;
  if (res.winner === 'A') {
    a.wins++;
    b.losses++;
  } else if (res.winner === 'B') {
    b.wins++;
    a.losses++;
  } else {
    a.draws++;
    b.draws++;
  }
}

function summarizeTracker(tracker, matches) {
  const ids = Object.keys(tracker);
  const elo = computeEloRatings(ids, matches);
  return ids
    .map((id) => {
      const s = tracker[id];
      const winPct = s.games > 0 ? ((s.wins + 0.5 * s.draws) / s.games) * 100 : 0;
      return {
        id,
        elo: Math.round(elo[id]),
        winPct: Number(winPct.toFixed(1)),
        record: `${s.wins}-${s.losses}-${s.draws}`,
        avgTTK: Number((s.totalDur / Math.max(1, s.games)).toFixed(1)),
        timeoutPct: Number(((s.timeouts / Math.max(1, s.games)) * 100).toFixed(0)),
        starvedPct: Number(((s.totalStarved / Math.max(1, s.games)) * 100).toFixed(1)),
        avgHullRem: Number(((s.totalHullRem / Math.max(1, s.games)) * 100).toFixed(1))
      };
    })
    .sort((x, y) => y.elo - x.elo);
}

function printRankTable(title, rows) {
  console.log(`\n=== ${title} ===`);
  console.log(
    [
      'ID'.padEnd(20),
      'ELO'.padStart(5),
      'WIN%'.padStart(6),
      'W-L-D'.padStart(9),
      'TTK(s)'.padStart(7),
      'TO%'.padStart(5),
      'STARV%'.padStart(7),
      'HULL%'.padStart(6)
    ].join(' ')
  );
  console.log('-'.repeat(72));
  for (const r of rows) {
    console.log(
      [
        r.id.padEnd(20),
        String(r.elo).padStart(5),
        (r.winPct.toFixed(1) + '%').padStart(6),
        r.record.padStart(9),
        r.avgTTK.toFixed(1).padStart(7),
        (r.timeoutPct + '%').padStart(5),
        (r.starvedPct.toFixed(1) + '%').padStart(7),
        (r.avgHullRem.toFixed(0) + '%').padStart(6)
      ].join(' ')
    );
  }
}

/**
 * Run a Skirmish / Weapon Duel match with optional uncapped fighter counts (e.g. 9F or 12F vs 1Fr!)
 * Both sides piloted by identical Veteran FighterAI (zero human input, zero neural asymmetry).
 */
function runSkirmishMatch(env, seed, config) {
  env.reseed(seed);
  const { HB, game } = env;
  const dt = 1 / 60;
  const maxTicks = Math.round((config.maxSeconds || 95) / dt);

  game.gameMode = 'skirmish';
  game.arenaMode = config.arena || 'open';
  game.allyAiDifficulty = config.aiDifficulty || 'veteran';
  game.enemyAiDifficulty = config.aiDifficulty || 'veteran';
  game.enemyPreset = 'random';
  game.enemyCorvettePreset = 'random';
  game.enemyFrigatePreset = 'random';

  // Cap UI fleet inputs cleanly, then inject any overflow ships (e.g. 9 or 12 fighters) cleanly below
  const reqAlly = Object.assign({ fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 0 }, config.teamA.allies || {});
  const reqEnemy = Object.assign({ fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 0 }, config.teamB.fleet || {});

  game.playerShipClass = config.teamA.shipClass;
  game.allyFleet = {
    fighter_mk1: Math.min(4, reqAlly.fighter_mk1),
    corvette_mk1: Math.min(2, reqAlly.corvette_mk1),
    frigate_mk1: Math.min(1, reqAlly.frigate_mk1)
  };
  game.enemyFleet = {
    fighter_mk1: Math.min(6, reqEnemy.fighter_mk1),
    corvette_mk1: Math.min(3, reqEnemy.corvette_mk1),
    frigate_mk1: Math.min(2, reqEnemy.frigate_mk1)
  };
  if (game.enemyFleet.fighter_mk1 + game.enemyFleet.corvette_mk1 + game.enemyFleet.frigate_mk1 <= 0) {
    game.enemyFleet.fighter_mk1 = 1;
  }

  // Team A flagship loadout
  if (config.teamA.shipClass === 'fighter_mk1') {
    const w = config.teamA.weapons || ['plasma_cannon', 'ballistic_stream'];
    game.selectedPrimary = w[0];
    game.selectedSecondary = w[1];
  } else if (config.teamA.shipClass === 'corvette_mk1') {
    game.corvetteMounts = config.teamA.mountConfigs
      ? cloneMounts(config.teamA.mountConfigs)
      : HB.Data.cloneCorvettePresetMounts(config.teamA.preset || 'escort_flak');
  } else if (config.teamA.shipClass === 'frigate_mk1') {
    game.frigateMounts = config.teamA.mountConfigs
      ? cloneMounts(config.teamA.mountConfigs)
      : HB.Data.cloneFrigatePresetMounts(config.teamA.preset || 'broadside_brawler');
  }
  game.selectedSubsystems = Object.assign(
    { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'standard' },
    config.teamA.subsystems || {}
  );

  // Explicit Team B build overrides
  game._resolveEnemyFighterBuild = config.teamB.fighterBuild
    ? () => ({
        weapons: config.teamB.fighterBuild.weapons.slice(),
        subsystems: Object.assign(
          { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'standard' },
          config.teamB.fighterBuild.subsystems || {}
        )
      })
    : env.origFighterRes;
  game._resolveEnemyCorvetteBuild = config.teamB.corvetteBuild
    ? () => ({
        mountConfigs: cloneMounts(config.teamB.corvetteBuild.mountConfigs),
        subsystems: Object.assign(
          { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'standard' },
          config.teamB.corvetteBuild.subsystems || {}
        )
      })
    : env.origCorvRes;
  game._resolveEnemyFrigateBuild = config.teamB.frigateBuild
    ? () => ({
        mountConfigs: cloneMounts(config.teamB.frigateBuild.mountConfigs),
        subsystems: Object.assign(
          { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'standard' },
          config.teamB.frigateBuild.subsystems || {}
        )
      })
    : env.origFrigRes;

  game.startNewMatch();

  // Restore resolvers
  game._resolveEnemyFighterBuild = env.origFighterRes;
  game._resolveEnemyCorvetteBuild = env.origCorvRes;
  game._resolveEnemyFrigateBuild = env.origFrigRes;

  // Inject any overflow ships (e.g. 9F or 12F vs 1Fr, or 4C vs 1Fr) cleanly into formation!
  const injectOverflow = (team, desired, actual, baseColors, xBase, dirSign) => {
    const classes = ['frigate_mk1', 'corvette_mk1', 'fighter_mk1'];
    const planet = game.world.planets && game.world.planets[0] ? game.world.planets[0] : null;
    for (const cls of classes) {
      const extra = (desired[cls] || 0) - (actual[cls] || 0);
      for (let i = 0; i < extra; i++) {
        const idx = (actual[cls] || 0) + i;
        const side = idx % 2 === 0 ? -1 : 1;
        const rank = Math.floor(idx / 2);
        const spacingY = cls === 'frigate_mk1' ? 280 : cls === 'corvette_mk1' ? 195 : 120;
        const x = xBase + dirSign * (95 + rank * 75);
        const y = side * (spacingY * (0.6 + (rank % 3) * 0.8));
        const angle = dirSign > 0 ? Math.PI : 0;
        let opts = {
          id: `ovf_${team}_${cls}_${idx}`,
          name: `OVF-${idx}`,
          team,
          isPlayer: false,
          shipDefId: cls,
          autoSafetyFloor: 0.25,
          x,
          y,
          angle,
          colors: baseColors
        };
        if (cls === 'fighter_mk1') {
          const b = env.origFighterRes(idx);
          opts.weaponLoadout = b.weapons;
          opts.subsystems = b.subsystems;
        } else if (cls === 'corvette_mk1') {
          const b = env.origCorvRes(idx);
          opts.mountConfigs = b.mountConfigs;
          opts.subsystems = b.subsystems;
        } else {
          const b = env.origFrigRes(idx);
          opts.mountConfigs = b.mountConfigs;
          opts.subsystems = b.subsystems;
        }
        const sh = new HB.Ship(opts);
        if (planet) {
          game._applyInitialOrbitalDrift([sh], planet, 90);
        }
        game.world.ships.push(sh);
        game.world.ais.push(new HB.FighterAI(sh, { difficulty: game.allyAiDifficulty, useNeural: false }));
      }
    }
  };

  const allyColors = { hull: '#cfe6f5', trim: '#52e5b7', engine: '#52e5b7', shield: '#52e5b7' };
  const enemyColors = { hull: '#e8d8d8', trim: '#ef5350', engine: '#ff8a4c', shield: '#f07167' };
  injectOverflow('player', reqAlly, game.allyFleet, allyColors, -820, -1);
  injectOverflow('enemy', reqEnemy, game.enemyFleet, enemyColors, 820, 1);

  // Pilot Team A flagship with identical scripted FighterAI (no human input, no neural asymmetry)
  const playerShip = game.world.player;
  const playerAI = new HB.FighterAI(playerShip, { difficulty: game.allyAiDifficulty, useNeural: false });
  game.world.ais.unshift(playerAI);

  let aLowEnergyTicks = 0;
  let bLowEnergyTicks = 0;
  let totalTicks = 0;

  for (let t = 0; t < maxTicks; t++) {
    if (game.state !== 'PLAYING') break;
    game._fixedUpdate(dt);
    totalTicks++;

    if (playerShip.alive && playerShip.energy / playerShip.maxEnergy < 0.15) aLowEnergyTicks++;
    const primaryEnemy = game.world.ships.find((s) => s.team === 'enemy' && s.alive && !s.isOrbitalBase);
    if (primaryEnemy && primaryEnemy.energy / primaryEnemy.maxEnergy < 0.15) bLowEnergyTicks++;

    // Notice in Skirmish, if player flagship dies while allies are still fighting,
    // allow full fleet-vs-fleet resolution when config.fullFleetResolution is true!
    if (config.fullFleetResolution && !playerShip.alive) {
      const aAliveNow = game.world.ships.filter((s) => s.team === 'player' && s.alive && !s.isOrbitalBase).length;
      const bAliveNow = game.world.ships.filter((s) => s.team === 'enemy' && s.alive && !s.isOrbitalBase).length;
      if (aAliveNow > 0 && bAliveNow > 0) {
        game.state = 'PLAYING';
        game.endDelayTimer = 0;
      }
    }
  }

  const aShips = game.world.ships.filter((s) => s.team === 'player' && !s.isOrbitalBase);
  const bShips = game.world.ships.filter((s) => s.team === 'enemy' && !s.isOrbitalBase);
  const aAlive = aShips.filter((s) => s.alive).length;
  const bAlive = bShips.filter((s) => s.alive).length;
  const aHullPct =
    aShips.reduce((sum, s) => sum + (s.alive ? s.hull : 0), 0) /
    Math.max(1, aShips.reduce((sum, s) => sum + s.maxHull, 0));
  const bHullPct =
    bShips.reduce((sum, s) => sum + (s.alive ? s.hull : 0), 0) /
    Math.max(1, bShips.reduce((sum, s) => sum + s.maxHull, 0));

  let winner = 'DRAW';
  if (bAlive === 0 && aAlive > 0) winner = 'A';
  else if (aAlive === 0 && bAlive > 0) winner = 'B';
  else if (aHullPct > bHullPct + 0.08) winner = 'A';
  else if (bHullPct > aHullPct + 0.08) winner = 'B';

  return {
    winner,
    timeout: aAlive > 0 && bAlive > 0,
    duration: totalTicks * dt,
    aAlive,
    bAlive,
    aHullPct,
    bHullPct,
    aOrdnanceCleared: game.matchStats.playerMissilesShotDown || 0,
    aStarvedPct: totalTicks > 0 ? aLowEnergyTicks / totalTicks : 0,
    bStarvedPct: totalTicks > 0 ? bLowEnergyTicks / totalTicks : 0
  };
}

/**
 * Run a full mission simulation (Convoy Escort/Raid, Orbital Siege Def/Off, Last Stand)
 * using production AI for ALL ships including the player flagship!
 */
function runMissionMatch(env, seed, config) {
  env.reseed(seed);
  const { HB, game } = env;
  const dt = 1 / 60;
  const maxTicks = Math.round((config.maxSeconds || 210) / dt);

  game.gameMode = config.gameMode;
  game.arenaMode = config.arena || 'asteroids';
  game.convoyArena = config.arena === 'planet' ? 'planet' : 'asteroids';
  game.convoySide = config.convoySide || 'escort';
  game.convoyDuration = config.convoyDuration || '3m';
  game.siegeSide = config.siegeSide || 'defense';
  game.siegeDuration = config.siegeDuration || '3m';
  game.survivalMode = config.survivalMode || 'gauntlet';
  game.survivalIntensity = config.survivalIntensity || 'standard';
  game.allyAiDifficulty = config.aiDifficulty || 'veteran';
  game.enemyAiDifficulty = config.aiDifficulty || 'veteran';
  game.enemyPreset = 'random';
  game.enemyCorvettePreset = 'random';
  game.enemyFrigatePreset = 'random';

  game.playerShipClass = config.playerShipClass || 'corvette_mk1';
  game.convoyHull = game.playerShipClass;
  game.allyFleet = Object.assign({ fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 0 }, config.allyFleet || {});
  game.enemyFleet = Object.assign({ fighter_mk1: 1, corvette_mk1: 0, frigate_mk1: 0 }, config.enemyFleet || {});

  if (game.playerShipClass === 'corvette_mk1') {
    game.corvetteMounts = HB.Data.cloneCorvettePresetMounts(config.corvettePreset || 'escort_flak');
  } else if (game.playerShipClass === 'frigate_mk1') {
    game.frigateMounts = HB.Data.cloneFrigatePresetMounts(config.frigatePreset || 'broadside_brawler');
  } else {
    game.selectedPrimary = 'plasma_cannon';
    game.selectedSecondary = 'ballistic_stream';
  }
  game.selectedSubsystems = { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'standard' };

  game.startNewMatch();

  const playerShip = game.world.player;
  const role =
    config.gameMode === 'convoy'
      ? config.convoySide === 'raid'
        ? 'raider'
        : 'escort'
      : config.gameMode === 'siege'
        ? config.siegeSide === 'offense'
          ? 'siege_attacker'
          : 'siege_defender'
        : 'skirmish';

  game.world.ais.unshift(new HB.FighterAI(playerShip, { role, difficulty: game.allyAiDifficulty, useNeural: false }));

  let totalTicks = 0;
  for (let t = 0; t < maxTicks; t++) {
    if (game.state !== 'PLAYING') break;
    game._fixedUpdate(dt);
    totalTicks++;
  }

  const out = {
    state: game.state,
    won: game.state === 'VICTORY',
    duration: totalTicks * dt,
    playerAlive: Boolean(playerShip && playerShip.alive)
  };
  if (game.world.convoy) {
    out.raidScore = game.world.convoy.attackerScore;
    out.freightersSafe = game.world.convoy.freightersSafe;
    out.progress = game.world.convoy.progress;
  }
  if (game.world.siege) {
    const b = game.world.siege.bastion;
    out.bastionAlive = Boolean(b && b.alive);
    out.bastionHullPct = b && b.alive ? b.hull / b.maxHull : 0;
    out.timeRemaining = game.world.siege.timeRemaining;
  }
  if (game.world.survival) {
    out.wave = game.world.survival.wave;
    out.wavesCleared = game.world.survival.wavesCleared;
    out.kills = game.world.survival.kills;
  }
  return out;
}

function main() {
  const tStart = Date.now();
  const env = createReusableEnv(1001);
  const HB = env.HB;

  const smallWeapons = Array.from(HB.Data.getWeaponsForMountSize('small'));
  const smallEnergy = smallWeapons.filter((w) => w.damageType === 'energy').map((w) => w.id);
  const smallHull = smallWeapons.filter((w) => w.damageType !== 'energy').map((w) => w.id);
  const mediumWeapons = Array.from(HB.Data.getWeaponsForMountSize('medium')).map((w) => w.id);

  let seed = 8800;
  let totalMatches = 0;
  const report = {
    generatedAt: new Date().toISOString(),
    only: ONLY_ARG,
    fastMode: FAST_MODE,
    smallEnergy: null,
    smallHull: null,
    medium1v1: null,
    medium1v3: null,
    mediumFrigate: null,
    shipRatios: [],
    missions: {}
  };

  console.log(`=== HULLBREAKER BALANCE v3 SUITE (only=${ONLY_ARG}, fast=${FAST_MODE}) ===`);

  // =========================================================================
  // SUITE A & B: ALL 20 WEAPONS (8 SMALL + 12 MEDIUM)
  // =========================================================================
  if (ONLY_ARG === 'all' || ONLY_ARG === 'weapons') {
    const arenas = FAST_MODE ? ['open'] : ['open', 'asteroids'];

    // A1: Small Energy (3 weapons)
    const sEnergyTracker = makeTracker(smallEnergy);
    const sEnergyMatches = [];
    const hullPartners = FAST_MODE ? ['ballistic_stream'] : ['ballistic_stream', 'dumbfire_rocket'];
    for (const partner of hullPartners) {
      for (const arena of arenas) {
        for (let i = 0; i < smallEnergy.length; i++) {
          for (let j = i + 1; j < smallEnergy.length; j++) {
            for (let side = 0; side < 2; side++) {
              const left = side === 0 ? smallEnergy[i] : smallEnergy[j];
              const right = side === 0 ? smallEnergy[j] : smallEnergy[i];
              const res = runSkirmishMatch(env, seed++, {
                arena,
                maxSeconds: 55,
                teamA: { shipClass: 'fighter_mk1', weapons: [left, partner] },
                teamB: { fleet: { fighter_mk1: 1 }, fighterBuild: { weapons: [right, partner] } }
              });
              recordPair(sEnergyTracker, sEnergyMatches, left, right, res);
              totalMatches++;
            }
          }
        }
      }
    }
    report.smallEnergy = summarizeTracker(sEnergyTracker, sEnergyMatches);
    printRankTable('SUITE A1: SMALL ANTI-SHIELD WEAPONS (2 Small, 1v1 Fighter)', report.smallEnergy);

    // A2: Small Hull (5 weapons)
    const sHullTracker = makeTracker(smallHull);
    const sHullMatches = [];
    const energyPartners = FAST_MODE ? ['plasma_cannon'] : ['plasma_cannon', 'energy_orb'];
    for (const partner of energyPartners) {
      for (const arena of arenas) {
        for (let i = 0; i < smallHull.length; i++) {
          for (let j = i + 1; j < smallHull.length; j++) {
            for (let side = 0; side < 2; side++) {
              const left = side === 0 ? smallHull[i] : smallHull[j];
              const right = side === 0 ? smallHull[j] : smallHull[i];
              const res = runSkirmishMatch(env, seed++, {
                arena,
                maxSeconds: 55,
                teamA: { shipClass: 'fighter_mk1', weapons: [partner, left] },
                teamB: { fleet: { fighter_mk1: 1 }, fighterBuild: { weapons: [partner, right] } }
              });
              recordPair(sHullTracker, sHullMatches, left, right, res);
              totalMatches++;
            }
          }
        }
      }
    }
    report.smallHull = summarizeTracker(sHullTracker, sHullMatches);
    printRankTable('SUITE A2: SMALL HULL WEAPONS (5 Small, 1v1 Fighter)', report.smallHull);

    // B1: All 12 Medium Weapons — 1v1 Corvette Round-Robin (132 side-swapped matches!)
    const med1v1Tracker = makeTracker(mediumWeapons);
    const med1v1Matches = [];
    for (let i = 0; i < mediumWeapons.length; i++) {
      for (let j = i + 1; j < mediumWeapons.length; j++) {
        for (let side = 0; side < 2; side++) {
          const left = side === 0 ? mediumWeapons[i] : mediumWeapons[j];
          const right = side === 0 ? mediumWeapons[j] : mediumWeapons[i];
          const res = runSkirmishMatch(env, seed++, {
            arena: 'open',
            maxSeconds: 70,
            teamA: { shipClass: 'corvette_mk1', mountConfigs: makeControlCorvetteMounts(left) },
            teamB: { fleet: { corvette_mk1: 1 }, corvetteBuild: { mountConfigs: makeControlCorvetteMounts(right) } }
          });
          recordPair(med1v1Tracker, med1v1Matches, left, right, res);
          totalMatches++;
        }
      }
    }
    report.medium1v1 = summarizeTracker(med1v1Tracker, med1v1Matches);
    printRankTable('SUITE B1: ALL 12 MEDIUM WEAPONS — 1v1 CORVETTE ROUND-ROBIN', report.medium1v1);

    // B2: All 12 Medium Weapons — 1v3 Corvette vs 3 Fighters Anti-Swarm Trial
    const trials1v3 = FAST_MODE ? 2 : 4;
    const med1v3 = [];
    for (const wId of mediumWeapons) {
      let wins = 0;
      let dur = 0;
      let hull = 0;
      for (let k = 0; k < trials1v3; k++) {
        const res = runSkirmishMatch(env, seed++, {
          arena: k % 2 === 0 ? 'open' : 'asteroids',
          maxSeconds: 70,
          fullFleetResolution: true,
          teamA: { shipClass: 'corvette_mk1', mountConfigs: makeControlCorvetteMounts(wId) },
          teamB: { fleet: { fighter_mk1: 3 } }
        });
        if (res.winner === 'A') wins++;
        dur += res.duration;
        hull += res.aHullPct;
        totalMatches++;
      }
      med1v3.push({
        id: wId,
        winPct: Number(((wins / trials1v3) * 100).toFixed(0)),
        avgHullRem: Number(((hull / trials1v3) * 100).toFixed(1)),
        avgTTK: Number((dur / trials1v3).toFixed(1))
      });
    }
    med1v3.sort((a, b) => b.winPct - a.winPct || b.avgHullRem - a.avgHullRem);
    report.medium1v3 = med1v3;
    console.log('\n=== SUITE B2: ALL 12 MEDIUM WEAPONS — 1 CORVETTE vs 3 FIGHTERS ===');
    for (const r of med1v3) {
      console.log(`  ${r.id.padEnd(20)} WIN ${(r.winPct + '%').padStart(4)}  HULL ${(r.avgHullRem.toFixed(1) + '%').padStart(5)}  TTK ${r.avgTTK.toFixed(1)}s`);
    }

    // B3: All 12 Medium Weapons — 1v1 Frigate Rotating Turrets Trial
    const frigTrials = 2;
    const medFrig = [];
    const controlFrigMounts = HB.Data.cloneFrigatePresetMounts('broadside_brawler');
    for (const wId of mediumWeapons) {
      let wins = 0;
      let hull = 0;
      let dur = 0;
      for (let k = 0; k < frigTrials; k++) {
        const res = runSkirmishMatch(env, seed++, {
          arena: 'open',
          maxSeconds: 90,
          teamA: { shipClass: 'frigate_mk1', mountConfigs: makeControlFrigateMounts(wId) },
          teamB: { fleet: { frigate_mk1: 1 }, frigateBuild: { mountConfigs: controlFrigMounts } }
        });
        if (res.winner === 'A') wins++;
        hull += res.aHullPct;
        dur += res.duration;
        totalMatches++;
      }
      medFrig.push({
        id: wId,
        winPct: Number(((wins / frigTrials) * 100).toFixed(0)),
        avgHullRem: Number(((hull / frigTrials) * 100).toFixed(1)),
        avgTTK: Number((dur / frigTrials).toFixed(1))
      });
    }
    medFrig.sort((a, b) => b.winPct - a.winPct || b.avgHullRem - a.avgHullRem);
    report.mediumFrigate = medFrig;
    console.log('\n=== SUITE B3: ALL 12 MEDIUM WEAPONS — 1v1 FRIGATE TURRETS ===');
    for (const r of medFrig) {
      console.log(`  ${r.id.padEnd(20)} WIN ${(r.winPct + '%').padStart(4)}  HULL ${(r.avgHullRem.toFixed(1) + '%').padStart(5)}  TTK ${r.avgTTK.toFixed(1)}s`);
    }
  }

  // =========================================================================
  // SUITE C: SHIP CLASS RATIO MATRIX (3F=1C, 3C=1Fr, 9F=1Fr + Brackets)
  // =========================================================================
  if (ONLY_ARG === 'all' || ONLY_ARG === 'ratios') {
    const corvPresets = Object.keys(HB.Data.CORVETTE_PRESETS || { escort_flak: 1 });
    const frigPresets = Object.keys(HB.Data.FRIGATE_PRESETS || { broadside_brawler: 1 });
    const ratioArenas = FAST_MODE ? ['open', 'asteroids'] : ['open', 'asteroids', 'planet'];
    const trialsPerRatio = FAST_MODE ? 6 : 12; // half TeamA=Capital, half TeamA=Swarm (side-swapped!)

    const ratioConfigs = [
      { label: '2 Fighters vs 1 Corvette', target: false, capital: 'corvette_mk1', swarmClass: 'fighter_mk1', swarmCount: 2 },
      { label: '3 Fighters vs 1 Corvette (TARGET)', target: true, capital: 'corvette_mk1', swarmClass: 'fighter_mk1', swarmCount: 3 },
      { label: '4 Fighters vs 1 Corvette', target: false, capital: 'corvette_mk1', swarmClass: 'fighter_mk1', swarmCount: 4 },
      { label: '2 Corvettes vs 1 Frigate', target: false, capital: 'frigate_mk1', swarmClass: 'corvette_mk1', swarmCount: 2 },
      { label: '3 Corvettes vs 1 Frigate (TARGET)', target: true, capital: 'frigate_mk1', swarmClass: 'corvette_mk1', swarmCount: 3 },
      { label: '4 Corvettes vs 1 Frigate', target: false, capital: 'frigate_mk1', swarmClass: 'corvette_mk1', swarmCount: 4 },
      { label: '6 Fighters vs 1 Frigate', target: false, capital: 'frigate_mk1', swarmClass: 'fighter_mk1', swarmCount: 6 },
      { label: '9 Fighters vs 1 Frigate (TARGET)', target: true, capital: 'frigate_mk1', swarmClass: 'fighter_mk1', swarmCount: 9 },
      { label: '12 Fighters vs 1 Frigate', target: false, capital: 'frigate_mk1', swarmClass: 'fighter_mk1', swarmCount: 12 }
    ];

    console.log('\n=== SUITE C: SHIP CLASS RATIO MATRIX (Target: 3F≈1C, 3C≈1Fr, 9F≈1Fr → ~50% Win) ===');
    console.log(
      [
        'MATCHUP'.padEnd(36),
        'CAP_WIN%'.padStart(9),
        'SWM_WIN%'.padStart(9),
        'DRAW%'.padStart(6),
        'CAP_HULL'.padStart(9),
        'SWM_HULL'.padStart(9),
        'DUR(s)'.padStart(7)
      ].join(' ')
    );
    console.log('-'.repeat(92));

    for (const rc of ratioConfigs) {
      let capWins = 0;
      let swmWins = 0;
      let draws = 0;
      let capHullSum = 0;
      let swmHullSum = 0;
      let durSum = 0;

      for (let t = 0; t < trialsPerRatio; t++) {
        const arena = ratioArenas[t % ratioArenas.length];
        const capIsA = t % 2 === 0;
        const cPreset = corvPresets[t % corvPresets.length];
        const fPreset = frigPresets[t % frigPresets.length];

        let cfg;
        if (capIsA) {
          cfg = {
            arena,
            maxSeconds: 110,
            fullFleetResolution: true,
            teamA: {
              shipClass: rc.capital,
              preset: rc.capital === 'frigate_mk1' ? fPreset : cPreset
            },
            teamB: {
              fleet: { [rc.swarmClass]: rc.swarmCount }
            }
          };
        } else {
          const swmAllies = { [rc.swarmClass]: rc.swarmCount - 1 };
          cfg = {
            arena,
            maxSeconds: 110,
            fullFleetResolution: true,
            teamA: {
              shipClass: rc.swarmClass,
              allies: swmAllies,
              preset: rc.swarmClass === 'corvette_mk1' ? cPreset : undefined
            },
            teamB: {
              fleet: { [rc.capital]: 1 },
              corvetteBuild:
                rc.capital === 'corvette_mk1'
                  ? { mountConfigs: HB.Data.cloneCorvettePresetMounts(cPreset) }
                  : undefined,
              frigateBuild:
                rc.capital === 'frigate_mk1'
                  ? { mountConfigs: HB.Data.cloneFrigatePresetMounts(fPreset) }
                  : undefined
            }
          };
        }

        const res = runSkirmishMatch(env, seed++, cfg);
        totalMatches++;
        const capWon = (capIsA && res.winner === 'A') || (!capIsA && res.winner === 'B');
        const swmWon = (capIsA && res.winner === 'B') || (!capIsA && res.winner === 'A');
        if (capWon) capWins++;
        else if (swmWon) swmWins++;
        else draws++;
        capHullSum += capIsA ? res.aHullPct : res.bHullPct;
        swmHullSum += capIsA ? res.bHullPct : res.aHullPct;
        durSum += res.duration;
      }

      const row = {
        label: rc.label,
        target: rc.target,
        trials: trialsPerRatio,
        capWinPct: Number((((capWins + 0.5 * draws) / trialsPerRatio) * 100).toFixed(1)),
        swmWinPct: Number((((swmWins + 0.5 * draws) / trialsPerRatio) * 100).toFixed(1)),
        drawPct: Number(((draws / trialsPerRatio) * 100).toFixed(0)),
        capAvgHull: Number(((capHullSum / trialsPerRatio) * 100).toFixed(1)),
        swmAvgHull: Number(((swmHullSum / trialsPerRatio) * 100).toFixed(1)),
        avgDur: Number((durSum / trialsPerRatio).toFixed(1))
      };
      report.shipRatios.push(row);
      console.log(
        [
          row.label.padEnd(36),
          (row.capWinPct.toFixed(1) + '%').padStart(9),
          (row.swmWinPct.toFixed(1) + '%').padStart(9),
          (row.drawPct + '%').padStart(6),
          (row.capAvgHull.toFixed(1) + '%').padStart(9),
          (row.swmAvgHull.toFixed(1) + '%').padStart(9),
          row.avgDur.toFixed(1).padStart(7)
        ].join(' ')
      );
    }
  }

  // =========================================================================
  // SUITE D: ALL 4 MISSIONS AUDIT (Convoy, Orbital Siege, Last Stand, Skirmish)
  // =========================================================================
  if (ONLY_ARG === 'all' || ONLY_ARG === 'missions') {
    const mTrials = FAST_MODE ? 4 : 6;
    console.log('\n=== SUITE D: ALL 4 MISSIONS BALANCE AUDIT (AI-vs-AI, Zero Tokens) ===');

    const missionSpecs = [
      // 1. Convoy Escort (Defense & Offense across Asteroids & Planet Orbit)
      {
        key: 'convoy_escort_ast',
        label: 'Convoy ESCORT (Ast, C+2F vs C+2F)',
        cfg: {
          gameMode: 'convoy', convoySide: 'escort', convoyDuration: '3m', arena: 'asteroids',
          playerShipClass: 'corvette_mk1', allyFleet: { fighter_mk1: 2 }, enemyFleet: { corvette_mk1: 1, fighter_mk1: 2 },
          maxSeconds: 210
        }
      },
      {
        key: 'convoy_escort_pl',
        label: 'Convoy ESCORT (Planet, C+2F vs C+2F)',
        cfg: {
          gameMode: 'convoy', convoySide: 'escort', convoyDuration: '3m', arena: 'planet',
          playerShipClass: 'corvette_mk1', allyFleet: { fighter_mk1: 2 }, enemyFleet: { corvette_mk1: 1, fighter_mk1: 2 },
          maxSeconds: 210
        }
      },
      {
        key: 'convoy_raid_ast',
        label: 'Convoy RAID (Ast, C+2F vs C+2F)',
        cfg: {
          gameMode: 'convoy', convoySide: 'raid', convoyDuration: '3m', arena: 'asteroids',
          playerShipClass: 'corvette_mk1', allyFleet: { fighter_mk1: 2 }, enemyFleet: { corvette_mk1: 1, fighter_mk1: 2 },
          maxSeconds: 210
        }
      },
      {
        key: 'convoy_raid_pl',
        label: 'Convoy RAID (Planet, C+2F vs C+2F)',
        cfg: {
          gameMode: 'convoy', convoySide: 'raid', convoyDuration: '3m', arena: 'planet',
          playerShipClass: 'corvette_mk1', allyFleet: { fighter_mk1: 2 }, enemyFleet: { corvette_mk1: 1, fighter_mk1: 2 },
          maxSeconds: 210
        }
      },
      // 2. Orbital Siege (Defense & Offense across Asteroids & Planet Orbit)
      {
        key: 'siege_def_ast',
        label: 'Siege DEFEND (Ast, C+2F+B vs 1Fr+1C+2F)',
        cfg: {
          gameMode: 'siege', siegeSide: 'defense', siegeDuration: '3m', arena: 'asteroids',
          playerShipClass: 'corvette_mk1', allyFleet: { fighter_mk1: 2 }, enemyFleet: { frigate_mk1: 1, corvette_mk1: 1, fighter_mk1: 2 },
          maxSeconds: 195
        }
      },
      {
        key: 'siege_def_pl',
        label: 'Siege DEFEND (Planet, C+2F+B vs 1Fr+1C+2F)',
        cfg: {
          gameMode: 'siege', siegeSide: 'defense', siegeDuration: '3m', arena: 'planet',
          playerShipClass: 'corvette_mk1', allyFleet: { fighter_mk1: 2 }, enemyFleet: { frigate_mk1: 1, corvette_mk1: 1, fighter_mk1: 2 },
          maxSeconds: 195
        }
      },
      {
        key: 'siege_off_ast',
        label: 'Siege ASSAULT (Ast, 1Fr+1C+2F vs C+2F+B)',
        cfg: {
          gameMode: 'siege', siegeSide: 'offense', siegeDuration: '3m', arena: 'asteroids',
          playerShipClass: 'frigate_mk1', allyFleet: { corvette_mk1: 1, fighter_mk1: 2 }, enemyFleet: { corvette_mk1: 1, fighter_mk1: 2 },
          maxSeconds: 195
        }
      },
      {
        key: 'siege_off_pl',
        label: 'Siege ASSAULT (Planet, 1Fr+1C+2F vs C+2F+B)',
        cfg: {
          gameMode: 'siege', siegeSide: 'offense', siegeDuration: '3m', arena: 'planet',
          playerShipClass: 'frigate_mk1', allyFleet: { corvette_mk1: 1, fighter_mk1: 2 }, enemyFleet: { corvette_mk1: 1, fighter_mk1: 2 },
          maxSeconds: 195
        }
      },
      // 3. Last Stand (5-Wave Gauntlet Standard & Brutal)
      {
        key: 'surv_std_corv',
        label: 'Last Stand 5W STD (Ast, C+2F)',
        cfg: {
          gameMode: 'survival', survivalMode: 'gauntlet', survivalIntensity: 'standard', arena: 'asteroids',
          playerShipClass: 'corvette_mk1', allyFleet: { fighter_mk1: 2 },
          maxSeconds: 360
        }
      },
      {
        key: 'surv_std_frig',
        label: 'Last Stand 5W STD (Ast, 1Fr+2F)',
        cfg: {
          gameMode: 'survival', survivalMode: 'gauntlet', survivalIntensity: 'standard', arena: 'asteroids',
          playerShipClass: 'frigate_mk1', allyFleet: { fighter_mk1: 2 },
          maxSeconds: 360
        }
      },
      {
        key: 'surv_bru_frig',
        label: 'Last Stand 5W BRUTAL (Ast, 1Fr+1C+2F)',
        cfg: {
          gameMode: 'survival', survivalMode: 'gauntlet', survivalIntensity: 'brutal', arena: 'asteroids',
          playerShipClass: 'frigate_mk1', allyFleet: { corvette_mk1: 1, fighter_mk1: 2 },
          maxSeconds: 360
        }
      },
      {
        key: 'surv_std_planet',
        label: 'Last Stand 5W STD (Planet, 1Fr+2F)',
        cfg: {
          gameMode: 'survival', survivalMode: 'gauntlet', survivalIntensity: 'standard', arena: 'planet',
          playerShipClass: 'frigate_mk1', allyFleet: { fighter_mk1: 2 },
          maxSeconds: 360
        }
      }
    ];

    console.log(
      ['MISSION'.padEnd(44), 'WIN%'.padStart(6), 'DUR(s)'.padStart(7), 'DETAILS'].join(' ')
    );
    console.log('-'.repeat(92));

    for (const ms of missionSpecs) {
      let wins = 0;
      let durSum = 0;
      let extraA = 0;
      let extraB = 0;

      for (let t = 0; t < mTrials; t++) {
        const res = runMissionMatch(env, seed++, ms.cfg);
        totalMatches++;
        if (res.won) wins++;
        durSum += res.duration;
        if (ms.cfg.gameMode === 'convoy') {
          extraA += res.raidScore || 0;
          extraB += res.freightersSafe || 0;
        } else if (ms.cfg.gameMode === 'siege') {
          extraA += res.bastionAlive ? 1 : 0;
          extraB += (res.bastionHullPct || 0) * 100;
        } else if (ms.cfg.gameMode === 'survival') {
          extraA += res.wavesCleared || 0;
          extraB += res.kills || 0;
        }
      }

      const winPct = Number(((wins / mTrials) * 100).toFixed(1));
      const avgDur = Number((durSum / mTrials).toFixed(1));
      let detail = '';
      if (ms.cfg.gameMode === 'convoy') {
        detail = `Raid ${(extraA / mTrials).toFixed(2)}/3 · Safe ${(extraB / mTrials).toFixed(2)}/3`;
      } else if (ms.cfg.gameMode === 'siege') {
        detail = `BastionAlive ${Math.round((extraA / mTrials) * 100)}% · AvgHull ${(extraB / mTrials).toFixed(0)}%`;
      } else if (ms.cfg.gameMode === 'survival') {
        detail = `AvgWaves ${(extraA / mTrials).toFixed(2)}/5 · AvgKills ${(extraB / mTrials).toFixed(1)}`;
      }
      report.missions[ms.key] = { label: ms.label, trials: mTrials, winPct, avgDur, detail };
      console.log(
        [ms.label.padEnd(44), (winPct.toFixed(0) + '%').padStart(6), avgDur.toFixed(1).padStart(7), detail].join(' ')
      );
    }
  }

  const elapsed = ((Date.now() - tStart) / 1000).toFixed(1);
  report.totalMatches = totalMatches;
  report.elapsedSec = Number(elapsed);
  console.log(`\nDone: ${totalMatches} matches simulated in ${elapsed}s (0 LLM tokens).`);

  if (OUT_ARG) {
    const outPath = path.isAbsolute(OUT_ARG) ? OUT_ARG : path.join(ROOT, OUT_ARG);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, JSON.stringify(report, null, 2));
    console.log(`Saved JSON report -> ${outPath}`);
  }
}

main();
