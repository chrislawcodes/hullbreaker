# BITTER ORBIT — Radar, Sensors & Line-of-Sight Specification

> **Status:** Permanent Owner-Approved Design Specification (established `2026-12-31`).
> **Authority:** Core design rules in this document are permanent rulings from the project owner. Tuning numbers belong in `js/data/` (single source of truth) and may be playtest-adjusted without altering the underlying laws.

---

## 1. Core Philosophy

1. **Unified Everywhere:** The exact same radar, Signal Points, visual Line-of-Sight (LOS), and Cloak rules govern **Skirmish, Playtest, and Campaign**. No mode-specific detection shortcuts.
2. **Real Scouting & Ambushes:** Ships that actively power down, cut speed, drop shields, and use asteroid cover must be **genuinely hard to find** and require scouting or flanking to uncover.
3. **Separate Eyes from Radar:**
   - **Visual Sight (Main Canvas)** is governed by **terrain LOS from your ship**, **Optical Sight Range**, and **Cloak Field**.
   - **Radar Visibility (Scope, Target Lock, Lead Pip, Offscreen Arrows, Enemy SSD, AI Radar)** is governed by **Signal Points vs. Distance** (shared via Allied Datalink).
   - Players must **not** be able to zoom the camera out to visually cheat-spot undetected distant ships.
4. **Clean, Readable Scope:** **No ordnance on radar** (no cannon shots, missiles, torpedoes, or mines).
5. **Uniform Asteroid Cover:** **All asteroids are treated identically** for radar visibility — no per-tier or per-size radar-blocking differences.
6. **No Extra Shield State:** Warship `[Q]` keeps its 3 postures (`BALANCED` / `HI SHIELDS` / `HI ENGINES`). **`HI ENGINES` drops shields** completely (zero shield protection and `+0` shield signal points).

---

## 2. Layer 1 — Visual Sight (What Renders on the Main Screen)

Visual sight determines whether a hostile ship's live hull, facing, shields, and damage states render on the main viewport.

### Visibility Conditions
A hostile ship is **visually visible** to the player if and only if **all** of the following hold:
1. **Not Cloaked:** Target is not unrevealed-cloaked (`!target.isCloakedFrom(player.team)`).
2. **Unobstructed Player Terrain LOS:** No **planet** or **asteroid** intersects the sightline between the **player's ship** and the target. *(Visual LOS is strictly the player's own ship — not shared from allies.)*
3. **Within Optical Sight Range OR Tracked on Radar:**
   - Target is within **Optical Sight Range** (scaled by target hull size so capitals can be spotted by eye farther than tiny fighters, while blocking zoom-out exploits):
     - Fighter `~900 m` · Bomber `~1,100 m` · Corvette `~1,800 m` · Destroyer/Frigate `~2,800 m` · Cruiser `~4,000 m`
   - **OR** the target is currently **`TRACKED`** on radar (and passes conditions 1 & 2).

### Anti-Zoom-Out Rule
- Zooming out with the mouse wheel shows the wider battlefield, terrain, planets, allies, and radar markers — it **never** reveals hostile hulls that fail the Visual Sight conditions above.

### Zero VFX Leakage
- Ships that are **not visually visible** to the player (occluded by terrain, outside visual sight, or unrevealed-cloaked) must **not** leak their position through world-space particles or glows.
- Suppress visible rendering/spawning of **sparking damaged turrets/components, hull-tear embers, engine smoke, and thruster plumes** whenever the emitting ship is hidden from player visual sight.

### In-World Radar Markers Behind Cover
- When a hostile is **visually hidden behind terrain** (cannot see its hull) **but** detected on radar:
  - **`FAINT` contact:** Draw a subtle translucent pulsing **`?` marker** over its approximate radar position on the main viewport (no hull class, facing, or shield info).
  - **`TRACKED` contact:** Draw a subtle translucent **radar diamond marker** over its position behind the cover so the player can read which rock the contact is behind without squinting at the corner scope (still no live hull/facing/shield arcs).

---

## 3. Layer 2 — Radar Visibility (Signal Points & Two-Tier Detection)

### Allied Datalink
- Radar detection is evaluated across **all living ships on a team** (shared allied datalink). If *any* friendly ship detects a hostile at `FAINT` or `TRACKED`, it appears on the team's radar.
- **Always `TRACKED` (Structural / Objective Overrides):** Friendly ships, Orbital Bases, Capture Targets, Siege Bastions, Gate Demolishers, and Flight Aptitude Test targets.

### The Signal Points Formula
Every living ship computes a live **Signal Score** (smoothly damped up on spikes, cooling smoothly when powering down). Each point maps to **`100 m`** of full-track radar range:

$$\text{Net Signal} = \max\big(0,\; \text{Hull} + \text{Velocity} + \text{Thrust} + \text{Shields} + \text{Weapons} - \text{Asteroid Cover}\big)$$

$$\text{Full-Track Range (m)} = \text{Net Signal} \times 100 \qquad\qquad \text{Faint Range (m)} = \text{Full-Track Range} \times 1.6$$

*(All baseline tables live in `js/data/` as the single source of truth.)*

#### Signal Point Contributors (Baseline Tuning)

| Factor | Rule | Baseline Points |
|---|---|---|
| **Hull Base** | Cold, parked, bare-hull cross-section (Stealth Destroyer quieter than Frigate) | Fighter **`6`** · Bomber **`8`** · Corvette **`12`** · **Destroyer `15`** · Freighter **`20`** · Frigate **`24`** · Cruiser **`40`** |
| **Velocity (Doppler)** | Moving fast generates Doppler return even with engines off; `0 m/s` parked = `+0` | Scales smoothly with speed: `~+10–15` at cruise speed, `~+16–22` at boost speed |
| **Thrust & Afterburners** | Scaled by hull size; decays over `~2.0s` after cutting burn | Drifting **`+0`** · Normal Thrust/Strafe **`+0.8× Hull`** · Afterburner (`Shift`) **`2.5×` Thrust** |
| **Shields (`[Q]`)** | Warship shield EM emission; Fighters/Bombers have no shields (`+0`) | **`HI ENGINES` (shields dropped) `+0`** · `BALANCED` **`+0.5× Hull`** · `HI SHIELDS` **`+0.9× Hull`** |
| **Weapon Fire** | Per-weapon signature; decays over `~2.5s` after firing/channeling | Light Kinetics & Mines **`+12–15`** · Standard Energy / Rockets / Flak **`+25–30`** · Heavy Line / Rails / Beams / Torpedoes **`+45–55`** · Capital Siege / Superweapons **`+80–100`** |
| **Asteroid Cover** | **All asteroids treated identically:** if *any* asteroid blocks the observer–target sightline, subtract a single flat cover value | Uniform **`-35 pts`** (`-3.5 km`) for any asteroid-occluded sightline |
| **Planet Cover** | Planetary horizon cuts radar sightline completely | **Hard Block** (cannot detect across a planet) |

> **Why Uniform Asteroid Cover (`-35 pts`) Works:**
> - A parked, cold Fighter (`6`), Bomber (`8`), Corvette (`12`), Stealth Destroyer (`15`), or Frigate (`24`) with shields dropped (`HI ENGINES`) behind **any** asteroid drops to **`0 pts` (100% DARK)** — enabling true belt ambushes that require scouting or flanking.
> - A hot warship actively thrusting, running `BALANCED`/`HI SHIELDS`, or firing heavy weapons behind an asteroid still exceeds `35 pts`, bleeding a **`FAINT ?`** or **`TRACKED`** radar return around the rock while staying visually hidden behind it.

### Two-Tier Radar Thresholds

| State | Condition | Radar Scope & HUD Behavior |
|---|---|---|
| **`DARK`** | `distance > Faint Range`, OR `Net Signal ≤ 0`, OR Planet-blocked, OR unrevealed Cloak | Hidden on radar. Dropping from `TRACKED` → `DARK` breaks target lock and leaves a **4.0-second fading orange last-known ring** (on radar and in-world). |
| **`FAINT`** *("Something's out there")* | `Full-Track Range < distance ≤ Faint Range` (`1.6×`) | Uniform pulsing hollow **`?` blip** with slight positional fuzz. **Does not reveal hull class, exact position, `Tab` lock, lead pip, or Enemy SSD.** Triggers subtle sensor contact audio hint. |
| **`TRACKED`** *(Full Lock)* | `distance ≤ Full-Track Range` (or unobstructed close visual contact `≤ 500 m` hull-to-hull) | Crisp **class-sized blip**, exact position, brief acquisition ping ripple on first lock, `Tab`/click target lock, lead pip, offscreen directional bracket, and Enemy SSD card. |

### Cloak Field Override
- Engaging Cloak Field drops shields (`+0` shield points) and sets hostile radar state directly to **`DARK`** at the sensor layer (zero leakage into radar zoom, contact counts, or offscreen arrows).
- Cloaking immediately drops enemy target lock and leaves a **4.0-second fading last-known ring** at the position where the ship cloaked.
- Allied cloaked ships remain plotted to friendlies as violet dots.
- Proximity reveal (`≤ max(220 m, shipRadius + otherRadius + 70 m)`), ECM, damage, or firing immediately exposes the ship back to normal detection.

---

## 4. Layer 3 — Warship `[Q]` Power Shift Integration

- Warships keep their 3-state `[Q]` cycle — **no 4th state**:
  1. **`BALANCED`:** Normal shields active (`+0.5× Hull` shield signal).
  2. **`HI SHIELDS`:** Boosted shield regen (`+0.9× Hull` shield signal — loud EM signature).
  3. **`HI ENGINES`:** **Shields dropped** (zero shield protection while in `HI ENGINES`, `+0` shield signal — enables true cold/silent running on warships at the tactical risk of bare-hull exposure).

---

## 5. Layer 4 — Radar Scope & HUD Rules

1. **Always Visible in Combat:** Show `#sector-radar-panel` in all combat modes (Skirmish, Playtest, Campaign) — do not hide it in open-space skirmishes.
2. **No Ordnance:** Never plot projectiles, missiles, torpedoes, or mines on the radar scope.
3. **Honest, Stable Scope Scale:**
   - Do **not** couple `radarRange` to `player.sensorDetectRange` (boosting or firing must never zoom the player's own radar out).
   - Size `radarRange` from combat context + farthest **detected** (`TRACKED` or `FAINT`) non-base contact (e.g. `3.5 km` floor, capped at `13.5–14 km`, smoothly damped or discrete clean steps).
   - Display the live radar scope range (e.g. `4.0km`) on the radar HUD instead of a static hardcoded value.
4. **Zero Fog / Cloak Leakage in HUD Labels:**
   - The radar contact counter (`#radar-contacts-label`) counts **detected** hostiles only (tracked + faint contacts), never total living enemies in `world.ships`.
5. **What Appears on the Scope:**
   - Player directional arrow (center)
   - Allied ships (cyan; violet if cloaked)
   - Detected hostiles: `TRACKED` (red class-sized dots + acquisition ripple) and `FAINT` (uniform pulsing `?` / hollow ring)
   - 4.0-second fading orange last-known rings when tracked contacts go dark or cloak
   - Planets & asteroids (subtle muted outlines so players can read cover lanes and shadow corridors)
   - Convoy route dashed line & rim-clamped primary objectives (Starbase, Freighters, Siege Bastion, Capture Relay, Union Platform)

---

## 6. Worked Rules of Thumb (Quick Reference)

- **Parked cold Fighter (`6` hull, `0 m/s`) in open space:** `DARK` beyond `960 m` · `FAINT ?` at `600–960 m` · `TRACKED` at `≤ 600 m`.
- **Parked cold Fighter, Corvette, Destroyer, or Frigate (`HI ENGINES`, `0 m/s`) behind any asteroid (`-35`):** `0 pts` → **100% `DARK` on radar and visually hidden** until an enemy scouts around the rock.
- **Same ship keeping `BALANCED` shields up (`+12` on Frigate) and moving (`+10` vel + `+19` thrust) behind an asteroid:** `24 + 12 + 10 + 19 - 35 = 30 pts` → visually hidden behind the rock, **but** bleeds `TRACKED` at `3.0 km` (`FAINT ?` at `4.8 km`) — showing an in-world radar marker behind the rock.
- **Firing heavy weapons or afterburners in the open:** Spikes to `60–180+ pts` (`6–14+ km`), immediately revealing shooters across the combat lane.
- **Sprinting fast between rocks even with engines cut:** Velocity Doppler (`+10–22 pts`) triggers a brief `FAINT ?` flash across open gaps; creeping slowly keeps you quiet.

---

## 7. Implementation Reference Map (For Future Engineering Pass)

When implementing this spec into the engine, keep all tuning constants centralized and update these modules cleanly:
- **Tuning Registry:** `js/data/ships.js` (per-class hull signal base, optical sight ranges) & `js/data/weapons.js` (per-weapon fire signal points) & shared sensor constants.
- **Ship Signature & `[Q]` `HI ENGINES` Shield Drop:** `js/game/ship.js` (`_updateSensorSignature`, `getShieldModeConfig`, `_updateQuadShieldPool`, VFX suppression in `_updateDamageAndThrusterVfx` & thruster plumes).
- **Sensor & LOS Resolution:** `js/modes/game_campaign_events.js` (`_updateSensorDetection`, uniform asteroid sightline check, two-tier `radarState: 'dark' | 'faint' | 'tracked'`, player visual LOS `visualAlpha`, unified Cloak blackout) & `js/ai/fleet_director.js` / `js/ai/sensors.js` (AI parity with two-tier/cloaked states).
- **Main Canvas & Radar Rendering:** `js/game/renderer.js` (visual sight rendering, in-world radar markers behind cover, VFX filtering) & `js/render/render_tactical.js` (`renderSectorRadar` stable range, faint `?` blips, asteroid outlines, cloak exclusion).
- **HUD & Balance:** `js/game/hud.js` (always-on combat radar, live range label) & `js/ui/hud_sfb_rail.js` (detected-only contact count); run `npm run balance` after `HI ENGINES` shield-drop changes to verify warship AI & parity!
