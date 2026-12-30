# BITTER ORBIT (HULLBREAKER) — Active Development Plan (`v0.19.50+`)

> **Companion Specs:** [`WEAPONS_SPEC.md`](WEAPONS_SPEC.md) (live weapon/ship tables & 11 invariants) · [`WEAPON_BALANCE_TESTS.md`](WEAPON_BALANCE_TESTS.md) (8-Gate Audit & Core-15 Tracker) · [`WEAPON_VAULT.md`](WEAPON_VAULT.md) (29 parked weapons for Stage 5 promotion).

---

## Locked Fleet & Caliber Architecture

### 1. Four Physical Mount Calibers — Pure "A Gun Is a Gun" (Zero Hull Multipliers)
Every ship from `1pt` Fighter to `54+pt` Dreadnought composes out of **4 physical mount calibers** (`Small`, `Medium`, `Large`, `XL`). Ranges measure outward from shield edge (or hull edge if shieldless) with zero hidden hull-class multipliers:

| Mount Caliber | Main Range Band (`1.25 : 2 : 4`) | Ships Using It | Role in the Pecking Order |
| :--- | :---: | :--- | :--- |
| **`Small`** | `500m` Short · `800m` Mid · `1600m` Long (`1.25:2:4`) | **Fighter** (`1×` fixed) · **Bomber** (nose) · **Corvette** (`2×` LMB + `2×` RMB 180° turrets) | Close dogfight & anti-strike screen. Low per-shot `D` shreds `AR 0` craft and naturally glances off heavy warship armor (`AR 21–30`). |
| **`Medium`** | `1000m` Short/PD · `1600m` Mid · `3200m` Long (`1.25:2:4`) | **Bomber** (Strike Bay) · **Frigate** (line + MMB PD) · **Destroyer** (cloaked sub) · **Cruiser** (MMB PD) | Anti-warship punch (`Thermite` / `Ion`), line broadsides (`Plasma` / `Railgun`), and warship point-defense (`Flak` / `Plasma Battery`). |
| **`Large`** | `3200m` Mid · `6400m` Long (`+ 1000m` M-PD) | **Cruiser** (`4×` broadsides + `1×` special) · **Dreadnought** (`6–8×` broadsides) | Heavy capital broadsides & long-range fleet ordnance; slow turret slew demands escorts. |
| **`XL`** *(Stage 4)* | `~6400m` Spinal · `~9600m` Cruise | **Dreadnought** (`1–2×` spinal / super-mounts) | Only 2 iconic telegraphed super-weapons on tapered range headroom so Cruisers and Bombers can still close and contest. |

### 2. Every Ship Earns Its Place in the Pecking Order
- **Fighter (`1pt`):** Fast, shieldless air-superiority interceptor — hunts **Bombers**, duels rival Fighters, harasses exposed subsystems/PD; light rounds bounce off fresh warship armor.
- **Bomber (`2pt`):** Fragile, slow-turning glass-cannon strike craft carrying the only small-hull `Medium` anti-warship bay (`Thermite` / `Ion`) — **threatens EVERY unescorted warship** (`Frigate`, `Destroyer`, `Cruiser`, `Dreadnought`). You *must* mop Bombers up.
- **Corvette (`3pt`):** Shielded, turreted anti-craft gunboat sharing Fighter **`Small`** guns (`2×` LMB + `2×` RMB rotating 180° turrets + 4×90° shields, zero MMB) — clears **Fighters & Bombers** without stealing Bomber's anti-armor role; loses to armored warships.
- **Frigate (`9pt`):** Dependable surface line warship (`2× Medium` LMB, `2× Medium` RMB, `2× Medium` 360° MMB PD) — crushes Corvettes, brings high Flak/missile density per point, anchors the line.
- **Destroyer (`18pt`):** **Cloaked Space Submarine** (Stage 2 rework) — keeps `Medium` prow weapons (`3×` LMB + `2×` RMB), **removes `MMB` PD turrets**, and puts **Built-In Cloak Drive on `MMB / Space`** using the Secondary Capacitor bar as its Cloak Battery. Slips past capital guns into weak rear blind spots, surfaces for a massive `LMB + RMB` ambush, and gets crushed up close if flushed out by escorts.
- **Cruiser (`27pt`):** Capital broadside anchor (`4× Large` LMB, `1× Large` RMB, `6× Medium` MMB) — dominates line ships head-on; relies on escorts to screen Bombers and flush out Cloaked Destroyers.
- **Dreadnought (`54+pt`, Stage 4):** Multi-part siege fortress (`subParts` + `6–8× Large` broadsides + `1–2× XL` spinal) — dominates Cruisers head-on, demands a full combined-arms escort screen against Bombers, flanking Destroyers, and subsystem raids.

---

## 5-Stage Roadmap (Active)

### Stage 1 — Lock the `Medium` Ring (`Bomber` + `Frigate`, 7 Core Medium Weapons) *(IN PROGRESS)*
*Prerequisite satisfied: all 4 `Small` Core weapons (`Fighter` & `Corvette`) are `Balanced ✓`.*
- [x] Audit & repair Bomber and Frigate Medium-weapon playtest harnesses (`js/data/playtest_scenarios.js`, `tools/playtest_fighter_to_frigate.js`, `tools/lib/loadouts.js`).
- [ ] Run automated Fighter-to-Frigate parity + combat feel audit across all 7 Medium weapons (`Plasma Cannon`, `Railgun`, `Thermite Assault Rockets`, `Ion Cannon`, `Pincer Cruise Missiles`, `Flak Cannon`, `Plasma Battery`).
- [ ] Complete Gate 8 human playtest passes on **Bomber** (3 sorties) and **Frigate** (3 sorties) in the in-game Playtest Suite.
- [ ] Tune any failing Medium weapon pairs and promote all 7 Medium weapons to `Balanced ✓` in [`WEAPON_BALANCE_TESTS.md`](WEAPON_BALANCE_TESTS.md).

### Stage 2 — Rework `Destroyer` (`18pt`) into the Cloak-on-`MMB` Submarine
*Executed once `Medium` weapons are locked, before Cruiser/Dreadnought passes.*
- [ ] Remove Destroyer's `2× MMB` defense turrets (`steady_port`, `steady_stbd` — zero Flak/PD).
- [ ] Promote [`cloak_field`](js/data/weapons.js) from the vault into Destroyer's built-in **`MMB / Space` Cloak Drive**, driven by Destroyer's Secondary Capacitor bar as a Cloak Battery (shields drop while submerged, breaks locks/missiles, firing `LMB`/`RMB` surfaces for an ambush volley with a mandatory surface/recharge lockout window, proximity sensor reveal by Fighters/Corvettes/Frigates, no silent boost sprint).
- [ ] Upgrade Destroyer AI (stealth flank/rear-arc ambush & escape) and escort anti-submarine patrol/reveal behavior.
- [ ] Update Destroyer playtest scenarios & automated parity brackets (`1 Destroyer` vs `2 Frigates`, `Destroyer` vs `Cruiser` rear ambush, `Fighters/Corvettes/Bombers` punishing a surfaced Destroyer).

### Stage 3 — Lock the `Large` Capital Ring (`Cruiser`, `27pt`, 4 Core Large Weapons)
*Completes 15/15 Core weapons + Cloak at `Balanced ✓`.*
- [ ] Run the Cruiser Pass on `Heavy Railgun`, `Photon Torpedo`, `Spinal Siege Beam`, and `Missile Storm` (verifying tapered range headroom for future `XL` Dreadnoughts).
- [ ] Human playtest + automated parity across `Cruiser` vs `3 Frigates`, `Cruiser` vs `Cloaked Destroyer`, and `Cruiser` vs `Bomber packs`.
- [ ] Promote all 4 `Large` weapons to `Balanced ✓` in [`WEAPON_BALANCE_TESTS.md`](WEAPON_BALANCE_TESTS.md).

### Stage 4 — Build the `Dreadnought` (`54+pt`, Destructible `subParts` + 2 `XL` Super-Weapons)
*Built on top of proven `Small`, `Medium`, and `Large` weapons.*
- [ ] Implement multi-part destructible `subParts` (shield generators, engine manifolds, turret batteries).
- [ ] Outfit Dreadnought via the 4-Caliber Cascade: `6–8× Large` broadsides + `Medium` PD clusters + **2 iconic `XL` spinal/super-weapons** (`~4500–5000m` line / `~7500m` cruise, heavy telegraph, slow slew).
- [ ] Playtest combined-arms fleet battles (`Dreadnought` vs `2 Cruisers`, `Bombers` + `Cloaked Destroyers` vs unescorted vs escorted Dreadnought).

### Stage 5 — Promote Vaulted Weapons from [`WEAPON_VAULT.md`](WEAPON_VAULT.md) (One at a Time)
*Expand slots from `2 → 3` tactical choices only after all 7 ship classes and Core 15 are locked.*
- [ ] Un-vault high-impact candidates one by one through the 8-Gate Test (top candidates: `Pulse Laser` M·LMB, `Shield Disruptor` M·RMB, `Drift Mines` S·RMB, `Hellbore` / `Plasma Torpedo` / `Tractor Beam` L).

---

# Completed Historical Phases (Archive)

## HULLBREAKER — Phase 1 Implementation Plan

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
  - [x] `light_plasma_cannon` (MK-I Plasma Cannon — steady readable energy bolts, reliable shield pressure).
  - [x] `assault_rockets` (MK-I Dumbfire Rockets — twin heavy warheads with rocket thrust, smoke trail, splash radius, and knockback impulse).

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

---

# Phase 2 — Weapon Arsenal & Pre-Round Loadout Checklist

**Target Milestone:** 4 distinct modular weapons (`Plasma`, `Two-Stage Salvo Rockets`, `Railgun`, `Robotech 4-Missile Swarm`), Pre-Round Loadout Picker, and direct `LMB` Primary + `RMB` Secondary firing (Flak deferred to Phase 3).

### 1. Data-Driven 4-Weapon Arsenal (`js/data/weapons.js`, `js/data/ships.js`)
- [x] Rework `assault_rockets` with two-stage propulsion (slow cold-launch pod drop -> fiery booster ignition acceleration) and bold finned silhouette.
- [x] Keep `railgun` (`0.38s` charge telegraph sightline, hypervelocity lance, heavy recoil & shield breaker).
- [x] Replace generic homing/flak with `interceptor_missiles` (4 staggered Robotech-style swirling micro-missiles with wide fan launch, sinusoidal weave + bounded homing, long contrails, and shootable mid-flight interception).
- [x] Keep `fighter_mk1` at 2 simultaneous weapon slots (Primary + Secondary) configurable per match.

### 2. Dual-Trigger Combat & Simulation (`js/game/ship.js`, `js/game/projectile.js`, `js/game/game.js`)
- [x] Dual-trigger controls: `LMB` / `Space` fires Slot 0 (Primary), `RMB` / `F` fires Slot 1 (Secondary) independently from Unified Reactor Energy.
- [x] Implement two-stage rocket ignition (`ignitionDelay` -> flash + roar + heavy acceleration) in `Projectile`.
- [x] Implement Robotech swirling weave + bounded homing steering and projectile-vs-missile mid-air interception in `Projectile` & `Game`.

### 3. Pre-Round Picker, HUD, Visuals & Audio (`index.html`, `styles.css`, `js/game/hud.js`, `js/game/renderer.js`, `js/game/particles.js`, `js/engine/audio.js`)
- [x] Build Pre-Round Loadout Picker on Launch screen (Primary, Secondary, Enemy loadout preset/Random) + `CHANGE LOADOUT` button on end screen.
- [x] Update HUD to crisp 2-slot `[LMB]` / `[RMB]` weapon cards with live cooldowns/charge bar and enemy loadout display.
- [x] Render chunky two-stage rockets with ignition burst & heavy smoke, plus sinuous Robotech contrails & shootable diamond cues on hostile Swarm Missiles.
- [x] Add procedural SFX for rocket pod eject, booster ignition roar, Swarm Missile ripple launch, and mid-air missile shootdown pops.

### 4. Loadout-Aware AI & Verification (`js/game/ai.js`)
- [x] Upgrade `FighterAI` to fight intelligently with any 2-weapon combination and shoot down incoming Swarm Missiles with direct-fire weapons.
- [x] Run automated Node syntax & simulation checks + bundle playable `hullbreaker_phase2.html` artifact.

---

# Phase 2B — Strict `1.5x / 0.75x` Shield vs. Hull & 10-Weapon Tier 1 Fighter Arsenal

**Target Milestone:** Enforce strict **Energy (`1.5x` Shield / `0.75x` Hull)** vs. **Kinetic/Explosive (`0.75x` Shield / `1.5x` Hull)** combat law, promote Railgun to `mountSize: 'medium'` (Phase 3+), and expand Fighters to a complete **10-weapon close-in roster** (`5 Energy` / `5 Kinetic-Explosive`) delivered in two testable batches.

### Batch A — Strict `1.5x / 0.75x` Pipeline + First 3 New Weapons (6 Fighter Weapons Live: 3 Energy / 3 Hull)
- [x] Add `hullDamageMult` alongside `shieldDamageMult` (`1.5 / 0.75` Energy, `0.75 / 1.5` Kinetic & Explosive) in `js/data/weapons.js` and `js/game/ship.js`.
- [x] Retune existing Fighter weapons (`light_plasma_cannon`, `assault_rockets`, `interceptor_missiles`) around strict `1.5x / 0.75x` and tag `railgun` as `mountSize: 'medium'` (filtered out of Tier 1 Fighter picker, preserved for Phase 3 Corvettes/Frigates).
- [x] Add `RESISTED` combat callout, visual spark cue, and distinct dull-thud shield SFX when Anti-Hull hits a raised Front Shield (and `SHIELD` / `HULL` role pills on Pre-Round Picker & HUD).
- [x] Implement **Rapid Ballistic Stream** (Kinetic mid-close spray & sustained missile sweeper).
- [x] Implement **Channeled Laser** (Mid-close continuous tracking beam while trigger is held, steady reactor drain, shield-melter).
- [x] Implement **Arc Lightning** (Close-range jagged lightning fork with forgiving forward snap-cone and chain arcs across nearby Swarm Missiles/Mines).
- [x] Upgrade `FighterAI`, procedural SFX, renderer visuals, and run Node simulation + playable HTML artifact check.

### Batch B — Final 4 Weapons (Complete 10-Weapon Tier 1 Fighter Roster: 5 Energy / 5 Hull)
- [x] Implement **Shrapnel Cone Burst** (Close-range kinetic pellet cone; brutal point-blank flank finisher & snap anti-missile clear).
- [x] Implement **Repulsor Cone** (Close-range wide energy shockwave; melts shields, shoves enemy ships off-angle, and wipes missiles/mines in the cone).
- [x] Implement **Heavy Energy Orb** (Slow, large drifting plasma sphere that pressures shields and herds opponents out of drift lanes).
- [x] Implement **Drift Mines** (Floating proximity traps capped at 3 active per ship with HUD counter, arming delay, and shootable interception).
- [x] Upgrade `FighterAI`, procedural SFX, renderer visuals, Pre-Round Picker layout for 10 weapons, Node simulation verification, and playable HTML artifact.

### Batch C — Unified LMB/RMB Weapon Picker & Layer 1 Ship Subsystems
- [x] Replace duplicated 20-card Primary/Secondary columns with ONE unified 10-weapon Armory grid (`5 Energy` left / `5 Kinetic-Explosive` right): Left-Click equips `LMB` Primary, Right-Click (or `Shift+Click`) equips `RMB` Secondary, with live `LMB` / `RMB` / split dual-slot badges and an Equipped Bar above the grid.
- [x] Add data-driven Layer 1 Ship Subsystems registry (`js/data/subsystems.js`) with 4 slots × 3 plain-English sidegrades (**Reactor**: `Balanced / High Capacity / Fast Recharge`, **Engine**: `Balanced / Agile / High Speed`, **Shield**: `Standard ±55° / Wide Arc ±85° / Focused ±35°`, **Armor**: `Standard / Heavy / Light`).
- [x] Add pure `HB.Data.buildEffectiveShipDef(baseDefId, subsystemSelection)` helper in `js/data/ships.js` (keeping base `SHIPS.fighter_mk1` immutable) feeding real physical `mass`, `frontArcHalfAngle`, `maxHull`, `maxEnergy`, and engine/shield stats straight into `PhysicsBody`, `Ship`, `Renderer`, `FighterAI`, and HUD.
- [x] Add sleek 2×2 **SHIP SUBSYSTEMS** selector with PRO/CON previews and live **Fighter Stats Strip** to the Pre-Round Refit screen, thematic Layer 1 subsystems for all Enemy Presets (plus full Mirror & Random support), and enemy subsystem telemetry on the in-combat HUD.
- [x] Run `node --check` on all JS modules, comprehensive Node VM simulation tests, and bundle playable `hullbreaker_phase2b_refit.html` artifact.

---

# Phase 3A — 3x Corvette, Starsector Turrets, Blueprint Refit, Multi-Ship Matchups & 4 Starter Medium Weapons

**Target Milestone:** Scale up to a `3.0x` Corvette (`corvette_mk1`, 6 mounts), Starsector-style fixed hardpoints + slewing turrets (`LMB`/`RMB`/`AUTO` + configurable Reactor Safety Floor), interactive top-down Blueprint Refit UI, 4 multi-ship matchup modes (`1v1 Fighter`, `1v1 Corvette`, `1v3 Squadron`, `3v1 Raid`), and 4 starter Tier 2 Medium warship weapons.

### Checklist
- [x] **Unified Starsector Mount Architecture & 3x Corvette (`js/data/ships.js`, `js/game/ship.js`):**
  - [x] Add `mounts` array to `fighter_mk1` (preserving `hardpoints` & alternating wing pod feel) and add `corvette_mk1` (`Vanguard MK-I`, `scale: 3.0`, `mass: 480`, `maxHull: 520`, `maxEnergy: 185`, 2 Bow Medium fixed hardpoints + 2 Wing Small turrets + 2 Back Small turrets).
  - [x] Keep `buildEffectiveShipDef(baseDefId, subsystemSelection)` pure (never mutating base `SHIPS` entries) with full Layer 1 Subsystem scaling for Corvettes.
- [x] **Turret Slew, Firing Groups & Simple `AUTO` (`js/game/ship.js`, `js/game/game.js`):**
  - [x] Smooth turret slewing at `mount.turnRate * dt` strictly clamped inside `[arcCenter - arcWidth/2, arcCenter + arcWidth/2]` using shortest-delta arc math.
  - [x] `LMB`/`RMB` firing groups + simple predictable `AUTO` turrets (PD prioritizes incoming Swarm Missiles & Drift Mines; non-PD lead-aims nearest enemy in arc & range) with configurable `0% / 25% / 50%` Reactor Safety Floor and live `T` toggle.
  - [x] All fire modes (projectiles, bursts, cones, beams, arcs, mines, charged weapons, tethers) spawn from exact mount world position & aim along `slot.worldAimAngle`.
- [x] **4 Starter Tier 2 Medium Weapons (`mountSize: 'medium'`, strict `1.5x / 0.75x`):**
  - [x] **MK-II Railgun** (twin-bow parallel aiming sightline telegraphs & hypervelocity kinetic lance).
  - [x] **MK-II Flak Cannon** (`56m` proximity airburst -> `90m` shrapnel cloud damaging ships at `0.75x` Shield / `1.5x` Hull and wiping Swarm Missiles & Drift Mines).
  - [x] **MK-II Gravity Vortex** (`2.3s` swirling `145m` gravity singularity pulling hostile ships via real `applyForce`, burning shields at `1.5x`, and crushing pulled missiles/mines).
  - [x] **MK-II Siphon Tether** (curved Bézier energy ribbon w/ reverse-streaming orbs enforcing all 3 guardrails: Shield-Only leech, disabled while own `Q`-Shield is active, and breakable `440m` leash).
- [x] **Multi-Ship Combat & 4 Matchup Modes (`js/game/game.js`, `js/game/ai.js`, `js/game/renderer.js`, `js/game/hud.js`):**
  - [x] Multi-ship `ships[]`, pairwise collisions, generalized team-aware `FighterAI` / `ShipAI` for both Fighters (with ally separation) and 6-mount Corvettes.
  - [x] `1v1 Fighter`, `1v1 Corvette`, `1v3 Squadron` (V-formation Fighters), and `3v1 Raid` (Player + 2 AI Wingmen vs. Enemy Corvette) with multi-ship off-screen chevrons and Force Status HUD.
- [x] **Interactive Top-Down Corvette Blueprint Refit UI (`index.html`, `styles.css`, `js/game/hud.js`):**
  - [x] 4-pill Matchup Bar, Presets (`ESCORT FLAK`, `GRAVITY BRAWLER`, `RAILGUN SNIPER`, `SIPHON DUELIST`), `MIRROR PAIRS`, `AUTO FLOOR (0% | 25% | 50%)`, live top-down vector Blueprint Canvas (`▲` hardpoints + `●` turrets w/ illuminated firing-arc wedges), and Exact-Size Mount Inspector.
- [x] **Verification & Artifact:** `node --check` on all JS files, comprehensive Node VM simulation tests across all 4 matchup modes and weapon guardrails, and self-contained playable `hullbreaker_phase3a_corvette.html` artifact.

---

# Phase 3 Stage 1 — Space Glide Momentum, No-Lockout 120°/180°/240° Shields, 1-Split Asteroids & 3-Freighter Convoy Escort

- [x] **Space Glide Momentum & Soft Speed Governor (`js/engine/physics.js`, `js/data/ships.js`):** Low coasting drag with smooth overspeed governor so ships glide naturally when stepping off throttle while remaining readable.
- [x] **No Shield Overload Lockout & `120° / 180° / 240°` Shield Arcs (`js/data/subsystems.js`, `js/game/ship.js`, `js/game/hud.js`):** Focused (`120°`), Standard (`180°`), and Wide Arc (`240°`) Front Shields drop cleanly at `0 EN` with zero lockout timer and re-engage once energy passes minimum threshold.
- [x] **Size-Tiered 1-Split Asteroid Field Terrain (`js/game/asteroid.js`, `js/game/renderer.js`, `js/game/game.js`):** Indestructible Giant Monoliths + destructible Fractured Rocks that show progressive cracks and split cleanly once into 2 drifting chunks; toggleable `ASTEROID FIELD` / `OPEN SPACE` in Skirmish and always active in Convoy routes.
- [x] **3-Freighter Convoy Escort Mission & Sector Radar (`js/game/game.js`, `js/game/ai.js`, `js/game/renderer.js`, `js/game/hud.js`):** 3 Hauler MK-I Freighters escorted to a defended Starbase Sanctuary, playable from BOTH `ESCORT` and `RAID` sides (`3m` Quick / `10m` Full routes), with top Convoy Telemetry Bar and bottom-right Sector Radar.

---

# Phase 3B — Complete 10-Weapon Tier 2 Medium Warship Roster

**Target Milestone:** Add the remaining 6 Tier 2 Medium Warship weapons (completing 5 Medium Energy / 5 Medium Kinetic-Explosive under strict `1.5x / 0.75x`, Exact Size Only).

### Remaining 6 Medium Weapons
- [x] **Particle Lance** (Energy — Anti-Shield: `0.42s` prism convergence charge -> instant `1,400m` blinding flash beam).
- [x] **Multi-Arc Chain Cannon** (Energy — Anti-Shield: mid-range `480m` heavy lightning jumping across up to 5 hostile ships & missiles).
- [x] **Heavy Plasma Mortar** (Energy — Anti-Shield: large unstable energy shell erupting into an `82m` shield-shock splash wave).
- [x] **Heavy Rotary Cannon** (Kinetic — Anti-Hull: `0.65s` spool-up into blistering `13 rps` shell storm with real `±7.7°` ballistic spread).
- [x] **Heavy Siege Torpedo** (Explosive — Anti-Hull: giant `28-HP` armored homing warhead with massive `112m` blast; takes Flak or sustained fire to intercept).
- [x] **MLRS Rocket Barrage** (Explosive — Anti-Hull: rapid 6-warhead ripple salvo carpeting a corridor in smoke & explosions).

---

# Phase 3C — 6x Frigate (`Aegis MK-I`) w/ Rotating Medium Turrets & Broadsides

**Target Milestone:** Scale up to a `6.0x` Frigate (`frigate_mk1`, `mass: 1800`, 9 rotating turrets = 4 Medium Dorsal/Broadside + 5 Small PD), generalized interactive Warship Blueprint Refit, Broadside-Aware Frigate AI, Frigate Dogfight & Convoy support, and final complete Phase 3 playable HTML artifact.

### Checklist
- [x] **`6x` Frigate Chassis & Presets (`js/data/ships.js`):** `frigate_mk1` (`Aegis MK-I`, `scale: 6.0`, `radius: 108`, `mass: 1800`, `maxHull: 1450`, `maxEnergy: 320`, `52/s` regen, 9 Starsector turret mounts: `dorsal_fore`, `dorsal_mid`, `broad_port`, `broad_stbd`, `pd_bow_port`, `pd_bow_stbd`, `pd_aft_port`, `pd_aft_stbd`, `pd_stern`) + 4 `FRIGATE_PRESETS` (`broadside_brawler`, `lance_escort`, `siege_artillery`, `siphon_fortress`) & `cloneFrigatePresetMounts`.
- [x] **Generalized Interactive Warship Blueprint Refit & Matchups (`index.html`, `styles.css`, `js/game/hud.js`, `js/game/game.js`):**
  - [x] 6 Dogfight/Skirmish matchups (`1v1 Fighter`, `1v1 Corvette`, `1v3 Squadron`, `3v1 Raid`, `1v1 Frigate`, `Frigate vs 2 Corvettes`).
  - [x] Convoy Escort Ship Selector upgraded to `FIGHTER | CORVETTE | FRIGATE` playable on both `ESCORT` and `RAID`.
  - [x] Interactive Blueprint Canvas generalized for both `3x` Corvette and `6x` Frigate (9 clickable turret sockets with translucent firing-arc wedges, `MIRROR PAIRS`, `AUTO FLOOR 0%/25%/50%`, dynamic hull presets, 10 Medium / 10 Small Exact-Size Inspector, and live Subsystem Stats Strip).
- [x] **Epic `6x` Frigate Rendering, Camera Zoom & Broadside AI (`js/game/renderer.js`, `js/game/ai.js`, `js/game/particles.js`, `js/engine/camera.js`, `js/game/ship.js`):**
  - [x] Dedicated `_drawFrigateHull` twin-prow capital warship hull, broadside sponsons, raised command citadel, 4 heavy engine nozzles, rotating twin-barrel Medium turrets + Small PD turrets, scaled capital explosions, `0.48` default Frigate camera zoom, and `0.08x–2.0x` zoom range.
  - [x] Broadside-Aware Frigate AI (`_updateFrigate`) maintaining `380–620m` standoff range, obliquely angling hull to fire dorsal & broadside Medium turrets simultaneously, avoiding Giant Monoliths, and firing `LMB`/`RMB` turret groups intelligently.
- [x] **Verification & Final Phase 3 Complete Playable HTML Artifact:** `node --check` on all JS modules, comprehensive Node VM end-to-end verification across all 6 matchups + Convoy Escort/Raid + 20 weapons + rotating broadsides, and self-contained `hullbreaker_phase3_complete.html` artifact.

---

# Phase 6 Preview — 3-Tab Command Deck, Flexible Force Builder & True-to-Scale Planetary Orbit (`PLANETARY ORBIT` Arena)

**Target Milestone:** Preserve the full 3-Tab Command Deck & Flexible Force Builder (`YOUR FORCE vs ENEMY FORCE` + Quick Presets) and deliver a **True-to-Scale `3,200m` Planet (`AURELIA-IV`) with Real Newtonian Gravity Wells** playable in both Dogfight/Skirmish and Convoy Escort, extreme `0.025x` camera zoom-out, curved ballistic projectiles, atmospheric re-entry, horizon occlusion, Orbital Safety AI, and planetary HUD/Sector Radar telemetry.

### Checklist
- [x] **3-Tab Command Deck & Flexible Force Builder (`index.html`, `styles.css`, `js/game/hud.js`, `js/game/game.js`):**
  - [x] `1. MISSION` (Launch-only CTA, 4 Quick Presets, side-by-side `YOUR FORCE` vs `ENEMY FORCE` selectors, `ASTEROID FIELD | OPEN SPACE | PLANETARY ORBIT` arena toggle, and Convoy `ASTEROID BELT | PLANETARY ORBIT` environment toggle), `2. WEAPONS` (live interactive blueprints for 1x Fighter / 3x Corvette / 6x Frigate), `3. SUBSYSTEMS` (live schematic + 6 visual stat bars).
- [x] **True-to-Scale Planet Entity (`js/game/planet.js`):**
  - [x] `HB.Planet` (`radius: 3200`, `atmosphereRadius: 3480`, `gravityWellRadius: 9600`, `mu: 4.6e8`, `sunAngle: -0.68`) compatible with `PhysicsBody.integrate`'s `gravitySources` array, deterministic procedural continents/craters/drifting clouds/nightside city lights, `getAltitude`, `getGravityAccelAt`, `getCircularOrbitSpeed`, `raycastPlanet`, and `HB.PlanetUtils`.
- [x] **Real Newtonian Gravity, Atmosphere Re-Entry, Curved Projectiles & Surface Bounce (`js/engine/physics.js`, `js/engine/camera.js`, `js/engine/audio.js`, `js/game/projectile.js`, `js/game/particles.js`, `js/game/ship.js`, `js/game/game.js`):**
  - [x] Camera `minZoom: 0.025` + 5-tier power-of-4 adaptive tactical grid (`160 → 40960`).
  - [x] Real `F = G * M * m / r²` gravity on all ships and curved trajectories on projectiles (`1.85x` ballistic/plasma/ordnance, `0.55x` Railgun, `1.2x` Swarm) with smooth nose-follow and clean planetary surface detonation/burn-up.
  - [x] Upper atmosphere drag (`< 280m`), fiery bow plasma shock arcs & re-entry particle streaks, continuous procedural re-entry hiss/rumble SFX, and safe surface impact bounce (`24–58` hull dmg, `0.45s` cooldown).
  - [x] Planetary horizon occlusion for Focus Laser, Particle Lance, Siphon Tether, Arc Lightning, Multi-Arc, Repulsor Cone, Railgun charge sightlines, AUTO turrets, and AI LOS.
- [x] **Orbital Arenas, Orbital Safety AI & Planetary Telemetry (`js/game/asteroid.js`, `js/game/ai.js`, `js/game/renderer.js`, `js/game/hud.js`):**
  - [x] `generateOrbitalRing` (6 Giant Monoliths + 14 1-Split Fractured Rocks curving along `750–1,450m` altitude) and curved orbital slingshot Convoy routes around `AURELIA-IV` toward an Orbital Starbase.
  - [x] Orbital Flight Safety in `FighterAI` & `FreighterAI` (smooth radial-outward + tangential climb below `540m` + ventral station-keeping for Convoy Freighters).
  - [x] Procedural planet renderer (`_drawPlanets`), live `ALT / GRAVITY` HUD telemetry + pulsing `LOW ALTITUDE · ATMOSPHERE` alert, player gravity chevron, and curved planetary horizon + atmosphere ring on Sector Radar.
- [x] **Verification & Self-Contained Playable Artifact (`hullbreaker_phase4_planet.html`):**
  - [x] `node --check` on all 17 JS files, comprehensive Node VM end-to-end simulation & orbital physics verification, and verified self-contained playable HTML artifact.

---

# Strategy-Gamer UX & Tactical Depth Upgrade (Pass 1 & Pass 2)

**Target Milestone:** Elevate HULLBREAKER with zero-clutter strategy-gamer tactical tools, smooth first-minute Fighter onboarding, analytical weapons budgeting, Convoy wave & raid cues, collapsible keybinds, and 6-stat post-match breakdown — delivered in a strict-CSP 100% plain inline JS playable HTML artifact (`hullbreaker_phase4_tactical.html`).

### Pass 1 — Combat Tactical Tools & Allied Fleet Orders
- [x] **Manual Target Lock (`Tab` / `Shift+Tab` / `R` / Middle-Click / Click-in-Pause):** Pulsing hostile corner brackets, locked target telemetry header (`LOCKED [TAB]`), and clean auto-fallback on target destruction.
- [x] **First-Order Target Lead Pip & Nose Bore-Sight:** Live intercept lead diamond pip computed from player projectile speed + relative velocity, plus subtle fixed-hardpoint nose bore-sight guide for Fighters and bow-mounted Corvettes.
- [x] **Transparent Tactical Pause (`P`) vs. Pause Menu Modal (`Esc`):** Non-blocking pill banner (`TACTICAL PAUSE`) keeping the battlefield live, zoomable, and click-to-lockable while paused.
- [x] **Toggleable In-Battle Weapon Range & Turret Arcs (`V` / `[V] ARCS`):** Clean range rings and rotating turret arc wedges on-demand during combat (and auto-shown during Tactical Pause).
- [x] **3-Key Allied Fleet Commands (`1` FOLLOW / `2` ENGAGE / `3` FOCUS TARGET):** Floating command strip (hidden in solo 1v1, visible with 1+ allied combat ships), tactical AI order execution, radio chirp SFX, and callout confirmation.

### Pass 2 — Onboarding, Analytical Armory, Convoy Cues & Match Breakdown
- [x] **Smooth First-Minute Onboarding:** Default landing on `1v1 FIGHTER DUEL` (`Kestrel · Fighter`, `Plasma Cannon` + `Autocannon`, Asteroid Field) synced across initial HTML and `Game`/`HUDController` state; persistent `CYAN · 1.5x SHIELD / 0.75x HULL` vs. `AMBER · 1.5x HULL / 0.75x SHIELD` Combat Law pill bar on `2. WEAPONS` + unobtrusive micro-legend in the bottom-center Command Strip.
- [x] **Analytical Weapon Stat Pills & Live Reactor Load vs. Regen Bar (`js/game/hud.js`):** Pure `computeWeaponMetrics(w)` helper powering crisp `DMG`, `DPS`, `RANGE`, `DRAW`, and `SHD/HULL` stat pills across all 20 weapons, plus a live dual-marker **Reactor Energy Budget Bar** (`SUSTAINABLE` / `HEAVY DRAW` / `OVERDRAW`) comparing `LMB`/`RMB`/`AUTO` draw against effective subsystem-scaled Reactor Regen for Fighter, Corvette, and Frigate.
- [x] **Convoy Next-Wave Countdown & RAID Objective Pointers:** Live `NEXT WAVE M:SS` / `FINAL APPROACH` countdown badge inside `#convoy-hud` in `ESCORT` mode (`world.convoy.nextWaveTimer`), plus on-screen amber target rings and off-screen pulsing amber `TARGET · CONVOY` diamond chevrons in `RAID` mode.
- [x] **Collapsible Bottom Keybind Strip (`H` / `[H] KEYS`) & 6-Stat Match Breakdown:** Top-left `[H] KEYS` toggle + `H` shortcut during `PLAYING`/`TACTICAL_PAUSE` with clean non-overlapping bottom bar layout, plus 3×2 post-match breakdown (`DURATION`, `HULL DAMAGE`, `SHIELD DRAINED`, `SHIELD BLOCKED`, `ORDNANCE CLEARED`, `FLEET SURVIVORS`).
- [x] **Strict-CSP Verification & Final Plain-JS Playable Artifact (`hullbreaker_phase4_tactical.html`):** Zero `new Function(`, zero `eval(`, zero base64/inflate compression, `node --check` across all 17 JS modules, and strict-CSP VM verification suite passing.


