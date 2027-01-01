# BITTER ORBIT — Traps & Lessons Log

> **3-Strike Escalation Ladder:**
> 1. **1st time** a bug or trap bites us → fix it cleanly.
> 2. **2nd time** (or any expensive root-cause lesson) → add a 2-line entry here.
> 3. **3rd time** (or any mechanical invariant) → lock it permanently with an automated check in `tools/run_tests.js` or `tools/structural_guard.js`.

---

## Build, CSP & Asset Loading Traps
- **Stale browser cache after JS/CSS edits.**
  *Lesson:* Always run `npm run bump-versions` (and verify `npm run check-versions`) after editing any script or stylesheet loaded by `index.html`.
- **Standalone bundle strict-CSP failures (`tools/build_standalone.js`).**
  *Lesson:* The bundler runs the inlined game in a Node VM where `eval` and `Function` throw `EvalError`. Never use `eval`, `new Function`, or inline HTML event handlers (`onclick=...`).
- **Script load-order coupling in `index.html`.**
  *Lesson:* Both `tools/lib/headless.js` and `tools/build_standalone.js` parse `<script src="...">` tags directly from `index.html` in order. Any new browser module must be added to `index.html` at the right dependency position (before `js/main.js`) with `?v=1`.
- **Neural weights length invariant (`tools/build_standalone.js`).**
  *Lesson:* `build_standalone.js` asserts `Object.keys(HB.Data.NEURAL_PILOT_WEIGHTS).length === 20` and verifies ACE skirmish sets `enemyAI.isNeural === true`. Do not silently rename or drop entries in `js/data/neural_weights.js` without updating the contract.

## Simulation, AI & Determinism Traps
- **Scattered AI skill-threshold `if` branches caused 8 Elo inversions across 10-level ladders.**
  *Lesson:* Adding discrete tactical toggles at arbitrary `skill >= 0.xx` thresholds makes mid-tier bots perform worse than lower tiers. Keep tactical routines monotonic and document any AI refactor against `docs/AI_MODULARITY_PLAN.md`.
- **Exploitable steering (reverse-backpedal & max-range kiting) from sequential `lerpAngle` overrides.**
  *Lesson:* Always verify AI movement/combat edits against the exploit-bot suite (`npm run balance:quick` / `npm run balance`), not just unit tests.
- **Unseeded `Math.random()` in gameplay simulation breaks replayability and makes balance tests flaky.**
  *Lesson:* All gameplay rolls must use `HB.RNG.sim*`. Reserve `HB.RNG.vfx*` / unseeded randomness strictly for non-gameplay rendering and particles.
- **Mocking outcomes in tests hides real downstream side effects.**
  *Lesson:* Play out real engine ticks through `tools/lib/headless.js` rather than directly mutating HP/flags to fake a combat result.

- **Fail-silent `typeof` guards around always-loaded modules hid real bugs.**
  *Lesson:* If a module is always loaded earlier in `index.html` (and by every subset loader that includes the caller), call it directly (`HB.Storage.removeItem(key)`), never `typeof HB.X.fn === 'function' ? … : fallback`. A guard around a misspelled or missing method (`HB.Storage.remove`) silently runs the fallback forever. Keep a guard only where a real loader legitimately omits the module (e.g. `tools/verify_weapons_spec.js` loads no sensors).
- **`assert.deepStrictEqual` fails on identical-looking engine values.**
  *Lesson:* Headless engine objects/arrays are created inside a separate `vm` context, so their prototypes differ from the test realm's. Compare via a JSON round-trip (`deepEq` in `tools/run_tests.js` / `tools/test_combat_resolution.js`) or compare object references/labels, never raw `deepStrictEqual` on engine output.

## UI, Input & Verification Traps
- **Modal overlays leaking keyboard events to `window`'s `keydown` listener in `js/game/game.js`.**
  *Lesson:* Any full-screen overlay modal (Playtest, Range Finder, Bug Capture) must intercept `Escape` and combat hotkeys in capture phase (or check modal-open state) so typing or dismissing an overlay never triggers Pause (`Esc`), Tactical Pause (`P`), or Mute (`M`/`N`).
- **Passing exit code `0` on silent early failure.**
  *Lesson:* Always check the explicit summary/verdict output (`PASS`, `BROWSER_SMOKE_OK`, `0 errors`) — never assume exit code `0` alone means every stage ran.
- **Regex-based function measurement missed arrow callbacks and miscounted braces inside strings/templates/regex literals.**
  *Lesson:* `tools/structural_guard.js` measures with the token-based `tools/lib/js_scan.js`. Anonymous callbacks get keys like `file::owner>anon#N` (ordinal within the nearest named function) and are measured inclusively, so a long callback inside a long function is capped separately. `--update-ratchet` only tightens/prunes — new oversized files/functions or duplicate functions must be fixed or added to `tools/structural_limits.json` explicitly in a reviewed change. Copy a helper ≥6 lines into a second file and the guard fails with `[DupFunc]`: move it to its owning module instead.
- **Large monolithic files slow agents down and increase accidental regressions.**
  *Lesson:* Avoid adding new subsystems into already-large files (`hud.js`, `game.js`, `ship.js`, `renderer.js`, `particles.js`, `playtest.js`). Extract new features into focused modules under `js/ui/`, `js/render/`, `js/combat/`, `js/ai/`, or `js/modes/`.
