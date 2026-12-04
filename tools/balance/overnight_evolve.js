#!/usr/bin/env node
'use strict';

/**
 * HULLBREAKER — Zero-Token, 2-Core, Auto-Checkpointed Overnight Neural Evolution Runner
 *
 * - Runs 100% locally on CPU (ZERO LLM tokens, ZERO external packages).
 * - Uses Node worker_threads (2 parallel workers) to evolve Rookie / Veteran / Ace
 *   neural pilot policies for ALL 20 weapons (10 Small Fighter + 10 Medium Corvette).
 * - Auto-checkpoints EVERY completed weapon to tools/balance/overnight_checkpoints/
 *   so progress is preserved across restarts and automatically resumes.
 * - After all 20 weapons finish evolving, runs a full Ace-vs-Ace Self-Play League
 *   (Small Energy, Small Hull, and Medium Corvette) eliminating FighterAI bias completely!
 * - Continuously updates tools/balance/overnight_report.md after every single weapon.
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const { Worker } = require('worker_threads');

const CHECKPOINT_DIR = path.join(__dirname, 'overnight_checkpoints');
const REPORT_MD = path.join(__dirname, 'overnight_report.md');
const SUMMARY_JSON = path.join(__dirname, 'overnight_summary.json');
const WORKER_FILE = path.join(__dirname, 'evolve_worker.js');

if (!fs.existsSync(CHECKPOINT_DIR)) {
  fs.mkdirSync(CHECKPOINT_DIR, { recursive: true });
}

const GENS = 32;
const POP = 24;

// All 20 Weapons: 10 Small Fighter + 10 Medium Corvette
const SCENARIOS = [
  // --- 5 Small Energy (paired with controlled ballistic_stream) ---
  {
    id: 'small_plasma_cannon',
    weaponId: 'plasma_cannon',
    tier: 'small_energy',
    role: 'ANTI-SHIELD',
    label: 'Small Energy: Plasma Cannon (+ Autocannon)',
    shipClass: 'fighter_mk1',
    weapons: ['plasma_cannon', 'ballistic_stream'],
    maxSeconds: 45,
    gens: GENS,
    pop: POP,
    evoSeed: 1001,
    opponents: [
      { weapons: ['plasma_cannon', 'ballistic_stream'] },
      { weapons: ['arc_lightning', 'dumbfire_rocket'] },
      { weapons: ['repulsor_cone', 'shrapnel_cone'] }
    ]
  },
  {
    id: 'small_repulsor_cone',
    weaponId: 'repulsor_cone',
    tier: 'small_energy',
    role: 'ANTI-SHIELD',
    label: 'Small Energy: Repulsor Wave (+ Autocannon)',
    shipClass: 'fighter_mk1',
    weapons: ['repulsor_cone', 'ballistic_stream'],
    maxSeconds: 45,
    gens: GENS,
    pop: POP,
    evoSeed: 1002,
    opponents: [
      { weapons: ['plasma_cannon', 'ballistic_stream'] },
      { weapons: ['arc_lightning', 'dumbfire_rocket'] },
      { weapons: ['energy_orb', 'swarm_missile'] }
    ]
  },
  {
    id: 'small_channeled_laser',
    weaponId: 'channeled_laser',
    tier: 'small_energy',
    role: 'ANTI-SHIELD',
    label: 'Small Energy: Focus Laser (+ Autocannon)',
    shipClass: 'fighter_mk1',
    weapons: ['channeled_laser', 'ballistic_stream'],
    maxSeconds: 45,
    gens: GENS,
    pop: POP,
    evoSeed: 1003,
    opponents: [
      { weapons: ['plasma_cannon', 'ballistic_stream'] },
      { weapons: ['arc_lightning', 'dumbfire_rocket'] },
      { weapons: ['repulsor_cone', 'shrapnel_cone'] }
    ]
  },
  {
    id: 'small_energy_orb',
    weaponId: 'energy_orb',
    tier: 'small_energy',
    role: 'ANTI-SHIELD',
    label: 'Small Energy: Plasma Orb (+ Autocannon)',
    shipClass: 'fighter_mk1',
    weapons: ['energy_orb', 'ballistic_stream'],
    maxSeconds: 45,
    gens: GENS,
    pop: POP,
    evoSeed: 1004,
    opponents: [
      { weapons: ['plasma_cannon', 'ballistic_stream'] },
      { weapons: ['arc_lightning', 'dumbfire_rocket'] },
      { weapons: ['repulsor_cone', 'shrapnel_cone'] }
    ]
  },
  {
    id: 'small_arc_lightning',
    weaponId: 'arc_lightning',
    tier: 'small_energy',
    role: 'ANTI-SHIELD',
    label: 'Small Energy: Arc Emitter (+ Autocannon)',
    shipClass: 'fighter_mk1',
    weapons: ['arc_lightning', 'ballistic_stream'],
    maxSeconds: 45,
    gens: GENS,
    pop: POP,
    evoSeed: 1005,
    opponents: [
      { weapons: ['plasma_cannon', 'ballistic_stream'] },
      { weapons: ['repulsor_cone', 'shrapnel_cone'] },
      { weapons: ['energy_orb', 'swarm_missile'] }
    ]
  },

  // --- 5 Small Kinetic/Explosive (paired with controlled plasma_cannon) ---
  {
    id: 'small_ballistic_stream',
    weaponId: 'ballistic_stream',
    tier: 'small_hull',
    role: 'ANTI-HULL',
    label: 'Small Hull: Autocannon (+ Plasma)',
    shipClass: 'fighter_mk1',
    weapons: ['plasma_cannon', 'ballistic_stream'],
    maxSeconds: 45,
    gens: GENS,
    pop: POP,
    evoSeed: 2001,
    opponents: [
      { weapons: ['plasma_cannon', 'dumbfire_rocket'] },
      { weapons: ['plasma_cannon', 'shrapnel_cone'] },
      { weapons: ['arc_lightning', 'swarm_missile'] }
    ]
  },
  {
    id: 'small_shrapnel_cone',
    weaponId: 'shrapnel_cone',
    tier: 'small_hull',
    role: 'ANTI-HULL',
    label: 'Small Hull: Shrapnel Cone (+ Plasma)',
    shipClass: 'fighter_mk1',
    weapons: ['plasma_cannon', 'shrapnel_cone'],
    maxSeconds: 45,
    gens: GENS,
    pop: POP,
    evoSeed: 2002,
    opponents: [
      { weapons: ['plasma_cannon', 'ballistic_stream'] },
      { weapons: ['plasma_cannon', 'dumbfire_rocket'] },
      { weapons: ['arc_lightning', 'swarm_missile'] }
    ]
  },
  {
    id: 'small_dumbfire_rocket',
    weaponId: 'dumbfire_rocket',
    tier: 'small_hull',
    role: 'ANTI-HULL',
    label: 'Small Hull: Salvo Rockets (+ Plasma)',
    shipClass: 'fighter_mk1',
    weapons: ['plasma_cannon', 'dumbfire_rocket'],
    maxSeconds: 45,
    gens: GENS,
    pop: POP,
    evoSeed: 2003,
    opponents: [
      { weapons: ['plasma_cannon', 'ballistic_stream'] },
      { weapons: ['plasma_cannon', 'shrapnel_cone'] },
      { weapons: ['arc_lightning', 'swarm_missile'] }
    ]
  },
  {
    id: 'small_swarm_missile',
    weaponId: 'swarm_missile',
    tier: 'small_hull',
    role: 'ANTI-HULL',
    label: 'Small Hull: Swarm Missiles (+ Plasma)',
    shipClass: 'fighter_mk1',
    weapons: ['plasma_cannon', 'swarm_missile'],
    maxSeconds: 45,
    gens: GENS,
    pop: POP,
    evoSeed: 2004,
    opponents: [
      { weapons: ['plasma_cannon', 'ballistic_stream'] },
      { weapons: ['plasma_cannon', 'dumbfire_rocket'] },
      { weapons: ['repulsor_cone', 'shrapnel_cone'] }
    ]
  },
  {
    id: 'small_drift_mine',
    weaponId: 'drift_mine',
    tier: 'small_hull',
    role: 'ANTI-HULL',
    label: 'Small Hull: Drift Mines (+ Plasma)',
    shipClass: 'fighter_mk1',
    weapons: ['plasma_cannon', 'drift_mine'],
    maxSeconds: 45,
    gens: GENS,
    pop: POP,
    evoSeed: 2005,
    opponents: [
      { weapons: ['plasma_cannon', 'ballistic_stream'] },
      { weapons: ['plasma_cannon', 'dumbfire_rocket'] },
      { weapons: ['plasma_cannon', 'shrapnel_cone'] }
    ]
  },

  // --- 10 Medium Warship Weapons (Twin Bow on Control Corvette) ---
  ...[
    ['particle_lance', 'ANTI-SHIELD', 'Particle Lance'],
    ['gravity_vortex', 'ANTI-SHIELD', 'Gravity Vortex'],
    ['multi_arc_cannon', 'ANTI-SHIELD', 'Multi-Arc Cannon'],
    ['plasma_mortar', 'ANTI-SHIELD', 'Plasma Mortar'],
    ['siphon_tether', 'ANTI-SHIELD', 'Siphon Tether'],
    ['railgun', 'ANTI-HULL', 'Railgun'],
    ['flak_cannon', 'ANTI-HULL', 'Flak Cannon'],
    ['heavy_rotary', 'ANTI-HULL', 'Heavy Rotary'],
    ['siege_torpedo', 'ANTI-HULL', 'Siege Torpedo'],
    ['mlrs_barrage', 'ANTI-HULL', 'MLRS Barrage']
  ].map(([wId, role, name], idx) => ({
    id: `medium_${wId}`,
    weaponId: wId,
    tier: 'medium',
    role,
    label: `Medium Corvette: ${name}`,
    shipClass: 'corvette_mk1',
    mediumWeapon: wId,
    maxSeconds: 55,
    gens: GENS,
    pop: POP,
    evoSeed: 3001 + idx,
    opponents: [
      { mediumWeapon: 'flak_cannon' },
      { mediumWeapon: 'gravity_vortex' },
      { mediumWeapon: 'railgun' }
    ]
  }))
];

function loadCheckpoint(id) {
  const p = path.join(CHECKPOINT_DIR, `${id}.json`);
  if (!fs.existsSync(p)) return null;
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch {
    return null;
  }
}

function saveCheckpoint(result) {
  const p = path.join(CHECKPOINT_DIR, `${result.id}.json`);
  fs.writeFileSync(p, JSON.stringify(result, null, 2));
}

function computeElo(ids, matches) {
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
      elo[m.b] = rb + K * (1 - sa - (1 - ea));
    }
  }
  return elo;
}

function writeLiveMarkdownReport(completedMap, selfPlayResults, statusLine) {
  const lines = [];
  lines.push('# HULLBREAKER — Overnight Zero-Token Neural Pilot Report');
  lines.push('');
  lines.push(`**Updated:** ${new Date().toISOString()}  `);
  lines.push(`**Status:** ${statusLine}  `);
  lines.push(`**Progress:** ${completedMap.size} / ${SCENARIOS.length} weapons evolved (2-core CPU, 0 LLM tokens)`);
  lines.push('');

  const sections = [
    ['Small Energy Weapons (1v1 Fighter)', 'small_energy'],
    ['Small Kinetic/Explosive Weapons (1v1 Fighter)', 'small_hull'],
    ['Medium Warship Weapons (1v1 Corvette)', 'medium']
  ];

  for (const [title, tier] of sections) {
    const rows = SCENARIOS.filter((s) => s.tier === tier)
      .map((s) => completedMap.get(s.id))
      .filter(Boolean)
      .sort((a, b) => b.ace.winPct - a.ace.winPct || b.ace.avgEnemyDmgPct - a.ace.avgEnemyDmgPct);

    lines.push(`## ${title}`);
    if (rows.length === 0) {
      lines.push('_Pending evolution..._\n');
      continue;
    }
    lines.push('| Weapon | Scripted Win% | Scripted Dmg% | Ace Win% | Ace Dmg% | Ace Hull% | Ace Range | Ace Shield% |');
    lines.push('|---|---:|---:|---:|---:|---:|---:|---:|');
    for (const r of rows) {
      lines.push(
        `| \`${r.weaponId}\` | ${r.baseline.winPct}% | ${r.baseline.avgEnemyDmgPct}% | **${r.ace.winPct}%** | **${r.ace.avgEnemyDmgPct}%** | ${r.ace.avgMyHullPct}% | ${r.ace.avgRange}m | ${r.ace.shieldUpPct}% |`
      );
    }
    lines.push('');
  }

  if (selfPlayResults) {
    lines.push('## Ace-vs-Ace Self-Play League (True Skill — Zero Heuristic Bot Bias!)');
    for (const [leagueName, table] of Object.entries(selfPlayResults)) {
      lines.push(`\n### ${leagueName}`);
      lines.push('| Weapon | Self-Play Elo | Win % | W-L-D | Avg TTK | Avg Hull% |');
      lines.push('|---|---:|---:|---:|---:|---:|');
      for (const row of table) {
        lines.push(
          `| \`${row.weaponId}\` | **${row.elo}** | ${row.winPct}% | ${row.record} | ${row.avgTTK}s | ${row.avgHullRem}% |`
        );
      }
    }
    lines.push('');
  }

  fs.writeFileSync(REPORT_MD, lines.join('\n'));
}

async function runPool(tasks, workerCount, onResult) {
  const queue = tasks.slice();
  const workers = [];
  for (let i = 0; i < workerCount; i++) {
    workers.push(new Worker(WORKER_FILE));
  }

  await Promise.all(
    workers.map(
      (w) =>
        new Promise((resolve, reject) => {
          const next = () => {
            if (queue.length === 0) {
              w.terminate().then(resolve, resolve);
              return;
            }
            const job = queue.shift();
            w.postMessage(job);
          };
          w.on('message', (msg) => {
            onResult(msg);
            next();
          });
          w.on('error', reject);
          next();
        })
    )
  );
}

async function runSelfPlayLeague(completedMap, tier, label, workerCount) {
  const entries = SCENARIOS.filter((s) => s.tier === tier)
    .map((s) => completedMap.get(s.id))
    .filter(Boolean);

  const ids = entries.map((e) => e.weaponId);
  const tracker = {};
  for (const id of ids) {
    tracker[id] = { weaponId: id, wins: 0, losses: 0, draws: 0, games: 0, dur: 0, hull: 0 };
  }
  const matches = [];
  const jobs = [];
  let jobId = 0;
  const metaByJob = new Map();

  for (let i = 0; i < entries.length; i++) {
    for (let j = i + 1; j < entries.length; j++) {
      const eA = entries[i];
      const eB = entries[j];
      // Side-swapped across Open & Asteroids (4 matches per pair!)
      for (const arena of ['open', 'asteroids']) {
        for (let side = 0; side < 2; side++) {
          const left = side === 0 ? eA : eB;
          const right = side === 0 ? eB : eA;
          const id = jobId++;
          metaByJob.set(id, { leftId: left.weaponId, rightId: right.weaponId });
          jobs.push({
            type: 'selfplay',
            id,
            genomeA: left.snapshots.ace,
            genomeB: right.snapshots.ace,
            seed: 90000 + id * 17,
            cfg: {
              shipClass: left.shipClass,
              arena,
              maxSeconds: left.shipClass === 'corvette_mk1' ? 65 : 50,
              weaponsA: left.weapons,
              weaponsB: right.weapons,
              mediumA: left.mediumWeapon,
              mediumB: right.mediumWeapon
            }
          });
        }
      }
    }
  }

  console.log(`[Self-Play] Running ${jobs.length} Ace-vs-Ace matches for ${label}...`);
  await runPool(jobs, workerCount, (msg) => {
    if (msg.type !== 'selfplay_result') return;
    const meta = metaByJob.get(msg.id);
    const r = msg.res;
    matches.push({ a: meta.leftId, b: meta.rightId, winner: r.winner });
    const a = tracker[meta.leftId];
    const b = tracker[meta.rightId];
    a.games++;
    b.games++;
    a.dur += r.duration;
    b.dur += r.duration;
    a.hull += r.aHullPct;
    b.hull += r.bHullPct;
    if (r.winner === 'A') {
      a.wins++;
      b.losses++;
    } else if (r.winner === 'B') {
      b.wins++;
      a.losses++;
    } else {
      a.draws++;
      b.draws++;
    }
  });

  const elo = computeElo(ids, matches);
  return ids
    .map((id) => {
      const s = tracker[id];
      return {
        weaponId: id,
        elo: Math.round(elo[id]),
        winPct: Number((((s.wins + 0.5 * s.draws) / Math.max(1, s.games)) * 100).toFixed(1)),
        record: `${s.wins}-${s.losses}-${s.draws}`,
        avgTTK: Number((s.dur / Math.max(1, s.games)).toFixed(1)),
        avgHullRem: Number(((s.hull / Math.max(1, s.games)) * 100).toFixed(1))
      };
    })
    .sort((x, y) => y.elo - x.elo);
}

async function main() {
  const tStart = Date.now();
  const workerCount = Math.max(1, Math.min(2, os.cpus().length));
  const completedMap = new Map();
  const pendingJobs = [];

  for (const sc of SCENARIOS) {
    const existing = loadCheckpoint(sc.id);
    if (existing && existing.snapshots && existing.snapshots.ace) {
      completedMap.set(sc.id, existing);
      console.log(`[RESUME] Loaded checkpoint for ${sc.id} (Ace Win ${existing.ace.winPct}%, Dmg ${existing.ace.avgEnemyDmgPct}%)`);
    } else {
      pendingJobs.push({ type: 'evolve', scenario: sc });
    }
  }

  console.log(
    `[OVERNIGHT] Starting zero-token 2-core evolution: ${pendingJobs.length} weapons pending, ${completedMap.size} cached (${workerCount} workers).`
  );
  writeLiveMarkdownReport(completedMap, null, `EVOLVING (${completedMap.size}/${SCENARIOS.length} complete)`);

  if (pendingJobs.length > 0) {
    await runPool(pendingJobs, workerCount, (msg) => {
      if (msg.type !== 'evolved') return;
      const r = msg.result;
      saveCheckpoint(r);
      completedMap.set(r.id, r);
      console.log(
        `[DONE ${completedMap.size}/${SCENARIOS.length}] ${r.label} (${r.elapsedSec}s) | Scripted Dmg ${r.baseline.avgEnemyDmgPct}% -> Ace Win ${r.ace.winPct}%, Dmg ${r.ace.avgEnemyDmgPct}%, Hull ${r.ace.avgMyHullPct}%, Range ${r.ace.avgRange}m`
      );
      writeLiveMarkdownReport(completedMap, null, `EVOLVING (${completedMap.size}/${SCENARIOS.length} complete)`);
    });
  }

  // Phase 3: Full Ace-vs-Ace Self-Play League across all 3 weapon tiers!
  const selfPlayResults = {};
  selfPlayResults['Small Energy Ace-vs-Ace'] = await runSelfPlayLeague(
    completedMap,
    'small_energy',
    'Small Energy',
    workerCount
  );
  selfPlayResults['Small Hull Ace-vs-Ace'] = await runSelfPlayLeague(
    completedMap,
    'small_hull',
    'Small Hull',
    workerCount
  );
  selfPlayResults['Medium Corvette Ace-vs-Ace'] = await runSelfPlayLeague(
    completedMap,
    'medium',
    'Medium Corvette',
    workerCount
  );

  const totalMin = ((Date.now() - tStart) / 60000).toFixed(1);
  writeLiveMarkdownReport(
    completedMap,
    selfPlayResults,
    `COMPLETE (All 20 Weapons Evolved + Ace-vs-Ace Self-Play League finished in ${totalMin} min)`
  );

  fs.writeFileSync(
    SUMMARY_JSON,
    JSON.stringify(
      {
        completedAt: new Date().toISOString(),
        totalMinutes: Number(totalMin),
        weapons: Array.from(completedMap.values()),
        selfPlayResults
      },
      null,
      2
    )
  );
  console.log(`[OVERNIGHT COMPLETE] Finished all 20 weapons + Self-Play League in ${totalMin} min! Report: ${REPORT_MD}`);
}

main().catch((err) => {
  console.error('[OVERNIGHT ERROR]', err);
  process.exit(1);
});
