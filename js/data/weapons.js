(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  /**
   * Modular Weapon Registry (Data-Driven).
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

      projectileRadius: 4.5,
      projectileLength: 18,
      color: '#5ce1ff',
      coreColor: '#e8fbff',
      glowColor: 'rgba(76, 201, 240, 0.48)',
      trailStyle: 'plasma',
      muzzleFlashSize: 10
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

      projectileRadius: 15,
      projectileLength: 30,
      color: '#2be4ff',
      coreColor: '#f0feff',
      glowColor: 'rgba(43, 228, 255, 0.58)',
      trailStyle: 'orb',
      muzzleFlashSize: 15
    },

    ballistic_stream: {
      id: 'ballistic_stream',
      name: 'MK-I Autocannon',
      shortName: 'AUTOCANNON',
      roleLabel: 'Rapid Kinetic PD',
      summary: 'High-ROF kinetic tracer stream. Shreds exposed hull and sweeps Swarm Missiles mid-flight.',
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

      projectileRadius: 2.8,
      projectileLength: 16,
      color: '#ffb84d',
      coreColor: '#fff9e0',
      glowColor: 'rgba(255, 184, 77, 0.52)',
      trailStyle: 'ballistic',
      muzzleFlashSize: 8
    },

    shrapnel_cone: {
      id: 'shrapnel_cone',
      name: 'MK-I Shrapnel Cone',
      shortName: 'SHRAPNEL',
      roleLabel: 'Warship PD · Scatter',
      summary: 'Warship close-range 7-pellet scatter gun & point-defense turret (±19°, 340m). Corvette & Frigate PD mounts only.',
      category: 'shrapnel',
      damageType: 'kinetic',
      fireMode: 'projectile',
      mountSize: 'small',
      excludeFromFighters: true,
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
      name: 'MK-I Salvo Rockets',
      shortName: 'ROCKETS',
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

      projectileRadius: 6.5,
      projectileLength: 21,
      color: '#ff6438',
      coreColor: '#fff4c2',
      glowColor: 'rgba(255, 108, 48, 0.56)',
      trailStyle: 'rocket',
      muzzleFlashSize: 14
    },

    swarm_missile: {
      id: 'swarm_missile',
      name: 'MK-I Swarm Missiles',
      shortName: 'SWARM',
      roleLabel: '4x Swirling Flock',
      summary: '4 Robotech micro-missiles fan wide to wrap around Front Shields into bare hull. Shootable mid-flight.',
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

      projectileRadius: 4.2,
      projectileLength: 13,
      color: '#ff9f43',
      coreColor: '#fff6dd',
      glowColor: 'rgba(255, 159, 67, 0.52)',
      trailStyle: 'swarm',
      muzzleFlashSize: 10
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

      projectileRadius: 11,
      projectileLength: 22,
      color: '#ff7b38',
      coreColor: '#ffe8b6',
      glowColor: 'rgba(255, 123, 56, 0.55)',
      trailStyle: 'mine',
      muzzleFlashSize: 9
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
      summary: 'Proximity-airburst shell (56m trigger, 90m shrapnel cloud). Shreds bare hulls and wipes Swarm Missiles, MLRS & Mines.',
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
      name: 'MK-II Heavy Rotary',
      shortName: 'ROTARY',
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

      projectileRadius: 4.8,
      projectileLength: 19,
      color: '#3b82f6',
      coreColor: '#dbeafe',
      glowColor: 'rgba(59, 130, 246, 0.62)',
      trailStyle: 'plasma',
      muzzleFlashSize: 13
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
      summary: 'Close-range dual naval barrels (560m) firing twin heavy brass AP shells (56x2). Brutal close armor punch.',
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
      summary: 'Naval timed-fuse shell (920m) detonating at cursor distance into a 96m heavy tungsten ring (54x2). Catches dodgers & cracks flank plate.',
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
      name: 'Rocket Salvo',
      shortName: 'ROCKET SALVO',
      roleLabel: '6x Unguided Wave · LMB',
      summary: 'Fast unguided 6-rocket corridor salvo (840m, 45x6). Too fast for PD; shreds shields & broadsides when led cleanly.',
      category: 'ordnance',
      damageType: 'explosive',
      fireMode: 'projectile',
      mountSize: 'medium',
      centerlineMount: false,
      fixedPodLaunch: true,
      energyCost: 0,
      cooldown: 3.30,
      chargeTime: 0,
      burstCount: 6,
      burstInterval: 0.055,
      projectileSpeed: 720,
      ignitionDelay: 0.08,
      projectileAccel: 980,
      maxProjectileSpeed: 920,
      inheritVelocityFactor: 0.18,
      range: 840,
      maxLifetime: 1.45,
      spreadRad: 0.012,
      launchFanHalfRad: 0.038,
      damage: 45,
      shieldDamageMult: 1.0,
      hullDamageMult: 1.0,
      armorDamageMult: 1.0,
      splashRadius: 36,
      interceptable: false,
      recoilImpulse: 620,
      impactImpulse: 2400,
      projectileRadius: 4.6,
      projectileLength: 20,
      color: '#fb923c',
      coreColor: '#fff5e0',
      glowColor: 'rgba(251, 146, 60, 0.65)',
      trailStyle: 'rocket',
      muzzleFlashSize: 16
    },

    plasma_bolt: {
      id: 'plasma_bolt',
      name: 'Plasma Bolt',
      shortName: 'PLASMA BOLT',
      roleLabel: 'Fast Tempo Bolt · LMB',
      summary: 'Snappy 1.85s cycling manual plasma bolt (860m, 59 dmg). Agile mid-range maneuver gun with zero charge delay.',
      category: 'energy',
      damageType: 'energy',
      fireMode: 'projectile',
      mountSize: 'medium',
      centerlineMount: false,
      energyCost: 0,
      cooldown: 1.85,
      chargeTime: 0,
      burstCount: 1,
      projectileSpeed: 940,
      ignitionDelay: 0,
      projectileAccel: 0,
      maxProjectileSpeed: 940,
      inheritVelocityFactor: 0.18,
      range: 860,
      maxLifetime: 1.15,
      spreadRad: 0.012,
      damage: 59,
      shieldDamageMult: 1.0,
      hullDamageMult: 1.0,
      armorDamageMult: 1.0,
      splashRadius: 0,
      interceptable: false,
      recoilImpulse: 1200,
      impactImpulse: 2800,
      projectileRadius: 5.8,
      projectileLength: 30,
      color: '#38bdf8',
      coreColor: '#f0f9ff',
      glowColor: 'rgba(56, 189, 248, 0.72)',
      trailStyle: 'plasma_bolt',
      muzzleFlashSize: 18
    },

    plasma_jet: {
      id: 'plasma_jet',
      name: 'Plasma Jet',
      shortName: 'PLASMA JET',
      roleLabel: 'Close Thermal Stream · LMB',
      summary: 'Roaring close-range plasma stream (680m, 30x4 + 48 scorch DoT over 3.2s). Melts close shields, bites armor & delays quadrant recovery.',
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
      name: 'Flanker Missiles',
      shortName: 'FLANKERS',
      roleLabel: 'Curved Dogleg · RMB',
      summary: '3 armored missiles curving wide left/right in dogleg arcs before snapping inward into the enemy flank (980m, 30x3, 8 HP). Bypasses Fore shields.',
      category: 'mlrs',
      damageType: 'explosive',
      fireMode: 'projectile',
      mountSize: 'medium',
      centerlineMount: false,
      fixedPodLaunch: true,
      isSplashDetonator: true,
      energyCost: 0,
      cooldown: 5.2,
      chargeTime: 0,
      burstCount: 3,
      burstInterval: 0.12,
      projectileSpeed: 310,
      ignitionDelay: 0.14,
      projectileAccel: 460,
      maxProjectileSpeed: 540,
      inheritVelocityFactor: 0.12,
      range: 980,
      maxLifetime: 4.4,
      spreadRad: 0.02,
      doglegDuration: 0.60,
      doglegAngleRad: 1.02, // ~58 deg wide hook
      homingDelay: 0.14,
      homingTurnRate: 4.4,
      swirlAmplitude: 0.06,
      swirlFrequency: 4.0,
      damage: 30,
      shieldDamageMult: 1.0,
      hullDamageMult: 1.0,
      armorDamageMult: 1.0,
      splashRadius: 40,
      interceptable: true,
      interceptHp: 8,
      interceptRadius: 14,
      recoilImpulse: 500,
      impactImpulse: 3200,
      projectileRadius: 4.8,
      projectileLength: 20,
      color: '#facc15',
      coreColor: '#fef9c3',
      glowColor: 'rgba(250, 204, 21, 0.72)',
      trailStyle: 'flanker',
      muzzleFlashSize: 16
    },

    shield_disruptor: {
      id: 'shield_disruptor',
      name: 'Shield Disruptor',
      shortName: 'SHIELD DISRUPT',
      roleLabel: 'Shield Stripper · RMB',
      summary: 'Resonant phase pulse (840m) tuned to collapse a standing shield quadrant (66 shd dmg). Minimal effect on bare hull.',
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
      summary: '3 shaped-charge breaching rounds (780m, 22x3) that peel bare armor plating 2.4x faster, dropping Live AR to 0 for all guns.',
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
      summary: 'Projects 2 armored proximity sea-mines (620m, 74 dmg, 112m blast, 14 HP, max 4 active). Seals asteroid lanes & punishes chasers.',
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
      summary: 'Close ±11° tungsten dart cone (660m, 20x7, 1.5x vs craft). Shreds diving Bombers, agile Corvettes & close shields; bounces off thick steel.',
      category: 'shrapnel',
      damageType: 'kinetic',
      fireMode: 'projectile',
      mountSize: 'medium',
      centerlineMount: false,
      antiFighter: true,
      antiSmallDamageMult: 1.50,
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
      damage: 20,
      shieldDamageMult: 1.0,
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
      summary: 'Prow-hunter stealth cloak (6.5s max, 13s CD). Drops shields while recharging them silently, breaks locks & missiles; firing LMB after 1s stealth unleashes a +40% AMBUSH volley (0.65s shield snap-up; 1.5s if exposed by ECM/hits).',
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
      roleLabel: 'Capital Rail Slug · LMB',
      navalRole: 'MASS DRIVER',
      summary: 'Charged 1750 u/s capital tungsten slug (1420m, 415 dmg, 93% pen vs Cruiser AR). Pierces hulls at standoff range.',
      category: 'railgun',
      damageType: 'kinetic',
      fireMode: 'projectile',
      mountSize: 'large',
      capitalSlot: 'primary',
      pierceShips: true,
      zeroEnergy: true,
      energyCost: 0,
      cooldown: 3.05,
      chargeTime: 0.16,
      burstCount: 1,
      burstInterval: 0,
      projectileSpeed: 1750,
      ignitionDelay: 0,
      projectileAccel: 0,
      maxProjectileSpeed: 1750,
      inheritVelocityFactor: 0.10,
      range: 1420,
      maxLifetime: 1.35,
      spreadRad: 0.002,
      damage: 415,
      shieldDamageMult: 1.0,
      hullDamageMult: 1.0,
      armorDamageMult: 1.0,
      splashRadius: 0,
      interceptable: false,
      recoilImpulse: 6200,
      impactImpulse: 14500,
      projectileRadius: 6.8,
      projectileLength: 68,
      color: '#ffe0a3',
      coreColor: '#ffffff',
      glowColor: 'rgba(255, 212, 130, 0.78)',
      trailStyle: 'rail',
      muzzleFlashSize: 32
    },

    photon_torpedo: {
      id: 'photon_torpedo',
      name: 'Photon Torpedo',
      shortName: 'PHOTON TORP',
      roleLabel: 'Overload Torpedo · LMB',
      navalRole: 'PHOTON TORP',
      summary: 'Heavy armored luminous capital torpedo (1240m, 305 dmg, 122m blast, 165 HP). Punches through PD; counter with ECM Jammer, Cloak, or combined Flak/PD.',
      category: 'torpedo',
      damageType: 'explosive',
      fireMode: 'projectile',
      mountSize: 'large',
      capitalSlot: 'primary',
      isSplashDetonator: true,
      zeroEnergy: true,
      energyCost: 0,
      cooldown: 4.35,
      chargeTime: 0,
      burstCount: 1,
      burstInterval: 0,
      projectileSpeed: 295,
      ignitionDelay: 0.20,
      projectileAccel: 420,
      maxProjectileSpeed: 505,
      inheritVelocityFactor: 0.18,
      homingTurnRate: 1.12,
      homingDelay: 0.22,
      swirlAmplitude: 0,
      swirlFrequency: 0,
      range: 1240,
      maxLifetime: 4.6,
      spreadRad: 0.012,
      damage: 305,
      shieldDamageMult: 1.0,
      hullDamageMult: 1.0,
      armorDamageMult: 1.0,
      splashRadius: 122,
      interceptable: true,
      interceptHp: 165,
      interceptRadius: 24,
      recoilImpulse: 3800,
      impactImpulse: 16000,
      projectileRadius: 15,
      projectileLength: 35,
      color: '#ff9b26',
      coreColor: '#fffbe6',
      glowColor: 'rgba(255, 166, 48, 0.88)',
      trailStyle: 'torpedo',
      muzzleFlashSize: 30
    },

    heavy_lance: {
      id: 'heavy_lance',
      name: 'Heavy Lance',
      shortName: 'HEAVY LANCE',
      roleLabel: 'Capital Flash Beam · LMB',
      navalRole: 'HEAVY LANCE',
      summary: '0.24s convergence -> instant 1220m capital flash beam (232 dmg). Never misses, punishes exposed broadsides & slices ordnance.',
      category: 'lance',
      damageType: 'energy',
      fireMode: 'flash_lance',
      mountSize: 'large',
      capitalSlot: 'primary',
      piercesMissiles: true,
      zeroEnergy: true,
      energyCost: 0,
      cooldown: 3.45,
      chargeTime: 0.24,
      burstCount: 1,
      burstInterval: 0,
      lanceTicks: 1,
      projectileSpeed: 9999,
      ignitionDelay: 0,
      projectileAccel: 0,
      maxProjectileSpeed: 9999,
      inheritVelocityFactor: 0,
      range: 1220,
      maxLifetime: 0,
      spreadRad: 0,
      damage: 232,
      shieldDamageMult: 1.0,
      hullDamageMult: 1.0,
      armorDamageMult: 1.0,
      splashRadius: 0,
      interceptable: false,
      lanceTrailDuration: 0.34,
      beamWidth: 16.5,
      recoilImpulse: 3100,
      impactImpulse: 5400,
      projectileRadius: 8.5,
      projectileLength: 0,
      color: '#56e8ff',
      coreColor: '#ffffff',
      glowColor: 'rgba(86, 232, 255, 0.86)',
      trailStyle: 'lance',
      muzzleFlashSize: 32
    },

    ecm_jammer: {
      id: 'ecm_jammer',
      name: 'ECM Jammer',
      shortName: 'ECM PULSE',
      roleLabel: 'Sensor Scramble · RMB',
      navalRole: 'ECM JAMMER',
      summary: '860m capital electronic warfare pulse (3.4s). Breaks missile locks, exposes Cloaked ships, and scrambles hostile fire-control.',
      category: 'ecm',
      damageType: 'energy',
      fireMode: 'ecm',
      mountSize: 'large',
      capitalSlot: 'secondary',
      isEcm: true,
      zeroEnergy: true,
      energyCost: 0,
      cooldown: 9.50,
      chargeTime: 0,
      burstCount: 1,
      burstInterval: 0,
      projectileSpeed: 9999,
      range: 860,
      ecmRadius: 860,
      ecmDuration: 3.4,
      maxLifetime: 0,
      spreadRad: 0,
      damage: 0,
      shieldDamageMult: 1.0,
      hullDamageMult: 1.0,
      armorDamageMult: 1.0,
      splashRadius: 860,
      interceptable: false,
      recoilImpulse: 0,
      impactImpulse: 0,
      projectileRadius: 8,
      projectileLength: 0,
      color: '#38bdf8',
      coreColor: '#e0f2fe',
      glowColor: 'rgba(56, 189, 248, 0.78)',
      trailStyle: 'ecm',
      muzzleFlashSize: 26
    }
  };

  const WEAPON_ORDER = [
    // 8 Small Weapons (Fighters, Bombers, Warship PD & Corvette Wing Steady)
    'plasma_cannon',
    'energy_orb',
    'ion_blaster',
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
    // 3 Medium STEADY + 1 Medium AUTO PD
    'plasma_battery',
    'heavy_rotary',
    'channeled_laser',
    'flak_cannon',
    // 7 Large (L) Capital Weapons (4 LMB Direct Knockout + 3 RMB Tactical Playmakers)
    'mass_driver',
    'photon_torpedo',
    'heavy_lance',
    'plasma_mortar',
    'gravity_vortex',
    'repulsor_cone',
    'ecm_jammer',
    // Legacy Compat (hidden)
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
    mlrs_barrage: 0.86,
    flanker_missiles: 0.86,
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
    gravity_vortex: 0.86,
    repulsor_cone: 0.96,
    ecm_jammer: 1.0,
    // Legacy
    multi_arc_cannon: 0.96
  };

  // Universal Zero-EN Arsenal, Pure 1.0x Shield Damage & Emergent Armor Law D / (D + Live AR):
  const WEAPON_NAVAL_PROFILES = {
    // --- 8 SMALL (S) WEAPONS ---
    plasma_cannon: {
      name: 'Plasma Cannon', shortName: 'PLASMA',
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      burstCount: 3, burstInterval: 0.065, cooldown: 1.12, damage: 7.5, projectileSpeed: 680,
      shieldDamageMult: 1.0, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: 'Steady 3x Pulse', navalRole: 'STEADY PULSE',
      summary: 'Steady 3-round plasma burst (~20 DPS, 680 u/s). Wears down shields smoothly while orbiting; light bolts glance off thick armor.'
    },
    energy_orb: {
      name: 'Light Plasma Orb', shortName: 'ORB',
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      cooldown: 1.55, damage: 28, projectileSpeed: 290, splashRadius: 95,
      shieldDamageMult: 1.0, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: '95m Fighter Orb', navalRole: 'LIGHT ORB',
      summary: 'Glowing fighter plasma sphere (290 u/s, 95m burst). Punishes slow hulls and splashes wide across shields.'
    },
    ion_blaster: {
      name: 'Ion Blaster', shortName: 'ION BLAST',
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      cooldown: 0.96, damage: 21, projectileSpeed: 700, range: 760, splashRadius: 24,
      isIon: true, shieldDamageMult: 0.12, hullDamageMult: 0.85, armorDamageMult: 1.0,
      disruptDuration: 2.4, subsystemDamageMult: 2.5,
      roleLabel: 'Ion Bolt · No-Shield', navalRole: 'ION BLASTER',
      summary: 'Electric-violet Ion bolt (760m). BLOCKED BY SHIELDS; on unshielded ships slows turns/turrets (-35%) and rapidly cripples exposed mounts.'
    },
    ballistic_stream: {
      name: 'PD Autocannon', shortName: 'PD AUTO',
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      magSize: 10, reloadTime: 1.20, cooldown: 0.145, damage: 4.6, projectileSpeed: 860, range: 720, spreadRad: 0.024,
      antiSmallDamageMult: 1.72,
      shieldDamageMult: 1.0, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: 'Fast PD · Close-In', navalRole: 'PD AUTOCANNON',
      summary: 'High-velocity 10rd CIWS autocannon (720m, 1.72x vs craft). Shreds missiles, Fighters & Bombers; light close-in chip vs armored warships.'
    },
    shrapnel_cone: {
      name: 'Shrapnel Cone', shortName: 'SHRAPNEL',
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      cooldown: 1.85, damage: 6.2, pelletCount: 7, range: 340,
      antiSmallDamageMult: 1.75,
      shieldDamageMult: 1.0, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: 'Close Anti-Fighter PD', navalRole: 'CLOSE PD',
      summary: 'Point-blank 7-pellet canister blast (340m, 1.75x vs craft). Obliterates diving Fighters & Bombers; light close-in chip vs warships.'
    },
    dumbfire_rocket: {
      name: 'Salvo Rockets', shortName: 'ROCKETS',
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      burstCount: 2, burstInterval: 0.14, cooldown: 2.75, damage: 32, projectileSpeed: 460, splashRadius: 40,
      shieldDamageMult: 1.0, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: 'Fast Assault Rockets', navalRole: 'ASSAULT ROCKETS',
      summary: 'Fast unguided twin rockets (460 u/s). High single-hit punch cracks Corvette & lightened Frigate armor.'
    },
    swarm_missile: {
      name: 'Swarm Missiles', shortName: 'SWARM',
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      burstCount: 4, burstInterval: 0.065, cooldown: 4.85, damage: 9.5, projectileSpeed: 245, homingTurnRate: 2.35, splashRadius: 22,
      shieldDamageMult: 1.0, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: '4x Agile Homing', navalRole: 'SWARM MISSILES',
      summary: '4 tight-turning homing micro-missiles. Chases evasive Fighters and saturates enemy PD turrets.'
    },
    drift_mine: {
      name: 'Drift Mines', shortName: 'DRIFT MINE',
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      cooldown: 2.40, damage: 68, splashRadius: 115, impactImpulse: 18000, maxActiveMines: 3,
      shieldDamageMult: 1.0, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: '115m Naval Sea-Mine', navalRole: 'NAVAL MINE',
      summary: 'Floating fighter sea-mine (max 3, 68 dmg, 115m blast + knockback). Punishes close pursuers.'
    },

    // --- 8 MEDIUM (M) LMB MAIN WEAPONS ---
    railgun: {
      name: 'Railgun', shortName: 'RAILGUN',
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      cooldown: 3.85, chargeTime: 0.22, damage: 102, projectileSpeed: 1320, range: 1150, pierceShips: true,
      shieldDamageMult: 1.0, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: 'Standoff Sniper · LMB', navalRole: 'RAILGUN',
      summary: 'Charged 1320 u/s tungsten hyper-slug (1150m, 102 dmg, 87% pen vs Frigate AR). Precision standoff armor-cracker.'
    },
    siege_torpedo: {
      name: 'Thermite Torpedo', shortName: 'THERMITE TORP',
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      cooldown: 5.00, damage: 60, quadBurnDamage: 54, quadBurnDuration: 4.5, quadBurnColor: '#ff7a2b',
      splashRadius: 108, homingTurnRate: 1.18, projectileSpeed: 265, maxProjectileSpeed: 455, range: 980, interceptHp: 62,
      shieldDamageMult: 1.0, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: 'Homing DoT · LMB', navalRole: 'THERMITE TORPEDO',
      summary: 'Armored homing warhead (980m, 62 HP — screen with MLRS!). 60 breaching hit + 54 thermite burn over 4.5s delaying that quadrant\'s shield recovery.'
    },
    particle_lance: {
      name: 'Burst Laser', shortName: 'BURST LASER',
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      cooldown: 3.05, chargeTime: 0.22, damage: 24, lanceTicks: 4, lanceBurstInterval: 0.14, range: 860,
      lanceTrailDuration: 0.18, beamWidth: 7.4,
      shieldDamageMult: 1.0, hullDamageMult: 1.0, armorDamageMult: 1.0, shieldBreakExtendSec: 0,
      roleLabel: 'Instant Hitscan · LMB', navalRole: 'BURST LASER',
      summary: 'Instant 0.6s focusing laser pulsing 4 rapid hits (860m, 24x4). Catches agile Corvettes & slices missiles; light ticks ablate heavy plate steadily.'
    },

    // --- 7 MEDIUM (M) RMB TACTICAL PLAYMAKERS ---
    mlrs_barrage: {
      name: 'MLRS Barrage', shortName: 'MLRS',
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      fixedPodLaunch: true,
      burstCount: 8, burstInterval: 0.075, cooldown: 5.40, damage: 15.5, range: 1100, interceptHp: 11,
      projectileSpeed: 275, ignitionDelay: 0.18, homingDelay: 0.24, homingTurnRate: 2.25,
      swirlAmplitude: 0.28, swirlFrequency: 4.8,
      spreadRad: 0.045, launchFanHalfRad: 0.34, inheritVelocityFactor: 0.12,
      splashRadius: 36,
      shieldDamageMult: 1.0, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: 'PD Saturation · RMB', navalRole: 'MLRS BARRAGE',
      summary: '8-missile tactical corridor salvo (1100m, 15.5x8). Soaks enemy Flak/PD so Thermite Torpedoes & Bombers punch through.'
    },
    siphon_tether: {
      name: 'Ion Beam', shortName: 'ION BEAM',
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      cooldown: 0.35, range: 620, damagePerSec: 28, beamMaxDuration: 3.0, beamCoolRate: 1.25,
      isIon: true, shieldDamageMult: 0.12, hullDamageMult: 0.55, armorDamageMult: 1.0,
      disruptDuration: 2.0, subsystemDamageMult: 2.4,
      roleLabel: 'System Fry · RMB', navalRole: 'ION BEAM',
      summary: 'Continuous electric-violet Ion beam (620m, 28 DPS). BLOCKED BY SHIELDS (auto-held if shield UP); cripples exposed turrets & engines.'
    },

    // --- 3 MEDIUM (M) STEADY + 1 MEDIUM (M) AUTO PD ---
    plasma_battery: {
      name: 'Plasma Battery', shortName: 'PLASMA BAT',
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      burstCount: 2, burstInterval: 0.09, cooldown: 0.94, damage: 16, projectileSpeed: 760, range: 850,
      shieldDamageMult: 1.0, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: 'Steady Mid-Range', navalRole: 'STEADY PLASMA',
      summary: 'Arc-locked twin plasma repeater (~34 DPS, 850m). Reliable steady shield timer while orbiting; bounces off fresh battleship armor.'
    },
    heavy_rotary: {
      name: 'Heavy Rotary', shortName: 'ROTARY',
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      magSize: 28, reloadTime: 2.30, cooldown: 0.24, minCooldown: 0.14, damage: 7.2, range: 630,
      shieldDamageMult: 1.0, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: 'Steady Close Brawler', navalRole: 'HEAVY ROTARY',
      summary: 'Close-range spooling rotary belt (~51 DPS, 630m). High close-range shield shred; tiny shells glance off fresh heavy steel.'
    },
    channeled_laser: {
      name: 'Cutting Beam', shortName: 'CUTTER',
      damageType: 'kinetic',
      color: '#ff9238', coreColor: '#fff6d6', glowColor: 'rgba(255, 132, 46, 0.62)',
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      cooldown: 0.25, damagePerSec: 30, range: 700,
      beamMaxDuration: 6.5, beamCoolRate: 1.35, beamRampUpSec: 3.0, beamDecaySec: 2.0,
      beamRampMin: 0.70, beamRampMax: 1.65,
      beamArmorDMin: 15, beamArmorDMax: 52,
      shieldDamageMult: 1.0, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: 'Steady Ramping Beam', navalRole: 'CUTTING BEAM',
      summary: 'Arc-locked thermal cutting beam (700m, 30→50 DPS). Ramps up to 1.65x while held on target, decaying slowly over 2s when arc breaks.'
    },
    flak_cannon: {
      name: 'Flak Curtain', shortName: 'FLAK',
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      magSize: 4, reloadTime: 2.10, cooldown: 0.56, damage: 15, splashRadius: 135, range: 960,
      antiSmallDamageMult: 1.75,
      shieldDamageMult: 1.0, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: '135m Anti-Air Curtain', navalRole: 'FLAK CURTAIN',
      summary: 'Long-range 135m airburst curtain (4rd clip, 1.75x vs craft). Shreds incoming missiles & fighters; chips close-in shields & exposed hulls.'
    },

    // --- LARGE (L) CAPITAL OVERRIDES (27pt Cruiser Scale) ---
    plasma_mortar: {
      name: 'Plasma Mortar', shortName: 'MORTAR',
      mountSize: 'large',
      capitalSlot: 'primary',
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      cooldown: 3.65, damage: 195, projectileSpeed: 585, maxProjectileSpeed: 585,
      range: 1180, maxLifetime: 2.3,
      splashRadius: 168, proximityTriggerRadius: 68,
      burnDuration: 3.5, burnRadius: 168, burnDps: 40,
      shieldDamageMult: 1.0, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: 'Capital Area Cloud · LMB', navalRole: 'PLASMA MORTAR',
      summary: 'Capital mortar shell (1180m, 195 dmg) leaving a 168m burning plasma cloud (40 DPS for 3.5s).'
    },
    repulsor_cone: {
      name: 'Repulsor Wave', shortName: 'REPULSOR',
      mountSize: 'large',
      capitalSlot: 'secondary',
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      cooldown: 5.80, range: 540, damage: 44, impactImpulse: 48000, angularKick: 2.6,
      shieldDamageMult: 1.0, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: 'Capital Force Push · RMB', navalRole: 'REPULSOR',
      summary: 'Capital shockwave cone (540m) that shoves flankers off-angle & sweeps ordnance backward.'
    },
    gravity_vortex: {
      name: 'Gravity Vortex', shortName: 'VORTEX',
      mountSize: 'large',
      capitalSlot: 'secondary',
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      cooldown: 7.20, range: 1020, damage: 30, damagePerSec: 30,
      vortexRadius: 195, vortexDuration: 3.5, vortexPullForce: 88000,
      shieldDamageMult: 1.0, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: 'Capital Gravity Well · RMB', navalRole: 'GRAVITY WELL',
      summary: 'Capital 195m gravity singularity (3.5s) that pins ships in your broadside and traps missiles.'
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
    if (!w.isIon && !w.isShieldDisruptor && !w.isBreacher) {
      w.shieldDamageMult = 1.0;
      w.hullDamageMult = 1.0;
      w.armorDamageMult = 1.0;
    }
    // Clear anti-fighter tracking tag: S-class weapons, Flak Curtain, and Flechette Cannon track nimble craft
    w.antiFighter = w.mountSize === 'small' || wId === 'flak_cannon' || wId === 'flechette_cannon';
  });

  // PD-capable weapons prioritized by AUTO turrets against incoming Missiles, Torpedoes & Mines
  const PD_WEAPON_IDS = new Set([
    'ballistic_stream',
    'shrapnel_cone',
    'plasma_cannon',
    'flak_cannon'
  ]);

  function getWeapon(weaponId) {
    return WEAPONS[weaponId] || WEAPONS.plasma_cannon;
  }

  function getWeaponList() {
    return WEAPON_ORDER.map((id) => WEAPONS[id]).filter((w) => w && !w.hiddenInPicker);
  }

  function getWeaponsForMountSize(mountSize) {
    const size = mountSize || 'small';
    return WEAPON_ORDER.map((id) => WEAPONS[id]).filter((w) => w && w.mountSize === size && !w.hiddenInPicker);
  }

  function isPDWeapon(weaponId) {
    return PD_WEAPON_IDS.has(weaponId);
  }

  HB.Data = HB.Data || {};
  HB.Data.WEAPONS = WEAPONS;
  HB.Data.WEAPON_ORDER = WEAPON_ORDER;
  HB.Data.getWeapon = getWeapon;
  HB.Data.getWeaponList = getWeaponList;
  HB.Data.getWeaponsForMountSize = getWeaponsForMountSize;
  HB.Data.isPDWeapon = isPDWeapon;
})(window);
