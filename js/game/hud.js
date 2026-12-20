(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  const GROUP_COLORS = {
    primary: '#fde047',
    secondary: '#52e5b7',
    secondary_bank: '#38bdf8',
    steady: '#a78bfa',
    auto: '#f4b942'
  };

  const GROUP_LABELS = {
    primary: 'LMB',
    secondary: 'RMB',
    secondary_bank: 'MMB',
    steady: 'STEADY',
    auto: 'AUTO'
  };

  const ENEMY_FIGHTER_PRESET_OPTIONS = [
    { value: 'random', label: 'Random Fighter Build' },
    { value: 'dogfighter', label: 'Assault Striker (Autocannon + Assault Rockets)' },
    { value: 'swarm_striker', label: 'Interceptor (Autocannon + Interceptors)' },
    { value: 'close_brawler', label: 'Shrapnel Brawler (Shrapnel + Assault Rockets)' },
    { value: 'shield_hunter', label: 'Escort Hunter (Shrapnel + Interceptors)' },
    { value: 'mirror', label: 'Mirror Mine' }
  ];

  const ENEMY_BOMBER_PRESET_OPTIONS = [
    { value: 'random', label: 'Random Bomber Build' },
    { value: 'torpedo_striker', label: 'Thermite Striker (Autocannon + Thermite Rockets)' },
    { value: 'shield_breaker', label: 'Ion Disruptor (Autocannon + Ion Beam)' },
    { value: 'salvo_carpet', label: 'Assault Bomber (Shrapnel + Thermite Rockets)' },
    { value: 'rail_breacher', label: 'Scorch Disruptor (Shrapnel + Ion Beam)' },
    { value: 'mirror', label: 'Mirror Mine' }
  ];

  const ENEMY_CORVETTE_PRESET_OPTIONS = [
    { value: 'random', label: 'Random Corvette Build' },
    { value: 'escort_flak', label: 'Escort Picket (Railgun + Pincer Cruise + Heavy Auto)' },
    { value: 'siphon_duelist', label: 'Ion Duelist (Plasma Cannon + Ion + Plasma)' },
    { value: 'lance_rotary', label: 'Plasma Pincer (Plasma Cannon + Pincer Cruise + Heavy Auto)' },
    { value: 'railgun_sniper', label: 'Rail Disruptor (Railgun + Ion + Plasma)' },
    { value: 'mirror', label: 'Mirror Mine' }
  ];

  const ENEMY_FRIGATE_PRESET_OPTIONS = [
    { value: 'random', label: 'Random Frigate Build' },
    { value: 'broadside_brawler', label: 'Aegis Line (Railguns + Pincer Cruise + Plasma)' },
    { value: 'lance_escort', label: 'Ironclad Escort (Railguns + Ion + Heavy Auto)' },
    { value: 'tempo_cruiser', label: 'Plasma Vanguard (Plasma Cannons + Pincer Cruise + Heavy Auto)' },
    { value: 'beam_guardian', label: 'Ion Guardian (Plasma Cannons + Ion + Plasma)' },
    { value: 'mirror', label: 'Mirror Mine' }
  ];

  const ENEMY_CRUISER_PRESET_OPTIONS = [
    { value: 'random', label: 'Random Cruiser Build' },
    { value: 'line_breaker', label: 'Line Breaker (Heavy Railguns + Spinal Siege + Plasma)' },
    { value: 'photon_flagship', label: 'Photon Flagship (Photon Torps + Spinal Siege + Heavy Auto)' },
    { value: 'macross_carrier', label: 'Storm Flagship (Photon Torps + Missile Storm + Plasma)' },
    { value: 'lance_command', label: 'Siege Sovereign (Heavy Railguns + Missile Storm + Heavy Auto)' },
    { value: 'mirror', label: 'Mirror Mine' }
  ];

  const ENEMY_DESTROYER_PRESET_OPTIONS = [
    { value: 'random', label: 'Random Destroyer Fit' },
    { value: 'ghost_sub', label: 'Pincer Hunter (Twin Railguns + Pincer Cruise + Heavy Auto)' },
    { value: 'rail_lancer', label: 'Rail Lancer (Twin Railguns + Ion + Plasma)' },
    { value: 'breach_hound', label: 'Plasma Hound (Twin Plasma Cannons + Pincer Cruise + Plasma)' },
    { value: 'ion_stalker', label: 'Ion Stalker (Twin Plasma Cannons + Ion + Heavy Auto)' },
    { value: 'mirror', label: 'Mirror Mine' }
  ];

  const ALLY_FLEET_MAX = {
    fighter_mk1: 4,
    bomber_mk1: 3,
    corvette_mk1: 2,
    frigate_mk1: 1,
    destroyer_mk1: 1,
    cruiser_mk1: 1
  };

  const ENEMY_FLEET_MAX = {
    fighter_mk1: 6,
    bomber_mk1: 4,
    corvette_mk1: 3,
    frigate_mk1: 3,
    destroyer_mk1: 2,
    cruiser_mk1: 2
  };

  const FLEET_CLASS_ORDER = [
    'cruiser_mk1',
    'destroyer_mk1',
    'frigate_mk1',
    'corvette_mk1',
    'bomber_mk1',
    'fighter_mk1'
  ];

  function normalizeFleetMap(fleet, maxMap, ensureAtLeastOne, fallbackClass) {
    const src = fleet && typeof fleet === 'object' ? fleet : {};
    const out = {
      fighter_mk1: HB.Math.clamp(Math.round(src.fighter_mk1 || 0), 0, maxMap.fighter_mk1),
      bomber_mk1: HB.Math.clamp(Math.round(src.bomber_mk1 || 0), 0, maxMap.bomber_mk1 || 0),
      corvette_mk1: HB.Math.clamp(Math.round(src.corvette_mk1 || 0), 0, maxMap.corvette_mk1),
      frigate_mk1: HB.Math.clamp(Math.round(src.frigate_mk1 || 0), 0, maxMap.frigate_mk1),
      destroyer_mk1: HB.Math.clamp(Math.round(src.destroyer_mk1 || 0), 0, maxMap.destroyer_mk1 || 0),
      cruiser_mk1: HB.Math.clamp(Math.round(src.cruiser_mk1 || 0), 0, maxMap.cruiser_mk1 || 0)
    };
    if (
      ensureAtLeastOne &&
      out.fighter_mk1 +
        out.bomber_mk1 +
        out.corvette_mk1 +
        out.frigate_mk1 +
        out.destroyer_mk1 +
        out.cruiser_mk1 <=
        0
    ) {
      const fb =
        fallbackClass === 'fighter_mk1' ||
        fallbackClass === 'frigate_mk1' ||
        fallbackClass === 'destroyer_mk1' ||
        fallbackClass === 'cruiser_mk1' ||
        fallbackClass === 'bomber_mk1'
          ? fallbackClass
          : 'corvette_mk1';
      out[fb] = 1;
    }
    return out;
  }

  function sumFleetMap(fleet) {
    if (!fleet) return 0;
    return (
      (fleet.fighter_mk1 || 0) +
      (fleet.bomber_mk1 || 0) +
      (fleet.corvette_mk1 || 0) +
      (fleet.frigate_mk1 || 0) +
      (fleet.destroyer_mk1 || 0) +
      (fleet.cruiser_mk1 || 0)
    );
  }

  function fleetsEqual(a, b) {
    if (!a || !b) return false;
    return (
      (a.fighter_mk1 || 0) === (b.fighter_mk1 || 0) &&
      (a.bomber_mk1 || 0) === (b.bomber_mk1 || 0) &&
      (a.corvette_mk1 || 0) === (b.corvette_mk1 || 0) &&
      (a.frigate_mk1 || 0) === (b.frigate_mk1 || 0) &&
      (a.destroyer_mk1 || 0) === (b.destroyer_mk1 || 0) &&
      (a.cruiser_mk1 || 0) === (b.cruiser_mk1 || 0)
    );
  }

  function getPrimaryEnemyClass(enemyFleet) {
    if (enemyFleet && enemyFleet.cruiser_mk1 > 0) return 'cruiser_mk1';
    if (enemyFleet && enemyFleet.destroyer_mk1 > 0) return 'destroyer_mk1';
    if (enemyFleet && enemyFleet.frigate_mk1 > 0) return 'frigate_mk1';
    if (enemyFleet && enemyFleet.corvette_mk1 > 0) return 'corvette_mk1';
    if (enemyFleet && enemyFleet.bomber_mk1 > 0) return 'bomber_mk1';
    return 'fighter_mk1';
  }

  const FORCE_QUICK_PRESETS = {
    fighter_1v1: {
      playerShipClass: 'fighter_mk1',
      allyFleet: { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
      enemyFleet: { fighter_mk1: 1, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 }
    },
    corvette_1v1: {
      playerShipClass: 'corvette_mk1',
      allyFleet: { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
      enemyFleet: { fighter_mk1: 0, corvette_mk1: 1, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 }
    },
    corvette_1v3: {
      playerShipClass: 'corvette_mk1',
      allyFleet: { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
      enemyFleet: { fighter_mk1: 3, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 }
    },
    frigate_1v1: {
      playerShipClass: 'frigate_mk1',
      allyFleet: { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
      enemyFleet: { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 1, destroyer_mk1: 0, cruiser_mk1: 0 }
    },
    destroyer_1v1: {
      playerShipClass: 'destroyer_mk1',
      allyFleet: { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
      enemyFleet: { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 1, cruiser_mk1: 0 }
    },
    cruiser_1v1: {
      playerShipClass: 'cruiser_mk1',
      allyFleet: { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
      enemyFleet: { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 1 }
    }
  };

  const LEGACY_MATCHUP_PRESETS = Object.assign({}, FORCE_QUICK_PRESETS, {
    fighters_3v1: {
      playerShipClass: 'fighter_mk1',
      allyFleet: { fighter_mk1: 2, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
      enemyFleet: { fighter_mk1: 0, corvette_mk1: 1, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 }
    },
    frigate_1v2_corvettes: {
      playerShipClass: 'frigate_mk1',
      allyFleet: { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
      enemyFleet: { fighter_mk1: 0, corvette_mk1: 2, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 }
    },
    destroyer_vs_2_frigates: {
      playerShipClass: 'destroyer_mk1',
      allyFleet: { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
      enemyFleet: { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 2, destroyer_mk1: 0, cruiser_mk1: 0 }
    },
    cruiser_vs_3_frigates: {
      playerShipClass: 'cruiser_mk1',
      allyFleet: { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
      enemyFleet: { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 3, destroyer_mk1: 0, cruiser_mk1: 0 }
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
      w.id === 'flanker_missiles' ||
      w.id === 'rocket_salvo' ||
      w.id === 'shield_disruptor' ||
      w.id === 'breacher_pod' ||
      w.id === 'mine_launcher' ||
      w.id === 'flechette_cannon' ||
      w.id === 'swarm_missile' ||
      w.id === 'gravity_vortex' ||
      w.id === 'repulsor_cone' ||
      w.id === 'wild_weasel' ||
      w.id === 'tractor_beam' ||
      w.id === 'spinal_siege' ||
      w.id === 'plasma_torpedo' ||
      w.id === 'hellbore' ||
      w.id === 'ppd_pulsar' ||
      w.id === 'macross_swarm' ||
      w.id === 'drift_mine' ||
      w.isCloak ||
      w.isMine ||
      w.isDecoy ||
      w.isTractor ||
      w.isSpinalSiege ||
      w.isPlasmaTorpedo ||
      w.isHellbore ||
      w.isPpd ||
      w.isMacrossSwarm ||
      w.isVortexLauncher ||
      w.fireMode === 'cone_wave'
    ) {
      return 'tactical';
    }
    if (
      w.id === 'ballistic_stream' ||
      w.id === 'shrapnel_cone' ||
      w.id === 'flak_cannon' ||
      w.category === 'flak' ||
      w.category === 'shrapnel'
    ) {
      return 'pd';
    }
    if (
      w.id === 'railgun' ||
      w.id === 'mass_driver' ||
      w.id === 'photon_torpedo' ||
      w.id === 'heavy_lance' ||
      w.id === 'twin_cannon' ||
      w.id === 'airburst_howitzer' ||
      w.id === 'siege_torpedo' ||
      w.id === 'particle_lance' ||
      w.id === 'plasma_bolt' ||
      w.id === 'plasma_jet' ||
      w.id === 'plasma_mortar' ||
      w.id === 'dumbfire_rocket' ||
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
    const cdMult = !w.isSecondaryBank ? ((shipDef && shipDef.weaponCooldownMult) || 1.0) : 1.0;
    const dmgMult = usesSecCap
      ? w.isSecondaryBank
        ? (shipDef.secondaryPowerMult || 1.0)
        : sfbRole === 'heavy'
          ? (shipDef.primaryDamageMult || 1.0)
          : 1.0
      : 1.0;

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
        ? `${(w.familyLabel || w.weaponSystem || 'SECONDARY').toUpperCase()} · ${shdMultStr} · ${w.pdConeDeg || 24}° CONE · ${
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
                      : w.isMacrossSwarm
                        ? 'ORDNANCE · 360° VLS · 32× SWARM · PD-SHOOTABLE'
                        : w.isShieldDisruptor
                          ? 'EXOTIC · SHIELD STRIPPER · 0.1× HULL'
                          : w.isBreacher
                            ? `ORDNANCE · ${(w.armorAblationMult || 2.4).toFixed(1)}× ARMOR STRIP · ${(w.shieldDamageMult || 0.8).toFixed(1)}× SHD`
                            : famId === 'ion'
                              ? 'ION · 0.12× SHD (BLOCKED) · -35% SLOW & SYSTEM FRY'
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
    const effDmgMult = dmgMult * (w.isIon ? (w.hullDamageMult || 0.65) : 1.0);
    let dmgText = String(Math.round((w.damage || 0) * effDmgMult));
    let dps = 0;
    let dpsText = null;
    let isUtility = false;
    let cycleText = `${((w.cooldown || 0.5) * cdMult).toFixed(1)}s`;

    if (w.isDecoy) {
      isUtility = true;
      const life = (w.decoyDuration || 5.5).toFixed(1);
      dmgText = `DECOY ${life}s`;
      dpsText = 'MISSILE LURE';
      cycleText = `${((w.cooldown || 8.8) * cdMult).toFixed(1)}s CD`;
    } else if (w.isTractor) {
      isUtility = true;
      const hold = (w.tractorDuration || 4.2).toFixed(1);
      dmgText = `LOCK ${hold}s`;
      dpsText = 'PIN + DRAG';
      cycleText = `${((w.cooldown || 8.5) * cdMult).toFixed(1)}s CD`;
    } else if (w.isSpinalSiege) {
      const chg = w.chargeTime || 1.2;
      const d = (w.damage || 460) * dmgMult;
      dmgText = `${Math.round(d)} BEAM`;
      dps = d / Math.max(chg + (w.cooldown || 11.5) * cdMult, 0.1);
      cycleText = `${chg.toFixed(1)}s CHG · ${((w.cooldown || 11.5) * cdMult).toFixed(1)}s`;
    } else if (w.isPlasmaTorpedo) {
      const d = (w.damage || 520) * dmgMult;
      const burn = w.quadBurnDamage || 0;
      dmgText = burn > 0 ? `${Math.round(d)}+${burn}` : `${Math.round(d)} MAX`;
      dps = (d + burn) / Math.max((w.cooldown || 10.5) * cdMult, 0.1);
      cycleText = `${((w.cooldown || 10.5) * cdMult).toFixed(1)}s CD`;
    } else if (w.isHellbore) {
      const d = (w.damage || 285) * dmgMult;
      dmgText = `${Math.round(d)} ENV`;
      dps = d / Math.max((w.cooldown || 8.6) * cdMult, 0.1);
      cycleText = `${((w.cooldown || 8.6) * cdMult).toFixed(1)}s CD`;
    } else if (w.isPpd) {
      const cnt = w.ppdPulseCount || 4;
      const d = (w.damage || 90) * dmgMult;
      dmgText = `${Math.round(d)}×${cnt}`;
      dps = (d * cnt) / Math.max((w.cooldown || 10.2) * cdMult, 0.1);
      cycleText = `${((w.cooldown || 10.2) * cdMult).toFixed(1)}s CD`;
    } else if (w.isMacrossSwarm) {
      const cnt = w.burstCount || 32;
      const d = (w.damage || 12) * dmgMult;
      dmgText = `${Math.round(d)}×${cnt}`;
      dps = (d * cnt) / Math.max((w.cooldown || 11.2) * cdMult, 0.1);
      cycleText = `${((w.cooldown || 11.2) * cdMult).toFixed(1)}s CD`;
    } else if (w.isCloak) {
      isUtility = true;
      const dur = (w.cloakDuration || 6.5).toFixed(1);
      dmgText = `CLOAK ${dur}s`;
      dpsText = 'STEALTH';
      cycleText = `${((w.cooldown || 14) * cdMult).toFixed(1)}s CD`;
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
      const d = (w.damagePerSec || w.damage || 0) * dmgMult;
      const vDur = w.vortexDuration || 2.3;
      const cycle = Math.max((w.cooldown || 1) * cdMult, 0.05);
      dmgText = `${Math.round(d)}/s`;
      dps = (d * vDur) / cycle;
      cycleText = `${cycle.toFixed(1)}s CD`;
    } else if (w.fireMode === 'rotary') {
      const minCd = Math.max(w.minCooldown || w.cooldown || 0.1, 0.02);
      const rawD = (w.damage || 0) * dmgMult;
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
        const magCycle = Math.max((w.magSize - 1) * avgCd + (w.reloadTime || 2.0) * cdMult, 0.1);
        dps = (rawD * w.magSize) / magCycle;
        cycleText = `${w.magSize}rd / ${((w.reloadTime || 2.0) * cdMult).toFixed(1)}s`;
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
        const shotCd = Math.max((w.cooldown || 0.15) * cdMult, 0.04);
        const relSec = (w.reloadTime || 1.6) * cdMult;
        const magCycle = Math.max((w.magSize - 1) * shotCd + relSec, 0.1);
        dps = (rawDmg * totalHits * w.magSize + burnBonus * w.magSize) / magCycle;
        cycleText = `${w.magSize}rd / ${relSec.toFixed(1)}s`;
      } else {
        const cycle = Math.max(
          charge + (w.cooldown || 0.5) * cdMult + (w.lanceTicks > 1 ? burstSpan : 0),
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
      const rangeMult =
        usesSecCap && w.isSecondaryBank && shipDef && shipDef.secondaryRangeMult
          ? shipDef.secondaryRangeMult
          : 1.0;
      rangeText = `${Math.round((w.range || 0) * rangeMult)}m`;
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
   * Ensure a UI <canvas> has Retina HiDPI backing pixels (up to 3x DPR) while preserving
   * exact logical coordinates for drawing & mouse hit-testing.
   */
  function ensureHiDPICanvas(canvas, fallbackW, fallbackH) {
    const dpr = Math.min(
      typeof global.devicePixelRatio === 'number' && global.devicePixelRatio > 0
        ? global.devicePixelRatio
        : 1,
      3
    );
    const w = Number(canvas._logicalW || canvas.width) || fallbackW || 400;
    const h = Number(canvas._logicalH || canvas.height) || fallbackH || 300;
    canvas._logicalW = w;
    canvas._logicalH = h;
    const targetW = Math.round(w * dpr);
    const targetH = Math.round(h * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    const ctx = canvas.getContext('2d');
    if (ctx && typeof ctx.setTransform === 'function') {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    return { ctx, w, h, dpr };
  }

  /**
   * Compute centered upward-pointing local-to-canvas transform for any hull & canvas size.
   * Local coords: lx = forward (maps to -Y), ly = starboard (maps to +X).
   */
  function computeBlueprintTransform(canvas, hullId, mode) {
    const w = Number(canvas._logicalW || canvas.width) || 400;
    const h = Number(canvas._logicalH || canvas.height) || 300;
    const cx = w * 0.5;
    let cy = h * 0.52;
    let scale = 1.0;

    if (hullId === 'fighter_mk1') {
      if (mode === 'subsystems') {
        cy = h * 0.54;
        scale = Math.min(w / 136, h / 118);
      } else if (mode === 'mission') {
        cy = h * 0.55;
        scale = Math.min(w / 130, h / 108);
      } else {
        cy = h * 0.58;
        scale = Math.min(w / 126, h / 112);
      }
    } else if (hullId === 'bomber_mk1') {
      if (mode === 'subsystems') {
        cy = h * 0.54;
        scale = Math.min(w / 188, h / 164);
      } else if (mode === 'mission') {
        cy = h * 0.55;
        scale = Math.min(w / 176, h / 148);
      } else {
        cy = h * 0.56;
        scale = Math.min(w / 170, h / 152);
      }
    } else if (hullId === 'cruiser_mk1') {
      if (mode === 'subsystems') {
        cy = h * 0.56;
        scale = Math.min(w / 2740, h / 2540);
      } else if (mode === 'mission') {
        cy = h * 0.54;
        scale = Math.min(w / 2300, h / 2020);
      } else {
        cy = h * 0.54;
        scale = Math.min(w / 2620, h / 2340);
      }
    } else if (hullId === 'destroyer_mk1') {
      if (mode === 'subsystems') {
        cy = h * 0.54;
        scale = Math.min(w / 1280, h / 1145);
      } else if (mode === 'mission') {
        cy = h * 0.54;
        scale = Math.min(w / 1080, h / 920);
      } else {
        cy = h * 0.54;
        scale = Math.min(w / 1250, h / 1105);
      }
    } else if (hullId === 'frigate_mk1') {
      if (mode === 'subsystems') {
        cy = h * 0.54;
        scale = Math.min(w / 910, h / 820);
      } else if (mode === 'mission') {
        cy = h * 0.54;
        scale = Math.min(w / 755, h / 670);
      } else {
        cy = h * 0.55;
        scale = Math.min(w / 890, h / 790);
      }
    } else {
      // corvette_mk1
      if (mode === 'subsystems') {
        cy = h * 0.54;
        scale = Math.min(w / 452, h / 398);
      } else if (mode === 'mission') {
        cy = h * 0.54;
        scale = Math.min(w / 382, h / 328);
      } else {
        cy = h * 0.53;
        scale = Math.min(w / 420, h / 376);
      }
    }

    return { cx, cy, scale };
  }

  function localToCanvasPt(xform, lx, ly) {
    return {
      x: xform.cx + ly * xform.scale,
      y: xform.cy - lx * xform.scale
    };
  }

  /**
   * Shared Blueprint / Schematic Renderer for ALL Ship Classes
   * (`fighter_mk1`, `bomber_mk1`, `corvette_mk1`, `frigate_mk1`, `destroyer_mk1`, `cruiser_mk1`) across all Command Deck tabs:
   */
  function drawShipBlueprintCanvas(canvas, hullId, options) {
    if (!canvas) return;
    const defW = canvas.id === 'mission-ship-canvas' ? 420 : 400;
    const defH = canvas.id === 'mission-ship-canvas' ? 236 : 320;
    const hi = ensureHiDPICanvas(canvas, defW, defH);
    const ctx = hi.ctx;
    if (!ctx) return;

    const opts = options || {};
    const mode = opts.mode || 'weapons';
    const id =
      hullId === 'fighter_mk1' ||
      hullId === 'frigate_mk1' ||
      hullId === 'destroyer_mk1' ||
      hullId === 'cruiser_mk1' ||
      hullId === 'bomber_mk1'
        ? hullId
        : 'corvette_mk1';
    const isFighter = id === 'fighter_mk1';
    const isCruiser = id === 'cruiser_mk1';
    const isDestroyer = id === 'destroyer_mk1';
    const isFrigate = id === 'frigate_mk1';
    const isBomber = id === 'bomber_mk1';
    const facId = opts.factionId || 'treaty';
    const subsystems = HB.Data.normalizeSubsystems
      ? HB.Data.normalizeSubsystems(opts.subsystems, facId)
      : { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'standard' };
    const shipDef = HB.Data.buildEffectiveShipDef
      ? HB.Data.buildEffectiveShipDef(id, subsystems, facId)
      : HB.Data.getShipDef(id);
    const mounts = shipDef.mounts || [];
    const xform = computeBlueprintTransform(canvas, id, mode);
    const w = hi.w;
    const h = hi.h;

    const showSubsystemVisuals = Boolean(opts.showSubsystemVisuals || mode === 'subsystems');
    const showShieldArc = opts.showShieldArc !== undefined ? opts.showShieldArc : true;
    const showMountLabels =
      opts.showMountLabels !== undefined ? opts.showMountLabels : mode === 'weapons';
    const showMountSockets =
      opts.showMountSockets !== undefined ? opts.showMountSockets : mode !== 'subsystems';

    const pt = (lx, ly) => localToCanvasPt(xform, lx, ly);
    const tracePoly = (pts) => {
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const p = pt(pts[i][0], pts[i][1]);
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.closePath();
    };

    ctx.clearRect(0, 0, w, h);

    // 1. 1984 OVA Mecha Technical Manual (Settei) Grid, Centerline & Corner Registration Ticks
    ctx.save();
    const bgGrad = ctx.createLinearGradient(0, 0, w, h);
    bgGrad.addColorStop(0, 'rgba(7, 13, 26, 0.92)');
    bgGrad.addColorStop(1, 'rgba(11, 18, 34, 0.88)');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(138, 174, 214, 0.08)';
    ctx.lineWidth = 1;
    const gridStep = 24;
    for (let gx = gridStep; gx < w; gx += gridStep) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();
    }
    for (let gy = gridStep; gy < h; gy += gridStep) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(76, 201, 240, 0.16)';
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.moveTo(xform.cx, 10);
    ctx.lineTo(xform.cx, h - 10);
    ctx.stroke();
    ctx.setLineDash([]);

    // Crisp 1984 anime cel registration corner ticks
    ctx.strokeStyle = 'rgba(126, 212, 248, 0.34)';
    ctx.lineWidth = 1.4;
    const cPad = 8;
    const cLen = 11;
    ctx.beginPath();
    ctx.moveTo(cPad, cPad + cLen);
    ctx.lineTo(cPad, cPad);
    ctx.lineTo(cPad + cLen, cPad);
    ctx.moveTo(w - cPad - cLen, cPad);
    ctx.lineTo(w - cPad, cPad);
    ctx.lineTo(w - cPad, cPad + cLen);
    ctx.moveTo(w - cPad, h - cPad - cLen);
    ctx.lineTo(w - cPad, h - cPad);
    ctx.lineTo(w - cPad - cLen, h - cPad);
    ctx.moveTo(cPad + cLen, h - cPad);
    ctx.lineTo(cPad, h - cPad);
    ctx.lineTo(cPad, h - cPad - cLen);
    ctx.stroke();
    ctx.restore();

    // 2. 4-Quadrant Shield Preview (Warships only; Fighters/Bombers are shield-free)
    if (showShieldArc && shipDef.hasShield !== false) {
      const sr = (shipDef.shieldRadius || 60) * xform.scale;
      const fh =
        (shipDef.directionalArmor && shipDef.directionalArmor.frontHalfDeg
          ? shipDef.directionalArmor.frontHalfDeg
          : 35) * HB.Math.DEG_TO_RAD;
      const rh =
        (shipDef.directionalArmor && shipDef.directionalArmor.rearHalfDeg
          ? shipDef.directionalArmor.rearHalfDeg
          : 35) * HB.Math.DEG_TO_RAD;
      const gap = 4.5 * HB.Math.DEG_TO_RAD;
      const up = -Math.PI * 0.5;
      const qs = shipDef.quadShields || null;
      const quads = [
        { key: 'front', a0: up - fh + gap, a1: up + fh - gap, val: qs ? qs.front : 100 },
        { key: 'right', a0: up + fh + gap, a1: up + Math.PI - rh - gap, val: qs ? qs.right : 100 },
        { key: 'rear', a0: up + Math.PI - rh + gap, a1: up + Math.PI + rh - gap, val: qs ? qs.rear : 75 },
        { key: 'left', a0: up - (Math.PI - rh) + gap, a1: up - fh - gap, val: qs ? qs.left : 100 }
      ];
      const shieldId = subsystems.shield || 'standard';
      const isDeepBank = shieldId === 'focused' || shieldId === 'bastion_barrier';
      const isFastCycle = shieldId === 'wide_arc' || shieldId === 'phase_aegis';

      ctx.save();
      ctx.lineCap = 'round';
      if (showSubsystemVisuals) {
        const maxQ = Math.max(1, qs ? Math.max(qs.front, qs.left, qs.right, qs.rear) : 100);
        for (let qi = 0; qi < quads.length; qi++) {
          const q = quads[qi];
          const rel = HB.Math.clamp(q.val / maxQ, 0.55, 1.0);
          const wScale = (isDeepBank ? 1.35 : isFastCycle ? 0.92 : 1.0) * (0.72 + rel * 0.42);

          // Soft quadrant glow
          ctx.strokeStyle = 'rgba(76, 201, 240, 0.24)';
          ctx.lineWidth = 9.5 * wScale;
          ctx.beginPath();
          ctx.arc(xform.cx, xform.cy, sr, q.a0, q.a1);
          ctx.stroke();

          // Primary quadrant band
          ctx.strokeStyle = isDeepBank ? '#7dd3fc' : isFastCycle ? '#52e5b7' : '#5ce1ff';
          ctx.lineWidth = 3.1 * wScale;
          if (isFastCycle) ctx.setLineDash([12, 4]);
          ctx.beginPath();
          ctx.arc(xform.cx, xform.cy, sr, q.a0, q.a1);
          ctx.stroke();
          ctx.setLineDash([]);

          // Inner reinforced double-ring for Fortress / Bastion banks
          if (isDeepBank && q.val >= maxQ * 0.85) {
            ctx.strokeStyle = 'rgba(224, 247, 255, 0.65)';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(xform.cx, xform.cy, sr - 6, q.a0 + 0.04, q.a1 - 0.04);
            ctx.stroke();
          }
        }

        // Crisp 4-Quadrant Shield Generator badge at top
        const shieldOpt = HB.Data.getSubsystemOption
          ? HB.Data.getSubsystemOption('shield', subsystems.shield)
          : null;
        const badgeText = `${(shieldOpt ? shieldOpt.name : 'BALANCED GRID').toUpperCase()} · 4-QUAD SHIELDS`;
        ctx.font = '800 10px ui-monospace, Menlo, Consolas, monospace';
        const bw = ctx.measureText(badgeText).width + 14;
        const by = isCruiser ? 11 : isDestroyer || !isFrigate ? 13 : Math.max(13, xform.cy - sr - 16);
        ctx.fillStyle = 'rgba(7, 16, 28, 0.9)';
        ctx.strokeStyle = 'rgba(92, 225, 255, 0.72)';
        ctx.lineWidth = 1.1;
        ctx.fillRect(xform.cx - bw * 0.5, by - 9, bw, 18);
        ctx.strokeRect(xform.cx - bw * 0.5, by - 9, bw, 18);
        ctx.fillStyle = '#a4f0ff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(badgeText, xform.cx, by + 0.5);
      } else {
        // Subtle 4-quadrant ring on Mission & Weapons canvases
        for (let qi = 0; qi < quads.length; qi++) {
          const q = quads[qi];
          ctx.strokeStyle = 'rgba(76, 201, 240, 0.14)';
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.arc(xform.cx, xform.cy, sr, q.a0, q.a1);
          ctx.stroke();

          ctx.strokeStyle = 'rgba(92, 225, 255, 0.45)';
          ctx.lineWidth = 1.7;
          ctx.beginPath();
          ctx.arc(xform.cx, xform.cy, sr, q.a0, q.a1);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // 3. 1984 OVA Additive Engine Thruster Plumes & Agile Vernier Jets (Under Hull)
    const engineId = subsystems.engine || 'balanced';
    const drawPlume = (lx, ly, halfW, len, isHighSpeed) => {
      const base = pt(lx, ly);
      const baseL = pt(lx, ly - halfW);
      const baseR = pt(lx, ly + halfW);
      const tip = pt(lx - len, ly);
      const innerL = pt(lx, ly - halfW * 0.48);
      const innerR = pt(lx, ly + halfW * 0.48);
      const innerTip = pt(lx - len * 0.62, ly);
      const pLenPx = Math.hypot(tip.x - base.x, tip.y - base.y);
      const pW = Math.hypot(baseR.x - baseL.x, baseR.y - baseL.y) * 0.5;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glow = ctx.createRadialGradient(
        base.x,
        base.y + pLenPx * 0.25,
        1,
        base.x,
        base.y + pLenPx * 0.45,
        Math.max(4, pLenPx * 0.95)
      );
      glow.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
      glow.addColorStop(0.38, isHighSpeed ? 'rgba(255, 209, 102, 0.85)' : 'rgba(56, 189, 248, 0.82)');
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.ellipse(base.x, base.y + pLenPx * 0.42, pW * 1.5, Math.max(3, pLenPx * 0.82), 0, 0, HB.Math.TWO_PI);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(innerL.x, innerL.y);
      ctx.lineTo(innerTip.x, innerTip.y);
      ctx.lineTo(innerR.x, innerR.y);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const drawVernierJet = (lx, ly, dirSide, len) => {
      const baseA = pt(lx + 3, ly);
      const baseB = pt(lx - 3, ly);
      const tip = pt(lx, ly + dirSide * len);
      ctx.fillStyle = 'rgba(82, 229, 183, 0.88)';
      ctx.beginPath();
      ctx.moveTo(baseA.x, baseA.y);
      ctx.lineTo(tip.x, tip.y);
      ctx.lineTo(baseB.x, baseB.y);
      ctx.closePath();
      ctx.fill();
    };

    const sprVariant = (options && options.factionId) || 'ally';
    const ovaSpr = HB.Sprites && HB.Sprites.getPreviewSprite
      ? HB.Sprites.getPreviewSprite(id, sprVariant)
      : null;

    if (showSubsystemVisuals || mode === 'mission' || ovaSpr) {
      ctx.save();
      const isHi = engineId === 'high_speed';
      const isAgile = engineId === 'agile';
      const lenMult = showSubsystemVisuals ? (isHi ? 1.7 : isAgile ? 0.78 : 1.05) : 0.68;

      if (isFighter) {
        if (ovaSpr) {
          drawPlume(-22, -7.2, isHi ? 3.8 : 2.9, 14 * lenMult, isHi);
          drawPlume(-22, 7.2, isHi ? 3.8 : 2.9, 14 * lenMult, isHi);
        } else {
          drawPlume(-20, 0, isHi ? 4.4 : 3.2, 13 * lenMult, isHi);
        }
        if (showSubsystemVisuals && isAgile) {
          drawVernierJet(8, -11, -1, 9);
          drawVernierJet(8, 11, 1, 9);
          drawVernierJet(-10, -18, -1, 8);
          drawVernierJet(-10, 18, 1, 8);
        }
      } else if (isBomber) {
        drawPlume(-35, -11, isHi ? 4.8 : 3.8, 18 * lenMult, isHi);
        drawPlume(-35, 11, isHi ? 4.8 : 3.8, 18 * lenMult, isHi);
        if (showSubsystemVisuals && isAgile) {
          drawVernierJet(12, -17, -1, 11);
          drawVernierJet(12, 17, 1, 11);
          drawVernierJet(-18, -26, -1, 10);
          drawVernierJet(-18, 26, 1, 10);
        }
      } else if (isCruiser) {
        const cruiserNozzles = ovaSpr
          ? facId === 'concord'
            ? [
                { x: -188, y: -53.8, w: 9.0 },
                { x: -194.5, y: -18.5, w: 9.6 },
                { x: -194.5, y: 18.5, w: 9.6 },
                { x: -188, y: 53.8, w: 9.0 }
              ]
            : facId === 'freehold'
              ? [
                  { x: -169, y: -78.6, w: 9.6 },
                  { x: -196, y: -26.8, w: 11.6 },
                  { x: -196, y: 26.8, w: 11.6 },
                  { x: -169, y: 78.6, w: 9.6 }
                ]
              : facId === 'union'
                ? [
                    { x: -198.7, y: -69.8, w: 8.2 },
                    { x: -198.7, y: -40.1, w: 8.5 },
                    { x: -198.7, y: 40.1, w: 8.5 },
                    { x: -198.7, y: 69.8, w: 8.2 }
                  ]
                : [
                    { x: -196, y: -57.8, w: 6.4 },
                    { x: -196, y: -36.3, w: 6.4 },
                    { x: -196, y: -13.7, w: 7.4 },
                    { x: -196, y: 13.7, w: 7.4 },
                    { x: -196, y: 36.3, w: 6.4 },
                    { x: -196, y: 57.8, w: 6.4 }
                  ]
          : [
              { x: -156, y: -44, w: 8.2 },
              { x: -156, y: -16, w: 10.5 },
              { x: -156, y: 16, w: 10.5 },
              { x: -156, y: 44, w: 8.2 }
            ];
        for (let i = 0; i < cruiserNozzles.length; i++) {
          const nz = cruiserNozzles[i];
          const center = Math.abs(nz.y) < 30;
          drawPlume(nz.x, nz.y, nz.w * (isHi ? 1.2 : 1.0), (center ? 46 : 36) * lenMult, isHi);
        }
        if (showSubsystemVisuals && isAgile) {
          drawVernierJet(116, -54, -1, 24);
          drawVernierJet(116, 54, 1, 24);
          drawVernierJet(-118, -66, -1, 22);
          drawVernierJet(-118, 66, 1, 22);
        }
      } else if (isDestroyer) {
        const engYs = [-24, 24];
        const engX = -114;
        for (let i = 0; i < engYs.length; i++) {
          drawPlume(engX, engYs[i], 9.2 * (isHi ? 1.2 : 1.0), 38 * lenMult, isHi);
        }
        if (showSubsystemVisuals && isAgile) {
          drawVernierJet(72, -32, -1, 19);
          drawVernierJet(72, 32, 1, 19);
          drawVernierJet(-64, -46, -1, 18);
          drawVernierJet(-64, 46, 1, 18);
        }
      } else if (isFrigate) {
        const engYs = ovaSpr ? [-42, -16, 16, 42] : [-32, -12, 12, 32];
        const engX = ovaSpr ? -122 : -104;
        for (let i = 0; i < engYs.length; i++) {
          const center = Math.abs(engYs[i]) < 24;
          drawPlume(engX, engYs[i], (center ? 7.8 : 6.0) * (isHi ? 1.2 : 1.0), (center ? 32 : 24) * lenMult, isHi);
        }
        if (showSubsystemVisuals && isAgile) {
          drawVernierJet(68, -54, -1, 20);
          drawVernierJet(68, 54, 1, 20);
          drawVernierJet(-64, -58, -1, 18);
          drawVernierJet(-64, 58, 1, 18);
        }
      } else {
        if (ovaSpr) {
          drawPlume(-62, -22, isHi ? 5.2 : 4.0, 18 * lenMult, isHi);
          drawPlume(-62, -8, isHi ? 6.2 : 4.8, 22 * lenMult, isHi);
          drawPlume(-62, 8, isHi ? 6.2 : 4.8, 22 * lenMult, isHi);
          drawPlume(-62, 22, isHi ? 5.2 : 4.0, 18 * lenMult, isHi);
        } else {
          drawPlume(-53, -16, isHi ? 6.4 : 4.8, 18 * lenMult, isHi);
          drawPlume(-56, 0, isHi ? 8.2 : 6.4, 24 * lenMult, isHi);
          drawPlume(-53, 16, isHi ? 6.4 : 4.8, 18 * lenMult, isHi);
        }
        if (showSubsystemVisuals && isAgile) {
          drawVernierJet(32, -29, -1, 14);
          drawVernierJet(32, 29, 1, 14);
          drawVernierJet(-34, -33, -1, 13);
          drawVernierJet(-34, 33, 1, 13);
        }
      }
      ctx.restore();
    }

    // 4. Concentric Firing Arcs Aligned Directly with the 4-Quadrant Shield Ring
    const mountsMap = opts.mountsMap || {};
    const selMount = mounts.find((m) => m.id === opts.selectedMountId) || mounts[0];
    const pairHighlightId =
      opts.mirrorPairs && selMount && selMount.pairId ? selMount.pairId : null;
    const activeMountSet = new Set(
      Array.isArray(opts.activeMountIds) && opts.activeMountIds.length > 0
        ? opts.activeMountIds
        : selMount
          ? [selMount.id]
          : []
    );
    // Only show hover preview highlights & banner when the hovered weapon differs from at least one active mount
    let activePreviewWeaponId = null;
    if (!opts.compact && mode === 'weapons' && opts.previewWeaponId && !opts.hoveredMountId) {
      for (let i = 0; i < mounts.length; i++) {
        const m = mounts[i];
        if (!activeMountSet.has(m.id)) continue;
        const cfg = mountsMap[m.id] || { weaponId: m.defaultWeapon, group: m.defaultGroup };
        if (cfg.weaponId !== opts.previewWeaponId) {
          activePreviewWeaponId = opts.previewWeaponId;
          break;
        }
      }
    }

    if (!isFighter && (mode === 'weapons' || showSubsystemVisuals)) {
      const hasShipShield = shipDef.hasShield !== false;
      const baseShieldR = hasShipShield
        ? (shipDef.shieldRadius || 60) * xform.scale
        : 52 * xform.scale;
      const fh =
        (shipDef.directionalArmor && shipDef.directionalArmor.frontHalfDeg
          ? shipDef.directionalArmor.frontHalfDeg
          : 35) * HB.Math.DEG_TO_RAD;
      const rh =
        (shipDef.directionalArmor && shipDef.directionalArmor.rearHalfDeg
          ? shipDef.directionalArmor.rearHalfDeg
          : 35) * HB.Math.DEG_TO_RAD;
      const qGap = 4.5 * HB.Math.DEG_TO_RAD;
      const up = -Math.PI * 0.5;
      const quadArcBounds = {
        front: { a0: up - fh + qGap, a1: up + fh - qGap },
        right: { a0: up + fh + qGap, a1: up + Math.PI - rh - qGap },
        rear: { a0: up + Math.PI - rh + qGap, a1: up + Math.PI + rh - qGap },
        left: { a0: up - (Math.PI - rh) + qGap, a1: up - fh - qGap }
      };

      const mountQuadKey = (m) => {
        const ac = m.arcCenter || 0;
        if (Math.abs(ac) < 0.45) return 'front';
        if (ac > 0.45 && ac < Math.PI - 0.45) return 'right';
        if (ac < -0.45 && ac > -(Math.PI - 0.45)) return 'left';
        return 'rear';
      };

      const drawConcentricBand = (a0, a1, innerR, outerR, col, fillAlpha, strokeAlpha, lineW, drawEdges) => {
        const span = a1 - a0;
        const isFullRing = span >= HB.Math.TWO_PI - 0.04;
        ctx.save();
        ctx.lineCap = 'round';

        // Translucent concentric annular band hugging outside the shield arc
        if (fillAlpha > 0.005) {
          ctx.beginPath();
          if (isFullRing) {
            ctx.arc(xform.cx, xform.cy, outerR, 0, HB.Math.TWO_PI);
            ctx.arc(xform.cx, xform.cy, innerR, HB.Math.TWO_PI, 0, true);
          } else {
            ctx.arc(xform.cx, xform.cy, outerR, a0, a1);
            ctx.arc(xform.cx, xform.cy, innerR, a1, a0, true);
          }
          ctx.closePath();
          ctx.fillStyle = col;
          ctx.globalAlpha = fillAlpha;
          ctx.fill();
        }

        // Crisp concentric outer arc rim matching shield arc curvature
        ctx.strokeStyle = col;
        ctx.globalAlpha = strokeAlpha;
        ctx.lineWidth = lineW;
        ctx.beginPath();
        if (isFullRing) {
          ctx.arc(xform.cx, xform.cy, outerR, 0, HB.Math.TWO_PI);
        } else {
          ctx.arc(xform.cx, xform.cy, outerR, a0, a1);
        }
        ctx.stroke();

        // Subtle radial end-ticks anchoring the firing arc cleanly to the shield ring
        if (drawEdges && !isFullRing) {
          ctx.globalAlpha = Math.min(1, strokeAlpha * 0.72);
          ctx.lineWidth = Math.max(1.1, lineW * 0.58);
          ctx.beginPath();
          ctx.moveTo(xform.cx + Math.cos(a0) * innerR, xform.cy + Math.sin(a0) * innerR);
          ctx.lineTo(xform.cx + Math.cos(a0) * outerR, xform.cy + Math.sin(a0) * outerR);
          ctx.moveTo(xform.cx + Math.cos(a1) * innerR, xform.cy + Math.sin(a1) * innerR);
          ctx.lineTo(xform.cx + Math.cos(a1) * outerR, xform.cy + Math.sin(a1) * outerR);
          ctx.stroke();
        }
        ctx.restore();
      };

      const innerBase = baseShieldR + (showSubsystemVisuals ? 5.5 : 4.5);
      const maxOuterLimit = Math.min(w * 0.47, h * 0.45);
      const drawnIdleQuads = new Set();

      // Pass 1: Idle Primary LMB concentric arcs (deduplicated per quadrant so paired prows draw ONE clean Fore band)
      for (let i = 0; i < mounts.length; i++) {
        const m = mounts[i];
        const cfg = mountsMap[m.id] || { weaponId: m.defaultWeapon, group: m.defaultGroup };
        if (cfg.group !== 'primary') continue;
        if (!hasShipShield && m.kind !== 'turret') continue;

        const isActive =
          mode === 'weapons' &&
          (m.id === opts.hoveredMountId || m.id === opts.selectedMountId || activeMountSet.has(m.id));
        const isPair = mode === 'weapons' && m.id === pairHighlightId;
        if (isActive || isPair) continue;

        const qKey = mountQuadKey(m);
        if (drawnIdleQuads.has(qKey)) continue;
        drawnIdleQuads.add(qKey);

        const qb = quadArcBounds[qKey];
        const grpCol = GROUP_COLORS.primary;
        const outerR = Math.min(maxOuterLimit, innerBase + (showSubsystemVisuals ? 8.5 : 7.5));
        drawConcentricBand(
          qb.a0,
          qb.a1,
          innerBase,
          outerR,
          grpCol,
          showSubsystemVisuals ? 0.14 : 0.09,
          showSubsystemVisuals ? 0.68 : 0.44,
          showSubsystemVisuals ? 2.2 : 1.7,
          showSubsystemVisuals
        );
      }

      // Pass 2: Active Battery / Hovered / Mirrored Pair / Linked Secondary Bank concentric arcs in Weapons mode
      if (mode === 'weapons') {
        const activeIdPass2 = opts.hoveredMountId || opts.selectedMountId;
        const activeObjPass2 = activeIdPass2 ? mounts.find((mm) => mm.id === activeIdPass2) : null;
        const highlightLinkedBankPass2 = Boolean(activeObjPass2 && activeObjPass2.linkedBank);
        const drawnActiveKeys = new Set();
        for (let i = 0; i < mounts.length; i++) {
          const m = mounts[i];
          const isActive =
            m.id === opts.hoveredMountId ||
            (!opts.hoveredMountId && activeMountSet.has(m.id)) ||
            m.id === opts.selectedMountId;
          const isLinkedSibling = highlightLinkedBankPass2 && Boolean(m.linkedBank) && !isActive;
          const isPair = m.id === pairHighlightId || isLinkedSibling;
          if (!isActive && !isPair) continue;

          const cfg = mountsMap[m.id] || { weaponId: m.defaultWeapon, group: m.defaultGroup };
          const grpCol = GROUP_COLORS[cfg.group] || GROUP_COLORS.secondary;

          const arcCenterCanvas = (m.arcCenter || 0) - Math.PI * 0.5;
          const effW =
            activePreviewWeaponId && activeMountSet.has(m.id)
              ? HB.Data.getWeapon(activePreviewWeaponId)
              : HB.Data.getWeapon(cfg.weaponId);
          const halfArc =
            effW && effW.fixedForwardBow
              ? 0.12
              : effW && effW.vlsOmniLaunch
                ? Math.PI
                : m.kind === 'hardpoint'
                  ? 0.24
                  : (m.arcWidth || 2.75) * 0.5;
          const a0 = arcCenterCanvas - halfArc;
          const a1 = arcCenterCanvas + halfArc;
          const dedupKey = `${cfg.group}:${Math.round(a0 * 100)}:${Math.round(a1 * 100)}`;
          if (drawnActiveKeys.has(dedupKey)) continue;
          drawnActiveKeys.add(dedupKey);

          const radialW = isActive ? 15.5 : 11.5;
          const outerR = Math.min(maxOuterLimit, innerBase + radialW);
          drawConcentricBand(
            a0,
            a1,
            innerBase,
            outerR,
            grpCol,
            isActive ? 0.22 : isLinkedSibling ? 0.16 : 0.13,
            isActive ? 0.92 : isLinkedSibling ? 0.72 : 0.58,
            isActive ? 2.6 : 1.9,
            true
          );
        }
      }
    }

    // 5. Upward-Pointing 1984 OVA HD Ship Sprite (with Vector Blueprint Fallback) + Armor Preview
    const armorId = subsystems.armor || 'standard';
    const armorStrokeBoost = showSubsystemVisuals
      ? armorId === 'heavy'
        ? 1.5
        : armorId === 'light'
          ? -0.6
          : 0
      : 0;
    const hullStrokeCol =
      showSubsystemVisuals && armorId === 'heavy'
        ? '#e4eefc'
        : showSubsystemVisuals && armorId === 'light'
          ? '#7ed8f8'
          : '#9bb6d6';

    ctx.save();
    if (ovaSpr) {
      const drawPx = ovaSpr.drawSize * xform.scale;
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const mipImg =
        (HB.Sprites && HB.Sprites.getMipImage && HB.Sprites.getMipImage(ovaSpr.key, drawPx * dpr)) ||
        ovaSpr.img;
      ctx.save();
      ctx.translate(xform.cx, xform.cy);
      ctx.rotate(-Math.PI * 0.5); // Rotate nose (+X in sprite) cleanly UP (-Y on blueprint canvas)
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(mipImg, -drawPx * 0.5, -drawPx * 0.5, drawPx, drawPx);
      ctx.restore();

      // Clean Subsystem Armor Overlay Ring / Brackets on top of OVA sprite
      if (showSubsystemVisuals && armorId === 'heavy') {
        const rArm = (shipDef.radius || 28) * xform.scale * 1.12;
        ctx.strokeStyle = 'rgba(255, 209, 102, 0.85)';
        ctx.lineWidth = 3.0;
        ctx.beginPath();
        ctx.arc(xform.cx, xform.cy, rArm, -Math.PI * 0.85, -Math.PI * 0.15);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(xform.cx, xform.cy, rArm, Math.PI * 0.15, Math.PI * 0.85);
        ctx.stroke();
      } else if (showSubsystemVisuals && armorId === 'light') {
        const rArm = (shipDef.radius || 28) * xform.scale * 1.06;
        ctx.strokeStyle = 'rgba(82, 229, 183, 0.72)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.arc(xform.cx, xform.cy, rArm, 0, HB.Math.TWO_PI);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    } else if (isFighter) {
      const fighterHull = [
        [26, 0],
        [10, 8],
        [-4, 21],
        [-17, 17],
        [-13, 7],
        [-20, 5],
        [-20, -5],
        [-13, -7],
        [-17, -17],
        [-4, -21],
        [10, -8]
      ];
      ctx.fillStyle = 'rgba(25, 38, 58, 0.95)';
      ctx.strokeStyle = hullStrokeCol;
      ctx.lineWidth = Math.max(1.3, 2.2 + armorStrokeBoost);
      tracePoly(fighterHull);
      ctx.fill();
      ctx.stroke();

      // Reinforced Heavy Armor Shoulder Plates OR Sleek Light Trim
      if (showSubsystemVisuals && armorId === 'heavy') {
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        let a = pt(12, -9);
        let b = pt(-5, -21);
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        a = pt(12, 9);
        b = pt(-5, 21);
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      } else if (showSubsystemVisuals && armorId === 'light') {
        ctx.strokeStyle = 'rgba(82, 229, 183, 0.72)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        let a = pt(16, -4);
        let b = pt(-12, -14);
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        a = pt(16, 4);
        b = pt(-12, 14);
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      // Nose Trim Chevron
      ctx.fillStyle = '#4cc9f0';
      tracePoly([[25, 0], [9, 5.5], [13, 0], [9, -5.5]]);
      ctx.fill();

      // Wing Weapon Pods
      ctx.fillStyle = '#8fa8c6';
      tracePoly([[19, -12.5], [19, -9.8], [10, -9.8], [10, -12.5]]);
      ctx.fill();
      tracePoly([[19, 9.8], [19, 12.5], [10, 12.5], [10, 9.8]]);
      ctx.fill();

      // Cockpit Canopy
      ctx.fillStyle = '#091220';
      ctx.strokeStyle = 'rgba(76, 201, 240, 0.55)';
      ctx.lineWidth = 1.2;
      tracePoly([[10, 0], [1, 3.6], [-4.5, 0], [1, -3.6]]);
      ctx.fill();
      ctx.stroke();

      // Aft Engine Exhaust
      ctx.fillStyle = '#ff8a4c';
      tracePoly([[-19.5, -3.5], [-19.5, 3.5], [-21.8, 3.5], [-21.8, -3.5]]);
      ctx.fill();
    } else if (isBomber) {
      const bomberHull = [
        [40, 0], [22, 7], [6, 12], [-6, 32], [-24, 32], [-20, 15],
        [-34, 14], [-34, -14], [-20, -15], [-24, -32], [-6, -32], [6, -12], [22, -7]
      ];
      ctx.fillStyle = 'rgba(25, 38, 58, 0.95)';
      ctx.strokeStyle = hullStrokeCol;
      ctx.lineWidth = Math.max(1.3, 2.4 + armorStrokeBoost);
      tracePoly(bomberHull);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#091220';
      ctx.strokeStyle = 'rgba(76, 201, 240, 0.55)';
      ctx.lineWidth = 1.2;
      tracePoly([[18, 0], [8, 4.5], [0, 0], [8, -4.5]]);
      ctx.fill();
      ctx.stroke();
    } else if (isCruiser) {
      const cruiserHull = [
        [168, -10], [168, 10], [134, 34], [78, 56], [44, 60],
        [24, 86], [-56, 92], [-82, 74], [-82, 60], [-142, 40],
        [-158, 56], [-158, 30], [-162, 26], [-162, -26], [-158, -30],
        [-158, -56], [-142, -40], [-82, -60], [-82, -74], [-56, -92],
        [24, -86], [44, -60], [78, -56], [134, -34]
      ];
      ctx.fillStyle = 'rgba(20, 32, 50, 0.96)';
      ctx.strokeStyle = hullStrokeCol;
      ctx.lineWidth = Math.max(1.4, 2.2 + armorStrokeBoost);
      tracePoly(cruiserHull);
      ctx.fill();
      ctx.stroke();

      // Broadside Capital Barbette Sponsons
      ctx.fillStyle = 'rgba(30, 48, 72, 0.92)';
      ctx.strokeStyle =
        showSubsystemVisuals && armorId === 'heavy' ? '#ffd166' : 'rgba(138, 174, 214, 0.42)';
      ctx.lineWidth = showSubsystemVisuals && armorId === 'heavy' ? 2.4 : 1.2;
      tracePoly([[36, -56], [22, -84], [-54, -88], [-76, -56]]);
      ctx.fill();
      ctx.stroke();
      tracePoly([[36, 56], [22, 84], [-54, 88], [-76, 56]]);
      ctx.fill();
      ctx.stroke();

      // Raised Central Spine & Command Citadel
      tracePoly([
        [134, -14], [134, 14], [82, 28], [-104, 28],
        [-124, 18], [-124, -18], [-104, -28], [82, -28]
      ]);
      ctx.fillStyle = 'rgba(34, 52, 78, 0.85)';
      ctx.strokeStyle = 'rgba(138, 174, 214, 0.38)';
      ctx.lineWidth = 1.2;
      ctx.fill();
      ctx.stroke();

      tracePoly([[-24, -18], [-24, 18], [-62, 20], [-68, 0], [-62, -20]]);
      ctx.fillStyle = 'rgba(18, 28, 44, 0.92)';
      ctx.fill();
      ctx.stroke();
    } else if (isDestroyer) {
      if (HB.Renderer && typeof HB.Renderer.drawProceduralDestroyerHull === 'function') {
        ctx.save();
        ctx.translate(xform.cx, xform.cy);
        ctx.rotate(-Math.PI * 0.5);
        ctx.scale(xform.scale, xform.scale);
        HB.Renderer.drawProceduralDestroyerHull(ctx, opts.factionId || 'treaty');
        ctx.restore();
      } else {
        const destHull = [
          [136, -8], [136, 8], [108, 26], [62, 42], [28, 56],
          [-14, 62], [-66, 52], [-102, 44], [-116, 32], [-112, 16],
          [-118, 12], [-118, -12], [-112, -16], [-116, -32], [-102, -44],
          [-66, -52], [-14, -62], [28, -56], [62, -42], [108, -26]
        ];
        ctx.fillStyle = 'rgba(20, 32, 52, 0.96)';
        ctx.strokeStyle = hullStrokeCol;
        ctx.lineWidth = Math.max(1.35, 2.15 + armorStrokeBoost);
        tracePoly(destHull);
        ctx.fill();
        ctx.stroke();
      }
    } else if (isFrigate) {
      const frigHull = [
        [116, -24], [100, -10], [94, 0], [100, 10], [116, 24],
        [94, 42], [66, 54], [44, 58], [34, 78], [-18, 78],
        [-32, 62], [-74, 58], [-94, 44], [-102, 24], [-104, 0],
        [-102, -24], [-94, -44], [-74, -58], [-32, -62], [-18, -78],
        [34, -78], [44, -58], [66, -54], [94, -42]
      ];
      ctx.fillStyle = 'rgba(20, 32, 50, 0.95)';
      ctx.strokeStyle = hullStrokeCol;
      ctx.lineWidth = Math.max(1.3, 2.1 + armorStrokeBoost);
      tracePoly(frigHull);
      ctx.fill();
      ctx.stroke();

      // Broadside Sponsons
      ctx.fillStyle = 'rgba(30, 46, 70, 0.9)';
      ctx.strokeStyle = showSubsystemVisuals && armorId === 'heavy'
        ? '#ffd166'
        : 'rgba(138, 174, 214, 0.38)';
      ctx.lineWidth = showSubsystemVisuals && armorId === 'heavy' ? 2.4 : 1.2;
      tracePoly([[32, -48], [28, -74], [-14, -74], [-22, -48]]);
      ctx.fill();
      ctx.stroke();
      tracePoly([[32, 48], [28, 74], [-14, 74], [-22, 48]]);
      ctx.fill();
      ctx.stroke();

      // Central Armored Spine
      tracePoly([
        [90, 0], [74, 24], [42, 34], [-56, 36], [-86, 22], [-92, 0],
        [-86, -22], [-56, -36], [42, -34], [74, -24]
      ]);
      ctx.fillStyle = 'rgba(34, 52, 78, 0.85)';
      ctx.strokeStyle = 'rgba(138, 174, 214, 0.38)';
      ctx.lineWidth = 1.2;
      ctx.fill();
      ctx.stroke();

      // Command Citadel
      tracePoly([
        [34, 0], [22, 18], [-42, 20], [-54, 10], [-54, -10], [-42, -20], [22, -18]
      ]);
      ctx.fillStyle = 'rgba(42, 64, 96, 0.88)';
      ctx.strokeStyle = 'rgba(76, 201, 240, 0.48)';
      ctx.lineWidth = 1.3;
      ctx.fill();
      ctx.stroke();

      // Heavy Armor Prow Plates OR Light Trim
      if (showSubsystemVisuals && armorId === 'heavy') {
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 2.8;
        tracePoly([[114, -24], [93, -42], [66, -54]]);
        ctx.stroke();
        tracePoly([[114, 24], [93, 42], [66, 54]]);
        ctx.stroke();
      } else if (showSubsystemVisuals && armorId === 'light') {
        ctx.strokeStyle = 'rgba(82, 229, 183, 0.65)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        let a = pt(84, -18);
        let b = pt(-64, -24);
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        a = pt(84, 18);
        b = pt(-64, 24);
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      // Twin Prow Chevrons
      ctx.fillStyle = '#4cc9f0';
      tracePoly([[112, -24], [84, -36], [90, -24], [96, -15]]);
      ctx.fill();
      tracePoly([[112, 24], [84, 36], [90, 24], [96, 15]]);
      ctx.fill();

      // Quad Stern Engine Nozzles
      ctx.fillStyle = '#ff8a4c';
      const engYs = [-32, -12, 12, 32];
      for (let e = 0; e < engYs.length; e++) {
        const ep = pt(-104, engYs[e]);
        ctx.fillRect(ep.x - 4, ep.y - 2, 8, 4);
      }
    } else {
      // 3x Corvette Hull Silhouette
      const hullPts = [
        [68, 0], [54, 15], [54, 24], [28, 30], [14, 51], [-14, 48],
        [-24, 34], [-46, 31], [-54, 21], [-56, 8], [-56, -8], [-54, -21],
        [-46, -31], [-24, -34], [-14, -48], [14, -51], [28, -30], [54, -24], [54, -15]
      ];
      ctx.fillStyle = 'rgba(24, 37, 56, 0.94)';
      ctx.strokeStyle = hullStrokeCol;
      ctx.lineWidth = Math.max(1.3, 2.1 + armorStrokeBoost);
      tracePoly(hullPts);
      ctx.fill();
      ctx.stroke();

      const deckPts = [
        [55, 0], [35, 13], [-34, 16], [-47, 9], [-47, -9], [-34, -16], [35, -13]
      ];
      ctx.fillStyle = 'rgba(34, 52, 78, 0.88)';
      ctx.strokeStyle = 'rgba(138, 174, 214, 0.38)';
      ctx.lineWidth = 1.2;
      tracePoly(deckPts);
      ctx.fill();
      ctx.stroke();

      if (showSubsystemVisuals && armorId === 'heavy') {
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 3.0;
        ctx.beginPath();
        let a = pt(54, -24);
        let b = pt(14, -51);
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        a = pt(54, 24);
        b = pt(14, 51);
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      } else if (showSubsystemVisuals && armorId === 'light') {
        ctx.strokeStyle = 'rgba(82, 229, 183, 0.68)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        let a = pt(42, -10);
        let b = pt(-34, -13);
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        a = pt(42, 10);
        b = pt(-34, 13);
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      ctx.fillStyle = '#4cc9f0';
      tracePoly([[65, 0], [46, 8], [51, 0], [46, -8]]);
      ctx.fill();
    }
    ctx.restore();

    // 6. (Legacy Reactor Core orb removed — 4-Quadrant Shield Generator previews directly on outer ring)

    // 7. Weapon Mount Sockets & Crisp Labels
    if (showMountSockets) {
      const compact = mode === 'mission';
      const fighterWeapons = opts.fighterWeapons || {
        primary: 'ballistic_stream',
        secondary: 'dumbfire_rocket'
      };

      const activeMountObj = !compact
        ? mounts.find((m) => m.id === (opts.hoveredMountId || opts.selectedMountId))
        : null;
      const highlightLinkedBank = Boolean(activeMountObj && activeMountObj.linkedBank);
      if (!compact && shipDef && shipDef.usesSecondaryCapacitor) {
        const linkedMounts = mounts.filter((m) => m.linkedBank);
        if (linkedMounts.length >= 2) {
          ctx.save();
          ctx.strokeStyle = highlightLinkedBank ? 'rgba(125, 211, 252, 0.72)' : 'rgba(56, 189, 248, 0.24)';
          ctx.lineWidth = highlightLinkedBank ? 1.8 : 1.1;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          for (let li = 0; li < linkedMounts.length; li++) {
            const lp = pt(linkedMounts[li].x, linkedMounts[li].y);
            if (li === 0) ctx.moveTo(lp.x, lp.y);
            else ctx.lineTo(lp.x, lp.y);
          }
          if (linkedMounts.length >= 3) ctx.closePath();
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }
      }

      for (let i = 0; i < mounts.length; i++) {
        const m = mounts[i];
        const pos = pt(m.x, m.y);
        let cfg;
        if (isFighter) {
          const isPort = m.id === 'wing_port' || m.y < 0;
          cfg = {
            weaponId: isPort ? fighterWeapons.primary : fighterWeapons.secondary,
            group: isPort ? 'primary' : 'secondary'
          };
        } else {
          cfg = mountsMap[m.id] || { weaponId: m.defaultWeapon, group: m.defaultGroup };
        }
        const isPreviewTarget =
          Boolean(activePreviewWeaponId) && activeMountSet.has(m.id);
        const effWeaponId = isPreviewTarget ? activePreviewWeaponId : cfg.weaponId;
        const wDef = HB.Data.getWeapon(effWeaponId);
        const grpCol =
          isFighter && cfg.group === 'primary'
            ? '#4cc9f0'
            : GROUP_COLORS[cfg.group] || GROUP_COLORS.primary;
        const isSelected = !compact && (m.id === opts.selectedMountId || activeMountSet.has(m.id));
        const isHovered = !compact && m.id === opts.hoveredMountId;
        const isLinkedSibling = !compact && highlightLinkedBank && Boolean(m.linkedBank) && !isSelected;
        const isPair = !compact && (m.id === pairHighlightId || isLinkedSibling);
        const isLarge = m.size === 'large';
        const isMed = m.size === 'medium';

        ctx.save();
        ctx.translate(pos.x, pos.y);

        // Live weapon-specific preview geometry (Spinal bow beam / Macross 360° VLS starburst / PPD waves / Plasma orb)
        if (!compact && isSelected && wDef) {
          if (wDef.isSpinalSiege) {
            ctx.save();
            ctx.strokeStyle = 'rgba(255, 209, 102, 0.78)';
            ctx.lineWidth = 4.5;
            ctx.setLineDash([8, 6]);
            ctx.beginPath();
            ctx.moveTo(0, -14);
            ctx.lineTo(0, -132);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(0, -14);
            ctx.lineTo(0, -132);
            ctx.stroke();
            ctx.restore();
          } else if (wDef.isMacrossSwarm) {
            ctx.save();
            ctx.strokeStyle = 'rgba(251, 146, 60, 0.72)';
            ctx.lineWidth = 1.6;
            for (let mk = 0; mk < 8; mk++) {
              const a = (mk / 8) * HB.Math.TWO_PI;
              ctx.beginPath();
              ctx.moveTo(Math.cos(a) * 14, Math.sin(a) * 14);
              ctx.quadraticCurveTo(
                Math.cos(a + 0.35) * 34,
                Math.sin(a + 0.35) * 34,
                Math.cos(a) * 48,
                Math.sin(a) * 48
              );
              ctx.stroke();
            }
            ctx.restore();
          } else if (wDef.isPpd) {
            ctx.save();
            ctx.strokeStyle = 'rgba(192, 132, 252, 0.78)';
            ctx.lineWidth = 2.0;
            for (let pk = 0; pk < 3; pk++) {
              ctx.beginPath();
              ctx.arc(0, -24 - pk * 18, 14 + pk * 6, -Math.PI * 0.82, -Math.PI * 0.18);
              ctx.stroke();
            }
            ctx.restore();
          } else if (wDef.isHellbore) {
            ctx.save();
            ctx.strokeStyle = 'rgba(255, 82, 102, 0.75)';
            ctx.lineWidth = 2.0;
            ctx.setLineDash([5, 4]);
            ctx.beginPath();
            ctx.arc(0, 0, 26, 0, HB.Math.TWO_PI);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();
          } else if (wDef.isPlasmaTorpedo) {
            ctx.save();
            const pg = ctx.createRadialGradient(0, -28, 2, 0, -28, 18);
            pg.addColorStop(0, 'rgba(255, 255, 250, 0.92)');
            pg.addColorStop(0.5, 'rgba(52, 245, 197, 0.65)');
            pg.addColorStop(1, 'rgba(16, 185, 129, 0)');
            ctx.fillStyle = pg;
            ctx.beginPath();
            ctx.arc(0, -28, 18, 0, HB.Math.TWO_PI);
            ctx.fill();
            ctx.restore();
          }
        }

        // Selection / hover / live-preview halo
        if (isSelected || isHovered || isPair) {
          ctx.strokeStyle = isPreviewTarget ? wDef.color : isSelected ? '#ffffff' : grpCol;
          ctx.globalAlpha = isPreviewTarget ? 0.98 : isSelected ? 0.94 : isHovered ? 0.82 : isLinkedSibling ? 0.78 : 0.48;
          ctx.lineWidth = isPreviewTarget ? 2.8 : isSelected ? 2.3 : isLinkedSibling ? 2.0 : 1.6;
          ctx.beginPath();
          ctx.arc(0, 0, isLarge ? 19 : isMed ? 17 : isFighter ? 12 : 13, 0, HB.Math.TWO_PI);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        if (m.kind === 'hardpoint') {
          const dirAngle = (m.arcCenter || 0) - Math.PI * 0.5;
          ctx.save();
          ctx.rotate(dirAngle + Math.PI * 0.5);

          // Forward sightline on Fighter or selected/hovered Corvette hardpoint
          if ((isFighter && !compact) || isSelected || isHovered || isPair) {
            ctx.strokeStyle = grpCol;
            ctx.globalAlpha = isSelected ? 0.82 : isFighter ? 0.55 : 0.42;
            ctx.setLineDash([4, 4]);
            ctx.lineWidth = isSelected ? 1.8 : 1.4;
            ctx.beginPath();
            ctx.moveTo(0, isFighter ? -10 : -13);
            ctx.lineTo(0, isFighter ? -58 : -50);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.globalAlpha = 1;
          }

          const s = compact ? (isFighter ? 0.60 : 0.72) : isFighter ? 0.76 : 1.0;
          ctx.fillStyle = '#0c1626';
          ctx.strokeStyle = grpCol;
          ctx.lineWidth = compact ? 1.7 : isFighter ? 2.0 : 2.5;
          ctx.beginPath();
          ctx.moveTo(0, -12.5 * s);
          ctx.lineTo(10.5 * s, 8.5 * s);
          ctx.lineTo(-10.5 * s, 8.5 * s);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = wDef.color;
          ctx.beginPath();
          ctx.moveTo(0, -6 * s);
          ctx.lineTo(5 * s, 4.5 * s);
          ctx.lineTo(-5 * s, 4.5 * s);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        } else if (m.mountStyle === 'prow_heavy') {
          // Centerline spinal prow heavy railgun icon (angular breech + long parallel forward rails)
          const barrelAng = (m.arcCenter || 0) - Math.PI * 0.5;
          const s = compact ? 0.72 : 1.0;
          ctx.save();
          ctx.rotate(barrelAng);
          ctx.fillStyle = '#0c1524';
          ctx.strokeStyle = grpCol;
          ctx.lineWidth = compact ? 1.9 : 2.5;
          ctx.beginPath();
          ctx.moveTo(9 * s, -5.5 * s);
          ctx.lineTo(-9 * s, -8.2 * s);
          ctx.lineTo(-12 * s, -4.5 * s);
          ctx.lineTo(-12 * s, 4.5 * s);
          ctx.lineTo(-9 * s, 8.2 * s);
          ctx.lineTo(9 * s, 5.5 * s);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#e2edf8';
          ctx.fillRect(3 * s, -4.5 * s, 17 * s, 2.5 * s);
          ctx.fillRect(3 * s, 2.0 * s, 17 * s, 2.5 * s);
          ctx.fillStyle = wDef.color;
          ctx.fillRect(-3.5 * s, -2.0 * s, 10 * s, 4.0 * s);
          ctx.restore();
        } else if (m.mountStyle === 'tactical_bay') {
          // Hexagonal dorsal tactical bay icon (visually distinct from gun turrets)
          const s = compact ? 0.72 : isLarge ? 1.12 : 1.0;
          ctx.fillStyle = '#0c1524';
          ctx.strokeStyle = grpCol;
          ctx.lineWidth = compact ? 1.9 : 2.5;
          ctx.beginPath();
          for (let hi = 0; hi < 6; hi++) {
            const ha = (hi * Math.PI) / 3 - Math.PI * 0.5;
            const hx = Math.cos(ha) * 11.4 * s;
            const hy = Math.sin(ha) * 11.4 * s;
            if (hi === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = wDef.color;
          ctx.beginPath();
          ctx.arc(0, 0, 4.4 * s, 0, HB.Math.TWO_PI);
          ctx.fill();
        } else if (isLarge) {
          // Capital Large armored broadside barbette (heavier ring + twin capital barrels)
          const barrelAng = (m.arcCenter || 0) - Math.PI * 0.5;
          const s = compact ? 0.74 : 1.0;
          ctx.fillStyle = '#0c1524';
          ctx.strokeStyle = grpCol;
          ctx.lineWidth = compact ? 2.2 : 2.9;
          ctx.beginPath();
          ctx.arc(0, 0, 13.8 * s, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.stroke();

          if (!compact) {
            ctx.strokeStyle = 'rgba(253, 224, 71, 0.36)';
            ctx.lineWidth = 1.25;
            ctx.beginPath();
            ctx.arc(0, 0, 9.8, 0, HB.Math.TWO_PI);
            ctx.stroke();
          }

          ctx.save();
          ctx.rotate(barrelAng);
          ctx.fillStyle = '#eaf2fb';
          ctx.fillRect(2 * s, -5.2 * s, 16 * s, 3.2 * s);
          ctx.fillRect(2 * s, 2.0 * s, 16 * s, 3.2 * s);
          ctx.restore();

          ctx.fillStyle = wDef.color;
          ctx.beginPath();
          ctx.arc(0, 0, 5.4 * s, 0, HB.Math.TWO_PI);
          ctx.fill();
        } else if (isMed) {
          const barrelAng = (m.arcCenter || 0) - Math.PI * 0.5;
          const s = compact ? 0.72 : 1.0;
          ctx.fillStyle = '#0c1524';
          ctx.strokeStyle = grpCol;
          ctx.lineWidth = compact ? 2.0 : 2.6;
          ctx.beginPath();
          ctx.arc(0, 0, 11.8 * s, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.stroke();

          if (!compact) {
            ctx.strokeStyle = 'rgba(200, 222, 245, 0.35)';
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.arc(0, 0, 8.2, 0, HB.Math.TWO_PI);
            ctx.stroke();
          }

          ctx.save();
          ctx.rotate(barrelAng);
          ctx.fillStyle = '#dce8f5';
          ctx.fillRect(2 * s, -4.2 * s, 13 * s, 2.6 * s);
          ctx.fillRect(2 * s, 1.6 * s, 13 * s, 2.6 * s);
          ctx.restore();

          ctx.fillStyle = wDef.color;
          ctx.beginPath();
          ctx.arc(0, 0, 4.8 * s, 0, HB.Math.TWO_PI);
          ctx.fill();
        } else {
          const isCruiserSec = isCruiser && m.linkedBank;
          const sockR = compact
            ? isCruiserSec
              ? 3.8
              : isFrigate
                ? 5.6
                : 6.8
            : isCruiserSec
              ? 5.6
              : isFrigate
                ? 8.2
                : m.mountStyle === 'steady_turret'
                  ? 10.2
                  : 8.4;
          ctx.fillStyle = '#0e1828';
          ctx.strokeStyle = grpCol;
          ctx.lineWidth = compact || isCruiserSec ? 1.5 : 2.2;
          ctx.beginPath();
          ctx.arc(0, 0, sockR, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.stroke();

          const barrelAng = (m.arcCenter || 0) - Math.PI * 0.5;
          if (m.mountStyle === 'steady_turret') {
            const bW = isCruiserSec ? 1.3 : 2.0;
            const bOff = isCruiserSec ? 1.9 : 3.2;
            ctx.save();
            ctx.rotate(barrelAng);
            ctx.fillStyle = '#dce8f5';
            ctx.fillRect(1.5, -bOff, sockR + (isCruiserSec ? 1.8 : 3), bW);
            ctx.fillRect(1.5, bOff - bW, sockR + (isCruiserSec ? 1.8 : 3), bW);
            ctx.restore();
          } else {
            ctx.strokeStyle = '#dce8f5';
            ctx.lineWidth = compact ? 1.8 : 2.3;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(barrelAng) * (sockR + 3), Math.sin(barrelAng) * (sockR + 3));
            ctx.stroke();
          }

          ctx.fillStyle = wDef.color;
          ctx.beginPath();
          ctx.arc(0, 0, compact ? 2.4 : isCruiserSec ? 2.5 : isFrigate ? 3.8 : 4.2, 0, HB.Math.TWO_PI);
          ctx.fill();
        }
        ctx.restore();

        // Crisp leader-line station + role callout pills in Weapons mode
        // On Cruisers with 8 spread-out linked MMB turrets, collapse all 8 into one clean 'MMB BANK (8x)' pill on steady_port
        const skipDuplicateCruiserSecLabel = isCruiser && m.linkedBank && m.id !== 'steady_port';
        if (showMountLabels && !skipDuplicateCruiserSecLabel) {
          const grpLabel = GROUP_LABELS[cfg.group] || 'LMB';
          const isCenterline = Math.abs(m.y) < 4;

          ctx.save();
          if (isCenterline) {
            const isCorvette = !isFighter && !isBomber && !isFrigate && !isDestroyer && !isCruiser;
            const isProw = m.id === 'bow_port' || m.id === 'dorsal_fore' || m.id === 'nose_gun' || m.id === 'strike_bay';
            const isStern = m.id === 'pd_stern' || m.id === 'tail_gunner' || m.id === 'sec_aft';
            const pillY = isStern
              ? isBomber
                ? pos.y + 44
                : pos.y + 26
              : isProw
                ? isCorvette
                  ? pos.y - 36
                  : pos.y - 30
                : isCruiser && m.id === 'dorsal_mid'
                  ? Math.max(34, pos.y - 118)
                  : isFrigate && m.id === 'dorsal_mid'
                    ? pos.y - 29
                    : isDestroyer && m.id === 'dorsal_mid'
                      ? pos.y + 48
                      : isCorvette && m.id === 'bow_stbd'
                        ? pos.y + 42
                        : pos.y + 30;
            const locTag =
              m.mountStyle === 'prow_heavy'
                ? 'PROW'
                : m.mountStyle === 'bomber_strike_bay'
                  ? 'BAY'
                  : m.mountStyle === 'tactical_bay'
                    ? 'DORSAL'
                    : m.linkedBank
                      ? m.id === 'dorsal_fore'
                        ? 'FORE'
                        : m.id === 'tail_gunner'
                          ? 'TAIL'
                          : m.id === 'sec_aft'
                            ? 'AFT'
                            : 'BANK'
                      : '';
            const txt = locTag ? `${locTag} ${grpLabel} · ${wDef.shortName}` : `${grpLabel} · ${wDef.shortName}`;
            ctx.font = '800 9.5px ui-monospace, Menlo, Consolas, monospace';
            const tw = ctx.measureText(txt).width + 14;

            // Leader stem from socket to pill
            ctx.strokeStyle = isSelected ? '#ffffff' : grpCol;
            ctx.globalAlpha = isSelected ? 0.92 : 0.58;
            ctx.lineWidth = isSelected ? 1.5 : 1.0;
            ctx.beginPath();
            ctx.moveTo(pos.x, pos.y + (pillY < pos.y ? -11 : 11));
            ctx.lineTo(pos.x, pillY + (pillY < pos.y ? 8 : -8));
            ctx.stroke();
            ctx.globalAlpha = 1;

            ctx.fillStyle = 'rgba(7, 13, 24, 0.94)';
            ctx.strokeStyle = isSelected ? '#ffffff' : grpCol;
            ctx.lineWidth = isSelected ? 1.5 : 1.0;
            ctx.fillRect(pos.x - tw * 0.5, pillY - 8.5, tw, 17);
            ctx.strokeRect(pos.x - tw * 0.5, pillY - 8.5, tw, 17);

            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = isSelected ? '#ffffff' : grpCol;
            ctx.fillText(txt, pos.x, pillY + 0.5);
          } else {
            const isCorvette = !isFighter && !isBomber && !isFrigate && !isDestroyer && !isCruiser;
            const isPort = m.y < 0;
            const isSteadyWing = m.mountStyle === 'steady_turret' || cfg.group === 'steady' || cfg.group === 'secondary_bank';
            const isCruiserForeBroad = isCruiser && (m.id === 'broad_port_fore' || m.id === 'broad_stbd_fore');
            const isCruiserAftBroad = isCruiser && (m.id === 'broad_port' || m.id === 'broad_stbd');
            const offset = isFighter
              ? 24
              : isBomber
                ? 32
                : isCruiser && isSteadyWing
                  ? 52
                  : isCruiserForeBroad
                    ? 46
                    : (isDestroyer || isCorvette) && isSteadyWing
                      ? 32
                      : isMed
                        ? 24
                        : isSteadyWing
                          ? 28
                          : isDestroyer
                            ? 22
                            : isFrigate
                              ? 18
                              : 24;
            const tagX = isPort ? pos.x - offset : pos.x + offset;
            let tagYOff = m.id === 'stern_port' || m.id === 'stern_stbd' ? 8 : 0;
            if (isCorvette && isSteadyWing) {
              tagYOff = -10;
            } else if (isBomber && m.id === 'nose_gun') {
              tagYOff = 2;
            } else if (isCruiser && isSteadyWing) {
              tagYOff = -24;
            } else if (isCruiserForeBroad) {
              tagYOff = -10;
            } else if (isCruiserAftBroad) {
              tagYOff = 14;
            } else if (isDestroyer) {
              if (m.id === 'prow_port' || m.id === 'prow_stbd') tagYOff = -24;
              else if (m.id === 'pd_bow_port' || m.id === 'pd_bow_stbd') tagYOff = 2;
              else if (m.id === 'steady_port' || m.id === 'steady_stbd') tagYOff = -2;
              else if (m.id === 'pd_aft_port' || m.id === 'pd_aft_stbd') tagYOff = 12;
            }
            const tagY = pos.y + tagYOff;

            const linkedBankCount = isCruiser && m.linkedBank ? mounts.filter((lm) => lm.linkedBank).length : 0;
            const line1 =
              isCruiser && m.linkedBank
                ? `${grpLabel} BANK (${linkedBankCount}x)`
                : isCruiserForeBroad
                  ? `FORE ${grpLabel}`
                  : isCruiserAftBroad
                    ? `AFT ${grpLabel}`
                    : isSteadyWing
                      ? `${isPort ? 'PORT' : 'STBD'} ${grpLabel}`
                      : isBomber && m.id === 'nose_gun'
                        ? `NOSE ${grpLabel}`
                        : m.id === 'stern_port' || m.id === 'stern_stbd'
                          ? `AFT ${grpLabel}`
                          : grpLabel;
            const line2 = wDef.shortName;

            // Crisp leader line connecting mount socket to callout pill
            ctx.strokeStyle = isSelected ? '#ffffff' : grpCol;
            ctx.globalAlpha = isSelected ? 0.92 : isSteadyWing ? 0.72 : 0.45;
            ctx.lineWidth = isSelected ? 1.5 : 1.0;
            ctx.beginPath();
            ctx.moveTo(pos.x + (isPort ? -10 : 10), pos.y);
            ctx.lineTo(tagX + (isPort ? 3 : -3), tagY);
            ctx.stroke();
            ctx.globalAlpha = 1;

            ctx.font = '800 9px ui-monospace, Menlo, Consolas, monospace';
            const w1 = ctx.measureText(line1).width;
            ctx.font = '700 9.5px ui-monospace, Menlo, Consolas, monospace';
            const w2 = ctx.measureText(line2).width;
            const pillW = Math.max(w1, w2) + 12;
            const pillH = 24;
            const boxX = isPort ? tagX - pillW : tagX;
            const boxY = tagY - pillH * 0.5;

            ctx.fillStyle = 'rgba(7, 13, 24, 0.90)';
            ctx.strokeStyle = isSelected ? '#ffffff' : grpCol;
            ctx.lineWidth = isSelected ? 1.5 : isSteadyWing ? 1.15 : 0.85;
            ctx.fillRect(boxX, boxY, pillW, pillH);
            ctx.strokeRect(boxX, boxY, pillW, pillH);

            ctx.textAlign = isPort ? 'right' : 'left';
            ctx.textBaseline = 'middle';
            const tx = isPort ? tagX - 6 : tagX + 6;
            ctx.font = '800 9px ui-monospace, Menlo, Consolas, monospace';
            ctx.fillStyle = grpCol;
            ctx.fillText(line1, tx, tagY - 5);
            ctx.font = '700 9.5px ui-monospace, Menlo, Consolas, monospace';
            ctx.fillStyle = isSelected ? '#ffffff' : '#dbeafe';
            ctx.fillText(line2, tx, tagY + 5.5);
          }
          ctx.restore();
        }
      }
    }

    // 8. Subtle Top Blueprint Title Watermark (Weapons mode)
    if (opts.showTitle !== false && mode === 'weapons') {
      ctx.save();
      ctx.font = '700 10px ui-monospace, Menlo, Consolas, monospace';
      ctx.fillStyle = 'rgba(148, 175, 206, 0.62)';
      ctx.textAlign = 'center';
      const facObj = HB.Factions && HB.Factions.get ? HB.Factions.get(opts.factionId || 'treaty') : null;
      const hullTitle = (
        shipDef.factionHullName ||
        (facObj && facObj.shipNames && facObj.shipNames[id]) ||
        (isFighter
          ? 'Kestrel'
          : isBomber
            ? 'Harrier'
            : isCruiser
              ? 'Sovereign'
              : isDestroyer
                ? 'Valkyrie'
                : isFrigate
                  ? 'Aegis'
                  : 'Vanguard')
      ).toUpperCase();
      const mCnt = mounts.length;
      const titleText = isFighter
        ? `▲ ${hullTitle} · LIGHT FIGHTER (${mCnt} HARDPOINTS)`
        : isBomber
          ? `▲ ${hullTitle} · STRIKE BOMBER (${mCnt} HARDPOINTS)`
          : isCruiser
            ? `▲ ${hullTitle} · CAPITAL CRUISER (${mCnt} TURRETS)`
            : isDestroyer
              ? `▲ ${hullTitle} · STEALTH DESTROYER (${mCnt} TURRETS)`
              : isFrigate
                ? `▲ ${hullTitle} · HEAVY FRIGATE (${mCnt} TURRETS)`
                : `▲ ${hullTitle} · MEDIUM CORVETTE (${mCnt} TURRETS)`;
      ctx.fillText(titleText, xform.cx, 15);
      ctx.restore();
    }

    // 9. Live Hover Preview Banner at bottom of blueprint when browsing weapons in the picker
    if (activePreviewWeaponId) {
      const pw = HB.Data.getWeapon(activePreviewWeaponId);
      if (pw) {
        const cnt = activeMountSet.size || 1;
        const label = `PREVIEWING · ${cnt > 1 ? `${cnt}× ` : ''}${pw.name.toUpperCase()}`;
        ctx.save();
        ctx.font = '800 10px ui-monospace, Menlo, Consolas, monospace';
        const tw = ctx.measureText(label).width;
        const bw = tw + 20;
        const bh = 20;
        const bx = xform.cx - bw * 0.5;
        const by = h - bh - 6;
        ctx.fillStyle = 'rgba(7, 14, 24, 0.90)';
        ctx.strokeStyle = pw.color || '#4cc9f0';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(bx, by, bw, bh, 4) : ctx.rect(bx, by, bw, bh);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = pw.color || '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, xform.cx, by + bh * 0.5 + 0.5);
        ctx.restore();
      }
    }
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
      this.elPlayerHeatText = document.getElementById('player-heat-text');
      this.elPlayerHeatFill = document.getElementById('player-heat-fill');
      this.elHeatTag = document.getElementById('heat-state-tag');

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
      this.elEnemyHeatText = document.getElementById('enemy-heat-text');
      this.elEnemyHeatFill = document.getElementById('enemy-heat-fill');
      this.elEnemyRange = document.getElementById('enemy-range');
      this.elEnemyState = document.getElementById('enemy-state');
      this.elEnemyArmorRow = document.getElementById('enemy-armor-row');
      this.elEnemyArmorCanvas = document.getElementById('enemy-armor-canvas');
      this.elEnemyArmorSummary = document.getElementById('enemy-armor-summary');
      this.elEnemySysAlerts = document.getElementById('enemy-sys-alerts');
      this.elRepairChip = document.getElementById('status-repair');
      this.elRepairState = document.getElementById('status-repair-state');
      if (this.elRepairChip) {
        this.elRepairChip.addEventListener('click', () => {
          if (this.callbacks && this.callbacks.onTriggerRepair) {
            this.callbacks.onTriggerRepair();
          }
        });
      }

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
      this.selectedFighterPreset = 'dogfighter';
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
      this.elPickerGameMode = document.getElementById('picker-game-mode');
      this.elPickerMissionType = document.getElementById('picker-mission-type');
      this.elConvoyRouteStrip = document.getElementById('convoy-route-strip');
      this.elSiegeOptionsStrip = document.getElementById('siege-options-strip');
      this.elPickerSiegeSide = document.getElementById('picker-siege-side');
      this.elPickerSiegeDuration = document.getElementById('picker-siege-duration');
      this.elSurvivalOptionsStrip = document.getElementById('survival-options-strip');
      this.elPickerSurvivalMode = document.getElementById('picker-survival-mode');
      this.elPickerSurvivalIntensity = document.getElementById('picker-survival-intensity');
      this.elSkirmishModeBar = document.getElementById('skirmish-mode-bar');
      this.elConvoyModeBar = document.getElementById('convoy-mode-bar');
      this.elPickerQuickPresets = document.getElementById('picker-quick-presets');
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
      this.elBtnResetAllies = document.getElementById('btn-reset-allies');
      this.elAllyFleetSummaryLine = document.getElementById('ally-fleet-summary-line');
      this.elYourForceCountBadge = document.getElementById('your-force-count-badge');
      this.elEnemyForceCountBadge = document.getElementById('enemy-force-count-badge');
      this.elPickerArena = document.getElementById('picker-arena');
      this.elPickerConvoySide = document.getElementById('picker-convoy-side');
      this.elPickerConvoyHull = document.getElementById('picker-convoy-hull');
      this.elPickerConvoyDuration = document.getElementById('picker-convoy-duration');
      this.elPickerConvoyArena = document.getElementById('picker-convoy-arena');
      this.elConvoyObjectiveLine = document.getElementById('convoy-objective-line');
      this.elEnemyPresetBar = document.getElementById('enemy-preset-bar');
      this.elEnemyPresetLabel = document.getElementById('enemy-preset-label');
      this.elSelectEnemyPreset = document.getElementById('select-enemy-preset');

      this.elMissionHullTitle = document.getElementById('mission-hull-title');
      this.elMissionHullVitals = document.getElementById('mission-hull-vitals');
      this.elMissionShipCanvas = document.getElementById('mission-ship-canvas');
      this.elFleetMatchupCanvas = document.getElementById('fleet-matchup-canvas');
      this.elMatchupBalancePill = document.getElementById('matchup-balance-pill');
      this.elPowerLabelAlly = document.getElementById('power-label-ally');
      this.elPowerLabelRatio = document.getElementById('power-label-ratio');
      this.elPowerLabelEnemy = document.getElementById('power-label-enemy');
      this.elFleetPowerFillAlly = document.getElementById('fleet-power-fill-ally');
      this.elMissionPresetRow = document.getElementById('mission-preset-row');
      this.elMissionPresetSelect = document.getElementById('mission-preset-select');
      this.elMissionWeaponsSummary = document.getElementById('mission-weapons-summary');
      this.elMissionSubBadges = document.getElementById('mission-subsystems-badges');
      this.elPickerAllyAiDifficulty = document.getElementById('picker-ally-ai-difficulty');
      this.elPickerEnemyAiDifficulty =
        document.getElementById('picker-enemy-ai-difficulty') ||
        document.getElementById('picker-ai-difficulty');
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
      this.allyFleet = {
        fighter_mk1: 0,
        bomber_mk1: 0,
        corvette_mk1: 0,
        frigate_mk1: 0,
        destroyer_mk1: 0,
        cruiser_mk1: 0
      };
      this.enemyFleet = {
        fighter_mk1: 1,
        bomber_mk1: 0,
        corvette_mk1: 0,
        frigate_mk1: 0,
        destroyer_mk1: 0,
        cruiser_mk1: 0
      };
      this.matchupMode = 'fighter_1v1';
      this.selectedPrimary = 'ballistic_stream';
      this.selectedSecondary = 'dumbfire_rocket';
      this.selectedFighterMountId = 'wing_port';
      this.hoveredFighterMountId = null;
      this.inspectedFighterWeaponId = 'ballistic_stream';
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
        ? HB.Data.cloneCorvettePresetMounts('escort_flak')
        : {};
      this.corvettePreset = 'escort_flak';
      this.frigateMounts = HB.Data.cloneFrigatePresetMounts
        ? HB.Data.cloneFrigatePresetMounts('broadside_brawler')
        : {};
      this.frigatePreset = 'broadside_brawler';
      this.destroyerMounts = HB.Data.cloneDestroyerPresetMounts
        ? HB.Data.cloneDestroyerPresetMounts('ghost_sub')
        : {};
      this.destroyerPreset = 'ghost_sub';
      this.cruiserMounts = HB.Data.cloneCruiserPresetMounts
        ? HB.Data.cloneCruiserPresetMounts('line_breaker')
        : {};
      this.cruiserPreset = 'line_breaker';
      this.bomberMounts = HB.Data.cloneBomberPresetMounts
        ? HB.Data.cloneBomberPresetMounts('torpedo_striker')
        : {};
      this.bomberPreset = 'torpedo_striker';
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

    _formatRangeLabel(w, shipDef) {
      if (w.isCloak) return `REVEAL ${w.cloakRevealRadius || w.range || 220}m`;
      if (w.isMine) return `${w.maxActiveMines || 3} MAX · ${w.triggerRadius || 72}m`;
      if (w.range >= 9000) return 'AREA';
      const usesSec = Boolean(shipDef && shipDef.usesSecondaryCapacitor);
      const rangeMult =
        w.isSecondaryBank && usesSec && shipDef.secondaryRangeMult
          ? shipDef.secondaryRangeMult
          : 1.0;
      const rangeStr = `${Math.round((w.range || 0) * rangeMult)}m`;
      if (w.isSecondaryBank && usesSec && w.pdConeDeg) {
        return `${w.pdConeDeg}° CONE · ${rangeStr}`;
      }
      return rangeStr;
    }

    _formatRegenRate(rate) {
      return Number.isInteger(rate) ? String(rate) : rate.toFixed(1);
    }

    setGuideOpen(open) {
      this.guideOpen = Boolean(open);
      if (this.guideOpen) {
        this.setLogsOpen(false);
      }
      if (this.elGuidePopover) {
        this.elGuidePopover.classList.toggle('hidden', !this.guideOpen);
      }
      if (this.elBtnGuide) {
        this.elBtnGuide.classList.toggle('active', this.guideOpen);
        this.elBtnGuide.setAttribute('aria-expanded', this.guideOpen ? 'true' : 'false');
      }
    }

    setLogsOpen(open) {
      this.logsOpen = Boolean(open);
      if (this.logsOpen) {
        if (this.guideOpen) this.setGuideOpen(false);
        this.syncTelemetryUI();
      } else {
        this._logsClearArmed = false;
        if (this.elBtnLogsClear) this.elBtnLogsClear.textContent = 'CLEAR';
      }
      if (this.elLogsPopover) {
        this.elLogsPopover.classList.toggle('hidden', !this.logsOpen);
      }
      if (this.elBtnLogs) {
        this.elBtnLogs.classList.toggle('active', this.logsOpen);
        this.elBtnLogs.setAttribute('aria-expanded', this.logsOpen ? 'true' : 'false');
      }
    }

    _copyTextToClipboard(text) {
      const str = String(text || '');
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        return navigator.clipboard.writeText(str).then(
          () => true,
          () => this._fallbackCopyText(str)
        );
      }
      return Promise.resolve(this._fallbackCopyText(str));
    }

    _fallbackCopyText(str) {
      try {
        const ta = document.createElement('textarea');
        ta.value = str;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        return Boolean(ok);
      } catch (_) {
        return false;
      }
    }

    _flashButtonText(btn, tempText, fallbackText) {
      if (!btn) return;
      const orig = fallbackText || btn.dataset.origLabel || btn.textContent;
      btn.dataset.origLabel = orig;
      btn.textContent = tempText;
      if (btn._flashTimer) clearTimeout(btn._flashTimer);
      btn._flashTimer = setTimeout(() => {
        btn.textContent = orig;
      }, 1700);
    }

    _setLogsStatus(msg) {
      if (!this.elLogsPopStatus) return;
      this.elLogsPopStatus.textContent = msg || '';
    }

    bindTelemetry(telemetry) {
      this.telemetry = telemetry || null;
      if (this._telemetryBound) {
        this.syncTelemetryUI();
        return;
      }
      this._telemetryBound = true;

      if (this.elBtnLogs) {
        this.elBtnLogs.addEventListener('click', (e) => {
          e.stopPropagation();
          this.setLogsOpen(!this.logsOpen);
        });
      }
      if (this.elBtnCloseLogs) {
        this.elBtnCloseLogs.addEventListener('click', (e) => {
          e.stopPropagation();
          this.setLogsOpen(false);
        });
      }
      document.addEventListener('click', (e) => {
        if (
          this.logsOpen &&
          this.elLogsPopover &&
          !this.elLogsPopover.contains(e.target) &&
          (!this.elBtnLogs || !this.elBtnLogs.contains(e.target))
        ) {
          this.setLogsOpen(false);
        }
      });
      document.addEventListener('keydown', (e) => {
        if (this.logsOpen && e.code === 'Escape') {
          this.setLogsOpen(false);
        }
      });

      if (this.elEndTelemetryNote) {
        this.elEndTelemetryNote.addEventListener('input', () => {
          if (!this.telemetry) return;
          const latest = this.telemetry.getLatest();
          if (latest) {
            this.telemetry.setNote(latest.id, this.elEndTelemetryNote.value);
          }
        });
      }

      if (this.elBtnCopyMatchLog) {
        this.elBtnCopyMatchLog.addEventListener('click', () => {
          if (!this.telemetry) return;
          const latest = this.telemetry.getLatest();
          if (!latest) {
            this._flashButtonText(this.elBtnCopyMatchLog, 'NO LOG YET', 'COPY MATCH LOG');
            return;
          }
          this._copyTextToClipboard(JSON.stringify(latest, null, 2)).then((ok) => {
            this._flashButtonText(this.elBtnCopyMatchLog, ok ? 'COPIED ✓' : 'COPY FAILED', 'COPY MATCH LOG');
          });
        });
      }

      if (this.elBtnExportAllLogs) {
        this.elBtnExportAllLogs.addEventListener('click', () => {
          if (!this.telemetry) return;
          const ok = this.telemetry.downloadAllJson();
          this._flashButtonText(this.elBtnExportAllLogs, ok ? 'DOWNLOADED ✓' : 'EXPORT FAILED', 'EXPORT ALL (.JSON)');
        });
      }

      if (this.elBtnGithubFeedback) {
        this.elBtnGithubFeedback.addEventListener('click', () => {
          if (!this.telemetry) return;
          const latest = this.telemetry.getLatest();
          const url = this.telemetry.buildGitHubIssueUrl(latest);
          global.open(url, '_blank', 'noopener,noreferrer');
        });
      }

      if (this.elBtnLogsCopyLatest) {
        this.elBtnLogsCopyLatest.addEventListener('click', () => {
          if (!this.telemetry) return;
          const latest = this.telemetry.getLatest();
          if (!latest) {
            this._setLogsStatus('No human matches recorded yet. Play a sortie first.');
            return;
          }
          this._copyTextToClipboard(JSON.stringify(latest, null, 2)).then((ok) => {
            this._setLogsStatus(ok ? `Copied latest match (${latest.id}) JSON to clipboard.` : 'Clipboard copy failed — use DOWNLOAD ALL.');
          });
        });
      }

      if (this.elBtnLogsDownloadAll) {
        this.elBtnLogsDownloadAll.addEventListener('click', () => {
          if (!this.telemetry) return;
          const count = this.telemetry.getCount();
          if (count <= 0) {
            this._setLogsStatus('No human matches recorded yet.');
            return;
          }
          const ok = this.telemetry.downloadAllJson();
          this._setLogsStatus(ok ? `Downloaded ${count} match log(s) as JSON.` : 'Download blocked by browser.');
        });
      }

      if (this.elBtnLogsGithubLatest) {
        this.elBtnLogsGithubLatest.addEventListener('click', () => {
          if (!this.telemetry) return;
          const latest = this.telemetry.getLatest();
          if (!latest) {
            this._setLogsStatus('No human matches recorded yet.');
            return;
          }
          const url = this.telemetry.buildGitHubIssueUrl(latest);
          global.open(url, '_blank', 'noopener,noreferrer');
          this._setLogsStatus('Opened pre-filled GitHub issue draft in a new tab.');
        });
      }

      if (this.elBtnLogsClear) {
        this.elBtnLogsClear.addEventListener('click', () => {
          if (!this.telemetry) return;
          if (!this._logsClearArmed) {
            this._logsClearArmed = true;
            this.elBtnLogsClear.textContent = 'CONFIRM CLEAR';
            this._setLogsStatus('Click CONFIRM CLEAR again to wipe local logs.');
            return;
          }
          this._logsClearArmed = false;
          this.elBtnLogsClear.textContent = 'CLEAR';
          this.telemetry.clearLogs();
          this._setLogsStatus('Cleared all local human match logs.');
          this.syncTelemetryUI();
        });
      }

      if (this.telemetry && typeof this.telemetry.onFolderStateChange === 'function') {
        this.telemetry.onFolderStateChange(() => {
          this.syncTelemetryUI();
        });
      }

      const handleLinkOrReconnect = () => {
        if (!this.telemetry) return;
        const st = this.telemetry.getFolderStatus();
        const op = st.state === 'prompt' ? this.telemetry.reconnectFolder() : this.telemetry.linkFolder();
        Promise.resolve(op).then((res) => {
          if (res && res.ok) {
            const syncMsg =
              res.syncedCount > 0 ? ` Synced ${res.syncedCount} existing match(es).` : '';
            this._setLogsStatus(`Auto-saving matches to "${res.dirName}/".${syncMsg}`);
          } else if (res && res.reason === 'unsupported') {
            this._setLogsStatus('Auto-save folder requires Chrome/Edge on HTTPS or localhost.');
          } else if (res && res.reason !== 'cancelled') {
            this._setLogsStatus(`Could not link folder (${res.reason || 'permission denied'}).`);
          }
          this.syncTelemetryUI();
        });
      };

      if (this.elBtnLogsLinkFolder) {
        this.elBtnLogsLinkFolder.addEventListener('click', handleLinkOrReconnect);
      }
      if (this.elBtnEndFolderAction) {
        this.elBtnEndFolderAction.addEventListener('click', handleLinkOrReconnect);
      }
      if (this.elBtnLogsSyncFolder) {
        this.elBtnLogsSyncFolder.addEventListener('click', () => {
          if (!this.telemetry) return;
          this.telemetry.syncAllToFolder(true).then((res) => {
            if (res && res.ok) {
              this._setLogsStatus(`Synced ${res.written} match file(s) to "${this.telemetry.dirName}/".`);
            } else {
              this._setLogsStatus('Reconnect the folder first to sync.');
            }
            this.syncTelemetryUI();
          });
        });
      }
      if (this.elBtnLogsUnlinkFolder) {
        this.elBtnLogsUnlinkFolder.addEventListener('click', () => {
          if (!this.telemetry) return;
          this.telemetry.unlinkFolder().then(() => {
            this._setLogsStatus('Unlinked auto-save folder (browser logs kept).');
            this.syncTelemetryUI();
          });
        });
      }

      this.syncTelemetryUI();
    }

    syncTelemetryUI() {
      if (!this.telemetry) return;
      const logs = this.telemetry.getLogs();
      const count = logs.length;
      const latest = this.telemetry.getLatest();
      const folder =
        typeof this.telemetry.getFolderStatus === 'function'
          ? this.telemetry.getFolderStatus()
          : { supported: false, state: 'unsupported', dirName: null, lastDiskWrite: null };

      if (this.elTopbarLogsCount) {
        this.elTopbarLogsCount.textContent = String(count);
      }
      if (this.elTopbarLogsDirDot) {
        const showDot = folder.state === 'granted' || folder.state === 'prompt';
        this.elTopbarLogsDirDot.classList.toggle('hidden', !showDot);
        this.elTopbarLogsDirDot.classList.toggle('prompt', folder.state === 'prompt');
        this.elTopbarLogsDirDot.title =
          folder.state === 'granted'
            ? `Auto-saving matches to ${folder.dirName}/`
            : folder.state === 'prompt'
              ? `Click LOGS to reconnect auto-save folder "${folder.dirName}"`
              : '';
      }

      // Sync Auto-Save Folder Bar inside LOGS popover
      if (this.elLogsFolderBadge && this.elLogsFolderLabel && this.elBtnLogsLinkFolder) {
        if (!folder.supported) {
          this.elLogsFolderBadge.textContent = 'BROWSER';
          this.elLogsFolderBadge.className = 'logs-folder-badge off';
          this.elLogsFolderLabel.textContent = 'Folder auto-save requires Chrome/Edge on HTTPS';
          this.elBtnLogsLinkFolder.classList.add('hidden');
          if (this.elBtnLogsSyncFolder) this.elBtnLogsSyncFolder.classList.add('hidden');
          if (this.elBtnLogsUnlinkFolder) this.elBtnLogsUnlinkFolder.classList.add('hidden');
        } else if (folder.state === 'granted') {
          this.elLogsFolderBadge.textContent = 'AUTO-SAVE';
          this.elLogsFolderBadge.className = 'logs-folder-badge on';
          this.elLogsFolderLabel.textContent = `Writing JSON → ${folder.dirName}/`;
          this.elBtnLogsLinkFolder.classList.remove('hidden');
          this.elBtnLogsLinkFolder.textContent = 'CHANGE FOLDER';
          this.elBtnLogsLinkFolder.className = 'btn-secondary logs-act-btn';
          if (this.elBtnLogsSyncFolder) this.elBtnLogsSyncFolder.classList.remove('hidden');
          if (this.elBtnLogsUnlinkFolder) this.elBtnLogsUnlinkFolder.classList.remove('hidden');
        } else if (folder.state === 'prompt') {
          this.elLogsFolderBadge.textContent = 'PAUSED';
          this.elLogsFolderBadge.className = 'logs-folder-badge prompt';
          this.elLogsFolderLabel.textContent = `Click Reconnect to resume → ${folder.dirName}/`;
          this.elBtnLogsLinkFolder.classList.remove('hidden');
          this.elBtnLogsLinkFolder.textContent = `RECONNECT "${folder.dirName}"`;
          this.elBtnLogsLinkFolder.className = 'btn-primary logs-act-btn';
          if (this.elBtnLogsSyncFolder) this.elBtnLogsSyncFolder.classList.add('hidden');
          if (this.elBtnLogsUnlinkFolder) this.elBtnLogsUnlinkFolder.classList.remove('hidden');
        } else {
          this.elLogsFolderBadge.textContent = 'OFF';
          this.elLogsFolderBadge.className = 'logs-folder-badge off';
          this.elLogsFolderLabel.textContent = 'Pick a folder once to auto-save every match to disk';
          this.elBtnLogsLinkFolder.classList.remove('hidden');
          this.elBtnLogsLinkFolder.textContent = 'LINK LOG FOLDER';
          this.elBtnLogsLinkFolder.className = 'btn-primary logs-act-btn';
          if (this.elBtnLogsSyncFolder) this.elBtnLogsSyncFolder.classList.add('hidden');
          if (this.elBtnLogsUnlinkFolder) this.elBtnLogsUnlinkFolder.classList.add('hidden');
        }
      }

      if (this.elEndTelemetryTitle) {
        if (folder.state === 'granted' && folder.dirName) {
          this.elEndTelemetryTitle.textContent = `AUTO-SAVED → ${folder.dirName}/`;
        } else {
          this.elEndTelemetryTitle.textContent = 'MATCH LOGGED LOCALLY';
        }
      }
      if (this.elBtnEndFolderAction) {
        if (folder.supported && folder.state === 'prompt') {
          this.elBtnEndFolderAction.classList.remove('hidden');
          this.elBtnEndFolderAction.textContent = `RECONNECT "${folder.dirName}"`;
        } else if (folder.supported && folder.state === 'unlinked') {
          this.elBtnEndFolderAction.classList.remove('hidden');
          this.elBtnEndFolderAction.textContent = 'LINK LOG FOLDER';
        } else {
          this.elBtnEndFolderAction.classList.add('hidden');
        }
      }
      if (this.elEndTelemetryCount) {
        this.elEndTelemetryCount.textContent = `${count} SAVED`;
      }
      if (this.elEndTelemetryBox) {
        this.elEndTelemetryBox.classList.toggle('hidden', !latest);
      }
      if (this.elEndTelemetryNote && document.activeElement !== this.elEndTelemetryNote) {
        this.elEndTelemetryNote.value = latest && latest.note ? latest.note : '';
      }

      if (!this.elLogsPopList) return;
      this.elLogsPopList.textContent = '';
      if (count === 0) {
        const empty = document.createElement('div');
        empty.className = 'logs-list-row';
        empty.textContent = 'No matches logged yet. Play a Skirmish or Campaign sortie — telemetry records automatically.';
        this.elLogsPopList.appendChild(empty);
        return;
      }

      const recent = logs.slice(-15).reverse();
      for (let i = 0; i < recent.length; i++) {
        const m = recent[i];
        const row = document.createElement('div');
        row.className = 'logs-list-row';

        const top = document.createElement('div');
        top.className = 'logs-row-top';

        const left = document.createElement('div');
        const badge = document.createElement('span');
        const outcome = m.outcome || 'DONE';
        badge.className =
          'logs-badge ' + (outcome === 'VICTORY' ? 'win' : outcome === 'DISENGAGED' ? 'dis' : 'loss');
        badge.textContent = outcome;
        left.appendChild(badge);

        const pInfo = m.player || {};
        const pTag = `${pInfo.shipClass || 'Ship'} (${pInfo.presetId || pInfo.factionId || '?'})`;
        const enemies = Array.isArray(m.enemies) ? m.enemies : [];
        const eTag =
          enemies.length === 1
            ? `${enemies[0].shipClass || 'Enemy'} (${enemies[0].presetId || enemies[0].factionId || '?'})`
            : `${enemies.length} hostiles`;
        const titleSpan = document.createElement('span');
        titleSpan.textContent = ` ${pTag} vs ${eTag}`;
        left.appendChild(titleSpan);

        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'btn-secondary logs-act-btn';
        copyBtn.textContent = 'COPY';
        copyBtn.addEventListener('click', () => {
          this._copyTextToClipboard(JSON.stringify(m, null, 2)).then((ok) => {
            this._setLogsStatus(ok ? `Copied ${m.id} JSON.` : 'Clipboard copy failed.');
          });
        });

        top.appendChild(left);
        top.appendChild(copyBtn);
        row.appendChild(top);

        const meta = document.createElement('div');
        const dist = m.pacing && m.pacing.avgCombatDistM ? `${m.pacing.avgCombatDistM}m avg` : '—';
        const hull = pInfo.endHullPct !== undefined ? `${pInfo.endHullPct}% hull` : '';
        const mode = m.mode === 'campaign' ? 'CAMP' : 'SKIRM';
        meta.textContent = `${mode} · ${m.durationSec || 0}s · ${dist} · ${hull}`;
        row.appendChild(meta);

        if (m.note) {
          const noteEl = document.createElement('div');
          noteEl.className = 'logs-row-note';
          noteEl.textContent = `"${m.note}"`;
          row.appendChild(noteEl);
        }

        this.elLogsPopList.appendChild(row);
      }
    }

    setActiveTab(tabId) {
      const requestedSubsystems = tabId === 'subsystems';
      const valid =
        tabId === 'campaign' || tabId === 'weapons' || requestedSubsystems ? (requestedSubsystems ? 'weapons' : tabId) : 'mission';
      const prevTab = this.activeTab;
      this.activeTab = valid;
      this.setGuideOpen(false);
      this.setLogsOpen(false);

      if (this.elCommandTabs) {
        const tabs = this.elCommandTabs.querySelectorAll('.cmd-tab');
        tabs.forEach((btn) => {
          const isSel = btn.dataset.tab === valid;
          btn.classList.toggle('selected', isSel);
          btn.setAttribute('aria-selected', isSel ? 'true' : 'false');
        });
      }

      Object.keys(this.elTabPanels).forEach((key) => {
        const panel = this.elTabPanels[key];
        if (panel) panel.classList.toggle('hidden', key !== valid);
      });

      if (valid === 'campaign') {
        this._lastScreenWasCampaign = true;
        if (this.callbacks && typeof this.callbacks.onSwitchAppMode === 'function') {
          this.callbacks.onSwitchAppMode('campaign');
        }
        this.syncCampaignUI();
      } else if (valid === 'mission' && prevTab === 'campaign') {
        this._lastScreenWasCampaign = false;
        if (this.callbacks && typeof this.callbacks.onSwitchAppMode === 'function') {
          this.callbacks.onSwitchAppMode('skirmish');
        }
      }

      if (valid === 'weapons') {
        if (requestedSubsystems) {
          this.setRefitMode('preset');
        } else {
          this.setRefitMode(this.refitMode || 'preset');
        }
        const btnBack = document.getElementById('btn-refit-back');
        if (btnBack) {
          btnBack.textContent = this._lastScreenWasCampaign
            ? '← DONE · BACK TO READY ROOM'
            : '← DONE · BACK TO SKIRMISH';
        }
      }

      this._renderWeaponsReactorLoad();
      this.redrawAllBlueprints();
    }

    /** Compute live LMB / RMB / AUTO weapon energy draw vs ship effective reactor regen */
    computeReactorBudget(hullIdOverride) {
      const hullId = hullIdOverride || this._getActivePlayerHullId();
      const eff = HB.Data.buildEffectiveShipDef
        ? HB.Data.buildEffectiveShipDef(hullId, this.selectedSubsystems)
        : HB.Data.getShipDef(hullId);
      const regen = eff.energyRegenPerSec || eff.energyRegenRate || 17;
      const isWarship = this._isWarshipHull(hullId);

      let lmbDraw = 0;
      let rmbDraw = 0;
      let autoDraw = 0;

      if (!isWarship) {
        lmbDraw = computeWeaponMetrics(HB.Data.getWeapon(this.selectedPrimary)).energyPerSec;
        rmbDraw = computeWeaponMetrics(HB.Data.getWeapon(this.selectedSecondary)).energyPerSec;
      } else {
        const mounts = eff.mounts || [];
        const mountsMap = this._getActiveWarshipMountsMap(hullId);
        for (let i = 0; i < mounts.length; i++) {
          const m = mounts[i];
          const cfg = mountsMap[m.id] || { weaponId: m.defaultWeapon, group: m.defaultGroup };
          const draw = computeWeaponMetrics(HB.Data.getWeapon(cfg.weaponId)).energyPerSec;
          if (cfg.group === 'secondary') rmbDraw += draw;
          else if (cfg.group === 'auto') autoDraw += draw;
          else lmbDraw += draw;
        }
      }

      const peakSingleTrigger = Math.max(lmbDraw, rmbDraw);
      const evalDraw = peakSingleTrigger > 0 ? peakSingleTrigger : autoDraw;
      const ratio = evalDraw / Math.max(regen, 1);

      let status = 'SUSTAINABLE';
      let statusClass = 'status-ok';
      if (ratio > 2.1) {
        status = 'OVERDRAW';
        statusClass = 'status-over';
      } else if (ratio > 1.15) {
        status = 'HEAVY DRAW';
        statusClass = 'status-warn';
      }

      return {
        hullId,
        isWarship,
        regen,
        lmbDraw,
        rmbDraw,
        autoDraw,
        peakSingleTrigger,
        evalDraw,
        ratio,
        status,
        statusClass
      };
    }

    _renderWeaponsReactorLoad() {
      if (!this.elWeaponsReactorLoad) return;
      const hullId = this._getActivePlayerHullId();
      const isWarship = this._isWarshipHull(hullId);
      if (!isWarship) {
        const pw = HB.Data.getWeapon(this.selectedPrimary);
        const sw = HB.Data.getWeapon(this.selectedSecondary);
        this.elWeaponsReactorLoad.innerHTML = `
          <div class="rl-head role-summary-head">
            <div class="rl-metrics">
              <span class="rl-label">HARDPOINTS</span>
              <span class="rl-metric rl-lmb">LMB <strong>${pw ? pw.shortName : 'NONE'}</strong></span>
              <span class="rl-metric rl-rmb">RMB <strong>${sw ? sw.shortName : 'NONE'}</strong></span>
            </div>
            <span class="rl-status status-ok">FAMILY TRAITS ACTIVE</span>
          </div>
        `;
        return;
      }

      const shipDef = HB.Data.getShipDef(hullId);
      const mounts = (shipDef && shipDef.mounts) || [];
      const mountsMap = this._getActiveWarshipMountsMap(hullId);
      const counts = { primary: 0, secondary: 0, secondary_bank: 0, steady: 0, auto: 0 };
      for (let i = 0; i < mounts.length; i++) {
        const m = mounts[i];
        const cfg = mountsMap[m.id] || { weaponId: m.defaultWeapon, group: m.defaultGroup };
        const g = counts[cfg.group] !== undefined ? cfg.group : 'primary';
        counts[g]++;
      }

      if (shipDef && shipDef.usesSecondaryCapacitor) {
        this.elWeaponsReactorLoad.innerHTML = `
          <div class="rl-head role-summary-head">
            <div class="rl-metrics">
              <span class="rl-label">ROLES</span>
              <span class="rl-metric rl-lmb">LMB <strong>${counts.primary}</strong></span>
              <span class="rl-metric rl-rmb">RMB <strong>${counts.secondary}</strong></span>
              <span class="rl-metric rl-secbank">MMB BANK <strong>${counts.secondary_bank}</strong></span>
            </div>
          </div>
        `;
      } else {
        this.elWeaponsReactorLoad.innerHTML = `
          <div class="rl-head role-summary-head">
            <div class="rl-metrics">
              <span class="rl-label">ROLES</span>
              <span class="rl-metric rl-lmb">LMB <strong>${counts.primary}</strong></span>
              <span class="rl-metric rl-rmb">RMB <strong>${counts.secondary}</strong></span>
              <span class="rl-metric rl-steady">STEADY <strong>${counts.steady}</strong></span>
              <span class="rl-metric rl-auto">PD <strong>${counts.auto}</strong></span>
            </div>
          </div>
        `;
      }
    }

    _renderWeaponDetailFooter(container, weaponId, shipDef) {
      if (!container || !weaponId) return;
      const w = HB.Data.getWeapon(weaponId);
      if (!w) return;
      const activeShipDef =
        shipDef || (HB.Data.getShipDef ? HB.Data.getShipDef(this._getActivePlayerHullId()) : null);
      const m = computeWeaponMetrics(w, activeShipDef);
      const lawClass = `law-fam-${w.weaponFamily || 'ordnance'}`;
      const stat1Key = m.isUtility ? 'EFFECT' : 'DMG';
      const stat2Key = m.isUtility ? 'ROLE' : 'DPS';
      const rangeKey = w.isCloak ? 'REVEAL' : 'RANGE';

      container.innerHTML = `
        <div class="detail-top-row">
          <div class="detail-title-group">
            <span class="weapon-swatch" style="background:${w.color}"></span>
            <span>${w.name}</span>
            <span class="detail-law-tag ${lawClass}">${m.multBadge}</span>
          </div>
          <div class="detail-stat-pills">
            <span class="wstat-pill"><span class="wstat-k">${stat1Key}</span><strong>${m.dmgText}</strong></span>
            <span class="wstat-pill"><span class="wstat-k">${stat2Key}</span><strong>${m.dpsText}</strong></span>
            <span class="wstat-pill"><span class="wstat-k">${rangeKey}</span><strong>${m.rangeText}</strong></span>
            <span class="wstat-pill"><span class="wstat-k">CYCLE</span><strong>${m.cycleText}</strong></span>
          </div>
        </div>
        <div class="detail-desc-line">${w.summary}</div>
      `;
    }

    _renderEquippedSlot(el, weaponId) {
      if (!el) return;
      const w = HB.Data.getWeapon(weaponId);
      const displayName = w.name.replace(/^MK-I+\s+/i, '');
      el.innerHTML = `
        <div class="equipped-head">
          <span class="equipped-head-left">
            <span class="weapon-swatch" style="background:${w.color}"></span>
            <span>${displayName}</span>
            ${this._getDamagePillHtml(w, true)}
          </span>
          <span class="picker-opt-stats">${this._formatPickerStats(w)}</span>
        </div>
      `;
    }

    _syncWeaponSelectionUI() {
      const ids = Object.keys(this.weaponCardMap);
      for (let i = 0; i < ids.length; i++) {
        const id = ids[i];
        const entry = this.weaponCardMap[id];
        const isP = id === this.selectedPrimary;
        const isS = id === this.selectedSecondary;

        entry.btn.classList.toggle('selected-primary', isP && !isS);
        entry.btn.classList.toggle('selected-secondary', isS && !isP);
        entry.btn.classList.toggle('selected-both', isP && isS);

        let badges = '';
        if (isP) badges += '<span class="trigger-pill pill-lmb">LMB</span>';
        if (isS) badges += '<span class="trigger-pill pill-rmb">RMB</span>';
        entry.badgesEl.innerHTML = badges;
      }

      this._renderEquippedSlot(this.elEquippedPrimaryInfo, this.selectedPrimary);
      this._renderEquippedSlot(this.elEquippedSecondaryInfo, this.selectedSecondary);
      this._renderWeaponDetailFooter(
        this.elFighterWeaponDetail,
        this.inspectedFighterWeaponId || this.selectedPrimary
      );
      this._renderWeaponsReactorLoad();
      this.redrawFighterBlueprint();
      this._renderMissionReadiness();
    }

    _renderMissionReadiness() {
      const hullId = this._getActivePlayerHullId();
      const isWarship = this._isWarshipHull(hullId);
      const isCruiser = hullId === 'cruiser_mk1';
      const isDestroyer = hullId === 'destroyer_mk1';
      const isFrigate = hullId === 'frigate_mk1';
      const fid = this.playerFaction || 'treaty';
      const pFac = HB.Factions ? HB.Factions.getFaction(fid) : null;
      const eff = HB.Data.buildEffectiveShipDef
        ? HB.Data.buildEffectiveShipDef(hullId, this.selectedSubsystems, fid)
        : HB.Data.getShipDef(hullId);

      const isBomber = hullId === 'bomber_mk1';
      const clsWord = isCruiser
        ? 'CRUISER'
        : isDestroyer
          ? 'DESTROYER'
          : isFrigate
            ? 'FRIGATE'
            : isBomber
              ? 'BOMBER'
              : isWarship
                ? 'CORVETTE'
                : 'FIGHTER';
      if (this.elTopbarHullTag) {
        if (pFac) {
          const hName = (pFac.shipNames && pFac.shipNames[hullId]) || eff.name;
          this.elTopbarHullTag.textContent = `${pFac.shortName} · ${hName.toUpperCase()} ${clsWord}`;
        } else {
          this.elTopbarHullTag.textContent = this._getHullTagText(hullId);
        }
      }

      if (this.elMissionHullTitle) {
        this.elMissionHullTitle.textContent = `${eff.name.toUpperCase()} · ${clsWord}`;
      }

      if (this.elMissionHullVitals) {
        if (eff.quadShields && eff.hasShield !== false) {
          this.elMissionHullVitals.textContent = `${eff.maxHull} HULL · 4Q SHD ${eff.quadShields.front}/${eff.quadShields.left}/${eff.quadShields.rear}`;
        } else {
          this.elMissionHullVitals.textContent = `${eff.maxHull} HULL · AFTERBURNER`;
        }
      }

      if (this.elMissionPresetRow) {
        this.elMissionPresetRow.classList.toggle('hidden', !isWarship);
      }

      if (this.elMissionWeaponsSummary) {
        if (!isWarship) {
          const pw = HB.Data.getWeapon(this.selectedPrimary);
          const sw = HB.Data.getWeapon(this.selectedSecondary);
          this.elMissionWeaponsSummary.innerHTML = `
            <span class="fit-chip chip-lmb"><strong>LMB</strong> ${pw.shortName}</span>
            <span class="fit-chip chip-rmb"><strong>RMB</strong> ${sw.shortName}</span>
          `;
        } else {
          const shipDef = HB.Data.getShipDef(hullId);
          const mounts = shipDef.mounts || [];
          const mountsMap = this._getActiveWarshipMountsMap(hullId);
          const byGrp = { primary: [], secondary: [], secondary_bank: [], steady: [], auto: [] };
          for (let i = 0; i < mounts.length; i++) {
            const m = mounts[i];
            const cfg = mountsMap[m.id] || { weaponId: m.defaultWeapon, group: m.defaultGroup };
            const w = HB.Data.getWeapon(cfg.weaponId);
            const g = byGrp[cfg.group] ? cfg.group : 'primary';
            byGrp[g].push(w.shortName);
          }
          const fmtGrp = (arr) => {
            if (!arr.length) return 'NONE';
            const counts = {};
            const order = [];
            arr.forEach((n) => {
              if (!counts[n]) {
                counts[n] = 0;
                order.push(n);
              }
              counts[n]++;
            });
            return order.map((n) => (counts[n] > 1 ? `${counts[n]}x ${n}` : n)).join(' + ');
          };
          if (shipDef && shipDef.usesSecondaryCapacitor) {
            const secName = byGrp.secondary_bank.length ? byGrp.secondary_bank[0] : 'NONE';
            this.elMissionWeaponsSummary.innerHTML = `
              <span class="fit-chip chip-lmb"><strong>LMB</strong> ${fmtGrp(byGrp.primary)}</span>
              <span class="fit-chip chip-rmb"><strong>RMB</strong> ${fmtGrp(byGrp.secondary)}</span>
              <span class="fit-chip chip-secbank"><strong>MMB</strong> ${secName}</span>
            `;
          } else {
            const steadyChip = byGrp.steady.length
              ? `<span class="fit-chip chip-steady"><strong>STEADY</strong> ${fmtGrp(byGrp.steady)}</span>`
              : '';
            this.elMissionWeaponsSummary.innerHTML = `
              <span class="fit-chip chip-lmb"><strong>LMB</strong> ${fmtGrp(byGrp.primary)}</span>
              <span class="fit-chip chip-rmb"><strong>RMB</strong> ${fmtGrp(byGrp.secondary)}</span>
              ${steadyChip}
              <span class="fit-chip chip-auto"><strong>PD</strong> ${fmtGrp(byGrp.auto)}</span>
            `;
          }
        }
      }

      if (this.elMissionSubBadges && HB.Data.SUBSYSTEM_ORDER && HB.Data.SUBSYSTEMS) {
        const baseShip = HB.Data.getShipDef(this._getActivePlayerHullId());
        const isShieldFree = Boolean(baseShip && baseShip.hasShield === false);
        const hasTurrets =
          HB.Data.shipHasTurrets && baseShip ? HB.Data.shipHasTurrets(baseShip) : true;
        const usesSecCap = Boolean(baseShip && baseShip.usesSecondaryCapacitor);
        this.elMissionSubBadges.innerHTML = HB.Data.SUBSYSTEM_ORDER.filter(
          (slotId) =>
            !(isShieldFree && slotId === 'shield') &&
            !(slotId === 'targeting' && (!hasTurrets || usesSecCap))
        )
          .map((slotId) => {
            const slotDef = HB.Data.SUBSYSTEMS[slotId];
            const chosenId = this.selectedSubsystems[slotId];
            const opt = HB.Data.getSubsystemOption(slotId, chosenId);
            const isMod = chosenId !== slotDef.defaultId;
            return `<span class="sub-badge-pill ${isMod ? 'is-mod' : ''}" title="${slotDef.label}: ${opt.name}">${opt.shortName}</span>`;
          })
          .join('');
      }

      if (this.elConvoyObjectiveLine) {
        const isOrbital = this.convoyArena === 'planet';
        this.elConvoyObjectiveLine.textContent =
          this.convoySide === 'raid'
            ? isOrbital
              ? '3 Freighters on Aurelia-IV orbital slingshot · +1 Pt / Kill · Intercept before Orbital Starbase'
              : '3 Freighters · +1 Point per Freighter Destroyed · Intercept before Starbase docking'
            : isOrbital
              ? '3 Freighters on Aurelia-IV orbital slingshot · Defend through gravity well to Orbital Starbase'
              : '3 Freighters · +1 Point per Freighter Destroyed · Escort safely to the Starbase';
      }

      this.redrawMissionPreview();
    }

    _ensureStatBarsDom() {
      if (!this.elSubsystemsStatBars || this.statBarRefs) return;
      const defs = [
        { key: 'hull', label: 'HULL' },
        { key: 'shields', label: '4-QUAD SHIELDS' },
        { key: 'recharge', label: 'SHIELD RECHARGE' },
        { key: 'speed', label: 'SPEED / BOOST' },
        { key: 'turn', label: 'TURN RATE' }
      ];
      this.elSubsystemsStatBars.innerHTML = '';
      this.statBarRefs = {};

      defs.forEach((d) => {
        const row = document.createElement('div');
        row.className = 'stat-bar-row';
        row.innerHTML = `
          <div class="stat-bar-head">
            <span class="stat-bar-label">${d.label}</span>
            <span class="stat-bar-value-group">
              <span class="stat-bar-value">0</span>
              <span class="stat-bar-delta"></span>
            </span>
          </div>
          <div class="stat-bar-track">
            <div class="stat-bar-fill" style="width:50%"></div>
            <div class="stat-bar-ref-tick" style="left:50%"></div>
          </div>
        `;
        this.elSubsystemsStatBars.appendChild(row);
        this.statBarRefs[d.key] = {
          rowEl: row,
          labelEl: row.querySelector('.stat-bar-label'),
          valEl: row.querySelector('.stat-bar-value'),
          deltaEl: row.querySelector('.stat-bar-delta'),
          fillEl: row.querySelector('.stat-bar-fill'),
          tickEl: row.querySelector('.stat-bar-ref-tick')
        };
      });
    }

    _renderSubsystemsStatBars() {
      if (!this.elSubsystemsStatBars || !HB.Data.buildEffectiveShipDef) return;
      this._ensureStatBarsDom();

      const hullId = this._getActivePlayerHullId();
      const base = HB.Data.getShipDef(hullId);
      const fid = this.playerFaction || 'treaty';
      const fac = HB.Factions ? HB.Factions.getFaction(fid) : null;
      const facBase = HB.Data.buildEffectiveShipDef(
        hullId,
        HB.Data.DEFAULT_SUBSYSTEMS || { shield: 'standard', engine: 'balanced', armor: 'standard', targeting: 'standard' },
        fid
      );
      const eff = HB.Data.buildEffectiveShipDef(hullId, this.selectedSubsystems, fid);

      if (this.elSubsystemsHullHeading) {
        const fHullName = (fac && fac.shipNames && fac.shipNames[hullId]) || base.name;
        const fTag = fac ? `${fac.shortName} · ` : '';
        this.elSubsystemsHullHeading.textContent = `${fTag}${fHullName.toUpperCase()} SCHEMATIC`;
      }
      if (this.elSubsystemsFitTag && HB.Data.formatSubsystemSummary) {
        const fitSummary = HB.Data.formatSubsystemSummary(this.selectedSubsystems, base, fid);
        this.elSubsystemsFitTag.textContent =
          fitSummary === 'STANDARD FIT' && fac && fac.shortName
            ? `${fac.shortName} SPEC`
            : fitSummary;
      }

      const refTurn = Math.round(facBase.maxTurnRate * HB.Math.RAD_TO_DEG);
      const effTurn = Math.round(eff.maxTurnRate * HB.Math.RAD_TO_DEG);

      const updateBar = (key, curVal, refVal, maxScale, textVal, customDelta) => {
        const ref = this.statBarRefs[key];
        if (!ref) return;
        const diff = curVal - refVal;
        const isBoost = diff > 0.05;
        const isRed = diff < -0.05;

        const pct = HB.Math.clamp((curVal / Math.max(maxScale, 1)) * 100, 6, 100);
        const refPct = HB.Math.clamp((refVal / Math.max(maxScale, 1)) * 100, 6, 100);

        ref.valEl.textContent = textVal;
        ref.valEl.className = `stat-bar-value${isBoost ? ' is-boosted' : isRed ? ' is-reduced' : ''}`;

        if (customDelta !== undefined) {
          ref.deltaEl.textContent = customDelta;
        } else if (isBoost || isRed) {
          const pctDelta = Math.round(((curVal - refVal) / Math.max(refVal, 0.001)) * 100);
          ref.deltaEl.textContent = `${pctDelta > 0 ? '+' : ''}${pctDelta}%`;
        } else {
          ref.deltaEl.textContent = '';
        }
        ref.deltaEl.className = `stat-bar-delta${isBoost ? ' is-boosted' : isRed ? ' is-reduced' : ''}`;

        ref.fillEl.style.width = `${pct.toFixed(1)}%`;
        ref.fillEl.className = `stat-bar-fill${isBoost ? ' is-boosted' : isRed ? ' is-reduced' : ''}`;
        ref.tickEl.style.left = `${refPct.toFixed(1)}%`;
      };

      updateBar('hull', eff.maxHull, facBase.maxHull, base.maxHull * 1.48, `${eff.maxHull} HP`);

      const isShieldFree = base.hasShield === false || !eff.quadShields;
      const shdRef = this.statBarRefs.shields;
      const recRef = this.statBarRefs.recharge;
      if (shdRef && shdRef.rowEl) shdRef.rowEl.classList.toggle('hidden', isShieldFree);
      if (recRef && recRef.rowEl) recRef.rowEl.classList.toggle('hidden', isShieldFree);

      if (!isShieldFree && eff.quadShields && facBase.quadShields && base.quadShields) {
        const bQ = base.quadShields;
        const fQ = facBase.quadShields;
        const eQ = eff.quadShields;
        const baseTot = (bQ.front || 0) + (bQ.left || 0) + (bQ.right || 0) + (bQ.rear || 0);
        const refTot = (fQ.front || 0) + (fQ.left || 0) + (fQ.right || 0) + (fQ.rear || 0);
        const effTot = (eQ.front || 0) + (eQ.left || 0) + (eQ.right || 0) + (eQ.rear || 0);
        updateBar(
          'shields',
          effTot,
          refTot,
          baseTot * 1.42,
          `F ${eQ.front} · S ${eQ.left} · A ${eQ.rear}`
        );
        const baseReg = bQ.rechargePoolPerSec || 28;
        const refReg = fQ.rechargePoolPerSec || 28;
        const effReg = eQ.rechargePoolPerSec || 28;
        const downSec = (eQ.downDuration || 5.0).toFixed(1);
        updateBar(
          'recharge',
          effReg,
          refReg,
          baseReg * 1.48,
          `${this._formatRegenRate(effReg)}/s · ${downSec}s DOWN`
        );
      }

      updateBar(
        'speed',
        eff.maxBoostSpeed,
        facBase.maxBoostSpeed,
        base.maxBoostSpeed * 1.40,
        `${Math.round(eff.maxCruiseSpeed)} / ${Math.round(eff.maxBoostSpeed)} m/s`
      );
      const baseTurnScale = Math.round(base.maxTurnRate * HB.Math.RAD_TO_DEG) * 1.38;
      updateBar('turn', effTurn, refTurn, baseTurnScale, `${effTurn}°/s`);
    }

    _syncSubsystemGroupUI(slotId) {
      const ref = this.subsystemGroupRefs[slotId];
      if (!ref || !HB.Data.SUBSYSTEMS) return;
      const baseShip = HB.Data.getShipDef(this._getActivePlayerHullId());
      const hideShieldSlot = slotId === 'shield' && baseShip && baseShip.hasShield === false;
      const hideTargetingSlot =
        slotId === 'targeting' &&
        baseShip &&
        (baseShip.usesSecondaryCapacitor ||
          (HB.Data.shipHasTurrets && !HB.Data.shipHasTurrets(baseShip)));
      const hideSlot = Boolean(hideShieldSlot || hideTargetingSlot);
      if (ref.groupCard) {
        ref.groupCard.classList.toggle('hidden', hideSlot);
      }
      if (hideSlot) return;

      const slotDef = HB.Data.SUBSYSTEMS[slotId];
      const fid = this.playerFaction || 'treaty';
      const activeHullId = this._getActivePlayerHullId();
      const facBaseShip = HB.Data.buildEffectiveShipDef
        ? HB.Data.buildEffectiveShipDef(activeHullId, HB.Data.DEFAULT_SUBSYSTEMS, fid)
        : baseShip;
      const selectedId = this.selectedSubsystems[slotId];
      const activeOpt = HB.Data.getSubsystemOption(slotId, selectedId);

      if (ref.labelEl && slotDef) {
        ref.labelEl.textContent = slotDef.label;
      }
      if (ref.optGrid && slotDef) {
        ref.optGrid.setAttribute('aria-label', slotDef.label);
      }
      if (ref.activeTagEl && activeOpt) {
        ref.activeTagEl.textContent = activeOpt.name.toUpperCase();
      }

      let visibleCount = 0;
      ref.cards.forEach((entry) => {
        const optDef = HB.Data.getSubsystemOption(slotId, entry.optionId);
        const allowed =
          !HB.Factions || typeof HB.Factions.isSubsystemAllowedForFaction !== 'function'
            ? !optDef || !optDef.factionId
            : HB.Factions.isSubsystemAllowedForFaction(fid, slotId, entry.optionId);
        entry.btn.classList.toggle('hidden', !allowed);
        if (!allowed) return;
        visibleCount++;

        const isSel = entry.optionId === selectedId;
        entry.btn.classList.toggle('selected', isSel);
        const formatted = HB.Data.formatSubsystemOptionForShip
          ? HB.Data.formatSubsystemOptionForShip(slotId, entry.optionId, facBaseShip)
          : optDef;
        if (formatted) {
          const isTradeoff = entry.optionId !== slotDef.defaultId;
          if (entry.nameEl && optDef && optDef.name) {
            if (optDef.factionBadge) {
              entry.nameEl.innerHTML = `${optDef.name}<span class="sub-faction-pill fac-${optDef.factionId}">${optDef.factionBadge}</span>`;
            } else {
              entry.nameEl.textContent = optDef.name;
            }
          }
          entry.proEl.textContent = formatted.proText;
          entry.conEl.textContent = formatted.conText;
          entry.conEl.classList.toggle('is-tradeoff', isTradeoff);
          entry.btn.title = `${slotDef.label}: ${optDef ? optDef.name : ''} — ${formatted.summary}`;
        }
      });
      if (ref.optGrid) {
        ref.optGrid.classList.toggle('cols-4', visibleCount === 4);
        ref.optGrid.classList.toggle('cols-5', visibleCount >= 5);
      }
    }

    _syncAllSubsystemsUI() {
      if (!HB.Data.SUBSYSTEM_ORDER) return;
      HB.Data.SUBSYSTEM_ORDER.forEach((slotId) => this._syncSubsystemGroupUI(slotId));
      const anyVisibleSubsys = HB.Data.SUBSYSTEM_ORDER.some((slotId) => {
        const ref = this.subsystemGroupRefs && this.subsystemGroupRefs[slotId];
        return Boolean(ref && ref.groupCard && !ref.groupCard.classList.contains('hidden'));
      });
      const subsysCol =
        this.elPickerSubsystems && typeof this.elPickerSubsystems.closest === 'function'
          ? this.elPickerSubsystems.closest('.compact-subsys-col')
          : null;
      if (subsysCol) subsysCol.classList.toggle('hidden', !anyVisibleSubsys);
      const bPreset = document.getElementById('btn-refit-mode-preset');
      if (bPreset) {
        bPreset.textContent = anyVisibleSubsys ? 'PRESETS & FIRE CONTROL' : 'LOADOUT PRESETS';
      }
      this._renderSubsystemsStatBars();
      this.redrawSubsystemsSchematic();
      this._renderMissionReadiness();
    }

    _getWarshipPresetsMap(hullId) {
      if (hullId === 'cruiser_mk1') return HB.Data.CRUISER_PRESETS;
      if (hullId === 'destroyer_mk1') return HB.Data.DESTROYER_PRESETS;
      if (hullId === 'frigate_mk1') return HB.Data.FRIGATE_PRESETS;
      if (hullId === 'bomber_mk1') return HB.Data.BOMBER_PRESETS;
      return HB.Data.CORVETTE_PRESETS;
    }

    _getWarshipPresetId(hullId) {
      if (hullId === 'cruiser_mk1') return this.cruiserPreset;
      if (hullId === 'destroyer_mk1') return this.destroyerPreset;
      if (hullId === 'frigate_mk1') return this.frigatePreset;
      if (hullId === 'bomber_mk1') return this.bomberPreset;
      return this.corvettePreset;
    }

    _cloneWarshipPresetMounts(hullId, presetId) {
      if (hullId === 'cruiser_mk1') return HB.Data.cloneCruiserPresetMounts(presetId);
      if (hullId === 'destroyer_mk1') return HB.Data.cloneDestroyerPresetMounts(presetId);
      if (hullId === 'frigate_mk1') return HB.Data.cloneFrigatePresetMounts(presetId);
      if (hullId === 'bomber_mk1') return HB.Data.cloneBomberPresetMounts(presetId);
      return HB.Data.cloneCorvettePresetMounts(presetId);
    }

    _setWarshipPresetState(hullId, presetId, mounts) {
      if (hullId === 'cruiser_mk1') {
        this.cruiserPreset = presetId;
        if (mounts) this.cruiserMounts = mounts;
      } else if (hullId === 'destroyer_mk1') {
        this.destroyerPreset = presetId;
        if (mounts) this.destroyerMounts = mounts;
      } else if (hullId === 'frigate_mk1') {
        this.frigatePreset = presetId;
        if (mounts) this.frigateMounts = mounts;
      } else if (hullId === 'bomber_mk1') {
        this.bomberPreset = presetId;
        if (mounts) this.bomberMounts = mounts;
      } else {
        this.corvettePreset = presetId;
        if (mounts) this.corvetteMounts = mounts;
      }
    }

    _emitWarshipMountsUpdate(hullId, mounts, presetId) {
      const cb =
        hullId === 'cruiser_mk1'
          ? this.callbacks.onUpdateCruiserMounts
          : hullId === 'destroyer_mk1'
            ? this.callbacks.onUpdateDestroyerMounts
            : hullId === 'frigate_mk1'
              ? this.callbacks.onUpdateFrigateMounts
              : hullId === 'bomber_mk1'
                ? this.callbacks.onUpdateBomberMounts
                : this.callbacks.onUpdateCorvetteMounts;
      if (cb) cb(mounts, presetId);
    }

    /** Populate the Warship Preset <select> dropdowns on Tab 1 and Tab 2 */
    _renderWarshipPresetSelects(hullId) {
      const presetsMap = this._getWarshipPresetsMap(hullId);
      const activePresetId = this._getWarshipPresetId(hullId);
      const presetIds = presetsMap ? Object.keys(presetsMap) : [];

      const populate = (selectEl) => {
        if (!selectEl) return;
        selectEl.innerHTML = '';
        presetIds.forEach((pId) => {
          const opt = document.createElement('option');
          opt.value = pId;
          opt.textContent = presetsMap[pId].label;
          selectEl.appendChild(opt);
        });
        if (activePresetId === 'custom') {
          const cOpt = document.createElement('option');
          cOpt.value = 'custom';
          cOpt.textContent = 'CUSTOM REFIT';
          selectEl.appendChild(cOpt);
        }
        selectEl.value = activePresetId || presetIds[0] || '';
      };

      populate(this.elCorvettePresetSelect);
      populate(this.elMissionPresetSelect);
    }

    _applyWarshipPreset(presetId) {
      const hullId = this._getActivePlayerHullId();
      if (!this._isWarshipHull(hullId) || presetId === 'custom') return;
      const presetsMap = this._getWarshipPresetsMap(hullId);
      const preset = presetsMap && presetsMap[presetId];
      if (!preset) return;

      this._setWarshipPresetState(hullId, presetId, this._cloneWarshipPresetMounts(hullId, presetId));

      if (preset.subsystems) {
        this.selectedSubsystems = HB.Data.normalizeSubsystems(preset.subsystems);
        this._syncAllSubsystemsUI();
        if (this.callbacks.onPickSubsystem) {
          this.callbacks.onPickSubsystem('preset', presetId, Object.assign({}, this.selectedSubsystems));
        }
      }

      this._renderWarshipPresetSelects(hullId);
      this._renderMountInspector();
      this.redrawAllBlueprints();
      this._renderMissionReadiness();

      this._emitWarshipMountsUpdate(hullId, this._cloneWarshipPresetMounts(hullId, presetId), presetId);
    }

    syncForceConfig(forceCfg) {
      if (!forceCfg) return;
      if (forceCfg.playerShipClass) {
        this.playerShipClass = this._normalizeShipClass(forceCfg.playerShipClass);
      }
      if (forceCfg.allyFleet && typeof forceCfg.allyFleet === 'object') {
        this.allyFleet = normalizeFleetMap(forceCfg.allyFleet, ALLY_FLEET_MAX, false);
      } else if (forceCfg.allyWingmenCount !== undefined) {
        this.allyFleet = normalizeFleetMap(
          { fighter_mk1: forceCfg.allyWingmenCount, corvette_mk1: 0, frigate_mk1: 0 },
          ALLY_FLEET_MAX,
          false
        );
      }
      if (forceCfg.enemyFleet && typeof forceCfg.enemyFleet === 'object') {
        this.enemyFleet = normalizeFleetMap(forceCfg.enemyFleet, ENEMY_FLEET_MAX, true, 'corvette_mk1');
      } else if (forceCfg.enemyShipClass || forceCfg.enemyCount !== undefined) {
        const cls = this._normalizeShipClass(
          forceCfg.enemyShipClass || getPrimaryEnemyClass(this.enemyFleet)
        );
        const cnt = forceCfg.enemyCount !== undefined ? forceCfg.enemyCount : sumFleetMap(this.enemyFleet) || 1;
        const map = { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 0 };
        map[cls] = cnt;
        this.enemyFleet = normalizeFleetMap(map, ENEMY_FLEET_MAX, true, cls);
      }
      this.matchupMode = this._resolveMatchingPresetId(false) || 'custom';
      this._syncMatchupModeUI();
    }

    _notifyForceChanged() {
      this.playerShipClass = this._normalizeShipClass(this.playerShipClass);
      this.allyFleet = normalizeFleetMap(this.allyFleet, ALLY_FLEET_MAX, false);
      this.enemyFleet = normalizeFleetMap(this.enemyFleet, ENEMY_FLEET_MAX, true, 'corvette_mk1');
      this.matchupMode = this._resolveMatchingPresetId(false) || 'custom';

      this._syncMatchupModeUI();

      if (this.callbacks.onUpdateForceConfig) {
        this.callbacks.onUpdateForceConfig({
          playerShipClass: this.playerShipClass,
          allyFleet: Object.assign({}, this.allyFleet),
          enemyFleet: Object.assign({}, this.enemyFleet),
          matchupMode: this.matchupMode
        });
      } else if (this.callbacks.onPickMatchup && this.matchupMode !== 'custom') {
        this.callbacks.onPickMatchup(this.matchupMode);
      }
    }

    _syncForceBuilderUI() {
      this.allyFleet = normalizeFleetMap(this.allyFleet, ALLY_FLEET_MAX, false);
      this.enemyFleet = normalizeFleetMap(this.enemyFleet, ENEMY_FLEET_MAX, true, 'corvette_mk1');
      const activeQuickPreset = this._resolveMatchingPresetId(true);
      const isConvoy = this.gameMode === 'convoy';
      const activeHull = this._getActivePlayerHullId();

      if (this.elPickerQuickPresets) {
        this.elPickerQuickPresets.classList.toggle('hidden', isConvoy);
        const btns = this.elPickerQuickPresets.querySelectorAll('.preset-pill, .quick-preset-btn');
        btns.forEach((btn) => {
          btn.classList.toggle('selected', btn.dataset.preset === activeQuickPreset);
        });
      }

      if (this.elPickerPlayerHull) {
        const cards = this.elPickerPlayerHull.querySelectorAll('.flagship-pill, .ship-class-card');
        cards.forEach((card) => {
          card.classList.toggle('selected', card.dataset.hull === activeHull);
        });
      }

      if (this.elPilotingHullSub) {
        const pFac = HB.Factions && HB.Factions.getFaction ? HB.Factions.getFaction(this.playerFaction || 'treaty') : null;
        const facHullName = pFac && pFac.shipNames && pFac.shipNames[activeHull];
        const hDef = HB.Data && HB.Data.getShipDef ? HB.Data.getShipDef(activeHull) : null;
        const mCount = (hDef && hDef.mounts && hDef.mounts.length) || 2;
        const meta =
          activeHull === 'cruiser_mk1'
            ? `${facHullName || 'Sovereign'} · Capital · ${mCount} Mounts`
            : activeHull === 'destroyer_mk1'
              ? `${facHullName || 'Valkyrie'} · Hunter · ${mCount} Mounts`
              : activeHull === 'frigate_mk1'
                ? `${facHullName || 'Aegis'} · Heavy · ${mCount} Mounts`
                : activeHull === 'corvette_mk1'
                  ? `${facHullName || 'Vanguard'} · Medium · ${mCount} Mounts`
                  : activeHull === 'bomber_mk1'
                    ? `${facHullName || 'Harrier'} · Strike · ${mCount} Mounts`
                    : `${facHullName || 'Kestrel'} · Light · ${mCount} Mounts`;
        this.elPilotingHullSub.textContent = meta;
      }

      const playstyleEl = document.getElementById('piloting-playstyle-strip');
      if (playstyleEl) {
        playstyleEl.textContent =
          activeHull === 'cruiser_mk1'
            ? '4× Large Broadsides (LMB) · Capital Special (RMB) · 6× Linked Secondary/PD Bank (MMB/Space)'
            : activeHull === 'destroyer_mk1'
              ? 'Twin Spinal Prow Guns (LMB) · Tactical Bay (RMB) · 2× Linked Secondary/PD Bank (MMB/Space)'
              : activeHull === 'frigate_mk1'
                ? 'Port/Stbd Broadsides (LMB) · Tactical Bay (RMB) · 2× Linked Secondary/PD Bank (MMB/Space)'
                : activeHull === 'corvette_mk1'
                  ? 'Prow Heavy (LMB) · Tactical Bay (RMB) · 2× Linked Secondary/PD Bank (MMB/Space)'
                  : activeHull === 'bomber_mk1'
                    ? 'Heavy Strike Craft · Small Nose Gun (LMB) · Medium Strike Bay (RMB) · No Shields'
                    : 'Agile dogfighter · Anti-Fighter Gun (LMB) · Strike Ordnance (RMB) · No Shields';
      }

      const allyTotalExtra = sumFleetMap(this.allyFleet);
      const enemyTotal = sumFleetMap(this.enemyFleet);

      // Sync Allied Fleet Steppers
      if (this.elPickerAllyFleet) {
        const rows = this.elPickerAllyFleet.querySelectorAll('.fleet-stepper-row');
        rows.forEach((row) => {
          const hull = row.dataset.hull;
          const cnt = this.allyFleet[hull] || 0;
          const maxVal = ALLY_FLEET_MAX[hull] || 0;
          row.classList.toggle('is-active', cnt > 0);
          const valEl = row.querySelector('.stepper-val');
          if (valEl) valEl.textContent = String(cnt);
          const decBtn = row.querySelector('.stepper-dec');
          const incBtn = row.querySelector('.stepper-inc');
          if (decBtn) decBtn.disabled = cnt <= 0;
          if (incBtn) incBtn.disabled = cnt >= maxVal;
        });
      }

      // Sync Enemy Fleet Steppers (Guardrail: total enemy count ALWAYS >= 1)
      if (this.elPickerEnemyFleet) {
        const rows = this.elPickerEnemyFleet.querySelectorAll('.fleet-stepper-row');
        rows.forEach((row) => {
          const hull = row.dataset.hull;
          const cnt = this.enemyFleet[hull] || 0;
          const maxVal = ENEMY_FLEET_MAX[hull] || 0;
          row.classList.toggle('is-active', cnt > 0);
          const valEl = row.querySelector('.stepper-val');
          if (valEl) valEl.textContent = String(cnt);
          const decBtn = row.querySelector('.stepper-dec');
          const incBtn = row.querySelector('.stepper-inc');
          if (decBtn) decBtn.disabled = cnt <= 0 || (enemyTotal <= 1 && cnt === 1);
          if (incBtn) incBtn.disabled = cnt >= maxVal;
        });
      }

      if (this.elBtnResetAllies) {
        this.elBtnResetAllies.classList.toggle('hidden', allyTotalExtra <= 0);
      }

      const isSiege = this.gameMode === 'siege';
      const isSiegeOffense = isSiege && this.siegeSide === 'offense';
      const isSurvival = this.gameMode === 'survival';

      if (this.elYourForceCountBadge) {
        const allyTxt =
          allyTotalExtra <= 0 ? 'SOLO' : formatFleetBadgeText(this.allyFleet, true, 'SOLO');
        this.elYourForceCountBadge.textContent =
          isConvoy && this.convoySide !== 'raid'
            ? `${allyTxt} · 3 CVY`
            : isSiege && !isSiegeOffense
              ? `${allyTxt} · BASTION`
              : allyTxt;
        this.elYourForceCountBadge.title = this.elYourForceCountBadge.textContent;
      }

      if (this.elAllyFleetSummaryLine) {
        const summaryText = formatYourTotalForceSummary(this.playerShipClass, this.allyFleet);
        this.elAllyFleetSummaryLine.textContent = summaryText;
        this.elAllyFleetSummaryLine.title = summaryText;
      }

      if (this.elEnemyForceCountBadge) {
        const enemyTxt = formatFleetBadgeText(this.enemyFleet, false, '1 FIGHTER');
        const badgeText = isSurvival
          ? this.survivalMode === 'endless'
            ? 'ENDLESS WAVES'
            : '5 WAVES'
          : isConvoy && this.convoySide === 'raid'
            ? `${enemyTxt} · 3 CVY`
            : isSiege && isSiegeOffense
              ? `${enemyTxt} · BASTION`
              : enemyTxt;
        this.elEnemyForceCountBadge.textContent = badgeText;
        this.elEnemyForceCountBadge.title = badgeText;
      }
    }

    _syncEnemyPresetDropdown() {
      if (!this.elSelectEnemyPreset) return;
      const enemyKind = this._getEnemyForceKind();

      if (this.elEnemyPresetLabel) {
        this.elEnemyPresetLabel.textContent =
          enemyKind === 'cruiser'
            ? 'ENEMY CRUISER FIT'
            : enemyKind === 'destroyer'
              ? 'ENEMY DESTROYER FIT'
              : enemyKind === 'frigate'
                ? 'ENEMY FRIGATE FIT'
                : enemyKind === 'corvette'
                  ? 'ENEMY CORVETTE FIT'
                  : enemyKind === 'bomber'
                    ? 'ENEMY BOMBER FIT'
                    : 'ENEMY FIGHTER FIT';
      }

      const opts =
        enemyKind === 'cruiser'
          ? ENEMY_CRUISER_PRESET_OPTIONS
          : enemyKind === 'destroyer'
            ? ENEMY_DESTROYER_PRESET_OPTIONS
            : enemyKind === 'frigate'
              ? ENEMY_FRIGATE_PRESET_OPTIONS
              : enemyKind === 'corvette'
                ? ENEMY_CORVETTE_PRESET_OPTIONS
                : enemyKind === 'bomber'
                  ? ENEMY_BOMBER_PRESET_OPTIONS
                  : ENEMY_FIGHTER_PRESET_OPTIONS;
      const currentVal =
        enemyKind === 'cruiser'
          ? this.enemyCruiserPreset
          : enemyKind === 'destroyer'
            ? this.enemyDestroyerPreset
            : enemyKind === 'frigate'
              ? this.enemyFrigatePreset
              : enemyKind === 'corvette'
                ? this.enemyCorvettePreset
                : enemyKind === 'bomber'
                  ? this.enemyBomberPreset || 'random'
                  : this.enemyPreset;

      this.elSelectEnemyPreset.innerHTML = '';
      opts.forEach((item) => {
        const opt = document.createElement('option');
        opt.value = item.value;
        opt.textContent = item.label;
        this.elSelectEnemyPreset.appendChild(opt);
      });
      this.elSelectEnemyPreset.value = currentVal || 'random';
    }

    /** Render live top-down scaled Order-of-Battle silhouettes & Fleet Power tug-of-war meter */
    _renderFleetMatchupVisual() {
      const isConvoy = this.gameMode === 'convoy';
      const isRaid = isConvoy && this.convoySide === 'raid';
      const isSiege = this.gameMode === 'siege';
      const isSiegeOffense = isSiege && this.siegeSide === 'offense';
      const isSurvival = this.gameMode === 'survival';
      const isBrutal = this.survivalIntensity === 'brutal';
      const hullId = this._getActivePlayerHullId();
      const powerOf = (h) =>
        h === 'cruiser_mk1'
          ? 27
          : h === 'destroyer_mk1'
            ? 18
            : h === 'siege_bastion_mk1'
              ? 9
              : h === 'frigate_mk1'
                ? 9
                : h === 'corvette_mk1'
                  ? 3
                  : h === 'bomber_mk1'
                    ? 2
                    : h === 'fighter_mk1'
                      ? 1
                      : 0;

      // Build concrete visual rosters from live YOUR FLEET & ENEMY FLEET (+ Convoy Freighters / Siege Bastion / Wave 1)
      const leftShips = [{ kind: hullId, isPlayer: true }];
      const rightShips = [];

      if (isConvoy && !isRaid) {
        leftShips.push({ kind: 'freighter_mk1' }, { kind: 'freighter_mk1' }, { kind: 'freighter_mk1' });
      }
      if (isSiege && !isSiegeOffense) {
        leftShips.push({ kind: 'siege_bastion_mk1' });
      }
      for (let i = 0; i < (this.allyFleet.cruiser_mk1 || 0); i++) leftShips.push({ kind: 'cruiser_mk1' });
      for (let i = 0; i < (this.allyFleet.destroyer_mk1 || 0); i++) leftShips.push({ kind: 'destroyer_mk1' });
      for (let i = 0; i < (this.allyFleet.frigate_mk1 || 0); i++) leftShips.push({ kind: 'frigate_mk1' });
      for (let i = 0; i < (this.allyFleet.corvette_mk1 || 0); i++) leftShips.push({ kind: 'corvette_mk1' });
      for (let i = 0; i < (this.allyFleet.bomber_mk1 || 0); i++) leftShips.push({ kind: 'bomber_mk1' });
      for (let i = 0; i < (this.allyFleet.fighter_mk1 || 0); i++) leftShips.push({ kind: 'fighter_mk1' });

      if (isSurvival) {
        // Preview Wave 1 hostiles (escalates every wave!)
        rightShips.push({ kind: 'fighter_mk1' }, { kind: 'fighter_mk1' });
        if (isBrutal) rightShips.push({ kind: 'fighter_mk1' });
      } else {
        if (isConvoy && isRaid) {
          rightShips.push({ kind: 'freighter_mk1' }, { kind: 'freighter_mk1' }, { kind: 'freighter_mk1' });
        }
        if (isSiege && isSiegeOffense) {
          rightShips.push({ kind: 'siege_bastion_mk1' });
        }
        for (let i = 0; i < (this.enemyFleet.cruiser_mk1 || 0); i++) rightShips.push({ kind: 'cruiser_mk1' });
        for (let i = 0; i < (this.enemyFleet.destroyer_mk1 || 0); i++) rightShips.push({ kind: 'destroyer_mk1' });
        for (let i = 0; i < (this.enemyFleet.frigate_mk1 || 0); i++) rightShips.push({ kind: 'frigate_mk1' });
        for (let i = 0; i < (this.enemyFleet.corvette_mk1 || 0); i++) rightShips.push({ kind: 'corvette_mk1' });
        for (let i = 0; i < (this.enemyFleet.bomber_mk1 || 0); i++) rightShips.push({ kind: 'bomber_mk1' });
        for (let i = 0; i < (this.enemyFleet.fighter_mk1 || 0); i++) rightShips.push({ kind: 'fighter_mk1' });
      }

      const allyPower = leftShips.reduce((s, sh) => s + powerOf(sh.kind), 0);
      const enemyPower = Math.max(1, rightShips.reduce((s, sh) => s + powerOf(sh.kind), 0));
      const totalPower = Math.max(1, allyPower + enemyPower);
      const allyPct = Math.round((allyPower / totalPower) * 100);
      const enemyPct = 100 - allyPct;

      if (this.elPowerLabelAlly) {
        this.elPowerLabelAlly.textContent = `YOUR POWER · ${allyPower}`;
      }
      if (this.elPowerLabelEnemy) {
        this.elPowerLabelEnemy.textContent = isSurvival
          ? `W1 POWER · ${enemyPower}+`
          : `${enemyPower} · ENEMY POWER`;
      }
      if (this.elPowerLabelRatio) {
        this.elPowerLabelRatio.textContent = isConvoy
          ? isRaid
            ? `${allyPct}% vs ${enemyPct}% · 3 TARGETS`
            : `${allyPct}% vs ${enemyPct}% · DEFEND 3`
          : isSiege
            ? isSiegeOffense
              ? `${allyPct}% vs ${enemyPct}% · ASSAULT BASTION`
              : `${allyPct}% vs ${enemyPct}% · DEFEND BASTION`
            : isSurvival
              ? this.survivalMode === 'endless'
                ? 'WAVE 1 → ∞ · +50% HULL RESUPPLY'
                : 'WAVE 1 → 5 · +50% HULL RESUPPLY'
              : `${allyPct}% vs ${enemyPct}%`;
      }
      if (this.elFleetPowerFillAlly) {
        this.elFleetPowerFillAlly.style.width = `${HB.Math.clamp(allyPct, 6, 94)}%`;
      }
      if (this.elMatchupBalancePill) {
        if (isSurvival) {
          const isEnd = this.survivalMode === 'endless';
          this.elMatchupBalancePill.textContent = isBrutal
            ? isEnd
              ? 'BRUTAL ENDLESS'
              : 'BRUTAL 5-WAVE'
            : isEnd
              ? 'ENDLESS WAVES'
              : '5-WAVE GAUNTLET';
          this.elMatchupBalancePill.className = `matchup-balance-pill ${isBrutal ? 'balance-extreme' : 'balance-hard'}`;
        } else {
          const ratio = allyPower / enemyPower;
          let label = 'EVEN MATCHUP';
          let cls = 'balance-even';
          if (ratio >= 1.45) {
            label = 'STRONG ADVANTAGE';
            cls = 'balance-favored';
          } else if (ratio >= 1.15) {
            label = 'SLIGHT EDGE';
            cls = 'balance-favored';
          } else if (ratio <= 0.45) {
            label = 'EXTREME ODDS';
            cls = 'balance-extreme';
          } else if (ratio <= 0.78) {
            label = 'OUTGUNNED';
            cls = 'balance-hard';
          }
          this.elMatchupBalancePill.textContent = label;
          this.elMatchupBalancePill.className = `matchup-balance-pill ${cls}`;
        }
      }

      const canvas = this.elFleetMatchupCanvas;
      if (!canvas) return;
      const hi = ensureHiDPICanvas(canvas, 1040, 76);
      const ctx = hi.ctx;
      if (!ctx) return;
      const w = hi.w;
      const h = hi.h;

      ctx.clearRect(0, 0, w, h);

      // 1984 OVA deep-indigo star-chart banner backdrop with cobalt & vermilion faction washes
      const baseBg = ctx.createLinearGradient(0, 0, w, 0);
      baseBg.addColorStop(0, 'rgba(9, 20, 42, 0.92)');
      baseBg.addColorStop(0.5, 'rgba(7, 11, 24, 0.94)');
      baseBg.addColorStop(1, 'rgba(34, 12, 20, 0.92)');
      ctx.fillStyle = baseBg;
      ctx.fillRect(0, 0, w, h);

      const gLeft = ctx.createRadialGradient(w * 0.22, h * 0.5, 10, w * 0.22, h * 0.5, w * 0.34);
      gLeft.addColorStop(0, 'rgba(56, 189, 248, 0.16)');
      gLeft.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = gLeft;
      ctx.fillRect(0, 0, w * 0.5, h);

      const gRight = ctx.createRadialGradient(w * 0.78, h * 0.5, 10, w * 0.78, h * 0.5, w * 0.34);
      gRight.addColorStop(0, 'rgba(239, 68, 68, 0.16)');
      gRight.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = gRight;
      ctx.fillRect(w * 0.5, 0, w * 0.5, h);

      // Subtle deterministic anime starfield specks & 4-point hero glints
      ctx.fillStyle = 'rgba(220, 236, 255, 0.32)';
      for (let s = 0; s < 28; s++) {
        const sx = ((s * 173 + 41) % 997) / 997 * w;
        const sy = ((s * 97 + 19) % 101) / 101 * h;
        if (s % 7 === 0) {
          ctx.strokeStyle = 'rgba(224, 242, 254, 0.45)';
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.moveTo(sx - 3.2, sy);
          ctx.lineTo(sx + 3.2, sy);
          ctx.moveTo(sx, sy - 3.2);
          ctx.lineTo(sx, sy + 3.2);
          ctx.stroke();
        } else {
          ctx.fillRect(sx, sy, 1.3, 1.3);
        }
      }

      // Fine tactical grid
      ctx.strokeStyle = 'rgba(148, 175, 206, 0.065)';
      ctx.lineWidth = 1;
      for (let gx = 28; gx < w; gx += 28) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      for (let gy = 24; gy < h; gy += 24) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }

      // Center VS divider
      ctx.save();
      ctx.strokeStyle = 'rgba(148, 175, 206, 0.24)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(w * 0.5, 8);
      ctx.lineTo(w * 0.5, h - 8);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#090f1d';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, 13.5, 0, HB.Math.TWO_PI);
      ctx.fill();
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.48)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = '#e2edf8';
      ctx.font = '800 9.5px ui-monospace, Menlo, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('VS', w * 0.5, h * 0.5 + 0.5);
      ctx.restore();

      // Draw one true-scale 1984 OVA ship sprite (or hand-inked cel Bastion) facing +X (dir===1) or -X (dir===-1)
      const drawMiniShip = (x, y, kind, dir, colors, isPlayer, isLeft) => {
        const fid = isLeft ? this.playerFaction || 'treaty' : this.enemyFaction || 'concord';
        const variant =
          fid === 'treaty'
            ? isLeft
              ? isPlayer
                ? 'ally'
                : 'wing'
              : 'treaty'
            : fid;
        const previewSpr =
          kind !== 'siege_bastion_mk1' && HB.Sprites && HB.Sprites.getPreviewSprite
            ? HB.Sprites.getPreviewSprite(kind, variant)
            : null;

        ctx.save();
        ctx.translate(x, y);
        if (dir < 0) ctx.scale(-1, 1);

        if (previewSpr) {
          const drawPx =
            kind === 'cruiser_mk1'
              ? 74
              : kind === 'destroyer_mk1'
                ? 54
                : kind === 'frigate_mk1'
                  ? 42
                  : kind === 'freighter_mk1'
                    ? 34
                    : kind === 'corvette_mk1'
                      ? 26
                      : kind === 'bomber_mk1'
                        ? 19
                        : 13;

          // Subtle faction backlight under player flagship
          if (isPlayer) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            const pg = ctx.createRadialGradient(0, 0, 2, 0, 0, drawPx * 0.55);
            pg.addColorStop(0, 'rgba(56, 189, 248, 0.34)');
            pg.addColorStop(1, 'rgba(56, 189, 248, 0)');
            ctx.fillStyle = pg;
            ctx.beginPath();
            ctx.arc(0, 0, drawPx * 0.55, 0, HB.Math.TWO_PI);
            ctx.fill();
            ctx.restore();
          }

          const dpr = Math.min(window.devicePixelRatio || 1, 3);
          const mipImg =
            (HB.Sprites &&
              HB.Sprites.getMipImage &&
              HB.Sprites.getMipImage(previewSpr.key, drawPx * dpr)) ||
            previewSpr.img;
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(mipImg, -drawPx * 0.5, -drawPx * 0.5, drawPx, drawPx);
        } else if (kind === 'siege_bastion_mk1') {
          // 1984 OVA Hand-Inked Cel Octagonal Fortress Bastion with dual opposing shield arcs
          const ink = '#090d16';
          const lit = isLeft ? '#e2eaf3' : '#4a505d';
          const shade = isLeft ? '#7b94b2' : '#262b35';
          const trim = isLeft ? '#2563eb' : '#dc2626';
          const shield = isLeft ? '#38bdf8' : '#fb7145';
          const r = 16.5;

          ctx.beginPath();
          for (let k = 0; k < 8; k++) {
            const a = (k / 8) * HB.Math.TWO_PI + Math.PI / 8;
            const px = Math.cos(a) * r;
            const py = Math.sin(a) * r;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fillStyle = lit;
          ctx.fill();
          ctx.save();
          ctx.clip();
          ctx.fillStyle = shade;
          ctx.fillRect(-r, 1, r * 2, r);
          ctx.restore();
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.8;
          ctx.stroke();

          // Shield emitter boom + reactor lens
          ctx.fillStyle = lit;
          ctx.fillRect(-17.5, -4, 35, 8);
          ctx.strokeRect(-17.5, -4, 35, 8);
          ctx.fillStyle = trim;
          ctx.fillRect(-15, -3.5, 5, 7);
          ctx.fillRect(10, -3.5, 5, 7);

          ctx.fillStyle = shield;
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(0, 0, 5.2, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.stroke();

          // Opposing dual spinning shield arcs
          ctx.strokeStyle = shield;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(0, 0, 21.5, -0.82, 0.82);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(0, 0, 21.5, Math.PI - 0.82, Math.PI + 0.82);
          ctx.stroke();
        } else {
          // Graceful vector fallback while sprites decode
          ctx.fillStyle = colors.fill;
          ctx.strokeStyle = colors.stroke;
          ctx.lineWidth = isPlayer ? 1.65 : 1.3;
          ctx.beginPath();
          if (kind === 'cruiser_mk1') {
            ctx.moveTo(34, 0);
            ctx.lineTo(20, -10);
            ctx.lineTo(4, -17);
            ctx.lineTo(-16, -18);
            ctx.lineTo(-30, -13);
            ctx.lineTo(-34, -7);
            ctx.lineTo(-30, 0);
            ctx.lineTo(-34, 7);
            ctx.lineTo(-30, 13);
            ctx.lineTo(-16, 18);
            ctx.lineTo(4, 17);
            ctx.lineTo(20, 10);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          } else if (kind === 'destroyer_mk1') {
            ctx.moveTo(30, 0);
            ctx.lineTo(14, -7);
            ctx.lineTo(-6, -13);
            ctx.lineTo(-24, -10);
            ctx.lineTo(-28, -5);
            ctx.lineTo(-23, 0);
            ctx.lineTo(-28, 5);
            ctx.lineTo(-24, 10);
            ctx.lineTo(-6, 13);
            ctx.lineTo(14, 7);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          } else if (kind === 'frigate_mk1') {
            ctx.moveTo(26, 0);
            ctx.lineTo(14, -9);
            ctx.lineTo(-4, -14);
            ctx.lineTo(-22, -11);
            ctx.lineTo(-26, -5);
            ctx.lineTo(-23, 0);
            ctx.lineTo(-26, 5);
            ctx.lineTo(-22, 11);
            ctx.lineTo(-4, 14);
            ctx.lineTo(14, 9);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          } else if (kind === 'corvette_mk1') {
            ctx.moveTo(18, 0);
            ctx.lineTo(9, -6);
            ctx.lineTo(-5, -10);
            ctx.lineTo(-16, -7);
            ctx.lineTo(-13, 0);
            ctx.lineTo(-16, 7);
            ctx.lineTo(-5, 10);
            ctx.lineTo(9, 6);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          } else if (kind === 'freighter_mk1') {
            ctx.fillStyle = '#334155';
            ctx.strokeStyle = '#f4b942';
            ctx.rect(-13, -6.5, 24, 13);
            ctx.fill();
            ctx.stroke();
          } else {
            ctx.moveTo(10, 0);
            ctx.lineTo(-7, -7);
            ctx.lineTo(-4, 0);
            ctx.lineTo(-7, 7);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }
        }
        ctx.restore();

        if (isPlayer) {
          ctx.save();
          ctx.fillStyle = '#7dd3fc';
          ctx.font = '800 8.5px ui-monospace, Menlo, Consolas, monospace';
          ctx.textAlign = 'center';
          const yOff =
            kind === 'cruiser_mk1'
              ? 28
              : kind === 'destroyer_mk1'
                ? 25
                : kind === 'frigate_mk1'
                  ? 24
                  : kind === 'corvette_mk1'
                    ? 20
                    : 16;
          ctx.fillText('YOU', x, Math.min(h - 4, y + yOff));
          ctx.restore();
        } else if (kind === 'siege_bastion_mk1') {
          ctx.save();
          ctx.fillStyle = isLeft ? '#7dd3fc' : '#fca5a5';
          ctx.font = '800 8px ui-monospace, Menlo, Consolas, monospace';
          ctx.textAlign = 'center';
          ctx.fillText('BASTION', x, Math.min(h - 4, y + 26));
          ctx.restore();
        }
      };

      // Lay out a fleet into clean tiered echelons (Cruisers/Destroyers/Bastion/Frigates rear, Corvettes/Freighters mid, Fighters vanguard)
      const layoutFleet = (ships, isLeft) => {
        const dir = isLeft ? 1 : -1;
        const heavies = ships.filter(
          (s) =>
            s.kind === 'cruiser_mk1' ||
            s.kind === 'destroyer_mk1' ||
            s.kind === 'siege_bastion_mk1' ||
            s.kind === 'frigate_mk1'
        );
        const mids = ships.filter((s) => s.kind === 'corvette_mk1' || s.kind === 'freighter_mk1');
        const fighters = ships.filter((s) => s.kind === 'fighter_mk1' || s.kind === 'bomber_mk1');
        const tiers = [];
        if (heavies.length) tiers.push(heavies);
        if (mids.length) tiers.push(mids);
        if (fighters.length) tiers.push(fighters);

        const padOuter = 44;
        const padCenter = 48;
        const halfW = w * 0.5;
        const spanX = halfW - padOuter - padCenter;
        const nTiers = tiers.length;

        tiers.forEach((tierShips, tIdx) => {
          const frac = nTiers === 1 ? 0.56 : tIdx / (nTiers - 1);
          const x = isLeft
            ? padOuter + frac * spanX
            : w - padOuter - frac * spanX;
          const count = tierShips.length;
          const usableH = h - 28;
          tierShips.forEach((sh, i) => {
            const y =
              count === 1
                ? h * 0.5
                : 18 + (usableH * i) / Math.max(1, count - 1);
            const stagger = count > 2 && i % 2 === 1 ? -12 * dir : 0;
            const palette = isLeft
              ? sh.isPlayer
                ? { fill: '#225978', stroke: '#6ee2ff', accent: '#7ceaff' }
                : sh.kind === 'siege_bastion_mk1'
                  ? { fill: '#1b3e5c', stroke: '#4cc9f0', accent: '#52e5b7' }
                  : { fill: '#1c4d57', stroke: '#52e5b7', accent: '#7cf2ce' }
              : sh.kind === 'siege_bastion_mk1'
                ? { fill: '#4f1e24', stroke: '#ff7043', accent: '#ef5350' }
                : { fill: '#5b2626', stroke: '#ff7b5c', accent: '#ffa185' };
            drawMiniShip(x + stagger, y, sh.kind, dir, palette, Boolean(sh.isPlayer), isLeft);
          });
        });
      };

      layoutFleet(leftShips, true);
      layoutFleet(rightShips, false);
    }

    _syncMatchupModeUI() {
      const isConvoy = this.gameMode === 'convoy';
      const isSiege = this.gameMode === 'siege';
      const isSiegeOffense = isSiege && this.siegeSide === 'offense';
      const isSurvival = this.gameMode === 'survival';
      const isBrutal = this.survivalIntensity === 'brutal';
      const hullId = this._getActivePlayerHullId();
      const isWarship = this._isWarshipHull(hullId);
      const isFrigate = hullId === 'frigate_mk1';

      if (this.elPickerMissionType) {
        const cards = this.elPickerMissionType.querySelectorAll('.mode-card');
        cards.forEach((c) => c.classList.toggle('selected', c.dataset.mission === this.gameMode));
      }
      if (this.elPickerConvoySide) {
        const btns = this.elPickerConvoySide.querySelectorAll('.seg-btn, .convoy-card');
        btns.forEach((b) => b.classList.toggle('selected', b.dataset.convoySide === this.convoySide));
      }
      if (this.elConvoyRouteStrip) {
        this.elConvoyRouteStrip.classList.toggle('hidden', !isConvoy);
      }
      if (this.elSiegeOptionsStrip) {
        this.elSiegeOptionsStrip.classList.toggle('hidden', !isSiege);
      }
      if (this.elPickerSiegeSide) {
        const btns = this.elPickerSiegeSide.querySelectorAll('.seg-btn');
        btns.forEach((b) => b.classList.toggle('selected', b.dataset.siegeSide === this.siegeSide));
      }
      if (this.elPickerSiegeDuration) {
        const btns = this.elPickerSiegeDuration.querySelectorAll('.seg-btn');
        btns.forEach((b) =>
          b.classList.toggle('selected', b.dataset.siegeDuration === this.siegeDuration)
        );
      }
      if (this.elSurvivalOptionsStrip) {
        this.elSurvivalOptionsStrip.classList.toggle('hidden', !isSurvival);
      }
      if (this.elPickerSurvivalMode) {
        const btns = this.elPickerSurvivalMode.querySelectorAll('.seg-btn');
        btns.forEach((b) =>
          b.classList.toggle('selected', b.dataset.survivalMode === this.survivalMode)
        );
      }
      if (this.elPickerSurvivalIntensity) {
        const btns = this.elPickerSurvivalIntensity.querySelectorAll('.seg-btn');
        btns.forEach((b) =>
          b.classList.toggle('selected', b.dataset.survivalIntensity === this.survivalIntensity)
        );
      }
      if (this.elSkirmishModeBar) this.elSkirmishModeBar.classList.toggle('hidden', isConvoy);
      if (this.elConvoyModeBar) this.elConvoyModeBar.classList.toggle('hidden', !isConvoy);

      if (this.elSkirmishAllySection) this.elSkirmishAllySection.classList.remove('hidden');
      if (this.elConvoyAllyRoster) this.elConvoyAllyRoster.classList.add('hidden');
      if (this.elSkirmishEnemySection) {
        this.elSkirmishEnemySection.classList.toggle('hidden', isSurvival);
      }
      if (this.elConvoyEnemyRoster) {
        this.elConvoyEnemyRoster.classList.toggle('hidden', !isSurvival);
        if (isSurvival) {
          const w1 = isBrutal ? '3 Fighters' : '2 Fighters';
          const w3 = isBrutal ? '3 Fighters + 2 Corvettes' : '2 Fighters + 1 Corvette';
          const w5 = isBrutal ? '2 Fighters + 1 Corv + 1 Frigate' : '2 Fighters + 1 Frigate';
          const tail =
            this.survivalMode === 'endless'
              ? 'Wave 6+: Endless scaling fleets · +50% Hull Resupply between waves'
              : 'Clear Wave 5 to win · +50% Hull & full Shield / Boost Resupply between waves';
          this.elConvoyEnemyRoster.innerHTML = `
            <span class="roster-sec-label">WAVE ESCALATION (${isBrutal ? 'BRUTAL' : 'STANDARD'})</span>
            <div class="roster-item"><span class="stepper-dot dot-enemy-fighter"></span><strong>WAVE 1</strong><span>${w1}</span></div>
            <div class="roster-item"><span class="stepper-dot dot-enemy-corvette"></span><strong>WAVE 3</strong><span>${w3}</span></div>
            <div class="roster-item"><span class="stepper-dot dot-enemy-frigate"></span><strong>WAVE 5</strong><span>${w5}</span></div>
            <div class="roster-note">${tail}</div>
          `;
        }
      }
      if (this.elEnemyPresetBar) this.elEnemyPresetBar.classList.remove('hidden');

      const isRaid = isConvoy && this.convoySide === 'raid';
      if (this.elAllyShipsSubLabel) {
        this.elAllyShipsSubLabel.textContent = isConvoy
          ? isRaid
            ? 'RAIDER WINGMEN'
            : 'ALLIED ESCORTS (+ 3 FREIGHTERS)'
          : isSiege
            ? isSiegeOffense
              ? 'SIEGE ASSAULT FLEET'
              : 'ALLIED DEFENDERS (+ BASTION)'
            : isSurvival
              ? 'DEFENSE WINGMEN'
              : 'ALLIED ESCORTS';
      }
      if (this.elEnemyShipsSubLabel) {
        this.elEnemyShipsSubLabel.textContent = isConvoy
          ? isRaid
            ? 'ESCORT GUARD (+ 3 FREIGHTERS)'
            : 'RAIDER WAVE SHIPS'
          : isSiege
            ? isSiegeOffense
              ? 'FORTRESS GUARD (+ BASTION)'
              : 'SIEGE ATTACKERS'
            : 'HOSTILE SHIPS';
      }

      // Sync shared Terrain buttons (disable Open Space cleanly during Convoy only; Siege & Last Stand support all 3!)
      if (this.elPickerArena) {
        const activeSector = isConvoy ? this.convoyArena : this.arenaMode;
        const btns = this.elPickerArena.querySelectorAll('.seg-btn');
        btns.forEach((btn) => {
          const isOpen = btn.dataset.arena === 'open';
          btn.disabled = isConvoy && isOpen;
          btn.title =
            isConvoy && isOpen ? 'Convoy routes run through Asteroid Belts or Planetary Orbit' : '';
          btn.classList.toggle('selected', btn.dataset.arena === activeSector);
        });
      }

      if (this.elFighterPanel) this.elFighterPanel.classList.toggle('hidden', isWarship);
      if (this.elCorvettePanel) this.elCorvettePanel.classList.toggle('hidden', !isWarship);

      this._syncForceBuilderUI();
      this._syncEnemyPresetDropdown();
      this._renderFleetMatchupVisual();

      if (this.elBtnStartMatch) {
        if (isConvoy) {
          const sideTxt = this.convoySide === 'raid' ? 'CONVOY RAID' : 'CONVOY ESCORT';
          this.elBtnStartMatch.textContent = `LAUNCH ${sideTxt} (${this.convoyDuration})`;
        } else if (isSiege) {
          const sideTxt = isSiegeOffense ? 'ASSAULT' : 'DEFEND';
          this.elBtnStartMatch.textContent = `LAUNCH ORBITAL SIEGE · ${sideTxt} (${this.siegeDuration})`;
        } else if (isSurvival) {
          const modeTxt = this.survivalMode === 'endless' ? 'ENDLESS' : '5 WAVES';
          const intTxt = isBrutal ? 'BRUTAL' : 'STANDARD';
          this.elBtnStartMatch.textContent = `LAUNCH LAST STAND · ${modeTxt} (${intTxt})`;
        } else {
          this.elBtnStartMatch.textContent = formatSkirmishLaunchLabel({
            playerShipClass: this.playerShipClass,
            allyFleet: this.allyFleet,
            enemyFleet: this.enemyFleet
          });
        }
      }

      if (this.elBlueprintLegend) {
        this.elBlueprintLegend.innerHTML =
          hullId === 'cruiser_mk1'
            ? `
              <span class="leg-lmb">LMB · 4× L BROADSIDE</span>
              <span class="leg-rmb">RMB · L TACTICAL</span>
              <span class="leg-secbank">MMB · SECONDARY BANK (6× VOLLEY)</span>
            `
            : hullId === 'destroyer_mk1'
              ? `
              <span class="leg-lmb">LMB · 2× PROW</span>
              <span class="leg-rmb">RMB · STEALTH/TAC</span>
              <span class="leg-secbank">MMB · SECONDARY BANK (2× LINKED)</span>
            `
            : isFrigate
              ? `
              <span class="leg-lmb">LMB · M BROADSIDE</span>
              <span class="leg-rmb">RMB · M TACTICAL</span>
              <span class="leg-secbank">MMB · SECONDARY BANK (2× LINKED)</span>
            `
          : hullId === 'bomber_mk1'
            ? `
              <span class="leg-lmb">LMB · NOSE GUN</span>
              <span class="leg-rmb">RMB · STRIKE BAY</span>
            `
            : `
              <span class="leg-lmb">LMB · PROW</span>
              <span class="leg-rmb">RMB · TACTICAL</span>
              <span class="leg-secbank">MMB · SECONDARY BANK (2× LINKED)</span>
            `;
      }

      const elBlueprintHint = document.getElementById('blueprint-hint');
      if (elBlueprintHint) {
        elBlueprintHint.innerHTML =
          hullId === 'bomber_mk1'
            ? 'Use <strong>LMB / RMB</strong> tabs to swap Nose Gun or Strike Bay live · Click a hardpoint to inspect'
            : 'Use <strong>LMB / RMB / MMB</strong> tabs to swap whole batteries live · Click a turret to customize individually';
      }

      this._syncAllSubsystemsUI();
      if (isWarship) {
        const shipDef = HB.Data.getShipDef(hullId);
        const mounts = shipDef.mounts || [];
        const savedId = this.selectedMountByHull[hullId];
        const valid = mounts.some((m) => m.id === savedId);
        this.selectedMountId = valid ? savedId : (mounts[0] && mounts[0].id) || 'bow_port';
        this.selectedMountByHull[hullId] = this.selectedMountId;
        this.hoveredMountId = null;

        this._renderWarshipPresetSelects(hullId);
        this._renderMountInspector();
      } else {
        this._syncWeaponSelectionUI();
      }
      this._renderWeaponsReactorLoad();
      this._renderMissionReadiness();
      this.redrawAllBlueprints();
    }

    redrawMissionPreview() {
      if (!this.elMissionShipCanvas) return;
      const hullId = this._getActivePlayerHullId();
      this.drawShipBlueprintCanvas(this.elMissionShipCanvas, hullId, {
        mode: 'mission',
        subsystems: this.selectedSubsystems,
        mountsMap: this._getActiveWarshipMountsMap(hullId),
        fighterWeapons: { primary: this.selectedPrimary, secondary: this.selectedSecondary },
        showShieldArc: true,
        showMountSockets: true,
        showMountLabels: false,
        showTitle: false
      });
    }

    redrawFighterBlueprint() {
      if (!this.elFighterBlueprint) return;
      this.drawShipBlueprintCanvas(this.elFighterBlueprint, 'fighter_mk1', {
        mode: 'weapons',
        factionId: this.playerFaction || 'treaty',
        subsystems: this.selectedSubsystems,
        fighterWeapons: { primary: this.selectedPrimary, secondary: this.selectedSecondary },
        selectedMountId: this.selectedFighterMountId,
        hoveredMountId: this.hoveredFighterMountId,
        showShieldArc: true,
        showMountSockets: true,
        showMountLabels: true,
        showTitle: true
      });
    }

    _getWarshipBatteries(shipDef) {
      const mounts = (shipDef && shipDef.mounts) || [];
      const primary = [];
      const secondary = [];
      const secBank = [];
      for (let i = 0; i < mounts.length; i++) {
        const m = mounts[i];
        if (m.linkedBank || m.defaultGroup === 'secondary_bank') {
          secBank.push(m);
        } else if (m.defaultGroup === 'secondary') {
          secondary.push(m);
        } else {
          primary.push(m);
        }
      }
      const list = [];
      if (primary.length > 0) {
        list.push({
          key: 'primary',
          badge: 'LMB',
          cssClass: 'bat-primary',
          title: primary.length > 1 ? 'MAIN BATTERY' : 'PRIMARY MOUNT',
          mounts: primary
        });
      }
      if (secondary.length > 0) {
        list.push({
          key: 'secondary',
          badge: 'RMB',
          cssClass: 'bat-secondary',
          title: 'TACTICAL BAY',
          mounts: secondary
        });
      }
      if (secBank.length > 0) {
        list.push({
          key: 'secondary_bank',
          badge: 'MMB',
          cssClass: 'bat-secbank',
          title: secBank.length > 1 ? 'SECONDARY BANK' : 'TAIL TURRET',
          mounts: secBank
        });
      }
      return list;
    }

    _getBatteryForMount(shipDef, mount) {
      if (!mount) return null;
      const bats = this._getWarshipBatteries(shipDef);
      return bats.find((b) => b.mounts.some((m) => m.id === mount.id)) || bats[0] || null;
    }

    _getActiveTargetMountIds(hullId) {
      const shipDef = HB.Data.getShipDef(hullId);
      const mounts = shipDef.mounts || [];
      const mount = mounts.find((m) => m.id === this.selectedMountId) || mounts[0];
      if (!mount) return [];
      const bat = this._getBatteryForMount(shipDef, mount);
      if ((this.batteryEditMode || mount.linkedBank) && bat) {
        return bat.mounts.map((m) => m.id);
      }
      const ids = [mount.id];
      if (this.mirrorPairs && mount.pairId && mounts.some((m) => m.id === mount.pairId)) {
        ids.push(mount.pairId);
      }
      return ids;
    }

    _renderWarshipBatteryTabs(hullId) {
      if (!this.elWarshipBatteryTabs) return;
      const shipDef = HB.Data.getShipDef(hullId);
      const mountsMap = this._getActiveWarshipMountsMap(hullId);
      const mounts = shipDef.mounts || [];
      const curMount = mounts.find((m) => m.id === this.selectedMountId) || mounts[0];
      const activeBat = this._getBatteryForMount(shipDef, curMount);
      const batteries = this._getWarshipBatteries(shipDef);

      this.elWarshipBatteryTabs.innerHTML = '';
      this.elWarshipBatteryTabs.style.gridTemplateColumns = `repeat(${Math.max(1, batteries.length)}, minmax(0, 1fr))`;

      batteries.forEach((bat) => {
        const isSelectedBat = Boolean(activeBat && activeBat.key === bat.key);
        const equippedIds = bat.mounts.map((m) => (mountsMap[m.id] && mountsMap[m.id].weaponId) || m.defaultWeapon);
        const uniqueIds = Array.from(new Set(equippedIds));
        const firstW = HB.Data.getWeapon(equippedIds[0]);
        const isMixed = uniqueIds.length > 1;
        const countStr = bat.mounts.length > 1 ? `${bat.mounts.length}×` : '1×';
        const wepName = isMixed
          ? `MIXED (${uniqueIds.length})`
          : (firstW.shortName || firstW.name).replace(/^MK-I+\s+/i, '');
        let allUtility = true;
        let allShieldOnly = true;
        const mountDpsList = [];
        for (let ei = 0; ei < bat.mounts.length; ei++) {
          const ew = HB.Data.getWeapon(equippedIds[ei]);
          const em = computeWeaponMetrics(ew, shipDef);
          if (!em.isUtility) allUtility = false;
          if (!ew || !ew.isShieldDisruptor) allShieldOnly = false;
          mountDpsList.push({ mount: bat.mounts[ei], dps: em.isUtility ? 0 : (em.dps || 0) });
        }
        // Max simultaneous DPS that can bear on any single target direction (avoids double-counting opposite Port/Stbd or Fore/Aft arcs)
        let bestBearingDps = 0;
        for (let k = 0; k < 16; k++) {
          const testAng = (k * HB.Math.TWO_PI) / 16 - Math.PI;
          let sumAtAng = 0;
          for (let mi = 0; mi < mountDpsList.length; mi++) {
            const mt = mountDpsList[mi].mount;
            const halfArc = ((mt && mt.arcWidth) || Math.PI) * 0.5;
            const center = (mt && mt.arcCenter) || 0;
            if (halfArc >= Math.PI - 0.02 || Math.abs(HB.Math.angleDelta(center, testAng)) <= halfArc + 0.02) {
              sumAtAng += mountDpsList[mi].dps;
            }
          }
          if (sumAtAng > bestBearingDps) bestBearingDps = sumAtAng;
        }
        const unitLbl = allShieldOnly ? 'SHD/s' : 'DPS';
        const batDpsHtml = allUtility
          ? '<span class="battery-dps-tag util">UTIL</span>'
          : `<span class="battery-dps-tag">${Math.round(bestBearingDps)} ${unitLbl}</span>`;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.setAttribute('role', 'tab');
        btn.setAttribute('aria-selected', isSelectedBat ? 'true' : 'false');
        btn.dataset.batteryKey = bat.key;
        btn.className =
          `battery-tab-card ${bat.cssClass}` +
          (isSelectedBat ? ' selected' : '') +
          (isSelectedBat && !this.batteryEditMode && bat.mounts.length > 1 && bat.key !== 'secondary_bank'
            ? ' is-individual-focus'
            : '');
        btn.title = `Select ${bat.badge} ${bat.title} (${countStr}) — edits all ${bat.mounts.length} mount${bat.mounts.length > 1 ? 's' : ''} together`;
        btn.innerHTML = `
          <div class="battery-tab-top">
            <span class="battery-key-pill">${bat.badge}</span>
            <span class="battery-count-tag">${countStr} ${bat.title}</span>
          </div>
          <div class="battery-weapon-row">
            <span class="weapon-swatch" style="background:${isMixed ? '#94a3b8' : firstW.color}"></span>
            <span class="battery-weapon-name">${wepName}</span>
            ${batDpsHtml}
          </div>
        `;
        btn.addEventListener('click', () => {
          this.batteryEditMode = true;
          this.previewWeaponId = null;
          this.selectedMountId = bat.mounts[0].id;
          this.selectedMountByHull[hullId] = bat.mounts[0].id;
          this._renderMountInspector();
          this.redrawWarshipBlueprint();
        });
        this.elWarshipBatteryTabs.appendChild(btn);
      });
    }

    redrawWarshipBlueprint() {
      if (!this.elBlueprintCanvas) return;
      const hullId = this._isWarshipHull() ? this._getActivePlayerHullId() : 'corvette_mk1';
      this.drawShipBlueprintCanvas(this.elBlueprintCanvas, hullId, {
        mode: 'weapons',
        factionId: this.playerFaction || 'treaty',
        subsystems: this.selectedSubsystems,
        mountsMap: this._getActiveWarshipMountsMap(hullId),
        selectedMountId: this.selectedMountId,
        activeMountIds: this._getActiveTargetMountIds(hullId),
        previewWeaponId: this.previewWeaponId,
        hoveredMountId: this.hoveredMountId,
        mirrorPairs: this.mirrorPairs,
        showShieldArc: true,
        showMountSockets: true,
        showMountLabels: true,
        showTitle: true
      });
    }

    redrawSubsystemsSchematic() {
      if (!this.elSubsystemsCanvas) return;
      const hullId = this._getActivePlayerHullId();
      this.drawShipBlueprintCanvas(this.elSubsystemsCanvas, hullId, {
        mode: 'subsystems',
        factionId: this.playerFaction || 'treaty',
        subsystems: this.selectedSubsystems,
        showShieldArc: true,
        showSubsystemVisuals: true,
        showMountSockets: false,
        showMountLabels: false,
        showTitle: false
      });
    }

    redrawReadyHangar() {
      const canvas = document.getElementById('camp-ready-hangar-canvas');
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 20 && rect.height > 20) {
        const w = Math.round(rect.width);
        const h = Math.round(rect.height);
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
      }
      const hullId = this._getActivePlayerHullId();
      const facId =
        (this.campaign && this.campaign.state && this.campaign.state.playerFaction) ||
        this.playerFaction ||
        'treaty';
      this.drawShipBlueprintCanvas(canvas, hullId, {
        mode: 'mission',
        factionId: facId,
        subsystems: this.selectedSubsystems,
        mountsMap: this._getActiveWarshipMountsMap(hullId),
        fighterWeapons: { primary: this.selectedPrimary, secondary: this.selectedSecondary },
        showShieldArc: false,
        showMountSockets: false,
        showMountLabels: false,
        showTitle: false
      });
    }

    redrawAllBlueprints() {
      this._renderFleetMatchupVisual();
      this.redrawMissionPreview();
      this.redrawReadyHangar();
      this.redrawFighterBlueprint();
      this.redrawWarshipBlueprint();
      this.redrawSubsystemsSchematic();
    }

    /** Alias preserved for backward compatibility with Game.openLoadoutScreen */
    redrawCorvetteBlueprint() {
      this.redrawAllBlueprints();
    }

    _getBlueprintMountAt(canvas, hullId, canvasX, canvasY) {
      const shipDef = HB.Data.getShipDef(hullId);
      const mounts =
        HB.Data && typeof HB.Data.resolveShipMounts === 'function'
          ? HB.Data.resolveShipMounts(shipDef, this.selectedFaction || 'treaty')
          : shipDef.mounts || [];
      const xform = computeBlueprintTransform(canvas, hullId, 'weapons');
      let bestId = null;
      let bestDist = hullId === 'cruiser_mk1' ? 18 : hullId === 'frigate_mk1' ? 22 : hullId === 'fighter_mk1' ? 28 : 26;
      for (let i = 0; i < mounts.length; i++) {
        const m = mounts[i];
        const pos = localToCanvasPt(xform, m.x, m.y);
        const d = HB.Math.dist(canvasX, canvasY, pos.x, pos.y);
        if (d < bestDist) {
          bestDist = d;
          bestId = m.id;
        }
      }
      return bestId;
    }

    _renderMountInspector() {
      const hullId = this._isWarshipHull() ? this._getActivePlayerHullId() : 'corvette_mk1';
      const shipDef = HB.Data.getShipDef(hullId);
      const mounts = shipDef.mounts || [];
      const mountsMap = this._getActiveWarshipMountsMap(hullId);
      const mount = mounts.find((m) => m.id === this.selectedMountId) || mounts[0];
      if (!mount) return;
      this.selectedMountId = mount.id;
      this.selectedMountByHull[hullId] = mount.id;

      this._renderWarshipBatteryTabs(hullId);

      const cfg = mountsMap[mount.id] || {
        weaponId: mount.defaultWeapon,
        group: mount.defaultGroup
      };
      this.inspectedWarshipWeaponId = cfg.weaponId;

      const icon =
        mount.kind === 'hardpoint'
          ? '▲'
          : mount.size === 'large'
            ? '⬢'
            : mount.size === 'medium'
              ? '◎'
              : '●';
      const sizeStr = mount.size.toUpperCase();
      const kindStr = mount.kind === 'hardpoint' ? 'HARDPOINT' : 'TURRET';
      const isLinkedSecBank = Boolean(shipDef.usesSecondaryCapacitor && mount.linkedBank);
      const linkedCount = isLinkedSecBank
        ? mounts.filter((m) => m.linkedBank).length
        : 0;
      const activeBat = this._getBatteryForMount(shipDef, mount);
      const batCount = activeBat ? activeBat.mounts.length : 1;
      const isWholeBat = Boolean((this.batteryEditMode || isLinkedSecBank) && activeBat);

      if (this.elBtnSyncBattery) {
        const showSync = Boolean(!this.batteryEditMode && !isLinkedSecBank && activeBat && batCount > 1);
        this.elBtnSyncBattery.classList.toggle('hidden', !showSync);
        if (showSync) {
          this.elBtnSyncBattery.textContent = `SYNC ALL ${batCount}× ${activeBat.badge}`;
        }
      }

      if (this.elInspectorTitle) {
        if (isLinkedSecBank) {
          this.elInspectorTitle.textContent =
            linkedCount > 1
              ? `SHIP-WIDE SECONDARY BANK · MMB / SPACE (${linkedCount}× TURRETS)`
              : `${mount.label} · MMB / SPACE (${Math.round((mount.arcWidth || Math.PI) * HB.Math.RAD_TO_DEG)}° REAR ARC)`;
        } else if (isWholeBat && batCount > 1) {
          this.elInspectorTitle.textContent = `${activeBat.title} · ${activeBat.badge} (${batCount}× ${icon} ${sizeStr} ${kindStr}S)`;
        } else {
          this.elInspectorTitle.textContent = `${mount.label} · ${icon} ${sizeStr} ${kindStr}`;
        }
      }
      if (this.elInspectorSub) {
        if (isLinkedSecBank) {
          const capCfg = shipDef.secondaryCapacitorConfig || { regenPerSec: 18, regenDelay: 0.7, emptyLockThreshold: 25 };
          if (linkedCount > 1) {
            this.elInspectorSub.textContent =
              `100% Manual Capacitor (${capCfg.regenPerSec}%/s · ${capCfg.regenDelay}s pause · ${capCfg.emptyLockThreshold}% unlock) · 1-Click Syncs All Linked Turrets`;
          } else {
            const pwrPct = Math.round((shipDef.secondaryPowerMult || 1) * 100);
            const rngPct = Math.round((shipDef.secondaryRangeMult || 1) * 100);
            this.elInspectorSub.textContent =
              `100% Manual Tail Capacitor (${capCfg.regenPerSec}%/s · ${capCfg.regenDelay}s pause · ${capCfg.emptyLockThreshold}% unlock) · Bomber-Scaled (${pwrPct}% Power · ${rngPct}% Range)`;
          }
        } else if (isWholeBat && batCount > 1) {
          const arcStr =
            mount.kind === 'turret'
              ? `${Math.round((mount.arcWidth || 2.75) * HB.Math.RAD_TO_DEG)}° Arc`
              : 'Fixed Bow';
          this.elInspectorSub.textContent = `Hover any weapon to preview live on ship · 1-Click equips all ${batCount} ${activeBat.badge} mounts (${arcStr})`;
        } else {
          const arcStr =
            mount.kind === 'turret'
              ? `${Math.round((mount.arcWidth || 2.75) * HB.Math.RAD_TO_DEG)}° Rotating Arc`
              : 'Fixed Forward Bow Mount';
          const pairMount = mount.pairId ? mounts.find((m) => m.id === mount.pairId) : null;
          const mirrorStr =
            this.mirrorPairs && pairMount
              ? ` · Mirrored ↔ ${pairMount.label}`
              : pairMount
                ? ' · Independent Mount'
                : ' · Centerline Mount';
          this.elInspectorSub.textContent = `${arcStr}${mirrorStr}`;
        }
      }

      const isLarge = mount.size === 'large';
      const isMedium = mount.size === 'medium';
      const isRoleLockedPrimary = Boolean(
        ((isLarge || isMedium) &&
          (mount.mountStyle === 'broadside_heavy' || mount.mountStyle === 'prow_heavy')) ||
          mount.mountStyle === 'bomber_nose_gun'
      );
      const isRoleLockedTactical = Boolean(
        ((isLarge || isMedium) && (mount.mountStyle === 'tactical_bay' || mount.id === 'dorsal_mid')) ||
          mount.mountStyle === 'bomber_strike_bay'
      );
      const isRoleLockedMount = isRoleLockedPrimary || isRoleLockedTactical;

      if (this.elChkMirrorPairs && typeof this.elChkMirrorPairs.closest === 'function') {
        const hasEditablePairs = mounts.some((m) => Boolean(m.pairId && !(shipDef.usesSecondaryCapacitor && m.linkedBank)));
        const currentIsEditablePair = Boolean(mount.pairId && !(shipDef.usesSecondaryCapacitor && mount.linkedBank));
        const mirrorWrap = this.elChkMirrorPairs.closest('.mirror-toggle');
        if (mirrorWrap) {
          mirrorWrap.classList.toggle('hidden', !hasEditablePairs);
          mirrorWrap.classList.toggle('mirror-inactive', hasEditablePairs && !currentIsEditablePair);
          mirrorWrap.title = currentIsEditablePair
            ? 'Mirror Port & Starboard LMB mounts together'
            : 'Applies to Port/Starboard LMB pair mounts (linked MMB banks always stay synced)';
        }
      }

      if (this.elInspectorChannels) {
        this.elInspectorChannels.classList.toggle('hidden', isLinkedSecBank || isRoleLockedMount);
        const pills = this.elInspectorChannels.querySelectorAll('.channel-pill');
        pills.forEach((p) => {
          const isLegacyAuto = p.dataset.group === 'steady' || p.dataset.group === 'auto';
          p.classList.toggle('hidden', Boolean(shipDef.usesSecondaryCapacitor && isLegacyAuto));
          p.classList.toggle('selected', p.dataset.group === cfg.group);
        });
      }

      if (this.elInspectorWeapons) {
        const rawCompat = (isLinkedSecBank && typeof HB.Data.getSecondaryBankWeapons === 'function'
          ? HB.Data.getSecondaryBankWeapons()
          : HB.Data.getWeaponsForMountSize(mount.size)
        ).filter((w) => !w.hiddenInPicker);
        const isProwHunterHull = hullId === 'corvette_mk1' || hullId === 'destroyer_mk1';
        const isBomberStrikeMount = mount.mountStyle === 'bomber_strike_bay';
        const isTacticalBayMount =
          mount.id === 'dorsal_mid' ||
          mount.mountStyle === 'tactical_bay' ||
          isBomberStrikeMount ||
          mount.defaultGroup === 'secondary';
        const hullCompat = isLinkedSecBank
          ? rawCompat
          : rawCompat.filter(
              (w) =>
                !(shipDef.usesSecondaryCapacitor && w.isSecondaryBank) &&
                (!w.prowHunterOnly || (isProwHunterHull && isTacticalBayMount)) &&
                (!w.bomberOnly || isBomberStrikeMount) &&
                (!w.warshipOnly || !isBomberStrikeMount)
            );
        const fid = this.playerFaction || 'treaty';
        const compat =
          isLinkedSecBank || this.unlockAllWeapons
            ? hullCompat
            : hullCompat.filter(
                (w) =>
                  !HB.Factions ||
                  HB.Factions.isWeaponAllowedForFaction(fid, w.id, mount.size)
              );

        this.elInspectorWeapons.innerHTML = '';
        this.elInspectorWeapons.classList.toggle('secbank-fullwidth', isLinkedSecBank || isRoleLockedMount);
        this.elInspectorWeapons.classList.toggle(
          'medium-list',
          !isLinkedSecBank && !isRoleLockedMount && (isMedium || isLarge)
        );
        this.elInspectorWeapons.classList.toggle(
          'cols-2-medium',
          Boolean(!isLinkedSecBank && !isRoleLockedMount && isMedium && shipDef.usesSecondaryCapacitor)
        );

        const buildGroup = (title, headerClass, list) => {
          if (!list || list.length === 0) return null;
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
            const isEquipped = cfg.weaponId === w.id;
            btn.className =
              'picker-option' +
              (isEquipped ? ` selected-mount-weapon grp-${cfg.group}` : '');
            btn.dataset.weaponId = w.id;
            btn.title = `${w.name} — ${w.summary}`;
            const displayName = w.name.replace(/^MK-I+\s+/i, '');
            const statsLabel = this._formatPickerStats(w, shipDef);
            const roleLabel = w.roleLabel;

            btn.innerHTML = `
              <div class="picker-opt-top">
                <span class="picker-opt-name">
                  <span class="weapon-swatch" style="background:${w.color}"></span>
                  <span>${displayName}</span>
                  ${this._getFamilyBadgeHtml(w)}
                </span>
                <span class="picker-opt-stats">${statsLabel}</span>
              </div>
              <div class="picker-opt-meta">
                <span class="picker-opt-role">${roleLabel}</span>
                <span class="picker-opt-range">${this._formatRangeLabel(w, shipDef)}</span>
              </div>
            `;

            btn.addEventListener('mouseenter', () => {
              this.inspectedWarshipWeaponId = w.id;
              this.previewWeaponId = w.id;
              this._renderWeaponDetailFooter(this.elWarshipWeaponDetail, w.id, shipDef);
              this.redrawWarshipBlueprint();
            });
            btn.addEventListener('focus', () => {
              this.inspectedWarshipWeaponId = w.id;
              this.previewWeaponId = w.id;
              this._renderWeaponDetailFooter(this.elWarshipWeaponDetail, w.id, shipDef);
              this.redrawWarshipBlueprint();
            });
            btn.addEventListener('click', () => {
              this.inspectedWarshipWeaponId = w.id;
              this.previewWeaponId = null;
              const patch = isLinkedSecBank
                ? { weaponId: w.id, group: 'secondary_bank' }
                : isRoleLockedPrimary
                  ? { weaponId: w.id, group: 'primary' }
                  : isRoleLockedTactical
                    ? { weaponId: w.id, group: 'secondary' }
                    : { weaponId: w.id };
              this._applyWarshipMountChange(mount.id, patch);
            });
            listEl.appendChild(btn);
          });

          grp.appendChild(listEl);
          return grp;
        };

        if (isLinkedSecBank) {
          const secGroup = buildGroup('SECONDARY BANK · MMB / SPACE', 'group-secbank', compat);
          if (secGroup) this.elInspectorWeapons.appendChild(secGroup);
        } else if (isLarge) {
          const capMainList = compat.filter((w) => w.capitalSlot === 'primary' || getWeaponSfbRole(w) === 'heavy');
          const capTacList = compat.filter((w) => w.capitalSlot === 'secondary' || getWeaponSfbRole(w) === 'tactical');
          const groups = isRoleLockedPrimary
            ? [buildGroup('CAPITAL MAIN BATTERY · LMB', 'group-heavy', capMainList)]
            : isRoleLockedTactical
              ? [buildGroup('CAPITAL SPECIAL · RMB', 'group-tactical', capTacList)]
              : [
                  buildGroup('CAPITAL MAIN BATTERY · LMB', 'group-heavy', capMainList),
                  buildGroup('CAPITAL SPECIAL · RMB', 'group-tactical', capTacList)
                ];
          groups.forEach((el) => {
            if (el) this.elInspectorWeapons.appendChild(el);
          });
        } else if (isMedium) {
          const heavyList = compat.filter((w) => getWeaponSfbRole(w) === 'heavy');
          const tacList = compat.filter((w) => {
            const r = getWeaponSfbRole(w);
            return r === 'tactical' || r === 'ion';
          });
          const steadyPdList = shipDef.usesSecondaryCapacitor
            ? []
            : compat.filter((w) => {
                const r = getWeaponSfbRole(w);
                return r === 'steady' || r === 'pd';
              });
          const groups = isRoleLockedPrimary
            ? [buildGroup('MAIN BATTERY · LMB', 'group-heavy', heavyList)]
            : isRoleLockedTactical
              ? [buildGroup('TACTICAL & STRIKE · RMB', 'group-tactical', tacList)]
              : [
                  buildGroup('MAIN BATTERY · LMB', 'group-heavy', heavyList),
                  buildGroup('TACTICAL & STRIKE · RMB', 'group-tactical', tacList),
                  buildGroup('STEADY & PD · AUTO', 'group-steady', steadyPdList)
                ];
          groups.forEach((el) => {
            if (el) this.elInspectorWeapons.appendChild(el);
          });
        } else {
          const steadyIonList = compat.filter((w) => {
            const r = getWeaponSfbRole(w);
            return r === 'steady' || r === 'ion' || r === 'pd';
          });
          const strikeTacList = compat.filter((w) => {
            const r = getWeaponSfbRole(w);
            return r === 'heavy' || r === 'tactical';
          });
          const groups = isRoleLockedPrimary
            ? [buildGroup('NOSE GUN · LMB', 'group-steady', steadyIonList)]
            : isRoleLockedTactical
              ? [buildGroup('STRIKE ORDNANCE · RMB', 'group-heavy', strikeTacList)]
              : [
                  buildGroup('DIRECT GUNS · LMB', 'group-steady', steadyIonList),
                  buildGroup('STRIKE ORDNANCE · RMB', 'group-heavy', strikeTacList)
                ];
          groups.forEach((el) => {
            if (el) this.elInspectorWeapons.appendChild(el);
          });
        }
      }

      this._renderWeaponDetailFooter(this.elWarshipWeaponDetail, cfg.weaponId, shipDef);
      this._renderWeaponsReactorLoad();
    }

    _applyCorvetteMountChange(mountId, patch) {
      this._applyWarshipMountChange(mountId, patch);
    }

    _applyWarshipMountChange(mountId, patch) {
      const hullId = this._isWarshipHull() ? this._getActivePlayerHullId() : 'corvette_mk1';
      const shipDef = HB.Data.getShipDef(hullId);
      const mountsMap = this._getActiveWarshipMountsMap(hullId);
      const mount = (shipDef.mounts || []).find((m) => m.id === mountId);
      if (!mount) return;
      this.previewWeaponId = null;

      if (shipDef.usesSecondaryCapacitor && mount.linkedBank) {
        const nextWeaponId = patch.weaponId || (mountsMap[mountId] && mountsMap[mountId].weaponId) || mount.defaultWeapon;
        (shipDef.mounts || []).forEach((m) => {
          if (m.linkedBank) {
            mountsMap[m.id] = { weaponId: nextWeaponId, group: 'secondary_bank' };
          }
        });
      } else if (this.batteryEditMode) {
        const activeBat = this._getBatteryForMount(shipDef, mount);
        const targets = activeBat ? activeBat.mounts : [mount];
        for (let ti = 0; ti < targets.length; ti++) {
          const tm = targets[ti];
          const tCur = mountsMap[tm.id] || {
            weaponId: tm.defaultWeapon,
            group: tm.defaultGroup
          };
          mountsMap[tm.id] = Object.assign({}, tCur, patch);
        }
      } else {
        const cur = mountsMap[mountId] || {
          weaponId: mount.defaultWeapon,
          group: mount.defaultGroup
        };
        mountsMap[mountId] = Object.assign({}, cur, patch);

        if (this.mirrorPairs && mount.pairId) {
          const pairMount = (shipDef.mounts || []).find((m) => m.id === mount.pairId);
          if (pairMount) {
            const pCur = mountsMap[pairMount.id] || {
              weaponId: pairMount.defaultWeapon,
              group: pairMount.defaultGroup
            };
            mountsMap[pairMount.id] = Object.assign({}, pCur, patch);
          }
        }
      }

      this._setWarshipPresetState(hullId, 'custom', null);

      this._renderWarshipPresetSelects(hullId);
      this._renderMountInspector();
      this._renderWeaponsReactorLoad();
      this.redrawWarshipBlueprint();
      this._renderMissionReadiness();

      const copy = {};
      Object.keys(mountsMap).forEach((k) => {
        copy[k] = Object.assign({}, mountsMap[k]);
      });
      this._emitWarshipMountsUpdate(hullId, copy, 'custom');
    }

    /** Initialize the entire 3-Tab Command Deck Pre-Round UI */
    initLoadoutPicker(initialConfigOrPrimary, secondaryOrCallbacks, enemyPresetLegacy, subsLegacy, cbsLegacy) {
      let cfg;
      let cbs;
      if (initialConfigOrPrimary && typeof initialConfigOrPrimary === 'object') {
        cfg = initialConfigOrPrimary;
        cbs = secondaryOrCallbacks || {};
      } else {
        cfg = {
          matchupMode: 'fighter_1v1',
          primary: initialConfigOrPrimary || 'ballistic_stream',
          secondary: secondaryOrCallbacks || 'dumbfire_rocket',
          enemyPreset: enemyPresetLegacy || 'random',
          enemyCorvettePreset: 'random',
          enemyFrigatePreset: 'random',
          subsystems: subsLegacy || null,
          corvettePreset: 'escort_flak',
          corvetteMounts: HB.Data.cloneCorvettePresetMounts('escort_flak'),
          autoSafetyFloor: 0.25
        };
        cbs = cbsLegacy || {};
      }
      this.callbacks = cbs;

      this.gameMode = cfg.gameMode || 'skirmish';
      this.arenaMode = cfg.arenaMode || 'asteroids';
      this.playerFaction = cfg.playerFaction || 'treaty';
      this.enemyFaction = cfg.enemyFaction || 'concord';
      this.unionPresence = cfg.unionPresence || 'none';
      this.unlockAllWeapons = Boolean(cfg.unlockAllWeapons);
      this.convoySide = cfg.convoySide || 'escort';
      this.convoyHull = cfg.convoyHull || 'corvette_mk1';
      this.convoyDuration = cfg.convoyDuration || '3m';
      this.convoyArena = cfg.convoyArena || 'asteroids';
      this.siegeSide = cfg.siegeSide || 'defense';
      this.siegeDuration = cfg.siegeDuration || '3m';
      this.survivalMode = cfg.survivalMode || 'gauntlet';
      this.survivalIntensity = cfg.survivalIntensity || 'standard';
      this.allyAiDifficulty = cfg.allyAiDifficulty || 'veteran';
      this.enemyAiDifficulty = cfg.enemyAiDifficulty || cfg.aiDifficulty || 'veteran';
      this.aiDifficulty = this.enemyAiDifficulty;

      const presetFallback =
        LEGACY_MATCHUP_PRESETS[cfg.matchupMode] || LEGACY_MATCHUP_PRESETS.fighter_1v1;
      this.playerShipClass = this._normalizeShipClass(
        cfg.playerShipClass || presetFallback.playerShipClass
      );
      if (cfg.allyFleet && typeof cfg.allyFleet === 'object') {
        this.allyFleet = normalizeFleetMap(cfg.allyFleet, ALLY_FLEET_MAX, false);
      } else if (cfg.allyWingmenCount !== undefined) {
        this.allyFleet = normalizeFleetMap(
          { fighter_mk1: cfg.allyWingmenCount, corvette_mk1: 0, frigate_mk1: 0 },
          ALLY_FLEET_MAX,
          false
        );
      } else {
        this.allyFleet = normalizeFleetMap(presetFallback.allyFleet, ALLY_FLEET_MAX, false);
      }

      if (cfg.enemyFleet && typeof cfg.enemyFleet === 'object') {
        this.enemyFleet = normalizeFleetMap(cfg.enemyFleet, ENEMY_FLEET_MAX, true, 'fighter_mk1');
      } else if (cfg.enemyShipClass || cfg.enemyCount !== undefined) {
        const cls = this._normalizeShipClass(cfg.enemyShipClass || 'fighter_mk1');
        const map = { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 0 };
        map[cls] = cfg.enemyCount !== undefined ? cfg.enemyCount : 1;
        this.enemyFleet = normalizeFleetMap(map, ENEMY_FLEET_MAX, true, cls);
      } else {
        this.enemyFleet = normalizeFleetMap(presetFallback.enemyFleet, ENEMY_FLEET_MAX, true, 'fighter_mk1');
      }

      const sanitizeWeapon = HB.Data && typeof HB.Data.sanitizeWeaponForSlot === 'function'
        ? HB.Data.sanitizeWeaponForSlot
        : (wId) => wId;
      const sanitizeMountMap = (hullId, srcMap) => {
        const def = HB.Data && HB.Data.getShipDef ? HB.Data.getShipDef(hullId) : null;
        const mountDefs = (def && def.mounts) || [];
        const out = {};
        Object.keys(srcMap || {}).forEach((k) => {
          const entry = Object.assign({}, srcMap[k]);
          const mDef = mountDefs.find((m) => m.id === k);
          if (entry.weaponId) {
            entry.weaponId = sanitizeWeapon(
              entry.weaponId,
              mDef ? mDef.size : 'medium',
              entry.group || (mDef && mDef.defaultGroup) || 'primary',
              hullId
            );
          }
          out[k] = entry;
        });
        return out;
      };

      this.matchupMode = this._resolveMatchingPresetId(false) || 'custom';
      this.selectedPrimary = sanitizeWeapon(cfg.primary || 'ballistic_stream', 'small', 'primary');
      this.selectedSecondary = sanitizeWeapon(cfg.secondary || 'dumbfire_rocket', 'small', 'secondary');
      this.inspectedFighterWeaponId = this.selectedPrimary;

      this.enemyPreset = cfg.enemyPreset || 'random';
      this.enemyCorvettePreset = cfg.enemyCorvettePreset || 'random';
      this.enemyFrigatePreset = cfg.enemyFrigatePreset || 'random';
      this.enemyDestroyerPreset = cfg.enemyDestroyerPreset || 'random';
      this.enemyCruiserPreset = cfg.enemyCruiserPreset || 'random';

      this.selectedSubsystems = HB.Data.normalizeSubsystems
        ? HB.Data.normalizeSubsystems(cfg.subsystems, this.playerFaction)
        : { shield: 'standard', engine: 'balanced', armor: 'standard', targeting: 'standard' };
      this.corvettePreset = cfg.corvettePreset || 'escort_flak';
      const srcMounts = cfg.corvetteMounts || HB.Data.cloneCorvettePresetMounts(this.corvettePreset);
      this.corvetteMounts = sanitizeMountMap('corvette_mk1', srcMounts);
      this.frigatePreset = cfg.frigatePreset || 'broadside_brawler';
      const srcFrigMounts =
        cfg.frigateMounts ||
        (HB.Data.cloneFrigatePresetMounts ? HB.Data.cloneFrigatePresetMounts(this.frigatePreset) : {});
      this.frigateMounts = sanitizeMountMap('frigate_mk1', srcFrigMounts);
      this.destroyerPreset = cfg.destroyerPreset || 'ghost_sub';
      const srcDestMounts =
        cfg.destroyerMounts ||
        (HB.Data.cloneDestroyerPresetMounts ? HB.Data.cloneDestroyerPresetMounts(this.destroyerPreset) : {});
      this.destroyerMounts = sanitizeMountMap('destroyer_mk1', srcDestMounts);
      this.cruiserPreset = cfg.cruiserPreset || 'line_breaker';
      const srcCruisMounts =
        cfg.cruiserMounts ||
        (HB.Data.cloneCruiserPresetMounts ? HB.Data.cloneCruiserPresetMounts(this.cruiserPreset) : {});
      this.cruiserMounts = sanitizeMountMap('cruiser_mk1', srcCruisMounts);
      this.bomberPreset = cfg.bomberPreset || 'torpedo_striker';
      const srcBomberMounts =
        cfg.bomberMounts ||
        (HB.Data.cloneBomberPresetMounts ? HB.Data.cloneBomberPresetMounts(this.bomberPreset) : {});
      this.bomberMounts = sanitizeMountMap('bomber_mk1', srcBomberMounts);
      this.autoSafetyFloor = cfg.autoSafetyFloor !== undefined ? cfg.autoSafetyFloor : 0.25;

      // 0. Command Deck Tab Navigation + ? GUIDE Popover
      if (this.elCommandTabs && !this._tabsBound) {
        const tabs = this.elCommandTabs.querySelectorAll('.cmd-tab');
        tabs.forEach((tab) => {
          tab.addEventListener('click', () => {
            this.setActiveTab(tab.dataset.tab);
          });
        });

        const navBtns = document.querySelectorAll('[data-goto-tab]');
        navBtns.forEach((btn) => {
          btn.addEventListener('click', () => {
            this.setActiveTab(btn.dataset.gotoTab);
          });
        });

        if (this.elBtnGuide) {
          this.elBtnGuide.addEventListener('click', (e) => {
            e.stopPropagation();
            this.setGuideOpen(!this.guideOpen);
          });
        }
        if (this.elBtnCloseGuide) {
          this.elBtnCloseGuide.addEventListener('click', (e) => {
            e.stopPropagation();
            this.setGuideOpen(false);
          });
        }
        document.addEventListener('click', (e) => {
          if (
            this.guideOpen &&
            this.elGuidePopover &&
            !this.elGuidePopover.contains(e.target) &&
            (!this.elBtnGuide || !this.elBtnGuide.contains(e.target))
          ) {
            this.setGuideOpen(false);
          }
        });
        document.addEventListener('keydown', (e) => {
          if (this.guideOpen && e.code === 'Escape') {
            this.setGuideOpen(false);
          }
        });
        this._tabsBound = true;
      }

      // 1. Unified Mission Picker (Skirmish | Convoy Escort | Orbital Siege | Last Stand)
      if (this.elPickerMissionType && !this._missionTypeBound) {
        const cards = this.elPickerMissionType.querySelectorAll('.mode-card');
        cards.forEach((card) => {
          card.addEventListener('click', () => {
            const m = card.dataset.mission;
            if (m === 'convoy' || m === 'convoy_escort' || m === 'convoy_raid') {
              this.gameMode = 'convoy';
              if (m === 'convoy_raid') this.convoySide = 'raid';
              else if (m === 'convoy_escort') this.convoySide = 'escort';
              this.convoyHull = this.playerShipClass;
              this.convoyArena = this.arenaMode === 'planet' ? 'planet' : 'asteroids';
              if (cbs.onPickConvoyHull) cbs.onPickConvoyHull(this.convoyHull);
              if (cbs.onPickConvoySide) cbs.onPickConvoySide(this.convoySide);
              if (cbs.onPickConvoyArena) cbs.onPickConvoyArena(this.convoyArena);
              if (cbs.onPickGameMode) cbs.onPickGameMode('convoy');
            } else if (m === 'siege') {
              this.gameMode = 'siege';
              if (cbs.onPickGameMode) cbs.onPickGameMode('siege');
            } else if (m === 'survival') {
              this.gameMode = 'survival';
              if (cbs.onPickGameMode) cbs.onPickGameMode('survival');
            } else {
              this.gameMode = 'skirmish';
              if (cbs.onPickGameMode) cbs.onPickGameMode('skirmish');
            }
            this._syncMatchupModeUI();
          });
        });
        this._missionTypeBound = true;
      }

      if (this.elPickerSiegeSide && !this._siegeSideBound) {
        const btns = this.elPickerSiegeSide.querySelectorAll('.seg-btn');
        btns.forEach((btn) => {
          btn.classList.toggle('selected', btn.dataset.siegeSide === this.siegeSide);
          btn.addEventListener('click', () => {
            this.siegeSide = btn.dataset.siegeSide === 'offense' ? 'offense' : 'defense';
            if (cbs.onPickSiegeSide) cbs.onPickSiegeSide(this.siegeSide);
            this._syncMatchupModeUI();
          });
        });
        this._siegeSideBound = true;
      }

      if (this.elPickerSiegeDuration && !this._siegeDurationBound) {
        const btns = this.elPickerSiegeDuration.querySelectorAll('.seg-btn');
        btns.forEach((btn) => {
          btn.classList.toggle('selected', btn.dataset.siegeDuration === this.siegeDuration);
          btn.addEventListener('click', () => {
            this.siegeDuration = btn.dataset.siegeDuration === '5m' ? '5m' : '3m';
            if (cbs.onPickSiegeDuration) cbs.onPickSiegeDuration(this.siegeDuration);
            this._syncMatchupModeUI();
          });
        });
        this._siegeDurationBound = true;
      }

      if (this.elPickerSurvivalMode && !this._survivalModeBound) {
        const btns = this.elPickerSurvivalMode.querySelectorAll('.seg-btn');
        btns.forEach((btn) => {
          btn.classList.toggle('selected', btn.dataset.survivalMode === this.survivalMode);
          btn.addEventListener('click', () => {
            this.survivalMode = btn.dataset.survivalMode === 'endless' ? 'endless' : 'gauntlet';
            if (cbs.onPickSurvivalMode) cbs.onPickSurvivalMode(this.survivalMode);
            this._syncMatchupModeUI();
          });
        });
        this._survivalModeBound = true;
      }

      if (this.elPickerSurvivalIntensity && !this._survivalIntensityBound) {
        const btns = this.elPickerSurvivalIntensity.querySelectorAll('.seg-btn');
        btns.forEach((btn) => {
          btn.classList.toggle('selected', btn.dataset.survivalIntensity === this.survivalIntensity);
          btn.addEventListener('click', () => {
            this.survivalIntensity = btn.dataset.survivalIntensity === 'brutal' ? 'brutal' : 'standard';
            if (cbs.onPickSurvivalIntensity) cbs.onPickSurvivalIntensity(this.survivalIntensity);
            this._syncMatchupModeUI();
          });
        });
        this._survivalIntensityBound = true;
      }

      if (this.elPickerConvoySide && !this._convoySideBound) {
        const btns = this.elPickerConvoySide.querySelectorAll('.seg-btn, .convoy-card');
        btns.forEach((btn) => {
          btn.classList.toggle('selected', btn.dataset.convoySide === this.convoySide);
          btn.addEventListener('click', () => {
            this.convoySide = btn.dataset.convoySide === 'raid' ? 'raid' : 'escort';
            if (cbs.onPickConvoySide) cbs.onPickConvoySide(this.convoySide);
            this._syncMatchupModeUI();
          });
        });
        this._convoySideBound = true;
      }

      if (this.elPickerGameMode) {
        const cards = this.elPickerGameMode.querySelectorAll('.mode-card');
        cards.forEach((card) => {
          card.classList.toggle('selected', card.dataset.gameMode === this.gameMode);
          card.addEventListener('click', () => {
            this.gameMode = card.dataset.gameMode;
            cards.forEach((c) => c.classList.toggle('selected', c === card));
            this._syncMatchupModeUI();
            if (cbs.onPickGameMode) cbs.onPickGameMode(this.gameMode);
          });
        });
      }

      // 2. Unified Fleet Matchup: Quick Presets + Piloted Flagship + Allied & Enemy Steppers
      if (this.elPickerQuickPresets && !this._forceBuilderBound) {
        const presetBtns = this.elPickerQuickPresets.querySelectorAll('.preset-pill, .quick-preset-btn');
        presetBtns.forEach((btn) => {
          btn.addEventListener('click', () => {
            const p = FORCE_QUICK_PRESETS[btn.dataset.preset];
            if (!p) return;
            this.playerShipClass = p.playerShipClass;
            this.convoyHull = p.playerShipClass;
            this.allyFleet = normalizeFleetMap(p.allyFleet, ALLY_FLEET_MAX, false);
            this.enemyFleet = normalizeFleetMap(p.enemyFleet, ENEMY_FLEET_MAX, true, 'corvette_mk1');
            if (cbs.onPickConvoyHull) cbs.onPickConvoyHull(this.convoyHull);
            this._notifyForceChanged();
          });
        });
      }

      if (this.elPickerPlayerHull && !this._forceBuilderBound) {
        const hullCards = this.elPickerPlayerHull.querySelectorAll('.flagship-pill, .ship-class-card');
        hullCards.forEach((card) => {
          card.addEventListener('click', () => {
            const prevHull = this.playerShipClass;
            const nextHull = this._normalizeShipClass(card.dataset.hull);
            if (
              this.gameMode === 'skirmish' &&
              nextHull !== prevHull &&
              sumFleetMap(this.allyFleet) === 0 &&
              sumFleetMap(this.enemyFleet) === 1 &&
              (this.enemyFleet[prevHull] || 0) === 1
            ) {
              this.enemyFleet = {
                fighter_mk1: 0,
                bomber_mk1: 0,
                corvette_mk1: 0,
                frigate_mk1: 0,
                destroyer_mk1: 0,
                cruiser_mk1: 0
              };
              this.enemyFleet[nextHull] = 1;
            }
            this.playerShipClass = nextHull;
            this.convoyHull = nextHull;
            if (cbs.onPickConvoyHull) cbs.onPickConvoyHull(nextHull);
            this._notifyForceChanged();
          });
        });
      }

      if (this.elPickerAllyFleet && !this._forceBuilderBound) {
        const stepBtns = this.elPickerAllyFleet.querySelectorAll('.stepper-btn');
        stepBtns.forEach((btn) => {
          btn.addEventListener('click', () => {
            if (btn.disabled) return;
            const hull = this._normalizeShipClass(btn.dataset.hull);
            const delta = parseInt(btn.dataset.delta, 10) || 0;
            const maxVal = ALLY_FLEET_MAX[hull] || 0;
            const cur = this.allyFleet[hull] || 0;
            const next = HB.Math.clamp(cur + delta, 0, maxVal);
            if (next === cur) return;
            this.allyFleet[hull] = next;
            this._notifyForceChanged();
          });
        });
      }

      if (this.elBtnResetAllies && !this._forceBuilderBound) {
        this.elBtnResetAllies.addEventListener('click', () => {
          this.allyFleet = {
            fighter_mk1: 0,
            bomber_mk1: 0,
            corvette_mk1: 0,
            frigate_mk1: 0,
            destroyer_mk1: 0,
            cruiser_mk1: 0
          };
          this._notifyForceChanged();
        });
      }

      if (this.elPickerEnemyFleet && !this._forceBuilderBound) {
        const stepBtns = this.elPickerEnemyFleet.querySelectorAll('.stepper-btn');
        stepBtns.forEach((btn) => {
          btn.addEventListener('click', () => {
            if (btn.disabled) return;
            const hull = this._normalizeShipClass(btn.dataset.hull);
            const delta = parseInt(btn.dataset.delta, 10) || 0;
            const maxVal = ENEMY_FLEET_MAX[hull] || 0;
            const cur = this.enemyFleet[hull] || 0;
            const totalBefore = sumFleetMap(this.enemyFleet);
            if (delta < 0 && totalBefore <= 1) return;
            const next = HB.Math.clamp(cur + delta, 0, maxVal);
            if (next === cur) return;
            this.enemyFleet[hull] = next;
            this._notifyForceChanged();
          });
        });
      }

      this._forceBuilderBound = true;

      // 3. Shared Sector Environment Selector (applies cleanly to both Skirmish & Convoy)
      if (this.elPickerArena && !this._arenaBound) {
        const btns = this.elPickerArena.querySelectorAll('.seg-btn');
        btns.forEach((btn) => {
          btn.classList.toggle('selected', btn.dataset.arena === this.arenaMode);
          btn.addEventListener('click', () => {
            if (btn.disabled) return;
            const chosen = btn.dataset.arena;
            this.arenaMode = chosen;
            if (chosen === 'planet' || chosen === 'asteroids') {
              this.convoyArena = chosen;
              if (cbs.onPickConvoyArena) cbs.onPickConvoyArena(this.convoyArena);
            }
            if (cbs.onPickArena) cbs.onPickArena(this.arenaMode);
            this._syncMatchupModeUI();
          });
        });
        this._arenaBound = true;
      }

      if (this.elSelectEnemyPreset && !this._enemySelectBound) {
        this.elSelectEnemyPreset.addEventListener('change', () => {
          const val = this.elSelectEnemyPreset.value || 'random';
          const enemyKind = this._getEnemyForceKind();
          if (enemyKind === 'cruiser') {
            this.enemyCruiserPreset = val;
            if (this.callbacks.onPickEnemyCruiserPreset) {
              this.callbacks.onPickEnemyCruiserPreset(val);
            }
          } else if (enemyKind === 'destroyer') {
            this.enemyDestroyerPreset = val;
            if (this.callbacks.onPickEnemyDestroyerPreset) {
              this.callbacks.onPickEnemyDestroyerPreset(val);
            }
          } else if (enemyKind === 'frigate') {
            this.enemyFrigatePreset = val;
            if (this.callbacks.onPickEnemyFrigatePreset) {
              this.callbacks.onPickEnemyFrigatePreset(val);
            }
          } else if (enemyKind === 'corvette') {
            this.enemyCorvettePreset = val;
            if (this.callbacks.onPickEnemyCorvettePreset) {
              this.callbacks.onPickEnemyCorvettePreset(val);
            }
          } else if (enemyKind === 'bomber') {
            this.enemyBomberPreset = val;
            if (this.callbacks.onPickEnemyPreset) {
              this.callbacks.onPickEnemyPreset(val);
            }
          } else {
            this.enemyPreset = val;
            if (this.callbacks.onPickEnemyPreset) {
              this.callbacks.onPickEnemyPreset(val);
            }
          }
        });
        this._enemySelectBound = true;
      }

      // Convoy Route Duration toggle (3m Quick | 10m Full)
      if (this.elPickerConvoyDuration && !this._convoyDurBound) {
        const btns = this.elPickerConvoyDuration.querySelectorAll('.seg-btn, .convoy-card');
        btns.forEach((btn) => {
          btn.classList.toggle('selected', btn.dataset.convoyDuration === this.convoyDuration);
          btn.addEventListener('click', () => {
            this.convoyDuration = btn.dataset.convoyDuration;
            btns.forEach((b) => b.classList.toggle('selected', b === btn));
            this._syncMatchupModeUI();
            if (cbs.onPickConvoyDuration) cbs.onPickConvoyDuration(this.convoyDuration);
          });
        });
        this._convoyDurBound = true;
      }

      if (this.elPickerAllyAiDifficulty && !this._allyAiDifficultyBound) {
        const btns = this.elPickerAllyAiDifficulty.querySelectorAll('.seg-btn');
        btns.forEach((btn) => {
          btn.classList.toggle('selected', btn.dataset.difficulty === this.allyAiDifficulty);
          btn.addEventListener('click', () => {
            const diff = btn.dataset.difficulty || 'veteran';
            this.allyAiDifficulty = diff;
            btns.forEach((b) => b.classList.toggle('selected', b === btn));
            if (cbs.onPickAllyAiDifficulty) cbs.onPickAllyAiDifficulty(diff);
          });
        });
        this._allyAiDifficultyBound = true;
      }

      if (this.elPickerEnemyAiDifficulty && !this._enemyAiDifficultyBound) {
        const btns = this.elPickerEnemyAiDifficulty.querySelectorAll('.seg-btn');
        btns.forEach((btn) => {
          btn.classList.toggle('selected', btn.dataset.difficulty === this.enemyAiDifficulty);
          btn.addEventListener('click', () => {
            const diff = btn.dataset.difficulty || 'veteran';
            this.enemyAiDifficulty = diff;
            this.aiDifficulty = diff;
            btns.forEach((b) => b.classList.toggle('selected', b === btn));
            if (cbs.onPickEnemyAiDifficulty) cbs.onPickEnemyAiDifficulty(diff);
            else if (cbs.onPickAiDifficulty) cbs.onPickAiDifficulty(diff);
          });
        });
        this._enemyAiDifficultyBound = true;
      }

      // 4. Quick Warship Preset <select> bindings (Tab 1 & Tab 2 stay synced)
      if (!this._presetSelectsBound) {
        const onPresetChange = (sel) => {
          if (!sel) return;
          sel.addEventListener('change', () => {
            this._applyWarshipPreset(sel.value);
          });
        };
        onPresetChange(this.elCorvettePresetSelect);
        onPresetChange(this.elMissionPresetSelect);
        this._presetSelectsBound = true;
      }

      // 5. Fighter Interactive Blueprint + Fighter-Legal Small Weapon Armory
      const smallWeapons = HB.Data.getWeaponsForMountSize('small').filter((w) => !w.excludeFromFighters);
      const gunWeapons = smallWeapons.filter((w) => {
        const r = getWeaponSfbRole(w);
        return r === 'steady' || r === 'pd' || r === 'ion';
      });
      const strikeWeapons = smallWeapons.filter((w) => {
        const r = getWeaponSfbRole(w);
        return r === 'heavy' || r === 'tactical';
      });

      const equipPrimary = (weaponId) => {
        this.selectedPrimary = weaponId;
        this.selectedFighterMountId = 'wing_port';
        this.inspectedFighterWeaponId = weaponId;
        this._syncWeaponSelectionUI();
        if (cbs.onPickPrimary) cbs.onPickPrimary(weaponId);
      };
      const equipSecondary = (weaponId) => {
        this.selectedSecondary = weaponId;
        this.selectedFighterMountId = 'wing_stbd';
        this.inspectedFighterWeaponId = weaponId;
        this._syncWeaponSelectionUI();
        if (cbs.onPickSecondary) cbs.onPickSecondary(weaponId);
      };

      if (this.elFighterBlueprint && !this._fighterBpBound) {
        const getFighterPt = (e) => {
          const rect = this.elFighterBlueprint.getBoundingClientRect();
          const lw = this.elFighterBlueprint._logicalW || this.elFighterBlueprint.width;
          const lh = this.elFighterBlueprint._logicalH || this.elFighterBlueprint.height;
          const sx = lw / Math.max(rect.width, 1);
          const sy = lh / Math.max(rect.height, 1);
          return { x: (e.clientX - rect.left) * sx, y: (e.clientY - rect.top) * sy };
        };
        this.elFighterBlueprint.addEventListener('mousemove', (e) => {
          const p = getFighterPt(e);
          const hit = this._getBlueprintMountAt(this.elFighterBlueprint, 'fighter_mk1', p.x, p.y);
          if (hit !== this.hoveredFighterMountId) {
            this.hoveredFighterMountId = hit;
            this.elFighterBlueprint.style.cursor = hit ? 'pointer' : 'crosshair';
            this.redrawFighterBlueprint();
          }
        });
        this.elFighterBlueprint.addEventListener('mouseleave', () => {
          if (this.hoveredFighterMountId !== null) {
            this.hoveredFighterMountId = null;
            this.redrawFighterBlueprint();
          }
        });
        this.elFighterBlueprint.addEventListener('click', (e) => {
          const p = getFighterPt(e);
          const hit = this._getBlueprintMountAt(this.elFighterBlueprint, 'fighter_mk1', p.x, p.y);
          if (hit) {
            this.selectedFighterMountId = hit;
            this.inspectedFighterWeaponId =
              hit === 'wing_stbd' ? this.selectedSecondary : this.selectedPrimary;
            this._renderWeaponDetailFooter(
              this.elFighterWeaponDetail,
              this.inspectedFighterWeaponId
            );
            this.redrawFighterBlueprint();
          }
        });
        this._fighterBpBound = true;
      }

      if (this.elWeaponArmory) {
        this.elWeaponArmory.innerHTML = '';
        this.weaponCardMap = {};

        if (!this._armoryContextBound) {
          this.elWeaponArmory.addEventListener('contextmenu', (e) => e.preventDefault());
          this._armoryContextBound = true;
        }

        const buildColumn = (title, headerClass, list, slotRole) => {
          const subgroup = document.createElement('div');
          subgroup.className = 'picker-subgroup';
          const header = document.createElement('div');
          header.className = `picker-subgroup-header ${headerClass}`;
          header.innerHTML = `<span>${title}</span><span>${list.length}</span>`;
          subgroup.appendChild(header);

          const listEl = document.createElement('div');
          listEl.className = 'picker-list';

          list.forEach((w) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'picker-option';
            btn.dataset.weaponId = w.id;
            btn.title = `${w.name} — ${w.summary}`;
            const displayName = w.name.replace(/^MK-I+\s+/i, '');
            btn.innerHTML = `
              <div class="picker-opt-top">
                <span class="picker-opt-name">
                  <span class="weapon-swatch" style="background:${w.color}"></span>
                  <span>${displayName}</span>
                  ${this._getFamilyBadgeHtml(w)}
                </span>
                <span class="picker-opt-right">
                  <span class="trigger-badges"></span>
                  <span class="picker-opt-stats">${this._formatPickerStats(w)}</span>
                </span>
              </div>
              <div class="picker-opt-meta">
                <span class="picker-opt-role">${w.roleLabel}</span>
                <span class="picker-opt-range">${this._formatRangeLabel(w)}</span>
              </div>
            `;
            const badgesEl = btn.querySelector('.trigger-badges');
            this.weaponCardMap[w.id] = { btn, badgesEl };

            btn.addEventListener('mouseenter', () => {
              this.inspectedFighterWeaponId = w.id;
              this._renderWeaponDetailFooter(this.elFighterWeaponDetail, w.id);
            });
            btn.addEventListener('focus', () => {
              this.inspectedFighterWeaponId = w.id;
              this._renderWeaponDetailFooter(this.elFighterWeaponDetail, w.id);
            });
            btn.addEventListener('click', () => {
              if (slotRole === 'secondary') equipSecondary(w.id);
              else equipPrimary(w.id);
            });
            btn.addEventListener('contextmenu', (e) => {
              e.preventDefault();
              e.stopPropagation();
              if (slotRole === 'secondary') equipSecondary(w.id);
              else equipPrimary(w.id);
            });
            listEl.appendChild(btn);
          });

          subgroup.appendChild(listEl);
          return subgroup;
        };

        this.elWeaponArmory.appendChild(
          buildColumn('DIRECT GUNS · LMB', 'group-steady', gunWeapons, 'primary')
        );
        this.elWeaponArmory.appendChild(
          buildColumn('STRIKE ORDNANCE · RMB', 'group-heavy', strikeWeapons, 'secondary')
        );
        this._syncWeaponSelectionUI();
      }

      // 6. Warship Blueprint Refit Controls (Mirror Toggle, AUTO Floor, Interactive Canvas, Channel Pills)
      if (this.elChkMirrorPairs) {
        this.elChkMirrorPairs.checked = this.mirrorPairs;
        this.elChkMirrorPairs.addEventListener('change', () => {
          this.mirrorPairs = Boolean(this.elChkMirrorPairs.checked);
          this._renderMountInspector();
          this.redrawWarshipBlueprint();
        });
      }

      const floorPills = document.querySelectorAll('.floor-pill');
      floorPills.forEach((pill) => {
        const val = parseFloat(pill.dataset.floor);
        pill.classList.toggle('selected', Math.abs(val - this.autoSafetyFloor) < 0.01);
        pill.addEventListener('click', () => {
          this.autoSafetyFloor = parseFloat(pill.dataset.floor);
          floorPills.forEach((p) => p.classList.toggle('selected', p === pill));
          if (cbs.onPickAutoFloor) cbs.onPickAutoFloor(this.autoSafetyFloor);
        });
      });

      if (this.elInspectorChannels) {
        const chPills = this.elInspectorChannels.querySelectorAll('.channel-pill');
        chPills.forEach((pill) => {
          pill.addEventListener('click', () => {
            this._applyWarshipMountChange(this.selectedMountId, { group: pill.dataset.group });
          });
        });
      }

      if (this.elBlueprintCanvas && !this._blueprintBound) {
        const getCanvasPt = (e) => {
          const rect = this.elBlueprintCanvas.getBoundingClientRect();
          const lw = this.elBlueprintCanvas._logicalW || this.elBlueprintCanvas.width;
          const lh = this.elBlueprintCanvas._logicalH || this.elBlueprintCanvas.height;
          const sx = lw / Math.max(rect.width, 1);
          const sy = lh / Math.max(rect.height, 1);
          return {
            x: (e.clientX - rect.left) * sx,
            y: (e.clientY - rect.top) * sy
          };
        };

        this.elBlueprintCanvas.addEventListener('mousemove', (e) => {
          const hullId = this._isWarshipHull() ? this._getActivePlayerHullId() : 'corvette_mk1';
          const pt = getCanvasPt(e);
          const hit = this._getBlueprintMountAt(this.elBlueprintCanvas, hullId, pt.x, pt.y);
          if (hit !== this.hoveredMountId) {
            this.hoveredMountId = hit;
            this.elBlueprintCanvas.style.cursor = hit ? 'pointer' : 'crosshair';
            this.redrawWarshipBlueprint();
          }
        });

        this.elBlueprintCanvas.addEventListener('mouseleave', () => {
          if (this.hoveredMountId !== null) {
            this.hoveredMountId = null;
            this.redrawWarshipBlueprint();
          }
        });

        this.elBlueprintCanvas.addEventListener('click', (e) => {
          const hullId = this._isWarshipHull() ? this._getActivePlayerHullId() : 'corvette_mk1';
          const pt = getCanvasPt(e);
          const hit = this._getBlueprintMountAt(this.elBlueprintCanvas, hullId, pt.x, pt.y);
          if (hit) {
            const shipDef = HB.Data.getShipDef(hullId);
            const hitMount = (shipDef.mounts || []).find((m) => m.id === hit);
            const bat = this._getBatteryForMount(shipDef, hitMount);
            // Clicking a specific turret in a multi-mount LMB battery lets power users customize per-mount!
            this.batteryEditMode = Boolean(
              (hitMount && hitMount.linkedBank) || !bat || bat.mounts.length <= 1
            );
            this.previewWeaponId = null;
            this.selectedMountId = hit;
            this.selectedMountByHull[hullId] = hit;
            this._renderMountInspector();
            this.redrawWarshipBlueprint();
          }
        });
        if (this.elInspectorWeapons) {
          this.elInspectorWeapons.addEventListener('mouseleave', () => {
            if (this.previewWeaponId !== null) {
              this.previewWeaponId = null;
              this.redrawWarshipBlueprint();
            }
          });
        }
        if (this.elBtnSyncBattery) {
          this.elBtnSyncBattery.addEventListener('click', () => {
            const hullId = this._isWarshipHull() ? this._getActivePlayerHullId() : 'corvette_mk1';
            const shipDef = HB.Data.getShipDef(hullId);
            const mountsMap = this._getActiveWarshipMountsMap(hullId);
            const mount = (shipDef.mounts || []).find((m) => m.id === this.selectedMountId);
            this.batteryEditMode = true;
            this.previewWeaponId = null;
            if (mount) {
              const cur = mountsMap[mount.id] || { weaponId: mount.defaultWeapon, group: mount.defaultGroup };
              this._applyWarshipMountChange(mount.id, { weaponId: cur.weaponId, group: cur.group });
            } else {
              this._renderMountInspector();
              this.redrawWarshipBlueprint();
            }
          });
        }
        this._blueprintBound = true;
      }

      // 7. Tab 3 Subsystems: 4 Spacious Sidegrade Groups (REACTOR, ENGINE, SHIELD, ARMOR)
      if (this.elPickerSubsystems && HB.Data.SUBSYSTEMS && HB.Data.SUBSYSTEM_ORDER) {
        this.elPickerSubsystems.innerHTML = '';
        this.subsystemGroupRefs = {};

        HB.Data.SUBSYSTEM_ORDER.forEach((slotId) => {
          const slotDef = HB.Data.SUBSYSTEMS[slotId];
          const groupCard = document.createElement('div');
          groupCard.className = 'subsystem-group-card';
          groupCard.dataset.subsystemSlot = slotId;

          const head = document.createElement('div');
          head.className = 'subsystem-group-head';
          head.innerHTML = `
            <span class="subsystem-group-label">${slotDef.label}</span>
            <span class="subsystem-active-tag"></span>
          `;
          const labelEl = head.querySelector('.subsystem-group-label');
          const activeTagEl = head.querySelector('.subsystem-active-tag');
          groupCard.appendChild(head);

          const optGrid = document.createElement('div');
          optGrid.className = 'subsystem-options-grid';
          optGrid.setAttribute('role', 'radiogroup');
          optGrid.setAttribute('aria-label', slotDef.label);

          const cards = [];
          slotDef.options.forEach((opt) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'subsystem-option-card';
            btn.dataset.slotId = slotId;
            btn.dataset.optionId = opt.id;
            btn.title = `${slotDef.label}: ${opt.name} — ${opt.summary}`;
            btn.innerHTML = `
              <span class="sub-opt-name">${opt.name}</span>
              <span class="sub-opt-pro">${opt.proText}</span>
              <span class="sub-opt-con">${opt.conText}</span>
            `;
            const nameEl = btn.querySelector('.sub-opt-name');
            const proEl = btn.querySelector('.sub-opt-pro');
            const conEl = btn.querySelector('.sub-opt-con');

            btn.addEventListener('click', () => {
              this.selectedSubsystems[slotId] = opt.id;
              this._syncSubsystemGroupUI(slotId);
              this._renderSubsystemsStatBars();
              this._renderWeaponsReactorLoad();
              this.redrawSubsystemsSchematic();
              this._renderMissionReadiness();
              this.redrawFighterBlueprint();
              if (cbs.onPickSubsystem) {
                cbs.onPickSubsystem(slotId, opt.id, Object.assign({}, this.selectedSubsystems));
              }
            });

            optGrid.appendChild(btn);
            cards.push({ optionId: opt.id, btn, nameEl, proEl, conEl });
          });

          groupCard.appendChild(optGrid);
          this.elPickerSubsystems.appendChild(groupCard);
          this.subsystemGroupRefs[slotId] = { groupCard, labelEl, activeTagEl, optGrid, cards };
        });
      }

      // Pass 1 & Pass 2 In-Battle Tactical HUD Button Bindings ([V] ARCS, [H] KEYS & 3-Key Allied Fleet Orders)
      if (!this._tacticalHudBound) {
        this._tacticalHudBound = true;
        if (this.elBtnToggleArcs) {
          this.elBtnToggleArcs.addEventListener('click', (e) => {
            e.stopPropagation();
            if (this.callbacks && this.callbacks.onToggleArcs) {
              this.callbacks.onToggleArcs();
            }
          });
        }
        if (this.elBtnToggleKeys) {
          this.elBtnToggleKeys.addEventListener('click', (e) => {
            e.stopPropagation();
            if (this.callbacks && this.callbacks.onToggleKeys) {
              this.callbacks.onToggleKeys();
            }
          });
        }
        if (this.elFleetOrderBtns && this.elFleetOrderBtns.length > 0) {
          this.elFleetOrderBtns.forEach((btn) => {
            btn.addEventListener('click', (e) => {
              e.stopPropagation();
              const order = btn.dataset.fleetOrder;
              if (order && this.callbacks && this.callbacks.onSetFleetOrder) {
                this.callbacks.onSetFleetOrder(order);
              }
            });
          });
        }
      }

      // 8. Aravel System 4-Faction Pickers, Aravel Union Presence & Faction Arsenal Filter
      if (!this._factionPickersBound) {
        if (this.elPickerPlayerFaction) {
          this.elPickerPlayerFaction.querySelectorAll('.faction-pill').forEach((btn) => {
            btn.addEventListener('click', () => {
              const fid = btn.dataset.faction || 'treaty';
              if (fid === this.playerFaction) return;
              this.playerFaction = fid;
              const f = HB.Factions ? HB.Factions.getFaction(fid) : null;
              if (f) {
                this.selectedSubsystems = HB.Data.normalizeSubsystems
                  ? HB.Data.normalizeSubsystems(f.defaultSubsystems, fid)
                  : Object.assign({}, f.defaultSubsystems);
                if (!this.unlockAllWeapons && f.defaultLoadouts) {
                  const matchPreset = (presetsMap, mountsObj) => {
                    if (!presetsMap || !mountsObj) return 'custom';
                    const pKeys = Object.keys(presetsMap);
                    const mKeys = Object.keys(mountsObj);
                    for (let pi = 0; pi < pKeys.length; pi++) {
                      const p = presetsMap[pKeys[pi]];
                      if (!p || !p.mounts) continue;
                      let exact = true;
                      for (let mi = 0; mi < mKeys.length; mi++) {
                        const mk = mKeys[mi];
                        const a = mountsObj[mk];
                        const b = p.mounts[mk];
                        if (!a || !b || a.weaponId !== b.weaponId || a.group !== b.group) {
                          exact = false;
                          break;
                        }
                      }
                      if (exact) return p.id;
                    }
                    return 'custom';
                  };
                  if (Array.isArray(f.defaultLoadouts.fighter_mk1)) {
                    this.selectedPrimary = f.defaultLoadouts.fighter_mk1[0];
                    this.selectedSecondary = f.defaultLoadouts.fighter_mk1[1];
                  }
                  if (f.defaultLoadouts.bomber_mk1) {
                    const outB = {};
                    Object.keys(f.defaultLoadouts.bomber_mk1).forEach((k) => {
                      const e = f.defaultLoadouts.bomber_mk1[k];
                      outB[k] = { weaponId: e.weapon, group: e.group };
                    });
                    this.bomberMounts = outB;
                    this.bomberPreset = matchPreset(HB.Data && HB.Data.BOMBER_PRESETS, outB);
                  }
                  if (f.defaultLoadouts.corvette_mk1) {
                    const outC = {};
                    Object.keys(f.defaultLoadouts.corvette_mk1).forEach((k) => {
                      const e = f.defaultLoadouts.corvette_mk1[k];
                      outC[k] = { weaponId: e.weapon, group: e.group };
                    });
                    this.corvetteMounts = outC;
                    this.corvettePreset = matchPreset(HB.Data && HB.Data.CORVETTE_PRESETS, outC);
                  }
                  if (f.defaultLoadouts.frigate_mk1) {
                    const outF = {};
                    Object.keys(f.defaultLoadouts.frigate_mk1).forEach((k) => {
                      const e = f.defaultLoadouts.frigate_mk1[k];
                      outF[k] = { weaponId: e.weapon, group: e.group };
                    });
                    this.frigateMounts = outF;
                    this.frigatePreset = matchPreset(HB.Data && HB.Data.FRIGATE_PRESETS, outF);
                  }
                  if (f.defaultLoadouts.destroyer_mk1) {
                    const outD = {};
                    Object.keys(f.defaultLoadouts.destroyer_mk1).forEach((k) => {
                      const e = f.defaultLoadouts.destroyer_mk1[k];
                      outD[k] = { weaponId: e.weapon, group: e.group };
                    });
                    this.destroyerMounts = outD;
                    this.destroyerPreset = matchPreset(HB.Data && HB.Data.DESTROYER_PRESETS, outD);
                  }
                  if (f.defaultLoadouts.cruiser_mk1) {
                    const outCr = {};
                    Object.keys(f.defaultLoadouts.cruiser_mk1).forEach((k) => {
                      const e = f.defaultLoadouts.cruiser_mk1[k];
                      outCr[k] = { weaponId: e.weapon, group: e.group };
                    });
                    this.cruiserMounts = outCr;
                    this.cruiserPreset = matchPreset(HB.Data && HB.Data.CRUISER_PRESETS, outCr);
                  }
                }
              }
              if (this.callbacks && this.callbacks.onPickPlayerFaction) {
                this.callbacks.onPickPlayerFaction(fid);
              }
              const activeHullId = this._getActivePlayerHullId();
              if (typeof this._renderWarshipPresetSelects === 'function') {
                this._renderWarshipPresetSelects(activeHullId);
              }
              this._renderLoadoutPresetCards('refit-presets-grid');
              this._renderLoadoutPresetCards('camp-ready-presets-grid');
              this._syncFactionPickersUI();
              this._syncForceBuilderUI();
              this._syncWeaponSelectionUI();
              this._renderMountInspector();
              this._syncAllSubsystemsUI();
              this.redrawAllBlueprints();
            });
          });
        }

        if (this.elPickerEnemyFaction) {
          this.elPickerEnemyFaction.querySelectorAll('.faction-pill').forEach((btn) => {
            btn.addEventListener('click', () => {
              const fid = btn.dataset.faction || 'concord';
              this.enemyFaction = fid;
              if (this.callbacks && this.callbacks.onPickEnemyFaction) {
                this.callbacks.onPickEnemyFaction(fid);
              }
              this._syncFactionPickersUI();
              this._renderFleetMatchupVisual();
            });
          });
        }

        if (this.elPickerUnionPresence) {
          this.elPickerUnionPresence.querySelectorAll('.seg-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
              const mode = btn.dataset.union || 'none';
              this.unionPresence = mode;
              if (this.callbacks && this.callbacks.onPickUnionPresence) {
                this.callbacks.onPickUnionPresence(mode);
              }
              this._syncFactionPickersUI();
            });
          });
        }

        if (this.elChkUnlockAllWeapons) {
          this.elChkUnlockAllWeapons.addEventListener('change', () => {
            this.unlockAllWeapons = Boolean(this.elChkUnlockAllWeapons.checked);
            if (this.callbacks && this.callbacks.onToggleUnlockAllWeapons) {
              this.callbacks.onToggleUnlockAllWeapons(this.unlockAllWeapons);
            }
            this._syncFactionPickersUI();
            this._renderMountInspector();
          });
        }

        this._factionPickersBound = true;
      }

      this._syncMatchupModeUI();
      this._syncFactionPickersUI();
      this.setActiveTab('mission');
    }

    /** Synchronize Player/Enemy Faction pills, Aravel Union presence, and Fighter Arsenal filtering */
    _syncFactionPickersUI() {
      const pFac = HB.Factions ? HB.Factions.getFaction(this.playerFaction) : null;
      const eFac = HB.Factions ? HB.Factions.getFaction(this.enemyFaction) : null;

      if (this.elPickerPlayerFaction) {
        this.elPickerPlayerFaction.querySelectorAll('.faction-pill').forEach((btn) => {
          const isSel = btn.dataset.faction === this.playerFaction;
          btn.classList.toggle('selected', isSel);
          btn.setAttribute('aria-checked', isSel ? 'true' : 'false');
        });
      }
      if (this.elPlayerFactionMeta && pFac) {
        const activeHullId = this._getActivePlayerHullId();
        const isStrikeHull = activeHullId === 'fighter_mk1' || activeHullId === 'bomber_mk1';
        if (isStrikeHull && HB.Data && typeof HB.Data.getShipDef === 'function') {
          const sDef = HB.Data.getShipDef(activeHullId);
          const hm = pFac.hullMods || {};
          const hp = Math.round((sDef.maxHull || 205) * (hm.maxHullMult || 1));
          const spd = Math.round((sDef.maxCruiseSpeed || 350) * (hm.maxCruiseSpeedMult || 1));
          const turnDeg = Math.round((sDef.turnRate || 2.5) * (hm.turnRateMult || 1) * HB.Math.RAD_TO_DEG);
          this.elPlayerFactionMeta.textContent = `${hp} HP · ${spd} m/s · ${turnDeg}°/s (No Shields)`;
        } else {
          this.elPlayerFactionMeta.textContent = `${pFac.reactorType} · ${pFac.shieldType}`;
        }
      }

      if (this.elPickerEnemyFaction) {
        this.elPickerEnemyFaction.querySelectorAll('.faction-pill').forEach((btn) => {
          const isSel = btn.dataset.faction === this.enemyFaction;
          btn.classList.toggle('selected', isSel);
          btn.setAttribute('aria-checked', isSel ? 'true' : 'false');
        });
      }
      if (this.elEnemyFactionMeta && eFac) {
        this.elEnemyFactionMeta.textContent = `${eFac.reactorType} · ${eFac.shieldType}`;
      }

      if (this.elPickerUnionPresence) {
        this.elPickerUnionPresence.querySelectorAll('.seg-btn').forEach((btn) => {
          const isSel = btn.dataset.union === this.unionPresence;
          btn.classList.toggle('selected', isSel);
          btn.setAttribute('aria-checked', isSel ? 'true' : 'false');
        });
      }

      if (this.elChkUnlockAllWeapons) {
        this.elChkUnlockAllWeapons.checked = Boolean(this.unlockAllWeapons);
      }
      if (this.elArsenalFilterLabel) {
        this.elArsenalFilterLabel.textContent = this.unlockAllWeapons
          ? 'ALL FACTIONS UNLOCKED'
          : `MIX ALL FACTIONS (${pFac ? pFac.shortName : 'FACTION'} ONLY)`;
      }

      // Filter Fighter Armory cards by active faction arsenal unless sandbox unlocked
      if (this.weaponCardMap) {
        const fid = this.playerFaction || 'treaty';
        Object.keys(this.weaponCardMap).forEach((wId) => {
          const entry = this.weaponCardMap[wId];
          if (!entry || !entry.btn) return;
          const isEquipped = wId === this.selectedPrimary || wId === this.selectedSecondary;
          const allowed =
            this.unlockAllWeapons ||
            isEquipped ||
            !HB.Factions ||
            HB.Factions.isWeaponAllowedForFaction(fid, wId, 'small');
          entry.btn.classList.toggle('hidden', !allowed);
        });
        const armoryGrid = document.getElementById('weapon-armory-grid');
        if (armoryGrid && typeof armoryGrid.querySelectorAll === 'function') {
          armoryGrid.querySelectorAll('.picker-subgroup').forEach((sg) => {
            const visibleCount = sg.querySelectorAll('.picker-option:not(.hidden)').length;
            const badge = sg.querySelector('.picker-subgroup-header span:last-child');
            if (badge) badge.textContent = String(visibleCount);
          });
        }
      }

      // Update topbar hull tag with faction prefix
      if (this.elTopbarHullTag && pFac) {
        const hullId = this._getActivePlayerHullId();
        const hullName = (pFac.shipNames && pFac.shipNames[hullId]) || 'Kestrel';
        const clsName =
          hullId === 'cruiser_mk1'
            ? 'CRUISER'
            : hullId === 'destroyer_mk1'
              ? 'DESTROYER'
              : hullId === 'frigate_mk1'
                ? 'FRIGATE'
                : hullId === 'corvette_mk1'
                  ? 'CORVETTE'
                  : hullId === 'bomber_mk1'
                    ? 'BOMBER'
                    : 'FIGHTER';
        this.elTopbarHullTag.textContent = `${pFac.shortName} · ${hullName.toUpperCase()} ${clsName}`;
      }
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
      const hasTurrets = Boolean(
        playerShip && typeof playerShip.hasTurrets === 'function' ? playerShip.hasTurrets() : isQuadPlayer
      );
      if (this.elBtnToggleArcs) {
        this.elBtnToggleArcs.classList.toggle('hidden', isQuadPlayer || !hasTurrets);
      }
      if (this.elCtrlV) {
        this.elCtrlV.classList.toggle('hidden', isQuadPlayer || !hasTurrets);
      }
      const hcgWarship = document.getElementById('hcg-body-warship');
      const hcgBomber = document.getElementById('hcg-body-bomber');
      const hcgStrike = document.getElementById('hcg-body-strike');
      const isBomberGuide = Boolean(isShieldFree && playerShip && playerShip.usesSecondaryCapacitor);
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
      if (this.elCtrlMmb) {
        this.elCtrlMmb.classList.toggle('hidden', !usesSecCap);
      }
      if (this.elCtrlT) {
        this.elCtrlT.classList.toggle('hidden', !isWarship || usesSecCap);
      }
      this.elWeaponSlots.classList.toggle('corvette-weapons-col', isWarship);

      if (isWarship) {
        const primarySlots = playerShip.weapons.filter((sl) => sl.controlGroup === 'primary');
        const secondarySlots = playerShip.weapons.filter((sl) => sl.controlGroup === 'secondary');
        const secBankSlots = playerShip.weapons.filter((sl) => sl.controlGroup === 'secondary_bank');
        const steadySlots = playerShip.weapons.filter((sl) => sl.controlGroup === 'steady');
        const autoSlots = playerShip.weapons.filter((sl) => sl.controlGroup === 'auto');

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

        const makeCompactWeaponTile = (hotkey, extraClass, summary, mirrored, silentArcStatus, splitLabels) => {
          const card = document.createElement('div');
          card.className = `weapon-slot slot-compact ${extraClass}${silentArcStatus ? ' slot-arc-silent' : ''}`;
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
            : `
            <div class="weapon-single-bar-wrap">
              <div class="weapon-cd-track compact-track">
                <div class="weapon-cd-fill"></div>
              </div>
            </div>`;
          card.innerHTML = `
            <div class="weapon-slot-top">
              <span class="weapon-hotkey">${hotkey}</span>
              <span class="weapon-cost">${mirrored || silentArcStatus ? '' : 'RDY'}</span>
            </div>
            <div class="weapon-name-row">
              <span class="weapon-name">${summary.name}</span>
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
          let tickMarksHtml = '';
          if (ticks > 1) {
            for (let t = 1; t < ticks; t++) {
              const pct = ((t / ticks) * 100).toFixed(2);
              tickMarksHtml += `<span class="sec-cap-tick" style="left:${pct}%"></span>`;
            }
          }
          const card = document.createElement('div');
          card.className = 'weapon-slot slot-compact slot-sec-cap-hud';
          card.id = 'hud-sec-cap-card';
          card.title = `${displayName} — Hold or tap MMB / Space to fire Secondary Capacitor Bank (${w && w.pdConeDeg ? w.pdConeDeg + '° PD cone' : 'Manual PD & Offense'})`;
          card.innerHTML = `
            <div class="weapon-slot-top">
              <span class="weapon-hotkey">MMB · SPC</span>
              <span class="weapon-cost sec-cap-pct">100%</span>
            </div>
            <div class="weapon-name-row">
              <span class="weapon-name">${displayName}</span>
            </div>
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
            cdFill: card.querySelector('.sec-cap-fill')
          };
        };

        const makeCompactPdPill = () => {
          const card = document.createElement('div');
          card.className = 'weapon-slot slot-auto-hud slot-pd-pill';
          card.innerHTML = `
            <span class="weapon-hotkey">[T] PD</span>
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
            cdFill: card.querySelector('.weapon-cd-fill')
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
        const pRef = makeCompactWeaponTile('LMB', '', pSummary, isMirroredBroadside, silentArcPrimary, pSplitLabels);
        const sRef = makeCompactWeaponTile('RMB', 'slot-secondary-hud', sSummary, false, false, null);
        const aRef = usesSecCap ? makeSecondaryCapacitorCard(secBankSlots) : makeCompactPdPill();

        if (!usesSecCap) {
          aRef.card.title = 'Click or press T to toggle AUTO Point-Defense turrets live';
          aRef.card.addEventListener('click', () => {
            if (this.callbacks.onToggleAutoLive) this.callbacks.onToggleAutoLive();
          });
        }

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
            : { ref: aRef, slots: autoSlots.length > 0 ? autoSlots : steadySlots, hasSteady: steadySlots.length > 0, isPdPill: true }
        };
        return;
      }

      // Fighter 2-Slot Dual-Trigger Cards
      const triggerLabels = ['LMB / SPACE', 'RMB / F'];
      playerShip.weapons.forEach((slot, idx) => {
        const w = slot.def;
        const card = document.createElement('div');
        const isHullWpn = w && w.damageType !== 'energy';
        card.className = `weapon-slot ${idx === 1 ? 'slot-secondary-hud' : ''} ${isHullWpn ? 'role-hull' : 'role-shield'}`;
        card.id = `weapon-slot-${idx + 1}`;
        const mineBadgeHtml = w.isMine
          ? `<span class="mine-cap-badge">MINES 0/${w.maxActiveMines || 3}</span>`
          : '';
        const initStatus = w.magSize > 0 ? `${w.magSize}/${w.magSize}` : 'RDY';
        card.innerHTML = `
          <div class="weapon-slot-top">
            <span class="weapon-hotkey">${triggerLabels[idx] || `SLOT ${idx + 1}`}</span>
            <span class="weapon-cost">${initStatus}</span>
          </div>
          <div class="weapon-name-row">
            <span class="weapon-name">${w.shortName}</span>
            ${this._getDamagePillHtml(w, true)}
          </div>
          <div class="weapon-role-row">
            <span class="weapon-role">${w.roleLabel}</span>
            ${mineBadgeHtml}
          </div>
          <div class="weapon-cd-track">
            <div class="weapon-cd-fill"></div>
          </div>
        `;
        this.elWeaponSlots.appendChild(card);
        this.weaponSlotRefs.push({
          card,
          costEl: card.querySelector('.weapon-cost'),
          cdFill: card.querySelector('.weapon-cd-fill'),
          mineBadge: card.querySelector('.mine-cap-badge')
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

    /** Phase 2 & Phase 3: Bind CampaignManager and interactive Aravel System Map controls */
    bindCampaignManager(campaignMgr) {
      this.campaign = campaignMgr;
      if (!this.campaign) return;
      const next = this.campaign.getNextMission();
      if (next && next.sectorId) {
        this.campaignSelectedSectorId = next.sectorId;
      }
      this._bindCampaignControls();
      this.syncCampaignUI();
    }

    setPlayerHullClass(hullId) {
      if (!hullId) return;
      this.playerShipClass = hullId;
      if (typeof this._syncMatchupModeUI === 'function') {
        this._syncMatchupModeUI();
      }
    }

    syncFromGameState(game) {
      if (!game) return;
      this.playerFaction = game.playerFaction || 'treaty';
      this.enemyFaction = game.enemyFaction || 'concord';
      this.unionPresence = game.unionPresence || 'none';
      this.playerShipClass = game.playerShipClass || 'fighter_mk1';
      if (typeof this._syncFactionPickersUI === 'function') this._syncFactionPickersUI();
      if (typeof this._syncMatchupModeUI === 'function') this._syncMatchupModeUI();
    }

    syncLandingScreen() {
      const hasSave = Boolean(this.campaign && this.campaign.hasActiveSave && this.campaign.hasActiveSave());
      const elPriTitle = document.getElementById('landing-primary-title');
      const elPriSub = document.getElementById('landing-primary-sub');
      const elCampTitle = document.getElementById('landing-campaign-title');
      const elReplay = document.getElementById('btn-landing-replay-test');

      if (hasSave && this.campaign) {
        const prof = this.campaign.getFactionProfile ? this.campaign.getFactionProfile() : null;
        const facName = prof ? prof.shortName : 'BELLAR TREATY';
        const cloneLbl = this.campaign.getCloneLabel ? this.campaign.getCloneLabel() : 'DECANT · MESH SYNC';
        const actNum = (this.campaign.state && this.campaign.state.act) || 1;
        if (elPriTitle) elPriTitle.textContent = 'CONTINUE CAMPAIGN';
        if (elPriSub) {
          elPriSub.textContent = `${facName} · ${cloneLbl} · ACT ${actNum}`;
          elPriSub.classList.remove('hidden');
        }
        if (elCampTitle) elCampTitle.textContent = 'NEW CAMPAIGN';
        if (elReplay) elReplay.classList.remove('hidden');
      } else {
        if (elPriTitle) elPriTitle.textContent = 'START APTITUDE TEST';
        if (elPriSub) {
          elPriSub.textContent = '';
          elPriSub.classList.add('hidden');
        }
        if (elCampTitle) elCampTitle.textContent = 'CAMPAIGN';
        if (elReplay) elReplay.classList.add('hidden');
      }
    }

    openContractPicker(fromAptitude, returnTarget, ratedLevel) {
      this._contractReturnTarget = returnTarget || 'landing';
      const elEye = document.getElementById('contract-eyebrow');
      const elSub = document.getElementById('contract-sub');
      if (elEye) {
        if (fromAptitude && typeof ratedLevel === 'number' && ratedLevel > 0) {
          elEye.textContent = `APTITUDE TEST PASSED · RATED LV ${ratedLevel}`;
        } else {
          elEye.textContent = fromAptitude ? 'APTITUDE TEST PASSED' : 'NEW CAMPAIGN';
        }
      }
      if (elSub) {
        elSub.textContent = "Pick the fleet you'll command in the Aravel System.";
      }
      if (this.overlayContract && HB.INLINE_SPRITE_URLS) {
        this.overlayContract.querySelectorAll('img[data-sprite-src]').forEach((img) => {
          const key = img.getAttribute('data-sprite-src');
          if (key && HB.INLINE_SPRITE_URLS[key]) {
            img.src = HB.INLINE_SPRITE_URLS[key];
          }
        });
      }
      this.setScreenState('CONTRACT');
    }

    /** Pre-Sortie Tactical Briefing Card (gives mission context, roster & Prestige explanation before live fire) */
    openSortieBriefing(mission, campaign, playerShipClass) {
      if (!mission) return;
      const cd = HB.CampaignData;
      const st = (campaign && campaign.state) || {};
      const sec = cd && cd.getSector ? cd.getSector(mission.sectorId) : null;
      const facNames = {
        treaty: 'BELLAR TREATY',
        concord: 'MERIDIAN CONCORD',
        freehold: 'FARLINE',
        union: 'ARAVEL UNION'
      };
      const enemyFac = (mission.enemyFaction || 'concord').toLowerCase();
      const enemyLabel = facNames[enemyFac] || enemyFac.toUpperCase();

      const elSec = document.getElementById('sb-sector-tag');
      const elEnemy = document.getElementById('sb-enemy-tag');
      const elTitle = document.getElementById('sb-title');
      const elCmdBar = document.getElementById('sb-commander-bar');
      const elCmdName = document.getElementById('sb-commander-name');
      const elCmdRole = document.getElementById('sb-commander-role');
      const elMileBox = document.getElementById('sb-milestone-note');
      const elMileHead = document.getElementById('sb-milestone-head');
      const elMileTxt = document.getElementById('sb-milestone-text');
      const elCtx = document.getElementById('sb-context');
      const elGoal = document.getElementById('sb-goal');
      const elBonus = document.getElementById('sb-bonus');
      const elHostiles = document.getElementById('sb-hostiles');
      const elAllies = document.getElementById('sb-allies');
      const elPrBox = document.getElementById('sb-prestige-note');
      const elPrHead = document.getElementById('sb-prestige-head');
      const elPrTxt = document.getElementById('sb-prestige-text');

      if (elSec) {
        elSec.textContent = sec ? `${sec.name.toUpperCase()} · ${sec.zone}` : (mission.code || 'SORTIE');
      }
      if (elEnemy) elEnemy.textContent = `VS ${enemyLabel}`;
      if (elTitle) elTitle.textContent = (mission.title || 'ACTIVE SORTIE').toUpperCase();

      const story =
        HB.StoryData && typeof HB.StoryData.getMissionStory === 'function'
          ? HB.StoryData.getMissionStory(mission, st.playerFaction || 'treaty', sec)
          : null;

      if (story && story.commander) {
        if (elCmdBar) elCmdBar.style.borderLeftColor = story.commander.color || '#38bdf8';
        if (elCmdName) {
          elCmdName.textContent = story.commander.name;
          elCmdName.style.color = story.commander.color || '#7dd3fc';
        }
        if (elCmdRole) elCmdRole.textContent = story.commander.role;
      }

      if (elMileBox && elMileHead && elMileTxt) {
        const milestone =
          HB.StoryData && typeof HB.StoryData.getMilestoneNote === 'function'
            ? HB.StoryData.getMilestoneNote(st)
            : null;
        if (milestone) {
          elMileBox.classList.remove('hidden');
          elMileHead.textContent = milestone.head;
          elMileTxt.textContent = milestone.text;
          if ((st.cloneCount || 1) === 2) st._seenFirstCloneNote = true;
        } else {
          elMileBox.classList.add('hidden');
        }
      }

      if (elCtx) {
        let hazardNote = '';
        if (mission.arena === 'planet') {
          hazardNote = ' Watch planetary gravity — thrust upward to stay out of the lower atmosphere.';
        } else if (mission.sectorId === 'lantern_cut') {
          hazardNote = ' Keep fire off Aravel Union clearing satellites so the belt passage stays open.';
        } else if (mission.sectorId === 'quiet') {
          hazardNote = ' Dense asteroid pocket — use cover and watch repulsor buoys.';
        }
        const baseSitrep =
          (story && story.briefing) ||
          `${enemyLabel} patrols are moving on ${sec ? sec.name : 'this sector'}. Break through their line to open extraction, or sweep the field for extra Prestige.`;
        elCtx.textContent = baseSitrep + hazardNote;
      }

      if (elGoal) elGoal.textContent = mission.tier1Desc || 'Complete primary objective to unlock Green Extraction';
      if (elBonus) elBonus.textContent = mission.tier2Desc || 'Clear all hostile forces (+2 Prestige)';

      // Plain-English Hostile & Allied Force Roster
      const formatFleet = (fmap, isEnemy) => {
        if (!fmap) return '1× Fighter';
        const parts = [];
        if (fmap.cruiser_mk1 > 0) parts.push(`${fmap.cruiser_mk1}× Cruiser${fmap.cruiser_mk1 > 1 ? 's' : ''}${isEnemy ? ' (Capital)' : ''}`);
        if (fmap.destroyer_mk1 > 0) parts.push(`${fmap.destroyer_mk1}× Destroyer${fmap.destroyer_mk1 > 1 ? 's' : ''}${isEnemy ? ' (Hunter)' : ''}`);
        if (fmap.frigate_mk1 > 0) parts.push(`${fmap.frigate_mk1}× Frigate${fmap.frigate_mk1 > 1 ? 's' : ''}${isEnemy ? ' (Shielded)' : ''}`);
        if (fmap.corvette_mk1 > 0) parts.push(`${fmap.corvette_mk1}× Corvette${fmap.corvette_mk1 > 1 ? 's' : ''}${isEnemy ? ' (Shielded)' : ''}`);
        if (fmap.bomber_mk1 > 0) parts.push(`${fmap.bomber_mk1}× Bomber${fmap.bomber_mk1 > 1 ? 's' : ''}`);
        if (fmap.fighter_mk1 > 0) parts.push(`${fmap.fighter_mk1}× Fighter${fmap.fighter_mk1 > 1 ? 's' : ''}`);
        return parts.join(' + ') || 'Patrol Wing';
      };
      if (elHostiles) {
        elHostiles.textContent = formatFleet(mission.enemyFleet, true);
      }
      if (elAllies) {
        const hullLabel =
          playerShipClass === 'cruiser_mk1'
            ? 'Cruiser Flagship'
            : playerShipClass === 'destroyer_mk1'
              ? 'Destroyer Flagship'
              : playerShipClass === 'frigate_mk1'
                ? 'Frigate Flagship'
                : playerShipClass === 'corvette_mk1'
                  ? 'Corvette Flagship'
                  : playerShipClass === 'bomber_mk1'
                    ? 'Bomber Flagship'
                    : 'Fighter Flagship';
        const extras = [];
        const af = mission.allyFleet || {};
        if ((af.corvette_mk1 || 0) > 0) extras.push(`${af.corvette_mk1}× Corvette${af.corvette_mk1 > 1 ? 's' : ''}`);
        if ((af.bomber_mk1 || 0) > 0) extras.push(`${af.bomber_mk1}× Bomber${af.bomber_mk1 > 1 ? 's' : ''}`);
        if ((af.fighter_mk1 || 0) > 0) extras.push(`${af.fighter_mk1}× Wingm${af.fighter_mk1 > 1 ? 'en' : 'an'}`);
        if (st.activeUnionFavor === 'union_picket') extras.push('Union Picket Corvette');
        const hw = campaign && campaign.getHandlerWingmanSpec ? campaign.getHandlerWingmanSpec() : null;
        if (hw) extras.push(`Handler (${hw.name})`);
        elAllies.textContent = extras.length > 0 ? `${hullLabel} + ${extras.join(' + ')}` : hullLabel;
      }

      // First-Missions & Band-Shift Prestige Explanation (answers "What is Prestige?" cleanly!)
      if (elPrBox && elPrHead && elPrTxt) {
        const pr = st.prestige !== undefined ? st.prestige : 4;
        const turn = st.turn || 1;
        if (turn <= 2) {
          elPrBox.classList.remove('hidden');
          elPrHead.textContent = `PRESTIGE (${pr} / 10):`;
          elPrTxt.textContent =
            'Bonus goals raise Prestige — hitting 7+ unlocks Prototype Drydock upgrades. If your ship is destroyed, your sponsor decants a fresh clone and lowers your Prestige.';
        } else if (pr <= 2) {
          elPrBox.classList.remove('hidden');
          elPrHead.textContent = `LOW PRESTIGE (${pr} / 10):`;
          elPrTxt.textContent =
            'Your faction has assigned a Handler wingman to fly with you until your Prestige recovers.';
        } else if (pr >= 7) {
          elPrBox.classList.remove('hidden');
          elPrHead.textContent = `HIGH PRESTIGE (${pr} / 10):`;
          elPrTxt.textContent =
            'Elite standing active — Prototype upgrades and Prototype Field Mods are unlocked!';
        } else {
          elPrBox.classList.add('hidden');
        }
      }

      this.setScreenState('BRIEFING');
    }

    setCampaignStep(step) {
      this.campaignStep = step === 'ready' ? 'ready' : 'map';
      const isReady = this.campaignStep === 'ready';
      const paneMap = document.getElementById('camp-step-map');
      const paneReady = document.getElementById('camp-step-ready');
      const btnMap = document.getElementById('btn-camp-step-map');
      const btnReady = document.getElementById('btn-camp-step-ready');
      const pop = document.getElementById('camp-supply-popover');
      if (pop) pop.classList.add('hidden');
      if (paneMap) paneMap.classList.toggle('hidden', isReady);
      if (paneReady) paneReady.classList.toggle('hidden', !isReady);
      if (btnMap) {
        btnMap.classList.toggle('selected', !isReady);
        btnMap.setAttribute('aria-selected', String(!isReady));
      }
      if (btnReady) {
        btnReady.classList.toggle('selected', isReady);
        btnReady.setAttribute('aria-selected', String(isReady));
      }
      if (isReady) {
        if (!this._campaignPrepTabUserChosen && this.campaign) {
          this.campaignReadyPrepTab = this.campaign.canClaimUnionFavor() ? 'perks' : 'upgrades';
        }
        this._renderLoadoutPresetCards('camp-ready-presets-grid');
        this._syncCampaignPrepTabs();
        this.redrawReadyHangar();
      } else {
        this.redrawCampaignMap();
      }
    }

    setCampaignPrepTab(tab, userInitiated) {
      this.campaignReadyPrepTab = tab === 'upgrades' ? 'upgrades' : 'perks';
      if (userInitiated) this._campaignPrepTabUserChosen = true;
      this._syncCampaignPrepTabs();
    }

    _syncCampaignPrepTabs() {
      const tab = this.campaignReadyPrepTab === 'upgrades' ? 'upgrades' : 'perks';
      const isUpgrades = tab === 'upgrades';
      const btnPerks = document.getElementById('btn-prep-tab-perks');
      const btnUpgrades = document.getElementById('btn-prep-tab-upgrades');
      const panePerks = document.getElementById('camp-prep-pane-perks');
      const paneUpgrades = document.getElementById('camp-prep-pane-upgrades');
      if (btnPerks) {
        btnPerks.classList.toggle('active', !isUpgrades);
        btnPerks.setAttribute('aria-selected', String(!isUpgrades));
      }
      if (btnUpgrades) {
        btnUpgrades.classList.toggle('active', isUpgrades);
        btnUpgrades.setAttribute('aria-selected', String(isUpgrades));
      }
      if (panePerks) panePerks.classList.toggle('hidden', isUpgrades);
      if (paneUpgrades) paneUpgrades.classList.toggle('hidden', !isUpgrades);
    }

    setCampaignDrawerView(view) {
      this.setCampaignStep(view === 'drydock' || view === 'ready' ? 'ready' : 'map');
    }

    setRefitMode(mode) {
      this.refitMode = mode === 'hardpoints' ? 'hardpoints' : 'preset';
      const isHp = this.refitMode === 'hardpoints';
      const vPreset = document.getElementById('refit-preset-view');
      const vHp = document.getElementById('refit-hardpoints-view');
      const bPreset = document.getElementById('btn-refit-mode-preset');
      const bHp = document.getElementById('btn-refit-mode-hardpoints');
      if (vPreset) vPreset.classList.toggle('hidden', isHp);
      if (vHp) vHp.classList.toggle('hidden', !isHp);
      if (bPreset) {
        bPreset.classList.toggle('selected', !isHp);
        bPreset.setAttribute('aria-selected', String(!isHp));
      }
      if (bHp) {
        bHp.classList.toggle('selected', isHp);
        bHp.setAttribute('aria-selected', String(isHp));
      }
      if (!isHp) {
        this._renderLoadoutPresetCards('refit-presets-grid');
        if (typeof this._syncAllSubsystemsUI === 'function') this._syncAllSubsystemsUI();
      }
      this.redrawAllBlueprints();
    }

    _getActivePresetListForHull(hullId) {
      const hid = hullId || this._getActivePlayerHullId();
      if (hid === 'cruiser_mk1' && HB.Data && HB.Data.CRUISER_PRESETS) {
        return Object.keys(HB.Data.CRUISER_PRESETS).map((k) => {
          const p = HB.Data.CRUISER_PRESETS[k];
          return { id: p.id, label: p.label, role: p.role || 'Cruiser', summary: p.summary, raw: p };
        });
      }
      if (hid === 'destroyer_mk1' && HB.Data && HB.Data.DESTROYER_PRESETS) {
        return Object.keys(HB.Data.DESTROYER_PRESETS).map((k) => {
          const p = HB.Data.DESTROYER_PRESETS[k];
          return { id: p.id, label: p.label, role: p.role || 'Destroyer', summary: p.summary, raw: p };
        });
      }
      if (hid === 'frigate_mk1' && HB.Data && HB.Data.FRIGATE_PRESETS) {
        return Object.keys(HB.Data.FRIGATE_PRESETS).map((k) => {
          const p = HB.Data.FRIGATE_PRESETS[k];
          return { id: p.id, label: p.label, role: p.role || 'Frigate', summary: p.summary, raw: p };
        });
      }
      if (hid === 'bomber_mk1' && HB.Data && HB.Data.BOMBER_PRESETS) {
        return Object.keys(HB.Data.BOMBER_PRESETS).map((k) => {
          const p = HB.Data.BOMBER_PRESETS[k];
          return { id: p.id, label: p.label, role: p.role || 'Bomber', summary: p.summary, raw: p };
        });
      }
      if (hid === 'corvette_mk1' && HB.Data && HB.Data.CORVETTE_PRESETS) {
        return Object.keys(HB.Data.CORVETTE_PRESETS).map((k) => {
          const p = HB.Data.CORVETTE_PRESETS[k];
          return { id: p.id, label: p.label, role: p.role || 'Corvette', summary: p.summary, raw: p };
        });
      }
      if (HB.Data && HB.Data.FIGHTER_PRESETS) {
        return Object.keys(HB.Data.FIGHTER_PRESETS).map((k) => {
          const p = HB.Data.FIGHTER_PRESETS[k];
          return { id: p.id, label: p.label, role: p.role || 'Fighter', summary: p.summary, raw: p };
        });
      }
      return [];
    }

    _applyLoadoutPreset(presetId) {
      const hullId = this._getActivePlayerHullId();
      if (hullId === 'fighter_mk1') {
        const p = HB.Data && HB.Data.FIGHTER_PRESETS && HB.Data.FIGHTER_PRESETS[presetId];
        if (!p) return;
        const w1 = HB.Data.getWeapon ? HB.Data.getWeapon(p.primary) : null;
        const w2 = HB.Data.getWeapon ? HB.Data.getWeapon(p.secondary) : null;
        const safePrimary = w1 && w1.mountSize === 'small' && !w1.excludeFromFighters && !w1.hiddenInPicker ? p.primary : 'ballistic_stream';
        const safeSecondary = w2 && w2.mountSize === 'small' && !w2.excludeFromFighters && !w2.hiddenInPicker ? p.secondary : 'dumbfire_rocket';
        this.selectedFighterPreset = p.id;
        this.selectedPrimary = safePrimary;
        this.selectedSecondary = safeSecondary;
        if (this.callbacks && this.callbacks.onPickPrimary) this.callbacks.onPickPrimary(safePrimary);
        if (this.callbacks && this.callbacks.onPickSecondary) this.callbacks.onPickSecondary(safeSecondary);
        if (p.subsystems) {
          this.selectedSubsystems = HB.Data.normalizeSubsystems
            ? HB.Data.normalizeSubsystems(Object.assign({}, this.selectedSubsystems, p.subsystems), this.playerFaction)
            : Object.assign({}, this.selectedSubsystems, p.subsystems);
          if (this.callbacks && this.callbacks.onPickSubsystem) {
            this.callbacks.onPickSubsystem('targeting', this.selectedSubsystems.targeting, this.selectedSubsystems);
          }
        }
        if (typeof this._syncWeaponSelectionUI === 'function') this._syncWeaponSelectionUI();
      } else if (hullId === 'corvette_mk1') {
        const p = HB.Data && HB.Data.CORVETTE_PRESETS && HB.Data.CORVETTE_PRESETS[presetId];
        if (!p) return;
        this.corvettePreset = p.id;
        this.corvetteMounts = HB.Data.cloneCorvettePresetMounts(p.id);
        if (this.callbacks && this.callbacks.onUpdateCorvetteMounts) {
          this.callbacks.onUpdateCorvetteMounts(this.corvetteMounts, p.id);
        }
        if (p.subsystems) {
          this.selectedSubsystems = HB.Data.normalizeSubsystems
            ? HB.Data.normalizeSubsystems(Object.assign({}, this.selectedSubsystems, p.subsystems), this.playerFaction)
            : Object.assign({}, this.selectedSubsystems, p.subsystems);
          if (this.callbacks && this.callbacks.onPickSubsystem) {
            this.callbacks.onPickSubsystem('targeting', this.selectedSubsystems.targeting, this.selectedSubsystems);
          }
        }
        if (this.elCorvettePresetSelect) this.elCorvettePresetSelect.value = p.id;
        if (typeof this._renderMountInspector === 'function') this._renderMountInspector();
      } else if (hullId === 'frigate_mk1') {
        const p = HB.Data && HB.Data.FRIGATE_PRESETS && HB.Data.FRIGATE_PRESETS[presetId];
        if (!p) return;
        this.frigatePreset = p.id;
        this.frigateMounts = HB.Data.cloneFrigatePresetMounts(p.id);
        if (this.callbacks && this.callbacks.onUpdateFrigateMounts) {
          this.callbacks.onUpdateFrigateMounts(this.frigateMounts, p.id);
        }
        if (p.subsystems) {
          this.selectedSubsystems = HB.Data.normalizeSubsystems
            ? HB.Data.normalizeSubsystems(Object.assign({}, this.selectedSubsystems, p.subsystems), this.playerFaction)
            : Object.assign({}, this.selectedSubsystems, p.subsystems);
          if (this.callbacks && this.callbacks.onPickSubsystem) {
            this.callbacks.onPickSubsystem('targeting', this.selectedSubsystems.targeting, this.selectedSubsystems);
          }
        }
        if (this.elCorvettePresetSelect) this.elCorvettePresetSelect.value = p.id;
        if (typeof this._renderMountInspector === 'function') this._renderMountInspector();
      } else if (hullId === 'destroyer_mk1') {
        const p = HB.Data && HB.Data.DESTROYER_PRESETS && HB.Data.DESTROYER_PRESETS[presetId];
        if (!p) return;
        this.destroyerPreset = p.id;
        this.destroyerMounts = HB.Data.cloneDestroyerPresetMounts(p.id);
        if (this.callbacks && this.callbacks.onUpdateDestroyerMounts) {
          this.callbacks.onUpdateDestroyerMounts(this.destroyerMounts, p.id);
        }
        if (p.subsystems) {
          this.selectedSubsystems = HB.Data.normalizeSubsystems
            ? HB.Data.normalizeSubsystems(Object.assign({}, this.selectedSubsystems, p.subsystems), this.playerFaction)
            : Object.assign({}, this.selectedSubsystems, p.subsystems);
          if (this.callbacks && this.callbacks.onPickSubsystem) {
            this.callbacks.onPickSubsystem('targeting', this.selectedSubsystems.targeting, this.selectedSubsystems);
          }
        }
        if (this.elCorvettePresetSelect) this.elCorvettePresetSelect.value = p.id;
        if (typeof this._renderMountInspector === 'function') this._renderMountInspector();
      } else if (hullId === 'cruiser_mk1') {
        const p = HB.Data && HB.Data.CRUISER_PRESETS && HB.Data.CRUISER_PRESETS[presetId];
        if (!p) return;
        this.cruiserPreset = p.id;
        this.cruiserMounts = HB.Data.cloneCruiserPresetMounts(p.id);
        if (this.callbacks && this.callbacks.onUpdateCruiserMounts) {
          this.callbacks.onUpdateCruiserMounts(this.cruiserMounts, p.id);
        }
        if (p.subsystems) {
          this.selectedSubsystems = HB.Data.normalizeSubsystems
            ? HB.Data.normalizeSubsystems(Object.assign({}, this.selectedSubsystems, p.subsystems), this.playerFaction)
            : Object.assign({}, this.selectedSubsystems, p.subsystems);
          if (this.callbacks && this.callbacks.onPickSubsystem) {
            this.callbacks.onPickSubsystem('targeting', this.selectedSubsystems.targeting, this.selectedSubsystems);
          }
        }
        if (this.elCorvettePresetSelect) this.elCorvettePresetSelect.value = p.id;
        if (typeof this._renderMountInspector === 'function') this._renderMountInspector();
      } else if (hullId === 'bomber_mk1') {
        const p = HB.Data && HB.Data.BOMBER_PRESETS && HB.Data.BOMBER_PRESETS[presetId];
        if (!p) return;
        this.bomberPreset = p.id;
        this.bomberMounts = HB.Data.cloneBomberPresetMounts(p.id);
        if (this.callbacks && this.callbacks.onUpdateBomberMounts) {
          this.callbacks.onUpdateBomberMounts(HB.Data.cloneBomberPresetMounts(p.id), p.id);
        }
        if (p.subsystems) {
          this.selectedSubsystems = HB.Data.normalizeSubsystems
            ? HB.Data.normalizeSubsystems(Object.assign({}, this.selectedSubsystems, p.subsystems), this.playerFaction)
            : Object.assign({}, this.selectedSubsystems, p.subsystems);
          if (this.callbacks && this.callbacks.onPickSubsystem) {
            this.callbacks.onPickSubsystem('targeting', this.selectedSubsystems.targeting, this.selectedSubsystems);
          }
        }
        if (this.elCorvettePresetSelect) this.elCorvettePresetSelect.value = p.id;
        if (typeof this._renderMountInspector === 'function') this._renderMountInspector();
      }

      if (typeof this._syncAllSubsystemsUI === 'function') this._syncAllSubsystemsUI();
      if (typeof this._renderMissionReadiness === 'function') this._renderMissionReadiness();
      this._renderLoadoutPresetCards('camp-ready-presets-grid');
      this._renderLoadoutPresetCards('refit-presets-grid');
      this._renderReadySubsystems();
      this._renderWeaponsReactorLoad();
      this.redrawAllBlueprints();
    }

    _renderLoadoutPresetCards(containerId) {
      const box = document.getElementById(containerId);
      if (!box) return;
      const isReadyCompact = containerId === 'camp-ready-presets-grid';
      const hullId = this._getActivePlayerHullId();
      const presets = this._getActivePresetListForHull(hullId);
      let activeId = this.selectedFighterPreset;
      if (hullId === 'corvette_mk1') activeId = this.corvettePreset;
      else if (hullId === 'frigate_mk1') activeId = this.frigatePreset;
      else if (hullId === 'destroyer_mk1') activeId = this.destroyerPreset;
      else if (hullId === 'cruiser_mk1') activeId = this.cruiserPreset;
      else if (hullId === 'bomber_mk1') activeId = this.bomberPreset;
      else {
        const match = presets.find(
          (p) => p.raw && p.raw.primary === this.selectedPrimary && p.raw.secondary === this.selectedSecondary
        );
        activeId = match ? match.id : '';
      }

      const formatPresetSummaryHtml = (p) => {
        if (hullId === 'fighter_mk1' && p.raw && HB.Data && HB.Data.getWeapon) {
          const w1 = HB.Data.getWeapon(p.raw.primary);
          const w2 = HB.Data.getWeapon(p.raw.secondary);
          const parts = String(p.summary || '').split('·').map((s) => s.trim()).filter(Boolean);
          const blurb = parts.length >= 3 ? parts[2] : '';
          const line1 = `${w1 ? w1.name : 'Autocannon'} (LMB) · ${w2 ? w2.name : 'Assault Rockets'} (RMB)`;
          return blurb ? `${line1}<br><span class="pc-sub">${blurb}</span>` : line1;
        }
        const parts = String(p.summary || '').split('·').map((s) => s.trim()).filter(Boolean);
        if (parts.length >= 3) {
          const third = parts[2];
          const isMmb = /\(MMB\)/i.test(third);
          const line1 = `${parts[0]} · ${parts[1]}`;
          const line2 = isMmb
            ? `<span class="pc-mmb">${third}</span>`
            : `<span class="pc-sub">${third}</span>`;
          return `${line1}<br>${line2}`;
        }
        return p.summary || '';
      };

      const isCols2Four = !isReadyCompact && (presets.length === 4 || hullId === 'fighter_mk1');
      const isCols3Spacious = !isReadyCompact && !isCols2Four && presets.length >= 5 && presets.length <= 6;
      const isCols2Frigate = !isReadyCompact && presets.length > 6;
      box.classList.toggle('cols-2-spacious', isCols2Four);
      box.classList.toggle('cols-3-cruiser', isCols3Spacious);
      box.classList.toggle('cols-2-frigate', isCols2Frigate);
      box.classList.toggle('cols-4-compact', false);

      box.innerHTML = presets
        .map((p) => {
          const sel = p.id === activeId;
          const descHtml = formatPresetSummaryHtml(p);
          return (
            `<button type="button" class="preset-card-btn${sel ? ' selected' : ''}" data-apply-preset="${p.id}" title="${p.summary || ''}">` +
            `<div class="pc-head"><span class="pc-name">${p.label}</span><span class="pc-role">${p.role}</span></div>` +
            `<div class="pc-summary">${descHtml}</div>` +
            `</button>`
          );
        })
        .join('');

      box.querySelectorAll('[data-apply-preset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this._applyLoadoutPreset(btn.dataset.applyPreset);
        });
      });

      const cur = presets.find((p) => p.id === activeId) || presets[0] || null;
      const elSummary = document.getElementById('camp-ready-fit-summary');
      const elWpnBadges = document.getElementById('camp-ready-weapon-badges');
      const elRoleTag = document.getElementById('camp-ready-role-tag');
      let badgeList = [];
      if (hullId === 'fighter_mk1' && HB.Data && HB.Data.getWeapon) {
        const w1 = HB.Data.getWeapon(this.selectedPrimary);
        const w2 = HB.Data.getWeapon(this.selectedSecondary);
        badgeList = [w1 ? w1.name : 'Autocannon', w2 ? w2.name : 'Assault Rockets'];
        if (elSummary) {
          elSummary.textContent = `${w1 ? w1.shortName : 'AUTOCANNON'} · ${w2 ? w2.shortName : 'ROCKETS'}`;
        }
      } else {
        const mountsMap = this._getActiveWarshipMountsMap(hullId) || {};
        const seen = {};
        Object.keys(mountsMap).forEach((mk) => {
          const cfg = mountsMap[mk];
          const w = cfg && HB.Data && HB.Data.getWeapon ? HB.Data.getWeapon(cfg.weaponId) : null;
          if (w && !seen[w.name] && badgeList.length < 3) {
            seen[w.name] = true;
            badgeList.push(w.name);
          }
        });
        if (elSummary) elSummary.textContent = cur ? cur.label : 'CUSTOM HARDPOINTS';
      }
      if (elWpnBadges) {
        elWpnBadges.innerHTML = badgeList
          .map((lbl) => `<span class="camp-hangar-wpn-pill">${lbl}</span>`)
          .join('');
      }
      if (elRoleTag) {
        elRoleTag.textContent = (cur && cur.role ? cur.role : 'CUSTOM FIT').toUpperCase();
      }
    }

    _renderReadySubsystems() {
      const box = document.getElementById('camp-ready-subsystems');
      if (!box || !HB.Data || !HB.Data.SUBSYSTEMS) return;
      const hullId = this._getActivePlayerHullId();
      const shipDef = HB.Data.getShipDef ? HB.Data.getShipDef(hullId) : null;
      const hasTurrets =
        shipDef && HB.Data.shipHasTurrets ? HB.Data.shipHasTurrets(shipDef) : false;
      const usesSecCap = Boolean(shipDef && shipDef.usesSecondaryCapacitor);
      const slots = [];
      if (hasTurrets && !usesSecCap) slots.push('targeting');
      box.classList.toggle('hidden', slots.length === 0);
      if (slots.length === 0) {
        box.innerHTML = '';
        return;
      }

      const fid =
        (this.campaign && this.campaign.state && this.campaign.state.playerFaction) ||
        this.playerFaction ||
        'treaty';
      const fac = HB.Factions && HB.Factions.getFaction ? HB.Factions.getFaction(fid) : null;
      const getAllowedOptions = (slotId) => {
        const group = HB.Data.SUBSYSTEMS[slotId];
        if (!group || !group.options) return [];
        const allowed = fac && fac.allowedSubsystems && fac.allowedSubsystems[slotId];
        if (Array.isArray(allowed) && allowed.length > 0) {
          const filtered = group.options.filter((o) => allowed.indexOf(o.id) !== -1);
          if (filtered.length > 0) return filtered;
        }
        return group.options;
      };

      const labels = {
        shield: 'SHIELD GENERATOR',
        engine: 'ENGINE',
        armor: 'ARMOR',
        targeting: 'FIRE CONTROL'
      };
      box.innerHTML = slots
        .map((slotId) => {
          const opts = getAllowedOptions(slotId);
          if (opts.length === 0) return '';
          const curId = (this.selectedSubsystems && this.selectedSubsystems[slotId]) || opts[0].id;
          const curOpt = opts.find((o) => o.id === curId) || opts[0];
          const deltaTxt = curOpt.proText || curOpt.summary || 'Balanced baseline';
          return (
            `<button type="button" class="ready-subsys-chip" data-cycle-subsys="${slotId}" title="Click to cycle ${labels[slotId]}: ${curOpt.summary || ''}">` +
            `<div class="rsc-top"><span class="rsc-slot">${labels[slotId]}</span><span class="rsc-val">${curOpt.name} ↻</span></div>` +
            `<div class="rsc-delta">${deltaTxt}</div>` +
            `</button>`
          );
        })
        .join('');

      box.querySelectorAll('[data-cycle-subsys]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const slotId = btn.dataset.cycleSubsys;
          const opts = getAllowedOptions(slotId);
          if (opts.length === 0) return;
          const curId = (this.selectedSubsystems && this.selectedSubsystems[slotId]) || opts[0].id;
          const idx = opts.findIndex((o) => o.id === curId);
          const nextOpt = opts[(idx + 1) % opts.length];
          this.selectedSubsystems = Object.assign({}, this.selectedSubsystems, { [slotId]: nextOpt.id });
          if (this.callbacks && this.callbacks.onPickSubsystem) {
            this.callbacks.onPickSubsystem(slotId, nextOpt.id, this.selectedSubsystems);
          }
          if (typeof this._syncAllSubsystemsUI === 'function') this._syncAllSubsystemsUI();
          if (typeof this._renderMissionReadiness === 'function') this._renderMissionReadiness();
          this._renderReadySubsystems();
          this._renderWeaponsReactorLoad();
          this.redrawAllBlueprints();
        });
      });
    }

    updateAptitudeHUD(apt) {
      if (!this.elAptitudeHud) return;
      if (!apt || !apt.active) {
        this.elAptitudeHud.classList.add('hidden');
        return;
      }
      this.elAptitudeHud.classList.remove('hidden');
      const elStage = document.getElementById('apt-stage-pill');
      const elTitle = this.elAptitudeHud.querySelector('.apt-title');
      const elSteps = document.getElementById('apt-steps');
      const elTip = document.getElementById('apt-tip');

      const phase = apt.stage || 1;
      if (elStage) elStage.textContent = `PHASE ${phase} / 3`;
      if (elTitle) {
        elTitle.textContent =
          phase === 1
            ? 'FLIGHT CHECK'
            : phase === 2
              ? 'WEAPONS CHECK'
              : 'LIVE COMBAT TRIAL';
      }
      if (elSteps) {
        if (phase === 1) {
          const cleared = apt.ringsCleared || 0;
          const totalRings = apt.ringsTotal || 3;
          const ringsDone = cleared >= totalRings;
          const boostDone = Boolean(apt.boosted);
          elSteps.innerHTML =
            `<div class="apt-step${ringsDone ? ' done' : ''}"><span class="apt-check">${ringsDone ? '✓' : '○'}</span><span>Fly through Flight Rings (<strong>${cleared} / ${totalRings}</strong>) — <kbd>W</kbd>/<kbd>S</kbd> Thrust, <kbd>A</kbd>/<kbd>D</kbd> Turn</span></div>` +
            `<div class="apt-step${boostDone ? ' done' : ''}"><span class="apt-check">${boostDone ? '✓' : '○'}</span><span>Burst Boost (<kbd>Shift</kbd>)</span></div>`;
        } else if (phase === 2) {
          const lmbDone = Boolean(apt.firedPrimary);
          const rmbDone = Boolean(apt.firedSecondary);
          const droneDone = Boolean(apt.droneKilled);
          elSteps.innerHTML =
            `<div class="apt-step${lmbDone ? ' done' : ''}"><span class="apt-check">${lmbDone ? '✓' : '○'}</span><span><strong>Autocannon</strong> (<kbd>LMB</kbd> / <kbd>Space</kbd>) — rapid steady fire</span></div>` +
            `<div class="apt-step${rmbDone ? ' done' : ''}"><span class="apt-check">${rmbDone ? '✓' : '○'}</span><span><strong>Assault Rockets</strong> (<kbd>RMB</kbd> / <kbd>F</kbd>) — 2-stage HE burst</span></div>` +
            `<div class="apt-step${droneDone ? ' done' : ''}"><span class="apt-check">${droneDone ? '✓' : '○'}</span><span>Destroy Target Drone 01</span></div>`;
        } else {
          const curLv = apt.gauntletLevel || 1;
          const beaten = apt.highestLevelBeaten || 0;
          const waiting = (apt.gauntletIntermission || 0) > 0;
          elSteps.innerHTML =
            `<div class="apt-step"><span class="apt-check">⚔</span><span>${
              waiting
                ? `Next Opponent Inbound: <strong>Pilot LV ${curLv} / 10</strong>`
                : `Defeat <strong>Eval Pilot LV ${curLv}</strong> (escalates to LV 10)`
            }</span></div>` +
            `<div class="apt-step${beaten > 0 ? ' done' : ''}"><span class="apt-check">${beaten > 0 ? '✓' : '○'}</span><span>Calibrated Rating: <strong>${beaten > 0 ? `LEVEL ${beaten}` : 'IN PROGRESS'}</strong></span></div>`;
        }
      }
      if (elTip) {
        elTip.textContent =
          phase === 1
            ? 'Follow the glowing cyan gates ahead — feel space glide, bank with A/D, and tap Shift to boost.'
            : phase === 2
              ? 'Target Drone 01 holds fire — close in, aim at the yellow lead diamond ◊, and try both weapons.'
              : 'Live AI Gauntlet! Opponents get smarter each wave (LV 1 → LV 10) until you are defeated — your hull repairs between waves.';
      }
    }

    showCombatRadioToast(radio, durationSec) {
      const box = document.getElementById('combat-radio-toast');
      const spk = document.getElementById('crt-speaker');
      const role = document.getElementById('crt-role');
      const txt = document.getElementById('crt-text');
      if (!box || !spk || !role || !txt || !radio) return;
      box.style.borderLeftColor = radio.color || '#38bdf8';
      spk.style.color = radio.color || '#7dd3fc';
      spk.textContent = radio.speaker || 'OPS';
      role.textContent = radio.role || 'COMMS';
      txt.textContent = radio.text || '';
      box.classList.remove('hidden');
      if (this._combatToastTimer && typeof clearTimeout === 'function') clearTimeout(this._combatToastTimer);
      if (typeof setTimeout === 'function') {
        this._combatToastTimer = setTimeout(() => {
          box.classList.add('hidden');
        }, Math.max(2000, Math.round((durationSec || 5.0) * 1000)));
      }
    }

    _bindOnboardingAndRefitControls() {
      if (this._landingControlsBound) return;
      this._landingControlsBound = true;

      // Front Door Title Screen buttons
      const btnLandingPrimary = document.getElementById('btn-landing-primary');
      const btnLandingCampaign = document.getElementById('btn-landing-campaign');
      const btnLandingSkirmish = document.getElementById('btn-landing-skirmish');
      const btnLandingReplay = document.getElementById('btn-landing-replay-test');
      const btnLandingGuide = document.getElementById('btn-landing-guide');
      const guideBox = document.getElementById('landing-guide-box');

      if (btnLandingPrimary) {
        btnLandingPrimary.addEventListener('click', () => {
          const hasSave = Boolean(this.campaign && this.campaign.hasActiveSave && this.campaign.hasActiveSave());
          if (hasSave) {
            this._lastScreenWasCampaign = true;
            this.setCampaignStep('map');
            if (this.callbacks && this.callbacks.onEnterCampaign) {
              this.callbacks.onEnterCampaign();
            } else {
              this.setScreenState('TITLE');
              this.setActiveTab('campaign');
            }
          } else if (this.callbacks && this.callbacks.onStartAptitudeTest) {
            this.callbacks.onStartAptitudeTest();
          }
        });
      }
      if (btnLandingCampaign) {
        btnLandingCampaign.addEventListener('click', () => {
          this.openContractPicker(false, 'landing');
        });
      }
      if (btnLandingSkirmish) {
        btnLandingSkirmish.addEventListener('click', () => {
          this._lastScreenWasCampaign = false;
          if (this.callbacks && this.callbacks.onEnterSkirmish) {
            this.callbacks.onEnterSkirmish();
          } else {
            this.setScreenState('TITLE');
            this.setActiveTab('mission');
          }
        });
      }
      if (btnLandingReplay) {
        btnLandingReplay.addEventListener('click', () => {
          if (this.callbacks && this.callbacks.onStartAptitudeTest) {
            this.callbacks.onStartAptitudeTest();
          }
        });
      }
      if (btnLandingGuide && guideBox) {
        btnLandingGuide.addEventListener('click', () => {
          guideBox.classList.toggle('hidden');
        });
      }

      // 3-Faction Contract Picker buttons
      if (this.overlayContract) {
        this.overlayContract.querySelectorAll('[data-contract-faction]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const fid = btn.dataset.contractFaction;
            this._lastScreenWasCampaign = true;
            this.setCampaignStep('map');
            if (this.callbacks && this.callbacks.onStartCampaignRun) {
              this.callbacks.onStartCampaignRun(fid);
            } else if (this.campaign) {
              this.campaign.startNewRun(fid);
              this.setScreenState('TITLE');
              this.setActiveTab('campaign');
              this.syncCampaignUI();
            }
          });
        });
      }
      const btnContractBack = document.getElementById('btn-contract-back');
      if (btnContractBack) {
        btnContractBack.addEventListener('click', () => {
          if (this._contractReturnTarget === 'campaign') {
            this.setScreenState('TITLE');
            this.setActiveTab('campaign');
          } else {
            this.setScreenState('LANDING');
          }
        });
      }

      // Command Deck <- TITLE button
      if (this.elBtnDeckBackTitle) {
        this.elBtnDeckBackTitle.addEventListener('click', () => {
          if (this.callbacks && this.callbacks.onReturnToLanding) {
            this.callbacks.onReturnToLanding();
          } else {
            this.setScreenState('LANDING');
          }
        });
      }

      // Combat HUD Pause button & Aptitude Skip button
      if (this.elBtnHudPause) {
        this.elBtnHudPause.addEventListener('click', () => {
          if (this.callbacks && this.callbacks.onTogglePause) {
            this.callbacks.onTogglePause();
          }
        });
      }
      const btnAptSkip = document.getElementById('btn-apt-skip');
      if (btnAptSkip) {
        btnAptSkip.addEventListener('click', () => {
          if (this.callbacks && this.callbacks.onSkipAptitudeTest) {
            this.callbacks.onSkipAptitudeTest();
          }
        });
      }

      // Pre-Sortie Mission Briefing Launch / Back buttons
      const btnSbEngage = document.getElementById('btn-sb-engage');
      const btnSbBack = document.getElementById('btn-sb-back');
      if (btnSbEngage) {
        btnSbEngage.addEventListener('click', () => {
          if (this.callbacks && this.callbacks.onEngageSortie) {
            this.callbacks.onEngageSortie();
          }
        });
      }
      if (btnSbBack) {
        btnSbBack.addEventListener('click', () => {
          if (this.callbacks && this.callbacks.onCancelSortieBriefing) {
            this.callbacks.onCancelSortieBriefing();
          } else {
            this.setScreenState('TITLE');
            this.setActiveTab('campaign');
            this.setCampaignStep('ready');
          }
        });
      }

      // Unified REFIT Mode Toggle & Back button
      const btnRefitPreset = document.getElementById('btn-refit-mode-preset');
      const btnRefitHp = document.getElementById('btn-refit-mode-hardpoints');
      const btnRefitOpenHp = document.getElementById('btn-refit-open-hardpoints');
      const btnRefitBack = document.getElementById('btn-refit-back');
      if (btnRefitPreset) btnRefitPreset.addEventListener('click', () => this.setRefitMode('preset'));
      if (btnRefitHp) btnRefitHp.addEventListener('click', () => this.setRefitMode('hardpoints'));
      if (btnRefitOpenHp) btnRefitOpenHp.addEventListener('click', () => this.setRefitMode('hardpoints'));
      if (btnRefitBack) {
        btnRefitBack.addEventListener('click', () => {
          if (this._lastScreenWasCampaign) {
            this.setActiveTab('campaign');
            this.setCampaignStep('ready');
          } else {
            this.setActiveTab('mission');
          }
        });
      }
    }

    _bindCampaignControls() {
      this._bindOnboardingAndRefitControls();
      if (this._campaignControlsBound) return;
      this._campaignControlsBound = true;

      const btnStepMap = document.getElementById('btn-camp-step-map');
      const btnStepReady = document.getElementById('btn-camp-step-ready');
      const btnPrepare = document.getElementById('btn-camp-prepare-sortie');
      const btnBackMap = document.getElementById('btn-camp-back-map');
      const btnQuickLaunch = document.getElementById('btn-camp-quick-launch');
      if (btnStepMap) btnStepMap.addEventListener('click', () => this.setCampaignStep('map'));
      if (btnStepReady) btnStepReady.addEventListener('click', () => this.setCampaignStep('ready'));
      if (btnPrepare) btnPrepare.addEventListener('click', () => this.setCampaignStep('ready'));
      if (btnBackMap) btnBackMap.addEventListener('click', () => this.setCampaignStep('map'));

      // Supply Summary Popover Toggle
      const btnSupply = document.getElementById('btn-camp-supply-toggle');
      const popSupply = document.getElementById('camp-supply-popover');
      if (btnSupply && popSupply) {
        btnSupply.addEventListener('click', () => {
          const open = popSupply.classList.toggle('hidden') === false;
          btnSupply.setAttribute('aria-expanded', String(open));
        });
      }

      const btnLanes = document.getElementById('btn-camp-toggle-lanes');
      if (btnLanes) {
        btnLanes.addEventListener('click', () => {
          this.campaignShowLanes = !this.campaignShowLanes;
          btnLanes.classList.toggle('active', this.campaignShowLanes);
          this.redrawCampaignMap();
        });
      }

      const btnNewRun = document.getElementById('btn-camp-new-run');
      if (btnNewRun) {
        btnNewRun.addEventListener('click', () => {
          this.openContractPicker(false, 'campaign');
        });
      }

      const btnRefit = document.getElementById('btn-camp-refit');
      if (btnRefit) {
        btnRefit.addEventListener('click', () => {
          this._lastScreenWasCampaign = true;
          this.setActiveTab('weapons');
          this.setRefitMode('hardpoints');
        });
      }

      const btnPrepPerks = document.getElementById('btn-prep-tab-perks');
      const btnPrepUpgrades = document.getElementById('btn-prep-tab-upgrades');
      if (btnPrepPerks) btnPrepPerks.addEventListener('click', () => this.setCampaignPrepTab('perks', true));
      if (btnPrepUpgrades) btnPrepUpgrades.addEventListener('click', () => this.setCampaignPrepTab('upgrades', true));

      const hullPills = document.getElementById('camp-hull-pills');
      if (hullPills) {
        hullPills.querySelectorAll('.camp-hull-btn').forEach((btn) => {
          btn.addEventListener('click', () => {
            const hullId = btn.dataset.hull;
            if (!this.campaign || !this.campaign.isHullUnlocked(hullId)) return;
            this.playerShipClass = hullId;
            if (this.callbacks && this.callbacks.onPickPlayerShipClass) {
              this.callbacks.onPickPlayerShipClass(hullId);
            }
            this.syncCampaignUI();
            this._renderLoadoutPresetCards('camp-ready-presets-grid');
            this.redrawReadyHangar();
          });
        });
      }

      const doLaunch = () => {
        if (!this.campaign || !this.callbacks || !this.callbacks.onLaunchCampaignSortie) return;
        const op = this.campaign.getSelectedOp ? this.campaign.getSelectedOp() : this._getSelectedOrNextCampaignMission();
        if (op) {
          this.callbacks.onLaunchCampaignSortie(op);
        }
      };

      const btnLaunch = document.getElementById('btn-launch-campaign-mission');
      if (btnLaunch) btnLaunch.addEventListener('click', doLaunch);
      if (btnQuickLaunch) btnQuickLaunch.addEventListener('click', doLaunch);

      if (this.elCampaignCanvas) {
        this.campaignMapZoom = 1.0;
        this.campaignMapPanX = 0;
        this.campaignMapPanY = 0;
        this._campDragActive = false;
        this._campDragMoved = false;
        this._campDragStartX = 0;
        this._campDragStartY = 0;
        this._campPanStartX = 0;
        this._campPanStartY = 0;

        const btnZoomIn = document.getElementById('btn-camp-zoom-in');
        const btnZoomOut = document.getElementById('btn-camp-zoom-out');
        const btnZoomFit = document.getElementById('btn-camp-zoom-fit');
        if (btnZoomIn) {
          btnZoomIn.addEventListener('click', () => {
            this.campaignMapZoom = Math.min(2.8, (this.campaignMapZoom || 1) * 1.28);
            this.redrawCampaignMap();
          });
        }
        if (btnZoomOut) {
          btnZoomOut.addEventListener('click', () => {
            this.campaignMapZoom = Math.max(0.72, (this.campaignMapZoom || 1) / 1.28);
            this.redrawCampaignMap();
          });
        }
        if (btnZoomFit) {
          btnZoomFit.addEventListener('click', () => {
            this.campaignMapZoom = 1.0;
            this.campaignMapPanX = 0;
            this.campaignMapPanY = 0;
            this.redrawCampaignMap();
          });
        }

        this.elCampaignCanvas.addEventListener(
          'wheel',
          (e) => {
            e.preventDefault();
            const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
            this.campaignMapZoom = Math.max(0.72, Math.min(2.8, (this.campaignMapZoom || 1) * factor));
            this.redrawCampaignMap();
          },
          { passive: false }
        );

        this.elCampaignCanvas.addEventListener('mousedown', (e) => {
          this._campDragActive = true;
          this._campDragMoved = false;
          this._campDragStartX = e.clientX;
          this._campDragStartY = e.clientY;
          this._campPanStartX = this.campaignMapPanX || 0;
          this._campPanStartY = this.campaignMapPanY || 0;
        });

        window.addEventListener('mouseup', () => {
          this._campDragActive = false;
        });

        const hitSector = (clientX, clientY) => {
          const cd = HB.CampaignData;
          if (!cd || !cd.SECTORS || !this.campaign) return null;
          const rect = this.elCampaignCanvas.getBoundingClientRect();
          const proj = this._getCampaignMapProjector(
            Math.max(360, rect.width || 720),
            Math.max(240, rect.height || 440)
          );
          const mx = clientX - rect.left;
          const my = clientY - rect.top;
          let best = null;
          let bestDist = 30;
          for (let i = 0; i < cd.SECTORS.length; i++) {
            const s = cd.SECTORS[i];
            const np = this.campaign.getSectorNormPos(s.id);
            const pt = proj.project(np.x, np.y);
            const d = Math.hypot(mx - pt.x, my - pt.y);
            if (d < bestDist) {
              bestDist = d;
              best = s.id;
            }
          }
          return best;
        };

        this.elCampaignCanvas.addEventListener('mousemove', (e) => {
          if (this._campDragActive) {
            const dx = e.clientX - this._campDragStartX;
            const dy = e.clientY - this._campDragStartY;
            if (Math.hypot(dx, dy) > 4) this._campDragMoved = true;
            this.campaignMapPanX = Math.max(-480, Math.min(480, this._campPanStartX + dx));
            this.campaignMapPanY = Math.max(-360, Math.min(360, this._campPanStartY + dy));
            this.redrawCampaignMap();
            return;
          }
          const hit = hitSector(e.clientX, e.clientY);
          if (hit !== this.campaignHoveredSectorId) {
            this.campaignHoveredSectorId = hit;
            this.redrawCampaignMap();
          }
        });

        this.elCampaignCanvas.addEventListener('click', (e) => {
          if (this._campDragMoved) return;
          const hit = hitSector(e.clientX, e.clientY);
          if (hit) {
            this.campaignSelectedSectorId = hit;
            if (this.campaign && typeof this.campaign.getTurnOps === 'function') {
              const matchOp = this.campaign.getTurnOps().find((o) => o && o.sectorId === hit);
              if (matchOp && typeof this.campaign.selectOp === 'function') {
                this.campaign.selectOp(matchOp.id);
              }
            }
            this.syncCampaignUI();
          }
        });
      }

      // Gentle 20fps animation pulse for freighters & mission beacons while Campaign tab is open
      if (!this._campaignAnimTimer && typeof setInterval === 'function') {
        this._campaignAnimTimer = setInterval(() => {
          if (this.activeTab === 'campaign' && !this.overlayTitle.classList.contains('hidden')) {
            this.campaignMapAnimTime += 0.05;
            this.redrawCampaignMap();
          }
        }, 50);
      }
    }

    _getSelectedOrNextCampaignMission() {
      if (!this.campaign) return null;
      const secMission = this.campaign.getMissionForSector(this.campaignSelectedSectorId);
      if (secMission && this.campaign.isMissionAvailable(secMission)) {
        return secMission;
      }
      const next = this.campaign.getNextMission();
      if (next) return next;
      return secMission || (HB.CampaignData && HB.CampaignData.ACT1_MISSIONS[0]);
    }

    syncCampaignUI() {
      if (!this.campaign || !HB.CampaignData) return;
      const st = this.campaign.state;
      const cd = HB.CampaignData;
      const prof = this.campaign.getFactionProfile ? this.campaign.getFactionProfile() : null;
      const actDef = this.campaign.getActDefinition ? this.campaign.getActDefinition() : { act: 1, title: 'ACT 1 · COLD PEACE', clockName: 'COLD PEACE TENSION', pivotTitle: 'PIVOT 1' };
      const salvage = st.salvage || 0;
      const cloneLabel = this.campaign.getCloneLabel ? this.campaign.getCloneLabel() : 'DECANT · MESH SYNC';
      const prestige = st.prestige !== undefined ? st.prestige : 4;
      const prBand = this.campaign.getPrestigeBand ? this.campaign.getPrestigeBand() : 'normal';
      const clockPct = Math.max(0, Math.min(100, Math.round(st.storyClock || 0)));
      const turnOps = this.campaign.getTurnOps ? this.campaign.getTurnOps() : [];
      const selectedOp = this.campaign.getSelectedOp ? this.campaign.getSelectedOp() : null;

      // Top Map Header Pills
      const elActPill = document.getElementById('camp-act-pill');
      const elDraftPill = document.getElementById('camp-draft-pill');
      const elPrPill = document.getElementById('camp-prestige-pill');
      const elSalvagePill = document.getElementById('camp-salvage-pill');
      const elDryBadge = document.getElementById('camp-drydock-badge');
      const elDrySalvage = document.getElementById('camp-drydock-salvage');
      const elDrySalvageSub = document.getElementById('camp-drydock-salvage-sub');
      const elProg = document.getElementById('camp-progress-text');
      if (elActPill) {
        elActPill.textContent = st.campaignCompleted ? 'CAMPAIGN COMPLETE' : actDef.title;
      }
      if (elDraftPill) elDraftPill.textContent = cloneLabel;
      if (elPrPill) {
        elPrPill.textContent = `PRESTIGE ${prestige}/10`;
        elPrPill.className = `campaign-prestige-pill${prBand === 'low' ? ' band-low' : prBand === 'high' ? ' band-high' : ''}`;
      }
      if (elSalvagePill) elSalvagePill.textContent = `⚙ ${salvage}`;
      if (elDryBadge) elDryBadge.textContent = `⚙ ${salvage} SALVAGE`;
      if (elDrySalvage) elDrySalvage.textContent = `⚙ ${salvage}`;
      if (elDrySalvageSub) elDrySalvageSub.textContent = `⚙ ${salvage} SALVAGE`;
      if (elProg) elProg.textContent = `DAY ${this.campaign.getDay()}`;

      // Plain-English Next Major Battle Progress Bar
      const elClockBar = document.getElementById('camp-story-clock-bar');
      const elClockLbl = document.getElementById('camp-clock-label');
      const elClockFill = document.getElementById('camp-clock-fill');
      const elClockPct = document.getElementById('camp-clock-pct');
      const isPivotReady = clockPct >= 100 && !st.campaignCompleted;
      if (elClockBar && elClockLbl && elClockFill && elClockPct) {
        const missionsLeft = Math.max(1, Math.ceil((100 - clockPct) / 25));
        elClockBar.classList.toggle('is-pivot', isPivotReady);
        elClockLbl.textContent = st.campaignCompleted
          ? 'CAMPAIGN COMPLETE'
          : isPivotReady
            ? 'MAJOR BATTLE READY'
            : 'NEXT MAJOR BATTLE';
        elClockFill.style.width = `${clockPct}%`;
        elClockPct.textContent = st.campaignCompleted
          ? 'ARAVEL GATE SECURED ✓'
          : isPivotReady
            ? 'LAUNCH TO ADVANCE'
            : `${missionsLeft} MISSION${missionsLeft > 1 ? 'S' : ''} AWAY`;
      }

      // Dynamic Plain-English Campaign Goal line at bottom of map
      const elGoalTxt = document.getElementById('camp-goal-text');
      if (elGoalTxt) {
        if (st.campaignCompleted) {
          elGoalTxt.textContent = 'Aravel Gate secured! Keep flying missions or start a New Run with another faction.';
        } else if (isPivotReady) {
          elGoalTxt.textContent = 'Major Battle ready! Prep your ship in the Ready Room and launch the decisive engagement.';
        } else if ((st.act || 1) === 1) {
          elGoalTxt.textContent = 'Pick a mission to earn Salvage & Prestige. Win ~4 missions to trigger a Major Battle and unlock your Corvette.';
        } else if ((st.act || 1) === 2) {
          elGoalTxt.textContent = 'Push deeper into the Aravel system. Trigger the next Major Battle to unlock your Frigate.';
        } else {
          elGoalTxt.textContent = 'Build your strength for the final Battle of Aravel Gate.';
        }
      }

      // Miner Allies (Aravel Union) Status — shown inside Ready Room next to Free Favors
      const uStage = this.campaign.getUnionStage();
      const elUStage = document.getElementById('camp-union-stage-tag');
      const elUFill = document.getElementById('camp-union-trust-fill');
      const elUDesc = document.getElementById('camp-union-desc');
      if (elUStage) {
        const minerWord = uStage.stage === 1 ? 'FRIENDLY' : uStage.stage === 2 ? 'WARY' : 'HOSTILE';
        elUStage.textContent = `${minerWord} (${Math.round(st.unionTrust)}%)`;
        elUStage.className = `camp-union-stage stage-${uStage.stage}`;
      }
      if (elUFill) elUFill.style.width = `${Math.round(st.unionTrust)}%`;
      if (elUDesc) elUDesc.textContent = uStage.desc;

      // Progressive Reveal: Primary Rival Supply (hidden on Turn 1 until Turn 2+ or a line is disrupted)
      const mainRival = (prof && prof.rivals && prof.rivals[0]) || 'concord';
      const elEconHead = document.getElementById('camp-econ-heading');
      if (elEconHead) elEconHead.textContent = 'RIVAL SUPPLY';
      const elSupplyWrap = document.getElementById('camp-supply-wrap');
      const elSupply = document.getElementById('camp-supply-pills');
      const elSupplyStatus = document.getElementById('camp-supply-summary-status');
      const btnSupplyToggle = document.getElementById('btn-camp-supply-toggle');
      let shortageCount = 0;
      if (elSupply) {
        const sup = this.campaign.getFactionSupplyState(mainRival);
        let okCount = 0;
        const totalCount = cd.RESOURCE_IDS.length;
        elSupply.innerHTML = cd.RESOURCE_IDS.map((rid) => {
          const r = sup[rid];
          if (!r) return '';
          if (r.shortage) shortageCount++;
          else okCount++;
          const status = r.shortage ? (r.disruptedTurns > 0 ? `CUT (${r.disruptedTurns}t)` : 'LOW') : 'OK';
          return `<span class="camp-res-pill${r.shortage ? ' is-shortage' : ''}" title="${r.name}: ${r.combatEffectDesc}">${r.shortName}: ${status}</span>`;
        }).join('');
        if (elSupplyStatus) {
          elSupplyStatus.textContent =
            shortageCount > 0
              ? `⚠ ${shortageCount} CUT ▾`
              : `${okCount}/${totalCount} ACTIVE ▾`;
        }
        if (btnSupplyToggle) {
          btnSupplyToggle.classList.toggle('has-shortage', shortageCount > 0);
        }
      }
      const showSupply = (st.turn || 1) >= 2 || shortageCount > 0;
      if (elSupplyWrap) {
        elSupplyWrap.classList.toggle('hidden', !showSupply);
      }

      // Selected Sector Compact Strip (show passage alert only on active collapse/restriction)
      const secId = (selectedOp && selectedOp.sectorId) || this.campaignSelectedSectorId;
      const sec = cd.getSector(secId) || cd.SECTORS[0];
      const revealed = Boolean(st.revealedSectors[sec.id]);
      const owner = revealed ? st.sectorOwners[sec.id] || sec.initialOwner : 'unclaimed';
      const ownerLabels = {
        treaty: 'BELLAR TREATY',
        concord: 'MERIDIAN CONCORD',
        freehold: 'FARLINE',
        union: 'ARAVEL UNION',
        unclaimed: 'UNCHARTED'
      };
      const elZone = document.getElementById('camp-sec-zone');
      const elName = document.getElementById('camp-sec-name');
      const elOwner = document.getElementById('camp-sec-owner');
      const elPass = document.getElementById('camp-sec-passage');
      if (elZone) elZone.textContent = sec.zone;
      if (elName) elName.textContent = revealed ? sec.name : `? ${sec.name}`;
      if (elOwner) elOwner.textContent = ownerLabels[owner] || owner.toUpperCase();
      if (elPass) {
        if (sec.id === 'lantern_cut' && (st.lanternCutCollapsedTurns || 0) > 0) {
          elPass.textContent = `LANTERN CUT COLLAPSED (${st.lanternCutCollapsedTurns} turns) · Passage sealed`;
          elPass.classList.remove('hidden');
        } else if (sec.id === 'dusk_yard' && !uStage.duskYardOpen) {
          elPass.textContent = 'DUSK YARD RESTRICTED · Miners Wary';
          elPass.classList.remove('hidden');
        } else {
          elPass.classList.add('hidden');
        }
      }

      // Streamlined Numbered 1-3 Mission Cards (matched to numbered pins on the Solar Map!)
      const elOpsTabLbl = document.getElementById('camp-ops-tab-label');
      if (elOpsTabLbl) {
        elOpsTabLbl.textContent =
          turnOps.length === 1 && turnOps[0].isPivot
            ? `★ MAJOR BATTLE`
            : `PICK MISSION (${turnOps.length})`;
      }
      const elOpsList = document.getElementById('camp-turn-ops-list');
      if (elOpsList) {
        elOpsList.innerHTML = turnOps
          .map((op, idx) => {
            const isSel = selectedOp && selectedOp.id === op.id;
            const cls = [
              'op-card',
              isSel ? 'selected' : '',
              op.isWreckRecovery ? 'is-wreck' : '',
              op.isFollowUp ? 'is-followup' : '',
              op.isPivot ? 'is-pivot' : ''
            ]
              .filter(Boolean)
              .join(' ');
            const hasSpecial = Boolean(
              op.isUnderdog ||
                op.isFollowUp ||
                op.isWreckRecovery ||
                op.isPivot
            );
            const t3Cls = op.isUnderdog || op.isPivot ? 't-risk' : 't-special';
            const cleanTag3 = op.isUnderdog
              ? 'HARD · +1 PRESTIGE'
              : op.isPivot
                ? 'MAJOR BATTLE'
                : op.isWreckRecovery
                  ? 'RECOVER GEAR'
                  : op.tag3 || 'SPECIAL';
            const tag3Html = hasSpecial
              ? `<span class="op-tag ${t3Cls}">${cleanTag3}</span>`
              : '';
            const resKey = op.resourceImpact || op.stakeResource;
            const resDef = resKey && cd.RESOURCES ? cd.RESOURCES[resKey] : null;
            const stakeHtml =
              showSupply && resDef
                ? `<span class="op-tag t-stake">WEAKENS RIVAL ${resDef.shortName}</span>`
                : '';
            const opSec = cd.getSector ? cd.getSector(op.sectorId) : null;
            const opStory =
              HB.StoryData && typeof HB.StoryData.getMissionStory === 'function'
                ? HB.StoryData.getMissionStory(op, st.playerFaction || 'treaty', opSec)
                : null;
            const storyHookHtml =
              opStory && opStory.cardHook
                ? `<div class="op-card-story">${opStory.cardHook}</div>`
                : '';
            const tiersHtml = isSel
              ? `<div class="op-card-tiers"><strong>GOAL:</strong> ${op.tier1Desc}<br/><strong>BONUS:</strong> ${op.tier2Desc}</div>`
              : '';
            const opEnemyLabel =
              (HB.Factions && HB.Factions.getFaction && HB.Factions.getFaction(op.enemyFaction || 'concord')?.shortName) ||
              ownerLabels[op.enemyFaction] ||
              (op.enemyFaction || 'CONCORD').toUpperCase();
            return (
              `<button type="button" class="${cls}" data-select-op="${op.id}">` +
              `<div class="op-card-top">` +
              `<span class="op-card-title-wrap"><span class="op-num-badge">${idx + 1}</span><span class="op-card-title">${op.title}</span></span>` +
              `<span class="op-card-enemy">VS ${opEnemyLabel}</span>` +
              `</div>` +
              `<div class="op-card-tags">` +
              `<span class="op-tag t-mode">${op.tag1 || op.modeLabel}</span>` +
              stakeHtml +
              tag3Html +
              `</div>` +
              storyHookHtml +
              tiersHtml +
              `</button>`
            );
          })
          .join('');

        elOpsList.querySelectorAll('[data-select-op]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const picked = this.campaign.selectOp(btn.dataset.selectOp);
            if (picked && picked.sectorId) {
              this.campaignSelectedSectorId = picked.sectorId;
            }
            this.syncCampaignUI();
          });
        });
      }

      const elMods = document.getElementById('camp-enemy-mods');
      const btnLaunch = document.getElementById('btn-launch-campaign-mission');
      const elReadyOpCode = document.getElementById('camp-ready-op-code');
      const elReadyOpTitle = document.getElementById('camp-ready-op-title');
      const elReadyOpEnemy = document.getElementById('camp-ready-op-enemy');
      const elReadyOpGoal = document.getElementById('camp-ready-op-goal');
      if (selectedOp) {
        const enemyMods = this.campaign.getEnemyCombatModifiers(selectedOp.enemyFaction);
        if (elMods) {
          if (enemyMods.activeTags.length > 0) {
            elMods.classList.remove('hidden');
            elMods.innerHTML = enemyMods.activeTags
              .map((t) => `<span class="camp-mod-chip">${t.label}</span>`)
              .join('');
          } else {
            elMods.classList.add('hidden');
            elMods.innerHTML = '';
          }
        }
        const selEnemyLabel =
          (HB.Factions && HB.Factions.getFaction && HB.Factions.getFaction(selectedOp.enemyFaction || 'concord')?.shortName) ||
          ownerLabels[selectedOp.enemyFaction] ||
          (selectedOp.enemyFaction || 'CONCORD').toUpperCase();
        if (elReadyOpCode) elReadyOpCode.textContent = selectedOp.code || 'OP';
        if (elReadyOpTitle) elReadyOpTitle.textContent = selectedOp.title || 'ACTIVE SORTIE';
        if (elReadyOpEnemy) elReadyOpEnemy.textContent = `VS ${selEnemyLabel}`;
        if (elReadyOpGoal) {
          elReadyOpGoal.textContent = `GOAL: ${selectedOp.tier1Desc || 'Complete primary goal'} · BONUS: ${selectedOp.tier2Desc || 'Clear all hostiles'}`;
        }
        if (btnLaunch) {
          btnLaunch.textContent = `LAUNCH ${selectedOp.code || 'OP'} · ${selectedOp.title.toUpperCase()}`;
        }
      }

      // Active Field Mods + Low-Prestige Handler Wingman Badge + Queued Union Favor + Inline Pending Mod Picker
      const activeModIds = st.activeFieldMods || [];
      const maxSlots = this.campaign.getMaxFieldModSlots();
      const hasPendingMods = Boolean(
        st.pendingModChoices && Array.isArray(st.pendingModChoices.choices) && st.pendingModChoices.choices.length > 0
      );
      const elModsStrip = document.getElementById('camp-mods-strip');
      const elModsLbl = document.getElementById('camp-mods-label');
      const elModsList = document.getElementById('camp-active-mods-list');
      const elHandlerBadge = document.getElementById('camp-handler-badge');
      const elFavorTag = document.getElementById('camp-favor-active-tag');
      const elPendingBox = document.getElementById('camp-pending-mod-box');

      if (elModsStrip) {
        elModsStrip.classList.toggle('hidden', activeModIds.length === 0 && !hasPendingMods);
      }
      if (elModsLbl) elModsLbl.textContent = `ACTIVE FIELD MODS (${activeModIds.length} / ${maxSlots})`;
      if (elHandlerBadge) {
        const hw = this.campaign.getHandlerWingmanSpec ? this.campaign.getHandlerWingmanSpec() : null;
        if (hw) {
          elHandlerBadge.textContent = `HANDLER: ${hw.name}`;
          elHandlerBadge.classList.remove('hidden');
        } else {
          elHandlerBadge.classList.add('hidden');
        }
      }
      if (elFavorTag) {
        if (st.activeUnionFavor) {
          const fav = cd.getUnionFavor(st.activeUnionFavor);
          elFavorTag.textContent = fav ? `✓ ${fav.shortLabel}` : '✓ UNION PERK READY';
          elFavorTag.classList.remove('hidden');
        } else {
          elFavorTag.classList.add('hidden');
        }
      }
      if (elModsList) {
        elModsList.innerHTML = activeModIds
          .map((mid) => {
            const mod = cd.getFieldMod(mid);
            if (!mod) return '';
            return `<span class="camp-field-mod-chip" title="${mod.effect}">${mod.name} <em>${mod.shortEffect}</em></span>`;
          })
          .join('');
      }
      if (elPendingBox) {
        const pend = st.pendingModChoices;
        if (pend && Array.isArray(pend.choices) && pend.choices.length > 0) {
          elPendingBox.classList.remove('hidden');
          const rerolls = pend.rerollsLeft || 0;
          elPendingBox.innerHTML =
            `<div class="camp-pending-head">` +
            `<span>★ UNCLAIMED FIELD MOD — PICK 1 OF 3</span>` +
            `<button type="button" class="camp-mini-btn" id="btn-camp-inline-reroll"${rerolls <= 0 ? ' disabled' : ''}>↻ REROLL (${rerolls})</button>` +
            `</div>` +
            `<div class="camp-pending-btns">` +
            pend.choices
              .map((cid) => {
                const mod = cd.getFieldMod(cid);
                if (!mod) return '';
                return `<button type="button" class="camp-pending-pick" data-inline-mod="${mod.id}"><strong>${mod.name}</strong><span>${mod.shortEffect}</span></button>`;
              })
              .join('') +
            `</div>`;
          elPendingBox.querySelectorAll('[data-inline-mod]').forEach((b) => {
            b.addEventListener('click', () => {
              if (this.campaign.pickFieldMod(b.dataset.inlineMod)) {
                this.syncCampaignUI();
              }
            });
          });
          const btnIR = elPendingBox.querySelector('#btn-camp-inline-reroll');
          if (btnIR) {
            btnIR.addEventListener('click', () => {
              if (this.campaign.rerollFieldMods()) this.syncCampaignUI();
            });
          }
        } else {
          elPendingBox.classList.add('hidden');
          elPendingBox.innerHTML = '';
        }
      }

      // Dynamic Faction Drydock (Hide locked PR 7+ prototypes & banner until Prestige 6+)
      const elDryHead = document.getElementById('camp-drydock-heading');
      if (elDryHead && prof) elDryHead.textContent = `${prof.drydockName.toUpperCase()} · UPGRADES`;
      const elDisc = document.getElementById('camp-drydock-discount-tag');
      if (elDisc) elDisc.classList.toggle('hidden', !st.drydockDiscountNext);

      let canBuyAnyUpgrade = false;
      const elDryList = document.getElementById('camp-drydock-list');
      if (elDryList && Array.isArray(cd.DRYDOCK_UPGRADES)) {
        const levels = st.drydockLevels || {};
        let hiddenProtoCount = 0;
        const rowsHtml = cd.DRYDOCK_UPGRADES.map((u) => {
          const lv = levels[u.id] || 0;
          const maxed = lv >= u.maxLevel;
          const prLocked = Boolean(u.requiresPrestige && prestige < u.requiresPrestige);
          if (prLocked) {
            hiddenProtoCount++;
            return '';
          }
          const nextCost = maxed ? 0 : this.campaign.getDrydockUpgradeCost(u.id);
          const canBuy = !maxed && salvage >= nextCost;
          if (canBuy) canBuyAnyUpgrade = true;
          let pips = '';
          for (let p = 0; p < u.maxLevel; p++) {
            pips += `<span class="drydock-pip${p < lv ? ' filled' : ''}"></span>`;
          }
          const curTxt = lv > 0 ? `<strong>${u.effectText(lv)}</strong> · ` : '';
          const rowCls = `drydock-row${u.requiresPrestige ? ' is-proto' : ''}${!canBuy && !maxed ? ' is-unaffordable' : ''}`;
          const btnLabel = maxed ? 'MAXED' : `⚙ ${nextCost}`;
          return (
            `<div class="${rowCls}">` +
            `<div class="drydock-info">` +
            `<div class="drydock-title-row"><span class="drydock-name">${u.name}</span><span class="drydock-pips">${pips}</span></div>` +
            `<div class="drydock-desc">${curTxt}${u.perLevelDesc}</div>` +
            `</div>` +
            `<button type="button" class="drydock-buy-btn${maxed ? ' is-maxed' : ''}" data-buy-upgrade="${u.id}"${!canBuy ? ' disabled' : ''}>${btnLabel}</button>` +
            `</div>`
          );
        }).join('');
        // Only hint at Prestige 7+ Prototypes once player reaches Prestige 6+
        const protoHintHtml =
          hiddenProtoCount > 0 && prestige >= 6
            ? `<div class="drydock-proto-hint">★ 1 Prestige away from unlocking ${hiddenProtoCount} Prototype Upgrades (Prestige 7+)</div>`
            : '';
        elDryList.innerHTML = rowsHtml + protoHintHtml;
        elDryList.querySelectorAll('[data-buy-upgrade]').forEach((b) => {
          b.addEventListener('click', () => {
            if (this.campaign.buyDrydockUpgrade(b.dataset.buyUpgrade)) {
              this.syncCampaignUI();
            }
          });
        });
      }

      const canClaimFavor = this.campaign.canClaimUnionFavor();
      const elPerkDot = document.getElementById('camp-perk-tab-dot');
      if (elPerkDot) elPerkDot.classList.toggle('hidden', !canClaimFavor);

      const elFavStatus = document.getElementById('camp-favor-status');
      const elFavList = document.getElementById('camp-favors-list');
      const elMinerSub = document.getElementById('camp-miner-sub');
      if (elFavStatus) {
        if (st.activeUnionFavor) {
          elFavStatus.textContent = 'CLAIMED ✓';
          elFavStatus.className = 'camp-favor-status active';
        } else if (uStage.stage !== 1) {
          elFavStatus.textContent = 'MINERS WARY';
          elFavStatus.className = 'camp-favor-status locked';
        } else if ((st.unionFavorCooldown || 0) > 0) {
          elFavStatus.textContent = `COOLDOWN (${st.unionFavorCooldown}t)`;
          elFavStatus.className = 'camp-favor-status locked';
        } else {
          elFavStatus.textContent = 'PICK 1 FREE';
          elFavStatus.className = 'camp-favor-status ready';
        }
      }
      if (elFavList && Array.isArray(cd.UNION_FAVORS)) {
        if (st.activeUnionFavor) {
          const fav = cd.getUnionFavor(st.activeUnionFavor);
          if (elMinerSub) elMinerSub.textContent = 'Miner support is locked in for this sortie.';
          elFavList.innerHTML =
            `<div class="camp-favor-claimed-card">` +
            `<div class="camp-favor-claimed-title">✓ ${fav ? fav.name : 'Miner Support Active'}</div>` +
            `<div class="camp-favor-claimed-desc">${fav ? fav.desc : 'Active for your next launch.'}</div>` +
            `<button type="button" class="camp-favor-go-upgrades" id="btn-favor-jump-upgrades">Check Ship Upgrades (⚙ ${salvage}) →</button>` +
            `</div>`;
          const btnJump = document.getElementById('btn-favor-jump-upgrades');
          if (btnJump) {
            btnJump.addEventListener('click', () => this.setCampaignPrepTab('upgrades', true));
          }
        } else if (!canClaimFavor) {
          const reason =
            uStage.stage !== 1
              ? 'Aravel Union miners are no longer Friendly. Protect neutral miner vessels in combat to regain free support.'
              : `Miner support is recharging (${st.unionFavorCooldown} mission${st.unionFavorCooldown > 1 ? 's' : ''} remaining).`;
          if (elMinerSub) elMinerSub.textContent = 'No free perk available before this sortie.';
          elFavList.innerHTML = `<div class="camp-favor-unavail-card">${reason}</div>`;
        } else {
          if (elMinerSub) elMinerSub.textContent = 'Neutral belt miners will lend you 1 free boost for this sortie.';
          elFavList.innerHTML = cd.UNION_FAVORS.map((f) => {
            return (
              `<div class="favor-row">` +
              `<div class="favor-info">` +
              `<span class="favor-name">${f.name}</span>` +
              `<span class="favor-desc">${f.desc}</span>` +
              `</div>` +
              `<button type="button" class="favor-claim-btn" data-claim-favor="${f.id}">CLAIM</button>` +
              `</div>`
            );
          }).join('');
          elFavList.querySelectorAll('[data-claim-favor]').forEach((b) => {
            b.addEventListener('click', () => {
              const res = this.campaign.claimUnionFavor(b.dataset.claimFavor);
              if (res && res.ok) {
                this.syncCampaignUI();
              }
            });
          });
        }
      }

      const hasReadyAlert = canBuyAnyUpgrade || canClaimFavor || hasPendingMods;
      const elReadyDot = document.getElementById('camp-ready-alert-dot');
      if (elReadyDot) {
        elReadyDot.classList.toggle('hidden', !hasReadyAlert);
      }
      const elBtnViewDry = document.getElementById('btn-camp-view-drydock');
      if (elBtnViewDry) {
        elBtnViewDry.classList.toggle('has-alert', hasReadyAlert);
      }

      const elLoreNote = document.getElementById('camp-clone-lore-note');
      if (elLoreNote && prof) {
        const bayNote =
          prof.bayLoreNote ||
          'Off-world commanders back up across faction vats; mortal Aravel Union crews have no vats and bitterly call outsiders "Spares."';
        elLoreNote.innerHTML =
          `<strong>${prof.bayName.toUpperCase()} · ${cloneLabel}:</strong> ${bayNote}`;
      }

      // Dynamic Faction Flagship Hull Names — Hide locked hulls & hide switcher until 2+ hulls unlocked!
      const elFlagLbl = document.getElementById('camp-flagship-label');
      const elFlagName = document.getElementById('camp-flagship-name');
      if (elFlagLbl && prof) elFlagLbl.textContent = `${prof.shortName} FLAGSHIP`;
      const hullPills = document.getElementById('camp-hull-pills');
      const facNames = {
        treaty: { fighter_mk1: 'Kestrel Fighter', bomber_mk1: 'Harrier Bomber', corvette_mk1: 'Vanguard Corvette', frigate_mk1: 'Aegis Frigate', destroyer_mk1: 'Valkyrie Destroyer', cruiser_mk1: 'Sovereign Cruiser' },
        concord: { fighter_mk1: 'Sceptre Fighter', bomber_mk1: 'Halberd Bomber', corvette_mk1: 'Signet Corvette', frigate_mk1: 'Regent Frigate', destroyer_mk1: 'Vindicator Destroyer', cruiser_mk1: 'Imperator Cruiser' },
        freehold: { fighter_mk1: 'Scrapper Fighter', bomber_mk1: 'Brimstone Bomber', corvette_mk1: 'Mule-Rig Corvette', frigate_mk1: 'Ironclad Frigate', destroyer_mk1: 'Corsair Destroyer', cruiser_mk1: 'Foundry Cruiser' }
      };
      const names = facNames[st.playerFaction || 'treaty'] || facNames.treaty;
      const curName = names[this.playerShipClass || 'fighter_mk1'] || 'Fighter';
      if (elFlagName) elFlagName.textContent = curName;
      if (this.elTopbarHullTag && prof) {
        this.elTopbarHullTag.textContent = `${prof.shortName.replace('THE ', '')} · ${curName.toUpperCase()}`;
      }
      if (hullPills) {
        let unlockedCount = 0;
        hullPills.querySelectorAll('.camp-hull-btn').forEach((btn) => {
          const hid = btn.dataset.hull;
          const unlocked = this.campaign.isHullUnlocked(hid);
          if (unlocked) unlockedCount++;
          btn.classList.toggle('hidden', !unlocked);
          btn.classList.toggle('locked', !unlocked);
          btn.classList.toggle('selected', unlocked && this.playerShipClass === hid);
          btn.textContent = names[hid];
          btn.title = unlocked ? `Deploy ${names[hid]}` : '';
        });
        hullPills.classList.toggle('hidden', unlockedCount <= 1);
      }

      if (!this._campaignPrepTabUserChosen) {
        this.campaignReadyPrepTab = canClaimFavor ? 'perks' : 'upgrades';
      }
      this._syncCampaignPrepTabs();
      this._renderLoadoutPresetCards('camp-ready-presets-grid');
      this.redrawReadyHangar();
      this.redrawCampaignMap();
    }

    /**
     * High-angle top-down Expanse CIC perspective projector (looking DOWN from above:
     * bottom/front edge ny > 0 appears slightly closer/wider, top/far edge ny < 0 recedes).
     */
    _getCampaignMapProjector(w, h) {
      const zoom = this.campaignMapZoom || 1.0;
      const R = Math.min(w * 0.56, h * 0.54) * zoom;
      const cx = w * 0.5 + (this.campaignMapPanX || 0);
      const cy = h * 0.49 + (this.campaignMapPanY || 0);
      const squashY = 0.85;
      const project = (nx, ny) => {
        const persp = 1 / (1 - ny * 0.14);
        return {
          x: cx + nx * R * persp,
          y: cy + ny * R * squashY * persp,
          persp
        };
      };
      return { w, h, cx, cy, R, zoom, squashY, project };
    }

    redrawCampaignMap() {
      const canvas = this.elCampaignCanvas;
      if (!canvas || !this.campaign || !HB.CampaignData) return;
      const ctx = canvas.getContext && canvas.getContext('2d');
      if (!ctx) return;

      const rect = canvas.getBoundingClientRect();
      const w = Math.max(360, Math.round(rect.width || canvas.width || 760));
      const h = Math.max(240, Math.round(rect.height || canvas.height || 520));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const proj = this._getCampaignMapProjector(w, h);
      const { cx, cy, R, zoom, project } = proj;
      const cd = HB.CampaignData;
      const st = this.campaign.state;
      const activeRaidLane = this.campaign.getActiveRaidLane();
      const animT = this.campaignMapAnimTime || 0;

      const FACTION_COLS = {
        treaty: '#38bdf8',
        concord: '#fb7185',
        freehold: '#fbbf24',
        union: '#34d399',
        unclaimed: '#64748b'
      };

      const posOf = (sectorId) => {
        const np = this.campaign.getSectorNormPos(sectorId);
        return project(np.x, np.y);
      };

      const drawOrbitEllipse = (normR, steps) => {
        const n = steps || 72;
        ctx.beginPath();
        for (let i = 0; i <= n; i++) {
          const a = (i / n) * Math.PI * 2;
          const pt = project(Math.cos(a) * normR, Math.sin(a) * normR);
          if (i === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
      };

      // 1. Deep-Space Radial Backdrop & Subtle Twinkling Starfield
      const bgGrad = ctx.createRadialGradient(cx, cy, 18, cx, cy, Math.max(w, h) * 0.72);
      bgGrad.addColorStop(0, '#091529');
      bgGrad.addColorStop(0.65, '#050b18');
      bgGrad.addColorStop(1, '#02050d');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < 140; i++) {
        const h1 = Math.sin(i * 19.31 + 1.7) * 43758.5453;
        const h2 = Math.sin(i * 91.73 + 3.1) * 24634.6345;
        const sx = (h1 - Math.floor(h1)) * w;
        const sy = (h2 - Math.floor(h2)) * h;
        const sr = 0.55 + (i % 3) * 0.35;
        const tw = 0.65 + 0.35 * Math.sin(animT * 1.6 + i);
        ctx.fillStyle = `rgba(210, 232, 255, ${(0.14 + (i % 5) * 0.08) * tw})`;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Expanse CIC Top-Down Polar Grid & Outer Astrolabe Compass Ticks
      ctx.save();
      const polarRings = [
        { r: 0.27, label: '1.5 AU' },
        { r: 0.40, label: '' },
        { r: 0.56, label: 'CINDER BELT' },
        { r: 0.78, label: '' },
        { r: 0.96, label: '9.6 AU · OUTER RIM' }
      ];
      ctx.font = '700 8.5px ui-monospace, Menlo, Consolas, monospace';
      ctx.textAlign = 'center';
      for (let ri = 0; ri < polarRings.length; ri++) {
        const ring = polarRings[ri];
        drawOrbitEllipse(ring.r, 84);
        ctx.strokeStyle =
          ri === polarRings.length - 1
            ? 'rgba(116, 186, 238, 0.24)'
            : 'rgba(86, 168, 226, 0.13)';
        ctx.lineWidth = ri === polarRings.length - 1 ? 1.15 : 0.9;
        ctx.stroke();
        if (ring.label) {
          const topPt = project(0, -ring.r);
          ctx.fillStyle = 'rgba(148, 190, 226, 0.42)';
          ctx.fillText(ring.label, topPt.x, topPt.y - 5);
        }
      }

      // 24 subtle azimuth ticks around outer compass rim + 8 faint radial spokes
      for (let k = 0; k < 24; k++) {
        const ang = (k / 24) * Math.PI * 2;
        const isMajor = k % 3 === 0;
        const p0 = project(Math.cos(ang) * (isMajor ? 0.14 : 0.93), Math.sin(ang) * (isMajor ? 0.14 : 0.93));
        const p1 = project(Math.cos(ang) * 0.985, Math.sin(ang) * 0.985);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.strokeStyle = isMajor ? 'rgba(86, 168, 226, 0.085)' : 'rgba(125, 211, 252, 0.22)';
        ctx.lineWidth = isMajor ? 0.85 : 1.0;
        ctx.stroke();
      }
      ctx.restore();

      // 3. Tilted 360° Cinder Belt Debris Field (340 crisp dust & rock flecks with carved crossings!)
      ctx.save();
      drawOrbitEllipse(0.48, 84);
      ctx.strokeStyle = 'rgba(120, 152, 188, 0.09)';
      ctx.lineWidth = Math.max(24, R * 0.155);
      ctx.stroke();

      const angCinder = this.campaign.getSectorAngle('cinder_crossing');
      const angLantern = this.campaign.getSectorAngle('lantern_cut');
      const angQuiet = this.campaign.getSectorAngle('quiet');
      const beltDrift = ((st.turn || 1) - 1) * 2.8 * (Math.PI / 180) + animT * 0.008;
      const lanternCollapsed = (st.lanternCutCollapsedTurns || 0) > 0;

      for (let i = 0; i < 340; i++) {
        const h1 = Math.sin(i * 12.9898) * 43758.5453;
        const h2 = Math.sin(i * 78.233) * 24634.6345;
        const f1 = h1 - Math.floor(h1);
        const f2 = h2 - Math.floor(h2);
        const ang = f1 * Math.PI * 2 + beltDrift;
        const rr = 0.40 + f2 * 0.158;

        const dCinder = Math.abs(Math.atan2(Math.sin(ang - angCinder), Math.cos(ang - angCinder)));
        const dLantern = Math.abs(Math.atan2(Math.sin(ang - angLantern), Math.cos(ang - angLantern)));
        const dQuiet = Math.abs(Math.atan2(Math.sin(ang - angQuiet), Math.cos(ang - angQuiet)));
        if (dCinder < 0.082) continue;
        if (!lanternCollapsed && dLantern < 0.062) continue;
        if (dQuiet < 0.052 && rr > 0.448 && rr < 0.512) continue;

        const pt = project(Math.cos(ang) * rr, Math.sin(ang) * rr);
        const sz = (0.85 + (i % 3) * 0.55) * pt.persp;
        ctx.fillStyle =
          i % 7 === 0
            ? 'rgba(216, 232, 248, 0.48)'
            : i % 3 === 0
              ? 'rgba(156, 184, 214, 0.30)'
              : 'rgba(128, 154, 184, 0.20)';
        ctx.fillRect(pt.x, pt.y, sz, sz);
      }
      ctx.restore();

      // Active missions indexed 1..3
      const turnOps = this.campaign.getTurnOps ? this.campaign.getTurnOps() : [];
      const selectedOp = this.campaign.getSelectedOp ? this.campaign.getSelectedOp() : null;
      const opsBySector = {};
      turnOps.forEach((op, idx) => {
        if (!op || !op.sectorId) return;
        if (!opsBySector[op.sectorId]) opsBySector[op.sectorId] = [];
        opsBySector[op.sectorId].push({
          num: idx + 1,
          op,
          isSelected: Boolean(selectedOp && selectedOp.id === op.id)
        });
      });

      // 4. Individual Orbital Ellipses (highlight selected mission's orbital track!)
      ctx.save();
      cd.SECTORS.forEach((s) => {
        const revealed = Boolean(st.revealedSectors[s.id]);
        const hasMission = Boolean(opsBySector[s.id]);
        if (!revealed && !hasMission) return;
        if (s.beltCrossing || s.isPublicCrossing) return;
        const isSelOrbit = Boolean(
          (selectedOp && selectedOp.sectorId === s.id) || s.id === this.campaignSelectedSectorId
        );
        drawOrbitEllipse(s.r, 72);
        ctx.strokeStyle = isSelOrbit ? 'rgba(56, 189, 248, 0.42)' : 'rgba(125, 178, 224, 0.13)';
        ctx.lineWidth = isSelOrbit ? 1.35 : 0.85;
        ctx.stroke();
      });
      ctx.restore();

      // 5. Optional Freighter Trade Lanes (when ROUTES toggle enabled)
      if (this.campaignShowLanes) {
        cd.TRADE_LANES.forEach((lane, lIdx) => {
          const isRaidLane = activeRaidLane && activeRaidLane.id === lane.id;
          const nodeIds = this.campaign.getLaneNodes(lane);
          const pts = nodeIds.map((nid) => posOf(nid));
          ctx.save();
          ctx.strokeStyle = lane.color + (isRaidLane ? 'bb' : '55');
          ctx.lineWidth = isRaidLane ? 2.0 : 1.25;
          if (lane.dashed) ctx.setLineDash([4, 5]);
          for (let s = 0; s < pts.length - 1; s++) {
            const p0 = pts[s];
            const p1 = pts[s + 1];
            const mx = (p0.x + p1.x) * 0.5;
            const my = (p0.y + p1.y) * 0.5;
            const dStar = Math.hypot(mx - cx, my - cy);
            const push = dStar < R * 0.24 ? R * 0.26 - dStar : 14;
            const angOut = dStar > 1 ? Math.atan2(my - cy, mx - cx) : s;
            const cpx = mx + Math.cos(angOut) * push;
            const cpy = my + Math.sin(angOut) * push;

            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.quadraticCurveTo(cpx, cpy, p1.x, p1.y);
            ctx.stroke();

            const t = (animT * 0.16 + lIdx * 0.27 + s * 0.33) % 1;
            const u = 1 - t;
            const fx = u * u * p0.x + 2 * u * t * cpx + t * t * p1.x;
            const fy = u * u * p0.y + 2 * u * t * cpy + t * t * p1.y;
            ctx.fillStyle = isRaidLane ? '#fde68a' : lane.color;
            ctx.beginPath();
            ctx.arc(fx, fy, isRaidLane ? 2.8 : 2.0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.setLineDash([]);
          ctx.restore();
        });
      }

      // 6. Central Star: ARAVEL (Layered Volumetric Corona + Subtle Optical Flare)
      const starPt = project(0, 0);
      const starPulse = 1 + 0.04 * Math.sin(animT * 2.2);
      const starRad = Math.max(14, 17 * Math.min(1.25, Math.sqrt(zoom)));
      const corona = ctx.createRadialGradient(
        starPt.x,
        starPt.y,
        starRad * 0.2,
        starPt.x,
        starPt.y,
        starRad * 3.8 * starPulse
      );
      corona.addColorStop(0, '#ffffff');
      corona.addColorStop(0.22, '#ffd87a');
      corona.addColorStop(0.52, 'rgba(255, 178, 68, 0.22)');
      corona.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = corona;
      ctx.beginPath();
      ctx.arc(starPt.x, starPt.y, starRad * 3.8 * starPulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.strokeStyle = 'rgba(255, 232, 165, 0.38)';
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.moveTo(starPt.x - starRad * 2.6, starPt.y);
      ctx.lineTo(starPt.x + starRad * 2.6, starPt.y);
      ctx.moveTo(starPt.x, starPt.y - starRad * 1.2);
      ctx.lineTo(starPt.x, starPt.y + starRad * 1.2);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#fffbeb';
      ctx.beginPath();
      ctx.arc(starPt.x, starPt.y, starRad * 0.52, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '800 9px ui-monospace, Menlo, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(253, 230, 138, 0.88)';
      ctx.fillText('ARAVEL', starPt.x, starPt.y + starRad * 0.85 + 11);

      // Helper: Day/Night Lit 3D-feel Planet Sphere facing Aravel!
      const drawLitPlanet = (px, py, rad, baseHex, atmoHex) => {
        const sunAng = Math.atan2(starPt.y - py, starPt.x - px);
        if (atmoHex) {
          const halo = ctx.createRadialGradient(px, py, rad * 0.82, px, py, rad * 1.65);
          halo.addColorStop(0, atmoHex + '55');
          halo.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(px, py, rad * 1.65, 0, Math.PI * 2);
          ctx.fill();
        }
        const litX = px + Math.cos(sunAng) * rad * 0.44;
        const litY = py + Math.sin(sunAng) * rad * 0.44;
        const g = ctx.createRadialGradient(litX, litY, rad * 0.08, px, py, rad * 1.12);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.28, baseHex);
        g.addColorStop(0.76, baseHex + 'aa');
        g.addColorStop(1, '#060c1a');
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
        ctx.fillStyle = g;
        ctx.fill();

        // Crisp illuminated crescent rim facing Aravel
        ctx.beginPath();
        ctx.arc(px, py, rad, sunAng - 1.05, sunAng + 1.05);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.lineWidth = 1.15;
        ctx.stroke();
      };

      // 7. Animated Expanse Curved Burn Trajectory from Faction Homeworld -> Selected Mission
      const homeByFac = { treaty: 'osteron', concord: 'sarn', freehold: 'scrapyard' };
      const homeId = homeByFac[st.playerFaction] || 'osteron';
      const targetSecId = (selectedOp && selectedOp.sectorId) || this.campaignSelectedSectorId;
      const homeSec = cd.getSector(homeId);
      const targetSec = targetSecId ? cd.getSector(targetSecId) : null;
      if (homeSec && targetSec && homeSec.id !== targetSec.id) {
        const pA = posOf(homeSec.id);
        const pB = posOf(targetSec.id);
        const midX = (pA.x + pB.x) * 0.5;
        const midY = (pA.y + pB.y) * 0.5;
        // Bow arc slightly away from Aravel so burn vector never cuts through the star
        const dMidStar = Math.hypot(midX - starPt.x, midY - starPt.y);
        const bowDir = dMidStar > 1 ? Math.atan2(midY - starPt.y, midX - starPt.x) : -Math.PI * 0.5;
        const bowAmt = dMidStar < R * 0.35 ? R * 0.36 - dMidStar + 18 : 26;
        const cpX = midX + Math.cos(bowDir) * bowAmt;
        const cpY = midY + Math.sin(bowDir) * bowAmt;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(pA.x, pA.y);
        ctx.quadraticCurveTo(cpX, cpY, pB.x, pB.y);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.24)';
        ctx.lineWidth = 4.5;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(pA.x, pA.y);
        ctx.quadraticCurveTo(cpX, cpY, pB.x, pB.y);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.65;
        ctx.setLineDash([7, 5]);
        ctx.lineDashOffset = -animT * 26;
        ctx.stroke();
        ctx.setLineDash([]);

        // Animated transit pulse pip along burn curve
        const u = (animT * 0.26) % 1;
        const inv = 1 - u;
        const tx = inv * inv * pA.x + 2 * inv * u * cpX + u * u * pB.x;
        const ty = inv * inv * pA.y + 2 * inv * u * cpY + u * u * pB.y;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(tx, ty, 2.8, 0, Math.PI * 2);
        ctx.fill();

        // Midpoint Flip & Burn amber marker
        const fx = 0.25 * pA.x + 0.5 * cpX + 0.25 * pB.x;
        const fy = 0.25 * pA.y + 0.5 * cpY + 0.25 * pB.y;
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(fx, fy, 2.6, 0, Math.PI * 2);
        ctx.fill();

        // Subtle top-left Expanse CIC burn vector readout
        const nA = this.campaign.getSectorNormPos(homeSec.id);
        const nB = this.campaign.getSectorNormPos(targetSec.id);
        const auDist = Math.hypot(
          nA.x * (homeSec.au || 4.0) - nB.x * (targetSec.au || 4.0),
          nA.y * (homeSec.au || 4.0) - nB.y * (targetSec.au || 4.0)
        );
        const readout = `BURN VECTOR · ${homeSec.name.toUpperCase()} → ${targetSec.name.toUpperCase()} · ${Math.max(0.4, auDist).toFixed(1)} AU`;
        ctx.font = '700 9.5px ui-monospace, Menlo, Consolas, monospace';
        const tw = ctx.measureText(readout).width;
        ctx.fillStyle = 'rgba(4, 10, 22, 0.72)';
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
        ctx.lineWidth = 1;
        ctx.fillRect(10, 10, tw + 16, 22);
        ctx.strokeRect(10, 10, tw + 16, 22);
        ctx.fillStyle = '#bae6fd';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(readout, 18, 21);
        ctx.restore();
      }

      // 8. Pass 1: Draw Revealed Celestial Bodies (depth-sorted top to bottom for top-down overlap!)
      const visibleSectors = cd.SECTORS.filter(
        (s) => Boolean(st.revealedSectors[s.id]) || Boolean(opsBySector[s.id])
      ).map((s) => ({ s, p: posOf(s.id) }));
      visibleSectors.sort((a, b) => a.p.y - b.p.y);

      visibleSectors.forEach(({ s, p }) => {
        const sectorOps = opsBySector[s.id] || [];
        const hasMission = sectorOps.length > 0;
        const revealed = Boolean(st.revealedSectors[s.id]);
        const owner = revealed ? st.sectorOwners[s.id] || s.initialOwner : 'unclaimed';
        const fCol = FACTION_COLS[owner] || '#64748b';
        const isSel =
          s.id === this.campaignSelectedSectorId || (selectedOp && selectedOp.sectorId === s.id);
        const isHov = s.id === this.campaignHoveredSectorId;
        const primaryOp = sectorOps.find((x) => x.isSelected) || sectorOps[0] || null;
        const isSelectedOpTarget = Boolean(primaryOp && primaryOp.isSelected);
        const sz = s.size * Math.min(1.3, Math.max(0.92, Math.sqrt(zoom))) * p.persp;

        ctx.save();
        ctx.globalAlpha = hasMission || isSel || isHov ? 1.0 : 0.72;

        // Rotating Target Acquisition Reticle on selected / hovered node
        if (isSelectedOpTarget || isSel || isHov) {
          const rr = sz + (isSelectedOpTarget ? 10 : 7);
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(animT * (isSelectedOpTarget ? 0.65 : -0.4));
          ctx.strokeStyle = isSelectedOpTarget ? '#38bdf8' : isSel ? '#e2e8f0' : fCol;
          ctx.lineWidth = isSelectedOpTarget ? 2.0 : 1.3;
          for (let b = 0; b < 4; b++) {
            const a0 = (b * Math.PI) / 2 - 0.34;
            const a1 = (b * Math.PI) / 2 + 0.34;
            ctx.beginPath();
            ctx.arc(0, 0, rr, a0, a1);
            ctx.stroke();
          }
          ctx.restore();
        } else if (primaryOp) {
          const pulse = 0.5 + 0.5 * Math.sin(animT * 3.8);
          ctx.strokeStyle = primaryOp.op.isPivot ? '#f59e0b' : 'rgba(125, 211, 252, 0.55)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(p.x, p.y, sz + 5 + pulse * 3.0, 0, Math.PI * 2);
          ctx.stroke();
        }

        if (s.isGate) {
          // Glowing rotating ancient Aravel Gate ring
          ctx.save();
          ctx.translate(p.x, p.y);
          const gg = ctx.createRadialGradient(0, 0, 1, 0, 0, sz * 1.45);
          gg.addColorStop(0, 'rgba(192, 132, 252, 0.55)');
          gg.addColorStop(0.6, 'rgba(56, 189, 248, 0.18)');
          gg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = gg;
          ctx.beginPath();
          ctx.arc(0, 0, sz * 1.45, 0, Math.PI * 2);
          ctx.fill();
          ctx.rotate(animT * 0.35);
          ctx.strokeStyle = '#d8b4fe';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.ellipse(0, 0, sz * 1.05, sz * 0.65, 0.25, 0, Math.PI * 2);
          ctx.stroke();
          for (let k = 0; k < 4; k++) {
            const a = (k * Math.PI) / 2;
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(Math.cos(a) * sz * 1.05, Math.sin(a) * sz * 0.65, 1.6, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        } else if (s.beltCrossing || s.isPublicCrossing) {
          const collapsed = s.id === 'lantern_cut' && lanternCollapsed;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(Math.PI / 4);
          ctx.strokeStyle = collapsed ? '#ef4444' : fCol;
          ctx.fillStyle = collapsed ? 'rgba(239, 68, 68, 0.28)' : 'rgba(10, 20, 36, 0.9)';
          ctx.lineWidth = 1.8;
          ctx.fillRect(-sz * 0.62, -sz * 0.62, sz * 1.24, sz * 1.24);
          ctx.strokeRect(-sz * 0.62, -sz * 0.62, sz * 1.24, sz * 1.24);
          ctx.restore();
        } else if (s.id === 'sarn' || s.id === 'sarn_nadir') {
          // Twin industrial moons orbiting each other
          const off = sz * 0.48;
          const a1 = animT * 0.5;
          drawLitPlanet(p.x + Math.cos(a1) * off, p.y + Math.sin(a1) * off * 0.75, sz * 0.72, s.color || '#f87171', '#fb7185');
          drawLitPlanet(p.x - Math.cos(a1) * off, p.y - Math.sin(a1) * off * 0.75, sz * 0.56, '#fda4af', null);
          ctx.strokeStyle = fCol;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.arc(p.x, p.y, sz + 2.5, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          const atmo = s.id === 'osteron' ? '#7dd3fc' : s.id === 'hearth' ? '#34d399' : null;
          drawLitPlanet(p.x, p.y, sz * 0.92, revealed ? s.color : '#475569', atmo);
          // Thin faction ownership ring
          ctx.strokeStyle = fCol;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(p.x, p.y, sz + 2.0, 0, Math.PI * 2);
          ctx.stroke();
          if (s.id === 'pell' || s.id === 'pell_grit') {
            const ma = animT * 0.85;
            ctx.fillStyle = '#e2e8f0';
            ctx.beginPath();
            ctx.arc(p.x + Math.cos(ma) * (sz + 6), p.y + Math.sin(ma) * (sz + 6) * 0.7, 2.0, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        const labelOffsets = {
          pell_grit: { dx: -16, dy: 4 },
          scrapyard: { dx: 18, dy: -2 },
          quiet: { dx: 0, dy: 2 }
        };
        const loff = labelOffsets[s.id] || { dx: 0, dy: 0 };
        ctx.font =
          (hasMission || isSel ? '800 11px' : '600 9.5px') + ' ui-monospace, Menlo, Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = isSelectedOpTarget ? '#ffffff' : hasMission ? '#e2e8f0' : 'rgba(186, 204, 224, 0.78)';
        ctx.fillText(s.name, p.x + loff.dx, p.y + sz + 15 + loff.dy);
        ctx.restore();
      });

      // 9. Pass 2: Draw crisp numbered Mission Pins (1, 2, 3) cleanly above active mission sectors
      Object.keys(opsBySector).forEach((secId) => {
        const list = opsBySector[secId];
        const sec = cd.getSector(secId);
        if (!sec || !list || list.length === 0) return;
        const p = posOf(secId);
        const sz = sec.size * Math.min(1.3, Math.max(0.92, Math.sqrt(zoom))) * p.persp;
        const spacing = 20;
        const startX = p.x - ((list.length - 1) * spacing) * 0.5;
        const pinY = p.y - sz - 15;

        list.forEach((item, i) => {
          const bx = startX + i * spacing;
          const by = pinY;
          ctx.save();
          ctx.beginPath();
          ctx.arc(bx, by, 9, 0, Math.PI * 2);
          ctx.fillStyle = item.isSelected
            ? '#38bdf8'
            : item.op.isPivot
              ? '#f59e0b'
              : '#0b1829';
          ctx.fill();
          ctx.lineWidth = item.isSelected ? 1.8 : 1.5;
          ctx.strokeStyle = item.isSelected ? '#e0f2fe' : '#38bdf8';
          ctx.stroke();

          ctx.font = '800 10.5px ui-monospace, Menlo, Consolas, monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = item.isSelected || item.op.isPivot ? '#06131f' : '#7dd3fc';
          ctx.fillText(String(item.num), bx, by + 0.5);
          ctx.restore();
        });
      });
    }

    update(world, camera) {
      const player = world.player;
      const enemy = world.enemy;
      if (!player) return;

      // Top-left flight telemetry
      this.elSpeed.textContent = String(Math.round(player.body.getSpeed()));
      this.elZoom.textContent =
        camera.zoom < 0.1 ? camera.zoom.toFixed(3) : camera.zoom.toFixed(2);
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

      // Bottom-Right Sector Radar visibility (always on in Convoy, Siege, Survival, Asteroids, Planet Orbit, or Union Presence)
      const showRadar =
        hasConvoy ||
        hasSiege ||
        hasSurvival ||
        hasPlanets ||
        Boolean(world.unionPlatform) ||
        Boolean(world.asteroids && world.asteroids.length > 0);
      if (this.elRadarPanel) {
        this.elRadarPanel.classList.toggle('hidden', !showRadar);
        if (showRadar && this.elRadarRangeLabel) {
          if (player.cloaked) {
            const revKm = ((player.cloakRevealRadius || 220) / 1000).toFixed(2);
            this.elRadarRangeLabel.textContent = `CLOAKED · ${revKm}km`;
            this.elRadarRangeLabel.style.color = '#c4b5fd';
          } else {
            const sigSt = (player.sensorState || 'cold').toUpperCase();
            const sigKm = ((player.sensorDetectRange || 1800) / 1000).toFixed(1);
            const rMeters = world.radarRange || (hasConvoy ? 4600 : hasPlanets ? 4200 : 3200);
            this.elRadarRangeLabel.textContent = `${sigSt} ${sigKm}km · ${(rMeters / 1000).toFixed(1)}km`;
            this.elRadarRangeLabel.style.color =
              sigSt === 'HOT' ? '#fb923c' : sigSt === 'THRUST' ? '#7dd3fc' : '#38bdf8';
          }
        }
      }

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
          const alerts = [];
          const qLabels = [
            { k: 'front', n: 'FORE' },
            { k: 'left', n: 'PORT' },
            { k: 'right', n: 'STBD' },
            { k: 'rear', n: 'AFT' }
          ];
          const a = player.hasDirectionalArmor && player.armor ? player.armor : null;
          const downQuads = {};
          for (let qi = 0; qi < qLabels.length; qi++) {
            const q = qLabels[qi];
            const dt = s.downTimers[q.k] || 0;
            if (dt > 0) {
              downQuads[q.k] = true;
              const isOpen = a && a[q.k] <= 0;
              alerts.push(isOpen ? `${q.n} DN ${dt.toFixed(0)}s (OPEN)` : `${q.n} DN ${dt.toFixed(0)}s`);
            }
          }
          if (a) {
            for (let qi = 0; qi < qLabels.length; qi++) {
              const q = qLabels[qi];
              if (a[q.k] <= 0 && !downQuads[q.k]) {
                alerts.push(`${q.n} OPEN`);
                break;
              }
            }
          }
          if ((player.engineDamage || 0) >= 0.15) {
            alerts.push(`ENG -${Math.round(player.engineDamage * 30)}%`);
          }
          const hasAlerts = alerts.length > 0;
          this.elPlayerQuadState.classList.toggle('hidden', !hasAlerts);
          this.elPlayerQuadState.classList.toggle('has-alerts', hasAlerts);
          if (hasAlerts) {
            this.elPlayerQuadState.textContent = alerts[0];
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
            const spdLoss = Math.round((1 - (sCfg.speedMult || 0.48)) * 100);
            const trnLoss = Math.round((1 - (sCfg.turnMult || 0.16)) * 100);
            this.elShieldChip.classList.add('active-shield');
            this.elShieldState.textContent = 'HI SHIELDS';
            if (this.elShieldName) this.elShieldName.textContent = `-${trnLoss}% TURN`;
            this.elShieldChip.title = `HI SHIELDS [Q]: +${regGain}% shield regen, but -${spdLoss}% speed & -${trnLoss}% turn rate`;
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
        const updateSplitSide = (slot, fillEl, labelEl, statusEl) => {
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
        };

        const updateGroup = (entry) => {
          const { ref, slots } = entry;
          if (!slots || slots.length === 0) {
            if (ref.cdFill) ref.cdFill.style.width = '0%';
            return;
          }
          if (entry.isMirroredBroadside) {
            updateSplitSide(entry.portSlot, ref.portFill, ref.portLabel, ref.portStatus);
            updateSplitSide(entry.stbdSlot, ref.stbdFill, ref.stbdLabel, ref.stbdStatus);
          }

          let anyCharging = false;
          let chargePct = 0;
          let anyBeam = false;
          let anyTether = false;
          let maxReady = 0;
          let minCdSec = Infinity;
          let offlineCount = 0;
          let friedCount = 0;
          let minFriedSec = Infinity;
          let maxReboot = 0;

          for (let i = 0; i < slots.length; i++) {
            const sl = slots[i];
            if (sl.offline) {
              offlineCount++;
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

          if (mineSlot && ref.nameEl) {
            let activeMines = 0;
            if (world.projectiles) {
              for (let mi = 0; mi < world.projectiles.length; mi++) {
                const p = world.projectiles[mi];
                if (p.alive && p.isMine && p.owner === player) activeMines++;
              }
            }
            const maxMines = mineSlot.def.maxActiveMines || 4;
            ref.nameEl.textContent = `MINES ${activeMines}/${maxMines}`;
          }

          ref.card.classList.toggle('mount-offline', allOffline);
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
            if (entry.isMirroredBroadside) {
              ref.costEl.textContent = allOffline ? 'OFF' : allFried ? `FRIED ${minFriedSec.toFixed(1)}s` : '';
            } else if (entry.silentArcStatus) {
              ref.costEl.textContent = allOffline ? 'OFF' : allFried ? `FRIED ${minFriedSec.toFixed(1)}s` : '';
            } else if (allOffline) {
              ref.costEl.textContent = maxReboot > 0.02 ? `FIX ${Math.round(maxReboot * 100)}%` : 'OFF';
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
            } else if (minCdSec > 0.05 && minCdSec < Infinity) {
              ref.costEl.textContent = `${minCdSec.toFixed(1)}s`;
            } else if (ionShieldBlocked) {
              ref.costEl.textContent = 'SHD BLK';
            } else if (shdDisruptorNoShield) {
              ref.costEl.textContent = 'NO SHD';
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
        };

        updateGroup(this.corvetteHudRefs.primary);
        updateGroup(this.corvetteHudRefs.secondary);

        const autoGroup = this.corvetteHudRefs.auto;
        const aRef = autoGroup.ref;
        if (autoGroup.isSecCap && player.usesSecondaryCapacitor) {
          const capPct = HB.Math.clamp(
            ((player.secCap || 0) / Math.max(1, player.secCapMax || 100)) * 100,
            0,
            100
          );
          const locked = Boolean(player.secCapLocked);
          const firing = Boolean(player.secCapFiring);
          const allOffline =
            autoGroup.slots.length > 0 && autoGroup.slots.every((sl) => sl.offline || (sl.ionFriedTimer || 0) > 0);
          aRef.card.classList.toggle('sec-cap-locked', locked);
          aRef.card.classList.toggle('sec-cap-firing', firing);
          aRef.card.classList.toggle('slot-offline', allOffline);
          if (aRef.cdFill) {
            aRef.cdFill.style.width = `${capPct.toFixed(1)}%`;
          }
          if (aRef.costEl) {
            aRef.costEl.textContent = allOffline
              ? 'OFFLINE'
              : locked
                ? `LOCK ${Math.round(capPct)}%`
                : player.secCapOutOfArc
                  ? 'AFT ARC'
                  : `${Math.round(capPct)}%`;
          }
        } else {
          updateGroup(autoGroup);
          aRef.card.classList.toggle('auto-off', !player.autoEnabled);
          aRef.card.classList.toggle('auto-hold', false);
          if (aRef.hotkeyEl) aRef.hotkeyEl.textContent = '[T] PD';
          if (aRef.costEl) aRef.costEl.textContent = player.autoEnabled ? 'ON' : 'OFF';
        }
      } else {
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

          ref.card.classList.toggle('charging', isCharging);
          ref.card.classList.toggle('firing-beam', isBeaming);
          ref.card.classList.toggle('low-energy', lowEnergy);
          ref.card.classList.toggle('is-reloading', isReloading || isCooldown);
          ref.card.classList.toggle('ion-shield-blocked', isIonBlocked);

          if (ref.costEl) {
            if (isCharging) {
              ref.costEl.textContent = 'CHG';
            } else if (isReloading) {
              ref.costEl.textContent = `RLD ${slot.reloadTimer.toFixed(1)}s`;
            } else if (isCooldown) {
              ref.costEl.textContent = `${slot.cooldownTimer.toFixed(1)}s`;
            } else if (isIonBlocked) {
              ref.costEl.textContent = 'SHD BLK';
            } else if (slot.def && slot.def.magSize > 0) {
              const magRem = slot.magAmmo !== undefined ? slot.magAmmo : slot.def.magSize;
              ref.costEl.textContent = `${magRem}/${slot.def.magSize}`;
            } else {
              ref.costEl.textContent = 'RDY';
            }
          }

          if (ref.mineBadge) {
            const maxMines = slot.def.maxActiveMines || 3;
            ref.mineBadge.textContent = `MINES ${playerActiveMines}/${maxMines}`;
            ref.mineBadge.classList.toggle('at-cap', playerActiveMines >= maxMines);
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

      // 2-Mode Allied Fleet Commands strip: hidden in solo 1v1, visible whenever 1+ allied combat ships exist
      if (this.elFleetOrdersBar) {
        const hasAlliedCombat = aliveAlliedCombat > 0;
        this.elFleetOrdersBar.classList.toggle('hidden', !hasAlliedCombat);
        if (hasAlliedCombat && this.elFleetOrderBtns) {
          const rawOrder = world.fleetOrder || 'escort';
          const activeOrder = rawOrder === 'escort' || rawOrder === 'follow' ? 'escort' : 'attack';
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
            this.elEnemyArmorSummary.classList.add('hidden');
          }
          if (this.elEnemySysAlerts) {
            const alerts = [];
            if ((enemy.tractorLockedTimer || 0) > 0.05) {
              alerts.push('TRACTORED');
            }
            if ((enemy.disruptedTimer || 0) > 0.05) {
              alerts.push(`ION ${enemy.disruptedTimer.toFixed(1)}s`);
            }
            if (a.front <= 0) alerts.push('FORE OPEN');
            if (a.left <= 0) alerts.push('PORT OPEN');
            if (a.right <= 0) alerts.push('STBD OPEN');
            if (a.rear <= 0) alerts.push('AFT OPEN');
            const compactMountTag = (m) => {
              if (!m || !m.label) return 'MOUNT';
              return String(m.label)
                .replace(/CAPITAL BATTERY/i, 'LMB')
                .replace(/BROADSIDE/i, 'LMB')
                .replace(/SECONDARY BANK/i, 'MMB')
                .replace(/TACTICAL BAY/i, 'RMB')
                .trim();
            };
            for (let i = 0; i < enemy.weapons.length; i++) {
              const sl = enemy.weapons[i];
              if (sl.offline && sl.mount) {
                alerts.push(`${compactMountTag(sl.mount)} OFF`);
              } else if ((sl.ionFriedTimer || 0) > 0.05 && sl.mount) {
                alerts.push(`${compactMountTag(sl.mount)} FRIED`);
              }
            }
            if ((enemy.engineDamage || 0) >= 0.15) {
              alerts.push(`ENG -${Math.round(enemy.engineDamage * 30)}%`);
            }
            if (enemy.coreStrain) {
              alerts.push('CORE STRAIN');
            }
            const hasAlerts = alerts.length > 0;
            this.elEnemySysAlerts.classList.toggle('hidden', !hasAlerts);
            this.elEnemySysAlerts.classList.toggle('has-alerts', hasAlerts);
            if (hasAlerts) {
              this.elEnemySysAlerts.textContent = alerts.slice(0, 3).join(' · ');
            }
          }
        }
      }
    }

    /** Draw compact Outer 4-Quadrant Shields + Inner 4-Arc Armor schematic (scales cleanly to any canvas size) */
    _drawQuadShipSchematic(canvas, target) {
      if (!canvas || !target) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const cw = canvas.width || 44;
      const ch = canvas.height || 44;
      ctx.clearRect(0, 0, cw, ch);
      ctx.save();
      ctx.scale(cw / 54, ch / 54);

      const cx = 27;
      const cy = 28.08;
      const up = -Math.PI * 0.5;
      const a = target.armor;
      const fh = (a && a.frontHalfRad) || 35 * HB.Math.DEG_TO_RAD;
      const rh = (a && a.rearHalfRad) || 35 * HB.Math.DEG_TO_RAD;
      const gap = 0.09;

      const arcs = [
        { key: 'front', s: -fh + gap, e: fh - gap },
        { key: 'right', s: fh + gap, e: Math.PI - rh - gap },
        { key: 'rear', s: Math.PI - rh + gap, e: Math.PI + rh - gap },
        { key: 'left', s: Math.PI + rh + gap, e: HB.Math.TWO_PI - fh - gap }
      ];

      // Outer Ring: 4-Quadrant Shields (mirrors [Q] Power Shift, Cloak SHD OFF, and Decloak Warmup!)
      if (target.hasQuadShields && target.shields) {
        const s = target.shields;
        const isCloakedOff = Boolean(target.cloaked);
        const isCloakWarmup = !isCloakedOff && (target.cloakShieldLockTimer || 0) > 0.05;
        const thick = HB.Math.clamp(target.shieldThicknessVisual || 1.0, 0.35, 2.2);
        const isHiShd = !isCloakedOff && !isCloakWarmup && (thick > 1.38 || target.shieldMode === 'high_shields');
        const isHiEng = !isCloakedOff && !isCloakWarmup && (thick < 0.65 || target.shieldMode === 'high_engines');
        const lineW = isHiShd ? 4.4 : isHiEng ? 1.35 : 2.6;
        const nowSec = typeof performance !== 'undefined' ? performance.now() * 0.001 : 0;
        for (let i = 0; i < arcs.length; i++) {
          const sp = arcs[i];
          const isDown = (s.downTimers[sp.key] || 0) > 0 || (s[sp.key] || 0) <= 0;
          const pct = target.getQuadShieldRatio(sp.key);
          ctx.save();
          ctx.lineCap = 'round';
          if (isCloakedOff) {
            ctx.strokeStyle = 'rgba(167, 139, 250, 0.42)';
            ctx.lineWidth = 1.5;
            ctx.setLineDash([2.5, 3.0]);
            ctx.beginPath();
            ctx.arc(cx, cy, 22, up + sp.s, up + sp.e);
            ctx.stroke();
          } else if (isCloakWarmup) {
            const pulseA = 0.45 + 0.35 * Math.sin(nowSec * 14 + i);
            ctx.strokeStyle = `rgba(251, 191, 36, ${pulseA.toFixed(3)})`;
            ctx.lineWidth = 2.0;
            ctx.setLineDash([3.0, 2.5]);
            ctx.beginPath();
            ctx.arc(cx, cy, 22, up + sp.s, up + sp.e);
            ctx.stroke();
          } else if (isDown) {
            ctx.strokeStyle = 'rgba(244, 63, 94, 0.55)';
            ctx.lineWidth = 1.6;
            ctx.setLineDash([2.5, 2.5]);
            ctx.beginPath();
            ctx.arc(cx, cy, 22, up + sp.s, up + sp.e);
            ctx.stroke();
          } else {
            const baseCol = pct <= 0.25 ? '#ff6b5a' : pct <= 0.55 ? '#fbbf24' : isHiShd ? '#7dd3fc' : '#38bdf8';
            if (isHiEng) {
              ctx.setLineDash([3.5, 3.0]);
              ctx.globalAlpha = 0.62;
            }
            ctx.strokeStyle = baseCol;
            ctx.lineWidth = lineW;
            ctx.beginPath();
            ctx.arc(cx, cy, isHiShd ? 22.8 : isHiEng ? 21.2 : 22, up + sp.s, up + sp.e);
            ctx.stroke();

            // Double inner containment arc when in HIGH SHIELDS!
            if (isHiShd && pct > 0.25) {
              ctx.strokeStyle = '#e0f7ff';
              ctx.globalAlpha = 0.72;
              ctx.lineWidth = 1.25;
              ctx.beginPath();
              ctx.arc(cx, cy, 19.2, up + sp.s + 0.04, up + sp.e - 0.04);
              ctx.stroke();
            }
          }
          ctx.restore();
        }
      } else if (target.def && target.def.hasShield !== false) {
        const shHalf =
          typeof target.getActiveShieldHalfAngle === 'function'
            ? target.getActiveShieldHalfAngle()
            : target.def.frontArcHalfAngle || Math.PI * 0.5;
        if (shHalf > 0.02) {
          ctx.save();
          ctx.strokeStyle = target.shieldActive ? '#38bdf8' : 'rgba(56, 189, 248, 0.28)';
          ctx.lineWidth = target.shieldActive ? 2.4 : 1.3;
          ctx.beginPath();
          ctx.arc(cx, cy, 22, up - shHalf, up + shHalf);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Inner Ring: 4 Cardinal Armor Plates (Mint >60%, Amber thinning, Dashed Red breached)
      if (a) {
        const armorVals = [
          { val: a.front, max: a.maxFront, s: arcs[0].s, e: arcs[0].e },
          { val: a.right, max: a.maxRight, s: arcs[1].s, e: arcs[1].e },
          { val: a.rear, max: a.maxRear, s: arcs[2].s, e: arcs[2].e },
          { val: a.left, max: a.maxLeft, s: arcs[3].s, e: arcs[3].e }
        ];
        for (let i = 0; i < armorVals.length; i++) {
          const sp = armorVals[i];
          const pct = sp.max > 0 ? HB.Math.clamp(sp.val / sp.max, 0, 1) : 0;
          ctx.save();
          if (pct <= 0) {
            ctx.strokeStyle = 'rgba(244, 63, 94, 0.78)';
            ctx.lineWidth = 2.0;
            ctx.setLineDash([3, 3]);
          } else {
            ctx.strokeStyle = pct > 0.6 ? '#52e5b7' : '#fbbf24';
            ctx.lineWidth = 3.8;
          }
          ctx.beginPath();
          ctx.arc(cx, cy, 15.5, up + sp.s, up + sp.e);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Center upward-pointing warship silhouette
      ctx.save();
      ctx.fillStyle = target.coreStrain ? '#fb923c' : target.isPlayer ? '#e2e8f0' : '#94a3b8';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 7.5);
      ctx.lineTo(cx + 5.5, cy + 6.5);
      ctx.lineTo(cx, cy + 3.5);
      ctx.lineTo(cx - 5.5, cy + 6.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.restore();
    }

    _drawTargetArmorCanvas(target) {
      this._drawQuadShipSchematic(this.elEnemyArmorCanvas, target);
    }
  }

  HB.computeWeaponMetrics = computeWeaponMetrics;
  HB.drawShipBlueprintCanvas = drawShipBlueprintCanvas;
  HB.HUDController = HUDController;
})(window);
