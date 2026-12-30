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
        small: ['ballistic_stream', 'shrapnel_cone', 'dumbfire_rocket', 'swarm_missile'],
        medium: ['plasma_bolt', 'railgun', 'flanker_missiles', 'rocket_salvo', 'siphon_tether', 'heavy_rotary', 'plasma_battery'],
        large: ['photon_torpedo', 'mass_driver', 'spinal_siege', 'macross_swarm']
      },
      defaultLoadouts: {
        fighter_mk1: ['ballistic_stream', 'swarm_missile'],
        bomber_mk1: {
          nose_gun: { weapon: 'ballistic_stream', group: 'primary' },
          strike_bay: { weapon: 'rocket_salvo', group: 'secondary' }
        },
        corvette_mk1: {
          bow_port: { weapon: 'ballistic_stream', group: 'primary' },
          bow_stbd: { weapon: 'ballistic_stream', group: 'primary' },
          pod_port: { weapon: 'swarm_missile', group: 'secondary' },
          pod_stbd: { weapon: 'swarm_missile', group: 'secondary' }
        },
        frigate_mk1: {
          dorsal_fore: { weapon: 'plasma_battery', group: 'secondary_bank' },
          sec_aft: { weapon: 'plasma_battery', group: 'secondary_bank' },
          rmb_port: { weapon: 'flanker_missiles', group: 'secondary' },
          rmb_stbd: { weapon: 'flanker_missiles', group: 'secondary' },
          broad_port_fore: { weapon: 'railgun', group: 'primary' },
          broad_stbd_fore: { weapon: 'railgun', group: 'primary' }
        },
        destroyer_mk1: {
          prow_port: { weapon: 'railgun', group: 'primary' },
          prow_stbd: { weapon: 'railgun', group: 'primary' },
          prow_center: { weapon: 'railgun', group: 'primary' },
          rmb_port: { weapon: 'flanker_missiles', group: 'secondary' },
          rmb_stbd: { weapon: 'flanker_missiles', group: 'secondary' },
          steady_port: { weapon: 'heavy_rotary', group: 'secondary_bank' },
          steady_stbd: { weapon: 'heavy_rotary', group: 'secondary_bank' }
        },
        cruiser_mk1: {
          broad_port: { weapon: 'mass_driver', group: 'primary' },
          broad_stbd: { weapon: 'mass_driver', group: 'primary' },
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
        small: ['ballistic_stream', 'shrapnel_cone', 'dumbfire_rocket', 'swarm_missile'],
        medium: ['plasma_bolt', 'railgun', 'flanker_missiles', 'rocket_salvo', 'siphon_tether', 'heavy_rotary', 'plasma_battery'],
        large: ['photon_torpedo', 'mass_driver', 'spinal_siege', 'macross_swarm']
      },
      defaultLoadouts: {
        fighter_mk1: ['ballistic_stream', 'dumbfire_rocket'],
        bomber_mk1: {
          nose_gun: { weapon: 'shrapnel_cone', group: 'primary' },
          strike_bay: { weapon: 'rocket_salvo', group: 'secondary' }
        },
        corvette_mk1: {
          bow_port: { weapon: 'ballistic_stream', group: 'primary' },
          bow_stbd: { weapon: 'ballistic_stream', group: 'primary' },
          pod_port: { weapon: 'swarm_missile', group: 'secondary' },
          pod_stbd: { weapon: 'swarm_missile', group: 'secondary' }
        },
        frigate_mk1: {
          dorsal_fore: { weapon: 'plasma_battery', group: 'secondary_bank' },
          sec_aft: { weapon: 'plasma_battery', group: 'secondary_bank' },
          rmb_port: { weapon: 'siphon_tether', group: 'secondary' },
          rmb_stbd: { weapon: 'siphon_tether', group: 'secondary' },
          broad_port_fore: { weapon: 'plasma_bolt', group: 'primary' },
          broad_stbd_fore: { weapon: 'plasma_bolt', group: 'primary' }
        },
        destroyer_mk1: {
          prow_port: { weapon: 'plasma_bolt', group: 'primary' },
          prow_stbd: { weapon: 'plasma_bolt', group: 'primary' },
          prow_center: { weapon: 'plasma_bolt', group: 'primary' },
          rmb_port: { weapon: 'siphon_tether', group: 'secondary' },
          rmb_stbd: { weapon: 'siphon_tether', group: 'secondary' },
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
        fighter_mk1: 'Scrapper',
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
        small: ['ballistic_stream', 'shrapnel_cone', 'dumbfire_rocket', 'swarm_missile'],
        medium: ['plasma_bolt', 'railgun', 'flanker_missiles', 'rocket_salvo', 'siphon_tether', 'heavy_rotary', 'plasma_battery'],
        large: ['photon_torpedo', 'mass_driver', 'spinal_siege', 'macross_swarm']
      },
      defaultLoadouts: {
        fighter_mk1: ['shrapnel_cone', 'dumbfire_rocket'],
        bomber_mk1: {
          nose_gun: { weapon: 'ballistic_stream', group: 'primary' },
          strike_bay: { weapon: 'rocket_salvo', group: 'secondary' }
        },
        corvette_mk1: {
          bow_port: { weapon: 'shrapnel_cone', group: 'primary' },
          bow_stbd: { weapon: 'shrapnel_cone', group: 'primary' },
          pod_port: { weapon: 'dumbfire_rocket', group: 'secondary' },
          pod_stbd: { weapon: 'dumbfire_rocket', group: 'secondary' }
        },
        frigate_mk1: {
          dorsal_fore: { weapon: 'heavy_rotary', group: 'secondary_bank' },
          sec_aft: { weapon: 'heavy_rotary', group: 'secondary_bank' },
          rmb_port: { weapon: 'flanker_missiles', group: 'secondary' },
          rmb_stbd: { weapon: 'flanker_missiles', group: 'secondary' },
          broad_port_fore: { weapon: 'railgun', group: 'primary' },
          broad_stbd_fore: { weapon: 'railgun', group: 'primary' }
        },
        destroyer_mk1: {
          prow_port: { weapon: 'railgun', group: 'primary' },
          prow_stbd: { weapon: 'railgun', group: 'primary' },
          prow_center: { weapon: 'railgun', group: 'primary' },
          rmb_port: { weapon: 'flanker_missiles', group: 'secondary' },
          rmb_stbd: { weapon: 'flanker_missiles', group: 'secondary' },
          steady_port: { weapon: 'heavy_rotary', group: 'secondary_bank' },
          steady_stbd: { weapon: 'heavy_rotary', group: 'secondary_bank' }
        },
        cruiser_mk1: {
          broad_port: { weapon: 'photon_torpedo', group: 'primary' },
          broad_stbd: { weapon: 'photon_torpedo', group: 'primary' },
          dorsal_mid: { weapon: 'macross_swarm', group: 'secondary' },
          steady_port: { weapon: 'heavy_rotary', group: 'secondary_bank' },
          steady_stbd: { weapon: 'heavy_rotary', group: 'secondary_bank' },
          sec_aft: { weapon: 'heavy_rotary', group: 'secondary_bank' }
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
        small: ['ballistic_stream', 'shrapnel_cone', 'dumbfire_rocket', 'swarm_missile'],
        medium: ['plasma_bolt', 'railgun', 'flanker_missiles', 'rocket_salvo', 'siphon_tether', 'heavy_rotary', 'plasma_battery'],
        large: ['photon_torpedo', 'mass_driver', 'spinal_siege', 'macross_swarm']
      },
      defaultLoadouts: {
        fighter_mk1: ['shrapnel_cone', 'swarm_missile'],
        bomber_mk1: {
          nose_gun: { weapon: 'ballistic_stream', group: 'primary' },
          strike_bay: { weapon: 'rocket_salvo', group: 'secondary' }
        },
        corvette_mk1: {
          bow_port: { weapon: 'ballistic_stream', group: 'primary' },
          bow_stbd: { weapon: 'ballistic_stream', group: 'primary' },
          pod_port: { weapon: 'dumbfire_rocket', group: 'secondary' },
          pod_stbd: { weapon: 'dumbfire_rocket', group: 'secondary' }
        },
        frigate_mk1: {
          dorsal_fore: { weapon: 'heavy_rotary', group: 'secondary_bank' },
          sec_aft: { weapon: 'heavy_rotary', group: 'secondary_bank' },
          rmb_port: { weapon: 'flanker_missiles', group: 'secondary' },
          rmb_stbd: { weapon: 'flanker_missiles', group: 'secondary' },
          broad_port_fore: { weapon: 'plasma_bolt', group: 'primary' },
          broad_stbd_fore: { weapon: 'plasma_bolt', group: 'primary' }
        },
        destroyer_mk1: {
          prow_port: { weapon: 'railgun', group: 'primary' },
          prow_stbd: { weapon: 'railgun', group: 'primary' },
          prow_center: { weapon: 'railgun', group: 'primary' },
          rmb_port: { weapon: 'siphon_tether', group: 'secondary' },
          rmb_stbd: { weapon: 'siphon_tether', group: 'secondary' },
          steady_port: { weapon: 'heavy_rotary', group: 'secondary_bank' },
          steady_stbd: { weapon: 'heavy_rotary', group: 'secondary_bank' }
        },
        cruiser_mk1: {
          broad_port: { weapon: 'mass_driver', group: 'primary' },
          broad_stbd: { weapon: 'mass_driver', group: 'primary' },
          dorsal_mid: { weapon: 'macross_swarm', group: 'secondary' },
          steady_port: { weapon: 'heavy_rotary', group: 'secondary_bank' },
          steady_stbd: { weapon: 'heavy_rotary', group: 'secondary_bank' },
          sec_aft: { weapon: 'heavy_rotary', group: 'secondary_bank' }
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
    const resolvedWeaponId =
      HB.Data && typeof HB.Data.resolveLegacyWeaponId === 'function'
        ? HB.Data.resolveLegacyWeaponId(weaponId)
        : weaponId;
    return pool.indexOf(resolvedWeaponId) !== -1;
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
    isSubsystemAllowedForFaction,
    areTeamsHostile,
    applyFactionToDef
  };
})(window);
