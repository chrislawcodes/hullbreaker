#!/usr/bin/env node
'use strict';

/**
 * Compares Layer 2 tournament JSON reports (e.g., v0 baseline vs. v1 vs. v2).
 */

const fs = require('fs');
const path = require('path');

const aPath = process.argv[2];
const bPath = process.argv[3];
if (!aPath || !bPath) {
  console.error('Usage: node tools/balance/compare_patches.js <reportA.json> <reportB.json> [labelA] [labelB]');
  process.exit(1);
}
const labelA = process.argv[4] || 'A';
const labelB = process.argv[5] || 'B';

const a = JSON.parse(fs.readFileSync(aPath, 'utf8'));
const b = JSON.parse(fs.readFileSync(bPath, 'utf8'));

function diffSuite(title, arrA, arrB, keyField = 'id') {
  console.log(`\n=== ${title} ===`);
  console.log(
    'ID'.padEnd(22),
    `${labelA} Win%`.padStart(9),
    `${labelB} Win%`.padStart(9),
    'Delta'.padStart(8),
    `${labelA} Elo`.padStart(8),
    `${labelB} Elo`.padStart(8),
    `${labelA} TTK`.padStart(8),
    `${labelB} TTK`.padStart(8)
  );
  console.log('-'.repeat(88));
  const mapA = new Map((arrA || []).map((x) => [x[keyField], x]));
  for (const rB of arrB || []) {
    const key = rB[keyField];
    const rA = mapA.get(key) || {};
    const wA = Number(rA.winPct ?? 0);
    const wB = Number(rB.winPct ?? 0);
    const dw = (wB - wA >= 0 ? '+' : '') + (wB - wA).toFixed(1) + '%';
    console.log(
      String(key).padEnd(22),
      `${wA.toFixed(1)}%`.padStart(9),
      `${wB.toFixed(1)}%`.padStart(9),
      dw.padStart(8),
      String(rA.elo ?? '-').padStart(8),
      String(rB.elo ?? '-').padStart(8),
      `${Number(rA.avgTTK ?? 0).toFixed(1)}s`.padStart(8),
      `${Number(rB.avgTTK ?? 0).toFixed(1)}s`.padStart(8)
    );
  }
}

diffSuite('SMALL ENERGY (1v1 Fighter)', a.smallEnergySummary, b.smallEnergySummary);
diffSuite('SMALL HULL (1v1 Fighter)', a.smallHullSummary, b.smallHullSummary);
diffSuite('MEDIUM WARSHIP (1v1 Corvette)', a.medium1v1Summary, b.medium1v1Summary);
diffSuite('MEDIUM ANTI-SQUADRON (1v3 Corvette vs 3 Fighters)', a.med1v3Summary, b.med1v3Summary, 'weapon');
diffSuite('SUBSYSTEMS (1v1 Fighter)', a.subSummary, b.subSummary, 'label');
