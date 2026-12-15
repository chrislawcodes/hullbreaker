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
    }
  };

  const WEAPON_ORDER = [
    // 8 Small Weapons (2 Shield + 1 Ion + 5 Kinetic/Explosive)
    'plasma_cannon',
    'energy_orb',
    'ion_blaster',
    'ballistic_stream',
    'shrapnel_cone',
    'dumbfire_rocket',
    'swarm_missile',
    'drift_mine',
    // 13 Medium Warship Weapons (7 Shield/Ion/Control + 6 Armor/Flak/Ordnance)
    'plasma_battery',
    'particle_lance',
    'plasma_mortar',
    'siphon_tether',
    'multi_arc_cannon',
    'repulsor_cone',
    'gravity_vortex',
    'channeled_laser',
    'railgun',
    'heavy_rotary',
    'flak_cannon',
    'siege_torpedo',
    'mlrs_barrage'
  ];

  // Physical turret traverse multipliers by weapon weight/role (multiplies turret mount base turnRate):
  // - Small (S) mounts track Fighters, Bombers & Missiles cleanly (~260°-320°/s)
  // - Medium (M) mounts are deliberate anti-ship naval batteries (~35°-52°/s) — too slow to track slashing fighters!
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
    // Medium Anti-Ship Weapons (deliberate naval traverse; Flak creates 135m curtains rather than fast tracking)
    flak_cannon: 1.05,
    plasma_battery: 0.96,
    multi_arc_cannon: 0.96,
    repulsor_cone: 0.96,
    heavy_rotary: 0.92,
    channeled_laser: 0.90,
    siphon_tether: 0.92,
    mlrs_barrage: 0.86,
    gravity_vortex: 0.86,
    railgun: 0.72,
    particle_lance: 0.72,
    siege_torpedo: 0.70,
    plasma_mortar: 0.72
  };

  // SFB Overhaul — Universal Zero-EN Arsenal, Pure 1.0x Shield Damage & Emergent Armor Law:
  // - ALL weapons cost 0 energy.
  // - Pure 1.0x vs Shields on ALL non-Ion weapons (no Energy/Kinetic color multipliers!).
  // - Armor penetration is 100% emergent from single-hit damage D vs. Live Armor Rating AR: pen = D / (D + LiveAR).
  //   Tiny rapid steady guns (5.5-13 dmg) naturally wear down shields (~8-12s) while glancing off thick bare armor;
  //   massive LMB Knockout slugs/beams/torpedoes (62-145 dmg) crack armor open!
  // - Ion (Electric Blue): BLOCKED BY SHIELDS (0.12x shield, auto-held on RMB with chirp when target facing shield is UP);
  //   cripples exposed ships (-35% turn/traverse & 2.4x mount/engine disable).
  const WEAPON_NAVAL_PROFILES = {
    // --- 8 SMALL (S) WEAPONS ---
    plasma_cannon: {
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      burstCount: 3, burstInterval: 0.065, cooldown: 1.08, damage: 5.5, projectileSpeed: 680,
      shieldDamageMult: 1.0, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: 'Steady 3x Pulse', navalRole: 'STEADY PULSE',
      summary: 'Steady 3-round plasma burst (680 u/s). Wears down shields smoothly while orbiting; light bolts glance off thick armor.'
    },
    energy_orb: {
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      cooldown: 1.55, damage: 28, projectileSpeed: 290, splashRadius: 95,
      shieldDamageMult: 1.0, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: '95m Heavy Orb', navalRole: 'PLASMA ORB',
      summary: 'Heavy glowing plasma sphere (290 u/s, 95m burst). Punishes slow warships and splashes wide across quadrant shields.'
    },
    ion_blaster: {
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      cooldown: 1.15, damage: 14, projectileSpeed: 640, range: 740, splashRadius: 24,
      isIon: true, shieldDamageMult: 0.12, hullDamageMult: 0.55, armorDamageMult: 1.0,
      disruptDuration: 2.2, subsystemDamageMult: 2.4,
      roleLabel: 'Ion Bolt · No-Shield', navalRole: 'ION BLASTER',
      summary: 'Heavy electric-blue Ion bolt (740m). BLOCKED BY SHIELDS; on unshielded ships slows turns/turrets (-35%) and rapidly cripples exposed mounts.'
    },
    ballistic_stream: {
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      magSize: 8, reloadTime: 1.40, cooldown: 0.14, damage: 6, projectileSpeed: 800,
      shieldDamageMult: 1.0, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: 'Fast PD · Anti-Fighter', navalRole: 'PD / AUTOCANNON',
      summary: 'High-velocity 8rd autocannon (800 u/s). Top CIWS missile sniper & fighter gun; light 6-dmg rounds glance off fresh heavy armor.'
    },
    shrapnel_cone: {
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      cooldown: 1.85, damage: 6.5, pelletCount: 7, range: 330,
      shieldDamageMult: 1.0, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: 'Close Anti-Fighter Cone', navalRole: 'CLOSE PD / SWATTER',
      summary: 'Point-blank 7-pellet canister blast (330m). Obliterates diving Fighters/Bombers & exposed internals; bounces off fresh Capital armor.'
    },
    dumbfire_rocket: {
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      burstCount: 2, burstInterval: 0.14, cooldown: 2.75, damage: 32, projectileSpeed: 460, splashRadius: 40,
      shieldDamageMult: 1.0, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: 'Fast Assault Rockets', navalRole: 'ASSAULT ROCKETS',
      summary: 'Fast unguided twin rockets (460 u/s, hard for PD to intercept). High single-hit punch cracks Corvette & lightened Frigate armor.'
    },
    swarm_missile: {
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      burstCount: 4, burstInterval: 0.065, cooldown: 4.40, damage: 11, projectileSpeed: 245, homingTurnRate: 2.35, splashRadius: 22,
      shieldDamageMult: 1.0, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: '4x Agile Homing', navalRole: 'ANTI-FIGHTER SWARM',
      summary: '4 tight-turning homing micro-missiles. Chases evasive Fighters and saturates enemy PD turrets.'
    },
    drift_mine: {
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      cooldown: 2.40, damage: 68, splashRadius: 115, impactImpulse: 18000, maxActiveMines: 3,
      shieldDamageMult: 1.0, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: '115m Naval Sea-Mine', navalRole: 'NAVAL MINE',
      summary: 'Heavy floating sea-mine (max 3, 68 dmg, 115m blast + knockback). Punches cleanly through Frigate armor when enemies cross your trap.'
    },

    // --- 13 MEDIUM (M) WARSHIP WEAPONS ---
    plasma_battery: {
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      burstCount: 2, burstInterval: 0.09, cooldown: 1.15, damage: 13, projectileSpeed: 760, range: 1020,
      shieldDamageMult: 1.0, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: 'Steady Mid-Range Battery', navalRole: 'STEADY PLASMA',
      summary: 'Arc-locked twin plasma repeater (1020m). Reliable steady shield timer (~9-11s) while orbiting; bounces off fresh battleship armor.'
    },
    particle_lance: {
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      cooldown: 3.60, chargeTime: 0.40, damage: 92, range: 1420,
      shieldDamageMult: 1.0, hullDamageMult: 1.0, armorDamageMult: 1.0, shieldBreakExtendSec: 1.5,
      roleLabel: 'Heavy Flash Beam · LMB', navalRole: 'HEAVY BEAM',
      summary: 'Instant 1420m heavy tachyon lance (92 dmg). Punches straight through armor and extends SHIELDS DOWN lockout by +1.5s.'
    },
    channeled_laser: {
      name: 'MK-II Cutting Beam', shortName: 'CUTTER',
      damageType: 'kinetic',
      color: '#ff9238', coreColor: '#fff6d6', glowColor: 'rgba(255, 132, 46, 0.62)',
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      cooldown: 0.25, damagePerSec: 30, range: 700,
      beamMaxDuration: 6.5, beamCoolRate: 1.35, beamRampUpSec: 3.0, beamDecaySec: 2.0,
      beamRampMin: 0.70, beamRampMax: 1.80,
      beamArmorDMin: 16, beamArmorDMax: 58,
      shieldDamageMult: 1.0, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: 'Steady Ramping Beam', navalRole: 'CUTTING BEAM',
      summary: 'Arc-locked thermal cutting beam (700m). Ramps up to 1.8x DPS while held on target, decaying slowly over 2.0s when arc breaks.'
    },
    siphon_tether: {
      name: 'MK-II Ion Beam', shortName: 'ION BEAM',
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      cooldown: 0.30, range: 620, damagePerSec: 28, beamMaxDuration: 3.0, beamCoolRate: 1.25,
      isIon: true, shieldDamageMult: 0.12, hullDamageMult: 0.55, armorDamageMult: 1.0,
      disruptDuration: 2.0, subsystemDamageMult: 2.4,
      roleLabel: 'System Fry · No-Shield', navalRole: 'ION BEAM',
      summary: 'Continuous electric-blue Ion beam (620m). BLOCKED BY SHIELDS (auto-held if target facing shield is UP); fries exposed turns, turrets & engines.'
    },
    multi_arc_cannon: {
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      cooldown: 2.20, range: 560, damage: 28, chainCount: 4,
      isIon: true, shieldDamageMult: 0.12, hullDamageMult: 0.55, armorDamageMult: 1.0,
      disruptDuration: 3.2, subsystemDamageMult: 2.4,
      roleLabel: '4x System Fry · No-Shield', navalRole: 'CHAIN ION',
      summary: 'Chain Ion discharge jumping across up to 4 targets (560m). BLOCKED BY SHIELDS (auto-held if facing shield is UP); cripples exposed flanks for 3.2s.'
    },
    plasma_mortar: {
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      cooldown: 3.20, damage: 62, projectileSpeed: 370, splashRadius: 140,
      burnDuration: 3.0, burnRadius: 140, burnDps: 18,
      shieldDamageMult: 1.0, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: 'Area Shell · 140m Cloud', navalRole: 'AREA SHELL',
      summary: 'Lobbed heavy mortar shell (62 dmg) leaving a 140m burning plasma cloud for 3.0s. Forces slow warships out of position.'
    },
    repulsor_cone: {
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      cooldown: 2.60, range: 480, damage: 24, impactImpulse: 32000, angularKick: 2.1,
      shieldDamageMult: 1.0, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: 'Space Trap · Force Push', navalRole: 'FORCE PUSH',
      summary: 'Shockwave cone (480m) that physically shoves & spins flankers off weak shields and blasts torpedoes/fighters backward.'
    },
    gravity_vortex: {
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      cooldown: 3.40, damage: 16, vortexRadius: 170, vortexDuration: 2.8,
      shieldDamageMult: 1.0, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: 'Space Trap · Gravity Well', navalRole: 'GRAVITY WELL',
      summary: 'Deployable 170m gravity singularity (2.8s) that pins targets in your heavy firing cone and yanks torpedo runs off-course.'
    },
    railgun: {
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      cooldown: 4.00, chargeTime: 0.36, damage: 95, projectileSpeed: 1280, range: 1580, pierceShips: true,
      shieldDamageMult: 1.0, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: 'Heavy Slug · LMB', navalRole: 'HEAVY SLUG',
      summary: 'Charged 1280 u/s hyper-slug (95 dmg). High single-hit mass shatters thick Frigate armor and overpenetrates ships.'
    },
    heavy_rotary: {
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      magSize: 28, reloadTime: 2.30, cooldown: 0.24, minCooldown: 0.085, damage: 9, range: 640,
      shieldDamageMult: 1.0, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: 'Steady Close Brawler', navalRole: 'HEAVY ROTARY',
      summary: 'Short-range spooling 28rd rotary belt (640m). Rapidly chews down shields at brawl range and saws apart breached flanks.'
    },
    flak_cannon: {
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      magSize: 4, reloadTime: 2.10, cooldown: 0.56, damage: 15, splashRadius: 135, range: 960,
      shieldDamageMult: 1.0, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: '135m BSG Flak Curtain', navalRole: 'FLAK WALL',
      summary: 'Long-range 135m proximity airburst wall (4rd clip). Wipes out entire Swarm/MLRS barrages & Bomber wings; shrapnel glances off Capital plate.'
    },
    siege_torpedo: {
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      cooldown: 5.80, damage: 145, splashRadius: 120, homingTurnRate: 0.72, projectileSpeed: 165,
      shieldDamageMult: 1.0, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: 'Heavy Torpedo · LMB', navalRole: 'HEAVY TORPEDO',
      summary: 'Slow homing anti-capital warhead (145 dmg, 120m blast). Massive impact shatters thick Frigate & Dreadnought armor; vulnerable to PD.'
    },
    mlrs_barrage: {
      zeroEnergy: true, energyCost: 0, energyPerSec: 0,
      fixedPodLaunch: true,
      burstCount: 8, burstInterval: 0.075, cooldown: 5.40, damage: 16,
      projectileSpeed: 265, ignitionDelay: 0.18, homingDelay: 0.24, homingTurnRate: 2.15,
      swirlAmplitude: 0.28, swirlFrequency: 4.8,
      spreadRad: 0.045, launchFanHalfRad: 0.34, inheritVelocityFactor: 0.12,
      splashRadius: 38,
      shieldDamageMult: 1.0, hullDamageMult: 1.0, armorDamageMult: 1.0,
      roleLabel: 'Missile Wave · RMB', navalRole: 'MISSILE WAVE',
      summary: '8-missile tactical salvo (16 dmg each). Saturates enemy Flak/PD and forces warships to turn off-angle.'
    }
  };

  Object.keys(WEAPONS).forEach((wId) => {
    const w = WEAPONS[wId];
    w.traverseMult = WEAPON_TRAVERSE_MULT[wId] !== undefined ? WEAPON_TRAVERSE_MULT[wId] : 1.0;
    const prof = WEAPON_NAVAL_PROFILES[wId];
    if (prof) {
      Object.assign(w, prof);
    }
    w.zeroEnergy = true;
    w.energyCost = 0;
    if (w.energyPerSec !== undefined) w.energyPerSec = 0;
    if (!w.isIon) {
      w.shieldDamageMult = 1.0;
      w.hullDamageMult = 1.0;
      w.armorDamageMult = 1.0;
    }
    // Clear anti-fighter tracking tag: only S-class weapons (and Flak curtains) track nimble small craft
    w.antiFighter = w.mountSize === 'small' || wId === 'flak_cannon';
  });

  // PD-capable weapons prioritized by AUTO turrets against incoming Swarm Missiles, Torpedoes & Drift Mines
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
    return WEAPON_ORDER.map((id) => WEAPONS[id]);
  }

  function getWeaponsForMountSize(mountSize) {
    const size = mountSize || 'small';
    return WEAPON_ORDER.map((id) => WEAPONS[id]).filter((w) => w && w.mountSize === size);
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
