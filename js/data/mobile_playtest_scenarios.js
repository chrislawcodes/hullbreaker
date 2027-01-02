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
    playlistId: 'mobile_v3_treaty_energy_hud',
    platform: 'mobile',
    title: 'Mobile Fighter & Treaty Energy Playtest (Round 3)',
    subtitle:
      '5 focused phone sorties verifying Treaty Energy weapons (Pulse Repeater rods, Pulse Lance 3× snap, Focus Beam hold-to-cut), 4-Color Job Law touch buttons, 3-Faction launcher, and full-screen HUD.',
    updatedFor: 'v0.19.73-mobile-treaty-titles',
    changesSinceLastRun:
      'Updated Mobile Launcher with 3-Faction switcher (Treaty / Concord / Farline) + AF/AS Fighter loadouts · Added Treaty Energy kit (Pulse Repeater, Pulse Lance, Focus Beam) with 4-Color touch button tints, live beam heat/charge states, and zero-lead hitscan aim assist.',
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
      'Laser Rods Great',
      'Focus Beam Great',
      'TGT Switch Great',
      'Zoom Right',
      'Radar Clean',
      'HUD Cluttered'
    ],
    scenarios: [
      {
        id: 'mob_duel_stick_zoom',
        title: '1v1 Treaty Kestrel Duel · Pulse Repeater & Lance',
        shortTitle: '1v1 Treaty Duel',
        tag: 'TREATY · ENERGY DUEL',
        focusNote:
          'Fly Treaty Kestrel Interceptor (Pulse Repeater A2 wingtip rods + Pulse Lance 3× snap) vs. 1 Veteran Concord Fighter in Asteroids. Test Heading Stick drift aiming, cyan 4-Color button tints, and Pulse Lance LOCK-in timing.',
        criteria: {
          lookFor: [
            'Alternating wingtip A2 laser rods feel crisp and readable with Heading Stick + touch aim-assist.',
            'Pulse Lance secondary button flashes LOCK during the 0.25s optical glint, then fires 3 instant cyan snaps.',
            'Motion stays smooth and ships/projectiles look sharp on your phone screen.'
          ],
          redFlags: [
            'Pulse Lance feels too hard to land on touch or aim-assist pulls off-target.',
            'Screen feels jerky/stuttery around asteroids or during turns.',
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
          playerPrimary: 'pulse_repeater',
          playerSecondary: 'pulse_lance',
          allyFleet: HB.Data.makeFleet(),
          enemyFleet: HB.Data.makeFleet({ fighter_mk1: 1 }),
          enemyPreset: 'interceptor',
          enemySkill: 'veteran'
        },
        autoTimeoutSec: 30,
        milestones: [
          { id: 'fired', label: 'Fire Pulse Repeater & Pulse Lance with right thumb', requiredInAuto: true },
          { id: 'hit', label: 'Land hits while maneuvering with Heading Stick', requiredInAuto: true },
          { id: 'kill', label: 'Finish the 1v1 duel (or open ❚❚ Pause → RATE NOW)', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'stick_feel',
            prompt: 'How did the Heading Stick + Pulse Repeater / Pulse Lance feel?',
            options: ['Natural & responsive', 'Slightly twitchy / overshoots', 'Sluggish or hard to aim']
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
        title: '1v2 Farline Brawler · Buttons & Target Switch',
        shortTitle: '1v2 Farline & TGT',
        tag: 'FARLINE · THUMB & TGT',
        focusNote:
          'Fly Farline Escort Hunter (Shrapnel Cannon + Interceptor Missiles) vs. 2 Rookie Concord Fighters. Test right-thumb ergonomics (Primary bottom-right, Secondary left, Boost top) and TGT target-switch beside Boost.',
        criteria: {
          lookFor: [
            'Sliding thumb between Primary (bottom-right), Secondary (left), Boost (top), and TGT (beside Boost) feels natural without looking.',
            'Tapping TGT cycles locked target (1/2 ↔ 2/2) cleanly mid-dogfight so Missiles track whichever Fighter you choose.',
            'Right-thumb cluster stays comfortable without accidental mis-taps between TGT, Boost, and Secondary.'
          ],
          redFlags: [
            'TGT button feels awkward to reach, too small, or causes accidental Boost/Secondary taps.',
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
          playerFaction: 'farline',
          enemyFaction: 'concord',
          playerHull: 'fighter_mk1',
          playerPrimary: 'shrapnel_cannon',
          playerSecondary: 'interceptor_missiles',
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
            prompt: 'How did the right-thumb layout (Primary, Secondary, Boost, and TGT beside Boost) feel?',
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
        title: '3v1 Treaty Cutter Raid vs. Corvette · Focus Beam',
        shortTitle: '3v1 Focus Beam Raid',
        tag: 'TREATY · FOCUS BEAM',
        focusNote:
          'Lead 2 allied Treaty Fighters in a Kestrel Cutter (Pulse Repeater + Focus Beam) against a Concord Corvette. Hold Secondary inside 400m to ramp the Molten thermal cutter and check heat gauge, radar clarity, and multi-ship FPS.',
        criteria: {
          lookFor: [
            'Holding Secondary fires the Molten Focus Beam cleanly with live heat fill (HOLD → CUTTING → HOT) and zero-lead aim assist.',
            'Clean circular radar and off-screen alerts give fast spatial awareness without clutter.',
            'Fighter-vs-Corvette combat stays readable and smooth with 4 ships active.'
          ],
          redFlags: [
            'Holding Focus Beam while steering with the left stick feels awkward or loses lock too fast.',
            'Bottom-center Hull bar or Fleet Order buttons crowd the thumbs.',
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
          playerPrimary: 'pulse_repeater',
          playerSecondary: 'focus_beam',
          allyFleet: HB.Data.makeFleet({ fighter_mk1: 2 }),
          enemyFleet: HB.Data.makeFleet({ corvette_mk1: 1 }),
          enemyCorvettePreset: 'escort_picket',
          enemySkill: 'veteran'
        },
        autoTimeoutSec: 36,
        milestones: [
          { id: 'fired', label: 'Hold Focus Beam on the Corvette with your wingmen', requiredInAuto: true },
          { id: 'hit', label: 'Land hits while dodging Corvette fire', requiredInAuto: true },
          { id: 'shield_break', label: 'Break a Corvette shield quadrant', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'radar_clarity',
            prompt: 'How did holding Focus Beam on touch + the circular radar feel?',
            options: ['Clean & super satisfying', 'Beam aim slightly tough to hold', 'Cluttered or awkward']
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
        title: 'Planetary Orbit Duel · Concord vs. Treaty',
        shortTitle: 'Orbit Gravity & HUD',
        tag: 'CONCORD · ORBIT & HUD',
        focusNote:
          '1v1 Fighter duel in Planetary Orbit flying Concord (Autocannon + Interceptor Missiles) against a Treaty Kestrel. Check curving through gravity with Heading Stick + Boost and top-right ALT / LOW ALTITUDE alert readability.',
        criteria: {
          lookFor: [
            'Curving around the planet with Heading Stick + top Boost button feels intuitive and fun.',
            'Top-right altitude / atmosphere warnings stay legible without colliding with the radar.',
            '4-Color weapon contrast (warm Concord vs. cyan Treaty rods/lances) reads clearly against the planet.'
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
          playerFaction: 'concord',
          enemyFaction: 'treaty',
          playerHull: 'fighter_mk1',
          playerPrimary: 'autocannon',
          playerSecondary: 'interceptor_missiles',
          allyFleet: HB.Data.makeFleet(),
          enemyFleet: HB.Data.makeFleet({ fighter_mk1: 1 }),
          enemyPreset: 'treaty_interceptor',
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
        title: 'Survival Gauntlet · Treaty Waves & Pause UI',
        shortTitle: 'Survival & Pause UI',
        tag: 'TREATY · WAVES & UI',
        focusNote:
          'Play Wave 1–2 of Survival in a Treaty Kestrel Interceptor (Pulse Repeater + Pulse Lance), tap ❚❚ Pause mid-fight to test AIM ASSIST / HAND / SIZE settings, BGM/SFX toggles, and RATE NOW, then resume.',
        criteria: {
          lookFor: [
            'Top-left ❚❚ Pause button is easy to tap without triggering the left stick.',
            'Pause modal fits cleanly in phone landscape with AIM ASSIST / HAND / SIZE pills and Playtest RATE NOW / SAVE & EXIT.',
            'Wave transitions, radio toasts, and sustained FPS feel crisp across multiple spawns.'
          ],
          redFlags: [
            'Tapping Pause accidentally drags the stick or feels too tiny.',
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
          playerPrimary: 'pulse_repeater',
          playerSecondary: 'pulse_lance',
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
