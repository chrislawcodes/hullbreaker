(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  const STORAGE_KEY = 'bitter_orbit_playtest_sessions_v1';
  const GITHUB_REPO = 'chrislawcodes/hullbreaker';

  function nowIsoStamp() {
    return new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  class PlaytestRunner {
    constructor(game) {
      this.game = game;
      this.playlist = (HB.Data && HB.Data.PLAYTEST_PLAYLIST) || {
        playlistId: 'default',
        title: 'Playtest Suite',
        subtitle: '',
        verdicts: [],
        quickTags: [],
        scenarios: []
      };

      this.active = false;
      this.autoMode = false;
      this.autoPilot = false;
      this.simSpeedMult = 1;
      this.currentIndex = -1;
      this.currentScenario = null;
      this.playerAI = null;

      this.sessionId = null;
      this.startedAt = null;
      this.results = [];
      this.runtimeErrors = [];
      this.currentRun = null;

      this._elHud = null;
      this._elModal = null;
      this._modalOpen = false;
      this._savedPrePlaytestState = null;

      this._installErrorListeners();
      this._publishStatus();
    }

    _installErrorListeners() {
      if (typeof global.addEventListener !== 'function') return;
      global.addEventListener('error', (ev) => {
        if (!this.active) return;
        const msg = (ev && (ev.message || (ev.error && ev.error.message))) || 'Script error';
        this.runtimeErrors.push({
          scenarioId: this.currentScenario ? this.currentScenario.id : null,
          t: this.currentRun ? Number(this.currentRun.elapsedSec.toFixed(2)) : 0,
          message: String(msg)
        });
        if (this.currentRun) {
          this.currentRun.errors.push(String(msg));
        }
      });
      global.addEventListener('unhandledrejection', (ev) => {
        if (!this.active) return;
        const reason = ev && ev.reason ? String(ev.reason.message || ev.reason) : 'Unhandled rejection';
        this.runtimeErrors.push({
          scenarioId: this.currentScenario ? this.currentScenario.id : null,
          t: this.currentRun ? Number(this.currentRun.elapsedSec.toFixed(2)) : 0,
          message: reason
        });
        if (this.currentRun) {
          this.currentRun.errors.push(reason);
        }
      });
    }

    getSimSpeedMult() {
      if (!this.active || this._modalOpen) return 1;
      return this.autoMode ? this.simSpeedMult : 1;
    }

    /** Check URL query params (?playtest=1 or ?playtest=auto) right after Game initializes */
    checkAutoStartFromUrl() {
      if (typeof global.location === 'undefined' || !global.location.search) return;
      const params = new URLSearchParams(global.location.search);
      const mode = params.get('playtest');
      if (mode === 'auto') {
        const speed = Number(params.get('speed') || 5);
        this.startAutoSuite({ simSpeedMult: isFinite(speed) && speed >= 1 ? Math.min(10, speed) : 5 });
      } else if (mode === '1' || mode === 'true') {
        this.openLauncherModal();
      }
    }

    _ensureDom() {
      if (typeof document === 'undefined' || !document.body) return false;
      if (!this._elHud) {
        const hud = document.createElement('aside');
        hud.id = 'playtest-hud';
        hud.className = 'pt-hud hidden';
        hud.setAttribute('aria-label', 'Playtest Suite HUD');
        document.body.appendChild(hud);
        this._elHud = hud;
      }
      if (!this._elModal) {
        const modal = document.createElement('section');
        modal.id = 'playtest-modal';
        modal.className = 'pt-modal-backdrop hidden';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        document.body.appendChild(modal);
        this._elModal = modal;
      }
      return true;
    }

    /** Open the rotating Playtest Suite launcher overlay */
    openLauncherModal() {
      if (!this._ensureDom()) return;
      const pl = this.playlist;
      const scenarios = pl.scenarios || [];
      const versionTag = (HB.VERSION && HB.VERSION.tag) || pl.updatedFor || 'dev';

      const rowsHtml = scenarios
        .map(
          (sc, idx) => `
          <div class="pt-launch-row">
            <div class="pt-launch-num">${idx + 1}</div>
            <div class="pt-launch-info">
              <div class="pt-launch-title-row">
                <strong>${escapeHtml(sc.title)}</strong>
                <span class="pt-tag-pill">${escapeHtml(sc.tag || '')}</span>
              </div>
              <div class="pt-launch-note">${escapeHtml(sc.focusNote || '')}</div>
            </div>
            <button type="button" class="btn-secondary pt-btn-xs" data-pt-jump="${idx}">TRY</button>
          </div>`
        )
        .join('');

      this._modalOpen = true;
      this._elModal.innerHTML = `
        <div class="pt-modal-card pt-launch-card">
          <div class="pt-modal-head">
            <div>
              <div class="pt-eyebrow">ROTATING PLAYTEST SUITE · ${escapeHtml(versionTag)}</div>
              <h2 class="pt-modal-title">${escapeHtml(pl.title)}</h2>
              <p class="pt-modal-sub">${escapeHtml(pl.subtitle)}</p>
            </div>
            <button type="button" class="btn-secondary pt-btn-xs" data-pt-action="close-launcher">✕</button>
          </div>
          <div class="pt-launch-list">${rowsHtml}</div>
          <div class="pt-modal-actions">
            <button type="button" class="btn-primary pt-btn-main" data-pt-action="start-human">
              ▶ START ALL ${scenarios.length} SCENARIOS
            </button>
            <button type="button" class="btn-secondary pt-btn-sub" data-pt-action="start-watch">
              🤖 WATCH ON AUTO-PILOT
            </button>
            <button type="button" class="btn-secondary pt-btn-sub" data-pt-action="close-launcher">
              CANCEL
            </button>
          </div>
        </div>
      `;
      this._elModal.classList.remove('hidden');

      this._elModal.onclick = (ev) => {
        const btn = ev.target && ev.target.closest ? ev.target.closest('button') : null;
        if (!btn) return;
        const jumpIdx = btn.getAttribute('data-pt-jump');
        if (jumpIdx !== null) {
          this.startSuite({ autoMode: false, autoPilot: false, startIndex: Number(jumpIdx) });
          return;
        }
        const act = btn.getAttribute('data-pt-action');
        if (act === 'start-human') {
          this.startSuite({ autoMode: false, autoPilot: false, startIndex: 0 });
        } else if (act === 'start-watch') {
          this.startSuite({ autoMode: false, autoPilot: true, startIndex: 0 });
        } else if (act === 'close-launcher') {
          this._closeModal();
        }
      };
    }

    startAutoSuite(opts) {
      const options = opts || {};
      this.startSuite({
        autoMode: true,
        autoPilot: true,
        simSpeedMult: options.simSpeedMult || 5,
        startIndex: options.startIndex || 0
      });
    }

    startSuite(opts) {
      const options = opts || {};
      const scenarios = (this.playlist && this.playlist.scenarios) || [];
      if (scenarios.length === 0) return;

      this._savePrePlaytestState();
      this.active = true;
      this.autoMode = Boolean(options.autoMode);
      this.autoPilot = Boolean(options.autoPilot || options.autoMode);
      this.simSpeedMult = options.simSpeedMult || (this.autoMode ? 5 : 1);
      this.sessionId = `pt_${nowIsoStamp()}`;
      this.startedAt = new Date().toISOString();
      this.results = [];
      this.runtimeErrors = [];
      this._closeModal();
      this._launchScenarioAt(options.startIndex || 0);
    }

    _savePrePlaytestState() {
      if (this._savedPrePlaytestState) return;
      const g = this.game;
      const cloneMounts = (m) => {
        const out = {};
        if (!m || typeof m !== 'object') return out;
        Object.keys(m).forEach((k) => {
          out[k] = Object.assign({}, m[k]);
        });
        return out;
      };
      this._savedPrePlaytestState = {
        gameMode: g.gameMode,
        arenaMode: g.arenaMode,
        playerFaction: g.playerFaction,
        enemyFaction: g.enemyFaction,
        playerShipClass: g.playerShipClass,
        selectedPrimary: g.selectedPrimary,
        selectedSecondary: g.selectedSecondary,
        bomberPreset: g.bomberPreset,
        bomberMounts: cloneMounts(g.bomberMounts),
        corvettePreset: g.corvettePreset,
        corvetteMounts: cloneMounts(g.corvetteMounts),
        frigatePreset: g.frigatePreset,
        frigateMounts: cloneMounts(g.frigateMounts),
        destroyerPreset: g.destroyerPreset,
        destroyerMounts: cloneMounts(g.destroyerMounts),
        cruiserPreset: g.cruiserPreset,
        cruiserMounts: cloneMounts(g.cruiserMounts),
        enemyPreset: g.enemyPreset,
        enemyCorvettePreset: g.enemyCorvettePreset,
        enemyFrigatePreset: g.enemyFrigatePreset,
        enemyDestroyerPreset: g.enemyDestroyerPreset,
        enemyCruiserPreset: g.enemyCruiserPreset,
        convoySide: g.convoySide,
        convoyArena: g.convoyArena,
        convoyDuration: g.convoyDuration,
        convoyHull: g.convoyHull,
        campaignActive: g.campaignActive,
        allyFleet: Object.assign({}, g.allyFleet || {}),
        enemyFleet: Object.assign({}, g.enemyFleet || {}),
        enemyAiDifficulty: g.enemyAiDifficulty
      };
    }

    _restorePrePlaytestState() {
      const s = this._savedPrePlaytestState;
      if (!s) return;
      const g = this.game;
      g.gameMode = s.gameMode;
      g.arenaMode = s.arenaMode;
      g.playerFaction = s.playerFaction;
      g.enemyFaction = s.enemyFaction;
      g.playerShipClass = s.playerShipClass;
      g.selectedPrimary = s.selectedPrimary;
      g.selectedSecondary = s.selectedSecondary;
      g.bomberPreset = s.bomberPreset;
      g.bomberMounts = s.bomberMounts;
      g.corvettePreset = s.corvettePreset;
      g.corvetteMounts = s.corvetteMounts;
      g.frigatePreset = s.frigatePreset;
      g.frigateMounts = s.frigateMounts;
      g.destroyerPreset = s.destroyerPreset;
      g.destroyerMounts = s.destroyerMounts;
      g.cruiserPreset = s.cruiserPreset;
      g.cruiserMounts = s.cruiserMounts;
      g.enemyPreset = s.enemyPreset;
      g.enemyCorvettePreset = s.enemyCorvettePreset;
      g.enemyFrigatePreset = s.enemyFrigatePreset;
      g.enemyDestroyerPreset = s.enemyDestroyerPreset;
      g.enemyCruiserPreset = s.enemyCruiserPreset;
      g.convoySide = s.convoySide;
      g.convoyArena = s.convoyArena;
      g.convoyDuration = s.convoyDuration;
      g.convoyHull = s.convoyHull;
      g.campaignActive = false;
      g.allyFleet = Object.assign({}, s.allyFleet);
      g.enemyFleet = Object.assign({}, s.enemyFleet);
      g.enemyAiDifficulty = s.enemyAiDifficulty;
      this._savedPrePlaytestState = null;
    }

    _launchScenarioAt(index) {
      const scenarios = (this.playlist && this.playlist.scenarios) || [];
      if (index < 0 || index >= scenarios.length) {
        this._finishSuite();
        return;
      }

      const sc = scenarios[index];
      this.currentIndex = index;
      this.currentScenario = sc;
      this.playerAI = null;
      this._modalOpen = false;
      if (this._elModal) this._elModal.classList.add('hidden');

      const milestonesHit = {};
      (sc.milestones || []).forEach((m) => {
        milestonesHit[m.id] = false;
      });
      this.currentRun = {
        scenarioId: sc.id,
        title: sc.title,
        tag: sc.tag || '',
        elapsedSec: 0,
        outcome: 'in_progress',
        milestones: milestonesHit,
        counts: {
          shotsFired: 0,
          hitsLanded: 0,
          shieldBreaks: 0,
          armorStrips: 0,
          mountsDisabled: 0,
          partsDetached: 0,
          partsShattered: 0,
          enemiesKilled: 0,
          nanEvents: 0
        },
        timings: {
          firstShotSec: null,
          firstHitSec: null,
          firstShieldBreakSec: null,
          firstArmorStripSec: null,
          firstMountOfflineSec: null,
          firstShearSec: null,
          firstKillSec: null
        },
        errors: [],
        screenshotReady: false
      };

      const g = this.game;
      const cfg = sc.launch || {};
      g.aptitudeTest = null;
      g.pendingBriefingMission = null;
      g.world.tacticalPaused = false;
      if (g.keys && typeof g.keys.clear === 'function') g.keys.clear();

      if (cfg.kind === 'campaign') {
        const m =
          HB.CampaignData && typeof HB.CampaignData.getMission === 'function'
            ? HB.CampaignData.getMission(cfg.missionId || 'm1_skimmer_defense')
            : null;
        if (m && typeof g.launchCampaignSortie === 'function') {
          g.launchCampaignSortie(m, true);
        } else {
          g.campaignActive = false;
          g.gameMode = 'skirmish';
          g.startNewMatch();
        }
      } else if (cfg.kind === 'convoy') {
        g.campaignActive = false;
        g.activeCampaignSortie = null;
        g.gameMode = 'convoy';
        g.convoySide = cfg.convoySide || 'escort';
        g.convoyArena = cfg.convoyArena || 'planet';
        g.arenaMode = cfg.convoyArena || 'planet';
        g.convoyDuration = cfg.convoyDuration || '3m';
        g.convoyHull = cfg.convoyHull || 'frigate_mk1';
        g.playerShipClass = g.convoyHull;
        g.playerFaction = cfg.playerFaction || 'treaty';
        g.enemyFaction = cfg.enemyFaction || 'concord';
        g.enemyAiDifficulty = cfg.enemySkill || 'veteran';
        g.startNewMatch();
      } else {
        g.campaignActive = false;
        g.activeCampaignSortie = null;
        g.gameMode = 'skirmish';
        g.arenaMode = cfg.arena || 'asteroids';
        g.playerFaction = cfg.playerFaction || 'treaty';
        g.enemyFaction = cfg.enemyFaction || 'concord';
        g.playerShipClass = cfg.playerHull || 'fighter_mk1';
        if (cfg.playerPrimary) g.selectedPrimary = cfg.playerPrimary;
        if (cfg.playerSecondary) g.selectedSecondary = cfg.playerSecondary;

        const applyPlayerPreset = (hullId, presetId, overrides) => {
          const D = HB.Data || {};
          let targetKey = null;
          let presetKey = null;
          let cloner = null;
          if (hullId === 'bomber_mk1') {
            presetKey = 'bomberPreset';
            targetKey = 'bomberMounts';
            cloner = D.cloneBomberPresetMounts;
          } else if (hullId === 'corvette_mk1') {
            presetKey = 'corvettePreset';
            targetKey = 'corvetteMounts';
            cloner = D.cloneCorvettePresetMounts;
          } else if (hullId === 'frigate_mk1') {
            presetKey = 'frigatePreset';
            targetKey = 'frigateMounts';
            cloner = D.cloneFrigatePresetMounts;
          } else if (hullId === 'destroyer_mk1') {
            presetKey = 'destroyerPreset';
            targetKey = 'destroyerMounts';
            cloner = D.cloneDestroyerPresetMounts;
          } else if (hullId === 'cruiser_mk1') {
            presetKey = 'cruiserPreset';
            targetKey = 'cruiserMounts';
            cloner = D.cloneCruiserPresetMounts;
          }
          if (!targetKey) return;
          if (presetId && typeof cloner === 'function') {
            g[presetKey] = presetId;
            g[targetKey] = cloner(presetId);
          }
          if (overrides && typeof overrides === 'object' && g[targetKey]) {
            Object.keys(overrides).forEach((mId) => {
              g[targetKey][mId] = Object.assign({}, g[targetKey][mId], overrides[mId]);
            });
          }
        };
        if (cfg.playerPreset || cfg.playerMountOverrides) {
          applyPlayerPreset(g.playerShipClass, cfg.playerPreset, cfg.playerMountOverrides);
        }

        g.enemyPreset = cfg.enemyPreset || 'random';
        g.enemyCorvettePreset = cfg.enemyCorvettePreset || 'random';
        g.enemyFrigatePreset = cfg.enemyFrigatePreset || 'random';
        g.enemyDestroyerPreset = cfg.enemyDestroyerPreset || 'random';
        g.enemyCruiserPreset = cfg.enemyCruiserPreset || 'random';

        g.allyFleet = Object.assign(
          { fighter_mk1: 0, bomber_mk1: 0, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
          cfg.allyFleet || {}
        );
        g.enemyFleet = Object.assign(
          { fighter_mk1: 0, bomber_mk1: 0, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
          cfg.enemyFleet || {}
        );
        g.enemyAiDifficulty = cfg.enemySkill || 'veteran';
        g.startNewMatch();
      }

      // Skip launch grace slightly faster in headless auto mode so fights engage promptly
      if (this.autoMode && g.world) {
        g.world.launchGraceTimer = 0.25;
      }
      if (g.world && g.world.player) {
        this._initPlayerAI(g.world.player);
      }

      this._renderHud();
      this._publishStatus();
    }

    _initPlayerAI(player) {
      if (!player) return;
      const aiOpts = { role: 'skirmish', skillLevel: 10, difficulty: 'veteran' };
      this.playerAI =
        typeof HB.createShipAI === 'function'
          ? HB.createShipAI(player, aiOpts)
          : HB.FighterAI
            ? new HB.FighterAI(player, aiOpts)
            : null;
    }

    /** Called by Game._fixedUpdate instead of manual keyboard/mouse when autoPilot is enabled */
    applyAutoPilot(dt, player, ships, projectiles, asteroids, convoy, planets, fleetCtx) {
      if (!player || !player.alive) return;
      if (!this.playerAI || this.playerAI.ship !== player) {
        this._initPlayerAI(player);
      }
      if (this.playerAI && typeof this.playerAI.update === 'function') {
        this.playerAI.update(dt, ships, projectiles, asteroids, convoy, planets, fleetCtx);
        // Keep aim cursor synced with AI aim target so player turrets & HUD lead pip track smoothly
        if (player.controls && isFinite(player.controls.aimX) && isFinite(player.controls.aimY)) {
          this.game.mouseWorldX = player.controls.aimX;
          this.game.mouseWorldY = player.controls.aimY;
        }
      }
    }

    /** Called every fixed sim step while Playtest is active */
    onTick(dt) {
      if (!this.active || !this.currentRun || this._modalOpen) return;
      const run = this.currentRun;
      run.elapsedSec += dt;

      const world = this.game.world;
      if (world && Array.isArray(world.ships)) {
        // Check for NaN physics invariants across all live ships
        for (let i = 0; i < world.ships.length; i++) {
          const s = world.ships[i];
          if (!s || !s.body) continue;
          if (!isFinite(s.body.x) || !isFinite(s.body.y) || !isFinite(s.body.vx) || !isFinite(s.body.vy) || !isFinite(s.hull)) {
            run.counts.nanEvents++;
            if (run.errors.length < 10) {
              run.errors.push(`NaN state detected on ${s.def ? s.def.id : 'ship'} at t=${run.elapsedSec.toFixed(1)}s`);
            }
          }
          if (
            s.isPlayer &&
            ((s.controls && (s.controls.firePrimary || s.controls.fireSecondary || s.controls.fireSecondaryBank)) ||
              (Array.isArray(s.weapons) && s.weapons.some((sl) => sl && (sl.cooldown > 0 || sl.charging || sl.beamActive))) ||
              (Array.isArray(s.burstQueue) && s.burstQueue.length > 0))
          ) {
            this._markMilestone('fired');
            run.counts.shotsFired++;
          }
        }
      }

      if (world && Array.isArray(world.projectiles) && world.projectiles.length > 0 && !run.milestones.fired) {
        for (let i = 0; i < world.projectiles.length; i++) {
          const pr = world.projectiles[i];
          if (pr && pr.owner && pr.owner.isPlayer) {
            this._markMilestone('fired');
            break;
          }
        }
      }

      // Mark screenshot-ready once real combat is underway (5s+ or first damage/break)
      if (!run.screenshotReady && (run.elapsedSec >= 6.0 || run.counts.shieldBreaks > 0 || run.counts.armorStrips > 0)) {
        run.screenshotReady = true;
      }

      // Refresh lightweight HUD checklist ~4x/sec in human mode
      if (!this.autoMode) {
        this._hudRefreshAcc = (this._hudRefreshAcc || 0) + dt;
        if (this._hudRefreshAcc >= 0.25) {
          this._hudRefreshAcc = 0;
          this._renderHud();
        }
      }

      // In automated headless mode, advance cleanly once timeout reached OR all required milestones hit after min engagement
      if (this.autoMode && this.currentScenario) {
        const timeout = this.currentScenario.autoTimeoutSec || 35;
        const allReq = this._areRequiredAutoMilestonesMet();
        const minObserve = 14.0;
        if (run.elapsedSec >= timeout || (allReq && run.elapsedSec >= minObserve && (run.counts.enemiesKilled > 0 || run.counts.partsDetached > 0 || run.counts.partsShattered > 0))) {
          this._completeAutoScenario(allReq ? 'auto_complete' : 'timeout');
          return;
        }
      }

      this._publishStatus();
    }

    /** Hook called from Game._handleDirectionalDamageEvents & combat hits */
    onCombatEvent(target, result) {
      if (!this.active || !this.currentRun || !result) return;
      const run = this.currentRun;
      const t = Number(run.elapsedSec.toFixed(1));
      const tm = run.timings;
      if ((result.hullDamage || 0) > 0 || (result.armorAbsorbed || 0) > 0 || (result.damageBlocked || 0) > 0) {
        if (target && target.team === 'enemy') {
          run.counts.hitsLanded++;
          if (tm && tm.firstHitSec === null) tm.firstHitSec = t;
          this._markMilestone('hit');
        }
      }
      if (result.shieldBreak) {
        run.counts.shieldBreaks++;
        if (tm && tm.firstShieldBreakSec === null) tm.firstShieldBreakSec = t;
        this._markMilestone('shield_break');
      }
      if (result.armorStripped) {
        run.counts.armorStrips++;
        if (tm && tm.firstArmorStripSec === null) tm.firstArmorStripSec = t;
        this._markMilestone('armor_strip');
      }
      if (result.mountDisabled) {
        run.counts.mountsDisabled++;
        if (tm && tm.firstMountOfflineSec === null) tm.firstMountOfflineSec = t;
        this._markMilestone('mount_offline');
      }
      if (result.partDetached) {
        run.counts.partsDetached++;
        if (tm && tm.firstShearSec === null) tm.firstShearSec = t;
        this._markMilestone('part_event');
      }
      if (result.partShattered) {
        run.counts.partsShattered++;
        if (tm && tm.firstShearSec === null) tm.firstShearSec = t;
        this._markMilestone('part_event');
      }
      if (result.killed && target && target.team === 'enemy') {
        run.counts.enemiesKilled++;
        if (tm && tm.firstKillSec === null) tm.firstKillSec = t;
        this._markMilestone('kill');
      }
      if (!this.autoMode) {
        this._renderHud();
      }
    }

    /** Hook called from Game._finishMatch */
    onMatchFinished(won, customOutcome) {
      if (!this.active || !this.currentRun) return;
      this.currentRun.outcome = won ? 'victory' : 'defeat';
      if (won) this._markMilestone('kill');
      if (this.autoMode) {
        this._completeAutoScenario(this.currentRun.outcome);
      } else {
        // Open structured questionnaire right after match finishes!
        this.openQuestionnaireModal(true);
      }
    }

    _markMilestone(id) {
      if (!this.currentRun || !this.currentRun.milestones) return;
      if (id in this.currentRun.milestones) {
        this.currentRun.milestones[id] = true;
      }
      if (id === 'fired' && this.currentRun.timings && this.currentRun.timings.firstShotSec === null) {
        this.currentRun.timings.firstShotSec = Number(this.currentRun.elapsedSec.toFixed(1));
      }
    }

    _getPlayerHullPct() {
      const p = this.game && this.game.world && this.game.world.player;
      if (!p || !p.maxHull) return null;
      return Math.round((Math.max(0, p.hull || 0) / Math.max(1, p.maxHull)) * 100);
    }

    _areRequiredAutoMilestonesMet() {
      if (!this.currentScenario || !this.currentRun) return true;
      const ms = this.currentScenario.milestones || [];
      for (let i = 0; i < ms.length; i++) {
        if (ms[i].requiredInAuto && !this.currentRun.milestones[ms[i].id]) {
          return false;
        }
      }
      return true;
    }

    _completeAutoScenario(outcome) {
      if (!this.currentRun || !this.currentScenario) return;
      this.currentRun.outcome = outcome;
      const passed =
        this.currentRun.errors.length === 0 &&
        this.currentRun.counts.nanEvents === 0 &&
        this._areRequiredAutoMilestonesMet();

      this.results.push({
        scenarioId: this.currentScenario.id,
        title: this.currentScenario.title,
        tag: this.currentScenario.tag || '',
        mode: 'auto',
        outcome,
        passed,
        elapsedSec: Number(this.currentRun.elapsedSec.toFixed(1)),
        playerHullEndPct: this._getPlayerHullPct(),
        milestones: Object.assign({}, this.currentRun.milestones),
        counts: Object.assign({}, this.currentRun.counts),
        timings: Object.assign({}, this.currentRun.timings),
        errors: this.currentRun.errors.slice(),
        feedback: null
      });
      this._publishStatus();
      this._launchScenarioAt(this.currentIndex + 1);
    }

    _renderHud() {
      if (this.autoMode || !this._ensureDom()) return;
      if (!this.active || !this.currentScenario || !this.currentRun) {
        this._elHud.classList.add('hidden');
        return;
      }
      const sc = this.currentScenario;
      const run = this.currentRun;
      const total = (this.playlist.scenarios || []).length;
      const msHtml = (sc.milestones || [])
        .map((m) => {
          const done = Boolean(run.milestones[m.id]);
          return `<div class="pt-ms-row ${done ? 'pt-ms-done' : ''}"><span>${done ? '✓' : '○'}</span><span>${escapeHtml(m.label)}</span></div>`;
        })
        .join('');

      this._elHud.innerHTML = `
        <div class="pt-hud-head">
          <span class="pt-hud-badge">PLAYTEST ${this.currentIndex + 1} / ${total}</span>
          <span class="pt-hud-tag">${escapeHtml(sc.tag || '')}</span>
        </div>
        <div class="pt-hud-title">${escapeHtml(sc.title)}</div>
        <div class="pt-hud-note">${escapeHtml(sc.focusNote || '')}</div>
        <div class="pt-hud-ms">${msHtml}</div>
        <div class="pt-hud-actions">
          <button type="button" class="pt-hud-btn pt-hud-btn-primary" data-pt-hud="rate">RATE &amp; NEXT →</button>
          <button type="button" class="pt-hud-btn ${this.autoPilot ? 'pt-hud-btn-on' : ''}" data-pt-hud="autopilot">${this.autoPilot ? 'AUTO: ON' : 'AUTO: OFF'}</button>
          <button type="button" class="pt-hud-btn" data-pt-hud="restart" title="Restart Scenario">↺</button>
          <button type="button" class="pt-hud-btn" data-pt-hud="exit" title="Exit Playtest">✕</button>
        </div>
      `;
      this._elHud.classList.remove('hidden');

      this._elHud.onclick = (ev) => {
        const btn = ev.target && ev.target.closest ? ev.target.closest('button') : null;
        if (!btn) return;
        const act = btn.getAttribute('data-pt-hud');
        if (act === 'rate') {
          this.openQuestionnaireModal(false);
        } else if (act === 'autopilot') {
          this.autoPilot = !this.autoPilot;
          this._renderHud();
        } else if (act === 'restart') {
          this._launchScenarioAt(this.currentIndex);
        } else if (act === 'exit') {
          if (this.results.length > 0) {
            this._finishSuite();
          } else {
            this.exitSuite();
          }
        }
      };
    }

    /** Pause combat & show the fast 1-click Post-Scenario Feedback Questionnaire */
    openQuestionnaireModal(fromMatchEnd) {
      if (!this._ensureDom() || !this.currentScenario || !this.currentRun) return;
      const g = this.game;
      if (!fromMatchEnd && g.state === 'PLAYING') {
        g.state = 'PAUSED';
        g.world.tacticalPaused = false;
        if (g.keys && typeof g.keys.clear === 'function') g.keys.clear();
        if (g.audio) g.audio.updateContinuous(g.world.player, false, g.world);
      }
      this._modalOpen = true;

      const sc = this.currentScenario;
      const pl = this.playlist;
      const total = (pl.scenarios || []).length;
      const isLast = this.currentIndex >= total - 1;

      const state = {
        verdict: null,
        answers: {},
        tags: new Set(),
        note: ''
      };

      const verdictHtml = (pl.verdicts || [])
        .map(
          (v) =>
            `<button type="button" class="pt-verdict-btn" data-pt-verdict="${escapeHtml(v.id)}" style="--pt-vcol:${escapeHtml(v.color)}">${escapeHtml(v.label)}</button>`
        )
        .join('');

      const qHtml = (sc.questions || [])
        .map((q) => {
          const opts = (q.options || [])
            .map(
              (opt) =>
                `<button type="button" class="pt-opt-btn" data-pt-q="${escapeHtml(q.id)}" data-pt-opt="${escapeHtml(opt)}">${escapeHtml(opt)}</button>`
            )
            .join('');
          return `
            <div class="pt-q-block">
              <div class="pt-q-prompt">${escapeHtml(q.prompt)}</div>
              <div class="pt-q-opts">${opts}</div>
            </div>`;
        })
        .join('');

      const tagsHtml = (pl.quickTags || [])
        .map((t) => `<button type="button" class="pt-chip-btn" data-pt-tag="${escapeHtml(t)}">${escapeHtml(t)}</button>`)
        .join('');

      this._elModal.innerHTML = `
        <div class="pt-modal-card pt-quiz-card">
          <div class="pt-modal-head">
            <div>
              <div class="pt-eyebrow">SCENARIO ${this.currentIndex + 1} / ${total} FEEDBACK</div>
              <h2 class="pt-modal-title">${escapeHtml(sc.title)}</h2>
            </div>
            <button type="button" class="btn-secondary pt-btn-xs" data-pt-qact="resume">${fromMatchEnd ? '↺ REPLAY' : '↩ RESUME'}</button>
          </div>

          <div class="pt-q-section">
            <div class="pt-q-label">HOW DID THIS FEEL OVERALL?</div>
            <div class="pt-verdict-row">${verdictHtml}</div>
          </div>

          ${qHtml}

          <div class="pt-q-section">
            <div class="pt-q-label">QUICK TAGS (OPTIONAL)</div>
            <div class="pt-chip-row">${tagsHtml}</div>
          </div>

          <div class="pt-q-section">
            <div class="pt-q-label">NOTE FOR NEXT ITERATION (OPTIONAL)</div>
            <textarea id="pt-feedback-note" class="pt-note-input" rows="2" placeholder="e.g., shattered prow looked great, plasma felt slightly slow..."></textarea>
          </div>

          <div class="pt-modal-actions">
            <button type="button" class="btn-primary pt-btn-main" data-pt-qact="submit">
              ${isLast ? '✓ FINISH &amp; VIEW REPORT' : 'SUBMIT &amp; NEXT SCENARIO →'}
            </button>
            <button type="button" class="btn-secondary pt-btn-sub" data-pt-qact="skip">SKIP</button>
            <button type="button" class="btn-secondary pt-btn-sub" data-pt-qact="finish-now">END &amp; REPORT</button>
          </div>
        </div>
      `;
      this._elModal.classList.remove('hidden');

      this._elModal.onclick = (ev) => {
        const btn = ev.target && ev.target.closest ? ev.target.closest('button') : null;
        if (!btn) return;

        const vId = btn.getAttribute('data-pt-verdict');
        if (vId) {
          state.verdict = vId;
          this._elModal.querySelectorAll('.pt-verdict-btn').forEach((b) => {
            b.classList.toggle('selected', b.getAttribute('data-pt-verdict') === vId);
          });
          return;
        }

        const qId = btn.getAttribute('data-pt-q');
        if (qId) {
          const opt = btn.getAttribute('data-pt-opt');
          state.answers[qId] = opt;
          this._elModal.querySelectorAll(`.pt-opt-btn[data-pt-q="${qId}"]`).forEach((b) => {
            b.classList.toggle('selected', b.getAttribute('data-pt-opt') === opt);
          });
          return;
        }

        const tag = btn.getAttribute('data-pt-tag');
        if (tag) {
          if (state.tags.has(tag)) state.tags.delete(tag);
          else state.tags.add(tag);
          btn.classList.toggle('selected', state.tags.has(tag));
          return;
        }

        const act = btn.getAttribute('data-pt-qact');
        if (act === 'resume') {
          if (fromMatchEnd) {
            this._launchScenarioAt(this.currentIndex);
          } else {
            this._closeModal();
            g.state = 'PLAYING';
            if (g.canvas && typeof g.canvas.focus === 'function') g.canvas.focus();
          }
          return;
        }
        if (act === 'skip') {
          this._recordHumanResult(null, true);
          this._launchScenarioAt(this.currentIndex + 1);
          return;
        }
        if (act === 'submit' || act === 'finish-now') {
          const noteEl = document.getElementById('pt-feedback-note');
          state.note = noteEl ? noteEl.value.trim() : '';
          this._recordHumanResult(
            {
              verdict: state.verdict || 'tweak',
              answers: state.answers,
              tags: Array.from(state.tags),
              note: state.note
            },
            false
          );
          if (act === 'finish-now' || isLast) {
            this._finishSuite();
          } else {
            this._launchScenarioAt(this.currentIndex + 1);
          }
        }
      };
    }

    _compareAgainstAiBaseline(scenarioId, entry) {
      const base = HB.Data && HB.Data.PLAYTEST_AI_BASELINE;
      const ai = base && base.scenarios && base.scenarios[scenarioId];
      if (!ai) return null;

      const fb = entry.feedback;
      const humanVerdict = fb && fb.verdict ? fb.verdict : null;
      const aiVerdict = ai.aiPredictedVerdict || (ai.passed ? 'great' : 'off');
      const rank = { great: 3, tweak: 2, off: 1, broken: 0 };
      let alignment = 'UNRATED';
      if (humanVerdict) {
        const diff = Math.abs((rank[humanVerdict] ?? 2) - (rank[aiVerdict] ?? 2));
        alignment = diff === 0 ? 'MATCH' : diff === 1 ? 'CLOSE' : 'SURPRISE_GAP';
      }

      const deltas = [];
      if (humanVerdict && alignment === 'SURPRISE_GAP') {
        deltas.push(`Verdict gap: AI predicted ${aiVerdict.toUpperCase()} vs Human rated ${humanVerdict.toUpperCase()}`);
      }
      if (entry.outcome && ai.outcome && entry.outcome !== ai.outcome && entry.outcome !== 'in_progress' && entry.outcome !== 'skipped') {
        deltas.push(`Outcome differs: Human=${entry.outcome} vs AI=${ai.outcome}`);
      }
      if (fb && fb.tags && fb.tags.length > 0) {
        const aiSheared = ((ai.counts && (ai.counts.partsDetached || 0) + (ai.counts.partsShattered || 0)) || 0) > 0;
        if (fb.tags.includes('Hard to Read') && aiSheared) {
          deltas.push('Human flagged "Hard to Read" even though AI metrics hit breakup milestones -> strengthen diegetic visual/audio cues');
        }
        if ((fb.tags.includes('Too Fast') || fb.tags.includes('Too Slow')) && ai.timings) {
          deltas.push(`Pacing perception "${fb.tags.find((t) => t === 'Too Fast' || t === 'Too Slow')}" vs AI timings (shd:${ai.timings.firstShieldBreakSec ?? '-'}s arm:${ai.timings.firstArmorStripSec ?? '-'}s shr:${ai.timings.firstShearSec ?? '-'}s)`);
        }
      }
      if (fb && fb.answers && ai.aiPredictedAnswers) {
        for (const [qid, aiAns] of Object.entries(ai.aiPredictedAnswers)) {
          const hAns = fb.answers[qid];
          if (hAns && hAns !== aiAns) {
            deltas.push(`Q[${qid}]: AI expected "${aiAns}" vs Human chose "${hAns}"`);
          }
        }
      }

      return {
        baselineGeneratedAt: base.generatedAt || null,
        baselineBuildTag: base.buildTag || null,
        aiVerdict,
        humanVerdict,
        alignment,
        aiElapsedSec: ai.elapsedSec,
        aiOutcome: ai.outcome,
        aiTimings: ai.timings || null,
        aiCounts: ai.counts || null,
        aiReasoning: ai.aiReasoning || '',
        deltas
      };
    }

    _recordHumanResult(feedback, skipped) {
      if (!this.currentRun || !this.currentScenario) return;
      const entry = {
        scenarioId: this.currentScenario.id,
        title: this.currentScenario.title,
        tag: this.currentScenario.tag || '',
        mode: this.autoPilot ? 'human_watched' : 'human',
        outcome: skipped ? 'skipped' : this.currentRun.outcome,
        passed: this.currentRun.errors.length === 0 && this.currentRun.counts.nanEvents === 0,
        elapsedSec: Number(this.currentRun.elapsedSec.toFixed(1)),
        playerHullEndPct: this._getPlayerHullPct(),
        milestones: Object.assign({}, this.currentRun.milestones),
        counts: Object.assign({}, this.currentRun.counts),
        timings: Object.assign({}, this.currentRun.timings),
        errors: this.currentRun.errors.slice(),
        feedback
      };
      entry.aiComparison = this._compareAgainstAiBaseline(entry.scenarioId, entry);
      this.results.push(entry);
    }

    buildReportObject() {
      const v = HB.VERSION || {};
      const passedCount = this.results.filter((r) => r.passed).length;
      const compared = this.results.filter((r) => r.aiComparison && r.aiComparison.alignment !== 'UNRATED');
      const matches = compared.filter((r) => r.aiComparison.alignment === 'MATCH').length;
      const close = compared.filter((r) => r.aiComparison.alignment === 'CLOSE').length;
      const gaps = compared.filter((r) => r.aiComparison.alignment === 'SURPRISE_GAP').length;
      const base = HB.Data && HB.Data.PLAYTEST_AI_BASELINE;
      return {
        schema: 'bitter_orbit_playtest_report_v1',
        sessionId: this.sessionId || `pt_${nowIsoStamp()}`,
        startedAt: this.startedAt || new Date().toISOString(),
        finishedAt: new Date().toISOString(),
        version: v.semver || '0.19.12',
        buildTag: v.tag || this.playlist.updatedFor || 'dev',
        playlistId: this.playlist.playlistId,
        playlistTitle: this.playlist.title,
        mode: this.autoMode ? 'automated' : 'human',
        aiBaselineRef: base ? { generatedAt: base.generatedAt, buildTag: base.buildTag, playlistId: base.playlistId } : null,
        summary: {
          completed: this.results.length,
          totalScenarios: (this.playlist.scenarios || []).length,
          technicalPassCount: passedCount,
          runtimeErrorCount: this.runtimeErrors.length,
          aiAlignment: compared.length > 0 ? { compared: compared.length, matches, close, surpriseGaps: gaps } : null
        },
        results: this.results,
        runtimeErrors: this.runtimeErrors
      };
    }

    buildMarkdownSummary(report) {
      const r = report || this.buildReportObject();
      const lines = [];
      lines.push(`# BITTER ORBIT Playtest Report — ${r.playlistTitle}`);
      lines.push(`- **Build**: \`${r.buildTag}\` (${r.version}) · **Playlist**: \`${r.playlistId}\` · **Mode**: \`${r.mode}\``);
      const align = r.summary && r.summary.aiAlignment;
      const alignStr = align
        ? ` · **AI Alignment**: ${align.matches} match / ${align.close} close / ${align.surpriseGaps} surprise gap(s)`
        : '';
      lines.push(`- **Completed**: ${r.summary.completed}/${r.summary.totalScenarios} · **Runtime Errors**: ${r.summary.runtimeErrorCount}${alignStr}`);
      lines.push('');
      lines.push('| # | Scenario | Human Verdict | AI Predicted | Align | Answers / Tags | Note | Stats |');
      lines.push('|---:|---|---|---|---|---|---|---|');
      r.results.forEach((item, idx) => {
        const fb = item.feedback;
        const verdict = fb ? fb.verdict.toUpperCase() : item.outcome.toUpperCase();
        const cmp = item.aiComparison;
        const aiVer = cmp ? cmp.aiVerdict.toUpperCase() : '—';
        const alignCell = cmp ? cmp.alignment : '—';
        const ans = fb && fb.answers
          ? Object.entries(fb.answers).map(([k, val]) => `${k}: ${val}`).join('; ')
          : '';
        const tags = fb && fb.tags && fb.tags.length ? `[${fb.tags.join(', ')}]` : '';
        const ansCell = [ans, tags].filter(Boolean).join(' ') || '—';
        const noteCell = (fb && fb.note ? fb.note : '—').replace(/\|/g, '/');
        const c = item.counts || {};
        const stats = `${item.elapsedSec}s · shd:${c.shieldBreaks || 0} arm:${c.armorStrips || 0} off:${c.mountsDisabled || 0} shr:${(c.partsDetached || 0) + (c.partsShattered || 0)} kill:${c.enemiesKilled || 0}`;
        lines.push(`| ${idx + 1} | **${item.title}** | **${verdict}** | ${aiVer} | ${alignCell} | ${ansCell.replace(/\|/g, '/')} | ${noteCell} | ${stats} |`);
      });

      const gapItems = r.results.filter((it) => it.aiComparison && it.aiComparison.deltas && it.aiComparison.deltas.length > 0);
      if (gapItems.length > 0) {
        lines.push('');
        lines.push('### Human vs. AI Learning Deltas');
        gapItems.forEach((it) => {
          it.aiComparison.deltas.forEach((d) => {
            lines.push(`- **${it.title}**: ${d}`);
          });
        });
      }
      if (r.runtimeErrors && r.runtimeErrors.length > 0) {
        lines.push('');
        lines.push('### Runtime Errors');
        r.runtimeErrors.forEach((e) => lines.push(`- \`${e.scenarioId || 'global'}\` @ ${e.t}s: ${e.message}`));
      }
      return lines.join('\n');
    }

    _persistReportLocal(report) {
      try {
        if (typeof global.localStorage === 'undefined') return;
        const raw = global.localStorage.getItem(STORAGE_KEY);
        const list = raw ? JSON.parse(raw) : [];
        const arr = Array.isArray(list) ? list : [];
        arr.push(report);
        global.localStorage.setItem(STORAGE_KEY, JSON.stringify(arr.slice(-30)));
      } catch (_) {
        // Ignore storage quota errors
      }
    }

    async saveReportToLinkedFolder(report) {
      const tel = this.game && this.game.telemetry;
      if (!tel || !tel.dirSupported) {
        return { ok: false, reason: 'unsupported' };
      }
      if (!tel.dirHandle || tel.dirPermission !== 'granted') {
        const linked = await tel.linkFolder();
        if (!linked || !linked.ok) return linked || { ok: false, reason: 'cancelled' };
      }
      try {
        const fname = `playtest_${report.playlistId}_${nowIsoStamp()}.json`;
        const fh = await tel.dirHandle.getFileHandle(fname, { create: true });
        const writable = await fh.createWritable();
        await writable.write(JSON.stringify(report, null, 2));
        await writable.close();
        return { ok: true, filename: fname, dirName: tel.dirName || 'logs' };
      } catch (err) {
        return { ok: false, reason: (err && err.message) || 'write_error' };
      }
    }

    _downloadReportJson(report) {
      if (typeof document === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') return;
      const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `playtest_${report.playlistId}_${nowIsoStamp()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    _openGitHubIssue(report) {
      const title = `[Playtest] ${report.playlistTitle} (${report.buildTag})`;
      const body = this.buildMarkdownSummary(report);
      const url = `https://github.com/${GITHUB_REPO}/issues/new?labels=playtest&title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
      if (typeof global.open === 'function') {
        global.open(url, '_blank', 'noopener');
      }
    }

    _finishSuite() {
      const report = this.buildReportObject();
      this._persistReportLocal(report);
      this.active = false;
      this.currentScenario = null;
      this.currentRun = null;
      if (this._elHud) this._elHud.classList.add('hidden');
      this._publishStatus(report);

      if (this.autoMode) {
        // Automated headless runner reads window.__HB_PLAYTEST_STATUS__ directly
        return;
      }

      // Auto-write to linked folder quietly if already linked
      const tel = this.game && this.game.telemetry;
      if (tel && tel.dirHandle && tel.dirPermission === 'granted') {
        this.saveReportToLinkedFolder(report).then((res) => {
          const st = document.getElementById('pt-save-status');
          if (st && res && res.ok) {
            st.textContent = `Auto-saved ${res.filename} to ${res.dirName}/`;
          }
        });
      }

      this._showSummaryModal(report);
    }

    _showSummaryModal(report) {
      if (!this._ensureDom()) return;
      this._modalOpen = true;
      const md = this.buildMarkdownSummary(report);

      const align = report.summary && report.summary.aiAlignment;
      const alignBanner = align
        ? `<div class="pt-align-banner">🤖 <strong>AI vs. Human Calibration:</strong> ${align.matches} Match · ${align.close} Close · ${align.surpriseGaps} Surprise Gap${align.surpriseGaps === 1 ? '' : 's'} (AI ran blind before you!)</div>`
        : '';

      const rowsHtml = report.results
        .map((r, i) => {
          const v = r.feedback ? r.feedback.verdict.toUpperCase() : r.outcome.toUpperCase();
          const note = r.feedback && r.feedback.note ? r.feedback.note : '';
          const ansText =
            r.feedback && r.feedback.answers
              ? Object.values(r.feedback.answers).join(' · ')
              : '';
          const cmp = r.aiComparison;
          const aiBadge = cmp
            ? `<span class="pt-ai-pill pt-al-${escapeHtml((cmp.alignment || '').toLowerCase())}">AI: ${escapeHtml(cmp.aiVerdict.toUpperCase())} · ${escapeHtml(cmp.alignment.replace('_', ' '))}</span>`
            : '';
          const deltaLine =
            cmp && cmp.deltas && cmp.deltas.length > 0
              ? `<div class="pt-sum-delta">↳ ${escapeHtml(cmp.deltas[0])}</div>`
              : '';
          return `
            <div class="pt-sum-row">
              <div class="pt-sum-num">${i + 1}</div>
              <div class="pt-sum-main">
                <div class="pt-sum-title"><strong>${escapeHtml(r.title)}</strong> <span class="pt-verdict-pill pt-v-${escapeHtml((r.feedback && r.feedback.verdict) || 'skip')}">${escapeHtml(v)}</span> ${aiBadge}</div>
                ${ansText ? `<div class="pt-sum-sub">${escapeHtml(ansText)}</div>` : ''}
                ${note ? `<div class="pt-sum-note">"${escapeHtml(note)}"</div>` : ''}
                ${deltaLine}
              </div>
              <div class="pt-sum-time">${r.elapsedSec}s</div>
            </div>`;
        })
        .join('');

      this._elModal.innerHTML = `
        <div class="pt-modal-card pt-summary-card">
          <div class="pt-modal-head">
            <div>
              <div class="pt-eyebrow">PLAYTEST COMPLETE · ${escapeHtml(report.buildTag)}</div>
              <h2 class="pt-modal-title">${escapeHtml(report.playlistTitle)}</h2>
              <p id="pt-save-status" class="pt-modal-sub">Saved locally. Send this feedback back into the system via any option below:</p>
            </div>
            <button type="button" class="btn-secondary pt-btn-xs" data-pt-sum="close">✕</button>
          </div>
          ${alignBanner}
          <div class="pt-sum-list">${rowsHtml || '<div class="pt-sum-sub">No scenarios completed.</div>'}</div>
          <div class="pt-export-grid">
            <button type="button" class="btn-primary pt-btn-main" data-pt-sum="copy">📋 COPY FOR AGENT / CHAT</button>
            <button type="button" class="btn-secondary pt-btn-sub" data-pt-sum="folder">📁 SAVE TO LOG FOLDER</button>
            <button type="button" class="btn-secondary pt-btn-sub" data-pt-sum="json">⬇ DOWNLOAD .JSON</button>
            <button type="button" class="btn-secondary pt-btn-sub" data-pt-sum="github">🐙 FILE ON GITHUB</button>
          </div>
          <div class="pt-modal-actions">
            <button type="button" class="btn-secondary pt-btn-sub" data-pt-sum="close">RETURN TO MENU</button>
          </div>
        </div>
      `;
      this._elModal.classList.remove('hidden');

      this._elModal.onclick = async (ev) => {
        const btn = ev.target && ev.target.closest ? ev.target.closest('button') : null;
        if (!btn) return;
        const act = btn.getAttribute('data-pt-sum');
        const st = document.getElementById('pt-save-status');
        if (act === 'copy') {
          try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
              await navigator.clipboard.writeText(md);
              if (st) st.textContent = 'Copied Markdown playtest report to clipboard — paste straight into chat!';
            }
          } catch (_) {
            if (st) st.textContent = 'Clipboard blocked — use Download .JSON instead.';
          }
        } else if (act === 'folder') {
          const res = await this.saveReportToLinkedFolder(report);
          if (st) {
            st.textContent = res && res.ok
              ? `Saved ${res.filename} to ${res.dirName}/`
              : `Folder save skipped (${(res && res.reason) || 'not supported'}) — use Download .JSON.`;
          }
        } else if (act === 'json') {
          this._downloadReportJson(report);
          if (st) st.textContent = 'Downloaded structured playtest .json report.';
        } else if (act === 'github') {
          this._openGitHubIssue(report);
        } else if (act === 'close') {
          this.exitSuite();
        }
      };
    }

    _closeModal() {
      this._modalOpen = false;
      if (this._elModal) this._elModal.classList.add('hidden');
    }

    exitSuite() {
      this.active = false;
      this.autoMode = false;
      this.autoPilot = false;
      this.simSpeedMult = 1;
      this.currentScenario = null;
      this.currentRun = null;
      this._closeModal();
      if (this._elHud) this._elHud.classList.add('hidden');
      this._restorePrePlaytestState();
      const g = this.game;
      if (g) {
        g.state = 'LANDING';
        if (g.hud && typeof g.hud.setScreenState === 'function') {
          g.hud.setScreenState('LANDING', g.matchStats);
        }
      }
      this._publishStatus();
    }

    _publishStatus(finalReport) {
      const done = Boolean(finalReport);
      const passed = done
        ? finalReport.summary.runtimeErrorCount === 0 &&
          finalReport.results.every((r) => r.passed)
        : false;
      global.__HB_PLAYTEST_STATUS__ = {
        active: this.active,
        autoMode: this.autoMode,
        done,
        passed,
        currentIndex: this.currentIndex,
        currentScenarioId: this.currentScenario ? this.currentScenario.id : null,
        screenshotReady: Boolean(this.currentRun && this.currentRun.screenshotReady),
        completedCount: this.results.length,
        totalScenarios: (this.playlist && this.playlist.scenarios ? this.playlist.scenarios.length : 0),
        report: finalReport || null
      };
    }
  }

  HB.PlaytestRunner = PlaytestRunner;
})(window);
