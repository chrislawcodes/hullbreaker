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
    playlistId: 'focus_v0_19_18_fighter_to_frigate_manual_gunnery',
    title: 'Fighter → Frigate: Manual Gunnery & Zero Ship-Class Rules',
    subtitle: '7 targeted Fighter → Frigate skirmishes testing 100% manual MMB aim (no auto-aim cone), constant mount-size turret speeds (S 3.5 / M 2.0 rad/s), Ion Beam through shields, Thermite 34 burn, and Heavy Autocannon 1.15× flat nerf.',
    updatedFor: 'v0.19.18',
    changesSinceLastRun: 'Zero auto-turrets & zero MMB auto-aim cones (100% manual cursor aim) · Zero ship-class combat rules · Constant turret speed by mount size (Small 3.5 / Medium 2.0 / Large 0.5 rad/s) · Heavy Autocannon flat nerf (1.5→1.15× hull, tighter 0.08 spread) · Ion Beam works through shields (jam + charge ring + FRIED! sparks) · Thermite burn 48→34 · Pincer turn 1.15→0.95.',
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
        id: 'pt_fighters_vs_ciws_corvette',
        title: '3× Fighters vs. 1× CIWS Corvette (Fighter Seat)',
        tag: '3pt vs 3pt · FIGHTER vs CORVETTE',
        focusNote: 'Fly Kestrel Fighter (Autocannon + Assault Rockets) with 2 wingmen vs. an Escort Picket Corvette (Railgun + Pincer + Heavy Auto MMB). Enemy Corvette now has zero auto-aim cones, zero +8 Fighter hit bonus, slower 2.0 base turrets — AND its LMB Railgun can now shoot Fighters.',
        criteria: {
          lookFor: [
            'Diving a CIWS Corvette in a Fighter feels tense and earned — dodging its manual 3.6 rad/s Heavy Autocannon bursts & Pincer missiles rewards hard banking and flanking.',
            'Corvette LMB Railgun (1.44 rad/s) is now allowed to shoot at Fighters (no small-craft ban) — watch whether slow-flying straight runs get punished naturally.',
            '3× Fighters (3pt) vs. 1× CIWS Corvette (3pt) feels like a real back-and-forth fight rather than Fighters casually bullying a helpless Corvette (AI sim: Corvette only won 9%).'
          ],
          redFlags: [
            'Corvette feels completely unable to threaten orbiting Fighters now that auto-aim cones & +8 hit bonuses are gone.',
            'Corvette Railgun or Pincer Cruise still snaps onto Fighters unfairly.'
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
          { id: 'fired', label: 'Engage the CIWS Corvette with Autocannon & Rockets', requiredInAuto: true },
          { id: 'hit', label: 'Land hits on the enemy Corvette', requiredInAuto: true },
          { id: 'shield_break', label: 'Crack a Corvette shield quadrant', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'fighter_vs_corv_threat',
            prompt: 'Without auto-aim or +8 hit bonuses, did the CIWS Corvette still feel dangerous to dive in a Fighter?',
            options: ['Tense & fair threat', 'Too easy to bully Corvette', 'Still shredded Fighters too fast']
          },
          {
            id: 'fighter_weapon_feel',
            prompt: 'How did Fighter Autocannon + Assault Rockets feel against the Corvette?',
            options: ['Crisp & punchy', 'Felt too weak vs Corvette', 'Too easy / melted Corvette']
          }
        ]
      },
      {
        id: 'pt_bombers_ion_vs_pincer_frigate',
        title: '4× Bombers (Ion Lead + Thermite Wing) vs. Pincer Frigate',
        tag: '8pt vs 9pt · ION & PINCER',
        focusNote: 'Fly Ion Disruptor (Autocannon + Ion Beam) leading 3 Thermite wingmen vs. Aegis Line Frigate (Railguns + Pincer Cruise + Plasma Battery). Tests reworked Ion Beam through shields, Pincer 0.95 turn rate, and Thermite 34 burn.',
        criteria: {
          lookFor: [
            'Ion Beam stays a live indigo arc even on raised shields: pins shield regen, slows Frigate turrets, fills a charge ring, and fires a lightning strike that fries a mount (~1.8s shielded / ~0.9s exposed) with FRIED! callout & violet sparks.',
            'Enemy Pincer Cruise Missiles (turn 1.15→0.95) fly wide arcs — boosting/jinking across them breaks seeker lock instead of unavoidable U-turns.',
            'Frigate LMB Railguns can now shoot back at Bombers (no small-craft ban) — flanking outside its broadside arc matters.'
          ],
          redFlags: [
            'Ion Beam still feels underwhelming vs. Thermite, or fried turrets / charge rings are hard to read.',
            'Pincer Cruise Missiles still loop back onto your Bomber tail for unavoidable hits.'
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
          { id: 'hit', label: 'Pressure the Frigate with Ion & wingmen', requiredInAuto: true },
          { id: 'shield_break', label: 'Break a Frigate shield quadrant', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'pincer_dodge',
            prompt: 'Could you jink & break lock on enemy Pincer Cruise Missiles (0.95 turn rate) in a Bomber?',
            options: ['Dodgeable with effort', 'Still hits too reliably', 'Too easy to ignore']
          },
          {
            id: 'bomber_ion_feel',
            prompt: 'Did the reworked through-shield Ion Beam feel worthwhile alongside Thermite wingmen?',
            options: ['Cool support role', 'Underwhelming vs Thermite', 'Felt awesome']
          }
        ]
      },
      {
        id: 'pt_corvette_screen_vs_fighters',
        title: 'Corvette Manual MMB vs. 3× Fighters (Corvette Seat)',
        tag: '3pt vs 3pt · MANUAL MMB',
        focusNote: 'Flipped seat from #1! Fly Escort Picket Corvette (Railgun + Pincer + Heavy Autocannon MMB) vs. 3 Fighters. MMB auto-aim cones, hidden +8 Fighter hit bonus, and 6.0 slew are GONE — lead Fighters manually at 3.6 rad/s (2.0 × 1.8) with tighter 0.08 spread.',
        criteria: {
          lookFor: [
            'Pure manual MMB leading (3.6 rad/s slew, 0.08 spread) feels skillful and rewarding against orbiting Fighters without an auto-aim cone.',
            'Heavy Autocannon at 1.15× hull still chews through unshielded Fighters when you stay on target, while letting them swarm you punishes bad positioning.',
            'LMB Railgun can now also be aimed at Fighters (no small-craft ban) if you line up a clean shot.'
          ],
          redFlags: [
            'Manual MMB feels impossible to lead on orbiting Fighters without cone assist or faster slew.',
            '3× Fighters melt the Corvette before you can meaningfully trade back (AI sim dropped to 9%).'
          ],
          metricChecks: [
            { id: 'ciws_primary_work', label: 'Manual Heavy Autocannon (MMB) lands >= 60 dmg on Fighters', metric: 'weaponsDealt.heavy_rotary.totalDmg', op: '>=', value: 60 },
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
          { id: 'fired', label: 'Sweep Fighters manually with MMB Heavy Autocannon', requiredInAuto: true },
          { id: 'hit', label: 'Score manual hits on hostile Fighters', requiredInAuto: true },
          { id: 'kill', label: 'Destroy at least one Fighter', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'corvette_screen',
            prompt: 'Without MMB auto-aim or hidden hit bonuses, did Corvette + Heavy Autocannon still feel like a viable anti-fighter screen?',
            options: ['Strong & fair', 'Too hard to hit Fighters', 'Still melts Fighters']
          },
          {
            id: 'corvette_mmb_feel',
            prompt: 'How did manual MMB aiming (3.6 rad/s slew, 0.08 spread) & capacitor pacing feel?',
            options: ['Crisp & rewarding', 'Turrets too slow / hard to lead', 'Cap drains too fast']
          }
        ]
      },
      {
        id: 'pt_corvette_duel_plasma_vs_rail',
        title: 'Corvette 1v1: Plasma/Ion/Plasma vs. Rail/Pincer/Heavy Auto',
        tag: 'CORVETTE · 2.0 SLEW & HVY AUTO',
        focusNote: 'Fly Ion Duelist (Plasma Cannon + Ion Beam + Plasma Battery MMB) vs. Escort Picket (Railgun + Pincer + Heavy Auto MMB). Retests the v0.19.13 OFF verdict after Heavy Auto 1.15× nerf, equalized 2.0 rad/s Medium turrets, and Ion rework.',
        criteria: {
          lookFor: [
            'Enemy Heavy Autocannon (now 1.15× hull, zero auto-aim cone) no longer insta-shreds bare Corvette hull compared to your Plasma Battery.',
            'Constant Medium turret speed (2.0 rad/s base: Plasma Cannon 1.96, Plasma Battery 1.70, Railgun 1.44 rad/s) feels crisp and fair in close-range Corvette circling.',
            'Reworked Ion Beam visibly jams & fries enemy Corvette mounts even while shields are up.'
          ],
          redFlags: [
            'Enemy Heavy Autocannon still dominates bare Corvette hull damage (>55% share).',
            '2.0 rad/s Medium turret tracking feels sluggish when knife-fighting another Corvette.'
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
            prompt: 'How did Plasma Cannon & 2.0 rad/s Medium turret tracking feel in a Corvette 1v1?',
            options: ['Competitive & punchy', 'Harder to land than Railgun', 'Turrets felt too slow']
          },
          {
            id: 'corv_rmb_mmb',
            prompt: 'After the 1.15× Heavy Auto nerf & Ion rework, how did the Corvette 1v1 matchup feel?',
            options: ['Felt balanced', 'Enemy Heavy Auto still shredded hull', 'Enemy Railgun/Pincer overwhelmed me']
          }
        ]
      },
      {
        id: 'pt_frigate_manual_pd_vs_bombers',
        title: 'CIWS Frigate (Manual PD) vs. 3× Thermite Bombers',
        tag: '9pt vs 6pt · MANUAL PD',
        focusNote: 'Flipped seat! Fly Ironclad Escort Frigate (Railguns + Ion Beam + Heavy Autocannon MMB) vs. 3 Thermite Bombers. Manually sweep incoming rocket salvos with MMB (no auto-aim cone) and watch for PD KILL rings.',
        criteria: {
          lookFor: [
            'Manually sweeping MMB across incoming Thermite salvos shoots down rockets with clear bright PD KILL rings and callouts.',
            'Thermite quadrant burn (reduced 48→34) threatens an exposed shield face without insta-shredding your 9pt Frigate.',
            'LMB Railguns (1.44 rad/s) can now engage diving Bombers when they commit to a straight attack run.'
          ],
          redFlags: [
            'Shooting down incoming Thermite rockets manually with MMB feels nearly impossible without cone assist.',
            '3× Thermite Bombers (6pt) still melt a 9pt CIWS Frigate effortlessly, OR feel completely harmless.'
          ],
          metricChecks: [
            { id: 'player_pd_kills', label: 'Player manually intercepts >= 2 incoming Thermite rockets', metric: 'ordnance.playerMissilesShotDown', op: '>=', value: 2, optionalIfNull: true },
            { id: 'bomber_pressure', label: 'At least 1 Bomber destroyed or brought <= 55% hull', metric: 'fleetEnd.enemyMinHullPct', op: '<=', value: 55 },
            { id: 'frigate_survives', label: 'CIWS Frigate holds out >= 25s against 3 Bombers', metric: 'elapsedSec', op: '>=', value: 25 }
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
          { id: 'fired', label: 'Engage incoming Bombers & rockets with MMB/LMB', requiredInAuto: true },
          { id: 'hit', label: 'Land hits on attacking Bombers', requiredInAuto: true },
          { id: 'kill', label: 'Shoot down a Thermite Bomber', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'manual_pd_feel',
            prompt: 'How did manually shooting down incoming Thermite rockets with MMB (no auto-aim) feel?',
            options: ['Skillful & clear', 'Too hard without cone assist', 'Too easy / PD shreds salvos']
          },
          {
            id: 'thermite_burn_received',
            prompt: 'How threatening did 3× Thermite Bombers (burn 34) feel against your 9pt CIWS Frigate?',
            options: ['Tense & fair', 'Still shredded my hull too fast', 'Too weak / barely felt']
          }
        ]
      },
      {
        id: 'pt_frigate_mmb_plasma_vs_ciws',
        title: 'Frigate 1v1 MMB Split: Plasma Battery vs. Heavy Autocannon',
        tag: 'FRIGATE · MMB ROLE SPLIT',
        focusNote: 'Fly Aegis Line (Railguns + Pincer + Plasma Battery MMB) vs. Ironclad Escort (Railguns + Ion + Heavy Auto MMB). Both Frigates use constant 2.0 rad/s Medium turrets and manual MMB aim.',
        criteria: {
          lookFor: [
            'Plasma Battery (MMB, 1.4× shields) clearly beats nerfed Heavy Autocannon (1.15× hull, no auto-aim) in a Frigate-vs-Frigate warship duel.',
            'Constant 2.0 rad/s Medium tracking makes broadside Railguns (1.44 rad/s) and Plasma Battery (1.70 rad/s) feel weighty and deliberate without lagging unfairly.',
            'Notice enemy Ion Beam jamming/frying your mounts through shields and whether the visual/audio read is clear on the receiving end.'
          ],
          redFlags: [
            'Enemy Heavy Autocannon STILL shreds your Frigate hull faster than your Plasma Battery strips shields.',
            'Plasma Battery MMB feels sluggish or hard to aim manually at 1.70 rad/s.'
          ],
          metricChecks: [
            { id: 'plasma_bat_output', label: 'Player Plasma Battery deals >= 150 total shield/hull dmg', metric: 'weaponsDealt.plasma_battery.totalDmg', op: '>=', value: 150 },
            { id: 'ciws_hull_share', label: 'Enemy Heavy Autocannon stays <= 45% of hull damage taken', metric: 'derived.enemyRotaryHullSharePct', op: '<=', value: 45, optionalIfNull: true },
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
          { id: 'shield_break', label: 'Break a Frigate shield quadrant', requiredInAuto: true },
          { id: 'armor_strip', label: 'Strip enemy Frigate armor plate', requiredInAuto: true },
          { id: 'mount_offline', label: 'Disable an enemy turret', requiredInAuto: false }
        ],
        questions: [
          {
            id: 'mmb_warship_split',
            prompt: 'After the 1.15× Heavy Auto nerf, how did Plasma Battery (MMB) perform vs. Heavy Autocannon?',
            options: ['Plasma Battery felt stronger', 'Heavy Auto still shredded hull too fast', 'About even']
          },
          {
            id: 'frigate_rhythm',
            prompt: 'How did 2.0 rad/s Medium turret tracking & manual MMB feel to juggle on a Frigate?',
            options: ['Weighty & intuitive', 'A bit busy / clunky', 'Turrets felt too slow']
          }
        ]
      },
      {
        id: 'pt_frigate_vs_corvette_pack',
        title: 'Frigate Broadside vs. 3× Corvettes (9pt Parity)',
        tag: '9pt vs 9pt · WOLFPACK',
        focusNote: 'Fly Ion Guardian Frigate (Plasma Cannons + reworked Ion Beam + Plasma Battery MMB) vs. 3 mixed Corvettes. Retests the v0.19.13 OFF wolfpack now that Corvettes have 1.15× Heavy Auto, slower 2.0 turrets, and zero auto-aim.',
        criteria: {
          lookFor: [
            '1× Frigate (9pt) vs. 3× Corvettes (9pt) feels tense and winnable when you rotate fresh shield faces and focus Corvettes down one by one.',
            'Reworked Ion Beam visibly jams & fries flanking Corvette turrets even through shields, buying real breathing room.',
            'Frigate survives well past 25s instead of getting melted in 15–25s by 3 Corvettes.'
          ],
          redFlags: [
            '3× Corvettes still melt your Frigate in <25s even after the Heavy Autocannon nerf.',
            'Ion Beam is still hard to hold on circling Corvettes or its impact feels too subtle.'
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
            prompt: 'How did 1× Frigate (9pt) vs. 3× Corvettes (9pt) feel after the Heavy Auto & turret changes?',
            options: ['Close & winnable', 'Corvettes still melt Frigate too fast', 'Frigate crushed them']
          },
          {
            id: 'ion_beam_feel',
            prompt: 'How did the reworked through-shield Ion Beam feel against flanking Corvettes?',
            options: ['Rewarding & clear', 'Hard to keep on target', 'Impact still too subtle']
          }
        ]
      }
    ]
  };
})(window);
