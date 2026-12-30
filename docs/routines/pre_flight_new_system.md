# Routine: Pre-Flight "Gold Standard" Gate (Before Any New System)

Run this 2-minute gate **before writing code** for any new subsystem (e.g., new weapon behavior, HUD overlay, AI layer, campaign mechanic, audio system, save format, or dev tool).

## 1. Check Memory First
- [ ] Read `docs/DECISIONS.md` — confirm the proposed system or approach has **not** already been rejected or constrained.
- [ ] Read `docs/TRAPS_AND_LESSONS.md` — check for known pitfalls in that area.
- [ ] Check if existing repo infrastructure already solves part of it (e.g., `HB.Telemetry` folder link, `HB.RNG`, `HB.Storage`, `tools/lib/headless.js`, `tools/pylib/harness.py`).

## 2. Check the "Gold Standard" Pattern
- [ ] How do well-engineered 2D tactical games / Canvas engines solve this cleanly?
- [ ] Prefer **data-driven tables** (`js/data/*.js`) and **small focused modules** (`js/ui/`, `js/render/`, `js/combat/`, `js/ai/`, `js/modes/`) over bolting code onto existing >3,000-line files.
- [ ] Confirm zero-bundler, strict-CSP compliance (no `eval`, no `new Function`, no inline HTML handlers, no unseeded `Math.random()` in simulation).

## 3. Define Scope & Exit Criteria
- [ ] **In scope:** Exact files to create/touch and player-visible behavior.
- [ ] **Out of scope:** Explicitly name adjacent things you will *not* touch or redesign.
- [ ] **Owner decisions:** Surface any taste, UX, hotkey, or balance choices in one concise message before coding.
- [ ] **Proof of work:** Name the exact test, smoke stage, benchmark, or visual artifact that will prove the change works (and fails without the fix, for bugfixes).
