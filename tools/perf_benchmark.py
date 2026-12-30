#!/usr/bin/env python3
"""
BITTER ORBIT — Real-Browser Frame-Time & Worst-Frame A/B Profiler

Launches the real HTML5 Canvas 2D game in Chromium (headless by default, or
--headed on a real GPU), runs deterministic wall-clock-paced combat scenarios
with AI autopilot, and measures:
  - Cold-start (first 1.5s) vs. steady-state frame times
  - avg / p50 / p95 / p99 / max (worst-frame) ms for both rAF wall delta and JS work
  - Tick (sim+AI+physics) vs. Render (Canvas 2D) vs. Radar breakdown
  - Hitch counts (>20ms, >33.3ms, >50ms) and peak entity counts
  - Interleaved A/B/A/B comparison (--ab <baseline_html_or_dir>)

Usage:
  python3 tools/perf_benchmark.py --quick
  python3 tools/perf_benchmark.py
  python3 tools/perf_benchmark.py --headed
  python3 tools/perf_benchmark.py --save-baseline
  python3 tools/perf_benchmark.py --check-baseline
  python3 tools/perf_benchmark.py --ab path/to/baseline.html --rounds 2
"""

import argparse
import functools
import json
import os
import platform
import statistics
import sys
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

_TOOLS_DIR = os.path.dirname(os.path.abspath(__file__))
if _TOOLS_DIR not in sys.path:
    sys.path.insert(0, _TOOLS_DIR)

from pylib.harness import REPO_ROOT, launch_browser

DEFAULT_BASELINE_PATH = os.path.join(_TOOLS_DIR, "perf_baseline.json")

SCENARIOS = [
    {
        "id": "fighter_1v1",
        "label": "Fighter 1v1 (Open)",
        "quick": True,
        "seed": 101,
        "gameMode": "skirmish",
        "arenaMode": "open",
        "playerShipClass": "fighter_mk1",
        "allyFleet": {},
        "enemyFleet": {"fighter_mk1": 1},
        "tacticalArcs": False,
    },
    {
        "id": "frigate_vs_squadron",
        "label": "Frigate vs Squadron (Asteroids+Arcs)",
        "quick": True,
        "seed": 202,
        "gameMode": "skirmish",
        "arenaMode": "asteroids",
        "playerShipClass": "frigate_mk1",
        "allyFleet": {"fighter_mk1": 1},
        "enemyFleet": {"corvette_mk1": 1, "fighter_mk1": 3},
        "tacticalArcs": True,
    },
    {
        "id": "heavy_fleet_barrage",
        "label": "Heavy Fleet Barrage (12+ Ships)",
        "quick": False,
        "seed": 303,
        "gameMode": "skirmish",
        "arenaMode": "asteroids",
        "playerShipClass": "cruiser_mk1",
        "allyFleet": {"frigate_mk1": 1, "corvette_mk1": 2, "fighter_mk1": 3},
        "enemyFleet": {"cruiser_mk1": 1, "frigate_mk1": 1, "corvette_mk1": 2, "fighter_mk1": 3},
        "tacticalArcs": False,
    },
    {
        "id": "convoy_asteroids",
        "label": "Convoy Escort (Asteroids+Radar+Arcs)",
        "quick": False,
        "seed": 404,
        "gameMode": "convoy",
        "arenaMode": "asteroids",
        "convoySide": "escort",
        "convoyHull": "corvette_mk1",
        "convoyDuration": "3m",
        "convoyArena": "asteroids",
        "playerShipClass": "corvette_mk1",
        "allyFleet": {},
        "enemyFleet": {},
        "tacticalArcs": True,
    },
]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


class EphemeralServer:
    def __init__(self, target_path):
        abs_target = os.path.abspath(target_path)
        if os.path.isfile(abs_target):
            self.serve_dir = os.path.dirname(abs_target)
            self.entry_file = os.path.basename(abs_target)
        elif os.path.isdir(abs_target):
            self.serve_dir = abs_target
            self.entry_file = "index.html"
        else:
            raise FileNotFoundError(f"Target not found: {abs_target}")
        self.server = None
        self.thread = None
        self.url = None

    def __enter__(self):
        handler = functools.partial(QuietHandler, directory=self.serve_dir)
        self.server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
        port = self.server.server_address[1]
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        self.url = f"http://127.0.0.1:{port}/{self.entry_file}"
        return self

    def __exit__(self, exc_type, exc, tb):
        if self.server:
            self.server.shutdown()
            self.server.server_close()


def run_single_scenario(page, scenario, duration_sec, cold_window_ms):
    """Boot a seeded deterministic scenario with AI autopilot and capture wall-clock frame timings."""
    setup_ok = page.evaluate(
        """(sc) => {
            const HB = window.Hullbreaker;
            const g = HB && HB.instance;
            if (!g || !HB.perf) return { ok: false, reason: 'missing HB.instance or HB.perf' };

            if (HB.RNG) {
                HB.RNG.seedSim(sc.seed);
                HB.RNG.seedVfx(sc.seed);
            }
            if (g.audio && !g.audio.muted && typeof g.audio.toggleMute === 'function') {
                g.audio.toggleMute();
            }
            if (g.audio && !g.audio.musicMuted && typeof g.audio.toggleMusicMute === 'function') {
                g.audio.toggleMusicMute();
            }
            g.campaignActive = false;
            g.gameMode = sc.gameMode || 'skirmish';
            g.arenaMode = sc.arenaMode || 'asteroids';
            g.playerShipClass = sc.playerShipClass || 'fighter_mk1';
            g.allyAiDifficulty = 'ace';
            g.enemyAiDifficulty = 'ace';
            g.allyAiSkillLevel = 10;
            g.enemyAiSkillLevel = 10;

            const baseFleet = {
                fighter_mk1: 0,
                bomber_mk1: 0,
                corvette_mk1: 0,
                frigate_mk1: 0,
                destroyer_mk1: 0,
                cruiser_mk1: 0
            };
            g.allyFleet = Object.assign({}, baseFleet, sc.allyFleet || {});
            g.enemyFleet = Object.assign({}, baseFleet, sc.enemyFleet || {});

            if (sc.gameMode === 'convoy') {
                g.convoySide = sc.convoySide || 'escort';
                g.convoyHull = sc.convoyHull || 'corvette_mk1';
                g.convoyDuration = sc.convoyDuration || '3m';
                g.convoyArena = sc.convoyArena || 'asteroids';
            }

            g.startNewMatch();
            g.world.launchGraceTimer = 0;
            g.world.showTacticalArcs = Boolean(sc.tacticalArcs);
            g.showTacticalArcs = Boolean(sc.tacticalArcs);

            if (g.world.player && HB.createShipAI) {
                const already = g.world.ais.some((a) => a && a.ship === g.world.player);
                if (!already) {
                    const pilot = HB.createShipAI(g.world.player, {
                        role: 'skirmish',
                        skillLevel: 10,
                        difficulty: 'ace'
                    });
                    g.world.ais.push(pilot);
                }
            }

            HB.perf.start(sc.id);
            return {
                ok: true,
                ships: g.world.ships ? g.world.ships.length : 0,
                state: g.state
            };
        }""",
        scenario,
    )
    if not setup_ok or not setup_ok.get("ok"):
        raise RuntimeError(f"Scenario {scenario['id']} setup failed: {setup_ok}")

    # Pace strictly by wall clock, not frame counts; keep combat alive if a duel finishes early
    deadline = time.monotonic() + duration_sec
    restarts = 0
    while time.monotonic() < deadline:
        remaining = deadline - time.monotonic()
        step_ms = min(500, max(50, int(remaining * 1000)))
        page.wait_for_timeout(step_ms)
        state = page.evaluate("() => window.Hullbreaker.instance.state")
        if state != "PLAYING":
            restarts += 1
            page.evaluate(
                """([sc, r]) => {
                    const HB = window.Hullbreaker;
                    const g = HB.instance;
                    if (HB.RNG) {
                        HB.RNG.seedSim(sc.seed + r * 997);
                        HB.RNG.seedVfx(sc.seed + r * 997);
                    }
                    g.startNewMatch();
                    g.world.launchGraceTimer = 0;
                    g.world.showTacticalArcs = Boolean(sc.tacticalArcs);
                    if (g.world.player && HB.createShipAI) {
                        const already = g.world.ais.some((a) => a && a.ship === g.world.player);
                        if (!already) {
                            g.world.ais.push(HB.createShipAI(g.world.player, {
                                role: 'skirmish',
                                skillLevel: 10,
                                difficulty: 'ace'
                            }));
                        }
                    }
                }""",
                [scenario, restarts],
            )

    summary = page.evaluate(
        """(cw) => {
            const HB = window.Hullbreaker;
            const s = HB.perf.summary({ coldWindowMs: cw });
            s.simSec = HB.instance && HB.instance.matchStats ? Math.round((HB.instance.matchStats.duration || 0) * 100) / 100 : 0;
            HB.perf.stop();
            return s;
        }""",
        cold_window_ms,
    )
    summary["scenarioId"] = scenario["id"]
    summary["label"] = scenario["label"]
    summary["restarts"] = restarts
    return summary


def run_suite_against_url(playwright, url, scenarios, duration_sec, cold_window_ms, headless, timeout_ms):
    """Run all selected scenarios in a fresh Chromium context (cold shader/JIT profile)."""
    page_errors = []
    console_errors = []
    results = {}

    browser = launch_browser(playwright, headless=headless, prefer_system_chrome=True)
    try:
        context = browser.new_context(viewport={"width": 1280, "height": 720})
        page = context.new_page()
        page.set_default_timeout(timeout_ms)

        page.on("pageerror", lambda err: page_errors.append(str(err)))

        def on_console(msg):
            if msg.type == "error":
                txt = msg.text or ""
                loc = msg.location or {}
                loc_url = loc.get("url") or ""
                if "favicon.ico" in txt or "favicon.ico" in loc_url:
                    return
                console_errors.append(f"{txt} ({loc_url})" if loc_url else txt)

        page.on("console", on_console)
        page.goto(url, wait_until="networkidle")
        page.wait_for_function(
            "() => Boolean(window.Hullbreaker && window.Hullbreaker.instance && window.Hullbreaker.perf)",
            timeout=min(15000, timeout_ms),
        )

        version_info = page.evaluate("() => window.Hullbreaker.VERSION || {}")

        for sc in scenarios:
            res = run_single_scenario(page, sc, duration_sec, cold_window_ms)
            results[sc["id"]] = res

        context.close()
    finally:
        browser.close()

    return {
        "version": version_info,
        "scenarios": results,
        "pageErrors": page_errors,
        "consoleErrors": console_errors,
    }


def print_single_report(run_data, scenarios):
    ver = run_data.get("version", {}).get("tag", "unknown")
    print(f"BITTER ORBIT Real-Browser Perf Benchmark ({ver})")
    print("=" * 98)
    print(
        f"{'Scenario':<22} {'Frames':>6} {'FPS':>6} {'WorkAvg':>8} {'WorkP95':>8} {'WorkMax':>8} "
        f"{'Tick':>6} {'Rend':>6} {'RafMax':>8} {'>33ms':>6} {'PeakEnt':>10}"
    )
    print("-" * 98)
    for sc in scenarios:
        r = run_data["scenarios"][sc["id"]]
        st = r["steady"]
        fw = st["frameWorkMs"]
        rm = st["rafMs"]
        ent = st["entities"]
        ent_str = f"{ent['peakShips']}s/{ent['peakProjectiles']}p"
        print(
            f"{sc['id']:<22} {st['frames']:>6} {st['fps']:>6.1f} "
            f"{fw['avg']:>7.2f}m {fw['p95']:>7.2f}m {fw['max']:>7.2f}m "
            f"{st['tickMs']['avg']:>5.2f}m {st['renderMs']['avg']:>5.2f}m "
            f"{rm['max']:>7.2f}m {fw['over33']:>6} {ent_str:>10}"
        )
    print("=" * 98)
    for sc in scenarios:
        r = run_data["scenarios"][sc["id"]]
        cold = r["cold"]
        st = r["steady"]
        worst = st["worstFrames"][0] if st["worstFrames"] else None
        worst_note = (
            f"worst steady frame: {worst['workMs']}ms (tick {worst['tickMs']} + rend {worst['renderMs']}, "
            f"steps={worst['steps']}, ships={worst['ships']}, projs={worst['projectiles']}, parts={worst['particles']})"
            if worst
            else "no frames"
        )
        print(
            f"  [{sc['id']}] sim={r.get('simSec', 0):.1f}s | cold max={cold['frameWorkMs']['max']}ms ({cold['frames']}f) | {worst_note}"
        )


def aggregate_rounds(round_runs, scenario_id):
    def med(fn):
        vals = [fn(r["scenarios"][scenario_id]) for r in round_runs]
        return round(statistics.median(vals), 2)

    return {
        "workAvg": med(lambda s: s["steady"]["frameWorkMs"]["avg"]),
        "workP95": med(lambda s: s["steady"]["frameWorkMs"]["p95"]),
        "workMax": med(lambda s: s["steady"]["frameWorkMs"]["max"]),
        "tickAvg": med(lambda s: s["steady"]["tickMs"]["avg"]),
        "renderAvg": med(lambda s: s["steady"]["renderMs"]["avg"]),
        "rafP95": med(lambda s: s["steady"]["rafMs"]["p95"]),
        "rafMax": med(lambda s: s["steady"]["rafMs"]["max"]),
        "fps": med(lambda s: s["steady"]["fps"]),
    }


def print_ab_report(a_runs, b_runs, scenarios, label_a, label_b):
    print(f"\nInterleaved A/B Comparison ({len(a_runs)} rounds: A={label_a} vs B={label_b})")
    print("=" * 102)
    print(
        f"{'Scenario':<22} {'A Avg':>8} {'B Avg':>8} {'ΔAvg':>9} "
        f"{'A P95':>8} {'B P95':>8} {'ΔP95':>9} {'A Max':>8} {'B Max':>8} {'ΔMax':>9}"
    )
    print("-" * 102)
    for sc in scenarios:
        ma = aggregate_rounds(a_runs, sc["id"])
        mb = aggregate_rounds(b_runs, sc["id"])
        d_avg = mb["workAvg"] - ma["workAvg"]
        d_p95 = mb["workP95"] - ma["workP95"]
        d_max = mb["workMax"] - ma["workMax"]
        print(
            f"{sc['id']:<22} {ma['workAvg']:>7.2f}m {mb['workAvg']:>7.2f}m {d_avg:>+8.2f}m "
            f"{ma['workP95']:>7.2f}m {mb['workP95']:>7.2f}m {d_p95:>+8.2f}m "
            f"{ma['workMax']:>7.2f}m {mb['workMax']:>7.2f}m {d_max:>+8.2f}m"
        )
    print("=" * 102)
    print("Note: Negative Δ = B is faster. Treat |Δ| < 1.5ms on shared/headless CPUs as noise.")


def check_against_baseline(run_data, baseline_path, scenarios, max_regression_pct):
    if not os.path.isfile(baseline_path):
        print(f"Baseline not found at {baseline_path} — run with --save-baseline first.", file=sys.stderr)
        return False
    with open(baseline_path, "r", encoding="utf-8") as fh:
        base = json.load(fh)
    regressions = []
    for sc in scenarios:
        sid = sc["id"]
        if sid not in base.get("scenarios", {}):
            continue
        b_p95 = base["scenarios"][sid]["steady"]["frameWorkMs"]["p95"]
        c_p95 = run_data["scenarios"][sid]["steady"]["frameWorkMs"]["p95"]
        # Require both relative and absolute (>3ms) regression to avoid noisy false alarms
        allowed = max(b_p95 * (1.0 + max_regression_pct / 100.0), b_p95 + 3.0)
        if c_p95 > allowed:
            regressions.append(f"{sid}: steady work p95 {c_p95:.2f}ms > allowed {allowed:.2f}ms (baseline {b_p95:.2f}ms)")
    if regressions:
        print("\nPERF BASELINE REGRESSIONS:", file=sys.stderr)
        for line in regressions:
            print(f"  - {line}", file=sys.stderr)
        return False
    print(f"\nBaseline check OK against {os.path.relpath(baseline_path, REPO_ROOT)} (threshold +{max_regression_pct:.0f}% / +3ms).")
    return True


def main():
    parser = argparse.ArgumentParser(description="BITTER ORBIT real-browser frame-time & worst-frame A/B profiler.")
    parser.add_argument("--quick", action="store_true", help="Run 2 core scenarios for 4s each.")
    parser.add_argument("--duration", type=float, default=None, help="Wall-clock seconds per scenario (default: 4s quick, 8s full).")
    parser.add_argument("--cold-window-ms", type=int, default=1500, help="Cold-start window in ms (default: 1500).")
    parser.add_argument("--headed", action="store_true", help="Run visible Chromium window on real GPU.")
    parser.add_argument("--bundle", type=str, default=None, help="Optional standalone HTML bundle to profile instead of repo index.html.")
    parser.add_argument("--ab", type=str, default=None, help="Baseline HTML bundle or directory to compare against via interleaved A/B/A/B rounds.")
    parser.add_argument("--rounds", type=int, default=2, help="Number of interleaved A/B rounds (default: 2).")
    parser.add_argument("--cooldown", type=float, default=1.5, help="Cooldown seconds between A/B runs (default: 1.5).")
    parser.add_argument("--save-baseline", action="store_true", help="Save run results to tools/perf_baseline.json.")
    parser.add_argument("--check-baseline", action="store_true", help="Fail if steady p95 regresses beyond threshold vs baseline.")
    parser.add_argument("--baseline-path", type=str, default=DEFAULT_BASELINE_PATH, help="Custom baseline JSON path.")
    parser.add_argument("--max-regression-pct", type=float, default=35.0, help="Allowed p95 regression %% vs baseline (default: 35).")
    parser.add_argument("--timeout", type=float, default=30.0, help="Playwright action timeout seconds.")
    parser.add_argument("--json", action="store_true", help="Emit raw JSON report.")
    args = parser.parse_args()

    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        print("ERROR: python playwright not installed (pip install playwright)", file=sys.stderr)
        print("VERDICT: FAIL")
        sys.exit(1)

    selected = [s for s in SCENARIOS if s["quick"]] if args.quick else list(SCENARIOS)
    duration_sec = args.duration if args.duration is not None else (4.0 if args.quick else 8.0)
    headless = not args.headed
    timeout_ms = max(5000, int(args.timeout * 1000))
    candidate_target = args.bundle if args.bundle else REPO_ROOT

    with sync_playwright() as pw:
        if args.ab:
            a_runs = []
            b_runs = []
            all_errors = []
            with EphemeralServer(args.ab) as srv_a, EphemeralServer(candidate_target) as srv_b:
                for r in range(max(1, args.rounds)):
                    order = [("A", srv_a.url), ("B", srv_b.url)] if r % 2 == 0 else [("B", srv_b.url), ("A", srv_a.url)]
                    for tag, url in order:
                        run_res = run_suite_against_url(
                            pw, url, selected, duration_sec, args.cold_window_ms, headless, timeout_ms
                        )
                        all_errors.extend(run_res["pageErrors"])
                        all_errors.extend(run_res["consoleErrors"])
                        if tag == "A":
                            a_runs.append(run_res)
                        else:
                            b_runs.append(run_res)
                        if args.cooldown > 0:
                            time.sleep(args.cooldown)

            if args.json:
                print(json.dumps({"schema": "bitter_orbit_perf_ab_v1", "a": a_runs, "b": b_runs}, indent=2))
            else:
                print_ab_report(a_runs, b_runs, selected, os.path.basename(args.ab), os.path.basename(candidate_target))

            if all_errors:
                print(f"\nRuntime errors during A/B run ({len(all_errors)}):", file=sys.stderr)
                for err in all_errors:
                    print(f"  - {err}", file=sys.stderr)
                print("VERDICT: FAIL")
                sys.exit(1)
            print("VERDICT: PASS")
            return

        with EphemeralServer(candidate_target) as srv:
            run_data = run_suite_against_url(
                pw, srv.url, selected, duration_sec, args.cold_window_ms, headless, timeout_ms
            )

    run_data["meta"] = {
        "capturedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "mode": "quick" if args.quick else "full",
        "durationSec": duration_sec,
        "headless": headless,
        "platform": platform.platform(),
        "python": platform.python_version(),
    }

    if args.save_baseline:
        with open(args.baseline_path, "w", encoding="utf-8") as fh:
            json.dump(run_data, fh, indent=2)
            fh.write("\n")

    if args.json:
        print(json.dumps(run_data, indent=2))
    else:
        print_single_report(run_data, selected)
        if args.save_baseline:
            print(f"\nSaved baseline to {os.path.relpath(args.baseline_path, REPO_ROOT)}")

    errors = run_data["pageErrors"] + run_data["consoleErrors"]
    if errors:
        print(f"\nRuntime errors ({len(errors)}):", file=sys.stderr)
        for err in errors:
            print(f"  - {err}", file=sys.stderr)
        print("VERDICT: FAIL")
        sys.exit(1)

    for sc in selected:
        st = run_data["scenarios"][sc["id"]]["steady"]
        if st["frames"] < 5:
            print(f"ERROR: scenario {sc['id']} recorded too few frames ({st['frames']})", file=sys.stderr)
            print("VERDICT: FAIL")
            sys.exit(1)

    if args.check_baseline:
        ok = check_against_baseline(run_data, args.baseline_path, selected, args.max_regression_pct)
        if not ok:
            print("VERDICT: FAIL")
            sys.exit(1)

    print("VERDICT: PASS")


if __name__ == "__main__":
    main()
