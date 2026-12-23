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
  "generatedAt": "2026-12-23T06:53:07Z",
  "buildTag": "v0.19.18-playtest-manual-gunnery",
  "version": "0.19.18",
  "playlistId": "focus_v0_19_18_fighter_to_frigate_manual_gunnery",
  "playlistTitle": "Fighter \u2192 Frigate: Manual Gunnery & Zero Ship-Class Rules",
  "scenarios": {
    "pt_fighters_vs_ciws_corvette": {
      "scenarioId": "pt_fighters_vs_ciws_corvette",
      "title": "3\u00d7 Fighters vs. 1\u00d7 CIWS Corvette (Fighter Seat)",
      "passed": true,
      "outcome": "auto_complete",
      "elapsedSec": 40,
      "playerHullEndPct": 70,
      "milestones": {
        "fired": true,
        "hit": true,
        "shield_break": true
      },
      "counts": {
        "shotsFired": 91,
        "hitsLanded": 47,
        "shieldBreaks": 4,
        "armorStrips": 2,
        "mountsDisabled": 1,
        "partsDetached": 0,
        "partsShattered": 0,
        "enemiesKilled": 0,
        "nanEvents": 0
      },
      "timings": {
        "firstShotSec": 12.3,
        "firstHitSec": 12.5,
        "firstShieldBreakSec": 14.5,
        "firstArmorStripSec": 25.5,
        "firstMountOfflineSec": 37.6,
        "firstShearSec": null,
        "firstKillSec": null
      },
      "telemetry": {
        "loadouts": {
          "player": {
            "hull": "fighter_mk1",
            "preset": null,
            "weapons": [
              "ballistic_stream",
              "dumbfire_rocket"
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
          "playerHullPct": 70,
          "allyAlive": 3,
          "allyTotal": 3,
          "enemyAlive": 1,
          "enemyTotal": 1,
          "enemyAvgHullPct": 72.1,
          "enemyMinHullPct": 72.1
        },
        "weaponsDealt": {
          "ballistic_stream": {
            "shots": 6,
            "hits": 13,
            "hitPct": 100,
            "shieldDmg": 32,
            "armorDmg": 26,
            "hullDmg": 16,
            "totalDmg": 74,
            "shieldBreaks": 1,
            "kills": 0
          },
          "dumbfire_rocket": {
            "shots": 3,
            "hits": 7,
            "hitPct": 100,
            "shieldDmg": 51,
            "armorDmg": 61,
            "hullDmg": 57,
            "totalDmg": 169,
            "shieldBreaks": 3,
            "kills": 0
          }
        },
        "weaponsTaken": {
          "heavy_rotary": {
            "hits": 1,
            "shieldDmg": 0,
            "armorDmg": 0,
            "hullDmg": 11,
            "totalDmg": 11,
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
          "thermiteFired": 0,
          "thermitePdKills": 0,
          "thermitePdInterceptPct": null,
          "enemyThermiteFired": 0,
          "enemyThermitePdKills": 0,
          "enemyThermitePdInterceptPct": null,
          "enemyPincerFired": 20,
          "enemyPincerHits": 3,
          "enemyPincerHitPct": 15,
          "playerMissilesShotDown": 0,
          "allyFired": {
            "swarm_missile": 16,
            "dumbfire_rocket": 20
          },
          "allyIntercepted": {
            "swarm_missile": 7,
            "dumbfire_rocket": 9
          },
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
          "ionMountsDisabled": 0
        },
        "pacing": {
          "firstContactSec": 12,
          "avgCombatDistM": 1935,
          "minCombatDistM": 358,
          "p50DistM": 1186
        },
        "controls": {
          "shieldModeSec": {
            "balanced": 0,
            "high_shields": 0,
            "high_engines": 0
          },
          "qShifts": 0,
          "boostSec": 7.7,
          "lmbShots": 6,
          "rmbShots": 3,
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
          "enemyRotaryHullSharePct": 40.7,
          "playerRotaryVsLmbRatio": null,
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
            "id": "corvette_pressured",
            "label": "Fighters strip Corvette shields or bring hull <= 65%",
            "metric": "fleetEnd.enemyMinHullPct",
            "op": "<=",
            "target": 65,
            "actual": 72.1,
            "status": "fail"
          },
          {
            "id": "fighter_survives_open",
            "label": "Fight lasts >= 16s (not an instant deletion)",
            "metric": "elapsedSec",
            "op": ">=",
            "target": 16,
            "actual": 40,
            "status": "pass"
          },
          {
            "id": "pincer_dodgeable_f",
            "label": "Enemy Pincer Cruise hit rate stays <= 35%",
            "metric": "ordnance.enemyPincerHitPct",
            "op": "<=",
            "target": 35,
            "actual": 15,
            "status": "pass"
          }
        ]
      },
      "errors": [],
      "aiPredictedVerdict": "tweak",
      "aiPredictedAnswers": {
        "fighter_vs_corv_threat": "Tense & fair threat",
        "fighter_weapon_feel": "Crisp & punchy"
      },
      "aiReasoning": "1 objective criteria miss(es)."
    },
    "pt_bombers_ion_vs_pincer_frigate": {
      "scenarioId": "pt_bombers_ion_vs_pincer_frigate",
      "title": "4\u00d7 Bombers (Ion Lead + Thermite Wing) vs. Pincer Frigate",
      "passed": true,
      "outcome": "auto_complete",
      "elapsedSec": 30,
      "playerHullEndPct": 38,
      "milestones": {
        "fired": true,
        "hit": true,
        "shield_break": true
      },
      "counts": {
        "shotsFired": 29,
        "hitsLanded": 131,
        "shieldBreaks": 3,
        "armorStrips": 1,
        "mountsDisabled": 0,
        "partsDetached": 3,
        "partsShattered": 0,
        "enemiesKilled": 0,
        "nanEvents": 0
      },
      "timings": {
        "firstShotSec": 12.7,
        "firstHitSec": 13,
        "firstShieldBreakSec": 14.2,
        "firstArmorStripSec": 26.6,
        "firstMountOfflineSec": null,
        "firstShearSec": 15.4,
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
          "playerHullPct": 38,
          "allyAlive": 4,
          "allyTotal": 4,
          "enemyAlive": 1,
          "enemyTotal": 1,
          "enemyAvgHullPct": 96.3,
          "enemyMinHullPct": 96.3
        },
        "weaponsDealt": {
          "ballistic_stream": {
            "shots": 3,
            "hits": 8,
            "hitPct": 100,
            "shieldDmg": 25,
            "armorDmg": 12,
            "hullDmg": 0,
            "totalDmg": 37,
            "shieldBreaks": 0,
            "kills": 0
          },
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
            "hits": 1,
            "shieldDmg": 0,
            "armorDmg": 0,
            "hullDmg": 8,
            "totalDmg": 8,
            "shieldBreaks": 0
          }
        },
        "ordnance": {
          "thermiteFired": 24,
          "thermitePdKills": 2,
          "thermitePdInterceptPct": 8.3,
          "enemyThermiteFired": 0,
          "enemyThermitePdKills": 0,
          "enemyThermitePdInterceptPct": null,
          "enemyPincerFired": 20,
          "enemyPincerHits": 2,
          "enemyPincerHitPct": 10,
          "playerMissilesShotDown": 1,
          "allyFired": {
            "rocket_salvo": 24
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
          "quadBurnDmgDealt": 109,
          "quadBurnDmgTaken": 0,
          "ionMountsDisabled": 0
        },
        "pacing": {
          "firstContactSec": 13,
          "avgCombatDistM": 1977,
          "minCombatDistM": 266,
          "p50DistM": 1197
        },
        "controls": {
          "shieldModeSec": {
            "balanced": 0,
            "high_shields": 0,
            "high_engines": 0
          },
          "qShifts": 0,
          "boostSec": 6.7,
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
            "actual": 10,
            "status": "pass"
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
            "actual": 96.3,
            "status": "fail"
          }
        ]
      },
      "errors": [],
      "aiPredictedVerdict": "off",
      "aiPredictedAnswers": {
        "pincer_dodge": "Dodgeable with effort",
        "bomber_ion_feel": "Cool support role"
      },
      "aiReasoning": "3 objective criteria miss(es). Enemy plasma_battery dealt 93% of hull damage (humans flag single-weapon shredding)."
    },
    "pt_corvette_screen_vs_fighters": {
      "scenarioId": "pt_corvette_screen_vs_fighters",
      "title": "Corvette Manual MMB vs. 3\u00d7 Fighters (Corvette Seat)",
      "passed": true,
      "outcome": "auto_complete",
      "elapsedSec": 20.8,
      "playerHullEndPct": 43,
      "milestones": {
        "fired": true,
        "hit": true,
        "kill": false
      },
      "counts": {
        "shotsFired": 283,
        "hitsLanded": 8,
        "shieldBreaks": 5,
        "armorStrips": 2,
        "mountsDisabled": 2,
        "partsDetached": 0,
        "partsShattered": 1,
        "enemiesKilled": 0,
        "nanEvents": 0
      },
      "timings": {
        "firstShotSec": 10.9,
        "firstHitSec": 12.3,
        "firstShieldBreakSec": 13.9,
        "firstArmorStripSec": 14,
        "firstMountOfflineSec": 20,
        "firstShearSec": 20.8,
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
            }
          ]
        },
        "fleetEnd": {
          "playerHullPct": 43,
          "allyAlive": 1,
          "allyTotal": 1,
          "enemyAlive": 3,
          "enemyTotal": 3,
          "enemyAvgHullPct": 77.2,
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
            "hits": 1,
            "hitPct": 50,
            "shieldDmg": 0,
            "armorDmg": 0,
            "hullDmg": 92,
            "totalDmg": 92,
            "shieldBreaks": 0,
            "kills": 0
          },
          "heavy_rotary": {
            "shots": 59,
            "hits": 5,
            "hitPct": 8.5,
            "shieldDmg": 0,
            "armorDmg": 0,
            "hullDmg": 55,
            "totalDmg": 55,
            "shieldBreaks": 0,
            "kills": 0
          }
        },
        "weaponsTaken": {
          "ballistic_stream": {
            "hits": 10,
            "shieldDmg": 40,
            "armorDmg": 4,
            "hullDmg": 8,
            "totalDmg": 52,
            "shieldBreaks": 1
          },
          "dumbfire_rocket": {
            "hits": 12,
            "shieldDmg": 86,
            "armorDmg": 63,
            "hullDmg": 147,
            "totalDmg": 296,
            "shieldBreaks": 3
          },
          "shrapnel_cone": {
            "hits": 5,
            "shieldDmg": 24,
            "armorDmg": 7,
            "hullDmg": 0,
            "totalDmg": 31,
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
          "enemyPincerFired": 0,
          "enemyPincerHits": 0,
          "enemyPincerHitPct": null,
          "playerMissilesShotDown": 5,
          "allyFired": {
            "flanker_missiles": 10
          },
          "allyIntercepted": {},
          "enemyFired": {
            "swarm_missile": 8,
            "dumbfire_rocket": 16
          },
          "enemyIntercepted": {
            "swarm_missile": 4,
            "dumbfire_rocket": 1
          }
        },
        "specials": {
          "quadBurnDmgDealt": 0,
          "quadBurnDmgTaken": 0,
          "ionMountsDisabled": 0
        },
        "pacing": {
          "firstContactSec": 12.3,
          "avgCombatDistM": 2727,
          "minCombatDistM": 129,
          "p50DistM": 1545
        },
        "controls": {
          "shieldModeSec": {
            "balanced": 14.1,
            "high_shields": 0,
            "high_engines": 6.7
          },
          "qShifts": 2,
          "boostSec": 2.8,
          "lmbShots": 2,
          "rmbShots": 1,
          "mmbShots": 59,
          "secCapFireSec": 3.9,
          "secCapLockouts": 0,
          "playerMissilesShotDown": 5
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
        "passedCount": 2,
        "failedCount": 1,
        "skippedCount": 0,
        "totalCount": 3,
        "items": [
          {
            "id": "ciws_primary_work",
            "label": "Manual Heavy Autocannon (MMB) lands >= 60 dmg on Fighters",
            "metric": "weaponsDealt.heavy_rotary.totalDmg",
            "op": ">=",
            "target": 60,
            "actual": 55,
            "status": "fail"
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
            "actual": 20.8,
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
      "aiReasoning": "1 objective criteria miss(es). Enemy dumbfire_rocket dealt 95% of hull damage (humans flag single-weapon shredding)."
    },
    "pt_corvette_duel_plasma_vs_rail": {
      "scenarioId": "pt_corvette_duel_plasma_vs_rail",
      "title": "Corvette 1v1: Plasma/Ion/Plasma vs. Rail/Pincer/Heavy Auto",
      "passed": true,
      "outcome": "auto_complete",
      "elapsedSec": 14,
      "playerHullEndPct": 17,
      "milestones": {
        "fired": true,
        "shield_break": true,
        "kill": false
      },
      "counts": {
        "shotsFired": 185,
        "hitsLanded": 37,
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
          "playerHullPct": 17,
          "allyAlive": 1,
          "allyTotal": 1,
          "enemyAlive": 1,
          "enemyTotal": 1,
          "enemyAvgHullPct": 89.3,
          "enemyMinHullPct": 89.3
        },
        "weaponsDealt": {
          "plasma_battery": {
            "shots": 7,
            "hits": 10,
            "hitPct": 100,
            "shieldDmg": 112,
            "armorDmg": 18,
            "hullDmg": 39,
            "totalDmg": 169,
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
            "hullDmg": 6,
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
            "hits": 30,
            "shieldDmg": 33,
            "armorDmg": 13,
            "hullDmg": 247,
            "totalDmg": 293,
            "shieldBreaks": 1
          },
          "flanker_missiles": {
            "hits": 3,
            "shieldDmg": 24,
            "armorDmg": 0,
            "hullDmg": 0,
            "totalDmg": 24,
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
          "enemyPincerFired": 10,
          "enemyPincerHits": 3,
          "enemyPincerHitPct": 30,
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
          "firstContactSec": 8.6,
          "avgCombatDistM": 2495,
          "minCombatDistM": 195,
          "p50DistM": 1770
        },
        "controls": {
          "shieldModeSec": {
            "balanced": 7.9,
            "high_shields": 0,
            "high_engines": 6.1
          },
          "qShifts": 3,
          "boostSec": 3.8,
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
        "kill": true
      },
      "counts": {
        "shotsFired": 356,
        "hitsLanded": 144,
        "shieldBreaks": 0,
        "armorStrips": 0,
        "mountsDisabled": 0,
        "partsDetached": 1,
        "partsShattered": 0,
        "enemiesKilled": 1,
        "nanEvents": 0
      },
      "timings": {
        "firstShotSec": 11.2,
        "firstHitSec": 11.7,
        "firstShieldBreakSec": null,
        "firstArmorStripSec": null,
        "firstMountOfflineSec": null,
        "firstShearSec": 14.3,
        "firstKillSec": 25.2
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
          "enemyAlive": 2,
          "enemyTotal": 3,
          "enemyAvgHullPct": 55.3,
          "enemyMinHullPct": 0
        },
        "weaponsDealt": {
          "heavy_rotary": {
            "shots": 62,
            "hits": 14,
            "hitPct": 22.6,
            "shieldDmg": 0,
            "armorDmg": 0,
            "hullDmg": 210,
            "totalDmg": 210,
            "shieldBreaks": 0,
            "kills": 0
          },
          "siphon_tether": {
            "shots": 0,
            "hits": 0,
            "hitPct": 0,
            "shieldDmg": 0,
            "armorDmg": 0,
            "hullDmg": 33,
            "totalDmg": 33,
            "shieldBreaks": 0,
            "kills": 0
          },
          "railgun": {
            "shots": 2,
            "hits": 2,
            "hitPct": 100,
            "shieldDmg": 0,
            "armorDmg": 0,
            "hullDmg": 262,
            "totalDmg": 262,
            "shieldBreaks": 0,
            "kills": 1
          }
        },
        "weaponsTaken": {
          "ballistic_stream": {
            "hits": 6,
            "shieldDmg": 30,
            "armorDmg": 0,
            "hullDmg": 0,
            "totalDmg": 30,
            "shieldBreaks": 0
          },
          "rocket_salvo": {
            "hits": 6,
            "shieldDmg": 170,
            "armorDmg": 24,
            "hullDmg": 0,
            "totalDmg": 194,
            "shieldBreaks": 0
          },
          "quad_burn": {
            "hits": 2,
            "shieldDmg": 31,
            "armorDmg": 1,
            "hullDmg": 0,
            "totalDmg": 32,
            "shieldBreaks": 0
          }
        },
        "ordnance": {
          "thermiteFired": 0,
          "thermitePdKills": 0,
          "thermitePdInterceptPct": null,
          "enemyThermiteFired": 18,
          "enemyThermitePdKills": 14,
          "enemyThermitePdInterceptPct": 77.8,
          "enemyPincerFired": 0,
          "enemyPincerHits": 0,
          "enemyPincerHitPct": null,
          "playerMissilesShotDown": 14,
          "allyFired": {},
          "allyIntercepted": {},
          "enemyFired": {
            "rocket_salvo": 18
          },
          "enemyIntercepted": {
            "rocket_salvo": 14
          }
        },
        "specials": {
          "quadBurnDmgDealt": 0,
          "quadBurnDmgTaken": 32,
          "ionMountsDisabled": 2
        },
        "pacing": {
          "firstContactSec": 11.7,
          "avgCombatDistM": 2152,
          "minCombatDistM": 254,
          "p50DistM": 1417
        },
        "controls": {
          "shieldModeSec": {
            "balanced": 7.4,
            "high_shields": 0,
            "high_engines": 18.2
          },
          "qShifts": 5,
          "boostSec": 4.6,
          "lmbShots": 2,
          "rmbShots": 0,
          "mmbShots": 62,
          "secCapFireSec": 5.1,
          "secCapLockouts": 0,
          "playerMissilesShotDown": 14
        },
        "perf": {
          "avgFps": null,
          "minFps": null
        },
        "derived": {
          "enemyRotaryHullSharePct": null,
          "playerRotaryVsLmbRatio": null,
          "ionImpactScore": 2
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
            "actual": 14,
            "status": "pass"
          },
          {
            "id": "bomber_pressure",
            "label": "At least 1 Bomber destroyed or brought <= 55% hull",
            "metric": "fleetEnd.enemyMinHullPct",
            "op": "<=",
            "target": 55,
            "actual": 0,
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
      "aiPredictedVerdict": "tweak",
      "aiPredictedAnswers": {
        "manual_pd_feel": "Skillful & clear",
        "thermite_burn_received": "Tense & fair"
      },
      "aiReasoning": "Enemy deleted in 25.5s (humans call this too easy)."
    },
    "pt_frigate_mmb_plasma_vs_ciws": {
      "scenarioId": "pt_frigate_mmb_plasma_vs_ciws",
      "title": "Frigate 1v1 MMB Split: Plasma Battery vs. Heavy Autocannon",
      "passed": true,
      "outcome": "auto_complete",
      "elapsedSec": 38.8,
      "playerHullEndPct": 95,
      "milestones": {
        "shield_break": true,
        "armor_strip": true,
        "mount_offline": false
      },
      "counts": {
        "shotsFired": 391,
        "hitsLanded": 42,
        "shieldBreaks": 5,
        "armorStrips": 3,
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
        "firstArmorStripSec": 18.9,
        "firstMountOfflineSec": null,
        "firstShearSec": 38.8,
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
          "playerHullPct": 95,
          "allyAlive": 1,
          "allyTotal": 1,
          "enemyAlive": 1,
          "enemyTotal": 1,
          "enemyAvgHullPct": 90.3,
          "enemyMinHullPct": 90.3
        },
        "weaponsDealt": {
          "flanker_missiles": {
            "shots": 3,
            "hits": 12,
            "hitPct": 100,
            "shieldDmg": 64,
            "armorDmg": 12,
            "hullDmg": 0,
            "totalDmg": 76,
            "shieldBreaks": 0,
            "kills": 0
          },
          "plasma_battery": {
            "shots": 13,
            "hits": 28,
            "hitPct": 100,
            "shieldDmg": 444,
            "armorDmg": 53,
            "hullDmg": 168,
            "totalDmg": 665,
            "shieldBreaks": 2,
            "kills": 0
          },
          "railgun": {
            "shots": 2,
            "hits": 2,
            "hitPct": 100,
            "shieldDmg": 81,
            "armorDmg": 140,
            "hullDmg": 0,
            "totalDmg": 221,
            "shieldBreaks": 1,
            "kills": 0
          }
        },
        "weaponsTaken": {
          "heavy_rotary": {
            "hits": 56,
            "shieldDmg": 397,
            "armorDmg": 56,
            "hullDmg": 1,
            "totalDmg": 454,
            "shieldBreaks": 1
          },
          "siphon_tether": {
            "hits": 0,
            "shieldDmg": 46,
            "armorDmg": 0,
            "hullDmg": 13,
            "totalDmg": 59,
            "shieldBreaks": 0
          },
          "railgun": {
            "hits": 2,
            "shieldDmg": 49,
            "armorDmg": 131,
            "hullDmg": 49,
            "totalDmg": 229,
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
          "enemyPincerFired": 0,
          "enemyPincerHits": 0,
          "enemyPincerHitPct": null,
          "playerMissilesShotDown": 0,
          "allyFired": {
            "flanker_missiles": 30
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
          "avgCombatDistM": 1465,
          "minCombatDistM": 437,
          "p50DistM": 686
        },
        "controls": {
          "shieldModeSec": {
            "balanced": 27.2,
            "high_shields": 0,
            "high_engines": 11.7
          },
          "qShifts": 3,
          "boostSec": 0.3,
          "lmbShots": 2,
          "rmbShots": 3,
          "mmbShots": 13,
          "secCapFireSec": 0.2,
          "secCapLockouts": 5,
          "playerMissilesShotDown": 0
        },
        "perf": {
          "avgFps": null,
          "minFps": null
        },
        "derived": {
          "enemyRotaryHullSharePct": 1.6,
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
            "actual": 665,
            "status": "pass"
          },
          {
            "id": "ciws_hull_share",
            "label": "Enemy Heavy Autocannon stays <= 45% of hull damage taken",
            "metric": "derived.enemyRotaryHullSharePct",
            "op": "<=",
            "target": 45,
            "actual": 1.6,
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
      "aiReasoning": "Enemy railgun dealt 78% of hull damage (humans flag single-weapon shredding)."
    },
    "pt_frigate_vs_corvette_pack": {
      "scenarioId": "pt_frigate_vs_corvette_pack",
      "title": "Frigate Broadside vs. 3\u00d7 Corvettes (9pt Parity)",
      "passed": true,
      "outcome": "defeat",
      "elapsedSec": 18.1,
      "playerHullEndPct": 0,
      "milestones": {
        "shield_break": true,
        "kill": false,
        "mount_offline": true
      },
      "counts": {
        "shotsFired": 249,
        "hitsLanded": 115,
        "shieldBreaks": 6,
        "armorStrips": 3,
        "mountsDisabled": 3,
        "partsDetached": 2,
        "partsShattered": 1,
        "enemiesKilled": 0,
        "nanEvents": 0
      },
      "timings": {
        "firstShotSec": 9,
        "firstHitSec": 9.9,
        "firstShieldBreakSec": 10,
        "firstArmorStripSec": 11.3,
        "firstMountOfflineSec": 11.7,
        "firstShearSec": 12.5,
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
                "flanker_missiles",
                "heavy_rotary",
                "heavy_rotary"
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
          "enemyAvgHullPct": 96.6,
          "enemyMinHullPct": 92.3
        },
        "weaponsDealt": {
          "plasma_battery": {
            "shots": 8,
            "hits": 8,
            "hitPct": 100,
            "shieldDmg": 197,
            "armorDmg": 22,
            "hullDmg": 0,
            "totalDmg": 219,
            "shieldBreaks": 2,
            "kills": 0
          },
          "siphon_tether": {
            "shots": 0,
            "hits": 0,
            "hitPct": 0,
            "shieldDmg": 3,
            "armorDmg": 12,
            "hullDmg": 0,
            "totalDmg": 15,
            "shieldBreaks": 0,
            "kills": 0
          },
          "plasma_bolt": {
            "shots": 1,
            "hits": 2,
            "hitPct": 100,
            "shieldDmg": 45,
            "armorDmg": 38,
            "hullDmg": 34,
            "totalDmg": 117,
            "shieldBreaks": 1,
            "kills": 0
          }
        },
        "weaponsTaken": {
          "plasma_bolt": {
            "hits": 8,
            "shieldDmg": 206,
            "armorDmg": 29,
            "hullDmg": 128,
            "totalDmg": 363,
            "shieldBreaks": 0
          },
          "heavy_rotary": {
            "hits": 142,
            "shieldDmg": 192,
            "armorDmg": 129,
            "hullDmg": 964,
            "totalDmg": 1285,
            "shieldBreaks": 2
          },
          "flanker_missiles": {
            "hits": 19,
            "shieldDmg": 72,
            "armorDmg": 9,
            "hullDmg": 72,
            "totalDmg": 153,
            "shieldBreaks": 0
          },
          "railgun": {
            "hits": 1,
            "shieldDmg": 29,
            "armorDmg": 44,
            "hullDmg": 0,
            "totalDmg": 73,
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
          "enemyPincerFired": 30,
          "enemyPincerHits": 19,
          "enemyPincerHitPct": 63.3,
          "playerMissilesShotDown": 6,
          "allyFired": {},
          "allyIntercepted": {},
          "enemyFired": {
            "flanker_missiles": 30
          },
          "enemyIntercepted": {
            "flanker_missiles": 6
          }
        },
        "specials": {
          "quadBurnDmgDealt": 0,
          "quadBurnDmgTaken": 0,
          "ionMountsDisabled": 1
        },
        "pacing": {
          "firstContactSec": 9.9,
          "avgCombatDistM": 2235,
          "minCombatDistM": 312,
          "p50DistM": 1448
        },
        "controls": {
          "shieldModeSec": {
            "balanced": 6.1,
            "high_shields": 0,
            "high_engines": 11.1
          },
          "qShifts": 4,
          "boostSec": 0.2,
          "lmbShots": 1,
          "rmbShots": 0,
          "mmbShots": 8,
          "secCapFireSec": 0.1,
          "secCapLockouts": 2,
          "playerMissilesShotDown": 6
        },
        "perf": {
          "avgFps": null,
          "minFps": null
        },
        "derived": {
          "enemyRotaryHullSharePct": 82.8,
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
            "actual": 18.1,
            "status": "fail"
          },
          {
            "id": "corvette_attrition",
            "label": "At least 1 Corvette destroyed or brought <= 35% hull",
            "metric": "fleetEnd.enemyMinHullPct",
            "op": "<=",
            "target": 35,
            "actual": 92.3,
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
      "aiReasoning": "2 objective criteria miss(es). Enemy heavy_rotary dealt 83% of hull damage (humans flag single-weapon shredding). Fast defeat in 18.1s."
    }
  }
};
})(window);
