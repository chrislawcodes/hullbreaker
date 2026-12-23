(function (global) {
  'use strict';
  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  HB.Data = HB.Data || {};
  /**
   * Auto-generated AI Playtest Baseline & Blind Human-Feel Predictions.
   * Generated BEFORE human playtesting by `python3 tools/run_playtest_suite.py --save-baseline`.
   */
  HB.Data.PLAYTEST_AI_BASELINE = {
  "schema": "bitter_orbit_ai_baseline_v1",
  "generatedAt": "2026-12-23T06:25:48Z",
  "buildTag": "v0.19.18-playtest-manual-gunnery",
  "version": "0.19.18",
  "playlistId": "focus_v0_19_18_manual_aim_no_class_rules",
  "playlistTitle": "Manual Gunnery, Constant Turret Tracking & Zero Class Rules",
  "scenarios": {
    "pt_corvette_screen_vs_fighters": {
      "scenarioId": "pt_corvette_screen_vs_fighters",
      "title": "Corvette Manual MMB vs. 3\u00d7 Fighters",
      "passed": true,
      "outcome": "auto_complete",
      "elapsedSec": 32.3,
      "playerHullEndPct": 85,
      "milestones": {
        "fired": true,
        "hit": true,
        "kill": false
      },
      "counts": {
        "shotsFired": 447,
        "hitsLanded": 20,
        "shieldBreaks": 4,
        "armorStrips": 2,
        "mountsDisabled": 0,
        "partsDetached": 1,
        "partsShattered": 0,
        "enemiesKilled": 0,
        "nanEvents": 0
      },
      "timings": {
        "firstShotSec": 10.6,
        "firstHitSec": 11.6,
        "firstShieldBreakSec": 29.2,
        "firstArmorStripSec": 30.1,
        "firstMountOfflineSec": null,
        "firstShearSec": 32.3,
        "firstKillSec": null
      },
      "telemetry": {
        "loadouts": {
          "player": {
            "hull": "corvette_mk1",
            "preset": "escort_flak",
            "weapons": [
              "railgun",
              "flanker_missiles",
              "heavy_rotary",
              "heavy_rotary"
            ]
          },
          "enemies": [
            {
              "hull": "fighter_mk1",
              "preset": null,
              "weapons": [
                "ballistic_stream",
                "dumbfire_rocket"
              ]
            },
            {
              "hull": "fighter_mk1",
              "preset": null,
              "weapons": [
                "ballistic_stream",
                "dumbfire_rocket"
              ]
            },
            {
              "hull": "fighter_mk1",
              "preset": null,
              "weapons": [
                "shrapnel_cone",
                "swarm_missile"
              ]
            }
          ]
        },
        "fleetEnd": {
          "playerHullPct": 85,
          "allyAlive": 1,
          "allyTotal": 1,
          "enemyAlive": 3,
          "enemyTotal": 3,
          "enemyAvgHullPct": 60.2,
          "enemyMinHullPct": 32.1
        },
        "weaponsDealt": {
          "flanker_missiles": {
            "shots": 2,
            "hits": 5,
            "hitPct": 100,
            "shieldDmg": 0,
            "armorDmg": 0,
            "hullDmg": 40,
            "totalDmg": 40,
            "shieldBreaks": 0,
            "kills": 0
          },
          "railgun": {
            "shots": 3,
            "hits": 1,
            "hitPct": 33.3,
            "shieldDmg": 0,
            "armorDmg": 0,
            "hullDmg": 92,
            "totalDmg": 92,
            "shieldBreaks": 0,
            "kills": 0
          },
          "heavy_rotary": {
            "shots": 87,
            "hits": 14,
            "hitPct": 16.1,
            "shieldDmg": 0,
            "armorDmg": 0,
            "hullDmg": 154,
            "totalDmg": 154,
            "shieldBreaks": 0,
            "kills": 0
          }
        },
        "weaponsTaken": {
          "ballistic_stream": {
            "hits": 16,
            "shieldDmg": 50,
            "armorDmg": 17,
            "hullDmg": 26,
            "totalDmg": 93,
            "shieldBreaks": 0
          },
          "swarm_missile": {
            "hits": 11,
            "shieldDmg": 83,
            "armorDmg": 0,
            "hullDmg": 0,
            "totalDmg": 83,
            "shieldBreaks": 0
          },
          "dumbfire_rocket": {
            "hits": 5,
            "shieldDmg": 45,
            "armorDmg": 48,
            "hullDmg": 20,
            "totalDmg": 113,
            "shieldBreaks": 4
          }
        },
        "ordnance": {
          "thermiteFired": 0,
          "thermitePdKills": 0,
          "thermitePdInterceptPct": null,
          "enemyThermiteFired": 0,
          "enemyThermitePdKills": 0,
          "enemyThermitePdInterceptPct": null,
          "enemyPincerFired": 0,
          "enemyPincerHits": 0,
          "enemyPincerHitPct": null,
          "playerMissilesShotDown": 19,
          "allyFired": {
            "flanker_missiles": 20
          },
          "allyIntercepted": {
            "flanker_missiles": 1
          },
          "enemyFired": {
            "swarm_missile": 20,
            "dumbfire_rocket": 32
          },
          "enemyIntercepted": {
            "swarm_missile": 5,
            "dumbfire_rocket": 14
          }
        },
        "specials": {
          "quadBurnDmgDealt": 0,
          "quadBurnDmgTaken": 0,
          "ionMountsDisabled": 0
        },
        "pacing": {
          "firstContactSec": 11.6,
          "avgCombatDistM": 1922,
          "minCombatDistM": 138,
          "p50DistM": 665
        },
        "controls": {
          "shieldModeSec": {
            "balanced": 21.9,
            "high_shields": 0,
            "high_engines": 10.4
          },
          "qShifts": 6,
          "boostSec": 5.3,
          "lmbShots": 3,
          "rmbShots": 2,
          "mmbShots": 87,
          "secCapFireSec": 6.3,
          "secCapLockouts": 0,
          "playerMissilesShotDown": 19
        },
        "perf": {
          "avgFps": null,
          "minFps": null
        },
        "derived": {
          "enemyRotaryHullSharePct": 0,
          "playerRotaryVsLmbRatio": null,
          "ionImpactScore": 0
        }
      },
      "criteriaEval": {
        "passedCount": 3,
        "failedCount": 0,
        "skippedCount": 0,
        "totalCount": 3,
        "items": [
          {
            "id": "ciws_primary_work",
            "label": "Manual Heavy Autocannon (MMB) lands >= 60 dmg on Fighters",
            "metric": "weaponsDealt.heavy_rotary.totalDmg",
            "op": ">=",
            "target": 60,
            "actual": 154,
            "status": "pass"
          },
          {
            "id": "fighter_pressure",
            "label": "At least 1 Fighter killed or damaged below 60% hull",
            "metric": "fleetEnd.enemyMinHullPct",
            "op": "<=",
            "target": 60,
            "actual": 32.1,
            "status": "pass"
          },
          {
            "id": "corvette_survives",
            "label": "Corvette holds out at least 20s against 3 Fighters",
            "metric": "elapsedSec",
            "op": ">=",
            "target": 20,
            "actual": 32.3,
            "status": "pass"
          }
        ]
      },
      "errors": [],
      "aiPredictedVerdict": "tweak",
      "aiPredictedAnswers": {
        "corvette_screen": "Strong & fair",
        "corvette_mmb_feel": "Crisp & rewarding"
      },
      "aiReasoning": "Criteria clean, no dominance flags (32.3s, shd:4, kill:0). Calibrated toward 2 prior human run(s) (avg 2.3)."
    },
    "pt_frigate_manual_pd_vs_bombers": {
      "scenarioId": "pt_frigate_manual_pd_vs_bombers",
      "title": "CIWS Frigate (Manual PD) vs. 3\u00d7 Thermite Bombers",
      "passed": true,
      "outcome": "auto_complete",
      "elapsedSec": 25.5,
      "playerHullEndPct": 100,
      "milestones": {
        "fired": true,
        "hit": true,
        "kill": false
      },
      "counts": {
        "shotsFired": 481,
        "hitsLanded": 399,
        "shieldBreaks": 0,
        "armorStrips": 0,
        "mountsDisabled": 0,
        "partsDetached": 3,
        "partsShattered": 0,
        "enemiesKilled": 0,
        "nanEvents": 0
      },
      "timings": {
        "firstShotSec": 11.2,
        "firstHitSec": 11.7,
        "firstShieldBreakSec": null,
        "firstArmorStripSec": null,
        "firstMountOfflineSec": null,
        "firstShearSec": 13.6,
        "firstKillSec": null
      },
      "telemetry": {
        "loadouts": {
          "player": {
            "hull": "frigate_mk1",
            "preset": "lance_escort",
            "weapons": [
              "heavy_rotary",
              "heavy_rotary",
              "siphon_tether",
              "railgun",
              "railgun"
            ]
          },
          "enemies": [
            {
              "hull": "bomber_mk1",
              "preset": null,
              "weapons": [
                "ballistic_stream",
                "rocket_salvo"
              ]
            },
            {
              "hull": "bomber_mk1",
              "preset": null,
              "weapons": [
                "ballistic_stream",
                "rocket_salvo"
              ]
            },
            {
              "hull": "bomber_mk1",
              "preset": null,
              "weapons": [
                "ballistic_stream",
                "rocket_salvo"
              ]
            }
          ]
        },
        "fleetEnd": {
          "playerHullPct": 100,
          "allyAlive": 1,
          "allyTotal": 1,
          "enemyAlive": 3,
          "enemyTotal": 3,
          "enemyAvgHullPct": 51.2,
          "enemyMinHullPct": 46.1
        },
        "weaponsDealt": {
          "heavy_rotary": {
            "shots": 43,
            "hits": 16,
            "hitPct": 37.2,
            "shieldDmg": 0,
            "armorDmg": 0,
            "hullDmg": 240,
            "totalDmg": 240,
            "shieldBreaks": 0,
            "kills": 0
          },
          "siphon_tether": {
            "shots": 0,
            "hits": 0,
            "hitPct": 0,
            "shieldDmg": 0,
            "armorDmg": 0,
            "hullDmg": 98,
            "totalDmg": 98,
            "shieldBreaks": 0,
            "kills": 0
          },
          "railgun": {
            "shots": 1,
            "hits": 1,
            "hitPct": 100,
            "shieldDmg": 0,
            "armorDmg": 0,
            "hullDmg": 131,
            "totalDmg": 131,
            "shieldBreaks": 0,
            "kills": 0
          }
        },
        "weaponsTaken": {
          "rocket_salvo": {
            "hits": 7,
            "shieldDmg": 187,
            "armorDmg": 50,
            "hullDmg": 0,
            "totalDmg": 237,
            "shieldBreaks": 0
          },
          "quad_burn": {
            "hits": 5,
            "shieldDmg": 39,
            "armorDmg": 26,
            "hullDmg": 0,
            "totalDmg": 65,
            "shieldBreaks": 0
          },
          "ballistic_stream": {
            "hits": 3,
            "shieldDmg": 15,
            "armorDmg": 0,
            "hullDmg": 0,
            "totalDmg": 15,
            "shieldBreaks": 0
          }
        },
        "ordnance": {
          "thermiteFired": 0,
          "thermitePdKills": 0,
          "thermitePdInterceptPct": null,
          "enemyThermiteFired": 16,
          "enemyThermitePdKills": 5,
          "enemyThermitePdInterceptPct": 31.3,
          "enemyPincerFired": 0,
          "enemyPincerHits": 0,
          "enemyPincerHitPct": null,
          "playerMissilesShotDown": 5,
          "allyFired": {},
          "allyIntercepted": {},
          "enemyFired": {
            "rocket_salvo": 16
          },
          "enemyIntercepted": {
            "rocket_salvo": 5
          }
        },
        "specials": {
          "quadBurnDmgDealt": 0,
          "quadBurnDmgTaken": 65,
          "ionMountsDisabled": 5
        },
        "pacing": {
          "firstContactSec": 11.7,
          "avgCombatDistM": 1982,
          "minCombatDistM": 249,
          "p50DistM": 833
        },
        "controls": {
          "shieldModeSec": {
            "balanced": 12.8,
            "high_shields": 0,
            "high_engines": 12.7
          },
          "qShifts": 4,
          "boostSec": 0.3,
          "lmbShots": 1,
          "rmbShots": 0,
          "mmbShots": 43,
          "secCapFireSec": 4.6,
          "secCapLockouts": 0,
          "playerMissilesShotDown": 5
        },
        "perf": {
          "avgFps": null,
          "minFps": null
        },
        "derived": {
          "enemyRotaryHullSharePct": null,
          "playerRotaryVsLmbRatio": null,
          "ionImpactScore": 6
        }
      },
      "criteriaEval": {
        "passedCount": 3,
        "failedCount": 0,
        "skippedCount": 0,
        "totalCount": 3,
        "items": [
          {
            "id": "player_pd_kills",
            "label": "Player manually intercepts >= 2 incoming Thermite rockets",
            "metric": "ordnance.playerMissilesShotDown",
            "op": ">=",
            "target": 2,
            "actual": 5,
            "status": "pass"
          },
          {
            "id": "bomber_pressure",
            "label": "At least 1 Bomber destroyed or brought <= 55% hull",
            "metric": "fleetEnd.enemyMinHullPct",
            "op": "<=",
            "target": 55,
            "actual": 46.1,
            "status": "pass"
          },
          {
            "id": "frigate_survives",
            "label": "CIWS Frigate holds out >= 25s against 3 Bombers",
            "metric": "elapsedSec",
            "op": ">=",
            "target": 25,
            "actual": 25.5,
            "status": "pass"
          }
        ]
      },
      "errors": [],
      "aiPredictedVerdict": "great",
      "aiPredictedAnswers": {
        "manual_pd_feel": "Skillful & clear",
        "thermite_burn_received": "Tense & fair"
      },
      "aiReasoning": "Criteria clean, no dominance flags (25.5s, shd:0, kill:0)."
    },
    "pt_bombers_ion_vs_pincer_frigate": {
      "scenarioId": "pt_bombers_ion_vs_pincer_frigate",
      "title": "4\u00d7 Bombers (Ion Lead + Thermite Wing) vs. Pincer Frigate",
      "passed": true,
      "outcome": "auto_complete",
      "elapsedSec": 30,
      "playerHullEndPct": 18,
      "milestones": {
        "fired": true,
        "hit": true,
        "shield_break": true
      },
      "counts": {
        "shotsFired": 18,
        "hitsLanded": 69,
        "shieldBreaks": 1,
        "armorStrips": 1,
        "mountsDisabled": 0,
        "partsDetached": 3,
        "partsShattered": 0,
        "enemiesKilled": 0,
        "nanEvents": 0
      },
      "timings": {
        "firstShotSec": 12.8,
        "firstHitSec": 13.2,
        "firstShieldBreakSec": 15,
        "firstArmorStripSec": 16,
        "firstMountOfflineSec": null,
        "firstShearSec": 13.8,
        "firstKillSec": null
      },
      "telemetry": {
        "loadouts": {
          "player": {
            "hull": "bomber_mk1",
            "preset": "shield_breaker",
            "weapons": [
              "ballistic_stream",
              "siphon_tether"
            ]
          },
          "enemies": [
            {
              "hull": "frigate_mk1",
              "preset": null,
              "weapons": [
                "plasma_battery",
                "plasma_battery",
                "flanker_missiles",
                "railgun",
                "railgun"
              ]
            }
          ]
        },
        "fleetEnd": {
          "playerHullPct": 18,
          "allyAlive": 4,
          "allyTotal": 4,
          "enemyAlive": 1,
          "enemyTotal": 1,
          "enemyAvgHullPct": 94.6,
          "enemyMinHullPct": 94.6
        },
        "weaponsDealt": {
          "ballistic_stream": {
            "shots": 2,
            "hits": 5,
            "hitPct": 100,
            "shieldDmg": 25,
            "armorDmg": 0,
            "hullDmg": 0,
            "totalDmg": 25,
            "shieldBreaks": 0,
            "kills": 0
          },
          "siphon_tether": {
            "shots": 0,
            "hits": 0,
            "hitPct": 0,
            "shieldDmg": 3,
            "armorDmg": 0,
            "hullDmg": 0,
            "totalDmg": 3,
            "shieldBreaks": 0,
            "kills": 0
          }
        },
        "weaponsTaken": {
          "plasma_battery": {
            "hits": 8,
            "shieldDmg": 0,
            "armorDmg": 0,
            "hullDmg": 152,
            "totalDmg": 152,
            "shieldBreaks": 0
          },
          "flanker_missiles": {
            "hits": 2,
            "shieldDmg": 0,
            "armorDmg": 0,
            "hullDmg": 16,
            "totalDmg": 16,
            "shieldBreaks": 0
          }
        },
        "ordnance": {
          "thermiteFired": 12,
          "thermitePdKills": 2,
          "thermitePdInterceptPct": 16.7,
          "enemyThermiteFired": 0,
          "enemyThermitePdKills": 0,
          "enemyThermitePdInterceptPct": null,
          "enemyPincerFired": 20,
          "enemyPincerHits": 8,
          "enemyPincerHitPct": 40,
          "playerMissilesShotDown": 1,
          "allyFired": {
            "rocket_salvo": 12
          },
          "allyIntercepted": {
            "rocket_salvo": 2
          },
          "enemyFired": {
            "flanker_missiles": 20
          },
          "enemyIntercepted": {
            "flanker_missiles": 4
          }
        },
        "specials": {
          "quadBurnDmgDealt": 38,
          "quadBurnDmgTaken": 0,
          "ionMountsDisabled": 0
        },
        "pacing": {
          "firstContactSec": 12.8,
          "avgCombatDistM": 2271,
          "minCombatDistM": 264,
          "p50DistM": 1883
        },
        "controls": {
          "shieldModeSec": {
            "balanced": 0,
            "high_shields": 0,
            "high_engines": 0
          },
          "qShifts": 0,
          "boostSec": 3.8,
          "lmbShots": 2,
          "rmbShots": 0,
          "mmbShots": 0,
          "secCapFireSec": 0,
          "secCapLockouts": 0,
          "playerMissilesShotDown": 1
        },
        "perf": {
          "avgFps": null,
          "minFps": null
        },
        "derived": {
          "enemyRotaryHullSharePct": 0,
          "playerRotaryVsLmbRatio": null,
          "ionImpactScore": 0
        }
      },
      "criteriaEval": {
        "passedCount": 0,
        "failedCount": 4,
        "skippedCount": 0,
        "totalCount": 4,
        "items": [
          {
            "id": "pincer_dodgeable",
            "label": "Enemy Pincer Cruise hit rate on Bombers <= 30%",
            "metric": "ordnance.enemyPincerHitPct",
            "op": "<=",
            "target": 30,
            "actual": 40,
            "status": "fail"
          },
          {
            "id": "ion_contributed",
            "label": "Player Ion Beam deals shield/hull pressure",
            "metric": "weaponsDealt.siphon_tether.totalDmg",
            "op": ">=",
            "target": 15,
            "actual": 3,
            "status": "fail"
          },
          {
            "id": "ion_fries",
            "label": "Ion Beam fries at least 1 Frigate mount",
            "metric": "specials.ionMountsDisabled",
            "op": ">=",
            "target": 1,
            "actual": 0,
            "status": "fail"
          },
          {
            "id": "frigate_damaged",
            "label": "Frigate loses shields or >=25% hull",
            "metric": "fleetEnd.enemyMinHullPct",
            "op": "<=",
            "target": 85,
            "actual": 94.6,
            "status": "fail"
          }
        ]
      },
      "errors": [],
      "aiPredictedVerdict": "off",
      "aiPredictedAnswers": {
        "pincer_dodge": "Still hits too reliably",
        "bomber_ion_feel": "Cool support role"
      },
      "aiReasoning": "4 objective criteria miss(es). Enemy plasma_battery dealt 90% of hull damage (humans flag single-weapon shredding)."
    },
    "pt_corvette_duel_plasma_vs_rail": {
      "scenarioId": "pt_corvette_duel_plasma_vs_rail",
      "title": "Corvette 1v1: Plasma/Ion/Plasma vs. Rail/Pincer/Heavy Auto",
      "passed": true,
      "outcome": "auto_complete",
      "elapsedSec": 14,
      "playerHullEndPct": 6,
      "milestones": {
        "fired": true,
        "shield_break": true,
        "kill": false
      },
      "counts": {
        "shotsFired": 185,
        "hitsLanded": 44,
        "shieldBreaks": 4,
        "armorStrips": 2,
        "mountsDisabled": 3,
        "partsDetached": 0,
        "partsShattered": 1,
        "enemiesKilled": 0,
        "nanEvents": 0
      },
      "timings": {
        "firstShotSec": 7.8,
        "firstHitSec": 8.7,
        "firstShieldBreakSec": 8.7,
        "firstArmorStripSec": 8.8,
        "firstMountOfflineSec": 9,
        "firstShearSec": 9.3,
        "firstKillSec": null
      },
      "telemetry": {
        "loadouts": {
          "player": {
            "hull": "corvette_mk1",
            "preset": "siphon_duelist",
            "weapons": [
              "plasma_bolt",
              "siphon_tether",
              "plasma_battery",
              "plasma_battery"
            ]
          },
          "enemies": [
            {
              "hull": "corvette_mk1",
              "preset": null,
              "weapons": [
                "railgun",
                "flanker_missiles",
                "heavy_rotary",
                "heavy_rotary"
              ]
            }
          ]
        },
        "fleetEnd": {
          "playerHullPct": 6,
          "allyAlive": 1,
          "allyTotal": 1,
          "enemyAlive": 1,
          "enemyTotal": 1,
          "enemyAvgHullPct": 80.2,
          "enemyMinHullPct": 80.2
        },
        "weaponsDealt": {
          "plasma_battery": {
            "shots": 7,
            "hits": 13,
            "hitPct": 100,
            "shieldDmg": 112,
            "armorDmg": 18,
            "hullDmg": 78,
            "totalDmg": 208,
            "shieldBreaks": 1,
            "kills": 0
          },
          "plasma_bolt": {
            "shots": 1,
            "hits": 2,
            "hitPct": 100,
            "shieldDmg": 38,
            "armorDmg": 42,
            "hullDmg": 2,
            "totalDmg": 82,
            "shieldBreaks": 1,
            "kills": 0
          },
          "siphon_tether": {
            "shots": 0,
            "hits": 0,
            "hitPct": 0,
            "shieldDmg": 0,
            "armorDmg": 0,
            "hullDmg": 7,
            "totalDmg": 7,
            "shieldBreaks": 0,
            "kills": 0
          }
        },
        "weaponsTaken": {
          "railgun": {
            "hits": 1,
            "shieldDmg": 46,
            "armorDmg": 29,
            "hullDmg": 0,
            "totalDmg": 75,
            "shieldBreaks": 1
          },
          "heavy_rotary": {
            "hits": 32,
            "shieldDmg": 34,
            "armorDmg": 5,
            "hullDmg": 280,
            "totalDmg": 319,
            "shieldBreaks": 0
          },
          "flanker_missiles": {
            "hits": 5,
            "shieldDmg": 37,
            "armorDmg": 1,
            "hullDmg": 0,
            "totalDmg": 38,
            "shieldBreaks": 1
          }
        },
        "ordnance": {
          "thermiteFired": 0,
          "thermitePdKills": 0,
          "thermitePdInterceptPct": null,
          "enemyThermiteFired": 0,
          "enemyThermitePdKills": 0,
          "enemyThermitePdInterceptPct": null,
          "enemyPincerFired": 10,
          "enemyPincerHits": 5,
          "enemyPincerHitPct": 50,
          "playerMissilesShotDown": 1,
          "allyFired": {},
          "allyIntercepted": {},
          "enemyFired": {
            "flanker_missiles": 10
          },
          "enemyIntercepted": {
            "flanker_missiles": 1
          }
        },
        "specials": {
          "quadBurnDmgDealt": 0,
          "quadBurnDmgTaken": 0,
          "ionMountsDisabled": 0
        },
        "pacing": {
          "firstContactSec": 8.7,
          "avgCombatDistM": 2512,
          "minCombatDistM": 210,
          "p50DistM": 1787
        },
        "controls": {
          "shieldModeSec": {
            "balanced": 8,
            "high_shields": 0,
            "high_engines": 6
          },
          "qShifts": 2,
          "boostSec": 2.7,
          "lmbShots": 1,
          "rmbShots": 0,
          "mmbShots": 7,
          "secCapFireSec": 0.1,
          "secCapLockouts": 2,
          "playerMissilesShotDown": 1
        },
        "perf": {
          "avgFps": null,
          "minFps": null
        },
        "derived": {
          "enemyRotaryHullSharePct": 100,
          "playerRotaryVsLmbRatio": 0,
          "ionImpactScore": 0
        }
      },
      "criteriaEval": {
        "passedCount": 2,
        "failedCount": 1,
        "skippedCount": 0,
        "totalCount": 3,
        "items": [
          {
            "id": "no_instant_delete",
            "label": "Corvette 1v1 lasts >= 12s (not a 5s burst delete)",
            "metric": "elapsedSec",
            "op": ">=",
            "target": 12,
            "actual": 14,
            "status": "pass"
          },
          {
            "id": "plasma_cannon_lands",
            "label": "Plasma Cannon lands solid hits on rival Corvette",
            "metric": "weaponsDealt.plasma_bolt.totalDmg",
            "op": ">=",
            "target": 50,
            "actual": 82,
            "status": "pass"
          },
          {
            "id": "enemy_ciws_not_dominant",
            "label": "Enemy Heavy Autocannon accounts for <= 55% of hull damage taken",
            "metric": "derived.enemyRotaryHullSharePct",
            "op": "<=",
            "target": 55,
            "actual": 100,
            "status": "fail"
          }
        ]
      },
      "errors": [],
      "aiPredictedVerdict": "off",
      "aiPredictedAnswers": {
        "corv_lmb_feel": "Competitive & punchy",
        "corv_rmb_mmb": "Enemy Heavy Auto still shredded hull"
      },
      "aiReasoning": "1 objective criteria miss(es). Enemy heavy_rotary dealt 100% of hull damage (humans flag single-weapon shredding). Calibrated toward 1 prior human run(s) (avg 1.0)."
    },
    "pt_frigate_mmb_plasma_vs_ciws": {
      "scenarioId": "pt_frigate_mmb_plasma_vs_ciws",
      "title": "Frigate 1v1 MMB Split: Plasma Battery vs. Heavy Autocannon",
      "passed": true,
      "outcome": "auto_complete",
      "elapsedSec": 22.9,
      "playerHullEndPct": 98,
      "milestones": {
        "shield_break": true,
        "armor_strip": true,
        "mount_offline": false
      },
      "counts": {
        "shotsFired": 300,
        "hitsLanded": 32,
        "shieldBreaks": 3,
        "armorStrips": 2,
        "mountsDisabled": 0,
        "partsDetached": 1,
        "partsShattered": 0,
        "enemiesKilled": 0,
        "nanEvents": 0
      },
      "timings": {
        "firstShotSec": 9.8,
        "firstHitSec": 10.7,
        "firstShieldBreakSec": 11.9,
        "firstArmorStripSec": 18.6,
        "firstMountOfflineSec": null,
        "firstShearSec": 22.9,
        "firstKillSec": null
      },
      "telemetry": {
        "loadouts": {
          "player": {
            "hull": "frigate_mk1",
            "preset": "broadside_brawler",
            "weapons": [
              "plasma_battery",
              "plasma_battery",
              "flanker_missiles",
              "railgun",
              "railgun"
            ]
          },
          "enemies": [
            {
              "hull": "frigate_mk1",
              "preset": null,
              "weapons": [
                "heavy_rotary",
                "heavy_rotary",
                "siphon_tether",
                "railgun",
                "railgun"
              ]
            }
          ]
        },
        "fleetEnd": {
          "playerHullPct": 98,
          "allyAlive": 1,
          "allyTotal": 1,
          "enemyAlive": 1,
          "enemyTotal": 1,
          "enemyAvgHullPct": 99.6,
          "enemyMinHullPct": 99.6
        },
        "weaponsDealt": {
          "flanker_missiles": {
            "shots": 2,
            "hits": 10,
            "hitPct": 100,
            "shieldDmg": 71,
            "armorDmg": 9,
            "hullDmg": 0,
            "totalDmg": 80,
            "shieldBreaks": 0,
            "kills": 0
          },
          "plasma_battery": {
            "shots": 10,
            "hits": 21,
            "hitPct": 100,
            "shieldDmg": 424,
            "armorDmg": 92,
            "hullDmg": 6,
            "totalDmg": 522,
            "shieldBreaks": 1,
            "kills": 0
          },
          "railgun": {
            "shots": 1,
            "hits": 1,
            "hitPct": 100,
            "shieldDmg": 29,
            "armorDmg": 82,
            "hullDmg": 0,
            "totalDmg": 111,
            "shieldBreaks": 1,
            "kills": 0
          }
        },
        "weaponsTaken": {
          "heavy_rotary": {
            "hits": 44,
            "shieldDmg": 340,
            "armorDmg": 4,
            "hullDmg": 0,
            "totalDmg": 344,
            "shieldBreaks": 1
          },
          "siphon_tether": {
            "hits": 0,
            "shieldDmg": 22,
            "armorDmg": 0,
            "hullDmg": 0,
            "totalDmg": 22,
            "shieldBreaks": 0
          },
          "railgun": {
            "hits": 1,
            "shieldDmg": 0,
            "armorDmg": 99,
            "hullDmg": 21,
            "totalDmg": 120,
            "shieldBreaks": 0
          }
        },
        "ordnance": {
          "thermiteFired": 0,
          "thermitePdKills": 0,
          "thermitePdInterceptPct": null,
          "enemyThermiteFired": 0,
          "enemyThermitePdKills": 0,
          "enemyThermitePdInterceptPct": null,
          "enemyPincerFired": 0,
          "enemyPincerHits": 0,
          "enemyPincerHitPct": null,
          "playerMissilesShotDown": 0,
          "allyFired": {
            "flanker_missiles": 20
          },
          "allyIntercepted": {
            "flanker_missiles": 5
          },
          "enemyFired": {},
          "enemyIntercepted": {}
        },
        "specials": {
          "quadBurnDmgDealt": 0,
          "quadBurnDmgTaken": 0,
          "ionMountsDisabled": 0
        },
        "pacing": {
          "firstContactSec": 10.7,
          "avgCombatDistM": 2032,
          "minCombatDistM": 437,
          "p50DistM": 745
        },
        "controls": {
          "shieldModeSec": {
            "balanced": 11.9,
            "high_shields": 0,
            "high_engines": 11
          },
          "qShifts": 2,
          "boostSec": 0.3,
          "lmbShots": 1,
          "rmbShots": 2,
          "mmbShots": 10,
          "secCapFireSec": 0.2,
          "secCapLockouts": 3,
          "playerMissilesShotDown": 0
        },
        "perf": {
          "avgFps": null,
          "minFps": null
        },
        "derived": {
          "enemyRotaryHullSharePct": 0,
          "playerRotaryVsLmbRatio": null,
          "ionImpactScore": 0
        }
      },
      "criteriaEval": {
        "passedCount": 3,
        "failedCount": 0,
        "skippedCount": 0,
        "totalCount": 3,
        "items": [
          {
            "id": "plasma_bat_output",
            "label": "Player Plasma Battery deals >= 150 total shield/hull dmg",
            "metric": "weaponsDealt.plasma_battery.totalDmg",
            "op": ">=",
            "target": 150,
            "actual": 522,
            "status": "pass"
          },
          {
            "id": "ciws_hull_share",
            "label": "Enemy Heavy Autocannon stays <= 45% of hull damage taken",
            "metric": "derived.enemyRotaryHullSharePct",
            "op": "<=",
            "target": 45,
            "actual": 0,
            "status": "pass"
          },
          {
            "id": "shield_break_pacing",
            "label": "First shield break occurs within 25s of contact",
            "metric": "timings.firstShieldBreakSec",
            "op": "<=",
            "target": 25,
            "actual": 11.9,
            "status": "pass"
          }
        ]
      },
      "errors": [],
      "aiPredictedVerdict": "tweak",
      "aiPredictedAnswers": {
        "mmb_warship_split": "About even",
        "frigate_rhythm": "A bit busy / clunky"
      },
      "aiReasoning": "Enemy railgun dealt 100% of hull damage (humans flag single-weapon shredding)."
    },
    "pt_frigate_vs_corvette_pack": {
      "scenarioId": "pt_frigate_vs_corvette_pack",
      "title": "Frigate Broadside vs. 3\u00d7 Corvettes (9pt Parity)",
      "passed": true,
      "outcome": "defeat",
      "elapsedSec": 22.4,
      "playerHullEndPct": 0,
      "milestones": {
        "shield_break": true,
        "kill": false,
        "mount_offline": true
      },
      "counts": {
        "shotsFired": 326,
        "hitsLanded": 97,
        "shieldBreaks": 8,
        "armorStrips": 6,
        "mountsDisabled": 4,
        "partsDetached": 3,
        "partsShattered": 0,
        "enemiesKilled": 0,
        "nanEvents": 0
      },
      "timings": {
        "firstShotSec": 9.1,
        "firstHitSec": 9.9,
        "firstShieldBreakSec": 9.9,
        "firstArmorStripSec": 10.5,
        "firstMountOfflineSec": 11,
        "firstShearSec": 15.8,
        "firstKillSec": null
      },
      "telemetry": {
        "loadouts": {
          "player": {
            "hull": "frigate_mk1",
            "preset": "beam_guardian",
            "weapons": [
              "plasma_battery",
              "plasma_battery",
              "siphon_tether",
              "plasma_bolt",
              "plasma_bolt"
            ]
          },
          "enemies": [
            {
              "hull": "corvette_mk1",
              "preset": null,
              "weapons": [
                "plasma_bolt",
                "siphon_tether",
                "plasma_battery",
                "plasma_battery"
              ]
            },
            {
              "hull": "corvette_mk1",
              "preset": null,
              "weapons": [
                "railgun",
                "siphon_tether",
                "plasma_battery",
                "plasma_battery"
              ]
            },
            {
              "hull": "corvette_mk1",
              "preset": null,
              "weapons": [
                "railgun",
                "siphon_tether",
                "plasma_battery",
                "plasma_battery"
              ]
            }
          ]
        },
        "fleetEnd": {
          "playerHullPct": 0,
          "allyAlive": 0,
          "allyTotal": 1,
          "enemyAlive": 3,
          "enemyTotal": 3,
          "enemyAvgHullPct": 96.2,
          "enemyMinHullPct": 93.8
        },
        "weaponsDealt": {
          "plasma_battery": {
            "shots": 9,
            "hits": 11,
            "hitPct": 100,
            "shieldDmg": 183,
            "armorDmg": 55,
            "hullDmg": 27,
            "totalDmg": 265,
            "shieldBreaks": 3,
            "kills": 0
          },
          "siphon_tether": {
            "shots": 0,
            "hits": 0,
            "hitPct": 0,
            "shieldDmg": 0,
            "armorDmg": 16,
            "hullDmg": 0,
            "totalDmg": 16,
            "shieldBreaks": 0,
            "kills": 0
          },
          "plasma_bolt": {
            "shots": 1,
            "hits": 2,
            "hitPct": 100,
            "shieldDmg": 60,
            "armorDmg": 51,
            "hullDmg": 7,
            "totalDmg": 118,
            "shieldBreaks": 1,
            "kills": 0
          }
        },
        "weaponsTaken": {
          "plasma_bolt": {
            "hits": 4,
            "shieldDmg": 103,
            "armorDmg": 5,
            "hullDmg": 75,
            "totalDmg": 183,
            "shieldBreaks": 0
          },
          "plasma_battery": {
            "hits": 90,
            "shieldDmg": 404,
            "armorDmg": 81,
            "hullDmg": 837,
            "totalDmg": 1322,
            "shieldBreaks": 4
          },
          "railgun": {
            "hits": 5,
            "shieldDmg": 0,
            "armorDmg": 238,
            "hullDmg": 184,
            "totalDmg": 422,
            "shieldBreaks": 0
          },
          "siphon_tether": {
            "hits": 0,
            "shieldDmg": 19,
            "armorDmg": 5,
            "hullDmg": 114,
            "totalDmg": 138,
            "shieldBreaks": 0
          }
        },
        "ordnance": {
          "thermiteFired": 0,
          "thermitePdKills": 0,
          "thermitePdInterceptPct": null,
          "enemyThermiteFired": 0,
          "enemyThermitePdKills": 0,
          "enemyThermitePdInterceptPct": null,
          "enemyPincerFired": 0,
          "enemyPincerHits": 0,
          "enemyPincerHitPct": null,
          "playerMissilesShotDown": 0,
          "allyFired": {},
          "allyIntercepted": {},
          "enemyFired": {},
          "enemyIntercepted": {}
        },
        "specials": {
          "quadBurnDmgDealt": 0,
          "quadBurnDmgTaken": 0,
          "ionMountsDisabled": 1
        },
        "pacing": {
          "firstContactSec": 9.9,
          "avgCombatDistM": 1804,
          "minCombatDistM": 268,
          "p50DistM": 384
        },
        "controls": {
          "shieldModeSec": {
            "balanced": 9.4,
            "high_shields": 0,
            "high_engines": 12.2
          },
          "qShifts": 6,
          "boostSec": 0.2,
          "lmbShots": 1,
          "rmbShots": 0,
          "mmbShots": 9,
          "secCapFireSec": 0.2,
          "secCapLockouts": 1,
          "playerMissilesShotDown": 0
        },
        "perf": {
          "avgFps": null,
          "minFps": null
        },
        "derived": {
          "enemyRotaryHullSharePct": 0,
          "playerRotaryVsLmbRatio": 0,
          "ionImpactScore": 1
        }
      },
      "criteriaEval": {
        "passedCount": 1,
        "failedCount": 2,
        "skippedCount": 0,
        "totalCount": 3,
        "items": [
          {
            "id": "frigate_holds_line",
            "label": "Frigate survives >= 25s against 3 Corvettes",
            "metric": "elapsedSec",
            "op": ">=",
            "target": 25,
            "actual": 22.4,
            "status": "fail"
          },
          {
            "id": "corvette_attrition",
            "label": "At least 1 Corvette destroyed or brought <= 35% hull",
            "metric": "fleetEnd.enemyMinHullPct",
            "op": "<=",
            "target": 35,
            "actual": 93.8,
            "status": "fail"
          },
          {
            "id": "ion_fries_mount",
            "label": "Ion Beam disables at least 1 enemy mount or deals >= 40 dmg",
            "metric": "derived.ionImpactScore",
            "op": ">=",
            "target": 1,
            "actual": 1,
            "status": "pass"
          }
        ]
      },
      "errors": [],
      "aiPredictedVerdict": "off",
      "aiPredictedAnswers": {
        "frig_vs_3corv": "Corvettes still melt Frigate too fast",
        "ion_beam_feel": "Rewarding & clear"
      },
      "aiReasoning": "2 objective criteria miss(es). Fast defeat in 22.4s."
    },
    "pt_cruiser_vs_strike_swarm": {
      "scenarioId": "pt_cruiser_vs_strike_swarm",
      "title": "Cruiser (Zero Anti-Fighter Rules) vs. 4\u00d7 Fighters + 2\u00d7 Bombers",
      "passed": true,
      "outcome": "auto_complete",
      "elapsedSec": 29.7,
      "playerHullEndPct": 100,
      "milestones": {
        "fired": true,
        "hit": true,
        "kill": true
      },
      "counts": {
        "shotsFired": 408,
        "hitsLanded": 22,
        "shieldBreaks": 3,
        "armorStrips": 0,
        "mountsDisabled": 0,
        "partsDetached": 1,
        "partsShattered": 0,
        "enemiesKilled": 1,
        "nanEvents": 0
      },
      "timings": {
        "firstShotSec": 11.6,
        "firstHitSec": 15.5,
        "firstShieldBreakSec": 19.6,
        "firstArmorStripSec": null,
        "firstMountOfflineSec": null,
        "firstShearSec": 29.7,
        "firstKillSec": 29.7
      },
      "telemetry": {
        "loadouts": {
          "player": {
            "hull": "cruiser_mk1",
            "preset": "photon_flagship",
            "weapons": [
              "photon_torpedo",
              "photon_torpedo",
              "photon_torpedo",
              "photon_torpedo",
              "spinal_siege",
              "heavy_rotary",
              "heavy_rotary",
              "heavy_rotary",
              "heavy_rotary",
              "heavy_rotary",
              "heavy_rotary"
            ]
          },
          "enemies": [
            {
              "hull": "bomber_mk1",
              "preset": null,
              "weapons": [
                "ballistic_stream",
                "rocket_salvo"
              ]
            },
            {
              "hull": "bomber_mk1",
              "preset": null,
              "weapons": [
                "ballistic_stream",
                "rocket_salvo"
              ]
            },
            {
              "hull": "fighter_mk1",
              "preset": null,
              "weapons": [
                "shrapnel_cone",
                "swarm_missile"
              ]
            },
            {
              "hull": "fighter_mk1",
              "preset": null,
              "weapons": [
                "shrapnel_cone",
                "swarm_missile"
              ]
            },
            {
              "hull": "fighter_mk1",
              "preset": null,
              "weapons": [
                "shrapnel_cone",
                "dumbfire_rocket"
              ]
            },
            {
              "hull": "fighter_mk1",
              "preset": null,
              "weapons": [
                "ballistic_stream",
                "swarm_missile"
              ]
            }
          ]
        },
        "fleetEnd": {
          "playerHullPct": 100,
          "allyAlive": 1,
          "allyTotal": 1,
          "enemyAlive": 5,
          "enemyTotal": 6,
          "enemyAvgHullPct": 58.5,
          "enemyMinHullPct": 0
        },
        "weaponsDealt": {
          "spinal_siege": {
            "shots": 1,
            "hits": 0,
            "hitPct": 0,
            "shieldDmg": 0,
            "armorDmg": 0,
            "hullDmg": 0,
            "totalDmg": 0,
            "shieldBreaks": 0,
            "kills": 0
          },
          "photon_torpedo": {
            "shots": 6,
            "hits": 6,
            "hitPct": 100,
            "shieldDmg": 0,
            "armorDmg": 0,
            "hullDmg": 576,
            "totalDmg": 576,
            "shieldBreaks": 0,
            "kills": 1
          },
          "heavy_rotary": {
            "shots": 127,
            "hits": 16,
            "hitPct": 12.6,
            "shieldDmg": 0,
            "armorDmg": 0,
            "hullDmg": 160,
            "totalDmg": 160,
            "shieldBreaks": 0,
            "kills": 0
          }
        },
        "weaponsTaken": {
          "swarm_missile": {
            "hits": 15,
            "shieldDmg": 143,
            "armorDmg": 0,
            "hullDmg": 0,
            "totalDmg": 143,
            "shieldBreaks": 0
          },
          "dumbfire_rocket": {
            "hits": 4,
            "shieldDmg": 157,
            "armorDmg": 0,
            "hullDmg": 0,
            "totalDmg": 157,
            "shieldBreaks": 0
          },
          "ballistic_stream": {
            "hits": 9,
            "shieldDmg": 60,
            "armorDmg": 0,
            "hullDmg": 0,
            "totalDmg": 60,
            "shieldBreaks": 0
          },
          "shrapnel_cone": {
            "hits": 15,
            "shieldDmg": 81,
            "armorDmg": 14,
            "hullDmg": 0,
            "totalDmg": 95,
            "shieldBreaks": 2
          },
          "rocket_salvo": {
            "hits": 11,
            "shieldDmg": 222,
            "armorDmg": 95,
            "hullDmg": 0,
            "totalDmg": 317,
            "shieldBreaks": 1
          },
          "quad_burn": {
            "hits": 7,
            "shieldDmg": 0,
            "armorDmg": 38,
            "hullDmg": 0,
            "totalDmg": 38,
            "shieldBreaks": 0
          }
        },
        "ordnance": {
          "thermiteFired": 0,
          "thermitePdKills": 0,
          "thermitePdInterceptPct": null,
          "enemyThermiteFired": 12,
          "enemyThermitePdKills": 0,
          "enemyThermitePdInterceptPct": 0,
          "enemyPincerFired": 0,
          "enemyPincerHits": 0,
          "enemyPincerHitPct": null,
          "playerMissilesShotDown": 5,
          "allyFired": {
            "photon_torpedo": 12
          },
          "allyIntercepted": {},
          "enemyFired": {
            "swarm_missile": 22,
            "dumbfire_rocket": 5,
            "rocket_salvo": 12
          },
          "enemyIntercepted": {
            "swarm_missile": 5
          }
        },
        "specials": {
          "quadBurnDmgDealt": 0,
          "quadBurnDmgTaken": 38,
          "ionMountsDisabled": 0
        },
        "pacing": {
          "firstContactSec": 15.5,
          "avgCombatDistM": 3057,
          "minCombatDistM": 613,
          "p50DistM": 1604
        },
        "controls": {
          "shieldModeSec": {
            "balanced": 11.5,
            "high_shields": 0,
            "high_engines": 18.2
          },
          "qShifts": 5,
          "boostSec": 0.1,
          "lmbShots": 6,
          "rmbShots": 1,
          "mmbShots": 127,
          "secCapFireSec": 5.3,
          "secCapLockouts": 0,
          "playerMissilesShotDown": 5
        },
        "perf": {
          "avgFps": null,
          "minFps": null
        },
        "derived": {
          "enemyRotaryHullSharePct": null,
          "playerRotaryVsLmbRatio": null,
          "ionImpactScore": 0
        }
      },
      "criteriaEval": {
        "passedCount": 3,
        "failedCount": 0,
        "skippedCount": 0,
        "totalCount": 3,
        "items": [
          {
            "id": "cruiser_mmb_work",
            "label": "Manual Heavy Autocannon MMB deals >= 150 dmg to strike craft",
            "metric": "weaponsDealt.heavy_rotary.totalDmg",
            "op": ">=",
            "target": 150,
            "actual": 160,
            "status": "pass"
          },
          {
            "id": "strike_casualties",
            "label": "At least 1 small craft destroyed or brought <= 30% hull",
            "metric": "fleetEnd.enemyMinHullPct",
            "op": "<=",
            "target": 30,
            "actual": 0,
            "status": "pass"
          },
          {
            "id": "fight_pacing",
            "label": "Engagement lasts >= 16s (not an instant proximity wipe)",
            "metric": "elapsedSec",
            "op": ">=",
            "target": 16,
            "actual": 29.7,
            "status": "pass"
          }
        ]
      },
      "errors": [],
      "aiPredictedVerdict": "tweak",
      "aiPredictedAnswers": {
        "cruiser_large_feel": "Weighty & fair",
        "cruiser_manual_mmb": "Awesome & tactile"
      },
      "aiReasoning": "Enemy deleted in 29.7s (humans call this too easy)."
    }
  }
};
})(window);
