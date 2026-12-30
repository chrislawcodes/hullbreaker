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

**Key takeaway:** In heavy multi-ship + asteroid + tactical-arc scenes, **80–87% of frame work is Canvas 2D rendering** (`Render Avg` 22.8–31.6 ms vs. `Tick Avg` 4.4–6.6 ms). Notice `frigate_vs_squadron` (6 ships + Tactical Arcs ON) renders *slower* than `heavy_fleet_barrage` (14 ships, Tactical Arcs OFF) — making Tactical Arcs (`render_tactical.js`) and Asteroid drawing (`render_world.js`) top data-backed candidates for any future render optimization pass.

---

## Experiments That Did NOT Help (Do Not Retry)

*(Record failed or noise-level optimization attempts here with date, hypothesis, measured A/B delta, and why it was reverted.)*
