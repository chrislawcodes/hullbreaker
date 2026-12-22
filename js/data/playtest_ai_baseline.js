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
  "generatedAt": "2026-12-22T19:23:32Z",
  "buildTag": "v0.19.14-ion-rework-pd-thermite-pincer",
  "version": "0.19.14",
  "playlistId": "focus_v0_19_14_ion_pd_thermite_pincer_retest",
  "playlistTitle": "Fighter \u2192 Frigate Balance & Core-15 Weapon Loadouts",
  "scenarios": {
    "pt_bombers_vs_ciws_frigate": {
      "scenarioId": "pt_bombers_vs_ciws_frigate",
      "title": "3\u00d7 Bombers (Thermite) vs. CIWS Frigate",
      "passed": true,
      "outcome": "auto_complete",
      "elapsedSec": 29.6,
      "playerHullEndPct": 4,
      "milestones": {
        "fired": true,
        "hit": true,
        "shield_break": false
      },
      "counts": {
        "shotsFired": 1,
        "hitsLanded": 35,
        "shieldBreaks": 0,
        "armorStrips": 0,
        "mountsDisabled": 0,
        "partsDetached": 3,
        "partsShattered": 0,
        "enemiesKilled": 0,
        "nanEvents": 0
      },
      "timings": {
        "firstShotSec": 29.6,
        "firstHitSec": 13.5,
        "firstShieldBreakSec": null,
        "firstArmorStripSec": null,
        "firstMountOfflineSec": null,
        "firstShearSec": 12.8,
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
          "playerHullPct": 4,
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
            "hits": 9,
            "shieldDmg": 0,
            "armorDmg": 0,
            "hullDmg": 180,
            "totalDmg": 180,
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
          "thermitePdKills": 0,
          "thermitePdInterceptPct": 0,
          "enemyPincerFired": 0,
          "enemyPincerHits": 0,
          "enemyPincerHitPct": null,
          "playerMissilesShotDown": 0,
          "allyFired": {
            "rocket_salvo": 6
          },
          "allyIntercepted": {},
          "enemyFired": {},
          "enemyIntercepted": {}
        },
        "specials": {
          "quadBurnDmgDealt": 69,
          "quadBurnDmgTaken": 0,
          "ionMountsDisabled": 0
        },
        "pacing": {
          "firstContactSec": 12.2,
          "avgCombatDistM": 2293,
          "minCombatDistM": 258,
          "p50DistM": 1847
        },
        "controls": {
          "shieldModeSec": {
            "balanced": 0,
            "high_shields": 0,
            "high_engines": 0
          },
          "qShifts": 0,
          "boostSec": 5,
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
          "enemyRotaryHullSharePct": 87.4,
          "playerRotaryVsLmbRatio": null,
          "ionImpactScore": 0
        }
      },
      "criteriaEval": {
        "passedCount": 3,
        "failedCount": 1,
        "skippedCount": 0,
        "totalCount": 4,
        "items": [
          {
            "id": "pd_active",
            "label": "Enemy CIWS shoots down >= 25% of Thermite Rockets",
            "metric": "ordnance.thermitePdInterceptPct",
            "op": ">=",
            "target": 25,
            "actual": 0,
            "status": "fail"
          },
          {
            "id": "thermite_burn",
            "label": "Thermite quadrant burn triggers on Frigate",
            "metric": "specials.quadBurnDmgDealt",
            "op": ">=",
            "target": 10,
            "actual": 69,
            "status": "pass"
          },
          {
            "id": "no_instashred",
            "label": "CIWS Frigate survives opening pass (duration >= 14s or enemy alive)",
            "metric": "elapsedSec",
            "op": ">=",
            "target": 14,
            "actual": 29.6,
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
      "aiReasoning": "1 objective criteria miss(es). Enemy heavy_rotary dealt 87% of hull damage (humans flag single-weapon shredding). Calibrated toward 2 prior human run(s) (avg 1.3)."
    },
    "pt_bombers_ion_vs_pincer_frigate": {
      "scenarioId": "pt_bombers_ion_vs_pincer_frigate",
      "title": "4\u00d7 Bombers (Ion Lead + Thermite Wing) vs. Pincer Frigate",
      "passed": true,
      "outcome": "defeat",
      "elapsedSec": 27.4,
      "playerHullEndPct": 0,
      "milestones": {
        "fired": true,
        "shield_break": true,
        "kill": false
      },
      "counts": {
        "shotsFired": 22,
        "hitsLanded": 122,
        "shieldBreaks": 1,
        "armorStrips": 0,
        "mountsDisabled": 0,
        "partsDetached": 2,
        "partsShattered": 0,
        "enemiesKilled": 0,
        "nanEvents": 0
      },
      "timings": {
        "firstShotSec": 12.6,
        "firstHitSec": 12.8,
        "firstShieldBreakSec": 14.3,
        "firstArmorStripSec": null,
        "firstMountOfflineSec": null,
        "firstShearSec": 13,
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
          "siphon_tether": {
            "shots": 0,
            "hits": 0,
            "hitPct": 0,
            "shieldDmg": 3,
            "armorDmg": 4,
            "hullDmg": 0,
            "totalDmg": 7,
            "shieldBreaks": 0,
            "kills": 0
          },
          "ballistic_stream": {
            "shots": 2,
            "hits": 6,
            "hitPct": 100,
            "shieldDmg": 25,
            "armorDmg": 3,
            "hullDmg": 0,
            "totalDmg": 28,
            "shieldBreaks": 0,
            "kills": 0
          }
        },
        "weaponsTaken": {
          "plasma_battery": {
            "hits": 9,
            "shieldDmg": 0,
            "armorDmg": 0,
            "hullDmg": 171,
            "totalDmg": 171,
            "shieldBreaks": 0
          },
          "flanker_missiles": {
            "hits": 3,
            "shieldDmg": 0,
            "armorDmg": 0,
            "hullDmg": 24,
            "totalDmg": 24,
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
          "thermiteFired": 11,
          "thermitePdKills": 3,
          "thermitePdInterceptPct": 27.3,
          "enemyPincerFired": 20,
          "enemyPincerHits": 11,
          "enemyPincerHitPct": 55,
          "playerMissilesShotDown": 0,
          "allyFired": {
            "rocket_salvo": 11
          },
          "allyIntercepted": {
            "rocket_salvo": 3
          },
          "enemyFired": {
            "flanker_missiles": 20
          },
          "enemyIntercepted": {
            "flanker_missiles": 1
          }
        },
        "specials": {
          "quadBurnDmgDealt": 17,
          "quadBurnDmgTaken": 0,
          "ionMountsDisabled": 0
        },
        "pacing": {
          "firstContactSec": 12.2,
          "avgCombatDistM": 2173,
          "minCombatDistM": 268,
          "p50DistM": 1460
        },
        "controls": {
          "shieldModeSec": {
            "balanced": 0,
            "high_shields": 0,
            "high_engines": 0
          },
          "qShifts": 0,
          "boostSec": 5.5,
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
            "actual": 55,
            "status": "fail"
          },
          {
            "id": "ion_contributed",
            "label": "Player Ion Beam deals shield/hull pressure",
            "metric": "weaponsDealt.siphon_tether.totalDmg",
            "op": ">=",
            "target": 15,
            "actual": 7,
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
      "aiReasoning": "4 objective criteria miss(es). Fast defeat in 27.4s."
    },
    "pt_corvette_screen_vs_fighters": {
      "scenarioId": "pt_corvette_screen_vs_fighters",
      "title": "Corvette CIWS Screen vs. 3\u00d7 Fighters",
      "passed": true,
      "outcome": "auto_complete",
      "elapsedSec": 21.5,
      "playerHullEndPct": 92,
      "milestones": {
        "fired": true,
        "hit": true,
        "kill": true
      },
      "counts": {
        "shotsFired": 254,
        "hitsLanded": 18,
        "shieldBreaks": 2,
        "armorStrips": 1,
        "mountsDisabled": 0,
        "partsDetached": 0,
        "partsShattered": 0,
        "enemiesKilled": 1,
        "nanEvents": 0
      },
      "timings": {
        "firstShotSec": 9.8,
        "firstHitSec": 10.7,
        "firstShieldBreakSec": 16.1,
        "firstArmorStripSec": 16.7,
        "firstMountOfflineSec": null,
        "firstShearSec": null,
        "firstKillSec": 21.4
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
                "shrapnel_cone",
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
          "playerHullPct": 92,
          "allyAlive": 1,
          "allyTotal": 1,
          "enemyAlive": 2,
          "enemyTotal": 3,
          "enemyAvgHullPct": 56.6,
          "enemyMinHullPct": 0
        },
        "weaponsDealt": {
          "flanker_missiles": {
            "shots": 1,
            "hits": 3,
            "hitPct": 100,
            "shieldDmg": 0,
            "armorDmg": 0,
            "hullDmg": 24,
            "totalDmg": 24,
            "shieldBreaks": 0,
            "kills": 0
          },
          "railgun": {
            "shots": 2,
            "hits": 2,
            "hitPct": 100,
            "shieldDmg": 0,
            "armorDmg": 0,
            "hullDmg": 184,
            "totalDmg": 184,
            "shieldBreaks": 0,
            "kills": 1
          },
          "heavy_rotary": {
            "shots": 42,
            "hits": 13,
            "hitPct": 31,
            "shieldDmg": 0,
            "armorDmg": 0,
            "hullDmg": 182,
            "totalDmg": 182,
            "shieldBreaks": 0,
            "kills": 0
          }
        },
        "weaponsTaken": {
          "dumbfire_rocket": {
            "hits": 3,
            "shieldDmg": 53,
            "armorDmg": 20,
            "hullDmg": 0,
            "totalDmg": 73,
            "shieldBreaks": 1
          },
          "ballistic_stream": {
            "hits": 13,
            "shieldDmg": 28,
            "armorDmg": 26,
            "hullDmg": 21,
            "totalDmg": 75,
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
          "playerMissilesShotDown": 6,
          "allyFired": {
            "flanker_missiles": 10
          },
          "allyIntercepted": {},
          "enemyFired": {
            "dumbfire_rocket": 16,
            "swarm_missile": 4
          },
          "enemyIntercepted": {
            "dumbfire_rocket": 4,
            "swarm_missile": 2
          }
        },
        "specials": {
          "quadBurnDmgDealt": 0,
          "quadBurnDmgTaken": 0,
          "ionMountsDisabled": 0
        },
        "pacing": {
          "firstContactSec": 10.7,
          "avgCombatDistM": 2557,
          "minCombatDistM": 139,
          "p50DistM": 1208
        },
        "controls": {
          "shieldModeSec": {
            "balanced": 13.6,
            "high_shields": 0,
            "high_engines": 7.8
          },
          "qShifts": 4,
          "boostSec": 4.9,
          "lmbShots": 2,
          "rmbShots": 1,
          "mmbShots": 42,
          "secCapFireSec": 3.4,
          "secCapLockouts": 0,
          "playerMissilesShotDown": 6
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
            "actual": 182,
            "status": "pass"
          },
          {
            "id": "fighter_pressure",
            "label": "At least 1 Fighter killed or damaged below 60% hull",
            "metric": "fleetEnd.enemyMinHullPct",
            "op": "<=",
            "target": 60,
            "actual": 0,
            "status": "pass"
          },
          {
            "id": "corvette_survives",
            "label": "Corvette holds out at least 20s against 3 Fighters",
            "metric": "elapsedSec",
            "op": ">=",
            "target": 20,
            "actual": 21.5,
            "status": "pass"
          }
        ]
      },
      "errors": [],
      "aiPredictedVerdict": "tweak",
      "aiPredictedAnswers": {
        "corvette_screen": "Too easy / melts Fighters",
        "corvette_mmb_feel": "Crisp & punchy"
      },
      "aiReasoning": "Enemy ballistic_stream dealt 100% of hull damage (humans flag single-weapon shredding). Enemy deleted in 21.5s (humans call this too easy)."
    },
    "pt_corvette_duel_plasma_vs_rail": {
      "scenarioId": "pt_corvette_duel_plasma_vs_rail",
      "title": "Corvette 1v1: Plasma/Ion/Plasma vs. Rail/Pincer/CIWS",
      "passed": true,
      "outcome": "defeat",
      "elapsedSec": 11,
      "playerHullEndPct": 0,
      "milestones": {
        "fired": true,
        "shield_break": true,
        "kill": false
      },
      "counts": {
        "shotsFired": 142,
        "hitsLanded": 44,
        "shieldBreaks": 4,
        "armorStrips": 2,
        "mountsDisabled": 2,
        "partsDetached": 0,
        "partsShattered": 1,
        "enemiesKilled": 0,
        "nanEvents": 0
      },
      "timings": {
        "firstShotSec": 7.8,
        "firstHitSec": 8.6,
        "firstShieldBreakSec": 8.6,
        "firstArmorStripSec": 8.8,
        "firstMountOfflineSec": 9.1,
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
          "enemyAvgHullPct": 88.9,
          "enemyMinHullPct": 88.9
        },
        "weaponsDealt": {
          "plasma_battery": {
            "shots": 5,
            "hits": 11,
            "hitPct": 100,
            "shieldDmg": 89,
            "armorDmg": 38,
            "hullDmg": 39,
            "totalDmg": 166,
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
            "hullDmg": 8,
            "totalDmg": 8,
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
            "shieldDmg": 49,
            "armorDmg": 16,
            "hullDmg": 303,
            "totalDmg": 368,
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
          "firstContactSec": 8.6,
          "avgCombatDistM": 2991,
          "minCombatDistM": 197,
          "p50DistM": 2876
        },
        "controls": {
          "shieldModeSec": {
            "balanced": 4.2,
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
          "enemyRotaryHullSharePct": 97.4,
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
            "actual": 11,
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
            "actual": 97.4,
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
      "aiReasoning": "2 objective criteria miss(es). Enemy heavy_rotary dealt 97% of hull damage (humans flag single-weapon shredding). Fast defeat in 11.0s."
    },
    "pt_frigate_mmb_plasma_vs_ciws": {
      "scenarioId": "pt_frigate_mmb_plasma_vs_ciws",
      "title": "Frigate 1v1 MMB Split: Plasma Battery vs. Heavy Autocannon",
      "passed": true,
      "outcome": "auto_complete",
      "elapsedSec": 28.7,
      "playerHullEndPct": 100,
      "milestones": {
        "shield_break": true,
        "armor_strip": true,
        "mount_offline": false
      },
      "counts": {
        "shotsFired": 362,
        "hitsLanded": 43,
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
        "firstArmorStripSec": 22.5,
        "firstMountOfflineSec": null,
        "firstShearSec": 28.7,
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
          "enemyAvgHullPct": 85.8,
          "enemyMinHullPct": 85.8
        },
        "weaponsDealt": {
          "flanker_missiles": {
            "shots": 2,
            "hits": 10,
            "hitPct": 100,
            "shieldDmg": 48,
            "armorDmg": 20,
            "hullDmg": 8,
            "totalDmg": 76,
            "shieldBreaks": 0,
            "kills": 0
          },
          "plasma_battery": {
            "shots": 13,
            "hits": 30,
            "hitPct": 100,
            "shieldDmg": 383,
            "armorDmg": 166,
            "hullDmg": 76,
            "totalDmg": 625,
            "shieldBreaks": 2,
            "kills": 0
          },
          "railgun": {
            "shots": 3,
            "hits": 3,
            "hitPct": 100,
            "shieldDmg": 104,
            "armorDmg": 93,
            "hullDmg": 162,
            "totalDmg": 359,
            "shieldBreaks": 0,
            "kills": 0
          }
        },
        "weaponsTaken": {
          "heavy_rotary": {
            "hits": 21,
            "shieldDmg": 172,
            "armorDmg": 0,
            "hullDmg": 0,
            "totalDmg": 172,
            "shieldBreaks": 0
          },
          "siphon_tether": {
            "hits": 0,
            "shieldDmg": 17,
            "armorDmg": 5,
            "hullDmg": 0,
            "totalDmg": 22,
            "shieldBreaks": 1
          },
          "railgun": {
            "hits": 2,
            "shieldDmg": 209,
            "armorDmg": 0,
            "hullDmg": 0,
            "totalDmg": 209,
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
            "flanker_missiles": 20
          },
          "allyIntercepted": {
            "flanker_missiles": 10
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
          "avgCombatDistM": 1803,
          "minCombatDistM": 440,
          "p50DistM": 822
        },
        "controls": {
          "shieldModeSec": {
            "balanced": 16.6,
            "high_shields": 0,
            "high_engines": 12.2
          },
          "qShifts": 4,
          "boostSec": 0.3,
          "lmbShots": 3,
          "rmbShots": 2,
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
            "actual": 625,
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
      "aiPredictedVerdict": "tweak",
      "aiPredictedAnswers": {
        "mmb_warship_split": "About even",
        "frigate_rhythm": "A bit busy / clunky"
      },
      "aiReasoning": "Criteria clean, no dominance flags (28.7s, shd:3, kill:0). Calibrated toward 1 prior human run(s) (avg 2.0)."
    },
    "pt_frigate_lmb_plasma_vs_rail": {
      "scenarioId": "pt_frigate_lmb_plasma_vs_rail",
      "title": "Frigate 1v1 LMB: Twin Plasma Cannons vs. Railguns",
      "passed": true,
      "outcome": "auto_complete",
      "elapsedSec": 40.3,
      "playerHullEndPct": 81,
      "milestones": {
        "shield_break": true,
        "armor_strip": true,
        "part_event": true
      },
      "counts": {
        "shotsFired": 436,
        "hitsLanded": 59,
        "shieldBreaks": 5,
        "armorStrips": 3,
        "mountsDisabled": 2,
        "partsDetached": 1,
        "partsShattered": 0,
        "enemiesKilled": 0,
        "nanEvents": 0
      },
      "timings": {
        "firstShotSec": 9.8,
        "firstHitSec": 10.7,
        "firstShieldBreakSec": 13.9,
        "firstArmorStripSec": 16.8,
        "firstMountOfflineSec": 34.3,
        "firstShearSec": 40.3,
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
          "playerHullPct": 81,
          "allyAlive": 1,
          "allyTotal": 1,
          "enemyAlive": 1,
          "enemyTotal": 1,
          "enemyAvgHullPct": 82.9,
          "enemyMinHullPct": 82.9
        },
        "weaponsDealt": {
          "flanker_missiles": {
            "shots": 3,
            "hits": 18,
            "hitPct": 100,
            "shieldDmg": 112,
            "armorDmg": 0,
            "hullDmg": 32,
            "totalDmg": 144,
            "shieldBreaks": 0,
            "kills": 0
          },
          "heavy_rotary": {
            "shots": 58,
            "hits": 37,
            "hitPct": 63.8,
            "shieldDmg": 173,
            "armorDmg": 108,
            "hullDmg": 151,
            "totalDmg": 432,
            "shieldBreaks": 1,
            "kills": 0
          },
          "plasma_bolt": {
            "shots": 2,
            "hits": 4,
            "hitPct": 100,
            "shieldDmg": 73,
            "armorDmg": 46,
            "hullDmg": 112,
            "totalDmg": 231,
            "shieldBreaks": 0,
            "kills": 0
          }
        },
        "weaponsTaken": {
          "plasma_battery": {
            "hits": 18,
            "shieldDmg": 375,
            "armorDmg": 40,
            "hullDmg": 66,
            "totalDmg": 481,
            "shieldBreaks": 0
          },
          "flanker_missiles": {
            "hits": 11,
            "shieldDmg": 78,
            "armorDmg": 3,
            "hullDmg": 0,
            "totalDmg": 81,
            "shieldBreaks": 2
          },
          "railgun": {
            "hits": 3,
            "shieldDmg": 62,
            "armorDmg": 145,
            "hullDmg": 153,
            "totalDmg": 360,
            "shieldBreaks": 2
          }
        },
        "ordnance": {
          "thermiteFired": 0,
          "thermitePdKills": 0,
          "thermitePdInterceptPct": null,
          "enemyPincerFired": 30,
          "enemyPincerHits": 11,
          "enemyPincerHitPct": 36.7,
          "playerMissilesShotDown": 9,
          "allyFired": {
            "flanker_missiles": 30
          },
          "allyIntercepted": {
            "flanker_missiles": 3
          },
          "enemyFired": {
            "flanker_missiles": 30
          },
          "enemyIntercepted": {
            "flanker_missiles": 9
          }
        },
        "specials": {
          "quadBurnDmgDealt": 0,
          "quadBurnDmgTaken": 0,
          "ionMountsDisabled": 0
        },
        "pacing": {
          "firstContactSec": 10.7,
          "avgCombatDistM": 1423,
          "minCombatDistM": 425,
          "p50DistM": 699
        },
        "controls": {
          "shieldModeSec": {
            "balanced": 26.6,
            "high_shields": 0,
            "high_engines": 13.7
          },
          "qShifts": 6,
          "boostSec": 0.3,
          "lmbShots": 2,
          "rmbShots": 3,
          "mmbShots": 58,
          "secCapFireSec": 6,
          "secCapLockouts": 0,
          "playerMissilesShotDown": 9
        },
        "perf": {
          "avgFps": null,
          "minFps": null
        },
        "derived": {
          "enemyRotaryHullSharePct": 0,
          "playerRotaryVsLmbRatio": 0.65,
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
            "actual": 231,
            "status": "fail"
          },
          {
            "id": "own_ciws_not_main",
            "label": "Your Heavy Autocannon hull dmg stays below LMB Plasma Cannon total dmg",
            "metric": "derived.playerRotaryVsLmbRatio",
            "op": "<=",
            "target": 1,
            "actual": 0.65,
            "status": "pass"
          },
          {
            "id": "enemy_railgun_threat",
            "label": "Enemy Railgun lands real return hits on your Frigate",
            "metric": "weaponsTaken.railgun.totalDmg",
            "op": ">=",
            "target": 80,
            "actual": 360,
            "status": "pass"
          }
        ]
      },
      "errors": [],
      "aiPredictedVerdict": "tweak",
      "aiPredictedAnswers": {
        "plasma_cannon_feel": "Still feels soft on armor",
        "own_heavy_auto": "Good finisher"
      },
      "aiReasoning": "1 objective criteria miss(es)."
    },
    "pt_frigate_vs_corvette_pack": {
      "scenarioId": "pt_frigate_vs_corvette_pack",
      "title": "Frigate Broadside vs. 3\u00d7 Corvettes (9pt Parity)",
      "passed": true,
      "outcome": "defeat",
      "elapsedSec": 18.5,
      "playerHullEndPct": 0,
      "milestones": {
        "shield_break": true,
        "kill": false,
        "mount_offline": true
      },
      "counts": {
        "shotsFired": 153,
        "hitsLanded": 60,
        "shieldBreaks": 4,
        "armorStrips": 2,
        "mountsDisabled": 3,
        "partsDetached": 0,
        "partsShattered": 1,
        "enemiesKilled": 0,
        "nanEvents": 0
      },
      "timings": {
        "firstShotSec": 9.1,
        "firstHitSec": 9.9,
        "firstShieldBreakSec": 10,
        "firstArmorStripSec": 10.7,
        "firstMountOfflineSec": 11.1,
        "firstShearSec": 11.7,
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
                "plasma_bolt",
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
          "enemyAvgHullPct": 94.4,
          "enemyMinHullPct": 85
        },
        "weaponsDealt": {
          "plasma_battery": {
            "shots": 5,
            "hits": 3,
            "hitPct": 60,
            "shieldDmg": 91,
            "armorDmg": 1,
            "hullDmg": 0,
            "totalDmg": 92,
            "shieldBreaks": 1,
            "kills": 0
          },
          "siphon_tether": {
            "shots": 0,
            "hits": 0,
            "hitPct": 0,
            "shieldDmg": 0,
            "armorDmg": 8,
            "hullDmg": 0,
            "totalDmg": 8,
            "shieldBreaks": 0,
            "kills": 0
          },
          "plasma_bolt": {
            "shots": 1,
            "hits": 2,
            "hitPct": 100,
            "shieldDmg": 0,
            "armorDmg": 42,
            "hullDmg": 66,
            "totalDmg": 108,
            "shieldBreaks": 0,
            "kills": 0
          }
        },
        "weaponsTaken": {
          "plasma_bolt": {
            "hits": 6,
            "shieldDmg": 206,
            "armorDmg": 61,
            "hullDmg": 6,
            "totalDmg": 273,
            "shieldBreaks": 0
          },
          "plasma_battery": {
            "hits": 49,
            "shieldDmg": 157,
            "armorDmg": 75,
            "hullDmg": 403,
            "totalDmg": 635,
            "shieldBreaks": 2
          },
          "siphon_tether": {
            "hits": 0,
            "shieldDmg": 10,
            "armorDmg": 3,
            "hullDmg": 49,
            "totalDmg": 62,
            "shieldBreaks": 0
          },
          "heavy_rotary": {
            "hits": 60,
            "shieldDmg": 123,
            "armorDmg": 14,
            "hullDmg": 504,
            "totalDmg": 641,
            "shieldBreaks": 1
          },
          "flanker_missiles": {
            "hits": 5,
            "shieldDmg": 24,
            "armorDmg": 0,
            "hullDmg": 16,
            "totalDmg": 40,
            "shieldBreaks": 0
          },
          "railgun": {
            "hits": 2,
            "shieldDmg": 0,
            "armorDmg": 0,
            "hullDmg": 184,
            "totalDmg": 184,
            "shieldBreaks": 0
          }
        },
        "ordnance": {
          "thermiteFired": 0,
          "thermitePdKills": 0,
          "thermitePdInterceptPct": null,
          "enemyPincerFired": 10,
          "enemyPincerHits": 5,
          "enemyPincerHitPct": 50,
          "playerMissilesShotDown": 4,
          "allyFired": {},
          "allyIntercepted": {},
          "enemyFired": {
            "flanker_missiles": 10
          },
          "enemyIntercepted": {
            "flanker_missiles": 4
          }
        },
        "specials": {
          "quadBurnDmgDealt": 0,
          "quadBurnDmgTaken": 0,
          "ionMountsDisabled": 1
        },
        "pacing": {
          "firstContactSec": 9.9,
          "avgCombatDistM": 2115,
          "minCombatDistM": 282,
          "p50DistM": 1256
        },
        "controls": {
          "shieldModeSec": {
            "balanced": 7.9,
            "high_shields": 0,
            "high_engines": 9.8
          },
          "qShifts": 2,
          "boostSec": 0.2,
          "lmbShots": 1,
          "rmbShots": 0,
          "mmbShots": 5,
          "secCapFireSec": 0.1,
          "secCapLockouts": 1,
          "playerMissilesShotDown": 4
        },
        "perf": {
          "avgFps": null,
          "minFps": null
        },
        "derived": {
          "enemyRotaryHullSharePct": 43.4,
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
            "actual": 18.5,
            "status": "fail"
          },
          {
            "id": "corvette_attrition",
            "label": "At least 1 Corvette destroyed or brought <= 35% hull",
            "metric": "fleetEnd.enemyMinHullPct",
            "op": "<=",
            "target": 35,
            "actual": 85,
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
        "frig_vs_3corv": "Corvettes melt Frigate way too fast",
        "ion_beam_feel": "Rewarding & clear"
      },
      "aiReasoning": "2 objective criteria miss(es). Fast defeat in 18.5s."
    }
  }
};
})(window);
