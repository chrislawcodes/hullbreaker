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
      tagline: 'Sleek Aerospace · Balanced 4-Quad Shields · 5.0s Recovery (4.5s Aegis)',
      reactorType: '5.0s Recovery (4.5s Aegis)',
      shieldType: 'Balanced 4-Quad Aegis',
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
        orbital_base_mk1: 'Treaty Relay Bastion'
      },
      hullMods: {
        maxHullMult: 0.86,
        massMult: 0.94,
        thrustMult: 1.05,
        boostForceMult: 1.03,
        maxCruiseSpeedMult: 1.04,
        maxBoostSpeedMult: 1.04,
        turnRateMult: 1.05,
        maxEnergyMult: 1.05,
        energyRegenMult: 1.10,
        shieldUpkeepMult: 0.85,
        shieldEnergyPerDamageMult: 0.84,
        frontArcDeltaDeg: 0
      },
      quadShieldMods: {
        front: 0.95,
        left: 0.96,
        right: 0.96,
        rear: 1.02,
        rechargeMult: 1.03,
        downDuration: 5.2,
        highEnginesSpeedMult: 1.30
      },
      defaultSubsystems: {
        reactor: 'harmonic_grid',
        engine: 'balanced',
        shield: 'phase_aegis',
        armor: 'standard'
      },
      allowedSubsystems: {
        reactor: ['balanced', 'high_capacity', 'fast_recharge', 'overclocked', 'harmonic_grid'],
        engine: ['balanced', 'agile', 'high_speed'],
        shield: ['standard', 'focused', 'wide_arc', 'phase_aegis'],
        armor: ['standard', 'light', 'heavy']
      },
      weapons: {
        small: ['plasma_cannon', 'energy_orb', 'ion_blaster', 'ballistic_stream', 'swarm_missile', 'dumbfire_rocket'],
        medium: [
          'railgun',
          'plasma_bolt',
          'particle_lance',
          'airburst_howitzer',
          'cloak_field',
          'mlrs_barrage',
          'shield_disruptor',
          'siphon_tether',
          'plasma_battery',
          'channeled_laser',
          'flak_cannon'
        ],
        large: ['mass_driver', 'photon_torpedo', 'heavy_lance', 'plasma_mortar', 'gravity_vortex', 'repulsor_cone', 'wild_weasel', 'capital_ion', 'tractor_beam']
      },
      defaultLoadouts: {
        fighter_mk1: ['plasma_cannon', 'swarm_missile'],
        bomber_mk1: {
          nose_gun: { weapon: 'plasma_cannon', group: 'primary' },
          strike_bay: { weapon: 'railgun', group: 'secondary' },
          tail_gunner: { weapon: 'ballistic_stream', group: 'auto' }
        },
        corvette_mk1: {
          bow_port: { weapon: 'plasma_bolt', group: 'primary' },
          bow_stbd: { weapon: 'shield_disruptor', group: 'secondary' },
          wing_port: { weapon: 'plasma_cannon', group: 'steady' },
          wing_stbd: { weapon: 'plasma_cannon', group: 'steady' },
          stern_port: { weapon: 'ballistic_stream', group: 'auto' },
          stern_stbd: { weapon: 'ballistic_stream', group: 'auto' }
        },
        frigate_mk1: {
          dorsal_fore: { weapon: 'plasma_battery', group: 'steady' },
          dorsal_mid: { weapon: 'mlrs_barrage', group: 'secondary' },
          broad_port: { weapon: 'railgun', group: 'primary' },
          broad_stbd: { weapon: 'railgun', group: 'primary' },
          pd_bow_port: { weapon: 'ballistic_stream', group: 'auto' },
          pd_bow_stbd: { weapon: 'ballistic_stream', group: 'auto' },
          pd_aft_port: { weapon: 'ballistic_stream', group: 'auto' },
          pd_aft_stbd: { weapon: 'ballistic_stream', group: 'auto' },
          pd_stern: { weapon: 'ballistic_stream', group: 'auto' }
        },
        destroyer_mk1: {
          prow_port: { weapon: 'railgun', group: 'primary' },
          prow_stbd: { weapon: 'railgun', group: 'primary' },
          dorsal_mid: { weapon: 'cloak_field', group: 'secondary' },
          steady_port: { weapon: 'plasma_battery', group: 'steady' },
          steady_stbd: { weapon: 'plasma_battery', group: 'steady' },
          pd_bow_port: { weapon: 'ballistic_stream', group: 'auto' },
          pd_bow_stbd: { weapon: 'ballistic_stream', group: 'auto' },
          pd_aft_port: { weapon: 'ballistic_stream', group: 'auto' },
          pd_aft_stbd: { weapon: 'ballistic_stream', group: 'auto' }
        },
        cruiser_mk1: {
          broad_port: { weapon: 'mass_driver', group: 'primary' },
          broad_stbd: { weapon: 'mass_driver', group: 'primary' },
          dorsal_mid: { weapon: 'gravity_vortex', group: 'secondary' },
          steady_port: { weapon: 'plasma_battery', group: 'steady' },
          steady_stbd: { weapon: 'plasma_battery', group: 'steady' },
          flak_aft: { weapon: 'flak_cannon', group: 'auto' },
          pd_bow_port: { weapon: 'ballistic_stream', group: 'auto' },
          pd_bow_stbd: { weapon: 'ballistic_stream', group: 'auto' },
          pd_mid_port: { weapon: 'ballistic_stream', group: 'auto' },
          pd_mid_stbd: { weapon: 'ballistic_stream', group: 'auto' },
          pd_aft_port: { weapon: 'ballistic_stream', group: 'auto' },
          pd_aft_stbd: { weapon: 'ballistic_stream', group: 'auto' }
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
      tagline: 'Gilded Ironclads · Heavy Fore & Flank Shields · Slow 5.6s Recovery',
      reactorType: 'Heavy Fore/Flank Shields',
      shieldType: 'Bastion 4-Quad Grid',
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
        orbital_base_mk1: 'Cinder Bastion'
      },
      hullMods: {
        maxHullMult: 1.28,
        massMult: 1.07,
        thrustMult: 0.97,
        boostForceMult: 0.96,
        maxCruiseSpeedMult: 0.96,
        maxBoostSpeedMult: 0.96,
        turnRateMult: 0.94,
        maxEnergyMult: 1.18,
        energyRegenMult: 0.95,
        shieldUpkeepMult: 1.08,
        shieldEnergyPerDamageMult: 0.94,
        frontArcDeltaDeg: 20
      },
      quadShieldMods: {
        front: 1.26,
        left: 1.24,
        right: 1.24,
        rear: 0.94,
        rechargeMult: 0.97,
        downDuration: 5.5,
        highEnginesSpeedMult: 1.30
      },
      defaultSubsystems: {
        reactor: 'liturgical_core',
        engine: 'balanced',
        shield: 'bastion_barrier',
        armor: 'heavy'
      },
      allowedSubsystems: {
        reactor: ['balanced', 'high_capacity', 'fast_recharge', 'overclocked', 'liturgical_core'],
        engine: ['balanced', 'agile', 'high_speed'],
        shield: ['standard', 'focused', 'wide_arc', 'bastion_barrier'],
        armor: ['heavy', 'standard', 'light']
      },
      weapons: {
        small: ['plasma_cannon', 'energy_orb', 'ion_blaster', 'ballistic_stream', 'dumbfire_rocket', 'drift_mine', 'shrapnel_cone'],
        medium: [
          'railgun',
          'siege_torpedo',
          'particle_lance',
          'plasma_bolt',
          'cloak_field',
          'flanker_missiles',
          'breacher_pod',
          'siphon_tether',
          'plasma_battery',
          'channeled_laser',
          'flak_cannon'
        ],
        large: ['mass_driver', 'photon_torpedo', 'heavy_lance', 'plasma_mortar', 'gravity_vortex', 'repulsor_cone', 'wild_weasel', 'capital_ion', 'tractor_beam']
      },
      defaultLoadouts: {
        fighter_mk1: ['plasma_cannon', 'dumbfire_rocket'],
        bomber_mk1: {
          nose_gun: { weapon: 'energy_orb', group: 'primary' },
          strike_bay: { weapon: 'siege_torpedo', group: 'secondary' },
          tail_gunner: { weapon: 'ballistic_stream', group: 'auto' }
        },
        corvette_mk1: {
          bow_port: { weapon: 'railgun', group: 'primary' },
          bow_stbd: { weapon: 'flanker_missiles', group: 'secondary' },
          wing_port: { weapon: 'plasma_cannon', group: 'steady' },
          wing_stbd: { weapon: 'plasma_cannon', group: 'steady' },
          stern_port: { weapon: 'ballistic_stream', group: 'auto' },
          stern_stbd: { weapon: 'ballistic_stream', group: 'auto' }
        },
        frigate_mk1: {
          dorsal_fore: { weapon: 'channeled_laser', group: 'steady' },
          dorsal_mid: { weapon: 'breacher_pod', group: 'secondary' },
          broad_port: { weapon: 'railgun', group: 'primary' },
          broad_stbd: { weapon: 'railgun', group: 'primary' },
          pd_bow_port: { weapon: 'ballistic_stream', group: 'auto' },
          pd_bow_stbd: { weapon: 'ballistic_stream', group: 'auto' },
          pd_aft_port: { weapon: 'ballistic_stream', group: 'auto' },
          pd_aft_stbd: { weapon: 'ballistic_stream', group: 'auto' },
          pd_stern: { weapon: 'shrapnel_cone', group: 'auto' }
        },
        destroyer_mk1: {
          prow_port: { weapon: 'siege_torpedo', group: 'primary' },
          prow_stbd: { weapon: 'siege_torpedo', group: 'primary' },
          dorsal_mid: { weapon: 'cloak_field', group: 'secondary' },
          steady_port: { weapon: 'channeled_laser', group: 'steady' },
          steady_stbd: { weapon: 'channeled_laser', group: 'steady' },
          pd_bow_port: { weapon: 'ballistic_stream', group: 'auto' },
          pd_bow_stbd: { weapon: 'ballistic_stream', group: 'auto' },
          pd_aft_port: { weapon: 'shrapnel_cone', group: 'auto' },
          pd_aft_stbd: { weapon: 'shrapnel_cone', group: 'auto' }
        },
        cruiser_mk1: {
          broad_port: { weapon: 'heavy_lance', group: 'primary' },
          broad_stbd: { weapon: 'heavy_lance', group: 'primary' },
          dorsal_mid: { weapon: 'repulsor_cone', group: 'secondary' },
          steady_port: { weapon: 'channeled_laser', group: 'steady' },
          steady_stbd: { weapon: 'channeled_laser', group: 'steady' },
          flak_aft: { weapon: 'flak_cannon', group: 'auto' },
          pd_bow_port: { weapon: 'ballistic_stream', group: 'auto' },
          pd_bow_stbd: { weapon: 'ballistic_stream', group: 'auto' },
          pd_mid_port: { weapon: 'ballistic_stream', group: 'auto' },
          pd_mid_stbd: { weapon: 'ballistic_stream', group: 'auto' },
          pd_aft_port: { weapon: 'shrapnel_cone', group: 'auto' },
          pd_aft_stbd: { weapon: 'shrapnel_cone', group: 'auto' }
        }
      }
    },

    freehold: {
      id: 'freehold',
      name: 'Farline',
      shortName: 'FARLINE',
      callsignPrefix: 'FARLINE',
      role: 'The Merchant Syndicate',
      playable: true,
      tagline: 'Industrial Kitbash · Tough Fore Shield · +38% High-Engines Burst',
      reactorType: '+38% HI-ENG Burst',
      shieldType: 'Fore-Heavy Baffle Grid',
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
        orbital_base_mk1: 'Pier Zero Redoubt'
      },
      hullMods: {
        maxHullMult: 1.05,
        armorSideMult: 1.06,
        massMult: 1.0,
        thrustMult: 1.06,
        boostForceMult: 1.14,
        maxCruiseSpeedMult: 1.03,
        maxBoostSpeedMult: 1.10,
        turnRateMult: 1.01,
        maxEnergyMult: 0.90,
        energyRegenMult: 0.93,
        shieldUpkeepMult: 1.16,
        shieldEnergyPerDamageMult: 1.22,
        frontArcDeltaDeg: -25
      },
      quadShieldMods: {
        front: 1.10,
        left: 0.88,
        right: 0.88,
        rear: 0.80,
        rechargeMult: 0.97,
        downDuration: 5.2,
        highEnginesSpeedMult: 1.38
      },
      defaultSubsystems: {
        reactor: 'surge_capacitor',
        engine: 'high_speed',
        shield: 'scrap_baffle',
        armor: 'standard'
      },
      allowedSubsystems: {
        reactor: ['balanced', 'high_capacity', 'fast_recharge', 'overclocked', 'surge_capacitor'],
        engine: ['high_speed', 'balanced', 'agile'],
        shield: ['standard', 'focused', 'wide_arc', 'scrap_baffle'],
        armor: ['standard', 'heavy', 'light']
      },
      weapons: {
        small: ['plasma_cannon', 'ion_blaster', 'ballistic_stream', 'shrapnel_cone', 'dumbfire_rocket', 'swarm_missile', 'drift_mine'],
        medium: [
          'twin_cannon',
          'siege_torpedo',
          'rocket_salvo',
          'plasma_jet',
          'cloak_field',
          'mlrs_barrage',
          'breacher_pod',
          'mine_launcher',
          'flechette_cannon',
          'heavy_rotary',
          'flak_cannon'
        ],
        large: ['mass_driver', 'photon_torpedo', 'heavy_lance', 'plasma_mortar', 'gravity_vortex', 'repulsor_cone', 'wild_weasel', 'capital_ion', 'tractor_beam']
      },
      defaultLoadouts: {
        fighter_mk1: ['plasma_cannon', 'dumbfire_rocket'],
        bomber_mk1: {
          nose_gun: { weapon: 'plasma_cannon', group: 'primary' },
          strike_bay: { weapon: 'siege_torpedo', group: 'secondary' },
          tail_gunner: { weapon: 'shrapnel_cone', group: 'auto' }
        },
        corvette_mk1: {
          bow_port: { weapon: 'twin_cannon', group: 'primary' },
          bow_stbd: { weapon: 'breacher_pod', group: 'secondary' },
          wing_port: { weapon: 'plasma_cannon', group: 'steady' },
          wing_stbd: { weapon: 'plasma_cannon', group: 'steady' },
          stern_port: { weapon: 'shrapnel_cone', group: 'auto' },
          stern_stbd: { weapon: 'shrapnel_cone', group: 'auto' }
        },
        frigate_mk1: {
          dorsal_fore: { weapon: 'heavy_rotary', group: 'steady' },
          dorsal_mid: { weapon: 'mlrs_barrage', group: 'secondary' },
          broad_port: { weapon: 'siege_torpedo', group: 'primary' },
          broad_stbd: { weapon: 'siege_torpedo', group: 'primary' },
          pd_bow_port: { weapon: 'ballistic_stream', group: 'auto' },
          pd_bow_stbd: { weapon: 'ballistic_stream', group: 'auto' },
          pd_aft_port: { weapon: 'shrapnel_cone', group: 'auto' },
          pd_aft_stbd: { weapon: 'shrapnel_cone', group: 'auto' },
          pd_stern: { weapon: 'shrapnel_cone', group: 'auto' }
        },
        destroyer_mk1: {
          prow_port: { weapon: 'twin_cannon', group: 'primary' },
          prow_stbd: { weapon: 'twin_cannon', group: 'primary' },
          dorsal_mid: { weapon: 'cloak_field', group: 'secondary' },
          steady_port: { weapon: 'heavy_rotary', group: 'steady' },
          steady_stbd: { weapon: 'heavy_rotary', group: 'steady' },
          pd_bow_port: { weapon: 'ballistic_stream', group: 'auto' },
          pd_bow_stbd: { weapon: 'ballistic_stream', group: 'auto' },
          pd_aft_port: { weapon: 'shrapnel_cone', group: 'auto' },
          pd_aft_stbd: { weapon: 'shrapnel_cone', group: 'auto' }
        },
        cruiser_mk1: {
          broad_port: { weapon: 'photon_torpedo', group: 'primary' },
          broad_stbd: { weapon: 'photon_torpedo', group: 'primary' },
          dorsal_mid: { weapon: 'wild_weasel', group: 'secondary' },
          steady_port: { weapon: 'heavy_rotary', group: 'steady' },
          steady_stbd: { weapon: 'heavy_rotary', group: 'steady' },
          flak_aft: { weapon: 'flak_cannon', group: 'auto' },
          pd_bow_port: { weapon: 'ballistic_stream', group: 'auto' },
          pd_bow_stbd: { weapon: 'ballistic_stream', group: 'auto' },
          pd_mid_port: { weapon: 'shrapnel_cone', group: 'auto' },
          pd_mid_stbd: { weapon: 'shrapnel_cone', group: 'auto' },
          pd_aft_port: { weapon: 'shrapnel_cone', group: 'auto' },
          pd_aft_stbd: { weapon: 'shrapnel_cone', group: 'auto' }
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
      reactorType: 'Balanced 5.0s Recovery',
      shieldType: 'Frontier 4-Quad Grid',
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
      quadShieldMods: {
        front: 1.05,
        left: 1.0,
        right: 1.0,
        rear: 0.90,
        rechargeMult: 1.0,
        downDuration: 5.0,
        highEnginesSpeedMult: 1.30
      },
      defaultSubsystems: {
        reactor: 'balanced',
        engine: 'agile',
        shield: 'standard',
        armor: 'heavy'
      },
      allowedSubsystems: {
        reactor: ['balanced', 'high_capacity', 'fast_recharge', 'overclocked'],
        engine: ['balanced', 'agile'],
        shield: ['standard', 'focused'],
        armor: ['heavy', 'standard']
      },
      weapons: {
        small: ['ballistic_stream', 'shrapnel_cone', 'drift_mine', 'dumbfire_rocket', 'plasma_cannon', 'ion_blaster'],
        medium: [
          'twin_cannon',
          'airburst_howitzer',
          'rocket_salvo',
          'siege_torpedo',
          'cloak_field',
          'mlrs_barrage',
          'mine_launcher',
          'flechette_cannon',
          'plasma_battery',
          'heavy_rotary',
          'flak_cannon'
        ],
        large: ['mass_driver', 'photon_torpedo', 'heavy_lance', 'plasma_mortar', 'gravity_vortex', 'repulsor_cone', 'wild_weasel', 'capital_ion', 'tractor_beam']
      },
      defaultLoadouts: {
        fighter_mk1: ['plasma_cannon', 'dumbfire_rocket'],
        bomber_mk1: {
          nose_gun: { weapon: 'plasma_cannon', group: 'primary' },
          strike_bay: { weapon: 'mlrs_barrage', group: 'secondary' },
          tail_gunner: { weapon: 'ballistic_stream', group: 'auto' }
        },
        corvette_mk1: {
          bow_port: { weapon: 'airburst_howitzer', group: 'primary' },
          bow_stbd: { weapon: 'mine_launcher', group: 'secondary' },
          wing_port: { weapon: 'plasma_cannon', group: 'steady' },
          wing_stbd: { weapon: 'plasma_cannon', group: 'steady' },
          stern_port: { weapon: 'ballistic_stream', group: 'auto' },
          stern_stbd: { weapon: 'ballistic_stream', group: 'auto' }
        },
        frigate_mk1: {
          dorsal_fore: { weapon: 'plasma_battery', group: 'steady' },
          dorsal_mid: { weapon: 'mlrs_barrage', group: 'secondary' },
          broad_port: { weapon: 'rocket_salvo', group: 'primary' },
          broad_stbd: { weapon: 'rocket_salvo', group: 'primary' },
          pd_bow_port: { weapon: 'ballistic_stream', group: 'auto' },
          pd_bow_stbd: { weapon: 'ballistic_stream', group: 'auto' },
          pd_aft_port: { weapon: 'ballistic_stream', group: 'auto' },
          pd_aft_stbd: { weapon: 'ballistic_stream', group: 'auto' },
          pd_stern: { weapon: 'shrapnel_cone', group: 'auto' }
        },
        destroyer_mk1: {
          prow_port: { weapon: 'siege_torpedo', group: 'primary' },
          prow_stbd: { weapon: 'siege_torpedo', group: 'primary' },
          dorsal_mid: { weapon: 'cloak_field', group: 'secondary' },
          steady_port: { weapon: 'plasma_battery', group: 'steady' },
          steady_stbd: { weapon: 'plasma_battery', group: 'steady' },
          pd_bow_port: { weapon: 'ballistic_stream', group: 'auto' },
          pd_bow_stbd: { weapon: 'ballistic_stream', group: 'auto' },
          pd_aft_port: { weapon: 'shrapnel_cone', group: 'auto' },
          pd_aft_stbd: { weapon: 'shrapnel_cone', group: 'auto' }
        },
        cruiser_mk1: {
          broad_port: { weapon: 'plasma_mortar', group: 'primary' },
          broad_stbd: { weapon: 'plasma_mortar', group: 'primary' },
          dorsal_mid: { weapon: 'gravity_vortex', group: 'secondary' },
          steady_port: { weapon: 'plasma_battery', group: 'steady' },
          steady_stbd: { weapon: 'plasma_battery', group: 'steady' },
          flak_aft: { weapon: 'flak_cannon', group: 'auto' },
          pd_bow_port: { weapon: 'ballistic_stream', group: 'auto' },
          pd_bow_stbd: { weapon: 'ballistic_stream', group: 'auto' },
          pd_mid_port: { weapon: 'shrapnel_cone', group: 'auto' },
          pd_mid_stbd: { weapon: 'shrapnel_cone', group: 'auto' },
          pd_aft_port: { weapon: 'shrapnel_cone', group: 'auto' },
          pd_aft_stbd: { weapon: 'shrapnel_cone', group: 'auto' }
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
    const pool =
      mountSize === 'large'
        ? f.weapons.large
        : mountSize === 'medium'
          ? f.weapons.medium
          : f.weapons.small;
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
        out.quadShields = Object.assign({}, qs, {
          front: Math.round((qs.front || 100) * (qm.front || 1)),
          left: Math.round((qs.left || 90) * (qm.left || 1)),
          right: Math.round((qs.right || 90) * (qm.right || 1)),
          rear: Math.round((qs.rear || 70) * (qm.rear || 1)),
          rechargePoolPerSec: Number(((qs.rechargePoolPerSec || 28) * (qm.rechargeMult || 1)).toFixed(2)),
          downDuration: qm.downDuration !== undefined ? qm.downDuration : qs.downDuration || 5.0,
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
    getFaction,
    isWeaponAllowedForFaction,
    isSubsystemAllowedForFaction,
    areTeamsHostile,
    applyFactionToDef
  };
})(window);
