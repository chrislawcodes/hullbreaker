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

## Standardized Fleet-Scale Range Ladder (Option C — Exact `1 : 2 : 3` Screen Thirds)

| Mount Size | Range | Role / Rule Band | Active Core Weapons |
|---|---:|---|---|
| **Small** | **`500m`** | Short (`1/3` screen) | **Shrapnel Cannon** (`shrapnel_cannon`) |
| **Small** | **`1000m`** | Mid (`2/3` screen · `2×`) | **Autocannon** (`autocannon`) |
| **Small** | **`1500m`** | Long (`3/3` screen edge · `3×`) | **Assault Rockets** (`assault_rockets`), **Interceptor Missiles** (`interceptor_missiles`, `4.6s` life) |
| **Medium** | **`1000m`** | Short / PD (`1/3` screen · `2×` Small) | **Flak Cannon** (`1000m`, `1750 u/s`), **Plasma Battery** (`1000m`) |
| **Medium** | **`2000m`** | Mid Direct-Fire (`2/3` screen · `2×`) | **Plasma Cannon** (`2000m`), **Railgun** (`2000m`), **Ion Cannon** (`2000m`), **Thermite Assault Rockets** (`2000m`) |
| **Medium** | **`3000m`** | Long Standoff (`3/3` screen edge · `3×`) | **Pincer Cruise** (`pincer_cruise`, `9.2s` life) |
| **Large** | **`4000m`** | Mid Capital (`2/3` screen · `2×` Med) | **Photon Torpedo** (`4000m`, `4.5s` life), **Heavy Railgun** (`heavy_railgun`), **Spinal Siege Beam** (`spinal_siege`) |
| **Large** | **`6000m`** | Long Fleet Cruise (`3/3` screen edge · `3×`) | **Missile Storm** (`missile_storm`, `12.0s` life) |

---

## Core-15 Weapon Audit Tracker

Track our systematic walk through all 15 active core weapons:

| Mount | Slot | Weapon (`id`) | Live Range / Speed | Status | Key Findings / Next Action |
|---|---|---|---|---|---|
| **Small** | LMB | **Autocannon** (`autocannon`) | `1000m` · `1260 u/s` | **Balanced ✓** | `1000m` Small Mid (`2/3` screen · `0.79s` max TOF): no-mag `0.42s` 3-round burst (`47.1` raw DPS). |
| **Small** | LMB | **Shrapnel Cannon** (`shrapnel_cannon`) | `500m` · `1120 u/s` | **Balanced ✓** | `500m` Small Short (`1/3` screen · `11 × 3`, `±16.5°`). |
| **Small** | RMB | **Assault Rockets** (`assault_rockets`) | `1500m` · `240→980 u/s` | **Balanced ✓** | `1500m` Small Long (`3/3` screen edge · `3.2s` life). |
| **Small** | RMB | **Interceptor Missiles** (`interceptor_missiles`) | `1500m` · `260→400 u/s` | **Balanced ✓** | `1500m` Small Long (`3/3` screen edge · `4.6s` life, `1.30 rad` break-turn cone). |
| **Medium** | LMB | **Plasma Cannon** (`plasma_cannon`) | `2000m` · `1250 u/s` | **Playtest Pending** | `2000m` Medium Mid (`2/3` screen · `1.3×` shields, zero charge, twin salvo). |
| **Medium** | LMB | **Railgun** (`railgun`) | `2000m` · `1250 u/s` | **Playtest Pending** | `2000m` Medium Mid (`2/3` screen · `96 dmg` armor-cracker, `0.68s` telegraph, `0.8×` shields). |
| **Medium** | RMB | **Thermite Assault Rockets** (`thermite_rockets`) | `2000m` · `200→740 u/s` | **Playtest Pending** | `2000m` Medium Mid (`2×` Frigate `1000m` Flak, `4.4s` life); rated **GREAT** in human Bomber test! |
| **Medium** | RMB | **Ion Cannon** (`ion_cannon`) | `2000m` · `1120 u/s` | **Playtest Pending** | `2000m` Medium Mid aimed double-helix bolt; blocked by shields, fries exposed arc mounts for `3.8s`. |
| **Medium** | RMB | **Pincer Cruise** (`pincer_cruise`) | `3000m` · `310→465 u/s` | **Playtest Pending** | `3000m` Medium Long (`3/3` screen edge, post-staging reach, `9.2s` life). |
| **Medium** | MMB | **Flak Cannon** (`flak_cannon`) | `1000m` · `1750 u/s` | **Playtest Pending** | `1000m` Medium Short (`1/3` screen · `6.5×2`, `1.0×` hull, brightened tracers/airbursts + AI PD fix). |
| **Medium** | MMB | **Plasma Battery** (`plasma_battery`) | `1000m` · `960 u/s` | **Playtest Pending** | `1000m` Medium Short (`1/3` screen · `1.4×` shields, `16%` cap/turret). |
| **Large** | LMB | **Heavy Railgun** (`heavy_railgun`) | `4000m` · `2450 u/s` | **Cruiser Pass** | `4000m` Large Mid (`2/3` screen · `2.15s` life). |
| **Large** | LMB | **Photon Torpedo** (`photon_torpedo`) | `4000m` · `980→1180 u/s` | **Cruiser Pass** | `4000m` Large Mid (`2/3` screen · `4.5s` life). |
| **Large** | RMB | **Spinal Siege Beam** (`spinal_siege`) | `4000m` · Instant | **Cruiser Pass** | `4000m` Large Mid (`2/3` screen). |
| **Large** | RMB | **Missile Storm** (`missile_storm`) | `6000m` · `360→640 u/s` | **Cruiser Pass** | `6000m` Large Long (`3/3` screen edge · `12.0s` life). |

---

## How to Use This Document in Every Balance Pass
1. Pick one **Slot Pair** (e.g., Small LMB, Small RMB, Medium MMB, Medium LMB, Medium RMB).
2. Run **Gates 1–7** on paper + in [`range_finder.html`](range_finder.html) before editing `js/data/weapons.js`.
3. Apply the agreed tuning, sync `WEAPONS_SPEC.md`, and mark the tracker row **Playtest Pending**.
4. Run **Gate 8** (Human Playtest Suite) and promote to **Balanced ✓** once telemetry and feel agree.
