# BITTER ORBIT — Weapons, Damage & Combat Specification

> **Read this file before changing any weapon, ship mount, or damage rule.**
> After any edit to `js/data/weapons.js`, `js/data/ships.js`, `js/data/factions.js`, or `js/game/ship.js`, run:
> ```bash
> node tools/verify_weapons_spec.js --write   # regenerate live tables & check all 11 invariants
> node tools/verify_weapons_spec.js           # CI-style audit (must exit 0)
> ```

---

## 1. Non-Negotiable Design Principles

### Rule 1 — Zero Hidden Class-vs-Class Damage Multipliers
- **Never** add ship-vs-ship damage multipliers (no `antiStrikeDamageMult`, `antiFighterDamageMult`, or `antiCapitalDamageMult`).
- Matchups must emerge **physically and visibly** from:
  1. **Physical turret count & firing arcs** (e.g. Cruisers mount 4 Large broadsides + 6 MMB turrets; Frigates mount 2 broadsides + 2 overlapping MMB turrets; Corvettes mount 1 prow gun + 2 overlapping MMB turrets).
  2. **Physical turret slew rate** (`mount.turnRate * weapon.traverseMult`).
  3. **Projectile velocity & guidance** (fast slugs/beams catch dodging Fighters; slow heavy ordnance gets dodged or intercepted).
  4. **Universal Shield vs. Hull damage splits** (`shieldDamageMult` / `hullDamageMult`) — since Fighters & Bombers are shieldless (`0` shields) and warships are heavily shielded.
  5. **One universal armor penetration formula** (Rule 2).

### Rule 2 — One Universal Armor Law & 3-Stage Structural Breakup
All post-shield directional hull damage routes through a single physics equation in `js/game/ship.js` (`_applyDirectionalHullDamage`):

$$\text{LiveAR} = \text{MaxAR} \times \frac{\text{RemainingArmor}}{\text{MaxArmor}}, \qquad \text{Penetration} = \frac{D}{D + \text{LiveAR}}$$

- **Tiny rapid shots** (`D = 6–15`, e.g., Fighter Autocannons, Flak Cannons, Interceptor Pods) hit unarmored Fighters & Bombers (`AR = 0`) at **100%**, but naturally **glance off fresh capital plate** (`AR = 15–23`).
- **Heavy single hits** (`D = 75–520`, e.g., Railguns, Heavy Railguns, Torpedoes, Hellbores) punch through fresh armor and strip plate down.
- **Once armor is breached (`LiveAR = 0`), every weapon hits exposed hull at 100%.**
- **Universal 3-Stage Structural Damage (per exposed side):**
  1. **Armor hits `0`**: Any unarmed outer armor slab on that side shears off immediately (`0%` weapon loss); if all slabs on that side hold guns, an explosive armor-plate shatter burst flies off as a visual breach cue.
  2. **Every `15%` of `maxHull` exposed on that side (~85% / 70% / 55% hull)**: Knocks **1 seated mount offline** (temporarily disabled and rebootable if rotated out of fire; Ion deals `2.4×`).
  3. **`34%` of `maxHull` exposed on that side (~66% hull, `+15%` per extra gun on multi-gun sides)**: Permanently shears the gun-bearing hull section (`LOST`). The last remaining intact bow section always **shatters in-place** (charred crater, molten fracture spiderwebs, blown bow armor cowling chunks, blackened dead turret socket) so living ships never look headless while still breaking cleanly into full pieces on death (`Fighter 4 · Bomber 4 · Corvette 6 · Freighter 6 · Frigate 8 · Destroyer 10 · Cruiser 12`).

### Rule 3 — Weapon Family Identity (Name ↔ Visual ↔ Feel ↔ Damage)
Every active weapon belongs to one consistent family so players know what a gun does from the Refit card to impact:

| Family | Palette | Combat Role | Damage Profile |
| :--- | :--- | :--- | :--- |
| **Plasma** | Reactor Viridian Emerald (`#4ade80`) | Volatile shield-stripping & splatter | `1.30×–1.40×` shields · `0.85×–1.0×` hull |
| **Laser** | Ice-Cyan (`#5ce1ff`) | Instant hitscan / surgical beam | Precision tracking; Cutting Laser ramps `16→56` armor-pen |
| **Railgun** | Silver-Blue (`#bae6fd`) | High-velocity armor cracker | `0.80×` shields · `1.0×` hull · high single-hit `D` |
| **Ballistic** | Amber / Gold / Steel (`#ffbe55`) | Rapid kinetic / CIWS cannons | `0.45×–0.75×` shields · `0.85×–1.0×` hull · small `D` glances off heavy steel |
| **Ordnance** | Class-coded (Cyan / Gold / Crimson-Orange) | Missiles & rockets | Interceptable by PD/MMB; Interceptor (anti-fighter), Assault Rockets (2-stage HE), Pincer Cruise & Missile Storm (anti-ship shield-wrap) |
| **Ion** | Electric Violet (`#a855f7`) | Subsystem disabler (**warships only**) | **Blocked by shields (`≤ 0.20×`)**; `2.4×` disable damage to exposed turrets & engines. **Banned on Small Fighter mounts.** |
| **Exotic** | Weapon-specific | Capital broadsides & specials | Photon Torpedo (LMB antimatter salvo), Spinal Siege Beam, plus vaulted SFB specials |

### Rule 4 — Streamlined Core Roster (Exact 2 Choices per Mouse Button × Mount Role)
To keep combat readable, crisp, and provably balanced before expanding, every mount slot on every ship offers **exact 2 tactical choices** (15 Core weapons total). All 29 vaulted/legacy weapons remain preserved in code (`hiddenInPicker: true`) and fully documented in [`WEAPON_VAULT.md`](WEAPON_VAULT.md) so they can be promoted back one by one.

| Slot | Weapon A | Weapon B |
| :--- | :--- | :--- |
| **Small · LMB** *(Fighter / Bomber Nose)* | `autocannon` (**Autocannon**) | `shrapnel_cannon` (**Shrapnel Cannon**) |
| **Small · RMB** *(Fighter Strike)* | `assault_rockets` (**Assault Rockets**) | `interceptor_missiles` (**Interceptor Missiles**) |
| **Medium · LMB** *(Frigate / Destroyer)* | `plasma_cannon` (**Plasma Cannon**) | `railgun` (**Railgun**) |
| **Medium · RMB** *(Bomber Strike Bay)* | `thermite_rockets` (**Thermite Assault Rockets**) | `ion_cannon` (**Ion Cannon**) |
| **Medium · RMB** *(Warship Tactical Bay)* | `pincer_cruise` (**Pincer Cruise**) | `ion_cannon` (**Ion Cannon**) |
| **Medium · MMB** *(Warship Secondary Capacitor Bank)* | `flak_cannon` (**Flak Cannon**) | `plasma_battery` (**Plasma Battery**) |
| **Large · LMB** *(Cruiser Broadside)* | `photon_torpedo` (**Photon Torpedo**) | `heavy_railgun` (**Heavy Railgun**) |
| **Large · RMB** *(Cruiser Capital Special)* | `spinal_siege` (**Spinal Siege Beam**) | `missile_storm` (**Missile Storm**) |

- **No Plasma on Fighters:** Small LMB is strictly anti-fighter kinetic/ballistic (`autocannon`, `shrapnel_cannon`).
- **2-Button Strike Craft & Corvette vs. 3-Button Heavy Warships:** Fighters, Bombers, and Gunboat Corvettes use 2 weapon buttons (`LMB` + `RMB`); Warships (`Frigate`, `Destroyer`, `Cruiser`) introduce the shared 100-cap **MMB / Space** Secondary Bank choosing between fast-slew anti-fighter/PD **Flak Cannon** (`1.8×` slew · `0.85×` hull / `0.45×` shd) and anti-shield **Plasma Battery** (`0.85×` slew · `1.40×` shd / `0.85×` hull).
- **Physical multi-turret volleys (`isMultiVolley`):** Every warship fires all MMB turrets whose physical firing arcs cover the target (up to 2 on Frigate/Destroyer in overlap arcs, up to 3 on Cruiser).
- **Real turret slew:** All MMB turrets physically rotate at `mount.turnRate * weapon.traverseMult` (never instant cursor-snap).

### Rule 5 — Shields, Impacts, Zero-Energy & Visual Scale
- **Zero-energy weapons (`zeroEnergy: true`):** LMB & RMB run on cooldown/ammo; MMB runs on its independent Secondary Capacitor; Reactor Energy is reserved exclusively for Engines/Boost & Shields.
- **No ship-piercing direct shots (`pierceShips: false`):** Railguns, Heavy Railguns, and Spinal Siege stop cleanly on the first shield or hull impact so explosions and shield ripples read cleanly.
- **4-Quadrant shield interception:** All four shield arcs (`front`, `left`, `right`, `rear`) intercept projectiles at `shieldRadius` before reaching hull armor.
- **Big-hit camera shake only:** Own weapon firing and distant detonations do not shake the camera; shake triggers only when the **player** takes a heavy hit above class threshold (`Cruiser ≥ 95`, `Destroyer ≥ 80`, `Frigate ≥ 65`, `Corvette ≥ 45`, `Fighter/Bomber ≥ 30`).
- **Disabled turret legibility:** Both knocked-offline (`sl.offline`) and Ion-fried (`sl.ionFriedTimer > 0`) mounts display unmistakable multi-arc electric crackling, spark glints, and electrical smoke scaled to hull zoom.
- **1984 OVA scale discipline:** MMB turrets render at ~50% the scale of main LMB turrets (`Corvette 0.92`, `Frigate 0.98`, `Destroyer 1.24`, `Cruiser 1.32`); MMB projectile visual scale stays crisp secondary/PD caliber (`1.0 + (sc - 1.0) * 0.25`) while LMB/RMB Medium shots scale with warship hull size (`getWeaponVisualScale`) without inflating collision hitboxes.

### Rule 6 — Ship Class Roles & Point Parity Ladder
- **1pt Fighter (`fighter_mk1`):** Shieldless air-superiority interceptor — reliably beats unescorted Bombers 1v1 and duels rival Fighters; struggles against armored anti-strike escorts.
- **2pt Bomber (`bomber_mk1`):** Heavy, slow, shieldless 2-mount strike craft (Small Nose Gun + Medium Strike Bay, no MMB tail turret) — vulnerable to solo Fighters, deadly against unescorted warships in squadrons.
- **3pt Corvette (`corvette_mk1`):** Nimble anti-strike escort with 2× overlapping 220° MMB wing turrets (360° combined coverage) — hunts Fighters (~65% vs 3 Fighters) and intercepts Bombers.
- **9pt Frigate (`frigate_mk1`):** Broadside line warship & fleet anti-strike screen — holds off 3-Bomber raids (~56–88% depending on MMB loadout) and matches Destroyers 2v1 (~50/50).
- **18pt Destroyer (`destroyer_mk1`):** Fast twin-prow stealth hunter-killer (~1v2 vs Frigates).
- **27pt Cruiser (`cruiser_mk1`):** Massive 4-broadside, 6-MMB flagship battleship (~1v3 vs Frigates; struggles to track tiny Fighters with slow capital mounts, relies on escorts).

---

## 2. Live Weapon & Ship Specification Tables

<!-- BEGIN GENERATED WEAPONS SPEC -->
_Auto-generated from `js/data/weapons.js` & `js/data/ships.js` (v0.19.72-treaty-energy-arsenal) by `node tools/verify_weapons_spec.js --write`._

### Small Weapons (Fighter LMB/RMB · Bomber Nose Gun)
| ID | Name | Family | Base Damage | Shd / Hull | Cadence / Cap | Speed | Range | Slew | Base DPS | Role |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `autocannon` | **Autocannon** | BALLISTIC | 6.6×3 | 0.75× / 1× | 0.42s CD | 1260 | 400u | 1.18× | 47 | 3× Rapid Gunpod · Anti-Craft |
| `shrapnel_cannon` | **Shrapnel Cannon** | BALLISTIC | 3×11 | 0.75× / 1× | 1.06s CD | 1120 | 250u | 1.18× | 31 | 11-Shard Wide Scatter |
| `assault_rockets` | **Assault Rockets** | ORDNANCE | 20×4 | 1× / 1× | 3s CD | 240→980 | 800u | 0.96× | 27 | Dual Strike · 4× 2-Stage HE Pod |
| `interceptor_missiles` | **Interceptor Missiles** | ORDNANCE | 7.5×4 | 1× / 1× | 3.95s CD | 260→400 | 800u | 0.85× | 8 | Anti-Fighter · 4× Agile Homing |
| `pulse_repeater` | **Pulse Repeater** | LASER | 8.5×2 | 1× / 1× | 0.36s CD | 1380 | 400u | 1.18× | 47 | 2× A2 Laser Rods · Anti-Craft |
| `pulse_lance` | **Pulse Lance** | LASER | 16×3 | 1× / 1× | 0.25s chg + 2.75s CD | Instant | 800u | 1× | 15 | Anti-Fighter · 3× Instant Snap |
| `focus_beam` | **Focus Beam** | LASER | 56/s | 0.85× / 1× | 0.25s CD | Instant | 400u | 0.7× | 56 | Anti-Ship · 1.8s Thermal Cutter |

### Medium — LMB Primary Weapons (Corvette Prow · Frigate Broadside · Destroyer Twin-Prow)
| ID | Name | Family | Base Damage | Shd / Hull | Cadence / Cap | Speed | Range | Slew | Base DPS | Role |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `railgun` | **Railgun** | RAILGUN | 96 | 0.8× / 1× | 0.68s chg + 3.22s CD | 1250 | 1600u | 0.72× | 25 | Line Armor-Cracker · LMB |
| `particle_lance` | **Pulse Laser** | LASER | 24×4 | 1× / 1× | 0.22s chg + 3.05s CD | Instant | 1600u | 0.82× | 26 | Instant Hitscan · LMB |
| `plasma_cannon` | **Plasma Cannon** | PLASMA | 44×2 | 1.3× / 1× | 3s CD | 1250 | 1600u | 0.98× | 29 | Twin Anti-Shield Salvo · LMB |

### Medium — RMB Tactical & Strike Weapons (Bomber Strike Bay · Corvette/Frigate/Destroyer Dorsal Bay)
| ID | Name | Family | Base Damage | Shd / Hull | Cadence / Cap | Speed | Range | Slew | Base DPS | Role |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `ion_cannon` | **Ion Cannon** | ION | 26 | 0.2× / 0.3× | 1.85s CD | 1120 | 1600u | 0.88× | 14 | System Fry · RMB |
| `thermite_rockets` | **Thermite Assault Rockets** | ORDNANCE | 34×6+34 burn | 1× / 1× | 5.6s CD | 200→740 | 1600u | 0.88× | 43 | Anti-Ship · 6× 2-Stage Thermite · RMB |
| `plasma_jet` | **Plasma Torch** | PLASMA | 30×4+48 burn | 1.3× / 1× | 4.4s CD | 960 | 1600u | 0.94× | 38 | Anti-Shield Strike · RMB |
| `pincer_cruise` | **Pincer Cruise** | ORDNANCE | 8×6 | 1× / 1× | 6.8s CD | 310→425 | 3200u | 1.35× | 7 | Anti-Ship Cruise · 6× · RMB |
| `shield_disruptor` | **Shield Disruptor** | EXOTIC | 66 | 1× / 0.1× | 0.18s chg + 7.2s CD | 1150 | 1600u | 0.92× | 9 | Anti-Shield Pulse · RMB |

### Medium — MMB / Space Secondary Capacitor Bank (Core 2-Weapon Roster)
| ID | Name | Family | Base Damage | Shd / Hull | Cadence / Cap | Speed | Range | Slew | Base DPS | Role |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `flak_cannon` | **Flak Cannon** | BALLISTIC | 6.5×2 | 0.45× / 1× | 38%/s cap | 1750 | 1000u | 1.8× | 12 | AA Flak PD · 84m AOE · 1.8× Slew |
| `plasma_battery` | **Plasma Battery** | PLASMA | 22×2 | 1.4× / 0.85× | 16% cap · 0.55s | 960 | 1000u | 0.85× | 28 | Anti-Shield · 1.4× Shd · 16% Cap/Turret |
| `channeled_laser` | **Cutting Laser** | LASER | 64/s | 0.9× / 1.15× | 26%/s cap | Instant | 1000u | 0.7× | 24 | Anti-Armor · 0.7× Slew · Ramp AP |

### Large — Cruiser LMB Primary Batteries (4× Broadside Mounts)
| ID | Name | Family | Base Damage | Shd / Hull | Cadence / Cap | Speed | Range | Slew | Base DPS | Role |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `heavy_railgun` | **Heavy Railgun** | RAILGUN | 168×2 | 0.8× / 1× | 0.16s chg + 3.15s CD | 2450 | 3200u | 0.68× | 102 | Twin Capital Rail Salvo · LMB |
| `photon_torpedo` | **Photon Torpedo** | EXOTIC | 114×2 | 1× / 1× | 4.45s CD | 980→1180 | 3200u | 0.74× | 51 | Heavy Torpedo · Twin Salvo · LMB |

### Large — Cruiser RMB Capital Specials (1× Dorsal Tactical Mount)
| ID | Name | Family | Base Damage | Shd / Hull | Cadence / Cap | Speed | Range | Slew | Base DPS | Role |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `spinal_siege` | **Spinal Siege Beam** | EXOTIC | 460 | 1× / 1× | 1.2s chg + 11.5s CD | Instant | 3200u | 1× | 36 | Telegraphed Bow Beam · RMB |
| `missile_storm` | **Missile Storm** | ORDNANCE | 12×32 | 1× / 1× | 11.2s CD | 360→640 | 6400u | 1.4× | 34 | Capital Pincer Cruise · 32× 360° VLS · RMB |

### Ship Class Combat Envelope & Mount Architecture
| Class | Pts | Scale / Radius | Max Hull | Quad Shields (F/S/R) | Armor (F/S/R · `MaxAR`) | LMB / RMB / MMB Mounts | MMB Turret TurnRate | Cruise / Boost | Breakup Pcs |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Fighter** (`fighter_mk1`) | 1pt | 1× / r=22 | 205 | None | None · AR 0 | 1 / 1 / 0 | — | 350 / 540 | 4 |
| **Bomber** (`bomber_mk1`) | 2pt | 1.51× / r=35 | 250 | None | None · AR 0 | 1 / 1 / 0 | — | 200 / 305 | 4 |
| **Corvette** (`corvette_mk1`) | 3pt | 3.41× / r=92 | 345 | 48/36/24 | 40/30/21 · AR 6 | 2 / 2 / 0 | — | 235 / 365 | 8 |
| **Freighter** (`freighter_mk1`) | Convoy | 5.4× / r=146 | 560 | 95/85/70 | 55/50/38 · AR 8 | 2 / 0 / 0 | — | 68 / 68 | 8 |
| **Frigate** (`frigate_mk1`) | 9pt | 9.36× / r=254 | 1080 | 150/125/85 | 155/155/105 · AR 22 | 2 / 2 / 2 | 2 rad/s | 185 / 285 | 10 |
| **Destroyer** (`destroyer_mk1`) | 18pt | 11.7× / r=320 | 2780 | 365/285/175 | 275/220/135 · AR 21 | 3 / 2 / 2 | 2 rad/s | 215 / 325 | 10 |
| **Cruiser** (`cruiser_mk1`) | 27pt | 22× / r=590 | 4150 | 415/350/230 | 325/280/185 · AR 24 | 4 / 1 / 6 | 2 rad/s | 160 / 245 | 12 |

### Live Combat Breakpoints — Hits to Shield Down / Armor Off / Offline / Shear / Kill
_Simulated directly through `Ship.applyHit` on unified Base Chassis (`Treaty`, `Farline`, `Concord` share unified hull baselines) hitting the **Port flank** from 100% fresh shields with no shield regen between volleys. Counts are cumulative full volleys/shots._

#### Strike Craft — **Fighter** (`205` hull · 4 pcs on death) & **Bomber** (`250` hull · 4 pcs, wings shear at ≤58% hull)
| Weapon | Volley | Fighter Kill | Bomber Wing Shear | Bomber Kill |
| :--- | :---: | :---: | :---: | :---: |
| **Autocannon** (S·LMB) | 6.6×3 | 10 | 5 | 12 |
| **Shrapnel Cannon** (S·LMB) | 3×11 | 7 | 4 | 8 |
| **Assault Rockets** (S·RMB) | 20×4 | 3 | 2 | 4 |
| **Interceptor Missiles** (S·RMB) | 7.5×4 | 7 | 4 | 8 |
| **Pulse Repeater** (S·LMB) | 8.5×2 | 12 | 6 | 14 |
| **Pulse Lance** (S·LMB) | 16×3 | 5 | 3 | 6 |
| **Focus Beam** (S·LMB) | 56/s | 3.8s | 2s | 4.5s |
| **Railgun** (M·LMB) | 96 | 3 | 2 | 3 |
| **Pulse Laser** (M·LMB) | 24×4 | 3 | 2 | 3 |
| **Plasma Cannon** (M·LMB) | 44×2 | 3 | 2 | 3 |
| **Ion Cannon** (M·RMB) | 26 | 26 | 14 | 32 |
| **Thermite Assault Rockets** (M·RMB) | 34×6+34 burn | 1 | 1 | 2 |
| **Plasma Torch** (M·RMB) | 30×4+48 burn | 2 | 1 | 2 |
| **Pincer Cruise** (M·RMB) | 8×6 | 5 | 3 | 6 |
| **Shield Disruptor** (M·RMB) | 66 | 30 | 15 | 36 |
| **Flak Cannon** (M·MMB) | 6.5×2 | 15 | 8 | 18 |
| **Plasma Battery** (M·MMB) | 22×2 | 6 | 3 | 7 |
| **Cutting Laser** (M·MMB) | 64/s | 3s | 1.5s | 3.5s |
| **Heavy Railgun** (L·LMB) | 168×2 | 1 | 1 | 1 |
| **Photon Torpedo** (L·LMB) | 114×2 | 1 | 1 | 2 |
| **Spinal Siege Beam** (L·RMB) | 460 | 1 | — | 1 |
| **Missile Storm** (L·RMB) | 12×32 | 1 | 1 | 1 |

#### **Corvette** (`corvette_mk1`) — Port Shield `36` · Armor `30` (AR `6`) · Hull `345` · Offline `52` / Shear `117`
_Armor 0 → armor-plate shatter · 1 port ordnance pod (`pod_port`) · 6 pcs_
| Weapon | Volley | Shield Down | Armor Off | Mount Offline (~85%) | Gun Shear (~66%) | Destroyed |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Autocannon** (S·LMB) | 6.6×3 | 3 | 5 | 8 | 11 | 22 |
| **Shrapnel Cannon** (S·LMB) | 3×11 | 2 | 4 | 5 | 7 | 14 |
| **Assault Rockets** (S·RMB) | 20×4 | 1 | 1 | 2 | 3 | 6 |
| **Interceptor Missiles** (S·RMB) | 7.5×4 | 2 | 3 | 5 | 7 | 14 |
| **Pulse Repeater** (S·LMB) | 8.5×2 | 3 | 5 | 8 | 11 | 24 |
| **Pulse Lance** (S·LMB) | 16×3 | 1 | 2 | 3 | 4 | 9 |
| **Focus Beam** (S·LMB) | 56/s | 1s | 1.5s | 2.5s | 3.8s | 7.8s |
| **Railgun** (M·LMB) | 96 | 1 | 1 | 2 | 3 | 5 |
| **Pulse Laser** (M·LMB) | 24×4 | 1 | 1 | 2 | 2 | 5 |
| **Plasma Cannon** (M·LMB) | 44×2 | 1 | 1 | 2 | 3 | 5 |
| **Ion Cannon** (M·RMB) | 26 | 7 | 13 | 12 | 28 | 56 |
| **Thermite Assault Rockets** (M·RMB) | 34×6+34 burn | 1 | 1 | 1 | 1 | 2 |
| **Plasma Torch** (M·RMB) | 30×4+48 burn | 1 | 1 | 1 | 2 | 3 |
| **Pincer Cruise** (M·RMB) | 8×6 | 1 | 2 | 3 | 5 | 9 |
| **Shield Disruptor** (M·RMB) | 66 | 1 | 8 | 15 | 24 | 57 |
| **Flak Cannon** (M·MMB) | 6.5×2 | 7 | 10 | 14 | 18 | 35 |
| **Plasma Battery** (M·MMB) | 22×2 | 1 | 2 | 3 | 5 | 11 |
| **Cutting Laser** (M·MMB) | 64/s | 0.8s | 1.3s | 2s | 2.8s | 6s |
| **Heavy Railgun** (L·LMB) | 168×2 | 1 | 1 | 1 | 1 | 2 |
| **Photon Torpedo** (L·LMB) | 114×2 | 1 | 1 | 1 | 1 | 2 |
| **Spinal Siege Beam** (L·RMB) | 460 | 1 | 1 | 1 | — | 1 |
| **Missile Storm** (L·RMB) | 12×32 | 1 | 1 | 1 | 1 | 2 |

#### **Freighter** (`freighter_mk1`) — Port Shield `85` · Armor `50` (AR `8`) · Hull `560` · Offline `84` / Shear `190`
_Armor 0 → `left` cargo pods shear immediately · no port mounts · 6 pcs_
| Weapon | Volley | Shield Down | Armor Off *(Pods Shear)* | Destroyed |
| :--- | :---: | :---: | :---: | :---: |
| **Autocannon** (S·LMB) | 6.6×3 | 6 | 10 | 37 |
| **Shrapnel Cannon** (S·LMB) | 3×11 | 4 | 8 | 25 |
| **Assault Rockets** (S·RMB) | 20×4 | 2 | 2 | 9 |
| **Interceptor Missiles** (S·RMB) | 7.5×4 | 3 | 6 | 23 |
| **Pulse Repeater** (S·LMB) | 8.5×2 | 5 | 10 | 41 |
| **Pulse Lance** (S·LMB) | 16×3 | 2 | 4 | 15 |
| **Focus Beam** (S·LMB) | 56/s | 2s | 3s | 13s |
| **Railgun** (M·LMB) | 96 | 2 | 2 | 8 |
| **Pulse Laser** (M·LMB) | 24×4 | 1 | 2 | 8 |
| **Plasma Cannon** (M·LMB) | 44×2 | 1 | 2 | 8 |
| **Ion Cannon** (M·RMB) | 26 | 17 | 27 | 97 |
| **Thermite Assault Rockets** (M·RMB) | 34×6+34 burn | 1 | 1 | 3 |
| **Plasma Torch** (M·RMB) | 30×4+48 burn | 1 | 1 | 5 |
| **Pincer Cruise** (M·RMB) | 8×6 | 2 | 4 | 16 |
| **Shield Disruptor** (M·RMB) | 66 | 2 | 13 | 93 |
| **Flak Cannon** (M·MMB) | 6.5×2 | 15 | 21 | 61 |
| **Plasma Battery** (M·MMB) | 22×2 | 2 | 4 | 18 |
| **Cutting Laser** (M·MMB) | 64/s | 1.5s | 2.5s | 10s |
| **Heavy Railgun** (L·LMB) | 168×2 | 1 | 1 | 3 |
| **Photon Torpedo** (L·LMB) | 114×2 | 1 | 1 | 4 |
| **Spinal Siege Beam** (L·RMB) | 460 | 1 | 1 | 2 |
| **Missile Storm** (L·RMB) | 12×32 | 1 | 1 | 2 |

#### **Frigate** (`frigate_mk1`) — Port Shield `125` · Armor `155` (AR `22`) · Hull `1080` · Offline `162` / Shear `367`
_Armor 0 → unarmed `left_fore` slab shears · 1 port gun sponson (`left_aft`) · 8 pcs_
| Weapon | Volley | Shield Down | Armor Off | Mount Offline (~85%) | Gun Shear (~66%) | Destroyed |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Autocannon** (S·LMB) | 6.6×3 | 9 | 28 | 36 | 46 | 80 |
| **Shrapnel Cannon** (S·LMB) | 3×11 | 6 | 28 | 33 | 39 | 60 |
| **Assault Rockets** (S·RMB) | 20×4 | 2 | 5 | 7 | 10 | 19 |
| **Interceptor Missiles** (S·RMB) | 7.5×4 | 5 | 16 | 21 | 28 | 50 |
| **Pulse Repeater** (S·LMB) | 8.5×2 | 8 | 27 | 36 | 48 | 87 |
| **Pulse Lance** (S·LMB) | 16×3 | 3 | 9 | 12 | 16 | 31 |
| **Focus Beam** (S·LMB) | 56/s | 2.8s | 7.8s | 10.8s | 14.3s | 27s |
| **Railgun** (M·LMB) | 96 | 2 | 4 | 6 | 8 | 15 |
| **Pulse Laser** (M·LMB) | 24×4 | 2 | 4 | 6 | 8 | 16 |
| **Plasma Cannon** (M·LMB) | 44×2 | 2 | 4 | 6 | 8 | 16 |
| **Ion Cannon** (M·RMB) | 26 | 25 | 72 | 41 | 118 | 207 |
| **Thermite Assault Rockets** (M·RMB) | 34×6+34 burn | 1 | 2 | 3 | 4 | 7 |
| **Plasma Torch** (M·RMB) | 30×4+48 burn | 1 | 3 | 4 | 5 | 9 |
| **Pincer Cruise** (M·RMB) | 8×6 | 3 | 11 | 14 | 19 | 33 |
| **Shield Disruptor** (M·RMB) | 66 | 2 | 60 | 83 | 113 | 214 |
| **Flak Cannon** (M·MMB) | 6.5×2 | 22 | 51 | 62 | 77 | 128 |
| **Plasma Battery** (M·MMB) | 22×2 | 3 | 9 | 13 | 19 | 38 |
| **Cutting Laser** (M·MMB) | 64/s | 2.3s | 6s | 8.3s | 11s | 20.5s |
| **Heavy Railgun** (L·LMB) | 168×2 | 1 | 2 | 2 | 3 | 5 |
| **Photon Torpedo** (L·LMB) | 114×2 | 1 | 2 | 3 | 3 | 7 |
| **Spinal Siege Beam** (L·RMB) | 460 | 1 | 1 | 1 | 2 | 3 |
| **Missile Storm** (L·RMB) | 12×32 | 1 | 2 | 2 | 3 | 4 |

#### **Destroyer** (`destroyer_mk1`) — Port Shield `285` · Armor `220` (AR `21`) · Hull `2780` · Offline `417` / Shear `945`
_Armor 0 → unarmed `left_aft` wing shears · 1 port gun wing (`left_fore`) · 10 pcs_
| Weapon | Volley | Shield Down | Armor Off | Mount Offline (~85%) | Gun Shear (~66%) | Destroyed |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Autocannon** (S·LMB) | 6.6×3 | 20 | 46 | 66 | 106 | 179 |
| **Shrapnel Cannon** (S·LMB) | 3×11 | 12 | 42 | 55 | 80 | 126 |
| **Assault Rockets** (S·RMB) | 20×4 | 4 | 8 | 14 | 24 | 43 |
| **Interceptor Missiles** (S·RMB) | 7.5×4 | 10 | 26 | 39 | 66 | 113 |
| **Pulse Repeater** (S·LMB) | 8.5×2 | 17 | 44 | 67 | 114 | 199 |
| **Pulse Lance** (S·LMB) | 16×3 | 6 | 14 | 23 | 41 | 72 |
| **Focus Beam** (S·LMB) | 56/s | 6s | 13s | 20.5s | 35.5s | 62.8s |
| **Railgun** (M·LMB) | 96 | 4 | 7 | 11 | 21 | 36 |
| **Pulse Laser** (M·LMB) | 24×4 | 3 | 7 | 11 | 20 | 36 |
| **Plasma Cannon** (M·LMB) | 44×2 | 3 | 6 | 11 | 21 | 38 |
| **Ion Cannon** (M·RMB) | 26 | 55 | 120 | 95 | 238 | 467 |
| **Thermite Assault Rockets** (M·RMB) | 34×6+34 burn | 2 | 3 | 5 | 8 | 15 |
| **Plasma Torch** (M·RMB) | 30×4+48 burn | 2 | 4 | 6 | 12 | 20 |
| **Pincer Cruise** (M·RMB) | 8×6 | 6 | 17 | 26 | 44 | 75 |
| **Shield Disruptor** (M·RMB) | 66 | 5 | 84 | 144 | 264 | 481 |
| **Flak Cannon** (M·MMB) | 6.5×2 | 49 | 89 | 119 | 179 | 288 |
| **Plasma Battery** (M·MMB) | 22×2 | 5 | 14 | 25 | 47 | 88 |
| **Cutting Laser** (M·MMB) | 64/s | 5s | 10.3s | 15.8s | 27.3s | 48s |
| **Heavy Railgun** (L·LMB) | 168×2 | 2 | 2 | 4 | 7 | 11 |
| **Photon Torpedo** (L·LMB) | 114×2 | 2 | 3 | 5 | 9 | 15 |
| **Spinal Siege Beam** (L·RMB) | 460 | 1 | 2 | 3 | 5 | 8 |
| **Missile Storm** (L·RMB) | 12×32 | 1 | 2 | 3 | 6 | 10 |

#### **Cruiser** (`cruiser_mk1`) — Port Shield `350` · Armor `280` (AR `24`) · Hull `4150` · Offline `623` / Shear `1411`
_Armor 0 → armor-plate shatter · 3 port broadside guns peel sequentially (`85/70/55%` offline → `66/51/36%` shear) · 12 pcs_
| Weapon | Volley | Shield Down | Armor Off | Mounts Offline (85/70/55%) | Gun Slabs Shear (66/51/36%) | Destroyed |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Autocannon** (S·LMB) | 6.6×3 | 24 | 61 | 90 / 120 / 150 | 128 / 157 / 187 | 258 |
| **Shrapnel Cannon** (S·LMB) | 3×11 | 15 | 57 | 76 / 95 / 114 | 100 / 119 / 138 | 183 |
| **Assault Rockets** (S·RMB) | 20×4 | 5 | 11 | 18 / 26 / 34 | 28 / 36 / 44 | 62 |
| **Interceptor Missiles** (S·RMB) | 7.5×4 | 12 | 34 | 54 / 73 / 93 | 78 / 98 / 117 | 164 |
| **Pulse Repeater** (S·LMB) | 8.5×2 | 21 | 58 | 92 / 127 / 162 | 136 / 171 / 205 | 288 |
| **Pulse Lance** (S·LMB) | 16×3 | 8 | 18 | 31 / 44 / 57 | 48 / 61 / 74 | 105 |
| **Focus Beam** (S·LMB) | 56/s | 7.5s | 17s | 28s / 39.3s / 50.5s | 42s / 53.3s / 64.3s | 91s |
| **Railgun** (M·LMB) | 96 | 5 | 9 | 15 / 22 / 29 | 23 / 30 / 36 | 52 |
| **Pulse Laser** (M·LMB) | 24×4 | 4 | 9 | 15 / 22 / 28 | 23 / 30 / 36 | 52 |
| **Plasma Cannon** (M·LMB) | 44×2 | 4 | 8 | 15 / 22 / 30 | 24 / 31 / 38 | 55 |
| **Ion Cannon** (M·RMB) | 26 | 68 | 157 | 127 / 173 / 206 | 333 / 411 / 489 | 675 |
| **Thermite Assault Rockets** (M·RMB) | 34×6+34 burn | 2 | 4 | 6 / 9 / 12 | 10 / 12 / 15 | 21 |
| **Plasma Torch** (M·RMB) | 30×4+48 burn | 2 | 5 | 9 / 12 / 16 | 13 / 17 / 21 | 30 |
| **Pincer Cruise** (M·RMB) | 8×6 | 8 | 23 | 35 / 48 / 61 | 52 / 65 / 78 | 109 |
| **Shield Disruptor** (M·RMB) | 66 | 6 | 115 | 204 / 293 / 382 | 317 / 406 / 495 | 708 |
| **Flak Cannon** (M·MMB) | 6.5×2 | 60 | 115 | 160 / 204 / 249 | 216 / 260 / 305 | 412 |
| **Plasma Battery** (M·MMB) | 22×2 | 6 | 18 | 35 / 51 / 68 | 56 / 72 / 88 | 128 |
| **Cutting Laser** (M·MMB) | 64/s | 6.3s | 13s | 21.5s / 30s / 38.5s | 32.3s / 40.5s / 49s | 69.3s |
| **Heavy Railgun** (L·LMB) | 168×2 | 2 | 3 | 5 / 7 / 9 | 7 / 9 / 11 | 15 |
| **Photon Torpedo** (L·LMB) | 114×2 | 2 | 3 | 6 / 9 / 12 | 10 / 12 / 15 | 22 |
| **Spinal Siege Beam** (L·RMB) | 460 | 1 | 2 | 3 / 5 / 7 | 5 / 6 / 8 | 11 |
| **Missile Storm** (L·RMB) | 12×32 | 1 | 3 | 5 / 6 / 8 | 7 / 8 / 10 | 14 |

### Vaulted / Legacy Weapons (`hiddenInPicker: true` — Full Archive in `WEAPON_VAULT.md`)
| ID | Name | Size | Reason / Archive Summary |
| :--- | :--- | :---: | :--- |
| `light_plasma_cannon` | Light Plasma Cannon | small | Steady 3-round plasma burst (1.3× vs shields, 740 u/s). Strips Corvette & Freighter shields and pins Frigate regen; glances off thick armor. |
| `repulsor_cone` | Repulsor Wave | large | Legacy shockwave emitter. |
| `energy_orb` | Plasma Orb | small | PD-proof plasma sphere (1.3× vs shields, 290 u/s, 95m burst). Punishes slow Bombers, Freighters & clustered shields. |
| `drift_mine` | Drift Mines | small | Floating fighter sea-mine (max 3, 52 dmg, 115m blast + knockback). Punishes close pursuers & convoy lanes. |
| `flak_curtain` | Flak Curtain | medium | Retired legacy airburst cannon (superseded by Flak Cannon & Interceptor Pods). |
| `gravity_vortex` | Gravity Vortex | large | Legacy gravity well launcher. |
| `multi_arc_cannon` | Chain Arc | medium | Legacy chain Ion emitter. |
| `plasma_mortar` | Plasma Mortar | large | Twin capital plasma shells (1.3× vs shields, 4 per broadside) leaving 290m burning plasma clouds (22 DPS for 3.2s) that punish line ships. |
| `siege_torpedo` | Thermite Torpedo | medium | Armored homing warhead (62 HP — screen with MLRS!). Breaching blast + 4.5s thermite burn delaying that quadrant's shield recovery. |
| `mlrs_barrage` | MLRS Barrage | medium | 8-missile tactical corridor salvo (11 HP each). Soaks enemy Flak/PD so Thermite Torpedoes & Bombers punch through. |
| `ion_blaster` | Ion Blaster | small | Electric-violet Ion bolt (760m). BLOCKED BY SHIELDS; slows Bombers & unshielded hulls (-35%) and rapidly fries exposed turrets & engines. |
| `twin_cannon` | Twin Cannon | medium | Close-range dual naval barrels firing twin heavy brass AP shells. Brutal close armor punch. |
| `airburst_howitzer` | Airburst Howitzer | medium | Naval timed-fuse shell detonating at cursor distance into a 96m heavy tungsten ring. Catches dodgers & cracks flank plate. |
| `breacher_pod` | Breacher Pod | medium | 3 shaped-charge breaching rounds that peel bare armor plating 2.4× faster, dropping Live AR to 0 for all guns. |
| `mine_launcher` | Mine Launcher | medium | Projects 2 armored proximity sea-mines (112m blast, 14 HP, max 4 active). Seals asteroid lanes & punishes chasers. |
| `flechette_cannon` | Flechette Cannon | medium | Close ±11° 7-dart tungsten scatter cone (940 u/s). Shreds diving craft & bare hulls; light darts glance off thick steel. |
| `cloak_field` | Cloak Field | medium | Prow-hunter stealth cloak (6.5s max). Drops shields while recharging them silently, breaks locks & missiles; firing LMB after 1s stealth unleashes a +40% AMBUSH volley (0.65s shield snap-up; 1.5s if exposed). |
| `heavy_lance` | Heavy Laser | large | 0.58s convergence telegraph → massive capital flash laser (2 converging beams per broadside). Crushes warships; nimble craft can slip the telegraph. |
| `wild_weasel` | Wild Weasel | large | Legacy decoy shuttle. |
| `capital_ion` | Heavy Ion Array | large | Heavy capital ion storm (chains to 2 nearby hulls). BLOCKED BY SHIELDS (auto-held if shield UP); fries exposed weapon mounts & disrupts systems for 5.8s. |
| `tractor_beam` | Tractor Beam | large | Locks a 2450m capital tractor beam for 3.6s. Arrests enemy drift, prevents kiters/flankers from escaping your broadside, and drags them into firing range. |
| `plasma_torpedo` | Plasma Torpedo | large | Colossal SFB homing plasma sun (520 close-range dmg, 220 PD HP). Bleeds warhead energy over distance AND shrinks as enemy PD shoots it down. |
| `hellbore` | Hellbore | large | Classic Hydran enveloping fusion bolt (285 dmg). Wraps all 4 shields and dumps 100% of its payload directly into the enemy’s WEAKEST or DOWN facing. |
| `ppd_pulsar` | PPD Pulsar | large | ISC Plasmatic Pulsar Device (650m–3400m hull clearance; <650m dead-zone). Locks on & fires 4 rhythmic shock-waves (90×4, 1.35× shields) that stall regen. Rush inside 650m or break LOS to cancel! |
| `interceptor_pods` | Interceptor Pods | medium | Wide 46° homing counter-missiles (1.4× slew, 1.35× hull / 0.65× shields, 4 salvos/bar). Chases Bombers & Torpedoes; light warheads glance off capital steel. |
<!-- END GENERATED WEAPONS SPEC -->

---

## 3. Weapon Change Checklist
1. Check **Section 1** above — confirm the change respects all 6 principles.
2. Edit `js/data/weapons.js` / `js/data/ships.js` / `js/data/factions.js`.
3. Run `node tools/verify_weapons_spec.js --write` and confirm `[WEAPONS SPEC OK]`.
4. Bump `js/data/version.js` and `?v=` query strings in `index.html`.
5. Rebuild standalone bundle (`node tools/build_standalone.js ...`) and verify `[CSP VERIFY OK]` + 0 browser errors.

---

## 4. Weapon VFX & Animation Reference Bank

> **Purpose:** Catalogs owner-approved and explored Canvas 2D weapon animation archetypes so future beam, laser, and energy weapons stay visually distinct from existing weapons (especially `Autocannon`'s 9-point additive tapered needle-stitch in `js/render/render_weapons.js`) — **"Shape First, Color Second"** (`docs/ART_DIRECTION.md`).

### Approved — Bellar Treaty Fighter LMB (`Pulse Repeater`)
- **Uniform Laser Rods (`Star Wars` / X-Wing style):** Rigid, **non-tapered** glowing cyan-white laser bars (`~30px` uniform width, rounded ends, zero needle-taper tail) alternating smoothly between port and starboard wingtip pylons (`L → R → L → R`), with 4-point `_drawOVAOpticalGlint` muzzle flashes and crisp expanding concentric cyan impact rings.

### Saved Bank for Future Beam & Energy Weapons
| Archetype | Touchstone | Silhouette & Motion | Canvas Implementation Notes |
| :--- | :--- | :--- | :--- |
| **Continuous Sweeping Laser** | *Homeworld / Freespace* | Smooth `~0.60s` sustained razor beam with brief cool breath; tracks across target hull | Dual-pass additive stroke (wide pulsing cyan halo + crisp white core) + live radial contact flare & directional welding spark spray |
| **Twin Converging V-Beams** | *1984 OVA / Gundam* | Dual port + starboard wing emitters angle inward into one blazing focal point on target (`~0.24s` burn) | Two additive beam lines meeting at impact + oversized `_drawOVAOpticalGlint` focal star where beams cross |
| **Strobe Micro-Beam** | *Star Trek* phaser snap | Steady `~0.30s` metronome instant laser line (`~0.095s` flash decay), zero flying projectiles | Additive cyan/white single-frame snap fading smoothly + muzzle optical glint + concentric impact ring |
| **Traveling Beam Segment** | *LOGH / Space Battleship Yamato* | Brief collapsing muzzle charge ring → finite-length (`~75m`) thick glowing beam bar gliding across space | Projectile motion (manual lead, non-hitscan) drawn as 3-layer uniform rounded bar (outer glow / mid cyan / white spine) + OVA cross-glint on muzzle & hit |
| **Beam-Bolt + Residual Ion Line** | *Gundam 0083* Beam Rifle | Thick cylindrical beam bolt leaving a ghostly straight ionized vapor line lingering `~0.30s` behind its path | Track `startX/startY` on projectile; draw faint additive wake line back to origin while alive and fade out after impact + large 4-point muzzle flare |
| **Pulse Phaser Dashes** | *DS9 Defiant* | Rapid 4-shot alternating bursts of short, thick, blunt-capped energy pills (zero tail) | Thick short rounded stroke (`~14px` long, heavy outer glow + bright white core) + bright radial phaser bloom on muzzle & impact |
| **Ringed Pulse Capsules** | *Babylon 5* Starfury | Blunt glowing energy capsules with a luminous containment ring around the waist, alternating pods | Radial elliptical glow + white inner capsule + crisp perpendicular cyan-white ellipse ring wrapped around the waist |
| **Alternating Plasma Beads** | *Macross* / *Starsector* | Compact circular glowing energy pearls firing `L → R` with tiny detached ion motes (zero comet tail) | Circular additive radial glow + bright pinpoint core + short-lived fading pixel motes spawned behind each bead |
| **Particle Mach-Ring Bolts** | Hard-Sci-Fi Accelerator | Fast diamond particle dart leaving stationary expanding elliptical Mach-shock rings floating in space | Spawn vertical-ellipse expanding cyan rings every `~45m` along flight path (fading over `~0.28s`) behind a crisp diamond energy head |
| **Braided Helix Bolts** | *BITTER ORBIT* Ion-braid tech | Twin phase-shifted corkscrewing plasma strands spiraling together behind a focal point | Two `Math.sin` strands (`0` and `π` phase offset, animated phase) in cyan/mint behind an incandescent white focal head |
| **Jagged Arc Lightning** | Tesla / Arc Emitter | `~0.14s` branching electric-cyan jagged polyline snap with secondary fork | Envelope-jittered polyline (`sin(t*π)` displacement) + 1 mid-point fork, dual-pass additive stroke (wide cyan + crisp white core) |
| **Phase Wave Pulses** | Sci-Fi Energy Wave | Wide geometric double-crescent wave arcs expanding gently in flight (zero needle tail) | Forward-facing additive arc (`±0.9 rad`) with white leading edge + smaller trailing echo arc |
| **Sputtering Plasma Teardrops** | *Stargate* / *Halo* | Bulbous bright teardrop heads shedding detached glowing plasma droplets in flight & splatter on hit | Rounded bright nose tapered to short point + tiny drifting glowing droplet particles shed every `~0.018s` and burst on impact |

