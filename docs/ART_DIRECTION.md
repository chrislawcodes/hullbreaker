# BITTER ORBIT — Art Direction & Visual Coherence Rules

> **Purpose:** Keep every ship hull, weapon effect, HUD panel, and future visual tweak belonging to one cohesive world — preventing the "AI kitbash" / "generic dark-mode website" drift across sessions.
> **When to read:** Before editing any `js/render/*.js`, `js/game/renderer.js`, `js/game/particles.js`, `js/game/hud*.js`, `js/ui/*.js`, or `css/*.css`.

---

## 1. Visual Identity ("1984 OVA Naval Tactical")
- **Backdrop:** Deep-space ink (`#090d16` / `HB.Palette.INK`) with subtle multi-layer parallax stars and muted planetary/asteroid silhouettes. Space stays dark and quiet so combat telegraphs pop instantly.
- **Hulls:** Crisp cel-shaded silhouettes with muted naval armor tones, clear panel lines, directional bow/stern readability, and distinct class proportions (`Fighter → Bomber → Corvette → Frigate → Destroyer → Cruiser`).
- **No generic gloss:** Avoid overly saturated neon gradients, plastic bevels, or rounded SaaS admin cards in game overlays.

## 2. Color Has a Job (Check Against Backdrop & Color-Blindness)
Canonical RGB tokens live in `js/data/palette.js` (`HB.Palette.RGB`). Never invent random hex codes when a semantic token exists. **Color = What Defense Layer It Attacks** across all factions; **Shape = Delivery / Faction Style**:
- **Ice-Cyan (`#5ce1ff` · `PLAYER`, `SKY`):** Good All-Around (`1.0×` Shields / `1.0×` Hull — `Pulse Repeater`, `Pulse Lance`, `Pulse Laser`, `Interceptor Missiles`), active shields, player telemetry.
- **Viridian Emerald (`#4ade80` · `PLASMA`, `SECONDARY`, `UNION_OK`):** Anti-Shield (`1.3×–1.5×` Shields or shield-collapse — `Plasma Cannon`, `Plasma Battery`, `Plasma Torch`, `Shield Disruptor`), ready weapon arcs, friendly/neutral indicators.
- **Molten Amber / Orange-Red (`#fb923c` → `#ff5a26` · `AMBER`, `ORANGE`, `CRIT`):** Anti-Armor / Anti-Hull (cracks `AR` steel & shreds bare hull — `Autocannon`, `Shrapnel`, `Assault Rockets`, `Thermite Rockets`, `Focus Beam`, `Cutting Laser`), hull sparks, reactor/armor warnings.
- **Electric Violet (`#a855f7` · `ION`):** Subsystem Fry (`≤ 0.20×` Shields / `2.4×` mount & engine disable, warships only — `Ion Cannon`).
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
