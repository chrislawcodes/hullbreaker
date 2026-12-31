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

## Reference Hull Envelopes (`1440×900` · Vertical `1.0×` Auto-Fit Zoom)

| Hull | Radius / Shield | Armor (AR) | Cruise / Boost | Max Weapon Reach | Vert-Fit Zoom | Vert Half-Screen | Horiz Half-Screen | Center → Horiz Edge |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| **Fighter** | `22m` / `None` | `0` | `350 / 540 m/s` | `822m` (`800m` RMB) | `0.53×` | `855m` | `1368m` | `3.9s` (`2.5s` boost) |
| **Bomber** | `35m` / `None` | `0` | `200 / 305 m/s` | `1635m` (`1600m` RMB) | `0.26×` | `1700m` | `2721m` | `13.6s` |
| **Corvette** | `92m` / `132m` | `6` | `235 / 365 m/s` | `932m` (`800m` RMB) | `0.46×` | `969m` | `1551m` | `6.6s` |
| **Frigate** | `254m` / `342m` | `22` | `185 / 285 m/s` | `3542m` (`3200m` Pincer) | `0.12×` | `3684m` | `5894m` | `31.9s` |
| **Cruiser** | `590m` / `895m` | `24` | `160 / 245 m/s` | `7295m` (`6400m` Storm) | `0.06×` | `7587m` | `12139m` | `75.9s` |

---

## The 8-Gate Weapon Balance Test

Walk each weapon (and its slot-mate on the same mouse button) through all 8 gates in order.

### Gate 1 — Gun-Is-a-Gun Purity
- [ ] **No hidden scaling:** Weapon deals the same damage, range, and cooldown on every hull that can mount it.
- [ ] **Edge-to-edge measurement:** Projectiles and beams measure open travel distance outward from the shooter's shield perimeter (or hull edge if shieldless) so large hulls (`r = 254–590m`) never swallow range.
- [ ] **Fair capacitor scaling (MMB):** Multi-turret banks pay capacitor **per shell / volley** (`secCapCostPerShot` / `secCapCost`), never flat time-drain that grants free extra shells to multi-turret ships.

### Gate 2 — Screen-Fraction & Sightline Check (`range_finder.html`)
Inspect the weapon in [`range_finder.html`](range_finder.html) under the **Vertical `1.0×` Auto-Fit Zoom Rule** (`computeWeaponFitZoom` fills `~96%` of the vertical half-height with the ship's farthest weapon, keeping the full 360° Long Range ring visible top-to-bottom while leaving wide horizontal buffer on 16:10 / 16:9 monitors):
- **Small (`250 / 400 / 800m` — exact `1.25 : 2 : 4`, `1/4` of Medium):** `250m` Short (`Shrapnel`), `400m` Mid (`Autocannon`), `800m` Long (`Assault Rockets`, `Interceptor Missiles`).
- **Medium (`1000 / 1600 / 3200m` — exact `1.25 : 2 : 4`):** `1000m` Short/PD (`Flak`, `Plasma Battery`), `1600m` Mid (`Plasma Cannon`, `Railgun`, `Ion Cannon`, `Thermite`), `3200m` Long (`Pincer Cruise`).
- **Large (`3200 / 6400m` — `2 : 4`):** `3200m` Mid (`Heavy Railgun`, `Photon Torpedo`, `Spinal Siege`), `6400m` Long (`Missile Storm`).
- [ ] **No unfair off-screen sniping:** Long-range standoff weapons fit completely inside the vertical viewport ring and carry dodgeable flight times (`>= 1.2s`) with clear laser/paint telegraphs or PD counters.

### Gate 3 — The 3-Clock Engagement Window Test
Verify all three clocks against the weapon's primary targets:
1. **Pass Window (`Range ÷ Head-On Closing Speed`):**
   - Point-Blank / Snap: **`>= 0.35s`** head-on (`~0.7s` pursuit)
   - Brawl / Dogfight Gun: **`>= 0.55–1.2s`** head-on (`~1.1–2.0s` pursuit)
   - Strike / Standoff: **`>= 1.1–2.0s`** head-on
2. **Projectile Flight Time (`Range ÷ Projectile Speed`):**
   - Anti-Fighter direct guns: **`<= 0.35s`** at max range (`400 / 1260 = 0.32s` Autocannon, `250 / 1120 = 0.22s` Shrapnel).
   - Dodgeable Warship Line (`Railgun`, `Plasma`, `Ion`): **`~1.2–1.5s`** at max range so a skilled defender can react and juke.
3. **Homing Fuel & Escape Speed (Missiles):**
   - Range represents curved flight fuel, not sniper range.
   - Missile top speed must remain outrunnable with Boost or shakeable via hard turn / PD intercept.
- [ ] All 3 clocks sit cleanly in their target band.

### Gate 4 — Easiness-to-Hit vs. Expected Damage Crossover (Slot-Mate Pair Test)
Compare the weapon directly against the **other weapon on the same mouse button & mount size** across realistic distances (`120m`, `200m`, `250m`, `400m`, `800m`, `1000m`, `1600m`, `3200m`):
- Compute **actual hit geometry** (cone width vs. target diameter `2 × r`, proximity fuse radius, spread, lead difficulty) × **real sustained & burst DPS** (including reloads and cooldowns).
- [ ] **Clear crossover curve:** Weapon A wins in its intended distance/situation; Weapon B wins in its own. Neither strictly dominates at every range.
- [ ] **Risk pays reward:** Shorter range, narrower timing window, or harder aim MUST pay noticeably higher burst or effective DPS; wider/easier/homing/longer-range weapons MUST deal lower raw DPS or offer clear counterplay.

### Gate 5 — Shield & Armor Law Integrity
Check breakpoints against `AR 0` (Fighter/Bomber), `AR 6` (Corvette), `AR 22` (Frigate), `AR 24` (Cruiser):
- [ ] **Light AA & anti-craft weapons** (`Autocannon`, `Shrapnel`, `Interceptors`, `Flak`) glance off heavy warship armor and do **not** out-damage primary LMB cannons on bare warship hull.
- [ ] **Shield-breakers** (`Plasma Cannon`, `Plasma Battery`) clearly beat kinetics vs. raised shields (`1.3–1.4×`).
- [ ] **Armor-crackers** (`Railgun`, `Heavy Railgun`) punch high AR with big single hits while taking a shield tax (`0.8×`).
- [ ] **Tactical disruptors** (`Ion Cannon`, `Thermite`) create clear tactical openings (mount fries, shield-regen pinning) without replacing raw LMB kill weapons.

### Gate 6 — Counter-Triangle Spatial Boundaries
Check how the weapon's range and tracking affect cross-class matchups **with zero ship-class rules**:
- [ ] **Fighter Guns vs. Corvette:** Fighters trying to gun down a Corvette enter its `400m` Twin `3.5 rad/s` Autocannon / `800m` Twin Interceptor envelope.
- [ ] **Bomber Strike Ordnance vs. Frigate Flak:** Bomber `Thermite Rockets` (`1600m`) outrange Frigate `Flak Cannon` (`1000m`) by `+600m` (`1.6×`), preserving a standoff launch-and-peel window against slower Frigates while faster Corvettes intercept Bombers.
- [ ] **Frigate vs. Corvette:** Imposing `254m` Frigate (`AR 22`, Twin Broadsides `1600m`, Pincer `3200m`) decisively commands the battlefield against Corvettes (`4×` Small range!).

### Gate 7 — Telegraph, Counterplay & Readability
- [ ] **Telegraph before big hits:** Standoff or burst weapons announce themselves clearly (Railgun laser sightline + commit flash, Pincer booster-drop snap, Ion fry-charge ring + `⚡ MOUNT FRIED` burst, Flak bright amber-steel airburst).
- [ ] **Active pilot counter:** Homing missiles and snipers can be defeated by Boost, lateral juke, hard break-turn, or manual PD fire.
- [ ] **Audio & visual clarity:** Shots, impacts, and status effects read clearly against dark space without whiting out multi-turret volleys.

### Gate 8 — Human Playtest & Telemetry Sign-Off
Verify in the in-game **Playtest Suite** (`✦ Playtest Suite`) across the relevant scenarios:
- [ ] **Damage-share sanity:** Primary guns do the heavy lifting in their role; homing/secondary/AA weapons don't silently dominate unrelated roles (e.g., Interceptors shouldn't account for >50% of Fighter dogfight kills; Flak shouldn't out-damage LMB vs. warships).
- [ ] **Human feel verdict:** Aiming, dodging, cadence, and counterplay rate **GREAT** in human playtesting.

---

## Permanent First-Principles Range Rules (`v0.19.62`)

1. **A Gun Is a Gun (Zero Ship Multipliers):** Every weapon has one fixed range regardless of hull (`400m` Autocannon on Fighter & Corvette; `1600m` Ion Cannon on Bomber & Frigate).
2. **True Clearance, Never Swallowed by the Hull:**
   - Ranges measure open travel distance **outward from the shield perimeter** (or hull edge if shieldless) so big hulls never swallow `254–590m` of their own range ring.
   - Curved cruise missiles (`Pincer Cruise`, `Missile Storm`) do **not** burn range during their sideways Stage-1 launch dogleg — stated range = real post-staging straight-line reach.
3. **Exact `1.25 : 2 : 4` Range Bands (`Small 1× → Medium 4× → Large 8×`):**
   - Short → Mid is an exact `1.6×` step while Mid → Long stays a decisive **`2.0×`** doubling, with Small sized for `22m` Fighters (`250 / 400 / 800m`) and Medium exactly `4×` Small (`1000 / 1600 / 3200m`):
     - **Small:** `250m` Short → `400m` Mid (`1.6×`) → `800m` Long (`2×`)
     - **Medium:** `1000m` Short/PD → `1600m` Mid (`1.6×`) → `3200m` Long (`2×`)
     - **Large:** `3200m` Mid → `6400m` Long (`2×`)
4. **Vertical `1.0×` Auto-Fit Default Zoom Rule (`computeWeaponFitZoom`):** Default spawn zoom automatically fits each ship's farthest equipped weapon to the full vertical axis (`~96%` of vertical half-height, `marginFactor = 1.04`), so the entire 360° Long Range ring is visible top-to-bottom with wide horizontal spotting buffer on widescreen displays.
5. **Time-of-Flight + Turret Slew Lock Target Roles:** Small direct guns (`TOF ≤ 0.35s`, fast slew) catch agile Fighters/Bombers; Medium/Large Mid bands (`1.3–1.4s` flight) duel warships while staying dodgeable by strike craft; Long bands (`2.5–11s` cruise/homing) punish slow line ships and can be countered by PD or break-turns.

## Standardized Fleet-Scale Range Ladder (`v0.19.62` · Exact `1.25 : 2 : 4` · `1.6×` Short→Mid · `2×` Mid→Long)

| Mount Size | Range | Band (Vert-Fit Frame) | Active Core Weapons |
|---|---:|---|---|
| **Small** | **`250m`** | Short (`1.25×` · `~31%` vert) | **Shrapnel Cannon** (`shrapnel_cannon`) |
| **Small** | **`400m`** | Mid (`2×` · `~49%` vert) | **Autocannon** (`autocannon`) |
| **Small** | **`800m`** | Long (`4×` · `~96%` vert) | **Assault Rockets** (`assault_rockets`, `2.3s` life), **Interceptor Missiles** (`interceptor_missiles`, `2.8s` life) |
| **Medium** | **`1000m`** | Short / PD (`4×` Small · `~36%` vert) | **Flak Cannon** (`1000m`, `1750 u/s`), **Plasma Battery** (`1000m`) |
| **Medium** | **`1600m`** | Mid Direct-Fire (`4×` Small · `~53%` vert) | **Plasma Cannon** (`1600m`), **Railgun** (`1600m`), **Ion Cannon** (`1600m`), **Thermite Assault Rockets** (`1600m`) |
| **Medium** | **`3200m`** | Long Standoff (`2×` Mid · `~96%` vert) | **Pincer Cruise** (`pincer_cruise`, `9.6s` life) |
| **Large** | **`3200m`** | Mid Capital (`2×` Med · `~54%` vert) | **Photon Torpedo** (`3200m`, `3.8s` life), **Heavy Railgun** (`heavy_railgun`), **Spinal Siege Beam** (`spinal_siege`) |
| **Large** | **`6400m`** | Long Fleet Cruise (`2×` Mid · `~96%` vert) | **Missile Storm** (`missile_storm`, `12.6s` life) |

---

## Core-15 Weapon Audit Tracker

Track our systematic walk through all 15 active core weapons:

| Mount | Slot | Weapon (`id`) | Live Range / Speed | Status | Key Findings / Next Action |
|---|---|---|---|---|---|
| **Small** | LMB | **Autocannon** (`autocannon`) | `400m` · `1260 u/s` | **Balanced ✓** | `400m` Small Mid (`0.32s` max TOF): no-mag `0.42s` 3-round burst (`47.1` raw DPS). |
| **Small** | LMB | **Shrapnel Cannon** (`shrapnel_cannon`) | `250m` · `1120 u/s` | **Balanced ✓** | `250m` Small Short (`0.22s` max TOF · `11 × 3`, `±16.5°`). |
| **Small** | RMB | **Assault Rockets** (`assault_rockets`) | `800m` · `240→980 u/s` | **Balanced ✓** | `800m` Small Long (`2.3s` life, exact `2×` Autocannon). |
| **Small** | RMB | **Interceptor Missiles** (`interceptor_missiles`) | `800m` · `260→400 u/s` | **Balanced ✓** | `800m` Small Long (`2.8s` life, `1.30 rad` break-turn cone). |
| **Medium** | LMB | **Plasma Cannon** (`plasma_cannon`) | `1600m` · `1250 u/s` | **Playtest Pending** | `1600m` Medium Mid (`1.3×` shields, zero charge, twin salvo). |
| **Medium** | LMB | **Railgun** (`railgun`) | `1600m` · `1250 u/s` | **Playtest Pending** | `1600m` Medium Mid (`96 dmg` armor-cracker, `0.68s` telegraph, `0.8×` shields). |
| **Medium** | RMB | **Thermite Assault Rockets** (`thermite_rockets`) | `1600m` · `200→740 u/s` | **Playtest Pending** | `1600m` Medium Mid (`+600m` outside Frigate `1000m` Flak, `3.8s` life). |
| **Medium** | RMB | **Ion Cannon** (`ion_cannon`) | `1600m` · `1120 u/s` | **Playtest Pending** | `1600m` Medium Mid aimed double-helix bolt; blocked by shields, fries exposed arc mounts for `3.8s`. |
| **Medium** | RMB | **Pincer Cruise** (`pincer_cruise`) | `3200m` · `310→465 u/s` | **Playtest Pending** | `3200m` Medium Long (`2×` Line, post-staging reach, `9.6s` life). |
| **Medium** | MMB | **Flak Cannon** (`flak_cannon`) | `1000m` · `1750 u/s` | **Playtest Pending** | `1000m` Medium Short (`1.25×` lifted Short · `6.5×2`, `1.0×` hull, brightened tracers/airbursts + AI PD fix). |
| **Medium** | MMB | **Plasma Battery** (`plasma_battery`) | `1000m` · `960 u/s` | **Playtest Pending** | `1000m` Medium Short (`1.25×` lifted Short · `1.4×` shields, `16%` cap/turret). |
| **Large** | LMB | **Heavy Railgun** (`heavy_railgun`) | `3200m` · `2450 u/s` | **Cruiser Pass** | `3200m` Large Mid (`1.8s` life). |
| **Large** | LMB | **Photon Torpedo** (`photon_torpedo`) | `3200m` · `980→1180 u/s` | **Cruiser Pass** | `3200m` Large Mid (`3.8s` life). |
| **Large** | RMB | **Spinal Siege Beam** (`spinal_siege`) | `3200m` · Instant | **Cruiser Pass** | `3200m` Large Mid. |
| **Large** | RMB | **Missile Storm** (`missile_storm`) | `6400m` · `360→640 u/s` | **Cruiser Pass** | `6400m` Large Long (`2×` Capital Line, `12.6s` life). |

---

## How to Use This Document in Every Balance Pass
1. Pick one **Slot Pair** (e.g., Small LMB, Small RMB, Medium MMB, Medium LMB, Medium RMB).
2. Run **Gates 1–7** on paper + in [`range_finder.html`](range_finder.html) before editing `js/data/weapons.js`.
3. Apply the agreed tuning, sync `WEAPONS_SPEC.md`, and mark the tracker row **Playtest Pending**.
4. Run **Gate 8** (Human Playtest Suite) and promote to **Balanced ✓** once telemetry and feel agree.
