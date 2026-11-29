(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  /**
   * Modular Weapon Registry (Data-Driven).
   * Adding weapons in Phases 2-4 (Railgun, Flak, Homing Missiles, Heavy Beam,
   * Broadside Battery, EMP Torpedo, Capital Lance) requires only adding a new
   * definition object here and assigning its ID to a ship's weaponLoadout.
   */
  const WEAPONS = {
    plasma_cannon: {
      id: 'plasma_cannon',
      name: 'MK-I Plasma Cannon',
      shortName: 'PLASMA',
      roleLabel: 'Shield Pressure',
      category: 'energy',
      mountSize: 'small',

      // Unified Reactor Energy & cadence
      energyCost: 8,
      cooldown: 0.42,
      burstCount: 1,
      burstInterval: 0,

      // Readable, deliberate projectile dynamics
      projectileSpeed: 560,
      projectileAccel: 0,
      maxProjectileSpeed: 560,
      inheritVelocityFactor: 0.25,
      range: 920,
      spreadRad: 0.022,

      // Damage & directional scaling
      damage: 14,
      shieldDamageMult: 1.15, // Pressures front shields steadily
      flankBonusAllowed: true,
      splashRadius: 0,

      // Physical momentum transfer (force-based feel)
      recoilImpulse: 450,
      impactImpulse: 1200,

      // Visual profile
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
      roleLabel: 'Flank Breaker',
      category: 'ordnance',
      mountSize: 'small',

      // Higher reactor cost & longer cadence for tactical commitment
      energyCost: 24,
      cooldown: 1.65,
      burstCount: 2,
      burstInterval: 0.14,

      // Slower launch with accelerating rocket motor so enemies can read & react
      projectileSpeed: 330,
      projectileAccel: 210,
      maxProjectileSpeed: 540,
      inheritVelocityFactor: 0.3,
      range: 1180,
      spreadRad: 0.032,

      // Heavy hull punch, devastating on Side/Rear arcs
      damage: 16, // Per warhead (x2 burst = 32 base, 43.2 flank, 56 rear)
      shieldDamageMult: 0.85,
      flankBonusAllowed: true,
      splashRadius: 34,

      // Pronounced recoil & hull knockback impulse
      recoilImpulse: 1600,
      impactImpulse: 4200,

      // Visual profile
      projectileRadius: 5.5,
      projectileLength: 16,
      color: '#ff9248',
      coreColor: '#fff0c2',
      glowColor: 'rgba(255, 138, 61, 0.5)',
      trailStyle: 'rocket',
      muzzleFlashSize: 15
    }
  };

  function getWeapon(weaponId) {
    return WEAPONS[weaponId] || WEAPONS.plasma_cannon;
  }

  HB.Data = HB.Data || {};
  HB.Data.WEAPONS = WEAPONS;
  HB.Data.getWeapon = getWeapon;
})(window);
