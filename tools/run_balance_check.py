#!/usr/bin/env python3
"""
BITTER ORBIT — One-Command Balance, Physics & Exploit Check Runner

Builds a fresh standalone bundle from your current repo working tree once, then runs:
  1. tools/audit_combat_feel.py  (Physics/Drift/Rudder + Combat Feel + 9 Exploit/Skill Archetypes)
  2. tools/playtest_triangle.py  (192-match 9/18/27pt Frigate/Destroyer/Cruiser parity brackets)

Usage:
  python3 tools/run_balance_check.py             # Full check (both suites, ~75s)
  python3 tools/run_balance_check.py --quick     # Physics + Combat Feel + Exploits only (~40s)
  python3 tools/run_balance_check.py --triangle  # 9/18/27pt Triangle Parity only (~40s)
  python3 tools/run_balance_check.py --bundle path/to/bitter_orbit.html
"""

import argparse
import os
import subprocess
import sys
import tempfile
import time

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(line_buffering=True)

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def main():
    parser = argparse.ArgumentParser(description="Run BITTER ORBIT balance, physics & exploit checks.")
    parser.add_argument("--quick", action="store_true", help="Run physics, combat-feel & exploit audit only (~40s).")
    parser.add_argument("--triangle", action="store_true", help="Run 9/18/27pt triangle parity playtest only (~40s).")
    parser.add_argument("--bundle", type=str, default=None, help="Reuse an existing built HTML bundle instead of rebuilding.")
    args = parser.parse_args()

    t0 = time.time()
    is_temp = False
    if args.bundle:
        bundle_path = os.path.abspath(args.bundle)
        if not os.path.exists(bundle_path):
            print(f"[ERROR] Bundle not found: {bundle_path}", file=sys.stderr)
            sys.exit(2)
    else:
        fd, bundle_path = tempfile.mkstemp(prefix="bitter_orbit_check_", suffix=".html")
        os.close(fd)
        is_temp = True
        print("[1/3] Building fresh standalone bundle from current repo...")
        subprocess.run(
            ["node", os.path.join(REPO_ROOT, "tools", "build_standalone.js"), bundle_path],
            cwd=REPO_ROOT,
            check=True,
        )

    exit_code = 0
    try:
        run_feel = not args.triangle
        run_tri = not args.quick

        if run_feel:
            print("\n[2/3] Running Combat Feel, Physics & Adversarial Exploit Audit...")
            r = subprocess.run(
                [sys.executable, os.path.join(REPO_ROOT, "tools", "audit_combat_feel.py"), bundle_path],
                cwd=REPO_ROOT,
            )
            if r.returncode != 0:
                exit_code = r.returncode

        if run_tri:
            step_lbl = "[3/3]" if run_feel else "[2/2]"
            print(f"\n{step_lbl} Running 9/18/27pt Triangle Parity Playtest (192 matches)...")
            r = subprocess.run(
                [sys.executable, os.path.join(REPO_ROOT, "tools", "playtest_triangle.py"), bundle_path],
                cwd=REPO_ROOT,
            )
            if r.returncode != 0 and exit_code == 0:
                exit_code = r.returncode
    finally:
        if is_temp and os.path.exists(bundle_path):
            os.remove(bundle_path)

    elapsed = time.time() - t0
    print(f"\n=== BALANCE CHECK COMPLETE ({elapsed:.1f}s) — {'PASS' if exit_code == 0 else 'FAIL'} ===")
    sys.exit(exit_code)


if __name__ == "__main__":
    main()
