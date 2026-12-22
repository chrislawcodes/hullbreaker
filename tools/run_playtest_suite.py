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


def predict_human_assessment(r):
    """Derive AI's blind prediction of how a human will rate this scenario from live timings & metrics."""
    sc_id = r.get("scenarioId", "")
    counts = r.get("counts") or {}
    timings = r.get("timings") or {}
    errors = r.get("errors") or []
    passed = bool(r.get("passed"))
    outcome = r.get("outcome", "")
    elapsed = float(r.get("elapsedSec") or 0)
    shd = int(counts.get("shieldBreaks") or 0)
    arm = int(counts.get("armorStrips") or 0)
    off = int(counts.get("mountsDisabled") or 0)
    shr = int(counts.get("partsDetached") or 0) + int(counts.get("partsShattered") or 0)
    kills = int(counts.get("enemiesKilled") or 0)

    if errors or counts.get("nanEvents", 0) > 0:
        verdict = "broken"
        reason = f"Runtime/physics errors detected ({len(errors)} err)."
    elif not passed:
        verdict = "off"
        reason = f"Missed required milestones (outcome={outcome}, {elapsed:.1f}s)."
    elif outcome == "defeat" and elapsed < 15.0:
        verdict = "off"
        reason = f"Fast AI defeat in {elapsed:.1f}s — may feel overly punishing."
    elif outcome == "defeat":
        verdict = "tweak"
        reason = f"AI lost after {elapsed:.1f}s ({shd} shd, {arm} arm, {shr} shr) — challenging."
    elif shd > 0 or arm > 0 or kills > 0 or counts.get("hitsLanded", 0) >= 6:
        verdict = "great"
        reason = f"Clean combat engagement ({elapsed:.1f}s: shd:{shd}, arm:{arm}, off:{off}, shr:{shr}, kill:{kills})."
    else:
        verdict = "tweak"
        reason = f"Low combat density in {elapsed:.1f}s — pacing may feel slow."

    # Scenario-specific predicted answers so we can detect exact human-vs-AI perception gaps
    answers = {}
    if sc_id == "pt_bombers_vs_ciws_frigate":
        answers["frigate_pd_vis"] = "Clear & threatening" if outcome == "defeat" else "Too weak / barely noticed"
        answers["thermite_vs_frigate"] = (
            "Bombers still shred too easily"
            if outcome == "victory" and elapsed < 25.0
            else "Fair uphill fight" if shd > 0 else "Bombers felt too weak"
        )
    elif sc_id == "pt_bombers_ion_vs_pincer_frigate":
        answers["pincer_dodge"] = "Dodgeable with effort" if outcome != "defeat" else "Still hits too reliably"
        answers["bomber_ion_feel"] = "Cool support role" if (shd > 0 or kills > 0) else "Underwhelming vs Thermite"
    elif sc_id == "pt_corvette_screen_vs_fighters":
        answers["corvette_screen"] = (
            "Strong & satisfying" if kills >= 1 and outcome != "defeat" else "Fighters still punish too hard"
        )
        answers["corvette_mmb_feel"] = "Crisp & punchy" if counts.get("hitsLanded", 0) >= 8 else "Hard to track Fighters"
    elif sc_id == "pt_corvette_duel_plasma_vs_rail":
        answers["corv_lmb_feel"] = "Competitive & punchy" if shd > 0 and outcome != "defeat" else "Harder to land than Railgun"
        answers["corv_rmb_mmb"] = (
            "Felt balanced" if outcome == "victory" else "Enemy Heavy Auto shredded hull"
        )
    elif sc_id == "pt_frigate_mmb_plasma_vs_ciws":
        answers["mmb_warship_split"] = (
            "Plasma Battery felt stronger"
            if outcome == "victory"
            else "Heavy Auto shredded hull too fast" if outcome == "defeat" else "About even"
        )
        answers["frigate_rhythm"] = "Weighty & intuitive"
    elif sc_id == "pt_frigate_lmb_plasma_vs_rail":
        answers["plasma_cannon_feel"] = (
            "Melts shields too fast"
            if outcome == "victory" and elapsed < 28.0
            else "Yes — feels great!" if shd > 0 else "Still feels soft on armor"
        )
        answers["own_heavy_auto"] = "Way too strong vs warships" if outcome == "victory" and arm > 0 else "Good finisher"
    elif sc_id == "pt_frigate_vs_corvette_pack":
        answers["frig_vs_3corv"] = (
            "Corvettes melt Frigate way too fast"
            if outcome == "defeat" and elapsed < 28.0
            else "Close & winnable" if kills >= 1 else "Corvettes melt Frigate way too fast"
        )
        answers["ion_beam_feel"] = "Rewarding & clear" if off > 0 else "Hard to keep on target"

    return verdict, answers, reason


def write_ai_baseline_js(report):
    scenarios_map = {}
    for r in report.get("results", []):
        verdict, answers, reason = predict_human_assessment(r)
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
        "version": report.get("version", "0.19.13"),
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
        ai_v, _, _ = predict_human_assessment(r)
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
