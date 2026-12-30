'use strict';

/**
 * CLI argument parser, gate evaluator, and formatted console reporter
 * for `tools/balance/cap_bench.js`.
 */

const { fmtNum } = require('../lib/stats');

const EXTREME_LURE_CENTER_DIST = 2000;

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

module.exports = {
  EXTREME_LURE_CENTER_DIST,
  SCENARIO_ALIASES,
  printHelp,
  parseArgs,
  evaluateGates,
  padRight,
  printHumanReport
};
