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
- **2027-01-02 · DECIDED: Universal 4-Color Tactical Job Law (Color = Defense Layer Attacked; Shape = Delivery/Faction Style).**
  Across all factions, weapon color indicates combat job so defenders read threats in 0.2s (documented in `docs/ART_DIRECTION.md` §2): **Ice-Cyan (`#5ce1ff`)** = Good All-Around (`1.0×` shields / `1.0×` hull); **Viridian Emerald (`#4ade80`)** = Anti-Shield (`1.3×–1.5×` shields or shield collapse, including `shield_disruptor` and `plasma_jet`); **Molten Amber / Orange-Red (`#fb923c` → `#ff5a26`)** = Anti-Armor / Anti-Hull (cracks `AR` steel & bare hull, including `focus_beam` and `channeled_laser`); **Electric Violet (`#a855f7`)** = Subsystem Fry (`≤ 0.20×` shields, `2.4×` disable, warships only). Refines the earlier "Cool = Energy, Warm = Kinetic" rule.
- **2027-01-02 · DECIDED: Three-Faction Warfare Doctrines & Bellar Treaty Energy Arsenal (Fighter → Frigate).**
  The three playable navies split into distinct warfare schools: **Bellar Treaty** = Tech-Forward Energy; **Meridian Concord** = Missiles & Rockets (existing `autocannon` + `interceptor_missiles` + `assault_rockets` stay untouched as baseline); **Farline** = Spacing-Guild Area Denial (sophisticated interstellar shipping syndicate — *not* scrappers; all `"Scrapper"` fighter names renamed to `"Farline"`). Fighters carry **1 faction LMB + 2 faction RMB choices** (1 Anti-Fighter + 1 Anti-Ship) to keep balance tractable.
  - **Treaty Fighter (`Kestrel`)**: LMB `pulse_repeater` (**A2 Uniform Laser Rods**, rigid non-tapered alternating L/R wingtip bars, `400m`); AF RMB `pulse_lance` (`800m`, `0.25s` lock-in optical glint → 3 instant cyan snaps, `piercesMissiles: false`); AS RMB `focus_beam` (Option C — `400m`, `1.8s` continuous ramping Molten Orange-Red thermal cutter, `beamArmorDMin: 14 → 38`, `slicesMissiles: false`).
  - **Treaty Bomber (`Harrier`)**: `pulse_repeater` nose + `plasma_jet` (`1600m`, `requiredMountTag: 'strike_bay'`, Emerald) / `ion_cannon` (Violet).
  - **Treaty Corvette (`Vanguard`)**: `2× pulse_repeater` (LMB) + `2× pulse_lance` / `focus_beam` (RMB).
  - **Treaty Frigate (`Aegis`)**: `plasma_cannon` / `particle_lance` (`1600m`, `piercesMissiles: false`) (LMB); Emerald `shield_disruptor` (`1600m`, `excludedMountTag: 'strike_bay'`) / `ion_cannon` (RMB); `plasma_battery` / `channeled_laser` (`Cutting Laser`, `1000m`, Molten Orange-Red, `slicesMissiles: true`) (MMB).
  - **Weapon/Preset Gating**: Faction-gated across Fighter, Bomber, Corvette, Frigate, and MMB Secondary Bank unless `MIX ALL FACTIONS` is checked (`HB.Factions.filterPresetIdsForFaction`).
  - **VFX Reference Bank**: 13 explored sci-fi beam/energy animation archetypes + A2 Uniform Laser Rods are cataloged in `WEAPONS_SPEC.md` §4 for future beam weapons.
- **2027-01-02 · DECIDED: Every production release/version must carry a version number and the major change introduced.**
  Whenever shipping to production, bump `js/data/version.js` (`semver`, `label`, human-readable `summary`, and `tag`) so `#global-version-stamp` on title screens and `#pause-version-tag` display `vX.Y.Z · <major change>`, record it in `docs/STATUS.md`, sync `WEAPONS_SPEC.md`, and lead the commit message with `vX.Y.Z: <major change introduced>`.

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
- **2027-01-02 · REJECTED: Framing Farline as "scrappers" or naming their hulls "Scrapper".**
  *Why:* Farline is a sophisticated interstellar shipping syndicate (Dune Spacing-Guild energy), not junkyard scavengers. Keep `"Farline"` naming consistent across hulls, presets, and narrative (the `scrapyard` sector terrain ID is unrelated cover geometry).
- **2027-01-02 · REJECTED: Plasma Orb (`energy_orb`) as Treaty Fighter anti-ship RMB.**
  *Why:* Feels too much like a capital/bomber weapon rather than a nimble fighter anti-ship tool; replaced by `focus_beam` (Option C thermal cutting laser).
- **2027-01-02 · REJECTED: Tapered cyan ribbons, Phase Wave Pulses, or Strobe Micro-Beam for Treaty LMB (`pulse_repeater`).**
  *Why:* Either looked like a blue-tinted autocannon or lost readability; owner selected **A2 Uniform Laser Rods** and archived the other 13 styles in `WEAPONS_SPEC.md` §4 for future weapons.
- **2027-01-02 · REJECTED: Missile-slicing on Fighter `pulse_lance` or Frigate LMB `particle_lance`.**
  *Why:* Fighters attack ships with `pulse_lance`, not intercept missiles; beam missile-slicing is reserved for warship MMB `channeled_laser` (`Cutting Laser`).
