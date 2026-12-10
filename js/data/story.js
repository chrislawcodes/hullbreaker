(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  /**
   * BITTER ORBIT — Story & Mission Briefing Registry (HB.StoryData)
   *
   * Single clean data file for all narrative copy shown on:
   *   1) Ops Map Mission Cards (`cardHook`: ~12-18 words, 1 crisp sentence)
   *   2) Pre-Sortie Mission Briefings (`briefing`: ~30-45 words, 2-3 sentences + commander header)
   *   3) Milestone Briefing Callouts (`MILESTONE_NOTES`: Turn 1 arrival, First Clone decant, Act II/III)
   *
   * Supported template tokens inside any string:
   *   {sector} -> Sector name (e.g., "Lantern Cut", "Rost")
   *   {enemy}  -> Rival faction name (e.g., "Meridian Concord", "The Freehold")
   */

  const COMMANDERS = {
    treaty: {
      name: 'ADMIRAL VANE',
      role: 'BELLAR TREATY OPS · OSTERON',
      color: '#38bdf8'
    },
    concord: {
      name: 'ARCHON SOLIS',
      role: 'MERIDIAN CONCORD · SARN & NADIR',
      color: '#f87171'
    },
    freehold: {
      name: 'BOSS KAEL',
      role: 'FREEHOLD SYNDICATE · CINDER BELT',
      color: '#fbbf24'
    }
  };

  const SECTOR_FLAVOR = {
    osteron: 'the fading Treaty stronghold orbiting above storm-lashed cloud decks',
    rost: 'a heavy-metal mining world choked by orbital gantries and dark-side shadow',
    sarn_nadir: 'the twin industrial moons feeding Concord shipyards',
    hearth: 'an agri-dome world where Union freighters load grain for the outer belt',
    dusk_yard: 'the Aravel Union drydock where local miners trade under wary truce',
    lantern_cut: 'the belt passage kept open by Union clearing satellites',
    cinder_crossing: 'the main rubble corridor linking inner core worlds to the rim',
    quiet: 'a dead-signal belt pocket where repulsor buoys shove rocks aside in silence',
    scrapyard: 'a drifting graveyard of stripped hulls and smuggler caches',
    pell_grit: 'a dust-choked ore claim fought over by rival prospectors',
    umber: 'a dark outer-rim moon hiding listening posts and fuel dumps',
    gate: 'the silent ancient ring at the edge of the Aravel Reach'
  };

  /**
   * Mission story hooks & briefings keyed by mission mode, with faction-specific entries.
   * Add more entries to any array to expand variety — missions deterministically pick by op hash.
   */
  const MISSION_STORIES = {
    denial_skirmish: {
      treaty: [
        {
          cardHook: '{enemy} recon wings are probing {sector} with transponders dark.',
          briefing:
            'Bellar sensors caught {enemy} fighters running dark across {sector}. The Treaty cannot afford an open incident yet, so fly clean, break their patrol line, and leave nothing behind to trace back to Osteron.'
        },
        {
          cardHook: 'Unmarked {enemy} scouts are pressuring civilian skimmers near {sector}.',
          briefing:
            'Local traffic control around {sector} is being bullied off its lanes by {enemy} interceptors. Push them back before the miners decide the Treaty can no longer keep order in its own sky.'
        }
      ],
      concord: [
        {
          cardHook: '{enemy} holdouts are shadowing Concord survey craft over {sector}.',
          briefing:
            'Outdated {enemy} pickets are loitering along our approach vectors at {sector}. Clear the corridor with decisive force and remind the Reach who owns the future of this system.'
        },
        {
          cardHook: 'Hostile {enemy} raiders are testing our perimeter near {sector}.',
          briefing:
            'Concord logistics depend on uninterrupted transit past {sector}. Sweep the {enemy} screen before they can tag our freight schedules for a larger strike.'
        }
      ],
      freehold: [
        {
          cardHook: '{enemy} patrols are trying to fence off salvage lanes in {sector}.',
          briefing:
            'The big powers think they can draw borders through {sector} and tax everyone else out of business. Hit their {enemy} patrol first, grab what floats, and bounce before reinforcements arrive.'
        },
        {
          cardHook: 'A {enemy} sweep flight just entered {sector} hunting belt runners.',
          briefing:
            'One of our scouts barely slipped past a {enemy} patrol in {sector}. Ambush them while they are spread out — if we break their wing, the lane stays open for our haulers all week.'
        }
      ]
    },

    belt_patrol: {
      treaty: [
        {
          cardHook: '{enemy} skirmishers are staking out asteroid choke points in {sector}.',
          briefing:
            '{enemy} pilots are using the rock cover in {sector} to choke off Treaty patrols. Thread the debris field, flush them out of cover, and keep the passage open without sparking a wider brawl.'
        },
        {
          cardHook: 'Miners reported armed {enemy} craft lurking inside {sector}.',
          briefing:
            'Union haulers stopped crossing {sector} after spotting {enemy} transponders in the rubble. Drive the hostiles out cleanly so ore shipments keep moving — and watch your stray fire near local buoys.'
        }
      ],
      concord: [
        {
          cardHook: '{enemy} ambush flights are hiding among the rocks of {sector}.',
          briefing:
            'Irregular {enemy} craft have been using {sector} as a staging pocket to harass our convoys. Sweep the belt corridor and deny them cover.'
        },
        {
          cardHook: 'Concord transit through {sector} is stalled by {enemy} pickets.',
          briefing:
            'Our supply timetable cannot wait for belt politics. Enter {sector}, dismantle the {enemy} screen, and lock down the crossing.'
        }
      ],
      freehold: [
        {
          cardHook: '{enemy} gunships are sweeping our hidden caches in {sector}.',
          briefing:
            '{enemy} patrols are sniffing too close to Freehold bolt-holes in {sector}. Use the asteroids to get inside their guard, wreck their flight, and keep the belt ours.'
        },
        {
          cardHook: 'A {enemy} patrol is levying tolls on independent ships in {sector}.',
          briefing:
            'Nobody pays protection money in the belt except to us — or nobody at all. Jump the {enemy} flight in {sector} and send them limping back to port.'
        }
      ]
    },

    convoy_ambush: {
      treaty: [
        {
          cardHook: '{enemy} fuel tankers are slipping through {sector} under light guard.',
          briefing:
            'Intelligence tagged a {enemy} tanker run cutting through {sector} ahead of schedule. Cripple their freighters before they reach dock — without fuel and parts, their forward wings stall out.'
        },
        {
          cardHook: 'Unregistered {enemy} cargo haulers are running war materiel past {sector}.',
          briefing:
            'That convoy moving through {sector} is carrying munitions disguised as miner ore. Hit the tankers hard before they clear the sector and vanish into {enemy} drydocks.'
        }
      ],
      concord: [
        {
          cardHook: '{enemy} supply barges are attempting a fast run across {sector}.',
          briefing:
            'Rival logistics vessels are trying to resupply {enemy} garrisons through {sector}. Intercept the convoy, eliminate the cargo hulls, and tighten the economic vise.'
        },
        {
          cardHook: 'A {enemy} haulage train is crossing {sector} with minimal escort.',
          briefing:
            'Every freighter that makes it past {sector} buys {enemy} another week of resistance. Cut the convoy down before it reaches safety.'
        }
      ],
      freehold: [
        {
          cardHook: 'Fat {enemy} ore tankers are lumbering through {sector} — ripe for the taking.',
          briefing:
            'Three loaded {enemy} tankers just entered {sector} with only a token guard. Crack those cargo hulls open before they reach their station turrets and we eat like kings.'
        },
        {
          cardHook: '{enemy} corporate haulers are shipping fresh reactor cores past {sector}.',
          briefing:
            'Those {enemy} haulers in {sector} are packed with high-grade cores and parts. Hit them fast, dodge the escort, and bleed their supply line dry.'
        }
      ]
    },

    keep_standing: {
      treaty: [
        {
          cardHook: '{enemy} raiders are closing on civilian grain barges near {sector}.',
          briefing:
            'Unarmed freighters carrying food and parts through {sector} just broadcast a distress squawk — {enemy} raiders are inbound. Keep at least two barges intact until they dock; the miners are watching who actually protects them.'
        }
      ],
      concord: [
        {
          cardHook: 'A Concord logistics convoy in {sector} is under {enemy} ambush.',
          briefing:
            'Our supply haulers traversing {sector} have drawn {enemy} interceptors. Form a screen around the freighters and escort them into station defense range.'
        }
      ],
      freehold: [
        {
          cardHook: 'Friendly belt haulers in {sector} are being hunted by {enemy} patrols.',
          briefing:
            'Independent barges moving our salvage through {sector} got jumped by {enemy} fighters. Get in front of those raiders and keep our haulers breathing until they dock.'
        }
      ]
    },

    station_capture: {
      treaty: [
        {
          cardHook: '{enemy} seized an orbital gantry above {sector} to tax local miners.',
          briefing:
            'A {enemy} garrison has locked down the transfer gantry over {sector}. Do not blow it to scrap — suppress its hull below 35% to kill its turrets, then hold inside the ring so Treaty marines can board it intact.'
        }
      ],
      concord: [
        {
          cardHook: 'An intact {enemy} relay gantry in {sector} can anchor our inner grid.',
          briefing:
            'Destroying the orbital gantry at {sector} wastes months of fabrication. Knock out its {enemy} escort, disable the station guns below 35% hull, and hold close while boarding shuttles take control.'
        }
      ],
      freehold: [
        {
          cardHook: 'A {enemy} ore gantry over {sector} is sitting on a mountain of salvage.',
          briefing:
            'If we crack that {enemy} gantry at {sector} cleanly, we get the dock AND everything stored inside. Batter its hull under 35% to fry the turrets, then hold the ring while our crew steals the keys.'
        }
      ]
    },

    wreck_recovery: {
      treaty: [
        {
          cardHook: 'Your downed hull is still drifting in {sector} with an intact Field Mod.',
          briefing:
            'Your previous Tour left a live black-box pod floating in the wreckage at {sector}. Clear the scavengers, fly inside the yellow recovery ring, and pull your hardware back before {enemy} strips it.'
        }
      ],
      concord: [
        {
          cardHook: 'Recover high-value gear from your previous Vessel drifting in {sector}.',
          briefing:
            'Concord telemetry locked onto your prior Vessel’s intact Field Mod pod in {sector}. Hold inside the yellow recovery zone to reclaim Concord property before {enemy} scavengers claim it.'
        }
      ],
      freehold: [
        {
          cardHook: 'Your last Print left good gear floating in {sector} — go grab it back.',
          briefing:
            'No sense letting {enemy} vultures loot your last ship in {sector}. Scoop the yellow wreck pod to recover your Field Mod and pay them back for the clone bill.'
        }
      ]
    }
  };

  /**
   * Key Campaign Milestone Callouts woven cleanly into the Mission Briefing card
   * so players feel the larger plot & cloning lore without extra interrupting popups.
   */
  const MILESTONE_NOTES = {
    turn_1: {
      treaty: {
        head: 'TOUR #1 · ARRIVAL DISPATCH',
        text: 'The Bellar Treaty built the Aravel Reach, but Meridian Concord is closing in and local miners trust neither side. You are neural-synced to Osteron’s vats — prove yourself here to earn Corvette command.'
      },
      concord: {
        head: 'VESSEL #1 · ARRIVAL DISPATCH',
        text: 'Meridian Concord is ready to replace the fading Bellar Treaty across Aravel. Break rival control over the mining belt, keep local Union workers compliant, and earn your way into heavy warships.'
      },
      freehold: {
        head: 'PRINT #1 · ARRIVAL DISPATCH',
        text: 'Two bloated empires are circling the Aravel Reach while miners get ground in the middle. The Freehold plays both sides from the rocks — win raids, stack Salvage, and carve out our own fleet.'
      }
    },
    first_clone: {
      treaty: {
        head: 'TOUR #2 · VAT DECANT LOG',
        text: 'Cold fluid drains from the cradle as your helmet sync locks in. Your last hull is ash, but Osteron’s vats kept your memories — it’s why the uncloned miners bitterly call off-world pilots "Spares."'
      },
      concord: {
        head: 'VESSEL #2 · RE-EMBODIMENT LOG',
        text: 'Neural continuity verified at 99.4%. Concord doctrine treats Vessels as expendable instruments, though losing hulls still costs Prestige with Command — and widens the gulf with local Union crews.'
      },
      freehold: {
        head: 'PRINT #2 · BACK-ALLEY DECANT',
        text: 'Fresh Print smells like ozone and cheap coolant, and the syndicate docked your Prestige for the vat fee. Local miners don’t get second chances — which is why they hate watching "Spares" walk back into the bar.'
      }
    },
    act_2: {
      treaty: {
        head: 'ACT II · THE CRACKDOWN',
        text: 'The polite facade in Aravel is dead. With Corvette command unlocked, the Treaty expects you to hold the Cinder Belt before Meridian Concord seals every crossing.'
      },
      concord: {
        head: 'ACT II · THE CRACKDOWN',
        text: 'Open hostilities have begun across the Cinder Belt. Take command of your new Corvette and crush rival holdouts before Union unrest spreads.'
      },
      freehold: {
        head: 'ACT II · THE CRACKDOWN',
        text: 'The big powers just dropped the act and turned the belt into a shooting gallery. Your new Corvette gives the Freehold real teeth — time to make them bleed for every rock.'
      }
    },
    act_3: {
      treaty: {
        head: 'ACT III · THE GATE RACE',
        text: 'The Aravel Union miners have snapped and turned against all off-world "Spares." Take your Aegis Frigate to the outer rim — whoever holds the ancient Aravel Gate decides the Reach.'
      },
      concord: {
        head: 'ACT III · THE GATE RACE',
        text: 'Union rebels are rushing the ancient Aravel Gate with demolition charges. Deploy your Covenant Frigate and secure the ring for Meridian Concord.'
      },
      freehold: {
        head: 'ACT III · THE GATE RACE',
        text: 'Miners are blowing the docks and the empires are throwing everything at the Aravel Gate. Roll out your Ironclad Frigate and steal the biggest prize in the system.'
      }
    }
  };

  const FACTION_DISPLAY = {
    treaty: 'Bellar Treaty',
    concord: 'Meridian Concord',
    freehold: 'Freehold',
    union: 'Aravel Union'
  };

  function hashStr(str) {
    let h = 2166136261;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
  }

  function fillTokens(text, tokens) {
    return String(text || '')
      .replace(/\{sector\}/g, tokens.sector || 'this sector')
      .replace(/\{enemy\}/g, tokens.enemy || 'Rival');
  }

  function getCommander(factionId) {
    return COMMANDERS[factionId] || COMMANDERS.treaty;
  }

  function getMissionStory(mission, playerFaction, sectorObj) {
    const fac = COMMANDERS[playerFaction] ? playerFaction : 'treaty';
    const cmd = getCommander(fac);
    const enemyName =
      FACTION_DISPLAY[(mission && mission.enemyFaction) || 'concord'] || 'Rival';
    const sectorName =
      (sectorObj && sectorObj.name) ||
      (mission && mission.sectorId ? mission.sectorId.replace(/_/g, ' ') : 'the sector');
    const tokens = { sector: sectorName, enemy: enemyName };

    // Major Battles / Pivots keep their authored high-stakes briefing
    if (mission && mission.isPivot) {
      return {
        commander: cmd,
        cardHook:
          mission.pivotAct === 1
            ? 'The Cold Peace shatters at Cinder Crossing — seize the toll fort to unlock Corvettes.'
            : mission.pivotAct === 2
              ? 'Aravel Union miners snap and seal Dusk Yard — break through to unlock Frigates.'
              : 'All factions converge on the ancient Aravel Gate in the decisive battle for the Reach.',
        briefing: mission.briefing || ''
      };
    }

    const modeKey = (mission && mission.mode) || 'denial_skirmish';
    const modePool = MISSION_STORIES[modeKey] || MISSION_STORIES.denial_skirmish;
    const list = (modePool && (modePool[fac] || modePool.treaty)) || [];
    if (list.length > 0) {
      const idx = hashStr((mission && mission.id) || (mission && mission.title) || modeKey) % list.length;
      const entry = list[idx];
      return {
        commander: cmd,
        cardHook: fillTokens(entry.cardHook, tokens),
        briefing: fillTokens(entry.briefing, tokens)
      };
    }

    const flavor = sectorObj && SECTOR_FLAVOR[sectorObj.id] ? ` — ${SECTOR_FLAVOR[sectorObj.id]}` : '';
    return {
      commander: cmd,
      cardHook: `${enemyName} forces are contesting ${sectorName}.`,
      briefing: `${enemyName} patrols have moved into ${sectorName}${flavor}. Break their hold to open extraction, or sweep the entire wing for extra Prestige.`
    };
  }

  function getMilestoneNote(campaignState) {
    if (!campaignState) return null;
    const fac = COMMANDERS[campaignState.playerFaction] ? campaignState.playerFaction : 'treaty';
    const turn = campaignState.turn || 1;
    const clones = campaignState.cloneCount || 1;
    const act = campaignState.act || 1;

    if (clones === 2 && !campaignState._seenFirstCloneNote) {
      return MILESTONE_NOTES.first_clone[fac] || null;
    }
    if (turn <= 1) {
      return MILESTONE_NOTES.turn_1[fac] || null;
    }
    if (act === 2 && (campaignState.storyClock || 0) === 0) {
      return MILESTONE_NOTES.act_2[fac] || null;
    }
    if (act === 3 && (campaignState.storyClock || 0) === 0) {
      return MILESTONE_NOTES.act_3[fac] || null;
    }
    return null;
  }

  /**
   * In-flight radio beats triggered during the 20s tactical approach, on enemy radar detection,
   * and when primary objectives clear. Keep each line short (~10-18 words) so it reads cleanly mid-flight.
   */
  const IN_FLIGHT_BEATS = {
    arrival: {
      denial_skirmish: {
        treaty: 'Hostile {enemy} patrol is holding orbit ahead in {sector}. Set wingmen orders and close on your terms.',
        concord: '{enemy} pickets are circling {sector} ahead. Form up your flight and sweep them clean.',
        freehold: '{enemy} patrol is cruising blind up ahead in {sector}. Line up your attack run before they spot us.'
      },
      belt_patrol: {
        treaty: 'Sensors show {enemy} scouts threading the rocks of {sector}. Use the asteroids to close clean.',
        concord: '{enemy} raiders are lurking inside {sector}. Keep your wingmen tight and clear the lane.',
        freehold: '{enemy} flight is sniffing around {sector}. Slip through the rubble and jump them on our terms.'
      },
      convoy_ambush: {
        treaty: '{enemy} fuel tankers are transiting {sector} ahead. Crack their hulls before they reach the station.',
        concord: 'Target convoy spotted ahead in {sector}. Sink at least two haulers to break their supply run.',
        freehold: 'Fat {enemy} tankers cruising right down {sector}. Move in fast, pop their hulls, and grab the salvage.'
      },
      keep_standing: {
        treaty: 'Keep close to the three haulers through {sector}. Raiders are staging ahead — intercept them before they reach the convoy.',
        concord: 'Our supply haulers are moving through {sector}. Watch the forward radar for {enemy} raiders.',
        freehold: 'Three friendly haulers are counting on us in {sector}. Stay sharp — {enemy} raiders are waiting up the lane.'
      },
      station_capture: {
        treaty: 'The {sector} outpost is ahead under {enemy} guard. Clear the screen, weaken the station hull, then hold close to board.',
        concord: '{enemy} holds the {sector} gantry ahead. Strip its defenses and move inside the capture ring intact.',
        freehold: 'Target outpost is sitting ahead in {sector}. Knock down its escort, soften the hull, and board it before they scuttle.'
      }
    },
    contact: {
      treaty: 'Contacts just lit their burners — {enemy} picked us up on radar! Weapons free.',
      concord: 'Enemy transponders spiked. {enemy} patrol has locked our approach — engage!',
      freehold: 'They spotted us! {enemy} flight is breaking patrol and burning straight in!'
    },
    contact_convoy_escort: {
      treaty: 'Raider flight detected ahead! {enemy} interceptors are diving on the haulers — intercept!',
      concord: 'Hostile raiders breaking cover up the lane. Intercept them before they touch our convoy!',
      freehold: 'Heads up — {enemy} raiders just lit burners toward our haulers! Cut them off!'
    },
    cleared: {
      treaty: 'Primary goal secured. Fly out past the green perimeter to extract safely, or wipe the remaining hostiles for a bonus.',
      concord: 'Objective complete. Cross the green ring to bank the win, or finish the remaining {enemy} ships for bonus Prestige.',
      freehold: 'Job done! Burn past the green ring to cash out clean, or stick around and wreck the rest for extra Prestige.'
    }
  };

  function getInFlightBeats(mission, playerFaction, sectorObj, enemyFacObj) {
    const fac = COMMANDERS[playerFaction] ? playerFaction : 'treaty';
    const cmd = getCommander(fac);
    const modeKey = (mission && mission.mode) || 'denial_skirmish';
    const tokens = {
      sector: (sectorObj && sectorObj.name) || (mission && mission.sectorId) || 'the sector',
      enemy: (enemyFacObj && enemyFacObj.name) || (mission && mission.enemyFaction) || 'hostile'
    };
    const arrPool = IN_FLIGHT_BEATS.arrival[modeKey] || IN_FLIGHT_BEATS.arrival.denial_skirmish;
    const contactPool =
      modeKey === 'keep_standing' ? IN_FLIGHT_BEATS.contact_convoy_escort : IN_FLIGHT_BEATS.contact;

    return {
      arrival: {
        speaker: cmd.name,
        role: 'APPROACH BRIEF',
        color: cmd.color,
        text: fillTokens(arrPool[fac] || arrPool.treaty, tokens)
      },
      contact: {
        speaker: 'WINGMAN LEAD',
        role: 'RADAR CONTACT',
        color: '#f59e0b',
        text: fillTokens(contactPool[fac] || contactPool.treaty, tokens)
      },
      cleared: {
        speaker: cmd.name,
        role: 'OBJECTIVE COMPLETE',
        color: '#34d399',
        text: fillTokens(IN_FLIGHT_BEATS.cleared[fac] || IN_FLIGHT_BEATS.cleared.treaty, tokens)
      }
    };
  }

  HB.StoryData = {
    COMMANDERS,
    SECTOR_FLAVOR,
    MISSION_STORIES,
    MILESTONE_NOTES,
    IN_FLIGHT_BEATS,
    getCommander,
    getMissionStory,
    getMilestoneNote,
    getInFlightBeats
  };
})(window);
