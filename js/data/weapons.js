(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  /**
   * Modular Weapon Registry (Data-Driven).
   * Phase 2 Fighter Arsenal (4 distinct weapons for the 2-slot Pre-Round Picker):
   * - plasma_cannon   : Steady shield-pressure bolts & missile intercept gun
   * - dumbfire_rocket : Heavy two-stage warheads (slow pod drop -> hard ignition boost)
   * - railgun         : Telegraphed charged kinetic lance (shield piercer / sniper)
   * - swarm_missile   : Robotech-style 4-missile swirling volley (shootable mid-flight)
   *
   * Deferred to Phase 3+: Flak Cannon (Corvettes/Frigates), Heavy Beam, Broadside Battery, EMP Torpedo.
   */
  const WEAPONS = {
    plasma_cannon: {
      id: 'plasma_cannon',
      name: 'MK-I Plasma Cannon',
      shortName: 'PLASMA',
      roleLabel: 'Shield Pressure & PD',
      summary: 'Reliable energy bolts. Pressures Front Shields and shoots down incoming Swarm Missiles.',
      category: 'energy',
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
      range: 940,
      maxLifetime: 2.3,
      spreadRad: 0.02,

      damage: 14,
      shieldDamageMult: 1.15,
      flankBonusAllowed: true,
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

    dumbfire_rocket: {
      id: 'dumbfire_rocket',
      name: 'MK-I Salvo Rockets',
      shortName: 'ROCKETS',
      roleLabel: '2-Stage Heavy Flanker',
      summary: 'Twin finned warheads drop slow off pods, then ignite boosters hard for heavy flank punch.',
      category: 'ordnance',
      mountSize: 'small',

      energyCost: 24,
      cooldown: 1.65,
      chargeTime: 0,
      burstCount: 2,
      burstInterval: 0.16,
      launchSpreadBias: 0.14,

      // Two-stage propulsion: slow cold-launch drop -> dramatic booster ignition & hard accel
      projectileSpeed: 135,
      ignitionDelay: 0.28,
      projectileAccel: 660,
      maxProjectileSpeed: 620,
      inheritVelocityFactor: 0.35,
      range: 1260,
      maxLifetime: 3.4,
      spreadRad: 0.024,

      damage: 17, // x2 salvo = 34 base, 46 flank, 59.5 rear
      shieldDamageMult: 0.85,
      flankBonusAllowed: true,
      splashRadius: 36,
      interceptable: false, // Armored heavy warheads—must be blocked with Q or dodged

      recoilImpulse: 1700,
      impactImpulse: 4500,

      projectileRadius: 6.5,
      projectileLength: 21,
      color: '#ff5d38',
      coreColor: '#fff4c2',
      glowColor: 'rgba(255, 108, 48, 0.56)',
      trailStyle: 'rocket',
      muzzleFlashSize: 14
    },

    railgun: {
      id: 'railgun',
      name: 'MK-I Railgun',
      shortName: 'RAILGUN',
      roleLabel: 'Charged Piercer',
      summary: '0.38s aiming laser telegraph, then a hypervelocity kinetic lance with heavy recoil.',
      category: 'kinetic',
      mountSize: 'small',

      energyCost: 32,
      cooldown: 2.15,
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

      damage: 28,
      shieldDamageMult: 1.32,
      flankBonusAllowed: true,
      splashRadius: 0,
      interceptable: false,

      recoilImpulse: 3200,
      impactImpulse: 5400,

      projectileRadius: 4.0,
      projectileLength: 42,
      color: '#b8ecff',
      coreColor: '#ffffff',
      glowColor: 'rgba(140, 224, 255, 0.62)',
      trailStyle: 'rail',
      muzzleFlashSize: 18
    },

    swarm_missile: {
      id: 'swarm_missile',
      name: 'MK-I Swarm Missiles',
      shortName: 'SWARM',
      roleLabel: '4x Swirling Guided',
      summary: '4 Robotech-style micro-missiles fan out and swirl toward target. Can be shot down mid-flight.',
      category: 'missile',
      mountSize: 'small',

      energyCost: 28,
      cooldown: 2.6,
      chargeTime: 0,
      burstCount: 4,
      burstInterval: 0.065,
      // Wide outward wing-pod fan angles (radians) for theatrical Robotech bloom
      launchFanAngles: [-0.88, 0.88, -0.5, 0.5],

      projectileSpeed: 235,
      ignitionDelay: 0,
      projectileAccel: 225,
      maxProjectileSpeed: 405,
      inheritVelocityFactor: 0.24,

      // Swirling corkscrew weave layered over bounded-turn homing
      homingTurnRate: 2.75,
      homingDelay: 0.11,
      swirlAmplitude: 0.84,
      swirlFrequency: 5.5,

      range: 1680,
      maxLifetime: 3.9,
      spreadRad: 0.04,

      damage: 7, // x4 micro-missiles = 28 base if all 4 connect
      shieldDamageMult: 0.88,
      flankBonusAllowed: true,
      splashRadius: 20,
      interceptable: true, // Shootable mid-flight by opposing gunfire!
      interceptRadius: 15,

      recoilImpulse: 420,
      impactImpulse: 1200,

      projectileRadius: 4.2,
      projectileLength: 13,
      color: '#52e5b7',
      coreColor: '#f0fff9',
      glowColor: 'rgba(82, 229, 183, 0.45)',
      trailStyle: 'swarm',
      muzzleFlashSize: 10
    }
  };

  const WEAPON_ORDER = ['plasma_cannon', 'dumbfire_rocket', 'railgun', 'swarm_missile'];

  function getWeapon(weaponId) {
    return WEAPONS[weaponId] || WEAPONS.plasma_cannon;
  }

  function getWeaponList() {
    return WEAPON_ORDER.map((id) => WEAPONS[id]);
  }

  HB.Data = HB.Data || {};
  HB.Data.WEAPONS = WEAPONS;
  HB.Data.WEAPON_ORDER = WEAPON_ORDER;
  HB.Data.getWeapon = getWeapon;
  HB.Data.getWeaponList = getWeaponList;
})(window);
