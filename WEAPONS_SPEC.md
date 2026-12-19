# BITTER ORBIT — Weapons, Damage & Combat Specification

> **Read this file before changing any weapon, ship mount, or damage rule.**
> After any edit to `js/data/weapons.js`, `js/data/ships.js`, or `js/data/factions.js`, run:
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

### Rule 2 — One Universal Armor Law (Starsector-Style)
All post-shield directional hull damage routes through a single physics equation in `js/game/ship.js` (`_applyDirectionalHullDamage`):

$$\text{LiveAR} = \text{MaxAR} \times \frac{\text{RemainingArmor}}{\text{MaxArmor}}, \qquad \text{Penetration} = \frac{D}{D + \text{LiveAR}}$$

- **Tiny rapid shots** (`D = 6–15`, e.g., Fighter autocannons, Heavy Rotary CIWS, Interceptor Pods) hit unarmored Fighters & Bombers (`AR = 0`) at **100%**, but naturally **glance off fresh capital plate** (`AR = 15–23`).
- **Heavy single hits** (`D = 75–520`, e.g., Railguns, Mass Drivers, Torpedoes, Hellbores) punch through fresh armor and strip plate down.
- **Once armor is breached (`LiveAR = 0`), every weapon hits exposed hull at 100%.**

### Rule 3 — Weapon Family Identity (Name ↔ Visual ↔ Feel ↔ Damage)
Every active weapon belongs to one consistent family so players know what a gun does from the Refit card to impact:

| Family | Palette | Combat Role | Damage Profile |
| :--- | :--- | :--- | :--- |
| **Plasma** | Cyan / Emerald (`#2be4c8`) | Shield-stripping & sustained burn | `1.30×–1.40×` shields · `0.85×–1.0×` hull |
| **Laser** | Ice-Cyan (`#5ce1ff`) | Instant hitscan / surgical beam | Precision tracking; Cutting Laser ramps `16→56` armor-pen |
| **Railgun** | Silver-Blue (`#bae6fd`) | High-velocity armor cracker | `0.80×` shields · `1.0×` hull · high single-hit `D` |
| **Ballistic** | Amber / Gold (`#ffbe55`) | Rapid kinetic / CIWS hose | `0.60×–0.85×` shields · `1.0×–1.50×` hull · small `D` glances off heavy steel |
| **Ordnance** | Orange / Crimson (`#ff7840`) | Missiles, rockets, torpedoes, mines | Interceptable by PD/MMB; high burst/AoE/homing/flank wrap |
| **Ion** | Electric Violet (`#a855f7`) | Subsystem disabler (**warships only**) | **Blocked by shields (`≤ 0.20×`)**; `2.4×` disable damage to exposed turrets & engines. **Banned on Small Fighter mounts.** |
| **Exotic** | Weapon-specific | Tactical & capital specials | Shield Disruptor, Cloak, Photon Torpedo, Hellbore, PPD, Spinal Siege, Tractor Beam |

### Rule 4 — Clean 4-Weapon 2×2 MMB Secondary Capacitor Bank
Every ship except the Fighter has a manual **MMB / Space** Secondary Capacitor Bank (`isSecondaryBank: true`, shared 100-cap bar). **Flak Curtain (`flak_cannon`) is retired** to eliminate overlap. Exactly **4 MMB weapons** exist — one per family:

| | **Tap / Salvo** | **Continuous / Hold** |
| :--- | :--- | :--- |
| **Anti-Strike / PD**<br>*(fast slew · high hull / low shield)* | **Interceptor Pods** (`interceptor_pods`)<br>`1.4×` slew · `46°` homing · `1.35×` hull / `0.65×` shd | **Heavy Rotary CIWS** (`heavy_rotary`)<br>`1.8×` slew · `1450 u/s` · `1.50×` hull / `0.60×` shd |
| **Anti-Warship Support**<br>*(slower slew · shield/armor punch)* | **Plasma Battery** (`plasma_battery`)<br>`0.85×` slew · `840u` · `1.40×` shd / `0.85×` hull | **Cutting Laser** (`channeled_laser`)<br>`0.70×` slew · `14°` beam · ramps `16→56` AP |

- **Physical multi-turret volleys (`isMultiVolley`):** Every ship fires all MMB turrets whose physical firing arcs cover the target (up to 2 on Corvette/Frigate/Destroyer in overlap arcs, up to 3 on Cruiser).
- **Real turret slew:** All MMB turrets physically rotate at `mount.turnRate * weapon.traverseMult` (never instant cursor-snap).

### Rule 5 — Shields, Impacts, Zero-Energy & Visual Scale
- **Zero-energy weapons (`zeroEnergy: true`):** LMB & RMB run on cooldown/ammo; MMB runs on its independent Secondary Capacitor; Reactor Energy is reserved exclusively for Engines/Boost & Shields.
- **No ship-piercing direct shots (`pierceShips: false`):** Railguns, Mass Drivers, and Spinal Siege stop cleanly on the first shield or hull impact so explosions and shield ripples read cleanly.
- **4-Quadrant shield interception:** All four shield arcs (`front`, `left`, `right`, `rear`) intercept projectiles at `shieldRadius` before reaching hull armor.
- **Big-hit camera shake only:** Own weapon firing and distant detonations do not shake the camera; shake triggers only when the **player** takes a heavy hit above class threshold (`Cruiser ≥ 95`, `Destroyer ≥ 80`, `Frigate ≥ 65`, `Corvette ≥ 45`, `Fighter/Bomber ≥ 30`).
- **Disabled turret legibility:** Both knocked-offline (`sl.offline`) and Ion-fried (`sl.ionFriedTimer > 0`) mounts display unmistakable multi-arc electric crackling, spark glints, and electrical smoke scaled to hull zoom.
- **1984 OVA scale discipline:** MMB turrets render at ~50% the scale of main LMB turrets (`Corvette 0.92`, `Frigate 0.98`, `Destroyer 1.24`, `Cruiser 1.32`); MMB projectile visual scale stays crisp secondary/PD caliber (`1.0 + (sc - 1.0) * 0.25`) while LMB/RMB Medium shots scale with warship hull size (`getWeaponVisualScale`) without inflating collision hitboxes.

### Rule 6 — Ship Class Roles & Point Parity Ladder
- **1pt Fighter (`fighter_mk1`):** Shieldless air-superiority interceptor — shreds Bombers and rival Fighters; struggles against armored anti-strike escorts.
- **2pt Bomber (`bomber_mk1`):** Shieldless armored strike craft with a Medium RMB ordnance bay + manual aft tail turret — punishes unescorted warships in squadrons (`4–5 Bombers` threaten/sink a Frigate; `3 Bombers` harass but lose to a well-screened 9pt Frigate).
- **3pt Corvette (`corvette_mk1`):** Nimble anti-strike escort with 2× 360° MMB wing turrets — hunts Fighters (~65% vs 3 Fighters) and intercepts Bombers.
- **9pt Frigate (`frigate_mk1`):** Broadside line warship & fleet anti-strike screen — holds off 3-Bomber raids (~56–88% depending on MMB loadout) and matches Destroyers 2v1 (~50/50).
- **18pt Destroyer (`destroyer_mk1`):** Fast twin-prow stealth hunter-killer (~1v2 vs Frigates).
- **27pt Cruiser (`cruiser_mk1`):** Massive 4-broadside, 6-MMB flagship battleship (~1v3 vs Frigates; struggles to track tiny Fighters with slow capital mounts, relies on escorts).

---

## 2. Live Weapon & Ship Specification Tables

<!-- BEGIN GENERATED WEAPONS SPEC -->
_Auto-generated from `js/data/weapons.js` & `js/data/ships.js` (v0.18.22-flanker-ova-polish) by `node tools/verify_weapons_spec.js --write`._

### Small Weapons (Fighter LMB/RMB · Bomber Nose Gun)
| ID | Name | Family | Base Damage | Shd / Hull | Cadence / Cap | Speed | Range | Slew | Base DPS | Role |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `plasma_cannon` | **Plasma Cannon** | PLASMA | 8.5×3 | 1.3× / 1× | 1.08s CD | 740 | 780u | 1.08× | 24 | Shield-Breaker 3x Pulse |
| `energy_orb` | **Plasma Orb** | PLASMA | 24 | 1.3× / 1× | 1.45s CD | 290 | 920u | 0.96× | 17 | 95m Shield-Splash Orb |
| `ballistic_stream` | **PD Autocannon** | BALLISTIC | 6.8 | 0.75× / 1× | 10rd / 1.2s rel | 920 | 720u | 1.18× | 27 | Fast PD · Anti-Craft |
| `shrapnel_cone` | **Shrapnel Cone** | BALLISTIC | 9.5×7 | 0.75× / 1× | 1.85s CD | 740→800 | 340u | 1.18× | 36 | Close Anti-Fighter PD |
| `dumbfire_rocket` | **Salvo Rockets** | ORDNANCE | 17×4 | 1× / 1× | 2.85s CD | 500→680 | 1180u | 0.96× | 24 | 4x Light Assault Rockets |
| `swarm_missile` | **Swarm Missiles** | ORDNANCE | 10.5×4 | 1× / 1× | 3.3s CD | 260→400 | 1240u | 0.85× | 13 | 4x Agile Homing |
| `drift_mine` | **Drift Mines** | ORDNANCE | 52 | 1× / 1× | 2.4s CD | 88→120 | Drift | 0.85× | 22 | 115m Naval Sea-Mine |

### Medium — LMB Primary Weapons (Corvette Prow · Frigate Broadside · Destroyer Twin-Prow)
| ID | Name | Family | Base Damage | Shd / Hull | Cadence / Cap | Speed | Range | Slew | Base DPS | Role |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `railgun` | **Railgun** | RAILGUN | 102 | 0.8× / 1× | 0.22s chg + 3.85s CD | 1320 | 1150u | 0.72× | 25 | Standoff Sniper · LMB |
| `particle_lance` | **Pulse Laser** | LASER | 24×4 | 1× / 1× | 0.22s chg + 3.05s CD | Instant | 860u | 0.82× | 26 | Instant Hitscan · LMB |
| `siege_torpedo` | **Thermite Torpedo** | ORDNANCE | 60+54 burn | 1× / 1× | 5s CD | 265→455 | 980u | 0.72× | 23 | Homing DoT · LMB |
| `twin_cannon` | **Twin Cannon** | BALLISTIC | 76×2 | 0.85× / 1× | 3.25s CD | 860 | 740u | 0.82× | 47 | Close Armor Brawler · LMB |
| `airburst_howitzer` | **Airburst Howitzer** | ORDNANCE | 54×2 | 1× / 1× | 3.25s CD | 840 | 920u | 0.84× | 33 | Timed-Fuse Flak · LMB |
| `rocket_salvo` | **Rocket Salvo** | ORDNANCE | 45×6 | 1× / 1× | 3.3s CD | 720→920 | 840u | 0.88× | 82 | 6x Unguided Wave · LMB |
| `plasma_bolt` | **Plasma Bolt** | PLASMA | 59 | 1.3× / 1× | 1.85s CD | 940 | 860u | 0.98× | 32 | Fast Tempo Bolt · LMB |
| `plasma_jet` | **Plasma Torch** | PLASMA | 30×4+48 burn | 1.3× / 1× | 3.75s CD | 720 | 680u | 0.94× | 45 | Close Burn Stream · LMB |

### Medium — RMB Tactical & Strike Weapons (Bomber Strike Bay · Corvette/Frigate/Destroyer Dorsal Bay)
| ID | Name | Family | Base Damage | Shd / Hull | Cadence / Cap | Speed | Range | Slew | Base DPS | Role |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `siphon_tether` | **Ion Beam** | ION | 28/s | 0.12× / 0.55× | 0.35s CD | Instant | 620u | 0.92× | 28 | System Fry · RMB |
| `mlrs_barrage` | **MLRS Barrage** | ORDNANCE | 15.5×8 | 1× / 1× | 5.4s CD | 275→590 | 1100u | 1.35× | 23 | PD Saturation · RMB |
| `flanker_missiles` | **Flanker Missiles** | ORDNANCE | 11×10 | 1× / 1× | 5.4s CD | 360→640 | 1350u | 1.35× | 20 | 10× Twin-Wing Pincer · RMB |
| `shield_disruptor` | **Shield Disruptor** | EXOTIC | 66 | 1× / 0.1× | 0.18s chg + 7.2s CD | 940 | 840u | 0.92× | 9 | Shield Stripper · RMB |
| `breacher_pod` | **Breacher Pod** | ORDNANCE | 22×3 | 0.8× / 1× | 5s CD | 820 | 780u | 0.9× | 13 | Armor Stripper · RMB |
| `mine_launcher` | **Mine Launcher** | ORDNANCE | 74×2 | 1× / 1× | 5.2s CD | 325 | 620u | 0.92× | 28 | Lane Control · RMB |
| `flechette_cannon` | **Flechette Cannon** | BALLISTIC | 24×7 | 0.8× / 1× | 3.45s CD | 940 | 660u | 1.05× | 49 | Close Scatter · RMB |
| `cloak_field` | **Cloak Field** | EXOTIC | Cloak 6.5s | 1× / 1× | 13s CD | Instant | 220u | 1× | UTIL | Stealth Ambush · RMB |

### Medium — MMB / Space Secondary Capacitor Bank (4-Weapon 2×2 Roster)
| ID | Name | Family | Base Damage | Shd / Hull | Cadence / Cap | Speed | Range | Slew | Base DPS | Role |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `heavy_rotary` | **Heavy Rotary** | BALLISTIC | 13 | 0.6× / 1.5× | 38%/s cap | 1450 | 720u | 1.8× | 41 | Anti-Fighter · 1.8× Slew · 1.5× Hull |
| `interceptor_pods` | **Interceptor Pods** | ORDNANCE | 14×4 | 0.65× / 1.35× | 25% cap · 0.65s | 460→580 | 700u | 1.4× | 25 | Anti-Ordnance · 46° Lock · 1.35× Hull |
| `plasma_battery` | **Plasma Battery** | PLASMA | 22×2 | 1.4× / 0.85× | 20% cap · 0.55s | 960 | 840u | 0.85× | 24 | Anti-Shield · 1.4× Shd · 20% Cap |
| `channeled_laser` | **Cutting Laser** | LASER | 40/s | 0.9× / 1.15× | 32%/s cap | Instant | 700u | 0.7× | 13 | Anti-Armor · 0.7× Slew · Ramp AP |

### Large — Cruiser LMB Primary Batteries (4× Broadside Mounts)
| ID | Name | Family | Base Damage | Shd / Hull | Cadence / Cap | Speed | Range | Slew | Base DPS | Role |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `plasma_mortar` | **Plasma Mortar** | PLASMA | 64×2 | 1.3× / 1× | 4.1s CD | 1180 | 3300u | 0.72× | 31 | Twin Capital Siege Barrage · LMB |
| `mass_driver` | **Heavy Railgun** | RAILGUN | 168×2 | 0.8× / 1× | 0.16s chg + 3.15s CD | 2450 | 3250u | 0.68× | 102 | Twin Capital Rail Salvo · LMB |
| `photon_torpedo` | **Photon Torpedo** | EXOTIC | 114×2 | 1× / 1× | 4.45s CD | 980→1180 | 3200u | 0.74× | 51 | Twin Overload Salvo · LMB |
| `heavy_lance` | **Heavy Laser** | LASER | 188 | 1× / 1× | 0.58s chg + 3.35s CD | Instant | 3050u | 0.76× | 48 | Converging Capital Beam · LMB |

### Large — Cruiser RMB Capital Specials (1× Dorsal Tactical Mount)
| ID | Name | Family | Base Damage | Shd / Hull | Cadence / Cap | Speed | Range | Slew | Base DPS | Role |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `capital_ion` | **Heavy Ion Array** | ION | 85 | 0.12× / 0.55× | 7.4s CD | Instant | 2750u | 0.94× | 11 | Capital System Fry · RMB |
| `tractor_beam` | **Tractor Beam** | EXOTIC | Hold Beam | 1× / 1× | 8.5s CD | Instant | 2450u | 0.96× | UTIL | Capital Lock Beam · RMB |
| `spinal_siege` | **Spinal Siege Beam** | EXOTIC | 460 | 1× / 1× | 1.2s chg + 11.5s CD | Instant | 3400u | 1× | 36 | Telegraphed Bow Beam · RMB |
| `plasma_torpedo` | **Plasma Torpedo** | PLASMA | 520+90 burn | 1.3× / 1× | 10.5s CD | 375→390 | 2750u | 0.92× | 58 | Decaying Homing Sun · RMB |
| `hellbore` | **Hellbore** | EXOTIC | 285 | 1× / 1× | 8.6s CD | 1080 | 2900u | 0.94× | 33 | Enveloping Shield-Cracker · RMB |
| `ppd_pulsar` | **PPD Pulsar** | EXOTIC | 90×4 | 1.35× / 0.75× | 10.2s CD | Instant | 3600u | 0.96× | 35 | 4-Wave Standoff Lock · RMB |
| `macross_swarm` | **Macross VLS Swarm** | ORDNANCE | 12×32 | 1× / 1× | 11.2s CD | 420→740 | 3200u | 1.4× | 34 | 32× 360° VLS Barrage · RMB |

### Ship Class Combat Envelope & Mount Architecture
| Class | Pts | Scale / Radius | Max Hull | Quad Shields (F/S/R) | Armor Rating (`MaxAR`) | LMB / RMB / MMB Mounts | MMB Turret TurnRate | Cruise / Boost |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Fighter** (`fighter_mk1`) | 1pt | 1× / r=22 | 205 | None | 0 | 1 / 1 / 0 | — | 350 / 540 |
| **Bomber** (`bomber_mk1`) | 2pt | 1.51× / r=35 | 285 | None | 0 | 1 / 1 / 1 | 4.2 rad/s | 285 / 430 |
| **Corvette** (`corvette_mk1`) | 3pt | 3.41× / r=92 | 345 | 48/36/24 | 6 | 1 / 1 / 2 | 6 rad/s | 225 / 350 |
| **Frigate** (`frigate_mk1`) | 9pt | 7.8× / r=212 | 1350 | 165/142/95 | 15 | 2 / 1 / 2 | 4.5 rad/s | 190 / 292 |
| **Destroyer** (`destroyer_mk1`) | 18pt | 11.7× / r=320 | 2150 | 230/190/130 | 18 | 2 / 1 / 2 | 3.6 rad/s | 226 / 338 |
| **Cruiser** (`cruiser_mk1`) | 27pt | 22× / r=590 | 3350 | 300/255/170 | 23 | 4 / 1 / 6 | 1.38 rad/s | 162 / 246 |

### Retired / Legacy Weapons (`hiddenInPicker: true` — Do Not Re-Expose Without Spec Update)
| ID | Name | Size | Reason / Replacement |
| :--- | :--- | :---: | :--- |
| `repulsor_cone` | Repulsor Wave | large | Legacy shockwave emitter. |
| `flak_cannon` | Flak Curtain | medium | Retired legacy airburst cannon (superseded by Heavy Rotary CIWS & Interceptor Pods). |
| `gravity_vortex` | Gravity Vortex | large | Legacy gravity well launcher. |
| `multi_arc_cannon` | Chain Arc | medium | Legacy chain Ion emitter. |
| `ion_blaster` | Ion Blaster | small | Electric-violet Ion bolt (760m). BLOCKED BY SHIELDS; slows Bombers & unshielded hulls (-35%) and rapidly fries exposed turrets & engines. |
| `wild_weasel` | Wild Weasel | large | Legacy decoy shuttle. |
<!-- END GENERATED WEAPONS SPEC -->

---

## 3. Weapon Change Checklist
1. Check **Section 1** above — confirm the change respects all 6 principles.
2. Edit `js/data/weapons.js` / `js/data/ships.js` / `js/data/factions.js`.
3. Run `node tools/verify_weapons_spec.js --write` and confirm `[WEAPONS SPEC OK]`.
4. Bump `js/data/version.js` and `?v=` query strings in `index.html`.
5. Rebuild standalone bundle (`node tools/build_standalone.js ...`) and verify `[CSP VERIFY OK]` + 0 browser errors.
