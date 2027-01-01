#!/usr/bin/env python3
"""
BITTER ORBIT — Fast Headless Browser UI & Canvas 2D Smoke Test

Boots an ephemeral local HTTP server, launches the real HTML5 Canvas game in
headless Chromium via Playwright, exercises core UI flows and Canvas 2D render
paths across 8 stages, and asserts zero runtime/console/network errors.

Exit codes:
  0  — all 8 stages passed with 0 errors
  1  — test failure, runtime/console/network error, or missing playwright with --strict
  77 — skipped because python playwright is not installed (without --strict)

Usage:
  python3 tools/browser_smoke_test.py
  python3 tools/browser_smoke_test.py --strict
  python3 tools/browser_smoke_test.py --bundle /path/to/standalone.html
"""

import argparse
import functools
import os
import sys
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

_TOOLS_DIR = os.path.dirname(os.path.abspath(__file__))
if _TOOLS_DIR not in sys.path:
    sys.path.insert(0, _TOOLS_DIR)

from pylib.harness import REPO_ROOT, launch_browser


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


def wait_raf(page, count=2):
    """Wait for `count` requestAnimationFrame ticks in the page."""
    page.evaluate(
        """(n) => new Promise((resolve) => {
            let left = n;
            const step = () => {
                if (--left <= 0) resolve();
                else requestAnimationFrame(step);
            };
            requestAnimationFrame(step);
        })""",
        count,
    )


def assert_canvas_painted(page, selector, label):
    """Verify a canvas exists, has non-zero size, and contains painted pixels with variance."""
    wait_raf(page, 2)
    info = page.evaluate(
        """(sel) => {
            const el = document.querySelector(sel);
            if (!el) return { ok: false, reason: 'element not found' };
            if (!el.width || !el.height) {
                return { ok: false, reason: `zero backing size (${el.width}x${el.height})` };
            }
            const probe = document.createElement('canvas');
            const w = 32;
            const h = 18;
            probe.width = w;
            probe.height = h;
            const ctx = probe.getContext('2d');
            ctx.drawImage(el, 0, 0, w, h);
            const data = ctx.getImageData(0, 0, w, h).data;
            let nonZeroAlpha = 0;
            let firstR = data[0], firstG = data[1], firstB = data[2], firstA = data[3];
            let hasVariance = false;
            for (let i = 0; i < data.length; i += 4) {
                const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
                if (a > 0) nonZeroAlpha++;
                if (r !== firstR || g !== firstG || b !== firstB || a !== firstA) {
                    hasVariance = true;
                }
            }
            return {
                ok: nonZeroAlpha > 0 && hasVariance,
                width: el.width,
                height: el.height,
                nonZeroAlpha,
                hasVariance,
                reason: nonZeroAlpha === 0 ? 'all pixels transparent' : (!hasVariance ? 'solid uniform frame' : '')
            };
        }""",
        selector,
    )
    if not info.get("ok"):
        raise AssertionError(f"{label} ({selector}) not painted: {info}")


def assert_has_class(page, selector, cls, expected, label):
    actual = page.evaluate(
        """([sel, c]) => {
            const el = document.querySelector(sel);
            if (!el) return null;
            return el.classList.contains(c);
        }""",
        [selector, cls],
    )
    if actual is None:
        raise AssertionError(f"{label}: element {selector} not found")
    if actual != expected:
        state = "have" if expected else "not have"
        raise AssertionError(f"{label}: expected {selector} to {state} class '{cls}', got {actual}")


def run_stages(page, action_timeout_ms):
    # Stage 1: Landing & Canvas Boot
    page.wait_for_function(
        "() => Boolean(window.Hullbreaker && window.Hullbreaker.instance && window.Hullbreaker.instance.renderer && window.Hullbreaker.instance.hud)",
        timeout=min(15000, action_timeout_ms),
    )
    assert_has_class(page, "#overlay-landing", "hidden", False, "Stage 1 landing overlay visible")
    box = page.locator("#game-canvas").bounding_box()
    if not box or box["width"] < 800 or box["height"] < 500:
        raise AssertionError(f"Stage 1 #game-canvas unexpected bounding box: {box}")
    assert_canvas_painted(page, "#game-canvas", "Stage 1 landing canvas")

    page.click("#btn-landing-guide")
    assert_has_class(page, "#landing-guide-box", "hidden", False, "Stage 1 guide box opened")
    page.click("#btn-landing-guide")
    assert_has_class(page, "#landing-guide-box", "hidden", True, "Stage 1 guide box closed")

    # Stage 2: Campaign Contract Picker & Campaign Map
    page.click("#btn-landing-campaign")
    assert_has_class(page, "#overlay-faction-contract", "hidden", False, "Stage 2 contract picker opened")
    page.click('[data-contract-faction="treaty"]')
    assert_has_class(page, "#overlay-title", "hidden", False, "Stage 2 command deck visible")
    assert_has_class(page, "#tab-campaign", "hidden", False, "Stage 2 campaign tab visible")
    assert_canvas_painted(page, "#campaign-map-canvas", "Stage 2 campaign map canvas")

    prep_btn = page.locator("#btn-camp-prepare-sortie")
    if prep_btn.count() > 0 and prep_btn.is_visible() and prep_btn.is_enabled():
        prep_btn.click()
        assert_has_class(page, "#camp-step-ready", "hidden", False, "Stage 2 ready room visible")
        page.click("#btn-camp-back-map")
        assert_has_class(page, "#camp-step-map", "hidden", False, "Stage 2 back to campaign map")

    # Stage 3: Command Deck Refit & Ship Blueprints
    page.click("#tab-btn-weapons")
    assert_has_class(page, "#tab-weapons", "hidden", False, "Stage 3 weapons tab visible")
    page.click("#btn-refit-mode-hardpoints")
    wait_raf(page, 2)
    bp_info = page.evaluate(
        """() => {
            const tab = document.querySelector('#tab-weapons');
            if (!tab) return { ok: false, reason: '#tab-weapons missing' };
            const canvases = [...tab.querySelectorAll('canvas')].filter(
                (c) => c.offsetWidth > 0 && c.width > 0 && c.height > 0
            );
            if (canvases.length === 0) return { ok: false, reason: 'no visible blueprint canvas' };
            const probe = document.createElement('canvas');
            probe.width = 32;
            probe.height = 18;
            const ctx = probe.getContext('2d');
            for (const c of canvases) {
                ctx.clearRect(0, 0, 32, 18);
                ctx.drawImage(c, 0, 0, 32, 18);
                const data = ctx.getImageData(0, 0, 32, 18).data;
                let nonZeroAlpha = 0;
                let hasVariance = false;
                const f0 = data[0], f1 = data[1], f2 = data[2], f3 = data[3];
                for (let i = 0; i < data.length; i += 4) {
                    if (data[i + 3] > 0) nonZeroAlpha++;
                    if (data[i] !== f0 || data[i + 1] !== f1 || data[i + 2] !== f2 || data[i + 3] !== f3) {
                        hasVariance = true;
                    }
                }
                if (nonZeroAlpha > 0 && hasVariance) {
                    return { ok: true, id: c.id || '(canvas)', count: canvases.length };
                }
            }
            return { ok: false, reason: `none of ${canvases.length} visible canvases had painted variance` };
        }"""
    )
    if not bp_info.get("ok"):
        raise AssertionError(f"Stage 3 blueprint canvas check failed: {bp_info}")

    page.click("#tab-btn-mission")
    assert_has_class(page, "#tab-mission", "hidden", False, "Stage 3 mission tab visible")

    # Stage 4: Live Match Launch, Combat Rendering, Reload Arcs & HUD
    page.click("#btn-start-match")
    page.wait_for_function(
        """() => {
            const g = window.Hullbreaker && window.Hullbreaker.instance;
            return Boolean(g && g.state === 'PLAYING');
        }""",
        timeout=min(15000, action_timeout_ms),
    )
    assert_has_class(page, "#overlay-title", "hidden", True, "Stage 4 title overlay hidden")
    assert_has_class(page, "#hud-layer", "hidden", False, "Stage 4 HUD layer visible")

    match_state = page.evaluate(
        """() => {
            const g = window.Hullbreaker.instance;
            const p = g.world && g.world.player;
            return {
                hasPlayer: Boolean(p),
                playerAlive: Boolean(p && p.alive),
                shipCount: g.world && g.world.ships ? g.world.ships.length : 0,
                hasBattery: Boolean(p && p.battery),
                hasDamage: Boolean(p && p.damage),
                hasMissions: Boolean(g.missions),
                hasDiplomacy: Boolean(g.diplomacy),
                duration: g.matchStats ? g.matchStats.duration : 0
            };
        }"""
    )
    if not match_state["hasPlayer"] or not match_state["playerAlive"]:
        raise AssertionError(f"Stage 4 player missing or dead: {match_state}")
    if match_state["shipCount"] < 2:
        raise AssertionError(f"Stage 4 expected >= 2 ships: {match_state}")
    if not (
        match_state["hasBattery"]
        and match_state["hasDamage"]
        and match_state["hasMissions"]
        and match_state["hasDiplomacy"]
    ):
        raise AssertionError(f"Stage 4 missing composition controllers: {match_state}")

    arcs_btn = page.locator("#btn-toggle-arcs")
    if arcs_btn.count() > 0 and arcs_btn.is_visible():
        arcs_btn.click()
    else:
        page.keyboard.press("KeyV")
    arcs_on = page.evaluate("() => Boolean(window.Hullbreaker.instance.world.showTacticalArcs)")
    if not arcs_on:
        raise AssertionError("Stage 4 expected world.showTacticalArcs === true after toggling tactical arcs")

    t_before = match_state["duration"]
    page.mouse.move(860, 320)
    page.keyboard.down("KeyW")
    page.mouse.down()
    try:
        page.wait_for_timeout(450)
    finally:
        page.mouse.up()
        page.keyboard.up("KeyW")

    # Guarantee the non-ready branch of _drawReloadArcActiveCone renders in Canvas 2D
    page.evaluate(
        """() => {
            const p = window.Hullbreaker.instance.world.player;
            if (p && Array.isArray(p.weapons) && p.weapons.length > 0) {
                const anyCooling = p.weapons.some((sl) => (sl.cooldownTimer || 0) > 0 || (sl.reloadTimer || 0) > 0);
                if (!anyCooling) {
                    p.weapons[0].cooldownTimer = 0.25;
                }
            }
        }"""
    )
    wait_raf(page, 2)

    t_after = page.evaluate("() => window.Hullbreaker.instance.matchStats.duration")
    if not (t_after > t_before + 0.1):
        raise AssertionError(f"Stage 4 match loop did not advance: before={t_before}, after={t_after}")
    assert_canvas_painted(page, "#game-canvas", "Stage 4 combat canvas")

    speed_text = page.locator("#hud-speed").inner_text().strip()
    try:
        speed_val = float(speed_text)
        if not (speed_val == speed_val and abs(speed_val) < float("inf")):
            raise ValueError("not finite")
    except ValueError as exc:
        raise AssertionError(f"Stage 4 #hud-speed is not a finite number: {speed_text!r}") from exc

    # Stage 5: Tactical Pause, Combat Reference & Pause Menu Overlays
    page.keyboard.press("KeyP")
    tp_on = page.evaluate("() => Boolean(window.Hullbreaker.instance.world.tacticalPaused)")
    if not tp_on:
        raise AssertionError("Stage 5 expected tacticalPaused === true after KeyP")
    assert_has_class(page, "#tactical-pause-banner", "hidden", False, "Stage 5 tactical pause banner visible")

    page.keyboard.press("KeyP")
    tp_off = page.evaluate("() => Boolean(window.Hullbreaker.instance.world.tacticalPaused)")
    if tp_off:
        raise AssertionError("Stage 5 expected tacticalPaused === false after second KeyP")
    assert_has_class(page, "#tactical-pause-banner", "hidden", True, "Stage 5 tactical pause banner hidden")

    page.click("#btn-toggle-keys")
    assert_has_class(page, "#hud-combat-guide", "hidden", False, "Stage 5 combat guide opened")
    page.click("#btn-close-combat-guide")
    assert_has_class(page, "#hud-combat-guide", "hidden", True, "Stage 5 combat guide closed")

    page.keyboard.press("Escape")
    assert_has_class(page, "#overlay-pause", "hidden", False, "Stage 5 pause menu opened")
    page.click("#btn-resume-match")
    assert_has_class(page, "#overlay-pause", "hidden", True, "Stage 5 pause menu closed")
    final_state = page.evaluate("() => window.Hullbreaker.instance.state")
    if final_state != "PLAYING":
        raise AssertionError(f"Stage 5 expected state 'PLAYING' after resume, got {final_state!r}")

    # Stage 6: Backslash (\) Visual Bug Capture Overlay, Snapshot, Ticket Save & Clean Resume
    page.keyboard.press("Backslash")
    assert_has_class(page, '[data-bc-overlay="1"]', "hidden", False, "Stage 6 bug capture overlay opened")
    bc_frozen = page.evaluate(
        "() => ({ open: Boolean(window.Hullbreaker.instance.bugCapture && window.Hullbreaker.instance.bugCapture.isOpen), state: window.Hullbreaker.instance.state })"
    )
    if not bc_frozen["open"] or bc_frozen["state"] != "TACTICAL_PAUSE":
        raise AssertionError(f"Stage 6 expected open bugCapture & frozen state, got {bc_frozen}")
    assert_canvas_painted(page, ".bc-annot-canvas", "Stage 6 bug capture annotation canvas")

    page.fill(".bc-textarea", "Smoke test bug ticket ")
    page.keyboard.press("Backslash")
    assert_has_class(
        page,
        '[data-bc-overlay="1"]',
        "hidden",
        False,
        "Stage 6 Backslash inside textarea did not close overlay",
    )
    textarea_val = page.input_value(".bc-textarea")
    if "\\" not in textarea_val:
        raise AssertionError(f"Stage 6 expected literal backslash in textarea, got {textarea_val!r}")
    page.click('[data-bc-action="save"]')
    page.wait_for_function(
        "() => window.Hullbreaker.instance.bugCapture.getSavedTickets().length >= 1",
        timeout=min(5000, action_timeout_ms),
    )
    saved_ticket = page.evaluate(
        "() => window.Hullbreaker.instance.bugCapture.getSavedTickets().slice(-1)[0]"
    )
    if not saved_ticket or saved_ticket.get("schema") != "bitter_orbit_bug_ticket_v1":
        raise AssertionError(f"Stage 6 unexpected saved ticket payload: {saved_ticket}")

    page.keyboard.press("Escape")
    assert_has_class(page, '[data-bc-overlay="1"]', "hidden", True, "Stage 6 bug capture overlay closed")
    assert_has_class(page, "#overlay-pause", "hidden", True, "Stage 6 Escape did not leak into pause overlay")
    resumed_state = page.evaluate("() => window.Hullbreaker.instance.state")
    if resumed_state != "PLAYING":
        raise AssertionError(f"Stage 6 expected state 'PLAYING' after bug capture close, got {resumed_state!r}")
    page.evaluate("() => window.Hullbreaker.instance.bugCapture.clearSavedTickets()")

    # Stage 7: Range Finder LIVE VFX Sandbox Tab (real engine render & volley fire)
    vfx_meta = page.evaluate(
        """() => {
            const lab = window.Hullbreaker.vfxLab;
            if (!lab) return null;
            lab.openStage({
                leftId: 'corvette_mk1',
                rightId: 'frigate_mk1',
                weaponId: 'plasma_battery',
                sep: 640,
                shieldsOn: true,
                autoFire: true,
                timeScale: 0,
                zoomMode: 'fit',
                seed: 777
            });
            lab.fireVolley();
            return lab.stepFrames(16, 1 / 60);
        }"""
    )
    if (
        not vfx_meta
        or vfx_meta.get("weaponId") != "plasma_battery"
        or vfx_meta.get("leftDefId") != "corvette_mk1"
        or vfx_meta.get("rightDefId") != "frigate_mk1"
    ):
        raise AssertionError(f"Stage 7 LIVE VFX sandbox failed to spawn/step expected hulls: {vfx_meta}")
    assert_has_class(page, "#rf-vfx-canvas", "hidden", False, "Stage 7 #rf-vfx-canvas visible")
    assert_canvas_painted(page, "#rf-vfx-canvas", "Stage 7 LIVE VFX canvas")
    page.evaluate("() => window.Hullbreaker.instance.rangeFinder.close()")

    # Stage 8: SYSTEM FAULT banner (synthetic ErrorEvent -> no real console error is logged)
    assert_has_class(page, "#fault-banner", "hidden", True, "Stage 8 fault banner hidden on a clean boot")
    page.evaluate(
        """() => {
            const err = new Error('smoke-test synthetic fault');
            window.dispatchEvent(new ErrorEvent('error', {
                message: err.message, filename: location.origin + '/js/game/game.js?v=1', lineno: 42, error: err
            }));
        }"""
    )
    assert_has_class(page, "#fault-banner", "hidden", False, "Stage 8 fault banner shown on uncaught error")
    detail = page.evaluate("() => document.getElementById('fault-banner-detail').textContent")
    if "smoke-test synthetic fault" not in detail or "js/game/game.js:42" not in detail:
        raise AssertionError(f"Stage 8 fault banner detail missing message/location: {detail!r}")
    assert_has_class(page, "#btn-fault-report", "hidden", False, "Stage 8 REPORT BUG offered when bug capture exists")
    assert_has_class(page, "#fault-banner-count", "hidden", True, "Stage 8 no follow-up count for a single fault")
    page.evaluate(
        """() => window.dispatchEvent(new ErrorEvent('error', { message: 'smoke-test follow-up', error: new Error('x') }))"""
    )
    count_text = page.evaluate("() => document.getElementById('fault-banner-count').textContent")
    if count_text != "+1 more":
        raise AssertionError(f"Stage 8 expected follow-up count '+1 more', got {count_text!r}")
    detail_after = page.evaluate("() => document.getElementById('fault-banner-detail').textContent")
    if "smoke-test synthetic fault" not in detail_after:
        raise AssertionError("Stage 8 banner must keep the FIRST (root-cause) fault")
    page.click("#btn-fault-dismiss")
    assert_has_class(page, "#fault-banner", "hidden", True, "Stage 8 DISMISS hides the banner")
    page.evaluate("() => window.Hullbreaker.FaultBanner.reset()")


def main():
    parser = argparse.ArgumentParser(description="Fast headless Chromium UI & Canvas 2D smoke test.")
    parser.add_argument("--timeout", type=float, default=30.0, help="Overall/action timeout in seconds.")
    parser.add_argument("--strict", action="store_true", help="Exit 1 instead of 77 if playwright is missing.")
    parser.add_argument("--bundle", type=str, default=None, help="Optional path to a standalone HTML bundle.")
    args = parser.parse_args()

    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        print("SKIP: python playwright not installed (pip install playwright)", file=sys.stderr)
        sys.exit(1 if args.strict else 77)

    if args.bundle:
        bundle_path = os.path.abspath(args.bundle)
        if not os.path.isfile(bundle_path):
            print(f"ERROR: bundle not found: {bundle_path}", file=sys.stderr)
            sys.exit(1)
        serve_dir = os.path.dirname(bundle_path)
        entry_file = os.path.basename(bundle_path)
    else:
        serve_dir = REPO_ROOT
        entry_file = "index.html"

    handler = functools.partial(QuietHandler, directory=serve_dir)
    server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()

    page_errors = []
    console_errors = []
    failed_requests = []
    http_errors = []
    t0 = time.monotonic()
    action_timeout_ms = max(1000, int(args.timeout * 1000))

    try:
        with sync_playwright() as p:
            browser = launch_browser(p, headless=True, prefer_system_chrome=True)
            try:
                page = browser.new_page(viewport={"width": 1280, "height": 720})
                page.set_default_timeout(action_timeout_ms)

                page.on("pageerror", lambda err: page_errors.append(str(err)))

                def on_console(msg):
                    if msg.type == "error":
                        txt = msg.text or ""
                        loc = msg.location or {}
                        loc_url = loc.get("url") or ""
                        if "favicon.ico" in txt or "favicon.ico" in loc_url:
                            return
                        console_errors.append(f"{txt} ({loc_url})" if loc_url else txt)

                def on_request_failed(req):
                    if "favicon.ico" in (req.url or ""):
                        return
                    failed_requests.append(f"{req.url} ({req.failure})")

                def on_response(resp):
                    if resp.status >= 400 and "favicon.ico" not in (resp.url or ""):
                        http_errors.append(f"{resp.status} {resp.url}")

                page.on("console", on_console)
                page.on("requestfailed", on_request_failed)
                page.on("response", on_response)

                url = f"http://127.0.0.1:{port}/{entry_file}"
                page.goto(url, wait_until="networkidle")
                run_stages(page, action_timeout_ms)
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()

    error_groups = [
        ("pageerror", page_errors),
        ("console.error", console_errors),
        ("requestfailed", failed_requests),
        ("http>=400", http_errors),
    ]
    total_errors = sum(len(items) for _, items in error_groups)
    if total_errors > 0:
        print(f"BROWSER_SMOKE_FAIL ({total_errors} error(s)):", file=sys.stderr)
        for label, items in error_groups:
            for item in items:
                print(f"  [{label}] {item}", file=sys.stderr)
        sys.exit(1)

    elapsed = time.monotonic() - t0
    print(f"BROWSER_SMOKE_OK (8 stages, {elapsed:.2f}s, 0 errors)")


if __name__ == "__main__":
    main()
