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
  "generatedAt": "2026-12-22T06:15:22Z",
  "buildTag": "v0.19.13-playtest-criteria-telemetry",
  "version": "0.19.13",
  "playlistId": "focus_v0_19_13_fighter_to_frigate_criteria",
  "playlistTitle": "Fighter \u2192 Frigate Balance & Core-15 Weapon Loadouts",
  "scenarios": {
    "pt_bombers_vs_ciws_frigate": {
      "scenarioId": "pt_bombers_vs_ciws_frigate",
      "title": "3\u00d7 Bombers (Thermite) vs. CIWS Frigate",
      "passed": true,
      "outcome": "auto_complete",
      "elapsedSec": 14.5,
      "playerHullEndPct": 0,
      "milestones": {
        "fired": true,
        "hit": true,
        "shield_break": false
      },
      "counts": {
        "shotsFired": 40,
        "hitsLanded": 15,
        "shieldBreaks": 0,
        "armorStrips": 0,
        "mountsDisabled": 0,
        "partsDetached": 1,
        "partsShattered": 0,
        "enemiesKilled": 0,
        "nanEvents": 0
      },
      "timings": {
        "firstShotSec": 12.3,
        "firstHitSec": 12.7,
        "firstShieldBreakSec": null,
        "firstArmorStripSec": null,
        "firstMountOfflineSec": null,
        "firstShearSec": 13.4,
        "firstKillSec": null
      },
      "telemetry": {
        "loadouts": {
          "player": {
            "hull": "bomber_mk1",
            "preset": "torpedo_striker",
            "weapons": [
              "ballistic_stream",
              "rocket_salvo"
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
          "playerHullPct": 0,
          "allyAlive": 2,
          "allyTotal": 3,
          "enemyAlive": 1,
          "enemyTotal": 1,
          "enemyAvgHullPct": 100,
          "enemyMinHullPct": 100
        },
        "weaponsDealt": {
          "ballistic_stream": {
            "shots": 1,
            "hits": 3,
            "hitPct": 100,
            "shieldDmg": 15,
            "armorDmg": 0,
            "hullDmg": 0,
            "totalDmg": 15,
            "shieldBreaks": 0,
            "kills": 0
          },
          "rocket_salvo": {
            "shots": 1,
            "hits": 1,
            "hitPct": 100,
            "shieldDmg": 34,
            "armorDmg": 0,
            "hullDmg": 0,
            "totalDmg": 34,
            "shieldBreaks": 0,
            "kills": 0
          }
        },
        "weaponsTaken": {
          "heavy_rotary": {
            "hits": 7,
            "shieldDmg": 0,
            "armorDmg": 0,
            "hullDmg": 140,
            "totalDmg": 140,
            "shieldBreaks": 0
          },
          "siphon_tether": {
            "hits": 0,
            "shieldDmg": 0,
            "armorDmg": 0,
            "hullDmg": 18,
            "totalDmg": 18,
            "shieldBreaks": 0
          },
          "railgun": {
            "hits": 1,
            "shieldDmg": 0,
            "armorDmg": 0,
            "hullDmg": 131,
            "totalDmg": 131,
            "shieldBreaks": 0
          }
        },
        "ordnance": {
          "thermiteFired": 12,
          "thermitePdKills": 6,
          "thermitePdInterceptPct": 50,
          "enemyPincerFired": 0,
          "enemyPincerHits": 0,
          "enemyPincerHitPct": null,
          "playerMissilesShotDown": 0,
          "allyFired": {
            "rocket_salvo": 12
          },
          "allyIntercepted": {
            "rocket_salvo": 6
          },
          "enemyFired": {},
          "enemyIntercepted": {}
        },
        "specials": {
          "quadBurnDmgDealt": 16,
          "quadBurnDmgTaken": 0,
          "ionMountsDisabled": 0
        },
        "pacing": {
          "firstContactSec": 12.2,
          "avgCombatDistM": 3217,
          "minCombatDistM": 247,
          "p50DistM": 3197
        },
        "controls": {
          "shieldModeSec": {
            "balanced": 0,
            "high_shields": 0,
            "high_engines": 0
          },
          "qShifts": 0,
          "boostSec": 2.9,
          "lmbShots": 1,
          "rmbShots": 1,
          "mmbShots": 0,
          "secCapFireSec": 0,
          "secCapLockouts": 0,
          "playerMissilesShotDown": 0
        },
        "perf": {
          "avgFps": null,
          "minFps": null
        },
        "derived": {
          "enemyRotaryHullSharePct": 48.4,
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
            "id": "pd_active",
            "label": "Enemy CIWS intercepts Thermite Rockets",
            "metric": "ordnance.thermitePdKills",
            "op": ">=",
            "target": 1,
            "actual": 6,
            "status": "pass"
          },
          {
            "id": "thermite_burn",
            "label": "Thermite quadrant burn triggers on Frigate",
            "metric": "specials.quadBurnDmgDealt",
            "op": ">=",
            "target": 10,
            "actual": 16,
            "status": "pass"
          },
          {
            "id": "no_instashred",
            "label": "CIWS Frigate survives opening pass (duration >= 14s or enemy alive)",
            "metric": "elapsedSec",
            "op": ">=",
            "target": 14,
            "actual": 14.5,
            "status": "pass"
          }
        ]
      },
      "errors": [],
      "aiPredictedVerdict": "great",
      "aiPredictedAnswers": {
        "frigate_pd_vis": "Too weak / barely noticed",
        "thermite_vs_frigate": "Bombers felt too weak"
      },
      "aiReasoning": "Clean combat engagement (14.5s: shd:0, arm:0, off:0, shr:1, kill:0)."
    },
    "pt_bombers_ion_vs_pincer_frigate": {
      "scenarioId": "pt_bombers_ion_vs_pincer_frigate",
      "title": "4\u00d7 Bombers (Ion Lead + Thermite Wing) vs. Pincer Frigate",
      "passed": true,
      "outcome": "auto_complete",
      "elapsedSec": 30,
      "playerHullEndPct": 34,
      "milestones": {
        "fired": true,
        "shield_break": true,
        "kill": false
      },
      "counts": {
        "shotsFired": 25,
        "hitsLanded": 32,
        "shieldBreaks": 1,
        "armorStrips": 1,
        "mountsDisabled": 0,
        "partsDetached": 3,
        "partsShattered": 0,
        "enemiesKilled": 0,
        "nanEvents": 0
      },
      "timings": {
        "firstShotSec": 13,
        "firstHitSec": 13.3,
        "firstShieldBreakSec": 15.6,
        "firstArmorStripSec": 22.5,
        "firstMountOfflineSec": null,
        "firstShearSec": 14,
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
          "playerHullPct": 34,
          "allyAlive": 4,
          "allyTotal": 4,
          "enemyAlive": 1,
          "enemyTotal": 1,
          "enemyAvgHullPct": 93.7,
          "enemyMinHullPct": 93.7
        },
        "weaponsDealt": {
          "ballistic_stream": {
            "shots": 3,
            "hits": 8,
            "hitPct": 100,
            "shieldDmg": 40,
            "armorDmg": 0,
            "hullDmg": 0,
            "totalDmg": 40,
            "shieldBreaks": 0,
            "kills": 0
          }
        },
        "weaponsTaken": {
          "plasma_battery": {
            "hits": 6,
            "shieldDmg": 0,
            "armorDmg": 0,
            "hullDmg": 114,
            "totalDmg": 114,
            "shieldBreaks": 0
          },
          "flanker_missiles": {
            "hits": 3,
            "shieldDmg": 0,
            "armorDmg": 0,
            "hullDmg": 24,
            "totalDmg": 24,
            "shieldBreaks": 0
          }
        },
        "ordnance": {
          "thermiteFired": 12,
          "thermitePdKills": 1,
          "thermitePdInterceptPct": 8.3,
          "enemyPincerFired": 20,
          "enemyPincerHits": 5,
          "enemyPincerHitPct": 25,
          "playerMissilesShotDown": 1,
          "allyFired": {
            "rocket_salvo": 12
          },
          "allyIntercepted": {
            "rocket_salvo": 1
          },
          "enemyFired": {
            "flanker_missiles": 20
          },
          "enemyIntercepted": {
            "flanker_missiles": 2
          }
        },
        "specials": {
          "quadBurnDmgDealt": 80,
          "quadBurnDmgTaken": 0,
          "ionMountsDisabled": 0
        },
        "pacing": {
          "firstContactSec": 12.9,
          "avgCombatDistM": 2093,
          "minCombatDistM": 258,
          "p50DistM": 1116
        },
        "controls": {
          "shieldModeSec": {
            "balanced": 0,
            "high_shields": 0,
            "high_engines": 0
          },
          "qShifts": 0,
          "boostSec": 5.7,
          "lmbShots": 3,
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
        "passedCount": 1,
        "failedCount": 2,
        "skippedCount": 0,
        "totalCount": 3,
        "items": [
          {
            "id": "pincer_dodgeable",
            "label": "Enemy Pincer Cruise hit rate on Bombers <= 55%",
            "metric": "ordnance.enemyPincerHitPct",
            "op": "<=",
            "target": 55,
            "actual": 25,
            "status": "pass"
          },
          {
            "id": "ion_contributed",
            "label": "Player Ion Beam deals shield/hull pressure",
            "metric": "weaponsDealt.siphon_tether.totalDmg",
            "op": ">=",
            "target": 15,
            "actual": 0,
            "status": "fail"
          },
          {
            "id": "frigate_damaged",
            "label": "Frigate loses shields or >=25% hull",
            "metric": "fleetEnd.enemyMinHullPct",
            "op": "<=",
            "target": 85,
            "actual": 93.7,
            "status": "fail"
          }
        ]
      },
      "errors": [],
      "aiPredictedVerdict": "great",
      "aiPredictedAnswers": {
        "pincer_dodge": "Dodgeable with effort",
        "bomber_ion_feel": "Cool support role"
      },
      "aiReasoning": "Clean combat engagement (30.0s: shd:1, arm:1, off:0, shr:3, kill:0)."
    },
    "pt_corvette_screen_vs_fighters": {
      "scenarioId": "pt_corvette_screen_vs_fighters",
      "title": "Corvette CIWS Screen vs. 3\u00d7 Fighters",
      "passed": true,
      "outcome": "auto_complete",
      "elapsedSec": 25.1,
      "playerHullEndPct": 75,
      "milestones": {
        "fired": true,
        "hit": true,
        "kill": false
      },
      "counts": {
        "shotsFired": 373,
        "hitsLanded": 18,
        "shieldBreaks": 4,
        "armorStrips": 2,
        "mountsDisabled": 1,
        "partsDetached": 1,
        "partsShattered": 0,
        "enemiesKilled": 0,
        "nanEvents": 0
      },
      "timings": {
        "firstShotSec": 10.5,
        "firstHitSec": 11.3,
        "firstShieldBreakSec": 18.8,
        "firstArmorStripSec": 19.4,
        "firstMountOfflineSec": 23.9,
        "firstShearSec": 25.1,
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
                "swarm_missile"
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
                "ballistic_stream",
                "swarm_missile"
              ]
            }
          ]
        },
        "fleetEnd": {
          "playerHullPct": 75,
          "allyAlive": 1,
          "allyTotal": 1,
          "enemyAlive": 3,
          "enemyTotal": 3,
          "enemyAvgHullPct": 52.8,
          "enemyMinHullPct": 23.7
        },
        "weaponsDealt": {
          "flanker_missiles": {
            "shots": 2,
            "hits": 10,
            "hitPct": 100,
            "shieldDmg": 0,
            "armorDmg": 0,
            "hullDmg": 80,
            "totalDmg": 80,
            "shieldBreaks": 0,
            "kills": 0
          },
          "railgun": {
            "shots": 3,
            "hits": 2,
            "hitPct": 66.7,
            "shieldDmg": 0,
            "armorDmg": 0,
            "hullDmg": 184,
            "totalDmg": 184,
            "shieldBreaks": 0,
            "kills": 0
          },
          "heavy_rotary": {
            "shots": 74,
            "hits": 6,
            "hitPct": 8.1,
            "shieldDmg": 0,
            "armorDmg": 0,
            "hullDmg": 84,
            "totalDmg": 84,
            "shieldBreaks": 0,
            "kills": 0
          }
        },
        "weaponsTaken": {
          "dumbfire_rocket": {
            "hits": 5,
            "shieldDmg": 90,
            "armorDmg": 37,
            "hullDmg": 12,
            "totalDmg": 139,
            "shieldBreaks": 1
          },
          "swarm_missile": {
            "hits": 5,
            "shieldDmg": 15,
            "armorDmg": 0,
            "hullDmg": 24,
            "totalDmg": 39,
            "shieldBreaks": 0
          },
          "ballistic_stream": {
            "hits": 21,
            "shieldDmg": 35,
            "armorDmg": 42,
            "hullDmg": 31,
            "totalDmg": 108,
            "shieldBreaks": 3
          }
        },
        "ordnance": {
          "thermiteFired": 0,
          "thermitePdKills": 0,
          "thermitePdInterceptPct": null,
          "enemyPincerFired": 0,
          "enemyPincerHits": 0,
          "enemyPincerHitPct": null,
          "playerMissilesShotDown": 14,
          "allyFired": {
            "flanker_missiles": 20
          },
          "allyIntercepted": {
            "flanker_missiles": 1
          },
          "enemyFired": {
            "swarm_missile": 20,
            "dumbfire_rocket": 12
          },
          "enemyIntercepted": {
            "swarm_missile": 13,
            "dumbfire_rocket": 1
          }
        },
        "specials": {
          "quadBurnDmgDealt": 0,
          "quadBurnDmgTaken": 0,
          "ionMountsDisabled": 0
        },
        "pacing": {
          "firstContactSec": 11.3,
          "avgCombatDistM": 2279,
          "minCombatDistM": 140,
          "p50DistM": 819
        },
        "controls": {
          "shieldModeSec": {
            "balanced": 17.6,
            "high_shields": 0,
            "high_engines": 7.5
          },
          "qShifts": 4,
          "boostSec": 3.2,
          "lmbShots": 3,
          "rmbShots": 2,
          "mmbShots": 74,
          "secCapFireSec": 5,
          "secCapLockouts": 0,
          "playerMissilesShotDown": 14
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
            "label": "Heavy Autocannon (MMB) lands meaningful damage on Fighters",
            "metric": "weaponsDealt.heavy_rotary.totalDmg",
            "op": ">=",
            "target": 80,
            "actual": 84,
            "status": "pass"
          },
          {
            "id": "fighter_pressure",
            "label": "At least 1 Fighter killed or damaged below 60% hull",
            "metric": "fleetEnd.enemyMinHullPct",
            "op": "<=",
            "target": 60,
            "actual": 23.7,
            "status": "pass"
          },
          {
            "id": "corvette_survives",
            "label": "Corvette holds out at least 20s against 3 Fighters",
            "metric": "elapsedSec",
            "op": ">=",
            "target": 20,
            "actual": 25.1,
            "status": "pass"
          }
        ]
      },
      "errors": [],
      "aiPredictedVerdict": "great",
      "aiPredictedAnswers": {
        "corvette_screen": "Fighters still punish too hard",
        "corvette_mmb_feel": "Crisp & punchy"
      },
      "aiReasoning": "Clean combat engagement (25.1s: shd:4, arm:2, off:1, shr:1, kill:0)."
    },
    "pt_corvette_duel_plasma_vs_rail": {
      "scenarioId": "pt_corvette_duel_plasma_vs_rail",
      "title": "Corvette 1v1: Plasma/Ion/Plasma vs. Rail/Pincer/CIWS",
      "passed": true,
      "outcome": "defeat",
      "elapsedSec": 10.7,
      "playerHullEndPct": 0,
      "milestones": {
        "fired": true,
        "shield_break": true,
        "kill": false
      },
      "counts": {
        "shotsFired": 151,
        "hitsLanded": 33,
        "shieldBreaks": 2,
        "armorStrips": 2,
        "mountsDisabled": 2,
        "partsDetached": 0,
        "partsShattered": 1,
        "enemiesKilled": 0,
        "nanEvents": 0
      },
      "timings": {
        "firstShotSec": 8.2,
        "firstHitSec": 8.7,
        "firstShieldBreakSec": 8.6,
        "firstArmorStripSec": 8.8,
        "firstMountOfflineSec": 9,
        "firstShearSec": 9.2,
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
          "playerHullPct": 0,
          "allyAlive": 0,
          "allyTotal": 1,
          "enemyAlive": 1,
          "enemyTotal": 1,
          "enemyAvgHullPct": 87.1,
          "enemyMinHullPct": 87.1
        },
        "weaponsDealt": {
          "plasma_battery": {
            "shots": 3,
            "hits": 8,
            "hitPct": 100,
            "shieldDmg": 44,
            "armorDmg": 22,
            "hullDmg": 53,
            "totalDmg": 119,
            "shieldBreaks": 0,
            "kills": 0
          },
          "plasma_bolt": {
            "shots": 1,
            "hits": 2,
            "hitPct": 100,
            "shieldDmg": 60,
            "armorDmg": 28,
            "hullDmg": 0,
            "totalDmg": 88,
            "shieldBreaks": 1,
            "kills": 0
          },
          "siphon_tether": {
            "shots": 0,
            "hits": 0,
            "hitPct": 0,
            "shieldDmg": 0,
            "armorDmg": 1,
            "hullDmg": 5,
            "totalDmg": 6,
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
            "hits": 25,
            "shieldDmg": 17,
            "armorDmg": 5,
            "hullDmg": 303,
            "totalDmg": 325,
            "shieldBreaks": 0
          },
          "flanker_missiles": {
            "hits": 1,
            "shieldDmg": 8,
            "armorDmg": 0,
            "hullDmg": 0,
            "totalDmg": 8,
            "shieldBreaks": 0
          }
        },
        "ordnance": {
          "thermiteFired": 0,
          "thermitePdKills": 0,
          "thermitePdInterceptPct": null,
          "enemyPincerFired": 10,
          "enemyPincerHits": 1,
          "enemyPincerHitPct": 10,
          "playerMissilesShotDown": 3,
          "allyFired": {},
          "allyIntercepted": {},
          "enemyFired": {
            "flanker_missiles": 10
          },
          "enemyIntercepted": {
            "flanker_missiles": 3
          }
        },
        "specials": {
          "quadBurnDmgDealt": 0,
          "quadBurnDmgTaken": 0,
          "ionMountsDisabled": 0
        },
        "pacing": {
          "firstContactSec": 8.6,
          "avgCombatDistM": 3116,
          "minCombatDistM": 192,
          "p50DistM": 3088
        },
        "controls": {
          "shieldModeSec": {
            "balanced": 3.9,
            "high_shields": 0,
            "high_engines": 6
          },
          "qShifts": 2,
          "boostSec": 2.7,
          "lmbShots": 1,
          "rmbShots": 0,
          "mmbShots": 3,
          "secCapFireSec": 0.1,
          "secCapLockouts": 0,
          "playerMissilesShotDown": 3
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
        "passedCount": 1,
        "failedCount": 2,
        "skippedCount": 0,
        "totalCount": 3,
        "items": [
          {
            "id": "no_instant_delete",
            "label": "Corvette 1v1 lasts >= 12s (not a 5s burst delete)",
            "metric": "elapsedSec",
            "op": ">=",
            "target": 12,
            "actual": 10.7,
            "status": "fail"
          },
          {
            "id": "plasma_cannon_lands",
            "label": "Plasma Cannon lands solid hits on rival Corvette",
            "metric": "weaponsDealt.plasma_bolt.totalDmg",
            "op": ">=",
            "target": 50,
            "actual": 88,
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
        "corv_lmb_feel": "Harder to land than Railgun",
        "corv_rmb_mmb": "Enemy Heavy Auto shredded hull"
      },
      "aiReasoning": "Fast AI defeat in 10.7s \u2014 may feel overly punishing."
    },
    "pt_frigate_mmb_plasma_vs_ciws": {
      "scenarioId": "pt_frigate_mmb_plasma_vs_ciws",
      "title": "Frigate 1v1 MMB Split: Plasma Battery vs. Heavy Autocannon",
      "passed": true,
      "outcome": "auto_complete",
      "elapsedSec": 23.7,
      "playerHullEndPct": 100,
      "milestones": {
        "shield_break": true,
        "armor_strip": true,
        "mount_offline": false
      },
      "counts": {
        "shotsFired": 303,
        "hitsLanded": 40,
        "shieldBreaks": 3,
        "armorStrips": 1,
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
        "firstArmorStripSec": 23.6,
        "firstMountOfflineSec": null,
        "firstShearSec": 23.6,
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
          "playerHullPct": 100,
          "allyAlive": 1,
          "allyTotal": 1,
          "enemyAlive": 1,
          "enemyTotal": 1,
          "enemyAvgHullPct": 99.9,
          "enemyMinHullPct": 99.9
        },
        "weaponsDealt": {
          "flanker_missiles": {
            "shots": 2,
            "hits": 13,
            "hitPct": 100,
            "shieldDmg": 74,
            "armorDmg": 17,
            "hullDmg": 0,
            "totalDmg": 91,
            "shieldBreaks": 0,
            "kills": 0
          },
          "plasma_battery": {
            "shots": 11,
            "hits": 26,
            "hitPct": 100,
            "shieldDmg": 341,
            "armorDmg": 187,
            "hullDmg": 2,
            "totalDmg": 530,
            "shieldBreaks": 2,
            "kills": 0
          },
          "railgun": {
            "shots": 1,
            "hits": 1,
            "hitPct": 100,
            "shieldDmg": 104,
            "armorDmg": 0,
            "hullDmg": 0,
            "totalDmg": 104,
            "shieldBreaks": 0,
            "kills": 0
          }
        },
        "weaponsTaken": {
          "heavy_rotary": {
            "hits": 39,
            "shieldDmg": 305,
            "armorDmg": 0,
            "hullDmg": 0,
            "totalDmg": 305,
            "shieldBreaks": 0
          },
          "railgun": {
            "hits": 1,
            "shieldDmg": 39,
            "armorDmg": 69,
            "hullDmg": 0,
            "totalDmg": 108,
            "shieldBreaks": 1
          }
        },
        "ordnance": {
          "thermiteFired": 0,
          "thermitePdKills": 0,
          "thermitePdInterceptPct": null,
          "enemyPincerFired": 0,
          "enemyPincerHits": 0,
          "enemyPincerHitPct": null,
          "playerMissilesShotDown": 0,
          "allyFired": {
            "flanker_missiles": 20
          },
          "allyIntercepted": {
            "flanker_missiles": 6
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
          "avgCombatDistM": 2000,
          "minCombatDistM": 435,
          "p50DistM": 763
        },
        "controls": {
          "shieldModeSec": {
            "balanced": 12.7,
            "high_shields": 0,
            "high_engines": 11
          },
          "qShifts": 2,
          "boostSec": 0.3,
          "lmbShots": 1,
          "rmbShots": 2,
          "mmbShots": 11,
          "secCapFireSec": 0.2,
          "secCapLockouts": 1,
          "playerMissilesShotDown": 0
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
        "passedCount": 2,
        "failedCount": 0,
        "skippedCount": 1,
        "totalCount": 3,
        "items": [
          {
            "id": "plasma_bat_output",
            "label": "Player Plasma Battery deals >= 150 total shield/hull dmg",
            "metric": "weaponsDealt.plasma_battery.totalDmg",
            "op": ">=",
            "target": 150,
            "actual": 530,
            "status": "pass"
          },
          {
            "id": "ciws_hull_share",
            "label": "Enemy Heavy Autocannon stays <= 45% of hull damage taken",
            "metric": "derived.enemyRotaryHullSharePct",
            "op": "<=",
            "target": 45,
            "actual": null,
            "status": "na"
          },
          {
            "id": "shield_break_pacing",
            "label": "First shield break occurs within 18s of contact",
            "metric": "timings.firstShieldBreakSec",
            "op": "<=",
            "target": 25,
            "actual": 11.9,
            "status": "pass"
          }
        ]
      },
      "errors": [],
      "aiPredictedVerdict": "great",
      "aiPredictedAnswers": {
        "mmb_warship_split": "About even",
        "frigate_rhythm": "Weighty & intuitive"
      },
      "aiReasoning": "Clean combat engagement (23.7s: shd:3, arm:1, off:0, shr:1, kill:0)."
    },
    "pt_frigate_lmb_plasma_vs_rail": {
      "scenarioId": "pt_frigate_lmb_plasma_vs_rail",
      "title": "Frigate 1v1 LMB: Twin Plasma Cannons vs. Railguns",
      "passed": true,
      "outcome": "auto_complete",
      "elapsedSec": 20.1,
      "playerHullEndPct": 99,
      "milestones": {
        "shield_break": true,
        "armor_strip": true,
        "part_event": true
      },
      "counts": {
        "shotsFired": 278,
        "hitsLanded": 47,
        "shieldBreaks": 3,
        "armorStrips": 1,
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
        "firstArmorStripSec": 20.1,
        "firstMountOfflineSec": null,
        "firstShearSec": 20.1,
        "firstKillSec": null
      },
      "telemetry": {
        "loadouts": {
          "player": {
            "hull": "frigate_mk1",
            "preset": "tempo_cruiser",
            "weapons": [
              "heavy_rotary",
              "heavy_rotary",
              "flanker_missiles",
              "plasma_bolt",
              "plasma_bolt"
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
          "playerHullPct": 99,
          "allyAlive": 1,
          "allyTotal": 1,
          "enemyAlive": 1,
          "enemyTotal": 1,
          "enemyAvgHullPct": 100,
          "enemyMinHullPct": 100
        },
        "weaponsDealt": {
          "flanker_missiles": {
            "shots": 2,
            "hits": 9,
            "hitPct": 100,
            "shieldDmg": 72,
            "armorDmg": 0,
            "hullDmg": 0,
            "totalDmg": 72,
            "shieldBreaks": 0,
            "kills": 0
          },
          "heavy_rotary": {
            "shots": 42,
            "hits": 36,
            "hitPct": 85.7,
            "shieldDmg": 282,
            "armorDmg": 0,
            "hullDmg": 0,
            "totalDmg": 282,
            "shieldBreaks": 0,
            "kills": 0
          },
          "plasma_bolt": {
            "shots": 1,
            "hits": 2,
            "hitPct": 100,
            "shieldDmg": 34,
            "armorDmg": 65,
            "hullDmg": 0,
            "totalDmg": 99,
            "shieldBreaks": 1,
            "kills": 0
          }
        },
        "weaponsTaken": {
          "plasma_battery": {
            "hits": 16,
            "shieldDmg": 334,
            "armorDmg": 57,
            "hullDmg": 14,
            "totalDmg": 405,
            "shieldBreaks": 1
          },
          "flanker_missiles": {
            "hits": 6,
            "shieldDmg": 32,
            "armorDmg": 6,
            "hullDmg": 0,
            "totalDmg": 38,
            "shieldBreaks": 0
          },
          "railgun": {
            "hits": 1,
            "shieldDmg": 44,
            "armorDmg": 63,
            "hullDmg": 0,
            "totalDmg": 107,
            "shieldBreaks": 1
          }
        },
        "ordnance": {
          "thermiteFired": 0,
          "thermitePdKills": 0,
          "thermitePdInterceptPct": null,
          "enemyPincerFired": 15,
          "enemyPincerHits": 6,
          "enemyPincerHitPct": 40,
          "playerMissilesShotDown": 4,
          "allyFired": {
            "flanker_missiles": 14
          },
          "allyIntercepted": {
            "flanker_missiles": 1
          },
          "enemyFired": {
            "flanker_missiles": 15
          },
          "enemyIntercepted": {
            "flanker_missiles": 4
          }
        },
        "specials": {
          "quadBurnDmgDealt": 0,
          "quadBurnDmgTaken": 0,
          "ionMountsDisabled": 0
        },
        "pacing": {
          "firstContactSec": 10.7,
          "avgCombatDistM": 2231,
          "minCombatDistM": 426,
          "p50DistM": 1396
        },
        "controls": {
          "shieldModeSec": {
            "balanced": 6.4,
            "high_shields": 0,
            "high_engines": 13.7
          },
          "qShifts": 6,
          "boostSec": 0.3,
          "lmbShots": 1,
          "rmbShots": 2,
          "mmbShots": 42,
          "secCapFireSec": 3.8,
          "secCapLockouts": 0,
          "playerMissilesShotDown": 4
        },
        "perf": {
          "avgFps": null,
          "minFps": null
        },
        "derived": {
          "enemyRotaryHullSharePct": 0,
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
            "id": "plasma_cannon_leads",
            "label": "Plasma Cannon deals >= 250 total damage",
            "metric": "weaponsDealt.plasma_bolt.totalDmg",
            "op": ">=",
            "target": 250,
            "actual": 99,
            "status": "fail"
          },
          {
            "id": "own_ciws_not_main",
            "label": "Your Heavy Autocannon hull dmg stays below LMB Plasma Cannon total dmg",
            "metric": "derived.playerRotaryVsLmbRatio",
            "op": "<=",
            "target": 1,
            "actual": 0,
            "status": "pass"
          },
          {
            "id": "enemy_railgun_threat",
            "label": "Enemy Railgun lands real return hits on your Frigate",
            "metric": "weaponsTaken.railgun.totalDmg",
            "op": ">=",
            "target": 80,
            "actual": 107,
            "status": "pass"
          }
        ]
      },
      "errors": [],
      "aiPredictedVerdict": "great",
      "aiPredictedAnswers": {
        "plasma_cannon_feel": "Yes \u2014 feels great!",
        "own_heavy_auto": "Good finisher"
      },
      "aiReasoning": "Clean combat engagement (20.1s: shd:3, arm:1, off:0, shr:1, kill:0)."
    },
    "pt_frigate_vs_corvette_pack": {
      "scenarioId": "pt_frigate_vs_corvette_pack",
      "title": "Frigate Broadside vs. 3\u00d7 Corvettes (9pt Parity)",
      "passed": true,
      "outcome": "defeat",
      "elapsedSec": 21.6,
      "playerHullEndPct": 0,
      "milestones": {
        "shield_break": true,
        "kill": false,
        "mount_offline": true
      },
      "counts": {
        "shotsFired": 312,
        "hitsLanded": 118,
        "shieldBreaks": 7,
        "armorStrips": 6,
        "mountsDisabled": 4,
        "partsDetached": 4,
        "partsShattered": 0,
        "enemiesKilled": 0,
        "nanEvents": 0
      },
      "timings": {
        "firstShotSec": 10,
        "firstHitSec": 10.8,
        "firstShieldBreakSec": 10.9,
        "firstArmorStripSec": 11.8,
        "firstMountOfflineSec": 12.7,
        "firstShearSec": 12.9,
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
                "flanker_missiles",
                "heavy_rotary",
                "heavy_rotary"
              ]
            },
            {
              "hull": "corvette_mk1",
              "preset": null,
              "weapons": [
                "plasma_bolt",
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
          "enemyAvgHullPct": 90.1,
          "enemyMinHullPct": 72.7
        },
        "weaponsDealt": {
          "plasma_battery": {
            "shots": 9,
            "hits": 14,
            "hitPct": 100,
            "shieldDmg": 227,
            "armorDmg": 92,
            "hullDmg": 8,
            "totalDmg": 327,
            "shieldBreaks": 3,
            "kills": 0
          },
          "siphon_tether": {
            "shots": 0,
            "hits": 0,
            "hitPct": 0,
            "shieldDmg": 0,
            "armorDmg": 9,
            "hullDmg": 13,
            "totalDmg": 22,
            "shieldBreaks": 0,
            "kills": 0
          },
          "plasma_bolt": {
            "shots": 1,
            "hits": 2,
            "hitPct": 100,
            "shieldDmg": 0,
            "armorDmg": 21,
            "hullDmg": 90,
            "totalDmg": 111,
            "shieldBreaks": 0,
            "kills": 0
          }
        },
        "weaponsTaken": {
          "railgun": {
            "hits": 4,
            "shieldDmg": 147,
            "armorDmg": 52,
            "hullDmg": 124,
            "totalDmg": 323,
            "shieldBreaks": 0
          },
          "plasma_battery": {
            "hits": 52,
            "shieldDmg": 309,
            "armorDmg": 108,
            "hullDmg": 329,
            "totalDmg": 746,
            "shieldBreaks": 3
          },
          "siphon_tether": {
            "hits": 0,
            "shieldDmg": 0,
            "armorDmg": 19,
            "hullDmg": 76,
            "totalDmg": 95,
            "shieldBreaks": 0
          },
          "plasma_bolt": {
            "hits": 4,
            "shieldDmg": 51,
            "armorDmg": 66,
            "hullDmg": 40,
            "totalDmg": 157,
            "shieldBreaks": 0
          },
          "heavy_rotary": {
            "hits": 51,
            "shieldDmg": 18,
            "armorDmg": 84,
            "hullDmg": 549,
            "totalDmg": 651,
            "shieldBreaks": 1
          },
          "flanker_missiles": {
            "hits": 6,
            "shieldDmg": 0,
            "armorDmg": 0,
            "hullDmg": 48,
            "totalDmg": 48,
            "shieldBreaks": 0
          }
        },
        "ordnance": {
          "thermiteFired": 0,
          "thermitePdKills": 0,
          "thermitePdInterceptPct": null,
          "enemyPincerFired": 20,
          "enemyPincerHits": 6,
          "enemyPincerHitPct": 30,
          "playerMissilesShotDown": 2,
          "allyFired": {},
          "allyIntercepted": {},
          "enemyFired": {
            "flanker_missiles": 20
          },
          "enemyIntercepted": {
            "flanker_missiles": 2
          }
        },
        "specials": {
          "quadBurnDmgDealt": 0,
          "quadBurnDmgTaken": 0,
          "ionMountsDisabled": 0
        },
        "pacing": {
          "firstContactSec": 10.8,
          "avgCombatDistM": 2068,
          "minCombatDistM": 304,
          "p50DistM": 912
        },
        "controls": {
          "shieldModeSec": {
            "balanced": 8.9,
            "high_shields": 0,
            "high_engines": 11.9
          },
          "qShifts": 4,
          "boostSec": 0.2,
          "lmbShots": 1,
          "rmbShots": 0,
          "mmbShots": 9,
          "secCapFireSec": 0.2,
          "secCapLockouts": 1,
          "playerMissilesShotDown": 2
        },
        "perf": {
          "avgFps": null,
          "minFps": null
        },
        "derived": {
          "enemyRotaryHullSharePct": 47.1,
          "playerRotaryVsLmbRatio": 0,
          "ionImpactScore": 0
        }
      },
      "criteriaEval": {
        "passedCount": 0,
        "failedCount": 3,
        "skippedCount": 0,
        "totalCount": 3,
        "items": [
          {
            "id": "frigate_holds_line",
            "label": "Frigate survives >= 25s against 3 Corvettes",
            "metric": "elapsedSec",
            "op": ">=",
            "target": 25,
            "actual": 21.6,
            "status": "fail"
          },
          {
            "id": "corvette_attrition",
            "label": "At least 1 Corvette destroyed or brought <= 35% hull",
            "metric": "fleetEnd.enemyMinHullPct",
            "op": "<=",
            "target": 35,
            "actual": 72.7,
            "status": "fail"
          },
          {
            "id": "ion_fries_mount",
            "label": "Ion Beam disables at least 1 enemy mount or deals >= 40 dmg",
            "metric": "derived.ionImpactScore",
            "op": ">=",
            "target": 1,
            "actual": 0,
            "status": "fail"
          }
        ]
      },
      "errors": [],
      "aiPredictedVerdict": "tweak",
      "aiPredictedAnswers": {
        "frig_vs_3corv": "Corvettes melt Frigate way too fast",
        "ion_beam_feel": "Rewarding & clear"
      },
      "aiReasoning": "AI lost after 21.6s (7 shd, 6 arm, 4 shr) \u2014 challenging."
    }
  }
};
})(window);
