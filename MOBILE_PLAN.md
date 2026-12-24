# BITTER ORBIT — Mobile Adaptation Plan

**Goal:** Adapt BITTER ORBIT into a responsive, genuinely fun phone experience while preserving real Newtonian space drift and keeping the desktop codebase 100% untouched.

**Core Strategy — Strike-Craft First, Phased by Real-Phone Playtesting:**
- Start with **Fighter-only (`fighter_mk1`)** (and optionally Bomber `bomber_mk1` in Phase 3) because Strike Craft already eliminate the biggest mobile UX blockers: fixed forward hardpoints (no simultaneous hull driving + 360° mouse turret aiming), no `Q` shield posture cycling, no 3rd secondary-bank trigger, and readable `1.0x` close-in camera scale.
- Validate tactile thumb feel on a real phone *before* investing in mobile refit menus, PWA packaging, or campaign/warship adaptation.

---

## Activation & Testing Flags
- **Force mobile mode (any browser):** `?mobile=1` (or `?mobile=true`)
- **Force desktop mode (any device):** `?mobile=0` or `?desktop=1` (or tap **DESKTOP UI** in the mobile launcher)
- **Auto-detection:** Coarse pointer / touch screen with `min(width, height) <= 620px` and `max(width, height) <= 1024px`.

---

## Phase 1 — Combat Feel Prototype *(Complete)*
**Goal:** Validate whether Newtonian-drift Fighter dogfighting feels responsive, accurate, and readable on glass with zero risk to desktop.

### Checklist
- [x] **Standalone Touch Controller (`js/engine/touch_controls.js`):**
  - [x] URL flag (`?mobile=1` / `?mobile=0`) and compact-touch auto-detection.
  - [x] **Floating Left Heading-Stick:** anchors where left thumb lands; PD heading controller maps stick angle + deflection into `Ship.controls.turn` and `Ship.controls.thrust` without bypassing Newtonian physics:
    - Deadzone (`< 12%`) = neutral
    - Inner coast ring (`12%–38%`) = **AIM · DRIFT** (rotate without main thrusters)
    - Outer thrust ring (`38%–100%`) = **THRUST** (rotate + forward thrust, easing thrust during sharp >106° flips)
  - [x] **Right Thumb Action Cluster:** multi-touch `pointerId`-tracked **Primary**, **Secondary** (live weapon names + cooldown sweeps), **Boost** (live fuel bar), and **Brake** (retro thrust), with global `pointerup`/`pointercancel`/`blur` cleanup and light haptic pulses.
  - [x] **Target Lock:** direct canvas tap-to-lock (`lockHostileNearestPoint`) plus sensor-respecting auto-lock fallback onto the nearest detected, non-cloaked hostile.
  - [x] **1-Screen Fighter Quick Launcher:** 4 scenarios (`1v1 DUEL`, `3v1 RAID`, `SURVIVAL`, `ORBIT DUEL`), 4 Kestrel loadouts (`DOGFIGHTER`, `INTERCEPTOR`, `BRAWLER`, `HUNTER`), `ROOKIE / VETERAN / ACE` difficulty, and **DESKTOP UI** switch.
- [x] **Viewport-Scaled Camera Zoom (`js/engine/camera.js`, `js/game/game.js`):**
  - [x] Add `Camera2D.setViewportZoomScale()` multiplied in `getEffectiveZoom()` (`1.0` on desktop; scales `0.56–1.0` on compact mobile viewports to preserve desktop sightlines).
- [x] **Mobile-Scoped CSS & Trimmed HUD (`css/mobile.css`, `index.html`):**
  - [x] Strictly scoped under `html.hb-mobile-mode` with `touch-action: none`, `viewport-fit=cover`, and safe-area insets.
  - [x] Hide keyboard hints/desktop refit chrome, move radar top-left clear of thumbs, compact bottom-center Hull/Boost strip, compact Pause/End modals, and add dismissible **Rotate to Landscape** prompt in portrait.
- [x] **Verification:**
  - [x] `npm run check-versions`, `npm run lint`, and full `npm test` (7/7 suites including CSP standalone bundle & desktop browser smoke).
  - [x] Headless Playwright mobile E2E (`844×390` landscape + `390×844` portrait) confirming launcher, zoom scaling, coast/thrust stick modes, multi-touch firing + boost, auto-lock, pause/return, and desktop toggle with 0 errors.

### Phase 1 Playtest Gate (Before Starting Phase 2)
Play 5–10 matches on an actual phone across **1v1 DUEL**, **3v1 RAID**, and **ORBIT DUEL**, noting:
1. Does the inner **AIM · DRIFT** coast ring feel easy to hit, or too narrow/wide?
2. Does fixed-hardpoint aiming feel accurate enough, or does touch need a subtle nose-tracking aim assist?
3. Are button positions, sizes, and thumb reach comfortable without accidental presses?
4. Is the camera zoom (`~0.61x` on iPhone landscape) readable for incoming rockets, missiles, and asteroids?

---

## Phase 2 — Control & Readability Tuning *(Next)*
**Goal:** Refine thumb feel, aiming ergonomics, readability, and mobile performance based on Phase 1 real-phone feedback before building full menus.

### Checklist
- [ ] **Flight Stick & Aiming Calibration:**
  - [ ] Tune stick radius, inner coast ring threshold (`0.38`), PD turn gain (`3.4` / damping `0.22`), and flip-thrust taper based on playtest notes.
  - [ ] Evaluate and optionally add a **Mobile Settings** drawer inside Pause/Launcher:
    - [ ] Control scheme option: **Heading Stick** (default) vs. **Classic Turn Left/Right + Thrust** buttons.
    - [ ] Optional subtle **Touch Aim-Assist** (gentle nose lead/magnet within a narrow forward cone while firing).
    - [ ] Left-handed / mirrored control layout toggle & button scale slider (`S / M / L`).
- [ ] **Combat Readability on 6" Screens:**
  - [ ] Slightly bolder off-screen hostile/missile edge chevrons in mobile mode.
  - [ ] Evaluate diegetic Hull/Boost arc gauges near the player Fighter vs. bottom-center HUD bar.
  - [ ] Pinch-to-zoom (optional 2-finger gesture on open canvas) or quick zoom-toggle pill (`CLOSE / WIDE`) for Planetary Orbit.
- [ ] **Mobile Performance & Audio Polish:**
  - [ ] Profile FPS and thermals on mid-range iOS/Android hardware; cap DPR (e.g., `1.5`) or trim excess particle counts if frames drop during explosions/asteroids.
  - [ ] Verify iOS Safari Web Audio unlock, background/tab-switch resume, and mute persistence.

---

## Phase 3 — Complete Strike-Craft Mobile Edition *(Menus, Refit & PWA)*
**Goal:** Turn the validated mobile combat prototype into a polished, installable Strike-Craft game.

### Checklist
- [ ] **Touch-Native Refit Screen:**
  - [ ] Clean card-based Fighter Refit (Primary weapon, Secondary weapon, Subsystems, Faction) using tap-to-inspect instead of desktop hover tooltips or the blueprint canvas.
- [ ] **Expanded Fighter-Friendly Modes:**
  - [ ] Add **Convoy Escort / Raid** (Fighter escort or raider) and **Arena Toggle** (`Asteroids / Open Space / Planetary Orbit`) to the mobile launcher.
  - [ ] Add **Bomber (`bomber_mk1`)** as a second playable mobile hull (shares the exact same 2-trigger, shieldless fixed-hardpoint control scheme).
  - [ ] Mobile-tuned Victory/Defeat summary with quick **Rematch**, **Switch Mode**, and **Refit** actions.
- [ ] **Installable PWA Packaging:**
  - [ ] Add `manifest.json` (`display: "fullscreen"` / `"standalone"`, `orientation: "landscape"`), app icons, and Apple touch icons so players can add to Home Screen without browser address bars eating vertical space.
  - [ ] Optional offline service worker caching for local/airplane play.

---

## Phase 4 — Optional Expansion: Campaign & Warships *(Decision Point)*
**Goal:** Decide later whether mobile remains a focused Strike-Craft edition or expands to the full desktop Warship + Campaign roster.

### Checklist
- [ ] **Campaign Ops Map Touch Support (`js/ui/hud_campaign.js`):**
  - [ ] 1-finger drag to pan, 2-finger pinch to zoom, and larger tap hitboxes on sector nodes.
  - [ ] Mobile-friendly Ready Room, Briefing, and Field Mod picker modals.
- [ ] **Warship Touch Controls (Corvette / Frigate / Destroyer / Cruiser):**
  - [ ] Auto-track rotating turrets toward the player's locked target (tap enemy to switch focus; optional right-stick manual turret slew).
  - [ ] Add compact **`Q` Shield Posture** toggle pill (`HI SHD / BAL / HI ENG`) and **Secondary Bank** fire button.
  - [ ] Add touch **Fleet Order** pills (`ESCORT` / `ATTACK`) and **Tactical Pause** button.
- [ ] **Native Store Wrapper (Optional):**
  - [ ] Wrap static web bundle with Capacitor if App Store / Google Play distribution is desired.
