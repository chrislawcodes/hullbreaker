(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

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
   * Simulator-calibrated 10-Level Fighter Pilot Skill Ladder (1 = lowest, 10 = highest).
   * - Rookie:  random Level 1–3
   * - Veteran: random Level 4–7
   * - Ace:     random Level 8–10
   */
  const FIGHTER_PILOT_LEVELS = {
    1: {
      level: 1,
      id: 'rookie',
      label: 'ROOKIE LV 1',
      aimErrorRad: 0.46,
      leadFactor: 0.12,
      shieldWindow: 0.16,
      shieldMinEnergyRatio: 0.50,
      boostThreshold: 0.97,
      fireCooldownSlack: 1.02,
      dodgeOrbs: false,
      interceptMissiles: false,
      evadeFireWindow: 0.0,
      evadeBoost: false,
      turnGain: 1.40,
      throttleScale: 0.70,
      aimTolScale: 1.48,
      weaponSmartWeight: 0.22,
      neuralBlend: 0.0
    },
    2: {
      level: 2,
      id: 'rookie',
      label: 'ROOKIE LV 2',
      aimErrorRad: 0.37,
      leadFactor: 0.24,
      shieldWindow: 0.19,
      shieldMinEnergyRatio: 0.46,
      boostThreshold: 0.94,
      fireCooldownSlack: 0.80,
      dodgeOrbs: false,
      interceptMissiles: false,
      evadeFireWindow: 0.0,
      evadeBoost: false,
      turnGain: 1.72,
      throttleScale: 0.77,
      aimTolScale: 1.35,
      weaponSmartWeight: 0.34,
      neuralBlend: 0.0
    },
    3: {
      level: 3,
      id: 'rookie',
      label: 'ROOKIE LV 3',
      aimErrorRad: 0.29,
      leadFactor: 0.38,
      shieldWindow: 0.22,
      shieldMinEnergyRatio: 0.42,
      boostThreshold: 0.90,
      fireCooldownSlack: 0.60,
      dodgeOrbs: false,
      interceptMissiles: false,
      evadeFireWindow: 0.0,
      evadeBoost: false,
      turnGain: 2.05,
      throttleScale: 0.83,
      aimTolScale: 1.24,
      weaponSmartWeight: 0.48,
      neuralBlend: 0.0
    },
    4: {
      level: 4,
      id: 'veteran',
      label: 'VETERAN LV 4',
      aimErrorRad: 0.22,
      leadFactor: 0.52,
      shieldWindow: 0.26,
      shieldMinEnergyRatio: 0.34,
      boostThreshold: 0.84,
      fireCooldownSlack: 0.44,
      dodgeOrbs: true,
      interceptMissiles: false,
      evadeFireWindow: 0.0,
      evadeBoost: false,
      turnGain: 2.38,
      throttleScale: 0.88,
      aimTolScale: 1.14,
      weaponSmartWeight: 0.66,
      neuralBlend: 0.0
    },
    5: {
      level: 5,
      id: 'veteran',
      label: 'VETERAN LV 5',
      aimErrorRad: 0.16,
      leadFactor: 0.65,
      shieldWindow: 0.30,
      shieldMinEnergyRatio: 0.29,
      boostThreshold: 0.79,
      fireCooldownSlack: 0.32,
      dodgeOrbs: true,
      interceptMissiles: true,
      evadeFireWindow: 0.0,
      evadeBoost: false,
      turnGain: 2.70,
      throttleScale: 0.92,
      aimTolScale: 1.06,
      weaponSmartWeight: 0.84,
      neuralBlend: 0.0
    },
    6: {
      level: 6,
      id: 'veteran',
      label: 'VETERAN LV 6',
      aimErrorRad: 0.11,
      leadFactor: 0.76,
      shieldWindow: 0.33,
      shieldMinEnergyRatio: 0.25,
      boostThreshold: 0.74,
      fireCooldownSlack: 0.22,
      dodgeOrbs: true,
      interceptMissiles: true,
      evadeFireWindow: 0.0,
      evadeBoost: false,
      turnGain: 3.05,
      throttleScale: 0.95,
      aimTolScale: 1.00,
      weaponSmartWeight: 1.02,
      neuralBlend: 0.0
    },
    7: {
      level: 7,
      id: 'veteran',
      label: 'VETERAN LV 7',
      aimErrorRad: 0.095,
      leadFactor: 0.82,
      shieldWindow: 0.35,
      shieldMinEnergyRatio: 0.23,
      boostThreshold: 0.72,
      fireCooldownSlack: 0.17,
      dodgeOrbs: true,
      interceptMissiles: true,
      evadeFireWindow: 0.0,
      evadeBoost: false,
      turnGain: 3.25,
      throttleScale: 0.97,
      aimTolScale: 0.98,
      weaponSmartWeight: 1.15,
      dualSalvoMinEnergy: 0,
      neuralBlend: 0.0
    },
    8: {
      level: 8,
      id: 'ace',
      label: 'ACE LV 8',
      aimErrorRad: 0.052,
      leadFactor: 0.90,
      shieldWindow: 0.32,
      shieldMinEnergyRatio: 0.24,
      boostThreshold: 0.66,
      fireCooldownSlack: 0.095,
      dodgeOrbs: true,
      interceptMissiles: true,
      evadeFireWindow: 0.22,
      evadeBoost: false,
      turnGain: 3.60,
      throttleScale: 1.0,
      aimTolScale: 0.96,
      weaponSmartWeight: 1.36,
      dualSalvoMinEnergy: 0.72,
      neuralBlend: 0.02
    },
    9: {
      level: 9,
      id: 'ace',
      label: 'ACE LV 9',
      aimErrorRad: 0.022,
      leadFactor: 0.96,
      shieldWindow: 0.30,
      shieldMinEnergyRatio: 0.25,
      boostThreshold: 0.62,
      fireCooldownSlack: 0.035,
      dodgeOrbs: true,
      interceptMissiles: true,
      evadeFireWindow: 0.30,
      evadeBoost: false,
      turnGain: 4.00,
      throttleScale: 1.0,
      aimTolScale: 0.94,
      weaponSmartWeight: 1.56,
      dualSalvoMinEnergy: 0.50,
      neuralBlend: 0.01
    },
    10: {
      level: 10,
      id: 'ace',
      label: 'ACE LV 10',
      aimErrorRad: 0.0,
      leadFactor: 1.0,
      shieldWindow: 0.28,
      shieldMinEnergyRatio: 0.26,
      boostThreshold: 0.58,
      fireCooldownSlack: 0.0,
      dodgeOrbs: true,
      interceptMissiles: true,
      evadeFireWindow: 0.34,
      evadeBoost: false,
      turnGain: 4.35,
      throttleScale: 1.0,
      aimTolScale: 0.92,
      weaponSmartWeight: 1.85,
      dualSalvoMinEnergy: 0.34,
      neuralBlend: 0.0,
      apexDuelist: true
    }
  };

  function rollFighterPilotLevel(difficulty) {
    const tier = PILOT_TIER_LEVEL_RANGES[difficulty] ? difficulty : 'veteran';
    const range = PILOT_TIER_LEVEL_RANGES[tier];
    return range[0] + Math.floor(Math.random() * (range[1] - range[0] + 1));
  }

  function getFighterPilotProfile(level) {
    const lvl = HB.Math.clamp(Math.round(Number(level) || 5), 1, 10);
    return FIGHTER_PILOT_LEVELS[lvl] || FIGHTER_PILOT_LEVELS[5];
  }

  /**
   * Generalized Tactical Warship AI (Phase 3A–4: Fighters, Wingmen, Corvettes & Frigates).
   * - Supports 10-Level Fighter Pilot Skill Ladder (Rookie 1–3, Veteran 4–7, Ace 8–10)
   *   plus 3 Warship Skill Tiers for Corvettes & Frigates.
   * - Operates for any team ('enemy' or allied 'player' wingmen) across multi-ship battles.
   * - Handles weapon archetypes intelligently (drift_mine kiting, siphon_tether shield-down close-in,
   *   channeled_laser beam commitment, broadside Frigate obliquing, and AUTO PD turrets).
   * - Respects strict 1.5x / 0.75x Shield vs. Hull law and planetary orbital flight safety.
   */
  class FighterAI {
    constructor(ship, options) {
      const opts = options || {};
      this.ship = ship;
      this.role = opts.role || 'skirmish'; // 'skirmish' | 'escort' | 'raider'
      const isFighter = Boolean(ship && ship.def && ship.def.shipClass === 'Fighter');
      let diffKey = opts.difficulty && AI_SKILL_PROFILES[opts.difficulty] ? opts.difficulty : 'veteran';
      if (isFighter) {
        const explicitLvl =
          typeof opts.skillLevel === 'number' && opts.skillLevel >= 1 && opts.skillLevel <= 10
            ? Math.round(opts.skillLevel)
            : null;
        let rolledLvl = explicitLvl;
        if (!rolledLvl && Array.isArray(opts.levelRange) && opts.levelRange.length === 2) {
          const lo = HB.Math.clamp(Math.round(opts.levelRange[0]), 1, 10);
          const hi = HB.Math.clamp(Math.round(opts.levelRange[1]), lo, 10);
          rolledLvl = lo + Math.floor(Math.random() * (hi - lo + 1));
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
      this.orbitDir = Math.random() < 0.5 ? 1 : -1;
      this.orbitSwapTimer = HB.Math.randRange(3.2, 5.8);
      this.broadsideSide = Math.random() < 0.5 ? -1 : 1;
      this.broadsideSwapTimer = HB.Math.randRange(7.0, 12.0);
      this.flipCommitTimer = 0;
      this.shieldHoldTimer = 0;
      this.aimNoisePhase = Math.random() * Math.PI * 2;
      this.fireDelayTimer = 0;
      this.currentTarget = null;
      this.passPhase = 'STRIKE';
      this.passTimer = 0;
      this.passOffset = HB.Math.randRange(-1.15, 1.15);
      this.jinkTimer = 0;
      this.jinkDir = this.orbitDir;
    }

    _hasWeapon(weaponId) {
      for (let i = 0; i < this.ship.weapons.length; i++) {
        if (this.ship.weapons[i].weaponId === weaponId) return true;
      }
      return false;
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
        return active ? (slot.beamHeat || 0) < 0.98 : slot.cooldownTimer <= 0.05 && (slot.beamHeat || 0) < 0.85;
      }
      if (w.zeroEnergy) {
        if (w.fireMode === 'rotary') return true;
        return slot.cooldownTimer <= 0.05;
      }
      if (w.fireMode === 'rotary') {
        return this.ship.energy >= w.energyCost + (energyBuffer || 10);
      }
      return slot.cooldownTimer <= 0.05 && this.ship.energy >= w.energyCost + (energyBuffer || 12);
    }

    /** Rational [Q] 3-State Power Shift selector for AI Corvettes & Frigates (HIGH SHIELDS / BALANCED / HIGH ENGINES) */
    _updateWarshipShieldPosture(dt, target, distance, allShips, forceOff, broadsideActive) {
      const s = this.ship;
      if (!s || s.def.hasShield === false || s.isOrbitalBase) return;
      this.shieldModeTimer = Math.max(0, (this.shieldModeTimer || 0) - dt);
      if (this.shieldModeTimer > 0 && !forceOff) return;

      let nearbyHostiles = 0;
      if (Array.isArray(allShips)) {
        for (let i = 0; i < allShips.length; i++) {
          const sh = allShips[i];
          if (!sh || !sh.alive || sh === s) continue;
          const hostile =
            HB.Factions && typeof HB.Factions.areTeamsHostile === 'function'
              ? HB.Factions.areTeamsHostile(s.team, sh.team, s._diplomacy)
              : sh.team !== s.team;
          if (!hostile || sh.isFreighter) continue;
          if (HB.Math.dist(s.body.x, s.body.y, sh.body.x, sh.body.y) <= 780) {
            nearbyHostiles++;
          }
        }
      }

      if (s.hasQuadShields && s.shields) {
        const qs = s.shields;
        const facingKey = target ? s.classifyArmorArc(target.body.x, target.body.y) : 'front';
        const facingRatio = s.getQuadShieldRatio(facingKey);
        const facingDown = (qs.downTimers[facingKey] || 0) > 0 || (qs[facingKey] || 0) <= 0;
        const anyOtherHealthy =
          (!facingDown ? false : true) &&
          (['front', 'left', 'right', 'rear'].some(
            (k) => k !== facingKey && (qs.downTimers[k] || 0) <= 0 && s.getQuadShieldRatio(k) > 0.25
          ));
        const targetSpeed = target && target.body ? target.body.getSpeed() : 120;
        const targetTurtling = Boolean(
          target &&
            target.hasQuadShields &&
            (target.shieldMode === 'high_shields' || (targetSpeed < 42 && distance < 950))
        );
        const minRatio = Math.min(
          s.getQuadShieldRatio('front'),
          s.getQuadShieldRatio('left'),
          s.getQuadShieldRatio('right'),
          s.getQuadShieldRatio('rear')
        );

        const facingHitTimer = (qs.hitTimers && qs.hitTimers[facingKey]) || 0;
        const isCruiserHull = Boolean(s.def && s.def.shipClass === 'Cruiser');
        const farEngDist = isCruiserHull ? 1050 : 940;
        const isApproaching = this.state === 'APPROACH';
        let targetReceding = false;
        if (target && target.body && distance > 1) {
          const rX = (target.body.x - s.body.x) / distance;
          const rY = (target.body.y - s.body.y) / distance;
          const targetOutSpd = (target.body.vx || 0) * rX + (target.body.vy || 0) * rY;
          targetReceding = targetOutSpd > 45;
        }
        let desired = 'balanced';
        if (forceOff || distance > farEngDist) {
          desired = 'high_engines';
        } else if (isApproaching && targetReceding && distance > (isCruiserHull ? 780 : 660)) {
          // Actively pursuing a kiting/receding target -> use HIGH ENGINES to close into broadside & MMB range
          desired = 'high_engines';
        } else if (facingDown && anyOtherHealthy && (this.flipCommitTimer || 0) > 1.0) {
          // Facing shield is DOWN mid-flip -> brief HIGH ENGINES burst to finish swinging a fresh shield in!
          desired = 'high_engines';
        } else if (!isApproaching && !broadsideActive && !facingDown && minRatio < 0.72 && facingHitTimer >= 6.0 && distance > 960) {
          // Truly disengaged (not pursuing) with depleted quadrants -> brief HIGH SHIELDS recharge
          desired = 'high_shields';
        } else if (minRatio > 0.80 && distance > 860 && !broadsideActive) {
          desired = 'high_engines';
        } else {
          // BALANCED gives full turn authority, 1.0x shield integrity, and steady regen
          desired = 'balanced';
        }

        if (s.shieldMode !== desired) {
          s.setShieldMode(desired, null, null, null, true);
          this.shieldModeTimer = 1.25;
        }
        return;
      }

      let desired = forceOff || distance > 1180 ? 'off' : 'front';
      if (s.shieldMode !== desired) {
        s.setShieldMode(desired);
        this.shieldModeTimer = 0.85;
      }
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
        HB.Factions && typeof HB.Factions.areTeamsHostile === 'function'
          ? HB.Factions.areTeamsHostile(s.team, otherTeam, s._diplomacy)
          : otherTeam !== s.team;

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
        const isHostileCaptureStation = Boolean(cand.isCaptureTarget && cand.captureState === 'hostile');
        if (cand.isOrbitalBase && !cand.isSiegeBastion && !isHostileCaptureStation && cand.team !== 'union') continue;
        let score = HB.Math.dist(s.body.x, s.body.y, cand.body.x, cand.body.y);
        if (isHostileCaptureStation) {
          score += s.def.shipClass === 'Bomber' ? 450 : 2200; // Bombers gladly run strikes on Capture Outposts!
        }
        if (s.def.shipClass === 'Bomber') {
          if (cand.def && cand.def.shipClass === 'Cruiser') score *= 0.54;
          else if (cand.def && cand.def.shipClass === 'Destroyer') score *= 0.58;
          else if (cand.def && cand.def.shipClass === 'Frigate') score *= 0.62;
          else if (cand.def && cand.def.shipClass === 'Corvette') score *= 0.72;
          else if (cand.isFreighter || cand.isSiegeBastion) score *= 0.70;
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
          evalObstacle(ast.body.x, ast.body.y, ast.radius);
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
        const gLocal = (pl.gravityConstant * pl.mass) / Math.max(dist * dist, pl.radius * pl.radius * 0.25);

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
        { id: 'shrapnel_cone', maxRange: 315, buffer: 10 },
        { id: 'multi_arc_cannon', maxRange: 430, buffer: 12 },
        { id: 'flak_cannon', maxRange: 700, buffer: 12 },
        { id: 'ballistic_stream', maxRange: 440, buffer: 8 },
        { id: 'channeled_laser', maxRange: 620, buffer: 14 },
        { id: 'plasma_cannon', maxRange: 420, buffer: 10 }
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
        if (id === 'shrapnel_cone') sum += 235;
        else if (id === 'siphon_tether') sum += 325;
        else if (id === 'repulsor_cone') sum += 380;
        else if (id === 'flechette_cannon') sum += 380;
        else if (id === 'plasma_jet') sum += 410;
        else if (id === 'twin_cannon') sum += 420;
        else if (id === 'mine_launcher') sum += 450;
        else if (id === 'drift_mine') sum += 520;
        else if (id === 'ballistic_stream') sum += 460;
        else if (id === 'dumbfire_rocket') sum += 380;
        else if (id === 'multi_arc_cannon') sum += 410;
        else if (id === 'energy_orb') sum += 430;
        else if (id === 'plasma_cannon') sum += 460;
        else if (id === 'plasma_battery') sum += 540;
        else if (id === 'interceptor_pods') sum += 520;
        else if (id === 'swarm_missile') sum += 470;
        else if (id === 'heavy_rotary') sum += 460;
        else if (id === 'channeled_laser') sum += 500;
        else if (id === 'rocket_salvo') sum += 510;
        else if (id === 'gravity_vortex') sum += 580;
        else if (id === 'wild_weasel') sum += 600;
        else if (id === 'capital_ion') sum += 580;
        else if (id === 'tractor_beam') sum += 540;
        else if (id === 'spinal_siege') sum += 640;
        else if (id === 'plasma_torpedo') sum += 560;
        else if (id === 'hellbore') sum += 620;
        else if (id === 'ppd_pulsar') sum += 680;
        else if (id === 'macross_swarm') sum += 640;
        else if (id === 'breacher_pod') sum += 520;
        else if (id === 'flak_cannon') sum += 530;
        else if (id === 'plasma_mortar') sum += 660;
        else if (id === 'plasma_bolt') sum += 610;
        else if (id === 'shield_disruptor') sum += 580;
        else if (id === 'mlrs_barrage') sum += 580;
        else if (id === 'siege_torpedo') sum += 600;
        else if (id === 'airburst_howitzer') sum += 620;
        else if (id === 'flanker_missiles') sum += 620;
        else if (id === 'particle_lance') sum += 630;
        else if (id === 'railgun') sum += 660;
        else if (id === 'photon_torpedo') sum += 580;
        else if (id === 'heavy_lance') sum += 600;
        else if (id === 'mass_driver') sum += 670;
        else sum += 460;
        count++;
      }
      const base = count > 0 ? sum / count : 460;
      if (isCruiser) return HB.Math.clamp(base * 2.25, 1380, 1850);
      if (isDestroyer) return HB.Math.clamp(base * 1.55, 760, 1120);
      if (isFrigate) return HB.Math.clamp(base * 1.38, 620, 920);
      return isCorvette ? Math.max(410, base) : base;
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
        if (!p.alive || p.team === s.team || !p.isMine) continue;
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
        if (!p.alive || p.team === s.team) continue;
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

    _computeLeadPoint(target, projectileSpeed) {
      const s = this.ship;
      const dx = target.body.x - s.body.x;
      const dy = target.body.y - s.body.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const effSpeed = Math.max(projectileSpeed, 220);
      const leadScale = this.skill ? this.skill.leadFactor : 1.0;
      let timeToTarget = HB.Math.clamp(distance / effSpeed, 0, 1.5) * leadScale;
      const ownInherit = 0.25;
      let px = target.body.x + (target.body.vx - s.body.vx * ownInherit) * timeToTarget;
      let py = target.body.y + (target.body.vy - s.body.vy * ownInherit) * timeToTarget;
      if (this.skill && this.skill.apexDuelist) {
        const d2 = Math.hypot(px - s.body.x, py - s.body.y);
        timeToTarget = HB.Math.clamp(d2 / effSpeed, 0, 1.5);
        px = target.body.x + (target.body.vx - s.body.vx * ownInherit) * timeToTarget;
        py = target.body.y + (target.body.vy - s.body.vy * ownInherit) * timeToTarget;
      }
      return { x: px, y: py };
    }

    _computeLeadAngle(target, projectileSpeed) {
      const pt = this._computeLeadPoint(target, projectileSpeed);
      let ang = Math.atan2(pt.y - this.ship.body.y, pt.x - this.ship.body.x);
      if (this.skill && this.skill.aimErrorRad > 0) {
        ang = HB.Math.normalizeAngle(ang + Math.sin(this.aimNoisePhase) * this.skill.aimErrorRad);
      }
      return ang;
    }

    _steerToward(desiredAngle) {
      const s = this.ship;
      const delta = HB.Math.angleDelta(s.body.angle, desiredAngle);
      const gain = this.skill ? this.skill.turnGain : 3.2;
      const desiredTurn = delta * gain - s.body.angularVelocity * 0.42;
      return HB.Math.clamp(desiredTurn, -1, 1);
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

        if (w.id === 'plasma_cannon') score = distance <= 820 ? 54 : 22;
        else if (w.id === 'plasma_battery') {
          score = distance <= 960 ? (hittingFrontShield ? 92 : 66) : 22;
        } else if (w.id === 'ion_blaster') {
          score = distance <= 700 ? (hittingFrontShield ? 10 : 84) : 12;
        } else if (w.id === 'repulsor_cone') {
          score = distance <= 435 ? 86 : 6;
          if (hittingFrontShield && distance <= 435) score += 14 * smartW;
        } else if (w.id === 'channeled_laser') {
          score = distance <= 650 ? (slot.beamActive ? 94 : hittingFrontShield ? 42 : 84) : 10;
        } else if (w.id === 'siphon_tether') {
          score = distance <= 540 ? (hittingFrontShield ? 10 : 86) : 10;
        } else if (w.id === 'gravity_vortex') {
          score = distance >= 120 && distance <= 820 ? 82 : 20;
        } else if (w.id === 'flak_cannon') {
          score = distance <= 840 ? 76 : 18;
        } else if (w.id === 'energy_orb') {
          score = distance >= 140 && distance <= 780 ? 72 : 20;
        } else if (w.id === 'multi_arc_cannon') {
          score = distance <= 500 ? (hittingFrontShield ? 10 : 84) : 8;
        } else if (w.id === 'ballistic_stream') {
          score = distance <= 700 ? 82 : 18;
        } else if (w.id === 'shrapnel_cone') {
          score = distance <= 325 ? 86 : 8;
        } else if (w.id === 'dumbfire_rocket') {
          score = distance > 150 && distance < 700 ? 64 : 16;
          if (bypassingShieldArc) score += 10 * smartW;
        } else if (w.id === 'swarm_missile') {
          score = distance > 220 && distance < 980 ? 72 : 22;
          if (hittingFrontShield) score += 12 * smartW;
        } else if (w.id === 'drift_mine') {
          const underCap = ownMines.count < (w.maxActiveMines || 3);
          score = distance <= 440 && underCap ? 52 : 6;
        } else if (w.id === 'railgun') {
          score = distance > 260 && distance < 1350 ? 78 : 20;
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
        } else if (w.id === 'heavy_rotary') {
          score = distance <= 720 ? 78 : 16;
        } else if (w.id === 'airburst_howitzer') {
          score = distance >= 180 && distance <= 900 ? 86 : 18;
        } else if (w.mountSize === 'medium' || w.mountSize === 'large') {
          score = distance <= (w.range || 800) * 0.94 ? 82 : 18;
        } else {
          score = distance <= (w.range || 650) * 0.94 ? 54 : 16;
        }

        if (w.isIon || w.isBreacher) {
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
        this.patrolPhase = Math.random() * HB.Math.TWO_PI;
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
        desiredAngle = HB.Math.normalizeAngle(
          desiredAngle + HB.Math.angleDelta(desiredAngle, avoidAngle) * 0.72
        );
        thrust = 0.65;
      }
      const planetSafe = this._computePlanetSafety(planets);
      if (planetSafe.active) {
        desiredAngle = HB.Math.normalizeAngle(
          desiredAngle + HB.Math.angleDelta(desiredAngle, planetSafe.climbAngle) * 0.85
        );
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

    _updateCorvette(dt, target, allShips, projectiles, asteroids, convoy, planets, fleetCtx) {
      const s = this.ship;
      if (fleetCtx && fleetCtx.enemyAlerted === false && s.team === 'enemy') {
        this._updatePatrolLoop(dt, asteroids, convoy, planets);
        return;
      }
      const dx = target.body.x - s.body.x;
      const dy = target.body.y - s.body.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const angleToTarget = Math.atan2(dy, dx);
      const preferredRange = this._getPreferredRange();
      const clearLOS = this._hasClearLOS(target, asteroids, planets);
      const starbase = convoy ? convoy.starbase : null;
      const planetSafe = this._computePlanetSafety(planets);
      const followPlayer =
        this._isAlliedCombatShip(fleetCtx) &&
        (fleetCtx.fleetOrder === 'escort' || fleetCtx.fleetOrder === 'follow')
          ? fleetCtx.player
          : null;

      // Pick exact primary weapon lead speed (hitscan Burst Laser aims directly at target!)
      let prowLeadSpeed = 760;
      let prowHitscan = false;
      for (let i = 0; i < s.weapons.length; i++) {
        const sl = s.weapons[i];
        if (sl.controlGroup !== 'primary') continue;
        if (sl.def.fireMode === 'flash_lance' || sl.def.fireMode === 'beam' || sl.def.projectileSpeed >= 5000) {
          prowHitscan = true;
          break;
        }
        if (sl.def.projectileSpeed > 0) {
          prowLeadSpeed = sl.def.projectileSpeed;
          break;
        }
      }
      const turretLead = prowHitscan
        ? { x: target.body.x, y: target.body.y }
        : this._computeLeadPoint(target, prowLeadSpeed);
      if ((s.ecmJammedTimer || 0) > 0) {
        const jamAng = (s.animPhase || 0) * 3.7;
        const jamDist = Math.min(130, distance * 0.135);
        s.controls.aimWorldX = turretLead.x + Math.cos(jamAng) * jamDist;
        s.controls.aimWorldY = turretLead.y + Math.sin(jamAng) * jamDist;
      } else {
        s.controls.aimWorldX = turretLead.x;
        s.controls.aimWorldY = turretLead.y;
      }

      // Keep bow lined up while charging Railguns / Burst Lasers — still allow paired prow gun to fire!
      if (s.isAnyCharging() && !planetSafe.emergency) {
        this.state = 'RAIL LOCK';
        const leadAngle = prowHitscan
          ? angleToTarget
          : this._computeLeadAngle(target, prowLeadSpeed);
        s.controls.turn = this._steerToward(leadAngle);
        s.controls.thrust = s.def.shipClass === 'Destroyer' ? 0.72 : 0.4;
        s.controls.boost = false;
        s.controls.shield = false;
        s.controls.firePrimary = true;
        s.controls.fireSecondary = false;
        this._updateWarshipShieldPosture(dt, target, distance, allShips, false, false);
        return;
      }

      const threat = this._findIncomingThreat(projectiles, followPlayer);
      const shieldWin = this.skill ? this.skill.shieldWindow : 0.52;
      const boostThresh = this.skill ? this.skill.boostThreshold : 0.65;
      const canShield = s.energy > s.maxEnergy * (this.skill ? this.skill.shieldMinEnergyRatio : 0.2);

      // Determine primary bow weapon lead speed
      let primarySpeed = 690;
      let hasSiphonPrimary = false;
      for (let i = 0; i < s.weapons.length; i++) {
        const sl = s.weapons[i];
        if (sl.def.id === 'siphon_tether' && sl.controlGroup !== 'auto') hasSiphonPrimary = true;
        if (sl.controlGroup === 'primary') {
          if (sl.def.projectileSpeed > 0 && sl.def.projectileSpeed < 5000) {
            primarySpeed = sl.def.projectileSpeed;
          }
          break;
        }
      }
      const effPreferredRange =
        hasSiphonPrimary && target.shieldActive ? Math.min(preferredRange, 385) : preferredRange;

      const bowAimAngle = hasSiphonPrimary ? angleToTarget : this._computeLeadAngle(target, primarySpeed);
      let desiredAngle = bowAimAngle;
      let thrust = 0.45;
      let boost = false;
      let shield = false;
      let firePrimary = false;
      let fireSecondary = false;

      // [1] ESCORT mode: hold protective formation near player (~240-400m), matching cruise speed & defending against nearby threats
      const convoyCenter = !followPlayer && this.role === 'escort' ? this._getConvoyCentroid(convoy) : null;
      if (followPlayer) {
        this.state = 'ESCORT';
        const distToPlayer = HB.Math.dist(s.body.x, s.body.y, followPlayer.body.x, followPlayer.body.y);
        const targetDistToPlayer = HB.Math.dist(target.body.x, target.body.y, followPlayer.body.x, followPlayer.body.y);
        const anchor = this._computeFollowFormationAnchor(followPlayer, allShips);
        const distToAnchor = HB.Math.dist(s.body.x, s.body.y, anchor.x, anchor.y);
        const angleToAnchor = Math.atan2(anchor.y - s.body.y, anchor.x - s.body.x);
        const playerSpd = Math.hypot(followPlayer.body.vx, followPlayer.body.vy);

        if (distToPlayer > 380 || distToAnchor > 180) {
          desiredAngle = angleToAnchor;
          thrust = distToAnchor > 220 ? 1.0 : 0.6;
          if (distToPlayer > 520 && s.energy > s.maxEnergy * 0.45) boost = true;
        } else if (distance <= 880 || targetDistToPlayer <= 950) {
          desiredAngle = bowAimAngle;
          thrust = distToPlayer < 220 ? -0.25 : 0.28;
        } else {
          desiredAngle = followPlayer.body.angle;
          thrust = playerSpd > 60 ? HB.Math.clamp(playerSpd / (s.def.maxCruiseSpeed || 225), 0.35, 1.0) : distToAnchor > 90 ? 0.35 : 0.1;
        }

        if (threat && canShield && threat.timeToHit < shieldWin && !threat.projectile.isInterceptable()) {
          const threatErr = Math.abs(HB.Math.angleDelta(s.body.angle, threat.threatAngle));
          if (threatErr <= s.def.frontArcHalfAngle * 0.92) {
            shield = true;
            this.shieldHoldTimer = 0.18;
          }
        } else if (this.shieldHoldTimer > 0 && canShield) {
          shield = true;
        }
      } else if (convoyCenter && distance > 1050) {
        this.state = 'ESCORT';
        const distToConvoy = HB.Math.dist(s.body.x, s.body.y, convoyCenter.x, convoyCenter.y);
        const angleToConvoy = Math.atan2(convoyCenter.y - s.body.y, convoyCenter.x - s.body.x);
        desiredAngle = distToConvoy > 260 ? angleToConvoy : angleToConvoy + this.orbitDir * 0.7;
        thrust = distToConvoy > 300 ? 0.85 : 0.35;
      } else {
        // Energy management
        if (s.energy < s.maxEnergy * 0.18 && !s.isFiringBeam() && !s.isFiringTether()) {
          this.state = 'RECHARGE';
        } else if (this.state === 'RECHARGE' && s.energy > s.maxEnergy * 0.5) {
          this.state = 'ENGAGE';
        } else if (distance > effPreferredRange + 220) {
          this.state = 'APPROACH';
        } else if (this.state !== 'RECHARGE') {
          this.state = 'ENGAGE';
        }

        // Reactive Q-Shield against heavy incoming fire (dropped while siphoning, except imminent lethal parries!)
        const imminentLethalHit = Boolean(
          threat &&
            !threat.projectile.isInterceptable() &&
            threat.timeToHit < 0.24 &&
            (threat.projectile.weapon.damage || 0) >= 12
        );
        const activeSiphonLeech =
          hasSiphonPrimary &&
          target.shieldActive &&
          distance <= 510 &&
          s.energy < s.maxEnergy * 0.94 &&
          !imminentLethalHit;
        if (!activeSiphonLeech && threat && canShield && threat.timeToHit < shieldWin && !threat.projectile.isInterceptable()) {
          const threatErr = Math.abs(HB.Math.angleDelta(s.body.angle, threat.threatAngle));
          if (threatErr <= s.def.frontArcHalfAngle * 0.92) {
            shield = true;
            this.shieldHoldTimer = 0.18;
            this.state = 'DEFEND';
          }
        } else if (!activeSiphonLeech && this.shieldHoldTimer > 0 && canShield) {
          shield = true;
        }

        if (s.canTriggerRepair && s.canTriggerRepair() && (s.getOfflineMountCount() >= 1 || s.engineDamage >= 0.45)) {
          s.triggerRepair(null, null, null);
        }

        // Corvette / Destroyer prow-hunter positioning: weave-orbit inside prow arc while keeping guns bearing!
        const isDestHull = s.def.shipClass === 'Destroyer';
        if (this.state === 'RECHARGE') {
          desiredAngle = angleToTarget;
          thrust = distance < 340 ? -0.55 : 0.25;
        } else if (this.state === 'APPROACH') {
          desiredAngle = angleToTarget + this.orbitDir * 0.14;
          thrust = 1.0;
          if (distance > effPreferredRange + 300 && s.boostFuel > 45) boost = true;
        } else {
          // Gentle weave-offset inside twin 78° prow cone so Destroyer stays mobile & dodges incoming fire without losing bow guns
          const weaveOffset = isDestHull ? this.orbitDir * 0.34 : 0;
          desiredAngle = HB.Math.normalizeAngle(bowAimAngle + weaveOffset);

          // Rotate a fresh flank shield ONLY when Fore shield is DOWN and primary guns are reloading (never turn away while loaded!)
          let primaryReadyNow = false;
          for (let wi = 0; wi < s.weapons.length; wi++) {
            if (s.weapons[wi].controlGroup === 'primary' && this._isSlotReady(wi, 0)) {
              primaryReadyNow = true;
              break;
            }
          }
          const foreShieldDown = Boolean(s.hasQuadShields && !s.isShieldUpOnArc('front'));
          const leftShieldRatio = s.hasQuadShields ? s.getQuadShieldRatio('left') : 0;
          const rightShieldRatio = s.hasQuadShields ? s.getQuadShieldRatio('right') : 0;
          const bestFlankShield = Math.max(leftShieldRatio, rightShieldRatio);

          if (foreShieldDown && bestFlankShield > 0.25 && (!isDestHull || !primaryReadyNow)) {
            const flankSign = leftShieldRatio >= rightShieldRatio ? 1 : -1;
            desiredAngle = HB.Math.normalizeAngle(angleToTarget + flankSign * (isDestHull ? 0.92 : 1.12));
          } else if (s.hasDirectionalArmor && s.armor) {
            let bowOnline = false;
            for (let wi = 0; wi < s.weapons.length; wi++) {
              if (s.weapons[wi].armorArc === 'front' && !s.weapons[wi].offline) {
                bowOnline = true;
                break;
              }
            }
            const bestFlankArmor = Math.max(s.armor.left || 0, s.armor.right || 0);
            if ((!bowOnline || (s.armor.front <= 0 && !s.isShieldUpOnArc('front'))) && bestFlankArmor > 15 && !primaryReadyNow) {
              const flankSign = (s.armor.left || 0) >= (s.armor.right || 0) ? 1 : -1;
              desiredAngle = HB.Math.normalizeAngle(angleToTarget + flankSign * 1.05);
            }
          }
          // Newtonian drift compensation: reserve lateral-cancelling intercept burn for >1.45x range so prow guns keep bearing in combat!
          const rvx = s.body.vx - (target.body.vx || 0);
          const rvy = s.body.vy - (target.body.vy || 0);
          const invD = distance > 1 ? 1 / distance : 0;
          const radSpd = (rvx * dx + rvy * dy) * invD; // + closing, - drifting away
          if (distance > effPreferredRange * 1.45 && radSpd < 15) {
            const wantSpd = (s.def.maxCruiseSpeed || 200) * 0.92;
            const rX = dx * invD;
            const rY = dy * invD;
            const perpX = -rY;
            const perpY = rX;
            const latSpd = rvx * perpX + rvy * perpY;
            const bvx = rX * wantSpd - perpX * HB.Math.clamp(latSpd * 0.65, -wantSpd * 0.72, wantSpd * 0.72);
            const bvy = rY * wantSpd - perpY * HB.Math.clamp(latSpd * 0.65, -wantSpd * 0.72, wantSpd * 0.72);
            if (Math.hypot(bvx, bvy) > 12) {
              desiredAngle = Math.atan2(bvy, bvx);
            }
            thrust = 1.0;
            if (s.boostFuel > 40) boost = true;
          } else if (distance < effPreferredRange * 0.58) {
            thrust = radSpd > 25 ? -0.85 : isDestHull ? 0.35 : -0.45;
            if (isDestHull && radSpd <= 25) {
              desiredAngle = HB.Math.normalizeAngle(angleToTarget + this.orbitDir * 0.72);
            }
          } else if (distance > effPreferredRange * 1.08) {
            thrust = 0.95;
            if (distance > effPreferredRange * 1.28 && radSpd < 0 && s.boostFuel > 45) boost = true;
          } else {
            thrust = radSpd > 55 ? -0.55 : radSpd < -25 ? 0.90 : isDestHull ? 0.55 : 0.32;
          }
        }
      }

      // Smooth obstacle avoidance steering around asteroids & Starbase
      const avoid = this._computeObstacleAvoidance(asteroids, starbase);
      const avoidMag = Math.hypot(avoid.x, avoid.y);
      if (avoidMag > 0.12) {
        const avoidAngle = Math.atan2(avoid.y, avoid.x);
        const blend = HB.Math.clamp(avoidMag * 0.62, 0.22, 0.88);
        desiredAngle = HB.Math.normalizeAngle(
          desiredAngle + HB.Math.angleDelta(desiredAngle, avoidAngle) * blend
        );
        thrust = Math.max(thrust, 0.55);
      }

      // Blend gentle ally separation if operating in a multi-ship fleet
      const sep = this._computeAllySeparation(allShips);
      if (Math.hypot(sep.x, sep.y) > 0.15) {
        const sepAngle = Math.atan2(sep.y, sep.x);
        desiredAngle = HB.Math.normalizeAngle(
          desiredAngle + HB.Math.angleDelta(desiredAngle, sepAngle) * 0.3
        );
      }

      // Planetary Orbital Flight Safety: smooth orbital climb whenever dipping below safe altitude
      if (planetSafe.active) {
        const blend = planetSafe.emergency
          ? 0.96
          : HB.Math.clamp(0.45 + planetSafe.urgency * 0.55, 0.45, 0.94);
        desiredAngle = HB.Math.normalizeAngle(
          desiredAngle + HB.Math.angleDelta(desiredAngle, planetSafe.climbAngle) * blend
        );
        thrust = Math.max(thrust, planetSafe.emergency ? 1.0 : 0.85);
        if (planetSafe.forceBoost) boost = true;
        if (planetSafe.emergency) this.state = 'ORBIT CLIMB';
      }

      // Submarine Cloak Field steering: orbit cleanly for ~1.25s to break lock, then turn in for a +40% ambush volley!
      const cloakElapsed = (s.cloakMaxDuration || 6.5) - (s.cloakTimer || 0);
      if (s.cloaked && !planetSafe.emergency) {
        this.state = 'STEALTH FLANK';
        const safeStandOff = Math.max(430, (s.body.radius || 120) + (target.body.radius || 100) + 140);
        if (cloakElapsed < 1.15 || distance < safeStandOff * 0.85) {
          const tangentAngle = HB.Math.normalizeAngle(
            angleToTarget + this.orbitDir * (distance < safeStandOff ? 1.65 : 0.95)
          );
          desiredAngle = tangentAngle;
          thrust = 1.0;
          if (s.boostFuel > 35) boost = true;
        } else {
          desiredAngle = prowHitscan ? angleToTarget : this._computeLeadAngle(target, prowLeadSpeed);
          thrust = distance > safeStandOff + 140 ? 0.9 : 0.5;
        }
      }

      // Evaluate firing for 'primary' (LMB Knockout) and 'secondary' (RMB Tactical / Cloak Field) independently
      if (this.state !== 'RECHARGE' && this.state !== 'ESCORT') {
        const angleFromTargetToUs = Math.atan2(s.body.y - target.body.y, s.body.x - target.body.x);
        const onEnemyStern = Math.abs(HB.Math.angleDelta(target.body.angle, angleFromTargetToUs)) > 2.1;
        let primaryLoadedForAmbush = false;
        for (let pi = 0; pi < s.weapons.length; pi++) {
          if (s.weapons[pi].controlGroup === 'primary' && this._isSlotReady(pi, 0)) {
            primaryLoadedForAmbush = true;
            break;
          }
        }
        const readyToAmbush =
          !s.cloaked ||
          (cloakElapsed >= 1.08 && primaryLoadedForAmbush && (onEnemyStern || cloakElapsed >= 1.35 || (s.cloakTimer || 0) <= 1.3));

        for (let i = 0; i < s.weapons.length; i++) {
          const sl = s.weapons[i];
          if (sl.controlGroup === 'auto' || sl.controlGroup === 'steady' || sl.controlGroup === 'secondary_bank') continue;
          const w = sl.def;

          if (w.fireMode === 'cloak' || w.isCloak) {
            if (!s.cloaked && (sl.cooldownTimer || 0) <= 0 && !sl.offline) {
              let nearestHostileDist = distance;
              let closeHostiles = 0;
              let ecmThreat = false;
              if (Array.isArray(allShips)) {
                for (let hi = 0; hi < allShips.length; hi++) {
                  const h = allShips[hi];
                  if (!h || !h.alive || h === s) continue;
                  const hostile =
                    HB.Factions && typeof HB.Factions.areTeamsHostile === 'function'
                      ? HB.Factions.areTeamsHostile(s.team, h.team, s._diplomacy)
                      : h.team !== s.team;
                  if (!hostile) continue;
                  const hd = HB.Math.dist(s.body.x, s.body.y, h.body.x, h.body.y);
                  if (hd < nearestHostileDist) nearestHostileDist = hd;
                  if (hd <= 640) closeHostiles++;
                  if (
                    hd <= 840 &&
                    Array.isArray(h.weapons) &&
                    h.weapons.some((hw) => hw && hw.def && hw.def.isEcm && !hw.offline)
                  ) {
                    ecmThreat = true;
                  }
                }
              }

              let inboundHoming = false;
              let inboundHeavyHoming = false;
              let inboundDirect = false;
              if (Array.isArray(projectiles)) {
                for (let pi = 0; pi < projectiles.length; pi++) {
                  const pr = projectiles[pi];
                  if (!pr || !pr.alive || pr.team === s.team || !pr.weapon) continue;
                  const pdx = s.body.x - pr.x;
                  const pdy = s.body.y - pr.y;
                  const pd = Math.hypot(pdx, pdy);
                  if (pr.weapon.homingTurnRate > 0) {
                    if (pd <= 440) {
                      inboundHoming = true;
                      if ((pr.weapon.damage || 0) >= 45) inboundHeavyHoming = true;
                    }
                  } else if (pd <= 290) {
                    const pspd = Math.hypot(pr.vx || 0, pr.vy || 0);
                    if (pspd > 40) {
                      const closing = ((pr.vx || 0) * pdx + (pr.vy || 0) * pdy) / Math.max(1, pd * pspd);
                      if (closing > 0.72) inboundDirect = true;
                    }
                  }
                }
              }

              const safeDistance = nearestHostileDist >= 400 && !inboundDirect;
              const safeMulti = closeHostiles <= 1;
              const frontShieldDown =
                s.hasQuadShields &&
                !s.isShieldUpOnArc('front') &&
                nearestHostileDist >= 440 &&
                safeMulti &&
                !inboundDirect;
              const ambushReady =
                primaryLoadedForAmbush &&
                safeDistance &&
                safeMulti &&
                !ecmThreat &&
                distance >= 460 &&
                distance <= 880 &&
                (s.hull / Math.max(1, s.maxHull)) > 0.42;
              const dodgeHoming =
                (inboundHeavyHoming && nearestHostileDist >= 260 && !inboundDirect) ||
                (inboundHoming && safeDistance && safeMulti);

              if (dodgeHoming || frontShieldDown || ambushReady) {
                fireSecondary = true;
              }
            }
            continue;
          }

          if (sl.controlGroup === 'primary' && !readyToAmbush) continue;

          const maxR = (w.range || 600) + target.body.radius;
          if (distance > maxR * 0.94) continue;
          if (!this._isSlotReady(i, s.maxEnergy * 0.12)) continue;

          if (!clearLOS && (w.fireMode === 'tether' || w.fireMode === 'beam' || w.fireMode === 'flash_lance')) {
            continue;
          }

          const mountPos = s.getMountWorldPos(sl);
          const targetShieldUp =
            typeof target.isShieldUpFacingPoint === 'function'
              ? target.isShieldUpFacingPoint(mountPos.x, mountPos.y)
              : Boolean(target.shieldActive);
          // Hold Ion or Breacher Pod if target's facing shield is UP; hold Shield Disruptor if facing shield is DOWN
          if ((w.isIon || w.isBreacher) && targetShieldUp) {
            continue;
          }
          if (w.isShieldDisruptor && !targetShieldUp) {
            continue;
          }

          const aimPt =
            w.fireMode === 'projectile' && w.projectileSpeed < 5000
              ? this._computeLeadPoint(target, w.projectileSpeed)
              : { x: target.body.x, y: target.body.y };
          const wantedAngle = Math.atan2(aimPt.y - mountPos.y, aimPt.x - mountPos.x);
          const aimErr = Math.abs(HB.Math.angleDelta(sl.worldAimAngle, wantedAngle));
          const tol =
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
                      : 0.24;

          const wantedLocal = HB.Math.angleDelta(s.body.angle, wantedAngle);
          const inFixedArc = Boolean(
            w.fixedPodLaunch &&
              s.isLocalAngleInMountArc(sl.mount, wantedLocal, 0.12)
          );
          if (inFixedArc || aimErr <= tol) {
            if (sl.controlGroup === 'primary') firePrimary = true;
            else if (sl.controlGroup === 'secondary') fireSecondary = true;
          }
        }
      }

      // Rational [Q] 3-State Power Shift for Corvette
      const corvBroadsideAngle = Math.abs(HB.Math.angleDelta(s.body.angle, angleToTarget)) > 0.72;
      this._updateWarshipShieldPosture(dt, target, distance, allShips, false, corvBroadsideAngle);

      s.controls.markedTarget = target;
      s.controls.turn = this._steerToward(desiredAngle);
      s.controls.thrust = thrust;
      s.controls.boost = boost;
      s.controls.shield = s.shieldMode !== 'off';
      s.controls.firePrimary = firePrimary;
      s.controls.fireSecondary = fireSecondary;
      if (s.usesSecondaryCapacitor) {
        if (s.cloaked) {
          s.controls.fireSecondaryBank = false;
          s.controls.secondaryAimWorldX = null;
          s.controls.secondaryAimWorldY = null;
        } else {
          this._updateSecondaryBankAI(target, distance, allShips, projectiles, clearLOS);
        }
      }
    }

    /**
     * SFB Naval Broadside 6x Frigate AI:
     * - Orbits at ~78° broadside bearing to bring active Port/Starboard LMB broadside + Fore Steady turret on target.
     * - Scores Port vs. Starboard by (shieldRatio*1.1 + armorRatio*0.7 + bankReady*0.8) and flips sides smoothly
     *   when its broadside reloads or its facing shield goes DOWN, locked by a 2.5s flipCommitTimer to prevent shimmying.
     */
    _updateFrigate(dt, target, allShips, projectiles, asteroids, convoy, planets, fleetCtx) {
      const s = this.ship;
      const isCruiser = s.def.shipClass === 'Cruiser';
      const dx = target.body.x - s.body.x;
      const dy = target.body.y - s.body.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const angleToTarget = Math.atan2(dy, dx);
      const preferredRange = this._getPreferredRange();
      const clearLOS = this._hasClearLOS(target, asteroids, planets);
      const starbase = convoy ? convoy.starbase : null;
      const planetSafe = this._computePlanetSafety(planets);
      const followPlayer =
        this._isAlliedCombatShip(fleetCtx) &&
        (fleetCtx.fleetOrder === 'escort' || fleetCtx.fleetOrder === 'follow')
          ? fleetCtx.player
          : null;

      this.flipCommitTimer = Math.max(0, (this.flipCommitTimer || 0) - dt);

      // Pick dominant lead speed from manual LMB primary turret for aim convergence
      // (Hitscan flash_lance & beam primaries aim directly at target center instead of leading at 760 u/s!)
      let leadSpeed = 760;
      let primaryIsHitscan = false;
      for (let i = 0; i < s.weapons.length; i++) {
        const sl = s.weapons[i];
        if (sl.controlGroup !== 'primary') continue;
        if (
          sl.def.fireMode === 'flash_lance' ||
          sl.def.fireMode === 'beam' ||
          sl.def.projectileSpeed >= 5000
        ) {
          primaryIsHitscan = true;
          break;
        }
        if (sl.def.projectileSpeed > 0) {
          leadSpeed = sl.def.projectileSpeed;
          break;
        }
      }
      const aimPt = primaryIsHitscan
        ? { x: target.body.x, y: target.body.y }
        : this._computeLeadPoint(target, leadSpeed);
      if ((s.ecmJammedTimer || 0) > 0) {
        const jamAng = (s.animPhase || 0) * 3.7;
        const jamDist = Math.min(135, distance * 0.135);
        s.controls.aimWorldX = aimPt.x + Math.cos(jamAng) * jamDist;
        s.controls.aimWorldY = aimPt.y + Math.sin(jamAng) * jamDist;
      } else {
        s.controls.aimWorldX = aimPt.x;
        s.controls.aimWorldY = aimPt.y;
      }
      s.controls.markedTarget = target;

      if (s.canTriggerRepair && s.canTriggerRepair() && (s.getOfflineMountCount() >= 1 || s.engineDamage >= 0.4)) {
        s.triggerRepair(null, null, null);
      }

      // Score Port (-1) vs Starboard (+1) by 4-Quadrant Shield + Armor + Independent Broadside Ready state
      const portBroad = s.weapons.find((w) => w.mount && w.mount.id === 'broad_port');
      const stbdBroad = s.weapons.find((w) => w.mount && w.mount.id === 'broad_stbd');
      const portReady = Boolean(portBroad && s.isSlotReadyToFire && s.isSlotReadyToFire(portBroad));
      const stbdReady = Boolean(stbdBroad && s.isSlotReadyToFire && s.isSlotReadyToFire(stbdBroad));

      const sideScore = (sideSign) => {
        const arcKey = sideSign < 0 ? 'left' : 'right';
        const broad = sideSign < 0 ? portBroad : stbdBroad;
        const ready = sideSign < 0 ? portReady : stbdReady;
        const shRatio = s.hasQuadShields ? s.getQuadShieldRatio(arcKey) : 0.7;
        const shDown = s.hasQuadShields && !s.isShieldUpOnArc(arcKey);
        const armRatio =
          s.hasDirectionalArmor && s.armor
            ? (s.armor[arcKey] || 0) / Math.max(1, arcKey === 'left' ? s.armor.maxLeft : s.armor.maxRight)
            : 1.0;
        const offline = Boolean(broad && broad.offline);
        return (
          shRatio * 1.1 +
          armRatio * 0.7 +
          (ready ? 0.8 : 0) -
          (shDown ? 0.65 : 0) -
          (offline ? 0.9 : 0)
        );
      };

      const curSide = this.broadsideSide < 0 ? -1 : 1;
      const oppSide = -curSide;
      const curScore = sideScore(curSide);
      const oppScore = sideScore(oppSide);
      const activeBroadSlot = curSide < 0 ? portBroad : stbdBroad;
      const oppBroadSlot = oppSide < 0 ? portBroad : stbdBroad;
      const activeOnLongCd = Boolean(
        activeBroadSlot &&
          !activeBroadSlot.charge &&
          ((activeBroadSlot.cooldownTimer || 0) > 1.2 || activeBroadSlot.offline)
      );
      const oppReady = oppSide < 0 ? portReady : stbdReady;

      // Flip broadside cleanly when active side just fired (opposite loaded) OR facing shield/armor is decisively worse
      if (this.flipCommitTimer <= 0) {
        if ((activeOnLongCd && oppReady && oppScore >= curScore - 0.15) || oppScore > curScore + 0.45) {
          this.broadsideSide = oppSide;
          this.flipCommitTimer = isCruiser ? 3.4 : 2.5;
        }
      }

      const activeBroadReady = this.broadsideSide < 0 ? portReady : stbdReady;
      // Crisp naval broadside orbit (~78° = 1.36 rad) when presenting broadside; slightly tighter (~52°) when closing
      const broadsideOffset = activeBroadReady ? 1.36 : 1.05;

      let desiredAngle = HB.Math.normalizeAngle(angleToTarget - this.broadsideSide * broadsideOffset);
      let thrust = 0.38;
      let boost = false;
      let firePrimary = false;
      let fireSecondary = false;

      // [1] ESCORT order holds protective formation near player (~240-400m) while defending against nearby threats
      const convoyCenter = !followPlayer && this.role === 'escort' ? this._getConvoyCentroid(convoy) : null;
      if (followPlayer) {
        this.state = 'ESCORT';
        const distToPlayer = HB.Math.dist(s.body.x, s.body.y, followPlayer.body.x, followPlayer.body.y);
        const distTargetToPlayer = HB.Math.dist(
          target.body.x,
          target.body.y,
          followPlayer.body.x,
          followPlayer.body.y
        );
        const anchor = this._computeFollowFormationAnchor(followPlayer, allShips);
        const distToAnchor = HB.Math.dist(s.body.x, s.body.y, anchor.x, anchor.y);
        const angleToAnchor = Math.atan2(anchor.y - s.body.y, anchor.x - s.body.x);
        const playerSpeed = followPlayer.body.getSpeed();
        const matchCruise = HB.Math.clamp(playerSpeed / Math.max(1, s.def.maxCruiseSpeed), 0.14, 1.0);

        const followClear = Math.max(followPlayer.body.radius, (followPlayer.def && followPlayer.def.shieldRadius) || 0) + s.body.radius;
        if (distToPlayer > followClear + 320 || distToAnchor > 220) {
          desiredAngle = angleToAnchor;
          thrust = distToAnchor > 240 ? 0.96 : Math.max(0.48, matchCruise);
          if (distToPlayer > followClear + 460 && s.boostFuel > 45) boost = true;
        } else if (distTargetToPlayer <= 950 || distance <= 880) {
          this.state = 'DEFEND';
          desiredAngle = HB.Math.normalizeAngle(angleToTarget - this.broadsideSide * broadsideOffset);
          thrust = distToPlayer < followClear + 115 ? -0.18 : Math.max(0.24, matchCruise * 0.55);
        } else {
          desiredAngle = distToAnchor > 105 ? angleToAnchor : followPlayer.body.angle;
          thrust = distToAnchor > 105 ? Math.max(0.4, matchCruise) : matchCruise;
        }
      } else if (convoyCenter && distance > 1250) {
        this.state = 'ESCORT';
        const distToConvoy = HB.Math.dist(s.body.x, s.body.y, convoyCenter.x, convoyCenter.y);
        const angleToConvoy = Math.atan2(convoyCenter.y - s.body.y, convoyCenter.x - s.body.x);
        desiredAngle = distToConvoy > 340 ? angleToConvoy : angleToConvoy + this.broadsideSide * 0.75;
        thrust = distToConvoy > 380 ? 0.85 : 0.3;
      } else {
        const targetSpeed = target && target.body ? target.body.getSpeed() : 120;
        const targetTurtling = Boolean(
          target &&
            target.hasQuadShields &&
            (target.shieldMode === 'high_shields' || (targetSpeed < 42 && distance < 950))
        );
        const targetIsCruiser = Boolean(target && target.def && target.def.shipClass === 'Cruiser');
        const targetShd = (target && target.def && (target.def.shieldRadius || target.body.radius)) || 40;
        const ownShd = (s.def && (s.def.shieldRadius || s.body.radius)) || 40;
        const standoffPad = isCruiser
          ? Math.max(460, ownShd + targetShd * 0.72)
          : targetIsCruiser
            ? targetShd + ownShd * 0.5
            : Math.max(0, (ownShd + targetShd) * 0.45);
        const standoffMin = (targetTurtling ? 420 : Math.max(420, preferredRange * 0.68)) + standoffPad;
        const standoffMax = (targetTurtling ? 620 : Math.max(620, preferredRange * 0.96)) + standoffPad;

        // Relative velocity along target line-of-sight (+ closing, - drifting outward)
        const rvx = s.body.vx - (target.body.vx || 0);
        const rvy = s.body.vy - (target.body.vy || 0);
        const invD = distance > 1 ? 1 / distance : 0;
        const rX = dx * invD;
        const rY = dy * invD;
        const radSpd = rvx * rX + rvy * rY;
        const predDist = distance - radSpd * 1.15;
        const midRange = (standoffMin + standoffMax) * 0.5;
        // Tangential unit vector in broadside orbit direction (perp to LOS)
        const tX = rY * this.broadsideSide;
        const tY = -rX * this.broadsideSide;
        const cruiseSpd = s.def.maxCruiseSpeed || 160;
        const orbitSpd = cruiseSpd * (targetTurtling ? 0.62 : 0.66);
        const radWant = HB.Math.clamp((distance - midRange) * 0.48, -75, cruiseSpd * 0.85);
        const wantVx = (target.body.vx || 0) + tX * orbitSpd + rX * radWant;
        const wantVy = (target.body.vy || 0) + tY * orbitSpd + rY * radWant;
        const errX = wantVx - s.body.vx;
        const errY = wantVy - s.body.vy;
        const fwdErr = errX * Math.cos(s.body.angle) + errY * Math.sin(s.body.angle);

        // Close promptly whenever drifting past standoffMax + 140
        if (distance > standoffMax + 140) {
          this.state = 'APPROACH';
        } else {
          this.state = targetTurtling ? 'FLANK' : 'BROADSIDE';
        }

        if (this.state === 'APPROACH') {
          const primaryRange =
            (activeBroadSlot && activeBroadSlot.def && activeBroadSlot.def.range) || (isCruiser ? 1240 : 950);
          if (activeBroadReady && distance <= primaryRange * 0.94 && distance > standoffMax) {
            // Closing broadside tack: keep advancing at full thrust while unmasking loaded broadside against kiters!
            desiredAngle = HB.Math.normalizeAngle(angleToTarget - this.broadsideSide * 0.92);
            thrust = 1.0;
            if (distance > standoffMax + 160 && radSpd < cruiseSpd * 0.9 && s.boostFuel > 22) {
              boost = true;
            }
          } else {
            const wantSpd = cruiseSpd * 0.98;
            const perpX = -rY;
            const perpY = rX;
            const latSpd = rvx * perpX + rvy * perpY;
            const bvx = rX * wantSpd - perpX * HB.Math.clamp(latSpd * 0.65, -wantSpd * 0.72, wantSpd * 0.72);
            const bvy = rY * wantSpd - perpY * HB.Math.clamp(latSpd * 0.65, -wantSpd * 0.72, wantSpd * 0.72);
            desiredAngle =
              Math.hypot(bvx, bvy) > 12
                ? Math.atan2(bvy, bvx)
                : HB.Math.normalizeAngle(angleToTarget - this.broadsideSide * 0.36);
            thrust = radSpd > cruiseSpd * 0.92 && distance < standoffMax + 300 ? 0.35 : 1.0;
            if (distance > standoffMax + 120 && radSpd < cruiseSpd * 0.95 && s.boostFuel > 20) {
              boost = true;
            }
          }
        } else {
          const inwardBias = HB.Math.clamp((predDist - midRange) / 280, -0.42, 0.62);
          const orbitOff = HB.Math.clamp(broadsideOffset - inwardBias, 0.82, 2.02);
          desiredAngle = HB.Math.normalizeAngle(angleToTarget - this.broadsideSide * orbitOff);
          if (distance < standoffMin) {
            desiredAngle = HB.Math.normalizeAngle(
              angleToTarget - this.broadsideSide * Math.min(2.04, broadsideOffset + 0.45)
            );
            thrust = radSpd > 30 ? -0.45 : HB.Math.clamp(fwdErr / 80, 0.15, 0.68);
          } else if (predDist > standoffMax) {
            desiredAngle = HB.Math.normalizeAngle(
              angleToTarget - this.broadsideSide * (distance > standoffMax + 65 ? 0.62 : 0.88)
            );
            thrust = HB.Math.clamp(fwdErr / 70, 0.25, 0.92);
          } else {
            // Centripetal velocity throttle: keep brisk 62-66% cruise orbit without flinging to 1500m!
            thrust = fwdErr >= 0 ? HB.Math.clamp(fwdErr / 75, 0.18, 0.82) : HB.Math.clamp(fwdErr / 95, -0.55, 0);
          }
        }
      }

      // Smooth obstacle avoidance steering around Giant Monolith asteroids & Starbase
      const avoid = this._computeObstacleAvoidance(asteroids, starbase);
      const avoidMag = Math.hypot(avoid.x, avoid.y);
      if (avoidMag > 0.1) {
        const avoidAngle = Math.atan2(avoid.y, avoid.x);
        const blend = HB.Math.clamp(avoidMag * 0.68, 0.25, 0.9);
        desiredAngle = HB.Math.normalizeAngle(
          desiredAngle + HB.Math.angleDelta(desiredAngle, avoidAngle) * blend
        );
        thrust = Math.max(thrust, 0.62);
      }

      // Gentle ally separation in multi-ship fleets
      const sep = this._computeAllySeparation(allShips);
      if (Math.hypot(sep.x, sep.y) > 0.15) {
        const sepAngle = Math.atan2(sep.y, sep.x);
        desiredAngle = HB.Math.normalizeAngle(
          desiredAngle + HB.Math.angleDelta(desiredAngle, sepAngle) * 0.28
        );
      }

      // Planetary Orbital Flight Safety: smooth orbital climb whenever dipping below safe altitude
      if (planetSafe.active) {
        const blend = planetSafe.emergency
          ? 0.96
          : HB.Math.clamp(0.48 + planetSafe.urgency * 0.52, 0.48, 0.95);
        desiredAngle = HB.Math.normalizeAngle(
          desiredAngle + HB.Math.angleDelta(desiredAngle, planetSafe.climbAngle) * blend
        );
        thrust = Math.max(thrust, planetSafe.emergency ? 1.0 : 0.88);
        if (planetSafe.forceBoost) boost = true;
        if (planetSafe.emergency) this.state = 'ORBIT CLIMB';
      }

      // Evaluate 'primary' (broadside knockout) and 'secondary' (dorsal tactical) independently
      if (this.state !== 'ESCORT') {
        for (let i = 0; i < s.weapons.length; i++) {
          const sl = s.weapons[i];
          if (sl.controlGroup === 'auto' || sl.controlGroup === 'steady' || sl.controlGroup === 'secondary_bank') continue;
          const w = sl.def;
          const maxR = (w.range || 680) + target.body.radius;
          if (distance > maxR * 0.96) continue;
          if (!this._isSlotReady(i, 0)) continue;

          if (w.fireMode === 'decoy' || w.isDecoy) {
            const pullR = w.decoyPullRadius || 920;
            let inboundOrdnance = false;
            if (Array.isArray(projectiles)) {
              for (let pi = 0; pi < projectiles.length; pi++) {
                const pr = projectiles[pi];
                if (!pr || !pr.alive || pr.team === s.team || !pr.weapon || !(pr.weapon.homingTurnRate > 0)) continue;
                if (HB.Math.dist(s.body.x, s.body.y, pr.x, pr.y) <= pullR * 0.92) {
                  inboundOrdnance = true;
                  break;
                }
              }
            }
            const cloakedNear = Boolean(target && target.cloaked && distance <= (w.decoyRevealRadius || 820));
            const lowShieldPressure = Boolean(s.shields && distance <= 760 && (s.hull / Math.max(1, s.maxHull)) < 0.85);
            if (inboundOrdnance || cloakedNear || lowShieldPressure) {
              if (sl.controlGroup === 'secondary') fireSecondary = true;
              else firePrimary = true;
            }
            continue;
          }

          if (w.fireMode === 'tractor' || w.isTractor) {
            if (!target.cloaked && clearLOS && distance <= (w.range || 760) * 0.96) {
              const mountPos = s.getMountWorldPos(sl);
              const wantedAngle = Math.atan2(target.body.y - mountPos.y, target.body.x - mountPos.x);
              const aimErr = Math.abs(HB.Math.angleDelta(sl.worldAimAngle, wantedAngle));
              if (aimErr <= 0.55) {
                if (sl.controlGroup === 'secondary') fireSecondary = true;
                else firePrimary = true;
              }
            }
            continue;
          }

          if (w.fireMode === 'ppd' || w.isPpd) {
            const minR = (w.ppdMinRange || 650) + 40;
            const maxR = (w.ppdMaxRange || 2550) * 0.96;
            const edgeDist = Math.max(0, distance - (s.body.radius || 0) - (target.body.radius || 0));
            if (!target.cloaked && clearLOS && edgeDist >= minR && edgeDist <= maxR) {
              const mountPos = s.getMountWorldPos(sl);
              const wantedAngle = Math.atan2(target.body.y - mountPos.y, target.body.x - mountPos.x);
              const aimErr = Math.abs(HB.Math.angleDelta(sl.worldAimAngle, wantedAngle));
              if (aimErr <= 0.52) {
                if (sl.controlGroup === 'secondary') fireSecondary = true;
                else firePrimary = true;
              }
            }
            continue;
          }

          if (w.fireMode === 'spinal_siege' || w.isSpinalSiege) {
            if (!target.cloaked && distance <= (w.range || 3400) * 0.94) {
              const wantedAngle = Math.atan2(target.body.y - s.body.y, target.body.x - s.body.x);
              const bowErr = Math.abs(HB.Math.angleDelta(s.body.angle, wantedAngle));
              if (bowErr <= 0.24) {
                if (sl.controlGroup === 'secondary') fireSecondary = true;
                else firePrimary = true;
              }
            }
            continue;
          }

          if (w.isMacrossSwarm) {
            if (!target.cloaked && distance <= (w.range || 2850) * 0.94) {
              if (sl.controlGroup === 'secondary') fireSecondary = true;
              else firePrimary = true;
            }
            continue;
          }

          if (w.isPlasmaTorpedo && distance > Math.min(2150, (w.range || 2750) * 0.80)) {
            continue;
          }

          if (!clearLOS && (w.fireMode === 'tether' || w.fireMode === 'beam' || w.fireMode === 'flash_lance')) {
            continue;
          }

          const mountPos = s.getMountWorldPos(sl);
          const targetShieldUp =
            typeof target.isShieldUpFacingPoint === 'function'
              ? target.isShieldUpFacingPoint(mountPos.x, mountPos.y)
              : Boolean(target.shieldActive);
          // Hold Ion or Breacher Pod if target's facing shield is UP; hold Shield Disruptor if facing shield is DOWN
          if ((w.isIon || w.isBreacher) && targetShieldUp) {
            continue;
          }
          if (w.isShieldDisruptor && !targetShieldUp) {
            continue;
          }

          const shotPt =
            (w.fireMode === 'projectile' || w.fireMode === 'rotary') && w.projectileSpeed < 5000
              ? this._computeLeadPoint(target, w.projectileSpeed)
              : { x: target.body.x, y: target.body.y };
          const wantedAngle = Math.atan2(shotPt.y - mountPos.y, shotPt.x - mountPos.x);
          const aimErr = Math.abs(HB.Math.angleDelta(sl.worldAimAngle, wantedAngle));
          const tol =
            w.fireMode === 'tether'
              ? 0.56
              : w.fireMode === 'cone'
                ? 0.62
                : w.fireMode === 'arc'
                  ? 0.52
                  : w.fireMode === 'flash_lance' ||
                      w.id === 'railgun' ||
                      w.id === 'mass_driver' ||
                      w.id === 'heavy_lance'
                    ? 0.185
                    : w.fireMode === 'beam'
                      ? 0.19
                      : w.fireMode === 'rotary' || w.id === 'flak_cannon' || w.id === 'mlrs_barrage'
                        ? 0.28
                        : 0.24;

          const wantedLocal = HB.Math.angleDelta(s.body.angle, wantedAngle);
          const inFixedArc = Boolean(
            w.fixedPodLaunch &&
              s.isLocalAngleInMountArc(sl.mount, wantedLocal, 0.12)
          );
          if (inFixedArc || aimErr <= tol) {
            if (sl.controlGroup === 'primary') firePrimary = true;
            else if (sl.controlGroup === 'secondary') fireSecondary = true;
          }
        }
      }

      // Rational [Q] 3-State Power Shift for Frigate
      const frigBroadsidePose = this.state === 'BROADSIDE';
      this._updateWarshipShieldPosture(dt, target, distance, allShips, false, frigBroadsidePose);

      s.controls.turn = this._steerToward(desiredAngle);
      s.controls.thrust = thrust;
      s.controls.boost = boost;
      s.controls.shield = s.shieldMode !== 'off';
      s.controls.firePrimary = firePrimary;
      s.controls.fireSecondary = fireSecondary;

      if (s.usesSecondaryCapacitor) {
        this._updateSecondaryBankAI(target, distance, allShips, projectiles, clearLOS);
      }
    }

    /**
     * AI Secondary Capacitor Bank manager for Frigates & Cruisers:
     * Priority 1: Intercept incoming hostile torpedoes/missiles and close Fighters/Bombers.
     * Priority 2: Suppress enemy warship shields/armor while keeping a capacitor reserve if target carries ordnance.
     */
    _updateSecondaryBankAI(target, distance, allShips, projectiles, clearLOS) {
      const s = this.ship;
      s.controls.fireSecondaryBank = false;
      s.controls.secondaryAimWorldX = null;
      s.controls.secondaryAimWorldY = null;

      if (!s.usesSecondaryCapacitor) return;
      const bankDef = typeof s.getSecondaryBankWeaponDef === 'function' ? s.getSecondaryBankWeaponDef() : null;
      if (!bankDef) return;

      const bankSlots = [];
      for (let i = 0; i < s.weapons.length; i++) {
        const sl = s.weapons[i];
        if (sl && sl.controlGroup === 'secondary_bank' && !sl.offline && (sl.ionFriedTimer || 0) <= 0) {
          bankSlots.push(sl);
        }
      }
      if (bankSlots.length === 0) return;

      const cap = s.secCap || 0;
      const isContinuous = (bankDef.secCapMode || 'tap') === 'continuous';
      const minShotCap = isContinuous ? 12 : Math.max(10, bankDef.secCapCost || 20);
      if (s.secCapLocked || cap < minShotCap) {
        this._secCapCharging = true;
      }

      const isInSecBankArc = (wx, wy) => {
        for (let i = 0; i < bankSlots.length; i++) {
          const sl = bankSlots[i];
          const m = sl.mount;
          if (!m || (m.arcWidth || Math.PI * 2) >= Math.PI * 1.95) return true;
          const mPos = s.getMountWorldPos(sl);
          const worldAng = Math.atan2(wy - mPos.y, wx - mPos.x);
          const localAng = HB.Math.angleDelta(s.body.angle, worldAng);
          const rel = HB.Math.angleDelta(m.arcCenter || 0, localAng);
          if (Math.abs(rel) <= (m.arcWidth || Math.PI) * 0.5 + 0.14) return true;
        }
        return false;
      };

      const secRangeMult = (s.def && s.def.secondaryRangeMult) || 1.0;
      const maxRange = (bankDef.range || 680) * secRangeMult;

      // Priority 1: Hostile interceptable ordnance or strike craft inside bank range & arc
      let bestThreat = null;
      let bestScore = -1;

      if (Array.isArray(projectiles)) {
        for (let i = 0; i < projectiles.length; i++) {
          const p = projectiles[i];
          if (!p || !p.alive || p.team === s.team) continue;
          if (typeof p.isInterceptable !== 'function' || !p.isInterceptable()) continue;
          const d = HB.Math.dist(s.body.x, s.body.y, p.x, p.y);
          if (d > maxRange * 0.98) continue;
          if (!isInSecBankArc(p.x, p.y)) continue;
          const closing =
            (p.vx * (s.body.x - p.x) + p.vy * (s.body.y - p.y)) / Math.max(1, d);
          if (closing < -40) continue; // Ignore ordnance flying away
          const dmg = (p.weapon && p.weapon.damage) || 24;
          const score = 150 + dmg * 1.4 + (1 - d / maxRange) * 120 + (closing > 30 ? 80 : 0);
          if (score > bestScore) {
            bestScore = score;
            bestThreat = { x: p.x, y: p.y, vx: p.vx || 0, vy: p.vy || 0, dist: d, isOrdnance: true };
          }
        }
      }

      if (!bestThreat && Array.isArray(allShips)) {
        for (let i = 0; i < allShips.length; i++) {
          const e = allShips[i];
          if (!e || !e.alive || e.team === s.team || e.cloaked) continue;
          const cls = e.def && e.def.shipClass;
          if (cls !== 'Fighter' && cls !== 'Bomber') continue;
          const d = HB.Math.dist(s.body.x, s.body.y, e.body.x, e.body.y);
          if (d > maxRange * 0.94) continue;
          if (!isInSecBankArc(e.body.x, e.body.y)) continue;
          const score = (cls === 'Bomber' ? 95 : 70) + (1 - d / maxRange) * 60;
          if (score > bestScore) {
            bestScore = score;
            bestThreat = { x: e.body.x, y: e.body.y, vx: e.body.vx || 0, vy: e.body.vy || 0, dist: d, isOrdnance: false };
          }
        }
      }

      if (bestThreat) {
        // Keep tracking the threat while recharging so turrets stay pre-slewed and open fire the instant cap is ready
        s.controls.secondaryAimWorldX = bestThreat.x;
        s.controls.secondaryAimWorldY = bestThreat.y;
        const resumeCap = bestThreat.isOrdnance
          ? Math.max(minShotCap, isContinuous ? 34 : (bankDef.secCapCost || 20))
          : Math.max(minShotCap, isContinuous ? 56 : Math.min(60, (bankDef.secCapCost || 20) * 2));
        if (s.secCapLocked) return;
        if (this._secCapCharging) {
          if (cap < resumeCap) return;
          this._secCapCharging = false;
        }
        s.controls.fireSecondaryBank = true;
        return;
      }

      // Priority 2: Offensive shield-pin / sustained pressure on primary warship target (when inside bank arc)
      if (!target || !target.alive || target.cloaked || this.state === 'ESCORT') return;
      if (distance > maxRange * 0.96 + (target.body.radius || 0)) return;
      if (!isInSecBankArc(target.body.x, target.body.y)) return;
      if (!clearLOS && !(bankDef.homingTurnRate > 0)) return;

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
            ? 34
            : 18;
      if (s.secCapLocked || cap < reserve) {
        this._secCapCharging = true;
        return;
      }
      if (this._secCapCharging) {
        const resumeOffense = Math.max(reserve + 24, isContinuous ? 62 : Math.min(60, (bankDef.secCapCost || 20) * 2));
        if (cap < resumeOffense) return;
        this._secCapCharging = false;
      }

      const projSpd = bankDef.fireMode === 'beam' ? 9999 : Math.max(380, bankDef.projectileSpeed || 740);
      const aimPt =
        projSpd > 5000
          ? { x: target.body.x, y: target.body.y }
          : this._computeLeadPoint(target, projSpd);
      s.controls.secondaryAimWorldX = aimPt.x;
      s.controls.secondaryAimWorldY = aimPt.y;
      s.controls.fireSecondaryBank = true;
    }

    /**
     * Rational 3-Phase Slashing Attack-Run AI for Fighters & Strike Bombers against Warships
     * (Corvettes, Frigates, Siege Bastions):
     * - SETUP: Loops wide to a staggered flank/rear bearing at full cruise, recharging Reactor & Strike Bay.
     * - STRIKE: Slashes in at full throttle (never reverse-hovering!), unleashes Nose Gun + Strike Bay / Rockets
     *   while jinking laterally to outrun slow medium turrets and maximize AUTO tracking lag.
     * - EGRESS: Hard-banks away on afterburners after release or close pass (Bomber AUTO tail gunner covers astern),
     *   then picks a fresh flank vector for the next run.
     */
    _updateCapitalRaider(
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
    ) {
      const s = this.ship;
      const isBomber = s.def.shipClass === 'Bomber';
      const starbase = convoy ? convoy.starbase : null;

      const dx = target.body.x - s.body.x;
      const dy = target.body.y - s.body.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const angleToTarget = Math.atan2(dy, dx);
      const angleFromTargetToUs = HB.Math.normalizeAngle(angleToTarget + Math.PI);
      const targetExposedArc = target.classifyHitArc(s.body.x, s.body.y);
      const clearLOS = this._hasClearLOS(target, asteroids, planets);
      const boostThresh = this.skill ? this.skill.boostThreshold : 0.62;
      const allowIntercept = this.skill ? this.skill.interceptMissiles : true;

      this.passTimer += dt;
      if (this.jinkTimer > 0) {
        this.jinkTimer = Math.max(0, this.jinkTimer - dt);
      }

      const defendPlayer = isAlliedFollow && fleetCtx && fleetCtx.player ? fleetCtx.player : null;
      const threat = this._findIncomingThreat(projectiles, defendPlayer);
      const mineHazard = this._findMineHazard(projectiles);
      const mineSlotIdx = this._findSlotByPredicate((sl) => sl.weaponId === 'drift_mine');

      // Find Bomber's primary Strike Bay (medium secondary slot) if present
      let strikeSlotIdx = -1;
      for (let i = 0; i < s.weapons.length; i++) {
        const sl = s.weapons[i];
        if (sl && sl.controlGroup !== 'auto' && sl.mount && sl.mount.size === 'medium') {
          strikeSlotIdx = i;
          break;
        }
      }
      const strikeSlot = strikeSlotIdx >= 0 ? s.weapons[strikeSlotIdx] : null;

      // Check ALL rotating turrets on the target for Railgun/Lance charges or active beams aimed near us
      let targetChargingAtUs = false;
      let targetBeamingUs = false;
      if (target.weapons && target.weapons.length > 0) {
        for (let i = 0; i < target.weapons.length; i++) {
          const tw = target.weapons[i];
          if (!tw || tw.offline) continue;
          const aimDiff = Math.abs(HB.Math.angleDelta(tw.worldAimAngle, angleFromTargetToUs));
          if (tw.charge && aimDiff < 0.36) targetChargingAtUs = true;
          if (tw.beamActive && distance < (tw.def.range || 520) + 50 && aimDiff < 0.34) {
            targetBeamingUs = true;
          }
        }
      }

      // Trigger crisp lateral jink weaves when taking fire or under incoming Flak/Rotary/Plasma/Ordnance
      const hotThreat =
        threat &&
        !threat.projectile.isInterceptable() &&
        threat.timeToHit < 0.58 &&
        threat.distance > 55 &&
        (threat.projectile.weapon.id === 'flak_cannon' ||
          threat.projectile.weapon.id === 'heavy_rotary' ||
          threat.projectile.weapon.id === 'plasma_cannon' ||
          threat.projectile.weapon.id === 'railgun' ||
          threat.projectile.weapon.id === 'plasma_mortar' ||
          threat.projectile.weapon.id === 'dumbfire_rocket' ||
          threat.projectile.weapon.id === 'siege_torpedo' ||
          threat.projectile.weapon.id === 'mlrs_barrage' ||
          threat.projectile.weapon.category === 'orb' ||
          threat.projectile.weapon.category === 'vortex');

      if ((hotThreat || (s.hitFlashTimer > 0.08 && distance < 580)) && this.jinkTimer <= 0) {
        this.jinkTimer = HB.Math.randRange(0.72, 1.08);
        if (Math.random() < 0.72) this.jinkDir *= -1;
      }

      const targetRad = target.body.radius || 64;
      const setupDist = targetRad + (isBomber ? 710 : 610);
      const egressDist = targetRad + (isBomber ? 680 : 570);
      const breakDist = targetRad + (isBomber ? 225 : 185);
      const energyRatio = s.energy / Math.max(1, s.maxEnergy);

      // State transitions: SETUP -> STRIKE -> EGRESS -> SETUP
      if (this.passPhase === 'SETUP') {
        const strikeReady = !strikeSlot || strikeSlot.cooldownTimer <= 0.65;
        const charged = energyRatio >= (isBomber ? 0.54 : 0.50);
        if (
          (charged && strikeReady && distance >= breakDist + 180 && distance <= setupDist + 320 && this.passTimer >= 0.95) ||
          this.passTimer >= 4.2
        ) {
          this.passPhase = 'STRIKE';
          this.passTimer = 0;
        }
      } else if (this.passPhase === 'STRIKE') {
        const bomberPayloadFired = Boolean(isBomber && strikeSlot && strikeSlot.cooldownTimer > 1.2);
        const tookCloseHits =
          s.hitFlashTimer > 0.08 && distance < targetRad + 370 && this.passTimer > 0.65;
        const runTimedOut = this.passTimer >= (isBomber ? 3.5 : 2.65);
        if (distance < breakDist || bomberPayloadFired || energyRatio < 0.27 || runTimedOut || tookCloseHits) {
          this.passPhase = 'EGRESS';
          this.passTimer = 0;
          this.orbitDir = Math.random() < 0.5 ? 1 : -1;
        }
      } else {
        // EGRESS
        if (distance >= egressDist || this.passTimer >= 3.2) {
          this.passPhase = 'SETUP';
          this.passTimer = 0;
          let nextOff = this.passOffset + this.orbitDir * HB.Math.randRange(0.85, 1.45);
          nextOff = HB.Math.normalizeAngle(nextOff);
          if (Math.abs(nextOff) > 1.45) {
            nextOff = HB.Math.randRange(-1.25, 1.25);
          }
          this.passOffset = nextOff;
        }
      }

      let desiredAngle = angleToTarget;
      let thrust = 0.92;
      let boost = false;
      let firePrimary = false;
      let fireSecondary = false;

      const triggerSlot = (idx) => {
        const sl = s.weapons[idx];
        if (!sl || sl.controlGroup === 'auto' || sl.controlGroup === 'secondary_bank' || sl.offline) return;
        if (sl.controlGroup === 'secondary') fireSecondary = true;
        else firePrimary = true;
      };

      const interceptSlotIdx =
        allowIntercept && threat && threat.projectile.isInterceptable() && threat.distance < 210
          ? this._findBestInterceptSlot(threat.distance)
          : -1;

      if (mineHazard && mineHazard.distance < 130) {
        this.state = 'EVADE MINE';
        desiredAngle = HB.Math.normalizeAngle(mineHazard.threatAngle + Math.PI);
        thrust = 1.0;
        if (energyRatio > 0.42) boost = true;
      } else if (targetChargingAtUs || targetBeamingUs) {
        this.state = 'EVADE';
        desiredAngle = HB.Math.normalizeAngle(angleToTarget + this.jinkDir * (Math.PI * 0.55));
        thrust = 1.0;
        if (energyRatio > 0.38) boost = true;
      } else if (threat && threat.projectile.isInterceptable() && threat.distance < 210 && interceptSlotIdx >= 0) {
        this.state = 'INTERCEPT';
        desiredAngle = threat.threatAngle;
        thrust = 0.80;
        const aimErr = Math.abs(HB.Math.angleDelta(s.body.angle, threat.threatAngle));
        if (aimErr <= 0.28) triggerSlot(interceptSlotIdx);
      } else if (this.passPhase === 'SETUP') {
        this.state = 'SETUP RUN';
        // Stage around target's flank/rear away from its Q-Shield
        const stageBearing = HB.Math.normalizeAngle(target.body.angle + Math.PI + this.passOffset);
        const wpX = target.body.x + Math.cos(stageBearing) * setupDist;
        const wpY = target.body.y + Math.sin(stageBearing) * setupDist;
        desiredAngle = Math.atan2(wpY - s.body.y, wpX - s.body.x);
        if (this.jinkTimer > 0) {
          desiredAngle = HB.Math.normalizeAngle(desiredAngle + this.jinkDir * 0.32);
        }
        thrust = 0.90;
        if (distance > setupDist + 340 && energyRatio > Math.max(0.72, boostThresh)) {
          boost = true;
        }
      } else if (this.passPhase === 'EGRESS') {
        this.state = 'EGRESS';
        // Hard-bank away at 125-155 deg to open transversal velocity and break turret locks
        desiredAngle = HB.Math.normalizeAngle(angleToTarget + Math.PI + this.orbitDir * 0.48);
        if (this.jinkTimer > 0) {
          desiredAngle = HB.Math.normalizeAngle(desiredAngle + this.jinkDir * 0.34);
        }
        thrust = 1.0;
        if (energyRatio > 0.44 && distance < targetRad + 480) {
          boost = true;
        }
        if (mineSlotIdx >= 0 && energyRatio > 0.30 && this._shouldDropMine(mineSlotIdx, distance, target, projectiles)) {
          triggerSlot(mineSlotIdx);
        }
      } else {
        // STRIKE: High-speed slashing attack run (NEVER brakes or reverse-hovers!)
        this.state = 'ATTACK RUN';
        const chosenSlotIdx = this._pickBestSlot(distance, targetExposedArc, target, projectiles);
        const chosenSlot = s.weapons[chosenSlotIdx] || s.weapons[0];
        const activeWeapon = chosenSlot ? chosenSlot.def : null;
        const isHitscan =
          activeWeapon &&
          (activeWeapon.fireMode === 'beam' ||
            activeWeapon.fireMode === 'arc' ||
            activeWeapon.fireMode === 'cone' ||
            activeWeapon.fireMode === 'tether');
        const leadSpeed =
          activeWeapon && activeWeapon.id === 'dumbfire_rocket'
            ? 520
            : activeWeapon && activeWeapon.id === 'rocket_salvo'
              ? 460
              : (activeWeapon && activeWeapon.projectileSpeed) || 750;
        const aimAngle =
          !activeWeapon || isHitscan || activeWeapon.id === 'swarm_missile' || activeWeapon.isMine
            ? angleToTarget
            : this._computeLeadAngle(target, leadSpeed);

        const maxFireDist = activeWeapon
          ? activeWeapon.id === 'siege_torpedo'
            ? 740
            : activeWeapon.id === 'plasma_mortar' || activeWeapon.id === 'mlrs_barrage'
              ? 680
              : activeWeapon.range * 0.84
          : 520;

        // Curve in obliquely from far out, then slash straight through the release window at full throttle
        const closeWindow = maxFireDist + targetRad;
        if (distance > closeWindow) {
          desiredAngle = HB.Math.normalizeAngle(aimAngle + this.orbitDir * 0.24);
          if (this.jinkTimer > 0) {
            desiredAngle = HB.Math.normalizeAngle(desiredAngle + this.jinkDir * 0.36);
          }
          thrust = 1.0;
          if (energyRatio > Math.max(0.60, boostThresh) && Math.abs(HB.Math.angleDelta(s.body.angle, desiredAngle)) < 0.55) {
            boost = true;
          }
        } else {
          // Inside strike window: keep moving fast while lining up the slashing pass
          const jinkBias = this.jinkTimer > 0 && distance > targetRad + 290 ? this.jinkDir * 0.26 : this.orbitDir * 0.07;
          desiredAngle = HB.Math.normalizeAngle(aimAngle + jinkBias);
          thrust = 1.0;
          if (hotThreat && energyRatio > 0.52) {
            boost = true;
          }
        }

        if (activeWeapon && !activeWeapon.isMine && clearLOS && distance <= closeWindow) {
          const aimErr = Math.abs(HB.Math.angleDelta(s.body.angle, aimAngle));
          const tolScale = this.skill && this.skill.aimTolScale ? this.skill.aimTolScale : 1.0;
          const baseTol =
            activeWeapon.id === 'siege_torpedo' || activeWeapon.id === 'mlrs_barrage' || activeWeapon.id === 'swarm_missile'
              ? 0.30
              : activeWeapon.id === 'plasma_mortar'
                ? 0.24
                : activeWeapon.id === 'shrapnel_cone' || activeWeapon.fireMode === 'cone'
                  ? 0.36
                  : 0.22;
          if (aimErr <= baseTol * tolScale && this._isSlotReady(chosenSlotIdx, 12)) {
            triggerSlot(chosenSlotIdx);
          }

          // Opportunistic dual-fire on slashing pass: Bomber fires Strike Bay + Nose Gun; Fighter chains Rockets/Pods
          for (let i = 0; i < s.weapons.length; i++) {
            if (i === chosenSlotIdx) continue;
            const other = s.weapons[i];
            if (!other || other.controlGroup === 'auto' || other.controlGroup === 'secondary_bank' || other.offline || !other.def || other.def.isMine) continue;
            const otherMax =
              other.def.id === 'siege_torpedo'
                ? 740
                : other.def.id === 'plasma_mortar' || other.def.id === 'mlrs_barrage'
                  ? 680
                  : other.def.range * 0.82;
            if (distance <= otherMax + targetRad && this._isSlotReady(i, 14)) {
              const otherLead =
                other.def.fireMode === 'beam' ||
                other.def.fireMode === 'arc' ||
                other.def.fireMode === 'cone' ||
                other.def.id === 'swarm_missile'
                  ? angleToTarget
                  : this._computeLeadAngle(
                      target,
                      other.def.id === 'dumbfire_rocket'
                        ? 560
                        : other.def.id === 'rocket_salvo'
                          ? 460
                          : other.def.projectileSpeed || 750
                    );
              const otherErr = Math.abs(HB.Math.angleDelta(s.body.angle, otherLead));
              if (otherErr <= 0.28 * tolScale) {
                triggerSlot(i);
              }
            }
          }
        }
      }

      // Preserve Allied [1] ESCORT tether when player is outside danger zone
      if (isAlliedFollow && fleetCtx && fleetCtx.player && this.state !== 'INTERCEPT') {
        const fp = fleetCtx.player;
        const distToPlayer = HB.Math.dist(s.body.x, s.body.y, fp.body.x, fp.body.y);
        const distTargetToPlayer = HB.Math.dist(target.body.x, target.body.y, fp.body.x, fp.body.y);
        const anchor = this._computeFollowFormationAnchor(fp, shipsOrTarget);
        const distToAnchor = HB.Math.dist(s.body.x, s.body.y, anchor.x, anchor.y);
        const angleToAnchor = Math.atan2(anchor.y - s.body.y, anchor.x - s.body.x);
        const matchCruise = HB.Math.clamp(fp.body.getSpeed() / Math.max(1, s.def.maxCruiseSpeed), 0.14, 1.0);
        if (distTargetToPlayer > 1100) {
          this.state = 'ESCORT';
          desiredAngle = distToAnchor > 95 ? angleToAnchor : fp.body.angle;
          thrust = distToAnchor > 220 ? 0.98 : Math.max(0.5, matchCruise);
          boost = distToPlayer > 520 && energyRatio > 0.48;
          firePrimary = false;
          fireSecondary = false;
        } else if (distToPlayer > 780) {
          desiredAngle = HB.Math.normalizeAngle(
            desiredAngle + HB.Math.angleDelta(desiredAngle, angleToAnchor) * 0.45
          );
        }
      }

      // Smooth obstacle avoidance around asteroids & Starbase
      const avoid = this._computeObstacleAvoidance(asteroids, starbase);
      const avoidMag = Math.hypot(avoid.x, avoid.y);
      if (avoidMag > 0.12) {
        const avoidAngle = Math.atan2(avoid.y, avoid.x);
        const blend = HB.Math.clamp(avoidMag * 0.68, 0.28, 0.92);
        desiredAngle = HB.Math.normalizeAngle(
          desiredAngle + HB.Math.angleDelta(desiredAngle, avoidAngle) * blend
        );
        thrust = Math.max(thrust, 0.82);
        if (avoidMag > 0.85) {
          firePrimary = false;
          fireSecondary = false;
        }
      }

      // Strong ally separation so raider squads fan out across multiple vectors instead of clumping
      const sep = this._computeAllySeparation(shipsOrTarget);
      if (Math.hypot(sep.x, sep.y) > 0.16 && !firePrimary && !fireSecondary) {
        const sepAngle = Math.atan2(sep.y, sep.x);
        desiredAngle = HB.Math.normalizeAngle(
          desiredAngle + HB.Math.angleDelta(desiredAngle, sepAngle) * 0.44
        );
      }

      // Planetary Orbital Flight Safety
      if (planetSafe.active) {
        const blend = planetSafe.emergency
          ? 0.96
          : HB.Math.clamp(0.48 + planetSafe.urgency * 0.52, 0.48, 0.94);
        desiredAngle = HB.Math.normalizeAngle(
          desiredAngle + HB.Math.angleDelta(desiredAngle, planetSafe.climbAngle) * blend
        );
        thrust = Math.max(thrust, planetSafe.emergency ? 1.0 : 0.90);
        if (planetSafe.forceBoost) boost = true;
        if (planetSafe.emergency) {
          this.state = 'ORBIT CLIMB';
          firePrimary = false;
          fireSecondary = false;
        }
      }

      if ((firePrimary || fireSecondary) && this.skill && this.skill.fireCooldownSlack > 0 && !s.isFiringBeam()) {
        const firedSlot = firePrimary ? s.weapons[0] : s.weapons[1];
        const fCd = firedSlot && firedSlot.def ? firedSlot.def.cooldown || 0.5 : 0.5;
        const slackMult = fCd <= 0.4 ? Math.min(0.45, fCd / 0.85) : 1.0;
        this.fireDelayTimer = this.skill.fireCooldownSlack * slackMult;
      }

      const thScale =
        this.skill &&
        typeof this.skill.throttleScale === 'number' &&
        this.state !== 'ESCORT' &&
        this.state !== 'ORBIT CLIMB' &&
        !planetSafe.active &&
        thrust > 0
          ? Math.max(0.84, this.skill.throttleScale)
          : 1.0;

      s.controls.turn = this._steerToward(desiredAngle);
      s.controls.thrust = Math.max(0.72, thrust * thScale);
      s.controls.boost = boost;
      s.controls.shield = false;
      s.controls.firePrimary = firePrimary;
      s.controls.fireSecondary = fireSecondary;
      if (s.usesSecondaryCapacitor) {
        const allShipsList = Array.isArray(shipsOrTarget) ? shipsOrTarget : target ? [target] : [];
        this._updateSecondaryBankAI(target, distance, allShipsList, projectiles, clearLOS);
      }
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
          const fp = fleetCtx.player;
          const anchor = this._computeFollowFormationAnchor(fp, shipsOrTarget);
          const distToAnchor = HB.Math.dist(s.body.x, s.body.y, anchor.x, anchor.y);
          const distToPlayer = HB.Math.dist(s.body.x, s.body.y, fp.body.x, fp.body.y);
          const playerSpeed = fp.body.getSpeed();
          const matchCruise = HB.Math.clamp(playerSpeed / Math.max(1, s.def.maxCruiseSpeed), 0.14, 1.0);
          let navAngle =
            distToAnchor > 90
              ? Math.atan2(anchor.y - s.body.y, anchor.x - s.body.x)
              : fp.body.angle;
          const avoid = this._computeObstacleAvoidance(asteroids, starbase);
          if (Math.hypot(avoid.x, avoid.y) > 0.12) {
            const avoidAngle = Math.atan2(avoid.y, avoid.x);
            navAngle = HB.Math.normalizeAngle(navAngle + HB.Math.angleDelta(navAngle, avoidAngle) * 0.72);
          }
          let followThrust =
            distToAnchor > 210 ? 0.96 : distToAnchor > 90 ? Math.max(0.48, matchCruise) : matchCruise;
          if (planetSafe.active) {
            navAngle = HB.Math.normalizeAngle(
              navAngle + HB.Math.angleDelta(navAngle, planetSafe.climbAngle) * 0.85
            );
            followThrust = Math.max(followThrust, 0.9);
          }
          s.controls.turn = this._steerToward(navAngle);
          s.controls.thrust = followThrust;
          s.controls.boost = Boolean(
            planetSafe.forceBoost || (distToPlayer > 520 && s.energy > s.maxEnergy * 0.5)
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
            navAngle = HB.Math.normalizeAngle(navAngle + HB.Math.angleDelta(navAngle, avoidAngle) * 0.72);
          }
          let escortThrust = distToConvoy > 260 ? 0.8 : 0.35;
          if (planetSafe.active) {
            navAngle = HB.Math.normalizeAngle(
              navAngle + HB.Math.angleDelta(navAngle, planetSafe.climbAngle) * 0.85
            );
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
            navAngle = HB.Math.normalizeAngle(navAngle + HB.Math.angleDelta(navAngle, avoidAngle) * 0.72);
          }
          if (planetSafe.active) {
            navAngle = HB.Math.normalizeAngle(
              navAngle + HB.Math.angleDelta(navAngle, planetSafe.climbAngle) * 0.85
            );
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
              navAngle = HB.Math.normalizeAngle(navAngle + HB.Math.angleDelta(navAngle, avoidAngle) * 0.72);
            }
            if (planetSafe.active) {
              navAngle = HB.Math.normalizeAngle(
                navAngle + HB.Math.angleDelta(navAngle, planetSafe.climbAngle) * 0.85
              );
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
      if (this.fireDelayTimer > 0) {
        this.fireDelayTimer = Math.max(0, this.fireDelayTimer - dt);
      }
      this.orbitSwapTimer -= dt;
      if (this.orbitSwapTimer <= 0) {
        this.orbitDir *= -1;
        this.orbitSwapTimer = HB.Math.randRange(3.4, 6.2);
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
        const leadAngle = this._computeLeadAngle(target, s.weaponCharge.weaponDef.projectileSpeed);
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

      const interceptSlotIdx =
        allowIntercept && threat && threat.projectile.isInterceptable()
          ? this._findBestInterceptSlot(threat.distance)
          : -1;
      const mineClearSlotIdx =
        allowIntercept && mineHazard ? this._findBestInterceptSlot(mineHazard.distance) : -1;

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
              : iDef.id === 'shrapnel_cone'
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
              : mDef.id === 'shrapnel_cone'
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
        (threat.projectile.weapon.id === 'dumbfire_rocket' ||
          threat.projectile.weapon.id === 'railgun' ||
          threat.projectile.weapon.id === 'siege_torpedo' ||
          threat.projectile.weapon.id === 'plasma_mortar' ||
          threat.projectile.weapon.id === 'mlrs_barrage') &&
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
        if (s.energy < Math.max(12, s.maxEnergy * lowEnergyCut) && !s.isFiringBeam()) {
          this.state = 'RECHARGE';
        } else if (this.state === 'RECHARGE' && s.energy > s.maxEnergy * recoverEnergy) {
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
        const isHitscan =
          activeWeapon.fireMode === 'beam' ||
          activeWeapon.fireMode === 'arc' ||
          activeWeapon.fireMode === 'cone' ||
          activeWeapon.fireMode === 'tether';
        const leadSpeed =
          activeWeapon.id === 'dumbfire_rocket'
            ? 560
            : activeWeapon.id === 'rocket_salvo'
              ? 460
              : activeWeapon.projectileSpeed;
        const aimAngle =
          isHitscan || activeWeapon.id === 'swarm_missile' || activeWeapon.isMine
            ? angleToTarget
            : this._computeLeadAngle(target, leadSpeed);

        const canFireThroughLOS =
          clearLOS ||
          (!activeWeapon.isMine &&
            activeWeapon.fireMode !== 'beam' &&
            activeWeapon.fireMode !== 'tether' &&
            activeWeapon.energyCost < 14);

        if (this.state === 'RECHARGE') {
          desiredAngle = angleToTarget;
          if (distance < 300) thrust = -0.6;
          else if (distance > 620) thrust = 0.5;
          else thrust = 0.25;
        } else if (this.state === 'APPROACH') {
          desiredAngle = angleToTarget + this.orbitDir * 0.18;
          thrust = 1.0;
          if (distance > preferredRange + 260 && s.energy > s.maxEnergy * boostThresh) boost = true;

          if (
            canFireThroughLOS &&
            (activeWeapon.id === 'swarm_missile' ||
              activeWeapon.id === 'plasma_cannon' ||
              activeWeapon.id === 'energy_orb' ||
              activeWeapon.id === 'railgun') &&
            distance <= activeWeapon.range * 0.84 &&
            this._isSlotReady(chosenSlotIdx, 18)
          ) {
            desiredAngle = aimAngle;
            const aimErr = Math.abs(HB.Math.angleDelta(s.body.angle, desiredAngle));
            const tol = (activeWeapon.id === 'swarm_missile' ? 0.38 : 0.19) * (this.skill && this.skill.aimTolScale ? this.skill.aimTolScale : 1.0);
            if (aimErr <= tol) {
              triggerSlot(chosenSlotIdx);
            }
          }
        } else {
          const closeDist = Math.max(145, preferredRange * 0.62);
          const farDist = preferredRange + 90;
          const flankOffset = distance < closeDist ? 1.08 : distance < preferredRange ? 0.58 : 0.24;
          const flankNavAngle = angleToTarget + this.orbitDir * flankOffset;

          const maxFireDist =
            activeWeapon.fireMode === 'beam'
              ? activeWeapon.range - 15
              : activeWeapon.fireMode === 'arc'
                ? activeWeapon.range - 10
                : activeWeapon.fireMode === 'cone'
                  ? activeWeapon.range - 12
                  : activeWeapon.id === 'shrapnel_cone'
                    ? activeWeapon.range - 15
                    : activeWeapon.isMine
                      ? 450
                      : activeWeapon.range * 0.88;

          const readyToAttack = this._isSlotReady(
            chosenSlotIdx,
            activeWeapon.fireMode === 'beam' ? 12 : 14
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
            if (distance < closeDist * 0.85) thrust = -0.35;
            else if (distance > preferredRange * 0.95) thrust = 0.88;
            else thrust = 0.48;
          } else {
            desiredAngle = distance > farDist ? angleToTarget + this.orbitDir * 0.22 : flankNavAngle;
            thrust = 0.95;
            if (
              (targetExposedArc === 'FRONT' || distance > farDist) &&
              distance > 200 &&
              distance < 560 &&
              s.energy > s.maxEnergy * boostThresh &&
              Math.abs(HB.Math.angleDelta(s.body.angle, desiredAngle)) < 0.48
            ) {
              boost = true;
            }
          }

          if (!activeWeapon.isMine && canFireThroughLOS) {
            const aimErr = Math.abs(HB.Math.angleDelta(s.body.angle, desiredAngle));
            const baseTol =
              activeWeapon.fireMode === 'beam'
                ? 0.22
                : activeWeapon.fireMode === 'cone'
                  ? 0.62
                  : activeWeapon.fireMode === 'arc'
                    ? 0.48
                    : activeWeapon.id === 'shrapnel_cone'
                      ? 0.24
                      : activeWeapon.id === 'railgun'
                        ? 0.1
                        : activeWeapon.id === 'dumbfire_rocket'
                          ? 0.15
                          : activeWeapon.id === 'swarm_missile'
                            ? 0.38
                            : activeWeapon.id === 'energy_orb'
                              ? 0.2
                              : activeWeapon.id === 'ballistic_stream'
                                ? 0.22
                                : 0.2;
            const aimTolerance = baseTol * (this.skill && this.skill.aimTolScale ? this.skill.aimTolScale : 1.0);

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
                const allowDual = isRapidDirectPair || (dualMin > 0 && s.energy > s.maxEnergy * dualMin);
                if (
                  allowDual &&
                  otherSlot &&
                  otherSlot.controlGroup !== 'auto' &&
                  !otherSlot.def.isMine &&
                  distance <= otherSlot.def.range * 0.92 + target.body.radius &&
                  this._isSlotReady(otherIdx, this.skill && this.skill.apexDuelist ? 14 : 22) &&
                  aimErr <= Math.min(0.28, aimTolerance * 1.2)
                ) {
                  triggerSlot(otherIdx);
                }
              }
            }
          }
        }
      }

      // [1] ESCORT order tether for Allied Fighters:
      // - During approach (no hostile within 950m of player), hold crisp speed-matched formation around the player.
      // - When a hostile closes within 950m of the player, actively intercept & defend them while staying within 460m!
      if (isAlliedFollow && fleetCtx && fleetCtx.player && this.state !== 'INTERCEPT') {
        const fp = fleetCtx.player;
        const distToPlayer = HB.Math.dist(s.body.x, s.body.y, fp.body.x, fp.body.y);
        const distTargetToPlayer = HB.Math.dist(target.body.x, target.body.y, fp.body.x, fp.body.y);
        const anchor = this._computeFollowFormationAnchor(fp, shipsOrTarget);
        const distToAnchor = HB.Math.dist(s.body.x, s.body.y, anchor.x, anchor.y);
        const angleToAnchor = Math.atan2(anchor.y - s.body.y, anchor.x - s.body.x);
        const playerSpeed = fp.body.getSpeed();
        const matchCruise = HB.Math.clamp(playerSpeed / Math.max(1, s.def.maxCruiseSpeed), 0.14, 1.0);
        const playerUnderThreat = distTargetToPlayer <= 950;

        if (!playerUnderThreat) {
          // Cruise smoothly in protective escort formation alongside the player
          this.state = 'ESCORT';
          desiredAngle = distToAnchor > 95 ? angleToAnchor : fp.body.angle;
          thrust =
            distToAnchor > 220 ? 0.98 : distToAnchor > 95 ? Math.max(0.5, matchCruise) : matchCruise;
          boost = distToPlayer > 500 && s.energy > s.maxEnergy * 0.48;
          if (distance > 650 || Math.abs(HB.Math.angleDelta(s.body.angle, angleToTarget)) > 0.34) {
            firePrimary = false;
            fireSecondary = false;
          }
        } else if (distToPlayer > 460) {
          // Rejoin player while snapping opportunistic shots if lined up
          this.state = 'ESCORT';
          desiredAngle = angleToAnchor;
          thrust = 0.98;
          boost = distToPlayer > 560 && s.energy > s.maxEnergy * 0.5;
          if (distance > 620 || Math.abs(HB.Math.angleDelta(s.body.angle, angleToTarget)) > 0.35) {
            firePrimary = false;
            fireSecondary = false;
          }
        } else {
          // Active defense zone: freely peel and engage threats attacking the player!
          this.state = 'DEFEND';
          if (distToPlayer > 360) {
            const pullBlend = HB.Math.clamp((distToPlayer - 360) / 110, 0.22, 0.62);
            desiredAngle = HB.Math.normalizeAngle(
              desiredAngle + HB.Math.angleDelta(desiredAngle, angleToAnchor) * pullBlend
            );
            thrust = Math.max(thrust, 0.55);
          }
        }
      }

      // Smooth obstacle avoidance steering around asteroids & Starbase
      const avoid = this._computeObstacleAvoidance(asteroids, starbase);
      const avoidMag = Math.hypot(avoid.x, avoid.y);
      if (avoidMag > 0.12) {
        const avoidAngle = Math.atan2(avoid.y, avoid.x);
        const blend = HB.Math.clamp(avoidMag * 0.68, 0.28, 0.92);
        desiredAngle = HB.Math.normalizeAngle(
          desiredAngle + HB.Math.angleDelta(desiredAngle, avoidAngle) * blend
        );
        thrust = Math.max(thrust, 0.72);
        if (avoidMag > 0.85) {
          firePrimary = false;
          fireSecondary = false;
        }
      }

      // Gentle ally separation so 3-Fighter squadrons & wingmen fan out cleanly
      const sep = this._computeAllySeparation(shipsOrTarget);
      if (Math.hypot(sep.x, sep.y) > 0.18 && !firePrimary && !fireSecondary) {
        const sepAngle = Math.atan2(sep.y, sep.x);
        desiredAngle = HB.Math.normalizeAngle(
          desiredAngle + HB.Math.angleDelta(desiredAngle, sepAngle) * 0.38
        );
      }

      // Planetary Orbital Flight Safety: smooth radial-outward + tangential climb when dipping low
      if (planetSafe.active) {
        const blend = planetSafe.emergency
          ? 0.96
          : HB.Math.clamp(0.48 + planetSafe.urgency * 0.52, 0.48, 0.94);
        desiredAngle = HB.Math.normalizeAngle(
          desiredAngle + HB.Math.angleDelta(desiredAngle, planetSafe.climbAngle) * blend
        );
        thrust = Math.max(thrust, planetSafe.emergency ? 1.0 : 0.88);
        if (planetSafe.forceBoost) boost = true;
        if (planetSafe.emergency) {
          this.state = 'ORBIT CLIMB';
          firePrimary = false;
          fireSecondary = false;
        }
      }

      if (
        mineSlotIdx >= 0 &&
        this.state !== 'RECHARGE' &&
        !planetSafe.emergency &&
        s.energy > 34 &&
        this._shouldDropMine(mineSlotIdx, distance, target, projectiles)
      ) {
        triggerSlot(mineSlotIdx);
      }

      if ((firePrimary || fireSecondary) && this.skill && this.skill.fireCooldownSlack > 0 && !s.isFiringBeam()) {
        const firedSlot = firePrimary ? s.weapons[0] : s.weapons[1];
        const fCd = firedSlot && firedSlot.def ? firedSlot.def.cooldown || 0.5 : 0.5;
        const slackMult = fCd <= 0.4 ? Math.min(0.45, fCd / 0.85) : 1.0;
        this.fireDelayTimer = this.skill.fireCooldownSlack * slackMult;
      }

      const thScale =
        this.skill &&
        typeof this.skill.throttleScale === 'number' &&
        this.state !== 'ESCORT' &&
        this.state !== 'ORBIT CLIMB' &&
        !planetSafe.active &&
        thrust > 0
          ? this.skill.throttleScale
          : 1.0;

      s.controls.turn = this._steerToward(desiredAngle);
      s.controls.thrust = thrust * thScale;
      s.controls.boost = boost;
      s.controls.shield = hasShield ? shield : false;
      s.controls.firePrimary = firePrimary;
      s.controls.fireSecondary = fireSecondary;
      if (s.usesSecondaryCapacitor) {
        const allShipsList = Array.isArray(shipsOrTarget) ? shipsOrTarget : target ? [target] : [];
        this._updateSecondaryBankAI(target, distance, allShipsList, projectiles, clearLOS);
      }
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
      const s = this.ship;
      const delta = HB.Math.angleDelta(s.body.angle, desiredAngle);
      const desiredTurn = delta * 2.8 - s.body.angularVelocity * 0.45;
      return HB.Math.clamp(desiredTurn, -1, 1);
    }

    update(dt, allShips, projectiles, asteroids, convoy, planets) {
      void dt;
      void projectiles;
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
          const safeR = ast.radius + s.body.radius + 78;
          if (dist > safeR + 280 || dist < 1) continue;

          const pathDistSq = HB.Math.pointToSegmentDistSq(ast.body.x, ast.body.y, s.body.x, s.body.y, probeX, probeY);
          const clearR = ast.radius + s.body.radius + 45;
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
          desiredAngle = HB.Math.normalizeAngle(
            desiredAngle + HB.Math.angleDelta(desiredAngle, avoidAngle) * HB.Math.clamp(aMag * 0.55, 0.25, 0.85)
          );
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
          desiredAngle = HB.Math.normalizeAngle(
            desiredAngle + HB.Math.angleDelta(desiredAngle, sepAngle) * 0.28
          );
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
            desiredAngle = HB.Math.normalizeAngle(
              desiredAngle + HB.Math.angleDelta(desiredAngle, outAng) * urg
            );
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
      s.controls.firePrimary = false;
      s.controls.fireSecondary = false;
    }
  }

  HB.AI_SKILL_PROFILES = AI_SKILL_PROFILES;
  HB.PILOT_TIER_LEVEL_RANGES = PILOT_TIER_LEVEL_RANGES;
  HB.FIGHTER_PILOT_LEVELS = FIGHTER_PILOT_LEVELS;
  HB.rollFighterPilotLevel = rollFighterPilotLevel;
  HB.getFighterPilotProfile = getFighterPilotProfile;
  HB.FighterAI = FighterAI;
  HB.ShipAI = FighterAI;
  HB.FreighterAI = FreighterAI;
})(window);
