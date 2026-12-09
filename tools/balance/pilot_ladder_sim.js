#!/usr/bin/env node
'use strict';

/**
 * BITTER ORBIT — Headless 10-Level Fighter Pilot Skill Ladder Simulator & Verifier
 *
 * Uses the EXACT production physics, weapon, FighterAI, and NeuralPilot code
 * (loaded from index.html script order) to:
 *   1. Benchmark all 10 Fighter pilot skill levels (Lv 1..10) in a side-swapped
 *      round-robin tournament across multiple real Fighter loadouts.
 *   2. Compute Win Rate %, Elo rating, and adjacent-tier win rates (Lv K vs Lv K-1).
 *   3. Verify tier randomizer ranges: Rookie (1–3), Veteran (4–7), Ace (8–10).
 *   4. Verify Goal 1 (10–15s head-on max-thrust lead-up distance) and
 *      Goal 2 (Allied ESCORT vs ATTACK fleet order behavior).
 *
 * Usage:
 *   node tools/balance/pilot_ladder_sim.js [--duels 4]
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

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
    closest: () => null,
    getContext: () => makeMockCtx(),
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 800 }),
    focus: () => {},
    setAttribute: () => {}
  };
}

function createFastEnv() {
  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const scriptFiles = [...indexHtml.matchAll(/<script src="([^"]+)"><\/script>/g)]
    .map((m) => m[1].split('?')[0])
    .filter((f) => f !== 'js/main.js');

  let currentRng = mulberry32(42);
  const seededMath = Object.create(Math);
  seededMath.random = () => currentRng();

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

  for (const rel of scriptFiles) {
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), ctx, { filename: rel });
  }
  const HB = ctx.Hullbreaker;
  const game = new HB.Game(ctx.document.getElementById('game-canvas'));
  game.hud.update = () => {};
  game.hud.setScreenState = () => {};
  game.audio._canPlay = () => false;

  return {
    HB,
    game,
    reseed(seed) {
      currentRng = mulberry32(seed);
    }
  };
}

function runFighterDuel(env, seed, lvlA, lvlB, loadout) {
  const { HB, game } = env;
  env.reseed(seed);

  game.gameMode = 'skirmish';
  game.arenaMode = 'open';
  game.playerShipClass = 'fighter_mk1';
  game.allyFleet = { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 0 };
  game.enemyFleet = { fighter_mk1: 1, corvette_mk1: 0, frigate_mk1: 0 };
  game.selectedPrimary = loadout[0];
  game.selectedSecondary = loadout[1];
  game.selectedSubsystems = { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'standard' };
  const origRes = game._resolveEnemyFighterBuild;
  game._resolveEnemyFighterBuild = () => ({
    weapons: loadout.slice(),
    subsystems: { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'standard' }
  });

  game.startNewMatch();
  game._resolveEnemyFighterBuild = origRes;

  const p = game.world.player;
  const e = game.world.ships.find((s) => s.team === 'enemy');
  // Place ships at 900m combat engagement distance (skipping 12s straight-line lead-up)
  p.body.x = -450;
  p.body.y = 0;
  p.body.vx = 0;
  p.body.vy = 0;
  p.body.angle = 0;
  e.body.x = 450;
  e.body.y = 0;
  e.body.vx = 0;
  e.body.vy = 0;
  e.body.angle = Math.PI;

  const diffA = HB.getFighterPilotProfile(lvlA).id;
  const diffB = HB.getFighterPilotProfile(lvlB).id;
  game._applyPlayerInputs = () => {};
  const aiA = HB.createShipAI(p, { difficulty: diffA, skillLevel: lvlA, role: 'skirmish', useNeural: diffA === 'ace' });
  const aiB = HB.createShipAI(e, { difficulty: diffB, skillLevel: lvlB, role: 'skirmish', useNeural: diffB === 'ace' });
  game.world.ais = [aiA, aiB];

  const dt = 1 / 60;
  const maxTicks = 60 * 48;
  let ticks = 0;
  for (let t = 0; t < maxTicks; t++) {
    if (game.state !== 'PLAYING') break;
    game._fixedUpdate(dt);
    ticks++;
  }

  let winner = 'DRAW';
  if (p.alive && !e.alive) winner = 'A';
  else if (e.alive && !p.alive) winner = 'B';
  else {
    const aPct = p.hull / p.maxHull;
    const bPct = e.hull / e.maxHull;
    if (aPct > bPct + 0.03) winner = 'A';
    else if (bPct > aPct + 0.03) winner = 'B';
  }
  return { winner, duration: ticks * dt };
}

function verifyLeadUpDistances(env) {
  const { game } = env;
  console.log('\n=== GOAL 1 VERIFICATION: HEAD-ON MAX-THRUST LEAD-UP DISTANCE ===');
  const classes = [
    ['fighter_mk1', 'Fighter vs Fighter'],
    ['corvette_mk1', 'Corvette vs Corvette'],
    ['frigate_mk1', 'Frigate vs Frigate']
  ];
  for (const [cls, label] of classes) {
    env.reseed(777);
    game.gameMode = 'skirmish';
    game.arenaMode = 'open';
    game.playerShipClass = cls;
    game.allyFleet = { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 0 };
    game.enemyFleet = { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 0, [cls]: 1 };
    game.startNewMatch();

    const p = game.world.player;
    const e = game.world.ships.find((s) => s.team === 'enemy');
    const startDist = Math.hypot(e.body.x - p.body.x, e.body.y - p.body.y);
    // Simulate both ships max-thrusting straight at each other (no boost) until 650m weapon range
    game._applyPlayerInputs = () => {
      p.controls.thrust = 1.0;
      p.controls.turn = 0;
      p.controls.boost = false;
      p.controls.firePrimary = false;
      p.controls.fireSecondary = false;
    };
    // Override enemy AI to thrust straight at player (no boost) to measure pure max-thrust closing time
    game.world.ais = [
      {
        ship: e,
        update() {
          e.controls.thrust = 1.0;
          e.controls.turn = 0;
          e.controls.boost = false;
          e.controls.firePrimary = false;
          e.controls.fireSecondary = false;
        }
      }
    ];
    let t = 0;
    const dt = 1 / 60;
    while (t < 30) {
      game._fixedUpdate(dt);
      t += dt;
      const d = Math.hypot(e.body.x - p.body.x, e.body.y - p.body.y);
      if (d <= 650) break;
    }
    const ok = t >= 10.0 && t <= 15.0;
    console.log(
      `  ${label.padEnd(22)} | Start Sep: ${Math.round(startDist).toString().padStart(5)}m | Time to 650m (max thrust): ${t.toFixed(2)}s | ${ok ? 'PASS (10-15s)' : 'OUT OF RANGE'}`
    );
  }
}

function verifyEscortVsAttack(env) {
  const { game } = env;
  console.log('\n=== GOAL 2 VERIFICATION: ALLIED ESCORT vs ATTACK MODES ===');

  for (const mode of ['escort', 'attack']) {
    env.reseed(909);
    game.gameMode = 'skirmish';
    game.arenaMode = 'open';
    game.playerShipClass = 'fighter_mk1';
    game.allyFleet = { fighter_mk1: 2, corvette_mk1: 0, frigate_mk1: 0 };
    game.enemyFleet = { fighter_mk1: 2, corvette_mk1: 0, frigate_mk1: 0 };
    game.startNewMatch();
    game.setFleetOrder(mode);

    const p = game.world.player;
    const allies = game.world.ships.filter((s) => s.team === 'player' && !s.isPlayer);
    // Player cruises gently forward at half throttle for 6 seconds while enemies are still thousands of meters away
    game._applyPlayerInputs = () => {
      p.controls.thrust = 0.5;
      p.controls.turn = 0;
      p.controls.boost = false;
      p.controls.firePrimary = false;
      p.controls.fireSecondary = false;
    };

    let maxDistFromPlayer = 0;
    let avgDistFromPlayer = 0;
    const samples = 60 * 6;
    for (let i = 0; i < samples; i++) {
      game._fixedUpdate(1 / 60);
      let dSum = 0;
      for (const a of allies) {
        const d = Math.hypot(a.body.x - p.body.x, a.body.y - p.body.y);
        if (d > maxDistFromPlayer) maxDistFromPlayer = d;
        dSum += d;
      }
      avgDistFromPlayer += dSum / allies.length;
    }
    avgDistFromPlayer /= samples;
    const finalDist =
      allies.reduce((acc, a) => acc + Math.hypot(a.body.x - p.body.x, a.body.y - p.body.y), 0) /
      allies.length;
    const allyStates = game.world.ais
      .filter((ai) => allies.includes(ai.ship))
      .map((ai) => ai.state)
      .join(', ');
    console.log(
      `  Mode=${mode.toUpperCase().padEnd(6)} | Avg Dist to Player: ${Math.round(avgDistFromPlayer).toString().padStart(4)}m | Final Dist (6s): ${Math.round(finalDist).toString().padStart(4)}m | States: [${allyStates}]`
    );
  }

  // Active defense check: place an enemy Fighter at 500m attacking player while allies are in ESCORT
  env.reseed(915);
  game.gameMode = 'skirmish';
  game.arenaMode = 'open';
  game.playerShipClass = 'fighter_mk1';
  game.allyFleet = { fighter_mk1: 2, corvette_mk1: 0, frigate_mk1: 0 };
  game.enemyFleet = { fighter_mk1: 1, corvette_mk1: 0, frigate_mk1: 0 };
  game.startNewMatch();
  game.world.launchGraceTimer = 0;
  game.setFleetOrder('escort');
  const p = game.world.player;
  const e = game.world.ships.find((s) => s.team === 'enemy');
  const allies = game.world.ships.filter((s) => s.team === 'player' && !s.isPlayer);
  e.body.x = p.body.x + 520;
  e.body.y = p.body.y;
  e.body.angle = Math.PI;
  const startEnemyHull = e.hull;
  game._applyPlayerInputs = () => {
    p.controls.thrust = 0;
    p.controls.turn = 0;
    p.controls.boost = false;
    p.controls.firePrimary = false;
    p.controls.fireSecondary = false;
  };
  let sawDefend = false;
  for (let i = 0; i < 60 * 5; i++) {
    if (game.state !== 'PLAYING') break;
    game._fixedUpdate(1 / 60);
    for (const ai of game.world.ais) {
      if (allies.includes(ai.ship) && (ai.state === 'DEFEND' || ai.state === 'INTERCEPT')) {
        sawDefend = true;
      }
    }
  }
  const dmgDealt = Math.round(startEnemyHull - (e.alive ? e.hull : 0));
  console.log(
    `  ESCORT Active Defense Test | Enemy at 520m | Entered DEFEND/INTERCEPT: ${sawDefend ? 'YES' : 'NO'} | Damage Dealt by Escorts (5s): ${dmgDealt} HP | ${sawDefend && dmgDealt > 0 ? 'PASS' : 'CHECK'}`
  );
}

function verifyTierRandomizer(env) {
  const { HB } = env;
  console.log('\n=== GOAL 3A VERIFICATION: TIER RANDOM LEVEL ROLLER (3,000 rolls/tier) ===');
  env.reseed(2026);
  const dummyFighter = new HB.Ship(HB.Data.SHIPS.fighter_mk1, { x: 0, y: 0, team: 'enemy' });
  for (const [tier, expected] of [
    ['rookie', [1, 3]],
    ['veteran', [4, 7]],
    ['ace', [8, 10]]
  ]) {
    const counts = {};
    let outOfBounds = 0;
    for (let i = 0; i < 3000; i++) {
      const ai = HB.createShipAI(dummyFighter, { difficulty: tier, role: 'skirmish' });
      const lv = ai.skillLevel;
      counts[lv] = (counts[lv] || 0) + 1;
      if (lv < expected[0] || lv > expected[1]) outOfBounds++;
    }
    const distStr = Object.keys(counts)
      .sort((a, b) => Number(a) - Number(b))
      .map((k) => `Lv${k}:${counts[k]}`)
      .join(' ');
    console.log(
      `  ${tier.toUpperCase().padEnd(8)} (expect ${expected[0]}-${expected[1]}) | ${distStr} | ${outOfBounds === 0 ? 'PASS' : `FAIL (${outOfBounds} OOB)`}`
    );
  }
}

function main() {
  const duelsArgIdx = process.argv.indexOf('--duels');
  const duelsPerLoadoutSide = duelsArgIdx >= 0 ? Math.max(1, parseInt(process.argv[duelsArgIdx + 1], 10) || 2) : 2;

  const env = createFastEnv();
  verifyLeadUpDistances(env);
  verifyEscortVsAttack(env);
  verifyTierRandomizer(env);

  console.log('\n=== GOAL 3B: 10-LEVEL FIGHTER PILOT LADDER ROUND-ROBIN TOURNAMENT ===');
  const loadouts = [
    ['plasma_cannon', 'dumbfire_rocket'],
    ['ballistic_stream', 'swarm_missile'],
    ['plasma_cannon', 'energy_orb'],
    ['ballistic_stream', 'dumbfire_rocket']
  ];

  const stats = {};
  const pairWins = {};
  for (let lv = 1; lv <= 10; lv++) {
    stats[lv] = { wins: 0, losses: 0, draws: 0, games: 0, elo: 1200 };
    pairWins[lv] = {};
  }
  const matchLog = [];
  let seed = 50001;

  for (let a = 1; a <= 10; a++) {
    for (let b = a + 1; b <= 10; b++) {
      let aW = 0;
      let bW = 0;
      let dW = 0;
      for (const lo of loadouts) {
        for (let rep = 0; rep < duelsPerLoadoutSide; rep++) {
          // Symmetric side-swap
          const r1 = runFighterDuel(env, seed++, a, b, lo);
          if (r1.winner === 'A') { aW++; stats[a].wins++; stats[b].losses++; matchLog.push([a, b, 1]); }
          else if (r1.winner === 'B') { bW++; stats[b].wins++; stats[a].losses++; matchLog.push([a, b, 0]); }
          else { dW++; stats[a].draws++; stats[b].draws++; matchLog.push([a, b, 0.5]); }
          stats[a].games++; stats[b].games++;

          const r2 = runFighterDuel(env, seed++, b, a, lo);
          if (r2.winner === 'A') { bW++; stats[b].wins++; stats[a].losses++; matchLog.push([b, a, 1]); }
          else if (r2.winner === 'B') { aW++; stats[a].wins++; stats[b].losses++; matchLog.push([b, a, 0]); }
          else { dW++; stats[a].draws++; stats[b].draws++; matchLog.push([b, a, 0.5]); }
          stats[a].games++; stats[b].games++;
        }
      }
      pairWins[a][b] = { w: aW, l: bW, d: dW };
      pairWins[b][a] = { w: bW, l: aW, d: dW };
    }
  }

  // Iterative Elo convergence
  for (let iter = 0; iter < 40; iter++) {
    for (const [p1, p2, score1] of matchLog) {
      const e1 = 1 / (1 + Math.pow(10, (stats[p2].elo - stats[p1].elo) / 400));
      const k = 16 / (1 + iter * 0.15);
      stats[p1].elo += k * (score1 - e1);
      stats[p2].elo += k * ((1 - score1) - (1 - e1));
    }
  }

  console.log(
    ['LV', 'TIER'.padEnd(8), 'WIN%'.padStart(7), 'W-L-D'.padStart(12), 'ELO'.padStart(6), 'VS_PREV_LV'.padStart(12)].join(' | ')
  );
  console.log('-'.repeat(68));

  let monotonicElo = true;
  let monotonicWin = true;
  let prevElo = -Infinity;
  let prevWin = -Infinity;

  for (let lv = 1; lv <= 10; lv++) {
    const st = stats[lv];
    const winPct = ((st.wins + 0.5 * st.draws) / Math.max(1, st.games)) * 100;
    const tier = lv <= 3 ? 'ROOKIE' : lv <= 7 ? 'VETERAN' : 'ACE';
    let vsPrev = '—';
    if (lv > 1) {
      const pw = pairWins[lv][lv - 1];
      const tot = pw.w + pw.l + pw.d;
      vsPrev = `${Math.round(((pw.w + 0.5 * pw.d) / Math.max(1, tot)) * 100)}% (${pw.w}-${pw.l})`;
    }
    if (st.elo <= prevElo) monotonicElo = false;
    if (winPct <= prevWin) monotonicWin = false;
    prevElo = st.elo;
    prevWin = winPct;

    console.log(
      [
        `L${lv}`.padStart(2),
        tier.padEnd(8),
        `${winPct.toFixed(1)}%`.padStart(7),
        `${st.wins}-${st.losses}-${st.draws}`.padStart(12),
        Math.round(st.elo).toString().padStart(6),
        vsPrev.padStart(12)
      ].join(' | ')
    );
  }
  console.log('-'.repeat(68));
  console.log(`Total Duels Simulated: ${matchLog.length}`);
  console.log(`Strictly Monotonic Win%: ${monotonicWin ? 'PASS' : 'NEEDS TUNING'} | Strictly Monotonic Elo: ${monotonicElo ? 'PASS' : 'NEEDS TUNING'}`);
}

main();
