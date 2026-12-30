# BITTER ORBIT — Slice 4A/5A: Fighter Combat Air Patrol (CAP) Engineering Design & Test Specification

**Status:** Engineering Design & Validation Spec (Pre-Implementation)
**Parent Plan:** [`docs/AI_MODULARITY_PLAN.md`](AI_MODULARITY_PLAN.md) (Phases 4A & 5A vertical slice)
**Target Runtime:** Classic ordered browser scripts (`window.Hullbreaker.*`, zero bundler, strict-CSP safe, `HB.RNG.sim()` deterministic)
**Primary Deliverables:** `js/ai/fleet_director.js` (CAP core), `js/ai/brains/fighter_brain.js`, `js/ai/controller.js`, and `tools/balance/cap_bench.js`

---

## 1. Scope, Prerequisites & Non-Goals (Anti-Overbuilding)

Slice **4A/5A** delivers the first end-to-end **Team-Coordinated Brain** vertical slice on top of the 4-layer AI architecture defined in `docs/AI_MODULARITY_PLAN.md` (`FleetDirector` → `Sensors` → `FighterBrain` / `Gunnery` / `Steering` → `SkillFilter`). Rather than building every ship class's fleet coordination at once, Slice 4A/5A proves out the `FleetCoordinator` / `FleetDirective` contract, Context Steering composition, and automated headless verification exclusively on **Fighters (`fighter_mk1`)**.

### 1.1 Grounded Physical & Arsenal Envelope (`fighter_mk1`)

All CAP distances, timing windows, and hysteresis thresholds in this spec are derived directly from live production constants in `js/data/ships.js` and `WEAPONS_SPEC.md`:

| Parameter | Live Codebase Value | Source | CAP Design Consequence |
|---|---:|---|---|
| Hull radius / Mass / Hull HP | `r = 22u`, `mass = 100`, `maxHull = 205`, `hasShield = false` | `js/data/ships.js:56-82` | Shieldless glass-cannon; getting tailed for >2s is fatal → fast Clear-My-Six peels matter. |
| Thrust / Retro / Boost accel | `235 u/s²` / `175 u/s²` / `500 u/s²` (`linearDrag: 0.001`) | `js/data/ships.js:66-71` | Deep Newtonian drift; wingmen and CAP springs **must** velocity-match, not just seek position. |
| Max Cruise / Boost speed | `350 u/s` / `540 u/s` (`overspeedDrag: 0.34`) | `js/data/ships.js:72-74` | Traverses `600m` in `1.1–1.7s`; elastic leash ramp needs `~550–650m` stopping/turnback buffer. |
| Turn rate / Turn accel | `maxTurnRate = 2.55 rad/s`, `turnAccel = 17.5 rad/s²` | `js/data/ships.js:77-78` | Full `180°` reversal takes `~1.3s`; peel hysteresis (`2.5s`) prevents 4 Hz turn-thrashing. |
| Small LMB: `ballistic_stream` | Range `750u`, speed `1260 u/s`, pref `460u`, `47 DPS` | `WEAPONS_SPEC.md:94`, `ai.js:977` | Primary dogfight envelope (`450–750u`); tail-threat cone triggers inside `650u`. |
| Small LMB: `shrapnel_cone` | Range `450u`, speed `1120 u/s`, pref `270u`, `39 DPS` | `WEAPONS_SPEC.md:95`, `ai.js:969` | Close-in brawler; CAP inner free-fight bubble (`>= 520m`) preserves full close-range maneuvering. |
| Small RMB: `dumbfire_rocket` | Range `1000u`, speed `240→980 u/s`, pref `380u`, `27 DPS` | `WEAPONS_SPEC.md:96`, `ai.js:978` | 2-stage HE burst; 2v1 `±45°` bracketing forces hostile Fighters to expose flank/rear to rockets. |
| Small RMB: `swarm_missile` | Range `1200u`, speed `260→400 u/s`, pref `470u`, `8 DPS` | `WEAPONS_SPEC.md:97`, `ai.js:984` | Interceptable by CAP wingmen (`defendShip` intercept scan up to `540m` / `460m` of protectee). |
| Protectee shield/hull pads | Corvette `132`, Freighter `228`, Frigate `342`, Destroyer `420`, Cruiser `895`, Bastion `880` | `js/data/ships.js` | CAP offsets and leash distances measure **clearance outside `anchorPad`**, scaling cleanly across all hull classes. |

### 1.2 In Scope for Slice 4A/5A

| File | Responsibility in Slice 4A/5A |
|---|---|
| `js/ai/fleet_director.js` *(new)* | `HB.AI.FleetCoordinator` + `HB.AI.FleetDirector` (CAP core): per-team 4 Hz staggered updates, strict sensor/cloak filtering, CAP anchor ladder, elastic CAP bubble & `stationWeight`, persistent 2-ship elements (and 3-ship Vic for odd counts), Clear-My-Six peel assignment with hysteresis, capacity-capped target sorting (anti-dogpile) & `±45°` 2v1 bracketing, and `[1] ESCORT` / `[2] ATTACK` + `lockedTarget` integration. |
| `js/ai/brains/fighter_brain.js` *(new)* | `HB.AI.Brains.FighterBrain`: pure Layer 2 Ace-level Fighter tactics (**zero `skillLevel`/`.skill` branches**) consuming `SensorSnapshot` + `FleetDirective` through 16-vector Context Steering (`HB.AI.Steering`) and `HB.AI.Gunnery`. |
| `js/ai/controller.js` *(new)* | `HB.AI.ShipAIController` + `HB.createShipAI`: orchestrates `Sensors` → `FleetDirective` → `Brain` → `SkillFilter` for `Fighter` ships; wraps `HB.NeuralPilot` with the CAP spatial handoff rule; keeps non-Fighter classes routing cleanly to existing controllers until Slices 4B/4C. |
| `js/game/game.js` *(minimal hook)* | Instantiate `this.world.fleetCoordinator = new HB.AI.FleetCoordinator()` in `_initMatchEntities()`; tick it once per `_fixedUpdate(dt)` immediately after `_updateSensorDetection(dt)` / `_updateEnemyRadarDetection(dt)` and before the `this.world.ais` loop; pass `getDirective: (ship) => this.world.fleetCoordinator.getDirective(ship)` in `fleetCtx`. |
| `js/game/sim_harness.js` *(minimal hook)* | Support optional `opts.capTeams` (`{ player: true, enemy: true, union: true }`) in `HB.Sim.resetWorldForDuel(game, opts)` for deterministic A/B CAP benchmarking. |
| `js/render/render_tactical.js` *(optional debug overlay)* | When `world.showTacticalArcs` (`[V]`) is enabled, draw subtle low-alpha CAP bubble ring, section link lines, and peel chevrons for friendly Fighters (strictly team-filtered to `player` team). |
| `tools/balance/cap_bench.js` *(new)* | Lightweight headless CAP benchmark & invariant suite (<15s runtime) validating all 4 scenarios, determinism, sensor privacy, and tick latency. |

### 1.3 Explicit Non-Goals (Deferred to Slices 4B/5B+)

To prevent scope creep and keep the slice auditable and reversible:

- **No Bomber Wave Strike Synchronization** (`strikeSyncState`, `STAGE` / `SYNC_GO` orbit holds, multi-axis pincer fan) → deferred to **Slice 4B/5B** (`bomber_brain.js`).
- **No Corvette / Destroyer Inner Picket Screening or Cloak Ambush Coordination** → deferred to **Slice 4B/5B** (`corvette_brain.js`).
- **No Capital Battle Line Formation, Broadside Focus-Fire, or Shield-Rotation Handoff** → deferred to **Slice 4C/5C** (`capital_brain.js`).
- **No Faction-Specific Fleet Doctrines** (Treaty vs. Concord vs. Freehold vs. Union asymmetric CAP tuning) → deferred to **Slice 5D**.
- **No Full Retirement of `js/game/neural_pilot.js` Yet:** Slice 4A/5A wires `NeuralPilot` cleanly into `FleetDirective` via the CAP handoff rule; converting the 423-float MLP into a standalone `js/ai/brains/neural_brain.js` and deleting `neural_pilot.js` stays in **Phase 6** of `AI_MODULARITY_PLAN.md`.
- **No New Player UI Commands or Keybindings:** Reuses existing `[1] ESCORT`, `[2] ATTACK`, `[Tab]` lock target, `[V]` tactical arcs, and `[P]` tactical pause verbatim.

### 1.4 Prerequisites

Slice 4A/5A assumes Layers 1–3 primitives from Phases 1–3 of `docs/AI_MODULARITY_PLAN.md` are present:
- `js/ai/sensors.js` (`HB.AI.Sensors`, `SensorSnapshot` including `isKiting`, `isBackpedaling`, `incomingThreat`, `mineHazard`, `planetSafety`)
- `js/ai/gunnery.js` (`HB.AI.Gunnery`, exact noise-free lead & slot evaluation)
- `js/ai/steering.js` (`HB.AI.Steering`, 16-vector Context Steering `ContextSolver`)
- `js/ai/skill_filter.js` (`HB.AI.SkillFilter`, single monotonic Lv 1–10 humanizer)

---

## 2. `FleetDirective` Pre-Allocated Schema & Team Blackboard

### 2.1 Architecture: `HB.AI.FleetCoordinator` & `HB.AI.FleetDirector`

`js/ai/fleet_director.js` exports two classes under `window.Hullbreaker.AI`:

1. **`FleetCoordinator`** (one instance on `game.world.fleetCoordinator`):
   - Owns three isolated `FleetDirector` instances: `directors.player`, `directors.enemy`, `directors.union`.
   - Exposes `update(dt, world, fleetCtx)`, `getDirective(ship)`, `setTeamEnabled(team, enabled)`, and `reset()`.
   - Supports per-team enable/disable (`enabledTeams = { player: true, enemy: true, union: true }`) for zero-friction A/B testing (`CAP ON` vs. `CAP OFF`).
2. **`FleetDirector`** (one per team):
   - Maintains its own isolated sensor-filtered contact list, element pairing table, target assignment history, peel lock timers, and pre-allocated `FleetDirective` pool.
   - **Never reads another team's `FleetDirector` or unfiltered ship list.**

### 2.2 Exact Update Cadence, Staggering & Determinism

| Property | Specification |
|---|---|
| Update rate | **`4 Hz`** (`UPDATE_INTERVAL = 0.25s`, i.e., every 15 ticks at `dt = 1/60`, or every 7–8 ticks at headless `dt = 1/30`). |
| Team phase stagger | Initialized on `reset()` to staggered accumulators so teams never compute on the same tick in steady state: `player: 0.000s`, `enemy: 0.0833s` (5 ticks @ 60 Hz), `union: 0.1667s` (10 ticks @ 60 Hz). |
| First-tick bootstrap | Each director holds `_bootstrapped = false`. On the first `update()` tick of a match (`simTime === 0`), all enabled teams run a single bootstrap pass immediately so wingmen form sections and hold CAP posture from tick 0 (during `world.launchGraceTimer = 2.0s`), then resume their staggered `0.25s` cadence. |
| Continuous kinematics | Between 4 Hz ticks, `FleetDirective` fields are read-only, EXCEPT `FighterBrain` computes live `dBubble` and `stationWeight` at 60 Hz using live `anchorShip.body.x/y/vx/vy` (when `anchorShip && anchorShip.alive`) projected along the cached threat-axis offset `(anchorOffsetX, anchorOffsetY)`, preventing 250ms lag against fast-moving protectees. |
| Zero hot-path allocations | All scratch arrays (`_allies`, `_fighters`, `_hostiles`, `_attackerCounts`, `_candidateIds`, `_freeFighters`) are pre-allocated on `FleetDirector` construction and cleared via `.length = 0`. `FleetDirective` objects and per-ship memory records (`_shipState`) are pooled in `Map<shipId, obj>` and mutated in-place (reused on reset, never recreated per tick). |
| Strict determinism | All Fighter and Hostile arrays are sorted canonically by `String(sh.id || '')` (matching `_getLivingHostiles()` in `js/modes/game_diplomacy_targeting.js:222`). Every tie-break uses canonical ID order (consuming **0** `HB.RNG.sim()` calls during `FleetDirector.update`, ensuring CAP ON/OFF A/B comparisons do not perturb unrelated RNG consumers and guaranteeing bit-identical runs across `'sandbox'` and `'global'` VM realms). Any future stochastic choice must use `HB.RNG.sim()` exclusively. |
| 1v1 / Solo Fast-Path | If a team has `livingFighters.length <= 1` **and** no active protectee (`anchorType === 'CENTROID' || anchorType === 'NONE'`), `FleetDirector` sets `directive.posture = 'NONE'`, `stationWeight = 0`, `assignedTarget = null`, `peelTarget = null`, `bracketSide = 0` and exits in `< 0.005 ms`. Pure 1v1 Fighter duels experience **zero** CAP interference. |

### 2.3 Team-Filtered Sensor Picture (Zero Omniscience)

Every `FleetDirector` builds its `_hostiles` array strictly through `HB.Targeting.isTargetable` (`js/engine/targeting.js:34-52`), respecting live thermal/EM scanner detection (`_updateSensorDetection` in `js/modes/game_campaign_events.js:1387-1485`) and Cloak Field stealth (`Ship.prototype.isCloakedFrom` in `js/game/ship.js:551-555`):

```js
// Inside FleetDirector._refreshContacts(world)
this._allies.length = 0;
this._fighters.length = 0;
this._hostiles.length = 0;

const ships = world.ships || [];
const diplomacy = world.diplomacy;

for (let i = 0; i < ships.length; i++) {
  const sh = ships[i];
  if (!sh || !sh.alive) continue;

  if (sh.team === this.team) {
    this._allies.push(sh);
    if (sh.def && sh.def.shipClass === 'Fighter' && !sh.isPlayer) {
      this._fighters.push(sh);
    }
    continue;
  }

  // Strict team-filtered hostiles check:
  // - Checks HB.Targeting.isHostileTeam(this.team, sh.team, diplomacy)
  // - Checks !sh.isCloakedFrom(this.team)
  // - Checks sh.detectedByPlayer !== false (for 'player') & sh.detectedByEnemy !== false (for 'enemy')
  // - Skips non-combat neutral orbital bases
  if (
    !HB.Targeting.isTargetable(this.team, sh, diplomacy, {
      requireDetected: true,
      checkCloak: true,
      skipNeutralBases: true
    })
  ) {
    continue;
  }

  // Aravel Union 3rd-team sensor parity (no dedicated detectedByUnion flag in _updateSensorDetection):
  // Require at least one living Union unit within close visual (550m) or unoccluded sensorDetectRange.
  if (this.team === 'union' && !this._canUnionDetect(sh, world)) {
    continue;
  }

  this._hostiles.push(sh);
}

this._fighters.sort(compareShipId);
this._hostiles.sort(compareShipId);
```

> **Invariant:** If an enemy Destroyer engages Cloak Field (`isCloakedFrom(team) === true`) or ducks behind a planet/monolith (`detectedByPlayer === false` / `detectedByEnemy === false`), it immediately vanishes from `_hostiles`, its `assignedTarget` / `peelTarget` references are cleared on the next 4 Hz tick (and invalidated immediately at 60 Hz inside `FighterBrain` via `isTargetable`), and Fighters never receive leaked coordinates.

### 2.4 Exact Pre-Allocated `FleetDirective` Schema

One pre-allocated record per friendly Fighter (keyed by `ship.id` in `FleetDirector._directives`):

```js
/** Pre-allocated per-ship directive mutated in place at 4 Hz by FleetDirector. */
function createEmptyDirective() {
  return {
    // High-level posture for FighterBrain & HUD/telemetry diagnostics
    posture: 'NONE',          // 'NONE' | 'CAP_SCREEN' | 'CAP_INTERCEPT' | 'ESCORT_CLOSE' | 'FREE_ATTACK'

    // CAP Anchor & Elastic Bubble
    anchorType: 'NONE',       // 'NONE' | 'PLAYER' | 'CONVOY' | 'WARSHIP' | 'BASTION' | 'CENTROID'
    anchorShip: null,         // Live protectee Ship ref (or null for CONVOY centroid / CENTROID)
    anchorPad: 0,             // max(anchorShip.body.radius, anchorShip.def.shieldRadius || 0)
    anchorOffsetX: 0,         // Offset from protectee center to CAP bubble center along threat axis
    anchorOffsetY: 0,
    anchorX: 0,               // World CAP bubble center X (recomputed live at 60 Hz if anchorShip moves)
    anchorY: 0,               // World CAP bubble center Y
    anchorVx: 0,              // Anchor velocity X for Newtonian velocity matching
    anchorVy: 0,              // Anchor velocity Y
    threatAxisX: 1,           // Unit vector X from protectee toward dominant hostile threat
    threatAxisY: 0,           // Unit vector Y
    innerFreeRadius: 600,     // Inside this radius from CAP center: stationWeight = 0 (100% free fight)
    outerLeashRadius: 1200,   // Beyond this radius from CAP center: stationWeight -> 1.0 (elastic return)
    surfFreeRadius: 750,      // Clearance outside anchorPad where free combat ends
    surfLeashRadius: 1250,    // Hard clearance outside anchorPad (prevents decoy kiter lure!)
    stationWeight: 0,         // Smoothstep [0..1] computed at 4 Hz and refreshed live at 60 Hz

    // 2-Ship Element (Section) & 3-Ship Vic Formation
    elementId: -1,            // Stable integer element index
    elementRole: 'SOLO',      // 'SOLO' | 'LEAD' | 'WINGMAN' | 'VIC_PORT' | 'VIC_STBD'
    wingmate: null,           // Partner Ship (for WINGMAN/VIC_*: Element Lead; for LEAD: Wingman/VIC_PORT)
    wingmate2: null,          // Second wingman ref only when LEAD of a 3-ship Vic, else null
    formationLocalX: 0,       // Longitudinal cruise offset from Lead (-80m aft)
    formationLocalY: 0,       // Lateral cruise offset from Lead (±165m abreast)
    formationWorldX: 0,       // Cached world cruise slot X
    formationWorldY: 0,       // Cached world cruise slot Y

    // Target Sorting, Anti-Dogpile & Clear-My-Six Peel
    assignedTarget: null,     // Primary sorted hostile Ship ref (respects maxAttackers cap)
    peelTarget: null,         // Urgent hostile Ship ref tailing wingmate/player/protectee (overrides assignedTarget)
    peelProtectee: null,      // Friendly Ship being peeled for (for missile intercept & telemetry)
    peelUrgency: 0,           // [0..1] urgency score of active peel
    focusWeight: 1.0,         // Priority multiplier (boosted on player lockedTarget / wounded hostiles)

    // 2v1 Bracketing
    bracketSide: 0,           // -1 (port pincer) | 0 (1v1 / solo) | +1 (starboard pincer)
    bracketAngleRad: 0,       // ±0.7854 rad (±45°) when 2v1 bracketing, else 0

    // Diagnostics & Freshness
    assignedAttackerCount: 0, // How many friendly Fighters are assigned to this ship's active target
    lastUpdatedTime: 0        // world.matchTime / director sim clock of last 4 Hz write
  };
}
```

**Per-ship persistent hysteresis state** (internal to `FleetDirector`, pre-allocated in `Map<shipId, state>`):
```js
{
  elementId: -1,
  elementRole: 'SOLO',
  sideSign: 1,              // Stable ±1 formation side for 2-ship section
  lastTargetId: null,
  targetHoldTimer: 0,       // Min 1.25s dwell before switching non-peel target
  peelTargetId: null,
  peelProtecteeId: null,
  peelHoldTimer: 0,         // Min 2.50s commit once a Clear-My-Six peel starts
  bracketSide: 0,
  bracketHoldTimer: 0       // Min 2.00s side lock to prevent 2v1 path-crossing
}
```

---

## 3. The 4 Fighter CAP Mechanics (Concrete Tuned Parameters)

### 3.1 Mechanic 1 — CAP Anchor Priority Ladder & Elastic Bubble

#### Anchor Priority Ladder (Evaluated Per Team at 4 Hz)

| Priority | Anchor Type | Selection Condition | `anchorPad` | Patrol Offset (`baseOffset` beyond `anchorPad`) | `innerFreeRadius` | `outerLeashRadius` | `surfFreeRadius` / `surfLeashRadius` |
|---:|---|---|---:|---:|---:|---:|---:|
| **1** | `PLAYER` (`ESCORT_CLOSE`) | `team === player.team` AND `fleetOrder` is `'escort'` or `'follow'` AND `player.alive` | `max(r, shieldR)` (`22` Fighter · `132` Corv · `342` Frig · `895` Cruis) | **`450m`** | `520m` | **`1100m`** | `650m` / `1100m` |
| **2** | `CONVOY` (`CAP_SCREEN`) | `world.convoy?.active` AND team owns `>= 1` living `freighters` | `228m` (`freighter_mk1` shieldR) | **`520m`** | `600m` | **`1200m`** | `750m` / `1250m` |
| **3** | `WARSHIP` (`CAP_SCREEN`) | Heaviest living friendly non-orbital, non-freighter warship (`Cruiser > Destroyer > Frigate > Corvette`; tie-break: higher `hull/maxHull`, then `id`) | `max(r, shieldR)` (`132` Corv · `342` Frig · `420` Dest · `895` Cruis) | **`550m`** *(Corv/Frig)* / **`620m`** *(Dest/Cruis)* | `600m` | **`1200m`** | `750m` / `1250m` |
| **4** | `BASTION` (`CAP_SCREEN`) | Living friendly `world.siege?.bastion`, `world.unionPlatform`, or armed friendly `isOrbitalBase` | `max(r, shieldR)` (`675–880m`) | **`680m`** | `650m` | **`1300m`** | `800m` / `1300m` |
| **5** | `CENTROID` (`FREE_ATTACK`) | Pure-Fighter flight (`>= 2` Fighters, no protectee above, or player in `[2] ATTACK` flying a Fighter with no warships) | `0m` | **`0m`** *(centered on flight)* | `850m` | **`1300m`** | `—` *(uses `outerLeashRadius`)* |

- **Threat-Axis Patrol Vector `(threatAxisX, threatAxisY)`:**
  - For each detected hostile `h` in `_hostiles`:
    - Weight `w = (1 / Math.max(400, dist(protectee, h))) * classThreatMult(h)` where `Bomber = 1.65`, `Fighter = 1.35`, `Corvette = 1.15`, `Frigate+ = 0.85`.
    - Accumulate `sumX += ux * w`, `sumY += uy * w`.
  - Normalize `(sumX, sumY)` and smooth with exponential filter (`alpha = 0.35` per 4 Hz tick) so the CAP bubble glides smoothly around the protectee instead of snapping when a hostile enters sensor range.
  - Fallback when `_hostiles.length === 0`: use protectee velocity heading (if speed `> 40 u/s`) else `protectee.body.angle` (for `CONVOY`, vector toward active convoy waypoint).
  - Resulting CAP bubble center:
    ```js
    const offsetDist = anchorPad + baseOffset; // e.g., Frigate: 342 + 550 = 892m ahead of Frigate center
    anchorOffsetX = threatAxisX * offsetDist;
    anchorOffsetY = threatAxisY * offsetDist;
    anchorX = protecteeX + anchorOffsetX;
    anchorY = protecteeY + anchorOffsetY;
    ```
  - **Physical sanity check (Frigate CAP):** A `frigate_mk1` has `radius = 254`, `shieldRadius = 342`. Placing the CAP bubble center `550m` beyond its shield rim (`892m` from center) stations CAP Fighters squarely in the Bomber intercept zone (`900–1200m` before Thermite Assault Rockets release) while staying well clear of Frigate hull collisions.

#### Continuous `stationWeight` Ramp Curve (Zero Snap-Back Jitter)

Evaluated at 4 Hz in `FleetDirector` and refreshed live at 60 Hz in `FighterBrain`:

```js
const dBubble = HB.Math.dist(ship.body.x, ship.body.y, liveAnchorX, liveAnchorY);
const tBubble = HB.Math.clamp(
  (dBubble - d.innerFreeRadius) / Math.max(1, d.outerLeashRadius - d.innerFreeRadius),
  0,
  1
);

let tSurf = 0;
if (d.anchorShip && d.anchorShip.alive && d.surfLeashRadius > 0) {
  const dSurf = Math.max(0, HB.Math.dist(ship.body.x, ship.body.y, d.anchorShip.body.x, d.anchorShip.body.y) - d.anchorPad);
  tSurf = HB.Math.clamp(
    (dSurf - d.surfFreeRadius) / Math.max(1, d.surfLeashRadius - d.surfFreeRadius),
    0,
    1
  );
}

const t = Math.max(tBubble, tSurf);
// C1-smooth cubic Hermite ramp: 0.0 inside free-fight core -> 1.0 at outer leash
const stationWeight = t * t * (3 - 2 * t);
```

- **Hard Anti-Kite Target Drop Rule:** When `anchorType !== 'CENTROID'` (i.e. defending a Player, Convoy, Warship, or Bastion):
  - A hostile `h` is **eligible** for initial target assignment only if `distToProtecteeSurface(h) <= surfLeashRadius + 150m` (for Frigate: `1400m` beyond shield rim = `1742m` from Frigate center).
  - An **already-assigned** hostile `h` is **dropped immediately** if `distToProtecteeSurface(h) > surfLeashRadius + 50m` AND `h` is moving outward from the protectee (`outSpd > 25 u/s`).
  - Result: A decoy kiter poking inside `1,400m` and then afterburning out to `2,500m` is engaged inside the CAP bubble, cleanly dropped by `~1,550–1,650m` from Frigate center, and the CAP Fighters velocity-match straight back onto the Frigate's threat axis!

---

### 3.2 Mechanic 2 — 2-Ship Elements (Sections), 3-Ship Vic & "Clear My Six"

#### Stable Pairing Algorithm (Anti-Churn)

1. **Preserve Existing Valid Elements:** Keep existing `elementId` and `elementRole` (`LEAD`, `WINGMAN`, `VIC_PORT`, `VIC_STBD`) for every living Fighter whose element still has `>= 2` living members.
2. **Promote on Casualty:**
   - If a 2-ship `LEAD` dies → surviving `WINGMAN` becomes unattached (`SOLO`).
   - If a 2-ship `WINGMAN` dies → surviving `LEAD` becomes unattached (`SOLO`).
   - If a 3-ship Vic `LEAD` dies → `VIC_PORT` promotes to `LEAD`, `VIC_STBD` becomes `WINGMAN` (clean collapse to a 2-ship section).
   - If a 3-ship Vic wingman dies → remaining two become standard `LEAD` + `WINGMAN`.
3. **Greedy Proximity Pairing of Unattached Fighters (`unattached[]` sorted by `id`):**
   - While `unattached.length >= 2`:
     - Take first Fighter `A` (`LEAD`), pick closest remaining unattached Fighter `B` (`WINGMAN`, tie-break canonical `id`). Assign next monotonically increasing `elementId`.
   - **Odd-Count Handling (`unattached.length === 1`):**
     - If at least one 2-ship section exists, attach the lone Fighter to the **nearest 2-ship section** to form a **3-ship Vic**: existing `WINGMAN` becomes `VIC_PORT` (`side = -1`), new Fighter becomes `VIC_STBD` (`side = +1`).
     - If a 4th Fighter later spawns (e.g., reinforcements) while a 3-ship Vic exists, split `VIC_STBD` off to pair with the new Fighter into two clean 2-ship sections.
     - If total team Fighters `=== 1`, keep `elementRole = 'SOLO'`.

#### Wingman Cruise Formation Offset & Velocity Match

| Role | Longitudinal Offset (`localX`) | Lateral Offset (`localY`) | Radial Distance from Lead | Clearance vs. Ally Separation (`129m`) |
|---|---:|---:|---:|---:|
| `WINGMAN` (2-ship) | `-80m` (slightly aft) | `±165m` (abreast, `sideSign`) | **`183.4m`** *(target `150–220m`)* | `+54.4m` clear (zero repulsion jitter!) |
| `VIC_PORT` (3-ship) | `-80m` | `-165m` | **`183.4m`** | `+54.4m` clear (`330m` from `VIC_STBD`) |
| `VIC_STBD` (3-ship) | `-80m` | `+165m` | **`183.4m`** | `+54.4m` clear (`330m` from `VIC_PORT`) |

- Lead reference heading `refAng`: `Math.atan2(lead.body.vy, lead.body.vx)` when `leadSpeed >= 60 u/s`, else `lead.body.angle`.
- World cruise point: `HB.Math.localToWorld(lead.body.x, lead.body.y, refAng, localX, localY)` (mutating `formationWorldX/Y` in place).
- Cruise formation is active whenever `peelTarget === null` AND nearest detected hostile is `> 850m` from the section (or during `launchGraceTimer > 0`), keeping pairs visually locked in echelon through the opening approach so both arrive at first contact simultaneously!

#### "Clear My Six" Tail-Threat Detection & Peel Hysteresis

Evaluated for every Fighter `F` (and for `world.player` under `[1] ESCORT` or the primary protectee `WARSHIP`/`CONVOY` against close hostiles):

```js
// Tail-threat test for hostile H against friendly F:
const dHF = HB.Math.dist(H.body.x, H.body.y, F.body.x, F.body.y);
if (dHF <= 650) { // Inside Fighter Autocannon 750u kill envelope
  const angHtoF = Math.atan2(F.body.y - H.body.y, F.body.x - H.body.x);
  const aimErr = Math.abs(HB.Math.angleDelta(H.body.angle, angHtoF));
  if (aimErr < 0.55) { // ~31.5 deg attacker aiming cone
    const ux = (F.body.x - H.body.x) / Math.max(1, dHF);
    const uy = (F.body.y - H.body.y) / Math.max(1, dHF);
    const closingSpd = (H.body.vx - F.body.vx) * ux + (H.body.vy - F.body.vy) * uy;
    const angFtoH = Math.atan2(H.body.y - F.body.y, H.body.x - F.body.x);
    const onSix = Math.abs(HB.Math.angleDelta(F.body.angle, angFtoH)) > 1.35; // >77 deg off F's nose

    if (onSix || closingSpd > -40) {
      const hullStress = F.hull / Math.max(1, F.maxHull) < 0.55 ? 0.25 : 0.0;
      const peelScore =
        (1 - dHF / 650) * 0.55 +
        (1 - aimErr / 0.55) * 0.35 +
        (onSix ? 0.30 : 0.0) +
        hullStress;
      // Record highest peelScore hostile H threatening F
    }
  }
}
```

- **Peel Dispatch Rules:**
  1. **Section Mate Priority:** If Fighter `F` has `peelScore >= 0.40` from hostile `H`, its section wingmate `W` (or closest of `VIC_PORT`/`VIC_STBD`) is dispatched to peel `H` (`W.peelTarget = H`, `W.peelProtectee = F`, `W.peelUrgency = clamp(peelScore, 0, 1)`), **provided** `W` is within `1,150m` of `H` and `W`'s own tail-threat score is `< F.peelScore - 0.15`.
  2. **Player `[1] ESCORT` Peel:** If `anchorType === 'PLAYER'`, any hostile within `750m` of `world.player` with `aimErr < 0.50 rad` dispatches the closest non-peeling allied Fighter (`peelProtectee = world.player`).
  3. **Mutual-Tail Tie-Break:** If both `F` and `W` are simultaneously tailed (`|scoreF - scoreW| <= 0.15`), the higher-hull ship peels for the lower-hull ship (tie-break: lower canonical `id` peels for higher `id`) so at least one Fighter immediately clears a tail instead of deadlocking.
  4. **Anti-Oscillation Hysteresis:**
     - **Minimum Commit Timer:** `peelHoldTimer = 2.50s` upon initial peel lock.
     - **Clear Conditions (override hold early only on true break-off):** `H` dies, `H` cloaks/leaves sensors, `dist(H, F) > 850m`, or `aimErr > 0.95 rad` for `>= 2` consecutive director ticks (`0.50s`), or `distToProtecteeSurface(H) > surfLeashRadius + 50m` (leash safety).

---

### 3.3 Mechanic 3 — Target Sorting, Anti-Dogpile & 2v1 Bracketing

#### Concurrent Attacker Caps (`maxAttackers`)

Let `N_f = _fighters.length` (friendly AI Fighters) and `N_hs` = number of detected hostile strike craft (`Fighter` + `Bomber` within CAP eligibility):

| Hostile Class | Condition | `maxAttackers` | Rationale |
|---|---|---:|---|
| Hostile `Fighter` | Even or outnumbered (`N_f <= N_hs`) | **`1`** | Marks every hostile Fighter 1-for-1; prevents leaving an unmarked enemy Fighter free to climb onto a friendly tail. |
| Hostile `Fighter` | Outnumbering (`N_f > N_hs`) | **`2`** | Enables clean 2v1 bracketing sections without 4v1 dogpiles. |
| Hostile `Bomber` | Always | **`2`** | Bombers (`250` hull, slow `0.90 rad/s` turn) threaten friendly warships with Thermite salvos; 2 Fighters delete a Bomber in `< 4s`. |
| Hostile `Corvette` / `Frigate` / `Destroyer` / `Cruiser` / `Bastion` | Always | **`3`** | Permits coordinated slashing runs once enemy strike craft are cleared. |
| Player `world.lockedTarget` (`player` team) | `[2] ATTACK` (or `[1] ESCORT` inside leash) | **`base + 1`** *(cap `2` on Fighter, `3` on Warship)* | Makes `[Tab]` target focus feel responsive without pulling the entire squadron off screen. |

*(Overflow fallback: if every detected eligible hostile is already at `maxAttackers`, overflow assigns the remaining Fighter to the hostile with the lowest current `attackerCount`.)*

#### Capacity-Constrained Greedy Assignment + Stickiness Hysteresis

1. **Pass 1 — Lock Active Peels:** Every Fighter with an active `peelTarget` locks `assignedTarget = peelTarget` and increments `attackerCount[peelTarget]`.
2. **Pass 2 — Element Leads & Solos** (canonical `id` order):
   - Evaluate all leash-eligible hostiles `h` with `attackerCount[h] < maxAttackers(h)`:
     ```js
     let cost = dShipToH;
     if (anchorShip) {
       cost = dShipToH * 0.55 + dAnchorToH * 0.45;
     }
     // CAP class priority (Fighters screen strike craft first!)
     if (hClass === 'Bomber' && hasDefendAsset) cost *= 0.72;
     else if (hClass === 'Fighter')             cost *= 0.85;
     else if (hClass === 'Corvette')            cost *= 1.15;
     else if (isCapitalOrBastion)               cost *= 1.35;

     // Vulnerability multipliers
     if (h.hull / Math.max(1, h.maxHull) < 0.45) cost *= 0.82;
     if (h.hasQuadShields && !h.shieldActive)    cost *= 0.88;

     // Player [Tab] lockedTarget focus bias (player team only)
     if (isPlayerTeam && h === fleetCtx.lockedTarget) {
       cost *= (anchorType === 'PLAYER' ? 0.78 : 0.65);
     }

     // Stickiness hysteresis (prevents 4 Hz target thrashing)
     if (h.id === st.lastTargetId) {
       cost *= (st.targetHoldTimer > 0 ? 0.68 : 0.78);
     }
     ```
   - Assign minimum-cost `h`, increment `attackerCount[h]`, set `st.targetHoldTimer = 1.25s` on target change.
3. **Pass 3 — Wingmen (`WINGMAN`, `VIC_PORT`, `VIC_STBD`):**
   - If `N_f > N_hs` (outnumbering) and Lead's `assignedTarget` still has `attackerCount < maxAttackers(leadTarget)` AND `dist(wingman, leadTarget) <= 1050m`: apply a **`0.76×` section-cohesion bonus** to Lead's target so the 2-ship section naturally executes a coordinated 2v1!
   - Otherwise (even/outnumbered, where `maxAttackers === 1`), the capacity cap automatically sorts the Wingman onto the closest unmarked hostile Fighter (often the hostile pairing against Lead's wing!).

#### 2v1 Bracketing (`±45°` Bearing Offsets)

After Pass 3, for every hostile `H` with `attackerCount[H] === 2` (Fighters `A` and `B`):
- Compute vector from `H` to midpoint `M = ((A.x + B.x)/2, (A.y + B.y)/2)`, axis angle `axisAng = atan2(M.y - H.y, M.x - H.x)`.
- Compute signed side of `A` relative to `axisAng`: `sideA = angleDelta(axisAng, atan2(A.y - H.y, A.x - H.x)) >= 0 ? 1 : -1`.
- If `A`'s `bracketHoldTimer <= 0`, lock `A.bracketSide = sideA`, `B.bracketSide = -sideA`, and set `bracketHoldTimer = 2.0s` (prevents Fighters from crossing through each other's line of fire mid-turn!).
- Set `A.bracketAngleRad = A.bracketSide * (Math.PI / 4)` (`±0.7854 rad` = `±45°`) and `B.bracketAngleRad = B.bracketSide * (Math.PI / 4)`.
- When `attackerCount[H] !== 2`, set `bracketSide = 0`, `bracketAngleRad = 0`.

---

### 3.4 Mechanic 4 — Player `[1] ESCORT` / `[2] ATTACK`, `lockedTarget`, and `NeuralPilot` Handoff

#### Player Fleet Orders Mapping (`js/modes/game_diplomacy_targeting.js:605-641`)

| Player Command | `world.fleetOrder` Normalized Value | `FleetDirector` (`player` team) Behavior |
|---|---|---|
| **`[1] ESCORT`** | `'escort'` (or `'follow'`) | Forces Priority #1 anchor = `world.player` (`posture = 'ESCORT_CLOSE'`); tight CAP bubble (`450m` ahead of `anchorPad`, `innerFree = 520m`, `outerLeash = 1100m`); activates Player Peel (`<= 750m`, `aimErr < 0.50 rad`); enables wingman missile intercept around `world.player`; `lockedTarget` gets `0.78×` bonus only inside `1150m` of player. |
| **`[2] ATTACK`** | `'attack'` (or `'engage'` / `'focus'`) | Releases forced Player anchor → evaluates normal priority ladder (`Convoy > Heaviest Warship > Bastion > Fighter Centroid`); sets `posture = 'CAP_SCREEN'` (if defending asset) or `'FREE_ATTACK'` (if pure Fighters); `lockedTarget` receives strong `0.65×` focus bonus and `+1` `maxAttackers` slot so a 2-ship section breaks off to focus the player's `[Tab]`-locked hostile. |

#### `NeuralPilot` / `NeuralBrain` CAP Handoff (`js/game/neural_pilot.js`)

In the live codebase (`js/game/neural_pilot.js:211-240`), shieldless Ace Fighters (`diff === 'ace'`, `shipClass === 'Fighter'`) evaluate the 18→16→7 `tanh` MLP (423 floats) and blend outputs `y[0..2]` onto their tactical helper only inside `dist < 900m` during open dogfighting. Slice 4A/5A preserves `isNeural === true` and `NEURAL ACE` HUD badges (`tools/build_standalone.js` contract) while making Ace Neural Fighters obey CAP seamlessly:

1. **Shared Target & Peel:** `NeuralPilot` (and future `NeuralBrain`) reads `const target = (directive && (directive.peelTarget || directive.assignedTarget)) || sensors.target` instead of calling `_acquireTarget` independently.
2. **Spatial Handoff Boundary:**
   - **CAP / Formation Regime (`FighterBrain` 100% in control; MLP blend = `0`):**
     - `directive.stationWeight > 0.35` (approaching or breaching outer CAP leash), **OR**
     - `distToTarget > 700m` (long-range intercept / wingman cruise approach), **OR**
     - `directive.posture === 'ESCORT_CLOSE'` with no hostile within `950m` of player, **OR**
     - Any Tier 1/2 safety/evade/intercept state (`ORBIT CLIMB`, `EVADE`, `EVADE ORB`, `INTERCEPT`, `MINE CLEAR`).
   - **Close Dogfight Regime (`distToTarget <= 700m` AND `stationWeight <= 0.35` AND clear of Tier 1/2 overrides):**
     - `FighterBrain` runs full Context Steering (including `bracketAngleRad` and obstacle/planet danger masks), then `NeuralPilot` applies its `skill.neuralBlend` maneuvering proposal inside `RawIntent` before `SkillFilter`!
3. **1v1 Neutrality:** In 1v1 Fighter duels (`directive.posture === 'NONE'`, `stationWeight === 0`), `NeuralPilot` enters close dogfight with zero CAP perturbation, preserving 1v1 skill ladder calibration verbatim.

---

## 4. `FighterBrain` Context Steering Composition (Zero `lerpAngle` Fighting)

`js/ai/brains/fighter_brain.js` (`HB.AI.Brains.FighterBrain`) is a **pure Layer 2 Ace-level module** (**0** references to `skillLevel` or `this.skill`). All steering forces are composed additively into the 16-bin `interest` and `danger` `Float32Array(16)` maps of `HB.AI.Steering` (`ContextSolver`) and resolved **once** per tick via 3-point circular parabolic interpolation — completely eliminating legacy sequential `lerpAngle` chains (`_applyEscortTether` → `_applySteeringModifiers`).

### 4.1 Strict 4-Tier Composition Priority Order

| Priority Tier | Signals | Steering Map Channel | Dominance / Gating Rule |
|---:|---|---|---|
| **Tier 1 — Planet & Obstacle Survival** | `sensors.planetSafety`, `asteroids`, `starbase`, `mineHazard`, `allShips` separation | `danger[16]` (+ climb `interest` on planet emergency) | **Hard-masks obstructed bins (`danger -> 1.0`).** Exempt from Layer 3 `SkillFilter` turn attenuation. Always beats Tier 2–4. |
| **Tier 2 — Lethal Evade & Missile/Mine Intercept** | `sensors.incomingThreat` (including inbound ordnance near `peelProtectee` / `anchorShip`), `targetChargingRail`, `targetBeamingUs`, `mineHazard` | High-weight `interest` (`2.0–2.2`) | Overrides combat orbit & CAP spring while active so a Fighter never flies straight into a Railgun or missile trying to hold station. |
| **Tier 3 — Close Dogfight, Peel, Anti-Kite & 2v1 Bracketing** | `activeTarget = directive.peelTarget \|\| directive.assignedTarget \|\| sensors.target`, `sensors.isBackpedaling \|\| sensors.isKiting`, `directive.bracketAngleRad` | Combat `interest` scaled by `combatScale = 1 - 0.85 * stationWeight` | At `stationWeight = 0` (inside `R_inner`), has 100% steering authority. Against `targetIsCapital` (when no strike craft assigned), runs 3-phase slashing pass scaled by `combatScale`. |
| **Tier 4 — CAP Elastic Spring & Wingman Velocity Match** | `directive.anchorX/Y/Vx/Vy`, `directive.stationWeight`, `directive.formationWorldX/Y`, `directive.wingmate` | `addEscortTether` (`1.65 * stationWeight`) + `addVelocityMatch` (`0.55 * stationWeight`) | Smoothly rises from `0.0` at `R_inner` to `1.65` at `R_leash`, cleanly overpowering outbound pursuit (`combatScale -> 0.15`) without discrete state flicker! Wingman formation cruise activates only when nearest hostile `> 850m` and no peel is active. |

### 4.2 Reference Implementation Pseudocode (`FighterBrain.prototype.think`)

```js
// js/ai/brains/fighter_brain.js — Layer 2 PURE ACE BRAIN (ZERO skillLevel / .skill references!)
FighterBrain.prototype.think = function (dt, sensors, directive, gunnery, steering, rawIntent) {
  const s = this.ship;
  rawIntent.reset();
  steering.reset();

  // --- Refresh live CAP anchor & stationWeight at 60 Hz (zero lag on moving protectees) ---
  let stationWeight = 0;
  let liveAnchorX = 0;
  let liveAnchorY = 0;
  let liveAnchorVx = 0;
  let liveAnchorVy = 0;
  const hasCap = Boolean(directive && directive.posture !== 'NONE');

  if (hasCap) {
    if (directive.anchorShip && directive.anchorShip.alive) {
      liveAnchorX = directive.anchorShip.body.x + directive.anchorOffsetX;
      liveAnchorY = directive.anchorShip.body.y + directive.anchorOffsetY;
      liveAnchorVx = directive.anchorShip.body.vx || 0;
      liveAnchorVy = directive.anchorShip.body.vy || 0;
    } else {
      liveAnchorX = directive.anchorX;
      liveAnchorY = directive.anchorY;
      liveAnchorVx = directive.anchorVx || 0;
      liveAnchorVy = directive.anchorVy || 0;
    }
    const dBubble = HB.Math.dist(s.body.x, s.body.y, liveAnchorX, liveAnchorY);
    const tBubble = HB.Math.clamp(
      (dBubble - directive.innerFreeRadius) / Math.max(1, directive.outerLeashRadius - directive.innerFreeRadius),
      0, 1
    );
    let tSurf = 0;
    if (directive.anchorShip && directive.anchorShip.alive && directive.surfLeashRadius > 0) {
      const dSurf = Math.max(
        0,
        HB.Math.dist(s.body.x, s.body.y, directive.anchorShip.body.x, directive.anchorShip.body.y) - directive.anchorPad
      );
      tSurf = HB.Math.clamp(
        (dSurf - directive.surfFreeRadius) / Math.max(1, directive.surfLeashRadius - directive.surfFreeRadius),
        0, 1
      );
    }
    const t = Math.max(tBubble, tSurf);
    stationWeight = t * t * (3 - 2 * t);
  }

  // --- Resolve active target (Peel > CAP Sorted Target > Autonomous Sensor Target) ---
  let target = sensors.target;
  if (hasCap) {
    const dirTgt = directive.peelTarget || directive.assignedTarget;
    if (dirTgt && dirTgt.alive && HB.Targeting.isTargetable(s.team, dirTgt, s._diplomacy, { requireDetected: true, checkCloak: true })) {
      target = dirTgt;
    }
  }
  const hasTarget = Boolean(target && target.alive);
  const inPeel = Boolean(hasCap && directive.peelTarget && target === directive.peelTarget);

  // =========================================================================
  // TIER 1: PLANET & OBSTACLE SURVIVAL (Hard Danger Masks — Always Active)
  // =========================================================================
  steering.addPlanetDanger(sensors.planetSafety);
  steering.addObstacleDanger(sensors.asteroids, sensors.starbase);
  steering.addMineDanger(sensors.projectiles);
  steering.addSeparationDanger(sensors.allShips);

  if (sensors.planetSafety && sensors.planetSafety.emergency) {
    rawIntent.state = 'ORBIT CLIMB';
    rawIntent.safetyOverride = true; // Exempt from SkillFilter maxTurnCmd attenuation
    rawIntent.boost = Boolean(sensors.planetSafety.forceBoost);
    steering.resolve(s, rawIntent);
    return;
  }

  // =========================================================================
  // TIER 2: LETHAL EVADE & MISSILE / MINE INTERCEPT
  // =========================================================================
  const threat = sensors.incomingThreat;
  if (threat && threat.interceptable && threat.distance > 65 && threat.distance <= 345) {
    const iSlot = gunnery.findBestInterceptSlot(s, threat.distance);
    if (iSlot >= 0) {
      rawIntent.state = 'INTERCEPT';
      steering.addSeek(threat.threatAngle, 2.2, 2.0);
      steering.resolve(s, rawIntent);
      rawIntent.thrust = Math.min(rawIntent.thrust, 0.35);
      gunnery.tryQueueInterceptFire(s, iSlot, threat, rawIntent);
      return;
    }
  }

  if (sensors.targetChargingAtUs || sensors.targetBeamingUs || (threat && threat.isLethalNonInterceptable)) {
    const evadeBase = threat ? threat.threatAngle : sensors.angleToTarget;
    const jukeAngle = HB.Math.normalizeAngle(evadeBase + this.orbitDir * (Math.PI * 0.52));
    rawIntent.state = 'EVADE';
    steering.addSeek(jukeAngle, 2.0, 1.5);
    steering.resolve(s, rawIntent);
    rawIntent.thrust = 1.0;
    rawIntent.boost = sensors.energyRatio > 0.50;
    return;
  }

  // =========================================================================
  // TIER 3 & TIER 4: UNIFIED CONTEXT COMPOSITION (Zero lerpAngle Fighting)
  // =========================================================================
  const combatScale = 1.0 - 0.85 * stationWeight;
  const isLeashBreak = hasCap && stationWeight >= 0.85;
  const wantCruiseFormation = Boolean(
    hasCap &&
    !inPeel &&
    directive.elementRole !== 'LEAD' &&
    directive.elementRole !== 'SOLO' &&
    directive.wingmate &&
    directive.wingmate.alive &&
    (!hasTarget || sensors.dist > 850)
  );

  // --- Tier 4A: CAP Elastic Return Spring + Anchor Velocity Match ---
  if (hasCap && (stationWeight > 0.02 || !hasTarget)) {
    const wSpring = hasTarget ? 1.65 * stationWeight : 1.15;
    steering.addEscortTether(liveAnchorX, liveAnchorY, wSpring);
    steering.addVelocityMatch(liveAnchorVx, liveAnchorVy, 0.55 * Math.max(stationWeight, hasTarget ? 0 : 0.7));
  }

  // --- Tier 4B: 2-Ship / 3-Ship Vic Wingman Formation Cruise ---
  if (wantCruiseFormation) {
    const lead = directive.wingmate;
    const refAng = lead.body.getSpeed() >= 60
      ? Math.atan2(lead.body.vy, lead.body.vx)
      : lead.body.angle;
    const cosR = Math.cos(refAng);
    const sinR = Math.sin(refAng);
    const slotX = lead.body.x + directive.formationLocalX * cosR - directive.formationLocalY * sinR;
    const slotY = lead.body.y + directive.formationLocalX * sinR + directive.formationLocalY * cosR;
    const dSlot = HB.Math.dist(s.body.x, s.body.y, slotX, slotY);
    if (dSlot > 45) {
      steering.addSeek(Math.atan2(slotY - s.body.y, slotX - s.body.x), HB.Math.clamp(dSlot / 180, 0.35, 1.05), 1.5);
    }
    steering.addVelocityMatch(lead.body.vx || 0, lead.body.vy || 0, 0.85);
    rawIntent.state = directive.posture === 'ESCORT_CLOSE' ? 'ESCORT' : 'CAP CRUISE';
  }

  // --- Tier 3: Close Dogfight / Peel / Anti-Kite / 2v1 Bracketing ---
  if (hasTarget && !isLeashBreak) {
    const dx = target.body.x - s.body.x;
    const dy = target.body.y - s.body.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const angToTgt = Math.atan2(dy, dx);
    const prefRange = gunnery.getPreferredRange(s);
    const bracketOff = (hasCap && dist > 260) ? directive.bracketAngleRad : 0;

    if ((sensors.isBackpedaling || sensors.isKiting) && stationWeight < 0.70) {
      // Aggressive Newtonian intercept vs backpedaling/kiting hostiles inside the CAP leash
      steering.addAntiKitePursuit(s, target, prefRange, 1.35 * combatScale);
      rawIntent.boost = dist > prefRange * 0.85 && sensors.energyRatio > 0.52;
      rawIntent.state = inPeel ? 'PEEL' : 'PURSUIT';
    } else if (dist > prefRange + 140) {
      // Velocity-matched approach with ±45° 2v1 bracket offset
      const approachAng = HB.Math.normalizeAngle(angToTgt + (bracketOff || this.orbitDir * 0.16));
      const wantSpd = (s.def.maxCruiseSpeed || 350) * 0.94;
      steering.addVelocityMatch(
        (target.body.vx || 0) + Math.cos(approachAng) * wantSpd * 0.75,
        (target.body.vy || 0) + Math.sin(approachAng) * wantSpd * 0.75,
        1.15 * combatScale
      );
      rawIntent.boost = dist > prefRange + 220 && sensors.energyRatio > 0.55;
      rawIntent.state = inPeel ? 'PEEL' : (bracketOff ? 'BRACKET' : 'APPROACH');
    } else {
      // Close dogfight orbit + gunnery lead alignment
      const orbitDir = bracketOff !== 0 ? Math.sign(bracketOff) : this.orbitDir;
      steering.addOrbit(s, target, prefRange, orbitDir, 1.25 * combatScale);
      rawIntent.state = inPeel ? 'PEEL' : (bracketOff ? 'BRACKET' : 'FLANK');
    }

    // Gunnery evaluation (exact Ace lead point; Layer 3 SkillFilter adds wander & reaction hold)
    const slotIdx = gunnery.pickBestSlot(s, target, sensors);
    const fireEval = gunnery.evaluateMountFire(s, slotIdx, sensors, target);
    if (fireEval.inRange && fireEval.clearLOS && fireEval.hardwareReady) {
      const aimAng = Math.atan2(fireEval.aimY - s.body.y, fireEval.aimX - s.body.x);
      // Add nose-alignment lobe when firing solution is ready (still masked by Tier 1 obstacles!)
      steering.addSeek(aimAng, 1.10 * combatScale, 2.5);
      rawIntent.desiredAimX = fireEval.aimX;
      rawIntent.desiredAimY = fireEval.aimY;
      rawIntent.wantFireSlot = slotIdx;
      rawIntent.wantFireGroup = fireEval.group;
    }
  } else if (isLeashBreak) {
    rawIntent.state = 'CAP RETURN';
    rawIntent.boost = sensors.energyRatio > 0.48;
  } else if (!wantCruiseFormation) {
    rawIntent.state = hasCap ? 'CAP PATROL' : 'PATROL';
  }

  // --- Single Atomic Steering Resolution ---
  steering.resolve(s, rawIntent);
};
```

> **Why this eliminates `lerpAngle` fighting:** Every force (planet climb, asteroid detour, ally separation, 2v1 bracket approach, gunnery bore-sight, CAP return spring, and wingman velocity-match) votes simultaneously into the 16-bin ring. Obstructed bins are suppressed by `1 - danger[i]` *before* picking the winning direction, so a CAP return spring can **never** pull a Fighter backward into an asteroid or planet, and a receding kiter can **never** override `stationWeight = 1.0` at the outer leash.

---

## 5. Testing & Validation Plan

### 5.1 Automated Headless Benchmark Suite (`tools/balance/cap_bench.js`)

To give fast, objective feedback during tuning and CI regression checks, Slice 4A/5A ships with a dedicated headless benchmark script **`tools/balance/cap_bench.js`** built directly on the repository's existing simulation utilities:

- **Bootstrap:** `const { createHeadlessGame, loadScriptSources } = require('../lib/headless');` (`realm: 'global'`, `stubVisuals: true`, `gameStubs: ['_applyPlayerInputs', '_finishMatch']`).
- **World Setup:** `HB.Sim.resetWorldForDuel(game, opts)` and `HB.Sim.spawnFleetSide(game, specs, opts)` from `js/game/sim_harness.js` *(note: `sim_harness.js` exports `HB.Sim`, not `HB.SimHarness`)*.
- **Statistics:** `wilsonCI`, `avg`, `pct` from `tools/lib/stats.js`.
- **Execution Time Budget:** **`< 15 seconds`** wall-clock for the full default run (`dt = 1/30` for scenarios 1–4 matching `pilot_ladder_sim.js:79`, `dt = 1/60` for Determinism & Latency micro-benchmarks; supports `--workers=4` for `< 5s` execution and `--quick` for `< 4s` rapid iteration).
- **Symmetric Side-Swapping:** Scenarios 1 and 4 swap left/right spawn sides (`-sepX` vs `+sepX`) on odd seed indices to eliminate spawn-side and update-order bias.

#### CLI Contract

```bash
# Full CAP verification suite (all 4 scenarios + sensor privacy + determinism + perf, <15s)
node tools/balance/cap_bench.js

# Fast smoke run during active tuning (<4s)
node tools/balance/cap_bench.js --quick

# Run a single scenario or write machine-readable JSON report
node tools/balance/cap_bench.js --scenario=antikite --runs=20 --seed=4201 --json=/tmp/cap_report.json
```

---

### 5.2 The 4 Concrete Test Scenarios & Telemetry Instrumentation

#### Scenario 1 — `4v4 Fighters` (CAP ON vs. CAP OFF Solo Mirror)

- **Purpose:** Proves that 2-ship pairing, anti-dogpile target sorting, Clear-My-Six peels, and 2v1 bracketing produce a real tactical win-rate lift in an equal-point, equal-skill Fighter furball.
- **Fleet Composition (Identical Loadouts & Skill):**
  - Each side: `4× fighter_mk1` (`2× dogfighter` [Autocannon + Assault Rockets] + `2× swarm_striker` [Autocannon + Interceptor Missiles]), `factionId: 'treaty'`, `skillLevel: 6` (Veteran) — plus optional `--ace` check at `skillLevel: 10`.
  - Team A (`CAP ON`): `fleetCoordinator.setTeamEnabled('player', true)`.
  - Team B (`CAP OFF`): `fleetCoordinator.setTeamEnabled('enemy', false)` (solo `FighterBrain` mirror).
- **Arena & Seeds:** Open space (`arenaMode: 'open'`), `sepX = 850`, `ySpacing = 180`, `yJitter = 40`, `fleetOrder = 'engage'`, `maxTime = 95s`, `runs = 20` (10 normal + 10 side-swapped, deterministic seeds `4201..4220`).
- **Telemetry Collected Per Match:**
  - Winner (`A | B | DRAW`), surviving Fighter count, remaining hull %, match duration.
  - **Anti-Dogpile Compliance %:** Fraction of 4 Hz ticks (while `N_f <= N_hs`) where `max(attackerCounts) <= 1`.
  - **Clear-My-Six Peel Count & Latency:** Number of distinct peel dispatches and elapsed sim seconds from tail-threat onset (`dHF <= 650 && aimErr < 0.55`) to wingman peel assignment.
  - **First-Contact Arrival Spread:** For each 2-ship element, `|t_enter750(LEAD) - t_enter750(WINGMAN)|` when first closing within `750m` of an enemy Fighter.

#### Scenario 2 — `1 Frigate + 2 Fighters vs. 4 Fighters` (Defensive CAP Screen & Frigate Survival)

- **Purpose:** Verifies that CAP Fighters anchor on a friendly capital ship, screen along the incoming threat axis, and meaningfully improve Frigate survivability vs. an aggressive Fighter raid.
- **Fleet Composition:**
  - Defender (`player` team): `1× frigate_mk1` (`broadside_brawler`: Twin Railguns + Pincer Missiles + Plasma Battery MMB, Lv 6) + `2× fighter_mk1` (`dogfighter`, Lv 6), spawned at `baseX = -1100` (Fighters at `x = -750, y = ±180`).
  - Attacker (`enemy` team): `4× fighter_mk1` (`2× dogfighter` + `2× close_brawler`, Lv 6), spawned at `baseX = +1100`, `ySpacing = 200`.
- **A/B Comparison:** Run `runs = 20` paired seeds (`5201..5220`) with Defender `CAP ON` vs. Defender `CAP OFF` (Attacker `CAP OFF` control; optional `--both-cap` mode also logs Attacker `CAP ON`). `maxTime = 115s`.
- **Telemetry Collected:**
  - Frigate survival rate (%), mean Frigate remaining hull % (counting destroyed as `0%`), mean Defender win rate (%).
  - Mean CAP Fighter surface clearance from Frigate shield rim (`dist(fighter, frigate) - 342`) during combat.
  - Number of hostile Fighters intercepted before reaching `< 500m` of the Frigate's shield rim.

#### Scenario 3 — `Anti-Kite Leash Test` (`1 Frigate + 2 CAP Fighters vs. 1 Decoy Kiter + 2 Attackers`)

- **Purpose:** Hard stress-test proving CAP Fighters **cannot** be baited `2.5 km` off-station by a single decoy kiting Fighter while attackers jump their Frigate.
- **Fleet Composition:**
  - Defender (`player` team): `1× frigate_mk1` (`broadside_brawler`, Lv 6) at `(-900, 0)` + `2× fighter_mk1` (`dogfighter`, Lv 6, `CAP ON`) at `(-500, ±160)`.
  - Attacker (`enemy` team):
    - **1× Decoy Kiter (`fighter_mk1`, `swarm_striker`):** Spawned forward on the north flank at `(-100, -520)`, driven by a scripted deterministic Decoy Kiter driver (reusing the `fighter_max_kiter` pattern from `tools/balance/overnight_balance_pass.js:221-246`): pokes inside `850m` of the CAP pair for `2.5s` to draw aggro, then afterburns away to `(-900, -3400)` (`2,500m+` from the Frigate) while firing backward!
    - **2× Frigate Attackers (`fighter_mk1`, `close_brawler`, Lv 6):** Spawned on the east/south approach at `(+350, +380)` and `(+420, +620)`, rushing straight at the Frigate.
- **A/B Comparison:** `runs = 16` seeds (`6201..6216`), `maxTime = 90s`, Defender `CAP ON` vs. Defender `CAP OFF`.
- **Telemetry Collected:**
  - **Leash Violation %:** % of living CAP Fighter ticks where `dist(fighter, frigate) - 342 > 1450m` (`surfLeashRadius + 200m` tolerance).
  - **Max Excursion Distance:** Maximum `dist(fighter, frigate)` ever reached by any CAP Fighter across all ticks (`must stay < 2,000m`, proving zero 2.5 km lure!).
  - **Decoy Break-Off Time:** Sim seconds after decoy crosses `surfLeashRadius` until CAP Fighters drop decoy and re-target the 2 Frigate attackers.
  - **Frigate Survival %** (CAP ON vs. CAP OFF).

#### Scenario 4 — `1v1 Fighter Regression, Neural Handoff & Skill Ladder Check`

- **Purpose:** Guarantees `FleetDirector` and `FighterBrain` cause **zero** 1v1 duel regression, **0** Elo inversions on the 10-level skill ladder, and preserve `NeuralPilot` Ace behavior.
- **Part A (in `cap_bench.js`):**
  - `1v1` Fighter mirror (`runs = 20`, side-swapped, `dogfighter` + `close_brawler`, Lv 6 and Lv 10 Ace with `useNeural: true`): Team A `CAP ON` vs Team B `CAP OFF`.
  - Asserts `directive.posture === 'NONE'`, `stationWeight === 0`, `isNeural === true` on Ace Lv 10, and symmetric win rate (`45%–55%`).
- **Part B (existing repo suites run in CI / PR verification):**
  - `node tools/balance/pilot_ladder_sim.js --class=fighter --duels=2` → **0 Elo inversions** across Lv 1..10, Elo spread `>= 220` (L10 − L1).
  - `node tools/balance/overnight_balance_pass.js --block=degenerate --exploit-runs=20` → Fighter `ReverseBackpedal <= 55%`, `MaxRangeKiter <= 55%` (Mirror) / `<= 62%` (Shrapnel).

#### Embedded Unit & System Checks (in `cap_bench.js`)

- **Check 5 — Sensor & Cloak Privacy:** Spawn an enemy `destroyer_mk1` with `cloaked = true` (and an enemy Fighter with `detectedByPlayer = false`) inside `600m` of a friendly CAP pair. Tick 30 frames (`0.5s`) and assert neither hostile ever appears in `directors.player._hostiles`, `assignedTarget`, or `peelTarget`.
- **Check 6 — Bit-Identical Determinism:** Run two independent `createHeadlessGame({ seed: 1337 })` instances of Scenario 2 (`1 Frigate + 2 Fighters vs 4 Fighters`, both sides `CAP ON`, `1,800` ticks at `dt = 1/60`) across both `'sandbox'` and `'global'` realms. Assert exact `===` equality on every ship's `x, y, vx, vy, angle, hull`, plus every Fighter's `directive.posture`, `directive.elementId`, and `directive.assignedTarget?.id`.
- **Check 7 — 60 Hz Tick Latency Micro-Benchmark:** Run a 20-ship battle (`2 Frigates + 8 Fighters` vs `2 Frigates + 8 Fighters`, both `CAP ON`, `1,800` ticks at `dt = 1/60`) measuring `performance.now()` around `fleetCoordinator.update` and the full `world.ais` loop.

---

### 5.3 Quantitative Pass / Fail Gates Summary

Every gate below must exit `0` from `node tools/balance/cap_bench.js` before Slice 4A/5A merges:

| Gate ID | Scenario / Check | Metric | Pass Criterion | Failure Signal |
|---|---|---|---|---|
| **G1** | S1: `4v4 Fighters` | CAP ON vs CAP OFF win rate (`N = 20`, side-swapped) | **≥ 60.0%** *(target `62–75%`)* | Pairing/bracketing/peel provides no combat edge |
| **G2** | S1: `4v4 Fighters` | Anti-dogpile compliance (`maxAttackers <= 1` while `N_f <= N_hs`) | **≥ 90.0%** of 4 Hz ticks | Target sorter allows dogpiling |
| **G3** | S1: `4v4 Fighters` | Clear-My-Six peels & reaction latency | **≥ 1.0 peel/match** avg; latency **≤ 0.50s** | Wingmen fail to clear tails or thrash |
| **G4** | S1: `4v4 Fighters` | 2-ship first-contact arrival spread | **≤ 1.50s** mean section spread | Wingman formation drift / lagging arrivals |
| **G5** | S2: `1 Frig + 2F vs 4F` | Frigate survival & remaining hull lift (CAP ON vs OFF) | Survival **≥ OFF + 10pp** *(or ≥ 85%)* AND hull% **≥ OFF + 8%** | CAP screen fails to protect protectee |
| **G6** | S3: `Anti-Kite Leash` | Max leash violation % (`dSurf > 1450m`) & peak excursion | Violations **≤ 3.0%** of ticks; peak `dist(F, Frig)` **< 2,000m** (`0%` ≥ 2.0km) | Decoy kiter lures CAP off-station |
| **G7** | S3: `Anti-Kite Leash` | Decoy break-off & Frigate survival | Break-off **≤ 3.0s**; Frigate survival **≥ 85%** *(≥ OFF + 15pp)* | Elastic leash too weak or target drop broken |
| **G8** | S4: `1v1 Regression` | 1v1 Fighter mirror (CAP ON vs OFF) & Skill Ladder | Win rate **45%–55%**, `posture === 'NONE'`, **0** Elo inversions (`pilot_ladder_sim.js`) | 1v1 behavior regression or skill inversion |
| **G9** | Check 5: Sensor Privacy | Cloaked / undetected hostile leakage into `FleetDirective` | **0** leaked references | Wallhack / cloak-break bug |
| **G10** | Check 6: Determinism | Tick-1800 state comparison (`seed: 1337`, `sandbox` vs `global`) | **100% bit-identical (`===`)** | Non-deterministic iteration or `Math.random` leak |
| **G11** | Check 7: Performance | 20-ship 60 Hz tick latency (`FleetCoordinator` + all 20 AIs) | Total AI mean **< 0.50 ms/tick** (P99 **< 0.80 ms**); `FleetCoordinator` **< 0.08 ms/tick** | Hot-path GC or O(N²) bottleneck |
| **G12** | Repo Hygiene | `node tools/run_tests.js` & Layer 2 purity grep | **7/7 PASS**; `rg "skillLevel\|\.skill\b" js/ai/fleet_director.js js/ai/brains/fighter_brain.js` = **0 matches** | Strict-CSP, W3 planet safety, or Layer 2 violation |

---

### 5.4 60-Second Manual Visual Playtest Checklist

Run in-browser (`index.html`) after automated gates pass. Use **`[V]`** to toggle Tactical Arcs / CAP debug overlay, **`[P]`** for Transparent Tactical Pause (zoom with mouse wheel, `[0]` resets zoom), **`[1]` / `[2]`** for Fleet Orders, and **`[Tab]`** to cycle locked targets:

| Time Window | Skirmish Setup | What to Verify Visually |
|---|---|---|
| **0:00 – 0:20** | **Skirmish → Force Builder:** Player `Fighter` + `3× Allied Fighters` vs `4× Enemy Fighters` (Open or Asteroids, Veteran). Default **`[2] ATTACK`**. | 1. Allied AI Fighters pair cleanly (`1` 2-ship section + `1` wingman with player, or `2` 2-ship sections on enemy side) flying `~185m` abreast-aft during opening approach.<br>2. On merge, enemies do not all dogpile one ship; press **`[P]`** + **`[V]`** to confirm each hostile is cleanly marked and no 4v1 pileup forms.<br>3. Let an enemy Fighter slip onto your tail inside `650m` → verify the nearest allied Fighter peels sharply onto your attacker within `~0.5s`.<br>4. Hit **`[Tab]`** to lock a target → confirm a 2-ship allied element brackets it at `±45°` instead of flying single-file into its nose. |
| **0:20 – 0:45** | **Skirmish → Force Builder:** Player `Frigate` (`Aegis Line`) + `2× Allied Fighters` vs `4× Enemy Fighters`. Start in **`[1] ESCORT`**, then toggle **`[2] ATTACK`**. | 1. In **`[1] ESCORT`**, verify both Fighters orbit/screen `~450–550m` ahead of your shield rim along the incoming enemy vector (press **`[V]`** to see the CAP bubble ring shift smoothly as enemies flank).<br>2. Turn your Frigate `90°` and boost → CAP Fighters velocity-match cleanly without lagging off-screen or colliding into your hull.<br>3. Watch an enemy Fighter kite outward past `1.5km` → CAP Fighters break off cleanly at the bubble rim and snap back to defend you instead of vanishing `2.5km` away.<br>4. Tap **`[2] ATTACK`** + **`[Tab]`** on an enemy → verify Fighters expand cleanly to a `~550m` Warship CAP bubble and press the marked target. |
| **0:45 – 1:00** | **Skirmish → `1v1 Fighter Duel` (Enemy: Ace).** | 1. Verify HUD badge displays **`NEURAL ACE`** (`isNeural === true`).<br>2. Verify crisp 1v1 dogfight feel with zero awkward "phantom leash" pull-backs or aim jitter. |

---

## 6. File Load Order & Rollback Notes

When implementing Slice 4A/5A, insert `js/ai/fleet_director.js`, `js/ai/brains/fighter_brain.js`, and `js/ai/controller.js` into `index.html` strictly in dependency order (after `js/ai/skill_filter.js` and before `js/game/campaign.js`), then run:

```bash
node tools/bump_versions.js
node tools/run_tests.js
node tools/balance/cap_bench.js
node tools/balance/pilot_ladder_sim.js --class=fighter --duels=2
```

Because `FleetCoordinator` supports per-team toggling (`enabledTeams`) and `ShipAIController` preserves all legacy `HB.*` exports (`HB.createShipAI`, `HB.FighterAI`, `HB.NeuralPilot`), Slice 4A/5A can be disabled via a single boolean toggle or cleanly reverted in one commit with zero impact on Bombers, Corvettes, Frigates, Destroyers, Cruisers, or Campaign saves.
