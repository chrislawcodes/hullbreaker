(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  HB.Data = HB.Data || {};

  /**
   * Rotating In-Game Playtest Playlist & Structured Feedback Questionnaire
   *
   * Update this file whenever new balance, combat, breakup, or campaign changes land
   * so human testers get a fresh, targeted 7-scenario gauntlet and tailored questions,
   * while `tools/run_playtest_suite.py` runs the exact same scenarios automatically in Chromium.
   */
  HB.Data.PLAYTEST_PLAYLIST = {
    playlistId: 'focus_v0_19_12_fighter_to_frigate',
    title: 'Fighter → Frigate Balance & Core-15 Weapon Loadouts',
    subtitle: '7 targeted skirmishes testing Bomber PD & Pincer evasion, Ion support, Corvette screens, MMB role split (Plasma Battery vs Heavy Autocannon), Plasma Cannon vs Railgun, and 9pt Frigate vs 3× Corvettes.',
    updatedFor: 'v0.19.12',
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
        focusNote: 'Fly Thermite Striker (Autocannon + Thermite Assault Rockets) with 2 Bomber wingmen against an Ironclad Escort Frigate (Railguns + Ion + Heavy Autocannon CIWS). Watch for visible Frigate CIWS PD swatting rockets.',
        launch: {
          kind: 'skirmish',
          arena: 'open',
          playerFaction: 'treaty',
          enemyFaction: 'concord',
          playerHull: 'bomber_mk1',
          playerPreset: 'torpedo_striker',
          allyFleet: { fighter_mk1: 0, bomber_mk1: 2, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
          enemyFleet: { fighter_mk1: 0, bomber_mk1: 0, corvette_mk1: 0, frigate_mk1: 1, destroyer_mk1: 0, cruiser_mk1: 0 },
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
        focusNote: 'Fly Ion Raider (Autocannon + Ion Beam) leading 3 Thermite wingmen vs. Aegis Line Frigate (Railguns + Pincer Cruise + Plasma Battery). Test dodging Pincer Cruise in a Bomber and whether Ion Beam feels useful on a Bomber.',
        launch: {
          kind: 'skirmish',
          arena: 'asteroids',
          playerFaction: 'treaty',
          enemyFaction: 'concord',
          playerHull: 'bomber_mk1',
          playerPreset: 'siphon_raider',
          allyFleet: { fighter_mk1: 0, bomber_mk1: 3, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
          enemyFleet: { fighter_mk1: 0, bomber_mk1: 0, corvette_mk1: 0, frigate_mk1: 1, destroyer_mk1: 0, cruiser_mk1: 0 },
          enemyFrigatePreset: 'broadside_brawler',
          enemySkill: 'veteran'
        },
        autoTimeoutSec: 44,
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
        focusNote: 'Fly Escort Picket Corvette (Railgun + Pincer Cruise + Heavy Autocannon MMB) against 3 mixed Fighters. Hold MMB/Space to sweep Fighters with Heavy Autocannon and test whether Corvette feels like a true anti-fighter screen.',
        launch: {
          kind: 'skirmish',
          arena: 'asteroids',
          playerFaction: 'treaty',
          enemyFaction: 'concord',
          playerHull: 'corvette_mk1',
          playerPreset: 'escort_flak',
          allyFleet: { fighter_mk1: 0, bomber_mk1: 0, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
          enemyFleet: { fighter_mk1: 3, bomber_mk1: 0, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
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
        focusNote: 'Fly Ion Duelist (Plasma Cannon + Ion Beam + Plasma Battery MMB) vs. Escort Picket (Railgun + Pincer Cruise + Heavy Autocannon MMB). Check Plasma Cannon vs Railgun, Ion Beam vs Pincer Cruise, and Plasma Battery vs Heavy Autocannon on Corvettes.',
        launch: {
          kind: 'skirmish',
          arena: 'open',
          playerFaction: 'treaty',
          enemyFaction: 'concord',
          playerHull: 'corvette_mk1',
          playerPreset: 'siphon_duelist',
          allyFleet: { fighter_mk1: 0, bomber_mk1: 0, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
          enemyFleet: { fighter_mk1: 0, bomber_mk1: 0, corvette_mk1: 1, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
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
        focusNote: 'Fly Aegis Line (Railguns + Pincer Cruise + Plasma Battery MMB) vs. Ironclad Escort (Railguns + Ion Beam + Heavy Autocannon MMB). Test whether Plasma Battery wins warship MMB duels or if Heavy Autocannon shreds exposed Frigate hulls too fast.',
        launch: {
          kind: 'skirmish',
          arena: 'open',
          playerFaction: 'treaty',
          enemyFaction: 'concord',
          playerHull: 'frigate_mk1',
          playerPreset: 'broadside_brawler',
          allyFleet: { fighter_mk1: 0, bomber_mk1: 0, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
          enemyFleet: { fighter_mk1: 0, bomber_mk1: 0, corvette_mk1: 0, frigate_mk1: 1, destroyer_mk1: 0, cruiser_mk1: 0 },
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
        focusNote: 'Fly Plasma Vanguard (Plasma Cannons + Pincer Cruise + Heavy Autocannon MMB) vs. Aegis Line (Railguns + Pincer Cruise + Plasma Battery MMB). Check if the new twin-bolt Plasma Cannon feels chunky & distinct from Plasma Battery, and whether it melts shields too fast.',
        launch: {
          kind: 'skirmish',
          arena: 'open',
          playerFaction: 'treaty',
          enemyFaction: 'concord',
          playerHull: 'frigate_mk1',
          playerPreset: 'tempo_cruiser',
          allyFleet: { fighter_mk1: 0, bomber_mk1: 0, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
          enemyFleet: { fighter_mk1: 0, bomber_mk1: 0, corvette_mk1: 0, frigate_mk1: 1, destroyer_mk1: 0, cruiser_mk1: 0 },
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
        focusNote: 'Fly Ion Guardian Frigate (Plasma Cannons + Ion Beam + Plasma Battery MMB) against 3 mixed Corvettes. Both sides are 9pts — AI Frigates currently lose 0-100%; test if human broadside angling, Ion Beam, and [Q] shields can hold them off.',
        launch: {
          kind: 'skirmish',
          arena: 'asteroids',
          playerFaction: 'treaty',
          enemyFaction: 'concord',
          playerHull: 'frigate_mk1',
          playerPreset: 'beam_guardian',
          allyFleet: { fighter_mk1: 0, bomber_mk1: 0, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
          enemyFleet: { fighter_mk1: 0, bomber_mk1: 0, corvette_mk1: 3, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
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
