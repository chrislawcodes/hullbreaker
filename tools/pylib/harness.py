"""Shared standalone bundle and Playwright browser harness for BITTER ORBIT tools."""

import os
import shutil
import subprocess
import tempfile

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
BUILD_SCRIPT = os.path.join(REPO_ROOT, "tools", "build_standalone.js")
CHROME_FALLBACK_PATHS = (
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
)
CHROME_BIN_NAMES = (
    "google-chrome",
    "google-chrome-stable",
    "chromium",
    "chromium-browser",
)


def build_standalone_bundle(output_path):
    """Run tools/build_standalone.js to write a fresh standalone HTML bundle to output_path."""
    subprocess.run(
        ["node", BUILD_SCRIPT, output_path],
        cwd=REPO_ROOT,
        check=True,
    )
    return output_path


def prepare_bundle(bundle_arg=None, prefix="bitter_orbit_"):
    """Return (bundle_path, is_temp). Auto-builds a fresh standalone bundle if no path was passed."""
    if bundle_arg:
        path = os.path.abspath(bundle_arg)
        if not os.path.exists(path):
            raise FileNotFoundError(f"Bundle not found: {path}")
        return path, False
    fd, tmp_path = tempfile.mkstemp(prefix=prefix, suffix=".html")
    os.close(fd)
    try:
        build_standalone_bundle(tmp_path)
    except Exception:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)
        raise
    return tmp_path, True


def cleanup_bundle(bundle_path, is_temp):
    """Delete a temporary standalone bundle created by prepare_bundle."""
    if is_temp and bundle_path and os.path.exists(bundle_path):
        os.remove(bundle_path)


def find_chrome_executable():
    """Return the first existing system Chrome executable path, or None."""
    for candidate in CHROME_FALLBACK_PATHS:
        if os.path.exists(candidate):
            return candidate
    for name in CHROME_BIN_NAMES:
        found = shutil.which(name)
        if found:
            return found
    return None


def launch_browser(playwright, headless=True, executable_path=None, prefer_system_chrome=False):
    """Launch Chromium via Playwright, preserving executable_path fallback handling."""
    if executable_path is not None:
        return playwright.chromium.launch(headless=headless, executable_path=executable_path)
    if prefer_system_chrome:
        exe = find_chrome_executable()
        if exe:
            return playwright.chromium.launch(headless=headless, executable_path=exe)
    try:
        return playwright.chromium.launch(headless=headless)
    except Exception:
        exe = find_chrome_executable()
        if exe:
            return playwright.chromium.launch(headless=headless, executable_path=exe)
        raise
