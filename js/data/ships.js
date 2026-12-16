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

      // Spatial & physical scale (future Dreadnoughts can scale up ~1,000x mass)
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
        { x: 18, y: -11, mountSize: 'small' },
        { x: 18, y: 11, mountSize: 'small' }
      ],
      // Unified Starsector-style mounts array (preserved alongside hardpoints compatibility)
      mounts: [
        {
          id: 'wing_port',
          label: 'PORT POD',
          x: 18,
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
          x: 18,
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
      // Default 2-slot loadout (LMB = Shield-Breaker Energy · RMB = Armor/Hull Kinetic); overridden by Refit
      weaponLoadout: ['plasma_cannon', 'dumbfire_rocket'],

      // Reserved for Phase 5 multi-part Dreadnoughts (turrets, shield gens, engines)
      subParts: []
    },

    bomber_mk1: {
      id: 'bomber_mk1',
      name: 'Harrier MK-I',
      shipClass: 'Bomber',

      // 1.5x Fighter linear scale — heavy shieldless armored strike bomber (2pt fleet class)
      scale: 1.5,
      radius: 32,
      mass: 210,

      // Shieldless heavy armor + high-capacity ordnance reactor
      maxHull: 425,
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

      hardpoints: [
        { x: 24, y: -12, mountSize: 'small' },
        { x: 34, y: 0, mountSize: 'medium' }
      ],

      // 3 Distinct Hardpoints: Small Energy Nose Gun (LMB) + Medium Strike Bay (RMB) + Small Aft Tail Gunner (AUTO)
      mounts: [
        {
          id: 'nose_gun',
          label: 'NOSE GUN',
          x: 24,
          y: -12,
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
          x: 34,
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
          label: 'TAIL GUNNER',
          x: -16,
          y: 0,
          kind: 'turret',
          mountStyle: 'tail_turret',
          size: 'small',
          arcCenter: Math.PI,
          arcWidth: 165 * HB.Math.DEG_TO_RAD,
          turnRate: 3.4,
          defaultWeapon: 'ballistic_stream',
          defaultGroup: 'auto'
        }
      ],
      weaponLoadout: ['plasma_cannon', 'siege_torpedo', 'ballistic_stream'],
      subParts: []
    },

    corvette_mk1: {
      id: 'corvette_mk1',
      name: 'Vanguard MK-I',
      shipClass: 'Corvette',

      // 3x Fighter linear scale, nimble 3pt escort warship (3 Corvettes ≈ 1 Frigate ≈ 9 Fighters)
      scale: 3.0,
      radius: 56,
      mass: 480,

      // Survival & 4-Quadrant Shields (Sized strictly for 3pt escort parity vs Fighters, Bombers & Frigates)
      maxHull: 340,
      weaponCooldownMult: 1.78,
      directionalArmor: {
        front: 40,
        left: 30,
        right: 30,
        rear: 21,
        armorRating: 6,
        frontHalfDeg: 35,
        rearHalfDeg: 35,
        mountDisableThreshold: 36,
        engineDisableThreshold: 42,
        rebootDelay: 2.5,
        rebootDuration: 45.0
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
      turnAccel: 6.2,
      maxTurnRate: 1.25,
      angularDrag: 5.2,

      // Directional Shield Geometry
      frontArcHalfAngle: 90 * HB.Math.DEG_TO_RAD,

      shieldRadius: 82,
      shieldUpkeepPerSec: 17,
      shieldEnergyPerDamage: 0.95,
      shieldMinActivateEnergy: 42,

      // Legacy hardpoints reference kept in sync with prow & dorsal spine mounts
      hardpoints: [
        { x: 42, y: 0, mountSize: 'medium' },
        { x: -18, y: 0, mountSize: 'medium' }
      ],

      // 6 Role-Button Mounts placed on distinct physical hull stations:
      // 1 Centerline Prow Heavy Cannon (LMB) + 1 Dorsal Spine Tactical Bay (RMB)
      // + 2 Wing Sponson Steady Auto-Turrets + 2 Aft Nacelle PD Cupolas
      mounts: [
        {
          id: 'bow_port',
          label: 'PROW HEAVY',
          x: 42,
          y: 0,
          kind: 'turret',
          mountStyle: 'prow_heavy',
          size: 'medium',
          armorArc: 'front',
          arcCenter: 0,
          arcWidth: 68 * HB.Math.DEG_TO_RAD,
          turnRate: 2.2,
          pairId: null,
          defaultWeapon: 'railgun',
          defaultGroup: 'primary'
        },
        {
          id: 'bow_stbd',
          label: 'DORSAL TACTICAL',
          x: -18,
          y: 0,
          kind: 'turret',
          mountStyle: 'tactical_bay',
          size: 'medium',
          armorArc: 'front',
          arcCenter: 0,
          arcWidth: 140 * HB.Math.DEG_TO_RAD,
          turnRate: 2.8,
          pairId: null,
          defaultWeapon: 'shield_disruptor',
          defaultGroup: 'secondary'
        },
        {
          id: 'wing_port',
          label: 'PORT FLANK',
          x: -25,
          y: -35,
          kind: 'turret',
          mountStyle: 'steady_turret',
          size: 'small',
          armorArc: 'left',
          arcCenter: -65 * HB.Math.DEG_TO_RAD,
          arcWidth: 120 * HB.Math.DEG_TO_RAD,
          turnRate: 4.4,
          pairId: 'wing_stbd',
          defaultWeapon: 'plasma_cannon',
          defaultGroup: 'steady'
        },
        {
          id: 'wing_stbd',
          label: 'STBD FLANK',
          x: -25,
          y: 35,
          kind: 'turret',
          mountStyle: 'steady_turret',
          size: 'small',
          armorArc: 'right',
          arcCenter: 65 * HB.Math.DEG_TO_RAD,
          arcWidth: 120 * HB.Math.DEG_TO_RAD,
          turnRate: 4.4,
          pairId: 'wing_port',
          defaultWeapon: 'plasma_cannon',
          defaultGroup: 'steady'
        },
        {
          id: 'stern_port',
          label: 'AFT PORT PD',
          x: -50,
          y: -17,
          kind: 'turret',
          mountStyle: 'pd_turret',
          size: 'small',
          armorArc: 'left',
          arcCenter: -145 * HB.Math.DEG_TO_RAD,
          arcWidth: 110 * HB.Math.DEG_TO_RAD,
          turnRate: 4.6,
          pairId: 'stern_stbd',
          defaultWeapon: 'ballistic_stream',
          defaultGroup: 'auto'
        },
        {
          id: 'stern_stbd',
          label: 'AFT STBD PD',
          x: -50,
          y: 17,
          kind: 'turret',
          mountStyle: 'pd_turret',
          size: 'small',
          armorArc: 'right',
          arcCenter: 145 * HB.Math.DEG_TO_RAD,
          arcWidth: 110 * HB.Math.DEG_TO_RAD,
          turnRate: 4.6,
          pairId: 'stern_port',
          defaultWeapon: 'ballistic_stream',
          defaultGroup: 'auto'
        }
      ],
      weaponLoadout: [
        'railgun',
        'shield_disruptor',
        'plasma_cannon',
        'plasma_cannon',
        'ballistic_stream',
        'ballistic_stream'
      ],

      // Reserved for Phase 5 multi-part Dreadnoughts
      subParts: []
    },

    frigate_mk1: {
      id: 'frigate_mk1',
      name: 'Aegis MK-I',
      shipClass: 'Frigate',

      // 2x Corvette linear scale = 6.0x Fighter; capital warship balanced to 1 Frigate ≈ 3 Corvettes ≈ 9 Fighters
      scale: 6.0,
      radius: 108,
      mass: 1800,

      // Survival & 4-Quadrant Shields (9pt Line Frigate: crisp breaches + ~2-min hull staying power)
      maxHull: 1650,
      weaponCooldownMult: 0.92,
      directionalArmor: {
        front: 136,
        left: 112,
        right: 112,
        rear: 76,
        armorRating: 15,
        frontHalfDeg: 35,
        rearHalfDeg: 35,
        mountDisableThreshold: 80,
        engineDisableThreshold: 95,
        rebootDelay: 2.5,
        rebootDuration: 60.0
      },
      maxEnergy: 360,
      energyRegenPerSec: 65,
      energyRegenDelay: 0.35,
      shieldHitRegenDelay: 6.0,
      quadShields: {
        front: 192,
        left: 165,
        right: 165,
        rear: 108,
        rechargePoolPerSec: 18.0,
        downDuration: 5.5,
        highEnginesSpeedMult: 1.30
      },

      // Strictly force-based capital thruster profile (a = F / m) + Deep Newtonian Space Drift
      thrustForce: 220000,
      retroForce: 165000,
      boostForce: 390000,
      boostEnergyPerSec: 38,
      linearDrag: 0.026,
      maxCruiseSpeed: 180,
      maxBoostSpeed: 280,
      overspeedDrag: 0.72,

      // Deliberate naval warship turning weight (prevents spin-in-place circle strafing!)
      turnAccel: 2.15,
      maxTurnRate: 0.50,
      angularDrag: 3.1,

      // Directional Shield Geometry
      frontArcHalfAngle: 90 * HB.Math.DEG_TO_RAD,

      shieldRadius: 148,
      shieldUpkeepPerSec: 20,
      shieldEnergyPerDamage: 0.85,
      shieldMinActivateEnergy: 72,

      // Legacy hardpoints reference kept empty (all 9 mounts are rotating turrets)
      hardpoints: [],

      // 9 Role-Button Naval Broadside Mounts:
      // - LMB: Independent Port & Starboard Broadside Knockout banks (NO front LMB!)
      // - RMB: Dorsal Tactical Playmaker (MLRS / Flanker / Disruptor / Breacher / Ion / Mines / Flechette)
      // - STEADY: Dorsal Fore Arc-Locked Auto-Turret (Plasma Battery / Cutting Beam / Heavy Rotary)
      // - AUTO: 5x Small PD Ring
      mounts: [
        {
          id: 'dorsal_fore',
          label: 'FORE STEADY',
          x: 58,
          y: 0,
          kind: 'turret',
          mountStyle: 'steady_turret',
          size: 'medium',
          armorArc: 'front',
          arcCenter: 0,
          arcWidth: 220 * HB.Math.DEG_TO_RAD,
          turnRate: 1.45,
          defaultWeapon: 'plasma_battery',
          defaultGroup: 'steady'
        },
        {
          id: 'dorsal_mid',
          label: 'TACTICAL BAY',
          x: -16,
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
          x: -24,
          y: -56,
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
          x: -24,
          y: 56,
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
        },
        {
          id: 'pd_bow_port',
          label: 'FORE PORT PD',
          x: 52,
          y: -33,
          kind: 'turret',
          mountStyle: 'pd_turret',
          size: 'small',
          armorArc: 'front',
          arcCenter: -62 * HB.Math.DEG_TO_RAD,
          arcWidth: 120 * HB.Math.DEG_TO_RAD,
          turnRate: 4.8,
          pairId: 'pd_bow_stbd',
          defaultWeapon: 'ballistic_stream',
          defaultGroup: 'auto'
        },
        {
          id: 'pd_bow_stbd',
          label: 'FORE STBD PD',
          x: 52,
          y: 33,
          kind: 'turret',
          mountStyle: 'pd_turret',
          size: 'small',
          armorArc: 'front',
          arcCenter: 62 * HB.Math.DEG_TO_RAD,
          arcWidth: 120 * HB.Math.DEG_TO_RAD,
          turnRate: 4.8,
          pairId: 'pd_bow_port',
          defaultWeapon: 'ballistic_stream',
          defaultGroup: 'auto'
        },
        {
          id: 'pd_aft_port',
          label: 'AFT PORT PD',
          x: -66,
          y: -40,
          kind: 'turret',
          mountStyle: 'pd_turret',
          size: 'small',
          armorArc: 'left',
          arcCenter: -118 * HB.Math.DEG_TO_RAD,
          arcWidth: 120 * HB.Math.DEG_TO_RAD,
          turnRate: 4.8,
          pairId: 'pd_aft_stbd',
          defaultWeapon: 'ballistic_stream',
          defaultGroup: 'auto'
        },
        {
          id: 'pd_aft_stbd',
          label: 'AFT STBD PD',
          x: -66,
          y: 40,
          kind: 'turret',
          mountStyle: 'pd_turret',
          size: 'small',
          armorArc: 'right',
          arcCenter: 118 * HB.Math.DEG_TO_RAD,
          arcWidth: 120 * HB.Math.DEG_TO_RAD,
          turnRate: 4.8,
          pairId: 'pd_aft_port',
          defaultWeapon: 'ballistic_stream',
          defaultGroup: 'auto'
        },
        {
          id: 'pd_stern',
          label: 'STERN PD',
          x: -96,
          y: 0,
          kind: 'turret',
          mountStyle: 'pd_turret',
          size: 'small',
          armorArc: 'rear',
          arcCenter: Math.PI,
          arcWidth: 120 * HB.Math.DEG_TO_RAD,
          turnRate: 5.0,
          defaultWeapon: 'shrapnel_cone',
          defaultGroup: 'auto'
        }
      ],
      weaponLoadout: [
        'plasma_battery',
        'mlrs_barrage',
        'railgun',
        'railgun',
        'ballistic_stream',
        'ballistic_stream',
        'ballistic_stream',
        'ballistic_stream',
        'shrapnel_cone'
      ],

      // Reserved for Phase 5 multi-part Dreadnoughts
      subParts: []
    },

    destroyer_mk1: {
      id: 'destroyer_mk1',
      name: 'Valkyrie Destroyer',
      shipClass: 'Destroyer',

      // ~1.18x Frigate length, sleek narrow-beam twin-prow capital hunter (18pt ≈ 2 Frigates)
      scale: 7.1,
      radius: 120,
      mass: 2150,

      // Survival & 4-Quadrant Shields (18pt = 2x Frigate Hunter: sleek glass-hunter between Frigate & Cruiser)
      maxHull: 2480,
      weaponCooldownMult: 0.82,
      directionalArmor: {
        front: 225,
        left: 178,
        right: 178,
        rear: 120,
        armorRating: 22,
        frontHalfDeg: 40,
        rearHalfDeg: 35,
        mountDisableThreshold: 120,
        engineDisableThreshold: 135,
        rebootDelay: 2.5,
        rebootDuration: 60.0
      },
      maxEnergy: 380,
      energyRegenPerSec: 68,
      energyRegenDelay: 0.35,
      shieldHitRegenDelay: 4.8,
      quadShields: {
        front: 345,
        left: 270,
        right: 270,
        rear: 182,
        rechargePoolPerSec: 38,
        downDuration: 4.8,
        highEnginesSpeedMult: 1.34
      },

      // Fast aggressive hunter-killer propulsion + Deep Newtonian Space Drift
      thrustForce: 290000,
      retroForce: 215000,
      boostForce: 560000,
      boostEnergyPerSec: 38,
      linearDrag: 0.030,
      maxCruiseSpeed: 196,
      maxBoostSpeed: 295,
      overspeedDrag: 0.75,

      // Crisp bow-on prow tracking authority (noticeably nimbler than broadside Frigates)
      turnAccel: 3.6,
      maxTurnRate: 0.92,
      angularDrag: 3.5,

      // Directional Shield Geometry
      frontArcHalfAngle: 90 * HB.Math.DEG_TO_RAD,
      shieldRadius: 162,
      shieldUpkeepPerSec: 20,
      shieldEnergyPerDamage: 0.85,
      shieldMinActivateEnergy: 76,

      hardpoints: [],

      // 9 Twin-Prow Stealth Hunter Mounts:
      // - 2x Medium (M) Paired Forward Spinal Batteries (LMB, 78 deg prow cone)
      // - 1x Medium (M) Dorsal Tactical Bay (RMB: Cloak Field / Breacher / Shield Disruptor / Ion / MLRS)
      // - 2x Medium (M) Wing-Flank Steady Secondaries (STEADY) + 4x Small (S) PD Ring (AUTO)
      mounts: [
        {
          id: 'prow_port',
          label: 'PORT PROW BATTERY',
          x: 68,
          y: -22,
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
          x: 68,
          y: 22,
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
          x: 6,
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
          label: 'PORT WING SECONDARY',
          x: 16,
          y: -46,
          kind: 'turret',
          mountStyle: 'steady_turret',
          size: 'medium',
          armorArc: 'left',
          arcCenter: -48 * HB.Math.DEG_TO_RAD,
          arcWidth: 118 * HB.Math.DEG_TO_RAD,
          turnRate: 1.8,
          pairId: 'steady_stbd',
          defaultWeapon: 'plasma_battery',
          defaultGroup: 'steady'
        },
        {
          id: 'steady_stbd',
          label: 'STBD WING SECONDARY',
          x: 16,
          y: 46,
          kind: 'turret',
          mountStyle: 'steady_turret',
          size: 'medium',
          armorArc: 'right',
          arcCenter: 48 * HB.Math.DEG_TO_RAD,
          arcWidth: 118 * HB.Math.DEG_TO_RAD,
          turnRate: 1.8,
          pairId: 'steady_port',
          defaultWeapon: 'plasma_battery',
          defaultGroup: 'steady'
        },
        {
          id: 'pd_bow_port',
          label: 'FORE PORT PD',
          x: 56,
          y: -34,
          kind: 'turret',
          mountStyle: 'pd_turret',
          size: 'small',
          armorArc: 'front',
          arcCenter: -58 * HB.Math.DEG_TO_RAD,
          arcWidth: 130 * HB.Math.DEG_TO_RAD,
          turnRate: 4.9,
          pairId: 'pd_bow_stbd',
          defaultWeapon: 'ballistic_stream',
          defaultGroup: 'auto'
        },
        {
          id: 'pd_bow_stbd',
          label: 'FORE STBD PD',
          x: 56,
          y: 34,
          kind: 'turret',
          mountStyle: 'pd_turret',
          size: 'small',
          armorArc: 'front',
          arcCenter: 58 * HB.Math.DEG_TO_RAD,
          arcWidth: 130 * HB.Math.DEG_TO_RAD,
          turnRate: 4.9,
          pairId: 'pd_bow_port',
          defaultWeapon: 'ballistic_stream',
          defaultGroup: 'auto'
        },
        {
          id: 'pd_aft_port',
          label: 'AFT PORT PD',
          x: -58,
          y: -36,
          kind: 'turret',
          mountStyle: 'pd_turret',
          size: 'small',
          armorArc: 'left',
          arcCenter: -124 * HB.Math.DEG_TO_RAD,
          arcWidth: 135 * HB.Math.DEG_TO_RAD,
          turnRate: 4.9,
          pairId: 'pd_aft_stbd',
          defaultWeapon: 'shrapnel_cone',
          defaultGroup: 'auto'
        },
        {
          id: 'pd_aft_stbd',
          label: 'AFT STBD PD',
          x: -58,
          y: 36,
          kind: 'turret',
          mountStyle: 'pd_turret',
          size: 'small',
          armorArc: 'right',
          arcCenter: 124 * HB.Math.DEG_TO_RAD,
          arcWidth: 135 * HB.Math.DEG_TO_RAD,
          turnRate: 4.9,
          pairId: 'pd_aft_port',
          defaultWeapon: 'shrapnel_cone',
          defaultGroup: 'auto'
        }
      ],
      weaponLoadout: [
        'siege_torpedo',
        'siege_torpedo',
        'cloak_field',
        'plasma_battery',
        'plasma_battery',
        'ballistic_stream',
        'ballistic_stream',
        'shrapnel_cone',
        'shrapnel_cone'
      ],

      subParts: []
    },

    cruiser_mk1: {
      id: 'cruiser_mk1',
      name: 'Sovereign Cruiser',
      shipClass: 'Cruiser',

      // ~1.47x Frigate linear scale = 8.8x Fighter; 27pt capital line ship (1 Cruiser ≈ 3 Frigates)
      scale: 8.8,
      radius: 154,
      mass: 4100,

      // Survival & 4-Quadrant Shields (27pt Capital Scale: crisp breaches + ~2-min wounded-warship duels & 1v3 parity)
      maxHull: 5550,
      weaponCooldownMult: 0.74,
      directionalArmor: {
        front: 350,
        left: 300,
        right: 300,
        rear: 205,
        armorRating: 30,
        frontHalfDeg: 35,
        rearHalfDeg: 35,
        mountDisableThreshold: 195,
        engineDisableThreshold: 215,
        rebootDelay: 2.5,
        rebootDuration: 60.0
      },
      maxEnergy: 580,
      energyRegenPerSec: 94,
      energyRegenDelay: 0.35,
      shieldHitRegenDelay: 6.0,
      quadShields: {
        front: 410,
        left: 360,
        right: 360,
        rear: 235,
        rechargePoolPerSec: 38,
        downDuration: 6.0,
        highEnginesSpeedMult: 1.28
      },

      // Heavy force-based capital thruster profile (a = F / m) + Deep Newtonian Space Drift
      thrustForce: 365000,
      retroForce: 270000,
      boostForce: 680000,
      boostEnergyPerSec: 46,
      linearDrag: 0.022,
      maxCruiseSpeed: 146,
      maxBoostSpeed: 222,
      overspeedDrag: 0.68,

      // Heavy deliberate capital turn authority
      turnAccel: 1.45,
      maxTurnRate: 0.34,
      angularDrag: 2.7,

      // Directional Shield Geometry
      frontArcHalfAngle: 90 * HB.Math.DEG_TO_RAD,
      shieldRadius: 208,
      shieldUpkeepPerSec: 26,
      shieldEnergyPerDamage: 0.85,
      shieldMinActivateEnergy: 96,

      hardpoints: [],

      // 12 Classic Capital Broadside Mounts:
      // - 2x Large (L) Independent Port & Starboard Broadside Main Batteries (LMB)
      // - 1x Large (L) Dorsal Capital Tactical Bay (RMB: Gravity Vortex / Repulsor / ECM Jammer)
      // - 2x Medium (M) Fore-Flank Steady Secondary Batteries (STEADY — one per broadside, both dead-ahead)
      // - 1x Medium (M) Aft Dorsal Flak Curtain (AUTO) + 6x Small (S) PD Ring (AUTO)
      mounts: [
        {
          id: 'broad_port',
          label: 'PORT CAPITAL BATTERY',
          x: -20,
          y: -78,
          kind: 'turret',
          mountStyle: 'broadside_heavy',
          size: 'large',
          armorArc: 'left',
          arcCenter: -Math.PI * 0.5,
          arcWidth: 80 * HB.Math.DEG_TO_RAD,
          turnRate: 1.05,
          pairId: 'broad_stbd',
          defaultWeapon: 'mass_driver',
          defaultGroup: 'primary'
        },
        {
          id: 'broad_stbd',
          label: 'STBD CAPITAL BATTERY',
          x: -20,
          y: 78,
          kind: 'turret',
          mountStyle: 'broadside_heavy',
          size: 'large',
          armorArc: 'right',
          arcCenter: Math.PI * 0.5,
          arcWidth: 80 * HB.Math.DEG_TO_RAD,
          turnRate: 1.05,
          pairId: 'broad_port',
          defaultWeapon: 'mass_driver',
          defaultGroup: 'primary'
        },
        {
          id: 'dorsal_mid',
          label: 'CAPITAL TACTICAL BAY',
          x: 8,
          y: 0,
          kind: 'turret',
          mountStyle: 'tactical_bay',
          size: 'large',
          armorArc: 'front',
          arcCenter: 0,
          arcWidth: 280 * HB.Math.DEG_TO_RAD,
          turnRate: 1.35,
          defaultWeapon: 'gravity_vortex',
          defaultGroup: 'secondary'
        },
        {
          id: 'steady_port',
          label: 'FORE PORT SECONDARY',
          x: 74,
          y: -36,
          kind: 'turret',
          mountStyle: 'steady_turret',
          size: 'medium',
          armorArc: 'front',
          arcCenter: -52 * HB.Math.DEG_TO_RAD,
          arcWidth: 112 * HB.Math.DEG_TO_RAD,
          turnRate: 1.55,
          pairId: 'steady_stbd',
          defaultWeapon: 'plasma_battery',
          defaultGroup: 'steady'
        },
        {
          id: 'steady_stbd',
          label: 'FORE STBD SECONDARY',
          x: 74,
          y: 36,
          kind: 'turret',
          mountStyle: 'steady_turret',
          size: 'medium',
          armorArc: 'front',
          arcCenter: 52 * HB.Math.DEG_TO_RAD,
          arcWidth: 112 * HB.Math.DEG_TO_RAD,
          turnRate: 1.55,
          pairId: 'steady_port',
          defaultWeapon: 'plasma_battery',
          defaultGroup: 'steady'
        },
        {
          id: 'flak_aft',
          label: 'AFT FLAK CURTAIN',
          x: -86,
          y: 0,
          kind: 'turret',
          mountStyle: 'pd_turret',
          size: 'medium',
          armorArc: 'rear',
          arcCenter: Math.PI,
          arcWidth: HB.Math.TWO_PI,
          turnRate: 2.35,
          defaultWeapon: 'flak_cannon',
          defaultGroup: 'auto'
        },
        {
          id: 'pd_bow_port',
          label: 'BOW PORT PD',
          x: 106,
          y: -26,
          kind: 'turret',
          mountStyle: 'pd_turret',
          size: 'small',
          armorArc: 'front',
          arcCenter: -55 * HB.Math.DEG_TO_RAD,
          arcWidth: 130 * HB.Math.DEG_TO_RAD,
          turnRate: 4.8,
          pairId: 'pd_bow_stbd',
          defaultWeapon: 'ballistic_stream',
          defaultGroup: 'auto'
        },
        {
          id: 'pd_bow_stbd',
          label: 'BOW STBD PD',
          x: 106,
          y: 26,
          kind: 'turret',
          mountStyle: 'pd_turret',
          size: 'small',
          armorArc: 'front',
          arcCenter: 55 * HB.Math.DEG_TO_RAD,
          arcWidth: 130 * HB.Math.DEG_TO_RAD,
          turnRate: 4.8,
          pairId: 'pd_bow_port',
          defaultWeapon: 'ballistic_stream',
          defaultGroup: 'auto'
        },
        {
          id: 'pd_mid_port',
          label: 'MID PORT PD',
          x: 18,
          y: -66,
          kind: 'turret',
          mountStyle: 'pd_turret',
          size: 'small',
          armorArc: 'left',
          arcCenter: -Math.PI * 0.5,
          arcWidth: 130 * HB.Math.DEG_TO_RAD,
          turnRate: 4.8,
          pairId: 'pd_mid_stbd',
          defaultWeapon: 'ballistic_stream',
          defaultGroup: 'auto'
        },
        {
          id: 'pd_mid_stbd',
          label: 'MID STBD PD',
          x: 18,
          y: 66,
          kind: 'turret',
          mountStyle: 'pd_turret',
          size: 'small',
          armorArc: 'right',
          arcCenter: Math.PI * 0.5,
          arcWidth: 130 * HB.Math.DEG_TO_RAD,
          turnRate: 4.8,
          pairId: 'pd_mid_port',
          defaultWeapon: 'ballistic_stream',
          defaultGroup: 'auto'
        },
        {
          id: 'pd_aft_port',
          label: 'AFT PORT PD',
          x: -98,
          y: -48,
          kind: 'turret',
          mountStyle: 'pd_turret',
          size: 'small',
          armorArc: 'rear',
          arcCenter: -125 * HB.Math.DEG_TO_RAD,
          arcWidth: 130 * HB.Math.DEG_TO_RAD,
          turnRate: 4.8,
          pairId: 'pd_aft_stbd',
          defaultWeapon: 'shrapnel_cone',
          defaultGroup: 'auto'
        },
        {
          id: 'pd_aft_stbd',
          label: 'AFT STBD PD',
          x: -98,
          y: 48,
          kind: 'turret',
          mountStyle: 'pd_turret',
          size: 'small',
          armorArc: 'rear',
          arcCenter: 125 * HB.Math.DEG_TO_RAD,
          arcWidth: 130 * HB.Math.DEG_TO_RAD,
          turnRate: 4.8,
          pairId: 'pd_aft_port',
          defaultWeapon: 'shrapnel_cone',
          defaultGroup: 'auto'
        }
      ],
      weaponLoadout: [
        'mass_driver',
        'mass_driver',
        'gravity_vortex',
        'plasma_battery',
        'plasma_battery',
        'flak_cannon',
        'ballistic_stream',
        'ballistic_stream',
        'ballistic_stream',
        'ballistic_stream',
        'shrapnel_cone',
        'shrapnel_cone'
      ],
      subParts: []
    },

    freighter_mk1: {
      id: 'freighter_mk1',
      name: 'Hauler MK-I',
      shipClass: 'Freighter',
      isFreighter: true,

      // Compact armored industrial cargo transport (3-ship Convoy Escort objective)
      scale: 2.0,
      radius: 36,
      mass: 320,

      // Survival & Reactor (armored unarmed transport — survives initial raid bursts so escorts can intercept)
      maxHull: 560,
      maxEnergy: 160,
      energyRegenPerSec: 22,
      energyRegenDelay: 0.45,

      // Steady convoy cruise propulsion (~60-68 u/s)
      thrustForce: 16500,
      retroForce: 17000,
      boostForce: 16500,
      boostEnergyPerSec: 999,
      linearDrag: 0.34,
      maxCruiseSpeed: 68,
      maxBoostSpeed: 68,
      overspeedDrag: 3.4,

      turnAccel: 4.8,
      maxTurnRate: 1.15,
      angularDrag: 5.2,

      frontArcHalfAngle: 90 * HB.Math.DEG_TO_RAD,
      shieldRadius: 48,
      shieldUpkeepPerSec: 10,
      shieldEnergyPerDamage: 0.68,
      shieldMinActivateEnergy: 20,

      hardpoints: [],
      mounts: [],
      weaponLoadout: [],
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
      baseEngagementCap: 560,
      spinRate: 0.36,

      // Corvette-sized (3x) mid-orbit defense relay platform
      scale: 2.8,
      radius: 50,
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
      shieldRadius: 72,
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
          x: 34,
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
          x: -34,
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
      baseEngagementCap: 640,
      spinRate: 0.24,

      // Frigate-sized (6x) geosynchronous orbital defense fortress
      scale: 5.5,
      radius: 96,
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
      shieldRadius: 132,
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
          y: -52,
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
          y: 52,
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
          x: 68,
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
          x: -68,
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
      baseEngagementCap: 680,
      spinRate: 0.22,

      // Hardened Fortress Bastion objective for Orbital Siege (Defense / Offense)
      scale: 6.2,
      radius: 108,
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
      shieldRadius: 146,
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
          y: -58,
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
          y: 58,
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
          x: 42,
          y: -38,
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
          x: -42,
          y: 38,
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
          x: 74,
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
          x: -74,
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
      summary: 'Plasma Pulse (LMB) · 4x Swarm Missiles (RMB Homing) · High-speed flanker',
      primary: 'plasma_cannon',
      secondary: 'swarm_missile',
      subsystems: { reactor: 'high_capacity', engine: 'high_speed', armor: 'standard' }
    },
    close_brawler: {
      id: 'close_brawler',
      label: 'MINE TRAPPER',
      role: 'Area Denial',
      summary: 'Energy Orb (LMB Heavy) · Drift Mines (RMB Trap) · Heavy armor close-range trap fighter',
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

  /** Ready-to-fly Strike Bomber Blueprint Presets (LMB = Nose Gun · RMB = Medium Strike Bay · AUTO = Tail PD) */
  const BOMBER_PRESETS = {
    torpedo_striker: {
      id: 'torpedo_striker',
      label: 'THERMITE STRIKER',
      role: 'Anti-Capital',
      summary: 'Plasma Cannon nose (LMB) · Thermite Torpedo bay (RMB) · Auto PD tail',
      mounts: {
        nose_gun: { weaponId: 'plasma_cannon', group: 'primary' },
        strike_bay: { weaponId: 'siege_torpedo', group: 'secondary' },
        tail_gunner: { weaponId: 'ballistic_stream', group: 'auto' }
      },
      subsystems: { reactor: 'high_capacity', engine: 'high_speed', armor: 'heavy' }
    },
    shield_breaker: {
      id: 'shield_breaker',
      label: 'AIRBURST STRIKER',
      role: 'Area Siege',
      summary: 'Plasma Cannon nose (LMB) · Airburst Howitzer bay (RMB) · Auto PD tail',
      mounts: {
        nose_gun: { weaponId: 'plasma_cannon', group: 'primary' },
        strike_bay: { weaponId: 'airburst_howitzer', group: 'secondary' },
        tail_gunner: { weaponId: 'ballistic_stream', group: 'auto' }
      },
      subsystems: { reactor: 'fast_recharge', engine: 'balanced', armor: 'heavy' }
    },
    salvo_carpet: {
      id: 'salvo_carpet',
      label: 'MLRS RAIDER',
      role: 'Convoy Raider',
      summary: 'Energy Orb nose (LMB) · 8x Tracking MLRS bay (RMB) · Auto Shrapnel tail PD',
      mounts: {
        nose_gun: { weaponId: 'energy_orb', group: 'primary' },
        strike_bay: { weaponId: 'mlrs_barrage', group: 'secondary' },
        tail_gunner: { weaponId: 'shrapnel_cone', group: 'auto' }
      },
      subsystems: { reactor: 'high_capacity', engine: 'high_speed', armor: 'standard' }
    },
    rail_breacher: {
      id: 'rail_breacher',
      label: 'RAIL BREACHER',
      role: 'Stand-Off Strike',
      summary: 'Salvo Rockets nose (LMB) · Piercing Railgun bay (RMB) · Auto PD tail',
      mounts: {
        nose_gun: { weaponId: 'dumbfire_rocket', group: 'primary' },
        strike_bay: { weaponId: 'railgun', group: 'secondary' },
        tail_gunner: { weaponId: 'ballistic_stream', group: 'auto' }
      },
      subsystems: { reactor: 'fast_recharge', engine: 'agile', armor: 'standard' }
    }
  };

  /** Ready-to-fly Corvette Blueprint Presets (LMB = Fore Knockout · RMB = Tactical Bay · STEADY = Flank Auto-Turrets · AUTO = PD) */
  const CORVETTE_PRESETS = {
    escort_flak: {
      id: 'escort_flak',
      label: 'VANGUARD SNIPER',
      role: 'Stand-Off',
      summary: 'Railgun (LMB) · Shield Disruptor (RMB) · Steady Plasma Flanks · Auto PD',
      mounts: {
        bow_port: { weaponId: 'railgun', group: 'primary' },
        bow_stbd: { weaponId: 'shield_disruptor', group: 'secondary' },
        wing_port: { weaponId: 'plasma_cannon', group: 'steady' },
        wing_stbd: { weaponId: 'plasma_cannon', group: 'steady' },
        stern_port: { weaponId: 'ballistic_stream', group: 'auto' },
        stern_stbd: { weaponId: 'ballistic_stream', group: 'auto' }
      },
      subsystems: { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'standard' }
    },
    gravity_brawler: {
      id: 'gravity_brawler',
      label: 'BREACH BRAWLER',
      role: 'Brawler',
      summary: 'Twin Cannon (LMB) · Breacher Pod (RMB Armor Strip) · Steady Flanks · Shrapnel PD',
      mounts: {
        bow_port: { weaponId: 'twin_cannon', group: 'primary' },
        bow_stbd: { weaponId: 'breacher_pod', group: 'secondary' },
        wing_port: { weaponId: 'plasma_cannon', group: 'steady' },
        wing_stbd: { weaponId: 'plasma_cannon', group: 'steady' },
        stern_port: { weaponId: 'shrapnel_cone', group: 'auto' },
        stern_stbd: { weaponId: 'shrapnel_cone', group: 'auto' }
      },
      subsystems: { reactor: 'high_capacity', engine: 'agile', shield: 'wide_arc', armor: 'heavy' }
    },
    storm_mortar: {
      id: 'storm_mortar',
      label: 'AIRBURST PICKET',
      role: 'Zone Flak',
      summary: 'Airburst Howitzer (LMB Fuse) · Flechette Cannon (RMB) · Steady Flanks · Auto PD',
      mounts: {
        bow_port: { weaponId: 'airburst_howitzer', group: 'primary' },
        bow_stbd: { weaponId: 'flechette_cannon', group: 'secondary' },
        wing_port: { weaponId: 'plasma_cannon', group: 'steady' },
        wing_stbd: { weaponId: 'plasma_cannon', group: 'steady' },
        stern_port: { weaponId: 'ballistic_stream', group: 'auto' },
        stern_stbd: { weaponId: 'ballistic_stream', group: 'auto' }
      },
      subsystems: { reactor: 'high_capacity', engine: 'agile', shield: 'standard', armor: 'standard' }
    },
    siege_barrage: {
      id: 'siege_barrage',
      label: 'THERMITE RAIDER',
      role: 'Burn Siege',
      summary: 'Thermite Torpedo (LMB Burn) · 8x MLRS Saturation (RMB) · Steady Flanks · Shrapnel PD',
      mounts: {
        bow_port: { weaponId: 'siege_torpedo', group: 'primary' },
        bow_stbd: { weaponId: 'mlrs_barrage', group: 'secondary' },
        wing_port: { weaponId: 'plasma_cannon', group: 'steady' },
        wing_stbd: { weaponId: 'plasma_cannon', group: 'steady' },
        stern_port: { weaponId: 'shrapnel_cone', group: 'auto' },
        stern_stbd: { weaponId: 'shrapnel_cone', group: 'auto' }
      },
      subsystems: { reactor: 'high_capacity', engine: 'balanced', shield: 'wide_arc', armor: 'heavy' }
    },
    lance_rotary: {
      id: 'lance_rotary',
      label: 'CORSAIR SALVO',
      role: 'Mine Trap',
      summary: 'Rocket Salvo (LMB 6x Fan) · Mine Launcher (RMB) · Steady Flanks · Auto PD',
      mounts: {
        bow_port: { weaponId: 'rocket_salvo', group: 'primary' },
        bow_stbd: { weaponId: 'mine_launcher', group: 'secondary' },
        wing_port: { weaponId: 'plasma_cannon', group: 'steady' },
        wing_stbd: { weaponId: 'plasma_cannon', group: 'steady' },
        stern_port: { weaponId: 'ballistic_stream', group: 'auto' },
        stern_stbd: { weaponId: 'ballistic_stream', group: 'auto' }
      },
      subsystems: { reactor: 'fast_recharge', engine: 'high_speed', shield: 'standard', armor: 'standard' }
    },
    railgun_sniper: {
      id: 'railgun_sniper',
      label: 'BURST FLANKER',
      role: 'Hitscan',
      summary: 'Burst Laser (LMB 4-Tick) · Flanker Missiles (RMB Dogleg) · Steady Flanks · Auto PD',
      mounts: {
        bow_port: { weaponId: 'particle_lance', group: 'primary' },
        bow_stbd: { weaponId: 'flanker_missiles', group: 'secondary' },
        wing_port: { weaponId: 'plasma_cannon', group: 'steady' },
        wing_stbd: { weaponId: 'plasma_cannon', group: 'steady' },
        stern_port: { weaponId: 'ballistic_stream', group: 'auto' },
        stern_stbd: { weaponId: 'ballistic_stream', group: 'auto' }
      },
      subsystems: { reactor: 'fast_recharge', engine: 'high_speed', shield: 'focused', armor: 'standard' }
    },
    siphon_duelist: {
      id: 'siphon_duelist',
      label: 'ION DUELIST',
      role: 'Ion Fry',
      summary: 'Plasma Bolt (LMB Fast Snap) · Ion Beam (RMB Fry) · Steady Flanks · Auto PD',
      mounts: {
        bow_port: { weaponId: 'plasma_bolt', group: 'primary' },
        bow_stbd: { weaponId: 'siphon_tether', group: 'secondary' },
        wing_port: { weaponId: 'plasma_cannon', group: 'steady' },
        wing_stbd: { weaponId: 'plasma_cannon', group: 'steady' },
        stern_port: { weaponId: 'ballistic_stream', group: 'auto' },
        stern_stbd: { weaponId: 'ballistic_stream', group: 'auto' }
      },
      subsystems: { reactor: 'high_capacity', engine: 'agile', shield: 'focused', armor: 'heavy' }
    },
    beam_repulsor: {
      id: 'beam_repulsor',
      label: 'TORCH SKIRMISHER',
      role: 'Burn',
      summary: 'Plasma Jet (LMB Scorch) · Shield Disruptor (RMB) · Steady Flanks · Auto PD',
      mounts: {
        bow_port: { weaponId: 'plasma_jet', group: 'primary' },
        bow_stbd: { weaponId: 'shield_disruptor', group: 'secondary' },
        wing_port: { weaponId: 'plasma_cannon', group: 'steady' },
        wing_stbd: { weaponId: 'plasma_cannon', group: 'steady' },
        stern_port: { weaponId: 'ballistic_stream', group: 'auto' },
        stern_stbd: { weaponId: 'ballistic_stream', group: 'auto' }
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
      summary: 'Broadside Railguns (LMB) · Shield Disruptor (RMB) · Fore Plasma Battery · 5x PD',
      mounts: {
        dorsal_fore: { weaponId: 'plasma_battery', group: 'steady' },
        dorsal_mid: { weaponId: 'shield_disruptor', group: 'secondary' },
        broad_port: { weaponId: 'railgun', group: 'primary' },
        broad_stbd: { weaponId: 'railgun', group: 'primary' },
        pd_bow_port: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_bow_stbd: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_aft_port: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_aft_stbd: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_stern: { weaponId: 'shrapnel_cone', group: 'auto' }
      },
      subsystems: { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'standard' }
    },
    lance_escort: {
      id: 'lance_escort',
      label: 'BREACH IRONCLAD',
      role: 'Brawler',
      summary: 'Broadside Twin Cannons (LMB) · Breacher Pod (RMB) · Fore Heavy Rotary · 5x PD',
      mounts: {
        dorsal_fore: { weaponId: 'heavy_rotary', group: 'steady' },
        dorsal_mid: { weaponId: 'breacher_pod', group: 'secondary' },
        broad_port: { weaponId: 'twin_cannon', group: 'primary' },
        broad_stbd: { weaponId: 'twin_cannon', group: 'primary' },
        pd_bow_port: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_bow_stbd: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_aft_port: { weaponId: 'shrapnel_cone', group: 'auto' },
        pd_aft_stbd: { weaponId: 'shrapnel_cone', group: 'auto' },
        pd_stern: { weaponId: 'shrapnel_cone', group: 'auto' }
      },
      subsystems: { reactor: 'fast_recharge', engine: 'balanced', shield: 'focused', armor: 'heavy' }
    },
    siphon_fortress: {
      id: 'siphon_fortress',
      label: 'AIRBURST FLANKER',
      role: 'Artillery',
      summary: 'Broadside Airburst Howitzers (LMB) · Flanker Missiles (RMB) · Fore Plasma · 5x PD',
      mounts: {
        dorsal_fore: { weaponId: 'plasma_battery', group: 'steady' },
        dorsal_mid: { weaponId: 'flanker_missiles', group: 'secondary' },
        broad_port: { weaponId: 'airburst_howitzer', group: 'primary' },
        broad_stbd: { weaponId: 'airburst_howitzer', group: 'primary' },
        pd_bow_port: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_bow_stbd: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_aft_port: { weaponId: 'shrapnel_cone', group: 'auto' },
        pd_aft_stbd: { weaponId: 'shrapnel_cone', group: 'auto' },
        pd_stern: { weaponId: 'shrapnel_cone', group: 'auto' }
      },
      subsystems: { reactor: 'high_capacity', engine: 'agile', shield: 'wide_arc', armor: 'heavy' }
    },
    siege_artillery: {
      id: 'siege_artillery',
      label: 'THERMITE SIEGE',
      role: 'Burn Siege',
      summary: 'Broadside Thermite Torpedoes (LMB) · 8x MLRS Wave (RMB) · Fore Heavy Rotary · 5x PD',
      mounts: {
        dorsal_fore: { weaponId: 'heavy_rotary', group: 'steady' },
        dorsal_mid: { weaponId: 'mlrs_barrage', group: 'secondary' },
        broad_port: { weaponId: 'siege_torpedo', group: 'primary' },
        broad_stbd: { weaponId: 'siege_torpedo', group: 'primary' },
        pd_bow_port: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_bow_stbd: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_aft_port: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_aft_stbd: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_stern: { weaponId: 'shrapnel_cone', group: 'auto' }
      },
      subsystems: { reactor: 'high_capacity', engine: 'balanced', shield: 'wide_arc', armor: 'heavy' }
    },
    rocket_salvo_line: {
      id: 'rocket_salvo_line',
      label: 'SALVO CORSAIR',
      role: 'Anti-Swarm',
      summary: 'Broadside Rocket Salvos (LMB) · Flechette Cannon (RMB) · Fore Flak Curtain · 5x PD',
      mounts: {
        dorsal_fore: { weaponId: 'flak_cannon', group: 'auto' },
        dorsal_mid: { weaponId: 'flechette_cannon', group: 'secondary' },
        broad_port: { weaponId: 'rocket_salvo', group: 'primary' },
        broad_stbd: { weaponId: 'rocket_salvo', group: 'primary' },
        pd_bow_port: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_bow_stbd: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_aft_port: { weaponId: 'shrapnel_cone', group: 'auto' },
        pd_aft_stbd: { weaponId: 'shrapnel_cone', group: 'auto' },
        pd_stern: { weaponId: 'shrapnel_cone', group: 'auto' }
      },
      subsystems: { reactor: 'balanced', engine: 'high_speed', shield: 'standard', armor: 'standard' }
    },
    beam_guardian: {
      id: 'beam_guardian',
      label: 'BURST & ION',
      role: 'Ion Fry',
      summary: 'Broadside Burst Lasers (LMB) · Ion Beam (RMB) · Fore Cutting Beam · 5x PD',
      mounts: {
        dorsal_fore: { weaponId: 'channeled_laser', group: 'steady' },
        dorsal_mid: { weaponId: 'siphon_tether', group: 'secondary' },
        broad_port: { weaponId: 'particle_lance', group: 'primary' },
        broad_stbd: { weaponId: 'particle_lance', group: 'primary' },
        pd_bow_port: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_bow_stbd: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_aft_port: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_aft_stbd: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_stern: { weaponId: 'shrapnel_cone', group: 'auto' }
      },
      subsystems: { reactor: 'high_capacity', engine: 'agile', shield: 'wide_arc', armor: 'heavy' }
    },
    tempo_cruiser: {
      id: 'tempo_cruiser',
      label: 'PULSE VANGUARD',
      role: 'Tempo',
      summary: 'Broadside Plasma Bolts (LMB) · Flanker Missiles (RMB) · Fore Cutting Beam · 5x PD',
      mounts: {
        dorsal_fore: { weaponId: 'channeled_laser', group: 'steady' },
        dorsal_mid: { weaponId: 'flanker_missiles', group: 'secondary' },
        broad_port: { weaponId: 'plasma_bolt', group: 'primary' },
        broad_stbd: { weaponId: 'plasma_bolt', group: 'primary' },
        pd_bow_port: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_bow_stbd: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_aft_port: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_aft_stbd: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_stern: { weaponId: 'shrapnel_cone', group: 'auto' }
      },
      subsystems: { reactor: 'fast_recharge', engine: 'high_speed', shield: 'focused', armor: 'standard' }
    },
    plasma_brawler: {
      id: 'plasma_brawler',
      label: 'SCORCH & MINES',
      role: 'Mine Trap',
      summary: 'Broadside Plasma Jets (LMB Burn) · Mine Launcher (RMB) · Fore Plasma Battery · 5x PD',
      mounts: {
        dorsal_fore: { weaponId: 'plasma_battery', group: 'steady' },
        dorsal_mid: { weaponId: 'mine_launcher', group: 'secondary' },
        broad_port: { weaponId: 'plasma_jet', group: 'primary' },
        broad_stbd: { weaponId: 'plasma_jet', group: 'primary' },
        pd_bow_port: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_bow_stbd: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_aft_port: { weaponId: 'shrapnel_cone', group: 'auto' },
        pd_aft_stbd: { weaponId: 'shrapnel_cone', group: 'auto' },
        pd_stern: { weaponId: 'shrapnel_cone', group: 'auto' }
      },
      subsystems: { reactor: 'balanced', engine: 'agile', shield: 'standard', armor: 'heavy' }
    }
  };

  /** Ready-to-fly Destroyer Blueprint Presets (LMB = Twin Forward Prow M Batteries · RMB = Cloak / Tactical Bay · STEADY = 2x Wing M · AUTO = 4x PD) */
  const DESTROYER_PRESETS = {
    ghost_sub: {
      id: 'ghost_sub',
      label: 'GHOST SUB',
      role: 'Stealth Torp',
      summary: 'Twin Thermite Torpedoes (LMB) · Cloak Field (RMB) · Twin Plasma Batteries · 4x PD',
      mounts: {
        prow_port: { weaponId: 'siege_torpedo', group: 'primary' },
        prow_stbd: { weaponId: 'siege_torpedo', group: 'primary' },
        dorsal_mid: { weaponId: 'cloak_field', group: 'secondary' },
        steady_port: { weaponId: 'plasma_battery', group: 'steady' },
        steady_stbd: { weaponId: 'plasma_battery', group: 'steady' },
        pd_bow_port: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_bow_stbd: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_aft_port: { weaponId: 'shrapnel_cone', group: 'auto' },
        pd_aft_stbd: { weaponId: 'shrapnel_cone', group: 'auto' }
      },
      subsystems: { reactor: 'balanced', engine: 'high_speed', shield: 'standard', armor: 'standard' }
    },
    rail_lancer: {
      id: 'rail_lancer',
      label: 'RAIL LANCER',
      role: 'Stealth Sniper',
      summary: 'Twin Railguns (LMB) · Cloak Field (RMB) · Twin Plasma Batteries · 4x PD',
      mounts: {
        prow_port: { weaponId: 'railgun', group: 'primary' },
        prow_stbd: { weaponId: 'railgun', group: 'primary' },
        dorsal_mid: { weaponId: 'cloak_field', group: 'secondary' },
        steady_port: { weaponId: 'plasma_battery', group: 'steady' },
        steady_stbd: { weaponId: 'plasma_battery', group: 'steady' },
        pd_bow_port: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_bow_stbd: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_aft_port: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_aft_stbd: { weaponId: 'ballistic_stream', group: 'auto' }
      },
      subsystems: { reactor: 'balanced', engine: 'agile', shield: 'standard', armor: 'standard' }
    },
    breach_hound: {
      id: 'breach_hound',
      label: 'BREACH HOUND',
      role: 'Prow Brawler',
      summary: 'Twin Cannons x2 (LMB) · Breacher Pod (RMB) · Twin Heavy Rotaries · 4x PD',
      mounts: {
        prow_port: { weaponId: 'twin_cannon', group: 'primary' },
        prow_stbd: { weaponId: 'twin_cannon', group: 'primary' },
        dorsal_mid: { weaponId: 'breacher_pod', group: 'secondary' },
        steady_port: { weaponId: 'heavy_rotary', group: 'steady' },
        steady_stbd: { weaponId: 'heavy_rotary', group: 'steady' },
        pd_bow_port: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_bow_stbd: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_aft_port: { weaponId: 'shrapnel_cone', group: 'auto' },
        pd_aft_stbd: { weaponId: 'shrapnel_cone', group: 'auto' }
      },
      subsystems: { reactor: 'balanced', engine: 'balanced', shield: 'focused', armor: 'standard' }
    },
    ion_stalker: {
      id: 'ion_stalker',
      label: 'ION STALKER',
      role: 'Shield Striker',
      summary: 'Twin Plasma Bolts (LMB) · Shield Disruptor (RMB) · Twin Plasma Batteries · 4x PD',
      mounts: {
        prow_port: { weaponId: 'plasma_bolt', group: 'primary' },
        prow_stbd: { weaponId: 'plasma_bolt', group: 'primary' },
        dorsal_mid: { weaponId: 'shield_disruptor', group: 'secondary' },
        steady_port: { weaponId: 'plasma_battery', group: 'steady' },
        steady_stbd: { weaponId: 'plasma_battery', group: 'steady' },
        pd_bow_port: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_bow_stbd: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_aft_port: { weaponId: 'shrapnel_cone', group: 'auto' },
        pd_aft_stbd: { weaponId: 'shrapnel_cone', group: 'auto' }
      },
      subsystems: { reactor: 'balanced', engine: 'agile', shield: 'standard', armor: 'standard' }
    }
  };

  /** Ready-to-fly Cruiser Blueprint Presets (LMB = 2x Large Broadsides · RMB = Large Tactical Bay · STEADY = 2x M Secondaries · AUTO = Flak + 6x PD) */
  const CRUISER_PRESETS = {
    line_breaker: {
      id: 'line_breaker',
      label: 'LINE BREAKER',
      role: 'Standoff Capital',
      summary: 'Broadside Mass Drivers (LMB) · Gravity Vortex (RMB) · Twin Plasma Batteries · Flak + 6x PD',
      mounts: {
        broad_port: { weaponId: 'mass_driver', group: 'primary' },
        broad_stbd: { weaponId: 'mass_driver', group: 'primary' },
        dorsal_mid: { weaponId: 'gravity_vortex', group: 'secondary' },
        steady_port: { weaponId: 'plasma_battery', group: 'steady' },
        steady_stbd: { weaponId: 'plasma_battery', group: 'steady' },
        flak_aft: { weaponId: 'flak_cannon', group: 'auto' },
        pd_bow_port: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_bow_stbd: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_mid_port: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_mid_stbd: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_aft_port: { weaponId: 'shrapnel_cone', group: 'auto' },
        pd_aft_stbd: { weaponId: 'shrapnel_cone', group: 'auto' }
      },
      subsystems: { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'standard' }
    },
    photon_flagship: {
      id: 'photon_flagship',
      label: 'PHOTON FLAGSHIP',
      role: 'Torpedo Line Ship',
      summary: 'Broadside Photon Torpedoes (LMB) · Wild Weasel (RMB) · Twin Heavy Rotaries · Flak + 6x PD',
      mounts: {
        broad_port: { weaponId: 'photon_torpedo', group: 'primary' },
        broad_stbd: { weaponId: 'photon_torpedo', group: 'primary' },
        dorsal_mid: { weaponId: 'wild_weasel', group: 'secondary' },
        steady_port: { weaponId: 'heavy_rotary', group: 'steady' },
        steady_stbd: { weaponId: 'heavy_rotary', group: 'steady' },
        flak_aft: { weaponId: 'flak_cannon', group: 'auto' },
        pd_bow_port: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_bow_stbd: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_mid_port: { weaponId: 'shrapnel_cone', group: 'auto' },
        pd_mid_stbd: { weaponId: 'shrapnel_cone', group: 'auto' },
        pd_aft_port: { weaponId: 'shrapnel_cone', group: 'auto' },
        pd_aft_stbd: { weaponId: 'shrapnel_cone', group: 'auto' }
      },
      subsystems: { reactor: 'balanced', engine: 'high_speed', shield: 'standard', armor: 'heavy' }
    },
    lance_command: {
      id: 'lance_command',
      label: 'LANCE COMMAND',
      role: 'Beam Sovereign',
      summary: 'Broadside Heavy Lances (LMB) · Repulsor Wave (RMB) · Twin Plasma Batteries · Flak + 6x PD',
      mounts: {
        broad_port: { weaponId: 'heavy_lance', group: 'primary' },
        broad_stbd: { weaponId: 'heavy_lance', group: 'primary' },
        dorsal_mid: { weaponId: 'repulsor_cone', group: 'secondary' },
        steady_port: { weaponId: 'plasma_battery', group: 'steady' },
        steady_stbd: { weaponId: 'plasma_battery', group: 'steady' },
        flak_aft: { weaponId: 'flak_cannon', group: 'auto' },
        pd_bow_port: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_bow_stbd: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_mid_port: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_mid_stbd: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_aft_port: { weaponId: 'shrapnel_cone', group: 'auto' },
        pd_aft_stbd: { weaponId: 'shrapnel_cone', group: 'auto' }
      },
      subsystems: { reactor: 'balanced', engine: 'agile', shield: 'standard', armor: 'standard' }
    },
    siege_mortar: {
      id: 'siege_mortar',
      label: 'SIEGE MORTAR',
      role: 'Area Bombard',
      summary: 'Broadside Plasma Mortars (LMB) · Tractor Beam (RMB) · Twin Plasma Batteries · Flak + 6x PD',
      mounts: {
        broad_port: { weaponId: 'plasma_mortar', group: 'primary' },
        broad_stbd: { weaponId: 'plasma_mortar', group: 'primary' },
        dorsal_mid: { weaponId: 'tractor_beam', group: 'secondary' },
        steady_port: { weaponId: 'plasma_battery', group: 'steady' },
        steady_stbd: { weaponId: 'plasma_battery', group: 'steady' },
        flak_aft: { weaponId: 'flak_cannon', group: 'auto' },
        pd_bow_port: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_bow_stbd: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_mid_port: { weaponId: 'shrapnel_cone', group: 'auto' },
        pd_mid_stbd: { weaponId: 'shrapnel_cone', group: 'auto' },
        pd_aft_port: { weaponId: 'shrapnel_cone', group: 'auto' },
        pd_aft_stbd: { weaponId: 'shrapnel_cone', group: 'auto' }
      },
      subsystems: { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'heavy' }
    },
    ion_sovereign: {
      id: 'ion_sovereign',
      label: 'ION SOVEREIGN',
      role: 'System-Fry Flagship',
      summary: 'Broadside Mass Drivers (LMB) · Capital Ion Disruptor (RMB) · Twin Cutting Beams · Flak + 6x PD',
      mounts: {
        broad_port: { weaponId: 'mass_driver', group: 'primary' },
        broad_stbd: { weaponId: 'mass_driver', group: 'primary' },
        dorsal_mid: { weaponId: 'capital_ion', group: 'secondary' },
        steady_port: { weaponId: 'channeled_laser', group: 'steady' },
        steady_stbd: { weaponId: 'channeled_laser', group: 'steady' },
        flak_aft: { weaponId: 'flak_cannon', group: 'auto' },
        pd_bow_port: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_bow_stbd: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_mid_port: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_mid_stbd: { weaponId: 'ballistic_stream', group: 'auto' },
        pd_aft_port: { weaponId: 'shrapnel_cone', group: 'auto' },
        pd_aft_stbd: { weaponId: 'shrapnel_cone', group: 'auto' }
      },
      subsystems: { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'standard' }
    }
  };

  function getShipDef(shipId) {
    return SHIPS[shipId] || SHIPS.fighter_mk1;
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
  HB.Data.cloneBomberPresetMounts = cloneBomberPresetMounts;
  HB.Data.cloneCorvettePresetMounts = cloneCorvettePresetMounts;
  HB.Data.cloneFrigatePresetMounts = cloneFrigatePresetMounts;
  HB.Data.cloneDestroyerPresetMounts = cloneDestroyerPresetMounts;
  HB.Data.cloneCruiserPresetMounts = cloneCruiserPresetMounts;
  HB.Data.buildEffectiveShipDef = buildEffectiveShipDef;
})(window);
