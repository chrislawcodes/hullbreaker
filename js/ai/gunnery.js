(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  HB.AI = HB.AI || {};

  const INTERCEPT_PRIORITY = [
    { id: 'repulsor_cone', maxRange: 425, buffer: 14 },
    { id: 'shrapnel_cannon', maxRange: 425, buffer: 10 },
    { id: 'multi_arc_cannon', maxRange: 430, buffer: 12 },
    { id: 'flak_curtain', maxRange: 700, buffer: 12 },
    { id: 'autocannon', maxRange: 440, buffer: 8 },
    { id: 'pulse_repeater', maxRange: 420, buffer: 8 },
    { id: 'channeled_laser', maxRange: 960, buffer: 14 },
    { id: 'light_plasma_cannon', maxRange: 420, buffer: 10 }
  ];

  function isInstantBeamWeapon(w) {
    return Boolean(w && (w.fireMode === 'flash_lance' || w.fireMode === 'beam' || w.projectileSpeed >= 5000));
  }

  function findSlotByPredicate(ship, predicate) {
    for (let i = 0; i < ship.weapons.length; i++) {
      if (predicate(ship.weapons[i])) return i;
    }
    return -1;
  }

  /** Index of the ship's first drift-mine slot, or -1. */
  function findMineSlotIndex(ship) {
    const weps = ship && ship.weapons;
    if (!weps) return -1;
    for (let i = 0; i < weps.length; i++) {
      if (weps[i] && weps[i].weaponId === 'drift_mine') return i;
    }
    return -1;
  }

  /** Pure hardware weapon-slot readiness check (no skill reaction holds). */
  function isSlotReady(ship, index, energyBuffer) {
    if (index < 0 || index >= ship.weapons.length) return false;
    const slot = ship.weapons[index];
    if (!slot || slot.offline || (slot.reloadTimer || 0) > 0.05) return false;
    const w = slot.def;
    if (w.fireMode === 'beam' || w.fireMode === 'tether') {
      if (slot.beamOverheated) return false;
      const active = w.fireMode === 'beam' ? slot.beamActive : slot.tetherActive;
      return active ? (slot.beamHeat || 0) < 0.98 : slot.cooldownTimer <= 0.05 && (slot.beamHeat || 0) < 0.85;
    }
    if (w.zeroEnergy) {
      if (w.fireMode === 'rotary') return true;
      return slot.cooldownTimer <= 0.05;
    }
    if (w.fireMode === 'rotary') {
      return ship.energy >= w.energyCost + (energyBuffer || 10);
    }
    return slot.cooldownTimer <= 0.05 && ship.energy >= w.energyCost + (energyBuffer || 12);
  }

  /** Pick best hardware-ready manual slot for intercepting incoming Swarm Missile or Drift Mine. */
  function findBestInterceptSlot(ship, threatDist, readyGateFn) {
    for (let p = 0; p < INTERCEPT_PRIORITY.length; p++) {
      const spec = INTERCEPT_PRIORITY[p];
      if (threatDist > spec.maxRange) continue;
      const idx = findSlotByPredicate(
        ship,
        (sl) => sl.weaponId === spec.id && sl.controlGroup !== 'auto'
      );
      if (idx >= 0 && isSlotReady(ship, idx, spec.buffer) && (!readyGateFn || readyGateFn(idx))) {
        return idx;
      }
    }
    return -1;
  }

  /** Compute ideal engagement distance from the ship's non-auto weapons & hull class. */
  function getPreferredRange(ship) {
    const s = ship;
    const cls = s.def.shipClass;
    let sum = 0;
    let count = 0;
    const getPref = HB.Data.getWeaponPreferredRange;
    for (let i = 0; i < s.weapons.length; i++) {
      const sl = s.weapons[i];
      if (sl.controlGroup === 'auto' || sl.controlGroup === 'secondary_bank') continue;
      if (sl.def && sl.def.isCloak) continue;
      sum += getPref ? getPref(sl.def || sl.weaponId) : 460;
      count++;
    }
    const base = count > 0 ? sum / count : 460;
    if (cls === 'Cruiser') return HB.Math.clamp(base * 2.25, 1380, 1950);
    if (cls === 'Destroyer') return HB.Math.clamp(base * 1.45, 920, 1450);
    if (cls === 'Frigate') return HB.Math.clamp(base * 1.38, 880, 1520);
    if (cls === 'Corvette') {
      const hasShrapnelProw = s.weapons.some(
        (sl) => sl.controlGroup === 'primary' && sl.weaponId === 'shrapnel_cannon'
      );
      return hasShrapnelProw ? HB.Math.clamp(base, 275, 325) : Math.max(330, base);
    }
    return base;
  }

  /**
   * Exact lead point for a weapon def: instant beams / aiNoLead aim straight at the
   * target (outPt.noLead = true); everything else leads via computeLeadPoint.
   */
  function computeExactLead(ship, target, weaponDef, outPt) {
    if (!weaponDef || weaponDef.aiNoLead || isInstantBeamWeapon(weaponDef)) {
      outPt.x = target.body.x;
      outPt.y = target.body.y;
      outPt.noLead = true;
      return outPt;
    }
    const inheritFactor =
      typeof weaponDef.inheritVelocityFactor === 'number' ? weaponDef.inheritVelocityFactor : 0.25;
    const spd = weaponDef.aiLeadSpeed || weaponDef.projectileSpeed || 750;
    return computeLeadPoint(ship, target, spd, inheritFactor, weaponDef, outPt);
  }

  /**
   * Exact Ace-level (Lv 10) 2-iteration Newtonian intercept lead solver (noise-free, leadFactor = 1.0).
   * Layer 3 (SkillFilter) scales leadFactor and injects band-limited aim wander.
   */
  function computeLeadPoint(ship, target, projectileSpeed, inheritFactor, weaponDef, outPt) {
    const s = ship;
    const dx = target.body.x - s.body.x;
    const dy = target.body.y - s.body.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    const effSpeed = Math.max(projectileSpeed, 220);
    const ownInherit = typeof inheritFactor === 'number' ? inheritFactor : 0.25;
    let px;
    let py;
    let leadTime = 0;

    if (weaponDef && weaponDef.ignitionDelay > 0 && weaponDef.coldDropSideSpeed > 0) {
      // Exact 2-stage cold-drop rocket lead: ship velocity is only inherited during cold-drop,
      // then booster ignition resets velocity strictly along launchAngle and accelerates to maxProjectileSpeed.
      const tCold = weaponDef.ignitionDelay;
      const coldFwdSpd =
        typeof weaponDef.coldDropForwardSpeed === 'number' ? weaponDef.coldDropForwardSpeed : 56;
      const coldFwdDist = coldFwdSpd * tCold * 0.8;
      const kickBase = (weaponDef.projectileSpeed || 240) * 1.45;
      const maxSpd = weaponDef.maxProjectileSpeed || 900;
      const boostSpd = Math.min(maxSpd, Math.max(kickBase, (kickBase + maxSpd) * 0.58));
      const effBoost = Math.max(220, boostSpd);
      let tTotal = HB.Math.clamp(tCold + Math.max(0, distance - coldFwdDist) / effBoost, 0, 2.0);
      px = target.body.x + target.body.vx * tTotal - s.body.vx * ownInherit * tCold;
      py = target.body.y + target.body.vy * tTotal - s.body.vy * ownInherit * tCold;
      const d2 = Math.hypot(px - s.body.x, py - s.body.y);
      tTotal = HB.Math.clamp(tCold + Math.max(0, d2 - coldFwdDist) / effBoost, 0, 2.0);
      px = target.body.x + target.body.vx * tTotal - s.body.vx * ownInherit * tCold;
      py = target.body.y + target.body.vy * tTotal - s.body.vy * ownInherit * tCold;
      leadTime = tTotal;
    } else {
      const maxLeadT =
        weaponDef && weaponDef.maxLifetime > 0 ? Math.min(1.5, weaponDef.maxLifetime) : 1.5;
      let timeToTarget = HB.Math.clamp(distance / effSpeed, 0, maxLeadT);
      px = target.body.x + (target.body.vx - s.body.vx * ownInherit) * timeToTarget;
      py = target.body.y + (target.body.vy - s.body.vy * ownInherit) * timeToTarget;
      const d2 = Math.hypot(px - s.body.x, py - s.body.y);
      timeToTarget = HB.Math.clamp(d2 / effSpeed, 0, maxLeadT);
      px = target.body.x + (target.body.vx - s.body.vx * ownInherit) * timeToTarget;
      py = target.body.y + (target.body.vy - s.body.vy * ownInherit) * timeToTarget;
      leadTime = timeToTarget;
    }
    if (outPt) {
      outPt.x = px;
      outPt.y = py;
      outPt.leadTime = leadTime;
      outPt.noLead = false;
      return outPt;
    }
    return { x: px, y: py, leadTime, noLead: false };
  }

  /** Exact Ace-level turret aim point (noise-free; raw target pos for hitscan/no-lead weapons). */
  function computeTurretAimPoint(ship, target, weaponDef) {
    if (!weaponDef || weaponDef.aiNoLead || isInstantBeamWeapon(weaponDef)) {
      return { x: target.body.x, y: target.body.y, leadTime: 0, noLead: true };
    }
    const speed = weaponDef.aiLeadSpeed || weaponDef.projectileSpeed || 750;
    const inheritFactor =
      typeof weaponDef.inheritVelocityFactor === 'number' ? weaponDef.inheritVelocityFactor : 0.25;
    return computeLeadPoint(ship, target, speed, inheritFactor, weaponDef);
  }

  /** Exact Ace-level fixed-gun lead angle (noise-free). */
  function computeLeadAngle(ship, target, projectileSpeed, inheritFactor, weaponDef) {
    const pt = computeLeadPoint(ship, target, projectileSpeed, inheritFactor, weaponDef);
    return Math.atan2(pt.y - ship.body.y, pt.x - ship.body.x);
  }

  /** Exact Ace-level aim angle for a weapon definition (noise-free). */
  function aimAngleForWeapon(ship, weaponDef, target, angleToTarget) {
    if (!weaponDef || weaponDef.aiNoLead) {
      return angleToTarget;
    }
    const inheritFactor =
      typeof weaponDef.inheritVelocityFactor === 'number' ? weaponDef.inheritVelocityFactor : 0.25;
    return computeLeadAngle(
      ship,
      target,
      weaponDef.aiLeadSpeed || weaponDef.projectileSpeed || 750,
      inheritFactor,
      weaponDef
    );
  }

  /** Write turret aim world point onto ship.controls, applying ECM jamming wobble if active. */
  function applyTurretAimToControls(ship, aimPt, distance, maxJamDist) {
    if ((ship.ecmJammedTimer || 0) > 0) {
      const jamAng = (ship.animPhase || 0) * 3.7;
      const jamDist = Math.min(maxJamDist, distance * 0.135);
      ship.controls.aimWorldX = aimPt.x + Math.cos(jamAng) * jamDist;
      ship.controls.aimWorldY = aimPt.y + Math.sin(jamAng) * jamDist;
    } else {
      ship.controls.aimWorldX = aimPt.x;
      ship.controls.aimWorldY = aimPt.y;
    }
  }

  function shouldDropMine(ship, mineSlotIdx, distance, target, projectiles, readyGateFn) {
    if (mineSlotIdx < 0) return false;
    const s = ship;
    if (!isSlotReady(s, mineSlotIdx, 18) || (readyGateFn && !readyGateFn(mineSlotIdx))) return false;

    const maxMines = s.weapons[mineSlotIdx].def.maxActiveMines || 3;
    const ownMines = HB.AI.Sensors.getOwnMineStats(s, projectiles);
    const canRecycleOldest =
      ownMines.oldest &&
      HB.Math.dist(ownMines.oldest.x, ownMines.oldest.y, target.body.x, target.body.y) > 460;

    if (ownMines.count >= maxMines && !canRecycleOldest) {
      return false;
    }

    if (distance < 85 || distance > 460) return false;

    for (let i = 0; i < projectiles.length; i++) {
      const p = projectiles[i];
      if (p.alive && p.isMine && p.owner === s) {
        if (HB.Math.dist(s.body.x, s.body.y, p.x, p.y) < 115) {
          return false;
        }
      }
    }

    const angleFromTargetToUs = Math.atan2(s.body.y - target.body.y, s.body.x - target.body.x);
    const targetChasingUs =
      Math.abs(HB.Math.angleDelta(target.body.angle, angleFromTargetToUs)) < 0.78;
    const weArePullingAway =
      Math.abs(HB.Math.angleDelta(s.body.angle, angleFromTargetToUs)) < 1.2;

    return (targetChasingUs && distance <= 450) || (weArePullingAway && distance <= 390) || distance < 245;
  }

  /** Pure Ace-level manual weapon slot selector (zero skill conditionals). */
  function pickBestSlot(ship, distance, targetExposedArc, target, projectiles) {
    const s = ship;
    let bestIdx = 0;
    let bestScore = -999;

    const hittingFrontShield = target.shieldActive && targetExposedArc === 'FRONT';
    const bypassingShieldArc = targetExposedArc !== 'FRONT';
    let ownMines = null;

    for (let i = 0; i < s.weapons.length; i++) {
      const slot = s.weapons[i];
      if (slot.controlGroup === 'auto' || slot.controlGroup === 'secondary_bank') continue;
      const w = slot.def;
      let score = 0;

      if (w.id === 'light_plasma_cannon') score = distance <= 820 ? 54 : 22;
      else if (w.id === 'plasma_battery') {
        score = distance <= 960 ? (hittingFrontShield ? 92 : 66) : 22;
      } else if (w.id === 'ion_blaster') {
        score = distance <= 700 ? (hittingFrontShield ? 10 : 84) : 12;
      } else if (w.id === 'repulsor_cone') {
        score = distance <= 435 ? 86 : 6;
        if (hittingFrontShield && distance <= 435) score += 20;
      } else if (w.id === 'channeled_laser') {
        score = distance <= 650 ? (slot.beamActive ? 94 : hittingFrontShield ? 42 : 84) : 10;
      } else if (w.id === 'ion_cannon') {
        const ownEdge = HB.Data.getShipRangeOriginRadius(s);
        const ionEff = ownEdge + (w.range || 1200) + (target && target.body ? target.body.radius || 0 : 0);
        score = distance <= ionEff ? (hittingFrontShield ? (w.ionFiresThroughShields ? 68 : 10) : 88) : 10;
      } else if (w.id === 'gravity_vortex') {
        score = distance >= 120 && distance <= 820 ? 82 : 20;
      } else if (w.id === 'flak_curtain') {
        score = distance <= 840 ? 76 : 18;
      } else if (w.id === 'energy_orb') {
        score = distance >= 140 && distance <= 780 ? 72 : 20;
      } else if (w.id === 'multi_arc_cannon') {
        score = distance <= 500 ? (hittingFrontShield ? 10 : 84) : 8;
      } else if (w.id === 'autocannon') {
        score = distance <= 730 ? 82 : 18;
      } else if (w.id === 'pulse_repeater') {
        score = distance <= 730 ? 82 : 18;
      } else if (w.id === 'pulse_lance') {
        score = distance > 220 && distance <= 840 ? 74 : 22;
      } else if (w.id === 'focus_beam') {
        const bigShip = Boolean(target && target.def && target.def.shipClass !== 'Fighter');
        score = distance <= 440 && !slot.beamOverheated ? (slot.beamActive ? 94 : bigShip ? 88 : 68) : 8;
      } else if (w.id === 'shrapnel_cannon') {
        score = distance <= 500 ? 86 : 8;
      } else if (w.id === 'assault_rockets') {
        score = distance >= 140 && distance <= 600 ? 88 : 16;
        if (bypassingShieldArc) score += 15;
      } else if (w.id === 'interceptor_missiles') {
        score = distance > 220 && distance < 980 ? 72 : 22;
        if (hittingFrontShield) score += 18;
      } else if (w.id === 'drift_mine') {
        if (!ownMines) ownMines = HB.AI.Sensors.getOwnMineStats(s, projectiles);
        const underCap = ownMines.count < (w.maxActiveMines || 3);
        score = distance <= 440 && underCap ? 52 : 6;
      } else if (w.id === 'railgun') {
        score = distance > 240 && distance < 1450 ? 78 : 20;
      } else if (w.id === 'particle_lance') {
        score = distance > 180 && distance < 920 ? 86 : 16;
        if (hittingFrontShield) score += 24;
      } else if (w.id === 'siege_torpedo') {
        score = distance >= 220 && distance <= 1050 ? 92 : 18;
        if (
          target.def &&
          (target.def.shipClass === 'Cruiser' ||
            target.def.shipClass === 'Frigate' ||
            target.def.shipClass === 'Corvette' ||
            target.isOrbitalBase)
        ) {
          score += 22;
        }
        if (bypassingShieldArc) score += 24;
      } else if (w.id === 'plasma_mortar') {
        score = distance >= 180 && distance <= 860 ? 86 : 16;
        if (hittingFrontShield) score += 20;
      } else if (w.id === 'mlrs_barrage') {
        score = distance >= 220 && distance <= 980 ? 88 : 18;
        if (bypassingShieldArc) score += 20;
      } else if (w.id === 'flak_cannon') {
        score = distance <= 960 ? 78 : 16;
      } else if (w.id === 'airburst_howitzer') {
        score = distance >= 180 && distance <= 900 ? 86 : 18;
      } else if (w.mountSize === 'medium' || w.mountSize === 'large') {
        score = distance <= (w.range || 800) * 0.94 ? 82 : 18;
      } else {
        score = distance <= (w.range || 650) * 0.94 ? 54 : 16;
      }

      if (w.isIon && w.ionFiresThroughShields) {
        // Ion jams & charges fries through shields, but still prefers exposed hull
        if (hittingFrontShield) score -= 12;
        else score += 24;
      } else if (w.isIon || w.isBreacher) {
        if (hittingFrontShield) score -= 60;
        else score += 24;
      } else if (w.isShieldDisruptor) {
        if (hittingFrontShield) score += 45;
        else score -= 52;
      }

      if (w.fireMode === 'beam' || w.fireMode === 'tether') {
        const active = w.fireMode === 'beam' ? slot.beamActive : slot.tetherActive;
        if (slot.beamOverheated) score -= 85;
        else if (!active && (slot.cooldownTimer > 0.1 || (!w.zeroEnergy && s.energy < 22))) score -= 65;
        else if (active && !w.zeroEnergy && s.energy < 12) score -= 80;
      } else {
        if (slot.cooldownTimer > 0.18) score -= 52;
        if (!w.zeroEnergy && s.energy < w.energyCost + 14) score -= 60;
      }

      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }

    return bestIdx;
  }

  /**
   * Pure Ace-level per-mount firing eligibility check for Corvette/Destroyer ('corvette')
   * and Frigate/Cruiser ('frigate') manual weapon mounts.
   * Returns 'primary', 'secondary', or null. Zero skill checks.
   */
  function evaluateWarshipMountFire(ship, slotIndex, sl, target, distance, clearLOS, projectiles, mode, aimPtOverride) {
    const s = ship;
    const isFrigate = mode === 'frigate';
    const w = sl.def;
    const ownRangeOrigin = HB.Data.getShipRangeOriginRadius(s);
    const targetSurfaceR =
      (target.def && target.def.hasShield !== false && target.def.shieldRadius > 0
        ? target.def.shieldRadius
        : target.body && target.body.radius) || 0;
    const maxR = ownRangeOrigin + (w.range || (isFrigate ? 680 : 600)) + targetSurfaceR;
    if (distance > maxR * (isFrigate ? 0.96 : 0.94)) return null;
    if (!isSlotReady(s, slotIndex, isFrigate ? 0 : s.maxEnergy * 0.12)) return null;

    if (isFrigate) {
      if (w.fireMode === 'decoy' || w.isDecoy) {
        const pullR = w.decoyPullRadius || 920;
        const inboundOrdnance = HB.AI.Sensors.hasInboundHomingInRadius(s, projectiles, pullR * 0.92);
        const cloakedNear = Boolean(target && target.cloaked && distance <= (w.decoyRevealRadius || 820));
        const lowShieldPressure = Boolean(s.shields && distance <= 760 && s.hull / Math.max(1, s.maxHull) < 0.85);
        if (inboundOrdnance || cloakedNear || lowShieldPressure) {
          return sl.controlGroup === 'secondary' ? 'secondary' : 'primary';
        }
        return null;
      }

      if (w.fireMode === 'tractor' || w.isTractor) {
        if (!target.cloaked && clearLOS && distance <= (ownRangeOrigin + (w.range || 760) + targetSurfaceR) * 0.96) {
          const mountPos = s.getMountWorldPos(sl);
          const wantedAngle = Math.atan2(target.body.y - mountPos.y, target.body.x - mountPos.x);
          const aimErr = Math.abs(HB.Math.angleDelta(sl.worldAimAngle, wantedAngle));
          if (aimErr <= 0.55) {
            return sl.controlGroup === 'secondary' ? 'secondary' : 'primary';
          }
        }
        return null;
      }

      if (w.fireMode === 'ppd' || w.isPpd) {
        const minR = (w.ppdMinRange || 650) + 40;
        const ppdMax = (w.ppdMaxRange || 2550) * 0.96;
        const edgeDist = Math.max(0, distance - ownRangeOrigin - targetSurfaceR);
        if (!target.cloaked && clearLOS && edgeDist >= minR && edgeDist <= ppdMax) {
          const mountPos = s.getMountWorldPos(sl);
          const wantedAngle = Math.atan2(target.body.y - mountPos.y, target.body.x - mountPos.x);
          const aimErr = Math.abs(HB.Math.angleDelta(sl.worldAimAngle, wantedAngle));
          if (aimErr <= 0.52) {
            return sl.controlGroup === 'secondary' ? 'secondary' : 'primary';
          }
        }
        return null;
      }

      if (w.fireMode === 'spinal_siege' || w.isSpinalSiege) {
        if (!target.cloaked && distance <= (ownRangeOrigin + (w.range || 3400) + targetSurfaceR) * 0.94) {
          const wantedAngle = Math.atan2(target.body.y - s.body.y, target.body.x - s.body.x);
          const bowErr = Math.abs(HB.Math.angleDelta(s.body.angle, wantedAngle));
          if (bowErr <= 0.24) {
            return sl.controlGroup === 'secondary' ? 'secondary' : 'primary';
          }
        }
        return null;
      }

      if (w.isMissileStorm) {
        if (!target.cloaked && distance <= (ownRangeOrigin + (w.range || 2850) + targetSurfaceR) * 0.94) {
          return sl.controlGroup === 'secondary' ? 'secondary' : 'primary';
        }
        return null;
      }

      if (w.isPlasmaTorpedo && distance > Math.min(2150 + ownRangeOrigin, (ownRangeOrigin + (w.range || 2750)) * 0.80)) {
        return null;
      }
    }

    if (!clearLOS && (w.fireMode === 'tether' || w.fireMode === 'beam' || w.fireMode === 'flash_lance')) {
      return null;
    }

    const mountPos = s.getMountWorldPos(sl);
    const targetShieldUp =
      typeof target.isShieldUpFacingPoint === 'function'
        ? target.isShieldUpFacingPoint(mountPos.x, mountPos.y)
        : Boolean(target.shieldActive);
    // Hold Breacher Pod (and legacy shield-blocked Ion) if target's facing shield is UP; hold Shield Disruptor if DOWN
    if (((w.isIon && !w.ionFiresThroughShields) || w.isBreacher) && targetShieldUp) {
      return null;
    }
    if (w.isShieldDisruptor && !targetShieldUp) {
      return null;
    }

    const shotPt = aimPtOverride || computeTurretAimPoint(s, target, w);
    const wantedAngle = Math.atan2(shotPt.y - mountPos.y, shotPt.x - mountPos.x);
    const aimErr = Math.abs(HB.Math.angleDelta(sl.worldAimAngle, wantedAngle));
    let baseTol;
    if (isFrigate) {
      baseTol =
        w.fireMode === 'tether'
          ? 0.56
          : w.fireMode === 'cone'
            ? 0.62
            : w.fireMode === 'arc'
              ? 0.52
              : w.fireMode === 'flash_lance' ||
                  w.id === 'railgun' ||
                  w.id === 'heavy_railgun' ||
                  w.id === 'heavy_lance'
                ? 0.185
                : w.fireMode === 'beam'
                  ? 0.19
                  : w.id === 'pincer_cruise' || w.id === 'missile_storm'
                    ? 0.38
                    : w.fireMode === 'rotary' || w.id === 'flak_curtain' || w.id === 'mlrs_barrage'
                      ? 0.28
                      : 0.24;
    } else {
      baseTol =
        w.fireMode === 'tether'
          ? 0.56
          : w.fireMode === 'cone'
            ? 0.62
            : w.fireMode === 'arc'
              ? 0.48
              : w.fireMode === 'beam' || w.fireMode === 'flash_lance'
                ? 0.19
                : w.id === 'railgun' || w.id === 'particle_lance'
                  ? 0.19
                  : w.id === 'interceptor_missiles' || w.id === 'pincer_cruise'
                    ? 0.40
                    : w.id === 'assault_rockets' || w.id === 'thermite_rockets'
                      ? 0.34
                      : w.id === 'shrapnel_cannon'
                        ? 0.32
                        : w.id === 'autocannon'
                          ? 0.28
                          : 0.24;
    }

    const wantedLocal = HB.Math.angleDelta(s.body.angle, wantedAngle);
    const inFixedArc = Boolean(
      w.fixedPodLaunch && s.isLocalAngleInMountArc(sl.mount, wantedLocal, 0.12)
    );
    if (inFixedArc || aimErr <= baseTol) {
      if (sl.controlGroup === 'primary') return 'primary';
      if (sl.controlGroup === 'secondary') return 'secondary';
    }
    return null;
  }

  const _secBestThreat = { x: 0, y: 0, rawX: 0, rawY: 0, dist: 0, isOrdnance: false };
  const _secPreTrack = { x: 0, y: 0, rawX: 0, rawY: 0 };
  const _secLeadScratch = { x: 0, y: 0, leadTime: 0, noLead: false };

  function isPointInSecBankArc(s, bankSlots, wx, wy) {
    const sx = s.body.x;
    const sy = s.body.y;
    const sAng = s.body.angle;
    const cosA = Math.cos(sAng);
    const sinA = Math.sin(sAng);
    for (let i = 0; i < bankSlots.length; i++) {
      const sl = bankSlots[i];
      const m = sl.mount;
      if (!m || (m.arcWidth || Math.PI * 2) >= Math.PI * 1.95) return true;
      const mx = sx + (m.x || 0) * cosA - (m.y || 0) * sinA;
      const my = sy + (m.x || 0) * sinA + (m.y || 0) * cosA;
      const worldAng = Math.atan2(wy - my, wx - mx);
      const localAng = HB.Math.angleDelta(sAng, worldAng);
      const rel = HB.Math.angleDelta(m.arcCenter || 0, localAng);
      if (Math.abs(rel) <= (m.arcWidth || Math.PI) * 0.5 + 0.14) return true;
    }
    return false;
  }

  /**
   * Pure Ace-level (Lv 10) Secondary Capacitor Bank & Point Defense solver for Frigates, Destroyers & Cruisers:
   * - Priority 1: Intercept incoming hostile torpedoes/missiles where shells will meet them (exact inheritVelocityFactor).
   * - Priority 2: Engage close strike craft & pre-slew onto approaching craft.
   * - Priority 3: Suppress enemy warship shields/armor while keeping a PD reserve if target carries ordnance.
   * Writes exact Ace aim & firing intent into `outSec`; Layer 3 (SkillFilter.applySecondaryBank) applies
   * leadFactor, turretAimErrorRad, and secBankDuty monotonically across Lv 1-10.
   */
  function solveSecondaryBank(ship, aiState, target, distance, allShips, projectiles, clearLOS, outSec) {
    const s = ship;
    outSec.hasAim = false;
    outSec.wantsFire = false;
    outSec.aimX = 0;
    outSec.aimY = 0;
    outSec.rawX = 0;
    outSec.rawY = 0;
    outSec.hasLead = false;
    outSec.requireAlign = false;
    outSec.alignTol = 0.3;

    if (!s.usesSecondaryCapacitor) return null;
    const bankDef = typeof s.getSecondaryBankWeaponDef === 'function' ? s.getSecondaryBankWeaponDef() : null;
    if (!bankDef) return null;

    const bankSlots = aiState._bankSlotsScratch || (aiState._bankSlotsScratch = []);
    bankSlots.length = 0;
    for (let i = 0; i < s.weapons.length; i++) {
      const sl = s.weapons[i];
      if (sl && sl.controlGroup === 'secondary_bank' && !sl.offline && (sl.ionFriedTimer || 0) <= 0) {
        bankSlots.push(sl);
      }
    }
    if (bankSlots.length === 0) return null;

    const cap = s.secCap || 0;
    const isContinuous = (bankDef.secCapMode || 'tap') === 'continuous';
    const minShotCap = isContinuous ? 12 : Math.max(10, bankDef.secCapCost || 20);
    if (s.secCapLocked || cap < minShotCap) {
      aiState._secCapCharging = true;
    }

    const maxRange = HB.Data.getWeaponOuterRange(s, bankDef, bankDef.range || 680);

    let hasBestThreat = false;
    let bestScore = -1;

    const targetInBankRange = Boolean(
      target &&
        target.alive &&
        !target.cloaked &&
        distance <= maxRange * 0.96 + (target.body.radius || 0) &&
        isPointInSecBankArc(s, bankSlots, target.body.x, target.body.y)
    );

    const bankInherit =
      typeof bankDef.inheritVelocityFactor === 'number' ? bankDef.inheritVelocityFactor : 0.25;
    const sx = s.body.x;
    const sy = s.body.y;
    const selfVx = (s.body && s.body.vx) || 0;
    const selfVy = (s.body && s.body.vy) || 0;

    // Priority 1: Interceptable inbound hostile ordnance (always active at all levels; SkillFilter scales duty & aim)
    if (Array.isArray(projectiles) && projectiles.length > 0) {
      const pdRangeMax = maxRange * 1.60;
      const pdRangeMaxSq = pdRangeMax * pdRangeMax;
      const shellSpd = Math.max(350, bankDef.projectileSpeed || 740);
      for (let i = 0; i < projectiles.length; i++) {
        const p = projectiles[i];
        if (!p || !p.alive || p.isMine || p.team === s.team) continue;
        if (typeof p.isInterceptable !== 'function' || !p.isInterceptable()) continue;
        const dmg = (p.weapon && p.weapon.damage) || 24;
        const isHeavyOrdnance = Boolean(
          p.weapon && (p.weapon.id === 'thermite_rockets' || p.weapon.category === 'torpedo' || p.weapon.category === 'ordnance')
        );
        // During a close warship broadside duel, always divert MMB PD for Thermite / heavy anti-ship ordnance (>=20 dmg)
        if (targetInBankRange && !isHeavyOrdnance && dmg < 28) continue;
        const pdx = sx - p.x;
        const pdy = sy - p.y;
        const dSq = pdx * pdx + pdy * pdy;
        if (dSq > pdRangeMaxSq) continue;
        if (!HB.Targeting.isHostileTeam(s.team, p.team, s._diplomacy)) continue;
        const d = Math.sqrt(dSq);
        const closing = (p.vx * pdx + p.vy * pdy) / Math.max(1, d);
        if (closing < -40) continue; // Ignore ordnance flying away
        const interceptD = (d * shellSpd) / (shellSpd + Math.max(0, closing));
        if (interceptD > maxRange * 0.95) continue;
        const tLead = HB.Math.clamp(d / (shellSpd + Math.max(0, closing)), 0.02, 0.7);
        const leadX = p.x + ((p.vx || 0) - selfVx * bankInherit) * tLead;
        const leadY = p.y + ((p.vy || 0) - selfVy * bankInherit) * tLead;
        if (!isPointInSecBankArc(s, bankSlots, leadX, leadY)) continue;
        const score = 150 + dmg * 1.4 + (1 - Math.min(1, interceptD / maxRange)) * 120 + (closing > 30 ? 80 : 0);
        if (score > bestScore) {
          bestScore = score;
          hasBestThreat = true;
          _secBestThreat.x = leadX;
          _secBestThreat.y = leadY;
          _secBestThreat.rawX = p.x;
          _secBestThreat.rawY = p.y;
          _secBestThreat.dist = d;
          _secBestThreat.isOrdnance = true;
        }
      }
    }

    let hasPreTrack = false;
    let preTrackDist = Infinity;

    // Priority 2: Close strike craft + pre-slew tracking on approaching craft
    if (!hasBestThreat && Array.isArray(allShips)) {
      const shellSpd = Math.max(420, bankDef.projectileSpeed || 960);
      const selfR = (s.body && s.body.radius) || 0;
      for (let i = 0; i < allShips.length; i++) {
        const e = allShips[i];
        if (!e || !e.alive || e.cloaked || e === s) continue;
        if (!HB.Targeting.isHostileTeam(s.team, e.team, s._diplomacy)) continue;
        const edx = e.body.x - sx;
        const edy = e.body.y - sy;
        const effMaxD = maxRange * 0.96 + selfR + ((e.body && e.body.radius) || 0);
        const preMaxD = effMaxD * 1.45;
        const dSq = edx * edx + edy * edy;
        if (dSq > preMaxD * preMaxD) continue;
        const d = Math.sqrt(dSq);
        const tLead = HB.Math.clamp(Math.max(0, d - selfR) / shellSpd, 0.02, 0.65);
        const leadX = e.body.x + ((e.body.vx || 0) - selfVx * bankInherit) * tLead;
        const leadY = e.body.y + ((e.body.vy || 0) - selfVy * bankInherit) * tLead;
        if (!isPointInSecBankArc(s, bankSlots, leadX, leadY)) continue;
        if (d <= effMaxD) {
          const score = 80 + (1 - Math.min(1, d / Math.max(1, effMaxD))) * 60;
          if (score > bestScore) {
            bestScore = score;
            hasBestThreat = true;
            _secBestThreat.x = leadX;
            _secBestThreat.y = leadY;
            _secBestThreat.rawX = e.body.x;
            _secBestThreat.rawY = e.body.y;
            _secBestThreat.dist = d;
            _secBestThreat.isOrdnance = false;
          }
        } else if (d < preTrackDist) {
          preTrackDist = d;
          hasPreTrack = true;
          _secPreTrack.x = leadX;
          _secPreTrack.y = leadY;
          _secPreTrack.rawX = e.body.x;
          _secPreTrack.rawY = e.body.y;
        }
      }
    }

    if (hasBestThreat) {
      outSec.hasAim = true;
      outSec.aimX = _secBestThreat.x;
      outSec.aimY = _secBestThreat.y;
      outSec.rawX = _secBestThreat.rawX;
      outSec.rawY = _secBestThreat.rawY;
      outSec.hasLead = true;
      outSec.requireAlign = true;
      outSec.alignTol = _secBestThreat.isOrdnance ? 0.34 : 0.28;

      const resumeCap = _secBestThreat.isOrdnance
        ? Math.max(minShotCap, isContinuous ? 28 : bankDef.secCapCost || 16)
        : Math.max(minShotCap, isContinuous ? 34 : Math.min(48, (bankDef.secCapCost || 16) * 2));
      if (s.secCapLocked) return bankSlots;
      if (aiState._secCapCharging) {
        if (cap < resumeCap) return bankSlots;
        aiState._secCapCharging = false;
      }
      outSec.wantsFire = true;
      return bankSlots;
    }

    if (hasPreTrack) {
      outSec.hasAim = true;
      outSec.aimX = _secPreTrack.x;
      outSec.aimY = _secPreTrack.y;
      outSec.rawX = _secPreTrack.rawX;
      outSec.rawY = _secPreTrack.rawY;
      outSec.hasLead = true;
    }

    // Priority 3: Offensive shield-pin / sustained pressure on primary warship target
    if (!target || !target.alive || target.cloaked || aiState.state === 'ESCORT') return bankSlots;
    if (distance > maxRange * 0.96 + (target.body.radius || 0)) return bankSlots;
    if (!isPointInSecBankArc(s, bankSlots, target.body.x, target.body.y)) return bankSlots;
    if (!clearLOS && !(bankDef.homingTurnRate > 0)) return bankSlots;

    // Keep a PD capacitor reserve when dueling an ordnance-armed opponent
    let targetHasOrdnance = false;
    if (Array.isArray(target.weapons)) {
      for (let i = 0; i < target.weapons.length; i++) {
        const tw = target.weapons[i] && target.weapons[i].def;
        if (tw && (tw.category === 'ordnance' || tw.category === 'torpedo' || tw.category === 'missile' || tw.category === 'mlrs')) {
          targetHasOrdnance = true;
          break;
        }
      }
    }

    const reserve =
      bankDef.id === 'interceptor_pods'
        ? targetHasOrdnance
          ? 74
          : 50
        : targetHasOrdnance
          ? 36
          : 20;
    if (s.secCapLocked || cap < reserve) {
      aiState._secCapCharging = true;
      return bankSlots;
    }
    if (aiState._secCapCharging) {
      const resumeOffense = Math.max(
        reserve + 24,
        isContinuous ? 62 : Math.min(60, (bankDef.secCapCost || 20) * 2)
      );
      if (cap < resumeOffense) return bankSlots;
      aiState._secCapCharging = false;
    }

    const projSpd = bankDef.fireMode === 'beam' ? 9999 : Math.max(380, bankDef.projectileSpeed || 740);
    const isHitscan = projSpd > 5000;
    if (isHitscan) {
      outSec.aimX = target.body.x;
      outSec.aimY = target.body.y;
    } else {
      const exactPt = computeLeadPoint(s, target, projSpd, bankInherit, null, _secLeadScratch);
      outSec.aimX = exactPt.x;
      outSec.aimY = exactPt.y;
    }
    outSec.hasAim = true;
    outSec.rawX = target.body.x;
    outSec.rawY = target.body.y;
    outSec.hasLead = !isHitscan;
    outSec.requireAlign = false;
    outSec.wantsFire = true;
    return bankSlots;
  }

  /**
   * Shared manual-control AI gunnery helper for NPC Freighters & Orbital Stations.
   * Aims s.controls.aimWorldX/Y at the closest hostile projectile or ship in weapon range
   * and pulls s.controls.firePrimary — zero autonomous auto-turret subsystem in Ship.
   */
  function aimAndFireDefensiveAI(s, allShips, projectiles, planets) {
    s.controls.firePrimary = false;
    if (!s || !s.alive || !Array.isArray(s.weapons) || s.weapons.length === 0) return;
    if (s.isCaptureTarget && s.captureState !== 'hostile') return;

    let maxRange = 0;
    let projSpd = 900;
    for (let i = 0; i < s.weapons.length; i++) {
      const sl = s.weapons[i];
      if (!sl || sl.offline || (sl.ionFriedTimer || 0) > 0 || !sl.def) continue;
      const r = sl.def.range || 600;
      if (r > maxRange) {
        maxRange = r;
        projSpd = Math.max(300, sl.def.projectileSpeed || 900);
      }
    }
    if (maxRange <= 0) return;
    if (s.isOrbitalBase) {
      maxRange = Math.min(maxRange, (s.def && s.def.baseEngagementCap) || 580);
    }

    const isHostile = (otherTeam) =>
      HB.Targeting
        ? HB.Targeting.isHostileTeam(s.team, otherTeam, s._diplomacy)
        : otherTeam !== s.team;
    const blocked = (tx, ty) =>
      Boolean(
        planets &&
          planets.length > 0 &&
          HB.PlanetUtils &&
          HB.PlanetUtils.segmentBlockedByPlanet(s.body.x, s.body.y, tx, ty, planets)
      );

    let bestTarget = null;
    let bestDist = Infinity;

    if (Array.isArray(projectiles)) {
      for (let i = 0; i < projectiles.length; i++) {
        const pr = projectiles[i];
        if (!pr || !pr.alive || !isHostile(pr.team)) continue;
        if (typeof pr.isInterceptable !== 'function' || !pr.isInterceptable()) continue;
        const d = HB.Math.dist(s.body.x, s.body.y, pr.x, pr.y);
        if (d > maxRange || d >= bestDist) continue;
        if (blocked(pr.x, pr.y)) continue;
        bestDist = d;
        bestTarget = { x: pr.x, y: pr.y, vx: pr.vx || 0, vy: pr.vy || 0 };
      }
    }

    if (!bestTarget && Array.isArray(allShips)) {
      for (let i = 0; i < allShips.length; i++) {
        const sh = allShips[i];
        if (!sh || !sh.alive || sh === s || !isHostile(sh.team)) continue;
        if (typeof sh.isCloakedFrom === 'function' && sh.isCloakedFrom(s.team)) continue;
        if (s.isOrbitalBase && (sh.isOrbitalBase || (sh.def && sh.def.nonCombatant))) continue;
        if (sh.isCaptureTarget && sh.captureState !== 'hostile') continue;
        const d = HB.Math.dist(s.body.x, s.body.y, sh.body.x, sh.body.y);
        if (d > maxRange + (sh.body.radius || 0) || d >= bestDist) continue;
        if (blocked(sh.body.x, sh.body.y)) continue;
        bestDist = d;
        bestTarget = { x: sh.body.x, y: sh.body.y, vx: sh.body.vx || 0, vy: sh.body.vy || 0 };
      }
    }

    if (bestTarget) {
      const tLead = HB.Math.clamp(bestDist / projSpd, 0, 1.1);
      s.controls.aimWorldX = bestTarget.x + bestTarget.vx * tLead;
      s.controls.aimWorldY = bestTarget.y + bestTarget.vy * tLead;
      s.controls.firePrimary = true;
    }
  }

  HB.AI.Gunnery = {
    PREFERRED_WEAPON_RANGE: (HB.Data && HB.Data.AI_PREFERRED_WEAPON_RANGE) || {},
    INTERCEPT_PRIORITY,
    isInstantBeamWeapon,
    findSlotByPredicate,
    findMineSlotIndex,
    isSlotReady,
    findBestInterceptSlot,
    getPreferredRange,
    computeLeadPoint,
    computeExactLead,
    computeTurretAimPoint,
    computeLeadAngle,
    aimAngleForWeapon,
    applyTurretAimToControls,
    shouldDropMine,
    pickBestSlot,
    evaluateWarshipMountFire,
    solveSecondaryBank,
    aimAndFireDefensiveAI
  };
})(window);
