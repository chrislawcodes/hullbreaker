# HULLBREAKER — Overnight Zero-Token Neural Pilot Report

**Updated:** 2026-12-03T16:29:17.818Z  
**Status:** COMPLETE (All 20 Weapons Evolved + Ace-vs-Ace Self-Play League finished in 497.8 min)  
**Progress:** 20 / 20 weapons evolved (2-core CPU, 0 LLM tokens)

## Small Energy Weapons (1v1 Fighter)
| Weapon | Scripted Win% | Scripted Dmg% | Ace Win% | Ace Dmg% | Ace Hull% | Ace Range | Ace Shield% |
|---|---:|---:|---:|---:|---:|---:|---:|
| `repulsor_cone` | 75% | 47.6% | **100%** | **98.4%** | 66.7% | 365m | 1% |
| `channeled_laser` | 50% | 46.9% | **100%** | **96.3%** | 91.8% | 540m | 2% |
| `plasma_cannon` | 81.3% | 48.4% | **100%** | **85.2%** | 81.3% | 442m | 2% |
| `arc_lightning` | 37.5% | 32% | **100%** | **77.5%** | 94.9% | 636m | 2% |
| `energy_orb` | 43.8% | 40.1% | **100%** | **75.3%** | 91.8% | 480m | 3% |

## Small Kinetic/Explosive Weapons (1v1 Fighter)
| Weapon | Scripted Win% | Scripted Dmg% | Ace Win% | Ace Dmg% | Ace Hull% | Ace Range | Ace Shield% |
|---|---:|---:|---:|---:|---:|---:|---:|
| `drift_mine` | 12.5% | 25.8% | **100%** | **82.2%** | 85.5% | 762m | 4% |
| `ballistic_stream` | 37.5% | 39.8% | **100%** | **79.1%** | 98.8% | 552m | 4% |
| `dumbfire_rocket` | 12.5% | 27.3% | **100%** | **70.5%** | 99.1% | 547m | 2% |
| `swarm_missile` | 81.3% | 66.7% | **93.8%** | **78.8%** | 71.3% | 353m | 0% |
| `shrapnel_cone` | 68.8% | 56% | **93.8%** | **48.1%** | 95% | 644m | 6% |

## Medium Warship Weapons (1v1 Corvette)
| Weapon | Scripted Win% | Scripted Dmg% | Ace Win% | Ace Dmg% | Ace Hull% | Ace Range | Ace Shield% |
|---|---:|---:|---:|---:|---:|---:|---:|
| `particle_lance` | 37.5% | 92.5% | **100%** | **100%** | 86.9% | 835m | 1% |
| `gravity_vortex` | 31.3% | 91.7% | **100%** | **100%** | 86.9% | 843m | 0% |
| `plasma_mortar` | 37.5% | 92.1% | **100%** | **100%** | 87.9% | 838m | 5% |
| `siphon_tether` | 0% | 86.1% | **100%** | **100%** | 82.8% | 861m | 0% |
| `railgun` | 81.3% | 100% | **100%** | **100%** | 85.4% | 830m | 6% |
| `flak_cannon` | 56.3% | 99.9% | **100%** | **100%** | 72.7% | 818m | 0% |
| `heavy_rotary` | 87.5% | 100% | **100%** | **100%** | 91.8% | 847m | 7% |
| `siege_torpedo` | 37.5% | 66.7% | **100%** | **100%** | 87.9% | 909m | 0% |
| `mlrs_barrage` | 93.8% | 100% | **100%** | **100%** | 91.8% | 918m | 0% |
| `multi_arc_cannon` | 43.8% | 95.5% | **100%** | **98.2%** | 78.8% | 845m | 0% |

## Ace-vs-Ace Self-Play League (True Skill — Zero Heuristic Bot Bias!)

### Small Energy Ace-vs-Ace
| Weapon | Self-Play Elo | Win % | W-L-D | Avg TTK | Avg Hull% |
|---|---:|---:|---:|---:|---:|
| `plasma_cannon` | **1500** | 50% | 0-0-16 | 50s | 99.4% |
| `repulsor_cone` | **1500** | 50% | 0-0-16 | 50s | 100% |
| `channeled_laser` | **1500** | 50% | 0-0-16 | 50s | 99% |
| `energy_orb` | **1500** | 50% | 0-0-16 | 50s | 99.5% |
| `arc_lightning` | **1500** | 50% | 0-0-16 | 50s | 99.6% |

### Small Hull Ace-vs-Ace
| Weapon | Self-Play Elo | Win % | W-L-D | Avg TTK | Avg Hull% |
|---|---:|---:|---:|---:|---:|
| `swarm_missile` | **1665** | 75% | 8-0-8 | 50s | 99% |
| `ballistic_stream` | **1498** | 50% | 0-0-16 | 50s | 98.8% |
| `shrapnel_cone` | **1498** | 50% | 0-0-16 | 50s | 96.9% |
| `dumbfire_rocket` | **1420** | 37.5% | 0-4-12 | 50s | 94.2% |
| `drift_mine` | **1419** | 37.5% | 0-4-12 | 50s | 94.4% |

### Medium Corvette Ace-vs-Ace
| Weapon | Self-Play Elo | Win % | W-L-D | Avg TTK | Avg Hull% |
|---|---:|---:|---:|---:|---:|
| `railgun` | **1650** | 72.2% | 20-4-12 | 65s | 86.3% |
| `siege_torpedo` | **1639** | 70.8% | 15-0-21 | 65s | 97.4% |
| `plasma_mortar` | **1531** | 55.6% | 4-0-32 | 65s | 99.9% |
| `multi_arc_cannon` | **1521** | 52.8% | 4-2-30 | 64.1s | 87.7% |
| `siphon_tether` | **1496** | 48.6% | 1-2-33 | 65s | 96.4% |
| `mlrs_barrage` | **1486** | 47.2% | 1-3-32 | 65s | 98.1% |
| `heavy_rotary` | **1456** | 43.1% | 0-5-31 | 65s | 96.5% |
| `gravity_vortex` | **1422** | 38.9% | 0-8-28 | 65s | 93% |
| `particle_lance` | **1419** | 37.5% | 0-9-27 | 65s | 94% |
| `flak_cannon` | **1381** | 33.3% | 1-13-22 | 64.1s | 80.4% |
