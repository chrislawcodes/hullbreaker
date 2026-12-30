# BITTER ORBIT — Weapon Balance Test Protocol

A repeatable **8-Gate Audit** that every active weapon in [`js/data/weapons.js`](js/data/weapons.js) must pass before we call it balanced.
Companion to [`WEAPONS_SPEC.md`](WEAPONS_SPEC.md) (which holds the live stat tables and hard invariants) and the live in-game Range Finder ([`range_finder.html`](range_finder.html)).

---

## Core Philosophy
- **A gun is a gun:** Zero ship-class combat rules and zero hidden ship-hull multipliers (`range`, `damage`, `power`, `cooldown`). Turret tracking is strictly constant by mount size (`Small 3.5` / `Medium 2.0` / `Large 0.5 rad/s`).
- **Emergent Counter Triangle (via Mount Size & Physics):**
  - **Corvette (`3pt`)** is a **2-button Shielded Gunboat** (`2× Small LMB` + `2× Small RMB` @ `3.5 rad/s` + `Q` 4-Quad Shields & Armor, zero MMB) — an unmistakable anti-fighter/anti-bomber hunter with zero Corvette-only weapons.
  - **Frigate (`9pt`)** introduces **MMB Secondary Capacitor Bank** (`Flak`/`Plasma Battery`) + `4× Medium LMB` + `1× Medium RMB` (`AR 15`) — beats Corvettes, while 3× Thermite Bombers threaten unescorted Frigates.
- **Feel verified by math, then by human hands:** Do the geometry and clock math *before* tuning, verify live in the Range Finder, then confirm in the in-game Playtest Suite.

---

## Reference Hull Envelopes (`1440px` Horizontal Half-Screen)

| Hull | Radius / Shield | Armor (AR) | Cruise / Boost | Zoom | Half-Screen | Center → Edge | Head-On Crossing |
|---|---:|---:|---:|---:|---:|---:|---:|
| **Fighter** | `22m` / `None` | `0` | `350 / 540 m/s` | `1.05×` | `686m` | `2.0s` (`1.3s` boost) | `1.0s` (`0.6s` boost) |
| **Bomber** | `35m` / `None` | `0` | `220 / 335 m/s` | `0.85×` | `847m` | `3.9s` | `1.9s` |
| **Corvette** | `92m` / `132m` | `6` | `225 / 350 m/s` | `0.48×` | `1500m` | `6.7s` | `3.3s` |
| **Frigate** | `254m` / `342m` | `15` | `190 / 292 m/s` | `0.30×` | `2400m` | `12.6s` | `6.3s` |
| **Cruiser** | `590m` / `895m` | `23` | `162 / 246 m/s` | `0.15×` | `4800m` | `29.6s` | `14.8s` |

---

## The 8-Gate Weapon Balance Test

Walk each weapon (and its slot-mate on the same mouse button) through all 8 gates in order.

### Gate 1 — Gun-Is-a-Gun Purity
- [ ] **No hidden scaling:** Weapon deals the same damage, range, and cooldown on every hull that can mount it.
- [ ] **Edge-to-edge measurement:** Projectiles spawn at muzzle and impact shield/hull edge; beams & tethers set `tetherEdgeBased: true` so large hulls (`r = 254–590m`) never swallow range.
- [ ] **Fair capacitor scaling (MMB):** Multi-turret banks pay capacitor **per shell / volley** (`secCapCostPerShot` / `secCapCost`), never flat time-drain that grants free extra shells to multi-turret ships.

### Gate 2 — Screen-Fraction & Sightline Check (`range_finder.html`)
Inspect the weapon in [`range_finder.html`](range_finder.html) against its primary hull's screen edge:
- **Small (`Fighter 686m` / `Corvette 1500m` half-screen):** Obeys Gate 3 minimum closing-time floors (`450 / 750 / 1000 / 1200m`).
- **Medium (`Frigate 2400m` half-screen — `2–3×` Corvette gun ranges!):**
  - **~1/3 Screen (Close / PD):** `750–900m` (`Flak`, `Plasma Battery`)
  - **~1/2–2/3 Screen (Brawl / Strike):** `1200–1500m` (`Thermite`, `Ion`, `Plasma Cannon`)
  - **~3/3 Screen Edge (Sniper / Cruise):** `2100–2400m` (`Railgun`, `Pincer Cruise`)
- **Large (`Cruiser 4800m` half-screen):** `2800m` (`Photon Torpedo`), `3600m` (`Heavy Railgun`, `Spinal Siege`), `4000m` (`Missile Storm`).
- [ ] **No unfair off-screen sniping:** Long-range standoff weapons carry dodgeable flight times (`>= 1.2s`) and clear laser/paint telegraphs or PD counters.

### Gate 3 — The 3-Clock Engagement Window Test
Verify all three clocks against the weapon's primary targets:
1. **Pass Window (`Range ÷ Head-On Closing Speed`):**
   - Point-Blank / Snap: **`>= 0.5s`** head-on (`~1.0s` pursuit)
   - Brawl / Dogfight Gun: **`>= 1.0–1.2s`** head-on (`~2.0s` pursuit)
   - Strike / Standoff: **`>= 1.5–2.0s`** head-on
2. **Projectile Flight Time (`Range ÷ Projectile Speed`):**
   - Anti-Fighter direct guns: **`<= 0.60s`** at max range (beyond `0.6s`, a `350–540 m/s` Fighter displaces `210–320m` off the lead point).
   - Dodgeable Warship Standoff (`Railgun`, `Pincer`): **`~1.1–1.6s`** at max range so a skilled defender can react and juke.
3. **Homing Fuel & Escape Speed (Missiles):**
   - Range represents curved flight fuel, not sniper range.
   - Missile top speed must remain outrunnable with Boost or shakeable via hard turn / PD intercept.
- [ ] All 3 clocks sit cleanly in their target band.

### Gate 4 — Easiness-to-Hit vs. Expected Damage Crossover (Slot-Mate Pair Test)
Compare the weapon directly against the **other weapon on the same mouse button & mount size** across realistic distances (`120m`, `200m`, `300m`, `450m`, `700m`, `1000m`, `1500m`, `2100m`):
- Compute **actual hit geometry** (cone width vs. target diameter `2 × r`, proximity fuse radius, spread, lead difficulty) × **real sustained & burst DPS** (including reloads and cooldowns).
- [ ] **Clear crossover curve:** Weapon A wins in its intended distance/situation; Weapon B wins in its own. Neither strictly dominates at every range.
- [ ] **Risk pays reward:** Shorter range, narrower timing window, or harder aim MUST pay noticeably higher burst or effective DPS; wider/easier/homing/longer-range weapons MUST deal lower raw DPS or offer clear counterplay.

### Gate 5 — Shield & Armor Law Integrity
Check breakpoints against `AR 0` (Fighter/Bomber), `AR 6` (Corvette), `AR 15` (Frigate), `AR 23` (Cruiser):
- [ ] **Light AA & anti-craft weapons** (`Autocannon`, `Shrapnel`, `Interceptors`, `Flak`) glance off heavy warship armor and do **not** out-damage primary LMB cannons on bare warship hull.
- [ ] **Shield-breakers** (`Plasma Cannon`, `Plasma Battery`) clearly beat kinetics vs. raised shields (`1.3–1.4×`).
- [ ] **Armor-crackers** (`Railgun`, `Heavy Railgun`) punch high AR with big single hits while taking a shield tax (`0.8×`).
- [ ] **Tactical disruptors** (`Ion Cannon`, `Thermite`) create clear tactical openings (mount fries, shield-regen pinning) without replacing raw LMB kill weapons.

### Gate 6 — Counter-Triangle Spatial Boundaries
Check how the weapon's range and tracking affect cross-class matchups **with zero ship-class rules**:
- [ ] **Fighter Guns vs. Corvette:** Fighters trying to gun down a Corvette enter its `750m` Twin `3.5 rad/s` Autocannon / `1200m` Twin Interceptor envelope.
- [ ] **Bomber Strike Ordnance vs. Frigate Flak:** Bomber `Thermite Rockets` (`1200m`) outrange Frigate `Flak Cannon` (`900m`) by `300m`, preserving a standoff launch-and-peel window against slower Frigates while faster Corvettes intercept Bombers.
- [ ] **Frigate vs. Corvette:** Imposing `254m` Frigate (`AR 15`, Twin Broadsides `1500–2100m`, Pincer `2400m`) decisively commands the battlefield against Corvettes.

### Gate 7 — Telegraph, Counterplay & Readability
- [ ] **Telegraph before big hits:** Standoff or burst weapons announce themselves clearly (Railgun laser sightline + commit flash, Pincer booster-drop snap, Ion fry-charge ring + `⚡ MOUNT FRIED` burst, Flak bright amber-steel airburst).
- [ ] **Active pilot counter:** Homing missiles and snipers can be defeated by Boost, lateral juke, hard break-turn, or manual PD fire.
- [ ] **Audio & visual clarity:** Shots, impacts, and status effects read clearly against dark space without whiting out multi-turret volleys.

### Gate 8 — Human Playtest & Telemetry Sign-Off
Verify in the in-game **Playtest Suite** (`✦ Playtest Suite`) across the relevant scenarios:
- [ ] **Damage-share sanity:** Primary guns do the heavy lifting in their role; homing/secondary/AA weapons don't silently dominate unrelated roles (e.g., Interceptors shouldn't account for >50% of Fighter dogfight kills; Flak shouldn't out-damage LMB vs. warships).
- [ ] **Human feel verdict:** Aiming, dodging, cadence, and counterplay rate **GREAT** in human playtesting.

---

## Permanent First-Principles Range Rules (`v0.19.47`)

1. **A Gun Is a Gun (Zero Ship Multipliers):** Every weapon has one fixed range regardless of hull (`750m` Autocannon on Fighter & Corvette; `1200m` Ion Cannon on Bomber & Frigate).
2. **True Clearance, Never Swallowed by the Hull:**
   - Ranges measure open travel distance **past the turret/muzzle** — 2D tactical rings draw at `mountOffset + range` so big hulls never swallow `254–590m` of their own range ring.
   - Curved cruise missiles (`Pincer Cruise`, `Missile Storm`) do **not** burn range during their sideways Stage-1 launch dogleg — stated range = real post-staging straight-line reach.
3. **3 Core Bands × Exact `1× : 2× : 4×` Mount Scaling (`Small → Medium → Large`):**
   - **Point-Blank / PD:** `450m` (Small) → `900m` (Medium)
   - **Line Battery LMB (Shield vs. Armor pair):** `750m` (Small) → `1500m / 1800m` (Medium) → `3000m / 3600m` (Large)
   - **Standoff Cruise / Homing RMB (owns long range at `1.6–1.8×` Line):** `1200m` (Small) → `3200m` (Medium) → `6400m` (Large)
4. **Screen-Edge Visibility Cap:** All aimed guns sit inside their primary hull's half-screen (`1800m` Railgun = `75%` of Frigate's `2400m` half-screen; `3600m` Heavy Rail = `75%` of Cruiser's `4800m` half-screen). Only radar-locked missiles reach past screen edge.
5. **Time-of-Flight + Turret Slew Lock Target Roles:** Short bands (`TOF ≤ 0.5–1.0s`, fast slew) catch agile Fighters/Bombers; long bands (`1.4–1.5s` line windup, `7–10s` cruise) punish warships while staying dodgeable by strike craft.
6. **Mid-Band Exceptions Exist Only for Cross-Class Boundaries:** `1000m` Assault Rockets (between `750m` Auto and `1200m` Interceptors) and `1200m` Thermite / Ion Cannon (`+300m` outside Frigate `900m` Flak PD, well inside Frigate `1500–1800m` main guns).

## Standardized Fleet-Scale Range Ladder (`v0.19.47`)

| Mount Size | Range | Role / Rule Band | Active Core Weapons |
|---|---:|---|---|
| **Small** | **`450m`** | Band 1: Point-Blank (`1×`) | **Shrapnel Cannon** (`shrapnel_cone`) |
| **Small** | **`750m`** | Band 2: Line Brawl (`1×`) | **Autocannon** (`ballistic_stream`) |
| **Small** | **`1000m`** | Mid-Band Strike (Rule 6) | **Assault Rockets** (`dumbfire_rocket`) |
| **Small** | **`1200m`** | Band 3: Homing (`1.60×` Auto, `3.8s` life) | **Interceptor Missiles** (`swarm_missile`) |
| **Medium** | **`900m`** | Band 1: Close / PD (`2×` Small) | **Flak Cannon** (`900m`, `1750 u/s`), **Plasma Battery** (`900m`) |
| **Medium** | **`1200m`** | Mid-Band Strike / EW (Rule 6) | **Thermite Assault Rockets** (`1200m`), **Ion Cannon** (`1200m` shield-edge) |
| **Medium** | **`1500m`** | Band 2A: Line Shield-Melter (`2×` Auto) | **Plasma Cannon** (`plasma_bolt`, `1250 u/s`) |
| **Medium** | **`1800m`** | Band 2B: Line Armor-Cracker (`+20%` reach) | **Railgun** (`railgun`, `1250 u/s`, `96 dmg`) |
| **Medium** | **`3200m`** | Band 3: Standoff Cruise (`1.78×` Rail, post-stage) | **Pincer Cruise** (`flanker_missiles`, `9.2s` life) |
| **Large** | **`3000m`** | Band 2A: Cruiser Line Brawl (`4×` Auto / `2×` Med) | **Photon Torpedo** (`photon_torpedo`, `4.0s` life) |
| **Large** | **`3600m`** | Band 2B: Cruiser Heavy Line (`2×` Railgun) | **Heavy Railgun** (`mass_driver`), **Spinal Siege Beam** (`spinal_siege`) |
| **Large** | **`6400m`** | Band 3: Fleet Cruise (`2×` Pincer / `1.78×` Heavy Rail, post-stage) | **Missile Storm** (`macross_swarm`, `12.6s` life) |

---

## Core-15 Weapon Audit Tracker

Track our systematic walk through all 15 active core weapons:

| Mount | Slot | Weapon (`id`) | Live Range / Speed | Status | Key Findings / Next Action |
|---|---|---|---|---|---|
| **Small** | LMB | **Autocannon** (`ballistic_stream`) | `750m` · `1260 u/s` | **Balanced ✓** | `750m` (`v0.19.34`): no-mag `0.42s` 3-round burst (`47.1` raw DPS); great on Fighters & 2-button Corvettes. |
| **Small** | LMB | **Shrapnel Cannon** (`shrapnel_cone`) | `450m` · `1120 u/s` | **Balanced ✓** | `450m` (`v0.19.38`): `7 × 9.5` (`66.5` burst), `±7.5°`, `1120 u/s` — rated **GREAT** in human playtest #1! |
| **Small** | RMB | **Assault Rockets** (`dumbfire_rocket`) | `1000m` · `240→980 u/s` | **Balanced ✓** | `1000m` (`v0.19.32`): `3.2s` lifetime; great on Fighters & Rocket Gunboat Corvettes. |
| **Small** | RMB | **Interceptor Missiles** (`swarm_missile`) | `1200m` · `260→400 u/s` | **Balanced ✓** | `1200m` (`v0.19.46`: `3.8s` life so it reaches full `1200m`), `3.95s` CD, `1.30 rad` break-turn cone — rated **Fair & crisp** in #1! |
| **Medium** | LMB | **Plasma Cannon** (`plasma_bolt`) | `1500m` · `1250 u/s` | **Playtest Pending** | Band 2A Line Shield-Melter (`2×` Auto, `1.3×` shields, `29.3` raw DPS, zero charge). |
| **Medium** | LMB | **Railgun** (`railgun`) | `1800m` · `1250 u/s` | **Playtest Pending** | `v0.19.47`: Option-2 Line Armor-Cracker (`1800m`, `1250 u/s`, `96 dmg`, `0.8×` shields, `81%` pen vs Frigate `AR 22`) — paired with `1500m` Plasma Cannon; missiles own standoff. |
| **Medium** | RMB | **Thermite Assault Rockets** (`rocket_salvo`) | `1200m` · `200→740 u/s` | **Playtest Pending** | `1200m` (`300m` outside `900m` Flak); Bomber AI closes inside `680m` edge (`v0.19.39`). |
| **Medium** | RMB | **Ion Cannon** (`siphon_tether`) | `1200m` edge · `1120 u/s` | **Playtest Pending** | `1200m` shield-edge helix bolt; blocked by shields, fries exposed arc mounts cleanly. |
| **Medium** | RMB | **Pincer Cruise** (`flanker_missiles`) | `3200m` · `310→465 u/s` | **Playtest Pending** | `v0.19.47`: `3200m` honest post-staging reach (`1.78×` Railgun, Stage-1 dogleg doesn't burn range, `9.2s` life, `0.04` straight-dart dash). |
| **Medium** | MMB | **Flak Cannon** (`heavy_rotary`) | `900m` · `1750 u/s` | **Playtest Pending** | `v0.19.44`: full-range `68m` proximity / `84m` airburst, tight `0.014–0.028` spread, alignment-gated turrets, MMB lead pip. |
| **Medium** | MMB | **Plasma Battery** (`plasma_battery`) | `900m` · `960 u/s` | **Playtest Pending** | `900m` (`2×` Shrapnel, `1.4×` shields, `16%` cap/turret). |
| **Large** | LMB | **Heavy Railgun** (`mass_driver`) | `3600m` · `2450 u/s` | **Cruiser Pass** | Band 2B Cruiser Heavy Line (`2×` Railgun, `75%` Cruiser half-screen). |
| **Large** | LMB | **Photon Torpedo** (`photon_torpedo`) | `3000m` · `980→1180 u/s` | **Cruiser Pass** | `v0.19.47`: Band 2A Cruiser Line Brawl (`2×` Plasma Cannon, `4×` Autocannon, `4.0s` life). |
| **Large** | RMB | **Spinal Siege Beam** (`spinal_siege`) | `3600m` · Instant | **Cruiser Pass** | Band 2B Cruiser Heavy Line (`75%` Cruiser half-screen). |
| **Large** | RMB | **Missile Storm** (`macross_swarm`) | `6400m` · `360→640 u/s` | **Cruiser Pass** | `v0.19.47`: `6400m` honest post-staging reach (`2×` Pincer, `1.78×` Heavy Railgun, `12.6s` life). |

---

## How to Use This Document in Every Balance Pass
1. Pick one **Slot Pair** (e.g., Small LMB, Small RMB, Medium MMB, Medium LMB, Medium RMB).
2. Run **Gates 1–7** on paper + in [`range_finder.html`](range_finder.html) before editing `js/data/weapons.js`.
3. Apply the agreed tuning, sync `WEAPONS_SPEC.md`, and mark the tracker row **Playtest Pending**.
4. Run **Gate 8** (Human Playtest Suite) and promote to **Balanced ✓** once telemetry and feel agree.
