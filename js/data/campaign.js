(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  /**
   * Aravel System Campaign Data Registry (Phase 2 + Phase 3).
   * - 14 canonical celestial locations across 3 concentric zones + Fog of War
   * - 4-Passage Middle Belt rules (Cinder Crossing, The Quiet, Dusk Yard, The Scrapyard)
   * - 5-Resource Behind-the-Scenes Living Economy & 4 Automated Freighter Lanes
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
   * 14 Aravel System Nodes (normalized polar coords r=0..1, a=radians).
   */
  const SECTORS = [
    {
      id: 'rost',
      name: 'Rost',
      subtitle: 'Aravel I · Iron Strip Mines',
      zone: 'INNER CORE',
      r: 0.21,
      a: -2.45,
      size: 11,
      color: '#d97757',
      initialOwner: 'concord',
      initialRevealed: true,
      arena: 'planet',
      primaryResource: 'metals',
      desc: 'Scorched, airless iron-slag planet close to Aravel. Held by an under-supplied Concord skeleton garrison — prime early raid target.'
    },
    {
      id: 'hearth',
      name: 'Hearth',
      subtitle: 'Aravel II · Union Homeworld',
      zone: 'INNER CORE',
      r: 0.25,
      a: -0.65,
      size: 15,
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
      r: 0.27,
      a: 1.55,
      size: 12,
      color: '#c27a56',
      initialOwner: 'union',
      initialRevealed: true,
      arena: 'planet',
      primaryResource: 'cores',
      desc: 'Wind-scoured frontier domes on Pell with scarred moon Grit refining critical reactor electronics near the belt edge.'
    },
    {
      id: 'cinder_crossing',
      name: 'Cinder Crossing',
      subtitle: 'Heavy Highway · Toll Fortress',
      zone: 'MIDDLE BELT',
      beltPassage: 'HEAVY HIGHWAY · Concord Tolls (All Hulls)',
      r: 0.50,
      a: -1.15,
      size: 13,
      color: '#fb7185',
      initialOwner: 'concord',
      initialRevealed: true,
      arena: 'asteroids',
      primaryResource: 'fuel',
      desc: 'The sole beacon-cleared deep corridor across the Cinder Belt wide enough for bulk tankers and capital ships. Heavily taxed by Concord.'
    },
    {
      id: 'scrapyard',
      name: 'The Scrapyard',
      subtitle: 'Raider Backdoor · Salvage Hub',
      zone: 'MIDDLE BELT',
      beltPassage: 'RAIDER BACKDOOR · Hostile Freehold Debris',
      r: 0.52,
      a: 0.65,
      size: 11,
      color: '#f59e0b',
      initialOwner: 'freehold',
      initialRevealed: true,
      arena: 'asteroids',
      primaryResource: 'parts',
      desc: 'Hidden Freehold chop-shop deep in soot-dark rocks where licensed haulers are secretly bolted with naval torpedo racks.'
    },
    {
      id: 'quiet',
      name: 'The Quiet',
      subtitle: 'Stealth Rat-Run · Thermal Sinks',
      zone: 'MIDDLE BELT',
      beltPassage: 'STEALTH RAT-RUN · Fighters & Corvettes',
      r: 0.50,
      a: 2.35,
      size: 10,
      color: '#64748b',
      initialOwner: 'unclaimed',
      initialRevealed: true,
      arena: 'asteroids',
      primaryResource: 'cores',
      desc: 'Dense cluster of radar-absorbing soot asteroids letting small strike wings and couriers bypass Cinder Crossing unseen.'
    },
    {
      id: 'dusk_yard',
      name: 'Dusk Yard',
      subtitle: 'Diplomatic Berth · Capital Drydock',
      zone: 'MIDDLE BELT',
      beltPassage: 'DIPLOMATIC BERTH · Open in Union Stage 1',
      r: 0.53,
      a: -2.95,
      size: 14,
      color: '#a3b8cc',
      initialOwner: 'union',
      initialRevealed: true,
      arena: 'asteroids',
      primaryResource: 'parts',
      desc: 'Hollowed-out dwarf planet housing Aravel’s only zero-G drydock capable of building capital warships. Union-run with Freehold hauling contracts.'
    },
    {
      id: 'osteron',
      name: 'Osteron',
      subtitle: 'Treaty Home · Storm Fuel Skimmers',
      zone: 'OUTER RIM',
      r: 0.77,
      a: 2.85,
      size: 18,
      color: '#34d399',
      initialOwner: 'treaty',
      initialRevealed: true,
      arena: 'planet',
      primaryResource: 'fuel',
      desc: 'Colossal green gas giant where The Bellar Treaty operates storm-cloud fuel skimmers under a commercial charter with local ice-moon crews.'
    },
    {
      id: 'sarn',
      name: 'Sarn & Nadir',
      subtitle: 'Concord Naval HQ & Foundry',
      zone: 'OUTER RIM',
      r: 0.80,
      a: -0.55,
      size: 17,
      color: '#93c5fd',
      initialOwner: 'concord',
      initialRevealed: true,
      arena: 'planet',
      primaryResource: 'parts',
      desc: 'Ringed ice giant whose frozen moon Nadir houses the Concord’s isolated central naval anchorage and weary career command staff.'
    },
    {
      id: 'umber',
      name: 'Umber',
      subtitle: 'Sensor Relay · Dark-Side Drop',
      zone: 'OUTER RIM',
      r: 0.78,
      a: -1.85,
      size: 11,
      color: '#475569',
      initialOwner: 'concord',
      initialRevealed: true,
      arena: 'planet',
      primaryResource: 'cores',
      desc: 'Pitch-black outer rock. Concord runs a long-range Sensor Relay on its sunlit face while smugglers raw-jump behind its dark side.'
    },
    {
      id: 'gate',
      name: 'Aravel Gate',
      subtitle: 'Ancient Hyperlane Relic',
      zone: 'OUTER RIM',
      r: 0.90,
      a: 0.22,
      size: 16,
      color: '#c084fc',
      isGate: true,
      initialOwner: 'concord',
      initialRevealed: true,
      arena: 'open',
      primaryResource: 'cores',
      desc: 'Irreplaceable alien transit ring encrusted in Concord floodlights, control rigs, and defense turrets. The supreme prize of the system.'
    },
    {
      id: 'jags',
      name: 'The Jags',
      subtitle: 'Uncharted Tumbling Ice Field',
      zone: 'OUTER RIM (FOG)',
      r: 0.76,
      a: -2.42,
      size: 9,
      color: '#64748b',
      initialOwner: 'unclaimed',
      initialRevealed: false,
      arena: 'asteroids',
      primaryResource: 'fuel',
      desc: 'Treacherous tumbling ice and rock field between Osteron and Sarn. Dimmed until scout intel maps its safe corridors.'
    },
    {
      id: 'isk',
      name: 'Isk',
      subtitle: 'Uncharted Tilted Ice Dwarf',
      zone: 'OUTER RIM (FOG)',
      r: 0.88,
      a: 1.50,
      size: 9,
      color: '#64748b',
      initialOwner: 'unclaimed',
      initialRevealed: false,
      arena: 'open',
      primaryResource: 'cores',
      desc: 'Pitch-black outer ice dwarf on an eccentric orbit — ideal blank staging ground for hidden forward listening posts.'
    },
    {
      id: 'wake',
      name: 'The Wake',
      subtitle: 'Uncharted Outer Comet Cloud',
      zone: 'OUTER RIM (FOG)',
      r: 0.89,
      a: 2.15,
      size: 10,
      color: '#64748b',
      initialOwner: 'freehold',
      initialRevealed: false,
      arena: 'asteroids',
      primaryResource: 'fuel',
      desc: 'Untracked comet cloud along the system rim where Freehold tankers crack crude fuel and blockade-runners make raw jumps.'
    }
  ];

  const SECTOR_BY_ID = {};
  SECTORS.forEach((s) => {
    SECTOR_BY_ID[s.id] = s;
  });

  /**
   * 4 Automated Freighter Trade Lanes (Phase 3 Living Economy).
   */
  const TRADE_LANES = [
    {
      id: 'fuel_spine',
      name: 'The Fuel Spine',
      resource: 'fuel',
      ownerFaction: 'concord',
      color: '#38bdf8',
      dashed: false,
      nodes: ['osteron', 'cinder_crossing', 'dusk_yard', 'hearth'],
      raidTitle: 'Raid Fuel Spine Tankers',
      raidDesc: 'Ambush a Concord gas tanker run near Cinder Crossing to cut imperial Reactor Fuel.'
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
      nodes: ['umber', 'quiet', 'scrapyard', 'osteron'],
      raidTitle: 'Ambush Shadow-Lane Smugglers',
      raidDesc: 'Intercept transponder-off couriers threading The Quiet to deny enemy High-Tech Cores.'
    }
  ];

  /**
   * Act 1 Vertical Slice: The Bellar Treaty — 8 Escalating Cold Peace Missions.
   * Each mission teaches a clear mechanic while moving the Aravel story forward.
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
      title: 'Silent Staging',
      sectorId: 'quiet',
      mode: 'skirmish',
      arena: 'asteroids',
      enemyFaction: 'freehold',
      unionPresence: 'none',
      recommendedHull: 'fighter_mk1',
      forcePlayerHull: null,
      allyFleet: { fighter_mk1: 1, corvette_mk1: 0, frigate_mk1: 0 },
      enemyFleet: { fighter_mk1: 2, corvette_mk1: 1, frigate_mk1: 0 },
      enemySkill: 'rookie',
      allySkill: 'veteran',
      teachingTag: 'ASTEROID COVER · STEALTH BELT PASSAGE',
      briefing:
        'We cannot cross Concord-held Cinder Crossing openly. Slip through The Quiet—a soot-dark asteroid rat-run—with a wingman and clear out Freehold scouts before our Vanguard Corvettes stage inside.',
      commsQuote: '"Treaty Intel: Use Cyan Energy to strip that Mule-Rig’s narrow front shield, then flank around the rocks."',
      rewards: {
        unionTrustDelta: 4,
        unlockHull: 'corvette_mk1',
        flipSector: { sectorId: 'quiet', owner: 'treaty' },
        disruptResource: null,
        revealSectors: ['jags']
      }
    },
    {
      id: 'm3_grit_flashpoint',
      order: 3,
      code: 'OP-03',
      title: 'Grit Ore Flashpoint',
      sectorId: 'pell',
      mode: 'skirmish',
      arena: 'planet',
      enemyFaction: 'freehold',
      unionPresence: 'neutral',
      recommendedHull: 'corvette_mk1',
      forcePlayerHull: null,
      allyFleet: { fighter_mk1: 1, corvette_mk1: 0, frigate_mk1: 0 },
      enemyFleet: { fighter_mk1: 2, corvette_mk1: 1, frigate_mk1: 0 },
      enemySkill: 'veteran',
      allySkill: 'veteran',
      teachingTag: 'Q-SHIELDS · CORVETTE TURRETS · UNION DIPLOMACY',
      briefing:
        'Take the helm of your new Vanguard Corvette. Freehold claim-jumpers are poaching High-Tech ore off Grit right under an Aravel Union patrol’s nose. Raise [Q] shields against volleys—and DO NOT provoke the Union platform.',
      commsQuote: '"Union Picket: Keep your guns off our ring, Bellar. Clear the raiders and we stay friends."',
      rewards: {
        unionTrustDelta: 10,
        unlockHull: null,
        flipSector: null,
        disruptResource: { resource: 'cores', faction: 'freehold', turns: 2 },
        revealSectors: []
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
      title: 'Black-Site Recon',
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
      teachingTag: 'AUTO-PD DEFENSE · OVERCLOCK / RUN HOT',
      briefing:
        'Freehold clans are arming cargo haulers inside The Scrapyard. Punch into their debris maze, let [T] AUTO point-defense shred incoming missiles, and smash their armed Mule-Rig escorts to uncover their outer-rim smuggling charts.',
      commsQuote: '"Scout Wing: Heavy torpedo signatures in the rocks! Keep your PD mounts online!"',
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
        'A three-tanker Concord fuel convoy is crossing the Cinder Belt toward Nadir Base. Use [Tab] to lock tankers and [3] FOCUS TARGET to direct your wingmen. Sinking these tankers starves Concord’s Reactor Fuel for the rest of Act 1.',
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
      unionPresence: 'dynamic', // Neutral if Union Trust >= 45, Hostile if burned below 45!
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
        revealSectors: ['jags', 'isk', 'wake']
      }
    }
  ];

  function getSector(id) {
    return SECTOR_BY_ID[id] || SECTORS[0];
  }

  function getMission(id) {
    return ACT1_MISSIONS.find((m) => m.id === id) || null;
  }

  function getTradeLane(id) {
    return TRADE_LANES.find((l) => l.id === id) || null;
  }

  HB.CampaignData = {
    RESOURCE_IDS,
    RESOURCES,
    SECTORS,
    SECTOR_BY_ID,
    TRADE_LANES,
    ACT1_MISSIONS,
    getSector,
    getMission,
    getTradeLane
  };
})(window);
