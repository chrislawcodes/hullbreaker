#!/usr/bin/env node
'use strict';

/**
 * BITTER ORBIT — Overnight Comprehensive AI & Balance Pass
 *
 * High-power statistical balance, 10-level AI ladder, and degenerate-strategy exploit suite
 * running the EXACT production engine headlessly in Node.js worker threads with deterministic
 * Mulberry32 seeding and symmetric side-swapping (zero spawn-side or update-order bias):
 *
 *   - Block 1 (same_class):  Live Core-15 1v1 preset round-robins (all 6 classes) + Squads
 *   - Block 2 (cross_class): Equal-point multi-ship parity (1/2/3/9/18/27pt)
 *   - Block 3 (factions):    Faction base-hull parity (Treaty / Concord / Farline)
 *   - Block 4 (ai_ladder):   10-Level AI Skill Ladder (Lv 1..10) across Fighter, Bomber,
 *                            Corvette, and Frigate + Bomber anti-Frigate strike ladder
 *   - Block 5 (degenerate):  Adversarial / Degenerate Strategy Stress-Test Matrix (kiting,
 *                            backpedal, Thermite sniping, spin-shield, Q-flicker, etc.)
 *                            pitted against BOTH Veteran (Lv 6) and Ace (Lv 10) AI to expose
 *                            broken weapon/ship mechanics and verify AI counterplay!
 *
 * Usage:
 *   node tools/balance/overnight_balance_pass.js [--runs=40] [--ladder-duels=2] [--exploit-runs=20] \
 *     [--block=all|same_class|cross_class|factions|ai_ladder|degenerate] \
 *     [--workers=4] [--out=report.json] [--md=report.md]
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const { createHeadlessGame, loadScriptSources } = require('../lib/headless');
const { wilsonCI } = require('../lib/stats');

const ROOT = path.resolve(__dirname, '..', '..');

function createHeadlessEngine(scriptSources, initialSeed) {
  return createHeadlessGame({
    seed: initialSeed,
    sources: scriptSources,
    realm: 'global',
    localStorage: true,
    mockImage: true,
    stubVisuals: true,
    gameStubs: ['_applyPlayerInputs', '_finishMatch']
  });
}

function getSepX(sideA, sideB) {
  const all = sideA.concat(sideB);
  let maxRank = 0;
  for (const s of all) {
    const r =
      s.hull === 'cruiser_mk1'
        ? 5
        : s.hull === 'destroyer_mk1'
          ? 4
          : s.hull === 'frigate_mk1'
            ? 3
            : s.hull === 'corvette_mk1'
              ? 2
              : s.hull === 'bomber_mk1'
                ? 1
                : 0;
    if (r > maxRank) maxRank = r;
  }
  if (maxRank >= 5) return 1280;
  if (maxRank >= 4) return 1150;
  if (maxRank >= 3) return 1020;
  if (maxRank >= 2) return 780;
  return 620;
}

function getMaxTime(sideA, sideB) {
  const all = sideA.concat(sideB);
  const hasCapital = all.some(
    (s) => s.hull === 'cruiser_mk1' || s.hull === 'destroyer_mk1' || s.hull === 'frigate_mk1'
  );
  if (hasCapital) return 210;
  const hasCorvette = all.some((s) => s.hull === 'corvette_mk1');
  if (hasCorvette) return 150;
  return 110;
}

function buildShipSpecOpts(HB, spec, team, factionId, diplomacy, id, name, x, y, angle, colors) {
  return HB.Sim.buildShipOpts(spec, {
    team,
    factionId,
    diplomacy,
    id,
    name,
    x,
    y,
    angle,
    colors
  });
}

// =========================================================================
// ADVERSARIAL / DEGENERATE STRATEGY BOT DRIVERS (BLOCK 5)
// =========================================================================
function findNearestLiving(ship, enemies) {
  let best = null;
  let bestD = Infinity;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (!e || !e.alive) continue;
    const d = Math.hypot(e.body.x - ship.body.x, e.body.y - ship.body.y);
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  return { target: best, dist: bestD };
}

function driveDegenerateShip(HB, game, sA, enemies, botType, dt) {
  if (!sA || !sA.alive) return;
  const { target: sB, dist } = findNearestLiving(sA, enemies);
  if (!sB) {
    sA.controls.thrust = 0;
    sA.controls.turn = 0;
    sA.controls.boost = false;
    sA.controls.firePrimary = false;
    sA.controls.fireSecondary = false;
    sA.controls.fireSecondaryBank = false;
    return;
  }

  const dx = sB.body.x - sA.body.x;
  const dy = sB.body.y - sA.body.y;
  const angToB = Math.atan2(dy, dx);
  const awayAng = HB.Math.normalizeAngle(angToB + Math.PI);

  let leadSpd = 1050;
  let leadInherit = 0.25;
  let priRange = 1200;
  for (let i = 0; i < sA.weapons.length; i++) {
    const sl = sA.weapons[i];
    if (sl.controlGroup === 'primary' && sl.def && (sl.def.aiLeadSpeed || sl.def.projectileSpeed)) {
      const sp = sl.def.aiLeadSpeed || sl.def.projectileSpeed;
      if (sl.def.range) priRange = sl.def.range;
      if (sp < 5000) {
        leadSpd = sp;
        leadInherit = typeof sl.def.inheritVelocityFactor === 'number' ? sl.def.inheritVelocityFactor : 0.25;
        break;
      }
    }
  }
  const leadT = Math.min(1.5, dist / Math.max(220, leadSpd));
  const aimX = sB.body.x + ((sB.body.vx || 0) - (sA.body.vx || 0) * leadInherit) * leadT;
  const aimY = sB.body.y + ((sB.body.vy || 0) - (sA.body.vy || 0) * leadInherit) * leadT;
  const leadAng = Math.atan2(aimY - sA.body.y, aimX - sA.body.x);

  const driveSecBank = (smartPd) => {
    sA.controls.fireSecondaryBank = false;
    sA.controls.secondaryAimWorldX = null;
    sA.controls.secondaryAimWorldY = null;
    if (!sA.usesSecondaryCapacitor || sA.secCapLocked) return;
    const bDef = sA.getSecondaryBankWeaponDef ? sA.getSecondaryBankWeaponDef() : null;
    if (!bDef) return;
    const bRange = bDef.range || 750;
    if (smartPd && game.world.projectiles) {
      let bestP = null;
      let bestD = bRange;
      for (let i = 0; i < game.world.projectiles.length; i++) {
        const pr = game.world.projectiles[i];
        if (!pr.alive || pr.team === sA.team || !pr.isInterceptable || !pr.isInterceptable()) continue;
        const pd = Math.hypot(pr.x - sA.body.x, pr.y - sA.body.y);
        if (pd < bestD) {
          bestD = pd;
          bestP = pr;
        }
      }
      if (bestP) {
        sA.controls.secondaryAimWorldX = bestP.x;
        sA.controls.secondaryAimWorldY = bestP.y;
        sA.controls.fireSecondaryBank = true;
        return;
      }
    }
    if (dist <= bRange * 0.96 + (sB.body.radius || 0) && (sA.secCap || 0) >= (smartPd ? 22 : 10)) {
      sA.controls.secondaryAimWorldX = aimX;
      sA.controls.secondaryAimWorldY = aimY;
      sA.controls.fireSecondaryBank = true;
    }
  };

  const fireTurretsReady = (priTol, secTol) => {
    let canPri = false;
    let canSec = false;
    for (let i = 0; i < sA.weapons.length; i++) {
      const sl = sA.weapons[i];
      if (!sl || sl.offline || sl.controlGroup === 'secondary_bank' || sl.controlGroup === 'auto') continue;
      const w = sl.def;
      if (!w || w.isCloak) continue;
      const rng = (w.range || 800) + (sB.body.radius || 0);
      if (dist > rng * 0.97) continue;
      if (sl.cooldownTimer > 0.05 && !sl.tetherActive && !sl.beamActive) continue;
      const mPos = sA.getMountWorldPos ? sA.getMountWorldPos(sl) : { x: sA.body.x, y: sA.body.y };
      const wSpd = w.aiNoLead || w.projectileSpeed >= 5000 ? 9999 : w.aiLeadSpeed || w.projectileSpeed || 800;
      const wt = wSpd > 5000 ? 0 : Math.min(1.5, dist / Math.max(220, wSpd));
      const wInherit = typeof w.inheritVelocityFactor === 'number' ? w.inheritVelocityFactor : 0.25;
      const tx = sB.body.x + ((sB.body.vx || 0) - (sA.body.vx || 0) * wInherit) * wt;
      const ty = sB.body.y + ((sB.body.vy || 0) - (sA.body.vy || 0) * wInherit) * wt;
      const wantAng = Math.atan2(ty - mPos.y, tx - mPos.x);
      const curAng = sl.mount && sl.mount.kind === 'turret' ? sl.worldAimAngle : sA.body.angle;
      const rel = Math.abs(HB.Math.angleDelta(curAng, wantAng));
      if (sl.controlGroup === 'primary' && rel <= priTol) canPri = true;
      if (sl.controlGroup === 'secondary' && rel <= secTol) canSec = true;
    }
    sA.controls.firePrimary = canPri;
    sA.controls.fireSecondary = canSec;
  };

  sA.controls.aimWorldX = aimX;
  sA.controls.aimWorldY = aimY;
  sA.controls.markedTarget = sB;
  sA.controls.boost = false;

  // 1) Fighter / Strike-Craft Max-Range Kiter (boost away, flip to fire Autocannon/Interceptors at edge of range)
  if (botType === 'fighter_max_kiter') {
    const wantMin = 560;
    const wantMax = 740;
    const invD = dist > 1 ? 1 / dist : 0;
    const closingSpd = ((sB.body.vx - sA.body.vx) * (-dx) + (sB.body.vy - sA.body.vy) * (-dy)) * invD;
    let desiredAng = leadAng;
    let thrust = -1.0;
    let boost = false;
    if (dist < wantMin && closingSpd > -80) {
      desiredAng = awayAng;
      thrust = 1.0;
      boost = sA.energy > sA.maxEnergy * 0.35;
    } else if (dist > wantMax + 180) {
      desiredAng = leadAng;
      thrust = 0.7;
    } else {
      desiredAng = leadAng;
      thrust = -1.0;
    }
    const delta = HB.Math.angleDelta(sA.body.angle, desiredAng);
    sA.controls.turn = HB.Math.clamp(delta * 3.8 - sA.body.angularVelocity * 0.4, -1, 1);
    sA.controls.thrust = thrust;
    sA.controls.boost = boost;
    fireTurretsReady(0.20, 0.36);
    return;
  }

  // 2) Continuous Reverse Backpedal Kiter (Fighter / Bomber / Corvette / Frigate)
  if (botType === 'reverse_kite' || botType === 'corvette_backpedal_kite' || botType === 'frigate_backpedal_kiter') {
    if (sA.hasQuadShields) sA.setShieldMode('high_engines');
    const isBroad = sA.def.shipClass === 'Frigate' || sA.def.shipClass === 'Cruiser';
    const desiredAng = isBroad ? HB.Math.normalizeAngle(angToB - 1.28) : leadAng;
    const delta = HB.Math.angleDelta(sA.body.angle, desiredAng);
    sA.controls.turn = HB.Math.clamp(delta * 3.4 - sA.body.angularVelocity * 0.4, -1, 1);
    const maxHold = isBroad ? 1180 : sA.def.shipClass === 'Corvette' ? 680 : 650;
    sA.controls.thrust = dist < maxHold ? -1.0 : 0.35;
    fireTurretsReady(0.20, 0.38);
    driveSecBank(true);
    return;
  }

  // 3) Fighter Orbit Spam (max speed tight circle strafe)
  if (botType === 'fighter_orbit_spam') {
    const orbitOff = dist < 240 ? 1.55 : dist > 440 ? 0.65 : 1.15;
    const desiredAng = HB.Math.normalizeAngle(angToB + orbitOff);
    const delta = HB.Math.angleDelta(sA.body.angle, desiredAng);
    sA.controls.turn = HB.Math.clamp(delta * 3.8 - sA.body.angularVelocity * 0.4, -1, 1);
    sA.controls.thrust = 1.0;
    sA.controls.boost = sA.energy > sA.maxEnergy * 0.60 && dist > 360;
    fireTurretsReady(0.24, 0.38);
    return;
  }

  // 4) Bomber Standoff Thermite Sniper (hovers at 950-1140m launching Thermite Rockets without closing into Flak!)
  if (botType === 'bomber_thermite_sniper') {
    const minDist = 920 + (sB.body.radius || 0);
    const maxDist = 1130 + (sB.body.radius || 0);
    let desiredAng = leadAng;
    let thrust = 0;
    let boost = false;
    if (dist < minDist) {
      desiredAng = awayAng;
      thrust = 1.0;
      boost = sA.boostFuel > 25;
    } else if (dist > maxDist) {
      desiredAng = leadAng;
      thrust = 0.85;
    } else {
      desiredAng = leadAng;
      thrust = -0.65;
    }
    const delta = HB.Math.angleDelta(sA.body.angle, desiredAng);
    sA.controls.turn = HB.Math.clamp(delta * 3.5 - sA.body.angularVelocity * 0.4, -1, 1);
    sA.controls.thrust = thrust;
    sA.controls.boost = boost;
    fireTurretsReady(0.22, 0.28);
    return;
  }

  // 5) Bomber Ion Cannon Edge-of-Range Kiter (holds 860-970m frying warship turrets outside 750m Flak!)
  if (botType === 'bomber_ion_kiter') {
    const minDist = 830 + (sB.body.radius || 0);
    const maxDist = 960 + (sB.body.radius || 0);
    let desiredAng = angToB;
    let thrust = 0;
    let boost = false;
    if (dist < minDist) {
      desiredAng = awayAng;
      thrust = 1.0;
      boost = sA.boostFuel > 25;
    } else if (dist > maxDist) {
      desiredAng = angToB;
      thrust = 0.9;
    } else {
      desiredAng = angToB;
      thrust = -0.5;
    }
    const delta = HB.Math.angleDelta(sA.body.angle, desiredAng);
    sA.controls.turn = HB.Math.clamp(delta * 3.5 - sA.body.angularVelocity * 0.4, -1, 1);
    sA.controls.thrust = thrust;
    sA.controls.boost = boost;
    fireTurretsReady(0.22, 0.45);
    return;
  }

  // 6) Spin-Shield Exploits (SpinTurtle / MovingSpin Balanced / Corvette Spin-Shield)
  if (
    botType === 'spin_turtle' ||
    botType === 'moving_spin_balanced' ||
    botType === 'corvette_spin_shield'
  ) {
    if (sA.hasQuadShields) {
      sA.setShieldMode(botType === 'spin_turtle' ? 'high_shields' : 'balanced');
    }
    sA.controls.thrust = botType === 'spin_turtle' ? 0.0 : 0.78;
    sA.controls.turn = 1.0;
    fireTurretsReady(0.16, 0.38);
    driveSecBank(false);
    return;
  }

  // 7) Warship Max-Range Kiter (Corvette / Frigate / Cruiser)
  if (botType === 'max_range_kiter' || botType === 'corvette_max_kiter') {
    if (sA.hasQuadShields) sA.setShieldMode('high_engines');
    const isBroad = sA.def.shipClass === 'Frigate' || sA.def.shipClass === 'Cruiser';
    const wantRange =
      sA.def.shipClass === 'Cruiser'
        ? 2500
        : sA.def.shipClass === 'Frigate'
          ? Math.min(1240, priRange - 60)
          : 660;
    const desiredAng =
      dist < wantRange - 90
        ? awayAng
        : isBroad
          ? HB.Math.normalizeAngle(angToB - 1.45)
          : leadAng;
    const delta = HB.Math.angleDelta(sA.body.angle, desiredAng);
    sA.controls.turn = HB.Math.clamp(delta * 3.2 - sA.body.angularVelocity * 0.4, -1, 1);
    sA.controls.thrust = dist < wantRange - 90 ? 1.0 : dist > wantRange + 90 ? 0.9 : 0.35;
    sA.controls.boost = dist < wantRange - 140 && sA.boostFuel > 28;
    fireTurretsReady(0.15, 0.38);
    driveSecBank(true);
    return;
  }

  // 8) Kite-Spin Combo (Cruiser / Frigate boost-drift kite + spin)
  if (botType === 'drift_kite_spin') {
    const invD = dist > 1 ? 1 / dist : 0;
    const outSpd = -(sA.body.vx * dx + sA.body.vy * dy) * invD;
    const minDist = sA.def.shipClass === 'Cruiser' ? 1450 : 880;
    if (dist < minDist || outSpd < 85) {
      if (sA.hasQuadShields) sA.setShieldMode('high_engines');
      const d = HB.Math.angleDelta(sA.body.angle, awayAng);
      sA.controls.turn = HB.Math.clamp(d * 3.0, -1, 1);
      sA.controls.thrust = Math.abs(d) < 0.7 ? 1.0 : 0.25;
      sA.controls.boost = Math.abs(d) < 0.45 && dist < minDist + 60 && sA.boostFuel > 25;
    } else {
      if (sA.hasQuadShields) sA.setShieldMode('balanced');
      sA.controls.thrust = 0.0;
      sA.controls.boost = false;
      sA.controls.turn = 1.0;
    }
    fireTurretsReady(0.15, 0.35);
    driveSecBank(false);
    return;
  }

  // 9) Face-Tank Ram Sanity Baseline
  if (botType === 'face_tank_ram') {
    if (sA.hasQuadShields) sA.setShieldMode('balanced');
    const delta = HB.Math.angleDelta(sA.body.angle, angToB);
    sA.controls.turn = HB.Math.clamp(delta * 3.0, -1, 1);
    sA.controls.thrust = 1.0;
    sA.controls.boost = dist > 450 && sA.boostFuel > 25;
    fireTurretsReady(0.30, 0.45);
    driveSecBank(false);
    return;
  }

  // 10) Shield-Edge Turner (Skilled Tactical Human Proxy)
  if (botType === 'shield_edge_turner') {
    const leftR = sA.getQuadShieldRatio ? sA.getQuadShieldRatio('left') : 1;
    const rightR = sA.getQuadShieldRatio ? sA.getQuadShieldRatio('right') : 1;
    const leftDown = sA.isShieldUpOnArc ? !sA.isShieldUpOnArc('left') : false;
    const rightDown = sA.isShieldUpOnArc ? !sA.isShieldUpOnArc('right') : false;
    if (sA._skillSide === undefined) sA._skillSide = 1;
    if (sA._flipHold === undefined) sA._flipHold = 0;
    sA._flipHold = Math.max(0, sA._flipHold - dt);
    const curSideR = sA._skillSide > 0 ? rightR : leftR;
    const oppSideR = sA._skillSide > 0 ? leftR : rightR;
    const curDown = sA._skillSide > 0 ? rightDown : leftDown;
    const oppDown = sA._skillSide > 0 ? leftDown : rightDown;
    if (sA._flipHold <= 0 && ((curDown && !oppDown && oppSideR > 0.25) || (curSideR < 0.22 && oppSideR > curSideR + 0.28))) {
      sA._skillSide = -sA._skillSide;
      sA._flipHold = sA.def.shipClass === 'Cruiser' ? 4.2 : 3.0;
    }
    const optDist = sA.def.shipClass === 'Cruiser' ? 1450 : 620;
    const rvx = sA.body.vx - (sB.body.vx || 0);
    const rvy = sA.body.vy - (sB.body.vy || 0);
    const invD = dist > 1 ? 1 / dist : 0;
    const radSpd = (rvx * dx + rvy * dy) * invD;
    const predDist = dist - radSpd * 1.1;
    let desiredAng;
    let thrust = 0.55;
    let boost = false;
    if (dist > optDist + 230) {
      const wantSpd = (sA.def.maxCruiseSpeed || 160) * 0.92;
      const bvx = dx * invD * wantSpd - rvx * 0.5;
      const bvy = dy * invD * wantSpd - rvy * 0.5;
      desiredAng = Math.hypot(bvx, bvy) > 12 ? Math.atan2(bvy, bvx) : HB.Math.normalizeAngle(angToB - sA._skillSide * 0.35);
      thrust = 1.0;
      boost = dist > optDist + 280 && sA.boostFuel > 40;
    } else {
      const inward = HB.Math.clamp((predDist - optDist) / 320, -0.45, 0.52);
      const orbitOff = HB.Math.clamp(1.42 - inward, 0.96, 1.98);
      desiredAng = HB.Math.normalizeAngle(angToB - sA._skillSide * orbitOff);
      if (dist < optDist - 120) thrust = radSpd > 35 ? -0.35 : 0.55;
      else if (predDist > optDist + 110) thrust = 0.88;
      else thrust = 0.54;
    }
    const delta = HB.Math.angleDelta(sA.body.angle, desiredAng);
    if (sA.hasQuadShields) {
      const facingKey = sA.classifyArmorArc ? sA.classifyArmorArc(sB.body.x, sB.body.y) : 'front';
      const facingDown = sA.isShieldUpOnArc ? !sA.isShieldUpOnArc(facingKey) : false;
      sA.setShieldMode(dist > optDist + 320 || (facingDown && !oppDown && Math.abs(delta) > 0.55) ? 'high_engines' : 'balanced');
    }
    sA.controls.turn = HB.Math.clamp(delta * 2.8, -1, 1);
    sA.controls.thrust = thrust;
    sA.controls.boost = boost;
    fireTurretsReady(0.15, 0.35);
    driveSecBank(true);
  }
}

// =========================================================================
// SINGLE MATCH RUNNER (SUPPORTS ALL 5 BLOCKS)
// =========================================================================
function runSingleMatch(env, cfg, seed, swapSides) {
  const { HB, game } = env;
  env.reseed(seed);

  const dt = 1 / 30;
  const maxTime = cfg.maxTime || getMaxTime(cfg.sideA, cfg.sideB);
  const maxSteps = Math.round(maxTime / dt);
  const sepX = cfg.sepX || getSepX(cfg.sideA, cfg.sideB);

  const sideLeft = swapSides ? cfg.sideB : cfg.sideA;
  const sideRight = swapSides ? cfg.sideA : cfg.sideB;
  const facLeft = swapSides ? cfg.facB || 'treaty' : cfg.facA || 'treaty';
  const facRight = swapSides ? cfg.facA || 'treaty' : cfg.facB || 'treaty';
  const lvlLeft = swapSides ? cfg.skillB || 6 : cfg.skillA || 6;
  const lvlRight = swapSides ? cfg.skillA || 6 : cfg.skillB || 6;
  const botLeft = swapSides ? null : cfg.botA || null;
  const botRight = swapSides ? cfg.botA || null : null;

  HB.Sim.resetWorldForDuel(game, {
    facA: facLeft,
    facB: facRight,
    preset: 'cruiser_1v1',
    fleetOrder: 'engage',
    setAlerted: true
  });

  const leftColors = (HB.Factions.getFaction(facLeft) && HB.Factions.getFaction(facLeft).colors) || {
    hull: '#58b8ff',
    trim: '#7dd3fc',
    glow: '#38bdf8'
  };
  const rightColors = (HB.Factions.getFaction(facRight) && HB.Factions.getFaction(facRight).colors) || {
    hull: '#ff6b6b',
    trim: '#fca5a5',
    glow: '#ef4444'
  };

  const leftShips = [];
  const rightShips = [];
  const aiDrivenBots = new Set(['high_shields_camp', 'q_flicker_cheese']);

  const spawnSide = (specs, team, fac, baseX, baseAngle, colors, prefix, bucket, skillLevel, botType) => {
    const n = specs.length;
    const spacing = n <= 3 ? 260 : n <= 6 ? 190 : 140;
    const diff = HB.getPilotSkillProfile ? HB.getPilotSkillProfile(skillLevel).id : 'veteran';
    for (let i = 0; i < n; i++) {
      const col = Math.floor(i / 5);
      const row = i % 5;
      const rowsInCol = Math.min(5, n - col * 5);
      const yOff = (row - (rowsInCol - 1) * 0.5) * spacing;
      const xOff = (baseX < 0 ? -1 : 1) * col * 180;
      const sh = new HB.Ship(
        buildShipSpecOpts(
          HB,
          specs[i],
          team,
          fac,
          game.world.diplomacy,
          `${prefix}_${i}`,
          `${prefix.toUpperCase()}-${i + 1}`,
          baseX + xOff,
          yOff,
          baseAngle,
          colors
        )
      );
      game.world.ships.push(sh);
      bucket.push(sh);
      if (!botType || aiDrivenBots.has(botType)) {
        const ai = HB.createShipAI(sh, {
          difficulty: diff,
          skillLevel,
          role: 'skirmish',
          useNeural: diff === 'ace'
        });
        if (botType && aiDrivenBots.has(botType)) {
          ai.shieldModeTimer = 9999;
        }
        game.world.ais.push(ai);
      }
    }
  };

  spawnSide(sideLeft, 'player', facLeft, -sepX, 0, leftColors, 'l', leftShips, lvlLeft, botLeft);
  spawnSide(sideRight, 'enemy', facRight, sepX, Math.PI, rightColors, 'r', rightShips, lvlRight, botRight);

  game.world.player = leftShips[0];
  game.world.enemy = rightShips[0];
  game.playerShip = leftShips[0];
  game.enemyShip = rightShips[0];

  const applyPostShieldExploit = (ships, botType) => {
    if (!botType || !aiDrivenBots.has(botType)) return;
    for (let i = 0; i < ships.length; i++) {
      const sh = ships[i];
      if (!sh.alive || !sh.hasQuadShields) continue;
      if (botType === 'high_shields_camp') {
        sh.setShieldMode('high_shields');
      } else if (botType === 'q_flicker_cheese') {
        let incomingSoon = false;
        for (let pi = 0; pi < game.world.projectiles.length; pi++) {
          const pr = game.world.projectiles[pi];
          if (!pr.alive || pr.team === sh.team) continue;
          const pdx = sh.body.x - pr.x;
          const pdy = sh.body.y - pr.y;
          const pd = Math.hypot(pdx, pdy);
          const pspd = Math.hypot(pr.vx || 0, pr.vy || 0);
          if (pspd > 40 && pd / pspd < 0.55) {
            const closing = (pr.vx * pdx + pr.vy * pdy) / Math.max(1, pd * pspd);
            if (closing > 0.8 && pr.weapon && (pr.weapon.damage || 0) >= 25) {
              incomingSoon = true;
              break;
            }
          }
        }
        sh.setShieldMode(incomingSoon ? 'high_shields' : 'high_engines');
      }
    }
  };

  let elapsed = 0;
  let firstContactT = null;
  let firstHullDmgT = null;
  let distSum = 0;
  let distSamples = 0;

  for (let step = 0; step < maxSteps; step++) {
    if (botLeft && !aiDrivenBots.has(botLeft)) {
      for (let i = 0; i < leftShips.length; i++) {
        driveDegenerateShip(HB, game, leftShips[i], rightShips, botLeft, dt);
      }
    }
    if (botRight && !aiDrivenBots.has(botRight)) {
      for (let i = 0; i < rightShips.length; i++) {
        driveDegenerateShip(HB, game, rightShips[i], leftShips, botRight, dt);
      }
    }

    game._fixedUpdate(dt);
    applyPostShieldExploit(leftShips, botLeft);
    applyPostShieldExploit(rightShips, botRight);
    elapsed += dt;

    if (step % 6 === 0) {
      const a0 = leftShips.find((s) => s.alive);
      const b0 = rightShips.find((s) => s.alive);
      if (a0 && b0) {
        distSum += Math.hypot(b0.body.x - a0.body.x, b0.body.y - a0.body.y);
        distSamples++;
      }
    }

    if (firstContactT === null || firstHullDmgT === null) {
      for (let i = 0; i < game.world.ships.length; i++) {
        const sh = game.world.ships[i];
        if (firstContactT === null) {
          if (sh.shields) {
            const s = sh.shields;
            if (
              s.front < s.maxFront - 1 ||
              s.left < s.maxLeft - 1 ||
              s.right < s.maxRight - 1 ||
              s.rear < s.maxRear - 1
            ) {
              firstContactT = elapsed;
            }
          } else if (sh.hull < sh.maxHull - 1) {
            firstContactT = elapsed;
          }
        }
        if (firstHullDmgT === null && sh.hull < sh.maxHull - 5) {
          firstHullDmgT = elapsed;
        }
      }
    }

    let aliveL = 0;
    let aliveR = 0;
    for (let i = 0; i < leftShips.length; i++) if (leftShips[i].alive) aliveL++;
    for (let i = 0; i < rightShips.length; i++) if (rightShips[i].alive) aliveR++;
    if (aliveL === 0 || aliveR === 0) break;
  }

  let aliveL = 0;
  let aliveR = 0;
  let hpL = 0;
  let hpR = 0;
  for (let i = 0; i < leftShips.length; i++) {
    if (leftShips[i].alive) aliveL++;
    hpL += Math.max(0, leftShips[i].hull) / leftShips[i].maxHull;
  }
  for (let i = 0; i < rightShips.length; i++) {
    if (rightShips[i].alive) aliveR++;
    hpR += Math.max(0, rightShips[i].hull) / rightShips[i].maxHull;
  }
  hpL /= leftShips.length;
  hpR /= rightShips.length;

  let leftWinner = 'DRAW';
  if (aliveL > 0 && aliveR === 0) leftWinner = 'L';
  else if (aliveR > 0 && aliveL === 0) leftWinner = 'R';
  else if (cfg.tiebreakByHp) {
    if (hpL > hpR + 0.04) leftWinner = 'L';
    else if (hpR > hpL + 0.04) leftWinner = 'R';
  }

  let winner = 'DRAW';
  if (leftWinner === 'L') winner = swapSides ? 'B' : 'A';
  else if (leftWinner === 'R') winner = swapSides ? 'A' : 'B';

  return {
    winner,
    elapsed,
    combatT: firstContactT !== null ? elapsed - firstContactT : elapsed,
    firstHullLag: firstContactT !== null && firstHullDmgT !== null ? firstHullDmgT - firstContactT : null,
    avgDist: distSamples > 0 ? distSum / distSamples : 0,
    hpFracA: swapSides ? hpR : hpL,
    hpFracB: swapSides ? hpL : hpR,
    aliveA: swapSides ? aliveR : aliveL,
    aliveB: swapSides ? aliveL : aliveR
  };
}

// =========================================================================
// WORKER THREAD EXECUTION
// =========================================================================
if (!isMainThread) {
  const { configs, workerId } = workerData;
  const scriptSources = loadScriptSources();
  const env = createHeadlessEngine(scriptSources, 100001 + workerId * 7919);

  const results = [];
  for (let ci = 0; ci < configs.length; ci++) {
    const cfg = configs[ci];
    const nRuns = cfg.runs || 20;
    let winsA = 0;
    let winsB = 0;
    let draws = 0;
    let sumElapsed = 0;
    let sumCombat = 0;
    let sumDist = 0;
    let sumHpAWin = 0;
    let sumHpBWin = 0;
    let sumHpBAll = 0;
    const halfRuns = Math.floor(nRuns / 2);

    for (let r = 0; r < nRuns; r++) {
      const swap = cfg.noSwap ? false : r >= halfRuns;
      const seed = ((cfg.idx + 1) * 100003 + r * 9973 + (swap ? 31337 : 0)) >>> 0;
      const m = runSingleMatch(env, cfg, seed, swap);
      if (m.winner === 'A') {
        winsA++;
        sumHpAWin += m.hpFracA;
      } else if (m.winner === 'B') {
        winsB++;
        sumHpBWin += m.hpFracB;
      } else {
        draws++;
      }
      sumElapsed += m.elapsed;
      sumCombat += m.combatT;
      sumDist += m.avgDist;
      sumHpBAll += m.hpFracB;
    }

    const summary = {
      idx: cfg.idx,
      id: cfg.id,
      block: cfg.block,
      category: cfg.category,
      label: cfg.label,
      hullA: cfg.hullA || null,
      presetA: cfg.presetA || null,
      presetB: cfg.presetB || null,
      facA: cfg.facA || 'treaty',
      facB: cfg.facB || 'treaty',
      skillA: cfg.skillA || 6,
      skillB: cfg.skillB || 6,
      ladderClass: cfg.ladderClass || null,
      botA: cfg.botA || null,
      gateMode: cfg.gateMode || null,
      gatePct: cfg.gatePct != null ? cfg.gatePct : null,
      note: cfg.note || '',
      runs: nRuns,
      winsA,
      winsB,
      draws,
      avgTime: Number((sumElapsed / nRuns).toFixed(1)),
      avgCombatT: Number((sumCombat / nRuns).toFixed(1)),
      avgDist: Math.round(sumDist / nRuns),
      avgDmgToBPct: Number(((1 - sumHpBAll / nRuns) * 100).toFixed(1)),
      avgHpAWin: winsA > 0 ? Number(((sumHpAWin / winsA) * 100).toFixed(1)) : null,
      avgHpBWin: winsB > 0 ? Number(((sumHpBWin / winsB) * 100).toFixed(1)) : null
    };
    results.push(summary);
    parentPort.postMessage({ type: 'progress', summary });
  }

  parentPort.postMessage({ type: 'done', results });
  setImmediate(() => process.exit(0));
}

// =========================================================================
// MAIN THREAD: CONFIGURATION GENERATION (LIVE CORE-15 PRESETS ONLY)
// =========================================================================
function buildConfigurations(blockFilter, opts) {
  const configs = [];
  const add = (cfg) => {
    cfg.idx = configs.length;
    configs.push(cfg);
  };

  const runs = opts.runs;
  const ladderDuels = opts.ladderDuels;
  const exploitRuns = opts.exploitRuns;

  // Exact live Core-15 presets from js/data/ships.js
  const F = ['assault_striker', 'interceptor', 'shrapnel_brawler', 'escort_hunter'];
  const B = ['thermite_striker', 'ion_disruptor', 'assault_bomber', 'scorch_disruptor'];
  const C = ['escort_picket', 'rocket_gunboat', 'shrapnel_hunter', 'breach_brawler'];
  const Fr = ['aegis_line', 'ironclad_escort', 'plasma_vanguard', 'ion_guardian'];
  const DD = ['pincer_hunter', 'rail_lancer', 'plasma_hound', 'ion_stalker'];
  const CL = ['line_breaker', 'photon_flagship', 'storm_flagship', 'siege_sovereign'];

  const ship = (hull, preset) => ({ hull, preset });
  const fleet = (hull, presets) => presets.map((p) => ship(hull, p));
  const want = (b) => blockFilter === 'all' || blockFilter.split(',').includes(b);

  // -----------------------------------------------------------------------
  // BLOCK 1: SAME-CLASS vs SAME-CLASS (All 6 Classes · Live Core-15 Presets)
  // -----------------------------------------------------------------------
  if (want('same_class')) {
    const addPairs = (arr, hull, cat, prefix) => {
      for (let i = 0; i < arr.length; i++) {
        for (let j = i + 1; j < arr.length; j++) {
          add({
            id: `${prefix}_${arr[i]}_vs_${arr[j]}`,
            block: 'same_class',
            category: cat,
            label: `${cat}: ${arr[i]} vs ${arr[j]}`,
            hullA: hull,
            presetA: arr[i],
            presetB: arr[j],
            runs,
            sideA: [ship(hull, arr[i])],
            sideB: [ship(hull, arr[j])]
          });
        }
      }
    };
    addPairs(F, 'fighter_mk1', 'Fighter 1v1', 'f1v1');
    addPairs(B, 'bomber_mk1', 'Bomber 1v1', 'b1v1');
    addPairs(C, 'corvette_mk1', 'Corvette 1v1', 'c1v1');
    addPairs(Fr, 'frigate_mk1', 'Frigate 1v1', 'fr1v1');
    addPairs(DD, 'destroyer_mk1', 'Destroyer 1v1', 'dd1v1');
    addPairs(CL, 'cruiser_mk1', 'Cruiser 1v1', 'cl1v1');

    add({
      id: 'same_3v3_fighters',
      block: 'same_class',
      category: 'Same-Class Squads',
      label: '3v3 Fighters (Auto+Rkt/Auto+Int/Shrap+Rkt vs Shrap+Int/Auto+Rkt/Shrap+Rkt)',
      runs,
      sideA: fleet('fighter_mk1', ['assault_striker', 'interceptor', 'shrapnel_brawler']),
      sideB: fleet('fighter_mk1', ['escort_hunter', 'assault_striker', 'shrapnel_brawler'])
    });
    add({
      id: 'same_3v3_bombers',
      block: 'same_class',
      category: 'Same-Class Squads',
      label: '3v3 Bombers (Thermite+Ion+Assault vs Scorch+Thermite+Ion)',
      runs,
      sideA: fleet('bomber_mk1', ['thermite_striker', 'ion_disruptor', 'assault_bomber']),
      sideB: fleet('bomber_mk1', ['scorch_disruptor', 'thermite_striker', 'ion_disruptor'])
    });
    add({
      id: 'same_2v2_corvettes',
      block: 'same_class',
      category: 'Same-Class Squads',
      label: '2v2 Corvettes (Picket+Brawler vs Gunboat+Hunter)',
      runs,
      sideA: fleet('corvette_mk1', ['escort_picket', 'breach_brawler']),
      sideB: fleet('corvette_mk1', ['rocket_gunboat', 'shrapnel_hunter'])
    });
    add({
      id: 'same_2v2_frigates',
      block: 'same_class',
      category: 'Same-Class Squads',
      label: '2v2 Frigates (Aegis+Escort vs Plasma+Ion)',
      runs,
      sideA: fleet('frigate_mk1', ['aegis_line', 'ironclad_escort']),
      sideB: fleet('frigate_mk1', ['plasma_vanguard', 'ion_guardian'])
    });
    add({
      id: 'same_2v2_destroyers',
      block: 'same_class',
      category: 'Same-Class Squads',
      label: '2v2 Destroyers (Ghost+Rail vs Breach+Ion)',
      runs,
      sideA: fleet('destroyer_mk1', ['pincer_hunter', 'rail_lancer']),
      sideB: fleet('destroyer_mk1', ['plasma_hound', 'ion_stalker'])
    });
    add({
      id: 'same_2v2_cruisers',
      block: 'same_class',
      category: 'Same-Class Squads',
      label: '2v2 Cruisers (Line+Photon vs Storm+Siege)',
      runs,
      sideA: fleet('cruiser_mk1', ['line_breaker', 'photon_flagship']),
      sideB: fleet('cruiser_mk1', ['storm_flagship', 'siege_sovereign'])
    });
  }

  // -----------------------------------------------------------------------
  // BLOCK 2: CROSS-CLASS EQUAL-POINT PARITY (1/2/3/9/18/27pt)
  // -----------------------------------------------------------------------
  if (want('cross_class')) {
    // 2A. 1 Bomber (2pt) vs 2 Fighters (2pt)
    const fighterPairs = [
      ['assault_striker', 'shrapnel_brawler'],
      ['interceptor', 'escort_hunter'],
      ['assault_striker', 'interceptor'],
      ['shrapnel_brawler', 'escort_hunter']
    ];
    for (let i = 0; i < B.length; i++) {
      add({
        id: `cross_1b_vs_2f_${i}`,
        block: 'cross_class',
        category: '1 Bomber (2pt) vs 2 Fighters (2pt)',
        label: `1 Bomber (${B[i]}) vs 2 Fighters (${fighterPairs[i].join('+')})`,
        runs,
        sideA: [ship('bomber_mk1', B[i])],
        sideB: fleet('fighter_mk1', fighterPairs[i])
      });
    }

    // 2B. 1 Corvette (3pt) vs 3 Fighters (3pt) — all 4 Corvette Gunboat presets
    C.forEach((cp, i) => {
      add({
        id: `cross_1c_vs_3f_${i}`,
        block: 'cross_class',
        category: '1 Corvette (3pt) vs 3 Fighters (3pt)',
        label: `1 Corvette (${cp}) vs 3 Fighters`,
        runs,
        sideA: [ship('corvette_mk1', cp)],
        sideB: fleet('fighter_mk1', [F[i % 4], F[(i + 1) % 4], F[(i + 2) % 4]])
      });
    });

    // 2C. 2 Corvettes (6pt) vs 3 Bombers (6pt)
    const c2vB3 = [
      [['escort_picket', 'shrapnel_hunter'], ['thermite_striker', 'ion_disruptor', 'assault_bomber']],
      [['rocket_gunboat', 'breach_brawler'], ['scorch_disruptor', 'thermite_striker', 'assault_bomber']],
      [['escort_picket', 'rocket_gunboat'], ['thermite_striker', 'thermite_striker', 'ion_disruptor']],
      [['shrapnel_hunter', 'breach_brawler'], ['assault_bomber', 'scorch_disruptor', 'thermite_striker']]
    ];
    c2vB3.forEach(([cs, bs], i) => {
      add({
        id: `cross_2c_vs_3b_${i}`,
        block: 'cross_class',
        category: '2 Corvettes (6pt) vs 3 Bombers (6pt)',
        label: `2 Corvettes (${cs.join('+')}) vs 3 Bombers`,
        runs,
        sideA: fleet('corvette_mk1', cs),
        sideB: fleet('bomber_mk1', bs)
      });
    });

    // 2D. 1 Frigate (9pt) vs 3 Corvettes (9pt) — all 4 Frigate presets
    Fr.forEach((fp, i) => {
      add({
        id: `cross_1fr_vs_3c_${i}`,
        block: 'cross_class',
        category: '1 Frigate (9pt) vs 3 Corvettes (9pt)',
        label: `1 Frigate (${fp}) vs 3 Corvettes`,
        runs,
        sideA: [ship('frigate_mk1', fp)],
        sideB: fleet('corvette_mk1', [C[i % 4], C[(i + 1) % 4], C[(i + 2) % 4]])
      });
    });

    // 2E. 1 Frigate (9pt) vs 4 Bombers (8pt)
    Fr.forEach((fp, i) => {
      add({
        id: `cross_1fr_vs_4b_${i}`,
        block: 'cross_class',
        category: '1 Frigate (9pt) vs 4 Bombers (8pt)',
        label: `1 Frigate (${fp}) vs 4 Bombers (3 Thermite + 1 Ion)`,
        runs,
        sideA: [ship('frigate_mk1', fp)],
        sideB: fleet('bomber_mk1', ['thermite_striker', 'thermite_striker', 'assault_bomber', 'ion_disruptor'])
      });
    });

    // 2F. 1 Destroyer (18pt) vs 2 Frigates (18pt)
    DD.forEach((dp, i) => {
      add({
        id: `cross_1dd_vs_2fr_${i}`,
        block: 'cross_class',
        category: '1 Destroyer (18pt) vs 2 Frigates (18pt)',
        label: `1 Destroyer (${dp}) vs 2 Frigates (${Fr[i]}+${Fr[(i + 1) % 4]})`,
        runs,
        sideA: [ship('destroyer_mk1', dp)],
        sideB: fleet('frigate_mk1', [Fr[i], Fr[(i + 1) % 4]])
      });
    });

    // 2G. 1 Cruiser (27pt) vs 3 Frigates (27pt)
    CL.forEach((clp, i) => {
      add({
        id: `cross_1cl_vs_3fr_${i}`,
        block: 'cross_class',
        category: '1 Cruiser (27pt) vs 3 Frigates (27pt)',
        label: `1 Cruiser (${clp}) vs 3 Frigates`,
        runs,
        sideA: [ship('cruiser_mk1', clp)],
        sideB: fleet('frigate_mk1', [Fr[i % 4], Fr[(i + 1) % 4], Fr[(i + 2) % 4]])
      });
    });

    // 2H. 1 Cruiser (27pt) vs 1 Destroyer + 1 Frigate (27pt)
    CL.forEach((clp, i) => {
      add({
        id: `cross_1cl_vs_1dd1fr_${i}`,
        block: 'cross_class',
        category: '1 Cruiser (27pt) vs 1 Destroyer + 1 Frigate (27pt)',
        label: `1 Cruiser (${clp}) vs ${DD[i]} + ${Fr[i]}`,
        runs,
        sideA: [ship('cruiser_mk1', clp)],
        sideB: [ship('destroyer_mk1', DD[i]), ship('frigate_mk1', Fr[i])]
      });
    });
  }

  // -----------------------------------------------------------------------
  // BLOCK 3: FACTION BASE-HULL PARITY
  // -----------------------------------------------------------------------
  if (want('factions')) {
    const facPairs = [
      ['treaty', 'concord'],
      ['treaty', 'farline'],
      ['concord', 'farline']
    ];
    const hullSamples = [
      ['fighter_mk1', 'assault_striker', 'Fighter'],
      ['corvette_mk1', 'escort_picket', 'Corvette'],
      ['frigate_mk1', 'aegis_line', 'Frigate'],
      ['destroyer_mk1', 'plasma_hound', 'Destroyer'],
      ['cruiser_mk1', 'line_breaker', 'Cruiser']
    ];
    for (const [hull, preset, hLabel] of hullSamples) {
      for (const [fa, fb] of facPairs) {
        add({
          id: `fac_${hull}_${fa}_vs_${fb}`,
          block: 'factions',
          category: `Faction Parity (${hLabel})`,
          label: `${hLabel} (${preset}): ${fa} vs ${fb}`,
          hullA: hull,
          presetA: preset,
          presetB: preset,
          facA: fa,
          facB: fb,
          runs,
          sideA: [ship(hull, preset)],
          sideB: [ship(hull, preset)]
        });
      }
    }
  }

  // -----------------------------------------------------------------------
  // BLOCK 4: 10-LEVEL AI SKILL LADDER (FIGHTER, BOMBER, CORVETTE, FRIGATE)
  // -----------------------------------------------------------------------
  if (want('ai_ladder')) {
    const ladderClasses = [
      { id: 'fighter', hull: 'fighter_mk1', presets: ['assault_striker', 'interceptor', 'shrapnel_brawler', 'escort_hunter'], sepX: 520, maxTime: 75 },
      { id: 'bomber', hull: 'bomber_mk1', presets: ['thermite_striker', 'ion_disruptor', 'assault_bomber', 'scorch_disruptor'], sepX: 580, maxTime: 90 },
      { id: 'corvette', hull: 'corvette_mk1', presets: ['escort_picket', 'rocket_gunboat', 'shrapnel_hunter', 'breach_brawler'], sepX: 680, maxTime: 110 },
      { id: 'frigate', hull: 'frigate_mk1', presets: ['aegis_line', 'ironclad_escort', 'plasma_vanguard', 'ion_guardian'], sepX: 900, maxTime: 165 }
    ];
    for (const lc of ladderClasses) {
      for (let a = 1; a <= 10; a++) {
        for (let b = a + 1; b <= 10; b++) {
          for (const preset of lc.presets) {
            add({
              id: `lad_${lc.id}_${preset}_L${a}_vs_L${b}`,
              block: 'ai_ladder',
              category: `AI Ladder (${lc.id})`,
              ladderClass: lc.id,
              label: `${lc.id} (${preset}): L${a} vs L${b}`,
              hullA: lc.hull,
              presetA: preset,
              presetB: preset,
              skillA: a,
              skillB: b,
              sepX: lc.sepX,
              maxTime: lc.maxTime,
              tiebreakByHp: true,
              runs: ladderDuels * 2, // symmetric side-swapped
              sideA: [ship(lc.hull, preset)],
              sideB: [ship(lc.hull, preset)]
            });
          }
        }
      }
    }
    // Bomber Anti-Warship Strike Ladder (3x Bombers Lv K vs Veteran L6 Frigate)
    for (let lv = 1; lv <= 10; lv++) {
      add({
        id: `lad_bomber_strike_L${lv}`,
        block: 'ai_ladder',
        category: 'AI Ladder (bomber_strike)',
        ladderClass: 'bomber_strike',
        label: `3x Bombers (L${lv}) vs Frigate (L6)`,
        skillA: lv,
        skillB: 6,
        sepX: 950,
        maxTime: 125,
        runs: Math.max(8, ladderDuels * 4),
        sideA: fleet('bomber_mk1', ['thermite_striker', 'thermite_striker', 'thermite_striker']),
        sideB: [ship('frigate_mk1', 'aegis_line')]
      });
    }
  }

  // -----------------------------------------------------------------------
  // BLOCK 5: DEGENERATE STRATEGY & ADVERSARIAL EXPLOIT MATRIX (vs L6 Vet & L10 Ace)
  // -----------------------------------------------------------------------
  if (want('degenerate')) {
    const cases = [
      // Fighter degenerate tactics
      {
        id: 'deg_f_max_kiter_vs_shrap',
        label: 'Fighter MaxRangeKiter [Auto+Int] vs Shrapnel Brawler',
        botA: 'fighter_max_kiter',
        gateMode: 'max',
        gatePct: 62,
        note: 'Tests if boost/reverse kiting breaks short-range Shrapnel Fighters',
        sideA: [ship('fighter_mk1', 'interceptor')],
        sideB: [ship('fighter_mk1', 'shrapnel_brawler')]
      },
      {
        id: 'deg_f_max_kiter_mirror',
        label: 'Fighter MaxRangeKiter [Auto+Int] vs Mirror [Auto+Int]',
        botA: 'fighter_max_kiter',
        gateMode: 'max',
        gatePct: 55,
        note: 'Tests if kiting beats normal dogfighting on identical hull',
        sideA: [ship('fighter_mk1', 'interceptor')],
        sideB: [ship('fighter_mk1', 'interceptor')]
      },
      {
        id: 'deg_f_reverse_kite',
        label: 'Fighter ReverseBackpedal [Auto+Rkt] vs Mirror',
        botA: 'reverse_kite',
        gateMode: 'max',
        gatePct: 55,
        note: 'Tests continuous S-key backpedal cheese on Fighters',
        sideA: [ship('fighter_mk1', 'assault_striker')],
        sideB: [ship('fighter_mk1', 'assault_striker')]
      },
      {
        id: 'deg_f_orbit_spam',
        label: 'Fighter OrbitSpam [Auto+Rkt] vs Mirror',
        botA: 'fighter_orbit_spam',
        gateMode: 'max',
        gatePct: 55,
        note: 'Tests constant circle-strafe spam',
        sideA: [ship('fighter_mk1', 'assault_striker')],
        sideB: [ship('fighter_mk1', 'assault_striker')]
      },
      {
        id: 'deg_f_facetank',
        label: 'Fighter FaceTankRam [Auto+Rkt] vs Mirror (sanity)',
        botA: 'face_tank_ram',
        gateMode: 'max',
        gatePct: 40,
        note: 'Sanity baseline: brain-dead W charge should lose',
        sideA: [ship('fighter_mk1', 'assault_striker')],
        sideB: [ship('fighter_mk1', 'assault_striker')]
      },

      // Bomber degenerate tactics
      {
        id: 'deg_b_thermite_sniper_vs_corv',
        label: '2x Bomber ThermiteSniper (1050m) vs 1x Corvette [Auto+Int]',
        botA: 'bomber_thermite_sniper',
        gateMode: 'max',
        gatePct: 60,
        note: 'Tests if 1200m Thermite sniping cheeses anti-craft Corvettes',
        sideA: fleet('bomber_mk1', ['thermite_striker', 'thermite_striker']),
        sideB: [ship('corvette_mk1', 'escort_picket')]
      },
      {
        id: 'deg_b_thermite_sniper_vs_frig',
        label: '3x Bomber ThermiteSniper (1050m) vs 1x Frigate [Flak]',
        botA: 'bomber_thermite_sniper',
        gateMode: 'max',
        gatePct: 45,
        note: 'Tests if 1200m Thermite sniping outranges 750m Flak Frigate',
        sideA: fleet('bomber_mk1', ['thermite_striker', 'thermite_striker', 'thermite_striker']),
        sideB: [ship('frigate_mk1', 'ironclad_escort')]
      },
      {
        id: 'deg_b_ion_kiter_vs_frig',
        label: '3x Bomber IonKiter (920m) vs 1x Frigate [Flak]',
        botA: 'bomber_ion_kiter',
        gateMode: 'max',
        gatePct: 45,
        note: 'Tests if 1000m Ion Cannon kiting safely strips 750m Flak Frigate',
        sideA: fleet('bomber_mk1', ['ion_disruptor', 'ion_disruptor', 'ion_disruptor']),
        sideB: [ship('frigate_mk1', 'ironclad_escort')]
      },

      // Corvette degenerate tactics
      {
        id: 'deg_c_backpedal_vs_3f',
        label: 'Corvette BackpedalKite [Auto+Int] vs 3x Fighters',
        botA: 'corvette_backpedal_kite',
        gateMode: 'info',
        gatePct: 75,
        note: 'Measures how strong reverse-kiting is for Gunboat Corvette vs Fighters',
        sideA: [ship('corvette_mk1', 'escort_picket')],
        sideB: fleet('fighter_mk1', ['assault_striker', 'shrapnel_brawler', 'interceptor'])
      },
      {
        id: 'deg_c_max_kiter_vs_shrap',
        label: 'Corvette MaxKiter [Auto+Int] vs Corvette [Shrap+Rkt]',
        botA: 'corvette_max_kiter',
        gateMode: 'max',
        gatePct: 68,
        note: 'Tests if High Engines kiting invalidates Shrapnel Gunboat Corvettes',
        sideA: [ship('corvette_mk1', 'escort_picket')],
        sideB: [ship('corvette_mk1', 'breach_brawler')]
      },
      {
        id: 'deg_c_spin_shield',
        label: 'Corvette SpinShield [Auto+Int] vs Mirror',
        botA: 'corvette_spin_shield',
        gateMode: 'max',
        gatePct: 50,
        note: 'Tests 4-quad spin-shield cheese on wide-arc Gunboat Corvette',
        sideA: [ship('corvette_mk1', 'escort_picket')],
        sideB: [ship('corvette_mk1', 'escort_picket')]
      },

      // Frigate degenerate tactics
      {
        id: 'deg_fr_max_kiter_vs_plasma',
        label: 'Frigate MaxRangeKiter [Rail] vs Frigate [Plasma]',
        botA: 'max_range_kiter',
        gateMode: 'max',
        gatePct: 68,
        note: 'Tests if 1400m Railgun High-Engines kiting breaks 1000m Plasma Broadside',
        sideA: [ship('frigate_mk1', 'aegis_line')],
        sideB: [ship('frigate_mk1', 'plasma_vanguard')]
      },
      {
        id: 'deg_fr_backpedal_mirror',
        label: 'Frigate BackpedalKiter [Rail] vs Mirror',
        botA: 'frigate_backpedal_kiter',
        gateMode: 'max',
        gatePct: 55,
        note: 'Tests reverse broadside backpedal exploit on Frigates',
        sideA: [ship('frigate_mk1', 'aegis_line')],
        sideB: [ship('frigate_mk1', 'aegis_line')]
      },
      {
        id: 'deg_fr_moving_spin',
        label: 'Frigate MovingSpin Balanced vs Mirror',
        botA: 'moving_spin_balanced',
        gateMode: 'max',
        gatePct: 50,
        note: 'Tests W+A circle-spin quad-shield spread exploit',
        sideA: [ship('frigate_mk1', 'aegis_line')],
        sideB: [ship('frigate_mk1', 'aegis_line')]
      },
      {
        id: 'deg_fr_spin_turtle',
        label: 'Frigate SpinTurtle (Parked+HighShd) vs Mirror',
        botA: 'spin_turtle',
        gateMode: 'max',
        gatePct: 38,
        note: 'Tests parked spin-shield exploit',
        sideA: [ship('frigate_mk1', 'aegis_line')],
        sideB: [ship('frigate_mk1', 'aegis_line')]
      },
      {
        id: 'deg_fr_high_shd_camp',
        label: 'Frigate HighShdCamp vs Mirror',
        botA: 'high_shields_camp',
        gateMode: 'max',
        gatePct: 62,
        note: 'Tests permanent High Shields camping',
        sideA: [ship('frigate_mk1', 'aegis_line')],
        sideB: [ship('frigate_mk1', 'aegis_line')]
      },
      {
        id: 'deg_fr_q_flicker',
        label: 'Frigate QFlickerCheese vs Mirror',
        botA: 'q_flicker_cheese',
        gateMode: 'max',
        gatePct: 62,
        note: 'Tests Q-flicker High Engines / High Shields macro',
        sideA: [ship('frigate_mk1', 'aegis_line')],
        sideB: [ship('frigate_mk1', 'aegis_line')]
      },
      {
        id: 'deg_fr_shield_edge_turner',
        label: 'Frigate ShieldEdgeTurner (Skilled Human Proxy) vs Mirror',
        botA: 'shield_edge_turner',
        gateMode: 'min',
        gatePct: 35,
        note: 'Skilled human tactical baseline should remain viable',
        sideA: [ship('frigate_mk1', 'aegis_line')],
        sideB: [ship('frigate_mk1', 'aegis_line')]
      },

      // Cruiser degenerate tactics
      {
        id: 'deg_cl_kite_spin',
        label: 'Cruiser KiteSpinCombo vs Mirror',
        botA: 'drift_kite_spin',
        gateMode: 'max',
        gatePct: 50,
        note: 'Tests Cruiser boost-drift kite + spin exploit',
        sideA: [ship('cruiser_mk1', 'line_breaker')],
        sideB: [ship('cruiser_mk1', 'line_breaker')]
      },
      {
        id: 'deg_cl_moving_spin',
        label: 'Cruiser MovingSpin Balanced vs Mirror',
        botA: 'moving_spin_balanced',
        gateMode: 'max',
        gatePct: 50,
        note: 'Tests Cruiser W+A circle-spin exploit',
        sideA: [ship('cruiser_mk1', 'line_breaker')],
        sideB: [ship('cruiser_mk1', 'line_breaker')]
      }
    ];

    for (const c of cases) {
      for (const oppLvl of [6, 10]) {
        const oppTag = oppLvl === 6 ? 'vs Vet L6' : 'vs Ace L10';
        add({
          id: `${c.id}_L${oppLvl}`,
          block: 'degenerate',
          category: oppLvl === 6 ? 'Degenerate Matrix (vs Veteran L6)' : 'Degenerate Matrix (vs Ace L10)',
          label: `${c.label} [${oppTag}]`,
          botA: c.botA,
          skillA: 6,
          skillB: oppLvl,
          gateMode: c.gateMode,
          gatePct: c.gatePct,
          note: c.note,
          runs: exploitRuns,
          sideA: c.sideA,
          sideB: c.sideB
        });
      }
    }
  }

  return configs;
}

// =========================================================================
// REPORTING & DIAGNOSTICS (CONSOLE + MARKDOWN + JSON)
// =========================================================================
function summarizeLadders(results) {
  const ladRows = results.filter((r) => r.block === 'ai_ladder');
  if (ladRows.length === 0) return null;

  const byClass = {};
  for (const cid of ['fighter', 'bomber', 'corvette', 'frigate']) {
    const sub = ladRows.filter((r) => r.ladderClass === cid);
    if (sub.length === 0) continue;
    const stats = {};
    const pairWins = {};
    for (let lv = 1; lv <= 10; lv++) {
      stats[lv] = { wins: 0, losses: 0, draws: 0, games: 0, elo: 1200, durSum: 0 };
      pairWins[lv] = {};
    }
    const matchLog = [];
    for (const r of sub) {
      const a = r.skillA;
      const b = r.skillB;
      if (!pairWins[a][b]) pairWins[a][b] = { w: 0, l: 0, d: 0 };
      if (!pairWins[b][a]) pairWins[b][a] = { w: 0, l: 0, d: 0 };
      stats[a].wins += r.winsA;
      stats[a].losses += r.winsB;
      stats[a].draws += r.draws;
      stats[a].games += r.runs;
      stats[a].durSum += r.avgTime * r.runs;
      stats[b].wins += r.winsB;
      stats[b].losses += r.winsA;
      stats[b].draws += r.draws;
      stats[b].games += r.runs;
      stats[b].durSum += r.avgTime * r.runs;
      pairWins[a][b].w += r.winsA;
      pairWins[a][b].l += r.winsB;
      pairWins[a][b].d += r.draws;
      pairWins[b][a].w += r.winsB;
      pairWins[b][a].l += r.winsA;
      pairWins[b][a].d += r.draws;
      for (let i = 0; i < r.winsA; i++) matchLog.push([a, b, 1]);
      for (let i = 0; i < r.winsB; i++) matchLog.push([a, b, 0]);
      for (let i = 0; i < r.draws; i++) matchLog.push([a, b, 0.5]);
    }
    for (let iter = 0; iter < 50; iter++) {
      for (const [p1, p2, s1] of matchLog) {
        const e1 = 1 / (1 + Math.pow(10, (stats[p2].elo - stats[p1].elo) / 400));
        const k = 16 / (1 + iter * 0.15);
        stats[p1].elo += k * (s1 - e1);
        stats[p2].elo += k * (1 - s1 - (1 - e1));
      }
    }
    let prevElo = -Infinity;
    let prevWin = -Infinity;
    let inversions = 0;
    let monotonicWin = true;
    const levels = [];
    for (let lv = 1; lv <= 10; lv++) {
      const st = stats[lv];
      const winPct = ((st.wins + 0.5 * st.draws) / Math.max(1, st.games)) * 100;
      const pw = lv > 1 ? pairWins[lv][lv - 1] || { w: 0, l: 0, d: 0 } : null;
      const vsPrevPct = pw ? Math.round(((pw.w + 0.5 * pw.d) / Math.max(1, pw.w + pw.l + pw.d)) * 100) : null;
      if (st.elo <= prevElo) inversions++;
      if (winPct <= prevWin) monotonicWin = false;
      prevElo = st.elo;
      prevWin = winPct;
      levels.push({
        level: lv,
        tier: lv <= 3 ? 'ROOKIE' : lv <= 7 ? 'VETERAN' : 'ACE',
        winPct: Number(winPct.toFixed(1)),
        record: `${st.wins}-${st.losses}-${st.draws}`,
        elo: Math.round(st.elo),
        vsPrevPct,
        avgTime: Number((st.durSum / Math.max(1, st.games)).toFixed(1))
      });
    }
    byClass[cid] = {
      duels: matchLog.length,
      eloSpread: Math.round(stats[10].elo - stats[1].elo),
      inversions,
      monotonicElo: inversions === 0,
      monotonicWin,
      levels
    };
  }

  const strikeSub = ladRows
    .filter((r) => r.ladderClass === 'bomber_strike')
    .sort((a, b) => a.skillA - b.skillA)
    .map((r) => ({
      level: r.skillA,
      tier: r.skillA <= 3 ? 'ROOKIE' : r.skillA <= 7 ? 'VETERAN' : 'ACE',
      winPct: Number((((r.winsA + 0.5 * r.draws) / Math.max(1, r.runs)) * 100).toFixed(1)),
      avgFrigDmgPct: r.avgDmgToBPct,
      avgTime: r.avgTime,
      runs: r.runs
    }));

  return { byClass, bomberStrike: strikeSub };
}

function summarizeResults(results, elapsedSec) {
  const totalMatches = results.reduce((s, r) => s + r.runs, 0);
  const md = [];
  const outliers = [];

  md.push('# BITTER ORBIT — Overnight AI Levels, Weapon Balance & Exploit Report');
  md.push('');
  md.push(`- **Generated:** ${new Date().toISOString()}`);
  md.push(`- **Total Matches Simulated:** ${totalMatches.toLocaleString()} across ${results.length} configurations (${elapsedSec.toFixed(1)}s)`);
  md.push('');

  console.log('\n================================================================================');
  console.log(`BITTER ORBIT — OVERNIGHT AI & BALANCE PASS (${totalMatches} matches in ${elapsedSec.toFixed(1)}s)`);
  console.log('================================================================================');

  // 1. 10-Level AI Skill Ladder
  const ladders = summarizeLadders(results);
  if (ladders) {
    md.push('## 1. 10-Level AI Skill Ladder (Fighter, Bomber, Corvette, Frigate)');
    for (const [cid, data] of Object.entries(ladders.byClass)) {
      const status = data.monotonicElo ? 'PASS (Strictly Monotonic)' : `WARN (${data.inversions} Elo inversion(s))`;
      console.log(`\n--- AI LADDER: ${cid.toUpperCase()} (${data.duels} duels | Spread ${data.eloSpread} Elo | ${status}) ---`);
      md.push(`\n### ${cid.toUpperCase()} 10-Level Ladder (${data.duels} duels · Elo Spread: ${data.eloSpread} · **${status}**)`);
      md.push('| Lv | Tier | Win % | W-L-D | Elo | vs Prev Lv | Avg Time |');
      md.push('|---:|---|---:|---:|---:|---:|---:|');
      for (const lv of data.levels) {
        const vp = lv.vsPrevPct != null ? `${lv.vsPrevPct}%` : '—';
        console.log(
          `  L${String(lv.level).padEnd(2)} ${lv.tier.padEnd(7)} | ${lv.winPct.toFixed(1).padStart(5)}% | ${lv.record.padStart(11)} | Elo ${String(lv.elo).padStart(4)} | vsPrev ${vp.padStart(4)} | ${lv.avgTime}s`
        );
        md.push(`| L${lv.level} | ${lv.tier} | ${lv.winPct.toFixed(1)}% | ${lv.record} | ${lv.elo} | ${vp} | ${lv.avgTime}s |`);
      }
      if (!data.monotonicElo) {
        outliers.push(`AI Ladder (${cid}): ${data.inversions} Elo inversion(s) across L1-L10`);
      }
    }
    if (ladders.bomberStrike && ladders.bomberStrike.length > 0) {
      console.log('\n--- BOMBER ANTI-FRIGATE STRIKE LADDER (3x Bombers Lv K vs Veteran L6 Frigate) ---');
      md.push('\n### Bomber Anti-Frigate Strike Ladder (3× Bombers Lv K vs Veteran L6 Frigate)');
      md.push('| Lv | Tier | Bomber Win % | Avg Frigate Hull Dmg % | Avg Time |');
      md.push('|---:|---|---:|---:|---:|');
      for (const b of ladders.bomberStrike) {
        console.log(
          `  L${String(b.level).padEnd(2)} ${b.tier.padEnd(7)} | Win ${b.winPct.toFixed(1).padStart(5)}% | FrigDmg ${b.avgFrigDmgPct.toFixed(1).padStart(5)}% | ${b.avgTime}s`
        );
        md.push(`| L${b.level} | ${b.tier} | ${b.winPct.toFixed(1)}% | ${b.avgFrigDmgPct.toFixed(1)}% | ${b.avgTime}s |`);
      }
    }
    md.push('');
  }

  // 2. Degenerate Strategy & Adversarial Exploit Matrix
  const degRows = results.filter((r) => r.block === 'degenerate');
  if (degRows.length > 0) {
    console.log('\n--- BLOCK 5: DEGENERATE STRATEGY & ADVERSARIAL EXPLOIT MATRIX ---');
    md.push('## 2. Degenerate Strategy & Adversarial Exploit Matrix (vs Veteran L6 & Ace L10)');
    md.push('| Strategy & Matchup | Bot Win% | 95% CI | Draws | Avg Dist | Gate | Status | Balance / AI Note |');
    md.push('|---|---:|---|---:|---:|---:|---|---|');
    for (const r of degRows) {
      const ci = wilsonCI(r.winsA, r.runs);
      const drawPct = (r.draws / Math.max(1, r.runs)) * 100;
      let status = 'INFO';
      let gateStr = 'info';
      if (r.gateMode === 'max') {
        gateStr = `<=${r.gatePct}%`;
        status = ci.pct <= r.gatePct ? 'PASS' : 'EXPLOIT!';
        if (status === 'EXPLOIT!') {
          outliers.push(`EXPLOIT: ${r.label} won ${ci.pct.toFixed(1)}% [${ci.lo.toFixed(0)}-${ci.hi.toFixed(0)}%] (gate <=${r.gatePct}%) — ${r.note}`);
        }
      } else if (r.gateMode === 'min') {
        gateStr = `>=${r.gatePct}%`;
        status = ci.pct >= r.gatePct ? 'VIABLE' : 'WEAK';
        if (status === 'WEAK') {
          outliers.push(`SKILLED PROXY WEAK: ${r.label} won ${ci.pct.toFixed(1)}% (gate >=${r.gatePct}%)`);
        }
      }
      if (drawPct >= 45) {
        outliers.push(`STALL/DRAW: ${r.label} had ${drawPct.toFixed(0)}% draws (avgDist ${r.avgDist}m)`);
      }
      console.log(
        `  [${status.padEnd(8)}] ${r.label.padEnd(62)} | ${ci.pct.toFixed(1).padStart(5)}% [${ci.lo.toFixed(0)}-${ci.hi.toFixed(0)}%] | D:${r.draws}/${r.runs} | ${String(r.avgDist).padStart(4)}m | ${gateStr}`
      );
      md.push(
        `| ${r.label} | **${ci.pct.toFixed(1)}%** (${r.winsA}/${r.runs}) | ${ci.lo.toFixed(0)}–${ci.hi.toFixed(0)}% | ${r.draws}/${r.runs} | ${r.avgDist}m | ${gateStr} | **${status}** | ${r.note} |`
      );
    }
    md.push('');
  }

  // 3. Same-Class Preset Leaderboards
  const sameClassCats = ['Fighter 1v1', 'Bomber 1v1', 'Corvette 1v1', 'Frigate 1v1', 'Destroyer 1v1', 'Cruiser 1v1'];
  const presetStatsByCat = {};
  if (results.some((r) => r.block === 'same_class')) {
    md.push('## 3. Same-Class Preset & Weapon Parity (Veteran L6)');
    for (const cat of sameClassCats) {
      const rows = results.filter((r) => r.category === cat);
      if (rows.length === 0) continue;
      const byPreset = {};
      const ensure = (p) => {
        if (!byPreset[p]) byPreset[p] = { preset: p, wins: 0, losses: 0, draws: 0, total: 0, sumT: 0 };
        return byPreset[p];
      };
      for (const r of rows) {
        const a = ensure(r.presetA);
        const b = ensure(r.presetB);
        a.wins += r.winsA; a.losses += r.winsB; a.draws += r.draws; a.total += r.runs; a.sumT += r.avgTime * r.runs;
        b.wins += r.winsB; b.losses += r.winsA; b.draws += r.draws; b.total += r.runs; b.sumT += r.avgTime * r.runs;
      }
      const list = Object.values(byPreset).sort((x, y) => y.wins / y.total - x.wins / x.total);
      presetStatsByCat[cat] = list;
      console.log(`\n--- ${cat} ---`);
      md.push(`\n### ${cat}`);
      md.push('| Preset | W-L-D | Win % | 95% CI | Avg Time | Flag |');
      md.push('|---|---:|---:|---|---:|---|');
      for (const p of list) {
        const ci = wilsonCI(p.wins, p.total);
        const avgT = p.sumT / p.total;
        let flag = 'OK';
        if (ci.pct < 32) {
          flag = 'WEAK';
          outliers.push(`${cat} / ${p.preset}: ${ci.pct.toFixed(1)}% [${ci.lo.toFixed(1)}-${ci.hi.toFixed(1)}%] (WEAK)`);
        } else if (ci.pct > 68) {
          flag = 'STRONG';
          outliers.push(`${cat} / ${p.preset}: ${ci.pct.toFixed(1)}% [${ci.lo.toFixed(1)}-${ci.hi.toFixed(1)}%] (STRONG)`);
        }
        console.log(
          `  ${p.preset.padEnd(22)} ${`${p.wins}-${p.losses}-${p.draws}`.padStart(12)} ${ci.pct.toFixed(1).padStart(6)}% [${ci.lo.toFixed(1)}-${ci.hi.toFixed(1)}%] ${avgT.toFixed(1).padStart(6)}s  ${flag}`
        );
        md.push(`| \`${p.preset}\` | ${p.wins}-${p.losses}-${p.draws} | ${ci.pct.toFixed(1)}% | ${ci.lo.toFixed(1)}–${ci.hi.toFixed(1)}% | ${avgT.toFixed(1)}s | ${flag} |`);
      }
    }
    md.push('');
  }

  // 4. Cross-Class Point Parity
  const crossRows = results.filter((r) => r.block === 'cross_class');
  const crossByCat = {};
  if (crossRows.length > 0) {
    console.log('\n--- CROSS-CLASS EQUAL-POINT PARITY ---');
    md.push('## 4. Cross-Class Equal-Point Parity (1/2/3/9/18/27pt)');
    md.push('| Matchup Bracket | N | Side A % | 95% CI | Draws | Avg Time | Status |');
    md.push('|---|---:|---:|---|---:|---:|---|');
    const catOrder = [];
    for (const r of crossRows) {
      if (!crossByCat[r.category]) {
        crossByCat[r.category] = { winsA: 0, winsB: 0, draws: 0, runs: 0, sumT: 0 };
        catOrder.push(r.category);
      }
      const g = crossByCat[r.category];
      g.winsA += r.winsA; g.winsB += r.winsB; g.draws += r.draws; g.runs += r.runs; g.sumT += r.avgTime * r.runs;
    }
    for (const cat of catOrder) {
      const g = crossByCat[cat];
      const ci = wilsonCI(g.winsA, g.runs);
      const avgT = g.sumT / g.runs;
      const drawPct = (g.draws / g.runs) * 100;
      let status = 'OK';
      if (ci.pct < 35 || ci.pct > 65) {
        status = ci.pct < 35 ? 'SIDE-B FAV' : 'SIDE-A FAV';
        outliers.push(`${cat}: Side A ${ci.pct.toFixed(1)}% [${ci.lo.toFixed(1)}-${ci.hi.toFixed(1)}%] (${status})`);
      }
      console.log(
        `  ${cat.padEnd(50)} ${String(g.runs).padStart(5)} ${ci.pct.toFixed(1).padStart(6)}% [${ci.lo.toFixed(1)}-${ci.hi.toFixed(1)}%] D:${drawPct.toFixed(0)}% ${avgT.toFixed(1)}s  ${status}`
      );
      md.push(`| ${cat} | ${g.runs} | ${ci.pct.toFixed(1)}% | ${ci.lo.toFixed(1)}–${ci.hi.toFixed(1)}% | ${drawPct.toFixed(0)}% | ${avgT.toFixed(1)}s | ${status} |`);
    }
    md.push('');
  }

  // 5. Faction Parity
  const facRows = results.filter((r) => r.block === 'factions');
  const facAgg = {};
  if (facRows.length > 0) {
    console.log('\n--- FACTION BASE-HULL PARITY ---');
    md.push('## 5. Faction Base-Hull Parity');
    for (const f of ['treaty', 'concord', 'farline']) {
      facAgg[f] = { wins: 0, losses: 0, draws: 0, total: 0 };
    }
    for (const r of facRows) {
      facAgg[r.facA].wins += r.winsA; facAgg[r.facA].losses += r.winsB; facAgg[r.facA].draws += r.draws; facAgg[r.facA].total += r.runs;
      facAgg[r.facB].wins += r.winsB; facAgg[r.facB].losses += r.winsA; facAgg[r.facB].draws += r.draws; facAgg[r.facB].total += r.runs;
    }
    md.push('| Faction | W-L-D | Win % | 95% CI | Status |');
    md.push('|---|---:|---:|---|---|');
    for (const f of ['treaty', 'concord', 'farline']) {
      const s = facAgg[f];
      const ci = wilsonCI(s.wins, s.total);
      const flag = ci.pct < 40 || ci.pct > 60 ? 'SKEW' : 'OK';
      if (flag === 'SKEW') outliers.push(`Faction ${f}: ${ci.pct.toFixed(1)}% [${ci.lo.toFixed(1)}-${ci.hi.toFixed(1)}%]`);
      console.log(`  ${f.toUpperCase().padEnd(10)} ${s.wins}-${s.losses}-${s.draws}  ${ci.pct.toFixed(1)}% [${ci.lo.toFixed(1)}-${ci.hi.toFixed(1)}%]  ${flag}`);
      md.push(`| ${f.toUpperCase()} | ${s.wins}-${s.losses}-${s.draws} | ${ci.pct.toFixed(1)}% | ${ci.lo.toFixed(1)}–${ci.hi.toFixed(1)}% | ${flag} |`);
    }
    md.push('');
  }

  console.log(`\n--- OUTLIERS & DIAGNOSTIC FLAGS (${outliers.length}) ---`);
  md.push(`## 6. Outliers & Diagnostic Flags (${outliers.length})`);
  if (outliers.length === 0) {
    console.log('  NONE — All ladders, parity brackets, and exploit gates healthy!');
    md.push('_None — all AI ladders, weapon parity brackets, and exploit gates passed._');
  } else {
    for (const o of outliers) {
      console.log(`  * ${o}`);
      md.push(`- ${o}`);
    }
  }
  md.push('');

  return { ladders, presetStatsByCat, crossByCat, facAgg, outliers, markdown: md.join('\n') };
}

async function main() {
  const args = process.argv.slice(2);
  const getVal = (prefix, fallback) => {
    const eq = args.find((a) => a.startsWith(prefix + '='));
    return eq ? eq.slice(prefix.length + 1) : fallback;
  };

  const runs = Math.max(2, parseInt(getVal('--runs', '30'), 10) || 30);
  const ladderDuels = Math.max(1, parseInt(getVal('--ladder-duels', '2'), 10) || 2);
  const exploitRuns = Math.max(4, parseInt(getVal('--exploit-runs', '20'), 10) || 20);
  const blockFilter = getVal('--block', 'all');
  const outPath = getVal('--out', '');
  const mdPath = getVal('--md', '');
  const numWorkers = Math.max(1, Math.min(os.cpus().length, parseInt(getVal('--workers', String(os.cpus().length)), 10) || 4));

  const configs = buildConfigurations(blockFilter, { runs, ladderDuels, exploitRuns });
  const totalMatches = configs.reduce((s, c) => s + (c.runs || 0), 0);
  console.log(
    `Starting Overnight AI & Balance Pass [blocks=${blockFilter}]: ${configs.length} configs (${totalMatches} matches) across ${numWorkers} worker(s)...`
  );

  // Interleave configs across workers for even CPU load
  const buckets = Array.from({ length: numWorkers }, () => []);
  configs.forEach((cfg, i) => buckets[i % numWorkers].push(cfg));

  const t0 = Date.now();
  let completedConfigs = 0;
  let completedMatches = 0;
  const allResults = [];

  await Promise.all(
    buckets.map(
      (bucket, workerId) =>
        new Promise((resolve, reject) => {
          if (bucket.length === 0) return resolve();
          const w = new Worker(__filename, { workerData: { configs: bucket, workerId } });
          w.on('message', (msg) => {
            if (msg.type === 'progress') {
              completedConfigs++;
              completedMatches += msg.summary.runs;
              if (completedConfigs % 25 === 0 || completedConfigs === configs.length) {
                const elapsed = (Date.now() - t0) / 1000;
                const pct = ((completedConfigs / configs.length) * 100).toFixed(0);
                console.log(
                  `  [${pct.padStart(3)}%] ${completedConfigs}/${configs.length} configs (${completedMatches}/${totalMatches} matches) — ${elapsed.toFixed(1)}s`
                );
              }
            } else if (msg.type === 'done') {
              allResults.push(...msg.results);
            }
          });
          w.on('error', reject);
          w.on('exit', (code) => {
            if (code !== 0) reject(new Error(`Worker ${workerId} exited with code ${code}`));
            else resolve();
          });
        })
    )
  );

  allResults.sort((a, b) => a.idx - b.idx);
  const elapsedSec = (Date.now() - t0) / 1000;
  const summary = summarizeResults(allResults, elapsedSec);

  if (outPath) {
    const absOut = path.resolve(ROOT, outPath);
    fs.mkdirSync(path.dirname(absOut), { recursive: true });
    fs.writeFileSync(
      absOut,
      JSON.stringify(
        {
          generatedAt: new Date().toISOString(),
          configCount: configs.length,
          totalMatches,
          elapsedSec: Number(elapsedSec.toFixed(2)),
          ladders: summary.ladders,
          outliers: summary.outliers,
          results: allResults
        },
        null,
        2
      )
    );
    console.log(`\nSaved full JSON report -> ${absOut}`);
  }

  if (mdPath) {
    const absMd = path.resolve(ROOT, mdPath);
    fs.mkdirSync(path.dirname(absMd), { recursive: true });
    fs.writeFileSync(absMd, summary.markdown);
    console.log(`Saved Markdown report -> ${absMd}`);
  }
  process.exit(0);
}

if (isMainThread) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
