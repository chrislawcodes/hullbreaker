(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  HB.Data = HB.Data || {};

  /**
   * Ship-Specific In-Game Playtest Suites (3 Focused Scenarios per Ship Class)
   *
   * Players choose which ship class they want to playtest from the Playtest Suite launcher,
   * play 3 curated scenarios for that hull with explicit "Look For" criteria and live telemetry
   * checks, and submit structured feedback.
   *
   * `HB.Data.PLAYTEST_PLAYLIST` always aliases the featured/default suite (currently Frigate,
   * showcasing the v0.19.42 ship-centered 4×90° SFB quadrant firing-arc & shield overhaul) so
   * `tools/run_playtest_suite.py` and legacy callers continue working seamlessly.
   */

  const COMMON_VERDICTS = [
    { id: 'great', label: 'FEELS GREAT', color: '#52e5b7' },
    { id: 'tweak', label: 'OKAY / TWEAK', color: '#facc15' },
    { id: 'off', label: 'FEELS OFF', color: '#fb923c' },
    { id: 'broken', label: 'BROKEN', color: '#f87171' }
  ];

  const COMMON_QUICK_TAGS = [
    'Fun!',
    'Punchy',
    'Arcs Clear',
    'Arcs Confusing',
    'Too Fast',
    'Too Slow',
    'Too Hard',
    'Too Easy',
    'Hard to Read',
    'Visual Bug',
    'Audio Off'
  ];

  function makeSuite(spec) {
    return Object.assign(
      {
        updatedFor: 'v0.19.46',
        verdicts: COMMON_VERDICTS,
        quickTags: COMMON_QUICK_TAGS
      },
      spec
    );
  }

  const PLAYTEST_SUITES = [
    // =========================================================================
    // 1. FRIGATE (9pt · FEATURED · v0.19.46 Imposing Scale, Ranges, Flak & 4×90° Quadrants)
    // =========================================================================
    makeSuite({
      shipId: 'frigate',
      shipClass: 'Frigate',
      shipDefId: 'frigate_mk1',
      ptsLabel: '9pt',
      badge: 'NEW · 2.76× & RANGES',
      featured: true,
      arcSummary: 'LMB Front 90° · RMB FP/FS 180° · MMB 360°',
      playlistId: 'ship_frigate_v0_19_46_imposing_ranges',
      title: 'Frigate Playtest · Imposing 2.76× Hull, Wide Ranges & 4×90° Quadrants',
      subtitle:
        '3 focused Frigate sorties testing the enlarged imposing Frigate (r=254m, 2.76× Corvette, 0.30× zoom = 2400m half-screen), expanded Medium range ladder (900m Flak/Plasma Bat · 1200m Ion · 1500m Plasma Cannon · 2100m Railgun · 3800m Pincer Cruise), and ship-centered 4×90° quadrants.',
      changesSinceLastRun:
        'Expanded Cruise Missiles to 1.5–2× Railgun reach (Pincer Cruise 3800m / 9.8s life ≈ 3300m straight-line vs 2100m Railgun; Cruiser Missile Storm 6200m / 12.2s life vs 3600m Heavy Railgun) · Fixed Frigate Flak AA (900m full-range proximity fuze, 1750 u/s, alignment-gated turrets, MMB lead pip) · Enlarged imposing 2.76× Frigate (r=254m, 0.30× zoom) on v0.19.42 4×90° quadrants.',
      scenarios: [
        {
          id: 'pt_frigate_quadrant_duel',
          title: 'Imposing Frigate 1v1: Wide Range Ladder (3800m Pincer / 2100m Rail / 1200m Ion / 900m MMB)',
          tag: '9pt vs 9pt · FRIGATE 1v1',
          focusNote:
            'Fly the enlarged Aegis Line Frigate (r=254m, 0.30× zoom, 2× Front 2100m @ 1350 u/s Railguns F 90° LMB · 2× Paired 3800m Pincer 6× Pods FP/FS 180° RMB · 360° 900m Plasma Battery MMB) vs. Ion Guardian Frigate (1500m Front Plasma + Paired 1200m Ion Beams) in open space. Test the imposing capital silhouette, wide standoff Pincer → Railgun → Ion → MMB range separation, and 4×90° shield-dancing!',
          criteria: {
            lookFor: [
              'The enlarged Frigate (2.76× Corvette) at 0.30× zoom feels imposing and capital-ship-like, with ship-centered 4×90° cones flush with shield dividers.',
              'Clear range ladder: 3800m Pincer Cruise opens from beyond screen edge (~1.6× Railgun straight-line), 2100m @ 1350 u/s Railguns anchor line duels, 1200m Ion punishes mid-range closing, and 900m Plasma Battery shreds shields up close.',
              'Pointing nose inside ±45° brings full firepower; turning past ±45° protects a cracked Front Shield while flank RMB + 360° MMB stay active.'
            ],
            redFlags: [
              '3800m Pincers or 2100m Railguns still feel cramped, OR feel effortless to snipe across the map.',
              'Arc boundaries feel confusing or turning onto a flank shield feels too sluggish.'
            ],
            metricChecks: [
              { id: 'frigate_duel_lmb', label: 'Front Railguns (LMB) land >= 120 dmg', metric: 'weaponsDealt.railgun.totalDmg', op: '>=', value: 120, optionalIfNull: true },
              { id: 'frigate_duel_shield_break', label: 'Break an enemy shield quadrant within 30s', metric: 'timings.firstShieldBreakSec', op: '<=', value: 30, optionalIfNull: true },
              { id: 'frigate_duel_pacing', label: 'Duel lasts >= 20s (tactical shield-dance pacing)', metric: 'elapsedSec', op: '>=', value: 20 }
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
            enemyFrigatePreset: 'beam_guardian',
            enemySkill: 'veteran'
          },
          autoTimeoutSec: 48,
          milestones: [
            { id: 'fired', label: 'Fire 2100m Front LMB, 3800m FP/FS RMB, and 900m 360° MMB', requiredInAuto: true },
            { id: 'shield_break', label: 'Break an enemy Frigate 90° shield quadrant', requiredInAuto: true },
            { id: 'armor_strip', label: 'Strip armor on a cracked quadrant', requiredInAuto: false }
          ],
          questions: [
            {
              id: 'frigate_scale_and_ranges',
              prompt: 'How did the enlarged imposing Frigate (2.76× Corvette, 0.30× zoom) and wider Medium range spread (900m → 1200m → 1500m → 2100m → 3800m Pincer) feel?',
              options: ['Imposing & awesome range separation!', 'Size great, long range still felt short', 'Ranges felt too long / cam zoomed out too far']
            },
            {
              id: 'frigate_4x90_clarity',
              prompt: 'How did the ship-centered 4×90° arcs (LMB Front 90°, RMB FP/FS 180°, MMB 360°) feel to aim & read?',
              options: ['Super clean & intuitive!', 'Good, takes a moment to learn', 'Confusing or felt too narrow']
            }
          ]
        },
        {
          id: 'pt_frigate_pd_vs_bombers',
          title: 'Ironclad Flak Frigate vs. 3× Thermite Bombers',
          tag: '9pt vs 6pt · FRIGATE PD SCREEN',
          focusNote:
            'Fly Ironclad Escort Frigate (2× Front Railguns F 90° · 2× Paired Ion Beams FP/FS 180° · 2× 360° Flak Cannon MMB) vs. 3× Thermite Bombers in Asteroids. Test 360° Flak PD intercepting close-in Thermite runs, flank Ion pods frying Bomber strike bays, and Front Railguns punishing diving Bombers.',
          criteria: {
            lookFor: [
              '360° Flak MMB (FPS + RPS) covers incoming Thermite salvos seamlessly from every angle without dead zones.',
              'Paired FP/FS Ion Beams reach 180° across Front + mounted flank to disrupt & fry flanking Bombers.',
              '3× Thermite Bombers feel dangerous if you ignore PD or expose a downed 90° shield, while disciplined Flak + shield rotation holds the line.'
            ],
            redFlags: [
              'Flak PD feels unresponsive or leaves blind spots when Bombers attack from aft/flanks.',
              '3× Bombers either melt your Frigate effortlessly or feel completely harmless.'
            ],
            metricChecks: [
              { id: 'frigate_pd_intercepts', label: 'Flak PD intercepts >= 3 incoming Thermite rockets', metric: 'ordnance.playerMissilesShotDown', op: '>=', value: 3, optionalIfNull: true },
              { id: 'frigate_bomber_dmg', label: 'At least 1 Bomber destroyed or brought <= 60% hull', metric: 'fleetEnd.enemyMinHullPct', op: '<=', value: 60 },
              { id: 'frigate_pd_survive', label: 'Frigate holds out >= 24s against 3 Bombers', metric: 'elapsedSec', op: '>=', value: 24 }
            ]
          },
          launch: {
            kind: 'skirmish',
            arena: 'asteroids',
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
            { id: 'fired', label: 'Intercept Thermite salvos with 360° Flak MMB', requiredInAuto: true },
            { id: 'hit', label: 'Catch Bombers with Front Railguns or flank Ion Beams', requiredInAuto: true },
            { id: 'kill', label: 'Destroy a Thermite Bomber', requiredInAuto: false }
          ],
          questions: [
            {
              id: 'frigate_360_flak_feel',
              prompt: 'How did 360° Flak MMB + 180° flank Ion pods feel for handling Bombers from multiple angles?',
              options: ['Responsive & super satisfying!', 'Flak felt a bit weak / short', 'Felt too easy to swat Bombers']
            },
            {
              id: 'frigate_bomber_tension',
              prompt: 'Did 3× Thermite Bombers feel like a fun, tense counterplay test for the Frigate?',
              options: ['Tense & fair — great pacing!', 'Bombers melted me too fast', 'Bombers felt too harmless']
            }
          ]
        },
        {
          id: 'pt_frigate_vs_corvettes',
          title: 'Plasma Vanguard Frigate vs. 3× Gunboat Corvettes',
          tag: '9pt vs 9pt · FRIGATE vs WOLFPACK',
          focusNote:
            'Fly Plasma Vanguard Frigate (2× Front Plasma Cannons F 90° · 2× Paired Pincer 6× Pods FP/FS 180° · 360° Flak MMB) vs. 3× Corvettes in Asteroids. Equal 9pt vs 9pt stress-test: keep fast Corvettes inside your Front 90° Plasma cone while punishing flankers with your Port/Stbd Pincer pods!',
          criteria: {
            lookFor: [
              'Keeping your bow pointed at the lead Corvette melts its shields with 2× Front Plasma + 12× bow Pincer missiles.',
              'When Corvettes split onto your flanks, your FP/FS Pincer pods + 360° MMB keep pressure on them while you pivot.',
              'Rotating fresh 90° shields matters — letting all 3 Corvettes focus your cracked Front Shield strips your forward mounts.'
            ],
            redFlags: [
              'Corvettes circle-strafe outside your ±45° Front LMB so easily that the Frigate feels helpless.',
              '3× Corvettes delete your Frigate in <18s before you can finish even one Corvette.'
            ],
            metricChecks: [
              { id: 'frigate_corv_plasma', label: 'Front Plasma Cannons land >= 100 dmg', metric: 'weaponsDealt.plasma_bolt.totalDmg', op: '>=', value: 100, optionalIfNull: true },
              { id: 'frigate_corv_pressure', label: 'Destroy or cripple at least 1 Corvette (<= 50% hull)', metric: 'fleetEnd.enemyMinHullPct', op: '<=', value: 50 },
              { id: 'frigate_corv_survive', label: 'Frigate survives >= 20s against 3 Corvettes', metric: 'elapsedSec', op: '>=', value: 20 }
            ]
          },
          launch: {
            kind: 'skirmish',
            arena: 'asteroids',
            playerFaction: 'treaty',
            enemyFaction: 'concord',
            playerHull: 'frigate_mk1',
            playerPreset: 'tempo_cruiser',
            allyFleet: HB.Data.makeFleet(),
            enemyFleet: HB.Data.makeFleet({ corvette_mk1: 3 }),
            enemyCorvettePreset: 'random',
            enemySkill: 'veteran'
          },
          autoTimeoutSec: 46,
          milestones: [
            { id: 'fired', label: 'Engage the Corvette wolfpack with Front Plasma & FP/FS Pincers', requiredInAuto: true },
            { id: 'shield_break', label: 'Crack a Corvette shield quadrant', requiredInAuto: true },
            { id: 'kill', label: 'Destroy at least one Corvette', requiredInAuto: false }
          ],
          questions: [
            {
              id: 'frigate_vs_corvs_arcs',
              prompt: 'Against 3× flanking Corvettes, how did the Front 90° LMB + FP/FS 180° RMB arcs hold up?',
              options: ['Fun challenge — arcs felt fair!', 'Front 90° felt too tight vs Corvettes', 'Felt too easy to track them']
            },
            {
              id: 'frigate_vs_corvs_balance',
              prompt: 'How did the 9pt vs 9pt balance (1× Frigate vs 3× Corvettes) feel?',
              options: ['Close & exciting!', '3× Corvettes felt too deadly', 'Frigate stomped them too easily']
            }
          ]
        }
      ]
    }),

    // =========================================================================
    // 2. FIGHTER (1pt · Agile Dogfighter)
    // =========================================================================
    makeSuite({
      shipId: 'fighter',
      shipClass: 'Fighter',
      shipDefId: 'fighter_mk1',
      ptsLabel: '1pt',
      badge: 'DOGFIGHT',
      featured: false,
      arcSummary: 'Fixed Forward Guns · Shieldless · High Drift',
      playlistId: 'ship_fighter_v0_19_42',
      title: 'Fighter Playtest · Dogfight, Intercept & Anti-Escort',
      subtitle:
        '3 agile Kestrel Fighter sorties covering close-in Shrapnel dogfighting, Bomber interception, and flanking a 4×90° Gunboat Corvette.',
      changesSinceLastRun:
        'Enemy Corvettes now run 4×90° shield quadrants with FP/FS escort arcs (leaving a true 90° rear blind spot for agile Fighters to exploit!).',
      scenarios: [
        {
          id: 'pt_fighter_shrapnel_dogfight',
          title: '2v2 Fighter Dogfight: Shrapnel + Interceptors',
          tag: '2pt vs 2pt · FIGHTER DOGFIGHT',
          focusNote:
            'Fly Kestrel Fighter (Shrapnel Cannon + Interceptor Missiles) with 1 wingman vs. 2 enemy Fighters in Asteroids. Test drift carving, close-range Shrapnel burst feel, and missile break-turns.',
          criteria: {
            lookFor: [
              'Shrapnel Cannon lands punchy close-range chunks inside 250m and rewards aggressive drift angles.',
              'Interceptor Missiles pressure evading Fighters while sharp break-turns shake enemy locks.',
              'Newtonian drift + boost feel crisp around the expanded asteroid field.'
            ],
            redFlags: [
              'Shrapnel feels inconsistent up close or Autocannon outclasses it everywhere.',
              'Missiles feel impossible to shake or completely useless.'
            ],
            metricChecks: [
              { id: 'fighter_shrapnel_dmg', label: 'Shrapnel Cannon lands >= 55 dmg', metric: 'weaponsDealt.shrapnel_cone.totalDmg', op: '>=', value: 55, optionalIfNull: true },
              { id: 'fighter_dogfight_pace', label: 'Dogfight lasts >= 12s', metric: 'elapsedSec', op: '>=', value: 12 }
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
          autoTimeoutSec: 36,
          milestones: [
            { id: 'fired', label: 'Fire Shrapnel & Interceptors in asteroid cover', requiredInAuto: true },
            { id: 'hit', label: 'Land close-range bursts on enemy Fighters', requiredInAuto: true },
            { id: 'kill', label: 'Score a dogfight kill', requiredInAuto: false }
          ],
          questions: [
            {
              id: 'fighter_shrapnel_feel',
              prompt: 'How did Shrapnel Cannon + Interceptors feel in the 2v2 dogfight?',
              options: ['Punchy & super fun!', 'Hard to land / felt weak', 'Felt too strong / bursty']
            },
            {
              id: 'fighter_drift_feel',
              prompt: 'How did Kestrel flight physics, boost glide, and asteroid weaving feel?',
              options: ['Crisp & awesome!', 'A bit slippery / floaty', 'Too sluggish']
            }
          ]
        },
        {
          id: 'pt_fighter_vs_bomber_intercept',
          title: 'Fighter Intercept vs. Armored Thermite Bomber',
          tag: '1pt vs 2pt · BOMBER HUNTER',
          focusNote:
            'Fly Kestrel Fighter (Autocannon + Assault Rockets) 1v1 against an armored Thermite Bomber in Asteroids. Test getting onto the Bomber’s tail, carving off flank wings, and avoiding its nose gun.',
          criteria: {
            lookFor: [
              'Your turn rate decisively beats the Bomber so you can camp its rear and shred its hull.',
              'Autocannon tracks cleanly at range while Assault Rockets punish slow turns.',
              'Bomber feels heavy and chunky to break apart without being a boring bullet sponge.'
            ],
            redFlags: [
              'Bomber turns tight enough to joust you continuously.',
              'Killing a Bomber with Autocannon + Rockets takes too long (>35s).'
            ],
            metricChecks: [
              { id: 'fighter_bomber_hit', label: 'Autocannon lands >= 80 dmg on the Bomber', metric: 'weaponsDealt.ballistic_stream.totalDmg', op: '>=', value: 80, optionalIfNull: true },
              { id: 'fighter_bomber_kill', label: 'Destroy or cripple the Bomber (<= 40% hull)', metric: 'fleetEnd.enemyMinHullPct', op: '<=', value: 40 }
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
            allyFleet: HB.Data.makeFleet(),
            enemyFleet: HB.Data.makeFleet({ bomber_mk1: 1 }),
            enemyBomberPreset: 'torpedo_striker',
            enemySkill: 'veteran'
          },
          autoTimeoutSec: 36,
          milestones: [
            { id: 'fired', label: 'Engage the Bomber with Autocannon & Rockets', requiredInAuto: true },
            { id: 'hit', label: 'Work onto the Bomber’s flanks/stern', requiredInAuto: true },
            { id: 'kill', label: 'Down the enemy Bomber', requiredInAuto: false }
          ],
          questions: [
            {
              id: 'fighter_bomber_counter',
              prompt: 'Did the Fighter clearly feel like the right counter to a lone Bomber?',
              options: ['Yes — crisp & rewarding hunt!', 'Bomber felt too tanky / slow to kill', 'Bomber turned too well / beat me']
            },
            {
              id: 'fighter_auto_rocket_feel',
              prompt: 'How did the Autocannon + Assault Rocket combo feel?',
              options: ['Balanced & punchy!', 'Autocannon felt weak', 'Rockets felt hard to land']
            }
          ]
        },
        {
          id: 'pt_fighter_squadron_vs_corvette',
          title: '3× Fighters vs. Escort Corvette (FP/FS Quadrant Arcs)',
          tag: '3pt vs 3pt · FLANKING ESCORT',
          focusNote:
            'Lead 2 allied Fighters (Autocannon + Assault Rockets) against an Escort Corvette running FP/FS 180° gun arcs and 4×90° shields. Stay out of its deadly Front 90° convergence zone and punish its 90° Rear blind spot!',
          criteria: {
            lookFor: [
              'Flying straight into the Corvette’s Front 90° quadrant gets punished hard by both Autocannons + Interceptors.',
              'Flanking behind its stern exploits its 90° Rear blind spot and softest rear shield/armor.',
              'Squadron crossfire with 2 wingmen makes the 3pt vs 3pt duel tense and tactical.'
            ],
            redFlags: [
              'Corvette deletes all 3 Fighters in <12s with no room to flank.',
              'Corvette feels passive and barely threatens straight-in approaches.'
            ],
            metricChecks: [
              { id: 'fighter_corv_dmg', label: 'Squadron brings Corvette hull <= 65%', metric: 'fleetEnd.enemyMinHullPct', op: '<=', value: 65 },
              { id: 'fighter_corv_pace', label: 'Fight lasts >= 15s (not an instant deletion)', metric: 'elapsedSec', op: '>=', value: 15 }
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
            { id: 'fired', label: 'Attack the Escort Corvette with wingmen', requiredInAuto: true },
            { id: 'hit', label: 'Land Rocket & Autocannon passes on Corvette flanks/rear', requiredInAuto: true },
            { id: 'shield_break', label: 'Crack a Corvette 90° shield quadrant', requiredInAuto: false }
          ],
          questions: [
            {
              id: 'fighter_vs_corv_danger',
              prompt: 'How did fighting the FP/FS-arc Escort Corvette in a Fighter feel?',
              options: ['Scary in front, fun to flank!', 'Felt too oppressive / melted us', 'Too easy / Corvette barely threatened']
            },
            {
              id: 'fighter_vs_corv_blindspot',
              prompt: 'Could you feel and exploit the Corvette’s 90° rear blind spot?',
              options: ['Yes — rear passes felt great!', 'Hard to stay behind it', 'Couldn’t tell where its arcs were']
            }
          ]
        }
      ]
    }),

    // =========================================================================
    // 3. BOMBER (2pt · Heavy Strike Craft)
    // =========================================================================
    makeSuite({
      shipId: 'bomber',
      shipClass: 'Bomber',
      shipDefId: 'bomber_mk1',
      ptsLabel: '2pt',
      badge: 'STRIKE',
      featured: false,
      arcSummary: 'Small Nose Gun · Medium Strike Bay (Thermite / Ion)',
      playlistId: 'ship_bomber_v0_19_42',
      title: 'Bomber Playtest · Anti-Frigate Runs & Ion Support',
      subtitle:
        '3 Harrier Bomber strike sorties testing Thermite attack runs against the new 4×90° Frigate, 1000m Ion mount-frying, and breaking past Escort Corvettes.',
      changesSinceLastRun:
        'Target Frigates now use 4×90° shield quadrants with Front-only LMB and paired FP/FS Pincer 6× pods — flanking their 90° rear/sides is more rewarding than ever!',
      scenarios: [
        {
          id: 'pt_bomber_thermite_strike_frigate',
          title: '3× Thermite Bombers vs. 4×90° Aegis Frigate',
          tag: '6pt vs 9pt · THERMITE STRIKE',
          focusNote:
            'Lead 2 Thermite Bomber wingmen against an Aegis Line Frigate (Front Railguns + Paired FP/FS Pincer 6× + Plasma MMB) in Asteroids. Dodge its Front 90° Railguns & Pincer darts, dive inside 850m, and crack one of its 90° shields with Thermite burn!',
          criteria: {
            lookFor: [
              'Banking out of the Frigate’s Front 90° cone avoids its Twin Railguns; clean perpendicular breaks dodge its Pincer 6× darts.',
              'Close-in Thermite salvos crack a 90° shield quadrant and leave searing burn damage on armor.',
              'Feels like a classic high-stakes torpedo bombing run.'
            ],
            redFlags: [
              'Frigate Pincer volleys still feel undodgeable even on clean break-turns.',
              'Thermite salvos feel too weak to dent a Frigate shield.'
            ],
            metricChecks: [
              { id: 'bomber_thermite_dmg', label: 'Thermite salvo lands >= 100 dmg on Frigate', metric: 'weaponsDealt.rocket_salvo.totalDmg', op: '>=', value: 100, optionalIfNull: true },
              { id: 'bomber_pincer_dodge', label: 'Enemy Pincer hit rate <= 35%', metric: 'ordnance.enemyPincerHitPct', op: '<=', value: 35, optionalIfNull: true },
              { id: 'bomber_frigate_hurt', label: 'Frigate brought <= 80% hull', metric: 'fleetEnd.enemyMinHullPct', op: '<=', value: 80 }
            ]
          },
          launch: {
            kind: 'skirmish',
            arena: 'asteroids',
            playerFaction: 'treaty',
            enemyFaction: 'concord',
            playerHull: 'bomber_mk1',
            playerPreset: 'torpedo_striker',
            allyFleet: HB.Data.makeFleet({ bomber_mk1: 2 }),
            enemyFleet: HB.Data.makeFleet({ frigate_mk1: 1 }),
            enemyFrigatePreset: 'broadside_brawler',
            enemySkill: 'veteran'
          },
          autoTimeoutSec: 44,
          milestones: [
            { id: 'fired', label: 'Deliver a close-in Thermite salvo on the Frigate', requiredInAuto: true },
            { id: 'shield_break', label: 'Crack a Frigate 90° shield quadrant', requiredInAuto: false },
            { id: 'armor_strip', label: 'Burn through Frigate directional armor', requiredInAuto: false }
          ],
          questions: [
            {
              id: 'bomber_thermite_feel',
              prompt: 'How did running Thermite attack passes against the 4×90° Frigate feel?',
              options: ['Thrilling & punchy!', 'Felt too fragile / died too fast', 'Thermite felt too weak vs shields']
            },
            {
              id: 'bomber_pincer_evade_feel',
              prompt: 'How dodgeable were the Frigate’s paired FP/FS Pincer 6× missile salvos?',
              options: ['Cleanly dodgeable & fair!', 'Still tracked too hard', 'Barely noticed them']
            }
          ]
        },
        {
          id: 'pt_bomber_ion_wing_vs_frigate',
          title: '4× Bombers (Ion Lead + 3× Thermite) vs. Flak Frigate',
          tag: '8pt vs 9pt · ION DISRUPTION',
          focusNote:
            'Fly Ion Disruptor Bomber (1200m edge Ion Beam) leading 3 Thermite wingmen against an Ironclad Flak Frigate. Raised shields strictly block Ion (ION BLOCKED — zero frying/arcs); once your wingmen crack a 90° shield face, beam the exposed hull for ⚡ MOUNT FRIED bursts on that arc!',
          criteria: {
            lookFor: [
              'Hitting a raised 90° shield shows ONLY clean cyan shield deflection (ION BLOCKED) — zero crawling hull arcs, zero fry-charge ring, and zero mount frying.',
              'Once wingmen drop a 90° shield face, beaming the exposed hull crawls violet arcs across it and triggers bold ⚡ MOUNT FRIED bursts on that arc.',
              'Ion lead + 3× Thermite wingmen feels like true combined-arms strike warfare.'
            ],
            redFlags: [
              'Ion Beam shows crawling hull arcs or fry-charge rings while hitting raised shields or arcs with no active mounts left to fry.',
              'Flak Frigate wipes the entire 4-Bomber wing effortlessly.'
            ],
            metricChecks: [
              { id: 'bomber_ion_dmg', label: 'Player Ion Beam deals >= 15 dmg', metric: 'weaponsDealt.siphon_tether.totalDmg', op: '>=', value: 15, optionalIfNull: true },
              { id: 'bomber_ion_fry', label: 'Ion Beam fries >= 1 Frigate mount', metric: 'specials.ionMountsDisabled', op: '>=', value: 1, optionalIfNull: true },
              { id: 'bomber_wing_dmg', label: 'Frigate brought <= 75% hull', metric: 'fleetEnd.enemyMinHullPct', op: '<=', value: 75 }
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
            enemyFrigatePreset: 'lance_escort',
            enemySkill: 'veteran'
          },
          autoTimeoutSec: 44,
          autoMinObserveSec: 28,
          milestones: [
            { id: 'fired', label: 'Latch 1000m Ion Beam onto the Flak Frigate', requiredInAuto: true },
            { id: 'shield_break', label: 'Help wingmen crack a Frigate shield quadrant', requiredInAuto: false },
            { id: 'hit', label: 'Trigger ⚡ MOUNT FRIED on an exposed quadrant', requiredInAuto: false }
          ],
          questions: [
            {
              id: 'bomber_ion_feel',
              prompt: 'How did the Bomber Ion Beam feel as a support lead for 3 Thermite wingmen?',
              options: ['Awesome tactical support role!', 'Felt a bit weak at 18/s DPS', 'Hard to stay latched / read']
            },
            {
              id: 'bomber_vs_flak_frigate',
              prompt: 'How did 4× Bombers (8pt) feel against a Flak-fitted Frigate (9pt)?',
              options: ['Tense & winnable!', 'Flak shut us down too hard', 'Frigate melted too fast']
            }
          ]
        },
        {
          id: 'pt_bomber_vs_corvette_screen',
          title: '2× Thermite Bombers vs. Gunboat Corvette',
          tag: '4pt vs 3pt · ESCORT BREAKTHROUGH',
          focusNote:
            'Lead 1 Thermite wingman against an Escort Picket Corvette (FP/FS Autocannons + Interceptors). Test absorbing/dodging escort flak long enough to slam a close-in Thermite salvo into its 90° shields.',
          criteria: {
            lookFor: [
              'Approach timing matters: flying straight down the Corvette’s Front 90° cone hurts, while split wingman runs force it to pick a target.',
              'Landing a clean Thermite salvo chunks Corvette shields & armor decisively.'
            ],
            redFlags: [
              'Corvette deletes both Bombers before a single Thermite salvo can land.',
              'Bomber feels too sluggish to line up a shot on a moving Corvette.'
            ],
            metricChecks: [
              { id: 'bomber_corv_thermite', label: 'Thermite lands >= 50 dmg on Corvette', metric: 'weaponsDealt.rocket_salvo.totalDmg', op: '>=', value: 50, optionalIfNull: true },
              { id: 'bomber_corv_hurt', label: 'Corvette brought <= 65% hull', metric: 'fleetEnd.enemyMinHullPct', op: '<=', value: 65 }
            ]
          },
          launch: {
            kind: 'skirmish',
            arena: 'asteroids',
            playerFaction: 'treaty',
            enemyFaction: 'concord',
            playerHull: 'bomber_mk1',
            playerPreset: 'torpedo_striker',
            allyFleet: HB.Data.makeFleet({ bomber_mk1: 1 }),
            enemyFleet: HB.Data.makeFleet({ corvette_mk1: 1 }),
            enemyCorvettePreset: 'escort_flak',
            enemySkill: 'veteran'
          },
          autoTimeoutSec: 38,
          milestones: [
            { id: 'fired', label: 'Launch Thermite run on the Escort Corvette', requiredInAuto: true },
            { id: 'shield_break', label: 'Break a Corvette 90° shield quadrant', requiredInAuto: false },
            { id: 'kill', label: 'Destroy the Corvette', requiredInAuto: false }
          ],
          questions: [
            {
              id: 'bomber_vs_corv_feel',
              prompt: 'How did 2× Thermite Bombers feel against an anti-craft Escort Corvette?',
              options: ['Fun, tense & fair!', 'Corvette shredded us too fast', 'Too easy to blow up the Corvette']
            },
            {
              id: 'bomber_handling_feel',
              prompt: 'How did the Harrier Bomber’s heavy strike handling feel while lining up salvos?',
              options: ['Weighty & controllable!', 'A bit too sluggish to aim', 'Felt too agile / light']
            }
          ]
        }
      ]
    }),

    // =========================================================================
    // 4. CORVETTE (3pt · 2-Button Anti-Craft Gunboat)
    // =========================================================================
    makeSuite({
      shipId: 'corvette',
      shipClass: 'Corvette',
      shipDefId: 'corvette_mk1',
      ptsLabel: '3pt',
      badge: 'FP/FS ESCORT',
      featured: false,
      arcSummary: 'LMB FP/FS 180° · RMB FP/FS 180° · 4×90° Shields',
      playlistId: 'ship_corvette_v0_19_42',
      title: 'Corvette Playtest · FP/FS Escort Arcs & Wolfpack',
      subtitle:
        '3 Vanguard Corvette sorties testing the updated FP/FS 180° gunboat arcs and 4×90° shields against Fighter swarms, rival Corvettes, and a 9pt Frigate.',
      changesSinceLastRun:
        'Corvette upgraded to 4×90° equal shield quadrants with FP/FS 180° bow guns + FP/FS 180° ordnance pods (both converge in Front 90°, 1 covers each Flank 90°, true 90° Rear blind spot).',
      scenarios: [
        {
          id: 'pt_corvette_screen_vs_fighters',
          title: 'Escort Picket Corvette (FP/FS Arcs) vs. 3× Fighters',
          tag: '3pt vs 3pt · ANTI-FIGHTER SCREEN',
          focusNote:
            'Fly Escort Picket Corvette (2× Autocannons FP/FS 180° LMB · 2× Interceptor Pods FP/FS 180° RMB · 4×90° Shields) vs. 3× Fighters in Asteroids. Test how cleanly FP/FS arcs track flanking Fighters while keeping a 90° rear blind spot.',
          criteria: {
            lookFor: [
              'Both Autocannons + Interceptors converge straight ahead in Front 90°, while one gun + pod keeps tracking Fighters slipping onto Port or Stbd.',
              'Clean 2-button gunboat feel (LMB + RMB + Q shields, no MMB clutter).',
              '3× Fighters stay dangerous if they get behind your 90° Rear blind spot — tense, fair 3pt vs 3pt screen battle.'
            ],
            redFlags: [
              'Fighters still easily overwhelm the Corvette despite FP/FS side tracking.',
              'OR Corvette stomps all 3 Fighters with zero shield/hull threat.'
            ],
            metricChecks: [
              { id: 'corv_auto_dmg', label: 'Autocannons land >= 110 dmg on Fighters', metric: 'weaponsDealt.ballistic_stream.totalDmg', op: '>=', value: 110 },
              { id: 'corv_fighter_hurt', label: 'Destroy or cripple >= 1 Fighter (<= 50% hull)', metric: 'fleetEnd.enemyMinHullPct', op: '<=', value: 50 },
              { id: 'corv_survive_fighters', label: 'Corvette holds out >= 20s', metric: 'elapsedSec', op: '>=', value: 20 }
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
            { id: 'fired', label: 'Track Fighters across Front & Flank FP/FS arcs', requiredInAuto: true },
            { id: 'hit', label: 'Land Autocannon & Interceptor hits on Fighters', requiredInAuto: true },
            { id: 'kill', label: 'Shoot down a Fighter', requiredInAuto: false }
          ],
          questions: [
            {
              id: 'corv_fpfs_fighter_feel',
              prompt: 'How did the FP/FS 180° bow arcs feel for screening 3× agile Fighters?',
              options: ['Super crisp & fair!', 'Still struggled to track flankers', 'Melted Fighters too easily']
            },
            {
              id: 'corv_4x90_shields_feel',
              prompt: 'How did rotating the 4×90° shield quadrants feel on a nimble Corvette?',
              options: ['Snappy & intuitive!', 'Shields felt a bit thin', 'Hard to read during fast turns']
            }
          ]
        },
        {
          id: 'pt_corvette_duel_rockets_vs_picket',
          title: 'Corvette 1v1: Rocket Gunboat vs. Escort Picket',
          tag: '3pt vs 3pt · CORVETTE 1v1',
          focusNote:
            'Fly Rocket Gunboat Corvette (2× Autocannon + 2× Assault Rockets) vs. Escort Picket (2× Autocannon + 2× Interceptors) in open space. Test ship-centered 4×90° duel pacing and anti-ship Rocket burst vs. AA Interceptors.',
          criteria: {
            lookFor: [
              'Twin Assault Rockets give a clear anti-warship punch over the enemy’s anti-Fighter Interceptors.',
              '4×90° shield angling lets you absorb hits on fresh flanks while your FP/FS turret + pod keep firing.',
              'Fast, punchy gunboat duel (~15–30s) without instant one-shot deletions.'
            ],
            redFlags: [
              'Assault Rockets one-shot the rival Corvette in <8s.',
              'Enemy AA Escort Picket consistently out-duels your anti-ship Rocket fit.'
            ],
            metricChecks: [
              { id: 'corv_duel_pace', label: 'Corvette 1v1 lasts >= 12s', metric: 'elapsedSec', op: '>=', value: 12 },
              { id: 'corv_duel_rockets', label: 'Assault Rockets land >= 50 dmg', metric: 'weaponsDealt.dumbfire_rocket.totalDmg', op: '>=', value: 50, optionalIfNull: true }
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
          autoTimeoutSec: 36,
          milestones: [
            { id: 'fired', label: 'Fire Autocannons & Assault Rockets', requiredInAuto: true },
            { id: 'shield_break', label: 'Crack a rival Corvette 90° shield', requiredInAuto: true },
            { id: 'kill', label: 'Destroy the enemy Corvette', requiredInAuto: false }
          ],
          questions: [
            {
              id: 'corv_duel_role_feel',
              prompt: 'Did the Rocket Gunboat clearly feel stronger in a warship duel than an AA Interceptor Corvette?',
              options: ['Yes — punchy & clear role!', 'Too bursty / fast kill', 'Felt too weak / slow']
            },
            {
              id: 'corv_side_firing_feel',
              prompt: 'How did keeping 1 gun + 1 pod firing while angled on a flank shield feel?',
              options: ['Awesome tactical depth!', 'Barely used flank angling', 'Felt awkward']
            }
          ]
        },
        {
          id: 'pt_corvette_wolfpack_vs_frigate',
          title: '3× Corvettes (Wolfpack) vs. 1× 4×90° Frigate',
          tag: '9pt vs 9pt · WOLFPACK RAID',
          focusNote:
            'Fly Breach Brawler Corvette (2× Shrapnel + 2× Assault Rockets) leading 2 allied Corvettes against an Aegis Line Frigate in Asteroids. Test dodging the Frigate’s Front 90° Railguns and swarming its flanks & 90° rear blind spot!',
          criteria: {
            lookFor: [
              'Staying outside the Frigate’s Front 90° LMB cone avoids its Twin Railguns while letting your wolfpack chew its flanks and stern.',
              'Frigate’s paired FP/FS Pincer pods & 360° Plasma Battery still make sloppy approaches hurt.',
              'Feels like a true 9pt vs 9pt David-vs-Goliath wolfpack raid.'
            ],
            redFlags: [
              'Wolfpack melts the Frigate effortlessly in <15s with zero risk.',
              'OR Frigate wipes all 3 Corvettes before you can break a shield.'
            ],
            metricChecks: [
              { id: 'corv_wolf_shield', label: 'Wolfpack cracks a Frigate 90° shield', metric: 'counts.shieldBreaks', op: '>=', value: 1 },
              { id: 'corv_wolf_dmg', label: 'Frigate brought <= 70% hull', metric: 'fleetEnd.enemyMinHullPct', op: '<=', value: 70 }
            ]
          },
          launch: {
            kind: 'skirmish',
            arena: 'asteroids',
            playerFaction: 'treaty',
            enemyFaction: 'concord',
            playerHull: 'corvette_mk1',
            playerPreset: 'railgun_sniper',
            allyFleet: HB.Data.makeFleet({ corvette_mk1: 2 }),
            enemyFleet: HB.Data.makeFleet({ frigate_mk1: 1 }),
            enemyFrigatePreset: 'broadside_brawler',
            enemySkill: 'veteran'
          },
          autoTimeoutSec: 44,
          milestones: [
            { id: 'fired', label: 'Flank the Frigate with Shrapnel & Assault Rockets', requiredInAuto: true },
            { id: 'shield_break', label: 'Break a Frigate 90° shield quadrant', requiredInAuto: true },
            { id: 'armor_strip', label: 'Strip Frigate flank/rear armor', requiredInAuto: false }
          ],
          questions: [
            {
              id: 'corv_wolfpack_feel',
              prompt: 'How did swarming a 4×90° Frigate in a 3-Corvette wolfpack feel?',
              options: ['Super fun & intense!', 'Way too easy — Frigate died too fast', 'Frigate crushed us too hard']
            },
            {
              id: 'corv_wolfpack_frigate_arcs',
              prompt: 'Could you clearly read and stay out of the Frigate’s deadly Front 90° LMB arc?',
              options: ['Yes — super readable!', 'A bit hard to tell its facing', 'Didn’t seem to matter']
            }
          ]
        }
      ]
    }),

    // =========================================================================
    // 5. DESTROYER (18pt · Triple-Prow Capital Hunter)
    // =========================================================================
    makeSuite({
      shipId: 'destroyer',
      shipClass: 'Destroyer',
      shipDefId: 'destroyer_mk1',
      ptsLabel: '18pt',
      badge: 'TRIPLE PROW',
      featured: false,
      arcSummary: 'LMB 3× Front 90° · RMB FP/FS 180° · MMB 360°',
      playlistId: 'ship_destroyer_v0_19_42',
      title: 'Destroyer Playtest · Triple-Prow F 90° & 18pt Parity',
      subtitle:
        '3 Valkyrie Destroyer sorties testing the 3× Front 90° prow battery, paired FP/FS RMB pods, and 360° wing MMB in 1v1, 1v2 Frigates, and Cruiser hunts.',
      changesSinceLastRun:
        'Destroyer moved to ship-centered 4×90° shields & arcs: 3× Front-only Prow LMB (F 90°), paired FP/FS RMB pods (180°), and FPR/FSR wing MMB (360° combined) with upgraded front/flank durability.',
      scenarios: [
        {
          id: 'pt_destroyer_triple_prow_duel',
          title: 'Destroyer 1v1: Triple-Prow F 90° Alpha & Flank Dip',
          tag: '18pt vs 18pt · DESTROYER 1v1',
          focusNote:
            'Fly Pincer Hunter Destroyer (3× Front Railguns F 90° · 2× Paired Pincer 6× FP/FS · 360° Flak MMB) vs. Plasma Hound Destroyer in open space. Feel the unified Front 90° cone, triple-prow convergence, and dipping past ±45° onto fresh flank shields between reloads!',
          criteria: {
            lookFor: [
              'All 3 Prow Railguns share one crisp ship-centered Front 90° cone and converge cleanly onto the cursor.',
              'Dipping ~65° onto a fresh Port/Stbd shield between LMB salvos protects your bow while flank Pincer + wing MMB keep firing.',
              'Fastest-warship propulsion & turn authority let you whip back inside ±45° right as LMB reloads.'
            ],
            redFlags: [
              'Front 90° cone feels too restrictive for Destroyer prow battles.',
              'One ship deletes the other in <15s without shield-dancing mattering.'
            ],
            metricChecks: [
              { id: 'dest_duel_rail', label: 'Triple Prow Railguns land >= 200 dmg', metric: 'weaponsDealt.railgun.totalDmg', op: '>=', value: 200, optionalIfNull: true },
              { id: 'dest_duel_shield', label: 'Break an enemy Destroyer shield quadrant', metric: 'counts.shieldBreaks', op: '>=', value: 1 },
              { id: 'dest_duel_pace', label: 'Duel lasts >= 22s', metric: 'elapsedSec', op: '>=', value: 22 }
            ]
          },
          launch: {
            kind: 'skirmish',
            arena: 'open',
            playerFaction: 'treaty',
            enemyFaction: 'concord',
            playerHull: 'destroyer_mk1',
            playerPreset: 'ghost_sub',
            allyFleet: HB.Data.makeFleet(),
            enemyFleet: HB.Data.makeFleet({ destroyer_mk1: 1 }),
            enemyDestroyerPreset: 'breach_hound',
            enemySkill: 'veteran'
          },
          autoTimeoutSec: 50,
          milestones: [
            { id: 'fired', label: 'Unleash Triple-Prow F 90° salvo & FP/FS Pincers', requiredInAuto: true },
            { id: 'shield_break', label: 'Crack an enemy Destroyer 90° shield', requiredInAuto: true },
            { id: 'armor_strip', label: 'Strip enemy Destroyer directional armor', requiredInAuto: false }
          ],
          questions: [
            {
              id: 'dest_prow_90_feel',
              prompt: 'How did the 3× Front 90° Prow LMB + paired FP/FS RMB arc hierarchy feel on the Destroyer?',
              options: ['Lethal, crisp & super fun!', 'Wanted wider prow arcs', 'Felt too strong / one-sided']
            },
            {
              id: 'dest_hunter_handling',
              prompt: 'How did the Destroyer’s speed and turn rate feel for bow-pass + flank shield-dancing?',
              options: ['Agile hunter-killer sweet spot!', 'A bit too sluggish', 'Felt too twitchy']
            }
          ]
        },
        {
          id: 'pt_destroyer_vs_two_frigates',
          title: '1× Destroyer vs. 2× Frigates (18pt vs 18pt Triangle)',
          tag: '18pt vs 18pt · TRIANGLE PARITY',
          focusNote:
            'Fly Rail Lancer Destroyer (3× Front Railguns · 2× Paired Ion Beams · 360° Plasma Battery MMB) vs. 2× Aegis Line Frigates in Asteroids. Focus down one Frigate with triple-prow bursts while angling fresh 90° shields against the second!',
          criteria: {
            lookFor: [
              'Focusing fire with 3× Prow Railguns + Plasma MMB + Ion lets you crack and cripple one Frigate before both overwhelm you.',
              'Managing two separate Front-90° threats rewards smart asteroid cover and flank shield rotation.',
              'Feels like a dead-even, high-skill 18pt vs 18pt flagship duel.'
            ],
            redFlags: [
              '2× Frigates melt the Destroyer effortlessly with no counterplay.',
              'OR Destroyer deletes both Frigates without breaking a sweat.'
            ],
            metricChecks: [
              { id: 'dest_2f_dmg', label: 'Destroy or cripple >= 1 Frigate (<= 55% hull)', metric: 'fleetEnd.enemyMinHullPct', op: '<=', value: 55 },
              { id: 'dest_2f_survive', label: 'Destroyer holds out >= 25s vs 2 Frigates', metric: 'elapsedSec', op: '>=', value: 25 }
            ]
          },
          launch: {
            kind: 'skirmish',
            arena: 'asteroids',
            playerFaction: 'treaty',
            enemyFaction: 'concord',
            playerHull: 'destroyer_mk1',
            playerPreset: 'rail_lancer',
            allyFleet: HB.Data.makeFleet(),
            enemyFleet: HB.Data.makeFleet({ frigate_mk1: 2 }),
            enemyFrigatePreset: 'broadside_brawler',
            enemySkill: 'veteran'
          },
          autoTimeoutSec: 52,
          milestones: [
            { id: 'fired', label: 'Focus Triple-Prow Railguns + Ion + Plasma MMB on Frigate #1', requiredInAuto: true },
            { id: 'shield_break', label: 'Break a Frigate 90° shield quadrant', requiredInAuto: true },
            { id: 'kill', label: 'Sink one of the two Frigates', requiredInAuto: false }
          ],
          questions: [
            {
              id: 'dest_vs_2frig_balance',
              prompt: 'How did the 18pt vs 18pt matchup (1× Destroyer vs 2× Frigates) feel?',
              options: ['Tight, fair & rewarding!', '2× Frigates felt too tough', 'Destroyer felt too strong']
            },
            {
              id: 'dest_ion_mmb_feel',
              prompt: 'How did paired FP/FS Ion Beams + 360° wing Plasma Battery feel when flanked by a second Frigate?',
              options: ['Great side coverage & pressure!', 'Side firepower felt too light', 'Ion felt too strong']
            }
          ]
        },
        {
          id: 'pt_destroyer_vs_cruiser_hunt',
          title: '2× Destroyers vs. 1× Sovereign Cruiser (Capital Hunt)',
          tag: '36pt vs 27pt · CAPITAL HUNTER',
          focusNote:
            'Fly Plasma Hound Destroyer (3× Front Plasma · 2× Paired Pincer · Plasma MMB) with 1 allied Destroyer hunting a Line Breaker Sovereign Cruiser. Use your superior speed to flank around its Heavy Railguns and hammer its 90° Rear blind spot!',
          criteria: {
            lookFor: [
              'Cruiser’s Front, Port, and Stbd all carry 2× Large Railguns, so attacking its 90° Rear blind spot feels massively rewarding.',
              'Your speed & boost let you slip past its bow and avoid Spinal Siege charges.',
              'Cracking Cruiser shields & carving chunky hull armor feels epic.'
            ],
            redFlags: [
              'Cruiser turns fast enough that Destroyers can never reach its 90° stern blind spot.',
              'Cruiser dies in <15s without feeling like a 27pt battleship.'
            ],
            metricChecks: [
              { id: 'dest_cruiser_shield', label: 'Crack a Cruiser 90° shield quadrant', metric: 'counts.shieldBreaks', op: '>=', value: 1 },
              { id: 'dest_cruiser_dmg', label: 'Cruiser brought <= 75% hull', metric: 'fleetEnd.enemyMinHullPct', op: '<=', value: 75 }
            ]
          },
          launch: {
            kind: 'skirmish',
            arena: 'asteroids',
            playerFaction: 'treaty',
            enemyFaction: 'concord',
            playerHull: 'destroyer_mk1',
            playerPreset: 'breach_hound',
            allyFleet: HB.Data.makeFleet({ destroyer_mk1: 1 }),
            enemyFleet: HB.Data.makeFleet({ cruiser_mk1: 1 }),
            enemyCruiserPreset: 'line_breaker',
            enemySkill: 'veteran'
          },
          autoTimeoutSec: 52,
          milestones: [
            { id: 'fired', label: 'Flank the Sovereign Cruiser with your wingman Destroyer', requiredInAuto: true },
            { id: 'shield_break', label: 'Break a Cruiser 90° shield quadrant', requiredInAuto: true },
            { id: 'armor_strip', label: 'Carve into Cruiser directional armor', requiredInAuto: false }
          ],
          questions: [
            {
              id: 'dest_cruiser_stern_feel',
              prompt: 'How rewarding did it feel to flank into the Cruiser’s 90° rear blind spot?',
              options: ['Awesome capital-hunter fantasy!', 'Hard to get behind it', 'Cruiser felt too squishy']
            },
            {
              id: 'dest_scale_feel',
              prompt: 'How did the scale & speed contrast between Destroyer and Cruiser feel?',
              options: ['Spot-on naval contrast!', 'Destroyer felt too slow vs Cruiser', 'Cruiser felt too sluggish']
            }
          ]
        }
      ]
    }),

    // =========================================================================
    // 6. CRUISER (27pt · 4× Large LMB SFB Capital Battleship)
    // =========================================================================
    makeSuite({
      shipId: 'cruiser',
      shipClass: 'Cruiser',
      shipDefId: 'cruiser_mk1',
      ptsLabel: '27pt',
      badge: 'CAPITAL SFB',
      featured: false,
      arcSummary: 'LMB 2× Fore (FP/FS) + 2× Aft (P/S) · 90° Rear Blind · 6× MMB 360°',
      playlistId: 'ship_cruiser_v0_19_42',
      title: 'Cruiser Playtest · 3-Facing Capital Battleship & 27pt Parity',
      subtitle:
        '3 Sovereign Cruiser sorties testing the 4×90° capital battleship doctrine: 2× Large LMB bearing across Front, Port, AND Stbd with a true 90° Rear blind spot, Spinal Siege / 32× VLS, and 6× MMB.',
      changesSinceLastRun:
        'Cruiser now runs pure 4×90° quadrant arcs: 2× Fore Large LMB (FP/FS 180°) + 2× Aft Large LMB (P/S 90°) = 2 Large guns in Front, Port, and Stbd with a 90° Rear blind spot · Tuned capital turn inertia (26.2° slip).',
      scenarios: [
        {
          id: 'pt_cruiser_sfb_broadside_duel',
          title: 'Cruiser 1v1: 3-Facing SFB Broadside & Spinal Siege',
          tag: '27pt vs 27pt · CRUISER 1v1',
          focusNote:
            'Command Line Breaker Cruiser (4× Heavy Railguns: FP/FS Fore + P/S Aft · Spinal Siege RMB · 6× Plasma Battery MMB) vs. Photon Flagship Cruiser in open space. Open with bow Spinal Siege + 2× Fore Railguns, then roll onto Port/Stbd 90° shields while keeping 2× Large Railguns roaring!',
          criteria: {
            lookFor: [
              'Full 2-gun Large LMB firepower stays live across Front, Port, AND Starboard — rolling 90° onto a fresh flank shield never costs you main-battery DPS!',
              'Ship-centered quadrant cones align flush with the 4×90° shield dividers, making broadside angling effortless to read.',
              'Heavy capital drift & turn authority feel massive and deliberate.'
            ],
            redFlags: [
              'Broadside guns drop out unexpectedly when angling near ±45° or ±135°.',
              'Cruiser feels either impossibly sluggish or way too nimble for a 27pt battleship.'
            ],
            metricChecks: [
              { id: 'cruiser_duel_lmb', label: 'Heavy Railguns land >= 300 dmg', metric: 'weaponsDealt.mass_driver.totalDmg', op: '>=', value: 300, optionalIfNull: true },
              { id: 'cruiser_duel_shield', label: 'Break an enemy Cruiser 90° shield', metric: 'counts.shieldBreaks', op: '>=', value: 1 },
              { id: 'cruiser_duel_pace', label: 'Capital duel lasts >= 28s', metric: 'elapsedSec', op: '>=', value: 28 }
            ]
          },
          launch: {
            kind: 'skirmish',
            arena: 'open',
            playerFaction: 'treaty',
            enemyFaction: 'concord',
            playerHull: 'cruiser_mk1',
            playerPreset: 'line_breaker',
            allyFleet: HB.Data.makeFleet(),
            enemyFleet: HB.Data.makeFleet({ cruiser_mk1: 1 }),
            enemyCruiserPreset: 'photon_flagship',
            enemySkill: 'veteran'
          },
          autoTimeoutSec: 56,
          milestones: [
            { id: 'fired', label: 'Fire Fore/Flank Large Railguns, Spinal Siege, and 6× MMB', requiredInAuto: true },
            { id: 'shield_break', label: 'Crack a rival Cruiser 90° shield quadrant', requiredInAuto: true },
            { id: 'armor_strip', label: 'Punch through Cruiser capital armor', requiredInAuto: false }
          ],
          questions: [
            {
              id: 'cruiser_3facing_feel',
              prompt: 'How did the Cruiser’s 3-facing LMB layout (2× Large guns in Front, Port, AND Stbd, 90° Rear blind) feel?',
              options: ['Peak battleship SFB feel!', 'Hard to tell which guns are bearing', 'Felt too strong / no downside']
            },
            {
              id: 'cruiser_turn_weight',
              prompt: 'How did the Cruiser’s turn weight & 90° shield rotation feel?',
              options: ['Weighty & awesome!', 'Slightly too sluggish', 'Too agile for a capital ship']
            }
          ]
        },
        {
          id: 'pt_cruiser_vs_three_frigates',
          title: '1× Cruiser vs. 3× Frigates (27pt vs 27pt Flagship Test)',
          tag: '27pt vs 27pt · TRIANGLE PARITY',
          focusNote:
            'Command Photon Flagship Cruiser (4× Photon Torpedoes · Spinal Siege · 6× Flak MMB) against 3× Aegis Line Frigates in Asteroids. Hold your 90° shields against three coordinated Frigates and use your Port + Stbd + Fore arcs to fight multiple directions at once!',
          criteria: {
            lookFor: [
              'Your 4-gun FP/FS + P/S architecture lets you hammer one Frigate off your bow and another off your broadside as they try to surround you.',
              '6× Flak MMB sweeps Pincer missile volleys across all 360°.',
              'Feels like a true 50/50 27pt vs 27pt fleet showdown (every shield flip & focus kill counts!).'
            ],
            redFlags: [
              '3× Frigates easily camp your 90° stern blind spot with no way to pivot.',
              'OR Cruiser casually deletes all 3 Frigates with >80% hull left.'
            ],
            metricChecks: [
              { id: 'cruiser_3f_dmg', label: 'Sink or cripple >= 1 Frigate (<= 55% hull)', metric: 'fleetEnd.enemyMinHullPct', op: '<=', value: 55 },
              { id: 'cruiser_3f_survive', label: 'Cruiser holds out >= 30s vs 3 Frigates', metric: 'elapsedSec', op: '>=', value: 30 }
            ]
          },
          launch: {
            kind: 'skirmish',
            arena: 'asteroids',
            playerFaction: 'treaty',
            enemyFaction: 'concord',
            playerHull: 'cruiser_mk1',
            playerPreset: 'photon_flagship',
            allyFleet: HB.Data.makeFleet(),
            enemyFleet: HB.Data.makeFleet({ frigate_mk1: 3 }),
            enemyFrigatePreset: 'broadside_brawler',
            enemySkill: 'veteran'
          },
          autoTimeoutSec: 58,
          milestones: [
            { id: 'fired', label: 'Engage multiple Frigates across Front & Flank arcs', requiredInAuto: true },
            { id: 'shield_break', label: 'Break a Frigate 90° shield with Photon Torpedoes', requiredInAuto: true },
            { id: 'kill', label: 'Destroy at least one Frigate', requiredInAuto: false }
          ],
          questions: [
            {
              id: 'cruiser_vs_3frig_parity',
              prompt: 'How did 1× Cruiser (27pt) vs. 3× Frigates (27pt) feel?',
              options: ['Epic, close 50/50 battle!', '3× Frigates overwhelmed me too fast', 'Cruiser felt too strong']
            },
            {
              id: 'cruiser_multi_arc_feel',
              prompt: 'How did managing Front + Port + Stbd arcs against 3 flanking Frigates feel?',
              options: ['Super engaging & readable!', 'Hard to defend my 90° rear', 'Too chaotic']
            }
          ]
        },
        {
          id: 'pt_cruiser_vls_storm_vs_destroyers',
          title: 'Storm Flagship Cruiser (32× VLS) vs. 2× Destroyers',
          tag: '27pt vs 36pt · LAST STAND',
          focusNote:
            'Command Storm Flagship Cruiser (4× Photon Torpedoes · 32× Missile Storm VLS · 6× Plasma Battery MMB) against 2× fast Pincer Hunter Destroyers. You are outnumbered in points — protect your 90° stern blind spot, punish their approach with 32× VLS + Photons, and test Cruiser breakup/survival!',
          criteria: {
            lookFor: [
              '32× Missile Storm VLS + Photon Torpedoes put massive pressure on fast flanking Destroyers.',
              'Destroyers actively try to exploit your 90° Rear blind spot, creating intense positioning stakes.',
              'Chunky bow/stern breakup & per-nozzle thruster damage look dramatic when under heavy fire.'
            ],
            redFlags: [
              'Destroyers delete the Cruiser in <18s before you can even fire a second VLS volley.',
              '6× MMB turrets feel sluggish or fail to cover your 90° stern.'
            ],
            metricChecks: [
              { id: 'cruiser_2d_vls', label: 'Missile Storm VLS deals >= 120 dmg', metric: 'weaponsDealt.macross_swarm.totalDmg', op: '>=', value: 120, optionalIfNull: true },
              { id: 'cruiser_2d_survive', label: 'Cruiser survives >= 24s against 2 Destroyers', metric: 'elapsedSec', op: '>=', value: 24 }
            ]
          },
          launch: {
            kind: 'skirmish',
            arena: 'asteroids',
            playerFaction: 'treaty',
            enemyFaction: 'concord',
            playerHull: 'cruiser_mk1',
            playerPreset: 'macross_carrier',
            allyFleet: HB.Data.makeFleet(),
            enemyFleet: HB.Data.makeFleet({ destroyer_mk1: 2 }),
            enemyDestroyerPreset: 'ghost_sub',
            enemySkill: 'veteran'
          },
          autoTimeoutSec: 54,
          milestones: [
            { id: 'fired', label: 'Unleash 32× Missile Storm VLS & Photon broadsides', requiredInAuto: true },
            { id: 'shield_break', label: 'Crack a Destroyer 90° shield quadrant', requiredInAuto: true },
            { id: 'kill', label: 'Take down one of the Destroyers', requiredInAuto: false }
          ],
          questions: [
            {
              id: 'cruiser_vls_feel',
              prompt: 'How did 32× Missile Storm VLS + Photon Torpedoes + 6× Plasma MMB feel against 2 fast Destroyers?',
              options: ['Spectacular & impactful!', 'Felt outmaneuvered too easily', 'VLS felt too strong']
            },
            {
              id: 'cruiser_stern_blindspot',
              prompt: 'Did defending the Cruiser’s 90° Rear blind spot feel tense and fair?',
              options: ['Yes — great tactical tension!', 'Stern felt too vulnerable', 'Didn’t notice the blind spot']
            }
          ]
        }
      ]
    })
  ];

  const PLAYTEST_SUITES_BY_ID = Object.create(null);
  PLAYTEST_SUITES.forEach((suite) => {
    PLAYTEST_SUITES_BY_ID[suite.shipId] = suite;
    PLAYTEST_SUITES_BY_ID[suite.playlistId] = suite;
    if (suite.shipDefId) PLAYTEST_SUITES_BY_ID[suite.shipDefId] = suite;
  });

  HB.Data.PLAYTEST_SUITES = PLAYTEST_SUITES;
  HB.Data.PLAYTEST_SUITES_BY_ID = PLAYTEST_SUITES_BY_ID;
  // Featured / default playlist (Frigate 4×90° Quadrant Suite) for legacy callers & automated runs
  HB.Data.PLAYTEST_PLAYLIST = PLAYTEST_SUITES[0];
})(window);
