(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  HB.Data = HB.Data || {};

  /**
   * Rotating In-Game Playtest Playlist, Pass/Feel Criteria & Structured Questionnaire
   *
   * Update this file whenever new balance, combat, breakup, or campaign changes land
   * so human testers get a fresh, targeted 7-scenario gauntlet with explicit criteria
   * ("what we are looking for" + objective telemetry checks + tailored questions),
   * while `tools/run_playtest_suite.py` runs the exact same scenarios automatically in Chromium.
   */
  HB.Data.PLAYTEST_PLAYLIST = {
    playlistId: 'focus_v0_19_37_corvette_gunboat_and_ion_ai',
    title: 'Fighter → Frigate: Anti-Fighter Gunboat Corvette, 1000m Ion & Afterburner Bombers',
    subtitle: '7 targeted skirmishes testing the new 6-mount Small-Battery Gunboat Corvette (2× Small LMB @ 3.5 rad/s + 2× Small RMB Pods + 2× Medium MMB), T3 1000m edge-based Ion Beam, AI Flak alignment gate, afterburner-slashing Bomber AI, and committed-dash Pincer Cruise (465 u/s, 0.18 turn).',
    updatedFor: 'v0.19.37',
    changesSinceLastRun: 'Corvette rebuilt as a pure Small-Battery Anti-Fighter Gunboat with zero special rules (2× Small LMB turrets @ 3.5 rad/s Autocannon/Shrapnel · 2× Small RMB pods Interceptor Missiles/Assault Rockets · 2× Medium MMB Flak/Plasma Battery — Medium Railgun/Plasma/Pincer/Ion now start on Frigate+) · AI Flak pre-tracks out to 1.45× range & holds fire until aligned <=0.28 rad · Ion Beam T3 1000m edge-to-edge (1.1s/4.0s fries, 0.5× slew jam) · Afterburner-slashing Bomber AI using real boostFuel · Pincer Cruise committed dash (465 u/s, 0.18 turn).',
    verdicts: [
      { id: 'great', label: 'FEELS GREAT', color: '#52e5b7' },
      { id: 'tweak', label: 'OKAY / TWEAK', color: '#facc15' },
      { id: 'off', label: 'FEELS OFF', color: '#fb923c' },
      { id: 'broken', label: 'BROKEN', color: '#f87171' }
    ],
    quickTags: [
      'Fun!',
      'Punchy',
      'Too Fast',
      'Too Slow',
      'Too Hard',
      'Too Easy',
      'Hard to Read',
      'Visual Bug',
      'Audio Off'
    ],
    scenarios: [
      {
        id: 'pt_fighter_shrapnel_butterfly_dogfight',
        title: 'Fighter Dogfight: 7-Shard Shrapnel (450m) + Seeker-Break Interceptors',
        tag: '2pt vs 2pt · FIGHTER CROSSOVER',
        focusNote: 'Fly Kestrel Fighter (buffed 7×8.5 Shrapnel @ 450m, 1020 u/s, ±10°, 1.45s CD + Interceptors @ 1200m with 1.55 rad seeker break & 2.9s burn) with 1 wingman vs. 2 enemy Fighters (no-mag 0.42s Autocannon @ 750m + trimmed 1000m Assault Rockets). Tests Shrapnel close-range payoff vs. Autocannon and Interceptor dodge fairness.',
        criteria: {
          lookFor: [
            'Shrapnel Cannon (450m, 1020 u/s, 7 shards across ±10°) lands meaty close-range chunks (42–60 dmg inside 200m) and feels genuinely rewarding vs. Autocannon in tight turns.',
            'Interceptor Missiles (2.9s burn, 1.55 rad seeker break cone) feel crisp when fired ahead, while sharp break-turns or Boost cleanly shake incoming locks — guns stay the main killer.',
            'Enemy no-mag Autocannon (750m) and trimmed 1000m Assault Rockets keep dogfights sharp and readable.'
          ],
          redFlags: [
            'Shrapnel Cannon still feels too hard to connect or underpowered next to Autocannon.',
            'Interceptor Missiles still dominate total dogfight damage (>55% share) or feel impossible to shake.'
          ],
          metricChecks: [
            { id: 'shrapnel_lands', label: 'Player Shrapnel Cannon lands >= 50 dmg', metric: 'weaponsDealt.shrapnel_cone.totalDmg', op: '>=', value: 50, optionalIfNull: true },
            { id: 'interceptors_land', label: 'Player Interceptors land >= 25 dmg', metric: 'weaponsDealt.swarm_missile.totalDmg', op: '>=', value: 25, optionalIfNull: true },
            { id: 'dogfight_pacing', label: 'Dogfight lasts >= 12s (clean back-and-forth)', metric: 'elapsedSec', op: '>=', value: 12 }
          ]
        },
        launch: {
          kind: 'skirmish',
          arena: 'asteroids',
          playerFaction: 'treaty',
          enemyFaction: 'concord',
          playerHull: 'fighter_mk1',
          playerPrimary: 'shrapnel_cone',
          playerSecondary: 'swarm_missile',
          allyFleet: HB.Data.makeFleet({ fighter_mk1: 1 }),
          enemyFleet: HB.Data.makeFleet({ fighter_mk1: 2 }),
          enemySkill: 'veteran'
        },
        autoTimeoutSec: 38,
        milestones: [
          { id: 'fired', label: 'Fire 7-Shard Shrapnel & Interceptors', requiredInAuto: true },
          { id: 'hit', label: 'Land close-range Shrapnel hits on enemy Fighters', requiredInAuto: true },
          { id: 'kill', label: 'Score a dogfight kill', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'shrapnel_450m_feel',
            prompt: 'How did the buffed Shrapnel Cannon (7 shards, 450m, 1020 u/s, 1.45s CD) feel vs. Autocannon?',
            options: ['Punchy & clearly worth picking!', 'Still a bit weak / hard to land', 'Felt too strong']
          },
          {
            id: 'interceptor_fairness',
            prompt: 'Did Interceptor Missiles feel fair to use and dodge (1.55 rad break-turn cone, 2.9s burn)?',
            options: ['Fair & crisp pressure tool', 'Still felt too auto-win / sticky', 'Broke lock too easily']
          }
        ]
      },
      {
        id: 'pt_fighters_vs_ciws_corvette',
        title: '3× Fighters vs. Triple-AA Gunboat Corvette (2× Auto + 2× Interceptors + Flak)',
        tag: '3pt vs 3pt · FIGHTER vs CORVETTE',
        focusNote: 'Fly Kestrel Fighter (no-mag Autocannon @ 750m + 1000m Assault Rockets) with 2 wingmen vs. the rebuilt Anti-Fighter Gunboat Corvette (2× Small Autocannons @ 3.5 rad/s + 2× Small Interceptor Pods = 8 seekers + 2× Medium Flak with AI pre-track & alignment gate). Tests whether a Corvette now feels like a true, dangerous anti-Fighter escort!',
        criteria: {
          lookFor: [
            'Enemy Gunboat Corvette is now a real anti-Fighter threat: fast-tracking Twin Autocannons (3.5 rad/s), 8-missile Interceptor volleys, and aimed Flak punish straight-in dives.',
            'No more out-of-place capital Railguns or Pincer Cruise on Corvettes — fighting a Corvette feels like dueling a heavy armored AA gunship.',
            'Using 1000m Assault Rockets, wingman crossfire, and hard break-turns/Boost to shake Interceptors gives 3× Fighters a fair, tense fight.'
          ],
          redFlags: [
            'Enemy Gunboat Corvette still feels too weak vs. Fighters, OR deletes all 3 Fighters in <10s with no counterplay.',
            'Corvette Interceptors feel impossible to shake with break-turns + Boost.'
          ],
          metricChecks: [
            { id: 'corvette_pressured', label: 'Fighters strip Corvette shields or bring hull <= 65%', metric: 'fleetEnd.enemyMinHullPct', op: '<=', value: 65 },
            { id: 'fighter_survives_open', label: 'Fight lasts >= 16s (not an instant deletion)', metric: 'elapsedSec', op: '>=', value: 16 }
          ]
        },
        launch: {
          kind: 'skirmish',
          arena: 'asteroids',
          playerFaction: 'treaty',
          enemyFaction: 'concord',
          playerHull: 'fighter_mk1',
          playerPrimary: 'ballistic_stream',
          playerSecondary: 'dumbfire_rocket',
          allyFleet: HB.Data.makeFleet({ fighter_mk1: 2 }),
          enemyFleet: HB.Data.makeFleet({ corvette_mk1: 1 }),
          enemyCorvettePreset: 'escort_flak',
          enemySkill: 'veteran'
        },
        autoTimeoutSec: 40,
        milestones: [
          { id: 'fired', label: 'Engage the AA Gunboat Corvette with Autocannon & 1000m Rockets', requiredInAuto: true },
          { id: 'hit', label: 'Land hits on the enemy Corvette', requiredInAuto: true },
          { id: 'shield_break', label: 'Crack a Corvette shield quadrant', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'gunboat_corvette_threat',
            prompt: 'Against the rebuilt Gunboat Corvette (2× Auto + 2× Interceptors + Flak), did it feel like a true anti-Fighter warship?',
            options: ['Yes — scary, cohesive & fair!', 'Still too weak / barely felt', 'Too oppressive / melted Fighters']
          },
          {
            id: 'corvette_interceptors_dodge',
            prompt: 'How did dodging the Corvette’s twin Interceptor salvos (8 seekers) feel in a Fighter?',
            options: ['Fun & shakeable with break-turns!', 'Too relentless / hard to shake', 'Barely noticed them']
          }
        ]
      },
      {
        id: 'pt_bombers_ion_vs_pincer_frigate',
        title: '4× Bombers (1000m Edge Ion + Afterburner Wing) vs. Pincer Frigate',
        tag: '8pt vs 9pt · 1000m ION & PINCER DASH',
        focusNote: 'Fly Ion Disruptor Bomber (upgraded T3 1000m edge-to-edge Ion Beam, 1.1s shield fry → 4.0s mount offline, 0.6s exposed → 5.5s offline, 0.50× turret slew jam) leading 3 afterburner-slashing Thermite wingmen vs. Aegis Line Frigate (Twin Railgun Broadsides + committed-dash 465 u/s, 0.18-turn Pincers). Tests Ion usefulness and Pincer dodgeability.',
        criteria: {
          lookFor: [
            'Ion Beam (1000m edge-to-edge, outside 750m Flak!) latches comfortably from standoff, visibly halves Frigate turret slew (0.50×), and pops a MOUNT FRIED burst after 1.1s (offline 4.0s).',
            'Enemy Pincer Cruise missiles (465 u/s, 0.18 homingTurnRate) snap once at booster drop and then commit straight — banking laterally cleanly dodges the volley.',
            'Allied Thermite Bombers slash in on afterburners from standoff, launch 1200m corkscrew salvos, and bank out cleanly.'
          ],
          redFlags: [
            'Ion Beam still feels too short or not worth bringing next to Thermite.',
            'Pincer Cruise still hits >35% of missiles after the 465 u/s & 0.18 turn-rate tune.'
          ],
          metricChecks: [
            { id: 'pincer_dodgeable', label: 'Enemy Pincer Cruise hit rate on Bombers <= 35%', metric: 'ordnance.enemyPincerHitPct', op: '<=', value: 35, optionalIfNull: true },
            { id: 'ion_contributed', label: 'Player Ion Beam deals shield/hull pressure', metric: 'weaponsDealt.siphon_tether.totalDmg', op: '>=', value: 15, optionalIfNull: true },
            { id: 'ion_fries', label: 'Ion Beam fries at least 1 Frigate mount', metric: 'specials.ionMountsDisabled', op: '>=', value: 1 },
            { id: 'frigate_damaged', label: 'Frigate loses shields or >=20% hull', metric: 'fleetEnd.enemyMinHullPct', op: '<=', value: 80 }
          ]
        },
        launch: {
          kind: 'skirmish',
          arena: 'asteroids',
          playerFaction: 'treaty',
          enemyFaction: 'concord',
          playerHull: 'bomber_mk1',
          playerPreset: 'shield_breaker',
          allyFleet: HB.Data.makeFleet({ bomber_mk1: 3 }),
          enemyFleet: HB.Data.makeFleet({ frigate_mk1: 1 }),
          enemyFrigatePreset: 'broadside_brawler',
          enemySkill: 'veteran'
        },
        autoTimeoutSec: 44,
        autoMinObserveSec: 30,
        milestones: [
          { id: 'fired', label: 'Latch onto the Frigate with T3 1000m edge-based Ion Beam', requiredInAuto: true },
          { id: 'hit', label: 'Trigger a 4.0s MOUNT FRIED burst on the Frigate', requiredInAuto: false },
          { id: 'shield_break', label: 'Break a Frigate shield quadrant with Thermite wingmen', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'ion_1000m_and_4s_fry',
            prompt: 'With 1000m edge reach, 1.1s/4.0s mount fries & 0.5× slew jam, did Ion Beam feel genuinely worth using?',
            options: ['Yes — super impactful & fun!', 'Range good, fry still felt subtle', 'Still underwhelming vs. Thermite']
          },
          {
            id: 'pincer_465_dodge_feel',
            prompt: 'Were the slower committed-dash Pincer Cruise missiles (465 u/s, 0.18 turn) cleanly dodgeable in a Bomber?',
            options: ['Awesome & cleanly dodgeable!', 'Still hits too reliably', 'Too easy / barely a threat']
          }
        ]
      },
      {
        id: 'pt_corvette_screen_vs_fighters',
        title: 'Triple-AA Gunboat Corvette (2× Auto + 2× Interceptors + Flak) vs. 3× Fighters',
        tag: '3pt vs 3pt · CORVETTE ANTI-FIGHTER',
        focusNote: 'Fly the rebuilt Escort Picket Corvette (2× Small Autocannons @ 3.5 rad/s LMB + 2× Small Interceptor Pods = 8 seekers RMB + 2× Medium Flak MMB) vs. 3 Fighters. Tests how cohesive and deadly all 3 anti-Fighter weapon banks feel together!',
        criteria: {
          lookFor: [
            'All 3 weapon buttons now feel purpose-built for hunting Fighters: Twin 3.5 rad/s Autocannons track tight turns, Twin Interceptor Pods launch 8 seekers at 1200m, and Flak sweeps close passes.',
            'Holding MMB delivers a clean ~14-shot Flak burst while LMB Autocannons chew through Fighters entering your forward 110° arc.',
            'Corvette feels decisively favored as the anti-Fighter specialist without being an effortless AFK win.'
          ],
          redFlags: [
            'Corvette still struggles to kill Fighters even with 2× Auto + 2× Interceptors + 2× Flak.',
            'OR Fighters melt instantly before getting a single attack run off.'
          ],
          metricChecks: [
            { id: 'ciws_primary_work', label: 'Manual Flak Cannon (MMB) lands >= 60 dmg on Fighters', metric: 'weaponsDealt.heavy_rotary.totalDmg', op: '>=', value: 60 },
            { id: 'fighter_pressure', label: 'At least 1 Fighter destroyed or damaged below 50% hull', metric: 'fleetEnd.enemyMinHullPct', op: '<=', value: 50 },
            { id: 'corvette_survives', label: 'Corvette holds out at least 20s against 3 Fighters', metric: 'elapsedSec', op: '>=', value: 20 }
          ]
        },
        launch: {
          kind: 'skirmish',
          arena: 'asteroids',
          playerFaction: 'treaty',
          enemyFaction: 'concord',
          playerHull: 'corvette_mk1',
          playerPreset: 'escort_flak',
          allyFleet: HB.Data.makeFleet(),
          enemyFleet: HB.Data.makeFleet({ fighter_mk1: 3 }),
          enemyPreset: 'random',
          enemySkill: 'veteran'
        },
        autoTimeoutSec: 40,
        milestones: [
          { id: 'fired', label: 'Fire Twin Autocannons, Twin Interceptors & Flak Cannon', requiredInAuto: true },
          { id: 'hit', label: 'Track and hammer hostile Fighters across all 3 banks', requiredInAuto: true },
          { id: 'kill', label: 'Destroy at least one Fighter', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'corv_gunboat_aa_feel',
            prompt: 'How did the new Triple-AA Gunboat Corvette (2× Auto + 2× Interceptors + Flak) feel against 3 Fighters?',
            options: ['Awesome — true anti-Fighter gunboat!', 'Felt too strong / melted Fighters', 'Still felt awkward / too weak']
          },
          {
            id: 'corv_twin_turret_slew',
            prompt: 'How did the fast-tracking Small LMB/RMB turrets (3.5 rad/s) feel alongside Medium Flak?',
            options: ['Crisp, agile & super cohesive!', 'LMB/RMB felt underpowered next to Flak', 'LMB/RMB overshadowed Flak']
          }
        ]
      },
      {
        id: 'pt_corvette_duel_plasma_vs_rail',
        title: 'Corvette 1v1: Rocket Gunboat (Plasma + 2× Rockets) vs. Escort Picket (Flak + 2× Interceptors)',
        tag: 'CORVETTE 1v1 · GUNBOAT BUILDS',
        focusNote: 'Fly Rocket Gunboat Corvette (2× Autocannon LMB + 2× Assault Rockets = 8 unguided rockets RMB + 2× Plasma Battery MMB) vs. Escort Picket (2× Autocannon + 2× Interceptors + 2× Flak). Tests the anti-warship Corvette build (Plasma Battery + Twin Assault Rockets) vs. the anti-Fighter AA build!',
        criteria: {
          lookFor: [
            'Plasma Battery (MMB) + Twin Assault Rockets (8× 26 dmg @ 1000m) clearly wins the Corvette-vs-Corvette warship duel against an AA-specced Escort Picket.',
            'Twin Small Autocannons (3.5 rad/s) give crisp sustained pressure while Plasma Battery strips shields and Twin Assault Rockets punch through AR 6 armor.',
            'Enemy Flak + Interceptors stay weaker against your shielded, AR 6 Corvette hull (role tradeoff works cleanly!).'
          ],
          redFlags: [
            'Twin Assault Rockets delete a Corvette in a single salvo (<8s TTK).',
            'OR enemy AA Escort Picket out-duels the Plasma/Rocket Gunboat in a warship 1v1.'
          ],
          metricChecks: [
            { id: 'no_instant_delete', label: 'Corvette 1v1 lasts >= 12s (not a burst delete)', metric: 'elapsedSec', op: '>=', value: 12 },
            { id: 'rockets_or_plasma_land', label: 'Plasma Battery strips enemy shields (>= 60 dmg)', metric: 'weaponsDealt.plasma_battery.totalDmg', op: '>=', value: 60 },
            { id: 'enemy_ciws_not_dominant', label: 'Enemy Flak Cannon stays <= 45% of hull damage taken', metric: 'derived.enemyRotaryHullSharePct', op: '<=', value: 45, optionalIfNull: true }
          ]
        },
        launch: {
          kind: 'skirmish',
          arena: 'open',
          playerFaction: 'treaty',
          enemyFaction: 'concord',
          playerHull: 'corvette_mk1',
          playerPreset: 'siphon_duelist',
          allyFleet: HB.Data.makeFleet(),
          enemyFleet: HB.Data.makeFleet({ corvette_mk1: 1 }),
          enemyCorvettePreset: 'escort_flak',
          enemySkill: 'veteran'
        },
        autoTimeoutSec: 38,
        milestones: [
          { id: 'fired', label: 'Fire 2× Autocannon, 2× Assault Rockets & Plasma Battery', requiredInAuto: true },
          { id: 'shield_break', label: 'Strip enemy Corvette shields', requiredInAuto: true },
          { id: 'kill', label: 'Destroy the rival Corvette', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'corv_rocket_gunboat_feel',
            prompt: 'How did the Rocket Gunboat (2× Auto + 2× Assault Rockets + Plasma Battery) feel in a Corvette 1v1?',
            options: ['Punchy & clearly beat AA build!', '2× Assault Rockets felt too bursty / strong', 'Felt underwhelming without Medium LMB']
          },
          {
            id: 'corv_duel_pacing',
            prompt: 'How did the pacing and feel of a Small-Battery Corvette 1v1 compare to before?',
            options: ['Much better — fast gunboat feel!', 'A bit too fast / fragile', 'Too slow / bullet-spongey']
          }
        ]
      },
      {
        id: 'pt_frigate_manual_pd_vs_bombers',
        title: 'Flak Frigate (0.34× Zoom) vs. 3× Afterburner-Slashing Thermite Bombers',
        tag: '9pt vs 6pt · BOMBER AI & RAILGUNS',
        focusNote: 'Fly Ironclad Escort Frigate (Twin 1400m Railgun Broadsides + 1000m Edge Ion + 750m per-shell Flak) vs. 3 Thermite Bombers whose AI now uses real boostFuel to stage outside 750m Flak, slash in & egress on afterburners with lateral weave, and break-boost wider against Railgun windups. Tests whether Bombers are now properly evasive against Frigate Railguns!',
        criteria: {
          lookFor: [
            'Enemy Thermite Bombers visibly ignite afterburners on approach & egress, weave laterally, and break-boost when your Railgun laser paints them — no more slow straight-line clay pigeons!',
            '3× Bombers launch 1200m corkscrew salvos from standoff outside 750m Flak, forcing real PD timing + shield rotation.',
            'Hitting fast-slashing Bombers with Twin Railguns requires real lead & timing, while Flak PD rewards manual sweep-intercepts.'
          ],
          redFlags: [
            'Bombers still cruise lazily in straight lines and get effortlessly picked off by Frigate Railguns.',
            'OR 3× Thermite Bombers insta-delete the Frigate in <15s with zero PD counterplay.'
          ],
          metricChecks: [
            { id: 'player_pd_kills', label: 'Player Flak intercepts >= 3 incoming Thermite rockets', metric: 'ordnance.playerMissilesShotDown', op: '>=', value: 3, optionalIfNull: true },
            { id: 'bomber_pressure', label: 'At least 1 Bomber destroyed or brought <= 60% hull', metric: 'fleetEnd.enemyMinHullPct', op: '<=', value: 60 },
            { id: 'frigate_survives', label: 'Flak Frigate holds out >= 25s against 3 Bombers', metric: 'elapsedSec', op: '>=', value: 25 }
          ]
        },
        launch: {
          kind: 'skirmish',
          arena: 'open',
          playerFaction: 'treaty',
          enemyFaction: 'concord',
          playerHull: 'frigate_mk1',
          playerPreset: 'lance_escort',
          allyFleet: HB.Data.makeFleet(),
          enemyFleet: HB.Data.makeFleet({ bomber_mk1: 3 }),
          enemyBomberPreset: 'torpedo_striker',
          enemySkill: 'veteran'
        },
        autoTimeoutSec: 44,
        milestones: [
          { id: 'fired', label: 'Time your per-shell Flak curtain against 1200m Thermite salvos', requiredInAuto: true },
          { id: 'hit', label: 'Catch afterburner-slashing Bombers with Flak or Twin Railguns', requiredInAuto: true },
          { id: 'kill', label: 'Shoot down a Thermite Bomber', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'bomber_afterburner_evasion',
            prompt: 'With Bombers now using real boostFuel to slash in, weave & break-boost Railguns, did they feel much harder to snipe?',
            options: ['Yes — awesome slashing attack runs!', 'Still a bit too easy to Railgun', 'Too squirrelly / impossible to hit']
          },
          {
            id: 'bombers_threat_vs_frigate',
            prompt: 'Did 3× Thermite Bombers feel like a real, tense threat against your Flak Frigate?',
            options: ['Tense & fair — great matchup!', 'Still too easy for Frigate', 'Bombers melted Frigate too fast']
          }
        ]
      },
      {
        id: 'pt_frigate_mmb_plasma_vs_ciws',
        title: 'Frigate 1v1: Twin Broadsides (1400m Rail), 1000m Ion & Per-Turret MMB',
        tag: 'FRIGATE 1v1 · TWIN BROADSIDES',
        focusNote: 'Fly Aegis Line Frigate (Twin 1400m @ 1050 u/s Railgun Broadsides + 465 u/s committed-dash Pincer + per-turret 16% Plasma Battery MMB) vs. Ironclad Escort (Twin Railguns + 1000m Edge Ion + 0.85× hull Flak MMB) at 0.34× zoom with zero ship multipliers. Tests Twin Broadside capital feel, 1000m enemy Ion disruption, and per-turret MMB cap.',
        criteria: {
          lookFor: [
            'Twin Medium Broadsides (2 LMB turrets per flank) feel weighty and capital-ship-like without hidden damage/range multipliers.',
            'Enemy 1000m Edge Ion now noticeably slows your turret slew (0.5×) and temporarily fries a mount (4.0s) if you let the Escort sit inside 1000m.',
            'Per-turret 16% Plasma Battery (3 twin-volleys = 12 bolts/bar) strips shields cleanly while enemy 0.85× hull Flak stays weak against your Frigate.'
          ],
          redFlags: [
            'Twin Broadsides + true cooldowns kill a Frigate way too fast (<15s).',
            'Enemy Flak Cannon still deals >40% of bare hull damage taken.'
          ],
          metricChecks: [
            { id: 'plasma_bat_output', label: 'Player Plasma Battery deals >= 150 total shield/hull dmg', metric: 'weaponsDealt.plasma_battery.totalDmg', op: '>=', value: 150 },
            { id: 'ciws_hull_share', label: 'Enemy Flak Cannon stays <= 40% of hull damage taken', metric: 'derived.enemyRotaryHullSharePct', op: '<=', value: 40, optionalIfNull: true },
            { id: 'shield_break_pacing', label: 'First shield break occurs within 25s of contact', metric: 'timings.firstShieldBreakSec', op: '<=', value: 25, optionalIfNull: true }
          ]
        },
        launch: {
          kind: 'skirmish',
          arena: 'open',
          playerFaction: 'treaty',
          enemyFaction: 'concord',
          playerHull: 'frigate_mk1',
          playerPreset: 'broadside_brawler',
          allyFleet: HB.Data.makeFleet(),
          enemyFleet: HB.Data.makeFleet({ frigate_mk1: 1 }),
          enemyFrigatePreset: 'lance_escort',
          enemySkill: 'veteran'
        },
        autoTimeoutSec: 46,
        milestones: [
          { id: 'shield_break', label: 'Break a Frigate shield quadrant with per-turret Plasma Battery & Pincer', requiredInAuto: true },
          { id: 'armor_strip', label: 'Crack enemy Frigate armor with Twin Broadside Railguns', requiredInAuto: true },
          { id: 'mount_offline', label: 'Disable an enemy turret', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'frigate_twin_broadside_feel',
            prompt: 'How did the Twin Medium Broadsides + 0.34× zoom + enemy 1000m Ion pressure feel in a Frigate 1v1?',
            options: ['Weighty & awesome capital duel!', 'Enemy Ion fries felt too punishing', 'Felt too slow / tanky']
          },
          {
            id: 'railgun_1400_1050_feel',
            prompt: 'How did firing the 1050 u/s, 1400m Railguns and per-turret Plasma Battery feel?',
            options: ['Crisp, readable & satisfying!', 'Railgun felt too slow to lead', 'Plasma Battery cap drained too fast']
          }
        ]
      }
    ]
  };
})(window);
