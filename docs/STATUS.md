# BITTER ORBIT — Rolling Project Status

> **Keep this short (last ~10 items).** Update on significant changes and drop old completed items once shipped so fresh sessions get immediate situational awareness without token bloat.

**Current Build:** `v0.19.59` (`js/data/version.js`)

## Recently Completed
- Pre-Battle UX Overhaul (Playtest + Skirmish First) — Redesigned Front Door into equal PLAYTEST + SKIRMISH hero cards (`index.html`, `css/prebattle.css`), built a shared visual 6-ship horizontal strip (`js/ui/hud_hangar.js`), rebuilt Playtest Bay and Skirmish Hangar for zero-scroll `1280×720` fit with inline Loadout Presets, accurate live ship stats, tight side-by-side Ally/Enemy steppers, direct Refit Launch button, and fixed topbar/schematic overlaps.
- Canvas 2D Asteroids & Tactical Arcs Optimization (`ef69782`, pushed to `origin/main`) — Per-asteroid unrotated shaded-sprite cache with 4/frame re-bake budget (`js/render/render_world.js`) + glyph-stable scaled tactical pills, text-width cache, and batched tick strokes (`js/render/render_tactical.js`). Cut `frigate_vs_squadron` Render Avg `31.63 → 3.16 ms` (-90%) and eliminated all 35 `>33ms` hitches across benchmark scenarios with 0.09% mean pixel diff.
- Workflow Upgrades Phases 1–5 (`d16b670`, pushed to `origin/main`) — Lean `AGENTS.md`/`CLAUDE.md` handover + `docs/` routing, `\` visual bug capture (`js/ui/bug_capture.js`, `npm run bugs`), Range Finder `LIVE VFX` lab (`js/ui/vfx_lab.js`) + `npm run visual-audit`, `HB.PerfMonitor` + `tools/perf_benchmark.py` (`npm run perf`), and ratcheted `tools/structural_guard.js` (`npm run guard`).
- `v0.19.59` — Lift Short range +25% (`1.25:2:4`) & vertical-axis `1.0x` fit zoom (`f3eeaec`).
- `v0.19.58` — Add `×2`/`×3` quadrant gun-count badges & overlap rails to combat & refit firing arcs (`c6b2597`).
- `v0.19.57` — Geometric `1:2:4` range ladder & 80% auto-fit default zoom (`a218b5c`).
- `v0.19.56` — 4x high-visibility Bottom-Left Player SSD & enlarged Enemy SSD paper-doll (`59a7cf0`).

## Upcoming / Planned (Do Not Start Without Owner Go-Ahead)
- AI Modularity Refactor (`docs/AI_MODULARITY_PLAN.md`) — 4-layer modular AI migration to eliminate remaining ladder inversions and exploit-bot gaps.
- Optional real-GPU (`--headed`) local perf baseline pass on owner's Mac/PC and next-tier `_drawShip` / sim-tick profiling if needed.

## Waiting on Owner / Open Questions
- Live human playtest feedback on the new Front Door, Playtest Bay, and Skirmish Hangar UX.
