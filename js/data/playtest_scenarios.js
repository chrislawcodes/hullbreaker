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
    playlistId: 'focus_v0_19_35_tiers_gun_parity_and_shrapnel',
    title: 'Fighter → Frigate: 5-Tier Ranges, Gun-Is-a-Gun & Shrapnel/MMB Pass',
    subtitle: '7 targeted skirmishes testing standardized T1–T5 ranges (450 / 750 / 1000 / 1200 / 1400m), zero ship weapon multipliers, Twin Frigate Broadsides + 0.34× zoom, 7-shard 450m Shrapnel, no-mag Autocannon, per-shell/per-turret MMB capacitor, 750m edge-based Ion + MOUNT FRIED VFX, and slower 1400m Railgun + windup laser.',
    updatedFor: 'v0.19.35',
    changesSinceLastRun: 'All ship/hull weapon multipliers deleted (zero hidden range/damage/power/cooldown scaling) · Standardized 5-tier range ladder (T1 450m Shrapnel · T2 750m Autocannon/Flak/Ion/PlasmaBat · T3 1000m PlasmaCannon/AssaultRockets · T4 1200m Thermite/Interceptors · T5 1400m Railgun/Pincer) · Shrapnel buffed (7×8.5, ±10°, 1.45s CD, 1020 u/s, 450m) · Autocannon magazine removed (0.42s clean burst) · Interceptors break-turn seeker cone (1.55 rad, 2.9s burn) · Flak 7%/shell cap, 1350 u/s, 48m proximity fuse, 0.85× hull, brighter FX/audio & AI velocity lead · Plasma Battery 16%/turret cap & fixed 960 u/s · Ion edge-based + MOUNT FRIED shockwave · Railgun 1400m @ 1050 u/s + world-space laser windup · Frigate twin LMB broadsides & 0.34× zoom.',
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
        title: '3× Fighters vs. Flak Corvette (No-Mag Auto, 1000m Rockets, AI Flak & Rail Laser)',
        tag: '3pt vs 3pt · FIGHTER vs CORVETTE',
        focusNote: 'Fly Kestrel Fighter (no-mag 0.42s Autocannon @ 750m + trimmed 1000m Assault Rockets) with 2 wingmen vs. Flak Corvette (1400m @ 1050 u/s Railgun with world-space laser windup + 1400m Pincer + 750m Flak with AI velocity lead & brighter bursts). Tests Fighter clean gun feel and Corvette AA counter-triangle threat.',
        criteria: {
          lookFor: [
            'No-mag Autocannon (0.42s continuous 3-round burst, zero 8-pip clutter) feels smooth & responsive; 1000m Assault Rockets give a clean strike window outside 750m Flak.',
            'Enemy Corvette actively leads diving Fighters with brighter, louder 750m Flak bursts (1350 u/s, 48m proximity fuse) — genuinely dangerous if you fly straight inside 750m.',
            'Corvette Railgun projects a clear world-space laser sightline (dashed cyan → bright golden commit line) so you can bank out of its firing lane before the 1050 u/s slug fires.'
          ],
          redFlags: [
            'Enemy Corvette still barely fires AA Flak, or bursts remain too dim/quiet.',
            'Railgun laser telegraph is hard to spot, or 1000m Assault Rockets feel too short.'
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
          { id: 'fired', label: 'Engage the Flak Corvette with no-mag Autocannon & 1000m Rockets', requiredInAuto: true },
          { id: 'hit', label: 'Land hits on the enemy Corvette', requiredInAuto: true },
          { id: 'shield_break', label: 'Crack a Corvette shield quadrant', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'fighter_no_mag_and_rockets',
            prompt: 'How did the no-mag Autocannon (0.42s burst, 750m) and trimmed 1000m Assault Rockets feel?',
            options: ['Clean & spot-on!', 'Autocannon cadence felt off', '1000m Rockets felt too short']
          },
          {
            id: 'ai_flak_and_rail_laser',
            prompt: 'Could you clearly see/hear the Corvette’s AI Flak bursts and read its new Railgun windup laser?',
            options: ['Both super clear & fair!', 'AI Flak still too quiet / rare', 'Railgun laser still hard to read']
          }
        ]
      },
      {
        id: 'pt_bombers_ion_vs_pincer_frigate',
        title: '4× Bombers (750m Edge Ion + 1200m Thermite) vs. Twin-Broadside Frigate',
        tag: '8pt vs 9pt · ION FRY & THERMITE',
        focusNote: 'Fly Ion Disruptor Bomber (750m edge-to-edge Ion Beam + bold MOUNT FRIED shockwave) leading 3 Thermite wingmen (1200m standoff rockets) vs. Aegis Line Frigate (Twin Railgun Broadsides + 1400m Pincer + 750m Plasma Battery). Tests Ion reach against capital hulls and unmistakable mount-fry VFX.',
        criteria: {
          lookFor: [
            'Ion Beam (750m edge-based: adds target hull radius!) latches comfortably without face-planting into the Frigate’s shield.',
            'Crawling hull arcs appear immediately on Ion Jam contact, and frying a mount erupts with dual violet-white shockwaves, flash, and a clear MOUNT FRIED callout.',
            'Wingmen launch 1200m Thermite Corkscrews cleanly from standoff; enemy 1400m Pincer Booster-Drops remain dodgeable.'
          ],
          redFlags: [
            'Ion Beam still feels too short against a Frigate, or MOUNT FRIED shockwaves/callouts are hard to spot.',
            'Frigate Twin Broadsides or Pincer Cruise delete Bombers too fast.'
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
          { id: 'fired', label: 'Latch onto the Frigate with 750m edge-based Ion Beam', requiredInAuto: true },
          { id: 'hit', label: 'Trigger a MOUNT FRIED burst on the Frigate', requiredInAuto: false },
          { id: 'shield_break', label: 'Break a Frigate shield quadrant with Thermite wingmen', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'ion_750m_edge_and_fry',
            prompt: 'How did the 750m edge-based Ion Beam range and new MOUNT FRIED shockwave VFX feel?',
            options: ['Reach & fry VFX both awesome!', 'Range still felt a bit short', 'Fry hit still too subtle']
          },
          {
            id: 'thermite_1200m_standoff',
            prompt: 'How did the 1200m Thermite wingmen and dodging Frigate Pincers/Railguns feel?',
            options: ['Great capital-strike rhythm', 'Pincer / Railguns hit too reliably', 'Bombers felt too weak']
          }
        ]
      },
      {
        id: 'pt_corvette_screen_vs_fighters',
        title: 'Corvette Flak AA Screen (7%/shell Cap, 1350 u/s, 48m Prox) vs. 3× Fighters',
        tag: '3pt vs 3pt · CORVETTE ANTI-FIGHTER',
        focusNote: 'Fly Escort Picket Corvette (1.0× true gun power, per-shell 7% Flak cap ≈ 14 shells/bar, 750m range, 1350 u/s speed, 48m proximity fuse, brighter amber-steel bursts & louder audio) vs. 3 Fighters. Tests whether Corvette now feels like the decisive anti-Fighter counter!',
        criteria: {
          lookFor: [
            'Holding MMB delivers a full, satisfying ~14-shot Flak burst (no more 3-shot lockout!) at true 1.0× power.',
            'Faster 1350 u/s shells + wider 48m proximity trigger + 750m range catch weaving Fighters reliably when you lead manually.',
            'Brightened Matte Slate Flak bursts (amber-steel shock contour + hot core + louder pop) read crisply against space without blinding you.'
          ],
          redFlags: [
            'Corvette still struggles to hit or kill Fighters with Flak, OR runs dry too fast.',
            'Flak visuals/audio still feel too dim/quiet, OR too loud/bright.'
          ],
          metricChecks: [
            { id: 'ciws_primary_work', label: 'Manual Flak Cannon (MMB) lands >= 80 dmg on Fighters', metric: 'weaponsDealt.heavy_rotary.totalDmg', op: '>=', value: 80 },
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
          { id: 'fired', label: 'Sweep Fighters manually with 7%/shell Flak bursts', requiredInAuto: true },
          { id: 'hit', label: 'Catch hostile Fighters in 48m proximity Flak bursts', requiredInAuto: true },
          { id: 'kill', label: 'Destroy at least one Fighter', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'corv_flak_14shot_feel',
            prompt: 'Did the per-shell Flak cap (~14 shots), 1350 u/s speed & 48m proximity fuse make Corvette a crisp Fighter-killer?',
            options: ['Yes — feels awesome & fair!', 'Still too hard to hit / cap too tight', 'Too easy / melted Fighters']
          },
          {
            id: 'flak_brighter_fx_audio',
            prompt: 'How did the brightened Matte Slate Flak visuals & boosted airburst audio feel?',
            options: ['Crisp, punchy & readable!', 'Still too dark / quiet', 'Too bright / loud']
          }
        ]
      },
      {
        id: 'pt_corvette_duel_plasma_vs_rail',
        title: 'Corvette 1v1: Plasma (1000m) + Ion (750m) vs. Railgun Laser (1400m) + Flak (0.85×)',
        tag: 'CORVETTE 1v1 · TRUE COOLDOWNS',
        focusNote: 'Fly Ion Duelist (1000m Plasma Cannon @ true 3.0s CD + 750m edge Ion + 750m Plasma Battery @ 16%/turret & fixed 960 u/s) vs. Escort Picket (1400m @ 1050 u/s Railgun with laser windup + 1400m Pincer + 0.85× hull Flak). Tests true cooldown TTK (zero weaponCooldownMult), close-range Railgun laser readability, Ion reach, and Flak restraint.',
        criteria: {
          lookFor: [
            'True 1.0× cooldowns (3.0s Plasma Cannon, 3.22s+0.68s Railgun) feel snappy without turning Corvette 1v1 into an instant 5-second deletion.',
            'Enemy Railgun’s world-space laser windup + slower 1050 u/s slug is clearly readable and dodgeable even in close Corvette fights.',
            'Your 750m edge Ion Beam and fixed 960 u/s Plasma Battery (6 volleys/bar) clearly out-duel enemy 0.85× hull Flak in a warship fight.'
          ],
          redFlags: [
            'Removing weaponCooldownMult made Corvette 1v1 TTK way too fast.',
            'Enemy Flak still shreds your bare Corvette hull (>45% hull dmg share), or Railgun laser is still hard to read.'
          ],
          metricChecks: [
            { id: 'no_instant_delete', label: 'Corvette 1v1 lasts >= 12s (not a burst delete)', metric: 'elapsedSec', op: '>=', value: 12 },
            { id: 'plasma_cannon_lands', label: 'Plasma Cannon lands solid hits on rival Corvette', metric: 'weaponsDealt.plasma_bolt.totalDmg', op: '>=', value: 60 },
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
          { id: 'fired', label: 'Fire 1000m Plasma Cannon, 750m Edge Ion & 960 u/s Plasma Battery', requiredInAuto: true },
          { id: 'shield_break', label: 'Strip enemy Corvette shields', requiredInAuto: true },
          { id: 'kill', label: 'Destroy the rival Corvette', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'corv_1v1_rail_laser_and_ttk',
            prompt: 'Could you read the new Railgun laser windup up close, and how did Corvette 1v1 pacing feel with true cooldowns?',
            options: ['Readable & great pacing', 'TTK felt too fast', 'Railgun laser still hard to read']
          },
          {
            id: 'corv_ion_and_plasma_bat',
            prompt: 'Did 750m edge Ion + 960 u/s Plasma Battery clearly beat enemy Flak (0.85× hull) in this duel?',
            options: ['Yes — Plasma/Ion clearly won', 'Ion still felt short / subtle', 'Flak still shredded hull too fast']
          }
        ]
      },
      {
        id: 'pt_frigate_manual_pd_vs_bombers',
        title: 'Flak Frigate (750m Per-Shell Cap, 0.34× Zoom) vs. 3× Thermite Bombers (1200m)',
        tag: '9pt vs 6pt · BOMBERS vs FRIGATE',
        focusNote: 'Fly Ironclad Escort Frigate (Twin 1400m Railgun Broadsides + 750m Edge Ion + true 750m Flak @ 7%/shell cap — NO hidden 1.55× range or free double cap!) at the closer 0.34× zoom vs. 3 Thermite Bombers (1200m standoff rockets). Bombers should now be a genuinely dangerous fight, not trivialized!',
        criteria: {
          lookFor: [
            'With Frigate Flak at true 750m (62m AOE) and per-shell 7% cap, 3× Thermite Bombers (1200m) launch from outside Flak and force real PD timing + shield rotation.',
            'Closer 0.34× Frigate camera zoom makes the battlefield and 750–1400m weapons fill the screen cleanly.',
            'Sweeping Flak across incoming corkscrew rockets pops clusters with crisp FLAK PD bursts without granting unlimited free shots.'
          ],
          redFlags: [
            'Frigate Flak still trivializes 3× Thermite Bombers with >80% hull left.',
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
          { id: 'hit', label: 'Catch committing Bombers in Flak or Twin Broadside Railguns', requiredInAuto: true },
          { id: 'kill', label: 'Shoot down a Thermite Bomber', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'bombers_threat_vs_frigate',
            prompt: 'With Frigate Flak at true 750m & per-shell cap vs. 1200m Thermite, did 3× Bombers feel like a real, fair threat?',
            options: ['Tense & fair — Bombers threatened me!', 'Still too easy for Frigate', 'Bombers melted Frigate too fast']
          },
          {
            id: 'frigate_zoom_034',
            prompt: 'How did the closer 0.34× Frigate camera zoom feel in combat?',
            options: ['Much better — fills screen nicely!', 'A bit too zoomed in', 'Still too zoomed out']
          }
        ]
      },
      {
        id: 'pt_frigate_mmb_plasma_vs_ciws',
        title: 'Frigate 1v1: Twin Broadsides (1400m @ 1050 Rail) & Per-Turret MMB (16% vs 7%)',
        tag: 'FRIGATE 1v1 · TWIN BROADSIDES',
        focusNote: 'Fly Aegis Line Frigate (Twin 1400m @ 1050 u/s Railgun Broadsides + 1400m Pincer + per-turret 16% Plasma Battery MMB) vs. Ironclad Escort (Twin Railguns + 750m Ion + 0.85× hull Flak MMB) at 0.34× zoom with zero ship multipliers. Tests Twin Broadside capital feel, true cooldown TTK, slower Railguns, and per-turret MMB cap.',
        criteria: {
          lookFor: [
            'Twin Medium Broadsides (2 LMB turrets per flank) feel weighty and capital-ship-like without hidden damage/range multipliers.',
            'Slower 1050 u/s, longer 1400m Railguns + world-space windup lasers create a readable standoff sniper rhythm at 0.34× zoom.',
            'Per-turret 16% Plasma Battery (3 twin-volleys = 12 bolts/bar) strips shields cleanly while enemy 0.85× hull Flak stays weak against your Frigate.'
          ],
          redFlags: [
            'Twin Broadsides + true cooldowns (zero weaponCooldownMult) kill a Frigate way too fast (<15s).',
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
            prompt: 'How did the new Twin Medium Broadsides + 0.34× zoom + true cooldown pacing feel in a Frigate 1v1?',
            options: ['Weighty & awesome capital duel!', 'TTK felt too fast with Twin Broadsides', 'Felt too slow / tanky']
          },
          {
            id: 'railgun_1400_1050_feel',
            prompt: 'How did firing the slower 1050 u/s, 1400m Railguns and per-turret Plasma Battery feel?',
            options: ['Crisp, readable & satisfying!', 'Railgun felt too slow to lead', 'Plasma Battery cap drained too fast']
          }
        ]
      }
    ]
  };
})(window);
