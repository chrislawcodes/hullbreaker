#!/usr/bin/env node
'use strict';

/**
 * BITTER ORBIT — Human Match Telemetry Analyzer
 *
 * Usage:
 *   node tools/balance/analyze_human_logs.js <path-to-exported-logs.json>
 *
 * Accepts either:
 *   - Full export payload from "DOWNLOAD ALL (.JSON)" ({ matches: [...] })
 *   - A JSON array of match records ([{...}, ...])
 *   - A single match JSON object copied via "COPY MATCH LOG" ({ id: "m_...", ... })
 */

const fs = require('fs');
const path = require('path');

function pct(num, den) {
  if (!den) return '0.0%';
  return `${((num / den) * 100).toFixed(1)}%`;
}

function avg(arr) {
  if (!arr.length) return null;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function fmtNum(v, suffix) {
  if (v === null || v === undefined || !isFinite(v)) return '—';
  return `${v.toFixed(1)}${suffix || ''}`;
}

function loadMatches(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const parsed = JSON.parse(raw);
  if (Array.isArray(parsed)) return parsed;
  if (parsed && Array.isArray(parsed.matches)) return parsed.matches;
  if (parsed && parsed.id && parsed.player) return [parsed];
  throw new Error('Unrecognized telemetry JSON format.');
}

function analyze(matches) {
  if (!matches.length) {
    console.log('No matches found in file.');
    return;
  }

  let wins = 0;
  let losses = 0;
  let disengaged = 0;
  const durations = [];
  const firstContacts = [];
  const firstEnemyBreaks = [];
  const firstPlayerBreaks = [];
  const avgDists = [];

  let qBalSec = 0;
  let qShdSec = 0;
  let qEngSec = 0;
  let qShiftsTotal = 0;
  let rapidFlickersTotal = 0;
  let spinOverloadTotal = 0;

  const byHull = Object.create(null);
  const dealtByWeapon = Object.create(null);
  const takenByWeapon = Object.create(null);
  const takenByArc = {
    front: { shield: 0, armor: 0, hull: 0, breaks: 0 },
    left: { shield: 0, armor: 0, hull: 0, breaks: 0 },
    right: { shield: 0, armor: 0, hull: 0, breaks: 0 },
    rear: { shield: 0, armor: 0, hull: 0, breaks: 0 }
  };
  const notes = [];

  for (const m of matches) {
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
    if (ctrl.shieldModeSec) {
      qBalSec += ctrl.shieldModeSec.balanced || 0;
      qShdSec += ctrl.shieldModeSec.high_shields || 0;
      qEngSec += ctrl.shieldModeSec.high_engines || 0;
    }
    qShiftsTotal += ctrl.qShifts || 0;
    rapidFlickersTotal += ctrl.rapidFlickers || 0;
    spinOverloadTotal += ctrl.spinOverloadSec || 0;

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

    if (m.note && String(m.note).trim()) {
      const eSummary =
        Array.isArray(m.enemies) && m.enemies.length === 1
          ? `${m.enemies[0].shipClass} (${m.enemies[0].presetId || m.enemies[0].factionId})`
          : `${(m.enemies && m.enemies.length) || 0}x hostiles`;
      notes.push({
        id: m.id,
        outcome: m.outcome,
        dur: m.durationSec,
        matchup: `${p.shipClass || '?'} (${p.presetId || p.factionId || '?'}) vs ${eSummary}`,
        note: String(m.note).trim()
      });
    }
  }

  console.log('==============================================================');
  console.log(`BITTER ORBIT — HUMAN TELEMETRY SUMMARY (${matches.length} match${matches.length === 1 ? '' : 'es'})`);
  console.log('==============================================================');
  console.log(
    `Record:       ${wins}W - ${losses}L${disengaged ? ` - ${disengaged}D` : ''} (${pct(wins, matches.length)} win rate)`
  );
  console.log(
    `Pacing:       Avg Duration ${fmtNum(avg(durations), 's')} | 1st Contact ${fmtNum(avg(firstContacts), 's')} | Avg Range ${fmtNum(avg(avgDists), 'm')}`
  );
  console.log(
    `Shield Break: Enemy 1st Break ${fmtNum(avg(firstEnemyBreaks), 's')} | Player 1st Break ${fmtNum(avg(firstPlayerBreaks), 's')}`
  );

  const qTotal = qBalSec + qShdSec + qEngSec;
  if (qTotal > 0) {
    console.log(
      `[Q] Posture:  BAL ${pct(qBalSec, qTotal)} | HIGH SHD ${pct(qShdSec, qTotal)} | HIGH ENG ${pct(qEngSec, qTotal)} | Shifts/match ${fmtNum(qShiftsTotal / matches.length)} (rapid flickers: ${rapidFlickersTotal})`
    );
  }
  console.log(`Spin Overld:  ${fmtNum(spinOverloadTotal / matches.length, 's/match')}`);

  console.log('\n--- By Player Hull & Faction ---');
  for (const [key, bh] of Object.entries(byHull).sort((a, b) => b[1].n - a[1].n)) {
    const avgDist = bh.distN ? `${Math.round(bh.distSum / bh.distN)}m` : '—';
    console.log(
      `  ${key.padEnd(26)} n=${String(bh.n).padEnd(3)} WR=${pct(bh.wins, bh.n).padEnd(6)} dur=${(bh.durSum / bh.n).toFixed(1)}s  hullEnd=${(bh.hullLeftSum / bh.n).toFixed(0)}%  dist=${avgDist}`
    );
  }

  console.log('\n--- Damage Dealt By Player Weapon ---');
  const dealtRows = Object.entries(dealtByWeapon).sort(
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
  const takenRows = Object.entries(takenByWeapon).sort(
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
    const a = takenByArc[arc];
    const tot = Math.round(a.shield + a.armor + a.hull);
    console.log(
      `  ${arc.toUpperCase().padEnd(6)} tot=${String(tot).padStart(6)} (shd=${Math.round(a.shield)} arm=${Math.round(a.armor)} hull=${Math.round(a.hull)})  shieldBreaks=${a.breaks}`
    );
  }

  if (notes.length) {
    console.log('\n--- Player Feedback Notes ---');
    for (const n of notes) {
      console.log(`  [${n.outcome} ${n.dur}s] ${n.matchup}: "${n.note}"`);
    }
  }
}

function main() {
  const arg = process.argv[2];
  if (!arg) {
    console.error('Usage: node tools/balance/analyze_human_logs.js <path-to-json>');
    process.exit(1);
  }
  const resolved = path.resolve(arg);
  const matches = loadMatches(resolved);
  analyze(matches);
}

if (require.main === module) {
  main();
}
