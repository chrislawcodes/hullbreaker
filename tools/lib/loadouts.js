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

function makeControlCorvetteMounts(primaryWeaponId = 'ballistic_stream', secondaryWeaponId = 'swarm_missile') {
  return {
    bow_port: { weaponId: primaryWeaponId, group: 'primary' },
    bow_stbd: { weaponId: primaryWeaponId, group: 'primary' },
    pod_port: { weaponId: secondaryWeaponId, group: 'secondary' },
    pod_stbd: { weaponId: secondaryWeaponId, group: 'secondary' }
  };
}

function makeControlFrigateMounts(
  broadsideWeaponId = 'railgun',
  tacticalWeaponId = 'flanker_missiles',
  secBankWeaponId = 'plasma_battery'
) {
  return {
    dorsal_fore: { weaponId: secBankWeaponId, group: 'secondary_bank' },
    sec_aft: { weaponId: secBankWeaponId, group: 'secondary_bank' },
    dorsal_mid: { weaponId: tacticalWeaponId, group: 'secondary' },
    broad_port: { weaponId: broadsideWeaponId, group: 'primary' },
    broad_stbd: { weaponId: broadsideWeaponId, group: 'primary' },
    broad_port_fore: { weaponId: broadsideWeaponId, group: 'primary' },
    broad_stbd_fore: { weaponId: broadsideWeaponId, group: 'primary' }
  };
}

module.exports = {
  DEFAULT_SUBSYSTEMS,
  defaultSubsystems,
  cloneMounts,
  makeControlCorvetteMounts,
  makeControlFrigateMounts
};
