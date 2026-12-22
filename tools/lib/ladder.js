'use strict';

/**
 * Shared Elo rating, match tracker, and rank-table formatting helpers
 * for round-robin balance tournament scripts.
 */

function computeEloRatings(ids, matches, opts = {}) {
  const passes = opts.passes != null ? opts.passes : 12;
  const highKPasses = opts.highKPasses != null ? opts.highKPasses : Math.floor(passes / 2);
  const kHigh = opts.kHigh != null ? opts.kHigh : 24;
  const kLow = opts.kLow != null ? opts.kLow : 10;
  const initial = opts.initial != null ? opts.initial : 1500;
  const elo = {};
  for (const id of ids) elo[id] = initial;
  for (let pass = 0; pass < passes; pass++) {
    const K = pass < highKPasses ? kHigh : kLow;
    for (const m of matches) {
      const ra = elo[m.a];
      const rb = elo[m.b];
      const ea = 1 / (1 + Math.pow(10, (rb - ra) / 400));
      const sa = m.winner === 'A' ? 1 : m.winner === 'B' ? 0 : 0.5;
      elo[m.a] = ra + K * (sa - ea);
      elo[m.b] = rb + K * ((1 - sa) - (1 - ea));
    }
  }
  return elo;
}

function makeTracker(ids) {
  const map = {};
  for (const id of ids) {
    map[id] = {
      id,
      wins: 0,
      losses: 0,
      draws: 0,
      games: 0,
      totalDur: 0,
      timeouts: 0,
      totalStarved: 0,
      totalHullRem: 0
    };
  }
  return map;
}

function recordPair(tracker, matches, idA, idB, res) {
  matches.push({ a: idA, b: idB, winner: res.winner });
  const a = tracker[idA];
  const b = tracker[idB];
  a.games++;
  b.games++;
  a.totalDur += res.duration;
  b.totalDur += res.duration;
  if (res.timeout) {
    a.timeouts++;
    b.timeouts++;
  }
  a.totalStarved += res.aStarvedPct || 0;
  b.totalStarved += res.bStarvedPct || 0;
  a.totalHullRem += res.aHullPct || 0;
  b.totalHullRem += res.bHullPct || 0;
  if (res.winner === 'A') {
    a.wins++;
    b.losses++;
  } else if (res.winner === 'B') {
    b.wins++;
    a.losses++;
  } else {
    a.draws++;
    b.draws++;
  }
}

function summarizeTracker(tracker, matches, eloOpts) {
  const ids = Object.keys(tracker);
  const elo = computeEloRatings(ids, matches, eloOpts);
  return ids
    .map((id) => {
      const s = tracker[id];
      const winPct = s.games > 0 ? ((s.wins + 0.5 * s.draws) / s.games) * 100 : 0;
      return {
        id,
        elo: Math.round(elo[id]),
        winPct: Number(winPct.toFixed(1)),
        record: `${s.wins}-${s.losses}-${s.draws}`,
        avgTTK: Number((s.totalDur / Math.max(1, s.games)).toFixed(1)),
        timeoutPct: Number(((s.timeouts / Math.max(1, s.games)) * 100).toFixed(0)),
        starvedPct: Number(((s.totalStarved / Math.max(1, s.games)) * 100).toFixed(1)),
        avgHullRem: Number(((s.totalHullRem / Math.max(1, s.games)) * 100).toFixed(1))
      };
    })
    .sort((x, y) => y.elo - x.elo);
}

function printRankTable(title, rows) {
  console.log(`\n=== ${title} ===`);
  console.log(
    [
      'ID'.padEnd(20),
      'ELO'.padStart(5),
      'WIN%'.padStart(6),
      'W-L-D'.padStart(9),
      'TTK(s)'.padStart(7),
      'TO%'.padStart(5),
      'STARV%'.padStart(7),
      'HULL%'.padStart(6)
    ].join(' ')
  );
  console.log('-'.repeat(72));
  for (const r of rows) {
    console.log(
      [
        r.id.padEnd(20),
        String(r.elo).padStart(5),
        (r.winPct.toFixed(1) + '%').padStart(6),
        r.record.padStart(9),
        r.avgTTK.toFixed(1).padStart(7),
        (r.timeoutPct + '%').padStart(5),
        (r.starvedPct.toFixed(1) + '%').padStart(7),
        (r.avgHullRem.toFixed(0) + '%').padStart(6)
      ].join(' ')
    );
  }
}

module.exports = {
  computeEloRatings,
  makeTracker,
  recordPair,
  summarizeTracker,
  printRankTable
};
