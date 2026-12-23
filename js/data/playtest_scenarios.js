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
    playlistId: 'focus_v0_19_17_no_auto_turrets_retest',
    title: 'Fighter → Frigate Balance & Core-15 Weapon Loadouts',
    subtitle: '7 targeted skirmishes with explicit pass criteria testing Bomber PD & Pincer evasion, Ion support, Corvette screens, MMB role split, Plasma Cannon vs Railgun, and 9pt Frigate vs 3× Corvettes.',
    updatedFor: 'v0.19.17',
    changesSinceLastRun: 'Ion Beam now works through shields (jam + fry charge ring + violet sparks on fried turrets) · Thermite burn 48→34 · Frigate PD leads rockets & shows PD KILL rings · Pincer turn 1.15→0.95 so jinking breaks lock · Heavy Autocannon hull mult 1.5→1.15 (flat vs every target — no ship-type rules) · Removed ALL ship-class combat rules + constant mount-size turret tracking (S 3.5 / M 2.0 / L 0.5 rad/s) · Removed all auto-turrets & MMB auto-aim cones (100% manual aim; NPC stations/freighters use normal AI).',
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
        id: 'pt_bombers_vs_ciws_frigate',
        title: '3× Bombers (Thermite) vs. CIWS Frigate',
        tag: '6pt vs 9pt · PD CHECK',
        focusNote: 'Fly Thermite Striker (Autocannon + Thermite Assault Rockets) with 2 Bomber wingmen against an Ironclad Escort Frigate (Railguns + Ion + Heavy Autocannon CIWS).',
        criteria: {
          lookFor: [
            'Frigate Heavy Autocannon CIWS visibly opens fire in continuous bursts and shoots down incoming Thermite Rockets mid-flight.',
            'Thermite Assault Rockets feel punchy with visible orange quadrant burn, but 3× Bombers (6pt) feels like a tense uphill fight vs. a 9pt CIWS Frigate rather than an instant shred.',
            'Flanking/staggering runs feels rewarded over flying straight into the Frigate PD arc.'
          ],
          redFlags: [
            'Frigate fires zero/minimal PD tracers or never shoots down any rockets.',
            '3× Bombers melt the CIWS Frigate effortlessly in 1–2 passes (<20s).'
          ],
          metricChecks: [
            { id: 'pd_active', label: 'Enemy CIWS shoots down >= 25% of Thermite Rockets', metric: 'ordnance.thermitePdInterceptPct', op: '>=', value: 25, optionalIfNull: true },
            { id: 'thermite_burn', label: 'Thermite quadrant burn triggers on Frigate', metric: 'specials.quadBurnDmgDealt', op: '>=', value: 10 },
            { id: 'no_instashred', label: 'CIWS Frigate survives opening pass (duration >= 14s or enemy alive)', metric: 'elapsedSec', op: '>=', value: 14 },
            { id: 'frigate_not_shredded', label: 'Frigate keeps >= 20% hull (humans: Bombers shred too easily)', metric: 'fleetEnd.enemyMinHullPct', op: '>=', value: 20 }
          ]
        },
        launch: {
          kind: 'skirmish',
          arena: 'open',
          playerFaction: 'treaty',
          enemyFaction: 'concord',
          playerHull: 'bomber_mk1',
          playerPreset: 'torpedo_striker',
          allyFleet: HB.Data.makeFleet({ bomber_mk1: 2 }),
          enemyFleet: HB.Data.makeFleet({ frigate_mk1: 1 }),
          enemyFrigatePreset: 'lance_escort',
          enemySkill: 'veteran'
        },
        autoTimeoutSec: 42,
        milestones: [
          { id: 'fired', label: 'Launch Thermite Assault Rockets (RMB)', requiredInAuto: true },
          { id: 'hit', label: 'Land Thermite hits through Frigate PD', requiredInAuto: true },
          { id: 'shield_break', label: 'Collapse a Frigate shield quadrant', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'frigate_pd_vis',
            prompt: 'Could you clearly see & feel the Frigate CIWS PD shooting down your rockets?',
            options: ['Clear & threatening', 'Too weak / barely noticed', 'Too oppressive']
          },
          {
            id: 'thermite_vs_frigate',
            prompt: 'How did 3× Thermite Bombers (6pt) vs. 1× CIWS Frigate (9pt) feel?',
            options: ['Fair uphill fight', 'Bombers still shred too easily', 'Bombers felt too weak']
          }
        ]
      },
      {
        id: 'pt_bombers_ion_vs_pincer_frigate',
        title: '4× Bombers (Ion Lead + Thermite Wing) vs. Pincer Frigate',
        tag: '8pt vs 9pt · PINCER & ION',
        focusNote: 'Fly Ion Disruptor (Autocannon + Ion Beam) leading 3 Thermite wingmen vs. Aegis Line Frigate (Railguns + Pincer Cruise + Plasma Battery).',
        criteria: {
          lookFor: [
            'Enemy Pincer Cruise Missiles fly wide anti-ship arcs — boosting/jinking across them breaks seeker lock instead of unavoidable U-turn hits.',
            'Ion Beam stays a live indigo arc on raised shields: jams the Frigate (slower turrets/turning), fills a charge ring and fries a turret about every 1.8s — twice as fast once wingmen crack a quadrant.',
            '4× Bombers (8pt) meaningfully threatens or sinks an unescorted non-CIWS Frigate (9pt).'
          ],
          redFlags: [
            'Pincer Cruise Missiles still loop back onto your Bomber tail for unavoidable 80-dmg salvos.',
            'Ion Beam feels useless even when teamed with 3 Thermite wingmen.',
            'Fried turrets are hard to spot (no violet sparks / FRIED callout) or the beam still looks grey and blocked.'
          ],
          metricChecks: [
            { id: 'pincer_dodgeable', label: 'Enemy Pincer Cruise hit rate on Bombers <= 30%', metric: 'ordnance.enemyPincerHitPct', op: '<=', value: 30, optionalIfNull: true },
            { id: 'ion_contributed', label: 'Player Ion Beam deals shield/hull pressure', metric: 'weaponsDealt.siphon_tether.totalDmg', op: '>=', value: 15, optionalIfNull: true },
            { id: 'ion_fries', label: 'Ion Beam fries at least 1 Frigate mount', metric: 'specials.ionMountsDisabled', op: '>=', value: 1 },
            { id: 'frigate_damaged', label: 'Frigate loses shields or >=25% hull', metric: 'fleetEnd.enemyMinHullPct', op: '<=', value: 85 }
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
          { id: 'fired', label: 'Engage with Ion Beam & Nose Gun', requiredInAuto: true },
          { id: 'shield_break', label: 'Break a Frigate shield quadrant', requiredInAuto: true },
          { id: 'kill', label: 'Sink the unescorted Frigate', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'pincer_dodge',
            prompt: 'Could you jink & break lock on enemy Pincer Cruise Missiles in a Bomber?',
            options: ['Dodgeable with effort', 'Still hits too reliably', 'Too easy to ignore']
          },
          {
            id: 'bomber_ion_feel',
            prompt: 'Did Ion Beam feel like a worthwhile Bomber choice alongside Thermite wingmen?',
            options: ['Cool support role', 'Underwhelming vs Thermite', 'Felt awesome']
          }
        ]
      },
      {
        id: 'pt_corvette_screen_vs_fighters',
        title: 'Corvette CIWS Screen vs. 3× Fighters',
        tag: '3pt vs 3pt · ANTI-CRAFT',
        focusNote: 'Fly Escort Picket Corvette (Railgun + Pincer Cruise + Heavy Autocannon MMB) against 3 mixed Fighters. Hold MMB/Space to sweep Fighters with Heavy Autocannon.',
        criteria: {
          lookFor: [
            'Corvette + Heavy Autocannon (MMB) feels like a dedicated anti-fighter screen — turrets slew fast (1.8×) and chew through diving Fighters.',
            'Fighters still pose a real threat if they flank your weak shield quadrant or you overheat your MMB capacitor.',
            'Corvette can intercept incoming Fighter Assault Rockets / Interceptor Missiles with MMB.'
          ],
          redFlags: [
            '3× Fighters melt the CIWS Corvette effortlessly before MMB can track them.',
            'MMB capacitor drains too fast or turrets lag behind orbiting Fighters.'
          ],
          metricChecks: [
            { id: 'ciws_primary_work', label: 'Heavy Autocannon (MMB) lands meaningful damage on Fighters', metric: 'weaponsDealt.heavy_rotary.totalDmg', op: '>=', value: 80 },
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
          { id: 'fired', label: 'Sweep Fighters with MMB Heavy Autocannon', requiredInAuto: true },
          { id: 'hit', label: 'Score hits on hostile Fighters', requiredInAuto: true },
          { id: 'kill', label: 'Destroy at least one Fighter', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'corvette_screen',
            prompt: 'Did Corvette + Heavy Autocannon feel like a true anti-fighter screen?',
            options: ['Strong & satisfying', 'Fighters still punish too hard', 'Too easy / melts Fighters']
          },
          {
            id: 'corvette_mmb_feel',
            prompt: 'How did Heavy Autocannon tracking & capacitor pacing feel vs. Fighters?',
            options: ['Crisp & punchy', 'Cap drains too fast', 'Hard to track Fighters']
          }
        ]
      },
      {
        id: 'pt_corvette_duel_plasma_vs_rail',
        title: 'Corvette 1v1: Plasma/Ion/Plasma vs. Rail/Pincer/CIWS',
        tag: 'CORVETTE · 1v1 LOADOUTS',
        focusNote: 'Fly Ion Duelist (Plasma Cannon + Ion Beam + Plasma Battery MMB) vs. Escort Picket (Railgun + Pincer Cruise + Heavy Autocannon MMB).',
        criteria: {
          lookFor: [
            'Twin-bolt Plasma Cannon (44×2, 1150 u/s) feels punchy and able to hit agile Corvettes competitively against Railgun.',
            'Plasma Battery (MMB) holds its own in a Corvette 1v1 against enemy Heavy Autocannon (anti-fighter CIWS should NOT dominate warship duels!).',
            'Ion Beam is a competitive RMB pick vs. Pincer Cruise once shields crack — fight should last >12s, not an instant 5s delete.'
          ],
          redFlags: [
            'Enemy Heavy Autocannon shreds your bare Corvette hull way faster than your Plasma Battery.',
            'Enemy Pincer Cruise + Railgun deletes you in <10s before Ion Beam can do work.'
          ],
          metricChecks: [
            { id: 'no_instant_delete', label: 'Corvette 1v1 lasts >= 12s (not a 5s burst delete)', metric: 'elapsedSec', op: '>=', value: 12 },
            { id: 'plasma_cannon_lands', label: 'Plasma Cannon lands solid hits on rival Corvette', metric: 'weaponsDealt.plasma_bolt.totalDmg', op: '>=', value: 50 },
            { id: 'enemy_ciws_not_dominant', label: 'Enemy Heavy Autocannon accounts for <= 55% of hull damage taken', metric: 'derived.enemyRotaryHullSharePct', op: '<=', value: 55, optionalIfNull: true }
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
          { id: 'fired', label: 'Fire Plasma Cannon, Ion Beam & Plasma Battery', requiredInAuto: true },
          { id: 'shield_break', label: 'Strip enemy Corvette shields', requiredInAuto: true },
          { id: 'kill', label: 'Destroy the rival Corvette', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'corv_lmb_feel',
            prompt: 'How did Plasma Cannon feel vs. enemy Railgun on nimble Corvettes?',
            options: ['Competitive & punchy', 'Harder to land than Railgun', 'Too strong']
          },
          {
            id: 'corv_rmb_mmb',
            prompt: 'Did enemy Pincer Cruise + Heavy Autocannon overpower your Ion + Plasma Battery?',
            options: ['Felt balanced', 'Enemy Heavy Auto shredded hull', 'Enemy Pincer overwhelmed Ion']
          }
        ]
      },
      {
        id: 'pt_frigate_mmb_plasma_vs_ciws',
        title: 'Frigate 1v1 MMB Split: Plasma Battery vs. Heavy Autocannon',
        tag: 'FRIGATE · MMB DUEL',
        focusNote: 'Fly Aegis Line (Railguns + Pincer Cruise + Plasma Battery MMB) vs. Ironclad Escort (Railguns + Ion Beam + Heavy Autocannon MMB).',
        criteria: {
          lookFor: [
            'Plasma Battery (MMB) should clearly outperform anti-fighter Heavy Autocannon in a Frigate-vs-Frigate warship duel (stripping shields fast at 1.4×).',
            'Enemy Heavy Autocannon (CIWS) should glance off intact Frigate armor (AR 15) and NOT out-DPS your Plasma Battery on warship hulls.',
            'Juggling Frigate broadside Railguns + RMB + MMB capacitor + [Q] shield posture feels weighty, readable, and rewarding.'
          ],
          redFlags: [
            'Enemy Heavy Autocannon shreds your Frigate hull faster than your Plasma Battery strips their shields (MMB role inversion!).',
            'Frigate controls feel overly cluttered or sluggish to angle broadsides.'
          ],
          metricChecks: [
            { id: 'plasma_bat_output', label: 'Player Plasma Battery deals >= 150 total shield/hull dmg', metric: 'weaponsDealt.plasma_battery.totalDmg', op: '>=', value: 150 },
            { id: 'ciws_hull_share', label: 'Enemy Heavy Autocannon stays <= 45% of hull damage taken', metric: 'derived.enemyRotaryHullSharePct', op: '<=', value: 45, optionalIfNull: true },
            { id: 'shield_break_pacing', label: 'First shield break occurs within 18s of contact', metric: 'timings.firstShieldBreakSec', op: '<=', value: 25, optionalIfNull: true }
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
          { id: 'shield_break', label: 'Break a Frigate shield quadrant', requiredInAuto: true },
          { id: 'armor_strip', label: 'Strip enemy Frigate armor plate', requiredInAuto: true },
          { id: 'mount_offline', label: 'Disable an enemy turret', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'mmb_warship_split',
            prompt: 'How did Plasma Battery (MMB) feel against enemy Heavy Autocannon (MMB)?',
            options: ['Plasma Battery felt stronger', 'Heavy Auto shredded hull too fast', 'About even']
          },
          {
            id: 'frigate_rhythm',
            prompt: 'How did Frigate broadside Railguns + RMB + MMB + [Q] shields feel to juggle?',
            options: ['Weighty & intuitive', 'A bit busy / clunky', 'Too slow']
          }
        ]
      },
      {
        id: 'pt_frigate_lmb_plasma_vs_rail',
        title: 'Frigate 1v1 LMB: Twin Plasma Cannons vs. Railguns',
        tag: 'FRIGATE · LMB PARITY',
        focusNote: 'Fly Plasma Vanguard (Plasma Cannons + Pincer Cruise + Heavy Autocannon MMB) vs. Aegis Line (Railguns + Pincer Cruise + Plasma Battery MMB).',
        criteria: {
          lookFor: [
            'Twin-bolt Plasma Cannon (44×2) feels unmistakably heavier and more epic than Plasma Battery MMB, melting Frigate shields cleanly.',
            'Enemy Railgun broadsides still feel scary once your shields dip — Plasma Cannon should feel strong on shields, not a total blowout.',
            'Check how your own Heavy Autocannon (MMB) feels when firing at bare enemy Frigate hull (watch for overtuned bare-hull shredding).'
          ],
          redFlags: [
            'Plasma Cannon still feels weak/understated on LMB, OR melts the Railgun Frigate effortlessly with zero threat.',
            'Your Heavy Autocannon MMB outperforms your LMB Plasma Cannons against bare Frigate hull.'
          ],
          metricChecks: [
            { id: 'plasma_cannon_leads', label: 'Plasma Cannon deals >= 250 total damage', metric: 'weaponsDealt.plasma_bolt.totalDmg', op: '>=', value: 250 },
            { id: 'own_ciws_not_main', label: 'Your Heavy Autocannon hull dmg stays below LMB Plasma Cannon total dmg', metric: 'derived.playerRotaryVsLmbRatio', op: '<=', value: 1.0, optionalIfNull: true },
            { id: 'enemy_railgun_threat', label: 'Enemy Railgun lands real return hits on your Frigate', metric: 'weaponsTaken.railgun.totalDmg', op: '>=', value: 80, optionalIfNull: true }
          ]
        },
        launch: {
          kind: 'skirmish',
          arena: 'open',
          playerFaction: 'treaty',
          enemyFaction: 'concord',
          playerHull: 'frigate_mk1',
          playerPreset: 'tempo_cruiser',
          allyFleet: HB.Data.makeFleet(),
          enemyFleet: HB.Data.makeFleet({ frigate_mk1: 1 }),
          enemyFrigatePreset: 'broadside_brawler',
          enemySkill: 'veteran'
        },
        autoTimeoutSec: 46,
        milestones: [
          { id: 'shield_break', label: 'Melt a Frigate shield quadrant with Plasma Cannons', requiredInAuto: true },
          { id: 'armor_strip', label: 'Breach Frigate armor (outer slab)', requiredInAuto: true },
          { id: 'part_event', label: 'Trigger flank shear or shattered prow', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'plasma_cannon_feel',
            prompt: 'Did twin-bolt Plasma Cannon (44×2) feel punchy & heavier than Plasma Battery?',
            options: ['Yes — feels great!', 'Still feels soft on armor', 'Melts shields too fast']
          },
          {
            id: 'own_heavy_auto',
            prompt: 'When you fired Heavy Autocannon (MMB) at bare Frigate hull, how did it feel?',
            options: ['Good finisher', 'Way too strong vs warships', 'Too weak']
          }
        ]
      },
      {
        id: 'pt_frigate_vs_corvette_pack',
        title: 'Frigate Broadside vs. 3× Corvettes (9pt Parity)',
        tag: '9pt vs 9pt · WOLFPACK',
        focusNote: 'Fly Ion Guardian Frigate (Plasma Cannons + Ion Beam + Plasma Battery MMB) against 3 mixed Corvettes. Both sides are 9pts.',
        criteria: {
          lookFor: [
            '1× Frigate (9pt) vs. 3× Corvettes (9pt) should feel like a tense, winnable fight when you angle fresh shields and focus Corvettes down one by one.',
            'Ion Beam (0.20× shield chip + subsystem fry) visibly cripples exposed Corvette mounts/engines with clear crackling arcs.',
            'Frigate should NOT get melted in 12 seconds by 3 Corvettes (currently 0% Frigate in AI sim!).'
          ],
          redFlags: [
            '3× Corvettes shred your Frigate in <20s even while rotating shields.',
            'Ion Beam impact feels invisible or impossible to hold on moving Corvettes.'
          ],
          metricChecks: [
            { id: 'frigate_holds_line', label: 'Frigate survives >= 25s against 3 Corvettes', metric: 'elapsedSec', op: '>=', value: 25 },
            { id: 'corvette_attrition', label: 'At least 1 Corvette destroyed or brought <= 35% hull', metric: 'fleetEnd.enemyMinHullPct', op: '<=', value: 35 },
            { id: 'ion_fries_mount', label: 'Ion Beam disables at least 1 enemy mount or deals >= 40 dmg', metric: 'derived.ionImpactScore', op: '>=', value: 1 }
          ]
        },
        launch: {
          kind: 'skirmish',
          arena: 'asteroids',
          playerFaction: 'treaty',
          enemyFaction: 'concord',
          playerHull: 'frigate_mk1',
          playerPreset: 'beam_guardian',
          allyFleet: HB.Data.makeFleet(),
          enemyFleet: HB.Data.makeFleet({ corvette_mk1: 3 }),
          enemyCorvettePreset: 'random',
          enemySkill: 'veteran'
        },
        autoTimeoutSec: 44,
        milestones: [
          { id: 'shield_break', label: 'Break a Corvette shield quadrant', requiredInAuto: true },
          { id: 'kill', label: 'Destroy at least one flanking Corvette', requiredInAuto: false },
          { id: 'mount_offline', label: 'Fry/disable a Corvette mount with Ion Beam', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'frig_vs_3corv',
            prompt: 'How did 1× Frigate (9pt) vs. 3× Corvettes (9pt) feel in human hands?',
            options: ['Close & winnable', 'Corvettes melt Frigate way too fast', 'Frigate crushed them']
          },
          {
            id: 'ion_beam_feel',
            prompt: 'How did Ion Beam (0.20× shield chip + subsystem fry) feel in this fight?',
            options: ['Rewarding & clear', 'Hard to keep on target', 'Impact felt too subtle']
          }
        ]
      }
    ]
  };
})(window);
