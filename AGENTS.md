# BITTER ORBIT (hullbreaker) — Agent Handover & Routing Index

> Keep this file **under 200 lines**. Read this file first every session; read the linked subsystem docs **only** when your task touches them.
> **Precedence rule:** If anything here contradicts what the project owner tells you now, the owner wins — and update this file or `docs/DECISIONS.md` when a rule changes.

## 1. What the Game Is
**BITTER ORBIT** is a 2D tactical arcade warship combat game set in the Aravel System (dogfights, squadron raids, convoy escorts, dynamic campaign).
- **Stack:** Vanilla HTML5 Canvas 2D, Vanilla CSS, Vanilla JS — **zero bundler, zero runtime npm dependencies**, classic ordered `<script src="...">` tags in `index.html`, works over both `file://` and HTTP, compiles to a strict-CSP standalone HTML bundle (`tools/build_standalone.js`).
- **Namespace:** Everything attaches to `window.Hullbreaker` (`HB`).
- **Current version:** See `js/data/version.js` (canonical semver & build tag).

## 2. Role Split & Communication
- **Owner decides:** Game design, combat feel, visual taste, ship/weapon roles, lore, difficulty philosophy, and what goes in or stays out.
- **Agent owns:** Engineering, architecture, deterministic simulation, tests, tooling, and **proving its own work**.
- **Ask before changing design.** Do the obvious engineering yourself; ask when a tradeoff affects feel, balance philosophy, visuals, or scope.
- **Report plainly:** Lead with what changed in the game (player-visible behavior), which checks ran and their results, and anything you could not check. Never claim "done" without evidence.

## 3. Hard Rules (Never Violate)
1. **Never push, publish, or force-reset** unless explicitly asked. Commit locally only when requested; stage files by name (never blind `git add -A`).
2. **Strict CSP & zero bundler:** No `eval()`, no `new Function()`, no inline `onclick=` handlers, no ES module syntax inside browser `js/` scripts.
3. **Cache-buster sync:** Whenever any `js/*.js` or `css/*.css` referenced by `index.html` is modified, run `npm run bump-versions` and verify `npm run check-versions`.
4. **Determinism in simulation:** Gameplay randomness (`js/game/`, `js/combat/`, `js/ai/`, `js/modes/`, `js/engine/physics.js`) must go through `HB.RNG.sim*`, never raw `Math.random()`. Visual/VFX randomness uses `HB.RNG.vfx*` or render-only randomness.
5. **Never weaken or delete a failing test** to make a suite pass. If an unrelated test fails, stop and report it.
6. **Single source of truth:** Never duplicate gameplay step logic in test harnesses or tools; call the engine's real update/resolver paths. Keep tuning numbers in `js/data/*.js`, not hardcoded across logic files.
7. **Deepen before adding:** Do not implement unrequested systems or "while I'm here" fixes. Put new suggestions in `docs/STATUS.md` or ask first.
8. **Permissive licenses only** for any third-party assets/code (CC0, CC-BY with credit, MIT, BSD, Apache, zlib, OFL). Verify each file's own license, not just a website summary.
9. **Only the owner creates permanent design rules.** Log a new entry in `docs/DECISIONS.md` when the owner confirms a ruling.

## 4. Exact Run, Build & Verification Commands
- **Fast automated test suite** (syntax, CSS, DOM IDs, weapons spec, headless tests):
  `npm run test:fast`
- **Full automated test suite** (adds strict-CSP standalone bundle + Chromium Canvas 2D smoke test):
  `npm test`
- **Browser smoke test only** (strict — fails if Playwright missing):
  `npm run test:browser`
- **ESLint bug-catcher rules:**
  `npm run lint`
- **Python tool syntax check:**
  `PYTHONDONTWRITEBYTECODE=1 python3 -m py_compile tools/*.py tools/pylib/*.py`
- **Weapons spec verification:**
  `npm run spec`
- **Cache-buster check / auto-bump:**
  `npm run check-versions` / `npm run bump-versions`
- **Balance check** (quick / full):
  `npm run balance:quick` / `npm run balance`
- **Structural & anti-regression guards** (file/function ratchets, determinism, CSP, doc links):
  `npm run guard`
- **Real-browser frame-time & worst-frame A/B profiler:**
  `npm run perf:quick` / `npm run perf` (`--headed`, `--ab <baseline.html>`)
- **Automated visual contact-sheet & before/after pixel-diff audit:**
  `npm run visual-audit` (`--out <dir>`, `--compare <baseline_dir>`, `--all-weapons`)
- **Playtest feedback & captured bug triage:**
  `node tools/analyze_playtest_feedback.js` / `npm run bugs`
- **Standalone HTML build:**
  `npm run build`

### Which checks to run per change
- **Docs only:** Verify links & markdown formatting (`npm run guard`).
- **JS / CSS / HTML edit:** `npm run bump-versions` → `npm run lint` → `npm run test:fast` (plus `npm test` for any UI/render/boot/script-order edit).
- **Render / VFX / CSS visual edit:** Add `npm run visual-audit -- --compare <baseline_dir>` and inspect the generated sheets.
- **Weapons / Ships / AI / Physics edit:** Add `npm run spec` + `npm run balance:quick` (or full `npm run balance` for balance passes).

## 5. Routing Menu (Read Only What Your Task Touches)
| Doc | Read when touching... |
|---|---|
| `docs/STATUS.md` | Starting any session (recent changes, open threads, pending playtests) |
| `docs/DECISIONS.md` | Before proposing design/UX/architecture changes (includes **Rejected Ideas**) |
| `docs/TRAPS_AND_LESSONS.md` | Debugging, refactoring, or adding new tests/guards |
| `docs/ART_DIRECTION.md` | Modifying hulls, weapon VFX, shaders/renderers, HUD, or CSS styling |
| `docs/PERF_LOG.md` | Optimizing frame times, rendering, or simulation performance |
| `docs/routines/pre_flight_new_system.md` | Designing or building any new major system ("Gold Standard" gate) |
| `docs/routines/finish_change.md` | Wrapping up a feature, bugfix, or version bump |
| `DESIGN.md` | Core pillars, combat rules (`1.5x / 0.75x`), ship ladder, game modes |
| `PLAN.md` | Current roadmap milestones and phase priorities |
| `WEAPONS_SPEC.md` & `WEAPON_VAULT.md` | Weapon roles, ranges, damage laws, retired/vaulted concepts |
| `WEAPON_BALANCE_TESTS.md` | Balance invariants, parity targets, exploit-bot gates |
| `MOBILE_PLAN.md` | Touch controls, mobile HUD, mobile perf mode |
| `docs/RADAR_AND_SENSORS.md` | Radar, Signal Points, terrain visual LOS, cloak, scouting, or `HI ENGINES` shields |
| `docs/AI_MODULARITY_PLAN.md` | Combat AI architecture, skill ladders, fleet coordination |

## 6. Codebase Map (Key Entry Points)
- `index.html` — Ordered classic script & stylesheet manifest (also parsed by `tools/lib/headless.js` and `tools/build_standalone.js`).
- `js/data/` — Tuning registries (`weapons.js`, `ships.js`, `subsystems.js`, `factions.js`, `campaign.js`, `palette.js`, `version.js`).
- `js/engine/` — Core math, seeded `rng.js`, `perf_monitor.js`, `storage.js`, `physics.js`, `camera.js`, `targeting.js`, `audio*.js`, `touch_controls.js`.
- `js/combat/` — `weapon_battery.js`, `weapon_behaviors.js`, `hit_resolver.js`.
- `js/ai/` & `js/game/ai.js`, `js/game/neural_pilot.js` — Ship AI & warship behaviors.
- `js/game/` — `game.js` (main loop & fixed-step sim), `ship.js`, `projectile.js`, `particles.js`, `renderer.js`, `hud.js`, `campaign.js`, `telemetry.js`, `playtest.js`.
- `js/render/` — Split Canvas 2D renderers (`render_world.js`, `render_hulls.js`, `render_weapons.js`, `render_damage.js`, `render_tactical.js`).
- `js/ui/` — Overlays & tools (`fault_banner.js`, `hud_picker.js`, `hud_campaign.js`, `hud_telemetry.js`, `range_finder.js`, `vfx_lab.js`, `bug_capture.js`).
- `js/modes/` — Mission directors, campaign events, diplomacy/targeting.
- `tools/` — Automated tests, structural guards, visual audit, perf profiler, balance sims, standalone bundler, version bumper, playtest/bug triage scripts.
