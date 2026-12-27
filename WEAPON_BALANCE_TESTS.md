# BITTER ORBIT — Weapon Balance Test Protocol

A repeatable **8-Gate Audit** that every active weapon in [`js/data/weapons.js`](js/data/weapons.js) must pass before we call it balanced.
Companion to [`WEAPONS_SPEC.md`](WEAPONS_SPEC.md) (which holds the live stat tables and hard invariants) and the live in-game Range Finder ([`range_finder.html`](range_finder.html)).

---

## Core Philosophy
- **A gun is a gun:** Zero ship-class combat rules and zero hidden ship-hull multipliers (`range`, `damage`, `power`, `cooldown`). Turret tracking is strictly constant by mount size (`Small 3.5` / `Medium 2.0` / `Large 0.5 rad/s`).
- **Emergent Counter Triangle:** Corvettes beat Fighters & Bombers → Frigates beat Corvettes → Fighters & 3× Thermite Bombers threaten / beat Frigates — emerging naturally from **range, speed, mount size, armor rating, and capacitor economics**.
- **Feel verified by math, then by human hands:** Do the geometry and clock math *before* tuning, verify live in the Range Finder, then confirm in the in-game Playtest Suite.

---

## Reference Hull Envelopes (`1440px` Horizontal Half-Screen)

| Hull | Radius / Shield | Armor (AR) | Cruise / Boost | Zoom | Half-Screen | Center → Edge | Head-On Crossing |
|---|---:|---:|---:|---:|---:|---:|---:|
| **Fighter** | `22m` / `None` | `0` | `350 / 540 m/s` | `1.05×` | `686m` | `2.0s` (`1.3s` boost) | `1.0s` (`0.6s` boost) |
| **Bomber** | `35m` / `None` | `0` | `220 / 335 m/s` | `0.85×` | `847m` | `3.9s` | `1.9s` |
| **Corvette** | `92m` / `132m` | `6` | `225 / 350 m/s` | `0.48×` | `1500m` | `6.7s` | `3.3s` |
| **Frigate** | `212m` / `285m` | `15` | `190 / 292 m/s` | `0.34×` | `2118m` | `11.2s` | `5.6s` |
| **Cruiser** | `590m` / `895m` | `23` | `162 / 246 m/s` | `0.15×` | `4800m` | `29.6s` | `14.8s` |

---

## The 8-Gate Weapon Balance Test

Walk each weapon (and its slot-mate on the same mouse button) through all 8 gates in order.

### Gate 1 — Gun-Is-a-Gun Purity
- [ ] **No hidden scaling:** Weapon deals the same damage, range, and cooldown on every hull that can mount it.
- [ ] **Edge-to-edge measurement:** Projectiles spawn at muzzle and impact shield/hull edge; beams & tethers set `tetherEdgeBased: true` so large hulls (`r = 212–590m`) never swallow range.
- [ ] **Fair capacitor scaling (MMB):** Multi-turret banks pay capacitor **per shell / volley** (`secCapCostPerShot` / `secCapCost`), never flat time-drain that grants free extra shells to multi-turret ships.

### Gate 2 — Screen-Fraction & Sightline Check (`range_finder.html`)
Inspect the weapon in [`range_finder.html`](range_finder.html) against its primary hull's screen edge:
- **Warship standard (`Medium` anchored to Corvette `1500m` half-screen):**
  - **Point-Blank:** `~1/3` screen (`~500–720m`)
  - **Brawl:** `~2/3` screen (`~800–1050m`)
  - **Strike / Line:** `~3/3` screen (`~1080–1500m`)
  - **Beyond Screen:** `> 1.0×` screen (`~1350–1750m`) — *allowed ONLY with a dodgeable flight time (`>= 0.9s`) or clear telegraph/PD counter.*
- **Strike Craft note (`Small` on Fighter `686m`):** Because Fighters cross half-screen in `2.0s` (`1.0s` head-on), obey **Gate 3's minimum time-window floors** rather than shrinking guns below hittable durations.
- [ ] **No unfair off-screen sniping:** Fast, untelegraphed direct-fire guns stay inside or right at their primary hull's screen edge.

### Gate 3 — The 3-Clock Engagement Window Test
Verify all three clocks against the weapon's primary targets:
1. **Pass Window (`Range ÷ Head-On Closing Speed`):**
   - Point-Blank / Snap: **`>= 0.5s`** head-on (`~1.0s` pursuit)
   - Brawl / Dogfight Gun: **`>= 1.0–1.2s`** head-on (`~2.0s` pursuit)
   - Strike / Standoff: **`>= 1.5–2.0s`** head-on
2. **Projectile Flight Time (`Range ÷ Projectile Speed`):**
   - Anti-Fighter direct guns: **`<= 0.60s`** at max range (beyond `0.6s`, a `350–540 m/s` Fighter displaces `210–320m` off the lead point).
   - Dodgeable Warship Standoff (`Railgun`, `Pincer`): **`~0.9–1.4s`** at max range so a skilled defender can react and juke.
3. **Homing Fuel & Escape Speed (Missiles):**
   - Range represents curved flight fuel, not sniper range.
   - Missile top speed must remain outrunnable with Boost or shakeable via hard turn / PD intercept.
- [ ] All 3 clocks sit cleanly in their target band.

### Gate 4 — Easiness-to-Hit vs. Expected Damage Crossover (Slot-Mate Pair Test)
Compare the weapon directly against the **other weapon on the same mouse button & mount size** across realistic distances (`120m`, `200m`, `300m`, `450m`, `700m`, `1000m`, `1400m`):
- Compute **actual hit geometry** (cone width vs. target diameter `2 × r`, proximity fuse radius, spread, lead difficulty) × **real sustained & burst DPS** (including reloads and cooldowns).
- [ ] **Clear crossover curve:** Weapon A wins in its intended distance/situation; Weapon B wins in its own. Neither strictly dominates at every range.
- [ ] **Risk pays reward:** Shorter range, narrower timing window, or harder aim MUST pay noticeably higher burst or effective DPS; wider/easier/homing/longer-range weapons MUST deal lower raw DPS or offer clear counterplay.

### Gate 5 — Shield & Armor Law Integrity
Check breakpoints against `AR 0` (Fighter/Bomber), `AR 6` (Corvette), `AR 15` (Frigate), `AR 23` (Cruiser):
- [ ] **Light AA & anti-craft weapons** (`Autocannon`, `Shrapnel`, `Interceptors`, `Flak`) glance off heavy warship armor and do **not** out-damage primary LMB cannons on bare warship hull.
- [ ] **Shield-breakers** (`Plasma Cannon`, `Plasma Battery`) clearly beat kinetics vs. raised shields (`1.3–1.4×`).
- [ ] **Armor-crackers** (`Railgun`, `Heavy Railgun`) punch high AR with big single hits while taking a shield tax (`0.8×`).
- [ ] **Tactical disruptors** (`Ion Beam`, `Thermite`) create clear tactical openings (mount fries, shield-regen pinning) without replacing raw LMB kill weapons.

### Gate 6 — Counter-Triangle Spatial Boundaries
Check how the weapon's range and tracking affect cross-class matchups **with zero ship-class rules**:
- [ ] **Fighter Guns vs. Corvette Flak:** Fighters trying to gun down a Corvette must enter (or closely contest) Corvette AA Flak range.
- [ ] **Bomber Strike Ordnance vs. Frigate Flak:** Bomber `Thermite Rockets` outrange `Flak Cannon` by `>= 250m`, preserving a standoff launch-and-peel window against slower Frigates while faster Corvettes can push in to trap Bombers.
- [ ] **Frigate vs. Corvette:** Frigate broadsides + `AR 15` decisively beat a solo Corvette and trade fairly vs. `3× Corvettes` (9pt parity).

### Gate 7 — Telegraph, Counterplay & Readability
- [ ] **Telegraph before big hits:** Standoff or burst weapons announce themselves clearly (Railgun laser sightline + commit flash, Pincer booster-drop snap, Ion fry-charge ring + `MOUNT FRIED` burst, Flak bright amber-steel airburst).
- [ ] **Active pilot counter:** Homing missiles and snipers can be defeated by Boost, lateral juke, hard break-turn, or manual PD fire.
- [ ] **Audio & visual clarity:** Shots, impacts, and status effects read clearly against dark space without whiting out multi-turret volleys.

### Gate 8 — Human Playtest & Telemetry Sign-Off
Verify in the in-game **Playtest Suite** (`✦ Playtest Suite`) across the relevant scenarios:
- [ ] **Damage-share sanity:** Primary guns do the heavy lifting in their role; homing/secondary/AA weapons don't silently dominate unrelated roles (e.g., Interceptors shouldn't account for >50% of Fighter dogfight kills; Flak shouldn't out-damage LMB vs. warships).
- [ ] **Human feel verdict:** Aiming, dodging, cadence, and counterplay rate **GREAT** in human playtesting.

---

## Core-15 Weapon Audit Tracker

Track our systematic walk through all 15 active core weapons:

| Mount | Slot | Weapon (`id`) | Live Range / Speed | Status | Key Findings / Next Action |
|---|---|---|---|---|---|
| **Small** | LMB | **Autocannon** (`ballistic_stream`) | `760m` · `1260 u/s` | **Audited (Baseline)** | `1.09s` head-on, `0.60s` flight, `45.6` raw DPS (`~20–27` real). Check `760m` vs Flak (`720m`) when we audit Flak. |
| **Small** | LMB | **Shrapnel Cannon** (`shrapnel_cone`) | `450m` · `1020 u/s` | **Playtest Pending** | Tuned in `v0.19.31`: `7 × 8.5` (`59.5` burst), `±10°`, `1.45s` CD (`41.0` max DPS), `1020 u/s`, `450m` (`0.64s` pass / `0.44s` flight) → wins `120–220m`, hands off to Autocannon at `300m+`; verify in Gate 8 playtest. |
| **Small** | RMB | **Assault Rockets** (`dumbfire_rocket`) | `1000m` · `240→980 u/s` | **Playtest Pending** | Trimmed in `v0.19.32`: `1000m` / `3.2s` lifetime (`280m` standoff outside `720m` Flak, cleanly below Medium Thermite `1080m`); verify in Gate 8 playtest. |
| **Small** | RMB | **Interceptor Missiles** (`swarm_missile`) | `1240m` · `260→400 u/s` | **Needs Full Walkthrough** | Low DPS (`9 DPS`), outrunnable with Boost; check Playtest #1 damage share (`144` dmg) & whether `3.3s` lifetime / missing seeker-break cone feels too fire-and-forget. |
| **Medium** | LMB | **Plasma Cannon** (`plasma_bolt`) | `980m` · `1150 u/s` | **Needs Full Walkthrough** | `~2/3` Corvette screen; re-check TTK now that `weaponCooldownMult` is gone (`3.0s` true CD). |
| **Medium** | LMB | **Railgun** (`railgun`) | `1400m` · `1050 u/s` | **Needs Full Walkthrough** | Newly slowed + extended + world-space windup laser in `v0.19.29`; re-check TTK at true `3.22s` CD & Corvette screen-edge (`1500m`) feel. |
| **Medium** | RMB | **Thermite Assault Rockets** (`rocket_salvo`) | `1080m` · `200→... u/s` | **Needs Full Walkthrough** | `360m` standoff window over `720m` Flak (`+80m` over Small Assault Rockets `1000m`); check 3× Bombers vs Frigate parity. |
| **Medium** | RMB | **Ion Beam** (`siphon_tether`) | `800m` edge · Instant | **Needs Full Walkthrough** | Newly `800m` edge-based + bold `MOUNT FRIED` VFX in `v0.19.29`; verify Bomber & Corvette feel in playtest. |
| **Medium** | RMB | **Pincer Cruise Missiles** (`flanker_missiles`) | `1350m` · `310→540 u/s` | **Needs Full Walkthrough** | `90%` Corvette screen; verify bomber/fighter dodge rate (`73.3%` hit rate in `#3` was high) & PD interceptability. |
| **Medium** | MMB | **Flak Cannon** (`heavy_rotary`) | `720m` · `1220 u/s` | **Needs Full Walkthrough** | Newly per-shell cap (`7%`), `0.85×` hull, brighter FX/audio, AI lead in `v0.19.29`; verify hit feel (cursor fuse / `36m` proximity trigger) & `720m` vs Autocannon `760m`. |
| **Medium** | MMB | **Plasma Battery** (`plasma_battery`) | `840m` · `960 u/s` | **Needs Full Walkthrough** | Compare directly against Flak Cannon (`720m`) & Plasma Cannon (`980m`) under true `1.0×` gun-is-a-gun. |
| **Large** | LMB | **Heavy Railgun** (`mass_driver`) | `3250m` · `2450 u/s` | **Deferred (Cruiser Pass)** | Wait until Cruiser pass. |
| **Large** | LMB | **Photon Torpedo** (`photon_torpedo`) | `3200m` · `980 u/s` | **Deferred (Cruiser Pass)** | Wait until Cruiser pass. |
| **Large** | RMB | **Spinal Siege Beam** (`spinal_siege`) | `3400m` · Instant | **Deferred (Cruiser Pass)** | Wait until Cruiser pass. |
| **Large** | RMB | **Missile Storm** (`macross_swarm`) | `3200m` · `360 u/s` | **Deferred (Cruiser Pass)** | Wait until Cruiser pass. |

---

## How to Use This Document in Every Balance Pass
1. Pick one **Slot Pair** (e.g., Small LMB, Small RMB, Medium MMB, Medium LMB, Medium RMB).
2. Run **Gates 1–7** on paper + in [`range_finder.html`](range_finder.html) before editing `js/data/weapons.js`.
3. Apply the agreed tuning, sync `WEAPONS_SPEC.md`, and mark the tracker row **Playtest Pending**.
4. Run **Gate 8** (Human Playtest Suite) and promote to **Balanced ✓** once telemetry and feel agree.
