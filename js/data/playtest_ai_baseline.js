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
  "generatedAt": "2026-12-22T01:28:34Z",
  "buildTag": "v0.19.11-plasma-cannon-polish",
  "version": "0.19.11",
  "playlistId": "focus_v0_19_12_breakup_and_core15",
  "playlistTitle": "Hull Breakup, 85%/66% Shearing & Core-15 Focus",
  "scenarios": {
    "pt_fighter_duel": {
      "scenarioId": "pt_fighter_duel",
      "title": "Fighter Dogfight & Direct Breakup",
      "passed": true,
      "outcome": "auto_complete",
      "elapsedSec": 32,
      "playerHullEndPct": 21,
      "milestones": {
        "fired": true,
        "hit": true,
        "kill": false
      },
      "counts": {
        "shotsFired": 46,
        "hitsLanded": 5,
        "shieldBreaks": 0,
        "armorStrips": 0,
        "mountsDisabled": 0,
        "partsDetached": 0,
        "partsShattered": 0,
        "enemiesKilled": 0,
        "nanEvents": 0
      },
      "timings": {
        "firstShotSec": 13.4,
        "firstHitSec": 24.1,
        "firstShieldBreakSec": null,
        "firstArmorStripSec": null,
        "firstMountOfflineSec": null,
        "firstShearSec": null,
        "firstKillSec": null
      },
      "errors": [],
      "aiPredictedVerdict": "tweak",
      "aiPredictedAnswers": {
        "drift_feel": "Snappy & weighty",
        "breakup_sfx": "Underwhelming"
      },
      "aiReasoning": "Low combat density in 32.0s \u2014 pacing may feel slow."
    },
    "pt_bomber_vs_corvette": {
      "scenarioId": "pt_bomber_vs_corvette",
      "title": "Bomber Wing vs. Corvette PD",
      "passed": true,
      "outcome": "auto_complete",
      "elapsedSec": 14,
      "playerHullEndPct": 5,
      "milestones": {
        "fired": true,
        "shield_break": true,
        "armor_strip": true
      },
      "counts": {
        "shotsFired": 2,
        "hitsLanded": 17,
        "shieldBreaks": 2,
        "armorStrips": 2,
        "mountsDisabled": 1,
        "partsDetached": 1,
        "partsShattered": 0,
        "enemiesKilled": 0,
        "nanEvents": 0
      },
      "timings": {
        "firstShotSec": 10.2,
        "firstHitSec": 10.5,
        "firstShieldBreakSec": 11.3,
        "firstArmorStripSec": 11.4,
        "firstMountOfflineSec": 12.4,
        "firstShearSec": 10.5,
        "firstKillSec": null
      },
      "errors": [],
      "aiPredictedVerdict": "great",
      "aiPredictedAnswers": {
        "bomber_weapons": "Impactful & fun",
        "corvette_pd": "Fair challenge"
      },
      "aiReasoning": "Clean combat engagement (14.0s: shd:2, arm:2, off:1, shr:1, kill:0)."
    },
    "pt_frigate_3stage": {
      "scenarioId": "pt_frigate_3stage",
      "title": "Frigate 3-Stage Hull Damage & Shattered Prow",
      "passed": true,
      "outcome": "auto_complete",
      "elapsedSec": 16.6,
      "playerHullEndPct": 99,
      "milestones": {
        "shield_break": true,
        "armor_strip": true,
        "mount_offline": false,
        "part_event": true
      },
      "counts": {
        "shotsFired": 16,
        "hitsLanded": 20,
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
        "firstShieldBreakSec": 12.4,
        "firstArmorStripSec": 16.6,
        "firstMountOfflineSec": null,
        "firstShearSec": 16.6,
        "firstKillSec": null
      },
      "errors": [],
      "aiPredictedVerdict": "great",
      "aiPredictedAnswers": {
        "three_stage_pacing": "Happens too fast",
        "shattered_prow": "Did not trigger",
        "gun_loss_fairness": "Fair & tactical"
      },
      "aiReasoning": "Clean combat engagement (16.6s: shd:3, arm:1, off:0, shr:1, kill:0)."
    },
    "pt_destroyer_hunt": {
      "scenarioId": "pt_destroyer_hunt",
      "title": "Destroyer Twin-Prow Hunt (10 Pieces)",
      "passed": true,
      "outcome": "auto_complete",
      "elapsedSec": 14,
      "playerHullEndPct": 100,
      "milestones": {
        "shield_break": true,
        "armor_strip": true,
        "kill": false
      },
      "counts": {
        "shotsFired": 16,
        "hitsLanded": 32,
        "shieldBreaks": 2,
        "armorStrips": 1,
        "mountsDisabled": 2,
        "partsDetached": 0,
        "partsShattered": 1,
        "enemiesKilled": 0,
        "nanEvents": 0
      },
      "timings": {
        "firstShotSec": 10.8,
        "firstHitSec": 11.4,
        "firstShieldBreakSec": 11.8,
        "firstArmorStripSec": 11.8,
        "firstMountOfflineSec": 12.4,
        "firstShearSec": 12.8,
        "firstKillSec": null
      },
      "errors": [],
      "aiPredictedVerdict": "great",
      "aiPredictedAnswers": {
        "lmb_parity": "Punchy & balanced",
        "destroyer_visuals": "Awesome"
      },
      "aiReasoning": "Clean combat engagement (14.0s: shd:2, arm:1, off:2, shr:1, kill:0)."
    },
    "pt_cruiser_brawl": {
      "scenarioId": "pt_cruiser_brawl",
      "title": "Cruiser 12-Piece Capital Brawl",
      "passed": true,
      "outcome": "auto_complete",
      "elapsedSec": 32.7,
      "playerHullEndPct": 82,
      "milestones": {
        "shield_break": true,
        "armor_strip": true,
        "mount_offline": false
      },
      "counts": {
        "shotsFired": 143,
        "hitsLanded": 49,
        "shieldBreaks": 5,
        "armorStrips": 4,
        "mountsDisabled": 0,
        "partsDetached": 1,
        "partsShattered": 0,
        "enemiesKilled": 0,
        "nanEvents": 0
      },
      "timings": {
        "firstShotSec": 12.8,
        "firstHitSec": 14,
        "firstShieldBreakSec": 14,
        "firstArmorStripSec": 20.7,
        "firstMountOfflineSec": null,
        "firstShearSec": 32.7,
        "firstKillSec": null
      },
      "errors": [],
      "aiPredictedVerdict": "great",
      "aiPredictedAnswers": {
        "cruiser_peel": "Epic & gradual",
        "cruiser_perf": "Smooth & readable"
      },
      "aiReasoning": "Clean combat engagement (32.7s: shd:5, arm:4, off:0, shr:1, kill:0)."
    },
    "pt_orbital_convoy": {
      "scenarioId": "pt_orbital_convoy",
      "title": "Planetary Orbit Convoy Escort",
      "passed": true,
      "outcome": "auto_complete",
      "elapsedSec": 14,
      "playerHullEndPct": 100,
      "milestones": {
        "fired": true,
        "hit": true,
        "kill": true
      },
      "counts": {
        "shotsFired": 31,
        "hitsLanded": 8,
        "shieldBreaks": 0,
        "armorStrips": 0,
        "mountsDisabled": 0,
        "partsDetached": 0,
        "partsShattered": 0,
        "enemiesKilled": 1,
        "nanEvents": 0
      },
      "timings": {
        "firstShotSec": 3.6,
        "firstHitSec": 4.9,
        "firstShieldBreakSec": null,
        "firstArmorStripSec": null,
        "firstMountOfflineSec": null,
        "firstShearSec": null,
        "firstKillSec": 13.4
      },
      "errors": [],
      "aiPredictedVerdict": "great",
      "aiPredictedAnswers": {
        "orbit_flow": "Great flow",
        "convoy_hud": "Very clear"
      },
      "aiReasoning": "Clean combat engagement (14.0s: shd:0, arm:0, off:0, shr:0, kill:1)."
    },
    "pt_campaign_slice": {
      "scenarioId": "pt_campaign_slice",
      "title": "Campaign Sortie \u2014 Storm Skimmer Defense",
      "passed": true,
      "outcome": "auto_complete",
      "elapsedSec": 38,
      "playerHullEndPct": 28,
      "milestones": {
        "fired": true,
        "hit": true,
        "kill": false
      },
      "counts": {
        "shotsFired": 32,
        "hitsLanded": 15,
        "shieldBreaks": 0,
        "armorStrips": 0,
        "mountsDisabled": 0,
        "partsDetached": 0,
        "partsShattered": 0,
        "enemiesKilled": 0,
        "nanEvents": 0
      },
      "timings": {
        "firstShotSec": 23.3,
        "firstHitSec": 24.4,
        "firstShieldBreakSec": null,
        "firstArmorStripSec": null,
        "firstMountOfflineSec": null,
        "firstShearSec": null,
        "firstKillSec": null
      },
      "errors": [],
      "aiPredictedVerdict": "great",
      "aiPredictedAnswers": {
        "campaign_pacing": "Great pacing",
        "campaign_polish": "Clean & smooth"
      },
      "aiReasoning": "Clean combat engagement (38.0s: shd:0, arm:0, off:0, shr:0, kill:0)."
    }
  }
};
})(window);
