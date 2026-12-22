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

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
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
    if sc_id == "pt_fighter_duel":
        answers["drift_feel"] = "Snappy & weighty"
        answers["breakup_sfx"] = "Punchy & clear" if kills > 0 else "Underwhelming"
    elif sc_id == "pt_bomber_vs_corvette":
        answers["bomber_weapons"] = "Impactful & fun" if shd > 0 else "Too weak"
        answers["corvette_pd"] = "Fair challenge" if outcome != "defeat" else "Too oppressive"
    elif sc_id == "pt_frigate_3stage":
        t_arm = timings.get("firstArmorStripSec")
        t_shr = timings.get("firstShearSec")
        if t_arm is not None and t_shr is not None:
            gap = t_shr - t_arm
            answers["three_stage_pacing"] = (
                "Clear & satisfying" if gap >= 3.0 else "Happens too fast"
            )
        else:
            answers["three_stage_pacing"] = "Takes too long"
        answers["shattered_prow"] = "Looks great" if counts.get("partsShattered", 0) > 0 else "Did not trigger"
        answers["gun_loss_fairness"] = "Fair & tactical"
    elif sc_id == "pt_destroyer_hunt":
        answers["lmb_parity"] = "Punchy & balanced"
        answers["destroyer_visuals"] = "Awesome" if shr > 0 or kills > 0 else "Okay"
    elif sc_id == "pt_cruiser_brawl":
        answers["cruiser_peel"] = "Epic & gradual" if (arm > 0 and shr > 0) else "Too slow"
        answers["cruiser_perf"] = "Smooth & readable"
    elif sc_id == "pt_orbital_convoy":
        answers["orbit_flow"] = "Great flow" if kills > 0 else "Too slow"
        answers["convoy_hud"] = "Very clear"
    elif sc_id == "pt_campaign_slice":
        answers["campaign_pacing"] = "Great pacing" if outcome != "defeat" else "Too hard"
        answers["campaign_polish"] = "Clean & smooth" if not errors else "Bug / blocker"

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
            "errors": r.get("errors") or [],
            "aiPredictedVerdict": verdict,
            "aiPredictedAnswers": answers,
            "aiReasoning": reason,
        }

    payload = {
        "schema": "bitter_orbit_ai_baseline_v1",
        "generatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "buildTag": report.get("buildTag", "dev"),
        "version": report.get("version", "0.19.12"),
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
            exe = "/usr/bin/google-chrome" if os.path.exists("/usr/bin/google-chrome") else None
            browser = p.chromium.launch(headless=True, executable_path=exe)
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
        badge = "PASS" if ok else "FAIL"
        ai_v, _, _ = predict_human_assessment(r)
        print(
            f"  [{badge}] {idx}. {r['title']:<44} | {r['elapsedSec']:>4.1f}s | {r['outcome']:<13} | "
            f"AI:{ai_v.upper():<5} | ms {ms_ok}/{ms_tot} | shd:{c.get('shieldBreaks',0)} arm:{c.get('armorStrips',0)} "
            f"off:{c.get('mountsDisabled',0)} shr:{c.get('partsDetached',0)+c.get('partsShattered',0)} kill:{c.get('enemiesKilled',0)}"
        )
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
