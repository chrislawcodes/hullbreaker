#!/usr/bin/env node
'use strict';

/**
 * HULLBREAKER — Layer 3 Evolutionary Neural Pilot Trainer & Bot-Bias Eliminator
 *
 * Evolves compact, zero-dependency MLP pilots (18 -> 16 -> 7, ~415 floats) directly
 * inside the real 60Hz production HULLBREAKER simulation to:
 *   1. Separate true weapon weakness from heuristic FighterAI blind spots
 *      (testing channeled_laser, drift_mine, siphon_tether, and control benchmark).
 *   2. Capture Gen-0 (Rookie), Mid-Gen (Veteran), and Final (Ace) policy snapshots
 *      that can be embedded directly as AI difficulty tiers in the browser game!
 *
 * Optimization: reuses a single compiled VM context per trainer (re-seeding Math.random
 * cleanly per match), running 1,500+ real 60Hz matches in ~20-40 seconds!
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
      toggle: () => {},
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

// Fast reusable VM engine (compile once, re-seed PRNG per match!)
function createReusableEngine() {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const scriptFiles = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)]
    .map((m) => m[1])
    .filter((f) => f !== 'js/main.js');

  let activeRng = mulberry32(1);
  const seededMath = Object.create(Math);
  seededMath.random = () => activeRng();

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
    reseed(s) {
      activeRng = mulberry32(s);
    }
  };
}

// ---------------------------------------------------------------------------
// Compact Neural Pilot Policy: 18 inputs -> 16 hidden (tanh) -> 7 outputs
// Total parameters: 18*16 + 16 + 16*7 + 7 = 423 floats (~1.7 KB!)
// ---------------------------------------------------------------------------
const N_IN = 18;
const N_HID = 16;
const N_OUT = 7;
const GENOME_LEN = N_IN * N_HID + N_HID + N_HID * N_OUT + N_OUT;

function createRandomGenome(rng, scale = 0.55) {
  const g = new Float32Array(GENOME_LEN);
  for (let i = 0; i < GENOME_LEN; i++) {
    // Approx normal via sum of 3 uniforms
    const n = (rng() + rng() + rng() - 1.5) * 1.15;
    g[i] = n * scale;
  }
  return g;
}

function mutateGenome(parent, rng, sigma, mutRate = 0.35) {
  const child = new Float32Array(parent.length);
  for (let i = 0; i < parent.length; i++) {
    let v = parent[i];
    if (rng() < mutRate) {
      const n = (rng() + rng() + rng() - 1.5) * 1.15;
      v += n * sigma;
      if (v > 4.5) v = 4.5;
      else if (v < -4.5) v = -4.5;
    }
    child[i] = v;
  }
  return child;
}

function crossoverGenome(a, b, rng) {
  const child = new Float32Array(a.length);
  for (let i = 0; i < a.length; i++) {
    child[i] = rng() < 0.5 ? a[i] : b[i];
  }
  return child;
}

class NeuralPilotController {
  constructor(ship, genome, HB) {
    this.ship = ship;
    this.genome = genome;
    this.HB = HB;
    this.inputs = new Float32Array(N_IN);
    this.hidden = new Float32Array(N_HID);
    this.outputs = new Float32Array(N_OUT);
    this.state = 'NEURAL_ACE';
  }

  _evalNet() {
    const w = this.genome;
    const x = this.inputs;
    const h = this.hidden;
    const y = this.outputs;
    let off = 0;

    for (let j = 0; j < N_HID; j++) {
      let sum = w[N_IN * N_HID + j];
      for (let i = 0; i < N_IN; i++) {
        sum += x[i] * w[off + i];
      }
      off += N_IN;
      h[j] = Math.tanh(sum);
    }

    let outWOff = N_IN * N_HID + N_HID;
    const outBOff = outWOff + N_HID * N_OUT;
    for (let k = 0; k < N_OUT; k++) {
      let sum = w[outBOff + k];
      for (let j = 0; j < N_HID; j++) {
        sum += h[j] * w[outWOff + j];
      }
      outWOff += N_HID;
      y[k] = Math.tanh(sum);
    }
  }

  update(dt, ships, projectiles, asteroids) {
    const s = this.ship;
    if (!s || !s.alive) return;

    // Pick nearest living enemy
    let target = null;
    let bestD = Infinity;
    for (let i = 0; i < ships.length; i++) {
      const cand = ships[i];
      if (!cand.alive || cand.team === s.team) continue;
      const d = Math.hypot(cand.body.x - s.body.x, cand.body.y - s.body.y);
      if (d < bestD) {
        bestD = d;
        target = cand;
      }
    }
    if (!target) {
      s.controls.thrust = 0;
      s.controls.turn = 0;
      s.controls.boost = false;
      s.controls.firePrimary = false;
      s.controls.fireSecondary = false;
      return;
    }

    const dx = target.body.x - s.body.x;
    const dy = target.body.y - s.body.y;
    const dist = Math.max(1, bestD);
    const angleToTarget = Math.atan2(dy, dx);
    const relBearing = this.HB.Math.angleDelta(s.body.angle, angleToTarget);

    const enemyToMe = Math.atan2(-dy, -dx);
    const enemyFacingRel = this.HB.Math.angleDelta(target.body.angle, enemyToMe);

    // Local velocity & relative motion
    const cosA = Math.cos(-s.body.angle);
    const sinA = Math.sin(-s.body.angle);
    const myLocalVx = s.body.vx * cosA - s.body.vy * sinA;
    const myLocalVy = s.body.vx * sinA + s.body.vy * cosA;

    const rvx = target.body.vx - s.body.vx;
    const rvy = target.body.vy - s.body.vy;
    const ux = dx / dist;
    const uy = dy / dist;
    const closingSpeed = -(rvx * ux + rvy * uy); // positive when approaching
    const lateralSpeed = -rvx * uy + rvy * ux;

    // Incoming hostile projectile threat detection
    let threat = 0;
    for (let i = 0; i < projectiles.length; i++) {
      const p = projectiles[i];
      if (!p.alive || p.team === s.team) continue;
      const pdx = s.body.x - p.x;
      const pdy = s.body.y - p.y;
      const pd = Math.hypot(pdx, pdy);
      if (pd < 360) {
        const dot = (p.vx * pdx + p.vy * pdy) / (Math.max(1, Math.hypot(p.vx, p.vy)) * Math.max(1, pd));
        if (dot > 0.72) {
          threat = Math.max(threat, 1 - pd / 360);
        }
      }
    }

    // Slot cooldown readiness
    let priReady = 0;
    let secReady = 0;
    for (let i = 0; i < s.weapons.length; i++) {
      const sl = s.weapons[i];
      const ready = sl.cooldownTimer <= 0.05 ? 1 : -1;
      if (sl.controlGroup === 'primary') priReady = Math.max(priReady, ready);
      if (sl.controlGroup === 'secondary') secReady = Math.max(secReady, ready);
    }

    // Fill 18 normalized ego-centric inputs
    const x = this.inputs;
    x[0] = Math.min(1.5, dist / 900);
    x[1] = Math.sin(relBearing);
    x[2] = Math.cos(relBearing);
    x[3] = Math.sin(enemyFacingRel);
    x[4] = Math.cos(enemyFacingRel);
    x[5] = Math.max(-1.5, Math.min(1.5, myLocalVx / 350));
    x[6] = Math.max(-1.5, Math.min(1.5, myLocalVy / 350));
    x[7] = Math.max(-1.5, Math.min(1.5, closingSpeed / 350));
    x[8] = Math.max(-1.5, Math.min(1.5, lateralSpeed / 350));
    x[9] = (s.energy / Math.max(1, s.maxEnergy)) * 2 - 1;
    x[10] = (target.energy / Math.max(1, target.maxEnergy)) * 2 - 1;
    x[11] = (s.hull / Math.max(1, s.maxHull)) * 2 - 1;
    x[12] = (target.hull / Math.max(1, target.maxHull)) * 2 - 1;
    x[13] = target.shieldActive ? 1 : -1;
    x[14] = s.shieldActive ? 1 : -1;
    x[15] = threat * 2 - 1;
    x[16] = priReady;
    x[17] = secReady;

    this._evalNet();
    const y = this.outputs;

    // Decode outputs into real ship controls
    const thrustRaw = y[0];
    s.controls.thrust = thrustRaw > 0.15 ? 1 : thrustRaw < -0.35 ? -1 : 0;
    s.controls.turn = y[1];
    s.controls.boost = y[2] > 0.42 && s.controls.thrust > 0;

    // Hysteresis on shield toggle to prevent 60Hz flickering
    if (y[3] > 0.18) {
      s.controls.shield = true;
    } else if (y[3] < -0.18) {
      s.controls.shield = false;
    }

    s.controls.firePrimary = y[4] > 0.05;
    s.controls.fireSecondary = y[5] > 0.05;

    // Turret cursor lead-aiming for Corvettes/Frigates
    const leadT = Math.max(0, Math.min(1.2, (dist / 580) * (0.5 + 0.5 * y[6])));
    s.controls.aimWorldX = target.body.x + target.body.vx * leadT;
    s.controls.aimWorldY = target.body.y + target.body.vy * leadT;
  }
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

function evalGenomeMatch(engine, genome, scenario, oppIndex, seed) {
  const { HB, game } = engine;
  engine.reseed(seed);

  const opp = scenario.opponents[oppIndex % scenario.opponents.length];
  const dt = 1 / 60;
  const maxTicks = Math.round((scenario.maxSeconds || 45) / dt);

  game.gameMode = 'skirmish';
  game.arenaMode = 'open';
  game.playerShipClass = scenario.shipClass;
  game.allyFleet = { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 0 };
  game.enemyFleet = { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 0 };
  game.enemyFleet[scenario.shipClass] = 1;

  if (scenario.shipClass === 'fighter_mk1') {
    game.selectedPrimary = scenario.weapons[0];
    game.selectedSecondary = scenario.weapons[1];
  } else if (scenario.shipClass === 'corvette_mk1') {
    game.corvetteMounts = makeControlCorvetteMounts(scenario.mediumWeapon);
  }
  game.selectedSubsystems = { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'standard' };

  const origF = game._resolveEnemyFighterBuild.bind(game);
  const origC = game._resolveEnemyCorvetteBuild.bind(game);

  if (scenario.shipClass === 'fighter_mk1') {
    game._resolveEnemyFighterBuild = () => ({
      weapons: opp.weapons.slice(),
      subsystems: { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'standard' }
    });
  } else if (scenario.shipClass === 'corvette_mk1') {
    game._resolveEnemyCorvetteBuild = () => ({
      mountConfigs: makeControlCorvetteMounts(opp.mediumWeapon),
      subsystems: { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'standard' }
    });
  }

  game.startNewMatch();
  game._resolveEnemyFighterBuild = origF;
  game._resolveEnemyCorvetteBuild = origC;

  // Replace player input with either NeuralPilot (if genome given) or production FighterAI (baseline)
  game._applyPlayerInputs = () => {};
  const playerShip = game.world.player;
  const enemyShip = game.world.ships.find((s) => s.team === 'enemy');

  if (genome) {
    game.world.ais.unshift(new NeuralPilotController(playerShip, genome, HB));
  } else {
    game.world.ais.unshift(new HB.FighterAI(playerShip));
  }

  let ticks = 0;
  let shieldDownTicks = 0;
  let totalDist = 0;

  for (let t = 0; t < maxTicks; t++) {
    if (game.state !== 'PLAYING') break;
    game._fixedUpdate(dt);
    ticks++;
    if (!playerShip.shieldActive) shieldDownTicks++;
    if (playerShip.alive && enemyShip.alive) {
      totalDist += Math.hypot(enemyShip.body.x - playerShip.body.x, enemyShip.body.y - playerShip.body.y);
    }
  }

  const myHullPct = playerShip.alive ? playerShip.hull / playerShip.maxHull : 0;
  const enemyHullPct = enemyShip.alive ? enemyShip.hull / enemyShip.maxHull : 0;
  const enemyDmgPct = 1 - enemyHullPct;
  const won = !enemyShip.alive && playerShip.alive;
  const lost = !playerShip.alive && enemyShip.alive;
  const duration = ticks * dt;
  const shieldDrained = game.matchStats.playerShieldDamageDealt || 0;

  // Smooth shaping fitness: rewards kills, fast wins, hull preserved, damage & shield drain!
  let fitness =
    (won ? 120 : lost ? -40 : 0) +
    enemyDmgPct * 75 +
    myHullPct * 40 +
    Math.min(30, shieldDrained * 0.08) -
    (won ? duration * 0.45 : 0);

  return {
    fitness,
    won,
    lost,
    draw: !won && !lost,
    duration,
    myHullPct,
    enemyDmgPct,
    shieldDrained,
    avgRange: ticks > 0 ? totalDist / ticks : 0,
    shieldUpPct: ticks > 0 ? 1 - shieldDownTicks / ticks : 0
  };
}

function evaluatePilot(engine, genome, scenario, seeds) {
  let sumFit = 0;
  let wins = 0;
  let losses = 0;
  let draws = 0;
  let sumDur = 0;
  let sumEnemyDmg = 0;
  let sumMyHull = 0;
  let sumRange = 0;
  let sumShieldUp = 0;

  for (let i = 0; i < seeds.length; i++) {
    const r = evalGenomeMatch(engine, genome, scenario, i, seeds[i]);
    sumFit += r.fitness;
    if (r.won) wins++;
    else if (r.lost) losses++;
    else draws++;
    sumDur += r.duration;
    sumEnemyDmg += r.enemyDmgPct;
    sumMyHull += r.myHullPct;
    sumRange += r.avgRange;
    sumShieldUp += r.shieldUpPct;
  }
  const n = seeds.length;
  return {
    fitness: sumFit / n,
    winPct: Number((((wins + 0.5 * draws) / n) * 100).toFixed(1)),
    record: `${wins}-${losses}-${draws}`,
    avgTTK: Number((sumDur / n).toFixed(1)),
    avgEnemyDmgPct: Number(((sumEnemyDmg / n) * 100).toFixed(1)),
    avgMyHullPct: Number(((sumMyHull / n) * 100).toFixed(1)),
    avgRange: Math.round(sumRange / n),
    shieldUpPct: Number(((sumShieldUp / n) * 100).toFixed(0))
  };
}

function evolveScenario(engine, scenario) {
  const evoRng = mulberry32(scenario.evoSeed);
  const POP = 20;
  const ELITES = 4;
  const GENS = 22;
  const EVAL_SEEDS = [101, 202, 303, 404];
  const TEST_SEEDS = [901, 902, 903, 904, 905, 906, 907, 908];

  // 1. Measure baseline built-in heuristic FighterAI on held-out TEST_SEEDS
  const baseline = evaluatePilot(engine, null, scenario, TEST_SEEDS);

  // 2. Initialize population
  let pop = [];
  for (let i = 0; i < POP; i++) {
    pop.push({ genome: createRandomGenome(evoRng, 0.6), fit: -999 });
  }

  let rookieSnap = null;
  let veteranSnap = null;

  for (let gen = 0; gen < GENS; gen++) {
    // Rotate 2 seeds per gen to prevent overfitting while keeping pressure crisp
    const genSeeds = [
      EVAL_SEEDS[0] + gen * 7,
      EVAL_SEEDS[1] + gen * 7,
      EVAL_SEEDS[2] + gen * 7,
      EVAL_SEEDS[3] + gen * 7
    ];
    for (let i = 0; i < pop.length; i++) {
      const m = evaluatePilot(engine, pop[i].genome, scenario, genSeeds);
      pop[i].fit = m.fitness;
      pop[i].winPct = m.winPct;
    }
    pop.sort((a, b) => b.fit - a.fit);

    if (gen === 1) rookieSnap = new Float32Array(pop[0].genome);
    if (gen === Math.floor(GENS / 2)) veteranSnap = new Float32Array(pop[0].genome);

    // Elitist reproduction with decaying mutation sigma
    const sigma = 0.42 * (1 - gen / (GENS + 4)) + 0.08;
    const nextPop = [];
    for (let e = 0; e < ELITES; e++) {
      nextPop.push({ genome: new Float32Array(pop[e].genome), fit: -999 });
    }
    while (nextPop.length < POP) {
      const pA = pop[Math.floor(evoRng() * ELITES)].genome;
      const pB = pop[Math.floor(evoRng() * ELITES)].genome;
      const base = evoRng() < 0.35 ? crossoverGenome(pA, pB, evoRng) : pA;
      nextPop.push({ genome: mutateGenome(base, evoRng, sigma, 0.32), fit: -999 });
    }
    pop = nextPop;
  }

  // Final evaluation of best Ace genome on held-out TEST_SEEDS!
  const bestGenome = pop[0].genome;
  const rookieStats = evaluatePilot(engine, rookieSnap, scenario, TEST_SEEDS);
  const veteranStats = evaluatePilot(engine, veteranSnap, scenario, TEST_SEEDS);
  const aceStats = evaluatePilot(engine, bestGenome, scenario, TEST_SEEDS);

  return {
    id: scenario.id,
    label: scenario.label,
    baseline,
    rookie: rookieStats,
    veteran: veteranStats,
    ace: aceStats,
    snapshots: {
      rookie: Array.from(rookieSnap, (v) => Number(v.toFixed(3))),
      veteran: Array.from(veteranSnap, (v) => Number(v.toFixed(3))),
      ace: Array.from(bestGenome, (v) => Number(v.toFixed(3)))
    }
  };
}

function main() {
  const t0 = Date.now();
  const engine = createReusableEngine();

  const scenarios = [
    {
      id: 'control_plasma_autocannon',
      label: 'Fighter Control (Plasma + Autocannon)',
      shipClass: 'fighter_mk1',
      weapons: ['plasma_cannon', 'ballistic_stream'],
      maxSeconds: 45,
      evoSeed: 1111,
      opponents: [
        { weapons: ['plasma_cannon', 'ballistic_stream'] },
        { weapons: ['arc_lightning', 'dumbfire_rocket'] }
      ]
    },
    {
      id: 'suspect_channeled_laser',
      label: 'Bot-Bias Test: Channeled Laser (+ Autocannon)',
      shipClass: 'fighter_mk1',
      weapons: ['channeled_laser', 'ballistic_stream'],
      maxSeconds: 45,
      evoSeed: 2222,
      opponents: [
        { weapons: ['plasma_cannon', 'ballistic_stream'] },
        { weapons: ['arc_lightning', 'ballistic_stream'] }
      ]
    },
    {
      id: 'suspect_drift_mine',
      label: 'Bot-Bias Test: Drift Mines (+ Plasma)',
      shipClass: 'fighter_mk1',
      weapons: ['plasma_cannon', 'drift_mine'],
      maxSeconds: 45,
      evoSeed: 3333,
      opponents: [
        { weapons: ['plasma_cannon', 'dumbfire_rocket'] },
        { weapons: ['plasma_cannon', 'shrapnel_cone'] }
      ]
    },
    {
      id: 'suspect_siphon_tether',
      label: 'Bot-Bias Test: Corvette Siphon Tether (vs Flak & Vortex)',
      shipClass: 'corvette_mk1',
      mediumWeapon: 'siphon_tether',
      maxSeconds: 55,
      evoSeed: 4444,
      opponents: [
        { mediumWeapon: 'flak_cannon' },
        { mediumWeapon: 'gravity_vortex' }
      ]
    }
  ];

  console.log('=== HULLBREAKER LAYER 3: EVOLUTIONARY NEURAL PILOT TRAINING ===');
  console.log(`Policy: ${N_IN} -> ${N_HID} -> ${N_OUT} (${GENOME_LEN} floats) · 20 pop × 22 gens per weapon\n`);

  const results = [];
  for (const sc of scenarios) {
    const sStart = Date.now();
    const res = evolveScenario(engine, sc);
    const sec = ((Date.now() - sStart) / 1000).toFixed(1);
    results.push(res);

    console.log(`[${res.label}] (${sec}s)`);
    console.log(
      `  Scripted FighterAI : Win ${String(res.baseline.winPct).padStart(5)}% (${res.baseline.record}) | EnemyDmg ${res.baseline.avgEnemyDmgPct}% | MyHull ${res.baseline.avgMyHullPct}% | AvgRange ${res.baseline.avgRange}m | ShieldUp ${res.baseline.shieldUpPct}%`
    );
    console.log(
      `  Neural ROOKIE (G1) : Win ${String(res.rookie.winPct).padStart(5)}% (${res.rookie.record}) | EnemyDmg ${res.rookie.avgEnemyDmgPct}% | MyHull ${res.rookie.avgMyHullPct}% | AvgRange ${res.rookie.avgRange}m | ShieldUp ${res.rookie.shieldUpPct}%`
    );
    console.log(
      `  Neural VETERAN(G11): Win ${String(res.veteran.winPct).padStart(5)}% (${res.veteran.record}) | EnemyDmg ${res.veteran.avgEnemyDmgPct}% | MyHull ${res.veteran.avgMyHullPct}% | AvgRange ${res.veteran.avgRange}m | ShieldUp ${res.veteran.shieldUpPct}%`
    );
    console.log(
      `  Neural ACE    (G22): Win ${String(res.ace.winPct).padStart(5)}% (${res.ace.record}) | EnemyDmg ${res.ace.avgEnemyDmgPct}% | MyHull ${res.ace.avgMyHullPct}% | AvgRange ${res.ace.avgRange}m | ShieldUp ${res.ace.shieldUpPct}%\n`
    );
  }

  const totalSec = ((Date.now() - t0) / 1000).toFixed(1);
  console.log(`Total Layer 3 evolution completed in ${totalSec}s.`);

  const outPath = path.join(__dirname, 'evolved_pilots.json');
  fs.writeFileSync(
    outPath,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        architecture: { inputs: N_IN, hidden: N_HID, outputs: N_OUT, params: GENOME_LEN },
        totalSec: Number(totalSec),
        results
      },
      null,
      2
    )
  );
  console.log(`Saved evolved pilot policies & telemetry to ${outPath}`);
}

if (require.main === module) {
  main();
}
