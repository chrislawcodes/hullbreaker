# BITTER ORBIT — Weapon Balance Test Protocol

A repeatable **8-Gate Audit** that every active weapon in [`js/data/weapons.js`](js/data/weapons.js) must pass before we call it balanced.
Companion to [`WEAPONS_SPEC.md`](WEAPONS_SPEC.md) (which holds the live stat tables and hard invariants) and the live in-game Range Finder ([`range_finder.html`](range_finder.html)).

---

## Core Philosophy
- **A gun is a gun:** Zero ship-class combat rules and zero hidden ship-hull multipliers (`range`, `damage`, `power`, `cooldown`). Turret tracking is strictly constant by mount size (`Small 3.5` / `Medium 2.0` / `Large 0.5 rad/s`).
- **Emergent Counter Triangle (via Mount Size & Physics):**
  - **Corvette (`3pt`)** mounts `2× Small LMB` + `2× Small RMB` (`3.5 rad/s` turrets) + `2× Medium MMB` — an unmistakable anti-fighter/anti-bomber gunboat with zero Corvette-only weapons.
  - **Frigate (`9pt`)** is the first true capital warship (`4× Medium LMB` + `1× Medium RMB` + `2× Medium MMB`, `AR 15`) — beats Corvettes, while 3× Thermite Bombers threaten unescorted Frigates.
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

## Standardized 6-Tier Master Range Ladder

Every active weapon snaps cleanly onto one of six readable spatial tiers:

| Tier | Range | Archetype / Screen Anchor | Active Core Weapons |
|---|---:|---|---|
| **T1** | **`450m`** | Point-Blank / Snap Scatter (`~0.65×` Fighter half-screen) | **Shrapnel Cannon** (`shrapnel_cone`) |
| **T2** | **`750m`** | Dogfight & Close Warship Screen (`~1.1×` Fighter / `0.5×` Corvette) | **Autocannon** (`ballistic_stream`), **Flak Cannon** (`heavy_rotary`), **Plasma Battery** (`plasma_battery`) |
| **T3** | **`1000m`** | Mid-Range Brawl & Light Strike (`~2/3` Corvette half-screen) | **Assault Rockets** (`dumbfire_rocket`), **Plasma Cannon** (`plasma_bolt`), **Ion Beam** (`siphon_tether`, edge-to-edge) |
| **T4** | **`1200m`** | Anti-Ship Standoff & Homing Fuel (`~0.8×` Corvette half-screen) | **Thermite Assault Rockets** (`rocket_salvo`), **Interceptor Missiles** (`swarm_missile`) |
| **T5** | **`1400m`** | Line Sniper & Cruise Salvo (`~0.93×` Corvette screen-edge) | **Railgun** (`railgun`), **Pincer Cruise Missiles** (`flanker_missiles`) |
| **T6** | **`2000m`** | Capital Siege *(Deferred — Cruiser Pass)* | **Heavy Railgun**, **Photon Torpedo**, **Spinal Siege Beam**, **Missile Storm** *(currently `3200–3400m` pre-Cruiser pass)* |

---

## Core-15 Weapon Audit Tracker

Track our systematic walk through all 15 active core weapons:

| Mount | Slot | Weapon (`id`) | Live Range / Speed | Status | Key Findings / Next Action |
|---|---|---|---|---|---|
| **Small** | LMB | **Autocannon** (`ballistic_stream`) | `750m` · `1260 u/s` | **Playtest Pending** | **T2 `750m`** (`v0.19.34`): removed 8-pip magazine (`0.42s` continuous 3-round burst, `47.1` raw DPS, `~21–28` real), `1.07s` head-on, `0.60s` flight. |
| **Small** | LMB | **Shrapnel Cannon** (`shrapnel_cone`) | `450m` · `1020 u/s` | **Playtest Pending** | **T1 `450m`** (`v0.19.31`): `7 × 8.5` (`59.5` burst), `±10°`, `1.45s` CD (`41.0` max DPS), `1020 u/s`, `450m` (`0.64s` pass / `0.44s` flight) → wins `120–220m`, hands off to Autocannon at `300m+`; verify in Gate 8 playtest. |
| **Small** | RMB | **Assault Rockets** (`dumbfire_rocket`) | `1000m` · `240→980 u/s` | **Playtest Pending** | **T3 `1000m`** (`v0.19.32`): `1000m` / `3.2s` lifetime (`250m` standoff outside T2 `750m` Flak, cleanly below T4 `1200m` Thermite); verify in Gate 8 playtest. |
| **Small** | RMB | **Interceptor Missiles** (`swarm_missile`) | `1200m` · `260→400 u/s` | **Playtest Pending** | **T4 `1200m`** (`v0.19.33`): snapped `1240→1200m`, trimmed lifetime `3.3→2.9s`, added `seekerBreakConeRad: 1.55` (~89° break-turn counterplay); verify Playtest #1 damage share & dodge feel. |
| **Medium** | LMB | **Plasma Cannon** (`plasma_bolt`) | `1000m` · `1150 u/s` | **Needs Full Walkthrough** | Snapped to **T3 `1000m`** (`v0.19.33`, `~2/3` Corvette screen); re-check TTK now that `weaponCooldownMult` is gone (`3.0s` true CD). |
| **Medium** | LMB | **Railgun** (`railgun`) | `1400m` · `1050 u/s` | **Needs Full Walkthrough** | **T5 `1400m`**; slowed + extended + world-space windup laser in `v0.19.29`; re-check TTK at true `3.22s` CD & Corvette screen-edge (`1500m`) feel. |
| **Medium** | RMB | **Thermite Assault Rockets** (`rocket_salvo`) | `1200m` · `200→740 u/s` | **Needs Full Walkthrough** | Snapped to **T4 `1200m`** / `3.35s` lifetime (`v0.19.33`, `450m` standoff over T2 `750m` Flak, `+200m` over T3 Small Assault Rockets); check 3× Bombers vs Frigate parity. |
| **Medium** | RMB | **Ion Beam** (`siphon_tether`) | `1000m` edge · Instant | **Playtest Pending** | **T3 `1000m`** edge-to-edge (`v0.19.36`): upgraded reach `750→1000m` (outside `750m` Flak), faster mount fries (`1.1s` charge / `4.0s` offline through shields; `0.6s` / `5.5s` exposed), `0.50×` turret slew jam (`shieldDamageMult` kept `0.2` per Rule 9); verify Bomber & Corvette feel in Gate 8. |
| **Medium** | RMB | **Pincer Cruise Missiles** (`flanker_missiles`) | `1400m` · `310→465 u/s` | **Playtest Pending** | **T5 `1400m`** (`v0.19.36`): slowed terminal ramjet `540→465 u/s` and trimmed `homingTurnRate` `0.45→0.18` so the booster-drop snap-lock commits to a true dodgeable straight dash; verify Bomber/Corvette dodge rate in Gate 8. |
| **Medium** | MMB | **Flak Cannon** (`heavy_rotary`) | `750m` · `1350 u/s` | **Playtest Pending** | **T2 `750m`** (`v0.19.33`, AI gunnery fix `v0.19.36`): `1350 u/s`, `48m` proximity fuse, `7%` cap/shell, `0.85×` hull; AI now pre-tracks targets out to `1.45×` range & holds fire until aligned (`<= 0.28 rad`) so AI Flak stops wasting capacitor mid-slew. |
| **Medium** | MMB | **Plasma Battery** (`plasma_battery`) | `750m` · `960 u/s` | **Playtest Pending** | **T2 `750m`** (`v0.19.33`): snapped `840→750m`, fixed legacy `maxProjectileSpeed` cap (`760→960 u/s`), `secCapCost` `20→16%`/turret + Gate-1 per-turret capacitor deduction (Corvette 6×2 = 12 bolts, Frigate 3×4 = 12 bolts/bar); verify in Gate 8. |
| **Large** | LMB | **Heavy Railgun** (`mass_driver`) | `3250m` · `2450 u/s` | **Deferred (Cruiser Pass)** | Target **T6 `2000m`** in Cruiser pass. |
| **Large** | LMB | **Photon Torpedo** (`photon_torpedo`) | `3200m` · `980 u/s` | **Deferred (Cruiser Pass)** | Target **T6 `2000m`** in Cruiser pass. |
| **Large** | RMB | **Spinal Siege Beam** (`spinal_siege`) | `3400m` · Instant | **Deferred (Cruiser Pass)** | Target **T6 `2000m`** in Cruiser pass. |
| **Large** | RMB | **Missile Storm** (`macross_swarm`) | `3200m` · `360 u/s` | **Deferred (Cruiser Pass)** | Target **T6 `2000m`** in Cruiser pass. |

---

## How to Use This Document in Every Balance Pass
1. Pick one **Slot Pair** (e.g., Small LMB, Small RMB, Medium MMB, Medium LMB, Medium RMB).
2. Run **Gates 1–7** on paper + in [`range_finder.html`](range_finder.html) before editing `js/data/weapons.js`.
3. Apply the agreed tuning, sync `WEAPONS_SPEC.md`, and mark the tracker row **Playtest Pending**.
4. Run **Gate 8** (Human Playtest Suite) and promote to **Balanced ✓** once telemetry and feel agree.
