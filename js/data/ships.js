(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  /**
   * Modular Ship Class Registry (Data-Driven).
   * Designed to scale from Phase 1 Fighters (scale: 1, mass: 100) up to
   * Phase 2 Corvettes/Frigates (scale: 3-8), Phase 3 Cruisers (scale: 15-30),
   * and Phase 4 Colossal Dreadnoughts (scale: ~32 linear / ~1,000x mass & area)
   * with destructible subParts.
   */
  const SHIPS = {
    fighter_mk1: {
      id: 'fighter_mk1',
      name: 'Kestrel MK-I',
      shipClass: 'Fighter',

      // Spatial & physical scale (1.0x normal agile dogfighter anchor — bigger warships scale up around this!)
      scale: 1.0,
      radius: 22,
      mass: 100,

      // Survival & Unified Reactor Energy (Shield-Free Agile Dogfighter)
      maxHull: 205,
      maxEnergy: 100,
      energyRegenPerSec: 17,
      energyRegenDelay: 0.35, // Brief pause after spending energy

      // Strictly force-based thruster profile (a = F / m) + Deep Newtonian Space Drift
      thrustForce: 23500, // 235 u/s^2 crisp vector-carving bite with real sideways drift
      retroForce: 17500, // 175 u/s^2 retro braking
      boostForce: 50000, // 500 u/s^2 punchy afterburner vector kick
      boostEnergyPerSec: 27,
      linearDrag: 0.045, // Deep space coasting (~95.6% retained per sec)
      maxCruiseSpeed: 350, // Soft cruise-speed governor onset
      maxBoostSpeed: 540, // Soft boost-speed governor onset
      overspeedDrag: 0.85, // Long smooth boost-release glide back to cruise

      // Rotational weight & turn cap
      turnAccel: 17.5, // rad/s^2
      maxTurnRate: 2.55, // rad/s
      angularDrag: 6.2,

      // Shield-Free Fighter Architecture: pure agile dogfighter (no Q shield/ability)
      hasShield: false,
      frontArcHalfAngle: 0,
      shieldRadius: 0,
      shieldUpkeepPerSec: 0,
      shieldEnergyPerDamage: 0,
      shieldMinActivateEnergy: 0,

      // Weapon mount offsets in ship-local space (x = forward, y = starboard)
      hardpoints: [
        { x: 6, y: -11, mountSize: 'small' },
        { x: 6, y: 11, mountSize: 'small' }
      ],
      // Unified Starsector-style mounts array (preserved alongside hardpoints compatibility)
      mounts: [
        {
          id: 'wing_port',
          label: 'PORT POD',
          x: 6,
          y: -11,
          kind: 'hardpoint',
          mountStyle: 'wing_pylon',
          size: 'small',
          arcCenter: 0,
          arcWidth: 0,
          turnRate: 0,
          pairId: 'wing_stbd',
          defaultWeapon: 'plasma_cannon',
          defaultGroup: 'primary'
        },
        {
          id: 'wing_stbd',
          label: 'STBD POD',
          x: 6,
          y: 11,
          kind: 'hardpoint',
          mountStyle: 'wing_pylon',
          size: 'small',
          arcCenter: 0,
          arcWidth: 0,
          turnRate: 0,
          pairId: 'wing_port',
          defaultWeapon: 'dumbfire_rocket',
          defaultGroup: 'secondary'
        }
      ],
      // Faction-specific wing-root pylon coordinates locked onto each faction's painted fighter airframe
      factionMounts: {
        treaty: {
          wing_port: { x: 6, y: -11 },
          wing_stbd: { x: 6, y: 11 }
        },
        concord: {
          wing_port: { x: -4, y: -10 },
          wing_stbd: { x: -4, y: 10 }
        },
        freehold: {
          wing_port: { x: 14, y: -10 },
          wing_stbd: { x: 14, y: 10 }
        },
        union: {
          wing_port: { x: 4, y: -18 },
          wing_stbd: { x: 4, y: 18 }
        }
      },
      // Default 2-slot loadout (LMB = Shield-Breaker Energy · RMB = Armor/Hull Kinetic); overridden by Refit
      weaponLoadout: ['plasma_cannon', 'dumbfire_rocket'],

      // Reserved for Phase 5 multi-part Dreadnoughts (turrets, shield gens, engines)
      subParts: []
    },

    bomber_mk1: {
      id: 'bomber_mk1',
      name: 'Harrier MK-I',
      shipClass: 'Bomber',

      // 1.51x Fighter linear scale — heavy shieldless armored strike bomber (2pt fleet class)
      scale: 1.51,
      radius: 35,
      mass: 210,

      // Shieldless heavy armor + high-capacity ordnance reactor
      maxHull: 385,
      weaponCooldownMult: 1.82,
      maxEnergy: 145,
      energyRegenPerSec: 25,
      energyRegenDelay: 0.36,

      // Slashing attack-run thrusters + Deep Newtonian Space Drift
      thrustForce: 37000, // 176 u/s^2
      retroForce: 27500, // 131 u/s^2
      boostForce: 78000, // ~371 u/s^2
      boostEnergyPerSec: 33,
      linearDrag: 0.040,
      maxCruiseSpeed: 285,
      maxBoostSpeed: 430,
      overspeedDrag: 0.80,

      // Heavy strike-jet turn feel (commits to attack runs, relies on aft tail turret vs tailers)
      turnAccel: 10.5,
      maxTurnRate: 1.65,
      angularDrag: 5.8,

      // Shieldless Heavy Armor — preserves Q-Shields as the Corvette's Act 2 milestone
      hasShield: false,
      frontArcHalfAngle: 0,
      shieldRadius: 0,
      shieldUpkeepPerSec: 0,
      shieldEnergyPerDamage: 0,
      shieldMinActivateEnergy: 0,

      // Manual Aft Tail Turret Secondary Capacitor (MMB / Space) scaled to 2pt Bomber size
      usesSecondaryCapacitor: true,
      secondaryPowerMult: 0.52,
      secondaryRangeMult: 0.86,
      antiFighterConeMult: 1.05,
      secondaryCapacitorConfig: {
        max: 100,
        regenPerSec: 20,
        regenDelay: 0.65,
        emptyLockThreshold: 25
      },

      hardpoints: [
        { x: 25, y: -14, mountSize: 'small' },
        { x: 36, y: 0, mountSize: 'medium' }
      ],

      // 3 Distinct Hardpoints: Small Nose Gun (LMB) + Medium Strike Bay (RMB) + Manual 165° Aft Tail Turret (MMB / Space)
      mounts: [
        {
          id: 'nose_gun',
          label: 'NOSE GUN',
          x: 25,
          y: -14,
          kind: 'hardpoint',
          mountStyle: 'bomber_nose_gun',
          size: 'small',
          arcCenter: 0,
          arcWidth: 0,
          turnRate: 0,
          defaultWeapon: 'plasma_cannon',
          defaultGroup: 'primary'
        },
        {
          id: 'strike_bay',
          label: 'STRIKE BAY',
          x: 36,
          y: 0,
          kind: 'hardpoint',
          mountStyle: 'bomber_strike_bay',
          size: 'medium',
          arcCenter: 0,
          arcWidth: 0,
          turnRate: 0,
          defaultWeapon: 'siege_torpedo',
          defaultGroup: 'secondary'
        },
        {
          id: 'tail_gunner',
          label: 'AFT TAIL TURRET',
          x: -17,
          y: 0,
          kind: 'turret',
          mountStyle: 'tail_turret',
          size: 'small',
          arcCenter: Math.PI,
          arcWidth: 165 * HB.Math.DEG_TO_RAD,
          turnRate: 4.2,
          linkedBank: true,
          defaultWeapon: 'heavy_rotary',
          defaultGroup: 'secondary_bank'
        }
      ],
      weaponLoadout: ['plasma_cannon', 'siege_torpedo', 'heavy_rotary'],
      subParts: []
    },

    corvette_mk1: {
      id: 'corvette_mk1',
      name: 'Vanguard MK-I',
      shipClass: 'Corvette',

      // 3.41x Fighter linear scale (11.6x area!), nimble 3pt escort warship
      scale: 3.41,
      radius: 92,
      mass: 480,

      // Survival & 4-Quadrant Shields (Sized strictly for 3pt escort parity vs Fighters, Bombers & Frigates)
      maxHull: 340,
      directionalArmor: {
        front: 40,
        left: 30,
        right: 30,
        rear: 21,
        armorRating: 6,
        frontHalfDeg: 35,
        rearHalfDeg: 35,
        mountDisableThreshold: 62,
        engineDisableThreshold: 60,
        rebootDelay: 2.0,
        rebootDuration: 22.5
      },
      maxEnergy: 205,
      energyRegenPerSec: 36,
      energyRegenDelay: 0.38,
      shieldHitRegenDelay: 6.0,
      quadShields: {
        front: 45,
        left: 34,
        right: 34,
        rear: 23,
        rechargePoolPerSec: 5.0,
        downDuration: 5.5,
        highEnginesSpeedMult: 1.30
      },

      // Strictly force-based thruster profile (a = F / m) + Deep Newtonian Space Drift
      thrustForce: 64000, // 133 u/s^2
      retroForce: 48000, // 100 u/s^2 retro braking
      boostForce: 132000, // 275 u/s^2
      boostEnergyPerSec: 40,
      linearDrag: 0.034, // Deep space coasting (~96.7% retained per sec)
      maxCruiseSpeed: 225,
      maxBoostSpeed: 350,
      overspeedDrag: 0.78,

      // Rotational weight & turn cap
      turnAccel: 4.5,
      maxTurnRate: 0.98,
      angularDrag: 4.4,

      // Directional Shield Geometry
      frontArcHalfAngle: 90 * HB.Math.DEG_TO_RAD,

      shieldRadius: 132,
      shieldUpkeepPerSec: 17,
      shieldEnergyPerDamage: 0.95,
      shieldMinActivateEnergy: 42,

      // Unified Manual Secondary Capacitor Bank (MMB / Space) + weightier LMB/RMB cadence
      usesSecondaryCapacitor: true,
      weaponCooldownMult: 1.25,
      primaryDamageMult: 1.15,
      secondaryPowerMult: 0.72,
      secondaryRangeMult: 1.12,
      antiFighterConeMult: 1.55,
      antiFighterAimError: 0.0,
      antiFighterHitBonus: 8,
      antiFighterDmgMult: 1.55,
      secondaryCapacitorConfig: {
        max: 100,
        regenPerSec: 18,
        regenDelay: 0.70,
        emptyLockThreshold: 25
      },

      // Legacy hardpoints reference kept in sync with prow & dorsal spine mounts
      hardpoints: [
        { x: 72, y: 0, mountSize: 'medium' },
        { x: -31, y: 0, mountSize: 'medium' }
      ],

      // 4 Clean Warship Mounts:
      // 1 Centerline Prow Heavy Cannon (LMB) + 1 Dorsal Spine Tactical Bay (RMB)
      // + 2 Linked Wing Sponson Secondary Bank Turrets (MMB / Space — 360° coverage)
      mounts: [
        {
          id: 'bow_port',
          label: 'PROW HEAVY',
          x: 72,
          y: 0,
          kind: 'turret',
          mountStyle: 'prow_heavy',
          size: 'medium',
          armorArc: 'front',
          arcCenter: 0,
          arcWidth: 68 * HB.Math.DEG_TO_RAD,
          turnRate: 2.4,
          pairId: null,
          defaultWeapon: 'railgun',
          defaultGroup: 'primary'
        },
        {
          id: 'bow_stbd',
          label: 'DORSAL TACTICAL',
          x: -31,
          y: 0,
          kind: 'turret',
          mountStyle: 'tactical_bay',
          size: 'medium',
          armorArc: 'front',
          arcCenter: 0,
          arcWidth: 140 * HB.Math.DEG_TO_RAD,
          turnRate: 3.0,
          pairId: null,
          defaultWeapon: 'shield_disruptor',
          defaultGroup: 'secondary'
        },
        {
          id: 'wing_port',
          label: 'PORT SECONDARY BANK',
          x: -41,
          y: -60,
          kind: 'turret',
          mountStyle: 'steady_turret',
          size: 'medium',
          armorArc: 'left',
          arcCenter: -82 * HB.Math.DEG_TO_RAD,
          arcWidth: 220 * HB.Math.DEG_TO_RAD,
          turnRate: 6.0,
          pairId: 'wing_stbd',
          linkedBank: true,
          defaultWeapon: 'plasma_battery',
          defaultGroup: 'secondary_bank'
        },
        {
          id: 'wing_stbd',
          label: 'STBD SECONDARY BANK',
          x: -41,
          y: 60,
          kind: 'turret',
          mountStyle: 'steady_turret',
          size: 'medium',
          armorArc: 'right',
          arcCenter: 82 * HB.Math.DEG_TO_RAD,
          arcWidth: 220 * HB.Math.DEG_TO_RAD,
          turnRate: 6.0,
          pairId: 'wing_port',
          linkedBank: true,
          defaultWeapon: 'plasma_battery',
          defaultGroup: 'secondary_bank'
        }
      ],
      weaponLoadout: [
        'railgun',
        'shield_disruptor',
        'plasma_battery',
        'plasma_battery'
      ],

      // Reserved for Phase 5 multi-part Dreadnoughts
      subParts: []
    },

    frigate_mk1: {
      id: 'frigate_mk1',
      name: 'Aegis MK-I',
      shipClass: 'Frigate',

      // 7.80x Fighter linear scale (61x area!); 9pt line frigate & fleet anti-fighter screen
      scale: 7.80,
      radius: 212,
      mass: 1800,

      // Survival & 4-Quadrant Shields (9pt Line Frigate: crisp breaches + ~90-115s duels & 1v3 / 1v2 parity)
      maxHull: 1350,
      weaponCooldownMult: 1.48,
      primaryDamageMult: 1.28,
      primaryRangeMult: 1.40,
      secondaryPowerMult: 1.0,
      secondaryRangeMult: 1.55,
      antiFighterConeMult: 1.25,
      antiFighterAimError: 0.01,
      antiFighterHitBonus: 2,
      antiFighterDmgMult: 1.15,
      usesSecondaryCapacitor: true,
      secondaryCapacitorConfig: { max: 100, regenPerSec: 18, regenDelay: 0.70, emptyLockThreshold: 25 },
      directionalArmor: {
        front: 120,
        left: 98,
        right: 98,
        rear: 68,
        armorRating: 15,
        frontHalfDeg: 35,
        rearHalfDeg: 35,
        mountDisableThreshold: 125,
        engineDisableThreshold: 125,
        rebootDelay: 2.0,
        rebootDuration: 30.0
      },
      maxEnergy: 360,
      energyRegenPerSec: 65,
      energyRegenDelay: 0.35,
      shieldHitRegenDelay: 6.0,
      quadShields: {
        front: 165,
        left: 142,
        right: 142,
        rear: 95,
        rechargePoolPerSec: 15.5,
        downDuration: 7.5,
        highEnginesSpeedMult: 1.30
      },

      // Strictly force-based capital thruster profile (a = F / m) + Deep Newtonian Space Drift
      thrustForce: 232000,
      retroForce: 174000,
      boostForce: 408000,
      boostEnergyPerSec: 38,
      linearDrag: 0.026,
      maxCruiseSpeed: 190,
      maxBoostSpeed: 292,
      overspeedDrag: 0.72,

      // Deliberate naval warship turning weight (wider, heavier broadside sweep)
      turnAccel: 1.40,
      maxTurnRate: 0.38,
      angularDrag: 2.4,

      // Directional Shield Geometry
      frontArcHalfAngle: 90 * HB.Math.DEG_TO_RAD,

      shieldRadius: 285,
      shieldUpkeepPerSec: 20,
      shieldEnergyPerDamage: 0.85,
      shieldMinActivateEnergy: 72,

      // Legacy hardpoints reference kept empty (all 5 mounts are rotating turrets)
      hardpoints: [],

      // 5 Unified Naval Broadside Mounts (100% Manual Controls):
      // - LMB: Independent Port & Starboard Broadside Knockout banks (weighty ~4.5–6.0s reload)
      // - RMB: Dorsal Tactical Playmaker (deliberate ~9–13.5s CD)
      // - MMB / SPACE: 2 Linked Secondary Capacitor Bank Turrets (360° combined coverage, 1-click ship-wide refit)
      mounts: [
        {
          id: 'dorsal_fore',
          label: 'FORE SECONDARY BANK',
          x: 120,
          y: 0,
          kind: 'turret',
          mountStyle: 'steady_turret',
          size: 'medium',
          armorArc: 'front',
          arcCenter: 0,
          arcWidth: 260 * HB.Math.DEG_TO_RAD,
          turnRate: 4.5,
          linkedBank: true,
          defaultWeapon: 'plasma_battery',
          defaultGroup: 'secondary_bank'
        },
        {
          id: 'sec_aft',
          label: 'AFT SECONDARY BANK',
          x: -133,
          y: 0,
          kind: 'turret',
          mountStyle: 'steady_turret',
          size: 'medium',
          armorArc: 'rear',
          arcCenter: Math.PI,
          arcWidth: 260 * HB.Math.DEG_TO_RAD,
          turnRate: 4.5,
          linkedBank: true,
          defaultWeapon: 'plasma_battery',
          defaultGroup: 'secondary_bank'
        },
        {
          id: 'dorsal_mid',
          label: 'TACTICAL BAY',
          x: -31,
          y: 0,
          kind: 'turret',
          mountStyle: 'tactical_bay',
          size: 'medium',
          armorArc: 'front',
          arcCenter: 0,
          arcWidth: 260 * HB.Math.DEG_TO_RAD,
          turnRate: 1.35,
          defaultWeapon: 'mlrs_barrage',
          defaultGroup: 'secondary'
        },
        {
          id: 'broad_port',
          label: 'PORT BROADSIDE',
          x: -49,
          y: -113,
          kind: 'turret',
          mountStyle: 'broadside_heavy',
          size: 'medium',
          armorArc: 'left',
          arcCenter: -Math.PI * 0.5,
          arcWidth: 80 * HB.Math.DEG_TO_RAD,
          turnRate: 1.35,
          pairId: 'broad_stbd',
          defaultWeapon: 'railgun',
          defaultGroup: 'primary'
        },
        {
          id: 'broad_stbd',
          label: 'STBD BROADSIDE',
          x: -49,
          y: 113,
          kind: 'turret',
          mountStyle: 'broadside_heavy',
          size: 'medium',
          armorArc: 'right',
          arcCenter: Math.PI * 0.5,
          arcWidth: 80 * HB.Math.DEG_TO_RAD,
          turnRate: 1.35,
          pairId: 'broad_port',
          defaultWeapon: 'railgun',
          defaultGroup: 'primary'
        }
      ],
      weaponLoadout: [
        'plasma_battery',
        'plasma_battery',
        'mlrs_barrage',
        'railgun',
        'railgun'
      ],

      // Reserved for Phase 5 multi-part Dreadnoughts
      subParts: []
    },

    destroyer_mk1: {
      id: 'destroyer_mk1',
      name: 'Valkyrie Destroyer',
      shipClass: 'Destroyer',

      // 11.7x Fighter linear scale (137x area!), sleek narrow-beam twin-prow capital hunter (18pt ≈ 2 Frigates)
      scale: 11.7,
      radius: 320,
      mass: 2150,

      // Survival & 4-Quadrant Shields (18pt = 2x Frigate Hunter: fast predatory twin-prow capital killer)
      maxHull: 3350,
      directionalArmor: {
        front: 255,
        left: 205,
        right: 205,
        rear: 135,
        armorRating: 23,
        frontHalfDeg: 40,
        rearHalfDeg: 35,
        mountDisableThreshold: 200,
        engineDisableThreshold: 190,
        rebootDelay: 2.0,
        rebootDuration: 30.0
      },
      maxEnergy: 380,
      energyRegenPerSec: 68,
      energyRegenDelay: 0.35,
      shieldHitRegenDelay: 5.5,
      quadShields: {
        front: 295,
        left: 240,
        right: 240,
        rear: 165,
        rechargePoolPerSec: 31,
        downDuration: 8.5,
        highEnginesSpeedMult: 1.34
      },

      // Fast aggressive hunter-killer propulsion (fastest warship) + Deep Newtonian Space Drift
      thrustForce: 335000,
      retroForce: 248000,
      boostForce: 640000,
      boostEnergyPerSec: 38,
      linearDrag: 0.030,
      maxCruiseSpeed: 226,
      maxBoostSpeed: 338,
      overspeedDrag: 0.75,

      // Agile hunter-killer prow tracking (wider naval arc, still clearly nimbler than Frigates & Cruisers)
      turnAccel: 1.85,
      maxTurnRate: 0.52,
      angularDrag: 2.6,

      // Directional Shield Geometry
      frontArcHalfAngle: 90 * HB.Math.DEG_TO_RAD,
      shieldRadius: 420,
      shieldUpkeepPerSec: 20,
      shieldEnergyPerDamage: 0.85,
      shieldMinActivateEnergy: 76,

      // Unified Manual Secondary Capacitor Bank (MMB / Space) + lethal 18pt Twin-Prow firepower
      usesSecondaryCapacitor: true,
      weaponCooldownMult: 1.15,
      primaryDamageMult: 1.82,
      primaryRangeMult: 1.75,
      secondaryPowerMult: 1.72,
      secondaryRangeMult: 1.80,
      antiFighterConeMult: 0.95,
      antiFighterAimError: 0.06,
      antiFighterHitBonus: 0,
      antiFighterDmgMult: 0.90,
      secondaryCapacitorConfig: {
        max: 100,
        regenPerSec: 18,
        regenDelay: 0.70,
        emptyLockThreshold: 25
      },

      hardpoints: [],

      // 5 Clean Twin-Prow Stealth Hunter Mounts:
      // - 2x Medium (M) Paired Forward Spinal Batteries (LMB, 78 deg prow cone)
      // - 1x Medium (M) Dorsal Stealth/Tactical Bay (RMB: Cloak Field / Breacher / Shield Disruptor / Ion / MLRS)
      // - 2x Medium (M) Linked Wing Secondary Bank Turrets (MMB / Space — 360° coverage)
      mounts: [
        {
          id: 'prow_port',
          label: 'PORT PROW BATTERY',
          x: 181,
          y: -59,
          kind: 'turret',
          mountStyle: 'prow_heavy',
          size: 'medium',
          armorArc: 'front',
          arcCenter: 0,
          arcWidth: 78 * HB.Math.DEG_TO_RAD,
          turnRate: 1.9,
          pairId: 'prow_stbd',
          defaultWeapon: 'siege_torpedo',
          defaultGroup: 'primary'
        },
        {
          id: 'prow_stbd',
          label: 'STBD PROW BATTERY',
          x: 181,
          y: 59,
          kind: 'turret',
          mountStyle: 'prow_heavy',
          size: 'medium',
          armorArc: 'front',
          arcCenter: 0,
          arcWidth: 78 * HB.Math.DEG_TO_RAD,
          turnRate: 1.9,
          pairId: 'prow_port',
          defaultWeapon: 'siege_torpedo',
          defaultGroup: 'primary'
        },
        {
          id: 'dorsal_mid',
          label: 'STEALTH / TACTICAL BAY',
          x: 16,
          y: 0,
          kind: 'turret',
          mountStyle: 'tactical_bay',
          size: 'medium',
          armorArc: 'front',
          arcCenter: 0,
          arcWidth: 260 * HB.Math.DEG_TO_RAD,
          turnRate: 1.9,
          defaultWeapon: 'cloak_field',
          defaultGroup: 'secondary'
        },
        {
          id: 'steady_port',
          label: 'PORT SECONDARY BANK',
          x: -16,
          y: -123,
          kind: 'turret',
          mountStyle: 'steady_turret',
          size: 'medium',
          armorArc: 'left',
          arcCenter: -82 * HB.Math.DEG_TO_RAD,
          arcWidth: 230 * HB.Math.DEG_TO_RAD,
          turnRate: 3.6,
          pairId: 'steady_stbd',
          linkedBank: true,
          defaultWeapon: 'plasma_battery',
          defaultGroup: 'secondary_bank'
        },
        {
          id: 'steady_stbd',
          label: 'STBD SECONDARY BANK',
          x: -16,
          y: 123,
          kind: 'turret',
          mountStyle: 'steady_turret',
          size: 'medium',
          armorArc: 'right',
          arcCenter: 82 * HB.Math.DEG_TO_RAD,
          arcWidth: 230 * HB.Math.DEG_TO_RAD,
          turnRate: 3.6,
          pairId: 'steady_port',
          linkedBank: true,
          defaultWeapon: 'plasma_battery',
          defaultGroup: 'secondary_bank'
        }
      ],
      weaponLoadout: [
        'siege_torpedo',
        'siege_torpedo',
        'cloak_field',
        'plasma_battery',
        'plasma_battery'
      ],

      subParts: []
    },

    cruiser_mk1: {
      id: 'cruiser_mk1',
      name: 'Sovereign Cruiser',
      shipClass: 'Cruiser',

      // Colossal 22.0x Fighter linear scale (482x area!) anchored around normal 82px Fighters; 27pt capital battleship
      scale: 22.0,
      radius: 590,
      mass: 4100,

      // Survival & 4-Quadrant Shields (27pt Capital Scale: massive 1800px hull, balanced vs 3 Frigates & 2 Destroyers)
      maxHull: 3350,
      weaponCooldownMult: 1.24,
      primaryDamageMult: 0.84, // Calibrated for 4x multi-barrel broadsides (~560+ dmg per full broadside!)
      secondaryPowerMult: 0.65, // 3 simultaneous in-arc MMB turrets = ~1.95x real broadside volley firepower!
      secondaryRangeMult: 2.35,
      antiFighterConeMult: 0.16,
      antiFighterAimError: 0.58,
      antiFighterHitBonus: 0,
      antiFighterDmgMult: 0.12,
      usesSecondaryCapacitor: true,
      secondaryCapacitorConfig: { max: 100, regenPerSec: 18, regenDelay: 0.70, emptyLockThreshold: 25 },
      directionalArmor: {
        front: 260,
        left: 225,
        right: 225,
        rear: 145,
        armorRating: 21,
        frontHalfDeg: 35,
        rearHalfDeg: 35,
        mountDisableThreshold: 340,
        engineDisableThreshold: 300,
        rebootDelay: 2.0,
        rebootDuration: 30.0
      },
      maxEnergy: 580,
      energyRegenPerSec: 94,
      energyRegenDelay: 0.35,
      shieldHitRegenDelay: 6.0,
      quadShields: {
        front: 300,
        left: 255,
        right: 255,
        rear: 170,
        rechargePoolPerSec: 26,
        downDuration: 10.3,
        highEnginesSpeedMult: 1.28
      },

      // Heavy force-based capital thruster profile (slower than Frigates & Destroyers so flanking works!) + Deep Newtonian Drift
      thrustForce: 405000,
      retroForce: 300000,
      boostForce: 755000,
      boostEnergyPerSec: 46,
      linearDrag: 0.022,
      maxCruiseSpeed: 162,
      maxBoostSpeed: 246,
      overspeedDrag: 0.68,

      // Heavy deliberate capital battleship turn authority (wide majestic broadside arcs)
      turnAccel: 0.82,
      maxTurnRate: 0.22,
      angularDrag: 2.0,

      // Directional Shield Geometry
      frontArcHalfAngle: 90 * HB.Math.DEG_TO_RAD,
      shieldRadius: 895,
      shieldUpkeepPerSec: 26,
      shieldEnergyPerDamage: 0.85,
      shieldMinActivateEnergy: 96,

      hardpoints: [],

      // 11 Unified Capital Battleship Mounts (100% Manual Controls):
      // - 4x Large (L) Broadside Main Batteries: 2 Port + 2 Starboard (LMB — twin-turret broadside thunder!)
      // - 1x Large (L) Dorsal Capital Tactical Bay (RMB)
      // - 6x Linked Small-Profile Secondary Capacitor Bank Turrets: 3 Port + 3 Starboard (MMB / SPACE — simultaneous multi-turret broadside volleys!)
      mounts: [
        {
          id: 'broad_port',
          label: 'PORT AFT CAPITAL BATTERY',
          x: -272,
          y: -222,
          kind: 'turret',
          mountStyle: 'broadside_heavy',
          size: 'large',
          armorArc: 'left',
          arcCenter: -Math.PI * 0.5,
          arcWidth: 86 * HB.Math.DEG_TO_RAD,
          turnRate: 0.90,
          pairId: 'broad_stbd',
          defaultWeapon: 'mass_driver',
          defaultGroup: 'primary'
        },
        {
          id: 'broad_stbd',
          label: 'STBD AFT CAPITAL BATTERY',
          x: -272,
          y: 222,
          kind: 'turret',
          mountStyle: 'broadside_heavy',
          size: 'large',
          armorArc: 'right',
          arcCenter: Math.PI * 0.5,
          arcWidth: 86 * HB.Math.DEG_TO_RAD,
          turnRate: 0.90,
          pairId: 'broad_port',
          defaultWeapon: 'mass_driver',
          defaultGroup: 'primary'
        },
        {
          id: 'broad_port_fore',
          label: 'PORT FORE CAPITAL BATTERY',
          x: 160,
          y: -130,
          kind: 'turret',
          mountStyle: 'broadside_heavy',
          subStyle: 'fore_broadside',
          size: 'large',
          armorArc: 'left',
          arcCenter: -Math.PI * 0.5,
          arcWidth: 86 * HB.Math.DEG_TO_RAD,
          turnRate: 0.94,
          pairId: 'broad_stbd_fore',
          defaultWeapon: 'mass_driver',
          defaultGroup: 'primary'
        },
        {
          id: 'broad_stbd_fore',
          label: 'STBD FORE CAPITAL BATTERY',
          x: 160,
          y: 130,
          kind: 'turret',
          mountStyle: 'broadside_heavy',
          subStyle: 'fore_broadside',
          size: 'large',
          armorArc: 'right',
          arcCenter: Math.PI * 0.5,
          arcWidth: 86 * HB.Math.DEG_TO_RAD,
          turnRate: 0.94,
          pairId: 'broad_port_fore',
          defaultWeapon: 'mass_driver',
          defaultGroup: 'primary'
        },
        {
          id: 'dorsal_mid',
          label: 'CAPITAL TACTICAL BAY',
          x: 82,
          y: 0,
          kind: 'turret',
          mountStyle: 'tactical_bay',
          size: 'large',
          armorArc: 'front',
          arcCenter: 0,
          arcWidth: 280 * HB.Math.DEG_TO_RAD,
          turnRate: 1.15,
          defaultWeapon: 'spinal_siege',
          defaultGroup: 'secondary'
        },
        {
          id: 'steady_port',
          label: 'BOW-PORT SECONDARY',
          x: 444,
          y: -96,
          kind: 'turret',
          mountStyle: 'steady_turret',
          size: 'medium',
          armorArc: 'front',
          arcCenter: -45 * HB.Math.DEG_TO_RAD,
          arcWidth: 215 * HB.Math.DEG_TO_RAD,
          turnRate: 1.38,
          linkedBank: true,
          pairId: 'steady_stbd',
          defaultWeapon: 'plasma_battery',
          defaultGroup: 'secondary_bank'
        },
        {
          id: 'steady_stbd',
          label: 'BOW-STBD SECONDARY',
          x: 444,
          y: 96,
          kind: 'turret',
          mountStyle: 'steady_turret',
          size: 'medium',
          armorArc: 'front',
          arcCenter: 45 * HB.Math.DEG_TO_RAD,
          arcWidth: 215 * HB.Math.DEG_TO_RAD,
          turnRate: 1.38,
          linkedBank: true,
          pairId: 'steady_port',
          defaultWeapon: 'plasma_battery',
          defaultGroup: 'secondary_bank'
        },
        {
          id: 'sec_mid_port',
          label: 'MID-PORT SECONDARY',
          x: -135,
          y: -98,
          kind: 'turret',
          mountStyle: 'steady_turret',
          size: 'medium',
          armorArc: 'left',
          arcCenter: -90 * HB.Math.DEG_TO_RAD,
          arcWidth: 210 * HB.Math.DEG_TO_RAD,
          turnRate: 1.38,
          linkedBank: true,
          pairId: 'sec_mid_stbd',
          defaultWeapon: 'plasma_battery',
          defaultGroup: 'secondary_bank'
        },
        {
          id: 'sec_mid_stbd',
          label: 'MID-STBD SECONDARY',
          x: -135,
          y: 98,
          kind: 'turret',
          mountStyle: 'steady_turret',
          size: 'medium',
          armorArc: 'right',
          arcCenter: 90 * HB.Math.DEG_TO_RAD,
          arcWidth: 210 * HB.Math.DEG_TO_RAD,
          turnRate: 1.38,
          linkedBank: true,
          pairId: 'sec_mid_port',
          defaultWeapon: 'plasma_battery',
          defaultGroup: 'secondary_bank'
        },
        {
          id: 'sec_aft_port',
          label: 'AFT-PORT SECONDARY',
          x: -665,
          y: -142,
          kind: 'turret',
          mountStyle: 'steady_turret',
          size: 'medium',
          armorArc: 'rear',
          arcCenter: -135 * HB.Math.DEG_TO_RAD,
          arcWidth: 225 * HB.Math.DEG_TO_RAD,
          turnRate: 1.38,
          linkedBank: true,
          pairId: 'sec_aft_stbd',
          defaultWeapon: 'plasma_battery',
          defaultGroup: 'secondary_bank'
        },
        {
          id: 'sec_aft_stbd',
          label: 'AFT-STBD SECONDARY',
          x: -665,
          y: 142,
          kind: 'turret',
          mountStyle: 'steady_turret',
          size: 'medium',
          armorArc: 'rear',
          arcCenter: 135 * HB.Math.DEG_TO_RAD,
          arcWidth: 225 * HB.Math.DEG_TO_RAD,
          turnRate: 1.38,
          linkedBank: true,
          pairId: 'sec_aft_port',
          defaultWeapon: 'plasma_battery',
          defaultGroup: 'secondary_bank'
        }
      ],
      // Pixel-measured barbette alignment for each faction's unique 1984 OVA Cruiser hull (4 LMB + 1 RMB + 6 MMB)
      factionMounts: {
        treaty: {
          broad_port: { x: -272, y: -222 },
          broad_stbd: { x: -272, y: 222 },
          broad_port_fore: { x: 160, y: -130 },
          broad_stbd_fore: { x: 160, y: 130 },
          dorsal_mid: { x: 82, y: 0 },
          steady_port: { x: 444, y: -96 },
          steady_stbd: { x: 444, y: 96 },
          sec_mid_port: { x: -135, y: -98 },
          sec_mid_stbd: { x: -135, y: 98 },
          sec_aft_port: { x: -665, y: -142 },
          sec_aft_stbd: { x: -665, y: 142 }
        },
        concord: {
          broad_port: { x: -418, y: -228 },
          broad_stbd: { x: -418, y: 228 },
          broad_port_fore: { x: -58, y: -148 },
          broad_stbd_fore: { x: -58, y: 148 },
          dorsal_mid: { x: 48, y: 0 },
          steady_port: { x: 234, y: -86 },
          steady_stbd: { x: 234, y: 86 },
          sec_mid_port: { x: 70, y: -134 },
          sec_mid_stbd: { x: 70, y: 134 },
          sec_aft_port: { x: -232, y: -96 },
          sec_aft_stbd: { x: -232, y: 96 }
        },
        freehold: {
          broad_port: { x: -88, y: -200 },
          broad_stbd: { x: -88, y: 200 },
          broad_port_fore: { x: 154, y: -148 },
          broad_stbd_fore: { x: 154, y: 148 },
          dorsal_mid: { x: -248, y: 0 },
          steady_port: { x: 470, y: -120 },
          steady_stbd: { x: 470, y: 120 },
          sec_mid_port: { x: 314, y: -148 },
          sec_mid_stbd: { x: 314, y: 148 },
          sec_aft_port: { x: -350, y: -164 },
          sec_aft_stbd: { x: -350, y: 164 }
        },
        union: {
          broad_port: { x: -268, y: -296 },
          broad_stbd: { x: -268, y: 296 },
          broad_port_fore: { x: 116, y: -198 },
          broad_stbd_fore: { x: 116, y: 198 },
          dorsal_mid: { x: 162, y: 0 },
          steady_port: { x: 398, y: -164 },
          steady_stbd: { x: 398, y: 164 },
          sec_mid_port: { x: 256, y: -198 },
          sec_mid_stbd: { x: 256, y: 198 },
          sec_aft_port: { x: -578, y: -222 },
          sec_aft_stbd: { x: -578, y: 222 }
        }
      },
      weaponLoadout: [
        'mass_driver',
        'mass_driver',
        'mass_driver',
        'mass_driver',
        'spinal_siege',
        'plasma_battery',
        'plasma_battery',
        'plasma_battery',
        'plasma_battery',
        'plasma_battery',
        'plasma_battery'
      ],
      subParts: []
    },

    freighter_mk1: {
      id: 'freighter_mk1',
      name: 'Hauler MK-I',
      shipClass: 'Freighter',
      isFreighter: true,

      // Armored industrial cargo transport (3-ship Convoy Escort / Raid objective)
      // Equipped with 360° 4-quadrant shields, rear-vulnerable engines, and 2 light dorsal PD turrets
      scale: 5.4,
      radius: 146,
      mass: 320,

      // Survival, Directional Armor & Engine Damage
      maxHull: 560,
      directionalArmor: {
        front: 55,
        left: 50,
        right: 50,
        rear: 38,
        armorRating: 8,
        frontHalfDeg: 35,
        rearHalfDeg: 35,
        mountDisableThreshold: 55,
        engineDisableThreshold: 55,
        rebootDelay: 2.5,
        rebootDuration: 26.0
      },
      maxEnergy: 335,
      energyRegenPerSec: 22,
      energyRegenDelay: 0.45,
      shieldHitRegenDelay: 6.0,
      kineticWeaponCostMult: 0,
      energyWeaponCostMult: 0,
      quadShields: {
        front: 95,
        left: 85,
        right: 85,
        rear: 70,
        rechargePoolPerSec: 18,
        downDuration: 7.5,
        highEnginesSpeedMult: 1.0
      },

      // Steady convoy cruise propulsion (~60-68 u/s; drops sharply when rear engines are damaged!)
      thrustForce: 16500,
      retroForce: 17000,
      boostForce: 16500,
      boostEnergyPerSec: 999,
      linearDrag: 0.34,
      maxCruiseSpeed: 68,
      maxBoostSpeed: 68,
      overspeedDrag: 3.4,

      turnAccel: 2.4,
      maxTurnRate: 0.58,
      angularDrag: 3.6,

      frontArcHalfAngle: 90 * HB.Math.DEG_TO_RAD,
      shieldRadius: 228,
      shieldUpkeepPerSec: 10,
      shieldEnergyPerDamage: 0.68,
      shieldMinActivateEnergy: 20,

      hardpoints: [],
      mounts: [
        {
          id: 'freighter_fore_pd',
          label: 'FORE DEFENSE TURRET',
          x: 56,
          y: 0,
          kind: 'turret',
          mountStyle: 'pd_turret',
          size: 'small',
          armorArc: 'front',
          arcCenter: 0,
          arcWidth: 230 * HB.Math.DEG_TO_RAD,
          turnRate: 2.6,
          defaultWeapon: 'ballistic_stream',
          defaultGroup: 'auto'
        },
        {
          id: 'freighter_aft_pd',
          label: 'AFT DEFENSE TURRET',
          x: -54,
          y: 0,
          kind: 'turret',
          mountStyle: 'pd_turret',
          size: 'small',
          armorArc: 'rear',
          arcCenter: Math.PI,
          arcWidth: 230 * HB.Math.DEG_TO_RAD,
          turnRate: 2.6,
          defaultWeapon: 'ballistic_stream',
          defaultGroup: 'auto'
        }
      ],
      weaponLoadout: ['ballistic_stream', 'ballistic_stream'],
      subParts: []
    },

    orbital_sat_mk1: {
      id: 'orbital_sat_mk1',
      name: 'Sentinel Satellite',
      shipClass: 'Satellite',
      isOrbitalBase: true,
      dualShieldArcs: true,
      baseTier: 'satellite',
      baseEngagementCap: 490,
      spinRate: 0.56,

      // Fighter-sized (1x) low-orbit defense satellite
      scale: 1.0,
      radius: 22,
      mass: 115,

      maxHull: 200,
      maxEnergy: 120,
      energyRegenPerSec: 20,
      energyRegenDelay: 1.5,

      thrustForce: 0,
      retroForce: 0,
      boostForce: 0,
      boostEnergyPerSec: 999,
      linearDrag: 0.08,
      maxCruiseSpeed: 150,
      maxBoostSpeed: 150,
      overspeedDrag: 1.0,

      turnAccel: 0,
      maxTurnRate: 2.2,
      angularDrag: 0.25,

      // Dual opposing 76° spinning shield arcs (152° total shield, 208° exposed hull gap!)
      frontArcHalfAngle: 38 * HB.Math.DEG_TO_RAD,
      shieldRadius: 34,
      shieldUpkeepPerSec: 1.2,
      shieldEnergyPerDamage: 0.78,
      shieldMinActivateEnergy: 24,

      hardpoints: [{ x: 0, y: 0 }],
      mounts: [
        {
          id: 'dorsal_turret',
          label: 'DORSAL SENTRY',
          size: 'small',
          kind: 'turret',
          x: 0,
          y: 0,
          arcCenter: 0,
          arcWidth: HB.Math.TWO_PI,
          turnRate: 3.4,
          defaultWeapon: 'plasma_cannon',
          defaultGroup: 'auto'
        }
      ],
      weaponLoadout: ['plasma_cannon'],
      subParts: []
    },

    orbital_outpost_mk1: {
      id: 'orbital_outpost_mk1',
      name: 'Aegis Outpost',
      shipClass: 'Outpost',
      isOrbitalBase: true,
      dualShieldArcs: true,
      baseTier: 'outpost',
      baseEngagementCap: 920,
      spinRate: 0.36,

      // Frigate-sized mid-orbit defense relay platform
      scale: 8.8,
      radius: 240,
      mass: 430,

      maxHull: 620,
      maxEnergy: 230,
      energyRegenPerSec: 30,
      energyRegenDelay: 1.65,

      thrustForce: 0,
      retroForce: 0,
      boostForce: 0,
      boostEnergyPerSec: 999,
      linearDrag: 0.06,
      maxCruiseSpeed: 130,
      maxBoostSpeed: 130,
      overspeedDrag: 1.0,

      turnAccel: 0,
      maxTurnRate: 1.6,
      angularDrag: 0.25,

      // Dual opposing 90° spinning shield arcs (180° total shield, 180° exposed docking trench!)
      frontArcHalfAngle: 45 * HB.Math.DEG_TO_RAD,
      shieldRadius: 325,
      shieldUpkeepPerSec: 1.8,
      shieldEnergyPerDamage: 0.74,
      shieldMinActivateEnergy: 38,

      hardpoints: [{ x: 0, y: 0 }],
      mounts: [
        {
          id: 'dorsal_core',
          label: 'CORE FLAK',
          size: 'medium',
          kind: 'turret',
          x: 0,
          y: 0,
          arcCenter: 0,
          arcWidth: HB.Math.TWO_PI,
          turnRate: 2.3,
          defaultWeapon: 'flak_cannon',
          defaultGroup: 'auto'
        },
        {
          id: 'pd_east',
          label: 'EAST PD',
          size: 'small',
          kind: 'turret',
          x: 158,
          y: 0,
          arcCenter: 0,
          arcWidth: 200 * HB.Math.DEG_TO_RAD,
          turnRate: 4.0,
          defaultWeapon: 'ballistic_stream',
          defaultGroup: 'auto'
        },
        {
          id: 'pd_west',
          label: 'WEST PD',
          size: 'small',
          kind: 'turret',
          x: -158,
          y: 0,
          arcCenter: Math.PI,
          arcWidth: 200 * HB.Math.DEG_TO_RAD,
          turnRate: 4.0,
          defaultWeapon: 'plasma_cannon',
          defaultGroup: 'auto'
        }
      ],
      weaponLoadout: ['flak_cannon', 'ballistic_stream', 'plasma_cannon'],
      subParts: []
    },

    orbital_bastion_mk1: {
      id: 'orbital_bastion_mk1',
      name: 'GSO Bastion',
      shipClass: 'Bastion',
      isOrbitalBase: true,
      dualShieldArcs: true,
      baseTier: 'bastion',
      baseEngagementCap: 1450,
      spinRate: 0.24,

      // Monumental geosynchronous orbital defense fortress
      scale: 20.5,
      radius: 520,
      mass: 1200,

      maxHull: 1450,
      maxEnergy: 400,
      energyRegenPerSec: 44,
      energyRegenDelay: 1.8,

      thrustForce: 0,
      retroForce: 0,
      boostForce: 0,
      boostEnergyPerSec: 999,
      linearDrag: 0.05,
      maxCruiseSpeed: 110,
      maxBoostSpeed: 110,
      overspeedDrag: 1.0,

      turnAccel: 0,
      maxTurnRate: 1.1,
      angularDrag: 0.25,

      // Dual opposing 104° spinning heavy shield arcs (208° shield, 152° exposed flank bays!)
      frontArcHalfAngle: 52 * HB.Math.DEG_TO_RAD,
      shieldRadius: 675,
      shieldUpkeepPerSec: 2.4,
      shieldEnergyPerDamage: 0.70,
      shieldMinActivateEnergy: 56,

      hardpoints: [{ x: 0, y: 0 }],
      mounts: [
        {
          id: 'pod_north',
          label: 'NORTH FLAK',
          size: 'medium',
          kind: 'turret',
          x: 0,
          y: -278,
          arcCenter: -Math.PI * 0.5,
          arcWidth: 230 * HB.Math.DEG_TO_RAD,
          turnRate: 1.9,
          defaultWeapon: 'flak_cannon',
          defaultGroup: 'auto'
        },
        {
          id: 'pod_south',
          label: 'SOUTH REPULSOR',
          size: 'medium',
          kind: 'turret',
          x: 0,
          y: 278,
          arcCenter: Math.PI * 0.5,
          arcWidth: 230 * HB.Math.DEG_TO_RAD,
          turnRate: 2.1,
          defaultWeapon: 'repulsor_cone',
          defaultGroup: 'auto'
        },
        {
          id: 'pd_east',
          label: 'EAST PD',
          size: 'small',
          kind: 'turret',
          x: 358,
          y: 0,
          arcCenter: 0,
          arcWidth: 210 * HB.Math.DEG_TO_RAD,
          turnRate: 4.2,
          defaultWeapon: 'plasma_cannon',
          defaultGroup: 'auto'
        },
        {
          id: 'pd_west',
          label: 'WEST PD',
          size: 'small',
          kind: 'turret',
          x: -358,
          y: 0,
          arcCenter: Math.PI,
          arcWidth: 210 * HB.Math.DEG_TO_RAD,
          turnRate: 4.2,
          defaultWeapon: 'ballistic_stream',
          defaultGroup: 'auto'
        }
      ],
      weaponLoadout: ['flak_cannon', 'repulsor_cone', 'plasma_cannon', 'ballistic_stream'],
      subParts: []
    },

    siege_bastion_mk1: {
      id: 'siege_bastion_mk1',
      name: 'Siege Bastion',
      shipClass: 'Bastion',
      isOrbitalBase: true,
      isSiegeBastion: true,
      dualShieldArcs: true,
      baseTier: 'bastion',
      baseEngagementCap: 1850,
      spinRate: 0.22,

      // Monumental Hardened Fortress Bastion objective for Orbital Siege (towers over 1800px Cruisers)
      scale: 26.5,
      radius: 680,
      mass: 1650,

      maxHull: 4150,
      maxEnergy: 750,
      energyRegenPerSec: 105,
      energyRegenDelay: 1.4,

      thrustForce: 0,
      retroForce: 0,
      boostForce: 0,
      boostEnergyPerSec: 999,
      linearDrag: 0.05,
      maxCruiseSpeed: 110,
      maxBoostSpeed: 110,
      overspeedDrag: 1.0,

      turnAccel: 0,
      maxTurnRate: 1.0,
      angularDrag: 0.25,

      // Dual opposing 106° spinning heavy shield arcs (212° shielded, 148° exposed flank weapon bays)
      frontArcHalfAngle: 53 * HB.Math.DEG_TO_RAD,
      shieldRadius: 880,
      shieldUpkeepPerSec: 0,
      shieldEnergyPerDamage: 0.42,
      shieldMinActivateEnergy: 70,

      hardpoints: [{ x: 0, y: 0 }],
      mounts: [
        {
          id: 'pod_north',
          label: 'NORTH FLAK',
          size: 'medium',
          kind: 'turret',
          x: 0,
          y: -352,
          arcCenter: -Math.PI * 0.5,
          arcWidth: 250 * HB.Math.DEG_TO_RAD,
          turnRate: 2.3,
          defaultWeapon: 'flak_cannon',
          defaultGroup: 'auto'
        },
        {
          id: 'pod_south',
          label: 'SOUTH REPULSOR',
          size: 'medium',
          kind: 'turret',
          x: 0,
          y: 352,
          arcCenter: Math.PI * 0.5,
          arcWidth: 250 * HB.Math.DEG_TO_RAD,
          turnRate: 2.4,
          defaultWeapon: 'repulsor_cone',
          defaultGroup: 'auto'
        },
        {
          id: 'pod_ne',
          label: 'DORSAL LANCE',
          size: 'medium',
          kind: 'turret',
          x: 254,
          y: -232,
          arcCenter: -Math.PI * 0.25,
          arcWidth: 240 * HB.Math.DEG_TO_RAD,
          turnRate: 2.2,
          defaultWeapon: 'particle_lance',
          defaultGroup: 'auto'
        },
        {
          id: 'pod_sw',
          label: 'VENTRAL MORTAR',
          size: 'medium',
          kind: 'turret',
          x: -254,
          y: 232,
          arcCenter: Math.PI * 0.75,
          arcWidth: 240 * HB.Math.DEG_TO_RAD,
          turnRate: 2.2,
          defaultWeapon: 'plasma_mortar',
          defaultGroup: 'auto'
        },
        {
          id: 'pd_east',
          label: 'EAST PD',
          size: 'small',
          kind: 'turret',
          x: 448,
          y: 0,
          arcCenter: 0,
          arcWidth: 240 * HB.Math.DEG_TO_RAD,
          turnRate: 4.8,
          defaultWeapon: 'plasma_cannon',
          defaultGroup: 'auto'
        },
        {
          id: 'pd_west',
          label: 'WEST PD',
          size: 'small',
          kind: 'turret',
          x: -448,
          y: 0,
          arcCenter: Math.PI,
          arcWidth: 240 * HB.Math.DEG_TO_RAD,
          turnRate: 4.8,
          defaultWeapon: 'ballistic_stream',
          defaultGroup: 'auto'
        }
      ],
      weaponLoadout: [
        'flak_cannon',
        'repulsor_cone',
        'particle_lance',
        'plasma_mortar',
        'plasma_cannon',
        'ballistic_stream'
      ],
      subParts: []
    }
  };

  /** Ready-to-fly Fighter Presets for Preset-First Refit UI (LMB = Primary Gun · RMB = Strike/Tactical) */
  const FIGHTER_PRESETS = {
    dogfighter: {
      id: 'dogfighter',
      label: 'INTERCEPTOR',
      role: 'Multi-Role',
      summary: 'Plasma Pulse (LMB) · Salvo Rockets (RMB Heavy) · Balanced frontline interceptor',
      primary: 'plasma_cannon',
      secondary: 'dumbfire_rocket',
      subsystems: { reactor: 'balanced', engine: 'balanced', armor: 'standard' }
    },
    swarm_striker: {
      id: 'swarm_striker',
      label: 'SWARM STRIKER',
      role: 'Flanker',
      summary: 'Plasma Pulse (LMB) · 4x Swarm Missiles (RMB Homing) · Homing flanker & pursuer',
      primary: 'plasma_cannon',
      secondary: 'swarm_missile',
      subsystems: { reactor: 'high_capacity', engine: 'high_speed', armor: 'standard' }
    },
    close_brawler: {
      id: 'close_brawler',
      label: 'MINE TRAPPER',
      role: 'Area Denial',
      summary: 'Energy Orb (LMB Heavy) · Drift Mines (RMB Trap) · Close-range ambush & choke-point trapper',
      primary: 'energy_orb',
      secondary: 'drift_mine',
      subsystems: { reactor: 'fast_recharge', engine: 'agile', armor: 'heavy' }
    },
    shield_hunter: {
      id: 'shield_hunter',
      label: 'ESCORT HUNTER',
      role: 'Anti-Escort',
      summary: 'Autocannon (LMB Rapid) · 4x Swarm Missiles (RMB Homing) · Missile-sweeping escort & fighter hunter',
      primary: 'ballistic_stream',
      secondary: 'swarm_missile',
      subsystems: { reactor: 'fast_recharge', engine: 'high_speed', armor: 'standard' }
    },
    ion_disruptor: {
      id: 'ion_disruptor',
      label: 'ION RAIDER',
      role: 'Subsystem Hunter',
      summary: 'Ion Blaster (LMB No-Shield) · Salvo Rockets (RMB Heavy) · Disables exposed warship mounts & engines',
      primary: 'ion_blaster',
      secondary: 'dumbfire_rocket',
      subsystems: { reactor: 'fast_recharge', engine: 'agile', armor: 'standard' }
    }
  };

  /** Ready-to-fly Strike Bomber Blueprint Presets (LMB = Nose Gun · RMB = Medium Strike Bay · MMB/Space = Manual Aft Tail Turret) */
  const BOMBER_PRESETS = {
    torpedo_striker: {
      id: 'torpedo_striker',
      label: 'THERMITE STRIKER',
      role: 'Anti-Capital',
      summary: 'Plasma Cannon (LMB) · Thermite Torpedo (RMB) · Heavy Rotary Tail (MMB)',
      mounts: {
        nose_gun: { weaponId: 'plasma_cannon', group: 'primary' },
        strike_bay: { weaponId: 'siege_torpedo', group: 'secondary' },
        tail_gunner: { weaponId: 'heavy_rotary', group: 'secondary_bank' }
      },
      subsystems: { reactor: 'high_capacity', engine: 'high_speed', armor: 'heavy' }
    },
    shield_breaker: {
      id: 'shield_breaker',
      label: 'AIRBURST STRIKER',
      role: 'Area Siege',
      summary: 'Plasma Cannon (LMB) · Airburst Howitzer (RMB) · Flak Curtain Tail (MMB)',
      mounts: {
        nose_gun: { weaponId: 'plasma_cannon', group: 'primary' },
        strike_bay: { weaponId: 'airburst_howitzer', group: 'secondary' },
        tail_gunner: { weaponId: 'flak_cannon', group: 'secondary_bank' }
      },
      subsystems: { reactor: 'fast_recharge', engine: 'balanced', armor: 'heavy' }
    },
    salvo_carpet: {
      id: 'salvo_carpet',
      label: 'MLRS RAIDER',
      role: 'Convoy Raider',
      summary: 'Plasma Cannon (LMB) · 8x Tracking MLRS (RMB) · Interceptor Pods Tail (MMB)',
      mounts: {
        nose_gun: { weaponId: 'plasma_cannon', group: 'primary' },
        strike_bay: { weaponId: 'mlrs_barrage', group: 'secondary' },
        tail_gunner: { weaponId: 'interceptor_pods', group: 'secondary_bank' }
      },
      subsystems: { reactor: 'high_capacity', engine: 'high_speed', armor: 'standard' }
    },
    rail_breacher: {
      id: 'rail_breacher',
      label: 'FLANKER STRIKER',
      role: 'Shield-Wrap Strike',
      summary: 'Plasma Cannon (LMB) · Curving Flanker Missiles (RMB) · Plasma Battery Tail (MMB)',
      mounts: {
        nose_gun: { weaponId: 'plasma_cannon', group: 'primary' },
        strike_bay: { weaponId: 'flanker_missiles', group: 'secondary' },
        tail_gunner: { weaponId: 'plasma_battery', group: 'secondary_bank' }
      },
      subsystems: { reactor: 'fast_recharge', engine: 'agile', armor: 'standard' }
    }
  };

  /** Ready-to-fly Corvette Blueprint Presets (LMB = Fore Knockout · RMB = Tactical Bay · MMB/Space = 2x Linked Secondary Bank) */
  const CORVETTE_PRESETS = {
    escort_flak: {
      id: 'escort_flak',
      label: 'VANGUARD SNIPER',
      role: 'Stand-Off',
      summary: 'Railgun (LMB) · Shield Disruptor (RMB) · Plasma Battery Bank (MMB)',
      mounts: {
        bow_port: { weaponId: 'railgun', group: 'primary' },
        bow_stbd: { weaponId: 'shield_disruptor', group: 'secondary' },
        wing_port: { weaponId: 'plasma_battery', group: 'secondary_bank' },
        wing_stbd: { weaponId: 'plasma_battery', group: 'secondary_bank' }
      },
      subsystems: { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'standard' }
    },
    gravity_brawler: {
      id: 'gravity_brawler',
      label: 'BREACH BRAWLER',
      role: 'Brawler',
      summary: 'Twin Cannon (LMB) · Breacher Pod (RMB) · Heavy Rotary Bank (MMB)',
      mounts: {
        bow_port: { weaponId: 'twin_cannon', group: 'primary' },
        bow_stbd: { weaponId: 'breacher_pod', group: 'secondary' },
        wing_port: { weaponId: 'heavy_rotary', group: 'secondary_bank' },
        wing_stbd: { weaponId: 'heavy_rotary', group: 'secondary_bank' }
      },
      subsystems: { reactor: 'high_capacity', engine: 'agile', shield: 'wide_arc', armor: 'heavy' }
    },
    storm_mortar: {
      id: 'storm_mortar',
      label: 'AIRBURST PICKET',
      role: 'Zone Flak',
      summary: 'Airburst Howitzer (LMB) · Flechette Cannon (RMB) · Flak Curtain Bank (MMB)',
      mounts: {
        bow_port: { weaponId: 'airburst_howitzer', group: 'primary' },
        bow_stbd: { weaponId: 'flechette_cannon', group: 'secondary' },
        wing_port: { weaponId: 'flak_cannon', group: 'secondary_bank' },
        wing_stbd: { weaponId: 'flak_cannon', group: 'secondary_bank' }
      },
      subsystems: { reactor: 'high_capacity', engine: 'agile', shield: 'standard', armor: 'standard' }
    },
    siege_barrage: {
      id: 'siege_barrage',
      label: 'THERMITE RAIDER',
      role: 'Burn Siege',
      summary: 'Thermite Torpedo (LMB) · 8x MLRS Saturation (RMB) · Interceptor Pods (MMB)',
      mounts: {
        bow_port: { weaponId: 'siege_torpedo', group: 'primary' },
        bow_stbd: { weaponId: 'mlrs_barrage', group: 'secondary' },
        wing_port: { weaponId: 'interceptor_pods', group: 'secondary_bank' },
        wing_stbd: { weaponId: 'interceptor_pods', group: 'secondary_bank' }
      },
      subsystems: { reactor: 'high_capacity', engine: 'balanced', shield: 'wide_arc', armor: 'heavy' }
    },
    lance_rotary: {
      id: 'lance_rotary',
      label: 'CORSAIR SALVO',
      role: 'Mine Trap',
      summary: 'Rocket Salvo (LMB 6x) · Mine Launcher (RMB) · Flak Curtain Bank (MMB)',
      mounts: {
        bow_port: { weaponId: 'rocket_salvo', group: 'primary' },
        bow_stbd: { weaponId: 'mine_launcher', group: 'secondary' },
        wing_port: { weaponId: 'flak_cannon', group: 'secondary_bank' },
        wing_stbd: { weaponId: 'flak_cannon', group: 'secondary_bank' }
      },
      subsystems: { reactor: 'fast_recharge', engine: 'high_speed', shield: 'standard', armor: 'standard' }
    },
    railgun_sniper: {
      id: 'railgun_sniper',
      label: 'BURST FLANKER',
      role: 'Hitscan',
      summary: 'Burst Laser (LMB) · Flanker Missiles (RMB) · Cutting Beam Bank (MMB)',
      mounts: {
        bow_port: { weaponId: 'particle_lance', group: 'primary' },
        bow_stbd: { weaponId: 'flanker_missiles', group: 'secondary' },
        wing_port: { weaponId: 'channeled_laser', group: 'secondary_bank' },
        wing_stbd: { weaponId: 'channeled_laser', group: 'secondary_bank' }
      },
      subsystems: { reactor: 'fast_recharge', engine: 'high_speed', shield: 'focused', armor: 'standard' }
    },
    siphon_duelist: {
      id: 'siphon_duelist',
      label: 'ION DUELIST',
      role: 'Ion Fry',
      summary: 'Plasma Bolt (LMB) · Ion Beam (RMB Fry) · Cutting Beam Bank (MMB)',
      mounts: {
        bow_port: { weaponId: 'plasma_bolt', group: 'primary' },
        bow_stbd: { weaponId: 'siphon_tether', group: 'secondary' },
        wing_port: { weaponId: 'channeled_laser', group: 'secondary_bank' },
        wing_stbd: { weaponId: 'channeled_laser', group: 'secondary_bank' }
      },
      subsystems: { reactor: 'high_capacity', engine: 'agile', shield: 'focused', armor: 'heavy' }
    },
    beam_repulsor: {
      id: 'beam_repulsor',
      label: 'CLOAK SKIRMISHER',
      role: 'Stealth Burn',
      summary: 'Plasma Jet (LMB Scorch) · Cloak Field (RMB) · Heavy Rotary Bank (MMB)',
      mounts: {
        bow_port: { weaponId: 'plasma_jet', group: 'primary' },
        bow_stbd: { weaponId: 'cloak_field', group: 'secondary' },
        wing_port: { weaponId: 'heavy_rotary', group: 'secondary_bank' },
        wing_stbd: { weaponId: 'heavy_rotary', group: 'secondary_bank' }
      },
      subsystems: { reactor: 'fast_recharge', engine: 'agile', shield: 'wide_arc', armor: 'standard' }
    }
  };

  /** Ready-to-fly 6x Frigate Blueprint Presets (LMB = Independent Port/Stbd Broadsides · RMB = Tactical Bay · STEADY = Fore Auto-Turret · AUTO = 5x PD) */
  const FRIGATE_PRESETS = {
    broadside_brawler: {
      id: 'broadside_brawler',
      label: 'AEGIS LINE',
      role: 'Stand-Off',
      summary: 'Railguns (LMB) · Shield Disruptor (RMB) · Plasma Battery Bank (MMB)',
      mounts: {
        dorsal_fore: { weaponId: 'plasma_battery', group: 'secondary_bank' },
        sec_aft: { weaponId: 'plasma_battery', group: 'secondary_bank' },
        dorsal_mid: { weaponId: 'shield_disruptor', group: 'secondary' },
        broad_port: { weaponId: 'railgun', group: 'primary' },
        broad_stbd: { weaponId: 'railgun', group: 'primary' }
      },
      subsystems: { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'standard' }
    },
    lance_escort: {
      id: 'lance_escort',
      label: 'BREACH IRONCLAD',
      role: 'Brawler',
      summary: 'Twin Cannons (LMB) · Breacher Pod (RMB) · Heavy Rotary Bank (MMB)',
      mounts: {
        dorsal_fore: { weaponId: 'heavy_rotary', group: 'secondary_bank' },
        sec_aft: { weaponId: 'heavy_rotary', group: 'secondary_bank' },
        dorsal_mid: { weaponId: 'breacher_pod', group: 'secondary' },
        broad_port: { weaponId: 'twin_cannon', group: 'primary' },
        broad_stbd: { weaponId: 'twin_cannon', group: 'primary' }
      },
      subsystems: { reactor: 'fast_recharge', engine: 'balanced', shield: 'focused', armor: 'heavy' }
    },
    siphon_fortress: {
      id: 'siphon_fortress',
      label: 'AIRBURST FLANKER',
      role: 'Artillery',
      summary: 'Airburst Howitzers (LMB) · Flanker Missiles (RMB) · Interceptor Pods (MMB)',
      mounts: {
        dorsal_fore: { weaponId: 'interceptor_pods', group: 'secondary_bank' },
        sec_aft: { weaponId: 'interceptor_pods', group: 'secondary_bank' },
        dorsal_mid: { weaponId: 'flanker_missiles', group: 'secondary' },
        broad_port: { weaponId: 'airburst_howitzer', group: 'primary' },
        broad_stbd: { weaponId: 'airburst_howitzer', group: 'primary' }
      },
      subsystems: { reactor: 'high_capacity', engine: 'agile', shield: 'wide_arc', armor: 'heavy' }
    },
    siege_artillery: {
      id: 'siege_artillery',
      label: 'THERMITE SIEGE',
      role: 'Burn Siege',
      summary: 'Thermite Torpedoes (LMB) · 8x MLRS Wave (RMB) · Heavy Rotary Bank (MMB)',
      mounts: {
        dorsal_fore: { weaponId: 'heavy_rotary', group: 'secondary_bank' },
        sec_aft: { weaponId: 'heavy_rotary', group: 'secondary_bank' },
        dorsal_mid: { weaponId: 'mlrs_barrage', group: 'secondary' },
        broad_port: { weaponId: 'siege_torpedo', group: 'primary' },
        broad_stbd: { weaponId: 'siege_torpedo', group: 'primary' }
      },
      subsystems: { reactor: 'high_capacity', engine: 'balanced', shield: 'wide_arc', armor: 'heavy' }
    },
    rocket_salvo_line: {
      id: 'rocket_salvo_line',
      label: 'SALVO CORSAIR',
      role: 'Anti-Swarm',
      summary: 'Rocket Salvos (LMB) · Flechette Cannon (RMB) · Flak Curtain Bank (MMB)',
      mounts: {
        dorsal_fore: { weaponId: 'flak_cannon', group: 'secondary_bank' },
        sec_aft: { weaponId: 'flak_cannon', group: 'secondary_bank' },
        dorsal_mid: { weaponId: 'flechette_cannon', group: 'secondary' },
        broad_port: { weaponId: 'rocket_salvo', group: 'primary' },
        broad_stbd: { weaponId: 'rocket_salvo', group: 'primary' }
      },
      subsystems: { reactor: 'balanced', engine: 'high_speed', shield: 'standard', armor: 'standard' }
    },
    beam_guardian: {
      id: 'beam_guardian',
      label: 'BURST & ION',
      role: 'Ion Fry',
      summary: 'Burst Lasers (LMB) · Ion Beam (RMB) · Cutting Beam Bank (MMB)',
      mounts: {
        dorsal_fore: { weaponId: 'channeled_laser', group: 'secondary_bank' },
        sec_aft: { weaponId: 'channeled_laser', group: 'secondary_bank' },
        dorsal_mid: { weaponId: 'siphon_tether', group: 'secondary' },
        broad_port: { weaponId: 'particle_lance', group: 'primary' },
        broad_stbd: { weaponId: 'particle_lance', group: 'primary' }
      },
      subsystems: { reactor: 'high_capacity', engine: 'agile', shield: 'wide_arc', armor: 'heavy' }
    },
    tempo_cruiser: {
      id: 'tempo_cruiser',
      label: 'PULSE VANGUARD',
      role: 'Tempo',
      summary: 'Plasma Bolts (LMB) · Flanker Missiles (RMB) · Cutting Beam Bank (MMB)',
      mounts: {
        dorsal_fore: { weaponId: 'channeled_laser', group: 'secondary_bank' },
        sec_aft: { weaponId: 'channeled_laser', group: 'secondary_bank' },
        dorsal_mid: { weaponId: 'flanker_missiles', group: 'secondary' },
        broad_port: { weaponId: 'plasma_bolt', group: 'primary' },
        broad_stbd: { weaponId: 'plasma_bolt', group: 'primary' }
      },
      subsystems: { reactor: 'fast_recharge', engine: 'high_speed', shield: 'focused', armor: 'standard' }
    },
    plasma_brawler: {
      id: 'plasma_brawler',
      label: 'SCORCH & MINES',
      role: 'Mine Trap',
      summary: 'Plasma Jets (LMB Burn) · Mine Launcher (RMB) · Interceptor Pods (MMB)',
      mounts: {
        dorsal_fore: { weaponId: 'interceptor_pods', group: 'secondary_bank' },
        sec_aft: { weaponId: 'interceptor_pods', group: 'secondary_bank' },
        dorsal_mid: { weaponId: 'mine_launcher', group: 'secondary' },
        broad_port: { weaponId: 'plasma_jet', group: 'primary' },
        broad_stbd: { weaponId: 'plasma_jet', group: 'primary' }
      },
      subsystems: { reactor: 'balanced', engine: 'agile', shield: 'standard', armor: 'heavy' }
    }
  };

  /** Ready-to-fly Destroyer Blueprint Presets (LMB = Twin Forward Prow M Batteries · RMB = Cloak / Tactical Bay · MMB/Space = 2x Linked Secondary Bank) */
  const DESTROYER_PRESETS = {
    ghost_sub: {
      id: 'ghost_sub',
      label: 'GHOST SUB',
      role: 'Stealth Torp',
      summary: 'Twin Thermite Torpedoes (LMB) · Cloak Field (RMB) · Plasma Battery Bank (MMB)',
      mounts: {
        prow_port: { weaponId: 'siege_torpedo', group: 'primary' },
        prow_stbd: { weaponId: 'siege_torpedo', group: 'primary' },
        dorsal_mid: { weaponId: 'cloak_field', group: 'secondary' },
        steady_port: { weaponId: 'plasma_battery', group: 'secondary_bank' },
        steady_stbd: { weaponId: 'plasma_battery', group: 'secondary_bank' }
      },
      subsystems: { reactor: 'balanced', engine: 'high_speed', shield: 'standard', armor: 'standard' }
    },
    rail_lancer: {
      id: 'rail_lancer',
      label: 'RAIL LANCER',
      role: 'Stealth Sniper',
      summary: 'Twin Railguns (LMB) · Cloak Field (RMB) · Interceptor Pods (MMB)',
      mounts: {
        prow_port: { weaponId: 'railgun', group: 'primary' },
        prow_stbd: { weaponId: 'railgun', group: 'primary' },
        dorsal_mid: { weaponId: 'cloak_field', group: 'secondary' },
        steady_port: { weaponId: 'interceptor_pods', group: 'secondary_bank' },
        steady_stbd: { weaponId: 'interceptor_pods', group: 'secondary_bank' }
      },
      subsystems: { reactor: 'balanced', engine: 'agile', shield: 'standard', armor: 'standard' }
    },
    breach_hound: {
      id: 'breach_hound',
      label: 'BREACH HOUND',
      role: 'Prow Brawler',
      summary: '2× Twin Cannons (LMB) · Breacher Pod (RMB) · Heavy Rotary Bank (MMB)',
      mounts: {
        prow_port: { weaponId: 'twin_cannon', group: 'primary' },
        prow_stbd: { weaponId: 'twin_cannon', group: 'primary' },
        dorsal_mid: { weaponId: 'breacher_pod', group: 'secondary' },
        steady_port: { weaponId: 'heavy_rotary', group: 'secondary_bank' },
        steady_stbd: { weaponId: 'heavy_rotary', group: 'secondary_bank' }
      },
      subsystems: { reactor: 'balanced', engine: 'balanced', shield: 'focused', armor: 'standard' }
    },
    ion_stalker: {
      id: 'ion_stalker',
      label: 'SHIELD STALKER',
      role: 'Shield Striker',
      summary: 'Twin Particle Lances (LMB) · Shield Disruptor (RMB) · Cutting Beam Bank (MMB)',
      mounts: {
        prow_port: { weaponId: 'particle_lance', group: 'primary' },
        prow_stbd: { weaponId: 'particle_lance', group: 'primary' },
        dorsal_mid: { weaponId: 'shield_disruptor', group: 'secondary' },
        steady_port: { weaponId: 'channeled_laser', group: 'secondary_bank' },
        steady_stbd: { weaponId: 'channeled_laser', group: 'secondary_bank' }
      },
      subsystems: { reactor: 'balanced', engine: 'agile', shield: 'standard', armor: 'standard' }
    }
  };

  const CRUISER_SEC_BANK_IDS = [
    'steady_port',
    'steady_stbd',
    'sec_mid_port',
    'sec_mid_stbd',
    'sec_aft_port',
    'sec_aft_stbd'
  ];

  function buildCruiserPresetMounts(broadWeapon, dorsalWeapon, secWeapon, foreBroadWeapon) {
    const fw = foreBroadWeapon || broadWeapon;
    const m = {
      broad_port: { weaponId: broadWeapon, group: 'primary' },
      broad_stbd: { weaponId: broadWeapon, group: 'primary' },
      broad_port_fore: { weaponId: fw, group: 'primary' },
      broad_stbd_fore: { weaponId: fw, group: 'primary' },
      dorsal_mid: { weaponId: dorsalWeapon, group: 'secondary' }
    };
    for (let i = 0; i < CRUISER_SEC_BANK_IDS.length; i++) {
      m[CRUISER_SEC_BANK_IDS[i]] = { weaponId: secWeapon, group: 'secondary_bank' };
    }
    return m;
  }

  /** Ready-to-fly Cruiser Blueprint Presets (LMB = 4x Large Broadsides · RMB = Large Tactical Bay · MMB = 6x Multi-Turret Volley Bank) */
  const CRUISER_PRESETS = {
    line_breaker: {
      id: 'line_breaker',
      label: 'LINE BREAKER',
      role: 'Spinal Dreadnought',
      summary: '4x Mass Drivers (LMB) · Spinal Siege Cannon (RMB) · 6x Plasma Volley Bank (MMB)',
      mounts: buildCruiserPresetMounts('mass_driver', 'spinal_siege', 'plasma_battery'),
      subsystems: { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'standard' }
    },
    photon_flagship: {
      id: 'photon_flagship',
      label: 'PLASMA DREADNOUGHT',
      role: 'Torpedo Brawler',
      summary: '4x Photon Torpedoes (LMB) · Plasma Torpedo (RMB) · 6x Heavy Rotary Bank (MMB)',
      mounts: buildCruiserPresetMounts('photon_torpedo', 'plasma_torpedo', 'heavy_rotary'),
      subsystems: { reactor: 'balanced', engine: 'high_speed', shield: 'standard', armor: 'heavy' }
    },
    lance_command: {
      id: 'lance_command',
      label: 'PULSAR SOVEREIGN',
      role: 'ISC Standoff Cruiser',
      summary: '4x Heavy Lances (LMB) · PPD Pulsar (RMB) · 6x Interceptor Pods (MMB)',
      mounts: buildCruiserPresetMounts('heavy_lance', 'ppd_pulsar', 'interceptor_pods'),
      subsystems: { reactor: 'balanced', engine: 'agile', shield: 'standard', armor: 'standard' }
    },
    hellbore_raider: {
      id: 'hellbore_raider',
      label: 'HELLBORE RAIDER',
      role: 'Enveloping Shield-Cracker',
      summary: '4x Photon Torpedoes (LMB) · Hellbore (RMB) · 6x Plasma Volley Bank (MMB)',
      mounts: buildCruiserPresetMounts('photon_torpedo', 'hellbore', 'plasma_battery'),
      subsystems: { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'standard' }
    },
    macross_carrier: {
      id: 'macross_carrier',
      label: 'MACROSS BARRAGE',
      role: '32-VLS Missile Battleship',
      summary: '4x Heavy Lances (LMB) · 32x Macross VLS Swarm (RMB) · 6x Flak Wall Bank (MMB)',
      mounts: buildCruiserPresetMounts('heavy_lance', 'macross_swarm', 'flak_cannon'),
      subsystems: { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'standard' }
    },
    siege_mortar: {
      id: 'siege_mortar',
      label: 'SIEGE MORTAR',
      role: 'Tractor Bombard',
      summary: '4x Plasma Mortars (LMB) · Tractor Beam (RMB) · 6x Flak Wall Bank (MMB)',
      mounts: buildCruiserPresetMounts('plasma_mortar', 'tractor_beam', 'flak_cannon'),
      subsystems: { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'heavy' }
    },
    ion_sovereign: {
      id: 'ion_sovereign',
      label: 'ION SOVEREIGN',
      role: 'System-Fry Flagship',
      summary: '4x Mass Drivers (LMB) · Capital Ion (RMB) · 6x Cutting Beam Array (MMB)',
      mounts: buildCruiserPresetMounts('mass_driver', 'capital_ion', 'channeled_laser'),
      subsystems: { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'standard' }
    }
  };

  function getShipDef(shipId) {
    return SHIPS[shipId] || SHIPS.fighter_mk1;
  }

  /**
   * Resolves a ShipDef's mounts with faction-specific barbette coordinates (when defined),
   * keeping each faction's Cruiser turrets locked onto its unique painted hull barbettes.
   */
  function resolveShipMounts(shipDef, factionId) {
    if (!shipDef || !Array.isArray(shipDef.mounts)) return [];
    const fid = factionId || shipDef.factionId || null;
    const overrides = fid && shipDef.factionMounts ? shipDef.factionMounts[fid] : null;
    if (!overrides) return shipDef.mounts;
    return shipDef.mounts.map((m) => {
      const ov = overrides[m.id];
      return ov ? Object.assign({}, m, ov) : m;
    });
  }

  function cloneBomberPresetMounts(presetId) {
    const preset = BOMBER_PRESETS[presetId] || BOMBER_PRESETS.torpedo_striker;
    const out = {};
    const keys = Object.keys(preset.mounts);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      out[k] = Object.assign({}, preset.mounts[k]);
    }
    return out;
  }

  function cloneCorvettePresetMounts(presetId) {
    const preset = CORVETTE_PRESETS[presetId] || CORVETTE_PRESETS.escort_flak;
    const out = {};
    const keys = Object.keys(preset.mounts);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      out[k] = Object.assign({}, preset.mounts[k]);
    }
    return out;
  }

  function cloneFrigatePresetMounts(presetId) {
    const preset = FRIGATE_PRESETS[presetId] || FRIGATE_PRESETS.broadside_brawler;
    const out = {};
    const keys = Object.keys(preset.mounts);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      out[k] = Object.assign({}, preset.mounts[k]);
    }
    return out;
  }

  function cloneDestroyerPresetMounts(presetId) {
    const preset = DESTROYER_PRESETS[presetId] || DESTROYER_PRESETS.ghost_sub;
    const out = {};
    const keys = Object.keys(preset.mounts);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      out[k] = Object.assign({}, preset.mounts[k]);
    }
    return out;
  }

  function cloneCruiserPresetMounts(presetId) {
    const preset = CRUISER_PRESETS[presetId] || CRUISER_PRESETS.line_breaker;
    const out = {};
    const keys = Object.keys(preset.mounts);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      out[k] = Object.assign({}, preset.mounts[k]);
    }
    return out;
  }

  /**
   * Pure helper: returns a fresh computed ShipDef combining SHIPS[baseDefId],
   * optional Aravel faction identity (treaty | concord | freehold | union),
   * and Layer 1 Subsystems ({ reactor, engine, shield, armor }).
   * Never mutates the base SHIPS registry entry.
   */
  function buildEffectiveShipDef(baseDefId, subsystemSelection, factionId) {
    const rawBase = getShipDef(baseDefId);
    const base =
      factionId && HB.Factions && typeof HB.Factions.applyFactionToDef === 'function'
        ? HB.Factions.applyFactionToDef(rawBase, factionId)
        : rawBase;
    const hasShield = base.hasShield !== false;
    const hasTurrets =
      HB.Data && typeof HB.Data.shipHasTurrets === 'function'
        ? HB.Data.shipHasTurrets(base)
        : Boolean(Array.isArray(base.mounts) && base.mounts.some((m) => m.kind === 'turret'));
    const hasSubsystems = Boolean(HB.Data && HB.Data.SUBSYSTEMS && HB.Data.normalizeSubsystems);
    const norm = hasSubsystems
      ? HB.Data.normalizeSubsystems(subsystemSelection, factionId)
      : {
          reactor: 'balanced',
          engine: 'balanced',
          shield: 'standard',
          armor: 'standard',
          targeting: 'standard'
        };

    const reactorOpt = hasSubsystems ? HB.Data.getSubsystemOption('reactor', norm.reactor) : null;
    const engineOpt = hasSubsystems ? HB.Data.getSubsystemOption('engine', norm.engine) : null;
    const shieldOpt =
      hasSubsystems && hasShield ? HB.Data.getSubsystemOption('shield', norm.shield) : null;
    const armorOpt = hasSubsystems ? HB.Data.getSubsystemOption('armor', norm.armor) : null;
    const targetingOpt =
      hasSubsystems && hasTurrets ? HB.Data.getSubsystemOption('targeting', norm.targeting) : null;

    const rMods = (reactorOpt && reactorOpt.mods) || {};
    const eMods = (engineOpt && engineOpt.mods) || {};
    const sMods = (shieldOpt && shieldOpt.mods) || {};
    const aMods = (armorOpt && armorOpt.mods) || {};
    const tMods = (targetingOpt && targetingOpt.mods) || {};

    const roundClean = (v) => Math.round(v * 10000) / 10000;
    const frontArcHalfDeg = !hasShield
      ? 0
      : !base.isOrbitalBase && sMods.frontArcDeg !== undefined
        ? sMods.frontArcDeg
        : Math.round(base.frontArcHalfAngle * HB.Math.RAD_TO_DEG);

    // Optional "Run Hot" reactor profile (only active on Overclocked / Liturgical Core / Surge Capacitor)
    const reactorHot = rMods.runHot
      ? {
          enabled: true,
          hotThreshold: rMods.hotThreshold !== undefined ? rMods.hotThreshold : 0.35,
          hotFireRateBonus: rMods.hotFireRateBonus !== undefined ? rMods.hotFireRateBonus : 0.14,
          overheatStallSec: rMods.overheatStallSec !== undefined ? rMods.overheatStallSec : 1.15,
          overheatResumeRatio: rMods.overheatResumeRatio !== undefined ? rMods.overheatResumeRatio : 0.30
        }
      : { enabled: false };

    const effective = Object.assign({}, base, {
      hardpoints: base.hardpoints.map((hp) => Object.assign({}, hp)),
      mounts: (base.mounts || []).map((m) => Object.assign({}, m)),
      weaponLoadout: base.weaponLoadout.slice(),
      subParts: base.subParts.slice(),

      // Armor (physical mass feeds straight into PhysicsBody F = m * a)
      maxHull: Math.round(base.maxHull * (aMods.maxHullMult || 1.0)),
      directionalArmor: base.directionalArmor
        ? Object.assign({}, base.directionalArmor, {
            front: Math.round((base.directionalArmor.front || 0) * (aMods.maxHullMult || 1.0)),
            left: Math.round((base.directionalArmor.left || 0) * (aMods.maxHullMult || 1.0)),
            right: Math.round((base.directionalArmor.right || 0) * (aMods.maxHullMult || 1.0)),
            rear: Math.round((base.directionalArmor.rear || 0) * (aMods.maxHullMult || 1.0))
          })
        : null,
      quadShields:
        hasShield && base.quadShields
          ? Object.assign({}, base.quadShields, {
              front: Math.round(
                (base.quadShields.front || 100) *
                  (sMods.quadCapMult || 1.0) *
                  (sMods.quadFrontMult || 1.0)
              ),
              left: Math.round(
                (base.quadShields.left || 90) *
                  (sMods.quadCapMult || 1.0) *
                  (sMods.quadFlankMult || 1.0)
              ),
              right: Math.round(
                (base.quadShields.right || 90) *
                  (sMods.quadCapMult || 1.0) *
                  (sMods.quadFlankMult || 1.0)
              ),
              rear: Math.round(
                (base.quadShields.rear || 70) *
                  (sMods.quadCapMult || 1.0) *
                  (sMods.quadRearMult || 1.0)
              ),
              rechargePoolPerSec: roundClean(
                (base.quadShields.rechargePoolPerSec || 28) * (sMods.quadRegenMult || 1.0)
              ),
              downDuration: roundClean(
                Math.max(4.5, (base.quadShields.downDuration || 5.5) * (sMods.downDurationMult || 1.0))
              ),
              highEnginesSpeedMult: roundClean(
                (base.quadShields.highEnginesSpeedMult || 1.25) + (sMods.highEnginesBonus || 0)
              )
            })
          : null,
      mass: Math.round(base.mass * (aMods.massMult || 1.0)),

      // Legacy energy stats preserved for Orbital Bases & Fighter Afterburner fuel compatibility
      maxEnergy: Math.round(base.maxEnergy),
      energyRegenPerSec: roundClean(base.energyRegenPerSec),
      energyRegenDelay: roundClean(base.energyRegenDelay),
      weaponFireRateMult: 1.0,
      energyWeaponCostMult: 1.0,
      kineticWeaponCostMult: 1.0,
      reactorHot: { enabled: false },

      // Fire Control / AUTO Turret Tracking Profile (Bombers, Corvettes, Frigates)
      hasTurrets,
      turretTraverseMult: roundClean(Math.min(1.35, tMods.turretTraverseMult || 1.0)),
      autoRangeMult: roundClean(tMods.autoRangeMult || 1.0),
      autoLagSec: roundClean(Math.max(0.07, tMods.autoLagSec !== undefined ? tMods.autoLagSec : 0.22)),
      autoScatterMult: roundClean(tMods.autoScatterMult !== undefined ? tMods.autoScatterMult : 1.0),
      autoRangeScatterMult: roundClean(
        tMods.autoRangeScatterMult !== undefined ? tMods.autoRangeScatterMult : 1.0
      ),
      autoShipOverMissile: Boolean(tMods.autoShipOverMissile),

      // Engine & Space Glide Momentum
      thrustForce: roundClean(base.thrustForce * (eMods.thrustMult || 1.0)),
      boostForce: roundClean(
        base.boostForce * (eMods.boostForceMult || 1.0) * (rMods.boostForceMult || 1.0)
      ),
      boostEnergyPerSec: roundClean(
        base.boostEnergyPerSec * (eMods.boostEnergyMult || 1.0) * (rMods.boostEnergyMult || 1.0)
      ),
      linearDrag: roundClean(base.linearDrag * (eMods.linearDragMult || 1.0)),
      maxCruiseSpeed: roundClean(
        (base.maxCruiseSpeed || 350) * (eMods.maxCruiseSpeedMult || 1.0)
      ),
      maxBoostSpeed: roundClean(
        (base.maxBoostSpeed || 540) * (eMods.maxBoostSpeedMult || 1.0)
      ),
      overspeedDrag: base.overspeedDrag !== undefined ? base.overspeedDrag : 2.8,
      turnAccel: roundClean(base.turnAccel * (eMods.turnAccelMult || 1.0)),
      maxTurnRate: roundClean(base.maxTurnRate * (eMods.maxTurnRateMult || 1.0)),

      // Directional Front Shield (Warships/Bases) — Shield-Free Fighters have zero shield stats
      hasShield,
      frontArcHalfAngle: hasShield ? frontArcHalfDeg * HB.Math.DEG_TO_RAD : 0,
      frontArcDeg: hasShield ? frontArcHalfDeg : 0,
      frontArcTotalDeg: hasShield ? frontArcHalfDeg * 2 : 0,
      shieldRadius: hasShield ? base.shieldRadius : 0,
      shieldEnergyPerDamage: hasShield
        ? roundClean(
            Math.max(
              (rawBase.shieldEnergyPerDamage || base.shieldEnergyPerDamage || 0.75) * 0.82,
              base.shieldEnergyPerDamage *
                (sMods.shieldEnergyPerDamageMult || 1.0) *
                (rMods.shieldEnergyPerDamageMult || 1.0)
            )
          )
        : 0,
      shieldEnergyHitMult: hasShield ? roundClean(sMods.shieldEnergyHitMult || 1.0) : 1.0,
      shieldKineticHitMult: hasShield ? roundClean(sMods.shieldKineticHitMult || 1.0) : 1.0,
      shieldUpkeepPerSec: hasShield
        ? roundClean(base.shieldUpkeepPerSec * (sMods.shieldUpkeepMult || 1.0))
        : 0,
      shieldMinActivateEnergy: hasShield ? base.shieldMinActivateEnergy : 0,

      // Active Layer 1 subsystem metadata for HUD, AI & telemetry
      subsystems: {
        ids: Object.assign({}, norm),
        reactor: reactorOpt ? reactorOpt.name : 'Balanced',
        engine: engineOpt ? engineOpt.name : 'Balanced',
        shield: hasShield ? (shieldOpt ? shieldOpt.name : 'Standard') : 'None',
        armor: armorOpt ? armorOpt.name : 'Standard',
        targeting: hasTurrets ? (targetingOpt ? targetingOpt.name : 'Standard') : 'None',
        summary:
          hasSubsystems && HB.Data.formatSubsystemSummary
            ? HB.Data.formatSubsystemSummary(norm, base, factionId)
            : 'STANDARD FIT'
      }
    });

    if (effective.factionMounts && Array.isArray(effective.mounts)) {
      effective.mounts = resolveShipMounts(effective, factionId || effective.factionId);
    }

    return effective;
  }

  HB.Data = HB.Data || {};
  HB.Data.SHIPS = SHIPS;
  HB.Data.FIGHTER_PRESETS = FIGHTER_PRESETS;
  HB.Data.BOMBER_PRESETS = BOMBER_PRESETS;
  HB.Data.CORVETTE_PRESETS = CORVETTE_PRESETS;
  HB.Data.FRIGATE_PRESETS = FRIGATE_PRESETS;
  HB.Data.DESTROYER_PRESETS = DESTROYER_PRESETS;
  HB.Data.CRUISER_PRESETS = CRUISER_PRESETS;
  HB.Data.getShipDef = getShipDef;
  HB.Data.resolveShipMounts = resolveShipMounts;
  HB.Data.cloneBomberPresetMounts = cloneBomberPresetMounts;
  HB.Data.cloneCorvettePresetMounts = cloneCorvettePresetMounts;
  HB.Data.cloneFrigatePresetMounts = cloneFrigatePresetMounts;
  HB.Data.cloneDestroyerPresetMounts = cloneDestroyerPresetMounts;
  HB.Data.cloneCruiserPresetMounts = cloneCruiserPresetMounts;
  HB.Data.buildEffectiveShipDef = buildEffectiveShipDef;
})(window);
