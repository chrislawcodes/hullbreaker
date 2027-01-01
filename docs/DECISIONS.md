# BITTER ORBIT — Decisions & Rejected Ideas Log

> **Purpose:** Preserve settled design, UX, and architectural rulings — especially **rejected ideas** — so fresh sessions do not re-propose them or silently drift away from the owner's vision.
> **Rule:** Only add or revise an entry when the project owner explicitly decides or confirms it. Include the date and *why*.

---

## Decided (Do Not Reopen Without Owner Approval)

- **2026-12-30 · DECIDED: Zero-bundler, strict-CSP classic-script architecture.**
  All browser code runs as ordered `<script src="...">` tags in `index.html` under `window.Hullbreaker` (`HB`) and compiles into a single self-contained HTML file via `tools/build_standalone.js` with zero `eval()`/`new Function()` and zero runtime npm dependencies. Keeps offline/local `file://` testing and portable sharing effortless.
- **2026-12-30 · DECIDED: Strict `1.5x / 0.75x` Shield vs. Hull damage law.**
  Energy weapons deal `1.5x` to Shields and `0.75x` to Hull; Kinetic & Explosive weapons deal `0.75x` to Shields and `1.5x` to Hull. Visual color coding matches: cool tones (cyan/blue/violet) = Energy; warm tones (amber/orange/white-hot) = Kinetic/Explosive.
- **2026-12-30 · DECIDED: Real force-based momentum (`F = m * a`) and deliberate, readable pacing.**
  Ships carry real drift and angular inertia; larger hull classes feel noticeably heavier. Projectiles stay readable so players react by angling shields, boosting, or intercepting — never twitchy bullet-hell speed.
- **2026-12-30 · DECIDED: Tier 1 Fighters use fixed forward hardpoints only.**
  Rotating turrets, broadside arcs, and long-range specialist weapons unlock on heavier hulls (Corvette, Frigate, Destroyer, Cruiser) so each class has a distinct piloting feel.
- **2026-12-30 · DECIDED: Unified Reactor Energy bar.**
  Weapons, active Front Shield (`Q`), and Thruster Boost (`Shift`) share one energy pool to force constant tactical tradeoffs between offense, defense, and mobility.
- **2026-12-30 · DECIDED: `F9` = Playtest Suite / Questionnaire; `\` (`Backslash`) = In-Game Visual Bug Capture.**
  Keep these hotkeys separate so live playtest sessions can also file instant annotated bug tickets without clobbering the playtest modal.
- **2026-12-30 · DECIDED: Option C `1:2:3` weapon range ladder & class-specific `SHIP_MOVEMENT_PROFILES`.**
  Range scaling and movement profiles are standardized across the Core-15 roster (`v0.19.52`–`v0.19.53`). Do not re-introduce ad-hoc per-weapon range exceptions outside `js/data/weapons.js`.
- **2026-12-30 · DECIDED: Playtest + Skirmish-first Pre-Battle UX (`1280×720` zero-scroll).**
  Front Door leads with two equal hero cards (`PLAYTEST` and `SKIRMISH`), with Flight Warm-Up / Controls / Range Finder / Campaign (WIP) as compact links below. Skirmish uses a single zero-scroll Hangar with a visual 6-ship strip on top, Your Ship + live stats + inline Loadout Presets on the left (Hardpoints 1 click away), and tight always-visible side-by-side Allied Escorts & Hostile Ships steppers on the right.
- **2026-12-31 · DECIDED: Unified Signal-Points Radar, Terrain Visual LOS, Two-Tier Detection, and `HI ENGINES` Shield Drop (`docs/RADAR_AND_SENSORS.md`).**
  Same radar/sensor rules everywhere (Skirmish, Playtest, Campaign). Radar visibility uses composable Signal Points (hull + velocity Doppler + hull-scaled thrust/afterburners + shields + weapon fire − uniform asteroid cover) with two detection tiers (`FAINT ?` "something's out there" → `TRACKED` full lock), shared via allied datalink. Visual sight on screen is separate: strictly player terrain LOS + Optical Sight Range (so players cannot zoom out to visually spot hidden ships), with in-world radar markers behind cover and zero VFX leakage from hidden ships. All asteroids are treated identically for radar blocking. Warship `[Q]` keeps 3 states with `HI ENGINES` dropping shields completely (`+0` shield signal).
- **2027-01-01 · DECIDED: Fail loudly — uncaught runtime errors show an on-screen `SYSTEM FAULT` banner.**
  Always-loaded modules are called directly (no silent `typeof … === 'function'` fallbacks), so a broken module throws. Any uncaught `error` / `unhandledrejection` reveals `#fault-banner` (`js/ui/fault_banner.js`, loaded right after `version.js`) with the first error, its location and a short stack, a `+N more` follow-up count, and `RELOAD` / `REPORT BUG` / `DISMISS`. A frozen game must never look like a silent stall. Do not swallow errors or reintroduce silent fallback guards to hide them.

---

## Rejected Ideas (Do Not Re-Propose)

- **2026-12-30 · REJECTED: Arbitrary Flank / Rear damage multipliers.**
  *Why:* Angles must matter naturally through directional Front Shield arcs, directional armor, and weapon firing arcs — not hidden rear-damage bonus math (`DESIGN.md`).
- **2026-12-30 · REJECTED: Shield overload lockout timer.**
  *Why:* When a hit drains reactor energy to `0`, `Q`-Shield drops cleanly and can re-engage as soon as reactor energy regens past minimum. Lockout timers felt punishing and redundant with the shared reactor pool (`DESIGN.md`).
- **2026-12-30 · REJECTED: Adding a JS bundler (Webpack / Vite / Rollup) or heavy UI framework.**
  *Why:* Breaks zero-dependency `file://` workflow and strict-CSP standalone HTML bundling.
- **2026-12-30 · REJECTED: Auto-committing full-resolution PNG screenshots or personal `playtest_logs/` into Git.**
  *Why:* Bloats repository history rapidly. Bug captures use compact JPEGs in the gitignored linked `logs/` folder (`playtest_logs/`), and automated visual audits write to gitignored `.artifacts/`.
- **2026-12-30 · REJECTED: Unprompted feature additions ("while I'm here" mechanics).**
  *Why:* Adding systems is cheap with AI, which creates shallow bloat. Deepen existing mechanics first; log speculative ideas in `docs/STATUS.md` instead of building them unasked.
- **2026-12-31 · REJECTED: Ordnance on radar, per-asteroid-size radar blocking tiers, a 4th warship `[Q]` shield-off state, and zoom-out visual spotting.**
  *Why:* Ordnance clutters the scope; all asteroids must block radar identically for readability; `HI ENGINES` already serves as the shields-down state; zooming out must never bypass scouting (`docs/RADAR_AND_SENSORS.md`).
