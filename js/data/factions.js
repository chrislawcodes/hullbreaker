(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  /**
   * Aravel System — 4-Faction Registry (Universe & Faction Bible Phase 1).
   * - 3 Playable Interstellar Navies: Bellar Treaty (lead), Meridian Concord, Farline
   * - 1 Neutral / Territorial AI-Only Local Militia: The Aravel Union
   *
   * Defines asymmetric hull modifiers, Universal Reactor Heat/Overheat profiles,
   * faction-exclusive Reactor & Shield tech access, weapon arsenals, and 3-team diplomacy.
   */
  const PLAYABLE_ORDER = ['treaty', 'concord', 'farline'];
  const ALL_FACTION_ORDER = ['treaty', 'concord', 'farline', 'union'];

  const UNIFIED_HULL_MODS = {
    maxHullMult: 1.0,
    armorSideMult: 1.0,
    massMult: 1.0,
    thrustMult: 1.0,
    boostForceMult: 1.0,
    maxCruiseSpeedMult: 1.0,
    maxBoostSpeedMult: 1.0,
    turnRateMult: 1.0,
    maxEnergyMult: 1.0,
    energyRegenMult: 1.0,
    shieldUpkeepMult: 1.0,
    shieldEnergyPerDamageMult: 1.0,
    frontArcDeltaDeg: 0
  };

  const UNIFIED_QUAD_SHIELD_MODS = {
    front: 1.0,
    left: 1.0,
    right: 1.0,
    rear: 1.0,
    rechargeMult: 1.0
  };

  const UNIFIED_DEFAULT_SUBSYSTEMS = {
    engine: 'balanced',
    shield: 'standard',
    armor: 'standard'
  };

  const UNIFIED_ALLOWED_SUBSYSTEMS = {
    engine: ['balanced', 'agile', 'high_speed'],
    shield: ['standard', 'focused', 'wide_arc'],
    armor: ['standard', 'light', 'heavy']
  };

  const FACTIONS = {
    treaty: {
      id: 'treaty',
      name: 'The Bellar Treaty',
      shortName: 'TREATY',
      callsignPrefix: 'BELLAR',
      role: 'The Rising Neighbor',
      playable: true,
      tagline: 'Sleek Aerospace · Unified Hull Spec · Standard 4-Quad Shields',
      reactorType: 'Standard Hull Spec',
      shieldType: 'Balanced 4-Quad Grid',
      colors: {
        accent: '#38bdf8',
        secondary: '#60a5fa',
        badgeBg: 'rgba(56, 189, 248, 0.16)',
        badgeBorder: 'rgba(56, 189, 248, 0.5)',
        engine: '#38bdf8',
        boost: '#ffd166',
        shield: '#38bdf8',
        radar: '#38bdf8'
      },
      shipNames: {
        fighter_mk1: 'Kestrel',
        bomber_mk1: 'Harrier',
        corvette_mk1: 'Vanguard',
        frigate_mk1: 'Aegis',
        destroyer_mk1: 'Valkyrie',
        cruiser_mk1: 'Sovereign',
        freighter_mk1: 'Osteron Skimmer',
        orbital_bastion_mk1: 'Treaty Relay Bastion'
      },
      hullMods: Object.assign({}, UNIFIED_HULL_MODS),
      quadShieldMods: Object.assign({}, UNIFIED_QUAD_SHIELD_MODS),
      defaultSubsystems: Object.assign({}, UNIFIED_DEFAULT_SUBSYSTEMS),
      allowedSubsystems: {
        engine: UNIFIED_ALLOWED_SUBSYSTEMS.engine.slice(),
        shield: UNIFIED_ALLOWED_SUBSYSTEMS.shield.slice(),
        armor: UNIFIED_ALLOWED_SUBSYSTEMS.armor.slice()
      },
      weapons: {
        small: ['pulse_repeater', 'pulse_lance', 'focus_beam'],
        medium: ['plasma_cannon', 'particle_lance', 'shield_disruptor', 'plasma_jet', 'ion_cannon', 'plasma_battery', 'channeled_laser'],
        large: ['photon_torpedo', 'heavy_railgun', 'spinal_siege', 'missile_storm']
      },
      defaultLoadouts: {
        fighter_mk1: ['pulse_repeater', 'pulse_lance'],
        bomber_mk1: {
          nose_gun: { weapon: 'pulse_repeater', group: 'primary' },
          strike_bay: { weapon: 'plasma_jet', group: 'secondary' }
        },
        corvette_mk1: {
          bow_port: { weapon: 'pulse_repeater', group: 'primary' },
          bow_stbd: { weapon: 'pulse_repeater', group: 'primary' },
          pod_port: { weapon: 'pulse_lance', group: 'secondary' },
          pod_stbd: { weapon: 'pulse_lance', group: 'secondary' }
        },
        frigate_mk1: {
          dorsal_fore: { weapon: 'channeled_laser', group: 'secondary_bank' },
          sec_aft: { weapon: 'channeled_laser', group: 'secondary_bank' },
          rmb_port: { weapon: 'shield_disruptor', group: 'secondary' },
          rmb_stbd: { weapon: 'shield_disruptor', group: 'secondary' },
          broad_port_fore: { weapon: 'plasma_cannon', group: 'primary' },
          broad_stbd_fore: { weapon: 'plasma_cannon', group: 'primary' }
        },
        destroyer_mk1: {
          prow_port: { weapon: 'railgun', group: 'primary' },
          prow_stbd: { weapon: 'railgun', group: 'primary' },
          prow_center: { weapon: 'railgun', group: 'primary' },
          rmb_port: { weapon: 'pincer_cruise', group: 'secondary' },
          rmb_stbd: { weapon: 'pincer_cruise', group: 'secondary' },
          steady_port: { weapon: 'flak_cannon', group: 'secondary_bank' },
          steady_stbd: { weapon: 'flak_cannon', group: 'secondary_bank' }
        },
        cruiser_mk1: {
          broad_port: { weapon: 'heavy_railgun', group: 'primary' },
          broad_stbd: { weapon: 'heavy_railgun', group: 'primary' },
          dorsal_mid: { weapon: 'spinal_siege', group: 'secondary' },
          steady_port: { weapon: 'plasma_battery', group: 'secondary_bank' },
          steady_stbd: { weapon: 'plasma_battery', group: 'secondary_bank' },
          sec_aft: { weapon: 'plasma_battery', group: 'secondary_bank' }
        }
      }
    },

    concord: {
      id: 'concord',
      name: 'The Meridian Concord',
      shortName: 'CONCORD',
      callsignPrefix: 'CONCORD',
      role: 'The Crumbling Empire',
      playable: true,
      tagline: 'Gilded Ironclads · Unified Hull Spec · Standard 4-Quad Shields',
      reactorType: 'Standard Hull Spec',
      shieldType: 'Balanced 4-Quad Grid',
      colors: {
        accent: '#e11d48',
        secondary: '#eab308',
        badgeBg: 'rgba(225, 29, 72, 0.18)',
        badgeBorder: 'rgba(234, 179, 8, 0.52)',
        engine: '#f59e0b',
        boost: '#fde047',
        shield: '#f59e0b',
        radar: '#f43f5e'
      },
      shipNames: {
        fighter_mk1: 'Sceptre',
        bomber_mk1: 'Halberd',
        corvette_mk1: 'Signet',
        frigate_mk1: 'Regent',
        destroyer_mk1: 'Vindicator',
        cruiser_mk1: 'Imperator',
        freighter_mk1: 'Concord Bulk Ore',
        orbital_bastion_mk1: 'Cinder Bastion'
      },
      hullMods: Object.assign({}, UNIFIED_HULL_MODS),
      quadShieldMods: Object.assign({}, UNIFIED_QUAD_SHIELD_MODS),
      defaultSubsystems: Object.assign({}, UNIFIED_DEFAULT_SUBSYSTEMS),
      allowedSubsystems: {
        engine: UNIFIED_ALLOWED_SUBSYSTEMS.engine.slice(),
        shield: UNIFIED_ALLOWED_SUBSYSTEMS.shield.slice(),
        armor: UNIFIED_ALLOWED_SUBSYSTEMS.armor.slice()
      },
      weapons: {
        small: ['autocannon', 'shrapnel_cannon', 'assault_rockets', 'interceptor_missiles'],
        medium: ['plasma_cannon', 'railgun', 'pincer_cruise', 'thermite_rockets', 'ion_cannon', 'flak_cannon', 'plasma_battery'],
        large: ['photon_torpedo', 'heavy_railgun', 'spinal_siege', 'missile_storm']
      },
      defaultLoadouts: {
        fighter_mk1: ['autocannon', 'assault_rockets'],
        bomber_mk1: {
          nose_gun: { weapon: 'shrapnel_cannon', group: 'primary' },
          strike_bay: { weapon: 'thermite_rockets', group: 'secondary' }
        },
        corvette_mk1: {
          bow_port: { weapon: 'autocannon', group: 'primary' },
          bow_stbd: { weapon: 'autocannon', group: 'primary' },
          pod_port: { weapon: 'interceptor_missiles', group: 'secondary' },
          pod_stbd: { weapon: 'interceptor_missiles', group: 'secondary' }
        },
        frigate_mk1: {
          dorsal_fore: { weapon: 'plasma_battery', group: 'secondary_bank' },
          sec_aft: { weapon: 'plasma_battery', group: 'secondary_bank' },
          rmb_port: { weapon: 'ion_cannon', group: 'secondary' },
          rmb_stbd: { weapon: 'ion_cannon', group: 'secondary' },
          broad_port_fore: { weapon: 'plasma_cannon', group: 'primary' },
          broad_stbd_fore: { weapon: 'plasma_cannon', group: 'primary' }
        },
        destroyer_mk1: {
          prow_port: { weapon: 'plasma_cannon', group: 'primary' },
          prow_stbd: { weapon: 'plasma_cannon', group: 'primary' },
          prow_center: { weapon: 'plasma_cannon', group: 'primary' },
          rmb_port: { weapon: 'ion_cannon', group: 'secondary' },
          rmb_stbd: { weapon: 'ion_cannon', group: 'secondary' },
          steady_port: { weapon: 'plasma_battery', group: 'secondary_bank' },
          steady_stbd: { weapon: 'plasma_battery', group: 'secondary_bank' }
        },
        cruiser_mk1: {
          broad_port: { weapon: 'photon_torpedo', group: 'primary' },
          broad_stbd: { weapon: 'photon_torpedo', group: 'primary' },
          dorsal_mid: { weapon: 'spinal_siege', group: 'secondary' },
          steady_port: { weapon: 'plasma_battery', group: 'secondary_bank' },
          steady_stbd: { weapon: 'plasma_battery', group: 'secondary_bank' },
          sec_aft: { weapon: 'plasma_battery', group: 'secondary_bank' }
        }
      }
    },

    farline: {
      id: 'farline',
      name: 'Farline',
      shortName: 'FARLINE',
      callsignPrefix: 'FARLINE',
      role: 'The Merchant Syndicate',
      playable: true,
      tagline: 'Modular Intermodal · Unified Hull Spec · Standard 4-Quad Shields',
      reactorType: 'Standard Hull Spec',
      shieldType: 'Balanced 4-Quad Grid',
      colors: {
        accent: '#f59e0b',
        secondary: '#ea580c',
        badgeBg: 'rgba(245, 158, 11, 0.18)',
        badgeBorder: 'rgba(234, 88, 12, 0.56)',
        engine: '#ff7a2b',
        boost: '#fde68a',
        shield: '#fb923c',
        radar: '#f59e0b'
      },
      shipNames: {
        fighter_mk1: 'Farline',
        bomber_mk1: 'Brimstone',
        corvette_mk1: 'Mule-Rig',
        frigate_mk1: 'Ironclad',
        destroyer_mk1: 'Corsair',
        cruiser_mk1: 'Foundry',
        freighter_mk1: 'Stillwater Hauler',
        orbital_bastion_mk1: 'Pier Zero Redoubt'
      },
      hullMods: Object.assign({}, UNIFIED_HULL_MODS),
      quadShieldMods: Object.assign({}, UNIFIED_QUAD_SHIELD_MODS),
      defaultSubsystems: Object.assign({}, UNIFIED_DEFAULT_SUBSYSTEMS),
      allowedSubsystems: {
        engine: UNIFIED_ALLOWED_SUBSYSTEMS.engine.slice(),
        shield: UNIFIED_ALLOWED_SUBSYSTEMS.shield.slice(),
        armor: UNIFIED_ALLOWED_SUBSYSTEMS.armor.slice()
      },
      weapons: {
        small: ['autocannon', 'shrapnel_cannon', 'assault_rockets', 'interceptor_missiles'],
        medium: ['plasma_cannon', 'railgun', 'pincer_cruise', 'thermite_rockets', 'ion_cannon', 'flak_cannon', 'plasma_battery'],
        large: ['photon_torpedo', 'heavy_railgun', 'spinal_siege', 'missile_storm']
      },
      defaultLoadouts: {
        fighter_mk1: ['shrapnel_cannon', 'assault_rockets'],
        bomber_mk1: {
          nose_gun: { weapon: 'autocannon', group: 'primary' },
          strike_bay: { weapon: 'thermite_rockets', group: 'secondary' }
        },
        corvette_mk1: {
          bow_port: { weapon: 'shrapnel_cannon', group: 'primary' },
          bow_stbd: { weapon: 'shrapnel_cannon', group: 'primary' },
          pod_port: { weapon: 'assault_rockets', group: 'secondary' },
          pod_stbd: { weapon: 'assault_rockets', group: 'secondary' }
        },
        frigate_mk1: {
          dorsal_fore: { weapon: 'flak_cannon', group: 'secondary_bank' },
          sec_aft: { weapon: 'flak_cannon', group: 'secondary_bank' },
          rmb_port: { weapon: 'pincer_cruise', group: 'secondary' },
          rmb_stbd: { weapon: 'pincer_cruise', group: 'secondary' },
          broad_port_fore: { weapon: 'railgun', group: 'primary' },
          broad_stbd_fore: { weapon: 'railgun', group: 'primary' }
        },
        destroyer_mk1: {
          prow_port: { weapon: 'railgun', group: 'primary' },
          prow_stbd: { weapon: 'railgun', group: 'primary' },
          prow_center: { weapon: 'railgun', group: 'primary' },
          rmb_port: { weapon: 'pincer_cruise', group: 'secondary' },
          rmb_stbd: { weapon: 'pincer_cruise', group: 'secondary' },
          steady_port: { weapon: 'flak_cannon', group: 'secondary_bank' },
          steady_stbd: { weapon: 'flak_cannon', group: 'secondary_bank' }
        },
        cruiser_mk1: {
          broad_port: { weapon: 'photon_torpedo', group: 'primary' },
          broad_stbd: { weapon: 'photon_torpedo', group: 'primary' },
          dorsal_mid: { weapon: 'missile_storm', group: 'secondary' },
          steady_port: { weapon: 'flak_cannon', group: 'secondary_bank' },
          steady_stbd: { weapon: 'flak_cannon', group: 'secondary_bank' },
          sec_aft: { weapon: 'flak_cannon', group: 'secondary_bank' }
        }
      }
    },

    union: {
      id: 'union',
      name: 'The Aravel Union',
      shortName: 'UNION',
      callsignPrefix: 'ARAVEL',
      role: 'The Breakaway Locals (AI-Only)',
      playable: false,
      tagline: 'Frontier Workhorses · Unified Hull Spec · Standard 4-Quad Shields',
      reactorType: 'Standard Hull Spec',
      shieldType: 'Balanced 4-Quad Grid',
      colors: {
        accent: '#34d399',
        secondary: '#d1fae5',
        badgeBg: 'rgba(52, 211, 153, 0.16)',
        badgeBorder: 'rgba(52, 211, 153, 0.5)',
        engine: '#4ade80',
        boost: '#bef264',
        shield: '#34d399',
        radar: '#34d399'
      },
      shipNames: {
        fighter_mk1: 'Militia Dart',
        bomber_mk1: 'Driller',
        corvette_mk1: 'Hearth Picket',
        frigate_mk1: 'Dusk Gun-Barge',
        destroyer_mk1: 'Tempest',
        cruiser_mk1: 'Bulwark',
        freighter_mk1: 'Hearth Grain Tender',
        orbital_bastion_mk1: 'Union Defense Platform'
      },
      hullMods: Object.assign({}, UNIFIED_HULL_MODS),
      quadShieldMods: Object.assign({}, UNIFIED_QUAD_SHIELD_MODS),
      defaultSubsystems: Object.assign({}, UNIFIED_DEFAULT_SUBSYSTEMS),
      allowedSubsystems: {
        engine: UNIFIED_ALLOWED_SUBSYSTEMS.engine.slice(),
        shield: UNIFIED_ALLOWED_SUBSYSTEMS.shield.slice(),
        armor: UNIFIED_ALLOWED_SUBSYSTEMS.armor.slice()
      },
      weapons: {
        small: ['autocannon', 'shrapnel_cannon', 'assault_rockets', 'interceptor_missiles'],
        medium: ['plasma_cannon', 'railgun', 'pincer_cruise', 'thermite_rockets', 'ion_cannon', 'flak_cannon', 'plasma_battery'],
        large: ['photon_torpedo', 'heavy_railgun', 'spinal_siege', 'missile_storm']
      },
      defaultLoadouts: {
        fighter_mk1: ['shrapnel_cannon', 'interceptor_missiles'],
        bomber_mk1: {
          nose_gun: { weapon: 'autocannon', group: 'primary' },
          strike_bay: { weapon: 'thermite_rockets', group: 'secondary' }
        },
        corvette_mk1: {
          bow_port: { weapon: 'autocannon', group: 'primary' },
          bow_stbd: { weapon: 'autocannon', group: 'primary' },
          pod_port: { weapon: 'assault_rockets', group: 'secondary' },
          pod_stbd: { weapon: 'assault_rockets', group: 'secondary' }
        },
        frigate_mk1: {
          dorsal_fore: { weapon: 'flak_cannon', group: 'secondary_bank' },
          sec_aft: { weapon: 'flak_cannon', group: 'secondary_bank' },
          rmb_port: { weapon: 'pincer_cruise', group: 'secondary' },
          rmb_stbd: { weapon: 'pincer_cruise', group: 'secondary' },
          broad_port_fore: { weapon: 'plasma_cannon', group: 'primary' },
          broad_stbd_fore: { weapon: 'plasma_cannon', group: 'primary' }
        },
        destroyer_mk1: {
          prow_port: { weapon: 'railgun', group: 'primary' },
          prow_stbd: { weapon: 'railgun', group: 'primary' },
          prow_center: { weapon: 'railgun', group: 'primary' },
          rmb_port: { weapon: 'ion_cannon', group: 'secondary' },
          rmb_stbd: { weapon: 'ion_cannon', group: 'secondary' },
          steady_port: { weapon: 'flak_cannon', group: 'secondary_bank' },
          steady_stbd: { weapon: 'flak_cannon', group: 'secondary_bank' }
        },
        cruiser_mk1: {
          broad_port: { weapon: 'heavy_railgun', group: 'primary' },
          broad_stbd: { weapon: 'heavy_railgun', group: 'primary' },
          dorsal_mid: { weapon: 'missile_storm', group: 'secondary' },
          steady_port: { weapon: 'flak_cannon', group: 'secondary_bank' },
          steady_stbd: { weapon: 'flak_cannon', group: 'secondary_bank' },
          sec_aft: { weapon: 'flak_cannon', group: 'secondary_bank' }
        }
      }
    }
  };

  const LEGACY_FACTION_ID_MAP = Object.freeze({
    freehold: 'farline'
  });

  function resolveLegacyFactionId(id) {
    if (typeof id !== 'string') return id;
    return Object.prototype.hasOwnProperty.call(LEGACY_FACTION_ID_MAP, id)
      ? LEGACY_FACTION_ID_MAP[id]
      : id;
  }

  function getFaction(id) {
    const resolved = resolveLegacyFactionId(id);
    return FACTIONS[resolved] || FACTIONS.treaty;
  }

  function isWeaponAllowedForFaction(factionId, weaponId, mountSize) {
    const f = getFaction(factionId);
    if (!f || !f.weapons) return true;
    const pool =
      mountSize === 'large'
        ? f.weapons.large
        : mountSize === 'medium'
          ? f.weapons.medium
          : f.weapons.small;
    if (!Array.isArray(pool) || pool.length === 0) return true;
    const resolvedWeaponId = HB.Data.resolveLegacyWeaponId(weaponId);
    return pool.indexOf(resolvedWeaponId) !== -1;
  }

  function isPresetAllowedForFaction(factionId, preset, shipDef) {
    if (!preset) return false;
    if (preset.primary || preset.secondary) {
      if (preset.primary && !isWeaponAllowedForFaction(factionId, preset.primary, 'small')) return false;
      if (preset.secondary && !isWeaponAllowedForFaction(factionId, preset.secondary, 'small')) return false;
      return true;
    }
    if (preset.mounts && shipDef && Array.isArray(shipDef.mounts)) {
      const mountSizeById = {};
      for (let i = 0; i < shipDef.mounts.length; i++) {
        mountSizeById[shipDef.mounts[i].id] = shipDef.mounts[i].size || 'medium';
      }
      const keys = Object.keys(preset.mounts);
      for (let i = 0; i < keys.length; i++) {
        const cfg = preset.mounts[keys[i]];
        const wid = cfg && (cfg.weaponId || cfg.weapon);
        if (!wid) continue;
        const sz = mountSizeById[keys[i]] || 'medium';
        if (!isWeaponAllowedForFaction(factionId, wid, sz)) return false;
      }
      return true;
    }
    return true;
  }

  function filterPresetIdsForFaction(factionId, presetsMap, hullId, unlockAll) {
    const allIds = presetsMap ? Object.keys(presetsMap) : [];
    if (unlockAll || allIds.length === 0) return allIds;
    const shipDef = HB.Data.getShipDef(hullId);
    const allowed = allIds.filter((pId) => isPresetAllowedForFaction(factionId || 'treaty', presetsMap[pId], shipDef));
    return allowed.length > 0 ? allowed : allIds;
  }

  function isSubsystemAllowedForFaction(factionId, slotId, optionId) {
    const f = getFaction(factionId);
    if (!f || !f.allowedSubsystems || !f.allowedSubsystems[slotId]) return true;
    return f.allowedSubsystems[slotId].indexOf(optionId) !== -1;
  }

  /**
   * 3-Team Diplomacy Evaluator.
   * - 'player' vs 'enemy' are always hostile.
   * - 'union' starts neutral/territorial (Stages 1-2) and only becomes hostile
   *   to whichever team provokes it — or both teams in Stage 3 ('hostile').
   */
  function areTeamsHostile(teamA, teamB, diplomacy) {
    if (!teamA || !teamB || teamA === teamB) return false;
    if ((teamA === 'player' && teamB === 'enemy') || (teamA === 'enemy' && teamB === 'player')) {
      return true;
    }
    const dip = diplomacy || null;
    if (!dip) return true;
    if (teamA === 'union' || teamB === 'union') {
      const other = teamA === 'union' ? teamB : teamA;
      if (other === 'player') return Boolean(dip.unionHostileToPlayer);
      if (other === 'enemy') return Boolean(dip.unionHostileToEnemy);
    }
    return true;
  }

  /**
   * Applies faction hull, thruster, 4-quadrant shield, and thermal identity cleanly onto a ship def copy.
   */
  function applyFactionToDef(shipDef, factionId) {
    const f = getFaction(factionId);
    if (!shipDef || !f || shipDef.isFreighter) return shipDef;
    const m = f.hullMods || {};
    const qm = f.quadShieldMods || {};
    const out = Object.assign({}, shipDef);
    out.factionId = f.id;
    out.factionName = f.name;
    out.factionShortName = f.shortName;
    if (f.shipNames && f.shipNames[shipDef.id]) {
      out.factionHullName = f.shipNames[shipDef.id];
    }

    if (!shipDef.isOrbitalBase) {
      out.maxHull = Math.round((out.maxHull || 170) * (m.maxHullMult || 1));
      out.mass = Math.round((out.mass || 100) * (m.massMult || 1));
      out.thrustForce = Math.round((out.thrustForce || 27000) * (m.thrustMult || 1));
      out.retroForce = Math.round((out.retroForce || 20000) * (m.thrustMult || 1));
      out.boostForce = Math.round((out.boostForce || 56000) * (m.boostForceMult || 1));
      out.maxCruiseSpeed = Math.round((out.maxCruiseSpeed || 350) * (m.maxCruiseSpeedMult || 1));
      out.maxBoostSpeed = Math.round((out.maxBoostSpeed || 540) * (m.maxBoostSpeedMult || 1));
      out.turnAccel = Number(((out.turnAccel || 17.5) * (m.turnRateMult || 1)).toFixed(2));
      out.maxTurnRate = Number(((out.maxTurnRate || 2.55) * (m.turnRateMult || 1)).toFixed(2));
      if (shipDef.directionalArmor) {
        const da = shipDef.directionalArmor;
        const hMult = m.maxHullMult || 1;
        const sideMult = hMult * (m.armorSideMult || 1);
        out.directionalArmor = Object.assign({}, da, {
          front: Math.round((da.front || 0) * hMult),
          left: Math.round((da.left || 0) * sideMult),
          right: Math.round((da.right || 0) * sideMult),
          rear: Math.round((da.rear || 0) * sideMult)
        });
      }
      if (shipDef.quadShields) {
        const qs = shipDef.quadShields;
        const hullDown = qs.downDuration || 5.5;
        const facDownDelta = qm.downDuration !== undefined ? qm.downDuration - 5.5 : 0;
        out.quadShields = Object.assign({}, qs, {
          front: Math.round((qs.front || 100) * (qm.front || 1)),
          left: Math.round((qs.left || 90) * (qm.left || 1)),
          right: Math.round((qs.right || 90) * (qm.right || 1)),
          rear: Math.round((qs.rear || 70) * (qm.rear || 1)),
          rechargePoolPerSec: Number(((qs.rechargePoolPerSec || 28) * (qm.rechargeMult || 1)).toFixed(2)),
          downDuration: Number(Math.max(4.2, hullDown + facDownDelta).toFixed(1)),
          highEnginesSpeedMult:
            qm.highEnginesSpeedMult !== undefined ? qm.highEnginesSpeedMult : qs.highEnginesSpeedMult || 1.25
        });
      }
    }

    out.maxEnergy = Math.round((out.maxEnergy || 100) * (m.maxEnergyMult || 1));
    out.energyRegenPerSec = Number(((out.energyRegenPerSec || 17) * (m.energyRegenMult || 1)).toFixed(2));

    if (out.hasShield && !shipDef.isOrbitalBase) {
      out.shieldUpkeepPerSec = Number(((out.shieldUpkeepPerSec || 11) * (m.shieldUpkeepMult || 1)).toFixed(2));
      out.shieldEnergyPerDamage = Number(((out.shieldEnergyPerDamage || 0.72) * (m.shieldEnergyPerDamageMult || 1)).toFixed(3));
      const baseDeg = HB.Math ? Math.round((out.frontArcHalfAngle || Math.PI * 0.5) * HB.Math.RAD_TO_DEG) : 90;
      const clampedDeg = Math.max(45, Math.min(135, baseDeg + (m.frontArcDeltaDeg || 0)));
      out.frontArcHalfAngle = clampedDeg * (Math.PI / 180);
    }

    return out;
  }

  HB.Factions = {
    PLAYABLE_ORDER,
    ALL_FACTION_ORDER,
    FACTIONS,
    LEGACY_FACTION_ID_MAP,
    resolveLegacyFactionId,
    getFaction,
    isWeaponAllowedForFaction,
    isPresetAllowedForFaction,
    filterPresetIdsForFaction,
    isSubsystemAllowedForFaction,
    areTeamsHostile,
    applyFactionToDef
  };
})(window);
