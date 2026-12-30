# BITTER ORBIT — Rolling Project Status

> **Keep this short (last ~10 items).** Update on significant changes and drop old completed items once shipped so fresh sessions get immediate situational awareness without token bloat.

**Current Build:** `v0.19.55` (`js/data/version.js`)

## Recently Completed
- `v0.19.55` — SFB SSD system-damage HUD, mount pips, bridge alerts & breaker SFX (`e55f662`).
- `v0.19.54` — Gate all slewing turrets on alignment, park out-of-arc turrets & fix MMB arc HUD (`4d220db`).
- `v0.19.53` — Full Core-15 weapon ID, preset ID, faction (`farline`), and baseline label standardization (`8075ad4`, `752f3f4`, `18b12d2`, `d4099bb`, `b5e0cfd`).
- `v0.19.52` — Option C `1:2:3` range ladder, `SHIP_MOVEMENT_PROFILES`, Flak PD/visual fix (`ce697c5`).
- Workflow Upgrade Phase 1 — Added lean `AGENTS.md` + `CLAUDE.md` handover, `docs/DECISIONS.md`, `docs/TRAPS_AND_LESSONS.md`, `docs/STATUS.md`, and `docs/routines/`.
- Workflow Upgrade Phase 2 — Added `\` (`Backslash`) in-game visual bug capture overlay (`js/ui/bug_capture.js` + `css/bug_capture.css`), `HB.Telemetry.writeBugTicketToFolder`, Pause menu `BUG SNAP [\]` button, `tools/triage_bugs.js` (`npm run bugs`), and Stage 6 Chromium smoke test coverage.
- Workflow Upgrade Phase 3 — Added `docs/ART_DIRECTION.md`, Range Finder `LIVE VFX` live-fire sandbox tab (`js/ui/vfx_lab.js`, `?vfxlab=1`), and automated Playwright contact-sheet & pixel-diff audit (`tools/visual_audit.py`, `npm run visual-audit`).
- Workflow Upgrade Phase 4 — Added zero-GC `HB.PerfMonitor` (`js/engine/perf_monitor.js`), optional `Game.start()` timing hook, `tools/perf_benchmark.py` (`npm run perf:quick`, `npm run perf`, `--headed`, `--ab`), and `docs/PERF_LOG.md`.
- Workflow Upgrade Phase 5 — Added ratcheted `tools/structural_guard.js` + `tools/structural_limits.json` (`npm run guard`), wired into `tools/run_tests.js` (`Check 2c`) with strict final-verdict verification across all subprocess checks and CI version checks.

## Upcoming / Planned (Do Not Start Without Owner Go-Ahead)
- Canvas 2D rendering optimization pass (Phase 4 baseline flagged Tactical Arcs + Asteroids rendering as ~80–87% of multi-ship frame time).
- AI Modularity Refactor (`docs/AI_MODULARITY_PLAN.md`) — 4-layer modular AI migration to eliminate remaining ladder inversions and exploit-bot gaps.

## Waiting on Owner / Open Questions
- All 5 AI GameDev workflow upgrade phases are complete. Ready for next game/engineering priority.
