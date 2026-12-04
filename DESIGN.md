# HULLBREAKER — Game Design Document

**Genre:** 2D Tactical Arcade Warship Combat  
**Tech Stack:** Plain HTML5, Vanilla CSS, and Vanilla JavaScript (HTML5 Canvas) — zero external libraries or build dependencies.

---

## Core Design Pillars

1. **1v1 Foundation -> Massive Scale**  
   Start with a tight, readable 1v1 Fighter duel, but architect the coordinate space, physics, entities, and camera to scale seamlessly up to colossal Dreadnoughts (up to ~1,000x the mass/area of a fighter) with destructible sub-parts, and eventually massive planets and moons.

2. **Real Momentum**  
   Ships have weight, drift when turning, and require committing to maneuvers. Movement is strictly force-based (`F = m * a`), ensuring larger ship classes naturally feel far heavier, slower to accelerate, and harder to turn than agile fighters.

3. **Angles Matter**  
   Facing is critical in every engagement. Ships project an active **Front Shield** arc when defending (`Q`), and Fighters fire strictly along fixed forward hardpoints. Getting outside an enemy's shield arc bypasses their barrier completely (turning `RESISTED` shots into full `1.5x` Anti-Hull damage) while keeping you out of their firing line. Winning means controlling angles, not trading damage nose-to-nose.

4. **Slower, Readable Pacing**  
   Deliberate, tactical combat—never twitchy bullet-hell chaos. Projectiles travel at readable speeds with clear silhouettes and trails so players can read incoming fire and react by angling their ship, raising shields, or burning boost.

5. **Unified Reactor Energy**  
   One shared **Energy** bar powers **Weapons**, **Front Shields**, and **Thruster Boost**. Every shot fired leaves less power to block a counter-salvo; holding shield too long starves your offense and escape thrust—creating constant, meaningful tactical tradeoffs.

6. **Modular Weapon Arsenal**  
   Weapons are strictly data-driven and modular so new weapons can be added cleanly in every single phase (e.g., Plasma, Rockets, Autocannons, Lasers, Arc Lightning, Cones, Mines, Railguns, Flak, Torpedoes, Capital Lances) without rewriting core combat code.

---

## Phased Roadmap

### Phase 1 (Complete — Playable 1v1 Fighter Sandbox)
- Unbounded 2D world-space arena with a subtle multi-scale parallax grid and starfield.
- Real 2D world-space camera with smooth player follow, velocity look-ahead, and mouse-wheel zoom testing across wide scale ranges.
- Strictly force-based movement physics (`mass`, `force`, `acceleration`, `velocity`, angular inertia, impulse collisions).
- Data-driven Ship and Weapon registries (`SHIPS`, `WEAPONS`) decoupled from simulation logic.
- Active `Q`-toggled Front Shield arc with impact ripples, shield energy absorption, and overload lockout.
- Unified Reactor Energy bar shared across Weapons, Q-Shield, and Boost (`Shift`).
- Starter weapons, Tactical 1v1 Fighter AI, Zero-dependency procedural Web Audio SFX (`js/engine/audio.js`), clean tactical HUD, and full Match / Restart loop.

### Phase 2A (Complete — Pre-Round Loadouts & Dual-Trigger Combat)
- **Pre-Round Loadout & Matchup Picker:** Choose your 2 simultaneous Fighter mounts (**Primary `LMB / Space`** + **Secondary `RMB / F`**) plus Enemy AI preset or Random before launching or between rounds.
- **Core Starter Arsenal Implemented:** MK-I Plasma Cannon, Two-Stage MK-I Salvo Rockets (cold-launch pod drop -> booster ignition), 4x Robotech-style Swirling MK-I Swarm Missiles (shootable mid-flight), and MK-I Railgun (now promoted to `medium` mount for Phase 3+ long-range hulls).
- **Arsenal-Aware 1v1 AI:** Adapts tactics to any 2-weapon loadout, shoots down incoming Swarm Missiles with direct-fire weapons, and angles `Q`-Shield reactively.

### Phase 2B (Current — Strict Shields vs. Hull Law, 10-Weapon Close-In Fighter Roster & Ship Subsystems)
- **Combat Lore & Strict `1.5x / 0.75x` Rule (No Flank/Rear Multipliers):**
  - **Front Shields (`Q`) = Projected Electromagnetic / Repulsor Fields:** Deflect raw physical mass cleanly (**Kinetic & Explosive** deal `0.75x` to Shields — `RESISTED`), but destabilize and dump reactor power against **Energy** (`1.5x` to Shields).
  - **Ship Hulls = Dense Composite / Ablative Armor Plating:** Dissipate Energy cleanly (**Energy** deals `0.75x` to Hull), but shatter and spall against raw physical mass and warheads (**Kinetic & Explosive** deal `1.5x` to Hull). No arbitrary Flank/Rear multipliers—angles matter purely through **Front Shield arcs** and **weapon firing arcs** (scaling cleanly to broadside Cruisers and Dreadnought sub-parts).
  - **Visual Language:** Cool tones (Cyan / Electric Blue / Violet) = Energy (Anti-Shield); Warm tones (Amber / Orange / White-Hot Steel) = Kinetic & Explosive (Anti-Hull).
- **Tier 1 Fighter Identity:** Agile **close-to-mid-range dogfighters** using **fixed forward hardpoints only** (Turrets, long-range Railguns, Flak screens, and Ion/EMP disruptors unlock on heavier Phase 3–4 hulls).
- **Complete 10-Weapon Tier 1 Fighter Roster (`5 Energy` / `5 Kinetic-Explosive`, `mountSize: 'small'`):**
  - **Energy — Anti-Shield (`1.5x` Shield / `0.75x` Hull):**
    1. **Pulse Bolt** *(Built — MK-I Plasma Cannon)* — Deliberate mid-range energy bolts & missile intercept.
    2. **Repulsor Cone** *(Built — MK-I Repulsor Wave)* — Wide close-range shockwave; strips shields up close, **shoves ships off-angle**, and wipes incoming missiles/mines in the cone.
    3. **Channeled Laser** *(Built — MK-I Focus Laser)* — Mid-close continuous tracking beam while held (`460m` range); melts shields rapidly while steadily draining reactor.
    4. **Heavy Energy Orb** *(Built — MK-I Plasma Orb)* — Slow, large drifting plasma sphere; blocks lanes and forces shielded opponents to boost or expose an unshielded side.
    5. **Arc Lightning** *(Built — MK-I Arc Emitter)* — Short-range (`320m`) jagged lightning fork that auto-snaps inside a forgiving `±32°` forward cone and **chains** across nearby Swarm Missiles and Mines.
  - **Kinetic & Explosive — Anti-Hull (`0.75x` Shield / `1.5x` Hull):**
    6. **Rapid Ballistic Stream** *(Built — MK-I Autocannon)* — Mid-close high-ROF kinetic stream; shreds exposed hull and sweeps incoming missiles/mines with sustained fire.
    7. **Shrapnel Cone Burst** *(Built — MK-I Shrapnel Cone)* — Close-range kinetic cone; brutal point-blank finisher & instant snap anti-missile clear.
    8. **Two-Stage Heavy Rockets** *(Built — MK-I Salvo Rockets)* — Cold-drop (`0.28s`) -> fiery booster ignition; armored direct-fire hull-breaker.
    9. **Swirling Micro-Swarm** *(Built — MK-I Swarm Missiles)* — 4x Robotech micro-missiles fanning wide to **wrap around Front Shields** into bare hull; shootable mid-flight.
    10. **Drift Mines** *(Built — MK-I Drift Mines)* — Floating proximity traps capped at **3 active** per ship (oldest replaces on overflow, brief arming delay, shootable); punishes pursuers and seals drift lanes.
- **Layer 1 Ship Subsystems (Plain-English Sidegrades, No Shield Overload Lockout):**
  - **Reactor:** `Balanced` · `High Capacity` (`+35%` energy, `-20%` recharge) · `Fast Recharge` (`+30%` recharge, `-20%` energy)
  - **Engine:** `Balanced` · `Agile` (`+25%` turn & tighter drift, `-15%` boost speed) · `High Speed` (`+35%` boost & top speed, `-18%` turn, higher boost cost)
  - **Shield:** `Focused` (`120°` / `±60°`, `-25%` hit drain) · `Standard` (`180°` / `±90°` full front half) · `Wide Arc` (`240°` / `±120°`, `+25%` hit drain). When a hit empties energy to `0`, `Q`-Shield simply drops cleanly (no overload lockout timer) and can re-engage as soon as energy regens past minimum.
  - **Armor:** `Standard` · `Heavy` (`+30%` hull, `+25%` mass) · `Light` (`-20%` mass, `-22%` hull)
- **Space Glide Momentum:** Low coasting drag (`~0.24`) paired with a soft cruise-speed governor so ships carry real forward momentum when stepping off throttle (`W`), letting pilots cut engines and spin mid-drift while keeping combat readable.

### Phase 3 (Current — 3x Corvette, Starsector Blueprint & Turrets, Asteroids, Convoy Escort Mission, 10 Medium Weapons & 6x Frigate)
- **Focused Scope:** No `E`/`R` cooldown abilities or Fitting Point (`OP`) math yet—Phase 3 delivers multi-mount warship scale, turrets, blueprint fitting, asteroid cover, Convoy Escort missions alongside Dogfight/Skirmish, the complete 10-weapon Medium arsenal, and the `6x` Frigate!
- **2x-Per-Tier Warship Scale Ladder:**
  - **Fighter (`1x`, mass `100`):** 2 Fixed `Small` Hardpoints (`▲`)
  - **Corvette (`3x`, mass `~480`):** 6 Mounts — 2 Fixed `Medium` Bow Hardpoints (`▲`) + 2 `Small` Wing Turrets (`●`) + 2 `Small` Back Turrets (`●`)
  - **Frigate (`6x`, mass `~1,800`):** 8–9 Mounts — **First Rotating `Medium` Turrets (`●`) & Broadside Arcs** (2 Dorsal/Fore Medium Turrets + 2 Medium Broadside Turrets + 4–5 Small PD Turrets)
  - **Destroyer (`12x`, Phase 4):** Unlocks `Large` Tier-3 Weapons
  - **Cruiser (`24x`, Phase 4):** `Large` Rotating Turrets & Heavy Broadsides
  - **Dreadnought (`48x`, mass `~100,000+`, Phase 5):** Destructible Sub-Parts (Turrets, Engines, Shield Generators, Fighter Bays)
- **Starsector-Style Turret Controls:**
  - `WASD` steers hull, `Q` Front Shield, `Shift` Boost.
  - Fixed Hardpoints (`▲`) fire straight along hull facing; **`LMB`/`RMB` Turrets (`●`)** smoothly slew toward **Mouse Cursor** within their firing arc at real turn speed (`rad/s`).
  - **`AUTO` Turrets:** Predictably fire at any enemy in arc & range (PD prioritizes incoming Swarm Missiles & Drift Mines first), stopping automatically below a **player-configurable Reactor Safety Floor** (default **`25%`**, selectable `0% / 25% / 50%`, plus `T` manual `AUTO` toggle).
- **Interactive Top-Down Blueprint Refit UI:** Live vector ship diagram showing directional **Triangles (`▲`)** for fixed hardpoints and **Circles (`●`) + illuminated firing-arc wedges** for turrets, with `MIRROR PAIRS` toggle, `LMB`/`RMB`/`AUTO` assignment, and ready-to-fly presets.
- **Asteroid Field Terrain (Size-Tiered + 1 Clean Split):**
  - Toggleable `ASTEROID FIELD` / `OPEN SPACE` for Skirmish, always active on Convoy routes.
  - **Giant Monoliths (`140–240m` radius):** Indestructible bedrock anchors that permanently block shots, beams, tethers, and Swarm Missiles.
  - **Corvette-Sized Fractured Rocks (`60–105m` radius):** Show visible cracks under fire (`1.5x` Kinetic/Explosive, `0.75x` Energy) and **split cleanly once into 2 smaller drifting chunks (`35–48m`)** pushed apart to open new lanes (child chunks shatter cleanly into debris + dust without infinite pebble clutter).
- **Game Modes (Dogfight Always Preserved + Real Objective Mission):**
  - **DOGFIGHT / SKIRMISH:** `1v1 Fighter` · `1v1 Corvette` · `1v3 Squadron` (Corvette vs. 3 Fighters) · `3v1 Raid` (Fighter + 2 AI Wingmen vs. Corvette) · `1v1 Frigate` · `Frigate vs. Squadron`.
  - **CONVOY ESCORT MISSION:** **3 smaller Freighters** travel in formation through an asteroid-studded corridor toward a friendly **Starbase** (glowing safety ring + base defense turrets). Playable from **BOTH sides (`ESCORT` defending vs. `RAID` attacking)** with a **`10m` Full / `3m` Quick** route timer toggle; each Freighter destroyed scores 1 point for Raiders (`0/3` to `3/3`), with a top Convoy Progress Bar and Sector Radar!
- **Complete 10-Weapon Tier 2 Medium Warship Roster (`5 Energy` / `5 Kinetic-Explosive`, `mountSize: 'medium'`, Exact Size Only, strict `1.5x / 0.75x`):**
  - **5 Medium Energy — Anti-Shield (`1.5x` Shield / `0.75x` Hull):**
    1. **Particle Lance** — Brief prism charge -> instant `1,400m` blinding flash beam that shatters shields.
    2. **Gravity Vortex Launcher** — Swirling violet micro-well (`~145m` pull radius) that physically pulls nearby Fighters, Missiles, and Mines inward (`applyForce`) while burning shields.
    3. **Multi-Arc Chain Cannon** — Mid-range (`480m`) heavy lightning jumping across multiple Fighters & missiles at once.
    4. **Heavy Plasma Mortar** — Big unstable energy shell erupting into a `75m` shield-shock splash wave.
    5. **Guarded Siphon Tether** — Curved energy ribbon (`440m` breakable leash) that leeches reactor energy back to your ship **only while hitting an active shield AND only while your own `Q`-Shield is lowered**.
  - **5 Medium Kinetic & Explosive — Anti-Hull (`0.75x` Shield / `1.5x` Hull):**
    6. **MK-I Railgun** — `0.38s` aiming sightline telegraph -> `1,580m` hypervelocity kinetic lance, heavy recoil.
    7. **Flak Cannon** — Proximity-airburst shell detonating into a wide shrapnel cloud vs. Fighters, Swarms & Mines.
    8. **Heavy Rotary Cannon** — Spools up (`0.6s`) into a blistering mid-range shell storm with **real ballistic spread**.
    9. **Heavy Siege Torpedo** — Giant slow armored warhead with huge blast; takes sustained fire or Flak to shoot down.
    10. **MLRS Rocket Barrage** — Rapid ripple salvo of 6 unguided warheads carpeting a corridor in smoke & explosions.

### Phase 4 (Later — Destroyers `12x`, Cruisers `24x`, Large Weapons, Typed Slots, OP Budget, Abilities & Progression)
- **Ship Classes:** Destroyers (`12x` scale) & Cruisers (`24x` scale), unlocking **`Large` Tier-3 Weapons**, Starsector typed mount slots, and shared Fitting Point `OP` budget.
- **Active Abilities:** 2–3 League-style cooldown abilities bound to `E` / `R` (e.g., Overcharge Capacitor, Directional Afterburn Dash, Point-Defense Pulse).
- **Progression:** Between-round Ship and Pilot upgrades (hull plating, reactor output, thruster tuning, weapon loadouts).

### Phase 5 (Later — Colossal Dreadnoughts `48x` & Fleet Skirmishes)
- **Ship Classes:** Colossal Dreadnoughts (`48x` linear / `~1,000x` fighter mass) constructed with **destructible turrets, shield generators, engines, and fighter launch bays (sub-systems)**.
- **Capital Weapons:** Capital Lances, Siege Torpedoes, and independent AI-tracked point-defense turrets.
- **Multi-Ship Skirmishes:** Wingmen, escort formations, and dynamic camera auto-framing for multi-scale battles.

### Phase 6 Preview (Implemented — True-to-Scale Planet & Real Newtonian Gravity Wells: `PLANETARY ORBIT` Arena)
- **3-Tab Command Deck & Flexible Force Builder:** `1. MISSION` (`YOUR FORCE` ship class + `0/1/2` wingmen vs `ENEMY FORCE` ship class + count + loadout, 4 Quick Presets, and Launch-only CTA), `2. WEAPONS` (live blueprints for Fighter/Corvette/Frigate), and `3. SUBSYSTEMS` (live schematic & 6 visual stat bars).
- **True-to-Scale Celestial Planet (`js/game/planet.js`):** Colossal **`3,200m`-radius** planet (`AURELIA-IV`, `~145x` Fighter / `~57x` Corvette / `~30x` Frigate radius) with a **`280m` glowing upper atmosphere re-entry layer** (`atmosphereRadius: 3480m`), `9,600m` outer gravity-well ring, deterministic procedural continents/craters/drifting clouds, dramatic NW sunlit cyan-ochre limb transitioning into a midnight-indigo terminator shadow with warm nightside city-light flecks, and extreme camera zoom-out down to **`0.025x`**.
- **Real Newtonian Gravity Wells (`F = G * M * m / r²`, `μ = 4.6e8`):**
  - Applied natively through `PhysicsBody.integrate(dt, gravitySources)` on all ships (`g ≈ 26.7 u/s²` at `950m` low orbit so Fighters coasting tangentially at `~333 u/s` achieve true free-fall circular orbits while `3x` Corvettes and `6x` Frigates retain `4x–5.6x` thrust-to-weight to climb freely out of the well).
  - **Curved Projectile Arcs:** Ballistic rockets, plasma bolts, orbs, mortars, flak, autocannons, torpedoes, MLRS, and drift mines curve visibly around the planetary horizon (`1.85x` gravity factor; `0.55x` subtle bend on hypervelocity Railguns; `1.2x` on Swarm Missiles), nose-following their ballistic arc and burning up cleanly on surface impact.
  - **Planetary Horizon Occlusion:** `Planet.raycastPlanet` clips Focus Laser, Particle Lance, Siphon Tether, Arc Lightning, Railgun sightlines, and AI line-of-sight cleanly against the curved planetary horizon.
  - **Atmosphere Re-Entry & Surface Bounce:** Below `280m` altitude, ships experience atmospheric drag, fiery orange-white bow plasma shock arcs & re-entry streaks, procedural atmospheric hiss/rumble SFX, and a pulsing **`LOW ALTITUDE · ATMOSPHERE`** HUD alert; surface impacts bounce ships safely back out with scaled re-entry hull damage (`24–58 dmg`, `0.45s` cooldown).
  - **Orbital Arenas in Both Modes:** Toggleable **`PLANETARY ORBIT`** in Dogfight/Skirmish (Low Orbit start with gentle `90 u/s` tangential drift + curated Orbital Asteroid Ring) AND Convoy Escort (`ASTEROID BELT` | `PLANETARY ORBIT`, guiding the 3 Freighters along a curved `~1,050m` orbital slingshot arc toward an Orbital Starbase) with Orbital Safety AI and curved planetary horizon plotting on the Sector Radar.

---

## Architectural Guardrails (Future-Proofing)

To ensure Phases 2–6 plug into Phase 1 cleanly without rewrites:

1. **Unbounded World Coordinates & Multi-Scale Camera**  
   Simulation positions live in unbounded floating-point world space. Camera zoom supports extreme zoom-out ranges (`0.025x` to `2.0x`), and the background parallax grid dynamically cross-fades across power-of-4 grid scales (`160`, `640`, `2560`, `10240`, `40960`) so movement feels grounded from Fighter dogfights all the way to full `6,400m` Planetary scale.

2. **Force-Accumulator Physics**  
   Entities never teleport or hard-set velocity for propulsion. Every thruster, boost surge, drag term, rocket motor, recoil kick, or future planetary gravity well calls `applyForce(fx, fy)` or `applyImpulse(ix, iy)`.

3. **Data-Driven Registries (`SHIPS` & `WEAPONS`)**  
   Ship definitions encapsulate `scale`, `radius`, `mass`, `hull`, `energy`, `thrustForce`, `boostForce`, `turnAccel`, `maxTurnRate`, `frontArcHalfAngle`, `hardpoints` (upgrading cleanly to `mounts` for Phase 3 turrets), and `subParts` (reserved for Phase 5). Weapon definitions encapsulate all ballistic, energy, burst, impulse, splash, and rendering properties.

4. **Shield Arc & Strict `1.5x / 0.75x` Damage Pipeline**  
   All impacts route through a unified damage resolver that checks whether the hit lands inside the active Front Shield arc (`FRONT` vs. `EXPOSED`), applies strict `1.5x / 0.75x` Shield vs. Hull multipliers, emits combat telemetry events (for floating callouts, particles, and future sub-part routing), and applies physical knockback impulse.

5. **Zero-Dependency Procedural Audio (`js/engine/audio.js`)**  
   All combat SFX (weapons, Q-Shield engage/block/overload, directional Front/Flank/Rear hull impacts, thruster/boost hum, and ship explosions) are synthesized via Web Audio API with a DynamicsCompressor, spatial panning/attenuation, and scale-aware pitch shifting so heavier ship classes automatically sound deeper across Phases 2–4.
