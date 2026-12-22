"""Shared statistics helpers for BITTER ORBIT Python playtest and audit tools."""

import math


def wilson_ci(wins, n, z=1.96):
    """Return (pct, lo, hi) percentage tuple for the Wilson score confidence interval."""
    if n <= 0:
        return (0.0, 0.0, 0.0)
    p = wins / n
    denom = 1 + z * z / n
    center = (p + z * z / (2 * n)) / denom
    half = (z * math.sqrt((p * (1 - p) + z * z / (4 * n)) / n)) / denom
    return (p * 100, max(0.0, (center - half) * 100), min(100.0, (center + half) * 100))


def avg(xs):
    """Return arithmetic mean of xs, or 0.0 if empty."""
    return sum(xs) / len(xs) if xs else 0.0


def pct(num, denom):
    """Return (num / denom) * 100.0, or 0.0 when denom <= 0."""
    return (num / denom) * 100.0 if denom > 0 else 0.0
