#!/usr/bin/env python3
"""
BITTER ORBIT — One-Command Balance, Physics & Exploit Check Runner

Builds a fresh standalone bundle from your current repo working tree once (when needed), then runs:
  0. tools/verify_weapons_spec.js        (Weapons & Combat Spec audit + table sync check)
  1. tools/audit_combat_feel.py          (Physics/Drift/Rudder + Combat Feel + Exploit/Skill Archetypes)
  2. tools/playtest_fighter_to_frigate.js (31-bracket Fighter -> Bomber -> Corvette -> Frigate loadout & parity suite)
  3. tools/playtest_triangle.py          (9/18/27pt Frigate/Destroyer/Cruiser parity brackets)

Usage:
  python3 tools/run_balance_check.py                   # Full check (Step 0 + all 3 suites)
  python3 tools/run_balance_check.py --spec            # Weapons spec verification only (<1s)
  python3 tools/run_balance_check.py --quick           # Physics + Combat Feel + Exploits only (~40s)
  python3 tools/run_balance_check.py --fighter-frigate # Fighter -> Frigate loadout & parity suite only (~40s)
  python3 tools/run_balance_check.py --fighter-frigate --fast  # Quick Fighter -> Frigate iteration (~18s)
  python3 tools/run_balance_check.py --triangle        # 9/18/27pt Triangle Parity only (~40s)
  python3 tools/run_balance_check.py --bundle path/to/bitter_orbit.html
"""

import argparse
import os
import subprocess
import sys
import time

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(line_buffering=True)

_TOOLS_DIR = os.path.dirname(os.path.abspath(__file__))
if _TOOLS_DIR not in sys.path:
    sys.path.insert(0, _TOOLS_DIR)

from pylib.harness import REPO_ROOT, prepare_bundle, cleanup_bundle


def main():
    parser = argparse.ArgumentParser(description="Run BITTER ORBIT balance, physics & exploit checks.")
    parser.add_argument("--spec", action="store_true", help="Run weapons spec verifier only (<1s).")
    parser.add_argument("--quick", action="store_true", help="Run physics, combat-feel & exploit audit only (~40s).")
    parser.add_argument("--fighter-frigate", action="store_true", help="Run Fighter-to-Frigate loadout & tier parity suite only (~40s).")
    parser.add_argument("--fast", action="store_true", help="Use half-sample fast mode for Fighter-to-Frigate suite (~18s).")
    parser.add_argument("--triangle", action="store_true", help="Run 9/18/27pt triangle parity playtest only (~40s).")
    parser.add_argument("--bundle", type=str, default=None, help="Reuse an existing built HTML bundle instead of rebuilding.")
    args = parser.parse_args()

    t0 = time.time()
    single_suite = args.spec or args.quick or args.fighter_frigate or args.triangle
    run_spec = args.spec or not single_suite
    run_feel = args.quick or not single_suite
    run_f2f = args.fighter_frigate or not single_suite
    run_tri = args.triangle or not single_suite
    needs_bundle = run_feel or run_tri

    is_temp = False
    bundle_path = None
    if needs_bundle:
        if not args.bundle:
            print("[BUILD] Building fresh standalone bundle from current repo...")
        try:
            bundle_path, is_temp = prepare_bundle(args.bundle, prefix="bitter_orbit_check_")
        except FileNotFoundError as exc:
            print(f"[ERROR] {exc}", file=sys.stderr)
            sys.exit(2)

    exit_code = 0
    try:
        if run_spec:
            print("\n[STEP 0] Verifying Weapons & Combat Spec (tools/verify_weapons_spec.js)...")
            r = subprocess.run(
                ["node", os.path.join(REPO_ROOT, "tools", "verify_weapons_spec.js")],
                cwd=REPO_ROOT,
            )
            if r.returncode != 0:
                exit_code = r.returncode

        if run_feel:
            print("\n[SUITE 1] Running Combat Feel, Physics & Adversarial Exploit Audit...")
            r = subprocess.run(
                [sys.executable, os.path.join(REPO_ROOT, "tools", "audit_combat_feel.py"), bundle_path],
                cwd=REPO_ROOT,
            )
            if r.returncode != 0 and exit_code == 0:
                exit_code = r.returncode

        if run_f2f:
            print("\n[SUITE 2] Running Fighter-to-Frigate Loadout & Tier Parity Suite (31 brackets)...")
            cmd = ["node", os.path.join(REPO_ROOT, "tools", "playtest_fighter_to_frigate.js")]
            if args.fast:
                cmd.append("--fast")
            r = subprocess.run(cmd, cwd=REPO_ROOT)
            if r.returncode != 0 and exit_code == 0:
                exit_code = r.returncode

        if run_tri:
            print("\n[SUITE 3] Running 9/18/27pt Triangle Parity Playtest...")
            r = subprocess.run(
                [sys.executable, os.path.join(REPO_ROOT, "tools", "playtest_triangle.py"), bundle_path],
                cwd=REPO_ROOT,
            )
            if r.returncode != 0 and exit_code == 0:
                exit_code = r.returncode
    finally:
        cleanup_bundle(bundle_path, is_temp)

    elapsed = time.time() - t0
    print(f"\n=== BALANCE CHECK COMPLETE ({elapsed:.1f}s) — {'PASS' if exit_code == 0 else 'FAIL'} ===")
    sys.exit(exit_code)


if __name__ == "__main__":
    main()

