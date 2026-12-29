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

- **Tiny rapid shots** (`D = 6–15`, e.g., Fighter Autocannons, Heavy Autocannons, Interceptor Pods) hit unarmored Fighters & Bombers (`AR = 0`) at **100%**, but naturally **glance off fresh capital plate** (`AR = 15–23`).
- **Heavy single hits** (`D = 75–520`, e.g., Railguns, Mass Drivers, Torpedoes, Hellbores) punch through fresh armor and strip plate down.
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
| **Ballistic** | Amber / Gold / Steel (`#ffbe55`) | Rapid kinetic / CIWS cannons | `0.60×–0.75×` shields · `1.0×–1.50×` hull · small `D` glances off heavy steel |
| **Ordnance** | Class-coded (Cyan / Gold / Crimson-Orange) | Missiles & rockets | Interceptable by PD/MMB; Interceptor (anti-fighter), Assault Rockets (2-stage HE), Pincer Cruise & Missile Storm (anti-ship shield-wrap) |
| **Ion** | Electric Violet (`#a855f7`) | Subsystem disabler (**warships only**) | **Blocked by shields (`≤ 0.20×`)**; `2.4×` disable damage to exposed turrets & engines. **Banned on Small Fighter mounts.** |
| **Exotic** | Weapon-specific | Capital broadsides & specials | Photon Torpedo (LMB antimatter salvo), Spinal Siege Beam, plus vaulted SFB specials |

### Rule 4 — Streamlined Core Roster (Exact 2 Choices per Mouse Button × Mount Role)
To keep combat readable, crisp, and provably balanced before expanding, every mount slot on every ship offers **exact 2 tactical choices** (15 Core weapons total). All 29 vaulted/legacy weapons remain preserved in code (`hiddenInPicker: true`) and fully documented in [`WEAPON_VAULT.md`](WEAPON_VAULT.md) so they can be promoted back one by one.

| Slot | Weapon A | Weapon B |
| :--- | :--- | :--- |
| **Small · LMB** *(Fighter / Bomber Nose)* | `ballistic_stream` (**Autocannon**) | `shrapnel_cone` (**Shrapnel Cannon**) |
| **Small · RMB** *(Fighter Strike)* | `dumbfire_rocket` (**Assault Rockets**) | `swarm_missile` (**Interceptor Missiles**) |
| **Medium · LMB** *(Corvette / Frigate / Destroyer)* | `plasma_bolt` (**Plasma Cannon**) | `railgun` (**Railgun**) |
| **Medium · RMB** *(Bomber Strike Bay)* | `rocket_salvo` (**Thermite Assault Rockets**) | `siphon_tether` (**Ion Beam**) |
| **Medium · RMB** *(Warship Tactical Bay)* | `flanker_missiles` (**Pincer Cruise Missiles**) | `siphon_tether` (**Ion Beam**) |
| **Medium · MMB** *(Warship Secondary Capacitor Bank)* | `heavy_rotary` (**Heavy Autocannon**) | `plasma_battery` (**Plasma Battery**) |
| **Large · LMB** *(Cruiser Broadside)* | `photon_torpedo` (**Photon Torpedo**) | `mass_driver` (**Heavy Railgun**) |
| **Large · RMB** *(Cruiser Capital Special)* | `spinal_siege` (**Spinal Siege Beam**) | `macross_swarm` (**Missile Storm**) |

- **No Plasma on Fighters:** Small LMB is strictly anti-fighter kinetic/ballistic (`ballistic_stream`, `shrapnel_cone`).
- **2-Button Strike Craft vs. 3-Button Warships:** Fighters and Bombers use 2 weapon buttons (`LMB` + `RMB`) and carry zero shields; Warships (`Corvette`, `Frigate`, `Destroyer`, `Cruiser`) introduce `Q` 4-Quadrant Shields and the shared 100-cap **MMB / Space** Secondary Bank choosing between fast-slew anti-fighter/PD **Heavy Autocannon** (`1.8×` slew · `1.50×` hull / `0.60×` shd) and anti-shield **Plasma Battery** (`0.85×` slew · `1.40×` shd / `0.85×` hull).
- **Physical multi-turret volleys (`isMultiVolley`):** Every warship fires all MMB turrets whose physical firing arcs cover the target (up to 2 on Corvette/Frigate/Destroyer in overlap arcs, up to 3 on Cruiser).
- **Real turret slew:** All MMB turrets physically rotate at `mount.turnRate * weapon.traverseMult` (never instant cursor-snap).

### Rule 5 — Shields, Impacts, Zero-Energy & Visual Scale
- **Zero-energy weapons (`zeroEnergy: true`):** LMB & RMB run on cooldown/ammo; MMB runs on its independent Secondary Capacitor; Reactor Energy is reserved exclusively for Engines/Boost & Shields.
- **No ship-piercing direct shots (`pierceShips: false`):** Railguns, Mass Drivers, and Spinal Siege stop cleanly on the first shield or hull impact so explosions and shield ripples read cleanly.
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
_Auto-generated from `js/data/weapons.js` & `js/data/ships.js` (v0.19.46-cruise-missile-standoff-range) by `node tools/verify_weapons_spec.js --write`._

### Small Weapons (Fighter LMB/RMB · Bomber Nose Gun)
| ID | Name | Family | Base Damage | Shd / Hull | Cadence / Cap | Speed | Range | Slew | Base DPS | Role |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `ballistic_stream` | **Autocannon** | BALLISTIC | 6.6×3 | 0.75× / 1× | 0.42s CD | 1260 | 750u | 1.18× | 47 | 3× Rapid Gunpod · Anti-Craft |
| `shrapnel_cone` | **Shrapnel Cannon** | BALLISTIC | 7×8 | 0.75× / 1× | 1.32s CD | 1120→1180 | 450u | 1.18× | 42 | 8-Shard Close Scatter |
| `dumbfire_rocket` | **Assault Rockets** | ORDNANCE | 26×4 | 1× / 1× | 2.95s CD | 240→980 | 1000u | 0.96× | 35 | Dual Strike · 4× 2-Stage HE Pod |
| `swarm_missile` | **Interceptor Missiles** | ORDNANCE | 7.5×4 | 1× / 1× | 3.95s CD | 260→400 | 1200u | 0.85× | 8 | Anti-Fighter · 4× Agile Homing |

### Medium — LMB Primary Weapons (Corvette Prow · Frigate Broadside · Destroyer Twin-Prow)
| ID | Name | Family | Base Damage | Shd / Hull | Cadence / Cap | Speed | Range | Slew | Base DPS | Role |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `railgun` | **Railgun** | RAILGUN | 102 | 0.8× / 1× | 0.68s chg + 3.22s CD | 1350 | 2100u | 0.72× | 26 | Standoff Sniper · LMB |
| `plasma_bolt` | **Plasma Cannon** | PLASMA | 44×2 | 1.3× / 1× | 3s CD | 1250 | 1500u | 0.98× | 29 | Twin Anti-Shield Salvo · LMB |

### Medium — RMB Tactical & Strike Weapons (Bomber Strike Bay · Corvette/Frigate/Destroyer Dorsal Bay)
| ID | Name | Family | Base Damage | Shd / Hull | Cadence / Cap | Speed | Range | Slew | Base DPS | Role |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `siphon_tether` | **Ion Beam** | ION | 18/s | 0.2× / 0.25× | 0.35s CD | Instant | 1200u | 0.58× | 18 | System Fry · RMB |
| `rocket_salvo` | **Thermite Assault Rockets** | ORDNANCE | 34×6+34 burn | 1× / 1× | 5.6s CD | 200→740 | 1200u | 0.88× | 43 | Anti-Ship · 6× 2-Stage Thermite · RMB |
| `flanker_missiles` | **Pincer Cruise Missiles** | ORDNANCE | 8×6 | 1× / 1× | 6.8s CD | 310→425 | 3800u | 1.35× | 7 | Anti-Ship Cruise · 6× · RMB |

### Medium — MMB / Space Secondary Capacitor Bank (Core 2-Weapon Roster)
| ID | Name | Family | Base Damage | Shd / Hull | Cadence / Cap | Speed | Range | Slew | Base DPS | Role |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `heavy_rotary` | **Flak Cannon** | BALLISTIC | 5.6×2 | 0.45× / 0.85× | 38%/s cap | 1750 | 900u | 1.8× | 10 | AA Flak PD · 84m AOE · 1.8× Slew |
| `plasma_battery` | **Plasma Battery** | PLASMA | 22×2 | 1.4× / 0.85× | 16% cap · 0.55s | 960 | 900u | 0.85× | 28 | Anti-Shield · 1.4× Shd · 16% Cap/Turret |

### Large — Cruiser LMB Primary Batteries (4× Broadside Mounts)
| ID | Name | Family | Base Damage | Shd / Hull | Cadence / Cap | Speed | Range | Slew | Base DPS | Role |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `mass_driver` | **Heavy Railgun** | RAILGUN | 168×2 | 0.8× / 1× | 0.16s chg + 3.15s CD | 2450 | 3600u | 0.68× | 102 | Twin Capital Rail Salvo · LMB |
| `photon_torpedo` | **Photon Torpedo** | EXOTIC | 114×2 | 1× / 1× | 4.45s CD | 980→1180 | 2800u | 0.74× | 51 | Heavy Torpedo · Twin Salvo · LMB |

### Large — Cruiser RMB Capital Specials (1× Dorsal Tactical Mount)
| ID | Name | Family | Base Damage | Shd / Hull | Cadence / Cap | Speed | Range | Slew | Base DPS | Role |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `spinal_siege` | **Spinal Siege Beam** | EXOTIC | 460 | 1× / 1× | 1.2s chg + 11.5s CD | Instant | 3600u | 1× | 36 | Telegraphed Bow Beam · RMB |
| `macross_swarm` | **Missile Storm** | ORDNANCE | 12×32 | 1× / 1× | 11.2s CD | 360→640 | 6200u | 1.4× | 34 | Capital Pincer Cruise · 32× 360° VLS · RMB |

### Ship Class Combat Envelope & Mount Architecture
| Class | Pts | Scale / Radius | Max Hull | Quad Shields (F/S/R) | Armor (F/S/R · `MaxAR`) | LMB / RMB / MMB Mounts | MMB Turret TurnRate | Cruise / Boost | Breakup Pcs |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Fighter** (`fighter_mk1`) | 1pt | 1× / r=22 | 205 | None | None · AR 0 | 1 / 1 / 0 | — | 350 / 540 | 4 |
| **Bomber** (`bomber_mk1`) | 2pt | 1.51× / r=35 | 250 | None | None · AR 0 | 1 / 1 / 0 | — | 220 / 335 | 4 |
| **Corvette** (`corvette_mk1`) | 3pt | 3.41× / r=92 | 345 | 48/36/24 | 40/30/21 · AR 6 | 2 / 2 / 0 | — | 225 / 350 | 8 |
| **Freighter** (`freighter_mk1`) | Convoy | 5.4× / r=146 | 560 | 95/85/70 | 55/50/38 · AR 8 | 2 / 0 / 0 | — | 68 / 68 | 8 |
| **Frigate** (`frigate_mk1`) | 9pt | 9.36× / r=254 | 1080 | 150/125/85 | 155/155/105 · AR 22 | 2 / 2 / 2 | 2 rad/s | 190 / 292 | 10 |
| **Destroyer** (`destroyer_mk1`) | 18pt | 11.7× / r=320 | 2780 | 365/285/175 | 275/220/135 · AR 21 | 3 / 2 / 2 | 2 rad/s | 226 / 338 | 10 |
| **Cruiser** (`cruiser_mk1`) | 27pt | 22× / r=590 | 4150 | 415/350/230 | 325/280/185 · AR 24 | 4 / 1 / 6 | 2 rad/s | 162 / 246 | 12 |

### Live Combat Breakpoints — Hits to Shield Down / Armor Off / Offline / Shear / Kill
_Simulated directly through `Ship.applyHit` on unscaled Base Chassis (`Treaty ~0.86×`, `Freehold ~1.05×`, `Concord ~1.28×` hull) hitting the **Port flank** from 100% fresh shields with no shield regen between volleys. Counts are cumulative full volleys/shots (continuous beams like **Ion Beam** are in seconds)._

#### Strike Craft — **Fighter** (`205` hull · 4 pcs on death) & **Bomber** (`250` hull · 4 pcs, wings shear at ≤58% hull)
| Weapon | Volley | Fighter Kill | Bomber Wing Shear | Bomber Kill |
| :--- | :---: | :---: | :---: | :---: |
| **Autocannon** (S·LMB) | 6.6×3 | 9 | 5 | 11 |
| **Shrapnel Cannon** (S·LMB) | 7×8 | 4 | 2 | 4 |
| **Assault Rockets** (S·RMB) | 26×4 | 2 | 1 | 3 |
| **Interceptor Missiles** (S·RMB) | 7.5×4 | 6 | 3 | 7 |
| **Railgun** (M·LMB) | 102 | 2 | 1 | 3 |
| **Plasma Cannon** (M·LMB) | 44×2 | 2 | 2 | 3 |
| **Ion Beam** (M·RMB) | 18/s | 39.3s | 20.3s | 48s |
| **Thermite Assault Rockets** (M·RMB) | 34×6+34 burn | 1 | 1 | 1 |
| **Pincer Cruise Missiles** (M·RMB) | 8×6 | 4 | 2 | 5 |
| **Flak Cannon** (M·MMB) | 5.6×2 | 18 | 10 | 22 |
| **Plasma Battery** (M·MMB) | 22×2 | 5 | 3 | 6 |
| **Heavy Railgun** (L·LMB) | 168×2 | 1 | 1 | 1 |
| **Photon Torpedo** (L·LMB) | 114×2 | 1 | 1 | 1 |
| **Spinal Siege Beam** (L·RMB) | 460 | 1 | — | 1 |
| **Missile Storm** (L·RMB) | 12×32 | 1 | 1 | 1 |

#### **Corvette** (`corvette_mk1`) — Port Shield `36` · Armor `30` (AR `6`) · Hull `345` · Offline `52` / Shear `117`
_Armor 0 → armor-plate shatter · 1 port ordnance pod (`pod_port`) · 6 pcs_
| Weapon | Volley | Shield Down | Armor Off | Mount Offline (~85%) | Gun Shear (~66%) | Destroyed |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Autocannon** (S·LMB) | 6.6×3 | 3 | 5 | 7 | 10 | 19 |
| **Shrapnel Cannon** (S·LMB) | 7×8 | 1 | 2 | 3 | 4 | 7 |
| **Assault Rockets** (S·RMB) | 26×4 | 1 | 1 | 2 | 2 | 4 |
| **Interceptor Missiles** (S·RMB) | 7.5×4 | 2 | 3 | 4 | 6 | 12 |
| **Railgun** (M·LMB) | 102 | 1 | 1 | 2 | 2 | 4 |
| **Plasma Cannon** (M·LMB) | 44×2 | 1 | 1 | 2 | 2 | 5 |
| **Ion Beam** (M·RMB) | 18/s | 9.8s | 17.8s | 17.5s | 40.3s | 83.8s |
| **Thermite Assault Rockets** (M·RMB) | 34×6+34 burn | 1 | 1 | 1 | 1 | 2 |
| **Pincer Cruise Missiles** (M·RMB) | 8×6 | 1 | 2 | 3 | 4 | 8 |
| **Flak Cannon** (M·MMB) | 5.6×2 | 7 | 12 | 16 | 22 | 42 |
| **Plasma Battery** (M·MMB) | 22×2 | 1 | 2 | 3 | 5 | 10 |
| **Heavy Railgun** (L·LMB) | 168×2 | 1 | 1 | 1 | 1 | 2 |
| **Photon Torpedo** (L·LMB) | 114×2 | 1 | 1 | 1 | 1 | 2 |
| **Spinal Siege Beam** (L·RMB) | 460 | 1 | 1 | 1 | — | 1 |
| **Missile Storm** (L·RMB) | 12×32 | 1 | 1 | 1 | 1 | 1 |

#### **Freighter** (`freighter_mk1`) — Port Shield `85` · Armor `50` (AR `8`) · Hull `560` · Offline `84` / Shear `190`
_Armor 0 → `left` cargo pods shear immediately · no port mounts · 6 pcs_
| Weapon | Volley | Shield Down | Armor Off *(Pods Shear)* | Destroyed |
| :--- | :---: | :---: | :---: | :---: |
| **Autocannon** (S·LMB) | 6.6×3 | 6 | 10 | 37 |
| **Shrapnel Cannon** (S·LMB) | 7×8 | 3 | 4 | 14 |
| **Assault Rockets** (S·RMB) | 26×4 | 1 | 2 | 7 |
| **Interceptor Missiles** (S·RMB) | 7.5×4 | 3 | 6 | 23 |
| **Railgun** (M·LMB) | 102 | 2 | 2 | 8 |
| **Plasma Cannon** (M·LMB) | 44×2 | 1 | 2 | 8 |
| **Ion Beam** (M·RMB) | 18/s | 23.8s | 40.5s | 165s |
| **Thermite Assault Rockets** (M·RMB) | 34×6+34 burn | 1 | 1 | 3 |
| **Pincer Cruise Missiles** (M·RMB) | 8×6 | 2 | 4 | 16 |
| **Flak Cannon** (M·MMB) | 5.6×2 | 17 | 27 | 83 |
| **Plasma Battery** (M·MMB) | 22×2 | 2 | 4 | 18 |
| **Heavy Railgun** (L·LMB) | 168×2 | 1 | 1 | 3 |
| **Photon Torpedo** (L·LMB) | 114×2 | 1 | 1 | 4 |
| **Spinal Siege Beam** (L·RMB) | 460 | 1 | 1 | 2 |
| **Missile Storm** (L·RMB) | 12×32 | 1 | 1 | 2 |

#### **Frigate** (`frigate_mk1`) — Port Shield `125` · Armor `155` (AR `22`) · Hull `1080` · Offline `162` / Shear `367`
_Armor 0 → unarmed `left_fore` slab shears · 1 port gun sponson (`left_aft`) · 8 pcs_
| Weapon | Volley | Shield Down | Armor Off | Mount Offline (~85%) | Gun Shear (~66%) | Destroyed |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Autocannon** (S·LMB) | 6.6×3 | 9 | 25 | 32 | 40 | 69 |
| **Shrapnel Cannon** (S·LMB) | 7×8 | 3 | 10 | 12 | 15 | 26 |
| **Assault Rockets** (S·RMB) | 26×4 | 2 | 4 | 5 | 7 | 13 |
| **Interceptor Missiles** (S·RMB) | 7.5×4 | 4 | 15 | 19 | 24 | 44 |
| **Railgun** (M·LMB) | 102 | 2 | 4 | 5 | 7 | 13 |
| **Plasma Cannon** (M·LMB) | 44×2 | 2 | 4 | 5 | 7 | 14 |
| **Ion Beam** (M·RMB) | 18/s | 33.5s | 103.8s | 56.8s | 174s | 310.3s |
| **Thermite Assault Rockets** (M·RMB) | 34×6+34 burn | 1 | 2 | 2 | 3 | 6 |
| **Pincer Cruise Missiles** (M·RMB) | 8×6 | 3 | 10 | 13 | 16 | 29 |
| **Flak Cannon** (M·MMB) | 5.6×2 | 24 | 67 | 81 | 99 | 160 |
| **Plasma Battery** (M·MMB) | 22×2 | 2 | 8 | 12 | 17 | 33 |
| **Heavy Railgun** (L·LMB) | 168×2 | 1 | 1 | 2 | 2 | 4 |
| **Photon Torpedo** (L·LMB) | 114×2 | 1 | 2 | 2 | 3 | 6 |
| **Spinal Siege Beam** (L·RMB) | 460 | 1 | 1 | 1 | 2 | 3 |
| **Missile Storm** (L·RMB) | 12×32 | 1 | 1 | 2 | 2 | 4 |

#### **Destroyer** (`destroyer_mk1`) — Port Shield `285` · Armor `220` (AR `21`) · Hull `2780` · Offline `417` / Shear `945`
_Armor 0 → unarmed `left_aft` wing shears · 1 port gun wing (`left_fore`) · 10 pcs_
| Weapon | Volley | Shield Down | Armor Off | Mount Offline (~85%) | Gun Shear (~66%) | Destroyed |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Autocannon** (S·LMB) | 6.6×3 | 19 | 42 | 59 | 94 | 156 |
| **Shrapnel Cannon** (S·LMB) | 7×8 | 7 | 16 | 22 | 35 | 58 |
| **Assault Rockets** (S·RMB) | 26×4 | 3 | 6 | 9 | 16 | 29 |
| **Interceptor Missiles** (S·RMB) | 7.5×4 | 10 | 23 | 35 | 57 | 98 |
| **Railgun** (M·LMB) | 102 | 4 | 6 | 10 | 18 | 29 |
| **Plasma Cannon** (M·LMB) | 44×2 | 3 | 6 | 10 | 19 | 33 |
| **Ion Beam** (M·RMB) | 18/s | 76.3s | 173.5s | 136.8s | 354.3s | 704.8s |
| **Thermite Assault Rockets** (M·RMB) | 34×6+34 burn | 2 | 3 | 4 | 7 | 13 |
| **Pincer Cruise Missiles** (M·RMB) | 8×6 | 6 | 15 | 23 | 38 | 65 |
| **Flak Cannon** (M·MMB) | 5.6×2 | 55 | 114 | 150 | 222 | 353 |
| **Plasma Battery** (M·MMB) | 22×2 | 5 | 13 | 22 | 41 | 76 |
| **Heavy Railgun** (L·LMB) | 168×2 | 2 | 2 | 3 | 6 | 9 |
| **Photon Torpedo** (L·LMB) | 114×2 | 2 | 3 | 4 | 8 | 13 |
| **Spinal Siege Beam** (L·RMB) | 460 | 1 | 2 | 2 | 4 | 7 |
| **Missile Storm** (L·RMB) | 12×32 | 1 | 2 | 3 | 5 | 8 |

#### **Cruiser** (`cruiser_mk1`) — Port Shield `350` · Armor `280` (AR `24`) · Hull `4150` · Offline `623` / Shear `1411`
_Armor 0 → armor-plate shatter · 3 port broadside guns peel sequentially (`85/70/55%` offline → `66/51/36%` shear) · 12 pcs_
| Weapon | Volley | Shield Down | Armor Off | Mounts Offline (85/70/55%) | Gun Slabs Shear (66/51/36%) | Destroyed |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Autocannon** (S·LMB) | 6.6×3 | 23 | 55 | 80 / 106 / 131 | 112 / 138 / 163 | 225 |
| **Shrapnel Cannon** (S·LMB) | 7×8 | 8 | 20 | 30 / 39 / 49 | 42 / 52 / 61 | 84 |
| **Assault Rockets** (S·RMB) | 26×4 | 4 | 7 | 12 / 18 / 23 | 19 / 24 / 29 | 42 |
| **Interceptor Missiles** (S·RMB) | 7.5×4 | 12 | 31 | 47 / 64 / 81 | 69 / 85 / 102 | 142 |
| **Railgun** (M·LMB) | 102 | 5 | 7 | 13 / 19 / 25 | 19 / 25 / 30 | 42 |
| **Plasma Cannon** (M·LMB) | 44×2 | 3 | 7 | 13 / 20 / 26 | 21 / 27 / 33 | 48 |
| **Ion Beam** (M·RMB) | 18/s | 93.5s | 227.5s | 183.5s / 253s / 302.8s | 497s / 616.3s / 735s | 1020.8s |
| **Thermite Assault Rockets** (M·RMB) | 34×6+34 burn | 2 | 3 | 6 / 8 / 10 | 9 / 11 / 13 | 18 |
| **Pincer Cruise Missiles** (M·RMB) | 8×6 | 7 | 20 | 31 / 42 / 54 | 45 / 57 / 68 | 95 |
| **Flak Cannon** (M·MMB) | 5.6×2 | 67 | 150 | 203 / 257 / 310 | 271 / 325 / 378 | 507 |
| **Plasma Battery** (M·MMB) | 22×2 | 6 | 17 | 31 / 45 / 60 | 48 / 63 / 77 | 110 |
| **Heavy Railgun** (L·LMB) | 168×2 | 2 | 3 | 4 / 6 / 8 | 6 / 8 / 9 | 13 |
| **Photon Torpedo** (L·LMB) | 114×2 | 2 | 3 | 6 / 8 / 11 | 9 / 11 / 13 | 19 |
| **Spinal Siege Beam** (L·RMB) | 460 | 1 | 2 | 3 / 5 / 7 | 4 / 6 / 7 | 10 |
| **Missile Storm** (L·RMB) | 12×32 | 1 | 3 | 4 / 5 / 7 | 6 / 7 / 9 | 12 |

### Vaulted / Legacy Weapons (`hiddenInPicker: true` — Full Archive in `WEAPON_VAULT.md`)
| ID | Name | Size | Reason / Archive Summary |
| :--- | :--- | :---: | :--- |
| `plasma_cannon` | Light Plasma Cannon | small | Steady 3-round plasma burst (1.3× vs shields, 740 u/s). Strips Corvette & Freighter shields and pins Frigate regen; glances off thick armor. |
| `repulsor_cone` | Repulsor Wave | large | Legacy shockwave emitter. |
| `channeled_laser` | Cutting Laser | medium | Deliberate surgical beam (0.7× slew, ~2.9s burn). Slices ordnance in its line and ramps 0.7×→1.7× + armor-piercing (16→56) on big hulls. |
| `energy_orb` | Plasma Orb | small | PD-proof plasma sphere (1.3× vs shields, 290 u/s, 95m burst). Punishes slow Bombers, Freighters & clustered shields. |
| `drift_mine` | Drift Mines | small | Floating fighter sea-mine (max 3, 52 dmg, 115m blast + knockback). Punishes close pursuers & convoy lanes. |
| `flak_cannon` | Flak Curtain | medium | Retired legacy airburst cannon (superseded by Heavy Autocannon & Interceptor Pods). |
| `gravity_vortex` | Gravity Vortex | large | Legacy gravity well launcher. |
| `particle_lance` | Pulse Laser | medium | Instant 0.6s focusing laser pulsing 4 rapid hits. Catches agile Corvettes & slices missiles; steady beam precision. |
| `multi_arc_cannon` | Chain Arc | medium | Legacy chain Ion emitter. |
| `plasma_mortar` | Plasma Mortar | large | Twin capital plasma shells (1.3× vs shields, 4 per broadside) leaving 290m burning plasma clouds (22 DPS for 3.2s) that punish line ships. |
| `siege_torpedo` | Thermite Torpedo | medium | Armored homing warhead (62 HP — screen with MLRS!). Breaching blast + 4.5s thermite burn delaying that quadrant's shield recovery. |
| `mlrs_barrage` | MLRS Barrage | medium | 8-missile tactical corridor salvo (11 HP each). Soaks enemy Flak/PD so Thermite Torpedoes & Bombers punch through. |
| `ion_blaster` | Ion Blaster | small | Electric-violet Ion bolt (760m). BLOCKED BY SHIELDS; slows Bombers & unshielded hulls (-35%) and rapidly fries exposed turrets & engines. |
| `twin_cannon` | Twin Cannon | medium | Close-range dual naval barrels firing twin heavy brass AP shells. Brutal close armor punch. |
| `airburst_howitzer` | Airburst Howitzer | medium | Naval timed-fuse shell detonating at cursor distance into a 96m heavy tungsten ring. Catches dodgers & cracks flank plate. |
| `plasma_jet` | Plasma Torch | medium | Close-range emerald plasma stream (1.3× vs shields) with 3.2s scorch burn DoT. Melts close shields & delays quadrant recovery. |
| `shield_disruptor` | Shield Disruptor | medium | Resonant phase pulse tuned to collapse a standing shield quadrant. Minimal effect on bare hull. |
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
