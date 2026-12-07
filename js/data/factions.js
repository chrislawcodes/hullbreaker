(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  /**
   * Aravel System — 4-Faction Registry (Universe & Faction Bible Phase 1).
   * - 3 Playable Interstellar Navies: Bellar Treaty (lead), Meridian Concord, The Freehold
   * - 1 Neutral / Territorial AI-Only Local Militia: The Aravel Union
   *
   * Defines asymmetric hull modifiers, Universal Reactor Heat/Overheat profiles,
   * faction-exclusive Reactor & Shield tech access, weapon arsenals, and 3-team diplomacy.
   */
  const PLAYABLE_ORDER = ['treaty', 'concord', 'freehold'];
  const ALL_FACTION_ORDER = ['treaty', 'concord', 'freehold', 'union'];

  const FACTIONS = {
    treaty: {
      id: 'treaty',
      name: 'The Bellar Treaty',
      shortName: 'TREATY',
      callsignPrefix: 'BELLAR',
      role: 'The Rising Neighbor',
      playable: true,
      tagline: 'Sleek Aerospace · Harmonic Cooling · Precision Shields',
      reactorType: 'Harmonic Smart-Grid',
      shieldType: 'Phase-Tuned Aegis',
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
        corvette_mk1: 'Vanguard',
        frigate_mk1: 'Aegis',
        freighter_mk1: 'Osteron Skimmer',
        orbital_base_mk1: 'Treaty Relay Bastion'
      },
      hullMods: {
        maxHullMult: 0.92,
        massMult: 0.93,
        thrustMult: 1.06,
        boostForceMult: 1.03,
        maxCruiseSpeedMult: 1.07,
        maxBoostSpeedMult: 1.05,
        turnRateMult: 1.10,
        maxEnergyMult: 1.05,
        energyRegenMult: 1.10,
        shieldUpkeepMult: 0.85,
        shieldEnergyPerDamageMult: 0.84,
        frontArcDeltaDeg: 0
      },
      thermal: {
        maxHeat: 100,
        coolRatePerSec: 26,
        coolDelay: 0.30,
        energyWeaponHeatMult: 0.78,
        kineticWeaponHeatMult: 1.06,
        boostHeatPerSec: 15,
        shieldHitHeatFactor: 0.13,
        overheatResumeRatio: 0.50
      },
      defaultSubsystems: {
        reactor: 'harmonic_grid',
        engine: 'balanced',
        shield: 'phase_aegis',
        armor: 'standard'
      },
      allowedSubsystems: {
        reactor: ['harmonic_grid', 'balanced', 'fast_recharge', 'high_capacity'],
        engine: ['balanced', 'agile', 'high_speed'],
        shield: ['phase_aegis', 'standard', 'focused', 'wide_arc'],
        armor: ['standard', 'light', 'heavy']
      },
      weapons: {
        small: ['plasma_cannon', 'energy_orb', 'ballistic_stream', 'swarm_missile', 'dumbfire_rocket'],
        medium: ['particle_lance', 'channeled_laser', 'multi_arc_cannon', 'repulsor_cone', 'siphon_tether', 'railgun', 'flak_cannon']
      },
      defaultLoadouts: {
        fighter_mk1: ['plasma_cannon', 'ballistic_stream'],
        corvette_mk1: {
          bow_port: { weapon: 'particle_lance', group: 'primary' },
          bow_stbd: { weapon: 'particle_lance', group: 'primary' },
          dorsal_port: { weapon: 'channeled_laser', group: 'secondary' },
          dorsal_stbd: { weapon: 'channeled_laser', group: 'secondary' },
          pd_port: { weapon: 'ballistic_stream', group: 'auto' },
          pd_stbd: { weapon: 'ballistic_stream', group: 'auto' }
        },
        frigate_mk1: {
          bow_port: { weapon: 'particle_lance', group: 'primary' },
          bow_stbd: { weapon: 'particle_lance', group: 'primary' },
          dorsal_center: { weapon: 'multi_arc_cannon', group: 'primary' },
          mid_port: { weapon: 'channeled_laser', group: 'secondary' },
          mid_stbd: { weapon: 'channeled_laser', group: 'secondary' },
          aft_port: { weapon: 'repulsor_cone', group: 'secondary' },
          aft_stbd: { weapon: 'siphon_tether', group: 'secondary' },
          pd_port: { weapon: 'ballistic_stream', group: 'auto' },
          pd_stbd: { weapon: 'ballistic_stream', group: 'auto' }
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
      tagline: 'Gilded Ironclads · Heavy Cannons · High-Mass Thermal Core',
      reactorType: 'Liturgical Heavy-Core',
      shieldType: 'Bastion Fortress Barrier',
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
        corvette_mk1: 'Templar',
        frigate_mk1: 'Bastion',
        freighter_mk1: 'Concord Bulk Ore',
        orbital_base_mk1: 'Cinder Bastion'
      },
      hullMods: {
        maxHullMult: 1.22,
        massMult: 1.18,
        thrustMult: 0.94,
        boostForceMult: 0.92,
        maxCruiseSpeedMult: 0.92,
        maxBoostSpeedMult: 0.93,
        turnRateMult: 0.88,
        maxEnergyMult: 1.18,
        energyRegenMult: 0.92,
        shieldUpkeepMult: 1.12,
        shieldEnergyPerDamageMult: 0.94,
        frontArcDeltaDeg: 20
      },
      thermal: {
        maxHeat: 122,
        coolRatePerSec: 17,
        coolDelay: 0.50,
        energyWeaponHeatMult: 1.16,
        kineticWeaponHeatMult: 1.12,
        boostHeatPerSec: 20,
        shieldHitHeatFactor: 0.18,
        overheatResumeRatio: 0.58
      },
      defaultSubsystems: {
        reactor: 'liturgical_core',
        engine: 'balanced',
        shield: 'bastion_barrier',
        armor: 'heavy'
      },
      allowedSubsystems: {
        reactor: ['liturgical_core', 'balanced', 'high_capacity', 'fast_recharge'],
        engine: ['balanced', 'agile', 'high_speed'],
        shield: ['bastion_barrier', 'standard', 'wide_arc', 'focused'],
        armor: ['heavy', 'standard', 'light']
      },
      weapons: {
        small: ['plasma_cannon', 'energy_orb', 'ballistic_stream', 'drift_mine', 'shrapnel_cone'],
        medium: ['railgun', 'plasma_mortar', 'flak_cannon', 'particle_lance', 'heavy_rotary', 'siege_torpedo', 'repulsor_cone']
      },
      defaultLoadouts: {
        fighter_mk1: ['energy_orb', 'plasma_cannon'],
        corvette_mk1: {
          bow_port: { weapon: 'railgun', group: 'primary' },
          bow_stbd: { weapon: 'railgun', group: 'primary' },
          dorsal_port: { weapon: 'plasma_mortar', group: 'secondary' },
          dorsal_stbd: { weapon: 'flak_cannon', group: 'secondary' },
          pd_port: { weapon: 'ballistic_stream', group: 'auto' },
          pd_stbd: { weapon: 'ballistic_stream', group: 'auto' }
        },
        frigate_mk1: {
          bow_port: { weapon: 'railgun', group: 'primary' },
          bow_stbd: { weapon: 'railgun', group: 'primary' },
          dorsal_center: { weapon: 'particle_lance', group: 'primary' },
          mid_port: { weapon: 'plasma_mortar', group: 'secondary' },
          mid_stbd: { weapon: 'plasma_mortar', group: 'secondary' },
          aft_port: { weapon: 'flak_cannon', group: 'secondary' },
          aft_stbd: { weapon: 'heavy_rotary', group: 'secondary' },
          pd_port: { weapon: 'ballistic_stream', group: 'auto' },
          pd_stbd: { weapon: 'ballistic_stream', group: 'auto' }
        }
      }
    },

    freehold: {
      id: 'freehold',
      name: 'The Freehold',
      shortName: 'FREEHOLD',
      callsignPrefix: 'CORSAIR',
      role: 'The Opportunist Raiders',
      playable: true,
      tagline: 'Industrial Kitbash · Burst Boost · Close-Range Ordnance',
      reactorType: 'Jury-Rigged Surge Capacitor',
      shieldType: 'Scrap-Baffle Deflector',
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
        fighter_mk1: 'Jackal',
        corvette_mk1: 'Mule-Rig',
        frigate_mk1: 'Scrapper',
        freighter_mk1: 'Freehold Hauler',
        orbital_base_mk1: 'Scrapyard Redoubt'
      },
      hullMods: {
        maxHullMult: 1.06,
        massMult: 1.0,
        thrustMult: 1.08,
        boostForceMult: 1.18,
        maxCruiseSpeedMult: 1.04,
        maxBoostSpeedMult: 1.13,
        turnRateMult: 1.03,
        maxEnergyMult: 0.90,
        energyRegenMult: 0.93,
        shieldUpkeepMult: 1.16,
        shieldEnergyPerDamageMult: 1.22,
        frontArcDeltaDeg: -25
      },
      thermal: {
        maxHeat: 88,
        coolRatePerSec: 19,
        coolDelay: 0.44,
        energyWeaponHeatMult: 1.22,
        kineticWeaponHeatMult: 0.80,
        boostHeatPerSec: 21,
        shieldHitHeatFactor: 0.24,
        overheatResumeRatio: 0.54
      },
      defaultSubsystems: {
        reactor: 'surge_capacitor',
        engine: 'high_speed',
        shield: 'scrap_baffle',
        armor: 'standard'
      },
      allowedSubsystems: {
        reactor: ['surge_capacitor', 'balanced', 'fast_recharge', 'high_capacity'],
        engine: ['high_speed', 'balanced', 'agile'],
        shield: ['scrap_baffle', 'standard', 'focused', 'wide_arc'],
        armor: ['standard', 'heavy', 'light']
      },
      weapons: {
        small: ['ballistic_stream', 'shrapnel_cone', 'dumbfire_rocket', 'swarm_missile', 'drift_mine'],
        medium: ['heavy_rotary', 'flak_cannon', 'siege_torpedo', 'mlrs_barrage', 'gravity_vortex', 'plasma_mortar', 'siphon_tether']
      },
      defaultLoadouts: {
        fighter_mk1: ['shrapnel_cone', 'dumbfire_rocket'],
        corvette_mk1: {
          bow_port: { weapon: 'siege_torpedo', group: 'primary' },
          bow_stbd: { weapon: 'siege_torpedo', group: 'primary' },
          dorsal_port: { weapon: 'heavy_rotary', group: 'secondary' },
          dorsal_stbd: { weapon: 'flak_cannon', group: 'secondary' },
          pd_port: { weapon: 'shrapnel_cone', group: 'auto' },
          pd_stbd: { weapon: 'ballistic_stream', group: 'auto' }
        },
        frigate_mk1: {
          bow_port: { weapon: 'siege_torpedo', group: 'primary' },
          bow_stbd: { weapon: 'siege_torpedo', group: 'primary' },
          dorsal_center: { weapon: 'mlrs_barrage', group: 'primary' },
          mid_port: { weapon: 'heavy_rotary', group: 'secondary' },
          mid_stbd: { weapon: 'heavy_rotary', group: 'secondary' },
          aft_port: { weapon: 'flak_cannon', group: 'secondary' },
          aft_stbd: { weapon: 'gravity_vortex', group: 'secondary' },
          pd_port: { weapon: 'shrapnel_cone', group: 'auto' },
          pd_stbd: { weapon: 'ballistic_stream', group: 'auto' }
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
      tagline: 'Frontier Workhorses · Short-Range Ambush · Fortified Stations',
      reactorType: 'Industrial Dockyard Core',
      shieldType: 'Surplus Concord Baffle',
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
        corvette_mk1: 'Hearth Picket',
        frigate_mk1: 'Dusk Gun-Barge',
        freighter_mk1: 'Hearth Grain Tender',
        orbital_base_mk1: 'Union Defense Platform'
      },
      hullMods: {
        maxHullMult: 1.15,
        massMult: 1.08,
        thrustMult: 0.96,
        boostForceMult: 0.94,
        maxCruiseSpeedMult: 0.94,
        maxBoostSpeedMult: 0.94,
        turnRateMult: 1.0,
        maxEnergyMult: 1.0,
        energyRegenMult: 1.05,
        shieldUpkeepMult: 0.95,
        shieldEnergyPerDamageMult: 1.0,
        frontArcDeltaDeg: -10
      },
      thermal: {
        maxHeat: 112,
        coolRatePerSec: 23,
        coolDelay: 0.36,
        energyWeaponHeatMult: 1.04,
        kineticWeaponHeatMult: 0.86,
        boostHeatPerSec: 16,
        shieldHitHeatFactor: 0.15,
        overheatResumeRatio: 0.50
      },
      defaultSubsystems: {
        reactor: 'balanced',
        engine: 'agile',
        shield: 'standard',
        armor: 'heavy'
      },
      allowedSubsystems: {
        reactor: ['balanced', 'high_capacity', 'fast_recharge'],
        engine: ['balanced', 'agile'],
        shield: ['standard', 'focused'],
        armor: ['heavy', 'standard']
      },
      weapons: {
        small: ['ballistic_stream', 'shrapnel_cone', 'drift_mine', 'dumbfire_rocket', 'plasma_cannon'],
        medium: ['flak_cannon', 'repulsor_cone', 'heavy_rotary', 'plasma_mortar', 'siege_torpedo']
      },
      defaultLoadouts: {
        fighter_mk1: ['ballistic_stream', 'shrapnel_cone'],
        corvette_mk1: {
          bow_port: { weapon: 'flak_cannon', group: 'primary' },
          bow_stbd: { weapon: 'flak_cannon', group: 'primary' },
          dorsal_port: { weapon: 'heavy_rotary', group: 'secondary' },
          dorsal_stbd: { weapon: 'repulsor_cone', group: 'secondary' },
          pd_port: { weapon: 'ballistic_stream', group: 'auto' },
          pd_stbd: { weapon: 'shrapnel_cone', group: 'auto' }
        },
        frigate_mk1: {
          bow_port: { weapon: 'flak_cannon', group: 'primary' },
          bow_stbd: { weapon: 'flak_cannon', group: 'primary' },
          dorsal_center: { weapon: 'plasma_mortar', group: 'primary' },
          mid_port: { weapon: 'heavy_rotary', group: 'secondary' },
          mid_stbd: { weapon: 'heavy_rotary', group: 'secondary' },
          aft_port: { weapon: 'repulsor_cone', group: 'secondary' },
          aft_stbd: { weapon: 'siege_torpedo', group: 'secondary' },
          pd_port: { weapon: 'ballistic_stream', group: 'auto' },
          pd_stbd: { weapon: 'shrapnel_cone', group: 'auto' }
        }
      }
    }
  };

  function getFaction(id) {
    return FACTIONS[id] || FACTIONS.treaty;
  }

  function isWeaponAllowedForFaction(factionId, weaponId, mountSize) {
    const f = getFaction(factionId);
    if (!f || !f.weapons) return true;
    const pool = mountSize === 'medium' ? f.weapons.medium : f.weapons.small;
    if (!Array.isArray(pool) || pool.length === 0) return true;
    return pool.indexOf(weaponId) !== -1;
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
   * Applies faction hull, thruster, shield, and thermal identity cleanly onto a ship def copy.
   */
  function applyFactionToDef(shipDef, factionId) {
    const f = getFaction(factionId);
    if (!shipDef || !f || shipDef.isFreighter) return shipDef;
    const m = f.hullMods || {};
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

    out.thermal = Object.assign({}, f.thermal);
    return out;
  }

  HB.Factions = {
    PLAYABLE_ORDER,
    ALL_FACTION_ORDER,
    FACTIONS,
    getFaction,
    isWeaponAllowedForFaction,
    isSubsystemAllowedForFaction,
    areTeamsHostile,
    applyFactionToDef
  };
})(window);
