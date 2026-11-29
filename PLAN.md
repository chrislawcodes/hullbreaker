# HULLBREAKER — Phase 1 Implementation Plan

**Target Milestone:** Playable 1v1 Fighter Sandbox (plain HTML, CSS, JavaScript + HTML5 Canvas, no external libraries).

## Checklist

### 1. Documentation & Architecture
- [x] Create `DESIGN.md` with all 6 Core Design Pillars, 5-Phase Roadmap, and architectural guardrails.
- [x] Create `PLAN.md` with Phase 1 checklist.

### 2. Core App Shell & Styling
- [x] Create `index.html` with full-viewport canvas, minimal tactical HUD containers, and Start / Pause / Match-End overlays.
- [x] Create `styles.css` with high-contrast dark-space tactical HUD styling, crisp typography, responsive layout, and subtle micro-animations.

### 3. Engine Foundation (Future-Proof for Scale & Gravity)
- [x] `js/engine/math.js` — 2D vector helpers, angle normalization, shortest angle delta, lerp/damp utilities, segment-circle intersection.
- [x] `js/engine/physics.js` — Force-based Newtonian body integration (`mass`, `vx`, `vy`, `ax`, `ay`, `applyForce`, `applyImpulse`, mass-scaled drag, angular inertia, elastic impulse collision resolver).
- [x] `js/engine/camera.js` — True 2D world-space camera with smooth player tracking, subtle velocity look-ahead, mouse-wheel zoom (`0.10x–2.0x`), screen shake, and `worldToScreen` / `screenToWorld` transforms.
- [x] `js/engine/audio.js` — Zero-dependency procedural Web Audio engine with scale-aware pitch shifting, spatial panning, weapon/shield/directional-crit/explosion SFX, continuous thruster/shield hum, and `M` / HUD mute toggle.

### 4. Modular Data Registries
- [x] `js/data/ships.js` — Data-driven ship registry starting with `fighter_mk1` (and enemy variant tint/loadout) with scale, mass, hull, unified energy, thruster forces, turn dynamics, shield/flank arc angles, hardpoints, and future-ready `subParts` hook.
- [x] `js/data/weapons.js` — Data-driven weapon registry with 2 starter weapons:
  - [x] `plasma_cannon` (MK-I Plasma Cannon — steady readable energy bolts, reliable shield pressure).
  - [x] `dumbfire_rocket` (MK-I Dumbfire Rockets — twin heavy warheads with rocket thrust, smoke trail, splash radius, and knockback impulse).

### 5. Combat Entities & Mechanics
- [x] `js/game/ship.js` — Ship entity built on force-based physics:
  - [x] Unified Reactor Energy system shared by Weapons, Q-Shield, and Shift-Boost (with regen delay and shield-break overload lockout).
  - [x] Directional Front Shield (`Q` toggle) absorbing hits inside front arc at energy cost, with impact ripples and auto-disengage on depletion/overload.
  - [x] Directional Hull Damage (`1.0x` Front unshielded, `1.35x` Side Flank, `1.75x` Rear Stern Crit).
  - [x] Modular hardpoint weapon firing, burst scheduling, recoil impulse, and cooldown tracking.
- [x] `js/game/projectile.js` — Force/velocity-driven projectile simulation supporting constant-velocity bolts and thrust-accelerated rockets, exhaust trails, and splash/direct hit detection.
- [x] `js/game/particles.js` — Lightweight pooled/capped particles for thruster plumes, rocket exhaust, shield flares, directional hit sparks, explosion debris, and floating tactical combat callouts (`SHIELD`, `FLANK`, `REAR`, `SHIELD BREAK!`).

### 6. Tactical 1v1 AI
- [x] `js/game/ai.js` — Autonomous Fighter AI with:
  - [x] Incoming projectile threat detection & reactive nose-angling + Q-Shield defense.
  - [x] Orbit/flank maneuvering (seeks player's vulnerable side/rear arcs rather than pure nose-to-nose jousting).
  - [x] First-order lead-target aiming and situational Plasma vs. Rocket weapon switching.
  - [x] Unified Energy conservation and disengage/recharge behavior.

### 7. Rendering, HUD & Game Loop
- [x] `js/game/renderer.js` — Unbounded dark-space renderer with multi-layer parallax starfield, zoom-adaptive multi-scale tactical grid, crisp warship geometry (armored prow, flank plates, engine manifold), directional arc cues, glowing shield barriers, projectiles, particles, and off-screen enemy indicator.
- [x] `js/game/hud.js` — Live HUD controller updating Player Hull/Energy/Lockout, Weapon slot cards & cooldowns, Shield/Boost indicators, Enemy target telemetry & aspect readout, Speed/Zoom telemetry, and Match Summary stats.
- [x] `js/game/game.js` & `js/main.js` — Fixed-timestep simulation loop, keyboard/mouse/wheel input handling, match states (`TITLE`, `PLAYING`, `PAUSED`, `VICTORY`, `DEFEAT`), and instant clean Restart loop.

### 8. Verification
- [x] Validate all JS modules parse cleanly with zero syntax/runtime errors.
- [x] Run automated simulation smoke checks (force-based physics, directional arcs, shield energy drain & overload, weapon firing, AI loop, camera zoom/projection).
- [x] Serve locally and verify live rendering and gameplay flow cleanly.
