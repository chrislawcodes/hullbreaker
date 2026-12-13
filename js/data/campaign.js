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
      name: 'Pier Zero',
      subtitle: 'Secret Farline Hub ("The Scrapyard")',
      zone: 'CINDER BELT (SECRET)',
      beltPassage: 'SECRET SYNDICATE HUB · Uncharted Farline Q-Ship Dry-Slips',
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
      desc: 'Hidden deep inside the dense outer rim of the Cinder Belt under the cover name "The Scrapyard." Nobody outside Farline knows Pier Zero’s coordinates—until recon tracks armed Q-ship haulers back to its dry-slips.'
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
      desc: 'Untracked icy comet cloud drifting along the system rim where Farline tankers crack crude fuel and blockade-runners make raw jumps.'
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
        'Unmarked Farline Scrapper fighters are harassing our Osteron storm skimmers. Launch in a Kestrel Fighter—Fighters carry zero shields, so keep moving, use space glide, and hammer bare hulls with Amber Kinetic fire.',
      commsQuote: '"VELD / OSTERON-1: Transponders dark on two inbound bogeys. Keep them off our skimmers, Commander."',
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
        'Slip through The Quiet—a covert belt tunnel kept open by silent Repulsor-Wave satellites, with natural rock barriers choking both mouths so neither inner nor outer sensors can spot the channel. Clear out Farline scouts inside.',
      commsQuote: '"NAIR / TRACE-2: Watch those repulsor buoys shove rocks clear—thread the asteroid mouth and hit that Mule-Rig from the flank."',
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
        'Take command of your new Vanguard Corvette inside Lantern Cut. Union satellites here continuously shoot drifting asteroids to keep the public passage open—repel Farline raiders WITHOUT provoking the Union or letting the clearing satellites go offline and collapse the cut!',
      commsQuote: '"ROWAN MASON · DUSK YARD: Keep stray fire off our clearing buoys, Bellar! If those guns swing onto warships, the rocks will seal this channel!"',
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
      commsQuote: '"VELD / OSTERON-1: Destroying that gantry ruins the prize. Disable its guns and secure it intact."',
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
      title: 'Pier Zero Black-Site',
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
        'Intel from Lantern Cut unmasked Farline’s secret base—Pier Zero, disguised as "The Scrapyard"—buried deep in the outer belt. Punch into their debris maze, let [T] AUTO point-defense shred incoming missiles, and smash their armed Mule-Rig haulers.',
      commsQuote: '"NAIR / TRACE-2: Found their hidden Q-ship dry-slips! Heavy torpedo signatures in the rocks—keep PD online!"',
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
      commsQuote: '"VELD / OSTERON-1: Hit the tankers before they reach Cinder Crossing’s heavy guns—leave zero Treaty paint."',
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
        'Your Aegis Frigate has arrived off the dark side of Umber. Engage Concord’s Regent Frigate picket, crack its wide 220° Bastion Barrier with precision Energy fire, and capture the Umber Sensor Relay intact to blind imperial radar.',
      commsQuote: '"VELD / OSTERON-1: Once Umber goes dark, our strike fleet owns the outer rim. Bring that relay online for Bellar."',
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
      commsQuote: '"PRECEPTOR SAVAAL: Enough pretense, Bellar. We do not abandon a chartered system to upstarts—this frontier returns to imperial order."',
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
    },
    // High-Prestige (7+) Prototype Rare Field Mods (Section 10)
    {
      id: 'proto_flux_matrix',
      name: 'Prototype Flux Matrix',
      tag: 'PROTOTYPE',
      prototype: true,
      color: '#facc15',
      effect: '+22% Weapon Fire Rate & +20% Reactor Regen (High Prestige)',
      shortEffect: 'PROTO +22% RoF/+20% EN',
      mods: { fireRateMult: 1.22, regenMult: 1.20 }
    },
    {
      id: 'proto_aegis_prism',
      name: 'Prototype Aegis Prism',
      tag: 'PROTOTYPE',
      prototype: true,
      color: '#facc15',
      effect: '-32% Q-Shield drain & +18% Max Hull (High Prestige)',
      shortEffect: 'PROTO -32% Shd/+18% HP',
      mods: { shieldDrainMult: 0.68, hullMult: 1.18 }
    },
    {
      id: 'proto_lance_accel',
      name: 'Prototype Ordnance Core',
      tag: 'PROTOTYPE',
      prototype: true,
      color: '#fb7185',
      effect: '+24% Weapon Damage across all mounts (High Prestige)',
      shortEffect: 'PROTO +24% DMG',
      mods: { damageMult: 1.24 }
    },
    {
      id: 'proto_vectored_burners',
      name: 'Prototype Vector Thrusters',
      tag: 'PROTOTYPE',
      prototype: true,
      color: '#c084fc',
      effect: '+26% Boost Speed, -28% Boost Cost & +22% Turn (High Prestige)',
      shortEffect: 'PROTO +26% Boost/Turn',
      mods: { boostSpeedMult: 1.26, boostCostMult: 0.72, turnRateMult: 1.22 }
    }
  ];

  /**
   * Phase 4 + Campaign 2.0: Permanent Drydock Upgrades (plus 2 High-Prestige 7+ Prototype Upgrades).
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
      name: 'Escort Wing Readiness',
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
    },
    {
      id: 'proto_warheads',
      name: 'Prototype Warhead Rig',
      requiresPrestige: 7,
      maxLevel: 2,
      costs: [85, 150],
      perLevelDesc: 'PR 7+ · +10% All Weapon Damage per level',
      effectText: (lv) => `PROTO +${lv * 10}% Wpn Dmg`
    },
    {
      id: 'proto_shield_harmonics',
      name: 'Prototype Shield Overclock',
      requiresPrestige: 7,
      maxLevel: 2,
      costs: [85, 150],
      perLevelDesc: 'PR 7+ · -12% Shield Drain & +10% Boost per level',
      effectText: (lv) => `PROTO -${lv * 12}% Shd · +${lv * 10}% Boost`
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
   * Campaign 2.0 (Sections 10 & 11): 3 Playable Faction Campaign Profiles
   */
  const FACTION_CAMPAIGN_PROFILES = {
    treaty: {
      id: 'treaty',
      name: 'The Bellar Treaty',
      shortName: 'BELLAR TREATY',
      accent: '#38bdf8',
      homeSector: 'osteron',
      drydockName: 'Osteron Drydock',
      bayName: 'Osteron Decant Bay',
      cloneTerm: 'DECANT',
      cloneLabel: 'DECANT · MESH SYNC',
      bayLoreNote: 'Universal Local Mesh Port backup syncs straight to Osteron Decant Bay. Mortal Aravel Union locals have no vats and bitterly call off-worlders "Spares."',
      commanderTitle: 'Commander',
      chiefSpeaker: 'SATO / MED-1',
      chiefRole: 'OSTERON DECANT BAY',
      cmdSpeaker: 'VELD / OSTERON-1',
      cmdRole: 'BELLAR TREATY OPS',
      handlerName: 'BRAM / AUDIT-1',
      handlerRole: 'FLEET AUDITOR',
      handlerNote: 'Monitors power routing & draws aggro on Low Prestige (0–2)',
      rivals: ['concord', 'freehold'],
      startingRevealed: ['osteron', 'sarn', 'umber', 'gate', 'cinder_crossing', 'lantern_cut', 'dusk_yard', 'quiet', 'rost', 'hearth', 'pell_grit'],
      act3Goal: 'Stop Union demolition teams and capture the Aravel Gate intact to link it into the Treaty network.',
      epilogueVictory:
        'Bellar engineers stripped the Concord control rigs off the ancient ring and linked Aravel straight into the Treaty hyperlane network. A quiet frontier backwater just became the Republic’s newest jewel—though Hearth will never forget the Spares who broke the Cold Peace.'
    },
    concord: {
      id: 'concord',
      name: 'The Meridian Concord',
      shortName: 'MERIDIAN CONCORD',
      accent: '#eab308',
      homeSector: 'sarn',
      drydockName: 'Nadir Foundry',
      bayName: 'Nadir Succession Vats',
      cloneTerm: 'VESSEL',
      cloneLabel: 'MANTLE · VESSEL',
      bayLoreNote: 'Succession Vats preserve unbroken inherited Mantles for the Worthy elite. Unblooded crews & Aravel Union locals stay mortal—locals bitterly call off-worlders "Spares."',
      commanderTitle: 'Warden',
      chiefSpeaker: 'PROCTOR LOMAAR',
      chiefRole: 'NADIR SUCCESSION VATS',
      cmdSpeaker: 'PRECEPTOR SAVAAL',
      cmdRole: 'NADIR COMMAND · SARN',
      handlerName: 'CENSOR VAELOR',
      handlerRole: 'CONCORD COMPLIANCE',
      handlerNote: 'Monitors institutional compliance & screens your flank on Low Prestige (0–2)',
      rivals: ['treaty', 'freehold'],
      startingRevealed: ['sarn', 'gate', 'cinder_crossing', 'rost', 'umber', 'osteron', 'lantern_cut', 'dusk_yard', 'hearth', 'pell_grit'],
      act3Goal: 'Hold the ancient Aravel Gate against rival powers and Union demolition barges until the Core Relief Fleet transits.',
      epilogueVictory:
        'Against impossible odds and stretched logistics, the Aravel Gate blazed open and an imperial Core Relief Fleet surged through in burgundy and gold. Imperial stewardship endures across Aravel—at a bitter cost to local trust.'
    },
    freehold: {
      id: 'freehold',
      name: 'Farline',
      shortName: 'FARLINE',
      accent: '#f97316',
      homeSector: 'scrapyard',
      drydockName: 'Pier Zero Dry-Slips',
      bayName: 'Pier Zero Print Tanks',
      cloneTerm: 'PRINT',
      cloneLabel: 'PRINT TAB · INSURED',
      bayLoreNote: 'Paid Print hazard insurance runs off-grid inside Pier Zero ("The Scrapyard") and bills straight to Backhaul’s Print Tab. Uninsured Indies & Union locals stay mortal.',
      commanderTitle: 'Backhaul',
      chiefSpeaker: 'TEBRA · BACKHAUL',
      chiefRole: 'PIER ZERO · BACKHAUL BAY',
      cmdSpeaker: 'TRAFFIC · CORP',
      cmdRole: 'FOSTA · PIER ZERO DISPATCH',
      handlerName: 'UNDERWRITER · CORP',
      handlerRole: 'KEDRA · PRINT TAB AUDIT',
      handlerNote: 'Safeguards Corporate loan exposure & screens your flank on Low Prestige (0–2)',
      rivals: ['concord', 'treaty'],
      startingRevealed: ['scrapyard', 'dusk_yard', 'quiet', 'lantern_cut', 'cinder_crossing', 'osteron', 'sarn', 'umber', 'gate', 'rost', 'hearth', 'pell_grit'],
      act3Goal: 'Seize the Aravel Gate for Farline Holdings—or break imperial tolls so no outside power ever taxes Aravel shipping again.',
      epilogueVictory:
        'Farline Holdings hoisted yellow transponders over Dusk Yard and the Aravel Gate. No longer hiding Q-ships inside Pier Zero, the merchant syndicate now controls the richest toll-free lane on the frontier—with Print Tanks humming through the night.'
    }
  };

  /**
   * Campaign 2.0 (Section 10): Visible 3-Act Story Clocks & Pivots (~12 Missions Total)
   */
  const ACT_DEFINITIONS = {
    1: {
      act: 1,
      title: 'ACT 1 · COLD PEACE',
      clockName: 'COLD PEACE TENSION',
      pivotId: 'pivot_1_belt_breakpoint',
      pivotTitle: 'PIVOT 1: THE BELT BREAKPOINT',
      pivotSector: 'cinder_crossing',
      unlockHullOnComplete: 'corvette_mk1',
      desc: 'Deniable raids, convoy ambushes & recon push Cold Peace Tension toward open belt conflict.'
    },
    2: {
      act: 2,
      title: 'ACT 2 · THE CRACKDOWN',
      clockName: 'UNION BREAKING POINT',
      pivotId: 'pivot_2_union_snaps',
      pivotTitle: 'PIVOT 2: THE UNION SNAPS',
      pivotSector: 'dusk_yard',
      unlockHullOnComplete: 'frigate_mk1',
      desc: 'Open fleet warfare cracks local patience. At 100%, the Aravel Union locks docking collars and goes to war against all Spares.'
    },
    3: {
      act: 3,
      title: 'ACT 3 · THE GATE RACE',
      clockName: 'GATE COUNTDOWN',
      pivotId: 'pivot_3_gate_race',
      pivotTitle: 'FINALE: THE ARAVEL GATE RACE',
      pivotSector: 'gate',
      unlockHullOnComplete: null,
      desc: 'Final strikes before the Aravel Gate Race—Pivot 1 & 2 outcomes shape the final clash for the ancient ring.'
    }
  };

  /**
   * Campaign 2.0 (Section 10): Procedural Mission Templates (5 Distinct Modes + 2-Step Follow-Ups)
   */
  const OP_TEMPLATES = [
    {
      templateId: 'convoy_ambush',
      mode: 'convoy_ambush',
      gameMode: 'convoy',
      convoySide: 'raid',
      modeLabel: 'CONVOY RAID',
      arenas: ['asteroids', 'planet'],
      sectors: ['cinder_crossing', 'lantern_cut', 'osteron', 'pell_grit'],
      resourceImpact: 'fuel',
      clockDelta: 28,
      tier1Desc: 'Hunt and sink 2 of 3 enemy fuel tankers before they dock',
      tier2Desc: 'Sink all 3 enemy tankers (+1 Prestige)',
      followUpId: 'fu_dry_escort_sweep',
      titles: ['Fuel Spine Interdiction', 'Belt Tanker Ambush', 'Supply Convoy Hit', 'Shadow Lane Cut']
    },
    {
      templateId: 'denial_skirmish',
      mode: 'denial_skirmish',
      gameMode: 'skirmish',
      modeLabel: 'PATROL HUNT',
      arenas: ['open', 'asteroids', 'planet'],
      sectors: ['umber', 'rost', 'quiet', 'sarn', 'osteron'],
      resourceImpact: 'parts',
      clockDelta: 26,
      tier1Desc: 'Hunt down the hostile patrol (destroy half to secure the win)',
      tier2Desc: 'Destroy the entire enemy patrol (+1 Prestige)',
      followUpId: 'fu_codes_barge_ambush',
      titles: ['Transponder-Off Strike', 'Dark-Side Patrol Sweep', 'Outpost Probe Raid', 'Orbital Skirmish']
    },
    {
      templateId: 'station_capture',
      mode: 'station_capture',
      gameMode: 'skirmish',
      modeLabel: 'OUTPOST CAPTURE',
      arenas: ['planet', 'asteroids'],
      sectors: ['rost', 'umber', 'pell_grit', 'dusk_yard'],
      resourceImpact: 'metals',
      clockDelta: 32,
      tier1Desc: 'Weaken the enemy outpost below 35% hull, then fly close to board it',
      tier2Desc: 'Board the outpost intact AND destroy all enemy guards (+1 Prestige)',
      followUpId: 'fu_captured_telemetry',
      titles: ['Ore Gantry Boarding', 'Sensor Relay Seizure', 'Docking Collar Takeover', 'Refinery Capture']
    },
    {
      templateId: 'keep_standing',
      mode: 'keep_standing',
      gameMode: 'convoy',
      convoySide: 'escort',
      modeLabel: 'CONVOY ESCORT',
      arenas: ['asteroids', 'planet'],
      sectors: ['lantern_cut', 'dusk_yard', 'hearth', 'osteron'],
      resourceImpact: 'food',
      clockDelta: 24,
      tier1Desc: 'Guard 3 friendly haulers and get at least 2 safely to the station',
      tier2Desc: 'Keep all 3 friendly haulers alive (+1 Prestige)',
      followUpId: null,
      titles: ['Lantern Lane Escort', 'Dusk Yard Supply Run', 'Grain Barge Screen', 'Skimmer Convoy Shield']
    },
    {
      templateId: 'belt_patrol',
      mode: 'belt_patrol',
      gameMode: 'skirmish',
      modeLabel: 'ASTEROID SWEEP',
      arenas: ['asteroids'],
      sectors: ['lantern_cut', 'quiet', 'scrapyard', 'cinder_crossing'],
      resourceImpact: 'cores',
      clockDelta: 25,
      tier1Desc: 'Flush out and destroy enemy scouts hiding in the asteroid belt',
      tier2Desc: 'Clear every enemy ship in the sector (+1 Prestige)',
      followUpId: 'fu_smuggler_cache',
      titles: ['Lantern Cut Patrol', 'Quiet Pocket Sweep', 'Cinder Belt Interception', 'Core Smuggler Hunt']
    }
  ];

  const FOLLOW_UP_TEMPLATES = {
    fu_codes_barge_ambush: {
      id: 'fu_codes_barge_ambush',
      title: 'FOLLOW-UP: Unescorted Ore Barge',
      mode: 'convoy_ambush',
      gameMode: 'convoy',
      convoySide: 'raid',
      modeLabel: 'FOLLOW-UP · AMBUSH',
      arena: 'asteroids',
      sectorId: 'cinder_crossing',
      resourceImpact: 'metals',
      clockDelta: 30,
      tier1Desc: 'Sink 2 exposed ore barges using stolen patrol codes',
      tier2Desc: 'Sink all 3 barges (+1 Prestige)',
      briefing: 'Patrol codes snatched last turn exposed an unescorted enemy ore convoy slipping through Cinder Crossing. Hit them before they rotate ciphers!'
    },
    fu_dry_escort_sweep: {
      id: 'fu_dry_escort_sweep',
      title: 'FOLLOW-UP: Stranded Escort Wing',
      mode: 'denial_skirmish',
      gameMode: 'skirmish',
      modeLabel: 'FOLLOW-UP · STRIKE',
      arena: 'open',
      sectorId: 'umber',
      resourceImpact: 'fuel',
      clockDelta: 28,
      tier1Desc: 'Down 2 low-fuel rival escorts before reinforcements arrive',
      tier2Desc: 'Sweep the entire stranded wing (+1 Prestige & +40 Salvage)',
      briefing: 'Last turn’s tanker ambush left rival escorts limping on reserve fuel near Umber. Catch them before a tender refuels them!'
    },
    fu_captured_telemetry: {
      id: 'fu_captured_telemetry',
      title: 'FOLLOW-UP: Black-Site Strike',
      mode: 'belt_patrol',
      gameMode: 'skirmish',
      modeLabel: 'FOLLOW-UP · BLACK-SITE',
      arena: 'asteroids',
      sectorId: 'scrapyard',
      resourceImpact: 'cores',
      clockDelta: 30,
      tier1Desc: 'Smash the outer screen guarding the hidden rock cache',
      tier2Desc: 'Eliminate all defenders & recover High-Tech Cores (+1 Prestige)',
      briefing: 'Logs pulled from your intact station capture pinpointed a hidden belt machine shop. Hit it before they tow the cores dark!'
    },
    fu_smuggler_cache: {
      id: 'fu_smuggler_cache',
      title: 'FOLLOW-UP: Shadow Lane Cache',
      mode: 'station_capture',
      gameMode: 'skirmish',
      modeLabel: 'FOLLOW-UP · SEIZURE',
      arena: 'asteroids',
      sectorId: 'quiet',
      resourceImpact: 'parts',
      clockDelta: 28,
      tier1Desc: 'Disable & board the hidden smuggler depot intact',
      tier2Desc: 'Capture intact & clear all escorts (+1 Prestige & bonus Salvage)',
      briefing: 'Your belt sweep tracked a blockade runner back to a concealed supply depot inside The Quiet. Grab it before it clears out.'
    }
  };

  /**
   * Campaign 2.0 (Section 10): Complete 20-Event "Living Sector Deck" (Buckets A–D)
   */
  const LIVING_SECTOR_EVENTS = [
    // BUCKET A — LUCKY BREAKS (Good Surprises)
    {
      id: 'big_brother',
      num: 1,
      bucket: 'A',
      name: 'Big Brother Drop-In',
      prestigeBias: 'low',
      bannedPrestige: 'high',
      allowedArenas: null,
      allowedActs: null,
      bannedModes: [],
      radioSpeaker: 'VETERAN WING',
      radioRole: 'OFF-BOOKS BACKUP',
      radioColor: '#52e5b7',
      radioText: '"Heard Command put you on thin ice, kid. Don’t log this—I’ll draw their fire for 45 seconds!"',
      desc: 'Friendly veteran Corvette warps in to draw enemy fire for 45s.'
    },
    {
      id: 'eager_rookie',
      num: 2,
      bucket: 'A',
      name: 'Eager Rookie',
      prestigeBias: 'high',
      bannedPrestige: 'low',
      allowedArenas: null,
      allowedActs: null,
      bannedModes: [],
      radioSpeaker: 'ROOKIE "PIP"',
      radioRole: 'VOLUNTEER WINGMAN',
      radioColor: '#7dd3fc',
      radioText: '"I begged Flight Control to fly on your wing! Just watch—I won’t slow you down!"',
      desc: 'Volunteer fighter joins your wing; keep them alive for +1 Prestige.'
    },
    {
      id: 'reactor_misfire',
      num: 3,
      bucket: 'A',
      name: 'Reactor Misfire',
      prestigeBias: null,
      bannedPrestige: null,
      allowedArenas: null,
      allowedActs: null,
      bannedModes: [],
      radioSpeaker: 'SENSORS',
      radioRole: 'TACTICAL ALERT',
      radioColor: '#52e5b7',
      radioText: '"Thermal spike on hostile flagship! Their aging core just vented—shields offline for 10 seconds!"',
      desc: 'Enemy ship’s core vents early, draining its reactor & dropping shields for 10s.'
    },
    {
      id: 'repair_tender',
      num: 4,
      bucket: 'A',
      name: 'Drifting Repair Tender',
      prestigeBias: null,
      bannedPrestige: null,
      allowedArenas: null,
      allowedActs: null,
      bannedModes: [],
      radioSpeaker: 'REPAIR TUG-09',
      radioRole: 'NEUTRAL SALVAGE',
      radioColor: '#34d399',
      radioText: '"Hold within 220m of our boom for 5 seconds and we’ll slap hot hull patches on your armor—no questions!"',
      desc: 'Fly near neutral repair tender for 5s for a +35% hull patch.'
    },
    {
      id: 'union_clearance',
      num: 5,
      bucket: 'A',
      name: 'Union Clearance',
      prestigeBias: null,
      bannedPrestige: null,
      requiresUnionStage1: true,
      allowedArenas: null,
      allowedActs: [1, 2],
      bannedModes: [],
      radioSpeaker: 'UNION BATTERY',
      radioRole: 'LOCAL PATROL',
      radioColor: '#34d399',
      radioText: '"You’ve kept our lanes clean—bringing local defense buoy online to light up your bogeys!"',
      desc: 'High Union Trust brings a friendly Union defense turret online against hostiles.'
    },

    // BUCKET B — FAT TARGETS & GREED (Push-Your-Luck)
    {
      id: 'stray_tanker',
      num: 6,
      bucket: 'B',
      name: 'Stray Fuel Tanker',
      prestigeBias: null,
      bannedPrestige: null,
      allowedArenas: null,
      allowedActs: null,
      bannedModes: [],
      radioSpeaker: 'INTEL',
      radioRole: 'TARGET OF OPPORTUNITY',
      radioColor: '#f59e0b',
      radioText: '"Unescorted rival fuel tanker cutting across the flank! Sink it to starve their fleet’s Reactor Fuel!"',
      desc: 'Unescorted rival tanker crosses edge of map; sink it to apply Fuel Starved.'
    },
    {
      id: 'jettisoned_core',
      num: 7,
      bucket: 'B',
      name: 'Jettisoned Core',
      prestigeBias: null,
      bannedPrestige: null,
      allowedArenas: null,
      allowedActs: null,
      bannedModes: [],
      radioSpeaker: 'SENSORS',
      radioRole: 'HIGH-TECH SALVAGE',
      radioColor: '#facc15',
      radioText: '"Glowing High-Tech Core ejected in the debris! Scoop it before it drifts out for a bonus Field Mod!"',
      desc: 'Hold near drifting High-Tech Core for 4s to earn a bonus Field Mod roll.'
    },
    {
      id: 'smuggler_sprint',
      num: 8,
      bucket: 'B',
      name: 'Smuggler Sprint',
      prestigeBias: null,
      bannedPrestige: null,
      allowedArenas: null,
      allowedActs: null,
      bannedModes: [],
      radioSpeaker: 'RADAR',
      radioRole: 'FAST CONTACT',
      radioColor: '#f59e0b',
      radioText: '"Fast blockade-runner bolting out of The Quiet! Catch that hull before it jumps for +55 Salvage!"',
      desc: 'Fast smuggler darts across sector; intercept it for +55 bonus Salvage.'
    },
    {
      id: 'bounty_hunter',
      num: 9,
      bucket: 'B',
      name: 'Bounty Hunter',
      prestigeBias: 'high',
      bannedPrestige: 'low',
      allowedArenas: null,
      allowedActs: null,
      bannedModes: [],
      radioSpeaker: 'BOUNTY ACE',
      radioRole: 'HOSTILE WARP-IN',
      radioColor: '#fb7185',
      radioText: '"Your hull signature pays triple in Nadir and Pier Zero—let’s see if your reputation holds up!"',
      desc: 'Enemy hunter-killer Corvette warps in targeting you; destroy it for +1 Prestige.'
    },
    {
      id: 'jealous_showoff',
      num: 10,
      bucket: 'B',
      name: 'Jealous Show-Off',
      prestigeBias: 'high',
      bannedPrestige: 'low',
      allowedArenas: null,
      allowedActs: null,
      bannedModes: [],
      radioSpeaker: 'CAPT. VERRICK',
      radioRole: 'RIVAL OFFICER',
      radioColor: '#fbbf24',
      radioText: '"Command’s favorite ace needs babysitting? Don’t blink—I’m taking the primary kill credit myself!"',
      desc: 'Rival captain from your own faction races you for kills; outscore them for +1 Prestige.'
    },

    // BUCKET C — RESCUES & INTEL
    {
      id: 'stranded_pilot',
      num: 11,
      bucket: 'C',
      name: 'Stranded Pilot',
      prestigeBias: null,
      bannedPrestige: null,
      allowedArenas: null,
      allowedActs: null,
      bannedModes: [],
      radioSpeaker: 'DISTRESS POD',
      radioRole: 'MAYDAY BEACON',
      radioColor: '#38bdf8',
      radioText: '"Mayday! No neural-sync helmet on my flight—escape pod drifting into rocks! Hold near me 5 seconds!"',
      desc: 'Hold near drifting escape pod for 5s for a Heroic Rescue (+1 Prestige).'
    },
    {
      id: 'union_distress',
      num: 12,
      bucket: 'C',
      name: 'Union Distress Call',
      prestigeBias: null,
      bannedPrestige: null,
      allowedArenas: null,
      allowedActs: [1, 2],
      bannedModes: [],
      radioSpeaker: 'HEARTH BARGE',
      radioRole: 'CIVILIAN MAYDAY',
      radioColor: '#34d399',
      radioText: '"Civilian grain barge taking raider fire! Our crew doesn’t get clone vats—please screen us!"',
      desc: 'Protect a local Union barge & clear its attackers to boost Union Trust +14.'
    },
    {
      id: 'wiping_buoy',
      num: 13,
      bucket: 'C',
      name: 'Wiping Sensor Buoy',
      prestigeBias: null,
      bannedPrestige: null,
      allowedArenas: null,
      allowedActs: null,
      bannedModes: [],
      radioSpeaker: 'RECON OPS',
      radioRole: 'SIGNAL INTERCEPT',
      radioColor: '#38bdf8',
      radioText: '"Enemy sensor relay is purging its nav-logs! Hold inside its ring for 8s to unmask a hidden map sector!"',
      desc: 'Hold inside sensor buoy ring for 8s to clear Fog of War on a hidden hub.'
    },
    {
      id: 'disabled_corvette',
      num: 14,
      bucket: 'C',
      name: 'Disabled Corvette',
      prestigeBias: null,
      bannedPrestige: null,
      allowedArenas: null,
      allowedActs: null,
      bannedModes: [],
      radioSpeaker: 'ESCORT-04',
      radioRole: 'MAIN DRIVE DEAD',
      radioColor: '#7dd3fc',
      radioText: '"Main drives shot out—limping on thrusters toward the sector edge! Keep bogeys off us until we jump!"',
      desc: 'Friendly crippled Corvette limps to sector edge; keep it alive for +1 Prestige & +35 Salvage.'
    },
    {
      id: 'black_box_beacon',
      num: 15,
      bucket: 'C',
      name: 'Black-Box Beacon',
      prestigeBias: null,
      bannedPrestige: null,
      allowedArenas: null,
      allowedActs: null,
      bannedModes: [],
      radioSpeaker: 'DRYDOCK CREW',
      radioRole: 'SALVAGE PING',
      radioColor: '#facc15',
      radioText: '"Picking up a dead hull’s telemetry beacon! Hold near it 4 seconds and I’ll slash your next Drydock upgrade 40%!"',
      desc: 'Grab dead ship telemetry pod for a 40% discount on your next Drydock upgrade.'
    },

    // BUCKET D — SECTOR CHAOS (Environmental & 3rd-Party)
    {
      id: 'third_party_ambush',
      num: 16,
      bucket: 'D',
      name: 'Third-Party Ambush',
      prestigeBias: null,
      bannedPrestige: null,
      allowedArenas: null,
      allowedActs: null,
      bannedModes: [],
      radioSpeaker: 'SENSORS',
      radioRole: '3RD-PARTY WARP-IN',
      radioColor: '#f97316',
      radioText: '"New contacts flashing third-faction transponders! This sector just turned into a three-way brawl!"',
      desc: 'Patrol from the 3rd off-world faction warps in for a chaotic scramble.'
    },
    {
      id: 'lantern_cut_collapse',
      num: 17,
      bucket: 'D',
      name: 'Lantern Cut Collapse',
      prestigeBias: null,
      bannedPrestige: null,
      allowedArenas: ['asteroids'],
      allowedActs: null,
      bannedModes: ['keep_standing'],
      radioSpeaker: 'BELT CONTROL',
      radioRole: 'HAZARD ALERT',
      radioColor: '#f59e0b',
      radioText: '"Clearing buoy offline! Drifting iron rocks are flooding the center of the channel—watch your vector!"',
      desc: 'Drifting belt asteroids roll into the arena center (banned on Keep It Standing).'
    },
    {
      id: 'solar_flare',
      num: 18,
      bucket: 'D',
      name: 'Solar Flare',
      prestigeBias: null,
      bannedPrestige: null,
      allowedArenas: ['planet', 'open'],
      allowedActs: null,
      bannedModes: [],
      radioSpeaker: 'SENSORS',
      radioRole: 'SOLAR STORM · 15S',
      radioColor: '#fbbf24',
      radioText: '"Coronal flare washing over the sector! Q-Shield energy drain doubled for all warships for 15 seconds!"',
      desc: '15-second solar flare doubles shield hit drain for all ships (causes signal lag on death).'
    },
    {
      id: 'drifting_minefield',
      num: 19,
      bucket: 'D',
      name: 'Drifting Minefield',
      prestigeBias: null,
      bannedPrestige: null,
      allowedArenas: null,
      allowedActs: null,
      bannedModes: ['keep_standing'],
      radioSpeaker: 'TACTICAL',
      radioRole: 'HAZARD ALERT',
      radioColor: '#fb7185',
      radioText: '"Old Concord mines drifting across the flank—shoot them to chain-blast anyone chasing your tail!"',
      desc: 'Mine cluster drifts across the flank; shoot them for chain blasts (banned on Keep It Standing).'
    },
    {
      id: 'transponder_leak',
      num: 20,
      bucket: 'D',
      name: 'Transponder Leak',
      prestigeBias: null,
      bannedPrestige: null,
      allowedArenas: null,
      allowedActs: [1],
      bannedModes: ['station_capture'],
      radioSpeaker: 'OPS COMMAND',
      radioRole: 'COVER BLOWN · ACT 1',
      radioColor: '#ef4444',
      radioText: '"Our spoofed transponder just cracked! Rival interceptor closing on radar—finish the primary goal or take them out!"',
      desc: 'Act 1 cover blown: a rival interceptor closes in on radar mid-sortie.'
    }
  ];

  /**
   * Build an Optional Wreck Recovery Star-Map Op (Section 11)
   */
  function buildWreckRecoveryOp(wreck, playerFaction) {
    if (!wreck) return null;
    const prof = FACTION_CAMPAIGN_PROFILES[playerFaction] || FACTION_CAMPAIGN_PROFILES.treaty;
    const enemyFaction = prof.rivals[0] || 'concord';
    const sec = SECTOR_BY_ID[wreck.sectorId] || SECTORS[0];
    return {
      id: `op_wreck_${Date.now()}`,
      code: 'WRECK',
      isProcedural: true,
      isWreckRecovery: true,
      mode: 'wreck_recovery',
      gameMode: 'skirmish',
      modeLabel: 'WRECK RECOVERY',
      title: `Recover ${wreck.modName || 'Field Mod'}`,
      sectorId: sec.id,
      arena: sec.arena || 'asteroids',
      enemyFaction,
      unionPresence: 'none',
      allyFleet: { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 0 },
      enemyFleet: { fighter_mk1: 2, corvette_mk1: 1, frigate_mk1: 0 },
      enemySkill: 'veteran',
      allySkill: 'veteran',
      clockDelta: 12,
      resourceImpact: null,
      wreckModId: wreck.modId,
      wreckModName: wreck.modName,
      tag1: `WRECK · ${sec.name.toUpperCase()}`,
      tag2: `RECOVER ${String(wreck.modName || 'MOD').toUpperCase()}`,
      tag3: 'OPTIONAL · FAST EXTRACT',
      tier1Desc: `Scoop your drifting ${wreck.modName || 'gear pod'} (4.5s) & bolt for green perimeter`,
      tier2Desc: 'Recover your gear AND destroy the salvage scavengers (+1 Prestige)',
      briefing: `Your previous hull is still cooling near ${sec.name} with your ${wreck.modName || 'best Field Mod'} sealed inside its beacon pod. Fly in, scoop the pod, and jump out—or skip this card if a bigger crisis demands your fleet.`
    };
  }

  /**
   * Build the Act Pivot Set-Piece Operation when Story Clock hits 100% (Section 10)
   */
  function buildPivotOp(act, playerFaction, pivotOutcomes) {
    const prof = FACTION_CAMPAIGN_PROFILES[playerFaction] || FACTION_CAMPAIGN_PROFILES.treaty;
    const rival1 = prof.rivals[0] || 'concord';
    const rival2 = prof.rivals[1] || 'freehold';
    const flags = pivotOutcomes || {};

    if (act === 1) {
      return {
        id: 'pivot_1_belt_breakpoint',
        code: 'PIVOT 1',
        isProcedural: true,
        isPivot: true,
        pivotAct: 1,
        mode: 'station_capture',
        gameMode: 'skirmish',
        modeLabel: 'ACT 1 PIVOT · BELT BREAKPOINT',
        title: 'The Belt Breakpoint',
        sectorId: 'cinder_crossing',
        arena: 'asteroids',
        enemyFaction: rival1,
        unionPresence: 'neutral',
        beltCrossing: 'lantern_cut',
        captureTarget: {
          defId: 'orbital_outpost_mk1',
          name: 'CINDER TOLL FORT',
          suppressRatio: 0.35,
          captureRadius: 270,
          captureDuration: 6.5
        },
        allyFleet: { fighter_mk1: 2, corvette_mk1: 1, frigate_mk1: 0 },
        enemyFleet: { fighter_mk1: 1, corvette_mk1: 1, frigate_mk1: 0 },
        enemySkill: 'veteran',
        enemyLevelRange: [4, 6],
        act1LightCorvette: true,
        act1LightStructure: true,
        allySkill: 'veteran',
        clockDelta: 0,
        resourceImpact: 'metals',
        tag1: 'MAJOR BATTLE 1 · CINDER CROSSING',
        tag2: 'UNLOCKS CORVETTE',
        tag3: 'MAJOR BATTLE',
        tier1Desc: 'Weaken the Cinder Toll Fort below 35% hull, then fly close to board it',
        tier2Desc: 'Board Cinder Toll Fort intact AND destroy all enemy guards (+1 Prestige)',
        briefing:
          'The diplomatic masks are off—seize the Cinder Crossing toll fort before your rivals lock down the belt forever. Completing this Major Battle unlocks Corvette command!'
      };
    }

    if (act === 2) {
      return {
        id: 'pivot_2_union_snaps',
        code: 'PIVOT 2',
        isProcedural: true,
        isPivot: true,
        pivotAct: 2,
        mode: 'denial_skirmish',
        gameMode: 'skirmish',
        modeLabel: 'MAJOR BATTLE 2 · THE UNION SNAPS',
        title: 'The Union Snaps',
        sectorId: 'dusk_yard',
        arena: 'asteroids',
        enemyFaction: rival2,
        unionPresence: 'hostile',
        allyFleet: { fighter_mk1: 2, corvette_mk1: 2, frigate_mk1: 0 },
        enemyFleet: { fighter_mk1: 2, corvette_mk1: 2, frigate_mk1: 0 },
        enemySkill: 'veteran',
        enemyLevelRange: [5, 7],
        allySkill: 'veteran',
        clockDelta: 0,
        resourceImpact: 'parts',
        tag1: 'MAJOR BATTLE 2 · DUSK YARD',
        tag2: 'UNLOCKS FRIGATE · ACT 3',
        tag3: 'UNION HOSTILE · SPARES',
        tier1Desc: 'Punch through rival screen & survive the Union lockdown to open extraction',
        tier2Desc: 'Break the rival battle group at Dusk Yard (+1 Prestige)',
        briefing:
          'Aravel Union patience has shattered! Calling all off-worlders "Spares", Dusk Yard has slammed its docking collars shut and opened fire on every foreign fleet. Break through the rival vanguard to claim Frigate command!'
      };
    }

    // Act 3 Finale: The Aravel Gate Race
    const gateEnemy = playerFaction === 'concord' ? 'treaty' : 'concord';
    const unionAlliedNote = flags.p1Clean
      ? 'Your restraint earlier kept Union demolition barges hesitant.'
      : 'Furious over collateral damage, Union demolition barges are rushing the Gate!';
    return {
      id: 'pivot_3_gate_race',
      code: 'FINALE',
      isProcedural: true,
      isPivot: true,
      isGateFinale: true,
      pivotAct: 3,
      mode: 'gate_race',
      gameMode: 'skirmish',
      modeLabel: 'FINALE · BATTLE OF ARAVEL GATE',
      title: 'The Aravel Gate Race',
      sectorId: 'gate',
      arena: 'open',
      enemyFaction: gateEnemy,
      unionPresence: 'hostile',
      allyFleet: { fighter_mk1: 2, corvette_mk1: 2, frigate_mk1: 0 },
      enemyFleet: { fighter_mk1: 2, corvette_mk1: 2, frigate_mk1: 1 },
      enemySkill: 'veteran',
      enemyLevelRange: [7, 9],
      allySkill: 'veteran',
      clockDelta: 0,
      resourceImpact: 'cores',
      tag1: 'FINALE · ARAVEL GATE',
      tag2: 'DECIDES SYSTEM FATE',
      tag3: 'MAJOR BATTLE',
      tier1Desc: 'Stop the Union Gate-Buster charges & cripple the rival flagship',
      tier2Desc: 'Clear all rival warships & secure the ancient Aravel Gate (+1 Prestige)',
      briefing: `${prof.act3Goal} ${unionAlliedNote}`
    };
  }

  /**
   * Campaign 2.0 (Section 11): 3-Trigger Sparing Dialogue Rule + Reactive OVA Bridge Comms
   * References clone count ONLY on: (1) Immediate Wake-Up line after death (with Quiet/Solar Flare signal lag),
   * (2) Milestone #5+ deaths, and (3) Escalating Aravel Union "Spares" hostility in Acts 2 & 3.
   */
  function pickReactiveComms(ctx) {
    const c = ctx || {};
    const facId = c.playerFaction || 'treaty';
    const prof = FACTION_CAMPAIGN_PROFILES[facId] || FACTION_CAMPAIGN_PROFILES.treaty;
    const count = c.cloneCount || 1;

    // TRIGGER 1: Immediate Wake-Up Line following death (with Signal Lag in The Quiet / Solar Flare)
    if (c.justDied) {
      if (c.signalLag) {
        const lagSource = c.lastDeathSector === 'quiet' ? 'the radar-dead rocks of The Quiet' : 'that solar flare';
        if (facId === 'concord') {
          return {
            speaker: prof.chiefSpeaker,
            role: `${prof.bayName.toUpperCase()} · SIGNAL LAG`,
            color: '#fbbf24',
            text: `"Static inside ${lagSource} severed your final upload, Warden. Ten minutes of memory are lost to the void. Your hull is gone."`
          };
        }
        if (facId === 'freehold') {
          return {
            speaker: prof.chiefSpeaker,
            role: `${prof.bayName.toUpperCase()} · STATIC PRINT`,
            color: '#f97316',
            text: `"Signal choked out in ${lagSource}, so you lost ten minutes of memory. Short version: you ate a broadside—your best mod is still floating out there."`
          };
        }
        return {
          speaker: prof.chiefSpeaker,
          role: `${prof.bayName.toUpperCase()} · SIGNAL LAG`,
          color: '#38bdf8',
          text: `"Welcome back, Commander—and sorry for the static. Your mesh port dropped sync in ${lagSource}, so you are missing the last ten minutes. Short version: you lost the hull."`
        };
      }

      // TRIGGER 2: Repeat Hull Loss banter (focuses on wasted shipyard steel / Print Tab / Nadir iron — no clone serial numbers!)
      if (count >= 4) {
        if (facId === 'concord') {
          return {
            speaker: 'PROCTOR SOLEN',
            role: 'NADIR FOUNDRY · HULL LOSSES',
            color: '#eab308',
            text: `"Another hull lost to the void, Warden. Nadir Foundry has little Rost iron left to indulge pride—recover your Field Mod pod next turn."`
          };
        }
        if (facId === 'freehold') {
          return {
            speaker: 'UNDERWRITER · CORP',
            role: 'KEDRA · PRINT TAB NOTICE',
            color: '#f97316',
            text: `"Repeated hull write-offs have pushed Backhaul’s Print Tab deep into the red. Scoop that Wreck Recovery pod before Corporate audits your berth."`
          };
        }
        return {
          speaker: 'HOLM / BAY-4',
          role: 'OSTERON DRYDOCK · HULL LOSSES',
          color: '#38bdf8',
          text: `"Bay 4 is burning through spare frames at twice spec, Commander. Scoop that Wreck Recovery pod next turn if you want your Field Mod back."`
        };
      }

      const secName = c.lastDeathSectorName || 'orbit';
      if (facId === 'concord') {
        return {
          speaker: prof.chiefSpeaker,
          role: prof.chiefRole,
          color: '#eab308',
          text: `"Rise again, Warden. Your Mantle endures unbroken; your old hull cools near ${secName}. Return to the line."`
        };
      }
      if (facId === 'freehold') {
        return {
          speaker: prof.chiefSpeaker,
          role: prof.chiefRole,
          color: '#f97316',
          text: `"Easy on the eyes—Pier Zero’s tank was running hot. Shake off the headache, check your Print Tab, and watch for your wreck near ${secName}."`
        };
      }
      return {
        speaker: prof.chiefSpeaker,
        role: prof.chiefRole,
        color: '#38bdf8',
        text: `"Coffee's hot, Commander. Welcome back. Your old hull's still cooling near ${secName}—scoop the wreck pod next turn if you want your mod back."`
      };
    }

    // TRIGGER 3: Escalating Aravel Union "Spares" hostility in Acts 2/3 or Stage 2+
    if (c.cutCollapsed || (c.act || 1) >= 2 && ((c.unionStage || 1) >= 2 || c.act >= 3)) {
      return {
        speaker: 'ROWAN MASON · DUSK YARD',
        role: c.act >= 3 ? 'ARAVEL UNION · GATE ASSAULT' : 'DUSK YARD RESISTANCE',
        color: '#f59e0b',
        text: `"Must be nice being a Spare. You wreck our buoys, wake up in a tank, and try again tomorrow. Our crews stay dead."`
      };
    }

    if (c.campaignCompleted) {
      return {
        speaker: prof.cmdSpeaker,
        role: prof.cmdRole,
        color: '#52e5b7',
        text: `"The Aravel Gate belongs to ${prof.shortName}, ${prof.commanderTitle}. The whole frontier will remember how this campaign ended."`
      };
    }

    if (c.wreckRecovered) {
      return {
        speaker: prof.chiefSpeaker,
        role: prof.drydockName.toUpperCase(),
        color: '#52e5b7',
        text: `"Pod cracked open clean—your Field Mod didn't even scorch. Bolting it right back onto the hardpoints."`
      };
    }

    if (c.heroicRescue) {
      return {
        speaker: prof.cmdSpeaker,
        role: prof.cmdRole,
        color: '#52e5b7',
        text: `"Word of that escape-pod pickup spread across the fleet. Mortal crews do not get second chances—saving them earns real Prestige."`
      };
    }

    if (c.prestigeBand === 'low') {
      return {
        speaker: prof.handlerName,
        role: prof.handlerRole,
        color: '#f59e0b',
        text: `"Patience at home port is thin, ${prof.commanderTitle}. I am flying defensive screen on your wing next op—prove your record holds up."`
      };
    }

    if (c.prestigeBand === 'high' && c.victories > 0) {
      return {
        speaker: prof.cmdSpeaker,
        role: prof.cmdRole,
        color: '#facc15',
        text: `"Outstanding flying, ${prof.commanderTitle}. Drydock just cleared High-Prestige Prototype upgrades for your flagship."`
      };
    }

    // Natural short lore snippet weaving in what happened last turn (no robotic skipped-ops logs!)
    const sk = c.skippedEvent || null;
    const facTitle = (fid) =>
      fid === 'concord' ? 'Concord' : fid === 'freehold' ? 'Farline' : fid === 'treaty' ? 'Treaty' : 'rival';
    const turnIdx = (c.turn || 1) + (c.victories || 0);

    if (sk && sk.lostWreck) {
      return {
        speaker: prof.chiefSpeaker,
        role: prof.chiefRole,
        color: prof.accent,
        text: `"Bad news from salvage control — scavengers picked your old wreck clean while we were busy. We'll build something better."`
      };
    }

    if (c.victory === false) {
      const lossLines = {
        treaty: `"Tough break out there, ${prof.commanderTitle}. Hull's patched and the board is already moving — regroup and hit them where they're thin."`,
        concord: `"A setback, nothing more, ${prof.commanderTitle}. The line endures while you endure. Prepare for the next engagement."`,
        freehold: `"Rough scrape, ${prof.commanderTitle}, but you brought the frame home. Patch the dents and take the next payday."`
      };
      return {
        speaker: prof.cmdSpeaker,
        role: prof.cmdRole,
        color: prof.accent,
        text: lossLines[facId] || lossLines.treaty
      };
    }

    if (sk && sk.enemyFaction) {
      const enemyNm = facTitle(sk.enemyFaction);
      const resNm = (sk.resourceShort || 'supply').toLowerCase();
      const lorePool = {
        treaty: [
          `"Clean flying, ${prof.commanderTitle}. While your wing was engaged, a ${enemyNm} ${resNm} run slipped past the outer beacons — we'll catch the next one."`,
          `"Good work out there. Word from the belt says ${enemyNm} haulers took advantage of the distraction to move ${resNm}, but you kept our lanes open."`,
          `"Solid sortie, ${prof.commanderTitle}. ${enemyNm} pushed a quiet ${resNm} barge through while you fought — the miners noticed who actually showed up."`
        ],
        concord: [
          `"The line held, ${prof.commanderTitle}. ${enemyNm} ships slipped ${resNm} through an unguarded lane while you were busy — their luck won't last."`,
          `"Well executed. Scouts report ${enemyNm} moved ${resNm} during the engagement, yet the sector still answers to Concord steel."`,
          `"Order holds, ${prof.commanderTitle}. Let ${enemyNm} celebrate a single ${resNm} run — we control the high orbits."`
        ],
        freehold: [
          `"Nice flying, ${prof.commanderTitle}! ${enemyNm} brass snuck a ${resNm} barge past while we were busy, but our bays are fuller than theirs tonight."`,
          `"Clean haul! Heard ${enemyNm} moved some ${resNm} unopposed on the far side of the belt — plenty more where that came from."`,
          `"That's how we earn our keep, ${prof.commanderTitle}. ${enemyNm} got one ${resNm} shipment through, and they're already paying double for escorts."`
        ]
      };
      const lines = lorePool[facId] || lorePool.treaty;
      return {
        speaker: prof.cmdSpeaker,
        role: prof.cmdRole,
        color: prof.accent,
        text: lines[turnIdx % lines.length]
      };
    }

    const cleanPool = {
      treaty: `"Good work, ${prof.commanderTitle}. The belt miners are watching closely — every clean sortie buys us more breathing room in Aravel."`,
      concord: `"Well executed, ${prof.commanderTitle}. Order returns to the sector one engagement at a time."`,
      freehold: `"Sweet flying, ${prof.commanderTitle}. Salvage is stacked high and the crews are already talking about your run."`
    };
    return {
      speaker: prof.cmdSpeaker,
      role: prof.cmdRole,
      color: prof.accent,
      text: cleanPool[facId] || cleanPool.treaty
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

  function getFactionProfile(id) {
    return FACTION_CAMPAIGN_PROFILES[id] || FACTION_CAMPAIGN_PROFILES.treaty;
  }

  function getLivingEvent(id) {
    return LIVING_SECTOR_EVENTS.find((e) => e.id === id) || null;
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
    FACTION_CAMPAIGN_PROFILES,
    ACT_DEFINITIONS,
    OP_TEMPLATES,
    FOLLOW_UP_TEMPLATES,
    LIVING_SECTOR_EVENTS,
    buildWreckRecoveryOp,
    buildPivotOp,
    pickReactiveComms,
    getSector,
    getMission,
    getTradeLane,
    getFieldMod,
    getDrydockUpgrade,
    getUnionFavor,
    getFactionProfile,
    getLivingEvent
  };
})(window);
