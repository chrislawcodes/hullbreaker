(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  const PRESET_REGISTRY = {
    bomber_mk1: { presetsKey: 'BOMBER_PRESETS', cloneFn: 'cloneBomberPresetMounts', defaultPreset: 'thermite_striker' },
    corvette_mk1: { presetsKey: 'CORVETTE_PRESETS', cloneFn: 'cloneCorvettePresetMounts', defaultPreset: 'escort_picket' },
    frigate_mk1: { presetsKey: 'FRIGATE_PRESETS', cloneFn: 'cloneFrigatePresetMounts', defaultPreset: 'aegis_line' },
    destroyer_mk1: { presetsKey: 'DESTROYER_PRESETS', cloneFn: 'cloneDestroyerPresetMounts', defaultPreset: 'pincer_hunter' },
    cruiser_mk1: { presetsKey: 'CRUISER_PRESETS', cloneFn: 'cloneCruiserPresetMounts', defaultPreset: 'line_breaker' }
  };

  /** Deterministic Mulberry32 PRNG returning floats in [0, 1). */
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** Execute fn() with HB.RNG sim stream (and Math.random) temporarily seeded by Mulberry32, always restoring afterward. */
  function withSeededRandom(seed, fn) {
    const origRandom = Math.random;
    const prevSimSeed = HB.RNG && typeof HB.RNG.getSimSeed === 'function' ? HB.RNG.getSimSeed() : null;
    Math.random = mulberry32(seed);
    if (HB.RNG && typeof HB.RNG.seedSim === 'function') {
      HB.RNG.seedSim(seed);
    }
    try {
      return fn();
    } finally {
      Math.random = origRandom;
      if (HB.RNG) {
        if (prevSimSeed !== null && typeof HB.RNG.seedSim === 'function') {
          HB.RNG.seedSim(prevSimSeed);
        } else if (typeof HB.RNG.resetSim === 'function') {
          HB.RNG.resetSim();
        }
      }
    }
  }

  /** Clone preset mount configs for any warship/bomber hull (returns null for fighters). */
  function clonePresetMounts(hull, presetId) {
    const entry = PRESET_REGISTRY[hull];
    if (!entry || !HB.Data) return null;
    const map = HB.Data[entry.presetsKey];
    const resolved =
      typeof HB.Data.resolveLegacyPresetId === 'function' ? HB.Data.resolveLegacyPresetId(presetId) : presetId;
    const preset = (map && map[resolved]) || (map && map[entry.defaultPreset]);
    const id = preset ? preset.id : resolved || entry.defaultPreset;
    const cloner = HB.Data[entry.cloneFn];
    return typeof cloner === 'function' ? cloner(id) : null;
  }

  /** Resolve normalized subsystems for a hull preset (or baseline when none specified). */
  function getPresetSubsystems(hull, presetId, factionId) {
    let presetSubs = null;
    if (HB.Data) {
      if (hull === 'fighter_mk1') {
        const fMap = HB.Data.FIGHTER_PRESETS;
        const resolved = typeof HB.Data.resolveLegacyPresetId === 'function' ? HB.Data.resolveLegacyPresetId(presetId) : presetId;
        const p = (fMap && fMap[resolved]) || (fMap && fMap.assault_striker);
        presetSubs = p && p.subsystems ? p.subsystems : null;
      } else {
        const entry = PRESET_REGISTRY[hull];
        const map = entry && HB.Data[entry.presetsKey];
        const resolved = typeof HB.Data.resolveLegacyPresetId === 'function' ? HB.Data.resolveLegacyPresetId(presetId) : presetId;
        const p = (map && map[resolved]) || (map && entry && map[entry.defaultPreset]);
        presetSubs = p && p.subsystems ? p.subsystems : null;
      }
    }
    return HB.Data && typeof HB.Data.normalizeSubsystems === 'function'
      ? HB.Data.normalizeSubsystems(presetSubs ? Object.assign({}, presetSubs) : null, factionId)
      : presetSubs || {};
  }

  /**
   * Build an `HB.Ship` options object from a declarative spec (`{ hull, preset, lmb, rmb, overrides }`).
   * ctx: { team, factionId='treaty', diplomacy, id, name, x, y, angle, colors, isPlayer=false,
   *        autoSafetyFloor=0.25, subsystems }
   */
  function buildShipOpts(spec, ctx) {
    const hull = spec.hull;
    const preset = spec.preset;
    const factionId = ctx.factionId || 'treaty';
    let weaponLoadout = null;
    let mountConfigs = null;

    if (hull === 'fighter_mk1') {
      if (spec.lmb || spec.rmb) {
        weaponLoadout = [spec.lmb || 'autocannon', spec.rmb || 'assault_rockets'];
      } else if (HB.Data && HB.Data.FIGHTER_PRESETS) {
        const resolved = typeof HB.Data.resolveLegacyPresetId === 'function' ? HB.Data.resolveLegacyPresetId(preset) : preset;
        const p = HB.Data.FIGHTER_PRESETS[resolved] || HB.Data.FIGHTER_PRESETS.assault_striker;
        weaponLoadout = [p.primary, p.secondary];
      }
    } else {
      mountConfigs = clonePresetMounts(hull, preset);
    }

    if (mountConfigs && spec.overrides) {
      const entries = Object.entries(spec.overrides);
      for (let i = 0; i < entries.length; i++) {
        const mountId = entries[i][0];
        const patch = entries[i][1];
        mountConfigs[mountId] = Object.assign({}, mountConfigs[mountId], patch);
      }
    }

    const subsystems =
      ctx.subsystems !== undefined
        ? ctx.subsystems
        : getPresetSubsystems(hull, preset, factionId);

    const opts = {
      id: ctx.id,
      name: ctx.name,
      team: ctx.team,
      factionId,
      diplomacy: ctx.diplomacy,
      isPlayer: Boolean(ctx.isPlayer),
      shipDefId: hull,
      autoSafetyFloor: ctx.autoSafetyFloor !== undefined ? ctx.autoSafetyFloor : 0.25,
      subsystems,
      x: ctx.x,
      y: ctx.y,
      angle: ctx.angle,
      colors: ctx.colors
    };
    if (weaponLoadout) opts.weaponLoadout = weaponLoadout;
    if (mountConfigs) opts.mountConfigs = mountConfigs;
    return opts;
  }

  /** Reset a Game instance into a clean empty open-space skirmish world for deterministic duels. */
  function resetWorldForDuel(game, opts) {
    const o = opts || {};
    const facA = o.facA || 'treaty';
    const facB = o.facB || 'treaty';
    const diff = o.difficulty || 'veteran';
    const preset = o.preset || 'cruiser_1v1';
    const fleetOrder = o.fleetOrder || 'engage';

    game.arenaMode = 'open';
    game.gameMode = 'skirmish';
    game.playerFaction = facA;
    game.enemyFaction = facB;
    game.allyAiDifficulty = diff;
    game.enemyAiDifficulty = diff;
    game.aiDifficulty = diff;
    game.world.allyAiDifficulty = diff;
    game.world.enemyAiDifficulty = diff;
    game.world.aiDifficulty = diff;
    game.applyMatchupPreset(preset, false);
    game._initMatchEntities();
    game.state = 'PLAYING';
    game.world.ships = [];
    game.world.ais = [];
    game.world.projectiles = [];
    game.world.asteroids = [];
    game.world.beams = [];
    game.world.tethers = [];
    game.world.vortices = [];
    game.world.burnZones = [];
    game.world.fleetOrder = fleetOrder;
    game.fleetOrder = fleetOrder;
    if (o.setAlerted) {
      game.world.enemyAlerted = true;
      game.world.launchGraceTimer = 0;
    }
    if (HB.AI && typeof HB.AI.FleetCoordinator === 'function') {
      if (!game.world.fleetCoordinator) {
        game.world.fleetCoordinator = new HB.AI.FleetCoordinator();
      } else if (typeof game.world.fleetCoordinator.reset === 'function') {
        game.world.fleetCoordinator.reset();
      }
      if (o.capTeams && typeof game.world.fleetCoordinator.setTeamEnabled === 'function') {
        const teams = ['player', 'enemy', 'union'];
        for (let i = 0; i < teams.length; i++) {
          const team = teams[i];
          if (o.capTeams[team] !== undefined) {
            game.world.fleetCoordinator.setTeamEnabled(team, Boolean(o.capTeams[team]));
          }
        }
      }
    }
  }

  /** Spawn a side of declarative ship specs into `game.world`, returning the created Ship array. */
  function spawnFleetSide(game, specs, opts) {
    const o = opts || {};
    const ySpacing = o.ySpacing !== undefined ? o.ySpacing : 220;
    const yJitter = o.yJitter !== undefined ? o.yJitter : 70;
    const idPrefix = o.idPrefix || o.team;
    const namePrefix = o.namePrefix || idPrefix.toUpperCase();
    const out = [];

    for (let i = 0; i < specs.length; i++) {
      const y =
        o.yFixed !== undefined
          ? o.yFixed
          : (i - (specs.length - 1) * 0.5) * ySpacing + (yJitter ? (HB.RNG.sim() - 0.5) * yJitter : 0);
      const shipOpts = buildShipOpts(specs[i], {
        team: o.team,
        factionId: o.factionId || 'treaty',
        diplomacy: game.world.diplomacy,
        id: `${idPrefix}_${i}`,
        name: `${namePrefix}-${i + 1}`,
        x: o.baseX,
        y,
        angle: o.angle,
        colors: o.colors,
        subsystems: o.subsystems
      });
      const sh = new HB.Ship(shipOpts);
      if (o.setBalancedShieldMode && sh.hasQuadShields) {
        sh.setShieldMode('balanced');
      }
      game.world.ships.push(sh);
      out.push(sh);
      if (o.aiFactory !== null) {
        const ai = typeof o.aiFactory === 'function' ? o.aiFactory(sh) : game._createAI(sh);
        game.world.ais.push(ai);
      }
    }
    return out;
  }

  HB.Sim = {
    PRESET_REGISTRY,
    mulberry32,
    withSeededRandom,
    clonePresetMounts,
    getPresetSubsystems,
    buildShipOpts,
    resetWorldForDuel,
    spawnFleetSide
  };
})(window);
