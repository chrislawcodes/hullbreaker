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
    playlistId: 'focus_v0_19_27_weapons_polish_and_flak_aa',
    title: 'Fighter → Frigate: Flak Cannon AA & Weapon Mechanics Pass',
    subtitle: '7 targeted skirmishes testing the new Matte Slate Flak Cannon (62m proximity AOE + radial falloff + capital armor glance), dodgeable 0.68s Railgun windup, Pincer 1-time snap-lock booster-drop, Canister-Crack Shrapnel, and Butterfly Interceptors.',
    updatedFor: 'v0.19.27',
    changesSinceLastRun: 'Flak Cannon AA overhaul (62m proximity/cursor airburst, 100→52% radial ship falloff, 2×5.6 micro-shrapnel glances off capital AR 15–23, 0.45× shields, 26 anti-ordnance, low-glare Matte Slate VFX) · Railgun 0.68s dodgeable windup (0.42s track → 0.26s locked barrel + sabot peel) · Pincer Cruise 2-stage booster-drop & 1-time predictive snap-lock · Shrapnel Canister Crack airburst · Interceptor 4-petal Butterfly Bloom · Autocannon Needle Stitch · Assault Wing-Peel & Thermite Corkscrew · Viridian Plasma & Ion Nebula-Braid Helix.',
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
        title: 'Fighter Dogfight: Canister Shrapnel + Butterfly Interceptors',
        tag: '2pt vs 2pt · FIGHTER MECHANICS',
        focusNote: 'Fly Kestrel Fighter (Shrapnel Cannon "Canister Crack" + Interceptor Missiles 4-petal Butterfly Bloom) with 1 wingman vs. 2 enemy Fighters (Needle Stitch Autocannon + Wing-Peel Assault Rockets). Tests the new close-range canister airburst & butterfly seeker arcs.',
        criteria: {
          lookFor: [
            'Shrapnel Cannon fires a single canister that cracks open ~35px off the nose (2 tumbling shell halves + 5 spinning cooling steel shards across ±13°, cooling to dark slag at 340m).',
            'Interceptor Missiles burst outward in a crisp 4-petal Valkyrie butterfly bloom with clean contrails (zero heavy smoke) before whipping onto weaving Fighters.',
            'Enemy Needle Stitch Autocannon and Wing-Peel Assault Rockets read clearly in motion without visual clutter.'
          ],
          redFlags: [
            'Shrapnel Canister Crack feels awkward to judge at 340m max range, or misses point-blank targets before cracking.',
            'Butterfly Interceptors either feel unavoidable (too oppressive) or overshoot agile targets.'
          ],
          metricChecks: [
            { id: 'shrapnel_lands', label: 'Player Shrapnel Cannon lands >= 40 dmg', metric: 'weaponsDealt.shrapnel_cone.totalDmg', op: '>=', value: 40, optionalIfNull: true },
            { id: 'interceptors_land', label: 'Player Butterfly Interceptors land >= 30 dmg', metric: 'weaponsDealt.swarm_missile.totalDmg', op: '>=', value: 30, optionalIfNull: true },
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
          { id: 'fired', label: 'Fire Canister Shrapnel & Butterfly Interceptors', requiredInAuto: true },
          { id: 'hit', label: 'Land hits on enemy Fighters', requiredInAuto: true },
          { id: 'kill', label: 'Score a dogfight kill', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'shrapnel_crack_feel',
            prompt: 'How did the Shrapnel Cannon "Canister Crack" midair split & 340m range feel in a dogfight?',
            options: ['Punchy & clear', 'Hard to judge range/spread', 'Felt too weak / too strong']
          },
          {
            id: 'butterfly_feel',
            prompt: 'How did the 4-petal Butterfly Interceptor launch & contrails look and perform?',
            options: ['Crisp & awesome', 'Too oppressive / auto-win', 'Missiles missed too often']
          }
        ]
      },
      {
        id: 'pt_fighters_vs_ciws_corvette',
        title: '3× Fighters vs. Flak Corvette (Dodge Flak, Rail & Pincer)',
        tag: '3pt vs 3pt · FIGHTER vs FLAK',
        focusNote: 'Fly Kestrel Fighter (Needle Stitch Autocannon + Wing-Peel Assault Rockets) with 2 wingmen vs. Escort Picket Corvette (0.68s Railgun + Pincer Booster-Drop + Matte Slate Flak Cannon). Tests dodging the new Railgun lock telegraph, Pincer 1-time snap-lock, and 62m Flak AOE.',
        criteria: {
          lookFor: [
            'Enemy Corvette Flak Cannon pops moody, low-glare Matte Slate airbursts around diving Fighters (62m AOE with radial falloff) — dangerous when you fly straight, survivable when banking out of burst centers.',
            'Corvette LMB Railgun shows a clear 0.68s windup (0.42s track → 0.26s locked barrel + muzzle star-glint) so you can bank out of its firing lane before discharge.',
            'Enemy Pincer Cruise Missiles drop boosters mid-flight and take a 1-time predictive snap-lock — jinking perpendicular breaks their terminal dash cleanly.'
          ],
          redFlags: [
            'Flak Cannon 62m AOE insta-deletes Fighters with zero counterplay, OR feels too dim/hard to notice.',
            'Railgun windup or Pincer snap-lock still hits banking Fighters unfairly.'
          ],
          metricChecks: [
            { id: 'corvette_pressured', label: 'Fighters strip Corvette shields or bring hull <= 65%', metric: 'fleetEnd.enemyMinHullPct', op: '<=', value: 65 },
            { id: 'fighter_survives_open', label: 'Fight lasts >= 16s (not an instant deletion)', metric: 'elapsedSec', op: '>=', value: 16 },
            { id: 'pincer_dodgeable_f', label: 'Enemy Pincer Cruise hit rate stays <= 35%', metric: 'ordnance.enemyPincerHitPct', op: '<=', value: 35, optionalIfNull: true }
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
          { id: 'fired', label: 'Engage the Flak Corvette with Autocannon & Wing-Peel Rockets', requiredInAuto: true },
          { id: 'hit', label: 'Land hits on the enemy Corvette', requiredInAuto: true },
          { id: 'shield_break', label: 'Crack a Corvette shield quadrant', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'fighter_vs_flak_threat',
            prompt: 'How did flying into the Corvette’s new Matte Slate Flak Cannon (62m AOE + radial falloff) feel?',
            options: ['Tense & fair AA threat', 'Too weak / barely felt', 'AOE shredded Fighters too fast']
          },
          {
            id: 'rail_pincer_dodge',
            prompt: 'Could you read & dodge the Corvette’s 0.68s Railgun lock and Pincer Booster-Drop snap-lock?',
            options: ['Clear & dodgeable', 'Telegraphs hard to read', 'Still hit too reliably']
          }
        ]
      },
      {
        id: 'pt_bombers_ion_vs_pincer_frigate',
        title: '4× Bombers (Ion Helix + Thermite Corkscrew) vs. Pincer Frigate',
        tag: '8pt vs 9pt · ION, THERMITE & PINCER',
        focusNote: 'Fly Ion Disruptor Bomber (Nebula-Braid Ion Helix) leading 3 Thermite Corkscrew wingmen vs. Aegis Line Frigate (0.68s Railguns + Pincer Booster-Drop + Viridian Plasma Battery). Tests Ion hull electricity, Thermite corkscrew arcs, and breaking Pincer Stage-2 snap-lock.',
        criteria: {
          lookFor: [
            'Ion Beam renders as a fuzzy electric-violet nebula-braid helix with smooth crawling hull arcs on exposed hull, frying Frigate mounts through shields with clear FRIED! callouts.',
            'Wingmen Thermite Assault Rockets peel out in wide-to-tight corkscrew funnels through dark charcoal soot coils.',
            'Enemy Pincer Cruise Missiles drop tumbling canisters at wide pincer elbows and dash on a 1-time predictive lock — jinking perpendicular dodges the ramjet spear cleanly.'
          ],
          redFlags: [
            'Pincer Cruise Booster-Drop still U-turns onto your Bomber tail after jinking.',
            'Ion Helix or Thermite Corkscrew trails obscure the Frigate’s shield/hull readability.'
          ],
          metricChecks: [
            { id: 'pincer_dodgeable', label: 'Enemy Pincer Cruise hit rate on Bombers <= 30%', metric: 'ordnance.enemyPincerHitPct', op: '<=', value: 30, optionalIfNull: true },
            { id: 'ion_contributed', label: 'Player Ion Beam deals shield/hull pressure', metric: 'weaponsDealt.siphon_tether.totalDmg', op: '>=', value: 15, optionalIfNull: true },
            { id: 'ion_fries', label: 'Ion Beam fries at least 1 Frigate mount', metric: 'specials.ionMountsDisabled', op: '>=', value: 1 },
            { id: 'frigate_damaged', label: 'Frigate loses shields or >=15% hull', metric: 'fleetEnd.enemyMinHullPct', op: '<=', value: 85 }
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
          { id: 'fired', label: 'Engage with Ion Helix & Nose Gun', requiredInAuto: true },
          { id: 'hit', label: 'Pressure the Frigate with Ion & Thermite wingmen', requiredInAuto: true },
          { id: 'shield_break', label: 'Break a Frigate shield quadrant', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'pincer_snap_dodge',
            prompt: 'How did dodging the new 2-stage Booster-Drop Pincer Missiles (1-time snap-lock) feel?',
            options: ['Awesome & dodgeable', 'Still hits too reliably', 'Too easy to ignore']
          },
          {
            id: 'ion_thermite_visuals',
            prompt: 'How did the Ion Nebula-Braid Helix + crawling hull arcs and Thermite Corkscrews look & feel?',
            options: ['Look & feel great', 'Ion impact felt subtle', 'A bit busy visually']
          }
        ]
      },
      {
        id: 'pt_corvette_screen_vs_fighters',
        title: 'Corvette Flak Cannon AA Screen vs. 3× Fighters (Corvette Seat)',
        tag: '3pt vs 3pt · FLAK AA SCREEN',
        focusNote: 'Flipped seat from #2! Fly Escort Picket Corvette (0.68s Railgun + Pincer Booster-Drop + Matte Slate Flak Cannon MMB) vs. 3 Fighters. Lead Fighters manually with MMB and test how the new 62m proximity/cursor airburst + radial falloff feels against fast, weaving craft.',
        criteria: {
          lookFor: [
            'Placing your cursor near weaving Fighters pops Matte Slate Flak bursts (62m AOE with 100→52% radial falloff) — forgiving enough to catch dodging craft while rewarding centered leads.',
            'Matte Slate flak puffs stay moody, low-glare, and non-additive so you never lose sight of Fighters or incoming rockets.',
            'Proximity flak also swats incoming Fighter Assault Rockets & Butterfly Interceptors out of the air with FLAK PD rings.'
          ],
          redFlags: [
            'Flak Cannon proximity AOE feels too small/weak to stop 3 Fighters, OR feels way too easy/instant.',
            'Matte Slate flak bursts are too dark to read against space, OR too bright under sustained fire.'
          ],
          metricChecks: [
            { id: 'ciws_primary_work', label: 'Manual Flak Cannon (MMB) lands >= 60 dmg on Fighters', metric: 'weaponsDealt.heavy_rotary.totalDmg', op: '>=', value: 60 },
            { id: 'fighter_pressure', label: 'At least 1 Fighter killed or damaged below 60% hull', metric: 'fleetEnd.enemyMinHullPct', op: '<=', value: 60 },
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
          { id: 'fired', label: 'Sweep Fighters manually with MMB Flak Cannon', requiredInAuto: true },
          { id: 'hit', label: 'Catch hostile Fighters in Flak airbursts', requiredInAuto: true },
          { id: 'kill', label: 'Destroy at least one Fighter', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'flak_vs_fighters_feel',
            prompt: 'How did the new 62m proximity AOE + radial falloff Flak Cannon feel against weaving Fighters?',
            options: ['Crisp & rewarding AA', 'Still too hard to hit / too weak', 'Too strong / melted Fighters']
          },
          {
            id: 'matte_slate_readability',
            prompt: 'How did the Matte Slate Flak visuals & brightness read in live combat?',
            options: ['Grounded & just right', 'Still a bit too bright', 'Too dark / subtle']
          }
        ]
      },
      {
        id: 'pt_corvette_duel_plasma_vs_rail',
        title: 'Corvette 1v1: Viridian Plasma vs. Railgun Windup + Flak Cannon',
        tag: 'CORVETTE · RAIL WINDUP & FLAK',
        focusNote: 'Fly Ion Duelist (Viridian Plasma Cannon + Ion Helix + Plasma Battery MMB) vs. Escort Picket (0.68s Railgun + Pincer Booster-Drop + Flak Cannon MMB). Tests dodging enemy Railgun lock corridors and verifies Flak Cannon stays weak against warship shields/armor.',
        criteria: {
          lookFor: [
            'Enemy Corvette’s 0.68s Railgun telegraph (narrowing danger corridor + star-glint + 0.26s locked barrel) lets you juke shots if you read the windup.',
            'Enemy Flak Cannon (0.45× shields, 2×5.6 micro-shrapnel) no longer out-trades your Viridian Plasma Battery in a Corvette duel.',
            'Viridian Emerald volatile plasma globules & soft backlit splatters read cleanly on both shields and hull.'
          ],
          redFlags: [
            'Enemy Flak Cannon still dominates bare Corvette hull damage (>55% share) despite the DPS cut & radial falloff.',
            'Railgun 0.68s windup feels too easy to dodge (never threatens you) or unreadable.'
          ],
          metricChecks: [
            { id: 'no_instant_delete', label: 'Corvette 1v1 lasts >= 12s (not a 5s burst delete)', metric: 'elapsedSec', op: '>=', value: 12 },
            { id: 'plasma_cannon_lands', label: 'Plasma Cannon lands solid hits on rival Corvette', metric: 'weaponsDealt.plasma_bolt.totalDmg', op: '>=', value: 50 },
            { id: 'enemy_ciws_not_dominant', label: 'Enemy Flak Cannon accounts for <= 55% of hull damage taken', metric: 'derived.enemyRotaryHullSharePct', op: '<=', value: 55, optionalIfNull: true }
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
          { id: 'fired', label: 'Fire Viridian Plasma Cannon, Ion Helix & Plasma Battery', requiredInAuto: true },
          { id: 'shield_break', label: 'Strip enemy Corvette shields', requiredInAuto: true },
          { id: 'kill', label: 'Destroy the rival Corvette', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'rail_windup_vs_corv',
            prompt: 'How did fighting against the 0.68s dodgeable Railgun windup & Pincer snap-lock feel?',
            options: ['Tense & readable', 'Too easy to dodge / weak', 'Hard to read in close fight']
          },
          {
            id: 'corv_flak_vs_plasma',
            prompt: 'How did Plasma Battery vs. the new Flak Cannon feel in a Corvette 1v1?',
            options: ['Plasma clearly better vs warships', 'Flak still shredded my hull too fast', 'About even']
          }
        ]
      },
      {
        id: 'pt_frigate_manual_pd_vs_bombers',
        title: 'Flak Frigate (AA Curtain) vs. 3× Thermite Corkscrew Bombers',
        tag: '9pt vs 6pt · FLAK PD CURTAIN',
        focusNote: 'Fly Ironclad Escort Frigate (0.68s Railguns + Ion Helix + Matte Slate Flak Cannon MMB) vs. 3 Thermite Corkscrew Bombers. Paint a Matte Slate flak curtain across incoming corkscrew rocket salvos and watch 62m full-radius anti-ordnance bursts clear entire packs.',
        criteria: {
          lookFor: [
            'Sweeping MMB Flak Cannon across incoming Thermite corkscrew salvos detonates clustered rockets with crisp FLAK PD pops (26 full-radius anti-ordnance damage).',
            'Sustained dual-turret Matte Slate flak stays moody, low-glare, and readable — zero whiteout over the battlefield.',
            'LMB 0.68s Sabot-Peel Railguns feel weighty and rewarding when catching committing Bombers.'
          ],
          redFlags: [
            'Flak Cannon 62m AOE either misses fast corkscrew rockets or completely trivializes 3 Bombers with zero effort.',
            'Rapid dual-turret Flak audio or VFX feels repetitive, muddy, or overly bright.'
          ],
          metricChecks: [
            { id: 'player_pd_kills', label: 'Player Flak intercepts >= 3 incoming Thermite rockets', metric: 'ordnance.playerMissilesShotDown', op: '>=', value: 3, optionalIfNull: true },
            { id: 'bomber_pressure', label: 'At least 1 Bomber destroyed or brought <= 55% hull', metric: 'fleetEnd.enemyMinHullPct', op: '<=', value: 55 },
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
          { id: 'fired', label: 'Lay down an MMB Flak curtain against incoming Thermite salvos', requiredInAuto: true },
          { id: 'hit', label: 'Catch attacking Bombers in Flak bursts or Railgun fire', requiredInAuto: true },
          { id: 'kill', label: 'Shoot down a Thermite Bomber', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'flak_pd_salvo_feel',
            prompt: 'How did sweeping incoming Thermite corkscrew salvos with the new 62m Flak Cannon feel?',
            options: ['Super satisfying PD!', 'Still too hard to intercept', 'Too easy / trivialized Bombers']
          },
          {
            id: 'flak_audio_visual_sustain',
            prompt: 'How did sustained dual-turret Matte Slate Flak look & sound over a full capacitor bar?',
            options: ['Gritty & balanced', 'Audio/visuals felt too busy', 'Too subtle / quiet']
          }
        ]
      },
      {
        id: 'pt_frigate_mmb_plasma_vs_ciws',
        title: 'Frigate 1v1: Capital Armor Glance (Plasma MMB vs. Flak MMB)',
        tag: 'FRIGATE · CAPITAL FLAK GLANCE',
        focusNote: 'Fly Aegis Line (0.68s Sabot Railguns + Pincer Booster-Drop + Viridian Plasma Battery MMB) vs. Ironclad Escort (Railguns + Ion Helix + Flak Cannon MMB). Verifies Flak Cannon glances off Frigate armor (AR 15) and barely chips exposed hull, while you test firing the new Railgun & Pincer Cruise.',
        criteria: {
          lookFor: [
            'Enemy Flak Cannon barely scratches your shields (0.45×) and visibly GLANCES off intact Frigate armor (AR 15) with sideways sparks — strictly a PD weapon, never out-dueling Plasma Battery.',
            'Even on exposed bare Frigate hull, enemy Flak Cannon (cut DPS + radial falloff) stays well under 35–45% of hull damage taken.',
            'Firing your own 0.68s Sabot-Peel Railguns (tumble petals + Mach rings + molten spall) and Pincer Booster-Drop salvos feels punchy and cinematic.'
          ],
          redFlags: [
            'Enemy Flak Cannon still shreds bare Frigate hull fast enough to rival main guns or Plasma Battery.',
            'Your own 0.68s Railgun windup feels sluggish or frustrating to land on a moving Frigate.'
          ],
          metricChecks: [
            { id: 'plasma_bat_output', label: 'Player Plasma Battery deals >= 150 total shield/hull dmg', metric: 'weaponsDealt.plasma_battery.totalDmg', op: '>=', value: 150 },
            { id: 'ciws_hull_share', label: 'Enemy Flak Cannon stays <= 45% of hull damage taken', metric: 'derived.enemyRotaryHullSharePct', op: '<=', value: 45, optionalIfNull: true },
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
          { id: 'shield_break', label: 'Break a Frigate shield quadrant with Viridian Plasma & Pincer', requiredInAuto: true },
          { id: 'armor_strip', label: 'Crack enemy Frigate armor with Sabot-Peel Railguns', requiredInAuto: true },
          { id: 'mount_offline', label: 'Disable an enemy turret', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'flak_vs_capital_feel',
            prompt: 'Did enemy Flak Cannon feel properly weak against your Frigate shields, intact armor (GLANCE), and bare hull?',
            options: ['Yes — clearly a PD weapon', 'Still dealt too much bare-hull dmg', 'Felt completely unnoticeable']
          },
          {
            id: 'rail_pincer_fire_feel',
            prompt: 'How did firing the 0.68s Sabot-Peel Railguns and 2-stage Booster-Drop Pincer Missiles feel?',
            options: ['Punchy & cinematic!', 'Railgun 0.68s windup felt slow', 'Pincer snap-lock missed too much']
          }
        ]
      }
    ]
  };
})(window);
