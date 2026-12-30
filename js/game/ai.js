(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  const _gravScratch = { ax: 0, ay: 0, mag: 0, dirX: 0, dirY: 1, dist: 0, altitude: 0 };

  /** Shared PD steering helper mapping desired heading to clamped turn command [-1, 1]. */
  function steerTowardBody(body, desiredAngle, gain, damping) {
    const delta = HB.Math.angleDelta(body.angle, desiredAngle);
    const desiredTurn = delta * gain - body.angularVelocity * damping;
    return HB.Math.clamp(desiredTurn, -1, 1);
  }

  const STEERING_TUNING = {
    corvette: {
      avoidMinMag: 0.12, avoidScale: 0.62, avoidMinBlend: 0.22, avoidMaxBlend: 0.88, avoidMinThrust: 0.55,
      avoidSuppressFireMag: 0,
      sepMinMag: 0.15, sepBlend: 0.3, sepSkipWhenFiring: false,
      planetBaseBlend: 0.45, planetUrgencyScale: 0.55, planetMaxBlend: 0.94, planetMinThrust: 0.85,
      planetEmergencySuppressFire: false
    },
    frigate: {
      avoidMinMag: 0.1, avoidScale: 0.68, avoidMinBlend: 0.25, avoidMaxBlend: 0.9, avoidMinThrust: 0.62,
      avoidSuppressFireMag: 0,
      sepMinMag: 0.15, sepBlend: 0.28, sepSkipWhenFiring: false,
      planetBaseBlend: 0.48, planetUrgencyScale: 0.52, planetMaxBlend: 0.95, planetMinThrust: 0.88,
      planetEmergencySuppressFire: false
    },
    raider: {
      avoidMinMag: 0.12, avoidScale: 0.68, avoidMinBlend: 0.28, avoidMaxBlend: 0.92, avoidMinThrust: 0.82,
      avoidSuppressFireMag: 0.85,
      sepMinMag: 0.16, sepBlend: 0.44, sepSkipWhenFiring: true,
      planetBaseBlend: 0.48, planetUrgencyScale: 0.52, planetMaxBlend: 0.94, planetMinThrust: 0.9,
      planetEmergencySuppressFire: true
    },
    fighter: {
      avoidMinMag: 0.12, avoidScale: 0.68, avoidMinBlend: 0.28, avoidMaxBlend: 0.92, avoidMinThrust: 0.72,
      avoidSuppressFireMag: 0.85,
      sepMinMag: 0.18, sepBlend: 0.38, sepSkipWhenFiring: true,
      planetBaseBlend: 0.48, planetUrgencyScale: 0.52, planetMaxBlend: 0.94, planetMinThrust: 0.88,
      planetEmergencySuppressFire: true
    }
  };

  const AI_SKILL_PROFILES = {
    rookie: {
      id: 'rookie',
      label: 'ROOKIE',
      aimErrorRad: 0.28,
      leadFactor: 0.35,
      shieldWindow: 0.20,
      shieldMinEnergyRatio: 0.45,
      boostThreshold: 0.92,
      fireCooldownSlack: 0.62,
      dodgeOrbs: false,
      interceptMissiles: false,
      turnGain: 2.0,
      weaponSmartWeight: 0.4
    },
    veteran: {
      id: 'veteran',
      label: 'VETERAN',
      aimErrorRad: 0.06,
      leadFactor: 0.88,
      shieldWindow: 0.34,
      shieldMinEnergyRatio: 0.24,
      boostThreshold: 0.72,
      fireCooldownSlack: 0.16,
      dodgeOrbs: true,
      interceptMissiles: true,
      turnGain: 3.1,
      weaponSmartWeight: 1.0
    },
    ace: {
      id: 'ace',
      label: 'ACE',
      aimErrorRad: 0.0,
      leadFactor: 1.0,
      shieldWindow: 0.28, // Split-second reactive parries maximize fire uptime & Unified Reactor economy
      shieldMinEnergyRatio: 0.26,
      boostThreshold: 0.76,
      fireCooldownSlack: 0.0,
      dodgeOrbs: true,
      interceptMissiles: true,
      turnGain: 3.9,
      weaponSmartWeight: 1.45
    }
  };

  const PILOT_TIER_LEVEL_RANGES = {
    rookie: [1, 3],
    veteran: [4, 7],
    ace: [8, 10]
  };

  /**
   * Simulator-calibrated 10-Level Pilot Skill Ladder (1 = lowest, 10 = highest)
   * applied across Fighters, Bombers, Corvettes, Frigates, Destroyers & Cruisers.
   * - Rookie:  Level 1–3
   * - Veteran: Level 4–7
   * - Ace:     Level 8–10
   */
  const FIGHTER_PILOT_LEVELS = {
    1: {
      level: 1,
      id: 'rookie',
      label: 'ROOKIE LV 1',
      aimErrorRad: 0.44,
      turretAimErrorRad: 0.56,
      leadFactor: 0.10,
      shieldWindow: 0.14,
      shieldMinEnergyRatio: 0.52,
      shieldSkill: 0.08,
      secBankSkill: 0.08,
      jinkSkill: 0.0,
      antiKiteSkill: 0.0,
      interceptSkill: 0.0,
      boostThreshold: 0.96,
      fireCooldownSlack: 0.0,
      fireReactionDelay: 1.35,
      dodgeOrbs: false,
      interceptMissiles: false,
      evadeFireWindow: 0.0,
      evadeBoost: false,
      turnGain: 1.45,
      maxTurnCmd: 0.50,
      throttleScale: 0.94,
      aimTolScale: 1.34,
      weaponSmartWeight: 0.20,
      dualSalvoMinEnergy: 0,
      neuralBlend: 0.0
    },
    2: {
      level: 2,
      id: 'rookie',
      label: 'ROOKIE LV 2',
      aimErrorRad: 0.36,
      turretAimErrorRad: 0.48,
      leadFactor: 0.21,
      shieldWindow: 0.17,
      shieldMinEnergyRatio: 0.48,
      shieldSkill: 0.17,
      secBankSkill: 0.17,
      jinkSkill: 0.11,
      antiKiteSkill: 0.10,
      interceptSkill: 0.12,
      boostThreshold: 0.92,
      fireCooldownSlack: 0.0,
      fireReactionDelay: 1.12,
      dodgeOrbs: false,
      interceptMissiles: true,
      evadeFireWindow: 0.0,
      evadeBoost: false,
      turnGain: 1.76,
      maxTurnCmd: 0.56,
      throttleScale: 0.95,
      aimTolScale: 1.28,
      weaponSmartWeight: 0.32,
      dualSalvoMinEnergy: 0,
      neuralBlend: 0.0
    },
    3: {
      level: 3,
      id: 'rookie',
      label: 'ROOKIE LV 3',
      aimErrorRad: 0.29,
      turretAimErrorRad: 0.40,
      leadFactor: 0.32,
      shieldWindow: 0.21,
      shieldMinEnergyRatio: 0.42,
      shieldSkill: 0.27,
      secBankSkill: 0.27,
      jinkSkill: 0.22,
      antiKiteSkill: 0.20,
      interceptSkill: 0.25,
      boostThreshold: 0.88,
      fireCooldownSlack: 0.0,
      fireReactionDelay: 0.92,
      dodgeOrbs: false,
      interceptMissiles: true,
      evadeFireWindow: 0.0,
      evadeBoost: false,
      turnGain: 2.08,
      maxTurnCmd: 0.62,
      throttleScale: 0.96,
      aimTolScale: 1.22,
      weaponSmartWeight: 0.46,
      dualSalvoMinEnergy: 0,
      neuralBlend: 0.0
    },
    4: {
      level: 4,
      id: 'veteran',
      label: 'VETERAN LV 4',
      aimErrorRad: 0.22,
      turretAimErrorRad: 0.33,
      leadFactor: 0.44,
      shieldWindow: 0.25,
      shieldMinEnergyRatio: 0.35,
      shieldSkill: 0.38,
      secBankSkill: 0.37,
      jinkSkill: 0.35,
      antiKiteSkill: 0.32,
      interceptSkill: 0.39,
      boostThreshold: 0.83,
      fireCooldownSlack: 0.0,
      fireReactionDelay: 0.74,
      dodgeOrbs: true,
      interceptMissiles: true,
      evadeFireWindow: 0.0,
      evadeBoost: false,
      turnGain: 2.40,
      maxTurnCmd: 0.68,
      throttleScale: 0.97,
      aimTolScale: 1.16,
      weaponSmartWeight: 0.64,
      dualSalvoMinEnergy: 0,
      neuralBlend: 0.0
    },
    5: {
      level: 5,
      id: 'veteran',
      label: 'VETERAN LV 5',
      aimErrorRad: 0.16,
      turretAimErrorRad: 0.26,
      leadFactor: 0.56,
      shieldWindow: 0.29,
      shieldMinEnergyRatio: 0.30,
      shieldSkill: 0.49,
      secBankSkill: 0.47,
      jinkSkill: 0.48,
      antiKiteSkill: 0.45,
      interceptSkill: 0.53,
      boostThreshold: 0.78,
      fireCooldownSlack: 0.0,
      fireReactionDelay: 0.58,
      dodgeOrbs: true,
      interceptMissiles: true,
      evadeFireWindow: 0.0,
      evadeBoost: false,
      turnGain: 2.74,
      maxTurnCmd: 0.74,
      throttleScale: 0.98,
      aimTolScale: 1.11,
      weaponSmartWeight: 0.84,
      dualSalvoMinEnergy: 0,
      neuralBlend: 0.0
    },
    6: {
      level: 6,
      id: 'veteran',
      label: 'VETERAN LV 6',
      aimErrorRad: 0.11,
      turretAimErrorRad: 0.20,
      leadFactor: 0.68,
      shieldWindow: 0.33,
      shieldMinEnergyRatio: 0.25,
      shieldSkill: 0.60,
      secBankSkill: 0.58,
      jinkSkill: 0.61,
      antiKiteSkill: 0.58,
      interceptSkill: 0.66,
      boostThreshold: 0.73,
      fireCooldownSlack: 0.0,
      fireReactionDelay: 0.44,
      dodgeOrbs: true,
      interceptMissiles: true,
      evadeFireWindow: 0.0,
      evadeBoost: false,
      turnGain: 3.08,
      maxTurnCmd: 0.80,
      throttleScale: 0.99,
      aimTolScale: 1.07,
      weaponSmartWeight: 1.05,
      dualSalvoMinEnergy: 0,
      neuralBlend: 0.0
    },
    7: {
      level: 7,
      id: 'veteran',
      label: 'VETERAN LV 7',
      aimErrorRad: 0.072,
      turretAimErrorRad: 0.145,
      leadFactor: 0.79,
      shieldWindow: 0.35,
      shieldMinEnergyRatio: 0.23,
      shieldSkill: 0.71,
      secBankSkill: 0.69,
      jinkSkill: 0.73,
      antiKiteSkill: 0.71,
      interceptSkill: 0.78,
      boostThreshold: 0.68,
      fireCooldownSlack: 0.0,
      fireReactionDelay: 0.31,
      dodgeOrbs: true,
      interceptMissiles: true,
      evadeFireWindow: 0.0,
      evadeBoost: false,
      turnGain: 3.42,
      maxTurnCmd: 0.85,
      throttleScale: 1.0,
      aimTolScale: 1.04,
      weaponSmartWeight: 1.26,
      dualSalvoMinEnergy: 0,
      neuralBlend: 0.0
    },
    8: {
      level: 8,
      id: 'ace',
      label: 'ACE LV 8',
      aimErrorRad: 0.042,
      turretAimErrorRad: 0.095,
      leadFactor: 0.88,
      shieldWindow: 0.33,
      shieldMinEnergyRatio: 0.24,
      shieldSkill: 0.82,
      secBankSkill: 0.80,
      jinkSkill: 0.84,
      antiKiteSkill: 0.83,
      interceptSkill: 0.88,
      boostThreshold: 0.62,
      fireCooldownSlack: 0.0,
      fireReactionDelay: 0.20,
      dodgeOrbs: true,
      interceptMissiles: true,
      evadeFireWindow: 0.0,
      evadeBoost: false,
      turnGain: 3.78,
      maxTurnCmd: 0.90,
      throttleScale: 1.0,
      aimTolScale: 1.02,
      weaponSmartWeight: 1.48,
      dualSalvoMinEnergy: 0,
      neuralBlend: 0.0
    },
    9: {
      level: 9,
      id: 'ace',
      label: 'ACE LV 9',
      aimErrorRad: 0.018,
      turretAimErrorRad: 0.048,
      leadFactor: 0.95,
      shieldWindow: 0.31,
      shieldMinEnergyRatio: 0.25,
      shieldSkill: 0.91,
      secBankSkill: 0.90,
      jinkSkill: 0.93,
      antiKiteSkill: 0.92,
      interceptSkill: 0.95,
      boostThreshold: 0.56,
      fireCooldownSlack: 0.0,
      fireReactionDelay: 0.10,
      dodgeOrbs: true,
      interceptMissiles: true,
      evadeFireWindow: 0.0,
      evadeBoost: false,
      turnGain: 4.14,
      maxTurnCmd: 0.95,
      throttleScale: 1.0,
      aimTolScale: 1.01,
      weaponSmartWeight: 1.68,
      dualSalvoMinEnergy: 0,
      neuralBlend: 0.0
    },
    10: {
      level: 10,
      id: 'ace',
      label: 'ACE LV 10',
      aimErrorRad: 0.0,
      turretAimErrorRad: 0.0,
      leadFactor: 1.0,
      shieldWindow: 0.29,
      shieldMinEnergyRatio: 0.26,
      shieldSkill: 1.0,
      secBankSkill: 1.0,
      jinkSkill: 1.0,
      antiKiteSkill: 1.0,
      interceptSkill: 1.0,
      boostThreshold: 0.50,
      fireCooldownSlack: 0.0,
      fireReactionDelay: 0.0,
      dodgeOrbs: true,
      interceptMissiles: true,
      evadeFireWindow: 0.0,
      evadeBoost: false,
      turnGain: 4.50,
      maxTurnCmd: 1.0,
      throttleScale: 1.0,
      aimTolScale: 1.00,
      weaponSmartWeight: 1.90,
      dualSalvoMinEnergy: 0,
      neuralBlend: 0.0,
      apexDuelist: true
    }
  };

  function rollFighterPilotLevel(difficulty) {
    const tier = PILOT_TIER_LEVEL_RANGES[difficulty] ? difficulty : 'veteran';
    const range = PILOT_TIER_LEVEL_RANGES[tier];
    return range[0] + Math.floor(HB.RNG.sim() * (range[1] - range[0] + 1));
  }

  function getFighterPilotProfile(level) {
    const lvl = HB.Math.clamp(Math.round(Number(level) || 5), 1, 10);
    return FIGHTER_PILOT_LEVELS[lvl] || FIGHTER_PILOT_LEVELS[5];
  }

  function isLeveledCombatClass(ship) {
    const cls = ship && ship.def && ship.def.shipClass;
    return (
      cls === 'Fighter' ||
      cls === 'Bomber' ||
      cls === 'Corvette' ||
      cls === 'Frigate' ||
      cls === 'Destroyer' ||
      cls === 'Cruiser'
    );
  }

  /**
   * Generalized Tactical Warship AI (Fighters, Bombers, Corvettes, Frigates, Destroyers & Cruisers).
   * - Supports unified 10-Level Pilot Skill Ladder (Rookie 1–3, Veteran 4–7, Ace 8–10) across all combat ship classes.
   * - Operates for any team ('enemy' or allied 'player' wingmen) across multi-ship battles.
   * - Respects strict 1.5x / 0.75x Shield vs. Hull law, 4-quadrant shields, MMB Secondary Capacitor Banks,
   *   and planetary orbital flight safety.
   */
  class FighterAI {
    constructor(ship, options) {
      const opts = options || {};
      this.ship = ship;
      this.role = opts.role || 'skirmish'; // 'skirmish' | 'escort' | 'raider'
      const hasLevelLadder = isLeveledCombatClass(ship);
      let diffKey = opts.difficulty && AI_SKILL_PROFILES[opts.difficulty] ? opts.difficulty : 'veteran';
      if (hasLevelLadder) {
        const explicitLvl =
          typeof opts.skillLevel === 'number' && opts.skillLevel >= 1 && opts.skillLevel <= 10
            ? Math.round(opts.skillLevel)
            : null;
        let rolledLvl = explicitLvl;
        if (!rolledLvl && Array.isArray(opts.levelRange) && opts.levelRange.length === 2) {
          const lo = HB.Math.clamp(Math.round(opts.levelRange[0]), 1, 10);
          const hi = HB.Math.clamp(Math.round(opts.levelRange[1]), lo, 10);
          rolledLvl = lo + Math.floor(HB.RNG.sim() * (hi - lo + 1));
        }
        this.skillLevel = rolledLvl || rollFighterPilotLevel(diffKey);
        this.skill = getFighterPilotProfile(this.skillLevel);
        diffKey = this.skill.id || diffKey;
      } else {
        this.skillLevel = null;
        this.skill = AI_SKILL_PROFILES[diffKey];
      }
      this.difficulty = diffKey;
      this.isNeural = false;
      this.state = 'APPROACH';
      this.orbitDir = HB.RNG.sim() < 0.5 ? 1 : -1;
      this.orbitSwapTimer = HB.RNG.simRange(3.2, 5.8);
      this.broadsideSide = HB.RNG.sim() < 0.5 ? -1 : 1;
      this.broadsideSwapTimer = HB.RNG.simRange(7.0, 12.0);
      this.flipCommitTimer = 0;
      this.shieldHoldTimer = 0;
      this.aimNoisePhase = HB.RNG.sim() * Math.PI * 2;
      this.fireDelayTimer = 0;
      this.warshipFireDelayTimer = 0;
      this._slotReadyHold = [];
      this.currentTarget = null;
      this.passPhase = 'STRIKE';
      this.passTimer = 0;
      this.passOffset = HB.RNG.simRange(-1.15, 1.15);
      this.jinkTimer = 0;
      this.jinkDir = this.orbitDir;
    }

    _tickSlotReactionTimers(dt) {
      const s = this.ship;
      if (!s || !Array.isArray(s.weapons)) return;
      const baseReact =
        this.skill && typeof this.skill.fireReactionDelay === 'number'
          ? this.skill.fireReactionDelay
          : 0;
      for (let i = 0; i < s.weapons.length; i++) {
        const sl = s.weapons[i];
        if (!sl || !sl.def) continue;
        if (baseReact <= 0) {
          this._slotReadyHold[i] = 0;
          continue;
        }
        const cd = sl.def.cooldown || 0.5;
        const scale = cd <= 0.55 ? 0.62 : cd < 1.8 ? 1.0 : 1.55;
        const onCd = (sl.cooldownTimer || 0) > 0.04 || (sl.reloadTimer || 0) > 0.05;
        if (onCd) {
          this._slotReadyHold[i] = baseReact * scale;
        } else if ((this._slotReadyHold[i] || 0) > 0) {
          this._slotReadyHold[i] = Math.max(0, this._slotReadyHold[i] - dt);
        }
      }
    }

    _findSlotByPredicate(predicate) {
      for (let i = 0; i < this.ship.weapons.length; i++) {
        if (predicate(this.ship.weapons[i])) return i;
      }
      return -1;
    }

    _isSlotReady(index, energyBuffer) {
      if (index < 0 || index >= this.ship.weapons.length) return false;
      if (this.fireDelayTimer > 0) return false;
      const slot = this.ship.weapons[index];
      if (!slot || slot.offline || (slot.reloadTimer || 0) > 0.05) return false;
      const w = slot.def;
      if (w.fireMode === 'beam' || w.fireMode === 'tether') {
        if (slot.beamOverheated) return false;
        const active = w.fireMode === 'beam' ? slot.beamActive : slot.tetherActive;
        if (!active && (this._slotReadyHold[index] || 0) > 0) return false;
        return active ? (slot.beamHeat || 0) < 0.98 : slot.cooldownTimer <= 0.05 && (slot.beamHeat || 0) < 0.85;
      }
      if ((this._slotReadyHold[index] || 0) > 0) return false;
      if (w.zeroEnergy) {
        if (w.fireMode === 'rotary') return true;
        return slot.cooldownTimer <= 0.05;
      }
      if (w.fireMode === 'rotary') {
        return this.ship.energy >= w.energyCost + (energyBuffer || 10);
      }
      return slot.cooldownTimer <= 0.05 && this.ship.energy >= w.energyCost + (energyBuffer || 12);
    }

    /** Count active Drift Mines currently owned by this ship and locate oldest mine */
    _getOwnMineStats(projectiles) {
      let count = 0;
      let oldest = null;
      for (let i = 0; i < projectiles.length; i++) {
        const p = projectiles[i];
        if (p.alive && p.isMine && p.owner === this.ship) {
          count++;
          if (!oldest) oldest = p;
        }
      }
      return { count, oldest };
    }

    /** Compute centroid of living Freighters in an active Convoy mission */
    _getConvoyCentroid(convoy) {
      if (!convoy || !convoy.freighters) return null;
      let sx = 0;
      let sy = 0;
      let count = 0;
      for (let i = 0; i < convoy.freighters.length; i++) {
        const f = convoy.freighters[i];
        if (f && f.alive) {
          sx += f.body.x;
          sy += f.body.y;
          count++;
        }
      }
      if (count === 0) return null;
      return { x: sx / count, y: sy / count };
    }

    /** True when this AI controls a friendly combat escort/wingman obeying player fleet orders */
    _isAlliedCombatShip(fleetCtx) {
      return Boolean(
        fleetCtx &&
          fleetCtx.player &&
          fleetCtx.player.alive &&
          this.ship !== fleetCtx.player &&
          !this.ship.isPlayer &&
          !this.ship.isFreighter &&
          this.ship.team === fleetCtx.player.team
      );
    }

    /** Compute a staggered protective formation anchor around the player ship (~250-330m) */
    _computeFollowFormationAnchor(player, allShips) {
      const s = this.ship;
      let slotIdx = 0;
      let totalAllies = 1;
      if (Array.isArray(allShips)) {
        const allies = [];
        for (let i = 0; i < allShips.length; i++) {
          const sh = allShips[i];
          if (sh && sh.alive && !sh.isPlayer && !sh.isFreighter && sh.team === player.team) {
            allies.push(sh);
          }
        }
        totalAllies = Math.max(1, allies.length);
        const found = allies.indexOf(s);
        if (found >= 0) slotIdx = found;
      }

      const baseRad =
        s.def.shipClass === 'Cruiser'
          ? 280
          : s.def.shipClass === 'Destroyer'
            ? 210
            : s.def.shipClass === 'Frigate'
              ? 175
              : s.def.shipClass === 'Corvette'
                ? 145
                : 120;
      const sideSign = slotIdx % 2 === 0 ? -1 : 1;
      const tier = Math.floor(slotIdx / 2);
      const fanOffset =
        totalAllies === 1
          ? Math.PI * 0.72 * this.orbitDir
          : sideSign * (Math.PI * 0.56 + tier * 0.42);
      const anchorAng = HB.Math.normalizeAngle(player.body.angle + fanOffset);
      const playerClear = Math.max(player.body.radius, (player.def && player.def.shieldRadius) || 0);
      const radius = baseRad + tier * 52 + playerClear + s.body.radius;
      return {
        x: player.body.x + Math.cos(anchorAng) * radius,
        y: player.body.y + Math.sin(anchorAng) * radius
      };
    }

    /** Pick best living opposing ship from multi-ship array (role-aware & Fleet Order-aware) */
    _acquireTarget(shipsOrTarget, convoy, fleetCtx) {
      if (!shipsOrTarget) return null;
      if (!Array.isArray(shipsOrTarget)) {
        return shipsOrTarget.alive ? shipsOrTarget : null;
      }
      const s = this.ship;
      const isAllied = this._isAlliedCombatShip(fleetCtx);
      const rawOrder = isAllied ? fleetCtx.fleetOrder || 'escort' : 'attack';
      const order = rawOrder === 'escort' || rawOrder === 'follow' ? 'escort' : 'attack';

      const isHostile = (otherTeam) =>
        HB.Targeting.isHostileTeam(s.team, otherTeam, s._diplomacy);

      const convoyCenter = this.role === 'escort' ? this._getConvoyCentroid(convoy) : null;
      const siegeBastion =
        fleetCtx && fleetCtx.siegeBastion && fleetCtx.siegeBastion.alive
          ? fleetCtx.siegeBastion
          : null;
      const escortPlayer = isAllied && order === 'escort' ? fleetCtx.player : null;
      let best = null;
      let bestScore = Infinity;
      for (let i = 0; i < shipsOrTarget.length; i++) {
        const cand = shipsOrTarget[i];
        if (!cand || !cand.alive || !isHostile(cand.team)) continue;
        // Respect live thermal/EM scanner detection & Cloak Field stealth
        if (typeof cand.isCloakedFrom === 'function' && cand.isCloakedFrom(s.team)) continue;
        if (s.team === 'enemy' && cand.detectedByEnemy === false) continue;
        if (s.team === 'player' && cand.detectedByPlayer === false) continue;
        // Skip neutral non-siege orbital bases (allow hostile Capture Outposts until suppressed so allies help soften them!)
        const isHostileCaptureStation = HB.Targeting.isHostileCaptureStation(cand);
        if (HB.Targeting.isNonCombatOrbitalBase(cand, true)) continue;
        const candDist = HB.Math.dist(s.body.x, s.body.y, cand.body.x, cand.body.y);
        let score = candDist;
        if (isHostileCaptureStation) {
          score += s.def.shipClass === 'Bomber' ? 450 : 2200; // Bombers gladly run strikes on Capture Outposts!
        }
        if (s.def.shipClass === 'Bomber') {
          if (cand.def && cand.def.shipClass === 'Cruiser') score *= 0.54;
          else if (cand.def && cand.def.shipClass === 'Destroyer') score *= 0.58;
          else if (cand.def && cand.def.shipClass === 'Frigate') score *= 0.62;
          else if (cand.def && cand.def.shipClass === 'Corvette') score *= 0.72;
          else if (cand.isFreighter || cand.isSiegeBastion) score *= 0.70;
        } else if (
          s.def.shipClass === 'Corvette' &&
          !s.usesSecondaryCapacitor &&
          cand.def &&
          (cand.def.shipClass === 'Fighter' || cand.def.shipClass === 'Bomber')
        ) {
          // Gunboat Corvette anti-craft screen: strongly prefer agile hostiles in weapon range (<=760m)
          // and already inside the ±55° forward bow turret cone instead of endlessly spinning 180°.
          const candAngle = Math.atan2(cand.body.y - s.body.y, cand.body.x - s.body.x);
          const bowErr = Math.abs(HB.Math.angleDelta(s.body.angle, candAngle));
          if (candDist <= 760) {
            if (bowErr <= 0.96) {
              score *= 0.46 + 0.20 * (bowErr / 0.96);
            } else {
              score *= 0.98 + 0.58 * ((bowErr - 0.96) / (Math.PI - 0.96));
            }
          } else {
            score *= 0.90 + 0.22 * (bowErr / Math.PI);
          }
        }
        if (escortPlayer) {
          // ESCORT mode strongly prioritizes hostiles closest to or actively aiming at the player
          const distToPlayer = HB.Math.dist(
            escortPlayer.body.x,
            escortPlayer.body.y,
            cand.body.x,
            cand.body.y
          );
          score = score * 0.32 + distToPlayer * 0.78;
          const aimAtPlayer = Math.abs(
            HB.Math.angleDelta(
              cand.body.angle,
              Math.atan2(escortPlayer.body.y - cand.body.y, escortPlayer.body.x - cand.body.x)
            )
          );
          if (distToPlayer < 950 && aimAtPlayer < 0.45) {
            score *= 0.68; // Actively peel attackers off the player!
          }
        } else if (this.role === 'siege_attacker' && cand.isSiegeBastion) {
          // Siege attackers actively push in and assault the enemy Fortress Bastion
          score *= 0.68;
        } else if (this.role === 'siege_defender' && siegeBastion) {
          // Siege defenders prioritize attackers closest to their Fortress Bastion
          const distToBastion = HB.Math.dist(
            siegeBastion.body.x,
            siegeBastion.body.y,
            cand.body.x,
            cand.body.y
          );
          score = score * 0.48 + distToBastion * 0.58;
        } else if (this.role === 'raider' && cand.isFreighter) {
          // Raiders prioritize hunting the Convoy Freighters while still engaging nearby escorts
          score *= 0.78;
        } else if (this.role === 'escort' && convoyCenter) {
          // Escorts prioritize Raiders threatening the Convoy
          const distToConvoy = HB.Math.dist(convoyCenter.x, convoyCenter.y, cand.body.x, cand.body.y);
          score = score * 0.55 + distToConvoy * 0.55;
        }
        // Slight stickiness toward current target to prevent jittery target switching
        if (cand === this.currentTarget) score *= 0.86;
        if (score < bestScore) {
          bestScore = score;
          best = cand;
        }
      }
      this.currentTarget = best;
      return best;
    }

    /** Smooth obstacle avoidance steering vector around asteroids & Starbase hull */
    _computeObstacleAvoidance(asteroids, starbase) {
      const s = this.ship;
      let ax = 0;
      let ay = 0;
      const speed = s.body.getSpeed();
      const lookAhead = HB.Math.clamp(speed * 1.15 + s.body.radius * 3.4, 175, 580);
      const fwdX = Math.cos(s.body.angle);
      const fwdY = Math.sin(s.body.angle);
      const velDirX = speed > 25 ? s.body.vx / speed : fwdX;
      const velDirY = speed > 25 ? s.body.vy / speed : fwdY;
      const probeX = s.body.x + (fwdX * 0.45 + velDirX * 0.55) * lookAhead;
      const probeY = s.body.y + (fwdY * 0.45 + velDirY * 0.55) * lookAhead;

      const evalObstacle = (ox, oy, orad) => {
        const dx = s.body.x - ox;
        const dy = s.body.y - oy;
        const dist = Math.hypot(dx, dy);
        const safeR = orad + s.body.radius + 95;
        const checkR = safeR + 120;
        if (dist > checkR + lookAhead || dist < 1) return;

        const pathDistSq = HB.Math.pointToSegmentDistSq(ox, oy, s.body.x, s.body.y, probeX, probeY);
        const pathClearR = orad + s.body.radius + 48;
        const onPath = pathDistSq <= pathClearR * pathClearR;
        if (dist < safeR || onPath) {
          const rx = dx / dist;
          const ry = dy / dist;
          // Tangent detour blended with radial push so ships curve smoothly around rocks
          const cross = fwdX * (-ry) - fwdY * (-rx);
          const tangSign = cross >= 0 ? 1 : -1;
          const tx = -ry * tangSign;
          const ty = rx * tangSign;
          const urgency = dist < safeR
            ? HB.Math.clamp((safeR - dist) / safeR + 0.55, 0.3, 2.2)
            : HB.Math.clamp(1 - Math.sqrt(pathDistSq) / pathClearR, 0.2, 1.2);
          ax += (rx * 0.65 + tx * 0.95) * urgency;
          ay += (ry * 0.65 + ty * 0.95) * urgency;
        }
      };

      if (asteroids && asteroids.length > 0) {
        for (let i = 0; i < asteroids.length; i++) {
          const ast = asteroids[i];
          if (!ast || !ast.alive) continue;
          evalObstacle(ast.body.x, ast.body.y, ast.boundingRadius || ast.radius);
        }
      }

      if (starbase && !s.isFreighter) {
        evalObstacle(starbase.x, starbase.y, starbase.radius + 35);
      }

      return { x: ax, y: ay };
    }

    /**
     * Planetary Orbital Flight Safety:
     * Whenever an AI ship dips below safe orbital altitude (~540m+ or falling rapidly inward),
     * computes a smooth radial-outward + tangential orbital climb vector so AI ships dogfight
     * dynamically along the curved orbital horizon and NEVER crash mindlessly into the planet!
     */
    _computePlanetSafety(planets) {
      if (!planets || planets.length === 0) {
        return { active: false, climbAngle: 0, urgency: 0, forceBoost: false, emergency: false };
      }
      const s = this.ship;
      let worstUrgency = 0;
      let bestAngle = 0;
      let forceBoost = false;
      let emergency = false;

      for (let i = 0; i < planets.length; i++) {
        const pl = planets[i];
        if (!pl) continue;
        const dx = s.body.x - pl.x;
        const dy = s.body.y - pl.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 1) continue;

        const altitude = dist - pl.radius;
        const rx = dx / dist; // outward radial unit vector
        const ry = dy / dist;

        // Inward radial speed (positive when falling toward planet surface)
        const vInward = -(s.body.vx * rx + s.body.vy * ry);
        const gLocal =
          typeof pl.getGravityAccelAt === 'function'
            ? pl.getGravityAccelAt(s.body.x, s.body.y, _gravScratch).mag
            : (pl.gravityConstant * pl.mass) / Math.max(dist * dist, pl.radius * pl.radius * 0.25);

        // Look-ahead altitude accounting for current inward velocity & gravitational acceleration
        const lookTime =
          s.def.shipClass === 'Cruiser'
            ? 1.9
            : s.def.shipClass === 'Frigate'
              ? 1.55
              : s.def.shipClass === 'Corvette'
                ? 1.25
                : 1.0;
        const predAlt = altitude - Math.max(0, vInward) * lookTime - 0.5 * gLocal * lookTime * lookTime * 0.65;

        const safeAlt = 540 + s.body.radius * 1.45;
        const warnAlt = safeAlt + 190;
        if (altitude > warnAlt && predAlt > safeAlt - 80) continue;

        // Choose tangential orbital direction aligned with current velocity (or ship heading if slow)
        const speed = s.body.getSpeed();
        const refX = speed > 35 ? s.body.vx / speed : Math.cos(s.body.angle);
        const refY = speed > 35 ? s.body.vy / speed : Math.sin(s.body.angle);
        const cwX = -ry;
        const cwY = rx;
        const tangSign = refX * cwX + refY * cwY >= 0 ? 1 : -1;
        const tx = cwX * tangSign;
        const ty = cwY * tangSign;

        const altUrg = HB.Math.clamp((safeAlt - altitude) / 280, 0, 1.4);
        const predUrg = HB.Math.clamp((safeAlt - 40 - predAlt) / 360, 0, 1.2);
        const urgency = Math.max(altUrg, predUrg * 0.9);

        if (urgency > worstUrgency) {
          worstUrgency = urgency;
          // Higher urgency pitches more strongly radially outward; moderate urgency skims tangentially upward
          const radialWeight = HB.Math.clamp(0.45 + urgency * 0.58, 0.45, 0.96);
          const tangWeight = Math.max(0.18, 1.0 - radialWeight * 0.65);
          bestAngle = Math.atan2(ry * radialWeight + ty * tangWeight, rx * radialWeight + tx * tangWeight);
          if (altitude < 350 || predAlt < 160) {
            emergency = true;
            if (s.energy > s.maxEnergy * 0.22) {
              forceBoost = true;
            }
          }
        }
      }

      return {
        active: worstUrgency > 0.04,
        climbAngle: bestAngle,
        urgency: worstUrgency,
        forceBoost,
        emergency
      };
    }

    /** Check whether line-of-sight to target is clear of both asteroids AND planetary horizon */
    _hasClearLOS(target, asteroids, planets) {
      if (!target) return true;
      if (
        planets &&
        planets.length > 0 &&
        HB.PlanetUtils &&
        HB.PlanetUtils.segmentBlockedByPlanet &&
        HB.PlanetUtils.segmentBlockedByPlanet(
          this.ship.body.x,
          this.ship.body.y,
          target.body.x,
          target.body.y,
          planets,
          -6
        )
      ) {
        return false;
      }
      if (!asteroids || asteroids.length === 0) return true;
      if (!HB.AsteroidUtils || !HB.AsteroidUtils.segmentBlockedByAsteroid) return true;
      return !HB.AsteroidUtils.segmentBlockedByAsteroid(
        this.ship.body.x,
        this.ship.body.y,
        target.body.x,
        target.body.y,
        asteroids,
        -4
      );
    }

    /** Gentle repulsion vector away from nearby same-team allies & neutral orbital base hulls */
    _computeAllySeparation(allShips) {
      if (!Array.isArray(allShips) || allShips.length <= 2) return { x: 0, y: 0 };
      const s = this.ship;
      let sepX = 0;
      let sepY = 0;
      for (let i = 0; i < allShips.length; i++) {
        const other = allShips[i];
        if (!other || !other.alive || other === s) continue;
        const isBase = Boolean(other.isOrbitalBase);
        if (!isBase && other.team !== s.team) continue;
        const dx = s.body.x - other.body.x;
        const dy = s.body.y - other.body.y;
        const d = Math.hypot(dx, dy);
        const minSpace = isBase
          ? s.body.radius + other.body.radius + 110
          : (s.body.radius + other.body.radius) * 2.4 + 65;
        if (d > 1 && d < minSpace) {
          const weight = ((minSpace - d) / minSpace) * (isBase ? 1.85 : 1.0);
          sepX += (dx / d) * weight;
          sepY += (dy / d) * weight;
        }
      }
      return { x: sepX, y: sepY };
    }

    /** Pick best manual slot for intercepting incoming Swarm Missile or Drift Mine */
    _findBestInterceptSlot(threatDist) {
      const priority = [
        { id: 'repulsor_cone', maxRange: 425, buffer: 14 },
        { id: 'shrapnel_cannon', maxRange: 425, buffer: 10 },
        { id: 'multi_arc_cannon', maxRange: 430, buffer: 12 },
        { id: 'flak_curtain', maxRange: 700, buffer: 12 },
        { id: 'autocannon', maxRange: 440, buffer: 8 },
        { id: 'channeled_laser', maxRange: 620, buffer: 14 },
        { id: 'light_plasma_cannon', maxRange: 420, buffer: 10 }
      ];

      for (let p = 0; p < priority.length; p++) {
        const spec = priority[p];
        if (threatDist > spec.maxRange) continue;
        const idx = this._findSlotByPredicate(
          (sl) => sl.weaponId === spec.id && sl.controlGroup !== 'auto'
        );
        if (idx >= 0 && this._isSlotReady(idx, spec.buffer)) {
          return idx;
        }
      }
      return -1;
    }

    /** Compute ideal engagement distance from the ship's non-auto weapons & hull class */
    _getPreferredRange() {
      const s = this.ship;
      const isCruiser = s.def.shipClass === 'Cruiser';
      const isDestroyer = s.def.shipClass === 'Destroyer';
      const isFrigate = s.def.shipClass === 'Frigate';
      const isCorvette = s.def.shipClass === 'Corvette';
      const isWarship = isCruiser || isDestroyer || isFrigate || isCorvette;
      let sum = 0;
      let count = 0;
      for (let i = 0; i < s.weapons.length; i++) {
        const sl = s.weapons[i];
        if (sl.controlGroup === 'auto' || sl.controlGroup === 'secondary_bank') continue;
        if (sl.def && sl.def.isCloak) continue;
        const id = sl.weaponId;
        if (id === 'shrapnel_cannon') sum += 270;
        else if (id === 'ion_cannon') sum += 920;
        else if (id === 'repulsor_cone') sum += 380;
        else if (id === 'flechette_cannon') sum += 380;
        else if (id === 'plasma_jet') sum += 410;
        else if (id === 'twin_cannon') sum += 420;
        else if (id === 'mine_launcher') sum += 450;
        else if (id === 'drift_mine') sum += 520;
        else if (id === 'autocannon') sum += 460;
        else if (id === 'assault_rockets') sum += 380;
        else if (id === 'multi_arc_cannon') sum += 410;
        else if (id === 'energy_orb') sum += 430;
        else if (id === 'light_plasma_cannon') sum += 460;
        else if (id === 'plasma_battery') sum += 620;
        else if (id === 'interceptor_pods') sum += 520;
        else if (id === 'interceptor_missiles') sum += 470;
        else if (id === 'flak_cannon') sum += 460;
        else if (id === 'channeled_laser') sum += 500;
        else if (id === 'thermite_rockets') sum += 510;
        else if (id === 'gravity_vortex') sum += 580;
        else if (id === 'wild_weasel') sum += 600;
        else if (id === 'capital_ion') sum += 580;
        else if (id === 'tractor_beam') sum += 540;
        else if (id === 'spinal_siege') sum += 680;
        else if (id === 'plasma_torpedo') sum += 560;
        else if (id === 'hellbore') sum += 620;
        else if (id === 'ppd_pulsar') sum += 680;
        else if (id === 'missile_storm') sum += 720;
        else if (id === 'breacher_pod') sum += 520;
        else if (id === 'flak_curtain') sum += 530;
        else if (id === 'plasma_mortar') sum += 660;
        else if (id === 'plasma_cannon') sum += 820;
        else if (id === 'shield_disruptor') sum += 580;
        else if (id === 'mlrs_barrage') sum += 580;
        else if (id === 'siege_torpedo') sum += 600;
        else if (id === 'airburst_howitzer') sum += 620;
        else if (id === 'pincer_cruise') sum += 1000;
        else if (id === 'particle_lance') sum += 630;
        else if (id === 'railgun') sum += 1050;
        else if (id === 'photon_torpedo') sum += 580;
        else if (id === 'heavy_lance') sum += 600;
        else if (id === 'heavy_railgun') sum += 720;
        else sum += 460;
        count++;
      }
      const base = count > 0 ? sum / count : 460;
      if (isCruiser) return HB.Math.clamp(base * 2.25, 1380, 1950);
      if (isDestroyer) return HB.Math.clamp(base * 1.45, 920, 1450);
      if (isFrigate) return HB.Math.clamp(base * 1.38, 880, 1520);
      if (isCorvette) {
        const hasShrapnelProw = s.weapons.some(
          (sl) => sl.controlGroup === 'primary' && sl.weaponId === 'shrapnel_cannon'
        );
        return hasShrapnelProw ? HB.Math.clamp(base, 275, 325) : Math.max(330, base);
      }
      return base;
    }

    /** Detect hostile armed Drift Mines obstructing the AI's flight path */
    _findMineHazard(projectiles) {
      const s = this.ship;
      const projX = s.body.x + s.body.vx * 0.85;
      const projY = s.body.y + s.body.vy * 0.85;
      let bestMine = null;
      let bestScore = Infinity;

      for (let i = 0; i < projectiles.length; i++) {
        const p = projectiles[i];
        if (!p.alive || !HB.Targeting.isHostileTeam(s.team, p.team, s._diplomacy) || !p.isMine) continue;
        const d = HB.Math.dist(s.body.x, s.body.y, p.x, p.y);
        if (d > 260 + s.body.radius) continue;

        const pathDistSq = HB.Math.pointToSegmentDistSq(
          p.x,
          p.y,
          s.body.x,
          s.body.y,
          projX,
          projY
        );
        const nearPath = pathDistSq <= (82 + s.body.radius) * (82 + s.body.radius);
        if (d <= 145 + s.body.radius || nearPath) {
          if (d < bestScore) {
            bestScore = d;
            bestMine = {
              projectile: p,
              distance: d,
              threatAngle: Math.atan2(p.y - s.body.y, p.x - s.body.x)
            };
          }
        }
      }
      return bestMine;
    }

    /** Scan for incoming hostile projectiles likely to strike soon */
    _findIncomingThreat(projectiles, defendShip) {
      const s = this.ship;
      let mostUrgent = null;
      let minTimeToHit = 1.05;

      for (let i = 0; i < projectiles.length; i++) {
        const p = projectiles[i];
        if (!p.alive || !HB.Targeting.isHostileTeam(s.team, p.team, s._diplomacy)) continue;
        if (p.isMine) continue;

        const d = HB.Math.dist(s.body.x, s.body.y, p.x, p.y);

        if (p.isInterceptable()) {
          const nearSelf = d < 390 + s.body.radius;
          const nearPlayer =
            Boolean(defendShip && defendShip.alive) &&
            d < 540 &&
            HB.Math.dist(defendShip.body.x, defendShip.body.y, p.x, p.y) < 460;
          if (nearSelf || nearPlayer) {
            const estTime = d / Math.max(p.weapon.maxProjectileSpeed || 380, 200);
            if (estTime < minTimeToHit) {
              minTimeToHit = estTime;
              mostUrgent = {
                projectile: p,
                timeToHit: estTime,
                distance: d,
                threatAngle: Math.atan2(p.y - s.body.y, p.x - s.body.x)
              };
            }
            continue;
          }
        }

        const rx = s.body.x - p.x;
        const ry = s.body.y - p.y;
        const rvx = p.vx - s.body.vx;
        const rvy = p.vy - s.body.vy;
        const relSpeedSq = rvx * rvx + rvy * rvy;
        if (relSpeedSq < 100) continue;

        const tClosest = (rx * rvx + ry * rvy) / relSpeedSq;
        if (tClosest < 0.02 || tClosest > minTimeToHit) continue;

        const closestX = p.x + rvx * tClosest;
        const closestY = p.y + rvy * tClosest;
        const missDist = HB.Math.dist(s.body.x, s.body.y, closestX, closestY);

        const baseThreatR = s.def.hasShield !== false ? s.def.shieldRadius : s.body.radius + 10;
        const threatRadius =
          baseThreatR + p.radius + (p.weapon.category === 'orb' || p.weapon.category === 'vortex' ? 42 : 22);
        if (missDist <= threatRadius) {
          minTimeToHit = tClosest;
          mostUrgent = {
            projectile: p,
            timeToHit: tClosest,
            distance: d,
            threatAngle: Math.atan2(p.y - s.body.y, p.x - s.body.x)
          };
        }
      }

      return mostUrgent;
    }

    _aimWanderOffset() {
      const p = this.aimNoisePhase || 0;
      return 0.62 * Math.sin(p) + 0.38 * Math.cos(p * 0.63 + 1.15);
    }

    _computeLeadPoint(target, projectileSpeed, applyTurretNoise, inheritFactor, weaponDef) {
      const s = this.ship;
      const dx = target.body.x - s.body.x;
      const dy = target.body.y - s.body.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const effSpeed = Math.max(projectileSpeed, 220);
      const leadScale = this.skill ? this.skill.leadFactor : 1.0;
      const ownInherit = typeof inheritFactor === 'number' ? inheritFactor : 0.25;
      const targetIsBigOrbit = Boolean(
        target && target.def && (target.def.shipClass === 'Frigate' || target.def.shipClass === 'Cruiser')
      );
      let px;
      let py;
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
        let tTotal = HB.Math.clamp(tCold + Math.max(0, distance - coldFwdDist) / effBoost, 0, 2.0) * leadScale;
        px = target.body.x + target.body.vx * tTotal - s.body.vx * ownInherit * (tCold * leadScale);
        py = target.body.y + target.body.vy * tTotal - s.body.vy * ownInherit * (tCold * leadScale);
        if (this.skill && this.skill.apexDuelist && !targetIsBigOrbit) {
          const d2 = Math.hypot(px - s.body.x, py - s.body.y);
          tTotal = HB.Math.clamp(tCold + Math.max(0, d2 - coldFwdDist) / effBoost, 0, 2.0);
          px = target.body.x + target.body.vx * tTotal - s.body.vx * ownInherit * tCold;
          py = target.body.y + target.body.vy * tTotal - s.body.vy * ownInherit * tCold;
        }
      } else {
        let timeToTarget = HB.Math.clamp(distance / effSpeed, 0, 1.5) * leadScale;
        px = target.body.x + (target.body.vx - s.body.vx * ownInherit) * timeToTarget;
        py = target.body.y + (target.body.vy - s.body.vy * ownInherit) * timeToTarget;
        if (this.skill && this.skill.apexDuelist && !targetIsBigOrbit) {
          const d2 = Math.hypot(px - s.body.x, py - s.body.y);
          timeToTarget = HB.Math.clamp(d2 / effSpeed, 0, 1.5);
          px = target.body.x + (target.body.vx - s.body.vx * ownInherit) * timeToTarget;
          py = target.body.y + (target.body.vy - s.body.vy * ownInherit) * timeToTarget;
        }
      }
      if (applyTurretNoise && this.skill) {
        const tErr =
          typeof this.skill.turretAimErrorRad === 'number'
            ? this.skill.turretAimErrorRad
            : (this.skill.aimErrorRad || 0) * 0.52;
        if (tErr > 0) {
          const rdx = px - s.body.x;
          const rdy = py - s.body.y;
          const rDist = Math.hypot(rdx, rdy);
          if (rDist > 1) {
            const ang = Math.atan2(rdy, rdx) + this._aimWanderOffset() * tErr;
            px = s.body.x + Math.cos(ang) * rDist;
            py = s.body.y + Math.sin(ang) * rDist;
          }
        }
      }
      return { x: px, y: py };
    }

    _computeTurretAimPoint(target, weaponDef, applyNoise) {
      const s = this.ship;
      if (!weaponDef || weaponDef.aiNoLead || this._isInstantBeamWeapon(weaponDef)) {
        let px = target.body.x;
        let py = target.body.y;
        if (applyNoise && this.skill) {
          const tErr =
            typeof this.skill.turretAimErrorRad === 'number'
              ? this.skill.turretAimErrorRad
              : (this.skill.aimErrorRad || 0) * 0.52;
          if (tErr > 0) {
            const rdx = px - s.body.x;
            const rdy = py - s.body.y;
            const rDist = Math.hypot(rdx, rdy);
            if (rDist > 1) {
              const ang = Math.atan2(rdy, rdx) + this._aimWanderOffset() * tErr;
              px = s.body.x + Math.cos(ang) * rDist;
              py = s.body.y + Math.sin(ang) * rDist;
            }
          }
        }
        return { x: px, y: py };
      }
      const speed = weaponDef.aiLeadSpeed || weaponDef.projectileSpeed || 750;
      const inheritFactor =
        typeof weaponDef.inheritVelocityFactor === 'number' ? weaponDef.inheritVelocityFactor : 0.25;
      return this._computeLeadPoint(target, speed, applyNoise, inheritFactor, weaponDef);
    }

    _computeLeadAngle(target, projectileSpeed, inheritFactor, weaponDef) {
      const pt = this._computeLeadPoint(target, projectileSpeed, false, inheritFactor, weaponDef);
      let ang = Math.atan2(pt.y - this.ship.body.y, pt.x - this.ship.body.x);
      if (this.skill && this.skill.aimErrorRad > 0) {
        ang = HB.Math.normalizeAngle(ang + this._aimWanderOffset() * this.skill.aimErrorRad);
      }
      return ang;
    }

    _isInstantBeamWeapon(w) {
      return Boolean(w && (w.fireMode === 'flash_lance' || w.fireMode === 'beam' || w.projectileSpeed >= 5000));
    }

    _aimAngleForWeapon(weaponDef, target, angleToTarget) {
      if (!weaponDef || weaponDef.aiNoLead) {
        if (this.skill && this.skill.aimErrorRad > 0) {
          return HB.Math.normalizeAngle(angleToTarget + this._aimWanderOffset() * this.skill.aimErrorRad * 0.80);
        }
        return angleToTarget;
      }
      const inheritFactor =
        typeof weaponDef.inheritVelocityFactor === 'number' ? weaponDef.inheritVelocityFactor : 0.25;
      return this._computeLeadAngle(
        target,
        weaponDef.aiLeadSpeed || weaponDef.projectileSpeed || 750,
        inheritFactor,
        weaponDef
      );
    }

    _steerToward(desiredAngle) {
      const gain = this.skill ? this.skill.turnGain : 3.2;
      const maxCmd = this.skill && typeof this.skill.maxTurnCmd === 'number' ? this.skill.maxTurnCmd : 1.0;
      const raw = steerTowardBody(this.ship.body, desiredAngle, gain, 0.42);
      return HB.Math.clamp(raw, -maxCmd, maxCmd);
    }

    /** Shared escort geometry and speed-matching context for allied wingmen. */
    _computeEscortContext(fp, target, allShips, skipAnchor) {
      const s = this.ship;
      const distToPlayer = HB.Math.dist(s.body.x, s.body.y, fp.body.x, fp.body.y);
      const distTargetToPlayer = target
        ? HB.Math.dist(target.body.x, target.body.y, fp.body.x, fp.body.y)
        : Infinity;
      const playerSpeed = fp.body.getSpeed();
      const matchCruise = HB.Math.clamp(playerSpeed / Math.max(1, s.def.maxCruiseSpeed), 0.14, 1.0);
      const ctx = { fp, distToPlayer, distTargetToPlayer, playerSpeed, matchCruise };
      if (!skipAnchor) {
        const anchor = this._computeFollowFormationAnchor(fp, allShips);
        ctx.anchor = anchor;
        ctx.distToAnchor = HB.Math.dist(s.body.x, s.body.y, anchor.x, anchor.y);
        ctx.angleToAnchor = Math.atan2(anchor.y - s.body.y, anchor.x - s.body.x);
      }
      return ctx;
    }

    /** Shared speed-matched formation cruise angle and thrust calculation. */
    _applyEscortCruise(esc, intent, opts) {
      const holdDist = opts.holdDist;
      intent.desiredAngle = esc.distToAnchor > holdDist ? esc.angleToAnchor : esc.fp.body.angle;
      if (opts.fastDist !== undefined && esc.distToAnchor > opts.fastDist) {
        intent.thrust = opts.fastThrust;
      } else if (esc.distToAnchor > holdDist) {
        intent.thrust = Math.max(opts.midThrust, esc.matchCruise);
      } else {
        intent.thrust = esc.matchCruise;
      }
    }

    /** Unified allied [1] ESCORT tether across Corvette, Frigate, Capital Raider, and Fighter. */
    _applyEscortTether(fp, target, allShips, intent, cfg) {
      const s = this.ship;
      const esc = this._computeEscortContext(fp, target, allShips);
      if (cfg.mode === 'corvette') {
        this.state = 'ESCORT';
        const playerSpd = Math.hypot(fp.body.vx, fp.body.vy);
        if (esc.distToPlayer > 380 || esc.distToAnchor > 180) {
          intent.desiredAngle = esc.angleToAnchor;
          intent.thrust = esc.distToAnchor > 220 ? 1.0 : 0.6;
          if (esc.distToPlayer > 520 && s.energy > s.maxEnergy * 0.45) intent.boost = true;
        } else if (cfg.distance <= 880 || esc.distTargetToPlayer <= 950) {
          intent.desiredAngle = cfg.bowAimAngle;
          intent.thrust = esc.distToPlayer < 220 ? -0.25 : 0.28;
        } else {
          intent.desiredAngle = fp.body.angle;
          intent.thrust =
            playerSpd > 60
              ? HB.Math.clamp(playerSpd / (s.def.maxCruiseSpeed || 225), 0.35, 1.0)
              : esc.distToAnchor > 90
                ? 0.35
                : 0.1;
        }
        if (
          cfg.threat &&
          cfg.canShield &&
          cfg.threat.timeToHit < cfg.shieldWin &&
          !cfg.threat.projectile.isInterceptable()
        ) {
          const threatErr = Math.abs(HB.Math.angleDelta(s.body.angle, cfg.threat.threatAngle));
          if (threatErr <= s.def.frontArcHalfAngle * 0.92) {
            intent.shield = true;
            this.shieldHoldTimer = 0.18;
          }
        } else if (this.shieldHoldTimer > 0 && cfg.canShield) {
          intent.shield = true;
        }
        return esc;
      }

      if (cfg.mode === 'frigate') {
        this.state = 'ESCORT';
        const followClear =
          Math.max(fp.body.radius, (fp.def && fp.def.shieldRadius) || 0) + s.body.radius;
        if (esc.distToPlayer > followClear + 320 || esc.distToAnchor > 220) {
          intent.desiredAngle = esc.angleToAnchor;
          intent.thrust = esc.distToAnchor > 240 ? 0.96 : Math.max(0.48, esc.matchCruise);
          if (esc.distToPlayer > followClear + 460 && s.boostFuel > 45) intent.boost = true;
        } else if (esc.distTargetToPlayer <= 950 || cfg.distance <= 880) {
          this.state = 'DEFEND';
          intent.desiredAngle = HB.Math.normalizeAngle(
            cfg.angleToTarget - this.broadsideSide * cfg.broadsideOffset
          );
          intent.thrust =
            esc.distToPlayer < followClear + 115 ? -0.18 : Math.max(0.24, esc.matchCruise * 0.55);
        } else {
          this._applyEscortCruise(esc, intent, { holdDist: 105, midThrust: 0.4 });
        }
        return esc;
      }

      if (cfg.mode === 'raider') {
        if (esc.distTargetToPlayer > 1100) {
          this.state = 'ESCORT';
          this._applyEscortCruise(esc, intent, {
            holdDist: 95,
            fastDist: 220,
            fastThrust: 0.98,
            midThrust: 0.5
          });
          intent.boost = esc.distToPlayer > 520 && cfg.energyRatio > 0.48;
          intent.firePrimary = false;
          intent.fireSecondary = false;
        } else if (esc.distToPlayer > 780) {
          intent.desiredAngle = HB.Math.lerpAngle(intent.desiredAngle, esc.angleToAnchor, 0.45);
        }
        return esc;
      }

      // mode === 'fighter'
      const playerUnderThreat = esc.distTargetToPlayer <= 950;
      if (!playerUnderThreat) {
        this.state = 'ESCORT';
        this._applyEscortCruise(esc, intent, {
          holdDist: 95,
          fastDist: 220,
          fastThrust: 0.98,
          midThrust: 0.5
        });
        intent.boost = esc.distToPlayer > 500 && s.energy > s.maxEnergy * 0.48;
        if (cfg.distance > 650 || Math.abs(HB.Math.angleDelta(s.body.angle, cfg.angleToTarget)) > 0.34) {
          intent.firePrimary = false;
          intent.fireSecondary = false;
        }
      } else if (esc.distToPlayer > 460) {
        this.state = 'ESCORT';
        intent.desiredAngle = esc.angleToAnchor;
        intent.thrust = 0.98;
        intent.boost = esc.distToPlayer > 560 && s.energy > s.maxEnergy * 0.5;
        if (cfg.distance > 620 || Math.abs(HB.Math.angleDelta(s.body.angle, cfg.angleToTarget)) > 0.35) {
          intent.firePrimary = false;
          intent.fireSecondary = false;
        }
      } else {
        this.state = 'DEFEND';
        if (esc.distToPlayer > 360) {
          const pullBlend = HB.Math.clamp((esc.distToPlayer - 360) / 110, 0.22, 0.62);
          intent.desiredAngle = HB.Math.lerpAngle(intent.desiredAngle, esc.angleToAnchor, pullBlend);
          intent.thrust = Math.max(intent.thrust, 0.55);
        }
      }
      return esc;
    }

    /** Shared obstacle avoidance, ally separation, and planetary orbital climb pipeline. */
    _applySteeringModifiers(intent, ctx, tuning) {
      const avoid = this._computeObstacleAvoidance(ctx.asteroids, ctx.starbase);
      const avoidMag = Math.hypot(avoid.x, avoid.y);
      if (avoidMag > tuning.avoidMinMag) {
        const avoidAngle = Math.atan2(avoid.y, avoid.x);
        const blend = HB.Math.clamp(
          avoidMag * tuning.avoidScale,
          tuning.avoidMinBlend,
          tuning.avoidMaxBlend
        );
        intent.desiredAngle = HB.Math.lerpAngle(intent.desiredAngle, avoidAngle, blend);
        intent.thrust = Math.max(intent.thrust, tuning.avoidMinThrust);
        if (tuning.avoidSuppressFireMag > 0 && avoidMag > tuning.avoidSuppressFireMag) {
          intent.firePrimary = false;
          intent.fireSecondary = false;
        }
      }

      const sep = this._computeAllySeparation(ctx.allShips);
      if (
        Math.hypot(sep.x, sep.y) > tuning.sepMinMag &&
        (!tuning.sepSkipWhenFiring || (!intent.firePrimary && !intent.fireSecondary))
      ) {
        const sepAngle = Math.atan2(sep.y, sep.x);
        intent.desiredAngle = HB.Math.lerpAngle(intent.desiredAngle, sepAngle, tuning.sepBlend);
      }

      const planetSafe = ctx.planetSafe;
      if (planetSafe.active) {
        const blend = planetSafe.emergency
          ? 0.96
          : HB.Math.clamp(
              tuning.planetBaseBlend + planetSafe.urgency * tuning.planetUrgencyScale,
              tuning.planetBaseBlend,
              tuning.planetMaxBlend
            );
        intent.desiredAngle = HB.Math.lerpAngle(intent.desiredAngle, planetSafe.climbAngle, blend);
        intent.thrust = Math.max(intent.thrust, planetSafe.emergency ? 1.0 : tuning.planetMinThrust);
        if (planetSafe.forceBoost) intent.boost = true;
        if (planetSafe.emergency) {
          this.state = 'ORBIT CLIMB';
          if (tuning.planetEmergencySuppressFire) {
            intent.firePrimary = false;
            intent.fireSecondary = false;
          }
        }
      }
    }

    /** Commit steering intent to ship.controls, with optional fire slack, throttle scaling, and secondary bank AI. */
    _commitControls(intent, opts) {
      const s = this.ship;
      const findGroupSlot = (group) => {
        for (let i = 0; i < s.weapons.length; i++) {
          if (s.weapons[i] && s.weapons[i].controlGroup === group && !s.weapons[i].offline) {
            return s.weapons[i];
          }
        }
        return s.weapons[0] || null;
      };
      if (
        opts.applyFireSlack &&
        (intent.firePrimary || intent.fireSecondary) &&
        this.skill &&
        this.skill.fireCooldownSlack > 0 &&
        !s.isFiringBeam()
      ) {
        const firedSlot = intent.firePrimary ? findGroupSlot('primary') : findGroupSlot('secondary');
        const fCd = firedSlot && firedSlot.def ? firedSlot.def.cooldown || 0.5 : 0.5;
        const slackMult = fCd <= 0.45 ? Math.min(0.45, fCd / 0.85) : 1.0;
        this.fireDelayTimer = this.skill.fireCooldownSlack * slackMult;
      } else if (
        opts.useWarshipFireSlack &&
        (intent.firePrimary || intent.fireSecondary) &&
        this.skill &&
        this.skill.warshipFireSlack > 0 &&
        !s.isFiringBeam() &&
        !s.isFiringTether() &&
        !s.isAnyCharging()
      ) {
        const firedSlot = intent.firePrimary ? findGroupSlot('primary') : findGroupSlot('secondary');
        const fCd = firedSlot && firedSlot.def ? firedSlot.def.cooldown || 1.0 : 1.0;
        const slackScale = fCd <= 0.6 ? 0.35 : fCd <= 1.8 ? 0.65 : 1.0;
        this.warshipFireDelayTimer = Math.max(
          this.warshipFireDelayTimer || 0,
          this.skill.warshipFireSlack * slackScale
        );
      }

      let finalThrust = intent.thrust;
      if (opts.useThrottleScale) {
        const planetActive = Boolean(opts.planetSafe && opts.planetSafe.active);
        const thScale =
          this.skill &&
          typeof this.skill.throttleScale === 'number' &&
          this.state !== 'ESCORT' &&
          this.state !== 'ORBIT CLIMB' &&
          !planetActive &&
          intent.thrust > 0
            ? opts.throttleScaleFloor !== undefined
              ? Math.max(opts.throttleScaleFloor, this.skill.throttleScale)
              : this.skill.throttleScale
            : 1.0;
        finalThrust = intent.thrust * thScale;
        if (opts.minFinalThrust !== undefined) {
          finalThrust = Math.max(opts.minFinalThrust, finalThrust);
        }
      }

      if (opts.markedTarget !== undefined) {
        s.controls.markedTarget = opts.markedTarget;
      }
      s.controls.turn = this._steerToward(intent.desiredAngle);
      s.controls.thrust = finalThrust;
      s.controls.boost = intent.boost;
      s.controls.shield = opts.shield;
      s.controls.firePrimary = intent.firePrimary;
      s.controls.fireSecondary = intent.fireSecondary;

      if (s.usesSecondaryCapacitor) {
        if (opts.suppressSecondaryWhenCloaked && s.cloaked) {
          s.controls.fireSecondaryBank = false;
          s.controls.secondaryAimWorldX = null;
          s.controls.secondaryAimWorldY = null;
        } else {
          const allShipsList = Array.isArray(opts.allShips)
            ? opts.allShips
            : opts.target
              ? [opts.target]
              : [];
          this._updateSecondaryBankAI(
            opts.target,
            opts.distance,
            allShipsList,
            opts.projectiles,
            opts.clearLOS
          );
        }
      }
    }

    _shouldDropMine(mineSlotIdx, distance, target, projectiles) {
      if (mineSlotIdx < 0) return false;
      const s = this.ship;
      if (!this._isSlotReady(mineSlotIdx, 18)) return false;

      const maxMines = s.weapons[mineSlotIdx].def.maxActiveMines || 3;
      const ownMines = this._getOwnMineStats(projectiles);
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

    _pickBestSlot(distance, targetExposedArc, target, projectiles) {
      const s = this.ship;
      let bestIdx = 0;
      let bestScore = -999;

      const hittingFrontShield = target.shieldActive && targetExposedArc === 'FRONT';
      const bypassingShieldArc = targetExposedArc !== 'FRONT';
      const ownMines = this._getOwnMineStats(projectiles);
      const smartW = this.skill ? this.skill.weaponSmartWeight : 1.0;

      for (let i = 0; i < s.weapons.length; i++) {
        const slot = s.weapons[i];
        if (slot.controlGroup === 'auto' || slot.controlGroup === 'secondary_bank') continue;
        const w = slot.def;
        let score = 0;

        if (w.id === 'light_plasma_cannon') score = distance <= 820 ? 54 : 22;
        else if (w.id === 'plasma_battery') {
          score = distance <= 740 ? (hittingFrontShield ? 92 : 66) : 22;
        } else if (w.id === 'ion_blaster') {
          score = distance <= 700 ? (hittingFrontShield ? 10 : 84) : 12;
        } else if (w.id === 'repulsor_cone') {
          score = distance <= 435 ? 86 : 6;
          if (hittingFrontShield && distance <= 435) score += 14 * smartW;
        } else if (w.id === 'channeled_laser') {
          score = distance <= 650 ? (slot.beamActive ? 94 : hittingFrontShield ? 42 : 84) : 10;
        } else if (w.id === 'ion_cannon') {
          const ownEdge =
            HB.Data && typeof HB.Data.getShipRangeOriginRadius === 'function'
              ? HB.Data.getShipRangeOriginRadius(s)
              : (s.def && s.def.shieldRadius) || (s.body && s.body.radius) || 0;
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
        } else if (w.id === 'shrapnel_cannon') {
          score = distance <= 430 ? 86 : 8;
        } else if (w.id === 'assault_rockets') {
          score = distance >= 140 && distance <= 600 ? 88 : 16;
          if (bypassingShieldArc) score += 10 * smartW;
        } else if (w.id === 'interceptor_missiles') {
          score = distance > 220 && distance < 980 ? 72 : 22;
          if (hittingFrontShield) score += 12 * smartW;
        } else if (w.id === 'drift_mine') {
          const underCap = ownMines.count < (w.maxActiveMines || 3);
          score = distance <= 440 && underCap ? 52 : 6;
        } else if (w.id === 'railgun') {
          score = distance > 240 && distance < 1450 ? 78 : 20;
        } else if (w.id === 'particle_lance') {
          score = distance > 180 && distance < 920 ? 86 : 16;
          if (hittingFrontShield) score += 16 * smartW;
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
          if (bypassingShieldArc) score += 16 * smartW;
        } else if (w.id === 'plasma_mortar') {
          score = distance >= 180 && distance <= 860 ? 86 : 16;
          if (hittingFrontShield) score += 14 * smartW;
        } else if (w.id === 'mlrs_barrage') {
          score = distance >= 220 && distance <= 980 ? 88 : 18;
          if (bypassingShieldArc) score += 14 * smartW;
        } else if (w.id === 'flak_cannon') {
          score = distance <= 740 ? 78 : 16;
        } else if (w.id === 'airburst_howitzer') {
          score = distance >= 180 && distance <= 900 ? 86 : 18;
        } else if (w.mountSize === 'medium' || w.mountSize === 'large') {
          score = distance <= (w.range || 800) * 0.94 ? 82 : 18;
        } else {
          score = distance <= (w.range || 650) * 0.94 ? 54 : 16;
        }

        if (w.isIon && w.ionFiresThroughShields) {
          // v0.19.14: Ion jams & charges fries through shields, but still prefers exposed hull
          if (hittingFrontShield) score -= 8 * smartW;
          else score += 16 * smartW;
        } else if (w.isIon || w.isBreacher) {
          if (hittingFrontShield) score -= 40 * smartW;
          else score += 16 * smartW;
        } else if (w.isShieldDisruptor) {
          if (hittingFrontShield) score += 30 * smartW;
          else score -= 35 * smartW;
        }

        if (w.fireMode === 'beam' || w.fireMode === 'tether') {
          const active = w.fireMode === 'beam' ? slot.beamActive : slot.tetherActive;
          if (!active && (slot.cooldownTimer > 0.1 || s.energy < 22)) score -= 65;
          else if (active && s.energy < 12) score -= 80;
        } else {
          if (slot.cooldownTimer > 0.18) score -= 52;
          if (s.energy < w.energyCost + 14) score -= 60;
        }

        if (score > bestScore) {
          bestScore = score;
          bestIdx = i;
        }
      }

      return bestIdx;
    }

    /** Specialized 6-mount Corvette AI: slews turrets onto target, lines up Medium bow weapons, manages Q-Shield */
    /** Cruise a smooth unalerted patrol pattern until picking up the player on radar */
    _updatePatrolLoop(dt, asteroids, convoy, planets) {
      const s = this.ship;
      if (!this.patrolAnchor) {
        this.patrolAnchor = { x: s.body.x, y: s.body.y };
        this.patrolPhase = HB.RNG.sim() * HB.Math.TWO_PI;
      }
      this.patrolPhase += dt * (s.def.shipClass === 'Fighter' ? 0.42 : 0.24) * this.orbitDir;
      const convoyCenter = this.role === 'escort' ? this._getConvoyCentroid(convoy) : null;
      const cx = convoyCenter ? convoyCenter.x : this.patrolAnchor.x;
      const cy = convoyCenter ? convoyCenter.y : this.patrolAnchor.y;
      const patrolRad = convoyCenter ? 340 : 480;
      const wpX = cx + Math.cos(this.patrolPhase) * patrolRad;
      const wpY = cy + Math.sin(this.patrolPhase) * patrolRad;
      let desiredAngle = Math.atan2(wpY - s.body.y, wpX - s.body.x);
      let thrust = 0.42;

      const starbase = convoy ? convoy.starbase : null;
      const avoid = this._computeObstacleAvoidance(asteroids, starbase);
      if (Math.hypot(avoid.x, avoid.y) > 0.12) {
        const avoidAngle = Math.atan2(avoid.y, avoid.x);
        desiredAngle = HB.Math.lerpAngle(desiredAngle, avoidAngle, 0.72);
        thrust = 0.65;
      }
      const planetSafe = this._computePlanetSafety(planets);
      if (planetSafe.active) {
        desiredAngle = HB.Math.lerpAngle(desiredAngle, planetSafe.climbAngle, 0.85);
        thrust = 0.88;
      }

      this.state = 'PATROL';
      s.controls.turn = this._steerToward(desiredAngle);
      s.controls.thrust = thrust;
      s.controls.boost = false;
      s.controls.shield = false;
      s.controls.firePrimary = false;
      s.controls.fireSecondary = false;
    }

    update(dt, shipsOrTarget, projectiles, asteroids, convoy, planets, fleetCtx) {
      const s = this.ship;
      const target = this._acquireTarget(shipsOrTarget, convoy, fleetCtx);
      const starbase = convoy ? convoy.starbase : null;

      if (!s.alive) {
        s.controls.thrust = 0;
        s.controls.turn = 0;
        s.controls.boost = false;
        s.controls.shield = false;
        s.controls.firePrimary = false;
        s.controls.fireSecondary = false;
        return;
      }

      if (fleetCtx && fleetCtx.enemyAlerted === false && s.team === 'enemy') {
        this._updatePatrolLoop(dt, asteroids, convoy, planets);
        return;
      }

      const planetSafe = this._computePlanetSafety(planets);
      const isAlliedFollow =
        this._isAlliedCombatShip(fleetCtx) &&
        (fleetCtx.fleetOrder === 'escort' || fleetCtx.fleetOrder === 'follow');

      // If no living hostiles yet (e.g., between Convoy waves), hold Escort formation or escort Convoy!
      if (!target || !target.alive) {
        if (isAlliedFollow && fleetCtx.player) {
          this.state = 'ESCORT';
          const esc = this._computeEscortContext(fleetCtx.player, null, shipsOrTarget);
          const followIntent = { desiredAngle: 0, thrust: 0 };
          this._applyEscortCruise(esc, followIntent, {
            holdDist: 90,
            fastDist: 210,
            fastThrust: 0.96,
            midThrust: 0.48
          });
          let navAngle = followIntent.desiredAngle;
          const avoid = this._computeObstacleAvoidance(asteroids, starbase);
          if (Math.hypot(avoid.x, avoid.y) > 0.12) {
            const avoidAngle = Math.atan2(avoid.y, avoid.x);
            navAngle = HB.Math.lerpAngle(navAngle, avoidAngle, 0.72);
          }
          let followThrust = followIntent.thrust;
          if (planetSafe.active) {
            navAngle = HB.Math.lerpAngle(navAngle, planetSafe.climbAngle, 0.85);
            followThrust = Math.max(followThrust, 0.9);
          }
          s.controls.turn = this._steerToward(navAngle);
          s.controls.thrust = followThrust;
          s.controls.boost = Boolean(
            planetSafe.forceBoost || (esc.distToPlayer > 520 && s.energy > s.maxEnergy * 0.5)
          );
          s.controls.shield = false;
          s.controls.firePrimary = false;
          s.controls.fireSecondary = false;
          return;
        }
        const convoyCenter = this.role === 'escort' ? this._getConvoyCentroid(convoy) : null;
        if (convoyCenter) {
          this.state = 'ESCORT';
          const distToConvoy = HB.Math.dist(s.body.x, s.body.y, convoyCenter.x, convoyCenter.y);
          let navAngle = Math.atan2(convoyCenter.y - s.body.y, convoyCenter.x - s.body.x);
          if (distToConvoy < 230) {
            navAngle = HB.Math.normalizeAngle(navAngle + this.orbitDir * 1.15);
          }
          const avoid = this._computeObstacleAvoidance(asteroids, starbase);
          if (Math.hypot(avoid.x, avoid.y) > 0.12) {
            const avoidAngle = Math.atan2(avoid.y, avoid.x);
            navAngle = HB.Math.lerpAngle(navAngle, avoidAngle, 0.72);
          }
          let escortThrust = distToConvoy > 260 ? 0.8 : 0.35;
          if (planetSafe.active) {
            navAngle = HB.Math.lerpAngle(navAngle, planetSafe.climbAngle, 0.85);
            escortThrust = Math.max(escortThrust, 0.9);
          }
          s.controls.turn = this._steerToward(navAngle);
          s.controls.thrust = escortThrust;
          s.controls.boost = Boolean(planetSafe.forceBoost);
          s.controls.shield = false;
          s.controls.firePrimary = false;
          s.controls.fireSecondary = false;
          return;
        }
        // Neutral Aravel Union patrol boats smoothly orbit their home Defense Platform until provoked
        if (s.team === 'union') {
          this.state = 'PATROL';
          const plat =
            fleetCtx && fleetCtx.unionPlatform && fleetCtx.unionPlatform.alive
              ? fleetCtx.unionPlatform
              : null;
          const px = plat ? plat.body.x : 0;
          const py = plat ? plat.body.y : 0;
          const orbitR =
            s.def.shipClass === 'Cruiser'
              ? 460
              : s.def.shipClass === 'Frigate'
                ? 360
                : s.def.shipClass === 'Corvette'
                  ? 320
                  : 280;
          const dx = s.body.x - px;
          const dy = s.body.y - py;
          const dist = Math.hypot(dx, dy) || 1;
          const radialAng = Math.atan2(dy, dx);
          const tangentAng = radialAng + this.orbitDir * (Math.PI * 0.5);
          const radialCorrection = HB.Math.clamp((orbitR - dist) / 220, -0.55, 0.55);
          let navAngle = HB.Math.normalizeAngle(tangentAng - this.orbitDir * radialCorrection);
          const avoid = this._computeObstacleAvoidance(asteroids, starbase);
          if (Math.hypot(avoid.x, avoid.y) > 0.12) {
            const avoidAngle = Math.atan2(avoid.y, avoid.x);
            navAngle = HB.Math.lerpAngle(navAngle, avoidAngle, 0.72);
          }
          if (planetSafe.active) {
            navAngle = HB.Math.lerpAngle(navAngle, planetSafe.climbAngle, 0.85);
          }
          s.controls.turn = this._steerToward(navAngle);
          s.controls.thrust = dist > orbitR + 220 ? 0.78 : 0.42;
          s.controls.boost = Boolean(planetSafe.forceBoost);
          s.controls.shield = false;
          s.controls.firePrimary = false;
          s.controls.fireSecondary = false;
          return;
        }
        // Sensor Search / Investigate: sweep toward last-known contact or sector intel point instead of sitting dead still
        const searchPt =
          this._lastKnownTargetPos && this._lastKnownTargetPos.age < 18
            ? this._lastKnownTargetPos
            : s.team === 'player' && fleetCtx && fleetCtx.missionNavPoint
              ? fleetCtx.missionNavPoint
              : s.team === 'enemy'
                ? { x: 0, y: 0 }
                : null;
        if (this._lastKnownTargetPos) {
          this._lastKnownTargetPos.age += dt;
          if (this._lastKnownTargetPos.age >= 18) this._lastKnownTargetPos = null;
        }
        if (searchPt) {
          const sdx = searchPt.x - s.body.x;
          const sdy = searchPt.y - s.body.y;
          const sdist = Math.hypot(sdx, sdy);
          if (sdist > 340) {
            this.state = 'SEARCH';
            let navAngle = Math.atan2(sdy, sdx);
            const avoid = this._computeObstacleAvoidance(asteroids, starbase);
            if (Math.hypot(avoid.x, avoid.y) > 0.12) {
              const avoidAngle = Math.atan2(avoid.y, avoid.x);
              navAngle = HB.Math.lerpAngle(navAngle, avoidAngle, 0.72);
            }
            if (planetSafe.active) {
              navAngle = HB.Math.lerpAngle(navAngle, planetSafe.climbAngle, 0.85);
            }
            s.controls.turn = this._steerToward(navAngle);
            s.controls.thrust = planetSafe.active ? 1.0 : 0.78;
            s.controls.boost = Boolean(planetSafe.forceBoost);
            s.controls.shield = false;
            s.controls.firePrimary = false;
            s.controls.fireSecondary = false;
            return;
          }
          if (this._lastKnownTargetPos === searchPt) this._lastKnownTargetPos = null;
        }
        if (planetSafe.active) {
          s.controls.turn = this._steerToward(planetSafe.climbAngle);
          s.controls.thrust = 1.0;
          s.controls.boost = Boolean(planetSafe.forceBoost);
        } else {
          this._updatePatrolLoop(dt, asteroids, convoy, planets);
          return;
        }
        s.controls.shield = false;
        s.controls.firePrimary = false;
        s.controls.fireSecondary = false;
        return;
      }

      // Refresh last-known hostile position while actively detected on scanners
      this._lastKnownTargetPos = { x: target.body.x, y: target.body.y, age: 0 };

      this.aimNoisePhase += dt * 1.9;
      this._secBankCycle = ((this._secBankCycle || 0) + dt) % 2.4;
      this._tickSlotReactionTimers(dt);
      if (this.fireDelayTimer > 0) {
        this.fireDelayTimer = Math.max(0, this.fireDelayTimer - dt);
      }
      if (this.warshipFireDelayTimer > 0) {
        this.warshipFireDelayTimer = Math.max(0, this.warshipFireDelayTimer - dt);
      }
      this.orbitSwapTimer -= dt;
      if (this.orbitSwapTimer <= 0) {
        this.orbitDir *= -1;
        this.orbitSwapTimer = HB.RNG.simRange(3.4, 6.2);
      }

      if (this.shieldHoldTimer > 0) {
        this.shieldHoldTimer = Math.max(0, this.shieldHoldTimer - dt);
      }

      // Dedicated multi-mount capital warship controllers for Cruisers, Frigates, Destroyers & Corvettes
      if (s.def.shipClass === 'Cruiser' || s.def.shipClass === 'Frigate') {
        this._updateFrigate(dt, target, shipsOrTarget, projectiles, asteroids, convoy, planets, fleetCtx);
        return;
      }
      if (s.def.shipClass === 'Corvette' || s.def.shipClass === 'Destroyer') {
        this._updateCorvette(dt, target, shipsOrTarget, projectiles, asteroids, convoy, planets, fleetCtx);
        return;
      }

      // Rational 3-phase slashing attack-run AI for Fighters & Strike Bombers against Warships/Bastions
      const targetIsCapital =
        target.def &&
        (target.def.shipClass === 'Cruiser' ||
          target.def.shipClass === 'Destroyer' ||
          target.def.shipClass === 'Frigate' ||
          target.def.shipClass === 'Corvette' ||
          target.isSiegeBastion);
      if (
        (s.def.shipClass === 'Fighter' || s.def.shipClass === 'Bomber') &&
        targetIsCapital &&
        !s.weaponCharge
      ) {
        this._updateCapitalRaider(
          dt,
          target,
          shipsOrTarget,
          projectiles,
          asteroids,
          convoy,
          planets,
          fleetCtx,
          planetSafe,
          isAlliedFollow
        );
        return;
      }

      // --- Agile Fighter AI (enemy OR allied wingman / escort / raider) ---
      const dx = target.body.x - s.body.x;
      const dy = target.body.y - s.body.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const angleToTarget = Math.atan2(dy, dx);
      const targetExposedArc = target.classifyHitArc(s.body.x, s.body.y);
      const targetClassPad =
        target.def.shipClass === 'Cruiser'
          ? 215
          : target.def.shipClass === 'Frigate'
            ? 145
            : target.def.shipClass === 'Corvette'
              ? 65
              : 0;
      const preferredRange = this._getPreferredRange() + targetClassPad;
      const clearLOS = this._hasClearLOS(target, asteroids, planets);
      const shieldWin = this.skill ? this.skill.shieldWindow : 0.52;
      const boostThresh = this.skill ? this.skill.boostThreshold : 0.64;
      const allowIntercept = this.skill ? this.skill.interceptMissiles : true;
      const allowDodgeOrbs = this.skill ? this.skill.dodgeOrbs : true;

      if (s.weaponCharge && !planetSafe.emergency) {
        this.state = 'RAIL LOCK';
        const chargeDef = s.weaponCharge.weaponDef;
        const leadAngle = this._computeLeadAngle(
          target,
          chargeDef.projectileSpeed,
          chargeDef.inheritVelocityFactor
        );
        s.controls.turn = this._steerToward(leadAngle);
        s.controls.thrust = 0.2;
        s.controls.boost = false;
        s.controls.shield = false;
        s.controls.firePrimary = false;
        s.controls.fireSecondary = false;
        return;
      }

      const defendPlayer = isAlliedFollow && fleetCtx && fleetCtx.player ? fleetCtx.player : null;
      const threat = this._findIncomingThreat(projectiles, defendPlayer);
      const mineHazard = this._findMineHazard(projectiles);
      const hasShield = s.def.hasShield !== false;
      const canShield =
        hasShield && s.energy > s.maxEnergy * (this.skill ? this.skill.shieldMinEnergyRatio : 0.2);
      const mineSlotIdx = this._findSlotByPredicate((sl) => sl.weaponId === 'drift_mine');
      const hasMineKiter = mineSlotIdx >= 0;

      const targetAimedAtUs =
        Math.abs(
          HB.Math.angleDelta(
            target.body.angle,
            Math.atan2(s.body.y - target.body.y, s.body.x - target.body.x)
          )
        ) < 0.34;
      const targetChargingRail = Boolean(target.weaponCharge && targetAimedAtUs);
      const targetBeamingUs = Boolean(
        target.isFiringBeam && target.isFiringBeam() && distance < 470 && targetAimedAtUs
      );

      let desiredAngle = angleToTarget;
      let thrust = 0;
      let boost = false;
      let shield = false;
      let firePrimary = false;
      let fireSecondary = false;

      const triggerSlot = (idx) => {
        const sl = s.weapons[idx];
        if (!sl) return;
        if (sl.controlGroup === 'secondary') fireSecondary = true;
        else firePrimary = true;
      };

      const interceptSkill =
        this.skill && typeof this.skill.interceptSkill === 'number'
          ? this.skill.interceptSkill
          : allowIntercept
            ? 1.0
            : 0.0;
      const interceptMaxDist = 85 + 260 * interceptSkill;
      const isAgileInterceptor = s.def.shipClass === 'Fighter';
      const interceptSlotIdx =
        isAgileInterceptor &&
        allowIntercept &&
        interceptSkill > 0 &&
        threat &&
        threat.projectile.isInterceptable() &&
        threat.distance <= interceptMaxDist
          ? this._findBestInterceptSlot(threat.distance)
          : -1;
      const mineClearSlotIdx =
        isAgileInterceptor && allowIntercept && interceptSkill >= 0.35 && mineHazard
          ? this._findBestInterceptSlot(mineHazard.distance)
          : -1;

      if (
        threat &&
        threat.projectile.isInterceptable() &&
        threat.distance > 65 &&
        interceptSlotIdx >= 0
      ) {
        const iDef = s.weapons[interceptSlotIdx].def;
        this.state = 'INTERCEPT';
        desiredAngle = threat.threatAngle;
        const aimErr = Math.abs(HB.Math.angleDelta(s.body.angle, threat.threatAngle));
        thrust = 0.3;
        const interceptTol =
          iDef.fireMode === 'cone'
            ? 0.64
            : iDef.fireMode === 'arc'
              ? 0.48
              : iDef.id === 'shrapnel_cannon'
                ? 0.28
                : iDef.fireMode === 'beam'
                  ? 0.16
                  : 0.24;
        if (aimErr <= interceptTol) {
          triggerSlot(interceptSlotIdx);
        }
      } else if (mineHazard && mineClearSlotIdx >= 0) {
        const mDef = s.weapons[mineClearSlotIdx].def;
        this.state = 'MINE CLEAR';
        desiredAngle = mineHazard.threatAngle;
        const aimErr = Math.abs(HB.Math.angleDelta(s.body.angle, mineHazard.threatAngle));
        thrust = mineHazard.distance < 110 ? -0.5 : 0.15;
        const clearTol =
          mDef.fireMode === 'cone'
            ? 0.64
            : mDef.fireMode === 'arc'
              ? 0.48
              : mDef.id === 'shrapnel_cannon'
                ? 0.28
                : 0.2;
        if (aimErr <= clearTol) {
          triggerSlot(mineClearSlotIdx);
        }
      } else if (mineHazard && mineHazard.distance < 120) {
        this.state = 'EVADE MINE';
        desiredAngle = HB.Math.normalizeAngle(mineHazard.threatAngle + Math.PI);
        thrust = 1.0;
        if (s.energy > s.maxEnergy * Math.min(0.7, boostThresh)) boost = true;
      } else if (targetChargingRail && canShield) {
        this.state = 'DEFEND';
        desiredAngle = angleToTarget;
        if (Math.abs(HB.Math.angleDelta(s.body.angle, angleToTarget)) <= s.def.frontArcHalfAngle * 0.9) {
          shield = true;
          this.shieldHoldTimer = 0.22;
        }
        thrust = 0.5;
      } else if (targetChargingRail && !hasShield) {
        // Shield-free Fighter jukes hard perpendicular instead of nose-tanking Railguns/Lances
        this.state = 'EVADE';
        desiredAngle = HB.Math.normalizeAngle(angleToTarget + this.orbitDir * (Math.PI * 0.52));
        thrust = 1.0;
        if (s.energy > s.maxEnergy * Math.min(0.58, boostThresh)) boost = true;
      } else if (
        allowDodgeOrbs &&
        targetBeamingUs &&
        s.energy > s.maxEnergy * 0.35 &&
        (!hasShield || Math.abs(HB.Math.angleDelta(s.body.angle, angleToTarget)) > 0.7)
      ) {
        this.state = 'EVADE';
        desiredAngle = angleToTarget + this.orbitDir * 1.15;
        thrust = 1.0;
        if (s.energy > s.maxEnergy * Math.min(0.62, boostThresh)) boost = true;
      } else if (
        allowDodgeOrbs &&
        threat &&
        (threat.projectile.weapon.category === 'orb' || threat.projectile.weapon.category === 'vortex') &&
        s.energy > s.maxEnergy * 0.38 &&
        threat.distance > 95 &&
        threat.timeToHit < 0.65
      ) {
        this.state = 'EVADE ORB';
        desiredAngle = threat.threatAngle + this.orbitDir * (Math.PI * 0.55);
        thrust = 1.0;
        if (threat.distance < 210 && s.energy > s.maxEnergy * boostThresh) boost = true;
      } else if (
        !hasShield &&
        this.skill &&
        this.skill.evadeFireWindow > 0 &&
        threat &&
        !threat.projectile.isInterceptable() &&
        Boolean(threat.projectile.weapon.aiEvadeThreat) &&
        threat.distance > 65 &&
        threat.timeToHit < this.skill.evadeFireWindow &&
        s.energy > s.maxEnergy * 0.28 &&
        !(this.skill.apexDuelist && target.hull / Math.max(1, target.maxHull) < 0.25)
      ) {
        this.state = 'EVADE';
        desiredAngle = HB.Math.normalizeAngle(threat.threatAngle + this.orbitDir * (Math.PI * 0.54));
        thrust = 1.0;
        if (
          this.skill.evadeBoost &&
          threat.timeToHit < 0.20 &&
          s.energy > s.maxEnergy * 0.55
        ) {
          boost = true;
        }
      } else if (hasShield && threat && canShield && threat.timeToHit < shieldWin + 0.12) {
        this.state = 'DEFEND';
        desiredAngle = threat.threatAngle;
        const angleErr = Math.abs(HB.Math.angleDelta(s.body.angle, threat.threatAngle));
        if (angleErr <= s.def.frontArcHalfAngle * 0.92 && threat.timeToHit < shieldWin) {
          shield = true;
          this.shieldHoldTimer = 0.16;
        }
        thrust = 0.45;
      } else if (hasShield && this.shieldHoldTimer > 0 && canShield) {
        this.state = 'DEFEND';
        shield = true;
        desiredAngle = angleToTarget;
        thrust = 0.35;
      } else {
        const lowEnergyCut = this.skill && this.skill.apexDuelist ? 0.16 : 0.18;
        const recoverEnergy = this.skill && this.skill.apexDuelist ? 0.46 : 0.54;
        const needsWeaponEnergy =
          Array.isArray(s.weapons) &&
          s.weapons.some((sl) => sl && sl.def && !sl.def.zeroEnergy && (sl.def.energyCost || 0) > 0);
        if (needsWeaponEnergy && s.energy < Math.max(12, s.maxEnergy * lowEnergyCut) && !s.isFiringBeam()) {
          this.state = 'RECHARGE';
        } else if (this.state === 'RECHARGE' && (!needsWeaponEnergy || s.energy > s.maxEnergy * recoverEnergy)) {
          this.state = 'FLANK';
        } else if (distance > preferredRange + 175) {
          this.state = 'APPROACH';
        } else if (this.state !== 'RECHARGE') {
          this.state = 'FLANK';
        }

        if (!s.weapons || s.weapons.length === 0) {
          this.state = 'EVADE';
          desiredAngle = HB.Math.normalizeAngle(angleToTarget + Math.PI + this.orbitDir * 0.45);
          thrust = 0.42;
          s.controls.turn = this._steerToward(desiredAngle);
          s.controls.thrust = thrust;
          s.controls.boost = false;
          s.controls.shield = false;
          s.controls.firePrimary = false;
          s.controls.fireSecondary = false;
          return;
        }
        const chosenSlotIdx = this._pickBestSlot(distance, targetExposedArc, target, projectiles);
        const chosenSlot = s.weapons[chosenSlotIdx] || s.weapons[0];
        if (!chosenSlot || !chosenSlot.def) return;
        const activeWeapon = chosenSlot.def;
        const aimAngle = this._aimAngleForWeapon(activeWeapon, target, angleToTarget);

        const canFireThroughLOS =
          clearLOS ||
          (!activeWeapon.isMine &&
            activeWeapon.fireMode !== 'beam' &&
            activeWeapon.fireMode !== 'tether' &&
            activeWeapon.energyCost < 14);

        const invD = distance > 1 ? 1 / distance : 0;
        const rX = dx * invD;
        const rY = dy * invD;
        const perpX = -rY;
        const perpY = rX;
        const rvx = s.body.vx - (target.body.vx || 0);
        const rvy = s.body.vy - (target.body.vy || 0);
        const radSpd = rvx * rX + rvy * rY; // + closing, - separating
        const latSpd = rvx * perpX + rvy * perpY;
        const cruiseSpd = s.def.maxCruiseSpeed || 350;
        const targetIsBomber = Boolean(target.def && target.def.shipClass === 'Bomber');

        if (this.state === 'RECHARGE') {
          desiredAngle = angleToTarget;
          if (distance < 300) thrust = -0.6;
          else if (distance > 620) thrust = 0.5;
          else thrust = 0.25;
        } else if (this.state === 'APPROACH') {
          if (distance > preferredRange + 80 && radSpd < cruiseSpd * 0.55) {
            // Newtonian lateral-velocity-canceling intercept burn with a slight oblique offset
            // so Fighters break wide orbits WITHOUT flying dead-straight down a Bomber's nose!
            const wantSpd = cruiseSpd * 0.92;
            const wantLat = this.orbitDir * wantSpd * (targetIsBomber ? 0.34 : 0.14);
            const latCancel = HB.Math.clamp((latSpd - wantLat) * 0.85, -wantSpd * 0.82, wantSpd * 0.82);
            const bvx = rX * wantSpd - perpX * latCancel;
            const bvy = rY * wantSpd - perpY * latCancel;
            desiredAngle =
              Math.hypot(bvx, bvy) > 12 ? Math.atan2(bvy, bvx) : angleToTarget + this.orbitDir * 0.18;
          } else {
            desiredAngle = angleToTarget + this.orbitDir * (targetIsBomber ? 0.34 : 0.18);
          }
          thrust = 1.0;
          if (
            distance > preferredRange + 160 &&
            s.energy > s.maxEnergy * boostThresh &&
            Math.abs(HB.Math.angleDelta(s.body.angle, desiredAngle)) < 0.55
          ) {
            boost = true;
          }

          const ownRangeOrigin =
            HB.Data && typeof HB.Data.getShipRangeOriginRadius === 'function'
              ? HB.Data.getShipRangeOriginRadius(s)
              : (s.def && s.def.shieldRadius) || (s.body && s.body.radius) || 0;
          const effActiveRange = ownRangeOrigin + (activeWeapon.range || 680);

          if (
            canFireThroughLOS &&
            !activeWeapon.isMine &&
            distance <= effActiveRange * (activeWeapon.aiApproachPoke ? 0.84 : 0.88) &&
            this._isSlotReady(chosenSlotIdx, activeWeapon.aiApproachPoke ? 18 : 14) &&
            !(targetIsBomber && targetAimedAtUs && distance < 720 && !activeWeapon.aiApproachPoke)
          ) {
            desiredAngle = aimAngle;
            const aimErr = Math.abs(HB.Math.angleDelta(s.body.angle, desiredAngle));
            const baseTol =
              activeWeapon.id === 'interceptor_missiles'
                ? 0.38
                : activeWeapon.aiAimTolerance || 0.20;
            const tol = baseTol * (this.skill && this.skill.aimTolScale ? this.skill.aimTolScale : 1.0);
            if (aimErr <= tol) {
              triggerSlot(chosenSlotIdx);
            }
          }
        } else {
          const closeDist = Math.max(145, preferredRange * 0.62);
          const farDist = preferredRange + 80;
          const flankOffset = distance < closeDist ? 1.08 : distance < preferredRange ? 0.58 : 0.24;
          const flankNavAngle = angleToTarget + this.orbitDir * flankOffset;
          const ownRangeOrigin =
            HB.Data && typeof HB.Data.getShipRangeOriginRadius === 'function'
              ? HB.Data.getShipRangeOriginRadius(s)
              : (s.def && s.def.shieldRadius) || (s.body && s.body.radius) || 0;
          const effActiveRange = ownRangeOrigin + (activeWeapon.range || 680);

          const maxFireDist =
            activeWeapon.fireMode === 'beam'
              ? effActiveRange - 15
              : activeWeapon.fireMode === 'arc'
                ? effActiveRange - 10
                : activeWeapon.fireMode === 'cone'
                  ? effActiveRange - 12
                  : activeWeapon.id === 'shrapnel_cannon'
                    ? effActiveRange - 15
                    : activeWeapon.isMine
                      ? 450
                      : effActiveRange * 0.88;

          const readyToAttack = this._isSlotReady(
            chosenSlotIdx,
            activeWeapon.fireMode === 'beam' ? 12 : 14
          );
          const rapidTracking = Boolean(
            canFireThroughLOS &&
              !activeWeapon.isMine &&
              activeWeapon.fireMode === 'projectile' &&
              (activeWeapon.cooldown || 9) <= 0.65 &&
              (chosenSlot.reloadTimer || 0) <= 0.05 &&
              distance >= closeDist * 0.92 &&
              distance <= maxFireDist + target.body.radius &&
              !(targetIsBomber && targetAimedAtUs && distance < 640)
          );

          // Layer 3 proven: Drift Mine kiter pulls obliquely away when enemy closes inside 385m,
          // laying mines across the pursuer's chase vector instead of nose-charging!
          if (hasMineKiter && distance < 385 && (activeWeapon.isMine || this._shouldDropMine(mineSlotIdx, distance, target, projectiles))) {
            this.state = 'KITE';
            desiredAngle = HB.Math.normalizeAngle(angleToTarget + Math.PI + this.orbitDir * 0.45);
            thrust = 1.0;
            if (distance < 250 && s.energy > s.maxEnergy * boostThresh) boost = true;
            if (this._shouldDropMine(mineSlotIdx, distance, target, projectiles)) {
              triggerSlot(mineSlotIdx);
            }
          } else if (activeWeapon.isMine) {
            desiredAngle = distance < 460 ? HB.Math.normalizeAngle(angleToTarget + Math.PI + this.orbitDir * 0.65) : flankNavAngle;
            thrust = 0.92;
            if (this._shouldDropMine(chosenSlotIdx, distance, target, projectiles)) {
              triggerSlot(chosenSlotIdx);
            }
          } else if (activeWeapon.fireMode === 'beam' && chosenSlot.beamActive && canFireThroughLOS && distance <= maxFireDist + target.body.radius) {
            // Smooth beam commitment: hold nose locked steadily while Channeled Laser is burning
            this.state = 'BEAM LOCK';
            desiredAngle = angleToTarget;
            thrust = distance < 230 ? -0.45 : distance > 395 ? 0.85 : 0.2;
          } else if (readyToAttack && canFireThroughLOS && distance <= maxFireDist + target.body.radius) {
            desiredAngle = aimAngle;
            if (radSpd < -25 && distance > closeDist * 0.85) {
              thrust = 1.0;
            } else if (distance < closeDist * 0.85) {
              thrust = -0.35;
            } else if (distance > preferredRange * 0.95) {
              thrust = 0.88;
            } else {
              thrust = 0.48;
            }
          } else if (distance > farDist) {
            if (radSpd < cruiseSpd * 0.55) {
              // Newtonian lateral-velocity-canceling intercept burn to stay inside weapon range
              const wantSpd = cruiseSpd * 0.92;
              const wantLat = this.orbitDir * wantSpd * (targetIsBomber ? 0.34 : 0.14);
              const latCancel = HB.Math.clamp((latSpd - wantLat) * 0.85, -wantSpd * 0.82, wantSpd * 0.82);
              const bvx = rX * wantSpd - perpX * latCancel;
              const bvy = rY * wantSpd - perpY * latCancel;
              desiredAngle =
                Math.hypot(bvx, bvy) > 12 ? Math.atan2(bvy, bvx) : angleToTarget + this.orbitDir * 0.22;
            } else {
              desiredAngle = angleToTarget + this.orbitDir * (targetIsBomber ? 0.34 : 0.22);
            }
            thrust = 1.0;
            if (
              s.energy > s.maxEnergy * boostThresh &&
              Math.abs(HB.Math.angleDelta(s.body.angle, desiredAngle)) < 0.52
            ) {
              boost = true;
            }
          } else if (radSpd < -25) {
            // Inside preferredRange + 80 while target is receding (e.g. backpedaling):
            // stay nose-locked on aimAngle at full thrust instead of peeling off into a wide flanking orbit
            const weave = targetAimedAtUs && distance < 560 && distance > 210 ? this.orbitDir * 0.16 : 0;
            desiredAngle = HB.Math.normalizeAngle(aimAngle + weave);
            thrust = 1.0;
            if (
              distance > preferredRange * 0.75 &&
              s.energy > s.maxEnergy * boostThresh &&
              Math.abs(HB.Math.angleDelta(s.body.angle, desiredAngle)) < 0.48
            ) {
              boost = true;
            }
          } else if (rapidTracking) {
            // Hold nose steadily near aimAngle between rapid Autocannon bursts instead of whipping 60° away
            const weave = targetAimedAtUs && distance < 520 ? this.orbitDir * 0.16 : 0;
            desiredAngle = HB.Math.normalizeAngle(aimAngle + weave);
            thrust = distance > preferredRange * 0.92 ? 0.92 : 0.58;
          } else {
            desiredAngle = flankNavAngle;
            thrust = 0.95;
            if (
              targetExposedArc === 'FRONT' &&
              distance > 200 &&
              distance < 560 &&
              s.energy > s.maxEnergy * boostThresh &&
              Math.abs(HB.Math.angleDelta(s.body.angle, desiredAngle)) < 0.48
            ) {
              boost = true;
            }
          }

          // Anti-kiter pursuit: skilled Fighters boost-close when a kiter pulls away beyond preferred range
          const antiKite = this.skill && typeof this.skill.antiKiteSkill === 'number' ? this.skill.antiKiteSkill : 0.6;
          if (antiKite >= 0.45 && distance > preferredRange * 0.92 && distance > 240) {
            if (radSpd < -25 && s.energy > s.maxEnergy * Math.max(0.32, boostThresh - 0.14 * antiKite)) {
              thrust = 1.0;
              if (Math.abs(HB.Math.angleDelta(s.body.angle, desiredAngle)) < 0.55) {
                boost = true;
              }
            }
          }

          if (!activeWeapon.isMine && canFireThroughLOS) {
            const aimErr = Math.abs(HB.Math.angleDelta(s.body.angle, desiredAngle));
            const tolScale = this.skill && this.skill.aimTolScale ? this.skill.aimTolScale : 1.0;
            const baseTol = activeWeapon.aiAimTolerance || 0.2;
            const aimTolerance = baseTol * tolScale;

            if (aimErr <= aimTolerance && distance <= maxFireDist + target.body.radius && readyToAttack) {
              triggerSlot(chosenSlotIdx);
              // Lv 8–10 Aces chain dual-weapon alpha salvos; all skill levels dual-fire twin rapid direct guns (e.g. Plasma + Autocannon)
              const dualMin = this.skill && this.skill.dualSalvoMinEnergy ? this.skill.dualSalvoMinEnergy : 0;
              if (s.weapons.length >= 2) {
                const otherIdx = chosenSlotIdx === 0 ? 1 : 0;
                const otherSlot = s.weapons[otherIdx];
                const isRapidDirectPair = Boolean(
                  otherSlot &&
                    otherSlot.def &&
                    otherSlot.def.zeroEnergy &&
                    !otherSlot.def.isMine &&
                    otherSlot.def.fireMode === 'projectile' &&
                    (otherSlot.def.cooldown || 9) <= 1.60
                );
                const isRocketPair = Boolean(
                  otherSlot &&
                    otherSlot.def &&
                    otherSlot.def.id === 'assault_rockets' &&
                    distance >= 140 &&
                    distance <= 560
                );
                const allowDual =
                  isRapidDirectPair ||
                  isRocketPair ||
                  (dualMin > 0 && s.energy > s.maxEnergy * dualMin);
                const dualAimTol = isRocketPair
                  ? 0.22 * tolScale
                  : Math.min(0.28, aimTolerance * 1.2);
                if (
                  allowDual &&
                  otherSlot &&
                  otherSlot.controlGroup !== 'auto' &&
                  !otherSlot.def.isMine &&
                  distance <= otherSlot.def.range * 0.92 + target.body.radius &&
                  this._isSlotReady(otherIdx, this.skill && this.skill.apexDuelist ? 14 : 22) &&
                  aimErr <= dualAimTol
                ) {
                  triggerSlot(otherIdx);
                }
              }
            }
          }
        }
      }

      const steerIntent = {
        desiredAngle,
        thrust,
        boost,
        shield: hasShield ? shield : false,
        firePrimary,
        fireSecondary
      };

      // [1] ESCORT order tether for Allied Fighters:
      // - During approach (no hostile within 950m of player), hold crisp speed-matched formation around the player.
      // - When a hostile closes within 950m of the player, actively intercept & defend them while staying within 460m!
      if (isAlliedFollow && fleetCtx && fleetCtx.player && this.state !== 'INTERCEPT') {
        this._applyEscortTether(fleetCtx.player, target, shipsOrTarget, steerIntent, {
          mode: 'fighter',
          angleToTarget,
          distance
        });
      }

      this._applySteeringModifiers(
        steerIntent,
        { asteroids, starbase, allShips: shipsOrTarget, planetSafe },
        STEERING_TUNING.fighter
      );

      if (
        mineSlotIdx >= 0 &&
        this.state !== 'RECHARGE' &&
        !planetSafe.emergency &&
        s.energy > 34 &&
        this._shouldDropMine(mineSlotIdx, distance, target, projectiles)
      ) {
        triggerSlot(mineSlotIdx);
      }

      this._commitControls(steerIntent, {
        applyFireSlack: true,
        useThrottleScale: true,
        planetSafe,
        shield: hasShield ? steerIntent.shield : false,
        target,
        distance,
        allShips: shipsOrTarget,
        projectiles,
        clearLOS
      });
    }
  }

  /**
   * Dedicated Convoy Freighter Navigation AI:
   * - Follows gently curving convoy route waypoints steadily (~50-52 u/s).
   * - Maintains staggered formation lateral offset until approaching the Starbase dock.
   * - Steers cleanly around any asteroids or split chunks without getting stuck.
   * - In Planetary Orbit mode, uses ventral orbital-stabilizer force thrusters + climb safety
   *   to stay cleanly on its curved orbital slingshot arc above the atmosphere.
   */
  class FreighterAI {
    constructor(ship, options) {
      const opts = options || {};
      this.ship = ship;
      this.state = 'CRUISING';
      this.waypointIndex = 1;
      this.formationLateral = opts.formationLateral || 0;
      this.targetCruiseSpeed = opts.targetCruiseSpeed || 52;
    }

    _steerToward(desiredAngle) {
      return steerTowardBody(this.ship.body, desiredAngle, 2.8, 0.45);
    }

    update(dt, allShips, projectiles, asteroids, convoy, planets) {
      void dt;
      const s = this.ship;
      if (!s.alive || !convoy || !convoy.waypoints || convoy.waypoints.length < 2) {
        s.controls.thrust = 0;
        s.controls.turn = 0;
        s.controls.boost = false;
        s.controls.shield = false;
        s.controls.firePrimary = false;
        s.controls.fireSecondary = false;
        return;
      }

      const wps = convoy.waypoints;
      if (this.waypointIndex >= wps.length) {
        this.waypointIndex = wps.length - 1;
      }

      const isFinalWp = this.waypointIndex === wps.length - 1;
      const prevWp = wps[Math.max(0, this.waypointIndex - 1)];
      const curWp = wps[this.waypointIndex];

      // Compute route tangent normal for formation offset (tapers to 0 at final Starbase dock)
      const segDx = curWp.x - prevWp.x;
      const segDy = curWp.y - prevWp.y;
      const segLen = Math.max(1, Math.hypot(segDx, segDy));
      const nx = -segDy / segLen;
      const ny = segDx / segLen;
      const latOffset = isFinalWp ? 0 : this.formationLateral;

      const goalX = curWp.x + nx * latOffset;
      const goalY = curWp.y + ny * latOffset;
      const distToGoal = HB.Math.dist(s.body.x, s.body.y, goalX, goalY);

      if (!isFinalWp && distToGoal < 220) {
        this.waypointIndex = Math.min(wps.length - 1, this.waypointIndex + 1);
      }

      let desiredAngle = Math.atan2(goalY - s.body.y, goalX - s.body.x);

      // Gentle asteroid avoidance so Freighters glide cleanly past rocks & split chunks
      if (asteroids && asteroids.length > 0) {
        let ax = 0;
        let ay = 0;
        const fwdX = Math.cos(desiredAngle);
        const fwdY = Math.sin(desiredAngle);
        const probeX = s.body.x + fwdX * 260;
        const probeY = s.body.y + fwdY * 260;

        for (let i = 0; i < asteroids.length; i++) {
          const ast = asteroids[i];
          if (!ast || !ast.alive) continue;
          const dx = s.body.x - ast.body.x;
          const dy = s.body.y - ast.body.y;
          const dist = Math.hypot(dx, dy);
          const astBound = ast.boundingRadius || ast.radius;
          const safeR = astBound + s.body.radius + 78;
          if (dist > safeR + 280 || dist < 1) continue;

          const pathDistSq = HB.Math.pointToSegmentDistSq(ast.body.x, ast.body.y, s.body.x, s.body.y, probeX, probeY);
          const clearR = astBound + s.body.radius + 45;
          if (dist < safeR || pathDistSq <= clearR * clearR) {
            const rx = dx / dist;
            const ry = dy / dist;
            const cross = fwdX * (-ry) - fwdY * (-rx);
            const tangSign = cross >= 0 ? 1 : -1;
            const tx = -ry * tangSign;
            const ty = rx * tangSign;
            const weight = dist < safeR ? 1.5 : 0.85;
            ax += (rx * 0.6 + tx * 0.9) * weight;
            ay += (ry * 0.6 + ty * 0.9) * weight;
          }
        }
        const aMag = Math.hypot(ax, ay);
        if (aMag > 0.1) {
          const avoidAngle = Math.atan2(ay, ax);
          desiredAngle = HB.Math.lerpAngle(desiredAngle, avoidAngle, HB.Math.clamp(aMag * 0.55, 0.25, 0.85));
        }
      }

      // Soft separation between sibling Freighters so the 3-ship convoy stays tidy
      if (Array.isArray(allShips)) {
        let sx = 0;
        let sy = 0;
        for (let i = 0; i < allShips.length; i++) {
          const other = allShips[i];
          if (!other || !other.alive || other === s || !other.isFreighter) continue;
          const dx = s.body.x - other.body.x;
          const dy = s.body.y - other.body.y;
          const d = Math.hypot(dx, dy);
          const minSep = 115;
          if (d > 1 && d < minSep) {
            const w = (minSep - d) / minSep;
            sx += (dx / d) * w;
            sy += (dy / d) * w;
          }
        }
        if (Math.hypot(sx, sy) > 0.15) {
          const sepAngle = Math.atan2(sy, sx);
          desiredAngle = HB.Math.lerpAngle(desiredAngle, sepAngle, 0.28);
        }
      }

      // Planetary Orbit station-keeping: ventral repulsor stabilizers counteract radial gravity
      // via pure force accumulation (applyForce), plus radial climb safety if knocked below 560m!
      if (planets && planets.length > 0) {
        for (let p = 0; p < planets.length; p++) {
          const pl = planets[p];
          if (!pl) continue;
          const grav = pl.getGravityAccelAt(s.body.x, s.body.y);
          if (grav.dist > pl.radius * 0.5) {
            // Ventral orbital station-keeping force (~96% radial counter-thrust)
            s.body.applyForce(-grav.ax * s.body.mass * 0.96, -grav.ay * s.body.mass * 0.96);
          }
          if (grav.altitude < 580) {
            const outAng = Math.atan2(-grav.dirY, -grav.dirX);
            const urg = HB.Math.clamp((580 - grav.altitude) / 260, 0.35, 0.95);
            desiredAngle = HB.Math.lerpAngle(desiredAngle, outAng, urg);
            // Extra emergency lift thruster force
            s.body.applyForce(-grav.dirX * s.body.mass * 22 * urg, -grav.dirY * s.body.mass * 22 * urg);
          }
        }
      }

      const speed = s.body.getSpeed();
      const angleErr = Math.abs(HB.Math.angleDelta(s.body.angle, desiredAngle));
      const effTargetSpeed = this.targetCruiseSpeed * (1 - 0.58 * (s.engineDamage || 0));
      const speedErr = effTargetSpeed - speed;
      const throttle = angleErr > 1.1
        ? 0.25
        : HB.Math.clamp(0.75 + speedErr * 0.04, 0.2, 1.0);

      this.state = isFinalWp && distToGoal < 700 ? 'DOCKING' : 'CRUISING';

      s.controls.turn = this._steerToward(desiredAngle);
      s.controls.thrust = throttle;
      s.controls.boost = false;
      s.controls.shield = false;
      s.controls.fireSecondary = false;
      aimAndFireDefensiveAI(s, allShips, projectiles, planets);
    }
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

  /** Normal AI controller for stationary / orbital-rail defensive stations & satellites */
  class StationAI {
    constructor(ship) {
      this.ship = ship;
      this.state = 'DEFEND';
    }

    update(dt, allShips, projectiles, asteroids, convoy, planets) {
      void dt;
      void asteroids;
      void convoy;
      const s = this.ship;
      if (!s || !s.alive) {
        if (s && s.controls) {
          s.controls.firePrimary = false;
          s.controls.fireSecondary = false;
        }
        return;
      }
      s.controls.thrust = 0;
      s.controls.turn = 0;
      s.controls.boost = false;
      s.controls.fireSecondary = false;
      aimAndFireDefensiveAI(s, allShips, projectiles, planets);
    }
  }

  HB.AI_SKILL_PROFILES = AI_SKILL_PROFILES;
  HB.PILOT_TIER_LEVEL_RANGES = PILOT_TIER_LEVEL_RANGES;
  HB.FIGHTER_PILOT_LEVELS = FIGHTER_PILOT_LEVELS;
  HB.PILOT_SKILL_LEVELS = FIGHTER_PILOT_LEVELS;
  HB.rollFighterPilotLevel = rollFighterPilotLevel;
  HB.rollPilotSkillLevel = rollFighterPilotLevel;
  HB.getFighterPilotProfile = getFighterPilotProfile;
  HB.getPilotSkillProfile = getFighterPilotProfile;
  HB.isLeveledCombatClass = isLeveledCombatClass;
  HB.AI_STEERING_TUNING = STEERING_TUNING;
  HB.FighterAI = FighterAI;
  HB.ShipAI = FighterAI;
  HB.FreighterAI = FreighterAI;
  HB.StationAI = StationAI;
})(window);
