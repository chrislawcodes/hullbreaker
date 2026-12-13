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
      name: 'VELD / OSTERON-1',
      role: 'OPS CONTROLLER · BELLAR TREATY',
      color: '#38bdf8'
    },
    concord: {
      name: 'PRECEPTOR SAVAAL',
      role: 'MERIDIAN CONCORD · NADIR BASE',
      color: '#f87171'
    },
    freehold: {
      name: 'TRAFFIC · CORP',
      role: 'FOSTA · FARLINE PIER ZERO',
      color: '#fbbf24'
    }
  };

  const SECTOR_FLAVOR = {
    osteron: 'the storm-lashed green gas giant where Treaty skimmers harvest fuel with local ice-moon crews',
    rost: 'a scorched iron-slag mining world held by an under-supplied Concord skeleton garrison',
    sarn_nadir: 'the pale ringed ice giant anchoring Concord naval command at Nadir Base',
    hearth: 'the green agri-dome homeworld where Aravel Union freighters load grain and parts',
    dusk_yard: 'the Aravel Union zero-G capital drydock where Farline haulers trade under wary truce',
    lantern_cut: 'the public belt passage kept open by Union asteroid-clearing satellites',
    cinder_crossing: 'the fortified Concord tollway linking the Inner Core to the Outer Rim',
    quiet: 'a dead-signal belt pocket where repulsor buoys shove rocks aside in silence',
    scrapyard: 'Pier Zero — Farline’s hidden belt dry-slips disguised under the cover name "The Scrapyard"',
    pell_grit: 'wind-scoured red-rock Pell and its ore-dust moon Grit refining critical reactor electronics',
    umber: 'a pitch-black outer moon hiding Concord’s sensor relay on its sunlit face and smugglers on its dark side',
    gate: 'the silent ancient ring floating at the edge of the Aravel System'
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
            'Bellar sensors caught {enemy} fighters running dark across {sector}. Transponders stay off past Cinder Crossing — fly clean, break their patrol line, and leave zero Treaty paint on any wreck.'
        },
        {
          cardHook: 'Unmarked {enemy} scouts are pressuring civilian skimmers near {sector}.',
          briefing:
            'Local traffic around {sector} is being bullied off its lanes by {enemy} interceptors. Push them back cleanly before the Union decides the Treaty cannot keep order in its own sky.'
        }
      ],
      concord: [
        {
          cardHook: '{enemy} upstarts are shadowing Concord survey craft over {sector}.',
          briefing:
            'Audacious {enemy} pickets are loitering along imperial approach vectors at {sector}. Clear the corridor with decisive force and remind the frontier that Meridian stewardship endures.'
        },
        {
          cardHook: 'Hostile {enemy} raiders are testing our perimeter near {sector}.',
          briefing:
            'Concord logistics depend upon uninterrupted transit past {sector}. Sweep the {enemy} screen before they can log our freight schedules for a larger strike.'
        }
      ],
      freehold: [
        {
          cardHook: '{enemy} patrols are trying to fence off salvage lanes in {sector}.',
          briefing:
            'The big powers think they can draw borders through {sector} and tax every independent line out of business. Hit their {enemy} patrol first, grab the salvage, and bounce before reinforcements burn in.'
        },
        {
          cardHook: 'A {enemy} sweep flight just entered {sector} hunting belt runners.',
          briefing:
            'Jendo barely slipped past a {enemy} patrol in {sector}. Ambush them while they are spread out — if we break their wing, our Stillwater and Backhaul lanes stay open all week.'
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
            'Irregular {enemy} craft have been using {sector} as a staging pocket to harass imperial convoys. Sweep the belt corridor and deny them cover.'
        },
        {
          cardHook: 'Concord transit through {sector} is stalled by {enemy} pickets.',
          briefing:
            'Our supply timetable shall not wait for belt politics. Enter {sector}, dismantle the {enemy} screen, and restore order to the crossing.'
        }
      ],
      freehold: [
        {
          cardHook: '{enemy} gunships are sweeping our hidden belt caches in {sector}.',
          briefing:
            '{enemy} patrols are sniffing too close to Farline bolt-holes in {sector}. Use the asteroids to get inside their guard, wreck their flight, and keep Pier Zero off their scopes.'
        },
        {
          cardHook: 'A {enemy} patrol is levying tolls on independent ships in {sector}.',
          briefing:
            'Nobody pays extortion tolls in the Cinder Belt. Jump the {enemy} flight in {sector} and send them limping back to port.'
        }
      ]
    },

    convoy_ambush: {
      treaty: [
        {
          cardHook: '{enemy} fuel tankers are slipping through {sector} under light guard.',
          briefing:
            'Sable Nair tagged a {enemy} tanker run cutting through {sector} ahead of schedule. Cripple their freighters before they reach dock — without fuel and parts, their forward wings stall out.'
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
            'Rival logistics vessels are attempting to resupply {enemy} garrisons through {sector}. Intercept the convoy, eliminate the cargo hulls, and tighten the economic sanction.'
        },
        {
          cardHook: 'A {enemy} haulage train is crossing {sector} with minimal escort.',
          briefing:
            'Every freighter that makes it past {sector} buys {enemy} another week of defiance. Cut the convoy down before it reaches safety.'
        }
      ],
      freehold: [
        {
          cardHook: 'Fat {enemy} ore tankers are lumbering through {sector} — ripe for the taking.',
          briefing:
            'Three loaded {enemy} tankers just entered {sector} with only a token guard. Crack those cargo hulls open before they reach station turrets and our margins look healthy all quarter.'
        },
        {
          cardHook: '{enemy} supply haulers are shipping fresh reactor cores past {sector}.',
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
            'Unarmed freighters carrying food and parts through {sector} just broadcast a distress squawk — {enemy} raiders are inbound. Keep at least two barges intact until they dock; the Union is watching who actually protects them.'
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
          cardHook: 'Member-line haulers in {sector} are being hunted by {enemy} patrols.',
          briefing:
            'Stillwater and Ballast barges moving our cargo through {sector} got jumped by {enemy} fighters. Get in front of those patrols and keep our haulers breathing until they dock.'
        }
      ]
    },

    station_capture: {
      treaty: [
        {
          cardHook: '{enemy} seized an orbital gantry above {sector} to tax local miners.',
          briefing:
            'A {enemy} garrison has locked down the transfer gantry over {sector}. Do not blow it to scrap — suppress its hull below 35% to kill its turrets, then hold inside the ring so Treaty crews can board it intact.'
        }
      ],
      concord: [
        {
          cardHook: 'An intact {enemy} relay gantry in {sector} can anchor our inner grid.',
          briefing:
            'Destroying the orbital gantry at {sector} wastes months of fabrication. Neutralize its {enemy} escort, disable the station guns below 35% hull, and hold close while boarding shuttles take control.'
        }
      ],
      freehold: [
        {
          cardHook: 'A {enemy} ore gantry over {sector} is sitting on a mountain of salvage.',
          briefing:
            'If we crack that {enemy} gantry at {sector} cleanly, Farline gets the berth AND everything stored inside. Batter its hull under 35% to fry the turrets, then hold the ring while our crew swaps the locks.'
        }
      ]
    },

    wreck_recovery: {
      treaty: [
        {
          cardHook: 'Your downed hull is still drifting in {sector} with an intact Field Mod.',
          briefing:
            'Your downed hull left an intact black-box pod floating in the wreckage at {sector}. Clear the scavengers, fly inside the yellow recovery ring, and pull your hardware back before {enemy} strips it.'
        }
      ],
      concord: [
        {
          cardHook: 'Recover high-value gear from your previous hull drifting in {sector}.',
          briefing:
            'Concord telemetry locked onto your prior hull’s intact Field Mod pod in {sector}. Hold inside the yellow recovery zone to reclaim imperial hardware before {enemy} scavengers claim it.'
        }
      ],
      freehold: [
        {
          cardHook: 'Your downed hull left good gear floating in {sector} — go grab it back.',
          briefing:
            'No sense letting {enemy} vultures loot your last ship in {sector}. Scoop the yellow wreck pod to recover your Field Mod and keep Underwriter Kedra off your Print Tab.'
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
        head: 'OSTERON OPS · COLD PEACE DISPATCH',
        text: 'The crumbling Meridian Concord still claims the Aravel System, while the Bellar Treaty builds strength from Osteron under a polite Cold Peace. Your Local Mesh Port syncs straight to Osteron Decant Bay — prove yourself here to earn Vanguard Corvette command.'
      },
      concord: {
        head: 'NADIR COMMAND · IMPERIAL CHARTER',
        text: 'For three centuries the Meridian Concord has held Aravel, yet Bellar Treaty engineers and Farline haulers now encroach on every lane. Uphold your Mantle, enforce imperial stewardship across the belt, and earn Signet Corvette command.'
      },
      freehold: {
        head: 'PIER ZERO · BACKHAUL DISPATCH',
        text: 'Concord toll collectors and Treaty diplomats are circling the Aravel System while Union locals get squeezed in the middle. Farline runs out of hidden Pier Zero ("The Scrapyard") — win raids, keep your Print Tab clean, and carve out toll-free space.'
      }
    },
    first_clone: {
      treaty: {
        head: 'OSTERON DECANT BAY · MESH RESTORE',
        text: 'Cold fluid drains from the cradle as Bay Chief Sato checks your Local Mesh Port sync. Your last hull is ash, but Osteron’s vats restored your backup — it is why mortal Aravel locals bitterly call off-worlders "Spares."'
      },
      concord: {
        head: 'NADIR SUCCESSION VATS · MANTLE CONTINUITY',
        text: 'Proctor Lomaar logs unbroken Mantle continuity in your new Vessel. Only the Worthy elite receive Succession Vats — losing hulls still costs Prestige at Nadir and deepens the gulf with mortal Union crews.'
      },
      freehold: {
        head: 'PIER ZERO · PRINT TANK WAKE-UP',
        text: 'Fresh Print smells like ozone and hot coolant, and Underwriter Kedra just stapled a hull write-off onto Backhaul’s Print Tab. Mortal Union crews get no second chances — which is why they hate watching "Spares" walk back into Dusk Yard.'
      }
    },
    act_2: {
      treaty: {
        head: 'ACT II · THE BELT CRACKDOWN',
        text: 'The polite Cold Peace in Aravel is dead. With Vanguard Corvette command unlocked, Osteron Ops expects you to hold the Cinder Belt before Meridian Concord seals every crossing.'
      },
      concord: {
        head: 'ACT II · THE BELT CRACKDOWN',
        text: 'Open hostilities have begun across the Cinder Belt. Take command of your Signet Corvette and crush rival encroachment before local unrest spreads.'
      },
      freehold: {
        head: 'ACT II · THE BELT CRACKDOWN',
        text: 'The big powers just dropped the act and turned the belt into a shooting gallery. Your Mule-Rig Corvette gives Farline real teeth — time to make them bleed for every rock.'
      }
    },
    act_3: {
      treaty: {
        head: 'ACT III · THE GATE RACE',
        text: 'The Aravel Union has snapped and turned against all off-world "Spares." Take your Aegis Frigate to the outer rim — whoever holds the ancient Aravel Gate decides the entire system.'
      },
      concord: {
        head: 'ACT III · THE GATE RACE',
        text: 'Union demolition barges are rushing the ancient Aravel Gate. Deploy your Regent Frigate and secure the ring for the Meridian Concord.'
      },
      freehold: {
        head: 'ACT III · THE GATE RACE',
        text: 'The Union is blowing the docks and the empires are throwing everything at the Aravel Gate. Roll out your Ironclad Frigate and seize the biggest prize in the system for Farline.'
      }
    }
  };

  const FACTION_DISPLAY = {
    treaty: 'Bellar Treaty',
    concord: 'Meridian Concord',
    freehold: 'Farline',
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
