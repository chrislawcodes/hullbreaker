# BITTER ORBIT — Weapon Vault (Design Archive & Re-Introduction Queue)

> **Purpose:** Starting with `v0.19.0-core-14-weapons` (expanded to 15 active weapons in `v0.19.6` by promoting `Thermite Assault Rockets` to the Bomber Strike Bay), BITTER ORBIT runs a streamlined **Core Set (exact 2 weapons per mouse button × mount role)** so every slot is a clean 2-way tactical choice that we can balance and polish to 10/10 before expanding.
>
> **Nothing has been deleted from the codebase.** Every vaulted weapon below remains intact in `js/data/weapons.js` with `hiddenInPicker: true` (along with its projectile physics, renderer art, audio synth, and AI logic). When the Core Set feels rock-solid, we promote vaulted weapons back **one by one**, checking each against `WEAPONS_SPEC.md`.

---

## Active Core Set (Reference — Exact 2 Choices per Mount Role)
| Size & Slot | Option 1 | Option 2 | Core Tradeoff |
| :--- | :--- | :--- | :--- |
| **Small · LMB** *(Fighter / Bomber Nose)* | `ballistic_stream` (Autocannon) | `shrapnel_cone` (Shrapnel Cannon) | Mid-range tracking stream vs close knife-fight scatter |
| **Small · RMB** *(Fighter Strike)* | `dumbfire_rocket` (Assault Rockets) | `swarm_missile` (Interceptor Missiles) | High-skill 2-stage unguided HE burst vs agile homing seekers |
| **Medium · LMB** *(Warship Main)* | `plasma_bolt` (Plasma Cannon) | `railgun` (Railgun) | Heavy twin-bolt anti-shield cannon vs armor-cracking sniper |
| **Medium · RMB** *(Bomber Strike Bay)* | `rocket_salvo` (Thermite Assault Rockets) | `siphon_tether` (Ion Beam) | 6× 2-stage unguided thermite burn vs shield-chip & subsystem fry |
| **Medium · RMB** *(Warship Tactical Bay)* | `flanker_missiles` (Pincer Cruise Missiles) | `siphon_tether` (Ion Beam) | Twin-wing anti-ship shield-wrap cruise vs subsystem disabler |
| **Medium · MMB** *(Secondary Cap Bank)* | `heavy_rotary` (Heavy Autocannon) | `plasma_battery` (Plasma Battery) | Fast-slew anti-fighter/PD hose vs standoff anti-shield salvo |
| **Large · LMB** *(Cruiser Broadside)* | `photon_torpedo` (Photon Torpedo) | `mass_driver` (Heavy Railgun) | Shiny red twin antimatter salvo vs hyper-velocity armor-cracker |
| **Large · RMB** *(Cruiser Special)* | `spinal_siege` (Spinal Siege Beam) | `macross_swarm` (Missile Storm) | Telegraphed bow super-beam vs 32× 360° VLS Capital Pincer Cruise |

---

## Vaulted Small Weapons (Fighter / Bomber Nose)

### 1. `plasma_cannon` — Light Plasma Cannon *(Small · LMB · Plasma)*
- **Last Stats:** `8.5×3` burst · `1.08s` CD · `740 u/s` · `780u` range · `1.30×` shields / `1.0×` hull · `24` base DPS
- **Design Intent:** Steady 3-round shield-stripping pulse gun for Fighters assisting against shielded warships (Corvettes/Frigates).
- **Why Vaulted:** Fighters' primary job is dogfighting other Fighters and hunting Bombers (both shieldless). Starting Fighters with pure kinetic anti-craft guns (`Autocannon` + `Shrapnel Cannon`) keeps Fighter identity razor-sharp.
- **Re-Introduction Notes:** Strong candidate if we later add a dedicated "Shield-Hunter Escort Fighter" role; already has Pass-3 1984 OVA tapered emerald plasma ribbon visuals.

### 2. `energy_orb` — Plasma Orb *(Small · LMB · Plasma)*
- **Last Stats:** `24` dmg · `1.45s` CD · `290 u/s` · `920u` range · `95m` shield-splash radius · `1.30×` shields / `1.0×` hull · `17` base DPS
- **Design Intent:** Slow, heavy crackling plasma sphere for area denial and stripping shields off large slow targets; forces opponents to dodge or eat splash.
- **Why Vaulted:** Niche slow-projectile weapon; less immediate for core Fighter-vs-Fighter dogfighting.
- **Re-Introduction Notes:** Pairs naturally with `plasma_cannon` if an anti-warship Fighter wing is introduced.

### 3. `drift_mine` — Drift Mines *(Small · RMB · Ordnance)*
- **Last Stats:** `52` dmg · `2.4s` CD · `88→120 u/s` · `115m` blast · capped at 3 active mines per ship · `22` base DPS
- **Design Intent:** Naval space-mine laid behind a fleeing Fighter to punish tail-chasers or block asteroid lanes; interceptable by PD.
- **Why Vaulted:** `Assault Rockets` vs `Interceptor Missiles` is a cleaner starter RMB pair for Fighter dogfighting & Bomber interception.
- **Re-Introduction Notes:** Fun tactical tool once Fighter combat is locked in; needs clear mine-owner/friendly-arm readability.

### 4. `ion_blaster` — Ion Blaster *(Small · Legacy Retired · Ion)*
- **Last Stats:** `21` dmg · `0.96s` CD · `700 u/s` · `760u` range · `0.12×` shields / `0.65×` hull · `2.4×` disable dmg
- **Design Intent:** Originally intended as a Fighter Ion disabler.
- **Why Retired:** Ion weapons don't do meaningful work in Fighter-vs-Fighter dogfights (Fighters have no turrets/shields to disable and die before subsystem fry matters). **Per `WEAPONS_SPEC.md` Rule 3, Ion stays warship-only.**

---

## Vaulted Medium — LMB Primary Weapons (Corvette / Frigate / Destroyer)

### 5. `particle_lance` — Pulse Laser *(Medium · LMB · Laser)*
- **Last Stats:** `24×4` ticks · `0.22s` charge + `3.05s` CD · Instant hitscan · `860u` range · `1.0×` shd / `1.0×` hull · `26` base DPS
- **Design Intent:** Instant hitscan 4-tick laser burst — zero projectile travel time, punishes agile Corvettes and evasive Frigates that dodge Railgun leads.
- **Why Vaulted:** `Plasma Cannon` vs `Railgun` covers the core Anti-Shield vs Anti-Armor split first.
- **Re-Introduction Notes:** Top-tier first candidate to promote into Medium LMB (adds the Laser family as a 3rd choice: Precision Hitscan). Already has OVA optical glint & ice-cyan beam polish.

### 6. `siege_torpedo` — Thermite Torpedo *(Medium · LMB / Bomber RMB · Ordnance)*
- **Last Stats:** `60 + 54 burn` · `5.0s` CD · `265→455 u/s` homing · `980u` range · `1.0×` shd / `1.0×` hull · `23` base DPS
- **Design Intent:** Heavy homing anti-ship torpedo that applies a thermite quadrant burn DoT; slow enough for enemy MMB to shoot down, lethal if unscreened. Classic Bomber strike-bay signature weapon.
- **Why Vaulted:** Using `Pincer Cruise Missiles` in Medium RMB gives Bombers and warships a single unified homing anti-ship ordnance choice while we stabilize the core 14.
- **Re-Introduction Notes:** Prime candidate to promote specifically for **Bomber Strike Bays** and siege Frigates once base balance is locked!

### 7. `twin_cannon` — Twin Cannon *(Medium · LMB · Ballistic)*
- **Last Stats:** `76×2` burst · `3.25s` CD · `860 u/s` · `740u` range · `0.85×` shields / `1.0×` hull · `47` base DPS
- **Design Intent:** High-DPS close-range kinetic brawler cannon — punches hard through armor at short range (`740u`) with cel-inked shells and ejected brass casings.
- **Why Vaulted:** Overlaps with `Railgun` as a kinetic armor-cracker while we lock in the 2-gun baseline.
- **Re-Introduction Notes:** Great brawler counterpart to long-range `Railgun` once Medium LMB expands to 3–4 choices.

### 8. `airburst_howitzer` — Airburst Howitzer *(Medium · LMB · Ordnance)*
- **Last Stats:** `54×2` airburst ticks · `3.25s` CD · `840 u/s` · `920u` range · timed-fuse shrapnel blast · `33` base DPS
- **Design Intent:** Timed-fuse artillery shell that detonates at cursor range, catching dodging Corvettes/Fighters and clipping around cover/asteroids.
- **Why Vaulted:** Specialized skill weapon; better added after the direct-fire baseline is rock-solid.
- **Re-Introduction Notes:** Already has OVA cel-shaded airburst clouds; double-check timed-fuse readability when returning.

### 9. `rocket_salvo` — ~~Rocket Salvo~~ → **PROMOTED (`v0.19.6`) to Bomber Strike Bay RMB as `Thermite Assault Rockets`**
- **Status:** **Active Core Weapon (`bomberOnly: true`)** — see `WEAPONS_SPEC.md` (`Medium — RMB · Bomber Strike Bay`).
- **Promotion Notes:** Rebuilt as 6× 2-stage unguided Assault Rockets with a non-stacking `+48` thermite quadrant burn (`34×6 + 48 burn` / `5.60s` CD) so Bombers fly dedicated unguided anti-ship slashing runs using the Assault Rocket family silhouette rather than firing homing anti-fighter/pincer cruise missiles.

### 10. `plasma_jet` — Plasma Torch *(Medium · LMB · Plasma)*
- **Last Stats:** `30×4 + 48 burn` · `3.75s` CD · `720 u/s` · `680u` range · `1.30×` shields / `1.0×` hull · `45` base DPS
- **Design Intent:** Close-range superheated emerald plasma stream that scorches shields and leaves a burning wake.
- **Why Vaulted:** `Plasma Cannon` already owns the core Medium Plasma slot.
- **Re-Introduction Notes:** Nice close-range brawler Plasma variant once core Plasma vs Railgun balance is proven.

---

## Vaulted Medium — RMB Tactical & Strike Weapons

### 11. `shield_disruptor` — Shield Disruptor *(Medium · RMB · Exotic)*
- **Last Stats:** `66` dmg · `0.18s` charge + `7.2s` CD · `940 u/s` · `840u` range · `1.0×` shd / `0.10×` hull · collapses standing shield quadrants
- **Design Intent:** Precision anti-shield playmaker that opens a firing window for Railgun LMB follow-ups; virtually useless against bare hull (`0.10×`).
- **Why Vaulted:** `Pincer Cruise Missiles` + `Ion Beam` gives a richer ordnance vs subsystem-disable core pair.
- **Re-Introduction Notes:** Very clean, well-balanced tactical tool — easy early promotion back into Medium RMB!

### 12. `mlrs_barrage` — MLRS Barrage *(Medium · RMB · Ordnance)*
- **Last Stats:** `15.5×8` missiles · `5.4s` CD · `275→590 u/s` · `1100u` range · `23` base DPS
- **Design Intent:** 8-missile straight-tracking PD saturation barrage; overwhelms enemy MMB capacitor so follow-up torpedoes get through.
- **Why Vaulted:** Overlaps with `Pincer Cruise Missiles` (10×) in the core 2-weapon RMB slot.
- **Re-Introduction Notes:** Keep distinct from Pincer Cruise (direct fast saturation vs wide-arc flank-wrapping pincer) when un-vaulting.

### 13. `breacher_pod` — Breacher Pod *(Medium · RMB · Ordnance)*
- **Last Stats:** `22×3` burst · `5.0s` CD · `820 u/s` · `780u` range · `0.80×` shd / `1.0×` hull · high armor ablation
- **Design Intent:** Armor-shredding bunker-buster pods that strip directional armor plate so rapid-fire weapons penetrate at 100%.
- **Why Vaulted:** Niche anti-armor tactical bay; Railgun already covers core armor cracking.
- **Re-Introduction Notes:** Strong pairing with Heavy Autocannon / Twin Cannon builds when restored.

### 14. `mine_launcher` — Mine Launcher *(Medium · RMB · Ordnance)*
- **Last Stats:** `74×2` mines · `5.2s` CD · `325 u/s` · `620u` range · `28` base DPS
- **Design Intent:** Warship lane-control minefield to deny close brawlers and trap pursuing Destroyers/Corvettes.
- **Why Vaulted:** Situational zone-control weapon; save for post-core expansion.

### 15. `flechette_cannon` — Flechette Cannon *(Medium · RMB · Ballistic)*
- **Last Stats:** `24×7` pellets · `3.45s` CD · `940 u/s` · `660u` range · `0.80×` shd / `1.0×` hull · `49` base DPS · `antiFighter: true`
- **Design Intent:** Close-range anti-fighter/brawler buckshot burst in the RMB slot.
- **Why Vaulted:** Heavy Autocannon already covers close anti-fighter fire in the core set.

### 16. `cloak_field` — Cloak Field *(Medium · RMB · Exotic)*
- **Last Stats:** `6.5s` stealth cloak · `13.0s` CD · breaks on firing (`AMBUSH`)
- **Design Intent:** Signature Destroyer/Corvette stealth ambush tool — drops off sensors/targeting to line up a devastating rear-arc alpha strike.
- **Why Vaulted:** Utility/stealth mechanics add huge balance complexity while tuning base gunplay; better reintroduced once direct combat parity is rock-solid.
- **Re-Introduction Notes:** High-priority promotion for Destroyer identity (`prowHunterOnly` stealth hunter-killer).

### 17. `multi_arc_cannon` — Chain Arc *(Medium · Legacy Retired · Ion)*
- **Last Stats:** `28` dmg · `2.2s` CD · `560u` range · `0.12×` shd / `0.55×` hull
- **Why Retired:** Superseded by `siphon_tether` (Ion Beam) for cleaner continuous subsystem disabling.

---

## Vaulted Medium — MMB Secondary Capacitor Bank Weapons

### 18. `interceptor_pods` — Interceptor Pods *(Medium · MMB · Ordnance)*
- **Last Stats:** `14×4` homing pods · `25%` cap / `0.65s` cadence · `460→580 u/s` · `700u` range · `1.40×` slew · `46°` lock · `0.65×` shd / `1.35×` hull · `32` anti-ordnance · `25` base DPS
- **Design Intent:** Point-defense counter-missile launcher (like naval RAM / Iron Dome) that automatically splits 4 homing interceptors across incoming torpedoes, Pincer Cruise Missiles, and Bombers.
- **Why Vaulted:** Streamlining MMB to 2 core options (`Heavy Autocannon` vs `Plasma Battery`) first.
- **Playtest / Audit Notes (from 776-match MMB audit `v0.18.22`):**
  - Crushed Bombers (`96%` vs 3 Bombers, `50%` vs 4 Bombers on Frigate) and #1 vs 3 Fighters (`46%` on Corvette).
  - **Fix before promoting:** Slightly overtuned in Frigate 1v1 warship duels (`54%` vs Plasma Battery because homing pods never miss) — trim `shieldDamageMult: 0.65 → 0.45`, `damage: 14 → 12`, `hullDamageMult: 1.45`. Also lower the AI capacitor hoard reserve in `js/game/ai.js` (`74% → 38%`) which caused it to underperform vs Missile Storm Cruisers (`5%`). Consider renaming to **PD Missiles** or **Counter-Missiles** for instant player clarity.

### 19. `channeled_laser` — Cutting Laser *(Medium · MMB · Laser)*
- **Last Stats:** `40/s` beam · `32%/s` cap (`8%` ignite) · `700u` range · `0.70×` slew · `14°` cone · ramps `0.70×→1.70×` over `2.6s` & armor-pen `16→56` · `0.90×` shd / `1.15×` hull · `13` sustained DPS
- **Design Intent:** Surgical continuous anti-armor beam that slices incoming ordnance in its line and melts through capital armor when held smoothly on a big hull.
- **Why Vaulted:** Streamlining MMB to 2 core options (`Heavy Autocannon` vs `Plasma Battery`) first.
- **Playtest / Audit Notes (from 776-match MMB audit `v0.18.22`):**
  - Surprisingly **#1 Missile Storm slicer** (`60%` win rate, `85.7` PD kills/match!).
  - **Fix before promoting:** Severely underpowered in warship duels (`4%` vs Plasma on Frigate, `30%` on Cruiser) because its capacitor ran dry in `2.9s` while `beamRampUpSec` was `2.6s` (averaging only `13` sustained DPS vs Plasma's `24`). Raise `damagePerSec: 40 → 64`, cut `beamRampUpSec: 2.6 → 1.4s`, start `beamRampMin: 0.85`, and trim `secCapDrainPerSec: 32 → 26`.

### 20. `flak_cannon` — Flak Curtain *(Medium · Legacy Retired · Ordnance)*
- **Last Stats:** `42` dmg · `25%` cap · `0.78s` cadence · `680 u/s` · `118m` blast · `740u` range
- **Why Retired:** Duplicative of `Heavy Autocannon` + `Interceptor Pods` (and players wanting timed airburst flak shells still have `Airburst Howitzer` in the Vault).

---

## Vaulted Large — Cruiser LMB Primary Batteries

### 21. `heavy_lance` — Heavy Laser *(Large · LMB · Laser)*
- **Last Stats:** `188` converging beam · `0.58s` charge + `3.35s` CD · Instant · `3050u` range · `1.0×` shd / `1.0×` hull · `48` base DPS
- **Design Intent:** Instant hitscan converging capital laser broadside — trades raw burst vs `Heavy Railgun` for guaranteed hits at long range.
- **Why Vaulted:** `Photon Torpedo` + `Heavy Railgun` is the cleanest 2-weapon Cruiser LMB core pair.
- **Re-Introduction Notes:** Easy #1 promotion when expanding Cruiser LMB to 3 options.

### 22. `plasma_mortar` — Plasma Mortar *(Large · LMB · Plasma)*
- **Last Stats:** `64×2` barrage · `4.1s` CD · `1180 u/s` · `3300u` range · `1.30×` shields / `1.0×` hull · `31` base DPS
- **Design Intent:** Long-range twin capital shield-siege mortar barrage; arcs emerald plasma fire to suppress Cruiser shields.
- **Why Vaulted:** `Photon Torpedo` + `Heavy Railgun` covers the starter 2-weapon Cruiser LMB pair first.

---

## Vaulted Large — Cruiser RMB Capital Specials

### 23. `plasma_torpedo` — Plasma Torpedo *(Large · RMB · Plasma)*
- **Last Stats:** `520 + 90 burn` (decays with distance traveled) · `10.5s` CD · `375→390 u/s` homing · `2750u` range · `1.30×` shields / `1.0×` hull · `58` base DPS
- **Design Intent:** Classic Star Fleet Battles (SFB) Romulan/Gorn decaying homing solar plasma sun — terrifying up close, loses power if the defender turns and runs away or shoots it down with MMB.
- **Why Vaulted:** Starting Cruiser RMB with `Spinal Siege Beam` + `Missile Storm` (skill super-beam vs 360° Capital Pincer Cruise).
- **Re-Introduction Notes:** Iconic SFB flavor — top candidate for the very first Large RMB promotion!

### 24. `hellbore` — Hellbore *(Large · RMB · Exotic)*
- **Last Stats:** `285` enveloping dmg · `8.6s` CD · `1080 u/s` · `2900u` range · wraps around ship to hit weakest shield quadrant · `33` base DPS
- **Design Intent:** Classic SFB Hydran enveloping plasma-fusion shell that visually wraps around the target to strike its weakest shield facing, punishing ships trying to hide a damaged quadrant.
- **Why Vaulted:** Starting Cruiser RMB with `Spinal Siege Beam` + `Missile Storm`.
- **Re-Introduction Notes:** Already has custom enveloping wrap-around impact visuals; super clean promotion candidate.

### 25. `ppd_pulsar` — PPD Pulsar *(Large · RMB · Exotic)*
- **Last Stats:** `90×4` standoff pulse waves · `10.2s` CD · Instant lock · `3600u` range · `1.35×` shd / `0.75×` hull · `35` base DPS
- **Design Intent:** Classic SFB ISC Plasmatic Pulsar Device — locks on at extreme standoff range (`3600u`) and fires 4 rhythmic shock-pulse waves while keeping the target inside arc.
- **Why Vaulted:** Niche long-range standoff lock weapon; bring back after core Cruiser rhythm feels great.

### 26. `capital_ion` — Heavy Ion Array *(Large · RMB · Ion)*
- **Last Stats:** `85` dmg · `7.4s` CD · Instant · `2750u` range · `0.12×` shd / `0.55×` hull · heavy capital turret/engine disable
- **Design Intent:** Capital-scale shield-blocked Ion burst to knock out enemy Cruiser broadsides & engines once a quadrant drops.
- **Why Vaulted:** Medium `Ion Beam` already tests subsystem disabling in the core set; bring back for Cruiser specialization later.

### 27. `tractor_beam` — Tractor Beam *(Large · RMB · Exotic)*
- **Last Stats:** Hold beam · `8.5s` CD · `2450u` range · arrests enemy drift & drags targets into broadside range
- **Design Intent:** Capital control beam to stop kiters and hold agile Destroyers/Frigates inside Cruiser broadsides.
- **Why Vaulted:** Utility/positioning special; save until core Cruiser damage specials are tuned.

### 28–30. Legacy Retired Large Specials (`repulsor_cone`, `gravity_vortex`, `wild_weasel`)
- **`repulsor_cone` (Repulsor Wave):** Legacy capital force-push shockwave — removed because too many Large RMB options were positional push/pull tools.
- **`gravity_vortex` (Gravity Well):** Legacy gravity pull singularity — removed alongside Repulsor to reduce positional clutter.
- **`wild_weasel` (Wild Weasel):** Legacy holo-decoy shuttle — felt weak/underwhelming compared to active offensive specials.
