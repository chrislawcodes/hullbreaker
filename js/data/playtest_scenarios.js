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
    playlistId: 'focus_v0_19_12_breakup_and_core15',
    title: 'Hull Breakup, 85%/66% Shearing & Core-15 Focus',
    subtitle: '7 quick scenarios testing modular breakup, shattered prows, Core-15 weapons, orbital convoy, and campaign flow.',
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
        id: 'pt_fighter_duel',
        title: 'Fighter Dogfight & Direct Breakup',
        tag: 'STRIKE · 1v1',
        focusNote: 'Test drift weight, Small LMB/RMB weapons, fighter SFX, and 4-piece direct breakup on death.',
        launch: {
          kind: 'skirmish',
          arena: 'asteroids',
          playerFaction: 'treaty',
          enemyFaction: 'concord',
          playerHull: 'fighter_mk1',
          allyFleet: { fighter_mk1: 0, bomber_mk1: 0, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
          enemyFleet: { fighter_mk1: 1, bomber_mk1: 0, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
          enemySkill: 'veteran'
        },
        autoTimeoutSec: 32,
        milestones: [
          { id: 'fired', label: 'Fire weapons (LMB / RMB)', requiredInAuto: true },
          { id: 'hit', label: 'Land hull damage on hostile', requiredInAuto: true },
          { id: 'kill', label: 'Destroy Fighter (4-pc breakup)', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'drift_feel',
            prompt: 'How did Fighter drift & turning weight feel?',
            options: ['Snappy & weighty', 'Too floaty', 'Too stiff']
          },
          {
            id: 'breakup_sfx',
            prompt: 'Did Fighter breakup & gun SFX feel punchy?',
            options: ['Punchy & clear', 'Underwhelming', 'Too noisy / cluttered']
          }
        ]
      },
      {
        id: 'pt_bomber_vs_corvette',
        title: 'Bomber Wing vs. Corvette PD',
        tag: '2 BOMBERS vs CORVETTE',
        focusNote: 'Lead a 2-Bomber strike flight using Thermite Assault Rockets & Ion Beam against Corvette MMB PD and watch Bomber wing shear.',
        launch: {
          kind: 'skirmish',
          arena: 'asteroids',
          playerFaction: 'treaty',
          enemyFaction: 'concord',
          playerHull: 'bomber_mk1',
          allyFleet: { fighter_mk1: 0, bomber_mk1: 1, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
          enemyFleet: { fighter_mk1: 0, bomber_mk1: 0, corvette_mk1: 1, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
          enemySkill: 'veteran'
        },
        autoTimeoutSec: 36,
        milestones: [
          { id: 'fired', label: 'Launch strike ordnance / Ion Beam', requiredInAuto: true },
          { id: 'shield_break', label: 'Collapse a Corvette shield quadrant', requiredInAuto: true },
          { id: 'armor_strip', label: 'Strip Corvette armor (plate burst)', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'bomber_weapons',
            prompt: 'How did Thermite Assault Rockets & Ion Beam feel?',
            options: ['Impactful & fun', 'Too weak', 'Too strong']
          },
          {
            id: 'corvette_pd',
            prompt: 'Did Corvette PD tracking feel fair to fly against?',
            options: ['Fair challenge', 'Too oppressive', 'Too passive']
          }
        ]
      },
      {
        id: 'pt_frigate_3stage',
        title: 'Frigate 3-Stage Hull Damage & Shattered Prow',
        tag: 'WARSHIP · 8 PCS',
        focusNote: 'Hammer one flank or bow to test Armor-0 outer slab → 85% offline → 66% gun shear / non-headless shattered prow → 8-piece cascade.',
        launch: {
          kind: 'skirmish',
          arena: 'open',
          playerFaction: 'treaty',
          enemyFaction: 'concord',
          playerHull: 'frigate_mk1',
          allyFleet: { fighter_mk1: 0, bomber_mk1: 0, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
          enemyFleet: { fighter_mk1: 0, bomber_mk1: 0, corvette_mk1: 0, frigate_mk1: 1, destroyer_mk1: 0, cruiser_mk1: 0 },
          enemySkill: 'veteran'
        },
        autoTimeoutSec: 45,
        milestones: [
          { id: 'shield_break', label: 'Drop a Frigate shield quadrant', requiredInAuto: true },
          { id: 'armor_strip', label: 'Armor 0 → outer flank slab / plate burst', requiredInAuto: true },
          { id: 'mount_offline', label: 'Knock a turret offline (~85% hull)', requiredInAuto: false },
          { id: 'part_event', label: 'Shear flank or shatter prow (~66% hull)', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'three_stage_pacing',
            prompt: 'Did Armor-0 slab → 85% offline → 66% shear feel distinct?',
            options: ['Clear & satisfying', 'Happens too fast', 'Takes too long', 'Hard to tell apart']
          },
          {
            id: 'shattered_prow',
            prompt: 'Did front damage / shattered prow avoid looking headless?',
            options: ['Looks great', 'Still looks weird', 'Did not trigger']
          },
          {
            id: 'gun_loss_fairness',
            prompt: 'Did losing a gun feel fair rather than all-or-nothing?',
            options: ['Fair & tactical', 'Too punishing', 'Barely noticed']
          }
        ]
      },
      {
        id: 'pt_destroyer_hunt',
        title: 'Destroyer Twin-Prow Hunt (10 Pieces)',
        tag: 'HUNTER · 10 PCS',
        focusNote: 'Test twin-prow Plasma Cannon / Railgun brawl, asymmetric 1st-fang shear vs 2nd-fang shatter, and 10-piece breakup.',
        launch: {
          kind: 'skirmish',
          arena: 'asteroids',
          playerFaction: 'concord',
          enemyFaction: 'treaty',
          playerHull: 'destroyer_mk1',
          allyFleet: { fighter_mk1: 0, bomber_mk1: 0, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
          enemyFleet: { fighter_mk1: 0, bomber_mk1: 0, corvette_mk1: 0, frigate_mk1: 2, destroyer_mk1: 0, cruiser_mk1: 0 },
          enemySkill: 'veteran'
        },
        autoTimeoutSec: 45,
        milestones: [
          { id: 'shield_break', label: 'Break hostile shields', requiredInAuto: true },
          { id: 'armor_strip', label: 'Strip armor & peel outer slabs', requiredInAuto: true },
          { id: 'kill', label: 'Destroy a Frigate', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'lmb_parity',
            prompt: 'How did Medium LMB (Plasma Cannon / Railgun) feel on Destroyer?',
            options: ['Punchy & balanced', 'Plasma feels weak', 'Railgun feels weak', 'Too sluggish']
          },
          {
            id: 'destroyer_visuals',
            prompt: 'How did Destroyer twin-prow wear & 10-piece breakup look?',
            options: ['Awesome', 'Okay', 'Needs polish']
          }
        ]
      },
      {
        id: 'pt_cruiser_brawl',
        title: 'Cruiser 12-Piece Capital Brawl',
        tag: 'CAPITAL · 12 PCS',
        focusNote: 'Test capital broadside peeling (85/70/55% offline → 66/51/36% shear), Large weapons, performance, and 12-piece cascade.',
        launch: {
          kind: 'skirmish',
          arena: 'open',
          playerFaction: 'treaty',
          enemyFaction: 'concord',
          playerHull: 'cruiser_mk1',
          allyFleet: { fighter_mk1: 0, bomber_mk1: 0, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
          enemyFleet: { fighter_mk1: 0, bomber_mk1: 0, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 1 },
          enemySkill: 'veteran'
        },
        autoTimeoutSec: 48,
        milestones: [
          { id: 'shield_break', label: 'Collapse a Cruiser shield arc', requiredInAuto: true },
          { id: 'armor_strip', label: 'Breach Cruiser plate (armor shatter)', requiredInAuto: false },
          { id: 'mount_offline', label: 'Knock a Cruiser broadside offline', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'cruiser_peel',
            prompt: 'Did Cruiser broadside attrition feel like a true dreadnought?',
            options: ['Epic & gradual', 'Too slow', 'Too chaotic']
          },
          {
            id: 'cruiser_perf',
            prompt: 'Did frame rate & screen readability hold up in heavy salvos?',
            options: ['Smooth & readable', 'A bit cluttered', 'Noticeable lag']
          }
        ]
      },
      {
        id: 'pt_orbital_convoy',
        title: 'Planetary Orbit Convoy Escort',
        tag: 'ORBIT · CONVOY',
        focusNote: 'Escort Freighters around Aurelia-IV; check curved gravity trajectories, Freighter cargo-pod shear, and convoy HUD clarity.',
        launch: {
          kind: 'convoy',
          convoySide: 'escort',
          convoyArena: 'planet',
          convoyDuration: '3m',
          convoyHull: 'frigate_mk1',
          playerFaction: 'treaty',
          enemyFaction: 'concord',
          enemySkill: 'veteran'
        },
        autoTimeoutSec: 36,
        milestones: [
          { id: 'fired', label: 'Engage raiders in orbital gravity', requiredInAuto: true },
          { id: 'hit', label: 'Land hits around planetary curve', requiredInAuto: true },
          { id: 'kill', label: 'Destroy a raider escort', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'orbit_flow',
            prompt: 'How did planetary gravity & convoy wave pacing feel?',
            options: ['Great flow', 'Too hectic', 'Too slow']
          },
          {
            id: 'convoy_hud',
            prompt: 'Were Freighter health & convoy status easy to read?',
            options: ['Very clear', 'Somewhat unclear', 'Confusing']
          }
        ]
      },
      {
        id: 'pt_campaign_slice',
        title: 'Campaign Sortie — Storm Skimmer Defense',
        tag: 'CAMPAIGN · ACT 1',
        focusNote: 'Run live Campaign mission m1_skimmer_defense to verify briefing/objective flow, stealth/combat feel, and win/loss wrap-up.',
        launch: {
          kind: 'campaign',
          missionId: 'm1_skimmer_defense'
        },
        autoTimeoutSec: 38,
        milestones: [
          { id: 'fired', label: 'Engage mission hostiles', requiredInAuto: true },
          { id: 'hit', label: 'Deal combat damage in sortie', requiredInAuto: true },
          { id: 'kill', label: 'Score a mission kill / progress objective', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'campaign_pacing',
            prompt: 'Did this Campaign sortie feel fun & well-paced with current rules?',
            options: ['Great pacing', 'Too easy', 'Too hard', 'Objective unclear']
          },
          {
            id: 'campaign_polish',
            prompt: 'Any UI, dialogue, or transition snags during the mission?',
            options: ['Clean & smooth', 'Minor roughness', 'Bug / blocker']
          }
        ]
      }
    ]
  };
})(window);
