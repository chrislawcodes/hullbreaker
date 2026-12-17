(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  /**
   * Layer 1 Ship Subsystems Registry.
   * Customizable Shield, Engine, and Armor sidegrades are intentionally locked to pure
   * base hull baselines so ship classes and faction hulls remain cleanly balanced;
   * Fire Control (`targeting`) remains customizable on turreted warships/bombers.
   */
  const SUBSYSTEM_ORDER = ['targeting'];

  const DEFAULT_SUBSYSTEMS = Object.freeze({
    shield: 'standard',
    engine: 'balanced',
    armor: 'standard',
    targeting: 'standard'
  });

  const SUBSYSTEMS = {
    // Legacy no-op lookup preserved for old campaign saves only (not shown in Refit UI)
    reactor: {
      id: 'reactor',
      label: 'POWER CORE',
      defaultId: 'balanced',
      options: [
        {
          id: 'balanced',
          name: 'Balanced Core',
          shortName: 'BAL CORE',
          proText: 'Standard baseline',
          conText: 'Standard baseline',
          summary: 'Standard baseline',
          mods: {}
        }
      ]
    },

    engine: {
      id: 'engine',
      label: 'ENGINE',
      defaultId: 'balanced',
      options: [
        {
          id: 'balanced',
          name: 'Balanced',
          shortName: 'BAL ENGINE',
          proText: 'Smooth space glide & thrust',
          conText: 'Standard baseline',
          summary: 'Balanced turn rate, smooth space glide momentum, and boost',
          mods: {
            thrustMult: 1.0,
            turnAccelMult: 1.0,
            maxTurnRateMult: 1.0,
            linearDragMult: 1.0,
            maxCruiseSpeedMult: 1.0,
            maxBoostSpeedMult: 1.0,
            boostForceMult: 1.0,
            boostEnergyMult: 1.0
          }
        },
        {
          id: 'agile',
          name: 'Agile',
          shortName: 'AGILE',
          proText: '+25% Turn · Tighter Drift · +12% Thrust',
          conText: '-14% Boost Speed',
          summary: '+25% Turn · +55% Drift grip · +12% Thrust · -14% Boost force & speed',
          mods: {
            thrustMult: 1.12,
            turnAccelMult: 1.25,
            maxTurnRateMult: 1.25,
            linearDragMult: 1.55,
            maxCruiseSpeedMult: 1.0,
            maxBoostSpeedMult: 0.86,
            boostForceMult: 0.86,
            boostEnergyMult: 1.0
          }
        },
        {
          id: 'high_speed',
          name: 'High Speed',
          shortName: 'HI-SPEED',
          proText: '+28% Top Speed · +35% Boost · Longer Glide',
          conText: '-10% Turn · +15% Boost Burn',
          summary: '+28% Cruise & Boost speed · +35% Boost · -20% Drag (longer glide) · -10% Turn · +15% Boost burn',
          mods: {
            thrustMult: 1.0,
            turnAccelMult: 0.9,
            maxTurnRateMult: 0.9,
            linearDragMult: 0.8,
            maxCruiseSpeedMult: 1.28,
            maxBoostSpeedMult: 1.28,
            boostForceMult: 1.35,
            boostEnergyMult: 1.15
          }
        }
      ]
    },

    shield: {
      id: 'shield',
      label: 'SHIELD GENERATOR',
      defaultId: 'standard',
      options: [
        {
          id: 'standard',
          name: 'Balanced Grid',
          shortName: 'BAL SHIELD',
          proText: 'Steady 4-quadrant shields & recharge',
          conText: 'Standard baseline',
          summary: 'Balanced 4-quadrant (Fore/Port/Stbd/Aft) capacity, recharge pool, and recovery time',
          mods: {
            quadCapMult: 1.0,
            quadFrontMult: 1.0,
            quadFlankMult: 1.0,
            quadRearMult: 1.0,
            quadRegenMult: 1.0,
            downDurationMult: 1.0,
            highEnginesBonus: 0
          }
        },
        {
          id: 'focused',
          name: 'Fortress Bank',
          shortName: 'HI-CAP SHD',
          proText: '+28% All-Quad Shield Capacity',
          conText: '-12% Recharge · +10% Down Time',
          summary: 'Deep 4-quadrant capacitor bank: +28% Fore/Flank/Aft shield HP · -12% recharge · +10% SHIELDS DOWN time',
          mods: {
            quadCapMult: 1.28,
            quadFrontMult: 1.0,
            quadFlankMult: 1.0,
            quadRearMult: 1.0,
            quadRegenMult: 0.88,
            downDurationMult: 1.10,
            highEnginesBonus: 0
          }
        },
        {
          id: 'wide_arc',
          name: 'Rapid-Cycle Grid',
          shortName: 'FAST CHG',
          proText: '+28% Shield Recharge · -20% Down Time',
          conText: '-18% Shield Capacity',
          summary: 'Fast-recovering 4-quadrant grid: +28% recharge pool · -20% SHIELDS DOWN recovery · -18% max shield HP',
          mods: {
            quadCapMult: 0.82,
            quadFrontMult: 1.0,
            quadFlankMult: 1.0,
            quadRearMult: 1.0,
            quadRegenMult: 1.28,
            downDurationMult: 0.80,
            highEnginesBonus: 0
          }
        },
        {
          id: 'phase_aegis',
          name: 'Phase Aegis',
          shortName: 'PHASE AEGIS',
          factionId: 'treaty',
          factionBadge: 'TREATY',
          proText: '+20% Recharge · -22% Down Time',
          conText: '-10% Shield Capacity',
          summary: 'Bellar Treaty Phase Aegis: +20% 4-quadrant recharge · -22% SHIELDS DOWN recovery · -10% max capacity',
          mods: {
            quadCapMult: 0.90,
            quadFrontMult: 1.0,
            quadFlankMult: 1.0,
            quadRearMult: 1.0,
            quadRegenMult: 1.20,
            downDurationMult: 0.78,
            highEnginesBonus: 0
          }
        },
        {
          id: 'bastion_barrier',
          name: 'Bastion Grid',
          shortName: 'BASTION SHD',
          factionId: 'concord',
          factionBadge: 'CONCORD',
          proText: '+25% Fore & Flank Shields',
          conText: '-15% Recharge · -10% Aft Shield',
          summary: 'Meridian Concord Bastion Grid: +25% Fore/Port/Stbd shields · -15% recharge · softer Aft shield',
          mods: {
            quadCapMult: 1.0,
            quadFrontMult: 1.25,
            quadFlankMult: 1.25,
            quadRearMult: 0.90,
            quadRegenMult: 0.85,
            downDurationMult: 1.05,
            highEnginesBonus: 0
          }
        },
        {
          id: 'scrap_baffle',
          name: 'Overdrive Baffle',
          shortName: 'BAFFLE SHD',
          factionId: 'freehold',
          factionBadge: 'FARLINE',
          proText: '+15% Fore Shield · +10% HI-ENG Speed',
          conText: '-15% Flank & Aft Shields',
          summary: 'Farline Overdrive Baffle: +15% Fore shield · +10% bonus speed in [Q] HIGH ENGINES · thinner flank & aft shields',
          mods: {
            quadCapMult: 1.0,
            quadFrontMult: 1.15,
            quadFlankMult: 0.85,
            quadRearMult: 0.85,
            quadRegenMult: 1.0,
            downDurationMult: 1.0,
            highEnginesBonus: 0.10
          }
        }
      ]
    },

    armor: {
      id: 'armor',
      label: 'ARMOR',
      defaultId: 'standard',
      options: [
        {
          id: 'standard',
          name: 'Standard',
          shortName: 'STD ARMOR',
          proText: '150 Hull · 100 Mass',
          conText: 'Standard baseline',
          summary: '150 Hull · 100 Mass baseline frame',
          mods: {
            maxHullMult: 1.0,
            massMult: 1.0
          }
        },
        {
          id: 'heavy',
          name: 'Heavy',
          shortName: 'HEAVY',
          proText: '+30% Hull (195)',
          conText: '+25% Mass (Slower Accel)',
          summary: '+30% Hull (195) · +25% Mass (125 — heavier momentum via F = m·a)',
          mods: {
            maxHullMult: 1.3,
            massMult: 1.25
          }
        },
        {
          id: 'light',
          name: 'Light',
          shortName: 'LIGHT',
          proText: '-20% Mass (Snappier)',
          conText: '-22% Hull (117)',
          summary: '-20% Mass (80 — faster accel & dodge via F = m·a) · -22% Hull (117)',
          mods: {
            maxHullMult: 0.78,
            massMult: 0.8
          }
        }
      ]
    },

    targeting: {
      id: 'targeting',
      label: 'FIRE CONTROL',
      defaultId: 'standard',
      options: [
        {
          id: 'standard',
          name: 'Standard',
          shortName: 'STD FC',
          proText: 'Balanced AUTO tracking & fire discipline',
          conText: 'Standard baseline',
          summary: 'Balanced AUTO tracking (0.22s lag), 1.0x turret traverse, holds fire on low-odds long-range dodgers',
          mods: {
            turretTraverseMult: 1.0,
            autoRangeMult: 1.0,
            autoLagSec: 0.22,
            autoScatterMult: 1.0,
            autoRangeScatterMult: 1.0,
            autoShipOverMissile: false,
            maxEnergyMult: 1.0
          }
        },
        {
          id: 'point_defense',
          name: 'Point-Defense Grid',
          shortName: 'PD GRID',
          proText: '-50% AUTO Scatter & Lag · +20% Turret Slew',
          conText: '-20% AUTO Range',
          summary: 'Close-in anti-fighter & anti-missile fire control: -50% AUTO scatter/lag · +20% turret traverse · -20% AUTO range',
          mods: {
            turretTraverseMult: 1.20,
            autoRangeMult: 0.80,
            autoLagSec: 0.11,
            autoScatterMult: 0.50,
            autoRangeScatterMult: 0.70,
            autoShipOverMissile: false,
            maxEnergyMult: 1.0
          }
        },
        {
          id: 'ballistic_director',
          name: 'Ballistic Director',
          shortName: 'LONG-RNG FC',
          proText: '+25% AUTO Range · -60% Range Scatter · Ship Priority',
          conText: '-20% Turret Slew · +45% Lag vs. Fighters',
          summary: 'Long-range anti-warship fire control: +25% AUTO range · -60% range scatter · prioritizes warships over missiles · -20% turret slew',
          mods: {
            turretTraverseMult: 0.80,
            autoRangeMult: 1.25,
            autoLagSec: 0.32,
            autoScatterMult: 1.25,
            autoRangeScatterMult: 0.40,
            autoShipOverMissile: true,
            maxEnergyMult: 1.0
          }
        }
      ]
    }
  };

  // Pre-build fast byId lookups for every slot (including legacy reactor fallback)
  Object.keys(SUBSYSTEMS).forEach((slotId) => {
    const slot = SUBSYSTEMS[slotId];
    slot.byId = {};
    slot.options.forEach((opt) => {
      slot.byId[opt.id] = opt;
    });
  });

  function shipHasTurrets(baseShipDef) {
    if (!baseShipDef || !Array.isArray(baseShipDef.mounts)) return false;
    for (let i = 0; i < baseShipDef.mounts.length; i++) {
      if (baseShipDef.mounts[i].kind === 'turret') return true;
    }
    return false;
  }

  function getSubsystemOption(slotId, optionId) {
    const slot = SUBSYSTEMS[slotId];
    if (!slot) return null;
    return slot.byId[optionId] || slot.byId[slot.defaultId];
  }

  function getOptionsForFaction(slotId, factionId) {
    const slot = SUBSYSTEMS[slotId];
    if (!slot) return [];
    if (!factionId || !HB.Factions) {
      return slot.options.filter((o) => !o.factionId);
    }
    const f = HB.Factions.getFaction(factionId);
    const allowed = f && f.allowedSubsystems && f.allowedSubsystems[slotId];
    if (!Array.isArray(allowed) || allowed.length === 0) {
      return slot.options.filter((o) => !o.factionId || o.factionId === factionId);
    }
    const ordered = [];
    for (let i = 0; i < allowed.length; i++) {
      const opt = slot.byId[allowed[i]];
      if (opt) ordered.push(opt);
    }
    return ordered.length > 0 ? ordered : slot.options.slice(0, 3);
  }

  function normalizeSubsystems(selection, factionId) {
    const src = selection && typeof selection === 'object' ? selection : {};
    const f = factionId && HB.Factions ? HB.Factions.getFaction(factionId) : null;
    // Customizable armor, shield, and engine sidegrades are locked to pure base-hull baselines.
    const out = {
      shield: 'standard',
      engine: 'balanced',
      armor: 'standard'
    };
    for (let i = 0; i < SUBSYSTEM_ORDER.length; i++) {
      const slotId = SUBSYSTEM_ORDER[i];
      const slot = SUBSYSTEMS[slotId];
      const chosen = src[slotId];
      const allowed = f && f.allowedSubsystems && f.allowedSubsystems[slotId];
      const validForFaction = !allowed || allowed.indexOf(chosen) !== -1;
      if (chosen && slot.byId[chosen] && validForFaction) {
        out[slotId] = chosen;
      } else if (f && f.defaultSubsystems && f.defaultSubsystems[slotId] && slot.byId[f.defaultSubsystems[slotId]]) {
        out[slotId] = f.defaultSubsystems[slotId];
      } else {
        out[slotId] = slot.defaultId;
      }
    }
    return out;
  }

  function getRandomSubsystems(factionId) {
    const out = {
      shield: 'standard',
      engine: 'balanced',
      armor: 'standard'
    };
    for (let i = 0; i < SUBSYSTEM_ORDER.length; i++) {
      const slotId = SUBSYSTEM_ORDER[i];
      const opts = getOptionsForFaction(slotId, factionId);
      out[slotId] = opts[Math.floor(Math.random() * opts.length)].id;
    }
    return out;
  }

  function formatSubsystemSummary(selection, baseShipDef, factionId) {
    const norm = normalizeSubsystems(selection, factionId);
    const hasShield = !baseShipDef || baseShipDef.hasShield !== false;
    const hasTurrets = !baseShipDef || shipHasTurrets(baseShipDef);
    const nonDefaults = [];
    for (let i = 0; i < SUBSYSTEM_ORDER.length; i++) {
      const slotId = SUBSYSTEM_ORDER[i];
      if (slotId === 'shield' && !hasShield) continue;
      if (slotId === 'targeting' && (!hasTurrets || (baseShipDef && baseShipDef.usesSecondaryCapacitor))) continue;
      const slot = SUBSYSTEMS[slotId];
      if (norm[slotId] !== slot.defaultId) {
        nonDefaults.push(slot.byId[norm[slotId]].shortName);
      }
    }
    return nonDefaults.length > 0 ? nonDefaults.join(' · ') : 'STANDARD FIT';
  }

  function formatSubsystemOptionForShip(slotId, optionId, baseShipDef) {
    const opt = getSubsystemOption(slotId, optionId);
    if (!opt) return { proText: '', conText: '', summary: '' };
    if (!baseShipDef) {
      return { proText: opt.proText, conText: opt.conText, summary: opt.summary };
    }
    const m = opt.mods || {};
    if (slotId === 'shield' && baseShipDef.quadShields) {
      const qs = baseShipDef.quadShields;
      const cap = m.quadCapMult || 1.0;
      const f = Math.round((qs.front || 100) * cap * (m.quadFrontMult || 1.0));
      const s = Math.round((qs.left || 90) * cap * (m.quadFlankMult || 1.0));
      const reg = Math.round((qs.rechargePoolPerSec || 28) * (m.quadRegenMult || 1.0));
      if (opt.id === 'standard') {
        return {
          proText: `F ${f} / S ${s} · ${reg}/s Chg`,
          conText: 'Standard baseline',
          summary: `Fore ${f} / Flank ${s} · ${reg}/s shared recharge`
        };
      }
      return { proText: opt.proText, conText: opt.conText, summary: opt.summary };
    }
    if (slotId === 'armor') {
      const hull = Math.round(baseShipDef.maxHull * (m.maxHullMult || 1));
      const mass = Math.round(baseShipDef.mass * (m.massMult || 1));
      if (opt.id === 'standard') {
        return { proText: `${hull} Hull · ${mass} Mass`, conText: 'Standard baseline', summary: `${hull} Hull · ${mass} Mass` };
      }
      if (opt.id === 'heavy') {
        return {
          proText: `+30% Hull (${hull})`,
          conText: `+25% Mass (${mass})`,
          summary: `+30% Hull (${hull}) · +25% Mass (${mass})`
        };
      }
      return {
        proText: `-20% Mass (${mass})`,
        conText: `-22% Hull (${hull})`,
        summary: `-20% Mass (${mass}) · -22% Hull (${hull})`
      };
    }
    return { proText: opt.proText, conText: opt.conText, summary: opt.summary };
  }

  HB.Data = HB.Data || {};
  HB.Data.SUBSYSTEMS = SUBSYSTEMS;
  HB.Data.SUBSYSTEM_ORDER = SUBSYSTEM_ORDER;
  HB.Data.DEFAULT_SUBSYSTEMS = DEFAULT_SUBSYSTEMS;
  HB.Data.getSubsystemOption = getSubsystemOption;
  HB.Data.getOptionsForFaction = getOptionsForFaction;
  HB.Data.normalizeSubsystems = normalizeSubsystems;
  HB.Data.getRandomSubsystems = getRandomSubsystems;
  HB.Data.formatSubsystemSummary = formatSubsystemSummary;
  HB.Data.formatSubsystemOptionForShip = formatSubsystemOptionForShip;
  HB.Data.shipHasTurrets = shipHasTurrets;
})(window);
