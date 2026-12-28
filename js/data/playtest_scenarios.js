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
    playlistId: 'focus_v0_19_38_2btn_corvette_ion_pincer_shrapnel',
    title: 'Fighter → Frigate: 2-Button Gunboat Corvette, Full-Range Ion, Pincer Dart & Shrapnel',
    subtitle: '7 targeted skirmishes verifying v0.19.38: 2-button Shielded Gunboat Corvette (zero MMB; 2× Small LMB + 2× Small RMB @ 3.5 rad/s), fixed full-1000m unlatched Ion search beam + bold EMP MOUNT FRIED VFX/audio, straight-dart Pincer Cruise (0.04 turn, 0.46s paint), easier-to-shake Interceptors (3.95s CD, 1.30 rad break), and tighter 7×9.5 Shrapnel (±7.5°, 1120 u/s).',
    updatedFor: 'v0.19.38',
    changesSinceLastRun: 'Removed MMB Secondary Bank from Corvettes (now crisp 4-mount 2-button Shielded Gunboat: 2× Small LMB + 2× Small RMB @ 3.5 rad/s + Q Shields; MMB Flak/Plasma debuts on Frigate+) · Fixed Ion Beam 190m searching-beam cap (now draws full 1000m reach unlatched) + hull-scaled violet EMP rings, bold ⚡ MOUNT FRIED callout & heavy arc audio · Interceptor Missiles cooldown 3.35→3.95s & break-turn cone 1.55→1.30 rad (~74°) · Pincer Cruise post-snap homing 0.18→0.04 & telegraph 0.34→0.46s · Shrapnel tightened ±10°→±7.5°, 1020→1120 u/s, 8.5→9.5 dmg (66.5 burst).',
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
        title: 'Fighter Dogfight: Tightened 7×9.5 Shrapnel (±7.5°, 1120 u/s) + Interceptors',
        tag: '2pt vs 2pt · FIGHTER CROSSOVER',
        focusNote: 'Fly Kestrel Fighter (tightened 7×9.5 Shrapnel @ ±7.5°, 1120 u/s, 450m + 3.95s / 1.30 rad Interceptors) with 1 wingman vs. 2 enemy Fighters (Autocannon + Assault Rockets). Tests whether tighter, faster, punchier Shrapnel now feels genuinely strong up close!',
        criteria: {
          lookFor: [
            'Shrapnel Cannon (7×9.5 = 66.5 max burst, ±7.5° cone, 1120 u/s) consistently lands chunky 45–60 dmg snapshots inside 250m and feels clearly worth picking over Autocannon.',
            'Interceptor Missiles (3.95s CD, 1.30 rad break cone) remain a crisp pressure tool while clean break-turns reliably shake locks.',
            'Dogfight feels sharp, responsive, and gun-led.'
          ],
          redFlags: [
            'Shrapnel Cannon still feels weak or inconsistent inside 250m.',
            'Interceptors feel too weak after the 3.95s / 1.30 rad tune, OR still too sticky.'
          ],
          metricChecks: [
            { id: 'shrapnel_lands', label: 'Player Shrapnel Cannon lands >= 60 dmg', metric: 'weaponsDealt.shrapnel_cone.totalDmg', op: '>=', value: 60, optionalIfNull: true },
            { id: 'interceptors_land', label: 'Player Interceptors land >= 20 dmg', metric: 'weaponsDealt.swarm_missile.totalDmg', op: '>=', value: 20, optionalIfNull: true },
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
          { id: 'fired', label: 'Fire tightened ±7.5° Shrapnel & Interceptors', requiredInAuto: true },
          { id: 'hit', label: 'Land close-range Shrapnel chunks on enemy Fighters', requiredInAuto: true },
          { id: 'kill', label: 'Score a dogfight kill', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'shrapnel_tight_feel',
            prompt: 'How did the tightened, faster Shrapnel Cannon (7×9.5, ±7.5°, 1120 u/s) feel vs. Autocannon?',
            options: ['Punchy & clearly worth picking!', 'Still a bit weak / hard to land', 'Felt too strong']
          },
          {
            id: 'interceptor_395_feel',
            prompt: 'How did Interceptors feel at 3.95s CD and 1.30 rad break-turn cone?',
            options: ['Fair & crisp pressure tool', 'Broke lock too easily / too slow', 'Still felt too sticky']
          }
        ]
      },
      {
        id: 'pt_fighters_vs_ciws_corvette',
        title: '3× Fighters vs. 2-Button Gunboat Corvette (2× Auto + 2× Interceptors, No MMB)',
        tag: '3pt vs 3pt · FIGHTER vs CORVETTE',
        focusNote: 'Fly Kestrel Fighter (Autocannon + 1000m Assault Rockets) with 2 wingmen vs. the streamlined 2-Button Gunboat Corvette (2× Small Autocannons @ 3.5 rad/s + 2× Small Interceptor Pods @ 3.95s CD / 1.30 rad break cone — NO MMB Flak!). Tests whether Fighters can shake Corvette Interceptors cleanly while still respecting its twin 3.5 rad/s Autocannons.',
        criteria: {
          lookFor: [
            'Enemy 2-Button Gunboat Corvette feels scary and cohesive (Twin 3.5 rad/s Autocannons + 8-missile Interceptor volleys) without the extra redundant Flak bank.',
            'Corvette Interceptors (3.95s CD, 1.30 rad break cone) give real breathing room between salvos and shake cleanly with hard break-turns + Boost.',
            '3× Fighters vs. 1 Corvette feels like a tight, winnable-with-skill 3pt parity fight (Corvette still favored if Fighters fly straight in).'
          ],
          redFlags: [
            'Corvette Interceptors still feel relentless / impossible to shake.',
            'Removing MMB made Corvette too easy for 3× Fighters to roll over.'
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
          { id: 'fired', label: 'Engage the 2-Button Gunboat Corvette with Autocannon & Rockets', requiredInAuto: true },
          { id: 'hit', label: 'Land hits on the enemy Corvette', requiredInAuto: true },
          { id: 'shield_break', label: 'Crack a Corvette shield quadrant', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'corvette_2btn_threat',
            prompt: 'Without MMB Flak, did the 2-Button Gunboat Corvette (2× Auto + 2× Interceptors) still feel like a scary, fair anti-Fighter threat?',
            options: ['Yes — scary, cohesive & fair!', 'Too weak without MMB', 'Still too oppressive']
          },
          {
            id: 'corvette_interceptors_395_dodge',
            prompt: 'Were the Corvette’s twin Interceptor salvos (3.95s CD, 1.30 rad break) now cleanly shakeable?',
            options: ['Yes — fun & shakeable!', 'Still too relentless / hard to shake', 'Too easy / barely noticed']
          }
        ]
      },
      {
        id: 'pt_bombers_ion_vs_pincer_frigate',
        title: '4× Bombers (Full-1000m Ion & Bold EMP Fry) vs. Straight-Dart Pincer Frigate',
        tag: '8pt vs 9pt · ION FIX & PINCER DART',
        focusNote: 'Fly Ion Disruptor Bomber (FIXED unlatched searching beam now draws full 1000m reach instead of a 190m stub + hull-scaled violet EMP rings, bold ⚡ MOUNT FRIED callout & heavy arc crack) leading 3 Thermite wingmen vs. Aegis Line Frigate (Pincer Cruise now commits straight at 0.04 turn after a longer 0.46s lock telegraph).',
        criteria: {
          lookFor: [
            'Holding RMB Ion Beam visually extends the full 1000m even before latching (no more 190m stub!) so gauging range is effortless.',
            'Every 1.1s shield fry erupts with a massive hull-scaled violet EMP shockwave, bright flash, loud electric crack, and unmistakable ⚡ MOUNT FRIED 4s callout.',
            'Frigate Pincer Cruise missiles (0.46s paint telegraph, 0.04 post-snap homing) fly straight after booster drop — banking perpendicular cleanly dodges the entire volley!'
          ],
          redFlags: [
            'Ion searching beam still looks shorter than its true latch range, or MOUNT FRIED still feels subtle.',
            'Pincer Cruise missiles still curve into a banking Bomber after booster drop.'
          ],
          metricChecks: [
            { id: 'pincer_dodgeable', label: 'Enemy Pincer Cruise hit rate on Bombers <= 30%', metric: 'ordnance.enemyPincerHitPct', op: '<=', value: 30, optionalIfNull: true },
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
          { id: 'fired', label: 'Test the full-1000m searching Ion Beam & latch onto the Frigate', requiredInAuto: true },
          { id: 'hit', label: 'Trigger a bold ⚡ MOUNT FRIED EMP burst on the Frigate', requiredInAuto: false },
          { id: 'shield_break', label: 'Break a Frigate shield quadrant with Thermite wingmen', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'ion_1000m_vis_and_emp',
            prompt: 'Did the fixed 1000m searching beam and louder/bigger ⚡ MOUNT FRIED EMP bursts read clearly?',
            options: ['Super clear, punchy & awesome!', 'Range reads great, fry still subtle', 'Still hard to tell range / impact']
          },
          {
            id: 'pincer_004_dart_dodge',
            prompt: 'With 0.04 post-snap homing and 0.46s paint telegraph, were Pincer Cruise volleys cleanly dodgeable?',
            options: ['Awesome & cleanly dodgeable!', 'Still hits too reliably', 'Too easy / barely a threat']
          }
        ]
      },
      {
        id: 'pt_corvette_screen_vs_fighters',
        title: '2-Button Gunboat Corvette (2× Auto + 2× Interceptors, No MMB) vs. 3× Fighters',
        tag: '3pt vs 3pt · CORVETTE ANTI-FIGHTER',
        focusNote: 'Fly the streamlined 2-Button Escort Picket Corvette (2× Small Autocannons @ 3.5 rad/s LMB + 2× Small Interceptor Pods @ 3.95s CD / 1.30 rad break RMB + Q 4-Quad Shields — MMB removed!) vs. 3 Fighters. Tests whether Corvette now feels tight, crisp, and fairly favored without 100%-hull stomping Fighters!',
        criteria: {
          lookFor: [
            'Clean 2-button combat (LMB Twin Autocannons + RMB Twin Interceptors + Q Shields) feels focused and intuitive — zero redundant MMB clutter.',
            'Twin 3.5 rad/s Autocannons track weaving Fighters sharply inside 750m while Twin Interceptor Pods pressure at 1200m.',
            '3× Fighters now actually chip your shields/hull if you let them flank you — a tense, rewarding anti-Fighter duel instead of an effortless 100%-hull stomp.'
          ],
          redFlags: [
            'Corvette still stomps 3× Fighters with 100% hull untouched.',
            'OR removing MMB leaves Corvette too fragile / unable to track flanking Fighters.'
          ],
          metricChecks: [
            { id: 'auto_primary_work', label: 'Twin Autocannons (LMB) land >= 120 dmg on Fighters', metric: 'weaponsDealt.ballistic_stream.totalDmg', op: '>=', value: 120 },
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
          { id: 'fired', label: 'Fire Twin 3.5 rad/s Autocannons & Twin Interceptors', requiredInAuto: true },
          { id: 'hit', label: 'Track and hammer hostile Fighters', requiredInAuto: true },
          { id: 'kill', label: 'Destroy at least one Fighter', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'corv_2btn_feel',
            prompt: 'Without MMB, how did the 2-Button Gunboat Corvette (2× Auto + 2× Interceptors + Q Shields) feel vs. 3 Fighters?',
            options: ['Awesome — crisp, fair & focused!', 'Still melted Fighters too easily', 'Felt too weak without MMB']
          },
          {
            id: 'corv_no_mmb_flow',
            prompt: 'Did removing MMB from Corvettes (introducing MMB on Frigate+) make Corvette combat feel cleaner?',
            options: ['Yes — way cleaner & sharper!', 'Missed having MMB on Corvette', 'Neutral / hard to tell']
          }
        ]
      },
      {
        id: 'pt_corvette_duel_plasma_vs_rail',
        title: 'Corvette 1v1: Rocket Gunboat (2× Auto + 2× Rockets) vs. Escort Picket (2× Auto + 2× Interceptors)',
        tag: 'CORVETTE 1v1 · 2-BUTTON BUILDS',
        focusNote: 'Fly Rocket Gunboat Corvette (2× Autocannon LMB + 2× Assault Rockets = 8 unguided rockets RMB, no MMB) vs. Escort Picket (2× Autocannon + 2× Interceptors). Tests how the anti-ship Assault Rocket Corvette compares to the anti-Fighter Interceptor Corvette in a clean 2-button warship duel!',
        criteria: {
          lookFor: [
            'Twin Assault Rockets (8× 26 dmg @ 1000m) clearly give the Rocket Gunboat the edge in Corvette-vs-Corvette duels against an AA Interceptor Corvette.',
            'Shield rotation (Q) and Twin 3.5 rad/s Autocannons keep the 1v1 fast, tactical, and readable without instant burst deletions.',
            'Enemy Interceptors glance weakly off your shields and AR 6 armor (clear role tradeoff!).'
          ],
          redFlags: [
            'Twin Assault Rockets delete a rival Corvette in a single salvo (<8s TTK).',
            'OR enemy AA Escort Picket out-duels the Rocket Gunboat despite bringing anti-Fighter Interceptors.'
          ],
          metricChecks: [
            { id: 'no_instant_delete', label: 'Corvette 1v1 lasts >= 12s (not a burst delete)', metric: 'elapsedSec', op: '>=', value: 12 },
            { id: 'rockets_land', label: 'Twin Assault Rockets land >= 50 dmg on rival Corvette', metric: 'weaponsDealt.dumbfire_rocket.totalDmg', op: '>=', value: 50, optionalIfNull: true },
            { id: 'auto_duel_work', label: 'Twin Autocannons land >= 80 dmg', metric: 'weaponsDealt.ballistic_stream.totalDmg', op: '>=', value: 80, optionalIfNull: true }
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
          { id: 'fired', label: 'Fire 2× Autocannon & 2× Assault Rockets', requiredInAuto: true },
          { id: 'shield_break', label: 'Strip enemy Corvette shields', requiredInAuto: true },
          { id: 'kill', label: 'Destroy the rival Corvette', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'corv_rocket_vs_interceptor_duel',
            prompt: 'How did the Rocket Gunboat (2× Auto + 2× Assault Rockets) feel against an AA Corvette in a 2-button duel?',
            options: ['Punchy & clearly beat AA build!', '2× Assault Rockets felt too bursty', 'Felt too weak / slow to kill']
          },
          {
            id: 'corv_2btn_duel_pacing',
            prompt: 'How did the pacing of a 2-button Corvette 1v1 feel (with Q-shields & armor)?',
            options: ['Awesome fast gunboat duel!', 'A bit too fast / fragile', 'Too slow / bullet-spongey']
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
