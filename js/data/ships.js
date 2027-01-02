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
  // Constant base turret turn rates (rad/s) determined strictly by mount size across all ships.
  // Fixed non-turreted forward hardpoints keep turnRate: 0.
  const MOUNT_TURN_RATES = {
    small: 3.5,
    medium: 2.0,
    large: 0.5
  };

  // Declarative 4×90° Quadrant Firing-Arc Grammar (aligned flush with ±45° / ±135° shield dividers).
  // Any ship mount may specify `arc: 'F' | 'FP' | 'FS' | ...` and receive exact ship-centered arcCenter / arcWidth.
  const ARC_CODES = {
    F: { arcCenter: 0, arcWidth: 90 * HB.Math.DEG_TO_RAD, label: 'FRONT (90°)' },
    FP: { arcCenter: -45 * HB.Math.DEG_TO_RAD, arcWidth: 180 * HB.Math.DEG_TO_RAD, label: 'FRONT + PORT (180°)' },
    FS: { arcCenter: 45 * HB.Math.DEG_TO_RAD, arcWidth: 180 * HB.Math.DEG_TO_RAD, label: 'FRONT + STBD (180°)' },
    P: { arcCenter: -90 * HB.Math.DEG_TO_RAD, arcWidth: 90 * HB.Math.DEG_TO_RAD, label: 'PORT (90°)' },
    S: { arcCenter: 90 * HB.Math.DEG_TO_RAD, arcWidth: 90 * HB.Math.DEG_TO_RAD, label: 'STBD (90°)' },
    PR: { arcCenter: -135 * HB.Math.DEG_TO_RAD, arcWidth: 180 * HB.Math.DEG_TO_RAD, label: 'PORT + REAR (180°)' },
    SR: { arcCenter: 135 * HB.Math.DEG_TO_RAD, arcWidth: 180 * HB.Math.DEG_TO_RAD, label: 'STBD + REAR (180°)' },
    R: { arcCenter: Math.PI, arcWidth: 90 * HB.Math.DEG_TO_RAD, label: 'REAR (90°)' },
    FPS: { arcCenter: 0, arcWidth: 270 * HB.Math.DEG_TO_RAD, label: 'FORE + FLANKS (270°)' },
    RPS: { arcCenter: Math.PI, arcWidth: 270 * HB.Math.DEG_TO_RAD, label: 'AFT + FLANKS (270°)' },
    FPR: { arcCenter: -90 * HB.Math.DEG_TO_RAD, arcWidth: 270 * HB.Math.DEG_TO_RAD, label: 'PORT + FORE/AFT (270°)' },
    FSR: { arcCenter: 90 * HB.Math.DEG_TO_RAD, arcWidth: 270 * HB.Math.DEG_TO_RAD, label: 'STBD + FORE/AFT (270°)' },
    ALL: { arcCenter: 0, arcWidth: HB.Math.TWO_PI, label: 'ALL-AROUND (360°)' }
  };

  function applyArcCode(mount) {
    if (!mount || !mount.arc) return mount;
    const spec = ARC_CODES[mount.arc];
    if (!spec) return mount;
    mount.arcCenter = spec.arcCenter;
    mount.arcWidth = spec.arcWidth;
    return mount;
  }

  /**
   * Canonical Side-by-Side Ship Movement Profiles (Single Source of Truth).
   * Stored in human-readable accelerations (u/s² = F / m) so every hull's speed,
   * linear inertia, and turn authority can be audited together at a glance without
   * mass-scaled forces accidentally inverting across ship classes.
   * Note: Steady-state turn rate is turnAccel / angularDrag (always kept >= maxTurnRate).
   */
  const SHIP_MOVEMENT_PROFILES = {
    // Class          Cruise  Boost  ThrA  RetA  BstA  TurnA  MaxTurn(°/s)    AngD  LinD   OvrD  BstEn  BstBrn
    fighter_mk1:   { maxCruiseSpeed: 350, maxBoostSpeed: 540, thrustAccel: 235, retroAccel: 175, boostAccel: 500, turnAccel: 17.5, maxTurnRate: 2.55, angularDrag: 6.2, linearDrag: 0.001, overspeedDrag: 0.34, boostEnergyPerSec: 27,  boostBurnPerSec: 32 },
    corvette_mk1:  { maxCruiseSpeed: 235, maxBoostSpeed: 365, thrustAccel: 145, retroAccel: 105, boostAccel: 290, turnAccel: 4.8,  maxTurnRate: 1.02, angularDrag: 4.4, linearDrag: 0.001, overspeedDrag: 0.31, boostEnergyPerSec: 40,  boostBurnPerSec: 28 },
    bomber_mk1:    { maxCruiseSpeed: 200, maxBoostSpeed: 305, thrustAccel: 105, retroAccel: 72,  boostAccel: 215, turnAccel: 3.2,  maxTurnRate: 0.68, angularDrag: 4.0, linearDrag: 0.001, overspeedDrag: 0.33, boostEnergyPerSec: 33,  boostBurnPerSec: 32 },
    destroyer_mk1: { maxCruiseSpeed: 215, maxBoostSpeed: 325, thrustAccel: 115, retroAccel: 62,  boostAccel: 235, turnAccel: 1.45, maxTurnRate: 0.46, angularDrag: 2.5, linearDrag: 0.001, overspeedDrag: 0.30, boostEnergyPerSec: 38,  boostBurnPerSec: 22 },
    frigate_mk1:   { maxCruiseSpeed: 185, maxBoostSpeed: 285, thrustAccel: 95,  retroAccel: 54,  boostAccel: 195, turnAccel: 0.95, maxTurnRate: 0.32, angularDrag: 2.3, linearDrag: 0.001, overspeedDrag: 0.28, boostEnergyPerSec: 38,  boostBurnPerSec: 24 },
    cruiser_mk1:   { maxCruiseSpeed: 160, maxBoostSpeed: 245, thrustAccel: 78,  retroAccel: 44,  boostAccel: 165, turnAccel: 0.68, maxTurnRate: 0.22, angularDrag: 1.9, linearDrag: 0.001, overspeedDrag: 0.26, boostEnergyPerSec: 46,  boostBurnPerSec: 20 },
    freighter_mk1: { maxCruiseSpeed: 68,  maxBoostSpeed: 68,  thrustAccel: 52,  retroAccel: 53,  boostAccel: 52,  turnAccel: 2.4,  maxTurnRate: 0.58, angularDrag: 3.6, linearDrag: 0.34,  overspeedDrag: 3.4,  boostEnergyPerSec: 999, boostBurnPerSec: 0 }
  };

  function buildMovementProps(shipId, mass) {
    const p = SHIP_MOVEMENT_PROFILES[shipId];
    if (!p) return {};
    const out = {
      thrustForce: Math.round(mass * p.thrustAccel),
      retroForce: Math.round(mass * p.retroAccel),
      boostForce: Math.round(mass * p.boostAccel),
      boostEnergyPerSec: p.boostEnergyPerSec,
      linearDrag: p.linearDrag,
      maxCruiseSpeed: p.maxCruiseSpeed,
      maxBoostSpeed: p.maxBoostSpeed,
      overspeedDrag: p.overspeedDrag,
      turnAccel: p.turnAccel,
      maxTurnRate: p.maxTurnRate,
      angularDrag: p.angularDrag
    };
    if (p.boostBurnPerSec > 0) out.boostBurnPerSec = p.boostBurnPerSec;
    return out;
  }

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

      // Movement & rotational dynamics sourced from SHIP_MOVEMENT_PROFILES above
      ...buildMovementProps('fighter_mk1', 100),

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
          defaultWeapon: 'autocannon',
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
          defaultWeapon: 'assault_rockets',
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
        farline: {
          wing_port: { x: 20, y: -22 },
          wing_stbd: { x: 20, y: 22 }
        },
        union: {
          wing_port: { x: 4, y: -18 },
          wing_stbd: { x: 4, y: 18 }
        }
      },
      // Default 2-slot Core loadout (LMB = Anti-Fighter Autocannon · RMB = Assault Rockets); overridden by Refit
      weaponLoadout: ['autocannon', 'assault_rockets'],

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
      mass: 280,

      // Shieldless heavy armor + high-capacity ordnance reactor
      maxHull: 250,
      maxEnergy: 145,
      energyRegenPerSec: 25,
      energyRegenDelay: 0.36,

      // Movement & rotational dynamics sourced from SHIP_MOVEMENT_PROFILES above (heavy strike sled)
      ...buildMovementProps('bomber_mk1', 280),
      flankShear: { arcs: ['left', 'right'], hullRatio: 0.58, damageRatio: 0.34 },

      // Shieldless Heavy Armor — Strike Craft use 2 weapon buttons (LMB + RMB); Warships introduce Q-Shields & MMB
      hasShield: false,
      usesSecondaryCapacitor: false,
      frontArcHalfAngle: 0,
      shieldRadius: 0,
      shieldUpkeepPerSec: 0,
      shieldEnergyPerDamage: 0,
      shieldMinActivateEnergy: 0,

      hardpoints: [
        { x: 25, y: -14, mountSize: 'small' },
        { x: 36, y: 0, mountSize: 'medium' }
      ],

      // 2 Distinct Strike Craft Hardpoints: Small Nose Gun (LMB) + Medium Strike Bay (RMB)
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
          defaultWeapon: 'autocannon',
          defaultGroup: 'primary'
        },
        {
          id: 'strike_bay',
          label: 'STRIKE BAY',
          x: 36,
          y: 0,
          kind: 'hardpoint',
          mountStyle: 'bomber_strike_bay',
          mountTag: 'strike_bay',
          size: 'medium',
          arcCenter: 0,
          arcWidth: 0,
          turnRate: 0,
          defaultWeapon: 'thermite_rockets',
          defaultGroup: 'secondary'
        }
      ],
      // Pixel-measured hardpoint alignment for faction-specific Bomber hulls (124-unit draw size)
      factionMounts: {
        farline: {
          nose_gun: { x: 36, y: -50 },
          strike_bay: { x: 46, y: 0 }
        }
      },
      weaponLoadout: ['autocannon', 'thermite_rockets'],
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
      maxHull: 345,
      directionalArmor: {
        front: 40,
        left: 30,
        right: 30,
        rear: 21,
        armorRating: 6,
        frontHalfDeg: 45,
        rearHalfDeg: 45,
        mountDisableThreshold: 45,
        engineDisableThreshold: 60,
        rebootDelay: 2.0,
        rebootDuration: 22.5
      },
      maxEnergy: 205,
      energyRegenPerSec: 36,
      energyRegenDelay: 0.38,
      shieldHitRegenDelay: 6.0,
      quadShields: {
        front: 48,
        left: 36,
        right: 36,
        rear: 24,
        rechargePoolPerSec: 5.5,
        downDuration: 5.5,
        highEnginesSpeedMult: 1.30
      },

      // Movement & rotational dynamics sourced from SHIP_MOVEMENT_PROFILES above
      ...buildMovementProps('corvette_mk1', 480),

      // Directional Shield Geometry
      frontArcHalfAngle: 90 * HB.Math.DEG_TO_RAD,

      shieldRadius: 132,
      shieldUpkeepPerSec: 17,
      shieldEnergyPerDamage: 0.95,
      shieldMinActivateEnergy: 42,

      // 2-Button Shielded Gunboat (LMB + RMB + Q 4-Quad Shields; MMB Secondary Capacitor Bank debuts on Frigate+)
      usesSecondaryCapacitor: false,

      // Legacy hardpoints reference kept in sync with twin bow guns & twin ordnance pods
      hardpoints: [
        { x: 62, y: -22, mountSize: 'small' },
        { x: 62, y: 22, mountSize: 'small' },
        { x: 6, y: -38, mountSize: 'small' },
        { x: 6, y: 38, mountSize: 'small' }
      ],

      // 4 Clean Anti-Fighter Gunboat Mounts ("a gun is a gun" — Small mounts track at constant 3.5 rad/s!):
      // 2× Small Escort Gun Turrets (LMB: FP / FS 180° — converge Front, screen Flanks vs agile Fighters)
      // + 2× Small Flank Ordnance Pods (RMB: FP / FS 180° — Front + mounted side)
      mounts: [
        {
          id: 'bow_port',
          label: 'PORT PROW GUN',
          x: 62,
          y: -22,
          kind: 'turret',
          mountStyle: 'pd_turret',
          size: 'small',
          armorArc: 'front',
          arc: 'FP',
          turnRate: MOUNT_TURN_RATES.small,
          pairId: 'bow_stbd',
          defaultWeapon: 'autocannon',
          defaultGroup: 'primary'
        },
        {
          id: 'bow_stbd',
          label: 'STBD PROW GUN',
          x: 62,
          y: 22,
          kind: 'turret',
          mountStyle: 'pd_turret',
          size: 'small',
          armorArc: 'front',
          arc: 'FS',
          turnRate: MOUNT_TURN_RATES.small,
          pairId: 'bow_port',
          defaultWeapon: 'autocannon',
          defaultGroup: 'primary'
        },
        {
          id: 'pod_port',
          label: 'PORT ORDNANCE POD',
          x: 6,
          y: -38,
          kind: 'turret',
          mountStyle: 'tactical_bay',
          size: 'small',
          armorArc: 'left',
          arc: 'FP',
          turnRate: MOUNT_TURN_RATES.small,
          pairId: 'pod_stbd',
          defaultWeapon: 'interceptor_missiles',
          defaultGroup: 'secondary'
        },
        {
          id: 'pod_stbd',
          label: 'STBD ORDNANCE POD',
          x: 6,
          y: 38,
          kind: 'turret',
          mountStyle: 'tactical_bay',
          size: 'small',
          armorArc: 'right',
          arc: 'FS',
          turnRate: MOUNT_TURN_RATES.small,
          pairId: 'pod_port',
          defaultWeapon: 'interceptor_missiles',
          defaultGroup: 'secondary'
        }
      ],
      // Pixel-measured barbette alignment for faction-specific Corvette hulls (280-unit draw size)
      factionMounts: {
        farline: {
          bow_port: { x: 102, y: -57 },
          bow_stbd: { x: 102, y: 57 },
          pod_port: { x: 26, y: 0 },
          pod_stbd: { x: -49, y: 0 }
        }
      },
      weaponLoadout: [
        'autocannon',
        'autocannon',
        'interceptor_missiles',
        'interceptor_missiles'
      ],

      // Reserved for Phase 5 multi-part Dreadnoughts
      subParts: []
    },

    frigate_mk1: {
      id: 'frigate_mk1',
      name: 'Aegis MK-I',
      shipClass: 'Frigate',

      // 9.36x Fighter linear scale (2.76x Corvette! 88x Fighter area); imposing 9pt line frigate & capital broadside warship
      scale: 9.36,
      radius: 254,
      mass: 1800,

      // Survival & 4-Quadrant Shields (9pt SFB Escort Frigate: 4×90° quadrants — LMB F 90°, RMB FP+FS 180°, MMB 360°)
      maxHull: 1080,
      usesSecondaryCapacitor: true,
      secondaryCapacitorConfig: { max: 100, regenPerSec: 18, regenDelay: 0.70, emptyLockThreshold: 25 },
      directionalArmor: {
        front: 155,
        left: 155,
        right: 155,
        rear: 105,
        armorRating: 22,
        frontHalfDeg: 45,
        rearHalfDeg: 45,
        mountDisableThreshold: 162,
        engineDisableThreshold: 118,
        rebootDelay: 2.0,
        rebootDuration: 30.0
      },
      maxEnergy: 360,
      energyRegenPerSec: 65,
      energyRegenDelay: 0.35,
      shieldHitRegenDelay: 6.0,
      quadShields: {
        front: 150,
        left: 125,
        right: 125,
        rear: 85,
        rechargePoolPerSec: 13.5,
        downDuration: 7.8,
        highEnginesSpeedMult: 1.30
      },

      // Movement & rotational dynamics sourced from SHIP_MOVEMENT_PROFILES above
      ...buildMovementProps('frigate_mk1', 1800),

      // Directional Shield Geometry
      frontArcHalfAngle: 90 * HB.Math.DEG_TO_RAD,

      shieldRadius: 342,
      shieldUpkeepPerSec: 20,
      shieldEnergyPerDamage: 0.85,
      shieldMinActivateEnergy: 72,

      // Legacy hardpoints reference kept empty (all 6 mounts are rotating turrets)
      hardpoints: [],

      // 6 SFB Escort Frigate Mounts (100% Manual Controls · 4×90° Quadrant Grammar):
      // - LMB: 2× Front Main Batteries (F: -45°..+45°, flush with Front Shield)
      // - RMB: 2× Paired Tactical Pods (FP: -135°..+45° Port / FS: -45°..+135° Stbd — converge Fore, cover Flanks)
      // - MMB / SPACE: 2 Linked Secondary Capacitor Bank Turrets (FPS 270° + RPS 270° -> 360° all-around)
      mounts: [
        {
          id: 'dorsal_fore',
          label: 'FORE SECONDARY BANK',
          x: 144,
          y: 0,
          kind: 'turret',
          mountStyle: 'steady_turret',
          size: 'medium',
          armorArc: 'front',
          arc: 'FPS',
          turnRate: MOUNT_TURN_RATES.medium,
          linkedBank: true,
          defaultWeapon: 'plasma_battery',
          defaultGroup: 'secondary_bank'
        },
        {
          id: 'sec_aft',
          label: 'AFT SECONDARY BANK',
          x: -160,
          y: 0,
          kind: 'turret',
          mountStyle: 'steady_turret',
          size: 'medium',
          armorArc: 'rear',
          arc: 'RPS',
          turnRate: MOUNT_TURN_RATES.medium,
          linkedBank: true,
          defaultWeapon: 'plasma_battery',
          defaultGroup: 'secondary_bank'
        },
        {
          id: 'rmb_port',
          label: 'PORT TACTICAL POD',
          x: -29,
          y: -115,
          kind: 'turret',
          mountStyle: 'tactical_bay',
          size: 'medium',
          armorArc: 'left',
          arc: 'FP',
          turnRate: MOUNT_TURN_RATES.medium,
          pairId: 'rmb_stbd',
          defaultWeapon: 'pincer_cruise',
          defaultGroup: 'secondary'
        },
        {
          id: 'rmb_stbd',
          label: 'STBD TACTICAL POD',
          x: -29,
          y: 115,
          kind: 'turret',
          mountStyle: 'tactical_bay',
          size: 'medium',
          armorArc: 'right',
          arc: 'FS',
          turnRate: MOUNT_TURN_RATES.medium,
          pairId: 'rmb_port',
          defaultWeapon: 'pincer_cruise',
          defaultGroup: 'secondary'
        },
        {
          id: 'broad_port_fore',
          label: 'PORT FORE BATTERY',
          x: 62,
          y: -115,
          kind: 'turret',
          mountStyle: 'broadside_heavy',
          subStyle: 'fore_broadside',
          size: 'medium',
          armorArc: 'front',
          arc: 'F',
          turnRate: MOUNT_TURN_RATES.medium,
          pairId: 'broad_stbd_fore',
          defaultWeapon: 'railgun',
          defaultGroup: 'primary'
        },
        {
          id: 'broad_stbd_fore',
          label: 'STBD FORE BATTERY',
          x: 62,
          y: 115,
          kind: 'turret',
          mountStyle: 'broadside_heavy',
          subStyle: 'fore_broadside',
          size: 'medium',
          armorArc: 'front',
          arc: 'F',
          turnRate: MOUNT_TURN_RATES.medium,
          pairId: 'broad_port_fore',
          defaultWeapon: 'railgun',
          defaultGroup: 'primary'
        }
      ],
      // Pixel-measured barbette alignment for faction-specific Frigate hulls (768-unit draw size)
      factionMounts: {
        treaty: {
          dorsal_fore: { x: 223, y: -57 },
          broad_port_fore: { x: 125, y: -57 },
          rmb_port: { x: -12, y: -58 },
          broad_stbd_fore: { x: -13, y: 73 },
          rmb_stbd: { x: -161, y: 71 },
          sec_aft: { x: -221, y: 70 }
        },
        farline: {
          dorsal_fore: { x: -67, y: 0 },
          sec_aft: { x: -222, y: 0 },
          rmb_port: { x: -67, y: -116 },
          rmb_stbd: { x: -67, y: 116 },
          broad_port_fore: { x: 240, y: -114 },
          broad_stbd_fore: { x: 240, y: 114 }
        }
      },
      weaponLoadout: [
        'plasma_battery',
        'plasma_battery',
        'pincer_cruise',
        'pincer_cruise',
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

      // Survival & 4-Quadrant Shields (18pt SFB Battlecruiser Hunter-Killer: sits cleanly between Frigate 9pt & Cruiser 27pt)
      maxHull: 2780,
      directionalArmor: {
        front: 275,
        left: 220,
        right: 220,
        rear: 135,
        armorRating: 21,
        frontHalfDeg: 45,
        rearHalfDeg: 45,
        mountDisableThreshold: 410,
        engineDisableThreshold: 230,
        rebootDelay: 2.0,
        rebootDuration: 30.0
      },
      maxEnergy: 380,
      energyRegenPerSec: 68,
      energyRegenDelay: 0.35,
      shieldHitRegenDelay: 5.5,
      quadShields: {
        front: 365,
        left: 285,
        right: 285,
        rear: 175,
        rechargePoolPerSec: 36,
        downDuration: 7.8,
        highEnginesSpeedMult: 1.34
      },

      // Movement & rotational dynamics sourced from SHIP_MOVEMENT_PROFILES above
      ...buildMovementProps('destroyer_mk1', 2150),

      // Directional Shield Geometry
      frontArcHalfAngle: 90 * HB.Math.DEG_TO_RAD,
      shieldRadius: 420,
      shieldUpkeepPerSec: 20,
      shieldEnergyPerDamage: 0.85,
      shieldMinActivateEnergy: 76,

      // Unified Manual Secondary Capacitor Bank (MMB / Space) + lethal 18pt Triple-Prow firepower
      usesSecondaryCapacitor: true,
      secondaryCapacitorConfig: {
        max: 135,
        regenPerSec: 28,
        regenDelay: 0.65,
        emptyLockThreshold: 25
      },

      hardpoints: [],

      // 7 SFB Battlecruiser Hunter-Killer Mounts (4×90° Quadrant Grammar):
      // - LMB: 3× Medium Forward Prow Batteries (F: -45°..+45°, flush with Front Shield)
      // - RMB: 2× Paired Tactical Pods (FP: -135°..+45° Port / FS: -45°..+135° Stbd — converge Fore, cover Flanks)
      // - MMB / SPACE: 2× Linked Wing Secondary Bank Turrets (FPR + FSR 270° -> 360° all-around)
      mounts: [
        {
          id: 'prow_port',
          label: 'PORT PROW BATTERY',
          x: 181,
          y: -59,
          kind: 'turret',
          mountStyle: 'prow_heavy',
          size: 'medium',
          armorArc: 'left',
          arc: 'F',
          turnRate: MOUNT_TURN_RATES.medium,
          pairId: 'prow_stbd',
          defaultWeapon: 'railgun',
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
          armorArc: 'right',
          arc: 'F',
          turnRate: MOUNT_TURN_RATES.medium,
          pairId: 'prow_port',
          defaultWeapon: 'railgun',
          defaultGroup: 'primary'
        },
        {
          id: 'prow_center',
          label: 'CENTER PROW BATTERY',
          x: 205,
          y: 0,
          kind: 'turret',
          mountStyle: 'prow_heavy',
          size: 'medium',
          armorArc: 'front',
          arc: 'F',
          turnRate: MOUNT_TURN_RATES.medium,
          defaultWeapon: 'railgun',
          defaultGroup: 'primary'
        },
        {
          id: 'rmb_port',
          label: 'PORT TACTICAL POD',
          x: 16,
          y: -88,
          kind: 'turret',
          mountStyle: 'tactical_bay',
          size: 'medium',
          armorArc: 'left',
          arc: 'FP',
          turnRate: MOUNT_TURN_RATES.medium,
          pairId: 'rmb_stbd',
          defaultWeapon: 'pincer_cruise',
          defaultGroup: 'secondary'
        },
        {
          id: 'rmb_stbd',
          label: 'STBD TACTICAL POD',
          x: 16,
          y: 88,
          kind: 'turret',
          mountStyle: 'tactical_bay',
          size: 'medium',
          armorArc: 'right',
          arc: 'FS',
          turnRate: MOUNT_TURN_RATES.medium,
          pairId: 'rmb_port',
          defaultWeapon: 'pincer_cruise',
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
          arc: 'FPR',
          turnRate: MOUNT_TURN_RATES.medium,
          pairId: 'steady_stbd',
          linkedBank: true,
          defaultWeapon: 'flak_cannon',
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
          arc: 'FSR',
          turnRate: MOUNT_TURN_RATES.medium,
          pairId: 'steady_port',
          linkedBank: true,
          defaultWeapon: 'flak_cannon',
          defaultGroup: 'secondary_bank'
        }
      ],
      weaponLoadout: [
        'railgun',
        'railgun',
        'railgun',
        'pincer_cruise',
        'pincer_cruise',
        'flak_cannon',
        'flak_cannon'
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
      maxHull: 4150,
      usesSecondaryCapacitor: true,
      secondaryCapacitorConfig: { max: 100, regenPerSec: 18, regenDelay: 0.70, emptyLockThreshold: 25 },
      directionalArmor: {
        front: 325,
        left: 280,
        right: 280,
        rear: 185,
        armorRating: 24,
        frontHalfDeg: 45,
        rearHalfDeg: 45,
        mountDisableThreshold: 520,
        engineDisableThreshold: 360,
        rebootDelay: 2.0,
        rebootDuration: 30.0
      },
      maxEnergy: 580,
      energyRegenPerSec: 94,
      energyRegenDelay: 0.35,
      shieldHitRegenDelay: 6.0,
      quadShields: {
        front: 415,
        left: 350,
        right: 350,
        rear: 230,
        rechargePoolPerSec: 36,
        downDuration: 8.6,
        highEnginesSpeedMult: 1.28
      },

      // Movement & rotational dynamics sourced from SHIP_MOVEMENT_PROFILES above
      ...buildMovementProps('cruiser_mk1', 4100),

      // Directional Shield Geometry
      frontArcHalfAngle: 90 * HB.Math.DEG_TO_RAD,
      shieldRadius: 895,
      shieldUpkeepPerSec: 26,
      shieldEnergyPerDamage: 0.85,
      shieldMinActivateEnergy: 96,

      hardpoints: [],

      // 11 SFB 4×90° Quadrant Capital Battleship Mounts (100% Manual Controls):
      // - 4x Large (L) Main Batteries: 2× Fore (FP/FS 180°) + 2× Aft (P/S 90°) -> exact 2-gun coverage in FRONT, PORT, and STBD, 90° REAR blind spot!
      // - 1x Large (L) Dorsal Capital Tactical Bay (RMB: Spinal Siege / 32× Missile Storm)
      // - 6x Linked Secondary Capacitor Bank Turrets: 3 Port + 3 Starboard (MMB / SPACE — 360° combined, flush with ±45°/±135° lines)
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
          arc: 'P',
          turnRate: MOUNT_TURN_RATES.large,
          pairId: 'broad_stbd',
          defaultWeapon: 'heavy_railgun',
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
          arc: 'S',
          turnRate: MOUNT_TURN_RATES.large,
          pairId: 'broad_port',
          defaultWeapon: 'heavy_railgun',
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
          arc: 'FP',
          turnRate: MOUNT_TURN_RATES.large,
          pairId: 'broad_stbd_fore',
          defaultWeapon: 'heavy_railgun',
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
          arc: 'FS',
          turnRate: MOUNT_TURN_RATES.large,
          pairId: 'broad_port_fore',
          defaultWeapon: 'heavy_railgun',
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
          arc: 'FPS',
          turnRate: MOUNT_TURN_RATES.large,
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
          arc: 'FP',
          turnRate: MOUNT_TURN_RATES.medium,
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
          arc: 'FS',
          turnRate: MOUNT_TURN_RATES.medium,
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
          arc: 'FPR',
          turnRate: MOUNT_TURN_RATES.medium,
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
          arc: 'FSR',
          turnRate: MOUNT_TURN_RATES.medium,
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
          arc: 'PR',
          turnRate: MOUNT_TURN_RATES.medium,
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
          arc: 'SR',
          turnRate: MOUNT_TURN_RATES.medium,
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
        farline: {
          broad_port: { x: -255, y: -268 },
          broad_stbd: { x: -255, y: 268 },
          broad_port_fore: { x: 186, y: -268 },
          broad_stbd_fore: { x: 186, y: 268 },
          dorsal_mid: { x: 20, y: 0 },
          steady_port: { x: 540, y: -268 },
          steady_stbd: { x: 540, y: 268 },
          sec_mid_port: { x: -475, y: -132 },
          sec_mid_stbd: { x: -475, y: 132 },
          sec_aft_port: { x: -545, y: -330 },
          sec_aft_stbd: { x: -545, y: 330 }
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
        'heavy_railgun',
        'heavy_railgun',
        'heavy_railgun',
        'heavy_railgun',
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
      nonCombatant: true,
      engineDamagePenalty: 0.58,
      sensorSignature: { cold: 3200, thrust: 5600, hot: 8500 },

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
        frontHalfDeg: 45,
        rearHalfDeg: 45,
        mountDisableThreshold: 84,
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

      // Steady convoy cruise propulsion sourced from SHIP_MOVEMENT_PROFILES above
      ...buildMovementProps('freighter_mk1', 320),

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
          arc: 'FPS',
          turnRate: MOUNT_TURN_RATES.small,
          defaultWeapon: 'autocannon',
          defaultGroup: 'primary'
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
          arc: 'RPS',
          turnRate: MOUNT_TURN_RATES.small,
          defaultWeapon: 'autocannon',
          defaultGroup: 'primary'
        }
      ],
      weaponLoadout: ['autocannon', 'autocannon'],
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
          turnRate: MOUNT_TURN_RATES.small,
          defaultWeapon: 'autocannon',
          defaultGroup: 'primary'
        }
      ],
      weaponLoadout: ['autocannon'],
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
          turnRate: MOUNT_TURN_RATES.medium,
          defaultWeapon: 'flak_cannon',
          defaultGroup: 'primary'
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
          turnRate: MOUNT_TURN_RATES.small,
          defaultWeapon: 'autocannon',
          defaultGroup: 'primary'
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
          turnRate: MOUNT_TURN_RATES.small,
          defaultWeapon: 'shrapnel_cannon',
          defaultGroup: 'primary'
        }
      ],
      weaponLoadout: ['flak_cannon', 'autocannon', 'shrapnel_cannon'],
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
          turnRate: MOUNT_TURN_RATES.medium,
          defaultWeapon: 'flak_cannon',
          defaultGroup: 'primary'
        },
        {
          id: 'pod_south',
          label: 'SOUTH PLASMA',
          size: 'medium',
          kind: 'turret',
          x: 0,
          y: 278,
          arcCenter: Math.PI * 0.5,
          arcWidth: 230 * HB.Math.DEG_TO_RAD,
          turnRate: MOUNT_TURN_RATES.medium,
          defaultWeapon: 'plasma_battery',
          defaultGroup: 'primary'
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
          turnRate: MOUNT_TURN_RATES.small,
          defaultWeapon: 'shrapnel_cannon',
          defaultGroup: 'primary'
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
          turnRate: MOUNT_TURN_RATES.small,
          defaultWeapon: 'autocannon',
          defaultGroup: 'primary'
        }
      ],
      weaponLoadout: ['flak_cannon', 'plasma_battery', 'shrapnel_cannon', 'autocannon'],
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
          turnRate: MOUNT_TURN_RATES.medium,
          defaultWeapon: 'flak_cannon',
          defaultGroup: 'primary'
        },
        {
          id: 'pod_south',
          label: 'SOUTH PLASMA',
          size: 'medium',
          kind: 'turret',
          x: 0,
          y: 352,
          arcCenter: Math.PI * 0.5,
          arcWidth: 250 * HB.Math.DEG_TO_RAD,
          turnRate: MOUNT_TURN_RATES.medium,
          defaultWeapon: 'plasma_battery',
          defaultGroup: 'primary'
        },
        {
          id: 'pod_ne',
          label: 'DORSAL RAILGUN',
          size: 'medium',
          kind: 'turret',
          x: 254,
          y: -232,
          arcCenter: -Math.PI * 0.25,
          arcWidth: 240 * HB.Math.DEG_TO_RAD,
          turnRate: MOUNT_TURN_RATES.medium,
          defaultWeapon: 'railgun',
          defaultGroup: 'primary'
        },
        {
          id: 'pod_sw',
          label: 'VENTRAL PLASMA',
          size: 'medium',
          kind: 'turret',
          x: -254,
          y: 232,
          arcCenter: Math.PI * 0.75,
          arcWidth: 240 * HB.Math.DEG_TO_RAD,
          turnRate: MOUNT_TURN_RATES.medium,
          defaultWeapon: 'plasma_cannon',
          defaultGroup: 'primary'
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
          turnRate: MOUNT_TURN_RATES.small,
          defaultWeapon: 'shrapnel_cannon',
          defaultGroup: 'primary'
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
          turnRate: MOUNT_TURN_RATES.small,
          defaultWeapon: 'autocannon',
          defaultGroup: 'primary'
        }
      ],
      weaponLoadout: [
        'flak_cannon',
        'plasma_battery',
        'railgun',
        'plasma_cannon',
        'shrapnel_cannon',
        'autocannon'
      ],
      subParts: []
    }
  };

  /** Ready-to-fly Fighter Presets for Preset-First Refit UI (LMB = Anti-Fighter Gun · RMB = Strike Ordnance) */
  const FIGHTER_PRESETS = {
    assault_striker: {
      id: 'assault_striker',
      label: 'ASSAULT STRIKER',
      role: 'Dual Strike',
      summary: 'Autocannon (LMB) · Assault Rockets (RMB) · Balanced frontline & anti-bomber striker',
      primary: 'autocannon',
      secondary: 'assault_rockets',
      subsystems: { engine: 'balanced', armor: 'standard' }
    },
    interceptor: {
      id: 'interceptor',
      label: 'INTERCEPTOR',
      role: 'Air Superiority',
      summary: 'Autocannon (LMB) · Interceptor Missiles (RMB) · Agile homing fighter & bomber hunter',
      primary: 'autocannon',
      secondary: 'interceptor_missiles',
      subsystems: { engine: 'high_speed', armor: 'standard' }
    },
    shrapnel_brawler: {
      id: 'shrapnel_brawler',
      label: 'SHRAPNEL BRAWLER',
      role: 'Close Assault',
      summary: 'Shrapnel Cannon (LMB) · Assault Rockets (RMB) · Point-blank dogfighter & heavy HE striker',
      primary: 'shrapnel_cannon',
      secondary: 'assault_rockets',
      subsystems: { engine: 'agile', armor: 'heavy' }
    },
    escort_hunter: {
      id: 'escort_hunter',
      label: 'ESCORT HUNTER',
      role: 'Dogfighter',
      summary: 'Shrapnel Cannon (LMB) · Interceptor Missiles (RMB) · High-agility close dogfighter',
      primary: 'shrapnel_cannon',
      secondary: 'interceptor_missiles',
      subsystems: { engine: 'high_speed', armor: 'standard' }
    },
    treaty_interceptor: {
      id: 'treaty_interceptor',
      label: 'KESTREL INTERCEPTOR',
      role: 'Anti-Fighter Energy',
      summary: 'Pulse Repeater (LMB) · Pulse Lance (RMB) · Fast alternating laser rods & instant precision snaps',
      primary: 'pulse_repeater',
      secondary: 'pulse_lance',
      subsystems: { engine: 'high_speed', armor: 'standard' }
    },
    treaty_cutter: {
      id: 'treaty_cutter',
      label: 'KESTREL CUTTER',
      role: 'Anti-Ship Thermal',
      summary: 'Pulse Repeater (LMB) · Focus Beam (RMB) · Close-orbit thermal cutting laser that ramps through capital armor',
      primary: 'pulse_repeater',
      secondary: 'focus_beam',
      subsystems: { engine: 'agile', armor: 'heavy' }
    }
  };

  /** Ready-to-fly Strike Bomber Blueprint Presets (2-Mount Strike Craft: LMB = Small Nose Gun · RMB = Medium Strike Bay) */
  const BOMBER_PRESETS = {
    thermite_striker: {
      id: 'thermite_striker',
      label: 'THERMITE STRIKER',
      role: 'Anti-Ship Slasher',
      summary: 'Autocannon (LMB) · Thermite Assault Rockets (RMB) · Slashing warship breaker & shield-pinner',
      mounts: {
        nose_gun: { weaponId: 'autocannon', group: 'primary' },
        strike_bay: { weaponId: 'thermite_rockets', group: 'secondary' }
      },
      subsystems: { engine: 'high_speed', armor: 'heavy' }
    },
    ion_disruptor: {
      id: 'ion_disruptor',
      label: 'ION DISRUPTOR',
      role: 'System Fry',
      summary: 'Autocannon (LMB) · Ion Cannon (RMB) · Chips shields & cripples exposed warship turrets & engines',
      mounts: {
        nose_gun: { weaponId: 'autocannon', group: 'primary' },
        strike_bay: { weaponId: 'ion_cannon', group: 'secondary' }
      },
      subsystems: { engine: 'balanced', armor: 'heavy' }
    },
    assault_bomber: {
      id: 'assault_bomber',
      label: 'ASSAULT BOMBER',
      role: 'Close Thermite Strike',
      summary: 'Shrapnel Cannon (LMB) · Thermite Assault Rockets (RMB) · Point-blank defense & heavy rocket run',
      mounts: {
        nose_gun: { weaponId: 'shrapnel_cannon', group: 'primary' },
        strike_bay: { weaponId: 'thermite_rockets', group: 'secondary' }
      },
      subsystems: { engine: 'high_speed', armor: 'standard' }
    },
    scorch_disruptor: {
      id: 'scorch_disruptor',
      label: 'SCORCH DISRUPTOR',
      role: 'Close System Fry',
      summary: 'Shrapnel Cannon (LMB) · Ion Cannon (RMB) · Point-blank escort killer & subsystem stunner',
      mounts: {
        nose_gun: { weaponId: 'shrapnel_cannon', group: 'primary' },
        strike_bay: { weaponId: 'ion_cannon', group: 'secondary' }
      },
      subsystems: { engine: 'agile', armor: 'standard' }
    },
    treaty_torch_striker: {
      id: 'treaty_torch_striker',
      label: 'HARRIER TORCH',
      role: 'Anti-Shield Slasher',
      summary: 'Pulse Repeater (LMB) · Plasma Torch (RMB) · Melts warship shields & pins quadrant regen from standoff',
      mounts: {
        nose_gun: { weaponId: 'pulse_repeater', group: 'primary' },
        strike_bay: { weaponId: 'plasma_jet', group: 'secondary' }
      },
      subsystems: { engine: 'high_speed', armor: 'heavy' }
    },
    treaty_ion_harrier: {
      id: 'treaty_ion_harrier',
      label: 'HARRIER DISRUPTOR',
      role: 'System Fry',
      summary: 'Pulse Repeater (LMB) · Ion Cannon (RMB) · Surgical laser escort defense & warship subsystem fry',
      mounts: {
        nose_gun: { weaponId: 'pulse_repeater', group: 'primary' },
        strike_bay: { weaponId: 'ion_cannon', group: 'secondary' }
      },
      subsystems: { engine: 'balanced', armor: 'heavy' }
    }
  };

  /** Ready-to-fly Corvette Blueprint Presets (2-Button Shielded Gunboat: LMB = 2× Small Prow Guns · RMB = 2× Small Ordnance Pods) */
  const CORVETTE_PRESETS = {
    escort_picket: {
      id: 'escort_picket',
      label: 'ESCORT PICKET',
      role: 'Anti-Fighter AA',
      summary: '2× Autocannon (LMB) · 2× Interceptor Missiles (RMB)',
      mounts: {
        bow_port: { weaponId: 'autocannon', group: 'primary' },
        bow_stbd: { weaponId: 'autocannon', group: 'primary' },
        pod_port: { weaponId: 'interceptor_missiles', group: 'secondary' },
        pod_stbd: { weaponId: 'interceptor_missiles', group: 'secondary' }
      },
      subsystems: { engine: 'balanced', shield: 'standard', armor: 'standard' }
    },
    rocket_gunboat: {
      id: 'rocket_gunboat',
      label: 'ROCKET GUNBOAT',
      role: 'Anti-Ship Skirmisher',
      summary: '2× Autocannon (LMB) · 2× Assault Rockets (RMB)',
      mounts: {
        bow_port: { weaponId: 'autocannon', group: 'primary' },
        bow_stbd: { weaponId: 'autocannon', group: 'primary' },
        pod_port: { weaponId: 'assault_rockets', group: 'secondary' },
        pod_stbd: { weaponId: 'assault_rockets', group: 'secondary' }
      },
      subsystems: { engine: 'agile', shield: 'focused', armor: 'heavy' }
    },
    shrapnel_hunter: {
      id: 'shrapnel_hunter',
      label: 'SHRAPNEL HUNTER',
      role: 'Close Interception',
      summary: '2× Shrapnel Cannon (LMB) · 2× Interceptor Missiles (RMB)',
      mounts: {
        bow_port: { weaponId: 'shrapnel_cannon', group: 'primary' },
        bow_stbd: { weaponId: 'shrapnel_cannon', group: 'primary' },
        pod_port: { weaponId: 'interceptor_missiles', group: 'secondary' },
        pod_stbd: { weaponId: 'interceptor_missiles', group: 'secondary' }
      },
      subsystems: { engine: 'high_speed', shield: 'standard', armor: 'standard' }
    },
    breach_brawler: {
      id: 'breach_brawler',
      label: 'BREACH BRAWLER',
      role: 'Close Assault Raider',
      summary: '2× Shrapnel Cannon (LMB) · 2× Assault Rockets (RMB)',
      mounts: {
        bow_port: { weaponId: 'shrapnel_cannon', group: 'primary' },
        bow_stbd: { weaponId: 'shrapnel_cannon', group: 'primary' },
        pod_port: { weaponId: 'assault_rockets', group: 'secondary' },
        pod_stbd: { weaponId: 'assault_rockets', group: 'secondary' }
      },
      subsystems: { engine: 'high_speed', shield: 'focused', armor: 'standard' }
    },
    treaty_vanguard_picket: {
      id: 'treaty_vanguard_picket',
      label: 'VANGUARD PICKET',
      role: 'Anti-Fighter Laser',
      summary: '2× Pulse Repeater (LMB) · 2× Pulse Lance (RMB)',
      mounts: {
        bow_port: { weaponId: 'pulse_repeater', group: 'primary' },
        bow_stbd: { weaponId: 'pulse_repeater', group: 'primary' },
        pod_port: { weaponId: 'pulse_lance', group: 'secondary' },
        pod_stbd: { weaponId: 'pulse_lance', group: 'secondary' }
      },
      subsystems: { engine: 'balanced', shield: 'standard', armor: 'standard' }
    },
    treaty_vanguard_cutter: {
      id: 'treaty_vanguard_cutter',
      label: 'VANGUARD CUTTER',
      role: 'Anti-Ship Beam',
      summary: '2× Pulse Repeater (LMB) · 2× Focus Beam (RMB)',
      mounts: {
        bow_port: { weaponId: 'pulse_repeater', group: 'primary' },
        bow_stbd: { weaponId: 'pulse_repeater', group: 'primary' },
        pod_port: { weaponId: 'focus_beam', group: 'secondary' },
        pod_stbd: { weaponId: 'focus_beam', group: 'secondary' }
      },
      subsystems: { engine: 'agile', shield: 'focused', armor: 'heavy' }
    }
  };

  /** Ready-to-fly Frigate Blueprint Presets (4×90° Quadrants: LMB = 2× Front F · RMB = 2× Paired FP/FS Pods · MMB/Space = 2× Linked 360° Bank) */
  const FRIGATE_PRESETS = {
    aegis_line: {
      id: 'aegis_line',
      label: 'AEGIS LINE',
      role: 'Line Escort',
      summary: 'Twin Front Railguns (LMB) · Paired Pincer Cruise (RMB) · Plasma Battery Bank (MMB)',
      mounts: {
        dorsal_fore: { weaponId: 'plasma_battery', group: 'secondary_bank' },
        sec_aft: { weaponId: 'plasma_battery', group: 'secondary_bank' },
        rmb_port: { weaponId: 'pincer_cruise', group: 'secondary' },
        rmb_stbd: { weaponId: 'pincer_cruise', group: 'secondary' },
        broad_port_fore: { weaponId: 'railgun', group: 'primary' },
        broad_stbd_fore: { weaponId: 'railgun', group: 'primary' }
      },
      subsystems: { engine: 'balanced', shield: 'standard', armor: 'standard' }
    },
    ironclad_escort: {
      id: 'ironclad_escort',
      label: 'IRONCLAD ESCORT',
      role: 'Anti-Strike Screen',
      summary: 'Twin Front Railguns (LMB) · Paired Ion Cannons (RMB) · Flak Cannon (MMB)',
      mounts: {
        dorsal_fore: { weaponId: 'flak_cannon', group: 'secondary_bank' },
        sec_aft: { weaponId: 'flak_cannon', group: 'secondary_bank' },
        rmb_port: { weaponId: 'ion_cannon', group: 'secondary' },
        rmb_stbd: { weaponId: 'ion_cannon', group: 'secondary' },
        broad_port_fore: { weaponId: 'railgun', group: 'primary' },
        broad_stbd_fore: { weaponId: 'railgun', group: 'primary' }
      },
      subsystems: { engine: 'balanced', shield: 'focused', armor: 'heavy' }
    },
    plasma_vanguard: {
      id: 'plasma_vanguard',
      label: 'PLASMA VANGUARD',
      role: 'Shield-Breaker',
      summary: 'Twin Front Plasma Cannons (LMB) · Paired Pincer Cruise (RMB) · Flak Cannon (MMB)',
      mounts: {
        dorsal_fore: { weaponId: 'flak_cannon', group: 'secondary_bank' },
        sec_aft: { weaponId: 'flak_cannon', group: 'secondary_bank' },
        rmb_port: { weaponId: 'pincer_cruise', group: 'secondary' },
        rmb_stbd: { weaponId: 'pincer_cruise', group: 'secondary' },
        broad_port_fore: { weaponId: 'plasma_cannon', group: 'primary' },
        broad_stbd_fore: { weaponId: 'plasma_cannon', group: 'primary' }
      },
      subsystems: { engine: 'high_speed', shield: 'focused', armor: 'standard' }
    },
    ion_guardian: {
      id: 'ion_guardian',
      label: 'ION GUARDIAN',
      role: 'System Fry',
      summary: 'Twin Front Plasma Cannons (LMB) · Paired Ion Cannons (RMB) · Plasma Battery Bank (MMB)',
      mounts: {
        dorsal_fore: { weaponId: 'plasma_battery', group: 'secondary_bank' },
        sec_aft: { weaponId: 'plasma_battery', group: 'secondary_bank' },
        rmb_port: { weaponId: 'ion_cannon', group: 'secondary' },
        rmb_stbd: { weaponId: 'ion_cannon', group: 'secondary' },
        broad_port_fore: { weaponId: 'plasma_cannon', group: 'primary' },
        broad_stbd_fore: { weaponId: 'plasma_cannon', group: 'primary' }
      },
      subsystems: { engine: 'agile', shield: 'wide_arc', armor: 'heavy' }
    },
    treaty_aegis_plasma: {
      id: 'treaty_aegis_plasma',
      label: 'AEGIS SHIELD-BREAKER',
      role: 'Anti-Shield / Cutter',
      summary: 'Twin Plasma Cannons (LMB) · Paired Shield Disruptors (RMB) · Cutting Laser Bank (MMB)',
      mounts: {
        dorsal_fore: { weaponId: 'channeled_laser', group: 'secondary_bank' },
        sec_aft: { weaponId: 'channeled_laser', group: 'secondary_bank' },
        rmb_port: { weaponId: 'shield_disruptor', group: 'secondary' },
        rmb_stbd: { weaponId: 'shield_disruptor', group: 'secondary' },
        broad_port_fore: { weaponId: 'plasma_cannon', group: 'primary' },
        broad_stbd_fore: { weaponId: 'plasma_cannon', group: 'primary' }
      },
      subsystems: { engine: 'balanced', shield: 'standard', armor: 'standard' }
    },
    treaty_aegis_beam: {
      id: 'treaty_aegis_beam',
      label: 'AEGIS PULSE LANCE',
      role: 'Precision / Ion',
      summary: 'Twin Pulse Lasers (LMB) · Paired Ion Cannons (RMB) · Cutting Laser Bank (MMB)',
      mounts: {
        dorsal_fore: { weaponId: 'channeled_laser', group: 'secondary_bank' },
        sec_aft: { weaponId: 'channeled_laser', group: 'secondary_bank' },
        rmb_port: { weaponId: 'ion_cannon', group: 'secondary' },
        rmb_stbd: { weaponId: 'ion_cannon', group: 'secondary' },
        broad_port_fore: { weaponId: 'particle_lance', group: 'primary' },
        broad_stbd_fore: { weaponId: 'particle_lance', group: 'primary' }
      },
      subsystems: { engine: 'high_speed', shield: 'focused', armor: 'standard' }
    }
  };

  /** Ready-to-fly Destroyer Blueprint Presets (4×90° Quadrants: LMB = 3× Front F · RMB = 2× Paired FP/FS Pods · MMB/Space = 2× Linked 360° Bank) */
  const DESTROYER_PRESETS = {
    pincer_hunter: {
      id: 'pincer_hunter',
      label: 'PINCER HUNTER',
      role: 'Triple-Prow Raider',
      summary: 'Triple Front Railguns (LMB) · Paired Pincer Cruise (RMB) · Flak Cannon (MMB)',
      mounts: {
        prow_port: { weaponId: 'railgun', group: 'primary' },
        prow_stbd: { weaponId: 'railgun', group: 'primary' },
        prow_center: { weaponId: 'railgun', group: 'primary' },
        rmb_port: { weaponId: 'pincer_cruise', group: 'secondary' },
        rmb_stbd: { weaponId: 'pincer_cruise', group: 'secondary' },
        steady_port: { weaponId: 'flak_cannon', group: 'secondary_bank' },
        steady_stbd: { weaponId: 'flak_cannon', group: 'secondary_bank' }
      },
      subsystems: { engine: 'high_speed', shield: 'standard', armor: 'standard' }
    },
    rail_lancer: {
      id: 'rail_lancer',
      label: 'RAIL LANCER',
      role: 'Stand-Off Sniper',
      summary: 'Triple Front Railguns (LMB) · Paired Ion Cannons (RMB) · Plasma Battery Bank (MMB)',
      mounts: {
        prow_port: { weaponId: 'railgun', group: 'primary' },
        prow_stbd: { weaponId: 'railgun', group: 'primary' },
        prow_center: { weaponId: 'railgun', group: 'primary' },
        rmb_port: { weaponId: 'ion_cannon', group: 'secondary' },
        rmb_stbd: { weaponId: 'ion_cannon', group: 'secondary' },
        steady_port: { weaponId: 'plasma_battery', group: 'secondary_bank' },
        steady_stbd: { weaponId: 'plasma_battery', group: 'secondary_bank' }
      },
      subsystems: { engine: 'agile', shield: 'standard', armor: 'standard' }
    },
    plasma_hound: {
      id: 'plasma_hound',
      label: 'PLASMA HOUND',
      role: 'Shield-Breaker',
      summary: 'Triple Front Plasma Cannons (LMB) · Paired Pincer Cruise (RMB) · Plasma Battery Bank (MMB)',
      mounts: {
        prow_port: { weaponId: 'plasma_cannon', group: 'primary' },
        prow_stbd: { weaponId: 'plasma_cannon', group: 'primary' },
        prow_center: { weaponId: 'plasma_cannon', group: 'primary' },
        rmb_port: { weaponId: 'pincer_cruise', group: 'secondary' },
        rmb_stbd: { weaponId: 'pincer_cruise', group: 'secondary' },
        steady_port: { weaponId: 'plasma_battery', group: 'secondary_bank' },
        steady_stbd: { weaponId: 'plasma_battery', group: 'secondary_bank' }
      },
      subsystems: { engine: 'balanced', shield: 'focused', armor: 'standard' }
    },
    ion_stalker: {
      id: 'ion_stalker',
      label: 'ION STALKER',
      role: 'System-Fry Hunter',
      summary: 'Triple Front Plasma Cannons (LMB) · Paired Ion Cannons (RMB) · Flak Cannon (MMB)',
      mounts: {
        prow_port: { weaponId: 'plasma_cannon', group: 'primary' },
        prow_stbd: { weaponId: 'plasma_cannon', group: 'primary' },
        prow_center: { weaponId: 'plasma_cannon', group: 'primary' },
        rmb_port: { weaponId: 'ion_cannon', group: 'secondary' },
        rmb_stbd: { weaponId: 'ion_cannon', group: 'secondary' },
        steady_port: { weaponId: 'flak_cannon', group: 'secondary_bank' },
        steady_stbd: { weaponId: 'flak_cannon', group: 'secondary_bank' }
      },
      subsystems: { engine: 'agile', shield: 'standard', armor: 'standard' }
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

  /** Ready-to-fly Cruiser Blueprint Presets (LMB = 4× Large Broadsides · RMB = Large Capital Special · MMB = 6× Multi-Turret Volley Bank) */
  const CRUISER_PRESETS = {
    line_breaker: {
      id: 'line_breaker',
      label: 'LINE BREAKER',
      role: 'Spinal Dreadnought',
      summary: '4× Heavy Railguns (LMB) · Spinal Siege Beam (RMB) · 6× Plasma Volley Bank (MMB)',
      mounts: buildCruiserPresetMounts('heavy_railgun', 'spinal_siege', 'plasma_battery'),
      subsystems: { engine: 'balanced', shield: 'standard', armor: 'standard' }
    },
    photon_flagship: {
      id: 'photon_flagship',
      label: 'PHOTON FLAGSHIP',
      role: 'Heavy Torpedo Cruiser',
      summary: '4× Photon Torpedoes (LMB) · Spinal Siege Beam (RMB) · 6× Flak Cannons (MMB)',
      mounts: buildCruiserPresetMounts('photon_torpedo', 'spinal_siege', 'flak_cannon'),
      subsystems: { engine: 'high_speed', shield: 'standard', armor: 'heavy' }
    },
    storm_flagship: {
      id: 'storm_flagship',
      label: 'STORM FLAGSHIP',
      role: '32-VLS Missile Battleship',
      summary: '4× Photon Torpedoes (LMB) · 32× Missile Storm (RMB) · 6× Plasma Volley Bank (MMB)',
      mounts: buildCruiserPresetMounts('photon_torpedo', 'missile_storm', 'plasma_battery'),
      subsystems: { engine: 'balanced', shield: 'standard', armor: 'standard' }
    },
    siege_sovereign: {
      id: 'siege_sovereign',
      label: 'SIEGE SOVEREIGN',
      role: 'Rail & VLS Dreadnought',
      summary: '4× Heavy Railguns (LMB) · 32× Missile Storm (RMB) · 6× Flak Cannons (MMB)',
      mounts: buildCruiserPresetMounts('heavy_railgun', 'missile_storm', 'flak_cannon'),
      subsystems: { engine: 'agile', shield: 'standard', armor: 'standard' }
    }
  };

  // Resolve declarative `arc` codes onto concrete `arcCenter` / `arcWidth` across all base SHIPS mounts
  Object.keys(SHIPS).forEach((sid) => {
    const def = SHIPS[sid];
    if (def && Array.isArray(def.mounts)) {
      def.mounts.forEach(applyArcCode);
    }
  });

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
    if (!overrides) return shipDef.mounts.map((m) => (m.arc && m.arcWidth === undefined ? applyArcCode(Object.assign({}, m)) : m));
    return shipDef.mounts.map((m) => {
      const ov = overrides[m.id];
      return ov ? applyArcCode(Object.assign({}, m, ov)) : m;
    });
  }

  const LEGACY_PRESET_ID_MAP = Object.freeze({
    dogfighter: 'assault_striker',
    swarm_striker: 'interceptor',
    close_brawler: 'shrapnel_brawler',
    shield_hunter: 'escort_hunter',
    swarm: 'interceptor',
    brawler: 'shrapnel_brawler',
    hunter: 'escort_hunter',
    torpedo_striker: 'thermite_striker',
    shield_breaker: 'ion_disruptor',
    salvo_carpet: 'assault_bomber',
    rail_breacher: 'scorch_disruptor',
    escort_flak: 'escort_picket',
    siphon_duelist: 'rocket_gunboat',
    lance_rotary: 'shrapnel_hunter',
    railgun_sniper: 'breach_brawler',
    broadside_brawler: 'aegis_line',
    lance_escort: 'ironclad_escort',
    tempo_cruiser: 'plasma_vanguard',
    beam_guardian: 'ion_guardian',
    ghost_sub: 'pincer_hunter',
    breach_hound: 'plasma_hound',
    macross_carrier: 'storm_flagship',
    lance_command: 'siege_sovereign'
  });

  function resolveLegacyPresetId(presetId) {
    if (typeof presetId !== 'string') return presetId;
    return Object.prototype.hasOwnProperty.call(LEGACY_PRESET_ID_MAP, presetId)
      ? LEGACY_PRESET_ID_MAP[presetId]
      : presetId;
  }

  function clonePresetMounts(registry, presetId, fallbackId) {
    const map = registry || {};
    const resolvedId = resolveLegacyPresetId(presetId);
    const preset = map[resolvedId] || map[presetId] || map[fallbackId];
    const out = {};
    if (!preset || !preset.mounts) return out;
    const keys = Object.keys(preset.mounts);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      out[k] = Object.assign({}, preset.mounts[k]);
    }
    return out;
  }

  /**
   * Id of the preset in `presetsMap` whose mounts exactly match `mountsObj`
   * (same weaponId + group on every mount key), or 'custom' when none match.
   */
  function matchPresetId(presetsMap, mountsObj) {
    if (!presetsMap || !mountsObj) return 'custom';
    const pKeys = Object.keys(presetsMap);
    const mKeys = Object.keys(mountsObj);
    for (let pi = 0; pi < pKeys.length; pi++) {
      const p = presetsMap[pKeys[pi]];
      if (!p || !p.mounts) continue;
      let exact = true;
      for (let mi = 0; mi < mKeys.length; mi++) {
        const mk = mKeys[mi];
        const a = mountsObj[mk];
        const b = p.mounts[mk];
        if (!a || !b || a.weaponId !== b.weaponId || a.group !== b.group) {
          exact = false;
          break;
        }
      }
      if (exact) return p.id;
    }
    return 'custom';
  }

  function cloneBomberPresetMounts(presetId) {
    return clonePresetMounts(BOMBER_PRESETS, presetId, 'thermite_striker');
  }

  function cloneCorvettePresetMounts(presetId) {
    return clonePresetMounts(CORVETTE_PRESETS, presetId, 'escort_picket');
  }

  function cloneFrigatePresetMounts(presetId) {
    return clonePresetMounts(FRIGATE_PRESETS, presetId, 'aegis_line');
  }

  function cloneDestroyerPresetMounts(presetId) {
    return clonePresetMounts(DESTROYER_PRESETS, presetId, 'pincer_hunter');
  }

  function cloneCruiserPresetMounts(presetId) {
    return clonePresetMounts(CRUISER_PRESETS, presetId, 'line_breaker');
  }

  /**
   * Pure helper: returns a fresh computed ShipDef combining SHIPS[baseDefId],
   * optional Aravel faction identity (treaty | concord | farline | union),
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
    const hasTurrets = HB.Data.shipHasTurrets(base);
    const hasSubsystems = Boolean(HB.Data && HB.Data.SUBSYSTEMS && HB.Data.normalizeSubsystems);
    const norm = hasSubsystems
      ? HB.Data.normalizeSubsystems(subsystemSelection, factionId)
      : {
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

      // Fire Control / Manual Turret Gunnery Profile
      hasTurrets,
      turretTraverseMult: roundClean(Math.min(1.35, tMods.turretTraverseMult || 1.0)),
      weaponSpreadMult: roundClean(tMods.weaponSpreadMult || 1.0),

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

  const CLASS_VISUALS = {
    Cruiser: {
      isCapital: true,
      isLargeHull: true,
      bowShockW: 18,
      bowCoreW: 6.8,
      barW: 114,
      barH: 6,
      barPadY: 18,
      barNotches: 8,
      turretScale: { main: 2.65, secBank: 1.32, tacticalBay: 2.25, foreBroadside: 1.95 },
      nozzleOffsets: [
        { x: -148, y: -44 },
        { x: -154, y: -16 },
        { x: -154, y: 16 },
        { x: -148, y: 44 }
      ]
    },
    Destroyer: {
      isCapital: true,
      isLargeHull: true,
      bowShockW: 7,
      bowCoreW: 2.6,
      barW: 92,
      barH: 5,
      barPadY: 18,
      barNotches: 0,
      turretScale: { main: 2.55, secBank: 1.24 },
      nozzleOffsets: [
        { x: -116, y: -22 },
        { x: -116, y: 22 }
      ]
    },
    Frigate: {
      isCapital: true,
      isLargeHull: true,
      bowShockW: 16,
      bowCoreW: 6.0,
      barW: 86,
      barH: 5,
      barPadY: 20,
      barNotches: 6,
      turretScale: { main: 2.25, secBank: 1.12 },
      nozzleOffsets: [
        { x: -122, y: -38 },
        { x: -127, y: -14 },
        { x: -127, y: 14 },
        { x: -122, y: 38 }
      ]
    },
    Corvette: {
      isCapital: true,
      isLargeHull: false,
      bowShockW: 10,
      bowCoreW: 3.8,
      barW: 48,
      barH: 4,
      barPadY: 13,
      barNotches: 4,
      turretScale: { main: 1.05, tacticalBay: 0.78, secBank: 0.94 },
      nozzleOffsets: [
        { x: -56, y: -16 },
        { x: -58, y: 0 },
        { x: -56, y: 16 }
      ]
    },
    Bomber: {
      isCapital: false,
      isLargeHull: false,
      bowShockW: 7,
      bowCoreW: 2.6,
      barW: 28,
      barH: 3,
      barPadY: 13,
      barNotches: 0,
      turretScale: { main: 1.08 },
      nozzleOffsets: [
        { x: -35, y: -11 },
        { x: -35, y: 11 }
      ]
    },
    Freighter: {
      isCapital: false,
      isLargeHull: false,
      bowShockW: 7,
      bowCoreW: 2.6,
      barW: 46,
      barH: 4,
      barPadY: 13,
      barNotches: 0,
      turretScale: { main: 1.0 },
      freighterPlume: true,
      nozzleOffsets: [
        { x: -38, y: -11 },
        { x: -38, y: 11 }
      ]
    },
    Fighter: {
      isCapital: false,
      isLargeHull: false,
      bowShockW: 7,
      bowCoreW: 2.6,
      barW: 20,
      barH: 3,
      barPadY: 13,
      barNotches: 0,
      turretScale: { main: 0.68 },
      nozzleOffsets: [
        { x: -24, y: -7.2 },
        { x: -24, y: 7.2 }
      ]
    },
    Bastion: {
      isCapital: false,
      isLargeHull: true,
      bowShockW: 7,
      bowCoreW: 2.6,
      barW: 74,
      barH: 5,
      barPadY: 18,
      barNotches: 6,
      turretScale: { main: 2.2 }
    },
    SiegeBastion: {
      isCapital: false,
      isLargeHull: true,
      bowShockW: 7,
      bowCoreW: 2.6,
      barW: 124,
      barH: 6,
      barPadY: 18,
      barNotches: 8,
      turretScale: { main: 2.2 }
    },
    Outpost: {
      isCapital: false,
      isLargeHull: false,
      bowShockW: 7,
      bowCoreW: 2.6,
      barW: 48,
      barH: 4,
      barPadY: 13,
      barNotches: 4,
      turretScale: { main: 2.2 }
    }
  };

  function resolveClassKey(shipOrClass) {
    if (!shipOrClass) return 'Fighter';
    if (typeof shipOrClass === 'string') return shipOrClass;
    if (shipOrClass.isSiegeBastion) return 'SiegeBastion';
    if (shipOrClass.isFreighter) return 'Freighter';
    return (shipOrClass.def && shipOrClass.def.shipClass) || 'Fighter';
  }

  function getClassVisuals(shipOrClass) {
    return CLASS_VISUALS[resolveClassKey(shipOrClass)] || CLASS_VISUALS.Fighter;
  }

  function isCapitalClass(shipOrClass) {
    return Boolean(getClassVisuals(shipOrClass).isCapital);
  }

  function isLargeHullClass(shipOrClass) {
    return Boolean(getClassVisuals(shipOrClass).isLargeHull);
  }

  const FLEET_CLASS_ORDER = [
    'cruiser_mk1',
    'destroyer_mk1',
    'frigate_mk1',
    'corvette_mk1',
    'bomber_mk1',
    'fighter_mk1'
  ];

  const ALLY_FLEET_MAX = {
    fighter_mk1: 4,
    bomber_mk1: 3,
    corvette_mk1: 2,
    frigate_mk1: 1,
    destroyer_mk1: 1,
    cruiser_mk1: 1
  };

  const ENEMY_FLEET_MAX = {
    fighter_mk1: 6,
    bomber_mk1: 4,
    corvette_mk1: 3,
    frigate_mk1: 3,
    destroyer_mk1: 2,
    cruiser_mk1: 2
  };

  function normalizeShipClassId(shipClass) {
    return FLEET_CLASS_ORDER.indexOf(shipClass) !== -1 ? shipClass : 'corvette_mk1';
  }

  function makeFleet(partial) {
    const out = {
      fighter_mk1: 0,
      bomber_mk1: 0,
      corvette_mk1: 0,
      frigate_mk1: 0,
      destroyer_mk1: 0,
      cruiser_mk1: 0
    };
    if (partial && typeof partial === 'object') {
      for (let i = 0; i < FLEET_CLASS_ORDER.length; i++) {
        const k = FLEET_CLASS_ORDER[i];
        if (partial[k] !== undefined) out[k] = partial[k];
      }
    }
    return out;
  }

  function normalizeFleetMap(fleet, maxMap, ensureAtLeastOne, fallbackClass) {
    const src = fleet && typeof fleet === 'object' ? fleet : {};
    const caps = maxMap || {};
    const out = {};
    let total = 0;
    for (let i = 0; i < FLEET_CLASS_ORDER.length; i++) {
      const k = FLEET_CLASS_ORDER[i];
      const v = HB.Math.clamp(Math.round(src[k] || 0), 0, caps[k] || 0);
      out[k] = v;
      total += v;
    }
    if (ensureAtLeastOne && total <= 0) {
      out[normalizeShipClassId(fallbackClass || 'corvette_mk1')] = 1;
    }
    return out;
  }

  function sumFleetMap(fleet) {
    if (!fleet) return 0;
    let total = 0;
    for (let i = 0; i < FLEET_CLASS_ORDER.length; i++) {
      total += fleet[FLEET_CLASS_ORDER[i]] || 0;
    }
    return total;
  }

  function fleetsEqual(a, b) {
    if (!a || !b) return false;
    for (let i = 0; i < FLEET_CLASS_ORDER.length; i++) {
      const k = FLEET_CLASS_ORDER[i];
      if ((a[k] || 0) !== (b[k] || 0)) return false;
    }
    return true;
  }

  function getPrimaryEnemyClass(enemyFleet) {
    if (enemyFleet) {
      for (let i = 0; i < FLEET_CLASS_ORDER.length; i++) {
        const k = FLEET_CLASS_ORDER[i];
        if ((enemyFleet[k] || 0) > 0) return k;
      }
    }
    return 'fighter_mk1';
  }

  // Standard camera defaultZoom per ship class (shared by game_missions.js, game.js & RangeFinder)
  // Power-law scale curve (p = 0.85) anchored at Fighter = 1.00: preserves sense of scale while keeping
  // roomy tactical framing for larger warships.
  const DEFAULT_SHIP_ZOOM = {
    fighter_mk1: 1.00,
    bomber_mk1: 0.71,
    corvette_mk1: 0.35,
    frigate_mk1: 0.17,
    destroyer_mk1: 0.16,
    cruiser_mk1: 0.07
  };

  // Slightly wider camera in Planetary Orbit arenas so the curved horizon frames the battle
  const PLANET_ZOOM_MULT = 0.9;

  function getDefaultShipZoom(shipClassId, opts) {
    const base =
      typeof DEFAULT_SHIP_ZOOM[shipClassId] === 'number'
        ? DEFAULT_SHIP_ZOOM[shipClassId]
        : DEFAULT_SHIP_ZOOM.fighter_mk1;
    if (opts && opts.planet) {
      return Math.round(base * PLANET_ZOOM_MULT * 100) / 100;
    }
    return base;
  }

  /**
   * Canonical range origin radius for a ship (where all weapon ranges start):
   * - Shielded warships/bases: outer shield perimeter (`shieldRadius`)
   * - Shieldless craft (Fighter / Bomber): outer hull perimeter (`radius`)
   */
  function getShipRangeOriginRadius(shipOrDef) {
    if (!shipOrDef) return 0;
    const def = shipOrDef.def || shipOrDef;
    if (!def) return 0;
    if (def.hasShield !== false && def.shieldRadius > 0) return def.shieldRadius;
    if (typeof def.radius === 'number' && def.radius > 0) return def.radius;
    if (shipOrDef.body && typeof shipOrDef.body.radius === 'number') return shipOrDef.body.radius;
    return 0;
  }

  /**
   * Ship-center-to-outer-perimeter reach of a weapon:
   * Every weapon's `range` is measured outward from where the ship's shield ends (or hull edge if shieldless).
   */
  function getWeaponOuterRange(shipOrDef, weaponDef, rangeOverride) {
    const baseRange =
      typeof rangeOverride === 'number' && isFinite(rangeOverride)
        ? rangeOverride
        : (weaponDef && weaponDef.range) || 680;
    if (baseRange >= 90000) return baseRange;
    return getShipRangeOriginRadius(shipOrDef) + baseRange;
  }

  /**
   * Exact ray distance from a turret/hardpoint muzzle `(originX, originY)` along `fireAngle`
   * to the ship-centered outer range circle (`outerRadius = shieldEdge + weapon.range`).
   */
  function getMuzzleRangeToOuterCircle(ship, originX, originY, fireAngle, outerRadius) {
    if (!ship || !ship.body || !(outerRadius > 0) || outerRadius >= 90000) return outerRadius;
    const ox = originX - ship.body.x;
    const oy = originY - ship.body.y;
    const dx = Math.cos(fireAngle);
    const dy = Math.sin(fireAngle);
    const b = ox * dx + oy * dy;
    const c = ox * ox + oy * oy - outerRadius * outerRadius;
    const disc = b * b - c;
    if (disc <= 0) return Math.max(80, outerRadius);
    return Math.max(80, -b + Math.sqrt(disc));
  }

  /**
   * Computes camera zoom so the ship's farthest weapon outer reach fills the vertical axis
   * (~96% of vertical half-height, marginFactor = 1.04) — keeping the full 360° Long Range
   * circle visible top-to-bottom while giving generous horizontal buffer on widescreen monitors.
   * Shared by game_missions.js (live match spawn zoom) and range_finder.js (SCREEN EDGE).
   *
   * @param {Object} shipOrDef - Live Ship instance or ship definition object
   * @param {Array|number|null} weaponsOrMaxOuter - Optional weapon list, explicit max outer reach (m), or null to inspect ship.weapons
   * @param {number} [viewWidthPx=1440] - Viewport width in CSS pixels
   * @param {Object} [opts] - { viewHeightPx?: number, marginFactor?: number, planetMode?: boolean, minZoom?: number, maxZoom?: number }
   * @returns {number}
   */
  function computeWeaponFitZoom(shipOrDef, weaponsOrMaxOuter, viewWidthPx, opts) {
    const o = opts || {};
    const viewW = typeof viewWidthPx === 'number' && viewWidthPx > 320 ? viewWidthPx : 1440;
    const viewH =
      typeof o.viewHeightPx === 'number' && o.viewHeightPx > 240
        ? o.viewHeightPx
        : Math.round(viewW * 0.625); // 16:10 fallback when height not supplied
    const halfSpanPx = o.axis === 'horizontal' ? viewW * 0.5 : Math.min(viewW, viewH) * 0.5;
    const originR = getShipRangeOriginRadius(shipOrDef);
    let maxOuter = 0;

    if (typeof weaponsOrMaxOuter === 'number' && isFinite(weaponsOrMaxOuter) && weaponsOrMaxOuter > 0) {
      maxOuter = weaponsOrMaxOuter;
    } else {
      const list = Array.isArray(weaponsOrMaxOuter)
        ? weaponsOrMaxOuter
        : shipOrDef && Array.isArray(shipOrDef.weapons)
          ? shipOrDef.weapons
          : [];
      for (let i = 0; i < list.length; i++) {
        const item = list[i];
        const wDef = item && (item.def || item.w || item);
        const rng = wDef && typeof wDef.range === 'number' ? wDef.range : 0;
        if (rng > 0 && rng < 90000) {
          const outer = originR + rng;
          if (outer > maxOuter) maxOuter = outer;
        }
      }
    }

    if (!(maxOuter > 0)) {
      const def = (shipOrDef && shipOrDef.def) || shipOrDef;
      const fallback = def && def.id && DEFAULT_SHIP_ZOOM[def.id];
      return typeof fallback === 'number' ? fallback : 0.65;
    }

    const baseMargin = typeof o.marginFactor === 'number' && o.marginFactor >= 1 ? o.marginFactor : 1.04;
    const effMargin = o.planetMode ? baseMargin * 1.08 : baseMargin;
    const spanHalfM = Math.max(originR + 260, maxOuter * effMargin);
    const minZ = typeof o.minZoom === 'number' ? o.minZoom : 0.035;
    const maxZ = typeof o.maxZoom === 'number' ? o.maxZoom : 1.45;
    const rawZoom = halfSpanPx / spanHalfM;
    return Math.max(minZ, Math.min(maxZ, rawZoom));
  }

  const CLASS_PRESET_REGISTRY = {
    fighter_mk1: { map: FIGHTER_PRESETS, randomLabel: 'Random Fighter Build' },
    bomber_mk1: { map: BOMBER_PRESETS, randomLabel: 'Random Bomber Build' },
    corvette_mk1: { map: CORVETTE_PRESETS, randomLabel: 'Random Corvette Build' },
    frigate_mk1: { map: FRIGATE_PRESETS, randomLabel: 'Random Frigate Build' },
    destroyer_mk1: { map: DESTROYER_PRESETS, randomLabel: 'Random Destroyer Fit' },
    cruiser_mk1: { map: CRUISER_PRESETS, randomLabel: 'Random Cruiser Build' }
  };

  const LEGACY_ENEMY_FIGHTER_BUILD_MAP = Object.freeze({
    ion_disruptor: 'assault_striker',
    skirmisher: 'assault_striker',
    zoner: 'shrapnel_brawler',
    sweeper: 'interceptor',
    flanker: 'escort_hunter'
  });

  function titleCasePresetLabel(raw) {
    return String(raw || '')
      .toLowerCase()
      .replace(/\b[a-z]/g, (c) => c.toUpperCase());
  }

  function compactPresetSummary(summary) {
    const parts = String(summary || '')
      .split('·')
      .map((s) => s.trim())
      .filter(Boolean);
    const wepParts = parts.filter((p) => /\((?:LMB|RMB|MMB)\)/i.test(p));
    const chosen = wepParts.length > 0 ? wepParts : parts.slice(0, 2);
    return chosen.map((p) => p.replace(/\s*\((?:LMB|RMB|MMB)\)/gi, '').trim()).join(' + ');
  }

  function buildEnemyPresetDropdownOptions(shipClass) {
    const entry = CLASS_PRESET_REGISTRY[shipClass] || CLASS_PRESET_REGISTRY.fighter_mk1;
    const opts = [{ value: 'random', label: entry.randomLabel }];
    const presets = entry.map ? Object.values(entry.map) : [];
    for (let i = 0; i < presets.length; i++) {
      const p = presets[i];
      if (!p || !p.id) continue;
      const title = titleCasePresetLabel(p.label || p.id.replace(/_/g, ' '));
      const detail = compactPresetSummary(p.summary);
      opts.push({
        value: p.id,
        label: detail ? `${title} (${detail})` : title
      });
    }
    opts.push({ value: 'mirror', label: 'Mirror Mine' });
    return opts;
  }

  function getFighterEnemyBuildPreset(presetId) {
    if (!presetId) return null;
    const norm = resolveLegacyPresetId(presetId);
    const canonical = Object.prototype.hasOwnProperty.call(LEGACY_ENEMY_FIGHTER_BUILD_MAP, norm)
      ? LEGACY_ENEMY_FIGHTER_BUILD_MAP[norm]
      : norm;
    const p = FIGHTER_PRESETS[canonical];
    if (!p) return null;
    return {
      id: p.id,
      weapons: [p.primary, p.secondary],
      subsystems: Object.assign({ reactor: 'balanced', engine: 'balanced', armor: 'standard' }, p.subsystems || {})
    };
  }

  HB.Data = HB.Data || {};
  HB.Data.DEFAULT_SHIP_ZOOM = DEFAULT_SHIP_ZOOM;
  HB.Data.PLANET_ZOOM_MULT = PLANET_ZOOM_MULT;
  HB.Data.getDefaultShipZoom = getDefaultShipZoom;
  HB.Data.MOUNT_TURN_RATES = MOUNT_TURN_RATES;
  HB.Data.SHIP_MOVEMENT_PROFILES = SHIP_MOVEMENT_PROFILES;
  HB.Data.ARC_CODES = ARC_CODES;
  HB.Data.applyArcCode = applyArcCode;
  HB.Data.getShipRangeOriginRadius = getShipRangeOriginRadius;
  HB.Data.getWeaponOuterRange = getWeaponOuterRange;
  HB.Data.getMuzzleRangeToOuterCircle = getMuzzleRangeToOuterCircle;
  HB.Data.computeWeaponFitZoom = computeWeaponFitZoom;
  HB.Data.SHIPS = SHIPS;
  HB.Data.CLASS_VISUALS = CLASS_VISUALS;
  HB.Data.getClassVisuals = getClassVisuals;
  HB.Data.isCapitalClass = isCapitalClass;
  HB.Data.isLargeHullClass = isLargeHullClass;
  HB.Data.FLEET_CLASS_ORDER = FLEET_CLASS_ORDER;
  HB.Data.ALLY_FLEET_MAX = ALLY_FLEET_MAX;
  HB.Data.ENEMY_FLEET_MAX = ENEMY_FLEET_MAX;
  HB.Data.normalizeShipClassId = normalizeShipClassId;
  HB.Data.makeFleet = makeFleet;
  HB.Data.normalizeFleetMap = normalizeFleetMap;
  HB.Data.sumFleetMap = sumFleetMap;
  HB.Data.fleetsEqual = fleetsEqual;
  HB.Data.getPrimaryEnemyClass = getPrimaryEnemyClass;
  HB.Data.FIGHTER_PRESETS = FIGHTER_PRESETS;
  HB.Data.BOMBER_PRESETS = BOMBER_PRESETS;
  HB.Data.CORVETTE_PRESETS = CORVETTE_PRESETS;
  HB.Data.FRIGATE_PRESETS = FRIGATE_PRESETS;
  HB.Data.DESTROYER_PRESETS = DESTROYER_PRESETS;
  HB.Data.CRUISER_PRESETS = CRUISER_PRESETS;
  HB.Data.buildEnemyPresetDropdownOptions = buildEnemyPresetDropdownOptions;
  HB.Data.getFighterEnemyBuildPreset = getFighterEnemyBuildPreset;
  HB.Data.getShipDef = getShipDef;
  HB.Data.resolveShipMounts = resolveShipMounts;
  HB.Data.LEGACY_PRESET_ID_MAP = LEGACY_PRESET_ID_MAP;
  HB.Data.resolveLegacyPresetId = resolveLegacyPresetId;
  HB.Data.clonePresetMounts = clonePresetMounts;
  HB.Data.matchPresetId = matchPresetId;
  HB.Data.cloneBomberPresetMounts = cloneBomberPresetMounts;
  HB.Data.cloneCorvettePresetMounts = cloneCorvettePresetMounts;
  HB.Data.cloneFrigatePresetMounts = cloneFrigatePresetMounts;
  HB.Data.cloneDestroyerPresetMounts = cloneDestroyerPresetMounts;
  HB.Data.cloneCruiserPresetMounts = cloneCruiserPresetMounts;
  HB.Data.buildEffectiveShipDef = buildEffectiveShipDef;
})(window);
