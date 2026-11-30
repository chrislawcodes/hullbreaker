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

      // Survival & Unified Reactor Energy
      maxHull: 160,
      maxEnergy: 100,
      energyRegenPerSec: 17,
      energyRegenDelay: 0.35, // Brief pause after spending energy

      // Strictly force-based thruster profile (a = F / m)
      thrustForce: 27000, // 270 u/s^2
      retroForce: 14500, // 145 u/s^2
      boostForce: 56000, // 560 u/s^2 total when boosting
      boostEnergyPerSec: 27,
      linearDrag: 0.78, // Preserves drift while capping cruise speed (~345 u/s)

      // Rotational weight & turn cap
      turnAccel: 17.5, // rad/s^2
      maxTurnRate: 2.55, // rad/s
      angularDrag: 6.2,

      // Directional Combat ("Angles Matter")
      // Front shield covers +/-55 deg (110 deg total front arc)
      frontArcHalfAngle: 55 * HB.Math.DEG_TO_RAD,
      // Rear stern vulnerability covers beyond 130 deg from nose (100 deg stern cone)
      rearArcStartAngle: 130 * HB.Math.DEG_TO_RAD,
      damageMultipliers: {
        FRONT: 1.0,
        SIDE: 1.35,
        REAR: 1.75
      },

      // Q-Shield reactor economics
      shieldRadius: 34,
      shieldUpkeepPerSec: 11,
      shieldEnergyPerDamage: 0.78, // Energy absorbed per point of blocked damage
      shieldMinActivateEnergy: 10,
      shieldOverloadDuration: 1.45, // Lockout when shield breaks from zero energy

      // Weapon mount offsets in ship-local space (x = forward, y = starboard)
      hardpoints: [
        { x: 18, y: -11, mountSize: 'small' },
        { x: 18, y: 11, mountSize: 'small' }
      ],
      // Default 2-slot loadout (Primary LMB + Secondary RMB); overridden by Pre-Round Picker
      weaponLoadout: ['plasma_cannon', 'swarm_missile'],

      // Reserved for Phase 4 multi-part Dreadnoughts (turrets, shield gens, engines)
      subParts: []
    }
  };

  function getShipDef(shipId) {
    return SHIPS[shipId] || SHIPS.fighter_mk1;
  }

  HB.Data = HB.Data || {};
  HB.Data.SHIPS = SHIPS;
  HB.Data.getShipDef = getShipDef;
})(window);
