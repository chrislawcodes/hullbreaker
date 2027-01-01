# BITTER ORBIT — Rolling Project Status

> **Keep this short (last ~10 items).** Update on significant changes and drop old completed items once shipped so fresh sessions get immediate situational awareness without token bloat.

**Current Build:** `v0.19.69` (`js/data/version.js`)

## Recently Completed
- Fail-Loud Guards, Tools Dedup, Combat Tests & Shared Warship Painter (engineering only, no intended gameplay/visual change):
  1. Removed 93 dead `typeof HB.X.fn === 'function' ? … : fallback` / `g._updateX && g._updateX()` guards on always-loaded modules so a broken load order now fails loudly instead of silently running stale fallbacks (16 guards kept where a subset loader legitimately omits the module). Fixes a real silent bug: Playtest "clear saved progress" called a non-existent `HB.Storage.remove` and wrote `'null'`; it now calls `HB.Storage.removeItem`.
  2. Tools dedup: `createBatchSimGame` + `makeMockClassList` in `tools/lib/headless.js` (replacing 4 copied engine factories), `tools/lib/fs_walk.js` for the 3 JSON log walkers. 0 exact duplicate functions remain in `tools/`.
  3. New `tools/test_combat_resolution.js` (Check 5b, 11 checks): ray occlusion/pierce/diplomacy, splash selection + falloff, interceptable accounting, shield → armor → hull layering, quad-burn DoT. Coverage (fast suite): `hit_resolver` 12.6% → 45.6%, `ship_damage` 62% → 69%. `weapon_battery` still 43% (next gap).
  4. `render_hulls.js`: Corvette + Frigate painters now share `_drawOvaWarshipSprite` / `_drawProceduralMainPlumes` driven by a `WARSHIP_PAINT` spec table; proven identical by a 140-case canvas draw-call A/B (51,628 calls) + visual audit within noise.
- Token-Accurate Structural Guard + Duplicate-Code Ratchet (engineering only, no gameplay change): `tools/lib/js_scan.js` (dependency-free tokenizer + function extractor, 100% parity with espree on all `js/` brace-bodied functions) now drives `tools/structural_guard.js`. New check 6 fails on any exact duplicate function ≥6 lines (allowlist empty) and on logic copy-paste coverage above `duplicates.logicClonePctMax` (15.7%). `--update-ratchet` is tighten-only (never grandfathers new oversized code). Consolidated 6 duplicate groups into single owners (`HB.Data.matchPresetId`, `Gunnery.computeExactLead`/`findMineSlotIndex`, `Sensors.isCapitalTarget`, `HB.Math.round1/round2`, `HB.Text.escapeHtml`, `Game._pickEnemyAiDifficulty`) and 7 diverged hull-draw-size fallbacks into `HB.Sprites.getHullDrawSize`. Regression tests: `tools/test_js_scan.js` (Check 2d).
- `v0.19.69` — Signal-Points Radar, Terrain Visual LOS, Two-Tier Detection & `HI ENGINES` Shield Drop (`docs/RADAR_AND_SENSORS.md`, `js/data/sensors.js`, `js/engine/radar_sensors.js`, `js/render/render_radar.js`): unified Signal Points detection (hull + velocity Doppler + thrust/boost + shields + weapon fire − uniform `-35 pt` asteroid cover), `DARK`/`FAINT ?`/`TRACKED` two-tier contacts, separate player terrain visual LOS + Optical Sight Range (blocks zoom-out spotting), suppressed hidden-ship spark/smoke/plume VFX leaks, in-world behind-cover radar markers, always-on combat radar with live range & detected-only contact counts, and `[Q]` `HI ENGINES` dropping warship shields.
- Post-Refactor Cleanup, Modular Splits, Vaulted Weapon Quarantine & Slice 4B/5B (`BomberBrain`):
  1. Standardization leftovers fixed (`clonePresetMounts` legacy preset resolution in `js/game/sim_harness.js`, canonical fallback IDs in `tools/balance/balance_v3_suite.js` & `tools/build_standalone.js`).
  2. Single-source-of-truth registries (`HB.Data.buildEnemyPresetDropdownOptions` & `getFighterEnemyBuildPreset` in `js/data/ships.js` replacing duplicated tables in `hud.js`/`game.js`; canonical `HB.Data.AI_PREFERRED_WEAPON_RANGE` in `js/data/weapons.js` feeding `js/ai/gunnery.js`).
  3. Oversized file & mega-function splits: extracted `js/game/effects_breakup.js`, `js/combat/ship_damage.js`, `js/ui/hud_weapons.js`, and `css/playtest.css`; decomposed `1,608`-line `drawShipBlueprintCanvas` in `js/game/hud_blueprint.js` into 10 `<290`-line helpers (cutting `tools/structural_limits.json` oversized-file exemptions in half: `10 → 5`).
  4. Vaulted weapon quarantine: moved 29 non-Core-15 weapon renderers/behaviors losslessly into `js/render/render_weapons_vault.js` and `js/combat/weapon_behaviors_vault.js` (dropping `render_weapons.js` to `2,228` lines and `weapon_behaviors.js` to `634` lines).
  5. AI Modularity Slice 4B/5B (Strike Package): implemented pure Layer 2 `js/ai/brains/bomber_brain.js` + `FleetDirector._updateBomberStrikeSync` (`STRIKE_STAGE -> STRIKE_GO` pincer waves) and routed Bombers through `ShipAIController`.
- MMB Firing Arc Readiness Fix (`17b1a7a`) — Fixed MMB firing arc readiness & low-cap feedback for uncharged and cadence-gated secondary weapons (`weapon_battery.js`, `render_tactical.js`, `hud_sfb_rail.js`, `hud_weapons.js`).
- Pre-Battle UX Overhaul (`7d11309`) — Redesigned Front Door into equal PLAYTEST + SKIRMISH hero cards (`index.html`, `css/prebattle.css`), built a shared visual 6-ship horizontal strip (`js/ui/hud_hangar.js`), rebuilt Playtest Bay and Skirmish Hangar for zero-scroll `1280×720` fit with inline Loadout Presets and accurate live ship stats.
- `v0.19.61` — Unified Right-Edge SFB Blueprint HUD (`js/ui/hud_sfb_rail.js`), Modular AI Phases 1–3 + Fighter CAP (`Slice 4A/5A`), & `[3] FOCUS` Fleet Order (`d3c0828`).
- Canvas 2D Asteroids & Tactical Arcs Optimization (`ef69782`) — Cut `frigate_vs_squadron` Render Avg `31.63 → 3.16 ms` (-90%) and eliminated all 35 `>33ms` hitches.
- Workflow Upgrades Phases 1–5 (`d16b670`) — Handover docs, `\` visual bug snap, Range Finder `LIVE VFX` lab + visual audit, real-browser perf profiler, and ratcheted structural guards.

## Upcoming / Planned (Do Not Start Without Owner Go-Ahead)
- AI Modularity remaining slices (`docs/AI_MODULARITY_PLAN.md`): Slice `4C/5C` (`corvette_brain.js` + Layered Screen), Slice `4D/5D` (`capital_brain.js` + `support_brains.js`), Slice `5E` (Flagships & Doctrines), Phase `6` (`neural_brain.js` + legacy AI retirement).
- Optional real-GPU (`--headed`) local perf baseline pass on owner's Mac/PC.
- Next balance pass (owner deferred): `npm run balance:quick` flags `QFlickerCheese (Cruiser)` as an exploit (6/8 wins > 62%) and `ShieldEdgeTurner (Cruiser)` as weak — present on `v0.19.70` before any refactor; likely tied to the `v0.19.69` `HI ENGINES` shield drop.

## Waiting on Owner / Open Questions
- Live human playtest feedback on the new Front Door, Playtest Bay, Skirmish Hangar UX, and Bomber Strike Package behavior.
