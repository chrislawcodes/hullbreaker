(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  /**
   * Layer 1 Ship Subsystems Registry (Plain-English Sidegrades).
   * Four core slots x three meaningful options each — zero sci-fi jargon,
   * every non-default option carries clear tactical pros and cons.
   */
  const SUBSYSTEM_ORDER = ['reactor', 'engine', 'shield', 'armor'];

  const DEFAULT_SUBSYSTEMS = Object.freeze({
    reactor: 'balanced',
    engine: 'balanced',
    shield: 'standard',
    armor: 'standard'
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
          summary: '100 EN · 17/s Regen · Standard reactor profile',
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
          proText: '+45% EN (145)',
          conText: '-6% Regen',
          summary: '+45% Energy (145) · -6% Regen (16.0/s)',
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
          conText: '-20% EN (80)',
          summary: '+22% Regen (20.7/s) · -25% Delay · -20% Energy (80)',
          mods: {
            maxEnergyMult: 0.8,
            energyRegenMult: 1.22,
            energyRegenDelayMult: 0.75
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
    }
  };

  /**
   * Fighter-only Countermeasure / Evade sidegrades mapped cleanly onto the same
   * 'shield' slot IDs ('standard' | 'focused' | 'wide_arc') so all presets,
   * enemy builds, and localStorage saves stay 100% backwards-compatible.
   */
  const FIGHTER_COUNTERMEASURE_SLOT = {
    id: 'shield',
    label: 'COUNTERMEASURE',
    defaultId: 'standard',
    options: [
      {
        id: 'standard',
        name: 'Balanced Evade',
        shortName: 'BAL EVADE',
        proText: 'Lateral Snap · 120m Chaff',
        conText: '22 EN · 1.8s CD · 0.65s Lock-Break',
        summary: 'Standard lateral dodge impulse + 120m Chaff Flare (22 EN · 1.8s CD · 0.65s lock-break)',
        mods: {
          evadeCooldownMult: 1.0,
          evadeImpulseMult: 1.0,
          evadeEnergyMult: 1.0,
          chaffRadiusMult: 1.0,
          chaffLockBreakMult: 1.0
        }
      },
      {
        id: 'focused',
        name: 'Slip Thrusters',
        shortName: 'SLIP JETS',
        proText: '-25% CD (1.35s) · +35% Snap · -20% EN',
        conText: 'Smaller 75m Chaff Radius',
        summary: '-25% Cooldown (1.35s) · +35% Dodge Impulse · -20% EN · smaller 75m Chaff flare',
        mods: {
          evadeCooldownMult: 0.75,
          evadeImpulseMult: 1.35,
          evadeEnergyMult: 0.8,
          chaffRadiusMult: 0.625,
          chaffLockBreakMult: 0.85
        }
      },
      {
        id: 'wide_arc',
        name: 'Heavy Chaff Pod',
        shortName: 'HVY CHAFF',
        proText: '200m Chaff · 1.1s Lock-Break',
        conText: '+25% CD (2.25s) · Lighter Dodge',
        summary: 'Huge 200m anti-missile Chaff Flare · 1.1s lock-break · +25% CD (2.25s) · lighter dodge impulse',
        mods: {
          evadeCooldownMult: 1.25,
          evadeImpulseMult: 0.75,
          evadeEnergyMult: 1.0,
          chaffRadiusMult: 1.6667,
          chaffLockBreakMult: 1.6923
        }
      }
    ]
  };

  FIGHTER_COUNTERMEASURE_SLOT.byId = {};
  FIGHTER_COUNTERMEASURE_SLOT.options.forEach((opt) => {
    FIGHTER_COUNTERMEASURE_SLOT.byId[opt.id] = opt;
  });

  // Pre-build fast byId lookups for each slot
  SUBSYSTEM_ORDER.forEach((slotId) => {
    const slot = SUBSYSTEMS[slotId];
    slot.byId = {};
    slot.options.forEach((opt) => {
      slot.byId[opt.id] = opt;
    });
  });

  function getSubsystemSlotForShip(slotId, baseShipDef) {
    if (slotId === 'shield' && baseShipDef && baseShipDef.hasShield === false) {
      return FIGHTER_COUNTERMEASURE_SLOT;
    }
    return SUBSYSTEMS[slotId] || null;
  }

  function getSubsystemOption(slotId, optionId) {
    const slot = SUBSYSTEMS[slotId];
    if (!slot) return null;
    return slot.byId[optionId] || slot.byId[slot.defaultId];
  }

  function getSubsystemOptionForShip(slotId, optionId, baseShipDef) {
    const slot = getSubsystemSlotForShip(slotId, baseShipDef);
    if (!slot) return null;
    return slot.byId[optionId] || slot.byId[slot.defaultId];
  }

  function normalizeSubsystems(selection) {
    const src = selection && typeof selection === 'object' ? selection : {};
    const out = {};
    for (let i = 0; i < SUBSYSTEM_ORDER.length; i++) {
      const slotId = SUBSYSTEM_ORDER[i];
      const slot = SUBSYSTEMS[slotId];
      const chosen = src[slotId];
      out[slotId] = chosen && slot.byId[chosen] ? chosen : slot.defaultId;
    }
    return out;
  }

  function getRandomSubsystems() {
    const out = {};
    for (let i = 0; i < SUBSYSTEM_ORDER.length; i++) {
      const slotId = SUBSYSTEM_ORDER[i];
      const opts = SUBSYSTEMS[slotId].options;
      out[slotId] = opts[Math.floor(Math.random() * opts.length)].id;
    }
    return out;
  }

  function formatSubsystemSummary(selection, baseShipDef) {
    const norm = normalizeSubsystems(selection);
    const nonDefaults = [];
    for (let i = 0; i < SUBSYSTEM_ORDER.length; i++) {
      const slotId = SUBSYSTEM_ORDER[i];
      const slot = getSubsystemSlotForShip(slotId, baseShipDef) || SUBSYSTEMS[slotId];
      if (norm[slotId] !== slot.defaultId) {
        nonDefaults.push(slot.byId[norm[slotId]].shortName);
      }
    }
    return nonDefaults.length > 0 ? nonDefaults.join(' · ') : 'STANDARD FIT';
  }

  function formatSubsystemOptionForShip(slotId, optionId, baseShipDef) {
    const opt = getSubsystemOptionForShip(slotId, optionId, baseShipDef);
    if (!opt) return { name: '', shortName: '', proText: '', conText: '', summary: '' };
    if (!baseShipDef) {
      return {
        name: opt.name,
        shortName: opt.shortName,
        proText: opt.proText,
        conText: opt.conText,
        summary: opt.summary
      };
    }
    const m = opt.mods || {};
    if (slotId === 'reactor') {
      const en = Math.round(baseShipDef.maxEnergy * (m.maxEnergyMult || 1));
      const reg = Math.round(baseShipDef.energyRegenPerSec * (m.energyRegenMult || 1) * 10) / 10;
      if (opt.id === 'balanced') {
        return {
          name: opt.name,
          shortName: opt.shortName,
          proText: `${en} EN · ${reg}/s Regen`,
          conText: 'Standard baseline',
          summary: `${en} EN · ${reg}/s Regen`
        };
      }
      if (opt.id === 'high_capacity') {
        return {
          name: opt.name,
          shortName: opt.shortName,
          proText: `+45% EN (${en})`,
          conText: `-6% Regen (${reg}/s)`,
          summary: opt.summary
        };
      }
      return {
        name: opt.name,
        shortName: opt.shortName,
        proText: `+22% Regen (${reg}/s) · -25% Delay`,
        conText: `-20% EN (${en})`,
        summary: opt.summary
      };
    }
    if (slotId === 'shield' && baseShipDef.hasShield === false) {
      const cd = Math.round((baseShipDef.evadeCooldown || 1.8) * (m.evadeCooldownMult || 1) * 100) / 100;
      const en = Math.round((baseShipDef.evadeEnergyCost || 22) * (m.evadeEnergyMult || 1));
      const chaffR = Math.round((baseShipDef.chaffRadius || 120) * (m.chaffRadiusMult || 1));
      const lockBreak =
        Math.round((baseShipDef.chaffLockBreakDuration || 0.65) * (m.chaffLockBreakMult || 1) * 100) / 100;
      if (opt.id === 'standard') {
        return {
          name: opt.name,
          shortName: opt.shortName,
          proText: `Lateral Snap · ${chaffR}m Chaff`,
          conText: `${en} EN · ${cd}s CD · ${lockBreak}s Break`,
          summary: `Standard lateral dodge + ${chaffR}m Chaff Flare (${en} EN · ${cd}s CD · ${lockBreak}s lock-break)`
        };
      }
      if (opt.id === 'focused') {
        return {
          name: opt.name,
          shortName: opt.shortName,
          proText: `-25% CD (${cd}s) · +35% Snap · -20% EN (${en})`,
          conText: `${chaffR}m Chaff Radius`,
          summary: opt.summary
        };
      }
      return {
        name: opt.name,
        shortName: opt.shortName,
        proText: `${chaffR}m Chaff · ${lockBreak}s Lock-Break`,
        conText: `+25% CD (${cd}s) · -25% Snap`,
        summary: opt.summary
      };
    }
    if (slotId === 'armor') {
      const hull = Math.round(baseShipDef.maxHull * (m.maxHullMult || 1));
      const mass = Math.round(baseShipDef.mass * (m.massMult || 1));
      if (opt.id === 'standard') {
        return {
          name: opt.name,
          shortName: opt.shortName,
          proText: `${hull} Hull · ${mass} Mass`,
          conText: 'Standard baseline',
          summary: `${hull} Hull · ${mass} Mass`
        };
      }
      if (opt.id === 'heavy') {
        return {
          name: opt.name,
          shortName: opt.shortName,
          proText: `+30% Hull (${hull})`,
          conText: `+25% Mass (${mass})`,
          summary: opt.summary
        };
      }
      return {
        name: opt.name,
        shortName: opt.shortName,
        proText: `-20% Mass (${mass})`,
        conText: `-22% Hull (${hull})`,
        summary: opt.summary
      };
    }
    return {
      name: opt.name,
      shortName: opt.shortName,
      proText: opt.proText,
      conText: opt.conText,
      summary: opt.summary
    };
  }

  HB.Data = HB.Data || {};
  HB.Data.SUBSYSTEMS = SUBSYSTEMS;
  HB.Data.FIGHTER_COUNTERMEASURE_SLOT = FIGHTER_COUNTERMEASURE_SLOT;
  HB.Data.SUBSYSTEM_ORDER = SUBSYSTEM_ORDER;
  HB.Data.DEFAULT_SUBSYSTEMS = DEFAULT_SUBSYSTEMS;
  HB.Data.getSubsystemSlotForShip = getSubsystemSlotForShip;
  HB.Data.getSubsystemOption = getSubsystemOption;
  HB.Data.getSubsystemOptionForShip = getSubsystemOptionForShip;
  HB.Data.normalizeSubsystems = normalizeSubsystems;
  HB.Data.getRandomSubsystems = getRandomSubsystems;
  HB.Data.formatSubsystemSummary = formatSubsystemSummary;
  HB.Data.formatSubsystemOptionForShip = formatSubsystemOptionForShip;
})(window);
