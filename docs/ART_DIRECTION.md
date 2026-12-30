# BITTER ORBIT — Art Direction & Visual Coherence Rules

> **Purpose:** Keep every ship hull, weapon effect, HUD panel, and future visual tweak belonging to one cohesive world — preventing the "AI kitbash" / "generic dark-mode website" drift across sessions.
> **When to read:** Before editing any `js/render/*.js`, `js/game/renderer.js`, `js/game/particles.js`, `js/game/hud*.js`, `js/ui/*.js`, or `css/*.css`.

---

## 1. Visual Identity ("1984 OVA Naval Tactical")
- **Backdrop:** Deep-space ink (`#090d16` / `HB.Palette.INK`) with subtle multi-layer parallax stars and muted planetary/asteroid silhouettes. Space stays dark and quiet so combat telegraphs pop instantly.
- **Hulls:** Crisp cel-shaded silhouettes with muted naval armor tones, clear panel lines, directional bow/stern readability, and distinct class proportions (`Fighter → Bomber → Corvette → Frigate → Destroyer → Cruiser`).
- **No generic gloss:** Avoid overly saturated neon gradients, plastic bevels, or rounded SaaS admin cards in game overlays.

## 2. Color Has a Job (Check Against Backdrop & Color-Blindness)
Canonical RGB tokens live in `js/data/palette.js` (`HB.Palette.RGB`). Never invent random hex codes when a semantic token exists:
- **Cool Tones (Cyan / Electric Blue / Violet):** Energy weapons (`1.5x` vs. Shields / `0.75x` vs. Hull), active Front/Quad Shields, player telemetry accents (`PLAYER`, `SKY`, `ION`).
- **Warm Tones (Amber / Orange / White-Hot Steel):** Kinetic & Explosive weapons (`0.75x` vs. Shields / `1.5x` vs. Hull), hull sparks, reactor/armor warnings (`ENERGY`, `AMBER`, `ORANGE`, `CRIT`).
- **Emerald / Mint (`SECONDARY`, `UNION_OK`, `EMERALD`):** Ready weapon arcs, friendly/neutral tactical indicators, safe zones.
- **Crimson (`HOSTILE`, `HOSTILE_SOFT`):** Hostile ships, incoming threats, out-of-arc / offline / critical damage states.
- **Shape First, Color Second:** Ship classes, friend/foe markers, fixed hardpoints (`▲`) vs. turrets (`●`), and weapon projectile profiles must stay distinguishable by **shape and silhouette** even without color.

## 3. Judge at Real Gameplay Zoom & Motion
- **Never judge an asset only zoomed in at 2×:** A hull detail or weapon trail that looks crisp close up can become a 1-pixel shimmer or vanish at Cruiser (`0.07`) or Frigate (`0.17`) gameplay zoom.
- **Inspect VFX in slow-mo (`0.4×` / `0.2×`) in Range Finder `LIVE VFX`:** Check projectile core vs. trail contrast, hot-to-cool fade curves (hot sparks cool toward dull orange/red/dark, never muddy green), and readability against both open space and asteroids.
- **Performance budget:** Visual upgrades must never silently tank frame times. Pair render changes with `npm run perf:quick` (and `docs/PERF_LOG.md`) alongside before/after visual audit sheets.

## 4. Visual Audit Routine (Giving the AI Eyes)
Whenever modifying rendering, VFX, hulls, or UI styling:
1. Capture a baseline before editing (or compare against existing `.artifacts/visual_audit/baseline`):
   `npm run visual-audit -- --out .artifacts/visual_audit/baseline`
2. Apply your change, then run a comparison pass:
   `npm run visual-audit -- --compare .artifacts/visual_audit/baseline`
3. Inspect the generated contact sheets (`sheet_hulls.png`, `sheet_weapons_vfx.png`, `sheet_ui_states.png`, and `diff_*.png`) before claiming visual work is done.
4. Record confirmed visual rulings (including *"keep as is"*) in `docs/DECISIONS.md`.
