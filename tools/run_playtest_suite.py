#!/usr/bin/env python3
"""
BITTER ORBIT — Automated Real-Browser Playtest Suite Runner & AI Baseline Generator

Boots an ephemeral local server, launches the real HTML5 Canvas game in headless
Chromium at `index.html?playtest=auto`, drives the exact same rotating 7-scenario
`HB.Data.PLAYTEST_PLAYLIST` with AI Auto-Pilot, captures screenshots, and optionally
saves an AI Prediction & Telemetry Baseline (`js/data/playtest_ai_baseline.js`) BEFORE
the human playtests so human ratings can be compared blind against AI expectations!

Usage:
  python3 tools/run_playtest_suite.py
  python3 tools/run_playtest_suite.py --save-baseline
  python3 tools/run_playtest_suite.py --save-baseline --screenshots /tmp/pt_shots --speed 8
"""

import argparse
import json
import os
import sys
import threading
import time
from datetime import datetime, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright

_TOOLS_DIR = os.path.dirname(os.path.abspath(__file__))
if _TOOLS_DIR not in sys.path:
    sys.path.insert(0, _TOOLS_DIR)

from pylib.harness import REPO_ROOT, launch_browser

BASELINE_JS_PATH = os.path.join(REPO_ROOT, "js", "data", "playtest_ai_baseline.js")


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


HUMAN_HISTORY_PATH = os.path.join(REPO_ROOT, "tools", "playtest_human_history.json")
VERDICT_RANK = {"broken": 0, "off": 1, "tweak": 2, "great": 3}
RANK_VERDICT = {v: k for k, v in VERDICT_RANK.items()}


def load_human_history():
    """Per-scenario list of past human results (oldest first) from tools/playtest_human_history.json."""
    try:
        with open(HUMAN_HISTORY_PATH, "r", encoding="utf-8") as f:
            data = json.load(f)
    except (OSError, ValueError):
        return {}
    hist = {}
    for sess in data.get("sessions") or []:
        for sc_id, entry in (sess.get("scenarios") or {}).items():
            if entry and entry.get("verdict") in VERDICT_RANK:
                hist.setdefault(sc_id, []).append(entry)
    return hist


def _num(v, default=None):
    try:
        return float(v) if v is not None else default
    except (TypeError, ValueError):
        return default


def _top_taken_share(tele):
    """(weaponId, share%) of the single enemy weapon dealing the most hull damage to the player."""
    taken = (tele or {}).get("weaponsTaken") or {}
    total = sum(_num(w.get("hullDmg"), 0) for w in taken.values())
    if total < 10:
        return None, 0.0
    wid, w = max(taken.items(), key=lambda kv: _num(kv[1].get("hullDmg"), 0))
    return wid, 100.0 * _num(w.get("hullDmg"), 0) / total


def predict_human_assessment(r, human_history=None):
    """Blind prediction of how a human will rate this scenario.

    v0.19.14 recalibration (humans rated 3 OFF / 4 TWEAK where the old heuristic said GREAT 6/7):
      1. Hard gates: runtime errors -> broken, missed milestones -> off.
      2. Objective criteria: each metricCheck miss costs one verdict step.
      3. Learned feel penalties from human feedback: one enemy weapon dealing >= 70% of hull
         damage, fast defeats (< 30s) and warships deleted too quickly all read as OFF/TWEAK.
      4. Human prior: if past humans rated this scenario lower, move one step toward them.
    """
    sc_id = r.get("scenarioId", "")
    counts = r.get("counts") or {}
    errors = r.get("errors") or []
    passed = bool(r.get("passed"))
    outcome = r.get("outcome", "")
    elapsed = float(r.get("elapsedSec") or 0)
    tele = r.get("telemetry") or {}
    crit = r.get("criteriaEval") or {}
    fleet = tele.get("fleetEnd") or {}
    ordn = tele.get("ordnance") or {}
    specials = tele.get("specials") or {}
    controls = tele.get("controls") or {}
    dealt = tele.get("weaponsDealt") or {}
    shd = int(counts.get("shieldBreaks") or 0)
    kills = int(counts.get("enemiesKilled") or 0)
    enemy_min = _num(fleet.get("enemyMinHullPct"))
    top_wid, top_share = _top_taken_share(tele)
    reasons = []

    if errors or counts.get("nanEvents", 0) > 0:
        rank = 0
        reasons.append(f"Runtime/physics errors detected ({len(errors)} err).")
    elif not passed:
        rank = 1
        reasons.append(f"Missed required milestones (outcome={outcome}, {elapsed:.1f}s).")
    else:
        rank = 3
        misses = int(crit.get("failedCount") or 0)
        if misses:
            rank -= misses
            reasons.append(f"{misses} objective criteria miss(es).")
        if top_wid and top_share >= 70:
            rank = min(rank, 2)
            reasons.append(f"Enemy {top_wid} dealt {top_share:.0f}% of hull damage (humans flag single-weapon shredding).")
        if outcome == "defeat" and elapsed < 30.0:
            rank = 1
            reasons.append(f"Fast defeat in {elapsed:.1f}s.")
        elif outcome == "defeat":
            rank = min(rank, 2)
            reasons.append(f"Lost after {elapsed:.1f}s.")
        if enemy_min is not None and enemy_min <= 5 and elapsed < 45 and outcome != "defeat":
            rank = min(rank, 2)
            reasons.append(f"Enemy deleted in {elapsed:.1f}s (humans call this too easy).")
        rank = max(1, rank)
        if not reasons:
            reasons.append(f"Criteria clean, no dominance flags ({elapsed:.1f}s, shd:{shd}, kill:{kills}).")

    prior = (human_history or {}).get(sc_id) or []
    if prior and rank > 0:
        weights = [1.0 + i for i in range(len(prior))]  # newer sessions weigh more
        h = sum(VERDICT_RANK[e["verdict"]] * w for e, w in zip(prior, weights)) / sum(weights)
        if rank > h + 0.5:
            rank = max(int(round(h)), rank - 1)
            reasons.append(f"Calibrated toward {len(prior)} prior human run(s) (avg {h:.1f}).")
    verdict = RANK_VERDICT[rank]

    def last_human(qid):
        for e in reversed(prior):
            ans = (e.get("answers") or {}).get(qid)
            if ans:
                return ans
        return None

    pd_pct = _num(ordn.get("thermitePdInterceptPct"))
    pincer_pct = _num(ordn.get("enemyPincerHitPct"))
    ion_fries = int(specials.get("ionMountsDisabled") or 0)
    ion_dmg = _num((dealt.get("siphon_tether") or {}).get("totalDmg"), 0)
    thermite_dmg = _num((dealt.get("rocket_salvo") or {}).get("totalDmg"), 0)
    plasma_dmg = _num((dealt.get("plasma_bolt") or {}).get("totalDmg"), 0)
    own_rotary_hull = _num((dealt.get("heavy_rotary") or {}).get("hullDmg"), 0)
    lockouts = int(controls.get("secCapLockouts") or 0)
    enemy_rotary_share = top_share if top_wid == "heavy_rotary" else 0.0

    answers = {}
    if sc_id == "pt_frigate_manual_pd_vs_bombers":
        pd_kills = int(ordn.get("playerMissilesShotDown") or 0)
        answers["manual_pd_feel"] = "Skillful & clear" if pd_kills >= 2 else "Too hard without cone assist"
        if outcome == "defeat":
            answers["thermite_burn_received"] = "Still shredded my hull too fast"
        elif kills >= 3 and (player_end is not None and player_end >= 80):
            answers["thermite_burn_received"] = "Too weak / barely felt"
        else:
            answers["thermite_burn_received"] = "Tense & fair"
    elif sc_id == "pt_bombers_ion_vs_pincer_frigate":
        answers["pincer_dodge"] = (
            "Still hits too reliably" if (pincer_pct or 0) >= 30
            else "Dodgeable with effort" if pincer_pct is not None else last_human("pincer_dodge") or "Dodgeable with effort"
        )
        answers["bomber_ion_feel"] = (
            "Cool support role" if ion_fries >= 2 or (ion_dmg > 0 and ion_dmg >= thermite_dmg * 0.5)
            else "Underwhelming vs Thermite"
        )
    elif sc_id == "pt_corvette_screen_vs_fighters":
        if outcome == "defeat":
            answers["corvette_screen"] = "Too hard to hit Fighters"
        elif kills >= 2 or (enemy_min is not None and enemy_min <= 15):
            answers["corvette_screen"] = "Still melts Fighters"
        else:
            answers["corvette_screen"] = "Strong & fair"
        answers["corvette_mmb_feel"] = (
            "Cap drains too fast" if lockouts >= 2
            else "Turrets too slow / hard to lead" if outcome == "defeat"
            else "Crisp & rewarding"
        )
    elif sc_id == "pt_corvette_duel_plasma_vs_rail":
        enemy_rail = _num(((tele.get("weaponsTaken") or {}).get("railgun") or {}).get("totalDmg"), 0)
        answers["corv_lmb_feel"] = "Competitive & punchy" if plasma_dmg > enemy_rail and outcome != "defeat" else "Harder to land than Railgun"
        answers["corv_rmb_mmb"] = (
            "Enemy Heavy Auto still shredded hull" if enemy_rotary_share >= 55
            else "Enemy Railgun/Pincer overwhelmed me" if outcome == "defeat"
            else "Felt balanced"
        )
    elif sc_id == "pt_frigate_mmb_plasma_vs_ciws":
        if enemy_rotary_share >= 50:
            answers["mmb_warship_split"] = "Heavy Auto still shredded hull too fast"
        elif outcome == "victory":
            answers["mmb_warship_split"] = "Plasma Battery felt stronger"
        else:
            answers["mmb_warship_split"] = "About even"
        answers["frigate_rhythm"] = last_human("frigate_rhythm") or "Weighty & intuitive"
    elif sc_id == "pt_frigate_vs_corvette_pack":
        if outcome == "defeat" and elapsed < 40.0:
            answers["frig_vs_3corv"] = "Corvettes still melt Frigate too fast"
        elif kills >= 3:
            answers["frig_vs_3corv"] = "Frigate crushed them"
        else:
            answers["frig_vs_3corv"] = "Close & winnable"
        answers["ion_beam_feel"] = "Rewarding & clear" if ion_fries >= 1 else "Impact still too subtle"
    elif sc_id == "pt_cruiser_vs_strike_swarm":
        photon_dmg = _num((dealt.get("photon_torpedo") or {}).get("totalDmg"), 0)
        rotary_dmg = _num((dealt.get("heavy_rotary") or {}).get("totalDmg"), 0)
        if photon_dmg > rotary_dmg * 1.5 and elapsed < 22.0:
            answers["cruiser_large_feel"] = "Photons deleted Fighters too easily"
        elif photon_dmg < 40:
            answers["cruiser_large_feel"] = "Large turrets felt too sluggish"
        else:
            answers["cruiser_large_feel"] = "Weighty & fair"
        if rotary_dmg >= 350 and kills >= 4:
            answers["cruiser_manual_mmb"] = "Too easy / melted swarm"
        elif rotary_dmg < 100:
            answers["cruiser_manual_mmb"] = "Too hard to hit Fighters"
        else:
            answers["cruiser_manual_mmb"] = "Awesome & tactile"

    return verdict, answers, " ".join(reasons)


def write_ai_baseline_js(report):
    scenarios_map = {}
    human_history = load_human_history()
    for r in report.get("results", []):
        verdict, answers, reason = predict_human_assessment(r, human_history)
        scenarios_map[r["scenarioId"]] = {
            "scenarioId": r["scenarioId"],
            "title": r["title"],
            "passed": bool(r.get("passed")),
            "outcome": r.get("outcome"),
            "elapsedSec": r.get("elapsedSec"),
            "playerHullEndPct": r.get("playerHullEndPct"),
            "milestones": r.get("milestones") or {},
            "counts": r.get("counts") or {},
            "timings": r.get("timings") or {},
            "telemetry": r.get("telemetry") or {},
            "criteriaEval": r.get("criteriaEval") or {},
            "errors": r.get("errors") or [],
            "aiPredictedVerdict": verdict,
            "aiPredictedAnswers": answers,
            "aiReasoning": reason,
        }

    payload = {
        "schema": "bitter_orbit_ai_baseline_v1",
        "generatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "buildTag": report.get("buildTag", "dev"),
        "version": report.get("version", "0.19.18"),
        "playlistId": report.get("playlistId", "default"),
        "playlistTitle": report.get("playlistTitle", ""),
        "scenarios": scenarios_map,
    }

    js_content = (
        "(function (global) {\n"
        "  'use strict';\n"
        "  const HB = (global.Hullbreaker = global.Hullbreaker || {});\n"
        "  HB.Data = HB.Data || {};\n"
        "  /**\n"
        "   * Auto-generated AI Playtest Baseline & Blind Human-Feel Predictions.\n"
        "   * Generated BEFORE human playtesting by `python3 tools/run_playtest_suite.py --save-baseline`.\n"
        "   */\n"
        f"  HB.Data.PLAYTEST_AI_BASELINE = {json.dumps(payload, indent=2)};\n"
        "})(window);\n"
    )
    with open(BASELINE_JS_PATH, "w", encoding="utf-8") as f:
        f.write(js_content)
    print(f"[AI BASELINE] Wrote pre-human AI predictions -> {BASELINE_JS_PATH}")


def main():
    parser = argparse.ArgumentParser(description="Run BITTER ORBIT automated browser playtest suite.")
    parser.add_argument("--speed", type=int, default=8, help="Headless sim speed multiplier (1-10, default 8).")
    parser.add_argument("--timeout", type=int, default=120, help="Overall wall-clock timeout in seconds.")
    parser.add_argument("--screenshots", type=str, default=None, help="Optional directory to save per-scenario screenshots.")
    parser.add_argument("--report", type=str, default=None, help="Optional path to write full JSON playtest report.")
    parser.add_argument(
        "--save-baseline",
        action="store_true",
        help="Write js/data/playtest_ai_baseline.js with AI timings & predicted human verdicts for blind comparison.",
    )
    args = parser.parse_args()

    os.chdir(REPO_ROOT)
    if args.screenshots:
        os.makedirs(args.screenshots, exist_ok=True)

    server = ThreadingHTTPServer(("127.0.0.1", 0), QuietHandler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()

    console_errors = []
    page_errors = []
    captured_shots = set()
    t0 = time.time()

    try:
        with sync_playwright() as p:
            browser = launch_browser(p, headless=True, prefer_system_chrome=True)
            page = browser.new_page(viewport={"width": 1280, "height": 720})

            def on_console(msg):
                if msg.type == "error":
                    txt = msg.text or ""
                    if "favicon.ico" in txt or "404 (File not found)" in txt:
                        return
                    console_errors.append(txt)

            page.on("console", on_console)
            page.on("pageerror", lambda err: page_errors.append(str(err)))

            url = f"http://127.0.0.1:{port}/index.html?playtest=auto&speed={max(1, min(10, args.speed))}"
            print(f"[PLAYTEST E2E] Launching {url}")
            page.goto(url, wait_until="networkidle")
            page.wait_for_function("() => Boolean(window.__HB_PLAYTEST_STATUS__)", timeout=15000)

            status = None
            while time.time() - t0 < args.timeout:
                status = page.evaluate("() => window.__HB_PLAYTEST_STATUS__")
                if status:
                    sc_id = status.get("currentScenarioId")
                    if args.screenshots and sc_id and sc_id not in captured_shots and status.get("screenshotReady"):
                        shot_path = os.path.join(args.screenshots, f"{sc_id}.png")
                        page.screenshot(path=shot_path)
                        captured_shots.add(sc_id)
                        print(f"  [SHOT] {sc_id} -> {shot_path}")
                    if status.get("done"):
                        break
                page.wait_for_timeout(200)

            browser.close()
    finally:
        server.shutdown()

    elapsed = time.time() - t0
    if not status or not status.get("done"):
        print(f"[PLAYTEST E2E FAIL] Timed out after {elapsed:.1f}s (status={status})", file=sys.stderr)
        sys.exit(1)

    report = status.get("report") or {}
    if args.report:
        with open(args.report, "w", encoding="utf-8") as f:
            json.dump(report, f, indent=2)

    if args.save_baseline:
        write_ai_baseline_js(report)

    print(f"\n=== PLAYTEST E2E REPORT ({report.get('buildTag', 'dev')} · {elapsed:.1f}s wall) ===")
    all_ok = True
    for idx, r in enumerate(report.get("results", []), start=1):
        ok = bool(r.get("passed"))
        if not ok:
            all_ok = False
        c = r.get("counts") or {}
        ms_ok = sum(1 for v in (r.get("milestones") or {}).values() if v)
        ms_tot = len(r.get("milestones") or {})
        ce = r.get("criteriaEval") or {}
        ce_act = int(ce.get("totalCount") or 0) - int(ce.get("skippedCount") or 0)
        ce_str = f"crit {ce.get('passedCount', 0)}/{ce_act}" if ce_act > 0 else "crit —"
        tel = r.get("telemetry") or {}
        ord_d = tel.get("ordnance") or {}
        sp = tel.get("specials") or {}
        extra = []
        if ord_d.get("thermiteFired", 0) > 0:
            extra.append(f"PD:{ord_d.get('thermitePdKills',0)}/{ord_d.get('thermiteFired',0)}")
        if ord_d.get("enemyPincerFired", 0) > 0:
            extra.append(f"Pinc:{ord_d.get('enemyPincerHits',0)}/{ord_d.get('enemyPincerFired',0)}")
        if sp.get("quadBurnDmgDealt", 0) > 0:
            extra.append(f"burn:{sp.get('quadBurnDmgDealt',0)}")
        if sp.get("ionMountsDisabled", 0) > 0:
            extra.append(f"ionOff:{sp.get('ionMountsDisabled',0)}")
        extra_str = (" | " + " ".join(extra)) if extra else ""
        badge = "PASS" if ok else "FAIL"
        ai_v, _, _ = predict_human_assessment(r, load_human_history())
        print(
            f"  [{badge}] {idx}. {r['title']:<44} | {r['elapsedSec']:>4.1f}s | {r['outcome']:<13} | "
            f"AI:{ai_v.upper():<5} | ms {ms_ok}/{ms_tot} | {ce_str:<8} | shd:{c.get('shieldBreaks',0)} arm:{c.get('armorStrips',0)} "
            f"kill:{c.get('enemiesKilled',0)}{extra_str}"
        )
        for item in (ce.get("items") or []):
            if item.get("status") == "fail":
                print(f"        CRIT MISS: {item.get('label')} (actual={item.get('actual')} vs {item.get('op')} {item.get('target')})")
        if r.get("errors"):
            for e in r["errors"]:
                print(f"        ERROR: {e}")

    if console_errors or page_errors:
        all_ok = False
        print("\n[BROWSER ERRORS]:")
        for e in page_errors + console_errors:
            print(f"  - {e}")

    print(f"\n=== PLAYTEST E2E RESULT: {'PASS' if all_ok else 'FAIL'} ===")
    sys.exit(0 if all_ok else 1)


if __name__ == "__main__":
    main()
