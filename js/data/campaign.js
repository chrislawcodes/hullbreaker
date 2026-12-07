(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  /**
   * Aravel System Campaign Data Registry (Phase 2 + Phase 3).
   * - 15 celestial locations across a vast true-feel solar system (0.4 AU -> 9.6 AU)
   * - Slow turn-based Keplerian orbits (inner worlds orbit faster than outer rim)
   * - Massive Cinder Belt with 2 Public Crossings (Cinder Crossing & Lantern Cut),
   *   1 Public Drydock (Dusk Yard), 1 Hidden Repulsor Cut (The Quiet), and
   *   1 Secret Freehold Hub (The Scrapyard — starts hidden under Fog of War)
   * - 5-Resource Behind-the-Scenes Living Economy & 4 Dynamic Freighter Lanes
   * - Act 1 Vertical Slice: 8 escalating Bellar Treaty "Cold Peace" missions
   */

  const RESOURCE_IDS = ['food', 'fuel', 'metals', 'parts', 'cores'];

  const RESOURCES = {
    food: {
      id: 'food',
      name: 'Food & Water',
      shortName: 'FOOD',
      color: '#4ade80',
      shortageLabel: 'LOW MORALE',
      combatEffectDesc: 'Enemy garrisons lose cohesion faster (-10% enemy accuracy / earlier break)',
      producers: {
        hearth: { owner: 'union', weight: 5 },
        osteron: { owner: 'treaty', weight: 4 },
        sarn: { owner: 'concord', weight: 2 },
        scrapyard: { owner: 'freehold', weight: 2 }
      }
    },
    fuel: {
      id: 'fuel',
      name: 'Reactor Fuel',
      shortName: 'FUEL',
      color: '#38bdf8',
      shortageLabel: 'FUEL SHORTAGE',
      combatEffectDesc: 'Enemy ships run lean (-12% boost speed & slower reinforcement response)',
      producers: {
        osteron: { owner: 'treaty', weight: 6 },
        sarn: { owner: 'concord', weight: 3 },
        gate: { owner: 'concord', weight: 3 },
        wake: { owner: 'freehold', weight: 2 }
      }
    },
    metals: {
      id: 'metals',
      name: 'Heavy Metals',
      shortName: 'METALS',
      color: '#f97316',
      shortageLabel: 'PATCHED HULLS',
      combatEffectDesc: 'Enemy fields patched armor (-14% enemy hull integrity)',
      producers: {
        rost: { owner: 'concord', weight: 6 },
        pell: { owner: 'union', weight: 3 },
        scrapyard: { owner: 'freehold', weight: 3 }
      }
    },
    parts: {
      id: 'parts',
      name: 'Parts & Ammo',
      shortName: 'PARTS',
      color: '#facc15',
      shortageLabel: 'RATIONED AMMO',
      combatEffectDesc: 'Enemy racks under-supplied (-14% enemy fire rate)',
      producers: {
        hearth: { owner: 'union', weight: 5 },
        dusk_yard: { owner: 'union', weight: 5 },
        sarn: { owner: 'concord', weight: 3 },
        osteron: { owner: 'treaty', weight: 2 }
      }
    },
    cores: {
      id: 'cores',
      name: 'High-Tech Cores',
      shortName: 'CORES',
      color: '#c084fc',
      shortageLabel: 'WORN CAPACITORS',
      combatEffectDesc: 'Enemy shields drain +18% faster & reactor recharge -12%',
      producers: {
        gate: { owner: 'concord', weight: 5 },
        pell: { owner: 'union', weight: 4 },
        umber: { owner: 'concord', weight: 3 },
        scrapyard: { owner: 'freehold', weight: 2 }
      }
    }
  };

  /**
   * 15 Aravel System Nodes in vast-scale polar map coordinates:
   * - r: normalized system radius (0.13 inner core -> 0.40..0.56 wide Cinder Belt -> 0.73..0.97 outer rim)
   * - a: initial orbital angle in radians
   * - orbitDegPerTurn: slow Keplerian orbital advance per campaign turn (+5 days)
   * - au: flavor astronomical distance for tactical chart readouts
   */
  const SECTORS = [
    // --- INNER CORE (0.4 - 1.3 AU, tight warm orbits) ---
    {
      id: 'rost',
      name: 'Rost',
      subtitle: 'Aravel I · Iron Strip Mines',
      zone: 'INNER CORE',
      au: 0.45,
      r: 0.14,
      a: -2.35,
      orbitDegPerTurn: 11.5,
      size: 7.5,
      color: '#d97757',
      initialOwner: 'concord',
      initialRevealed: true,
      arena: 'planet',
      primaryResource: 'metals',
      desc: 'Scorched, airless iron-slag planet hugging Aravel. Held by an under-supplied Concord skeleton garrison — prime early raid target when its orbit aligns.'
    },
    {
      id: 'hearth',
      name: 'Hearth',
      subtitle: 'Aravel II · Union Homeworld',
      zone: 'INNER CORE',
      au: 0.92,
      r: 0.20,
      a: -0.58,
      orbitDegPerTurn: 7.5,
      size: 10.5,
      color: '#4ade80',
      initialOwner: 'union',
      initialRevealed: true,
      arena: 'planet',
      primaryResource: 'food',
      desc: 'Agricultural breadbasket and factory hub of the Aravel locals. Guarded by stubborn octagonal Union orbital defense platforms.'
    },
    {
      id: 'pell',
      name: 'Pell & Grit',
      subtitle: 'Red-Rock + Rare Ore Moon',
      zone: 'INNER CORE',
      au: 1.35,
      r: 0.25,
      a: 1.62,
      orbitDegPerTurn: 5.5,
      size: 8.5,
      color: '#c27a56',
      initialOwner: 'union',
      initialRevealed: true,
      arena: 'planet',
      primaryResource: 'cores',
      desc: 'Wind-scoured frontier domes on Pell with scarred moon Grit refining critical reactor electronics near the inner belt edge.'
    },

    // --- MASSIVE CINDER BELT (2.2 - 3.6 AU, wide rocky band wrapping 360°) ---
    {
      id: 'cinder_crossing',
      name: 'Cinder Crossing',
      subtitle: 'Public Imperial Tollway',
      zone: 'CINDER BELT',
      beltPassage: 'PUBLIC HIGHWAY · Concord Armored Tollway (All Hulls)',
      isPublicCrossing: true,
      au: 2.75,
      r: 0.47,
      a: -1.08,
      orbitDegPerTurn: 2.8,
      size: 9.5,
      color: '#fb7185',
      initialOwner: 'concord',
      initialRevealed: true,
      arena: 'asteroids',
      primaryResource: 'fuel',
      desc: 'The heavily armored imperial highway through the Cinder Belt, kept clear for bulk tankers and capital fleets — for a steep Concord toll.'
    },
    {
      id: 'lantern_cut',
      name: 'Lantern Cut',
      subtitle: 'Public Union Crossing · Clearing Satellites',
      zone: 'CINDER BELT',
      beltPassage: 'PUBLIC CROSSING · Union Asteroid-Clearing Satellites (Collapses if disrupted!)',
      isPublicCrossing: true,
      au: 2.80,
      r: 0.48,
      a: 2.15,
      orbitDegPerTurn: 2.8,
      size: 9.5,
      color: '#34d399',
      initialOwner: 'union',
      initialRevealed: true,
      arena: 'asteroids',
      beltCrossing: 'lantern_cut',
      primaryResource: 'parts',
      desc: 'A second public commercial channel blasted by Aravel miners on the far side of the belt. Kept open by Union kinetic satellites shooting incoming rocks — if fighting diverts or destroys the satellites, the cut collapses!'
    },
    {
      id: 'dusk_yard',
      name: 'Dusk Yard',
      subtitle: 'Public Hub · Capital Drydock',
      zone: 'CINDER BELT',
      beltPassage: 'PUBLIC DRYDOCK · Union Capital Berth (Open in Stage 1)',
      au: 2.45,
      r: 0.43,
      a: -2.88,
      orbitDegPerTurn: 3.0,
      size: 10.0,
      color: '#a3b8cc',
      initialOwner: 'union',
      initialRevealed: true,
      arena: 'asteroids',
      primaryResource: 'parts',
      desc: 'Hollowed-out dwarf planet on the belt’s inner edge housing Aravel’s only zero-G drydock capable of overhauling capital warships.'
    },
    {
      id: 'quiet',
      name: 'The Quiet',
      subtitle: 'Hidden Repulsor Cut · Rocky Mouths',
      zone: 'CINDER BELT',
      beltPassage: 'SECRET REPULSOR CUT · Hidden Inner Channel · Asteroids Choke Both Mouths',
      au: 2.95,
      r: 0.50,
      a: 2.75,
      orbitDegPerTurn: 2.7,
      size: 8.0,
      color: '#7dd3fc',
      initialOwner: 'unclaimed',
      initialRevealed: true,
      arena: 'asteroids',
      beltCrossing: 'quiet_repulsor',
      primaryResource: 'cores',
      desc: 'A covert belt passage kept open by a handful of quiet, modern Repulsor-Wave satellites. Both inner and outer mouths are left choked with natural rocks so the cleared tunnel inside stays invisible to system sensors.'
    },
    {
      id: 'scrapyard',
      name: 'The Scrapyard',
      subtitle: 'Secret Freehold Chop-Shop',
      zone: 'CINDER BELT (SECRET)',
      beltPassage: 'SECRET RAIDER BASE · Uncharted Freehold Salvage Maze',
      au: 3.15,
      r: 0.52,
      a: 0.52,
      orbitDegPerTurn: 2.6,
      size: 8.5,
      color: '#f59e0b',
      initialOwner: 'freehold',
      initialRevealed: false, // Secret! Hidden under Fog of War until uncovered in Act 1
      arena: 'asteroids',
      primaryResource: 'parts',
      desc: 'Hidden deep inside the dense outer rim of the Cinder Belt. Nobody outside the Freehold knows its coordinates—until recon tracks armed haulers back to its secret dry-slips.'
    },

    // --- VAST OUTER RIM (5.4 - 9.6 AU, cold distant frontier) ---
    {
      id: 'osteron',
      name: 'Osteron',
      subtitle: 'Treaty Home · Storm Fuel Skimmers',
      zone: 'OUTER RIM',
      au: 5.8,
      r: 0.74,
      a: 2.82,
      orbitDegPerTurn: 1.5,
      size: 13.5,
      color: '#34d399',
      initialOwner: 'treaty',
      initialRevealed: true,
      arena: 'planet',
      primaryResource: 'fuel',
      desc: 'Colossal green gas giant far across the belt where The Bellar Treaty operates storm-cloud fuel skimmers under commercial charter with local ice-moon crews.'
    },
    {
      id: 'jags',
      name: 'The Jags',
      subtitle: 'Uncharted Tumbling Ice Field',
      zone: 'OUTER RIM (FOG)',
      au: 6.1,
      r: 0.76,
      a: -2.42,
      orbitDegPerTurn: 1.4,
      size: 7.0,
      color: '#64748b',
      initialOwner: 'unclaimed',
      initialRevealed: false,
      arena: 'asteroids',
      primaryResource: 'fuel',
      desc: 'Treacherous tumbling ice-and-rock field drifting between Osteron and Sarn. Dimmed until scout probes map its safe lanes.'
    },
    {
      id: 'umber',
      name: 'Umber',
      subtitle: 'Sensor Relay · Dark-Side Drop',
      zone: 'OUTER RIM',
      au: 6.8,
      r: 0.80,
      a: -1.78,
      orbitDegPerTurn: 1.3,
      size: 8.0,
      color: '#475569',
      initialOwner: 'concord',
      initialRevealed: true,
      arena: 'planet',
      primaryResource: 'cores',
      desc: 'Pitch-black outer rock. Concord runs a long-range Sensor Relay on its sunlit face while raw-jumping smugglers slip behind its dark side.'
    },
    {
      id: 'sarn',
      name: 'Sarn & Nadir',
      subtitle: 'Concord Naval HQ & Foundry',
      zone: 'OUTER RIM',
      au: 7.4,
      r: 0.84,
      a: -0.52,
      orbitDegPerTurn: 1.15,
      size: 13.0,
      color: '#93c5fd',
      initialOwner: 'concord',
      initialRevealed: true,
      arena: 'planet',
      primaryResource: 'parts',
      desc: 'Pale ringed ice giant whose frozen moon Nadir houses the Concord’s isolated central naval anchorage and exhausted command staff.'
    },
    {
      id: 'isk',
      name: 'Isk',
      subtitle: 'Uncharted Tilted Ice Dwarf',
      zone: 'OUTER RIM (FOG)',
      au: 8.6,
      r: 0.90,
      a: 1.45,
      orbitDegPerTurn: 0.9,
      size: 7.0,
      color: '#64748b',
      initialOwner: 'unclaimed',
      initialRevealed: false,
      arena: 'open',
      primaryResource: 'cores',
      desc: 'Pitch-black outer ice dwarf on a lonely eccentric orbit — blank staging rock for secret forward listening posts.'
    },
    {
      id: 'wake',
      name: 'The Wake',
      subtitle: 'Uncharted Outer Comet Cloud',
      zone: 'OUTER RIM (FOG)',
      au: 9.0,
      r: 0.92,
      a: 2.10,
      orbitDegPerTurn: 0.85,
      size: 7.5,
      color: '#64748b',
      initialOwner: 'freehold',
      initialRevealed: false,
      arena: 'asteroids',
      primaryResource: 'fuel',
      desc: 'Untracked icy comet cloud drifting along the system rim where Freehold tankers crack crude fuel and blockade-runners make raw jumps.'
    },
    {
      id: 'gate',
      name: 'Aravel Gate',
      subtitle: 'Ancient Hyperlane Relic',
      zone: 'OUTER RIM',
      au: 9.6,
      r: 0.96,
      a: 0.20,
      orbitDegPerTurn: 0.7,
      size: 12.0,
      color: '#c084fc',
      isGate: true,
      initialOwner: 'concord',
      initialRevealed: true,
      arena: 'open',
      primaryResource: 'cores',
      desc: 'Irreplaceable alien transit ring floating far out in the cold deep, encrusted in Concord floodlights, control rigs, and heavy guns.'
    }
  ];

  const SECTOR_BY_ID = {};
  SECTORS.forEach((s) => {
    SECTOR_BY_ID[s.id] = s;
  });

  /**
   * 4 Automated Freighter Trade Lanes (Phase 3 Living Economy).
   * Lanes marked usesPublicCrossing automatically route through whichever open
   * public belt crossing (Cinder Crossing vs Lantern Cut) is best aligned!
   */
  const TRADE_LANES = [
    {
      id: 'fuel_spine',
      name: 'The Fuel Spine',
      resource: 'fuel',
      ownerFaction: 'concord',
      color: '#38bdf8',
      dashed: false,
      usesPublicCrossing: true,
      endpoints: ['osteron', 'hearth'],
      nodes: ['osteron', 'lantern_cut', 'hearth'],
      raidTitle: 'Raid Fuel Spine Tankers',
      raidDesc: 'Ambush a Concord gas tanker run crossing the belt to cut imperial Reactor Fuel.'
    },
    {
      id: 'ore_run',
      name: 'The Ore Run',
      resource: 'metals',
      ownerFaction: 'concord',
      color: '#f97316',
      dashed: false,
      nodes: ['rost', 'hearth', 'pell', 'dusk_yard'],
      raidTitle: 'Intercept Ore Run Barges',
      raidDesc: 'Hit an armored iron-ore shipment departing Rost to starve enemy Heavy Metals.'
    },
    {
      id: 'factory_loop',
      name: 'The Factory Loop',
      resource: 'parts',
      ownerFaction: 'concord',
      color: '#facc15',
      dashed: false,
      usesPublicCrossing: true,
      endpoints: ['dusk_yard', 'sarn'],
      nodes: ['hearth', 'dusk_yard', 'cinder_crossing', 'sarn'],
      raidTitle: 'Disrupt Factory Loop Freighters',
      raidDesc: 'Raid military munitions haulers bound for Nadir Base to ration enemy Parts & Ammo.'
    },
    {
      id: 'shadow_lane',
      name: 'The Shadow Lane',
      resource: 'cores',
      ownerFaction: 'freehold',
      color: '#c084fc',
      dashed: true,
      nodes: ['umber', 'quiet', 'osteron'],
      raidTitle: 'Ambush Shadow-Lane Smugglers',
      raidDesc: 'Intercept transponder-off couriers threading The Quiet to deny enemy High-Tech Cores.'
    }
  ];

  /**
   * Act 1 Vertical Slice: The Bellar Treaty — 8 Escalating Cold Peace Missions.
   */
  const ACT1_MISSIONS = [
    {
      id: 'm1_skimmer_defense',
      order: 1,
      code: 'OP-01',
      title: 'Storm Skimmer Defense',
      sectorId: 'osteron',
      mode: 'skirmish',
      arena: 'planet',
      enemyFaction: 'freehold',
      unionPresence: 'none',
      recommendedHull: 'fighter_mk1',
      forcePlayerHull: 'fighter_mk1',
      allyFleet: { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 0 },
      enemyFleet: { fighter_mk1: 2, corvette_mk1: 0, frigate_mk1: 0 },
      enemySkill: 'rookie',
      allySkill: 'veteran',
      teachingTag: 'FLIGHT · BANKING · WEAPON POLARITY',
      briefing:
        'Unmarked Freehold Scrapper fighters are harassing our Osteron storm skimmers. Launch in a Kestrel Fighter—Fighters carry zero shields, so keep moving, use space glide, and hammer bare hulls with Amber Kinetic fire.',
      commsQuote: '"Osteron Control: Transponders dark on two inbound bogeys. Keep them off our skimmers, Lieutenant."',
      rewards: {
        unionTrustDelta: 6,
        unlockHull: null,
        flipSector: null,
        disruptResource: null,
        revealSectors: []
      }
    },
    {
      id: 'm2_silent_staging',
      order: 2,
      code: 'OP-02',
      title: 'Thread The Quiet',
      sectorId: 'quiet',
      mode: 'skirmish',
      arena: 'asteroids',
      beltCrossing: 'quiet_repulsor',
      enemyFaction: 'freehold',
      unionPresence: 'none',
      recommendedHull: 'fighter_mk1',
      forcePlayerHull: null,
      allyFleet: { fighter_mk1: 1, corvette_mk1: 0, frigate_mk1: 0 },
      enemyFleet: { fighter_mk1: 2, corvette_mk1: 1, frigate_mk1: 0 },
      enemySkill: 'rookie',
      allySkill: 'veteran',
      teachingTag: 'REPULSOR BELT CUT · ROCKY MOUTHS',
      briefing:
        'Slip through The Quiet—a covert belt tunnel kept open by silent Repulsor-Wave satellites, with natural rock barriers choking both mouths so neither inner nor outer sensors can spot the channel. Clear out Freehold scouts inside.',
      commsQuote: '"Treaty Intel: Watch those repulsor buoys shove rocks clear—thread the asteroid mouth and hit that Mule-Rig from the flank."',
      rewards: {
        unionTrustDelta: 4,
        unlockHull: 'corvette_mk1',
        flipSector: { sectorId: 'quiet', owner: 'treaty' },
        disruptResource: null,
        revealSectors: ['jags']
      }
    },
    {
      id: 'm3_lantern_cut_flashpoint',
      order: 3,
      code: 'OP-03',
      title: 'Lantern Cut Flashpoint',
      sectorId: 'lantern_cut',
      mode: 'skirmish',
      arena: 'asteroids',
      beltCrossing: 'lantern_cut',
      enemyFaction: 'freehold',
      unionPresence: 'neutral',
      recommendedHull: 'corvette_mk1',
      forcePlayerHull: null,
      allyFleet: { fighter_mk1: 1, corvette_mk1: 0, frigate_mk1: 0 },
      enemyFleet: { fighter_mk1: 2, corvette_mk1: 1, frigate_mk1: 0 },
      enemySkill: 'veteran',
      allySkill: 'veteran',
      teachingTag: 'Q-SHIELDS · CLEARING SATS · UNION DIPLOMACY',
      briefing:
        'Take command of your new Vanguard Corvette inside Lantern Cut. Union satellites here continuously shoot drifting asteroids to keep the public passage open—repel Freehold raiders WITHOUT provoking the Union or letting the clearing satellites go offline and collapse the cut!',
      commsQuote: '"Lantern Control: Keep stray fire off our clearing buoys, Bellar! If those guns swing onto warships, the rocks will seal this channel!"',
      rewards: {
        unionTrustDelta: 10,
        unlockHull: null,
        flipSector: null,
        disruptResource: { resource: 'cores', faction: 'freehold', turns: 2 },
        revealSectors: ['scrapyard']
      }
    },
    {
      id: 'm4_rost_gantry',
      order: 4,
      code: 'OP-04',
      title: 'Rost Iron Gantry',
      sectorId: 'rost',
      mode: 'capture',
      arena: 'planet',
      enemyFaction: 'concord',
      unionPresence: 'none',
      recommendedHull: 'corvette_mk1',
      forcePlayerHull: null,
      allyFleet: { fighter_mk1: 0, corvette_mk1: 1, frigate_mk1: 0 },
      enemyFleet: { fighter_mk1: 2, corvette_mk1: 1, frigate_mk1: 0 },
      enemySkill: 'veteran',
      allySkill: 'veteran',
      captureTarget: {
        defId: 'orbital_outpost_mk1',
        name: 'ROST ORE GANTRY',
        suppressRatio: 0.35,
        captureRadius: 270,
        captureDuration: 6.5
      },
      teachingTag: 'INTACT STATION CAPTURE · DENIABLE STRIKE',
      briefing:
        'Concord’s skeleton garrison on Rost controls the system’s richest Heavy Metals. Transponders off: clear the escort, suppress the Rost Ore Gantry below 35% hull to knock its turrets offline, then hold inside its boarding ring to capture it INTACT.',
      commsQuote: '"Treaty Ops: Destroying that gantry ruins the prize. Disable its guns and send marines aboard!"',
      rewards: {
        unionTrustDelta: -6,
        unlockHull: null,
        flipSector: { sectorId: 'rost', owner: 'treaty' },
        disruptResource: { resource: 'metals', faction: 'concord', turns: 3 },
        revealSectors: []
      }
    },
    {
      id: 'm5_black_site_recon',
      order: 5,
      code: 'OP-05',
      title: 'Scrapyard Black-Site',
      sectorId: 'scrapyard',
      mode: 'skirmish',
      arena: 'asteroids',
      enemyFaction: 'freehold',
      unionPresence: 'none',
      recommendedHull: 'corvette_mk1',
      forcePlayerHull: null,
      allyFleet: { fighter_mk1: 2, corvette_mk1: 0, frigate_mk1: 0 },
      enemyFleet: { fighter_mk1: 2, corvette_mk1: 2, frigate_mk1: 0 },
      enemySkill: 'veteran',
      allySkill: 'veteran',
      teachingTag: 'SECRET BELT HUB · AUTO-PD DEFENSE',
      briefing:
        'Intel from Lantern Cut unmasked Freehold’s secret base—The Scrapyard—buried deep in the outer belt. Punch into their debris maze, let [T] AUTO point-defense shred incoming missiles, and smash their armed Mule-Rig haulers.',
      commsQuote: '"Scout Wing: Found their hidden chop-shop! Heavy torpedo signatures in the rocks—keep PD online!"',
      rewards: {
        unionTrustDelta: 0,
        unlockHull: null,
        flipSector: null,
        disruptResource: { resource: 'parts', faction: 'freehold', turns: 3 },
        revealSectors: ['wake']
      }
    },
    {
      id: 'm6_fuel_spine_sabotage',
      order: 6,
      code: 'OP-06',
      title: 'Fuel Spine Sabotage',
      sectorId: 'cinder_crossing',
      mode: 'convoy',
      convoySide: 'raid',
      arena: 'asteroids',
      enemyFaction: 'concord',
      unionPresence: 'none',
      recommendedHull: 'corvette_mk1',
      forcePlayerHull: null,
      allyFleet: { fighter_mk1: 1, corvette_mk1: 1, frigate_mk1: 0 },
      enemyFleet: { fighter_mk1: 2, corvette_mk1: 1, frigate_mk1: 0 },
      enemySkill: 'veteran',
      allySkill: 'veteran',
      teachingTag: 'CONVOY RAID · [1/2/3] FLEET ORDERS',
      briefing:
        'A three-tanker Concord fuel convoy is crossing Cinder Crossing toward Nadir Base. Use [Tab] to lock tankers and [3] FOCUS TARGET to direct your wingmen. Sinking these tankers starves Concord’s Reactor Fuel for the rest of Act 1.',
      commsQuote: '"Treaty Intel: Hit the tankers before they reach Cinder Crossing’s heavy guns—make it look like raiders."',
      rewards: {
        unionTrustDelta: -8,
        unlockHull: 'frigate_mk1',
        flipSector: null,
        disruptResource: { resource: 'fuel', faction: 'concord', turns: 3 },
        revealSectors: []
      }
    },
    {
      id: 'm7_blind_the_eye',
      order: 7,
      code: 'OP-07',
      title: 'Blind the Eye',
      sectorId: 'umber',
      mode: 'capture',
      arena: 'planet',
      enemyFaction: 'concord',
      unionPresence: 'none',
      recommendedHull: 'frigate_mk1',
      forcePlayerHull: null,
      allyFleet: { fighter_mk1: 2, corvette_mk1: 1, frigate_mk1: 0 },
      enemyFleet: { fighter_mk1: 2, corvette_mk1: 1, frigate_mk1: 1 },
      enemySkill: 'veteran',
      allySkill: 'veteran',
      captureTarget: {
        defId: 'orbital_outpost_mk1',
        name: 'UMBER SENSOR RELAY',
        suppressRatio: 0.35,
        captureRadius: 270,
        captureDuration: 6.5
      },
      teachingTag: 'AEGIS FRIGATE COMMAND · BROADSIDE POLARITY',
      briefing:
        'Your Aegis Frigate has arrived off the dark side of Umber. Engage Concord’s Covenant Frigate picket, crack its wide 220° Bastion Barrier with precision Energy fire, and capture the Umber Sensor Relay intact to blind imperial radar.',
      commsQuote: '"Admiral Vane: Once Umber goes dark, our strike fleet owns the outer rim. Bring that relay online for Bellar."',
      rewards: {
        unionTrustDelta: -6,
        unlockHull: null,
        flipSector: { sectorId: 'umber', owner: 'treaty' },
        disruptResource: { resource: 'cores', faction: 'concord', turns: 3 },
        revealSectors: ['isk']
      }
    },
    {
      id: 'm8_cold_peace_shatters',
      order: 8,
      code: 'OP-08',
      title: 'Cold Peace Shatters',
      sectorId: 'gate',
      mode: 'skirmish',
      arena: 'open',
      enemyFaction: 'concord',
      unionPresence: 'dynamic',
      recommendedHull: 'frigate_mk1',
      forcePlayerHull: null,
      allyFleet: { fighter_mk1: 2, corvette_mk1: 2, frigate_mk1: 0 },
      enemyFleet: { fighter_mk1: 3, corvette_mk1: 2, frigate_mk1: 1 },
      enemySkill: 'ace',
      allySkill: 'veteran',
      teachingTag: 'ACT 1 FINALE · COMBINED ARMS · NEURAL ACE',
      briefing:
        'Concord has dropped the diplomatic mask. A heavy imperial battle group led by a Neural Ace commander is surging out of Aravel Gate to re-lock the system. Hold the line—and watch how the Aravel Union reacts to your Act 1 record.',
      commsQuote: '"Concord Chaplain-Captain: Enough lies, Bellar. By the Gate and the Light, this frontier returns to order!"',
      rewards: {
        unionTrustDelta: -10,
        unlockHull: null,
        flipSector: null,
        disruptResource: { resource: 'food', faction: 'concord', turns: 3 },
        revealSectors: ['jags', 'isk', 'wake', 'scrapyard']
      }
    }
  ];

  /**
   * Phase 4: Hades-Style "Field Mods" (Pick 1 of 3 after every Campaign victory!)
   */
  const FIELD_MODS = [
    {
      id: 'overdriven_caps',
      name: 'Overdriven Capacitors',
      tag: 'WEAPONS',
      color: '#38bdf8',
      effect: '+16% Weapon Fire Rate across all mounts',
      shortEffect: '+16% RoF',
      mods: { fireRateMult: 1.16 }
    },
    {
      id: 'phase_tuned_grid',
      name: 'Phase-Tuned Shield Grid',
      tag: 'SHIELDS',
      color: '#5ce1ff',
      effect: '-20% Q-Shield hit energy drain',
      shortEffect: '-20% Shd Drain',
      mods: { shieldDrainMult: 0.80 }
    },
    {
      id: 'afterburner_rig',
      name: 'Afterburner Injectors',
      tag: 'ENGINES',
      color: '#f59e0b',
      effect: '+18% Boost speed · -22% Boost energy cost',
      shortEffect: '+18% Boost',
      mods: { boostSpeedMult: 1.18, boostCostMult: 0.78 }
    },
    {
      id: 'smart_autoloaders',
      name: 'Smart Auto-Loaders',
      tag: 'POINT DEF',
      color: '#facc15',
      effect: '+28% AUTO turret fire rate vs missiles & fighters',
      shortEffect: '+28% AUTO RoF',
      mods: { autoFireRateMult: 1.28 }
    },
    {
      id: 'reinforced_bulkheads',
      name: 'Reinforced Bulkheads',
      tag: 'ARMOR',
      color: '#4ade80',
      effect: '+20% Flagship Hull Integrity',
      shortEffect: '+20% Hull',
      mods: { hullMult: 1.20 }
    },
    {
      id: 'harmonic_coils',
      name: 'Harmonic Reactor Coils',
      tag: 'REACTOR',
      color: '#38bdf8',
      effect: '+18% Unified Reactor recharge rate',
      shortEffect: '+18% Regen',
      mods: { regenMult: 1.18 }
    },
    {
      id: 'gyro_thrusters',
      name: 'Vernier Gyro Thrusters',
      tag: 'ENGINES',
      color: '#34d399',
      effect: '+20% Turn rate & agile drift snap',
      shortEffect: '+20% Turn',
      mods: { turnRateMult: 1.20 }
    },
    {
      id: 'high_yield_cells',
      name: 'High-Yield Energy Cells',
      tag: 'WEAPONS',
      color: '#c084fc',
      effect: '-16% Energy weapon reactor draw',
      shortEffect: '-16% En Wpn Cost',
      mods: { energyWeaponCostMult: 0.84 }
    },
    {
      id: 'heavy_ordnance_racks',
      name: 'Overpressure Ordnance',
      tag: 'WEAPONS',
      color: '#fb7185',
      effect: '+14% Weapon damage across all mounts',
      shortEffect: '+14% Wpn Dmg',
      mods: { damageMult: 1.14 }
    },
    {
      id: 'wingman_uplink',
      name: 'Squadron Fire-Control Link',
      tag: 'FLEET',
      color: '#38bdf8',
      effect: 'Allied escorts gain +22% Hull & +15% Fire Rate',
      shortEffect: 'Allies +22% HP',
      mods: { allyHullMult: 1.22, allyFireRateMult: 1.15 }
    },
    {
      id: 'deep_capacitors',
      name: 'Deep Reserve Capacitors',
      tag: 'REACTOR',
      color: '#facc15',
      effect: '+22% Max Reactor Energy pool',
      shortEffect: '+22% Max EN',
      mods: { maxEnergyMult: 1.22 }
    },
    {
      id: 'nanogel_seals',
      name: 'Osteron Hull Nanogel',
      tag: 'ARMOR',
      color: '#52e5b7',
      effect: '+12% Max Hull & +12% Max Reactor Energy',
      shortEffect: '+12% HP / EN',
      mods: { hullMult: 1.12, maxEnergyMult: 1.12 }
    }
  ];

  /**
   * Phase 4: Permanent Osteron Drydock Upgrades (bought with Salvage — earned win OR lose!).
   */
  const DRYDOCK_UPGRADES = [
    {
      id: 'hull_plating',
      name: 'Composite Hull Plating',
      maxLevel: 5,
      costs: [35, 65, 105, 155, 215],
      perLevelDesc: '+7% Flagship Max Hull per level',
      effectText: (lv) => `+${lv * 7}% Max Hull`
    },
    {
      id: 'reactor_tuning',
      name: 'Harmonic Core Tuning',
      maxLevel: 5,
      costs: [35, 65, 105, 155, 215],
      perLevelDesc: '+7% Reactor Regen & +5% Max EN per level',
      effectText: (lv) => `+${lv * 7}% Regen · +${lv * 5}% EN`
    },
    {
      id: 'weapon_calib',
      name: 'Fire-Control Calibration',
      maxLevel: 4,
      costs: [50, 90, 140, 200],
      perLevelDesc: '+6% Weapon Fire Rate per level',
      effectText: (lv) => `+${lv * 6}% Fire Rate`
    },
    {
      id: 'escort_hangar',
      name: 'Osteron Escort Readiness',
      maxLevel: 3,
      costs: [60, 115, 180],
      perLevelDesc: 'Allies +15% Hull & +10% Fire Rate per level',
      effectText: (lv) => `Allies +${lv * 15}% HP · +${lv * 10}% RoF`
    },
    {
      id: 'mod_bay',
      name: 'Tactical Mod & Reroll Bay',
      maxLevel: 2,
      costs: [70, 145],
      perLevelDesc: '+1 Active Field Mod slot & +1 Reroll per level',
      effectText: (lv) => `${3 + lv} Mod Slots · ${1 + lv} Rerolls`
    }
  ];

  /**
   * Phase 4: Aravel Union Wildcard Favors (FREE between ops when Union Trust is Stage 1: Open Doors >= 50%).
   */
  const UNION_FAVORS = [
    {
      id: 'union_picket',
      name: 'Union Picket Escort',
      desc: 'A friendly Aravel Union Picket Corvette jumps in to fight beside you on your next sortie.',
      shortLabel: 'UNION PICKET READY'
    },
    {
      id: 'dusk_yard_armor',
      name: 'Dusk Yard Armor Overhaul',
      desc: 'Union dockworkers bolt +25% bonus armor plating onto your flagship for your next sortie.',
      shortLabel: 'DUSK YARD +25% HULL'
    },
    {
      id: 'frontier_charts',
      name: 'Miner Recon Charts',
      desc: 'Immediately clears Fog of War on an uncharted Aravel sector & grants +45 Salvage.',
      shortLabel: 'INSTANT INTEL + SALVAGE'
    }
  ];

  /**
   * Phase 4: Reactive 1984 OVA Radio Chatter (remembers Clone Draft #, Lantern Cut, Supply Raids, Union Trust).
   */
  function pickReactiveComms(ctx) {
    const c = ctx || {};
    if (c.justDied) {
      const draft = c.cloneDraft || 2;
      const lines = [
        {
          speaker: 'CHIEF ENG. MARA',
          role: 'OSTERON DECANT BAY',
          color: '#38bdf8',
          text: `"Welcome back, Draft #${draft}. Your helmet burst-synced three seconds before hull breach—try not to park this frame in front of heavy guns. We pulled +${c.salvageEarned || 30} Salvage from your black-box telemetry."`
        },
        {
          speaker: 'CONCORD CHAPLAIN-CAPT.',
          role: 'INTERCEPTED COMM',
          color: '#fb7185',
          text: `"Our scopes watched that Bellar vessel break apart—yet the same flight signature just launched from Osteron. Soulless corporate vats profaning a sacred rite..."`
        },
        {
          speaker: 'CHIEF ENG. MARA',
          role: 'OSTERON DECANT BAY',
          color: '#38bdf8',
          text: `"Coffee's on the bench, Draft #${draft}. Spend that Salvage in the Drydock before you launch—every frame we roll out comes back tougher than the last."`
        }
      ];
      return lines[(draft - 2) % lines.length];
    }

    if (c.cutCollapsed) {
      return {
        speaker: 'UNION CAPT. HAL',
        role: 'LANTERN CUT CONTROL',
        color: '#f59e0b',
        text: `"Dammit, Bellar—our clearing buoys swung onto warships and now the rocks are sealing Lantern Cut! You immortal clone-captains treat our home like a firing range while our crews don't get a second vat!"`
      };
    }

    if (c.act1Completed) {
      return {
        speaker: 'ADMIRAL VANE',
        role: 'BELLAR TREATY OPS',
        color: '#52e5b7',
        text: `"The Cold Peace is over, Commander. Aravel knows our fleet is here—keep raiding their supply spines, upgrade at Osteron Drydock, and hold the initiative."`
      };
    }

    if (c.capturedIntact) {
      return {
        speaker: 'CHIEF ENG. MARA',
        role: 'OSTERON DRYDOCK',
        color: '#52e5b7',
        text: `"Not a scratch on the main docking collar! Capturing stations intact beats blasting them to dust every time—Salvage bays are overflowing."`
      };
    }

    if (c.concordFuelShortage) {
      return {
        speaker: 'CONCORD LOGISTICS',
        role: 'INTERCEPTED COMM',
        color: '#fb7185',
        text: `"Nadir HQ, fuel tankers along the spine were hit again! Escort wings are throttling down boost injectors—requesting immediate reserve transfer."`
      };
    }

    if (c.concordMetalsShortage) {
      return {
        speaker: 'ADMIRAL VANE',
        role: 'BELLAR TREATY OPS',
        color: '#38bdf8',
        text: `"Good work cutting Rost's Heavy Metals. Concord repair gangs are welding scrap patches onto their hulls—hit them hard with Amber kinetics."`
      };
    }

    if (c.unionStage >= 2) {
      return {
        speaker: 'UNION CAPT. HAL',
        role: 'HEARTH ORBITAL GRID',
        color: '#f59e0b',
        text: `"Word got out about your Decant Bay at Osteron, Treaty. Your pilots wake up in a tank—ours stay dead. Keep your guns off Union buoys or we lock Dusk Yard tight."`
      };
    }

    if (c.victories > 0) {
      return {
        speaker: 'WINGMAN "VEX"',
        role: 'KESTREL FLIGHT-2',
        color: '#7dd3fc',
        text: `"Clean flying out there, Boss! Grab your Field Mod from the deck crew and check Osteron Drydock before we jump into the next op."`
      };
    }

    return {
      speaker: 'ADMIRAL VANE',
      role: 'OSTERON COMMAND',
      color: '#38bdf8',
      text: `"Welcome to Aravel, Draft #${c.cloneDraft || 1}. Concord thinks this system is asleep—keep transponders dark, respect Union buoys, and pick your Field Mods smart."`
    };
  }

  function getSector(id) {
    return SECTOR_BY_ID[id] || SECTORS[0];
  }

  function getMission(id) {
    return ACT1_MISSIONS.find((m) => m.id === id) || null;
  }

  function getTradeLane(id) {
    return TRADE_LANES.find((l) => l.id === id) || null;
  }

  function getFieldMod(id) {
    return FIELD_MODS.find((m) => m.id === id) || null;
  }

  function getDrydockUpgrade(id) {
    return DRYDOCK_UPGRADES.find((u) => u.id === id) || null;
  }

  function getUnionFavor(id) {
    return UNION_FAVORS.find((f) => f.id === id) || null;
  }

  HB.CampaignData = {
    RESOURCE_IDS,
    RESOURCES,
    SECTORS,
    SECTOR_BY_ID,
    TRADE_LANES,
    ACT1_MISSIONS,
    FIELD_MODS,
    DRYDOCK_UPGRADES,
    UNION_FAVORS,
    pickReactiveComms,
    getSector,
    getMission,
    getTradeLane,
    getFieldMod,
    getDrydockUpgrade,
    getUnionFavor
  };
})(window);
