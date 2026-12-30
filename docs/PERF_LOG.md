# BITTER ORBIT — Real-Browser Performance Log

> **Rule (from r/ClaudeGameDev):** Measure first, never guess. Always record **p95 / p99 / max (worst-frame) ms** and **tick vs. render** breakdown from `tools/perf_benchmark.py` (using `--ab` interleaved A/B/A/B runs on the same machine for comparisons).
> Crucially, log **optimizations that did NOT help** so future sessions never spend a day rediscovering dead ends.

---

## How to Run
- Quick check (2 scenarios, headless): `npm run perf:quick`
- Full benchmark (4 scenarios): `npm run perf`
- Real-GPU local run (recommended on desktop/Mac): `python3 tools/perf_benchmark.py --headed`
- Interleaved A/B comparison against a baseline standalone bundle:
  `python3 tools/perf_benchmark.py --ab path/to/baseline.html --rounds 2`
- Save / check against baseline:
  `python3 tools/perf_benchmark.py --save-baseline` / `python3 tools/perf_benchmark.py --check-baseline`

---

## Recorded Baselines

### 2026-12-30 — `v0.19.55` Initial Headless Chromium Baseline (Linux VM, Software Rasterizer, 1280×720)
*Command:* `python3 tools/perf_benchmark.py --duration 5 --save-baseline` (saved to `tools/perf_baseline.json`; **note:** headless software rasterizer — re-run with `--headed` on your Mac/PC for real-GPU baselines).

| Scenario | Steady FPS | Work Avg | Work P95 | Work Max | Tick Avg | Render Avg | >33ms Hitches |
|---|---:|---:|---:|---:|---:|---:|---:|
| `fighter_1v1` (Open, 2 ships) | 52.9 | 1.61 ms | 2.50 ms | 4.10 ms | 0.60 ms | 0.96 ms | 0 |
| `frigate_vs_squadron` (Asteroids + Tactical Arcs, 6 ships) | 15.2 | 36.14 ms | 55.50 ms | 62.20 ms | 4.43 ms | 31.63 ms | 27 |
| `heavy_fleet_barrage` (Asteroids, 14 ships) | 16.7 | 29.45 ms | 42.60 ms | 56.60 ms | 6.55 ms | 22.81 ms | 8 |
| `convoy_asteroids` (Asteroids + Radar + Arcs, 5 ships) | 26.7 | 16.42 ms | 22.30 ms | 28.50 ms | 2.70 ms | 13.63 ms | 0 |

**Key takeaway:** In heavy multi-ship + asteroid + tactical-arc scenes, **80–87% of frame work is Canvas 2D rendering** (`Render Avg` 22.8–31.6 ms vs. `Tick Avg` 4.4–6.6 ms).

### 2026-12-30 — `v0.19.59` Canvas 2D Asteroids & Tactical Arcs Optimization Pass (Linux VM, Headless Software Rasterizer, 1280×720)
*Sub-pass profiling finding (measure first):* Wrapping every method of `Renderer` revealed **`_drawAsteroids` was 79–89% of total render time** (`22.10 ms` in `frigate_vs_squadron`, `18.84 ms` in `heavy_fleet_barrage`, `12.81 ms` in `convoy_asteroids`), because desktop mode resized a single shared `_astShadeCanvas` and re-ran `imageSmoothingQuality='high'` + `source-atop` linear gradients for every visible asteroid on every frame. Meanwhile `_drawPlayerTacticalArcs` (`0.37–0.53 ms`, `maxCall 1.70 ms`) set world-scaled floating-point `ctx.font` sizes (e.g., `135.28px` at `zoom=0.085`), thrashing Skia's glyph atlas on zoom easing and calling `measureText` twice per pill.

*Changes landed:*
1. `js/render/render_world.js`: Added per-asteroid unrotated shaded-sprite cache (`getOrBakeShadedAsteroid`) with hysteresis-bucketed sizes (`64–384px`), re-baking only on mip/bucket change or `>0.085 rad` (~4.9°) tumble drift, capped at 4 steady-state re-bakes/frame (`AST_MAX_REBAKES_PER_FRAME = 4`), while applying exact live `ast.body.angle` rotation on main `ctx` every frame. (Also eliminated square-buffer corner clipping on elongated asteroids.)
2. `js/render/render_tactical.js`: Added bounded `_pillTextWidthCache`, rendered pills & `×2`/`×3` badges at constant CSS pixel font size via `drawScaledStatePill` (`ctx.scale(pxUnit, pxUnit)`), and batched 30° perimeter ticks and overlap seam ticks into single `stroke()` calls.

*Interleaved A/B Proof (2 rounds, `A = v0.19.59 pre-opt` vs `B = post-opt`, median Work ms):*

| Scenario | Work Avg (A → B) | ΔAvg | Work P95 (A → B) | ΔP95 | Work Max (A → B) | ΔMax |
|---|---:|---:|---:|---:|---:|---:|
| `fighter_1v1` | 1.65 → 1.61 ms | -0.04 ms | 2.50 → 2.05 ms | -0.45 ms | 4.50 → 14.95 ms | noise |
| `frigate_vs_squadron` | **32.66 → 8.77 ms** | **-23.89 ms** | **42.00 → 13.60 ms** | **-28.40 ms** | **61.20 → 27.00 ms** | **-34.20 ms** |
| `heavy_fleet_barrage` | **36.22 → 13.39 ms** | **-22.83 ms** | **43.75 → 18.85 ms** | **-24.90 ms** | **49.60 → 24.60 ms** | **-25.00 ms** |
| `convoy_asteroids` | **20.99 → 5.55 ms** | **-15.44 ms** | **25.65 → 8.95 ms** | **-16.70 ms** | **36.75 → 16.00 ms** | **-20.75 ms** |

*Refreshed Baseline (`python3 tools/perf_benchmark.py --duration 5 --save-baseline`, saved to `tools/perf_baseline.json`):*

| Scenario | Steady FPS | Work Avg | Work P95 | Work Max | Tick Avg | Render Avg | >33ms Hitches |
|---|---:|---:|---:|---:|---:|---:|---:|
| `fighter_1v1` (Open, 2 ships) | 55.4 | 1.44 ms | 2.00 ms | 5.30 ms | 0.51 ms | 0.88 ms | 0 |
| `frigate_vs_squadron` (Asteroids + Arcs, 6 ships) | 26.5 | 7.60 ms | 11.80 ms | 29.00 ms | 4.37 ms | **3.16 ms** | **0** |
| `heavy_fleet_barrage` (Asteroids, 14 ships) | 22.4 | 11.35 ms | 16.90 ms | 21.30 ms | 5.73 ms | **5.56 ms** | **0** |
| `convoy_asteroids` (Asteroids + Radar + Arcs, 5 ships) | 36.4 | 5.37 ms | 9.40 ms | 13.50 ms | 2.57 ms | **2.72 ms** | **0** |

*Visual regression check:* `tools/visual_audit.py --compare` (`VISUAL_AUDIT_OK`) + live Frigate + 70-asteroid + full-tactical-arc diff (`mean = 0.225/255`, 0.09%). Next largest render contributor in 14-ship battles is now `_drawShip` (`3.19 ms`), while simulation `Tick Avg` (`4.37–5.73 ms`) now exceeds or matches `Render Avg` (`3.16–5.56 ms`).

---

## Experiments That Did NOT Help (Do Not Retry)

*(Record failed or noise-level optimization attempts here with date, hypothesis, measured A/B delta, and why it was reverted.)*
