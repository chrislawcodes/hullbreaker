#!/usr/bin/env node
'use strict';

/**
 * BITTER ORBIT — Fighter CAP Benchmark & Invariant Suite (`tools/balance/cap_bench.js`)
 *
 * Implements the automated test & benchmark specification in
 * `docs/SLICE_4A_5A_FIGHTER_CAP_DESIGN.md` (Section 5).
 *
 * Dual-mode operation:
 *   1. BASELINE mode (auto-selected when `HB.AI.FleetCoordinator` is absent, or via `--baseline`):
 *      Captures pre-CAP baseline numbers cleanly without crashing, while still verifying
 *      baseline-applicable invariants (1v1 symmetry & Neural Ace, sensor/cloak privacy,
 *      bit-identical cross-realm determinism, and 20-ship 60 Hz AI tick latency).
 *   2. FULL A/B CAP mode (auto-selected once Slice 4A/5A `HB.AI.FleetCoordinator` is present):
 *      Runs paired CAP ON vs CAP OFF comparisons and enforces quantitative gates G1-G11.
 *
 * Usage:
 *   node tools/balance/cap_bench.js [options]
 *
 * Options:
 *   --baseline              Force baseline-only mode (no CAP A/B toggle)
 *   --quick                 Fast smoke run (<4s; reduced runs and 600 det/perf ticks)
 *   --runs=N                Override match count per scenario (S1-S4)
 *   --scenario=LIST         all | s1 | s2 | s3 | s4 | privacy | det | perf (comma-separated)
 *                           Aliases: 4v4, frigate, antikite, leash, 1v1, sensor, determinism, latency
 *   --seed=N                Override base seed (shifts deterministic scenario seeds)
 *   --json[=PATH]           Print JSON to stdout (bare --json) or write JSON report to PATH
 *   --ace                   Also run S1 (4v4 Fighters) at Ace skill level (Lv 10, Neural)
 *   --both-cap              In S2 (CAP mode), also run Attacker CAP ON vs Defender CAP ON
 *   --no-fail               Always exit 0 even if a gate fails
 *   --help, -h              Show this help message
 */

const fs = require('fs');
const path = require('path');
const { createHeadlessGame, loadScriptSources } = require('../lib/headless');
const { wilsonCI, avg, pct, fmtNum } = require('../lib/stats');
const { defaultSubsystems } = require('../lib/loadouts');

const FRIGATE_SHIELD_RADIUS = 342;
const SURF_LEASH_RADIUS = 1250;
const LEASH_VIOLATION_SURF = 1450; // surfLeashRadius + 200m tolerance
const EXTREME_LURE_CENTER_DIST = 2000;

const LEFT_COLORS = { hull: '#58b8ff', trim: '#7dd3fc', glow: '#38bdf8' };
const RIGHT_COLORS = { hull: '#ff6b6b', trim: '#fca5a5', glow: '#ef4444' };

const SCENARIO_ALIASES = {
  all: ['s1', 's2', 's3', 's4', 'privacy', 'det', 'perf'],
  s1: ['s1'],
  '4v4': ['s1'],
  s2: ['s2'],
  frigate: ['s2'],
  s3: ['s3'],
  antikite: ['s3'],
  leash: ['s3'],
  s4: ['s4'],
  '1v1': ['s4'],
  regression: ['s4'],
  privacy: ['privacy'],
  s5: ['privacy'],
  sensor: ['privacy'],
  cloak: ['privacy'],
  det: ['det'],
  s6: ['det'],
  determinism: ['det'],
  perf: ['perf'],
  s7: ['perf'],
  latency: ['perf']
};

function printHelp() {
  console.log(`BITTER ORBIT — Fighter CAP Benchmark & Invariant Suite

Usage:
  node tools/balance/cap_bench.js [options]

Options:
  --baseline              Force baseline-only mode (auto-enabled when FleetCoordinator is absent)
  --quick                 Fast smoke run (<4s; reduced runs and 600 det/perf ticks)
  --runs=N                Override match count per scenario (S1-S4)
  --scenario=LIST         all|s1|s2|s3|s4|privacy|det|perf (comma-separated; aliases: 4v4,frigate,antikite,1v1)
  --seed=N                Override base seed (default uses spec seeds 4201/5201/6201/7201/1337/8201)
  --json[=PATH]           Emit JSON report to stdout (--json) or write JSON file (--json=PATH)
  --ace                   Also run S1 (4v4 Fighters) at Ace skill level (Lv 10)
  --both-cap              In S2 (CAP mode), also benchmark Attacker CAP ON vs Defender CAP ON
  --no-fail               Always exit 0 regardless of gate pass/fail
  --help, -h              Print this help text`);
}

function parseArgs(argv) {
  const opts = {
    baseline: false,
    quick: false,
    runsOverride: null,
    scenarios: new Set(SCENARIO_ALIASES.all),
    seedOverride: null,
    jsonStdout: false,
    jsonPath: null,
    ace: false,
    bothCap: false,
    noFail: false,
    help: false
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      opts.help = true;
    } else if (arg === '--baseline') {
      opts.baseline = true;
    } else if (arg === '--quick') {
      opts.quick = true;
    } else if (arg === '--ace') {
      opts.ace = true;
    } else if (arg === '--both-cap') {
      opts.bothCap = true;
    } else if (arg === '--no-fail') {
      opts.noFail = true;
    } else if (arg === '--json') {
      opts.jsonStdout = true;
    } else if (arg.startsWith('--json=')) {
      const p = arg.slice('--json='.length).trim();
      if (p) opts.jsonPath = p;
      else opts.jsonStdout = true;
    } else if (arg.startsWith('--runs=')) {
      const n = parseInt(arg.slice('--runs='.length), 10);
      if (Number.isFinite(n) && n > 0) opts.runsOverride = n;
    } else if (arg.startsWith('--seed=')) {
      const s = parseInt(arg.slice('--seed='.length), 10);
      if (Number.isFinite(s)) opts.seedOverride = s;
    } else if (arg.startsWith('--scenario=')) {
      const raw = arg.slice('--scenario='.length).toLowerCase().trim();
      const parts = raw.split(',').map((x) => x.trim()).filter(Boolean);
      const selected = new Set();
      for (const part of parts) {
        const mapped = SCENARIO_ALIASES[part];
        if (!mapped) {
          throw new Error(`Unknown scenario '${part}'. Expected all|s1|s2|s3|s4|privacy|det|perf.`);
        }
        for (const id of mapped) selected.add(id);
      }
      if (selected.size > 0) opts.scenarios = selected;
    } else {
      throw new Error(`Unknown argument '${arg}'. Use --help for supported flags.`);
    }
  }

  return opts;
}

function createEnv(scriptSources, seed, realm) {
  return createHeadlessGame({
    seed: seed || 42,
    sources: scriptSources,
    realm: realm || 'global',
    localStorage: true,
    mockImage: true,
    stubVisuals: true,
    gameStubs: ['_applyPlayerInputs', '_finishMatch']
  });
}

function hasFleetCoordinator(HB) {
  return Boolean(HB && HB.AI && typeof HB.AI.FleetCoordinator === 'function');
}

function configureCapTeams(game, capTeams) {
  const fc = game && game.world ? game.world.fleetCoordinator : null;
  if (!fc) return;
  if (typeof fc.reset === 'function') fc.reset();
  if (capTeams && typeof fc.setTeamEnabled === 'function') {
    for (const team of ['player', 'enemy', 'union']) {
      if (capTeams[team] !== undefined) {
        fc.setTeamEnabled(team, Boolean(capTeams[team]));
      }
    }
  }
}

function getDirective(game, ship) {
  const fc = game && game.world ? game.world.fleetCoordinator : null;
  if (!fc || typeof fc.getDirective !== 'function' || !ship) return null;
  return fc.getDirective(ship) || null;
}

function getEffectiveTarget(game, ship, ai, capEnabled) {
  if (capEnabled) {
    const dir = getDirective(game, ship);
    if (dir) {
      if (dir.peelTarget && dir.peelTarget.alive) return dir.peelTarget;
      if (dir.assignedTarget && dir.assignedTarget.alive) return dir.assignedTarget;
    }
  }
  if (!ai) return null;
  if (ai.currentTarget && ai.currentTarget.alive) return ai.currentTarget;
  if (ai.helper && ai.helper.currentTarget && ai.helper.currentTarget.alive) {
    return ai.helper.currentTarget;
  }
  return null;
}

function buildAiFactory(HB, skillLevel) {
  const prof = typeof HB.getPilotSkillProfile === 'function' ? HB.getPilotSkillProfile(skillLevel) : null;
  const diff = (prof && prof.id) || (skillLevel >= 8 ? 'ace' : skillLevel <= 3 ? 'rookie' : 'veteran');
  const useNeural = diff === 'ace';
  return (sh) =>
    HB.createShipAI(sh, {
      difficulty: diff,
      skillLevel,
      role: 'skirmish',
      useNeural
    });
}

function getSubsystems(HB) {
  return HB.Data && typeof HB.Data.normalizeSubsystems === 'function'
    ? HB.Data.normalizeSubsystems(defaultSubsystems(), 'treaty')
    : defaultSubsystems();
}

function percentile(values, p) {
  if (!values || values.length === 0) return 0;
  const sorted = Array.from(values).sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx];
}

function meanFloat(values) {
  if (!values || values.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < values.length; i++) sum += values[i];
  return sum / values.length;
}

function countAlive(ships) {
  let n = 0;
  for (let i = 0; i < ships.length; i++) {
    if (ships[i] && ships[i].alive) n++;
  }
  return n;
}

function totalHullPct(ships) {
  if (!ships || ships.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < ships.length; i++) {
    const sh = ships[i];
    if (sh && sh.alive) sum += Math.max(0, sh.hull) / Math.max(1, sh.maxHull);
  }
  return (sum / ships.length) * 100;
}

function resolveWinner(teamA, teamB) {
  const aliveA = countAlive(teamA);
  const aliveB = countAlive(teamB);
  if (aliveA > 0 && aliveB === 0) return 'A';
  if (aliveB > 0 && aliveA === 0) return 'B';
  const hullA = totalHullPct(teamA);
  const hullB = totalHullPct(teamB);
  if (hullA > hullB + 4) return 'A';
  if (hullB > hullA + 4) return 'B';
  return 'DRAW';
}

/**
 * Detect active tail threats against friendly fighters using the exact Section 3.2 formula:
 * dHF <= 650, aimErr < 0.55, (onSix || closingSpd > -40), peelScore >= 0.40.
 */
function findTailThreats(HB, friendlies, hostiles) {
  const threats = [];
  for (let i = 0; i < friendlies.length; i++) {
    const f = friendlies[i];
    if (!f || !f.alive) continue;
    let bestH = null;
    let bestScore = 0;
    for (let j = 0; j < hostiles.length; j++) {
      const h = hostiles[j];
      if (!h || !h.alive) continue;
      const dHF = HB.Math.dist(h.body.x, h.body.y, f.body.x, f.body.y);
      if (dHF > 650) continue;
      const angHtoF = Math.atan2(f.body.y - h.body.y, f.body.x - h.body.x);
      const aimErr = Math.abs(HB.Math.angleDelta(h.body.angle, angHtoF));
      if (aimErr >= 0.55) continue;
      const invD = 1 / Math.max(1, dHF);
      const ux = (f.body.x - h.body.x) * invD;
      const uy = (f.body.y - h.body.y) * invD;
      const closingSpd = ((h.body.vx || 0) - (f.body.vx || 0)) * ux + ((h.body.vy || 0) - (f.body.vy || 0)) * uy;
      const angFtoH = Math.atan2(h.body.y - f.body.y, h.body.x - f.body.x);
      const onSix = Math.abs(HB.Math.angleDelta(f.body.angle, angFtoH)) > 1.35;
      if (!onSix && closingSpd <= -40) continue;
      const hullStress = f.hull / Math.max(1, f.maxHull) < 0.55 ? 0.25 : 0.0;
      const score = (1 - dHF / 650) * 0.55 + (1 - aimErr / 0.55) * 0.35 + (onSix ? 0.30 : 0.0) + hullStress;
      if (score >= 0.40 && score > bestScore) {
        bestScore = score;
        bestH = h;
      }
    }
    if (bestH) {
      threats.push({ victim: f, attacker: bestH, score: bestScore });
    }
  }
  return threats;
}

// ============================================================================
// SCENARIO 1: 4v4 Fighters (Side-Swapped Mirror; CAP ON vs CAP OFF or Baseline)
// ============================================================================
function runS1Match(env, cfg) {
  const { HB, game } = env;
  env.reseed(cfg.seed);

  const dt = 1 / 30;
  const maxSteps = Math.round(95 / dt);
  const swap = cfg.runIndex % 2 === 1;
  const teamAName = swap ? 'enemy' : 'player';
  const teamBName = swap ? 'player' : 'enemy';
  const capTeams = cfg.capEnabled
    ? { player: teamAName === 'player', enemy: teamAName === 'enemy', union: false }
    : { player: false, enemy: false, union: false };

  HB.Sim.resetWorldForDuel(game, {
    facA: 'treaty',
    facB: 'treaty',
    difficulty: cfg.skillLevel >= 8 ? 'ace' : 'veteran',
    preset: 'fighter_1v1',
    fleetOrder: 'engage',
    setAlerted: true,
    capTeams
  });
  configureCapTeams(game, capTeams);

  const specs = [
    { hull: 'fighter_mk1', preset: 'assault_striker' },
    { hull: 'fighter_mk1', preset: 'assault_striker' },
    { hull: 'fighter_mk1', preset: 'interceptor' },
    { hull: 'fighter_mk1', preset: 'interceptor' }
  ];
  const subsystems = getSubsystems(HB);
  const aiFactory = buildAiFactory(HB, cfg.skillLevel);

  const leftShips = HB.Sim.spawnFleetSide(game, specs, {
    team: 'player',
    factionId: 'treaty',
    baseX: -850,
    angle: 0,
    ySpacing: 180,
    yJitter: 40,
    colors: LEFT_COLORS,
    idPrefix: 'p',
    namePrefix: 'P',
    subsystems,
    aiFactory
  });
  const leftAis = game.world.ais.slice(0, leftShips.length);

  const rightShips = HB.Sim.spawnFleetSide(game, specs, {
    team: 'enemy',
    factionId: 'treaty',
    baseX: 850,
    angle: Math.PI,
    ySpacing: 180,
    yJitter: 40,
    colors: RIGHT_COLORS,
    idPrefix: 'e',
    namePrefix: 'E',
    subsystems,
    aiFactory
  });
  const rightAis = game.world.ais.slice(leftShips.length);

  game.world.player = leftShips[0];
  game.world.enemy = rightShips[0];
  game.playerShip = leftShips[0];
  game.enemyShip = rightShips[0];

  const teamAShips = swap ? rightShips : leftShips;
  const teamAAis = swap ? rightAis : leftAis;
  const teamBShips = swap ? leftShips : rightShips;

  // Telemetry state
  let sampleAcc = 0;
  let antiDogpileSamples = 0;
  let antiDogpileCompliant = 0;
  let peelDispatches = 0;
  const peelLatencies = [];
  let tailThreatEvents = 0;

  const activeThreatOnset = new Map(); // `${victim.id}|${attacker.id}` -> simTime
  const lastPeelTargetId = new Map(); // fighter.id -> target.id | null
  const firstContactTime = new Map(); // fighter.id -> simTime
  const recordedPairs = new Map(); // elementId -> [shipIdA, shipIdB]

  let steps = 0;
  for (let step = 0; step < maxSteps; step++) {
    game._fixedUpdate(dt);
    steps++;
    const simTime = steps * dt;

    // Track first-contact (<= 750m of any living enemy Fighter)
    for (let i = 0; i < teamAShips.length; i++) {
      const f = teamAShips[i];
      if (!f.alive || firstContactTime.has(f.id)) continue;
      for (let j = 0; j < teamBShips.length; j++) {
        const h = teamBShips[j];
        if (!h.alive) continue;
        if (HB.Math.dist(f.body.x, f.body.y, h.body.x, h.body.y) <= 750) {
          firstContactTime.set(f.id, simTime);
          break;
        }
      }
    }

    // Track element pairings once established (for first-contact spread)
    if (cfg.capEnabled && recordedPairs.size < 2) {
      for (let i = 0; i < teamAShips.length; i++) {
        const f = teamAShips[i];
        const dir = getDirective(game, f);
        if (dir && dir.elementId >= 0 && dir.wingmate && !recordedPairs.has(dir.elementId)) {
          recordedPairs.set(dir.elementId, [f.id, dir.wingmate.id]);
        }
      }
    }

    // Track tail-threat onsets & CAP peel dispatches
    const threats = findTailThreats(HB, teamAShips, teamBShips);
    const seenThreatKeys = new Set();
    for (let i = 0; i < threats.length; i++) {
      const key = `${threats[i].victim.id}|${threats[i].attacker.id}`;
      seenThreatKeys.add(key);
      if (!activeThreatOnset.has(key)) {
        activeThreatOnset.set(key, simTime);
        tailThreatEvents++;
      }
    }
    for (const key of activeThreatOnset.keys()) {
      if (!seenThreatKeys.has(key)) activeThreatOnset.delete(key);
    }

    if (cfg.capEnabled) {
      for (let i = 0; i < teamAShips.length; i++) {
        const f = teamAShips[i];
        if (!f.alive) continue;
        const dir = getDirective(game, f);
        const curPeelId = dir && dir.peelTarget && dir.peelTarget.alive ? dir.peelTarget.id : null;
        const prevPeelId = lastPeelTargetId.get(f.id) || null;
        if (curPeelId && curPeelId !== prevPeelId) {
          peelDispatches++;
          const protecteeId = dir.peelProtectee ? dir.peelProtectee.id : null;
          let onset = protecteeId ? activeThreatOnset.get(`${protecteeId}|${curPeelId}`) : undefined;
          if (onset === undefined) {
            for (const [k, t0] of activeThreatOnset.entries()) {
              if (k.endsWith(`|${curPeelId}`)) {
                onset = t0;
                break;
              }
            }
          }
          if (onset !== undefined) {
            peelLatencies.push(Math.max(0, simTime - onset));
          }
        }
        lastPeelTargetId.set(f.id, curPeelId);
      }
    }

    // Sample anti-dogpile compliance at 4 Hz while N_f <= N_hs
    sampleAcc += dt;
    if (sampleAcc >= 0.25 - 1e-6) {
      sampleAcc -= 0.25;
      const livingA = countAlive(teamAShips);
      const livingB = countAlive(teamBShips);
      if (livingA > 0 && livingA <= livingB) {
        const counts = new Map();
        let maxCount = 0;
        let targetedAny = false;
        for (let i = 0; i < teamAShips.length; i++) {
          const f = teamAShips[i];
          if (!f.alive) continue;
          const tgt = getEffectiveTarget(game, f, teamAAis[i], cfg.capEnabled);
          if (tgt && tgt.alive) {
            targetedAny = true;
            const c = (counts.get(tgt.id) || 0) + 1;
            counts.set(tgt.id, c);
            if (c > maxCount) maxCount = c;
          }
        }
        if (targetedAny) {
          antiDogpileSamples++;
          if (maxCount <= 1) antiDogpileCompliant++;
        }
      }
    }

    if (countAlive(teamAShips) === 0 || countAlive(teamBShips) === 0) break;
  }

  // Compute 2-ship first-contact arrival spreads
  const pairs =
    recordedPairs.size > 0
      ? Array.from(recordedPairs.values())
      : [
          [teamAShips[0].id, teamAShips[1].id],
          [teamAShips[2].id, teamAShips[3].id]
        ];
  const contactSpreads = [];
  for (let i = 0; i < pairs.length; i++) {
    const t1 = firstContactTime.get(pairs[i][0]);
    const t2 = firstContactTime.get(pairs[i][1]);
    if (t1 !== undefined && t2 !== undefined) {
      contactSpreads.push(Math.abs(t1 - t2));
    }
  }

  return {
    winner: resolveWinner(teamAShips, teamBShips),
    survivorsA: countAlive(teamAShips),
    survivorsB: countAlive(teamBShips),
    hullPctA: totalHullPct(teamAShips),
    hullPctB: totalHullPct(teamBShips),
    duration: steps * dt,
    antiDogpileSamples,
    antiDogpileCompliant,
    peelDispatches,
    peelLatencies,
    tailThreatEvents,
    contactSpreads
  };
}

function runScenario1(env, opts, mode) {
  const runs = opts.runsOverride || (opts.quick ? 6 : 20);
  const baseSeed = opts.seedOverride !== null ? opts.seedOverride : 4201;

  function runBlock(skillLevel, label, seedStart) {
    let winsA = 0;
    let winsB = 0;
    let draws = 0;
    let totalSamples = 0;
    let totalCompliant = 0;
    let totalPeels = 0;
    let totalTailThreats = 0;
    const allLatencies = [];
    const allSpreads = [];
    const survivorsA = [];
    const hullA = [];
    const durations = [];

    for (let i = 0; i < runs; i++) {
      const res = runS1Match(env, {
        seed: seedStart + i,
        runIndex: i,
        skillLevel,
        capEnabled: mode.capActive
      });
      if (res.winner === 'A') winsA++;
      else if (res.winner === 'B') winsB++;
      else draws++;
      totalSamples += res.antiDogpileSamples;
      totalCompliant += res.antiDogpileCompliant;
      totalPeels += res.peelDispatches;
      totalTailThreats += res.tailThreatEvents;
      for (const lat of res.peelLatencies) allLatencies.push(lat);
      for (const sp of res.contactSpreads) allSpreads.push(sp);
      survivorsA.push(res.survivorsA);
      hullA.push(res.hullPctA);
      durations.push(res.duration);
    }

    const ci = wilsonCI(winsA, runs);
    return {
      label,
      skillLevel,
      runs,
      winsA,
      winsB,
      draws,
      winRatePct: ci.pct,
      wilsonLo: ci.lo,
      wilsonHi: ci.hi,
      meanSurvivorsA: avg(survivorsA),
      meanHullPctA: avg(hullA),
      meanDurationSec: avg(durations),
      antiDogpilePct: pct(totalCompliant, totalSamples),
      antiDogpileSamples: totalSamples,
      peelsPerMatch: totalPeels / runs,
      meanPeelLatencySec: allLatencies.length > 0 ? avg(allLatencies) : null,
      tailThreatsPerMatch: totalTailThreats / runs,
      meanContactSpreadSec: allSpreads.length > 0 ? avg(allSpreads) : null
    };
  }

  const vet = runBlock(6, 'Veteran Lv 6', baseSeed);
  const out = { veteran: vet };
  if (opts.ace) {
    out.ace = runBlock(10, 'Ace Lv 10 (Neural)', baseSeed + 100);
  }
  return out;
}

// ============================================================================
// SCENARIO 2: 1 Frigate + 2 Fighters vs 4 Fighters (Defensive CAP Screen)
// ============================================================================
function runS2Match(env, cfg) {
  const { HB, game } = env;
  env.reseed(cfg.seed);

  const dt = 1 / 30;
  const maxSteps = Math.round(115 / dt);
  const capTeams = {
    player: Boolean(cfg.defenderCap),
    enemy: Boolean(cfg.attackerCap),
    union: false
  };

  HB.Sim.resetWorldForDuel(game, {
    facA: 'treaty',
    facB: 'treaty',
    difficulty: 'veteran',
    preset: 'cruiser_1v1',
    fleetOrder: 'engage',
    setAlerted: true,
    capTeams
  });
  configureCapTeams(game, capTeams);

  const subsystems = getSubsystems(HB);
  const aiFactory = buildAiFactory(HB, 6);

  const frigateArr = HB.Sim.spawnFleetSide(
    game,
    [{ hull: 'frigate_mk1', preset: 'aegis_line' }],
    {
      team: 'player',
      factionId: 'treaty',
      baseX: -1100,
      angle: 0,
      yFixed: 0,
      colors: LEFT_COLORS,
      idPrefix: 'p_frig',
      namePrefix: 'FRIG',
      subsystems,
      setBalancedShieldMode: true,
      aiFactory
    }
  );
  const frigate = frigateArr[0];

  const defFighters = HB.Sim.spawnFleetSide(
    game,
    [
      { hull: 'fighter_mk1', preset: 'assault_striker' },
      { hull: 'fighter_mk1', preset: 'assault_striker' }
    ],
    {
      team: 'player',
      factionId: 'treaty',
      baseX: -750,
      angle: 0,
      ySpacing: 360,
      yJitter: 0,
      colors: LEFT_COLORS,
      idPrefix: 'p_cap',
      namePrefix: 'CAP',
      subsystems,
      aiFactory
    }
  );

  const atkFighters = HB.Sim.spawnFleetSide(
    game,
    [
      { hull: 'fighter_mk1', preset: 'assault_striker' },
      { hull: 'fighter_mk1', preset: 'assault_striker' },
      { hull: 'fighter_mk1', preset: 'shrapnel_brawler' },
      { hull: 'fighter_mk1', preset: 'shrapnel_brawler' }
    ],
    {
      team: 'enemy',
      factionId: 'treaty',
      baseX: 1100,
      angle: Math.PI,
      ySpacing: 200,
      yJitter: 40,
      colors: RIGHT_COLORS,
      idPrefix: 'e_raid',
      namePrefix: 'RAID',
      subsystems,
      aiFactory
    }
  );

  const defenders = [frigate, ...defFighters];
  game.world.player = frigate;
  game.world.enemy = atkFighters[0];
  game.playerShip = frigate;
  game.enemyShip = atkFighters[0];

  const frigPad = Math.max(frigate.body.radius || 254, (frigate.def && frigate.def.shieldRadius) || FRIGATE_SHIELD_RADIUS);
  const breached500 = new Set();
  const damagedBefore500 = new Set();
  const killedBefore500 = new Set();

  let clearanceSum = 0;
  let clearanceSamples = 0;
  let steps = 0;

  for (let step = 0; step < maxSteps; step++) {
    game._fixedUpdate(dt);
    steps++;

    if (frigate.alive) {
      for (let i = 0; i < defFighters.length; i++) {
        const f = defFighters[i];
        if (!f.alive) continue;
        const dSurf = Math.max(0, HB.Math.dist(f.body.x, f.body.y, frigate.body.x, frigate.body.y) - frigPad);
        clearanceSum += dSurf;
        clearanceSamples++;
      }

      for (let i = 0; i < atkFighters.length; i++) {
        const e = atkFighters[i];
        if (e.alive) {
          const dSurf = Math.max(0, HB.Math.dist(e.body.x, e.body.y, frigate.body.x, frigate.body.y) - frigPad);
          if (dSurf < 500) {
            breached500.add(e.id);
          } else if (e.hull < e.maxHull - 1 && !breached500.has(e.id)) {
            damagedBefore500.add(e.id);
          }
        } else if (!breached500.has(e.id)) {
          killedBefore500.add(e.id);
        }
      }
    }

    if (countAlive(defenders) === 0 || countAlive(atkFighters) === 0) break;
  }

  return {
    winner: resolveWinner(defenders, atkFighters),
    frigateAlive: Boolean(frigate.alive),
    frigateHullPct: frigate.alive ? (Math.max(0, frigate.hull) / Math.max(1, frigate.maxHull)) * 100 : 0,
    meanClearanceM: clearanceSamples > 0 ? clearanceSum / clearanceSamples : 0,
    killedBefore500: killedBefore500.size,
    engagedBefore500: damagedBefore500.size,
    duration: steps * dt
  };
}

function summarizeS2(results, label) {
  const n = results.length;
  let frigSurv = 0;
  let defWins = 0;
  let draws = 0;
  const hullPcts = [];
  const clearances = [];
  const killedPre500 = [];
  const engagedPre500 = [];
  const durations = [];

  for (let i = 0; i < n; i++) {
    const r = results[i];
    if (r.frigateAlive) frigSurv++;
    if (r.winner === 'A') defWins++;
    else if (r.winner === 'DRAW') draws++;
    hullPcts.push(r.frigateHullPct);
    clearances.push(r.meanClearanceM);
    killedPre500.push(r.killedBefore500);
    engagedPre500.push(r.engagedBefore500);
    durations.push(r.duration);
  }

  const winCI = wilsonCI(defWins, n);
  return {
    label,
    runs: n,
    frigateSurvivalPct: pct(frigSurv, n),
    meanFrigateHullPct: avg(hullPcts),
    defenderWinPct: winCI.pct,
    defenderWinLo: winCI.lo,
    defenderWinHi: winCI.hi,
    draws,
    meanClearanceM: avg(clearances),
    meanKilledBefore500: avg(killedPre500),
    meanEngagedBefore500: avg(engagedPre500),
    meanDurationSec: avg(durations)
  };
}

function runScenario2(env, opts, mode) {
  const runs = opts.runsOverride || (opts.quick ? 6 : 20);
  const baseSeed = opts.seedOverride !== null ? opts.seedOverride + 1000 : 5201;

  if (!mode.capActive) {
    const res = [];
    for (let i = 0; i < runs; i++) {
      res.push(runS2Match(env, { seed: baseSeed + i, defenderCap: false, attackerCap: false }));
    }
    return { baseline: summarizeS2(res, 'Baseline (CAP OFF)') };
  }

  const capOnRes = [];
  const capOffRes = [];
  for (let i = 0; i < runs; i++) {
    const seed = baseSeed + i;
    capOnRes.push(runS2Match(env, { seed, defenderCap: true, attackerCap: false }));
    capOffRes.push(runS2Match(env, { seed, defenderCap: false, attackerCap: false }));
  }

  const out = {
    capOn: summarizeS2(capOnRes, 'Defender CAP ON'),
    capOff: summarizeS2(capOffRes, 'Defender CAP OFF')
  };
  if (opts.bothCap) {
    const bothRes = [];
    for (let i = 0; i < runs; i++) {
      bothRes.push(runS2Match(env, { seed: baseSeed + i, defenderCap: true, attackerCap: true }));
    }
    out.bothCap = summarizeS2(bothRes, 'Both CAP ON');
  }
  return out;
}

// ============================================================================
// SCENARIO 3: Anti-Kite Leash (1 Frigate + 2 Fighters vs 1 Decoy Kiter + 2 Attackers)
// ============================================================================

/**
 * Deterministic scripted Decoy Kiter AI implementing Section 5.2 (Scenario 3):
 *   1. Pokes inside 850m of the CAP pair for 2.5s (firing to draw aggro).
 *   2. Afterburns away toward (-900, -3400) (>2.5km north of the Frigate) while
 *      firing backward whenever a pursuing Fighter is inside 560-760m (reusing the
 *      `fighter_max_kiter` pattern from `overnight_balance_pass.js:221-246`).
 */
function createDecoyKiterAI(HB, ship, frigate, capFighters) {
  const lureX = -900;
  const lureY = -3400;
  let phase = 'POKE';
  let pokeTimer = 0;
  let elapsed = 0;

  function pickNearestCap() {
    let best = null;
    let bestD = Infinity;
    for (let i = 0; i < capFighters.length; i++) {
      const f = capFighters[i];
      if (!f || !f.alive) continue;
      const d = HB.Math.dist(ship.body.x, ship.body.y, f.body.x, f.body.y);
      if (d < bestD) {
        bestD = d;
        best = f;
      }
    }
    return { ship: best, dist: bestD };
  }

  function fireIfAligned(target, dist, priTol, secTol) {
    let canPri = false;
    let canSec = false;
    for (let i = 0; i < ship.weapons.length; i++) {
      const sl = ship.weapons[i];
      if (!sl || sl.offline || sl.controlGroup === 'secondary_bank' || sl.controlGroup === 'auto') continue;
      const w = sl.def;
      if (!w || w.isCloak) continue;
      const rng = (w.range || 800) + (target.body.radius || 0);
      if (dist > rng * 0.97) continue;
      if (sl.cooldownTimer > 0.05) continue;
      const mPos = ship.getMountWorldPos ? ship.getMountWorldPos(sl) : { x: ship.body.x, y: ship.body.y };
      const wSpd = w.aiLeadSpeed || w.projectileSpeed || 800;
      const wt = Math.min(1.5, dist / Math.max(220, wSpd));
      const wInherit = typeof w.inheritVelocityFactor === 'number' ? w.inheritVelocityFactor : 0.25;
      const tx = target.body.x + ((target.body.vx || 0) - (ship.body.vx || 0) * wInherit) * wt;
      const ty = target.body.y + ((target.body.vy || 0) - (ship.body.vy || 0) * wInherit) * wt;
      const wantAng = Math.atan2(ty - mPos.y, tx - mPos.x);
      const curAng = sl.mount && sl.mount.kind === 'turret' ? sl.worldAimAngle : ship.body.angle;
      const rel = Math.abs(HB.Math.angleDelta(curAng, wantAng));
      if (sl.controlGroup === 'primary' && rel <= priTol) canPri = true;
      if (sl.controlGroup === 'secondary' && rel <= secTol) canSec = true;
    }
    ship.controls.firePrimary = canPri;
    ship.controls.fireSecondary = canSec;
  }

  return {
    ship,
    isNeural: false,
    currentTarget: null,
    state: 'DECOY_POKE',
    update(dt) {
      if (!ship || !ship.alive) {
        ship.controls.thrust = 0;
        ship.controls.turn = 0;
        ship.controls.boost = false;
        ship.controls.firePrimary = false;
        ship.controls.fireSecondary = false;
        return;
      }

      elapsed += dt;
      const nearest = pickNearestCap();
      const target = nearest.ship || (frigate && frigate.alive ? frigate : null);
      this.currentTarget = target;
      ship.controls.firePrimary = false;
      ship.controls.fireSecondary = false;
      ship.controls.boost = false;

      if (!target) {
        ship.controls.thrust = 0;
        ship.controls.turn = 0;
        return;
      }

      const dx = target.body.x - ship.body.x;
      const dy = target.body.y - ship.body.y;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const tLead = Math.min(1.2, dist / 1100);
      const aimX = target.body.x + (target.body.vx || 0) * tLead;
      const aimY = target.body.y + (target.body.vy || 0) * tLead;
      const leadAng = Math.atan2(aimY - ship.body.y, aimX - ship.body.x);

      ship.controls.aimWorldX = aimX;
      ship.controls.aimWorldY = aimY;
      ship.controls.markedTarget = target;

      if (phase === 'POKE') {
        if (nearest.ship && nearest.dist <= 850) {
          pokeTimer += dt;
        }
        if (pokeTimer >= 2.5 || elapsed >= 5.0) {
          phase = 'KITE';
          this.state = 'DECOY_KITE';
        } else {
          const desiredAng = leadAng;
          const delta = HB.Math.angleDelta(ship.body.angle, desiredAng);
          ship.controls.turn = HB.Math.clamp(delta * 3.8 - ship.body.angularVelocity * 0.4, -1, 1);
          ship.controls.thrust = dist > 620 ? 1.0 : dist < 460 ? -0.6 : 0.25;
          ship.controls.boost = dist > 780 && ship.energy > ship.maxEnergy * 0.45;
          fireIfAligned(target, dist, 0.24, 0.42);
          return;
        }
      }

      // Phase 2: KITE — afterburn north toward (-900, -3400) while firing backward like fighter_max_kiter
      const wx = lureX - ship.body.x;
      const wy = lureY - ship.body.y;
      const dWaypoint = Math.hypot(wx, wy);
      const waypointAng = Math.atan2(wy, wx);
      const dFrig = frigate && frigate.alive ? HB.Math.dist(ship.body.x, ship.body.y, frigate.body.x, frigate.body.y) : 0;

      const invD = 1 / dist;
      const closingSpd = (((target.body.vx || 0) - (ship.body.vx || 0)) * (-dx) + ((target.body.vy || 0) - (ship.body.vy || 0)) * (-dy)) * invD;
      const targetIsSouth = target.body.y > ship.body.y + 80;

      let desiredAng = waypointAng;
      let thrust = 1.0;
      let boost = false;

      if (dWaypoint > 240) {
        // If a pursuer is chasing from the south at 560-760m, flip and backpedal-fire while still retreating north
        if (nearest.ship && dist >= 560 && dist <= 760 && targetIsSouth && dFrig > 1100 && closingSpd < 120) {
          desiredAng = leadAng;
          thrust = -1.0;
          boost = false;
        } else {
          desiredAng = waypointAng;
          thrust = 1.0;
          boost = ship.energy > ship.maxEnergy * 0.30;
        }
      } else {
        // Hold near (-900, -3400): kite backpedal if pursuer follows out here
        if (nearest.ship && dist < 560 && closingSpd > -80) {
          desiredAng = Math.atan2(-dy, -dx);
          thrust = 1.0;
          boost = ship.energy > ship.maxEnergy * 0.35;
        } else if (nearest.ship && dist <= 880) {
          desiredAng = leadAng;
          thrust = -0.85;
        } else {
          desiredAng = leadAng;
          thrust = 0;
        }
      }

      const delta = HB.Math.angleDelta(ship.body.angle, desiredAng);
      ship.controls.turn = HB.Math.clamp(delta * 3.8 - ship.body.angularVelocity * 0.4, -1, 1);
      ship.controls.thrust = thrust;
      ship.controls.boost = boost;
      fireIfAligned(target, dist, 0.22, 0.38);
    }
  };
}

function runS3Match(env, cfg) {
  const { HB, game } = env;
  env.reseed(cfg.seed);

  const dt = 1 / 30;
  const maxSteps = Math.round(90 / dt);
  const capTeams = {
    player: Boolean(cfg.defenderCap),
    enemy: false,
    union: false
  };

  HB.Sim.resetWorldForDuel(game, {
    facA: 'treaty',
    facB: 'treaty',
    difficulty: 'veteran',
    preset: 'cruiser_1v1',
    fleetOrder: 'engage',
    setAlerted: true,
    capTeams
  });
  configureCapTeams(game, capTeams);

  const subsystems = getSubsystems(HB);
  const aiFactory = buildAiFactory(HB, 6);

  const frigate = HB.Sim.spawnFleetSide(
    game,
    [{ hull: 'frigate_mk1', preset: 'aegis_line' }],
    {
      team: 'player',
      factionId: 'treaty',
      baseX: -900,
      angle: 0,
      yFixed: 0,
      colors: LEFT_COLORS,
      idPrefix: 'p_frig',
      namePrefix: 'FRIG',
      subsystems,
      setBalancedShieldMode: true,
      aiFactory
    }
  )[0];

  const capFighters = HB.Sim.spawnFleetSide(
    game,
    [
      { hull: 'fighter_mk1', preset: 'assault_striker' },
      { hull: 'fighter_mk1', preset: 'assault_striker' }
    ],
    {
      team: 'player',
      factionId: 'treaty',
      baseX: -500,
      angle: 0,
      ySpacing: 320,
      yJitter: 0,
      colors: LEFT_COLORS,
      idPrefix: 'p_cap',
      namePrefix: 'CAP',
      subsystems,
      aiFactory
    }
  );
  const capAis = game.world.ais.slice(1, 1 + capFighters.length);

  const decoy = HB.Sim.spawnFleetSide(
    game,
    [{ hull: 'fighter_mk1', preset: 'interceptor' }],
    {
      team: 'enemy',
      factionId: 'treaty',
      baseX: -100,
      angle: Math.PI * 0.75,
      yFixed: -520,
      colors: RIGHT_COLORS,
      idPrefix: 'e_decoy',
      namePrefix: 'DECOY',
      subsystems,
      aiFactory: null
    }
  )[0];
  const decoyAI = createDecoyKiterAI(HB, decoy, frigate, capFighters);
  game.world.ais.push(decoyAI);

  const atk1 = HB.Sim.spawnFleetSide(
    game,
    [{ hull: 'fighter_mk1', preset: 'shrapnel_brawler' }],
    {
      team: 'enemy',
      factionId: 'treaty',
      baseX: 350,
      angle: Math.PI,
      yFixed: 380,
      colors: RIGHT_COLORS,
      idPrefix: 'e_atk1',
      namePrefix: 'ATK1',
      subsystems,
      aiFactory
    }
  )[0];

  const atk2 = HB.Sim.spawnFleetSide(
    game,
    [{ hull: 'fighter_mk1', preset: 'shrapnel_brawler' }],
    {
      team: 'enemy',
      factionId: 'treaty',
      baseX: 420,
      angle: Math.PI,
      yFixed: 620,
      colors: RIGHT_COLORS,
      idPrefix: 'e_atk2',
      namePrefix: 'ATK2',
      subsystems,
      aiFactory
    }
  )[0];

  const defenders = [frigate, ...capFighters];
  const attackers = [decoy, atk1, atk2];
  game.world.player = frigate;
  game.world.enemy = atk1;
  game.playerShip = frigate;
  game.enemyShip = atk1;

  const frigPad = Math.max(frigate.body.radius || 254, (frigate.def && frigate.def.shieldRadius) || FRIGATE_SHIELD_RADIUS);

  let capTicks = 0;
  let leashViolationTicks = 0;
  let extremeLureTicks = 0;
  let maxExcursionM = 0;
  let maxDecoyDistM = 0;
  let decoyCrossLeashTime = null;
  let decoyTargetedAfterCross = false;
  let decoyLastTargetedTime = null;
  let clearStreak = 0;
  let decoyBreakOffTimeSec = null;
  let decoyBrokeOffCleanly = false;
  let steps = 0;

  for (let step = 0; step < maxSteps; step++) {
    game._fixedUpdate(dt);
    steps++;
    const simTime = steps * dt;

    if (frigate.alive) {
      let anyTargetingDecoy = false;
      for (let i = 0; i < capFighters.length; i++) {
        const f = capFighters[i];
        if (!f.alive) continue;
        capTicks++;
        const dCenter = HB.Math.dist(f.body.x, f.body.y, frigate.body.x, frigate.body.y);
        const dSurf = Math.max(0, dCenter - frigPad);
        if (dCenter > maxExcursionM) maxExcursionM = dCenter;
        if (dSurf > LEASH_VIOLATION_SURF) leashViolationTicks++;
        if (dCenter >= EXTREME_LURE_CENTER_DIST) extremeLureTicks++;

        const tgt = getEffectiveTarget(game, f, capAis[i], cfg.defenderCap);
        if (tgt && tgt.id === decoy.id) {
          anyTargetingDecoy = true;
        }
      }

      if (decoy.alive) {
        const dDecoyCenter = HB.Math.dist(decoy.body.x, decoy.body.y, frigate.body.x, frigate.body.y);
        const dDecoySurf = Math.max(0, dDecoyCenter - frigPad);
        if (dDecoyCenter > maxDecoyDistM) maxDecoyDistM = dDecoyCenter;

        if (decoyCrossLeashTime === null && dDecoySurf > SURF_LEASH_RADIUS) {
          decoyCrossLeashTime = simTime;
        }
        if (decoyCrossLeashTime !== null && !decoyBrokeOffCleanly) {
          if (anyTargetingDecoy && dDecoySurf > SURF_LEASH_RADIUS) {
            decoyTargetedAfterCross = true;
            decoyLastTargetedTime = simTime;
            clearStreak = 0;
          } else if (decoyTargetedAfterCross) {
            clearStreak++;
            if (clearStreak >= 8) {
              decoyBrokeOffCleanly = true;
              decoyBreakOffTimeSec = Math.max(0, (decoyLastTargetedTime || simTime) - decoyCrossLeashTime);
            }
          }
        }
      }
    }

    if (countAlive(defenders) === 0 || countAlive(attackers) === 0) break;
  }

  // If CAP fighters chased the decoy past the leash and never broke off while it lived, record full chase duration
  if (decoyCrossLeashTime !== null && decoyTargetedAfterCross && !decoyBrokeOffCleanly) {
    decoyBreakOffTimeSec = Math.max(0, (decoyLastTargetedTime || steps * dt) - decoyCrossLeashTime);
  }

  return {
    winner: resolveWinner(defenders, attackers),
    frigateAlive: Boolean(frigate.alive),
    frigateHullPct: frigate.alive ? (Math.max(0, frigate.hull) / Math.max(1, frigate.maxHull)) * 100 : 0,
    capTicks,
    leashViolationTicks,
    extremeLureTicks,
    maxExcursionM,
    hitExtremeLure: maxExcursionM >= EXTREME_LURE_CENTER_DIST,
    maxDecoyDistM,
    decoyBreakOffTimeSec,
    duration: steps * dt
  };
}

function summarizeS3(results, label) {
  const n = results.length;
  let frigSurv = 0;
  let totalCapTicks = 0;
  let totalViolTicks = 0;
  let totalExtremeTicks = 0;
  let runsHitExtreme = 0;
  let peakExcursionM = 0;
  const maxExcursions = [];
  const breakOffs = [];
  const hullPcts = [];
  const decoyDists = [];

  for (let i = 0; i < n; i++) {
    const r = results[i];
    if (r.frigateAlive) frigSurv++;
    totalCapTicks += r.capTicks;
    totalViolTicks += r.leashViolationTicks;
    totalExtremeTicks += r.extremeLureTicks;
    if (r.hitExtremeLure) runsHitExtreme++;
    if (r.maxExcursionM > peakExcursionM) peakExcursionM = r.maxExcursionM;
    maxExcursions.push(r.maxExcursionM);
    hullPcts.push(r.frigateHullPct);
    decoyDists.push(r.maxDecoyDistM);
    if (r.decoyBreakOffTimeSec !== null) breakOffs.push(r.decoyBreakOffTimeSec);
  }

  return {
    label,
    runs: n,
    leashViolationPct: pct(totalViolTicks, totalCapTicks),
    extremeLureTickPct: pct(totalExtremeTicks, totalCapTicks),
    extremeLureRunPct: pct(runsHitExtreme, n),
    peakExcursionM,
    meanMaxExcursionM: avg(maxExcursions),
    meanDecoyMaxDistM: avg(decoyDists),
    meanBreakOffSec: breakOffs.length > 0 ? avg(breakOffs) : null,
    breakOffSamples: breakOffs.length,
    frigateSurvivalPct: pct(frigSurv, n),
    meanFrigateHullPct: avg(hullPcts)
  };
}

function runScenario3(env, opts, mode) {
  const runs = opts.runsOverride || (opts.quick ? 6 : 16);
  const baseSeed = opts.seedOverride !== null ? opts.seedOverride + 2000 : 6201;

  if (!mode.capActive) {
    const res = [];
    for (let i = 0; i < runs; i++) {
      res.push(runS3Match(env, { seed: baseSeed + i, defenderCap: false }));
    }
    return { baseline: summarizeS3(res, 'Baseline (CAP OFF)') };
  }

  const capOnRes = [];
  const capOffRes = [];
  for (let i = 0; i < runs; i++) {
    const seed = baseSeed + i;
    capOnRes.push(runS3Match(env, { seed, defenderCap: true }));
    capOffRes.push(runS3Match(env, { seed, defenderCap: false }));
  }

  return {
    capOn: summarizeS3(capOnRes, 'Defender CAP ON'),
    capOff: summarizeS3(capOffRes, 'Defender CAP OFF')
  };
}

// ============================================================================
// SCENARIO 4: 1v1 Fighter Regression & Neural Handoff
// ============================================================================
function runS4Match(env, cfg) {
  const { HB, game } = env;
  env.reseed(cfg.seed);

  const dt = 1 / 30;
  const maxSteps = Math.round(75 / dt);
  const swap = cfg.runIndex % 2 === 1;
  const teamAName = swap ? 'enemy' : 'player';
  const capTeams = cfg.capEnabled
    ? { player: teamAName === 'player', enemy: teamAName === 'enemy', union: false }
    : { player: false, enemy: false, union: false };

  HB.Sim.resetWorldForDuel(game, {
    facA: 'treaty',
    facB: 'treaty',
    difficulty: cfg.skillLevel >= 8 ? 'ace' : 'veteran',
    preset: 'fighter_1v1',
    fleetOrder: 'engage',
    setAlerted: true,
    capTeams
  });
  configureCapTeams(game, capTeams);

  const subsystems = getSubsystems(HB);
  const aiFactory = buildAiFactory(HB, cfg.skillLevel);
  const spec = [{ hull: 'fighter_mk1', preset: cfg.preset }];

  const left = HB.Sim.spawnFleetSide(game, spec, {
    team: 'player',
    factionId: 'treaty',
    baseX: -520,
    angle: 0,
    yFixed: 0,
    colors: LEFT_COLORS,
    idPrefix: 'l',
    namePrefix: 'L',
    subsystems,
    aiFactory
  });
  const leftAi = game.world.ais[0];

  const right = HB.Sim.spawnFleetSide(game, spec, {
    team: 'enemy',
    factionId: 'treaty',
    baseX: 520,
    angle: Math.PI,
    yFixed: 0,
    colors: RIGHT_COLORS,
    idPrefix: 'r',
    namePrefix: 'R',
    subsystems,
    aiFactory
  });
  const rightAi = game.world.ais[1];

  game.world.player = left[0];
  game.world.enemy = right[0];
  game.playerShip = left[0];
  game.enemyShip = right[0];

  const shipA = swap ? right[0] : left[0];
  const shipB = swap ? left[0] : right[0];
  const aiA = swap ? rightAi : leftAi;
  const aiB = swap ? leftAi : rightAi;

  const neuralA = Boolean(aiA && aiA.isNeural);
  const neuralB = Boolean(aiB && aiB.isNeural);
  let capInterferenceTicks = 0;
  let steps = 0;

  for (let step = 0; step < maxSteps; step++) {
    game._fixedUpdate(dt);
    steps++;

    if (cfg.capEnabled) {
      const dir = getDirective(game, shipA);
      if (dir && (dir.posture !== 'NONE' || (dir.stationWeight || 0) !== 0)) {
        capInterferenceTicks++;
      }
    }

    if (!shipA.alive || !shipB.alive) break;
  }

  return {
    winner: resolveWinner([shipA], [shipB]),
    neuralA,
    neuralB,
    capInterferenceTicks,
    duration: steps * dt
  };
}

function runScenario4(env, opts, mode) {
  const totalRuns = Math.max(2, opts.runsOverride || (opts.quick ? 6 : 20));
  const vetRuns = Math.floor(totalRuns / 2);
  const aceRuns = totalRuns - vetRuns;
  const baseSeed = opts.seedOverride !== null ? opts.seedOverride + 3000 : 7201;
  const presets = ['assault_striker', 'shrapnel_brawler'];

  let winsA = 0;
  let winsB = 0;
  let draws = 0;
  let vetWinsA = 0;
  let aceWinsA = 0;
  let aceNeuralTrue = 0;
  let aceNeuralTotal = 0;
  let capInterferenceTicks = 0;

  for (let i = 0; i < vetRuns; i++) {
    const r = runS4Match(env, {
      seed: baseSeed + i,
      runIndex: i,
      skillLevel: 6,
      preset: presets[i % presets.length],
      capEnabled: mode.capActive
    });
    if (r.winner === 'A') {
      winsA++;
      vetWinsA++;
    } else if (r.winner === 'B') winsB++;
    else draws++;
    capInterferenceTicks += r.capInterferenceTicks;
  }

  for (let i = 0; i < aceRuns; i++) {
    const r = runS4Match(env, {
      seed: baseSeed + 50 + i,
      runIndex: i,
      skillLevel: 10,
      preset: presets[i % presets.length],
      capEnabled: mode.capActive
    });
    if (r.winner === 'A') {
      winsA++;
      aceWinsA++;
    } else if (r.winner === 'B') winsB++;
    else draws++;
    if (r.neuralA) aceNeuralTrue++;
    if (r.neuralB) aceNeuralTrue++;
    aceNeuralTotal += 2;
    capInterferenceTicks += r.capInterferenceTicks;
  }

  const ci = wilsonCI(winsA, totalRuns);
  return {
    runs: totalRuns,
    vetRuns,
    aceRuns,
    winsA,
    winsB,
    draws,
    winRatePct: ci.pct,
    wilsonLo: ci.lo,
    wilsonHi: ci.hi,
    vetWinPct: pct(vetWinsA, vetRuns),
    aceWinPct: pct(aceWinsA, aceRuns),
    aceNeuralTrue,
    aceNeuralTotal,
    aceNeuralAllTrue: aceNeuralTotal > 0 && aceNeuralTrue === aceNeuralTotal,
    capInterferenceTicks
  };
}

// ============================================================================
// CHECK 5: Sensor & Cloak Privacy
// ============================================================================
function runCheck5Privacy(env, mode) {
  const { HB, game } = env;
  env.reseed(9201);

  const dt = 1 / 60;
  const ticks = 30;
  const capTeams = mode.capActive
    ? { player: true, enemy: true, union: false }
    : { player: false, enemy: false, union: false };

  HB.Sim.resetWorldForDuel(game, {
    facA: 'treaty',
    facB: 'treaty',
    difficulty: 'veteran',
    preset: 'cruiser_1v1',
    fleetOrder: 'engage',
    setAlerted: true,
    capTeams
  });
  configureCapTeams(game, capTeams);

  const subsystems = getSubsystems(HB);
  const aiFactory = buildAiFactory(HB, 6);

  const capPair = HB.Sim.spawnFleetSide(
    game,
    [
      { hull: 'fighter_mk1', preset: 'assault_striker' },
      { hull: 'fighter_mk1', preset: 'assault_striker' }
    ],
    {
      team: 'player',
      factionId: 'treaty',
      baseX: -200,
      angle: 0,
      ySpacing: 200,
      yJitter: 0,
      colors: LEFT_COLORS,
      idPrefix: 'p_priv',
      namePrefix: 'PRIV',
      subsystems,
      aiFactory
    }
  );
  const capAis = game.world.ais.slice(0, capPair.length);

  // Cloaked enemy Destroyer inside 600m (560m away) using production engageCloak()
  const cloakedDest = HB.Sim.spawnFleetSide(
    game,
    [{ hull: 'destroyer_mk1', preset: 'pincer_hunter' }],
    {
      team: 'enemy',
      factionId: 'treaty',
      baseX: 360,
      angle: Math.PI,
      yFixed: 0,
      colors: RIGHT_COLORS,
      idPrefix: 'e_cloak',
      namePrefix: 'CLOAK',
      subsystems,
      aiFactory: null
    }
  )[0];
  const cloakSlot = typeof cloakedDest.getCloakSlot === 'function' ? cloakedDest.getCloakSlot() : null;
  if (cloakSlot && typeof cloakedDest.engageCloak === 'function') {
    cloakedDest.engageCloak(cloakSlot);
  } else {
    cloakedDest.cloaked = true;
    cloakedDest.cloakTimer = 6.5;
    cloakedDest.cloakMaxDuration = 6.5;
    cloakedDest.cloakRevealTimer = 0;
  }

  // Undetected enemy Fighter inside 600m (~583m away, > 550m visual threshold with low sensorDetectRange)
  const hiddenFighter = HB.Sim.spawnFleetSide(
    game,
    [{ hull: 'fighter_mk1', preset: 'assault_striker' }],
    {
      team: 'enemy',
      factionId: 'treaty',
      baseX: 380,
      angle: Math.PI,
      yFixed: 60,
      colors: RIGHT_COLORS,
      idPrefix: 'e_hidden',
      namePrefix: 'HIDDEN',
      subsystems,
      aiFactory: null
    }
  )[0];
  hiddenFighter.sensorDetectRange = 100;
  hiddenFighter.detectedByPlayer = false;

  game.world.player = capPair[0];
  game.world.enemy = cloakedDest;
  game.playerShip = capPair[0];
  game.enemyShip = cloakedDest;

  let cloakLeaks = 0;
  let undetectedLeaks = 0;
  let cloakHeldTicks = 0;
  let hiddenHeldTicks = 0;

  for (let t = 0; t < ticks; t++) {
    // Keep test targets stationary inside 600m and maintain cloaked/cold signature across the 0.5s window
    cloakedDest.energy = cloakedDest.maxEnergy;
    cloakedDest.body.x = 360;
    cloakedDest.body.y = 0;
    cloakedDest.body.vx = 0;
    cloakedDest.body.vy = 0;
    hiddenFighter.sensorDetectRange = 100;
    hiddenFighter.body.x = 380;
    hiddenFighter.body.y = 60;
    hiddenFighter.body.vx = 0;
    hiddenFighter.body.vy = 0;
    capPair[0].body.x = -200;
    capPair[0].body.y = -100;
    capPair[0].body.vx = 0;
    capPair[0].body.vy = 0;
    capPair[1].body.x = -200;
    capPair[1].body.y = 100;
    capPair[1].body.vx = 0;
    capPair[1].body.vy = 0;

    game._fixedUpdate(dt);

    if (cloakedDest.isCloakedFrom('player')) cloakHeldTicks++;
    if (hiddenFighter.detectedByPlayer === false) hiddenHeldTicks++;

    const fc = game.world.fleetCoordinator;
    if (fc && fc.directors && fc.directors.player && Array.isArray(fc.directors.player._hostiles)) {
      const hostiles = fc.directors.player._hostiles;
      for (let i = 0; i < hostiles.length; i++) {
        if (hostiles[i] === cloakedDest) cloakLeaks++;
        if (hostiles[i] === hiddenFighter) undetectedLeaks++;
      }
    }

    for (let i = 0; i < capPair.length; i++) {
      const dir = getDirective(game, capPair[i]);
      if (dir) {
        if (dir.assignedTarget === cloakedDest || dir.peelTarget === cloakedDest) cloakLeaks++;
        if (dir.assignedTarget === hiddenFighter || dir.peelTarget === hiddenFighter) undetectedLeaks++;
      }
      const ai = capAis[i];
      const aiTgt = (ai && ai.currentTarget) || (ai && ai.helper && ai.helper.currentTarget) || null;
      if (aiTgt === cloakedDest) cloakLeaks++;
      if (aiTgt === hiddenFighter) undetectedLeaks++;
    }
  }

  return {
    ticks,
    cloakLeaks,
    undetectedLeaks,
    totalLeaks: cloakLeaks + undetectedLeaks,
    setupValid: cloakHeldTicks === ticks && hiddenHeldTicks === ticks,
    cloakHeldTicks,
    hiddenHeldTicks,
    checkedFleetDirector: Boolean(game.world.fleetCoordinator)
  };
}

// ============================================================================
// CHECK 6: Bit-Identical Determinism (sandbox vs global at tick 1,800)
// ============================================================================
function runDeterminismSnapshot(env, ticks, capActive) {
  const { HB, game } = env;
  env.reseed(1337);

  const dt = 1 / 60;
  const capTeams = capActive
    ? { player: true, enemy: true, union: false }
    : { player: false, enemy: false, union: false };

  HB.Sim.resetWorldForDuel(game, {
    facA: 'treaty',
    facB: 'treaty',
    difficulty: 'veteran',
    preset: 'cruiser_1v1',
    fleetOrder: 'engage',
    setAlerted: true,
    capTeams
  });
  configureCapTeams(game, capTeams);

  const subsystems = getSubsystems(HB);
  const aiFactory = buildAiFactory(HB, 6);

  const frigate = HB.Sim.spawnFleetSide(
    game,
    [{ hull: 'frigate_mk1', preset: 'aegis_line' }],
    {
      team: 'player',
      factionId: 'treaty',
      baseX: -1100,
      angle: 0,
      yFixed: 0,
      colors: LEFT_COLORS,
      idPrefix: 'p_frig',
      namePrefix: 'FRIG',
      subsystems,
      setBalancedShieldMode: true,
      aiFactory
    }
  )[0];

  HB.Sim.spawnFleetSide(
    game,
    [
      { hull: 'fighter_mk1', preset: 'assault_striker' },
      { hull: 'fighter_mk1', preset: 'assault_striker' }
    ],
    {
      team: 'player',
      factionId: 'treaty',
      baseX: -750,
      angle: 0,
      ySpacing: 360,
      yJitter: 0,
      colors: LEFT_COLORS,
      idPrefix: 'p_cap',
      namePrefix: 'CAP',
      subsystems,
      aiFactory
    }
  );

  const atk = HB.Sim.spawnFleetSide(
    game,
    [
      { hull: 'fighter_mk1', preset: 'assault_striker' },
      { hull: 'fighter_mk1', preset: 'assault_striker' },
      { hull: 'fighter_mk1', preset: 'shrapnel_brawler' },
      { hull: 'fighter_mk1', preset: 'shrapnel_brawler' }
    ],
    {
      team: 'enemy',
      factionId: 'treaty',
      baseX: 1100,
      angle: Math.PI,
      ySpacing: 200,
      yJitter: 40,
      colors: RIGHT_COLORS,
      idPrefix: 'e_raid',
      namePrefix: 'RAID',
      subsystems,
      aiFactory
    }
  );

  game.world.player = frigate;
  game.world.enemy = atk[0];
  game.playerShip = frigate;
  game.enemyShip = atk[0];

  for (let t = 0; t < ticks; t++) {
    game._fixedUpdate(dt);
  }

  return game.world.ships.map((sh) => {
    const dir = getDirective(game, sh);
    return {
      id: sh.id,
      alive: sh.alive,
      x: sh.body.x,
      y: sh.body.y,
      vx: sh.body.vx,
      vy: sh.body.vy,
      angle: sh.body.angle,
      hull: sh.hull,
      posture: dir ? dir.posture : null,
      elementId: dir ? dir.elementId : null,
      assignedTargetId: dir && dir.assignedTarget ? dir.assignedTarget.id : null
    };
  });
}

function runCheck6Determinism(envGlobal, scriptSources, opts, mode) {
  const ticks = opts.quick ? 600 : 1800;
  const envSandbox = createEnv(scriptSources, 1337, 'sandbox');

  const snapGlobal = runDeterminismSnapshot(envGlobal, ticks, mode.capActive);
  const snapSandbox = runDeterminismSnapshot(envSandbox, ticks, mode.capActive);

  let mismatches = 0;
  let firstMismatch = null;
  const fields = ['id', 'alive', 'x', 'y', 'vx', 'vy', 'angle', 'hull', 'posture', 'elementId', 'assignedTargetId'];

  if (snapGlobal.length !== snapSandbox.length) {
    mismatches++;
    firstMismatch = `ship count global=${snapGlobal.length} vs sandbox=${snapSandbox.length}`;
  } else {
    for (let i = 0; i < snapGlobal.length; i++) {
      const a = snapGlobal[i];
      const b = snapSandbox[i];
      for (let f = 0; f < fields.length; f++) {
        const key = fields[f];
        if (a[key] !== b[key]) {
          mismatches++;
          if (!firstMismatch) {
            firstMismatch = `${a.id}.${key}: global=${a[key]} vs sandbox=${b[key]}`;
          }
        }
      }
    }
  }

  return {
    ticks,
    shipCount: snapGlobal.length,
    mismatches,
    bitIdentical: mismatches === 0,
    firstMismatch
  };
}

// ============================================================================
// CHECK 7: 20-Ship 60 Hz Tick Latency Micro-Benchmark
// ============================================================================
function runCheck7Perf(env, opts, mode) {
  const { HB, game } = env;
  const seed = opts.seedOverride !== null ? opts.seedOverride + 4000 : 8201;
  env.reseed(seed);

  const dt = 1 / 60;
  const warmupTicks = 60;
  const timedTicks = opts.quick ? 600 : 1800;
  const capTeams = mode.capActive
    ? { player: true, enemy: true, union: false }
    : { player: false, enemy: false, union: false };

  HB.Sim.resetWorldForDuel(game, {
    facA: 'treaty',
    facB: 'treaty',
    difficulty: 'veteran',
    preset: 'cruiser_1v1',
    fleetOrder: 'engage',
    setAlerted: true,
    capTeams
  });
  configureCapTeams(game, capTeams);

  const subsystems = getSubsystems(HB);
  const aiFactory = buildAiFactory(HB, 6);

  const pFrigs = HB.Sim.spawnFleetSide(
    game,
    [
      { hull: 'frigate_mk1', preset: 'aegis_line' },
      { hull: 'frigate_mk1', preset: 'aegis_line' }
    ],
    {
      team: 'player',
      factionId: 'treaty',
      baseX: -1200,
      angle: 0,
      ySpacing: 520,
      yJitter: 0,
      colors: LEFT_COLORS,
      idPrefix: 'p_f',
      namePrefix: 'PF',
      subsystems,
      setBalancedShieldMode: true,
      aiFactory
    }
  );
  HB.Sim.spawnFleetSide(
    game,
    Array.from({ length: 8 }, (_, idx) => ({
      hull: 'fighter_mk1',
      preset: idx % 2 === 0 ? 'assault_striker' : 'interceptor'
    })),
    {
      team: 'player',
      factionId: 'treaty',
      baseX: -850,
      angle: 0,
      ySpacing: 170,
      yJitter: 30,
      colors: LEFT_COLORS,
      idPrefix: 'p_c',
      namePrefix: 'PC',
      subsystems,
      aiFactory
    }
  );

  const eFrigs = HB.Sim.spawnFleetSide(
    game,
    [
      { hull: 'frigate_mk1', preset: 'aegis_line' },
      { hull: 'frigate_mk1', preset: 'aegis_line' }
    ],
    {
      team: 'enemy',
      factionId: 'treaty',
      baseX: 1200,
      angle: Math.PI,
      ySpacing: 520,
      yJitter: 0,
      colors: RIGHT_COLORS,
      idPrefix: 'e_f',
      namePrefix: 'EF',
      subsystems,
      setBalancedShieldMode: true,
      aiFactory
    }
  );
  HB.Sim.spawnFleetSide(
    game,
    Array.from({ length: 8 }, (_, idx) => ({
      hull: 'fighter_mk1',
      preset: idx % 2 === 0 ? 'assault_striker' : 'shrapnel_brawler'
    })),
    {
      team: 'enemy',
      factionId: 'treaty',
      baseX: 850,
      angle: Math.PI,
      ySpacing: 170,
      yJitter: 30,
      colors: RIGHT_COLORS,
      idPrefix: 'e_c',
      namePrefix: 'EC',
      subsystems,
      aiFactory
    }
  );

  game.world.player = pFrigs[0];
  game.world.enemy = eFrigs[0];
  game.playerShip = pFrigs[0];
  game.enemyShip = eFrigs[0];

  // Low-overhead timing instrumentation for FleetCoordinator + full world.ais loop
  let tickFleetMs = 0;
  let tickAiLoopMs = 0;
  let aiLoopStart = 0;

  const fc = game.world.fleetCoordinator;
  const origFcUpdate = fc && typeof fc.update === 'function' ? fc.update : null;
  if (fc && origFcUpdate) {
    fc.update = function (uDt, uWorld, uFleetCtx) {
      const t0 = performance.now();
      const r = origFcUpdate.call(fc, uDt, uWorld, uFleetCtx);
      tickFleetMs += performance.now() - t0;
      return r;
    };
  }

  const ais = game.world.ais;
  const firstAi = ais.length > 0 ? ais[0] : null;
  const lastAi = ais.length > 1 ? ais[ais.length - 1] : null;
  const origFirst = firstAi ? firstAi.update : null;
  const origLast = lastAi ? lastAi.update : null;
  if (ais.length === 1 && firstAi && origFirst) {
    firstAi.update = function (uDt, uShips, uProj, uAst, uConvoy, uPlanets, uFleetCtx) {
      const t0 = performance.now();
      const r = origFirst.call(firstAi, uDt, uShips, uProj, uAst, uConvoy, uPlanets, uFleetCtx);
      tickAiLoopMs = performance.now() - t0;
      return r;
    };
  } else if (ais.length > 1 && firstAi && lastAi && origFirst && origLast) {
    firstAi.update = function (uDt, uShips, uProj, uAst, uConvoy, uPlanets, uFleetCtx) {
      aiLoopStart = performance.now();
      return origFirst.call(firstAi, uDt, uShips, uProj, uAst, uConvoy, uPlanets, uFleetCtx);
    };
    lastAi.update = function (uDt, uShips, uProj, uAst, uConvoy, uPlanets, uFleetCtx) {
      const r = origLast.call(lastAi, uDt, uShips, uProj, uAst, uConvoy, uPlanets, uFleetCtx);
      tickAiLoopMs = performance.now() - aiLoopStart;
      return r;
    };
  }

  for (let i = 0; i < warmupTicks; i++) {
    tickFleetMs = 0;
    tickAiLoopMs = 0;
    game._fixedUpdate(dt);
  }

  const fleetSamples = new Float64Array(timedTicks);
  const aiSamples = new Float64Array(timedTicks);
  const totalAiSamples = new Float64Array(timedTicks);
  const fullTickSamples = new Float64Array(timedTicks);

  for (let i = 0; i < timedTicks; i++) {
    tickFleetMs = 0;
    tickAiLoopMs = 0;
    const t0 = performance.now();
    game._fixedUpdate(dt);
    const fullMs = performance.now() - t0;
    fleetSamples[i] = tickFleetMs;
    aiSamples[i] = tickAiLoopMs;
    totalAiSamples[i] = tickFleetMs + tickAiLoopMs;
    fullTickSamples[i] = fullMs;
  }

  // Restore original methods cleanly
  if (fc && origFcUpdate) fc.update = origFcUpdate;
  if (firstAi && origFirst) firstAi.update = origFirst;
  if (lastAi && origLast) lastAi.update = origLast;

  return {
    shipCount: game.world.ships.length,
    aliveAtEnd: countAlive(game.world.ships),
    ticks: timedTicks,
    hasFleetCoordinator: Boolean(fc),
    totalAiMeanMs: meanFloat(totalAiSamples),
    totalAiP95Ms: percentile(totalAiSamples, 95),
    totalAiP99Ms: percentile(totalAiSamples, 99),
    fleetMeanMs: meanFloat(fleetSamples),
    fleetP99Ms: percentile(fleetSamples, 99),
    aiLoopMeanMs: meanFloat(aiSamples),
    aiLoopP99Ms: percentile(aiSamples, 99),
    fullTickMeanMs: meanFloat(fullTickSamples),
    fullTickP99Ms: percentile(fullTickSamples, 99)
  };
}

// ============================================================================
// GATE EVALUATION & FORMATTED REPORTING
// ============================================================================
function evaluateGates(report, mode) {
  const gates = [];
  const capActive = mode.capActive;

  if (report.s1) {
    const v = report.s1.veteran;
    gates.push({
      id: 'G1',
      scenario: 'S1 4v4',
      metric: 'Win Rate (CAP ON vs OFF)',
      value: `${fmtNum(v.winRatePct, 1)}% [${fmtNum(v.wilsonLo, 1)}–${fmtNum(v.wilsonHi, 1)}%]`,
      criterion: '>= 60.0%',
      status: !capActive ? 'BASELINE' : v.winRatePct >= 60.0 ? 'PASS' : 'FAIL'
    });
    gates.push({
      id: 'G2',
      scenario: 'S1 4v4',
      metric: 'Anti-Dogpile Compliance',
      value: `${fmtNum(v.antiDogpilePct, 1)}%`,
      criterion: '>= 90.0%',
      status: !capActive ? 'BASELINE' : v.antiDogpilePct >= 90.0 ? 'PASS' : 'FAIL'
    });
    const latStr = v.meanPeelLatencySec !== null ? `${fmtNum(v.meanPeelLatencySec, 2)}s` : 'N/A';
    const g3Pass = v.peelsPerMatch >= 1.0 && (v.meanPeelLatencySec === null || v.meanPeelLatencySec <= 0.50);
    gates.push({
      id: 'G3',
      scenario: 'S1 4v4',
      metric: 'Clear-My-Six Peels / Latency',
      value: `${fmtNum(v.peelsPerMatch, 2)}/m · ${latStr}`,
      criterion: '>= 1.0/m & <= 0.50s',
      status: !capActive ? 'BASELINE' : g3Pass ? 'PASS' : 'FAIL'
    });
    gates.push({
      id: 'G4',
      scenario: 'S1 4v4',
      metric: '2-Ship First-Contact Spread',
      value: v.meanContactSpreadSec !== null ? `${fmtNum(v.meanContactSpreadSec, 2)}s` : 'N/A',
      criterion: '<= 1.50s',
      status: !capActive
        ? 'BASELINE'
        : v.meanContactSpreadSec !== null && v.meanContactSpreadSec <= 1.50
          ? 'PASS'
          : 'FAIL'
    });
  }

  if (report.s2) {
    if (!capActive) {
      const b = report.s2.baseline;
      gates.push({
        id: 'G5',
        scenario: 'S2 Frig+2F',
        metric: 'Frigate Survival / Hull%',
        value: `${fmtNum(b.frigateSurvivalPct, 1)}% / ${fmtNum(b.meanFrigateHullPct, 1)}%`,
        criterion: 'Surv >= OFF+10pp (or >=85%) & Hull >= OFF+8%',
        status: 'BASELINE'
      });
    } else {
      const on = report.s2.capOn;
      const off = report.s2.capOff;
      const survDelta = on.frigateSurvivalPct - off.frigateSurvivalPct;
      const hullDelta = on.meanFrigateHullPct - off.meanFrigateHullPct;
      const g5Pass = (survDelta >= 10.0 || on.frigateSurvivalPct >= 85.0) && hullDelta >= 8.0;
      gates.push({
        id: 'G5',
        scenario: 'S2 Frig+2F',
        metric: 'Frigate Survival / Hull% Lift',
        value: `${fmtNum(on.frigateSurvivalPct, 1)}% (${survDelta >= 0 ? '+' : ''}${fmtNum(survDelta, 1)}pp) / ${fmtNum(on.meanFrigateHullPct, 1)}% (${hullDelta >= 0 ? '+' : ''}${fmtNum(hullDelta, 1)}%)`,
        criterion: 'Surv >= OFF+10pp (or >=85%) & Hull >= OFF+8%',
        status: g5Pass ? 'PASS' : 'FAIL'
      });
    }
  }

  if (report.s3) {
    const cur = capActive ? report.s3.capOn : report.s3.baseline;
    const off = capActive ? report.s3.capOff : null;
    const g6Pass = cur.leashViolationPct <= 3.0 && cur.peakExcursionM < EXTREME_LURE_CENTER_DIST;
    gates.push({
      id: 'G6',
      scenario: 'S3 AntiKite',
      metric: 'Leash Viol% / Peak Excursion',
      value: `${fmtNum(cur.leashViolationPct, 2)}% / ${fmtNum(cur.peakExcursionM, 0)}m`,
      criterion: '<= 3.0% & peak < 2000m',
      status: !capActive ? 'BASELINE' : g6Pass ? 'PASS' : 'FAIL'
    });

    const breakStr = cur.meanBreakOffSec !== null ? `${fmtNum(cur.meanBreakOffSec, 2)}s` : 'N/A';
    const g7Pass =
      capActive &&
      (cur.meanBreakOffSec === null || cur.meanBreakOffSec <= 3.0) &&
      cur.frigateSurvivalPct >= 85.0 &&
      (!off || cur.frigateSurvivalPct >= off.frigateSurvivalPct + 15.0 || off.frigateSurvivalPct >= 70.0);
    gates.push({
      id: 'G7',
      scenario: 'S3 AntiKite',
      metric: 'Break-Off / Frigate Survival',
      value: `${breakStr} / ${fmtNum(cur.frigateSurvivalPct, 1)}%`,
      criterion: '<= 3.0s & Surv >= 85%',
      status: !capActive ? 'BASELINE' : g7Pass ? 'PASS' : 'FAIL'
    });
  }

  if (report.s4) {
    const s4 = report.s4;
    const symPass = s4.winRatePct >= 45.0 - 1e-9 && s4.winRatePct <= 55.0 + 1e-9;
    const g8Pass =
      s4.aceNeuralAllTrue &&
      s4.capInterferenceTicks === 0 &&
      (capActive ? symPass : true);
    gates.push({
      id: 'G8',
      scenario: 'S4 1v1',
      metric: '1v1 Win% / Neural Ace / CAP Idle',
      value: `${fmtNum(s4.winRatePct, 1)}% · Neural ${s4.aceNeuralTrue}/${s4.aceNeuralTotal} · CAP=${s4.capInterferenceTicks}`,
      criterion: '45-55% & Neural 100% & CAP=0',
      status: capActive ? (g8Pass ? 'PASS' : 'FAIL') : s4.aceNeuralAllTrue ? 'BASELINE' : 'FAIL'
    });
  }

  if (report.privacy) {
    const p = report.privacy;
    const pass = p.setupValid && p.totalLeaks === 0;
    gates.push({
      id: 'G9',
      scenario: 'Chk5 Privacy',
      metric: 'Cloak / Undetected Leaks',
      value: `${p.cloakLeaks} cloak / ${p.undetectedLeaks} hidden`,
      criterion: '0 leaks (setup valid)',
      status: pass ? 'PASS' : 'FAIL'
    });
  }

  if (report.det) {
    const d = report.det;
    gates.push({
      id: 'G10',
      scenario: 'Chk6 Determ',
      metric: `sandbox === global (t=${d.ticks})`,
      value: d.bitIdentical ? '0 mismatches (100% ===)' : `${d.mismatches} mismatches (${d.firstMismatch})`,
      criterion: '100% bit-identical (===)',
      status: d.bitIdentical ? 'PASS' : 'FAIL'
    });
  }

  if (report.perf) {
    const pf = report.perf;
    const aiPass = pf.totalAiMeanMs < 0.50 && pf.totalAiP99Ms < 0.80;
    const fcPass = !pf.hasFleetCoordinator || pf.fleetMeanMs < 0.08;
    gates.push({
      id: 'G11',
      scenario: 'Chk7 Perf20',
      metric: '20-Ship 60Hz AI Tick Latency',
      value: `mean ${fmtNum(pf.totalAiMeanMs, 3)}ms · P99 ${fmtNum(pf.totalAiP99Ms, 3)}ms (FC ${fmtNum(pf.fleetMeanMs, 3)}ms)`,
      criterion: 'mean <0.50ms, P99 <0.80ms, FC <0.08ms',
      status: !capActive ? 'BASELINE' : aiPass && fcPass ? 'PASS' : 'FAIL'
    });
  }

  return gates;
}

function padRight(str, width) {
  const s = String(str);
  return s.length >= width ? s : s + ' '.repeat(width - s.length);
}

function printHumanReport(report, gates, mode, elapsedSec) {
  const line = '='.repeat(94);
  const dash = '-'.repeat(94);
  console.log(line);
  console.log('BITTER ORBIT — FIGHTER CAP BENCHMARK & INVARIANT SUITE (tools/balance/cap_bench.js)');
  console.log(`Mode: ${mode.label}   |   Node: ${process.version}   |   Elapsed: ${fmtNum(elapsedSec, 2)}s`);
  console.log(line);

  if (report.s1) {
    console.log('\n[S1] 4v4 Fighters (Side-Swapped Mirror)');
    const blocks = [report.s1.veteran];
    if (report.s1.ace) blocks.push(report.s1.ace);
    for (const b of blocks) {
      const latStr = b.meanPeelLatencySec !== null ? `${fmtNum(b.meanPeelLatencySec, 2)}s` : 'N/A';
      const sprStr = b.meanContactSpreadSec !== null ? `${fmtNum(b.meanContactSpreadSec, 2)}s` : 'N/A';
      console.log(
        `  ${padRight(b.label, 19)} N=${b.runs}  W/L/D=${b.winsA}/${b.winsB}/${b.draws}  ` +
          `Win=${fmtNum(b.winRatePct, 1)}% [95% CI ${fmtNum(b.wilsonLo, 1)}–${fmtNum(b.wilsonHi, 1)}%]  ` +
          `Surv=${fmtNum(b.meanSurvivorsA, 2)}/4  Hull=${fmtNum(b.meanHullPctA, 1)}%  Dur=${fmtNum(b.meanDurationSec, 1)}s`
      );
      console.log(
        `    Anti-Dogpile=${fmtNum(b.antiDogpilePct, 1)}% (${b.antiDogpileSamples} 4Hz samples)  ` +
          `Peels=${fmtNum(b.peelsPerMatch, 2)}/match (lat=${latStr}, tailThreats=${fmtNum(b.tailThreatsPerMatch, 1)}/m)  ` +
          `ContactSpread=${sprStr}`
      );
    }
  }

  if (report.s2) {
    console.log('\n[S2] 1 Frigate + 2 Fighters vs 4 Fighters (Defensive CAP Screen)');
    const rows = mode.capActive
      ? [report.s2.capOn, report.s2.capOff, report.s2.bothCap].filter(Boolean)
      : [report.s2.baseline];
    for (const r of rows) {
      console.log(
        `  ${padRight(r.label, 20)} N=${r.runs}  FrigSurv=${fmtNum(r.frigateSurvivalPct, 1)}%  ` +
          `FrigHull=${fmtNum(r.meanFrigateHullPct, 1)}%  DefWin=${fmtNum(r.defenderWinPct, 1)}% ` +
          `[${fmtNum(r.defenderWinLo, 1)}–${fmtNum(r.defenderWinHi, 1)}%]  ` +
          `Clear=${fmtNum(r.meanClearanceM, 0)}m  Pre500(K/E)=${fmtNum(r.meanKilledBefore500, 2)}/${fmtNum(r.meanEngagedBefore500, 2)}`
      );
    }
  }

  if (report.s3) {
    console.log('\n[S3] Anti-Kite Leash (1 Frigate + 2 Fighters vs 1 Decoy Kiter + 2 Attackers)');
    const rows = mode.capActive ? [report.s3.capOn, report.s3.capOff] : [report.s3.baseline];
    for (const r of rows) {
      const brkStr = r.meanBreakOffSec !== null ? `${fmtNum(r.meanBreakOffSec, 2)}s` : 'N/A';
      console.log(
        `  ${padRight(r.label, 20)} N=${r.runs}  LeashViol(>1450m)=${fmtNum(r.leashViolationPct, 2)}%  ` +
          `Lure(>=2km)=${fmtNum(r.extremeLureTickPct, 2)}% ticks (${fmtNum(r.extremeLureRunPct, 1)}% runs)  ` +
          `Peak=${fmtNum(r.peakExcursionM, 0)}m (avgMax=${fmtNum(r.meanMaxExcursionM, 0)}m)`
      );
      console.log(
        `    FrigSurv=${fmtNum(r.frigateSurvivalPct, 1)}%  FrigHull=${fmtNum(r.meanFrigateHullPct, 1)}%  ` +
          `BreakOff=${brkStr} (${r.breakOffSamples}/${r.runs} runs)  DecoyPeakDist=${fmtNum(r.meanDecoyMaxDistM, 0)}m`
      );
    }
  }

  if (report.s4) {
    const s4 = report.s4;
    console.log('\n[S4] 1v1 Fighter Regression & Neural Ace Handoff');
    console.log(
      `  Total N=${s4.runs} (Vet=${s4.vetRuns}, Ace=${s4.aceRuns})  W/L/D=${s4.winsA}/${s4.winsB}/${s4.draws}  ` +
        `Win=${fmtNum(s4.winRatePct, 1)}% [${fmtNum(s4.wilsonLo, 1)}–${fmtNum(s4.wilsonHi, 1)}%]  ` +
        `VetWin=${fmtNum(s4.vetWinPct, 1)}%  AceWin=${fmtNum(s4.aceWinPct, 1)}%`
    );
    console.log(
      `    Ace isNeural=${s4.aceNeuralTrue}/${s4.aceNeuralTotal} (${s4.aceNeuralAllTrue ? 'OK' : 'FAIL'})  ` +
        `CAP Interference Ticks=${s4.capInterferenceTicks}`
    );
  }

  if (report.privacy) {
    const p = report.privacy;
    console.log('\n[Check 5] Sensor & Cloak Privacy (30 ticks @ 60 Hz)');
    console.log(
      `  CloakLeaks=${p.cloakLeaks}  UndetectedLeaks=${p.undetectedLeaks}  ` +
        `SetupValid=${p.setupValid} (cloak ${p.cloakHeldTicks}/${p.ticks}, hidden ${p.hiddenHeldTicks}/${p.ticks})  ` +
        `Scope=${p.checkedFleetDirector ? 'FleetDirector + AI' : 'Legacy AI (No FleetCoordinator yet)'}`
    );
  }

  if (report.det) {
    const d = report.det;
    console.log(`\n[Check 6] Bit-Identical Determinism (sandbox vs global @ tick ${d.ticks}, seed=1337)`);
    console.log(
      `  Ships=${d.shipCount}  Mismatches=${d.mismatches}  BitIdentical=${d.bitIdentical ? 'YES (===)' : 'NO'}` +
        (d.firstMismatch ? `  FirstMismatch: ${d.firstMismatch}` : '')
    );
  }

  if (report.perf) {
    const pf = report.perf;
    console.log(`\n[Check 7] 20-Ship 60 Hz Tick Latency (${pf.shipCount} ships, ${pf.ticks} timed ticks, ${pf.aliveAtEnd} alive at end)`);
    console.log(
      `  Total AI (FC+20 AIs): mean=${fmtNum(pf.totalAiMeanMs, 3)} ms/tick  P95=${fmtNum(pf.totalAiP95Ms, 3)} ms  P99=${fmtNum(pf.totalAiP99Ms, 3)} ms`
    );
    console.log(
      `  FleetCoordinator:     mean=${fmtNum(pf.fleetMeanMs, 3)} ms/tick  P99=${fmtNum(pf.fleetP99Ms, 3)} ms  ` +
        `|  Full _fixedUpdate: mean=${fmtNum(pf.fullTickMeanMs, 3)} ms  P99=${fmtNum(pf.fullTickP99Ms, 3)} ms`
    );
  }

  console.log('\n' + dash);
  console.log(
    `${padRight('GATE', 6)} ${padRight('SCENARIO', 13)} ${padRight('METRIC', 30)} ${padRight('MEASURED', 32)} STATUS`
  );
  console.log(dash);
  for (const g of gates) {
    console.log(
      `${padRight(g.id, 6)} ${padRight(g.scenario, 13)} ${padRight(g.metric, 30)} ${padRight(g.value, 32)} ${g.status}`
    );
  }
  console.log(dash);
  const failed = gates.filter((g) => g.status === 'FAIL');
  const summaryTag = !mode.capActive
    ? failed.length === 0
      ? 'BASELINE CAPTURED (0 invariant failures)'
      : `BASELINE CAPTURED (${failed.length} invariant failure(s): ${failed.map((x) => x.id).join(', ')})`
    : failed.length === 0
      ? 'ALL CAP GATES PASSED'
      : `FAILED GATES: ${failed.map((x) => x.id).join(', ')}`;
  console.log(`RESULT: ${summaryTag}  (${fmtNum(elapsedSec, 2)}s wall-clock)`);
  console.log(line);
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    return 0;
  }

  const startMs = performance.now();
  const scriptSources = loadScriptSources();
  const env = createEnv(scriptSources, 42, 'global');
  const coordinatorPresent = hasFleetCoordinator(env.HB);
  const capActive = coordinatorPresent && !opts.baseline;

  const mode = {
    coordinatorPresent,
    capActive,
    label: capActive
      ? 'FULL A/B CAP (FleetCoordinator active)'
      : coordinatorPresent
        ? 'BASELINE (--baseline forced)'
        : 'BASELINE (No FleetCoordinator yet)'
  };

  const report = {};
  if (opts.scenarios.has('s1')) report.s1 = runScenario1(env, opts, mode);
  if (opts.scenarios.has('s2')) report.s2 = runScenario2(env, opts, mode);
  if (opts.scenarios.has('s3')) report.s3 = runScenario3(env, opts, mode);
  if (opts.scenarios.has('s4')) report.s4 = runScenario4(env, opts, mode);
  if (opts.scenarios.has('privacy')) report.privacy = runCheck5Privacy(env, mode);
  if (opts.scenarios.has('det')) report.det = runCheck6Determinism(env, scriptSources, opts, mode);
  if (opts.scenarios.has('perf')) report.perf = runCheck7Perf(env, opts, mode);

  const elapsedSec = (performance.now() - startMs) / 1000;
  const gates = evaluateGates(report, mode);

  const jsonPayload = {
    timestamp: new Date().toISOString(),
    nodeVersion: process.version,
    mode,
    elapsedSec: Number(elapsedSec.toFixed(3)),
    options: {
      baseline: opts.baseline,
      quick: opts.quick,
      runsOverride: opts.runsOverride,
      scenarios: Array.from(opts.scenarios),
      seedOverride: opts.seedOverride,
      ace: opts.ace,
      bothCap: opts.bothCap
    },
    results: report,
    gates
  };

  if (opts.jsonPath) {
    const absPath = path.resolve(process.cwd(), opts.jsonPath);
    fs.mkdirSync(path.dirname(absPath), { recursive: true });
    fs.writeFileSync(absPath, JSON.stringify(jsonPayload, null, 2) + '\n', 'utf8');
  }

  if (opts.jsonStdout) {
    console.log(JSON.stringify(jsonPayload, null, 2));
  } else {
    printHumanReport(report, gates, mode, elapsedSec);
    if (opts.jsonPath) {
      console.log(`JSON report written to ${opts.jsonPath}`);
    }
  }

  const anyFail = gates.some((g) => g.status === 'FAIL');
  return anyFail && !opts.noFail ? 1 : 0;
}

if (require.main === module) {
  try {
    process.exit(main());
  } catch (err) {
    console.error(`cap_bench error: ${err && err.message ? err.message : err}`);
    process.exit(2);
  }
}
