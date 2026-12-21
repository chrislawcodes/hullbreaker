(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  /**
   * Modular Weapon Registry (Data-Driven).
   *
   * IMPORTANT — BEFORE EDITING ANY WEAPON OR DAMAGE RULE:
   *   1. Read WEAPONS_SPEC.md at the repository root (all principles, families, MMB 2x2 rules & live stats).
   *   2. After editing, run:  node tools/verify_weapons_spec.js --write
   *      and verify `[WEAPONS SPEC OK]` (11 automated invariants + live spec sync).
   *
   * Phase 2B — Strict Shield vs. Hull Combat Law:
   * - Energy (Anti-Shield):            shieldDamageMult = 1.5,  hullDamageMult = 0.75 (Cool palette: cyan / blue / violet)
   * - Kinetic & Explosive (Anti-Hull): shieldDamageMult = 0.75, hullDamageMult = 1.5  (Warm palette: amber / orange / white-hot steel)
   *
   * Complete 7-Weapon Tier 1 Small Arsenal (mountSize: 'small' — 2 Anti-Shield / 5 Anti-Hull):
   * - plasma_cannon    : Fast steady plasma bolts & PD (Anti-Shield — strips Corvette, Frigate & Bastion shields)
   * - energy_orb       : Slow heavy crackling plasma sphere with 64m splash (Anti-Shield — heavy capital shield-breaker)
   * - ballistic_stream : High-ROF kinetic tracer stream & missile sweeper (Anti-Hull)
   * - shrapnel_cone    : 7-pellet close-range kinetic scatter cone & snap PD clear (Anti-Hull)
   * - dumbfire_rocket  : Two-stage heavy warheads (Anti-Hull)
   * - swarm_missile    : 4x Robotech swirling micro-missiles wrapping around Front Shields (Anti-Hull)
   * - drift_mine       : Floating proximity mines capped at 3 active per ship (Anti-Hull)
   *
   * Complete 12-Weapon Tier 2 Medium Warship Arsenal (mountSize: 'medium' — 7 Energy / 5 Kinetic-Explosive):
   * Includes MK-II Repulsor Wave (repulsor_cone) and MK-II Focus Laser (channeled_laser) for Corvettes & Frigates.
   */
  const WEAPONS = {
    plasma_cannon: {
      id: 'plasma_cannon',
      name: 'MK-I Plasma Cannon',
      shortName: 'PLASMA',
      roleLabel: 'Anti-Shield · Rapid',
      summary: 'Fast cyan plasma bolts (1.5x vs Shields). Strips Corvette, Frigate & Bastion shields and intercepts missiles.',
      category: 'energy',
      damageType: 'energy',
      fireMode: 'projectile',
      mountSize: 'small',

      energyCost: 8,
      cooldown: 0.44,
      chargeTime: 0,
      burstCount: 1,
      burstInterval: 0,

      projectileSpeed: 580,
      ignitionDelay: 0,
      projectileAccel: 0,
      maxProjectileSpeed: 580,
      inheritVelocityFactor: 0.25,
      range: 780, // Trimmed from 900 to curb extreme long-range kiting
      maxLifetime: 1.9,
      spreadRad: 0.02,

      damage: 14, // 21 vs Shield (1.5x), 10.5 vs Hull (0.75x)
      shieldDamageMult: 1.5,
      hullDamageMult: 0.75,
      splashRadius: 0,
      interceptable: false,

      recoilImpulse: 450,
      impactImpulse: 1200,

      projectileRadius: 3.0,
      projectileLength: 12,
      color: '#5ce1ff',
      coreColor: '#e8fbff',
      glowColor: 'rgba(76, 201, 240, 0.48)',
      trailStyle: 'plasma',
      muzzleFlashSize: 6.5
    },

    repulsor_cone: {
      id: 'repulsor_cone',
      name: 'MK-II Repulsor Wave',
      shortName: 'REPULSOR',
      roleLabel: 'Medium Shock · PD',
      summary: 'Wide ±48° warship shockwave (440m). Strips shields, shoves & spins flankers off-angle, and wipes missiles/torpedoes/mines.',
      category: 'cone',
      damageType: 'energy',
      fireMode: 'cone',
      mountSize: 'medium',
      centerlineMount: false,

      energyCost: 26,
      cooldown: 1.82,
      chargeTime: 0,
      burstCount: 1,
      burstInterval: 0,

      projectileSpeed: 9999,
      range: 440,
      coneHalfAngle: 48 * HB.Math.DEG_TO_RAD,
      coneDuration: 0.28,
      maxLifetime: 0,
      spreadRad: 0,

      damage: 30, // 45 vs Shield (1.5x), 22.5 vs Hull (0.75x); clears Missiles, MLRS, Mines & 22-HP Torpedoes
      shieldDamageMult: 1.5,
      hullDamageMult: 0.75,
      splashRadius: 0,
      interceptable: false,

      recoilImpulse: 2200,
      impactImpulse: 24000,
      spinKick: 4.2,

      projectileRadius: 8,
      projectileLength: 0,
      color: '#48d6ff',
      coreColor: '#ebfcff',
      glowColor: 'rgba(72, 214, 255, 0.58)',
      trailStyle: 'cone',
      muzzleFlashSize: 18
    },

    channeled_laser: {
      id: 'channeled_laser',
      name: 'MK-II Focus Laser',
      shortName: 'FOCUS LASER',
      roleLabel: 'Medium Beam · PD',
      summary: 'Hold trigger for a heavy continuous beam (780m). Melts shields efficiently and slices incoming missiles.',
      category: 'beam',
      damageType: 'energy',
      fireMode: 'beam',
      mountSize: 'medium',
      centerlineMount: false,

      energyCost: 4,
      energyPerSec: 16,
      cooldown: 0.3,
      chargeTime: 0,
      burstCount: 1,
      burstInterval: 0,

      projectileSpeed: 9999,
      range: 780,
      maxLifetime: 0,
      spreadRad: 0,

      damage: 44, // Reference base DPS
      damagePerSec: 44, // 66 DPS vs Shield (1.5x), 33 DPS vs Hull (0.75x)
      shieldDamageMult: 1.5,
      hullDamageMult: 0.75,
      splashRadius: 0,
      interceptable: false,

      beamWidth: 6.5,
      recoilForce: 1800,
      impactImpulse: 0,
      impactImpulsePerSec: 1500,

      projectileRadius: 4.5,
      projectileLength: 0,
      color: '#38c6ff',
      coreColor: '#ffffff',
      glowColor: 'rgba(56, 198, 255, 0.58)',
      trailStyle: 'beam',
      muzzleFlashSize: 15
    },

    energy_orb: {
      id: 'energy_orb',
      name: 'MK-I Plasma Orb',
      shortName: 'PLASMA ORB',
      roleLabel: 'Anti-Shield · Heavy Splash',
      summary: 'Slow heavy plasma sphere (245 u/s, 64m blast). Punishes Corvette, Frigate & Bastion shields (1.5x) and zones lanes.',
      category: 'orb',
      damageType: 'energy',
      fireMode: 'projectile',
      mountSize: 'small',
      centerlineMount: true,
      piercesMissiles: true,

      energyCost: 18,
      cooldown: 1.35,
      chargeTime: 0,
      burstCount: 1,
      burstInterval: 0,

      projectileSpeed: 245,
      ignitionDelay: 0,
      projectileAccel: 0,
      maxProjectileSpeed: 245,
      inheritVelocityFactor: 0.18,
      range: 920,
      maxLifetime: 3.8,
      spreadRad: 0.012,

      damage: 22, // 33 vs Shield (1.5x), 16.5 vs Hull (0.75x)
      shieldDamageMult: 1.5,
      hullDamageMult: 0.75,
      splashRadius: 64,
      proximityTriggerRadius: 26,
      interceptable: false,

      recoilImpulse: 750,
      impactImpulse: 2600,

      projectileRadius: 9.5,
      projectileLength: 18,
      color: '#2be4ff',
      coreColor: '#f0feff',
      glowColor: 'rgba(43, 228, 255, 0.58)',
      trailStyle: 'orb',
      muzzleFlashSize: 9.5
    },

    ballistic_stream: {
      id: 'ballistic_stream',
      name: 'Autocannon',
      shortName: 'AUTOCANNON',
      roleLabel: 'Rapid Kinetic PD',
      summary: 'High-ROF kinetic tracer stream. Shreds exposed hull and sweeps Interceptor Missiles mid-flight.',
      category: 'ballistic',
      damageType: 'kinetic',
      fireMode: 'projectile',
      mountSize: 'small',

      energyCost: 3,
      cooldown: 0.15, // 40 Hull DPS (trimmed from 0.125 / 48 Hull DPS)
      chargeTime: 0,
      burstCount: 1,
      burstInterval: 0,

      projectileSpeed: 760,
      ignitionDelay: 0,
      projectileAccel: 0,
      maxProjectileSpeed: 760,
      inheritVelocityFactor: 0.3,
      range: 640,
      maxLifetime: 1.0,
      spreadRad: 0.06,

      damage: 4, // 3 vs Shield (0.75x RESISTED), 6 vs Hull (1.5x)
      shieldDamageMult: 0.75,
      hullDamageMult: 1.5,
      splashRadius: 0,
      interceptable: false,

      recoilImpulse: 220,
      impactImpulse: 620,

      projectileRadius: 2.2,
      projectileLength: 12,
      color: '#ffb84d',
      coreColor: '#fff9e0',
      glowColor: 'rgba(255, 184, 77, 0.52)',
      trailStyle: 'ballistic',
      muzzleFlashSize: 5.5
    },

    shrapnel_cone: {
      id: 'shrapnel_cone',
      name: 'Shrapnel Cannon',
      shortName: 'SHRAPNEL',
      roleLabel: 'Warship PD · Scatter',
      summary: 'Warship close-range 7-pellet scatter gun & point-defense turret (±19°, 340m). Corvette & Frigate PD mounts only.',
      category: 'shrapnel',
      damageType: 'kinetic',
      fireMode: 'projectile',
      mountSize: 'small',
      excludeFromFighters: false,
      centerlineMount: true,

      energyCost: 18, // Raised from 15 so Anti-Hull scatter trades negatively into shields
      cooldown: 0.85,
      chargeTime: 0,
      burstCount: 1,
      burstInterval: 0,
      pelletCount: 7,
      coneSpreadHalfAngle: 19 * HB.Math.DEG_TO_RAD,
      pelletSpeedJitter: 55,

      projectileSpeed: 740,
      ignitionDelay: 0,
      projectileAccel: 0,
      maxProjectileSpeed: 800,
      inheritVelocityFactor: 0.25,
      range: 340,
      maxLifetime: 0.56,
      spreadRad: 0.028,

      damage: 4, // 3 vs Shield (0.75x RESISTED), 6 vs Hull (1.5x) x 7 = 42 point-blank max
      shieldDamageMult: 0.75,
      hullDamageMult: 1.5,
      splashRadius: 0,
      interceptable: false,

      recoilImpulse: 1350,
      impactImpulse: 620,

      projectileRadius: 2.6,
      projectileLength: 13,
      color: '#ffaa44',
      coreColor: '#fff8e2',
      glowColor: 'rgba(255, 178, 86, 0.56)',
      trailStyle: 'shrapnel',
      muzzleFlashSize: 16
    },

    dumbfire_rocket: {
      id: 'dumbfire_rocket',
      name: 'Assault Rockets',
      shortName: 'ASSAULT RKT',
      roleLabel: '2-Stage Heavy',
      summary: 'Twin warheads cold-drop then ignite boosters hard. Heavy hull-breaker; shootable mid-flight by gunfire & PD.',
      category: 'ordnance',
      damageType: 'explosive',
      fireMode: 'projectile',
      mountSize: 'small',

      energyCost: 20,
      cooldown: 1.38,
      chargeTime: 0,
      burstCount: 2,
      burstInterval: 0.15,
      launchSpreadBias: 0,

      // Two-stage propulsion: crisp cold-launch drop -> straight booster ignition & hard accel
      projectileSpeed: 155,
      ignitionDelay: 0.2, // Snappier ignition (buffed from 0.28)
      projectileAccel: 700,
      maxProjectileSpeed: 640,
      inheritVelocityFactor: 0.25,
      range: 1180,
      maxLifetime: 3.3,
      spreadRad: 0,

      damage: 16.5, // x2 salvo = 33 base -> 24.75 vs Shield (0.75x RESISTED), 49.5 vs Hull (1.5x)
      shieldDamageMult: 0.75,
      hullDamageMult: 1.5,
      splashRadius: 36,
      interceptable: true, // Shootable mid-flight by opposing gunfire, PD turrets, beams & flak
      interceptHp: 8,
      interceptRadius: 14,

      recoilImpulse: 1700,
      impactImpulse: 4500,

      projectileRadius: 4.2,
      projectileLength: 13,
      color: '#ff6438',
      coreColor: '#fff4c2',
      glowColor: 'rgba(255, 108, 48, 0.56)',
      trailStyle: 'rocket',
      muzzleFlashSize: 8.5
    },

    swarm_missile: {
      id: 'swarm_missile',
      name: 'Interceptor Missiles',
      shortName: 'INTERCEPTOR',
      roleLabel: '4x Agile Homing',
      summary: '4 agile micro-missiles hunt evasive fighters and wrap around shields. Shootable mid-flight.',
      category: 'missile',
      damageType: 'explosive',
      fireMode: 'projectile',
      mountSize: 'small',

      energyCost: 32,
      cooldown: 3.05,
      chargeTime: 0,
      burstCount: 4,
      burstInterval: 0.065,
      // Wide outward wing-pod fan angles (radians) for theatrical Robotech bloom
      launchFanAngles: [-0.88, 0.88, -0.5, 0.5],

      projectileSpeed: 235,
      ignitionDelay: 0,
      projectileAccel: 225,
      maxProjectileSpeed: 400,
      inheritVelocityFactor: 0.24,

      // Swirling corkscrew weave layered over bounded-turn homing
      homingTurnRate: 2.35, // Trimmed from 2.75 so agile maneuvers can shake missiles
      homingDelay: 0.12,
      swirlAmplitude: 0.84,
      swirlFrequency: 5.5,

      range: 1240, // Trimmed from 1580 to prevent off-screen infinite homing
      maxLifetime: 3.3,
      spreadRad: 0.04,

      damage: 5.6, // x4 = 22.4 base -> 16.8 vs Shield (0.75x RESISTED), 33.6 vs Hull (1.5x)
      shieldDamageMult: 0.75,
      hullDamageMult: 1.5,
      splashRadius: 20,
      interceptable: true, // Shootable mid-flight by opposing gunfire, beams, or chain lightning!
      interceptRadius: 15,

      recoilImpulse: 420,
      impactImpulse: 1200,

      projectileRadius: 2.9,
      projectileLength: 9.5,
      color: '#ff9f43',
      coreColor: '#fff6dd',
      glowColor: 'rgba(255, 159, 67, 0.52)',
      trailStyle: 'swarm',
      muzzleFlashSize: 6.5
    },

    drift_mine: {
      id: 'drift_mine',
      name: 'MK-I Drift Mines',
      shortName: 'DRIFT MINE',
      roleLabel: '3-Cap Trap · Area',
      summary: 'Deploys proximity mines aft (max 3 active, 0.50s arm). Heavy 72m hull blast; shootable by enemy fire.',
      category: 'mine',
      damageType: 'explosive',
      fireMode: 'mine',
      isMine: true,
      mountSize: 'small',

      energyCost: 16,
      cooldown: 0.95,
      chargeTime: 0,
      burstCount: 1,
      burstInterval: 0,

      maxActiveMines: 3,
      armDelay: 0.5,
      triggerRadius: 70,
      mineDrag: 2.8,

      projectileSpeed: 88,
      ignitionDelay: 0,
      projectileAccel: 0,
      maxProjectileSpeed: 120,
      inheritVelocityFactor: 0.35,
      range: 99999,
      maxLifetime: 16.0,
      spreadRad: 0.18,

      damage: 24, // 18 vs Shield (0.75x RESISTED), 36 vs Hull (1.5x)
      shieldDamageMult: 0.75,
      hullDamageMult: 1.5,
      splashRadius: 72,
      interceptable: true,
      interceptRadius: 18,

      recoilImpulse: 180,
      impactImpulse: 5200,

      projectileRadius: 7.5,
      projectileLength: 15,
      color: '#ff7b38',
      coreColor: '#ffe8b6',
      glowColor: 'rgba(255, 123, 56, 0.55)',
      trailStyle: 'mine',
      muzzleFlashSize: 6
    },

    // Phase 3A Tier 2 Medium Warship Arsenal (mountSize: 'medium', strict 1.5x / 0.75x)
    railgun: {
      id: 'railgun',
      name: 'MK-II Railgun',
      shortName: 'RAILGUN',
      roleLabel: 'Charged Kinetic Lance',
      summary: '0.38s aiming laser telegraph, then a hypervelocity kinetic lance with heavy recoil (Medium Mount).',
      category: 'kinetic',
      damageType: 'kinetic',
      fireMode: 'projectile',
      mountSize: 'medium',
      centerlineMount: false,
      piercesMissiles: true,

      energyCost: 34,
      cooldown: 2.4,
      chargeTime: 0.38,
      burstCount: 1,
      burstInterval: 0,

      projectileSpeed: 1180,
      ignitionDelay: 0,
      projectileAccel: 0,
      maxProjectileSpeed: 1180,
      inheritVelocityFactor: 0.12,
      range: 1580,
      maxLifetime: 1.8,
      spreadRad: 0.004,

      damage: 24.5, // 18.4 vs Shield (0.75x RESISTED), 36.8 vs Hull (1.5x)
      shieldDamageMult: 0.75,
      hullDamageMult: 1.5,
      splashRadius: 0,
      interceptable: false,

      recoilImpulse: 3200,
      impactImpulse: 5400,

      projectileRadius: 4.0,
      projectileLength: 42,
      color: '#ffd89b',
      coreColor: '#ffffff',
      glowColor: 'rgba(255, 206, 132, 0.62)',
      trailStyle: 'rail',
      muzzleFlashSize: 18
    },

    flak_cannon: {
      id: 'flak_cannon',
      name: 'MK-II Flak Cannon',
      shortName: 'FLAK',
      roleLabel: 'Airburst Shrapnel · PD',
      summary: 'Proximity-airburst shell (56m trigger, 90m shrapnel cloud). Shreds bare hulls and wipes Interceptor Missiles, MLRS & Mines.',
      category: 'flak',
      damageType: 'explosive',
      fireMode: 'projectile',
      mountSize: 'medium',
      airburstFlak: true,

      energyCost: 15,
      cooldown: 0.58,
      chargeTime: 0,
      burstCount: 1,
      burstInterval: 0,

      projectileSpeed: 740, // Snappier shell velocity for evasive Ace targets (690 -> 740)
      ignitionDelay: 0,
      projectileAccel: 0,
      maxProjectileSpeed: 740,
      inheritVelocityFactor: 0.22,
      range: 940,
      maxLifetime: 1.45,
      spreadRad: 0.032,

      damage: 13, // 19.5 vs Hull (1.5x), 9.75 vs Shield (0.75x RESISTED)
      shieldDamageMult: 0.75,
      hullDamageMult: 1.5,
      proximityTriggerRadius: 56,
      splashRadius: 90,
      interceptable: false,

      recoilImpulse: 1200,
      impactImpulse: 2200,

      projectileRadius: 5.5,
      projectileLength: 18,
      color: '#ffaa44',
      coreColor: '#fff5d6',
      glowColor: 'rgba(255, 162, 68, 0.58)',
      trailStyle: 'flak',
      muzzleFlashSize: 16
    },

    gravity_vortex: {
      id: 'gravity_vortex',
      name: 'MK-II Gravity Vortex',
      shortName: 'VORTEX',
      roleLabel: 'Pull Well · Anti-Shield',
      summary: 'Blooms into a 2.3s gravity singularity (145m) that pulls Fighters, Missiles & Mines inward while burning shields.',
      category: 'vortex',
      damageType: 'energy',
      fireMode: 'projectile',
      mountSize: 'medium',
      isVortexLauncher: true,

      energyCost: 26,
      cooldown: 2.4,
      chargeTime: 0,
      burstCount: 1,
      burstInterval: 0,

      projectileSpeed: 295,
      ignitionDelay: 0,
      projectileAccel: 0,
      maxProjectileSpeed: 295,
      inheritVelocityFactor: 0.16,
      range: 860,
      maxLifetime: 3.1,
      spreadRad: 0.014,

      damage: 18, // 27 Shield DPS (1.5x), 13.5 Hull DPS (0.75x) while vortex active
      damagePerSec: 18,
      shieldDamageMult: 1.5,
      hullDamageMult: 0.75,
      proximityTriggerRadius: 75,
      splashRadius: 0,
      vortexDuration: 2.3,
      vortexRadius: 148,
      vortexPullForce: 54000,
      interceptable: false,

      recoilImpulse: 900,
      impactImpulse: 0,

      projectileRadius: 11,
      projectileLength: 22,
      color: '#9b7bff',
      coreColor: '#f5eeff',
      glowColor: 'rgba(138, 102, 255, 0.64)',
      trailStyle: 'vortex',
      muzzleFlashSize: 16
    },

    siphon_tether: {
      id: 'siphon_tether',
      name: 'MK-II Siphon Tether',
      shortName: 'SIPHON',
      roleLabel: 'Guarded Leech · Shield',
      summary: 'Curved energy tether (570m). Drinks energy ONLY from active enemy Front Shields while your own Q-Shield is OFF.',
      category: 'tether',
      damageType: 'energy',
      fireMode: 'tether',
      mountSize: 'medium',

      energyCost: 4,
      energyPerSec: 16,
      cooldown: 0.35,
      chargeTime: 0,
      burstCount: 1,
      burstInterval: 0,

      projectileSpeed: 9999,
      range: 570,
      tetherConeHalfAngle: 35 * HB.Math.DEG_TO_RAD,
      tetherHoldHalfAngle: 42 * HB.Math.DEG_TO_RAD,
      maxLifetime: 0,
      spreadRad: 0,

      damage: 42, // 63 Shield DPS (1.5x), 31.5 Hull DPS (0.75x)
      damagePerSec: 42,
      shieldDamageMult: 1.5,
      hullDamageMult: 0.75,
      leechReturnRatio: 0.78,
      splashRadius: 0,
      interceptable: false,

      recoilForce: 0,
      impactImpulse: 0,
      impactImpulsePerSec: 400,

      projectileRadius: 4.0,
      projectileLength: 0,
      color: '#7c5cff',
      coreColor: '#b8f4ff',
      glowColor: 'rgba(124, 92, 255, 0.58)',
      trailStyle: 'tether',
      muzzleFlashSize: 12
    },

    // Phase 3B — Remaining 6 Tier 2 Medium Warship Weapons (completing 5 Energy / 5 Kinetic-Explosive)
    particle_lance: {
      id: 'particle_lance',
      name: 'MK-II Particle Lance',
      shortName: 'LANCE',
      roleLabel: 'Tachyon Flash · Sniper',
      summary: '0.42s prism convergence -> instant 1,420m blinding flash beam. Hits shields at 1.0x, punches armor, and slices missiles.',
      category: 'lance',
      damageType: 'energy',
      fireMode: 'flash_lance',
      mountSize: 'medium',
      centerlineMount: false,
      piercesMissiles: true,

      energyCost: 30,
      cooldown: 1.95, // Buffed from 2.25
      chargeTime: 0.42,
      burstCount: 1,
      burstInterval: 0,

      projectileSpeed: 9999,
      ignitionDelay: 0,
      projectileAccel: 0,
      maxProjectileSpeed: 9999,
      inheritVelocityFactor: 0,
      range: 1400,
      maxLifetime: 0,
      spreadRad: 0,

      damage: 38, // 57 vs Shield (1.5x), 28.5 vs Hull (0.75x)
      shieldDamageMult: 1.5,
      hullDamageMult: 0.75,
      splashRadius: 0,
      interceptable: false,
      lanceTrailDuration: 0.28,
      beamWidth: 9.0,

      recoilImpulse: 1800,
      impactImpulse: 2200,

      projectileRadius: 6.0,
      projectileLength: 0,
      color: '#62e8ff',
      coreColor: '#ffffff',
      glowColor: 'rgba(98, 232, 255, 0.72)',
      trailStyle: 'lance',
      muzzleFlashSize: 20
    },

    multi_arc_cannon: {
      id: 'multi_arc_cannon',
      name: 'MK-II Multi-Arc Cannon',
      shortName: 'MULTI-ARC',
      roleLabel: 'Heavy Chain · Anti-Squad',
      summary: 'Heavy chain lightning (520m, ±35°) jumping across up to 5 hostile ships & missiles at once.',
      category: 'arc',
      damageType: 'energy',
      fireMode: 'arc',
      mountSize: 'medium',
      centerlineMount: false,

      energyCost: 17,
      cooldown: 0.94,
      chargeTime: 0,
      burstCount: 1,
      burstInterval: 0,

      projectileSpeed: 9999,
      range: 520,
      arcConeHalfAngle: 35 * HB.Math.DEG_TO_RAD,
      arcChainCount: 5,
      arcChainRange: 210,
      chainsToShips: true,
      shipChainDamageMult: 0.75,
      arcDuration: 0.22,
      maxLifetime: 0,
      spreadRad: 0,

      damage: 27, // 40.5 vs Shield (1.5x), 20.25 vs Hull (0.75x); subsequent ship hops deal 75%
      shieldDamageMult: 1.5,
      hullDamageMult: 0.75,
      splashRadius: 0,
      interceptable: false,

      recoilImpulse: 650,
      impactImpulse: 1600,

      projectileRadius: 5.5,
      projectileLength: 0,
      color: '#8f6bff',
      coreColor: '#f5f8ff',
      glowColor: 'rgba(130, 108, 255, 0.74)',
      trailStyle: 'arc',
      muzzleFlashSize: 16
    },

    plasma_mortar: {
      id: 'plasma_mortar',
      name: 'MK-II Plasma Mortar',
      shortName: 'MORTAR',
      roleLabel: '82m Shield-Shock Splash',
      summary: 'Unstable cyan-teal plasma shell (370 u/s). Detonates on contact, 42m proximity, or max range into an 82m shield-shock wave.',
      category: 'mortar',
      damageType: 'energy',
      fireMode: 'projectile',
      mountSize: 'medium',
      isSplashDetonator: true,

      energyCost: 24,
      cooldown: 1.65,
      chargeTime: 0,
      burstCount: 1,
      burstInterval: 0,

      projectileSpeed: 370,
      ignitionDelay: 0,
      projectileAccel: 0,
      maxProjectileSpeed: 370,
      inheritVelocityFactor: 0.2,
      range: 980,
      maxLifetime: 2.8,
      spreadRad: 0.02,

      damage: 30, // 45 vs Shield (1.5x), 22.5 vs Hull (0.75x)
      shieldDamageMult: 1.5,
      hullDamageMult: 0.75,
      splashRadius: 82,
      proximityTriggerRadius: 42,
      interceptable: false,

      recoilImpulse: 1600,
      impactImpulse: 3800,

      projectileRadius: 11,
      projectileLength: 24,
      color: '#22e3d0',
      coreColor: '#ebfffe',
      glowColor: 'rgba(34, 227, 208, 0.64)',
      trailStyle: 'mortar',
      muzzleFlashSize: 18
    },

    heavy_rotary: {
      id: 'heavy_rotary',
      name: 'Heavy Autocannon',
      shortName: 'HVY AUTO',
      roleLabel: 'Spool Gatling · Spread',
      summary: 'Spools up over 0.65s into a blistering 9.5 rps shell storm with ±7.7° ballistic spread. Shreds hulls & intercepts missiles.',
      category: 'rotary',
      damageType: 'kinetic',
      fireMode: 'rotary',
      mountSize: 'medium',

      energyCost: 5.0,
      cooldown: 0.26, // Base cooldown before spool-up
      minCooldown: 0.105, // Full-spool cooldown (~9.5 rounds/sec)
      spoolUpTime: 0.65,
      spoolDecayTime: 0.7,
      chargeTime: 0,
      burstCount: 1,
      burstInterval: 0,

      projectileSpeed: 790,
      ignitionDelay: 0,
      projectileAccel: 0,
      maxProjectileSpeed: 790,
      inheritVelocityFactor: 0.28,
      range: 760,
      maxLifetime: 1.15,
      minSpreadRad: 0.055,
      spreadRad: 0.135, // Real ±7.7° Gatling cone once spooled up

      damage: 5, // 7.5 vs Hull (1.5x), 3.75 vs Shield (0.75x RESISTED)
      shieldDamageMult: 0.75,
      hullDamageMult: 1.5,
      splashRadius: 0,
      interceptable: false,

      recoilImpulse: 280,
      impactImpulse: 750,

      projectileRadius: 3.4,
      projectileLength: 20,
      color: '#ff9e3b',
      coreColor: '#fff9e6',
      glowColor: 'rgba(255, 158, 59, 0.58)',
      trailStyle: 'rotary',
      muzzleFlashSize: 13
    },

    siege_torpedo: {
      id: 'siege_torpedo',
      name: 'MK-II Siege Torpedo',
      shortName: 'TORPEDO',
      roleLabel: 'Armored Warhead · 112m',
      summary: 'Giant 22-HP armored homing torpedo with massive 112m blast. Survives stray shots—takes Flak or sustained fire to shoot down.',
      category: 'torpedo',
      damageType: 'explosive',
      fireMode: 'projectile',
      mountSize: 'medium',
      isSplashDetonator: true,

      energyCost: 34,
      cooldown: 3.3, // Raised from 3.1
      chargeTime: 0,
      burstCount: 1,
      burstInterval: 0,

      projectileSpeed: 155,
      ignitionDelay: 0.35,
      projectileAccel: 260,
      maxProjectileSpeed: 365,
      inheritVelocityFactor: 0.25,
      homingTurnRate: 0.72,
      homingDelay: 0.38,
      swirlAmplitude: 0,
      swirlFrequency: 0,

      range: 1380, // Trimmed from 1650 to curb off-screen Ace-vs-Ace zoning
      maxLifetime: 4.8,
      spreadRad: 0.015,

      damage: 42, // 63 vs Hull (1.5x), 31.5 vs Shield (0.75x RESISTED)
      shieldDamageMult: 0.75,
      hullDamageMult: 1.5,
      splashRadius: 112,
      interceptable: true,
      interceptHp: 22, // Trimmed from 28 -> 22 so Flak & PD have reliable counterplay
      interceptRadius: 22,

      recoilImpulse: 2400,
      impactImpulse: 9500,

      projectileRadius: 12,
      projectileLength: 32,
      color: '#ff5232',
      coreColor: '#fff4c8',
      glowColor: 'rgba(255, 82, 50, 0.64)',
      trailStyle: 'torpedo',
      muzzleFlashSize: 20
    },

    mlrs_barrage: {
      id: 'mlrs_barrage',
      name: 'MK-II MLRS Barrage',
      shortName: 'MLRS',
      roleLabel: '6x Corridor Salvo',
      summary: 'Rapid 6-warhead ripple salvo fanning across a corridor (34m splash each). Interceptable by Flak & PD fire.',
      category: 'mlrs',
      damageType: 'explosive',
      fireMode: 'projectile',
      mountSize: 'medium',
      isSplashDetonator: true,

      energyCost: 40,
      cooldown: 3.65,
      chargeTime: 0,
      burstCount: 6,
      burstInterval: 0.085,

      projectileSpeed: 195,
      ignitionDelay: 0.18,
      projectileAccel: 540,
      maxProjectileSpeed: 590,
      inheritVelocityFactor: 0.28,
      range: 1220,
      maxLifetime: 2.9,
      spreadRad: 0.095,

      damage: 5.0, // 7.5 vs Hull (1.5x) x 6 = 45 max, 3.75 vs Shield (0.75x RESISTED) each
      shieldDamageMult: 0.75,
      hullDamageMult: 1.5,
      splashRadius: 34, // Trimmed from 42 -> 34
      interceptable: true, // Shootable mid-flight by Flak, Multi-Arc & AUTO PD turrets!
      interceptHp: 6,
      interceptRadius: 12,

      recoilImpulse: 650,
      impactImpulse: 2400,

      projectileRadius: 5.5,
      projectileLength: 18,
      color: '#ff7a33',
      coreColor: '#fff5d4',
      glowColor: 'rgba(255, 122, 51, 0.56)',
      trailStyle: 'mlrs',
      muzzleFlashSize: 13
    },

    ion_blaster: {
      id: 'ion_blaster',
      name: 'MK-I Ion Blaster',
      shortName: 'ION BLAST',
      roleLabel: 'Ion Bolt · No-Shield',
      summary: 'Heavy electric-blue Ion bolt (740m). BLOCKED BY SHIELDS; on unshielded targets slows turns/turrets (-35%) and rapidly disables exposed mounts.',
      category: 'energy',
      damageType: 'energy',
      fireMode: 'projectile',
      mountSize: 'small',
      isIon: true,

      energyCost: 0,
      cooldown: 1.15,
      chargeTime: 0,
      burstCount: 1,
      burstInterval: 0,

      projectileSpeed: 640,
      ignitionDelay: 0,
      projectileAccel: 0,
      maxProjectileSpeed: 640,
      inheritVelocityFactor: 0.22,
      range: 740,
      maxLifetime: 1.35,
      spreadRad: 0.014,

      damage: 14,
      shieldDamageMult: 0.15,
      hullDamageMult: 0.55,
      armorDamageMult: 1.0,
      disruptDuration: 2.2,
      subsystemDamageMult: 2.4,
      splashRadius: 24,
      interceptable: false,

      recoilImpulse: 520,
      impactImpulse: 1200,

      projectileRadius: 3.1,
      projectileLength: 13,
      color: '#3b82f6',
      coreColor: '#dbeafe',
      glowColor: 'rgba(59, 130, 246, 0.62)',
      trailStyle: 'plasma',
      muzzleFlashSize: 7.5
    },

    plasma_battery: {
      id: 'plasma_battery',
      name: 'MK-II Plasma Battery',
      shortName: 'PLASMA BAT',
      roleLabel: 'Twin Shield Repeater',
      summary: 'Rapid twin-bolt cyan plasma turbolaser (1020m). Bread-and-butter mid-range shield stripper for Corvettes & Frigates.',
      category: 'energy',
      damageType: 'energy',
      fireMode: 'projectile',
      mountSize: 'medium',

      energyCost: 0,
      cooldown: 0.88,
      chargeTime: 0,
      burstCount: 2,
      burstInterval: 0.09,

      projectileSpeed: 760,
      ignitionDelay: 0,
      projectileAccel: 0,
      maxProjectileSpeed: 760,
      inheritVelocityFactor: 0.18,
      range: 1020,
      maxLifetime: 1.55,
      spreadRad: 0.018,

      damage: 21,
      shieldDamageMult: 1.70,
      hullDamageMult: 0.72,
      armorDamageMult: 1.0,
      splashRadius: 0,
      interceptable: false,

      recoilImpulse: 920,
      impactImpulse: 1750,

      projectileRadius: 5.0,
      projectileLength: 24,
      color: '#38bdf8',
      coreColor: '#e0f7ff',
      glowColor: 'rgba(56, 189, 248, 0.62)',
      trailStyle: 'plasma',
      muzzleFlashSize: 15
    },

    // =========================================================================
    // LOCKED MEDIUM (M) ARSENAL — NEW LMB MAIN WEAPONS & RMB TACTICAL PLAYMAKERS
    // =========================================================================

    twin_cannon: {
      id: 'twin_cannon',
      name: 'Twin Cannon',
      shortName: 'TWIN CANNON',
      roleLabel: 'Close Armor Brawler · LMB',
      summary: 'Close-range dual naval barrels firing twin heavy brass AP shells. Brutal close armor punch.',
      category: 'kinetic',
      damageType: 'kinetic',
      fireMode: 'projectile',
      mountSize: 'medium',
      centerlineMount: false,
      energyCost: 0,
      cooldown: 3.25,
      chargeTime: 0,
      burstCount: 2,
      burstInterval: 0.14,
      projectileSpeed: 860,
      ignitionDelay: 0,
      projectileAccel: 0,
      maxProjectileSpeed: 860,
      inheritVelocityFactor: 0.22,
      range: 740,
      maxLifetime: 1.05,
      spreadRad: 0.028,
      damage: 76,
      shieldDamageMult: 1.0,
      hullDamageMult: 1.0,
      armorDamageMult: 1.0,
      splashRadius: 0,
      interceptable: false,
      recoilImpulse: 3800,
      impactImpulse: 5200,
      projectileRadius: 6.0,
      projectileLength: 32,
      color: '#f59e0b',
      coreColor: '#fff7d6',
      glowColor: 'rgba(245, 158, 11, 0.65)',
      trailStyle: 'twin_cannon',
      muzzleFlashSize: 22
    },

    airburst_howitzer: {
      id: 'airburst_howitzer',
      name: 'Airburst Howitzer',
      shortName: 'AIRBURST',
      roleLabel: 'Timed-Fuse Flak · LMB',
      summary: 'Naval timed-fuse shell detonating at cursor distance into a 96m heavy tungsten ring. Catches dodgers & cracks flank plate.',
      category: 'airburst',
      damageType: 'kinetic',
      fireMode: 'projectile',
      mountSize: 'medium',
      centerlineMount: false,
      cursorDetonate: true,
      minDetonateRange: 220,
      airburstTicks: 2,
      isSplashDetonator: true,
      energyCost: 0,
      cooldown: 3.25,
      chargeTime: 0,
      burstCount: 1,
      projectileSpeed: 840,
      ignitionDelay: 0,
      projectileAccel: 0,
      maxProjectileSpeed: 840,
      inheritVelocityFactor: 0.15,
      range: 920,
      maxLifetime: 1.35,
      spreadRad: 0.012,
      damage: 54,
      shieldDamageMult: 1.0,
      hullDamageMult: 1.0,
      armorDamageMult: 1.0,
      splashRadius: 96,
      interceptable: false,
      recoilImpulse: 2800,
      impactImpulse: 3400,
      projectileRadius: 5.5,
      projectileLength: 22,
      color: '#fb923c',
      coreColor: '#fffbeb',
      glowColor: 'rgba(251, 146, 60, 0.62)',
      trailStyle: 'flak',
      muzzleFlashSize: 20
    },

    rocket_salvo: {
      id: 'rocket_salvo',
      name: 'Thermite Assault Rockets',
      shortName: 'THERMITE RKT',
      roleLabel: 'Anti-Ship · 6× 2-Stage Thermite · RMB',
      navalRole: 'THERMITE ROCKETS',
      summary: '6 heavy 2-stage unguided thermite rockets (0.28s cold-drop → 740 u/s, 34 dmg × 6 + 48 4.0s quadrant burn pinning enemy shield recovery). Built for slashing runs on warships.',
      category: 'ordnance',
      damageType: 'explosive',
      fireMode: 'projectile',
      mountSize: 'medium',
      bomberOnly: true,
      centerlineMount: false,
      fixedPodLaunch: true,
      zeroEnergy: true,
      energyCost: 0,
      energyPerSec: 0,
      cooldown: 5.60,
      chargeTime: 0,
      burstCount: 6,
      burstInterval: 0.105,
      projectileSpeed: 200,
      ignitionDelay: 0.28,
      projectileAccel: 1200,
      maxProjectileSpeed: 740,
      inheritVelocityFactor: 0.42,
      range: 1080,
      maxLifetime: 2.35,
      spreadRad: 0.012,
      launchFanHalfRad: 0.022,
      damage: 34,
      quadBurnDamage: 48,
      quadBurnDuration: 4.0,
      quadBurnColor: '#ff7a2b',
      shieldDamageMult: 1.0,
      hullDamageMult: 1.0,
      armorDamageMult: 1.0,
      splashRadius: 32,
      interceptable: true,
      interceptHp: 12,
      interceptRadius: 15,
      recoilImpulse: 620,
      impactImpulse: 2600,
      projectileRadius: 5.0,
      projectileLength: 23,
      color: '#fbbf24',
      coreColor: '#fef9c3',
      glowColor: 'rgba(251, 146, 60, 0.82)',
      trailStyle: 'rocket',
      muzzleFlashSize: 18
    },

    plasma_bolt: {
      id: 'plasma_bolt',
      name: 'Plasma Cannon',
      shortName: 'PLASMA CANNON',
      roleLabel: 'Twin Anti-Shield Salvo · LMB',
      navalRole: 'PLASMA CANNON',
      summary: 'Heavy twin-bolt emerald plasma cannon (44×2, 1.3× vs shields, 1150 u/s, zero charge). Melts active warship shields & pins recovery; heavier per-shot punch than Plasma Battery.',
      category: 'energy',
      damageType: 'energy',
      fireMode: 'projectile',
      mountSize: 'medium',
      centerlineMount: false,
      zeroEnergy: true,
      energyCost: 0,
      cooldown: 3.00,
      chargeTime: 0,
      burstCount: 2,
      burstInterval: 0.10,
      projectileSpeed: 1150,
      ignitionDelay: 0,
      projectileAccel: 0,
      maxProjectileSpeed: 1150,
      inheritVelocityFactor: 0.18,
      range: 980,
      maxLifetime: 2.20,
      spreadRad: 0.012,
      damage: 44,
      shieldDamageMult: 1.30,
      hullDamageMult: 1.0,
      armorDamageMult: 1.0,
      splashRadius: 0,
      interceptable: false,
      recoilImpulse: 1450,
      impactImpulse: 3000,
      projectileRadius: 6.4,
      projectileLength: 34,
      color: '#2be4c8',
      coreColor: '#ecfffb',
      glowColor: 'rgba(43, 228, 200, 0.85)',
      trailStyle: 'plasma_bolt',
      muzzleFlashSize: 22
    },

    plasma_jet: {
      id: 'plasma_jet',
      name: 'Plasma Jet',
      shortName: 'PLASMA JET',
      roleLabel: 'Close Thermal Stream · LMB',
      summary: 'Roaring close-range plasma stream with 3.2s scorch burn DoT. Melts close shields, bites armor & delays quadrant recovery.',
      category: 'energy',
      damageType: 'energy',
      fireMode: 'projectile',
      mountSize: 'medium',
      centerlineMount: false,
      energyCost: 0,
      cooldown: 3.75,
      chargeTime: 0,
      burstCount: 4,
      burstInterval: 0.15,
      projectileSpeed: 720,
      ignitionDelay: 0,
      projectileAccel: 0,
      maxProjectileSpeed: 720,
      inheritVelocityFactor: 0.25,
      range: 680,
      maxLifetime: 1.15,
      spreadRad: 0.036,
      damage: 30,
      quadBurnDamage: 48,
      quadBurnDuration: 3.2,
      quadBurnColor: '#fb923c',
      shieldDamageMult: 1.0,
      hullDamageMult: 1.0,
      armorDamageMult: 1.0,
      splashRadius: 0,
      interceptable: false,
      recoilImpulse: 540,
      impactImpulse: 1600,
      projectileRadius: 7.4,
      projectileLength: 26,
      color: '#ff8a3d',
      coreColor: '#e0f7ff',
      glowColor: 'rgba(255, 138, 61, 0.72)',
      trailStyle: 'plasma_jet',
      muzzleFlashSize: 21
    },

    flanker_missiles: {
      id: 'flanker_missiles',
      name: 'Pincer Cruise Missiles',
      shortName: 'PINCER 10×',
      roleLabel: 'Anti-Ship Cruise · 10× · RMB',
      summary: '10 crimson-banded anti-ship cruise missiles (5 left, 5 right; 4 HP each) sweeping wide to wrap around warship shields. Heavy cruise turn radius — slashing Bombers & Fighters can jink past and break lock.',
      category: 'mlrs',
      damageType: 'explosive',
      fireMode: 'projectile',
      mountSize: 'medium',
      warshipOnly: true,
      centerlineMount: false,
      fixedPodLaunch: false,
      isSplashDetonator: true,
      energyCost: 0,
      cooldown: 6.8,
      chargeTime: 0,
      burstCount: 10,
      burstInterval: 0.042,
      launchFanHalfRad: 0.52,
      projectileSpeed: 290,
      ignitionDelay: 0.11,
      projectileAccel: 360,
      maxProjectileSpeed: 425,
      inheritVelocityFactor: 0.14,
      range: 1350,
      maxLifetime: 4.3,
      spreadRad: 0.024,
      doglegDuration: 0.40,
      doglegAngleRad: 0.72, // layered twin-wing pincer arcs tuned for heavy anti-ship 1.15 rad/s cruise turn
      homingDelay: 0.14,
      homingTurnRate: 1.15,
      seekerBreakConeRad: 1.65, // ~95° off-nose overshoot break after turn-in so dodging Bombers/Fighters shake lock
      seekerBreakGraceSec: 0.55,
      swirlAmplitude: 0.06,
      swirlFrequency: 4.5,
      damage: 8.0,
      shieldDamageMult: 1.0,
      hullDamageMult: 1.0,
      armorDamageMult: 1.0,
      splashRadius: 30,
      interceptable: true,
      interceptHp: 4,
      interceptRadius: 14,
      recoilImpulse: 220,
      impactImpulse: 1850,
      projectileRadius: 6.2,
      projectileLength: 27,
      color: '#ff5232',
      coreColor: '#ffe4d6',
      glowColor: 'rgba(255, 82, 50, 0.85)',
      trailStyle: 'flanker',
      muzzleFlashSize: 22
    },

    shield_disruptor: {
      id: 'shield_disruptor',
      name: 'Shield Disruptor',
      shortName: 'SHD DISRUPT',
      roleLabel: 'Shield Stripper · RMB',
      summary: 'Resonant phase pulse tuned to collapse a standing shield quadrant. Minimal effect on bare hull.',
      category: 'energy',
      damageType: 'energy',
      fireMode: 'projectile',
      mountSize: 'medium',
      centerlineMount: false,
      isShieldDisruptor: true,
      energyCost: 0,
      cooldown: 7.2,
      chargeTime: 0.18,
      burstCount: 1,
      projectileSpeed: 940,
      ignitionDelay: 0,
      projectileAccel: 0,
      maxProjectileSpeed: 940,
      inheritVelocityFactor: 0.12,
      range: 840,
      maxLifetime: 1.1,
      spreadRad: 0.008,
      damage: 66,
      shieldDamageMult: 1.0,
      hullDamageMult: 0.10,
      armorDamageMult: 0.10,
      splashRadius: 0,
      interceptable: false,
      recoilImpulse: 1400,
      impactImpulse: 2200,
      projectileRadius: 7.5,
      projectileLength: 34,
      color: '#22d3ee',
      coreColor: '#ecfeff',
      glowColor: 'rgba(34, 211, 238, 0.85)',
      trailStyle: 'shield_disruptor',
      muzzleFlashSize: 22
    },

    breacher_pod: {
      id: 'breacher_pod',
      name: 'Breacher Pod',
      shortName: 'BREACHER',
      roleLabel: 'Armor Stripper · RMB',
      summary: '3 shaped-charge breaching rounds that peel bare armor plating 2.4× faster, dropping Live AR to 0 for all guns.',
      category: 'kinetic',
      damageType: 'kinetic',
      fireMode: 'projectile',
      mountSize: 'medium',
      centerlineMount: false,
      isBreacher: true,
      armorAblationMult: 2.40,
      energyCost: 0,
      cooldown: 5.0,
      chargeTime: 0,
      burstCount: 3,
      burstInterval: 0.11,
      projectileSpeed: 820,
      ignitionDelay: 0,
      projectileAccel: 0,
      maxProjectileSpeed: 820,
      inheritVelocityFactor: 0.16,
      range: 780,
      maxLifetime: 1.2,
      spreadRad: 0.020,
      damage: 22,
      shieldDamageMult: 0.80,
      hullDamageMult: 1.0,
      armorDamageMult: 1.0,
      splashRadius: 0,
      interceptable: false,
      recoilImpulse: 1600,
      impactImpulse: 3800,
      projectileRadius: 5.2,
      projectileLength: 24,
      color: '#f97316',
      coreColor: '#ffedd5',
      glowColor: 'rgba(249, 115, 22, 0.78)',
      trailStyle: 'breacher',
      muzzleFlashSize: 18
    },

    mine_launcher: {
      id: 'mine_launcher',
      name: 'Mine Launcher',
      shortName: 'MINES',
      roleLabel: 'Lane Control · RMB',
      summary: 'Projects 2 armored proximity sea-mines (112m blast, 14 HP, max 4 active). Seals asteroid lanes & punishes chasers.',
      category: 'mine',
      damageType: 'explosive',
      fireMode: 'mine',
      isMine: true,
      lobbedMine: true,
      mountSize: 'medium',
      centerlineMount: false,
      energyCost: 0,
      cooldown: 5.2,
      chargeTime: 0,
      burstCount: 2,
      projectileSpeed: 325,
      mineDrag: 0.72,
      armDelay: 0.62,
      triggerRadius: 98,
      maxActiveMines: 4,
      inheritVelocityFactor: 0.35,
      range: 620,
      maxLifetime: 28.0,
      spreadRad: 0.16,
      damage: 74,
      shieldDamageMult: 1.0,
      hullDamageMult: 1.0,
      armorDamageMult: 1.0,
      splashRadius: 112,
      interceptable: true,
      interceptHp: 14,
      interceptRadius: 16,
      recoilImpulse: 950,
      impactImpulse: 16000,
      projectileRadius: 9.5,
      projectileLength: 18,
      color: '#fb923c',
      coreColor: '#fef3c7',
      glowColor: 'rgba(251, 146, 60, 0.75)',
      trailStyle: 'mine',
      muzzleFlashSize: 15
    },

    flechette_cannon: {
      id: 'flechette_cannon',
      name: 'Flechette Cannon',
      shortName: 'FLECHETTE',
      roleLabel: 'Close Scatter · RMB',
      summary: 'Close ±11° 7-dart tungsten scatter cone (940 u/s). Shreds diving craft & bare hulls; light darts glance off thick steel.',
      category: 'shrapnel',
      damageType: 'kinetic',
      fireMode: 'projectile',
      mountSize: 'medium',
      centerlineMount: false,
      antiFighter: true,
      energyCost: 0,
      cooldown: 3.45,
      chargeTime: 0,
      burstCount: 1,
      pelletCount: 7,
      coneHalfRad: 11 * HB.Math.DEG_TO_RAD,
      projectileSpeed: 940,
      ignitionDelay: 0,
      projectileAccel: 0,
      maxProjectileSpeed: 940,
      inheritVelocityFactor: 0.2,
      range: 660,
      maxLifetime: 0.82,
      spreadRad: 0.032,
      damage: 24,
      shieldDamageMult: 0.80,
      hullDamageMult: 1.0,
      armorDamageMult: 1.0,
      splashRadius: 0,
      interceptable: false,
      recoilImpulse: 2200,
      impactImpulse: 1900,
      projectileRadius: 3.4,
      projectileLength: 22,
      color: '#fde68a',
      coreColor: '#ffffff',
      glowColor: 'rgba(253, 230, 138, 0.65)',
      trailStyle: 'shrapnel',
      muzzleFlashSize: 22
    },

    cloak_field: {
      id: 'cloak_field',
      name: 'Cloak Field',
      shortName: 'CLOAK FIELD',
      roleLabel: 'Stealth Ambush · RMB',
      navalRole: 'CLOAK FIELD',
      summary: 'Prow-hunter stealth cloak (6.5s max). Drops shields while recharging them silently, breaks locks & missiles; firing LMB after 1s stealth unleashes a +40% AMBUSH volley (0.65s shield snap-up; 1.5s if exposed).',
      category: 'cloak',
      damageType: 'energy',
      fireMode: 'cloak',
      mountSize: 'medium',
      prowHunterOnly: true,
      isCloak: true,
      zeroEnergy: true,
      energyCost: 0,
      cooldown: 13.0,
      chargeTime: 0,
      cloakDuration: 6.5,
      decloakShieldDelay: 1.5,
      cloakRevealRadius: 220,
      burstCount: 1,
      burstInterval: 0,
      projectileSpeed: 9999,
      range: 220,
      maxLifetime: 0,
      spreadRad: 0,
      damage: 0,
      shieldDamageMult: 1.0,
      hullDamageMult: 1.0,
      armorDamageMult: 1.0,
      splashRadius: 0,
      interceptable: false,
      recoilImpulse: 0,
      impactImpulse: 0,
      projectileRadius: 6,
      projectileLength: 0,
      color: '#a78bfa',
      coreColor: '#ede9fe',
      glowColor: 'rgba(167, 139, 250, 0.78)',
      trailStyle: 'cloak',
      muzzleFlashSize: 20
    },

    // =========================================================================
    // LARGE (L) CAPITAL ARSENAL (27pt CRUISERS & DREADNOUGHTS)
    // =========================================================================
    mass_driver: {
      id: 'mass_driver',
      name: 'Mass Driver',
      shortName: 'MASS DRIVER',
      roleLabel: 'Twin Capital Rail Salvo · LMB',
      navalRole: 'MASS DRIVER',
      summary: 'Twin-barrel 2450 u/s capital electromagnetic rail salvo (2 slugs/turret, 4 per broadside). Cracks heavy capital armor on impact.',
      category: 'railgun',
      damageType: 'kinetic',
      fireMode: 'projectile',
      mountSize: 'large',
      capitalSlot: 'primary',
      pierceShips: false,
      zeroEnergy: true,
      energyCost: 0,
      cooldown: 3.15,
      chargeTime: 0.16,
      burstCount: 2,
      burstInterval: 0.12,
      projectileSpeed: 2450,
      ignitionDelay: 0,
      projectileAccel: 0,
      maxProjectileSpeed: 2450,
      inheritVelocityFactor: 0.10,
      range: 3250,
      maxLifetime: 1.55,
      spreadRad: 0.032,
      damage: 168,
      shieldDamageMult: 0.80,
      hullDamageMult: 1.0,
      armorDamageMult: 1.0,
      splashRadius: 0,
      interceptable: false,
      recoilImpulse: 6600,
      impactImpulse: 15500,
      projectileRadius: 19,
      projectileLength: 188,
      color: '#ffe0a3',
      coreColor: '#ffffff',
      glowColor: 'rgba(255, 212, 130, 0.85)',
      trailStyle: 'rail',
      muzzleFlashSize: 84
    },

    photon_torpedo: {
      id: 'photon_torpedo',
      name: 'Photon Torpedo',
      shortName: 'PHOTON TORP',
      roleLabel: 'Heavy Torpedo · Twin Salvo · LMB',
      navalRole: 'PHOTON TORP',
      summary: 'Twin-tube direct-fire crimson antimatter heavy torpedoes (unguided, 2/turret, 4 per broadside, 280m blast). Massive shield & armor punch; counter with evasive maneuvering or CIWS.',
      category: 'torpedo',
      damageType: 'explosive',
      fireMode: 'projectile',
      mountSize: 'large',
      capitalSlot: 'primary',
      isSplashDetonator: true,
      proximityWarshipOnly: true,
      zeroEnergy: true,
      energyCost: 0,
      cooldown: 4.45,
      chargeTime: 0,
      burstCount: 2,
      burstInterval: 0.22,
      projectileSpeed: 980,
      ignitionDelay: 0,
      projectileAccel: 320,
      maxProjectileSpeed: 1180,
      inheritVelocityFactor: 0.16,
      homingTurnRate: 0,
      homingDelay: 0,
      swirlAmplitude: 0,
      swirlFrequency: 0,
      range: 3200,
      maxLifetime: 4.2,
      spreadRad: 0.036,
      damage: 114,
      shieldDamageMult: 1.0,
      hullDamageMult: 1.0,
      armorDamageMult: 1.0,
      splashRadius: 280,
      interceptable: true,
      interceptHp: 110,
      interceptRadius: 42,
      recoilImpulse: 4200,
      impactImpulse: 16500,
      projectileRadius: 44,
      projectileLength: 108,
      color: '#ff2438',
      coreColor: '#fff2f5',
      glowColor: 'rgba(255, 34, 58, 0.96)',
      trailStyle: 'photon_torpedo',
      muzzleFlashSize: 96
    },

    heavy_lance: {
      id: 'heavy_lance',
      name: 'Heavy Lance',
      shortName: 'HEAVY LANCE',
      roleLabel: 'Converging Capital Beam · LMB',
      navalRole: 'HEAVY LANCE',
      summary: '0.58s convergence telegraph → massive capital flash beam (2 converging beams per broadside). Crushes warships; nimble craft can slip the telegraph.',
      category: 'lance',
      damageType: 'energy',
      fireMode: 'flash_lance',
      mountSize: 'large',
      capitalSlot: 'primary',
      piercesMissiles: true,
      zeroEnergy: true,
      energyCost: 0,
      cooldown: 3.35,
      chargeTime: 0.58,
      burstCount: 1,
      burstInterval: 0,
      lanceTicks: 1,
      projectileSpeed: 9999,
      ignitionDelay: 0,
      projectileAccel: 0,
      maxProjectileSpeed: 9999,
      inheritVelocityFactor: 0,
      range: 3050,
      maxLifetime: 0,
      spreadRad: 0,
      damage: 188,
      shieldDamageMult: 1.0,
      hullDamageMult: 1.0,
      armorDamageMult: 1.0,
      splashRadius: 0,
      interceptable: false,
      lanceTrailDuration: 0.48,
      beamWidth: 56,
      recoilImpulse: 3400,
      impactImpulse: 6200,
      projectileRadius: 20,
      projectileLength: 0,
      color: '#56e8ff',
      coreColor: '#ffffff',
      glowColor: 'rgba(86, 232, 255, 0.92)',
      trailStyle: 'lance',
      muzzleFlashSize: 84
    },

    wild_weasel: {
      id: 'wild_weasel',
      name: 'Wild Weasel',
      shortName: 'WILD WEASEL',
      hiddenInPicker: true,
      roleLabel: 'Holo-Decoy Shuttle · RMB',
      navalRole: 'WILD WEASEL',
      summary: 'Legacy decoy shuttle.',
      category: 'decoy',
      damageType: 'energy',
      fireMode: 'decoy',
      mountSize: 'large',
      capitalSlot: 'secondary',
      isDecoy: true,
      zeroEnergy: true,
      energyCost: 0,
      cooldown: 8.60,
      chargeTime: 0,
      burstCount: 1,
      burstInterval: 0,
      projectileSpeed: 380,
      range: 2200,
      decoyDuration: 5.8,
      decoyHp: 260,
      decoySpeed: 380,
      decoyRadius: 76,
      decoyPullRadius: 2200,
      decoyRevealRadius: 2000,
      maxLifetime: 5.8,
      spreadRad: 0,
      damage: 0,
      shieldDamageMult: 1.0,
      hullDamageMult: 1.0,
      armorDamageMult: 1.0,
      splashRadius: 0,
      interceptable: false,
      recoilImpulse: 0,
      impactImpulse: 0,
      projectileRadius: 26,
      projectileLength: 0,
      color: '#38f2d8',
      coreColor: '#fff6cc',
      glowColor: 'rgba(56, 242, 216, 0.88)',
      trailStyle: 'decoy',
      muzzleFlashSize: 52
    },

    capital_ion: {
      id: 'capital_ion',
      name: 'Capital Ion Disruptor',
      shortName: 'CAP ION',
      roleLabel: 'Capital System Fry · RMB',
      navalRole: 'CAPITAL ION',
      summary: 'Heavy capital ion storm (chains to 2 nearby hulls). BLOCKED BY SHIELDS (auto-held if shield UP); fries exposed weapon mounts & disrupts systems for 5.8s.',
      category: 'ion',
      damageType: 'ion',
      fireMode: 'capital_ion',
      mountSize: 'large',
      capitalSlot: 'secondary',
      isIon: true,
      isCapitalIon: true,
      zeroEnergy: true,
      energyCost: 0,
      cooldown: 7.40,
      chargeTime: 0,
      burstCount: 1,
      burstInterval: 0,
      projectileSpeed: 9999,
      range: 2750,
      arcConeHalfAngle: 30 * HB.Math.DEG_TO_RAD,
      arcChainCount: 2,
      arcChainRange: 680,
      arcDuration: 0.42,
      disruptDuration: 5.8,
      ionDisableMountSec: 5.8,
      subsystemDamageMult: 3.2,
      maxLifetime: 0,
      spreadRad: 0,
      damage: 85,
      shieldDamageMult: 0.12,
      hullDamageMult: 0.55,
      armorDamageMult: 1.0,
      splashRadius: 0,
      interceptable: false,
      recoilImpulse: 2200,
      impactImpulse: 2600,
      projectileRadius: 20,
      projectileLength: 0,
      color: '#a855f7',
      coreColor: '#f3e8ff',
      glowColor: 'rgba(168, 85, 247, 0.90)',
      trailStyle: 'arc',
      muzzleFlashSize: 68
    },

    tractor_beam: {
      id: 'tractor_beam',
      name: 'Tractor Beam',
      shortName: 'TRACTOR',
      roleLabel: 'Capital Lock Beam · RMB',
      navalRole: 'TRACTOR BEAM',
      summary: 'Locks a 2450m capital tractor beam for 3.6s. Arrests enemy drift, prevents kiters/flankers from escaping your broadside, and drags them into firing range.',
      category: 'tractor',
      damageType: 'energy',
      fireMode: 'tractor',
      mountSize: 'large',
      capitalSlot: 'secondary',
      isTractor: true,
      zeroEnergy: true,
      energyCost: 0,
      cooldown: 8.50,
      chargeTime: 0,
      burstCount: 1,
      burstInterval: 0,
      projectileSpeed: 9999,
      range: 2450,
      tractorDuration: 3.6,
      tractorMaxRange: 2750,
      tractorHoldRange: 1380,
      tractorPullForce: 155000,
      tractorDamp: 3.6,
      tractorConeHalfAngle: 38 * HB.Math.DEG_TO_RAD,
      maxLifetime: 0,
      spreadRad: 0,
      damage: 0,
      shieldDamageMult: 1.0,
      hullDamageMult: 1.0,
      armorDamageMult: 1.0,
      splashRadius: 0,
      interceptable: false,
      recoilImpulse: 0,
      impactImpulse: 0,
      projectileRadius: 8,
      projectileLength: 0,
      color: '#34d399',
      coreColor: '#d1fae5',
      glowColor: 'rgba(52, 211, 153, 0.85)',
      trailStyle: 'tractor',
      muzzleFlashSize: 22
    },

    spinal_siege: {
      id: 'spinal_siege',
      name: 'Spinal Siege Cannon',
      shortName: 'SPINAL',
      roleLabel: 'Telegraphed Bow Beam · RMB',
      navalRole: 'SPINAL SIEGE',
      summary: 'Fixed-forward 1.2s bow siege cannon (locks turn rate to 25% while charging so foes can sidestep). Pierces 2 ships & vaporizes destructible asteroids.',
      category: 'beam',
      damageType: 'energy',
      fireMode: 'spinal_siege',
      mountSize: 'large',
      capitalSlot: 'secondary',
      isSpinalSiege: true,
      fixedForwardBow: true,
      spinalTurnLockMult: 0.25,
      zeroEnergy: true,
      energyCost: 0,
      cooldown: 11.50,
      chargeTime: 1.20,
      burstCount: 1,
      burstInterval: 0,
      projectileSpeed: 9999,
      range: 3400,
      maxLifetime: 0,
      spreadRad: 0,
      damage: 460,
      pierceMaxTargets: 1,
      pierceFalloff: 1.0,
      beamWidth: 68,
      lanceTrailDuration: 0.58,
      shieldBreakExtendSec: 2.0,
      shieldDamageMult: 1.0,
      hullDamageMult: 1.0,
      armorDamageMult: 1.0,
      splashRadius: 0,
      interceptable: false,
      recoilImpulse: 46000,
      impactImpulse: 38000,
      projectileRadius: 34,
      projectileLength: 0,
      color: '#ffd166',
      coreColor: '#ffffff',
      glowColor: 'rgba(255, 209, 102, 0.96)',
      trailStyle: 'spinal',
      muzzleFlashSize: 118
    },

    plasma_torpedo: {
      id: 'plasma_torpedo',
      name: 'Plasma Torpedo',
      shortName: 'PLASMA TORP',
      roleLabel: 'Decaying Homing Sun · RMB',
      navalRole: 'PLASMA TORPEDO',
      summary: 'Colossal SFB homing plasma sun (520 close-range dmg, 220 PD HP). Bleeds warhead energy over distance AND shrinks as enemy PD shoots it down.',
      category: 'torpedo',
      damageType: 'energy',
      fireMode: 'projectile',
      mountSize: 'large',
      capitalSlot: 'secondary',
      isPlasmaTorpedo: true,
      zeroEnergy: true,
      energyCost: 0,
      cooldown: 10.50,
      chargeTime: 0,
      burstCount: 1,
      burstInterval: 0,
      projectileSpeed: 375,
      ignitionDelay: 0,
      projectileAccel: 45,
      maxProjectileSpeed: 390,
      inheritVelocityFactor: 0.14,
      homingDelay: 0.12,
      homingTurnRate: 1.45,
      swirlAmplitude: 0.04,
      swirlFrequency: 2.4,
      range: 2750,
      maxLifetime: 7.4,
      plasmaDecayStartDist: 700,
      plasmaMinMult: 0.22,
      spreadRad: 0,
      damage: 520,
      shieldDamageMult: 1.0,
      hullDamageMult: 1.0,
      armorDamageMult: 1.0,
      splashRadius: 185,
      quadBurnDamage: 90,
      quadBurnDuration: 3.5,
      quadBurnColor: '#34f5c5',
      interceptable: true,
      interceptHp: 220,
      interceptRadius: 56,
      recoilImpulse: 8200,
      impactImpulse: 22000,
      projectileRadius: 58,
      projectileLength: 96,
      color: '#34f5c5',
      coreColor: '#f8fffc',
      glowColor: 'rgba(52, 245, 197, 0.94)',
      trailStyle: 'plasma_torpedo',
      muzzleFlashSize: 92
    },

    hellbore: {
      id: 'hellbore',
      name: 'Hellbore',
      shortName: 'HELLBORE',
      roleLabel: 'Enveloping Shield-Cracker · RMB',
      navalRole: 'HELLBORE',
      summary: 'Classic Hydran enveloping fusion bolt (285 dmg). Wraps all 4 shields and dumps 100% of its payload directly into the enemy’s WEAKEST or DOWN facing.',
      category: 'energy',
      damageType: 'energy',
      fireMode: 'projectile',
      mountSize: 'large',
      capitalSlot: 'secondary',
      isHellbore: true,
      zeroEnergy: true,
      energyCost: 0,
      cooldown: 8.60,
      chargeTime: 0,
      burstCount: 1,
      burstInterval: 0,
      projectileSpeed: 1080,
      ignitionDelay: 0,
      projectileAccel: 0,
      maxProjectileSpeed: 1080,
      inheritVelocityFactor: 0.12,
      range: 2900,
      maxLifetime: 2.85,
      spreadRad: 0.008,
      damage: 285,
      shieldDamageMult: 1.0,
      hullDamageMult: 1.0,
      armorDamageMult: 1.0,
      splashRadius: 0,
      interceptable: false,
      recoilImpulse: 9500,
      impactImpulse: 12000,
      projectileRadius: 24,
      projectileLength: 64,
      color: '#ff5266',
      coreColor: '#fff0b8',
      glowColor: 'rgba(255, 82, 102, 0.95)',
      trailStyle: 'hellbore',
      muzzleFlashSize: 82
    },

    ppd_pulsar: {
      id: 'ppd_pulsar',
      name: 'PPD Pulsar',
      shortName: 'PPD',
      roleLabel: '4-Wave Standoff Lock · RMB',
      navalRole: 'PPD PULSAR',
      summary: 'ISC Plasmatic Pulsar Device (650m–3400m hull clearance; <650m dead-zone). Locks on & fires 4 rhythmic shock-waves (90×4, 1.35× shields) that stall regen. Rush inside 650m or break LOS to cancel!',
      category: 'energy',
      damageType: 'energy',
      fireMode: 'ppd',
      mountSize: 'large',
      capitalSlot: 'secondary',
      isPpd: true,
      zeroEnergy: true,
      energyCost: 0,
      cooldown: 10.20,
      chargeTime: 0,
      burstCount: 4,
      burstInterval: 0.55,
      projectileSpeed: 9999,
      range: 3600,
      ppdMinRange: 650,
      ppdMaxRange: 3400,
      ppdBreakRange: 3750,
      ppdConeHalfAngle: 55 * HB.Math.DEG_TO_RAD,
      ppdPulseCount: 4,
      ppdPulseInterval: 0.55,
      ppdRegenStallSec: 1.4,
      maxLifetime: 0,
      spreadRad: 0,
      damage: 90,
      shieldDamageMult: 1.35,
      hullDamageMult: 0.75,
      armorDamageMult: 0.85,
      splashRadius: 0,
      interceptable: false,
      recoilImpulse: 4200,
      impactImpulse: 8800,
      projectileRadius: 26,
      projectileLength: 0,
      color: '#c084fc',
      coreColor: '#a5f3fc',
      glowColor: 'rgba(192, 132, 252, 0.92)',
      trailStyle: 'ppd',
      muzzleFlashSize: 74
    },

    macross_swarm: {
      id: 'macross_swarm',
      name: 'Missile Storm',
      shortName: 'MSL STORM',
      roleLabel: 'Capital Pincer Cruise · 32× 360° VLS · RMB',
      navalRole: 'MISSILE STORM',
      summary: '360° dorsal VLS deck ripping 32 oversized crimson-banded cruise missiles (12 dmg, 6 PD HP each) in two massive pincer curtains onto your [TAB] target. Wraps capital shields from any bearing!',
      category: 'mlrs',
      damageType: 'explosive',
      fireMode: 'projectile',
      mountSize: 'large',
      capitalSlot: 'secondary',
      isMacrossSwarm: true,
      vlsOmniLaunch: true,
      zeroEnergy: true,
      energyCost: 0,
      cooldown: 11.20,
      chargeTime: 0,
      burstCount: 32,
      burstInterval: 0.026,
      projectileSpeed: 360,
      ignitionDelay: 0.16,
      projectileAccel: 580,
      maxProjectileSpeed: 640,
      inheritVelocityFactor: 0.14,
      doglegDuration: 0.56,
      doglegAngleRad: 0.92,
      homingDelay: 0.22,
      homingTurnRate: 1.75,
      seekerBreakConeRad: 1.75, // ~100° off-nose overshoot break after 360° VLS turn-in
      seekerBreakGraceSec: 1.25,
      swirlAmplitude: 0.11,
      swirlFrequency: 4.6,
      range: 3200,
      maxLifetime: 6.4,
      spreadRad: 0.06,
      damage: 12,
      shieldDamageMult: 1.0,
      hullDamageMult: 1.0,
      armorDamageMult: 1.0,
      splashRadius: 28,
      interceptable: true,
      interceptHp: 6,
      interceptRadius: 18,
      recoilImpulse: 180,
      impactImpulse: 850,
      projectileRadius: 9.2,
      projectileLength: 38,
      color: '#ff5232',
      coreColor: '#ffe4d6',
      glowColor: 'rgba(255, 82, 50, 0.90)',
      trailStyle: 'macross',
      muzzleFlashSize: 34
    },

    interceptor_pods: {
      id: 'interceptor_pods',
      name: 'Interceptor Pods',
      shortName: 'INTERCEPT',
      roleLabel: 'Ordnance · 46° Lock · 25% Cap',
      navalRole: 'INTERCEPTOR PODS',
      summary: 'Widest 46° homing counter-missiles (680m, 4 salvos/bar). Launches 4 agile interceptors that chase down Pincer Cruise Missiles, Torpedoes & Fighters; light hull chip.',
      category: 'missile',
      damageType: 'explosive',
      fireMode: 'projectile',
      mountSize: 'medium',
      isSecondaryBank: true,
      isInterceptor: true,
      zeroEnergy: true,
      energyCost: 0,
      cooldown: 0.65,
      chargeTime: 0,
      burstCount: 4,
      burstInterval: 0.045,
      projectileSpeed: 420,
      ignitionDelay: 0,
      projectileAccel: 260,
      maxProjectileSpeed: 540,
      inheritVelocityFactor: 0.2,
      homingTurnRate: 4.4,
      homingDelay: 0.04,
      swirlAmplitude: 0.14,
      swirlFrequency: 9.5,
      range: 680,
      maxLifetime: 1.9,
      spreadRad: 0.18,
      damage: 11,
      antiOrdnanceDamage: 24,
      shieldDamageMult: 1.0,
      hullDamageMult: 1.0,
      armorDamageMult: 1.0,
      splashRadius: 24,
      interceptable: false,
      recoilImpulse: 180,
      impactImpulse: 420,
      projectileRadius: 3.4,
      projectileLength: 12,
      color: '#e0f2fe',
      coreColor: '#ffffff',
      glowColor: 'rgba(125, 211, 252, 0.85)',
      trailStyle: 'swarm',
      muzzleFlashSize: 14
    }
  };

  const WEAPON_ORDER = [
    // 7 Small Weapons (Fighters, Bombers, Warship PD & Corvette Wing Steady)
    'plasma_cannon',
    'energy_orb',
    'ballistic_stream',
    'shrapnel_cone',
    'dumbfire_rocket',
    'swarm_missile',
    'drift_mine',
    // 8 Medium LMB Main Weapons (3 Kinetic · 2 Ordnance · 1 Laser · 2 Plasma)
    'railgun',
    'twin_cannon',
    'airburst_howitzer',
    'siege_torpedo',
    'rocket_salvo',
    'particle_lance',
    'plasma_bolt',
    'plasma_jet',
    // 8 Medium RMB Tactical Playmakers (Cloak Field is Prow-Hunter exclusive: Corvette & Destroyer)
    'cloak_field',
    'mlrs_barrage',
    'flanker_missiles',
    'shield_disruptor',
    'breacher_pod',
    'siphon_tether',
    'mine_launcher',
    'flechette_cannon',
    // 5 Unified Secondary Capacitor Banks (Laser · Plasma · Explosive · Kinetic · Ordnance)
    'channeled_laser',
    'plasma_battery',
    'flak_cannon',
    'heavy_rotary',
    'interceptor_pods',
    // 11 Active Large (L) Capital Weapons (4 LMB Broadsides + 7 RMB Tactical Playmakers)
    'mass_driver',
    'photon_torpedo',
    'heavy_lance',
    'plasma_mortar',
    'spinal_siege',
    'plasma_torpedo',
    'hellbore',
    'ppd_pulsar',
    'macross_swarm',
    'capital_ion',
    'tractor_beam',
    // Legacy Compat (hidden)
    'ion_blaster',
    'gravity_vortex',
    'repulsor_cone',
    'wild_weasel',
    'multi_arc_cannon'
  ];

  // Physical turret traverse multipliers by weapon weight/role
  const WEAPON_TRAVERSE_MULT = {
    // Small Turret Weapons (fast anti-fighter / PD tracking)
    ballistic_stream: 1.18,
    shrapnel_cone: 1.18,
    plasma_cannon: 1.08,
    ion_blaster: 1.04,
    energy_orb: 0.96,
    dumbfire_rocket: 0.96,
    swarm_missile: 0.85,
    drift_mine: 0.85,
    // Medium Anti-Ship Weapons
    cloak_field: 1.0,
    flak_cannon: 1.05,
    interceptor_pods: 1.08,
    flechette_cannon: 1.05,
    plasma_battery: 0.96,
    plasma_bolt: 0.98,
    plasma_jet: 0.94,
    heavy_rotary: 0.92,
    channeled_laser: 0.90,
    siphon_tether: 0.92,
    shield_disruptor: 0.92,
    breacher_pod: 0.90,
    mine_launcher: 0.92,
    mlrs_barrage: 1.35,
    flanker_missiles: 1.35,
    rocket_salvo: 0.88,
    twin_cannon: 0.82,
    airburst_howitzer: 0.84,
    particle_lance: 0.82,
    railgun: 0.72,
    siege_torpedo: 0.72,
    // Large Capital Weapons
    mass_driver: 0.68,
    photon_torpedo: 0.74,
    heavy_lance: 0.76,
    plasma_mortar: 0.72,
    spinal_siege: 1.0,
    plasma_torpedo: 0.92,
    hellbore: 0.94,
    ppd_pulsar: 0.96,
    macross_swarm: 1.40,
    gravity_vortex: 0.86,
    repulsor_cone: 0.96,
    wild_weasel: 1.0,
    capital_ion: 0.94,
    tractor_beam: 0.96,
    // Legacy
    multi_arc_cannon: 0.96
  };

  // Universal Zero-EN Arsenal, Family Damage Profiles & Emergent Armor Law D / (D + Live AR):
  const WEAPON_NAVAL_PROFILES = {
    // --- 8 SMALL (S) WEAPONS (Caliber-tuned so Fighters dominate AR 0 craft & pin shields while Bombers crack heavy AR) ---
    plasma_cannon: {
      name: 'Light Plasma Cannon', shortName: 'LT PLASMA',
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      burstCount: 3, burstInterval: 0.065, cooldown: 1.08, damage: 8.5, projectileSpeed: 740,
      shieldDamageMult: 1.30, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: 'Shield-Breaker 3x Pulse', navalRole: 'LT PLASMA',
      summary: 'Steady 3-round plasma burst (1.3× vs shields, 740 u/s). Strips Corvette & Freighter shields and pins Frigate regen; glances off thick armor.'
    },
    energy_orb: {
      name: 'Plasma Orb', shortName: 'PLASMA ORB',
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      cooldown: 1.45, damage: 24, projectileSpeed: 290, splashRadius: 95,
      shieldDamageMult: 1.30, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: '95m Shield-Splash Orb', navalRole: 'PLASMA ORB',
      summary: 'PD-proof plasma sphere (1.3× vs shields, 290 u/s, 95m burst). Punishes slow Bombers, Freighters & clustered shields.'
    },
    ion_blaster: {
      name: 'Ion Blaster', shortName: 'ION BLAST',
      hiddenInPicker: true,
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      cooldown: 0.96, damage: 21, projectileSpeed: 700, range: 760, splashRadius: 24,
      isIon: true, shieldDamageMult: 0.12, hullDamageMult: 0.65, armorDamageMult: 1.0,
      disruptDuration: 2.4, subsystemDamageMult: 2.5,
      roleLabel: 'Ion Bolt · No-Shield', navalRole: 'ION BLASTER',
      summary: 'Electric-violet Ion bolt (760m). BLOCKED BY SHIELDS; slows Bombers & unshielded hulls (-35%) and rapidly fries exposed turrets & engines.'
    },
    ballistic_stream: {
      name: 'Autocannon', shortName: 'AUTOCANNON',
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      burstCount: 3, burstInterval: 0.048, magSize: 8, reloadTime: 0.95, cooldown: 0.36, damage: 6.6,
      projectileSpeed: 1260, maxProjectileSpeed: 1260, range: 760, maxLifetime: 0.74, spreadRad: 0.022,
      shieldDamageMult: 0.75, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: '3× Rapid Gunpod · Anti-Craft', navalRole: 'AUTOCANNON',
      summary: 'High-velocity 3-round ballistic gunpod (1260 u/s, 760m). Shreds Fighters, Bombers & missiles at mid-range; light rounds glance off warship plate.'
    },
    shrapnel_cone: {
      name: 'Shrapnel Cannon', shortName: 'SHRAPNEL',
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      cooldown: 1.90, damage: 8.8, pelletCount: 5, coneSpreadHalfAngle: 13 * HB.Math.DEG_TO_RAD, range: 340,
      color: '#f97316', coreColor: '#fed7aa', glowColor: 'rgba(249, 115, 22, 0.62)',
      shieldDamageMult: 0.75, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: '5-Shard Close Scatter', navalRole: 'SHRAPNEL CANNON',
      summary: 'Point-blank 5-shard canister blast (±13°, 340m). Tears up close-range Fighters & Bombers with jagged steel shrapnel; requires tight aim.'
    },
    dumbfire_rocket: {
      name: 'Assault Rockets', shortName: 'ASSAULT RKT',
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      burstCount: 4, burstInterval: 0.095, cooldown: 2.95, damage: 26,
      ignitionDelay: 0.22, projectileSpeed: 240, projectileAccel: 1850, maxProjectileSpeed: 980,
      inheritVelocityFactor: 0.45, splashRadius: 54, range: 1220,
      color: '#fbbf24', coreColor: '#fef9c3', glowColor: 'rgba(251, 191, 36, 0.78)',
      shieldDamageMult: 1.0, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: 'Dual Strike · 4× 2-Stage HE Pod', navalRole: 'ASSAULT ROCKETS',
      summary: '2-stage unguided 4-rocket pod (cold-drop → 980 u/s booster, 26 dmg + 54m HE splash). Hard to lead on Fighters, devastating on Bombers, Corvettes & straight passes.'
    },
    swarm_missile: {
      name: 'Interceptor Missiles', shortName: 'INTERCEPTOR',
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      burstCount: 4, burstInterval: 0.065, cooldown: 3.35, damage: 7.5, projectileSpeed: 260, homingTurnRate: 1.95, splashRadius: 22,
      color: '#38bdf8', coreColor: '#ffffff', glowColor: 'rgba(56, 189, 248, 0.76)',
      shieldDamageMult: 1.0, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: 'Anti-Fighter · 4× Agile Homing', navalRole: 'INTERCEPTOR',
      summary: '4 agile ice-cyan homing micro-missiles. Hunts evasive Fighters & Bombers cleanly; tiny warheads glance off heavy warship armor.'
    },
    drift_mine: {
      name: 'Drift Mines', shortName: 'DRIFT MINE',
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      cooldown: 2.40, damage: 52, splashRadius: 115, impactImpulse: 18000, maxActiveMines: 3,
      shieldDamageMult: 1.0, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: '115m Naval Sea-Mine', navalRole: 'NAVAL MINE',
      summary: 'Floating fighter sea-mine (max 3, 52 dmg, 115m blast + knockback). Punishes close pursuers & convoy lanes.'
    },

    // --- 8 MEDIUM (M) LMB MAIN WEAPONS ---
    railgun: {
      name: 'Railgun', shortName: 'RAILGUN',
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      cooldown: 3.68, chargeTime: 0.22, damage: 102, projectileSpeed: 1320, range: 1150, pierceShips: false,
      shieldDamageMult: 0.80, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: 'Standoff Sniper · LMB', navalRole: 'RAILGUN',
      summary: 'Charged 1320 u/s electromagnetic hyper-slug (high armor pen, 0.8× vs shields). Precision standoff armor-cracker.'
    },
    plasma_jet: {
      name: 'Plasma Torch', shortName: 'PLASMA TORCH',
      roleLabel: 'Close Burn Stream · LMB', navalRole: 'PLASMA TORCH',
      quadBurnColor: '#2be4c8',
      summary: 'Close-range emerald plasma stream (1.3× vs shields) with 3.2s scorch burn DoT. Melts close shields & delays quadrant recovery.'
    },
    siege_torpedo: {
      name: 'Thermite Torpedo', shortName: 'THERMITE',
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      cooldown: 5.00, damage: 60, quadBurnDamage: 54, quadBurnDuration: 4.5, quadBurnColor: '#ff7a2b',
      splashRadius: 108, homingTurnRate: 1.18, projectileSpeed: 265, maxProjectileSpeed: 455, range: 980, interceptHp: 62,
      shieldDamageMult: 1.0, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: 'Homing DoT · LMB', navalRole: 'THERMITE TORPEDO',
      summary: 'Armored homing warhead (62 HP — screen with MLRS!). Breaching blast + 4.5s thermite burn delaying that quadrant\'s shield recovery.'
    },
    particle_lance: {
      name: 'Pulse Laser', shortName: 'PULSE LASER',
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      cooldown: 3.05, chargeTime: 0.22, damage: 24, lanceTicks: 4, lanceBurstInterval: 0.14, range: 860,
      lanceTrailDuration: 0.18, beamWidth: 7.4,
      shieldDamageMult: 1.0, hullDamageMult: 1.0, armorDamageMult: 1.0, shieldBreakExtendSec: 0,
      roleLabel: 'Instant Hitscan · LMB', navalRole: 'PULSE LASER',
      summary: 'Instant 0.6s focusing laser pulsing 4 rapid hits. Catches agile Corvettes & slices missiles; steady beam precision.'
    },

    // --- 7 MEDIUM (M) RMB TACTICAL PLAYMAKERS ---
    mlrs_barrage: {
      name: 'MLRS Barrage', shortName: 'MLRS',
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      fixedPodLaunch: false,
      burstCount: 8, burstInterval: 0.075, cooldown: 5.40, damage: 15.5, range: 1100, interceptHp: 11,
      projectileSpeed: 275, ignitionDelay: 0.18, homingDelay: 0.24, homingTurnRate: 2.25,
      swirlAmplitude: 0.28, swirlFrequency: 4.8,
      spreadRad: 0.045, launchFanHalfRad: 0.34, inheritVelocityFactor: 0.12,
      splashRadius: 36,
      shieldDamageMult: 1.0, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: 'PD Saturation · RMB', navalRole: 'MLRS BARRAGE',
      summary: '8-missile tactical corridor salvo (11 HP each). Soaks enemy Flak/PD so Thermite Torpedoes & Bombers punch through.'
    },
    siphon_tether: {
      name: 'Ion Beam', shortName: 'ION BEAM',
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      cooldown: 0.35, range: 620, damagePerSec: 28, beamMaxDuration: 3.0, beamCoolRate: 1.25,
      isIon: true, shieldDamageMult: 0.20, hullDamageMult: 0.55, armorDamageMult: 1.0,
      disruptDuration: 2.0, subsystemDamageMult: 2.4,
      roleLabel: 'System Fry · RMB', navalRole: 'ION BEAM',
      summary: 'Continuous electric-violet Ion beam (0.2× shield chip & pins regen; full turret & engine fry once enemy shield drops).'
    },

    // --- 4 UNIFIED SECONDARY CAPACITOR BANKS (2x2 Matrix: Anti-Strike CIWS/PD vs Anti-Warship Support × Tap/Continuous) ---
    plasma_battery: {
      name: 'Plasma Battery', shortName: 'PLASMA BAT',
      weaponSystem: 'Plasma',
      isSecondaryBank: true,
      preserveDamageMults: true,
      traverseMult: 0.85,
      pdConeDeg: 22,
      secCapMode: 'tap',
      secCapCost: 20,
      secCapCadence: 0.55,
      secCapTicks: 5,
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      burstCount: 2, burstInterval: 0.08, cooldown: 0.85, damage: 22, projectileSpeed: 960, range: 840,
      shieldDamageMult: 1.40, hullDamageMult: 0.85, armorDamageMult: 1.0,
      roleLabel: 'Anti-Shield · 1.4× Shd · 20% Cap', navalRole: 'PLASMA BATTERY',
      summary: 'Long-range twin plasma salvo (840u, 1.4× shields / 0.85× hull, 5 taps/bar). Strips & pins warship shields; moderate turret slew.'
    },
    heavy_rotary: {
      name: 'Heavy Autocannon', shortName: 'HVY AUTO',
      weaponSystem: 'Ballistic',
      isSecondaryBank: true,
      preserveDamageMults: true,
      traverseMult: 1.80,
      pdConeDeg: 34,
      secCapMode: 'continuous',
      secCapDrainPerSec: 38,
      secCapTicks: 0,
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      magSize: 28, reloadTime: 2.20, cooldown: 0.14, minCooldown: 0.095, damage: 13, projectileSpeed: 1450, range: 720,
      shieldDamageMult: 0.60, hullDamageMult: 1.50, armorDamageMult: 1.0,
      roleLabel: 'Anti-Fighter CIWS · 1.8× Slew · 1.5× Hull', navalRole: 'HEAVY AUTOCANNON',
      summary: 'Multi-barrel warship CIWS gatling (1450 u/s, 1.8× turret slew, 1.5× hull / 0.6× shields). Sweeps Fighters, Bombers & missiles; tiny slugs glance off heavy armor.'
    },
    channeled_laser: {
      name: 'Cutting Laser', shortName: 'CUT LASER',
      weaponSystem: 'Laser',
      isSecondaryBank: true,
      preserveDamageMults: true,
      traverseMult: 0.70,
      pdConeDeg: 14,
      secCapMode: 'continuous',
      secCapIgniteCost: 8,
      secCapDrainPerSec: 32,
      secCapTicks: 0,
      damageType: 'energy',
      color: '#5ce1ff', coreColor: '#ffffff', glowColor: 'rgba(92, 225, 255, 0.72)',
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      cooldown: 0.25, damagePerSec: 40, range: 700,
      beamMaxDuration: 6.5, beamCoolRate: 1.35, beamRampUpSec: 2.6, beamDecaySec: 2.0,
      beamRampMin: 0.70, beamRampMax: 1.70,
      beamArmorDMin: 16, beamArmorDMax: 56,
      shieldDamageMult: 0.90, hullDamageMult: 1.15, armorDamageMult: 1.0,
      roleLabel: 'Anti-Armor · 0.7× Slew · Ramp AP', navalRole: 'CUTTING LASER',
      summary: 'Deliberate surgical beam (0.7× slew, ~2.9s burn). Slices ordnance in its line and ramps 0.7×→1.7× + armor-piercing (16→56) on big hulls.'
    },
    flak_cannon: {
      name: 'Flak Curtain', shortName: 'FLAK',
      weaponSystem: 'Ordnance',
      isSecondaryBank: true,
      hiddenInPicker: true,
      preserveDamageMults: true,
      traverseMult: 1.35,
      pdConeDeg: 26,
      secCapMode: 'tap',
      secCapCost: 25,
      secCapCadence: 0.78,
      secCapTicks: 4,
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      magSize: 4, reloadTime: 2.10, cooldown: 0.78, damage: 42, antiOrdnanceDamage: 64, splashRadius: 118, range: 740,
      projectileSpeed: 680, maxProjectileSpeed: 680,
      shieldDamageMult: 0.70, hullDamageMult: 1.35, armorDamageMult: 1.0,
      roleLabel: 'Retired · Legacy Flak', navalRole: 'FLAK CURTAIN',
      summary: 'Retired legacy airburst cannon (superseded by Heavy Autocannon & Interceptor Pods).'
    },
    interceptor_pods: {
      name: 'Interceptor Pods', shortName: 'INTERCEPT',
      weaponSystem: 'Ordnance',
      isSecondaryBank: true,
      preserveDamageMults: true,
      isInterceptor: true,
      traverseMult: 1.40,
      pdConeDeg: 46,
      secCapMode: 'tap',
      secCapCost: 25,
      secCapCadence: 0.65,
      secCapTicks: 4,
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      burstCount: 4, burstInterval: 0.045, cooldown: 0.65, damage: 14, antiOrdnanceDamage: 32,
      projectileSpeed: 460, maxProjectileSpeed: 580, projectileAccel: 280, homingTurnRate: 4.8,
      range: 700, splashRadius: 24,
      shieldDamageMult: 0.65, hullDamageMult: 1.35, armorDamageMult: 1.0,
      roleLabel: 'Anti-Ordnance · 46° Lock · 1.35× Hull', navalRole: 'INTERCEPTOR PODS',
      summary: 'Wide 46° homing counter-missiles (1.4× slew, 1.35× hull / 0.65× shields, 4 salvos/bar). Chases Bombers & Torpedoes; light warheads glance off capital steel.'
    },

    // --- LARGE (L) CAPITAL OVERRIDES (27pt Cruiser Scale) ---
    mass_driver: {
      name: 'Heavy Railgun', shortName: 'HVY RAIL',
      navalRole: 'HEAVY RAILGUN',
      roleLabel: 'Twin Capital Rail Salvo · LMB',
      summary: 'Twin-barrel 2450 u/s capital electromagnetic rail salvo (0.8× vs shields, 4 slugs per broadside). Punches straight through capital armor & hulls.'
    },
    heavy_lance: {
      name: 'Heavy Laser', shortName: 'HEAVY LASER',
      navalRole: 'HEAVY LASER',
      roleLabel: 'Converging Capital Beam · LMB',
      summary: '0.58s convergence telegraph → massive capital flash laser (2 converging beams per broadside). Crushes warships; nimble craft can slip the telegraph.'
    },
    capital_ion: {
      name: 'Heavy Ion Array', shortName: 'ION ARRAY',
      navalRole: 'HEAVY ION',
      roleLabel: 'Capital System Fry · RMB'
    },
    spinal_siege: {
      name: 'Spinal Siege Beam', shortName: 'SPINAL',
      navalRole: 'SPINAL SIEGE'
    },
    plasma_mortar: {
      name: 'Plasma Mortar', shortName: 'MORTAR',
      mountSize: 'large',
      capitalSlot: 'primary',
      proximityWarshipOnly: true,
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      cooldown: 4.10, damage: 64, burstCount: 2, burstInterval: 0.16, spreadRad: 0.062,
      projectileSpeed: 1180, maxProjectileSpeed: 1180,
      projectileRadius: 34, projectileLength: 74, muzzleFlashSize: 78,
      range: 3300, maxLifetime: 3.1,
      splashRadius: 295, proximityTriggerRadius: 135,
      burnDuration: 3.2, burnRadius: 290, burnDps: 22,
      shieldDamageMult: 1.30, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: 'Twin Capital Siege Barrage · LMB', navalRole: 'PLASMA MORTAR',
      summary: 'Twin capital plasma shells (1.3× vs shields, 4 per broadside) leaving 290m burning plasma clouds (22 DPS for 3.2s) that punish line ships.'
    },
    repulsor_cone: {
      name: 'Repulsor Wave', shortName: 'REPULSOR',
      hiddenInPicker: true,
      mountSize: 'large',
      capitalSlot: 'secondary',
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      cooldown: 5.60, range: 1900, damage: 68, impactImpulse: 56000, angularKick: 2.9,
      muzzleFlashSize: 72,
      shieldDamageMult: 1.0, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: 'Capital Force Push · RMB', navalRole: 'REPULSOR',
      summary: 'Legacy shockwave emitter.'
    },
    gravity_vortex: {
      name: 'Gravity Vortex', shortName: 'VORTEX',
      hiddenInPicker: true,
      mountSize: 'large',
      capitalSlot: 'secondary',
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      cooldown: 7.00, range: 2950, damage: 45, damagePerSec: 45,
      vortexRadius: 520, vortexDuration: 3.8, vortexPullForce: 96000,
      muzzleFlashSize: 72,
      shieldDamageMult: 1.0, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: 'Capital Gravity Well · RMB', navalRole: 'GRAVITY WELL',
      summary: 'Legacy gravity well launcher.'
    },
    multi_arc_cannon: {
      name: 'Chain Arc', shortName: 'CHAIN ARC',
      hiddenInPicker: true,
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      cooldown: 2.20, range: 560, damage: 28, chainCount: 4,
      isIon: true, shieldDamageMult: 0.12, hullDamageMult: 0.55, armorDamageMult: 1.0,
      disruptDuration: 3.2, subsystemDamageMult: 2.4,
      roleLabel: 'Legacy Ion', navalRole: 'CHAIN ION',
      summary: 'Legacy chain Ion emitter.'
    }
  };

  // Unified 7-Family Visual & Mechanical Registry (Pick -> HUD -> Projectile -> Impact)
  const WEAPON_FAMILIES = {
    plasma: { id: 'plasma', label: 'PLASMA', color: '#2be4c8', trait: '1.3× SHIELDS' },
    laser: { id: 'laser', label: 'LASER', color: '#5ce1ff', trait: 'INSTANT BEAM' },
    ion: { id: 'ion', label: 'ION', color: '#a855f7', trait: 'NO-SHD · FRY' },
    railgun: { id: 'railgun', label: 'RAILGUN', color: '#bae6fd', trait: 'PIERCE · 0.8× SHD' },
    ballistic: { id: 'ballistic', label: 'BALLISTIC', color: '#ffb84d', trait: 'FAST · 0.75× SHD' },
    ordnance: { id: 'ordnance', label: 'ORDNANCE', color: '#ff6438', trait: 'PAYLOAD / BLAST' },
    exotic: { id: 'exotic', label: 'EXOTIC', color: '#ff4d8d', trait: 'SIGNATURE' }
  };

  const PLASMA_FAMILY_IDS = new Set([
    'plasma_cannon',
    'energy_orb',
    'plasma_bolt',
    'plasma_jet',
    'plasma_battery',
    'plasma_mortar',
    'plasma_torpedo'
  ]);
  const LASER_FAMILY_IDS = new Set(['particle_lance', 'channeled_laser', 'heavy_lance']);
  const ION_FAMILY_IDS = new Set(['ion_blaster', 'siphon_tether', 'capital_ion', 'multi_arc_cannon']);
  const RAIL_FAMILY_IDS = new Set(['railgun', 'mass_driver']);
  const BALLISTIC_FAMILY_IDS = new Set([
    'ballistic_stream',
    'shrapnel_cone',
    'heavy_rotary',
    'flechette_cannon',
    'twin_cannon'
  ]);
  const EXOTIC_FAMILY_IDS = new Set([
    'photon_torpedo',
    'hellbore',
    'ppd_pulsar',
    'shield_disruptor',
    'spinal_siege',
    'tractor_beam',
    'cloak_field',
    'wild_weasel',
    'repulsor_cone',
    'gravity_vortex'
  ]);

  Object.keys(WEAPONS).forEach((wId) => {
    const w = WEAPONS[wId];
    w.traverseMult = WEAPON_TRAVERSE_MULT[wId] !== undefined ? WEAPON_TRAVERSE_MULT[wId] : 1.0;
    const prof = WEAPON_NAVAL_PROFILES[wId];
    if (prof) {
      Object.assign(w, prof);
    }
    if (typeof w.name === 'string') {
      w.name = w.name.replace(/^MK-[IVX]+\s+/i, '');
    }
    w.zeroEnergy = true;
    w.energyCost = 0;
    if (w.energyPerSec !== undefined) w.energyPerSec = 0;
    if (w.mountSize === 'large' && (w.proximityTriggerRadius || 0) > 0) {
      w.proximityWarshipOnly = true;
    }

    // Assign unified weapon family + consistent palette & damage rules
    let famId = 'ordnance';
    if (PLASMA_FAMILY_IDS.has(wId)) famId = 'plasma';
    else if (LASER_FAMILY_IDS.has(wId)) famId = 'laser';
    else if (ION_FAMILY_IDS.has(wId) || w.isIon) famId = 'ion';
    else if (RAIL_FAMILY_IDS.has(wId)) famId = 'railgun';
    else if (BALLISTIC_FAMILY_IDS.has(wId)) famId = 'ballistic';
    else if (EXOTIC_FAMILY_IDS.has(wId)) famId = 'exotic';

    const fam = WEAPON_FAMILIES[famId];
    w.weaponFamily = famId;
    w.familyLabel = fam.label;
    w.familyColor = famId === 'exotic' ? w.color || fam.color : fam.color;

    if (famId === 'plasma') {
      if (wId !== 'plasma_torpedo') {
        w.color = '#2be4c8';
        w.coreColor = '#ecfffb';
        w.glowColor = 'rgba(43, 228, 200, 0.72)';
      }
      if (!w.preserveDamageMults && !w.isIon && !w.isShieldDisruptor && !w.isBreacher && !w.isPpd) {
        w.shieldDamageMult = 1.30;
        w.hullDamageMult = 1.0;
        w.armorDamageMult = 1.0;
      }
    } else if (famId === 'laser') {
      w.color = '#5ce1ff';
      w.coreColor = '#ffffff';
      w.glowColor = 'rgba(92, 225, 255, 0.78)';
      if (!w.preserveDamageMults) {
        w.shieldDamageMult = 1.0;
        w.hullDamageMult = 1.0;
        w.armorDamageMult = 1.0;
      }
    } else if (famId === 'ion') {
      w.color = '#a855f7';
      w.coreColor = '#f3e8ff';
      w.glowColor = 'rgba(168, 85, 247, 0.82)';
    } else if (famId === 'railgun') {
      w.color = wId === 'mass_driver' ? '#dbeafe' : '#bae6fd';
      w.coreColor = '#ffffff';
      w.glowColor = 'rgba(147, 197, 253, 0.86)';
      if (!w.preserveDamageMults) {
        w.shieldDamageMult = 0.80;
        w.hullDamageMult = 1.0;
        w.armorDamageMult = 1.0;
      }
    } else if (famId === 'ballistic') {
      if (!w.preserveDamageMults && !w.isIon && !w.isShieldDisruptor && !w.isBreacher && !w.isPpd) {
        w.shieldDamageMult = wId === 'twin_cannon' ? 0.85 : wId === 'ballistic_stream' || wId === 'shrapnel_cone' ? 0.75 : 0.80;
        w.hullDamageMult = 1.0;
        w.armorDamageMult = 1.0;
      }
    } else if (!w.preserveDamageMults && !w.isIon && !w.isShieldDisruptor && !w.isBreacher && !w.isPpd) {
      w.shieldDamageMult = 1.0;
      w.hullDamageMult = 1.0;
      w.armorDamageMult = 1.0;
    }
    // Clear anti-fighter tracking tag: S-class weapons, Secondary Banks, and Flechette Cannon track nimble craft
    w.antiFighter = w.mountSize === 'small' || Boolean(w.isSecondaryBank) || wId === 'flechette_cannon';
  });

  /**
   * Streamlined 14-Weapon Core Set (2 weapons per Mouse Button × Size Class).
   * All other weapon definitions remain intact in WEAPONS (see WEAPON_VAULT.md) and are
   * hidden from pickers until promoted back one by one.
   */
  const CORE_ACTIVE_WEAPON_IDS = new Set([
    // Small (2 LMB Direct Guns + 2 RMB Strike Ordnance)
    'ballistic_stream',
    'shrapnel_cone',
    'dumbfire_rocket',
    'swarm_missile',
    // Medium (2 LMB Primary + 2 Warship RMB + 2 Bomber Strike RMB + 2 MMB Secondary Bank)
    'plasma_bolt',
    'railgun',
    'flanker_missiles',
    'rocket_salvo',
    'siphon_tether',
    'heavy_rotary',
    'plasma_battery',
    // Large (2 LMB Broadside + 2 RMB Capital Special)
    'photon_torpedo',
    'mass_driver',
    'spinal_siege',
    'macross_swarm'
  ]);

  Object.keys(WEAPONS).forEach((wId) => {
    WEAPONS[wId].hiddenInPicker = !CORE_ACTIVE_WEAPON_IDS.has(wId);
  });

  const SECONDARY_BANK_IDS = [
    'heavy_rotary',
    'plasma_battery'
  ];

  // PD-capable weapons prioritized by AUTO turrets against incoming Missiles, Torpedoes & Mines
  const PD_WEAPON_IDS = new Set([
    'ballistic_stream',
    'shrapnel_cone',
    'heavy_rotary'
  ]);

  function getWeapon(weaponId) {
    return WEAPONS[weaponId] || WEAPONS.ballistic_stream;
  }

  /** Sanitize any legacy/vaulted weapon ID (e.g. from saved localStorage) into an active Core weapon for its slot */
  function sanitizeWeaponForSlot(weaponId, mountSize, group, hullId) {
    const w = WEAPONS[weaponId];
    const isBomberHull = hullId === 'bomber_mk1';
    const hullRestrictionOk =
      !w ||
      ((!w.bomberOnly || isBomberHull) && (!w.warshipOnly || !isBomberHull));
    if (w && !w.hiddenInPicker && hullRestrictionOk && (!mountSize || w.mountSize === mountSize)) {
      if (group === 'secondary_bank' && SECONDARY_BANK_IDS.indexOf(weaponId) === -1) {
        // Fall through to MMB mapping below
      } else {
        return weaponId;
      }
    }
    if (group === 'secondary_bank') {
      if (weaponId === 'channeled_laser' || weaponId === 'plasma_battery') return 'plasma_battery';
      return 'heavy_rotary';
    }
    const sz = mountSize || (w && w.mountSize) || 'small';
    if (sz === 'small') {
      if (group === 'secondary' || weaponId === 'drift_mine' || weaponId === 'swarm_missile') {
        return weaponId === 'dumbfire_rocket' ? 'dumbfire_rocket' : 'swarm_missile';
      }
      if (weaponId === 'shrapnel_cone') return 'shrapnel_cone';
      return 'ballistic_stream';
    }
    if (sz === 'large') {
      if (group === 'secondary') {
        if (weaponId === 'plasma_torpedo' || weaponId === 'macross_swarm') return 'macross_swarm';
        return 'spinal_siege';
      }
      if (weaponId === 'mass_driver' || weaponId === 'heavy_lance') return 'mass_driver';
      return 'photon_torpedo';
    }
    // Medium
    if (group === 'secondary') {
      if (weaponId === 'siphon_tether' || weaponId === 'shield_disruptor' || weaponId === 'cloak_field') {
        return 'siphon_tether';
      }
      return isBomberHull ? 'rocket_salvo' : 'flanker_missiles';
    }
    if (weaponId === 'plasma_bolt' || weaponId === 'plasma_jet' || weaponId === 'particle_lance') {
      return 'plasma_bolt';
    }
    return 'railgun';
  }

  function getWeaponList() {
    return WEAPON_ORDER.map((id) => WEAPONS[id]).filter((w) => w && !w.hiddenInPicker);
  }

  function getWeaponsForMountSize(mountSize) {
    const size = mountSize || 'small';
    return WEAPON_ORDER.map((id) => WEAPONS[id]).filter((w) => w && w.mountSize === size && !w.hiddenInPicker);
  }

  function getSecondaryBankWeapons() {
    return SECONDARY_BANK_IDS.map((id) => WEAPONS[id]).filter((w) => w && !w.hiddenInPicker);
  }

  function isPDWeapon(weaponId) {
    return PD_WEAPON_IDS.has(weaponId);
  }

  HB.Data = HB.Data || {};
  HB.Data.WEAPONS = WEAPONS;
  HB.Data.WEAPON_ORDER = WEAPON_ORDER;
  HB.Data.WEAPON_FAMILIES = WEAPON_FAMILIES;
  HB.Data.CORE_ACTIVE_WEAPON_IDS = CORE_ACTIVE_WEAPON_IDS;
  HB.Data.SECONDARY_BANK_IDS = SECONDARY_BANK_IDS;
  HB.Data.getWeapon = getWeapon;
  HB.Data.sanitizeWeaponForSlot = sanitizeWeaponForSlot;
  HB.Data.getWeaponList = getWeaponList;
  HB.Data.getWeaponsForMountSize = getWeaponsForMountSize;
  HB.Data.getSecondaryBankWeapons = getSecondaryBankWeapons;
  HB.Data.isPDWeapon = isPDWeapon;
})(window);
