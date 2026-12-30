#!/usr/bin/env node
'use strict';

/**
 * HULLBREAKER — Layer 3 Evolutionary Neural Pilot Trainer & Bot-Bias Eliminator
 *
 * Evolves compact, zero-dependency MLP pilots (18 -> 16 -> 7, ~415 floats) directly
 * inside the real 60Hz production HULLBREAKER simulation to:
 *   1. Separate true weapon weakness from heuristic FighterAI blind spots
 *      (testing channeled_laser, drift_mine, ion_cannon, and control benchmark).
 *   2. Capture Gen-0 (Rookie), Mid-Gen (Veteran), and Final (Ace) policy snapshots
 *      that can be embedded directly as AI difficulty tiers in the browser game!
 *
 * Optimization: reuses a single compiled VM context per trainer (re-seeding Math.random
 * cleanly per match), running 1,500+ real 60Hz matches in ~20-40 seconds!
 */

const fs = require('fs');
const path = require('path');
const { mulberry32, createHeadlessGame } = require('../lib/headless');
const { defaultSubsystems, makeControlCorvetteMounts } = require('../lib/loadouts');
const {
  N_IN,
  N_HID,
  N_OUT,
  GENOME_LEN,
  createRandomGenome,
  mutateGenome,
  crossoverGenome,
  snapshotGenome,
  computePilotFitness,
  NeuralPilotController
} = require('../lib/genome');

// Fast reusable VM engine (compile once, re-seed PRNG per match!)
function createReusableEngine() {
  return createHeadlessGame({ seed: 1 });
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
  game.selectedSubsystems = defaultSubsystems();

  const origF = game._resolveEnemyFighterBuild.bind(game);
  const origC = game._resolveEnemyCorvetteBuild.bind(game);

  if (scenario.shipClass === 'fighter_mk1') {
    game._resolveEnemyFighterBuild = () => ({
      weapons: opp.weapons.slice(),
      subsystems: defaultSubsystems()
    });
  } else if (scenario.shipClass === 'corvette_mk1') {
    game._resolveEnemyCorvetteBuild = () => ({
      mountConfigs: makeControlCorvetteMounts(opp.mediumWeapon),
      subsystems: defaultSubsystems()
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
    game.world.ais.unshift(new NeuralPilotController(playerShip, genome, HB, { initReady: 0 }));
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

  const fitness = computePilotFitness({ won, lost, enemyDmgPct, myHullPct, shieldDrained, duration });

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
      rookie: snapshotGenome(rookieSnap),
      veteran: snapshotGenome(veteranSnap),
      ace: snapshotGenome(bestGenome)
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
      weapons: ['light_plasma_cannon', 'autocannon'],
      maxSeconds: 45,
      evoSeed: 1111,
      opponents: [
        { weapons: ['light_plasma_cannon', 'autocannon'] },
        { weapons: ['shrapnel_cannon', 'assault_rockets'] }
      ]
    },
    {
      id: 'suspect_channeled_laser',
      label: 'Bot-Bias Test: Channeled Laser (+ Autocannon)',
      shipClass: 'fighter_mk1',
      weapons: ['channeled_laser', 'autocannon'],
      maxSeconds: 45,
      evoSeed: 2222,
      opponents: [
        { weapons: ['light_plasma_cannon', 'autocannon'] },
        { weapons: ['shrapnel_cannon', 'autocannon'] }
      ]
    },
    {
      id: 'suspect_drift_mine',
      label: 'Bot-Bias Test: Drift Mines (+ Plasma)',
      shipClass: 'fighter_mk1',
      weapons: ['light_plasma_cannon', 'drift_mine'],
      maxSeconds: 45,
      evoSeed: 3333,
      opponents: [
        { weapons: ['light_plasma_cannon', 'assault_rockets'] },
        { weapons: ['light_plasma_cannon', 'shrapnel_cannon'] }
      ]
    },
    {
      id: 'suspect_siphon_tether',
      label: 'Bot-Bias Test: Corvette Siphon Tether (vs Flak & Vortex)',
      shipClass: 'corvette_mk1',
      mediumWeapon: 'ion_cannon',
      maxSeconds: 55,
      evoSeed: 4444,
      opponents: [
        { mediumWeapon: 'flak_curtain' },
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
