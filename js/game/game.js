(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  const {
    FLEET_CLASS_ORDER,
    ALLY_FLEET_MAX,
    ENEMY_FLEET_MAX,
    makeFleet,
    normalizeShipClassId,
    normalizeFleetMap,
    sumFleetMap,
    fleetsEqual,
    getPrimaryEnemyClass,
    getDefaultShipZoom
  } = HB.Data;

  const FLEET_ORDER_KEYS = { Digit1: 'escort', Digit2: 'attack', Digit3: 'focus' };

  const HULL_BUILD_SPECS = {
    bomber_mk1: { presetsKey: 'BOMBER_PRESETS', fallbackPreset: 'thermite_striker' },
    corvette_mk1: {
      presetsKey: 'CORVETTE_PRESETS',
      presetProp: 'enemyCorvettePreset',
      mountsProp: 'corvetteMounts',
      fallbackPreset: 'escort_picket',
      variantStep: 2
    },
    frigate_mk1: {
      presetsKey: 'FRIGATE_PRESETS',
      presetProp: 'enemyFrigatePreset',
      mountsProp: 'frigateMounts',
      fallbackPreset: 'aegis_line',
      variantStep: 1
    },
    destroyer_mk1: {
      presetsKey: 'DESTROYER_PRESETS',
      presetProp: 'enemyDestroyerPreset',
      mountsProp: 'destroyerMounts',
      fallbackPreset: 'pincer_hunter',
      variantStep: 1
    },
    cruiser_mk1: {
      presetsKey: 'CRUISER_PRESETS',
      presetProp: 'enemyCruiserPreset',
      mountsProp: 'cruiserMounts',
      fallbackPreset: 'line_breaker',
      variantStep: 1
    }
  };

  const PLAYER_HULL_META = {
    cruiser_mk1: { id: 'player_cruiser', mountsProp: 'cruiserMounts' },
    destroyer_mk1: { id: 'player_destroyer', mountsProp: 'destroyerMounts' },
    frigate_mk1: { id: 'player_frigate', mountsProp: 'frigateMounts' },
    corvette_mk1: { id: 'player_corvette', mountsProp: 'corvetteMounts' },
    bomber_mk1: { id: 'player_bomber', mountsProp: 'bomberMounts' },
    fighter_mk1: { id: 'player_fighter', mountsProp: null }
  };

  const MATCHUP_MODES = {
    fighter_1v1: {
      id: 'fighter_1v1',
      label: 'FIGHTER DUEL',
      playerHull: 'fighter_mk1',
      playerShipClass: 'fighter_mk1',
      allyFleet: makeFleet(),
      enemyFleet: makeFleet({ fighter_mk1: 1 }),
      defaultZoom: getDefaultShipZoom('fighter_mk1'),
      launchText: 'LAUNCH 1v1 FIGHTER DUEL'
    },
    corvette_1v1: {
      id: 'corvette_1v1',
      label: 'CORVETTE CLASH',
      playerHull: 'corvette_mk1',
      playerShipClass: 'corvette_mk1',
      allyFleet: makeFleet(),
      enemyFleet: makeFleet({ corvette_mk1: 1 }),
      defaultZoom: getDefaultShipZoom('corvette_mk1'),
      launchText: 'LAUNCH 1v1 CORVETTE CLASH'
    },
    corvette_1v3: {
      id: 'corvette_1v3',
      label: 'SQUADRON 1v3',
      playerHull: 'corvette_mk1',
      playerShipClass: 'corvette_mk1',
      allyFleet: makeFleet(),
      enemyFleet: makeFleet({ fighter_mk1: 3 }),
      defaultZoom: getDefaultShipZoom('corvette_mk1'),
      launchText: 'LAUNCH 1v3 CORVETTE vs 3 FIGHTERS'
    },
    fighters_3v1: {
      id: 'fighters_3v1',
      label: '3v1 RAID',
      playerHull: 'fighter_mk1',
      playerShipClass: 'fighter_mk1',
      allyFleet: makeFleet({ fighter_mk1: 2 }),
      enemyFleet: makeFleet({ corvette_mk1: 1 }),
      defaultZoom: getDefaultShipZoom('fighter_mk1'),
      launchText: 'LAUNCH 3v1 FLEET BATTLE'
    },
    frigate_1v1: {
      id: 'frigate_1v1',
      label: 'FRIGATE BATTLE',
      playerHull: 'frigate_mk1',
      playerShipClass: 'frigate_mk1',
      allyFleet: makeFleet(),
      enemyFleet: makeFleet({ frigate_mk1: 1 }),
      defaultZoom: getDefaultShipZoom('frigate_mk1'),
      launchText: 'LAUNCH 1v1 FRIGATE BATTLE'
    },
    frigate_1v2_corvettes: {
      id: 'frigate_1v2_corvettes',
      label: 'FRIGATE vs 2 CORVETTES',
      playerHull: 'frigate_mk1',
      playerShipClass: 'frigate_mk1',
      allyFleet: makeFleet(),
      enemyFleet: makeFleet({ corvette_mk1: 2 }),
      defaultZoom: getDefaultShipZoom('frigate_mk1'),
      launchText: 'LAUNCH 1v2 FRIGATE vs 2 CORVETTES'
    },
    destroyer_1v1: {
      id: 'destroyer_1v1',
      label: 'DESTROYER HUNT',
      playerHull: 'destroyer_mk1',
      playerShipClass: 'destroyer_mk1',
      allyFleet: makeFleet(),
      enemyFleet: makeFleet({ destroyer_mk1: 1 }),
      defaultZoom: getDefaultShipZoom('destroyer_mk1'),
      launchText: 'LAUNCH 1v1 DESTROYER HUNT'
    },
    destroyer_vs_2_frigates: {
      id: 'destroyer_vs_2_frigates',
      label: 'DESTROYER vs 2 FRIGATES',
      playerHull: 'destroyer_mk1',
      playerShipClass: 'destroyer_mk1',
      allyFleet: makeFleet(),
      enemyFleet: makeFleet({ frigate_mk1: 2 }),
      defaultZoom: getDefaultShipZoom('destroyer_mk1'),
      launchText: 'LAUNCH DESTROYER vs 2 FRIGATES'
    },
    cruiser_1v1: {
      id: 'cruiser_1v1',
      label: 'CRUISER DUEL',
      playerHull: 'cruiser_mk1',
      playerShipClass: 'cruiser_mk1',
      allyFleet: makeFleet(),
      enemyFleet: makeFleet({ cruiser_mk1: 1 }),
      defaultZoom: getDefaultShipZoom('cruiser_mk1'),
      launchText: 'LAUNCH 1v1 CRUISER BATTLE'
    },
    cruiser_vs_3_frigates: {
      id: 'cruiser_vs_3_frigates',
      label: 'CRUISER vs 3 FRIGATES',
      playerHull: 'cruiser_mk1',
      playerShipClass: 'cruiser_mk1',
      allyFleet: makeFleet(),
      enemyFleet: makeFleet({ frigate_mk1: 3 }),
      defaultZoom: getDefaultShipZoom('cruiser_mk1'),
      launchText: 'LAUNCH CRUISER vs 3 FRIGATES'
    }
  };

  const ENEMY_BUILD_PRESETS = {
    assault_striker: {
      weapons: ['autocannon', 'assault_rockets'],
      subsystems: { reactor: 'balanced', engine: 'balanced', armor: 'standard' }
    },
    interceptor: {
      weapons: ['autocannon', 'interceptor_missiles'],
      subsystems: { reactor: 'high_capacity', engine: 'high_speed', armor: 'standard' }
    },
    shrapnel_brawler: {
      weapons: ['shrapnel_cannon', 'assault_rockets'],
      subsystems: { reactor: 'fast_recharge', engine: 'agile', armor: 'heavy' }
    },
    escort_hunter: {
      weapons: ['shrapnel_cannon', 'interceptor_missiles'],
      subsystems: { reactor: 'fast_recharge', engine: 'high_speed', armor: 'standard' }
    },
    // Back-compat aliases for legacy preset keys
    ion_disruptor: {
      weapons: ['autocannon', 'assault_rockets'],
      subsystems: { reactor: 'fast_recharge', engine: 'agile', armor: 'standard' }
    },
    skirmisher: {
      weapons: ['autocannon', 'assault_rockets'],
      subsystems: { reactor: 'balanced', engine: 'balanced', armor: 'standard' }
    },
    zoner: {
      weapons: ['shrapnel_cannon', 'assault_rockets'],
      subsystems: { reactor: 'high_capacity', engine: 'high_speed', armor: 'light' }
    },
    sweeper: {
      weapons: ['autocannon', 'interceptor_missiles'],
      subsystems: { reactor: 'fast_recharge', engine: 'balanced', armor: 'standard' }
    },
    flanker: {
      weapons: ['shrapnel_cannon', 'interceptor_missiles'],
      subsystems: { reactor: 'balanced', engine: 'high_speed', armor: 'light' }
    }
  };

  /**
   * Main Game Controller for BITTER ORBIT:
   * - 1x Fighter, 3x Corvette (6 Mounts), 6x Frigate (9 Rotating Medium & Small Turrets + Broadsides)
   * - Flexible Force Builder (YOUR FLEET vs ENEMY FLEET) + 3-Freighter Convoy Escort
   * - Streamlined 14-Weapon Core Arsenal (2 choices per Mouse Button × Size Class).
   */
  class Game {
    constructor(canvas) {
      this.canvas = canvas;
      this.renderer = new HB.Renderer(canvas);
      const initialZoom = getDefaultShipZoom('fighter_mk1');
      this.camera = new HB.Camera2D({
        zoom: initialZoom,
        defaultZoom: initialZoom,
        minZoom: 0.025,
        maxZoom: 2.0
      });
      this.hud = new HB.HUDController();
      this.effects = new HB.EffectsManager();
      this.audio = new HB.AudioEngine();
      this.btnToggleAudio = document.getElementById('btn-toggle-audio');
      this.btnToggleMusic = document.getElementById('btn-toggle-music');
      this.btnPauseAudio = document.getElementById('btn-pause-sfx');
      this.btnPauseMusic = document.getElementById('btn-pause-music');

      this.state = 'LANDING'; // 'LANDING' | 'CONTRACT' | 'TITLE' | 'BRIEFING' | 'PLAYING' | 'TACTICAL_PAUSE' | 'PAUSED' | 'VICTORY' | 'DEFEAT'
      this.fixedDt = 1 / 60;
      this.accumulator = 0;
      this.lastFrameTime = 0;
      this.endDelayTimer = 0;
      this.hitstopTimer = 0;
      this.hitstopCooldown = 0;
      this.slowMoTimer = 0;
      this.slowMoDuration = 0;
      this.slowMoScale = 1.0;
      this.aptitudeTest = null;
      this.pendingBriefingMission = null;

      // Pass 1 & Pass 2 Tactical UX State
      this.lockedTargetId = null;
      this.showTacticalArcs = false;
      this.showControlsBar = false;

      // Game Mode, Arena & Pre-Round Refit State
      this.gameMode = 'skirmish'; // 'skirmish' | 'convoy' | 'siege' | 'survival'
      this.arenaMode = 'asteroids'; // 'asteroids' | 'open' | 'planet'
      this.convoySide = 'escort'; // 'escort' | 'raid'
      this.convoyHull = 'corvette_mk1'; // 'fighter_mk1' | 'corvette_mk1' | 'frigate_mk1'
      this.convoyDuration = '3m'; // '3m' | '10m'
      this.convoyArena = 'asteroids'; // 'asteroids' | 'planet'
      this.siegeSide = 'defense'; // 'defense' | 'offense'
      this.siegeDuration = '3m'; // '3m' | '5m'
      this.survivalMode = 'gauntlet'; // 'gauntlet' (5 Waves) | 'endless'
      this.survivalIntensity = 'standard'; // 'standard' | 'brutal'
      this.allyAiDifficulty = 'veteran'; // 'rookie' | 'veteran' | 'ace'
      this.enemyAiDifficulty = 'veteran'; // 'rookie' | 'veteran' | 'ace'
      this.allyAiSkillLevel = null; // null (tier auto) | 1..10
      this.enemyAiSkillLevel = null; // null (tier auto) | 1..10

      // Aravel System 4-Faction State (Phase 1: Bellar Treaty lead, Meridian Concord, Farline, Aravel Union AI)
      this.playerFaction = 'treaty'; // 'treaty' | 'concord' | 'farline'
      this.enemyFaction = 'concord'; // 'treaty' | 'concord' | 'farline'
      this.unionPresence = 'none'; // 'none' | 'neutral' | 'hostile'
      this.unlockAllWeapons = false;

      // Phase 2 + Phase 3: Aravel System Campaign & Behind-the-Scenes 5-Resource Economy
      this.campaign = HB.CampaignManager ? new HB.CampaignManager() : null;
      this.campaignActive = false;
      this.activeCampaignSortie = null;
      this._skirmishBackup = null;

      // Mixed-Fleet Dogfight / Skirmish Force Builder State (Default: 1v1 Fighter Duel for smooth onboarding)
      this.playerShipClass = 'fighter_mk1'; // 'fighter_mk1' | 'bomber_mk1' | 'corvette_mk1' | 'frigate_mk1' | 'destroyer_mk1' | 'cruiser_mk1'
      this.allyFleet = makeFleet();
      this.enemyFleet = makeFleet({ fighter_mk1: 1 });
      this.selectedPrimary = 'autocannon';
      this.selectedSecondary = 'assault_rockets';
      this.selectedSubsystems = HB.Data.normalizeSubsystems
        ? HB.Data.normalizeSubsystems(null, this.playerFaction)
        : { shield: 'standard', engine: 'balanced', armor: 'standard', targeting: 'standard' };
      this.enemyPreset = 'random';
      this.enemyCorvettePreset = 'random';
      this.enemyFrigatePreset = 'random';
      this.enemyDestroyerPreset = 'random';
      this.enemyCruiserPreset = 'random';

      // Warship & Strike Bomber Blueprint Refit State (Bomber 3, Corvette 6, Frigate 9, Destroyer 9, Cruiser 12 turrets)
      this.bomberPreset = 'thermite_striker';
      this.bomberMounts = HB.Data.cloneBomberPresetMounts
        ? HB.Data.cloneBomberPresetMounts('thermite_striker')
        : {};
      this.corvettePreset = 'escort_picket';
      this.corvetteMounts = HB.Data.cloneCorvettePresetMounts
        ? HB.Data.cloneCorvettePresetMounts('escort_picket')
        : {};
      this.frigatePreset = 'aegis_line';
      this.frigateMounts = HB.Data.cloneFrigatePresetMounts
        ? HB.Data.cloneFrigatePresetMounts('aegis_line')
        : {};
      this.destroyerPreset = 'pincer_hunter';
      this.destroyerMounts = HB.Data.cloneDestroyerPresetMounts
        ? HB.Data.cloneDestroyerPresetMounts('pincer_hunter')
        : {};
      this.cruiserPreset = 'line_breaker';
      this.cruiserMounts = HB.Data.cloneCruiserPresetMounts
        ? HB.Data.cloneCruiserPresetMounts('line_breaker')
        : {};
      this.autoSafetyFloor = 0.25; // Configurable 0% / 25% / 50%

      // Multi-ship World State (including Asteroids, True-to-Scale Planets, Convoy, Orbital Siege & Last Stand)
      this.world = {
        gameMode: this.gameMode,
        arenaMode: this.arenaMode,
        convoyArena: this.convoyArena,
        playerFaction: this.playerFaction,
        enemyFaction: this.enemyFaction,
        unionPresence: this.unionPresence,
        diplomacy: {
          unionHostileToPlayer: false,
          unionHostileToEnemy: false,
          unionWarnPlayer: false,
          unionWarnEnemy: false,
          playerPerimeterTimer: 0,
          enemyPerimeterTimer: 0,
          unionPerimeterRadius: 460
        },
        unionPlatform: null,
        capture: null,
        perimeter: null,
        campaignSortie: null,
        allyAiDifficulty: this.allyAiDifficulty,
        enemyAiDifficulty: this.enemyAiDifficulty,
        aiDifficulty: this.enemyAiDifficulty,
        matchupMode: this.matchupMode,
        ships: [],
        ais: [],
        asteroids: [],
        planets: [],
        convoy: null,
        siege: null,
        survival: null,
        player: null,
        enemy: null,
        lockedTarget: null,
        enemyAI: null,
        showTacticalArcs: false,
        showControlsBar: false,
        tacticalPaused: false,
        fleetOrder: 'engage', // 'follow' | 'engage' | 'focus'
        projectiles: [],
        vortices: [],
        plasmaClouds: [],
        decoys: [],
        tractorBeams: [],
        ppdVolleys: [],
        ppdWaves: [],
        effects: this.effects,
        gravitySources: [],
        fleetCoordinator: HB.AI && HB.AI.FleetCoordinator ? new HB.AI.FleetCoordinator() : null
      };

      this.missions = HB.GameMissions && HB.GameMissions.createController ? HB.GameMissions.createController(this) : null;
      this.diplomacy = HB.GameDiplomacyTargeting && HB.GameDiplomacyTargeting.createController ? HB.GameDiplomacyTargeting.createController(this) : null;

      this.matchStats = this._createEmptyStats();

      // Input state (WASD + Q Shield + Shift Boost + T AUTO toggle + LMB/RMB/MMB + Space + Mouse Aim)
      this.keys = new Set();
      this.mouseLeftDown = false;
      this.mouseRightDown = false;
      this.mouseMiddleDown = false;
      this.mouseScreenX = null;
      this.mouseScreenY = null;
      this.pendingPrimaryShot = false;
      this.pendingSecondaryShot = false;
      this.pendingSecondaryBankShot = false;
      this.playerShieldToggled = false;

      this.hud.initLoadoutPicker(
        {
          gameMode: this.gameMode,
          arenaMode: this.arenaMode,
          playerFaction: this.playerFaction,
          enemyFaction: this.enemyFaction,
          unionPresence: this.unionPresence,
          unlockAllWeapons: this.unlockAllWeapons,
          convoySide: this.convoySide,
          convoyHull: this.convoyHull,
          convoyDuration: this.convoyDuration,
          convoyArena: this.convoyArena,
          siegeSide: this.siegeSide,
          siegeDuration: this.siegeDuration,
          survivalMode: this.survivalMode,
          survivalIntensity: this.survivalIntensity,
          allyAiDifficulty: this.allyAiDifficulty,
          enemyAiDifficulty: this.enemyAiDifficulty,
          aiDifficulty: this.enemyAiDifficulty,
          playerShipClass: this.playerShipClass,
          allyFleet: Object.assign({}, this.allyFleet),
          enemyFleet: Object.assign({}, this.enemyFleet),
          matchupMode: this.matchupMode,
          primary: this.selectedPrimary,
          secondary: this.selectedSecondary,
          enemyPreset: this.enemyPreset,
          enemyCorvettePreset: this.enemyCorvettePreset,
          enemyFrigatePreset: this.enemyFrigatePreset,
          enemyDestroyerPreset: this.enemyDestroyerPreset,
          enemyCruiserPreset: this.enemyCruiserPreset,
          subsystems: this.selectedSubsystems,
          bomberPreset: this.bomberPreset,
          bomberMounts: this.bomberMounts,
          corvettePreset: this.corvettePreset,
          corvetteMounts: this.corvetteMounts,
          frigatePreset: this.frigatePreset,
          frigateMounts: this.frigateMounts,
          destroyerPreset: this.destroyerPreset,
          destroyerMounts: this.destroyerMounts,
          cruiserPreset: this.cruiserPreset,
          cruiserMounts: this.cruiserMounts,
          autoSafetyFloor: this.autoSafetyFloor
        },
        {
          onPickPlayerFaction: (fid) => {
            this.audio.unlock();
            this._applyPlayerFactionSelection(fid);
            this.audio.playWeaponSwitch();
          },
          onPickEnemyFaction: (fid) => {
            this.audio.unlock();
            const resolved = HB.Factions && HB.Factions.resolveLegacyFactionId ? HB.Factions.resolveLegacyFactionId(fid) : fid;
            const valid = resolved === 'treaty' || resolved === 'concord' || resolved === 'farline' ? resolved : 'concord';
            this.enemyFaction = valid;
            this.world.enemyFaction = valid;
            this.audio.playWeaponSwitch();
          },
          onPickUnionPresence: (mode) => {
            this.audio.unlock();
            this.unionPresence = mode === 'neutral' || mode === 'hostile' ? mode : 'none';
            this.world.unionPresence = this.unionPresence;
            this.audio.playWeaponSwitch();
          },
          onToggleUnlockAllWeapons: (enabled) => {
            this.unlockAllWeapons = Boolean(enabled);
          },
          onPickGameMode: (gm) => {
            this.audio.unlock();
            this.gameMode =
              gm === 'convoy'
                ? 'convoy'
                : gm === 'siege'
                  ? 'siege'
                  : gm === 'survival'
                    ? 'survival'
                    : 'skirmish';
            this.audio.playWeaponSwitch();
          },
          onPickArena: (arena) => {
            this.audio.unlock();
            this.arenaMode = arena || 'asteroids';
            this.audio.playWeaponSwitch();
          },
          onPickConvoySide: (side) => {
            this.audio.unlock();
            this.convoySide = side === 'raid' ? 'raid' : 'escort';
            this.audio.playWeaponSwitch();
          },
          onPickConvoyHull: (hullId) => {
            this.audio.unlock();
            this.convoyHull = normalizeShipClassId(hullId);
            this.audio.playWeaponSwitch();
          },
          onPickConvoyDuration: (dur) => {
            this.audio.unlock();
            this.convoyDuration = dur === '10m' ? '10m' : '3m';
            this.audio.playWeaponSwitch();
          },
          onPickConvoyArena: (arena) => {
            this.audio.unlock();
            this.convoyArena = arena === 'planet' ? 'planet' : 'asteroids';
            this.audio.playWeaponSwitch();
          },
          onPickSiegeSide: (side) => {
            this.audio.unlock();
            this.siegeSide = side === 'offense' ? 'offense' : 'defense';
            this.audio.playWeaponSwitch();
          },
          onPickSiegeDuration: (dur) => {
            this.audio.unlock();
            this.siegeDuration = dur === '5m' ? '5m' : '3m';
            this.audio.playWeaponSwitch();
          },
          onPickSurvivalMode: (mode) => {
            this.audio.unlock();
            this.survivalMode = mode === 'endless' ? 'endless' : 'gauntlet';
            this.audio.playWeaponSwitch();
          },
          onPickSurvivalIntensity: (inten) => {
            this.audio.unlock();
            this.survivalIntensity = inten === 'brutal' ? 'brutal' : 'standard';
            this.audio.playWeaponSwitch();
          },
          onPickAllyAiDifficulty: (diff) => {
            this.audio.unlock();
            this.allyAiDifficulty = diff === 'rookie' || diff === 'ace' ? diff : 'veteran';
            this.world.allyAiDifficulty = this.allyAiDifficulty;
            this.audio.playWeaponSwitch();
          },
          onPickAllyAiLevel: (lvl) => {
            this.audio.unlock();
            this.allyAiSkillLevel = typeof lvl === 'number' && lvl >= 1 && lvl <= 10 ? Math.round(lvl) : null;
            this.audio.playWeaponSwitch();
          },
          onPickEnemyAiDifficulty: (diff) => {
            this.audio.unlock();
            this.enemyAiDifficulty = diff === 'rookie' || diff === 'ace' ? diff : 'veteran';
            this.aiDifficulty = this.enemyAiDifficulty;
            this.world.enemyAiDifficulty = this.enemyAiDifficulty;
            this.world.aiDifficulty = this.enemyAiDifficulty;
            this.audio.playWeaponSwitch();
          },
          onPickEnemyAiLevel: (lvl) => {
            this.audio.unlock();
            this.enemyAiSkillLevel = typeof lvl === 'number' && lvl >= 1 && lvl <= 10 ? Math.round(lvl) : null;
            this.audio.playWeaponSwitch();
          },
          onPickAiDifficulty: (diff) => {
            this.audio.unlock();
            this.enemyAiDifficulty = diff === 'rookie' || diff === 'ace' ? diff : 'veteran';
            this.aiDifficulty = this.enemyAiDifficulty;
            this.world.enemyAiDifficulty = this.enemyAiDifficulty;
            this.world.aiDifficulty = this.enemyAiDifficulty;
            this.audio.playWeaponSwitch();
          },
          onUpdateForceConfig: (forceCfg) => {
            this.audio.unlock();
            this.setForceConfig(forceCfg, false);
            this.audio.playWeaponSwitch();
          },
          onPickMatchup: (modeId) => {
            this.audio.unlock();
            if (MATCHUP_MODES[modeId]) {
              this.applyMatchupPreset(modeId, false);
              this.audio.playWeaponSwitch();
            }
          },
          onPickPrimary: (id) => {
            this.audio.unlock();
            this.selectedPrimary = id;
            this.audio.playWeaponSwitch();
          },
          onPickSecondary: (id) => {
            this.audio.unlock();
            this.selectedSecondary = id;
            this.audio.playWeaponSwitch();
          },
          onPickSubsystem: (slotId, optionId, allSubsystems) => {
            this.audio.unlock();
            this.selectedSubsystems = Object.assign({}, allSubsystems);
            this.audio.playWeaponSwitch();
          },
          onPickEnemyPreset: (preset) => {
            this.audio.unlock();
            this.enemyPreset = preset;
            this.audio.playWeaponSwitch();
          },
          onPickEnemyCorvettePreset: (preset) => {
            this.audio.unlock();
            this.enemyCorvettePreset = preset;
            this.audio.playWeaponSwitch();
          },
          onPickEnemyFrigatePreset: (preset) => {
            this.audio.unlock();
            this.enemyFrigatePreset = preset;
            this.audio.playWeaponSwitch();
          },
          onPickEnemyDestroyerPreset: (preset) => {
            this.audio.unlock();
            this.enemyDestroyerPreset = preset;
            this.audio.playWeaponSwitch();
          },
          onPickEnemyCruiserPreset: (preset) => {
            this.audio.unlock();
            this.enemyCruiserPreset = preset;
            this.audio.playWeaponSwitch();
          },
          onUpdateBomberMounts: (mountsMap, presetId) => {
            this.audio.unlock();
            this.bomberMounts = mountsMap;
            if (presetId !== undefined) this.bomberPreset = presetId;
            this.audio.playWeaponSwitch();
          },
          onUpdateCorvetteMounts: (mountsMap, presetId) => {
            this.audio.unlock();
            this.corvetteMounts = mountsMap;
            if (presetId !== undefined) this.corvettePreset = presetId;
            this.audio.playWeaponSwitch();
          },
          onUpdateFrigateMounts: (mountsMap, presetId) => {
            this.audio.unlock();
            this.frigateMounts = mountsMap;
            if (presetId !== undefined) this.frigatePreset = presetId;
            this.audio.playWeaponSwitch();
          },
          onUpdateDestroyerMounts: (mountsMap, presetId) => {
            this.audio.unlock();
            this.destroyerMounts = mountsMap;
            if (presetId !== undefined) this.destroyerPreset = presetId;
            this.audio.playWeaponSwitch();
          },
          onUpdateCruiserMounts: (mountsMap, presetId) => {
            this.audio.unlock();
            this.cruiserMounts = mountsMap;
            if (presetId !== undefined) this.cruiserPreset = presetId;
            this.audio.playWeaponSwitch();
          },
          onPickAutoFloor: (floorVal) => {
            this.audio.unlock();
            this.autoSafetyFloor = floorVal;
            this.audio.playWeaponSwitch();
          },
          onTriggerRepair: () => {
            this.triggerPlayerRepair();
          },
          onToggleArcs: () => {
            this.toggleTacticalArcs();
          },
          onToggleKeys: () => {
            this.toggleControlsBar();
          },
          onSetFleetOrder: (order) => {
            this.setFleetOrder(order);
          },
          onTogglePause: () => {
            this.togglePause();
          },
          onPickPlayerShipClass: (hullId) => {
            this.audio.unlock();
            this.setForceConfig({ playerShipClass: hullId }, true);
            this.audio.playWeaponSwitch();
          },
          onStartAptitudeTest: () => {
            this.startAptitudeTest();
          },
          onSkipAptitudeTest: () => {
            this.exitAptitudeTestToContract(false);
          },
          onEnterCampaign: () => {
            this.audio.unlock();
            this.aptitudeTest = null;
            this.enterCampaignDeck();
            this.state = 'TITLE';
            this.hud.setScreenState('TITLE', this.matchStats);
            this.hud.setActiveTab('campaign');
            if (typeof this.hud.setCampaignStep === 'function') this.hud.setCampaignStep('map');
            if (typeof this.hud.syncCampaignUI === 'function') this.hud.syncCampaignUI();
          },
          onEnterSkirmish: () => {
            this.audio.unlock();
            this.aptitudeTest = null;
            this.exitCampaignToSkirmish();
            this.state = 'TITLE';
            this.hud.setScreenState('TITLE', this.matchStats);
            this.hud.setActiveTab('mission');
          },
          onReturnToLanding: () => {
            this.audio.unlock();
            this.aptitudeTest = null;
            this.state = 'LANDING';
            this.hud.setScreenState('LANDING', this.matchStats);
          },
          onLaunchCampaignSortie: (mission) => {
            this.launchCampaignSortie(mission);
          },
          onEngageSortie: () => {
            this.engagePendingSortie();
          },
          onCancelSortieBriefing: () => {
            this.cancelSortieBriefing();
          },
          onResetCampaign: (factionId) => {
            if (this.campaign) {
              this.campaign.startNewRun(factionId || this.campaign.state.playerFaction || 'treaty');
              this.enterCampaignDeck();
              this.state = 'TITLE';
              this.hud.setScreenState('TITLE', this.matchStats);
              this.hud.setActiveTab('campaign');
              if (typeof this.hud.setCampaignStep === 'function') this.hud.setCampaignStep('map');
              if (this.hud && typeof this.hud.syncCampaignUI === 'function') {
                this.hud.syncCampaignUI();
              }
            }
          },
          onStartCampaignRun: (factionId) => {
            if (this.campaign) {
              this.campaign.startNewRun(factionId);
              this.enterCampaignDeck();
              this.state = 'TITLE';
              this.hud.setScreenState('TITLE', this.matchStats);
              this.hud.setActiveTab('campaign');
              if (typeof this.hud.setCampaignStep === 'function') this.hud.setCampaignStep('map');
              if (this.hud && typeof this.hud.syncCampaignUI === 'function') {
                this.hud.syncCampaignUI();
              }
            }
          },
          onSwitchAppMode: (mode) => {
            if (mode === 'skirmish') {
              this.exitCampaignToSkirmish();
            } else if (mode === 'campaign') {
              this.enterCampaignDeck();
            }
          }
        }
      );

      if (this.hud && typeof this.hud.bindCampaignManager === 'function' && this.campaign) {
        this.hud.bindCampaignManager(this.campaign);
      }
      this.telemetry = HB.BattleTelemetry ? new HB.BattleTelemetry() : null;
      if (this.hud && typeof this.hud.bindTelemetry === 'function' && this.telemetry) {
        this.hud.bindTelemetry(this.telemetry);
      }

      this.touchControls = HB.TouchControls ? new HB.TouchControls(this) : null;
      this.mobileMode = Boolean(this.touchControls && this.touchControls.enabled);

      this._bindEvents();
      this._handleResize();
      this._initMatchEntities();
      this.hud.setControlsBarVisible(this.showControlsBar);
      this.hud.setScreenState('LANDING', this.matchStats);
      if (this.touchControls) {
        this.touchControls.setScreenState('LANDING');
      }
      this.hud.redrawAllBlueprints();
    }

    get allyWingmenCount() {
      return sumFleetMap(this.allyFleet);
    }

    set allyWingmenCount(n) {
      this.allyFleet = normalizeFleetMap(
        { fighter_mk1: n, corvette_mk1: 0, frigate_mk1: 0 },
        ALLY_FLEET_MAX,
        false
      );
    }

    get enemyShipClass() {
      return getPrimaryEnemyClass(this.enemyFleet);
    }

    set enemyShipClass(cls) {
      const norm = normalizeShipClassId(cls);
      const cnt = Math.max(1, sumFleetMap(this.enemyFleet));
      const map = makeFleet();
      map[norm] = cnt;
      this.enemyFleet = normalizeFleetMap(map, ENEMY_FLEET_MAX, true, norm);
    }

    get enemyCount() {
      return sumFleetMap(this.enemyFleet);
    }

    set enemyCount(n) {
      const cls = getPrimaryEnemyClass(this.enemyFleet);
      const map = makeFleet();
      map[cls] = n;
      this.enemyFleet = normalizeFleetMap(map, ENEMY_FLEET_MAX, true, cls);
    }

    get matchupMode() {
      const keys = Object.keys(MATCHUP_MODES);
      for (let i = 0; i < keys.length; i++) {
        const k = keys[i];
        const m = MATCHUP_MODES[k];
        if (
          m.playerShipClass === this.playerShipClass &&
          fleetsEqual(m.allyFleet, this.allyFleet) &&
          fleetsEqual(m.enemyFleet, this.enemyFleet)
        ) {
          return k;
        }
      }
      return 'custom';
    }

    set matchupMode(modeId) {
      if (MATCHUP_MODES[modeId]) {
        this.applyMatchupPreset(modeId, true);
      }
    }

    setForceConfig(forceCfg, syncHud) {
      if (!forceCfg) return;
      if (forceCfg.playerShipClass !== undefined) {
        this.playerShipClass = normalizeShipClassId(forceCfg.playerShipClass);
      }
      if (forceCfg.allyFleet && typeof forceCfg.allyFleet === 'object') {
        this.allyFleet = normalizeFleetMap(forceCfg.allyFleet, ALLY_FLEET_MAX, false);
      } else if (forceCfg.allyWingmenCount !== undefined) {
        this.allyFleet = normalizeFleetMap(
          makeFleet({ fighter_mk1: forceCfg.allyWingmenCount }),
          ALLY_FLEET_MAX,
          false
        );
      }
      if (forceCfg.enemyFleet && typeof forceCfg.enemyFleet === 'object') {
        this.enemyFleet = normalizeFleetMap(forceCfg.enemyFleet, ENEMY_FLEET_MAX, true, 'fighter_mk1');
      } else if (forceCfg.enemyShipClass !== undefined || forceCfg.enemyCount !== undefined) {
        const cls = normalizeShipClassId(
          forceCfg.enemyShipClass || getPrimaryEnemyClass(this.enemyFleet)
        );
        const cnt = forceCfg.enemyCount !== undefined ? forceCfg.enemyCount : sumFleetMap(this.enemyFleet) || 1;
        const map = makeFleet();
        map[cls] = cnt;
        this.enemyFleet = normalizeFleetMap(map, ENEMY_FLEET_MAX, true, cls);
      }

      if (syncHud !== false && this.hud && typeof this.hud.syncForceConfig === 'function') {
        this.hud.syncForceConfig({
          playerShipClass: this.playerShipClass,
          allyFleet: Object.assign({}, this.allyFleet),
          enemyFleet: Object.assign({}, this.enemyFleet)
        });
      }
    }

    applyMatchupPreset(modeId, syncHud) {
      const mode = MATCHUP_MODES[modeId];
      if (!mode) return false;
      this.setForceConfig(
        {
          playerShipClass: mode.playerShipClass,
          allyFleet: Object.assign({}, mode.allyFleet),
          enemyFleet: Object.assign({}, mode.enemyFleet)
        },
        syncHud !== false
      );
      return true;
    }

    _createEmptyStats() {
      return {
        duration: 0,
        playerDamageDealt: 0,
        playerShieldDamageDealt: 0,
        playerFlankHits: 0,
        playerDamageBlocked: 0,
        playerMissilesShotDown: 0,
        fleetSurvivorsText: 'ALLIES 1/1 · FOES 0/1'
      };
    }

    _resolveEnemyFighterBuild(variantIndex) {
      if (this.enemyPreset === 'mirror' && this.playerShipClass === 'fighter_mk1') {
        return {
          weapons: [this.selectedPrimary, this.selectedSecondary],
          subsystems: Object.assign({}, this.selectedSubsystems)
        };
      }
      const resolvedFighterPreset =
        HB.Data && typeof HB.Data.resolveLegacyPresetId === 'function'
          ? HB.Data.resolveLegacyPresetId(this.enemyPreset)
          : this.enemyPreset;
      if (ENEMY_BUILD_PRESETS[resolvedFighterPreset]) {
        const preset = ENEMY_BUILD_PRESETS[resolvedFighterPreset];
        return {
          weapons: preset.weapons.slice(),
          subsystems: Object.assign({}, preset.subsystems)
        };
      }
      const playerHasShieldedShips =
        this.playerShipClass === 'corvette_mk1' ||
        this.playerShipClass === 'frigate_mk1' ||
        (this.allyFleet && ((this.allyFleet.corvette_mk1 || 0) > 0 || (this.allyFleet.frigate_mk1 || 0) > 0)) ||
        this.gameMode === 'siege';

      const combos = [
        ['autocannon', 'assault_rockets'],
        ['autocannon', 'interceptor_missiles'],
        ['shrapnel_cannon', 'assault_rockets'],
        ['shrapnel_cannon', 'interceptor_missiles']
      ];
      const idx =
        variantIndex !== undefined
          ? (Math.floor(HB.RNG.sim() * combos.length) + variantIndex * 3) % combos.length
          : Math.floor(HB.RNG.sim() * combos.length);
      return {
        weapons: combos[idx].slice(),
        subsystems: HB.Data.getRandomSubsystems
          ? HB.Data.getRandomSubsystems()
          : { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'standard' }
      };
    }

    _resolveEnemyMountBuild(hullId, variantIndex) {
      const spec = HULL_BUILD_SPECS[hullId];
      if (!spec) {
        return { mountConfigs: {}, subsystems: HB.Data.normalizeSubsystems() };
      }
      const presets = HB.Data[spec.presetsKey] || {};
      const rawPresetSel = this[spec.presetProp];
      const presetSel =
        HB.Data && typeof HB.Data.resolveLegacyPresetId === 'function'
          ? HB.Data.resolveLegacyPresetId(rawPresetSel)
          : rawPresetSel;
      if (presetSel === 'mirror' && this.playerShipClass === hullId) {
        const srcMounts = this[spec.mountsProp] || {};
        const copy = {};
        const keys = Object.keys(srcMounts);
        for (let i = 0; i < keys.length; i++) {
          copy[keys[i]] = Object.assign({}, srcMounts[keys[i]]);
        }
        return {
          mountConfigs: copy,
          subsystems: Object.assign({}, this.selectedSubsystems)
        };
      }
      if (presets[presetSel]) {
        const p = presets[presetSel];
        return {
          mountConfigs: HB.Data.clonePresetMounts(presets, p.id, spec.fallbackPreset),
          subsystems: Object.assign({}, p.subsystems)
        };
      }
      const ids = Object.keys(presets);
      const chosenIdx =
        ids.length > 0
          ? variantIndex !== undefined
            ? (Math.floor(HB.RNG.sim() * ids.length) + variantIndex * spec.variantStep) % ids.length
            : Math.floor(HB.RNG.sim() * ids.length)
          : 0;
      const chosenId = ids.length > 0 ? ids[chosenIdx] : spec.fallbackPreset;
      const chosen = presets[chosenId];
      return {
        mountConfigs: HB.Data.clonePresetMounts(presets, chosenId, spec.fallbackPreset),
        subsystems: chosen ? Object.assign({}, chosen.subsystems) : HB.Data.normalizeSubsystems()
      };
    }

    _resolveEnemyCorvetteBuild(variantIndex) {
      return this._resolveEnemyMountBuild('corvette_mk1', variantIndex);
    }

    _resolveEnemyFrigateBuild(variantIndex) {
      return this._resolveEnemyMountBuild('frigate_mk1', variantIndex);
    }

    _resolveEnemyDestroyerBuild(variantIndex) {
      return this._resolveEnemyMountBuild('destroyer_mk1', variantIndex);
    }

    _resolveEnemyCruiserBuild(variantIndex) {
      return this._resolveEnemyMountBuild('cruiser_mk1', variantIndex);
    }

    /** Switch player faction and cleanly snap subsystems & non-sandbox weapons to that faction's tech */
    _applyPlayerFactionSelection(fid) {
      const resolved = HB.Factions && HB.Factions.resolveLegacyFactionId ? HB.Factions.resolveLegacyFactionId(fid) : fid;
      const valid = resolved === 'treaty' || resolved === 'concord' || resolved === 'farline' ? resolved : 'treaty';
      this.playerFaction = valid;
      this.world.playerFaction = valid;
      const f = HB.Factions ? HB.Factions.getFaction(valid) : null;
      if (!f) return;

      // Normalize subsystems to faction's signature Reactor / Shield defaults
      this.selectedSubsystems = HB.Data.normalizeSubsystems
        ? HB.Data.normalizeSubsystems(f.defaultSubsystems, valid)
        : Object.assign({}, f.defaultSubsystems);

      // Snap fighter, bomber & warship loadouts to faction-legal defaults when not in sandbox mode
      if (!this.unlockAllWeapons && f.defaultLoadouts) {
        const fDef = f.defaultLoadouts.fighter_mk1;
        if (Array.isArray(fDef) && fDef.length >= 2) {
          this.selectedPrimary = fDef[0];
          this.selectedSecondary = fDef[1];
        }
        if (f.defaultLoadouts.bomber_mk1) {
          const outB = {};
          const bKeys = Object.keys(f.defaultLoadouts.bomber_mk1);
          for (let i = 0; i < bKeys.length; i++) {
            const k = bKeys[i];
            const entry = f.defaultLoadouts.bomber_mk1[k];
            outB[k] = { weaponId: entry.weapon, group: entry.group };
          }
          this.bomberMounts = outB;
        }
        const matchPresetId = (presetsMap, mountsObj) => {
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
        if (f.defaultLoadouts.corvette_mk1) {
          const outC = {};
          const keys = Object.keys(f.defaultLoadouts.corvette_mk1);
          for (let i = 0; i < keys.length; i++) {
            const k = keys[i];
            const entry = f.defaultLoadouts.corvette_mk1[k];
            outC[k] = { weaponId: entry.weapon, group: entry.group };
          }
          this.corvetteMounts = outC;
          this.corvettePreset = matchPresetId(HB.Data && HB.Data.CORVETTE_PRESETS, outC);
        }
        if (f.defaultLoadouts.frigate_mk1) {
          const outF = {};
          const keys = Object.keys(f.defaultLoadouts.frigate_mk1);
          for (let i = 0; i < keys.length; i++) {
            const k = keys[i];
            const entry = f.defaultLoadouts.frigate_mk1[k];
            outF[k] = { weaponId: entry.weapon, group: entry.group };
          }
          this.frigateMounts = outF;
          this.frigatePreset = matchPresetId(HB.Data && HB.Data.FRIGATE_PRESETS, outF);
        }
        if (f.defaultLoadouts.destroyer_mk1) {
          const outD = {};
          const keys = Object.keys(f.defaultLoadouts.destroyer_mk1);
          for (let i = 0; i < keys.length; i++) {
            const k = keys[i];
            const entry = f.defaultLoadouts.destroyer_mk1[k];
            outD[k] = { weaponId: entry.weapon, group: entry.group };
          }
          this.destroyerMounts = outD;
          this.destroyerPreset = matchPresetId(HB.Data && HB.Data.DESTROYER_PRESETS, outD);
        }
        if (f.defaultLoadouts.cruiser_mk1) {
          const outCr = {};
          const keys = Object.keys(f.defaultLoadouts.cruiser_mk1);
          for (let i = 0; i < keys.length; i++) {
            const k = keys[i];
            const entry = f.defaultLoadouts.cruiser_mk1[k];
            outCr[k] = { weaponId: entry.weapon, group: entry.group };
          }
          this.cruiserMounts = outCr;
          this.cruiserPreset = matchPresetId(HB.Data && HB.Data.CRUISER_PRESETS, outCr);
        }
      }
    }

    _findClearSpot(x, y, rad, opts) {
      const o = opts || {};
      const passes = o.passes !== undefined ? o.passes : 3;
      const planetPad = o.planetPad !== undefined ? o.planetPad : 260;
      const asteroidPad = o.asteroidPad !== undefined ? o.asteroidPad : 65;
      const fallbackAngle = o.fallbackAngle !== undefined ? o.fallbackAngle : -Math.PI * 0.5;
      const planets = o.planets !== undefined ? o.planets : this.world.planets;
      const asteroids = this.world.asteroids || [];
      let sx = x;
      let sy = y;
      for (let pass = 0; pass < passes; pass++) {
        if (planets && planets.length > 0) {
          for (let p = 0; p < planets.length; p++) {
            const pl = planets[p];
            if (!pl) continue;
            const d = HB.Math.dist(sx, sy, pl.x, pl.y);
            const minD = (pl.atmosphereRadius || pl.radius + 280) + rad + planetPad;
            if (d < minD) {
              const a = d > 1 ? Math.atan2(sy - pl.y, sx - pl.x) : -Math.PI * 0.5;
              sx = pl.x + Math.cos(a) * minD;
              sy = pl.y + Math.sin(a) * minD;
            }
          }
        }
        for (let i = 0; i < asteroids.length; i++) {
          const ast = asteroids[i];
          if (!ast || !ast.alive) continue;
          const d = HB.Math.dist(sx, sy, ast.body.x, ast.body.y);
          const minD = (ast.boundingRadius || ast.radius) + rad + asteroidPad;
          if (d < minD) {
            const a = d > 1 ? Math.atan2(sy - ast.body.y, sx - ast.body.x) : fallbackAngle;
            sx = ast.body.x + Math.cos(a) * minD;
            sy = ast.body.y + Math.sin(a) * minD;
          }
        }
      }
      return { x: sx, y: sy };
    }

    _resolveAllyPresetBuild(hullId, index, presetIds, fallbackSubsystems) {
      const spec = HULL_BUILD_SPECS[hullId];
      const presets = spec && HB.Data[spec.presetsKey];
      const pId = presetIds[index % presetIds.length];
      const pDef = presets && presets[pId];
      return {
        mountConfigs: presets ? HB.Data.clonePresetMounts(presets, pId, presetIds[0]) : undefined,
        subsystems: pDef ? Object.assign({}, pDef.subsystems) : Object.assign({}, fallbackSubsystems)
      };
    }

    _spawnShip(hullId, opts) {
      const o = opts || {};
      const factionId =
        o.factionId !== undefined
          ? o.factionId
          : o.team === 'player'
            ? this.playerFaction
            : o.team === 'enemy'
              ? this.enemyFaction
              : undefined;
      const shipOpts = {
        id: o.id,
        name: o.name,
        team: o.team,
        diplomacy: o.diplomacy !== undefined ? o.diplomacy : this.world.diplomacy,
        isPlayer: Boolean(o.isPlayer),
        shipDefId: hullId,
        x: o.x,
        y: o.y,
        angle: o.angle,
        colors: o.colors
      };
      if (factionId !== undefined) shipOpts.factionId = factionId;
      if (o.mountConfigs !== undefined) shipOpts.mountConfigs = o.mountConfigs;
      if (o.weaponLoadout !== undefined) shipOpts.weaponLoadout = o.weaponLoadout;
      if (o.subsystems !== undefined) shipOpts.subsystems = o.subsystems;
      const autoFloor =
        o.autoSafetyFloor !== undefined ? o.autoSafetyFloor : hullId === 'fighter_mk1' ? undefined : 0.25;
      if (autoFloor !== undefined) shipOpts.autoSafetyFloor = autoFloor;
      const sh = new HB.Ship(shipOpts);
      if (o.addToWorld !== false) {
        this.world.ships.push(sh);
        if (o.withAI !== false && !o.isPlayer) {
          this.world.ais.push(this._createAI(sh, o.aiOpts));
        }
      }
      return sh;
    }

    _createPlayerShip(hullId, x, y, angle, colors) {
      const f = HB.Factions ? HB.Factions.getFaction(this.playerFaction) : null;
      const hullLabel =
        (f && f.shipNames && f.shipNames[hullId]) ||
        (hullId === 'cruiser_mk1'
          ? 'SOVEREIGN'
          : hullId === 'destroyer_mk1'
            ? 'VALKYRIE'
            : hullId === 'frigate_mk1'
              ? 'AEGIS'
              : hullId === 'corvette_mk1'
                ? 'VANGUARD'
                : hullId === 'bomber_mk1'
                  ? 'HARRIER'
                  : 'KESTREL');
      const shipName = `${hullLabel.toUpperCase()}-01`;
      const meta = PLAYER_HULL_META[hullId] || PLAYER_HULL_META.fighter_mk1;
      const effHull = PLAYER_HULL_META[hullId] ? hullId : 'fighter_mk1';
      const opts = {
        id: meta.id,
        name: shipName,
        team: 'player',
        factionId: this.playerFaction,
        diplomacy: this.world.diplomacy,
        isPlayer: true,
        addToWorld: false,
        subsystems: Object.assign({}, this.selectedSubsystems),
        x,
        y,
        angle,
        colors
      };
      if (meta.mountsProp) {
        opts.mountConfigs = this[meta.mountsProp];
        opts.autoSafetyFloor = this.autoSafetyFloor;
      } else {
        opts.weaponLoadout = [this.selectedPrimary, this.selectedSecondary];
      }
      return this._spawnShip(effHull, opts);
    }

    get aiDifficulty() {
      return this.enemyAiDifficulty || 'veteran';
    }

    set aiDifficulty(val) {
      this.enemyAiDifficulty = val === 'rookie' || val === 'ace' ? val : 'veteran';
    }

    /** Create a skill-aware AI controller (per-fleet allyAiDifficulty vs enemyAiDifficulty; NeuralPilot for Ace enemy skirmishers) */
    _createAI(ship, opts) {
      const base = opts ? Object.assign({}, opts) : {};
      const isEnemy = ship.team !== 'player';
      if (!base.difficulty) {
        base.difficulty = isEnemy
          ? this.enemyAiDifficulty || 'veteran'
          : this.allyAiDifficulty || 'veteran';
      }
      const activeMission =
        this.campaignActive && this.activeCampaignSortie ? this.activeCampaignSortie.mission : null;
      if (!this.campaignActive && !base.skillLevel && !base.levelRange) {
        const pinned = isEnemy ? this.enemyAiSkillLevel : this.allyAiSkillLevel;
        if (typeof pinned === 'number' && pinned >= 1 && pinned <= 10) {
          base.skillLevel = pinned;
        }
      }
      if (isEnemy && Array.isArray(this.enemyLevelRange) && !base.skillLevel && !base.levelRange) {
        base.levelRange = this.enemyLevelRange;
      }
      if (
        isEnemy &&
        ship &&
        ship.def &&
        ship.def.shipClass === 'Corvette' &&
        activeMission &&
        activeMission.act1LightCorvette
      ) {
        base.difficulty = 'rookie';
      }
      base.useNeural = isEnemy && (!base.role || base.role === 'skirmish');
      return HB.createShipAI ? HB.createShipAI(ship, base) : new HB.FighterAI(ship, base);
    }

    /** Crisp micro-hitstop (freeze-frame) with cooldown guardrail so rapid fire never stutters */
    _triggerHitstop(seconds) {
      if (this.state !== 'PLAYING' || this.hitstopCooldown > 0) return;
      const dur = HB.Math.clamp(seconds || 0.036, 0.016, 0.055);
      this.hitstopTimer = Math.max(this.hitstopTimer || 0, dur);
      this.hitstopCooldown = 0.16;
    }

    /** Brief eased slow-mo beat on major capital kills */
    _triggerSlowMo(duration, scale) {
      if (this.state !== 'PLAYING') return;
      this.slowMoDuration = HB.Math.clamp(duration || 0.22, 0.12, 0.35);
      this.slowMoTimer = this.slowMoDuration;
      this.slowMoScale = HB.Math.clamp(scale || 0.38, 0.25, 0.75);
    }

    /** Centralized ship destruction handler (explosions, capital death cascades, + Convoy/Survival scoring) */
    _onShipDestroyed(target, attacker) {
      if (!target || target._deathHandled) return;
      target._deathHandled = true;
      const isCapital =
        !target.isOrbitalBase &&
        (target.isFreighter ||
          target.def.shipClass === 'Cruiser' ||
          target.def.shipClass === 'Destroyer' ||
          target.def.shipClass === 'Corvette' ||
          target.def.shipClass === 'Frigate');
      const playerInvolved = Boolean(
        target.isPlayer || (attacker && attacker.isPlayer) || this.world.lockedTarget === target
      );
      const pBody = this.world.player && this.world.player.body;
      const pushDirX = pBody ? pBody.x - target.body.x : 0;
      const pushDirY = pBody ? pBody.y - target.body.y : -1;

      if (isCapital && typeof this.effects.spawnCapitalDeathCascade === 'function') {
        const spriteSnap =
          this.renderer && typeof this.renderer.getShipSpriteSnapshot === 'function'
            ? this.renderer.getShipSpriteSnapshot(target)
            : null;
        this.audio.playExplosion(target.def.scale * 0.55, target.body.x, target.body.y, this.camera);
        const isCruiserT = target.def.shipClass === 'Cruiser';
        const isDestroyerT = target.def.shipClass === 'Destroyer';
        const isFrigT = target.def.shipClass === 'Frigate';
        this.camera.addShake(isCruiserT ? 0.68 : isDestroyerT ? 0.58 : isFrigT ? 0.52 : 0.38);
        if (this.camera.addImpulse) {
          this.camera.addImpulse(
            pushDirX,
            pushDirY,
            isCruiserT ? 15 : isDestroyerT ? 12.5 : isFrigT ? 11 : 7.5
          );
        }
        if (playerInvolved) {
          this._triggerHitstop(isCruiserT ? 0.054 : isDestroyerT ? 0.050 : isFrigT ? 0.048 : 0.038);
        }
        this.effects.spawnCapitalDeathCascade(target, spriteSnap, (c) => {
          const isFrig =
            c.shipClass === 'Cruiser' || c.shipClass === 'Destroyer' || c.shipClass === 'Frigate';
          this.camera.addShake(c.shipClass === 'Cruiser' ? 0.92 : isFrig ? 0.78 : 0.56);
          if (this.camera.addImpulse) {
            const pb = this.world.player && this.world.player.body;
            this.camera.addImpulse(
              pb ? pb.x - c.x : 0,
              pb ? pb.y - c.y : -1,
              c.shipClass === 'Cruiser' ? 20 : isFrig ? 16 : 11
            );
          }
          if (playerInvolved) {
            this._triggerSlowMo(isFrig ? 0.24 : 0.18, isFrig ? 0.34 : 0.42);
          }
        }, attacker);
      } else {
        const spriteSnap =
          this.renderer && typeof this.renderer.getShipSpriteSnapshot === 'function'
            ? this.renderer.getShipSpriteSnapshot(target)
            : null;
        this.effects.spawnShipExplosion(
          target.body.x,
          target.body.y,
          target.colors.trim,
          target.def.scale
        );
        if (typeof this.effects.spawnDirectShipBreakup === 'function') {
          this.effects.spawnDirectShipBreakup(target, spriteSnap, attacker);
        }
        this.audio.playExplosion(target.def.scale, target.body.x, target.body.y, this.camera);
        const shakeAmt =
          target.def.shipClass === 'Frigate' || target.isSiegeBastion
            ? 0.85
            : target.def.shipClass === 'Corvette'
              ? 0.65
              : 0.46;
        this.camera.addShake(shakeAmt);
        if (this.camera.addImpulse) {
          this.camera.addImpulse(pushDirX, pushDirY, target.isSiegeBastion ? 15 : 6.5);
        }
        if (playerInvolved) {
          this._triggerHitstop(target.isSiegeBastion ? 0.052 : 0.032);
          if (target.isSiegeBastion) {
            this._triggerSlowMo(0.28, 0.32);
          }
        }
      }

      if (target.isSiegeBastion) {
        this.camera.addShake(1.0);
        this.effects.spawnRing(target.body.x, target.body.y, 40, 290, target.colors.trim || '#ff7043', 0.65, 5);
        this.effects.spawnCallout(target.body.x, target.body.y - 40, 'BASTION DESTROYED!', '#ff7043', 1.45);
      }

      if (
        this.world.survival &&
        this.world.survival.active &&
        target.team === 'enemy' &&
        !target.isOrbitalBase
      ) {
        this.world.survival.kills += 1;
        this.world.survival.waveKills += 1;
      }

      if (target.isFreighter && this.world.convoy && this.world.convoy.active && !target._convoyResolved) {
        target._convoyResolved = true;
        target.convoyStatus = 'LOST';
        this.world.convoy.attackerScore += 1;
        const score = this.world.convoy.attackerScore;
        const txt =
          this.world.convoy.side === 'raid'
            ? `CONVOY KILL! RAID ${score}/3`
            : `FREIGHTER LOST! (${score}/3)`;
        this.effects.spawnCallout(target.body.x, target.body.y - 24, txt, '#ff7043', 1.25);
      }
    }

    /** Unified match completion router (handles Skirmish + Campaign 2.0 Tiered Wins, Wreck Recovery, Living Events & Pivots) */
    _finishMatch(won, customOutcome, disengaged) {
      this.state = won ? 'VICTORY' : 'DEFEAT';
      this.matchStats.fleetSurvivorsText = this._computeFleetSurvivorsSummary();
      if (this.audio && typeof this.audio.setVictoryMusicActive === 'function') {
        this.audio.setVictoryMusicActive(Boolean(won));
      }
      this.audio.playMatchResult(Boolean(won));

      let outcome = customOutcome ? Object.assign({}, customOutcome) : null;
      if (this.campaignActive && this.campaign) {
        const sortie = this.activeCampaignSortie;
        const m = sortie && sortie.mission;
        const initUnionHostile = m && m.unionPresence === 'hostile';
        const provokedUnion = Boolean(
          this.world.diplomacy &&
            this.world.diplomacy.unionHostileToPlayer &&
            this.world.unionPlatform &&
            !initUnionHostile
        );
        const capturedIntact = Boolean(this.world.capture && this.world.capture.state === 'captured');
        const cutCollapsed = Boolean(this.world.beltCrossing && this.world.beltCrossing.collapsing);
        const playerKilled = Boolean(this.world.player && !this.world.player.alive);
        const wreckRecovered = Boolean(this.world.wreckPod && this.world.wreckPod.recovered);
        const solarFlareActive = Boolean((this.world.solarFlareTimer || 0) > 0);
        const tier = won ? (outcome && outcome.tier === 1 ? 1 : 2) : 0;

        // Evaluate survival-based Living Sector Events on victory (Eager Rookie, Union Distress, Jealous Show-Off)
        const se = this.world.sectorEvents;
        const eventResults = se ? Object.assign({}, se.results) : {};
        if (se && won) {
          for (let i = 0; i < se.trackedShips.length; i++) {
            const ts = se.trackedShips[i];
            if (ts.kind === 'eager_rookie' && ts.ship && ts.ship.alive) {
              eventResults.bonusPrestige = (eventResults.bonusPrestige || 0) + 1;
              eventResults.bonusPrestigeReason = 'Kept Eager Rookie alive';
            } else if (ts.kind === 'union_distress' && ts.ship && ts.ship.alive) {
              eventResults.unionTrustBonus = (eventResults.unionTrustBonus || 0) + 14;
            } else if (ts.kind === 'jealous_showoff') {
              eventResults.bonusPrestige = (eventResults.bonusPrestige || 0) + 2;
              eventResults.bonusPrestigeReason = 'Outflew Jealous Show-Off';
            }
          }
        }

        const debrief = this.campaign.completeSortie({
          victory: Boolean(won),
          tier,
          disengaged: Boolean(disengaged),
          provokedUnion,
          collateralUnion: provokedUnion,
          capturedIntact,
          cutCollapsed,
          playerKilled,
          wreckRecovered,
          solarFlareActive,
          combatSalvage: this.world.combatSalvageEarned || 0,
          eventResults
        });
        const prof = this.campaign.getFactionProfile ? this.campaign.getFactionProfile() : null;
        if (!outcome) {
          outcome = {
            eyebrow: `${m ? m.code : 'SORTIE'} · ${m ? m.title.toUpperCase() : 'CAMPAIGN'}`,
            heading: won
              ? debrief && debrief.campaignCompleted
                ? 'ARAVEL GATE SECURED'
                : tier === 2
                  ? 'TIER 2 VICTORY'
                  : 'SORTIE VICTORY'
              : 'HULL LOST · NEURAL SYNC',
            subtitle: won
              ? debrief && debrief.campaignCompleted
                ? debrief.campaignEnding
                : 'Objective achieved. Pick a Field Mod below — Story Clock & Aravel map updated.'
              : playerKilled && debrief
                ? `${prof ? prof.bayName : 'Decant Bay'} restored ${debrief.cloneLabel}${debrief.signalLag ? ' (Signal Lag)' : ''}. Kept +${debrief.salvageEarned} combat Salvage.`
                : 'Regroup at Drydock, upgrade your frame, and pick your next op.'
          };
        }
        outcome.isCampaign = true;
        outcome.campaignDebrief = debrief;
        if (this.hud && typeof this.hud.syncCampaignUI === 'function') {
          this.hud.syncCampaignUI();
        }
      }
      if (this.telemetry) {
        this.telemetry.finishMatch({
          world: this.world,
          matchStats: this.matchStats,
          won: Boolean(won),
          disengaged: Boolean(disengaged)
        });
        if (this.hud && typeof this.hud.syncTelemetryUI === 'function') {
          this.hud.syncTelemetryUI();
        }
      }
      if (this.playtest && this.playtest.active) {
        this.playtest.onMatchFinished(Boolean(won), outcome);
        return;
      }
      this.hud.setScreenState(this.state, this.matchStats, outcome);
      if (this.touchControls) {
        this.touchControls.setScreenState(this.state);
      }
    }

    startNewMatch() {
      this.audio.unlock();
      if (this.audio && typeof this.audio.setVictoryMusicActive === 'function') {
        this.audio.setVictoryMusicActive(false);
      }
      this.aptitudeTest = null;
      if (this.hud && typeof this.hud.updateAptitudeHUD === 'function') {
        this.hud.updateAptitudeHUD(null);
      }
      this._initMatchEntities();
      this.world.launchGraceTimer = 2.0;
      const toastBox = document.getElementById('combat-radio-toast');
      if (toastBox) toastBox.classList.add('hidden');
      if (this.hud) this.hud.combatRadioTimer = 0;

      this.state = 'PLAYING';
      this.world.tacticalPaused = false;
      this.hud.setScreenState('PLAYING', this.matchStats);
      if (this.touchControls) {
        this.touchControls.reset();
        this.touchControls.setScreenState('PLAYING');
        this.touchControls.applyZoomPreset(true);
        this.touchControls.updateVisuals(this.world.player);
      }
      this.hud.setControlsBarVisible(this.showControlsBar);
      this.canvas.focus();
      if (!this.mobileMode) {
        this._showJustInTimeCombatHints();
      }
    }

    restartCurrentMatch() {
      if (this.aptitudeTest && this.aptitudeTest.active) {
        this.startAptitudeTest();
      } else if (this.campaignActive && this._lastCampaignMission) {
        this.launchCampaignSortie(this._lastCampaignMission, true);
      } else {
        this.startNewMatch();
      }
    }

    openLoadoutScreen() {
      if (this.audio && typeof this.audio.setVictoryMusicActive === 'function') {
        this.audio.setVictoryMusicActive(false);
      }
      const wasAptitude = Boolean(this.aptitudeTest && this.aptitudeTest.active);
      if (wasAptitude) {
        this.aptitudeTest = null;
        if (this.world) this.world.aptitudeRings = null;
        this.showControlsBar = Boolean(this._preAptitudeControlsBar);
        this.world.showControlsBar = this.showControlsBar;
        this.hud.setControlsBarVisible(this.showControlsBar);
        if (typeof this.hud.updateAptitudeHUD === 'function') this.hud.updateAptitudeHUD(null);
        this.exitCampaignToSkirmish();
      }
      this.pendingBriefingMission = null;
      this.world.tacticalPaused = false;
      this.keys.clear();
      this.mouseLeftDown = false;
      this.mouseRightDown = false;
      this.playerShieldToggled = false;
      if (this.touchControls) this.touchControls.reset();
      this.audio.updateContinuous(this.world.player, false, this.world);
      if (wasAptitude) {
        this.state = 'LANDING';
        this.hud.setScreenState('LANDING', this.matchStats);
        if (this.touchControls) this.touchControls.setScreenState('LANDING');
        return;
      }
      this.state = 'TITLE';
      this.hud.setScreenState('TITLE', this.matchStats);
      if (this.touchControls) this.touchControls.setScreenState('TITLE');
      if (this.campaignActive && this.hud && typeof this.hud.setActiveTab === 'function') {
        this.hud.setActiveTab('campaign');
        if (typeof this.hud.setCampaignStep === 'function') this.hud.setCampaignStep('map');
        if (typeof this.hud.syncCampaignUI === 'function') this.hud.syncCampaignUI();
      }
      if (typeof this.hud.redrawCorvetteBlueprint === 'function') {
        this.hud.redrawCorvetteBlueprint();
      }
    }

    /** Transparent Tactical Pause ([P]): freezes simulation while keeping canvas live, zoomable, and clickable */
    toggleTacticalPause() {
      if (this.state === 'PLAYING') {
        this.state = 'TACTICAL_PAUSE';
        this.world.tacticalPaused = true;
        this.keys.clear();
        this.mouseLeftDown = false;
        this.mouseRightDown = false;
        this.mouseMiddleDown = false;
        this.pendingPrimaryShot = false;
        this.pendingSecondaryShot = false;
        this.pendingSecondaryBankShot = false;
        if (this.touchControls) this.touchControls.reset();
        this.audio.updateContinuous(this.world.player, false, this.world);
        if (typeof this.audio.playUiBlip === 'function') {
          this.audio.playUiBlip(0.92);
        }
        this.hud.setScreenState('TACTICAL_PAUSE', this.matchStats);
        if (this.touchControls) this.touchControls.setScreenState('TACTICAL_PAUSE');
        this.hud.update(this.world, this.camera);
      } else if (this.state === 'TACTICAL_PAUSE') {
        this.state = 'PLAYING';
        this.world.tacticalPaused = false;
        if (typeof this.audio.playUiBlip === 'function') {
          this.audio.playUiBlip(1.12);
        }
        this.hud.setScreenState('PLAYING', this.matchStats);
        if (this.touchControls) this.touchControls.setScreenState('PLAYING');
        this.hud.update(this.world, this.camera);
        this.canvas.focus();
      }
    }

    /** Pause Menu Modal ([Esc]): opens full pause modal (RESUME / RESTART / LOADOUT) */
    togglePause() {
      if (this.state === 'PLAYING' || this.state === 'TACTICAL_PAUSE') {
        this.state = 'PAUSED';
        this.world.tacticalPaused = false;
        this.keys.clear();
        this.mouseLeftDown = false;
        this.mouseRightDown = false;
        this.mouseMiddleDown = false;
        this.pendingPrimaryShot = false;
        this.pendingSecondaryShot = false;
        this.pendingSecondaryBankShot = false;
        if (this.touchControls) this.touchControls.reset();
        this.audio.updateContinuous(this.world.player, false, this.world);
        this.hud.setScreenState('PAUSED', this.matchStats);
        if (this.touchControls) this.touchControls.setScreenState('PAUSED');
        if (this.playtest && typeof this.playtest.syncHudVisibility === 'function') {
          this.playtest.syncHudVisibility();
        }
      } else if (this.state === 'PAUSED') {
        this.state = 'PLAYING';
        this.world.tacticalPaused = false;
        this.hud.setScreenState('PLAYING', this.matchStats);
        if (this.touchControls) this.touchControls.setScreenState('PLAYING');
        if (this.playtest && typeof this.playtest.syncHudVisibility === 'function') {
          this.playtest.syncHudVisibility();
        }
        this.canvas.focus();
      }
    }

    toggleAudioMute() {
      this.audio.unlock();
      const muted = this.audio.toggleMute();
      if (this.btnToggleAudio) {
        this.btnToggleAudio.textContent = muted ? 'SFX OFF' : 'SFX';
        this.btnToggleAudio.classList.toggle('muted', muted);
      }
      if (this.btnPauseAudio) {
        this.btnPauseAudio.textContent = muted ? 'SFX: OFF [M]' : 'SFX: ON [M]';
        this.btnPauseAudio.classList.toggle('muted', muted);
      }
      if (this.touchControls && typeof this.touchControls.syncAudioPills === 'function') {
        this.touchControls.syncAudioPills();
      }
      this.audio.updateContinuous(this.world.player, this.state === 'PLAYING', this.world);
    }

    toggleMusicMute() {
      this.audio.unlock();
      const muted = this.audio.toggleMusicMute();
      if (this.btnToggleMusic) {
        this.btnToggleMusic.textContent = muted ? 'BGM OFF' : 'BGM';
        this.btnToggleMusic.classList.toggle('muted', muted);
      }
      if (this.btnPauseMusic) {
        this.btnPauseMusic.textContent = muted ? 'BGM: OFF [N]' : 'BGM: ON [N]';
        this.btnPauseMusic.classList.toggle('muted', muted);
      }
      if (this.touchControls && typeof this.touchControls.syncAudioPills === 'function') {
        this.touchControls.syncAudioPills();
      }
      this.audio.updateContinuous(this.world.player, this.state === 'PLAYING', this.world);
    }

    start() {
      this.lastFrameTime = 0;
      this._mobileRadarTimer = 0;
      this._mobileHudTimer = 0;
      const loop = (now) => {
        if (!this.lastFrameTime) {
          this.lastFrameTime = now;
        }
        let rawDt = (now - this.lastFrameTime) / 1000;
        this.lastFrameTime = now;
        if (rawDt < 0) rawDt = 0;
        // Snap minor 60Hz / 120Hz rAF timestamp jitter to exact fixedDt cadence to avoid 0-step/2-step micro-stutter
        if (rawDt >= 0.0148 && rawDt <= 0.0185) {
          rawDt = this.fixedDt;
        } else if (rawDt >= 0.0073 && rawDt <= 0.0094) {
          rawDt = this.fixedDt * 0.5;
        }
        const clampedDt = Math.min(rawDt, 0.067);
        const perf = HB.perf && HB.perf.enabled ? HB.perf : null;
        const t0 = perf ? performance.now() : 0;

        this._tick(clampedDt);
        const t1 = perf ? performance.now() : 0;
        this._renderFrame();
        const t2 = perf ? performance.now() : 0;
        const isMenu =
          this.state === 'LANDING' ||
          this.state === 'CONTRACT' ||
          this.state === 'TITLE' ||
          this.state === 'BRIEFING';
        if (!isMenu && this.hud && this.hud.elRadarCanvas) {
          if (this.mobileMode) {
            this._mobileRadarTimer += clampedDt;
            if (this._mobileRadarTimer >= 0.066) {
              this._mobileRadarTimer = 0;
              this.renderer.renderSectorRadar(this.hud.elRadarCanvas, this.world);
            }
          } else {
            this.renderer.renderSectorRadar(this.hud.elRadarCanvas, this.world);
          }
        }
        if (perf) {
          const t3 = performance.now();
          perf.recordFrame(
            t3,
            rawDt * 1000,
            t1 - t0,
            t2 - t1,
            t3 - t2,
            this._lastTickSteps || 0,
            this.world
          );
        }
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }

    _snapshotRenderState() {
      const cam = this.camera;
      cam._prevX = cam.x;
      cam._prevY = cam.y;
      cam._prevZoom = cam.zoom;

      const ships = this.world.ships;
      for (let i = 0; i < ships.length; i++) {
        const b = ships[i] && ships[i].body;
        if (!b) continue;
        b._prevX = b.x;
        b._prevY = b.y;
        b._prevAngle = b.angle;
      }
      const projs = this.world.projectiles;
      for (let i = 0; i < projs.length; i++) {
        const p = projs[i];
        if (!p) continue;
        p._prevX = p.x;
        p._prevY = p.y;
      }
      const asts = this.world.asteroids;
      for (let i = 0; i < asts.length; i++) {
        const b = asts[i] && asts[i].body;
        if (!b) continue;
        b._prevX = b.x;
        b._prevY = b.y;
        b._prevAngle = b.angle;
      }
    }

    _renderFrame() {
      const canInterp =
        (this.state === 'PLAYING' || this.state === 'VICTORY' || this.state === 'DEFEAT') &&
        this.fixedDt > 0;
      if (!canInterp) {
        this.renderer.render(this.world, this.camera);
        return;
      }

      const alpha = HB.Math.clamp(this.accumulator / this.fixedDt, 0, 1);
      const cam = this.camera;
      const savedCamX = cam.x;
      const savedCamY = cam.y;
      const savedCamZ = cam.zoom;
      if (typeof cam._prevX === 'number') {
        cam.x = cam._prevX + (savedCamX - cam._prevX) * alpha;
        cam.y = cam._prevY + (savedCamY - cam._prevY) * alpha;
        cam.zoom = cam._prevZoom + (savedCamZ - cam._prevZoom) * alpha;
      }

      const ships = this.world.ships;
      for (let i = 0; i < ships.length; i++) {
        const b = ships[i] && ships[i].body;
        if (!b || typeof b._prevX !== 'number') continue;
        b._currX = b.x;
        b._currY = b.y;
        b._currAngle = b.angle;
        b.x = b._prevX + (b._currX - b._prevX) * alpha;
        b.y = b._prevY + (b._currY - b._prevY) * alpha;
        b.angle = b._prevAngle + HB.Math.angleDelta(b._prevAngle, b._currAngle) * alpha;
      }
      const projs = this.world.projectiles;
      for (let i = 0; i < projs.length; i++) {
        const p = projs[i];
        if (!p || typeof p._prevX !== 'number') continue;
        p._currX = p.x;
        p._currY = p.y;
        p.x = p._prevX + (p._currX - p._prevX) * alpha;
        p.y = p._prevY + (p._currY - p._prevY) * alpha;
      }
      const asts = this.world.asteroids;
      for (let i = 0; i < asts.length; i++) {
        const b = asts[i] && asts[i].body;
        if (!b || typeof b._prevX !== 'number') continue;
        b._currX = b.x;
        b._currY = b.y;
        b._currAngle = b.angle;
        b.x = b._prevX + (b._currX - b._prevX) * alpha;
        b.y = b._prevY + (b._currY - b._prevY) * alpha;
        b.angle = b._prevAngle + HB.Math.angleDelta(b._prevAngle, b._currAngle) * alpha;
      }

      this.renderer.render(this.world, this.camera);

      // Restore exact authoritative physics state
      cam.x = savedCamX;
      cam.y = savedCamY;
      cam.zoom = savedCamZ;
      for (let i = 0; i < ships.length; i++) {
        const b = ships[i] && ships[i].body;
        if (!b || typeof b._currX !== 'number') continue;
        b.x = b._currX;
        b.y = b._currY;
        b.angle = b._currAngle;
      }
      for (let i = 0; i < projs.length; i++) {
        const p = projs[i];
        if (!p || typeof p._currX !== 'number') continue;
        p.x = p._currX;
        p.y = p._currY;
      }
      for (let i = 0; i < asts.length; i++) {
        const b = asts[i] && asts[i].body;
        if (!b || typeof b._currX !== 'number') continue;
        b.x = b._currX;
        b.y = b._currY;
        b.angle = b._currAngle;
      }
    }

    _tick(dt) {
      if (this.state === 'LANDING' || this.state === 'CONTRACT' || this.state === 'TITLE') {
        this.audio.updateContinuous(this.world.player, false, this.world);
        this._menuDriftTime = (this._menuDriftTime || 0) + dt;
        const driftX = Math.sin(this._menuDriftTime * 0.14) * 140;
        const driftY = Math.cos(this._menuDriftTime * 0.11) * 90;
        this.camera.update(dt, { x: driftX, y: driftY, vx: 0, vy: 0 });
        return;
      }

      if (this.state === 'BRIEFING') {
        this.audio.updateContinuous(this.world.player, false, this.world);
        const px = this.world.player ? this.world.player.body.x : 0;
        const py = this.world.player ? this.world.player.body.y : 0;
        this.camera.update(dt, { x: px, y: py, vx: 0, vy: 0 });
        return;
      }

      if (this.state === 'PAUSED') {
        this.audio.updateContinuous(this.world.player, false, this.world);
        return;
      }

      if (this.state === 'TACTICAL_PAUSE') {
        this.audio.updateContinuous(this.world.player, false, this.world);
        // Physics, AI, projectiles & timers stay frozen; wheel zoom & cursor inspection stay 100% live!
        this.camera.update(dt, null);
        if (this.world.player && this.mouseScreenX !== null && this.mouseScreenY !== null) {
          const worldPt = this.camera.screenToWorld(this.mouseScreenX, this.mouseScreenY);
          this.world.player.controls.aimWorldX = worldPt.x;
          this.world.player.controls.aimWorldY = worldPt.y;
        }
        this.hud.update(this.world, this.camera);
        return;
      }

      if (this.hitstopCooldown > 0) {
        this.hitstopCooldown = Math.max(0, this.hitstopCooldown - dt);
      }

      if (this.hitstopTimer > 0) {
        this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
        // Keep directional camera punch / micro-shake snappy even during freeze-frame
        this.camera.update(dt * 0.6, null, {
          boosting: Boolean(this.world.player && this.world.player.alive && this.world.player.boosting)
        });
        this.hud.update(this.world, this.camera);
        return;
      }

      let simDt = dt;
      if (this.slowMoTimer > 0) {
        this.slowMoTimer = Math.max(0, this.slowMoTimer - dt);
        const frac = this.slowMoDuration > 0 ? 1 - this.slowMoTimer / this.slowMoDuration : 1;
        // Ease smoothly back from slowMoScale -> 1.0 (quadratic ease-in so initial impact lingers then snaps back)
        const timeScale = HB.Math.lerp(this.slowMoScale || 0.38, 1.0, frac * frac);
        simDt = dt * timeScale;
      }

      if (this.playtest && this.playtest.active && typeof this.playtest.getSimSpeedMult === 'function') {
        const ptMult = this.playtest.getSimSpeedMult();
        if (ptMult > 1) simDt *= ptMult;
      }

      this.accumulator += simDt;
      let stepsRun = 0;
      const maxSteps = this.playtest && this.playtest.autoMode ? 14 : 6;
      while (this.accumulator >= this.fixedDt && stepsRun < maxSteps) {
        stepsRun++;
        this._snapshotRenderState();
        this._fixedUpdate(this.fixedDt);
        const camTarget = this.world.player.alive
          ? this.world.player.body
          : { x: this.world.player.body.x, y: this.world.player.body.y, vx: 0, vy: 0 };
        this.camera.update(this.fixedDt, camTarget, {
          boosting: Boolean(this.world.player && this.world.player.alive && this.world.player.boosting)
        });
        this.accumulator -= this.fixedDt;
      }
      if (stepsRun >= maxSteps) this.accumulator = 0;
      this._lastTickSteps = stepsRun;

      this.audio.updateContinuous(this.world.player, this.state === 'PLAYING', this.world);
      if (this.mobileMode && this.state === 'PLAYING') {
        if (this.touchControls && this.touchControls.enabled && typeof this.touchControls.updateAutoZoom === 'function') {
          this.touchControls.updateAutoZoom(this.world, dt);
        }
        this._mobileHudTimer = (this._mobileHudTimer || 0) + dt;
        if (this._mobileHudTimer >= 0.055) {
          this._mobileHudTimer = 0;
          this.hud.update(this.world, this.camera);
          if (this.touchControls && this.touchControls.enabled) {
            this.touchControls.updateVisuals(this.world.player);
          }
        }
      } else {
        this.hud.update(this.world, this.camera);
        if (this.touchControls && this.touchControls.enabled && this.state === 'PLAYING') {
          this.touchControls.updateVisuals(this.world.player);
        }
      }
    }

    /** Apply weapon damage to an Asteroid; spawns 2 Split Chunks on first split or shatters cleanly */
    _resolveAsteroidHit(asteroid, weapon, hitX, hitY, dirX, dirY, baseDamage, isContinuous) {
      if (!asteroid || !asteroid.alive) return null;
      const result = asteroid.applyHit({
        x: hitX,
        y: hitY,
        dirX,
        dirY,
        damage: baseDamage,
        weapon,
        continuous: Boolean(isContinuous),
        impulseX: dirX * ((weapon && weapon.impactImpulse) || 0) * (isContinuous ? 0.04 : 0.85),
        impulseY: dirY * ((weapon && weapon.impactImpulse) || 0) * (isContinuous ? 0.04 : 0.85)
      });
      if (!result) return null;

      if (!isContinuous) {
        const normalAngle = Math.atan2(-dirY, -dirX);
        this.effects.spawnRockImpact(hitX, hitY, normalAngle, result.indestructible);
        this.audio.playRockHit(result.indestructible, hitX, hitY, this.camera);
      }

      if (result.destroyed) {
        if (result.splitChildren && result.splitChildren.length > 0) {
          for (let c = 0; c < result.splitChildren.length; c++) {
            this.world.asteroids.push(result.splitChildren[c]);
          }
          this.effects.spawnAsteroidSplit(asteroid.body.x, asteroid.body.y, asteroid.radius);
          this.audio.playAsteroidShatter(true, asteroid.body.x, asteroid.body.y, this.camera);
          this.camera.addShake(0.28);
        } else {
          this.effects.spawnAsteroidShatter(asteroid.body.x, asteroid.body.y, asteroid.radius);
          this.audio.playAsteroidShatter(false, asteroid.body.x, asteroid.body.y, this.camera);
          this.camera.addShake(0.18);
        }
      }

      return result;
    }

    /** Update asteroids, Ship-vs-Asteroid forgiving collisions, Chunk-vs-Rock separation, and Starbase hull collision */
    _updateAsteroids(dt) {
      const asteroids = this.world.asteroids;
      const ships = this.world.ships;

      if (asteroids && asteroids.length > 0) {
        // 1. Remove dead rocks and integrate live ones (orbital ring rocks hold orbit until split; split chunks fall!)
        for (let i = asteroids.length - 1; i >= 0; i--) {
          const ast = asteroids[i];
          if (!ast || !ast.alive) {
            asteroids.splice(i, 1);
            continue;
          }
          ast.update(dt, ast.inOrbitRing ? null : this.world.gravitySources);
        }

        // 2. Keep moving rocks/chunks separated cleanly from other asteroids using exact polygon hulls
        for (let i = 0; i < asteroids.length; i++) {
          const a = asteroids[i];
          if (!a.alive) continue;
          for (let j = i + 1; j < asteroids.length; j++) {
            const b = asteroids[j];
            if (!b.alive) continue;
            if (a.body.invMass === 0 && b.body.invMass === 0) continue;
            // Test smaller/moving rock against larger/heavier rock's exact polygon silhouette
            if (a.body.invMass === 0 || (b.body.invMass > 0 && a.radius >= b.radius)) {
              HB.Physics.resolveCirclePolygonCollision(
                b.body,
                a.body,
                typeof a.getWorldHull === 'function' ? a.getWorldHull() : null,
                a.boundingRadius || a.radius,
                0.35
              );
            } else {
              HB.Physics.resolveCirclePolygonCollision(
                a.body,
                b.body,
                typeof b.getWorldHull === 'function' ? b.getWorldHull() : null,
                b.boundingRadius || b.radius,
                0.35
              );
            }
          }
        }

        // 3. Ship-vs-Asteroid forgiving Newtonian bounce against exact rotated polygon hull
        for (let sIdx = 0; sIdx < ships.length; sIdx++) {
          const ship = ships[sIdx];
          if (!ship.alive) continue;
          for (let aIdx = 0; aIdx < asteroids.length; aIdx++) {
            const ast = asteroids[aIdx];
            if (!ast.alive) continue;
            const col = HB.Physics.resolveCirclePolygonCollision(
              ship.body,
              ast.body,
              typeof ast.getWorldHull === 'function' ? ast.getWorldHull() : null,
              ast.boundingRadius || ast.radius,
              0.35
            );
            if (!col) continue;

            if (col.impactSpeed >= 160) {
              const slamDmg = HB.Math.clamp(Math.round((col.impactSpeed - 150) * 0.045), 4, 18);
              ship.hull = Math.max(0, ship.hull - slamDmg);
              ship.hitFlashTimer = 0.16;
              this.effects.spawnRockImpact(col.x, col.y, HB.RNG.vfx() * HB.Math.TWO_PI, ast.indestructible);
              this.effects.spawnCallout(col.x, col.y, `IMPACT -${slamDmg}`, '#ff9f43', 0.94);
              this.audio.playShipCollision(col.impactSpeed, col.x, col.y, this.camera);
              if (ship.isPlayer) {
                this.camera.addShake(HB.Math.clamp(col.impactSpeed / 450, 0.18, 0.42));
              }
              if (ship.hull <= 0) {
                ship.alive = false;
                ship._clearActiveChannels();
                this._onShipDestroyed(ship);
              }
            } else if (col.impactSpeed > 32) {
              this.effects.spawnRockImpact(col.x, col.y, HB.RNG.vfx() * HB.Math.TWO_PI, ast.indestructible);
              if (ship.isPlayer) {
                this.camera.addShake(HB.Math.clamp(col.impactSpeed / 900, 0.04, 0.14));
              }
              this.audio.playShipCollision(col.impactSpeed * 0.7, col.x, col.y, this.camera);
            }
          }
        }
      }

      // 4. Solid hull collision against Starbase for combat ships (Freighters dock cleanly in safety ring!)
      if (this.world.convoy && this.world.convoy.active && this.world.convoy.starbase) {
        const sb = this.world.convoy.starbase;
        for (let sIdx = 0; sIdx < ships.length; sIdx++) {
          const ship = ships[sIdx];
          if (!ship.alive || ship.isFreighter) continue;
          const col = HB.Physics.resolveCircleCollision(ship.body, sb.body, 0.4);
          if (col && col.impactSpeed > 40) {
            this.effects.spawnHitBurst(col.x, col.y, HB.RNG.vfx() * HB.Math.TWO_PI, '#7bf5ce', 8, 22);
            this.audio.playShipCollision(col.impactSpeed, col.x, col.y, this.camera);
          }
        }
      }
    }

    /**
     * Resolve physical collisions for broken drifting ship hull chunks:
     * 1. Hulk-vs-Hulk soft separation & clack bounce so broken wreckage interacts cleanly.
     * 2. Ship-vs-Hulk mass-weighted Newtonian bounce, spin kick, directional shield/armor/hull
     *    damage via _applyShipHit, and structural chunk shattering on heavy slams.
     */
    _resolveHullDebrisCollisions(dt) {
      if (!this.effects || !Array.isArray(this.effects.hulks) || this.effects.hulks.length === 0) return;
      const hulks = this.effects.hulks;
      const ships = this.world.ships;

      // 1. Pairwise Hulk-vs-Hulk separation & bounce (skip freshly spawned siblings from same ship breakup)
      for (let i = 0; i < hulks.length; i++) {
        const a = hulks[i];
        if (!a || (a.spawnGraceTimer || 0) > 0) continue;
        const aFrac = a.life / Math.max(0.1, a.maxLife || 1);
        if (aFrac < (a.solidCutoffFrac || 0.22)) continue;
        const aR = (a.hitRadius || 20) * 0.85;
        const aInvM = a.invMass !== undefined ? a.invMass : 1 / Math.max(16, a.mass || 80);

        for (let j = i + 1; j < hulks.length; j++) {
          const b = hulks[j];
          if (!b || (b.spawnGraceTimer || 0) > 0) continue;
          const bFrac = b.life / Math.max(0.1, b.maxLife || 1);
          if (bFrac < (b.solidCutoffFrac || 0.22)) continue;
          // Let sibling pieces from the same freshly broken ship fly clear before bumping into each other
          if (
            a.sourceShipId &&
            a.sourceShipId === b.sourceShipId &&
            ((a.ownerGraceTimer || 0) > 0 || (b.ownerGraceTimer || 0) > 0)
          ) {
            continue;
          }

          const bR = (b.hitRadius || 20) * 0.85;
          const minDist = aR + bR;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const distSq = dx * dx + dy * dy;
          if (distSq >= minDist * minDist || distSq <= 1e-8) continue;

          const bInvM = b.invMass !== undefined ? b.invMass : 1 / Math.max(16, b.mass || 80);
          const totalInvM = aInvM + bInvM;
          if (totalInvM <= 0) continue;

          const dist = Math.sqrt(distSq);
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = minDist - dist;
          a.x -= nx * overlap * (aInvM / totalInvM);
          a.y -= ny * overlap * (aInvM / totalInvM);
          b.x += nx * overlap * (bInvM / totalInvM);
          b.y += ny * overlap * (bInvM / totalInvM);

          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const velN = rvx * nx + rvy * ny;
          if (velN < 0) {
            const jImp = (-(1 + 0.32) * velN) / totalInvM;
            a.vx -= jImp * nx * aInvM;
            a.vy -= jImp * ny * aInvM;
            b.vx += jImp * nx * bInvM;
            b.vy += jImp * ny * bInvM;

            const vt = rvx * -ny + rvy * nx;
            a.spin = HB.Math.clamp((a.spin || 0) - (vt / Math.max(24, aR)) * 0.22, -7, 7);
            b.spin = HB.Math.clamp((b.spin || 0) + (vt / Math.max(24, bR)) * 0.22, -7, 7);
            if (-velN >= 85) {
              const cx = a.x + nx * aR;
              const cy = a.y + ny * aR;
              this.effects.spawnHitBurst(cx, cy, Math.atan2(ny, nx), '#ffd166', 5, 16);
            }
          }
        }
      }

      if (!ships || ships.length === 0) return;

      const wreckWeapon = {
        id: 'hull_wreckage',
        name: 'Hull Wreckage',
        category: 'ballistic',
        weaponFamily: 'kinetic',
        shieldDamageMult: 1.0,
        hullDamageMult: 1.0,
        armorAblationMult: 1.15
      };

      // 2. Ship-vs-Hulk collision, momentum exchange, directional damage & shattering
      for (let hIdx = hulks.length - 1; hIdx >= 0; hIdx--) {
        const h = hulks[hIdx];
        if (!h || (h.spawnGraceTimer || 0) > 0) continue;
        const lifeFrac = h.life / Math.max(0.1, h.maxLife || 1);
        if (lifeFrac < (h.solidCutoffFrac || 0.22)) continue;

        const hR = h.hitRadius || 20;
        const hMass = Math.max(16, h.mass || 80);
        const hInvM = h.invMass !== undefined ? h.invMass : 1 / hMass;

        for (let sIdx = 0; sIdx < ships.length; sIdx++) {
          const ship = ships[sIdx];
          if (!ship || !ship.alive || !ship.body) continue;
          if (h.sourceShipId && h.sourceShipId === ship.id && (h.ownerGraceTimer || 0) > 0) {
            continue;
          }

          // Check whether this ship has an active shield facing the incoming hull chunk
          let shieldUpOnArc = false;
          if (ship.hasQuadShields && ship.shields && typeof ship.classifyArmorArc === 'function') {
            const q = ship.classifyArmorArc(h.x, h.y);
            shieldUpOnArc = (ship.shields[q] || 0) > 0.01 && (ship.shields.downTimers[q] || 0) <= 0;
          } else if (
            ship.def &&
            ship.def.hasShield !== false &&
            ship.shieldActive &&
            ship.energy > 0 &&
            typeof ship.classifyHitArc === 'function'
          ) {
            shieldUpOnArc = ship.classifyHitArc(h.x, h.y) === 'FRONT';
          }
          const shipColR =
            shieldUpOnArc && ship.def && ship.def.shieldRadius ? ship.def.shieldRadius : ship.body.radius;

          const minDist = shipColR + hR;
          const dx = h.x - ship.body.x;
          const dy = h.y - ship.body.y;
          const distSq = dx * dx + dy * dy;
          if (distSq >= minDist * minDist) continue;

          const totalInvM = (ship.body.invMass || 0) + hInvM;
          if (totalInvM <= 0) continue;

          const dist = distSq > 1e-8 ? Math.sqrt(distSq) : 1;
          const nx = distSq > 1e-8 ? dx / dist : 1;
          const ny = distSq > 1e-8 ? dy / dist : 0;
          const overlap = minDist - (distSq > 1e-8 ? dist : 0);

          // Separate ship and chunk proportionally by inverse mass
          const shipInvM = ship.body.invMass || 0;
          ship.body.x -= nx * overlap * (shipInvM / totalInvM);
          ship.body.y -= ny * overlap * (shipInvM / totalInvM);
          h.x += nx * overlap * (hInvM / totalInvM);
          h.y += ny * overlap * (hInvM / totalInvM);

          // Relative velocity of chunk with respect to ship
          const rvx = h.vx - ship.body.vx;
          const rvy = h.vy - ship.body.vy;
          const velAlongNormal = rvx * nx + rvy * ny;
          if (velAlongNormal >= 0) continue;

          const impactSpeed = -velAlongNormal;
          const restitution = shieldUpOnArc ? 0.52 : 0.40;
          const jImp = (-(1 + restitution) * velAlongNormal) / totalInvM;
          const impX = jImp * nx;
          const impY = jImp * ny;

          if (typeof ship.body.applyImpulse === 'function') {
            ship.body.applyImpulse(-impX, -impY);
          } else {
            ship.body.vx -= impX * shipInvM;
            ship.body.vy -= impY * shipInvM;
          }
          h.vx += impX * hInvM;
          h.vy += impY * hInvM;

          // Spin exchange from tangential glance
          const vt = rvx * -ny + rvy * nx;
          h.spin = HB.Math.clamp((h.spin || 0) + (vt / Math.max(18, hR)) * 0.45, -8, 8);
          if (typeof ship.body.applyAngularImpulse === 'function') {
            const shipTorque = HB.Math.clamp(
              (-vt * hMass * 0.0014) / Math.max(1, (ship.body.mass || 100) * 0.01),
              -1.6,
              1.6
            );
            ship.body.applyAngularImpulse(shipTorque);
          }

          const colX = ship.body.x + nx * shipColR;
          const colY = ship.body.y + ny * shipColR;
          const sparkNormal = Math.atan2(ny, nx);
          const shipKey = ship.id || `ship_${sIdx}`;
          const onCooldown = Boolean(h.hitCooldowns && h.hitCooldowns[shipKey] > 0);

          if (!onCooldown && impactSpeed >= 75) {
            if (!h.hitCooldowns) h.hitCooldowns = Object.create(null);
            h.hitCooldowns[shipKey] = 0.45;

            const massFactor = Math.pow(HB.Math.clamp(hMass / 120, 0.18, 4.2), 0.58);
            const rawDmg = (impactSpeed - 55) * 0.145 * massFactor;
            const slamDmg = HB.Math.clamp(Math.round(rawDmg), 4, 135);
            const effHitSize = Math.max(slamDmg, Math.round(hMass * 0.34));
            const attacker =
              h.sourceAttacker && h.sourceAttacker !== ship && h.sourceAttacker.team !== ship.team
                ? h.sourceAttacker
                : null;

            const hitInfo = {
              x: colX,
              y: colY,
              damage: slamDmg,
              weapon: wreckWeapon,
              effectiveHitSize: effHitSize
            };

            const onFeedback = (result) => {
              if (!result) return;
              if (result.blocked) {
                if (typeof this.effects.spawnShieldDeflect === 'function') {
                  this.effects.spawnShieldDeflect(
                    result.x,
                    result.y,
                    sparkNormal,
                    result.resisted,
                    (ship.colors && ship.colors.shield) || '#38bdf8',
                    HB.Math.clamp(hR * 0.85, 18, 65)
                  );
                }
                this.effects.spawnHitBurst(
                  result.x,
                  result.y,
                  sparkNormal,
                  '#ffd166',
                  8,
                  HB.Math.clamp(hR * 0.65, 16, 48)
                );
                if (result.shieldBreak) {
                  this.effects.spawnCallout(result.x, result.y, 'SHIELD BREAK!', '#ff6b6b', 1.15);
                  if (this.audio && typeof this.audio.playShieldBreak === 'function') {
                    this.audio.playShieldBreak(ship.def.scale, result.x, result.y, this.camera);
                  }
                } else if ((result.shieldEnergyDrained || 0) >= 8) {
                  this.effects.spawnCallout(
                    result.x,
                    result.y,
                    `WRECK -${Math.round(result.shieldEnergyDrained)}`,
                    '#7cc4ff',
                    0.92
                  );
                }
                if (this.audio && typeof this.audio.playShipCollision === 'function') {
                  this.audio.playShipCollision(impactSpeed, colX, colY, this.camera);
                }
                if (ship.isPlayer && this.camera && typeof this.camera.addShake === 'function') {
                  this.camera.addShake(HB.Math.clamp(impactSpeed / 580 + hMass / 1600, 0.12, 0.38));
                }
              } else {
                const dealt = Math.max(
                  1,
                  Math.round((result.armorAbsorbed || 0) + (result.hullDamage || 0))
                );
                this.effects.spawnHitBurst(
                  result.x,
                  result.y,
                  sparkNormal,
                  result.glanced ? '#cbd5e1' : '#ff9f43',
                  slamDmg >= 32 ? 16 : 10,
                  HB.Math.clamp(hR * 0.82, 20, 66)
                );
                if (!result.glanced && slamDmg >= 28) {
                  this.effects.spawnRing(
                    result.x,
                    result.y,
                    8,
                    HB.Math.clamp(hR * 1.12, 28, 86),
                    '#ffb84d',
                    0.28,
                    2.8
                  );
                }
                const label = result.glanced
                  ? 'WRECK GLANCE'
                  : slamDmg >= 35
                    ? `WRECK SLAM -${dealt}`
                    : `WRECK HIT -${dealt}`;
                this.effects.spawnCallout(
                  result.x,
                  result.y,
                  label,
                  result.glanced ? '#cbd5e1' : slamDmg >= 35 ? '#ff7043' : '#ffb84d',
                  slamDmg >= 35 ? 1.08 : 0.96
                );
                if (this.audio && typeof this.audio.playShipCollision === 'function') {
                  this.audio.playShipCollision(Math.min(600, impactSpeed * 1.25), colX, colY, this.camera);
                }
                if (
                  (ship.isPlayer || (this.world.lockedTarget === ship && slamDmg >= 28)) &&
                  this.camera &&
                  typeof this.camera.addShake === 'function'
                ) {
                  this.camera.addShake(HB.Math.clamp(slamDmg / 135, 0.14, 0.48));
                }
              }
            };

            if (typeof this._applyShipHit === 'function') {
              this._applyShipHit(attacker, wreckWeapon, ship, hitInfo, onFeedback);
            } else {
              const res = ship.applyHit(hitInfo);
              if (res) {
                onFeedback(res);
                if (res.killed) this._onShipDestroyed(ship, attacker);
              }
            }
          } else if (impactSpeed >= 30) {
            this.effects.spawnHitBurst(colX, colY, sparkNormal, '#dce8f5', 6, 18);
            if (this.audio && typeof this.audio.playShipCollision === 'function') {
              this.audio.playShipCollision(impactSpeed * 0.75, colX, colY, this.camera);
            }
            if (ship.isPlayer && this.camera && typeof this.camera.addShake === 'function') {
              this.camera.addShake(HB.Math.clamp(impactSpeed / 950, 0.04, 0.12));
            }
          }

          // Impact recoil also wears down & shatters the drifting chunk itself!
          if (impactSpeed >= 55) {
            const shipMassRatio = HB.Math.clamp((ship.body.mass || 200) / Math.max(20, hMass), 0.45, 3.6);
            const chunkSelfDmg = Math.max(8, impactSpeed * 0.14 * shipMassRatio);
            h.hp = (h.hp !== undefined ? h.hp : 60) - chunkSelfDmg;
            h.hitFlashTimer = 0.14;
            h.heatLife = Math.min(h.maxHeatLife || 4.0, (h.heatLife || 0) + 0.55);
            if (h.hp <= 0) {
              if (typeof this.effects.shatterHullChunk === 'function') {
                this.effects.shatterHullChunk(hIdx, colX, colY, this.audio, this.camera);
              }
              if (hulks[hIdx] === h) {
                hulks.splice(hIdx, 1);
              }
              break;
            }
          }
        }
      }
    }

    /**
     * Advance planetary axial cloud rotation and apply upper-atmosphere re-entry drag
     * + fiery orange-white plasma streaks via pure PhysicsBody.applyForce.
     */
    _updatePlanetAtmosphere(dt) {
      const planets = this.world.planets;
      const ships = this.world.ships;

      for (let sIdx = 0; sIdx < ships.length; sIdx++) {
        ships[sIdx].inAtmosphere = false;
        ships[sIdx].atmosphereIntensity = 0;
      }

      if (!planets || planets.length === 0) return;

      for (let pIdx = 0; pIdx < planets.length; pIdx++) {
        const planet = planets[pIdx];
        if (!planet) continue;
        planet.update(dt);

        for (let sIdx = 0; sIdx < ships.length; sIdx++) {
          const ship = ships[sIdx];
          if (!ship || !ship.alive || ship.isOrbitalBase) continue;
          const dx = ship.body.x - planet.x;
          const dy = ship.body.y - planet.y;
          const dist = Math.hypot(dx, dy);
          if (dist < planet.atmosphereRadius) {
            const altitude = Math.max(0, dist - planet.radius);
            const atmosFactor = HB.Math.clamp(1 - altitude / Math.max(planet.atmosphereHeight, 1), 0, 1);
            ship.inAtmosphere = true;
            if (atmosFactor > ship.atmosphereIntensity) {
              ship.atmosphereIntensity = atmosFactor;
            }

            // Gentle atmospheric braking force proportional to velocity & depth
            const dragCoeff = 0.55 + atmosFactor * 1.45;
            ship.body.applyForce(
              -ship.body.vx * dragCoeff * ship.body.mass,
              -ship.body.vy * dragCoeff * ship.body.mass
            );

            // Spawn glowing orange-white re-entry plasma streaks off leading velocity edge
            const speed = ship.body.getSpeed();
            if (speed > 45 && this.effects && typeof this.effects.spawnReentryStreak === 'function') {
              ship.reentryParticleTimer = (ship.reentryParticleTimer || 0) + dt;
              const interval = HB.Math.lerp(0.055, 0.018, atmosFactor);
              if (ship.reentryParticleTimer >= interval) {
                ship.reentryParticleTimer = 0;
                const velAngle = Math.atan2(ship.body.vy, ship.body.vx);
                this.effects.spawnReentryStreak(
                  ship.body.x,
                  ship.body.y,
                  velAngle,
                  ship.body.vx,
                  ship.body.vy,
                  ship.body.radius,
                  atmosFactor
                );
              }
            }
          }
        }
      }
    }

    /**
     * Resolve planetary solid surface impacts:
     * - Cleanly pushes ship back out to planet.radius + ship.body.radius
     * - Reflects inward radial velocity upward with strong bounce impulse (zero trapping / zero NaN)
     * - Deals scaled impact/re-entry hull damage (24–58 dmg, 0.45s cooldown) with scorch burst & rumble SFX
     * - Shatters dynamic asteroid chunks that burn into the surface
     */
    _resolvePlanetSurfaceCollisions() {
      const planets = this.world.planets;
      if (!planets || planets.length === 0) return;

      const ships = this.world.ships;
      const asteroids = this.world.asteroids;

      for (let pIdx = 0; pIdx < planets.length; pIdx++) {
        const planet = planets[pIdx];
        if (!planet) continue;

        for (let sIdx = 0; sIdx < ships.length; sIdx++) {
          const ship = ships[sIdx];
          if (!ship || !ship.alive) continue;

          const dx = ship.body.x - planet.x;
          const dy = ship.body.y - planet.y;
          const dist = Math.hypot(dx, dy);
          const minDist = planet.radius + ship.body.radius;

          if (dist < minDist) {
            const nx = dist > 1e-4 ? dx / dist : 0;
            const ny = dist > 1e-4 ? dy / dist : -1;

            // Push ship cleanly onto safe surface boundary
            ship.body.x = planet.x + nx * minDist;
            ship.body.y = planet.y + ny * minDist;
            ship.inAtmosphere = true;
            ship.atmosphereIntensity = 1.0;

            const vRad = ship.body.vx * nx + ship.body.vy * ny;
            const inwardSpeed = Math.max(0, -vRad);
            const targetOutSpeed = Math.max(120, inwardSpeed * 0.72 + 88);

            if (vRad < targetOutSpeed) {
              const deltaV = targetOutSpeed - vRad;
              ship.body.applyImpulse(nx * deltaV * ship.body.mass, ny * deltaV * ship.body.mass);
            }

            // Light tangential surface friction
            const tx = -ny;
            const ty = nx;
            const vTang = ship.body.vx * tx + ship.body.vy * ty;
            ship.body.applyImpulse(-tx * vTang * 0.12 * ship.body.mass, -ty * vTang * 0.12 * ship.body.mass);

            if ((ship.planetSurfaceCooldown || 0) <= 0) {
              ship.planetSurfaceCooldown = 0.45;
              const dmg = HB.Math.clamp(Math.round(24 + inwardSpeed * 0.13), 24, 58);
              ship.hull = Math.max(0, ship.hull - dmg);
              ship.hitFlashTimer = 0.22;

              const contactX = planet.x + nx * planet.radius;
              const contactY = planet.y + ny * planet.radius;
              const outAngle = Math.atan2(ny, nx);

              if (typeof this.effects.spawnPlanetSurfaceImpact === 'function') {
                this.effects.spawnPlanetSurfaceImpact(contactX, contactY, outAngle, ship.def.scale);
              }
              this.effects.spawnCallout(contactX, contactY, `SURFACE -${dmg}`, '#ff7b38', 1.08);
              if (typeof this.audio.playPlanetImpact === 'function') {
                this.audio.playPlanetImpact(ship.def.scale, contactX, contactY, this.camera);
              }
              this.camera.addShake(ship.isPlayer ? 0.5 : 0.22);

              if (ship.hull <= 0) {
                ship.alive = false;
                ship._clearActiveChannels();
                this._onShipDestroyed(ship);
              }
            }
          }
        }

        // Dynamic split asteroid chunks burning up on the planetary surface
        if (asteroids && asteroids.length > 0) {
          for (let aIdx = asteroids.length - 1; aIdx >= 0; aIdx--) {
            const ast = asteroids[aIdx];
            if (!ast || !ast.alive || ast.indestructible) continue;
            const dx = ast.body.x - planet.x;
            const dy = ast.body.y - planet.y;
            const dist = Math.hypot(dx, dy);
            if (dist < planet.radius + ast.radius) {
              ast.alive = false;
              const outAngle = dist > 1e-4 ? Math.atan2(dy, dx) : -Math.PI * 0.5;
              if (typeof this.effects.spawnPlanetEntryBurn === 'function') {
                this.effects.spawnPlanetEntryBurn(ast.body.x, ast.body.y, outAngle, '#d6bf9e');
              }
              this.effects.spawnAsteroidShatter(ast.body.x, ast.body.y, ast.radius);
            }
          }
        }
      }
    }

    _fixedUpdate(dt) {
      const player = this.world.player;
      const ships = this.world.ships;

      if (this.state === 'PLAYING') {
        this.matchStats.duration += dt;
        if (this.telemetry) {
          this.telemetry.sampleTick(dt, this.world);
        }
        const inLaunchGrace = (this.world.launchGraceTimer || 0) > 0;
        if (inLaunchGrace) {
          this.world.launchGraceTimer = Math.max(0, this.world.launchGraceTimer - dt);
        }
        const usePlaytestAuto = Boolean(this.playtest && this.playtest.active && this.playtest.autoPilot);
        if (!usePlaytestAuto) {
          if (this.touchControls && this.touchControls.enabled) {
            this.touchControls.ensureAutoLock(this.world);
          }
          this._applyPlayerInputs(player);
        }
        this._updateSensorDetection(dt);
        this._updateEnemyRadarDetection(dt);
        const fc = this.world.fleetCoordinator;
        const fleetCtx = fc
          ? fc.stepAndBuildCtx(dt, this.world, this._fleetCtx || (this._fleetCtx = {}))
          : {
              fleetOrder: this.world.fleetOrder || 'escort',
              enemyAlerted: this.world.enemyAlerted !== false,
              player: this.world.player,
              lockedTarget: this.world.lockedTarget,
              missionNavPoint: this.world.missionNavPoint || null,
              siegeBastion: this.world.siege && this.world.siege.active ? this.world.siege.bastion : null,
              unionPlatform: this.world.unionPlatform && this.world.unionPlatform.alive ? this.world.unionPlatform : null
            };
        if (usePlaytestAuto) {
          this.playtest.applyAutoPilot(
            dt,
            player,
            ships,
            this.world.projectiles,
            this.world.asteroids,
            this.world.convoy,
            this.world.planets,
            fleetCtx
          );
        }
        if (!inLaunchGrace) {
          this._updateUnionDiplomacy(dt);
        }
        for (let i = 0; i < this.world.ais.length; i++) {
          this.world.ais[i].update(
            dt,
            ships,
            this.world.projectiles,
            this.world.asteroids,
            this.world.convoy,
            this.world.planets,
            fleetCtx
          );
        }
        if (this.playtest && this.playtest.active) {
          this.playtest.onTick(dt);
        }
        // Launch grace window: AI approaches in formation but holds fire for the first 2.5s so players can orient
        if (inLaunchGrace) {
          for (let i = 0; i < ships.length; i++) {
            const sh = ships[i];
            if (!sh || !sh.alive || sh.isPlayer) continue;
            sh.controls.firePrimary = false;
            sh.controls.fireSecondary = false;
          }
        }
        // Aptitude Test pacing: Phase 2 Target Drone holds fire & cruises calmly; Phase 3 Scout Drones hold fire for 1.5s grace
        if (this.aptitudeTest && this.aptitudeTest.active) {
          for (let i = 0; i < ships.length; i++) {
            const sh = ships[i];
            if (!sh || !sh.alive) continue;
            if (sh.aptitudeRole === 'target_drone') {
              sh.controls.firePrimary = false;
              sh.controls.fireSecondary = false;
              sh.controls.boost = false;
              sh.controls.thrust = Math.min(sh.controls.thrust, 0.35);
            } else if (sh.aptitudeRole === 'scout_drone' && (this.aptitudeTest.phaseTimer || 0) < 1.5) {
              sh.controls.firePrimary = false;
              sh.controls.fireSecondary = false;
            }
          }
        }
      } else {
        for (let i = 0; i < ships.length; i++) {
          const sh = ships[i];
          sh.controls.thrust = 0;
          sh.controls.turn = 0;
          sh.controls.boost = false;
          sh.controls.shield = false;
          sh.controls.firePrimary = false;
          sh.controls.fireSecondary = false;
        }
      }

      // Active Gravity Vortices, Tractor Beams & Planetary Upper Atmosphere drag apply forces BEFORE ship integration
      this._tickWeaponBehaviors('prePhysics', dt);
      this._updatePlanetAtmosphere(dt);

      // Update all ships (force-based physics, Newtonian gravity wells, space glide, unified reactor, turrets)
      for (let i = 0; i < ships.length; i++) {
        const ship = ships[i];
        const targetForShip = ship.isPlayer
          ? this._resolvePlayerHomingTarget(ship)
          : this._findNearestHostileFor(ship);
        ship.update(
          dt,
          this.world.projectiles,
          this.effects,
          ship.isOrbitalBase ? null : this.world.gravitySources,
          this.audio,
          this.camera,
          targetForShip,
          ships
        );
      }

      this._updatePlayerShieldAlerts(player);

      // Planetary surface bounce & re-entry impact resolution
      this._resolvePlanetSurfaceCollisions();

      this.playerShieldToggled = Boolean(player && player.def && player.def.hasShield !== false && player.shieldMode !== 'off');

      // Pairwise ship-to-ship physical momentum collisions across all alive ships
      for (let i = 0; i < ships.length; i++) {
        const a = ships[i];
        if (!a.alive) continue;
        for (let j = i + 1; j < ships.length; j++) {
          const b = ships[j];
          if (!b.alive) continue;
          const col = HB.Physics.resolveCircleCollision(a.body, b.body, 0.5);
          if (col && col.impactSpeed > 40) {
            this.effects.spawnHitBurst(col.x, col.y, HB.RNG.vfx() * HB.Math.TWO_PI, '#dce8f5', 8, 22);
            if (a.isPlayer || b.isPlayer) {
              this.camera.addShake(HB.Math.clamp(col.impactSpeed / 550, 0.1, 0.35));
            }
            this.audio.playShipCollision(col.impactSpeed, col.x, col.y, this.camera);
          }
        }
      }

      // Update Asteroid Field physics & Ship-vs-Asteroid / Starbase collisions
      this._updateAsteroids(dt);

      // Resolve physical collisions & impact damage from broken drifting ship hull parts
      this._resolveHullDebrisCollisions(dt);

      // Resolve continuous beams, Particle Lances, Ion Tethers, Repulsor cones & Arc lightning (with Asteroid + Planet occlusion!)
      this._tickWeaponBehaviors('postCollision', dt);

      // Update projectiles, Flak airbursts, Gravity Vortex blooms, missile shootdowns, asteroid & ship hits
      this._updateProjectiles(dt);

      // Update Convoy Escort Mission (Freighter docking, Starbase defense turrets, Raider waves)
      if (this.state === 'PLAYING' && this.world.convoy && this.world.convoy.active) {
        this._updateConvoy(dt);
      }

      // Update Orbital Siege Mission (countdown clock & station-keeping failure alert)
      if (this.state === 'PLAYING' && this.world.siege && this.world.siege.active) {
        this._updateSiege(dt);
      }

      // Update Last Stand Survival Mission (waves, intermission resupply, next wave spawn)
      if (this.state === 'PLAYING' && this.world.survival && this.world.survival.active) {
        this._updateSurvival(dt);
      }

      // Phase 2 + Campaign 2.0: Capture, Belt Crossings, Wreck Recovery, Gate Set-Piece, 20-Event Director, Tiered Escapes & Perimeter
      if (this.state === 'PLAYING' && this.world.capture && this.world.capture.active) {
        this._updateCaptureObjective(dt);
      }
      if (this.state === 'PLAYING' && this.world.beltCrossing && this.world.beltCrossing.active) {
        this._updateBeltCrossing(dt);
      }
      if (this.state === 'PLAYING' && this.world.wreckPod && this.world.wreckPod.active) {
        this._updateWreckRecoveryPod(dt);
      }
      if (this.state === 'PLAYING' && this.world.aravelGate && this.world.aravelGate.active) {
        this._updateAravelGateSetPiece(dt);
      }
      if (this.state === 'PLAYING' && this.world.sectorEvents && this.world.sectorEvents.active) {
        this._updateLivingSectorEvents(dt);
      }
      if (this.state === 'PLAYING' && this.world.tieredObjective && this.world.tieredObjective.active) {
        this._updateCampaignTieredObjective(dt);
      }
      if (this.state === 'PLAYING' && this.world.perimeter && this.world.perimeter.active) {
        this._updateCampaignPerimeter(dt);
      }

      if (this.state === 'PLAYING' && this.aptitudeTest && this.aptitudeTest.active) {
        this._updateAptitudeTest(dt);
      }

      this.playerShieldToggled = Boolean(player && player.def && player.def.hasShield !== false && player.shieldMode !== 'off');

      this._syncPrimaryEnemyRef();
      this.effects.update(dt, this.audio, this.camera);

      // Multi-ship Victory / Defeat evaluation (Convoy vs Orbital Siege vs Last Stand vs Capture vs Skirmish)
      if (this.state === 'PLAYING' && !(this.aptitudeTest && this.aptitudeTest.active)) {
        const matchEndDelaySec = 3.85;
        if (this.world.convoy && this.world.convoy.active) {
          const c = this.world.convoy;
          const allResolved = c.attackerScore + c.freightersSafe >= c.freightersTotal;
          if (!player.alive || allResolved) {
            this.endDelayTimer += dt;
            if (this.endDelayTimer >= matchEndDelaySec) {
              let won = false;
              if (player.alive && allResolved) {
                won = c.side === 'raid' ? c.attackerScore >= 2 : c.freightersSafe >= 1;
              }
              this._finishMatch(won, this._buildConvoyOutcome(won), false);
            }
          }
        } else if (this.world.siege && this.world.siege.active) {
          const s = this.world.siege;
          const b = s.bastion;
          const bastionAlive = Boolean(b && b.alive);
          let aliveEnemyShips = 0;
          for (let i = 0; i < ships.length; i++) {
            if (ships[i].team === 'enemy' && ships[i].alive && !ships[i].isOrbitalBase) {
              aliveEnemyShips++;
            }
          }
          let resolved = false;
          let won = false;
          if (s.side === 'defense') {
            if (!player.alive || !bastionAlive) {
              resolved = true;
              won = false;
            } else if (s.timeRemaining <= 0 || aliveEnemyShips === 0) {
              resolved = true;
              won = true;
            }
          } else {
            if (!bastionAlive && player.alive) {
              resolved = true;
              won = true;
            } else if (!player.alive || s.timeRemaining <= 0) {
              resolved = true;
              won = false;
            }
          }
          if (resolved) {
            this.endDelayTimer += dt;
            if (this.endDelayTimer >= matchEndDelaySec) {
              this._finishMatch(won, this._buildSiegeOutcome(won), false);
            }
          }
        } else if (this.world.survival && this.world.survival.active) {
          const sv = this.world.survival;
          const gauntletWon = Boolean(sv.mode === 'gauntlet' && sv.phase === 'complete' && player.alive);
          const resolved = !player.alive || gauntletWon;
          if (resolved) {
            this.endDelayTimer += dt;
            if (this.endDelayTimer >= matchEndDelaySec) {
              const won = gauntletWon || (sv.mode === 'endless' && sv.wavesCleared >= 5);
              this._finishMatch(won, this._buildSurvivalOutcome(gauntletWon), false);
            }
          }
        } else if (this.world.capture && this.world.capture.active) {
          let aliveEnemyEscorts = 0;
          for (let i = 0; i < ships.length; i++) {
            if (ships[i].team === 'enemy' && ships[i].alive && !ships[i].isCaptureTarget) {
              aliveEnemyEscorts++;
            }
          }
          const captured = this.world.capture.state === 'captured';
          if (!player.alive || (captured && aliveEnemyEscorts === 0)) {
            this.endDelayTimer += dt;
            if (this.endDelayTimer >= matchEndDelaySec) {
              const won = Boolean(player.alive && captured);
              this._finishMatch(
                won,
                {
                  eyebrow: won ? 'INTACT CAPTURE COMPLETE' : 'ASSAULT REPELLED',
                  heading: won ? 'STATION CAPTURED' : 'DEFEAT',
                  subtitle: won
                    ? `${this.world.capture.name} boarded and secured intact for The Bellar Treaty.`
                    : 'Your flagship was lost before securing the orbital station.'
                },
                false
              );
            }
          }
        } else {
          let aliveEnemies = 0;
          for (let i = 0; i < ships.length; i++) {
            if (ships[i].team === 'enemy' && ships[i].alive) aliveEnemies++;
          }
          if (aliveEnemies === 0 || !player.alive) {
            this.endDelayTimer += dt;
            if (this.endDelayTimer >= matchEndDelaySec) {
              this._finishMatch(aliveEnemies === 0, null, false);
            }
          }
        }
      }
    }

    _applyPlayerInputs(player) {
      if (!player.alive) return;

      let thrust = 0;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) thrust += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) thrust -= 1;

      let turn = 0;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) turn -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) turn += 1;

      player.controls.thrust = thrust;
      player.controls.turn = turn;
      player.controls.boost = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
      player.controls.shield =
        player.def && player.def.hasShield === false ? false : player.shieldMode !== 'off';
      if (player.usesSecondaryCapacitor) {
        player.controls.firePrimary = this.mouseLeftDown || this.pendingPrimaryShot;
        player.controls.fireSecondary =
          this.keys.has('KeyF') || this.mouseRightDown || this.pendingSecondaryShot;
        player.controls.fireSecondaryBank =
          this.mouseMiddleDown || this.keys.has('Space') || this.pendingSecondaryBankShot;
        player.controls.secondaryAimWorldX = null;
        player.controls.secondaryAimWorldY = null;
      } else {
        player.controls.firePrimary =
          this.keys.has('Space') || this.mouseLeftDown || this.pendingPrimaryShot;
        player.controls.fireSecondary =
          this.keys.has('KeyF') || this.mouseRightDown || this.pendingSecondaryShot;
        player.controls.fireSecondaryBank = false;
      }
      player.controls.markedTarget = this.world.lockedTarget || null;

      if (this.mouseScreenX !== null && this.mouseScreenY !== null) {
        const worldPt = this.camera.screenToWorld(this.mouseScreenX, this.mouseScreenY);
        player.controls.aimWorldX = worldPt.x;
        player.controls.aimWorldY = worldPt.y;
      }

      if (this.touchControls && this.touchControls.enabled) {
        this.touchControls.applyToPlayer(player);
      }

      this.pendingPrimaryShot = false;
      this.pendingSecondaryShot = false;
      this.pendingSecondaryBankShot = false;
    }

    triggerPlayerRepair() {
      const p = this.world && this.world.player;
      if (!p || !p.alive) return false;
      return p.triggerRepair(this.effects, this.audio, this.camera);
    }

    _handleResize() {
      if (this.renderer) {
        this.renderer.maxDpr = this.mobileMode ? 1.6 : 2;
        this.renderer.mobilePerfMode = Boolean(this.mobileMode);
        this.renderer.resize();
      }
      if (this.effects) {
        this.effects.maxParticles = this.mobileMode ? 240 : 760;
      }
      this.camera.setViewport(this.renderer.width, this.renderer.height);
      if (typeof this.camera.setViewportZoomScale === 'function') {
        if (this.mobileMode) {
          const wScale = this.renderer.width / 1180;
          const hScale = this.renderer.height / 640;
          const mobileScale = HB.Math.clamp(Math.min(wScale, hScale) * 0.68, 0.34, 0.72);
          this.camera.setViewportZoomScale(mobileScale);
        } else {
          this.camera.setViewportZoomScale(1.0);
        }
      }
    }

    _watchDprChanges() {
      if (typeof window.matchMedia !== 'function') return;
      const dpr = window.devicePixelRatio || 1;
      try {
        const mq = window.matchMedia(`(resolution: ${dpr}dppx)`);
        const onChange = () => {
          this._handleResize();
          this._watchDprChanges();
        };
        if (typeof mq.addEventListener === 'function') {
          mq.addEventListener('change', onChange, { once: true });
        } else if (typeof mq.addListener === 'function') {
          mq.addListener(onChange);
        }
      } catch (_) {
        // Ignore in headless/legacy environments
      }
    }

    _bindEvents() {
      window.addEventListener('resize', () => this._handleResize());
      this._watchDprChanges();

      if (typeof window.ResizeObserver === 'function' && this.canvas) {
        try {
          const ro = new window.ResizeObserver(() => {
            this._handleResize();
          });
          ro.observe(this.canvas);
        } catch (_) {
          // Fallback to window resize listener
        }
      }

      window.addEventListener('keydown', (e) => {
        if (
          e.target &&
          (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable)
        ) {
          return;
        }
        this.audio.unlock();

        const inTacticalView = this.state === 'PLAYING' || this.state === 'TACTICAL_PAUSE';

        if (
          e.code === 'Space' ||
          e.code === 'ArrowUp' ||
          e.code === 'ArrowDown' ||
          e.code === 'ArrowLeft' ||
          e.code === 'ArrowRight' ||
          (e.code === 'Tab' && inTacticalView)
        ) {
          e.preventDefault();
        }

        if (e.code === 'KeyM') {
          this.toggleAudioMute();
          return;
        }
        if (e.code === 'KeyN') {
          this.toggleMusicMute();
          return;
        }

        if (this.state === 'BRIEFING') {
          if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) {
            this.engagePendingSortie();
          } else if (e.code === 'Escape' && !e.repeat) {
            this.cancelSortieBriefing();
          }
          return;
        }

        if (this.state === 'TITLE' && !this.campaignActive && e.code === 'Enter') {
          this.startNewMatch();
          return;
        }

        if ((this.state === 'VICTORY' || this.state === 'DEFEAT') && e.code === 'Enter' && !e.repeat) {
          if (this.campaignActive && this.campaign && this.campaign.state && this.campaign.state.pendingModChoices) {
            return;
          }
          if (this.campaignActive) {
            this.openLoadoutScreen();
          } else {
            this.restartCurrentMatch();
          }
          return;
        }

        // [P] = Transparent Tactical Pause (inspect battlefield without modal!)
        if (e.code === 'KeyP') {
          if (inTacticalView && !e.repeat) {
            this.toggleTacticalPause();
          }
          return;
        }

        // [Esc] = Full Pause Menu Modal (from PLAYING or TACTICAL_PAUSE; Esc again resumes)
        if (e.code === 'Escape') {
          if ((inTacticalView || this.state === 'PAUSED') && !e.repeat) {
            this.togglePause();
          }
          return;
        }

        // Tactical commands that work during BOTH active combat (PLAYING) and TACTICAL_PAUSE
        if (inTacticalView) {
          if (e.code === 'Tab' && !e.repeat) {
            this.cycleLockedTarget(e.shiftKey);
            return;
          }

          // [X] Lock hostile nearest cursor (keeps [E] completely free for future Capital Superweapons!)
          if (e.code === 'KeyX' && !e.repeat) {
            this.lockHostileNearestCursor();
            return;
          }

          if (e.code === 'KeyQ' && !e.repeat) {
            const p = this.world.player;
            if (p && p.alive && p.def && p.def.hasShield !== false) {
              p.cycleShieldMode(this.effects, this.audio, this.camera);
              this.playerShieldToggled = p.shieldMode !== 'off';
            } else {
              this.playerShieldToggled = false;
            }
            return;
          }

          if (e.code === 'KeyV' && !e.repeat) {
            this.toggleTacticalArcs();
            return;
          }

          if (e.code === 'KeyH' && !e.repeat) {
            this.toggleControlsBar();
            return;
          }

          const fleetOrderKey = FLEET_ORDER_KEYS[e.code];
          if (fleetOrderKey && !e.repeat) {
            this.setFleetOrder(fleetOrderKey);
            return;
          }

          if (e.code === 'Digit0') {
            this.camera.resetZoom();
            return;
          }
        }

        if (this.state !== 'PLAYING') return;

        this.keys.add(e.code);

      });

      window.addEventListener('keyup', (e) => {
        this.keys.delete(e.code);
      });

      window.addEventListener('blur', () => {
        this.keys.clear();
        this.mouseLeftDown = false;
        this.mouseRightDown = false;
        this.mouseMiddleDown = false;
        if (this.touchControls) this.touchControls.reset();
      });

      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', () => {
          const isHidden = Boolean(document.hidden);
          if (this.audio && typeof this.audio.handleVisibilityChange === 'function') {
            this.audio.handleVisibilityChange(isHidden);
          }
          if (isHidden) {
            this.keys.clear();
            this.mouseLeftDown = false;
            this.mouseRightDown = false;
            this.mouseMiddleDown = false;
            if (this.touchControls) this.touchControls.reset();
            if (this.mobileMode && this.state === 'PLAYING') {
              this.togglePause();
            }
          }
        });
      }

      if (this.btnToggleAudio && this.audio) {
        const m = Boolean(this.audio.muted);
        this.btnToggleAudio.textContent = m ? 'SFX OFF' : 'SFX';
        this.btnToggleAudio.classList.toggle('muted', m);
      }
      if (this.btnPauseAudio && this.audio) {
        const m = Boolean(this.audio.muted);
        this.btnPauseAudio.textContent = m ? 'SFX: OFF [M]' : 'SFX: ON [M]';
        this.btnPauseAudio.classList.toggle('muted', m);
      }
      if (this.btnToggleMusic && this.audio) {
        const mm = Boolean(this.audio.musicMuted);
        this.btnToggleMusic.textContent = mm ? 'BGM OFF' : 'BGM';
        this.btnToggleMusic.classList.toggle('muted', mm);
      }
      if (this.btnPauseMusic && this.audio) {
        const mm = Boolean(this.audio.musicMuted);
        this.btnPauseMusic.textContent = mm ? 'BGM: OFF [N]' : 'BGM: ON [N]';
        this.btnPauseMusic.classList.toggle('muted', mm);
      }

      this.canvas.addEventListener(
        'wheel',
        (e) => {
          e.preventDefault();
          if (this.mobileMode) return;
          this.camera.adjustZoom(e.deltaY);
        },
        { passive: false }
      );

      // Track mouse coordinates in canvas space for Starsector turret tracking & cursor target lock
      this.canvas.addEventListener('mousemove', (e) => {
        const rect = this.canvas.getBoundingClientRect();
        this.mouseScreenX = e.clientX - rect.left;
        this.mouseScreenY = e.clientY - rect.top;
      });

      this.canvas.addEventListener('mousedown', (e) => {
        this.audio.unlock();
        this.canvas.focus();
        const rect = this.canvas.getBoundingClientRect();
        this.mouseScreenX = e.clientX - rect.left;
        this.mouseScreenY = e.clientY - rect.top;

        // In Transparent Tactical Pause: Left-Click locks clicked hostile WITHOUT firing weapons!
        if (this.state === 'TACTICAL_PAUSE') {
          const worldPt = this.camera.screenToWorld(this.mouseScreenX, this.mouseScreenY);
          if (e.button === 0) {
            const pickRadius = 34 / Math.max(this.camera.zoom, 0.05);
            this.lockHostileNearestPoint(worldPt.x, worldPt.y, pickRadius);
          } else if (e.button === 1) {
            e.preventDefault();
            this.lockHostileNearestPoint(worldPt.x, worldPt.y);
          }
          return;
        }

        if (this.state !== 'PLAYING' || this.mobileMode) return;
        if (e.button === 0) {
          this.mouseLeftDown = true;
          this.pendingPrimaryShot = true;
        } else if (e.button === 2) {
          e.preventDefault();
          this.mouseRightDown = true;
          this.pendingSecondaryShot = true;
        } else if (e.button === 1) {
          e.preventDefault();
          if (this.world.player && this.world.player.usesSecondaryCapacitor) {
            this.mouseMiddleDown = true;
            this.pendingSecondaryBankShot = true;
          } else {
            this.lockHostileNearestCursor();
          }
        }
      });

      window.addEventListener('mouseup', (e) => {
        if (e.button === 0) {
          this.mouseLeftDown = false;
        } else if (e.button === 2) {
          this.mouseRightDown = false;
        } else if (e.button === 1) {
          this.mouseMiddleDown = false;
        }
      });

      window.addEventListener('contextmenu', (e) => {
        if (this.state === 'PLAYING' || this.state === 'TACTICAL_PAUSE' || e.target === this.canvas) {
          e.preventDefault();
        }
      });

      this.canvas.addEventListener('auxclick', (e) => {
        if (e.button === 1) {
          e.preventDefault();
        }
      });

      // UI overlay buttons
      const btnStart = document.getElementById('btn-start-match');
      const btnResume = document.getElementById('btn-resume-match');
      const btnPauseRestart = document.getElementById('btn-pause-restart');
      const btnPauseLoadout = document.getElementById('btn-pause-loadout');
      const btnRestart = document.getElementById('btn-restart-match');
      const btnChangeLoadout = document.getElementById('btn-change-loadout');

      if (btnStart) btnStart.addEventListener('click', () => this.startNewMatch());
      if (btnResume) btnResume.addEventListener('click', () => this.togglePause());
      if (btnPauseRestart) btnPauseRestart.addEventListener('click', () => this.restartCurrentMatch());
      if (btnPauseLoadout) btnPauseLoadout.addEventListener('click', () => this.openLoadoutScreen());
      if (btnRestart) btnRestart.addEventListener('click', () => this.restartCurrentMatch());
      if (btnChangeLoadout) btnChangeLoadout.addEventListener('click', () => this.openLoadoutScreen());
      if (this.btnToggleAudio) {
        this.btnToggleAudio.addEventListener('click', (e) => {
          e.stopPropagation();
          this.toggleAudioMute();
        });
      }
      if (this.btnToggleMusic) {
        this.btnToggleMusic.addEventListener('click', (e) => {
          e.stopPropagation();
          this.toggleMusicMute();
        });
      }
      if (this.btnPauseAudio) {
        this.btnPauseAudio.addEventListener('click', (e) => {
          e.stopPropagation();
          this.toggleAudioMute();
        });
      }
      if (this.btnPauseMusic) {
        this.btnPauseMusic.addEventListener('click', (e) => {
          e.stopPropagation();
          this.toggleMusicMute();
        });
      }
    }
  }

  HB.MATCHUP_MODES = MATCHUP_MODES;
  HB.Game = Game;
})(window);
