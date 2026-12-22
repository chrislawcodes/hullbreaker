(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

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

  function normalizeShipClassId(shipClass) {
    if (
      shipClass === 'fighter_mk1' ||
      shipClass === 'bomber_mk1' ||
      shipClass === 'frigate_mk1' ||
      shipClass === 'destroyer_mk1' ||
      shipClass === 'cruiser_mk1'
    ) {
      return shipClass;
    }
    return 'corvette_mk1';
  }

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
      out[normalizeShipClassId(fallbackClass || 'corvette_mk1')] = 1;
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

  const MATCHUP_MODES = {
    fighter_1v1: {
      id: 'fighter_1v1',
      label: 'FIGHTER DUEL',
      playerHull: 'fighter_mk1',
      playerShipClass: 'fighter_mk1',
      allyFleet: { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
      enemyFleet: { fighter_mk1: 1, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
      defaultZoom: 1.0,
      launchText: 'LAUNCH 1v1 FIGHTER DUEL'
    },
    corvette_1v1: {
      id: 'corvette_1v1',
      label: 'CORVETTE CLASH',
      playerHull: 'corvette_mk1',
      playerShipClass: 'corvette_mk1',
      allyFleet: { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
      enemyFleet: { fighter_mk1: 0, corvette_mk1: 1, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
      defaultZoom: 0.72,
      launchText: 'LAUNCH 1v1 CORVETTE CLASH'
    },
    corvette_1v3: {
      id: 'corvette_1v3',
      label: 'SQUADRON 1v3',
      playerHull: 'corvette_mk1',
      playerShipClass: 'corvette_mk1',
      allyFleet: { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
      enemyFleet: { fighter_mk1: 3, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
      defaultZoom: 0.72,
      launchText: 'LAUNCH 1v3 CORVETTE vs 3 FIGHTERS'
    },
    fighters_3v1: {
      id: 'fighters_3v1',
      label: '3v1 RAID',
      playerHull: 'fighter_mk1',
      playerShipClass: 'fighter_mk1',
      allyFleet: { fighter_mk1: 2, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
      enemyFleet: { fighter_mk1: 0, corvette_mk1: 1, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
      defaultZoom: 1.0,
      launchText: 'LAUNCH 3v1 FLEET BATTLE'
    },
    frigate_1v1: {
      id: 'frigate_1v1',
      label: 'FRIGATE BATTLE',
      playerHull: 'frigate_mk1',
      playerShipClass: 'frigate_mk1',
      allyFleet: { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
      enemyFleet: { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 1, destroyer_mk1: 0, cruiser_mk1: 0 },
      defaultZoom: 0.48,
      launchText: 'LAUNCH 1v1 FRIGATE BATTLE'
    },
    frigate_1v2_corvettes: {
      id: 'frigate_1v2_corvettes',
      label: 'FRIGATE vs 2 CORVETTES',
      playerHull: 'frigate_mk1',
      playerShipClass: 'frigate_mk1',
      allyFleet: { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
      enemyFleet: { fighter_mk1: 0, corvette_mk1: 2, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
      defaultZoom: 0.48,
      launchText: 'LAUNCH 1v2 FRIGATE vs 2 CORVETTES'
    },
    destroyer_1v1: {
      id: 'destroyer_1v1',
      label: 'DESTROYER HUNT',
      playerHull: 'destroyer_mk1',
      playerShipClass: 'destroyer_mk1',
      allyFleet: { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
      enemyFleet: { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 1, cruiser_mk1: 0 },
      defaultZoom: 0.44,
      launchText: 'LAUNCH 1v1 DESTROYER HUNT'
    },
    destroyer_vs_2_frigates: {
      id: 'destroyer_vs_2_frigates',
      label: 'DESTROYER vs 2 FRIGATES',
      playerHull: 'destroyer_mk1',
      playerShipClass: 'destroyer_mk1',
      allyFleet: { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
      enemyFleet: { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 2, destroyer_mk1: 0, cruiser_mk1: 0 },
      defaultZoom: 0.44,
      launchText: 'LAUNCH DESTROYER vs 2 FRIGATES'
    },
    cruiser_1v1: {
      id: 'cruiser_1v1',
      label: 'CRUISER DUEL',
      playerHull: 'cruiser_mk1',
      playerShipClass: 'cruiser_mk1',
      allyFleet: { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
      enemyFleet: { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 1 },
      defaultZoom: 0.36,
      launchText: 'LAUNCH 1v1 CRUISER BATTLE'
    },
    cruiser_vs_3_frigates: {
      id: 'cruiser_vs_3_frigates',
      label: 'CRUISER vs 3 FRIGATES',
      playerHull: 'cruiser_mk1',
      playerShipClass: 'cruiser_mk1',
      allyFleet: { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
      enemyFleet: { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 3, destroyer_mk1: 0, cruiser_mk1: 0 },
      defaultZoom: 0.36,
      launchText: 'LAUNCH CRUISER vs 3 FRIGATES'
    }
  };

  const ENEMY_BUILD_PRESETS = {
    dogfighter: {
      weapons: ['ballistic_stream', 'dumbfire_rocket'],
      subsystems: { reactor: 'balanced', engine: 'balanced', armor: 'standard' }
    },
    swarm_striker: {
      weapons: ['ballistic_stream', 'swarm_missile'],
      subsystems: { reactor: 'high_capacity', engine: 'high_speed', armor: 'standard' }
    },
    close_brawler: {
      weapons: ['shrapnel_cone', 'dumbfire_rocket'],
      subsystems: { reactor: 'fast_recharge', engine: 'agile', armor: 'heavy' }
    },
    shield_hunter: {
      weapons: ['shrapnel_cone', 'swarm_missile'],
      subsystems: { reactor: 'fast_recharge', engine: 'high_speed', armor: 'standard' }
    },
    // Back-compat aliases for legacy preset keys
    ion_disruptor: {
      weapons: ['ballistic_stream', 'dumbfire_rocket'],
      subsystems: { reactor: 'fast_recharge', engine: 'agile', armor: 'standard' }
    },
    skirmisher: {
      weapons: ['ballistic_stream', 'dumbfire_rocket'],
      subsystems: { reactor: 'balanced', engine: 'balanced', armor: 'standard' }
    },
    zoner: {
      weapons: ['shrapnel_cone', 'dumbfire_rocket'],
      subsystems: { reactor: 'high_capacity', engine: 'high_speed', armor: 'light' }
    },
    sweeper: {
      weapons: ['ballistic_stream', 'swarm_missile'],
      subsystems: { reactor: 'fast_recharge', engine: 'balanced', armor: 'standard' }
    },
    flanker: {
      weapons: ['shrapnel_cone', 'swarm_missile'],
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
      this.camera = new HB.Camera2D({
        zoom: 1.0,
        defaultZoom: 1.0,
        minZoom: 0.025,
        maxZoom: 2.0
      });
      this.hud = new HB.HUDController();
      this.effects = new HB.EffectsManager();
      this.audio = new HB.AudioEngine();
      this.btnToggleAudio = document.getElementById('btn-toggle-audio');
      this.btnToggleMusic = document.getElementById('btn-toggle-music');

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

      // Aravel System 4-Faction State (Phase 1: Bellar Treaty lead, Meridian Concord, The Freehold, Aravel Union AI)
      this.playerFaction = 'treaty'; // 'treaty' | 'concord' | 'freehold'
      this.enemyFaction = 'concord'; // 'treaty' | 'concord' | 'freehold'
      this.unionPresence = 'none'; // 'none' | 'neutral' | 'hostile'
      this.unlockAllWeapons = false;

      // Phase 2 + Phase 3: Aravel System Campaign & Behind-the-Scenes 5-Resource Economy
      this.campaign = HB.CampaignManager ? new HB.CampaignManager() : null;
      this.campaignActive = false;
      this.activeCampaignSortie = null;
      this._skirmishBackup = null;

      // Mixed-Fleet Dogfight / Skirmish Force Builder State (Default: 1v1 Fighter Duel for smooth onboarding)
      this.playerShipClass = 'fighter_mk1'; // 'fighter_mk1' | 'bomber_mk1' | 'corvette_mk1' | 'frigate_mk1' | 'destroyer_mk1' | 'cruiser_mk1'
      this.allyFleet = { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 };
      this.enemyFleet = { fighter_mk1: 1, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 };
      this.selectedPrimary = 'ballistic_stream';
      this.selectedSecondary = 'dumbfire_rocket';
      this.selectedSubsystems = HB.Data.normalizeSubsystems
        ? HB.Data.normalizeSubsystems(null, this.playerFaction)
        : { shield: 'standard', engine: 'balanced', armor: 'standard', targeting: 'standard' };
      this.enemyPreset = 'random';
      this.enemyCorvettePreset = 'random';
      this.enemyFrigatePreset = 'random';
      this.enemyDestroyerPreset = 'random';
      this.enemyCruiserPreset = 'random';

      // Warship & Strike Bomber Blueprint Refit State (Bomber 3, Corvette 6, Frigate 9, Destroyer 9, Cruiser 12 turrets)
      this.bomberPreset = 'torpedo_striker';
      this.bomberMounts = HB.Data.cloneBomberPresetMounts
        ? HB.Data.cloneBomberPresetMounts('torpedo_striker')
        : {};
      this.corvettePreset = 'escort_flak';
      this.corvetteMounts = HB.Data.cloneCorvettePresetMounts
        ? HB.Data.cloneCorvettePresetMounts('escort_flak')
        : {};
      this.frigatePreset = 'broadside_brawler';
      this.frigateMounts = HB.Data.cloneFrigatePresetMounts
        ? HB.Data.cloneFrigatePresetMounts('broadside_brawler')
        : {};
      this.destroyerPreset = 'ghost_sub';
      this.destroyerMounts = HB.Data.cloneDestroyerPresetMounts
        ? HB.Data.cloneDestroyerPresetMounts('ghost_sub')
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
        gravitySources: []
      };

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
            const valid = fid === 'treaty' || fid === 'concord' || fid === 'freehold' ? fid : 'concord';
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
          onPickEnemyAiDifficulty: (diff) => {
            this.audio.unlock();
            this.enemyAiDifficulty = diff === 'rookie' || diff === 'ace' ? diff : 'veteran';
            this.aiDifficulty = this.enemyAiDifficulty;
            this.world.enemyAiDifficulty = this.enemyAiDifficulty;
            this.world.aiDifficulty = this.enemyAiDifficulty;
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
          onToggleAutoLive: () => {
            this.toggleAutoTurrets();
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

      this._bindEvents();
      this._handleResize();
      this._initMatchEntities();
      this.hud.setControlsBarVisible(this.showControlsBar);
      this.hud.setScreenState('LANDING', this.matchStats);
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
      const map = { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 0 };
      map[norm] = cnt;
      this.enemyFleet = normalizeFleetMap(map, ENEMY_FLEET_MAX, true, norm);
    }

    get enemyCount() {
      return sumFleetMap(this.enemyFleet);
    }

    set enemyCount(n) {
      const cls = getPrimaryEnemyClass(this.enemyFleet);
      const map = { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 0 };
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
          { fighter_mk1: forceCfg.allyWingmenCount, corvette_mk1: 0, frigate_mk1: 0 },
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
        const map = { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 0 };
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
      if (ENEMY_BUILD_PRESETS[this.enemyPreset]) {
        const preset = ENEMY_BUILD_PRESETS[this.enemyPreset];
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
        ['ballistic_stream', 'dumbfire_rocket'],
        ['ballistic_stream', 'swarm_missile'],
        ['shrapnel_cone', 'dumbfire_rocket'],
        ['shrapnel_cone', 'swarm_missile']
      ];
      const idx =
        variantIndex !== undefined
          ? (Math.floor(Math.random() * combos.length) + variantIndex * 3) % combos.length
          : Math.floor(Math.random() * combos.length);
      return {
        weapons: combos[idx].slice(),
        subsystems: HB.Data.getRandomSubsystems
          ? HB.Data.getRandomSubsystems()
          : { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'standard' }
      };
    }

    _resolveEnemyCorvetteBuild(variantIndex) {
      const presets = HB.Data.CORVETTE_PRESETS || {};
      if (this.enemyCorvettePreset === 'mirror' && this.playerShipClass === 'corvette_mk1') {
        const copy = {};
        const keys = Object.keys(this.corvetteMounts);
        for (let i = 0; i < keys.length; i++) {
          copy[keys[i]] = Object.assign({}, this.corvetteMounts[keys[i]]);
        }
        return {
          mountConfigs: copy,
          subsystems: Object.assign({}, this.selectedSubsystems)
        };
      }
      if (presets[this.enemyCorvettePreset]) {
        const p = presets[this.enemyCorvettePreset];
        return {
          mountConfigs: HB.Data.cloneCorvettePresetMounts(p.id),
          subsystems: Object.assign({}, p.subsystems)
        };
      }
      const ids = Object.keys(presets);
      const chosenIdx =
        ids.length > 0
          ? variantIndex !== undefined
            ? (Math.floor(Math.random() * ids.length) + variantIndex * 2) % ids.length
            : Math.floor(Math.random() * ids.length)
          : 0;
      const chosenId = ids.length > 0 ? ids[chosenIdx] : 'escort_flak';
      const chosen = presets[chosenId];
      return {
        mountConfigs: HB.Data.cloneCorvettePresetMounts(chosenId),
        subsystems: chosen ? Object.assign({}, chosen.subsystems) : HB.Data.normalizeSubsystems()
      };
    }

    _resolveEnemyFrigateBuild(variantIndex) {
      const presets = HB.Data.FRIGATE_PRESETS || {};
      if (this.enemyFrigatePreset === 'mirror' && this.playerShipClass === 'frigate_mk1') {
        const copy = {};
        const keys = Object.keys(this.frigateMounts);
        for (let i = 0; i < keys.length; i++) {
          copy[keys[i]] = Object.assign({}, this.frigateMounts[keys[i]]);
        }
        return {
          mountConfigs: copy,
          subsystems: Object.assign({}, this.selectedSubsystems)
        };
      }
      if (presets[this.enemyFrigatePreset]) {
        const p = presets[this.enemyFrigatePreset];
        return {
          mountConfigs: HB.Data.cloneFrigatePresetMounts(p.id),
          subsystems: Object.assign({}, p.subsystems)
        };
      }
      const ids = Object.keys(presets);
      const chosenIdx =
        ids.length > 0
          ? variantIndex !== undefined
            ? (Math.floor(Math.random() * ids.length) + variantIndex) % ids.length
            : Math.floor(Math.random() * ids.length)
          : 0;
      const chosenId = ids.length > 0 ? ids[chosenIdx] : 'broadside_brawler';
      const chosen = presets[chosenId];
      return {
        mountConfigs: HB.Data.cloneFrigatePresetMounts(chosenId),
        subsystems: chosen ? Object.assign({}, chosen.subsystems) : HB.Data.normalizeSubsystems()
      };
    }

    _resolveEnemyDestroyerBuild(variantIndex) {
      const presets = HB.Data.DESTROYER_PRESETS || {};
      if (this.enemyDestroyerPreset === 'mirror' && this.playerShipClass === 'destroyer_mk1') {
        const copy = {};
        const keys = Object.keys(this.destroyerMounts);
        for (let i = 0; i < keys.length; i++) {
          copy[keys[i]] = Object.assign({}, this.destroyerMounts[keys[i]]);
        }
        return {
          mountConfigs: copy,
          subsystems: Object.assign({}, this.selectedSubsystems)
        };
      }
      if (presets[this.enemyDestroyerPreset]) {
        const p = presets[this.enemyDestroyerPreset];
        return {
          mountConfigs: HB.Data.cloneDestroyerPresetMounts(p.id),
          subsystems: Object.assign({}, p.subsystems)
        };
      }
      const ids = Object.keys(presets);
      const chosenIdx =
        ids.length > 0
          ? variantIndex !== undefined
            ? (Math.floor(Math.random() * ids.length) + variantIndex) % ids.length
            : Math.floor(Math.random() * ids.length)
          : 0;
      const chosenId = ids.length > 0 ? ids[chosenIdx] : 'ghost_sub';
      const chosen = presets[chosenId];
      return {
        mountConfigs: HB.Data.cloneDestroyerPresetMounts(chosenId),
        subsystems: chosen ? Object.assign({}, chosen.subsystems) : HB.Data.normalizeSubsystems()
      };
    }

    _resolveEnemyCruiserBuild(variantIndex) {
      const presets = HB.Data.CRUISER_PRESETS || {};
      if (this.enemyCruiserPreset === 'mirror' && this.playerShipClass === 'cruiser_mk1') {
        const copy = {};
        const keys = Object.keys(this.cruiserMounts);
        for (let i = 0; i < keys.length; i++) {
          copy[keys[i]] = Object.assign({}, this.cruiserMounts[keys[i]]);
        }
        return {
          mountConfigs: copy,
          subsystems: Object.assign({}, this.selectedSubsystems)
        };
      }
      if (presets[this.enemyCruiserPreset]) {
        const p = presets[this.enemyCruiserPreset];
        return {
          mountConfigs: HB.Data.cloneCruiserPresetMounts(p.id),
          subsystems: Object.assign({}, p.subsystems)
        };
      }
      const ids = Object.keys(presets);
      const chosenIdx =
        ids.length > 0
          ? variantIndex !== undefined
            ? (Math.floor(Math.random() * ids.length) + variantIndex) % ids.length
            : Math.floor(Math.random() * ids.length)
          : 0;
      const chosenId = ids.length > 0 ? ids[chosenIdx] : 'line_breaker';
      const chosen = presets[chosenId];
      return {
        mountConfigs: HB.Data.cloneCruiserPresetMounts(chosenId),
        subsystems: chosen ? Object.assign({}, chosen.subsystems) : HB.Data.normalizeSubsystems()
      };
    }

    /** Switch player faction and cleanly snap subsystems & non-sandbox weapons to that faction's tech */
    _applyPlayerFactionSelection(fid) {
      const valid = fid === 'treaty' || fid === 'concord' || fid === 'freehold' ? fid : 'treaty';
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
      if (hullId === 'cruiser_mk1') {
        return new HB.Ship({
          id: 'player_cruiser',
          name: shipName,
          team: 'player',
          factionId: this.playerFaction,
          diplomacy: this.world.diplomacy,
          isPlayer: true,
          shipDefId: 'cruiser_mk1',
          mountConfigs: this.cruiserMounts,
          autoSafetyFloor: this.autoSafetyFloor,
          subsystems: Object.assign({}, this.selectedSubsystems),
          x,
          y,
          angle,
          colors
        });
      }
      if (hullId === 'destroyer_mk1') {
        return new HB.Ship({
          id: 'player_destroyer',
          name: shipName,
          team: 'player',
          factionId: this.playerFaction,
          diplomacy: this.world.diplomacy,
          isPlayer: true,
          shipDefId: 'destroyer_mk1',
          mountConfigs: this.destroyerMounts,
          autoSafetyFloor: this.autoSafetyFloor,
          subsystems: Object.assign({}, this.selectedSubsystems),
          x,
          y,
          angle,
          colors
        });
      }
      if (hullId === 'frigate_mk1') {
        return new HB.Ship({
          id: 'player_frigate',
          name: shipName,
          team: 'player',
          factionId: this.playerFaction,
          diplomacy: this.world.diplomacy,
          isPlayer: true,
          shipDefId: 'frigate_mk1',
          mountConfigs: this.frigateMounts,
          autoSafetyFloor: this.autoSafetyFloor,
          subsystems: Object.assign({}, this.selectedSubsystems),
          x,
          y,
          angle,
          colors
        });
      }
      if (hullId === 'corvette_mk1') {
        return new HB.Ship({
          id: 'player_corvette',
          name: shipName,
          team: 'player',
          factionId: this.playerFaction,
          diplomacy: this.world.diplomacy,
          isPlayer: true,
          shipDefId: 'corvette_mk1',
          mountConfigs: this.corvetteMounts,
          autoSafetyFloor: this.autoSafetyFloor,
          subsystems: Object.assign({}, this.selectedSubsystems),
          x,
          y,
          angle,
          colors
        });
      }
      if (hullId === 'bomber_mk1') {
        return new HB.Ship({
          id: 'player_bomber',
          name: shipName,
          team: 'player',
          factionId: this.playerFaction,
          diplomacy: this.world.diplomacy,
          isPlayer: true,
          shipDefId: 'bomber_mk1',
          mountConfigs: this.bomberMounts,
          autoSafetyFloor: this.autoSafetyFloor,
          subsystems: Object.assign({}, this.selectedSubsystems),
          x,
          y,
          angle,
          colors
        });
      }
      return new HB.Ship({
        id: 'player_fighter',
        name: shipName,
        team: 'player',
        factionId: this.playerFaction,
        diplomacy: this.world.diplomacy,
        isPlayer: true,
        shipDefId: 'fighter_mk1',
        weaponLoadout: [this.selectedPrimary, this.selectedSecondary],
        subsystems: Object.assign({}, this.selectedSubsystems),
        x,
        y,
        angle,
        colors
      });
    }

    _buildConvoyWaypoints(durationPreset) {
      const isFull = durationPreset === '10m';
      const totalLen = isFull ? 29000 : 9200;
      const segments = isFull ? 14 : 6;
      const stepX = totalLen / segments;
      const wps = [{ x: 0, y: 0 }];
      for (let i = 1; i <= segments; i++) {
        const frac = i / segments;
        const curveY =
          i === segments
            ? 0
            : Math.round(Math.sin(frac * Math.PI * (isFull ? 3.5 : 2.0)) * 540);
        wps.push({ x: Math.round(i * stepX), y: curveY });
      }
      // Compute exact polyline length
      let routeLength = 0;
      for (let i = 0; i < wps.length - 1; i++) {
        routeLength += HB.Math.dist(wps[i].x, wps[i].y, wps[i + 1].x, wps[i + 1].y);
      }
      return { waypoints: wps, routeLength };
    }

    /**
     * Build a dramatic curved Orbital Slingshot Convoy arc around the Dreadnought-scale Planet:
     * - Starts at (0, 0) in Low Orbit (~2,600m altitude) and curves clockwise along the
     *   sunlit northern & eastern planetary limb toward an Orbital Starbase!
     * - Uses scale-independent arc length (~9.5km 3m / ~25km 10m) so mission pacing stays crisp.
     */
    _buildOrbitalConvoyWaypoints(planet, durationPreset) {
      const isFull = durationPreset === '10m';
      const startOrbitR = planet.lowOrbitRadius || planet.radius + 2600;
      const startAngle = -Math.PI * 0.5; // (0, 0) when planet is at (0, startOrbitR)
      const targetArcLen = isFull ? 25000 : 9500;
      const totalArcAngle = HB.Math.clamp(targetArcLen / Math.max(startOrbitR, 1), 0.12, 5.65);
      const segments = isFull ? 24 : 12;
      const wps = [];

      for (let i = 0; i <= segments; i++) {
        const frac = i / segments;
        const ang = startAngle + frac * totalArcAngle;
        // Gentle outward orbital climb along route so Starbase stays cleanly framed in Low Orbit
        const orbitR = startOrbitR + (isFull ? frac * 420 : Math.sin(frac * Math.PI) * 160);
        wps.push({
          x: Math.round(planet.x + Math.cos(ang) * orbitR),
          y: Math.round(planet.y + Math.sin(ang) * orbitR)
        });
      }

      let routeLength = 0;
      for (let i = 0; i < wps.length - 1; i++) {
        routeLength += HB.Math.dist(wps[i].x, wps[i].y, wps[i + 1].x, wps[i + 1].y);
      }
      return { waypoints: wps, routeLength };
    }

    /** Compute normalized [0..1] polyline arc-length progress of point (x,y) along convoy waypoints */
    _computeConvoyPointProgress(convoy, x, y) {
      const wps = convoy.waypoints;
      if (!wps || wps.length < 2 || !convoy.routeLength) return 0;
      let bestDistSq = Infinity;
      let bestCum = 0;
      let cum = 0;
      for (let i = 0; i < wps.length - 1; i++) {
        const ax = wps[i].x;
        const ay = wps[i].y;
        const bx = wps[i + 1].x;
        const by = wps[i + 1].y;
        const abx = bx - ax;
        const aby = by - ay;
        const segLenSq = abx * abx + aby * aby;
        const segLen = Math.sqrt(segLenSq);
        const t = segLenSq > 1e-6 ? HB.Math.clamp(((x - ax) * abx + (y - ay) * aby) / segLenSq, 0, 1) : 0;
        const cx = ax + abx * t;
        const cy = ay + aby * t;
        const dSq = HB.Math.distSq(x, y, cx, cy);
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestCum = cum + segLen * t;
        }
        cum += segLen;
      }
      return HB.Math.clamp(bestCum / Math.max(convoy.routeLength, 1), 0, 0.995);
    }

    /** Give ships a gentle initial clockwise orbital drift tangent to the planet */
    _applyInitialOrbitalDrift(ships, planet, speedMag) {
      if (!planet || !ships || !ships.length) return;
      const spd = speedMag !== undefined ? speedMag : 90;
      for (let i = 0; i < ships.length; i++) {
        const sh = ships[i];
        if (!sh || !sh.body || sh.isOrbitalBase) continue;
        const dx = sh.body.x - planet.x;
        const dy = sh.body.y - planet.y;
        const d = Math.max(1, Math.hypot(dx, dy));
        const rx = dx / d;
        const ry = dy / d;
        // Clockwise orbital tangent (eastward along northern horizon)
        const tx = -ry;
        const ty = rx;
        const useSpd = sh.isFreighter ? Math.min(spd, 48) : spd;
        sh.body.vx = tx * useSpd;
        sh.body.vy = ty * useSpd;
      }
    }

    /**
     * Spawn neutral multi-altitude orbiting defense bases around a Dreadnought-scale planet:
     * - Low Orbit (14,600m, alt 2.6km): Fighter-sized Sentinel Satellites (far flank wings only)
     * - Mid Orbit (16,900m, alt 4.9km): Corvette-sized Aegis Outposts (+2.3km above Low Orbit)
     * - Geosynchronous Orbit (19,600m, alt 7.6km): Frigate-sized GSO Bastions (+5.0km above Low Orbit)
     * Strictly enforces >=2,600m clearance from all fleet ships/freighters and >=2,200m from convoy routes!
     */
    _spawnOrbitalBases(planet, options) {
      if (!planet) return [];
      const opts = options || {};
      const isConvoy = Boolean(opts.isConvoy);
      const isSiege = Boolean(opts.isSiege);
      const spawnZones = opts.spawnZones || [];
      const lowR = planet.lowOrbitRadius || planet.radius + 5200;
      const midR = planet.midOrbitRadius || planet.radius + 9800;
      const gsoR = planet.geoSyncRadius || planet.radius + 15200;

      const neutralColors = {
        hull: '#d6d2e8',
        trim: '#ffb347',
        engine: '#ffb347',
        shield: '#c084fc'
      };

      const north = -Math.PI * 0.5;
      const arcOn = (r, meters) => meters / Math.max(r, 1);
      const specs = isConvoy
        ? [
            // Keep Low Orbit convoy lane 100% clear; place neutral stations high in Mid Orbit (+4.6km) & GSO (+10km)
            { id: 'base_gso_1', name: 'BASTION-GSO-1', shipDefId: 'orbital_bastion_mk1', radius: gsoR, angle: north + arcOn(gsoR, 4500), spinDir: 1, orbitLabel: 'GSO ORBIT' },
            { id: 'base_mid_1', name: 'OUTPOST-M1', shipDefId: 'orbital_outpost_mk1', radius: midR + 600, angle: north + arcOn(midR + 600, 7500), spinDir: -1, orbitLabel: 'MID ORBIT' },
            { id: 'base_sat_1', name: 'SAT-H1', shipDefId: 'orbital_sat_mk1', radius: gsoR - 1800, angle: north - arcOn(gsoR - 1800, 4500), spinDir: 1, orbitLabel: 'HIGH ORBIT' }
          ]
        : isSiege
          ? [
              // Keep Northern GSO ring clear for the Fortress Siege Bastion; frame distant lower orbits
              { id: 'base_mid_1', name: 'OUTPOST-M1', shipDefId: 'orbital_outpost_mk1', radius: midR, angle: north - arcOn(midR, 5500), spinDir: 1, orbitLabel: 'MID ORBIT' },
              { id: 'base_mid_2', name: 'OUTPOST-M2', shipDefId: 'orbital_outpost_mk1', radius: midR, angle: north + arcOn(midR, 5500), spinDir: -1, orbitLabel: 'MID ORBIT' },
              { id: 'base_sat_1', name: 'SAT-L1', shipDefId: 'orbital_sat_mk1', radius: lowR, angle: north - arcOn(lowR, 7000), spinDir: 1, orbitLabel: 'LOW ORBIT' },
              { id: 'base_sat_2', name: 'SAT-L2', shipDefId: 'orbital_sat_mk1', radius: lowR, angle: north + arcOn(lowR, 7000), spinDir: -1, orbitLabel: 'LOW ORBIT' }
            ]
          : [
              // 2x Frigate-sized GSO Bastions on True Geosynchronous Orbit (+15.2km altitude)
              { id: 'base_gso_1', name: 'BASTION-GSO-1', shipDefId: 'orbital_bastion_mk1', radius: gsoR, angle: north, spinDir: 1, orbitLabel: 'GSO ORBIT' },
              { id: 'base_gso_2', name: 'BASTION-GSO-2', shipDefId: 'orbital_bastion_mk1', radius: gsoR, angle: north + Math.PI, spinDir: -1, orbitLabel: 'GSO ORBIT' },
              // 2x Corvette-sized Aegis Outposts in Mid Orbit (+9.8km altitude, +4.6km above Low Orbit fleets)
              { id: 'base_mid_1', name: 'OUTPOST-M1', shipDefId: 'orbital_outpost_mk1', radius: midR, angle: north - arcOn(midR, 5200), spinDir: 1, orbitLabel: 'MID ORBIT' },
              { id: 'base_mid_2', name: 'OUTPOST-M2', shipDefId: 'orbital_outpost_mk1', radius: midR, angle: north + arcOn(midR, 5200), spinDir: -1, orbitLabel: 'MID ORBIT' },
              // 2x Fighter-sized Sentinel Satellites far out on Low Orbit flanks (~7km from battle center)
              { id: 'base_sat_1', name: 'SAT-L1', shipDefId: 'orbital_sat_mk1', radius: lowR, angle: north - arcOn(lowR, 7000), spinDir: 1, orbitLabel: 'LOW ORBIT' },
              { id: 'base_sat_2', name: 'SAT-L2', shipDefId: 'orbital_sat_mk1', radius: lowR, angle: north + arcOn(lowR, 7000), spinDir: -1, orbitLabel: 'LOW ORBIT' }
            ];

      const minShipClear = 2600;
      const minRouteClear = 2200;
      const convoyWps = (this.world.convoy && this.world.convoy.waypoints) || [];
      const convoySb = this.world.convoy && this.world.convoy.starbase ? this.world.convoy.starbase : null;

      const isBasePosClear = (px, py) => {
        for (let s = 0; s < this.world.ships.length; s++) {
          const sh = this.world.ships[s];
          if (!sh || !sh.body || sh.isOrbitalBase) continue;
          if (HB.Math.dist(px, py, sh.body.x, sh.body.y) < minShipClear) return false;
        }
        for (let w = 0; w < convoyWps.length; w++) {
          if (HB.Math.dist(px, py, convoyWps[w].x, convoyWps[w].y) < minRouteClear) return false;
        }
        if (convoySb && HB.Math.dist(px, py, convoySb.x, convoySb.y) < minRouteClear + 400) return false;
        return true;
      };

      const spawned = [];
      for (let i = 0; i < specs.length; i++) {
        const sp = specs[i];
        let useAng = sp.angle;
        let x = planet.x + Math.cos(useAng) * sp.radius;
        let y = planet.y + Math.sin(useAng) * sp.radius;
        if (!isBasePosClear(x, y)) {
          let found = false;
          const dirSign = useAng >= north ? 1 : -1;
          const stepRad = arcOn(sp.radius, 1200);
          for (let step = 1; step <= 24; step++) {
            const tryAng = sp.angle + dirSign * step * stepRad;
            const tx = planet.x + Math.cos(tryAng) * sp.radius;
            const ty = planet.y + Math.sin(tryAng) * sp.radius;
            if (isBasePosClear(tx, ty)) {
              useAng = tryAng;
              x = tx;
              y = ty;
              found = true;
              break;
            }
          }
          if (!found) continue;
        }
        const orbitSpeed =
          typeof planet.getStationOrbitSpeed === 'function'
            ? planet.getStationOrbitSpeed(sp.radius)
            : 82;
        const angularSpeed = orbitSpeed / Math.max(sp.radius, 1);
        const vx = -Math.sin(useAng) * orbitSpeed;
        const vy = Math.cos(useAng) * orbitSpeed;
        const baseDef = HB.Data.getShipDef(sp.shipDefId);
        const spinRate = (baseDef.spinRate || 0.35) * (sp.spinDir || 1);

        const baseShip = new HB.Ship({
          id: sp.id,
          name: sp.name,
          team: 'neutral',
          isPlayer: false,
          shipDefId: sp.shipDefId,
          autoSafetyFloor: 0.12,
          x,
          y,
          vx,
          vy,
          angle: useAng + Math.PI * 0.25,
          colors: neutralColors,
          orbitalRail: {
            planet,
            radius: sp.radius,
            angle: useAng,
            angularSpeed,
            spinRate,
            orbitLabel: sp.orbitLabel || 'ORBITAL',
            failed: false
          }
        });
        baseShip.controls.shield = true;
        baseShip.shieldActive = true;
        this.world.ships.push(baseShip);
        spawned.push(baseShip);

        // Keep asteroids clear of each station's starting footprint
        spawnZones.push({
          x,
          y,
          clearRadius: baseShip.body.radius + 260
        });
      }
      return spawned;
    }

    _initConvoyMission(playerColors, allyColors, enemyColors) {
      const isEscort = this.convoySide !== 'raid';
      const isFull = this.convoyDuration === '10m';
      const isPlanetConvoy = this.convoyArena === 'planet' && Boolean(HB.Planet);
      const cruiseSpeed = isFull ? 60 : 68;
      const targetDurationSec = isFull ? 600 : 180;

      let planet = null;
      if (isPlanetConvoy) {
        planet = new HB.Planet({
          x: 0,
          sunAngle: -0.68
        });
        this.world.planets = [planet];
        this.world.gravitySources = [planet];
      }

      const route = isPlanetConvoy
        ? this._buildOrbitalConvoyWaypoints(planet, this.convoyDuration)
        : this._buildConvoyWaypoints(this.convoyDuration);
      const wps = route.waypoints;
      const endPt = wps[wps.length - 1];
      const convoyTeam = isEscort ? 'player' : 'enemy';
      const raiderTeam = isEscort ? 'enemy' : 'player';

      // Friendly Starbase at end of convoy corridor (260m safety ring + 2 automated defense turrets)
      const starbase = {
        x: endPt.x,
        y: endPt.y,
        radius: 150,
        safetyRadius: 260,
        team: convoyTeam,
        isOrbital: isPlanetConvoy,
        body: new HB.Physics.PhysicsBody({
          x: endPt.x,
          y: endPt.y,
          mass: Infinity,
          isStatic: true,
          radius: 150
        }),
        turrets: [
          { localX: -32, localY: -102, angle: Math.PI, cooldown: 0 },
          { localX: -32, localY: 102, angle: Math.PI, cooldown: 0 }
        ]
      };

      // Generate Asteroid Corridor framing the Convoy route (respecting planet atmosphere when orbital!)
      this.world.asteroids =
        HB.AsteroidFieldGenerator && HB.AsteroidFieldGenerator.generateConvoyField
          ? HB.AsteroidFieldGenerator.generateConvoyField(wps, starbase, {
              planets: this.world.planets
            })
          : [];

      const freighterColors = {
        hull: '#e8dfc8',
        trim: '#f4b942',
        engine: '#f4b942',
        shield: '#ffd166'
      };

      // Spawn 3 smaller Freighters in tight staggered formation
      const freighterSpecs = [
        { id: 'convoy_f1', name: 'CONVOY-1', shortTag: 'C-1', x: 0, y: 0, lat: 0 },
        { id: 'convoy_f2', name: 'CONVOY-2', shortTag: 'C-2', x: -145, y: -110, lat: -105 },
        { id: 'convoy_f3', name: 'CONVOY-3', shortTag: 'C-3', x: -145, y: 110, lat: 105 }
      ];

      const campAct =
        this.campaignActive && this.campaign && this.campaign.state
          ? this.campaign.state.act || 1
          : 3;
      const targetFreighterHull =
        campAct === 1
          ? isEscort
            ? 300
            : 240
          : campAct === 2
            ? isEscort
              ? 420
              : 360
            : 520;

      const freighters = [];
      for (let i = 0; i < freighterSpecs.length; i++) {
        const sp = freighterSpecs[i];
        const f = new HB.Ship({
          id: sp.id,
          name: sp.name,
          team: convoyTeam,
          isPlayer: false,
          shipDefId: 'freighter_mk1',
          x: sp.x,
          y: sp.y,
          angle: 0,
          colors: freighterColors
        });
        f.maxHull = targetFreighterHull;
        f.hull = targetFreighterHull;
        f.shortTag = sp.shortTag;
        this.world.ships.push(f);
        freighters.push(f);
        this.world.ais.push(
          new HB.FreighterAI(f, {
            formationLateral: sp.lat,
            targetCruiseSpeed: cruiseSpeed
          })
        );
      }

      const convoy = {
        active: true,
        side: isEscort ? 'escort' : 'raid',
        durationPreset: this.convoyDuration,
        targetDurationSec,
        cruiseSpeed,
        routeLength: route.routeLength,
        waypoints: wps,
        freighters,
        starbase,
        attackerScore: 0, // +1 for each Freighter destroyed (0..3)
        freightersSafe: 0, // +1 for each Freighter docked safe (0..3)
        freightersTotal: freighters.length,
        waveTimer: 55,
        nextWaveTimer: 55,
        finalApproach: false,
        waveCount: 1,
        progress: 0,
        estTimeRemaining: targetDurationSec
      };
      this.world.convoy = convoy;

      const allyFleet = {
        fighter_mk1: Math.max(0, Math.min(4, Math.floor((this.allyFleet && this.allyFleet.fighter_mk1) || 0))),
        corvette_mk1: Math.max(0, Math.min(2, Math.floor((this.allyFleet && this.allyFleet.corvette_mk1) || 0))),
        frigate_mk1: Math.max(0, Math.min(1, Math.floor((this.allyFleet && this.allyFleet.frigate_mk1) || 0)))
      };
      const enemyFleet = {
        fighter_mk1: Math.max(0, Math.min(6, Math.floor((this.enemyFleet && this.enemyFleet.fighter_mk1) || 0))),
        corvette_mk1: Math.max(0, Math.min(3, Math.floor((this.enemyFleet && this.enemyFleet.corvette_mk1) || 0))),
        frigate_mk1: Math.max(0, Math.min(2, Math.floor((this.enemyFleet && this.enemyFleet.frigate_mk1) || 0)))
      };
      if (enemyFleet.fighter_mk1 + enemyFleet.corvette_mk1 + enemyFleet.frigate_mk1 <= 0) {
        enemyFleet.fighter_mk1 = 1;
      }

      const allyFighterTemplates = [
        { weapons: ['ballistic_stream', 'swarm_missile'], subsystems: { reactor: 'fast_recharge', engine: 'agile', armor: 'standard' } },
        { weapons: ['ballistic_stream', 'dumbfire_rocket'], subsystems: { reactor: 'balanced', engine: 'high_speed', armor: 'standard' } },
        { weapons: ['shrapnel_cone', 'dumbfire_rocket'], subsystems: { reactor: 'high_capacity', engine: 'agile', armor: 'heavy' } },
        { weapons: ['shrapnel_cone', 'swarm_missile'], subsystems: { reactor: 'fast_recharge', engine: 'high_speed', armor: 'standard' } }
      ];

      const spawnConvoyFleetGroup = (fleetMap, opts) => {
        const team = opts.team;
        const role = opts.role;
        const colors = opts.colors;
        const angle = opts.angle;
        const dirX = Math.cos(angle);
        const ax = opts.anchorX;
        const ay = opts.anchorY;
        const isEnemyGroup = Boolean(opts.isEnemy);
        const prefix = opts.namePrefix || (isEnemyGroup ? 'HOSTILE' : 'ALLY');
        const idPrefix = opts.idPrefix || (isEnemyGroup ? 'convoy_enemy' : 'convoy_ally');

        for (let i = 0; i < fleetMap.frigate_mk1; i++) {
          const side = i % 2 === 0 ? -1 : 1;
          const x = ax - dirX * (85 + i * 70);
          const y = ay + side * (225 + Math.floor(i / 2) * 140);
          let mountConfigs;
          let subsystems;
          if (isEnemyGroup) {
            const fb = this._resolveEnemyFrigateBuild(i);
            mountConfigs = fb.mountConfigs;
            subsystems = fb.subsystems;
          } else {
            const pIds = ['broadside_brawler', 'lance_escort', 'beam_guardian'];
            const pId = pIds[i % pIds.length];
            const pDef = HB.Data.FRIGATE_PRESETS && HB.Data.FRIGATE_PRESETS[pId];
            mountConfigs = HB.Data.cloneFrigatePresetMounts(pId);
            subsystems = pDef ? Object.assign({}, pDef.subsystems) : { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'standard' };
          }
          const sh = new HB.Ship({
            id: `${idPrefix}_frig_${i + 1}`,
            name: `${prefix}-FRIG-${i + 1}`,
            team,
            isPlayer: false,
            shipDefId: 'frigate_mk1',
            mountConfigs,
            autoSafetyFloor: 0.25,
            subsystems,
            x,
            y,
            angle,
            colors
          });
          this.world.ships.push(sh);
          this.world.ais.push(this._createAI(sh, { role }));
        }

        for (let i = 0; i < fleetMap.corvette_mk1; i++) {
          const side = i % 2 === 0 ? 1 : -1;
          const tier = Math.floor(i / 2);
          const x = ax + dirX * (45 - tier * 110);
          const y = ay + side * (170 + tier * 125);
          let mountConfigs;
          let subsystems;
          if (isEnemyGroup) {
            const cb = this._resolveEnemyCorvetteBuild(i);
            mountConfigs = cb.mountConfigs;
            subsystems = cb.subsystems;
          } else {
            const pIds = ['escort_flak', 'siphon_duelist', 'lance_rotary'];
            const pId = pIds[i % pIds.length];
            const pDef = HB.Data.CORVETTE_PRESETS && HB.Data.CORVETTE_PRESETS[pId];
            mountConfigs = HB.Data.cloneCorvettePresetMounts(pId);
            subsystems = pDef ? Object.assign({}, pDef.subsystems) : { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'standard' };
          }
          const sh = new HB.Ship({
            id: `${idPrefix}_corv_${i + 1}`,
            name: `${prefix}-CORV-${i + 1}`,
            team,
            isPlayer: false,
            shipDefId: 'corvette_mk1',
            mountConfigs,
            autoSafetyFloor: 0.25,
            subsystems,
            x,
            y,
            angle,
            colors
          });
          this.world.ships.push(sh);
          this.world.ais.push(this._createAI(sh, { role }));
        }

        for (let i = 0; i < fleetMap.fighter_mk1; i++) {
          const side = i % 2 === 0 ? -1 : 1;
          const tier = Math.floor(i / 2);
          const x = ax + dirX * (75 - tier * 90);
          const y = ay + side * (145 + tier * 95);
          const build = isEnemyGroup
            ? this._resolveEnemyFighterBuild(i)
            : allyFighterTemplates[i % allyFighterTemplates.length];
          const sh = new HB.Ship({
            id: `${idPrefix}_f_${i + 1}`,
            name: `${prefix}-0${i + 1}`,
            team,
            isPlayer: false,
            shipDefId: 'fighter_mk1',
            weaponLoadout: build.weapons,
            subsystems: build.subsystems,
            x,
            y,
            angle,
            colors
          });
          this.world.ships.push(sh);
          this.world.ais.push(this._createAI(sh, { role }));
        }
      };

      const playerHull = this.playerShipClass || this.convoyHull || 'corvette_mk1';
      let player;
      if (isEscort) {
        // Player defends 3 Freighters with their chosen allyFleet vs Raider waves matching enemyFleet
        const escortSpawnX = playerHull === 'frigate_mk1' ? 180 : 120;
        player = this._createPlayerShip(playerHull, escortSpawnX, 0, 0, playerColors);
        this.world.ships.push(player);

        spawnConvoyFleetGroup(allyFleet, {
          team: 'player',
          role: 'escort',
          colors: allyColors,
          anchorX: escortSpawnX + 20,
          anchorY: 0,
          angle: 0,
          isEnemy: false,
          namePrefix: 'ESCORT',
          idPrefix: 'ally_escort'
        });

        // Initial Raider ambush wave ahead of the convoy matching chosen enemyFleet
        this._spawnConvoyRaiderWave(convoy, enemyColors, true);
      } else {
        // Player RAIDS Convoy: Campaign spawns on a clean northern flank (~7.2km from convoy & far from eastern Starbase)
        const raidX = this.campaignActive
          ? playerHull === 'frigate_mk1'
            ? 2800
            : playerHull === 'corvette_mk1'
              ? 3000
              : 3200
          : playerHull === 'frigate_mk1'
            ? 2400
            : playerHull === 'corvette_mk1'
              ? 3000
              : 3800;
        const raidY = this.campaignActive
          ? playerHull === 'frigate_mk1'
            ? -5400
            : playerHull === 'corvette_mk1'
              ? -6400
              : -6600
          : playerHull === 'frigate_mk1'
            ? -340
            : -320;
        const raidAngle = Math.atan2(0 - raidY, 600 - raidX);
        player = this._createPlayerShip(playerHull, raidX, raidY, raidAngle, playerColors);
        this.world.ships.push(player);

        spawnConvoyFleetGroup(allyFleet, {
          team: raiderTeam,
          role: 'raider',
          colors: allyColors,
          anchorX: raidX - Math.cos(raidAngle) * 40,
          anchorY: raidY - Math.sin(raidAngle) * 40,
          angle: raidAngle,
          isEnemy: false,
          namePrefix: 'RAIDER',
          idPrefix: 'raider_ally'
        });

        spawnConvoyFleetGroup(enemyFleet, {
          team: convoyTeam,
          role: 'escort',
          colors: enemyColors,
          anchorX: 110,
          anchorY: 0,
          angle: 0,
          isEnemy: true,
          namePrefix: 'GUARD',
          idPrefix: 'enemy_escort'
        });
      }

      if (planet) {
        this._spawnOrbitalBases(planet, { isConvoy: true });
        this._applyInitialOrbitalDrift(this.world.ships, planet, 75);
      }

      return player;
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

    /** Spawn a staggered Raider ambush wave ahead/flanking the Convoy in ESCORT mode */
    _spawnConvoyRaiderWave(convoy, enemyColors, isInitial) {
      if (!convoy || !convoy.active) return;

      // Find lead living freighter along the convoy route polyline
      let lead = null;
      let leadProg = -1;
      for (let i = 0; i < convoy.freighters.length; i++) {
        const f = convoy.freighters[i];
        if (!f || !f.alive) continue;
        const prog = this._computeConvoyPointProgress(convoy, f.body.x, f.body.y);
        if (prog > leadProg) {
          leadProg = prog;
          lead = f;
        }
      }
      if (!lead) return;

      const sb = convoy.starbase;
      const distToBase = HB.Math.dist(lead.body.x, lead.body.y, sb.x, sb.y);
      if (!isInitial && distToBase < sb.safetyRadius + 420) return;

      const maxSafeAhead = Math.max(900, distToBase - sb.safetyRadius - 320);
      const initAheadCap = this.campaignActive ? 7800 : 3400;
      const aheadDist = isInitial ? Math.min(initAheadCap, maxSafeAhead) : Math.min(1800, maxSafeAhead);
      const sideSign = convoy.waveCount % 2 === 0 ? -1 : 1;

      // Compute forward route tangent (curves around planet in PLANETARY ORBIT!)
      let fwdX = 1;
      let fwdY = 0;
      if (this.world.planets && this.world.planets.length > 0) {
        const pl = this.world.planets[0];
        const rdx = lead.body.x - pl.x;
        const rdy = lead.body.y - pl.y;
        const rd = Math.max(1, Math.hypot(rdx, rdy));
        const rx = rdx / rd;
        const ry = rdy / rd;
        fwdX = -ry;
        fwdY = rx;
      }
      const latX = -fwdY;
      const latY = fwdX;
      const spawnDist = Math.max(460, aheadDist);
      const baseX = lead.body.x + fwdX * spawnDist + latX * (sideSign * 260);
      const baseY = lead.body.y + fwdY * spawnDist + latY * (sideSign * 260);
      const faceAngle = Math.atan2(-fwdY, -fwdX);

      // Push spawn point gently clear of any overlapping asteroid AND planet atmosphere
      const findClearSpot = (x, y, rad) => {
        let sx = x;
        let sy = y;
        for (let pass = 0; pass < 3; pass++) {
          if (this.world.planets && this.world.planets.length > 0) {
            for (let p = 0; p < this.world.planets.length; p++) {
              const pl = this.world.planets[p];
              const d = HB.Math.dist(sx, sy, pl.x, pl.y);
              const minD = (pl.atmosphereRadius || pl.radius + 280) + rad + 260;
              if (d < minD) {
                const a = d > 1 ? Math.atan2(sy - pl.y, sx - pl.x) : -Math.PI * 0.5;
                sx = pl.x + Math.cos(a) * minD;
                sy = pl.y + Math.sin(a) * minD;
              }
            }
          }
          for (let i = 0; i < this.world.asteroids.length; i++) {
            const ast = this.world.asteroids[i];
            if (!ast || !ast.alive) continue;
            const d = HB.Math.dist(sx, sy, ast.body.x, ast.body.y);
            const minD = ast.radius + rad + 65;
            if (d < minD) {
              const a = d > 1 ? Math.atan2(sy - ast.body.y, sx - ast.body.x) : sideSign * Math.PI * 0.5;
              sx = ast.body.x + Math.cos(a) * minD;
              sy = ast.body.y + Math.sin(a) * minD;
            }
          }
        }
        return { x: sx, y: sy };
      };

      const targetFleet = {
        frigate_mk1: Math.max(0, Math.min(2, Math.floor((this.enemyFleet && this.enemyFleet.frigate_mk1) || 0))),
        corvette_mk1: Math.max(0, Math.min(3, Math.floor((this.enemyFleet && this.enemyFleet.corvette_mk1) || 0))),
        fighter_mk1: Math.max(0, Math.min(6, Math.floor((this.enemyFleet && this.enemyFleet.fighter_mk1) || 0)))
      };
      if (targetFleet.frigate_mk1 + targetFleet.corvette_mk1 + targetFleet.fighter_mk1 <= 0) {
        targetFleet.fighter_mk1 = 1;
      }

      const liveCounts = { frigate_mk1: 0, corvette_mk1: 0, fighter_mk1: 0 };
      if (!isInitial) {
        for (let i = 0; i < this.world.ships.length; i++) {
          const sh = this.world.ships[i];
          if (!sh || !sh.alive || sh.team !== 'enemy' || sh.isOrbitalBase) continue;
          const id = sh.def && sh.def.id;
          if (liveCounts[id] !== undefined) liveCounts[id]++;
        }
      }

      // Wave 1 spawns the full chosen enemyFleet; subsequent ambush waves send light harassing flights
      // instead of respawning killed capital ships 1-for-1 (so escorts are rewarded for wiping the main force!)
      const reinfCap = {
        frigate_mk1: 0,
        corvette_mk1: targetFleet.corvette_mk1 >= 2 ? 1 : 0,
        fighter_mk1: Math.min(2, Math.max(1, targetFleet.fighter_mk1))
      };
      const toSpawn = {
        frigate_mk1: isInitial ? targetFleet.frigate_mk1 : 0,
        corvette_mk1: isInitial ? targetFleet.corvette_mk1 : Math.max(0, reinfCap.corvette_mk1 - liveCounts.corvette_mk1),
        fighter_mk1: isInitial ? targetFleet.fighter_mk1 : Math.max(0, reinfCap.fighter_mk1 - liveCounts.fighter_mk1)
      };
      if (!isInitial && toSpawn.frigate_mk1 + toSpawn.corvette_mk1 + toSpawn.fighter_mk1 === 0) {
        toSpawn.fighter_mk1 = 1;
      }

      const waveIdx = convoy.waveCount;
      let slotCounter = 0;

      for (let i = 0; i < toSpawn.frigate_mk1; i++) {
        const sOff = (i % 2 === 0 ? -1 : 1) * (135 + Math.floor(i / 2) * 165);
        const pos = findClearSpot(baseX + fwdX * (160 + i * 90) + latX * sOff, baseY + fwdY * (160 + i * 90) + latY * sOff, 108);
        const fb = this._resolveEnemyFrigateBuild(waveIdx + i);
        const frig = new HB.Ship({
          id: `raider_frig_w${waveIdx}_${i + 1}`,
          name: `RAIDER-FRIG-${waveIdx}${i + 1}`,
          team: 'enemy',
          isPlayer: false,
          shipDefId: 'frigate_mk1',
          mountConfigs: fb.mountConfigs,
          autoSafetyFloor: 0.25,
          subsystems: fb.subsystems,
          x: pos.x,
          y: pos.y,
          angle: faceAngle,
          colors: enemyColors
        });
        this.world.ships.push(frig);
        this.world.ais.push(this._createAI(frig, { role: 'raider' }));
        slotCounter++;
      }

      for (let i = 0; i < toSpawn.corvette_mk1; i++) {
        const sOff = (slotCounter % 2 === 0 ? -1 : 1) * (120 + Math.floor(i / 2) * 145);
        const pos = findClearSpot(baseX + fwdX * (80 + i * 65) + latX * sOff, baseY + fwdY * (80 + i * 65) + latY * sOff, 58);
        const cb = this._resolveEnemyCorvetteBuild(waveIdx + i);
        const corv = new HB.Ship({
          id: `raider_corv_w${waveIdx}_${i + 1}`,
          name: `RAIDER-CORV-${waveIdx}${i + 1}`,
          team: 'enemy',
          isPlayer: false,
          shipDefId: 'corvette_mk1',
          mountConfigs: cb.mountConfigs,
          autoSafetyFloor: 0.25,
          subsystems: cb.subsystems,
          x: pos.x,
          y: pos.y,
          angle: faceAngle,
          colors: enemyColors
        });
        this.world.ships.push(corv);
        this.world.ais.push(this._createAI(corv, { role: 'raider' }));
        slotCounter++;
      }

      for (let i = 0; i < toSpawn.fighter_mk1; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const tier = Math.floor(i / 2);
        const pos = findClearSpot(
          baseX + fwdX * (tier * 95) + latX * (side * (95 + tier * 70)),
          baseY + fwdY * (tier * 95) + latY * (side * (95 + tier * 70)),
          24
        );
        const build = this._resolveEnemyFighterBuild(waveIdx + i);
        const raider = new HB.Ship({
          id: `raider_w${waveIdx}_${i + 1}`,
          name: `RAIDER-${waveIdx}${String.fromCharCode(65 + (i % 26))}`,
          team: 'enemy',
          isPlayer: false,
          shipDefId: 'fighter_mk1',
          weaponLoadout: build.weapons,
          subsystems: build.subsystems,
          x: pos.x,
          y: pos.y,
          angle: faceAngle,
          colors: enemyColors
        });
        this.world.ships.push(raider);
        this.world.ais.push(this._createAI(raider, { role: 'raider' }));
      }

      if (!isInitial && this.world.player && this.world.player.alive) {
        const heavyLabel =
          toSpawn.frigate_mk1 > 0
            ? 'RAIDER FRIGATE INBOUND!'
            : toSpawn.corvette_mk1 > 0
              ? 'RAIDER CORVETTE INBOUND!'
              : 'RAIDER WAVE INBOUND!';
        this.effects.spawnCallout(
          this.world.player.body.x,
          this.world.player.body.y - 45,
          heavyLabel,
          '#ff7043',
          1.15
        );
      }
      convoy.waveCount += 1;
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
        });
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
          this.effects.spawnDirectShipBreakup(target, spriteSnap);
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

    /** Compute wave name and ship composition for LAST STAND wave number & intensity */
    _getSurvivalWaveSpec(waveNum, intensity) {
      const w = Math.max(1, Math.floor(waveNum || 1));
      const brutal = intensity === 'brutal';
      const presets = brutal
        ? [
            { name: 'VANGUARD RAID', fighter_mk1: 3, corvette_mk1: 0, frigate_mk1: 0 },
            { name: 'HUNTER PACK', fighter_mk1: 2, corvette_mk1: 1, frigate_mk1: 0 },
            { name: 'ASSAULT ECHELON', fighter_mk1: 3, corvette_mk1: 2, frigate_mk1: 0 },
            { name: 'SPEARHEAD PACK', fighter_mk1: 2, corvette_mk1: 3, frigate_mk1: 0 },
            { name: 'DREAD ARMADA', fighter_mk1: 2, corvette_mk1: 1, frigate_mk1: 1 }
          ]
        : [
            { name: 'SCOUT SCREEN', fighter_mk1: 2, corvette_mk1: 0, frigate_mk1: 0 },
            { name: 'RAIDER FLIGHT', fighter_mk1: 3, corvette_mk1: 0, frigate_mk1: 0 },
            { name: 'INTERCEPTOR PACK', fighter_mk1: 2, corvette_mk1: 1, frigate_mk1: 0 },
            { name: 'ASSAULT ECHELON', fighter_mk1: 2, corvette_mk1: 2, frigate_mk1: 0 },
            { name: 'CAPITAL VANGUARD', fighter_mk1: 2, corvette_mk1: 0, frigate_mk1: 1 }
          ];
      if (w <= presets.length) {
        return Object.assign({ wave: w }, presets[w - 1]);
      }
      const extra = w - 5;
      const frig = Math.min(3, (brutal ? 2 : 1) + Math.floor(extra / 2));
      const corv = Math.min(4, (brutal ? 2 : 2) + (extra % 2));
      const fight = Math.min(6, (brutal ? 4 : 3) + (extra % 3));
      const names = ['OVERLOAD WAVE', 'SIEGE ARMADA', 'APEX STRIKE', 'DOOMSDAY FLEET'];
      return {
        wave: w,
        name: names[(extra - 1) % names.length],
        fighter_mk1: fight,
        corvette_mk1: corv,
        frigate_mk1: frig
      };
    }

    /** Initialize a LAST STAND survival mission (5-Wave Gauntlet or Endless across all 3 Terrains) */
    _initSurvivalMission(playerColors, allyColors, enemyColors) {
      const playerClass = normalizeShipClassId(this.playerShipClass);
      const allyFleet = normalizeFleetMap(this.allyFleet, ALLY_FLEET_MAX, false);
      this.playerShipClass = playerClass;
      this.allyFleet = allyFleet;

      const isPlanet = this.arenaMode === 'planet' && Boolean(HB.Planet);
      const player = this._createPlayerShip(playerClass, 0, 0, 0, playerColors);
      this.world.ships.push(player);

      const playerRad = player.body.radius || 24;
      const allyFighterTemplates = [
        { weapons: ['ballistic_stream', 'swarm_missile'], subsystems: { reactor: 'fast_recharge', engine: 'agile', armor: 'standard' } },
        { weapons: ['ballistic_stream', 'dumbfire_rocket'], subsystems: { reactor: 'balanced', engine: 'high_speed', armor: 'standard' } },
        { weapons: ['shrapnel_cone', 'dumbfire_rocket'], subsystems: { reactor: 'high_capacity', engine: 'agile', armor: 'heavy' } },
        { weapons: ['shrapnel_cone', 'swarm_missile'], subsystems: { reactor: 'fast_recharge', engine: 'high_speed', armor: 'standard' } }
      ];

      for (let i = 0; i < allyFleet.frigate_mk1; i++) {
        const pIds = ['lance_escort', 'broadside_brawler', 'beam_guardian'];
        const pId = pIds[i % pIds.length];
        const pDef = HB.Data.FRIGATE_PRESETS && HB.Data.FRIGATE_PRESETS[pId];
        const sh = new HB.Ship({
          id: `surv_ally_frig_${i + 1}`,
          name: `AEGIS-A${i + 1}`,
          team: 'player',
          isPlayer: false,
          shipDefId: 'frigate_mk1',
          mountConfigs: HB.Data.cloneFrigatePresetMounts(pId),
          autoSafetyFloor: 0.25,
          subsystems: pDef ? Object.assign({}, pDef.subsystems) : { reactor: 'balanced', engine: 'balanced', shield: 'wide_arc', armor: 'heavy' },
          x: -(playerRad + 220),
          y: i === 0 ? 0 : i % 2 === 1 ? -320 : 320,
          angle: 0,
          colors: allyColors
        });
        this.world.ships.push(sh);
        this.world.ais.push(this._createAI(sh));
      }

      for (let i = 0; i < allyFleet.corvette_mk1; i++) {
        const pIds = ['escort_flak', 'siphon_duelist', 'lance_rotary'];
        const pId = pIds[i % pIds.length];
        const pDef = HB.Data.CORVETTE_PRESETS && HB.Data.CORVETTE_PRESETS[pId];
        const sideSign = i % 2 === 0 ? -1 : 1;
        const sh = new HB.Ship({
          id: `surv_ally_corv_${i + 1}`,
          name: `VANGUARD-A${i + 1}`,
          team: 'player',
          isPlayer: false,
          shipDefId: 'corvette_mk1',
          mountConfigs: HB.Data.cloneCorvettePresetMounts(pId),
          autoSafetyFloor: 0.25,
          subsystems: pDef ? Object.assign({}, pDef.subsystems) : { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'standard' },
          x: -Math.max(145, playerRad + 70),
          y: sideSign * Math.max(220, playerRad + 155),
          angle: 0,
          colors: allyColors
        });
        this.world.ships.push(sh);
        this.world.ais.push(this._createAI(sh));
      }

      for (let i = 0; i < allyFleet.fighter_mk1; i++) {
        const tpl = allyFighterTemplates[i % allyFighterTemplates.length];
        const side = i % 2 === 0 ? -1 : 1;
        const tier = Math.floor(i / 2);
        const sh = new HB.Ship({
          id: `surv_ally_f_${i + 1}`,
          name: `WINGMAN-0${i + 1}`,
          team: 'player',
          isPlayer: false,
          shipDefId: 'fighter_mk1',
          weaponLoadout: tpl.weapons.slice(),
          subsystems: Object.assign({}, tpl.subsystems),
          x: -40 - tier * 140,
          y: side * (Math.max(135, playerRad + 100) + tier * 135),
          angle: 0,
          colors: allyColors
        });
        this.world.ships.push(sh);
        this.world.ais.push(this._createAI(sh));
      }

      const spawnZones = [{ x: 0, y: 0, clearRadius: 520 }];
      for (let i = 0; i < this.world.ships.length; i++) {
        const sh = this.world.ships[i];
        spawnZones.push({ x: sh.body.x, y: sh.body.y, clearRadius: (sh.body.radius || 30) + 210 });
      }

      if (isPlanet) {
        const planet = new HB.Planet({
          x: 0,
          sunAngle: -0.68
        });
        this.world.planets = [planet];
        this.world.gravitySources = [planet];
        this._applyInitialOrbitalDrift(this.world.ships, planet, 85);
        this._spawnOrbitalBases(planet, { spawnZones });
        if (HB.AsteroidFieldGenerator && HB.AsteroidFieldGenerator.generateOrbitalRing) {
          this.world.asteroids = HB.AsteroidFieldGenerator.generateOrbitalRing(planet, { spawnZones });
        }
      } else if (this.arenaMode === 'asteroids' && HB.AsteroidFieldGenerator) {
        this.world.asteroids = HB.AsteroidFieldGenerator.generateSkirmishField({ spawnZones });
      }

      this.world.survival = {
        active: true,
        mode: this.survivalMode === 'endless' ? 'endless' : 'gauntlet',
        intensity: this.survivalIntensity === 'brutal' ? 'brutal' : 'standard',
        maxWaves: this.survivalMode === 'endless' ? null : 5,
        wave: 0,
        wavesCleared: 0,
        kills: 0,
        waveKills: 0,
        waveTotal: 0,
        waveName: '',
        phase: 'combat', // 'combat' | 'intermission' | 'complete'
        intermissionTimer: 0,
        intermissionDuration: 6.5,
        elapsed: 0
      };

      // Spawn Wave 1 immediately on mission start
      this.world.player = player;
      this._spawnSurvivalWave(1, enemyColors);
      return player;
    }

    /** Spawn an escalating hostile wave at a safe perimeter bearing around the player */
    _spawnSurvivalWave(waveNum, enemyColorsOverride) {
      const surv = this.world.survival;
      if (!surv || !surv.active) return;
      const player = this.world.player;
      if (!player) return;

      const enemyColors = enemyColorsOverride || {
        hull: '#e8d8d8',
        trim: '#ef5350',
        engine: '#ff8a4c',
        shield: '#f07167'
      };
      const spec = this._getSurvivalWaveSpec(waveNum, surv.intensity);
      const px = player.body.x;
      const py = player.body.y;
      const planet = this.world.planets && this.world.planets[0] ? this.world.planets[0] : null;

      // Choose a clean perimeter approach direction (always safely above horizon in Planet Orbit!)
      let approachAngle;
      if (planet) {
        const upAng = Math.atan2(py - planet.y, px - planet.x);
        const tangentSign = waveNum % 2 === 1 ? 1 : -1;
        approachAngle = upAng + tangentSign * (Math.PI * 0.42);
      } else {
        const bearings = [0, Math.PI * 0.65, -Math.PI * 0.65, Math.PI, Math.PI * 0.35, -Math.PI * 0.35];
        approachAngle = bearings[(waveNum - 1) % bearings.length];
      }

      const distRing = spec.frigate_mk1 > 0 ? 1160 : 980;
      let baseX = px + Math.cos(approachAngle) * distRing;
      let baseY = py + Math.sin(approachAngle) * distRing;

      const findClearSpot = (x, y, rad) => {
        let sx = x;
        let sy = y;
        for (let pass = 0; pass < 4; pass++) {
          if (planet) {
            const d = HB.Math.dist(sx, sy, planet.x, planet.y);
            const minD = (planet.atmosphereRadius || planet.radius + 280) + rad + 300;
            if (d < minD) {
              const a = d > 1 ? Math.atan2(sy - planet.y, sx - planet.x) : -Math.PI * 0.5;
              sx = planet.x + Math.cos(a) * minD;
              sy = planet.y + Math.sin(a) * minD;
            }
          }
          for (let i = 0; i < this.world.asteroids.length; i++) {
            const ast = this.world.asteroids[i];
            if (!ast || !ast.alive) continue;
            const d = HB.Math.dist(sx, sy, ast.body.x, ast.body.y);
            const minD = ast.radius + rad + 72;
            if (d < minD) {
              const a = d > 1 ? Math.atan2(sy - ast.body.y, sx - ast.body.x) : approachAngle;
              sx = ast.body.x + Math.cos(a) * minD;
              sy = ast.body.y + Math.sin(a) * minD;
            }
          }
        }
        return { x: sx, y: sy };
      };

      const faceAngle = Math.atan2(py - baseY, px - baseX);
      const fwdX = Math.cos(faceAngle);
      const fwdY = Math.sin(faceAngle);
      const latX = -fwdY;
      const latY = fwdX;
      const spawned = [];

      for (let i = 0; i < spec.frigate_mk1; i++) {
        const sOff = (i - (spec.frigate_mk1 - 1) * 0.5) * 280;
        const pos = findClearSpot(baseX - fwdX * 150 + latX * sOff, baseY - fwdY * 150 + latY * sOff, 108);
        const fb = this._resolveEnemyFrigateBuild(waveNum + i);
        const sh = new HB.Ship({
          id: `surv_w${waveNum}_frig_${i + 1}`,
          name: `W${waveNum}-AEGIS-${i + 1}`,
          team: 'enemy',
          isPlayer: false,
          shipDefId: 'frigate_mk1',
          mountConfigs: fb.mountConfigs,
          autoSafetyFloor: 0.25,
          subsystems: fb.subsystems,
          x: pos.x,
          y: pos.y,
          angle: faceAngle,
          colors: enemyColors
        });
        this.world.ships.push(sh);
        this.world.ais.push(this._createAI(sh));
        spawned.push(sh);
      }

      for (let i = 0; i < spec.corvette_mk1; i++) {
        const sOff = (i - (spec.corvette_mk1 - 1) * 0.5) * 190;
        const pos = findClearSpot(baseX + latX * sOff, baseY + latY * sOff, 58);
        const cb = this._resolveEnemyCorvetteBuild(waveNum + i);
        const sh = new HB.Ship({
          id: `surv_w${waveNum}_corv_${i + 1}`,
          name: `W${waveNum}-CORV-${i + 1}`,
          team: 'enemy',
          isPlayer: false,
          shipDefId: 'corvette_mk1',
          mountConfigs: cb.mountConfigs,
          autoSafetyFloor: 0.25,
          subsystems: cb.subsystems,
          x: pos.x,
          y: pos.y,
          angle: faceAngle,
          colors: enemyColors
        });
        this.world.ships.push(sh);
        this.world.ais.push(this._createAI(sh));
        spawned.push(sh);
      }

      for (let i = 0; i < spec.fighter_mk1; i++) {
        const sOff = (i - (spec.fighter_mk1 - 1) * 0.5) * 125;
        const tier = i % 2;
        const pos = findClearSpot(
          baseX + fwdX * (135 - tier * 75) + latX * sOff,
          baseY + fwdY * (135 - tier * 75) + latY * sOff,
          24
        );
        const build = this._resolveEnemyFighterBuild(waveNum + i);
        const sh = new HB.Ship({
          id: `surv_w${waveNum}_f_${i + 1}`,
          name: `W${waveNum}-RAIDER-${i + 1}`,
          team: 'enemy',
          isPlayer: false,
          shipDefId: 'fighter_mk1',
          weaponLoadout: build.weapons,
          subsystems: build.subsystems,
          x: pos.x,
          y: pos.y,
          angle: faceAngle,
          colors: enemyColors
        });
        this.world.ships.push(sh);
        this.world.ais.push(this._createAI(sh));
        spawned.push(sh);
      }

      if (planet && spawned.length > 0) {
        this._applyInitialOrbitalDrift(spawned, planet, 78);
      }

      surv.wave = waveNum;
      surv.waveName = spec.name;
      surv.waveTotal = spawned.length;
      surv.waveKills = 0;
      surv.phase = 'combat';

      if (player.alive && this.effects) {
        const label = surv.maxWaves
          ? `WAVE ${waveNum}/${surv.maxWaves} · ${spec.name}`
          : `WAVE ${waveNum} · ${spec.name}`;
        this.effects.spawnCallout(px, py - (player.body.radius + 46), label, '#ff8a4c', 1.25);
      }
      if (waveNum > 1 && this.audio && typeof this.audio.playUiBlip === 'function') {
        this.audio.playUiBlip(0.88);
      }
    }

    /** Between-wave Field Resupply: restore +50% Max Hull & 100% Reactor to Player + surviving Allies */
    _triggerSurvivalResupply() {
      const ships = this.world.ships || [];
      for (let i = 0; i < ships.length; i++) {
        const sh = ships[i];
        if (!sh || !sh.alive || sh.team !== 'player' || sh.isOrbitalBase) continue;
        const healAmt = Math.round(sh.maxHull * 0.5);
        const prevHull = sh.hull;
        sh.hull = Math.min(sh.maxHull, sh.hull + healAmt);
        sh.energy = sh.maxEnergy;
        const gained = Math.round(sh.hull - prevHull);
        if (this.effects) {
          this.effects.spawnRing(sh.body.x, sh.body.y, sh.body.radius * 0.6, sh.body.radius * 2.4, '#52e5b7', 0.55, 3.2);
          if (gained > 0) {
            this.effects.spawnCallout(sh.body.x, sh.body.y - (sh.body.radius + 22), `+${gained} HULL`, '#52e5b7', 1.12);
          } else if (sh.isPlayer) {
            this.effects.spawnCallout(sh.body.x, sh.body.y - (sh.body.radius + 22), 'SHIELDS FULL', '#52e5b7', 1.05);
          }
        }
      }
      const p = this.world.player;
      if (p && p.alive && this.audio && typeof this.audio.playDockSafe === 'function') {
        this.audio.playDockSafe(p.body.x, p.body.y, this.camera);
      }
    }

    /** Advance Last Stand waves, intermission resupply countdown, and next wave spawns */
    _updateSurvival(dt) {
      const surv = this.world.survival;
      if (!surv || !surv.active) return;
      surv.elapsed += dt;

      if (surv.phase === 'combat') {
        let aliveHostiles = 0;
        const ships = this.world.ships;
        for (let i = 0; i < ships.length; i++) {
          const sh = ships[i];
          if (sh && sh.alive && sh.team === 'enemy' && !sh.isOrbitalBase) {
            aliveHostiles++;
          }
        }
        if (aliveHostiles === 0 && surv.wave > 0) {
          surv.wavesCleared = Math.max(surv.wavesCleared, surv.wave);
          if (surv.mode === 'gauntlet' && surv.wave >= (surv.maxWaves || 5)) {
            surv.phase = 'complete';
            return;
          }
          surv.phase = 'intermission';
          surv.intermissionTimer = surv.intermissionDuration || 6.5;
          this._triggerSurvivalResupply();
          const p = this.world.player;
          if (p && p.alive && this.effects) {
            this.effects.spawnCallout(
              p.body.x,
              p.body.y - (p.body.radius + 52),
              `WAVE ${surv.wave} CLEARED · RESUPPLY`,
              '#52e5b7',
              1.28
            );
          }
        }
      } else if (surv.phase === 'intermission') {
        surv.intermissionTimer = Math.max(0, surv.intermissionTimer - dt);
        if (surv.intermissionTimer <= 0) {
          this._spawnSurvivalWave(surv.wave + 1);
        }
      }
    }

    /** Build detailed Victory/Defeat summary for Last Stand missions */
    _buildSurvivalOutcome(won) {
      const s = this.world.survival;
      if (!s) return null;
      const mins = Math.floor(s.elapsed / 60);
      const secs = Math.floor(s.elapsed % 60);
      const tStr = `${mins}:${secs < 10 ? '0' : ''}${secs}`;
      const intenLabel = s.intensity === 'brutal' ? 'BRUTAL' : 'STANDARD';

      if (s.mode === 'gauntlet') {
        if (won) {
          return {
            eyebrow: `GAUNTLET CLEARED · ${intenLabel}`,
            heading: 'VICTORY',
            summary: `All 5 escalating waves defeated! ${s.kills} hostiles destroyed in ${tStr}.`
          };
        }
        return {
          eyebrow: `FALLEN ON WAVE ${s.wave} / ${s.maxWaves} · ${intenLabel}`,
          heading: 'DEFEAT',
          summary: `Your flagship fell during ${s.waveName || `Wave ${s.wave}`}. Waves cleared: ${s.wavesCleared} / ${s.maxWaves} · Hostiles destroyed: ${s.kills}.`
        };
      }

      // ENDLESS mode
      const milestone = s.wavesCleared >= 5;
      return {
        eyebrow: `ENDLESS LAST STAND · ${intenLabel}`,
        heading: milestone ? 'LEGENDARY STAND' : 'STAND ENDED',
        summary: `Reached Wave ${s.wave} (${s.wavesCleared} cleared) · ${s.kills} hostiles destroyed over ${tStr}.`
      };
    }

    /** Initialize an ORBITAL SIEGE mission (DEFENSE · HOLD or OFFENSE · SIEGE across all 3 Terrains) */
    _initSiegeMission(playerColors, allyColors, enemyColors) {
      const isDefense = this.siegeSide !== 'offense';
      const timeTotal = this.siegeDuration === '5m' ? 300 : 180;
      const isPlanet = this.arenaMode === 'planet' && Boolean(HB.Planet);
      const bastionTeam = isDefense ? 'player' : 'enemy';
      const bastionColors = isDefense
        ? { hull: '#d2eaf8', trim: '#4cc9f0', engine: '#52e5b7', shield: '#4cc9f0' }
        : { hull: '#f0d8d8', trim: '#ff7043', engine: '#ef5350', shield: '#f07167' };

      let planet = null;
      let bx = isDefense ? -520 : 520;
      let by = 0;
      let bVx = 0;
      let bVy = 0;
      let orbitalRail = {
        anchorX: bx,
        anchorY: by,
        spinRate: 0.22,
        orbitLabel: 'SIEGE BASTION',
        failed: false
      };

      let defAnchorX = isDefense ? -320 : 320;
      let defAnchorY = 0;
      let atkAnchorX = isDefense ? 680 : -680;
      let atkAnchorY = 0;
      let defAngle = isDefense ? 0 : Math.PI;
      let atkAngle = isDefense ? Math.PI : 0;

      if (isPlanet) {
        planet = new HB.Planet({
          x: 0,
          sunAngle: -0.68
        });
        this.world.planets = [planet];
        this.world.gravitySources = [planet];

        const gsoR = planet.geoSyncRadius || planet.radius + 7600;
        const north = -Math.PI * 0.5;
        const bastionArcRad = 520 / Math.max(gsoR, 1);
        const defArcRad = 180 / Math.max(gsoR, 1);
        const atkArcRad = 2250 / Math.max(gsoR, 1);
        const bastionAngle = north + (isDefense ? -bastionArcRad : bastionArcRad);
        bx = planet.x + Math.cos(bastionAngle) * gsoR;
        by = planet.y + Math.sin(bastionAngle) * gsoR;

        const orbitSpeed =
          typeof planet.getStationOrbitSpeed === 'function'
            ? planet.getStationOrbitSpeed(gsoR)
            : 82;
        const angularSpeed = orbitSpeed / Math.max(gsoR, 1);
        bVx = -Math.sin(bastionAngle) * orbitSpeed;
        bVy = Math.cos(bastionAngle) * orbitSpeed;

        orbitalRail = {
          planet,
          radius: gsoR,
          angle: bastionAngle,
          angularSpeed,
          spinRate: 0.22,
          orbitLabel: 'GSO FORTRESS',
          failed: false
        };

        const defFleetAng = north + (isDefense ? -defArcRad : defArcRad);
        const atkFleetAng = north + (isDefense ? atkArcRad : -atkArcRad);
        const defR = gsoR - 140;
        const atkR = gsoR - 220;
        defAnchorX = planet.x + Math.cos(defFleetAng) * defR;
        defAnchorY = planet.y + Math.sin(defFleetAng) * defR;
        atkAnchorX = planet.x + Math.cos(atkFleetAng) * atkR;
        atkAnchorY = planet.y + Math.sin(atkFleetAng) * atkR;
        defAngle = Math.atan2(atkAnchorY - defAnchorY, atkAnchorX - defAnchorX);
        atkAngle = Math.atan2(by - atkAnchorY, bx - atkAnchorX);
      }

      const bastion = new HB.Ship({
        id: 'siege_bastion',
        name: isDefense ? 'CITADEL AEGIS' : 'IRON BASTION',
        team: bastionTeam,
        isPlayer: false,
        shipDefId: 'siege_bastion_mk1',
        autoSafetyFloor: 0.1,
        x: bx,
        y: by,
        vx: bVx,
        vy: bVy,
        angle: defAngle + Math.PI * 0.25,
        colors: bastionColors,
        orbitalRail
      });
      bastion.controls.shield = true;
      bastion.shieldActive = true;
      this.world.ships.push(bastion);

      const playerClass = normalizeShipClassId(this.playerShipClass);
      const allyFleet = normalizeFleetMap(this.allyFleet, ALLY_FLEET_MAX, false);
      const enemyFleet = normalizeFleetMap(this.enemyFleet, ENEMY_FLEET_MAX, true, 'fighter_mk1');
      this.playerShipClass = playerClass;
      this.allyFleet = allyFleet;
      this.enemyFleet = enemyFleet;

      const playerAnchorX = isDefense ? defAnchorX : atkAnchorX;
      const playerAnchorY = isDefense ? defAnchorY : atkAnchorY;
      const playerAngle = isDefense ? defAngle : atkAngle;
      const enemyAnchorX = isDefense ? atkAnchorX : defAnchorX;
      const enemyAnchorY = isDefense ? atkAnchorY : defAnchorY;
      const enemyAngle = isDefense ? atkAngle : defAngle;

      const player = this._createPlayerShip(
        playerClass,
        playerAnchorX,
        playerAnchorY,
        playerAngle,
        playerColors
      );
      this.world.ships.push(player);

      const allyFighterTemplates = [
        { weapons: ['ballistic_stream', 'swarm_missile'], subsystems: { reactor: 'fast_recharge', engine: 'agile', armor: 'standard' } },
        { weapons: ['ballistic_stream', 'dumbfire_rocket'], subsystems: { reactor: 'balanced', engine: 'high_speed', armor: 'standard' } },
        { weapons: ['shrapnel_cone', 'dumbfire_rocket'], subsystems: { reactor: 'high_capacity', engine: 'agile', armor: 'heavy' } },
        { weapons: ['shrapnel_cone', 'swarm_missile'], subsystems: { reactor: 'fast_recharge', engine: 'high_speed', armor: 'standard' } }
      ];

      const spawnSiegeFleet = (fleetMap, opts) => {
        const fwdX = Math.cos(opts.angle);
        const fwdY = Math.sin(opts.angle);
        const latX = -fwdY;
        const latY = fwdX;
        const ax = opts.anchorX;
        const ay = opts.anchorY;
        const isEnemyGroup = Boolean(opts.isEnemy);
        const prefix = opts.namePrefix;
        const idPrefix = opts.idPrefix;

        for (let i = 0; i < fleetMap.frigate_mk1; i++) {
          const side = i % 2 === 0 ? -1 : 1;
          const x = ax - fwdX * (110 + i * 75) + latX * (side * (235 + Math.floor(i / 2) * 140));
          const y = ay - fwdY * (110 + i * 75) + latY * (side * (235 + Math.floor(i / 2) * 140));
          let mountConfigs;
          let subsystems;
          if (isEnemyGroup) {
            const fb = this._resolveEnemyFrigateBuild(i);
            mountConfigs = fb.mountConfigs;
            subsystems = fb.subsystems;
          } else {
            const pIds = ['broadside_brawler', 'lance_escort', 'beam_guardian'];
            const pId = pIds[i % pIds.length];
            const pDef = HB.Data.FRIGATE_PRESETS && HB.Data.FRIGATE_PRESETS[pId];
            mountConfigs = HB.Data.cloneFrigatePresetMounts(pId);
            subsystems = pDef ? Object.assign({}, pDef.subsystems) : { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'standard' };
          }
          const sh = new HB.Ship({
            id: `${idPrefix}_frig_${i + 1}`,
            name: `${prefix}-FRIG-${i + 1}`,
            team: opts.team,
            isPlayer: false,
            shipDefId: 'frigate_mk1',
            mountConfigs,
            autoSafetyFloor: 0.25,
            subsystems,
            x,
            y,
            angle: opts.angle,
            colors: opts.colors
          });
          this.world.ships.push(sh);
          this.world.ais.push(this._createAI(sh, { role: opts.role }));
        }

        for (let i = 0; i < fleetMap.corvette_mk1; i++) {
          const side = i % 2 === 0 ? 1 : -1;
          const tier = Math.floor(i / 2);
          const x = ax + fwdX * (40 - tier * 100) + latX * (side * (175 + tier * 120));
          const y = ay + fwdY * (40 - tier * 100) + latY * (side * (175 + tier * 120));
          let mountConfigs;
          let subsystems;
          if (isEnemyGroup) {
            const cb = this._resolveEnemyCorvetteBuild(i);
            mountConfigs = cb.mountConfigs;
            subsystems = cb.subsystems;
          } else {
            const pIds = ['escort_flak', 'siphon_duelist', 'lance_rotary'];
            const pId = pIds[i % pIds.length];
            const pDef = HB.Data.CORVETTE_PRESETS && HB.Data.CORVETTE_PRESETS[pId];
            mountConfigs = HB.Data.cloneCorvettePresetMounts(pId);
            subsystems = pDef ? Object.assign({}, pDef.subsystems) : { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'standard' };
          }
          const sh = new HB.Ship({
            id: `${idPrefix}_corv_${i + 1}`,
            name: `${prefix}-CORV-${i + 1}`,
            team: opts.team,
            isPlayer: false,
            shipDefId: 'corvette_mk1',
            mountConfigs,
            autoSafetyFloor: 0.25,
            subsystems,
            x,
            y,
            angle: opts.angle,
            colors: opts.colors
          });
          this.world.ships.push(sh);
          this.world.ais.push(this._createAI(sh, { role: opts.role }));
        }

        for (let i = 0; i < fleetMap.fighter_mk1; i++) {
          const side = i % 2 === 0 ? -1 : 1;
          const tier = Math.floor(i / 2);
          const x = ax + fwdX * (85 - tier * 95) + latX * (side * (135 + tier * 90));
          const y = ay + fwdY * (85 - tier * 95) + latY * (side * (135 + tier * 90));
          const build = isEnemyGroup
            ? this._resolveEnemyFighterBuild(i)
            : allyFighterTemplates[i % allyFighterTemplates.length];
          const sh = new HB.Ship({
            id: `${idPrefix}_f_${i + 1}`,
            name: `${prefix}-0${i + 1}`,
            team: opts.team,
            isPlayer: false,
            shipDefId: 'fighter_mk1',
            weaponLoadout: build.weapons,
            subsystems: build.subsystems,
            x,
            y,
            angle: opts.angle,
            colors: opts.colors
          });
          this.world.ships.push(sh);
          this.world.ais.push(this._createAI(sh, { role: opts.role }));
        }
      };

      spawnSiegeFleet(allyFleet, {
        team: 'player',
        role: isDefense ? 'siege_defender' : 'siege_attacker',
        colors: allyColors,
        anchorX: playerAnchorX,
        anchorY: playerAnchorY,
        angle: playerAngle,
        isEnemy: false,
        namePrefix: isDefense ? 'WARDEN' : 'STRIKER',
        idPrefix: 'siege_ally'
      });

      spawnSiegeFleet(enemyFleet, {
        team: 'enemy',
        role: isDefense ? 'siege_attacker' : 'siege_defender',
        colors: enemyColors,
        anchorX: enemyAnchorX,
        anchorY: enemyAnchorY,
        angle: enemyAngle,
        isEnemy: true,
        namePrefix: isDefense ? 'SIEGE' : 'GARRISON',
        idPrefix: 'siege_enemy'
      });

      // Keep ships cleanly separated from each other and from the Fortress Bastion
      const separateShips = () => {
        const ships = this.world.ships;
        for (let pass = 0; pass < 6; pass++) {
          for (let i = 0; i < ships.length; i++) {
            const a = ships[i];
            const ra = a.body.radius || 24;
            for (let j = i + 1; j < ships.length; j++) {
              const b = ships[j];
              const rb = b.body.radius || 24;
              const dx = b.body.x - a.body.x;
              const dy = b.body.y - a.body.y;
              const d = Math.hypot(dx, dy);
              const minD = ra + rb + 78;
              if (d < minD) {
                const nx = d > 1e-4 ? dx / d : b.team === 'enemy' ? 1 : -1;
                const ny = d > 1e-4 ? dy / d : j % 2 === 0 ? -1 : 1;
                const push = minD - d;
                const aFixed = a.isOrbitalBase || a.isPlayer;
                const bFixed = b.isOrbitalBase || b.isPlayer;
                if (aFixed && !bFixed) {
                  b.body.x += nx * push;
                  b.body.y += ny * push;
                } else if (bFixed && !aFixed) {
                  a.body.x -= nx * push;
                  a.body.y -= ny * push;
                } else if (!aFixed && !bFixed) {
                  a.body.x -= nx * push * 0.5;
                  a.body.y -= ny * push * 0.5;
                  b.body.x += nx * push * 0.5;
                  b.body.y += ny * push * 0.5;
                }
              }
            }
          }
        }
      };
      separateShips();

      const spawnZones = [
        { x: bx, y: by, clearRadius: 360 },
        { x: playerAnchorX, y: playerAnchorY, clearRadius: 380 },
        { x: enemyAnchorX, y: enemyAnchorY, clearRadius: 380 }
      ];
      for (let i = 0; i < this.world.ships.length; i++) {
        const sh = this.world.ships[i];
        spawnZones.push({
          x: sh.body.x,
          y: sh.body.y,
          clearRadius: (sh.body.radius || 30) + 210
        });
      }

      if (planet) {
        // Push any mobile ship safely above the atmosphere before orbital drift
        for (let i = 0; i < this.world.ships.length; i++) {
          const sh = this.world.ships[i];
          if (sh.isOrbitalBase) continue;
          const dx = sh.body.x - planet.x;
          const dy = sh.body.y - planet.y;
          const d = Math.hypot(dx, dy);
          const minD = (planet.atmosphereRadius || 3480) + (sh.body.radius || 24) + 280;
          if (d < minD) {
            const ang = d > 1 ? Math.atan2(dy, dx) : -Math.PI * 0.5;
            sh.body.x = planet.x + Math.cos(ang) * minD;
            sh.body.y = planet.y + Math.sin(ang) * minD;
          }
        }
        separateShips();
        this._applyInitialOrbitalDrift(this.world.ships, planet, 76);
        this._spawnOrbitalBases(planet, { isSiege: true, spawnZones });
        if (HB.AsteroidFieldGenerator && HB.AsteroidFieldGenerator.generateOrbitalRing) {
          this.world.asteroids = HB.AsteroidFieldGenerator.generateOrbitalRing(planet, { spawnZones });
        }
      } else if (this.arenaMode === 'asteroids' && HB.AsteroidFieldGenerator) {
        this.world.asteroids = HB.AsteroidFieldGenerator.generateSkirmishField({ spawnZones });
        for (let sIdx = 0; sIdx < this.world.ships.length; sIdx++) {
          const sh = this.world.ships[sIdx];
          if (!sh || sh.isOrbitalBase) continue;
          const shRad = sh.body.radius || 24;
          for (let pass = 0; pass < 3; pass++) {
            for (let aIdx = 0; aIdx < this.world.asteroids.length; aIdx++) {
              const ast = this.world.asteroids[aIdx];
              if (!ast || !ast.alive) continue;
              const dx = sh.body.x - ast.body.x;
              const dy = sh.body.y - ast.body.y;
              const d = Math.hypot(dx, dy);
              const minD = ast.radius + shRad + 70;
              if (d < minD) {
                const pushAng = d > 1 ? Math.atan2(dy, dx) : 0;
                sh.body.x = ast.body.x + Math.cos(pushAng) * minD;
                sh.body.y = ast.body.y + Math.sin(pushAng) * minD;
              }
            }
          }
        }
        separateShips();
      }

      this.world.siege = {
        active: true,
        side: isDefense ? 'defense' : 'offense',
        durationPreset: this.siegeDuration,
        bastion,
        bastionTeam,
        timeTotal,
        timeRemaining: timeTotal,
        deorbitAlerted: false
      };

      return player;
    }

    /** Advance Orbital Siege timer and crippled Bastion station-keeping alerts */
    _updateSiege(dt) {
      const s = this.world.siege;
      if (!s || !s.active) return;
      s.timeRemaining = Math.max(0, s.timeRemaining - dt);

      const b = s.bastion;
      if (b && b.alive && b.orbitalRail && b.orbitalRail.failed && !s.deorbitAlerted) {
        s.deorbitAlerted = true;
        const msg = b.orbitalRail.planet
          ? 'STATION-KEEPING LOST · DE-ORBITING!'
          : 'BASTION SHIELDS FAILED!';
        this.effects.spawnCallout(b.body.x, b.body.y - 68, msg, '#ff7043', 1.32);
        this.camera.addShake(0.45);
      }
    }

    /** Build detailed Victory/Defeat summary for Orbital Siege missions */
    _buildSiegeOutcome(won) {
      const s = this.world.siege;
      if (!s) return null;
      const b = s.bastion;
      const hullPct = b && b.alive ? Math.max(1, Math.round((b.hull / b.maxHull) * 100)) : 0;
      const remSec = Math.max(0, Math.ceil(s.timeRemaining || 0));
      const mins = Math.floor(remSec / 60);
      const secs = remSec % 60;
      const timeStr = `${mins}:${secs < 10 ? '0' : ''}${secs}`;
      const playerAlive = this.world.player && this.world.player.alive;

      if (!playerAlive) {
        return {
          eyebrow: s.side === 'defense' ? 'COMMANDER LOST' : 'ASSAULT FLAGSHIP LOST',
          heading: 'DEFEAT',
          summary: `Your flagship was destroyed. Bastion integrity: ${hullPct}% · Clock remaining: ${timeStr}.`
        };
      }

      if (s.side === 'defense') {
        if (won) {
          const byTimer = remSec <= 0;
          return {
            eyebrow: byTimer ? 'BASTION HELD · SIEGE BROKEN' : 'SIEGE FLEET ANNIHILATED',
            heading: 'VICTORY',
            summary: byTimer
              ? `${b.name} survived the assault with ${hullPct}% hull integrity.`
              : `All hostile siege ships destroyed with ${timeStr} left on the clock (${b.name} at ${hullPct}% hull).`
          };
        }
        return {
          eyebrow: 'FORTRESS BASTION LOST',
          heading: 'DEFEAT',
          summary: `${b ? b.name : 'Citadel Aegis'} was destroyed with ${timeStr} remaining in the siege.`
        };
      }

      // OFFENSE · SIEGE
      if (won) {
        return {
          eyebrow: 'FORTRESS BASTION DESTROYED',
          heading: 'VICTORY',
          summary: `${b ? b.name : 'Iron Bastion'} neutralized with ${timeStr} to spare!`
        };
      }
      return {
        eyebrow: 'SIEGE TIMER EXPIRED',
        heading: 'DEFEAT',
        summary: `${b ? b.name : 'Iron Bastion'} held out at ${hullPct}% hull integrity when reinforcements arrived.`
      };
    }

    /** Build detailed Victory/Defeat summary for Convoy Escort missions */
    _buildConvoyOutcome(won) {
      const c = this.world.convoy;
      if (!c) return null;
      const raidScore = c.attackerScore;
      const saved = c.freightersSafe;
      const playerAlive = this.world.player && this.world.player.alive;

      if (!playerAlive) {
        return {
          eyebrow: c.side === 'raid' ? 'RAIDER DESTROYED' : 'ESCORT DESTROYED',
          heading: 'DEFEAT',
          summary: `Your ship was lost. RAID SCORE: ${raidScore} / 3 Freighters Destroyed · ${saved} / 3 Docked Safe.`
        };
      }

      if (c.side === 'raid') {
        if (raidScore >= 3) {
          return {
            eyebrow: 'TOTAL RAID VICTORY (3 / 3)',
            heading: 'VICTORY',
            summary: `All 3 Convoy Freighters destroyed! RAID SCORE: 3 / 3 FREIGHTERS DESTROYED.`
          };
        }
        if (raidScore === 2) {
          return {
            eyebrow: 'PARTIAL RAID VICTORY (2 / 3)',
            heading: 'VICTORY',
            summary: `Convoy crippled! RAID SCORE: 2 / 3 FREIGHTERS DESTROYED · 1 / 3 Escaped to Starbase.`
          };
        }
        return {
          eyebrow: `CONVOY ESCAPED (${raidScore} / 3)`,
          heading: 'DEFEAT',
          summary: `The convoy reached the Starbase sanctuary. RAID SCORE: ${raidScore} / 3 DESTROYED · ${saved} / 3 Docked Safe.`
        };
      }

      // ESCORT side
      if (won) {
        return {
          eyebrow: saved === 3 ? 'PERFECT ESCORT (3 / 3 SAVED)' : `CONVOY SAVED (${saved} / 3 DOCKED)`,
          heading: 'VICTORY',
          summary: `CONVOY SAVED: ${saved} / 3 DOCKED SAFE · RAID SCORE: ${raidScore} / 3.`
        };
      }
      return {
        eyebrow: 'CONVOY WIPED OUT',
        heading: 'DEFEAT',
        summary: `All 3 Freighters were lost before reaching the Starbase. RAID SCORE: ${raidScore} / 3.`
      };
    }

    /** Advance Convoy docking, progress telemetry, Starbase defense turrets, and Escort Raider waves */
    _updateConvoy(dt) {
      const convoy = this.world.convoy;
      if (!convoy || !convoy.active) return;

      const sb = convoy.starbase;
      const ships = this.world.ships;

      // 1. Check Freighter docking into Friendly Starbase safety perimeter (260m)
      let maxProgress = 0;
      let anyAliveFreighter = false;
      let leadDistToBase = Infinity;

      for (let i = 0; i < convoy.freighters.length; i++) {
        const f = convoy.freighters[i];
        if (!f) continue;
        if (!f.alive) {
          if (f.dockedSafe) maxProgress = Math.max(maxProgress, 1);
          continue;
        }
        anyAliveFreighter = true;
        const distToBase = HB.Math.dist(f.body.x, f.body.y, sb.x, sb.y);
        if (distToBase < leadDistToBase) {
          leadDistToBase = distToBase;
        }
        if (distToBase <= sb.safetyRadius) {
          f.dockedSafe = true;
          f.alive = false;
          f._convoyResolved = true;
          f.convoyStatus = 'SAFE';
          convoy.freightersSafe += 1;
          this.effects.spawnDockWarpFlash(f.body.x, f.body.y);
          this.effects.spawnCallout(f.body.x, f.body.y, 'DOCKED SAFE!', '#52e5b7', 1.25);
          this.audio.playDockSafe(f.body.x, f.body.y, this.camera);
          maxProgress = 1;
        } else {
          const p = this._computeConvoyPointProgress(convoy, f.body.x, f.body.y);
          if (p > maxProgress) maxProgress = p;
        }
      }

      convoy.finalApproach = Boolean(anyAliveFreighter && leadDistToBase < sb.safetyRadius + 420);
      convoy.progress = anyAliveFreighter ? maxProgress : convoy.freightersSafe > 0 ? 1 : convoy.progress;
      const remainingDist = Math.max(0, (1 - convoy.progress) * convoy.routeLength);
      convoy.estTimeRemaining = anyAliveFreighter
        ? remainingDist / Math.max(convoy.cruiseSpeed || 50, 1)
        : 0;

      // 2. Automated Starbase Defense Turrets (2 turrets, 520m range vs Raiders near the Starbase!)
      if (sb && sb.turrets) {
        const baseWeapon = HB.Data.getWeapon('ballistic_stream');
        for (let tIdx = 0; tIdx < sb.turrets.length; tIdx++) {
          const tur = sb.turrets[tIdx];
          tur.cooldown = Math.max(0, tur.cooldown - dt);
          const wx = sb.x + tur.localX;
          const wy = sb.y + tur.localY;

          let bestRaider = null;
          let bestDist = 520;
          for (let sIdx = 0; sIdx < ships.length; sIdx++) {
            const sh = ships[sIdx];
            if (!sh.alive || sh.team === sb.team) continue;
            const d = HB.Math.dist(wx, wy, sh.body.x, sh.body.y);
            if (d < bestDist) {
              bestDist = d;
              bestRaider = sh;
            }
          }

          if (bestRaider) {
            const leadT = HB.Math.clamp(bestDist / 580, 0, 0.9);
            const aimX = bestRaider.body.x + bestRaider.body.vx * leadT;
            const aimY = bestRaider.body.y + bestRaider.body.vy * leadT;
            const targetAngle = Math.atan2(aimY - wy, aimX - wx);
            const delta = HB.Math.angleDelta(tur.angle, targetAngle);
            tur.angle = HB.Math.normalizeAngle(tur.angle + HB.Math.clamp(delta, -3.5 * dt, 3.5 * dt));

            if (tur.cooldown <= 0 && Math.abs(delta) < 0.28) {
              tur.cooldown = 0.72;
              const proj = new HB.Projectile({
                owner: null,
                team: sb.team,
                weapon: baseWeapon,
                target: null,
                x: wx + Math.cos(tur.angle) * 20,
                y: wy + Math.sin(tur.angle) * 20,
                angle: tur.angle,
                inheritVx: 0,
                inheritVy: 0
              });
              this.world.projectiles.push(proj);
              this.effects.spawnMuzzleFlash(wx + Math.cos(tur.angle) * 20, wy + Math.sin(tur.angle) * 20, tur.angle, '#52e5b7', 12);
              this.audio.playWeaponFire(baseWeapon, 1.5, wx, wy, this.camera);
            }
          }
        }
      }

      // 3. Staggered Raider Ambush Waves (in ESCORT mode)
      if (convoy.side === 'escort' && anyAliveFreighter && !convoy.finalApproach) {
        const curTimer =
          convoy.nextWaveTimer !== undefined ? convoy.nextWaveTimer : convoy.waveTimer || 0;
        const nextVal = curTimer - dt;
        convoy.nextWaveTimer = nextVal;
        convoy.waveTimer = nextVal;
        if (convoy.nextWaveTimer <= 0) {
          let aliveEnemies = 0;
          for (let i = 0; i < ships.length; i++) {
            if (ships[i].team === 'enemy' && ships[i].alive) aliveEnemies++;
          }
          if (aliveEnemies < 4) {
            const enemyColors = {
              hull: '#e8d8d8',
              trim: '#ef5350',
              engine: '#ff8a4c',
              shield: '#f07167'
            };
            this._spawnConvoyRaiderWave(convoy, enemyColors, false);
            convoy.nextWaveTimer = 56;
            convoy.waveTimer = 56;
          } else {
            convoy.nextWaveTimer = 10;
            convoy.waveTimer = 10;
          }
        }
      }
    }

    _initMatchEntities() {
      this.effects.clear();
      this.world.projectiles.length = 0;
      this.world.vortices.length = 0;
      if (this.world.plasmaClouds) this.world.plasmaClouds.length = 0;
      else this.world.plasmaClouds = [];
      if (this.world.decoys) this.world.decoys.length = 0;
      else this.world.decoys = [];
      if (this.world.tractorBeams) this.world.tractorBeams.length = 0;
      else this.world.tractorBeams = [];
      if (this.world.ppdVolleys) this.world.ppdVolleys.length = 0;
      else this.world.ppdVolleys = [];
      if (this.world.ppdWaves) this.world.ppdWaves.length = 0;
      else this.world.ppdWaves = [];
      this.world.ships.length = 0;
      this.world.ais.length = 0;
      this.world.asteroids = [];
      this.world.planets = [];
      this.world.gravitySources = [];
      this.world.convoy = null;
      this.world.siege = null;
      this.world.survival = null;
      this.matchStats = this._createEmptyStats();
      this.endDelayTimer = 0;
      this.playerShieldToggled = false;
      this.mouseLeftDown = false;
      this.mouseRightDown = false;
      this.lockedTargetId = null;
      this.world.lockedTarget = null;
      this.world.fleetOrder = 'escort';
      this.world.tacticalPaused = false;
      this.world.showTacticalArcs = this.showTacticalArcs;

      this.world.gameMode = this.gameMode;
      this.world.arenaMode = this.arenaMode;
      this.world.convoyArena = this.convoyArena;
      this.world.playerFaction = this.playerFaction;
      this.world.enemyFaction = this.enemyFaction;
      this.world.unionPresence = this.unionPresence;
      this.world.unionPlatform = null;
      this.world.diplomacy = {
        unionHostileToPlayer: this.unionPresence === 'hostile',
        unionHostileToEnemy: this.unionPresence === 'hostile',
        unionWarnPlayer: false,
        unionWarnEnemy: false,
        playerPerimeterTimer: 0,
        enemyPerimeterTimer: 0,
        unionPerimeterRadius: 460
      };
      this.world.allyAiDifficulty = this.allyAiDifficulty;
      this.world.enemyAiDifficulty = this.enemyAiDifficulty;
      this.world.aiDifficulty = this.enemyAiDifficulty;

      const pFac = HB.Factions ? HB.Factions.getFaction(this.playerFaction) : null;
      const eFac = HB.Factions ? HB.Factions.getFaction(this.enemyFaction) : null;
      const pCols = (pFac && pFac.colors) || {};
      const eCols = (eFac && eFac.colors) || {};
      const playerColors = {
        hull: '#dce8f5',
        trim: pCols.accent || '#4cc9f0',
        engine: pCols.engine || '#38bdf8',
        boost: pCols.boost || '#ffd166',
        shield: pCols.shield || '#38bdf8'
      };
      const allyColors = {
        hull: '#cfe6f5',
        trim: pCols.secondary || '#52e5b7',
        engine: pCols.engine || '#52e5b7',
        boost: pCols.boost || '#ffd166',
        shield: pCols.shield || '#52e5b7'
      };
      const enemyColors = {
        hull: '#e8d8d8',
        trim: eCols.accent || '#ef5350',
        engine: eCols.engine || '#f59e0b',
        boost: eCols.boost || '#fde047',
        shield: eCols.shield || '#f59e0b'
      };

      let player;
      let defaultZoom = 1.0;

      if (this.gameMode === 'convoy') {
        this.world.matchupMode = `convoy_${this.convoySide}`;
        player = this._initConvoyMission(playerColors, allyColors, enemyColors);
        defaultZoom =
          this.convoyHull === 'frigate_mk1'
            ? 0.26
            : this.convoyHull === 'corvette_mk1'
              ? 0.48
              : this.convoyHull === 'bomber_mk1'
                ? 0.84
                : 1.00;
      } else if (this.gameMode === 'siege') {
        this.world.matchupMode = `siege_${this.siegeSide}`;
        player = this._initSiegeMission(playerColors, allyColors, enemyColors);
        defaultZoom =
          this.arenaMode === 'planet'
            ? this.playerShipClass === 'cruiser_mk1'
              ? 0.13
              : this.playerShipClass === 'destroyer_mk1'
                ? 0.17
                : this.playerShipClass === 'frigate_mk1'
                  ? 0.23
                  : this.playerShipClass === 'corvette_mk1'
                    ? 0.43
                    : this.playerShipClass === 'bomber_mk1'
                      ? 0.78
                      : 0.95
            : this.playerShipClass === 'cruiser_mk1'
              ? 0.15
              : this.playerShipClass === 'destroyer_mk1'
                ? 0.19
                : this.playerShipClass === 'frigate_mk1'
                  ? 0.26
                  : this.playerShipClass === 'corvette_mk1'
                    ? 0.48
                    : this.playerShipClass === 'bomber_mk1'
                      ? 0.84
                      : 1.02;
      } else if (this.gameMode === 'survival') {
        this.world.matchupMode = `survival_${this.survivalMode}`;
        player = this._initSurvivalMission(playerColors, allyColors, enemyColors);
        defaultZoom =
          this.arenaMode === 'planet'
            ? this.playerShipClass === 'cruiser_mk1'
              ? 0.13
              : this.playerShipClass === 'destroyer_mk1'
                ? 0.17
                : this.playerShipClass === 'frigate_mk1'
                  ? 0.23
                  : this.playerShipClass === 'corvette_mk1'
                    ? 0.43
                    : this.playerShipClass === 'bomber_mk1'
                      ? 0.78
                      : 0.95
            : this.playerShipClass === 'cruiser_mk1'
              ? 0.15
              : this.playerShipClass === 'destroyer_mk1'
                ? 0.19
                : this.playerShipClass === 'frigate_mk1'
                  ? 0.26
                  : this.playerShipClass === 'corvette_mk1'
                    ? 0.48
                    : this.playerShipClass === 'bomber_mk1'
                      ? 0.84
                      : 1.02;
      } else {
        const playerClass = normalizeShipClassId(this.playerShipClass);
        const allyFleet = normalizeFleetMap(this.allyFleet, ALLY_FLEET_MAX, false);
        const enemyFleet = normalizeFleetMap(this.enemyFleet, ENEMY_FLEET_MAX, true, 'corvette_mk1');

        this.playerShipClass = playerClass;
        this.allyFleet = allyFleet;
        this.enemyFleet = enemyFleet;
        this.world.matchupMode = this.matchupMode;

        defaultZoom =
          playerClass === 'cruiser_mk1'
            ? 0.15
            : playerClass === 'destroyer_mk1'
              ? 0.19
              : playerClass === 'frigate_mk1'
                ? 0.26
                : playerClass === 'corvette_mk1'
                  ? 0.48
                  : playerClass === 'bomber_mk1'
                    ? 0.85
                    : 1.05;

        const playerDef = HB.Data.getShipDef(playerClass);
        const enemyPrimaryDef = HB.Data.getShipDef(getPrimaryEnemyClass(enemyFleet));
        const hasAnyCruiser =
          playerClass === 'cruiser_mk1' ||
          (allyFleet.cruiser_mk1 || 0) > 0 ||
          (enemyFleet.cruiser_mk1 || 0) > 0;
        const hasAnyDestroyer =
          playerClass === 'destroyer_mk1' ||
          (allyFleet.destroyer_mk1 || 0) > 0 ||
          (enemyFleet.destroyer_mk1 || 0) > 0;
        const hasAnyFrigate =
          playerClass === 'frigate_mk1' ||
          allyFleet.frigate_mk1 > 0 ||
          enemyFleet.frigate_mk1 > 0;
        const hasAnyCorvette =
          playerClass === 'corvette_mk1' ||
          allyFleet.corvette_mk1 > 0 ||
          enemyFleet.corvette_mk1 > 0;
        const maxScale = hasAnyCruiser
          ? 9
          : hasAnyDestroyer
            ? 7
            : hasAnyFrigate
              ? 6
              : hasAnyCorvette
                ? 3
                : 1;

        // Tactical lead-up:
        // - Campaign missions start enemies on PATROL ~11.2km out for a 20s+ tactical approach + arrival story beat
        // - Skirmish sandbox uses ~12-16s head-on max-thrust closing time scaled cleanly for 1800px Cruisers
        const closingSpeed =
          ((playerDef && playerDef.maxCruiseSpeed) || 350) +
          ((enemyPrimaryDef && enemyPrimaryDef.maxCruiseSpeed) || 350);
        const baseX = this.campaignActive
          ? Math.round(HB.Math.clamp(closingSpeed * 7.8 + 750, 3200, 5600))
          : Math.round(
              HB.Math.clamp(
                closingSpeed * 6.0 + (hasAnyCruiser ? 2200 : hasAnyDestroyer ? 1150 : hasAnyFrigate ? 750 : 350),
                2400,
                5200
              )
            );

        // 1. Spawn Player Flagship on the left facing East (angle 0)
        player = this._createPlayerShip(playerClass, -baseX, 0, 0, playerColors);
        this.world.ships.push(player);

        const playerRad = playerDef.radius || 24;

        // 2. Spawn ALL Allied Escort Ships from this.allyFleet (Cruisers, Destroyers, Frigates, Corvettes, Bombers, Fighters)
        const pShipNames = (pFac && pFac.shipNames) || {};
        const eShipNames = (eFac && eFac.shipNames) || {};
        const allyCruisName = (pShipNames.cruiser_mk1 || 'SOVEREIGN').toUpperCase();
        const allyDestName = (pShipNames.destroyer_mk1 || 'VALKYRIE').toUpperCase();
        const allyFrigName = (pShipNames.frigate_mk1 || 'AEGIS').toUpperCase();
        const allyCorvName = (pShipNames.corvette_mk1 || 'VANGUARD').toUpperCase();
        const allyBombName = (pShipNames.bomber_mk1 || 'HARRIER').toUpperCase();
        const allyFightName = (pShipNames.fighter_mk1 || 'WINGMAN').toUpperCase();
        const enemyCruisName = (eShipNames.cruiser_mk1 || 'IMPERATOR').toUpperCase();
        const enemyDestName = (eShipNames.destroyer_mk1 || 'VINDICATOR').toUpperCase();
        const enemyFrigName = (eShipNames.frigate_mk1 || 'REGENT').toUpperCase();
        const enemyCorvName = (eShipNames.corvette_mk1 || 'SIGNET').toUpperCase();
        const enemyBombName = (eShipNames.bomber_mk1 || 'HALBERD').toUpperCase();
        const enemyFightName = (eShipNames.fighter_mk1 || 'SCEPTRE').toUpperCase();

        const playerClear = Math.max(
          playerRad + 65,
          ((player.def && player.def.shieldRadius) || playerRad) + 55
        );

        // 2a0. Allied Cruisers (0..1) heavy capital line anchor
        const allyCruisPresets = ['line_breaker', 'lance_command'];
        const allyCruisDef = HB.Data.getShipDef('cruiser_mk1');
        const allyCruisRad = (allyCruisDef && (allyCruisDef.shieldRadius || allyCruisDef.radius)) || 380;
        for (let i = 0; i < (allyFleet.cruiser_mk1 || 0); i++) {
          const pId = allyCruisPresets[i % allyCruisPresets.length];
          const pDef = HB.Data.CRUISER_PRESETS && HB.Data.CRUISER_PRESETS[pId];
          const allyCruis = new HB.Ship({
            id: `ally_cruiser_${i + 1}`,
            name: `${allyCruisName}-A${i + 1}`,
            team: 'player',
            factionId: this.playerFaction,
            diplomacy: this.world.diplomacy,
            isPlayer: false,
            shipDefId: 'cruiser_mk1',
            mountConfigs: HB.Data.cloneCruiserPresetMounts(pId),
            autoSafetyFloor: 0.25,
            subsystems: pDef
              ? Object.assign({}, pDef.subsystems)
              : { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'heavy' },
            x: -baseX - (playerClear + allyCruisRad + 120),
            y: i === 0 ? -(playerClear + allyCruisRad + 40) : (playerClear + allyCruisRad + 40),
            angle: 0,
            colors: allyColors
          });
          this.world.ships.push(allyCruis);
          this.world.ais.push(this._createAI(allyCruis));
        }

        // 2a1. Allied Destroyers (0..1) stealth capital hunter wing
        const allyDestPresets = ['ghost_sub', 'rail_lancer'];
        const allyDestDef = HB.Data.getShipDef('destroyer_mk1');
        const allyDestRad = (allyDestDef && (allyDestDef.shieldRadius || allyDestDef.radius)) || 240;
        for (let i = 0; i < (allyFleet.destroyer_mk1 || 0); i++) {
          const pId = allyDestPresets[i % allyDestPresets.length];
          const pDef = HB.Data.DESTROYER_PRESETS && HB.Data.DESTROYER_PRESETS[pId];
          const allyDest = new HB.Ship({
            id: `ally_destroyer_${i + 1}`,
            name: `${allyDestName}-A${i + 1}`,
            team: 'player',
            factionId: this.playerFaction,
            diplomacy: this.world.diplomacy,
            isPlayer: false,
            shipDefId: 'destroyer_mk1',
            mountConfigs: HB.Data.cloneDestroyerPresetMounts(pId),
            autoSafetyFloor: 0.25,
            subsystems: pDef
              ? Object.assign({}, pDef.subsystems)
              : { reactor: 'balanced', engine: 'high_speed', shield: 'standard', armor: 'standard' },
            x: -baseX - (playerClear + allyDestRad + 95),
            y: i === 0 ? (playerClear + allyDestRad + 35) : -(playerClear + allyDestRad + 35),
            angle: 0,
            colors: allyColors
          });
          this.world.ships.push(allyDest);
          this.world.ais.push(this._createAI(allyDest));
        }

        // 2a. Allied Frigates (0..1) staggered flank-astern support (off-axis so faster frigates never clip flagship stern)
        const allyFrigPresets = ['lance_escort', 'broadside_brawler'];
        const allyFrigDef = HB.Data.getShipDef('frigate_mk1');
        const allyFrigRad = (allyFrigDef && (allyFrigDef.shieldRadius || allyFrigDef.radius)) || 178;
        for (let i = 0; i < allyFleet.frigate_mk1; i++) {
          const pId = allyFrigPresets[i % allyFrigPresets.length];
          const pDef = HB.Data.FRIGATE_PRESETS && HB.Data.FRIGATE_PRESETS[pId];
          const allyFrig = new HB.Ship({
            id: `ally_frigate_${i + 1}`,
            name: `${allyFrigName}-A${i + 1}`,
            team: 'player',
            factionId: this.playerFaction,
            diplomacy: this.world.diplomacy,
            isPlayer: false,
            shipDefId: 'frigate_mk1',
            mountConfigs: HB.Data.cloneFrigatePresetMounts(pId),
            autoSafetyFloor: 0.25,
            subsystems: pDef
              ? Object.assign({}, pDef.subsystems)
              : { reactor: 'balanced', engine: 'balanced', shield: 'wide_arc', armor: 'heavy' },
            x: -baseX - (playerClear + allyFrigRad + 85),
            y: i === 0 ? -(playerClear + allyFrigRad + 35) : (i % 2 === 1 ? (playerClear + allyFrigRad + 35) : -(playerClear + allyFrigRad * 2 + 120)),
            angle: 0,
            colors: allyColors
          });
          this.world.ships.push(allyFrig);
          this.world.ais.push(this._createAI(allyFrig));
        }

        // 2b. Allied Corvettes (0..2) flanking upper/lower mid-line
        const allyCorvPresets = ['escort_flak', 'lance_rotary'];
        const allyCorvY = Math.max(260, playerClear + 175);
        const allyCorvX = -baseX - Math.max(145, playerClear * 0.45);
        for (let i = 0; i < allyFleet.corvette_mk1; i++) {
          const pId = allyCorvPresets[i % allyCorvPresets.length];
          const pDef = HB.Data.CORVETTE_PRESETS && HB.Data.CORVETTE_PRESETS[pId];
          const sideSign = i % 2 === 0 ? -1 : 1;
          const allyCorv = new HB.Ship({
            id: `ally_corvette_${i + 1}`,
            name: `${allyCorvName}-A${i + 1}`,
            team: 'player',
            factionId: this.playerFaction,
            diplomacy: this.world.diplomacy,
            isPlayer: false,
            shipDefId: 'corvette_mk1',
            mountConfigs: HB.Data.cloneCorvettePresetMounts(pId),
            autoSafetyFloor: 0.25,
            subsystems: pDef
              ? Object.assign({}, pDef.subsystems)
              : { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'standard' },
            x: allyCorvX,
            y: sideSign * allyCorvY,
            angle: 0,
            colors: allyColors
          });
          this.world.ships.push(allyCorv);
          this.world.ais.push(this._createAI(allyCorv));
        }

        // 2b2. Allied Strike Bombers (0..3) in heavy strike echelon behind flanks
        const allyBomberPresets = ['torpedo_striker', 'shield_breaker', 'salvo_carpet'];
        for (let i = 0; i < (allyFleet.bomber_mk1 || 0); i++) {
          const pId = allyBomberPresets[i % allyBomberPresets.length];
          const pDef = HB.Data.BOMBER_PRESETS && HB.Data.BOMBER_PRESETS[pId];
          const sideSign = i % 2 === 0 ? -1 : 1;
          const tier = Math.floor(i / 2);
          const allyBomb = new HB.Ship({
            id: `ally_bomber_${i + 1}`,
            name: `${allyBombName}-B${i + 1}`,
            team: 'player',
            factionId: this.playerFaction,
            diplomacy: this.world.diplomacy,
            isPlayer: false,
            shipDefId: 'bomber_mk1',
            mountConfigs: HB.Data.cloneBomberPresetMounts ? HB.Data.cloneBomberPresetMounts(pId) : undefined,
            autoSafetyFloor: 0.25,
            subsystems: pDef
              ? Object.assign({}, pDef.subsystems)
              : { reactor: 'high_capacity', engine: 'high_speed', armor: 'heavy' },
            x: -baseX - Math.max(95, playerClear * 0.3) - tier * 110,
            y: sideSign * (Math.max(195, playerClear + 105) + tier * 130),
            angle: 0,
            colors: allyColors
          });
          this.world.ships.push(allyBomb);
          this.world.ais.push(this._createAI(allyBomb));
        }

        // 2c. Allied Fighters (0..4) in crisp staggered wingman echelon
        const allyFighterTemplates = [
          {
            weapons: ['ballistic_stream', 'swarm_missile'],
            subsystems: { reactor: 'fast_recharge', engine: 'agile', armor: 'standard' }
          },
          {
            weapons: ['ballistic_stream', 'dumbfire_rocket'],
            subsystems: { reactor: 'balanced', engine: 'high_speed', armor: 'standard' }
          },
          {
            weapons: ['shrapnel_cone', 'dumbfire_rocket'],
            subsystems: { reactor: 'high_capacity', engine: 'agile', armor: 'heavy' }
          },
          {
            weapons: ['shrapnel_cone', 'swarm_missile'],
            subsystems: { reactor: 'fast_recharge', engine: 'high_speed', armor: 'standard' }
          }
        ];
        const fLatBase = Math.max(150, playerClear + 75);
        const allyFighterSlots = [
          { x: -baseX + Math.min(80, playerRad * 0.3), y: -fLatBase },
          { x: -baseX + Math.min(80, playerRad * 0.3), y: fLatBase },
          { x: -baseX - Math.max(145, playerClear * 0.5), y: -(fLatBase + 150) },
          { x: -baseX - Math.max(145, playerClear * 0.5), y: fLatBase + 150 }
        ];
        for (let i = 0; i < allyFleet.fighter_mk1; i++) {
          const tpl = allyFighterTemplates[i % allyFighterTemplates.length];
          const slot = allyFighterSlots[i] || { x: -baseX - 240, y: (i % 2 === 0 ? -1 : 1) * 380 };
          const wing = new HB.Ship({
            id: `ally_wing_${i + 1}`,
            name: `${allyFightName}-A${i + 1}`,
            team: 'player',
            factionId: this.playerFaction,
            diplomacy: this.world.diplomacy,
            isPlayer: false,
            shipDefId: 'fighter_mk1',
            weaponLoadout: tpl.weapons.slice(),
            subsystems: Object.assign({}, tpl.subsystems),
            x: slot.x,
            y: slot.y,
            angle: 0,
            colors: allyColors
          });
          this.world.ships.push(wing);
          this.world.ais.push(this._createAI(wing));
        }

        // 3. Spawn ALL Enemy Ships from this.enemyFleet in tiered battle formation facing West (Math.PI)
        const nEnemyCruis = enemyFleet.cruiser_mk1 || 0;
        const nEnemyDest = enemyFleet.destroyer_mk1 || 0;
        const nEnemyFrig = enemyFleet.frigate_mk1;
        const nEnemyCorv = enemyFleet.corvette_mk1;
        const nEnemyBomb = enemyFleet.bomber_mk1 || 0;
        const nEnemyFight = enemyFleet.fighter_mk1;
        const totalEnemies =
          nEnemyCruis + nEnemyDest + nEnemyFrig + nEnemyCorv + nEnemyBomb + nEnemyFight;
        const hasEnemyWarships =
          nEnemyCruis > 0 || nEnemyDest > 0 || nEnemyFrig > 0 || nEnemyCorv > 0;

        // 3a0. Enemy Cruisers (0..2) — Heavy Capital Line Anchor
        if (nEnemyCruis > 0) {
          const cruisX =
            baseX + (nEnemyDest > 0 || nEnemyFrig > 0 || nEnemyCorv > 0 || nEnemyFight > 0 ? 1150 : 0);
          const cruisPositions =
            nEnemyCruis === 1
              ? [{ x: cruisX, y: 0 }]
              : [
                  { x: cruisX, y: -1020 },
                  { x: cruisX, y: 1020 }
                ];
          for (let i = 0; i < cruisPositions.length; i++) {
            const pos = cruisPositions[i];
            const eBuild = this._resolveEnemyCruiserBuild(i);
            const enemyShip = new HB.Ship({
              id: nEnemyCruis === 1 ? 'enemy_cruiser' : `enemy_cruiser_${i + 1}`,
              name: nEnemyCruis === 1 ? `${enemyCruisName}-01` : `${enemyCruisName}-0${i + 1}`,
              team: 'enemy',
              factionId: this.enemyFaction,
              diplomacy: this.world.diplomacy,
              isPlayer: false,
              shipDefId: 'cruiser_mk1',
              mountConfigs: eBuild.mountConfigs,
              autoSafetyFloor: 0.25,
              subsystems: eBuild.subsystems,
              x: pos.x,
              y: pos.y,
              angle: Math.PI,
              colors: enemyColors
            });
            this.world.ships.push(enemyShip);
            this.world.ais.push(this._createAI(enemyShip));
          }
        }

        // 3a1. Enemy Destroyers (0..2) — Twin-Prow Stealth Hunters
        if (nEnemyDest > 0) {
          const destX =
            baseX + (nEnemyCruis > 0 ? -360 : nEnemyFrig > 0 || nEnemyCorv > 0 || nEnemyFight > 0 ? 440 : 0);
          const destPositions =
            nEnemyDest === 1
              ? [{ x: destX, y: 0 }]
              : [
                  { x: destX, y: -620 },
                  { x: destX, y: 620 }
                ];
          for (let i = 0; i < destPositions.length; i++) {
            const pos = destPositions[i];
            const eBuild = this._resolveEnemyDestroyerBuild(i);
            const enemyShip = new HB.Ship({
              id: nEnemyDest === 1 ? 'enemy_destroyer' : `enemy_destroyer_${i + 1}`,
              name: nEnemyDest === 1 ? `${enemyDestName}-01` : `${enemyDestName}-0${i + 1}`,
              team: 'enemy',
              factionId: this.enemyFaction,
              diplomacy: this.world.diplomacy,
              isPlayer: false,
              shipDefId: 'destroyer_mk1',
              mountConfigs: eBuild.mountConfigs,
              autoSafetyFloor: 0.25,
              subsystems: eBuild.subsystems,
              x: pos.x,
              y: pos.y,
              angle: Math.PI,
              colors: enemyColors
            });
            this.world.ships.push(enemyShip);
            this.world.ais.push(this._createAI(enemyShip));
          }
        }

        // 3a. Enemy Frigates (0..3) — Anchor core / battle line
        if (nEnemyFrig > 0) {
          const frigX =
            baseX + (nEnemyCruis > 0 ? -90 : nEnemyDest > 0 ? 90 : nEnemyCorv > 0 || nEnemyFight > 0 ? 230 : 0);
          let frigPositions;
          if (nEnemyFrig === 1) {
            frigPositions = [{ x: frigX, y: 0 }];
          } else if (nEnemyFrig === 2) {
            frigPositions = [
              { x: frigX, y: -215 },
              { x: frigX, y: 215 }
            ];
          } else {
            frigPositions = [
              { x: frigX - 85, y: 0 },
              { x: frigX + 85, y: -295 },
              { x: frigX + 85, y: 295 }
            ];
          }
          for (let i = 0; i < frigPositions.length; i++) {
            const pos = frigPositions[i];
            const eBuild = this._resolveEnemyFrigateBuild(i);
            const enemyShip = new HB.Ship({
              id: nEnemyFrig === 1 ? 'enemy_frigate' : `enemy_frigate_${i + 1}`,
              name: nEnemyFrig === 1 ? `${enemyFrigName}-01` : `${enemyFrigName}-0${i + 1}`,
              team: 'enemy',
              factionId: this.enemyFaction,
              diplomacy: this.world.diplomacy,
              isPlayer: false,
              shipDefId: 'frigate_mk1',
              mountConfigs: eBuild.mountConfigs,
              autoSafetyFloor: 0.25,
              subsystems: eBuild.subsystems,
              x: pos.x,
              y: pos.y,
              angle: Math.PI,
              colors: enemyColors
            });
            this.world.ships.push(enemyShip);
            this.world.ais.push(this._createAI(enemyShip));
          }
        }

        // 3b. Enemy Corvettes (0..3) — Mid-line assault / flankers
        if (nEnemyCorv > 0) {
          const corvX = baseX + (nEnemyFrig > 0 ? -45 : nEnemyFight > 0 ? 85 : 0);
          let corvPositions;
          if (nEnemyCorv === 1) {
            corvPositions = [{ x: corvX, y: 0 }];
          } else if (nEnemyCorv === 2) {
            corvPositions = [
              { x: corvX, y: -165 },
              { x: corvX, y: 165 }
            ];
          } else {
            corvPositions = [
              { x: corvX - 75, y: 0 },
              { x: corvX + 70, y: -255 },
              { x: corvX + 70, y: 255 }
            ];
          }
          for (let i = 0; i < corvPositions.length; i++) {
            const pos = corvPositions[i];
            const eBuild = this._resolveEnemyCorvetteBuild(i);
            const enemyShip = new HB.Ship({
              id: nEnemyCorv === 1 ? 'enemy_corvette' : `enemy_corv_${i + 1}`,
              name: `${enemyCorvName}-0${i + 1}`,
              team: 'enemy',
              factionId: this.enemyFaction,
              diplomacy: this.world.diplomacy,
              isPlayer: false,
              shipDefId: 'corvette_mk1',
              mountConfigs: eBuild.mountConfigs,
              autoSafetyFloor: 0.25,
              subsystems: eBuild.subsystems,
              x: pos.x,
              y: pos.y,
              angle: Math.PI,
              colors: enemyColors
            });
            this.world.ships.push(enemyShip);
            this.world.ais.push(this._createAI(enemyShip));
          }
        }

        // 3b2. Enemy Strike Bombers (0..4) — Heavy strike wave behind vanguard screen
        if (nEnemyBomb > 0) {
          const bombPresets = ['torpedo_striker', 'shield_breaker', 'salvo_carpet', 'rail_breacher'];
          const bombX = baseX + (nEnemyFight > 0 ? 25 : -40);
          for (let i = 0; i < nEnemyBomb; i++) {
            const sideSign = i % 2 === 0 ? -1 : 1;
            const tier = Math.floor(i / 2);
            const pId = bombPresets[i % bombPresets.length];
            const pDef = HB.Data.BOMBER_PRESETS && HB.Data.BOMBER_PRESETS[pId];
            const enemyBomb = new HB.Ship({
              id: `enemy_bomber_${i + 1}`,
              name: `${enemyBombName}-0${i + 1}`,
              team: 'enemy',
              factionId: this.enemyFaction,
              diplomacy: this.world.diplomacy,
              isPlayer: false,
              shipDefId: 'bomber_mk1',
              mountConfigs: HB.Data.cloneBomberPresetMounts ? HB.Data.cloneBomberPresetMounts(pId) : undefined,
              autoSafetyFloor: 0.25,
              subsystems: pDef
                ? Object.assign({}, pDef.subsystems)
                : { reactor: 'high_capacity', engine: 'high_speed', armor: 'heavy' },
              x: bombX + tier * 105,
              y: nEnemyBomb === 1 ? 0 : sideSign * (135 + tier * 120),
              angle: Math.PI,
              colors: enemyColors
            });
            this.world.ships.push(enemyBomb);
            this.world.ais.push(this._createAI(enemyBomb));
          }
        }

        // 3c. Enemy Fighters (0..6) — Vanguard screen / flanking echelons
        if (nEnemyFight > 0) {
          const fightX = baseX - (hasEnemyWarships ? 210 : 0);
          const fightPositions = [];
          if (nEnemyFight === 1) {
            fightPositions.push({ x: fightX, y: 0 });
          } else if (nEnemyFight === 2) {
            fightPositions.push({ x: fightX, y: -100 }, { x: fightX, y: 100 });
          } else if (nEnemyFight === 3) {
            fightPositions.push(
              { x: fightX - 55, y: 0 },
              { x: fightX + 65, y: -150 },
              { x: fightX + 65, y: 150 }
            );
          } else {
            // 4..6 Fighters: crisp 2-rank staggered vanguard screen
            const frontCount = Math.ceil(nEnemyFight / 2);
            const rearCount = nEnemyFight - frontCount;
            const spacingY = 140;
            for (let i = 0; i < frontCount; i++) {
              const offset = (i - (frontCount - 1) * 0.5) * spacingY;
              fightPositions.push({ x: fightX - 55, y: offset });
            }
            for (let i = 0; i < rearCount; i++) {
              const offset = (i - (rearCount - 1) * 0.5) * spacingY;
              fightPositions.push({ x: fightX + 80, y: offset + (rearCount === frontCount ? 0 : 0) });
            }
          }
          for (let i = 0; i < fightPositions.length; i++) {
            const pos = fightPositions[i];
            const eBuild = this._resolveEnemyFighterBuild(i);
            const enemyShip = new HB.Ship({
              id: totalEnemies === 1 ? 'enemy_fighter' : `enemy_raider_${i + 1}`,
              name: `${enemyFightName}-0${i + 1}`,
              team: 'enemy',
              factionId: this.enemyFaction,
              diplomacy: this.world.diplomacy,
              isPlayer: false,
              shipDefId: 'fighter_mk1',
              weaponLoadout: eBuild.weapons,
              subsystems: eBuild.subsystems,
              x: pos.x,
              y: pos.y,
              angle: Math.PI,
              colors: enemyColors
            });
            this.world.ships.push(enemyShip);
            this.world.ais.push(this._createAI(enemyShip));
          }
        }

        // 3c-2. Aravel Union 3rd-Team Neutral/Territorial or Hostile Detachment (when enabled)
        if (this.unionPresence && this.unionPresence !== 'none') {
          this._spawnUnionDetachment(maxScale);
        }

        // 3d. Guaranteed Ship-vs-Ship Non-Overlap Separation Pass (keep player fixed)
        const separateOverlappingShips = () => {
          const ships = this.world.ships;
          for (let pass = 0; pass < 6; pass++) {
            for (let i = 0; i < ships.length; i++) {
              const a = ships[i];
              const ra = a.radius || a.def.radius || 24;
              for (let j = i + 1; j < ships.length; j++) {
                const b = ships[j];
                const rb = b.radius || b.def.radius || 24;
                const dx = b.body.x - a.body.x;
                const dy = b.body.y - a.body.y;
                const d = Math.hypot(dx, dy);
                const minD = ra + rb + 78;
                if (d < minD) {
                  const nx = d > 1e-4 ? dx / d : b.team === 'enemy' ? 1 : -1;
                  const ny = d > 1e-4 ? dy / d : (j % 2 === 0 ? -1 : 1);
                  const push = minD - d;
                  if (a.isPlayer) {
                    b.body.x += nx * push;
                    b.body.y += ny * push;
                  } else if (b.isPlayer) {
                    a.body.x -= nx * push;
                    a.body.y -= ny * push;
                  } else {
                    a.body.x -= nx * push * 0.5;
                    a.body.y -= ny * push * 0.5;
                    b.body.x += nx * push * 0.5;
                    b.body.y += ny * push * 0.5;
                  }
                }
              }
            }
          }
        };
        separateOverlappingShips();

        // 4. Build generous spawn clearance bubbles covering every spawned ship & both team zones
        const teamBubbleR = maxScale >= 6 ? 480 : 380;
        const spawnZones = [
          { x: -baseX, y: 0, clearRadius: teamBubbleR },
          { x: baseX, y: 0, clearRadius: teamBubbleR }
        ];
        for (let i = 0; i < this.world.ships.length; i++) {
          const sh = this.world.ships[i];
          spawnZones.push({
            x: sh.body.x,
            y: sh.body.y,
            clearRadius: (sh.radius || sh.def.radius || 30) + 215
          });
        }

        // 5. Generate Terrain: Size-Tiered Asteroid Field OR True-to-Scale PLANETARY ORBIT Arena
        if (this.arenaMode === 'planet' && HB.Planet) {
          const planet = new HB.Planet({
            x: 0,
            sunAngle: -0.68
          });
          this.world.planets = [planet];
          this.world.gravitySources = [planet];

          // Push any large fleet flanker cleanly above planet atmosphere before orbital drift
          for (let sIdx = 0; sIdx < this.world.ships.length; sIdx++) {
            const sh = this.world.ships[sIdx];
            const shRad = sh.radius || sh.def.radius || 24;
            const dx = sh.body.x - planet.x;
            const dy = sh.body.y - planet.y;
            const d = Math.hypot(dx, dy);
            const minD = (planet.atmosphereRadius || planet.radius + 850) + shRad + 420;
            if (d < minD) {
              const ang = d > 1 ? Math.atan2(dy, dx) : -Math.PI * 0.5;
              sh.body.x = planet.x + Math.cos(ang) * minD;
              sh.body.y = planet.y + Math.sin(ang) * minD;
            }
          }
          separateOverlappingShips();

          // Gentle initial tangential orbital drift (~90 u/s) so orbital pull & glide feel immediate
          this._applyInitialOrbitalDrift(this.world.ships, planet, 90);

          // Spawn neutral multi-altitude orbiting defense bases (Satellites, Outposts, GSO Bastions)
          this._spawnOrbitalBases(planet, { spawnZones });

          if (HB.AsteroidFieldGenerator && HB.AsteroidFieldGenerator.generateOrbitalRing) {
            this.world.asteroids = HB.AsteroidFieldGenerator.generateOrbitalRing(planet, {
              spawnZones
            });
          }

          // Slightly wider default zoom so the luminous curved northern horizon frames the battle immediately
          defaultZoom =
            playerClass === 'cruiser_mk1'
              ? 0.13
              : playerClass === 'destroyer_mk1'
                ? 0.17
                : playerClass === 'frigate_mk1'
                  ? 0.23
                  : playerClass === 'corvette_mk1'
                    ? 0.43
                    : playerClass === 'bomber_mk1'
                      ? 0.78
                      : 0.95;
        } else if (this.arenaMode === 'asteroids' && HB.AsteroidFieldGenerator) {
          this.world.asteroids = HB.AsteroidFieldGenerator.generateSkirmishField({
            spawnZones
          });
        }

        // Safety clearance pass: push any ship gently clear if any asteroid sits too close
        if (this.world.asteroids.length > 0) {
          for (let sIdx = 0; sIdx < this.world.ships.length; sIdx++) {
            const sh = this.world.ships[sIdx];
            if (!sh || sh.isOrbitalBase) continue;
            const shRad = sh.radius || sh.def.radius || 24;
            for (let pass = 0; pass < 3; pass++) {
              for (let aIdx = 0; aIdx < this.world.asteroids.length; aIdx++) {
                const ast = this.world.asteroids[aIdx];
                if (!ast || !ast.alive) continue;
                const dx = sh.body.x - ast.body.x;
                const dy = sh.body.y - ast.body.y;
                const d = Math.hypot(dx, dy);
                const minD = ast.radius + shRad + 70;
                if (d < minD) {
                  const pushAng =
                    d > 1 ? Math.atan2(dy, dx) : sh.team === 'enemy' ? 0 : Math.PI;
                  sh.body.x = ast.body.x + Math.cos(pushAng) * minD;
                  sh.body.y = ast.body.y + Math.sin(pushAng) * minD;
                }
              }
            }
          }
          separateOverlappingShips();
        }
      }

      // Phase 2 + Phase 3 + Campaign 2.0 Hooks (Capture, Belt Crossings, Wreck Recovery, Gate Finale, Tiered Escapes & 20-Event Director)
      this.world.capture = null;
      this.world.beltCrossing = null;
      this.world.perimeter = null;
      this.world.tieredObjective = null;
      this.world.wreckPod = null;
      this.world.aravelGate = null;
      this.world.sectorEvents = null;
      this.world.solarFlareTimer = 0;
      this.world.combatSalvageEarned = 0;
      this.world.campaignSortie = this.campaignActive ? this.activeCampaignSortie : null;
      if (this.campaignActive && this.activeCampaignSortie) {
        const cm = this.activeCampaignSortie.mission;
        this._applyCampaignEnemyModifiers(this.activeCampaignSortie.enemyMods);
        if (this.campaign && typeof this.campaign.getPlayerCampaignModifiers === 'function') {
          this._applyCampaignPlayerModifiers(player, this.campaign.getPlayerCampaignModifiers());
        }
        if (cm && cm.captureTarget) {
          this._spawnCaptureObjective(cm);
        }
        if (cm && cm.beltCrossing) {
          this._spawnBeltCrossing(cm.beltCrossing);
        }
        if (cm && cm.isWreckRecovery) {
          this._spawnWreckRecoveryPod(cm);
        }
        if (cm && cm.isGateFinale) {
          this._spawnAravelGateSetPiece(cm);
        }
        // Act 1 Light Patrol Corvette & Softened Outpost trim (fighter-appropriate durability & weapon output)
        if (cm && (cm.act1LightCorvette || cm.act1LightStructure)) {
          for (let si = 0; si < this.world.ships.length; si++) {
            const sh = this.world.ships[si];
            if (!sh || !sh.alive || sh.team !== 'enemy') continue;
            if (cm.act1LightCorvette && sh.def && sh.def.shipClass === 'Corvette') {
              sh.maxHull = Math.round(sh.maxHull * 0.42);
              sh.hull = sh.maxHull;
              sh.maxEnergy = Math.round(sh.maxEnergy * 0.54);
              sh.energy = sh.maxEnergy;
              const trimmedRegen = (sh.def.energyRegenPerSec || 24) * 0.42;
              sh.def = Object.assign({}, sh.def, { energyRegenPerSec: trimmedRegen });
              sh.energyRegenPerSec = trimmedRegen;
              if (Array.isArray(sh.weapons)) {
                for (let wi = 0; wi < sh.weapons.length; wi++) {
                  const sl = sh.weapons[wi];
                  if (sl && sl.def) {
                    const isAuto = sl.controlGroup === 'auto';
                    sl.def = Object.assign({}, sl.def, {
                      cooldown: (sl.def.cooldown || 0.4) * (isAuto ? 2.15 : 1.72),
                      damage: Math.max(4, Math.round((sl.def.damage || 10) * 0.44)),
                      shieldDamage: sl.def.shieldDamage
                        ? Math.max(4, Math.round(sl.def.shieldDamage * 0.46))
                        : undefined
                    });
                  }
                }
              }
            }
            if (cm.act1LightStructure && sh.isCaptureTarget) {
              sh.maxHull = Math.round(sh.maxHull * 0.50);
              sh.hull = sh.maxHull;
              sh.maxEnergy = Math.round(sh.maxEnergy * 0.42);
              sh.energy = sh.maxEnergy;
              const stRegen = Math.max(7, Math.round((sh.def.energyRegenPerSec || 30) * 0.30));
              sh.def = Object.assign({}, sh.def, { energyRegenPerSec: stRegen });
              sh.energyRegenPerSec = stRegen;
              sh.captureSuppressHull = Math.max(40, Math.round(sh.maxHull * 0.35));
              if (Array.isArray(sh.weapons)) {
                for (let wi = 0; wi < sh.weapons.length; wi++) {
                  const sl = sh.weapons[wi];
                  if (sl && sl.def) {
                    sl.def = Object.assign({}, sl.def, {
                      cooldown: (sl.def.cooldown || 0.5) * 2.25,
                      damage: Math.max(3, Math.round((sl.def.damage || 12) * 0.38))
                    });
                  }
                }
              }
            }
          }
        }
        let maxSpawnDist = 0;
        for (let si = 0; si < this.world.ships.length; si++) {
          const sh = this.world.ships[si];
          if (!sh || !sh.body) continue;
          const d = Math.hypot(sh.body.x, sh.body.y);
          if (d > maxSpawnDist) maxSpawnDist = d;
        }
        if (this.world.convoy && this.world.convoy.active) {
          const sb = this.world.convoy.starbase;
          if (sb) {
            maxSpawnDist = Math.max(maxSpawnDist, Math.hypot(sb.x, sb.y));
          }
          const wps = this.world.convoy.waypoints || [];
          for (let wi = 0; wi < wps.length; wi++) {
            maxSpawnDist = Math.max(maxSpawnDist, Math.hypot(wps[wi].x, wps[wi].y));
          }
        }
        this.world.perimeter = {
          active: true,
          radius: Math.max(3800, Math.round(maxSpawnDist + 2400)),
          timer: 0,
          maxTimer: 4.5,
          extractReady: false
        };
        this.world.enemyAlerted = false;
        this.world.matchTime = 0;
        this.world.inFlightArrivalSent = false;
        const beatSec = cm && HB.CampaignData ? HB.CampaignData.getSector(cm.sectorId) : null;
        const beatEFac = cm && HB.Factions ? HB.Factions.getFaction(cm.enemyFaction) : null;
        this.world.inFlightBeats =
          HB.StoryData && typeof HB.StoryData.getInFlightBeats === 'function'
            ? HB.StoryData.getInFlightBeats(cm, this.playerFaction, beatSec, beatEFac)
            : null;
        this._initCampaignTieredObjective(cm);
        this._initLivingSectorEvents(this.activeCampaignSortie.livingEvents || [], cm);
      } else {
        this.world.enemyAlerted = true;
        this.world.matchTime = 0;
        this.world.inFlightBeats = null;
      }

      // Universal pass: attach diplomacy ref to every spawned ship across all modes
      for (let i = 0; i < this.world.ships.length; i++) {
        const sh = this.world.ships[i];
        if (sh) sh._diplomacy = this.world.diplomacy;
      }

      this.world.player = player;
      // Compute approximate Intel Zone bearing so players know where to search while hostiles are cold/hidden
      let navX = 0;
      let navY = 0;
      let navN = 0;
      for (let i = 0; i < this.world.ships.length; i++) {
        const sh = this.world.ships[i];
        if (!sh || !sh.alive || sh.team !== 'enemy' || sh.isOrbitalBase) continue;
        navX += sh.body.x;
        navY += sh.body.y;
        navN++;
      }
      this.world.missionNavPoint =
        navN > 0
          ? {
              x: navX / navN,
              y: navY / navN,
              label: this.world.convoy && this.world.convoy.active ? 'CONVOY INTEL' : 'HOSTILE INTEL'
            }
          : null;
      this._updateSensorDetection(0, true);
      this._syncPrimaryEnemyRef();

      this.camera.defaultZoom = defaultZoom;
      this.camera.snapTo(player.body.x, player.body.y, defaultZoom);
      this.hud.bindPlayerWeapons(player);
      if (typeof this.hud.bindConvoyHud === 'function') {
        this.hud.bindConvoyHud(this.world.convoy);
      }
      if (this.telemetry && !(this.aptitudeTest && this.aptitudeTest.active)) {
        const sortie = this.activeCampaignSortie;
        const m = sortie && sortie.mission;
        const pPreset =
          this.playerShipClass === 'cruiser_mk1'
            ? this.selectedCruiserPreset
            : this.playerShipClass === 'destroyer_mk1'
              ? this.selectedDestroyerPreset
              : this.playerShipClass === 'frigate_mk1'
                ? this.selectedFrigatePreset
                : this.playerShipClass === 'corvette_mk1'
                  ? this.selectedCorvettePreset
                  : this.playerShipClass === 'bomber_mk1'
                    ? this.selectedBomberPreset
                    : this.selectedFighterPreset;
        this.telemetry.startMatch({
          world: this.world,
          campaignActive: Boolean(this.campaignActive),
          gameMode: this.gameMode,
          matchupId: this.matchupMode || null,
          missionTitle: m ? `${m.code} ${m.title}` : null,
          arenaMode: this.arenaMode,
          aiDifficulty: this.enemyAiDifficulty || this.aiDifficulty || 'veteran',
          playerPresetId: pPreset || null,
          enemyPresetId: this.enemyPreset || null
        });
      }
      this.hud.update(this.world, this.camera);
    }

    /** Enter Campaign Deck (syncs active run faction — Treaty, Concord, or Freehold — & unlocked hull) */
    enterCampaignDeck() {
      if (!this._skirmishBackup) {
        this._skirmishBackup = {
          playerFaction: this.playerFaction,
          enemyFaction: this.enemyFaction,
          unionPresence: this.unionPresence,
          gameMode: this.gameMode,
          arenaMode: this.arenaMode,
          convoySide: this.convoySide,
          convoyArena: this.convoyArena,
          playerShipClass: this.playerShipClass,
          allyFleet: Object.assign({}, this.allyFleet),
          enemyFleet: Object.assign({}, this.enemyFleet),
          enemyAiDifficulty: this.enemyAiDifficulty,
          allyAiDifficulty: this.allyAiDifficulty
        };
      }
      const runFac = (this.campaign && this.campaign.state && this.campaign.state.playerFaction) || 'treaty';
      if (this.playerFaction !== runFac) {
        this._applyPlayerFactionSelection(runFac);
      }
      if (this.campaign && !this.campaign.isHullUnlocked(this.playerShipClass)) {
        const unlocked = this.campaign.state.unlockedHulls || ['fighter_mk1'];
        this.playerShipClass = unlocked[unlocked.length - 1] || 'fighter_mk1';
        if (this.hud && typeof this.hud.setPlayerHullClass === 'function') {
          this.hud.setPlayerHullClass(this.playerShipClass);
        }
      }
    }

    /** Return cleanly to Skirmish mode restoring the player's Skirmish fleet configuration */
    exitCampaignToSkirmish() {
      this.campaignActive = false;
      this.activeCampaignSortie = null;
      if (this._skirmishBackup) {
        const b = this._skirmishBackup;
        this._skirmishBackup = null;
        this.playerFaction = b.playerFaction;
        this.enemyFaction = b.enemyFaction;
        this.unionPresence = b.unionPresence;
        this.gameMode = b.gameMode;
        this.arenaMode = b.arenaMode;
        this.convoySide = b.convoySide;
        this.convoyArena = b.convoyArena;
        this.playerShipClass = b.playerShipClass;
        this.allyFleet = Object.assign({}, b.allyFleet);
        this.enemyFleet = Object.assign({}, b.enemyFleet);
        this.enemyAiDifficulty = b.enemyAiDifficulty;
        this.allyAiDifficulty = b.allyAiDifficulty;
        if (this.hud && typeof this.hud.syncFromGameState === 'function') {
          this.hud.syncFromGameState(this);
        }
      }
    }

    /** Launch a Campaign 2.0 Procedural Op, Pivot Set-Piece, Wreck Recovery, or Legacy Raid */
    launchCampaignSortie(mission, skipBriefing) {
      if (!this.campaign || !mission) return;
      this.audio.unlock();
      this.enterCampaignDeck();
      this._lastCampaignMission = mission;
      const sortie = this.campaign.startSortie(mission);
      this.campaignActive = true;
      this.activeCampaignSortie = sortie;

      const runFac = (this.campaign.state && this.campaign.state.playerFaction) || 'treaty';
      this.playerFaction = runFac;
      this.enemyFaction = mission.enemyFaction || (runFac === 'concord' ? 'treaty' : 'concord');
      this.gameMode = mission.gameMode === 'convoy' || mission.mode === 'convoy' ? 'convoy' : 'skirmish';
      this.convoySide = mission.convoySide || 'raid';
      this.arenaMode = mission.arena || 'asteroids';
      this.convoyArena = mission.arena || 'asteroids';

      if (mission.unionPresence === 'dynamic') {
        const stage = this.campaign.getUnionStage();
        this.unionPresence = stage.stage >= 3 ? 'hostile' : 'neutral';
      } else {
        this.unionPresence = mission.unionPresence || 'none';
      }

      if (mission.forcePlayerHull) {
        this.playerShipClass = mission.forcePlayerHull;
      } else if (!this.campaign.isHullUnlocked(this.playerShipClass)) {
        this.playerShipClass = mission.recommendedHull || 'fighter_mk1';
      } else if (mission.recommendedHull && this.campaign.isHullUnlocked(mission.recommendedHull)) {
        const rank = {
          fighter_mk1: 1,
          bomber_mk1: 1,
          corvette_mk1: 2,
          frigate_mk1: 3,
          destroyer_mk1: 4,
          cruiser_mk1: 5
        };
        if ((rank[this.playerShipClass] || 1) < (rank[mission.recommendedHull] || 1)) {
          this.playerShipClass = mission.recommendedHull;
        }
      }

      this.allyFleet = Object.assign(
        { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 0 },
        mission.allyFleet || {}
      );
      this.enemyFleet = Object.assign(
        { fighter_mk1: 1, corvette_mk1: 0, frigate_mk1: 0 },
        mission.enemyFleet || {}
      );
      this.enemyAiDifficulty = mission.enemySkill || 'veteran';
      this.enemyLevelRange = Array.isArray(mission.enemyLevelRange) ? mission.enemyLevelRange.slice() : null;
      this.allyAiDifficulty = mission.allySkill || 'veteran';

      // Build the live sector calmly behind the Pre-Sortie Briefing card (no stale Ops Map radio toast!)
      this.aptitudeTest = null;
      if (this.hud && typeof this.hud.updateAptitudeHUD === 'function') {
        this.hud.updateAptitudeHUD(null);
      }
      this._initMatchEntities();
      this.world.launchGraceTimer = 2.5;
      const toastBox = document.getElementById('combat-radio-toast');
      if (toastBox) toastBox.classList.add('hidden');
      if (this.hud) this.hud.combatRadioTimer = 0;

      if (!skipBriefing && this.hud && typeof this.hud.openSortieBriefing === 'function') {
        this.pendingBriefingMission = mission;
        this.state = 'BRIEFING';
        this.world.tacticalPaused = false;
        this.keys.clear();
        this.mouseLeftDown = false;
        this.mouseRightDown = false;
        this.hud.openSortieBriefing(mission, this.campaign, this.playerShipClass);
      } else {
        this.engagePendingSortie();
      }
    }

    /** Transition smoothly from Pre-Sortie Briefing into live combat with a 2.5s hold-fire launch grace */
    engagePendingSortie() {
      this.audio.unlock();
      this.pendingBriefingMission = null;
      this.keys.clear();
      this.mouseLeftDown = false;
      this.mouseRightDown = false;
      this.world.launchGraceTimer = 2.5;
      const toastBox = document.getElementById('combat-radio-toast');
      if (toastBox) toastBox.classList.add('hidden');
      if (this.hud) this.hud.combatRadioTimer = 0;

      this.state = 'PLAYING';
      this.world.tacticalPaused = false;
      this.hud.setScreenState('PLAYING', this.matchStats);
      this.hud.setControlsBarVisible(this.showControlsBar);
      this.canvas.focus();
      this._showJustInTimeCombatHints();
    }

    /** Back out of Pre-Sortie Briefing back to the Ready Room without starting the sortie */
    cancelSortieBriefing() {
      this.pendingBriefingMission = null;
      this.activeCampaignSortie = null;
      this.keys.clear();
      this.mouseLeftDown = false;
      this.mouseRightDown = false;
      this.state = 'TITLE';
      this.world.tacticalPaused = false;
      this.hud.setScreenState('TITLE', this.matchStats);
      if (this.hud && typeof this.hud.setActiveTab === 'function') {
        this.hud.setActiveTab('campaign');
      }
      if (this.hud && typeof this.hud.setCampaignStep === 'function') {
        this.hud.setCampaignStep('ready');
      }
      if (this.hud && typeof this.hud.syncCampaignUI === 'function') {
        this.hud.syncCampaignUI();
      }
    }

    /** One-time just-in-time combat hints for first Warship command and first 4-Quadrant Enemy Warship */
    _showJustInTimeCombatHints() {
      if (!this.hud || typeof this.hud.showCombatRadioToast !== 'function') return;
      const pHull = this.world.player && this.world.player.shipDefId;
      try {
        if (
          pHull === 'frigate_mk1' &&
          typeof localStorage !== 'undefined' &&
          !localStorage.getItem('bitter_orbit_hint_frigate_v2')
        ) {
          localStorage.setItem('bitter_orbit_hint_frigate_v2', '1');
          this.hud.showCombatRadioToast(
            {
              speaker: 'FRIGATE',
              role: 'HELM',
              color: '#fde047',
              text: 'PORT / STBD BROADSIDES ON LMB · [Q] SHIELDS ↔ ENGINES'
            },
            5.0
          );
          return;
        }
        if (
          pHull === 'corvette_mk1' &&
          typeof localStorage !== 'undefined' &&
          !localStorage.getItem('bitter_orbit_hint_corvette_v2')
        ) {
          localStorage.setItem('bitter_orbit_hint_corvette_v2', '1');
          this.hud.showCombatRadioToast(
            {
              speaker: 'CORVETTE',
              role: 'HELM',
              color: '#38bdf8',
              text: 'PROW HEAVY ON LMB · [Q] SHIELDS ↔ ENGINES'
            },
            5.0
          );
          return;
        }
        const ships = (this.world && this.world.ships) || [];
        const hasShieldedEnemy = ships.some(
          (s) =>
            s &&
            s.alive &&
            s.team === 'enemy' &&
            !s.isFreighter &&
            !s.isOrbitalBase &&
            s.def &&
            s.def.hasShield !== false
        );
        if (
          hasShieldedEnemy &&
          typeof localStorage !== 'undefined' &&
          !localStorage.getItem('bitter_orbit_hint_enemy_shield_v2')
        ) {
          localStorage.setItem('bitter_orbit_hint_enemy_shield_v2', '1');
          this.hud.showCombatRadioToast(
            {
              speaker: 'TACTICAL',
              role: 'SENSORS',
              color: '#38bdf8',
              text: 'CRACK ONE FACING — STAY ON IT TO BLOCK REBOOT'
            },
            5.0
          );
        }
      } catch (err) {
        // Ignore storage restrictions
      }
    }

    /** 3-Phase Paced Aptitude Test: 1) Fly in open space -> 2) Test weapons on passive Target Drone -> 3) Defeat 2 Scout Drones */
    startAptitudeTest() {
      this.audio.unlock();
      if (!this._skirmishBackup) {
        this._skirmishBackup = {
          playerFaction: this.playerFaction,
          enemyFaction: this.enemyFaction,
          unionPresence: this.unionPresence,
          gameMode: this.gameMode,
          arenaMode: this.arenaMode,
          convoySide: this.convoySide,
          convoyArena: this.convoyArena,
          playerShipClass: this.playerShipClass,
          allyFleet: Object.assign({}, this.allyFleet),
          enemyFleet: Object.assign({}, this.enemyFleet),
          enemyAiDifficulty: this.enemyAiDifficulty,
          allyAiDifficulty: this.allyAiDifficulty
        };
      }
      this.campaignActive = false;
      this.activeCampaignSortie = null;
      this.gameMode = 'skirmish';
      this.arenaMode = 'open';
      this.playerFaction = 'treaty';
      this.enemyFaction = 'concord';
      this.unionPresence = 'none';
      this.playerShipClass = 'fighter_mk1';
      this.allyFleet = { fighter_mk1: 0, corvette_mk1: 0, frigate_mk1: 0 };
      this.enemyFleet = { fighter_mk1: 1, corvette_mk1: 0, frigate_mk1: 0 };
      this.selectedPrimary = 'ballistic_stream';
      this.selectedSecondary = 'dumbfire_rocket';
      this.enemyAiDifficulty = 'rookie';

      this._initMatchEntities();

      // Phase 1: Pure empty open space — remove initial enemy so the player flies freely with zero pressure
      const player = this.world.player;
      this.world.ships = player ? [player] : [];
      this.world.ais = [];
      this.world.enemy = null;
      this.lockedTargetId = null;
      this.world.lockedTarget = null;
      if (player) {
        player.body.x = 0;
        player.body.y = 0;
        player.body.vx = 0;
        player.body.vy = 0;
        player.body.angle = 0;
      }

      // Phase 1: 3 glowing Flight Rings curving ahead in open space so the player learns thrust, turning & boost naturally
      const rings = [
        { id: 1, label: 'GATE 01', x: 340, y: 0, radius: 76, cleared: false, clearFlash: 0 },
        { id: 2, label: 'GATE 02', x: 740, y: -220, radius: 76, cleared: false, clearFlash: 0 },
        { id: 3, label: 'GATE 03', x: 1160, y: 40, radius: 76, cleared: false, clearFlash: 0 }
      ];
      this.world.aptitudeRings = rings;

      this.aptitudeTest = {
        active: true,
        stage: 1,
        phaseTimer: 0,
        lastAngle: player ? player.body.angle : 0,
        turnedRad: 0,
        turned: false,
        thrusted: false,
        boosted: false,
        ringsTotal: rings.length,
        ringsCleared: 0,
        firedPrimary: false,
        firedSecondary: false,
        droneKilled: false,
        scoutsTotal: 1,
        scoutsKilled: 0,
        transitionTimer: 0,
        certified: false
      };

      // Auto-show keybind strip during Aptitude Test, restore default hidden after
      this._preAptitudeControlsBar = this.showControlsBar;
      this.showControlsBar = true;
      this.world.showControlsBar = true;
      this.hud.setControlsBarVisible(true);

      this.state = 'PLAYING';
      this.world.tacticalPaused = false;
      this.hud.setScreenState('PLAYING', this.matchStats);
      this.hud.updateAptitudeHUD(this.aptitudeTest);
      const toastBox = document.getElementById('combat-radio-toast');
      if (toastBox) toastBox.classList.add('hidden');
      this.canvas.focus();
    }

    exitAptitudeTestToContract(certified, ratedLevel) {
      this.aptitudeTest = null;
      if (this.world) this.world.aptitudeRings = null;
      this.keys.clear();
      this.mouseLeftDown = false;
      this.mouseRightDown = false;
      this.playerShieldToggled = false;
      this.audio.updateContinuous(this.world.player, false, this.world);
      this.showControlsBar = Boolean(this._preAptitudeControlsBar);
      this.world.showControlsBar = this.showControlsBar;
      this.hud.setControlsBarVisible(this.showControlsBar);
      this.hud.updateAptitudeHUD(null);
      this.exitCampaignToSkirmish();
      this.state = 'CONTRACT';
      this.hud.openContractPicker(Boolean(certified), 'landing', ratedLevel);
    }

    _spawnAptitudeTargetDrone() {
      const player = this.world.player;
      const px = player ? player.body.x : 0;
      const py = player ? player.body.y : 0;
      const pAng = player ? player.body.angle : 0;
      const dist = 880;
      const dx = px + Math.cos(pAng) * dist;
      const dy = py + Math.sin(pAng) * dist;

      const drone = new HB.Ship({
        id: 'apt_target_drone_01',
        name: 'TARGET DRONE 01',
        team: 'enemy',
        factionId: 'concord',
        diplomacy: this.world.diplomacy,
        isPlayer: false,
        shipDefId: 'fighter_mk1',
        weaponLoadout: ['ballistic_stream', 'dumbfire_rocket'],
        x: dx,
        y: dy,
        angle: pAng + Math.PI,
        colors: {
          hull: '#e8d8d8',
          trim: '#e11d48',
          engine: '#f59e0b',
          boost: '#fde047',
          shield: '#fb7185'
        }
      });
      drone.aptitudeRole = 'target_drone';
      drone.maxHull = 82;
      drone.hull = 82;
      this.world.ships.push(drone);
      this.world.ais.push(this._createAI(drone, { role: 'skirmish', skillLevel: 1 }));
      this.lockedTargetId = drone.id;
      this.world.lockedTarget = drone;
      return drone;
    }

    _spawnAptitudeScoutDrones(level) {
      const lv = HB.Math.clamp(Math.round(Number(level) || 1), 1, 10);
      const player = this.world.player;
      this.world.ships = this.world.ships.filter(
        (s) => !(s && (s.aptitudeRole === 'target_drone' || s.aptitudeRole === 'scout_drone'))
      );
      this.world.ais = (this.world.ais || []).filter(
        (ai) => ai && ai.ship && ai.ship.alive && ai.ship.aptitudeRole !== 'scout_drone' && ai.ship.aptitudeRole !== 'target_drone'
      );
      const px = player ? player.body.x : 0;
      const py = player ? player.body.y : 0;
      const pAng = player ? player.body.angle : 0;
      // Progressive Gauntlet opponent starting well out at 1120m so player has clean setup time
      const dist = 1120;
      const sx = px + Math.cos(pAng) * dist;
      const sy = py + Math.sin(pAng) * dist;
      const tierFac = lv <= 3 ? 'freehold' : lv <= 7 ? 'concord' : 'concord';
      const prof = HB.getFighterPilotProfile ? HB.getFighterPilotProfile(lv) : { id: 'rookie' };
      const loadouts = [
        ['ballistic_stream', 'dumbfire_rocket'],
        ['shrapnel_cone', 'dumbfire_rocket'],
        ['ballistic_stream', 'swarm_missile'],
        ['shrapnel_cone', 'swarm_missile']
      ];
      const loadout = loadouts[(lv - 1) % loadouts.length];
      const sc = new HB.Ship({
        id: `apt_gauntlet_lv${lv}`,
        name: `EVAL PILOT LV ${lv}`,
        team: 'enemy',
        factionId: tierFac,
        diplomacy: this.world.diplomacy,
        isPlayer: false,
        shipDefId: 'fighter_mk1',
        weaponLoadout: loadout,
        x: sx,
        y: sy,
        angle: Math.atan2(py - sy, px - sx),
        colors:
          lv >= 8
            ? { hull: '#f1f5f9', trim: '#ef4444', engine: '#f97316', boost: '#fde047', shield: '#fb7185' }
            : lv >= 4
              ? { hull: '#e2e8f0', trim: '#fb7185', engine: '#f59e0b', boost: '#fde047', shield: '#fb7185' }
              : { hull: '#e8dfd0', trim: '#f59e0b', engine: '#ff7a2b', boost: '#fde68a', shield: '#fb923c' }
      });
      sc.aptitudeRole = 'scout_drone';
      sc.gauntletLevel = lv;
      // Scale early calibration hull gently so Lv 1 feels approachable, full Fighter hull from Lv 3+
      if (lv === 1) {
        sc.maxHull = 96;
        sc.hull = 96;
      } else if (lv === 2) {
        sc.maxHull = 128;
        sc.hull = 128;
      }
      this.world.ships.push(sc);
      const ai = HB.createShipAI
        ? HB.createShipAI(sc, {
            role: 'skirmish',
            difficulty: prof.id || 'rookie',
            skillLevel: lv,
            useNeural: lv >= 8
          })
        : new HB.FighterAI(sc, { role: 'skirmish', skillLevel: lv });
      this.world.ais.push(ai);
      this.world.enemyAI = ai;
      this.lockedTargetId = sc.id;
      this.world.lockedTarget = sc;
      return sc;
    }

    _updateAptitudeTest(dt) {
      const apt = this.aptitudeTest;
      const player = this.world.player;
      if (!apt || !apt.active || !player) return;

      apt.phaseTimer = (apt.phaseTimer || 0) + dt;

      // Phases 1-2 keep calibration safety net; Phase 3 Progressive Gauntlet runs until defeat (or L10 clear)!
      if (apt.stage < 3) {
        if (player.alive && player.hull < player.maxHull * 0.4) {
          player.hull = Math.min(player.maxHull * 0.55, player.hull + player.maxHull * 0.25 * dt);
        }
        if (!player.alive) {
          player.alive = true;
          player.hull = player.maxHull * 0.65;
        }
      }

      // Track flight & weapon controls
      const dAng = Math.abs(HB.Math.angleDelta(apt.lastAngle || 0, player.body.angle));
      apt.lastAngle = player.body.angle;
      apt.turnedRad = (apt.turnedRad || 0) + dAng;
      if (apt.turnedRad >= 0.75) apt.turned = true;

      const spd = Math.hypot(player.body.vx, player.body.vy);
      if (spd > 110) apt.thrusted = true;
      if (player.boosting) apt.boosted = true;

      // Decay cleared ring flash timers
      const rings = this.world.aptitudeRings;
      if (Array.isArray(rings)) {
        for (let i = 0; i < rings.length; i++) {
          if (rings[i].clearFlash > 0) {
            rings[i].clearFlash = Math.max(0, rings[i].clearFlash - dt);
          }
        }
      }

      if (apt.stage === 1) {
        if (Array.isArray(rings)) {
          const activeRing = rings.find((r) => !r.cleared);
          if (activeRing) {
            const distToRing = HB.Math.dist(player.body.x, player.body.y, activeRing.x, activeRing.y);
            if (distToRing <= (activeRing.radius || 76) + 20) {
              activeRing.cleared = true;
              activeRing.clearFlash = 0.65;
              apt.ringsCleared = rings.filter((r) => r.cleared).length;
              if (this.audio && typeof this.audio.playUiBlip === 'function') {
                this.audio.playUiBlip(1.12 + apt.ringsCleared * 0.12);
              }
              if (this.effects && typeof this.effects.spawnHitBurst === 'function') {
                this.effects.spawnHitBurst(activeRing.x, activeRing.y, player.body.angle, '#34d399', 14, 38);
              }
            }
          }
        }
        const allRingsDone = (apt.ringsCleared || 0) >= (apt.ringsTotal || 3);
        if (allRingsDone && apt.boosted) {
          if (apt.transitionTimer === 0 && this.audio && typeof this.audio.playUiBlip === 'function') {
            this.audio.playUiBlip(1.35);
          }
          apt.transitionTimer += dt;
          if (apt.transitionTimer >= 0.85) {
            apt.stage = 2;
            apt.phaseTimer = 0;
            apt.transitionTimer = 0;
            this.world.aptitudeRings = null;
            this._spawnAptitudeTargetDrone();
          }
        }
      } else if (apt.stage === 2) {
        if (player.controls.firePrimary || this.mouseLeftDown || this.keys.has('Space')) {
          apt.firedPrimary = true;
        }
        if (player.controls.fireSecondary || this.mouseRightDown || this.keys.has('KeyF')) {
          apt.firedSecondary = true;
        }
        const drone = this.world.ships.find((s) => s && s.aptitudeRole === 'target_drone');
        if (!drone || !drone.alive) {
          if (!apt.droneKilled) {
            apt.droneKilled = true;
            apt.transitionTimer = 0;
            if (this.audio && typeof this.audio.playUiBlip === 'function') this.audio.playUiBlip(1.32);
          }
          apt.transitionTimer += dt;
          if (apt.transitionTimer >= 0.95) {
            apt.stage = 3;
            apt.gauntletLevel = 1;
            apt.highestLevelBeaten = 0;
            apt.gauntletIntermission = 0;
            apt.phaseTimer = 0;
            apt.transitionTimer = 0;
            // Top up player hull & reactor entering the live gauntlet
            player.hull = player.maxHull;
            player.energy = player.maxEnergy;
            this._spawnAptitudeScoutDrones(1);
            this.hud.showCombatRadioToast(
              {
                speaker: 'FLIGHT EVAL',
                role: 'GAUNTLET · LV 1',
                color: '#38bdf8',
                text: 'Live dogfight calibration! Opponents escalate from Level 1 to 10 until you are defeated.'
              },
              5.0
            );
          }
        }
      } else if (apt.stage === 3) {
        // Player defeated in gauntlet -> calibration complete! Graduate into Faction Selection with earned rating
        if (!player.alive) {
          if (!apt.certified) {
            apt.certified = true;
            apt.ratedLevel = apt.highestLevelBeaten || 0;
            apt.transitionTimer = 0;
            try {
              if (typeof localStorage !== 'undefined') {
                localStorage.setItem('hb_aptitude_rating', String(apt.ratedLevel));
              }
            } catch (_e) {}
            if (this.audio && typeof this.audio.playMatchResult === 'function') this.audio.playMatchResult(true);
            const ratingLabel =
              apt.ratedLevel >= 8
                ? `LEVEL ${apt.ratedLevel} · ACE`
                : apt.ratedLevel >= 4
                  ? `LEVEL ${apt.ratedLevel} · VETERAN`
                  : apt.ratedLevel >= 1
                    ? `LEVEL ${apt.ratedLevel} · ROOKIE`
                    : 'CADET';
            this.hud.showCombatRadioToast(
              {
                speaker: 'FLIGHT EVAL',
                role: `RATED ${ratingLabel}`,
                color: '#34d399',
                text: `SIMULATION COMPLETE — Pilot rating ${ratingLabel}. Choose your faction to enter the Aravel System.`
              },
              3.5
            );
          }
          apt.transitionTimer += dt;
          if (apt.transitionTimer >= 1.8) {
            this.exitAptitudeTestToContract(true, apt.ratedLevel);
            return;
          }
          this.hud.updateAptitudeHUD(apt);
          return;
        }

        // Between-wave breather before spawning next smarter AI pilot
        if (apt.gauntletIntermission > 0) {
          apt.gauntletIntermission = Math.max(0, apt.gauntletIntermission - dt);
          if (apt.gauntletIntermission === 0 && !apt.certified) {
            apt.phaseTimer = 0;
            this._spawnAptitudeScoutDrones(apt.gauntletLevel);
          }
          this.hud.updateAptitudeHUD(apt);
          return;
        }

        const scouts = this.world.ships.filter((s) => s && s.aptitudeRole === 'scout_drone');
        const dead = scouts.filter((s) => !s.alive).length;
        if (scouts.length > 0 && dead >= scouts.length) {
          const beaten = apt.gauntletLevel || 1;
          apt.highestLevelBeaten = Math.max(apt.highestLevelBeaten || 0, beaten);
          apt.scoutsKilled = apt.highestLevelBeaten;

          if (beaten >= 10) {
            // Conquered all 10 AI levels!
            if (!apt.certified) {
              apt.certified = true;
              apt.ratedLevel = 10;
              apt.transitionTimer = 0;
              try {
                if (typeof localStorage !== 'undefined') {
                  localStorage.setItem('hb_aptitude_rating', '10');
                }
              } catch (_e) {}
              if (this.audio && typeof this.audio.playMatchResult === 'function') this.audio.playMatchResult(true);
              this.hud.showCombatRadioToast(
                {
                  speaker: 'FLIGHT EVAL',
                  role: 'APEX ACE · LV 10',
                  color: '#34d399',
                  text: 'ALL 10 LEVELS CLEARED — Apex Ace rating logged! Choose your faction to enter the Aravel System.'
                },
                3.5
              );
            }
            apt.transitionTimer += dt;
            if (apt.transitionTimer >= 1.6) {
              this.exitAptitudeTestToContract(true, 10);
              return;
            }
          } else {
            // Step up to next AI skill level with instant hull/reactor top-off & 2.6s breather
            apt.gauntletLevel = beaten + 1;
            apt.gauntletIntermission = 2.6;
            player.hull = player.maxHull;
            player.energy = player.maxEnergy;
            if (this.audio && typeof this.audio.playUiBlip === 'function') this.audio.playUiBlip(1.36);
            if (this.effects && typeof this.effects.spawnCallout === 'function') {
              this.effects.spawnCallout(
                player.body.x,
                player.body.y - 54,
                `LV ${beaten} CLEARED · HULL RESTORED`,
                '#34d399',
                1.2
              );
            }
            this.hud.showCombatRadioToast(
              {
                speaker: 'FLIGHT EVAL',
                role: `NEXT: PILOT LV ${apt.gauntletLevel}`,
                color: '#fbbf24',
                text: `Level ${beaten} defeated! Hull restored — Level ${apt.gauntletLevel} pilot entering simulator.`
              },
              2.5
            );
          }
        }
      }

      this.hud.updateAptitudeHUD(apt);
    }

    /** Phase 3: Apply behind-the-scenes 5-resource supply shortage modifiers to enemy combat ships */
    _applyCampaignEnemyModifiers(mods) {
      if (!mods) return;
      for (let i = 0; i < this.world.ships.length; i++) {
        const sh = this.world.ships[i];
        if (!sh || sh.team !== 'enemy' || sh.isFreighter || sh.isOrbitalBase) continue;
        if (mods.hullMult && mods.hullMult !== 1.0) {
          sh.maxHull = Math.max(40, Math.round(sh.maxHull * mods.hullMult));
          sh.hull = sh.maxHull;
        }
        if (mods.boostSpeedMult && mods.boostSpeedMult !== 1.0 && sh.def) {
          sh.def.maxBoostSpeed = Math.round((sh.def.maxBoostSpeed || 460) * mods.boostSpeedMult);
          sh.def.boostForce = Math.round((sh.def.boostForce || 48000) * mods.boostSpeedMult);
        }
        if (mods.fireRateMult && mods.fireRateMult !== 1.0 && sh.def) {
          sh.def.weaponFireRateMult = (sh.def.weaponFireRateMult || 1.0) * mods.fireRateMult;
        }
        if (mods.shieldDrainMult && mods.shieldDrainMult !== 1.0 && sh.def && sh.def.hasShield) {
          sh.def.shieldEnergyPerDamage = (sh.def.shieldEnergyPerDamage || 0.72) * mods.shieldDrainMult;
        }
        if (mods.regenMult && mods.regenMult !== 1.0 && sh.def) {
          sh.def.energyRegenPerSec = (sh.def.energyRegenPerSec || 17) * mods.regenMult;
        }
      }
    }

    /** Phase 4: Apply Permanent Osteron Drydock Upgrades, Active Field Mods & Aravel Union Favor to Player Fleet */
    _applyCampaignPlayerModifiers(player, mods) {
      if (!player || !mods) return;

      if (mods.hullMult && mods.hullMult !== 1.0) {
        player.maxHull = Math.max(40, Math.round(player.maxHull * mods.hullMult));
        player.hull = player.maxHull;
      }
      if (mods.maxEnergyMult && mods.maxEnergyMult !== 1.0) {
        player.maxEnergy = Math.max(40, Math.round(player.maxEnergy * mods.maxEnergyMult));
        player.energy = player.maxEnergy;
      }
      if (player.def) {
        if (mods.regenMult && mods.regenMult !== 1.0) {
          player.def.energyRegenPerSec = (player.def.energyRegenPerSec || 17) * mods.regenMult;
        }
        if (mods.fireRateMult && mods.fireRateMult !== 1.0) {
          player.def.weaponFireRateMult = (player.def.weaponFireRateMult || 1.0) * mods.fireRateMult;
        }
        if (mods.shieldDrainMult && mods.shieldDrainMult !== 1.0 && player.def.hasShield) {
          player.def.shieldEnergyPerDamage = (player.def.shieldEnergyPerDamage || 0.72) * mods.shieldDrainMult;
        }
        if (mods.boostSpeedMult && mods.boostSpeedMult !== 1.0) {
          player.def.maxBoostSpeed = Math.round((player.def.maxBoostSpeed || 460) * mods.boostSpeedMult);
          player.def.boostForce = Math.round((player.def.boostForce || 48000) * mods.boostSpeedMult);
          if (player.body) player.body.maxBoostSpeed = player.def.maxBoostSpeed;
        }
        if (mods.boostCostMult && mods.boostCostMult !== 1.0) {
          player.def.boostEnergyPerSec = (player.def.boostEnergyPerSec || 22) * mods.boostCostMult;
        }
        if (mods.turnRateMult && mods.turnRateMult !== 1.0) {
          player.def.maxTurnRate = (player.def.maxTurnRate || 2.8) * mods.turnRateMult;
          player.def.turnAccel = (player.def.turnAccel || 8.0) * mods.turnRateMult;
          if (player.body) player.body.maxTurnRate = player.def.maxTurnRate;
        }
        if (mods.energyWeaponCostMult && mods.energyWeaponCostMult !== 1.0) {
          player.def.energyWeaponCostMult =
            (player.def.energyWeaponCostMult || 1.0) * mods.energyWeaponCostMult;
        }
      }

      // Per-slot weapon damage & AUTO turret fire rate buffs (cloned def so shared HB.Data.WEAPONS stays clean)
      const scaleDmg = mods.damageMult && mods.damageMult !== 1.0;
      const scaleAuto = mods.autoFireRateMult && mods.autoFireRateMult !== 1.0;
      if ((scaleDmg || scaleAuto) && Array.isArray(player.weapons)) {
        for (let i = 0; i < player.weapons.length; i++) {
          const sl = player.weapons[i];
          if (!sl || !sl.def) continue;
          const isAuto = sl.controlGroup === 'auto';
          if (!scaleDmg && !(scaleAuto && isAuto)) continue;
          const wCopy = Object.assign({}, sl.def);
          if (scaleDmg) {
            if (typeof wCopy.damage === 'number' && wCopy.damage > 0) {
              wCopy.damage = wCopy.damage * mods.damageMult;
            }
            if (typeof wCopy.damagePerSec === 'number' && wCopy.damagePerSec > 0) {
              wCopy.damagePerSec = wCopy.damagePerSec * mods.damageMult;
            }
          }
          if (scaleAuto && isAuto) {
            const inv = 1 / Math.max(mods.autoFireRateMult, 0.25);
            if (typeof wCopy.cooldown === 'number' && wCopy.cooldown > 0) {
              wCopy.cooldown = wCopy.cooldown * inv;
            }
            if (typeof wCopy.minCooldown === 'number' && wCopy.minCooldown > 0) {
              wCopy.minCooldown = wCopy.minCooldown * inv;
            }
          }
          sl.def = wCopy;
        }
      }

      // Aravel Union Favor: Spawn a friendly Aravel Union Picket Corvette on the player's wing!
      if (mods.spawnUnionEscort) {
        const uFac = HB.Factions ? HB.Factions.getFaction('union') : null;
        const uCols = (uFac && uFac.colors) || {};
        const uLoadouts = (uFac && uFac.defaultLoadouts) || {};
        const uSubs = (uFac && uFac.defaultSubsystems) || {
          reactor: 'balanced',
          engine: 'agile',
          shield: 'standard',
          armor: 'heavy'
        };
        const rawMountMap = uLoadouts.corvette_mk1 || null;
        const mountConfigs = {};
        if (rawMountMap) {
          const ks = Object.keys(rawMountMap);
          for (let i = 0; i < ks.length; i++) {
            mountConfigs[ks[i]] = {
              weaponId: rawMountMap[ks[i]].weapon,
              group: rawMountMap[ks[i]].group
            };
          }
        }
        const picket = new HB.Ship({
          id: 'union_favor_picket',
          name: 'UNION FAVOR · PICKET',
          team: 'player',
          factionId: 'union',
          diplomacy: this.world.diplomacy,
          isPlayer: false,
          shipDefId: 'corvette_mk1',
          mountConfigs: Object.keys(mountConfigs).length > 0 ? mountConfigs : null,
          subsystems: Object.assign({}, uSubs),
          autoSafetyFloor: 0.2,
          x: player.body.x - 120,
          y: player.body.y + 115,
          angle: player.body.angle,
          colors: {
            hull: '#d1fae5',
            trim: uCols.accent || '#34d399',
            engine: uCols.engine || '#4ade80',
            boost: uCols.boost || '#bef264',
            shield: uCols.shield || '#34d399'
          }
        });
        picket.isUnionFavorEscort = true;
        this.world.ships.push(picket);
        this.world.ais.push(this._createAI(picket));
      }

      // Section 10: Low Prestige (0..2) Defensive Handler Wingman (capped at 1; tank/Flak/Repulsor distraction)
      if (mods.handlerWingman && !this.world.ships.some((s) => s && s.isHandlerWingman)) {
        const hw = mods.handlerWingman;
        const hFac = HB.Factions ? HB.Factions.getFaction(hw.factionId) : null;
        const hCols = (hFac && hFac.colors) || {};
        const handler = new HB.Ship({
          id: 'campaign_handler_wingman',
          name: hw.name || 'FLEET AUDITOR',
          team: 'player',
          factionId: hw.factionId || this.playerFaction || 'treaty',
          diplomacy: this.world.diplomacy,
          isPlayer: false,
          shipDefId: hw.shipDefId || 'corvette_mk1',
          mountConfigs: hw.mountConfigs || null,
          subsystems: hw.subsystems || null,
          autoSafetyFloor: 0.15,
          x: player.body.x - 135,
          y: player.body.y - 125,
          angle: player.body.angle,
          colors: {
            hull: '#dbeafe',
            trim: hCols.accent || '#38bdf8',
            engine: hCols.engine || '#38bdf8',
            boost: hCols.boost || '#ffd166',
            shield: hCols.shield || '#38bdf8'
          }
        });
        handler.isHandlerWingman = true;
        // Tuned as tanky defensive distraction (stronger hull, draws aggro without stealing kills)
        handler.maxHull = Math.round(handler.maxHull * 1.35);
        handler.hull = handler.maxHull;
        this.world.ships.push(handler);
        this.world.ais.push(this._createAI(handler));
      }

      // Allied Escort Hangar & Wingman Uplink buffs across all allied combat ships (including Union Picket!)
      if (
        (mods.allyHullMult && mods.allyHullMult !== 1.0) ||
        (mods.allyFireRateMult && mods.allyFireRateMult !== 1.0)
      ) {
        for (let i = 0; i < this.world.ships.length; i++) {
          const sh = this.world.ships[i];
          if (!sh || sh.isPlayer || sh.team !== 'player' || sh.isFreighter || sh.isOrbitalBase) continue;
          if (mods.allyHullMult && mods.allyHullMult !== 1.0) {
            sh.maxHull = Math.max(40, Math.round(sh.maxHull * mods.allyHullMult));
            sh.hull = sh.maxHull;
          }
          if (mods.allyFireRateMult && mods.allyFireRateMult !== 1.0 && sh.def) {
            sh.def.weaponFireRateMult = (sh.def.weaponFireRateMult || 1.0) * mods.allyFireRateMult;
          }
        }
      }
    }

    /** Phase 2: Spawn an Intact-Capture Orbital Outpost objective (suppress below threshold, then board inside ring) */
    _spawnCaptureObjective(mission) {
      const ct = mission && mission.captureTarget;
      if (!ct) return;
      const eFac = HB.Factions ? HB.Factions.getFaction(this.enemyFaction) : null;
      const eCols = (eFac && eFac.colors) || {};
      const firstEnemy = (this.world.ships || []).find(
        (s) => s && s.alive && s.team === 'enemy' && !s.isOrbitalBase && !s.isFreighter
      );
      let stX = firstEnemy ? Math.round(firstEnemy.body.x - 420) : 4200;
      let stY =
        this.arenaMode === 'planet'
          ? firstEnemy
            ? Math.round(firstEnemy.body.y - 260)
            : -320
          : -360;
      const planet = this.world.planets && this.world.planets[0] ? this.world.planets[0] : null;
      if (planet) {
        const pdx = stX - planet.x;
        const pdy = stY - planet.y;
        const pd = Math.hypot(pdx, pdy);
        const minSafeR = (planet.atmosphereRadius || planet.radius + 1700) + 1800;
        if (pd < minSafeR) {
          const ang = pd > 1 ? Math.atan2(pdy, pdx) : -Math.PI * 0.5;
          stX = Math.round(planet.x + Math.cos(ang) * minSafeR);
          stY = Math.round(planet.y + Math.sin(ang) * minSafeR);
        }
      }
      const station = new HB.Ship({
        id: 'campaign_capture_station',
        name: ct.name || 'ORBITAL OUTPOST',
        team: 'enemy',
        factionId: this.enemyFaction || 'concord',
        diplomacy: this.world.diplomacy,
        isPlayer: false,
        shipDefId: ct.defId || 'orbital_outpost_mk1',
        autoSafetyFloor: 0.15,
        x: stX,
        y: stY,
        angle: Math.PI,
        colors: {
          hull: '#ffe4e6',
          trim: eCols.accent || '#eab308',
          engine: eCols.engine || '#f59e0b',
          boost: eCols.boost || '#fef08a',
          shield: eCols.shield || '#f59e0b'
        }
      });
      station.isOrbitalBase = true;
      station.isCaptureTarget = true;
      station.captureState = 'hostile'; // 'hostile' | 'suppressed' | 'captured'
      station.maxHull = Math.round(station.maxHull * 0.80);
      station.hull = station.maxHull;
      station.maxEnergy = Math.round(station.maxEnergy * 0.65);
      station.energy = station.maxEnergy;
      const baseRegen = Math.max(10, Math.round((station.def.energyRegenPerSec || 30) * 0.55));
      station.def = Object.assign({}, station.def, { energyRegenPerSec: baseRegen });
      station.energyRegenPerSec = baseRegen;
      station.captureSuppressHull = Math.max(
        40,
        Math.round(station.maxHull * (ct.suppressRatio || 0.35))
      );
      this.world.ships.push(station);
      this.world.capture = {
        active: true,
        station,
        name: ct.name || 'ORBITAL OUTPOST',
        state: 'hostile',
        progress: 0,
        radius: ct.captureRadius || 270,
        duration: ct.captureDuration || 6.5,
        playerInside: false,
        announcedSuppress: false
      };
    }

    /** Phase 2: Update Intact Station Capture suppression & boarding progress */
    _updateCaptureObjective(dt) {
      const cap = this.world.capture;
      if (!cap || !cap.active || !cap.station || !cap.station.alive) return;
      const st = cap.station;
      const player = this.world.player;
      if (st.captureState === 'suppressed' && cap.state === 'hostile') {
        cap.state = 'suppressed';
        if (!cap.announcedSuppress) {
          cap.announcedSuppress = true;
          this.effects.spawnCallout(
            st.body.x,
            st.body.y - 68,
            `${cap.name} DISABLED — FLY IN TO CAPTURE INTACT!`,
            '#38bdf8',
            1.28
          );
          if (typeof this.audio.playUiBlip === 'function') this.audio.playUiBlip(1.24);
        }
      }

      if (cap.state === 'suppressed' && player && player.alive) {
        const d = HB.Math.dist(player.body.x, player.body.y, st.body.x, st.body.y);
        cap.playerInside = d <= cap.radius;
        if (cap.playerInside) {
          cap.progress = Math.min(1, cap.progress + dt / Math.max(1, cap.duration));
          if (cap.progress >= 1) {
            cap.state = 'captured';
            st.captureState = 'captured';
            st.team = 'player';
            st.factionId = 'treaty';
            st.colors.trim = '#38bdf8';
            st.colors.shield = '#38bdf8';
            st.energy = st.maxEnergy * 0.75;
            st.hull = Math.max(st.hull, Math.round(st.maxHull * 0.45));
            this.effects.spawnCallout(
              st.body.x,
              st.body.y - 72,
              `${cap.name} CAPTURED INTACT!`,
              '#52e5b7',
              1.35
            );
            if (typeof this.audio.playMatchResult === 'function') {
              this.audio.playMatchResult(true);
            }
          }
        } else {
          cap.progress = Math.max(0, cap.progress - dt * 0.12);
        }
      } else {
        cap.playerInside = false;
      }
    }

    /** Phase 2: Spawn Lantern Cut (4 kinetic asteroid-clearing satellites) OR The Quiet (2 stealth repulsor satellites + choked mouths) */
    _spawnBeltCrossing(kind) {
      const isQuiet = kind === 'quiet_repulsor';
      const convoy = this.world.convoy && this.world.convoy.active ? this.world.convoy : null;
      let satCoords;
      if (convoy && convoy.waypoints && convoy.waypoints.length >= 2) {
        // Frame the midpoint of the convoy corridor wide on the north/south flanks (>=1,450m clear of freighters)
        const midIdx = Math.floor(convoy.waypoints.length * 0.5);
        const midPt = convoy.waypoints[midIdx];
        const nextPt = convoy.waypoints[Math.min(convoy.waypoints.length - 1, midIdx + 1)];
        const prevPt = convoy.waypoints[Math.max(0, midIdx - 1)];
        const dirAng = Math.atan2(nextPt.y - prevPt.y, nextPt.x - prevPt.x);
        const fx = Math.cos(dirAng);
        const fy = Math.sin(dirAng);
        const nx = -fy;
        const ny = fx;
        const lat = 1550;
        satCoords = isQuiet
          ? [
              { x: Math.round(midPt.x - fx * 750 + nx * lat), y: Math.round(midPt.y - fy * 750 + ny * lat) },
              { x: Math.round(midPt.x + fx * 750 - nx * lat), y: Math.round(midPt.y + fy * 750 - ny * lat) }
            ]
          : [
              { x: Math.round(midPt.x - fx * 950 + nx * lat), y: Math.round(midPt.y - fy * 950 + ny * lat) },
              { x: Math.round(midPt.x + fx * 950 + nx * lat), y: Math.round(midPt.y + fy * 950 + ny * lat) },
              { x: Math.round(midPt.x - fx * 950 - nx * lat), y: Math.round(midPt.y - fy * 950 - ny * lat) },
              { x: Math.round(midPt.x + fx * 950 - nx * lat), y: Math.round(midPt.y + fy * 950 - ny * lat) }
            ];
      } else {
        // Wide tactical corridor framing the belt crossing well clear of starting fleets
        satCoords = isQuiet
          ? [
              { x: -1150, y: -1150 },
              { x: 1150, y: 1150 }
            ]
          : [
              { x: -1400, y: -1250 },
              { x: 1400, y: -1250 },
              { x: -1400, y: 1250 },
              { x: 1400, y: 1250 }
            ];
      }

      // Push any satellite safely away from all spawned fleets & freighters (min 1,500m clearance)
      const minFleetDist = 1500;
      for (let i = 0; i < satCoords.length; i++) {
        const sc = satCoords[i];
        for (let pass = 0; pass < 4; pass++) {
          let moved = false;
          for (let s = 0; s < this.world.ships.length; s++) {
            const sh = this.world.ships[s];
            if (!sh || !sh.body || sh.isOrbitalBase) continue;
            const d = HB.Math.dist(sc.x, sc.y, sh.body.x, sh.body.y);
            if (d < minFleetDist) {
              const ang = d > 1 ? Math.atan2(sc.y - sh.body.y, sc.x - sh.body.x) : -Math.PI * 0.5;
              sc.x = Math.round(sh.body.x + Math.cos(ang) * (minFleetDist + 160));
              sc.y = Math.round(sh.body.y + Math.sin(ang) * (minFleetDist + 160));
              moved = true;
            }
          }
          if (!moved) break;
        }
      }

      // Carve a clean central corridor through asteroids & add extra rocks at both mouths for The Quiet
      const asts = this.world.asteroids || [];
      for (let i = 0; i < asts.length; i++) {
        const a = asts[i];
        if (!a || !a.alive) continue;
        const inCore = isQuiet
          ? Math.abs(a.body.x) < 480 && Math.abs(a.body.y) < 250
          : Math.abs(a.body.x) < 620 && Math.abs(a.body.y) < 220;
        if (inCore) {
          a.body.y = (a.body.y >= 0 ? 1 : -1) * (310 + Math.random() * 240);
        }
      }
      if (isQuiet && HB.Asteroid) {
        // Concealing rocky mouths on BOTH inner (+X) and outer (-X) ends of The Quiet
        const mouthClusters = [
          { x: -760, y: -150, r: 46 }, { x: -840, y: 80, r: 54 }, { x: -700, y: 210, r: 40 },
          { x: 760, y: -160, r: 48 }, { x: 850, y: 70, r: 52 }, { x: 710, y: 220, r: 42 }
        ];
        for (let m = 0; m < mouthClusters.length; m++) {
          const mc = mouthClusters[m];
          asts.push(
            new HB.Asteroid({
              x: mc.x,
              y: mc.y,
              radius: mc.r,
              vx: HB.Math.randRange(-8, 8),
              vy: HB.Math.randRange(-8, 8)
            })
          );
        }
      }

      const satellites = [];
      for (let i = 0; i < satCoords.length; i++) {
        const sc = satCoords[i];
        const sat = new HB.Ship({
          id: `belt_sat_${i + 1}`,
          name: isQuiet ? `QUIET REPULSOR-0${i + 1}` : `LANTERN BUOY-0${i + 1}`,
          team: 'union',
          factionId: 'union',
          diplomacy: this.world.diplomacy,
          isPlayer: false,
          shipDefId: 'orbital_sat_mk1',
          weaponLoadout: [isQuiet ? 'shrapnel_cone' : 'ballistic_stream'],
          autoSafetyFloor: 0.1,
          x: sc.x,
          y: sc.y,
          angle: 0,
          colors: isQuiet
            ? { hull: '#bae6fd', trim: '#38bdf8', engine: '#38bdf8', boost: '#a5f3fc', shield: '#38bdf8' }
            : { hull: '#d1fae5', trim: '#34d399', engine: '#4ade80', boost: '#bef264', shield: '#34d399' }
        });
        sat.isOrbitalBase = true;
        sat.isBeltSatellite = true;
        sat.beltRole = isQuiet ? 'repulsor' : 'kinetic';
        sat._clearTimer = 0.4 + i * 0.28;
        this.world.ships.push(sat);
        satellites.push(sat);
      }

      this.world.beltCrossing = {
        active: true,
        kind,
        name: isQuiet ? 'THE QUIET · REPULSOR CUT' : 'LANTERN CUT · CLEARING BUOYS',
        satellites,
        collapsing: false,
        announcedCollapse: false,
        driftSpawnTimer: 1.6
      };
    }

    /** Phase 2: Tick Lantern Cut kinetic asteroid-clearing satellites & The Quiet stealth repulsor satellites */
    _updateBeltCrossing(dt) {
      const bc = this.world.beltCrossing;
      if (!bc || !bc.active) return;
      const asts = this.world.asteroids || [];
      const dip = this.world.diplomacy || {};

      let aliveSats = 0;
      for (let i = 0; i < bc.satellites.length; i++) {
        if (bc.satellites[i] && bc.satellites[i].alive) aliveSats++;
      }

      if (bc.kind === 'lantern_cut') {
        const divertedToShips = Boolean(dip.unionHostileToPlayer || dip.unionHostileToEnemy);
        const tooFewSats = aliveSats <= Math.floor(bc.satellites.length * 0.5);
        if ((divertedToShips || tooFewSats) && !bc.collapsing) {
          bc.collapsing = true;
          if (!bc.announcedCollapse && this.world.player) {
            bc.announcedCollapse = true;
            this.effects.spawnCallout(
              this.world.player.body.x,
              this.world.player.body.y - 74,
              'LANTERN CUT COLLAPSING — DRIFTING ROCKS INBOUND!',
              '#f59e0b',
              1.3
            );
          }
        }

        // When collapsing, fresh drifting belt rocks roll into the shipping lane
        if (bc.collapsing && HB.Asteroid) {
          bc.driftSpawnTimer -= dt;
          if (bc.driftSpawnTimer <= 0 && asts.length < 38) {
            bc.driftSpawnTimer = 2.6;
            const fromTop = Math.random() < 0.5;
            asts.push(
              new HB.Asteroid({
                x: HB.Math.randRange(-520, 520),
                y: fromTop ? -580 : 580,
                radius: HB.Math.randRange(26, 44),
                vx: HB.Math.randRange(-20, 20),
                vy: fromTop ? HB.Math.randRange(55, 95) : HB.Math.randRange(-95, -55)
              })
            );
          }
        }

        // Peaceful clearing satellites actively shoot incoming rocks to keep the cut open
        if (!bc.collapsing) {
          for (let i = 0; i < bc.satellites.length; i++) {
            const sat = bc.satellites[i];
            if (!sat || !sat.alive) continue;
            sat._clearTimer = (sat._clearTimer || 0) - dt;
            if (sat._clearTimer > 0) continue;
            let bestAst = null;
            let bestD = 430;
            for (let j = 0; j < asts.length; j++) {
              const a = asts[j];
              if (!a || !a.alive) continue;
              const d = HB.Math.dist(sat.body.x, sat.body.y, a.body.x, a.body.y);
              if (d < bestD) {
                bestD = d;
                bestAst = a;
              }
            }
            if (bestAst) {
              sat._clearTimer = 0.55;
              const ang = Math.atan2(bestAst.body.y - sat.body.y, bestAst.body.x - sat.body.x);
              const wDef = HB.Data.getWeapon('ballistic_stream');
              if (wDef && HB.Projectile) {
                this.world.projectiles.push(
                  new HB.Projectile({
                    owner: sat,
                    team: 'union',
                    weapon: wDef,
                    x: sat.body.x + Math.cos(ang) * 26,
                    y: sat.body.y + Math.sin(ang) * 26,
                    angle: ang,
                    inheritVx: 0,
                    inheritVy: 0
                  })
                );
              }
            }
          }
        }
      } else if (bc.kind === 'quiet_repulsor') {
        // Stealth Repulsor-Wave satellites quietly shove drifting rocks away from the hidden core pocket
        for (let i = 0; i < bc.satellites.length; i++) {
          const sat = bc.satellites[i];
          if (!sat || !sat.alive) continue;
          sat._clearTimer = (sat._clearTimer || 0) - dt;
          if (sat._clearTimer > 0) continue;
          let shoved = false;
          for (let j = 0; j < asts.length; j++) {
            const a = asts[j];
            if (!a || !a.alive) continue;
            const d = HB.Math.dist(sat.body.x, sat.body.y, a.body.x, a.body.y);
            if (d < 320 && d > 1) {
              const ang = Math.atan2(a.body.y - sat.body.y, a.body.x - sat.body.x);
              a.body.vx += Math.cos(ang) * 65;
              a.body.vy += Math.sin(ang) * 65;
              if (!shoved && this.effects && typeof this.effects.spawnConeWave === 'function') {
                this.effects.spawnConeWave(sat.body.x, sat.body.y, ang, 260, 0.55, '#38bdf8');
              }
              shoved = true;
            }
          }
          if (shoved) sat._clearTimer = 1.6;
        }
      }
    }

    /** Campaign 2.0: Initialize Tier 1 (Safe Extract) vs Tier 2 (Greedy Bonus) Push-Your-Luck Objective Tracker */
    _initCampaignTieredObjective(mission) {
      if (!mission) return;
      let initEnemies = 0;
      for (let i = 0; i < this.world.ships.length; i++) {
        const s = this.world.ships[i];
        if (s && s.team === 'enemy' && s.alive && !s.isFreighter && !s.isCaptureTarget) initEnemies++;
      }
      this.world.tieredObjective = {
        active: true,
        mode: mission.mode || 'denial_skirmish',
        initEnemies: Math.max(1, initEnemies),
        tier1Done: false,
        tier2Done: false,
        announcedTier1: false,
        tier1Desc: mission.tier1Desc || 'Complete primary objective to unlock green extraction perimeter',
        tier2Desc: mission.tier2Desc || 'Clear all remaining hostiles for Tier 2 Bonus (+2 Prestige)'
      };
    }

    /** Campaign 2.0: Evaluate Tier 1 & Tier 2 completion and light the 2.5km perimeter ring GREEN when Tier 1 clears! */
    _updateCampaignTieredObjective(dt) {
      const to = this.world.tieredObjective;
      const perim = this.world.perimeter;
      const ships = this.world.ships || [];
      if (!to || !to.active) return;

      // Track basic combat salvage from enemy kills (Section 11: NO free death handout, keep earned combat salvage!)
      for (let i = 0; i < ships.length; i++) {
        const s = ships[i];
        if (!s || s.alive || s._salvageAwarded) continue;
        if (s.team === 'enemy') {
          s._salvageAwarded = true;
          const sc = (s.def && s.def.scale) || 1;
          this.world.combatSalvageEarned = (this.world.combatSalvageEarned || 0) + (sc >= 6 ? 38 : sc >= 3 ? 22 : 12);
        }
      }

      if (!to.tier1Done) {
        if (this.world.wreckPod && this.world.wreckPod.active) {
          if (this.world.wreckPod.recovered) to.tier1Done = true;
        } else if (this.world.aravelGate && this.world.aravelGate.active) {
          const g = this.world.aravelGate;
          const aliveDemolishers = g.demolishers.filter((d) => d && d.alive).length;
          if (aliveDemolishers === 0) to.tier1Done = true;
        } else if (this.world.capture && this.world.capture.active) {
          if (this.world.capture.state === 'captured') to.tier1Done = true;
        } else if (this.world.convoy && this.world.convoy.active) {
          const c = this.world.convoy;
          if (c.side === 'raid' && c.attackerScore >= 2) to.tier1Done = true;
          if (c.side === 'escort' && c.freightersSafe >= 2) to.tier1Done = true;
        } else {
          let aliveE = 0;
          for (let i = 0; i < ships.length; i++) {
            const s = ships[i];
            if (s && s.team === 'enemy' && s.alive && !s.isFreighter && !s.isCaptureTarget) aliveE++;
          }
          const killed = Math.max(0, to.initEnemies - aliveE);
          if (killed >= Math.max(1, Math.ceil(to.initEnemies * 0.5))) {
            to.tier1Done = true;
          }
        }
      }

      if (to.tier1Done && !to.announcedTier1) {
        to.announcedTier1 = true;
        if (perim) perim.extractReady = true;
        const clearedBeat =
          (this.world.inFlightBeats && this.world.inFlightBeats.cleared) || {
            speaker: 'TACTICAL OPS',
            role: 'OBJECTIVE COMPLETE',
            color: '#34d399',
            text: 'Primary goal secured. Fly out past the green perimeter to extract safely, or wipe the remaining hostiles for a bonus.'
          };
        if (this.hud && typeof this.hud.showCombatRadioToast === 'function') {
          this.hud.showCombatRadioToast(clearedBeat, 6.5);
        }
        if (this.audio && typeof this.audio.playUiBlip === 'function') {
          this.audio.playUiBlip(1.32);
        }
      }
    }

    /** Check whether a sensor line-of-sight segment is blocked by a planet horizon or giant monolith asteroid */
    _isSensorLineOccluded(ax, ay, bx, by) {
      const planets = this.world.planets;
      if (planets && planets.length > 0 && HB.PlanetUtils && HB.PlanetUtils.segmentBlockedByPlanet) {
        if (HB.PlanetUtils.segmentBlockedByPlanet(ax, ay, bx, by, planets, 0)) {
          return true;
        }
      }
      const asts = this.world.asteroids;
      if (asts && asts.length > 0) {
        const dx = bx - ax;
        const dy = by - ay;
        const lenSq = dx * dx + dy * dy;
        if (lenSq > 1) {
          for (let i = 0; i < asts.length; i++) {
            const a = asts[i];
            if (!a || !a.alive || !a.indestructible || (a.radius || 0) < 110) continue;
            const t = HB.Math.clamp(((a.body.x - ax) * dx + (a.body.y - ay) * dy) / lenSq, 0.04, 0.96);
            const cx = ax + dx * t;
            const cy = ay + dy * t;
            const occR = a.radius * 0.88;
            if (HB.Math.distSq(cx, cy, a.body.x, a.body.y) < occR * occR) {
              return true;
            }
          }
        }
      }
      return false;
    }

    /**
     * Thermal / EM Scanner System:
     * - Ships drifting cold are only detected close-up (~1.8km Fighter), thrusting at medium (~4.2km),
     *   and boosting/firing weapons flare bright out to ~9.5km+.
     * - Shared allied datalink reveals contacts spotted by any friendly ship.
     * - Planets & giant monoliths block sensor sightlines beyond close visual range (550m).
     * - Contacts going dark leave a 4-second fading ghost blip at their last-known position.
     */
    _updateSensorDetection(dt, instant) {
      const ships = this.world.ships || [];
      const player = this.world.player;
      if (!player || ships.length === 0) return;

      const isAptitude = Boolean(this.aptitudeTest && this.aptitudeTest.active);
      const playerTeam = player.team || 'player';
      const playerObservers = [];
      const enemyObservers = [];
      for (let i = 0; i < ships.length; i++) {
        const s = ships[i];
        if (!s || !s.alive) continue;
        if (s.team === playerTeam) playerObservers.push(s);
        else if (s.team === 'enemy' && !s.isFreighter) enemyObservers.push(s);
      }

      const canTeamDetect = (observers, target) => {
        if (isAptitude) return true;
        if (target.isOrbitalBase || target.isCaptureTarget || target.isSiegeBastion || target.isGateDemolisher) {
          return true;
        }
        const sigRange = target.sensorDetectRange || 2200;
        for (let o = 0; o < observers.length; o++) {
          const obs = observers[o];
          const d = HB.Math.dist(obs.body.x, obs.body.y, target.body.x, target.body.y);
          if (d <= 550) return true; // Direct close visual contact
          if (d <= sigRange) {
            if (!this._isSensorLineOccluded(obs.body.x, obs.body.y, target.body.x, target.body.y)) {
              return true;
            }
          }
        }
        return false;
      };

      for (let i = 0; i < ships.length; i++) {
        const sh = ships[i];
        if (!sh || !sh.alive) continue;

        if (sh.team === playerTeam) {
          sh.detectedByPlayer = true;
          sh.sensorAlpha = 1;
          sh.detectedByEnemy = canTeamDetect(enemyObservers, sh);
        } else {
          const wasDet = Boolean(sh.detectedByPlayer);
          const nowDet = canTeamDetect(playerObservers, sh);
          sh.detectedByPlayer = nowDet;
          sh.detectedByEnemy = true;

          // Sensor edge "hint of contact" sting when an unseen enemy first approaches 1.48x sensor range
          if (!nowDet && !instant && !sh._sensorHintTriggered && !sh.isFreighter && playerObservers.length > 0) {
            const sigRange = sh.sensorDetectRange || 2200;
            const hintRange = sigRange * 1.48;
            for (let o = 0; o < playerObservers.length; o++) {
              const obs = playerObservers[o];
              const d = HB.Math.dist(obs.body.x, obs.body.y, sh.body.x, sh.body.y);
              if (d <= hintRange) {
                sh._sensorHintTriggered = true;
                if (this.audio && typeof this.audio.triggerSensorContactSting === 'function') {
                  this.audio.triggerSensorContactSting(sh.def ? sh.def.shipClass : 'Fighter', true);
                }
                break;
              }
            }
          }

          if (nowDet && !wasDet && !instant) {
            sh.radarPingFlash = 1.0;
            sh._sensorHintTriggered = true;
            if (!sh.isFreighter && this.audio && typeof this.audio.triggerSensorContactSting === 'function') {
              this.audio.triggerSensorContactSting(sh.def ? sh.def.shipClass : 'Fighter', false);
            }
          }
          if (nowDet) {
            sh.lastKnownPlayerPos = {
              x: sh.body.x,
              y: sh.body.y,
              angle: sh.body.angle,
              age: 0
            };
          } else if (sh.lastKnownPlayerPos) {
            sh.lastKnownPlayerPos.age += dt;
            if (sh.lastKnownPlayerPos.age >= 4.0) {
              sh.lastKnownPlayerPos = null;
            }
          }
          const targetAlpha = nowDet ? 1 : 0;
          sh.sensorAlpha = instant
            ? targetAlpha
            : HB.Math.damp(sh.sensorAlpha !== undefined ? sh.sensorAlpha : targetAlpha, targetAlpha, 7.5, dt);
        }
      }

      // Drop manual/auto lock cleanly if locked enemy went cold or slipped behind a planet/monolith
      if (this.world.lockedTarget && this.world.lockedTarget.detectedByPlayer === false) {
        this.lockedTargetId = null;
        this._syncPrimaryEnemyRef();
      }
    }

    /** Campaign Tactical Lead-Up: play arrival story beat & hold enemies in PATROL until live signature detection */
    _updateEnemyRadarDetection(dt) {
      if (!this.campaignActive || !this.world || !this.world.player) return;
      this.world.matchTime = (this.world.matchTime || 0) + dt;
      const beats = this.world.inFlightBeats;

      // 1. Trigger Commander Arrival Story Beat during the opening approach (~2.6s)
      if (!this.world.inFlightArrivalSent && this.world.matchTime >= 2.6) {
        this.world.inFlightArrivalSent = true;
        if (beats && beats.arrival && this.hud && typeof this.hud.showCombatRadioToast === 'function') {
          this.hud.showCombatRadioToast(beats.arrival, 6.8);
        }
      }

      if (this.world.enemyAlerted !== false) return;

      const player = this.world.player;
      const ships = this.world.ships || [];
      const isConvoyEscort = Boolean(
        this.world.convoy && this.world.convoy.active && this.world.convoy.side === 'escort'
      );

      // Alert patrolling enemies when they detect the player/wingmen via live Thermal Signature,
      // when any enemy takes damage, when Escort raiders spot a freighter, or after 45s safety ceiling.
      let triggered = Boolean(player.detectedByEnemy) || this.world.matchTime >= 45.0;
      if (!triggered) {
        for (let i = 0; i < ships.length; i++) {
          const sh = ships[i];
          if (!sh || !sh.alive) continue;
          if (sh.team === player.team && !sh.isFreighter && sh.detectedByEnemy) {
            triggered = true;
            break;
          }
          if (sh.team === 'enemy' && !sh.isFreighter && !sh.isOrbitalBase) {
            if (sh.hull < sh.maxHull - 1) {
              triggered = true;
              break;
            }
            if (isConvoyEscort && this.world.convoy && this.world.convoy.freighters) {
              for (let fi = 0; fi < this.world.convoy.freighters.length; fi++) {
                const fr = this.world.convoy.freighters[fi];
                if (fr && fr.alive && HB.Math.dist(sh.body.x, sh.body.y, fr.body.x, fr.body.y) <= (fr.sensorDetectRange || 3400)) {
                  triggered = true;
                  break;
                }
              }
            }
          }
          if (triggered) break;
        }
      }

      if (triggered) {
        this.world.enemyAlerted = true;
        if (beats && beats.contact && this.hud && typeof this.hud.showCombatRadioToast === 'function') {
          this.hud.showCombatRadioToast(beats.contact, 5.5);
        }
        if (this.effects && typeof this.effects.spawnCallout === 'function') {
          const spikeHint =
            player.sensorState === 'hot'
              ? 'THERMAL SPIKE DETECTED — HOSTILES CLOSING'
              : 'RADAR CONTACT — HOSTILES CLOSING';
          this.effects.spawnCallout(
            player.body.x,
            player.body.y - 54,
            spikeHint,
            '#fbbf24',
            1.15
          );
        }
        if (this.audio && typeof this.audio.playUiBlip === 'function') {
          this.audio.playUiBlip(1.18);
        }
      }
    }

    /** Section 11: Spawn drifting Wreck Recovery Pod containing the player's dropped Field Mod */
    _spawnWreckRecoveryPod(mission) {
      const px = 480;
      const py = -260;
      this.world.wreckPod = {
        active: true,
        x: px,
        y: py,
        radius: 210,
        progress: 0,
        duration: 4.5,
        recovered: false,
        modId: mission.wreckModId || null,
        modName: mission.wreckModName || 'FIELD MOD'
      };
    }

    _updateWreckRecoveryPod(dt) {
      const wp = this.world.wreckPod;
      const player = this.world.player;
      if (!wp || !wp.active || wp.recovered || !player || !player.alive) return;
      const d = HB.Math.dist(player.body.x, player.body.y, wp.x, wp.y);
      wp.playerInside = d <= wp.radius;
      if (wp.playerInside) {
        wp.progress = Math.min(1, wp.progress + dt / Math.max(1, wp.duration));
        if (wp.progress >= 1) {
          wp.recovered = true;
          this.effects.spawnCallout(
            wp.x,
            wp.y - 44,
            `WRECK RECOVERED: ${wp.modName.toUpperCase()}!`,
            '#52e5b7',
            1.35
          );
          if (this.audio && typeof this.audio.playMatchResult === 'function') {
            this.audio.playMatchResult(true);
          }
        }
      } else {
        wp.progress = Math.max(0, wp.progress - dt * 0.15);
      }
    }

    /** Act 3 Finale: Spawn the Ancient Aravel Gate Megastructure + Union Gate-Buster Demolition Barges */
    _spawnAravelGateSetPiece(mission) {
      const gx = 0;
      const gy = -520;
      const uFac = HB.Factions ? HB.Factions.getFaction('union') : null;
      const uCols = (uFac && uFac.colors) || {};
      const demolishers = [];
      const coords = [
        { x: 650, y: -1650 },
        { x: 1450, y: -1450 }
      ];
      for (let i = 0; i < coords.length; i++) {
        const b = new HB.Ship({
          id: `union_gate_buster_${i + 1}`,
          name: `UNION GATE-BUSTER 0${i + 1}`,
          team: 'enemy',
          factionId: 'union',
          diplomacy: this.world.diplomacy,
          isPlayer: false,
          shipDefId: 'corvette_mk1',
          x: coords[i].x,
          y: coords[i].y,
          angle: Math.atan2(gy - coords[i].y, gx - coords[i].x),
          colors: {
            hull: '#d1fae5',
            trim: uCols.accent || '#34d399',
            engine: '#4ade80',
            boost: '#bef264',
            shield: '#34d399'
          }
        });
        b.isGateDemolisher = true;
        this.world.ships.push(b);
        this.world.ais.push(this._createAI(b));
        demolishers.push(b);
      }
      this.world.aravelGate = {
        active: true,
        x: gx,
        y: gy,
        radius: 210,
        integrity: 100,
        demolishers,
        pulsePhase: 0
      };
    }

    _updateAravelGateSetPiece(dt) {
      const g = this.world.aravelGate;
      if (!g || !g.active) return;
      g.pulsePhase += dt * 1.4;
      for (let i = 0; i < g.demolishers.length; i++) {
        const d = g.demolishers[i];
        if (!d || !d.alive) continue;
        const dist = HB.Math.dist(d.body.x, d.body.y, g.x, g.y);
        if (dist < g.radius + 130) {
          g.integrity = Math.max(15, g.integrity - dt * 1.8);
        }
      }
    }

    /** Section 10: Initialize the 20-Event "Living Sector Deck" Mid-Fight Director */
    _initLivingSectorEvents(rolledEvents, mission) {
      const queue = (rolledEvents || []).map((ev, idx) => ({
        def: ev,
        triggerAt: idx === 0 ? 28 + Math.random() * 10 : 54 + Math.random() * 12,
        triggered: false
      }));
      this.world.sectorEvents = {
        active: true,
        elapsed: 0,
        queue,
        triggeredIds: [],
        rings: [], // { id, kind, label, x, y, radius, progress, duration, color, completed, vx, vy, shipRef }
        trackedShips: [], // { kind, ship, timer, rewardApplied }
        results: {
          heroicRescue: false,
          bonusPrestige: 0,
          bonusPrestigeReason: '',
          bonusSalvage: 0,
          fuelStarvedFaction: null,
          revealHiddenSector: false,
          grantDrydockDiscount: false,
          bonusModRoll: false,
          unionTrustBonus: 0
        },
        mission
      };
    }

    /** Tick queued Living Sector Events, proximity hold-rings, timed ally helpers & Solar Flare */
    _updateLivingSectorEvents(dt) {
      const se = this.world.sectorEvents;
      const player = this.world.player;
      if (!se || !se.active || !player || !player.alive) return;
      se.elapsed += dt;

      // Solar Flare countdown (Event #18)
      if ((this.world.solarFlareTimer || 0) > 0) {
        this.world.solarFlareTimer = Math.max(0, this.world.solarFlareTimer - dt);
        if (this.world.solarFlareTimer <= 0 && this._solarFlareBackup) {
          this._solarFlareBackup.forEach((entry) => {
            if (entry.ship && entry.ship.def) {
              entry.ship.def.shieldEnergyPerDamage = entry.origDrain;
            }
          });
          this._solarFlareBackup = null;
        }
      }

      // Trigger queued events at their natural moment (30s+ or immediately after Tier 1 unlocks!)
      const tier1 = Boolean(this.world.tieredObjective && this.world.tieredObjective.tier1Done);
      for (let i = 0; i < se.queue.length; i++) {
        const item = se.queue[i];
        if (item.triggered) continue;
        if (se.elapsed >= item.triggerAt || (i === 0 && tier1 && se.elapsed >= 12)) {
          item.triggered = true;
          this._triggerLivingSectorEvent(item.def);
        }
      }

      // Tick proximity hold-rings (Repair Tender, Stranded Pilot, Wiping Buoy, Jettisoned Core, Black-Box Beacon)
      for (let i = 0; i < se.rings.length; i++) {
        const r = se.rings[i];
        if (r.completed) continue;
        if (r.shipRef && r.shipRef.alive) {
          r.x = r.shipRef.body.x;
          r.y = r.shipRef.body.y;
        } else {
          r.x += (r.vx || 0) * dt;
          r.y += (r.vy || 0) * dt;
        }
        const d = HB.Math.dist(player.body.x, player.body.y, r.x, r.y);
        r.playerInside = d <= r.radius;
        if (r.playerInside) {
          r.progress = Math.min(1, r.progress + dt / Math.max(1, r.duration));
          if (r.progress >= 1) {
            r.completed = true;
            this._completeSectorEventRing(r);
          }
        } else {
          r.progress = Math.max(0, r.progress - dt * 0.14);
        }
      }

      // Tick tracked ships (Big Brother timer, Stray Tanker / Smuggler / Bounty Hunter kills, Eager Rookie / Disabled Corvette survival)
      for (let i = 0; i < se.trackedShips.length; i++) {
        const ts = se.trackedShips[i];
        if (ts.done) continue;
        if (ts.kind === 'big_brother') {
          ts.timer -= dt;
          if (ts.timer <= 0 && ts.ship && ts.ship.alive) {
            ts.done = true;
            ts.ship.alive = false;
            this.effects.spawnCallout(ts.ship.body.x, ts.ship.body.y - 36, 'BIG BROTHER JUMPING OUT!', '#52e5b7', 1.1);
          }
        } else if (ts.kind === 'stray_tanker' && ts.ship && !ts.ship.alive) {
          ts.done = true;
          se.results.fuelStarvedFaction = this.enemyFaction || 'concord';
          this.effects.spawnCallout(player.body.x, player.body.y - 60, 'STRAY TANKER SUNK — ENEMY FUEL STARVED!', '#f59e0b', 1.25);
        } else if (ts.kind === 'smuggler_sprint' && ts.ship && !ts.ship.alive) {
          ts.done = true;
          se.results.bonusSalvage += 55;
          this.effects.spawnCallout(player.body.x, player.body.y - 60, 'SMUGGLER INTERCEPTED (+55 SALVAGE)!', '#facc15', 1.25);
        } else if (ts.kind === 'bounty_hunter' && ts.ship && !ts.ship.alive) {
          ts.done = true;
          se.results.bonusPrestige += 2;
          se.results.bonusPrestigeReason = 'Bounty Hunter downed';
          this.effects.spawnCallout(player.body.x, player.body.y - 60, 'BOUNTY HUNTER DOWNED (+2 PRESTIGE)!', '#fb7185', 1.3);
        } else if (ts.kind === 'disabled_corvette' && ts.ship && ts.ship.alive) {
          const distEdge = Math.hypot(ts.ship.body.x, ts.ship.body.y);
          if (distEdge >= 2100) {
            ts.done = true;
            ts.ship.alive = false;
            se.results.bonusPrestige += 1;
            se.results.bonusPrestigeReason = 'Disabled Corvette escorted';
            se.results.bonusSalvage += 35;
            this.effects.spawnCallout(player.body.x, player.body.y - 60, 'DISABLED CORVETTE SAFE (+1 PR · +35 SALVAGE)!', '#52e5b7', 1.25);
          }
        }
      }
    }

    _completeSectorEventRing(r) {
      const se = this.world.sectorEvents;
      const player = this.world.player;
      if (!se || !player) return;
      if (r.kind === 'repair_tender') {
        const heal = Math.round(player.maxHull * 0.35);
        player.hull = Math.min(player.maxHull, player.hull + heal);
        this.effects.spawnCallout(player.body.x, player.body.y - 54, `HULL PATCHED (+${heal} HP)!`, '#34d399', 1.28);
      } else if (r.kind === 'stranded_pilot') {
        se.results.heroicRescue = true;
        this.effects.spawnCallout(r.x, r.y - 44, 'PILOT RESCUED (+1 PRESTIGE)!', '#38bdf8', 1.3);
      } else if (r.kind === 'wiping_buoy') {
        se.results.revealHiddenSector = true;
        this.effects.spawnCallout(r.x, r.y - 44, 'NAV-LOGS DECODED — HIDDEN SECTOR REVEALED!', '#38bdf8', 1.3);
      } else if (r.kind === 'jettisoned_core') {
        se.results.bonusModRoll = true;
        this.effects.spawnCallout(r.x, r.y - 44, 'HIGH-TECH CORE SCOOPED — BONUS FIELD MOD!', '#facc15', 1.3);
      } else if (r.kind === 'black_box_beacon') {
        se.results.grantDrydockDiscount = true;
        this.effects.spawnCallout(r.x, r.y - 44, 'BLACK-BOX RECOVERED — 40% OFF NEXT DRYDOCK!', '#facc15', 1.3);
      }
      if (this.audio && typeof this.audio.playUiBlip === 'function') this.audio.playUiBlip(1.4);
    }

    /** Execute any of the 20 Living Sector Deck events in live combat */
    _triggerLivingSectorEvent(ev) {
      const se = this.world.sectorEvents;
      const player = this.world.player;
      if (!ev || !se || !player) return;
      se.triggeredIds.push(ev.id);

      // Show crisp 1984 OVA mid-fight radio toast cleanly in the top HUD stack
      if (this.hud && typeof this.hud.showCombatRadioToast === 'function') {
        this.hud.showCombatRadioToast(
          {
            speaker: ev.radioSpeaker,
            role: `⚡ ${ev.name.toUpperCase()}`,
            color: ev.radioColor,
            text: ev.radioText
          },
          5.5
        );
      }

      const ang = Math.random() * Math.PI * 2;
      const clampAbovePlanet = (px, py, pad) => {
        const planet = this.world.planets && this.world.planets[0] ? this.world.planets[0] : null;
        if (!planet) return { x: Math.round(px), y: Math.round(py) };
        const dx = px - planet.x;
        const dy = py - planet.y;
        const d = Math.hypot(dx, dy);
        const minR = (planet.atmosphereRadius || planet.radius + 1700) + (pad || 1800);
        if (d < minR) {
          const a = d > 1 ? Math.atan2(dy, dx) : -Math.PI * 0.5;
          return {
            x: Math.round(planet.x + Math.cos(a) * minR),
            y: Math.round(planet.y + Math.sin(a) * minR)
          };
        }
        return { x: Math.round(px), y: Math.round(py) };
      };
      const nearPt = clampAbovePlanet(
        player.body.x + Math.cos(ang) * 620,
        player.body.y + Math.sin(ang) * 620,
        1400
      );
      const sx = nearPt.x;
      const sy = nearPt.y;
      // Hostile reinforcements warp in at radar approach distance (~2.5km) so players have scanner warning!
      const hostilePt = clampAbovePlanet(
        player.body.x + Math.cos(ang) * 2550,
        player.body.y + Math.sin(ang) * 2550,
        2000
      );
      const hx = hostilePt.x;
      const hy = hostilePt.y;
      const campAct =
        this.campaignActive && this.campaign && this.campaign.state
          ? this.campaign.state.act || 1
          : 2;
      const pFac = this.playerFaction || 'treaty';
      const eFac = this.enemyFaction || 'concord';
      const thirdFac = ['treaty', 'concord', 'freehold'].find((f) => f !== pFac && f !== eFac) || 'freehold';

      const spawnEventShip = (cfg) => {
        const isHostileEv = cfg && cfg.team === 'enemy';
        const baseX = cfg && cfg.x !== undefined ? cfg.x : isHostileEv ? hx : sx;
        const baseY = cfg && cfg.y !== undefined ? cfg.y : isHostileEv ? hy : sy;
        const safePt = clampAbovePlanet(baseX, baseY, 1600);
        const sh = new HB.Ship(
          Object.assign(
            {
              diplomacy: this.world.diplomacy,
              isPlayer: false,
              x: safePt.x,
              y: safePt.y,
              angle: Math.atan2(player.body.y - safePt.y, player.body.x - safePt.x)
            },
            cfg,
            { x: safePt.x, y: safePt.y }
          )
        );
        this.world.ships.push(sh);
        this.world.ais.push(this._createAI(sh));
        return sh;
      };

      switch (ev.id) {
        case 'big_brother': {
          const vet = spawnEventShip({
            id: 'evt_big_brother',
            name: 'VETERAN · BIG BROTHER',
            team: 'player',
            factionId: pFac,
            shipDefId: 'corvette_mk1'
          });
          se.trackedShips.push({ kind: 'big_brother', ship: vet, timer: 45, done: false });
          break;
        }
        case 'eager_rookie': {
          const rook = spawnEventShip({
            id: 'evt_eager_rookie',
            name: 'ROOKIE "PIP"',
            team: 'player',
            factionId: pFac,
            shipDefId: 'fighter_mk1'
          });
          se.trackedShips.push({ kind: 'eager_rookie', ship: rook, done: false });
          break;
        }
        case 'reactor_misfire': {
          const target = this.world.ships.find((s) => s && s.team === 'enemy' && s.alive && !s.isFreighter);
          if (target) {
            target.energy = 0;
            target.shieldActive = false;
            target.overheated = true;
            target.overheatStallTimer = 10.0;
            this.effects.spawnCallout(target.body.x, target.body.y - 48, 'CORE VENTING — SHIELDS DOWN 10S!', '#52e5b7', 1.25);
          }
          break;
        }
        case 'repair_tender': {
          const tug = spawnEventShip({
            id: 'evt_repair_tender',
            name: 'REPAIR TUG-09',
            team: 'player',
            factionId: 'union',
            shipDefId: 'freighter_mk1'
          });
          se.rings.push({
            id: 'ring_repair',
            kind: 'repair_tender',
            label: 'REPAIR TUG (5S HULL PATCH)',
            x: tug.body.x,
            y: tug.body.y,
            radius: 220,
            progress: 0,
            duration: 5.0,
            color: '#34d399',
            completed: false,
            shipRef: tug
          });
          break;
        }
        case 'union_clearance': {
          const buoy = new HB.Ship({
            id: 'evt_union_buoy',
            name: 'UNION ALLY TURRET',
            team: 'player',
            factionId: 'union',
            diplomacy: this.world.diplomacy,
            isPlayer: false,
            shipDefId: 'orbital_sat_mk1',
            x: player.body.x + 260,
            y: player.body.y - 180,
            angle: 0
          });
          buoy.isOrbitalBase = true;
          this.world.ships.push(buoy);
          break;
        }
        case 'stray_tanker': {
          const tanker = spawnEventShip({
            id: 'evt_stray_tanker',
            name: 'STRAY FUEL TANKER',
            team: 'enemy',
            factionId: eFac,
            shipDefId: 'freighter_mk1',
            x: player.body.x + Math.cos(ang) * 1850,
            y: player.body.y + Math.sin(ang) * 1850
          });
          se.trackedShips.push({ kind: 'stray_tanker', ship: tanker, done: false });
          break;
        }
        case 'jettisoned_core': {
          se.rings.push({
            id: 'ring_core',
            kind: 'jettisoned_core',
            label: 'JETTISONED CORE (4S FOR FIELD MOD)',
            x: player.body.x + 360,
            y: player.body.y - 240,
            vx: 10,
            vy: -8,
            radius: 175,
            progress: 0,
            duration: 4.0,
            color: '#facc15',
            completed: false
          });
          break;
        }
        case 'smuggler_sprint': {
          const smug = spawnEventShip({
            id: 'evt_smuggler',
            name: 'QUIET SMUGGLER (+55 SALVAGE)',
            team: 'enemy',
            factionId: thirdFac,
            shipDefId: 'fighter_mk1',
            x: player.body.x + Math.cos(ang) * 1850,
            y: player.body.y + Math.sin(ang) * 1850
          });
          se.trackedShips.push({ kind: 'smuggler_sprint', ship: smug, done: false });
          break;
        }
        case 'bounty_hunter': {
          const bh = spawnEventShip({
            id: 'evt_bounty_hunter',
            name: 'BOUNTY ACE (+2 PR)',
            team: 'enemy',
            factionId: eFac,
            shipDefId: campAct === 1 ? 'fighter_mk1' : 'corvette_mk1'
          });
          se.trackedShips.push({ kind: 'bounty_hunter', ship: bh, done: false });
          break;
        }
        case 'jealous_showoff': {
          const rival = spawnEventShip({
            id: 'evt_jealous_showoff',
            name: 'CAPT. VERRICK (RIVAL)',
            team: 'player',
            factionId: pFac,
            shipDefId: 'corvette_mk1'
          });
          se.trackedShips.push({ kind: 'jealous_showoff', ship: rival, done: false });
          break;
        }
        case 'stranded_pilot': {
          se.rings.push({
            id: 'ring_pod',
            kind: 'stranded_pilot',
            label: 'ESCAPE POD · RESCUE (5S · +1 PR)',
            x: player.body.x - 340,
            y: player.body.y + 240,
            vx: -8,
            vy: 6,
            radius: 185,
            progress: 0,
            duration: 5.0,
            color: '#38bdf8',
            completed: false
          });
          break;
        }
        case 'union_distress': {
          const barge = spawnEventShip({
            id: 'evt_union_barge',
            name: 'HEARTH GRAIN BARGE',
            team: 'player',
            factionId: 'union',
            shipDefId: 'freighter_mk1',
            x: player.body.x + 320,
            y: player.body.y + 260
          });
          spawnEventShip({
            id: 'evt_union_raider',
            name: 'BARGE RAIDER',
            team: 'enemy',
            factionId: 'freehold',
            shipDefId: 'fighter_mk1',
            x: barge.body.x + 560,
            y: barge.body.y
          });
          se.trackedShips.push({ kind: 'union_distress', ship: barge, done: false });
          break;
        }
        case 'wiping_buoy': {
          se.rings.push({
            id: 'ring_buoy',
            kind: 'wiping_buoy',
            label: 'WIPING SENSOR BUOY (8S · REVEAL HUB)',
            x: player.body.x + 420,
            y: player.body.y + 220,
            vx: 0,
            vy: 0,
            radius: 210,
            progress: 0,
            duration: 8.0,
            color: '#38bdf8',
            completed: false
          });
          break;
        }
        case 'disabled_corvette': {
          const crip = spawnEventShip({
            id: 'evt_disabled_corv',
            name: 'DISABLED CORVETTE',
            team: 'player',
            factionId: pFac,
            shipDefId: 'corvette_mk1',
            x: player.body.x - 240,
            y: player.body.y - 260
          });
          crip.hull = Math.round(crip.maxHull * 0.45);
          if (crip.def) crip.def.maxCruiseSpeed = Math.round((crip.def.maxCruiseSpeed || 220) * 0.55);
          se.trackedShips.push({ kind: 'disabled_corvette', ship: crip, done: false });
          break;
        }
        case 'black_box_beacon': {
          se.rings.push({
            id: 'ring_bbox',
            kind: 'black_box_beacon',
            label: 'BLACK-BOX BEACON (4S · 40% DRYDOCK OFF)',
            x: player.body.x - 360,
            y: player.body.y - 220,
            vx: 4,
            vy: 4,
            radius: 180,
            progress: 0,
            duration: 4.0,
            color: '#facc15',
            completed: false
          });
          break;
        }
        case 'third_party_ambush': {
          const raiderCount = campAct === 1 ? 1 : 2;
          const thirdLabel = (HB.Factions && HB.Factions.getFaction && HB.Factions.getFaction(thirdFac)?.shortName) || thirdFac.toUpperCase();
          for (let k = 0; k < raiderCount; k++) {
            spawnEventShip({
              id: `evt_third_party_${k + 1}`,
              name: `${thirdLabel} RAIDER-0${k + 1}`,
              team: 'enemy',
              factionId: thirdFac,
              shipDefId: 'fighter_mk1',
              x: hx + k * 140,
              y: hy + k * 90
            });
          }
          break;
        }
        case 'lantern_cut_collapse': {
          if (HB.Asteroid) {
            for (let k = 0; k < 6; k++) {
              this.world.asteroids.push(
                new HB.Asteroid({
                  x: player.body.x + HB.Math.randRange(-480, 480),
                  y: player.body.y - 520,
                  radius: HB.Math.randRange(26, 42),
                  vx: HB.Math.randRange(-25, 25),
                  vy: HB.Math.randRange(65, 110)
                })
              );
            }
          }
          break;
        }
        case 'solar_flare': {
          this.world.solarFlareTimer = 15.0;
          this._solarFlareBackup = [];
          for (let i = 0; i < this.world.ships.length; i++) {
            const s = this.world.ships[i];
            if (s && s.def && s.def.hasShield) {
              this._solarFlareBackup.push({ ship: s, origDrain: s.def.shieldEnergyPerDamage || 0.72 });
              s.def.shieldEnergyPerDamage = (s.def.shieldEnergyPerDamage || 0.72) * 2.0;
            }
          }
          break;
        }
        case 'drifting_minefield': {
          const mineDef = HB.Data && HB.Data.getWeapon('drift_mine');
          if (mineDef && HB.Projectile) {
            for (let k = 0; k < 5; k++) {
              this.world.projectiles.push(
                new HB.Projectile({
                  owner: null,
                  team: 'neutral',
                  weapon: mineDef,
                  x: player.body.x + 280 + k * 68,
                  y: player.body.y - 260 + k * 42,
                  angle: Math.PI * 0.5,
                  inheritVx: -14,
                  inheritVy: 22
                })
              );
            }
          }
          break;
        }
        case 'transponder_leak': {
          spawnEventShip({
            id: 'evt_leak_reinforce',
            name: campAct === 1 ? 'INTERCEPTOR PATROL' : 'INTERCEPTOR CORVETTE',
            team: 'enemy',
            factionId: eFac,
            shipDefId: campAct === 1 ? 'fighter_mk1' : 'corvette_mk1'
          });
          break;
        }
        default:
          break;
      }
    }

    /** Phase 2 + Campaign 2.0: Bounded Sector Perimeter (GREEN Tier 1 Safe Extraction Win OR Amber Emergency Retreat!) */
    _updateCampaignPerimeter(dt) {
      const perim = this.world.perimeter;
      const player = this.world.player;
      if (!perim || !perim.active || !player || !player.alive || !this.campaignActive) return;
      // Never force-extract while the player is actively chasing/fighting living Convoy freighters
      if (this.world.convoy && this.world.convoy.active && this.world.convoy.freighters) {
        for (let fi = 0; fi < this.world.convoy.freighters.length; fi++) {
          const f = this.world.convoy.freighters[fi];
          if (f && f.alive && HB.Math.dist(player.body.x, player.body.y, f.body.x, f.body.y) < 2000) {
            perim.timer = Math.max(0, perim.timer - dt * 2.5);
            return;
          }
        }
      }
      const dist = Math.hypot(player.body.x, player.body.y);
      if (dist > perim.radius) {
        perim.timer += dt;
        if (perim.timer >= perim.maxTimer) {
          if (perim.extractReady) {
            this._finishMatch(
              true,
              {
                eyebrow: 'TIER 1 EXTRACTION COMPLETE',
                heading: 'SAFE VICTORY',
                subtitle: 'Primary objective secured — fleet jumped out cleanly across the green perimeter (+1 Prestige).',
                tier: 1
              },
              false
            );
          } else {
            this._finishMatch(
              false,
              {
                eyebrow: 'EMERGENCY JUMP COMPLETE',
                heading: 'DISENGAGED',
                subtitle: 'Fleet jumped clear of the orbital perimeter intact.'
              },
              true
            );
          }
        }
      } else {
        perim.timer = Math.max(0, perim.timer - dt * 2.0);
      }
    }

    /** Unified match completion router (handles Skirmish + Campaign 2.0 Tiered Wins, Wreck Recovery, Living Events & Pivots) */
    _finishMatch(won, customOutcome, disengaged) {
      this.state = won ? 'VICTORY' : 'DEFEAT';
      this.matchStats.fleetSurvivorsText = this._computeFleetSurvivorsSummary();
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
    }

    /** Spawn Aravel Union 3rd-Team Orbital Defense Platform + short-range Frontier Patrol */
    _spawnUnionDetachment(maxScale) {
      const uFac = HB.Factions ? HB.Factions.getFaction('union') : null;
      const uCols = (uFac && uFac.colors) || {};
      const unionColors = {
        hull: '#d1fae5',
        trim: uCols.accent || '#34d399',
        engine: uCols.engine || '#4ade80',
        boost: uCols.boost || '#bef264',
        shield: uCols.shield || '#34d399'
      };
      // Place Union Defense Platform cleanly on a distant flank (>=2,600m clear of main fleets & freighters)
      let platX = 0;
      let platY = this.arenaMode === 'planet' ? -2650 : -2550;
      const minUnionClear = 2600;
      const convoyWps = (this.world.convoy && this.world.convoy.waypoints) || [];
      for (let pass = 0; pass < 4; pass++) {
        let pushed = false;
        for (let s = 0; s < this.world.ships.length; s++) {
          const sh = this.world.ships[s];
          if (!sh || !sh.body || sh.isOrbitalBase) continue;
          const d = HB.Math.dist(platX, platY, sh.body.x, sh.body.y);
          if (d < minUnionClear) {
            const ang = d > 1 ? Math.atan2(platY - sh.body.y, platX - sh.body.x) : -Math.PI * 0.5;
            platX = Math.round(sh.body.x + Math.cos(ang) * (minUnionClear + 200));
            platY = Math.round(sh.body.y + Math.sin(ang) * (minUnionClear + 200));
            pushed = true;
          }
        }
        for (let w = 0; w < convoyWps.length; w++) {
          const d = HB.Math.dist(platX, platY, convoyWps[w].x, convoyWps[w].y);
          if (d < 2200) {
            const ang = d > 1 ? Math.atan2(platY - convoyWps[w].y, platX - convoyWps[w].x) : -Math.PI * 0.5;
            platX = Math.round(convoyWps[w].x + Math.cos(ang) * 2400);
            platY = Math.round(convoyWps[w].y + Math.sin(ang) * 2400);
            pushed = true;
          }
        }
        if (!pushed) break;
      }
      const baseDefId = HB.Data && HB.Data.SHIPS && HB.Data.SHIPS.orbital_base_mk1
        ? 'orbital_base_mk1'
        : 'orbital_bastion_mk1';
      const platform = new HB.Ship({
        id: 'union_platform',
        name: 'UNION DEFENSE PLATFORM',
        team: 'union',
        factionId: 'union',
        diplomacy: this.world.diplomacy,
        isPlayer: false,
        shipDefId: baseDefId,
        autoSafetyFloor: 0.1,
        x: platX,
        y: platY,
        angle: Math.PI * 0.5,
        colors: unionColors
      });
      platform.isOrbitalBase = true;
      this.world.ships.push(platform);
      this.world.unionPlatform = platform;

      const uLoadouts = (uFac && uFac.defaultLoadouts) || {};
      const uSubs = (uFac && uFac.defaultSubsystems) || {
        reactor: 'balanced',
        engine: 'agile',
        shield: 'standard',
        armor: 'heavy'
      };

      // 2 Frontier Militia Dart Fighters orbiting the Defense Platform
      const fSlots = [
        { x: platX - 280, y: platY + 110, ang: 0.4 },
        { x: platX + 280, y: platY + 110, ang: Math.PI - 0.4 }
      ];
      for (let i = 0; i < fSlots.length; i++) {
        const st = fSlots[i];
        const uFight = new HB.Ship({
          id: `union_dart_${i + 1}`,
          name: `MILITIA DART-0${i + 1}`,
          team: 'union',
          factionId: 'union',
          diplomacy: this.world.diplomacy,
          isPlayer: false,
          shipDefId: 'fighter_mk1',
          weaponLoadout: (uLoadouts.fighter_mk1 || ['ballistic_stream', 'dumbfire_rocket']).slice(),
          subsystems: Object.assign({}, uSubs),
          x: st.x,
          y: st.y,
          angle: st.ang,
          colors: unionColors
        });
        this.world.ships.push(uFight);
        this.world.ais.push(this._createAI(uFight));
      }

      // 1 Hearth Picket Corvette (or Dusk Gun-Barge Frigate only in Frigate-scale Act 3 / capital skirmishes)
      const isPlayerFrigate = this.playerShipClass === 'frigate_mk1';
      const escortHull = maxScale >= 6 && (!this.campaignActive || isPlayerFrigate) ? 'frigate_mk1' : 'corvette_mk1';
      const rawMountMap = uLoadouts[escortHull] || null;
      const mountConfigs = {};
      if (rawMountMap) {
        const ks = Object.keys(rawMountMap);
        for (let i = 0; i < ks.length; i++) {
          mountConfigs[ks[i]] = {
            weaponId: rawMountMap[ks[i]].weapon,
            group: rawMountMap[ks[i]].group
          };
        }
      }
      const uEscort = new HB.Ship({
        id: 'union_picket_1',
        name: escortHull === 'frigate_mk1' ? 'DUSK GUN-BARGE' : 'HEARTH PICKET-01',
        team: 'union',
        factionId: 'union',
        diplomacy: this.world.diplomacy,
        isPlayer: false,
        shipDefId: escortHull,
        mountConfigs: Object.keys(mountConfigs).length > 0 ? mountConfigs : undefined,
        autoSafetyFloor: 0.25,
        subsystems: Object.assign({}, uSubs),
        x: platX,
        y: platY + (escortHull === 'frigate_mk1' ? 340 : 280),
        angle: Math.PI * 0.5,
        colors: unionColors
      });
      this.world.ships.push(uEscort);
      this.world.ais.push(this._createAI(uEscort));
    }

    /** Immediately flip Aravel Union hostility if either outside power fires upon Union ships or platforms */
    _notifyUnionProvocation(attacker, target) {
      if (!attacker || !target || target.team !== 'union' || attacker.team === 'union') return;
      const dip = this.world.diplomacy;
      if (!dip) return;
      if (attacker.team === 'player' && !dip.unionHostileToPlayer) {
        dip.unionHostileToPlayer = true;
        dip.unionWarnPlayer = false;
        this.effects.spawnCallout(target.body.x, target.body.y - 36, 'ARAVEL UNION PROVOKED!', '#fb923c', 1.25);
        if (this.audio && typeof this.audio.playUiBlip === 'function') {
          this.audio.playUiBlip(0.72);
        }
      } else if (attacker.team === 'enemy' && !dip.unionHostileToEnemy) {
        dip.unionHostileToEnemy = true;
        dip.unionWarnEnemy = false;
        this.effects.spawnCallout(target.body.x, target.body.y - 36, 'UNION ENGAGING HOSTILES!', '#6ee7b7', 1.15);
      }
    }

    /** Evaluate Aravel Union territorial perimeter encroachment each tick */
    _updateUnionDiplomacy(dt) {
      const plat = this.world.unionPlatform;
      const dip = this.world.diplomacy;
      if (!plat || !plat.alive || !dip) return;
      const perimR = dip.unionPerimeterRadius || 460;
      let playerInside = false;
      let enemyInside = false;

      for (let i = 0; i < this.world.ships.length; i++) {
        const sh = this.world.ships[i];
        if (!sh || !sh.alive || sh.team === 'union' || sh.isFreighter) continue;
        const d = HB.Math.dist(sh.body.x, sh.body.y, plat.body.x, plat.body.y);
        if (d < perimR) {
          if (sh.team === 'player') playerInside = true;
          else if (sh.team === 'enemy') enemyInside = true;
        }
      }

      if (!dip.unionHostileToPlayer) {
        dip.unionWarnPlayer = playerInside;
        if (playerInside) {
          dip.playerPerimeterTimer = (dip.playerPerimeterTimer || 0) + dt;
          if (dip.playerPerimeterTimer >= 3.5) {
            dip.unionHostileToPlayer = true;
            dip.unionWarnPlayer = false;
            this.effects.spawnCallout(plat.body.x, plat.body.y - 44, 'UNION PERIMETER BREACHED!', '#f97316', 1.25);
          }
        } else {
          dip.playerPerimeterTimer = Math.max(0, (dip.playerPerimeterTimer || 0) - dt * 1.5);
        }
      }

      if (!dip.unionHostileToEnemy) {
        dip.unionWarnEnemy = enemyInside;
        if (enemyInside) {
          dip.enemyPerimeterTimer = (dip.enemyPerimeterTimer || 0) + dt;
          if (dip.enemyPerimeterTimer >= 3.5) {
            dip.unionHostileToEnemy = true;
            dip.unionWarnEnemy = false;
            this.effects.spawnCallout(plat.body.x, plat.body.y - 44, 'UNION DEFENDING TERRITORY!', '#6ee7b7', 1.15);
          }
        } else {
          dip.enemyPerimeterTimer = Math.max(0, (dip.enemyPerimeterTimer || 0) - dt * 1.5);
        }
      }
    }

    _getLivingHostiles() {
      const playerTeam = this.world.player ? this.world.player.team : 'player';
      const hostiles = [];
      for (let i = 0; i < this.world.ships.length; i++) {
        const sh = this.world.ships[i];
        if (
          sh &&
          sh.alive &&
          sh.team !== playerTeam &&
          sh.detectedByPlayer !== false &&
          !(typeof sh.isCloakedFrom === 'function' && sh.isCloakedFrom(playerTeam))
        ) {
          hostiles.push(sh);
        }
      }
      hostiles.sort((a, b) => String(a.id || '').localeCompare(String(b.id || '')));
      return hostiles;
    }

    setLockedTarget(ship, options) {
      const opts = options || {};
      const playerTeam = this.world.player ? this.world.player.team : 'player';
      const cloakedHidden = Boolean(
        ship && typeof ship.isCloakedFrom === 'function' && ship.isCloakedFrom(playerTeam)
      );
      if (
        ship &&
        ship.alive &&
        ship.team !== playerTeam &&
        ship.detectedByPlayer !== false &&
        !cloakedHidden
      ) {
        this.lockedTargetId = ship.id;
      } else {
        this.lockedTargetId = null;
      }
      this._syncPrimaryEnemyRef();
      if (!opts.silent && this.world.lockedTarget) {
        this.audio.unlock();
        if (typeof this.audio.playUiBlip === 'function') {
          this.audio.playUiBlip(1.16);
        } else {
          this.audio.playWeaponSwitch();
        }
      }
      if (this.hud && this.world.player) {
        this.hud.update(this.world, this.camera);
      }
      return this.world.lockedTarget;
    }

    cycleLockedTarget(reverse) {
      const hostiles = this._getLivingHostiles();
      if (hostiles.length === 0) {
        this.lockedTargetId = null;
        this._syncPrimaryEnemyRef();
        return null;
      }
      let currIdx = -1;
      for (let i = 0; i < hostiles.length; i++) {
        if (hostiles[i].id === this.lockedTargetId) {
          currIdx = i;
          break;
        }
      }
      const step = reverse ? -1 : 1;
      const nextIdx = currIdx === -1 ? 0 : (currIdx + step + hostiles.length) % hostiles.length;
      return this.setLockedTarget(hostiles[nextIdx]);
    }

    lockHostileNearestPoint(worldX, worldY, maxPickDist) {
      const hostiles = this._getLivingHostiles();
      if (hostiles.length === 0) return null;
      let best = null;
      let bestDist = Infinity;
      for (let i = 0; i < hostiles.length; i++) {
        const sh = hostiles[i];
        const d = HB.Math.dist(worldX, worldY, sh.body.x, sh.body.y);
        if (d < bestDist) {
          bestDist = d;
          best = sh;
        }
      }
      if (!best) return null;
      if (typeof maxPickDist === 'number') {
        const effectivePickR = Math.max(maxPickDist, (best.body.radius || 22) * 1.65);
        if (bestDist > effectivePickR) return null;
      }
      return this.setLockedTarget(best);
    }

    lockHostileNearestCursor(maxPickDist) {
      let wx = this.world.player ? this.world.player.body.x : 0;
      let wy = this.world.player ? this.world.player.body.y : 0;
      if (this.mouseScreenX !== null && this.mouseScreenY !== null) {
        const pt = this.camera.screenToWorld(this.mouseScreenX, this.mouseScreenY);
        wx = pt.x;
        wy = pt.y;
      }
      return this.lockHostileNearestPoint(wx, wy, maxPickDist);
    }

    _syncPrimaryEnemyRef() {
      const player = this.world.player;
      const playerTeam = player ? player.team : 'player';
      let lockedAlive = null;
      let nearestEnemyAlive = null;
      let nearestEnemyDist = Infinity;
      let nearestAnyAlive = null;
      let nearestAnyDist = Infinity;
      let anyHostile = null;

      for (let i = 0; i < this.world.ships.length; i++) {
        const sh = this.world.ships[i];
        if (!sh || sh.team === playerTeam) continue;
        const isNeutralUnion =
          sh.team === 'union' && !(this.world.diplomacy && this.world.diplomacy.unionHostileToPlayer);
        const isHostileCapture = Boolean(sh.isCaptureTarget && sh.captureState === 'hostile');
        const isNeutralBase = Boolean(
          (sh.isOrbitalBase && !sh.isSiegeBastion && !isHostileCapture) || isNeutralUnion
        );
        if (!isNeutralBase) anyHostile = anyHostile || sh;
        if (
          !sh.alive ||
          sh.detectedByPlayer === false ||
          (typeof sh.isCloakedFrom === 'function' && sh.isCloakedFrom(playerTeam))
        ) {
          continue;
        }
        if (this.lockedTargetId && sh.id === this.lockedTargetId) {
          lockedAlive = sh;
        }
        const d = player
          ? HB.Math.dist(player.body.x, player.body.y, sh.body.x, sh.body.y)
          : 0;
        if (!isNeutralBase && d < nearestEnemyDist) {
          nearestEnemyDist = d;
          nearestEnemyAlive = sh;
        }
        if (d < nearestAnyDist) {
          nearestAnyDist = d;
          nearestAnyAlive = sh;
        }
      }

      const activeTarget = lockedAlive || nearestEnemyAlive || (!anyHostile ? nearestAnyAlive : null) || null;
      this.lockedTargetId = activeTarget ? activeTarget.id : null;
      this.world.lockedTarget = activeTarget;
      this.world.enemy = activeTarget || anyHostile;
      this.world.enemyAI = null;
      if (this.world.enemy) {
        for (let i = 0; i < this.world.ais.length; i++) {
          if (this.world.ais[i].ship === this.world.enemy) {
            this.world.enemyAI = this.world.ais[i];
            break;
          }
        }
      }
    }

    _findNearestHostileFor(ship) {
      let best = null;
      let bestDist = Infinity;
      for (let i = 0; i < this.world.ships.length; i++) {
        const cand = this.world.ships[i];
        if (!cand || !cand.alive || cand.team === ship.team) continue;
        if (
          HB.Factions &&
          typeof HB.Factions.areTeamsHostile === 'function' &&
          !HB.Factions.areTeamsHostile(ship.team, cand.team, this.world.diplomacy)
        ) {
          continue;
        }
        const isHostileCapture = Boolean(cand.isCaptureTarget && cand.captureState === 'hostile');
        if (cand.isOrbitalBase && !cand.isSiegeBastion && !isHostileCapture && cand.team !== 'union') continue;
        const d = HB.Math.dist(ship.body.x, ship.body.y, cand.body.x, cand.body.y);
        if (d < bestDist) {
          bestDist = d;
          best = cand;
        }
      }
      return best;
    }

    /** Resolve player homing target: cursor-near hostile -> [TAB] locked target -> nearest hostile */
    _resolvePlayerHomingTarget(player) {
      if (!player || !player.alive) return null;
      const isValidHostile = (cand) => {
        if (!cand || !cand.alive || cand.team === player.team) return false;
        if (
          HB.Factions &&
          typeof HB.Factions.areTeamsHostile === 'function' &&
          !HB.Factions.areTeamsHostile(player.team, cand.team, this.world.diplomacy)
        ) {
          return false;
        }
        const isHostileCapture = Boolean(cand.isCaptureTarget && cand.captureState === 'hostile');
        if (cand.isOrbitalBase && !cand.isSiegeBastion && !isHostileCapture && cand.team !== 'union') return false;
        return true;
      };

      const hasCursor =
        player.controls &&
        typeof player.controls.aimWorldX === 'number' &&
        typeof player.controls.aimWorldY === 'number' &&
        isFinite(player.controls.aimWorldX) &&
        isFinite(player.controls.aimWorldY);

      if (hasCursor) {
        let cursorBest = null;
        let cursorBestDist = 260;
        const ax = player.controls.aimWorldX;
        const ay = player.controls.aimWorldY;
        for (let i = 0; i < this.world.ships.length; i++) {
          const cand = this.world.ships[i];
          if (!isValidHostile(cand)) continue;
          const d = HB.Math.dist(ax, ay, cand.body.x, cand.body.y) - (cand.body.radius || 20);
          if (d < cursorBestDist) {
            cursorBestDist = d;
            cursorBest = cand;
          }
        }
        if (cursorBest) return cursorBest;
      }

      if (this.world.lockedTarget && isValidHostile(this.world.lockedTarget)) {
        return this.world.lockedTarget;
      }

      return this._findNearestHostileFor(player);
    }

    /** Star-Trek style one-shot bridge alerts when player warship shields cross 50%, 25%, or SHIELDS DOWN */
    _updatePlayerShieldAlerts(player) {
      if (!player || !player.alive || (player.def && player.def.hasShield === false)) return;

      if (player.hasQuadShields && player.shields) {
        const s = player.shields;
        const quads = [
          { key: 'front', label: 'FORE' },
          { key: 'left', label: 'PORT' },
          { key: 'right', label: 'STBD' },
          { key: 'rear', label: 'AFT' }
        ];
        for (let i = 0; i < quads.length; i++) {
          const q = quads[i];
          const k = q.key;
          const pct = player.getQuadShieldRatio(k);
          const isDown = (s.downTimers[k] || 0) > 0;
          let st = s.warnState[k] || 0;

          // Hysteresis reset once quadrant recovers cleanly
          if (!isDown && pct >= 0.65) {
            s.warnState[k] = 0;
            continue;
          } else if (!isDown && pct >= 0.35 && st >= 2) {
            s.warnState[k] = 1;
            continue;
          } else if (!isDown && pct > 0 && st >= 3) {
            s.warnState[k] = 2;
            continue;
          }

          if (isDown && st < 3) {
            s.warnState[k] = 3;
            if (this.hud && typeof this.hud.showCombatRadioToast === 'function') {
              this.hud.showCombatRadioToast(
                {
                  speaker: 'TACTICAL',
                  role: 'SHIELDS',
                  color: '#ff5a5f',
                  text: `${q.label} shields down! Rotate fresh facing (${s.downTimers[k].toFixed(1)}s).`
                },
                3.0
              );
            }
          } else if (!isDown && pct <= 0.25 && pct > 0 && st < 2) {
            s.warnState[k] = 2;
            if (this.effects) {
              this.effects.spawnCallout(
                player.body.x,
                player.body.y - player.body.radius - 16,
                `${q.label} SHIELDS CRITICAL!`,
                '#ff5a5f',
                1.1
              );
            }
            if (this.audio && typeof this.audio.playShieldWarning === 'function') {
              this.audio.playShieldWarning(25);
            }
            if (this.hud && typeof this.hud.showCombatRadioToast === 'function') {
              this.hud.showCombatRadioToast(
                {
                  speaker: 'TACTICAL',
                  role: 'SHIELDS',
                  color: '#ff5a5f',
                  text: `${q.label} shields critical (${Math.round(pct * 100)}%) — angle fresh quadrant!`
                },
                2.6
              );
            }
          } else if (!isDown && pct <= 0.50 && pct > 0.25 && st < 1) {
            s.warnState[k] = 1;
            if (this.effects) {
              this.effects.spawnCallout(
                player.body.x,
                player.body.y - player.body.radius - 16,
                `${q.label} SHIELDS AT 50%!`,
                '#fbbf24',
                1.0
              );
            }
            if (this.audio && typeof this.audio.playShieldWarning === 'function') {
              this.audio.playShieldWarning(50);
            }
          }
        }
        return;
      }

      const pct = HB.Math.clamp(player.energy / Math.max(1, player.maxEnergy), 0, 1);
      const isDown = (player.shieldRebootTimer || 0) > 0;

      if (pct >= 0.65) player._shieldWarn50 = false;
      if (pct >= 0.35) player._shieldWarn25 = false;
      if (!isDown && player.shieldActive) player._shieldWarnDown = false;

      if (isDown && !player._shieldWarnDown) {
        player._shieldWarnDown = true;
        player._shieldWarn50 = true;
        player._shieldWarn25 = true;
        if (this.hud && typeof this.hud.showCombatRadioToast === 'function') {
          this.hud.showCombatRadioToast(
            {
              speaker: 'TACTICAL',
              role: 'SHIELDS',
              color: '#ff5a5f',
              text: `Shields down! Rebooting capacitors (${player.shieldRebootTimer.toFixed(1)}s).`
            },
            3.2
          );
        }
      } else if (!isDown && pct <= 0.25 && pct > 0 && !player._shieldWarn25) {
        player._shieldWarn25 = true;
        player._shieldWarn50 = true;
        if (this.effects) {
          this.effects.spawnCallout(player.body.x, player.body.y - player.body.radius - 16, 'SHIELDS CRITICAL!', '#ff5a5f', 1.15);
        }
        if (this.audio && typeof this.audio.playShieldWarning === 'function') {
          this.audio.playShieldWarning(25);
        }
      } else if (!isDown && pct <= 0.50 && pct > 0.25 && !player._shieldWarn50) {
        player._shieldWarn50 = true;
        if (this.effects) {
          this.effects.spawnCallout(player.body.x, player.body.y - player.body.radius - 16, 'SHIELDS AT 50%!', '#fbbf24', 1.05);
        }
        if (this.audio && typeof this.audio.playShieldWarning === 'function') {
          this.audio.playShieldWarning(50);
        }
      }
    }

    _hasAlliedCombatShips() {
      const player = this.world.player;
      if (!player) return false;
      for (let i = 0; i < this.world.ships.length; i++) {
        const sh = this.world.ships[i];
        if (
          sh &&
          sh.alive &&
          !sh.isPlayer &&
          !sh.isFreighter &&
          !sh.isOrbitalBase &&
          sh.team === player.team
        ) {
          return true;
        }
      }
      return false;
    }

    toggleAutoTurrets() {
      const p = this.world.player;
      if (!p || p.usesSecondaryCapacitor) return;
      p.autoEnabled = !p.autoEnabled;
      this.audio.unlock();
      this.audio.playWeaponSwitch();
      this.hud.update(this.world, this.camera);
    }

    toggleTacticalArcs() {
      this.showTacticalArcs = !this.showTacticalArcs;
      this.world.showTacticalArcs = this.showTacticalArcs;
      this.audio.unlock();
      if (typeof this.audio.playUiBlip === 'function') {
        this.audio.playUiBlip(this.showTacticalArcs ? 1.15 : 0.86);
      } else {
        this.audio.playWeaponSwitch();
      }
      if (this.hud && this.world.player) {
        this.hud.update(this.world, this.camera);
      }
    }

    toggleControlsBar() {
      this.showControlsBar = !this.showControlsBar;
      this.world.showControlsBar = this.showControlsBar;
      this.audio.unlock();
      if (typeof this.audio.playUiBlip === 'function') {
        this.audio.playUiBlip(this.showControlsBar ? 1.08 : 0.84);
      } else {
        this.audio.playWeaponSwitch();
      }
      if (this.hud && typeof this.hud.setControlsBarVisible === 'function') {
        this.hud.setControlsBarVisible(this.showControlsBar);
      }
    }

    _computeFleetSurvivorsSummary() {
      if (this.world.convoy && this.world.convoy.active) {
        const c = this.world.convoy;
        return `SAFE ${c.freightersSafe}/${c.freightersTotal} · RAID ${c.attackerScore}/${c.freightersTotal}`;
      }
      if (this.world.survival && this.world.survival.active) {
        const sv = this.world.survival;
        const wText = sv.maxWaves ? `${sv.wavesCleared}/${sv.maxWaves}` : `${sv.wavesCleared}`;
        return `WAVES ${wText} · KILLS ${sv.kills}`;
      }
      const ships = this.world.ships || [];
      const playerTeam = (this.world.player && this.world.player.team) || 'player';
      let totalAllies = 0;
      let aliveAllies = 0;
      let totalFoes = 0;
      let aliveFoes = 0;
      for (let i = 0; i < ships.length; i++) {
        const sh = ships[i];
        if (!sh || sh.isFreighter || sh.isOrbitalBase) continue;
        if (sh.team === playerTeam) {
          totalAllies++;
          if (sh.alive) aliveAllies++;
        } else {
          totalFoes++;
          if (sh.alive) aliveFoes++;
        }
      }
      if (this.world.siege && this.world.siege.active) {
        const b = this.world.siege.bastion;
        const bPct = b && b.alive ? `${Math.max(1, Math.round((b.hull / b.maxHull) * 100))}%` : 'LOST';
        return `BASTION ${bPct} · ALLIES ${aliveAllies}/${totalAllies} · FOES ${aliveFoes}/${totalFoes}`;
      }
      return `ALLIES ${aliveAllies}/${totalAllies} · FOES ${aliveFoes}/${totalFoes}`;
    }

    setFleetOrder(order) {
      const normalized =
        order === 'escort' || order === 'follow'
          ? 'escort'
          : order === 'attack' || order === 'engage' || order === 'focus'
            ? 'attack'
            : null;
      if (!normalized) return;
      this.world.fleetOrder = normalized;
      const hasAllies = this._hasAlliedCombatShips();

      if (hasAllies) {
        this.audio.unlock();
        if (typeof this.audio.playRadioChirp === 'function') {
          this.audio.playRadioChirp(normalized === 'escort' ? 'follow' : 'engage');
        } else {
          this.audio.playWeaponSwitch();
        }
        const player = this.world.player;
        if (player && player.alive && this.effects) {
          const label =
            normalized === 'escort' ? 'FLEET: ESCORT ME' : 'FLEET: ATTACK FREELY';
          const col = normalized === 'escort' ? '#5ce1ff' : '#52e5b7';
          this.effects.spawnCallout(
            player.body.x,
            player.body.y - (player.body.radius + 26),
            label,
            col,
            1.04
          );
        }
      }

      if (this.hud && this.world.player) {
        this.hud.update(this.world, this.camera);
      }
    }

    startNewMatch() {
      this.audio.unlock();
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
      this.hud.setControlsBarVisible(this.showControlsBar);
      this.canvas.focus();
      this._showJustInTimeCombatHints();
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
      this.audio.updateContinuous(this.world.player, false, this.world);
      if (wasAptitude) {
        this.state = 'LANDING';
        this.hud.setScreenState('LANDING', this.matchStats);
        return;
      }
      this.state = 'TITLE';
      this.hud.setScreenState('TITLE', this.matchStats);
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
        this.audio.updateContinuous(this.world.player, false, this.world);
        if (typeof this.audio.playUiBlip === 'function') {
          this.audio.playUiBlip(0.92);
        }
        this.hud.setScreenState('TACTICAL_PAUSE', this.matchStats);
        this.hud.update(this.world, this.camera);
      } else if (this.state === 'TACTICAL_PAUSE') {
        this.state = 'PLAYING';
        this.world.tacticalPaused = false;
        if (typeof this.audio.playUiBlip === 'function') {
          this.audio.playUiBlip(1.12);
        }
        this.hud.setScreenState('PLAYING', this.matchStats);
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
        this.audio.updateContinuous(this.world.player, false, this.world);
        this.hud.setScreenState('PAUSED', this.matchStats);
      } else if (this.state === 'PAUSED') {
        this.state = 'PLAYING';
        this.world.tacticalPaused = false;
        this.hud.setScreenState('PLAYING', this.matchStats);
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
      this.audio.updateContinuous(this.world.player, this.state === 'PLAYING', this.world);
    }

    toggleMusicMute() {
      this.audio.unlock();
      const muted = this.audio.toggleMusicMute();
      if (this.btnToggleMusic) {
        this.btnToggleMusic.textContent = muted ? 'BGM OFF' : 'BGM';
        this.btnToggleMusic.classList.toggle('muted', muted);
      }
      this.audio.updateContinuous(this.world.player, this.state === 'PLAYING', this.world);
    }

    start() {
      this.lastFrameTime = performance.now();
      const loop = (now) => {
        const rawDt = (now - this.lastFrameTime) / 1000;
        this.lastFrameTime = now;
        const clampedDt = Math.min(rawDt, 0.1);

        this._tick(clampedDt);
        this._renderFrame();
        const isMenu =
          this.state === 'LANDING' ||
          this.state === 'CONTRACT' ||
          this.state === 'TITLE' ||
          this.state === 'BRIEFING';
        if (!isMenu && this.hud && this.hud.elRadarCanvas) {
          this.renderer.renderSectorRadar(this.hud.elRadarCanvas, this.world);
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

      this.audio.updateContinuous(this.world.player, this.state === 'PLAYING', this.world);
      this.hud.update(this.world, this.camera);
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

        // 2. Keep moving rocks/chunks separated cleanly from other asteroids
        for (let i = 0; i < asteroids.length; i++) {
          const a = asteroids[i];
          if (!a.alive) continue;
          for (let j = i + 1; j < asteroids.length; j++) {
            const b = asteroids[j];
            if (!b.alive) continue;
            if (a.body.invMass === 0 && b.body.invMass === 0) continue;
            HB.Physics.resolveCircleCollision(a.body, b.body, 0.35);
          }
        }

        // 3. Ship-vs-Asteroid forgiving Newtonian bounce (0 dmg < 160 u/s, modest scaled dmg >= 160 u/s)
        for (let sIdx = 0; sIdx < ships.length; sIdx++) {
          const ship = ships[sIdx];
          if (!ship.alive) continue;
          for (let aIdx = 0; aIdx < asteroids.length; aIdx++) {
            const ast = asteroids[aIdx];
            if (!ast.alive) continue;
            const col = HB.Physics.resolveCircleCollision(ship.body, ast.body, 0.35);
            if (!col) continue;

            if (col.impactSpeed >= 160) {
              const slamDmg = HB.Math.clamp(Math.round((col.impactSpeed - 150) * 0.045), 4, 18);
              ship.hull = Math.max(0, ship.hull - slamDmg);
              ship.hitFlashTimer = 0.16;
              this.effects.spawnRockImpact(col.x, col.y, Math.random() * HB.Math.TWO_PI, ast.indestructible);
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
              this.effects.spawnRockImpact(col.x, col.y, Math.random() * HB.Math.TWO_PI, ast.indestructible);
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
            this.effects.spawnHitBurst(col.x, col.y, Math.random() * HB.Math.TWO_PI, '#7bf5ce', 8, 22);
            this.audio.playShipCollision(col.impactSpeed, col.x, col.y, this.camera);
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
          this._applyPlayerInputs(player);
        }
        this._updateSensorDetection(dt);
        this._updateEnemyRadarDetection(dt);
        const fleetCtx = {
          fleetOrder: this.world.fleetOrder || 'escort',
          enemyAlerted: this.world.enemyAlerted !== false,
          player: this.world.player,
          lockedTarget: this.world.lockedTarget,
          missionNavPoint: this.world.missionNavPoint || null,
          siegeBastion:
            this.world.siege && this.world.siege.active ? this.world.siege.bastion : null,
          unionPlatform:
            this.world.unionPlatform && this.world.unionPlatform.alive
              ? this.world.unionPlatform
              : null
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
      this._updateVortices(dt);
      this._updateTractorBeams(dt);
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
            this.effects.spawnHitBurst(col.x, col.y, Math.random() * HB.Math.TWO_PI, '#dce8f5', 8, 22);
            if (a.isPlayer || b.isPlayer) {
              this.camera.addShake(HB.Math.clamp(col.impactSpeed / 550, 0.1, 0.35));
            }
            this.audio.playShipCollision(col.impactSpeed, col.x, col.y, this.camera);
          }
        }
      }

      // Update Asteroid Field physics & Ship-vs-Asteroid / Starbase collisions
      this._updateAsteroids(dt);

      // Resolve continuous beams, Particle Lances, Guarded Siphon Tethers, Repulsor cones & Arc lightning (with Asteroid + Planet occlusion!)
      this._updateActiveBeams(dt);
      this._updateLanceDischarges();
      this._updateSpinalDischarges();
      this._updatePpdVolleys(dt);
      this._updateActiveTethers(dt);
      this._updateConeDischarges();
      this._updateEcmDischarges();
      this._updateWildWeaselDecoys(dt);
      this._updateCapitalIonDischarges();
      this._updateCloakStealth(dt);
      this._updateArcDischarges();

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
        if (this.world.convoy && this.world.convoy.active) {
          const c = this.world.convoy;
          const allResolved = c.attackerScore + c.freightersSafe >= c.freightersTotal;
          if (!player.alive || allResolved) {
            this.endDelayTimer += dt;
            if (this.endDelayTimer >= 0.85) {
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
            if (this.endDelayTimer >= 0.85) {
              this._finishMatch(won, this._buildSiegeOutcome(won), false);
            }
          }
        } else if (this.world.survival && this.world.survival.active) {
          const sv = this.world.survival;
          const gauntletWon = Boolean(sv.mode === 'gauntlet' && sv.phase === 'complete' && player.alive);
          const resolved = !player.alive || gauntletWon;
          if (resolved) {
            this.endDelayTimer += dt;
            if (this.endDelayTimer >= 0.85) {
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
            if (this.endDelayTimer >= 0.85) {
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
            if (this.endDelayTimer >= 0.85) {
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

      this.pendingPrimaryShot = false;
      this.pendingSecondaryShot = false;
      this.pendingSecondaryBankShot = false;
    }

    /** Spawn a swirling Gravity Vortex singularity in world space */
    _spawnGravityVortex(proj) {
      const w = proj.weapon;
      const radius = w.vortexRadius || 145;
      const duration = w.vortexDuration || 2.3;
      this.world.vortices.push({
        x: proj.x,
        y: proj.y,
        owner: proj.owner,
        team: proj.team,
        weapon: w,
        radius,
        pullForce: w.vortexPullForce || 54000,
        life: duration,
        maxLife: duration,
        spin: Math.random() * HB.Math.TWO_PI,
        calloutTimer: 0,
        rippleTimer: 0
      });

      if (typeof this.effects.spawnVortexBloom === 'function') {
        this.effects.spawnVortexBloom(proj.x, proj.y, radius);
      } else {
        this.effects.spawnRing(proj.x, proj.y, 8, radius, w.color, 0.35, 3.0);
      }
      if (typeof this.audio.playVortexBloom === 'function') {
        this.audio.playVortexBloom(proj.owner ? proj.owner.def.scale : 1, proj.x, proj.y, this.camera);
      }
      this.camera.addShake(0.24);
    }

    /** Spawn a persistent 140m burning shield-melt Plasma Cloud when a Plasma Mortar detonates */
    _spawnPlasmaCloud(proj) {
      const w = proj.weapon;
      if (!w || !(w.burnDuration > 0)) return;
      if (!this.world.plasmaClouds) this.world.plasmaClouds = [];
      this.world.plasmaClouds.push({
        x: proj.x,
        y: proj.y,
        owner: proj.owner,
        team: proj.team,
        weapon: w,
        radius: w.burnRadius || w.splashRadius || 140,
        dps: w.burnDps || 22,
        life: w.burnDuration || 3.2,
        maxLife: w.burnDuration || 3.2,
        phase: Math.random() * HB.Math.TWO_PI,
        rippleTimer: 0
      });
    }

    /** Tick persistent Plasma Mortar burning clouds (continuous shield-melting Energy DoT) */
    _updatePlasmaClouds(dt) {
      const clouds = this.world.plasmaClouds;
      if (!clouds || clouds.length === 0) return;
      const ships = this.world.ships;
      for (let i = clouds.length - 1; i >= 0; i--) {
        const c = clouds[i];
        c.life -= dt;
        c.phase += dt * 3.1;
        c.rippleTimer = Math.max(0, c.rippleTimer - dt);
        if (c.life <= 0) {
          clouds.splice(i, 1);
          continue;
        }
        const tickDmg = c.dps * dt;
        for (let sIdx = 0; sIdx < ships.length; sIdx++) {
          const target = ships[sIdx];
          if (!target.alive) continue;
          const isHostile =
            HB.Factions && typeof HB.Factions.areTeamsHostile === 'function'
              ? HB.Factions.areTeamsHostile(c.team, target.team, this.world.diplomacy)
              : target.team !== c.team;
          if (!isHostile) continue;
          const d = HB.Math.dist(c.x, c.y, target.body.x, target.body.y);
          if (d > c.radius + target.body.radius) continue;
          const ang = Math.atan2(c.y - target.body.y, c.x - target.body.x);
          const contactR = target.shieldActive ? target.def.shieldRadius : target.body.radius;
          const hitX = target.body.x + Math.cos(ang) * contactR;
          const hitY = target.body.y + Math.sin(ang) * contactR;
          const result = target.applyHit({
            x: hitX,
            y: hitY,
            damage: tickDmg,
            weapon: c.weapon,
            continuous: true,
            suppressRipple: c.rippleTimer > 0
          });
          if (result) {
            if (this.telemetry) this.telemetry.recordHit(c.owner, target, c.weapon, result);
            if (result.blocked && c.rippleTimer <= 0) c.rippleTimer = 0.22;
            if (result.shieldBreak) {
              this.effects.spawnCallout(result.x, result.y, 'SHIELD BREAK!', '#ff6b6b', 1.1);
              this.audio.playShieldBreak(target.def.scale, result.x, result.y, this.camera);
            }
            this._handleDirectionalDamageEvents(target, result);
            if (result.killed) {
              this._onShipDestroyed(target, c.owner);
            }
          }
        }
      }
    }

    /** Update active Gravity Vortices: real applyForce pull + shield-burning Energy DPS + missile/mine crush */
    _updateVortices(dt) {
      this._updatePlasmaClouds(dt);
      const vortices = this.world.vortices;
      const ships = this.world.ships;
      const projectiles = this.world.projectiles;

      for (let i = vortices.length - 1; i >= 0; i--) {
        const v = vortices[i];
        v.life -= dt;
        v.spin += dt * 3.8;
        v.calloutTimer = Math.max(0, v.calloutTimer - dt);
        v.rippleTimer = Math.max(0, v.rippleTimer - dt);

        if (v.life <= 0) {
          vortices.splice(i, 1);
          continue;
        }

        const w = v.weapon;
        const dps = w.damagePerSec || w.damage || 18;

        // 1. Pull hostile ships inward via real PhysicsBody.applyForce & burn shields (1.5x Shield / 0.75x Hull)
        for (let sIdx = 0; sIdx < ships.length; sIdx++) {
          const target = ships[sIdx];
          if (!target.alive || target.team === v.team) continue;

          const dx = v.x - target.body.x;
          const dy = v.y - target.body.y;
          const d = Math.hypot(dx, dy);
          const effR = v.radius + target.body.radius;
          if (d > effR) continue;

          if (d > 8) {
            const distFactor = 0.48 + 0.52 * HB.Math.clamp(1 - d / effR, 0, 1);
            const forceMag = v.pullForce * distFactor;
            target.body.applyForce((dx / d) * forceMag, (dy / d) * forceMag);
          }

          // Continuous shield-melting Energy damage inside vortex well
          const toCoreAngle = Math.atan2(v.y - target.body.y, v.x - target.body.x);
          const hitArc = target.classifyHitArc(v.x, v.y);
          const onShield = hitArc === 'FRONT' && target.shieldActive && target.energy > 0;
          const contactR = onShield ? target.def.shieldRadius : target.body.radius;
          const hitX = target.body.x + Math.cos(toCoreAngle) * contactR;
          const hitY = target.body.y + Math.sin(toCoreAngle) * contactR;

          const suppressRipple = v.rippleTimer > 0;
          const result = target.applyHit({
            x: hitX,
            y: hitY,
            damage: dps * dt,
            weapon: w,
            continuous: true,
            suppressRipple
          });

          if (result) {
            if (this.telemetry) this.telemetry.recordHit(v.owner, target, w, result);
            if (v.owner && v.owner.isPlayer) {
              this.matchStats.playerDamageDealt += result.hullDamage;
              if (result.shieldEnergyDrained > 0) {
                this.matchStats.playerShieldDamageDealt += result.shieldEnergyDrained;
              }
            }
            if (target.isPlayer && result.damageBlocked > 0) {
              this.matchStats.playerDamageBlocked += result.damageBlocked;
            }
            if (result.blocked && !suppressRipple) {
              v.rippleTimer = 0.18;
            }
            if (result.shieldBreak) {
              this.effects.spawnHitBurst(result.x, result.y, toCoreAngle + Math.PI, '#ef5350', 18, 46);
              this.effects.spawnCallout(result.x, result.y, 'SHIELD BREAK!', '#ff6b6b', 1.15);
              this.audio.playShieldBreak(target.def.scale, result.x, result.y, this.camera);
              this.camera.addShake(0.42);
            } else if (v.calloutTimer <= 0) {
              if (result.blocked) {
                this.effects.spawnCallout(result.x, result.y, 'VORTEX', '#b59bff', 0.85);
              }
              v.calloutTimer = 0.38;
            }
            this._handleDirectionalDamageEvents(target, result);
            if (result.killed) {
              this._onShipDestroyed(target);
            }
          }
        }

        // 1b. Tug light Split Chunks & movable asteroids inward via real PhysicsBody.applyForce!
        const asteroids = this.world.asteroids;
        if (asteroids && asteroids.length > 0) {
          for (let aIdx = 0; aIdx < asteroids.length; aIdx++) {
            const ast = asteroids[aIdx];
            if (!ast || !ast.alive || ast.indestructible || ast.body.invMass === 0) continue;
            const dx = v.x - ast.body.x;
            const dy = v.y - ast.body.y;
            const d = Math.hypot(dx, dy);
            const effR = v.radius + ast.radius;
            if (d > effR || d < 8) continue;
            const distFactor = 0.45 + 0.55 * HB.Math.clamp(1 - d / effR, 0, 1);
            const forceMag = v.pullForce * 0.9 * distFactor;
            ast.body.applyForce((dx / d) * forceMag, (dy / d) * forceMag);
          }
        }

        // 2. Pull hostile Swarm Missiles, Siege Torpedoes & Drift Mines inward and crush them at the singularity core!
        for (let mIdx = 0; mIdx < projectiles.length; mIdx++) {
          const m = projectiles[mIdx];
          if (!m.alive || m.team === v.team || !m.isInterceptable()) continue;
          const dx = v.x - m.x;
          const dy = v.y - m.y;
          const d = Math.hypot(dx, dy);
          if (d > v.radius) continue;

          if (d <= 26) {
            const crushDmg = m.maxInterceptHp > 1 ? dps * 2.4 * dt : 99;
            this._damageInterceptable(
              m,
              crushDmg,
              v.owner,
              '#9b7bff',
              m.isMine ? 'CRUSHED' : 'VORTEX PD',
              m.maxInterceptHp > 1
            );
          } else {
            const pullAccel = m.weapon.category === 'torpedo' ? 680 : 1150;
            m.vx += (dx / d) * pullAccel * dt;
            m.vy += (dy / d) * pullAccel * dt;
          }
        }
      }
    }

    /**
     * Resolve continuous Guarded Siphon Tethers with ALL 3 STRICT GUARDRAILS + ASTEROID OCCLUSION:
     * 1. Shield-Only Leech: energy returned ONLY when hitting an active enemy Front Shield (0 on bare hull).
     * 2. Disabled While Own Q-Shield Active: if ship.shieldActive === true, 0 energy returned.
     * 3. Breakable Leash (440m / ±42° hold arc / Asteroid cover): snaps immediately if broken or occluded!
     */
    _updateActiveTethers(dt) {
      const ships = this.world.ships;
      const asteroids = this.world.asteroids;
      const planets = this.world.planets;

      const isOccluded = (x1, y1, x2, y2) =>
        Boolean(
          (asteroids &&
            asteroids.length > 0 &&
            HB.AsteroidUtils &&
            HB.AsteroidUtils.segmentBlockedByAsteroid(x1, y1, x2, y2, asteroids)) ||
            (planets &&
              planets.length > 0 &&
              HB.PlanetUtils &&
              HB.PlanetUtils.segmentBlockedByPlanet(x1, y1, x2, y2, planets))
        );

      for (let i = 0; i < ships.length; i++) {
        const ship = ships[i];
        if (!ship.alive) continue;

        for (let s = 0; s < ship.weapons.length; s++) {
          const slot = ship.weapons[s];
          if (!slot.tetherActive) {
            slot.tetherData = null;
            slot.tetherTarget = null;
            continue;
          }

          const w = slot.def;
          const origin = ship.getMountMuzzleWorldPos(slot);
          const aimAngle = slot.worldAimAngle;
          const maxRange = w.range || 440;
          const acquireCone = w.tetherConeHalfAngle || 35 * HB.Math.DEG_TO_RAD;
          const holdCone = w.tetherHoldHalfAngle || 42 * HB.Math.DEG_TO_RAD;

          // Validate existing latch against Guardrail 3 (breakable 440m leash, hold arc & Asteroid/Planet occlusion!)
          if (slot.tetherTarget) {
            const t = slot.tetherTarget;
            const d = t.alive ? HB.Math.dist(origin.x, origin.y, t.body.x, t.body.y) : Infinity;
            const angTo = t.alive ? Math.atan2(t.body.y - origin.y, t.body.x - origin.x) : 0;
            const relAng = Math.abs(HB.Math.angleDelta(aimAngle, angTo));
            const occluded = t.alive && isOccluded(origin.x, origin.y, t.body.x, t.body.y);
            if (!t.alive || d > maxRange || relAng > holdCone || occluded) {
              // Snap tether cleanly!
              if (typeof this.effects.spawnTetherSnap === 'function') {
                this.effects.spawnTetherSnap(origin.x, origin.y);
              }
              if (typeof this.audio.playTetherSnap === 'function') {
                this.audio.playTetherSnap(origin.x, origin.y, this.camera);
              }
              slot.tetherActive = false;
              slot.tetherTarget = null;
              slot.tetherData = null;
              slot.cooldownTimer = w.cooldown || 0.35;
              continue;
            }
          }

          // Acquire best unoccluded hostile ship inside range & ±35° cone if not yet latched
          if (!slot.tetherTarget) {
            let bestTarget = null;
            let bestDist = Infinity;
            for (let tIdx = 0; tIdx < ships.length; tIdx++) {
              const cand = ships[tIdx];
              if (!cand.alive || cand.team === ship.team) continue;
              const d = HB.Math.dist(origin.x, origin.y, cand.body.x, cand.body.y);
              if (d > maxRange) continue;
              const angTo = Math.atan2(cand.body.y - origin.y, cand.body.x - origin.x);
              if (Math.abs(HB.Math.angleDelta(aimAngle, angTo)) <= acquireCone && d < bestDist) {
                if (isOccluded(origin.x, origin.y, cand.body.x, cand.body.y)) continue;
                bestDist = d;
                bestTarget = cand;
              }
            }
            slot.tetherTarget = bestTarget;
          }

          const target = slot.tetherTarget;
          if (!target) {
            // Unlatched searching filament out along aimAngle (clamped by asteroids & planets)
            let probeLen = Math.min(maxRange * 0.45, 190);
            const pdx = Math.cos(aimAngle);
            const pdy = Math.sin(aimAngle);
            if (planets && planets.length > 0 && HB.PlanetUtils && HB.PlanetUtils.raycastPlanets) {
              const pHit = HB.PlanetUtils.raycastPlanets(origin.x, origin.y, pdx, pdy, probeLen, planets);
              if (pHit) probeLen = pHit.t;
            }
            if (asteroids && asteroids.length > 0 && HB.AsteroidUtils) {
              const hit = HB.AsteroidUtils.raycastAsteroids(
                origin.x,
                origin.y,
                pdx,
                pdy,
                probeLen,
                asteroids
              );
              if (hit) probeLen = hit.t;
            }
            slot.tetherData = {
              startX: origin.x,
              startY: origin.y,
              endX: origin.x + pdx * probeLen,
              endY: origin.y + pdy * probeLen,
              hitTarget: null,
              isLeeching: false,
              isBlocked: false,
              leechedAmount: 0
            };
            continue;
          }

          // Determine contact point on target Front Shield or Hull
          const toOriginAngle = Math.atan2(origin.y - target.body.y, origin.x - target.body.x);
          const hitArc = target.classifyHitArc(origin.x, origin.y);
          const onShield = hitArc === 'FRONT' && target.shieldActive && target.energy > 0;
          const contactR = onShield ? target.def.shieldRadius : target.body.radius;
          const endX = target.body.x + Math.cos(toOriginAngle) * contactR;
          const endY = target.body.y + Math.sin(toOriginAngle) * contactR;

          slot.tetherSparkTimer = Math.max(0, slot.tetherSparkTimer - dt);
          slot.tetherRippleTimer = Math.max(0, slot.tetherRippleTimer - dt);
          slot.tetherCalloutTimer = Math.max(0, slot.tetherCalloutTimer - dt);

          const suppressRipple = slot.tetherRippleTimer > 0;
          const tickDmg = (w.damagePerSec || w.damage || 30) * dt;
          const result = target.applyHit({
            x: endX,
            y: endY,
            damage: tickDmg,
            weapon: w,
            continuous: true,
            suppressRipple
          });

          let isIonLock = false;
          let isIonBlocked = false;

          if (result) {
            if (this.telemetry) this.telemetry.recordHit(ship, target, w, result);
            isIonBlocked = Boolean(result.blocked);
            if (ship.isPlayer) {
              this.matchStats.playerDamageDealt += result.effectiveDamage || result.hullDamage;
              if (result.shieldEnergyDrained > 0) {
                this.matchStats.playerShieldDamageDealt += result.shieldEnergyDrained;
              }
            }
            if (target.isPlayer && result.damageBlocked > 0) {
              this.matchStats.playerDamageBlocked += result.damageBlocked;
            }

            // Shield-Blocked Ion Rule: active enemy shield BLOCKS Ion disruption completely!
            if (!result.blocked && w && w.disruptDuration > 0 && target.alive && typeof target.applyDisruption === 'function') {
              target.applyDisruption(w.disruptDuration, this.effects);
              isIonLock = true;
            }

            if (result.blocked && !suppressRipple) {
              slot.tetherRippleTimer = 0.14;
            }

            if (slot.tetherSparkTimer <= 0) {
              this.effects.spawnBeamSizzle(
                endX,
                endY,
                toOriginAngle,
                result.blocked ? '#cbd5e1' : '#a78bfa'
              );
              slot.tetherSparkTimer = 0.04;
            }

            if (result.shieldBreak) {
              this.effects.spawnHitBurst(result.x, result.y, toOriginAngle, '#ef5350', 18, 46);
              this.effects.spawnCallout(result.x, result.y, 'SHIELD BREAK!', '#ff6b6b', 1.15);
              this.audio.playShieldBreak(target.def.scale, result.x, result.y, this.camera);
              if (target.isPlayer) this.camera.addShake(0.42);
              slot.tetherCalloutDamage = 0;
              slot.tetherCalloutTimer = 0.28;
            } else {
              slot.tetherCalloutDamage += result.effectiveDamage || result.hullDamage;
              if (slot.tetherCalloutTimer <= 0) {
                if (result.blocked) {
                  this.effects.spawnCallout(result.x, result.y, 'ION BLOCKED', '#94a3b8', 0.84);
                } else if (isIonLock) {
                  this.effects.spawnCallout(result.x, result.y, 'ION LOCK', '#c4b5fd', 0.88);
                  slot.tetherCalloutDamage = 0;
                } else if (slot.tetherCalloutDamage >= 1) {
                  this.effects.spawnCallout(
                    result.x,
                    result.y,
                    `-${Math.round(slot.tetherCalloutDamage)}`,
                    '#c4b5fd',
                    0.85
                  );
                  slot.tetherCalloutDamage = 0;
                }
                slot.tetherCalloutTimer = 0.42;
              }
            }

            this._handleDirectionalDamageEvents(target, result);

            if (result.killed) {
              this._onShipDestroyed(target, ship);
              slot.tetherTarget = null;
            }
          }

          slot.tetherData = {
            startX: origin.x,
            startY: origin.y,
            endX,
            endY,
            hitTarget: target,
            isLeeching: isIonLock,
            isBlocked: isIonBlocked,
            leechedAmount: 0
          };
        }
      }
    }

    /** Raycast active Channeled Focus Laser beams from each slot's exact barrel tip & worldAimAngle (occluded by Planets & Asteroids!) */
    _updateActiveBeams(dt) {
      const ships = this.world.ships;
      const projectiles = this.world.projectiles;
      const asteroids = this.world.asteroids;
      const planets = this.world.planets;

      for (let i = 0; i < ships.length; i++) {
        const ship = ships[i];
        if (!ship.alive) continue;

        for (let s = 0; s < ship.weapons.length; s++) {
          const slot = ship.weapons[s];
          if (!slot.beamActive) {
            slot.beamData = null;
            continue;
          }

          const w = slot.def;
          const origin = ship.getMountMuzzleWorldPos(slot);
          const aimAngle = slot.worldAimAngle;
          const dx = Math.cos(aimAngle);
          const dy = Math.sin(aimAngle);
          const beamRangeMult =
            slot.controlGroup === 'secondary_bank'
              ? (ship.def && ship.def.secondaryRangeMult) || 1.0
              : (ship.def && ship.def.primaryRangeMult) || 1.0;
          const maxDist = (w.range || 460) * beamRangeMult;

          let bestDist = maxDist;
          let hitTarget = null;
          let hitAsteroid = null;
          let hitPlanet = null;
          let hitType = 'none';

          // 0. Planet horizon occlusion first!
          if (planets && planets.length > 0 && HB.PlanetUtils && HB.PlanetUtils.raycastPlanets) {
            const pHit = HB.PlanetUtils.raycastPlanets(origin.x, origin.y, dx, dy, bestDist, planets);
            if (pHit) {
              bestDist = pHit.t;
              hitPlanet = pHit.planet;
              hitType = 'planet';
            }
          }

          // 1. Check Asteroid occlusion closer than planet horizon
          if (asteroids && asteroids.length > 0 && HB.AsteroidUtils) {
            const astHit = HB.AsteroidUtils.raycastAsteroids(
              origin.x,
              origin.y,
              dx,
              dy,
              bestDist,
              asteroids
            );
            if (astHit) {
              bestDist = astHit.t;
              hitAsteroid = astHit.asteroid;
              hitPlanet = null;
              hitType = 'asteroid';
            }
          }

          // 2. Check hostile ships closer than any blocking asteroid/planet
          for (let tIdx = 0; tIdx < ships.length; tIdx++) {
            const target = ships[tIdx];
            if (!target.alive || target.team === ship.team) continue;

            let shipHitT = null;
            let shipHitType = 'none';

            if (target.shieldActive && target.energy > 0) {
              const tShield = HB.Math.rayCircleIntersect(
                origin.x,
                origin.y,
                dx,
                dy,
                bestDist,
                target.body.x,
                target.body.y,
                target.def.shieldRadius
              );
              if (tShield !== null) {
                const sx = origin.x + dx * tShield;
                const sy = origin.y + dy * tShield;
                if (target.classifyHitArc(sx, sy) === 'FRONT') {
                  shipHitT = tShield;
                  shipHitType = 'shield';
                }
              }
            }

            if (shipHitT === null) {
              const tHull = HB.Math.rayCircleIntersect(
                origin.x,
                origin.y,
                dx,
                dy,
                bestDist,
                target.body.x,
                target.body.y,
                target.body.radius
              );
              if (tHull !== null) {
                shipHitT = tHull;
                shipHitType = 'ship';
              }
            }

            if (shipHitT !== null && shipHitT <= bestDist) {
              bestDist = shipHitT;
              hitTarget = target;
              hitAsteroid = null;
              hitPlanet = null;
              hitType = shipHitType;
            }
          }

          const endX = origin.x + dx * bestDist;
          const endY = origin.y + dy * bestDist;

          slot.beamData = {
            startX: origin.x,
            startY: origin.y,
            endX,
            endY,
            angle: aimAngle,
            hitType,
            hitTarget,
            hitAsteroid,
            hitPlanet,
            ramp: HB.Math.clamp(slot.beamRamp !== undefined ? slot.beamRamp : slot.beamHeat || 0, 0, 1)
          };

          const secBeamMult =
            slot.controlGroup === 'secondary_bank' && ship.def && ship.def.secondaryPowerMult
              ? ship.def.secondaryPowerMult
              : 1.0;

          for (let mIdx = 0; mIdx < projectiles.length; mIdx++) {
            const missile = projectiles[mIdx];
            if (!missile.alive || missile.team === ship.team || !missile.isInterceptable()) continue;
            const sliceR = (missile.weapon.interceptRadius || 15) + 5;
            const dSq = HB.Math.pointToSegmentDistSq(
              missile.x,
              missile.y,
              origin.x,
              origin.y,
              endX,
              endY
            );
            if (dSq <= sliceR * sliceR) {
              const sliceDmg =
                missile.maxInterceptHp > 1
                  ? (w.antiOrdnanceDamage || w.damagePerSec || 34) * 1.65 * secBeamMult * dt
                  : 99;
              this._damageInterceptable(
                missile,
                sliceDmg,
                ship,
                missile.isMine ? '#ff9f43' : w.color,
                missile.isMine ? 'MINE CLEAR' : 'BEAM SLICE',
                missile.maxInterceptHp > 1
              );
            }
          }

          slot.beamSparkTimer = Math.max(0, slot.beamSparkTimer - dt);
          slot.beamRippleTimer = Math.max(0, slot.beamRippleTimer - dt);
          slot.beamCalloutTimer = Math.max(0, slot.beamCalloutTimer - dt);

          if (hitPlanet) {
            if (slot.beamSparkTimer <= 0) {
              const outAng = Math.atan2(endY - hitPlanet.y, endX - hitPlanet.x);
              this.effects.spawnBeamSizzle(endX, endY, outAng, '#ff9848');
              slot.beamSparkTimer = 0.04;
            }
          } else if (hitAsteroid && hitAsteroid.alive) {
            const tickDmg = (w.damagePerSec || w.damage || 28) * secBeamMult * dt;
            this._resolveAsteroidHit(hitAsteroid, w, endX, endY, dx, dy, tickDmg, true);
            if (slot.beamSparkTimer <= 0) {
              this.effects.spawnBeamSizzle(endX, endY, aimAngle + Math.PI, '#c8b498');
              slot.beamSparkTimer = 0.04;
            }
          } else if (hitTarget && hitTarget.alive) {
            const suppressRipple = slot.beamRippleTimer > 0;
            const rampFrac = HB.Math.clamp(
              slot.beamRamp !== undefined ? slot.beamRamp : slot.beamHeat || 0,
              0,
              1
            );
            const rampMin = w.beamRampMin !== undefined ? w.beamRampMin : 1.0;
            const rampMax = w.beamRampMax !== undefined ? w.beamRampMax : 1.0;
            const rampMult = HB.Math.lerp(rampMin, rampMax, rampFrac);
            const tickDmg = (w.damagePerSec || w.damage || 28) * rampMult * secBeamMult * dt;
            const beamArmorD =
              w.beamArmorDMin !== undefined
                ? HB.Math.lerp(w.beamArmorDMin, w.beamArmorDMax || w.beamArmorDMin, rampFrac)
                : undefined;
            const result = hitTarget.applyHit({
              x: endX,
              y: endY,
              damage: tickDmg,
              effectiveHitSize: beamArmorD,
              weapon: w,
              impulseX: dx * (w.impactImpulsePerSec || 0) * dt,
              impulseY: dy * (w.impactImpulsePerSec || 0) * dt,
              continuous: true,
              suppressRipple
            });

            if (result) {
              if (this.telemetry) this.telemetry.recordHit(ship, hitTarget, w, result);
              if (ship.isPlayer) {
                this.matchStats.playerDamageDealt += result.hullDamage;
                if (result.shieldEnergyDrained > 0) {
                  this.matchStats.playerShieldDamageDealt += result.shieldEnergyDrained;
                }
              }
              if (hitTarget.isPlayer && result.damageBlocked > 0) {
                this.matchStats.playerDamageBlocked += result.damageBlocked;
              }
              this._handleDirectionalDamageEvents(hitTarget, result);

              if (result.blocked && !suppressRipple) {
                slot.beamRippleTimer = 0.13;
              }

              if (slot.beamSparkTimer <= 0) {
                this.effects.spawnBeamSizzle(
                  endX,
                  endY,
                  aimAngle + Math.PI,
                  result.blocked ? '#7be0ff' : w.color
                );
                slot.beamSparkTimer = 0.032;
              }

              if (result.shieldBreak) {
                this.effects.spawnHitBurst(
                  result.x,
                  result.y,
                  aimAngle + Math.PI,
                  '#ef5350',
                  18,
                  46
                );
                this.effects.spawnCallout(result.x, result.y, 'SHIELD BREAK!', '#ff6b6b', 1.15);
                this.audio.playShieldBreak(hitTarget.def.scale, result.x, result.y, this.camera);
                if (hitTarget.isPlayer) this.camera.addShake(0.42);
                slot.beamCalloutDamage = 0;
                slot.beamCalloutTimer = 0.25;
              } else {
                slot.beamCalloutDamage += result.hullDamage;
                slot.beamCalloutArc = result.arc;
                slot.beamCalloutBlocked = result.blocked;
                slot.beamCalloutResisted = result.resisted;
                slot.beamCalloutX = result.x;
                slot.beamCalloutY = result.y;

                if (slot.beamCalloutTimer <= 0) {
                  if (result.blocked) {
                    const txt = result.resisted ? 'RESISTED' : 'SHIELD';
                    const col = result.resisted ? '#d0b892' : '#5ce1ff';
                    this.effects.spawnCallout(result.x, result.y, txt, col, 0.86);
                  } else if (slot.beamCalloutDamage >= 1) {
                    const shown = Math.round(slot.beamCalloutDamage);
                    const isAntiHull = w.hullDamageMult > 1.0;
                    const dmgCol = isAntiHull ? '#ffb84d' : '#b8d4e8';
                    this.effects.spawnCallout(result.x, result.y, `-${shown}`, dmgCol, isAntiHull ? 0.96 : 0.86);
                    slot.beamCalloutDamage = 0;
                  }
                  slot.beamCalloutTimer = 0.26;
                }
              }

              if (result.killed) {
                this._onShipDestroyed(hitTarget);
              }
            }
          }
        }
      }
    }

    /**
     * Unified interceptable ordnance damage helper:
     * - 1-HP Swarm Missiles & Drift Mines pop immediately as before.
     * - 28-HP Armored Siege Torpedoes spark/chip on light hits and explode once HP reaches 0!
     */
    _damageInterceptable(missile, damage, attacker, accentColor, labelOverride, isContinuous) {
      if (!missile || !missile.alive || !missile.isInterceptable()) return { destroyed: false };
      const res = missile.applyInterceptDamage(damage);
      if (this.playtest && this.playtest.active && typeof this.playtest.onOrdnanceIntercepted === 'function') {
        this.playtest.onOrdnanceIntercepted(missile, attacker, res);
      }
      const isTorp = missile.weapon.category === 'torpedo';

      if (res.destroyed) {
        if (attacker && attacker.isPlayer && !missile.isMine) {
          this.matchStats.playerMissilesShotDown += 1;
        }
        if (isTorp) {
          this.effects.spawnInterceptPop(missile.x, missile.y, '#ff7b38');
          this.effects.spawnRing(missile.x, missile.y, 6, 46, '#ffb84d', 0.28, 2.8);
          this.effects.spawnCallout(
            missile.x,
            missile.y,
            labelOverride || 'TORP KILL',
            '#ffd166',
            1.02
          );
        } else {
          this.effects.spawnInterceptPop(
            missile.x,
            missile.y,
            missile.isMine ? '#ff9f43' : accentColor || '#ffd166'
          );
          this.effects.spawnCallout(
            missile.x,
            missile.y,
            labelOverride || (missile.isMine ? 'MINE CLEAR' : 'INTERCEPT'),
            missile.isMine ? '#ffb84d' : accentColor || '#ffd166',
            0.9
          );
        }
        this.audio.playMissileIntercept(missile.x, missile.y, this.camera);
        return res;
      }

      // Armored torpedo survived hit: spark off armor without destroying it
      if (!isContinuous) {
        this.effects.spawnHitBurst(
          missile.x,
          missile.y,
          Math.random() * HB.Math.TWO_PI,
          '#ffd18a',
          6,
          16
        );
        this.audio.playRockHit(true, missile.x, missile.y, this.camera);
      } else if (Math.random() < 0.3) {
        this.effects.spawnBeamSizzle(missile.x, missile.y, Math.random() * HB.Math.TWO_PI, '#ffd18a');
      }
      return res;
    }

    /**
     * Resolve instant charged MK-II Particle Lance flash beams (1,400m raycast):
     * - Clipped by nearest Asteroid (0.75x Energy on fractured rock / stopped by monolith) or hostile Ship
     * - Strict 1.5x Shield / 0.75x Hull damage via _resolveDirectHit
     * - Slices through all hostile Swarm Missiles, Drift Mines & Siege Torpedoes along the ray
     */
    _updateLanceDischarges() {
      const ships = this.world.ships;
      const projectiles = this.world.projectiles;
      const asteroids = this.world.asteroids;
      const planets = this.world.planets;

      for (let i = 0; i < ships.length; i++) {
        const ship = ships[i];
        if (!ship.alive || !ship.pendingLanceDischarges || ship.pendingLanceDischarges.length === 0) {
          continue;
        }

        while (ship.pendingLanceDischarges.length > 0) {
          const req = ship.pendingLanceDischarges.shift();
          const w = req.weaponDef;
          const slot = req.slot;
          const origin = ship.getMountMuzzleWorldPos(slot);
          const aimAngle = slot ? slot.worldAimAngle : ship.body.angle;
          const dx = Math.cos(aimAngle);
          const dy = Math.sin(aimAngle);
          const lanceRangeMult = (ship.def && ship.def.primaryRangeMult) || 1.0;
          const maxDist = (w.range || 1400) * lanceRangeMult;

          let bestDist = maxDist;
          let hitTarget = null;
          let hitAsteroid = null;
          let hitPlanet = null;
          let hitType = 'none';

          // 0. Planet horizon occlusion first!
          if (planets && planets.length > 0 && HB.PlanetUtils && HB.PlanetUtils.raycastPlanets) {
            const pHit = HB.PlanetUtils.raycastPlanets(origin.x, origin.y, dx, dy, bestDist, planets);
            if (pHit) {
              bestDist = pHit.t;
              hitPlanet = pHit.planet;
              hitType = 'planet';
            }
          }

          // 1. Asteroid occlusion closer than planet horizon
          if (asteroids && asteroids.length > 0 && HB.AsteroidUtils && HB.AsteroidUtils.raycastAsteroids) {
            const astHit = HB.AsteroidUtils.raycastAsteroids(
              origin.x,
              origin.y,
              dx,
              dy,
              bestDist,
              asteroids
            );
            if (astHit) {
              bestDist = astHit.t;
              hitAsteroid = astHit.asteroid;
              hitPlanet = null;
              hitType = 'asteroid';
            }
          }

          // 2. Hostile ships closer than any blocking asteroid/planet
          for (let tIdx = 0; tIdx < ships.length; tIdx++) {
            const target = ships[tIdx];
            if (!target.alive || target.team === ship.team) continue;

            let shipHitT = null;
            let shipHitType = 'none';

            const hasQuadSh = Boolean(target.hasQuadShields);
            if (hasQuadSh ? target.shieldMode !== 'off' : target.shieldActive && target.energy > 0) {
              const tShield = HB.Math.rayCircleIntersect(
                origin.x,
                origin.y,
                dx,
                dy,
                bestDist,
                target.body.x,
                target.body.y,
                target.def.shieldRadius
              );
              if (tShield !== null) {
                const sx = origin.x + dx * tShield;
                const sy = origin.y + dy * tShield;
                const shieldBlocks = hasQuadSh
                  ? typeof target.isShieldUpFacingPoint === 'function' && target.isShieldUpFacingPoint(sx, sy)
                  : target.classifyHitArc(sx, sy) === 'FRONT';
                if (shieldBlocks) {
                  shipHitT = tShield;
                  shipHitType = 'shield';
                }
              }
            }

            if (shipHitT === null) {
              const tHull = HB.Math.rayCircleIntersect(
                origin.x,
                origin.y,
                dx,
                dy,
                bestDist,
                target.body.x,
                target.body.y,
                target.body.radius
              );
              if (tHull !== null) {
                shipHitT = tHull;
                shipHitType = 'ship';
              }
            }

            if (shipHitT !== null && shipHitT <= bestDist) {
              bestDist = shipHitT;
              hitTarget = target;
              hitAsteroid = null;
              hitPlanet = null;
              hitType = shipHitType;
            }
          }

          const endX = origin.x + dx * bestDist;
          const endY = origin.y + dy * bestDist;

          // 3. Slice through every hostile Swarm Missile, Drift Mine & Siege Torpedo along the flash ray!
          for (let mIdx = 0; mIdx < projectiles.length; mIdx++) {
            const m = projectiles[mIdx];
            if (!m.alive || m.team === ship.team || !m.isInterceptable()) continue;
            const sliceR = (m.weapon.interceptRadius || 15) + 8;
            const dSq = HB.Math.pointToSegmentDistSq(m.x, m.y, origin.x, origin.y, endX, endY);
            if (dSq <= sliceR * sliceR) {
              this._damageInterceptable(
                m,
                w.damage || 32,
                ship,
                w.color,
                m.isMine ? 'MINE CLEAR' : 'LANCE PD',
                false
              );
            }
          }

          // 4. Visual flash lance trail + radial lens bursts + tachyon crack SFX
          if (typeof this.effects.spawnFlashLance === 'function') {
            const lanceVisScale =
              typeof HB.getWeaponVisualScale === 'function' ? HB.getWeaponVisualScale(ship, w) : 1.0;
            this.effects.spawnFlashLance(
              origin.x,
              origin.y,
              endX,
              endY,
              w.color,
              w.coreColor,
              w.lanceTrailDuration || 0.28,
              (w.beamWidth || 9.0) * lanceVisScale,
              hitType
            );
          }
          if (typeof this.audio.playParticleLanceFire === 'function') {
            this.audio.playParticleLanceFire(ship.def.scale, origin.x, origin.y, this.camera);
          }

          // 5. Resolve impact on clipped Planet, Asteroid or Ship
          if (hitPlanet) {
            const outAng = Math.atan2(endY - hitPlanet.y, endX - hitPlanet.x);
            if (typeof this.effects.spawnPlanetEntryBurn === 'function') {
              this.effects.spawnPlanetEntryBurn(endX, endY, outAng, w.color);
            }
            if (typeof this.audio.playPlanetBurn === 'function') {
              this.audio.playPlanetBurn(endX, endY, this.camera);
            }
          } else if (hitAsteroid && hitAsteroid.alive) {
            this._resolveAsteroidHit(hitAsteroid, w, endX, endY, dx, dy, w.damage, false);
          } else if (hitTarget && hitTarget.alive) {
            this._resolveDirectHit(ship, w, hitTarget, endX, endY, dx, dy, w.damage, 0);
          }
        }
      }
    }

    /**
     * Resolve instant Arc Emitter & MK-II Multi-Arc Cannon discharges (occluded by Planets & Asteroids!):
     * - Small `arc_lightning`: hits 1 ship + chains across hostile missiles/mines.
     * - Medium `multi_arc_cannon` (`chainsToShips: true`): jumps across MULTIPLE hostile ships (75% hop dmg)
     *   AND missiles/mines/torpedoes up to `arcChainCount` (5) hops within `arcChainRange` (210m)!
     */
    _updateArcDischarges() {
      const ships = this.world.ships;
      const projectiles = this.world.projectiles;
      const asteroids = this.world.asteroids;
      const planets = this.world.planets;

      for (let i = 0; i < ships.length; i++) {
        const ship = ships[i];
        if (!ship.alive || !ship.pendingArcDischarges || ship.pendingArcDischarges.length === 0) {
          continue;
        }

        while (ship.pendingArcDischarges.length > 0) {
          const req = ship.pendingArcDischarges.shift();
          const w = req.weaponDef;
          const slot = req.slot;
          const origin = ship.getMountMuzzleWorldPos(slot);
          const aimAngle = slot ? slot.worldAimAngle : ship.body.angle;
          const range = w.range || 320;
          const cone = w.arcConeHalfAngle || 32 * HB.Math.DEG_TO_RAD;
          const maxChains = w.arcChainCount || 4;
          const chainRange = w.arcChainRange || 135;
          const boltLife = w.arcDuration || 0.16;
          const chainsToShips = Boolean(w.chainsToShips);
          const isHeavy = w.mountSize === 'medium';
          const arcVisScale =
            typeof HB.getWeaponVisualScale === 'function' ? HB.getWeaponVisualScale(ship, w) : 1.0;
          const primaryBoltWidth = (isHeavy ? 4.4 : 3.0) * Math.min(arcVisScale, 2.2);
          const chainBoltWidth = (isHeavy ? 3.5 : 2.1) * Math.min(arcVisScale, 2.2);

          this.effects.spawnMuzzleFlash(
            origin.x,
            origin.y,
            aimAngle,
            w.color,
            (w.muzzleFlashSize || 12) * Math.min(arcVisScale, 2.2)
          );

          const hasLOS = (x1, y1, x2, y2) =>
            !(
              (asteroids &&
                asteroids.length > 0 &&
                HB.AsteroidUtils &&
                HB.AsteroidUtils.segmentBlockedByAsteroid(x1, y1, x2, y2, asteroids)) ||
              (planets &&
                planets.length > 0 &&
                HB.PlanetUtils &&
                HB.PlanetUtils.segmentBlockedByPlanet(x1, y1, x2, y2, planets))
            );

          const hitShips = new Set();
          const hitProjs = new Set();

          let bestTarget = null;
          let bestTargetDist = Infinity;
          for (let tIdx = 0; tIdx < ships.length; tIdx++) {
            const candidate = ships[tIdx];
            if (!candidate.alive || candidate.team === ship.team) continue;
            const d = HB.Math.dist(origin.x, origin.y, candidate.body.x, candidate.body.y);
            const effRange = range + (candidate.shieldActive ? candidate.def.shieldRadius : candidate.body.radius);
            if (d > effRange) continue;
            const angTo = Math.atan2(candidate.body.y - origin.y, candidate.body.x - origin.x);
            if (Math.abs(HB.Math.angleDelta(aimAngle, angTo)) <= cone && d < bestTargetDist) {
              if (!hasLOS(origin.x, origin.y, candidate.body.x, candidate.body.y)) continue;
              bestTarget = candidate;
              bestTargetDist = d;
            }
          }

          let chainFromX = null;
          let chainFromY = null;
          let chainHits = 0;

          if (bestTarget) {
            const toOriginAngle = Math.atan2(origin.y - bestTarget.body.y, origin.x - bestTarget.body.x);
            const hitArc = bestTarget.classifyHitArc(origin.x, origin.y);
            const onShield = hitArc === 'FRONT' && bestTarget.shieldActive && bestTarget.energy > 0;
            const contactR = onShield ? bestTarget.def.shieldRadius : bestTarget.body.radius;
            const hitX = bestTarget.body.x + Math.cos(toOriginAngle) * contactR;
            const hitY = bestTarget.body.y + Math.sin(toOriginAngle) * contactR;

            const dirDist = Math.max(1, HB.Math.dist(origin.x, origin.y, hitX, hitY));
            const dirX = (hitX - origin.x) / dirDist;
            const dirY = (hitY - origin.y) / dirDist;

            this.effects.spawnLightningBolt(
              origin.x,
              origin.y,
              hitX,
              hitY,
              w.color,
              w.coreColor,
              boltLife,
              primaryBoltWidth,
              false
            );
            this._resolveDirectHit(ship, w, bestTarget, hitX, hitY, dirX, dirY, w.damage);
            hitShips.add(bestTarget);
            chainFromX = hitX;
            chainFromY = hitY;
          } else {
            let firstMissile = null;
            let bestMDist = Infinity;
            for (let mIdx = 0; mIdx < projectiles.length; mIdx++) {
              const m = projectiles[mIdx];
              if (!m.alive || m.team === ship.team || !m.isInterceptable()) continue;
              const d = HB.Math.dist(origin.x, origin.y, m.x, m.y);
              if (d > range + 16) continue;
              const angTo = Math.atan2(m.y - origin.y, m.x - origin.x);
              if (Math.abs(HB.Math.angleDelta(aimAngle, angTo)) <= cone && d < bestMDist) {
                if (!hasLOS(origin.x, origin.y, m.x, m.y)) continue;
                firstMissile = m;
                bestMDist = d;
              }
            }

            if (firstMissile) {
              hitProjs.add(firstMissile);
              chainHits += 1;
              this.effects.spawnLightningBolt(
                origin.x,
                origin.y,
                firstMissile.x,
                firstMissile.y,
                w.color,
                w.coreColor,
                boltLife,
                primaryBoltWidth,
                false
              );
              this._damageInterceptable(
                firstMissile,
                w.damage,
                ship,
                w.color,
                firstMissile.isMine ? 'MINE CLEAR' : 'ZAP',
                false
              );
              chainFromX = firstMissile.x;
              chainFromY = firstMissile.y;
            } else {
              // Whiff bolt — clips cleanly against any blocking Planet or Asteroid!
              let whiffLen = range * 0.85;
              let whiffAst = null;
              const adx = Math.cos(aimAngle);
              const ady = Math.sin(aimAngle);
              if (planets && planets.length > 0 && HB.PlanetUtils && HB.PlanetUtils.raycastPlanets) {
                const pHit = HB.PlanetUtils.raycastPlanets(origin.x, origin.y, adx, ady, whiffLen, planets);
                if (pHit) whiffLen = pHit.t;
              }
              if (asteroids && asteroids.length > 0 && HB.AsteroidUtils && HB.AsteroidUtils.raycastAsteroids) {
                const aHit = HB.AsteroidUtils.raycastAsteroids(origin.x, origin.y, adx, ady, whiffLen, asteroids);
                if (aHit) {
                  whiffLen = aHit.t;
                  whiffAst = aHit.asteroid;
                }
              }
              const endX = origin.x + adx * whiffLen;
              const endY = origin.y + ady * whiffLen;
              this.effects.spawnLightningBolt(
                origin.x,
                origin.y,
                endX,
                endY,
                w.color,
                w.coreColor,
                boltLife * 0.88,
                isHeavy ? 3.4 : 2.4,
                false
              );
              if (whiffAst && whiffAst.alive) {
                this._resolveAsteroidHit(whiffAst, w, endX, endY, adx, ady, w.damage, false);
              }
            }
          }

          if (chainFromX !== null) {
            let curX = chainFromX;
            let curY = chainFromY;
            const remainingJumps = bestTarget ? maxChains : Math.max(0, maxChains - 1);
            const shipHopDmg = w.damage * (w.shipChainDamageMult !== undefined ? w.shipChainDamageMult : 0.75);

            for (let jump = 0; jump < remainingJumps; jump++) {
              let nextKind = null;
              let nextTarget = null;
              let nextDist = Infinity;

              // Check unhit hostile ships when weapon supports ship-to-ship chaining (MK-II Multi-Arc Cannon!)
              if (chainsToShips) {
                for (let sIdx = 0; sIdx < ships.length; sIdx++) {
                  const cand = ships[sIdx];
                  if (!cand.alive || cand.team === ship.team || hitShips.has(cand)) continue;
                  const d = HB.Math.dist(curX, curY, cand.body.x, cand.body.y);
                  const effMax = chainRange + (cand.shieldActive ? cand.def.shieldRadius : cand.body.radius);
                  if (d <= effMax && d < nextDist) {
                    if (!hasLOS(curX, curY, cand.body.x, cand.body.y)) continue;
                    nextDist = d;
                    nextKind = 'ship';
                    nextTarget = cand;
                  }
                }
              }

              // Check unhit hostile interceptables (Swarm Missiles, Drift Mines, Siege Torpedoes)
              for (let mIdx = 0; mIdx < projectiles.length; mIdx++) {
                const m = projectiles[mIdx];
                if (!m.alive || m.team === ship.team || !m.isInterceptable() || hitProjs.has(m)) continue;
                const d = HB.Math.dist(curX, curY, m.x, m.y);
                if (d <= chainRange + (m.weapon.interceptRadius || 15) && d < nextDist) {
                  if (!hasLOS(curX, curY, m.x, m.y)) continue;
                  nextDist = d;
                  nextKind = 'projectile';
                  nextTarget = m;
                }
              }

              if (!nextTarget) break;

              if (nextKind === 'ship') {
                hitShips.add(nextTarget);
                chainHits += 1;
                const toCurAngle = Math.atan2(curY - nextTarget.body.y, curX - nextTarget.body.x);
                const hitArc = nextTarget.classifyHitArc(curX, curY);
                const onShield = hitArc === 'FRONT' && nextTarget.shieldActive && nextTarget.energy > 0;
                const contactR = onShield ? nextTarget.def.shieldRadius : nextTarget.body.radius;
                const hx = nextTarget.body.x + Math.cos(toCurAngle) * contactR;
                const hy = nextTarget.body.y + Math.sin(toCurAngle) * contactR;
                const hDist = Math.max(1, HB.Math.dist(curX, curY, hx, hy));

                this.effects.spawnLightningBolt(
                  curX,
                  curY,
                  hx,
                  hy,
                  w.color,
                  w.coreColor,
                  boltLife,
                  chainBoltWidth,
                  true
                );
                this._resolveDirectHit(
                  ship,
                  w,
                  nextTarget,
                  hx,
                  hy,
                  (hx - curX) / hDist,
                  (hy - curY) / hDist,
                  shipHopDmg
                );
                curX = hx;
                curY = hy;
              } else {
                hitProjs.add(nextTarget);
                chainHits += 1;
                this.effects.spawnLightningBolt(
                  curX,
                  curY,
                  nextTarget.x,
                  nextTarget.y,
                  w.color,
                  w.coreColor,
                  boltLife,
                  chainBoltWidth,
                  true
                );
                this._damageInterceptable(
                  nextTarget,
                  w.damage,
                  ship,
                  w.color,
                  nextTarget.isMine ? 'MINE CLEAR' : 'CHAIN ZAP',
                  false
                );
                curX = nextTarget.x;
                curY = nextTarget.y;
              }
            }
          }

          this.audio.playArcDischarge(
            ship.def.scale,
            origin.x,
            origin.y,
            this.camera,
            chainHits > 0,
            isHeavy
          );
          if (isHeavy && ship.isPlayer) {
            this.camera.addShake(0.16);
          }
        }
      }
    }

    /** Resolve capital ECM Jammer pulses: breaks hostile missile/torpedo homing & scrambles hostile fire-control */
    _updateEcmDischarges() {
      const ships = this.world.ships;
      const projectiles = this.world.projectiles;

      for (let i = 0; i < ships.length; i++) {
        const ship = ships[i];
        if (!ship.alive || !ship.pendingEcmDischarges || ship.pendingEcmDischarges.length === 0) {
          continue;
        }
        while (ship.pendingEcmDischarges.length > 0) {
          const req = ship.pendingEcmDischarges.shift();
          const w = req.weaponDef || {};
          const radius = w.ecmRadius || w.range || 860;
          const dur = w.ecmDuration || 4.8;
          const ox = ship.body.x;
          const oy = ship.body.y;

          if (this.effects && typeof this.effects.spawnEcmPulse === 'function') {
            this.effects.spawnEcmPulse(ox, oy, radius);
          }
          if (this.audio && typeof this.audio.playEcmPulse === 'function') {
            this.audio.playEcmPulse(ox, oy, this.camera);
          }
          if (ship.isPlayer) {
            this.camera.addShake(0.14);
          }

          // 1. Scramble hostile ships within ECM radius & expose cloaked vessels
          let jammedShips = 0;
          let exposedCloaks = 0;
          for (let tIdx = 0; tIdx < ships.length; tIdx++) {
            const target = ships[tIdx];
            if (!target || !target.alive || target.team === ship.team) continue;
            const d = HB.Math.dist(ox, oy, target.body.x, target.body.y);
            if (d > radius + (target.body.radius || 0)) continue;
            target.ecmJammedTimer = Math.max(target.ecmJammedTimer || 0, dur);
            jammedShips += 1;
            if (target.cloaked && typeof target.breakCloak === 'function') {
              target.breakCloak('ECM', this.effects, this.audio, this.camera);
              exposedCloaks += 1;
            }
            if (this.effects) {
              this.effects.spawnCallout(
                target.body.x,
                target.body.y - (target.body.radius || 40) - 22,
                exposedCloaks > 0 && target.cloakShieldLockTimer > 0 ? 'CLOAK EXPOSED!' : 'ECM JAMMED',
                '#38bdf8',
                1.15
              );
            }
          }

          // 2. Break homing locks on all hostile missiles & torpedoes within ECM radius and deflect them off-course
          let spoofedOrdnance = 0;
          for (let pIdx = 0; pIdx < projectiles.length; pIdx++) {
            const proj = projectiles[pIdx];
            if (!proj || !proj.alive || proj.team === ship.team) continue;
            if (!proj.weapon || !(proj.weapon.homingTurnRate > 0)) continue;
            const d = HB.Math.dist(ox, oy, proj.x, proj.y);
            if (d > radius) continue;
            proj.target = null;
            proj.ecmSpoofed = true;
            const spd = Math.hypot(proj.vx, proj.vy) || 260;
            const veer = (Math.random() < 0.5 ? -1 : 1) * HB.Math.randRange(0.55, 1.15);
            const curA = Math.atan2(proj.vy, proj.vx);
            const newA = curA + veer;
            proj.vx = Math.cos(newA) * spd;
            proj.vy = Math.sin(newA) * spd;
            proj.angle = newA;
            spoofedOrdnance += 1;
          }

          if (ship.isPlayer && this.effects) {
            const msg =
              exposedCloaks > 0
                ? `ECM PULSE · CLOAK EXPOSED!`
                : spoofedOrdnance > 0
                  ? `ECM PULSE · ${spoofedOrdnance} LOCKS BROKEN`
                  : jammedShips > 0
                    ? `ECM PULSE · ${jammedShips} TARGET${jammedShips > 1 ? 'S' : ''} JAMMED`
                    : 'ECM PULSE ACTIVE';
            this.effects.spawnCallout(ox, oy - (ship.body.radius || 90) - 24, msg, '#7dd3fc', 1.15);
          }
        }
      }
    }

    /** Wild Weasel Holo-Decoy Shuttles: sensor-flare cloaked ships, hijack hostile torpedoes/missiles & lure fire */
    _updateWildWeaselDecoys(dt) {
      const ships = this.world.ships;
      const projectiles = this.world.projectiles;
      if (!this.world.decoys) this.world.decoys = [];
      const decoys = this.world.decoys;

      // 1. Spawn newly launched decoys
      for (let i = 0; i < ships.length; i++) {
        const ship = ships[i];
        if (!ship || !ship.alive || !ship.pendingDecoyLaunches || ship.pendingDecoyLaunches.length === 0) {
          continue;
        }
        while (ship.pendingDecoyLaunches.length > 0) {
          const req = ship.pendingDecoyLaunches.shift();
          const w = req.weaponDef || {};
          const slot = req.slot;
          const aimAngle = slot ? slot.worldAimAngle : ship.body.angle;
          const origin = slot ? ship.getMountMuzzleWorldPos(slot) : { x: ship.body.x, y: ship.body.y };
          const launchSpd = w.decoySpeed || 235;
          const life = w.decoyDuration || 5.5;
          const hp = w.decoyHp || 220;
          const radius = w.decoyRadius || 36;
          const pullRadius = w.decoyPullRadius || 920;
          const revealRadius = w.decoyRevealRadius || 820;

          const dec = {
            id: `decoy_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
            alive: true,
            isDecoy: true,
            owner: ship,
            team: ship.team,
            hp,
            maxHp: hp,
            life,
            maxLife: life,
            pullRadius,
            hitFlash: 0,
            phase: 0,
            scale: Math.max(2.2, (ship.def && ship.def.scale ? ship.def.scale * 0.42 : 3.2)),
            body: {
              x: origin.x + Math.cos(aimAngle) * 28,
              y: origin.y + Math.sin(aimAngle) * 28,
              vx: (ship.body ? ship.body.vx * 0.45 : 0) + Math.cos(aimAngle) * launchSpd,
              vy: (ship.body ? ship.body.vy * 0.45 : 0) + Math.sin(aimAngle) * launchSpd,
              angle: aimAngle,
              radius
            }
          };
          decoys.push(dec);

          if (this.effects) {
            this.effects.spawnRing(origin.x, origin.y, 16, 150, '#38f2d8', 0.42, 2.4);
          }
          if (this.audio && typeof this.audio.playEcmPulse === 'function') {
            this.audio.playEcmPulse(origin.x, origin.y, this.camera);
          }

          // Immediate launch sensor flare: expose cloaked ships within revealRadius
          let exposed = 0;
          for (let tIdx = 0; tIdx < ships.length; tIdx++) {
            const target = ships[tIdx];
            if (!target || !target.alive || target.team === ship.team || !target.cloaked) continue;
            if (HB.Math.dist(ship.body.x, ship.body.y, target.body.x, target.body.y) <= revealRadius) {
              if (typeof target.breakCloak === 'function') {
                target.breakCloak('ECM', this.effects, this.audio, this.camera);
              }
              exposed += 1;
            }
          }

          // Immediately redirect hostile homing missiles & torpedoes within pullRadius to the decoy
          let lured = 0;
          for (let pIdx = 0; pIdx < projectiles.length; pIdx++) {
            const pr = projectiles[pIdx];
            if (!pr || !pr.alive || pr.team === ship.team) continue;
            if (!pr.weapon || !(pr.weapon.homingTurnRate > 0)) continue;
            if (HB.Math.dist(dec.body.x, dec.body.y, pr.x, pr.y) <= pullRadius) {
              pr.target = dec;
              lured += 1;
            }
          }

          if (ship.isPlayer && this.effects) {
            const msg =
              exposed > 0
                ? 'WILD WEASEL · CLOAK EXPOSED!'
                : lured > 0
                  ? `WILD WEASEL · ${lured} LOCKS LURED`
                  : 'WILD WEASEL DEPLOYED';
            this.effects.spawnCallout(ship.body.x, ship.body.y - (ship.body.radius || 90) - 22, msg, '#38f2d8', 1.12);
          }
        }
      }

      // 2. Tick active decoys: coast with smooth drag & continuously hijack nearby hostile homing ordnance
      for (let i = decoys.length - 1; i >= 0; i--) {
        const dec = decoys[i];
        dec.life -= dt;
        dec.phase += dt * 5.2;
        if (dec.hitFlash > 0) dec.hitFlash = Math.max(0, dec.hitFlash - dt);
        if (!dec.alive || dec.life <= 0) {
          dec.alive = false;
          if (this.effects) {
            this.effects.spawnRing(dec.body.x, dec.body.y, 10, 52, '#38f2d8', 0.25, 1.8);
          }
          decoys.splice(i, 1);
          continue;
        }
        const drag = Math.exp(-0.55 * dt);
        dec.body.vx *= drag;
        dec.body.vy *= drag;
        dec.body.x += dec.body.vx * dt;
        dec.body.y += dec.body.vy * dt;

        // Continuously lure hostile homing projectiles within pullRadius
        for (let pIdx = 0; pIdx < projectiles.length; pIdx++) {
          const pr = projectiles[pIdx];
          if (!pr || !pr.alive || pr.team === dec.team) continue;
          if (!pr.weapon || !(pr.weapon.homingTurnRate > 0)) continue;
          if (pr.target === dec) continue;
          if (HB.Math.dist(dec.body.x, dec.body.y, pr.x, pr.y) <= dec.pullRadius) {
            pr.target = dec;
          }
        }
      }
    }

    /** Capital Ion Disruptor: shield-blocked 920m capital lightning lance that fries an exposed mount + chains 1 hop */
    _updateCapitalIonDischarges() {
      const ships = this.world.ships;
      const asteroids = this.world.asteroids;
      const planets = this.world.planets;

      const hasLOS = (x1, y1, x2, y2) =>
        !(
          (asteroids &&
            asteroids.length > 0 &&
            HB.AsteroidUtils &&
            HB.AsteroidUtils.segmentBlockedByAsteroid(x1, y1, x2, y2, asteroids)) ||
          (planets &&
            planets.length > 0 &&
            HB.PlanetUtils &&
            HB.PlanetUtils.segmentBlockedByPlanet(x1, y1, x2, y2, planets))
        );

      for (let i = 0; i < ships.length; i++) {
        const ship = ships[i];
        if (!ship || !ship.alive || !ship.pendingCapitalIonDischarges || ship.pendingCapitalIonDischarges.length === 0) {
          continue;
        }

        while (ship.pendingCapitalIonDischarges.length > 0) {
          const req = ship.pendingCapitalIonDischarges.shift();
          const w = req.weaponDef || {};
          const slot = req.slot;
          const origin = slot ? ship.getMountMuzzleWorldPos(slot) : { x: ship.body.x, y: ship.body.y };
          const aimAngle = slot ? slot.worldAimAngle : ship.body.angle;
          const range = w.range || 920;
          const cone = w.arcConeHalfAngle || 28 * HB.Math.DEG_TO_RAD;
          const boltLife = w.arcDuration || 0.32;

          if (this.effects) {
            this.effects.spawnMuzzleFlash(origin.x, origin.y, aimAngle, w.color || '#a855f7', w.muzzleFlashSize || 28);
          }
          if (this.audio && typeof this.audio.playArcDischarge === 'function') {
            this.audio.playArcDischarge(ship.def.scale || 1, origin.x, origin.y, this.camera);
          }

          let bestTarget = null;
          let bestScore = Infinity;
          for (let tIdx = 0; tIdx < ships.length; tIdx++) {
            const cand = ships[tIdx];
            if (!cand || !cand.alive || cand.team === ship.team) continue;
            const d = HB.Math.dist(origin.x, origin.y, cand.body.x, cand.body.y);
            const effRange = range + (cand.body ? cand.body.radius : 40);
            if (d > effRange) continue;
            const angTo = Math.atan2(cand.body.y - origin.y, cand.body.x - origin.x);
            const angErr = Math.abs(HB.Math.angleDelta(aimAngle, angTo));
            if (angErr > cone) continue;
            if (!hasLOS(origin.x, origin.y, cand.body.x, cand.body.y)) continue;
            const score = angErr * 320 + d * 0.25;
            if (score < bestScore) {
              bestScore = score;
              bestTarget = cand;
            }
          }

          if (!bestTarget) {
            const missX = origin.x + Math.cos(aimAngle) * Math.min(range * 0.65, 520);
            const missY = origin.y + Math.sin(aimAngle) * Math.min(range * 0.65, 520);
            if (this.effects && typeof this.effects.spawnLightningBolt === 'function') {
              this.effects.spawnLightningBolt(origin.x, origin.y, missX, missY, '#a855f7', '#f3e8ff', 0.22, 4.8, false);
            }
            continue;
          }

          const applyCapitalIonHit = (srcX, srcY, target, dmgMult, boltW) => {
            const toSrc = Math.atan2(srcY - target.body.y, srcX - target.body.x);
            const shieldUp =
              typeof target.isShieldUpFacingPoint === 'function'
                ? target.isShieldUpFacingPoint(srcX, srcY)
                : Boolean(target.shieldActive);
            const contactR = shieldUp ? target.def.shieldRadius : target.body.radius;
            const hitX = target.body.x + Math.cos(toSrc) * contactR;
            const hitY = target.body.y + Math.sin(toSrc) * contactR;
            const len = Math.max(1, HB.Math.dist(srcX, srcY, hitX, hitY));
            const dirX = (hitX - srcX) / len;
            const dirY = (hitY - srcY) / len;

            if (this.effects && typeof this.effects.spawnLightningBolt === 'function') {
              this.effects.spawnLightningBolt(srcX, srcY, hitX, hitY, '#a855f7', '#f3e8ff', boltLife, boltW, false);
            }

            if (target.cloaked && typeof target.breakCloak === 'function') {
              target.breakCloak('HIT', this.effects, this.audio, this.camera);
            }

            const res = this._resolveDirectHit(ship, w, target, hitX, hitY, dirX, dirY, (w.damage || 55) * dmgMult, 0);
            if (res && !res.blocked && target.alive) {
              const frySec = w.ionDisableMountSec || 5.5;
              const hitArc =
                res.armorArc ||
                (typeof target.classifyArmorArc === 'function' ? target.classifyArmorArc(hitX, hitY) : 'front');
              if (typeof target.applyCapitalIonMountFry === 'function') {
                target.applyCapitalIonMountFry(hitArc, frySec, this.effects);
              }
              if (this.effects) {
                this.effects.spawnRing(hitX, hitY, 10, 68, '#a855f7', 0.34, 2.8);
              }
              if (target.isPlayer) {
                this.camera.addShake(0.24);
              }
            } else if (res && res.blocked && this.effects) {
              this.effects.spawnCallout(hitX, hitY - 14, 'ION BLOCKED', '#60a5fa', 0.9);
            }
            return { hitX, hitY, blocked: Boolean(res && res.blocked) };
          };

          const primaryRes = applyCapitalIonHit(origin.x, origin.y, bestTarget, 1.0, 5.8);

          // Secondary capital chain hop (up to 1 nearby exposed hostile within 270m)
          if (!primaryRes.blocked && (w.arcChainCount || 0) > 0) {
            const chainR = w.arcChainRange || 270;
            let chainTarget = null;
            let bestChainD = Infinity;
            for (let tIdx = 0; tIdx < ships.length; tIdx++) {
              const cand = ships[tIdx];
              if (!cand || !cand.alive || cand.team === ship.team || cand === bestTarget) continue;
              const d = HB.Math.dist(primaryRes.hitX, primaryRes.hitY, cand.body.x, cand.body.y);
              if (d <= chainR && d < bestChainD && hasLOS(primaryRes.hitX, primaryRes.hitY, cand.body.x, cand.body.y)) {
                bestChainD = d;
                chainTarget = cand;
              }
            }
            if (chainTarget) {
              applyCapitalIonHit(primaryRes.hitX, primaryRes.hitY, chainTarget, 0.72, 4.0);
            }
          }
        }
      }
    }

    /** Capital Tractor Beam: locks onto a target within 760m, arrests relative drift & holds them in broadside range */
    _updateTractorBeams(dt) {
      const ships = this.world.ships;
      const asteroids = this.world.asteroids;
      const planets = this.world.planets;
      if (!this.world.tractorBeams) this.world.tractorBeams = [];
      const beams = this.world.tractorBeams;

      const hasLOS = (x1, y1, x2, y2) =>
        !(
          (asteroids &&
            asteroids.length > 0 &&
            HB.AsteroidUtils &&
            HB.AsteroidUtils.segmentBlockedByAsteroid(x1, y1, x2, y2, asteroids)) ||
          (planets &&
            planets.length > 0 &&
            HB.PlanetUtils &&
            HB.PlanetUtils.segmentBlockedByPlanet(x1, y1, x2, y2, planets))
        );

      // 1. Spawn new tractor locks
      for (let i = 0; i < ships.length; i++) {
        const ship = ships[i];
        if (!ship || !ship.alive || !ship.pendingTractorLocks || ship.pendingTractorLocks.length === 0) {
          continue;
        }
        while (ship.pendingTractorLocks.length > 0) {
          const req = ship.pendingTractorLocks.shift();
          const w = req.weaponDef || {};
          const slot = req.slot;
          const origin = slot ? ship.getMountMuzzleWorldPos(slot) : { x: ship.body.x, y: ship.body.y };
          const aimAngle = slot ? slot.worldAimAngle : ship.body.angle;
          const range = w.range || 760;
          const cone = w.tractorConeHalfAngle || 38 * HB.Math.DEG_TO_RAD;

          let bestTarget = null;
          let bestScore = Infinity;
          for (let tIdx = 0; tIdx < ships.length; tIdx++) {
            const cand = ships[tIdx];
            if (!cand || !cand.alive || cand.team === ship.team || cand.cloaked) continue;
            const d = HB.Math.dist(origin.x, origin.y, cand.body.x, cand.body.y);
            if (d > range + (cand.body ? cand.body.radius : 40)) continue;
            const angTo = Math.atan2(cand.body.y - origin.y, cand.body.x - origin.x);
            const angErr = Math.abs(HB.Math.angleDelta(aimAngle, angTo));
            if (angErr > cone) continue;
            if (!hasLOS(origin.x, origin.y, cand.body.x, cand.body.y)) continue;
            const score = angErr * 280 + d * 0.2;
            if (score < bestScore) {
              bestScore = score;
              bestTarget = cand;
            }
          }

          if (!bestTarget) {
            // Refund half cooldown on clean whiff so it never feels punishing
            if (slot) slot.cooldownTimer *= 0.45;
            if (ship.isPlayer && this.effects) {
              this.effects.spawnCallout(ship.body.x, ship.body.y - (ship.body.radius || 90) - 20, 'NO TRACTOR LOCK', '#94a3b8', 0.85);
            }
            continue;
          }

          // Replace any existing tractor beam owned by this ship
          for (let bIdx = beams.length - 1; bIdx >= 0; bIdx--) {
            if (beams[bIdx].owner === ship) beams.splice(bIdx, 1);
          }

          const dur = w.tractorDuration || 3.6;
          beams.push({
            owner: ship,
            target: bestTarget,
            slot,
            weapon: w,
            life: dur,
            maxLife: dur,
            maxRange: w.tractorMaxRange || 860,
            holdRange: Math.min(w.tractorHoldRange || 440, HB.Math.dist(ship.body.x, ship.body.y, bestTarget.body.x, bestTarget.body.y)),
            pullForce: w.tractorPullForce || 155000,
            damp: w.tractorDamp || 3.6,
            phase: 0
          });

          if (this.effects) {
            this.effects.spawnCallout(
              bestTarget.body.x,
              bestTarget.body.y - (bestTarget.body.radius || 40) - 22,
              'TRACTOR LOCK!',
              '#34d399',
              1.12
            );
            this.effects.spawnRing(bestTarget.body.x, bestTarget.body.y, 16, (bestTarget.body.radius || 40) + 28, '#34d399', 0.32, 2.4);
          }
          if (this.audio && typeof this.audio.playEcmPulse === 'function') {
            this.audio.playEcmPulse(origin.x, origin.y, this.camera);
          }
        }
      }

      // 2. Tick active tractor beams & apply Newtonian hold/pull forces
      for (let i = beams.length - 1; i >= 0; i--) {
        const tb = beams[i];
        tb.life -= dt;
        tb.phase += dt * 4.5;
        const owner = tb.owner;
        const target = tb.target;
        if (!owner || !owner.alive || !target || !target.alive || target.cloaked || tb.life <= 0) {
          beams.splice(i, 1);
          continue;
        }
        const dx = owner.body.x - target.body.x;
        const dy = owner.body.y - target.body.y;
        const dist = Math.hypot(dx, dy);
        if (dist > tb.maxRange + (owner.body.radius || 0) + (target.body.radius || 0)) {
          beams.splice(i, 1);
          continue;
        }

        target.tractorLockedTimer = Math.max(target.tractorLockedTimer || 0, 0.25);

        // Arrest relative escape velocity & pull target toward broadside holdRange
        const nx = dist > 1 ? dx / dist : 1;
        const ny = dist > 1 ? dy / dist : 0;
        const relVx = target.body.vx - owner.body.vx;
        const relVy = target.body.vy - owner.body.vy;

        // Damping force matching target velocity toward Cruiser's frame (scaled gently by mass so Cruisers & Frigates both feel it)
        const massScale = HB.Math.clamp((target.body.mass || 1000) / 1600, 0.45, 2.2);
        const dampFx = -relVx * tb.damp * 900 * massScale;
        const dampFy = -relVy * tb.damp * 900 * massScale;

        // Radial pull if farther than holdRange (or mild push if closer than 220m so ships don't ram involuntarily)
        let radialMag = 0;
        if (dist > tb.holdRange) {
          const stretch = HB.Math.clamp((dist - tb.holdRange) / 260, 0.25, 1.0);
          radialMag = tb.pullForce * stretch;
        } else if (dist < 220) {
          radialMag = -tb.pullForce * 0.35;
        }

        const fx = nx * radialMag + dampFx;
        const fy = ny * radialMag + dampFy;
        target.body.applyForce(fx, fy);
        // Gentle reciprocal Newtonian tug on the firing Cruiser (0.16x)
        owner.body.applyForce(-fx * 0.16, -fy * 0.16);
      }
    }

    /**
     * Spinal Siege Cannon: fixed-forward telegraphed bow mega-beam.
     * Vaporizes destructible fractured/chunk asteroids along its corridor, stops only at planets &
     * indestructible monoliths, slices hostile ordnance, and pierces up to 2 warships!
     */
    _updateSpinalDischarges() {
      const ships = this.world.ships;
      const projectiles = this.world.projectiles;
      const asteroids = this.world.asteroids;
      const planets = this.world.planets;

      for (let i = 0; i < ships.length; i++) {
        const ship = ships[i];
        if (!ship || !ship.alive || !ship.pendingSpinalDischarges || ship.pendingSpinalDischarges.length === 0) {
          continue;
        }
        while (ship.pendingSpinalDischarges.length > 0) {
          const req = ship.pendingSpinalDischarges.shift();
          const w = req.weaponDef;
          const slot = req.slot;
          const origin = ship.getMountMuzzleWorldPos(slot, 0);
          const aimAngle = ship.body.angle;
          const dx = Math.cos(aimAngle);
          const dy = Math.sin(aimAngle);
          const maxDist = w.range || 3400;

          let endDist = maxDist;
          let hitPlanet = null;
          let hitMonolith = null;

          // 0. Planet horizon stops the beam
          if (planets && planets.length > 0 && HB.PlanetUtils && HB.PlanetUtils.raycastPlanets) {
            const pHit = HB.PlanetUtils.raycastPlanets(origin.x, origin.y, dx, dy, endDist, planets);
            if (pHit) {
              endDist = pHit.t;
              hitPlanet = pHit.planet;
            }
          }

          // 1. Indestructible monolith asteroids stop the beam; destructible rocks get vaporized!
          if (asteroids && asteroids.length > 0) {
            for (let aIdx = 0; aIdx < asteroids.length; aIdx++) {
              const ast = asteroids[aIdx];
              if (!ast || !ast.alive || !ast.indestructible) continue;
              const tAst = HB.Math.rayCircleIntersect(
                origin.x,
                origin.y,
                dx,
                dy,
                endDist,
                ast.body.x,
                ast.body.y,
                ast.body.radius
              );
              if (tAst !== null && tAst < endDist) {
                endDist = tAst;
                hitMonolith = ast;
                hitPlanet = null;
              }
            }
          }

          const endX = origin.x + dx * endDist;
          const endY = origin.y + dy * endDist;

          // 2. Vaporize every destructible fractured/chunk asteroid in the beam corridor!
          if (asteroids && asteroids.length > 0) {
            const corridorR = (w.beamWidth || 68) * 0.45;
            for (let aIdx = asteroids.length - 1; aIdx >= 0; aIdx--) {
              const ast = asteroids[aIdx];
              if (!ast || !ast.alive || ast.indestructible) continue;
              const hitR = ast.body.radius + corridorR;
              const dSq = HB.Math.pointToSegmentDistSq(ast.body.x, ast.body.y, origin.x, origin.y, endX, endY);
              if (dSq <= hitR * hitR) {
                // Vaporize cleanly without splitting into blocking rubble
                ast.canSplit = false;
                this._resolveAsteroidHit(ast, w, ast.body.x, ast.body.y, dx, dy, Math.max(w.damage * 4, (ast.hull || 200) + 500), false);
              }
            }
          }

          // 3. Slice all hostile interceptable ordnance along the corridor
          for (let mIdx = 0; mIdx < projectiles.length; mIdx++) {
            const m = projectiles[mIdx];
            if (!m || !m.alive || m.team === ship.team || !m.isInterceptable()) continue;
            const sliceR = (m.weapon.interceptRadius || 16) + 24;
            const dSq = HB.Math.pointToSegmentDistSq(m.x, m.y, origin.x, origin.y, endX, endY);
            if (dSq <= sliceR * sliceR) {
              this._damageInterceptable(m, w.damage || 460, ship, w.color, 'SPINAL VAPORIZED', false);
            }
          }

          // 4. Collect hostile ships along corridor & pierce up to pierceMaxTargets (2)
          const hits = [];
          const beamHalfW = (w.beamWidth || 68) * 0.35;
          for (let tIdx = 0; tIdx < ships.length; tIdx++) {
            const target = ships[tIdx];
            if (!target || !target.alive || target.team === ship.team) continue;
            const hasQuadSh = Boolean(target.hasQuadShields);
            let tHit = null;
            if (hasQuadSh ? target.shieldMode !== 'off' : target.shieldActive && target.energy > 0) {
              const tSh = HB.Math.rayCircleIntersect(
                origin.x,
                origin.y,
                dx,
                dy,
                endDist,
                target.body.x,
                target.body.y,
                target.def.shieldRadius + beamHalfW * 0.4
              );
              if (tSh !== null) {
                const sx = origin.x + dx * tSh;
                const sy = origin.y + dy * tSh;
                const blocks = hasQuadSh
                  ? typeof target.isShieldUpFacingPoint === 'function' && target.isShieldUpFacingPoint(sx, sy)
                  : target.classifyHitArc(sx, sy) === 'FRONT';
                if (blocks) tHit = tSh;
              }
            }
            if (tHit === null) {
              tHit = HB.Math.rayCircleIntersect(
                origin.x,
                origin.y,
                dx,
                dy,
                endDist,
                target.body.x,
                target.body.y,
                target.body.radius + beamHalfW
              );
            }
            if (tHit !== null && tHit <= endDist) {
              hits.push({ target, t: tHit });
            }
          }
          hits.sort((a, b) => a.t - b.t);

          const maxPierce = w.pierceMaxTargets || 1;
          const falloff = w.pierceFalloff || 1.0;
          let hitCount = 0;
          let beamEndX = endX;
          let beamEndY = endY;
          for (let hIdx = 0; hIdx < hits.length && hitCount < maxPierce; hIdx++) {
            const h = hits[hIdx];
            const hx = origin.x + dx * h.t;
            const hy = origin.y + dy * h.t;
            const dmg = (w.damage || 460) * Math.pow(falloff, hitCount);
            this._resolveDirectHit(ship, w, h.target, hx, hy, dx, dy, dmg, 0);
            if (this.effects) {
              this.effects.spawnRing(hx, hy, 22, (h.target.body.radius || 80) + 70, w.color, 0.36, 4.2);
            }
            beamEndX = hx;
            beamEndY = hy;
            hitCount++;
          }

          if (hitCount === 0) {
            if (hitPlanet) {
              const outAng = Math.atan2(endY - hitPlanet.y, endX - hitPlanet.x);
              if (typeof this.effects.spawnPlanetEntryBurn === 'function') {
                this.effects.spawnPlanetEntryBurn(endX, endY, outAng, w.color);
              }
            } else if (hitMonolith && hitMonolith.alive) {
              this._resolveAsteroidHit(hitMonolith, w, endX, endY, dx, dy, w.damage, false);
            }
          }

          // 5. Colossal OVA Spinal Mega-Beam visual (stops cleanly on target ship!) + cannon boom
          if (this.effects && typeof this.effects.spawnFlashLance === 'function') {
            this.effects.spawnFlashLance(
              origin.x,
              origin.y,
              beamEndX,
              beamEndY,
              w.color || '#ffd166',
              w.coreColor || '#ffffff',
              w.lanceTrailDuration || 0.58,
              w.beamWidth || 68,
              hitCount > 0 ? 'ship' : hitMonolith ? 'asteroid' : hitPlanet ? 'planet' : 'none'
            );
            this.effects.spawnRing(origin.x, origin.y, 18, 128, '#ffd166', 0.34, 4.0);
          }
          if (this.audio && typeof this.audio.playParticleLanceFire === 'function') {
            this.audio.playParticleLanceFire(Math.max(ship.def.scale || 10, 18), origin.x, origin.y, this.camera);
          }
        }
      }
    }

    /**
     * Classic SFB ISC Plasmatic Pulsar Device (PPD):
     * - Arming band: 850m–2950m (<850m is an unarmed dead-zone!).
     * - Locks target and fires 4 rhythmic violet-cyan shock-waves (0.55s apart) that hammer shields & stall regen.
     * - Counterplay: charge inside <850m dead-zone, duck behind an asteroid/planet, cloak, or flee >3180m to cancel remaining pulses!
     */
    _updatePpdVolleys(dt) {
      if (!this.world.ppdVolleys) this.world.ppdVolleys = [];
      if (!this.world.ppdWaves) this.world.ppdWaves = [];
      const volleys = this.world.ppdVolleys;
      const waves = this.world.ppdWaves;
      const ships = this.world.ships;
      const asteroids = this.world.asteroids;
      const planets = this.world.planets;

      const hasLOS = (x1, y1, x2, y2) =>
        !(
          (asteroids &&
            asteroids.length > 0 &&
            HB.AsteroidUtils &&
            HB.AsteroidUtils.segmentBlockedByAsteroid &&
            HB.AsteroidUtils.segmentBlockedByAsteroid(x1, y1, x2, y2, asteroids)) ||
          (planets &&
            planets.length > 0 &&
            HB.PlanetUtils &&
            HB.PlanetUtils.segmentBlockedByPlanet &&
            HB.PlanetUtils.segmentBlockedByPlanet(x1, y1, x2, y2, planets))
        );

      // 1. Initiate new PPD locks
      for (let i = 0; i < ships.length; i++) {
        const ship = ships[i];
        if (!ship || !ship.alive || !ship.pendingPpdLocks || ship.pendingPpdLocks.length === 0) {
          continue;
        }
        while (ship.pendingPpdLocks.length > 0) {
          const req = ship.pendingPpdLocks.shift();
          const w = req.weaponDef || {};
          const slot = req.slot;
          const origin = slot ? ship.getMountMuzzleWorldPos(slot, 0) : { x: ship.body.x, y: ship.body.y };
          // Aim toward live cursor for players (never blocked by slow turret slew!), turret aim for AI
          const hasCursorAim =
            ship.isPlayer &&
            ship.controls &&
            typeof ship.controls.aimWorldX === 'number' &&
            typeof ship.controls.aimWorldY === 'number' &&
            isFinite(ship.controls.aimWorldX) &&
            isFinite(ship.controls.aimWorldY);
          const aimAngle = hasCursorAim
            ? Math.atan2(ship.controls.aimWorldY - origin.y, ship.controls.aimWorldX - origin.x)
            : slot
              ? slot.worldAimAngle
              : ship.body.angle;
          const minR = w.ppdMinRange || 650;
          const maxR = w.ppdMaxRange || 3400;
          const cone = w.ppdConeHalfAngle || 55 * HB.Math.DEG_TO_RAD;

          let bestTarget = null;
          let bestScore = Infinity;
          let tooCloseTarget = null;
          let tooFarTarget = null;
          let losBlockedTarget = null;
          const marked = ship.controls && ship.controls.markedTarget;

          for (let tIdx = 0; tIdx < ships.length; tIdx++) {
            const cand = ships[tIdx];
            if (!cand || !cand.alive || cand.team === ship.team || cand.cloaked) continue;
            const centerD = HB.Math.dist(ship.body.x, ship.body.y, cand.body.x, cand.body.y);
            const edgeD = Math.max(0, centerD - (ship.body.radius || 0) - (cand.body.radius || 0));
            const angTo = Math.atan2(cand.body.y - origin.y, cand.body.x - origin.x);
            const angErr = Math.abs(HB.Math.angleDelta(aimAngle, angTo));
            const isMarked = cand === marked;
            if (!isMarked && angErr > cone) continue;
            if (edgeD > maxR) {
              tooFarTarget = cand;
              continue;
            }
            if (edgeD < minR) {
              tooCloseTarget = cand;
              continue;
            }
            if (!hasLOS(origin.x, origin.y, cand.body.x, cand.body.y)) {
              losBlockedTarget = cand;
              continue;
            }
            const markBonus = isMarked ? -220 : 0;
            const score = angErr * 320 + edgeD * 0.12 + markBonus;
            if (score < bestScore) {
              bestScore = score;
              bestTarget = cand;
            }
          }

          if (!bestTarget) {
            // Brief 0.55s retry lockout instead of burning full 10s cooldown on a range/LOS miss
            if (slot) slot.cooldownTimer = Math.min(slot.cooldownTimer || 0.55, 0.55);
            if (ship.isPlayer && this.effects) {
              const reasonText = tooCloseTarget
                ? `PPD TOO CLOSE (<${minR}m)`
                : tooFarTarget
                  ? `PPD OUT OF RANGE (>${maxR}m)`
                  : losBlockedTarget
                    ? 'PPD BLOCKED — NO LOS'
                    : 'NO PPD TARGET IN ARC';
              this.effects.spawnCallout(
                ship.body.x,
                ship.body.y - (ship.body.radius || 120) * 0.65,
                reasonText,
                tooCloseTarget ? '#f59e0b' : '#c084fc',
                1.15
              );
            }
            if (ship.isPlayer && this.audio && typeof this.audio.playIonBlockedChirp === 'function') {
              this.audio.playIonBlockedChirp(ship.body.x, ship.body.y, this.camera);
            }
            continue;
          }

          // Replace any existing PPD volley owned by this ship
          for (let vIdx = volleys.length - 1; vIdx >= 0; vIdx--) {
            if (volleys[vIdx].owner === ship) volleys.splice(vIdx, 1);
          }

          volleys.push({
            owner: ship,
            target: bestTarget,
            slot,
            weapon: w,
            pulsesTotal: w.ppdPulseCount || 4,
            pulsesRemaining: w.ppdPulseCount || 4,
            pulseIndex: 0,
            pulseTimer: 0.01,
            interval: w.ppdPulseInterval || 0.55,
            minRange: minR,
            breakRange: w.ppdBreakRange || maxR + 350,
            phase: 0
          });

          if (this.effects) {
            this.effects.spawnCallout(
              bestTarget.body.x,
              bestTarget.body.y - (bestTarget.body.radius || 60) - 36,
              `PPD LOCK! (${w.ppdPulseCount || 4}×)`,
              '#c084fc',
              1.25
            );
            this.effects.spawnRing(
              bestTarget.body.x,
              bestTarget.body.y,
              28,
              (bestTarget.def && bestTarget.def.shieldRadius ? bestTarget.def.shieldRadius : bestTarget.body.radius || 60) + 90,
              '#c084fc',
              0.42,
              6.0
            );
          }
        }
      }

      // 2. Tick active 4-wave PPD volleys
      for (let i = volleys.length - 1; i >= 0; i--) {
        const v = volleys[i];
        v.phase += dt * 5.2;
        const owner = v.owner;
        const target = v.target;
        if (!owner || !owner.alive || !target || !target.alive || target.cloaked || v.pulsesRemaining <= 0) {
          volleys.splice(i, 1);
          continue;
        }
        const centerDist = HB.Math.dist(owner.body.x, owner.body.y, target.body.x, target.body.y);
        const edgeDist = Math.max(0, centerDist - (owner.body.radius || 0) - (target.body.radius || 0));
        const origin = v.slot ? owner.getMountMuzzleWorldPos(v.slot, 0) : { x: owner.body.x, y: owner.body.y };
        let breakReason = null;
        if (edgeDist < v.minRange) breakReason = 'PPD BROKEN — MIN RANGE!';
        else if (edgeDist > v.breakRange) breakReason = 'PPD BROKEN — RANGE';
        else if (!hasLOS(origin.x, origin.y, target.body.x, target.body.y)) breakReason = 'PPD BROKEN — LOS';

        if (breakReason) {
          if ((owner.isPlayer || target.isPlayer) && this.effects) {
            this.effects.spawnCallout(
              target.body.x,
              target.body.y - (target.body.radius || 60) - 28,
              breakReason,
              '#38bdf8',
              1.05
            );
          }
          volleys.splice(i, 1);
          continue;
        }

        v.pulseTimer -= dt;
        if (v.pulseTimer <= 0) {
          v.pulseIndex++;
          v.pulsesRemaining--;
          v.pulseTimer = v.interval;

          const dx = target.body.x - origin.x;
          const dy = target.body.y - origin.y;
          const dLen = Math.max(1, Math.hypot(dx, dy));
          const nx = dx / dLen;
          const ny = dy / dLen;
          const hitR = target.def && target.def.shieldRadius ? target.def.shieldRadius : target.body.radius;
          const hitX = target.body.x - nx * hitR;
          const hitY = target.body.y - ny * hitR;
          const fireAng = Math.atan2(ny, nx);

          if (v.slot) {
            v.slot.worldAimAngle = fireAng;
            v.slot.localAimAngle = HB.Math.angleDelta(owner.body.angle, fireAng);
            owner._kickSlotRecoil(v.slot, v.weapon, fireAng, this.camera);
          }

          this._resolveDirectHit(owner, v.weapon, target, hitX, hitY, nx, ny, v.weapon.damage || 90, 0);

          // Colossal animated pulsar shock-wave packet streaking from Cruiser to target!
          waves.push({
            x1: origin.x,
            y1: origin.y,
            x2: hitX,
            y2: hitY,
            color: v.weapon.color || '#c084fc',
            coreColor: v.weapon.coreColor || '#a5f3fc',
            life: 0.52,
            maxLife: 0.52,
            pulseIndex: v.pulseIndex
          });

          if (this.effects) {
            this.effects.spawnLightFlash(origin.x, origin.y, 260, '#a5f3fc', 0.22, 0.85);
            this.effects.spawnRing(origin.x, origin.y, 22, 165, '#a5f3fc', 0.34, 6.5);
            this.effects.spawnLightFlash(hitX, hitY, 340, '#c084fc', 0.28, 0.92);
            this.effects.spawnRing(hitX, hitY, 32, 260, '#c084fc', 0.44, 8.5);
            this.effects.spawnRing(hitX, hitY, 18, 160, '#a5f3fc', 0.30, 5.5);
            this.effects.spawnHitBurst(hitX, hitY, Math.atan2(-ny, -nx), '#c084fc', 16, 72);
          }
          if (this.audio && typeof this.audio.playEcmPulse === 'function') {
            this.audio.playEcmPulse(origin.x, origin.y, this.camera);
          }

          if (v.pulsesRemaining <= 0) {
            volleys.splice(i, 1);
          }
        }
      }

      // 3. Tick visual pulsar wave packets
      for (let i = waves.length - 1; i >= 0; i--) {
        waves[i].life -= dt;
        if (waves[i].life <= 0) waves.splice(i, 1);
      }
    }

    /** Resolve Cloak Field phase-shift FX/SFX, break hostile homing locks, and check 220m proximity sensor reveal */
    _updateCloakStealth(dt) {
      const ships = this.world.ships;
      const projectiles = this.world.projectiles;

      for (let i = 0; i < ships.length; i++) {
        const ship = ships[i];
        if (!ship || !ship.alive) continue;

        // 1. Drain pending engage / decloak visual & audio events
        if (ship.pendingCloakEvents && ship.pendingCloakEvents.length > 0) {
          while (ship.pendingCloakEvents.length > 0) {
            const ev = ship.pendingCloakEvents.shift();
            const engaged = ev.type === 'engage';
            if (this.effects && typeof this.effects.spawnCloakRipple === 'function') {
              this.effects.spawnCloakRipple(ev.x, ev.y, ev.radius || ship.body.radius || 64, engaged);
            }
            if (this.audio && typeof this.audio.playCloakToggle === 'function') {
              this.audio.playCloakToggle(engaged, ev.x, ev.y, this.camera);
            }
            if (this.effects) {
              const showCallout =
                ship.isPlayer || !engaged || (ship.cloakRevealTimer || 0) > 0;
              if (showCallout) {
                const delayStr = ev.shieldDelay ? `${Number(ev.shieldDelay).toFixed(ev.shieldDelay < 1 ? 2 : 1)}s` : '0.65s';
                const label = engaged
                  ? 'CLOAK ENGAGED'
                  : ev.reason === 'AMBUSH'
                    ? ev.ambushArmed
                      ? 'AMBUSH STRIKE · +40% DMG!'
                      : 'AMBUSH DECLOAK!'
                    : ev.reason === 'ECM'
                      ? `ECM EXPOSED! · SHD ${delayStr}`
                      : ev.reason === 'HIT'
                        ? `CLOAK DISRUPTED! · SHD ${delayStr}`
                        : `DECLOAKED · SHD ${delayStr}`;
                const col = engaged
                  ? '#c4b5fd'
                  : ev.reason === 'AMBUSH'
                    ? '#fde047'
                    : ev.reason === 'ECM' || ev.reason === 'HIT'
                      ? '#f472b6'
                      : '#a78bfa';
                this.effects.spawnCallout(
                  ev.x,
                  ev.y - (ship.body.radius || 64) - 20,
                  label,
                  col,
                  1.05
                );
              }
            }
          }
        }

        if (!ship.cloaked) continue;

        // 2. Break homing missile & torpedo locks targeting this cloaked ship
        for (let pIdx = 0; pIdx < projectiles.length; pIdx++) {
          const proj = projectiles[pIdx];
          if (!proj || !proj.alive || proj.team === ship.team) continue;
          if (proj.target === ship) {
            proj.target = null;
          }
        }

        // 3. Proximity sensor shimmer reveal: hostile ships closing within 220m (or ~70m hull-to-hull on capitals) expose cloak silhouette
        const cloakSlot = typeof ship.getCloakSlot === 'function' ? ship.getCloakSlot() : null;
        const revealMargin =
          (cloakSlot && cloakSlot.def && cloakSlot.def.cloakRevealRadius) || 220;
        const shipRad = ship.body.radius || 64;
        for (let j = 0; j < ships.length; j++) {
          const other = ships[j];
          if (!other || !other.alive || other.team === ship.team || other.isFreighter) continue;
          const d = HB.Math.dist(ship.body.x, ship.body.y, other.body.x, other.body.y);
          const proxR = Math.max(revealMargin, shipRad + (other.body.radius || 24) + 70);
          if (d <= proxR) {
            ship.cloakRevealTimer = Math.max(ship.cloakRevealTimer || 0, 0.35);
            break;
          }
        }
      }
    }

    /** Resolve instant Repulsor Wave cones from mount world pos & worldAimAngle (with Planet & Asteroid occlusion & shove!) */
    _updateConeDischarges() {
      const ships = this.world.ships;
      const projectiles = this.world.projectiles;
      const asteroids = this.world.asteroids;
      const planets = this.world.planets;

      for (let i = 0; i < ships.length; i++) {
        const ship = ships[i];
        if (!ship.alive || !ship.pendingConeDischarges || ship.pendingConeDischarges.length === 0) {
          continue;
        }

        while (ship.pendingConeDischarges.length > 0) {
          const req = ship.pendingConeDischarges.shift();
          const w = req.weaponDef;
          const slot = req.slot;
          const origin = ship.getMountMuzzleWorldPos(slot);
          const aimAngle = slot ? slot.worldAimAngle : ship.body.angle;
          const range = w.range || 300;
          const coneHalf = w.coneHalfAngle || 42 * HB.Math.DEG_TO_RAD;
          const waveLife = w.coneDuration || 0.24;

          this.effects.spawnConeWave(
            origin.x,
            origin.y,
            aimAngle,
            coneHalf,
            range,
            w.color,
            w.coreColor,
            waveLife
          );
          this.audio.playRepulsorWave(ship.def.scale, origin.x, origin.y, this.camera);
          if (ship.isPlayer) {
            this.camera.addShake(0.18);
          }

          for (let tIdx = 0; tIdx < ships.length; tIdx++) {
            const target = ships[tIdx];
            if (!target.alive || target.team === ship.team) continue;

            const d = HB.Math.dist(origin.x, origin.y, target.body.x, target.body.y);
            const effRange = range + (target.shieldActive ? target.def.shieldRadius : target.body.radius);
            if (d > effRange) continue;

            const angTo = Math.atan2(target.body.y - origin.y, target.body.x - origin.x);
            const relAng = HB.Math.angleDelta(aimAngle, angTo);
            const angularSlack = Math.atan2(target.body.radius * 0.65, Math.max(d, 24));
            if (Math.abs(relAng) > coneHalf + angularSlack) continue;

            if (
              (asteroids &&
                asteroids.length > 0 &&
                HB.AsteroidUtils &&
                HB.AsteroidUtils.segmentBlockedByAsteroid(origin.x, origin.y, target.body.x, target.body.y, asteroids)) ||
              (planets &&
                planets.length > 0 &&
                HB.PlanetUtils &&
                HB.PlanetUtils.segmentBlockedByPlanet(origin.x, origin.y, target.body.x, target.body.y, planets))
            ) {
              continue;
            }

            const pushDx = target.body.x - origin.x;
            const pushDy = target.body.y - origin.y;
            const pushDist = Math.max(1, Math.hypot(pushDx, pushDy));
            const dirX = pushDx / pushDist;
            const dirY = pushDy / pushDist;

            const toOriginAngle = Math.atan2(origin.y - target.body.y, origin.x - target.body.x);
            const hitArc = target.classifyHitArc(origin.x, origin.y);
            const onShield = hitArc === 'FRONT' && target.shieldActive && target.energy > 0;
            const contactR = onShield ? target.def.shieldRadius : target.body.radius;
            const hitX = target.body.x + Math.cos(toOriginAngle) * contactR;
            const hitY = target.body.y + Math.sin(toOriginAngle) * contactR;

            const spinSign = relAng >= 0 ? 1 : -1;
            const spinKick = spinSign * (w.spinKick || 4.8);

            this._resolveDirectHit(ship, w, target, hitX, hitY, dirX, dirY, w.damage, spinKick);
            this.camera.addShake(target.isPlayer ? 0.34 : 0.22);
          }

          // Shove movable asteroids/chunks inside cone (0.75x Energy)
          if (asteroids && asteroids.length > 0) {
            for (let aIdx = 0; aIdx < asteroids.length; aIdx++) {
              const ast = asteroids[aIdx];
              if (!ast || !ast.alive) continue;
              const d = HB.Math.dist(origin.x, origin.y, ast.body.x, ast.body.y);
              if (d > range + ast.radius) continue;
              const angTo = Math.atan2(ast.body.y - origin.y, ast.body.x - origin.x);
              if (Math.abs(HB.Math.angleDelta(aimAngle, angTo)) > coneHalf + 0.12) continue;
              const len = Math.max(1, d);
              const dirX = (ast.body.x - origin.x) / len;
              const dirY = (ast.body.y - origin.y) / len;
              this._resolveAsteroidHit(
                ast,
                w,
                ast.body.x - dirX * ast.radius,
                ast.body.y - dirY * ast.radius,
                dirX,
                dirY,
                w.damage,
                false
              );
            }
          }

          for (let mIdx = 0; mIdx < projectiles.length; mIdx++) {
            const m = projectiles[mIdx];
            if (!m.alive || m.team === ship.team || !m.isInterceptable()) continue;
            const d = HB.Math.dist(origin.x, origin.y, m.x, m.y);
            if (d > range + (m.weapon.interceptRadius || 16)) continue;
            const angTo = Math.atan2(m.y - origin.y, m.x - origin.x);
            if (Math.abs(HB.Math.angleDelta(aimAngle, angTo)) <= coneHalf + 0.08) {
              const res = this._damageInterceptable(
                m,
                w.damage || 14,
                ship,
                w.color,
                m.isMine ? 'MINE SWEPT' : 'SWEPT',
                false
              );
              // If an armored Siege Torpedo survived, shove it away with the Repulsor wave!
              if (!res.destroyed && m.alive) {
                const len = Math.max(1, d);
                m.vx += ((m.x - origin.x) / len) * 210;
                m.vy += ((m.y - origin.y) / len) * 210;
              }
            }
          }
        }
      }
    }

    /** Detonate a MK-II Flak Cannon proximity airburst: 90m shrapnel damage + bonus anti-ordnance pop (kills Swarm Missiles, Mines & 28-HP Siege Torpedoes!) */
    _detonateFlakAirburst(p, skipAsteroid) {
      const w = p.weapon;
      const flakRangeMult =
        p.owner && p.owner.usesSecondaryCapacitor && w && w.isSecondaryBank && p.owner.def && p.owner.def.secondaryRangeMult
          ? p.owner.def.secondaryRangeMult
          : 1.0;
      const splashR = (w.splashRadius || 90) * flakRangeMult;
      const ships = this.world.ships;
      const projectiles = this.world.projectiles;
      const asteroids = this.world.asteroids;

      if (typeof this.effects.spawnFlakAirburst === 'function') {
        this.effects.spawnFlakAirburst(p.x, p.y, splashR);
      } else {
        this.effects.spawnRing(p.x, p.y, 6, splashR, w.color, 0.3, 3.0);
      }
      if (typeof this.audio.playFlakAirburst === 'function') {
        this.audio.playFlakAirburst(p.owner ? p.owner.def.scale : 1, p.x, p.y, this.camera);
      }

      // 1. Damage hostile ships inside airburst radius (Cruiser heavy flak shells are fused for ships/bombers, tighter vs tiny r=10 Fighters)
      for (let sIdx = 0; sIdx < ships.length; sIdx++) {
        const target = ships[sIdx];
        if (!target.alive || target.team === p.team) continue;

        const d = HB.Math.dist(p.x, p.y, target.body.x, target.body.y);
        const isCruiserVsFighter =
          p.owner &&
          p.owner.def &&
          p.owner.def.shipClass === 'Cruiser' &&
          target.def &&
          target.def.shipClass === 'Fighter';
        const effSplash = isCruiserVsFighter ? splashR * 0.48 : splashR;
        const onShield = this._isTargetShieldUpAt(target, p.x, p.y);
        const contactR = onShield ? target.def.shieldRadius : target.body.radius;
        const effR = effSplash + contactR;
        if (d > effR) continue;

        const dx = target.body.x - p.x;
        const dy = target.body.y - p.y;
        const len = Math.max(1, Math.hypot(dx, dy));
        const dirX = dx / len;
        const dirY = dy / len;

        const toBlastAngle = Math.atan2(p.y - target.body.y, p.x - target.body.x);
        const hitX = target.body.x + Math.cos(toBlastAngle) * contactR;
        const hitY = target.body.y + Math.sin(toBlastAngle) * contactR;

        this._resolveDirectHit(p.owner, w, target, hitX, hitY, dirX, dirY, w.damage, 0);
      }

      // 2. Bonus anti-ordnance pop inside airburst radius: wipes light Swarm/MLRS missiles and chips armored Torpedoes
      const flakSecMult =
        p.owner && p.owner.usesSecondaryCapacitor && w && w.isSecondaryBank && p.owner.def && p.owner.def.secondaryPowerMult
          ? p.owner.def.secondaryPowerMult
          : 1.0;
      const flakPdDmg = ((w && w.antiOrdnanceDamage) || 24) * flakSecMult;
      for (let mIdx = 0; mIdx < projectiles.length; mIdx++) {
        const m = projectiles[mIdx];
        if (!m.alive || m.team === p.team || !m.isInterceptable()) continue;
        const d = HB.Math.dist(p.x, p.y, m.x, m.y);
        if (d <= splashR + (m.weapon.interceptRadius || 15)) {
          this._damageInterceptable(
            m,
            flakPdDmg,
            p.owner,
            '#ffb84d',
            m.isMine ? 'FLAK CLEAR' : m.weapon.category === 'torpedo' ? 'FLAK TORP KILL' : 'FLAK PD',
            false
          );
        }
      }

      // 3. Chip nearby destructible asteroids inside blast radius (1.5x Explosive)
      if (asteroids && asteroids.length > 0) {
        for (let aIdx = 0; aIdx < asteroids.length; aIdx++) {
          const ast = asteroids[aIdx];
          if (!ast || !ast.alive || ast === skipAsteroid || ast.indestructible) continue;
          const d = HB.Math.dist(p.x, p.y, ast.body.x, ast.body.y);
          if (d <= splashR + ast.radius) {
            const len = Math.max(1, d);
            const dirX = (ast.body.x - p.x) / len;
            const dirY = (ast.body.y - p.y) / len;
            this._resolveAsteroidHit(ast, w, p.x, p.y, dirX, dirY, w.damage * 0.85, false);
          }
        }
      }
    }

    /** Detonate an Airburst Howitzer timed-fuse shell at cursor distance (or direct hit): 4× discrete shrapnel hits across 90m ring */
    _detonateAirburstHowitzer(p, skipAsteroid) {
      const w = p.weapon;
      const splashR = w.splashRadius || 90;
      const ticks = w.airburstTicks || 4;
      const ships = this.world.ships;
      const projectiles = this.world.projectiles;
      const asteroids = this.world.asteroids;

      if (typeof this.effects.spawnFlakAirburst === 'function') {
        this.effects.spawnFlakAirburst(p.x, p.y, splashR);
      }
      this.effects.spawnRing(p.x, p.y, 10, splashR, '#f8fafc', 0.24, 2.8);
      this.effects.spawnRing(p.x, p.y, 4, splashR * 0.65, w.color || '#fb923c', 0.30, 3.2);
      if (typeof this.audio.playFlakAirburst === 'function') {
        this.audio.playFlakAirburst(p.owner ? p.owner.def.scale : 1, p.x, p.y, this.camera);
      }

      // 1. Apply discrete shrapnel ticks to hostile ships inside the 90m airburst ring
      for (let sIdx = 0; sIdx < ships.length; sIdx++) {
        const target = ships[sIdx];
        if (!target.alive || target.team === p.team) continue;

        const d = HB.Math.dist(p.x, p.y, target.body.x, target.body.y);
        const onShield = this._isTargetShieldUpAt(target, p.x, p.y);
        const effR = splashR + (onShield ? target.def.shieldRadius : target.body.radius);
        if (d > effR) continue;

        const dx = target.body.x - p.x;
        const dy = target.body.y - p.y;
        const len = Math.max(1, Math.hypot(dx, dy));
        const dirX = dx / len;
        const dirY = dy / len;

        const toBlastAngle = Math.atan2(p.y - target.body.y, p.x - target.body.x);
        const contactR = onShield ? target.def.shieldRadius : target.body.radius;

        for (let t = 0; t < ticks; t++) {
          if (!target.alive) break;
          const jitterAng = toBlastAngle + (t - (ticks - 1) * 0.5) * 0.08;
          const hitX = target.body.x + Math.cos(jitterAng) * contactR;
          const hitY = target.body.y + Math.sin(jitterAng) * contactR;
          this._resolveDirectHit(p.owner, w, target, hitX, hitY, dirX, dirY, w.damage, 0);
        }
      }

      // 2. Blast nearby interceptable ordnance caught in the 90m tungsten fragmentation ring
      for (let mIdx = 0; mIdx < projectiles.length; mIdx++) {
        const m = projectiles[mIdx];
        if (!m.alive || m.team === p.team || !m.isInterceptable()) continue;
        const d = HB.Math.dist(p.x, p.y, m.x, m.y);
        if (d <= splashR + (m.weapon.interceptRadius || 15)) {
          this._damageInterceptable(m, w.damage || 24, p.owner, '#fb923c', 'AIRBURST CLEAR', false);
        }
      }

      // 3. Chip destructible asteroids in blast radius
      if (asteroids && asteroids.length > 0) {
        for (let aIdx = 0; aIdx < asteroids.length; aIdx++) {
          const ast = asteroids[aIdx];
          if (!ast || !ast.alive || ast === skipAsteroid || ast.indestructible) continue;
          const d = HB.Math.dist(p.x, p.y, ast.body.x, ast.body.y);
          if (d <= splashR + ast.radius) {
            const len = Math.max(1, d);
            const dirX = (ast.body.x - p.x) / len;
            const dirY = (ast.body.y - p.y) / len;
            this._resolveAsteroidHit(ast, w, p.x, p.y, dirX, dirY, w.damage * ticks * 0.5, false);
          }
        }
      }
    }

    /** Detonate a splash-based projectile (Plasma Mortar, Siege Torpedo, MLRS, Plasma Orb, or armed Drift Mine) */
    _detonateSplashProjectile(p, skipAsteroid) {
      const w = p.weapon;
      const ships = this.world.ships;
      const asteroids = this.world.asteroids;
      const splashR = w.splashRadius || 56;
      const scale = p.owner ? p.owner.def.scale : 1;

      if (p.isMine) {
        this.effects.spawnMineExplosion(p.x, p.y, splashR);
        this.audio.playMineExplosion(scale, p.x, p.y, this.camera);
      } else if (w.category === 'mortar') {
        if (typeof this.effects.spawnPlasmaMortarBurst === 'function') {
          this.effects.spawnPlasmaMortarBurst(p.x, p.y, splashR, w.color);
        } else {
          this.effects.spawnPlasmaOrbBurst(p.x, p.y, splashR, w.color);
        }
        if (typeof this.audio.playPlasmaMortarBurst === 'function') {
          this.audio.playPlasmaMortarBurst(scale, p.x, p.y, this.camera);
        }
        this._spawnPlasmaCloud(p);
      } else if (w.category === 'torpedo') {
        if (w.id === 'photon_torpedo' && typeof this.effects.spawnPhotonTorpedoExplosion === 'function') {
          this.effects.spawnPhotonTorpedoExplosion(p.x, p.y, splashR);
        } else if (typeof this.effects.spawnSiegeTorpedoExplosion === 'function') {
          this.effects.spawnSiegeTorpedoExplosion(p.x, p.y, splashR);
        } else {
          this.effects.spawnMineExplosion(p.x, p.y, splashR);
        }
        if (typeof this.audio.playSiegeTorpedoExplosion === 'function') {
          this.audio.playSiegeTorpedoExplosion(scale, p.x, p.y, this.camera);
        }
      } else if (w.category === 'mlrs') {
        if (typeof this.effects.spawnMlrsExplosion === 'function') {
          this.effects.spawnMlrsExplosion(p.x, p.y, splashR);
        } else {
          this.effects.spawnRing(p.x, p.y, 4, splashR, w.color, 0.28, 2.4);
        }
      } else if (w.category === 'orb') {
        this.effects.spawnPlasmaOrbBurst(p.x, p.y, splashR, w.color);
        this.audio.playPlasmaOrbBurst(scale, p.x, p.y, this.camera);
      } else {
        this.effects.spawnRing(p.x, p.y, 4, splashR, w.color, 0.28, 2.4);
      }

      for (let sIdx = 0; sIdx < ships.length; sIdx++) {
        const target = ships[sIdx];
        if (!target.alive || target.team === p.team) continue;

        const d = HB.Math.dist(p.x, p.y, target.body.x, target.body.y);
        const onShield = this._isTargetShieldUpAt(target, p.x, p.y);
        const contactR = onShield ? target.def.shieldRadius : target.body.radius;
        const effR = splashR + contactR;
        if (d > effR) continue;

        const dx = target.body.x - p.x;
        const dy = target.body.y - p.y;
        const len = Math.max(1, Math.hypot(dx, dy));
        const dirX = dx / len;
        const dirY = dy / len;

        const toBlastAngle = Math.atan2(p.y - target.body.y, p.x - target.body.x);
        const hitX = target.body.x + Math.cos(toBlastAngle) * contactR;
        const hitY = target.body.y + Math.sin(toBlastAngle) * contactR;

        this._resolveDirectHit(p.owner, w, target, hitX, hitY, dirX, dirY, w.damage, 0);
      }

      // Splash damage against nearby destructible asteroids (strict 1.5x Explosive vs 0.75x Energy!)
      if (asteroids && asteroids.length > 0) {
        for (let aIdx = 0; aIdx < asteroids.length; aIdx++) {
          const ast = asteroids[aIdx];
          if (!ast || !ast.alive || ast === skipAsteroid || ast.indestructible) continue;
          const d = HB.Math.dist(p.x, p.y, ast.body.x, ast.body.y);
          if (d <= splashR + ast.radius) {
            const len = Math.max(1, d);
            const dirX = (ast.body.x - p.x) / len;
            const dirY = (ast.body.y - p.y) / len;
            this._resolveAsteroidHit(ast, w, p.x, p.y, dirX, dirY, w.damage, false);
          }
        }
      }
    }

    _updateProjectiles(dt) {
      const projectiles = this.world.projectiles;
      const ships = this.world.ships;
      const asteroids = this.world.asteroids;

      // 1. Advance all projectiles (and trigger max-range airbursts / mortar waves / vortex blooms)
      for (let i = projectiles.length - 1; i >= 0; i--) {
        const p = projectiles[i];
        if (!p.alive) {
          projectiles.splice(i, 1);
          continue;
        }
        p.update(dt, this.effects, this.world.gravitySources, this.audio, this.camera);
        if (!p.alive) {
          if (p.isMine) {
            this.effects.spawnMineFizzle(p.x, p.y);
          } else if (p.weapon.cursorDetonate) {
            this._detonateAirburstHowitzer(p);
          } else if (p.weapon.airburstFlak) {
            this._detonateFlakAirburst(p);
          } else if (p.weapon.isVortexLauncher || p.weapon.category === 'vortex') {
            this._spawnGravityVortex(p);
          } else if (p.weapon.category === 'orb' || p.weapon.category === 'mortar') {
            this._detonateSplashProjectile(p);
          } else if (p.weapon.splashRadius > 0) {
            this.effects.spawnRing(p.x, p.y, 3, p.weapon.splashRadius * 0.55, p.weapon.color, 0.2, 1.4);
          }
          projectiles.splice(i, 1);
        }
      }

      // 2. Flak proximity airbursts against hostile Swarm Missiles, Siege Torpedoes & Drift Mines + direct gunfire intercepts
      for (let i = 0; i < projectiles.length; i++) {
        const shooterProj = projectiles[i];
        if (!shooterProj.alive || shooterProj.isInterceptable()) continue;

        if (shooterProj.weapon.airburstFlak) {
          let triggeredFlak = false;
          for (let j = 0; j < projectiles.length; j++) {
            const missile = projectiles[j];
            if (!missile.alive || !missile.isInterceptable()) continue;
            if (shooterProj.checkFlakProximityMissile(missile)) {
              triggeredFlak = true;
              break;
            }
          }
          if (triggeredFlak) {
            shooterProj.alive = false;
            this._detonateFlakAirburst(shooterProj);
            continue;
          }
        }

        for (let j = 0; j < projectiles.length; j++) {
          const missile = projectiles[j];
          if (!missile.alive || !missile.isInterceptable()) continue;
          if (shooterProj.checkInterceptMissile(missile)) {
            if (!shooterProj.weapon.piercesMissiles) {
              shooterProj.alive = false;
            }
            const sw = shooterProj.weapon;
            const secMult =
              shooterProj.owner &&
              shooterProj.owner.usesSecondaryCapacitor &&
              sw &&
              sw.isSecondaryBank &&
              shooterProj.owner.def &&
              shooterProj.owner.def.secondaryPowerMult
                ? shooterProj.owner.def.secondaryPowerMult
                : 1.0;
            const interceptDmg = ((sw && (sw.antiOrdnanceDamage || sw.damage)) || 10) * secMult;
            const label = sw && sw.id === 'interceptor_pods' ? 'POD INTERCEPT' : null;
            this._damageInterceptable(
              missile,
              interceptDmg,
              shooterProj.owner,
              sw ? sw.color : '#38bdf8',
              label,
              false
            );
            if (!shooterProj.alive) break;
          }
        }
      }

      // 2a. Wild Weasel Holo-Decoy interception: hostile projectiles & torpedoes smash into active decoys
      const decoys = this.world.decoys;
      if (decoys && decoys.length > 0) {
        for (let i = projectiles.length - 1; i >= 0; i--) {
          const p = projectiles[i];
          if (!p || !p.alive) continue;
          for (let dIdx = decoys.length - 1; dIdx >= 0; dIdx--) {
            const dec = decoys[dIdx];
            if (!dec || !dec.alive || dec.team === p.team) continue;
            const hitR = (dec.body ? dec.body.radius : 34) + (p.radius || 4);
            const distSq = HB.Math.distSq(p.x, p.y, dec.body.x, dec.body.y);
            if (distSq <= hitR * hitR) {
              const dmg = (p.weapon && p.weapon.damage) || 20;
              dec.hp -= dmg;
              dec.hitFlash = 0.16;
              p.alive = false;
              if (this.effects) {
                this.effects.spawnHitBurst(p.x, p.y, Math.random() * HB.Math.TWO_PI, '#38f2d8', 10, 32);
                if (p.weapon && (p.weapon.splashRadius || 0) >= 60) {
                  this.effects.spawnRing(p.x, p.y, 8, Math.min(85, p.weapon.splashRadius * 0.7), '#38f2d8', 0.28, 2.4);
                }
              }
              if (dec.hp <= 0) {
                dec.alive = false;
                if (this.effects) {
                  this.effects.spawnRing(dec.body.x, dec.body.y, 12, 78, '#38f2d8', 0.34, 2.8);
                  this.effects.spawnCallout(dec.body.x, dec.body.y - 26, 'DECOY DESTROYED', '#7dd3fc', 0.9);
                }
                decoys.splice(dIdx, 1);
              }
              break;
            }
          }
        }
      }

      // 2b. Swept Projectile-vs-Asteroid impacts (Monoliths block all shots; Fractured/Chunks take 1.5x Kinetic/Exp, 0.75x Energy)
      if (asteroids && asteroids.length > 0) {
        for (let i = projectiles.length - 1; i >= 0; i--) {
          const p = projectiles[i];
          if (!p.alive) {
            projectiles.splice(i, 1);
            continue;
          }
          for (let aIdx = 0; aIdx < asteroids.length; aIdx++) {
            const ast = asteroids[aIdx];
            if (!ast || !ast.alive) continue;
            if (p.checkHitAsteroid(ast)) {
              const spd = Math.max(1, Math.hypot(p.vx, p.vy));
              const dirX = p.vx / spd;
              const dirY = p.vy / spd;
              p.alive = false;

              if (p.weapon.cursorDetonate) {
                this._resolveAsteroidHit(ast, p.weapon, p.x, p.y, dirX, dirY, p.weapon.damage * 2, false);
                this._detonateAirburstHowitzer(p, ast);
              } else if (p.weapon.airburstFlak) {
                this._resolveAsteroidHit(ast, p.weapon, p.x, p.y, dirX, dirY, p.weapon.damage, false);
                this._detonateFlakAirburst(p, ast);
              } else if (p.weapon.isVortexLauncher || p.weapon.category === 'vortex') {
                this._resolveAsteroidHit(ast, p.weapon, p.x, p.y, dirX, dirY, p.weapon.damage * 0.5, false);
                this._spawnGravityVortex(p);
              } else if (
                p.isMine ||
                p.weapon.isSplashDetonator ||
                p.weapon.category === 'orb' ||
                p.weapon.category === 'mortar' ||
                p.weapon.category === 'torpedo' ||
                p.weapon.category === 'mlrs'
              ) {
                this._resolveAsteroidHit(ast, p.weapon, p.x, p.y, dirX, dirY, p.weapon.damage, false);
                this._detonateSplashProjectile(p, ast);
              } else {
                this._resolveAsteroidHit(ast, p.weapon, p.x, p.y, dirX, dirY, p.weapon.damage, false);
              }

              projectiles.splice(i, 1);
              break;
            }
          }
        }
      }

      // 2c. Swept Projectile-vs-Planet surface impacts (burn up with atmospheric flash & trigger splash weapons!)
      const planets = this.world.planets;
      if (planets && planets.length > 0) {
        for (let i = projectiles.length - 1; i >= 0; i--) {
          const p = projectiles[i];
          if (!p.alive) {
            projectiles.splice(i, 1);
            continue;
          }
          for (let plIdx = 0; plIdx < planets.length; plIdx++) {
            const pl = planets[plIdx];
            if (!pl) continue;
            if (p.checkHitPlanet(pl)) {
              const dx = p.x - pl.x;
              const dy = p.y - pl.y;
              const d = Math.hypot(dx, dy);
              const nx = d > 1e-4 ? dx / d : 0;
              const ny = d > 1e-4 ? dy / d : -1;
              p.x = pl.x + nx * pl.radius;
              p.y = pl.y + ny * pl.radius;
              p.alive = false;

              const outAng = Math.atan2(ny, nx);
              if (typeof this.effects.spawnPlanetEntryBurn === 'function') {
                this.effects.spawnPlanetEntryBurn(p.x, p.y, outAng, p.weapon.color);
              }
              if (typeof this.audio.playPlanetBurn === 'function') {
                this.audio.playPlanetBurn(p.x, p.y, this.camera);
              }

              if (p.weapon.cursorDetonate) {
                this._detonateAirburstHowitzer(p);
              } else if (p.weapon.airburstFlak) {
                this._detonateFlakAirburst(p);
              } else if (p.weapon.isVortexLauncher || p.weapon.category === 'vortex') {
                this._spawnGravityVortex(p);
              } else if (
                p.isMine ||
                p.weapon.isSplashDetonator ||
                p.weapon.category === 'orb' ||
                p.weapon.category === 'mortar' ||
                p.weapon.category === 'torpedo' ||
                p.weapon.category === 'mlrs'
              ) {
                this._detonateSplashProjectile(p);
              }

              projectiles.splice(i, 1);
              break;
            }
          }
        }
      }

      // 3. Direct / shield / proximity hits against all opposing ships
      for (let i = projectiles.length - 1; i >= 0; i--) {
        const p = projectiles[i];
        if (!p.alive) {
          projectiles.splice(i, 1);
          continue;
        }
        for (let sIdx = 0; sIdx < ships.length; sIdx++) {
          const target = ships[sIdx];
          if (p.weapon.cursorDetonate) {
            if (p.checkHitShip(target)) {
              p.alive = false;
              this._detonateAirburstHowitzer(p);
              projectiles.splice(i, 1);
              break;
            }
          } else if (p.weapon.airburstFlak) {
            if (p.checkHitShip(target) || p.checkProximityTrigger(target)) {
              p.alive = false;
              this._detonateFlakAirburst(p);
              projectiles.splice(i, 1);
              break;
            }
          } else if (p.weapon.isVortexLauncher || p.weapon.category === 'vortex') {
            if (p.checkHitShip(target) || p.checkProximityTrigger(target)) {
              p.alive = false;
              this._spawnGravityVortex(p);
              projectiles.splice(i, 1);
              break;
            }
          } else if (p.isMine || p.weapon.category === 'orb' || p.weapon.category === 'mortar') {
            if (p.checkHitShip(target) || p.checkProximityTrigger(target)) {
              this._detonateSplashProjectile(p);
              p.alive = false;
              projectiles.splice(i, 1);
              break;
            }
          } else if (p.weapon.category === 'torpedo' || p.weapon.category === 'mlrs') {
            if (p.checkHitShip(target)) {
              this._detonateSplashProjectile(p);
              p.alive = false;
              projectiles.splice(i, 1);
              break;
            }
          } else if (p.checkHitShip(target)) {
            if (p.weapon && p.weapon.pierceShips) {
              if (!p.hitShips) p.hitShips = new Set();
              if (p.hitShips.has(target)) continue;
              p.hitShips.add(target);
              this._resolveProjectileHit(p, target);
              p.pierceMult = (p.pierceMult || 1.0) * 0.70;
              if (p.pierceMult < 0.32 || p.hitShips.size >= 3) {
                p.alive = false;
                projectiles.splice(i, 1);
                break;
              }
            } else {
              this._resolveProjectileHit(p, target);
              p.alive = false;
              projectiles.splice(i, 1);
              break;
            }
          }
        }
      }
    }

    triggerPlayerRepair() {
      const p = this.world && this.world.player;
      if (!p || !p.alive) return false;
      return p.triggerRepair(this.effects, this.audio, this.camera);
    }

    _handleDirectionalDamageEvents(target, result) {
      if (!target || !result) return;
      if (this.playtest && this.playtest.active) {
        this.playtest.onCombatEvent(target, result);
      }
      if (result.killed) return;
      if (result.armorStripped && result.armorArc) {
        const arcLabel = result.armorArc.toUpperCase();
        this.effects.spawnHitBurst(
          result.x,
          result.y,
          Math.atan2(result.y - target.body.y, result.x - target.body.x),
          '#ff7043',
          14,
          38
        );
        if (result.armorBreachPlates && typeof this.effects.spawnArmorBreachPlates === 'function') {
          this.effects.spawnArmorBreachPlates(target, result.armorBreachPlates, result.x, result.y);
          if (this.audio && typeof this.audio.playHullShear === 'function') {
            this.audio.playHullShear(target.def.scale * 0.44, result.x, result.y, this.camera);
          }
        }
        this.effects.spawnCallout(
          result.x,
          result.y - 12,
          `${arcLabel} ARMOR STRIPPED`,
          '#ff8a4c',
          1.02
        );
      }
      if (result.partDetached) {
        const spriteSnap =
          this.renderer && typeof this.renderer.getShipSpriteSnapshot === 'function'
            ? this.renderer.getShipSpriteSnapshot(target)
            : null;
        if (typeof this.effects.spawnDetachedHullPart === 'function') {
          this.effects.spawnDetachedHullPart(target, result.partDetached, spriteSnap, result.x, result.y);
        }
        if (this.audio && typeof this.audio.playHullShear === 'function') {
          this.audio.playHullShear(target.def.scale * 0.72, result.x, result.y, this.camera);
        } else if (this.audio && typeof this.audio.playExplosion === 'function') {
          this.audio.playExplosion(Math.max(0.7, target.def.scale * 0.45), result.x, result.y, this.camera);
        }
        const label =
          HB.HullParts && typeof HB.HullParts.getDetachCallout === 'function'
            ? HB.HullParts.getDetachCallout(target.def.id, target.def.shipClass, result.partDetached)
            : `${String(result.partDetached).toUpperCase()} SHEARED!`;
        this.effects.spawnCallout(result.x, result.y - 22, label, '#ffb84d', 1.16);
        const isPlayerOrLock = Boolean(target.isPlayer || this.world.lockedTarget === target);
        if (this.camera && typeof this.camera.addShake === 'function') {
          const isBig =
            target.def.shipClass === 'Cruiser' ||
            target.def.shipClass === 'Destroyer' ||
            target.def.shipClass === 'Frigate';
          this.camera.addShake(isPlayerOrLock ? (isBig ? 0.42 : 0.28) : isBig ? 0.18 : 0.10);
        }
        if (isPlayerOrLock) {
          this._triggerHitstop(0.036);
        }
      }
      if (result.partShattered) {
        const spriteSnap =
          this.renderer && typeof this.renderer.getShipSpriteSnapshot === 'function'
            ? this.renderer.getShipSpriteSnapshot(target)
            : null;
        if (typeof this.effects.spawnShatteredProwDebris === 'function') {
          this.effects.spawnShatteredProwDebris(target, result.partShattered, spriteSnap, result.x, result.y);
        }
        if (this.audio && typeof this.audio.playHullShear === 'function') {
          this.audio.playHullShear(target.def.scale * 0.68, result.x, result.y, this.camera);
        }
        const label =
          HB.HullParts && typeof HB.HullParts.getShatterCallout === 'function'
            ? HB.HullParts.getShatterCallout(target.def.id, target.def.shipClass, result.partShattered)
            : 'PROW SHATTERED!';
        this.effects.spawnCallout(result.x, result.y - 22, label, '#ff8b38', 1.16);
        const isPlayerOrLock = Boolean(target.isPlayer || this.world.lockedTarget === target);
        if (this.camera && typeof this.camera.addShake === 'function') {
          const isBig =
            target.def.shipClass === 'Cruiser' ||
            target.def.shipClass === 'Destroyer' ||
            target.def.shipClass === 'Frigate';
          this.camera.addShake(isPlayerOrLock ? (isBig ? 0.38 : 0.24) : isBig ? 0.16 : 0.09);
        }
        if (isPlayerOrLock) {
          this._triggerHitstop(0.032);
        }
      }
      if (result.mountDisabled && result.mountDisabled.mount) {
        const mp = target.getMountWorldPos(result.mountDisabled);
        this.effects.spawnHitBurst(mp.x, mp.y, Math.random() * HB.Math.TWO_PI, '#7dd3fc', 12, 26);
        this.effects.spawnCallout(
          mp.x,
          mp.y - 16,
          `${result.mountDisabled.mount.label} OFFLINE`,
          '#7dd3fc',
          0.98
        );
      }
      if (result.engineDamaged) {
        this.effects.spawnCallout(
          target.body.x,
          target.body.y + target.body.radius + 10,
          'ENGINES DAMAGED',
          '#fb923c',
          0.98
        );
      }
    }

    /** Minimum single-hit damage required to shake the player's camera (prevents constant shake on Cruisers!) */
    _getBigHitShakeThreshold(ship) {
      const mh = (ship && ship.maxHull) || 400;
      if (mh > 2400) return 95; // Cruiser: ignores MMB/fighter/small hits, shakes on capital broadsides (Photon/Heavy Rail/Lance/Torp)
      if (mh > 1600) return 80; // Destroyer
      if (mh > 700) return 65;  // Frigate
      if (mh > 450) return 45;  // Corvette
      return 30;                // Fighter / Bomber
    }

    /** True if the target has an active shield wall facing world point (x, y) */
    _isTargetShieldUpAt(target, x, y) {
      if (!target || !target.def || target.def.hasShield === false || !(target.def.shieldRadius > 0)) return false;
      if (target.hasQuadShields && target.shields) {
        if (target.cloaked || (target.cloakShieldLockTimer || 0) > 0) return false;
        const q = typeof target.classifyArmorArc === 'function' ? target.classifyArmorArc(x, y) : 'front';
        return (target.shields[q] || 0) > 0 && (target.shields.downTimers[q] || 0) <= 0;
      }
      return Boolean(target.shieldActive && target.energy > 0 && target.classifyHitArc(x, y) === 'FRONT');
    }

    _resolveProjectileHit(projectile, target) {
      const w = projectile.weapon;
      const spd = Math.max(1, Math.hypot(projectile.vx, projectile.vy));
      const dirX = projectile.vx / spd;
      const dirY = projectile.vy / spd;

      // Compute true ray-segment entry point on shield wall (if struck shield facing is UP) or hull surface
      let hitX = projectile.x;
      let hitY = projectile.y;
      const segX = projectile.x - projectile.prevX;
      const segY = projectile.y - projectile.prevY;
      const segLenSq = segX * segX + segY * segY;
      const probeX = segLenSq > 1e-4 ? projectile.prevX : projectile.x;
      const probeY = segLenSq > 1e-4 ? projectile.prevY : projectile.y;
      const shieldUp = this._isTargetShieldUpAt(target, probeX, probeY);
      const surfaceR = shieldUp ? target.def.shieldRadius : target.body.radius;

      if (segLenSq > 1e-4) {
        const fx = projectile.prevX - target.body.x;
        const fy = projectile.prevY - target.body.y;
        const hitR = surfaceR + (projectile.radius || 0);
        const b = 2 * (fx * segX + fy * segY);
        const c = fx * fx + fy * fy - hitR * hitR;
        const disc = b * b - 4 * segLenSq * c;
        if (disc >= 0) {
          const tEntry = (-b - Math.sqrt(disc)) / (2 * segLenSq);
          if (tEntry >= 0 && tEntry <= 1) {
            hitX = projectile.prevX + segX * tEntry;
            hitY = projectile.prevY + segY * tEntry;
          } else if (c > 0) {
            const tProj = HB.Math.clamp(-(fx * segX + fy * segY) / segLenSq, 0, 1);
            hitX = projectile.prevX + segX * tProj;
            hitY = projectile.prevY + segY * tProj;
          }
        }
      }
      // Snap impact cleanly onto outer shield wall or hull perimeter so explosions never hide inside the ship center
      const curDist = HB.Math.dist(hitX, hitY, target.body.x, target.body.y);
      if (shieldUp) {
        const ang = curDist > 1 ? Math.atan2(hitY - target.body.y, hitX - target.body.x) : Math.atan2(-dirY, -dirX);
        hitX = target.body.x + Math.cos(ang) * target.def.shieldRadius;
        hitY = target.body.y + Math.sin(ang) * target.def.shieldRadius;
      } else if (curDist < target.body.radius * 0.55) {
        hitX = target.body.x - dirX * target.body.radius * 0.88;
        hitY = target.body.y - dirY * target.body.radius * 0.88;
      }

      const plasmaMult =
        w.isPlasmaTorpedo && typeof projectile.getPlasmaEnergyMult === 'function'
          ? projectile.getPlasmaEnergyMult()
          : 1.0;
      const dmgOut = w.damage * (projectile.pierceMult || 1.0) * plasmaMult;
      if (w.isPlasmaTorpedo && this.effects) {
        this.effects.spawnRing(hitX, hitY, 18, Math.round(95 + 145 * plasmaMult), '#34f5c5', 0.42, 4.2);
        this.effects.spawnCallout(
          hitX,
          hitY - 26,
          `PLASMA ${Math.round(plasmaMult * 100)}%`,
          '#34f5c5',
          1.12
        );
      }
      this._resolveDirectHit(projectile.owner, w, target, hitX, hitY, dirX, dirY, dmgOut, 0);
    }

    /** Unified discrete hit resolver for Projectiles, Flak, Repulsor Wave, and Arc Lightning */
    _resolveDirectHit(attacker, w, target, hitX, hitY, dirX, dirY, baseDamage, angularImpulse) {
      let scaledDamage = baseDamage;
      if (attacker && attacker.usesSecondaryCapacitor && w) {
        if (w.isSecondaryBank && attacker.def && attacker.def.secondaryPowerMult) {
          scaledDamage *= attacker.def.secondaryPowerMult;
        } else if (
          typeof attacker.isPrimaryWeaponDef === 'function' &&
          attacker.isPrimaryWeaponDef(w) &&
          attacker.def &&
          attacker.def.primaryDamageMult
        ) {
          scaledDamage *= attacker.def.primaryDamageMult;
        }
      }
      const result = target.applyHit({
        x: hitX,
        y: hitY,
        damage: scaledDamage,
        weapon: w,
        impulseX: dirX * (w.impactImpulse || 0),
        impulseY: dirY * (w.impactImpulse || 0),
        angularImpulse: angularImpulse || 0
      });

      if (!result) return null;
      if (this.telemetry) this.telemetry.recordHit(attacker, target, w, result);
      this._notifyUnionProvocation(attacker, target);
      if (result.hellboreEnveloping && this.effects) {
        const qLabel = (result.hellboreQuad || 'WEAKEST').toUpperCase();
        const cageR = (target.def && target.def.shieldRadius ? target.def.shieldRadius : target.body.radius) + 34;
        this.effects.spawnRing(target.body.x, target.body.y, target.body.radius * 0.45, cageR, '#ff5266', 0.46, 4.4);
        this.effects.spawnCallout(
          target.body.x,
          target.body.y - (target.body.radius || 60) - 24,
          `ENVELOPING! [${qLabel}]`,
          '#ff6b6b',
          1.18
        );
      }
      // Shield-Blocked Ion Law: active enemy shield BLOCKS Ion disruption completely!
      if (!result.blocked && w && w.disruptDuration > 0 && target.alive && typeof target.applyDisruption === 'function') {
        target.applyDisruption(w.disruptDuration, this.effects);
      }
      // Thermal Quadrant Burn DoT (Thermite Torpedo & Plasma Jet)
      if (w && w.quadBurnDamage > 0 && w.quadBurnDuration > 0 && target.alive && typeof target.applyQuadBurn === 'function') {
        const burnQuad =
          result.shieldArc ||
          result.armorArc ||
          (typeof target.classifyArmorArc === 'function' ? target.classifyArmorArc(hitX, hitY) : 'front');
        target.applyQuadBurn(
          burnQuad,
          w.quadBurnDamage,
          w.quadBurnDuration,
          w.quadBurnColor || w.color,
          this.effects
        );
      }

      const sparkNormal = Math.atan2(-dirY, -dirX);

      if (attacker && attacker.isPlayer) {
        this.matchStats.playerDamageDealt += result.effectiveDamage || result.hullDamage;
        if (result.shieldEnergyDrained > 0) {
          this.matchStats.playerShieldDamageDealt += result.shieldEnergyDrained;
        }
      }
      if (target.isPlayer && result.damageBlocked > 0) {
        this.matchStats.playerDamageBlocked += result.damageBlocked;
      }

      if (result.blocked) {
        const isPlasmaHit = Boolean(w && w.weaponFamily === 'plasma');
        const shdFxScale = HB.Math.clamp((target.def && target.def.radius ? target.def.radius : 40) / 145, 1.0, 2.3);
        const ringR =
          (w.isShieldDisruptor ? 44 : w.splashRadius > 0 ? 36 : isPlasmaHit ? 30 : w.category === 'ballistic' ? 18 : 26) *
          shdFxScale;
        this.effects.spawnShieldDeflect(
          result.x,
          result.y,
          sparkNormal,
          result.resisted,
          isPlasmaHit ? '#2be4c8' : target.colors.shield,
          ringR
        );
        if (w && w.isShieldDisruptor) {
          this.effects.spawnRing(result.x, result.y, 8 * shdFxScale, 52 * shdFxScale, '#22d3ee', 0.28, 3.4);
          this.effects.spawnCallout(result.x, result.y, 'SHIELD DISRUPTED', '#22d3ee', 0.98);
        } else if (isPlasmaHit && !result.resisted) {
          this.effects.spawnRing(result.x, result.y, 5 * shdFxScale, ringR + 10, '#2be4c8', 0.24, 2.8);
          if (!result.hellboreEnveloping) {
            this.effects.spawnCallout(result.x, result.y, 'SHIELD', '#2be4c8', 0.92);
          }
        } else if (result.ionBlocked) {
          this.effects.spawnCallout(result.x, result.y, 'ION BLOCKED', '#94a3b8', 0.84);
        } else if (result.resisted) {
          this.effects.spawnCallout(result.x, result.y, 'RESISTED', '#d0b892', 0.84);
        } else if (!result.hellboreEnveloping) {
          this.effects.spawnCallout(result.x, result.y, 'SHIELD', '#5ce1ff', 0.92);
        }
        const shieldPct =
          target.hasQuadShields && result.shieldArc
            ? target.getQuadShieldRatio(result.shieldArc)
            : target.energy / Math.max(1, target.maxEnergy);
        this.audio.playShieldBlock(
          target.def.scale,
          result.x,
          result.y,
          this.camera,
          result.resisted,
          shieldPct
        );
        if (target.isPlayer && !result.resisted) {
          const hitDmg = result.shieldEnergyDrained || result.damageBlocked || scaledDamage || 0;
          const bigThresh = this._getBigHitShakeThreshold(target);
          if (hitDmg >= bigThresh) {
            const overRatio = HB.Math.clamp((hitDmg - bigThresh) / Math.max(80, bigThresh), 0, 1);
            this.camera.addShake(HB.Math.clamp(0.20 + overRatio * 0.36, 0.20, 0.56));
            if (this.camera.addImpulse) {
              this.camera.addImpulse(dirX, dirY, 6 + overRatio * 10);
            }
          }
        }
      } else if (result.shieldBreak) {
        const shdFxScale = HB.Math.clamp((target.def && target.def.radius ? target.def.radius : 40) / 145, 1.0, 2.3);
        this.effects.spawnHitBurst(result.x, result.y, sparkNormal, '#ef5350', 22, 62 * shdFxScale);
        if (w && w.isShieldDisruptor) {
          this.effects.spawnRing(result.x, result.y, 12, 74 * shdFxScale, '#38bdf8', 0.34, 3.8);
        }
        if (typeof this.effects.spawnShieldShatter === 'function') {
          const shatterHalfAngle =
            target.hasQuadShields
              ? 42 * HB.Math.DEG_TO_RAD
              : typeof target.getActiveShieldHalfAngle === 'function'
                ? target.getActiveShieldHalfAngle() || target.def.frontArcHalfAngle
                : target.def.frontArcHalfAngle;
          const arcOffset =
            result.shieldBreakArc === 'left'
              ? -Math.PI * 0.5
              : result.shieldBreakArc === 'right'
                ? Math.PI * 0.5
                : result.shieldBreakArc === 'rear'
                  ? Math.PI
                  : 0;
          this.effects.spawnShieldShatter(
            target.body.x,
            target.body.y,
            target.body.angle + arcOffset,
            target.def.shieldRadius,
            shatterHalfAngle,
            target.colors.shield,
            Boolean(target.dualShieldArcs)
          );
        }
        const quadLabel = result.shieldBreakArc
          ? result.shieldBreakArc === 'front'
            ? 'FORE '
            : result.shieldBreakArc === 'rear'
              ? 'AFT '
              : result.shieldBreakArc === 'left'
                ? 'PORT '
                : 'STBD '
          : '';
        const breakText =
          w && w.shieldBreakExtendSec > 0
            ? `${quadLabel}SHIELDS DOWN! (${(result.shieldDownDuration || 6.5).toFixed(1)}s)`
            : `${quadLabel}SHIELDS DOWN!`;
        this.effects.spawnCallout(result.x, result.y, breakText, '#ff6b6b', 1.15);
        this.audio.playShieldBreak(target.def.scale, result.x, result.y, this.camera);
        if (target.isPlayer) {
          this.camera.addShake(0.54);
          if (this.camera.addImpulse) {
            this.camera.addImpulse(dirX, dirY, 14);
          }
          this._triggerHitstop(0.044);
        }
      } else if (result.glanced) {
        // Tier 1: GLANCE / RICOCHET (pen < 35% against thick intact armor — sideways metallic sparks, no screen punch!)
        if (typeof this.effects.spawnArmorGlance === 'function') {
          this.effects.spawnArmorGlance(result.x, result.y, sparkNormal);
        } else {
          this.effects.spawnHitBurst(result.x, result.y, sparkNormal, '#cbd5e1', 5, 10);
        }
        this.audio.playShieldBlock(target.def.scale * 0.75, result.x, result.y, this.camera, true);
        if ((target.glanceCalloutTimer || 0) <= 0) {
          this.effects.spawnCallout(result.x, result.y, 'GLANCE', '#94a3b8', 0.78);
          target.glanceCalloutTimer = 0.45;
        }
      } else {
        if (w && w.isIon && this.effects && typeof this.effects.spawnLightningBolt === 'function') {
          const arcAng = Math.random() * HB.Math.TWO_PI;
          const arcSpan = Math.min(target.body.radius * 0.85, 58);
          this.effects.spawnLightningBolt(
            result.x,
            result.y,
            target.body.x + Math.cos(arcAng) * arcSpan,
            target.body.y + Math.sin(arcAng) * arcSpan,
            '#a855f7',
            '#f3e8ff',
            0.22,
            2.2,
            true
          );
        }
        const isArmorCrack = result.armorAbsorbed > 0 && !result.armorStripped && result.hullDamage <= 0.5;
        const isAntiHull = w.damageType !== 'energy';
        const isHeavy =
          w.category === 'ordnance' ||
          w.category === 'kinetic' ||
          w.category === 'flak' ||
          w.category === 'torpedo' ||
          w.category === 'mlrs' ||
          w.category === 'lance' ||
          w.mountSize === 'large' ||
          w.id === 'railgun' ||
          w.id === 'mass_driver' ||
          w.id === 'twin_cannon' ||
          w.id === 'airburst_howitzer' ||
          w.id === 'rocket_salvo' ||
          w.id === 'breacher_pod';
        const isUltraHeavy =
          w.id === 'railgun' ||
          w.id === 'mass_driver' ||
          w.id === 'twin_cannon' ||
          w.id === 'particle_lance' ||
          w.id === 'heavy_lance' ||
          w.id === 'siege_torpedo' ||
          w.id === 'photon_torpedo' ||
          w.id === 'plasma_torpedo' ||
          w.id === 'hellbore' ||
          w.id === 'spinal_siege' ||
          w.id === 'plasma_mortar';
        const isShieldDownKnockout = Boolean(result.shieldDownHit && (isUltraHeavy || isHeavy));
        const isRapid = w.category === 'ballistic' || w.category === 'rotary';
        const hitColor = w.isIon ? '#62e8ff' : w.isBreacher ? '#fb923c' : isAntiHull ? '#ff7b4a' : w.color;
        const shipFxScale = HB.Math.clamp((target.def && target.def.radius ? target.def.radius : 40) / 150, 1.0, 3.6);
        const burstCount = Math.round((isShieldDownKnockout ? 24 : isUltraHeavy ? 20 : isHeavy ? 16 : isRapid ? 8 : 12) * Math.min(1.5, shipFxScale));
        const ringR =
          (isShieldDownKnockout
            ? 68
            : w.id === 'mass_driver' || w.id === 'heavy_lance' || w.id === 'photon_torpedo' || w.id === 'hellbore'
              ? 64
              : w.id === 'railgun' || w.id === 'particle_lance'
                ? 48
                : w.splashRadius > 0
                  ? Math.min(w.splashRadius, 64)
                  : isRapid
                    ? 18
                    : 30) * shipFxScale;

        // Place bare-hull explosions directly onto the ship's elongated armor plating (not floating in empty space at the circular bounding rim!)
        let fxX = result.x;
        let fxY = result.y;
        if (target.hasQuadShields && target.body && target.body.radius > 80) {
          const rdx = result.x - target.body.x;
          const rdy = result.y - target.body.y;
          const cosA = Math.cos(-target.body.angle);
          const sinA = Math.sin(-target.body.angle);
          let lx = rdx * cosA - rdy * sinA; // forward/aft local axis
          let ly = rdx * sinA + rdy * cosA; // port/stbd beam axis
          const maxL = target.body.radius * 0.86;
          const maxW = target.body.radius * 0.34;
          const normSq = (lx * lx) / (maxL * maxL) + (ly * ly) / (maxW * maxW);
          if (normSq > 1.0) {
            const inv = 1 / Math.sqrt(normSq);
            lx *= inv;
            ly *= inv;
            const cW = Math.cos(target.body.angle);
            const sW = Math.sin(target.body.angle);
            fxX = target.body.x + lx * cW - ly * sW;
            fxY = target.body.y + lx * sW + ly * cW;
          }
        }

        if (isArmorCrack && typeof this.effects.spawnArmorCrack === 'function') {
          this.effects.spawnArmorCrack(fxX, fxY, sparkNormal, isHeavy || isUltraHeavy);
          this.effects.spawnHitBurst(fxX, fxY, sparkNormal, hitColor, Math.max(10, Math.round(burstCount * 0.72)), ringR * 0.9);
        } else {
          this.effects.spawnHitBurst(fxX, fxY, sparkNormal, hitColor, burstCount, ringR);
        }
        if (w && w.isBreacher && result.armorAbsorbed > 0) {
          this.effects.spawnRing(fxX, fxY, 6, 40 * shipFxScale, '#fb923c', 0.24, 3.2);
        }
        if (isShieldDownKnockout) {
          // Bright crisp gold-white knockout impact flash when an LMB hit connects on a SHIELDS DOWN facing!
          this.effects.spawnRing(fxX, fxY, 10, ringR * 1.25, '#fde68a', 0.28, 4.6);
        }
        this.audio.playHullHit(
          result.arc,
          w,
          target.def.scale,
          result.x,
          result.y,
          this.camera,
          Boolean(target.isPlayer || (attacker && attacker.isPlayer))
        );

        const shownDmg = Math.max(1, Math.round(result.effectiveDamage || result.hullDamage || result.armorAbsorbed));
        const dmgText =
          w && w.isBreacher && result.armorAbsorbed > 0
            ? `-${shownDmg} BREACH`
            : isArmorCrack
              ? `-${shownDmg} ARMOR`
              : `-${shownDmg}`;
        const dmgColor = w.isIon
          ? '#62e8ff'
          : isShieldDownKnockout
            ? '#fde047'
            : isArmorCrack
              ? '#fbbf24'
              : isAntiHull
                ? '#ff7b54'
                : '#b8d4e8';
        const dmgScale = isShieldDownKnockout ? 1.14 : isHeavy ? 1.04 : isAntiHull ? 0.96 : 0.86;
        this.effects.spawnCallout(result.x, result.y, dmgText, dmgColor, dmgScale);

        // Big-hit threshold: only shake camera when the player takes a genuinely heavy hit!
        const bigThresh = this._getBigHitShakeThreshold(target);
        if (target.isPlayer && shownDmg >= bigThresh) {
          const overRatio = HB.Math.clamp((shownDmg - bigThresh) / Math.max(80, bigThresh), 0, 1);
          const shakeAmt = HB.Math.clamp(0.24 + overRatio * 0.44 + (isShieldDownKnockout ? 0.14 : 0), 0.22, 0.72);
          this.camera.addShake(shakeAmt);
          if (this.camera.addImpulse) {
            this.camera.addImpulse(dirX, dirY, 8 + overRatio * 12);
          }
          if (isUltraHeavy || isShieldDownKnockout || result.armorStripped) {
            this._triggerHitstop(result.armorStripped ? 0.044 : 0.036);
          }
        }
      }

      this._handleDirectionalDamageEvents(target, result);

      if (result.killed) {
        this._onShipDestroyed(target, attacker);
      }

      return result;
    }

    _handleResize() {
      this.renderer.resize();
      this.camera.setViewport(this.renderer.width, this.renderer.height);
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

          if (e.code === 'Digit1' && !e.repeat) {
            this.setFleetOrder('escort');
            return;
          }

          if (e.code === 'Digit2' && !e.repeat) {
            this.setFleetOrder('attack');
            return;
          }

          if (e.code === 'Digit0') {
            this.camera.resetZoom();
            return;
          }
        }

        if (this.state !== 'PLAYING') return;

        this.keys.add(e.code);

        if (e.code === 'KeyT' && !e.repeat) {
          this.toggleAutoTurrets();
          return;
        }
      });

      window.addEventListener('keyup', (e) => {
        this.keys.delete(e.code);
      });

      window.addEventListener('blur', () => {
        this.keys.clear();
        this.mouseLeftDown = false;
        this.mouseRightDown = false;
        this.mouseMiddleDown = false;
      });

      this.canvas.addEventListener(
        'wheel',
        (e) => {
          e.preventDefault();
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

        if (this.state !== 'PLAYING') return;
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
    }
  }

  HB.MATCHUP_MODES = MATCHUP_MODES;
  HB.Game = Game;
})(window);
