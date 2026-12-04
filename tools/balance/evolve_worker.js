'use strict';

/**
 * Worker thread for HULLBREAKER Zero-Token Overnight Neural Pilot Evolution.
 * Reuses a single compiled production VM context per worker (~20x faster),
 * evolves a 18 -> 16 -> 7 (423-float) MLP pilot for one weapon scenario,
 * and returns Rookie / Veteran / Ace snapshots + held-out test telemetry.
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { parentPort, workerData } = require('worker_threads');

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

const N_IN = 18;
const N_HID = 16;
const N_OUT = 7;
const GENOME_LEN = N_IN * N_HID + N_HID + N_HID * N_OUT + N_OUT;

function createRandomGenome(rng, scale = 0.58) {
  const g = new Float32Array(GENOME_LEN);
  for (let i = 0; i < GENOME_LEN; i++) {
    const n = (rng() + rng() + rng() - 1.5) * 1.15;
    g[i] = n * scale;
  }
  return g;
}

function mutateGenome(parent, rng, sigma, mutRate = 0.32) {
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

    const cosA = Math.cos(-s.body.angle);
    const sinA = Math.sin(-s.body.angle);
    const myLocalVx = s.body.vx * cosA - s.body.vy * sinA;
    const myLocalVy = s.body.vx * sinA + s.body.vy * cosA;

    const rvx = target.body.vx - s.body.vx;
    const rvy = target.body.vy - s.body.vy;
    const ux = dx / dist;
    const uy = dy / dist;
    const closingSpeed = -(rvx * ux + rvy * uy);
    const lateralSpeed = -rvx * uy + rvy * ux;

    let threat = 0;
    for (let i = 0; i < projectiles.length; i++) {
      const p = projectiles[i];
      if (!p.alive || p.team === s.team) continue;
      const pdx = s.body.x - p.x;
      const pdy = s.body.y - p.y;
      const pd = Math.hypot(pdx, pdy);
      if (pd < 360) {
        const dot =
          (p.vx * pdx + p.vy * pdy) / (Math.max(1, Math.hypot(p.vx, p.vy)) * Math.max(1, pd));
        if (dot > 0.72) threat = Math.max(threat, 1 - pd / 360);
      }
    }

    let priReady = -1;
    let secReady = -1;
    for (let i = 0; i < s.weapons.length; i++) {
      const sl = s.weapons[i];
      const ready = sl.cooldownTimer <= 0.05 ? 1 : -1;
      if (sl.controlGroup === 'primary') priReady = Math.max(priReady, ready);
      if (sl.controlGroup === 'secondary') secReady = Math.max(secReady, ready);
    }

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

    const thrustRaw = y[0];
    s.controls.thrust = thrustRaw > 0.15 ? 1 : thrustRaw < -0.35 ? -1 : 0;
    s.controls.turn = y[1];
    s.controls.boost = y[2] > 0.42 && s.controls.thrust > 0;

    if (y[3] > 0.18) s.controls.shield = true;
    else if (y[3] < -0.18) s.controls.shield = false;

    s.controls.firePrimary = y[4] > 0.05;
    s.controls.fireSecondary = y[5] > 0.05;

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
  game.selectedSubsystems = { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'standard' };

  const origF = game._resolveEnemyFighterBuild.bind(game);
  const origC = game._resolveEnemyCorvetteBuild.bind(game);

  if (cfg.shipClass === 'fighter_mk1') {
    game._resolveEnemyFighterBuild = () => ({
      weapons: cfg.weaponsB.slice(),
      subsystems: { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'standard' }
    });
  } else if (cfg.shipClass === 'corvette_mk1') {
    game._resolveEnemyCorvetteBuild = () => ({
      mountConfigs: makeControlCorvetteMounts(cfg.mediumB),
      subsystems: { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'standard' }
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

  // Anti-Pacifism Shaping Fitness:
  // 1. Hull preservation bonus is strictly gated on real combat engagement (0 dmg = 0 survival credit!)
  // 2. Continuous cowardice penalty for lingering outside effective engagement range (>820m / >1050m)
  // 3. Stalemate penalty if match times out with <20% hull damage & <60 shield drained
  // 4. Strong kill + fast-TTK bonus so Aces actively finish opponents instead of kiting out the clock
  const combatEngagement = Math.min(1, enemyDmgPct / 0.35 + shieldDrained / 140);
  const survivalBonus = aHullPct * 34 * combatEngagement;
  const cowardicePenalty = farFrac * 62;
  const stalematePenalty = !won && !lost && enemyDmgPct < 0.2 && shieldDrained < 60 ? 38 : 0;
  const speedBonus = won ? Math.max(0, maxSec - duration) * 0.85 : 0;

  const fitness =
    (won ? 140 : lost ? -40 : 0) +
    enemyDmgPct * 95 +
    survivalBonus +
    Math.min(34, shieldDrained * 0.11) +
    speedBonus -
    cowardicePenalty -
    stalematePenalty;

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
        rookie: Array.from(rookieSnap, (v) => Number(v.toFixed(3))),
        veteran: Array.from(veteranSnap, (v) => Number(v.toFixed(3))),
        ace: Array.from(bestGenome, (v) => Number(v.toFixed(3)))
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
