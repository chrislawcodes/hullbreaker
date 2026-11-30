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
   Facing is critical in every engagement. Ships project an active **Front Shield** arc when defending, while leaving **Side (Flank)** and **Rear (Stern)** hull arcs exposed to bonus directional damage. Winning means controlling angles, not trading damage nose-to-nose.

4. **Slower, Readable Pacing**  
   Deliberate, tactical combat—never twitchy bullet-hell chaos. Projectiles travel at readable speeds with clear silhouettes and trails so players can read incoming fire and react by angling their ship, raising shields, or burning boost.

5. **Unified Reactor Energy**  
   One shared **Energy** bar powers **Weapons**, **Front Shields**, and **Thruster Boost**. Every shot fired leaves less power to block a counter-salvo; holding shield too long starves your offense and escape thrust—creating constant, meaningful tactical tradeoffs.

6. **Modular Weapon Arsenal**  
   Weapons are strictly data-driven and modular so new weapons can be added cleanly in every single phase (e.g., Plasma, Rockets, Railguns, Beams, Flak, Torpedoes, Capital Lances) without rewriting core combat code.

---

## Phased Roadmap

### Phase 1 (Complete — Playable 1v1 Fighter Sandbox)
- Unbounded 2D world-space arena with a subtle multi-scale parallax grid and starfield.
- Real 2D world-space camera with smooth player follow, velocity look-ahead, and mouse-wheel zoom testing across wide scale ranges.
- Strictly force-based movement physics (`mass`, `force`, `acceleration`, `velocity`, angular inertia, impulse collisions).
- Data-driven Ship and Weapon registries (`SHIPS`, `WEAPONS`) decoupled from simulation logic.
- Directional combat: active `Q`-toggled Front Shield arc, normal Front hull, vulnerable Side (`1.35x`) and Rear (`1.75x`) hull arcs with clear visual feedback.
- Unified Reactor Energy bar shared across Weapons, Q-Shield (upkeep + impact absorption + overload lockout), and Boost (`Shift`).
- 2 starter weapons: **MK-I Plasma Cannon** (steady shield-pressuring bolts) and **MK-I Dumbfire Rockets** (slower high-impact warheads with exhaust trails & knockback).
- Tactical 1v1 Fighter AI capable of flanking, lead-aiming, energy budgeting, and reactive shield angling.
- Zero-dependency procedural Web Audio SFX (`js/engine/audio.js`), clean tactical HUD, and full Match / Restart loop.

### Phase 2 (Current — Weapon Arsenal Expansion & Pre-Round Loadouts)
- **4-Weapon Modular Fighter Arsenal** selectable via a **Pre-Round Loadout Picker** (2 simultaneous mounts per Fighter: **Primary `LMB / Space`** + **Secondary `RMB / F`**):
  - **MK-I Plasma Cannon:** Steady shield-pressuring energy bolts; also effective for shooting down incoming Swarm Missiles mid-flight.
  - **MK-I Salvo Rockets:** Heavy armored twin warheads with **two-stage propulsion**—slow cold-launch pod drop (`0.28s`) followed by fiery booster ignition accelerating hard with dense smoke trails and strong hull/flank knockback.
  - **MK-I Railgun:** High-velocity kinetic lance with a readable `0.38s` aiming sightline + capacitor charge whine, heavy recoil impulse, and strong shield-breaking punch.
  - **MK-I Swarm Missiles (Robotech-Style):** Rapid staggered volley of 4 swirling micro-missiles launching in a wide outward fan before corkscrewing toward the target with long smoke ribbons; fragile and **shootable mid-flight** by opposing gunfire.
- **Pre-Round Loadout & Matchup Picker:** Choose your Primary and Secondary weapons (plus Enemy AI preset or Random) before launching or between rounds.
- **Arsenal-Aware 1v1 AI:** Adapts tactics to any 2-weapon loadout, shoots down incoming Swarm Missiles with direct-fire weapons, and angles `Q`-Shield against telegraphed Railguns and Rockets.

### Phase 3 (Later — Corvettes/Frigates, Flak & Cooldown Abilities)
- **Ship Classes:** Corvettes & Frigates (`3x–8x` fighter scale, heavier mass and inertia, 3+ hardpoint layouts, matchup selector).
- **Point-Defense Arsenal:** Dedicated **Flak Cannon** proximity-airburst turrets suited to larger escort hulls.
- **Active Abilities:** 2–3 League-style cooldown abilities bound to `E` / `R` (e.g., Overcharge Capacitor, Directional Afterburn Dash, Point-Defense Pulse).
- **Class-Aware AI:** Spacing, turning-arc awareness, and ability timing tailored to heavier hulls.

### Phase 4 (Later — Cruisers/Destroyers & Progression)
- **Ship Classes:** Cruisers & Destroyers (`15x–30x` fighter scale, broadside arcs, heavy armor belts).
- **+3 Modular Weapons:** Heavy Beam (sustained thermal lance), Broadside Battery (multi-gun lateral volley), EMP Torpedo (slow reactor-draining ordnance).
- **Progression:** Between-round Ship and Pilot upgrades (hull plating, reactor output, thruster tuning, weapon loadouts).

### Phase 5 (Later — Colossal Dreadnoughts & Fleet Skirmishes)
- **Ship Classes:** Colossal Dreadnoughts (`~1,000x` fighter mass/area) constructed with **destructible turrets, shield generators, and engines (sub-systems)**.
- **Capital Weapons:** Capital Lances, Siege Torpedoes, and independent AI-tracked point-defense turrets.
- **Multi-Ship Skirmishes:** Wingmen, escort formations, and dynamic camera auto-framing for multi-scale battles.

### Phase 6 (Long-Term — Planetary Gravity & Celestial Arenas)
- **Celestial Bodies:** Massive-scale planets and moons occupying the unbounded world space.
- **Gravity Wells:** Newtonian gravitational forces (`F = G * m1 * m2 / r^2`) applied directly through the existing force accumulator to pull both ships and projectiles into orbital slingshots and curved fire arcs.

---

## Architectural Guardrails (Future-Proofing)

To ensure Phases 2–5 plug into Phase 1 cleanly without rewrites:

1. **Unbounded World Coordinates & Multi-Scale Camera**  
   Simulation positions live in unbounded floating-point world space. Camera zoom supports extreme zoom-out ranges (`0.08x` to `2.0x`), and the background parallax grid dynamically cross-fades across power-of-4 grid scales so movement feels grounded at both Fighter and Dreadnought/Planetary scales.

2. **Force-Accumulator Physics**  
   Entities never teleport or hard-set velocity for propulsion. Every thruster, boost surge, drag term, rocket motor, recoil kick, or future planetary gravity well calls `applyForce(fx, fy)` or `applyImpulse(ix, iy)`.

3. **Data-Driven Registries (`SHIPS` & `WEAPONS`)**  
   Ship definitions encapsulate `scale`, `radius`, `mass`, `hull`, `energy`, `thrustForce`, `boostForce`, `turnAccel`, `maxTurnRate`, `shieldArcHalfAngle`, `flankMultipliers`, `hardpoints`, and `subParts` (reserved for Phase 4). Weapon definitions encapsulate all ballistic, energy, burst, impulse, splash, and rendering properties.

4. **Directional Hit & Damage Pipeline**  
   All impacts route through a unified damage resolver that determines hit arc (`FRONT` / `SIDE` / `REAR`), checks active shield coverage and energy reserves, applies directional multipliers, emits combat telemetry events (for floating callouts, particles, and future sub-part routing), and applies physical knockback impulse.

5. **Zero-Dependency Procedural Audio (`js/engine/audio.js`)**  
   All combat SFX (weapons, Q-Shield engage/block/overload, directional Front/Flank/Rear hull impacts, thruster/boost hum, and ship explosions) are synthesized via Web Audio API with a DynamicsCompressor, spatial panning/attenuation, and scale-aware pitch shifting so heavier ship classes automatically sound deeper across Phases 2–4.
