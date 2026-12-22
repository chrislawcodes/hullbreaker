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
  "generatedAt": "2026-12-22T02:20:35Z",
  "buildTag": "v0.19.12-fighter-to-frigate-playtest",
  "version": "0.19.12",
  "playlistId": "focus_v0_19_12_fighter_to_frigate",
  "playlistTitle": "Fighter \u2192 Frigate Balance & Core-15 Weapon Loadouts",
  "scenarios": {
    "pt_bombers_vs_ciws_frigate": {
      "scenarioId": "pt_bombers_vs_ciws_frigate",
      "title": "3\u00d7 Bombers (Thermite) vs. CIWS Frigate",
      "passed": true,
      "outcome": "auto_complete",
      "elapsedSec": 16.1,
      "playerHullEndPct": 79,
      "milestones": {
        "fired": true,
        "hit": true,
        "shield_break": false
      },
      "counts": {
        "shotsFired": 33,
        "hitsLanded": 12,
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
        "firstHitSec": 12.6,
        "firstShieldBreakSec": null,
        "firstArmorStripSec": null,
        "firstMountOfflineSec": null,
        "firstShearSec": 16.1,
        "firstKillSec": null
      },
      "errors": [],
      "aiPredictedVerdict": "great",
      "aiPredictedAnswers": {
        "frigate_pd_vis": "Too weak / barely noticed",
        "thermite_vs_frigate": "Bombers felt too weak"
      },
      "aiReasoning": "Clean combat engagement (16.1s: shd:0, arm:0, off:0, shr:1, kill:0)."
    },
    "pt_bombers_ion_vs_pincer_frigate": {
      "scenarioId": "pt_bombers_ion_vs_pincer_frigate",
      "title": "4\u00d7 Bombers (Ion Lead + Thermite Wing) vs. Pincer Frigate",
      "passed": true,
      "outcome": "auto_complete",
      "elapsedSec": 15.7,
      "playerHullEndPct": 71,
      "milestones": {
        "fired": true,
        "shield_break": true,
        "kill": false
      },
      "counts": {
        "shotsFired": 47,
        "hitsLanded": 28,
        "shieldBreaks": 1,
        "armorStrips": 1,
        "mountsDisabled": 0,
        "partsDetached": 1,
        "partsShattered": 0,
        "enemiesKilled": 0,
        "nanEvents": 0
      },
      "timings": {
        "firstShotSec": 12.5,
        "firstHitSec": 13.6,
        "firstShieldBreakSec": 14.9,
        "firstArmorStripSec": 15.6,
        "firstMountOfflineSec": null,
        "firstShearSec": 15.6,
        "firstKillSec": null
      },
      "errors": [],
      "aiPredictedVerdict": "great",
      "aiPredictedAnswers": {
        "pincer_dodge": "Dodgeable with effort",
        "bomber_ion_feel": "Cool support role"
      },
      "aiReasoning": "Clean combat engagement (15.7s: shd:1, arm:1, off:0, shr:1, kill:0)."
    },
    "pt_corvette_screen_vs_fighters": {
      "scenarioId": "pt_corvette_screen_vs_fighters",
      "title": "Corvette CIWS Screen vs. 3\u00d7 Fighters",
      "passed": true,
      "outcome": "auto_complete",
      "elapsedSec": 30.3,
      "playerHullEndPct": 52,
      "milestones": {
        "fired": true,
        "hit": true,
        "kill": false
      },
      "counts": {
        "shotsFired": 357,
        "hitsLanded": 20,
        "shieldBreaks": 4,
        "armorStrips": 2,
        "mountsDisabled": 1,
        "partsDetached": 1,
        "partsShattered": 0,
        "enemiesKilled": 0,
        "nanEvents": 0
      },
      "timings": {
        "firstShotSec": 9.8,
        "firstHitSec": 10.7,
        "firstShieldBreakSec": 15.6,
        "firstArmorStripSec": 17.4,
        "firstMountOfflineSec": 19.1,
        "firstShearSec": 30.3,
        "firstKillSec": null
      },
      "errors": [],
      "aiPredictedVerdict": "great",
      "aiPredictedAnswers": {
        "corvette_screen": "Fighters still punish too hard",
        "corvette_mmb_feel": "Crisp & punchy"
      },
      "aiReasoning": "Clean combat engagement (30.3s: shd:4, arm:2, off:1, shr:1, kill:0)."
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
        "shotsFired": 169,
        "hitsLanded": 33,
        "shieldBreaks": 3,
        "armorStrips": 2,
        "mountsDisabled": 2,
        "partsDetached": 0,
        "partsShattered": 1,
        "enemiesKilled": 0,
        "nanEvents": 0
      },
      "timings": {
        "firstShotSec": 8.2,
        "firstHitSec": 8.8,
        "firstShieldBreakSec": 8.7,
        "firstArmorStripSec": 8.9,
        "firstMountOfflineSec": 9,
        "firstShearSec": 9.3,
        "firstKillSec": null
      },
      "errors": [],
      "aiPredictedVerdict": "off",
      "aiPredictedAnswers": {
        "corv_lmb_feel": "Harder to land than Railgun",
        "corv_rmb_mmb": "Enemy Heavy Auto shredded hull"
      },
      "aiReasoning": "Fast AI defeat in 11.0s \u2014 may feel overly punishing."
    },
    "pt_frigate_mmb_plasma_vs_ciws": {
      "scenarioId": "pt_frigate_mmb_plasma_vs_ciws",
      "title": "Frigate 1v1 MMB Split: Plasma Battery vs. Heavy Autocannon",
      "passed": true,
      "outcome": "auto_complete",
      "elapsedSec": 45.1,
      "playerHullEndPct": 92,
      "milestones": {
        "shield_break": true,
        "armor_strip": true,
        "mount_offline": false
      },
      "counts": {
        "shotsFired": 386,
        "hitsLanded": 45,
        "shieldBreaks": 7,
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
        "firstArmorStripSec": 15.6,
        "firstMountOfflineSec": null,
        "firstShearSec": 45.1,
        "firstKillSec": null
      },
      "errors": [],
      "aiPredictedVerdict": "great",
      "aiPredictedAnswers": {
        "mmb_warship_split": "About even",
        "frigate_rhythm": "Weighty & intuitive"
      },
      "aiReasoning": "Clean combat engagement (45.1s: shd:7, arm:3, off:0, shr:1, kill:0)."
    },
    "pt_frigate_lmb_plasma_vs_rail": {
      "scenarioId": "pt_frigate_lmb_plasma_vs_rail",
      "title": "Frigate 1v1 LMB: Twin Plasma Cannons vs. Railguns",
      "passed": true,
      "outcome": "auto_complete",
      "elapsedSec": 21.6,
      "playerHullEndPct": 88,
      "milestones": {
        "shield_break": true,
        "armor_strip": true,
        "part_event": true
      },
      "counts": {
        "shotsFired": 315,
        "hitsLanded": 53,
        "shieldBreaks": 3,
        "armorStrips": 3,
        "mountsDisabled": 0,
        "partsDetached": 1,
        "partsShattered": 0,
        "enemiesKilled": 0,
        "nanEvents": 0
      },
      "timings": {
        "firstShotSec": 9.8,
        "firstHitSec": 10.8,
        "firstShieldBreakSec": 11.5,
        "firstArmorStripSec": 13.9,
        "firstMountOfflineSec": null,
        "firstShearSec": 21.6,
        "firstKillSec": null
      },
      "errors": [],
      "aiPredictedVerdict": "great",
      "aiPredictedAnswers": {
        "plasma_cannon_feel": "Yes \u2014 feels great!",
        "own_heavy_auto": "Good finisher"
      },
      "aiReasoning": "Clean combat engagement (21.6s: shd:3, arm:3, off:0, shr:1, kill:0)."
    },
    "pt_frigate_vs_corvette_pack": {
      "scenarioId": "pt_frigate_vs_corvette_pack",
      "title": "Frigate Broadside vs. 3\u00d7 Corvettes (9pt Parity)",
      "passed": true,
      "outcome": "auto_complete",
      "elapsedSec": 14,
      "playerHullEndPct": 69,
      "milestones": {
        "shield_break": true,
        "kill": false,
        "mount_offline": true
      },
      "counts": {
        "shotsFired": 219,
        "hitsLanded": 108,
        "shieldBreaks": 5,
        "armorStrips": 4,
        "mountsDisabled": 1,
        "partsDetached": 2,
        "partsShattered": 0,
        "enemiesKilled": 0,
        "nanEvents": 0
      },
      "timings": {
        "firstShotSec": 9,
        "firstHitSec": 9.8,
        "firstShieldBreakSec": 9.9,
        "firstArmorStripSec": 11,
        "firstMountOfflineSec": 12.1,
        "firstShearSec": 11.6,
        "firstKillSec": null
      },
      "errors": [],
      "aiPredictedVerdict": "great",
      "aiPredictedAnswers": {
        "frig_vs_3corv": "Corvettes melt Frigate way too fast",
        "ion_beam_feel": "Rewarding & clear"
      },
      "aiReasoning": "Clean combat engagement (14.0s: shd:5, arm:4, off:1, shr:2, kill:0)."
    }
  }
};
})(window);
