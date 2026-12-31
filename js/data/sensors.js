(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  HB.Data = HB.Data || {};

  /**
   * Single source of truth for BITTER ORBIT's Radar, Signal Points,
   * Uniform Asteroid Cover, Two-Tier Detection, and Optical Sight Range rules.
   * Canonical design spec: docs/RADAR_AND_SENSORS.md
   */
  const SENSORS = {
    metersPerPoint: 100,
    faintRangeMult: 1.6,
    closeVisualLockMeters: 500,
    lastKnownDuration: 4.0,
    asteroidCoverPenaltyPts: 35,
    asteroidOcclusionRadiusFactor: 0.88,

    // Live signal smoothing & decay timers
    rampUpRate: 7.5,
    coolDownRate: 2.3,
    visualFadeRate: 10.0,
    weaponFireHoldSec: 2.5,
    thrustHoldSec: 1.6,
    boostHoldSec: 2.2,

    // Stable radar scope framing
    radarMinRangeDefault: 3500,
    radarMinRangePlanets: 4200,
    radarMinRangeConvoy: 4600,
    radarMaxRange: 14000,
    radarRangeDampRate: 4.5,

    // Base cold hull signature points (parked, 0 m/s, shields down, engines off)
    hullBasePoints: {
      Fighter: 6,
      Bomber: 8,
      Corvette: 12,
      Destroyer: 15,
      Freighter: 20,
      Frigate: 24,
      Cruiser: 40,
      Satellite: 6,
      Outpost: 180,
      Bastion: 180
    },

    // Velocity Doppler points at full cruise speed (0 m/s = +0; boost scales linearly up to 1.65x)
    velocityCruisePoints: {
      Fighter: 11,
      Bomber: 10,
      Corvette: 12,
      Destroyer: 12,
      Freighter: 8,
      Frigate: 12,
      Cruiser: 14,
      Satellite: 0,
      Outpost: 0,
      Bastion: 0
    },
    velocityMaxMult: 1.65,
    velocityMinSpeed: 3.0,

    // Hull-scaled thrust, afterburner, and shield multipliers
    thrustMultOfHull: 0.8,
    boostMultOfThrust: 2.5,
    shieldMultOfHull: {
      high_engines: 0,
      off: 0,
      balanced: 0.5,
      front: 0.5,
      high_shields: 0.9
    },

    // Max visual sighting distance (meters) in unobstructed player LOS when NOT tracked on radar
    // Prevents zooming the camera out to visually spot distant hidden ships
    opticalSightRange: {
      Fighter: 900,
      Bomber: 1100,
      Corvette: 1800,
      Freighter: 2400,
      Destroyer: 2800,
      Frigate: 2800,
      Cruiser: 4000,
      Satellite: 1000,
      Outpost: 6000,
      Bastion: 8000
    },

    // Weapon fire signal points by category
    weaponSignalTiers: {
      silent: 0,
      lightKinetic: 14,
      standard: 28,
      mediumUtility: 28,
      heavyLine: 50,
      capitalHeavy: 80,
      capitalSiege: 95
    }
  };

  function getShipClassKey(shipOrDef) {
    const def = shipOrDef && shipOrDef.def ? shipOrDef.def : shipOrDef;
    if (shipOrDef && (shipOrDef.isSiegeBastion || shipOrDef.isCaptureTarget)) return 'Bastion';
    if (shipOrDef && shipOrDef.isFreighter) return 'Freighter';
    if (def && def.shipClass && SENSORS.hullBasePoints[def.shipClass] !== undefined) {
      return def.shipClass;
    }
    if (def && def.baseTier === 'bastion') return 'Bastion';
    if (def && def.baseTier === 'outpost') return 'Outpost';
    if (def && def.baseTier === 'satellite') return 'Satellite';
    return 'Fighter';
  }

  function getHullBaseSignalPoints(shipOrDef) {
    const def = shipOrDef && shipOrDef.def ? shipOrDef.def : shipOrDef;
    if (
      shipOrDef &&
      (shipOrDef.isOrbitalBase || shipOrDef.isCaptureTarget || shipOrDef.isSiegeBastion || shipOrDef.isGateDemolisher)
    ) {
      return 180;
    }
    if (def && typeof def.signalBasePoints === 'number') return def.signalBasePoints;
    const key = getShipClassKey(shipOrDef);
    return SENSORS.hullBasePoints[key] !== undefined ? SENSORS.hullBasePoints[key] : 10;
  }

  function getVelocityCruisePoints(shipOrDef) {
    const key = getShipClassKey(shipOrDef);
    return SENSORS.velocityCruisePoints[key] !== undefined ? SENSORS.velocityCruisePoints[key] : 10;
  }

  function getOpticalSightRange(shipOrDef) {
    const def = shipOrDef && shipOrDef.def ? shipOrDef.def : shipOrDef;
    if (def && typeof def.opticalSightRange === 'number') return def.opticalSightRange;
    const key = getShipClassKey(shipOrDef);
    return SENSORS.opticalSightRange[key] !== undefined ? SENSORS.opticalSightRange[key] : 1200;
  }

  function getWeaponFireSignalPoints(weaponDef) {
    if (!weaponDef) return SENSORS.weaponSignalTiers.standard;
    if (typeof weaponDef.signalPoints === 'number') return weaponDef.signalPoints;
    const fm = weaponDef.fireMode || 'projectile';
    const id = String(weaponDef.id || '').toLowerCase();
    if (weaponDef.isCloak || fm === 'cloak' || fm === 'decoy') {
      return SENSORS.weaponSignalTiers.silent;
    }
    if (weaponDef.mountSize === 'large') {
      if (
        fm === 'spinal_siege' ||
        fm === 'ppd' ||
        weaponDef.isHellbore ||
        id.indexOf('missile_storm') >= 0 ||
        id.indexOf('spinal') >= 0
      ) {
        return SENSORS.weaponSignalTiers.capitalSiege;
      }
      return SENSORS.weaponSignalTiers.capitalHeavy;
    }
    if (weaponDef.mountSize === 'medium') {
      if (
        weaponDef.isMine ||
        fm === 'mine' ||
        fm === 'rotary' ||
        id.indexOf('flak') >= 0 ||
        id.indexOf('flechette') >= 0 ||
        id.indexOf('twin_cannon') >= 0 ||
        id.indexOf('interceptor') >= 0
      ) {
        return SENSORS.weaponSignalTiers.mediumUtility;
      }
      return SENSORS.weaponSignalTiers.heavyLine;
    }
    // Small mounts
    if (
      weaponDef.isMine ||
      fm === 'mine' ||
      id.indexOf('autocannon') >= 0 ||
      id.indexOf('shrapnel') >= 0
    ) {
      return SENSORS.weaponSignalTiers.lightKinetic;
    }
    return SENSORS.weaponSignalTiers.standard;
  }

  HB.Data.SENSORS = SENSORS;
  HB.Data.getHullBaseSignalPoints = getHullBaseSignalPoints;
  HB.Data.getVelocityCruisePoints = getVelocityCruisePoints;
  HB.Data.getOpticalSightRange = getOpticalSightRange;
  HB.Data.getWeaponFireSignalPoints = getWeaponFireSignalPoints;
})(window);
