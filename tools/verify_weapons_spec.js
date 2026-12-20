#!/usr/bin/env node
'use strict';

/**
 * BITTER ORBIT — Weapons & Combat Spec Verifier + Table Generator
 *
 * Reads live js/data/weapons.js, js/data/ships.js, and js/data/factions.js,
 * checks every non-negotiable weapon & combat principle defined in WEAPONS_SPEC.md,
 * and verifies (or updates with --write) the live stat tables in WEAPONS_SPEC.md.
 *
 * Usage:
 *   node tools/verify_weapons_spec.js           # Audit rules + verify WEAPONS_SPEC.md is in sync
 *   node tools/verify_weapons_spec.js --write   # Audit rules + regenerate live tables in WEAPONS_SPEC.md
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const SPEC_PATH = path.join(ROOT, 'WEAPONS_SPEC.md');
const WRITE_MODE = process.argv.includes('--write');

const BEGIN_MARKER = '<!-- BEGIN GENERATED WEAPONS SPEC -->';
const END_MARKER = '<!-- END GENERATED WEAPONS SPEC -->';

function loadGameData() {
  globalThis.window = globalThis;
  const files = [
    'js/data/version.js',
    'js/engine/math.js',
    'js/data/weapons.js',
    'js/data/factions.js',
    'js/data/subsystems.js',
    'js/data/ships.js'
  ];
  for (const rel of files) {
    vm.runInThisContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), { filename: rel });
  }
  return globalThis.Hullbreaker;
}

function fmtNum(v, decimals = 0) {
  if (v === undefined || v === null || !isFinite(v)) return '—';
  const r = decimals > 0 ? Number(v.toFixed(decimals)) : Math.round(v);
  return String(r);
}

function computeSustainedDps(w) {
  if (!w) return '—';
  if (w.isCloak || w.isTractorBeam || w.isDecoy || w.fireMode === 'cloak' || w.fireMode === 'tractor' || w.fireMode === 'decoy') {
    return 'UTIL';
  }
  if (w.isSpinalSiege) {
    const cycle = Math.max(0.1, (w.chargeTime || 0) + (w.cooldown || 1));
    return `${Math.round((w.damage || 0) / cycle)}`;
  }
  if (w.fireMode === 'beam' || w.fireMode === 'tether') {
    const d = w.damagePerSec || w.damage || 0;
    if (w.isSecondaryBank) {
      const capMax = 100;
      const drain = Math.max(w.secCapDrainPerSec || 32, 1);
      const fireSec = capMax / drain;
      const fullCycle = fireSec + 0.7 + capMax / 18;
      return `${Math.round(d * (fireSec / fullCycle))}`;
    }
    return `${Math.round(d)}`;
  }
  if (w.fireMode === 'rotary') {
    const minCd = Math.max(w.minCooldown || w.cooldown || 0.1, 0.02);
    const rawD = w.damage || 0;
    if (w.isSecondaryBank) {
      const capMax = 100;
      const drain = Math.max(w.secCapDrainPerSec || 38, 1);
      const fireSec = capMax / drain;
      const fullCycle = fireSec + 0.7 + capMax / 18;
      return `${Math.round((rawD / minCd) * (fireSec / fullCycle))}`;
    }
    if (w.magSize > 0) {
      const avgCd = ((w.cooldown || minCd) + minCd * 3) * 0.25;
      const magCycle = Math.max((w.magSize - 1) * avgCd + (w.reloadTime || 2.0), 0.1);
      return `${Math.round((rawD * w.magSize) / magCycle)}`;
    }
    return `${Math.round(rawD / minCd)}`;
  }
  const pellets = w.pelletCount && w.pelletCount > 1 ? w.pelletCount : 1;
  const burst = w.burstCount && w.burstCount > 1 ? w.burstCount : 1;
  const ticks = w.lanceTicks > 1 ? w.lanceTicks : w.airburstTicks > 1 ? w.airburstTicks : 1;
  const hits = pellets * burst * ticks;
  const dmg = w.damage || 0;
  const burnBonus = w.quadBurnDamage || 0;
  if (w.isSecondaryBank && w.secCapCadence > 0) {
    const capMax = 100;
    const shotCost = Math.max(w.secCapCost || 20, 1);
    const cadence = Math.max(w.secCapCadence, 0.05);
    const taps = Math.max(1, Math.floor(capMax / shotCost));
    const fireSec = taps * cadence;
    const fullCycle = fireSec + 0.7 + (taps * shotCost) / 18;
    return `${Math.round(((dmg * hits + burnBonus) * taps) / fullCycle)}`;
  }
  if (w.magSize > 0) {
    const shotCd = Math.max(w.cooldown || 0.15, 0.04);
    const magCycle = Math.max((w.magSize - 1) * shotCd + (w.reloadTime || 1.6), 0.1);
    return `${Math.round((dmg * hits * w.magSize + burnBonus * w.magSize) / magCycle)}`;
  }
  const charge = w.chargeTime || 0;
  const burstSpan =
    w.lanceTicks > 1
      ? (w.lanceTicks - 1) * (w.lanceBurstInterval || 0.14)
      : burst > 1
        ? (burst - 1) * (w.burstInterval || 0)
        : 0;
  const cycle = Math.max(charge + (w.cooldown || 0.5) + (w.lanceTicks > 1 ? burstSpan : 0), burstSpan, 0.05);
  return `${Math.round((dmg * hits + burnBonus) / cycle)}`;
}

function fmtDamage(w) {
  if (w.fireMode === 'cloak') return `Cloak ${w.cloakDuration || 6.5}s`;
  if (w.fireMode === 'tractor') return 'Hold Beam';
  if (w.fireMode === 'beam' || w.fireMode === 'tether') return `${fmtNum(w.damagePerSec || w.damage)}/s`;
  const d = fmtNum(w.damage, w.damage % 1 !== 0 ? 1 : 0);
  const pellets = w.pelletCount > 1 ? `×${w.pelletCount}` : '';
  const burst = w.burstCount > 1 ? `×${w.burstCount}` : '';
  const ticks = w.lanceTicks > 1 ? `×${w.lanceTicks}` : w.airburstTicks > 1 ? `×${w.airburstTicks}` : '';
  const burn = w.quadBurnDamage ? `+${w.quadBurnDamage} burn` : '';
  return `${d}${pellets}${burst}${ticks}${burn}`;
}

function fmtCadence(w) {
  if (w.isSecondaryBank) {
    return w.secCapMode === 'continuous'
      ? `${w.secCapDrainPerSec || 32}%/s cap`
      : `${w.secCapCost || 20}% cap · ${w.secCapCadence}s`;
  }
  if (w.magSize > 0) return `${w.magSize}rd / ${w.reloadTime}s rel`;
  if (w.chargeTime > 0) return `${w.chargeTime}s chg + ${w.cooldown}s CD`;
  return `${w.cooldown}s CD`;
}

function fmtSpeed(w) {
  if (w.fireMode === 'beam' || w.fireMode === 'tether' || w.fireMode === 'flash_lance' || w.fireMode === 'spinal_siege' || w.fireMode === 'ppd' || w.fireMode === 'capital_ion' || w.fireMode === 'tractor' || w.fireMode === 'cloak') {
    return 'Instant';
  }
  if (w.maxProjectileSpeed && w.maxProjectileSpeed > (w.projectileSpeed || 0)) {
    return `${w.projectileSpeed}→${w.maxProjectileSpeed}`;
  }
  return `${w.projectileSpeed || '—'}`;
}

function fmtRange(w) {
  if (!w.range || w.range >= 90000) return 'Drift';
  return `${w.range}u`;
}

function weaponRow(w) {
  const shd = `${Number((w.shieldDamageMult || 1).toFixed(2))}×`;
  const hull = `${Number((w.hullDamageMult || 1).toFixed(2))}×`;
  const slew = `${Number((w.traverseMult || 1).toFixed(2))}×`;
  const notes = (w.roleLabel || w.summary || '').replace(/\|/g, '/');
  return `| \`${w.id}\` | **${w.name}** | ${w.familyLabel || w.weaponFamily} | ${fmtDamage(w)} | ${shd} / ${hull} | ${fmtCadence(w)} | ${fmtSpeed(w)} | ${fmtRange(w)} | ${slew} | ${computeSustainedDps(w)} | ${notes} |`;
}

function classifyMediumGroup(w) {
  if (w.isSecondaryBank) return 'mmb';
  const role = (w.roleLabel || '').toUpperCase();
  if (role.includes('RMB')) return 'rmb';
  return 'lmb';
}

function classifyLargeGroup(w) {
  const role = (w.roleLabel || '').toUpperCase();
  if (role.includes('RMB')) return 'rmb';
  return 'lmb';
}

function generateSpecTables(HB) {
  const weapons = Object.values(HB.Data.WEAPONS);
  const active = weapons.filter((w) => !w.hiddenInPicker);
  const retired = weapons.filter((w) => w.hiddenInPicker);

  const small = active.filter((w) => w.mountSize === 'small');
  const medLmb = active.filter((w) => w.mountSize === 'medium' && classifyMediumGroup(w) === 'lmb');
  const medRmb = active.filter((w) => w.mountSize === 'medium' && classifyMediumGroup(w) === 'rmb');
  const medMmb = HB.Data.SECONDARY_BANK_IDS.map((id) => HB.Data.WEAPONS[id]).filter(Boolean);
  const largeLmb = active.filter((w) => w.mountSize === 'large' && classifyLargeGroup(w) === 'lmb');
  const largeRmb = active.filter((w) => w.mountSize === 'large' && classifyLargeGroup(w) === 'rmb');

  const hdr =
    '| ID | Name | Family | Base Damage | Shd / Hull | Cadence / Cap | Speed | Range | Slew | Base DPS | Role |\n' +
    '| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |';

  const lines = [];
  lines.push(`_Auto-generated from \`js/data/weapons.js\` & \`js/data/ships.js\` (${HB.VERSION.tag}) by \`node tools/verify_weapons_spec.js --write\`._`);
  lines.push('');

  lines.push('### Small Weapons (Fighter LMB/RMB · Bomber Nose Gun)');
  lines.push(hdr);
  small.forEach((w) => lines.push(weaponRow(w)));
  lines.push('');

  lines.push('### Medium — LMB Primary Weapons (Corvette Prow · Frigate Broadside · Destroyer Twin-Prow)');
  lines.push(hdr);
  medLmb.forEach((w) => lines.push(weaponRow(w)));
  lines.push('');

  lines.push('### Medium — RMB Tactical & Strike Weapons (Bomber Strike Bay · Corvette/Frigate/Destroyer Dorsal Bay)');
  lines.push(hdr);
  medRmb.forEach((w) => lines.push(weaponRow(w)));
  lines.push('');

  lines.push('### Medium — MMB / Space Secondary Capacitor Bank (Core 2-Weapon Roster)');
  lines.push(hdr);
  medMmb.forEach((w) => lines.push(weaponRow(w)));
  lines.push('');

  lines.push('### Large — Cruiser LMB Primary Batteries (4× Broadside Mounts)');
  lines.push(hdr);
  largeLmb.forEach((w) => lines.push(weaponRow(w)));
  lines.push('');

  lines.push('### Large — Cruiser RMB Capital Specials (1× Dorsal Tactical Mount)');
  lines.push(hdr);
  largeRmb.forEach((w) => lines.push(weaponRow(w)));
  lines.push('');

  // Ship class combat table
  const classOrder = [
    { id: 'fighter_mk1', pts: 1 },
    { id: 'bomber_mk1', pts: 2 },
    { id: 'corvette_mk1', pts: 3 },
    { id: 'frigate_mk1', pts: 9 },
    { id: 'destroyer_mk1', pts: 18 },
    { id: 'cruiser_mk1', pts: 27 }
  ];
  lines.push('### Ship Class Combat Envelope & Mount Architecture');
  lines.push('| Class | Pts | Scale / Radius | Max Hull | Quad Shields (F/S/R) | Armor Rating (`MaxAR`) | LMB / RMB / MMB Mounts | MMB Turret TurnRate | Cruise / Boost |');
  lines.push('| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |');
  for (const entry of classOrder) {
    const s = HB.Data.SHIPS[entry.id];
    if (!s) continue;
    const shd = s.quadShields
      ? `${s.quadShields.front}/${s.quadShields.left}/${s.quadShields.rear}`
      : 'None';
    const ar = s.directionalArmor ? `${s.directionalArmor.armorRating}` : '0';
    const mounts = s.mounts || [];
    const lmbN = mounts.filter((m) => m.defaultGroup === 'primary').length;
    const rmbN = mounts.filter((m) => m.defaultGroup === 'secondary').length;
    const mmbMounts = mounts.filter((m) => m.defaultGroup === 'secondary_bank');
    const mmbTurn = mmbMounts.length ? `${mmbMounts[0].turnRate} rad/s` : '—';
    lines.push(
      `| **${s.shipClass}** (\`${s.id}\`) | ${entry.pts}pt | ${s.scale}× / r=${s.radius} | ${s.maxHull} | ${shd} | ${ar} | ${lmbN} / ${rmbN} / ${mmbMounts.length} | ${mmbTurn} | ${s.maxCruiseSpeed} / ${s.maxBoostSpeed} |`
    );
  }
  lines.push('');

  lines.push('### Vaulted / Legacy Weapons (`hiddenInPicker: true` — Full Archive in `WEAPON_VAULT.md`)');
  lines.push('| ID | Name | Size | Reason / Archive Summary |');
  lines.push('| :--- | :--- | :---: | :--- |');
  for (const w of retired) {
    lines.push(`| \`${w.id}\` | ${w.name} | ${w.mountSize} | ${(w.summary || w.roleLabel || 'Vaulted').replace(/\|/g, '/')} |`);
  }

  return lines.join('\n');
}

function auditInvariants(HB) {
  const errors = [];
  const WEAPONS = HB.Data.WEAPONS;
  const SHIPS = HB.Data.SHIPS;
  const FACTIONS = HB.Factions.FACTIONS;

  // Rule 1: Zero hidden ship-vs-ship damage multipliers (e.g. antiStrikeDamageMult)
  for (const [sid, s] of Object.entries(SHIPS)) {
    if (s.antiStrikeDamageMult !== undefined) {
      errors.push(`[Rule 1] Ship '${sid}' defines forbidden ship-specific multiplier 'antiStrikeDamageMult'`);
    }
    if (s.antiFighterDamageMult !== undefined || s.antiCapitalDamageMult !== undefined) {
      errors.push(`[Rule 1] Ship '${sid}' defines forbidden class-vs-class damage multiplier`);
    }
  }

  // Rule 2: Zero-energy weapon discipline
  for (const [wid, w] of Object.entries(WEAPONS)) {
    if (w.hiddenInPicker) continue;
    if (!w.zeroEnergy || (w.energyCost || 0) > 0 || (w.energyPerSec || 0) > 0) {
      errors.push(`[Rule 2] Active weapon '${wid}' violates zero-energy discipline`);
    }
  }

  // Rule 3: No Ion or Plasma weapons on Fighter Small mounts
  for (const [wid, w] of Object.entries(WEAPONS)) {
    if (!w.hiddenInPicker && w.mountSize === 'small' && (w.isIon || w.weaponFamily === 'ion')) {
      errors.push(`[Rule 3] Active Small weapon '${wid}' is Ion (retired from Fighters)`);
    }
    if (!w.hiddenInPicker && w.mountSize === 'small' && w.weaponFamily === 'plasma') {
      errors.push(`[Rule 3] Active Small weapon '${wid}' is Plasma (Fighters use anti-fighter Ballistic/Ordnance)`);
    }
  }

  // Rule 4: No ship-piercing direct weapons
  for (const [wid, w] of Object.entries(WEAPONS)) {
    if (!w.hiddenInPicker && w.pierceShips) {
      errors.push(`[Rule 4] Active weapon '${wid}' enables pierceShips (shots must stop on shield/hull)`);
    }
  }

  // Rule 5: Core Roster (exact 2 choices per Mouse Button x Mount Role: Bomber Strike Bay uses rocket_salvo vs siphon_tether; Warship RMB uses flanker_missiles vs siphon_tether)
  const expectedCore = [
    'ballistic_stream',
    'shrapnel_cone',
    'dumbfire_rocket',
    'swarm_missile',
    'plasma_bolt',
    'railgun',
    'flanker_missiles',
    'rocket_salvo',
    'siphon_tether',
    'heavy_rotary',
    'plasma_battery',
    'photon_torpedo',
    'mass_driver',
    'spinal_siege',
    'macross_swarm'
  ];
  const actualActive = Object.values(WEAPONS)
    .filter((w) => !w.hiddenInPicker)
    .map((w) => w.id)
    .sort();
  if (JSON.stringify(actualActive) !== JSON.stringify(expectedCore.slice().sort())) {
    errors.push(
      `[Rule 5] Active Core-14 roster mismatch: expected ${JSON.stringify(expectedCore.slice().sort())}, got ${JSON.stringify(actualActive)}`
    );
  }
  const expectedMmb = ['heavy_rotary', 'plasma_battery'];
  const actualMmb = HB.Data.SECONDARY_BANK_IDS || [];
  if (JSON.stringify(actualMmb) !== JSON.stringify(expectedMmb)) {
    errors.push(`[Rule 5] SECONDARY_BANK_IDS mismatch: expected ${JSON.stringify(expectedMmb)}, got ${JSON.stringify(actualMmb)}`);
  }
  if (!WEAPONS.flak_cannon || !WEAPONS.flak_cannon.hiddenInPicker) {
    errors.push(`[Rule 5] flak_cannon must remain hiddenInPicker: true`);
  }

  // Rule 6 & 7: Active MMB weapons have real traverseMult + distinct Anti-Strike vs Anti-Warship splits
  for (const id of expectedMmb) {
    const w = WEAPONS[id];
    if (!w) {
      errors.push(`[Rule 6] Missing MMB weapon '${id}'`);
      continue;
    }
    if (w.hiddenInPicker) errors.push(`[Rule 6] Active MMB weapon '${id}' is hiddenInPicker`);
    if (!w.preserveDamageMults) errors.push(`[Rule 6] Active MMB weapon '${id}' must set preserveDamageMults: true`);
    if (!(w.traverseMult > 0)) errors.push(`[Rule 6] Active MMB weapon '${id}' missing traverseMult`);
  }
  if (WEAPONS.heavy_rotary && !(WEAPONS.heavy_rotary.traverseMult >= 1.5 && WEAPONS.heavy_rotary.hullDamageMult >= 1.35 && WEAPONS.heavy_rotary.shieldDamageMult <= 0.75)) {
    errors.push(`[Rule 7] heavy_rotary must be fast-slew anti-hull CIWS (traverseMult>=1.5, hull>=1.35, shd<=0.75)`);
  }
  if (WEAPONS.plasma_battery && !(WEAPONS.plasma_battery.traverseMult < 1.0 && WEAPONS.plasma_battery.shieldDamageMult >= 1.30)) {
    errors.push(`[Rule 7] plasma_battery must be moderate-slew anti-shield support (traverseMult<1.0, shd>=1.30)`);
  }

  // Rule 8 & 9: Family consistency (Plasma anti-shield, Ion shield-blocked)
  const validFams = new Set(['plasma', 'laser', 'railgun', 'ballistic', 'ordnance', 'ion', 'exotic']);
  for (const [wid, w] of Object.entries(WEAPONS)) {
    if (w.hiddenInPicker) continue;
    if (!validFams.has(w.weaponFamily)) {
      errors.push(`[Rule 8] Active weapon '${wid}' has invalid weaponFamily '${w.weaponFamily}'`);
    }
    if (w.weaponFamily === 'plasma' && !w.isIon && !w.isShieldDisruptor && !w.isBreacher && !w.isPpd) {
      if ((w.shieldDamageMult || 1) < 1.25) {
        errors.push(`[Rule 8] Plasma weapon '${wid}' should have shieldDamageMult >= 1.25 (got ${w.shieldDamageMult})`);
      }
    }
    if (w.weaponFamily === 'ion' || w.isIon) {
      if ((w.shieldDamageMult || 1) > 0.2) {
        errors.push(`[Rule 9] Ion weapon '${wid}' must be blocked/heavily resisted by shields (shd <= 0.20, got ${w.shieldDamageMult})`);
      }
    }
  }

  // Rule 10: No vaulted/retired weapon in active ship presets, base ship mounts, or faction weapon pools
  for (const [sid, s] of Object.entries(SHIPS)) {
    for (const m of s.mounts || []) {
      if (m.defaultWeapon && (!WEAPONS[m.defaultWeapon] || WEAPONS[m.defaultWeapon].hiddenInPicker)) {
        errors.push(`[Rule 10] Ship '${sid}' mount '${m.id}' references vaulted/missing weapon '${m.defaultWeapon}'`);
      }
    }
    for (const wid of s.weaponLoadout || []) {
      if (!WEAPONS[wid] || WEAPONS[wid].hiddenInPicker) {
        errors.push(`[Rule 10] Ship '${sid}' weaponLoadout references vaulted/missing weapon '${wid}'`);
      }
    }
  }
  const presetTables = [
    ['FIGHTER_PRESETS', HB.Data.FIGHTER_PRESETS],
    ['BOMBER_PRESETS', HB.Data.BOMBER_PRESETS],
    ['CORVETTE_PRESETS', HB.Data.CORVETTE_PRESETS],
    ['FRIGATE_PRESETS', HB.Data.FRIGATE_PRESETS],
    ['DESTROYER_PRESETS', HB.Data.DESTROYER_PRESETS],
    ['CRUISER_PRESETS', HB.Data.CRUISER_PRESETS]
  ];
  for (const [tName, tbl] of presetTables) {
    for (const [pid, p] of Object.entries(tbl || {})) {
      const wIds = [];
      if (p.primary) wIds.push(p.primary);
      if (p.secondary) wIds.push(p.secondary);
      if (p.mounts) {
        for (const m of Object.values(p.mounts)) {
          if (m && m.weaponId) wIds.push(m.weaponId);
        }
      }
      for (const wid of wIds) {
        if (!WEAPONS[wid] || WEAPONS[wid].hiddenInPicker) {
          errors.push(`[Rule 10] Preset ${tName}.${pid} references vaulted/missing weapon '${wid}'`);
        }
      }
    }
  }
  for (const [fid, f] of Object.entries(FACTIONS || {})) {
    for (const sz of ['small', 'medium', 'large']) {
      for (const wid of (f.weapons && f.weapons[sz]) || []) {
        if (!WEAPONS[wid] || WEAPONS[wid].hiddenInPicker) {
          errors.push(`[Rule 10] Faction '${fid}' ${sz} pool references vaulted/missing weapon '${wid}'`);
        }
      }
    }
  }

  // Rule 11: Check game.js for forbidden antiStrikeDamageMult references
  const gameJs = fs.readFileSync(path.join(ROOT, 'js/game/game.js'), 'utf8');
  if (gameJs.includes('antiStrikeDamageMult')) {
    errors.push(`[Rule 1] js/game/game.js still references forbidden 'antiStrikeDamageMult'`);
  }

  return errors;
}

function main() {
  const HB = loadGameData();
  const errors = auditInvariants(HB);
  const generated = generateSpecTables(HB);

  if (!fs.existsSync(SPEC_PATH)) {
    console.error(`ERROR: ${SPEC_PATH} does not exist.`);
    process.exit(1);
  }
  const curDoc = fs.readFileSync(SPEC_PATH, 'utf8');
  const bIdx = curDoc.indexOf(BEGIN_MARKER);
  const eIdx = curDoc.indexOf(END_MARKER);
  if (bIdx === -1 || eIdx === -1 || eIdx < bIdx) {
    console.error(`ERROR: ${SPEC_PATH} is missing ${BEGIN_MARKER} / ${END_MARKER} markers.`);
    process.exit(1);
  }

  const nextDoc =
    curDoc.slice(0, bIdx + BEGIN_MARKER.length) +
    '\n' +
    generated +
    '\n' +
    curDoc.slice(eIdx);

  if (WRITE_MODE) {
    fs.writeFileSync(SPEC_PATH, nextDoc, 'utf8');
    console.log(`[SPEC WRITE] Updated live tables in WEAPONS_SPEC.md (${HB.VERSION.tag})`);
  } else if (nextDoc !== curDoc) {
    errors.push(
      `[Rule 11] WEAPONS_SPEC.md live tables are out of sync with js/data/weapons.js or js/data/ships.js — run: node tools/verify_weapons_spec.js --write`
    );
  }

  if (errors.length > 0) {
    console.error(`\n[WEAPONS SPEC FAILED] ${errors.length} violation(s):`);
    for (const e of errors) console.error('  - ' + e);
    process.exit(1);
  }

  const activeCount = Object.values(HB.Data.WEAPONS).filter((w) => !w.hiddenInPicker).length;
  const retiredCount = Object.values(HB.Data.WEAPONS).filter((w) => w.hiddenInPicker).length;
  console.log(
    `[WEAPONS SPEC OK] ${activeCount} active weapons · ${retiredCount} retired · 11/11 design invariants passed · WEAPONS_SPEC.md in sync (${HB.VERSION.tag})`
  );
}

main();
