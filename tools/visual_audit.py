#!/usr/bin/env python3
"""
BITTER ORBIT — Automated Visual Contact-Sheet & Before/After Audit

Gives AI agents and humans standardized visual proof of work using the real
Canvas 2D renderer in Chromium (zero external deps beyond Playwright):
  1. sheet_hulls.png       — All 6 playable hulls at true default gameplay zoom
  2. sheet_weapons_vfx.png — Iconic weapons (or --all-weapons) fired live in Range Finder VFX Lab at peak frame
  3. sheet_ui_states.png   — Landing, Command Deck Refit, Range Finder 2D Arcs, Combat HUD + Tactical Arcs
  4. diff_*.png            — With --compare <baseline_dir>, stitches BEFORE | AFTER | PIXEL DIFF sheets

Outputs go to .artifacts/visual_audit/latest/ by default (gitignored).

Usage:
  python3 tools/visual_audit.py
  python3 tools/visual_audit.py --out .artifacts/visual_audit/baseline
  python3 tools/visual_audit.py --compare .artifacts/visual_audit/baseline
  python3 tools/visual_audit.py --all-weapons
"""

import argparse
import base64
import functools
import json
import os
import sys
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

_TOOLS_DIR = os.path.dirname(os.path.abspath(__file__))
if _TOOLS_DIR not in sys.path:
    sys.path.insert(0, _TOOLS_DIR)

from pylib.harness import REPO_ROOT, launch_browser

DEFAULT_OUT_DIR = os.path.join(REPO_ROOT, ".artifacts", "visual_audit", "latest")

PLAYABLE_HULLS = [
    ("fighter_mk1", 320),
    ("bomber_mk1", 440),
    ("corvette_mk1", 920),
    ("frigate_mk1", 1900),
    ("destroyer_mk1", 2050),
    ("cruiser_mk1", 3800),
]

# Preferred representative showcase weapons spanning Energy, Kinetic, Flak, Missiles, Beams
SHOWCASE_WEAPONS = [
    ("autocannon", "fighter_mk1", "corvette_mk1", 520, 26),
    ("plasma_battery", "corvette_mk1", "frigate_mk1", 960, 24),
    ("railgun", "corvette_mk1", "frigate_mk1", 1250, 14),
    ("flak_cannon", "frigate_mk1", "corvette_mk1", 860, 24),
    ("ion_cannon", "frigate_mk1", "frigate_mk1", 1250, 18),
    ("interceptor_missiles", "fighter_mk1", "corvette_mk1", 640, 32),
    ("pincer_cruise", "destroyer_mk1", "cruiser_mk1", 2200, 34),
    ("heavy_railgun", "destroyer_mk1", "cruiser_mk1", 2200, 14),
    ("spinal_siege", "cruiser_mk1", "cruiser_mk1", 2800, 16),
]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


def wait_raf(page, count=2):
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


def decode_data_url_png(data_url):
    _, b64 = data_url.split(",", 1)
    return base64.b64decode(b64)


def encode_png_data_url(path):
    with open(path, "rb") as fh:
        raw = fh.read()
    return "data:image/png;base64," + base64.b64encode(raw).decode("ascii")


def stitch_contact_sheet(page, tiles, cols, tile_w, tile_h, title, out_path):
    """Use Chromium's Canvas 2D to stitch labeled tiles into a crisp PNG contact sheet."""
    data_url = page.evaluate(
        """async ({ tiles, cols, tileW, tileH, title }) => {
            const pad = 12;
            const headerH = 42;
            const capH = 24;
            const rows = Math.max(1, Math.ceil(tiles.length / cols));
            const width = pad + cols * (tileW + pad);
            const height = headerH + pad + rows * (tileH + capH + pad);

            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');

            ctx.fillStyle = '#060a14';
            ctx.fillRect(0, 0, width, height);

            ctx.fillStyle = '#0f1c33';
            ctx.fillRect(0, 0, width, headerH);
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(0, headerH - 0.5);
            ctx.lineTo(width, headerH - 0.5);
            ctx.stroke();

            ctx.fillStyle = '#e2f1ff';
            ctx.font = 'bold 16px ui-monospace, SFMono-Regular, Menlo, monospace';
            ctx.fillText(title, pad, 26);

            const loadImg = (src) => new Promise((resolve, reject) => {
                const img = new Image();
                img.onload = () => resolve(img);
                img.onerror = () => reject(new Error('Failed to load tile image'));
                img.src = src;
            });

            for (let i = 0; i < tiles.length; i++) {
                const t = tiles[i];
                const col = i % cols;
                const row = Math.floor(i / cols);
                const x = pad + col * (tileW + pad);
                const y = headerH + pad + row * (tileH + capH + pad);

                ctx.fillStyle = '#090d16';
                ctx.fillRect(x, y, tileW, tileH + capH);

                const img = await loadImg(t.dataUrl);
                ctx.drawImage(img, x, y, tileW, tileH);

                ctx.fillStyle = '#0e1729';
                ctx.fillRect(x, y + tileH, tileW, capH);
                ctx.fillStyle = '#93c5fd';
                ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, monospace';
                ctx.fillText(t.label, x + 8, y + tileH + 16);

                ctx.strokeStyle = 'rgba(56, 189, 248, 0.32)';
                ctx.strokeRect(x + 0.5, y + 0.5, tileW - 1, tileH + capH - 1);
            }

            return canvas.toDataURL('image/png');
        }""",
        {
            "tiles": tiles,
            "cols": cols,
            "tileW": tile_w,
            "tileH": tile_h,
            "title": title,
        },
    )
    with open(out_path, "wb") as fh:
        fh.write(decode_data_url_png(data_url))


def build_before_after_diff(page, before_path, after_path, title, out_path):
    """Render BEFORE | AFTER | AMPLIFIED PIXEL DIFF sheet and return exact diff stats."""
    before_url = encode_png_data_url(before_path)
    after_url = encode_png_data_url(after_path)
    res = page.evaluate(
        """async ({ beforeUrl, afterUrl, title }) => {
            const loadImg = (src) => new Promise((resolve, reject) => {
                const img = new Image();
                img.onload = () => resolve(img);
                img.onerror = () => reject(new Error('Failed to load comparison image'));
                img.src = src;
            });
            const [imgA, imgB] = await Promise.all([loadImg(beforeUrl), loadImg(afterUrl)]);
            const w = Math.max(imgA.naturalWidth, imgB.naturalWidth);
            const h = Math.max(imgA.naturalHeight, imgB.naturalHeight);

            const cA = document.createElement('canvas');
            const cB = document.createElement('canvas');
            const cD = document.createElement('canvas');
            cA.width = cB.width = cD.width = w;
            cA.height = cB.height = cD.height = h;
            const ctxA = cA.getContext('2d');
            const ctxB = cB.getContext('2d');
            const ctxD = cD.getContext('2d');
            ctxA.drawImage(imgA, 0, 0);
            ctxB.drawImage(imgB, 0, 0);

            const dA = ctxA.getImageData(0, 0, w, h).data;
            const dB = ctxB.getImageData(0, 0, w, h).data;
            const outImg = ctxD.createImageData(w, h);
            const dO = outImg.data;

            let changedPixels = 0;
            let maxDelta = 0;
            const totalPixels = w * h;

            for (let i = 0; i < dA.length; i += 4) {
                const dr = Math.abs(dA[i] - dB[i]);
                const dg = Math.abs(dA[i + 1] - dB[i + 1]);
                const db = Math.abs(dA[i + 2] - dB[i + 2]);
                const m = Math.max(dr, dg, db);
                if (m > maxDelta) maxDelta = m;
                if (m >= 4) {
                    changedPixels++;
                    dO[i] = Math.min(255, 110 + m * 3);
                    dO[i + 1] = Math.min(255, Math.round(m * 1.1));
                    dO[i + 2] = 90;
                    dO[i + 3] = 255;
                } else {
                    dO[i] = Math.round(dB[i] * 0.25);
                    dO[i + 1] = Math.round(dB[i + 1] * 0.25);
                    dO[i + 2] = Math.round(dB[i + 2] * 0.28);
                    dO[i + 3] = 255;
                }
            }
            ctxD.putImageData(outImg, 0, 0);

            const scale = Math.min(1, 560 / w);
            const pw = Math.round(w * scale);
            const ph = Math.round(h * scale);
            const pad = 12;
            const headerH = 44;
            const capH = 22;

            const out = document.createElement('canvas');
            out.width = pad + 3 * (pw + pad);
            out.height = headerH + pad + ph + capH + pad;
            const octx = out.getContext('2d');
            octx.fillStyle = '#060a14';
            octx.fillRect(0, 0, out.width, out.height);
            octx.fillStyle = '#0f1c33';
            octx.fillRect(0, 0, out.width, headerH);

            const changedPct = Math.round((changedPixels / Math.max(1, totalPixels)) * 10000) / 100;
            octx.fillStyle = '#f1f5f9';
            octx.font = 'bold 14px ui-monospace, SFMono-Regular, Menlo, monospace';
            octx.fillText(`${title}  |  changed: ${changedPct}% (${changedPixels}/${totalPixels} px)  |  maxDelta: ${maxDelta}`, pad, 27);

            const panels = [
                { canvas: cA, label: 'BEFORE (Baseline)' },
                { canvas: cB, label: 'AFTER (Candidate)' },
                { canvas: cD, label: 'AMPLIFIED PIXEL DIFF' }
            ];
            for (let p = 0; p < panels.length; p++) {
                const x = pad + p * (pw + pad);
                const y = headerH + pad;
                octx.drawImage(panels[p].canvas, x, y, pw, ph);
                octx.fillStyle = '#0e1729';
                octx.fillRect(x, y + ph, pw, capH);
                octx.fillStyle = p === 2 ? '#fda4af' : '#93c5fd';
                octx.font = '12px ui-monospace, SFMono-Regular, Menlo, monospace';
                octx.fillText(panels[p].label, x + 8, y + ph + 15);
                octx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
                octx.strokeRect(x + 0.5, y + 0.5, pw - 1, ph + capH - 1);
            }

            return {
                changedPixels,
                totalPixels,
                changedPct,
                maxDelta,
                dataUrl: out.toDataURL('image/png')
            };
        }""",
        {"beforeUrl": before_url, "afterUrl": after_url, "title": title},
    )
    with open(out_path, "wb") as fh:
        fh.write(decode_data_url_png(res["dataUrl"]))
    return {
        "changedPixels": res["changedPixels"],
        "totalPixels": res["totalPixels"],
        "changedPct": res["changedPct"],
        "maxDelta": res["maxDelta"],
    }


def capture_hulls_sheet(page, out_dir, version_tag):
    tiles = []
    meta_list = []
    for idx, (hull_id, sep) in enumerate(PLAYABLE_HULLS):
        snap = page.evaluate(
            """([hullId, sep, seed]) => {
                const lab = window.Hullbreaker && window.Hullbreaker.vfxLab;
                if (!lab) throw new Error('HB.vfxLab not initialized');
                const m = lab.openStage({
                    leftId: hullId,
                    rightId: hullId,
                    weaponId: 'autocannon',
                    sep,
                    shieldsOn: true,
                    autoFire: false,
                    timeScale: 0,
                    zoomMode: 'gameplay',
                    seed
                });
                lab.stepFrames(2, 1 / 60);
                const def = window.Hullbreaker.Data.SHIPS[hullId] || {};
                const zoom = lab.camera ? Math.round(lab.camera.zoom * 100) / 100 : 0;
                const dataUrl = lab.canvas.toDataURL('image/png');
                return {
                    dataUrl,
                    meta: m,
                    label: `${def.shipClass || hullId} · zoom=${zoom} · r=${def.radius || '?'}m`
                };
            }""",
            [hull_id, sep, 700 + idx],
        )
        tiles.append({"dataUrl": snap["dataUrl"], "label": snap["label"]})
        meta_list.append({"hullId": hull_id, "label": snap["label"], "meta": snap["meta"]})

    sheet_path = os.path.join(out_dir, "sheet_hulls.png")
    stitch_contact_sheet(
        page,
        tiles,
        cols=3,
        tile_w=420,
        tile_h=210,
        title=f"BITTER ORBIT — Hull Roster at Gameplay Zoom ({version_tag})",
        out_path=sheet_path,
    )
    return sheet_path, meta_list


def capture_weapons_sheet(page, out_dir, version_tag, all_weapons):
    if all_weapons:
        weapon_specs = page.evaluate(
            """() => {
                const list = Object.values(window.Hullbreaker.Data.WEAPONS || {})
                    .filter((w) => w && w.id && !w.hiddenInPicker)
                    .sort((a, b) => String(a.id).localeCompare(String(b.id)));
                return list.map((w) => {
                    const sz = w.mountSize || 'small';
                    const hull = sz === 'large' ? 'cruiser_mk1' : sz === 'medium' ? 'frigate_mk1' : 'fighter_mk1';
                    const tgt = sz === 'large' ? 'cruiser_mk1' : sz === 'medium' ? 'frigate_mk1' : 'corvette_mk1';
                    const sep = Math.max(360, Math.min(1250, Math.round((w.range || 600) * 0.65)));
                    return [w.id, hull, tgt, sep, 22];
                });
            }"""
        )
    else:
        available = set(
            page.evaluate("() => Object.keys(window.Hullbreaker.Data.WEAPONS || {})")
        )
        weapon_specs = [spec for spec in SHOWCASE_WEAPONS if spec[0] in available]

    tiles = []
    meta_list = []
    for idx, (w_id, left_id, right_id, sep, steps) in enumerate(weapon_specs):
        snap = page.evaluate(
            """([wId, leftId, rightId, sep, steps, seed]) => {
                const lab = window.Hullbreaker.vfxLab;
                lab.openStage({
                    leftId,
                    rightId,
                    weaponId: wId,
                    sep,
                    shieldsOn: true,
                    autoFire: true,
                    timeScale: 0,
                    zoomMode: 'fit',
                    seed
                });
                lab.fireVolley();
                const m = lab.stepFrames(steps, 1 / 60);
                const w = window.Hullbreaker.Data.WEAPONS[wId] || {};
                return {
                    dataUrl: lab.canvas.toDataURL('image/png'),
                    meta: m,
                    label: `${w.name || wId} (${wId}) · p=${m.projectiles} vfx=${m.particles}`
                };
            }""",
            [w_id, left_id, right_id, sep, steps, 900 + idx],
        )
        tiles.append({"dataUrl": snap["dataUrl"], "label": snap["label"]})
        meta_list.append({"weaponId": w_id, "label": snap["label"], "meta": snap["meta"]})

    sheet_path = os.path.join(out_dir, "sheet_weapons_vfx.png")
    cols = 3 if len(tiles) <= 9 else 4
    stitch_contact_sheet(
        page,
        tiles,
        cols=cols,
        tile_w=420,
        tile_h=210,
        title=f"BITTER ORBIT — Live Weapon VFX Contact Sheet ({len(tiles)} weapons · {version_tag})",
        out_path=sheet_path,
    )
    return sheet_path, meta_list


def capture_ui_states_sheet(page, out_dir, version_tag):
    tiles = []

    def snap_page(label):
        wait_raf(page, 2)
        png_bytes = page.screenshot(type="png")
        b64 = base64.b64encode(png_bytes).decode("ascii")
        tiles.append({"dataUrl": f"data:image/png;base64,{b64}", "label": label})

    # 1. Landing Screen (close Range Finder first)
    page.evaluate("() => { if (window.Hullbreaker.instance.rangeFinder) window.Hullbreaker.instance.rangeFinder.close(); }")
    snap_page("1. Landing Screen")

    # 2. Range Finder 2D Arcs View
    page.evaluate(
        """() => {
            const rf = window.Hullbreaker.instance.rangeFinder;
            rf.open({ leftId: 'frigate_mk1', rightId: 'corvette_mk1', sep: 1200 });
            rf.setViewMode('arcs');
        }"""
    )
    snap_page("2. Range Finder — 2D Arcs")
    page.evaluate("() => window.Hullbreaker.instance.rangeFinder.close()")

    # 3. Command Deck Refit Blueprints
    page.click("#btn-landing-campaign")
    page.click('[data-contract-faction="treaty"]')
    page.click("#tab-btn-weapons")
    page.click("#btn-refit-mode-hardpoints")
    snap_page("3. Command Deck — Ship Blueprint Refit")

    # 4. Active Combat HUD + Tactical Arcs
    page.click("#tab-btn-mission")
    page.click("#btn-start-match")
    page.wait_for_function("() => window.Hullbreaker.instance.state === 'PLAYING'", timeout=10000)
    page.evaluate(
        """() => {
            const g = window.Hullbreaker.instance;
            g.world.showTacticalArcs = true;
            g.showTacticalArcs = true;
            g.world.launchGraceTimer = 0;
        }"""
    )
    wait_raf(page, 4)
    snap_page("4. Live Combat HUD + Tactical Arcs")

    sheet_path = os.path.join(out_dir, "sheet_ui_states.png")
    stitch_contact_sheet(
        page,
        tiles,
        cols=2,
        tile_w=620,
        tile_h=349,
        title=f"BITTER ORBIT — Core UI & HUD States ({version_tag})",
        out_path=sheet_path,
    )
    return sheet_path, [t["label"] for t in tiles]


def main():
    parser = argparse.ArgumentParser(description="BITTER ORBIT automated visual contact-sheet & pixel-diff audit.")
    parser.add_argument("--out", type=str, default=DEFAULT_OUT_DIR, help="Output directory for contact sheets.")
    parser.add_argument("--compare", type=str, default=None, help="Optional baseline directory to generate BEFORE|AFTER|DIFF sheets.")
    parser.add_argument("--all-weapons", action="store_true", help="Capture all active weapons instead of the 9-weapon showcase.")
    parser.add_argument("--timeout", type=float, default=30.0, help="Playwright action timeout seconds.")
    args = parser.parse_args()

    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        print("ERROR: python playwright not installed (pip install playwright)", file=sys.stderr)
        print("VERDICT: FAIL")
        sys.exit(1)

    out_dir = os.path.abspath(args.out)
    os.makedirs(out_dir, exist_ok=True)

    handler = functools.partial(QuietHandler, directory=REPO_ROOT)
    server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()

    page_errors = []
    console_errors = []
    t0 = time.monotonic()
    timeout_ms = max(5000, int(args.timeout * 1000))
    manifest = {
        "schema": "bitter_orbit_visual_audit_v1",
        "capturedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "sheets": {},
        "diffs": {},
    }

    try:
        with sync_playwright() as pw:
            browser = launch_browser(pw, headless=True, prefer_system_chrome=True)
            try:
                page = browser.new_page(viewport={"width": 1280, "height": 720})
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
                page.goto(f"http://127.0.0.1:{port}/index.html", wait_until="networkidle")
                page.wait_for_function(
                    "() => Boolean(window.Hullbreaker && window.Hullbreaker.instance && window.Hullbreaker.vfxLab)",
                    timeout=min(15000, timeout_ms),
                )

                version_info = page.evaluate("() => window.Hullbreaker.VERSION || {}")
                version_tag = version_info.get("tag") or f"v{version_info.get('semver', 'unknown')}"
                manifest["version"] = version_info

                hulls_path, hulls_meta = capture_hulls_sheet(page, out_dir, version_tag)
                weapons_path, weapons_meta = capture_weapons_sheet(page, out_dir, version_tag, args.all_weapons)
                ui_path, ui_meta = capture_ui_states_sheet(page, out_dir, version_tag)

                manifest["sheets"] = {
                    "sheet_hulls.png": {"path": hulls_path, "tiles": hulls_meta},
                    "sheet_weapons_vfx.png": {"path": weapons_path, "tiles": weapons_meta},
                    "sheet_ui_states.png": {"path": ui_path, "tiles": ui_meta},
                }

                if args.compare:
                    base_dir = os.path.abspath(args.compare)
                    for fname in ("sheet_hulls.png", "sheet_weapons_vfx.png", "sheet_ui_states.png"):
                        b_path = os.path.join(base_dir, fname)
                        a_path = os.path.join(out_dir, fname)
                        if os.path.isfile(b_path) and os.path.isfile(a_path):
                            diff_name = f"diff_{fname}"
                            diff_path = os.path.join(out_dir, diff_name)
                            diff_stats = build_before_after_diff(
                                page, b_path, a_path, f"DIFF: {fname}", diff_path
                            )
                            manifest["diffs"][diff_name] = {
                                "path": diff_path,
                                **diff_stats,
                            }
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()

    manifest_path = os.path.join(out_dir, "manifest.json")
    with open(manifest_path, "w", encoding="utf-8") as fh:
        json.dump(manifest, fh, indent=2)
        fh.write("\n")

    errors = page_errors + console_errors
    if errors:
        print(f"VISUAL_AUDIT_FAIL ({len(errors)} runtime error(s)):", file=sys.stderr)
        for e in errors:
            print(f"  - {e}", file=sys.stderr)
        print("VERDICT: FAIL")
        sys.exit(1)

    elapsed = time.monotonic() - t0
    rel_out = os.path.relpath(out_dir, REPO_ROOT)
    print(f"VISUAL_AUDIT_OK (3 contact sheets, {len(manifest['diffs'])} diff sheet(s), {elapsed:.2f}s, 0 errors -> {rel_out}/)")
    for name, info in manifest["diffs"].items():
        print(f"  {name}: changed={info['changedPct']}% (maxDelta={info['maxDelta']})")
    print("VERDICT: PASS")


if __name__ == "__main__":
    main()
