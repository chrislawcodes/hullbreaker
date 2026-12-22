#!/usr/bin/env node
'use strict';

/**
 * HULLBREAKER — Layer 1 Static Analytical Weapon & Subsystem Balance Audit
 * Reads js/data/weapons.js, js/data/subsystems.js, js/data/ships.js directly
 * and flags mathematical outliers before running headless Monte Carlo battles.
 */

const fs = require('fs');
const path = require('path');
const { loadGame } = require('../lib/headless');

const ROOT = path.resolve(__dirname, '..', '..');

function loadDataContext() {
  const files = [
    'js/engine/math.js',
    'js/engine/rng.js',
    'js/data/weapons.js',
    'js/data/subsystems.js',
    'js/data/ships.js'
  ];
  return loadGame({ files }).HB;
}

function analyzeWeapon(w, shieldEnergyPerDamage) {
  let shotBaseDmg = 0;
  let cycleTime = 1;
  let energyPerCycle = 0;
  let sustainedBaseDps = 0;
  let sustainedEnergyPerSec = 0;
  let notes = [];

  if (w.fireMode === 'beam' || w.fireMode === 'tether') {
    sustainedBaseDps = w.damagePerSec || w.damage || 0;
    sustainedEnergyPerSec = w.energyPerSec || 0;
    shotBaseDmg = sustainedBaseDps;
    cycleTime = 1.0;
    energyPerCycle = sustainedEnergyPerSec;
    if (w.fireMode === 'tether') notes.push(`leech ${(w.leechReturnRatio || 0) * 100}% vs shield`);
  } else if (w.fireMode === 'rotary') {
    // At full spool-up (minCooldown)
    const minCd = w.minCooldown || w.cooldown || 0.08;
    shotBaseDmg = w.damage || 0;
    cycleTime = minCd;
    energyPerCycle = w.energyCost || 0;
    sustainedBaseDps = shotBaseDmg / minCd;
    sustainedEnergyPerSec = energyPerCycle / minCd;
    notes.push(`spools ${w.cooldown}s→${minCd}s, spread ${(w.spreadRad * 180 / Math.PI).toFixed(1)}°`);
  } else if (w.vortexDuration && w.vortexRadius) {
    // Gravity vortex: continuous DPS inside radius over vortexDuration per cooldown
    const cd = w.cooldown || 2.3;
    const totalPerCast = (w.damage || 18) * w.vortexDuration;
    shotBaseDmg = totalPerCast;
    cycleTime = cd;
    energyPerCycle = w.energyCost || 0;
    sustainedBaseDps = totalPerCast / cd;
    sustainedEnergyPerSec = energyPerCycle / cd;
    notes.push(`pull r=${w.vortexRadius}m, ${w.vortexDuration}s well`);
  } else {
    const pellets = w.pelletCount || 1;
    const burst = w.burstCount || 1;
    const totalHits = pellets * burst;
    shotBaseDmg = (w.damage || 0) * totalHits;
    const charge = w.chargeTime || 0;
    const burstSpan = burst > 1 ? (burst - 1) * (w.burstInterval || 0) : 0;
    cycleTime = Math.max(0.05, (w.cooldown || 0.4) + charge + burstSpan);
    energyPerCycle = w.energyCost || 0;
    sustainedBaseDps = shotBaseDmg / cycleTime;
    sustainedEnergyPerSec = energyPerCycle / cycleTime;
    if (pellets > 1) notes.push(`${pellets} pellets`);
    if (burst > 1) notes.push(`${burst}x burst`);
    if (w.isMine) notes.push(`cap ${w.maxActiveMines || 3}, splash ${w.splashRadius}m`);
    if (w.airburstFlak) notes.push(`airburst ${w.splashRadius}m`);
    if (w.chainsToShips) notes.push(`chains ${w.arcChainCount} ships`);
    if (w.interceptable) notes.push(w.interceptHp ? `shootable ${w.interceptHp}HP` : 'shootable');
    if (w.fireMode === 'cone') notes.push(`shove+spin ±${Math.round((w.coneHalfAngle || 0.7) * 180 / Math.PI)}°`);
  }

  const shieldMult = w.shieldDamageMult !== undefined ? w.shieldDamageMult : 1.0;
  const hullMult = w.hullDamageMult !== undefined ? w.hullDamageMult : 1.0;

  const effShieldDps = sustainedBaseDps * shieldMult;
  const enemyShieldEnPerSec = effShieldDps * shieldEnergyPerDamage;
  const reactorTradeRatio = sustainedEnergyPerSec > 0 ? enemyShieldEnPerSec / sustainedEnergyPerSec : 0;

  const effHullDps = sustainedBaseDps * hullMult;
  const hullDmgPerEn = sustainedEnergyPerSec > 0 ? effHullDps / sustainedEnergyPerSec : 0;

  return {
    id: w.id,
    shortName: w.shortName,
    mountSize: w.mountSize,
    damageType: w.damageType,
    role: w.damageType === 'energy' ? 'ANTI-SHIELD' : 'ANTI-HULL',
    range: w.isMine ? w.triggerRadius || 56 : w.range || 0,
    speed: w.maxProjectileSpeed || w.projectileSpeed || 9999,
    shotBaseDmg: Number(shotBaseDmg.toFixed(1)),
    cycleTime: Number(cycleTime.toFixed(2)),
    sustainedBaseDps: Number(sustainedBaseDps.toFixed(1)),
    sustainedEnergyPerSec: Number(sustainedEnergyPerSec.toFixed(1)),
    effShieldDps: Number(effShieldDps.toFixed(1)),
    enemyShieldEnPerSec: Number(enemyShieldEnPerSec.toFixed(1)),
    reactorTradeRatio: Number(reactorTradeRatio.toFixed(2)),
    effHullDps: Number(effHullDps.toFixed(1)),
    hullDmgPerEn: Number(hullDmgPerEn.toFixed(2)),
    notes: notes.join(', ')
  };
}

function flagOutliers(rows, groupLabel) {
  const flags = [];
  const energies = rows.filter((r) => r.damageType === 'energy');
  const hulls = rows.filter((r) => r.damageType !== 'energy');

  // Flag DPS outliers (>1.65x or <0.55x median of peer group)
  for (const [subName, grp, metric] of [
    ['Energy Shield DPS', energies, 'effShieldDps'],
    ['Hull Effective DPS', hulls, 'effHullDps']
  ]) {
    if (grp.length < 2) continue;
    const vals = grp.map((x) => x[metric]).sort((a, b) => a - b);
    const med = vals[Math.floor(vals.length / 2)] || 1;
    for (const r of grp) {
      if (r[metric] > med * 1.65) {
        flags.push(`[${groupLabel}] ${r.id}: HIGH ${subName} (${r[metric]} vs median ${med}) — verify spread/speed/range tradeoff`);
      } else if (r[metric] < med * 0.55) {
        flags.push(`[${groupLabel}] ${r.id}: LOW ${subName} (${r[metric]} vs median ${med}) — verify utility/burst compensates`);
      }
    }
  }
  return flags;
}

function printTable(title, rows, targetHull) {
  console.log(`\n=== ${title} ===`);
  const header = [
    'WEAPON'.padEnd(18),
    'ROLE'.padEnd(11),
    'RANGE'.padStart(6),
    'BASE/s'.padStart(7),
    'SHD/s'.padStart(7),
    'HULL/s'.padStart(7),
    'CYCLE'.padStart(6),
    'TTK(s)'.padStart(7),
    '  NOTES'
  ].join(' ');
  console.log(header);
  console.log('-'.repeat(header.length + 20));
  for (const r of rows) {
    const ttk = r.effHullDps > 0 ? (targetHull / r.effHullDps).toFixed(1) : 'inf';
    console.log(
      [
        r.id.padEnd(18),
        r.role.padEnd(11),
        String(r.range + 'm').padStart(6),
        r.sustainedBaseDps.toFixed(1).padStart(7),
        r.effShieldDps.toFixed(1).padStart(7),
        r.effHullDps.toFixed(1).padStart(7),
        (r.cycleTime.toFixed(2) + 's').padStart(6),
        ttk.padStart(7),
        '  ' + r.notes
      ].join(' ')
    );
  }
}

function main() {
  const HB = loadDataContext();
  const fighter = HB.Data.getShipDef('fighter_mk1');
  const corvette = HB.Data.getShipDef('corvette_mk1');
  const isActive = (w) => w && !w.hiddenInPicker && !w.retired;

  const smalls = Array.from(HB.Data.getWeaponsForMountSize('small'))
    .filter(isActive)
    .map((w) => analyzeWeapon(w, fighter.shieldEnergyPerDamage));
  const mediums = Array.from(HB.Data.getWeaponsForMountSize('medium'))
    .filter(isActive)
    .map((w) => analyzeWeapon(w, corvette.shieldEnergyPerDamage));

  const totalCount = smalls.length + mediums.length;
  printTable(`ACTIVE SMALL WEAPONS (${smalls.length} · vs Fighter: ${fighter.maxHull} Hull)`, smalls, fighter.maxHull);
  printTable(`ACTIVE MEDIUM WEAPONS (${mediums.length} · vs Corvette: ${corvette.maxHull} Hull)`, mediums, corvette.maxHull);

  const flags = [
    ...flagOutliers(smalls, 'SMALL'),
    ...flagOutliers(mediums, 'MEDIUM')
  ];

  console.log('\n=== AUTOMATED ANALYTICAL OUTLIER FLAGS ===');
  if (flags.length === 0) {
    console.log(`None — all ${totalCount} active small+medium weapons inside baseline math envelopes!`);
  } else {
    for (const f of flags) console.log(' - ' + f);
  }

  if (process.argv.includes('--write')) {
    const outPath = path.join(__dirname, 'static_audit.json');
    fs.writeFileSync(outPath, JSON.stringify({ smalls, mediums, flags }, null, 2));
    console.log(`\nSaved JSON audit to ${outPath}`);
  }
}

if (require.main === module) {
  main();
}

module.exports = { loadDataContext, analyzeWeapon };
