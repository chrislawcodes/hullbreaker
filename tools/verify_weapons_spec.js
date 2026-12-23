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
const { loadGame } = require('./lib/headless');
const { fmtNum: rawFmtNum } = require('./lib/stats');

const ROOT = path.resolve(__dirname, '..');
const SPEC_PATH = path.join(ROOT, 'WEAPONS_SPEC.md');
const WRITE_MODE = process.argv.includes('--write');

const BEGIN_MARKER = '<!-- BEGIN GENERATED WEAPONS SPEC -->';
const END_MARKER = '<!-- END GENERATED WEAPONS SPEC -->';

function loadGameData() {
  const files = [
    'js/data/version.js',
    'js/engine/math.js',
    'js/engine/rng.js',
    'js/engine/storage.js',
    'js/data/palette.js',
    'js/engine/physics.js',
    'js/engine/targeting.js',
    'js/data/weapons.js',
    'js/data/factions.js',
    'js/data/subsystems.js',
    'js/data/ships.js',
    'js/data/sprites.js',
    'js/game/hull_parts.js',
    'js/game/particles.js',
    'js/game/ship.js',
    'js/combat/weapon_battery.js'
  ];
  return loadGame({ realm: 'global', files }).HB;
}

function fmtNum(v, decimals = 0) {
  if (v === undefined || v === null || !isFinite(v)) return '—';
  return String(Number(rawFmtNum(v, decimals)));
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
    { id: 'fighter_mk1', pts: '1pt' },
    { id: 'bomber_mk1', pts: '2pt' },
    { id: 'corvette_mk1', pts: '3pt' },
    { id: 'freighter_mk1', pts: 'Convoy' },
    { id: 'frigate_mk1', pts: '9pt' },
    { id: 'destroyer_mk1', pts: '18pt' },
    { id: 'cruiser_mk1', pts: '27pt' }
  ];
  lines.push('### Ship Class Combat Envelope & Mount Architecture');
  lines.push('| Class | Pts | Scale / Radius | Max Hull | Quad Shields (F/S/R) | Armor (F/S/R · `MaxAR`) | LMB / RMB / MMB Mounts | MMB Turret TurnRate | Cruise / Boost | Breakup Pcs |');
  lines.push('| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |');
  for (const entry of classOrder) {
    const s = HB.Data.SHIPS[entry.id];
    if (!s) continue;
    const shd = s.quadShields
      ? `${s.quadShields.front}/${s.quadShields.left}/${s.quadShields.rear}`
      : 'None';
    const arm = s.directionalArmor
      ? `${s.directionalArmor.front}/${s.directionalArmor.left}/${s.directionalArmor.rear} · AR ${s.directionalArmor.armorRating}`
      : 'None · AR 0';
    const mounts = s.mounts || [];
    const lmbN = mounts.filter((m) => m.defaultGroup === 'primary').length;
    const rmbN = mounts.filter((m) => m.defaultGroup === 'secondary').length;
    const mmbMounts = mounts.filter((m) => m.defaultGroup === 'secondary_bank');
    const mmbTurn = mmbMounts.length ? `${mmbMounts[0].turnRate} rad/s` : '—';
    const layout = HB.HullParts ? HB.HullParts.getShipLayout(s.id, s.shipClass, 42) : null;
    const pcs = layout && layout.allKeys ? `${layout.allKeys.length}` : '—';
    lines.push(
      `| **${s.shipClass}** (\`${s.id}\`) | ${entry.pts} | ${s.scale}× / r=${s.radius} | ${s.maxHull} | ${shd} | ${arm} | ${lmbN} / ${rmbN} / ${mmbMounts.length} | ${mmbTurn} | ${s.maxCruiseSpeed} / ${s.maxBoostSpeed} | ${pcs} |`
    );
  }
  lines.push('');

  // Live all-class weapon-vs-ship combat breakpoint tables (simulated directly through Ship.applyHit)
  const orderedCoreWeapons = [...small, ...medLmb, ...medRmb, ...medMmb, ...largeLmb, ...largeRmb];
  lines.push(...generateBreakpointTables(HB, orderedCoreWeapons));

  lines.push('### Vaulted / Legacy Weapons (`hiddenInPicker: true` — Full Archive in `WEAPON_VAULT.md`)');
  lines.push('| ID | Name | Size | Reason / Archive Summary |');
  lines.push('| :--- | :--- | :---: | :--- |');
  for (const w of retired) {
    lines.push(`| \`${w.id}\` | ${w.name} | ${w.mountSize} | ${(w.summary || w.roleLabel || 'Vaulted').replace(/\|/g, '/')} |`);
  }

  return lines.join('\n');
}

function fmtStep(step, isBeam) {
  if (step === null || step === undefined) return '—';
  if (!isBeam) return String(step);
  const sec = step * 0.25;
  return `${Number(sec.toFixed(sec % 1 === 0 ? 0 : 1))}s`;
}

function simulateWeaponVsShip(HB, shipDefId, w) {
  const ship = new HB.Ship({ shipDefId, factionId: 'neutral', x: 0, y: 0, angle: 0, team: 'enemy' });
  ship.hullBreakSeed = 42;
  ship._hullPartLayout = null;
  const half = ship.getHullDrawSize() * 0.5;
  const isBeam = Boolean(w.fireMode === 'beam' || w.fireMode === 'tether');
  const pellets = isBeam
    ? 1
    : (w.pelletCount > 1 ? w.pelletCount : 1) *
      (w.burstCount > 1 ? w.burstCount : 1) *
      (w.lanceTicks > 1 ? w.lanceTicks : 1) *
      (w.airburstTicks > 1 ? w.airburstTicks : 1);
  const perHitDmg = isBeam ? (w.damagePerSec || w.damage || 28) * 0.25 : (w.damage || 10);
  const burnTotal = !isBeam && w.quadBurnDamage > 0 ? w.quadBurnDamage : 0;

  const isCruiser = ship.def.shipClass === 'Cruiser';
  const hitPoints = isCruiser
    ? [
        [-half * 0.30, -half * 0.35],
        [-half * 0.15, -half * 0.35],
        [half * 0.18, -half * 0.35]
      ]
    : [[-half * 0.15, -half * 0.42]];

  const maxSteps = isBeam ? 4800 : 1500;
  let step = 0;
  let shieldDown = ship.hasQuadShields ? null : undefined;
  let armorOff = ship.hasDirectionalArmor ? null : undefined;
  const mountOffSteps = [];
  const gunShearSteps = [];
  let wingShear = null;
  let kill = null;

  const seenOffline = new Set();
  const seenDetached = new Set();
  const seenShattered = new Set();

  const recordMilestones = (curStep, res) => {
    if (shieldDown === null && ship.shields && ship.shields.left <= 0) shieldDown = curStep;
    if (armorOff === null && ship.armor && ship.armor.left <= 0) armorOff = curStep;
    for (let i = 0; i < ship.weapons.length; i++) {
      const sl = ship.weapons[i];
      if (sl.armorArc === 'left' && sl.offline && !seenOffline.has(sl.mount.id)) {
        seenOffline.add(sl.mount.id);
        mountOffSteps.push(curStep);
      }
    }
    if (ship.def.shipClass === 'Bomber' && wingShear === null && ship.detachedParts && ship.detachedParts.left) {
      wingShear = curStep;
    }
    if (ship.detachedParts) {
      for (const pk of Object.keys(ship.detachedParts)) {
        if (!ship.detachedParts[pk] || seenDetached.has(pk)) continue;
        seenDetached.add(pk);
        if (ship.hasDirectionalArmor && !(res && res.armorStripped)) {
          gunShearSteps.push(curStep);
        }
      }
    }
    if (ship.shatteredParts) {
      for (const pk of Object.keys(ship.shatteredParts)) {
        if (!ship.shatteredParts[pk] || seenShattered.has(pk)) continue;
        seenShattered.add(pk);
        gunShearSteps.push(curStep);
      }
    }
    if (kill === null && (!ship.alive || ship.hull <= 0)) kill = curStep;
  };

  while (step < maxSteps && ship.alive && ship.hull > 0) {
    step++;
    const pt = hitPoints[(step - 1) % hitPoints.length];
    for (let p = 0; p < pellets; p++) {
      if (!ship.alive || ship.hull <= 0) break;
      const res = ship.applyHit({
        x: pt[0],
        y: pt[1],
        damage: perHitDmg,
        weapon: w,
        continuous: isBeam,
        skipRepairReset: true
      });
      recordMilestones(step, res);
    }
    if (burnTotal > 0 && ship.alive && ship.hull > 0) {
      const burnWeapon = { id: 'quad_burn', shieldDamageMult: 1.0, hullDamageMult: 1.0 };
      for (let b = 0; b < 4; b++) {
        if (!ship.alive || ship.hull <= 0) break;
        const res = ship.applyHit({
          x: pt[0],
          y: pt[1],
          damage: burnTotal / 4,
          weapon: burnWeapon,
          continuous: true,
          skipRepairReset: true,
          isBurnTick: true
        });
        recordMilestones(step, res);
      }
    }
  }

  return {
    isBeam,
    shieldDown,
    armorOff,
    mountOffSteps,
    gunShearSteps,
    wingShear,
    kill
  };
}

function fmtWeaponLabel(w) {
  const sz = w.mountSize === 'small' ? 'S' : w.mountSize === 'large' ? 'L' : 'M';
  const roleUpper = (w.roleLabel || '').toUpperCase();
  const isSmallRmb = w.mountSize === 'small' && (w.id === 'dumbfire_rocket' || w.id === 'swarm_missile' || w.weaponFamily === 'ordnance');
  const role = w.isSecondaryBank
    ? 'MMB'
    : isSmallRmb || roleUpper.includes('RMB')
      ? 'RMB'
      : 'LMB';
  return `**${w.name}** (${sz}·${role})`;
}

function generateBreakpointTables(HB, orderedWeapons) {
  const out = [];
  out.push('### Live Combat Breakpoints — Hits to Shield Down / Armor Off / Offline / Shear / Kill');
  out.push(
    '_Simulated directly through `Ship.applyHit` on unscaled Base Chassis (`Treaty ~0.86×`, `Freehold ~1.05×`, `Concord ~1.28×` hull) hitting the **Port flank** from 100% fresh shields with no shield regen between volleys. Counts are cumulative full volleys/shots (continuous beams like **Ion Beam** are in seconds)._'
  );
  out.push('');

  // 1. Combined Strike Craft table (Fighter + Bomber)
  const fighterDef = HB.Data.SHIPS.fighter_mk1;
  const bomberDef = HB.Data.SHIPS.bomber_mk1;
  out.push(
    `#### Strike Craft — **Fighter** (\`${fighterDef.maxHull}\` hull · 4 pcs on death) & **Bomber** (\`${bomberDef.maxHull}\` hull · 4 pcs, wings shear at ≤58% hull)`
  );
  out.push('| Weapon | Volley | Fighter Kill | Bomber Wing Shear | Bomber Kill |');
  out.push('| :--- | :---: | :---: | :---: | :---: |');
  for (const w of orderedWeapons) {
    const fRes = simulateWeaponVsShip(HB, 'fighter_mk1', w);
    const bRes = simulateWeaponVsShip(HB, 'bomber_mk1', w);
    out.push(
      `| ${fmtWeaponLabel(w)} | ${fmtDamage(w)} | ${fmtStep(fRes.kill, fRes.isBeam)} | ${fmtStep(bRes.wingShear, bRes.isBeam)} | ${fmtStep(bRes.kill, bRes.isBeam)} |`
    );
  }
  out.push('');

  // 2. Armored Warships & Freighter (Port flank, fresh shield -> kill)
  const armoredClasses = [
    { id: 'corvette_mk1', note: 'Armor 0 → armor-plate shatter · 1 port wing mount (`wing_port`) · 6 pcs', multiGun: false, hasPortGun: true },
    { id: 'freighter_mk1', note: 'Armor 0 → `left` cargo pods shear immediately · no port mounts · 6 pcs', multiGun: false, hasPortGun: false },
    { id: 'frigate_mk1', note: 'Armor 0 → unarmed `left_fore` slab shears · 1 port gun sponson (`left_aft`) · 8 pcs', multiGun: false, hasPortGun: true },
    { id: 'destroyer_mk1', note: 'Armor 0 → unarmed `left_aft` wing shears · 1 port gun wing (`left_fore`) · 10 pcs', multiGun: false, hasPortGun: true },
    { id: 'cruiser_mk1', note: 'Armor 0 → armor-plate shatter · 3 port broadside guns peel sequentially (`85/70/55%` offline → `66/51/36%` shear) · 12 pcs', multiGun: true, hasPortGun: true }
  ];

  for (const cfg of armoredClasses) {
    const s = HB.Data.SHIPS[cfg.id];
    if (!s) continue;
    const mThresh = Math.max(35, Math.round(s.maxHull * 0.15));
    const gThresh = Math.max(55, Math.round(s.maxHull * 0.34));
    out.push(
      `#### **${s.shipClass}** (\`${s.id}\`) — Port Shield \`${s.quadShields.left}\` · Armor \`${s.directionalArmor.left}\` (AR \`${s.directionalArmor.armorRating}\`) · Hull \`${s.maxHull}\` · Offline \`${mThresh}\` / Shear \`${gThresh}\``
    );
    out.push(`_${cfg.note}_`);
    if (cfg.multiGun) {
      out.push('| Weapon | Volley | Shield Down | Armor Off | Mounts Offline (85/70/55%) | Gun Slabs Shear (66/51/36%) | Destroyed |');
      out.push('| :--- | :---: | :---: | :---: | :---: | :---: | :---: |');
    } else if (cfg.hasPortGun) {
      out.push('| Weapon | Volley | Shield Down | Armor Off | Mount Offline (~85%) | Gun Shear (~66%) | Destroyed |');
      out.push('| :--- | :---: | :---: | :---: | :---: | :---: | :---: |');
    } else {
      out.push('| Weapon | Volley | Shield Down | Armor Off *(Pods Shear)* | Destroyed |');
      out.push('| :--- | :---: | :---: | :---: | :---: |');
    }

    for (const w of orderedWeapons) {
      const r = simulateWeaponVsShip(HB, cfg.id, w);
      const sd = fmtStep(r.shieldDown, r.isBeam);
      const ao = fmtStep(r.armorOff, r.isBeam);
      const kl = fmtStep(r.kill, r.isBeam);
      if (cfg.multiGun) {
        const mo = r.mountOffSteps.length
          ? r.mountOffSteps.slice(0, 3).map((v) => fmtStep(v, r.isBeam)).join(' / ')
          : '—';
        const gs = r.gunShearSteps.length
          ? r.gunShearSteps.slice(0, 3).map((v) => fmtStep(v, r.isBeam)).join(' / ')
          : '—';
        out.push(`| ${fmtWeaponLabel(w)} | ${fmtDamage(w)} | ${sd} | ${ao} | ${mo} | ${gs} | ${kl} |`);
      } else if (cfg.hasPortGun) {
        const mo = r.mountOffSteps.length ? fmtStep(r.mountOffSteps[0], r.isBeam) : '—';
        const gs = r.gunShearSteps.length ? fmtStep(r.gunShearSteps[0], r.isBeam) : '—';
        out.push(`| ${fmtWeaponLabel(w)} | ${fmtDamage(w)} | ${sd} | ${ao} | ${mo} | ${gs} | ${kl} |`);
      } else {
        out.push(`| ${fmtWeaponLabel(w)} | ${fmtDamage(w)} | ${sd} | ${ao} | ${kl} |`);
      }
    }
    out.push('');
  }

  return out;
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
  // v0.19.15: hull floor 1.35 -> 1.1 (flat class-agnostic nerf 1.5 -> 1.15; no per-ship-type damage rules)
  if (WEAPONS.heavy_rotary && !(WEAPONS.heavy_rotary.traverseMult >= 1.5 && WEAPONS.heavy_rotary.hullDamageMult >= 1.1 && WEAPONS.heavy_rotary.shieldDamageMult <= 0.75)) {
    errors.push(`[Rule 7] heavy_rotary must be fast-slew anti-hull CIWS (traverseMult>=1.5, hull>=1.1, shd<=0.75)`);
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

  // Rule 12: Zero ship-class combat rules & constant turret tracking by mount size
  const forbiddenShipFields = [
    'antiFighterConeMult',
    'antiFighterAimError',
    'antiFighterHitBonus'
  ];
  const mountRates = HB.Data.MOUNT_TURN_RATES;
  if (!mountRates || !(mountRates.small > 0 && mountRates.medium > 0 && mountRates.large > 0)) {
    errors.push(`[Rule 12] HB.Data.MOUNT_TURN_RATES must define constant small/medium/large turn rates`);
  }
  for (const [sid, s] of Object.entries(SHIPS)) {
    for (const f of forbiddenShipFields) {
      if (s[f] !== undefined) {
        errors.push(`[Rule 12] Ship '${sid}' defines forbidden ship-class rule field '${f}'`);
      }
    }
    if (mountRates) {
      for (const m of s.mounts || []) {
        if ((m.turnRate || 0) > 0 && m.turnRate !== mountRates[m.size]) {
          errors.push(
            `[Rule 12] Ship '${sid}' mount '${m.id}' (${m.size}) turnRate=${m.turnRate} != MOUNT_TURN_RATES.${m.size} (${mountRates[m.size]})`
          );
        }
      }
    }
  }
  const forbiddenWeaponFields = ['proximityWarshipOnly', 'antiFighter', 'bomberOnly', 'warshipOnly', 'prowHunterOnly'];
  for (const [wid, w] of Object.entries(WEAPONS)) {
    for (const f of forbiddenWeaponFields) {
      if (w[f] !== undefined) {
        errors.push(`[Rule 12] Weapon '${wid}' defines forbidden ship-class field '${f}'`);
      }
    }
  }
  const combatFiles = [
    'js/combat/weapon_battery.js',
    'js/combat/hit_resolver.js',
    'js/combat/weapon_behaviors.js',
    'js/game/projectile.js'
  ];
  for (const rel of combatFiles) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    // Allow passing shipClass solely to HullParts callout label formatters; forbid any shipClass comparison/branching
    if (/shipClass\s*(===|!==|==|!=)/.test(src)) {
      errors.push(`[Rule 12] ${rel} branches on shipClass — combat mechanics must be ship-class-agnostic`);
    }
    if (/(cruiserVsFighter|antiFighter(?:ConeMult|AimError|HitBonus)|proximityWarshipOnly)/.test(src)) {
      errors.push(`[Rule 12] ${rel} references forbidden ship-class combat rule identifier`);
    }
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
    `[WEAPONS SPEC OK] ${activeCount} active weapons · ${retiredCount} retired · 12/12 design invariants passed · WEAPONS_SPEC.md in sync (${HB.VERSION.tag})`
  );
}

main();
