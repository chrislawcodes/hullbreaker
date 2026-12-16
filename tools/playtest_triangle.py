#!/usr/bin/env python3
"""
BITTER ORBIT — 9 / 18 / 27-Point Ship-Tier Triangle Parity Playtest (192 Matches)

Verifies fleet-point parity and ~2-minute battle pacing across:
  1. Cruiser 1v1 (27pt vs 27pt)
  2. 1 Cruiser (27pt) vs 3 Frigates (3x9pt)
  3. 1 Destroyer (18pt) vs 2 Frigates (2x9pt)
  4. Destroyer 1v1 (18pt vs 18pt)
  5. Frigate 1v1 (9pt vs 9pt across all 8 presets)
  6. 2 Destroyers (36pt) vs 1 Cruiser (27pt) & 1 Destroyer (18pt) vs 1 Cruiser (27pt)

Usage:
  python3 tools/playtest_triangle.py                 # auto-builds fresh bundle & runs
  python3 tools/playtest_triangle.py path/to/game.html
"""

import math
import os
import subprocess
import sys
import tempfile
import time
from playwright.sync_api import sync_playwright

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(line_buffering=True)

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def prepare_bundle(bundle_arg):
    if bundle_arg:
        path = os.path.abspath(bundle_arg)
        if not os.path.exists(path):
            raise FileNotFoundError(f"Bundle not found: {path}")
        return path, False
    fd, tmp_path = tempfile.mkstemp(prefix="bitter_orbit_triangle_", suffix=".html")
    os.close(fd)
    subprocess.run(
        ["node", os.path.join(REPO_ROOT, "tools", "build_standalone.js"), tmp_path],
        cwd=REPO_ROOT,
        check=True,
    )
    return tmp_path, True


def wilson_ci(wins, n, z=1.96):
    if n <= 0:
        return (0.0, 0.0, 0.0)
    p = wins / n
    denom = 1 + z * z / n
    center = (p + z * z / (2 * n)) / denom
    half = (z * math.sqrt((p * (1 - p) + z * z / (4 * n)) / n)) / denom
    return (p * 100, max(0.0, (center - half) * 100), min(100.0, (center + half) * 100))


SIM_JS = r"""
(cfg) => {
  const HB = window.Hullbreaker;
  const g = HB.instance;
  const dt = 1 / 30;
  const maxSteps = Math.round((cfg.maxTime || 220) / dt);

  // Seedable PRNG (Mulberry32) for deterministic multi-seed reproducibility
  let seed = cfg.seed >>> 0;
  const origRandom = Math.random;
  Math.random = () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  try {
    g.arenaMode = 'open';
    g.gameMode = 'skirmish';
    const facA = cfg.facA || 'treaty';
    const facB = cfg.facB || 'treaty';
    g.playerFaction = facA;
    g.enemyFaction = facB;
    g.allyAiDifficulty = 'veteran';
    g.enemyAiDifficulty = 'veteran';
    g.aiDifficulty = 'veteran';
    g.world.allyAiDifficulty = 'veteran';
    g.world.enemyAiDifficulty = 'veteran';
    g.world.aiDifficulty = 'veteran';
    g.applyMatchupPreset('cruiser_1v1', false);
    g._initMatchEntities();
    g.state = 'PLAYING';
    g.world.ships = [];
    g.world.ais = [];
    g.world.projectiles = [];
    g.world.asteroids = [];
    g.world.beams = [];
    g.world.tethers = [];
    g.world.vortices = [];
    g.world.burnZones = [];
    g.world.fleetOrder = 'ENGAGE';
    g.fleetOrder = 'ENGAGE';

    const cloneFor = (shipDefId, presetId) => {
      if (shipDefId === 'cruiser_mk1') return HB.Data.cloneCruiserPresetMounts(presetId);
      if (shipDefId === 'destroyer_mk1') return HB.Data.cloneDestroyerPresetMounts(presetId);
      if (shipDefId === 'frigate_mk1') return HB.Data.cloneFrigatePresetMounts(presetId);
      return HB.Data.cloneCorvettePresetMounts(presetId);
    };
    const subFor = (shipDefId, presetId) => {
      const map =
        shipDefId === 'cruiser_mk1' ? HB.Data.CRUISER_PRESETS
        : shipDefId === 'destroyer_mk1' ? HB.Data.DESTROYER_PRESETS
        : shipDefId === 'frigate_mk1' ? HB.Data.FRIGATE_PRESETS
        : HB.Data.CORVETTE_PRESETS;
      const p = map && map[presetId];
      return p && p.subsystems ? Object.assign({}, p.subsystems) : HB.Data.normalizeSubsystems();
    };

    const pColors = (HB.Factions.getFaction('treaty') && HB.Factions.getFaction('treaty').colors) || { hull: '#58b8ff', trim: '#7dd3fc', glow: '#38bdf8' };
    const eColors = (HB.Factions.getFaction('concord') && HB.Factions.getFaction('concord').colors) || { hull: '#ff6b6b', trim: '#fca5a5', glow: '#ef4444' };

    const teamA = [];
    const teamB = [];

    const sepX = cfg.sepX || 1250;
    cfg.sideA.forEach((spec, i) => {
      const n = cfg.sideA.length;
      const yOff = n === 1 ? 0 : (i - (n - 1) * 0.5) * 320;
      const sh = new HB.Ship({
        id: `sim_a_${i}`,
        name: `A-${i + 1}`,
        team: 'player',
        factionId: facA,
        diplomacy: g.world.diplomacy,
        isPlayer: false,
        shipDefId: spec.hull,
        mountConfigs: cloneFor(spec.hull, spec.preset),
        autoSafetyFloor: 0.25,
        subsystems: subFor(spec.hull, spec.preset),
        x: -sepX,
        y: yOff,
        angle: 0,
        colors: pColors
      });
      g.world.ships.push(sh);
      g.world.ais.push(g._createAI(sh));
      teamA.push(sh);
    });

    cfg.sideB.forEach((spec, i) => {
      const n = cfg.sideB.length;
      const yOff = n === 1 ? 0 : (i - (n - 1) * 0.5) * 320;
      const xStagger = n === 3 && i === 1 ? -110 : 0;
      const sh = new HB.Ship({
        id: `sim_b_${i}`,
        name: `B-${i + 1}`,
        team: 'enemy',
        factionId: facB,
        diplomacy: g.world.diplomacy,
        isPlayer: false,
        shipDefId: spec.hull,
        mountConfigs: cloneFor(spec.hull, spec.preset),
        autoSafetyFloor: 0.25,
        subsystems: subFor(spec.hull, spec.preset),
        x: sepX + xStagger,
        y: yOff,
        angle: Math.PI,
        colors: eColors
      });
      g.world.ships.push(sh);
      g.world.ais.push(g._createAI(sh));
      teamB.push(sh);
    });

    g.world.player = teamA[0];
    g.world.enemy = teamB[0];

    let elapsed = 0;
    let firstContactT = null;
    let firstHullDmgT = null;
    let cloakActivations = 0;
    const wasCloaked = new Set();

    for (let step = 0; step < maxSteps; step++) {
      g._fixedUpdate(dt);
      elapsed += dt;

      for (const sh of g.world.ships) {
        if (sh.cloaked && !wasCloaked.has(sh.id)) {
          wasCloaked.add(sh.id);
          cloakActivations++;
        } else if (!sh.cloaked && wasCloaked.has(sh.id)) {
          wasCloaked.delete(sh.id);
        }
        if (firstContactT === null && sh.shields) {
          const s = sh.shields;
          if (s.front < s.maxFront - 1 || s.left < s.maxLeft - 1 || s.right < s.maxRight - 1 || s.rear < s.maxRear - 1) {
            firstContactT = elapsed;
          }
        }
        if (firstHullDmgT === null && sh.hull < sh.maxHull - 5) {
          firstHullDmgT = elapsed;
        }
      }

      const aliveA = teamA.filter(s => s.alive).length;
      const aliveB = teamB.filter(s => s.alive).length;
      if (aliveA === 0 || aliveB === 0) break;
    }

    const aliveA = teamA.filter(s => s.alive).length;
    const aliveB = teamB.filter(s => s.alive).length;
    const hpFracA = teamA.reduce((acc, s) => acc + Math.max(0, s.hull) / s.maxHull, 0) / teamA.length;
    const hpFracB = teamB.reduce((acc, s) => acc + Math.max(0, s.hull) / s.maxHull, 0) / teamB.length;

    let winner = 'DRAW';
    if (aliveA > 0 && aliveB === 0) winner = 'A';
    else if (aliveB > 0 && aliveA === 0) winner = 'B';

    return {
      winner,
      elapsed: Number(elapsed.toFixed(1)),
      combatT: firstContactT !== null ? Number((elapsed - firstContactT).toFixed(1)) : Number(elapsed.toFixed(1)),
      firstHullLag: (firstContactT !== null && firstHullDmgT !== null) ? Number((firstHullDmgT - firstContactT).toFixed(1)) : null,
      aliveA,
      aliveB,
      hpFracA: Number(hpFracA.toFixed(3)),
      hpFracB: Number(hpFracB.toFixed(3)),
      cloakActivations
    };
  } finally {
    Math.random = origRandom;
  }
}
"""

CRUISER_PRESETS = ['line_breaker', 'photon_dreadnought', 'lance_command', 'siege_mortar']
DESTROYER_PRESETS = ['ghost_sub', 'rail_lancer', 'breach_hound', 'ion_stalker']
FRIGATE_PRESETS = [
    'broadside_brawler', 'siege_torp', 'lance_escort', 'twin_cannon_cruiser',
    'howitzer_siege', 'rocket_flanker', 'plasma_corsair', 'thermal_cutter'
]


def run_bracket(page, name, matchups):
    t0 = time.time()
    results = []
    for m in matchups:
        res = page.evaluate(SIM_JS, m)
        res["meta"] = m.get("meta", "")
        results.append(res)
    dt = time.time() - t0
    wins_a = sum(1 for r in results if r["winner"] == "A")
    wins_b = sum(1 for r in results if r["winner"] == "B")
    draws = sum(1 for r in results if r["winner"] == "DRAW")
    n = len(results)
    wr, lo, hi = wilson_ci(wins_a, n)
    avg_t = sum(r["elapsed"] for r in results) / n
    avg_combat = sum(r["combatT"] for r in results) / n
    hull_lags = [r["firstHullLag"] for r in results if r["firstHullLag"] is not None]
    avg_hull_lag = sum(hull_lags) / len(hull_lags) if hull_lags else -1
    avg_hp_a_win = [r["hpFracA"] for r in results if r["winner"] == "A"]
    avg_hp_b_win = [r["hpFracB"] for r in results if r["winner"] == "B"]
    cloaks = sum(r["cloakActivations"] for r in results)
    print(f"\n=== {name} (N={n}, {dt:.1f}s sim) ===")
    print(f"  Side A Wins: {wins_a}/{n} = {wr:.1f}% (95% CI: {lo:.1f}% - {hi:.1f}%) | Side B: {wins_b} | Draws: {draws}")
    print(f"  Avg Total Time: {avg_t:.1f}s | Avg Combat Time: {avg_combat:.1f}s | Contact->FirstHullDmg: {avg_hull_lag:.1f}s | Cloak Uses: {cloaks}")
    if avg_hp_a_win:
        print(f"  Avg Survivor Hull on A-Win: {100*sum(avg_hp_a_win)/len(avg_hp_a_win):.1f}%")
    if avg_hp_b_win:
        print(f"  Avg Survivor Hull on B-Win: {100*sum(avg_hp_b_win)/len(avg_hp_b_win):.1f}%")

    by_meta = {}
    for r in results:
        k = r["meta"]
        by_meta.setdefault(k, []).append(r)
    if len(by_meta) > 1:
        for k in sorted(by_meta.keys()):
            sub = by_meta[k]
            wa = sum(1 for r in sub if r["winner"] == "A")
            dr = sum(1 for r in sub if r["winner"] == "DRAW")
            ct = sum(r["combatT"] for r in sub) / len(sub)
            hl = [r["firstHullLag"] for r in sub if r["firstHullLag"] is not None]
            hl_str = f"{sum(hl)/len(hl):.1f}s" if hl else "n/a"
            print(f"    [{k:20s}] A-Win {wa:2d}/{len(sub):2d} ({100*wa/len(sub):5.1f}%) | Draw {dr} | CombatT {ct:5.1f}s | 1stHull {hl_str}")
    return results


def main():
    bundle_arg = sys.argv[1] if len(sys.argv) > 1 else None
    bundle_path, is_temp = prepare_bundle(bundle_arg)
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            page = browser.new_page(viewport={"width": 1280, "height": 720})
            page.goto(f"file://{bundle_path}", wait_until="load")
            page.wait_for_timeout(400)

            # 1. Cruiser 1v1 (24 matches)
            m_c1v1 = []
            seed = 1001
            for a in CRUISER_PRESETS:
                for b in CRUISER_PRESETS:
                    if a == b:
                        continue
                    for _ in range(2):
                        m_c1v1.append({
                            "seed": seed, "maxTime": 210, "sepX": 1350, "meta": a,
                            "sideA": [{"hull": "cruiser_mk1", "preset": a}],
                            "sideB": [{"hull": "cruiser_mk1", "preset": b}]
                        })
                        seed += 17
            run_bracket(page, "1) CRUISER 1v1 (27pt vs 27pt)", m_c1v1)

            # 2. 1 Cruiser (27pt) vs 3 Frigates (3x9pt) (48 matches)
            m_cv3f = []
            seed = 2001
            for c_p in CRUISER_PRESETS:
                for k in range(12):
                    tri = [FRIGATE_PRESETS[(k * 3 + j) % len(FRIGATE_PRESETS)] for j in range(3)]
                    m_cv3f.append({
                        "seed": seed, "maxTime": 220, "sepX": 1350, "meta": c_p,
                        "sideA": [{"hull": "cruiser_mk1", "preset": c_p}],
                        "sideB": [{"hull": "frigate_mk1", "preset": fp} for fp in tri]
                    })
                    seed += 23
            run_bracket(page, "2) 1 CRUISER (27pt) vs 3 FRIGATES (27pt)", m_cv3f)

            # 3. 1 Destroyer (18pt) vs 2 Frigates (2x9pt) (48 matches)
            m_dv2f = []
            seed = 3001
            for d_p in DESTROYER_PRESETS:
                for k in range(12):
                    pair = [FRIGATE_PRESETS[(k * 2 + j) % len(FRIGATE_PRESETS)] for j in range(2)]
                    m_dv2f.append({
                        "seed": seed, "maxTime": 210, "sepX": 1200, "meta": d_p,
                        "sideA": [{"hull": "destroyer_mk1", "preset": d_p}],
                        "sideB": [{"hull": "frigate_mk1", "preset": fp} for fp in pair]
                    })
                    seed += 29
            run_bracket(page, "3) 1 DESTROYER (18pt) vs 2 FRIGATES (18pt)", m_dv2f)

            # 4. Destroyer 1v1 (24 matches)
            m_d1v1 = []
            seed = 4001
            for a in DESTROYER_PRESETS:
                for b in DESTROYER_PRESETS:
                    if a == b:
                        continue
                    for _ in range(2):
                        m_d1v1.append({
                            "seed": seed, "maxTime": 190, "sepX": 1150, "meta": a,
                            "sideA": [{"hull": "destroyer_mk1", "preset": a}],
                            "sideB": [{"hull": "destroyer_mk1", "preset": b}]
                        })
                        seed += 31
            run_bracket(page, "4) DESTROYER 1v1 (18pt vs 18pt)", m_d1v1)

            # 5. Frigate 1v1 (16 matches across all 8 presets)
            m_f1v1 = []
            seed = 5001
            for idx, a in enumerate(FRIGATE_PRESETS):
                for off in [1, 3]:
                    b = FRIGATE_PRESETS[(idx + off) % len(FRIGATE_PRESETS)]
                    m_f1v1.append({
                        "seed": seed, "maxTime": 190, "sepX": 1100, "meta": a,
                        "sideA": [{"hull": "frigate_mk1", "preset": a}],
                        "sideB": [{"hull": "frigate_mk1", "preset": b}]
                    })
                    seed += 37
            run_bracket(page, "5) FRIGATE 1v1 (9pt vs 9pt)", m_f1v1)

            # 6. 2 Destroyers (36pt) vs 1 Cruiser (27pt) & 1 Destroyer (18pt) vs 1 Cruiser (27pt)
            m_2dvc = []
            m_1dvc = []
            seed = 6001
            for c_p in CRUISER_PRESETS:
                for di, d_p in enumerate(DESTROYER_PRESETS):
                    d2 = DESTROYER_PRESETS[(di + 1) % len(DESTROYER_PRESETS)]
                    m_2dvc.append({
                        "seed": seed, "maxTime": 210, "sepX": 1300, "meta": c_p,
                        "sideA": [{"hull": "destroyer_mk1", "preset": d_p}, {"hull": "destroyer_mk1", "preset": d2}],
                        "sideB": [{"hull": "cruiser_mk1", "preset": c_p}]
                    })
                    m_1dvc.append({
                        "seed": seed + 500, "maxTime": 210, "sepX": 1300, "meta": d_p,
                        "sideA": [{"hull": "destroyer_mk1", "preset": d_p}],
                        "sideB": [{"hull": "cruiser_mk1", "preset": c_p}]
                    })
                    seed += 41
            run_bracket(page, "6A) 2 DESTROYERS (36pt) vs 1 CRUISER (27pt)", m_2dvc)
            run_bracket(page, "6B) 1 DESTROYER (18pt) vs 1 CRUISER (27pt)", m_1dvc)

            browser.close()
    finally:
        if is_temp and os.path.exists(bundle_path):
            os.remove(bundle_path)


if __name__ == "__main__":
    main()
