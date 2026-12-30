#!/usr/bin/env node
'use strict';

/**
 * BITTER ORBIT — Headless 10-Level Pilot Skill Ladder Simulator & Verifier
 *
 * Uses the EXACT production physics, weapon, FighterAI, AIWarship, and NeuralPilot code
 * (loaded from index.html script order) across worker threads to:
 *   1. Benchmark all 10 AI skill levels (Lv 1..10) across ALL 4 core ship classes:
 *      Fighter, Bomber, Corvette, and Frigate using live Core-15 weapon presets.
 *   2. Benchmark Bomber strike-run effectiveness (3x Bombers Lv K vs Veteran Lv 6 Frigate)
 *      to verify _updateCapitalRaider scales cleanly from Lv 1 to Lv 10.
 *   3. Compute Win Rate %, Elo rating, adjacent-tier win rates (Lv K vs Lv K-1), and monotonicity.
 *   4. Verify tier randomizer ranges (Rookie 1–3, Veteran 4–7, Ace 8–10) across all 4 classes
 *      and confirm Ace Warships/Bombers use tactical controllers (not legacy Fighter NeuralPilot).
 *
 * Usage:
 *   node tools/balance/pilot_ladder_sim.js [--class=all|fighter|bomber|corvette|frigate] [--duels=2] [--workers=4] [--json=out.json] [--skip-checks]
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const { createHeadlessGame, loadScriptSources } = require('../lib/headless');
const { defaultSubsystems } = require('../lib/loadouts');

const CLASS_CONFIGS = {
  fighter: {
    id: 'fighter',
    label: 'FIGHTER (1pt)',
    hull: 'fighter_mk1',
    sepX: 520,
    maxTime: 75,
    presets: ['assault_striker', 'interceptor', 'shrapnel_brawler', 'escort_hunter']
  },
  bomber: {
    id: 'bomber',
    label: 'BOMBER (2pt · 1v1)',
    hull: 'bomber_mk1',
    sepX: 580,
    maxTime: 90,
    presets: ['thermite_striker', 'ion_disruptor', 'assault_bomber', 'scorch_disruptor']
  },
  corvette: {
    id: 'corvette',
    label: 'CORVETTE (3pt)',
    hull: 'corvette_mk1',
    sepX: 680,
    maxTime: 110,
    presets: ['escort_picket', 'rocket_gunboat', 'shrapnel_hunter', 'breach_brawler']
  },
  frigate: {
    id: 'frigate',
    label: 'FRIGATE (9pt)',
    hull: 'frigate_mk1',
    sepX: 900,
    maxTime: 165,
    presets: ['aegis_line', 'ironclad_escort', 'plasma_vanguard', 'ion_guardian']
  }
};

function createEnv(scriptSources, seed) {
  return createHeadlessGame({
    seed: seed || 42,
    sources: scriptSources,
    realm: 'global',
    localStorage: true,
    mockImage: true,
    stubVisuals: true,
    gameStubs: ['_applyPlayerInputs', '_finishMatch']
  });
}

function runMirrorLevelDuel(env, job) {
  const { HB, game } = env;
  env.reseed(job.seed);

  const dt = 1 / 30;
  const maxSteps = Math.round((job.maxTime || 100) / dt);
  const sepX = job.sepX || 650;

  HB.Sim.resetWorldForDuel(game, {
    facA: 'treaty',
    facB: 'treaty',
    preset: 'fighter_1v1',
    fleetOrder: 'engage',
    setAlerted: true
  });

  const leftColors = { hull: '#58b8ff', trim: '#7dd3fc', glow: '#38bdf8' };
  const rightColors = { hull: '#ff6b6b', trim: '#fca5a5', glow: '#ef4444' };
  const subsystems = HB.Data.normalizeSubsystems(defaultSubsystems(), 'treaty');

  const diffA = HB.getPilotSkillProfile(job.lvlA).id;
  const diffB = HB.getPilotSkillProfile(job.lvlB).id;

  const sideLeft = HB.Sim.spawnFleetSide(game, [{ hull: job.hull, preset: job.preset }], {
    team: 'player',
    factionId: 'treaty',
    baseX: -sepX,
    angle: 0,
    yFixed: 0,
    colors: leftColors,
    idPrefix: 'l',
    namePrefix: 'L',
    subsystems,
    aiFactory: (sh) =>
      HB.createShipAI(sh, {
        difficulty: diffA,
        skillLevel: job.lvlA,
        role: 'skirmish',
        useNeural: diffA === 'ace'
      })
  });

  const sideRight = HB.Sim.spawnFleetSide(game, [{ hull: job.hull, preset: job.preset }], {
    team: 'enemy',
    factionId: 'treaty',
    baseX: sepX,
    angle: Math.PI,
    yFixed: 0,
    colors: rightColors,
    idPrefix: 'r',
    namePrefix: 'R',
    subsystems,
    aiFactory: (sh) =>
      HB.createShipAI(sh, {
        difficulty: diffB,
        skillLevel: job.lvlB,
        role: 'skirmish',
        useNeural: diffB === 'ace'
      })
  });

  const p = sideLeft[0];
  const e = sideRight[0];
  game.world.player = p;
  game.world.enemy = e;
  game.playerShip = p;
  game.enemyShip = e;

  let steps = 0;
  for (let s = 0; s < maxSteps; s++) {
    game._fixedUpdate(dt);
    steps++;
    if (!p.alive || !e.alive) break;
  }

  let winner = 'DRAW';
  if (p.alive && !e.alive) winner = 'A';
  else if (e.alive && !p.alive) winner = 'B';
  else {
    const aPct = Math.max(0, p.hull) / p.maxHull;
    const bPct = Math.max(0, e.hull) / e.maxHull;
    if (aPct > bPct + 0.04) winner = 'A';
    else if (bPct > aPct + 0.04) winner = 'B';
  }

  return {
    type: 'duel',
    classId: job.classId,
    lvlA: job.lvlA,
    lvlB: job.lvlB,
    winner,
    duration: steps * dt
  };
}

function runBomberStrikeBench(env, job) {
  const { HB, game } = env;
  env.reseed(job.seed);

  const dt = 1 / 30;
  const maxSteps = Math.round(125 / dt);
  const sepX = 950;

  HB.Sim.resetWorldForDuel(game, {
    facA: 'treaty',
    facB: 'treaty',
    preset: 'fighter_1v1',
    fleetOrder: 'engage',
    setAlerted: true
  });

  const leftColors = { hull: '#58b8ff', trim: '#7dd3fc', glow: '#38bdf8' };
  const rightColors = { hull: '#ff6b6b', trim: '#fca5a5', glow: '#ef4444' };
  const subsystems = HB.Data.normalizeSubsystems(defaultSubsystems(), 'treaty');
  const diffB = HB.getPilotSkillProfile(job.bomberLvl).id;

  const bombers = HB.Sim.spawnFleetSide(
    game,
    [
      { hull: 'bomber_mk1', preset: 'thermite_striker' },
      { hull: 'bomber_mk1', preset: 'thermite_striker' },
      { hull: 'bomber_mk1', preset: 'thermite_striker' }
    ],
    {
      team: 'player',
      factionId: 'treaty',
      baseX: -sepX,
      angle: 0,
      colors: leftColors,
      idPrefix: 'b',
      namePrefix: 'B',
      subsystems,
      aiFactory: (sh) => HB.createShipAI(sh, { difficulty: diffB, skillLevel: job.bomberLvl, role: 'skirmish' })
    }
  );

  const frigates = HB.Sim.spawnFleetSide(game, [{ hull: 'frigate_mk1', preset: job.frigatePreset }], {
    team: 'enemy',
    factionId: 'treaty',
    baseX: sepX,
    angle: Math.PI,
    yFixed: 0,
    colors: rightColors,
    idPrefix: 'f',
    namePrefix: 'F',
    subsystems,
    aiFactory: (sh) => HB.createShipAI(sh, { difficulty: 'veteran', skillLevel: 6, role: 'skirmish' })
  });

  const frig = frigates[0];
  game.world.player = bombers[0];
  game.world.enemy = frig;

  let steps = 0;
  for (let s = 0; s < maxSteps; s++) {
    game._fixedUpdate(dt);
    steps++;
    if (!frig.alive || !bombers.some((b) => b.alive)) break;
  }

  const frigDmgPct = frig.alive ? (1 - Math.max(0, frig.hull) / frig.maxHull) * 100 : 100;
  const bombersWon = !frig.alive && bombers.some((b) => b.alive);
  return {
    type: 'bomber_strike',
    bomberLvl: job.bomberLvl,
    bombersWon,
    frigDmgPct,
    bombersAlive: bombers.filter((b) => b.alive).length,
    duration: steps * dt
  };
}

if (!isMainThread) {
  const { scriptSources, jobs, workerId } = workerData;
  const env = createEnv(scriptSources, 8000 + workerId * 1009);
  const results = [];
  for (let i = 0; i < jobs.length; i++) {
    const j = jobs[i];
    if (j.type === 'bomber_strike') results.push(runBomberStrikeBench(env, j));
    else results.push(runMirrorLevelDuel(env, j));
  }
  parentPort.postMessage(results);
  setImmediate(() => process.exit(0));
}

function verifyTierRandomizer(env) {
  const { HB } = env;
  console.log('\n=== TIER RANDOMIZER & CLASS AI FACTORY VERIFICATION (all 4 classes) ===');
  env.reseed(2026);
  const hulls = [
    ['fighter_mk1', 'Fighter', true],
    ['bomber_mk1', 'Bomber', false],
    ['corvette_mk1', 'Corvette', false],
    ['frigate_mk1', 'Frigate', false]
  ];
  let allPass = true;
  for (const [hullId, label, expectNeuralAce] of hulls) {
    const dummy = new HB.Ship(HB.Sim.buildShipOpts({ hull: hullId }, { id: 'chk', name: label, team: 'enemy', x: 0, y: 0, angle: 0 }));
    for (const [tier, expected] of [
      ['rookie', [1, 3]],
      ['veteran', [4, 7]],
      ['ace', [8, 10]]
    ]) {
      const counts = {};
      let oob = 0;
      let neuralCount = 0;
      for (let i = 0; i < 600; i++) {
        const ai = HB.createShipAI(dummy, { difficulty: tier, role: 'skirmish' });
        const lv = ai.skillLevel;
        counts[lv] = (counts[lv] || 0) + 1;
        if (typeof lv !== 'number' || lv < expected[0] || lv > expected[1]) oob++;
        if (ai.isNeural) neuralCount++;
      }
      const neuralOk = tier !== 'ace' ? neuralCount === 0 : expectNeuralAce ? neuralCount > 0 : neuralCount === 0;
      const ok = oob === 0 && neuralOk;
      if (!ok) allPass = false;
      const distStr = Object.keys(counts)
        .sort((a, b) => Number(a) - Number(b))
        .map((k) => `L${k}:${counts[k]}`)
        .join(' ');
      console.log(
        `  ${label.padEnd(9)} ${tier.toUpperCase().padEnd(8)} (${expected[0]}-${expected[1]}) | ${distStr.padEnd(32)} | neural=${neuralCount} | ${ok ? 'PASS' : 'FAIL'}`
      );
    }
  }
  return allPass;
}

function summarizeLadder(classId, label, duelRows) {
  const stats = {};
  const pairWins = {};
  for (let lv = 1; lv <= 10; lv++) {
    stats[lv] = { wins: 0, losses: 0, draws: 0, games: 0, durSum: 0, elo: 1200 };
    pairWins[lv] = {};
  }
  const matchLog = [];

  for (const r of duelRows) {
    const { lvlA: a, lvlB: b, winner, duration } = r;
    if (!pairWins[a][b]) pairWins[a][b] = { w: 0, l: 0, d: 0 };
    if (!pairWins[b][a]) pairWins[b][a] = { w: 0, l: 0, d: 0 };
    if (winner === 'A') {
      stats[a].wins++;
      stats[b].losses++;
      pairWins[a][b].w++;
      pairWins[b][a].l++;
      matchLog.push([a, b, 1]);
    } else if (winner === 'B') {
      stats[b].wins++;
      stats[a].losses++;
      pairWins[b][a].w++;
      pairWins[a][b].l++;
      matchLog.push([a, b, 0]);
    } else {
      stats[a].draws++;
      stats[b].draws++;
      pairWins[a][b].d++;
      pairWins[b][a].d++;
      matchLog.push([a, b, 0.5]);
    }
    stats[a].games++;
    stats[b].games++;
    stats[a].durSum += duration;
    stats[b].durSum += duration;
  }

  for (let iter = 0; iter < 50; iter++) {
    for (const [p1, p2, s1] of matchLog) {
      const e1 = 1 / (1 + Math.pow(10, (stats[p2].elo - stats[p1].elo) / 400));
      const k = 16 / (1 + iter * 0.15);
      stats[p1].elo += k * (s1 - e1);
      stats[p2].elo += k * (1 - s1 - (1 - e1));
    }
  }

  console.log(`\n=== 10-LEVEL SKILL LADDER: ${label} (${matchLog.length} duels) ===`);
  console.log(
    ['LV', 'TIER'.padEnd(8), 'WIN%'.padStart(7), 'W-L-D'.padStart(12), 'ELO'.padStart(6), 'VS_PREV_LV'.padStart(14), 'AVG_T'.padStart(7)].join(' | ')
  );
  console.log('-'.repeat(76));

  let monotonicElo = true;
  let monotonicWin = true;
  let eloInversions = 0;
  let prevElo = -Infinity;
  let prevWin = -Infinity;
  const rows = [];

  for (let lv = 1; lv <= 10; lv++) {
    const st = stats[lv];
    const winPct = ((st.wins + 0.5 * st.draws) / Math.max(1, st.games)) * 100;
    const avgT = st.durSum / Math.max(1, st.games);
    const tier = lv <= 3 ? 'ROOKIE' : lv <= 7 ? 'VETERAN' : 'ACE';
    let vsPrev = '—';
    let vsPrevPct = null;
    if (lv > 1) {
      const pw = pairWins[lv][lv - 1] || { w: 0, l: 0, d: 0 };
      const tot = pw.w + pw.l + pw.d;
      vsPrevPct = Math.round(((pw.w + 0.5 * pw.d) / Math.max(1, tot)) * 100);
      vsPrev = `${vsPrevPct}% (${pw.w}-${pw.l}-${pw.d})`;
    }
    if (st.elo <= prevElo) {
      monotonicElo = false;
      eloInversions++;
    }
    if (winPct <= prevWin) monotonicWin = false;
    prevElo = st.elo;
    prevWin = winPct;

    rows.push({
      level: lv,
      tier,
      winPct: Number(winPct.toFixed(1)),
      wins: st.wins,
      losses: st.losses,
      draws: st.draws,
      elo: Math.round(st.elo),
      vsPrevPct,
      avgTime: Number(avgT.toFixed(1))
    });

    console.log(
      [
        `L${lv}`.padStart(2),
        tier.padEnd(8),
        `${winPct.toFixed(1)}%`.padStart(7),
        `${st.wins}-${st.losses}-${st.draws}`.padStart(12),
        Math.round(st.elo).toString().padStart(6),
        vsPrev.padStart(14),
        `${avgT.toFixed(1)}s`.padStart(7)
      ].join(' | ')
    );
  }

  const eloSpread = Math.round(stats[10].elo - stats[1].elo);
  console.log('-'.repeat(76));
  console.log(
    `Elo Spread (L10-L1): ${eloSpread} | Monotonic Win%: ${monotonicWin ? 'PASS' : 'WARN'} | Monotonic Elo: ${monotonicElo ? 'PASS' : `WARN (${eloInversions} inv)`}`
  );
  return { classId, label, duels: matchLog.length, eloSpread, monotonicWin, monotonicElo, eloInversions, rows };
}

function summarizeBomberStrike(rows) {
  console.log('\n=== BOMBER ANTI-WARSHIP STRIKE LADDER (3x Bombers Lv K vs Veteran L6 Frigate) ===');
  console.log(['LV', 'TIER'.padEnd(8), 'WIN%'.padStart(7), 'FRIG_DMG%'.padStart(10), 'ALIVE'.padStart(7), 'AVG_T'.padStart(7)].join(' | '));
  console.log('-'.repeat(58));
  const out = [];
  for (let lv = 1; lv <= 10; lv++) {
    const sub = rows.filter((r) => r.bomberLvl === lv);
    const n = Math.max(1, sub.length);
    const winPct = (sub.filter((r) => r.bombersWon).length / n) * 100;
    const avgDmg = sub.reduce((s, r) => s + r.frigDmgPct, 0) / n;
    const avgAlive = sub.reduce((s, r) => s + r.bombersAlive, 0) / n;
    const avgT = sub.reduce((s, r) => s + r.duration, 0) / n;
    const tier = lv <= 3 ? 'ROOKIE' : lv <= 7 ? 'VETERAN' : 'ACE';
    out.push({
      level: lv,
      tier,
      winPct: Number(winPct.toFixed(1)),
      avgFrigDmgPct: Number(avgDmg.toFixed(1)),
      avgAlive: Number(avgAlive.toFixed(2)),
      avgTime: Number(avgT.toFixed(1))
    });
    console.log(
      [
        `L${lv}`.padStart(2),
        tier.padEnd(8),
        `${winPct.toFixed(1)}%`.padStart(7),
        `${avgDmg.toFixed(1)}%`.padStart(10),
        avgAlive.toFixed(2).padStart(7),
        `${avgT.toFixed(1)}s`.padStart(7)
      ].join(' | ')
    );
  }
  return out;
}

async function main() {
  const args = process.argv.slice(2);
  const getVal = (prefix, fallback) => {
    const eq = args.find((a) => a.startsWith(prefix + '='));
    if (eq) return eq.slice(prefix.length + 1);
    const idx = args.indexOf(prefix);
    if (idx >= 0 && args[idx + 1]) return args[idx + 1];
    return fallback;
  };
  const classArg = getVal('--class', 'all');
  const duelsPerPresetSide = Math.max(1, parseInt(getVal('--duels', '1'), 10) || 1);
  const numWorkers = Math.max(1, Math.min(os.cpus().length, parseInt(getVal('--workers', String(os.cpus().length)), 10) || 4));
  const jsonOut = getVal('--json', '');
  const skipChecks = args.includes('--skip-checks');

  const scriptSources = loadScriptSources();
  const t0 = Date.now();
  let randomizerOk = true;
  if (!skipChecks) {
    const env = createEnv(scriptSources, 42);
    randomizerOk = verifyTierRandomizer(env);
  }

  const classList = classArg === 'all' ? ['fighter', 'bomber', 'corvette', 'frigate'] : classArg.split(',').filter((c) => CLASS_CONFIGS[c]);
  const jobs = [];
  let seed = 50001;

  for (const cid of classList) {
    const cfg = CLASS_CONFIGS[cid];
    for (let a = 1; a <= 10; a++) {
      for (let b = a + 1; b <= 10; b++) {
        for (const preset of cfg.presets) {
          for (let rep = 0; rep < duelsPerPresetSide; rep++) {
            jobs.push({
              type: 'duel',
              classId: cid,
              hull: cfg.hull,
              preset,
              sepX: cfg.sepX,
              maxTime: cfg.maxTime,
              lvlA: a,
              lvlB: b,
              seed: seed++
            });
            jobs.push({
              type: 'duel',
              classId: cid,
              hull: cfg.hull,
              preset,
              sepX: cfg.sepX,
              maxTime: cfg.maxTime,
              lvlA: b,
              lvlB: a,
              seed: seed++
            });
          }
        }
      }
    }
    if (cid === 'bomber') {
      const frigPresets = ['aegis_line', 'ironclad_escort'];
      const strikeReps = Math.max(4, duelsPerPresetSide * 4);
      for (let lv = 1; lv <= 10; lv++) {
        for (let r = 0; r < strikeReps; r++) {
          jobs.push({
            type: 'bomber_strike',
            bomberLvl: lv,
            frigatePreset: frigPresets[r % frigPresets.length],
            seed: seed++
          });
        }
      }
    }
  }

  console.log(`\nRunning ${jobs.length} ladder matches across ${numWorkers} worker(s) [classes: ${classList.join(', ')}]...`);
  const buckets = Array.from({ length: numWorkers }, () => []);
  jobs.forEach((j, idx) => buckets[idx % numWorkers].push(j));

  const allResults = [];
  await Promise.all(
    buckets.map(
      (bucket, workerId) =>
        new Promise((resolve, reject) => {
          if (bucket.length === 0) return resolve();
          const wk = new Worker(__filename, { workerData: { scriptSources, jobs: bucket, workerId } });
          wk.on('message', (rows) => allResults.push(...rows));
          wk.on('error', reject);
          wk.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`Worker ${workerId} exit ${code}`))));
        })
    )
  );

  const report = {
    generatedAt: new Date().toISOString(),
    elapsedSec: Number(((Date.now() - t0) / 1000).toFixed(1)),
    totalMatches: allResults.length,
    randomizerOk,
    ladders: {},
    bomberStrike: null
  };

  for (const cid of classList) {
    const cfg = CLASS_CONFIGS[cid];
    const rows = allResults.filter((r) => r.type === 'duel' && r.classId === cid);
    report.ladders[cid] = summarizeLadder(cid, cfg.label, rows);
  }

  const strikeRows = allResults.filter((r) => r.type === 'bomber_strike');
  if (strikeRows.length > 0) {
    report.bomberStrike = summarizeBomberStrike(strikeRows);
  }

  console.log(`\nDone in ${report.elapsedSec}s (${report.totalMatches} total matches).`);
  if (jsonOut) {
    const abs = path.resolve(process.cwd(), jsonOut);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, JSON.stringify(report, null, 2));
    console.log(`Saved JSON -> ${abs}`);
  }
  process.exit(0);
}

if (isMainThread) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
