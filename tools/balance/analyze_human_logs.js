#!/usr/bin/env node
'use strict';

/**
 * BITTER ORBIT — Human Match Telemetry Batch & Directory Analyzer
 *
 * Usage:
 *   node tools/balance/analyze_human_logs.js <folder-or-file> [more-paths...] [options]
 *
 * Options:
 *   --hull <class>     Filter by player ship class (e.g. Frigate, Cruiser, Destroyer, Corvette)
 *   --mode <mode>      Filter by mode: skirmish | campaign
 *   --build <tag>      Filter by build tag substring
 *   --since <date>     Filter matches recorded on/after ISO date (e.g. 2026-12-16)
 *   --json             Emit structured JSON report instead of human-readable text
 *
 * Accepts:
 *   - Directories containing auto-saved match_*.json files (scanned recursively)
 *   - Full export payloads from "DOWNLOAD ALL (.JSON)" ({ matches: [...] })
 *   - Raw arrays of match records ([{...}, ...])
 *   - Single match JSON files ({ id: "m_...", ... })
 * Automatically deduplicates overlapping files/exports by match id.
 */

const fs = require('fs');
const path = require('path');
const { pct: rawPct, avg: rawAvg, fmtNum: rawFmtNum } = require('../lib/stats');

function pct(num, den) {
  if (!den) return '0.0%';
  return `${rawPct(num, den).toFixed(1)}%`;
}

function pctNum(num, den) {
  if (!den) return 0;
  return Math.round(rawPct(num, den) * 10) / 10;
}

function avg(arr) {
  if (!arr.length) return null;
  return rawAvg(arr);
}

function fmtNum(v, suffix) {
  if (v === null || v === undefined || !isFinite(v)) return '—';
  return `${rawFmtNum(v, 1)}${suffix || ''}`;
}

function parseArgs(argv) {
  const opts = {
    paths: [],
    hull: null,
    mode: null,
    version: null,
    build: null,
    since: null,
    asJson: false
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--json') opts.asJson = true;
    else if (arg === '--hull' && argv[i + 1]) opts.hull = argv[++i].toLowerCase();
    else if (arg === '--mode' && argv[i + 1]) opts.mode = argv[++i].toLowerCase();
    else if (arg === '--version' && argv[i + 1]) opts.version = argv[++i].toLowerCase().replace(/^v/, '');
    else if (arg === '--build' && argv[i + 1]) opts.build = argv[++i].toLowerCase();
    else if (arg === '--since' && argv[i + 1]) opts.since = argv[++i];
    else if (arg === '-h' || arg === '--help') {
      console.log(
        'Usage: node tools/balance/analyze_human_logs.js <folder-or-file> [more...] [--hull Frigate] [--mode skirmish] [--version 0.15.0] [--build tag] [--since YYYY-MM-DD] [--json]'
      );
      process.exit(0);
    } else if (!arg.startsWith('--')) {
      opts.paths.push(arg);
    }
  }
  return opts;
}

function collectJsonFiles(targetPath, outFiles) {
  const resolved = path.resolve(targetPath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`Path not found: ${resolved}`);
  }
  const stat = fs.statSync(resolved);
  if (stat.isFile()) {
    if (resolved.toLowerCase().endsWith('.json')) {
      outFiles.push(resolved);
    }
    return;
  }
  if (stat.isDirectory()) {
    const entries = fs.readdirSync(resolved, { withFileTypes: true });
    for (const ent of entries) {
      if (ent.name.startsWith('.')) continue;
      const full = path.join(resolved, ent.name);
      if (ent.isDirectory()) collectJsonFiles(full, outFiles);
      else if (ent.isFile() && ent.name.toLowerCase().endsWith('.json')) outFiles.push(full);
    }
  }
}

function extractMatchesFromFile(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const parsed = JSON.parse(raw);
  if (Array.isArray(parsed)) return parsed.filter((m) => m && m.id && m.player);
  if (parsed && Array.isArray(parsed.matches)) return parsed.matches.filter((m) => m && m.id && m.player);
  if (parsed && parsed.id && parsed.player) return [parsed];
  return [];
}

function loadAndDedupeMatches(inputPaths) {
  const files = [];
  for (const p of inputPaths) {
    collectJsonFiles(p, files);
  }
  const byId = new Map();
  let filesParsed = 0;
  let filesSkipped = 0;
  let totalRowsSeen = 0;

  for (const f of files) {
    try {
      const list = extractMatchesFromFile(f);
      if (!list.length) {
        filesSkipped += 1;
        continue;
      }
      filesParsed += 1;
      for (const m of list) {
        totalRowsSeen += 1;
        const prev = byId.get(m.id);
        if (!prev) {
          byId.set(m.id, m);
        } else {
          // Prefer whichever copy has a note or longer timeline
          const prevHasNote = Boolean(prev.note && String(prev.note).trim());
          const curHasNote = Boolean(m.note && String(m.note).trim());
          if (curHasNote && !prevHasNote) {
            byId.set(m.id, m);
          } else if (curHasNote === prevHasNote) {
            const prevTl = Array.isArray(prev.timeline) ? prev.timeline.length : 0;
            const curTl = Array.isArray(m.timeline) ? m.timeline.length : 0;
            if (curTl > prevTl) byId.set(m.id, m);
          }
        }
      }
    } catch (_) {
      filesSkipped += 1;
    }
  }

  const matches = Array.from(byId.values()).sort((a, b) => {
    const ta = a.recordedAt || '';
    const tb = b.recordedAt || '';
    return ta.localeCompare(tb);
  });

  return {
    matches,
    filesScanned: files.length,
    filesParsed,
    filesSkipped,
    duplicatesRemoved: Math.max(0, totalRowsSeen - matches.length)
  };
}

function filterMatches(matches, opts) {
  return matches.filter((m) => {
    if (opts.hull) {
      const cls = String((m.player && m.player.shipClass) || '').toLowerCase();
      if (!cls.includes(opts.hull)) return false;
    }
    if (opts.mode && String(m.mode || '').toLowerCase() !== opts.mode) {
      return false;
    }
    if (opts.version) {
      const mv = String(m.version || m.build || '').toLowerCase();
      if (!mv.includes(opts.version)) return false;
    }
    if (opts.build && !String(m.build || '').toLowerCase().includes(opts.build)) {
      return false;
    }
    if (opts.since && m.recordedAt && m.recordedAt < opts.since) {
      return false;
    }
    return true;
  });
}

function enemyLabel(m) {
  const enemies = Array.isArray(m.enemies) ? m.enemies : [];
  if (enemies.length === 0) return 'none';
  if (enemies.length === 1) {
    const e = enemies[0];
    return `${e.shipClass || 'Enemy'} (${e.presetId || e.factionId || '?'})`;
  }
  const counts = Object.create(null);
  for (const e of enemies) {
    const k = e.shipClass || 'Ship';
    counts[k] = (counts[k] || 0) + 1;
  }
  return Object.entries(counts)
    .map(([k, v]) => `${v}x ${k}`)
    .join(' + ');
}

function buildReport(matches, meta) {
  let wins = 0;
  let losses = 0;
  let disengaged = 0;
  const durations = [];
  const firstContacts = [];
  const firstEnemyBreaks = [];
  const firstPlayerBreaks = [];
  const avgDists = [];
  const builds = new Set();

  let qBalSec = 0;
  let qShdSec = 0;
  let qEngSec = 0;
  let qShiftsTotal = 0;
  let rapidFlickersTotal = 0;
  let spinOverloadTotal = 0;
  let cloakEngagesTotal = 0;
  let cloakAmbushesTotal = 0;
  let cloakDisruptedTotal = 0;

  const byVersion = Object.create(null);
  const byHull = Object.create(null);
  const byMatchup = Object.create(null);
  const dealtByWeapon = Object.create(null);
  const takenByWeapon = Object.create(null);
  const takenByArc = {
    front: { shield: 0, armor: 0, hull: 0, breaks: 0 },
    left: { shield: 0, armor: 0, hull: 0, breaks: 0 },
    right: { shield: 0, armor: 0, hull: 0, breaks: 0 },
    rear: { shield: 0, armor: 0, hull: 0, breaks: 0 }
  };
  const notes = [];
  const signals = [];

  for (const m of matches) {
    const verKey = m.version ? `v${m.version}` : m.build || 'legacy';
    if (!byVersion[verKey]) byVersion[verKey] = { n: 0, wins: 0, durSum: 0 };
    byVersion[verKey].n += 1;
    if (m.outcome === 'VICTORY') byVersion[verKey].wins += 1;
    byVersion[verKey].durSum += m.durationSec || 0;

    if (m.build) builds.add(m.build);
    if (m.outcome === 'VICTORY') wins += 1;
    else if (m.outcome === 'DISENGAGED') disengaged += 1;
    else losses += 1;

    if (typeof m.durationSec === 'number') durations.push(m.durationSec);
    if (m.pacing) {
      if (typeof m.pacing.firstContactSec === 'number') firstContacts.push(m.pacing.firstContactSec);
      if (typeof m.pacing.firstEnemyShieldBreakSec === 'number') {
        firstEnemyBreaks.push(m.pacing.firstEnemyShieldBreakSec);
      }
      if (typeof m.pacing.firstPlayerShieldBreakSec === 'number') {
        firstPlayerBreaks.push(m.pacing.firstPlayerShieldBreakSec);
      }
      if (typeof m.pacing.avgCombatDistM === 'number' && m.pacing.avgCombatDistM > 0) {
        avgDists.push(m.pacing.avgCombatDistM);
      }
    }

    const ctrl = m.playerControls || {};
    let mQTotal = 0;
    let mQShd = 0;
    if (ctrl.shieldModeSec) {
      const b = ctrl.shieldModeSec.balanced || 0;
      const s = ctrl.shieldModeSec.high_shields || 0;
      const e = ctrl.shieldModeSec.high_engines || 0;
      qBalSec += b;
      qShdSec += s;
      qEngSec += e;
      mQTotal = b + s + e;
      mQShd = s;
    }
    qShiftsTotal += ctrl.qShifts || 0;
    rapidFlickersTotal += ctrl.rapidFlickers || 0;
    spinOverloadTotal += ctrl.spinOverloadSec || 0;
    cloakEngagesTotal += ctrl.cloakEngages || 0;
    cloakAmbushesTotal += ctrl.cloakAmbushes || 0;
    cloakDisruptedTotal += ctrl.cloakDisrupted || 0;

    const p = m.player || {};
    const hullKey = `${p.shipClass || 'Unknown'} (${p.factionId || '?'})`;
    if (!byHull[hullKey]) {
      byHull[hullKey] = { n: 0, wins: 0, durSum: 0, hullLeftSum: 0, distSum: 0, distN: 0 };
    }
    const bh = byHull[hullKey];
    bh.n += 1;
    if (m.outcome === 'VICTORY') bh.wins += 1;
    bh.durSum += m.durationSec || 0;
    bh.hullLeftSum += p.endHullPct || 0;
    if (m.pacing && m.pacing.avgCombatDistM > 0) {
      bh.distSum += m.pacing.avgCombatDistM;
      bh.distN += 1;
    }

    const eLbl = enemyLabel(m);
    const matchupKey = `${p.shipClass || '?'} (${p.presetId || p.factionId || '?'}) vs ${eLbl}`;
    if (!byMatchup[matchupKey]) {
      byMatchup[matchupKey] = { n: 0, wins: 0, durSum: 0, distSum: 0, distN: 0 };
    }
    const bm = byMatchup[matchupKey];
    bm.n += 1;
    if (m.outcome === 'VICTORY') bm.wins += 1;
    bm.durSum += m.durationSec || 0;
    if (m.pacing && m.pacing.avgCombatDistM > 0) {
      bm.distSum += m.pacing.avgCombatDistM;
      bm.distN += 1;
    }

    let topTakenWeapon = null;
    let topTakenDmg = 0;

    if (m.damageDealtByWeapon) {
      for (const [wId, d] of Object.entries(m.damageDealtByWeapon)) {
        if (!dealtByWeapon[wId]) {
          dealtByWeapon[wId] = { shots: 0, hits: 0, shield: 0, armor: 0, hull: 0, breaks: 0, kills: 0 };
        }
        const b = dealtByWeapon[wId];
        b.shots += d.shots || 0;
        b.hits += d.hits || 0;
        b.shield += d.shieldDmg || 0;
        b.armor += d.armorDmg || 0;
        b.hull += d.hullDmg || 0;
        b.breaks += d.shieldBreaks || 0;
        b.kills += d.kills || 0;
      }
    }

    if (m.damageTakenByWeapon) {
      for (const [wId, d] of Object.entries(m.damageTakenByWeapon)) {
        if (!takenByWeapon[wId]) {
          takenByWeapon[wId] = { hits: 0, shield: 0, armor: 0, hull: 0, breaks: 0 };
        }
        const b = takenByWeapon[wId];
        const tot = (d.shieldDmg || 0) + (d.armorDmg || 0) + (d.hullDmg || 0);
        if (tot > topTakenDmg) {
          topTakenDmg = tot;
          topTakenWeapon = wId;
        }
        b.hits += d.hits || 0;
        b.shield += d.shieldDmg || 0;
        b.armor += d.armorDmg || 0;
        b.hull += d.hullDmg || 0;
        b.breaks += d.shieldBreaks || 0;
      }
    }

    if (m.damageTakenByArc) {
      for (const arc of ['front', 'left', 'right', 'rear']) {
        const src = m.damageTakenByArc[arc];
        if (!src) continue;
        takenByArc[arc].shield += src.shield || 0;
        takenByArc[arc].armor += src.armor || 0;
        takenByArc[arc].hull += src.hull || 0;
        takenByArc[arc].breaks += src.breaks || 0;
      }
    }

    // Per-match outlier signals
    const isCapital = p.shipClass === 'Frigate' || p.shipClass === 'Cruiser' || p.shipClass === 'Destroyer';
    if (isCapital && m.durationSec > 0 && m.durationSec < 25 && m.outcome !== 'DISENGAGED') {
      signals.push(`FAST TTK (${m.durationSec}s): ${matchupKey} [${m.outcome}] (${m.id})`);
    } else if (m.durationSec > 180) {
      signals.push(`LONG MATCH (${m.durationSec}s): ${matchupKey} [${m.outcome}] (${m.id})`);
    }
    if (mQTotal >= 20 && mQShd / mQTotal > 0.72) {
      signals.push(`HIGH-SHIELD CAMP (${pct(mQShd, mQTotal)}): ${matchupKey} (${m.id})`);
    }
    if ((ctrl.spinOverloadSec || 0) >= 5.0) {
      signals.push(`HEAVY SPIN OVERLOAD (${ctrl.spinOverloadSec}s): ${matchupKey} (${m.id})`);
    }

    if (m.note && String(m.note).trim()) {
      notes.push({
        id: m.id,
        recordedAt: m.recordedAt || '',
        outcome: m.outcome,
        dur: m.durationSec,
        hullEndPct: p.endHullPct,
        avgDistM: m.pacing ? m.pacing.avgCombatDistM : null,
        topEnemyWeapon: topTakenWeapon,
        matchup: matchupKey,
        note: String(m.note).trim()
      });
    }
  }

  // Aggregate weapon & arc outlier signals
  for (const [wId, b] of Object.entries(dealtByWeapon)) {
    if (b.shots >= 10 && b.hits / b.shots < 0.15) {
      signals.push(`LOW HIT RATE: ${wId} landed ${b.hits}/${b.shots} (${pct(b.hits, b.shots)})`);
    }
  }
  const totalArcDmg = ['front', 'left', 'right', 'rear'].reduce(
    (sum, a) => sum + takenByArc[a].shield + takenByArc[a].armor + takenByArc[a].hull,
    0
  );
  if (totalArcDmg > 200) {
    for (const arc of ['front', 'left', 'right', 'rear']) {
      const d = takenByArc[arc].shield + takenByArc[arc].armor + takenByArc[arc].hull;
      if (d / totalArcDmg > 0.52) {
        signals.push(`ARC CONCENTRATION: ${arc.toUpperCase()} took ${pct(d, totalArcDmg)} of all incoming damage`);
      }
    }
  }

  const qTotal = qBalSec + qShdSec + qEngSec;
  return {
    meta,
    matchCount: matches.length,
    dateRange: matches.length
      ? { first: matches[0].recordedAt || null, last: matches[matches.length - 1].recordedAt || null }
      : null,
    builds: Array.from(builds),
    record: { wins, losses, disengaged, winRatePct: pctNum(wins, matches.length) },
    pacing: {
      avgDurationSec: avg(durations),
      minDurationSec: durations.length ? Math.min(...durations) : null,
      maxDurationSec: durations.length ? Math.max(...durations) : null,
      avgFirstContactSec: avg(firstContacts),
      avgFirstEnemyBreakSec: avg(firstEnemyBreaks),
      avgFirstPlayerBreakSec: avg(firstPlayerBreaks),
      avgCombatDistM: avg(avgDists)
    },
    controls: {
      qTotalSec: qTotal,
      qBalancedPct: pctNum(qBalSec, qTotal),
      qHighShieldsPct: pctNum(qShdSec, qTotal),
      qHighEnginesPct: pctNum(qEngSec, qTotal),
      avgQShiftsPerMatch: matches.length ? qShiftsTotal / matches.length : 0,
      rapidFlickersTotal,
      avgSpinOverloadSec: matches.length ? spinOverloadTotal / matches.length : 0,
      cloakEngagesTotal,
      cloakAmbushesTotal,
      cloakDisruptedTotal
    },
    byVersion,
    byHull,
    byMatchup,
    dealtByWeapon,
    takenByWeapon,
    takenByArc,
    signals,
    notes
  };
}

function printTextReport(r) {
  console.log('====================================================================');
  console.log(
    `BITTER ORBIT — HUMAN TELEMETRY SUMMARY (${r.matchCount} unique match${r.matchCount === 1 ? '' : 'es'})`
  );
  console.log('====================================================================');
  console.log(
    `Sources:      ${r.meta.filesParsed}/${r.meta.filesScanned} JSON file(s) parsed` +
      (r.meta.duplicatesRemoved ? ` (${r.meta.duplicatesRemoved} duplicate entries merged)` : '')
  );
  if (r.dateRange && r.dateRange.first) {
    console.log(
      `Span:         ${r.dateRange.first.slice(0, 16).replace('T', ' ')} -> ${r.dateRange.last.slice(0, 16).replace('T', ' ')}` +
        (r.builds.length ? ` | Builds: ${r.builds.join(', ')}` : '')
    );
  }
  console.log(
    `Record:       ${r.record.wins}W - ${r.record.losses}L` +
      (r.record.disengaged ? ` - ${r.record.disengaged}D` : '') +
      ` (${r.record.winRatePct.toFixed(1)}% win rate)`
  );
  console.log(
    `Pacing:       Avg ${fmtNum(r.pacing.avgDurationSec, 's')} (min ${fmtNum(r.pacing.minDurationSec, 's')} / max ${fmtNum(r.pacing.maxDurationSec, 's')}) | 1st Contact ${fmtNum(r.pacing.avgFirstContactSec, 's')} | Avg Range ${fmtNum(r.pacing.avgCombatDistM, 'm')}`
  );
  console.log(
    `Shield Break: Enemy 1st Break ${fmtNum(r.pacing.avgFirstEnemyBreakSec, 's')} | Player 1st Break ${fmtNum(r.pacing.avgFirstPlayerBreakSec, 's')}`
  );

  if (r.controls.qTotalSec > 0) {
    console.log(
      `[Q] Posture:  BAL ${r.controls.qBalancedPct.toFixed(1)}% | HIGH SHD ${r.controls.qHighShieldsPct.toFixed(1)}% | HIGH ENG ${r.controls.qHighEnginesPct.toFixed(1)}% | Shifts/match ${r.controls.avgQShiftsPerMatch.toFixed(1)} (rapid flickers: ${r.controls.rapidFlickersTotal})`
    );
  }
  console.log(
    `Spin Overld:  ${r.controls.avgSpinOverloadSec.toFixed(1)}s/match` +
      (r.controls.cloakEngagesTotal > 0
        ? ` | Cloak: ${r.controls.cloakEngagesTotal} engages, ${r.controls.cloakAmbushesTotal} ambushes, ${r.controls.cloakDisruptedTotal} disrupted`
        : '')
  );

  if (r.byVersion && Object.keys(r.byVersion).length > 0) {
    console.log('\n--- By Game Version ---');
    for (const [ver, bv] of Object.entries(r.byVersion)) {
      console.log(
        `  ${ver.padEnd(28)} n=${String(bv.n).padEnd(3)} WR=${pct(bv.wins, bv.n).padEnd(6)} dur=${(bv.durSum / bv.n).toFixed(1)}s`
      );
    }
  }

  console.log('\n--- By Player Hull & Faction ---');
  for (const [key, bh] of Object.entries(r.byHull).sort((a, b) => b[1].n - a[1].n)) {
    const avgDist = bh.distN ? `${Math.round(bh.distSum / bh.distN)}m` : '—';
    console.log(
      `  ${key.padEnd(26)} n=${String(bh.n).padEnd(3)} WR=${pct(bh.wins, bh.n).padEnd(6)} dur=${(bh.durSum / bh.n).toFixed(1)}s  hullEnd=${(bh.hullLeftSum / bh.n).toFixed(0)}%  dist=${avgDist}`
    );
  }

  console.log('\n--- By Matchup (Top 15) ---');
  for (const [key, bm] of Object.entries(r.byMatchup)
    .sort((a, b) => b[1].n - a[1].n)
    .slice(0, 15)) {
    const avgDist = bm.distN ? `${Math.round(bm.distSum / bm.distN)}m` : '—';
    console.log(
      `  ${key.padEnd(50)} n=${String(bm.n).padEnd(3)} WR=${pct(bm.wins, bm.n).padEnd(6)} dur=${(bm.durSum / bm.n).toFixed(1)}s  dist=${avgDist}`
    );
  }

  console.log('\n--- Damage Dealt By Player Weapon ---');
  const dealtRows = Object.entries(r.dealtByWeapon).sort(
    (a, b) => b[1].shield + b[1].armor + b[1].hull - (a[1].shield + a[1].armor + a[1].hull)
  );
  if (!dealtRows.length) {
    console.log('  (none recorded)');
  } else {
    for (const [wId, b] of dealtRows) {
      const tot = Math.round(b.shield + b.armor + b.hull);
      const hitRate = b.shots > 0 ? pct(Math.min(b.hits, b.shots), b.shots) : '—';
      console.log(
        `  ${wId.padEnd(24)} tot=${String(tot).padStart(6)} (shd=${Math.round(b.shield)} arm=${Math.round(b.armor)} hull=${Math.round(b.hull)})  shots=${b.shots} hits=${b.hits} (${hitRate})  breaks=${b.breaks} kills=${b.kills}`
      );
    }
  }

  console.log('\n--- Damage Taken By Player (Enemy Weapons) ---');
  const takenRows = Object.entries(r.takenByWeapon).sort(
    (a, b) => b[1].shield + b[1].armor + b[1].hull - (a[1].shield + a[1].armor + a[1].hull)
  );
  if (!takenRows.length) {
    console.log('  (none recorded)');
  } else {
    for (const [wId, b] of takenRows) {
      const tot = Math.round(b.shield + b.armor + b.hull);
      console.log(
        `  ${wId.padEnd(24)} tot=${String(tot).padStart(6)} (shd=${Math.round(b.shield)} arm=${Math.round(b.armor)} hull=${Math.round(b.hull)})  hits=${b.hits} breaks=${b.breaks}`
      );
    }
  }

  console.log('\n--- Damage Taken By Player Facing Arc ---');
  for (const arc of ['front', 'left', 'right', 'rear']) {
    const a = r.takenByArc[arc];
    const tot = Math.round(a.shield + a.armor + a.hull);
    console.log(
      `  ${arc.toUpperCase().padEnd(6)} tot=${String(tot).padStart(6)} (shd=${Math.round(a.shield)} arm=${Math.round(a.armor)} hull=${Math.round(a.hull)})  shieldBreaks=${a.breaks}`
    );
  }

  if (r.signals.length) {
    console.log('\n--- Balance Signals & Outliers ---');
    for (const s of r.signals.slice(0, 20)) {
      console.log(`  ! ${s}`);
    }
  }

  if (r.notes.length) {
    console.log('\n--- Player Feedback Notes ---');
    for (const n of r.notes) {
      const ctx = [
        `${n.outcome} ${n.dur}s`,
        n.hullEndPct !== undefined ? `${n.hullEndPct}% hull` : null,
        n.avgDistM ? `${n.avgDistM}m avg` : null,
        n.topEnemyWeapon ? `top enemy wpn: ${n.topEnemyWeapon}` : null
      ]
        .filter(Boolean)
        .join(', ');
      console.log(`  [${ctx}] ${n.matchup}:`);
      console.log(`    "${n.note}"`);
    }
  }
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.paths.length) {
    console.error(
      'Usage: node tools/balance/analyze_human_logs.js <folder-or-file> [more...] [--hull Frigate] [--mode skirmish] [--since YYYY-MM-DD] [--json]'
    );
    process.exit(1);
  }
  const loaded = loadAndDedupeMatches(opts.paths);
  const filtered = filterMatches(loaded.matches, opts);
  if (!filtered.length) {
    console.log(
      `No matching human telemetry records found (${loaded.filesScanned} JSON file(s) scanned, ${loaded.matches.length} total before filters).`
    );
    return;
  }
  const report = buildReport(filtered, {
    filesScanned: loaded.filesScanned,
    filesParsed: loaded.filesParsed,
    filesSkipped: loaded.filesSkipped,
    duplicatesRemoved: loaded.duplicatesRemoved
  });
  if (opts.asJson) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    printTextReport(report);
  }
}

if (require.main === module) {
  main();
}
