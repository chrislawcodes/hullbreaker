(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  HB.Data = HB.Data || {};

  /**
   * Dedicated Mobile Playtest Suite (Fighter Combat & Touch UI/UX)
   *
   * Completely separate from desktop `HB.Data.PLAYTEST_PLAYLIST`.
   * Focused strictly on Kestrel Fighter combat feel and phone ergonomics:
   * Heading Stick, Secondary-left / Boost-top thumb cluster, auto WIDE↔MID zoom,
   * minimal circular radar, Touch Aim-Assist, framerate smoothness, and mobile menus.
   */
  HB.Data.MOBILE_PLAYTEST_PLAYLIST = {
    playlistId: 'mobile_v2_hud_aim_orbit',
    platform: 'mobile',
    title: 'Mobile Fighter & Touch UI Playtest (Round 2)',
    subtitle:
      '5 focused phone sorties verifying full-screen HUD (no top playtest strip), the new TGT target-switch button beside Boost, clean Pause controls, and Orbit gravity cues.',
    updatedFor: 'v0.19.22-mobile-r3',
    changesSinceLastRun:
      'Added dedicated Target Switch (TGT) button beside Boost in multi-target fights · Removed top mobile playtest strip for full-screen combat (RATE NOW & SAVE & EXIT live inside ❚❚ Pause) · Touch Aim-Assist & Heading Stick tuned.',
    verdicts: [
      { id: 'great', label: 'FEELS GREAT', color: '#52e5b7' },
      { id: 'tweak', label: 'OKAY / TWEAK', color: '#facc15' },
      { id: 'off', label: 'FEELS OFF', color: '#fb923c' },
      { id: 'broken', label: 'BROKEN', color: '#f87171' }
    ],
    quickTags: [
      'Smooth FPS',
      'Jerky / Lag',
      'Stick Great',
      'Stick Awkward',
      'Buttons Easy',
      'Buttons Hard to Hit',
      'TGT Switch Great',
      'Zoom Right',
      'Too Zoomed In',
      'Radar Clean',
      'HUD Cluttered',
      'Hard to Read'
    ],
    scenarios: [
      {
        id: 'mob_duel_stick_zoom',
        title: '1v1 Fighter Duel · Stick & Auto-Zoom',
        shortTitle: '1v1 Stick & Zoom',
        tag: 'FIGHTER · STICK & ZOOM',
        focusNote:
          'Fly Kestrel Dogfighter (Autocannon + Rockets) vs. 1 Veteran Fighter in Asteroids. Test left Heading Stick (inner ring rotates mid-drift, outer ring thrusts), automatic WIDE↔MID zoom as range changes, diegetic Hull/Boost arcs, and smoothness.',
        criteria: {
          lookFor: [
            'Heading Stick feels responsive without twitchy wobble; inner coast ring lets you aim while drifting.',
            'Camera starts WIDE (0.78×) and smoothly glides to MID (0.90×) when closing to mid-range — no accidental page zoom.',
            'Motion stays smooth and ships/projectiles look crisp on your phone screen.'
          ],
          redFlags: [
            'Screen feels jerky/stuttery around asteroids or during turns.',
            'Still feels too zoomed in to read incoming fire or asteroid paths.',
            'Accidental browser pinch-zoom or double-tap zoom triggers mid-fight.'
          ],
          metricChecks: [
            { id: 'mob_duel_fps', label: 'Average framerate >= 45 FPS', metric: 'perf.avgFps', op: '>=', value: 45, optionalIfNull: true },
            { id: 'mob_duel_hits', label: 'Land hits on the enemy Fighter', metric: 'counts.hitsLanded', op: '>=', value: 4 }
          ]
        },
        launch: {
          kind: 'skirmish',
          arena: 'asteroids',
          unionPresence: 'none',
          playerFaction: 'treaty',
          enemyFaction: 'concord',
          playerHull: 'fighter_mk1',
          playerPrimary: 'ballistic_stream',
          playerSecondary: 'dumbfire_rocket',
          allyFleet: HB.Data.makeFleet(),
          enemyFleet: HB.Data.makeFleet({ fighter_mk1: 1 }),
          enemyPreset: 'random',
          enemySkill: 'veteran'
        },
        autoTimeoutSec: 30,
        milestones: [
          { id: 'fired', label: 'Fire Autocannon & Rockets with right thumb', requiredInAuto: true },
          { id: 'hit', label: 'Land hits while maneuvering with Heading Stick', requiredInAuto: true },
          { id: 'kill', label: 'Finish the 1v1 duel (or open ❚❚ Pause → RATE NOW)', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'stick_feel',
            prompt: 'How did the Heading Stick (inner coast ring + outer thrust) feel?',
            options: ['Natural & responsive', 'Slightly twitchy / overshoots', 'Sluggish or hard to steer']
          },
          {
            id: 'auto_zoom_feel',
            prompt: 'How did automatic WIDE ↔ MID range zoom feel?',
            options: ['Smooth & right framing', 'Still too zoomed in', 'Zoom changes felt distracting']
          },
          {
            id: 'smoothness_clarity',
            prompt: 'How were framerate smoothness and visual sharpness?',
            options: ['Smooth & crisp', 'Occasional micro-stutter', 'Jerky or fuzzy']
          }
        ]
      },
      {
        id: 'mob_brawler_buttons_assist',
        title: '1v2 Close-Range Brawler · Buttons & Target Switch',
        shortTitle: '1v2 Buttons & TGT',
        tag: 'UI · THUMB LAYOUT & TGT',
        focusNote:
          'Fly Kestrel Hunter (Shrapnel + Interceptor Missiles) vs. 2 Rookie Fighters. Test right-thumb ergonomics (Primary bottom-right, Missiles left, Boost top) and the new TGT target-switch button beside Boost to cycle Missile locks mid-fight.',
        criteria: {
          lookFor: [
            'Sliding thumb between Primary (bottom-right), Missiles (left), Boost (top), and TGT (beside Boost) feels natural without looking.',
            'Tapping TGT cycles locked target (1/2 ↔ 2/2) cleanly mid-dogfight so Missiles track whichever Fighter you choose.',
            'Right-thumb cluster stays comfortable without accidental mis-taps between TGT, Boost, and Missiles.'
          ],
          redFlags: [
            'TGT button feels awkward to reach, too small, or causes accidental Boost/Missile taps.',
            'Switching targets mid-fight feels unclear (hard to tell which Fighter is locked).'
          ],
          metricChecks: [
            { id: 'mob_brawl_hits', label: 'Land close-range hits on enemy Fighters', metric: 'counts.hitsLanded', op: '>=', value: 5 },
            { id: 'mob_brawl_fps', label: 'Average framerate >= 45 FPS', metric: 'perf.avgFps', op: '>=', value: 45, optionalIfNull: true }
          ]
        },
        launch: {
          kind: 'skirmish',
          arena: 'asteroids',
          unionPresence: 'none',
          playerFaction: 'treaty',
          enemyFaction: 'concord',
          playerHull: 'fighter_mk1',
          playerPrimary: 'shrapnel_cone',
          playerSecondary: 'swarm_missile',
          allyFleet: HB.Data.makeFleet(),
          enemyFleet: HB.Data.makeFleet({ fighter_mk1: 2 }),
          enemyPreset: 'random',
          enemySkill: 'rookie'
        },
        autoTimeoutSec: 32,
        milestones: [
          { id: 'fired', label: 'Fire Shrapnel, Missiles, Boost, and tap TGT beside Boost', requiredInAuto: true },
          { id: 'hit', label: 'Land hits across 2 targets', requiredInAuto: true },
          { id: 'kill', label: 'Down an enemy Fighter', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'button_layout',
            prompt: 'How did the right-thumb layout (Primary, Missiles, Boost, and TGT beside Boost) feel?',
            options: ['Comfortable & easy to hit', 'One button still awkward', 'Too cramped / mis-tapped']
          },
          {
            id: 'target_switch',
            prompt: 'How did the TGT button beside Boost feel for switching targets mid-fight?',
            options: ['Fast & reliable', 'Usable but needs better placement/size', 'Hard to tell who is locked or hard to hit']
          }
        ]
      },
      {
        id: 'mob_raid_radar_corvette',
        title: '3v1 Squadron Raid vs. Corvette · Radar & Readability',
        shortTitle: '3v1 Radar & Clarity',
        tag: 'UI · RADAR & CLARITY',
        focusNote:
          'Lead 2 allied Fighters against an Escort Corvette in Asteroids. Check the minimal circular radar (top-right), off-screen chevrons, incoming missile edge alerts, ESCORT/ATTACK fleet buttons, and multi-ship FPS.',
        criteria: {
          lookFor: [
            'Clean circular radar (just ship blips & range ring) gives fast spatial awareness without clutter.',
            'Off-screen hostile arrows and incoming missile alerts stand out clearly on a small screen.',
            'Fighter-vs-Corvette combat stays readable and smooth with 4 ships and flak active.'
          ],
          redFlags: [
            'Radar feels too small, dim, or missing something important.',
            'Bottom-center Hull/Boost bar or Fleet Order buttons crowd the thumbs.',
            'Multi-ship fire causes noticeable framerate drops.'
          ],
          metricChecks: [
            { id: 'mob_raid_fps', label: 'Multi-ship average framerate >= 42 FPS', metric: 'perf.avgFps', op: '>=', value: 42, optionalIfNull: true },
            { id: 'mob_raid_pressure', label: 'Squadron pressures Corvette hull <= 75%', metric: 'fleetEnd.enemyMinHullPct', op: '<=', value: 75 }
          ]
        },
        launch: {
          kind: 'skirmish',
          arena: 'asteroids',
          unionPresence: 'none',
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
        autoTimeoutSec: 36,
        milestones: [
          { id: 'fired', label: 'Attack the Corvette with your wingmen', requiredInAuto: true },
          { id: 'hit', label: 'Land hits while dodging Corvette fire', requiredInAuto: true },
          { id: 'shield_break', label: 'Break a Corvette shield quadrant', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'radar_clarity',
            prompt: 'How was the minimal circular radar + off-screen edge arrows?',
            options: ['Clean & easy to read', 'Too small or hard to notice', 'Still feels cluttered or missing info']
          },
          {
            id: 'multi_ship_readability',
            prompt: 'How readable & smooth was the 3v1 Corvette fight?',
            options: ['Clear, exciting & smooth', 'Readable but minor lag', 'Too cluttered or chaotic on phone']
          }
        ]
      },
      {
        id: 'mob_orbit_gravity_hud',
        title: 'Planetary Orbit Duel · Gravity & HUD Framing',
        shortTitle: 'Orbit Gravity & HUD',
        tag: 'FIGHTER · ORBIT & HUD',
        focusNote:
          '1v1 Fighter duel in Planetary Orbit (Autocannon + Missiles). Check curving through gravity with the Heading Stick + Boost, top-right ALT / LOW ALTITUDE alert readability, and the cleaner full-screen framing with no top playtest strip.',
        criteria: {
          lookFor: [
            'Curving around the planet with Heading Stick + top Boost button feels intuitive and fun.',
            'Top-right altitude / atmosphere warnings stay legible without colliding with the radar.',
            'Full-screen framing (no top playtest strip) gives room to see both the planetary horizon and your opponent.'
          ],
          redFlags: [
            'Top-right telemetry + altitude row overlaps the circular radar on landscape screens.',
            'Gravity pulls you in before you can react because framing feels too tight.'
          ],
          metricChecks: [
            { id: 'mob_orbit_survive', label: 'Stay airborne >= 12s in gravity well', metric: 'elapsedSec', op: '>=', value: 12 },
            { id: 'mob_orbit_hits', label: 'Land hits while orbiting the planet', metric: 'counts.hitsLanded', op: '>=', value: 3 }
          ]
        },
        launch: {
          kind: 'skirmish',
          arena: 'planet',
          unionPresence: 'none',
          playerFaction: 'treaty',
          enemyFaction: 'concord',
          playerHull: 'fighter_mk1',
          playerPrimary: 'ballistic_stream',
          playerSecondary: 'swarm_missile',
          allyFleet: HB.Data.makeFleet(),
          enemyFleet: HB.Data.makeFleet({ fighter_mk1: 1 }),
          enemyPreset: 'random',
          enemySkill: 'veteran'
        },
        autoTimeoutSec: 30,
        milestones: [
          { id: 'fired', label: 'Engage while maneuvering in planetary gravity', requiredInAuto: true },
          { id: 'hit', label: 'Land hits in orbit', requiredInAuto: true },
          { id: 'kill', label: 'Win the orbit duel (or open ❚❚ Pause → RATE NOW)', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'orbit_flight',
            prompt: 'How did planetary gravity flight feel with the Heading Stick & Boost?',
            options: ['Fun & controllable', 'Hard to judge pull / drift', 'Disorienting or too cramped']
          },
          {
            id: 'hud_overlap',
            prompt: 'Did any HUD elements (radar, altitude, enemy card) overlap or block sightlines?',
            options: ['Clean & well spaced', 'Slightly tight in corners', 'Overlapped or blocked view/thumbs']
          }
        ]
      },
      {
        id: 'mob_survival_pause_settings',
        title: 'Survival Gauntlet · Waves, Pause & Settings UI',
        shortTitle: 'Survival & Pause UI',
        tag: 'UI · WAVES & SETTINGS',
        focusNote:
          'Play Wave 1–2 of Fighter Survival, tap ❚❚ Pause mid-fight to test AIM ASSIST / HAND / SIZE settings, BGM/SFX toggles, and the Pause playtest bar (RATE NOW / SAVE & EXIT), then resume.',
        criteria: {
          lookFor: [
            'Top-left ❚❚ Pause, BGM, and SFX buttons are easy to tap without triggering the left stick.',
            'Pause modal fits cleanly in phone landscape with AIM ASSIST / HAND / SIZE pills and Playtest RATE NOW / SAVE & EXIT.',
            'Wave transitions, radio toasts, and sustained FPS feel crisp across multiple spawns.'
          ],
          redFlags: [
            'Tapping Pause/BGM/SFX accidentally drags the stick or feels too tiny.',
            'Pause modal overflows or needs awkward scrolling on landscape phones.',
            'Resuming leaves a stick/button stuck or drops audio.'
          ],
          metricChecks: [
            { id: 'mob_surv_fps', label: 'Sustained Survival FPS >= 42', metric: 'perf.avgFps', op: '>=', value: 42, optionalIfNull: true },
            { id: 'mob_surv_kill', label: 'Destroy at least 1 Survival wave enemy', metric: 'counts.enemiesKilled', op: '>=', value: 1 }
          ]
        },
        launch: {
          kind: 'survival',
          arena: 'asteroids',
          survivalMode: 'gauntlet',
          survivalIntensity: 'standard',
          unionPresence: 'none',
          playerFaction: 'treaty',
          enemyFaction: 'concord',
          playerHull: 'fighter_mk1',
          playerPrimary: 'ballistic_stream',
          playerSecondary: 'dumbfire_rocket',
          allyFleet: HB.Data.makeFleet(),
          enemyFleet: HB.Data.makeFleet({ fighter_mk1: 2 }),
          enemyPreset: 'random',
          enemySkill: 'veteran'
        },
        autoTimeoutSec: 34,
        milestones: [
          { id: 'fired', label: 'Fight Wave 1 & test ❚❚ Pause / Settings mid-fight', requiredInAuto: true },
          { id: 'hit', label: 'Land hits on Survival hostiles', requiredInAuto: true },
          { id: 'kill', label: 'Clear a wave enemy (use ❚❚ Pause → RATE NOW when ready)', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'pause_settings_ui',
            prompt: 'How did Pause (❚❚), AIM ASSIST / HAND / SIZE settings, and RATE NOW in Pause feel?',
            options: ['Smooth & easy to tap', 'Usable but slightly cramped', 'Awkward, clipped, or buggy']
          },
          {
            id: 'overall_mobile_readiness',
            prompt: 'Overall, how close does Mobile Fighter feel to a daily-playable phone game?',
            options: ['Really fun already!', 'Close — a few tweaks away', 'Needs major control/UI work']
          }
        ]
      }
    ]
  };
})(window);
