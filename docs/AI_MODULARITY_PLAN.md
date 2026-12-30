# BITTER ORBIT — AI Modularity Refactor Plan

**Status:** Engineering Design & Migration Plan (Pre-Implementation)
**Target Directory:** `js/ai/` (classic ordered browser scripts, zero bundler, strict-CSP safe)
**Baseline Commit Context:** Core-15 Weapon Pass + 10-Level Pilot Skill Ladder (`v0.19.22`)

---

## Executive Summary

BITTER ORBIT's combat AI has evolved organically from a Phase 1 Fighter dogfighter into a **4,230-line monolithic controller** (`js/game/ai.js` + prototype mixin `js/ai/ai_warship.js`) wrapped awkwardly by `js/game/neural_pilot.js`. During the Core-15 weapon rebalance and 10-level pilot skill calibration (`overnight_ai_balance_report.md`, 6,430 matches), this architecture produced three compounding failure modes:

1. **Non-monotonic 10-level ladders (8 total Elo inversions)** caused by ~25 scattered skill-threshold `if` branches embedded inside tactical routines.
2. **Exploitable steering (100% win rates for reverse-backpedal and max-range kiting bots)** caused by deeply nested `if/else` angle overrides and sequential `lerpAngle` blending.
3. **Uncoordinated multi-ship battles** where Bombers trickle into Flak screens one-by-one and Corvettes lack dynamic escort screening or focus-fire coordination.

This document specifies a **4-layer modular AI architecture** (`FleetDirector` → `Sensors` → `Gunnery` / `Context Steering` / Role `Brains` → single monotonic `SkillFilter`, orchestrated by a thin `ShipAIController`) and a **bottom-up, CAP-first incremental migration plan**: a lean 3-phase shared foundation (`Sensors` + `Gunnery`, `SkillFilter`, `Context Steering`), followed by **interleaved class-by-class vertical slices** (`4A/5A` Fighter CAP → `4B/5B` Strike Package → `4C/5C` Layered Screen → `4D/5D` Battle Line & Flankers → `5E` Flagships, Objectives & Faction Doctrines), concluding with **Phase 6** (`NeuralBrain` plugin & legacy cleanup). Every phase and slice keeps `node tools/run_tests.js` (7/7), `tools/build_standalone.js` (strict-CSP), `tools/balance/pilot_ladder_sim.js`, and `tools/balance/overnight_balance_pass.js` green.

---

## 1. Current State Audit

### 1.1 File Inventory & Symbol Ownership

| File | Lines | Size | Exported Symbols (`window.Hullbreaker.*`) | Current Responsibilities |
|---|---:|---:|---|---|
| `js/game/ai.js` | 2,651 | 104.3 KB | `FighterAI`, `ShipAI`, `FreighterAI`, `StationAI`, `AI_SKILL_PROFILES`, `PILOT_TIER_LEVEL_RANGES`, `FIGHTER_PILOT_LEVELS`, `PILOT_SKILL_LEVELS`, `rollFighterPilotLevel`, `rollPilotSkillLevel`, `getFighterPilotProfile`, `getPilotSkillProfile`, `isLeveledCombatClass`, `AI_STEERING_TUNING` | Monolithic `FighterAI` constructor & state; 10-level skill table; target acquisition; LOS, asteroid/starbase avoidance, ally separation, planet orbital safety; lead math + turret noise; hardcoded 42-weapon `_getPreferredRange` & 30-weapon `_pickBestSlot`; escort tether; steering modifiers; Fighter 1v1 combat loop; `FreighterAI`; `StationAI`; `aimAndFireDefensiveAI`. |
| `js/ai/ai_warship.js` | 1,579 | 73.9 KB | `AIWarship` (`{ methods }`) + **mutates `HB.FighterAI.prototype`** via `Object.assign` | `_updateWarshipShieldPosture` (`[Q]` 3-state power shift), `_updateCorvette` (Corvette + Destroyer + Cloak ambush), `_updateFrigate` (Frigate + Cruiser broadside flip & orbit), `_updateSecondaryBankAI` (MMB capacitor & PD), `_updateCapitalRaider` (3-phase Fighter/Bomber anti-capital slashing pass). |
| `js/game/neural_pilot.js` | 375 | 15.2 KB | `NeuralPilot`, `createShipAI` | 18→16→7 `tanh` MLP (423 floats); `findTrainedGenome` (Fighter-only lookup in `HB.Data.NEURAL_PILOT_WEIGHTS`); instantiates a full `this.helper = new HB.FighterAI(...)` delegate; owns the global `HB.createShipAI` factory. |
| `js/data/neural_weights.js` | — | 163.3 KB | `Data.NEURAL_PILOT_WEIGHTS` | 20 trained weapon weight entries (strictly asserted as `length === 20` in `tools/build_standalone.js`). |

**Combined `FighterAI` surface:** **4,230 lines (178.2 KB)** sharing one god-class prototype across all 6 combat classes (`Fighter`, `Bomber`, `Corvette`, `Destroyer`, `Frigate`, `Cruiser`).

### 1.2 Runtime & Tooling Integration Points

| Consumer | Exact Integration Contract |
|---|---|
| `js/game/game.js` | `_spawnShip` (L1136) pushes `this._createAI(sh, o.aiOpts)` into `this.world.ais`. `_createAI` (L1192–1223) resolves `difficulty`, `skillLevel`, `levelRange`, `useNeural`, and delegates to `HB.createShipAI`. `_fixedUpdate` (L2196–2234) builds `fleetCtx` and ticks every `this.world.ais[i].update(dt, ships, projectiles, asteroids, convoy, planets, fleetCtx)` at 60 Hz. |
| `js/modes/game_missions.js`, `js/modes/game_campaign_events.js`, `js/modes/game_diplomacy_targeting.js` | Push `new HB.StationAI(...)`, `new HB.FreighterAI(...)`, `new HB.FighterAI(...)`, and `this._createAI(...)` into `world.ais`; resolve `world.enemyAI` by matching `ais[i].ship === world.enemy`. |
| `js/game/hud.js` (L3227–3264, L3379) & `js/game/telemetry.js` (L536–539) | Read `world.enemyAI.skillLevel`, `world.enemyAI.isNeural`, `world.enemyAI.state`, and `world.enemyAI.difficulty` to render `enemy-skill-badge` (e.g. `NEURAL ACE L10`) and telemetry logs. |
| `js/game/playtest.js` (L790–815) | Creates `this.playerAI = HB.createShipAI(player, { role: 'skirmish', skillLevel: 10, difficulty: 'veteran' })` for Playtest Autopilot. |
| `tools/build_standalone.js` (L44–196) | Inlines every `<script src="...">` from `index.html` in order (`scriptCount >= 18`), runs strict-CSP VM trap (`eval`/`Function` throw `EvalError`), and asserts: `HB.NeuralPilot`, `Object.keys(HB.Data.NEURAL_PILOT_WEIGHTS).length === 20`, ACE skirmish sets `game.world.enemyAI.isNeural === true` and `enemy-skill-badge` contains `'NEURAL ACE'`, and VETERAN sets `isNeural === false`. |
| `tools/lib/headless.js` (L133–291) | Dynamically parses `<script src="...">` tags from `index.html` (excluding `js/main.js`), executes them in order in `'sandbox'` or `'global'` Node VM realms, and deterministically seeds `HB.RNG.seedSim(seed)`. |
| `tools/run_tests.js` (L714–734) | W3 regression directly instantiates `new HB.FighterAI(ship)` and calls `ai._computePlanetSafety([planet])`, asserting `Planet.getGravityAccelAt` is invoked and `res.active === true`. |
| `tools/balance/pilot_ladder_sim.js`, `overnight_balance_pass.js`, `balance_v3_suite.js`, `evolve_pilot.js`, `evolve_worker.js` | Call `HB.createShipAI`, `new HB.FighterAI(...)`, `HB.getPilotSkillProfile`, and inspect `ai.skillLevel`, `ai.isNeural`, and `world.ais`. |

### 1.3 Structural Pain Points Diagnosed from Core-15 + 10-Level Calibration

Empirical evidence from `tools/balance/overnight_ai_balance_report.md` (2026-12-28, 6,430 matches) exposes five root architectural defects:

1. **Monolithic `FighterAI` + Prototype Mixin (`ai.js` + `ai_warship.js`):**
   - `FighterAI.constructor` initializes ~20 class-specific state fields (`orbitDir`, `broadsideSide`, `flipCommitTimer`, `passPhase`, `passOffset`, `jinkTimer`, `_slotReadyHold`, `_secCapCharging`, `warshipFireDelayTimer`, etc.) regardless of hull class.
   - `FighterAI.update` acts as a tangled dispatch router calling `_updateFrigate`, `_updateCorvette`, `_updateCapitalRaider`, or inline Fighter logic, while `ai_warship.js` reaches back into `this._computeTurretAimPoint`, `this._applySteeringModifiers`, and `this._commitControls`.
   - Hardcoded weapon tables are duplicated across `_getPreferredRange()` (42 `if/else` branches, `ai.js` L949–991), `_pickBestSlot()` (~30 branches, `ai.js` L1557–1622), `_findBestInterceptSlot()`, and per-class firing tolerance switches.

2. **Scattered Skill-Threshold Branches Causing Elo Inversions:**
   - Skill scaling is smeared across **25+ conditional gates** inside tactical code (`shieldSkill >= 0.35 / 0.40 / 0.42 / 0.50`, `secSkill >= 0.45 / 0.52 / 0.55`, `jinkSkill >= 0.20 / 0.25 / 0.35 / 0.40 / 0.45`, `antiKite >= 0.45 / 0.60`, `interceptSkill >= 0.35`, `apexDuelist`, `warshipFireSlack`, `aimTolScale`).
   - Because crossing a threshold toggles a discrete tactic (e.g. shield-flipping off-axis at `shieldSkill >= 0.50`, diverting MMB capacitor to PD at `secSkill >= 0.52`, jinking off aim-line at `jinkSkill >= 0.35`), mid-ladder levels often perform *worse* than the level below them:
     - **Bomber 1v1 ladder:** **3 Elo inversions** (L5 `1222` → L6 `1214`; L7 `1217` → L8 `1212` → L9 `1209`), plus Bomber anti-Frigate strike non-monotonicity (L4 `62.5%` vs L5–L7 `25–31%`).
     - **Corvette 1v1 ladder:** **2 Elo inversions** (L1 `1057` → L2 `1009` → L3 `990`).
     - **Frigate 1v1 ladder:** **3 Elo inversions** (L3 `1195` → L4 `1122`; L6 `1217` → L7 `1191`; L9 `1289` → L10 `1264`).

3. **Brittle Nested `if/else` Steering & Sequential `lerpAngle` Overrides:**
   - Tactical loops compute a single scalar `desiredAngle` inside deep `if/else` cascades, then sequentially distort it through `_applyEscortTether` → `_applySteeringModifiers` (asteroid avoidance `lerpAngle` → ally separation `lerpAngle` → planet climb `lerpAngle`).
   - Conflicting steering vectors cancel into dead zones or jitter, and pursuit logic brakes or orbits instead of canceling Newtonian lateral drift and closing aggressively on receding targets.
   - Measured exploit failures in `overnight_ai_balance_report.md` Block 5:
     - `Fighter ReverseBackpedal [Auto+Rkt]` vs Mirror: **100.0%** (20/20) vs Vet L6 and **100.0%** (20/20) vs Ace L10 (gate `<= 55%`).
     - `Fighter MaxRangeKiter [Auto+Int]` vs Shrapnel Brawler: **85.0% / 100.0%** (gate `<= 62%`); vs Mirror: **90.0% / 95.0%** (gate `<= 55%`).
     - `Fighter OrbitSpam` & `FaceTankRam`: **95–100% draws** stalling at 858–1285m.
     - `Corvette MaxKiter [Auto+Int]` vs Shrapnel Corvette: **95.0% / 100.0%** (gate `<= 68%`); `Corvette SpinShield`: **75.0%** vs Vet L6 (gate `<= 50%`).
     - `Frigate MaxRangeKiter [Rail]` vs Plasma Frigate: **100.0% / 100.0%** at ~1,300m (gate `<= 68%`).
     - `2x Bomber ThermiteSniper` vs Vet L6 Corvette: **75.0%** (gate `<= 60%`).

4. **Zero Team / Squadron Coordination:**
   - Every ship's AI evaluates `ships` independently each tick with no team blackboard.
   - Bombers trickle sequentially into intact Flak/PD screens instead of coordinating simultaneous multi-vector strike releases.
   - Multi-ship fleets split fire across different targets instead of focusing down shield-collapsed hulls, and Corvettes lack dynamic threat-axis escort screening for Capitals/Freighters.

5. **`NeuralPilot` Wrapper Coupling & Duplicated Perception:**
   - `NeuralPilot` instantiates an entire `this.helper = new HB.FighterAI(...)`, duplicates incoming-projectile threat scanning (L144–157) and slot-readiness loops (L163–177), and for shieldless Fighters literally executes `this.helper.update(...)` first and post-blends `y[0..2]` with `neuralBlend` (currently `0.0` at Lv 8–10, meaning the MLP evaluates 423 weights per tick solely to satisfy `isNeural` while duplicating perception work).
   - `createShipAI` lives inside `js/game/neural_pilot.js` instead of a dedicated AI controller/factory module.

---

## 2. Target 4-Layer Modular Architecture

```mermaid
flowchart TD
    Game["Game._fixedUpdate (60 Hz)"] --> L0

    subgraph L0["Layer 0: Team Coordinator (2–5 Hz)"]
        FD["js/ai/fleet_director.js\nFleetDirector (per team)\nCAP Elements · Wave Sync · Picket Screen · Battle Line · Doctrines"]
    end

    L0 -->|"FleetDirective (soft, read-only)"| Ctrl

    subgraph Ctrl["Orchestrator & Factory"]
        SC["js/ai/controller.js\nShipAIController + HB.createShipAI"]
    end

    Ctrl --> L1

    subgraph L1["Layer 1: Per-Ship Perception (60 Hz, zero-alloc)"]
        SEN["js/ai/sensors.js\nSensorSnapshot\nTarget Kinematics · Kiter Detect · LOS · Threats · Shields/Slots"]
    end

    L1 -->|"SensorSnapshot"| L2

    subgraph L2["Layer 2: Ace-Level Tactics & Shared Actuators (ZERO skill branches)"]
        direction LR
        Brains["Role Brains (js/ai/brains/)\n• fighter_brain.js\n• bomber_brain.js\n• corvette_brain.js (Corv + Dest)\n• capital_brain.js (Frig + Cruis)\n• support_brains.js (Freighter + Station)\n• neural_brain.js (optional plugin)"]
        GUN["js/ai/gunnery.js\nUnified Newtonian Lead · Arcs · MMB PD"]
        STR["js/ai/steering.js\n16-Vector Context Steering"]
        Brains <--> GUN
        Brains <--> STR
    end

    L2 -->|"RawIntent (optimal Lv 10)"| L3

    subgraph L3["Layer 3: Single Monotonic Skill Filter (Lv 1–10)"]
        SF["js/ai/skill_filter.js\nAim Wander · Lead Scale · _slotReadyHold\nmaxTurnCmd · MMB Duty Cycle · Decision Cadence"]
    end

    L3 -->|"ship.controls"| Ship["HB.Ship (Physics & Weapons)"]
```

### Design Invariants

1. **Strict Separation of Tactics and Skill:** Layer 0 (`FleetDirector`), Layer 1 (`Sensors`), and Layer 2 (`Gunnery`, `Steering`, `Brains`) contain **zero `skillLevel` / `this.skill` conditionals**. Every brain always computes optimal Ace-level (Lv 10) intent. All Lv 1–10 humanization lives strictly inside Layer 3 (`SkillFilter`).
2. **Safety Rails Never Degrade with Skill:** Planetary orbital climb, asteroid/starbase collision avoidance, and mine evasion are enforced in Layer 2 Context Steering danger masks and are **exempt** from Layer 3 turn/throttle attenuation.
3. **Soft Directive / Priority Override:** Layer 0 (`FleetDirector`) never micromanages throttles, turns, or weapons. Every Brain treats `FleetDirective` as a soft utility/anchor bias strictly subordinate to local survival and combat reflexes (`Planet/Obstacle Survival > Lethal Dodge/Parry > Local Opportunistic Shot > Fleet Directive`).
4. **Zero Hot-Path Allocations:** `SensorSnapshot`, `ContextMap` (`Float32Array(16)`), `RawIntent`, and `FleetDirective` are pre-allocated per controller / team and mutated in place each tick.
5. **Deterministic Simulation:** Every stochastic choice uses `HB.RNG.sim()` / `HB.RNG.simRange()` exclusively (never `Math.random()`, `Date.now()`, or `performance.now()`).

---

### Layer 0 — `js/ai/fleet_director.js` (`HB.AI.FleetDirector`)

Runs **once per active team (`player`, `enemy`, `union`) at 4 Hz** (`updateInterval = 0.25s`, team-staggered phase offset so teams never update on the same tick). Produces a single pre-allocated, read-only `FleetDirective` per ship. It is built **incrementally across Slices 4A/5A → 5E**, starting strictly as a CAP-only Fighter coordinator before adding Bomber sync, Corvette picket screens, Capital battle lines, and Faction Doctrines.

#### `FleetDirective` Contract

```js
// Pre-allocated per ship inside FleetDirector; overwritten in-place at 4 Hz (zero alloc)
FleetDirective = {
  groupId,          // Squadron / element / flight ID (e.g. 'cap_el_0', 'strike_0', 'line_0')
  posture,          // 'CAP' | 'ESCORT_SWEEP' | 'STAGE' | 'STRIKE_GO' | 'PICKET' | 'BATTLE_LINE' | 'FLANK' | 'RELIEF' | 'FREE'
  anchorX,          // World X of soft formation / screen / staging / battle-line anchor
  anchorY,          // World Y of soft formation / screen / staging / battle-line anchor
  anchorVx,         // Anchor velocity X (matched via Steering.addVelocityMatch for moving formations)
  anchorVy,         // Anchor velocity Y
  leashRadius,      // Elastic tether radius (u); zero pull inside, progressive spring beyond
  stationWeight,    // [0..1] Soft Context Steering pull toward anchor when outside leashRadius
  focusTarget,      // Recommended hostile ship (anti-dogpile capped & vulnerability scored), or null
  focusWeight,      // [0..1] Utility bonus for engaging focusTarget vs local target of opportunity
  preferredBearing, // Desired approach/flank/pincer bearing (rad), or null if unconstrained
  holdFireUntilSync,// Boolean: suppress long-range ordnance salvo until wave/missile saturation sync fires
  protectee         // Friendly ship/convoy/station being screened or escorted, or null
};
```

#### Strict "Soft Directive / Priority Override" Rule

Every Layer 2 Brain **must** enforce this strict 4-tier priority ladder on every 60 Hz tick:

```text
1. Planet / Obstacle Survival   (planet climb, asteroid/starbase/mine Context Steering danger masks)
      >
2. Lethal Dodge / Parry         (incoming torpedoes/railguns/beams, MMB PD intercept, urgent shield angle)
      >
3. Local Opportunistic Shot     (clear bore-sight kill shot, close-range self-defense, immediate wingman peel)
      >
4. Fleet Directive              (anchorX/Y elastic leash, focusTarget bias, preferredBearing, holdFireUntilSync)
```

- **Why this matters:** Ships never fly robotically in rigid parades, never ignore a lethal torpedo to hold formation, and never pass up a point-blank kill while transiting to a rally point. Conversely, whenever a ship is not in immediate danger or mid-shot, `anchorX/Y`, `anchorVx/Vy`, `leashRadius`, and `stationWeight` naturally pull squadrons back into cohesive bubbles, picket rings, and pincers.

#### Incremental Sub-Systems (Rolled Out Bottom-Up Across Slices 4A/5A–5E)

| Sub-System (Slice) | Logic | Primary `FleetDirective` Fields Used |
|---|---|---|
| **Fighter CAP & Team Sensor Picture** *(4A/5A)* | Maintains a shared team threat picture; projects a **threat-axis CAP bubble** anchored to the fleet flagship/core (`anchorX/Y`, `anchorVx/Vy`, elastic `leashRadius`); pairs Fighters into **2-ship elements** (`groupId`) with **"Clear My Six"** wingman peeling; enforces **anti-dogpile** target caps (`maxAttackers`) and **2v1 bracketing** (`preferredBearing`) when outnumbering a target. | `groupId`, `posture` (`'CAP'`), `anchorX/Y`, `anchorVx/Vy`, `leashRadius`, `stationWeight`, `focusTarget`, `focusWeight`, `preferredBearing`, `protectee` |
| **Bomber Wave Sync & Fighter Role Split** *(4B/5B)* | Groups Bombers targeting the same capital into a strike flight (`groupId`); stages ready Bombers (`STAGE`) for up to `3.5s` (`holdFireUntilSync = true`) until `>= 2` are staged or timeout, then flips to `STRIKE_GO` with split pincer bearings (`preferredBearing`) to saturate Flak/PD. Splits allied Fighters between **Defensive Anti-Bomber CAP** (`'CAP'`) and **Offensive Bomber Escort Sweep** (`'ESCORT_SWEEP'`). | `groupId`, `posture` (`'STAGE' \| 'STRIKE_GO' \| 'ESCORT_SWEEP'`), `preferredBearing`, `holdFireUntilSync`, `focusTarget`, `protectee` |
| **Inner Threat-Axis Picket Ring** *(4C/5C)* | Assigns Corvettes to an **inner picket ring** (`posture: 'PICKET'`) along the dominant hostile strike axis inside the outer Fighter CAP bubble, with tight anti-chase `leashRadius` and elevated `stationWeight` so Corvettes do not get baited off-screen by kiting Fighters. | `posture` (`'PICKET'`), `anchorX/Y`, `anchorVx/Vy`, `leashRadius`, `stationWeight`, `protectee`, `focusTarget` |
| **Battle Line & Crossfire Flankers** *(4D/5D)* | Assigns Frigates lateral **Battle Line** slots (`posture: 'BATTLE_LINE'`) with non-overlapping spacing and dynamic anchor handoff when a lead ship falls; assigns Destroyers **crossfire flank bearings** `75–110°` off the Battle Line (`posture: 'FLANK'`, `preferredBearing`). | `posture` (`'BATTLE_LINE' \| 'FLANK'`), `anchorX/Y`, `anchorVx/Vy`, `leashRadius`, `preferredBearing`, `focusTarget` |
| **Flagship Pace, Shield Relief, Objectives & Faction Doctrines** *(5E)* | Pace-gates fleet advance to Cruiser speed (`162 u/s`) via `anchorVx/Vy`; rotates shield-stripped capitals to `posture: 'RELIEF'` behind fresh hulls; synchronizes Cruise Missiles (`flanker_missiles` / `macross_swarm`) with Bomber `STRIKE_GO` via `holdFireUntilSync`; drives Convoy split-raid/perimeter and Station Capture `<35%` suppression hold; applies **Faction Doctrine** weight profiles (`Treaty`, `Concord`, `Farline`, `Union`). | All fields (`posture: 'RELIEF'`, `anchorVx/Vy`, `holdFireUntilSync`, `stationWeight`, `leashRadius`, `focusWeight`) |

**Fallback Behavior:** In 1v1 duels or headless harnesses that do not instantiate `FleetDirector`, `fleetCtx.director` is `null` and every Brain falls back cleanly to autonomous target acquisition (`posture = 'FREE'`) with zero behavior breakage.

---

### Layer 1 — `js/ai/sensors.js` (`HB.AI.Sensors`)

Computes a reusable `SensorSnapshot` once per ship per tick (shared across Steering, Gunnery, Role Brain, and `NeuralBrain`).

```js
// Pre-allocated per ShipAIController; overwritten in-place by Sensors.update(snap, ...)
SensorSnapshot = {
  // Self kinematics & health
  selfSpeed, energyRatio, boostRatio, hullRatio,
  hasShield, hasQuadShields, isCloaked, cloakElapsed,
  isCharging, isBeaming, isTethering,
  offlineMountCount, bowOnline, hasBowSlots,
  // Per-arc shield & armor state (front/left/right/rear)
  quadRatio: { front, left, right, rear },
  quadDown:  { front, left, right, rear },
  quadHitT:  { front, left, right, rear },
  armorRatio:{ front, left, right, rear },
  // Hardware-ready slots (pure cooldown/energy/heat — NO skill hold applied here)
  slotHardwareReady: Uint8Array(MAX_SLOTS),

  // Primary target kinematics & anti-kite telemetry
  target, dx, dy, dist, angleToTarget, relBearing, enemyFacingRel,
  radSpd,            // + closing, - separating along LOS
  latSpd,            // tangential relative speed
  targetOutSpd,      // target velocity component away from us
  targetSpeed,
  targetExposedArc,  // 'FRONT' | 'LEFT' | 'RIGHT' | 'REAR'
  targetShieldUp,    // facing us
  targetTurtling,    // high_shields or near-stationary quad warship
  isKiting,          // smoothed EMA: targetOutSpd > 35 && dist > preferredRange * 0.88
  isBackpedaling,    // smoothed EMA: targetOutSpd > 25 && |enemyFacingRel| < 0.65 (facing us while reversing!)
  kiteConfidence,    // [0..1]
  clearLOS,          // checked against both planets & asteroids

  // Threats & environment
  incomingThreat,    // closest urgent projectile { projectile, timeToHit, distance, threatAngle, interceptable }
  inboundHomingCount,
  inboundHeavyHoming,
  inboundDirectClose,
  mineHazard,        // nearest path-blocking hostile Drift Mine
  targetChargingAtUs,
  targetBeamingUs,
  planetSafety,      // { active, climbAngle, urgency, forceBoost, emergency } via Planet.getGravityAccelAt
  nearbyHostiles780,
  nearbyEcmThreat,
  escortCtx          // null unless allied [1] ESCORT or convoy escort
};
```

**Key Consolidation Wins:**
- `Sensors.computePlanetSafety(ship, planets, out)` preserves the exact `Planet.getGravityAccelAt(x, y, _gravScratch)` call tested by `tools/run_tests.js` W3 regression.
- `isBackpedaling` and `isKiting` use a 0.35s EMA filter on `targetOutSpd` + `enemyFacingRel`, giving Fighter, Corvette, and Capital brains reliable, jitter-free detection of `ReverseBackpedal` and `MaxRangeKiter` bots.
- `NeuralBrain` consumes `SensorSnapshot` directly to fill its 18-float input vector — eliminating its duplicate projectile and slot loops.

---

### Layer 2 — Shared Actuators & Per-Role Tactical Brains

All Layer 2 modules operate at **pure Ace (Lv 10) rationality** — zero references to `skillLevel` or `this.skill`.

#### 2A. `js/ai/gunnery.js` (`HB.AI.Gunnery`)

| Function | Responsibility |
|---|---|
| `computeLeadPoint(ship, target, weaponDef, outPt, opts)` | **Single unified Newtonian intercept solver.** Respects `weaponDef.aiNoLead`, instant beams (`fireMode === 'flash_lance' \| 'beam' \| projectileSpeed >= 5000`), `weaponDef.aiLeadSpeed \|\| weaponDef.projectileSpeed`, and `weaponDef.inheritVelocityFactor` (default `0.25`). Uses 2-iteration intercept (`t1 = d / v`, `t2 = d(p1) / v`, clamped to `[0, 1.5]`) and returns **exact noise-free** world point `{ x, y, leadTime, noLead }`. Skill lead scaling and aim wander are NOT applied here (they happen in Layer 3). |
| `getPreferredRange(ship)` | Data-driven calculation using `weaponDef.aiPreferredRange` (with clean fallback formula from `weaponDef.range`, `fireMode`, and hull-class standoff scale), eliminating the 42-branch `if/else` table in `ai.js`. |
| `pickBestSlot(ship, sensors, projectiles)` | Scores manual weapon slots using weapon tags (`isIon`, `ionFiresThroughShields`, `isBreacher`, `isShieldDisruptor`, `isMine`, `fireMode`, `range`, target arc & shield state, hardware readiness) without `weaponSmartWeight` hacks. |
| `evaluateMountFire(ship, slot, sensors, target)` | Shared per-mount firing legality check: range, LOS (for beam/tether/flash_lance), shield gating (Ion/Breacher/Disruptor), special weapon triggers (`decoy`, `tractor`, `ppd`, `spinal_siege`, `missile_storm`, `plasma_torpedo`), mount arc & alignment tolerance (`fixedPodLaunch` + `baseTol`). Returns `{ wantsFire, aimPt, slotIndex, group }`. |
| `solveSecondaryBank(ship, sensors, allShips, projectiles, outSec)` | Unified MMB Capacitor & Point Defense solver: Priority 1 meet-point intercept of inbound ordnance (`inheritVelocityFactor`-accurate, heavy-torpedo priority during close duels), Priority 2 close strike craft + pre-slew tracking, Priority 3 offensive shield-pin with ordnance-aware capacitor reserve. Outputs exact Ace aim point + `wantsFire` (Layer 3 applies burst duty cycle & turret noise). |
| `aimAndFireDefensiveAI(ship, allShips, projectiles, planets)` | Shared defensive gunnery helper for Freighters and Orbital Stations. |

#### 2B. `js/ai/steering.js` (`HB.AI.Steering`)

Replaces nested `if/else` heading overrides and sequential `lerpAngle` blending with **16-vector Context Steering**:

- **Precomputed Ring:** 16 unit vectors (`DIR_X[16]`, `DIR_Y[16]`, `DIR_ANG[16]`, step `22.5°`), plus two reusable `Float32Array(16)` maps (`interest`, `danger`) per solver.
- **Composable Map Builders:**
  - `addSeek(map, angle, weight, falloff)` — directional interest lobe (`max(0, dot)^falloff * weight`).
  - `addVelocityMatch(map, ship, wantVx, wantVy, weight)` — Newtonian delta-V interest (cancels unwanted lateral drift cleanly!).
  - `addOrbit(map, ship, target, desiredRange, orbitDir, weight)` — smooth tangent + radial spring for Fighters, Corvettes, and Broadside Capitals.
  - `addAntiKitePursuit(map, ship, sensors, preferredRange, weight)` — **explicit counter to `ReverseBackpedal` and `MaxRangeKiter`**: when `sensors.isBackpedaling || sensors.isKiting`, computes a lead-intercept velocity vector `(target.vx, target.vy) + LOS * closingSpd` with a subtle `±0.22 rad` off-nose approach angle (closing distance fast while spoiling the backpedaler's straight-line bore sight) and signals full thrust + afterburner boost.
  - `addObstacleDanger(danger, ship, asteroids, starbase)` — projects look-ahead capsule onto each nearby rock/starbase and masks obstructed angular bins (`danger[i] = max(danger[i], urgency)`), naturally producing smooth tangent detours around clusters instead of fighting `lerpAngle`.
  - `addPlanetDanger(danger, interest, ship, planetSafety)` — masks planet-inward bins proportional to `planetSafety.urgency` and adds tangential-climb interest; under `emergency`, hard-masks all inward bins (`danger = 1.0`) and forces boost.
  - `addMineDanger(danger, ship, projectiles)` & `addSeparationDanger(danger, ship, allShips)` — cleanly avoids Drift Mines and sibling hulls without canceling combat headings.
  - `addEscortTether(interest, ship, anchorX, anchorY, anchorVx, anchorVy, leashRadius, stationWeight)` — elastic spring back toward `FleetDirective` CAP/picket/formation anchor with velocity matching outside `leashRadius` (zero pull inside the bubble).
- **Resolution (`resolve(interest, danger, ship, outCmd)`):**
  1. Compute `net[i] = interest[i] * (1 - clamp(danger[i], 0, 1))`.
  2. If `max(net) < 0.05` (boxed in by planet + rocks), fall back to minimum-danger bin (`argmin(danger[i])`).
  3. Find winning bin `k*` and apply circular 3-point parabolic interpolation (`net[k*-1], net[k*], net[k*+1]`) for continuous sub-degree `desiredAngle` (zero 22.5° quantization wobble).
  4. Project desired velocity / interest vector onto ship forward heading to produce smooth `thrust` (`[-1, 1]`) and `boost` recommendation.

#### 2C. Per-Role Tactical Brains (`js/ai/brains/`)

Every Brain implements one clean contract and enforces the **Priority Override ladder** (`Planet/Obstacle Survival > Lethal Dodge/Parry > Local Opportunistic Shot > Fleet Directive`):
```js
class RoleBrain {
  constructor(ship, options) {}
  /** Populate rawIntent at optimal Ace (Lv 10) capability. Zero skill checks allowed. */
  think(dt, sensors, fleetDirective, gunnery, steering, rawIntent) {}
}
```

| Module | Hull Classes | Core Tactical Behavior |
|---|---|---|
| `js/ai/brains/fighter_brain.js` *(Slice 4A/5A)* | `Fighter` | Agile dogfighting: flank/rear seeking via Context Steering; **anti-backpedal / anti-kiter pursuit** when `sensors.isBackpedaling \|\| sensors.isKiting`; missile & Drift Mine interception; Railgun/beam/orb perpendicular jinks; Drift Mine kiting if equipped; slashing capital-raider sub-tactic vs warships/bastions; **CAP-first fleet behavior** honoring `anchorX/Y` elastic leash, 2-ship element "Clear My Six" peeling, 2v1 bracketing (`preferredBearing`), Defensive Anti-Bomber `'CAP'` vs. Offensive `'ESCORT_SWEEP'`, and allied `[1] ESCORT`. |
| `js/ai/brains/bomber_brain.js` *(Slice 4B/5B)* | `Bomber` | Decoupled from Fighter 1v1! Runs the 3-phase anti-capital strike state machine (`SETUP -> STRIKE -> EGRESS`) integrated with `FleetDirector` wave sync (`STAGE` hold up to `3.5s` with `holdFireUntilSync` → synchronized pincer `STRIKE_GO` on `preferredBearing` → afterburner `EGRESS`). Preserves Strike Bay burst commitment, lateral jinking against enemy turret charges/beams, and adds a clean **anti-peer dogfight stance** in Bomber 1v1 duels. |
| `js/ai/brains/corvette_brain.js` *(Slice 4C/5C + 4D/5D)* | `Corvette`, `Destroyer` | Prow-hunter positioning with Context Steering drift cancellation; bow-arc-safe flank shield angling (capped to `0.70 rad` for Gunboat Corvettes so twin autocannons keep tracking); anti-kiter **High Engines** pursuit (`[Q]` posture); Submarine Cloak Field ambush cycle (cloak → tangent break → stern `+40%` alpha volley); **Inner Threat-Axis Picket Ring** (`'PICKET'`) with anti-chase tether discipline for Corvettes, and **crossfire flank bearings** (`75–110°` off the Battle Line, `'FLANK'`) for Destroyers; MMB secondary bank via `Gunnery.solveSecondaryBank`. |
| `js/ai/brains/capital_brain.js` *(Slice 4D/5D + 5E)* | `Frigate`, `Cruiser` | Naval broadside warship AI: **utility-scored Port vs Starboard selection** (`shieldRatio`, `armorRatio`, `bankReady`, `offlineFrac`) with hysteresis `flipCommitTimer` (prevents 180° shimmy); centripetal broadside orbit + **closing broadside tack with High Engines** when `sensors.isKiting` (countering `Frigate MaxRangeKiter [Rail]`); utility-scored `[Q]` 3-state power shift (`high_engines` / `balanced` / `high_shields`); Battle Line lateral spacing (`'BATTLE_LINE'`), Cruiser pace-gated advance (`162 u/s`), damaged-ship shield-relief rotation (`'RELIEF'`), special weapon alignment & Cruise Missile saturation sync (`flanker_missiles` / `macross_swarm` via `holdFireUntilSync`); MMB secondary bank via `Gunnery.solveSecondaryBank`. |
| `js/ai/brains/support_brains.js` *(Slice 4D/5D)* | Freighters, Stations, Satellites | Cleanly houses `FreighterBrain` (route waypoints, Convoy perimeter compatibility, sibling separation, ventral orbital stabilizer forces, `Gunnery.aimAndFireDefensiveAI`) and `StationBrain` (stationary/rail defensive fire). |
| `js/ai/brains/neural_brain.js` *(Phase 6)* | `Fighter` (Ace skirmish plugin) | Refactored `NeuralPilot` MLP (18→16→7 `tanh`, 423 floats) consuming `SensorSnapshot` directly, writing steering/fire proposals into `RawIntent`, and sharing Context Steering safety rails + Layer 3 `SkillFilter` without instantiating `FighterAI`. **Inherits `FleetDirector` CAP anchor/target directives outside close dogfight range**, handing off smoothly to the MLP once engaged in close-range dogfighting. |

---

### Layer 3 — `js/ai/skill_filter.js` (`HB.AI.SkillFilter`)

**The single monotonic Lv 1–10 "Humanizer" filter.** Receives Ace-level `RawIntent` from Layer 2 and transforms it into final `ship.controls` using **strictly monotonic curves** across Levels 1–10 (Rookie 1–3, Veteran 4–7, Ace 8–10):

| Humanizer Dial | Lv 1 (Rookie) | Lv 5 (Veteran) | Lv 10 (Ace) | Mechanical Effect (Strictly Monotonic) |
|---|---:|---:|---:|---|
| `aimErrorRad` / `turretAimErrorRad` | `0.46 / 0.56 rad` | `0.215 / 0.26 rad` | `0.00 / 0.00 rad` | Smooth band-limited sinusoidal wander added to fixed-gun heading and turret `aimWorldX/Y`. |
| `leadFactor` | `0.10` | `0.56` | `1.00` | Interpolates between raw target position (`0.0`) and exact Newtonian lead point (`1.0`) uniformly across primary, secondary, and MMB PD. |
| `fireReactionDelay` (`_slotReadyHold`) | `1.35s` | `0.58s` | `0.00s` | Per-slot post-ready reaction timer after weapon cooldown finishes (scaled `0.62×` rapid / `1.0×` mid / `1.55×` heavy); replaces legacy `fireCooldownSlack` / `warshipFireSlack`. |
| `maxTurnCmd` & `turnGain` | `0.50` / `1.45` | `0.74` / `2.74` | `1.00` / `4.50` | Caps PD steering turn rate during combat (**bypassed during `planetSafety.emergency` or imminent obstacle avoidance** so Lv 1 ships never crash). |
| `secBankDuty` (MMB burst duty cycle) | `0.26` | `0.58` | `1.00` | Modulates active firing duty over a 2.4s cycle + turret aim noise, scaling MMB DPS & PD effectiveness smoothly without disabling PD mid-ladder. |
| `decisionInterval` (tactical cadence) | `0.65s` (~1.5 Hz) | `0.24s` (~4 Hz) | `0.00s` (60 Hz) | Rate-limits discrete tactical state transitions (`[Q]` power posture shifts, broadside side flips, target switches, jink reversals) so lower-skill pilots react slower like humans rather than executing different branching logic. |

**Why this guarantees 0 Elo inversions:** Every level `K+1` executes the *exact same optimal tactical Brain* as level `K`, strictly improving aim accuracy, lead precision, trigger reaction time, turn authority, MMB duty cycle, and tactical decision latency. There are zero step-function feature switches that can unexpectedly trade DPS for defensive spins at an intermediate level.

---

### Orchestrator & Factory — `js/ai/controller.js` (`HB.AI.ShipAIController`, `HB.createShipAI`)

- Introduced in **Slice 4A/5A** alongside `fighter_brain.js` and CAP-only `fleet_director.js`. Owns per-ship pre-allocated buffers (`sensors`, `steeringCtx`, `rawIntent`, `skillFilterState`) and routes each hull class to its migrated Brain (`Fighter`, `Bomber`, `Corvette`/`Destroyer`, `Frigate`/`Cruiser`, `Freighter`, `Station`, or `NeuralBrain` plugin when `allowNeural && findTrainedGenome(...)`). During intermediate Slices `4A–4C`, any hull class whose Brain has not yet been extracted seamlessly falls through to legacy `FighterAI` (which already consumes Phases 1–3 shared `Sensors`, `Gunnery`, `SkillFilter`, and `Steering`).
- Update pipeline (60 Hz):
  1. Early-out on dead ship (`zeroControls`).
  2. Handle unalerted enemy patrol (`enemyAlerted === false`).
  3. Run **Layer 1**: `HB.AI.Sensors.update(this.sensors, dt, this.ship, shipsOrTarget, projectiles, asteroids, convoy, planets, fleetCtx)`.
  4. Pull **Layer 0** directive: `const directive = fleetCtx && fleetCtx.getDirective ? fleetCtx.getDirective(this.ship) : null`.
  5. Run **Layer 2**: `this.brain.think(dt, this.sensors, directive, HB.AI.Gunnery, this.steering, this.rawIntent)`.
  6. Run **Layer 3**: `this.skillFilter.apply(dt, this.ship, this.sensors, this.rawIntent)` → writes `ship.controls`.
  7. Sync public diagnostic properties (`this.state`, `this.currentTarget`, `this.broadsideSide`).
- Preserves backwards-compatible exports: `HB.createShipAI`, `HB.FighterAI`, `HB.ShipAI`, `HB.FreighterAI`, `HB.StationAI`, `HB.NeuralPilot`, and `ShipAIController.prototype._computePlanetSafety` (delegating to `HB.AI.Sensors.computePlanetSafety`).

---

## 3. Script Load Order & Strict-CSP / Headless Compatibility

### 3.1 Namespace & Lint Conventions

Every new file under `js/ai/` follows the repository's classic IIFE pattern (matching `eslint.config.mjs`: `ecmaVersion: 2022`, `sourceType: 'script'`, `BROWSER_GLOBALS`):

```js
(function (global) {
  'use strict';
  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  HB.AI = HB.AI || {};
  HB.AI.Brains = HB.AI.Brains || {};
  // ... module implementation (zero eval, zero new Function, zero ES imports)
})(window);
```

### 3.2 Exact `index.html` Script Load Order (Final State After Phase 6)

Inserted in `index.html` directly after `js/game/planet.js` (L1786) and before `js/game/campaign.js` (L1790):

```html
  <script src="js/game/asteroid.js?v=10"></script>
  <script src="js/game/planet.js?v=8"></script>

  <!-- Modular 4-Layer AI Subsystem (Layer 0 -> Layer 1 -> Layer 2 -> Layer 3 -> Orchestrator) -->
  <script src="js/ai/fleet_director.js?v=1"></script>
  <script src="js/ai/sensors.js?v=1"></script>
  <script src="js/ai/gunnery.js?v=1"></script>
  <script src="js/ai/steering.js?v=1"></script>
  <script src="js/ai/skill_filter.js?v=1"></script>
  <script src="js/ai/brains/fighter_brain.js?v=1"></script>
  <script src="js/ai/brains/bomber_brain.js?v=1"></script>
  <script src="js/ai/brains/corvette_brain.js?v=1"></script>
  <script src="js/ai/brains/capital_brain.js?v=1"></script>
  <script src="js/ai/brains/support_brains.js?v=1"></script>
  <script src="js/ai/brains/neural_brain.js?v=1"></script>
  <script src="js/ai/controller.js?v=1"></script>

  <script src="js/game/campaign.js?v=22"></script>
```

*(During Phases 1–3, shared modules are inserted immediately **before** `js/game/ai.js`, `js/ai/ai_warship.js`, and `js/game/neural_pilot.js` so legacy callers seamlessly consume extracted primitives. Starting in Slice 4A/5A, `fleet_director.js`, per-role `brains/*.js`, and `controller.js` load in final order and take over hull classes slice-by-slice while delegating unmigrated classes to legacy `FighterAI` until Phase 6 retires the old files. After each edit, run `node tools/bump_versions.js` to keep `?v=` cache-busters synced.)*

### 3.3 Zero-Change Compatibility with `build_standalone.js` & `headless.js`

- **`tools/build_standalone.js`:**
  - Dynamically matches every `<script src="..."></script>` in `index.html` (L44) and inlines them uncompressed in exact order — **0 changes required**.
  - `scriptCount` increases from 56 to ~65 (`>= 18` check passes).
  - Strict-CSP VM trap (`eval`/`Function` throw `EvalError`) passes because all `js/ai/*.js` modules are plain classic IIFEs.
  - All hard assertions remain satisfied:
    - `HB.Data.NEURAL_PILOT_WEIGHTS` keeps all 20 entries (`js/data/neural_weights.js` untouched).
    - `HB.NeuralPilot` remains exported (as a thin alias/subclass configuring `ShipAIController` with `NeuralBrain`).
    - Ace Fighter skirmish instantiates a controller with `isNeural === true` and HUD badge containing `'NEURAL ACE'`.
    - Veteran skirmish instantiates a controller with `isNeural === false`.
- **`tools/lib/headless.js`:**
  - `getIndexScripts()` dynamically reads `index.html` script tags (L133–138) — **0 changes required**.
  - Worker-thread scripts (`pilot_ladder_sim.js`, `overnight_balance_pass.js`) pass `loadScriptSources()` via `workerData` automatically.
  - Because `HB.RNG.sim()` is seeded inside `loadGame` / `reseed`, using `HB.RNG.sim()` exclusively guarantees bit-exact headless determinism across both `'sandbox'` and `'global'` realms.

---

## 4. Bottom-Up, CAP-First Incremental Migration Plan

Every phase and vertical slice is intentionally scoped to **1 PR**, playable in-game, reversible via `git revert`, and verified against both core test suites and quantitative headless simulation gates before starting the next step.

### Phases 1–3: Lean Shared Runway

> **Lean Scope / Anti-Overbuilding Guardrail (Phases 1–3):** Phases 1–3 **only** extract and build the shared primitives strictly needed to keep existing tests (`7/7`) green, achieve **0 Elo inversions** across the 10-level ladders, clear all **Block 5 exploit gates**, and establish smooth **16-vector Context Steering**. Do **not** build speculative warship fleet logic, formation state machines, faction doctrines, or premature `FleetDirector` abstractions during Phases 1–3. All team coordination enters bottom-up starting in Slice 4A/5A (Fighter CAP) where it can be immediately playtested and quantitatively benchmarked.

#### Phase 1 — Extract `js/ai/gunnery.js` + `js/ai/sensors.js`

- **Goal:** Pure structural extraction with **zero intentional gameplay delta**. Establish Layer 1 perception and Layer 2 gunnery primitives while shrinking `ai.js` and `ai_warship.js`.
- **Files Created:**
  - `js/ai/sensors.js` (`HB.AI.Sensors`: `createSnapshot`, `update`, `acquireTarget`, `computePlanetSafety`, `computeObstacleAvoidance`, `computeAllySeparation`, `hasClearLOS`, `findIncomingThreat`, `findMineHazard`, `computeEscortContext`, plus kiter/backpedaler EMA fields).
  - `js/ai/gunnery.js` (`HB.AI.Gunnery`: `computeLeadPoint`, `isInstantBeamWeapon`, `getPreferredRange`, `pickBestSlot`, `findBestInterceptSlot`, `evaluateMountFire`, `solveSecondaryBank`, `aimAndFireDefensiveAI`).
- **Files Modified:** `index.html` (add two `<script>` tags before `js/game/ai.js`), `js/game/ai.js` & `js/ai/ai_warship.js` (delegate duplicated methods to `HB.AI.Sensors` and `HB.AI.Gunnery`; keep `FighterAI.prototype._computePlanetSafety` as a 1-line delegate for W3 test compatibility).
- **Rollback:** Revert single commit; no external interfaces changed.
- **Verification Gate:**
  - `node tools/run_tests.js` → **7/7 PASS** (including W3 `_computePlanetSafety` and Strict-CSP bundle).
  - `npx eslint js/ tools/` → **0 errors**.
  - `node tools/balance/pilot_ladder_sim.js --class=fighter --duels=1` → matches baseline within noise.

---

#### Phase 2 — Extract `js/ai/skill_filter.js` (Eliminate Scattered Skill Thresholds)

- **Goal:** Move `FIGHTER_PILOT_LEVELS` (1–10), `PILOT_TIER_LEVEL_RANGES`, `AI_SKILL_PROFILES`, and all humanizer mechanics into `js/ai/skill_filter.js`. Strip all ~25 scattered skill-threshold branches (`shieldSkill >= ...`, `secSkill >= ...`, `jinkSkill >= ...`, `antiKite >= ...`, `interceptSkill >= ...`, `apexDuelist`) from tactical code in `ai.js` and `ai_warship.js`.
- **Files Created:**
  - `js/ai/skill_filter.js` (`HB.AI.SkillFilter`, re-exporting legacy `HB.PILOT_SKILL_LEVELS`, `HB.FIGHTER_PILOT_LEVELS`, `HB.AI_SKILL_PROFILES`, `HB.getPilotSkillProfile`, `HB.rollPilotSkillLevel`, `HB.isLeveledCombatClass`).
- **Key Changes:**
  - Remove `turretAimErrorRad` noise and `leadFactor` scaling from `gunnery.js` (gunnery returns exact Ace lead points; `SkillFilter.apply` scales lead and injects wander).
  - Replace `fireCooldownSlack` / `warshipFireSlack` with unified per-slot `_slotReadyHold` (`fireReactionDelay`).
  - Add smooth tactical `decisionInterval` cadence gate in `SkillFilter` (governing `[Q]` posture flips, broadside swaps, and jink reversals monotonically from Lv 1 → Lv 10).
  - Keep safety-rail turn/thrust overrides exempt from `maxTurnCmd` / `throttleScale`.
- **Files Modified:** `index.html`, `js/ai/gunnery.js`, `js/game/ai.js`, `js/ai/ai_warship.js`.
- **Verification Gate:**
  - `node tools/run_tests.js` → **7/7 PASS**.
  - `node tools/balance/pilot_ladder_sim.js --class=all --duels=2` → **0 Elo inversions** across Fighter, Bomber, Corvette, and Frigate ladders (down from 8 inversions); tier randomizer **PASS** across all 4 classes.

---

#### Phase 3 — Extract `js/ai/steering.js` (Context Steering + Anti-Kite / Anti-Backpedal Fixes)

- **Goal:** Replace nested `if/else` angle overrides and `_applySteeringModifiers` sequential `lerpAngle` chains with 16-vector Context Steering. Close all remaining Block 5 kiting/backpedaling exploits.
- **Files Created:**
  - `js/ai/steering.js` (`HB.AI.Steering`: 16-vector ring, pre-allocated `ContextSolver`, `addSeek`, `addVelocityMatch`, `addOrbit`, `addAntiKitePursuit`, `addObstacleDanger`, `addPlanetDanger`, `addMineDanger`, `addSeparationDanger`, `addEscortTether`, `resolve`).
- **Key Tactical Improvements Enabled by Context Steering:**
  - **Fighters vs `ReverseBackpedal` / `MaxRangeKiter`:** When `sensors.isBackpedaling || sensors.isKiting`, blend lead-intercept velocity matching with a slight oblique offset + boost closure so Fighters close inside Shrapnel/Autocannon range instead of braking at `closeDist`.
  - **Fighters vs `OrbitSpam` / `FaceTankRam`:** Velocity-matched intercept eliminates 1,000m+ infinite orbit draw stalls.
  - **Corvettes vs `MaxKiter` / `SpinShield`:** Continuous High-Engines closing pursuit + angular lead cutting prevents Shrapnel/Gunboat Corvettes from being kited forever.
  - **Frigates vs `MaxRangeKiter [Rail]`:** Closing broadside tack + High-Engines pursuit cuts inside Plasma range while maintaining broadside arc.
- **Files Modified:** `index.html`, `js/game/ai.js`, `js/ai/ai_warship.js` (replace `_applySteeringModifiers` + `_steerToward` cascades with `ContextSolver`).
- **Verification Gate:**
  - `node tools/run_tests.js` → **7/7 PASS**.
  - `node tools/balance/overnight_balance_pass.js --block=degenerate --exploit-runs=20` → all Block 5 exploit gates **PASS** (and `ShieldEdgeTurner` skilled human proxy remains `>= 35%` viable).
  - `node tools/balance/pilot_ladder_sim.js --class=all --duels=1` → **0 Elo inversions** preserved.

---

### Interleaved Phases 4 & 5: Class-by-Class Vertical Slices

Instead of splitting all 6 ship brains in a vacuum and bolting a monolithic `FleetDirector` on afterward, Phases 4 and 5 are interleaved into **five bottom-up vertical slices** starting with Fighter CAP. Each slice extracts a class Brain and adds *only* the `FleetDirector` logic that class needs, making every PR immediately playable and quantitatively testable against a dedicated headless fleet benchmark.

#### Slice 4A/5A — Fighter CAP (`controller.js` + `fighter_brain.js` + CAP-Only `fleet_director.js`)

- **Goal:** Ship the thin orchestrator, migrate Fighters out of `ai.js`, and prove the `FleetDirective` contract + Priority Override ladder in live Fighter CAP combat before touching Bombers or warships.
- **Files Created:**
  - `js/ai/controller.js` (`HB.AI.ShipAIController`, `HB.createShipAI`; routes Fighters to `FighterBrain` and delegates unmigrated hull classes cleanly to legacy `FighterAI`).
  - `js/ai/brains/fighter_brain.js` (`HB.AI.Brains.FighterBrain` — pure Ace Lv 10 Fighter dogfighting + CAP directive handling under the Priority Override ladder).
  - `js/ai/fleet_director.js` (`HB.AI.FleetDirector` + `HB.AI.FleetCoordinator`, **CAP-only scope** running at 4 Hz per team with staggered offsets).
- **CAP-Only Coordination Mechanics:**
  - **Shared Team Sensor Picture:** Aggregated hostile roster, threat proximity to friendly core/flagship, and active attacker counts.
  - **Threat-Axis CAP Bubble & Elastic Leash:** Anchors CAP Fighters along the dominant hostile vector (`anchorX/Y`, `anchorVx/Vy`, `leashRadius`, `stationWeight`) so Fighters fight freely inside the bubble and spring smoothly back when drawn out.
  - **2-Ship Elements & "Clear My Six" Wingman Peeling:** Pairs Fighters into 2-ship elements (`groupId`); when a wingman is being trailed/engaged, the element mate receives high-priority peel targeting (`focusTarget` + `protectee`).
  - **Anti-Dogpile & 2v1 Bracketing:** Enforces `maxAttackers` caps per hostile Fighter and assigns opposing `preferredBearing` offsets when two allies bracket a single hostile.
- **Files Modified:** `index.html`, `js/game/game.js` (instantiate `this.world.fleetCoordinator` and tick before `world.ais`, passing `getDirective` via `fleetCtx`), `js/game/ai.js` (strip migrated Fighter-only loop), `js/game/neural_pilot.js` (remove duplicate `createShipAI` now owned by `controller.js`, preserve `HB.NeuralPilot`).
- **Verification Gate:**
  - `node tools/run_tests.js` → **7/7 PASS**.
  - `rg -n "skillLevel|\.skill\b" js/ai/brains/ js/ai/steering.js js/ai/gunnery.js js/ai/fleet_director.js` → **0 matches**.
  - `node tools/balance/pilot_ladder_sim.js --class=fighter --duels=2` → **0 Elo inversions**; Fighter Block 5 exploit gates **PASS**.
  - **Dedicated Headless CAP Benchmark Gates:**
    - `4v4 Fighters`: CAP-directed squadron demonstrates 2-ship element cohesion, wingman peeling, anti-dogpile target distribution, and measurable win-rate / survivor advantage vs uncoordinated baseline.
    - `1 Frigate + 2 Fighters vs 4 Fighters`: CAP Fighters hold the threat-axis bubble around the Frigate via elastic leash without suiciding out-of-range, improving Frigate + Fighter survival vs uncoordinated baseline.

---

#### Slice 4B/5B — Strike Package (Fighters + Bombers)

- **Goal:** Decouple Bombers from Fighter 1v1 logic and synchronize multi-Bomber anti-capital waves paired with Offensive Escort Sweeps and Defensive Anti-Bomber CAP.
- **Files Created:**
  - `js/ai/brains/bomber_brain.js` (`HB.AI.Brains.BomberBrain` — 3-phase `SETUP -> STRIKE -> EGRESS` anti-capital strike loop + clean anti-peer dogfight stance for Bomber 1v1 ladders).
- **Files Extended:**
  - `js/ai/fleet_director.js`:
    - **Bomber Wave Sync (`STAGE -> STRIKE_GO`):** Groups alive Bombers targeting the same capital into a strike flight (`groupId`); holds ready Bombers at staging range for up to **`3.5s` max hold** (`holdFireUntilSync = true`) until `>= 2` flight members are staged (or timeout / last survivor), then triggers `posture = 'STRIKE_GO'` with split **pincer bearings** (`preferredBearing`, e.g. `±35°` / `±70°`) to saturate Flak/PD simultaneously.
    - **Fighter Role Split:** Dynamically partitions allied Fighters between **Defensive Anti-Bomber CAP** (`posture: 'CAP'`, prioritizing inbound hostile Bombers) and **Offensive Bomber Escort Sweep** (`posture: 'ESCORT_SWEEP'`, clearing interceptors ahead of friendly Bomber flights).
  - `js/ai/brains/fighter_brain.js` (handle `'CAP'` anti-bomber priority vs `'ESCORT_SWEEP'` forward screen), `js/ai/controller.js` (route `Bomber` to `BomberBrain`), `index.html`, `js/game/ai.js` & `js/ai/ai_warship.js` (remove legacy Bomber paths).
- **Verification Gate:**
  - `node tools/run_tests.js` → **7/7 PASS**.
  - Layer 0 / Layer 2 skill purity `rg` check → **0 matches**.
  - `node tools/balance/pilot_ladder_sim.js --class=bomber --duels=2` → **0 Elo inversions** (both Bomber 1v1 and Bomber Anti-Frigate strike ladder).
  - **Dedicated Headless Strike Package Gates:**
    - `2 Fighters + 2 Bombers vs 2 Fighters + 1 Frigate`: validates Escort Sweep vs Anti-Bomber CAP interplay and coordinated Bomber strike penetration.
    - `3 Bombers vs 1 Frigate`: confirms synchronized pincer `STRIKE_GO` saturation vs Flak/PD and measurable improvement over trickling legacy Bombers.

---

#### Slice 4C/5C — Layered Screen (+ Corvettes)

- **Goal:** Migrate Corvettes into `CorvetteBrain` and establish a two-layer fleet defense where an inner Corvette picket ring cooperates with the outer Fighter CAP bubble.
- **Files Created:**
  - `js/ai/brains/corvette_brain.js` (`HB.AI.Brains.CorvetteBrain` — prow-hunter Context Steering, bow-arc-safe shield angling, High-Engines anti-kite pursuit, Cloak Field ambush cycle, MMB secondary bank via `Gunnery.solveSecondaryBank`, and `'PICKET'` tether compliance).
- **Files Extended:**
  - `js/ai/fleet_director.js`:
    - **Inner Threat-Axis Picket Ring (`posture: 'PICKET'`):** Positions escort Corvettes between the protectee (`Frigate`/`Cruiser`/Convoy) and the dominant incoming strike vector, layered cleanly *inside* the outer Fighter CAP bubble.
    - **Anti-Chase Tether Discipline:** Enforces tighter `leashRadius` and higher `stationWeight` on picket Corvettes so kiting enemy Fighters cannot bait Flak/PD Corvettes away from the capital before enemy Bombers arrive.
  - `js/ai/controller.js` (route `Corvette` to `CorvetteBrain`), `index.html`, `js/ai/ai_warship.js` (strip migrated Corvette logic).
- **Verification Gate:**
  - `node tools/run_tests.js` → **7/7 PASS**.
  - Layer 0 / Layer 2 skill purity `rg` check → **0 matches**.
  - `node tools/balance/pilot_ladder_sim.js --class=corvette --duels=2` → **0 Elo inversions**; Corvette Block 5 exploit gates (`MaxKiter`, `SpinShield`, `2x Bomber ThermiteSniper`) **PASS**.
  - **Dedicated Headless Layered Screen Gate:**
    - `1 Frigate + 1 Corvette + 2 Fighters vs 2 Fighters + 3 Bombers`: confirms outer Fighter CAP + inner Corvette Picket Ring hold anti-chase discipline and measurably blunt synchronized Bomber waves without over-pursuing decoys.

---

#### Slice 4D/5D — Battle Line & Flankers (+ Frigates, Destroyers, Support)

- **Goal:** Complete the Role Brain decomposition by migrating Frigates, Destroyers, Cruisers (base broadside brain), Freighters, and Stations, adding Battle Line geometry and Destroyer crossfire flanking.
- **Files Created:**
  - `js/ai/brains/capital_brain.js` (`HB.AI.Brains.CapitalBrain` — Frigate & Cruiser naval broadside AI: utility-scored Port/Starboard flip with hysteresis, closing broadside tack vs railgun kiters, utility-scored `[Q]` posture, special weapon alignment, MMB PD/secondary bank).
  - `js/ai/brains/support_brains.js` (`HB.AI.Brains.FreighterBrain`, `HB.AI.Brains.StationBrain`).
- **Files Extended:**
  - `js/ai/brains/corvette_brain.js` (activate Destroyer `'FLANK'` crossfire posture alongside Corvette prow-hunter/picket logic).
  - `js/ai/fleet_director.js`:
    - **Frigate Battle Line (`posture: 'BATTLE_LINE'`):** Assigns non-overlapping lateral broadside slots with clean spacing and automatic **anchor handoff** when a lead Frigate is destroyed.
    - **Destroyer Crossfire Flankers (`posture: 'FLANK'`):** Assigns Destroyers off-axis flanking bearings **`75–110°` off the Battle Line** (`preferredBearing`) to force enemy capitals to expose weak quad shields.
  - `js/ai/controller.js` (route all hull classes to their respective Brains; export compat wrappers `HB.FighterAI`, `HB.ShipAI`, `HB.FreighterAI`, `HB.StationAI`), `index.html`, `js/game/ai.js` & `js/ai/ai_warship.js` (reduced to thin deprecated shims until Phase 6).
- **Verification Gate:**
  - `node tools/run_tests.js` → **7/7 PASS**.
  - Layer 0 / Layer 2 skill purity `rg` check → **0 matches**.
  - `node tools/balance/pilot_ladder_sim.js --class=all --duels=2` → **0 Elo inversions** across all 4 ladders; all Block 5 exploit gates **PASS**.
  - **Dedicated Headless Battle Line & Flanker Gate:**
    - `2 Frigates + 1 Destroyer + 2 Corvettes + 2 Fighters` mirror: confirms clean lateral Battle Line spacing without hull stacking/line-of-fire blocking, Destroyer `75–110°` crossfire positioning, and smooth anchor handoff on casualty.

---

#### Slice 5E — Flagships, Objectives & Faction Doctrines (+ Cruisers)

- **Goal:** Layer flagship-scale pacing, defensive shield rotation, multi-class ordnance saturation, mission objective intelligence, faction combat identity, and subtle player legibility onto the complete fleet stack.
- **Files Extended:**
  - `js/ai/fleet_director.js` & `js/ai/brains/capital_brain.js`:
    - **Pace-Gated Advance to Cruiser Speed (`162 u/s`):** When a Cruiser flagship anchors the fleet, clamps forward `anchorVx/Vy` advance speed to `162 u/s` so faster Frigates and Corvettes arrive with the flagship rather than feeding piecemeal.
    - **Damaged-Ship Shield-Relief Rotation (`posture: 'RELIEF'`):** Detects capitals with stripped broadside/front shields and assigns a rear-echelon relief anchor behind fresh friendly hulls while fresh capitals rotate forward to absorb fire.
    - **Cruise Missile + Bomber Saturation Sync:** Coordinates long-range Cruiser/Frigate salvos (`flanker_missiles`, `macross_swarm`) via `holdFireUntilSync` so cruise missiles arrive concurrently with Bomber `STRIKE_GO` waves to overwhelm enemy Flak/PD.
    - **Objective Modes:** Convoy **split-raid / perimeter** tactics (raiders split escorts while strike elements hit freighters; defenders hold layered convoy perimeter) and **Station Capture `<35%` suppression hold** (hold capture perimeter and suppress defenders rather than chasing off-point when station capture drops below 35%).
    - **Faction Doctrine Profiles (`Treaty`, `Concord`, `Farline`, `Union`):** Data-driven `FleetDirector` parameter presets (zero `skillLevel` logic) tuning `stationWeight`, `leashRadius`, Battle Line rigidity, Destroyer flank angle/aggression, Bomber wave spread, and shield-relief threshold so each faction fights with distinct tactical identity.
  - Lightweight **tactical legibility cues** (minimal diegetic/HUD cues in `js/game/hud.js` / renderer surfacing active fleet posture, wave sync, or escort screen intent without UI clutter).
- **Verification Gate:**
  - `node tools/run_tests.js` → **7/7 PASS** (including Convoy Escort, Campaign sorties, Station Capture, and Allied `[1] ESCORT` / `[2] ATTACK` orders).
  - `node tools/balance/overnight_balance_pass.js --block=cross_class` → equal-point fleet matchups (`1/2/3/9/18/27pt`) reviewed with zero regressions.
  - **Dedicated Headless Flagship Fleet Gate:**
    - `27pt+` full fleet mirror (Cruiser flagship + Frigates + Destroyers + Corvettes + Bombers + Fighters): confirms pace-gated `162 u/s` advance cohesion, shield-relief rotation, Cruise Missile + Bomber saturation sync, and distinct Faction Doctrine behavior without degrading performance or determinism.

---

### Phase 6 — Neural Brain Plugin & Legacy Cleanup

- **Goal:** Convert `NeuralPilot` into `js/ai/brains/neural_brain.js` implementing the exact `Brain` interface, delete `this.helper = new HB.FighterAI(...)`, and retire legacy `js/game/ai.js`, `js/ai/ai_warship.js`, and `js/game/neural_pilot.js`.
- **Files Created:**
  - `js/ai/brains/neural_brain.js` (`HB.AI.Brains.NeuralBrain` + `findTrainedGenome`):
    - Reads its 18 input features directly from `SensorSnapshot` (eliminating duplicated threat and slot loops) and evaluates the 423-float `tanh` MLP into `RawIntent`.
    - **CAP Directive Integration:** **Neural Ace Fighters inherit `FleetDirector` CAP anchor/target directives (`anchorX/Y`, `leashRadius`, `focusTarget`, `protectee`) outside close dogfight range**, then hand off seamlessly to the trained neural dogfighting MLP inside close dogfight range while still obeying the **Priority Override ladder**, Context Steering safety rails, and Layer 3 `SkillFilter`.
- **Files Modified / Retired:**
  - `js/ai/controller.js`: exports `HB.NeuralPilot` as a thin constructor subclassing/wrapping `ShipAIController` with `NeuralBrain` (`this.isNeural = true`, `state = 'NEURAL ACE LV K'`), preserving `tools/build_standalone.js` and HUD `NEURAL ACE` badge verbatim.
  - `index.html`: remove `<script src="js/game/ai.js">`, `<script src="js/ai/ai_warship.js">`, and `<script src="js/game/neural_pilot.js">`; add `<script src="js/ai/brains/neural_brain.js">`; run `node tools/bump_versions.js`.
  - Delete retired files: `js/game/ai.js`, `js/ai/ai_warship.js`, `js/game/neural_pilot.js`.
- **Verification Gate:**
  - `node tools/run_tests.js` → **7/7 PASS** (Check 4 Strict-CSP bundle confirms `20/20` Neural weights, `isNeural === true`, `NEURAL ACE` HUD badge, and `isNeural === false` on Veteran).
  - `node tools/balance/pilot_ladder_sim.js --class=all --duels=2` → **0 Elo inversions**, tier randomizer **PASS** across all 4 classes.
  - `node tools/balance/overnight_balance_pass.js --block=all` → full balance + exploit report green.
  - Frame budget micro-benchmark (20-ship fleet battle at 60 Hz) → **< 0.5 ms/tick**.

---

## 5. Verification Gates & Exit Criteria

All exit criteria below are mandatory before declaring the AI modularity refactor complete:

| Category | Verification Command / Audit | Exit Criterion |
|---|---|---|
| **1. Core Test Suite** | `node tools/run_tests.js` | **7/7 suites PASS**: Check 1 JS Syntax, Check 2 CSS Integrity, Check 2b DOM-ID Contract, Check 3 Weapons Spec, Check 4 Standalone Strict-CSP Bundle (`20/20` Neural weights + `NEURAL ACE` badge), Check 5 Headless Unit & Regression (including W3 `_computePlanetSafety`), Check 6 Browser UI & Canvas Smoke. |
| **2. Static Lint & Layer Purity** | `npx eslint js/ tools/` and `rg -n "skillLevel\|\.skill\b" js/ai/brains/ js/ai/steering.js js/ai/gunnery.js js/ai/fleet_director.js` | **0 ESLint errors**; **0 skill references** inside Layer 0 / Layer 2 modules; **0 `Object.assign(*.prototype, ...)`** mixins; no single AI file `> 550` lines. |
| **3. 10-Level Skill Ladder Monotonicity** | `node tools/balance/pilot_ladder_sim.js --class=all --duels=2` | **0 Elo inversions** across all 4 ladders (`Fighter`, `Bomber`, `Corvette`, `Frigate` — down from 8 baseline inversions); Elo spread `>= 220` (L10 − L1) per class; Bomber Anti-Frigate strike ladder monotonically rising from Rookie → Veteran → Ace; Tier randomizer **PASS** on all 4 classes. |
| **4. Degenerate & Exploit Strategy Gates** | `node tools/balance/overnight_balance_pass.js --block=degenerate --exploit-runs=20` | **0 EXPLOIT flags** across both Veteran L6 and Ace L10: `Fighter MaxRangeKiter` (`<= 62%` vs Shrapnel, `<= 55%` vs Mirror), `Fighter ReverseBackpedal` (`<= 55%`), `Fighter OrbitSpam` / `FaceTankRam` (`< 25%` draws & below win gates), `2x Bomber ThermiteSniper` vs Corvette (`<= 60%`), `Corvette MaxKiter` (`<= 68%`), `Corvette SpinShield` (`<= 50%`), `Frigate MaxRangeKiter [Rail]` (`<= 68%`), and `Frigate ShieldEdgeTurner` skilled human proxy remains viable (`>= 35%`). |
| **5. Vertical-Slice Fleet & CAP Gates** | Headless slice benchmarks across Slices `4A/5A → 5E` + `overnight_balance_pass.js --block=cross_class` | Progressive green gates on `4v4 Fighters`, `1 Frigate + 2 Fighters vs 4 Fighters`, `2 Fighters + 2 Bombers vs 2 Fighters + 1 Frigate`, `3 Bombers vs 1 Frigate`, `1 Frigate + 1 Corvette + 2 Fighters vs 2 Fighters + 3 Bombers`, `2 Frigates + 1 Destroyer + 2 Corvettes + 2 Fighters` mirror, and `27pt+` full fleet mirror. |
| **6. 60 Hz Performance Budget** | Headless 20-ship mixed fleet benchmark (10v10: 2 Cruisers, 4 Frigates, 4 Corvettes, 4 Bombers, 6 Fighters + asteroids + active ordnance, 3,600 ticks = 60s sim) | Mean total AI update time **< 0.50 ms/tick** (P99 **< 0.80 ms/tick**) across all 20 ships + `FleetCoordinator`; zero per-tick scratch allocations in `Sensors`, `Steering`, and `FleetDirector`. |
| **7. Headless Determinism** | Run two independent `createHeadlessGame({ seed: 1337 })` 10v10 fleet matches for 1,800 ticks (`dt = 1/60`) across both `'sandbox'` and `'global'` realms | **Bit-identical** ship positions (`x, y, vx, vy, angle`), `hull`, `shields`, and `state` on tick 1,800 (verifying 100% `HB.RNG.sim()` usage and deterministic iteration order). |
| **8. Cache-Buster Hygiene** | `node tools/bump_versions.js --check` | **PASS** after every phase or slice touching `index.html` or `js/ai/**`. |

---

## 6. Risk Register & Mitigations

| Risk | Mitigation |
|---|---|
| **External tools constructing `new HB.FighterAI(ship)` directly** (`balance_v3_suite.js`, `evolve_pilot.js`, `evolve_worker.js`, `run_tests.js`) | Keep `HB.FighterAI` and `HB.ShipAI` exported as thin aliases over `HB.AI.ShipAIController` with `_computePlanetSafety` preserved on the prototype. |
| **Overbuilding Phases 1–3 with speculative fleet infrastructure** | Enforce the **Lean Scope Guardrail**: Phases 1–3 deliver strictly shared perception, gunnery, monotonic `SkillFilter`, and Context Steering primitives; all team coordination begins in Slice 4A/5A (CAP-only) under live headless benchmarks. |
| **Context Steering changing Fighter/Frigate feel or orbit radius** | Tune Context Steering weights in Phase 3 against both `overnight_balance_pass.js --block=degenerate` and `tools/audit_combat_feel.py` so combat pacing, range bands, and `ShieldEdgeTurner` human-proxy viability stay in target ranges. |
| **Rigid or suicidal formation flying from `FleetDirector` orders** | Enforce the strict **Soft Directive / Priority Override** ladder in every Brain (`Planet/Obstacle Survival > Lethal Dodge/Parry > Local Opportunistic Shot > Fleet Directive`) so formation anchors and `holdFireUntilSync` never override survival or clear close-range shots. |
| **Hybrid Brain / Legacy `FighterAI` coexistence during Slices 4A–4C** | `ShipAIController` routes migrated classes to their new Brain and delegates unmigrated classes cleanly to legacy `FighterAI` (already running Phases 1–3 shared modules), keeping every vertical-slice PR green and independently revertible. |
| **Bomber wave sync stalling indefinitely if one Bomber is chased off** | Enforce a strict `3.5s` max staging timeout and trigger `STRIKE_GO` as soon as `>= 2` flight members are staged (or immediately if only 1 Bomber remains alive in the flight). |
| **Strict-CSP or `file://` breakage from modern JS syntax or circular globals** | Strictly use classic IIFEs (`window.Hullbreaker.AI`), enforce top-down dependency order in `index.html` (`fleet_director` → `sensors` → `gunnery` → `steering` → `skill_filter` → `brains/*` → `controller`), and verify with `tools/build_standalone.js` in every phase and slice. |
