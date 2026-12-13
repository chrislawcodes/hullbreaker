(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  /**
   * Layer 1 Ship Subsystems Registry (Plain-English Sidegrades).
   * Four core slots x three meaningful options each — zero sci-fi jargon,
   * every non-default option carries clear tactical pros and cons.
   */
  const SUBSYSTEM_ORDER = ['reactor', 'engine', 'shield', 'armor', 'targeting'];

  const DEFAULT_SUBSYSTEMS = Object.freeze({
    reactor: 'balanced',
    engine: 'balanced',
    shield: 'standard',
    armor: 'standard',
    targeting: 'standard'
  });

  const SUBSYSTEMS = {
    reactor: {
      id: 'reactor',
      label: 'REACTOR',
      defaultId: 'balanced',
      options: [
        {
          id: 'balanced',
          name: 'Balanced',
          shortName: 'BAL REACTOR',
          proText: '100 EN · 17/s Regen',
          conText: 'Standard baseline',
          summary: '100 EN · 17/s Regen · Standard balanced core',
          mods: {
            maxEnergyMult: 1.0,
            energyRegenMult: 1.0,
            energyRegenDelayMult: 1.0
          }
        },
        {
          id: 'high_capacity',
          name: 'High Capacity',
          shortName: 'HI-CAP',
          proText: '+45% EN',
          conText: '-6% Regen',
          summary: '+45% Energy · -6% Regen',
          mods: {
            maxEnergyMult: 1.45,
            energyRegenMult: 0.94,
            energyRegenDelayMult: 1.0
          }
        },
        {
          id: 'fast_recharge',
          name: 'Fast Recharge',
          shortName: 'FAST CHG',
          proText: '+22% Regen · -25% Delay',
          conText: '-20% EN',
          summary: '+22% Regen · -25% Delay · -20% Energy',
          mods: {
            maxEnergyMult: 0.8,
            energyRegenMult: 1.22,
            energyRegenDelayMult: 0.75
          }
        },
        {
          id: 'overclocked',
          name: 'Overclocked',
          shortName: 'RUN HOT',
          proText: '+24% Regen · +16% RoF · Hot <35% EN',
          conText: '-15% EN · Overheats at 0 EN',
          summary: 'Run Hot Core: +24% Regen · +16% Fire Rate (+14% more below 35% EN) · -15% EN · Vents if drained to 0 EN',
          mods: {
            maxEnergyMult: 0.85,
            energyRegenMult: 1.24,
            energyRegenDelayMult: 0.82,
            weaponFireRateMult: 1.16,
            runHot: true,
            hotThreshold: 0.35,
            hotFireRateBonus: 0.14,
            overheatStallSec: 1.15,
            overheatResumeRatio: 0.32
          }
        },
        {
          id: 'harmonic_grid',
          name: 'Harmonic Grid',
          shortName: 'HARMONIC',
          factionId: 'treaty',
          factionBadge: 'TREATY',
          proText: '+16% Regen · -32% Delay · -12% Energy Wpn EN',
          conText: '-12% Max EN',
          summary: 'Bellar Treaty Smart-Grid: +16% Regen · -32% Regen Delay · -12% Energy Weapon Cost · -12% Max EN',
          mods: {
            maxEnergyMult: 0.88,
            energyRegenMult: 1.16,
            energyRegenDelayMult: 0.68,
            energyWeaponCostMult: 0.88
          }
        },
        {
          id: 'liturgical_core',
          name: 'Imperial Core',
          shortName: 'IMPERIAL',
          factionId: 'concord',
          factionBadge: 'CONCORD',
          proText: '+52% EN · -15% Shield Hit Drain',
          conText: '-14% Regen · Overheats at 0 EN',
          summary: 'Meridian Concord Imperial Heavy-Core: +52% Energy · -15% Shield Hit Drain · -14% Regen · Aging core overheats if drained to 0 EN',
          mods: {
            maxEnergyMult: 1.52,
            energyRegenMult: 0.86,
            energyRegenDelayMult: 1.08,
            shieldEnergyPerDamageMult: 0.85,
            runHot: true,
            hotThreshold: 0.20,
            hotFireRateBonus: 0.0,
            overheatStallSec: 1.25,
            overheatResumeRatio: 0.28
          }
        },
        {
          id: 'surge_capacitor',
          name: 'Surge Capacitor',
          shortName: 'SURGE CAP',
          factionId: 'freehold',
          factionBadge: 'FARLINE',
          proText: '+20% Boost · -18% Boost EN · +12% RoF',
          conText: '-15% EN · Overheats at 0 EN',
          summary: 'Farline Surge Capacitor: +20% Boost · -18% Boost Cost · +12% Fire Rate (Runs Hot <35% EN) · -15% EN · Overheats at 0 EN',
          mods: {
            maxEnergyMult: 0.85,
            energyRegenMult: 1.02,
            energyRegenDelayMult: 0.90,
            boostForceMult: 1.20,
            boostEnergyMult: 0.82,
            weaponFireRateMult: 1.12,
            runHot: true,
            hotThreshold: 0.35,
            hotFireRateBonus: 0.12,
            overheatStallSec: 1.10,
            overheatResumeRatio: 0.30
          }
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
          conText: '-10% Turn · +15% Boost Cost',
          summary: '+28% Cruise & Boost speed · +35% Boost · -20% Drag (longer glide) · -10% Turn · +15% Boost EN',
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
      label: 'SHIELD',
      defaultId: 'standard',
      options: [
        {
          id: 'standard',
          name: 'Standard',
          shortName: '180° STD',
          proText: '180° Front Arc (±90°)',
          conText: 'Standard drain',
          summary: '180° full front hemisphere (±90°) · Standard hit drain & upkeep',
          mods: {
            frontArcDeg: 90,
            shieldEnergyPerDamageMult: 1.0,
            shieldUpkeepMult: 1.0
          }
        },
        {
          id: 'focused',
          name: 'Focused',
          shortName: '120° FOCUS',
          proText: '-18% Hit Drain',
          conText: '120° Arc (±60°)',
          summary: '120° focused front arc (±60°) · -18% hit energy drain',
          mods: {
            frontArcDeg: 60,
            shieldEnergyPerDamageMult: 0.82,
            shieldUpkeepMult: 1.0
          }
        },
        {
          id: 'wide_arc',
          name: 'Wide Arc',
          shortName: '240° WIDE',
          proText: '240° Wide Arc (±120°)',
          conText: '+25% Hit Drain · +20% Upkeep',
          summary: '240° wide arc (±120°, leaves 120° open at back) · +25% hit drain · +20% upkeep',
          mods: {
            frontArcDeg: 120,
            shieldEnergyPerDamageMult: 1.25,
            shieldUpkeepMult: 1.2
          }
        },
        {
          id: 'phase_aegis',
          name: 'Phase Aegis',
          shortName: 'PHASE AEGIS',
          factionId: 'treaty',
          factionBadge: 'TREATY',
          proText: '180° Arc · -22% Energy Hit Drain · -18% Upkeep',
          conText: '+14% Kinetic Hit Drain',
          summary: 'Bellar Treaty Phase-Tuned Aegis: 180° arc · -22% energy hit drain · -18% upkeep · +14% kinetic hit drain',
          mods: {
            frontArcDeg: 90,
            shieldEnergyPerDamageMult: 0.94,
            shieldEnergyHitMult: 0.78,
            shieldKineticHitMult: 1.14,
            shieldUpkeepMult: 0.82
          }
        },
        {
          id: 'bastion_barrier',
          name: 'Bastion Barrier',
          shortName: 'BASTION 220°',
          factionId: 'concord',
          factionBadge: 'CONCORD',
          proText: '220° Fortress Arc · -16% Hit Drain',
          conText: '+26% Upkeep',
          summary: 'Meridian Concord Bastion Barrier: 220° armored frontal barrier · -16% hit drain · +26% upkeep',
          mods: {
            frontArcDeg: 110,
            shieldEnergyPerDamageMult: 0.84,
            shieldUpkeepMult: 1.26
          }
        },
        {
          id: 'scrap_baffle',
          name: 'Scrap-Baffle',
          shortName: 'BAFFLE 130°',
          factionId: 'freehold',
          factionBadge: 'FARLINE',
          proText: '-35% Upkeep · -16% Kinetic Hit Drain',
          conText: '130° Narrow Arc · +20% Energy Hit Drain',
          summary: 'Farline Scrap-Baffle: narrow 130° arc · -35% upkeep · shrugs off kinetics · weaker vs energy fire',
          mods: {
            frontArcDeg: 65,
            shieldEnergyPerDamageMult: 1.04,
            shieldKineticHitMult: 0.84,
            shieldEnergyHitMult: 1.20,
            shieldUpkeepMult: 0.65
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
          conText: '-20% AUTO Range · -10% Max EN',
          summary: 'Close-in anti-fighter & anti-missile fire control: -50% AUTO scatter/lag · +20% turret traverse · -20% AUTO range · -10% Max EN',
          mods: {
            turretTraverseMult: 1.20,
            autoRangeMult: 0.80,
            autoLagSec: 0.11,
            autoScatterMult: 0.50,
            autoRangeScatterMult: 0.70,
            autoShipOverMissile: false,
            maxEnergyMult: 0.90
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

  // Pre-build fast byId lookups for each slot
  SUBSYSTEM_ORDER.forEach((slotId) => {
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
    const out = {};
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
    const out = {};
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
      if (slotId === 'targeting' && !hasTurrets) continue;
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
    if (slotId === 'reactor') {
      const en = Math.round(baseShipDef.maxEnergy * (m.maxEnergyMult || 1));
      const reg = Math.round(baseShipDef.energyRegenPerSec * (m.energyRegenMult || 1) * 10) / 10;
      if (opt.id === 'balanced') {
        return { proText: `${en} EN · ${reg}/s Regen`, conText: 'Standard baseline', summary: `${en} EN · ${reg}/s Regen` };
      }
      if (opt.id === 'high_capacity') {
        return { proText: `+45% EN (${en})`, conText: `-6% Regen (${reg}/s)`, summary: opt.summary };
      }
      if (opt.id === 'fast_recharge') {
        return { proText: `+22% Regen (${reg}/s) · -25% Delay`, conText: `-20% EN (${en})`, summary: opt.summary };
      }
      return { proText: opt.proText, conText: `${opt.conText} (${en} EN · ${reg}/s)`, summary: opt.summary };
    }
    if (slotId === 'armor') {
      const hull = Math.round(baseShipDef.maxHull * (m.maxHullMult || 1));
      const mass = Math.round(baseShipDef.mass * (m.massMult || 1));
      if (opt.id === 'standard') {
        return { proText: `${hull} Hull · ${mass} Mass`, conText: 'Standard baseline', summary: `${hull} Hull · ${mass} Mass` };
      }
      if (opt.id === 'heavy') {
        return { proText: `+30% Hull (${hull})`, conText: `+25% Mass (${mass})`, summary: opt.summary };
      }
      return { proText: `-20% Mass (${mass})`, conText: `-22% Hull (${hull})`, summary: opt.summary };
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
