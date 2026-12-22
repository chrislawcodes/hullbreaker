'use strict';

/**
 * Canonical subsystem presets and ship loadout helpers for balance tools.
 *
 * Mirrors HB.Data.DEFAULT_SUBSYSTEMS (`js/data/subsystems.js`) with the live
 * `targeting` slot and without the legacy removed `reactor` key.
 */

const DEFAULT_SUBSYSTEMS = Object.freeze({
  shield: 'standard',
  engine: 'balanced',
  armor: 'standard',
  targeting: 'standard'
});

function defaultSubsystems(overrides = null) {
  return Object.assign({}, DEFAULT_SUBSYSTEMS, overrides || {});
}

function cloneMounts(m) {
  const out = {};
  for (const k of Object.keys(m)) out[k] = Object.assign({}, m[k]);
  return out;
}

function makeControlCorvetteMounts(mediumWeaponId) {
  return {
    bow_port: { weaponId: mediumWeaponId, group: 'primary' },
    bow_stbd: { weaponId: mediumWeaponId, group: 'primary' },
    wing_port: { weaponId: 'plasma_cannon', group: 'secondary' },
    wing_stbd: { weaponId: 'plasma_cannon', group: 'secondary' },
    stern_port: { weaponId: 'ballistic_stream', group: 'auto' },
    stern_stbd: { weaponId: 'ballistic_stream', group: 'auto' }
  };
}

function makeControlFrigateMounts(mediumWeaponId, sternWeaponId = 'shrapnel_cone') {
  return {
    dorsal_fore: { weaponId: mediumWeaponId, group: 'primary' },
    dorsal_mid: { weaponId: mediumWeaponId, group: 'primary' },
    broad_port: { weaponId: mediumWeaponId, group: 'secondary' },
    broad_stbd: { weaponId: mediumWeaponId, group: 'secondary' },
    pd_bow_port: { weaponId: 'plasma_cannon', group: 'auto' },
    pd_bow_stbd: { weaponId: 'plasma_cannon', group: 'auto' },
    pd_aft_port: { weaponId: 'ballistic_stream', group: 'auto' },
    pd_aft_stbd: { weaponId: 'ballistic_stream', group: 'auto' },
    pd_stern: { weaponId: sternWeaponId, group: 'auto' }
  };
}

module.exports = {
  DEFAULT_SUBSYSTEMS,
  defaultSubsystems,
  cloneMounts,
  makeControlCorvetteMounts,
  makeControlFrigateMounts
};
