#!/usr/bin/env node
'use strict';

/**
 * HULLBREAKER — Headless Monte Carlo Balance Tournament Simulator
 *
 * Runs the EXACT production HULLBREAKER simulation (js/engine/*, js/data/*, js/game/*)
 * headlessly in Node.js with deterministic PRNG seeding, symmetric side-swapping,
 * and rich per-weapon telemetry (Win Rate, Elo, TTK, Hull Dmg, Shield Drained,
 * Ordnance Intercepted, and Reactor Starvation %).
 *
 * Usage:
 *   node tools/balance/arena_sim.js [--fast]
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..', '..');
const FAST_MODE = process.argv.includes('--fast');

// Deterministic Mulberry32 PRNG for reproducible arenas & AI jitter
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

// Preload all production source files once from index.html script order
const INDEX_HTML = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const SCRIPT_FILES = [...INDEX_HTML.matchAll(/<script src="([^"]+)"><\/script>/g)]
  .map((m) => m[1])
  .filter((f) => f !== 'js/main.js');
const SCRIPT_SOURCES = SCRIPT_FILES.map((rel) => ({
  rel,
  code: fs.readFileSync(path.join(ROOT, rel), 'utf8')
}));

function createHeadlessEnv(seed) {
  const rng = mulberry32(seed);
  const seededMath = Object.create(Math);
  seededMath.random = rng;

  const elMap = new Map();
  const ctx = {
    window: {},
    devicePixelRatio: 1,
    innerWidth: 1280,
    innerHeight: 800,
    document: {
      getElementById: (id) => {
        if (!elMap.has(id)) elMap.set(id, makeMockEl(id));
        return elMap.get(id);
      },
      addEventListener: () => {},
      querySelectorAll: () => [],
      createElement: (tag) => makeMockEl(tag)
    },
    addEventListener: () => {},
    console,
    Math: seededMath,
    Date,
    performance: { now: () => 0 },
    requestAnimationFrame: () => {}
  };
  ctx.window = ctx;

  for (const s of SCRIPT_SOURCES) {
    vm.runInNewContext(s.code, ctx, { filename: s.rel });
  }
  const HB = ctx.Hullbreaker;
  const game = new HB.Game(ctx.document.getElementById('game-canvas'));
  // Disable HUD/audio DOM churn during headless batch ticks for 5x speed
  game.hud.update = () => {};
  game.hud.setScreenState = () => {};
  game.audio._canPlay = () => false;
  return { HB, game, ctx };
}

/**
 * Run a single headless match with BOTH sides piloted by production FighterAI.
 * Returns { winner: 'A'|'B'|'DRAW', duration, teamAStats, teamBStats }
 */
function runHeadlessMatch(env, config) {
  const { HB, game } = env;
  const dt = 1 / 60;
  const maxSeconds = config.maxSeconds || 75;
  const maxTicks = Math.round(maxSeconds / dt);

  game.gameMode = 'skirmish';
  game.arenaMode = config.arena || 'open';
  game.playerShipClass = config.teamA.shipClass;
  game.allyFleet = Object.assign(
    { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 0 },
    config.teamA.allies || {}
  );
  game.enemyFleet = Object.assign(
    { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 0 },
    config.teamB.fleet
  );

  // Apply Team A loadout & subsystems
  if (config.teamA.shipClass === 'fighter_mk1') {
    game.selectedPrimary = config.teamA.weapons[0];
    game.selectedSecondary = config.teamA.weapons[1];
  } else if (config.teamA.shipClass === 'corvette_mk1') {
    game.corvetteMounts = config.teamA.mountConfigs;
  } else if (config.teamA.shipClass === 'frigate_mk1') {
    game.frigateMounts = config.teamA.mountConfigs;
  }
  game.selectedSubsystems = Object.assign(
    { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'standard' },
    config.teamA.subsystems || {}
  );

  // Override enemy build resolvers cleanly when explicit Team B loadouts are provided
  const origFighterRes = game._resolveEnemyFighterBuild.bind(game);
  const origCorvRes = game._resolveEnemyCorvetteBuild.bind(game);
  const origFrigRes = game._resolveEnemyFrigateBuild.bind(game);

  if (config.teamB.fighterBuild) {
    game._resolveEnemyFighterBuild = () => ({
      weapons: config.teamB.fighterBuild.weapons.slice(),
      subsystems: Object.assign(
        { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'standard' },
        config.teamB.fighterBuild.subsystems || {}
      )
    });
  }
  if (config.teamB.corvetteBuild) {
    game._resolveEnemyCorvetteBuild = () => ({
      mountConfigs: cloneMounts(config.teamB.corvetteBuild.mountConfigs),
      subsystems: Object.assign(
        { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'standard' },
        config.teamB.corvetteBuild.subsystems || {}
      )
    });
  }
  if (config.teamB.frigateBuild) {
    game._resolveEnemyFrigateBuild = () => ({
      mountConfigs: cloneMounts(config.teamB.frigateBuild.mountConfigs),
      subsystems: Object.assign(
        { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'standard' },
        config.teamB.frigateBuild.subsystems || {}
      )
    });
  }

  game.startNewMatch();

  // Restore resolvers
  game._resolveEnemyFighterBuild = origFighterRes;
  game._resolveEnemyCorvetteBuild = origCorvRes;
  game._resolveEnemyFrigateBuild = origFrigRes;

  // Give Team A's flagship an identical production FighterAI pilot (no human input!)
  game._applyPlayerInputs = () => {};
  const playerShip = game.world.player;
  const playerAI = new HB.FighterAI(playerShip);
  game.world.ais.unshift(playerAI);

  // Track energy starvation ticks
  let aLowEnergyTicks = 0;
  let bLowEnergyTicks = 0;
  let totalTicks = 0;

  for (let t = 0; t < maxTicks; t++) {
    if (game.state !== 'PLAYING') break;
    game._fixedUpdate(dt);
    totalTicks++;

    if (playerShip.alive && playerShip.energy / playerShip.maxEnergy < 0.15) {
      aLowEnergyTicks++;
    }
    const primaryEnemy = game.world.ships.find((s) => s.team === 'enemy' && s.alive);
    if (primaryEnemy && primaryEnemy.energy / primaryEnemy.maxEnergy < 0.15) {
      bLowEnergyTicks++;
    }
  }

  const aShips = game.world.ships.filter((s) => s.team === 'player');
  const bShips = game.world.ships.filter((s) => s.team === 'enemy');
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
    timeout: game.state === 'PLAYING',
    duration: totalTicks * dt,
    aHullPct,
    bHullPct,
    aDamageDealt: game.matchStats.playerDamageDealt || 0,
    aShieldDrained: game.matchStats.playerShieldDamageDealt || 0,
    aOrdnanceCleared: game.matchStats.playerMissilesShotDown || 0,
    aStarvedPct: totalTicks > 0 ? aLowEnergyTicks / totalTicks : 0,
    bStarvedPct: totalTicks > 0 ? bLowEnergyTicks / totalTicks : 0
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
    pd_stern: { weaponId: 'arc_lightning', group: 'auto' }
  };
}

// Compute Bradley-Terry / Elo ratings via iterative Elo updates over match records
function computeEloRatings(ids, matches) {
  const elo = {};
  for (const id of ids) elo[id] = 1500;
  for (let pass = 0; pass < 12; pass++) {
    const K = pass < 6 ? 24 : 10;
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
  a.totalStarved += res.aStarvedPct;
  b.totalStarved += res.bStarvedPct;
  a.totalHullRem += res.aHullPct;
  b.totalHullRem += res.bHullPct;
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

function main() {
  const tStart = Date.now();
  const baseEnv = createHeadlessEnv(1001);
  const HB = baseEnv.HB;

  const smallWeapons = Array.from(HB.Data.getWeaponsForMountSize('small'));
  const smallEnergy = smallWeapons.filter((w) => w.damageType === 'energy').map((w) => w.id);
  const smallHull = smallWeapons.filter((w) => w.damageType !== 'energy').map((w) => w.id);
  const mediumWeapons = Array.from(HB.Data.getWeaponsForMountSize('medium')).map((w) => w.id);

  let seed = 4200;
  let totalMatchesRun = 0;
  const arenas = FAST_MODE ? ['open'] : ['open', 'asteroids'];

  console.log(`Running HULLBREAKER Headless Balance Tournament (${FAST_MODE ? 'FAST' : 'FULL'} mode)...`);

  // -------------------------------------------------------------------------
  // SUITE 1A: TIER 1 SMALL ENERGY WEAPONS (Isolated with controlled Hull partners)
  // -------------------------------------------------------------------------
  const sEnergyTracker = makeTracker(smallEnergy);
  const sEnergyMatches = [];
  const controlHulls = FAST_MODE ? ['ballistic_stream'] : ['ballistic_stream', 'dumbfire_rocket'];
  for (const partner of controlHulls) {
    for (const arena of arenas) {
      for (let i = 0; i < smallEnergy.length; i++) {
        for (let j = i + 1; j < smallEnergy.length; j++) {
          const wA = smallEnergy[i];
          const wB = smallEnergy[j];
          // Side-swap both directions for zero spawn bias
          for (let side = 0; side < 2; side++) {
            const left = side === 0 ? wA : wB;
            const right = side === 0 ? wB : wA;
            const env = createHeadlessEnv(seed++);
            const res = runHeadlessMatch(env, {
              arena,
              maxSeconds: 55,
              teamA: { shipClass: 'fighter_mk1', weapons: [left, partner] },
              teamB: {
                fleet: { fighter_mk1: 1 },
                fighterBuild: { weapons: [right, partner] }
              }
            });
            recordPair(sEnergyTracker, sEnergyMatches, left, right, res);
            totalMatchesRun++;
          }
        }
      }
    }
  }
  const smallEnergySummary = summarizeTracker(sEnergyTracker, sEnergyMatches);
  printRankTable('SUITE 1A: SMALL ENERGY WEAPONS (1v1 Fighter, Controlled Hull Partner)', smallEnergySummary);

  // -------------------------------------------------------------------------
  // SUITE 1B: TIER 1 SMALL KINETIC/EXPLOSIVE WEAPONS (Isolated with controlled Energy partners)
  // -------------------------------------------------------------------------
  const sHullTracker = makeTracker(smallHull);
  const sHullMatches = [];
  const controlEnergies = FAST_MODE ? ['plasma_cannon'] : ['plasma_cannon', 'channeled_laser'];
  for (const partner of controlEnergies) {
    for (const arena of arenas) {
      for (let i = 0; i < smallHull.length; i++) {
        for (let j = i + 1; j < smallHull.length; j++) {
          const wA = smallHull[i];
          const wB = smallHull[j];
          for (let side = 0; side < 2; side++) {
            const left = side === 0 ? wA : wB;
            const right = side === 0 ? wB : wA;
            const env = createHeadlessEnv(seed++);
            const res = runHeadlessMatch(env, {
              arena,
              maxSeconds: 55,
              teamA: { shipClass: 'fighter_mk1', weapons: [partner, left] },
              teamB: {
                fleet: { fighter_mk1: 1 },
                fighterBuild: { weapons: [partner, right] }
              }
            });
            recordPair(sHullTracker, sHullMatches, left, right, res);
            totalMatchesRun++;
          }
        }
      }
    }
  }
  const smallHullSummary = summarizeTracker(sHullTracker, sHullMatches);
  printRankTable('SUITE 1B: SMALL HULL WEAPONS (1v1 Fighter, Controlled Energy Partner)', smallHullSummary);

  // -------------------------------------------------------------------------
  // SUITE 2A: TIER 2 MEDIUM WEAPONS — 1v1 CORVETTE BOW ROUND-ROBIN (All 10 Mediums)
  // -------------------------------------------------------------------------
  const med1v1Tracker = makeTracker(mediumWeapons);
  const med1v1Matches = [];
  const medArenas = ['open'];
  for (const arena of medArenas) {
    for (let i = 0; i < mediumWeapons.length; i++) {
      for (let j = i + 1; j < mediumWeapons.length; j++) {
        const wA = mediumWeapons[i];
        const wB = mediumWeapons[j];
        for (let side = 0; side < 2; side++) {
          const left = side === 0 ? wA : wB;
          const right = side === 0 ? wB : wA;
          const env = createHeadlessEnv(seed++);
          const res = runHeadlessMatch(env, {
            arena,
            maxSeconds: 70,
            teamA: { shipClass: 'corvette_mk1', mountConfigs: makeControlCorvetteMounts(left) },
            teamB: {
              fleet: { corvette_mk1: 1 },
              corvetteBuild: { mountConfigs: makeControlCorvetteMounts(right) }
            }
          });
          recordPair(med1v1Tracker, med1v1Matches, left, right, res);
          totalMatchesRun++;
        }
      }
    }
  }
  const medium1v1Summary = summarizeTracker(med1v1Tracker, med1v1Matches);
  printRankTable('SUITE 2A: MEDIUM WEAPONS — 1v1 CORVETTE ROUND-ROBIN (Twin Bow Mounts)', medium1v1Summary);

  // -------------------------------------------------------------------------
  // SUITE 2B: TIER 2 MEDIUM WEAPONS — 1v3 SQUADRON ANTI-FIGHTER TRIAL
  // -------------------------------------------------------------------------
  const squadTrials = FAST_MODE ? 2 : 4;
  const med1v3Summary = [];
  for (const wId of mediumWeapons) {
    let wins = 0;
    let totalDur = 0;
    let totalHull = 0;
    let totalOrd = 0;
    for (let k = 0; k < squadTrials; k++) {
      const env = createHeadlessEnv(seed++);
      const arena = k % 2 === 0 ? 'open' : 'asteroids';
      const res = runHeadlessMatch(env, {
        arena,
        maxSeconds: 70,
        teamA: { shipClass: 'corvette_mk1', mountConfigs: makeControlCorvetteMounts(wId) },
        teamB: {
          fleet: { fighter_mk1: 3 }
        }
      });
      if (res.winner === 'A') wins++;
      totalDur += res.duration;
      totalHull += res.aHullPct;
      totalOrd += res.aOrdnanceCleared;
      totalMatchesRun++;
    }
    med1v3Summary.push({
      id: wId,
      winPct: Number(((wins / squadTrials) * 100).toFixed(0)),
      avgTTK: Number((totalDur / squadTrials).toFixed(1)),
      avgHullRem: Number(((totalHull / squadTrials) * 100).toFixed(1)),
      avgOrdCleared: Number((totalOrd / squadTrials).toFixed(1))
    });
  }
  med1v3Summary.sort((a, b) => b.winPct - a.winPct || b.avgHullRem - a.avgHullRem);
  console.log('\n=== SUITE 2B: MEDIUM WEAPONS — 1v3 CORVETTE vs 3 FIGHTERS ===');
  console.log(
    ['WEAPON'.padEnd(20), 'WIN%'.padStart(6), 'AVG_HULL%'.padStart(10), 'TTK(s)'.padStart(7), 'ORD_CLR'.padStart(8)].join(' ')
  );
  console.log('-'.repeat(56));
  for (const r of med1v3Summary) {
    console.log(
      [
        r.id.padEnd(20),
        (r.winPct + '%').padStart(6),
        (r.avgHullRem.toFixed(1) + '%').padStart(10),
        r.avgTTK.toFixed(1).padStart(7),
        r.avgOrdCleared.toFixed(1).padStart(8)
      ].join(' ')
    );
  }

  // -------------------------------------------------------------------------
  // SUITE 2C: TIER 2 MEDIUM WEAPONS — 1v1 FRIGATE ROTATING TURRETS TRIAL
  // -------------------------------------------------------------------------
  const frigTrials = FAST_MODE ? 2 : 2;
  const medFrigSummary = [];
  const controlFrigMounts = HB.Data.cloneFrigatePresetMounts('broadside_brawler');
  for (const wId of mediumWeapons) {
    let wins = 0;
    let totalDur = 0;
    let totalHull = 0;
    for (let k = 0; k < frigTrials; k++) {
      const env = createHeadlessEnv(seed++);
      const res = runHeadlessMatch(env, {
        arena: 'open',
        maxSeconds: 85,
        teamA: { shipClass: 'frigate_mk1', mountConfigs: makeControlFrigateMounts(wId) },
        teamB: {
          fleet: { frigate_mk1: 1 },
          frigateBuild: { mountConfigs: controlFrigMounts }
        }
      });
      if (res.winner === 'A') wins++;
      totalDur += res.duration;
      totalHull += res.aHullPct;
      totalMatchesRun++;
    }
    medFrigSummary.push({
      id: wId,
      winPct: Number(((wins / frigTrials) * 100).toFixed(0)),
      avgHullRem: Number(((totalHull / frigTrials) * 100).toFixed(1)),
      avgTTK: Number((totalDur / frigTrials).toFixed(1))
    });
  }
  medFrigSummary.sort((a, b) => b.winPct - a.winPct || b.avgHullRem - a.avgHullRem);
  console.log('\n=== SUITE 2C: MEDIUM WEAPONS — 1v1 FRIGATE (4 Rotating Med Turrets vs Control) ===');
  console.log(['WEAPON'.padEnd(20), 'WIN%'.padStart(6), 'AVG_HULL%'.padStart(10), 'TTK(s)'.padStart(7)].join(' '));
  console.log('-'.repeat(48));
  for (const r of medFrigSummary) {
    console.log(
      [
        r.id.padEnd(20),
        (r.winPct + '%').padStart(6),
        (r.avgHullRem.toFixed(1) + '%').padStart(10),
        r.avgTTK.toFixed(1).padStart(7)
      ].join(' ')
    );
  }

  // -------------------------------------------------------------------------
  // SUITE 3: LAYER 1 SUBSYSTEM PARITY SWEEP (vs Balanced Baseline Fighter)
  // -------------------------------------------------------------------------
  const subOptions = [
    ['reactor', 'high_capacity'],
    ['reactor', 'fast_recharge'],
    ['engine', 'agile'],
    ['engine', 'high_speed'],
    ['shield', 'focused'],
    ['shield', 'wide_arc'],
    ['armor', 'heavy'],
    ['armor', 'light']
  ];
  const subLoadouts = [
    ['plasma_cannon', 'ballistic_stream'],
    ['arc_lightning', 'shrapnel_cone']
  ];
  const subSummary = [];
  for (const [slot, opt] of subOptions) {
    let wins = 0;
    let games = 0;
    let totalHull = 0;
    for (const weapons of subLoadouts) {
      for (let side = 0; side < 2; side++) {
        const subA = { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'standard' };
        subA[slot] = opt;
        const subBase = { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'standard' };
        const env = createHeadlessEnv(seed++);
        const res = runHeadlessMatch(env, {
          arena: 'open',
          maxSeconds: 55,
          teamA: { shipClass: 'fighter_mk1', weapons, subsystems: side === 0 ? subA : subBase },
          teamB: {
            fleet: { fighter_mk1: 1 },
            fighterBuild: { weapons, subsystems: side === 0 ? subBase : subA }
          }
        });
        const modWon = (side === 0 && res.winner === 'A') || (side === 1 && res.winner === 'B');
        const modDraw = res.winner === 'DRAW';
        wins += modWon ? 1 : modDraw ? 0.5 : 0;
        totalHull += side === 0 ? res.aHullPct : res.bHullPct;
        games++;
        totalMatchesRun++;
      }
    }
    subSummary.push({
      id: `${slot}:${opt}`,
      winPct: Number(((wins / games) * 100).toFixed(1)),
      avgHullRem: Number(((totalHull / games) * 100).toFixed(1))
    });
  }
  subSummary.sort((a, b) => b.winPct - a.winPct);
  console.log('\n=== SUITE 3: LAYER 1 SUBSYSTEM PARITY (vs Balanced Mirror Fighter) ===');
  console.log(['SUBSYSTEM'.padEnd(24), 'WIN%'.padStart(6), 'AVG_HULL%'.padStart(10)].join(' '));
  console.log('-'.repeat(44));
  for (const r of subSummary) {
    console.log([r.id.padEnd(24), (r.winPct.toFixed(1) + '%').padStart(6), (r.avgHullRem.toFixed(1) + '%').padStart(10)].join(' '));
  }

  const elapsedSec = ((Date.now() - tStart) / 1000).toFixed(1);
  console.log(`\nCompleted ${totalMatchesRun} headless matches in ${elapsedSec}s.`);

  const report = {
    generatedAt: new Date().toISOString(),
    totalMatchesRun,
    elapsedSec: Number(elapsedSec),
    smallEnergySummary,
    smallHullSummary,
    medium1v1Summary,
    med1v3Summary,
    medFrigSummary,
    subSummary
  };
  const outPath = path.join(__dirname, 'baseline_report.json');
  fs.writeFileSync(outPath, JSON.stringify(report, null, 2));
  console.log(`Saved full report JSON to ${outPath}`);
}

if (require.main === module) {
  main();
}
