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
  "generatedAt": "2026-12-23T00:01:15Z",
  "buildTag": "v0.19.15-heavy-autocannon-flat-nerf",
  "version": "0.19.15",
  "playlistId": "focus_v0_19_15_ion_pd_thermite_pincer_hvyauto_retest",
  "playlistTitle": "Fighter \u2192 Frigate Balance & Core-15 Weapon Loadouts",
  "scenarios": {
    "pt_bombers_vs_ciws_frigate": {
      "scenarioId": "pt_bombers_vs_ciws_frigate",
      "title": "3\u00d7 Bombers (Thermite) vs. CIWS Frigate",
      "passed": false,
      "outcome": "defeat",
      "elapsedSec": 22.8,
      "playerHullEndPct": 0,
      "milestones": {
        "fired": false,
        "hit": true,
        "shield_break": false
      },
      "counts": {
        "shotsFired": 0,
        "hitsLanded": 61,
        "shieldBreaks": 0,
        "armorStrips": 0,
        "mountsDisabled": 0,
        "partsDetached": 4,
        "partsShattered": 0,
        "enemiesKilled": 0,
        "nanEvents": 0
      },
      "timings": {
        "firstShotSec": null,
        "firstHitSec": 13.3,
        "firstShieldBreakSec": null,
        "firstArmorStripSec": null,
        "firstMountOfflineSec": null,
        "firstShearSec": 13.5,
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
          "allyAlive": 1,
          "allyTotal": 3,
          "enemyAlive": 1,
          "enemyTotal": 1,
          "enemyAvgHullPct": 100,
          "enemyMinHullPct": 100
        },
        "weaponsDealt": {},
        "weaponsTaken": {
          "heavy_rotary": {
            "hits": 13,
            "shieldDmg": 0,
            "armorDmg": 0,
            "hullDmg": 195,
            "totalDmg": 195,
            "shieldBreaks": 0
          },
          "siphon_tether": {
            "hits": 0,
            "shieldDmg": 0,
            "armorDmg": 0,
            "hullDmg": 26,
            "totalDmg": 26,
            "shieldBreaks": 0
          }
        },
        "ordnance": {
          "thermiteFired": 6,
          "thermitePdKills": 2,
          "thermitePdInterceptPct": 33.3,
          "enemyPincerFired": 0,
          "enemyPincerHits": 0,
          "enemyPincerHitPct": null,
          "playerMissilesShotDown": 0,
          "allyFired": {
            "rocket_salvo": 6
          },
          "allyIntercepted": {
            "rocket_salvo": 2
          },
          "enemyFired": {},
          "enemyIntercepted": {}
        },
        "specials": {
          "quadBurnDmgDealt": 34,
          "quadBurnDmgTaken": 0,
          "ionMountsDisabled": 0
        },
        "pacing": {
          "firstContactSec": 12.2,
          "avgCombatDistM": 2392,
          "minCombatDistM": 254,
          "p50DistM": 1357
        },
        "controls": {
          "shieldModeSec": {
            "balanced": 0,
            "high_shields": 0,
            "high_engines": 0
          },
          "qShifts": 0,
          "boostSec": 4.4,
          "lmbShots": 0,
          "rmbShots": 0,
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
          "enemyRotaryHullSharePct": 88.2,
          "playerRotaryVsLmbRatio": null,
          "ionImpactScore": 0
        }
      },
      "criteriaEval": {
        "passedCount": 4,
        "failedCount": 0,
        "skippedCount": 0,
        "totalCount": 4,
        "items": [
          {
            "id": "pd_active",
            "label": "Enemy CIWS shoots down >= 25% of Thermite Rockets",
            "metric": "ordnance.thermitePdInterceptPct",
            "op": ">=",
            "target": 25,
            "actual": 33.3,
            "status": "pass"
          },
          {
            "id": "thermite_burn",
            "label": "Thermite quadrant burn triggers on Frigate",
            "metric": "specials.quadBurnDmgDealt",
            "op": ">=",
            "target": 10,
            "actual": 34,
            "status": "pass"
          },
          {
            "id": "no_instashred",
            "label": "CIWS Frigate survives opening pass (duration >= 14s or enemy alive)",
            "metric": "elapsedSec",
            "op": ">=",
            "target": 14,
            "actual": 22.8,
            "status": "pass"
          },
          {
            "id": "frigate_not_shredded",
            "label": "Frigate keeps >= 20% hull (humans: Bombers shred too easily)",
            "metric": "fleetEnd.enemyMinHullPct",
            "op": ">=",
            "target": 20,
            "actual": 100,
            "status": "pass"
          }
        ]
      },
      "errors": [],
      "aiPredictedVerdict": "off",
      "aiPredictedAnswers": {
        "frigate_pd_vis": "Too weak / barely noticed",
        "thermite_vs_frigate": "Bombers felt too weak"
      },
      "aiReasoning": "Missed required milestones (outcome=defeat, 22.8s)."
    },
    "pt_bombers_ion_vs_pincer_frigate": {
      "scenarioId": "pt_bombers_ion_vs_pincer_frigate",
      "title": "4\u00d7 Bombers (Ion Lead + Thermite Wing) vs. Pincer Frigate",
      "passed": true,
      "outcome": "defeat",
      "elapsedSec": 15.8,
      "playerHullEndPct": 0,
      "milestones": {
        "fired": true,
        "shield_break": true,
        "kill": false
      },
      "counts": {
        "shotsFired": 17,
        "hitsLanded": 75,
        "shieldBreaks": 1,
        "armorStrips": 0,
        "mountsDisabled": 0,
        "partsDetached": 1,
        "partsShattered": 0,
        "enemiesKilled": 0,
        "nanEvents": 0
      },
      "timings": {
        "firstShotSec": 13.5,
        "firstHitSec": 13.6,
        "firstShieldBreakSec": 15.3,
        "firstArmorStripSec": null,
        "firstMountOfflineSec": null,
        "firstShearSec": 14.2,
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
          "playerHullPct": 0,
          "allyAlive": 3,
          "allyTotal": 4,
          "enemyAlive": 1,
          "enemyTotal": 1,
          "enemyAvgHullPct": 100,
          "enemyMinHullPct": 100
        },
        "weaponsDealt": {
          "ballistic_stream": {
            "shots": 2,
            "hits": 6,
            "hitPct": 100,
            "shieldDmg": 30,
            "armorDmg": 0,
            "hullDmg": 0,
            "totalDmg": 30,
            "shieldBreaks": 0,
            "kills": 0
          },
          "siphon_tether": {
            "shots": 0,
            "hits": 0,
            "hitPct": 0,
            "shieldDmg": 2,
            "armorDmg": 0,
            "hullDmg": 0,
            "totalDmg": 2,
            "shieldBreaks": 0,
            "kills": 0
          }
        },
        "weaponsTaken": {
          "plasma_battery": {
            "hits": 7,
            "shieldDmg": 0,
            "armorDmg": 0,
            "hullDmg": 133,
            "totalDmg": 133,
            "shieldBreaks": 0
          },
          "flanker_missiles": {
            "hits": 2,
            "shieldDmg": 0,
            "armorDmg": 0,
            "hullDmg": 16,
            "totalDmg": 16,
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
          "thermiteFired": 10,
          "thermitePdKills": 2,
          "thermitePdInterceptPct": 20,
          "enemyPincerFired": 10,
          "enemyPincerHits": 3,
          "enemyPincerHitPct": 30,
          "playerMissilesShotDown": 0,
          "allyFired": {
            "rocket_salvo": 10
          },
          "allyIntercepted": {
            "rocket_salvo": 2
          },
          "enemyFired": {
            "flanker_missiles": 10
          },
          "enemyIntercepted": {
            "flanker_missiles": 1
          }
        },
        "specials": {
          "quadBurnDmgDealt": 5,
          "quadBurnDmgTaken": 0,
          "ionMountsDisabled": 0
        },
        "pacing": {
          "firstContactSec": 13.1,
          "avgCombatDistM": 3083,
          "minCombatDistM": 279,
          "p50DistM": 3019
        },
        "controls": {
          "shieldModeSec": {
            "balanced": 0,
            "high_shields": 0,
            "high_engines": 0
          },
          "qShifts": 0,
          "boostSec": 2.2,
          "lmbShots": 2,
          "rmbShots": 0,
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
          "enemyRotaryHullSharePct": 0,
          "playerRotaryVsLmbRatio": null,
          "ionImpactScore": 0
        }
      },
      "criteriaEval": {
        "passedCount": 1,
        "failedCount": 3,
        "skippedCount": 0,
        "totalCount": 4,
        "items": [
          {
            "id": "pincer_dodgeable",
            "label": "Enemy Pincer Cruise hit rate on Bombers <= 30%",
            "metric": "ordnance.enemyPincerHitPct",
            "op": "<=",
            "target": 30,
            "actual": 30,
            "status": "pass"
          },
          {
            "id": "ion_contributed",
            "label": "Player Ion Beam deals shield/hull pressure",
            "metric": "weaponsDealt.siphon_tether.totalDmg",
            "op": ">=",
            "target": 15,
            "actual": 2,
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
            "actual": 100,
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
      "aiReasoning": "3 objective criteria miss(es). Fast defeat in 15.8s."
    },
    "pt_corvette_screen_vs_fighters": {
      "scenarioId": "pt_corvette_screen_vs_fighters",
      "title": "Corvette CIWS Screen vs. 3\u00d7 Fighters",
      "passed": true,
      "outcome": "auto_complete",
      "elapsedSec": 20.5,
      "playerHullEndPct": 97,
      "milestones": {
        "fired": true,
        "hit": true,
        "kill": false
      },
      "counts": {
        "shotsFired": 273,
        "hitsLanded": 13,
        "shieldBreaks": 1,
        "armorStrips": 1,
        "mountsDisabled": 0,
        "partsDetached": 1,
        "partsShattered": 0,
        "enemiesKilled": 0,
        "nanEvents": 0
      },
      "timings": {
        "firstShotSec": 11.6,
        "firstHitSec": 13,
        "firstShieldBreakSec": 18.1,
        "firstArmorStripSec": 18.3,
        "firstMountOfflineSec": null,
        "firstShearSec": 18.3,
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
          "playerHullPct": 97,
          "allyAlive": 1,
          "allyTotal": 1,
          "enemyAlive": 3,
          "enemyTotal": 3,
          "enemyAvgHullPct": 75.8,
          "enemyMinHullPct": 54.6
        },
        "weaponsDealt": {
          "flanker_missiles": {
            "shots": 1,
            "hits": 2,
            "hitPct": 100,
            "shieldDmg": 0,
            "armorDmg": 0,
            "hullDmg": 16,
            "totalDmg": 16,
            "shieldBreaks": 0,
            "kills": 0
          },
          "railgun": {
            "shots": 2,
            "hits": 0,
            "hitPct": 0,
            "shieldDmg": 0,
            "armorDmg": 0,
            "hullDmg": 0,
            "totalDmg": 0,
            "shieldBreaks": 0,
            "kills": 0
          },
          "heavy_rotary": {
            "shots": 40,
            "hits": 11,
            "hitPct": 27.5,
            "shieldDmg": 0,
            "armorDmg": 0,
            "hullDmg": 121,
            "totalDmg": 121,
            "shieldBreaks": 0,
            "kills": 0
          }
        },
        "weaponsTaken": {
          "ballistic_stream": {
            "hits": 3,
            "shieldDmg": 15,
            "armorDmg": 0,
            "hullDmg": 0,
            "totalDmg": 15,
            "shieldBreaks": 0
          },
          "swarm_missile": {
            "hits": 2,
            "shieldDmg": 15,
            "armorDmg": 0,
            "hullDmg": 0,
            "totalDmg": 15,
            "shieldBreaks": 0
          },
          "shrapnel_cone": {
            "hits": 3,
            "shieldDmg": 20,
            "armorDmg": 0,
            "hullDmg": 0,
            "totalDmg": 20,
            "shieldBreaks": 0
          },
          "dumbfire_rocket": {
            "hits": 2,
            "shieldDmg": 24,
            "armorDmg": 18,
            "hullDmg": 5,
            "totalDmg": 47,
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
          "playerMissilesShotDown": 10,
          "allyFired": {
            "flanker_missiles": 10
          },
          "allyIntercepted": {
            "flanker_missiles": 4
          },
          "enemyFired": {
            "swarm_missile": 16,
            "dumbfire_rocket": 8
          },
          "enemyIntercepted": {
            "dumbfire_rocket": 5,
            "swarm_missile": 5
          }
        },
        "specials": {
          "quadBurnDmgDealt": 0,
          "quadBurnDmgTaken": 0,
          "ionMountsDisabled": 0
        },
        "pacing": {
          "firstContactSec": 12.8,
          "avgCombatDistM": 2781,
          "minCombatDistM": 126,
          "p50DistM": 1753
        },
        "controls": {
          "shieldModeSec": {
            "balanced": 12.8,
            "high_shields": 0,
            "high_engines": 7.7
          },
          "qShifts": 2,
          "boostSec": 2.9,
          "lmbShots": 2,
          "rmbShots": 1,
          "mmbShots": 40,
          "secCapFireSec": 3.6,
          "secCapLockouts": 0,
          "playerMissilesShotDown": 10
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
            "id": "ciws_primary_work",
            "label": "Heavy Autocannon (MMB) lands meaningful damage on Fighters",
            "metric": "weaponsDealt.heavy_rotary.totalDmg",
            "op": ">=",
            "target": 80,
            "actual": 121,
            "status": "pass"
          },
          {
            "id": "fighter_pressure",
            "label": "At least 1 Fighter killed or damaged below 60% hull",
            "metric": "fleetEnd.enemyMinHullPct",
            "op": "<=",
            "target": 60,
            "actual": 54.6,
            "status": "pass"
          },
          {
            "id": "corvette_survives",
            "label": "Corvette holds out at least 20s against 3 Fighters",
            "metric": "elapsedSec",
            "op": ">=",
            "target": 20,
            "actual": 20.5,
            "status": "pass"
          }
        ]
      },
      "errors": [],
      "aiPredictedVerdict": "tweak",
      "aiPredictedAnswers": {
        "corvette_screen": "Strong & satisfying",
        "corvette_mmb_feel": "Crisp & punchy"
      },
      "aiReasoning": "Criteria clean, no dominance flags (20.5s, shd:1, kill:0). Calibrated toward 2 prior human run(s) (avg 2.3)."
    },
    "pt_corvette_duel_plasma_vs_rail": {
      "scenarioId": "pt_corvette_duel_plasma_vs_rail",
      "title": "Corvette 1v1: Plasma/Ion/Plasma vs. Rail/Pincer/CIWS",
      "passed": true,
      "outcome": "defeat",
      "elapsedSec": 11.1,
      "playerHullEndPct": 0,
      "milestones": {
        "fired": true,
        "shield_break": true,
        "kill": false
      },
      "counts": {
        "shotsFired": 142,
        "hitsLanded": 38,
        "shieldBreaks": 3,
        "armorStrips": 2,
        "mountsDisabled": 2,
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
          "playerHullPct": 0,
          "allyAlive": 0,
          "allyTotal": 1,
          "enemyAlive": 1,
          "enemyTotal": 1,
          "enemyAvgHullPct": 89.1,
          "enemyMinHullPct": 89.1
        },
        "weaponsDealt": {
          "plasma_battery": {
            "shots": 5,
            "hits": 8,
            "hitPct": 100,
            "shieldDmg": 89,
            "armorDmg": 9,
            "hullDmg": 39,
            "totalDmg": 137,
            "shieldBreaks": 0,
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
            "hits": 33,
            "shieldDmg": 27,
            "armorDmg": 13,
            "hullDmg": 291,
            "totalDmg": 331,
            "shieldBreaks": 1
          },
          "flanker_missiles": {
            "hits": 3,
            "shieldDmg": 16,
            "armorDmg": 0,
            "hullDmg": 8,
            "totalDmg": 24,
            "shieldBreaks": 0
          }
        },
        "ordnance": {
          "thermiteFired": 0,
          "thermitePdKills": 0,
          "thermitePdInterceptPct": null,
          "enemyPincerFired": 10,
          "enemyPincerHits": 3,
          "enemyPincerHitPct": 30,
          "playerMissilesShotDown": 2,
          "allyFired": {},
          "allyIntercepted": {},
          "enemyFired": {
            "flanker_missiles": 10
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
          "firstContactSec": 8.7,
          "avgCombatDistM": 2996,
          "minCombatDistM": 207,
          "p50DistM": 2881
        },
        "controls": {
          "shieldModeSec": {
            "balanced": 4.3,
            "high_shields": 0,
            "high_engines": 6
          },
          "qShifts": 2,
          "boostSec": 2.7,
          "lmbShots": 1,
          "rmbShots": 0,
          "mmbShots": 5,
          "secCapFireSec": 0.1,
          "secCapLockouts": 1,
          "playerMissilesShotDown": 2
        },
        "perf": {
          "avgFps": null,
          "minFps": null
        },
        "derived": {
          "enemyRotaryHullSharePct": 97.3,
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
            "actual": 11.1,
            "status": "fail"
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
            "actual": 97.3,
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
      "aiReasoning": "2 objective criteria miss(es). Enemy heavy_rotary dealt 97% of hull damage (humans flag single-weapon shredding). Fast defeat in 11.1s."
    },
    "pt_frigate_mmb_plasma_vs_ciws": {
      "scenarioId": "pt_frigate_mmb_plasma_vs_ciws",
      "title": "Frigate 1v1 MMB Split: Plasma Battery vs. Heavy Autocannon",
      "passed": true,
      "outcome": "auto_complete",
      "elapsedSec": 46,
      "playerHullEndPct": 81,
      "milestones": {
        "shield_break": true,
        "armor_strip": true,
        "mount_offline": true
      },
      "counts": {
        "shotsFired": 360,
        "hitsLanded": 43,
        "shieldBreaks": 3,
        "armorStrips": 2,
        "mountsDisabled": 1,
        "partsDetached": 0,
        "partsShattered": 0,
        "enemiesKilled": 0,
        "nanEvents": 0
      },
      "timings": {
        "firstShotSec": 9.8,
        "firstHitSec": 10.7,
        "firstShieldBreakSec": 11.9,
        "firstArmorStripSec": 15.6,
        "firstMountOfflineSec": 43.5,
        "firstShearSec": null,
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
          "playerHullPct": 81,
          "allyAlive": 1,
          "allyTotal": 1,
          "enemyAlive": 1,
          "enemyTotal": 1,
          "enemyAvgHullPct": 89.4,
          "enemyMinHullPct": 89.4
        },
        "weaponsDealt": {
          "flanker_missiles": {
            "shots": 3,
            "hits": 17,
            "hitPct": 100,
            "shieldDmg": 92,
            "armorDmg": 12,
            "hullDmg": 24,
            "totalDmg": 128,
            "shieldBreaks": 1,
            "kills": 0
          },
          "plasma_battery": {
            "shots": 13,
            "hits": 25,
            "hitPct": 100,
            "shieldDmg": 454,
            "armorDmg": 30,
            "hullDmg": 160,
            "totalDmg": 644,
            "shieldBreaks": 1,
            "kills": 0
          },
          "railgun": {
            "shots": 1,
            "hits": 1,
            "hitPct": 100,
            "shieldDmg": 0,
            "armorDmg": 118,
            "hullDmg": 0,
            "totalDmg": 118,
            "shieldBreaks": 0,
            "kills": 0
          }
        },
        "weaponsTaken": {
          "heavy_rotary": {
            "hits": 37,
            "shieldDmg": 252,
            "armorDmg": 6,
            "hullDmg": 60,
            "totalDmg": 318,
            "shieldBreaks": 1
          },
          "siphon_tether": {
            "hits": 0,
            "shieldDmg": 70,
            "armorDmg": 3,
            "hullDmg": 0,
            "totalDmg": 73,
            "shieldBreaks": 0
          },
          "railgun": {
            "hits": 2,
            "shieldDmg": 0,
            "armorDmg": 94,
            "hullDmg": 158,
            "totalDmg": 252,
            "shieldBreaks": 0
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
            "flanker_missiles": 30
          },
          "allyIntercepted": {
            "flanker_missiles": 8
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
          "avgCombatDistM": 1303,
          "minCombatDistM": 424,
          "p50DistM": 634
        },
        "controls": {
          "shieldModeSec": {
            "balanced": 33.7,
            "high_shields": 0,
            "high_engines": 12.3
          },
          "qShifts": 4,
          "boostSec": 0.3,
          "lmbShots": 1,
          "rmbShots": 3,
          "mmbShots": 13,
          "secCapFireSec": 0.2,
          "secCapLockouts": 1,
          "playerMissilesShotDown": 0
        },
        "perf": {
          "avgFps": null,
          "minFps": null
        },
        "derived": {
          "enemyRotaryHullSharePct": 27.5,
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
            "actual": 644,
            "status": "pass"
          },
          {
            "id": "ciws_hull_share",
            "label": "Enemy Heavy Autocannon stays <= 45% of hull damage taken",
            "metric": "derived.enemyRotaryHullSharePct",
            "op": "<=",
            "target": 45,
            "actual": 27.5,
            "status": "pass"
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
      "aiPredictedVerdict": "tweak",
      "aiPredictedAnswers": {
        "mmb_warship_split": "About even",
        "frigate_rhythm": "A bit busy / clunky"
      },
      "aiReasoning": "Enemy railgun dealt 72% of hull damage (humans flag single-weapon shredding)."
    },
    "pt_frigate_lmb_plasma_vs_rail": {
      "scenarioId": "pt_frigate_lmb_plasma_vs_rail",
      "title": "Frigate 1v1 LMB: Twin Plasma Cannons vs. Railguns",
      "passed": true,
      "outcome": "auto_complete",
      "elapsedSec": 34.4,
      "playerHullEndPct": 76,
      "milestones": {
        "shield_break": true,
        "armor_strip": true,
        "part_event": true
      },
      "counts": {
        "shotsFired": 355,
        "hitsLanded": 55,
        "shieldBreaks": 5,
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
        "firstShieldBreakSec": 12.4,
        "firstArmorStripSec": 21.2,
        "firstMountOfflineSec": null,
        "firstShearSec": 34.4,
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
          "playerHullPct": 76,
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
            "hits": 12,
            "hitPct": 100,
            "shieldDmg": 88,
            "armorDmg": 8,
            "hullDmg": 0,
            "totalDmg": 96,
            "shieldBreaks": 0,
            "kills": 0
          },
          "heavy_rotary": {
            "shots": 47,
            "hits": 39,
            "hitPct": 83,
            "shieldDmg": 302,
            "armorDmg": 8,
            "hullDmg": 0,
            "totalDmg": 310,
            "shieldBreaks": 0,
            "kills": 0
          },
          "plasma_bolt": {
            "shots": 2,
            "hits": 4,
            "hitPct": 100,
            "shieldDmg": 200,
            "armorDmg": 51,
            "hullDmg": 0,
            "totalDmg": 251,
            "shieldBreaks": 2,
            "kills": 0
          }
        },
        "weaponsTaken": {
          "plasma_battery": {
            "hits": 27,
            "shieldDmg": 269,
            "armorDmg": 198,
            "hullDmg": 38,
            "totalDmg": 505,
            "shieldBreaks": 3
          },
          "flanker_missiles": {
            "hits": 13,
            "shieldDmg": 96,
            "armorDmg": 0,
            "hullDmg": 8,
            "totalDmg": 104,
            "shieldBreaks": 0
          },
          "railgun": {
            "hits": 3,
            "shieldDmg": 104,
            "armorDmg": 27,
            "hullDmg": 234,
            "totalDmg": 365,
            "shieldBreaks": 0
          }
        },
        "ordnance": {
          "thermiteFired": 0,
          "thermitePdKills": 0,
          "thermitePdInterceptPct": null,
          "enemyPincerFired": 30,
          "enemyPincerHits": 13,
          "enemyPincerHitPct": 43.3,
          "playerMissilesShotDown": 7,
          "allyFired": {
            "flanker_missiles": 20
          },
          "allyIntercepted": {
            "flanker_missiles": 4
          },
          "enemyFired": {
            "flanker_missiles": 30
          },
          "enemyIntercepted": {
            "flanker_missiles": 7
          }
        },
        "specials": {
          "quadBurnDmgDealt": 0,
          "quadBurnDmgTaken": 0,
          "ionMountsDisabled": 0
        },
        "pacing": {
          "firstContactSec": 10.7,
          "avgCombatDistM": 1492,
          "minCombatDistM": 424,
          "p50DistM": 588
        },
        "controls": {
          "shieldModeSec": {
            "balanced": 22.1,
            "high_shields": 0,
            "high_engines": 12.4
          },
          "qShifts": 4,
          "boostSec": 0.3,
          "lmbShots": 2,
          "rmbShots": 2,
          "mmbShots": 47,
          "secCapFireSec": 5.1,
          "secCapLockouts": 0,
          "playerMissilesShotDown": 7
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
        "passedCount": 3,
        "failedCount": 0,
        "skippedCount": 0,
        "totalCount": 3,
        "items": [
          {
            "id": "plasma_cannon_leads",
            "label": "Plasma Cannon deals >= 250 total damage",
            "metric": "weaponsDealt.plasma_bolt.totalDmg",
            "op": ">=",
            "target": 250,
            "actual": 251,
            "status": "pass"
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
            "actual": 365,
            "status": "pass"
          }
        ]
      },
      "errors": [],
      "aiPredictedVerdict": "tweak",
      "aiPredictedAnswers": {
        "plasma_cannon_feel": "Yes \u2014 feels great!",
        "own_heavy_auto": "Good finisher"
      },
      "aiReasoning": "Enemy railgun dealt 84% of hull damage (humans flag single-weapon shredding)."
    },
    "pt_frigate_vs_corvette_pack": {
      "scenarioId": "pt_frigate_vs_corvette_pack",
      "title": "Frigate Broadside vs. 3\u00d7 Corvettes (9pt Parity)",
      "passed": true,
      "outcome": "defeat",
      "elapsedSec": 24.9,
      "playerHullEndPct": 0,
      "milestones": {
        "shield_break": true,
        "kill": false,
        "mount_offline": true
      },
      "counts": {
        "shotsFired": 370,
        "hitsLanded": 134,
        "shieldBreaks": 10,
        "armorStrips": 7,
        "mountsDisabled": 5,
        "partsDetached": 2,
        "partsShattered": 1,
        "enemiesKilled": 0,
        "nanEvents": 0
      },
      "timings": {
        "firstShotSec": 9,
        "firstHitSec": 9.8,
        "firstShieldBreakSec": 9.9,
        "firstArmorStripSec": 10.6,
        "firstMountOfflineSec": 11.6,
        "firstShearSec": 13.6,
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
          "enemyAlive": 3,
          "enemyTotal": 3,
          "enemyAvgHullPct": 87.6,
          "enemyMinHullPct": 78.5
        },
        "weaponsDealt": {
          "plasma_battery": {
            "shots": 11,
            "hits": 20,
            "hitPct": 100,
            "shieldDmg": 234,
            "armorDmg": 97,
            "hullDmg": 111,
            "totalDmg": 442,
            "shieldBreaks": 5,
            "kills": 0
          },
          "siphon_tether": {
            "shots": 0,
            "hits": 0,
            "hitPct": 0,
            "shieldDmg": 1,
            "armorDmg": 5,
            "hullDmg": 19,
            "totalDmg": 25,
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
          "railgun": {
            "hits": 4,
            "shieldDmg": 73,
            "armorDmg": 36,
            "hullDmg": 238,
            "totalDmg": 347,
            "shieldBreaks": 0
          },
          "plasma_battery": {
            "hits": 48,
            "shieldDmg": 209,
            "armorDmg": 148,
            "hullDmg": 248,
            "totalDmg": 605,
            "shieldBreaks": 3
          },
          "siphon_tether": {
            "hits": 0,
            "shieldDmg": 47,
            "armorDmg": 35,
            "hullDmg": 42,
            "totalDmg": 124,
            "shieldBreaks": 0
          },
          "plasma_bolt": {
            "hits": 4,
            "shieldDmg": 132,
            "armorDmg": 67,
            "hullDmg": 2,
            "totalDmg": 201,
            "shieldBreaks": 1
          },
          "heavy_rotary": {
            "hits": 77,
            "shieldDmg": 56,
            "armorDmg": 43,
            "hullDmg": 660,
            "totalDmg": 759,
            "shieldBreaks": 0
          },
          "flanker_missiles": {
            "hits": 7,
            "shieldDmg": 8,
            "armorDmg": 0,
            "hullDmg": 48,
            "totalDmg": 56,
            "shieldBreaks": 0
          }
        },
        "ordnance": {
          "thermiteFired": 0,
          "thermitePdKills": 0,
          "thermitePdInterceptPct": null,
          "enemyPincerFired": 20,
          "enemyPincerHits": 7,
          "enemyPincerHitPct": 35,
          "playerMissilesShotDown": 1,
          "allyFired": {},
          "allyIntercepted": {},
          "enemyFired": {
            "flanker_missiles": 20
          },
          "enemyIntercepted": {
            "flanker_missiles": 1
          }
        },
        "specials": {
          "quadBurnDmgDealt": 0,
          "quadBurnDmgTaken": 0,
          "ionMountsDisabled": 2
        },
        "pacing": {
          "firstContactSec": 9.8,
          "avgCombatDistM": 1666,
          "minCombatDistM": 258,
          "p50DistM": 395
        },
        "controls": {
          "shieldModeSec": {
            "balanced": 10.4,
            "high_shields": 0,
            "high_engines": 13.8
          },
          "qShifts": 8,
          "boostSec": 0.2,
          "lmbShots": 1,
          "rmbShots": 0,
          "mmbShots": 11,
          "secCapFireSec": 0.2,
          "secCapLockouts": 2,
          "playerMissilesShotDown": 1
        },
        "perf": {
          "avgFps": null,
          "minFps": null
        },
        "derived": {
          "enemyRotaryHullSharePct": 53.3,
          "playerRotaryVsLmbRatio": 0,
          "ionImpactScore": 2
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
            "actual": 24.9,
            "status": "fail"
          },
          {
            "id": "corvette_attrition",
            "label": "At least 1 Corvette destroyed or brought <= 35% hull",
            "metric": "fleetEnd.enemyMinHullPct",
            "op": "<=",
            "target": 35,
            "actual": 78.5,
            "status": "fail"
          },
          {
            "id": "ion_fries_mount",
            "label": "Ion Beam disables at least 1 enemy mount or deals >= 40 dmg",
            "metric": "derived.ionImpactScore",
            "op": ">=",
            "target": 1,
            "actual": 2,
            "status": "pass"
          }
        ]
      },
      "errors": [],
      "aiPredictedVerdict": "off",
      "aiPredictedAnswers": {
        "frig_vs_3corv": "Corvettes melt Frigate way too fast",
        "ion_beam_feel": "Rewarding & clear"
      },
      "aiReasoning": "2 objective criteria miss(es). Fast defeat in 24.9s."
    }
  }
};
})(window);
