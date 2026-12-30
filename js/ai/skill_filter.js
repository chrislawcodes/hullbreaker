(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  HB.AI = HB.AI || {};

  /** Shared PD steering helper mapping desired heading to clamped turn command [-1, 1]. */
  function steerTowardBody(body, desiredAngle, gain, damping) {
    const delta = HB.Math.angleDelta(body.angle, desiredAngle);
    const desiredTurn = delta * gain - body.angularVelocity * damping;
    return HB.Math.clamp(desiredTurn, -1, 1);
  }

  /** Smooth band-limited sinusoidal aim wander in [-1, 1]. */
  function aimWanderOffset(phase) {
    const p = phase || 0;
    return 0.62 * Math.sin(p) + 0.38 * Math.cos(p * 0.63 + 1.15);
  }

  const PILOT_TIER_LEVEL_RANGES = {
    rookie: [1, 3],
    veteran: [4, 7],
    ace: [8, 10]
  };

  /**
   * Single Monotonic 10-Level Pilot Skill Ladder (1 = lowest, 10 = highest).
   * Applied uniformly across Fighters, Bombers, Corvettes, Frigates, Destroyers & Cruisers.
   * - Rookie:  Level 1–3
   * - Veteran: Level 4–7
   * - Ace:     Level 8–10
   *
   * Every humanizer dial is strictly monotonic from Lv 1 -> Lv 10:
   * - aimErrorRad / turretAimErrorRad: smooth sinusoidal wander
   * - leadFactor: interpolation from raw target pos (0) -> exact Ace lead (1)
   * - fireReactionDelay: per-slot post-cooldown trigger hold (_slotReadyHold)
   * - turnGain / maxTurnCmd: combat turn authority (strictly bypassed on safety rails)
   * - throttleScale: subtle combat throttle scaling (bypassed on safety rails & escort)
   * - secBankDuty: MMB secondary bank burst duty cycle over 2.4s
   * - decisionInterval: discrete tactical cadence timer (posture / broadside / jink)
   */
  const FIGHTER_PILOT_LEVELS = {
    1: {
      level: 1,
      id: 'rookie',
      label: 'ROOKIE LV 1',
      aimErrorRad: 0.86,
      turretAimErrorRad: 0.88,
      leadFactor: 0.02,
      fireReactionDelay: 2.20,
      turnGain: 1.25,
      maxTurnCmd: 0.76,
      throttleScale: 0.87,
      secBankDuty: 0.16,
      decisionInterval: 0.82,
      neuralBlend: 0.0
    },
    2: {
      level: 2,
      id: 'rookie',
      label: 'ROOKIE LV 2',
      aimErrorRad: 0.63,
      turretAimErrorRad: 0.69,
      leadFactor: 0.14,
      fireReactionDelay: 1.58,
      turnGain: 1.62,
      maxTurnCmd: 0.802,
      throttleScale: 0.893,
      secBankDuty: 0.27,
      decisionInterval: 0.65,
      neuralBlend: 0.0
    },
    3: {
      level: 3,
      id: 'rookie',
      label: 'ROOKIE LV 3',
      aimErrorRad: 0.56,
      turretAimErrorRad: 0.60,
      leadFactor: 0.22,
      fireReactionDelay: 1.44,
      turnGain: 1.86,
      maxTurnCmd: 0.825,
      throttleScale: 0.906,
      secBankDuty: 0.36,
      decisionInterval: 0.56,
      neuralBlend: 0.0
    },
    4: {
      level: 4,
      id: 'veteran',
      label: 'VETERAN LV 4',
      aimErrorRad: 0.50,
      turretAimErrorRad: 0.52,
      leadFactor: 0.29,
      fireReactionDelay: 1.30,
      turnGain: 2.10,
      maxTurnCmd: 0.846,
      throttleScale: 0.918,
      secBankDuty: 0.43,
      decisionInterval: 0.49,
      neuralBlend: 0.0
    },
    5: {
      level: 5,
      id: 'veteran',
      label: 'VETERAN LV 5',
      aimErrorRad: 0.36,
      turretAimErrorRad: 0.42,
      leadFactor: 0.43,
      fireReactionDelay: 1.00,
      turnGain: 2.44,
      maxTurnCmd: 0.876,
      throttleScale: 0.934,
      secBankDuty: 0.51,
      decisionInterval: 0.37,
      neuralBlend: 0.0
    },
    6: {
      level: 6,
      id: 'veteran',
      label: 'VETERAN LV 6',
      aimErrorRad: 0.29,
      turretAimErrorRad: 0.335,
      leadFactor: 0.54,
      fireReactionDelay: 0.82,
      turnGain: 2.70,
      maxTurnCmd: 0.90,
      throttleScale: 0.947,
      secBankDuty: 0.61,
      decisionInterval: 0.30,
      neuralBlend: 0.0
    },
    7: {
      level: 7,
      id: 'veteran',
      label: 'VETERAN LV 7',
      aimErrorRad: 0.24,
      turretAimErrorRad: 0.28,
      leadFactor: 0.63,
      fireReactionDelay: 0.68,
      turnGain: 2.92,
      maxTurnCmd: 0.92,
      throttleScale: 0.958,
      secBankDuty: 0.69,
      decisionInterval: 0.24,
      neuralBlend: 0.0
    },
    8: {
      level: 8,
      id: 'ace',
      label: 'ACE LV 8',
      aimErrorRad: 0.17,
      turretAimErrorRad: 0.195,
      leadFactor: 0.75,
      fireReactionDelay: 0.48,
      turnGain: 3.20,
      maxTurnCmd: 0.946,
      throttleScale: 0.972,
      secBankDuty: 0.79,
      decisionInterval: 0.16,
      neuralBlend: 0.0
    },
    9: {
      level: 9,
      id: 'ace',
      label: 'ACE LV 9',
      aimErrorRad: 0.095,
      turretAimErrorRad: 0.115,
      leadFactor: 0.87,
      fireReactionDelay: 0.27,
      turnGain: 3.49,
      maxTurnCmd: 0.973,
      throttleScale: 0.986,
      secBankDuty: 0.87,
      decisionInterval: 0.085,
      neuralBlend: 0.0
    },
    10: {
      level: 10,
      id: 'ace',
      label: 'ACE LV 10',
      aimErrorRad: 0.0,
      turretAimErrorRad: 0.0,
      leadFactor: 1.0,
      fireReactionDelay: 0.0,
      turnGain: 3.80,
      maxTurnCmd: 1.0,
      throttleScale: 1.0,
      secBankDuty: 1.0,
      decisionInterval: 0.0,
      neuralBlend: 0.0
    }
  };

  /** Tier fallback profiles for non-leveled hull classes (uses identical monotonic dial schema). */
  const AI_SKILL_PROFILES = {
    rookie: {
      id: 'rookie',
      label: 'ROOKIE',
      aimErrorRad: 0.64,
      turretAimErrorRad: 0.67,
      leadFactor: 0.13,
      fireReactionDelay: 1.64,
      turnGain: 1.60,
      maxTurnCmd: 0.802,
      throttleScale: 0.893,
      secBankDuty: 0.29,
      decisionInterval: 0.65,
      neuralBlend: 0.0
    },
    veteran: {
      id: 'veteran',
      label: 'VETERAN',
      aimErrorRad: 0.345,
      turretAimErrorRad: 0.395,
      leadFactor: 0.46,
      fireReactionDelay: 0.97,
      turnGain: 2.52,
      maxTurnCmd: 0.884,
      throttleScale: 0.939,
      secBankDuty: 0.55,
      decisionInterval: 0.36,
      neuralBlend: 0.0
    },
    ace: {
      id: 'ace',
      label: 'ACE',
      aimErrorRad: 0.0,
      turretAimErrorRad: 0.0,
      leadFactor: 1.0,
      fireReactionDelay: 0.0,
      turnGain: 3.80,
      maxTurnCmd: 1.0,
      throttleScale: 1.0,
      secBankDuty: 1.0,
      decisionInterval: 0.0,
      neuralBlend: 0.0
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

  /** Resolve level, profile, and difficulty tier for a ship AI controller. */
  function resolveProfile(ship, options) {
    const opts = options || {};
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
      const skillLevel = rolledLvl || rollFighterPilotLevel(diffKey);
      const skill = getFighterPilotProfile(skillLevel);
      diffKey = skill.id || diffKey;
      return { skillLevel, skill, difficulty: diffKey };
    }
    return { skillLevel: null, skill: AI_SKILL_PROFILES[diffKey], difficulty: diffKey };
  }

  /** Initialize per-controller Layer 3 filter state (pre-allocated scratch buffers). */
  function initState(ai) {
    ai.aimNoisePhase = HB.RNG.sim() * Math.PI * 2;
    ai._secBankCycle = HB.RNG.sim() * 2.4;
    ai._secBankHold = 0;
    const baseReact =
      ai.skill && typeof ai.skill.fireReactionDelay === 'number' ? ai.skill.fireReactionDelay : 0;
    const initHolds = [];
    if (baseReact > 0 && ai.ship && Array.isArray(ai.ship.weapons)) {
      const initFactor = HB.Math.clamp((baseReact - 0.35) * 0.50, 0, 0.80);
      if (initFactor > 0) {
        for (let i = 0; i < ai.ship.weapons.length; i++) {
          const sl = ai.ship.weapons[i];
          const cd = sl && sl.def ? sl.def.cooldown || 0.5 : 0.5;
          const scale = HB.Math.clamp(0.48 + cd * 0.34, 0.58, 2.25);
          initHolds[i] = baseReact * scale * initFactor;
        }
      }
    }
    ai._slotReadyHold = initHolds;
    ai._decisionTimer = 0;
    ai._decisionDue = true;
    ai._secBankScratch = {
      hasAim: false,
      wantsFire: false,
      aimX: 0,
      aimY: 0,
      rawX: 0,
      rawY: 0,
      hasLead: false,
      requireAlign: false,
      alignTol: 0.3
    };
  }

  /** Advance monotonic humanizer clocks (aim wander, MMB burst cycle/hold, decision cadence, slot reaction holds). */
  function tick(ai, dt) {
    ai.aimNoisePhase = (ai.aimNoisePhase || 0) + dt * 1.9;
    ai._secBankCycle = ((ai._secBankCycle || 0) + dt) % 2.4;

    const skill = ai.skill;
    const interval = skill && typeof skill.decisionInterval === 'number' ? skill.decisionInterval : 0;
    if (interval <= 0) {
      ai._decisionTimer = 0;
      ai._decisionDue = true;
    } else {
      ai._decisionTimer = (ai._decisionTimer || 0) - dt;
      if (ai._decisionTimer <= 0) {
        ai._decisionDue = true;
        ai._decisionTimer = interval;
      } else {
        ai._decisionDue = false;
      }
    }

    const s = ai.ship;
    if (!s || !Array.isArray(s.weapons)) return;

    // Resonance-free post-cadence hold for tap-mode MMB secondary banks (strictly monotonic with secBankDuty)
    if (s.usesSecondaryCapacitor) {
      const bankDef = typeof s.getSecondaryBankWeaponDef === 'function' ? s.getSecondaryBankWeaponDef() : null;
      const isTap = Boolean(bankDef && (bankDef.secCapMode || 'tap') !== 'continuous');
      if (isTap) {
        const duty = skill && typeof skill.secBankDuty === 'number' ? HB.Math.clamp(skill.secBankDuty, 0.15, 1.0) : 1.0;
        if (duty >= 0.995) {
          ai._secBankHold = 0;
        } else {
          const cadence = (bankDef && bankDef.secCapCadence) || 0.55;
          const holdDur = cadence * (1 / duty - 1);
          if ((s.secCapCadenceTimer || 0) > 0.04) {
            ai._secBankHold = holdDur;
          } else if ((ai._secBankHold || 0) > 0) {
            ai._secBankHold = Math.max(0, ai._secBankHold - dt);
          }
        }
      } else {
        ai._secBankHold = 0;
      }
    }

    const baseReact = skill && typeof skill.fireReactionDelay === 'number' ? skill.fireReactionDelay : 0;
    const holds = ai._slotReadyHold || (ai._slotReadyHold = []);
    for (let i = 0; i < s.weapons.length; i++) {
      const sl = s.weapons[i];
      if (!sl || !sl.def) continue;
      if (baseReact <= 0) {
        holds[i] = 0;
        continue;
      }
      const cd = sl.def.cooldown || 0.5;
      const scale = HB.Math.clamp(0.48 + cd * 0.34, 0.58, 2.25);
      const onCd = (sl.cooldownTimer || 0) > 0.04 || (sl.reloadTimer || 0) > 0.05;
      if (onCd) {
        holds[i] = baseReact * scale;
      } else if ((holds[i] || 0) > 0) {
        holds[i] = Math.max(0, holds[i] - dt);
      }
    }
  }

  /** True on ticks where this pilot's tactical decision cadence allows discrete state transitions. */
  function canDecide(ai) {
    return ai._decisionDue !== false;
  }

  /** Scale a tactical state-transition cooldown smoothly by the pilot's decisionInterval. */
  function getCadenceDelay(ai, baseDelay, scale) {
    const interval =
      ai && ai.skill && typeof ai.skill.decisionInterval === 'number' ? ai.skill.decisionInterval : 0;
    return baseDelay + interval * (typeof scale === 'number' ? scale : 1.0);
  }

  /** Check whether a weapon slot has cleared its per-slot post-cooldown human reaction delay. */
  function isSlotReady(ai, slotIndex) {
    const s = ai && ai.ship;
    if (!s || slotIndex < 0 || slotIndex >= s.weapons.length) return false;
    const slot = s.weapons[slotIndex];
    if (!slot || !slot.def) return false;
    const hold = ai._slotReadyHold ? ai._slotReadyHold[slotIndex] || 0 : 0;
    if (hold <= 0) return true;
    const fm = slot.def.fireMode;
    if (fm === 'beam' && slot.beamActive) return true;
    if (fm === 'tether' && slot.tetherActive) return true;
    return false;
  }

  /**
   * Apply monotonic leadFactor interpolation and turretAimErrorRad wander to an exact Ace aim point.
   * At Lv 10 (leadFactor = 1.0, turretAimErrorRad = 0), returns exactPt unchanged.
   */
  function humanizeAimPoint(ai, ship, rawX, rawY, exactPt, applyNoise, phaseOffset) {
    const skill = ai ? ai.skill : null;
    const lf = skill && typeof skill.leadFactor === 'number' ? skill.leadFactor : 1.0;
    let px = exactPt.noLead ? exactPt.x : rawX + (exactPt.x - rawX) * lf;
    let py = exactPt.noLead ? exactPt.y : rawY + (exactPt.y - rawY) * lf;

    if (applyNoise && skill) {
      const tErr =
        typeof skill.turretAimErrorRad === 'number'
          ? skill.turretAimErrorRad
          : (skill.aimErrorRad || 0) * 0.52;
      if (tErr > 0) {
        const rdx = px - ship.body.x;
        const rdy = py - ship.body.y;
        const rDist = Math.hypot(rdx, rdy);
        if (rDist > 1) {
          const phase = (ai.aimNoisePhase || 0) + (phaseOffset || 0);
          const ang = Math.atan2(rdy, rdx) + aimWanderOffset(phase) * tErr;
          px = ship.body.x + Math.cos(ang) * rDist;
          py = ship.body.y + Math.sin(ang) * rDist;
        }
      }
    }
    return { x: px, y: py };
  }

  /**
   * Apply monotonic leadFactor interpolation and aimErrorRad wander to an exact Ace fixed-gun lead point.
   * At Lv 10 (leadFactor = 1.0, aimErrorRad = 0), returns the exact Ace lead angle.
   */
  function humanizeLeadAngle(ai, ship, target, exactPt, rawAngle) {
    const skill = ai ? ai.skill : null;
    const lf = skill && typeof skill.leadFactor === 'number' ? skill.leadFactor : 1.0;
    let ang;
    if (exactPt.noLead) {
      ang = rawAngle;
    } else {
      const px = target.body.x + (exactPt.x - target.body.x) * lf;
      const py = target.body.y + (exactPt.y - target.body.y) * lf;
      ang = Math.atan2(py - ship.body.y, px - ship.body.x);
    }
    if (skill && skill.aimErrorRad > 0) {
      const errScale = exactPt.noLead ? 0.80 : 1.0;
      ang = HB.Math.normalizeAngle(ang + aimWanderOffset(ai.aimNoisePhase) * skill.aimErrorRad * errScale);
    }
    return ang;
  }

  /**
   * Compute PD turn command using skill turnGain & maxTurnCmd.
   * Strictly bypasses turn attenuation when safetyBypass is true (planet emergency / imminent obstacle avoidance).
   */
  function steerToward(ai, desiredAngle, safetyBypass) {
    const body = ai.ship.body;
    if (safetyBypass) {
      return steerTowardBody(body, desiredAngle, 4.5, 0.42);
    }
    const skill = ai.skill;
    const gain = skill && typeof skill.turnGain === 'number' ? skill.turnGain : 3.2;
    const maxCmd = skill && typeof skill.maxTurnCmd === 'number' ? skill.maxTurnCmd : 1.0;
    const raw = steerTowardBody(body, desiredAngle, gain, 0.42);
    return HB.Math.clamp(raw, -maxCmd, maxCmd);
  }

  /** Scale forward combat thrust by monotonic throttleScale (strictly bypassed on safety rails & escort). */
  function scaleThrust(ai, thrust, opts) {
    if (!opts || !opts.useThrottleScale) return thrust;
    const planetActive = Boolean(opts.planetSafe && opts.planetSafe.active);
    const safetyBypass = Boolean(opts.safetyBypass || planetActive);
    const skill = ai.skill;
    const thScale =
      skill &&
      typeof skill.throttleScale === 'number' &&
      ai.state !== 'ESCORT' &&
      ai.state !== 'ORBIT CLIMB' &&
      !safetyBypass &&
      thrust > 0
        ? opts.throttleScaleFloor !== undefined
          ? Math.max(opts.throttleScaleFloor, skill.throttleScale)
          : skill.throttleScale
        : 1.0;
    let finalThrust = thrust * thScale;
    if (opts.minFinalThrust !== undefined) {
      finalThrust = Math.max(opts.minFinalThrust, finalThrust);
    }
    return finalThrust;
  }

  /**
   * Apply Layer 3 monotonic humanization (leadFactor, turretAimErrorRad, secBankDuty)
   * to the exact Ace MMB solution computed by HB.AI.Gunnery.solveSecondaryBank.
   */
  function applySecondaryBank(ai, ship, secRes, bankSlots) {
    ship.controls.fireSecondaryBank = false;
    ship.controls.secondaryAimWorldX = null;
    ship.controls.secondaryAimWorldY = null;

    if (!secRes || !secRes.hasAim) return;

    const humanized = humanizeAimPoint(
      ai,
      ship,
      secRes.rawX,
      secRes.rawY,
      { x: secRes.aimX, y: secRes.aimY, noLead: !secRes.hasLead },
      true,
      0.7
    );
    ship.controls.secondaryAimWorldX = humanized.x;
    ship.controls.secondaryAimWorldY = humanized.y;

    if (!secRes.wantsFire) return;

    const bankDef = typeof ship.getSecondaryBankWeaponDef === 'function' ? ship.getSecondaryBankWeaponDef() : null;
    const isTap = Boolean(bankDef && (bankDef.secCapMode || 'tap') !== 'continuous');
    const skill = ai.skill;
    const duty = skill && typeof skill.secBankDuty === 'number' ? skill.secBankDuty : 1.0;
    const dutyActive = isTap
      ? (ai._secBankHold || 0) <= 0
      : duty >= 0.995 || (ai._secBankCycle || 0) < 2.4 * duty;
    if (!dutyActive) return;

    if (secRes.requireAlign && Array.isArray(bankSlots) && bankSlots.length > 0) {
      let turretAligned = false;
      const alignTol = secRes.alignTol || 0.30;
      for (let i = 0; i < bankSlots.length; i++) {
        const sl = bankSlots[i];
        const mPos = ship.getMountWorldPos(sl);
        const wantAng = Math.atan2(humanized.y - mPos.y, humanized.x - mPos.x);
        if (Math.abs(HB.Math.angleDelta(sl.worldAimAngle, wantAng)) <= alignTol) {
          turretAligned = true;
          break;
        }
      }
      if (!turretAligned) return;
    }

    ship.controls.fireSecondaryBank = true;
  }

  const _scaleThrustOpts = {
    useThrottleScale: false,
    throttleScaleFloor: undefined,
    minFinalThrust: undefined,
    planetSafe: null,
    safetyBypass: false
  };

  /** Commit Layer 2 tactical intent to ship.controls through the single monotonic Layer 3 filter. */
  function commitControls(ai, intent, opts) {
    const s = ai.ship;
    const safetyBypass = Boolean(
      intent.safetyBypass || (opts && opts.planetSafe && opts.planetSafe.emergency)
    );
    _scaleThrustOpts.useThrottleScale = Boolean(opts && opts.useThrottleScale);
    _scaleThrustOpts.throttleScaleFloor = opts ? opts.throttleScaleFloor : undefined;
    _scaleThrustOpts.minFinalThrust = opts ? opts.minFinalThrust : undefined;
    _scaleThrustOpts.planetSafe = opts ? opts.planetSafe : null;
    _scaleThrustOpts.safetyBypass = safetyBypass;
    const finalThrust = scaleThrust(ai, intent.thrust, _scaleThrustOpts);

    if (opts && opts.markedTarget !== undefined) {
      s.controls.markedTarget = opts.markedTarget;
    }
    s.controls.turn = steerToward(ai, intent.desiredAngle, safetyBypass);
    s.controls.thrust = finalThrust;
    s.controls.boost = Boolean(intent.boost);
    s.controls.shield = Boolean(opts ? opts.shield : intent.shield);
    s.controls.firePrimary = Boolean(intent.firePrimary);
    s.controls.fireSecondary = Boolean(intent.fireSecondary);

    if (s.usesSecondaryCapacitor) {
      if (opts && opts.suppressSecondaryWhenCloaked && s.cloaked) {
        s.controls.fireSecondaryBank = false;
        s.controls.secondaryAimWorldX = null;
        s.controls.secondaryAimWorldY = null;
      } else if (HB.AI && HB.AI.Gunnery && typeof HB.AI.Gunnery.solveSecondaryBank === 'function') {
        const allShipsList =
          opts && Array.isArray(opts.allShips) ? opts.allShips : opts && opts.target ? [opts.target] : [];
        const scratch = ai._secBankScratch || (ai._secBankScratch = {});
        const bankSlots = HB.AI.Gunnery.solveSecondaryBank(
          s,
          ai,
          opts ? opts.target : null,
          opts ? opts.distance : Infinity,
          allShipsList,
          opts ? opts.projectiles : null,
          opts ? opts.clearLOS : true,
          scratch
        );
        applySecondaryBank(ai, s, scratch, bankSlots);
      }
    }
  }

  HB.AI.SkillFilter = {
    steerTowardBody,
    aimWanderOffset,
    AI_SKILL_PROFILES,
    PILOT_TIER_LEVEL_RANGES,
    FIGHTER_PILOT_LEVELS,
    PILOT_SKILL_LEVELS: FIGHTER_PILOT_LEVELS,
    rollFighterPilotLevel,
    rollPilotSkillLevel: rollFighterPilotLevel,
    getFighterPilotProfile,
    getPilotSkillProfile: getFighterPilotProfile,
    isLeveledCombatClass,
    resolveProfile,
    initState,
    tick,
    canDecide,
    getCadenceDelay,
    isSlotReady,
    humanizeAimPoint,
    humanizeLeadAngle,
    steerToward,
    scaleThrust,
    applySecondaryBank,
    commitControls
  };

  // Backwards-compatible legacy exports on window.Hullbreaker
  HB.AI_SKILL_PROFILES = AI_SKILL_PROFILES;
  HB.PILOT_TIER_LEVEL_RANGES = PILOT_TIER_LEVEL_RANGES;
  HB.FIGHTER_PILOT_LEVELS = FIGHTER_PILOT_LEVELS;
  HB.PILOT_SKILL_LEVELS = FIGHTER_PILOT_LEVELS;
  HB.rollFighterPilotLevel = rollFighterPilotLevel;
  HB.rollPilotSkillLevel = rollFighterPilotLevel;
  HB.getFighterPilotProfile = getFighterPilotProfile;
  HB.getPilotSkillProfile = getFighterPilotProfile;
  HB.isLeveledCombatClass = isLeveledCombatClass;
})(window);
