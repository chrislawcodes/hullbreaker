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
   * Complete 10-Weapon Tier 1 Fighter Arsenal (mountSize: 'small' — 5 Energy / 5 Kinetic-Explosive):
   * - plasma_cannon    : Steady pulse bolts & PD (Anti-Shield)
   * - repulsor_cone    : Wide ±42° close shockwave; shoves ships off-angle & wipes missiles/mines (Anti-Shield)
   * - channeled_laser  : Mid-close continuous beam while held (Anti-Shield)
   * - energy_orb       : Slow, large crackling zoning plasma sphere with 56m burst (Anti-Shield)
   * - arc_lightning    : Close-range forgiving-cone chain lightning (Anti-Shield)
   * - ballistic_stream : High-ROF kinetic tracer stream & missile sweeper (Anti-Hull)
   * - shrapnel_cone    : 7-pellet close-range kinetic scatter cone & snap PD clear (Anti-Hull)
   * - dumbfire_rocket  : Two-stage heavy warheads (Anti-Hull)
   * - swarm_missile    : 4x Robotech swirling micro-missiles wrapping around Front Shields (Anti-Hull)
   * - drift_mine       : Floating proximity mines capped at 3 active per ship (Anti-Hull)
   *
   * Phase 3+ Escort Arsenal (mountSize: 'medium'):
   * - railgun          : Charged hypervelocity kinetic lance (preserved for Corvettes / Frigates)
   */
  const WEAPONS = {
    plasma_cannon: {
      id: 'plasma_cannon',
      name: 'MK-I Plasma Cannon',
      shortName: 'PLASMA',
      roleLabel: 'Pulse Bolt · PD',
      summary: 'Reliable cyan energy bolts. Pressures Front Shields and intercepts Swarm Missiles.',
      category: 'energy',
      damageType: 'energy',
      fireMode: 'projectile',
      mountSize: 'small',

      energyCost: 8,
      cooldown: 0.4,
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

      damage: 14, // 21 vs Shield (1.5x), 11 vs Hull (0.75x)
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
      name: 'MK-I Repulsor Wave',
      shortName: 'REPULSOR',
      roleLabel: 'Shock Cone · PD',
      summary: 'Wide ±42° close shockwave (300m). Strips shields, shoves & spins ships off-angle, and wipes missiles/mines.',
      category: 'cone',
      damageType: 'energy',
      fireMode: 'cone',
      mountSize: 'small',
      centerlineMount: true,

      energyCost: 18, // Raised from 16
      cooldown: 1.32, // Raised from 1.15 to curb 75% L2 win rate
      chargeTime: 0,
      burstCount: 1,
      burstInterval: 0,

      projectileSpeed: 9999,
      range: 300,
      coneHalfAngle: 42 * HB.Math.DEG_TO_RAD,
      coneDuration: 0.24,
      maxLifetime: 0,
      spreadRad: 0,

      damage: 14, // 21 vs Shield (1.5x), 11 vs Hull (0.75x)
      shieldDamageMult: 1.5,
      hullDamageMult: 0.75,
      splashRadius: 0,
      interceptable: false,

      recoilImpulse: 1200,
      impactImpulse: 9500,
      spinKick: 3.6, // Trimmed from 4.8 so spin-off-angle isn't an instant free kill

      projectileRadius: 6,
      projectileLength: 0,
      color: '#48d6ff',
      coreColor: '#ebfcff',
      glowColor: 'rgba(72, 214, 255, 0.54)',
      trailStyle: 'cone',
      muzzleFlashSize: 14
    },

    channeled_laser: {
      id: 'channeled_laser',
      name: 'MK-I Focus Laser',
      shortName: 'LASER',
      roleLabel: 'Channeled Beam',
      summary: 'Hold trigger for a continuous beam (520m). Melts shields efficiently and slices missiles.',
      category: 'beam',
      damageType: 'energy',
      fireMode: 'beam',
      mountSize: 'small',
      centerlineMount: true,

      energyCost: 2, // Trimmed activation pulse from 4 -> 2 for smoother burst feathering
      energyPerSec: 20, // Continuous reactor drain while held (buffed from 26)
      cooldown: 0.28, // Brief spin-down cooldown after release or depletion
      chargeTime: 0,
      burstCount: 1,
      burstInterval: 0,

      projectileSpeed: 9999,
      range: 520,
      maxLifetime: 0,
      spreadRad: 0,

      damage: 33, // Reference base DPS
      damagePerSec: 33, // 49.5 DPS vs Shield (1.5x), 24.8 DPS vs Hull (0.75x)
      shieldDamageMult: 1.5,
      hullDamageMult: 0.75,
      splashRadius: 0,
      interceptable: false,

      beamWidth: 3.4,
      recoilForce: 1600,
      impactImpulse: 0,
      impactImpulsePerSec: 950,

      projectileRadius: 3.5,
      projectileLength: 0,
      color: '#38c6ff',
      coreColor: '#ffffff',
      glowColor: 'rgba(56, 198, 255, 0.56)',
      trailStyle: 'beam',
      muzzleFlashSize: 11
    },

    energy_orb: {
      id: 'energy_orb',
      name: 'MK-I Plasma Orb',
      shortName: 'PLASMA ORB',
      roleLabel: 'Zoning Sphere',
      summary: 'Slow, large crackling plasma sphere (245 u/s). Melts Front Shields in a 56m burst and zones drift lanes.',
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

      damage: 20, // 30 vs Shield (1.5x), 15 vs Hull (0.75x)
      shieldDamageMult: 1.5,
      hullDamageMult: 0.75,
      splashRadius: 56,
      proximityTriggerRadius: 24,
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

    arc_lightning: {
      id: 'arc_lightning',
      name: 'MK-I Arc Emitter',
      shortName: 'ARC ZAP',
      roleLabel: 'Close Chain Cone',
      summary: 'Short-range (320m) lightning fork with ±26° snap cone. Strips shields and chains through Swarm Missiles.',
      category: 'arc',
      damageType: 'energy',
      fireMode: 'arc',
      mountSize: 'small',
      centerlineMount: true,

      energyCost: 13,
      cooldown: 0.62,
      chargeTime: 0,
      burstCount: 1,
      burstInterval: 0,

      projectileSpeed: 9999,
      range: 320,
      arcConeHalfAngle: 26 * HB.Math.DEG_TO_RAD,
      arcChainCount: 4,
      arcChainRange: 135,
      arcDuration: 0.16,
      maxLifetime: 0,
      spreadRad: 0,

      damage: 13.5, // 20.25 vs Shield (1.5x), 10.1 vs Hull (0.75x)
      shieldDamageMult: 1.5,
      hullDamageMult: 0.75,
      splashRadius: 0,
      interceptable: false,

      recoilImpulse: 300,
      impactImpulse: 1050,

      projectileRadius: 4.0,
      projectileLength: 0,
      color: '#9b7bff',
      coreColor: '#f2f6ff',
      glowColor: 'rgba(138, 112, 255, 0.62)',
      trailStyle: 'arc',
      muzzleFlashSize: 12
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
      roleLabel: '7x Scatter · PD',
      summary: 'Close-range 7-pellet kinetic scatter (±19°, 340m). Brutal 42-dmg hull burst & instant anti-missile clear.',
      category: 'shrapnel',
      damageType: 'kinetic',
      fireMode: 'projectile',
      mountSize: 'small',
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
      summary: 'Twin warheads cold-drop then ignite boosters hard. Heavy hull-breaker, resisted by Front Shields.',
      category: 'ordnance',
      damageType: 'explosive',
      fireMode: 'projectile',
      mountSize: 'small',

      energyCost: 21, // Buffed from 24
      cooldown: 1.55, // Buffed from 1.7
      chargeTime: 0,
      burstCount: 2,
      burstInterval: 0.15,
      launchSpreadBias: 0.14,

      // Two-stage propulsion: crisp cold-launch drop -> dramatic booster ignition & hard accel
      projectileSpeed: 155,
      ignitionDelay: 0.2, // Snappier ignition (buffed from 0.28)
      projectileAccel: 700,
      maxProjectileSpeed: 640,
      inheritVelocityFactor: 0.35,
      range: 1180,
      maxLifetime: 3.3,
      spreadRad: 0.024,

      damage: 14, // x2 salvo = 28 base -> 21 vs Shield (0.75x RESISTED), 42 vs Hull (1.5x)
      shieldDamageMult: 0.75,
      hullDamageMult: 1.5,
      splashRadius: 36,
      interceptable: false, // Armored heavy warheads—must be blocked with Q or dodged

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

      energyCost: 30, // Raised from 28 (double-layer outlier: 76.6% L2 & 75% L3 Ace-vs-Ace)
      cooldown: 2.85, // Raised from 2.6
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

      damage: 6, // x4 = 24 base -> 18 vs Shield (0.75x RESISTED), 36 vs Hull (1.5x)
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
      triggerRadius: 64,
      mineDrag: 2.8,

      projectileSpeed: 88,
      ignitionDelay: 0,
      projectileAccel: 0,
      maxProjectileSpeed: 120,
      inheritVelocityFactor: 0.35,
      range: 99999,
      maxLifetime: 16.0,
      spreadRad: 0.18,

      damage: 22, // 16.5 vs Shield (0.75x RESISTED), 33 vs Hull (1.5x)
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

      energyCost: 35, // Raised from 32 (double-layer outlier: 86.1% L2 & #1 72.2% L3 Ace-vs-Ace)
      cooldown: 2.45, // Raised from 2.15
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

      damage: 24, // 18 vs Shield (0.75x RESISTED), 36 vs Hull (1.5x)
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

      energyCost: 28, // Partial restore from 32 -> 28 after v1 over-nerf
      cooldown: 2.5, // Partial restore from 2.8 -> 2.5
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

      damage: 16.5, // 24.75 Shield DPS (1.5x), 12.4 Hull DPS (0.75x) while vortex active
      damagePerSec: 16.5,
      shieldDamageMult: 1.5,
      hullDamageMult: 0.75,
      proximityTriggerRadius: 75,
      splashRadius: 0,
      vortexDuration: 2.3,
      vortexRadius: 145,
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
      summary: 'Curved energy tether (520m). Drinks energy ONLY from active enemy Front Shields while your own Q-Shield is OFF.',
      category: 'tether',
      damageType: 'energy',
      fireMode: 'tether',
      mountSize: 'medium',

      energyCost: 4,
      energyPerSec: 19, // Reduced from 22 -> 19 to reward risky shield-down brawling
      cooldown: 0.35,
      chargeTime: 0,
      burstCount: 1,
      burstInterval: 0,

      projectileSpeed: 9999,
      range: 520, // Extended from 440 to match warship engagement distance
      tetherConeHalfAngle: 35 * HB.Math.DEG_TO_RAD,
      tetherHoldHalfAngle: 42 * HB.Math.DEG_TO_RAD,
      maxLifetime: 0,
      spreadRad: 0,

      damage: 38, // 57 Shield DPS (1.5x), 28.5 Hull DPS (0.75x)
      damagePerSec: 38,
      shieldDamageMult: 1.5,
      hullDamageMult: 0.75,
      leechReturnRatio: 0.65, // Raised from 0.55 -> 0.65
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
      summary: '0.42s prism convergence -> instant 1,400m blinding flash beam. Melts Front Shields (1.5x) and slices missiles.',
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
      summary: 'Heavy chain lightning (480m, ±35°) jumping across up to 5 hostile ships & missiles at once.',
      category: 'arc',
      damageType: 'energy',
      fireMode: 'arc',
      mountSize: 'medium',
      centerlineMount: false,

      energyCost: 19, // Buffed from 22
      cooldown: 1.05,
      chargeTime: 0,
      burstCount: 1,
      burstInterval: 0,

      projectileSpeed: 9999,
      range: 480,
      arcConeHalfAngle: 35 * HB.Math.DEG_TO_RAD,
      arcChainCount: 5,
      arcChainRange: 210,
      chainsToShips: true,
      shipChainDamageMult: 0.75,
      arcDuration: 0.22,
      maxLifetime: 0,
      spreadRad: 0,

      damage: 24, // 36 vs Shield (1.5x), 18 vs Hull (0.75x); subsequent ship hops deal 75%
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
      summary: 'Spools up over 0.65s into a blistering 13 rps shell storm with ±7.7° ballistic spread. Shreds hulls & intercepts missiles.',
      category: 'rotary',
      damageType: 'kinetic',
      fireMode: 'rotary',
      mountSize: 'medium',

      energyCost: 4.5,
      cooldown: 0.26, // Base cooldown before spool-up
      minCooldown: 0.075, // Full-spool cooldown (~13.3 rounds/sec)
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

      damage: 5, // 7.5->8 vs Hull (1.5x), 3.75 vs Shield (0.75x RESISTED)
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

      energyCost: 38, // Raised from 30 to balance 6-warhead splash efficiency
      cooldown: 3.25, // Raised from 3.1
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

      damage: 5.5, // 8.25 vs Hull (1.5x) x 6 = 49.5 max, 4.1 vs Shield (0.75x RESISTED) each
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
    }
  };

  const WEAPON_ORDER = [
    // 10 Small Fighter Weapons (5 Energy + 5 Kinetic/Explosive)
    'plasma_cannon',
    'repulsor_cone',
    'channeled_laser',
    'energy_orb',
    'arc_lightning',
    'ballistic_stream',
    'shrapnel_cone',
    'dumbfire_rocket',
    'swarm_missile',
    'drift_mine',
    // 10 Medium Warship Weapons (5 Energy + 5 Kinetic/Explosive)
    'particle_lance',
    'gravity_vortex',
    'multi_arc_cannon',
    'plasma_mortar',
    'siphon_tether',
    'railgun',
    'flak_cannon',
    'heavy_rotary',
    'siege_torpedo',
    'mlrs_barrage'
  ];

  // PD-capable weapons prioritized by AUTO turrets against incoming Swarm Missiles, Torpedoes & Drift Mines
  const PD_WEAPON_IDS = new Set([
    'ballistic_stream',
    'shrapnel_cone',
    'repulsor_cone',
    'arc_lightning',
    'channeled_laser',
    'plasma_cannon',
    'flak_cannon',
    'multi_arc_cannon',
    'heavy_rotary'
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
