(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  const INK = HB.Palette.INK;
  const RGB = HB.Palette.RGB;
  const rgba = HB.Color.rgba;

  const {
    ensureHiDPICanvas,
    computeBlueprintTransform,
    localToCanvasPt,
    drawShipBlueprintCanvas
  } = HB.HudBlueprint || {};


  const ENEMY_FIGHTER_PRESET_OPTIONS = [
    { value: 'random', label: 'Random Fighter Build' },
    { value: 'assault_striker', label: 'Assault Striker (Autocannon + Assault Rockets)' },
    { value: 'interceptor', label: 'Interceptor (Autocannon + Interceptors)' },
    { value: 'shrapnel_brawler', label: 'Shrapnel Brawler (Shrapnel + Assault Rockets)' },
    { value: 'escort_hunter', label: 'Escort Hunter (Shrapnel + Interceptors)' },
    { value: 'mirror', label: 'Mirror Mine' }
  ];

  const ENEMY_BOMBER_PRESET_OPTIONS = [
    { value: 'random', label: 'Random Bomber Build' },
    { value: 'thermite_striker', label: 'Thermite Striker (Autocannon + Thermite Rockets)' },
    { value: 'ion_disruptor', label: 'Ion Disruptor (Autocannon + Ion Cannon)' },
    { value: 'assault_bomber', label: 'Assault Bomber (Shrapnel + Thermite Rockets)' },
    { value: 'scorch_disruptor', label: 'Scorch Disruptor (Shrapnel + Ion Cannon)' },
    { value: 'mirror', label: 'Mirror Mine' }
  ];

  const ENEMY_CORVETTE_PRESET_OPTIONS = [
    { value: 'random', label: 'Random Corvette Build' },
    { value: 'escort_picket', label: 'Escort Picket (2× Auto + 2× Interceptors)' },
    { value: 'rocket_gunboat', label: 'Rocket Gunboat (2× Auto + 2× Assault Rockets)' },
    { value: 'shrapnel_hunter', label: 'Shrapnel Hunter (2× Shrapnel + 2× Interceptors)' },
    { value: 'breach_brawler', label: 'Breach Brawler (2× Shrapnel + 2× Assault Rockets)' },
    { value: 'mirror', label: 'Mirror Mine' }
  ];

  const ENEMY_FRIGATE_PRESET_OPTIONS = [
    { value: 'random', label: 'Random Frigate Build' },
    { value: 'aegis_line', label: 'Aegis Line (Railguns + Pincer Cruise + Plasma)' },
    { value: 'ironclad_escort', label: 'Ironclad Escort (Railguns + Ion + Flak Cannon)' },
    { value: 'plasma_vanguard', label: 'Plasma Vanguard (Plasma Cannons + Pincer Cruise + Flak Cannon)' },
    { value: 'ion_guardian', label: 'Ion Guardian (Plasma Cannons + Ion + Plasma)' },
    { value: 'mirror', label: 'Mirror Mine' }
  ];

  const ENEMY_CRUISER_PRESET_OPTIONS = [
    { value: 'random', label: 'Random Cruiser Build' },
    { value: 'line_breaker', label: 'Line Breaker (Heavy Railguns + Spinal Siege + Plasma)' },
    { value: 'photon_flagship', label: 'Photon Flagship (Photon Torps + Spinal Siege + Flak Cannon)' },
    { value: 'storm_flagship', label: 'Storm Flagship (Photon Torps + Missile Storm + Plasma)' },
    { value: 'siege_sovereign', label: 'Siege Sovereign (Heavy Railguns + Missile Storm + Flak Cannon)' },
    { value: 'mirror', label: 'Mirror Mine' }
  ];

  const ENEMY_DESTROYER_PRESET_OPTIONS = [
    { value: 'random', label: 'Random Destroyer Fit' },
    { value: 'pincer_hunter', label: 'Pincer Hunter (Triple Railguns + Pincer Cruise + Flak Cannon)' },
    { value: 'rail_lancer', label: 'Rail Lancer (Triple Railguns + Ion + Plasma)' },
    { value: 'plasma_hound', label: 'Plasma Hound (Triple Plasma Cannons + Pincer Cruise + Plasma)' },
    { value: 'ion_stalker', label: 'Ion Stalker (Triple Plasma Cannons + Ion + Flak Cannon)' },
    { value: 'mirror', label: 'Mirror Mine' }
  ];

  const {
    ALLY_FLEET_MAX,
    ENEMY_FLEET_MAX,
    FLEET_CLASS_ORDER,
    makeFleet,
    normalizeFleetMap,
    sumFleetMap,
    fleetsEqual,
    getPrimaryEnemyClass
  } = HB.Data;

  const FLEET_STEPPER_ROWS = [
    { hull: 'fighter_mk1', dot: 'fighter', name: 'Fighters', cap: '1pt', singular: 'Fighter', enemyDefault: 1 },
    { hull: 'bomber_mk1', dot: 'bomber', name: 'Bombers', cap: '2pt', singular: 'Bomber', enemyDefault: 0 },
    { hull: 'corvette_mk1', dot: 'corvette', name: 'Corvettes', cap: '3pt', singular: 'Corvette', enemyDefault: 0 },
    { hull: 'frigate_mk1', dot: 'frigate', name: 'Frigates', cap: '9pt', singular: 'Frigate', enemyDefault: 0 },
    { hull: 'destroyer_mk1', dot: 'destroyer', name: 'Destroyers', cap: '18pt', singular: 'Destroyer', enemyDefault: 0 },
    { hull: 'cruiser_mk1', dot: 'cruiser', name: 'Cruisers', cap: '27pt', singular: 'Cruiser', enemyDefault: 0 }
  ];

  const FORCE_QUICK_PRESETS = {
    fighter_1v1: {
      playerShipClass: 'fighter_mk1',
      allyFleet: makeFleet(),
      enemyFleet: makeFleet({ fighter_mk1: 1 })
    },
    corvette_1v1: {
      playerShipClass: 'corvette_mk1',
      allyFleet: makeFleet(),
      enemyFleet: makeFleet({ corvette_mk1: 1 })
    },
    corvette_1v3: {
      playerShipClass: 'corvette_mk1',
      allyFleet: makeFleet(),
      enemyFleet: makeFleet({ fighter_mk1: 3 })
    },
    frigate_1v1: {
      playerShipClass: 'frigate_mk1',
      allyFleet: makeFleet(),
      enemyFleet: makeFleet({ frigate_mk1: 1 })
    },
    destroyer_1v1: {
      playerShipClass: 'destroyer_mk1',
      allyFleet: makeFleet(),
      enemyFleet: makeFleet({ destroyer_mk1: 1 })
    },
    cruiser_1v1: {
      playerShipClass: 'cruiser_mk1',
      allyFleet: makeFleet(),
      enemyFleet: makeFleet({ cruiser_mk1: 1 })
    }
  };

  const LEGACY_MATCHUP_PRESETS = Object.assign({}, FORCE_QUICK_PRESETS, {
    fighters_3v1: {
      playerShipClass: 'fighter_mk1',
      allyFleet: makeFleet({ fighter_mk1: 2 }),
      enemyFleet: makeFleet({ corvette_mk1: 1 })
    },
    frigate_1v2_corvettes: {
      playerShipClass: 'frigate_mk1',
      allyFleet: makeFleet(),
      enemyFleet: makeFleet({ corvette_mk1: 2 })
    },
    destroyer_vs_2_frigates: {
      playerShipClass: 'destroyer_mk1',
      allyFleet: makeFleet(),
      enemyFleet: makeFleet({ frigate_mk1: 2 })
    },
    cruiser_vs_3_frigates: {
      playerShipClass: 'cruiser_mk1',
      allyFleet: makeFleet(),
      enemyFleet: makeFleet({ frigate_mk1: 3 })
    }
  });

  function formatShipClassWord(shipClass, plural, titleCase) {
    let word;
    if (shipClass === 'fighter_mk1') word = plural ? 'FIGHTERS' : 'FIGHTER';
    else if (shipClass === 'cruiser_mk1') word = plural ? 'CRUISERS' : 'CRUISER';
    else if (shipClass === 'destroyer_mk1') word = plural ? 'DESTROYERS' : 'DESTROYER';
    else if (shipClass === 'frigate_mk1') word = plural ? 'FRIGATES' : 'FRIGATE';
    else if (shipClass === 'bomber_mk1') word = plural ? 'BOMBERS' : 'BOMBER';
    else word = plural ? 'CORVETTES' : 'CORVETTE';
    if (!titleCase) return word;
    return word.charAt(0) + word.slice(1).toLowerCase();
  }

  function formatFleetBadgeText(fleet, prefixPlus, emptyLabel) {
    const parts = [];
    for (let i = 0; i < FLEET_CLASS_ORDER.length; i++) {
      const cls = FLEET_CLASS_ORDER[i];
      const cnt = (fleet && fleet[cls]) || 0;
      if (cnt > 0) {
        parts.push(`${cnt} ${formatShipClassWord(cls, cnt > 1, false)}`);
      }
    }
    if (parts.length === 0) return emptyLabel || 'NONE';
    const joined = parts.join(', ');
    return prefixPlus ? `+${joined}` : joined;
  }

  function formatYourTotalForceSummary(playerShipClass, allyFleet) {
    const base = `1 ${formatShipClassWord(playerShipClass, false, true)} (You)`;
    const extras = [];
    for (let i = 0; i < FLEET_CLASS_ORDER.length; i++) {
      const cls = FLEET_CLASS_ORDER[i];
      const cnt = (allyFleet && allyFleet[cls]) || 0;
      if (cnt > 0) {
        extras.push(`${cnt} ${formatShipClassWord(cls, cnt > 1, true)}`);
      }
    }
    return extras.length > 0 ? `${base} + ${extras.join(', ')}` : base;
  }

  function formatSkirmishLaunchLabel(cfg) {
    const pClass = cfg.playerShipClass || 'corvette_mk1';
    const allyFleet = normalizeFleetMap(cfg.allyFleet, ALLY_FLEET_MAX, false);
    const enemyFleet = normalizeFleetMap(cfg.enemyFleet, ENEMY_FLEET_MAX, true, 'corvette_mk1');
    const allyExtra = sumFleetMap(allyFleet);
    const pTotal = 1 + allyExtra;
    const eTotal = sumFleetMap(enemyFleet);

    const activeEnemyClasses = FLEET_CLASS_ORDER.filter((cls) => enemyFleet[cls] > 0);
    const singleEnemyClass = activeEnemyClasses.length === 1 ? activeEnemyClasses[0] : null;

    if (pTotal === 1 && eTotal === 1 && singleEnemyClass === pClass) {
      if (pClass === 'fighter_mk1') return 'LAUNCH 1v1 FIGHTER DUEL';
      if (pClass === 'cruiser_mk1') return 'LAUNCH 1v1 CRUISER BATTLE';
      if (pClass === 'destroyer_mk1') return 'LAUNCH 1v1 DESTROYER HUNT';
      if (pClass === 'frigate_mk1') return 'LAUNCH 1v1 FRIGATE BATTLE';
      if (pClass === 'bomber_mk1') return 'LAUNCH 1v1 BOMBER DUEL';
      return 'LAUNCH 1v1 CORVETTE CLASH';
    }

    if (pTotal === 1 && singleEnemyClass) {
      const rightTxt =
        eTotal > 1
          ? `${eTotal} ${formatShipClassWord(singleEnemyClass, true, false)}`
          : formatShipClassWord(singleEnemyClass, false, false);
      return `LAUNCH 1v${eTotal} ${formatShipClassWord(pClass, false, false)} vs ${rightTxt}`;
    }

    if (pTotal === 1) {
      return `LAUNCH 1v${eTotal} ${formatShipClassWord(pClass, false, false)} vs MIXED FORCE`;
    }

    return `LAUNCH ${pTotal}v${eTotal} FLEET BATTLE`;
  }

  /**
   * Classify any weapon into its Star Fleet Battles tactical role:
   * 'heavy' (LMB knockout) | 'tactical' (RMB playmaker) | 'ion' (blocked by shields) | 'steady' (arc auto-turret) | 'pd' (anti-fighter/missile)
   */
  function getWeaponSfbRole(w) {
    if (!w) return 'steady';
    if (w.isSecondaryBank) return 'secbank';
    if (w.isIon) return 'ion';
    if (
      w.id === 'cloak_field' ||
      w.id === 'mlrs_barrage' ||
      w.id === 'pincer_cruise' ||
      w.id === 'thermite_rockets' ||
      w.id === 'shield_disruptor' ||
      w.id === 'breacher_pod' ||
      w.id === 'mine_launcher' ||
      w.id === 'flechette_cannon' ||
      w.id === 'interceptor_missiles' ||
      w.id === 'gravity_vortex' ||
      w.id === 'repulsor_cone' ||
      w.id === 'wild_weasel' ||
      w.id === 'tractor_beam' ||
      w.id === 'spinal_siege' ||
      w.id === 'plasma_torpedo' ||
      w.id === 'hellbore' ||
      w.id === 'ppd_pulsar' ||
      w.id === 'missile_storm' ||
      w.id === 'drift_mine' ||
      w.isCloak ||
      w.isMine ||
      w.isDecoy ||
      w.isTractor ||
      w.isSpinalSiege ||
      w.isPlasmaTorpedo ||
      w.isHellbore ||
      w.isPpd ||
      w.isMissileStorm ||
      w.isVortexLauncher ||
      w.fireMode === 'cone_wave'
    ) {
      return 'tactical';
    }
    if (
      w.id === 'autocannon' ||
      w.id === 'shrapnel_cannon' ||
      w.id === 'flak_curtain' ||
      w.category === 'flak' ||
      w.category === 'shrapnel'
    ) {
      return 'pd';
    }
    if (
      w.id === 'railgun' ||
      w.id === 'heavy_railgun' ||
      w.id === 'photon_torpedo' ||
      w.id === 'heavy_lance' ||
      w.id === 'twin_cannon' ||
      w.id === 'airburst_howitzer' ||
      w.id === 'siege_torpedo' ||
      w.id === 'particle_lance' ||
      w.id === 'plasma_cannon' ||
      w.id === 'plasma_jet' ||
      w.id === 'plasma_mortar' ||
      w.id === 'assault_rockets' ||
      w.id === 'energy_orb'
    ) {
      return 'heavy';
    }
    return 'steady';
  }

  /**
   * Compute analytical combat & cycle metrics for any modular weapon definition.
   * Pure 1.0x shields on all non-Ion/non-specialist guns; heavy single hits punch thick armor.
   */
  function computeWeaponMetrics(w, shipDef) {
    if (!w) {
      return {
        dmgText: '0',
        dps: 0,
        dpsText: '0 DPS',
        rangeText: '0m',
        cycleText: '0.5s',
        energyPerSec: 0,
        energyRate: '0.5s CD',
        sfbRole: 'steady',
        roleBadge: 'STEADY · AUTO',
        multBadge: '1.0× SHD · STEADY',
        isEnergy: false,
        isUtility: false
      };
    }

    const sfbRole = getWeaponSfbRole(w);
    const usesSecCap = Boolean(shipDef && shipDef.usesSecondaryCapacitor);

    const roleBadge =
      sfbRole === 'secbank'
        ? 'MMB · SECONDARY BANK'
        : sfbRole === 'ion'
          ? 'ION · NO-SHIELD'
          : sfbRole === 'heavy'
            ? 'HEAVY · LMB'
            : sfbRole === 'tactical'
              ? 'TACTICAL · RMB'
              : sfbRole === 'pd'
                ? 'PD · AUTO'
                : 'STEADY · AUTO';
    const famId = w.weaponFamily || 'ordnance';
    const shdMultStr = `${(w.shieldDamageMult !== undefined ? w.shieldDamageMult : 1.0).toFixed(2).replace(/0$/, '')}× SHD`;
    const multBadge =
      sfbRole === 'secbank'
        ? `${(w.familyLabel || w.weaponSystem || 'SECONDARY').toUpperCase()} · ${shdMultStr} · ${
            w.secCapMode === 'continuous'
              ? `${w.secCapDrainPerSec || 32}%/s`
              : `${w.secCapCost || 20}%/TAP`
          }`
        : w.isCloak
          ? 'EXOTIC · STEALTH · +40% AMBUSH VOLLEY'
          : w.isDecoy
            ? 'EXOTIC · DECOY · MISSILE & LOCK BAIT'
            : w.isTractor
              ? 'EXOTIC · TRACTOR · LOCK & PULL'
              : w.isSpinalSiege
                ? 'EXOTIC · 1.2s BOW CHARGE · CAPITAL BEAM'
                : w.isPlasmaTorpedo
                  ? 'PLASMA · 1.3× SHD · DECAYS OVER RANGE · 220 PD HP'
                  : w.isHellbore
                    ? 'EXOTIC · ENVELOPING · HITS WEAKEST / DOWN SHIELD'
                    : w.isPpd
                      ? 'EXOTIC · 650–3400m · 1.35× SHD · 4 WAVES'
                      : w.isMissileStorm
                        ? 'ORDNANCE · 360° VLS · 32× SWARM · PD-SHOOTABLE'
                        : w.isShieldDisruptor
                          ? 'EXOTIC · SHIELD STRIPPER · 0.1× HULL'
                          : w.isBreacher
                            ? `ORDNANCE · ${(w.armorAblationMult || 2.4).toFixed(1)}× ARMOR STRIP · ${(w.shieldDamageMult || 0.8).toFixed(1)}× SHD`
                            : famId === 'ion'
                              ? `ION · ${Number(w.shieldDamageMult !== undefined ? w.shieldDamageMult : 0.2)}× SHD (BLOCKED) · -35% SLOW & SYSTEM FRY`
                              : famId === 'plasma'
                                ? w.quadBurnDamage > 0
                                  ? `PLASMA · 1.3× SHIELDS · +${w.quadBurnDamage} BURN DoT`
                                  : w.burnDps > 0
                                    ? `PLASMA · 1.3× SHIELDS · BURN CLOUD`
                                    : 'PLASMA · 1.3× SHIELDS · SHIELD BREAKER'
                                : famId === 'railgun'
                                  ? 'RAILGUN · 0.8× SHIELDS · HIGH ARMOR PEN'
                                  : famId === 'laser'
                                    ? 'LASER · 1.0× SHIELDS · INSTANT BEAM PRECISION'
                                    : famId === 'ballistic'
                                      ? w.id === 'twin_cannon'
                                        ? 'BALLISTIC · 0.85× SHIELDS · NAVAL AP SHELLS'
                                        : 'BALLISTIC · 0.75× SHIELDS · HIGH-VEL ANTI-CRAFT'
                                      : w.quadBurnDamage > 0
                                        ? `ORDNANCE · +${w.quadBurnDamage} BURN DoT · PD-SHOOTABLE`
                                        : w.interceptable
                                          ? 'ORDNANCE · 1.0× SHIELDS · PD-SHOOTABLE PAYLOAD'
                                          : 'ORDNANCE · 1.0× SHIELDS · EXPLOSIVE BLAST';

    // For Ion weapons (blocked by shields, reduced hull mult), report honest effective unshielded DPS
    const effDmgMult = w.isIon ? (w.hullDamageMult || 0.65) : 1.0;
    let dmgText = String(Math.round((w.damage || 0) * effDmgMult));
    let dps = 0;
    let dpsText = null;
    let isUtility = false;
    let cycleText = `${(w.cooldown || 0.5).toFixed(1)}s`;

    if (w.isDecoy) {
      isUtility = true;
      const life = (w.decoyDuration || 5.5).toFixed(1);
      dmgText = `DECOY ${life}s`;
      dpsText = 'MISSILE LURE';
      cycleText = `${(w.cooldown || 8.8).toFixed(1)}s CD`;
    } else if (w.isTractor) {
      isUtility = true;
      const hold = (w.tractorDuration || 4.2).toFixed(1);
      dmgText = `LOCK ${hold}s`;
      dpsText = 'PIN + DRAG';
      cycleText = `${(w.cooldown || 8.5).toFixed(1)}s CD`;
    } else if (w.isSpinalSiege) {
      const chg = w.chargeTime || 1.2;
      const d = w.damage || 460;
      dmgText = `${Math.round(d)} BEAM`;
      dps = d / Math.max(chg + (w.cooldown || 11.5), 0.1);
      cycleText = `${chg.toFixed(1)}s CHG · ${(w.cooldown || 11.5).toFixed(1)}s`;
    } else if (w.isPlasmaTorpedo) {
      const d = w.damage || 520;
      const burn = w.quadBurnDamage || 0;
      dmgText = burn > 0 ? `${Math.round(d)}+${burn}` : `${Math.round(d)} MAX`;
      dps = (d + burn) / Math.max(w.cooldown || 10.5, 0.1);
      cycleText = `${(w.cooldown || 10.5).toFixed(1)}s CD`;
    } else if (w.isHellbore) {
      const d = w.damage || 285;
      dmgText = `${Math.round(d)} ENV`;
      dps = d / Math.max(w.cooldown || 8.6, 0.1);
      cycleText = `${(w.cooldown || 8.6).toFixed(1)}s CD`;
    } else if (w.isPpd) {
      const cnt = w.ppdPulseCount || 4;
      const d = w.damage || 90;
      dmgText = `${Math.round(d)}×${cnt}`;
      dps = (d * cnt) / Math.max(w.cooldown || 10.2, 0.1);
      cycleText = `${(w.cooldown || 10.2).toFixed(1)}s CD`;
    } else if (w.isMissileStorm) {
      const cnt = w.burstCount || 32;
      const d = w.damage || 12;
      dmgText = `${Math.round(d)}×${cnt}`;
      dps = (d * cnt) / Math.max(w.cooldown || 11.2, 0.1);
      cycleText = `${(w.cooldown || 11.2).toFixed(1)}s CD`;
    } else if (w.isCloak) {
      isUtility = true;
      const dur = (w.cloakDuration || 6.5).toFixed(1);
      dmgText = `CLOAK ${dur}s`;
      dpsText = 'STEALTH';
      cycleText = `${(w.cooldown || 14).toFixed(1)}s CD`;
    } else if (w.fireMode === 'beam' || w.fireMode === 'tether') {
      const d = (w.damagePerSec || w.damage || 0) * effDmgMult;
      dmgText = `${Math.round(d)}/s`;
      if (w.isSecondaryBank && usesSecCap) {
        const capCfg = shipDef.secondaryCapacitorConfig || { max: 100, regenPerSec: 18, regenDelay: 0.7 };
        const capMax = capCfg.max || 100;
        const drain = Math.max(w.secCapDrainPerSec || 32, 1);
        const fireSec = capMax / drain;
        const fullCycle = fireSec + (capCfg.regenDelay || 0.7) + capMax / Math.max(capCfg.regenPerSec || 18, 1);
        dps = d * (fireSec / fullCycle);
        cycleText = `${drain}%/s CAP`;
      } else {
        dps = d;
        cycleText = `${(w.beamMaxDuration || 3.0).toFixed(1)}s BEAM`;
      }
    } else if (w.isVortexLauncher) {
      const d = w.damagePerSec || w.damage || 0;
      const vDur = w.vortexDuration || 2.3;
      const cycle = Math.max(w.cooldown || 1, 0.05);
      dmgText = `${Math.round(d)}/s`;
      dps = (d * vDur) / cycle;
      cycleText = `${cycle.toFixed(1)}s CD`;
    } else if (w.fireMode === 'rotary') {
      const minCd = Math.max(w.minCooldown || w.cooldown || 0.1, 0.02);
      const rawD = w.damage || 0;
      dmgText = String(Math.round(rawD));
      if (w.isSecondaryBank && usesSecCap) {
        const capCfg = shipDef.secondaryCapacitorConfig || { max: 100, regenPerSec: 18, regenDelay: 0.7 };
        const capMax = capCfg.max || 100;
        const drain = Math.max(w.secCapDrainPerSec || 38, 1);
        const fireSec = capMax / drain;
        const fullCycle = fireSec + (capCfg.regenDelay || 0.7) + capMax / Math.max(capCfg.regenPerSec || 18, 1);
        dps = (rawD / minCd) * (fireSec / fullCycle);
        cycleText = `${drain}%/s CAP`;
      } else if (w.magSize > 0) {
        const avgCd = ((w.cooldown || minCd) + minCd * 3) * 0.25;
        const magCycle = Math.max((w.magSize - 1) * avgCd + (w.reloadTime || 2.0), 0.1);
        dps = (rawD * w.magSize) / magCycle;
        cycleText = `${w.magSize}rd / ${(w.reloadTime || 2.0).toFixed(1)}s`;
      } else {
        dps = rawD / minCd;
        cycleText = `${minCd.toFixed(2)}s SPOOL`;
      }
    } else {
      const pellets = w.pelletCount && w.pelletCount > 1 ? w.pelletCount : 1;
      const burst = w.burstCount && w.burstCount > 1 ? w.burstCount : 1;
      const ticks =
        w.lanceTicks && w.lanceTicks > 1
          ? w.lanceTicks
          : w.airburstTicks && w.airburstTicks > 1
            ? w.airburstTicks
            : 1;
      const totalHits = pellets * burst * ticks;
      const rawDmg = (w.damage || 0) * effDmgMult;
      const baseDmg = Math.round(rawDmg);
      const burnBonus = w.quadBurnDamage || 0;
      if (pellets > 1) {
        dmgText = `${baseDmg}×${pellets}`;
      } else if (burst > 1) {
        dmgText = `${baseDmg}×${burst}`;
      } else if (ticks > 1) {
        dmgText = `${baseDmg}×${ticks}`;
      } else {
        dmgText = String(baseDmg);
      }
      if (burnBonus > 0) {
        dmgText += `+${burnBonus}`;
      }
      const charge = w.chargeTime || 0;
      const burstSpan =
        w.lanceTicks > 1
          ? (w.lanceTicks - 1) * (w.lanceBurstInterval || 0.14)
          : burst > 1
            ? (burst - 1) * (w.burstInterval || 0)
            : 0;
      if (w.isSecondaryBank && usesSecCap && w.secCapCadence > 0) {
        const capCfg = shipDef.secondaryCapacitorConfig || { max: 100, regenPerSec: 18, regenDelay: 0.7 };
        const capMax = capCfg.max || 100;
        const shotCost = Math.max(w.secCapCost || 20, 1);
        const cadence = Math.max(w.secCapCadence, 0.05);
        const tapsPerBar = Math.max(1, Math.floor(capMax / shotCost));
        const fireSec = tapsPerBar * cadence;
        const fullCycle = fireSec + (capCfg.regenDelay || 0.7) + (tapsPerBar * shotCost) / Math.max(capCfg.regenPerSec || 18, 1);
        dps = ((rawDmg * totalHits + burnBonus) * tapsPerBar) / fullCycle;
        cycleText = `${cadence.toFixed(2)}s TAP`;
      } else if (w.magSize > 0) {
        const shotCd = Math.max(w.cooldown || 0.15, 0.04);
        const relSec = w.reloadTime || 1.6;
        const magCycle = Math.max((w.magSize - 1) * shotCd + relSec, 0.1);
        dps = (rawDmg * totalHits * w.magSize + burnBonus * w.magSize) / magCycle;
        cycleText = `${w.magSize}rd / ${relSec.toFixed(1)}s`;
      } else {
        const cycle = Math.max(
          charge + (w.cooldown || 0.5) + (w.lanceTicks > 1 ? burstSpan : 0),
          burstSpan,
          0.05
        );
        dps = (rawDmg * totalHits + burnBonus) / cycle;
        cycleText = cycle < 0.25 ? `${cycle.toFixed(2)}s` : `${cycle.toFixed(1)}s CD`;
      }
    }

    if (w.isShieldDisruptor && !dpsText) {
      dpsText = `${Math.round(dps)} SHD/s`;
    }

    let rangeText;
    if (w.isMine) {
      rangeText = w.lobbedMine ? `LOB ${Math.round(w.range || 620)}m` : `MINE ${w.triggerRadius || 56}m`;
    } else if (w.range >= 9000) {
      rangeText = 'AREA';
    } else {
      rangeText = `${Math.round(w.range || 0)}m`;
    }

    return {
      dmgText,
      dps,
      dpsText: dpsText || `${Math.round(dps)} DPS`,
      rangeText,
      cycleText,
      energyPerSec: 0,
      energyRate: cycleText,
      sfbRole,
      roleBadge,
      multBadge,
      isEnergy: sfbRole === 'ion' || sfbRole === 'tactical',
      isUtility
    };
  }


  /**
   * Tactical HUD & 3-Tab Pre-Round Command Deck Controller.
   * Manages:
   * - 3-Tab Command Deck (1. MISSION w/ Launch, 2. WEAPONS w/ live Blueprints, 3. SUBSYSTEMS w/ Schematic & Stat Bars)
   * - ? GUIDE popover, unified Enemy Preset <select>, Quick Warship Preset <select>
   * - Shared Vector Blueprint Renderer for Fighter, Corvette, and Frigate
   * - Mixed-Fleet Force Builder (piloted ship + allied & enemy mixed ship steppers)
   * - In-Combat Multi-Ship Force Status, Convoy Escort Telemetry HUD & Warship [LMB]/[RMB]/[T] AUTO Strip
   */
  class HUDController {
    constructor() {
      this.hudLayer = document.getElementById('hud-layer');
      this.overlayTitle = document.getElementById('overlay-title');
      this.overlayPause = document.getElementById('overlay-pause');
      this.overlayEnd = document.getElementById('overlay-end');

      // Telemetry elements
      this.elSpeed = document.getElementById('hud-speed');
      this.elZoom = document.getElementById('hud-zoom');
      this.elRadarZoomBadge = document.getElementById('radar-zoom-badge');
      this._lastZoomBadgeText = '';
      this.elCoords = document.getElementById('hud-coords');
      this.elPlanetRow = document.getElementById('hud-planet-row');
      this.elAltitude = document.getElementById('hud-altitude');
      this.elGravity = document.getElementById('hud-gravity');
      this.elAtmosAlert = document.getElementById('hud-atmos-alert');

      // Player vitals
      this.elPlayerHullText = document.getElementById('player-hull-text');
      this.elPlayerHullFill = document.getElementById('player-hull-fill');
      this.elPlayerHullDrain = document.getElementById('player-hull-drain');
      this.elPlayerEnergyGroup = document.getElementById('player-energy-group');
      this.elPlayerEnergyText = document.getElementById('player-energy-text');
      this.elPlayerEnergyFill = document.getElementById('player-energy-fill');
      this.elPlayerShieldLabel = document.getElementById('player-shield-label');
      this.elReactorTag = document.getElementById('reactor-state-tag');
      this.elPlayerQuadRow = document.getElementById('player-quad-row');
      this.elPlayerShieldCanvas = document.getElementById('player-shield-canvas');
      this.elPlayerQuadSummary = document.getElementById('player-quad-summary');
      this.elPlayerQuadState = document.getElementById('player-quad-state');

      // Subsystem chips
      this.elShieldChip = document.getElementById('status-shield');
      this.elShieldName = document.getElementById('status-shield-name');
      this.elShieldState = document.getElementById('status-shield-state');
      this.elCtrlQ = document.getElementById('hud-ctrl-q');
      this.elCtrlMmb = document.getElementById('hud-ctrl-mmb');
      this.elCtrlT = document.getElementById('hud-ctrl-t');
      this.elCtrlV = document.getElementById('hud-ctrl-v');
      this.elBoostChip = document.getElementById('status-boost');
      this.elBoostState = document.getElementById('status-boost-state');

      // Multi-ship Force Status + Enemy telemetry + Pass 1 & Pass 2 Tactical Controls
      this.elBtnToggleArcs = document.getElementById('btn-toggle-arcs');
      this.elBtnToggleKeys = document.getElementById('btn-toggle-keys');
      this.elControlsBar = document.getElementById('hud-controls-bar');
      this.elCombatGuide = document.getElementById('hud-combat-guide');
      this.elBtnCloseCombatGuide = document.getElementById('btn-close-combat-guide');
      if (this.elBtnCloseCombatGuide) {
        this.elBtnCloseCombatGuide.addEventListener('click', (e) => {
          e.stopPropagation();
          if (this.callbacks && this.callbacks.onToggleKeys) {
            this.callbacks.onToggleKeys();
          } else {
            this.setControlsBarVisible(false);
          }
        });
      }
      this.elTacticalPauseBanner = document.getElementById('tactical-pause-banner');
      this.elEnemyLockTag = document.getElementById('enemy-lock-tag');
      this.elFleetOrdersBar = document.getElementById('fleet-orders-bar');
      this.elFleetOrderBtns = this.elFleetOrdersBar
        ? Array.from(this.elFleetOrdersBar.querySelectorAll('.fleet-order-btn'))
        : [];
      this.elForceRow = document.getElementById('force-status-row');
      this.elForceHostiles = document.getElementById('force-hostiles');
      this.elForceAllies = document.getElementById('force-allies');
      this.elForceUnion = document.getElementById('force-union');
      this.elEnemyName = document.getElementById('enemy-name');
      this.elEnemyLoadout = document.getElementById('enemy-loadout-text');
      this.elEnemySubsystems = document.getElementById('enemy-subsystems-text');
      this.elEnemyAspect = document.getElementById('enemy-aspect');
      this.elEnemyHullText = document.getElementById('enemy-hull-text');
      this.elEnemyHullFill = document.getElementById('enemy-hull-fill');
      this.elEnemyHullDrain = document.getElementById('enemy-hull-drain');
      this.elEnemyShieldRow = document.getElementById('enemy-shield-row');
      this.elEnemyEnergyText = document.getElementById('enemy-energy-text');
      this.elEnemyEnergyFill = document.getElementById('enemy-energy-fill');
      this.elEnemyRange = document.getElementById('enemy-range');
      this.elEnemyState = document.getElementById('enemy-state');
      this.elEnemyArmorRow = document.getElementById('enemy-armor-row');
      this.elEnemyArmorCanvas = document.getElementById('enemy-armor-canvas');
      this.elEnemyArmorSummary = document.getElementById('enemy-armor-summary');
      this.elEnemySysAlerts = document.getElementById('enemy-sys-alerts');

      // Aravel 4-Faction Command Deck Controls
      this.elPickerPlayerFaction = document.getElementById('picker-player-faction');
      this.elPickerEnemyFaction = document.getElementById('picker-enemy-faction');
      this.elPickerUnionPresence = document.getElementById('picker-union-presence');
      this.elPlayerFactionMeta = document.getElementById('player-faction-meta');
      this.elEnemyFactionMeta = document.getElementById('enemy-faction-meta');
      this.elChkUnlockAllWeapons = document.getElementById('chk-unlock-all-weapons');
      this.elArsenalFilterLabel = document.getElementById('arsenal-filter-label');
      this.playerFaction = 'treaty';
      this.enemyFaction = 'concord';
      this.unionPresence = 'none';
      this.unlockAllWeapons = false;

      // Weapon strip container
      this.elWeaponSlots = document.getElementById('weapon-slots');
      this.weaponSlotRefs = [];
      this.corvetteHudRefs = null;

      // Convoy Telemetry HUD & Sector Radar
      this.elConvoyHud = document.getElementById('convoy-hud');
      this.elConvoySideBadge = document.getElementById('convoy-side-badge');
      this.elConvoyRaidScore = document.getElementById('convoy-raid-score');
      this.elConvoyWaveBadge = document.getElementById('convoy-wave-badge');
      this.elConvoyEtaLabel = document.getElementById('convoy-eta-label');
      this.elConvoyEta = document.getElementById('convoy-eta');
      this.elConvoyProgressFill = document.getElementById('convoy-progress-fill');
      this.elConvoyProgressPct = document.getElementById('convoy-progress-pct');
      this.elConvoyFreighterPips = document.getElementById('convoy-freighter-pips');
      this.elRadarPanel = document.getElementById('sector-radar-panel');
      this.elRadarCanvas = document.getElementById('sector-radar');
      this.elRadarRangeLabel = document.getElementById('radar-range-label');
      this.freighterPipRefs = [];

      // Command Deck Navigation & Guide Popover
      this.elTopbarHullTag = document.getElementById('topbar-hull-tag');
      this.elCommandTabs = document.getElementById('command-tabs');
      this.elTabPanels = {
        campaign: document.getElementById('tab-campaign'),
        mission: document.getElementById('tab-mission'),
        weapons: document.getElementById('tab-weapons'),
        subsystems: document.getElementById('tab-subsystems')
      };

      // Front Door Title Screen, 3-Faction Contract Picker & Aptitude Test HUD
      this.overlayLanding = document.getElementById('overlay-landing');
      this.overlayContract = document.getElementById('overlay-faction-contract');
      this.overlaySortieBrief = document.getElementById('overlay-sortie-brief');
      this.elEnemyReactorLabel = document.getElementById('enemy-reactor-label');
      this.elAptitudeHud = document.getElementById('aptitude-hud');
      this.elBtnHudPause = document.getElementById('btn-hud-pause');
      this.elBtnDeckBackTitle = document.getElementById('btn-deck-back-title');
      this.campaignStep = 'map'; // 'map' | 'ready'
      this.refitMode = 'preset'; // 'preset' | 'hardpoints'
      this.selectedFighterPreset = 'assault_striker';
      this._contractReturnTarget = 'landing';
      this._landingControlsBound = false;

      // Phase 2, 3 & 4: Aravel System Campaign Map, Drydock & Debrief DOM Refs
      this.campaign = null;
      this.campaignSelectedSectorId = 'osteron';
      this.campaignHoveredSectorId = null;
      this.campaignDrawerView = 'briefing';
      this.campaignShowLanes = false;
      this.campaignMapAnimTime = 0;
      this._lastScreenWasCampaign = false;
      this._lastInstalledModName = null;
      this.elCampaignCanvas = document.getElementById('campaign-map-canvas');
      this.elCampObjBanner = document.getElementById('campaign-objective-banner');
      this.elCampObjCode = document.getElementById('camp-obj-code');
      this.elCampObjText = document.getElementById('camp-obj-text');
      this.elEndCardShell = document.getElementById('end-card-shell');
      this.elEndCampaignRadio = document.getElementById('end-campaign-radio');
      this.elEndCampaignDebrief = document.getElementById('end-campaign-debrief');
      this.elEndFieldModPicker = document.getElementById('end-field-mod-picker');
      this.elBtnChangeLoadout = document.getElementById('btn-change-loadout');
      this.elBtnRestartMatch = document.getElementById('btn-restart-match');
      this.elBtnGuide = document.getElementById('btn-toggle-guide');
      this.elBtnCloseGuide = document.getElementById('btn-close-guide');
      this.elGuidePopover = document.getElementById('guide-popover');
      this.elBtnLogs = document.getElementById('btn-toggle-logs');
      this.elBtnCloseLogs = document.getElementById('btn-close-logs');
      this.elLogsPopover = document.getElementById('logs-popover');
      this.elTopbarLogsCount = document.getElementById('topbar-logs-count');
      this.elTopbarVersionTag = document.getElementById('topbar-version-tag');
      if (this.elTopbarVersionTag && HB.VERSION) {
        this.elTopbarVersionTag.textContent = `v${HB.VERSION.semver}`;
        this.elTopbarVersionTag.title = `Build ${HB.VERSION.tag} (${HB.VERSION.date})`;
      }
      this.elPauseVersionTag = document.getElementById('pause-version-tag');
      if (this.elPauseVersionTag && HB.VERSION) {
        this.elPauseVersionTag.textContent = `BUILD ${HB.VERSION.tag}`;
        this.elPauseVersionTag.title = `Released ${HB.VERSION.date}`;
      }
      this.elGlobalVersionStamp = document.getElementById('global-version-stamp');
      if (this.elGlobalVersionStamp && HB.VERSION) {
        this.elGlobalVersionStamp.textContent = `v${HB.VERSION.semver}`;
        this.elGlobalVersionStamp.title = `Build ${HB.VERSION.tag} (${HB.VERSION.date})`;
      }
      this.elTopbarLogsDirDot = document.getElementById('topbar-logs-dir-dot');
      this.elLogsFolderBadge = document.getElementById('logs-folder-badge');
      this.elLogsFolderLabel = document.getElementById('logs-folder-label');
      this.elBtnLogsLinkFolder = document.getElementById('btn-logs-link-folder');
      this.elBtnLogsSyncFolder = document.getElementById('btn-logs-sync-folder');
      this.elBtnLogsUnlinkFolder = document.getElementById('btn-logs-unlink-folder');
      this.elLogsPopStatus = document.getElementById('logs-pop-status');
      this.elLogsPopList = document.getElementById('logs-pop-list');
      this.elBtnLogsCopyLatest = document.getElementById('btn-logs-copy-latest');
      this.elBtnLogsDownloadAll = document.getElementById('btn-logs-download-all');
      this.elBtnLogsGithubLatest = document.getElementById('btn-logs-github-latest');
      this.elBtnLogsClear = document.getElementById('btn-logs-clear');
      this.elEndTelemetryBox = document.getElementById('end-telemetry-box');
      this.elEndTelemetryTitle = document.getElementById('end-telemetry-title');
      this.elEndTelemetryCount = document.getElementById('end-telemetry-count');
      this.elEndTelemetryNote = document.getElementById('end-telemetry-note');
      this.elBtnEndFolderAction = document.getElementById('btn-end-folder-action');
      this.elBtnCopyMatchLog = document.getElementById('btn-copy-match-log');
      this.elBtnExportAllLogs = document.getElementById('btn-export-all-logs');
      this.elBtnGithubFeedback = document.getElementById('btn-github-feedback');

      // Tab 1: Unified 3-Step Mission Deck & Readiness Card
      this.elPickerMissionType = document.getElementById('picker-mission-type');
      this.elConvoyRouteStrip = document.getElementById('convoy-route-strip');
      this.elSiegeOptionsStrip = document.getElementById('siege-options-strip');
      this.elPickerSiegeSide = document.getElementById('picker-siege-side');
      this.elPickerSiegeDuration = document.getElementById('picker-siege-duration');
      this.elSurvivalOptionsStrip = document.getElementById('survival-options-strip');
      this.elPickerSurvivalMode = document.getElementById('picker-survival-mode');
      this.elPickerSurvivalIntensity = document.getElementById('picker-survival-intensity');
      this.elPickerPlayerHull = document.getElementById('picker-player-hull');
      this.elPilotingHullSub = document.getElementById('piloting-hull-sub');
      this.elSkirmishAllySection = document.getElementById('skirmish-ally-section');
      this.elAllyShipsSubLabel = document.getElementById('ally-ships-sub-label');
      this.elConvoyAllyRoster = document.getElementById('convoy-ally-roster');
      this.elSkirmishEnemySection = document.getElementById('skirmish-enemy-section');
      this.elEnemyShipsSubLabel = document.getElementById('enemy-ships-sub-label');
      this.elConvoyEnemyRoster = document.getElementById('convoy-enemy-roster');
      this.elPickerAllyFleet = document.getElementById('picker-ally-fleet');
      this.elPickerEnemyFleet = document.getElementById('picker-enemy-fleet');
      this._renderFleetStepperRows();
      this.elBtnResetAllies = document.getElementById('btn-reset-allies');
      this.elYourForceCountBadge = document.getElementById('your-force-count-badge');
      this.elEnemyForceCountBadge = document.getElementById('enemy-force-count-badge');
      this.elPickerArena = document.getElementById('picker-arena');
      this.elPickerConvoySide = document.getElementById('picker-convoy-side');
      this.elPickerConvoyDuration = document.getElementById('picker-convoy-duration');
      this.elConvoyObjectiveLine = document.getElementById('convoy-objective-line');
      this.elEnemyPresetBar = document.getElementById('enemy-preset-bar');
      this.elEnemyPresetLabel = document.getElementById('enemy-preset-label');
      this.elSelectEnemyPreset = document.getElementById('select-enemy-preset');

      this.elFleetMatchupCanvas = document.getElementById('fleet-matchup-canvas');
      this.elMatchupBalancePill = document.getElementById('matchup-balance-pill');
      this.elPowerLabelAlly = document.getElementById('power-label-ally');
      this.elPowerLabelRatio = document.getElementById('power-label-ratio');
      this.elPowerLabelEnemy = document.getElementById('power-label-enemy');
      this.elFleetPowerFillAlly = document.getElementById('fleet-power-fill-ally');
      this.elPickerAllyAiDifficulty = document.getElementById('picker-ally-ai-difficulty');
      this.elPickerEnemyAiDifficulty = document.getElementById('picker-enemy-ai-difficulty');
      this.elSelectAllyAiLevel = document.getElementById('select-ally-ai-level');
      this.elSelectEnemyAiLevel = document.getElementById('select-enemy-ai-level');
      this.elEnemySkillBadge = document.getElementById('enemy-skill-badge');
      this.elBtnStartMatch = document.getElementById('btn-start-match');

      // Tab 2: Weapons (Fighter + Warships + Live Reactor Load Bar)
      this.elWeaponsReactorLoad = document.getElementById('weapons-reactor-load');
      this.elFighterPanel = document.getElementById('fighter-refit-panel');
      this.elFighterBlueprint = document.getElementById('fighter-blueprint');
      this.elWeaponArmory = document.getElementById('weapon-armory-grid');
      this.elEquippedPrimaryInfo = document.getElementById('equipped-primary-info');
      this.elEquippedSecondaryInfo = document.getElementById('equipped-secondary-info');
      this.elFighterWeaponDetail = document.getElementById('fighter-weapon-detail');

      this.elCorvettePanel = document.getElementById('corvette-refit-panel');
      this.elCorvettePresetSelect = document.getElementById('corvette-preset-select');
      this.elBlueprintCanvas = document.getElementById('corvette-blueprint');
      this.elBlueprintLegend = document.getElementById('blueprint-legend');
      this.elChkMirrorPairs = document.getElementById('chk-mirror-pairs');
      this.elWarshipBatteryTabs = document.getElementById('warship-battery-tabs');
      this.elBtnSyncBattery = document.getElementById('btn-sync-whole-battery');
      this.elInspectorTitle = document.getElementById('inspector-mount-title');
      this.elInspectorSub = document.getElementById('inspector-mount-sub');
      this.elInspectorChannels = document.getElementById('inspector-channel-pills');
      this.elInspectorWeapons = document.getElementById('inspector-weapon-list');
      this.elWarshipWeaponDetail = document.getElementById('warship-weapon-detail');
      this.batteryEditMode = true;
      this.previewWeaponId = null;

      // Tab 3: Subsystems (Live Schematic + 6 Stat Bars + 4 Sidegrade Groups)
      this.elSubsystemsHullHeading = document.getElementById('subsystems-hull-heading');
      this.elSubsystemsFitTag = document.getElementById('subsystems-fit-tag');
      this.elSubsystemsCanvas = document.getElementById('subsystems-ship-canvas');
      this.elSubsystemsStatBars = document.getElementById('subsystems-stat-bars');
      this.elPickerSubsystems = document.getElementById('picker-subsystems');

      // Refit & Command Deck State (Default: 1v1 Fighter Duel)
      this.activeTab = 'mission'; // 'mission' | 'weapons' | 'subsystems'
      this.guideOpen = false;
      this.logsOpen = false;
      this.telemetry = null;
      this._telemetryBound = false;
      this._logsClearArmed = false;
      this.controlsBarVisible = true;
      this.gameMode = 'skirmish'; // 'skirmish' | 'convoy' | 'siege' | 'survival'
      this.arenaMode = 'asteroids'; // 'asteroids' | 'open' | 'planet'
      this.convoySide = 'escort'; // 'escort' | 'raid'
      this.convoyHull = 'corvette_mk1'; // 'fighter_mk1' | 'corvette_mk1' | 'frigate_mk1'
      this.convoyDuration = '3m'; // '3m' | '10m'
      this.convoyArena = 'asteroids'; // 'asteroids' | 'planet'
      this.siegeSide = 'defense'; // 'defense' | 'offense'
      this.siegeDuration = '3m'; // '3m' | '5m'
      this.survivalMode = 'gauntlet'; // 'gauntlet' | 'endless'
      this.survivalIntensity = 'standard'; // 'standard' | 'brutal'
      this.allyAiDifficulty = 'veteran'; // 'rookie' | 'veteran' | 'ace'
      this.enemyAiDifficulty = 'veteran'; // 'rookie' | 'veteran' | 'ace'
      this.aiDifficulty = this.enemyAiDifficulty;

      // Mixed-Fleet Skirmish Force Builder State
      this.playerShipClass = 'fighter_mk1';
      this.allyFleet = makeFleet();
      this.enemyFleet = makeFleet({ fighter_mk1: 1 });
      this.matchupMode = 'fighter_1v1';
      this.selectedPrimary = 'autocannon';
      this.selectedSecondary = 'assault_rockets';
      this.selectedFighterMountId = 'wing_port';
      this.hoveredFighterMountId = null;
      this.inspectedFighterWeaponId = 'autocannon';
      this.inspectedWarshipWeaponId = null;

      this.enemyPreset = 'random';
      this.enemyCorvettePreset = 'random';
      this.enemyFrigatePreset = 'random';
      this.enemyDestroyerPreset = 'random';
      this.enemyCruiserPreset = 'random';

      this.selectedSubsystems = HB.Data.normalizeSubsystems
        ? HB.Data.normalizeSubsystems()
        : { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'standard' };
      this.corvetteMounts = HB.Data.cloneCorvettePresetMounts
        ? HB.Data.cloneCorvettePresetMounts('escort_picket')
        : {};
      this.corvettePreset = 'escort_picket';
      this.frigateMounts = HB.Data.cloneFrigatePresetMounts
        ? HB.Data.cloneFrigatePresetMounts('aegis_line')
        : {};
      this.frigatePreset = 'aegis_line';
      this.destroyerMounts = HB.Data.cloneDestroyerPresetMounts
        ? HB.Data.cloneDestroyerPresetMounts('pincer_hunter')
        : {};
      this.destroyerPreset = 'pincer_hunter';
      this.cruiserMounts = HB.Data.cloneCruiserPresetMounts
        ? HB.Data.cloneCruiserPresetMounts('line_breaker')
        : {};
      this.cruiserPreset = 'line_breaker';
      this.bomberMounts = HB.Data.cloneBomberPresetMounts
        ? HB.Data.cloneBomberPresetMounts('thermite_striker')
        : {};
      this.bomberPreset = 'thermite_striker';
      this.selectedMountByHull = {
        corvette_mk1: 'bow_port',
        frigate_mk1: 'broad_port',
        destroyer_mk1: 'prow_port',
        cruiser_mk1: 'broad_port',
        bomber_mk1: 'nose_gun'
      };
      this.selectedMountId = 'bow_port';
      this.hoveredMountId = null;
      this.mirrorPairs = true;
      this.autoSafetyFloor = 0.25;

      this.weaponCardMap = {};
      this.subsystemGroupRefs = {};
      this.statBarRefs = null;
      this.callbacks = {};

      // End screen elements (6-stat breakdown)
      this.elEndEyebrow = document.getElementById('end-eyebrow');
      this.elEndHeading = document.getElementById('end-heading');
      this.elEndSummary = document.getElementById('end-summary-line');
      this.elStatDuration = document.getElementById('stat-duration');
      this.elStatDamageDealt = document.getElementById('stat-damage-dealt');
      this.elStatShieldDrained = document.getElementById('stat-shield-drained');
      this.elStatShieldBlocked = document.getElementById('stat-shield-blocked');
      this.elStatMissilesShot = document.getElementById('stat-missiles-shot');
      this.elStatFleetSurvivors = document.getElementById('stat-fleet-survivors');

      if (HB.Sprites && HB.Sprites.onReady) {
        HB.Sprites.onReady(() => {
          this.redrawAllBlueprints();
        });
      }
    }

    drawShipBlueprintCanvas(canvas, hullId, options) {
      drawShipBlueprintCanvas(canvas, hullId, options);
    }

    setControlsBarVisible(visible) {
      this.controlsBarVisible = Boolean(visible);
      if (this.elCombatGuide) {
        this.elCombatGuide.classList.toggle('hidden', !this.controlsBarVisible);
        if (this.elControlsBar) {
          this.elControlsBar.classList.add('hidden');
        }
      } else if (this.elControlsBar) {
        this.elControlsBar.classList.toggle('hidden', !this.controlsBarVisible);
      }
      if (this.elBtnToggleKeys) {
        this.elBtnToggleKeys.classList.toggle('active', this.controlsBarVisible);
        this.elBtnToggleKeys.setAttribute('aria-pressed', this.controlsBarVisible ? 'true' : 'false');
      }
    }

    _normalizeShipClass(shipClass) {
      if (
        shipClass === 'fighter_mk1' ||
        shipClass === 'frigate_mk1' ||
        shipClass === 'destroyer_mk1' ||
        shipClass === 'cruiser_mk1' ||
        shipClass === 'bomber_mk1'
      ) {
        return shipClass;
      }
      return 'corvette_mk1';
    }

    _resolveMatchingPresetId(quickOnly) {
      const table = quickOnly ? FORCE_QUICK_PRESETS : LEGACY_MATCHUP_PRESETS;
      const keys = Object.keys(table);
      for (let i = 0; i < keys.length; i++) {
        const k = keys[i];
        const p = table[k];
        if (
          p.playerShipClass === this.playerShipClass &&
          fleetsEqual(p.allyFleet, this.allyFleet) &&
          fleetsEqual(p.enemyFleet, this.enemyFleet)
        ) {
          return k;
        }
      }
      return null;
    }

    _getActivePlayerHullId() {
      if (this.gameMode === 'convoy') {
        return this._normalizeShipClass(this.convoyHull);
      }
      return this._normalizeShipClass(this.playerShipClass);
    }

    _isWarshipHull(hullId) {
      const id = hullId || this._getActivePlayerHullId();
      // Mount-based hulls (configurable per-mount weapons & fire groups)
      return (
        id === 'corvette_mk1' ||
        id === 'frigate_mk1' ||
        id === 'destroyer_mk1' ||
        id === 'cruiser_mk1' ||
        id === 'bomber_mk1'
      );
    }

    _getActiveWarshipMountsMap(hullId) {
      const id = hullId || this._getActivePlayerHullId();
      if (id === 'bomber_mk1') return this.bomberMounts;
      if (id === 'cruiser_mk1') return this.cruiserMounts;
      if (id === 'destroyer_mk1') return this.destroyerMounts;
      return id === 'frigate_mk1' ? this.frigateMounts : this.corvetteMounts;
    }

    _getEnemyForceKind() {
      const primaryCls = getPrimaryEnemyClass(this.enemyFleet);
      if (primaryCls === 'cruiser_mk1') return 'cruiser';
      if (primaryCls === 'destroyer_mk1') return 'destroyer';
      if (primaryCls === 'frigate_mk1') return 'frigate';
      if (primaryCls === 'corvette_mk1') return 'corvette';
      if (primaryCls === 'bomber_mk1') return 'bomber';
      return 'fighter';
    }

    _getHullTagText(hullId) {
      if (hullId === 'fighter_mk1') return 'KESTREL · FIGHTER';
      if (hullId === 'bomber_mk1') return 'HARRIER · BOMBER';
      if (hullId === 'cruiser_mk1') return 'SOVEREIGN · CRUISER';
      if (hullId === 'destroyer_mk1') return 'VALKYRIE · DESTROYER';
      if (hullId === 'frigate_mk1') return 'AEGIS · FRIGATE';
      return 'VANGUARD · CORVETTE';
    }

    _getFamilyBadgeHtml(weaponDef) {
      if (!weaponDef) return '';
      const fam = weaponDef.weaponFamily || 'ordnance';
      const label = weaponDef.familyLabel || fam.toUpperCase();
      return `<span class="dmg-pill fam-chip pill-fam-${fam}">${label}</span>`;
    }

    _getDamagePillHtml(weaponDef, isFighter) {
      if (!weaponDef) return '';
      const fam = weaponDef.weaponFamily || 'ordnance';
      const label = weaponDef.familyLabel || fam.toUpperCase();
      if (isFighter) {
        if (fam === 'ion') return '<span class="dmg-pill pill-fam-ion">ION · NO-SHD</span>';
        if (fam === 'plasma') return '<span class="dmg-pill pill-fam-plasma">PLASMA · 1.3×</span>';
        if (fam === 'ballistic') return '<span class="dmg-pill pill-fam-ballistic">BALLISTIC</span>';
        return `<span class="dmg-pill pill-fam-${fam}">${label}</span>`;
      }
      if (fam === 'ion') return '<span class="dmg-pill pill-fam-ion">ION · NO-SHIELD</span>';
      if (fam === 'plasma') return '<span class="dmg-pill pill-fam-plasma">PLASMA · 1.3× SHD</span>';
      if (fam === 'railgun') return '<span class="dmg-pill pill-fam-railgun">RAILGUN · PIERCE</span>';
      if (fam === 'laser') return '<span class="dmg-pill pill-fam-laser">LASER · BEAM</span>';
      if (fam === 'ballistic') return '<span class="dmg-pill pill-fam-ballistic">BALLISTIC</span>';
      if (fam === 'exotic') return '<span class="dmg-pill pill-fam-exotic">EXOTIC</span>';
      return '<span class="dmg-pill pill-fam-ordnance">ORDNANCE</span>';
    }

    _formatPickerStats(w, shipDef) {
      const m = computeWeaponMetrics(w, shipDef);
      const cycStr = m.cycleText.replace(/\s*CD$/, '');
      if (m.isUtility) {
        return `<span class="opt-dps opt-dps-util">${m.dpsText}</span><span class="opt-sub">· ${cycStr}</span>`;
      }
      const dpsVal = Math.round(m.dps || 0);
      const usesSec = Boolean(shipDef && shipDef.usesSecondaryCapacitor);
      if (w.isSecondaryBank && usesSec) {
        const capTag =
          w.secCapMode === 'continuous'
            ? `${w.secCapDrainPerSec || 32}%/s`
            : `${w.secCapCost || 20}%/tap`;
        return `<span class="opt-dps">${dpsVal} DPS</span><span class="opt-sub">· ${capTag}</span>`;
      }
      if (w.fireMode === 'beam' || w.fireMode === 'tether') {
        const dur = (w.beamMaxDuration || 3.0).toFixed(1);
        return `<span class="opt-dps">${dpsVal} DPS</span><span class="opt-sub">· ${dur}s</span>`;
      }
      if (w.magSize > 0) {
        return `<span class="opt-dps">${dpsVal} DPS</span><span class="opt-sub">· ${w.magSize}rd</span>`;
      }
      if (w.isShieldDisruptor) {
        return `<span class="opt-dps">${dpsVal} SHD/s</span><span class="opt-sub">· ${m.dmgText}/${cycStr}</span>`;
      }
      return `<span class="opt-dps">${dpsVal} DPS</span><span class="opt-sub">· ${m.dmgText}/${cycStr}</span>`;
    }

    _formatSlotCost(w) {
      if (w.fireMode === 'beam' || w.fireMode === 'tether') {
        return w.navalRole ? w.navalRole : 'HEAT BEAM';
      }
      return w.navalRole ? w.navalRole : 'SALVO';
    }

    _formatRangeLabel(w) {
      if (w.isCloak) return `REVEAL ${w.cloakRevealRadius || w.range || 220}m`;
      if (w.isMine) return `${w.maxActiveMines || 3} MAX · ${w.triggerRadius || 72}m`;
      if (w.range >= 9000) return 'AREA';
      return `${Math.round(w.range || 0)}m`;
    }

    _formatRegenRate(rate) {
      return Number.isInteger(rate) ? String(rate) : rate.toFixed(1);
    }

    _createPopover({ toggleBtn, closeBtn, panel, isOpen, setOpen }) {
      if (toggleBtn) {
        toggleBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          setOpen(!isOpen());
        });
      }
      if (closeBtn) {
        closeBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          setOpen(false);
        });
      }
      document.addEventListener('click', (e) => {
        if (
          isOpen() &&
          panel &&
          !panel.contains(e.target) &&
          (!toggleBtn || !toggleBtn.contains(e.target))
        ) {
          setOpen(false);
        }
      });
      document.addEventListener('keydown', (e) => {
        if (isOpen() && e.code === 'Escape') {
          setOpen(false);
        }
      });
    }

    _bindSegmented(container, opts) {
      if (!container) return;
      const boundKey = opts.boundKey;
      if (boundKey && this[boundKey]) return;
      const selector = opts.selector || '.seg-btn';
      const dataKey = opts.dataKey;
      const btns = container.querySelectorAll(selector);
      const curVal = opts.getValue();
      btns.forEach((btn) => {
        btn.classList.toggle('selected', btn.dataset[dataKey] === curVal);
        btn.addEventListener('click', () => {
          if (opts.skipDisabled && btn.disabled) return;
          const raw = btn.dataset[dataKey];
          const next = opts.normalize ? opts.normalize(raw) : raw;
          if (opts.syncSelectedOnClick) {
            btns.forEach((b) => b.classList.toggle('selected', b === btn));
          }
          opts.onSelect(next, btn, btns);
        });
      });
      if (boundKey) this[boundKey] = true;
    }

    _weaponOptionHtml(w, opts) {
      const o = opts || {};
      const displayName = w.name.replace(/^MK-I+\s+/i, '');
      const statsLabel = this._formatPickerStats(w, o.shipDef);
      const rightHtml = o.withTriggerBadges
        ? `<span class="picker-opt-right">
                  <span class="trigger-badges"></span>
                  <span class="picker-opt-stats">${statsLabel}</span>
                </span>`
        : `<span class="picker-opt-stats">${statsLabel}</span>`;
      return `
              <div class="picker-opt-top">
                <span class="picker-opt-name">
                  <span class="weapon-swatch" style="background:${w.color}"></span>
                  <span>${displayName}</span>
                  ${this._getFamilyBadgeHtml(w)}
                </span>
                ${rightHtml}
              </div>
              <div class="picker-opt-meta">
                <span class="picker-opt-role">${w.roleLabel}</span>
                <span class="picker-opt-range">${this._formatRangeLabel(w, o.shipDef)}</span>
              </div>
            `;
    }

    _buildPickerGroup(title, headerClass, list, opts) {
      const o = opts || {};
      if (o.skipEmpty && (!list || list.length === 0)) return null;
      const grp = document.createElement('div');
      grp.className = 'picker-subgroup';

      const header = document.createElement('div');
      header.className = `picker-subgroup-header ${headerClass}`;
      header.innerHTML = `<span>${title}</span><span>${list.length}</span>`;
      grp.appendChild(header);

      const listEl = document.createElement('div');
      listEl.className = 'picker-list';

      list.forEach((w) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        const extraClass = o.getExtraClass ? o.getExtraClass(w) : '';
        btn.className = extraClass ? `picker-option ${extraClass}` : 'picker-option';
        btn.dataset.weaponId = w.id;
        btn.title = `${w.name} — ${w.summary}`;
        btn.innerHTML = this._weaponOptionHtml(w, {
          shipDef: o.shipDef,
          withTriggerBadges: o.withTriggerBadges
        });
        if (o.onButton) o.onButton(w, btn);

        if (o.onInspect) {
          btn.addEventListener('mouseenter', () => o.onInspect(w));
          btn.addEventListener('focus', () => o.onInspect(w));
        }
        if (o.onSelect) {
          btn.addEventListener('click', () => o.onSelect(w));
        }
        if (o.onContextMenu) {
          btn.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            e.stopPropagation();
            o.onContextMenu(w, e);
          });
        }
        listEl.appendChild(btn);
      });

      grp.appendChild(listEl);
      return grp;
    }

    _renderFleetStepperRows() {
      const specs = [
        { container: this.elPickerAllyFleet, fleet: 'ally', dotPrefix: 'dot-', ariaAdj: 'allied' },
        { container: this.elPickerEnemyFleet, fleet: 'enemy', dotPrefix: 'dot-enemy-', ariaAdj: 'enemy' }
      ];
      for (let s = 0; s < specs.length; s++) {
        const { container, fleet, dotPrefix, ariaAdj } = specs[s];
        if (!container) continue;
        // Skip if already populated (e.g., static fallback markup still present in index.html)
        if (typeof container.querySelector === 'function' && container.querySelector('.fleet-stepper-row')) {
          continue;
        }
        if (container.children && container.children.length > 0) {
          continue;
        }
        if (!('innerHTML' in container)) continue;
        const html = FLEET_STEPPER_ROWS.map((r) => {
          const cnt = fleet === 'enemy' ? r.enemyDefault : 0;
          const activeCls = cnt > 0 ? ' is-active' : '';
          return (
            `<div class="fleet-stepper-row${activeCls}" data-fleet="${fleet}" data-hull="${r.hull}">` +
            `<div class="stepper-ship-info">` +
            `<span class="stepper-dot ${dotPrefix}${r.dot}" aria-hidden="true"></span>` +
            `<span class="stepper-name">${r.name}</span>` +
            `<span class="stepper-cap">${r.cap}</span>` +
            `</div>` +
            `<div class="stepper-control">` +
            `<button type="button" class="stepper-btn stepper-dec" data-fleet="${fleet}" data-hull="${r.hull}" data-delta="-1" aria-label="Remove ${ariaAdj} ${r.singular}">−</button>` +
            `<span class="stepper-val" data-count-for="${fleet}:${r.hull}">${cnt}</span>` +
            `<button type="button" class="stepper-btn stepper-inc" data-fleet="${fleet}" data-hull="${r.hull}" data-delta="1" aria-label="Add ${ariaAdj} ${r.singular}">+</button>` +
            `</div>` +
            `</div>`
          );
        }).join('');
        try {
          container.innerHTML = html;
        } catch (_) {
          // Ignore read-only innerHTML mocks in headless environments
        }
      }
    }

    _setPopoverOpen(stateKey, panel, btn, open) {
      const isOpen = Boolean(open);
      this[stateKey] = isOpen;
      if (panel) {
        panel.classList.toggle('hidden', !isOpen);
      }
      if (btn) {
        btn.classList.toggle('active', isOpen);
        btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      }
      return isOpen;
    }

    setGuideOpen(open) {
      if (open) {
        this.setLogsOpen(false);
      }
      this._setPopoverOpen('guideOpen', this.elGuidePopover, this.elBtnGuide, open);
    }

    setLogsOpen(open) {
      const isOpen = Boolean(open);
      if (isOpen) {
        if (this.guideOpen) this.setGuideOpen(false);
        this.syncTelemetryUI();
      } else {
        this._logsClearArmed = false;
        if (this.elBtnLogsClear) this.elBtnLogsClear.textContent = 'CLEAR';
      }
      this._setPopoverOpen('logsOpen', this.elLogsPopover, this.elBtnLogs, isOpen);
    }

    /** Summarize a Warship firing group's assigned weapons (e.g. "2x FLAK" or "FLAK + VORTEX") */
    _summarizeGroup(slots) {
      if (!slots || slots.length === 0) return { name: 'NONE', role: 'Unassigned', pill: '' };
      const counts = {};
      const order = [];
      for (let i = 0; i < slots.length; i++) {
        const sn = slots[i].def.shortName;
        if (!counts[sn]) {
          counts[sn] = 0;
          order.push(sn);
        }
        counts[sn]++;
      }
      const label = order.map((sn) => (counts[sn] > 1 ? `${counts[sn]}x ${sn}` : sn)).join(' + ');
      return {
        name: label,
        role: slots[0].def.roleLabel,
        pill: this._getDamagePillHtml(slots[0].def),
        cost: this._formatSlotCost(slots[0].def)
      };
    }

    /** Build bottom-center HUD weapon cards (2-slot Fighter OR Role-Button LMB / RMB / STEADY & PD Warship strip) */
    bindPlayerWeapons(playerShip) {
      this.elWeaponSlots.innerHTML = '';
      this.weaponSlotRefs = [];
      this.corvetteHudRefs = null;

      const isShieldFree = Boolean(playerShip && playerShip.def && playerShip.def.hasShield === false);
      const isQuadPlayer = Boolean(playerShip && playerShip.hasQuadShields);
      const hasRangeWeapons = Boolean(
        playerShip && Array.isArray(playerShip.weapons) && playerShip.weapons.length > 0
      );
      if (this.elBtnToggleArcs) {
        this.elBtnToggleArcs.classList.toggle('hidden', !hasRangeWeapons);
      }
      if (this.elCtrlV) {
        this.elCtrlV.classList.toggle('hidden', !hasRangeWeapons);
      }
      const hcgWarship = document.getElementById('hcg-body-warship');
      const hcgBomber = document.getElementById('hcg-body-bomber');
      const hcgStrike = document.getElementById('hcg-body-strike');
      const isBomberGuide = Boolean(playerShip && playerShip.def && playerShip.def.shipClass === 'Bomber');
      if (hcgWarship && hcgStrike) {
        hcgWarship.classList.toggle('hidden', isShieldFree);
        if (hcgBomber) hcgBomber.classList.toggle('hidden', !isBomberGuide);
        hcgStrike.classList.toggle('hidden', !isShieldFree || isBomberGuide);
      }
      if (this.elShieldChip) {
        this.elShieldChip.classList.toggle('hidden', isShieldFree);
      }
      if (this.elShieldName && playerShip && playerShip.def && !isShieldFree) {
        if (playerShip.hasQuadShields) {
          this.elShieldName.textContent = 'BALANCED';
        } else {
          const arcTotalDeg =
            playerShip.def.frontArcTotalDeg ||
            Math.round(playerShip.def.frontArcHalfAngle * HB.Math.RAD_TO_DEG) * 2;
          this.elShieldName.textContent = `FRONT SHIELD ${arcTotalDeg}°`;
        }
      }
      if (this.elCtrlQ) {
        this.elCtrlQ.classList.toggle('hidden', isShieldFree);
        if (!isShieldFree) {
          this.elCtrlQ.innerHTML = playerShip && playerShip.hasQuadShields
            ? '<kbd>Q</kbd> Power Shift'
            : '<kbd>Q</kbd> Front Shield';
        }
      }

      const isWarship =
        playerShip &&
        playerShip.def &&
        (playerShip.def.shipClass === 'Bomber' ||
          playerShip.def.shipClass === 'Corvette' ||
          playerShip.def.shipClass === 'Frigate' ||
          playerShip.def.shipClass === 'Destroyer' ||
          playerShip.def.shipClass === 'Cruiser');
      const usesSecCap = Boolean(playerShip.usesSecondaryCapacitor);
      const primarySlots = isWarship ? playerShip.weapons.filter((sl) => sl.controlGroup === 'primary') : [];
      const secondarySlots = isWarship ? playerShip.weapons.filter((sl) => sl.controlGroup === 'secondary') : [];
      const secBankSlots = isWarship ? playerShip.weapons.filter((sl) => sl.controlGroup === 'secondary_bank') : [];
      const steadySlots = isWarship ? playerShip.weapons.filter((sl) => sl.controlGroup === 'steady') : [];
      const autoSlots = isWarship ? playerShip.weapons.filter((sl) => sl.controlGroup === 'auto') : [];
      const hasAutoPd = Boolean(isWarship && !usesSecCap && (autoSlots.length > 0 || steadySlots.length > 0));
      if (this.elCtrlMmb) {
        this.elCtrlMmb.classList.toggle('hidden', !usesSecCap);
      }
      if (this.elCtrlT) {
        this.elCtrlT.classList.toggle('hidden', !hasAutoPd);
      }
      this.elWeaponSlots.classList.toggle('corvette-weapons-col', isWarship);

      if (isWarship) {

        const portBroad = primarySlots.find((sl) => sl.mount && sl.mount.id === 'broad_port');
        const stbdBroad = primarySlots.find((sl) => sl.mount && sl.mount.id === 'broad_stbd');
        const portProw = primarySlots.find((sl) => sl.mount && sl.mount.id === 'prow_port');
        const stbdProw = primarySlots.find((sl) => sl.mount && sl.mount.id === 'prow_stbd');
        const isBroadsidePair = Boolean(portBroad && stbdBroad);
        const isAsymmetricProw = Boolean(
          portProw && stbdProw && portProw.def && stbdProw.def && portProw.def.id !== stbdProw.def.id
        );
        const isMirroredBroadside = isBroadsidePair || isAsymmetricProw;
        const splitPortSlot = isBroadsidePair ? portBroad : isAsymmetricProw ? portProw : null;
        const splitStbdSlot = isBroadsidePair ? stbdBroad : isAsymmetricProw ? stbdProw : null;
        const isAsymmetricSplit = Boolean(
          splitPortSlot &&
            splitStbdSlot &&
            splitPortSlot.def &&
            splitStbdSlot.def &&
            splitPortSlot.def.id !== splitStbdSlot.def.id
        );

        const compactSideName = (w) => {
          if (!w) return '';
          const sn = String(w.shortName || w.name || '').trim();
          return sn.length > 7 ? sn.split(/\s+/)[0].slice(0, 7) : sn;
        };

        const buildPipStripHtml = (count, extraCls) => {
          let html = `<div class="weapon-pip-strip${extraCls ? ` ${extraCls}` : ''}">`;
          for (let pi = 0; pi < count; pi++) {
            html += '<span class="weapon-pip"><span class="weapon-pip-fill" style="width:100%"></span></span>';
          }
          html += '</div>';
          return html;
        };

        const buildMountPipsHtml = (groupSlots) => {
          if (!playerShip || !playerShip.hasDirectionalArmor || !Array.isArray(groupSlots) || groupSlots.length === 0) {
            return '';
          }
          let html = '<span class="weapon-mount-pips" aria-label="Mount integrity">';
          for (let mi = 0; mi < groupSlots.length; mi++) {
            const m = groupSlots[mi] && groupSlots[mi].mount;
            const lbl = (m && m.label) || `Mount ${mi + 1}`;
            html += `<span class="mount-pip mp-ok" title="${lbl}"><span class="mount-pip-fill"></span></span>`;
          }
          html += '</span>';
          return html;
        };

        const makeCompactWeaponTile = (hotkey, extraClass, summary, mirrored, silentArcStatus, splitLabels, groupSlots) => {
          const card = document.createElement('div');
          const leadDef = groupSlots && groupSlots[0] && groupSlots[0].def;
          const mineDef = groupSlots ? (groupSlots.find((sl) => sl && sl.def && sl.def.isMine) || {}).def : null;
          const pipCount = !mirrored
            ? mineDef && (mineDef.maxActiveMines || 0) >= 2
              ? mineDef.maxActiveMines
              : leadDef && leadDef.magSize >= 2 && leadDef.magSize <= 12
                ? leadDef.magSize
                : 0
            : 0;
          const hasPips = pipCount > 1;
          card.className = `weapon-slot slot-compact ${extraClass}${silentArcStatus ? ' slot-arc-silent' : ''}${hasPips ? ' has-pips' : ''}`;
          const pLbl = splitLabels ? splitLabels.port : 'P';
          const sLbl = splitLabels ? splitLabels.stbd : 'S';
          const asymCls = splitLabels ? ' is-asymmetric' : '';
          const barHtml = mirrored
            ? `
            <div class="weapon-split-bars">
              <div class="weapon-split-cell">
                <div class="weapon-split-label${asymCls}" data-side="port"><span>${pLbl}</span>${silentArcStatus ? '' : '<span class="split-status">RDY</span>'}</div>
                <div class="weapon-split-track"><div class="weapon-split-fill" data-side="port"></div></div>
              </div>
              <div class="weapon-split-cell">
                <div class="weapon-split-label${asymCls}" data-side="stbd"><span>${sLbl}</span>${silentArcStatus ? '' : '<span class="split-status">RDY</span>'}</div>
                <div class="weapon-split-track"><div class="weapon-split-fill" data-side="stbd"></div></div>
              </div>
            </div>`
            : hasPips
              ? `
            ${buildPipStripHtml(pipCount, mineDef ? 'is-mine-pips' : '')}
            <div class="weapon-single-bar-wrap">
              <div class="weapon-cd-track compact-track">
                <div class="weapon-cd-fill"></div>
              </div>
            </div>`
              : `
            <div class="weapon-single-bar-wrap">
              <div class="weapon-cd-track compact-track">
                <div class="weapon-cd-fill"></div>
              </div>
            </div>`;
          const mountPipsHtml = buildMountPipsHtml(groupSlots);
          card.innerHTML = `
            <div class="weapon-slot-top">
              <span class="weapon-hotkey">${hotkey}</span>
              <span class="weapon-cost">${mirrored || silentArcStatus ? '' : 'RDY'}</span>
            </div>
            <div class="weapon-name-row">
              <span class="weapon-name">${summary.name}</span>
              ${mountPipsHtml}
            </div>
            ${barHtml}
          `;
          if (splitLabels && splitLabels.title) {
            card.title = splitLabels.title;
          }
          this.elWeaponSlots.appendChild(card);
          return {
            card,
            hotkeyEl: card.querySelector('.weapon-hotkey'),
            nameEl: card.querySelector('.weapon-name'),
            baseName: summary.name,
            costEl: card.querySelector('.weapon-cost'),
            roleEl: null,
            baseRole: '',
            cdFill: card.querySelector('.weapon-cd-fill'),
            pipFills: hasPips ? Array.from(card.querySelectorAll('.weapon-pip-fill')) : null,
            pipCount,
            mountPips: mountPipsHtml ? Array.from(card.querySelectorAll('.mount-pip')) : null,
            portFill: card.querySelector('.weapon-split-fill[data-side="port"]'),
            stbdFill: card.querySelector('.weapon-split-fill[data-side="stbd"]'),
            portLabel: card.querySelector('.weapon-split-label[data-side="port"]'),
            stbdLabel: card.querySelector('.weapon-split-label[data-side="stbd"]'),
            portStatus: card.querySelector('.weapon-split-label[data-side="port"] .split-status'),
            stbdStatus: card.querySelector('.weapon-split-label[data-side="stbd"] .split-status')
          };
        };

        const makeSecondaryCapacitorCard = (bankSlots) => {
          const w = bankSlots && bankSlots[0] && bankSlots[0].def;
          const displayName = w ? w.name.replace(/^MK-I+\s+/i, '') : 'Secondary Bank';
          const ticks = w && w.secCapTicks > 1 ? w.secCapTicks : 0;
          const hasPips = ticks > 1;
          let tickMarksHtml = '';
          if (ticks > 1) {
            for (let t = 1; t < ticks; t++) {
              const pct = ((t / ticks) * 100).toFixed(2);
              tickMarksHtml += `<span class="sec-cap-tick" style="left:${pct}%"></span>`;
            }
          }
          const card = document.createElement('div');
          card.className = `weapon-slot slot-compact slot-sec-cap-hud${hasPips ? ' has-pips' : ''}`;
          card.id = 'hud-sec-cap-card';
          card.title = `${displayName} — Hold or tap MMB / Space to fire Secondary Capacitor Bank (Manual Aim)`;
          const mountPipsHtml = buildMountPipsHtml(bankSlots);
          card.innerHTML = `
            <div class="weapon-slot-top">
              <span class="weapon-hotkey">MMB · SPC</span>
              <span class="weapon-cost sec-cap-pct">${hasPips ? 'RDY' : '100%'}</span>
            </div>
            <div class="weapon-name-row">
              <span class="weapon-name">${displayName}</span>
              ${mountPipsHtml}
            </div>
            ${hasPips ? buildPipStripHtml(ticks, 'is-cap-pips') : ''}
            <div class="weapon-single-bar-wrap">
              <div class="weapon-cd-track compact-track sec-cap-track">
                <div class="weapon-cd-fill sec-cap-fill" style="width:100%"></div>
                ${tickMarksHtml}
              </div>
            </div>
          `;
          this.elWeaponSlots.appendChild(card);
          return {
            card,
            hotkeyEl: card.querySelector('.weapon-hotkey'),
            costEl: card.querySelector('.sec-cap-pct'),
            roleEl: null,
            baseRole: '',
            cdFill: card.querySelector('.sec-cap-fill'),
            pipFills: hasPips ? Array.from(card.querySelectorAll('.weapon-pip-fill')) : null,
            pipCount: ticks,
            mountPips: mountPipsHtml ? Array.from(card.querySelectorAll('.mount-pip')) : null
          };
        };

        const makeCompactPdPill = (pdSlots) => {
          const card = document.createElement('div');
          card.className = 'weapon-slot slot-auto-hud slot-pd-pill';
          const mountPipsHtml = buildMountPipsHtml(pdSlots);
          card.innerHTML = `
            <span class="weapon-hotkey">[T] PD</span>
            ${mountPipsHtml}
            <span class="pd-pill-state">ON</span>
            <div class="weapon-cd-track compact-track">
              <div class="weapon-cd-fill"></div>
            </div>
          `;
          this.elWeaponSlots.appendChild(card);
          return {
            card,
            hotkeyEl: card.querySelector('.weapon-hotkey'),
            costEl: card.querySelector('.pd-pill-state'),
            roleEl: null,
            baseRole: '',
            cdFill: card.querySelector('.weapon-cd-fill'),
            mountPips: mountPipsHtml ? Array.from(card.querySelectorAll('.mount-pip')) : null
          };
        };

        const pSummary = this._summarizeGroup(primarySlots);
        let pSplitLabels = null;
        if (isAsymmetricSplit) {
          pSummary.name = isBroadsidePair ? 'MIXED BROADSIDE' : 'MIXED PROW';
          pSplitLabels = {
            port: `P·${compactSideName(splitPortSlot.def)}`,
            stbd: `S·${compactSideName(splitStbdSlot.def)}`,
            title: `Port: ${splitPortSlot.def.name} · Starboard: ${splitStbdSlot.def.name}`
          };
        }
        const sSummary = this._summarizeGroup(secondarySlots);
        const silentArcPrimary = isQuadPlayer;
        const pRef = makeCompactWeaponTile('LMB', '', pSummary, isMirroredBroadside, silentArcPrimary, pSplitLabels, primarySlots);
        const sRef = makeCompactWeaponTile('RMB', 'slot-secondary-hud', sSummary, false, false, null, secondarySlots);
        const pdSlots = autoSlots.length > 0 ? autoSlots : steadySlots;
        const aRef = usesSecCap
          ? makeSecondaryCapacitorCard(secBankSlots)
          : hasAutoPd
            ? makeCompactPdPill(pdSlots)
            : null;

        this.corvetteHudRefs = {
          primary: {
            ref: pRef,
            slots: primarySlots,
            isMirroredBroadside,
            silentArcStatus: silentArcPrimary,
            portSlot: splitPortSlot,
            stbdSlot: splitStbdSlot
          },
          secondary: { ref: sRef, slots: secondarySlots, silentArcStatus: false },
          auto: usesSecCap
            ? { ref: aRef, slots: secBankSlots, isSecCap: true }
            : hasAutoPd
              ? { ref: aRef, slots: autoSlots.length > 0 ? autoSlots : steadySlots, hasSteady: steadySlots.length > 0, isPdPill: true }
              : null
        };
        return;
      }

      // Fighter 2-Slot Dual-Trigger Cards
      const triggerLabels = ['LMB / SPACE', 'RMB / F'];
      playerShip.weapons.forEach((slot, idx) => {
        const w = slot.def;
        const card = document.createElement('div');
        const isHullWpn = w && w.damageType !== 'energy';
        const pipCount =
          w && w.isMine && (w.maxActiveMines || 3) >= 2
            ? w.maxActiveMines || 3
            : w && w.magSize >= 2 && w.magSize <= 12
              ? w.magSize
              : 0;
        const hasPips = pipCount > 1;
        card.className = `weapon-slot ${idx === 1 ? 'slot-secondary-hud' : ''} ${isHullWpn ? 'role-hull' : 'role-shield'}${hasPips ? ' has-pips' : ''}`;
        card.id = `weapon-slot-${idx + 1}`;
        const mineBadgeHtml = w.isMine
          ? `<span class="mine-cap-badge">MINES 0/${w.maxActiveMines || 3}</span>`
          : '';
        let pipHtml = '';
        if (hasPips) {
          pipHtml = `<div class="weapon-pip-strip${w.isMine ? ' is-mine-pips' : ''}">`;
          for (let pi = 0; pi < pipCount; pi++) {
            pipHtml += '<span class="weapon-pip"><span class="weapon-pip-fill" style="width:100%"></span></span>';
          }
          pipHtml += '</div>';
        }
        card.innerHTML = `
          <div class="weapon-slot-top">
            <span class="weapon-hotkey">${triggerLabels[idx] || `SLOT ${idx + 1}`}</span>
            <span class="weapon-cost">RDY</span>
          </div>
          <div class="weapon-name-row">
            <span class="weapon-name">${w.shortName}</span>
            ${this._getDamagePillHtml(w, true)}
          </div>
          <div class="weapon-role-row">
            <span class="weapon-role">${w.roleLabel}</span>
            ${mineBadgeHtml}
          </div>
          ${pipHtml}
          <div class="weapon-cd-track">
            <div class="weapon-cd-fill"></div>
          </div>
        `;
        this.elWeaponSlots.appendChild(card);
        this.weaponSlotRefs.push({
          card,
          costEl: card.querySelector('.weapon-cost'),
          cdFill: card.querySelector('.weapon-cd-fill'),
          mineBadge: card.querySelector('.mine-cap-badge'),
          pipFills: hasPips ? Array.from(card.querySelectorAll('.weapon-pip-fill')) : null,
          pipCount
        });
      });
    }

    /** Initialize the 3 Freighter status pips for Convoy Escort HUD */
    bindConvoyHud(convoy) {
      if (!this.elConvoyFreighterPips) return;
      this.elConvoyFreighterPips.innerHTML = '';
      this.freighterPipRefs = [];
      if (!convoy || !convoy.active || !convoy.freighters) return;

      convoy.freighters.forEach((f, idx) => {
        const el = document.createElement('div');
        el.className = 'freighter-pip';
        el.innerHTML = `
          <div class="freighter-pip-top">
            <span class="freighter-pip-name">${f.shortTag || `C-${idx + 1}`}</span>
            <span class="freighter-pip-status">100%</span>
          </div>
          <div class="freighter-pip-bar">
            <div class="freighter-pip-fill"></div>
          </div>
        `;
        this.elConvoyFreighterPips.appendChild(el);
        this.freighterPipRefs.push({
          el,
          freighter: f,
          statusEl: el.querySelector('.freighter-pip-status'),
          fillEl: el.querySelector('.freighter-pip-fill')
        });
      });
    }

    setScreenState(state, matchStats, convoyOutcome) {
      const isMenuOverlay =
        state === 'LANDING' || state === 'CONTRACT' || state === 'TITLE' || state === 'BRIEFING';
      if (this.overlayLanding) {
        this.overlayLanding.classList.toggle('hidden', state !== 'LANDING');
      }
      if (this.overlayContract) {
        this.overlayContract.classList.toggle('hidden', state !== 'CONTRACT');
      }
      if (this.overlaySortieBrief) {
        this.overlaySortieBrief.classList.toggle('hidden', state !== 'BRIEFING');
      }
      this.overlayTitle.classList.toggle('hidden', state !== 'TITLE');
      this.overlayPause.classList.toggle('hidden', state !== 'PAUSED');
      if (state === 'PAUSED') {
        const btnPauseLoadout = document.getElementById('btn-pause-loadout');
        const inApt = Boolean(this.elAptitudeHud && !this.elAptitudeHud.classList.contains('hidden'));
        if (btnPauseLoadout) {
          btnPauseLoadout.textContent = inApt ? 'EXIT TO TITLE' : 'COMMAND DECK';
        }
      }
      if (this.elTacticalPauseBanner) {
        this.elTacticalPauseBanner.classList.toggle('hidden', state !== 'TACTICAL_PAUSE');
      }
      const isEnd = state === 'VICTORY' || state === 'DEFEAT';
      this.overlayEnd.classList.toggle('hidden', !isEnd);
      this.hudLayer.classList.toggle('hidden', isMenuOverlay);
      if (this.elCampObjBanner && isMenuOverlay) {
        this.elCampObjBanner.classList.add('hidden');
      }
      if (this.elAptitudeHud && isMenuOverlay) {
        this.elAptitudeHud.classList.add('hidden');
      }

      if (state === 'LANDING') {
        this.syncLandingScreen();
      } else if (state === 'TITLE') {
        if (this._lastScreenWasCampaign) {
          this.setCampaignStep('map');
        }
        this.setActiveTab(this._lastScreenWasCampaign ? 'campaign' : 'mission');
        this.syncTelemetryUI();
      } else if (isEnd) {
        this.syncTelemetryUI();
      }

      if (isEnd && matchStats) {
        const won = state === 'VICTORY';
        if (convoyOutcome) {
          this.elEndEyebrow.textContent = convoyOutcome.eyebrow || 'ENGAGEMENT COMPLETE';
          this.elEndHeading.textContent = convoyOutcome.heading || (won ? 'VICTORY' : 'DEFEAT');
          this.elEndHeading.className = `overlay-subtitle ${won ? 'victory' : 'defeat'}`;
          this.elEndSummary.textContent = convoyOutcome.summary || convoyOutcome.subtitle || '';
        } else {
          this.elEndEyebrow.textContent = won ? 'HOSTILES NEUTRALIZED' : 'HULL BREACHED';
          this.elEndHeading.textContent = won ? 'VICTORY' : 'DEFEAT';
          this.elEndHeading.className = `overlay-subtitle ${won ? 'victory' : 'defeat'}`;
          this.elEndSummary.textContent = won
            ? 'Opposing force destroyed. Adjust your blueprint mounts, subsystems, or matchup for another sortie.'
            : 'Your flagship was destroyed. Adapt your mounts, subsystems, [Q] Power Shift, or flank exposed enemy facings.';
        }

        // Phase 2, 3 & 4 Campaign Debrief, Visual Reward Strip, Natural Lore Comms & Milestone Field Mods
        const isCampaignEnd = Boolean(convoyOutcome && convoyOutcome.isCampaign);
        const debrief = convoyOutcome && convoyOutcome.campaignDebrief;
        this._lastInstalledModName = null;
        if (this.elEndCardShell) {
          this.elEndCardShell.classList.toggle('is-campaign', isCampaignEnd);
        }
        const elEndRewards = document.getElementById('end-campaign-rewards');
        if (elEndRewards) {
          if (isCampaignEnd && debrief) {
            const pills = [];
            if ((debrief.salvageEarned || 0) > 0) {
              pills.push(
                `<div class="end-reward-pill reward-salvage">` +
                `<span class="erp-label">SALVAGE EARNED</span>` +
                `<span class="erp-value">+${debrief.salvageEarned} <small>(Total ${debrief.salvageTotal !== undefined ? debrief.salvageTotal : ''})</small></span>` +
                `</div>`
              );
            }
            const prDiff = (debrief.prestigeAfter || 0) - (debrief.prestigeBefore || 0);
            if (prDiff !== 0) {
              pills.push(
                `<div class="end-reward-pill ${prDiff > 0 ? 'reward-prestige-up' : 'reward-prestige-down'}">` +
                `<span class="erp-label">PRESTIGE</span>` +
                `<span class="erp-value">${debrief.prestigeBefore} → ${debrief.prestigeAfter}/10 <small>(${prDiff > 0 ? '+' : ''}${prDiff})</small></span>` +
                `</div>`
              );
            }
            if (debrief.victory && debrief.tier === 2) {
              pills.push(
                `<div class="end-reward-pill reward-bonus">` +
                `<span class="erp-label">BONUS OBJECTIVE</span>` +
                `<span class="erp-value">★ FULL SWEEP</span>` +
                `</div>`
              );
            } else if (debrief.victory && debrief.capturedIntact) {
              pills.push(
                `<div class="end-reward-pill reward-bonus">` +
                `<span class="erp-label">OUTPOST</span>` +
                `<span class="erp-value">★ CAPTURED INTACT</span>` +
                `</div>`
              );
            } else if (debrief.victory && debrief.isUnderdog) {
              pills.push(
                `<div class="end-reward-pill reward-bonus">` +
                `<span class="erp-label">DIFFICULTY</span>` +
                `<span class="erp-value">★ HARD OP CLEARED</span>` +
                `</div>`
              );
            }
            if (pills.length > 0) {
              elEndRewards.classList.remove('hidden');
              elEndRewards.innerHTML = pills.join('');
            } else {
              elEndRewards.classList.add('hidden');
              elEndRewards.innerHTML = '';
            }
          } else {
            elEndRewards.classList.add('hidden');
            elEndRewards.innerHTML = '';
          }
        }
        if (this.elEndCampaignRadio) {
          const rad = debrief && debrief.radio;
          if (isCampaignEnd && rad) {
            this.elEndCampaignRadio.classList.remove('hidden');
            this.elEndCampaignRadio.style.borderLeftColor = rad.color || '#38bdf8';
            this.elEndCampaignRadio.innerHTML =
              `<div class="camp-radio-speaker-col">` +
              `<span class="camp-radio-speaker" style="color:${rad.color || '#7dd3fc'}">${rad.speaker}</span>` +
              `<span class="camp-radio-role">${rad.role}</span>` +
              `</div>` +
              `<div class="camp-radio-text">${rad.text}</div>`;
          } else {
            this.elEndCampaignRadio.classList.add('hidden');
            this.elEndCampaignRadio.innerHTML = '';
          }
        }
        if (this.elEndCampaignDebrief) {
          if (debrief && Array.isArray(debrief.notes) && debrief.notes.length > 0) {
            this.elEndCampaignDebrief.classList.remove('hidden');
            this.elEndCampaignDebrief.innerHTML = debrief.notes
              .map(
                (n) =>
                  `<div class="debrief-line ${n.type || 'info'}"><span>▸</span><span>${n.text}</span></div>`
              )
              .join('');
          } else {
            this.elEndCampaignDebrief.classList.add('hidden');
            this.elEndCampaignDebrief.innerHTML = '';
          }
        }
        this._renderEndFieldModPicker(isCampaignEnd);
        if (this.elBtnRestartMatch) {
          this.elBtnRestartMatch.className = 'btn-primary';
          this.elBtnRestartMatch.textContent = 'PLAY AGAIN';
          this.elBtnRestartMatch.classList.toggle('hidden', isCampaignEnd);
        }

        const mins = Math.floor(matchStats.duration / 60);
        const secs = Math.floor(matchStats.duration % 60);
        this.elStatDuration.textContent = `${mins}:${secs < 10 ? '0' : ''}${secs}`;
        this.elStatDamageDealt.textContent = String(Math.round(matchStats.playerDamageDealt || 0));
        const hasShieldStats =
          this.playerShipClass !== 'fighter_mk1' ||
          Math.round(matchStats.playerShieldDamageDealt || 0) > 0 ||
          Math.round(matchStats.playerDamageBlocked || 0) > 0;
        const hideStatParent = (el, hide) => {
          if (el && typeof el.closest === 'function') {
            const box = el.closest('.stat-box');
            if (box) box.classList.toggle('hidden', Boolean(hide));
          }
        };
        if (this.elStatShieldDrained) {
          this.elStatShieldDrained.textContent = String(
            Math.round(matchStats.playerShieldDamageDealt || 0)
          );
          hideStatParent(this.elStatShieldDrained, !hasShieldStats);
        }
        this.elStatShieldBlocked.textContent = String(Math.round(matchStats.playerDamageBlocked || 0));
        hideStatParent(this.elStatShieldBlocked, this.playerShipClass === 'fighter_mk1');
        if (this.elStatMissilesShot) {
          const ordCleared = matchStats.playerMissilesShotDown || 0;
          this.elStatMissilesShot.textContent = String(ordCleared);
          hideStatParent(this.elStatMissilesShot, this.playerShipClass === 'fighter_mk1' && ordCleared === 0);
        }
        if (this.elStatFleetSurvivors) {
          this.elStatFleetSurvivors.textContent = matchStats.fleetSurvivorsText || '—';
        }
      }
    }

    /** Phase 4: Render interactive Hades-style 1-of-3 Field Mod picker inside Victory overlay */
    _renderEndFieldModPicker(isCampaignEnd) {
      const box = this.elEndFieldModPicker;
      if (!box) return;
      const syncContinueBtn = (hasPending) => {
        if (!this.elBtnChangeLoadout) return;
        if (!isCampaignEnd) {
          this.elBtnChangeLoadout.textContent = 'CHANGE LOADOUT';
          this.elBtnChangeLoadout.className = 'btn-secondary';
          this.elBtnChangeLoadout.disabled = false;
          return;
        }
        this.elBtnChangeLoadout.disabled = Boolean(hasPending);
        this.elBtnChangeLoadout.textContent = hasPending
          ? 'PICK A FIELD MOD ABOVE TO CONTINUE'
          : 'CONTINUE TO OPS MAP';
        this.elBtnChangeLoadout.className = hasPending ? 'btn-secondary' : 'btn-primary';
      };
      if (!isCampaignEnd || !this.campaign || !HB.CampaignData) {
        box.classList.add('hidden');
        box.innerHTML = '';
        syncContinueBtn(false);
        return;
      }
      const pending = this.campaign.state && this.campaign.state.pendingModChoices;
      const activeCount = (this.campaign.state.activeFieldMods || []).length;
      const maxSlots = this.campaign.getMaxFieldModSlots();

      if (!pending || !Array.isArray(pending.choices) || pending.choices.length === 0) {
        syncContinueBtn(false);
        if (this._lastInstalledModName) {
          box.classList.remove('hidden');
          box.innerHTML =
            `<div class="fmp-installed-banner">` +
            `<span>✓ FIELD MOD INSTALLED: ${this._lastInstalledModName.toUpperCase()}</span>` +
            `<span>ACTIVE SLOTS ${activeCount} / ${maxSlots}</span>` +
            `</div>`;
        } else {
          box.classList.add('hidden');
          box.innerHTML = '';
        }
        return;
      }
      syncContinueBtn(true);

      const rerolls = pending.rerollsLeft || 0;
      const replaceNote = activeCount >= maxSlots ? ' · ROTATES OLDEST' : '';
      const cardsHtml = pending.choices
        .map((id) => {
          const mod = HB.CampaignData.getFieldMod(id);
          if (!mod) return '';
          return (
            `<button type="button" class="field-mod-card" data-pick-mod="${mod.id}" style="--mod-accent:${mod.color || '#38bdf8'}">` +
            `<span class="fmc-tag">${mod.tag}</span>` +
            `<span class="fmc-name">${mod.name}</span>` +
            `<span class="fmc-effect">${mod.effect}</span>` +
            `</button>`
          );
        })
        .join('');

      box.classList.remove('hidden');
      box.innerHTML =
        `<div class="fmp-header">` +
        `<span class="fmp-title">★ FIELD MODS — PICK 1 OF 3 (${activeCount}/${maxSlots} SLOTS${replaceNote})</span>` +
        `<div class="fmp-actions">` +
        `<button type="button" class="fmp-reroll-btn" id="btn-end-reroll-mods"${rerolls <= 0 ? ' disabled' : ''}>↻ REROLL (${rerolls})</button>` +
        `<button type="button" class="fmp-skip-btn" id="btn-end-skip-mods">SKIP</button>` +
        `</div>` +
        `</div>` +
        `<div class="fmp-cards">${cardsHtml}</div>`;

      box.querySelectorAll('[data-pick-mod]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const modId = btn.dataset.pickMod;
          const mod = HB.CampaignData.getFieldMod(modId);
          if (this.campaign.pickFieldMod(modId)) {
            this._lastInstalledModName = mod ? mod.name : modId;
            this._renderEndFieldModPicker(true);
            this.syncCampaignUI();
          }
        });
      });

      const btnReroll = box.querySelector('#btn-end-reroll-mods');
      if (btnReroll) {
        btnReroll.addEventListener('click', () => {
          if (this.campaign.rerollFieldMods()) {
            this._renderEndFieldModPicker(true);
            this.syncCampaignUI();
          }
        });
      }

      const btnSkip = box.querySelector('#btn-end-skip-mods');
      if (btnSkip) {
        btnSkip.addEventListener('click', () => {
          this.campaign.dismissPendingFieldMods();
          this._lastInstalledModName = null;
          this._renderEndFieldModPicker(true);
          this.syncCampaignUI();
        });
      }
    }

    update(world, camera) {
      const player = world.player;
      const enemy = world.enemy;
      if (!player) return;

      this._updateFlightAndCampaignTelemetry(world, player, camera);
      this._updateMissionObjectiveBar(world, player);
      this._updatePlayerVitalsAndShields(world, player);
      this._updateWeaponSlotsHud(world, player, enemy);
      this._updateForceStatusAndTargetHud(world, player, enemy);
    }

    _updateFlightAndCampaignTelemetry(world, player, camera) {
      // Top-left flight telemetry
      this.elSpeed.textContent = String(Math.round(player.body.getSpeed()));
      const zoomStr = camera.zoom < 0.1 ? camera.zoom.toFixed(3) : camera.zoom.toFixed(2);
      this.elZoom.textContent = zoomStr;
      if (this.elRadarZoomBadge) {
        const badgeTxt = `${zoomStr}×`;
        if (badgeTxt !== this._lastZoomBadgeText) {
          this._lastZoomBadgeText = badgeTxt;
          this.elRadarZoomBadge.textContent = badgeTxt;
        }
      }
      const sx = Math.round(player.body.x / 100);
      const sy = Math.round(player.body.y / 100);
      this.elCoords.textContent = `${sx >= 0 ? '+' : ''}${sx}, ${sy >= 0 ? '+' : ''}${sy}`;

      // Phase 2: Live Campaign Objective / Belt Crossing Status / Intact Capture / Emergency Jump Banner
      if (this.elCampObjBanner && this.elCampObjCode && this.elCampObjText) {
        const perim = world.perimeter;
        const cap = world.capture;
        const bc = world.beltCrossing;
        const wp = world.wreckPod;
        const gate = world.aravelGate;
        const to = world.tieredObjective;
        const sortie = world.campaignSortie;
        if (perim && perim.active && perim.timer > 0.05) {
          const left = Math.max(0, (perim.maxTimer || 3.0) - perim.timer).toFixed(1);
          this.elCampObjBanner.className = perim.extractReady
            ? 'campaign-objective-banner is-success'
            : 'campaign-objective-banner is-warn';
          this.elCampObjCode.textContent = perim.extractReady ? 'EXTRACTING' : 'JUMP OUT';
          this.elCampObjText.textContent = perim.extractReady
            ? `GREEN PERIMETER · SAFE EXTRACTION WIN IN ${left}s`
            : `LEAVING PERIMETER · RETREAT IN ${left}s`;
        } else if ((world.solarFlareTimer || 0) > 0.1) {
          this.elCampObjBanner.className = 'campaign-objective-banner is-warn';
          this.elCampObjCode.textContent = 'SOLAR FLARE';
          this.elCampObjText.textContent = `2x SHIELD DRAIN · ${Math.ceil(world.solarFlareTimer)}s REMAINING`;
        } else if (bc && bc.active && bc.collapsing) {
          this.elCampObjBanner.className = 'campaign-objective-banner is-warn';
          this.elCampObjCode.textContent = 'CUT COLLAPSING';
          this.elCampObjText.textContent = 'SATELLITES DIVERTED · DRIFTING ROCKS SEALING CUT!';
        } else if (gate && gate.active) {
          const aliveDem = gate.demolishers.filter((d) => d && d.alive).length;
          this.elCampObjBanner.className =
            aliveDem === 0 ? 'campaign-objective-banner is-success' : 'campaign-objective-banner';
          this.elCampObjCode.textContent = 'GATE RACE';
          this.elCampObjText.textContent =
            aliveDem > 0
              ? `ARAVEL GATE ${Math.round(gate.integrity)}% · STOP ${aliveDem} UNION GATE-BUSTERS!`
              : 'GATE-BUSTERS STOPPED · CLEAR RIVAL FLEET OR EXTRACT GREEN!';
        } else if (wp && wp.active && !wp.recovered) {
          this.elCampObjBanner.className = 'campaign-objective-banner';
          this.elCampObjCode.textContent = 'WRECK POD';
          this.elCampObjText.textContent = wp.playerInside
            ? `SCOOPING ${wp.modName.toUpperCase()} · ${Math.round((wp.progress || 0) * 100)}%`
            : `FLY INTO YELLOW WRECK RING TO RECOVER ${wp.modName.toUpperCase()}`;
        } else if (cap && cap.active) {
          this.elCampObjBanner.className =
            cap.state === 'captured'
              ? 'campaign-objective-banner is-success'
              : 'campaign-objective-banner';
          this.elCampObjCode.textContent = 'CAPTURE';
          if (cap.state === 'captured') {
            this.elCampObjText.textContent = `${cap.name} CAPTURED · GREEN PERIMETER OPEN (OR CLEAR ALL FOR BONUS!)`;
          } else if (cap.state === 'suppressed') {
            this.elCampObjText.textContent = cap.playerInside
              ? `BOARDING ${cap.name} INTACT · ${Math.round(cap.progress * 100)}%`
              : `${cap.name} DISABLED — FLY INSIDE CYAN RING TO BOARD`;
          } else {
            this.elCampObjText.textContent = `SUPPRESS ${cap.name} BELOW 35% HULL TO BOARD INTACT`;
          }
        } else if (to && to.active && to.tier1Done) {
          this.elCampObjBanner.className = 'campaign-objective-banner is-success';
          this.elCampObjCode.textContent = 'GOAL MET';
          this.elCampObjText.textContent = 'GREEN PERIMETER OPEN TO EXTRACT SAFE · OR CLEAR ALL FOR BONUS (+1 PRESTIGE)';
        } else if (to && to.active && !(world.convoy && world.convoy.active)) {
          let aliveE = 0;
          const ships = world.ships || [];
          for (let i = 0; i < ships.length; i++) {
            const s = ships[i];
            if (s && s.team === 'enemy' && s.alive && !s.isFreighter && !s.isCaptureTarget) aliveE++;
          }
          const killed = Math.max(0, (to.initEnemies || 1) - aliveE);
          const needed = Math.max(1, Math.ceil((to.initEnemies || 1) * 0.5));
          this.elCampObjBanner.className = 'campaign-objective-banner';
          this.elCampObjCode.textContent = `GOAL ${killed}/${needed}`;
          this.elCampObjText.textContent = to.tier1Done
            ? 'GOAL COMPLETE · FLY OUT TO EXTRACT OR FINISH REMAINING HOSTILES (+1 PRESTIGE)'
            : `HUNT HOSTILES (${killed}/${needed}) · DESTROY ALL FOR BONUS (+1 PRESTIGE)`;
        } else if (sortie && sortie.mission && !(world.convoy && world.convoy.active)) {
          this.elCampObjBanner.className = 'campaign-objective-banner';
          this.elCampObjCode.textContent = sortie.mission.code || 'OP';
          this.elCampObjText.textContent = `${sortie.mission.title.toUpperCase()} · ${sortie.mission.modeLabel || 'SORTIE'}`;
        } else {
          this.elCampObjBanner.classList.add('hidden');
        }
      }

      // Planetary Orbital Telemetry (ALT & local gravity pull + LOW ALTITUDE · ATMOSPHERE alert)
      const hasPlanets = Boolean(world.planets && world.planets.length > 0);
      if (this.elPlanetRow) {
        this.elPlanetRow.classList.toggle('hidden', !hasPlanets);
        if (hasPlanets && HB.PlanetUtils && HB.PlanetUtils.getNearestPlanet) {
          const near = HB.PlanetUtils.getNearestPlanet(player.body.x, player.body.y, world.planets);
          if (near && near.planet) {
            const gInfo = near.planet.getGravityAccelAt(player.body.x, player.body.y);
            const altMeters = Math.max(0, Math.round(gInfo.altitude));
            if (this.elAltitude) this.elAltitude.textContent = String(altMeters);
            if (this.elGravity) {
              this.elGravity.textContent =
                gInfo.mag < 10 ? gInfo.mag.toFixed(1) : String(Math.round(gInfo.mag));
            }
            const inAtmos = Boolean(player.inAtmosphere);
            this.elPlanetRow.classList.toggle('in-atmosphere', inAtmos);
            if (this.elAtmosAlert) {
              this.elAtmosAlert.classList.toggle('hidden', !inAtmos);
            }
          }
        }
      }

      // Top-left [V] ARCS indicator pill (lights up cyan when toggled OR during Tactical Pause)
      if (this.elBtnToggleArcs) {
        const arcsOn = Boolean(world.showTacticalArcs || world.tacticalPaused);
        this.elBtnToggleArcs.classList.toggle('active', arcsOn);
        this.elBtnToggleArcs.setAttribute('aria-pressed', arcsOn ? 'true' : 'false');
      }

      // Top-left [H] KEYS collapsible bottom keybind strip sync
      if (world.showControlsBar !== undefined && world.showControlsBar !== this.controlsBarVisible) {
        this.setControlsBarVisible(world.showControlsBar);
      }
    }

    _updateMissionObjectiveBar(world, player) {
      const hasPlanets = Boolean(world.planets && world.planets.length > 0);
      // Top-Center Mission Objective Telemetry Bar (Convoy Escort OR Orbital Siege OR Last Stand)
      const convoy = world.convoy;
      const hasConvoy = Boolean(convoy && convoy.active);
      const siege = world.siege;
      const hasSiege = Boolean(siege && siege.active);
      const survival = world.survival;
      const hasSurvival = Boolean(survival && survival.active);
      const showTopBar = hasConvoy || hasSiege || hasSurvival;
      if (this.elTacticalPauseBanner) {
        this.elTacticalPauseBanner.classList.toggle('below-convoy', showTopBar);
      }
      if (this.elConvoyHud) {
        this.elConvoyHud.classList.toggle('hidden', !showTopBar);
        if (hasConvoy) {
          const isRaid = convoy.side === 'raid';
          if (this.elConvoyFreighterPips) {
            this.elConvoyFreighterPips.classList.remove('hidden');
          }
          if (this.elConvoyEtaLabel) this.elConvoyEtaLabel.textContent = 'ETA';
          if (this.elConvoySideBadge) {
            this.elConvoySideBadge.textContent = isRaid ? 'CONVOY RAID' : 'CONVOY ESCORT';
            this.elConvoySideBadge.className = `convoy-side-badge ${isRaid ? 'side-raid' : 'side-escort'}`;
          }
          if (this.elConvoyRaidScore) {
            this.elConvoyRaidScore.textContent = `RAID SCORE: ${convoy.attackerScore} / ${convoy.freightersTotal}`;
          }
          if (this.elConvoyWaveBadge) {
            if (isRaid) {
              this.elConvoyWaveBadge.classList.add('hidden');
            } else {
              this.elConvoyWaveBadge.classList.remove('hidden');
              if (convoy.finalApproach) {
                this.elConvoyWaveBadge.textContent = 'FINAL APPROACH';
                this.elConvoyWaveBadge.classList.add('is-final');
                this.elConvoyWaveBadge.classList.remove('is-soon');
              } else {
                const rawSec =
                  convoy.nextWaveTimer !== undefined
                    ? convoy.nextWaveTimer
                    : convoy.waveTimer || 0;
                const wSec = Math.max(0, Math.ceil(rawSec));
                const wm = Math.floor(wSec / 60);
                const ws = wSec % 60;
                this.elConvoyWaveBadge.textContent = `NEXT WAVE ${wm}:${ws < 10 ? '0' : ''}${ws}`;
                this.elConvoyWaveBadge.classList.remove('is-final');
                this.elConvoyWaveBadge.classList.toggle('is-soon', wSec <= 8);
              }
            }
          }
          if (this.elConvoyEta) {
            const rem = Math.max(0, Math.ceil(convoy.estTimeRemaining || 0));
            const m = Math.floor(rem / 60);
            const s = rem % 60;
            this.elConvoyEta.textContent = `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
          }
          const pct = Math.round(HB.Math.clamp(convoy.progress || 0, 0, 1) * 100);
          if (this.elConvoyProgressFill) {
            this.elConvoyProgressFill.className = 'convoy-route-fill';
            this.elConvoyProgressFill.style.width = `${pct}%`;
          }
          if (this.elConvoyProgressPct) this.elConvoyProgressPct.textContent = `${pct}%`;

          for (let i = 0; i < this.freighterPipRefs.length; i++) {
            const pip = this.freighterPipRefs[i];
            const f = pip.freighter;
            if (!f) continue;
            const isSafe = f.convoyStatus === 'SAFE' || f.dockedSafe;
            const isLost = f.convoyStatus === 'LOST' || (!f.alive && !isSafe);
            pip.el.classList.toggle('is-safe', isSafe);
            pip.el.classList.toggle('is-lost', isLost);
            if (isSafe) {
              pip.statusEl.textContent = 'SAFE';
              pip.fillEl.style.width = '100%';
            } else if (isLost) {
              pip.statusEl.textContent = 'LOST';
              pip.fillEl.style.width = '0%';
            } else {
              const hpPct = Math.max(1, Math.round(HB.Math.clamp(f.hull / f.maxHull, 0, 1) * 100));
              pip.statusEl.textContent = `${hpPct}%`;
              pip.fillEl.style.width = `${hpPct}%`;
            }
          }
        } else if (hasSiege) {
          const isDef = siege.side === 'defense';
          const b = siege.bastion;
          const bAlive = Boolean(b && b.alive);
          const bPct = bAlive ? Math.max(1, Math.round(HB.Math.clamp(b.hull / b.maxHull, 0, 1) * 100)) : 0;
          const bFailed = Boolean(b && b.orbitalRail && b.orbitalRail.failed);
          const isPlanet = Boolean(b && b.orbitalRail && b.orbitalRail.planet);

          if (this.elConvoyFreighterPips) {
            this.elConvoyFreighterPips.classList.add('hidden');
          }
          if (this.elConvoyEtaLabel) this.elConvoyEtaLabel.textContent = 'TIME';
          if (this.elConvoySideBadge) {
            this.elConvoySideBadge.textContent = isDef ? 'SIEGE · DEFEND' : 'SIEGE · ASSAULT';
            this.elConvoySideBadge.className = `convoy-side-badge ${isDef ? 'side-siege-def' : 'side-siege-off'}`;
          }
          if (this.elConvoyRaidScore) {
            const bName = (b && b.name) || 'BASTION';
            this.elConvoyRaidScore.textContent = bAlive
              ? `${bName}: ${Math.ceil(b.hull)} / ${b.maxHull}`
              : `${bName}: DESTROYED`;
          }
          if (this.elConvoyWaveBadge) {
            this.elConvoyWaveBadge.classList.remove('hidden');
            if (!bAlive) {
              this.elConvoyWaveBadge.textContent = 'DESTROYED';
              this.elConvoyWaveBadge.className = 'convoy-wave-badge is-soon';
            } else if (bFailed) {
              this.elConvoyWaveBadge.textContent = isPlanet ? 'DE-ORBITING' : 'SHIELDS FAILED';
              this.elConvoyWaveBadge.className = 'convoy-wave-badge is-soon';
            } else if (b.shieldActive) {
              this.elConvoyWaveBadge.textContent = 'SHIELDS ONLINE';
              this.elConvoyWaveBadge.className = 'convoy-wave-badge is-final';
            } else {
              this.elConvoyWaveBadge.textContent = 'SHIELDS RECHARGING';
              this.elConvoyWaveBadge.className = 'convoy-wave-badge';
            }
          }
          if (this.elConvoyEta) {
            const rem = Math.max(0, Math.ceil(siege.timeRemaining || 0));
            const m = Math.floor(rem / 60);
            const s = rem % 60;
            this.elConvoyEta.textContent = `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
          }
          if (this.elConvoyProgressFill) {
            const fillCls =
              bFailed || bPct <= 25
                ? 'siege-fill-crit'
                : isDef
                  ? 'siege-fill-ally'
                  : 'siege-fill-enemy';
            this.elConvoyProgressFill.className = `convoy-route-fill ${fillCls}`;
            this.elConvoyProgressFill.style.width = `${bPct}%`;
          }
          if (this.elConvoyProgressPct) this.elConvoyProgressPct.textContent = `${bPct}%`;
        } else if (hasSurvival) {
          const isInter = survival.phase === 'intermission';
          const wTotal = Math.max(1, survival.waveTotal || 1);
          const wKilled = Math.min(wTotal, survival.waveKills || 0);
          const wRemaining = Math.max(0, wTotal - wKilled);
          const waveTag = survival.maxWaves
            ? `WAVE ${survival.wave} / ${survival.maxWaves}`
            : `WAVE ${survival.wave}`;

          if (this.elConvoyFreighterPips) {
            this.elConvoyFreighterPips.classList.add('hidden');
          }
          if (this.elConvoyEtaLabel) this.elConvoyEtaLabel.textContent = 'TIME';
          if (this.elConvoySideBadge) {
            this.elConvoySideBadge.textContent = `LAST STAND · ${waveTag}`;
            this.elConvoySideBadge.className = 'convoy-side-badge side-survival';
          }
          if (this.elConvoyRaidScore) {
            if (isInter) {
              const sec = Math.max(1, Math.ceil(survival.intermissionTimer || 0));
              this.elConvoyRaidScore.textContent = `RESUPPLY +50% HULL · NEXT WAVE IN ${sec}s`;
            } else {
              this.elConvoyRaidScore.textContent = `${survival.waveName || 'HOSTILES'} · LEFT: ${wRemaining}`;
            }
          }
          if (this.elConvoyWaveBadge) {
            this.elConvoyWaveBadge.classList.remove('hidden');
            this.elConvoyWaveBadge.textContent = `KILLS ${survival.kills}`;
            this.elConvoyWaveBadge.className = `convoy-wave-badge ${isInter ? 'is-final' : ''}`;
          }
          if (this.elConvoyEta) {
            const elSec = Math.max(0, Math.floor(survival.elapsed || 0));
            const m = Math.floor(elSec / 60);
            const s = elSec % 60;
            this.elConvoyEta.textContent = `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
          }
          const barPct = isInter
            ? Math.round(
                HB.Math.clamp(
                  1 - (survival.intermissionTimer || 0) / Math.max(survival.intermissionDuration || 6.5, 0.1),
                  0,
                  1
                ) * 100
              )
            : Math.round(HB.Math.clamp(wKilled / wTotal, 0, 1) * 100);
          if (this.elConvoyProgressFill) {
            this.elConvoyProgressFill.className = `convoy-route-fill ${
              isInter ? 'survival-fill-resupply' : 'siege-fill-enemy'
            }`;
            this.elConvoyProgressFill.style.width = `${barPct}%`;
          }
          if (this.elConvoyProgressPct) {
            this.elConvoyProgressPct.textContent = isInter ? 'REPAIR' : `${barPct}%`;
          }
        }
      }

      // Sector Radar visibility (always on in mobile combat, plus Convoy, Siege, Survival, Asteroids, Planet Orbit, or Union Presence)
      const isMobileDom =
        typeof document !== 'undefined' &&
        document.documentElement &&
        document.documentElement.classList &&
        document.documentElement.classList.contains('hb-mobile-mode');
      const showRadar =
        isMobileDom ||
        hasConvoy ||
        hasSiege ||
        hasSurvival ||
        hasPlanets ||
        Boolean(world.unionPlatform) ||
        Boolean(world.asteroids && world.asteroids.length > 0);
      if (this.elRadarPanel) {
        this.elRadarPanel.classList.toggle('hidden', !showRadar);
      }
    }

    _updatePlayerVitalsAndShields(world, player) {
      // Player Hull (+ LoL-style delayed white damage-chunk drain bar)
      const pHullPct = HB.Math.clamp(player.hull / player.maxHull, 0, 1);
      const pDrainPct = HB.Math.clamp(
        (player.hullDrainVisual !== undefined ? player.hullDrainVisual : player.hull) / player.maxHull,
        pHullPct,
        1
      );
      this.elPlayerHullText.textContent = `${Math.ceil(player.hull)} / ${player.maxHull}`;
      if (this.elPlayerHullDrain) {
        this.elPlayerHullDrain.style.width = `${(pDrainPct * 100).toFixed(1)}%`;
      }
      this.elPlayerHullFill.style.width = `${(pHullPct * 100).toFixed(1)}%`;
      this.elPlayerHullFill.classList.toggle('warn', pHullPct <= 0.55 && pHullPct > 0.28);
      this.elPlayerHullFill.classList.toggle('critical', pHullPct <= 0.28);

      // Dedicated 4-Quadrant Shield+Armor Schematic on Warships (flat AFTERBURNER bar on Fighters/Bombers)
      const playerHasShield = !(player.def && player.def.hasShield === false);
      const playerHasQuad = Boolean(player.hasQuadShields && player.shields);
      const boostPct = HB.Math.clamp(
        (player.boostFuel !== undefined ? player.boostFuel : player.energy) /
          Math.max(1, player.maxBoostFuel || 100),
        0,
        1
      );

      if (this.elPlayerQuadRow) {
        this.elPlayerQuadRow.classList.toggle('hidden', !playerHasQuad);
      }
      if (this.elPlayerEnergyGroup) {
        this.elPlayerEnergyGroup.classList.toggle('hidden', playerHasQuad);
      }

      if (playerHasQuad) {
        const s = player.shields;
        if (this.elPlayerShieldCanvas) {
          this._drawQuadShipSchematic(this.elPlayerShieldCanvas, player);
        }
        const fmtQuad = (k, lbl) => {
          if ((s.downTimers[k] || 0) > 0) return `${lbl}DN`;
          return `${lbl}${Math.round(player.getQuadShieldRatio(k) * 100)}`;
        };
        if (this.elPlayerQuadSummary) {
          this.elPlayerQuadSummary.classList.add('quad-readout-lines');
          const line1 = `${fmtQuad('front', 'F')} · ${fmtQuad('rear', 'A')}`;
          const line2 = `${fmtQuad('left', 'P')} · ${fmtQuad('right', 'S')}`;
          const quadHtml = `<span>${line1}</span><span>${line2}</span>`;
          if (this._lastPlayerQuadHtml !== quadHtml) {
            this._lastPlayerQuadHtml = quadHtml;
            this.elPlayerQuadSummary.innerHTML = quadHtml;
          }
        }
        if (this.elPlayerQuadState) {
          const pillsHtml = this._buildSystemAlertPillsHtml(player, true, 5);
          const hasAlerts = pillsHtml.length > 0;
          this.elPlayerQuadState.classList.toggle('hidden', !hasAlerts);
          this.elPlayerQuadState.classList.toggle('has-alerts', hasAlerts);
          if (this._lastPlayerAlertHtml !== pillsHtml) {
            this._lastPlayerAlertHtml = pillsHtml;
            this.elPlayerQuadState.innerHTML = pillsHtml;
          }
        }
        if (this.elPlayerQuadRow) {
          const weapons = Array.isArray(player.weapons) ? player.weapons : [];
          let lostCnt = 0;
          let offCnt = 0;
          let friedCnt = 0;
          for (let wi = 0; wi < weapons.length; wi++) {
            const sl = weapons[wi];
            if (!sl) continue;
            if (sl.sheared) lostCnt++;
            else if (sl.offline) offCnt++;
            else if ((sl.ionFriedTimer || 0) > 0.05) friedCnt++;
          }
          const engCrit = (player.engineDamage || 0) >= 0.5;
          const engWarn = (player.engineDamage || 0) >= 0.15;
          const anyDown =
            (s.downTimers.front || 0) > 0 ||
            (s.downTimers.left || 0) > 0 ||
            (s.downTimers.right || 0) > 0 ||
            (s.downTimers.rear || 0) > 0;
          const a = player.hasDirectionalArmor && player.armor ? player.armor : null;
          const anyOpen = Boolean(a && (a.front <= 0 || a.left <= 0 || a.right <= 0 || a.rear <= 0));
          const isCrit = Boolean(player.coreStrain || lostCnt > 0 || offCnt > 0 || engCrit);
          const isWarn = !isCrit && Boolean(friedCnt > 0 || engWarn || anyOpen || anyDown);

          this.elPlayerQuadRow.classList.toggle('ssd-alert', isCrit);
          this.elPlayerQuadRow.classList.toggle('ssd-warn', isWarn);

          if (!this._elPlayerSsdBadge) {
            this._elPlayerSsdBadge = this.elPlayerQuadRow.querySelector('.ssd-panel-badge');
          }
          if (this._elPlayerSsdBadge) {
            let badgeText = 'NOMINAL';
            let badgeCls = 'ssd-panel-badge is-nominal';
            if (player.coreStrain) {
              badgeText = 'CORE CRIT';
              badgeCls = 'ssd-panel-badge is-crit';
            } else if (lostCnt + offCnt > 0) {
              badgeText = `${lostCnt + offCnt} SYS OFF`;
              badgeCls = 'ssd-panel-badge is-crit';
            } else if (engCrit) {
              badgeText = 'ENG HIT';
              badgeCls = 'ssd-panel-badge is-crit';
            } else if (friedCnt > 0) {
              badgeText = 'ION HIT';
              badgeCls = 'ssd-panel-badge is-warn';
            } else if (anyOpen) {
              badgeText = 'BREACHED';
              badgeCls = 'ssd-panel-badge is-warn';
            } else if (anyDown || engWarn) {
              badgeText = 'DEGRADED';
              badgeCls = 'ssd-panel-badge is-warn';
            }
            if (this._lastPlayerSsdBadgeText !== badgeText) {
              this._lastPlayerSsdBadgeText = badgeText;
              this._elPlayerSsdBadge.textContent = badgeText;
            }
            if (this._elPlayerSsdBadge.className !== badgeCls) {
              this._elPlayerSsdBadge.className = badgeCls;
            }
          }
        }
      } else {
        if (this.elPlayerShieldLabel) {
          this.elPlayerShieldLabel.textContent = playerHasShield ? 'SHIELDS' : 'AFTERBURNER';
        }
        this.elPlayerEnergyFill.classList.remove('overload', 'is-hot', 'is-overheat', 'is-shield', 'is-strained', 'is-critical', 'is-boost');
        this.elReactorTag.className = 'reactor-tag';

        if (playerHasShield) {
          const pShieldPct = HB.Math.clamp(player.energy / Math.max(1, player.maxEnergy), 0, 1);
          const pctInt = Math.round(pShieldPct * 100);
          const isDown = (player.shieldRebootTimer || 0) > 0;
          const isCritical = !isDown && pShieldPct <= 0.25;
          const isStrained = !isDown && pShieldPct <= 0.55 && pShieldPct > 0.25;

          this.elPlayerEnergyText.textContent = isDown
            ? `DOWN · ${player.shieldRebootTimer.toFixed(1)}s`
            : `${pctInt}%`;
          this.elPlayerEnergyFill.style.width = `${(pShieldPct * 100).toFixed(1)}%`;
          this.elPlayerEnergyFill.classList.add(
            isDown || isCritical ? 'is-critical' : isStrained ? 'is-strained' : 'is-shield'
          );

          if (isDown) {
            this.elReactorTag.textContent = `DOWN ${player.shieldRebootTimer.toFixed(1)}s`;
            this.elReactorTag.classList.add('overheat');
          } else if (isCritical) {
            this.elReactorTag.textContent = 'CRITICAL!';
            this.elReactorTag.classList.add('overheat');
          } else if (isStrained) {
            this.elReactorTag.textContent = 'STRAINED';
            this.elReactorTag.classList.add('running-hot');
          } else {
            this.elReactorTag.textContent = 'NOMINAL';
            this.elReactorTag.classList.add('is-shield');
          }
        } else {
          const boostInt = Math.round(boostPct * 100);
          this.elPlayerEnergyText.textContent = `${boostInt}%`;
          this.elPlayerEnergyFill.style.width = `${(boostPct * 100).toFixed(1)}%`;
          this.elPlayerEnergyFill.classList.add('is-boost');
          if (player.boosting) {
            this.elReactorTag.textContent = 'BURN';
            this.elReactorTag.classList.add('running-hot');
          } else if (boostInt < 99) {
            this.elReactorTag.textContent = 'CHG';
          } else {
            this.elReactorTag.textContent = 'READY';
          }
        }
      }

      // [Q] 3-State Power Shift Chip (computed directly from ship.js getShieldModeConfig!)
      if (!playerHasShield) {
        this.elShieldChip.className = 'sys-chip hidden';
      } else if (playerHasQuad) {
        this.elShieldChip.className = 'sys-chip';
        if (player.cloaked) {
          this.elShieldChip.classList.add('active-cloak');
          this.elShieldState.textContent = 'CLOAKED';
          if (this.elShieldName) this.elShieldName.textContent = 'SHD OFF';
          this.elShieldChip.title = 'CLOAKED: Shields offline & silently recharging until decloak';
        } else if ((player.cloakShieldLockTimer || 0) > 0.05) {
          const lockSec = player.cloakShieldLockTimer.toFixed(1);
          this.elShieldChip.classList.add('active-cloak-warmup');
          this.elShieldState.textContent = `SHD ${lockSec}s`;
          if (this.elShieldName) this.elShieldName.textContent = 'WARMUP';
          this.elShieldChip.title = `DECLOAK SHIELD WARMUP: Shields snapping back online in ${lockSec}s`;
        } else {
          const sCfg = player.getShieldModeConfig();
          if (sCfg.id === 'high_shields') {
            const regGain = Math.round(((sCfg.regenMult || 1.22) - 1) * 100);
            const trnLoss = Math.round((1 - (sCfg.turnMult || 0.24)) * 100);
            const boostLoss = Math.round((1 - (sCfg.boostMult !== undefined ? sCfg.boostMult : 1.0)) * 100);
            this.elShieldChip.classList.add('active-shield');
            this.elShieldState.textContent = 'HI SHIELDS';
            if (this.elShieldName) this.elShieldName.textContent = `-${trnLoss}% TURN`;
            this.elShieldChip.title =
              boostLoss > 0
                ? `HI SHIELDS [Q]: +${regGain}% shield regen & full cruise speed, but -${trnLoss}% turn rate & -${boostLoss}% boost`
                : `HI SHIELDS [Q]: +${regGain}% shield regen & full cruise speed, but -${trnLoss}% turn rate`;
          } else if (sCfg.id === 'high_engines') {
            const spdGain = Math.round(((sCfg.speedMult || 1.30) - 1) * 100);
            const trnGain = Math.round(((sCfg.turnMult || 1.28) - 1) * 100);
            const regLoss = Math.round((1 - (sCfg.regenMult || 0.45)) * 100);
            const dmgInc = Math.round(((sCfg.shieldDmgMult || 1.08) - 1) * 100);
            this.elShieldChip.classList.add('active-boost');
            this.elShieldState.textContent = 'HI ENGINES';
            if (this.elShieldName) this.elShieldName.textContent = `+${spdGain}% SPD`;
            this.elShieldChip.title = `HI ENGINES [Q]: +${spdGain}% speed & +${trnGain}% turn rate, but -${regLoss}% shield regen & +${dmgInc}% shield dmg taken`;
          } else {
            this.elShieldChip.classList.add('active-balanced');
            this.elShieldState.textContent = 'BALANCED';
            if (this.elShieldName) this.elShieldName.textContent = 'FULL TURN';
            this.elShieldChip.title = 'BALANCED [Q]: Full turn rate, baseline speed & normal shield regen';
          }
        }
      } else {
        const sCfg =
          typeof player.getShieldModeConfig === 'function'
            ? player.getShieldModeConfig()
            : { id: 'front', label: 'SHIELD 180°' };
        this.elShieldChip.className = 'sys-chip';
        if (this.elShieldName) {
          this.elShieldName.textContent = sCfg.label;
        }
        if ((player.shieldRebootTimer || 0) > 0) {
          this.elShieldState.textContent = `DOWN ${player.shieldRebootTimer.toFixed(1)}s`;
        } else if (player.shieldActive) {
          this.elShieldChip.classList.add('active-shield');
          this.elShieldState.textContent = 'ACTIVE';
        } else {
          this.elShieldState.textContent = 'STANDBY';
        }
      }

      this.elBoostChip.className = 'sys-chip';
      const boostPctInt = Math.round(boostPct * 100);
      if (player.boosting) {
        this.elBoostChip.classList.add('active-boost');
        this.elBoostState.textContent = `${boostPctInt}%`;
      } else if (boostPctInt < 20) {
        this.elBoostState.textContent = `LOW ${boostPctInt}%`;
      } else if (boostPctInt < 99) {
        this.elBoostState.textContent = `${boostPctInt}%`;
      } else {
        this.elBoostState.textContent = 'READY';
      }
    }

    _updateWeaponSlotsHud(world, player, enemy) {
      // Weapon Slots Update (Compact Warship Cooldown Tiles vs Fighter 2-Slot Strip)
      const cdMult =
        typeof player.getWeaponCooldownMult === 'function' ? player.getWeaponCooldownMult() : 1;
      const ionTargetShared =
        world.lockedTarget && world.lockedTarget.alive ? world.lockedTarget : enemy;
      const targetFacingShieldUpShared = Boolean(
        ionTargetShared &&
          ionTargetShared.alive &&
          player.body &&
          typeof ionTargetShared.isShieldUpFacingPoint === 'function' &&
          ionTargetShared.isShieldUpFacingPoint(player.body.x, player.body.y)
      );

      if (this.corvetteHudRefs) {
        this._updateWarshipWeaponTiles(
          world,
          player,
          cdMult,
          ionTargetShared,
          targetFacingShieldUpShared
        );
      } else {
        this._updateFighterWeaponTiles(
          world,
          player,
          cdMult,
          ionTargetShared,
          targetFacingShieldUpShared
        );
      }
    }

    _updateWarshipSplitSide(slot, fillEl, labelEl, statusEl, cdMult) {
      if (!slot || !fillEl) return;
      const isFried = !slot.offline && (slot.ionFriedTimer || 0) > 0.05;
      if (labelEl) {
        labelEl.classList.toggle('side-bearing', Boolean(slot.canBearOnCursor && !slot.offline && !isFried));
      }
      if (slot.offline) {
        const rb = Math.round((slot.rebootProgress || 0) * 100);
        fillEl.style.width = `${rb}%`;
        fillEl.classList.add('is-offline');
        fillEl.classList.remove('is-reloading', 'is-ion-fried');
        if (labelEl) {
          labelEl.classList.add('is-offline');
          labelEl.classList.remove('is-reloading', 'is-ion-fried');
        }
        if (statusEl) statusEl.textContent = slot.sheared ? 'LOST' : rb > 0 ? `${rb}%` : 'OFF';
        return;
      }
      fillEl.classList.remove('is-offline');
      if (labelEl) labelEl.classList.remove('is-offline');
      if (isFried) {
        const fp = HB.Math.clamp((slot.ionFriedTimer || 0) / 6.0, 0.06, 1);
        fillEl.style.width = `${(fp * 100).toFixed(1)}%`;
        fillEl.classList.add('is-ion-fried');
        fillEl.classList.remove('is-reloading');
        if (labelEl) {
          labelEl.classList.add('is-ion-fried');
          labelEl.classList.remove('is-reloading');
        }
        if (statusEl) statusEl.textContent = `ION ${slot.ionFriedTimer.toFixed(1)}s`;
        return;
      }
      fillEl.classList.remove('is-ion-fried');
      if (labelEl) labelEl.classList.remove('is-ion-fried');
      if (slot.charge) {
        const p = HB.Math.clamp(slot.charge.elapsed / Math.max(slot.charge.duration, 0.001), 0, 1);
        fillEl.style.width = `${(p * 100).toFixed(1)}%`;
        fillEl.classList.remove('is-reloading');
        if (labelEl) labelEl.classList.remove('is-reloading');
        if (statusEl) statusEl.textContent = 'CHG';
      } else if ((slot.cooldownTimer || 0) > 0.02) {
        const effCd = Math.max((slot.def.cooldown || 1) * cdMult, 0.01);
        const p = HB.Math.clamp(1 - slot.cooldownTimer / effCd, 0, 1);
        fillEl.style.width = `${(p * 100).toFixed(1)}%`;
        fillEl.classList.add('is-reloading');
        if (labelEl) labelEl.classList.add('is-reloading');
        if (statusEl) statusEl.textContent = `${slot.cooldownTimer.toFixed(1)}s`;
      } else {
        fillEl.style.width = '100%';
        fillEl.classList.remove('is-reloading');
        if (labelEl) labelEl.classList.remove('is-reloading');
        if (statusEl) statusEl.textContent = 'RDY';
      }
    }

    _updateWarshipWeaponGroup(entry, world, player, cdMult, ionTargetShared, targetFacingShieldUpShared) {
      const { ref, slots } = entry;
      if (!slots || slots.length === 0) {
        if (ref.cdFill) ref.cdFill.style.width = '0%';
        return;
      }
      if (entry.isMirroredBroadside) {
        this._updateWarshipSplitSide(entry.portSlot, ref.portFill, ref.portLabel, ref.portStatus, cdMult);
        this._updateWarshipSplitSide(entry.stbdSlot, ref.stbdFill, ref.stbdLabel, ref.stbdStatus, cdMult);
      }

      let anyCharging = false;
      let chargePct = 0;
      let anyBeam = false;
      let anyTether = false;
      let maxReady = 0;
      let minCdSec = Infinity;
      let offlineCount = 0;
      let shearedCount = 0;
      let friedCount = 0;
      let minFriedSec = Infinity;
      let maxReboot = 0;

      for (let i = 0; i < slots.length; i++) {
        const sl = slots[i];
        if (sl.offline) {
          offlineCount++;
          if (sl.sheared) shearedCount++;
          if ((sl.rebootProgress || 0) > maxReboot) maxReboot = sl.rebootProgress || 0;
          continue;
        }
        if ((sl.ionFriedTimer || 0) > 0.05) {
          friedCount++;
          if (sl.ionFriedTimer < minFriedSec) minFriedSec = sl.ionFriedTimer;
          continue;
        }
        if (sl.charge) {
          anyCharging = true;
          chargePct = Math.max(
            chargePct,
            HB.Math.clamp(sl.charge.elapsed / Math.max(sl.charge.duration, 0.001), 0, 1)
          );
        }
        if (sl.beamActive) anyBeam = true;
        if (sl.tetherActive) anyTether = true;
        const remSec =
          (sl.reloadTimer || 0) > 0 ? sl.reloadTimer : (sl.cooldownTimer || 0);
        if (remSec < minCdSec) minCdSec = remSec;
        const effRel = (sl.def.reloadTime || 0) * cdMult;
        const effCd = (sl.def.cooldown || 0) * cdMult;
        const r =
          (sl.reloadTimer || 0) > 0 && effRel > 0
            ? HB.Math.clamp(1 - sl.reloadTimer / effRel, 0, 1)
            : effCd > 0
              ? HB.Math.clamp(1 - sl.cooldownTimer / effCd, 0, 1)
              : 1;
        if (r > maxReady) maxReady = r;
      }

      const hasCloakSlot = slots.some((sl) => sl.def && sl.def.isCloak);
      const hasTractorSlot = slots.some((sl) => sl.def && sl.def.isTractor);
      const hasPpdSlot = slots.some((sl) => sl.def && sl.def.isPpd);
      const hasDecoySlot = slots.some((sl) => sl.def && sl.def.isDecoy);
      const hasIonSlot = slots.some((sl) => sl.def && sl.def.isIon);
      const hasShieldDisruptorSlot = slots.some((sl) => sl.def && sl.def.isShieldDisruptor);
      const mineSlot = slots.find((sl) => sl.def && sl.def.isMine);
      const cloakActiveNow = Boolean(hasCloakSlot && player.cloaked);
      const cloakAmbushReady = Boolean(
        cloakActiveNow &&
          (player.cloakMaxDuration || 6.5) - (player.cloakTimer || 0) >= 1.0 &&
          (player.cloakRevealTimer || 0) <= 0
      );
      const cloakWarmupNow = Boolean(
        hasCloakSlot && !player.cloaked && (player.cloakShieldLockTimer || 0) > 0.05
      );
      const activeTractor =
        hasTractorSlot && world.tractorBeams
          ? world.tractorBeams.find((tb) => tb && tb.owner === player && (tb.life || 0) > 0.02)
          : null;
      const activePpd =
        hasPpdSlot && world.ppdVolleys
          ? world.ppdVolleys.find((pv) => pv && pv.owner === player && (pv.pulsesRemaining || 0) > 0)
          : null;
      const ppdTooClose = Boolean(
        hasPpdSlot &&
          !activePpd &&
          ionTargetShared &&
          ionTargetShared.alive &&
          Math.max(
            0,
            HB.Math.dist(player.body.x, player.body.y, ionTargetShared.body.x, ionTargetShared.body.y) -
              (player.body.radius || 0) -
              (ionTargetShared.body.radius || 0)
          ) < 650
      );
      const activeDecoy =
        hasDecoySlot && world.decoys
          ? world.decoys.find((dec) => dec && dec.alive && dec.owner === player && (dec.life || 0) > 0.02)
          : null;
      const allOffline = offlineCount >= slots.length;
      const allFried = !allOffline && friedCount > 0 && offlineCount + friedCount >= slots.length;
      const partialOffline = (offlineCount > 0 || friedCount > 0) && !allOffline && !allFried;
      const ionShieldBlocked = Boolean(
        hasIonSlot && !allOffline && !allFried && ionTargetShared && ionTargetShared.alive && targetFacingShieldUpShared
      );
      const shdDisruptorNoShield = Boolean(
        hasShieldDisruptorSlot &&
          !allOffline &&
          !allFried &&
          ionTargetShared &&
          ionTargetShared.alive &&
          !targetFacingShieldUpShared
      );
      const isRecharging =
        !allOffline &&
        !allFried &&
        !cloakActiveNow &&
        !activeTractor &&
        !activePpd &&
        !activeDecoy &&
        !anyCharging &&
        !anyBeam &&
        !anyTether &&
        minCdSec > 0.02 &&
        minCdSec < Infinity;

      let activeMines = 0;
      if (mineSlot) {
        if (world.projectiles) {
          for (let mi = 0; mi < world.projectiles.length; mi++) {
            const p = world.projectiles[mi];
            if (p.alive && p.isMine && p.owner === player) activeMines++;
          }
        }
        const maxMines = mineSlot.def.maxActiveMines || 4;
        if (ref.nameEl) {
          ref.nameEl.textContent = ref.pipFills ? 'MINES' : `MINES ${activeMines}/${maxMines}`;
        }
        if (ref.pipFills) {
          this._updatePipStrip(ref.pipFills, Math.max(0, maxMines - activeMines));
        }
      } else if (ref.pipFills && slots[0] && slots[0].def && slots[0].def.magSize > 0) {
        const s0 = slots[0];
        const mSize = s0.def.magSize;
        if ((s0.reloadTimer || 0) > 0.02 && s0.def.reloadTime > 0) {
          const relRatio = HB.Math.clamp(1 - s0.reloadTimer / (s0.def.reloadTime * cdMult), 0, 1);
          this._updatePipStrip(ref.pipFills, relRatio * mSize);
        } else {
          const mRem = s0.magAmmo !== undefined ? s0.magAmmo : mSize;
          this._updatePipStrip(ref.pipFills, mRem);
        }
      }

      const allSheared = shearedCount >= slots.length && slots.length > 0;
      const onlineCount = Math.max(0, slots.length - offlineCount - friedCount);
      if (ref.mountPips) {
        this._updateMountPips(ref.mountPips, slots);
      }

      ref.card.classList.toggle('mount-offline', allOffline);
      ref.card.classList.toggle('mount-sheared', allSheared);
      ref.card.classList.toggle('is-ion-fried', allFried);
      ref.card.classList.toggle('mount-partial', partialOffline);
      ref.card.classList.toggle('charging', !allOffline && !allFried && anyCharging);
      ref.card.classList.toggle('firing-beam', !allOffline && !allFried && anyBeam);
      ref.card.classList.toggle('firing-tether', !allOffline && !allFried && (anyTether || cloakActiveNow));
      ref.card.classList.toggle('cloak-ambush-ready', cloakAmbushReady);
      ref.card.classList.toggle('active-tractor', Boolean(activeTractor || activePpd));
      ref.card.classList.toggle('active-decoy', Boolean(activeDecoy));
      ref.card.classList.toggle('is-reloading', isRecharging);
      ref.card.classList.toggle(
        'ion-shield-blocked',
        (ionShieldBlocked || shdDisruptorNoShield || ppdTooClose) && !isRecharging
      );
      ref.card.classList.remove('low-energy');

      if (!entry.isPdPill && ref.costEl) {
        const mineAtCap = Boolean(mineSlot && activeMines >= (mineSlot.def.maxActiveMines || 4));
        const offLabel = allSheared ? 'LOST' : maxReboot > 0.02 ? `FIX ${Math.round(maxReboot * 100)}%` : 'OFF';
        const partialBadge = `${onlineCount}/${slots.length}`;
        if (entry.isMirroredBroadside) {
          ref.costEl.textContent = allOffline
            ? offLabel
            : allFried
              ? `FRIED ${minFriedSec.toFixed(1)}s`
              : partialOffline
                ? partialBadge
                : '';
        } else if (entry.silentArcStatus) {
          ref.costEl.textContent = allOffline
            ? offLabel
            : allFried
              ? `FRIED ${minFriedSec.toFixed(1)}s`
              : partialOffline
                ? partialBadge
                : '';
        } else if (allOffline) {
          ref.costEl.textContent = offLabel;
        } else if (allFried) {
          ref.costEl.textContent = `FRIED ${minFriedSec.toFixed(1)}s`;
        } else if (cloakActiveNow) {
          const remStr = Math.max(0, player.cloakTimer || 0).toFixed(1);
          ref.costEl.textContent = cloakAmbushReady ? `+40% ${remStr}s` : `CLOAK ${remStr}s`;
        } else if (activeTractor) {
          ref.costEl.textContent = `LOCK ${activeTractor.life.toFixed(1)}s`;
        } else if (activePpd) {
          ref.costEl.textContent = `PPD ${activePpd.pulsesRemaining}×`;
        } else if (activeDecoy) {
          ref.costEl.textContent = `DECOY ${activeDecoy.life.toFixed(1)}s`;
        } else if (cloakWarmupNow) {
          ref.costEl.textContent = `SHD ${(player.cloakShieldLockTimer || 0).toFixed(1)}s`;
        } else if (anyCharging) {
          ref.costEl.textContent = 'CHG';
        } else if (anyBeam || anyTether) {
          ref.costEl.textContent = 'FIRE';
        } else if (ppdTooClose && !isRecharging) {
          ref.costEl.textContent = '<650m';
        } else if (mineAtCap) {
          ref.costEl.textContent = 'CAP';
        } else if (minCdSec > 0.05 && minCdSec < Infinity) {
          ref.costEl.textContent = `${minCdSec.toFixed(1)}s`;
        } else if (ionShieldBlocked) {
          ref.costEl.textContent = 'SHD BLK';
        } else if (shdDisruptorNoShield) {
          ref.costEl.textContent = 'NO SHD';
        } else if (partialOffline) {
          ref.costEl.textContent = partialBadge;
        } else {
          ref.costEl.textContent = 'RDY';
        }
      }

      if (ref.cdFill) {
        ref.cdFill.classList.toggle('is-offline', allOffline);
        ref.cdFill.classList.toggle('is-ion-fried', allFried);
        ref.cdFill.classList.toggle('is-reloading', isRecharging);
        if (allOffline) {
          ref.cdFill.style.width = `${(maxReboot * 100).toFixed(1)}%`;
        } else if (allFried) {
          const friedFrac = HB.Math.clamp(minFriedSec / 6.0, 0.06, 1);
          ref.cdFill.style.width = `${(friedFrac * 100).toFixed(1)}%`;
        } else if (cloakActiveNow) {
          const cloakFrac = HB.Math.clamp(
            (player.cloakTimer || 0) / Math.max(0.5, player.cloakMaxDuration || 6.5),
            0,
            1
          );
          ref.cdFill.style.width = `${(cloakFrac * 100).toFixed(1)}%`;
        } else if (activeTractor) {
          const tFrac = HB.Math.clamp(
            activeTractor.life / Math.max(0.5, activeTractor.maxLife || 3.6),
            0,
            1
          );
          ref.cdFill.style.width = `${(tFrac * 100).toFixed(1)}%`;
        } else if (activeDecoy) {
          const dFrac = HB.Math.clamp(
            activeDecoy.life / Math.max(0.5, activeDecoy.maxLife || 5.5),
            0,
            1
          );
          ref.cdFill.style.width = `${(dFrac * 100).toFixed(1)}%`;
        } else if (anyCharging) {
          ref.cdFill.style.width = `${(chargePct * 100).toFixed(1)}%`;
        } else if (anyBeam || anyTether) {
          let maxRampOrHeat = 0;
          for (let i = 0; i < slots.length; i++) {
            const s = slots[i];
            if (s.beamActive) {
              maxRampOrHeat = Math.max(maxRampOrHeat, HB.Math.clamp(s.beamRamp || 0, 0, 1));
            } else if (s.tetherActive || (s.beamHeat || 0) > 0) {
              maxRampOrHeat = Math.max(maxRampOrHeat, HB.Math.clamp(1 - (s.beamHeat || 0), 0, 1));
            }
          }
          ref.cdFill.style.width = `${(maxRampOrHeat * 100).toFixed(1)}%`;
        } else {
          ref.cdFill.style.width = `${(maxReady * 100).toFixed(1)}%`;
        }
      }
    }

    _updateMountPips(mountPips, slots) {
      if (!mountPips || !slots) return;
      const n = Math.min(mountPips.length, slots.length);
      for (let i = 0; i < n; i++) {
        const pip = mountPips[i];
        const sl = slots[i];
        if (!pip || !sl) continue;
        const isLost = Boolean(sl.sheared);
        const isOff = !isLost && Boolean(sl.offline);
        const isFried = !isLost && !isOff && (sl.ionFriedTimer || 0) > 0.05;
        const cls = isLost ? 'mount-pip mp-lost' : isOff ? 'mount-pip mp-off' : isFried ? 'mount-pip mp-fried' : 'mount-pip mp-ok';
        if (pip.className !== cls) {
          pip.className = cls;
        }
        const fill = pip.firstElementChild;
        if (fill) {
          const pct = isOff ? `${Math.round(HB.Math.clamp(sl.rebootProgress || 0, 0, 1) * 100)}%` : '0%';
          if (fill.style.height !== pct) {
            fill.style.height = pct;
          }
        }
      }
    }

    _updatePipStrip(pipFills, filledValue) {
      if (!pipFills || pipFills.length === 0) return;
      for (let k = 0; k < pipFills.length; k++) {
        const fillEl = pipFills[k];
        const frac = HB.Math.clamp(filledValue - k, 0, 1);
        const pctStr = `${(frac * 100).toFixed(1)}%`;
        if (fillEl.style.width !== pctStr) {
          fillEl.style.width = pctStr;
        }
        const pip = fillEl.parentElement;
        if (pip) {
          pip.classList.toggle('is-full', frac >= 0.999);
          pip.classList.toggle('is-charging', frac > 0.01 && frac < 0.999);
        }
      }
    }

    _updateWarshipWeaponTiles(world, player, cdMult, ionTargetShared, targetFacingShieldUpShared) {
      this._updateWarshipWeaponGroup(
        this.corvetteHudRefs.primary,
        world,
        player,
        cdMult,
        ionTargetShared,
        targetFacingShieldUpShared
      );
      this._updateWarshipWeaponGroup(
        this.corvetteHudRefs.secondary,
        world,
        player,
        cdMult,
        ionTargetShared,
        targetFacingShieldUpShared
      );

      const autoGroup = this.corvetteHudRefs.auto;
      if (!autoGroup || !autoGroup.ref) return;
      const aRef = autoGroup.ref;
      if (autoGroup.isSecCap && player.usesSecondaryCapacitor) {
        const capPct = HB.Math.clamp(
          ((player.secCap || 0) / Math.max(1, player.secCapMax || 100)) * 100,
          0,
          100
        );
        const locked = Boolean(player.secCapLocked);
        const firing = Boolean(player.secCapFiring);
        let bankOff = 0;
        let bankSheared = 0;
        let bankMaxRb = 0;
        for (let bi = 0; bi < autoGroup.slots.length; bi++) {
          const sl = autoGroup.slots[bi];
          if (sl.offline || (sl.ionFriedTimer || 0) > 0.05) {
            bankOff++;
            if (sl.sheared) bankSheared++;
            if (sl.offline && (sl.rebootProgress || 0) > bankMaxRb) bankMaxRb = sl.rebootProgress || 0;
          }
        }
        const totalBank = autoGroup.slots.length;
        const allOffline = totalBank > 0 && bankOff >= totalBank;
        const allSheared = totalBank > 0 && bankSheared >= totalBank;
        const partialOffline = bankOff > 0 && !allOffline;
        if (aRef.mountPips) {
          this._updateMountPips(aRef.mountPips, autoGroup.slots);
        }
        aRef.card.classList.toggle('sec-cap-locked', locked);
        aRef.card.classList.toggle('sec-cap-firing', firing);
        aRef.card.classList.toggle('slot-offline', allOffline);
        aRef.card.classList.toggle('mount-offline', allOffline);
        aRef.card.classList.toggle('mount-partial', partialOffline);
        if (aRef.cdFill) {
          aRef.cdFill.style.width = `${capPct.toFixed(1)}%`;
        }
        const offText = allSheared ? 'LOST' : bankMaxRb > 0.02 ? `FIX ${Math.round(bankMaxRb * 100)}%` : 'OFF';
        if (aRef.pipFills && aRef.pipCount > 1) {
          const exactCharges = (capPct / 100) * aRef.pipCount;
          this._updatePipStrip(aRef.pipFills, exactCharges);
          if (aRef.costEl) {
            const readyCount = Math.floor(exactCharges + 1e-6);
            aRef.costEl.textContent = allOffline
              ? offText
              : locked
                ? 'LOCK'
                : player.secCapOutOfArc
                  ? 'NO ARC'
                  : partialOffline
                    ? `${totalBank - bankOff}/${totalBank}`
                    : readyCount >= 1
                      ? 'RDY'
                      : 'CHG';
          }
        } else if (aRef.costEl) {
          aRef.costEl.textContent = allOffline
            ? offText
            : locked
              ? `LOCK ${Math.round(capPct)}%`
              : player.secCapOutOfArc
                ? 'NO ARC'
                : partialOffline
                  ? `${totalBank - bankOff}/${totalBank}`
                  : `${Math.round(capPct)}%`;
        }
      } else {
        this._updateWarshipWeaponGroup(
          autoGroup,
          world,
          player,
          cdMult,
          ionTargetShared,
          targetFacingShieldUpShared
        );
        aRef.card.classList.toggle('auto-off', !player.autoEnabled);
        aRef.card.classList.toggle('auto-hold', false);
        if (aRef.hotkeyEl) aRef.hotkeyEl.textContent = '[T] PD';
        if (aRef.costEl) {
          const offCnt = autoGroup.slots.filter((sl) => sl.offline || (sl.ionFriedTimer || 0) > 0.05).length;
          if (autoGroup.slots.length > 0 && offCnt >= autoGroup.slots.length) {
            aRef.costEl.textContent = 'OFF';
          } else if (offCnt > 0 && player.autoEnabled) {
            aRef.costEl.textContent = `${autoGroup.slots.length - offCnt}/${autoGroup.slots.length}`;
          } else {
            aRef.costEl.textContent = player.autoEnabled ? 'ON' : 'OFF';
          }
        }
      }
    }

    _updateFighterWeaponTiles(world, player, cdMult, ionTargetShared, targetFacingShieldUpShared) {
      let playerActiveMines = 0;
      if (world.projectiles) {
        for (let i = 0; i < world.projectiles.length; i++) {
          const p = world.projectiles[i];
          if (p.alive && p.isMine && p.owner === player) playerActiveMines++;
        }
      }

      for (let i = 0; i < player.weapons.length; i++) {
        const slot = player.weapons[i];
        const ref = this.weaponSlotRefs[i];
        if (!ref) continue;

        const isCharging = Boolean(slot.charge);
        const isBeaming = Boolean(slot.beamActive);
        const isReloading = (slot.reloadTimer || 0) > 0.02;
        const isCooldown = !isReloading && (slot.cooldownTimer || 0) > 0.05;
        const isIonBlocked = Boolean(
          slot.def &&
            slot.def.isIon &&
            !isReloading &&
            !isCooldown &&
            ionTargetShared &&
            ionTargetShared.alive &&
            targetFacingShieldUpShared
        );
        const minEn = slot.def.zeroEnergy
          ? 0
          : slot.def.fireMode === 'beam'
            ? Math.max(slot.def.energyCost || 4, 6)
            : slot.def.energyCost;
        const lowEnergy = !isCharging && !isBeaming && minEn > 0 && player.energy < minEn;
        const hasMagPips = Boolean(ref.pipFills && slot.def && !slot.def.isMine && slot.def.magSize >= 2 && slot.def.magSize <= 12);
        const hasMinePips = Boolean(ref.pipFills && slot.def && slot.def.isMine);
        const maxMines = (slot.def && slot.def.maxActiveMines) || 3;
        const mineAtCap = Boolean(hasMinePips && playerActiveMines >= maxMines);

        ref.card.classList.toggle('charging', isCharging);
        ref.card.classList.toggle('firing-beam', isBeaming);
        ref.card.classList.toggle('low-energy', lowEnergy);
        ref.card.classList.toggle('is-reloading', isReloading || (!hasMagPips && isCooldown));
        ref.card.classList.toggle('ion-shield-blocked', isIonBlocked);

        if (ref.costEl) {
          if (isCharging) {
            ref.costEl.textContent = 'CHG';
          } else if (isReloading) {
            ref.costEl.textContent = `RLD ${slot.reloadTimer.toFixed(1)}s`;
          } else if (mineAtCap) {
            ref.costEl.textContent = 'CAP';
          } else if (isCooldown && !hasMagPips) {
            ref.costEl.textContent = `${slot.cooldownTimer.toFixed(1)}s`;
          } else if (isIonBlocked) {
            ref.costEl.textContent = 'SHD BLK';
          } else if (hasMagPips) {
            ref.costEl.textContent = 'RDY';
          } else if (slot.def && slot.def.magSize > 0) {
            const magRem = slot.magAmmo !== undefined ? slot.magAmmo : slot.def.magSize;
            ref.costEl.textContent = `${magRem}/${slot.def.magSize}`;
          } else {
            ref.costEl.textContent = 'RDY';
          }
        }

        if (ref.mineBadge) {
          ref.mineBadge.textContent = `MINES ${playerActiveMines}/${maxMines}`;
          ref.mineBadge.classList.toggle('at-cap', playerActiveMines >= maxMines);
        }

        if (hasMagPips) {
          const mSize = slot.def.magSize;
          if (isReloading && slot.def.reloadTime > 0) {
            const relRatio = HB.Math.clamp(1 - slot.reloadTimer / (slot.def.reloadTime * cdMult), 0, 1);
            this._updatePipStrip(ref.pipFills, relRatio * mSize);
          } else {
            const magRem = slot.magAmmo !== undefined ? slot.magAmmo : mSize;
            this._updatePipStrip(ref.pipFills, magRem);
          }
        } else if (hasMinePips) {
          this._updatePipStrip(ref.pipFills, Math.max(0, maxMines - playerActiveMines));
        }

        if (isCharging) {
          const pct = HB.Math.clamp(
            slot.charge.elapsed / Math.max(slot.charge.duration, 0.001),
            0,
            1
          );
          ref.cdFill.style.width = `${(pct * 100).toFixed(1)}%`;
        } else if (isBeaming) {
          ref.cdFill.style.width = `${(HB.Math.clamp(1 - (slot.beamHeat || 0), 0, 1) * 100).toFixed(1)}%`;
        } else if ((slot.reloadTimer || 0) > 0 && slot.def.reloadTime > 0) {
          const relRatio = HB.Math.clamp(1 - slot.reloadTimer / (slot.def.reloadTime * cdMult), 0, 1);
          ref.cdFill.style.width = `${(relRatio * 100).toFixed(1)}%`;
        } else {
          const readyRatio =
            slot.def.cooldown > 0
              ? HB.Math.clamp(1 - slot.cooldownTimer / (slot.def.cooldown * cdMult), 0, 1)
              : 1;
          ref.cdFill.style.width = `${(readyRatio * 100).toFixed(1)}%`;
        }
      }
    }

    _updateForceStatusAndTargetHud(world, player, enemy) {
      // Multi-ship Force Status counter (HOSTILES X/Y · ALLIES X/Y · UNION STANDING) & Allied Fleet Orders bar
      const ships = world.ships || [];
      let totalHostiles = 0;
      let aliveHostiles = 0;
      let totalAllies = 0;
      let aliveAllies = 0;
      let aliveAlliedCombat = 0;
      let aliveUnion = 0;
      for (let i = 0; i < ships.length; i++) {
        const sh = ships[i];
        if (!sh) continue;
        if (sh.team === 'union') {
          if (sh.alive) aliveUnion++;
          continue;
        }
        if (sh.isOrbitalBase) continue;
        if (sh.team !== player.team) {
          totalHostiles++;
          if (sh.alive) aliveHostiles++;
        } else {
          totalAllies++;
          if (sh.alive) {
            aliveAllies++;
            if (!sh.isPlayer && !sh.isFreighter) {
              aliveAlliedCombat++;
            }
          }
        }
      }
      const hasUnion = Boolean(world.unionPlatform || aliveUnion > 0);
      const isMultiShip = totalHostiles > 1 || totalAllies > 1 || hasUnion;
      if (this.elForceRow) {
        this.elForceRow.classList.toggle('hidden', !isMultiShip);
        if (isMultiShip) {
          if (this.elForceHostiles) {
            this.elForceHostiles.textContent = `HOSTILES ${aliveHostiles}/${totalHostiles}`;
          }
          if (this.elForceAllies) {
            this.elForceAllies.textContent = `ALLIES ${aliveAllies}/${totalAllies}`;
          }
          if (this.elForceUnion) {
            this.elForceUnion.classList.toggle('hidden', !hasUnion);
            if (hasUnion) {
              const dip = world.diplomacy || {};
              this.elForceUnion.classList.toggle('is-hostile', Boolean(dip.unionHostileToPlayer));
              this.elForceUnion.classList.toggle(
                'is-warn',
                !dip.unionHostileToPlayer && Boolean(dip.unionWarnPlayer)
              );
              this.elForceUnion.textContent = dip.unionHostileToPlayer
                ? `UNION · HOSTILE (${aliveUnion})`
                : dip.unionWarnPlayer
                  ? `UNION · LEAVE ZONE`
                  : `UNION · NEUTRAL (${aliveUnion})`;
            }
          }
        }
      }

      // 3-Mode Allied Fleet Commands strip: hidden in solo 1v1, visible whenever 1+ allied combat ships exist
      if (this.elFleetOrdersBar) {
        const hasAlliedCombat = aliveAlliedCombat > 0;
        this.elFleetOrdersBar.classList.toggle('hidden', !hasAlliedCombat);
        if (hasAlliedCombat && this.elFleetOrderBtns) {
          const rawOrder = world.fleetOrder || 'escort';
          const activeOrder =
            rawOrder === 'escort' || rawOrder === 'follow'
              ? 'escort'
              : rawOrder === 'focus'
                ? 'focus'
                : 'attack';
          for (let i = 0; i < this.elFleetOrderBtns.length; i++) {
            const btn = this.elFleetOrderBtns[i];
            const isSel = btn.dataset.fleetOrder === activeOrder;
            btn.classList.toggle('selected', isSel);
            btn.setAttribute('aria-checked', isSel ? 'true' : 'false');
          }
        }
      }

      // Locked Target Header Mini-Tag & Enemy AI Skill Tier Badge
      if (this.elEnemyLockTag) {
        const hasLock = Boolean(world.lockedTarget && world.lockedTarget.alive);
        this.elEnemyLockTag.classList.toggle('hidden', !hasLock);
        if (hasLock) {
          this.elEnemyLockTag.textContent = 'MARKED [TAB]';
          this.elEnemyLockTag.classList.remove('unlocked');
        }
      }
      if (this.elEnemySkillBadge) {
        const ai = world.enemyAI;
        const diff = (ai && ai.difficulty) || world.aiDifficulty || 'veteran';
        const isFreighter = Boolean(enemy && enemy.isFreighter);
        const isBase = Boolean(enemy && enemy.isOrbitalBase);
        const eFac = enemy && enemy.faction ? enemy.faction : null;
        if (isFreighter) {
          this.elEnemySkillBadge.textContent = 'CARGO';
          this.elEnemySkillBadge.className = 'enemy-skill-badge';
        } else if (isBase) {
          const rail = enemy.orbitalRail;
          const failLabel = rail && rail.planet ? 'DE-ORBITING' : 'SHIELDS DOWN';
          this.elEnemySkillBadge.textContent =
            enemy.team === 'union'
              ? 'UNION PLATFORM'
              : rail && rail.failed
                ? failLabel
                : enemy.isSiegeBastion
                  ? 'SIEGE BASTION'
                  : (rail && rail.orbitLabel) || 'NEUTRAL BASE';
          this.elEnemySkillBadge.className = enemy.isSiegeBastion
            ? 'enemy-skill-badge skill-ace'
            : 'enemy-skill-badge';
        } else {
          const baseLabel =
            ai && ai.skillLevel
              ? diff === 'rookie'
                ? 'ROOK'
                : diff === 'ace'
                  ? 'ACE'
                  : 'VET'
              : diff === 'rookie'
                ? 'ROOKIE'
                : diff === 'ace'
                  ? 'ACE'
                  : 'VETERAN';
          const facPrefix = eFac ? `${eFac.shortName} · ` : '';
          const lvSuffix = ai && ai.skillLevel ? ` L${ai.skillLevel}` : '';
          this.elEnemySkillBadge.textContent = `${facPrefix}${ai && ai.isNeural ? `NEURAL ${baseLabel}` : baseLabel}${lvSuffix}`;
          this.elEnemySkillBadge.className = `enemy-skill-badge skill-${diff}`;
        }
      }

      // Primary / Locked Enemy Target Telemetry
      const elTopRight =
        this.elEnemyName && typeof this.elEnemyName.closest === 'function'
          ? this.elEnemyName.closest('.hud-top-right')
          : null;
      if (!enemy) {
        if (elTopRight) elTopRight.classList.add('hidden');
        return;
      }
      if (elTopRight) elTopRight.classList.remove('hidden');
      this.elEnemyName.textContent = enemy.name;
      if (this.elEnemyLoadout) {
        if (enemy.isFreighter) {
          this.elEnemyLoadout.textContent = 'UNARMED CARGO TRANSPORT';
        } else {
          const uniqueNames = [];
          for (let i = 0; i < enemy.weapons.length; i++) {
            const sn = enemy.weapons[i].def.shortName;
            if (uniqueNames.indexOf(sn) === -1) uniqueNames.push(sn);
          }
          this.elEnemyLoadout.textContent = uniqueNames.join(' · ');
        }
      }
      if (this.elEnemySubsystems) {
        this.elEnemySubsystems.textContent = enemy.isFreighter
          ? 'CONVOY OBJECTIVE (+1 RAID PT)'
          : enemy.isSiegeBastion
            ? 'SIEGE OBJECTIVE · DUAL SPINNING SHIELDS'
            : enemy.isOrbitalBase
              ? enemy.team === 'union'
                ? 'ARAVEL UNION · FORTIFIED ORBITAL GRID'
                : 'NEUTRAL DEFENSE · DUAL SPINNING SHIELDS'
              : enemy.subsystems
                ? enemy.subsystems.summary
                : 'STANDARD FIT';
      }

      const eHullPct = HB.Math.clamp(enemy.hull / enemy.maxHull, 0, 1);
      const eDrainPct = HB.Math.clamp(
        (enemy.hullDrainVisual !== undefined ? enemy.hullDrainVisual : enemy.hull) / enemy.maxHull,
        eHullPct,
        1
      );
      this.elEnemyHullText.textContent = `${Math.ceil(enemy.hull)} / ${enemy.maxHull}`;
      if (this.elEnemyHullDrain) {
        this.elEnemyHullDrain.style.width = `${(eDrainPct * 100).toFixed(1)}%`;
      }
      this.elEnemyHullFill.style.width = `${(eHullPct * 100).toFixed(1)}%`;

      const enemyHasShield = !(enemy.def && enemy.def.hasShield === false);
      const enemyHasQuad = Boolean(enemy.hasQuadShields && enemy.shields);
      const showFlatEnemyShield = enemyHasShield && !enemyHasQuad;
      if (this.elEnemyShieldRow) {
        this.elEnemyShieldRow.classList.toggle('hidden', !showFlatEnemyShield);
      }
      if (showFlatEnemyShield) {
        if (this.elEnemyReactorLabel) {
          this.elEnemyReactorLabel.textContent = 'SHIELDS';
        }
        const eShieldPct = HB.Math.clamp(enemy.energy / Math.max(1, enemy.maxEnergy), 0, 1);
        const ePctInt = Math.round(eShieldPct * 100);
        const eBlown = (enemy.shieldRebootTimer || 0) > 0;
        const eCritical = !eBlown && eShieldPct <= 0.25;
        const eStrained = !eBlown && eShieldPct <= 0.55 && eShieldPct > 0.25;

        this.elEnemyEnergyText.textContent = eBlown
          ? `DOWN · ${enemy.shieldRebootTimer.toFixed(1)}s`
          : `${ePctInt}%`;
        this.elEnemyEnergyFill.style.width = `${(eShieldPct * 100).toFixed(1)}%`;
        this.elEnemyEnergyFill.classList.remove('is-hot', 'is-overheat', 'is-shield', 'is-strained', 'is-critical');
        this.elEnemyEnergyFill.classList.add(
          eBlown || eCritical ? 'is-critical' : eStrained ? 'is-strained' : 'is-shield'
        );
      }

      const range = Math.round(
        HB.Math.dist(player.body.x, player.body.y, enemy.body.x, enemy.body.y)
      );
      this.elEnemyRange.textContent = `${range}m`;

      if (enemy.alive) {
        if (enemy.isFreighter) {
          this.elEnemyAspect.textContent = 'CONVOY';
          this.elEnemyAspect.className = 'aspect-tag aspect-flank';
        } else if (!enemyHasShield) {
          this.elEnemyAspect.textContent = '';
          this.elEnemyAspect.className = 'aspect-tag hidden';
        } else if (enemyHasQuad) {
          const facingKey = enemy.classifyArmorArc(player.body.x, player.body.y);
          const facingUp = enemy.isShieldUpOnArc(facingKey);
          const lbl =
            facingKey === 'front' ? 'FORE' : facingKey === 'rear' ? 'AFT' : facingKey === 'left' ? 'PORT' : 'STBD';
          if (facingUp) {
            const pct = Math.round(enemy.getQuadShieldRatio(facingKey) * 100);
            this.elEnemyAspect.textContent = `${lbl} SHD ${pct}%`;
            this.elEnemyAspect.className = 'aspect-tag aspect-front';
          } else {
            this.elEnemyAspect.textContent = `${lbl} DOWN!`;
            this.elEnemyAspect.className = 'aspect-tag aspect-flank';
          }
        } else {
          const enemyExposedArc = enemy.classifyHitArc(player.body.x, player.body.y);
          if (enemyExposedArc !== 'FRONT') {
            this.elEnemyAspect.textContent = 'EXPOSED';
            this.elEnemyAspect.className = 'aspect-tag aspect-flank';
          } else {
            this.elEnemyAspect.textContent = enemy.shieldActive ? 'SHIELDED' : 'SHIELD ARC';
            this.elEnemyAspect.className = 'aspect-tag aspect-front';
          }
        }
        this.elEnemyState.textContent = world.enemyAI ? world.enemyAI.state : 'ACTIVE';
      } else {
        this.elEnemyAspect.textContent = enemy.dockedSafe ? 'DOCKED SAFE' : 'DESTROYED';
        this.elEnemyAspect.className = `aspect-tag ${enemy.dockedSafe ? 'aspect-front' : 'aspect-rear'}`;
        this.elEnemyState.textContent = enemy.dockedSafe ? 'SAFE' : 'OFFLINE';
      }

      // Marked Target 4-Quadrant Shield + 4-Arc Directional Armor Schematic & Active Alerts (silence = healthy!)
      if (this.elEnemyArmorRow) {
        const showArmor = Boolean(enemy.alive && enemy.hasDirectionalArmor && enemy.armor);
        this.elEnemyArmorRow.classList.toggle('hidden', !showArmor);
        if (showArmor) {
          const a = enemy.armor;
          this._drawQuadShipSchematic(this.elEnemyArmorCanvas, enemy);
          if (this.elEnemyArmorSummary) {
            if (enemy.hasQuadShields && enemy.shields) {
              const fPct = Math.round((enemy.getQuadShieldRatio ? enemy.getQuadShieldRatio('front') : 0) * 100);
              const pPct = Math.round((enemy.getQuadShieldRatio ? enemy.getQuadShieldRatio('left') : 0) * 100);
              const sPct = Math.round((enemy.getQuadShieldRatio ? enemy.getQuadShieldRatio('right') : 0) * 100);
              const aPct = Math.round((enemy.getQuadShieldRatio ? enemy.getQuadShieldRatio('rear') : 0) * 100);
              this.elEnemyArmorSummary.textContent = `SHD F${fPct} · P${pPct} · S${sPct} · A${aPct}`;
            } else {
              const am = enemy.maxArmor || { front: 1, left: 1, right: 1, rear: 1 };
              const fPct = Math.round(HB.Math.clamp((a.front || 0) / Math.max(1, am.front || 1), 0, 1) * 100);
              const pPct = Math.round(HB.Math.clamp((a.left || 0) / Math.max(1, am.left || 1), 0, 1) * 100);
              const sPct = Math.round(HB.Math.clamp((a.right || 0) / Math.max(1, am.right || 1), 0, 1) * 100);
              const aPct = Math.round(HB.Math.clamp((a.rear || 0) / Math.max(1, am.rear || 1), 0, 1) * 100);
              this.elEnemyArmorSummary.textContent = `ARM F${fPct} · P${pPct} · S${sPct} · A${aPct}`;
            }
            this.elEnemyArmorSummary.classList.remove('hidden');
          }
          if (this.elEnemySysAlerts) {
            const pillsHtml = this._buildSystemAlertPillsHtml(enemy, false, 4);
            const hasAlerts = pillsHtml.length > 0;
            this.elEnemySysAlerts.classList.toggle('hidden', !hasAlerts);
            this.elEnemySysAlerts.classList.toggle('has-alerts', hasAlerts);
            if (this._lastEnemyAlertHtml !== pillsHtml) {
              this._lastEnemyAlertHtml = pillsHtml;
              this.elEnemySysAlerts.innerHTML = pillsHtml;
            }
          }
        }
      }
    }

    /** Format compact high-contrast SFB system status pills (silence = healthy!) */
    _buildSystemAlertPillsHtml(target, isPlayer, maxPills) {
      if (!target || !target.alive) return '';
      const pills = [];
      const addPill = (text, cls) => {
        pills.push(`<span class="sys-alert-pill ${cls}">${text}</span>`);
      };

      const compactMountName = (sl) => {
        const m = sl && sl.mount;
        if (!m || !m.label) return 'GUN';
        const raw = String(m.label)
          .toUpperCase()
          .replace(/CAPITAL\s+BATTERY/g, 'MAIN')
          .replace(/CAPITAL\s+TACTICAL\s+BAY/g, 'TAC BAY')
          .replace(/TACTICAL\s+BAY/g, 'TAC')
          .replace(/SECONDARY\s+BANK/g, 'SEC')
          .replace(/SECONDARY/g, 'SEC')
          .replace(/ORDNANCE\s+POD/g, 'POD')
          .replace(/BROADSIDE/g, 'GUN')
          .replace(/BATTERY/g, 'GUN')
          .replace(/PROW\s+GUN/g, 'PROW')
          .replace(/TURRET/g, '')
          .replace(/\bPORT\b/g, 'P')
          .replace(/\bSTBD\b/g, 'S')
          .replace(/\bFORE\b/g, 'F')
          .replace(/\bAFT\b/g, 'A')
          .replace(/\bBOW\b/g, 'F')
          .replace(/\s+/g, ' ')
          .trim();
        return raw.length > 11 ? raw.slice(0, 11).trim() : raw;
      };

      // 1. Highest priority: Permanently sheared or knocked-offline mounts & Ion-fried mounts
      const weapons = Array.isArray(target.weapons) ? target.weapons : [];
      for (let i = 0; i < weapons.length; i++) {
        const sl = weapons[i];
        if (!sl || !sl.mount) continue;
        if (sl.sheared) {
          addPill(`${compactMountName(sl)} LOST`, 'pill-lost');
        } else if (sl.offline) {
          const rb = Math.round((sl.rebootProgress || 0) * 100);
          addPill(rb > 4 ? `${compactMountName(sl)} ${rb}%` : `${compactMountName(sl)} OFF`, 'pill-off');
        } else if ((sl.ionFriedTimer || 0) > 0.05) {
          addPill(`${compactMountName(sl)} ION`, 'pill-ion');
        }
      }

      // 2. Engine damage (uses ship's true engineDamagePenalty!)
      const engDmg = target.engineDamage || 0;
      if (engDmg >= 0.15) {
        const engPen = (target.def && target.def.engineDamagePenalty) || 0.30;
        const pct = Math.max(5, Math.round(engDmg * engPen * 100));
        const engRb = Math.round((target.engineRebootProgress || 0) * 100);
        addPill(
          isPlayer && engRb > 5 ? `ENG -${pct}% (${engRb}%)` : `ENG -${pct}%`,
          engDmg >= 0.5 ? 'pill-off' : 'pill-warn'
        );
      }

      // 3. Core strain (<30% hull: -20% shield/reactor recharge)
      if (target.coreStrain) {
        addPill('CORE -20%', 'pill-core');
      }

      // 4. Tractor / Ion disruption (primarily on enemy target)
      if ((target.tractorLockedTimer || 0) > 0.05) {
        addPill('TRACTORED', 'pill-ion');
      }
      if ((target.disruptedTimer || 0) > 0.05) {
        addPill(`ION ${target.disruptedTimer.toFixed(1)}s`, 'pill-ion');
      }

      // 5. Breached armor arcs & down shield quadrants
      const a = target.hasDirectionalArmor && target.armor ? target.armor : null;
      const s = target.hasQuadShields && target.shields ? target.shields : null;
      const qDefs = [
        { k: 'front', n: 'FORE' },
        { k: 'left', n: 'PORT' },
        { k: 'right', n: 'STBD' },
        { k: 'rear', n: 'AFT' }
      ];
      const shownArc = {};
      if (s) {
        for (let qi = 0; qi < qDefs.length; qi++) {
          const q = qDefs[qi];
          const dt = s.downTimers[q.k] || 0;
          if (dt > 0) {
            shownArc[q.k] = true;
            const isOpen = Boolean(a && a[q.k] <= 0);
            addPill(isOpen ? `${q.n} OPEN` : `${q.n} DN ${dt.toFixed(0)}s`, isOpen ? 'pill-warn' : 'pill-shd');
          }
        }
      }
      if (a) {
        for (let qi = 0; qi < qDefs.length; qi++) {
          const q = qDefs[qi];
          if (a[q.k] <= 0 && !shownArc[q.k]) {
            addPill(`${q.n} OPEN`, 'pill-warn');
          }
        }
      }

      if (pills.length === 0) return '';
      const limit = maxPills || 4;
      if (pills.length <= limit) return pills.join('');
      const extra = pills.length - (limit - 1);
      return `${pills.slice(0, limit - 1).join('')}<span class="sys-alert-pill pill-more">+${extra}</span>`;
    }

    /** Draw High-Visibility SFB SSD Paper-Doll (200x200 logical on 400x400 Retina canvas) */
    _drawQuadShipSchematic(canvas, target) {
      if (!canvas || !target) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const cw = canvas.width || 400;
      const ch = canvas.height || 400;
      ctx.clearRect(0, 0, cw, ch);
      ctx.save();
      ctx.scale(cw / 200, ch / 200);

      const cx = 100;
      const cy = 100;
      const up = -Math.PI * 0.5;
      const a = target.armor;
      const gap = 0.085;
      const arcs = HB.Geom.quadArcs(a, gap, { offset: up });
      const nowSec = typeof performance !== 'undefined' ? performance.now() * 0.001 : 0;

      // 0. 1984 OVA Technical Blueprint Grid + Corner Registration Ticks
      ctx.save();
      ctx.strokeStyle = 'rgba(138, 174, 214, 0.08)';
      ctx.lineWidth = 1;
      for (let g = 20; g < 200; g += 20) {
        ctx.beginPath();
        ctx.moveTo(g, 0);
        ctx.lineTo(g, 200);
        ctx.moveTo(0, g);
        ctx.lineTo(200, g);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(76, 201, 240, 0.16)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(cx, 18);
      ctx.lineTo(cx, 182);
      ctx.moveTo(18, cy);
      ctx.lineTo(182, cy);
      ctx.stroke();
      ctx.setLineDash([]);

      // Corner ticks
      ctx.strokeStyle = 'rgba(126, 212, 248, 0.36)';
      ctx.lineWidth = 1.4;
      const cp = 5;
      const cl = 9;
      ctx.beginPath();
      ctx.moveTo(cp, cp + cl); ctx.lineTo(cp, cp); ctx.lineTo(cp + cl, cp);
      ctx.moveTo(200 - cp - cl, cp); ctx.lineTo(200 - cp, cp); ctx.lineTo(200 - cp, cp + cl);
      ctx.moveTo(200 - cp, 200 - cp - cl); ctx.lineTo(200 - cp, 200 - cp); ctx.lineTo(200 - cp - cl, 200 - cp);
      ctx.moveTo(cp + cl, 200 - cp); ctx.lineTo(cp, 200 - cp); ctx.lineTo(cp, 200 - cp - cl);
      ctx.stroke();
      ctx.restore();

      // Brief crimson perimeter hit-flash when a system is knocked offline or sheared
      const hitFlash = HB.Math.clamp(target.sysHitFlashTimer || 0, 0, 1);
      if (hitFlash > 0.02) {
        ctx.save();
        ctx.fillStyle = `rgba(244, 63, 94, ${(hitFlash * 0.25).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(cx, cy, 90, 0, HB.Math.TWO_PI);
        ctx.fill();
        ctx.restore();
      }

      // 1. Outer Ring: 4-Quadrant Shields + Live Quadrant % / DOWN Readouts
      const shieldR = 75.5;
      if (target.hasQuadShields && target.shields) {
        const s = target.shields;
        const isCloakedOff = Boolean(target.cloaked);
        const isCloakWarmup = !isCloakedOff && (target.cloakShieldLockTimer || 0) > 0.05;
        const thick = HB.Math.clamp(target.shieldThicknessVisual || 1.0, 0.35, 2.2);
        const isHiShd = !isCloakedOff && !isCloakWarmup && (thick > 1.38 || target.shieldMode === 'high_shields');
        const isHiEng = !isCloakedOff && !isCloakWarmup && (thick < 0.65 || target.shieldMode === 'high_engines');
        const lineW = isHiShd ? 8.5 : isHiEng ? 3.5 : 6.0;

        for (let i = 0; i < arcs.length; i++) {
          const sp = arcs[i];
          const shieldKey = sp.key;
          const downSec = s.downTimers[shieldKey] || 0;
          const isDown = downSec > 0 || (s[shieldKey] || 0) <= 0;
          const pct = target.getQuadShieldRatio(shieldKey);

          ctx.save();
          ctx.lineCap = 'round';
          // Subtle recessed shield track
          ctx.strokeStyle = 'rgba(148, 184, 218, 0.12)';
          ctx.lineWidth = 6.0;
          ctx.beginPath();
          ctx.arc(cx, cy, shieldR, sp.start, sp.end);
          ctx.stroke();

          if (isCloakedOff) {
            ctx.strokeStyle = 'rgba(167, 139, 250, 0.50)';
            ctx.lineWidth = 3.5;
            ctx.setLineDash([6, 6]);
            ctx.beginPath();
            ctx.arc(cx, cy, shieldR, sp.start, sp.end);
            ctx.stroke();
          } else if (isCloakWarmup) {
            const pulseA = 0.48 + 0.38 * Math.sin(nowSec * 14 + i);
            ctx.strokeStyle = rgba(RGB.AMBER, pulseA);
            ctx.lineWidth = 4.8;
            ctx.setLineDash([7, 5]);
            ctx.beginPath();
            ctx.arc(cx, cy, shieldR, sp.start, sp.end);
            ctx.stroke();
          } else if (isDown) {
            const dp = 0.55 + 0.40 * Math.sin(nowSec * 8 + i);
            ctx.strokeStyle = `rgba(244, 63, 94, ${dp.toFixed(3)})`;
            ctx.lineWidth = 4.2;
            ctx.setLineDash([6, 6]);
            ctx.beginPath();
            ctx.arc(cx, cy, shieldR, sp.start, sp.end);
            ctx.stroke();
          } else {
            const baseCol = pct <= 0.25 ? '#ff6b5a' : pct <= 0.55 ? '#fbbf24' : isHiShd ? '#7dd3fc' : '#38bdf8';
            if (isHiEng) {
              ctx.setLineDash([8, 5]);
              ctx.globalAlpha = 0.72;
            }
            ctx.strokeStyle = baseCol;
            ctx.lineWidth = lineW;
            ctx.beginPath();
            ctx.arc(cx, cy, isHiShd ? shieldR + 1.2 : isHiEng ? shieldR - 1.0 : shieldR, sp.start, sp.end);
            ctx.stroke();

            if (isHiShd && pct > 0.25) {
              ctx.strokeStyle = '#e0f7ff';
              ctx.globalAlpha = 0.78;
              ctx.lineWidth = 2.2;
              ctx.beginPath();
              ctx.arc(cx, cy, shieldR - 5.2, sp.start + 0.03, sp.end - 0.03);
              ctx.stroke();
            }
          }
          ctx.restore();
        }

        // Crisp live Quadrant Shield Readouts around the ring (F / A top & bottom, P / S left & right)
        const drawQuadLabel = (key, shortTag, lx, ly, stacked) => {
          const downSec = s.downTimers[key] || 0;
          const isDown = downSec > 0 || (s[key] || 0) <= 0;
          const pctInt = Math.round(target.getQuadShieldRatio(key) * 100);
          const col = isCloakedOff
            ? '#c4b5fd'
            : isDown
              ? '#fda4af'
              : pctInt <= 25
                ? '#ff8070'
                : pctInt <= 55
                  ? '#fde68a'
                  : '#bae6fd';
          ctx.save();
          ctx.font = HB.Draw.monoFont(800, 10.5);
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = col;
          if (stacked) {
            ctx.fillText(shortTag, lx, ly - 5.5);
            ctx.fillText(isDown ? `DN${Math.ceil(downSec)}` : `${pctInt}`, lx, ly + 6.0);
          } else {
            ctx.fillText(isDown ? `${shortTag} DN ${Math.ceil(downSec)}s` : `${shortTag} ${pctInt}%`, lx, ly);
          }
          ctx.restore();
        };
        drawQuadLabel('front', 'F', cx, 11.5, false);
        drawQuadLabel('rear', 'A', cx, 189.0, false);
        drawQuadLabel('left', 'P', 12.5, cy, true);
        drawQuadLabel('right', 'S', 187.5, cy, true);
      } else if (target.def && target.def.hasShield !== false) {
        const shHalf =
          typeof target.getActiveShieldHalfAngle === 'function'
            ? target.getActiveShieldHalfAngle()
            : target.def.frontArcHalfAngle || Math.PI * 0.5;
        if (shHalf > 0.02) {
          ctx.save();
          ctx.strokeStyle = target.shieldActive ? '#38bdf8' : 'rgba(56, 189, 248, 0.30)';
          ctx.lineWidth = target.shieldActive ? 6.0 : 3.2;
          ctx.beginPath();
          ctx.arc(cx, cy, shieldR, up - shHalf, up + shHalf);
          ctx.stroke();
          ctx.restore();
        }
      }

      // 2. Middle Ring: 4 Cardinal Armor Plates + Quadrant Dividers + Sheared Hatch
      const armorR = 62.5;
      const isArcSheared = (arcKey) => {
        if (typeof target.isArcDetached === 'function' && target.isArcDetached(arcKey)) return true;
        if (target.hasShatteredParts && target.shatteredParts) {
          const layout = typeof target.getHullPartLayout === 'function' ? target.getHullPartLayout() : null;
          const list = layout && layout.arcParts && layout.arcParts[arcKey];
          if (Array.isArray(list)) {
            for (let li = 0; li < list.length; li++) {
              if (target.shatteredParts[list[li]]) return true;
            }
          }
        }
        return false;
      };
      const shearedLeft = isArcSheared('left');
      const shearedRight = isArcSheared('right');
      const shearedFront = isArcSheared('front');
      const shearedRear = isArcSheared('rear');

      // Subtle 45-degree quadrant divider ticks between Armor & Shield rings
      ctx.save();
      ctx.strokeStyle = 'rgba(148, 184, 218, 0.25)';
      ctx.lineWidth = 1.1;
      for (let q = 0; q < 4; q++) {
        const ang = -Math.PI * 0.25 + q * Math.PI * 0.5;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * (armorR - 5), cy + Math.sin(ang) * (armorR - 5));
        ctx.lineTo(cx + Math.cos(ang) * (shieldR + 4), cy + Math.sin(ang) * (shieldR + 4));
        ctx.stroke();
      }
      ctx.restore();

      if (a) {
        const armorVals = [
          { key: 'front', val: a.front, max: a.maxFront, start: arcs[0].start, end: arcs[0].end, sheared: shearedFront },
          { key: 'right', val: a.right, max: a.maxRight, start: arcs[1].start, end: arcs[1].end, sheared: shearedRight },
          { key: 'rear', val: a.rear, max: a.maxRear, start: arcs[2].start, end: arcs[2].end, sheared: shearedRear },
          { key: 'left', val: a.left, max: a.maxLeft, start: arcs[3].start, end: arcs[3].end, sheared: shearedLeft }
        ];
        for (let i = 0; i < armorVals.length; i++) {
          const sp = armorVals[i];
          const pct = sp.max > 0 ? HB.Math.clamp(sp.val / sp.max, 0, 1) : 0;
          ctx.save();
          ctx.lineCap = 'round';
          if (sp.sheared) {
            const pA = 0.62 + 0.35 * Math.sin(nowSec * 7.5 + i);
            ctx.strokeStyle = `rgba(244, 63, 94, ${pA.toFixed(3)})`;
            ctx.lineWidth = 6.2;
            ctx.setLineDash([4, 5]);
          } else if (pct <= 0) {
            ctx.strokeStyle = 'rgba(244, 63, 94, 0.85)';
            ctx.lineWidth = 4.6;
            ctx.setLineDash([6, 5]);
          } else {
            ctx.strokeStyle = pct > 0.6 ? '#52e5b7' : '#fbbf24';
            ctx.lineWidth = 6.6;
          }
          ctx.beginPath();
          ctx.arc(cx, cy, armorR, sp.start, sp.end);
          ctx.stroke();
          ctx.restore();
        }
      }

      // 3. Ship Silhouette Cutaway (Real HD Sprite Clipped by Detached/Shattered Hull Parts + Blueprint Fallback)
      const hullId = target.def && target.def.id;
      const sprVariant = target.factionId || (target.isPlayer ? 'ally' : 'enemy');
      const ovaSpr =
        hullId && HB.Sprites && HB.Sprites.getPreviewSprite
          ? HB.Sprites.getPreviewSprite(hullId, sprVariant)
          : null;
      const layout = typeof target.getHullPartLayout === 'function' ? target.getHullPartLayout() : null;

      ctx.save();
      ctx.translate(cx, cy);
      if (ovaSpr && ovaSpr.img) {
        const half = 54;
        ctx.save();
        ctx.rotate(-Math.PI * 0.5); // Rotate nose (+X in sprite) cleanly UP (-Y on SSD)

        // Apply exact evenodd hull-part clipping so sheared wings/sponsons literally vanish from the SSD!
        const hasDetach = Boolean(target.hasDetachedParts && target.detachedParts);
        const hasShatter = Boolean(target.hasShatteredParts && target.shatteredParts);
        if (layout && layout.parts && (hasDetach || hasShatter)) {
          const ext = half * 1.18;
          ctx.beginPath();
          ctx.rect(-ext, -ext, ext * 2, ext * 2);
          const traceNorm = (poly) => {
            if (!poly || poly.length < 3) return;
            ctx.moveTo(poly[0][0] * half, poly[0][1] * half);
            for (let pi = 1; pi < poly.length; pi++) {
              ctx.lineTo(poly[pi][0] * half, poly[pi][1] * half);
            }
            ctx.closePath();
          };
          if (hasDetach) {
            const dk = Object.keys(target.detachedParts);
            for (let di = 0; di < dk.length; di++) {
              const pDef = target.detachedParts[dk[di]] && layout.parts[dk[di]];
              if (pDef && pDef.poly) traceNorm(pDef.poly);
            }
          }
          if (hasShatter) {
            const sk = Object.keys(target.shatteredParts);
            for (let si = 0; si < sk.length; si++) {
              const k = sk[si];
              if (!target.shatteredParts[k] || (hasDetach && target.detachedParts[k])) continue;
              const pDef = layout.parts[k];
              if (pDef && Array.isArray(pDef.shatterBites)) {
                for (let bi = 0; bi < pDef.shatterBites.length; bi++) {
                  if (pDef.shatterBites[bi] && pDef.shatterBites[bi].poly) {
                    traceNorm(pDef.shatterBites[bi].poly);
                  }
                }
              }
            }
          }
          ctx.clip('evenodd');
        }

        ctx.globalAlpha = target.coreStrain ? 0.48 : 0.56;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(ovaSpr.img, -half, -half, half * 2, half * 2);
        ctx.restore();

        // Highlight crimson fracture seams along any sheared/shattered sections right on the SSD!
        if (layout && layout.parts && (hasDetach || hasShatter)) {
          ctx.save();
          ctx.rotate(-Math.PI * 0.5);
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          const drawSeam = (seam) => {
            if (!seam || seam.length < 2) return;
            ctx.strokeStyle = '#ff5a5f';
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.moveTo(seam[0][0] * half, seam[0][1] * half);
            for (let si = 1; si < seam.length; si++) {
              ctx.lineTo(seam[si][0] * half, seam[si][1] * half);
            }
            ctx.stroke();
          };
          if (hasDetach) {
            const dk = Object.keys(target.detachedParts);
            for (let di = 0; di < dk.length; di++) {
              const pDef = target.detachedParts[dk[di]] && layout.parts[dk[di]];
              if (pDef && pDef.seam) drawSeam(pDef.seam);
            }
          }
          if (hasShatter) {
            const sk = Object.keys(target.shatteredParts);
            for (let si = 0; si < sk.length; si++) {
              const k = sk[si];
              if (!target.shatteredParts[k] || (hasDetach && target.detachedParts[k])) continue;
              const pDef = layout.parts[k];
              if (pDef && Array.isArray(pDef.shatterBites)) {
                for (let bi = 0; bi < pDef.shatterBites.length; bi++) {
                  if (pDef.shatterBites[bi] && pDef.shatterBites[bi].seam) {
                    drawSeam(pDef.shatterBites[bi].seam);
                  }
                }
              }
            }
          }
          ctx.restore();
        }
      } else {
        // Crisp blueprint hull polygon fallback (e.g. Destroyer or pre-load)
        const leftW = shearedLeft ? 18 : 34;
        const rightW = shearedRight ? 18 : 34;
        const foreY = shearedFront ? -34 : -48;
        const aftY = shearedRear ? 34 : 44;
        ctx.fillStyle = target.coreStrain
          ? 'rgba(124, 45, 18, 0.58)'
          : target.isPlayer
            ? 'rgba(30, 52, 82, 0.78)'
            : 'rgba(54, 34, 48, 0.74)';
        ctx.strokeStyle = target.coreStrain
          ? '#fb923c'
          : target.isPlayer
            ? 'rgba(148, 197, 255, 0.72)'
            : 'rgba(248, 113, 113, 0.65)';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(0, foreY);
        ctx.lineTo(rightW * 0.45, -26);
        ctx.lineTo(rightW, 6);
        ctx.lineTo(rightW * 0.75, aftY);
        ctx.lineTo(-leftW * 0.75, aftY);
        ctx.lineTo(-leftW, 6);
        ctx.lineTo(-leftW * 0.45, -26);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();

      // 4. Reactor / Core Module (seated cleanly above stern engines so weapon boxes never occlude it!)
      ctx.save();
      const coreY = cy + 28;
      if (target.coreStrain) {
        const corePulse = 0.72 + 0.28 * Math.sin(nowSec * 9.0);
        ctx.fillStyle = `rgba(194, 65, 12, ${corePulse.toFixed(3)})`;
        ctx.strokeStyle = '#ffedd5';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(cx - 22, coreY - 6.5, 44, 13, 3);
        ctx.fill();
        ctx.stroke();
        ctx.font = HB.Draw.monoFont(900, 8.8);
        ctx.fillStyle = '#fff7ed';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('CORE!', cx, coreY + 0.4);
      } else {
        ctx.fillStyle = 'rgba(10, 18, 34, 0.78)';
        ctx.strokeStyle = 'rgba(148, 197, 255, 0.36)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.roundRect(cx - 18, coreY - 5.5, 36, 11, 2.5);
        ctx.fill();
        ctx.stroke();
        ctx.font = HB.Draw.monoFont(800, 7.5);
        ctx.fillStyle = 'rgba(186, 230, 253, 0.68)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('CORE', cx, coreY + 0.4);
      }
      ctx.restore();

      // 5. Large Stern Engine Block (ENG bar at aft of hull: Mint -> Amber -> Pulsing Red + Reboot bar)
      if (target.hasDirectionalArmor) {
        const engDmg = HB.Math.clamp(target.engineDamage || 0, 0, 1);
        const engRb = HB.Math.clamp(target.engineRebootProgress || 0, 0, 1);
        const engPen = (target.def && target.def.engineDamagePenalty) || 0.30;
        const penPct = Math.max(5, Math.round(engDmg * engPen * 100));
        const ew = 54;
        const eh = 13.5;
        const ex = cx - ew * 0.5;
        const ey = cy + 38.5;
        ctx.save();
        ctx.fillStyle = 'rgba(7, 12, 24, 0.90)';
        ctx.fillRect(ex - 1, ey - 1, ew + 2, eh + 2);
        if (engDmg >= 0.5) {
          const ep = 0.65 + 0.35 * Math.sin(nowSec * 8.5);
          ctx.fillStyle = `rgba(225, 29, 72, ${ep.toFixed(3)})`;
          ctx.fillRect(ex, ey, ew, eh);
          if (engRb > 0.03) {
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(ex, ey + eh - 3.2, ew * engRb, 3.2);
          }
        } else if (engDmg >= 0.15) {
          ctx.fillStyle = 'rgba(120, 53, 15, 0.72)';
          ctx.fillRect(ex, ey, ew, eh);
          ctx.fillStyle = '#fbbf24';
          ctx.fillRect(ex, ey, ew * (1 - engDmg * 0.65), eh);
          if (engRb > 0.03) {
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(ex, ey + eh - 3.0, ew * engRb, 3.0);
          }
        } else {
          ctx.fillStyle = 'rgba(16, 185, 129, 0.88)';
          ctx.fillRect(ex, ey, ew, eh);
        }
        ctx.strokeStyle = engDmg >= 0.5 ? '#fecdd3' : engDmg >= 0.15 ? '#fde68a' : '#052e23';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(ex, ey, ew, eh);

        ctx.font = HB.Draw.monoFont(900, 8.8);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = engDmg >= 0.5 ? '#ffffff' : '#04111a';
        ctx.fillText(engDmg >= 0.15 ? `ENG -${penPct}%` : 'ENGINES', cx, ey + eh * 0.5 + 0.3);
        ctx.restore();
      }

      // 6. Large Per-Mount SFB Weapon Boxes (with weapon-group codes L/R/M/P, reboot % & bold X when sheared!)
      const weapons = Array.isArray(target.weapons) ? target.weapons : [];
      if (weapons.length > 0) {
        let maxAbsX = 18;
        let maxAbsY = 18;
        for (let i = 0; i < weapons.length; i++) {
          const m = weapons[i] && weapons[i].mount;
          if (!m) continue;
          const ax = Math.abs(m.x || 0);
          const ay = Math.abs(m.y || 0);
          if (ax > maxAbsX) maxAbsX = ax;
          if (ay > maxAbsY) maxAbsY = ay;
        }
        const span = Math.max(maxAbsX, maxAbsY, 1);

        const pts = [];
        for (let i = 0; i < weapons.length; i++) {
          const sl = weapons[i];
          const m = sl && sl.mount;
          if (!m) continue;
          // Local +X = forward (-Y on SSD), +Y = starboard (+X on SSD)
          let px = cx + HB.Math.clamp((m.y || 0) / span, -1, 1) * 35;
          let py = cy - 6 - HB.Math.clamp((m.x || 0) / span, -1, 1) * 34;
          // Keep weapon boxes cleanly clear of the CORE + ENGINES stern stack
          if (py > cy + 12) py = cy + 12;
          const sz = m.size === 'large' ? 18.5 : m.size === 'medium' ? 16.5 : 14.0;
          pts.push({ sl, m, px, py, sz });
        }
        // Clean repulsion pass so every mount box is cleanly separated and readable
        for (let iter = 0; iter < 5; iter++) {
          for (let i = 0; i < pts.length; i++) {
            for (let j = i + 1; j < pts.length; j++) {
              const dx = pts[j].px - pts[i].px;
              const dy = pts[j].py - pts[i].py;
              const minD = (pts[i].sz + pts[j].sz) * 0.58 + 2.5;
              const d = Math.hypot(dx, dy);
              if (d < minD) {
                const push = (minD - d) * 0.52;
                const ang = d > 0.01 ? Math.atan2(dy, dx) : (i % 2 === 0 ? 0 : Math.PI);
                pts[i].px -= Math.cos(ang) * push;
                pts[i].py -= Math.sin(ang) * push;
                pts[j].px += Math.cos(ang) * push;
                pts[j].py += Math.sin(ang) * push;
              }
            }
          }
          // Clamp inside armor ring & clear of CORE + stern engine stack
          for (let i = 0; i < pts.length; i++) {
            const p = pts[i];
            if (p.py > cy + 13) p.py = cy + 13;
            const r = Math.hypot(p.px - cx, p.py - cy);
            const maxR = armorR - p.sz * 0.72 - 3;
            if (r > maxR && r > 0.01) {
              p.px = cx + ((p.px - cx) / r) * maxR;
              p.py = cy + ((p.py - cy) / r) * maxR;
            }
          }
        }

        // Draw healthy boxes first, then Ion/Offline/Sheared boxes on top so damage always stands out
        pts.sort((p1, p2) => {
          const rank = (s) => (s.sheared ? 3 : s.offline ? 2 : (s.ionFriedTimer || 0) > 0.05 ? 1 : 0);
          return rank(p1.sl) - rank(p2.sl);
        });

        for (let i = 0; i < pts.length; i++) {
          const { sl, px, py, sz } = pts[i];
          const half = sz * 0.5;
          const x0 = px - half;
          const y0 = py - half;
          const isFried = !sl.offline && (sl.ionFriedTimer || 0) > 0.05;
          const grpCode =
            sl.controlGroup === 'primary'
              ? 'L'
              : sl.controlGroup === 'secondary'
                ? 'R'
                : sl.controlGroup === 'secondary_bank'
                  ? 'M'
                  : 'P';

          ctx.save();
          if (sl.sheared) {
            // Permanently sheared/destroyed mount: blackened box + bold crimson X
            ctx.fillStyle = 'rgba(10, 8, 14, 0.94)';
            ctx.fillRect(x0, y0, sz, sz);
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = 1.9;
            ctx.strokeRect(x0, y0, sz, sz);
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(x0 + 2.2, y0 + 2.2);
            ctx.lineTo(x0 + sz - 2.2, y0 + sz - 2.2);
            ctx.moveTo(x0 + sz - 2.2, y0 + 2.2);
            ctx.lineTo(x0 + 2.2, y0 + sz - 2.2);
            ctx.stroke();
          } else if (sl.offline) {
            // Knocked offline: dark crimson box + live bottom-up cyan reboot fill + pulsing red frame + %
            const offPulse = 0.65 + 0.35 * Math.sin(nowSec * 9.5 + i);
            const rb = HB.Math.clamp(sl.rebootProgress || 0, 0, 1);
            ctx.fillStyle = 'rgba(48, 8, 20, 0.95)';
            ctx.fillRect(x0, y0, sz, sz);
            if (rb > 0.02) {
              const fh = sz * rb;
              ctx.fillStyle = 'rgba(56, 189, 248, 0.80)';
              ctx.fillRect(x0, y0 + sz - fh, sz, fh);
            }
            ctx.strokeStyle = `rgba(251, 113, 133, ${offPulse.toFixed(3)})`;
            ctx.lineWidth = 2.0;
            ctx.strokeRect(x0, y0, sz, sz);
            // Diagonal slash behind label
            ctx.strokeStyle = 'rgba(244, 63, 94, 0.62)';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(x0 + 1.5, y0 + sz - 1.5);
            ctx.lineTo(x0 + sz - 1.5, y0 + 1.5);
            ctx.stroke();
            // Live reboot % or OFF glyph
            ctx.font = HB.Draw.monoFont(900, rb > 0.04 ? 8.2 : 8.8);
            ctx.fillStyle = '#ffffff';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(rb > 0.04 ? `${Math.round(rb * 100)}` : '!', px, py + 0.5);
          } else if (isFried) {
            // Ion-fried: pulsing electric violet box
            const fp = 0.70 + 0.30 * Math.sin(nowSec * 12 + i);
            ctx.fillStyle = `rgba(147, 51, 234, ${fp.toFixed(3)})`;
            ctx.fillRect(x0, y0, sz, sz);
            ctx.strokeStyle = '#f5d0fe';
            ctx.lineWidth = 1.8;
            ctx.strokeRect(x0, y0, sz, sz);
            ctx.font = HB.Draw.monoFont(900, 8.8);
            ctx.fillStyle = '#ffffff';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('⚡', px, py + 0.6);
          } else {
            // Online healthy mount box tinted by weapon control group with bold group letter
            const grpCol =
              sl.controlGroup === 'primary'
                ? '#fde047'
                : sl.controlGroup === 'secondary'
                  ? '#52e5b7'
                  : '#38bdf8';
            ctx.fillStyle = grpCol;
            ctx.fillRect(x0, y0, sz, sz);
            ctx.strokeStyle = '#060c18';
            ctx.lineWidth = 1.8;
            ctx.strokeRect(x0, y0, sz, sz);
            ctx.font = HB.Draw.monoFont(900, sz >= 18 ? 10.5 : 9.2);
            ctx.fillStyle = '#06101e';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(grpCode, px, py + 0.6);
          }
          ctx.restore();
        }
      }

      ctx.restore();
    }

    _drawTargetArmorCanvas(target) {
      this._drawQuadShipSchematic(this.elEnemyArmorCanvas, target);
    }
  }

  HB.computeWeaponMetrics = computeWeaponMetrics;
  HB.drawShipBlueprintCanvas = HB.drawShipBlueprintCanvas || drawShipBlueprintCanvas;
  HB.HudHelpers = {
    ENEMY_FIGHTER_PRESET_OPTIONS,
    ENEMY_BOMBER_PRESET_OPTIONS,
    ENEMY_CORVETTE_PRESET_OPTIONS,
    ENEMY_FRIGATE_PRESET_OPTIONS,
    ENEMY_CRUISER_PRESET_OPTIONS,
    ENEMY_DESTROYER_PRESET_OPTIONS,
    FORCE_QUICK_PRESETS,
    LEGACY_MATCHUP_PRESETS,
    formatShipClassWord,
    formatFleetBadgeText,
    formatYourTotalForceSummary,
    formatSkirmishLaunchLabel,
    getWeaponSfbRole,
    computeWeaponMetrics
  };
  HB.HUDController = HUDController;
})(window);
