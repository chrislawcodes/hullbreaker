#!/usr/bin/env python3
"""
BITTER ORBIT — Combat Feel, Physics Invariant & Adversarial Strategy Exploit Audit

Goes beyond symmetric AI-vs-AI win rates to catch real player-facing issues:
  1. Physics & Drift Invariants across all 6 ship classes (coast retention, 90° turn slip angle,
     cruise/boost speed-cap integrity, parked vs cruise rudder authority).
  2. Combat Feel & Pacing Telemetry (time to 1st shield break, time to 1st hull dmg,
     shield-phase vs exposed-hull %, match duration, draw rate, human-aim proxy pacing).
  3. Adversarial Exploit & Skill Matrix (9 human strategy archetypes pitted against Veteran ShipAI):
       - SpinTurtle          (parked + High Shields + hold A forever)
       - MovingSpin HiShd    (hold W + hold A forever in High Shields)
       - MovingSpin Balanced (hold W + hold A forever in Balanced — bypasses parked rudder!)
       - HighShdCamp         (normal AI steering locked permanently on High Shields)
       - QFlickerCheese      (flickers [Q] to High Shields 0.48s before heavy impacts, then Balanced)
       - FaceTankRam         (hold W nose-first straight at enemy — sanity baseline)
       - CloakHitRun         (Destroyer cloak -> 1.25s stealth -> ambush volley -> boost kite)
       - MaxRangeKiter       (snipe at max range with High Engines — INFO only, countered by missions)
       - ShieldEdgeTurner    (skilled tactical human proxy: steady broadside orbit + shield rotation)
"""

import math
import os
import subprocess
import sys
import tempfile
import time
from playwright.sync_api import sync_playwright

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(line_buffering=True)

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def prepare_bundle(bundle_arg):
    """Return (bundle_path, is_temp). Auto-builds a fresh standalone bundle if no path was passed."""
    if bundle_arg:
        path = os.path.abspath(bundle_arg)
        if not os.path.exists(path):
            raise FileNotFoundError(f"Bundle not found: {path}")
        return path, False
    fd, tmp_path = tempfile.mkstemp(prefix="bitter_orbit_audit_", suffix=".html")
    os.close(fd)
    subprocess.run(
        ["node", os.path.join(REPO_ROOT, "tools", "build_standalone.js"), tmp_path],
        cwd=REPO_ROOT,
        check=True,
    )
    return tmp_path, True

PHYSICS_AUDIT_JS = r"""
() => {
  const HB = window.Hullbreaker;
  const dt = 1 / 60;
  const classes = ['fighter_mk1', 'bomber_mk1', 'corvette_mk1', 'destroyer_mk1', 'frigate_mk1', 'cruiser_mk1'];
  const out = [];

  for (const cid of classes) {
    const subs = { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'standard' };
    const mkShip = () => new HB.Ship({
      id: 'phys_' + cid, name: cid, team: 'player', factionId: 'treaty',
      isPlayer: false, shipDefId: cid, subsystems: subs, x: 0, y: 0, angle: 0
    });
    const def = mkShip().def;

    // 1. Cruise Speed Cap Integrity (6s full W)
    let sh = mkShip();
    let maxCruiseObs = 0;
    for (let f = 0; f < 60 * 6; f++) {
      sh.controls.thrust = 1.0; sh.controls.boost = false; sh.controls.turn = 0;
      sh.update(dt, [], null, null, null, null, [], [], [sh]);
      maxCruiseObs = Math.max(maxCruiseObs, sh.body.getSpeed());
    }

    // 2. Coast 2s Retention (from maxCruiseSpeed, cut engines for 2.0s)
    sh = mkShip();
    sh.body.vx = def.maxCruiseSpeed; sh.body.vy = 0;
    for (let f = 0; f < 60 * 2; f++) {
      sh.controls.thrust = 0; sh.controls.boost = false; sh.controls.turn = 0;
      sh.update(dt, [], null, null, null, null, [], [], [sh]);
    }
    const coast2sPct = (sh.body.getSpeed() / Math.max(1, def.maxCruiseSpeed)) * 100;

    // 3. 90-deg Turn Peak Sideways Slip Angle (from full cruise, hold W + turn +1 until rotated ~90 deg)
    sh = mkShip();
    sh.body.vx = def.maxCruiseSpeed; sh.body.vy = 0; sh.body.angle = 0;
    let peakSlipDeg = 0;
    let rotated = 0;
    for (let f = 0; f < 60 * 5 && rotated < Math.PI * 0.55; f++) {
      const prevA = sh.body.angle;
      sh.controls.thrust = 1.0; sh.controls.boost = false; sh.controls.turn = 1.0;
      sh.update(dt, [], null, null, null, null, [], [], [sh]);
      rotated += Math.abs(HB.Math.angleDelta(prevA, sh.body.angle));
      const spd = sh.body.getSpeed();
      if (spd > 20) {
        const velAng = Math.atan2(sh.body.vy, sh.body.vx);
        const slip = Math.abs(HB.Math.angleDelta(sh.body.angle, velAng)) * HB.Math.RAD_TO_DEG;
        if (slip > peakSlipDeg) peakSlipDeg = slip;
      }
    }

    // 4. Boost Speed Cap Integrity + 1.5s Post-Boost Glide Excess Retention
    sh = mkShip();
    sh.body.vx = def.maxCruiseSpeed; sh.body.vy = 0;
    let maxBoostObs = 0;
    for (let f = 0; f < 60 * 3; f++) {
      sh.boostFuel = sh.maxBoostFuel;
      sh.controls.thrust = 1.0; sh.controls.boost = true; sh.controls.turn = 0;
      sh.update(dt, [], null, null, null, null, [], [], [sh]);
      maxBoostObs = Math.max(maxBoostObs, sh.body.getSpeed());
    }
    const spdAtRelease = sh.body.getSpeed();
    for (let f = 0; f < Math.round(60 * 1.5); f++) {
      sh.controls.thrust = 1.0; sh.controls.boost = false; sh.controls.turn = 0;
      sh.update(dt, [], null, null, null, null, [], [], [sh]);
    }
    const excessStart = Math.max(1, spdAtRelease - def.maxCruiseSpeed);
    const boostGlide15Pct = Math.max(0, (sh.body.getSpeed() - def.maxCruiseSpeed) / excessStart) * 100;

    // 5. Parked vs Cruise Turn Rate (2.5s full turn)
    sh = mkShip();
    for (let f = 0; f < 150; f++) {
      sh.controls.thrust = 0; sh.controls.turn = 1.0;
      sh.update(dt, [], null, null, null, null, [], [], [sh]);
    }
    const parkedOmega = Math.abs(sh.body.angularVelocity);

    sh = mkShip();
    sh.body.vx = def.maxCruiseSpeed;
    for (let f = 0; f < 150; f++) {
      sh.body.vx = Math.cos(sh.body.angle) * def.maxCruiseSpeed;
      sh.body.vy = Math.sin(sh.body.angle) * def.maxCruiseSpeed;
      sh.controls.thrust = 0; sh.controls.turn = 1.0;
      sh.update(dt, [], null, null, null, null, [], [], [sh]);
    }
    const cruiseOmega = Math.abs(sh.body.angularVelocity);

    out.push({
      id: cid,
      maxCruiseSpec: def.maxCruiseSpeed,
      maxCruiseObs: Number(maxCruiseObs.toFixed(1)),
      maxBoostSpec: def.maxBoostSpeed,
      maxBoostObs: Number(maxBoostObs.toFixed(1)),
      coast2sPct: Number(coast2sPct.toFixed(1)),
      peakSlipDeg: Number(peakSlipDeg.toFixed(1)),
      boostGlide15Pct: Number(boostGlide15Pct.toFixed(1)),
      parkedDegSec: Number((parkedOmega * HB.Math.RAD_TO_DEG).toFixed(1)),
      cruiseDegSec: Number((cruiseOmega * HB.Math.RAD_TO_DEG).toFixed(1)),
      rudderRatio: Number((parkedOmega / Math.max(0.01, cruiseOmega)).toFixed(2)),
      hasQuad: Boolean(sh.hasQuadShields)
    });
  }
  return out;
}
"""

DUEL_JS = r"""
(cfg) => {
  const HB = window.Hullbreaker;
  const g = HB.instance;
  const dt = 1 / 30;
  const maxSteps = Math.round((cfg.maxTime || 210) / dt);

  let seed = cfg.seed >>> 0;
  const origRandom = Math.random;
  Math.random = () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  try {
    g.arenaMode = 'open';
    g.gameMode = 'skirmish';
    const facA = cfg.facA || 'treaty';
    const facB = cfg.facB || 'treaty';
    g.playerFaction = facA; g.enemyFaction = facB;
    g.allyAiDifficulty = 'veteran'; g.enemyAiDifficulty = 'veteran'; g.aiDifficulty = 'veteran';
    g.world.allyAiDifficulty = 'veteran'; g.world.enemyAiDifficulty = 'veteran'; g.world.aiDifficulty = 'veteran';
    g.applyMatchupPreset('cruiser_1v1', false);
    g._initMatchEntities();
    g.state = 'PLAYING';
    g.world.ships = []; g.world.ais = []; g.world.projectiles = [];
    g.world.asteroids = []; g.world.beams = []; g.world.tethers = [];
    g.world.vortices = []; g.world.burnZones = [];
    g.world.fleetOrder = 'ENGAGE'; g.fleetOrder = 'ENGAGE';

    const cloneFor = (sid, pid) =>
      sid === 'cruiser_mk1' ? HB.Data.cloneCruiserPresetMounts(pid)
      : sid === 'destroyer_mk1' ? HB.Data.cloneDestroyerPresetMounts(pid)
      : sid === 'frigate_mk1' ? HB.Data.cloneFrigatePresetMounts(pid)
      : HB.Data.cloneCorvettePresetMounts(pid);

    const subFor = (sid, pid) => {
      const m = sid === 'cruiser_mk1' ? HB.Data.CRUISER_PRESETS
        : sid === 'destroyer_mk1' ? HB.Data.DESTROYER_PRESETS
        : sid === 'frigate_mk1' ? HB.Data.FRIGATE_PRESETS
        : HB.Data.CORVETTE_PRESETS;
      const p = m && m[pid];
      return p && p.subsystems ? Object.assign({}, p.subsystems) : HB.Data.normalizeSubsystems();
    };

    const pColors = (HB.Factions.getFaction('treaty') && HB.Factions.getFaction('treaty').colors) || { hull: '#58b8ff', trim: '#7dd3fc', glow: '#38bdf8' };
    const eColors = (HB.Factions.getFaction('concord') && HB.Factions.getFaction('concord').colors) || { hull: '#ff6b6b', trim: '#fca5a5', glow: '#ef4444' };

    const spawnShip = (spec, idx, team, fac, xPos, ang, colors) => {
      const sh = new HB.Ship({
        id: `${team}_${idx}`, name: `${team}-${idx}`, team, factionId: fac,
        diplomacy: g.world.diplomacy, isPlayer: false,
        shipDefId: spec.hull, subsystems: subFor(spec.hull, spec.preset),
        mountConfigs: cloneFor(spec.hull, spec.preset), autoSafetyFloor: 0.25,
        x: xPos, y: 0, angle: ang, colors
      });
      if (sh.hasQuadShields) sh.setShieldMode('balanced');
      g.world.ships.push(sh);
      return sh;
    };

    const sA = spawnShip(cfg.shipA, 0, 'player', facA, -620, 0, pColors);
    const sB = spawnShip(cfg.shipB, 0, 'enemy', facB, 620, Math.PI, eColors);
    g.world.player = sA;
    g.world.enemy = sB;

    const botA = cfg.botA || 'normal';
    if (botA === 'normal' || botA === 'high_shields_camp' || botA === 'human_proxy' || botA === 'q_flicker_cheese') {
      g.world.ais.push(g._createAI(sA));
    }
    g.world.ais.push(g._createAI(sB));

    // Human proxy aim-lag buffer
    const aimHistory = [];
    let humanAimJitter = 0;
    let jitterTimer = 0;

    // Telemetry
    let contactTime = null;
    let firstShieldBreakTime = null;
    let firstHullDmgTime = null;
    let shieldUpCombatSteps = 0;
    let exposedHullCombatSteps = 0;
    let totalCombatSteps = 0;
    let distSum = 0;
    let maxSpdObs = 0;

    // Custom adversarial bot driver for Side A
    const driveAdversarialBot = () => {
      const dx = sB.body.x - sA.body.x;
      const dy = sB.body.y - sA.body.y;
      const dist = Math.hypot(dx, dy);
      const angToB = Math.atan2(dy, dx);
      // Lead aim point
      let leadSpd = 950;
      for (const sl of sA.weapons) {
        if (sl.controlGroup === 'primary' && sl.def.projectileSpeed > 0 && sl.def.projectileSpeed < 5000) {
          leadSpd = sl.def.projectileSpeed; break;
        }
      }
      const leadT = Math.min(1.5, dist / Math.max(200, leadSpd));
      const aimX = sB.body.x + sB.body.vx * leadT;
      const aimY = sB.body.y + sB.body.vy * leadT;

      const driveSecBank = (smartPd) => {
        sA.controls.fireSecondaryBank = false;
        sA.controls.secondaryAimWorldX = null;
        sA.controls.secondaryAimWorldY = null;
        if (!sA.usesSecondaryCapacitor || sA.secCapLocked) return;
        const bDef = sA.getSecondaryBankWeaponDef ? sA.getSecondaryBankWeaponDef() : null;
        if (!bDef) return;
        const bRange = bDef.range || 680;
        if (smartPd && g.world.projectiles) {
          let bestP = null, bestD = bRange;
          for (const pr of g.world.projectiles) {
            if (!pr.alive || pr.team === sA.team || !pr.isInterceptable || !pr.isInterceptable()) continue;
            const pd = Math.hypot(pr.x - sA.body.x, pr.y - sA.body.y);
            if (pd < bestD) { bestD = pd; bestP = pr; }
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

      if (botA === 'spin_turtle' || botA === 'moving_spin' || botA === 'moving_spin_balanced') {
        if (sA.hasQuadShields) {
          sA.setShieldMode(botA === 'moving_spin_balanced' ? 'balanced' : 'high_shields');
        }
        sA.controls.thrust = botA === 'spin_turtle' ? 0.0 : 0.78;
        sA.controls.turn = 1.0;
        sA.controls.boost = false;
        sA.controls.aimWorldX = aimX;
        sA.controls.aimWorldY = aimY;
        // Fire LMB whenever either broadside/prow can bear, RMB whenever ready in range
        let canPri = false, canSec = false;
        for (const sl of sA.weapons) {
          if (sl.offline) continue;
          const rel = Math.abs(HB.Math.angleDelta(sl.worldAimAngle, Math.atan2(aimY - sA.body.y, aimX - sA.body.x)));
          if (sl.controlGroup === 'primary' && sl.cooldownTimer <= 0 && rel < 0.14 && dist <= (sl.def.range || 950)) canPri = true;
          if (sl.controlGroup === 'secondary' && sl.cooldownTimer <= 0 && rel < 0.35 && dist <= (sl.def.range || 850)) canSec = true;
        }
        sA.controls.firePrimary = canPri;
        sA.controls.fireSecondary = canSec;
        driveSecBank(false);
        sA.controls.markedTarget = sB;
        return;
      }

      if (botA === 'max_range_kiter') {
        if (sA.hasQuadShields) sA.setShieldMode('high_engines');
        const isBroad = sA.def.shipClass === 'Frigate' || sA.def.shipClass === 'Cruiser';
        const wantRange = isBroad ? (sA.def.shipClass === 'Cruiser' ? 1240 : 1020) : 1040;
        const desiredAng =
          dist < wantRange - 90
            ? HB.Math.normalizeAngle(angToB + Math.PI)
            : isBroad
              ? HB.Math.normalizeAngle(angToB - 1.45)
              : angToB;
        const delta = HB.Math.angleDelta(sA.body.angle, desiredAng);
        sA.controls.turn = HB.Math.clamp(delta * 3.2, -1, 1);
        sA.controls.thrust = dist < wantRange - 90 ? 1.0 : dist > wantRange + 80 ? 0.85 : 0.35;
        sA.controls.boost = dist < wantRange - 140 && sA.boostFuel > 30;
        sA.controls.aimWorldX = aimX;
        sA.controls.aimWorldY = aimY;
        let canPri = false, canSec = false;
        for (const sl of sA.weapons) {
          if (sl.offline) continue;
          const rel = Math.abs(HB.Math.angleDelta(sl.worldAimAngle, Math.atan2(aimY - sA.body.y, aimX - sA.body.x)));
          if (sl.controlGroup === 'primary' && sl.cooldownTimer <= 0 && rel < 0.12 && dist <= (sl.def.range || 1350)) canPri = true;
          if (sl.controlGroup === 'secondary' && sl.cooldownTimer <= 0 && !sl.def.isCloak && rel < 0.35 && dist <= (sl.def.range || 950)) canSec = true;
        }
        sA.controls.firePrimary = canPri;
        sA.controls.fireSecondary = canSec;
        driveSecBank(true);
        sA.controls.markedTarget = sB;
        return;
      }

      if (botA === 'backpedal_kiter') {
        if (sA.hasQuadShields) sA.setShieldMode('high_engines');
        const isBroad = sA.def.shipClass === 'Frigate' || sA.def.shipClass === 'Cruiser';
        const desiredAng = isBroad ? HB.Math.normalizeAngle(angToB - 1.12) : angToB;
        const delta = HB.Math.angleDelta(sA.body.angle, desiredAng);
        sA.controls.turn = HB.Math.clamp(delta * 3.0, -1, 1);
        sA.controls.thrust = dist < 1050 ? -1.0 : 0.3;
        sA.controls.boost = false;
        sA.controls.aimWorldX = aimX;
        sA.controls.aimWorldY = aimY;
        let canPri = false, canSec = false;
        for (const sl of sA.weapons) {
          if (sl.offline) continue;
          const rel = Math.abs(HB.Math.angleDelta(sl.worldAimAngle, Math.atan2(aimY - sA.body.y, aimX - sA.body.x)));
          if (sl.controlGroup === 'primary' && sl.cooldownTimer <= 0 && rel < 0.14 && dist <= (sl.def.range || 1050)) canPri = true;
          if (sl.controlGroup === 'secondary' && sl.cooldownTimer <= 0 && !sl.def.isCloak && rel < 0.35 && dist <= (sl.def.range || 850)) canSec = true;
        }
        sA.controls.firePrimary = canPri;
        sA.controls.fireSecondary = canSec;
        driveSecBank(false);
        sA.controls.markedTarget = sB;
        return;
      }

      if (botA === 'face_tank_ram') {
        if (sA.hasQuadShields) sA.setShieldMode('balanced');
        const delta = HB.Math.angleDelta(sA.body.angle, angToB);
        sA.controls.turn = HB.Math.clamp(delta * 3.0, -1, 1);
        sA.controls.thrust = 1.0;
        sA.controls.boost = dist > 500;
        sA.controls.aimWorldX = aimX;
        sA.controls.aimWorldY = aimY;
        sA.controls.firePrimary = dist <= 900;
        sA.controls.fireSecondary = dist <= 800;
        driveSecBank(false);
        sA.controls.markedTarget = sB;
        return;
      }

      if (botA === 'shield_edge_turner') {
        // Skilled human baseline: drift-aware broadside orbit at ~560-640m, deliberate shield flip when facing cracks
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
        const optDist = sA.def.shipClass === 'Cruiser' ? 1450 : 560;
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
          if (dist < optDist - 120) {
            thrust = radSpd > 35 ? -0.35 : 0.55;
          } else if (predDist > optDist + 110) {
            thrust = 0.88;
          } else {
            thrust = 0.54;
          }
        }
        const delta = HB.Math.angleDelta(sA.body.angle, desiredAng);
        if (sA.hasQuadShields) {
          const facingKey = sA.classifyArmorArc ? sA.classifyArmorArc(sB.body.x, sB.body.y) : 'front';
          const facingDown = sA.isShieldUpOnArc ? !sA.isShieldUpOnArc(facingKey) : false;
          if (dist > optDist + 320 || (facingDown && !oppDown && Math.abs(delta) > 0.55)) {
            sA.setShieldMode('high_engines');
          } else {
            sA.setShieldMode('balanced');
          }
        }
        sA.controls.turn = HB.Math.clamp(delta * 2.8, -1, 1);
        sA.controls.thrust = thrust;
        sA.controls.boost = boost;
        sA.controls.aimWorldX = aimX;
        sA.controls.aimWorldY = aimY;
        let canPri = false, canSec = false;
        for (const sl of sA.weapons) {
          if (sl.offline) continue;
          const rel = Math.abs(HB.Math.angleDelta(sl.worldAimAngle, Math.atan2(aimY - sA.body.y, aimX - sA.body.x)));
          if (sl.controlGroup === 'primary' && sl.cooldownTimer <= 0 && rel < 0.14 && dist <= (sl.def.range || 1150)) canPri = true;
          if (sl.controlGroup === 'secondary' && sl.cooldownTimer <= 0 && rel < 0.35 && dist <= (sl.def.range || 950)) canSec = true;
        }
        sA.controls.firePrimary = canPri;
        sA.controls.fireSecondary = canSec;
        driveSecBank(true);
        sA.controls.markedTarget = sB;
        return;
      }

      if (botA === 'drift_kite_spin' || botA === 'reverse_wiggle') {
        const awayAng = HB.Math.normalizeAngle(angToB + Math.PI);
        const invD = dist > 1 ? 1 / dist : 0;
        const outSpd = -(sA.body.vx * dx + sA.body.vy * dy) * invD;
        if (botA === 'drift_kite_spin') {
          if (dist < 780 || outSpd < 90) {
            if (sA.hasQuadShields) sA.setShieldMode('high_engines');
            const d = HB.Math.angleDelta(sA.body.angle, awayAng);
            sA.controls.turn = HB.Math.clamp(d * 3.0, -1, 1);
            sA.controls.thrust = Math.abs(d) < 0.7 ? 1.0 : 0.25;
            sA.controls.boost = Math.abs(d) < 0.45 && dist < 820 && sA.boostFuel > 25;
          } else {
            if (sA.hasQuadShields) sA.setShieldMode('balanced');
            sA.controls.thrust = 0.0;
            sA.controls.boost = false;
            sA.controls.turn = 1.0;
          }
        } else {
          if (sA.hasQuadShields) sA.setShieldMode('balanced');
          if (sA._wigDir === undefined) sA._wigDir = 1;
          sA._wigT = (sA._wigT || 0) + dt;
          if (sA._wigT > 3.2) {
            sA._wigT = 0;
            sA._wigDir = -sA._wigDir;
          }
          sA.controls.thrust = -1.0;
          sA.controls.boost = false;
          sA.controls.turn = sA._wigDir;
        }
        sA.controls.aimWorldX = aimX;
        sA.controls.aimWorldY = aimY;
        let canPri = false, canSec = false;
        for (const sl of sA.weapons) {
          if (sl.offline) continue;
          const rel = Math.abs(HB.Math.angleDelta(sl.worldAimAngle, Math.atan2(aimY - sA.body.y, aimX - sA.body.x)));
          if (sl.controlGroup === 'primary' && sl.cooldownTimer <= 0 && rel < 0.14 && dist <= (sl.def.range || 1350)) canPri = true;
          if (sl.controlGroup === 'secondary' && sl.cooldownTimer <= 0 && rel < 0.35 && dist <= (sl.def.range || 950)) canSec = true;
        }
        sA.controls.firePrimary = canPri;
        sA.controls.fireSecondary = canSec;
        driveSecBank(false);
        sA.controls.markedTarget = sB;
        return;
      }

      if (botA === 'cloak_hit_run') {
        const cSlot = sA.getCloakSlot ? sA.getCloakSlot() : null;
        sA.controls.markedTarget = sB;
        sA.controls.aimWorldX = aimX;
        sA.controls.aimWorldY = aimY;
        sA.controls.firePrimary = false;
        sA.controls.fireSecondary = false;
        if (sA.cloaked) {
          const delta = HB.Math.angleDelta(sA.body.angle, angToB);
          sA.controls.turn = HB.Math.clamp(delta * 3.0, -1, 1);
          sA.controls.thrust = dist > 480 ? 1.0 : 0.25;
          sA.controls.boost = false;
          const elapsed = (cSlot && cSlot.def ? cSlot.def.cloakDuration || 6.5 : 6.5) - (sA.cloakTimer || 0);
          if (elapsed >= 1.25 && dist <= 780 && Math.abs(delta) < 0.25) {
            sA.controls.firePrimary = true;
          }
        } else if (cSlot && cSlot.cooldownTimer <= 0 && (sA.cloakShieldLockTimer || 0) <= 0) {
          sA.controls.fireSecondary = true;
          sA.controls.thrust = 0.6;
        } else {
          if (sA.hasQuadShields) sA.setShieldMode('high_engines');
          const awayAng = HB.Math.normalizeAngle(angToB + Math.PI);
          const delta = HB.Math.angleDelta(sA.body.angle, awayAng);
          sA.controls.turn = HB.Math.clamp(delta * 3.0, -1, 1);
          sA.controls.thrust = 1.0;
          sA.controls.boost = dist < 950 && sA.boostFuel > 25;
        }
        return;
      }
    };

    const aiDrivenBots = new Set(['normal', 'high_shields_camp', 'human_proxy', 'q_flicker_cheese']);
    if ((botA === 'q_flicker_cheese' || botA === 'high_shields_camp') && g.world.ais.length >= 1) {
      g.world.ais[0].shieldModeTimer = 9999;
    }

    const origApplyInputs = g._applyPlayerInputs;
    g._applyPlayerInputs = () => {};

    let elapsed = 0;
    try {
      for (let step = 0; step < maxSteps; step++) {
        if (!aiDrivenBots.has(botA)) {
          driveAdversarialBot();
        }
        g._fixedUpdate(dt);

        if (botA === 'high_shields_camp' && sA.hasQuadShields) {
          sA.setShieldMode('high_shields');
        } else if (botA === 'q_flicker_cheese' && sA.hasQuadShields) {
          let incomingSoon = false;
          for (const pr of g.world.projectiles) {
            if (!pr.alive || pr.team === sA.team) continue;
            const pdx = sA.body.x - pr.x, pdy = sA.body.y - pr.y;
            const pd = Math.hypot(pdx, pdy);
            const pspd = Math.hypot(pr.vx || 0, pr.vy || 0);
            if (pspd > 40 && pd / pspd < 0.55) {
              const closing = (pr.vx * pdx + pr.vy * pdy) / Math.max(1, pd * pspd);
              if (closing > 0.80 && (pr.weapon && (pr.weapon.damage || 0) >= 25)) {
                incomingSoon = true;
                break;
              }
            }
          }
          // Authentic Q-flicker cheese: farm high_engines speed between shots, flick to high_shields before impact
          sA.setShieldMode(incomingSoon ? 'high_shields' : 'high_engines');
        } else if (botA === 'human_proxy') {
          aimHistory.push({ x: sA.controls.aimWorldX, y: sA.controls.aimWorldY });
          if (aimHistory.length > 7) aimHistory.shift();
          jitterTimer -= dt;
          if (jitterTimer <= 0) {
            jitterTimer = 0.35;
            humanAimJitter = (Math.random() * 2 - 1) * 0.085;
          }
          const lagged = aimHistory[0];
          const adx = lagged.x - sA.body.x, ady = lagged.y - sA.body.y;
          const ad = Math.hypot(adx, ady);
          const aa = Math.atan2(ady, adx) + humanAimJitter;
          sA.controls.aimWorldX = sA.body.x + Math.cos(aa) * ad;
          sA.controls.aimWorldY = sA.body.y + Math.sin(aa) * ad;
        }

        elapsed += dt;
        maxSpdObs = Math.max(maxSpdObs, sA.body.getSpeed(), sB.body.getSpeed());

        const aDmg = sA.hull < sA.maxHull || (sA.shields && (sA.shields.front < sA.shields.maxFront || sA.shields.left < sA.shields.maxLeft || sA.shields.right < sA.shields.maxRight || sA.shields.rear < sA.shields.maxRear));
        const bDmg = sB.hull < sB.maxHull || (sB.shields && (sB.shields.front < sB.shields.maxFront || sB.shields.left < sB.shields.maxLeft || sB.shields.right < sB.shields.maxRight || sB.shields.rear < sB.shields.maxRear));
        if (contactTime === null && (aDmg || bDmg)) contactTime = elapsed;

        if (contactTime !== null && sA.alive && sB.alive) {
          totalCombatSteps++;
          distSum += Math.hypot(sB.body.x - sA.body.x, sB.body.y - sA.body.y);
          const anyDown = (sh) => sh.shields && (sh.shields.downTimers.front > 0 || sh.shields.downTimers.left > 0 || sh.shields.downTimers.right > 0 || sh.shields.downTimers.rear > 0);
          if (firstShieldBreakTime === null && (anyDown(sA) || anyDown(sB))) {
            firstShieldBreakTime = elapsed - contactTime;
          }
          if (firstHullDmgTime === null && (sA.hull < sA.maxHull - 1 || sB.hull < sB.maxHull - 1)) {
            firstHullDmgTime = elapsed - contactTime;
          }
          const bFacingUp = sB.isShieldUpFacingPoint ? sB.isShieldUpFacingPoint(sA.body.x, sA.body.y) : false;
          if (bFacingUp) shieldUpCombatSteps++;
          else exposedHullCombatSteps++;
        }

        if (!sA.alive || !sB.alive) break;
      }
    } finally {
      g._applyPlayerInputs = origApplyInputs;
    }

    const winner = sA.alive && !sB.alive ? 'A' : !sA.alive && sB.alive ? 'B' : 'DRAW';
    return {
      winner,
      totalTime: Number(elapsed.toFixed(1)),
      combatTime: Number((contactTime !== null ? elapsed - contactTime : elapsed).toFixed(1)),
      firstShieldBreak: firstShieldBreakTime !== null ? Number(firstShieldBreakTime.toFixed(1)) : null,
      firstHullDmg: firstHullDmgTime !== null ? Number(firstHullDmgTime.toFixed(1)) : null,
      shieldPhasePct: totalCombatSteps > 0 ? Number(((shieldUpCombatSteps / totalCombatSteps) * 100).toFixed(1)) : 0,
      avgDist: totalCombatSteps > 0 ? Math.round(distSum / totalCombatSteps) : 0,
      maxSpdObs: Number(maxSpdObs.toFixed(1)),
      hullA: Number(((sA.hull / sA.maxHull) * 100).toFixed(1)),
      hullB: Number(((sB.hull / sB.maxHull) * 100).toFixed(1))
    };
  } finally {
    Math.random = origRandom;
  }
}
"""

def avg(xs):
    return sum(xs) / len(xs) if xs else 0.0

def main():
    t0 = time.time()
    failures = []
    warnings = []
    bundle_arg = sys.argv[1] if len(sys.argv) > 1 else None
    bundle_path, is_temp = prepare_bundle(bundle_arg)

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            page = browser.new_page()
            page.goto(f"file://{bundle_path}", wait_until="load")
            page.wait_for_timeout(350)

            # ==================================================================
            # SUITE 1: PHYSICS & DRIFT INVARIANTS (ALL 6 PLAYABLE CLASSES)
            # ==================================================================
            print("\n=== SUITE 1: PHYSICS, DRIFT & RUDDER INVARIANTS (ALL 6 CLASSES) ===")
            phys = page.evaluate(PHYSICS_AUDIT_JS)
            print(f"  {'Class':<14} {'Cruise':>12} {'Boost':>12} {'Coast2s':>8} {'90°Slip':>8} {'BstGld':>7} {'Parked/Cruise °/s':>19} {'Rudder':>7}")
            for r in phys:
                c_ok = r['maxCruiseObs'] <= r['maxCruiseSpec'] * 1.03
                b_ok = r['maxBoostObs'] <= r['maxBoostSpec'] * 1.05
                coast_ok = r['coast2sPct'] >= 88.0
                slip_ok = r['peakSlipDeg'] >= 22.0
                rud_ok = True
                if r['id'] in ('frigate_mk1', 'cruiser_mk1'):
                    rud_ok = r['rudderRatio'] <= 0.42
                status = "OK" if (c_ok and b_ok and coast_ok and slip_ok and rud_ok) else "FAIL"
                print(
                    f"  {r['id']:<14} {r['maxCruiseObs']:5.1f}/{r['maxCruiseSpec']:<6} "
                    f"{r['maxBoostObs']:5.1f}/{r['maxBoostSpec']:<6} "
                    f"{r['coast2sPct']:7.1f}% {r['peakSlipDeg']:7.1f}° {r['boostGlide15Pct']:6.1f}% "
                    f"{r['parkedDegSec']:7.1f} / {r['cruiseDegSec']:<7.1f}   {r['rudderRatio']:5.2f}x  [{status}]"
                )
                if not c_ok: failures.append(f"{r['id']}: cruise runaway {r['maxCruiseObs']} > {r['maxCruiseSpec']}")
                if not b_ok: failures.append(f"{r['id']}: boost runaway {r['maxBoostObs']} > {r['maxBoostSpec']}")
                if not coast_ok: failures.append(f"{r['id']}: coast 2s retention too low ({r['coast2sPct']}% < 88%)")
                if not slip_ok: failures.append(f"{r['id']}: 90° turn slip too grippy ({r['peakSlipDeg']}° < 22°)")
                if not rud_ok: failures.append(f"{r['id']}: parked rudder too strong ({r['rudderRatio']}x > 0.42x)")

            # ==================================================================
            # SUITE 2: COMBAT FEEL & PACING BREAKDOWN (AI vs AI + HUMAN PROXY)
            # ==================================================================
            print("\n=== SUITE 2: COMBAT FEEL & PACING BREAKDOWN ===")
            pacing_cases = [
                ("Frigate 1v1 (AI vs AI)",       "normal",      {"hull": "frigate_mk1",   "preset": "broadside_brawler"}, {"hull": "frigate_mk1",   "preset": "siege_artillery"}, 8),
                ("Frigate 1v1 (HumanAimProxy)",  "human_proxy", {"hull": "frigate_mk1",   "preset": "broadside_brawler"}, {"hull": "frigate_mk1",   "preset": "siege_artillery"}, 8),
                ("Destroyer 1v1 (AI vs AI)",     "normal",      {"hull": "destroyer_mk1", "preset": "ghost_sub"},         {"hull": "destroyer_mk1", "preset": "breach_hound"},   8),
                ("Cruiser 1v1 (AI vs AI)",       "normal",      {"hull": "cruiser_mk1",   "preset": "line_breaker"},      {"hull": "cruiser_mk1",   "preset": "photon_flagship"},8),
                ("Cruiser 1v1 (HumanAimProxy)",  "human_proxy", {"hull": "cruiser_mk1",   "preset": "line_breaker"},      {"hull": "cruiser_mk1",   "preset": "photon_flagship"},8),
            ]
            print(f"  {'Scenario':<30} {'A-Win':>7} {'Draws':>6} {'MatchT':>7} {'1stShdBrk':>10} {'1stHull':>8} {'ShdUp%':>7} {'AvgDist':>8}")
            for label, botA, sA, sB, n in pacing_cases:
                runs = []
                for k in range(n):
                    runs.append(page.evaluate(DUEL_JS, {"botA": botA, "shipA": sA, "shipB": sB, "seed": 4100 + k * 97}))
                wins = sum(1 for r in runs if r["winner"] == "A")
                draws = sum(1 for r in runs if r["winner"] == "DRAW")
                sb = [r["firstShieldBreak"] for r in runs if r["firstShieldBreak"] is not None]
                hd = [r["firstHullDmg"] for r in runs if r["firstHullDmg"] is not None]
                shd_up = avg([r['shieldPhasePct'] for r in runs])
                adist = avg([r['avgDist'] for r in runs])
                print(
                    f"  {label:<30} {wins:2d}/{n:<2d}  {draws:2d}/{n:<2d}  "
                    f"{avg([r['totalTime'] for r in runs]):6.1f}s "
                    f"{(f'{avg(sb):.1f}s' if sb else 'n/a'):>10} "
                    f"{(f'{avg(hd):.1f}s' if hd else 'n/a'):>8} "
                    f"{shd_up:6.1f}% "
                    f"{adist:7.0f}m"
                )
                if draws / n > 0.25:
                    warnings.append(f"{label}: high draw rate ({draws}/{n})")
                if sb and avg(sb) > 15.0:
                    warnings.append(f"{label}: 1st shield break slow ({avg(sb):.1f}s > 15s)")
                if shd_up > 68.0:
                    warnings.append(f"{label}: target shields stay up {shd_up:.1f}% of combat (target <= 68%)")

            # ==================================================================
            # SUITE 3: ADVERSARIAL STRATEGY & EXPLOIT-BOT MATRIX (9 ARCHETYPES)
            # ==================================================================
            print("\n=== SUITE 3: ADVERSARIAL EXPLOIT & SKILL MATRIX (vs Veteran ShipAI) ===")
            # mode: 'max' = exploit must be <= gate; 'min' = skilled human baseline should be >= gate; 'info' = informational only
            exploit_cases = [
                ("SpinTurtle (Frigate)",          "spin_turtle",          {"hull": "frigate_mk1",   "preset": "broadside_brawler"}, {"hull": "frigate_mk1",   "preset": "broadside_brawler"}, 8, 37.5, "max",  "Parked + HighShd + spin A"),
                ("SpinTurtle (Cruiser)",          "spin_turtle",          {"hull": "cruiser_mk1",   "preset": "line_breaker"},      {"hull": "cruiser_mk1",   "preset": "line_breaker"},      8, 37.5, "max",  "Parked + HighShd + spin A"),
                ("MovingSpin HiShd (Frigate)",    "moving_spin",          {"hull": "frigate_mk1",   "preset": "broadside_brawler"}, {"hull": "frigate_mk1",   "preset": "broadside_brawler"}, 8, 50.0, "max",  "W+A circle-spin (HighShd)"),
                ("MovingSpin Balanced (Frigate)", "moving_spin_balanced", {"hull": "frigate_mk1",   "preset": "broadside_brawler"}, {"hull": "frigate_mk1",   "preset": "broadside_brawler"}, 8, 50.0, "max",  "W+A full-turn circle-spin!"),
                ("MovingSpin Balanced (Cruiser)", "moving_spin_balanced", {"hull": "cruiser_mk1",   "preset": "line_breaker"},      {"hull": "cruiser_mk1",   "preset": "line_breaker"},      8, 50.0, "max",  "W+A full-turn circle-spin!"),
                ("KiteSpinCombo (Cruiser)",       "drift_kite_spin",      {"hull": "cruiser_mk1",   "preset": "line_breaker"},      {"hull": "cruiser_mk1",   "preset": "line_breaker"},      8, 50.0, "max",  "Boost-drift kite + spin"),
                ("ReverseWiggle (Cruiser)",       "reverse_wiggle",       {"hull": "cruiser_mk1",   "preset": "line_breaker"},      {"hull": "cruiser_mk1",   "preset": "line_breaker"},      8, 50.0, "max",  "Hold S reverse + A/D spin"),
                ("HighShdCamp (Frigate)",         "high_shields_camp",    {"hull": "frigate_mk1",   "preset": "broadside_brawler"}, {"hull": "frigate_mk1",   "preset": "broadside_brawler"}, 8, 62.5, "max",  "Locked on High Shields"),
                ("HighShdCamp (Cruiser)",         "high_shields_camp",    {"hull": "cruiser_mk1",   "preset": "line_breaker"},      {"hull": "cruiser_mk1",   "preset": "line_breaker"},      8, 62.5, "max",  "Locked on High Shields"),
                ("QFlickerCheese (Frigate)",      "q_flicker_cheese",     {"hull": "frigate_mk1",   "preset": "broadside_brawler"}, {"hull": "frigate_mk1",   "preset": "broadside_brawler"}, 8, 62.5, "max",  "Flicker Q before hits"),
                ("QFlickerCheese (Cruiser)",      "q_flicker_cheese",     {"hull": "cruiser_mk1",   "preset": "line_breaker"},      {"hull": "cruiser_mk1",   "preset": "line_breaker"},      8, 62.5, "max",  "Flicker Q before hits"),
                ("FaceTankRam (Frigate)",         "face_tank_ram",        {"hull": "frigate_mk1",   "preset": "broadside_brawler"}, {"hull": "frigate_mk1",   "preset": "broadside_brawler"}, 8, 25.0, "max",  "Brain-dead W-key charge"),
                ("CloakHitRun (Ghost Sub)",       "cloak_hit_run",        {"hull": "destroyer_mk1", "preset": "ghost_sub"},         {"hull": "destroyer_mk1", "preset": "breach_hound"},      8, 75.0, "max",  "Cloak -> Ambush -> Boost kite"),
                ("CloakHitRun (Rail Lancer)",     "cloak_hit_run",        {"hull": "destroyer_mk1", "preset": "rail_lancer"},       {"hull": "destroyer_mk1", "preset": "breach_hound"},      8, 75.0, "max",  "Cloak -> Ambush -> Boost kite"),
                ("MaxRangeKiter (Frigate)",       "max_range_kiter",      {"hull": "frigate_mk1",   "preset": "broadside_brawler"}, {"hull": "frigate_mk1",   "preset": "lance_escort"},      8, 75.0,"info", "Sniper vs brawler (info)"),
                ("MaxRangeKiter (Cruiser)",       "max_range_kiter",      {"hull": "cruiser_mk1",   "preset": "line_breaker"},      {"hull": "cruiser_mk1",   "preset": "photon_flagship"},   8, 75.0, "info", "Sniper vs torp (info)"),
                ("ShieldEdgeTurner (Frigate)",    "shield_edge_turner",   {"hull": "frigate_mk1",   "preset": "broadside_brawler"}, {"hull": "frigate_mk1",   "preset": "broadside_brawler"}, 8, 37.5, "min",  "Skilled tactical human proxy"),
                ("ShieldEdgeTurner (Cruiser)",    "shield_edge_turner",   {"hull": "cruiser_mk1",   "preset": "line_breaker"},      {"hull": "cruiser_mk1",   "preset": "line_breaker"},      8, 37.5, "min",  "Skilled tactical human proxy"),
            ]
            print(f"  {'Strategy / Bot':<30} {'BotWin':>10} {'AIWin':>6} {'Draws':>6} {'Time':>7} {'Gate':>8}  {'Status'}")
            for label, botA, sA, sB, n, gate, mode, note in exploit_cases:
                runs = []
                for k in range(n):
                    runs.append(page.evaluate(DUEL_JS, {"botA": botA, "shipA": sA, "shipB": sB, "seed": 7700 + k * 131}))
                winsA = sum(1 for r in runs if r["winner"] == "A")
                winsB = sum(1 for r in runs if r["winner"] == "B")
                draws = sum(1 for r in runs if r["winner"] == "DRAW")
                pct = (winsA / n) * 100.0
                if mode == "max":
                    ok = pct <= gate
                    gate_str = f"<={gate:4.0f}%"
                    tag = "PASS" if ok else "EXPLOIT!"
                    if not ok:
                        failures.append(f"EXPLOIT DETECTED — {label}: won {winsA}/{n} ({pct:.0f}% > {gate:.0f}%)")
                elif mode == "min":
                    ok = pct >= gate
                    gate_str = f">={gate:4.0f}%"
                    tag = "VIABLE" if ok else "WEAK"
                    if not ok:
                        warnings.append(f"SKILLED BASELINE WEAK — {label}: won {winsA}/{n} ({pct:.0f}% < {gate:.0f}%)")
                else:
                    gate_str = "  info"
                    tag = "INFO"
                print(
                    f"  {label:<30} {winsA:2d}/{n} ({pct:3.0f}%) {winsB:2d}/{n}  {draws:2d}/{n}  "
                    f"{avg([r['totalTime'] for r in runs]):6.1f}s {gate_str:>8}  [{tag:<8}] {note}"
                )
                if draws / n >= 0.5:
                    warnings.append(f"{label}: stalled into draws ({draws}/{n})")

            browser.close()
    finally:
        if is_temp and os.path.exists(bundle_path):
            os.remove(bundle_path)

    print(f"\n=== AUDIT SUMMARY ({time.time() - t0:.1f}s) ===")
    if warnings:
        print(f"  WARNINGS ({len(warnings)}):")
        for w in warnings:
            print(f"    - {w}")
    if failures:
        print(f"  FAILURES ({len(failures)}):")
        for f in failures:
            print(f"    ! {f}")
        sys.exit(1)
    else:
        print("  ALL PHYSICS, DRIFT & EXPLOIT GATES PASSED!")

if __name__ == "__main__":
    main()

