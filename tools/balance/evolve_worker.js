'use strict';

/**
 * Worker thread for HULLBREAKER Zero-Token Overnight Neural Pilot Evolution.
 * Reuses a single compiled production VM context per worker (~20x faster),
 * evolves a 18 -> 16 -> 7 (423-float) MLP pilot for one weapon scenario,
 * and returns Rookie / Veteran / Ace snapshots + held-out test telemetry.
 */

const { parentPort, workerData } = require('worker_threads');
const { mulberry32, createHeadlessGame } = require('../lib/headless');
const { defaultSubsystems, makeControlCorvetteMounts } = require('../lib/loadouts');
const {
  createRandomGenome,
  mutateGenome,
  crossoverGenome,
  snapshotGenome,
  computeAntiPacifismFitness,
  NeuralPilotController
} = require('../lib/genome');

// Fast reusable VM engine (compile once, re-seed PRNG per match!)
function createReusableEngine() {
  return createHeadlessGame({ seed: 1 });
}

function evalMatch(engine, genomeA, genomeB, cfg, seed) {
  const { HB, game } = engine;
  engine.reseed(seed);
  const dt = 1 / 60;
  const maxTicks = Math.round((cfg.maxSeconds || 48) / dt);

  game.gameMode = 'skirmish';
  game.arenaMode = cfg.arena || 'open';
  game.playerShipClass = cfg.shipClass;
  game.allyFleet = { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 0 };
  game.enemyFleet = { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 0 };
  game.enemyFleet[cfg.shipClass] = 1;

  if (cfg.shipClass === 'fighter_mk1') {
    game.selectedPrimary = cfg.weaponsA[0];
    game.selectedSecondary = cfg.weaponsA[1];
  } else if (cfg.shipClass === 'corvette_mk1') {
    game.corvetteMounts = makeControlCorvetteMounts(cfg.mediumA);
  }
  game.selectedSubsystems = defaultSubsystems();

  const origF = game._resolveEnemyFighterBuild.bind(game);
  const origC = game._resolveEnemyCorvetteBuild.bind(game);

  if (cfg.shipClass === 'fighter_mk1') {
    game._resolveEnemyFighterBuild = () => ({
      weapons: cfg.weaponsB.slice(),
      subsystems: defaultSubsystems()
    });
  } else if (cfg.shipClass === 'corvette_mk1') {
    game._resolveEnemyCorvetteBuild = () => ({
      mountConfigs: makeControlCorvetteMounts(cfg.mediumB),
      subsystems: defaultSubsystems()
    });
  }

  game.startNewMatch();
  game._resolveEnemyFighterBuild = origF;
  game._resolveEnemyCorvetteBuild = origC;
  game._applyPlayerInputs = () => {};

  const shipA = game.world.player;
  const shipB = game.world.ships.find((s) => s.team === 'enemy');

  // Replace AIs cleanly
  game.world.ais = [];
  game.world.ais.push(genomeA ? new NeuralPilotController(shipA, genomeA, HB) : new HB.FighterAI(shipA));
  game.world.ais.push(genomeB ? new NeuralPilotController(shipB, genomeB, HB) : new HB.FighterAI(shipB));

  let ticks = 0;
  let aShieldTicks = 0;
  let totalDist = 0;
  let farTicks = 0;
  const maxEngageDist = cfg.shipClass === 'corvette_mk1' ? 1050 : 820;

  for (let t = 0; t < maxTicks; t++) {
    if (game.state !== 'PLAYING') break;
    game._fixedUpdate(dt);
    ticks++;
    if (shipA.shieldActive) aShieldTicks++;
    if (shipA.alive && shipB.alive) {
      const d = Math.hypot(shipB.body.x - shipA.body.x, shipB.body.y - shipA.body.y);
      totalDist += d;
      if (d > maxEngageDist) farTicks++;
    }
  }

  const aHullPct = shipA.alive ? shipA.hull / shipA.maxHull : 0;
  const bHullPct = shipB.alive ? shipB.hull / shipB.maxHull : 0;
  const enemyDmgPct = 1 - bHullPct;
  const won = !shipB.alive && shipA.alive;
  const lost = !shipA.alive && shipB.alive;
  let winner = 'DRAW';
  if (won) winner = 'A';
  else if (lost) winner = 'B';
  else if (aHullPct > bHullPct + 0.08 && enemyDmgPct >= 0.15) winner = 'A';
  else if (bHullPct > aHullPct + 0.08 && 1 - aHullPct >= 0.15) winner = 'B';

  const duration = ticks * dt;
  const maxSec = cfg.maxSeconds || 48;
  const shieldDrained = game.matchStats.playerShieldDamageDealt || 0;
  const farFrac = ticks > 0 ? farTicks / ticks : 0;

  const fitness = computeAntiPacifismFitness({
    won,
    lost,
    enemyDmgPct,
    aHullPct,
    shieldDrained,
    duration,
    maxSec,
    farFrac
  });

  return {
    winner,
    won,
    lost,
    duration,
    aHullPct,
    bHullPct,
    enemyDmgPct,
    shieldDrained,
    avgRange: ticks > 0 ? totalDist / ticks : 0,
    shieldUpPct: ticks > 0 ? aShieldTicks / ticks : 0,
    fitness
  };
}

function evalScenario(engine, genome, scenario, seeds) {
  let sumFit = 0;
  let wins = 0;
  let losses = 0;
  let draws = 0;
  let sumDur = 0;
  let sumDmg = 0;
  let sumHull = 0;
  let sumRange = 0;
  let sumShield = 0;

  for (let i = 0; i < seeds.length; i++) {
    const opp = scenario.opponents[i % scenario.opponents.length];
    const r = evalMatch(
      engine,
      genome,
      null,
      {
        shipClass: scenario.shipClass,
        arena: i % 3 === 2 ? 'asteroids' : 'open',
        maxSeconds: scenario.maxSeconds,
        weaponsA: scenario.weapons,
        weaponsB: opp.weapons,
        mediumA: scenario.mediumWeapon,
        mediumB: opp.mediumWeapon
      },
      seeds[i]
    );
    sumFit += r.fitness;
    if (r.winner === 'A') wins++;
    else if (r.winner === 'B') losses++;
    else draws++;
    sumDur += r.duration;
    sumDmg += r.enemyDmgPct;
    sumHull += r.aHullPct;
    sumRange += r.avgRange;
    sumShield += r.shieldUpPct;
  }
  const n = seeds.length;
  return {
    fitness: sumFit / n,
    winPct: Number((((wins + 0.5 * draws) / n) * 100).toFixed(1)),
    record: `${wins}-${losses}-${draws}`,
    avgTTK: Number((sumDur / n).toFixed(1)),
    avgEnemyDmgPct: Number(((sumDmg / n) * 100).toFixed(1)),
    avgMyHullPct: Number(((sumHull / n) * 100).toFixed(1)),
    avgRange: Math.round(sumRange / n),
    shieldUpPct: Number(((sumShield / n) * 100).toFixed(0))
  };
}

const engine = createReusableEngine();

parentPort.on('message', (msg) => {
  if (msg.type === 'evolve') {
    const sc = msg.scenario;
    const t0 = Date.now();
    const evoRng = mulberry32(sc.evoSeed);
    const POP = sc.pop || 24;
    const ELITES = 4;
    const GENS = sc.gens || 32;
    const TEST_SEEDS = [901, 902, 903, 904, 905, 906, 907, 908];

    const baseline = evalScenario(engine, null, sc, TEST_SEEDS);

    let pop = [];
    for (let i = 0; i < POP; i++) {
      pop.push({ genome: createRandomGenome(evoRng, 0.6), fit: -999 });
    }

    let rookieSnap = null;
    let veteranSnap = null;

    for (let gen = 0; gen < GENS; gen++) {
      const genSeeds = [
        101 + gen * 11,
        202 + gen * 11,
        303 + gen * 11
      ];
      for (let i = 0; i < pop.length; i++) {
        const m = evalScenario(engine, pop[i].genome, sc, genSeeds);
        pop[i].fit = m.fitness;
      }
      pop.sort((a, b) => b.fit - a.fit);

      if (gen === 2) rookieSnap = new Float32Array(pop[0].genome);
      if (gen === Math.floor(GENS / 2)) veteranSnap = new Float32Array(pop[0].genome);

      const sigma = 0.42 * (1 - gen / (GENS + 5)) + 0.07;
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

    const bestGenome = pop[0].genome;
    const result = {
      id: sc.id,
      weaponId: sc.weaponId,
      tier: sc.tier,
      role: sc.role,
      label: sc.label,
      shipClass: sc.shipClass,
      weapons: sc.weapons || null,
      mediumWeapon: sc.mediumWeapon || null,
      elapsedSec: Number(((Date.now() - t0) / 1000).toFixed(1)),
      baseline,
      rookie: evalScenario(engine, rookieSnap, sc, TEST_SEEDS),
      veteran: evalScenario(engine, veteranSnap, sc, TEST_SEEDS),
      ace: evalScenario(engine, bestGenome, sc, TEST_SEEDS),
      snapshots: {
        rookie: snapshotGenome(rookieSnap),
        veteran: snapshotGenome(veteranSnap),
        ace: snapshotGenome(bestGenome)
      }
    };
    parentPort.postMessage({ type: 'evolved', result });
  } else if (msg.type === 'selfplay') {
    const gA = new Float32Array(msg.genomeA);
    const gB = new Float32Array(msg.genomeB);
    const r = evalMatch(engine, gA, gB, msg.cfg, msg.seed);
    parentPort.postMessage({ type: 'selfplay_result', id: msg.id, res: r });
  }
});
