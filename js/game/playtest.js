(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  const STORAGE_KEY = 'bitter_orbit_playtest_sessions_v1';
  const PROGRESS_STORAGE_KEY = 'bitter_orbit_playtest_progress_v1';
  const SELECTED_SUITE_STORAGE_KEY = 'bitter_orbit_playtest_selected_ship_v1';
  const MOBILE_STORAGE_KEY = 'bitter_orbit_mobile_playtest_sessions_v1';
  const MOBILE_PROGRESS_STORAGE_KEY = 'bitter_orbit_mobile_playtest_progress_v1';
  const GITHUB_REPO = 'chrislawcodes/hullbreaker';
  const MAX_GITHUB_URL_LEN = 6200; // Safe margin below GitHub's ~8192-byte URL limit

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

  function round1(v) {
    return Math.round((Number(v) || 0) * 10) / 10;
  }

  function round2(v) {
    return Math.round((Number(v) || 0) * 100) / 100;
  }

  function shortWeaponName(wId) {
    const W = HB.Data && HB.Data.WEAPONS;
    if (W && W[wId] && W[wId].name) return W[wId].name;
    if (wId === 'quad_burn') return 'Thermite Burn';
    return String(wId || 'unknown');
  }

  function resolveMetricPath(root, dotPath) {
    if (!root || !dotPath) return null;
    const parts = String(dotPath).split('.');
    let cur = root;
    for (let i = 0; i < parts.length; i++) {
      if (cur === null || cur === undefined || typeof cur !== 'object') {
        if (parts[0] === 'weaponsDealt' || parts[0] === 'weaponsTaken') return 0;
        return null;
      }
      cur = cur[parts[i]];
    }
    if (cur === undefined) {
      if (parts[0] === 'weaponsDealt' || parts[0] === 'weaponsTaken') return 0;
      return null;
    }
    return cur;
  }

  class PlaytestRunner {
    constructor(game) {
      this.game = game;
      this.playlist = null;
      this.selectedShipId = null;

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
      this._mobileHudExpanded = false;
      this._savedPrePlaytestState = null;

      this.syncPlaylistForMode();
      this._installErrorListeners();
      this._publishStatus();
    }

    _isMobileMode() {
      return Boolean(this.game && this.game.mobileMode);
    }

    _getStorageKey() {
      return this._isMobileMode() ? MOBILE_STORAGE_KEY : STORAGE_KEY;
    }

    _getProgressStorageKey() {
      return this._isMobileMode() ? MOBILE_PROGRESS_STORAGE_KEY : PROGRESS_STORAGE_KEY;
    }

    _getAvailableSuites() {
      if (this._isMobileMode()) return [];
      const suites = HB.Data && HB.Data.PLAYTEST_SUITES;
      return Array.isArray(suites) ? suites : [];
    }

    _resolveDesktopSuite(shipOrPlaylistId) {
      const fallback = {
        playlistId: 'default',
        title: 'Playtest Suite',
        subtitle: '',
        verdicts: [],
        quickTags: [],
        scenarios: []
      };
      const byId = HB.Data && HB.Data.PLAYTEST_SUITES_BY_ID;
      const suites = HB.Data && Array.isArray(HB.Data.PLAYTEST_SUITES) ? HB.Data.PLAYTEST_SUITES : [];
      if (shipOrPlaylistId && byId) {
        const raw = String(shipOrPlaylistId).trim();
        const hit = byId[raw] || byId[raw.toLowerCase()];
        if (hit) return hit;
      }
      if (suites.length > 0) return suites[0];
      return (HB.Data && HB.Data.PLAYTEST_PLAYLIST) || fallback;
    }

    /** Switch the active desktop playtest track to a specific ship class */
    selectShipSuite(shipOrPlaylistId) {
      if (this._isMobileMode()) {
        this.syncPlaylistForMode();
        return this.playlist;
      }
      const suite = this._resolveDesktopSuite(shipOrPlaylistId);
      this.playlist = suite;
      this.selectedShipId = suite.shipId || null;
      if (HB.Storage && this.selectedShipId) {
        HB.Storage.setJSON(SELECTED_SUITE_STORAGE_KEY, this.selectedShipId);
      }
      this._updateLandingBadge();
      this._publishStatus();
      return suite;
    }

    /** Select mobile or desktop playtest playlist based on current runtime mode */
    syncPlaylistForMode() {
      if (this._isMobileMode() && HB.Data && HB.Data.MOBILE_PLAYTEST_PLAYLIST) {
        this.playlist = HB.Data.MOBILE_PLAYTEST_PLAYLIST;
      } else {
        let preferred = this.selectedShipId;
        if (!preferred && HB.Storage) {
          const stored = HB.Storage.getJSON(SELECTED_SUITE_STORAGE_KEY, null);
          if (typeof stored === 'string' && stored.trim()) preferred = stored.trim();
        }
        const suite = this._resolveDesktopSuite(preferred);
        this.playlist = suite;
        this.selectedShipId = suite.shipId || null;
      }
      this._updateLandingBadge();
    }

    _collectMobileDeviceInfo() {
      if (!this._isMobileMode()) return null;
      const tc = this.game && this.game.touchControls;
      const w = typeof global.innerWidth === 'number' ? global.innerWidth : null;
      const h = typeof global.innerHeight === 'number' ? global.innerHeight : null;
      const dpr = typeof global.devicePixelRatio === 'number' ? round2(global.devicePixelRatio) : null;
      const orientation = w && h ? (w >= h ? 'landscape' : 'portrait') : 'unknown';
      return {
        viewport: w && h ? `${w}x${h}` : 'unknown',
        dpr,
        orientation,
        aimAssist: tc ? (tc.aimAssistEnabled ? 'on' : 'off') : 'unknown',
        handedness: tc ? tc.handedness : 'right',
        controlSize: tc ? tc.controlSize : 'm',
        autoZoom: tc ? `${tc.autoZoomWideMult}x-${tc.autoZoomMidMult}x` : '0.78x-0.90x'
      };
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

    /** Check URL query params (?playtest=1&ship=frigate or ?playtest=auto) right after Game initializes */
    checkAutoStartFromUrl() {
      if (typeof global.location === 'undefined' || !global.location.search) return;
      const params = new URLSearchParams(global.location.search);
      const shipParam = params.get('ship') || params.get('suite');
      if (shipParam && !this._isMobileMode()) {
        this.selectShipSuite(shipParam);
      }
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

    _readProgressMap() {
      if (!HB.Storage) return {};
      const raw = HB.Storage.getJSON(this._getProgressStorageKey(), null);
      if (!raw || typeof raw !== 'object') return {};
      if (raw.schema === 'bitter_orbit_playtest_progress_v2' && raw.byPlaylist && typeof raw.byPlaylist === 'object') {
        return Object.assign({}, raw.byPlaylist);
      }
      if (raw.playlistId && Array.isArray(raw.results) && raw.results.length > 0) {
        return { [raw.playlistId]: raw };
      }
      return {};
    }

    _loadSavedProgress(targetPlaylistId) {
      if (!HB.Storage) return null;
      const pid = targetPlaylistId || (this.playlist && this.playlist.playlistId);
      if (!pid) return null;
      const byPlaylist = this._readProgressMap();
      const saved = byPlaylist[pid];
      if (!saved || typeof saved !== 'object') return null;
      if (!Array.isArray(saved.results) || saved.results.length === 0) return null;
      return saved;
    }

    _saveProgress() {
      if (this.autoMode || !HB.Storage || !this.playlist) return;
      if (!Array.isArray(this.results) || this.results.length === 0) return;
      const v = HB.VERSION || {};
      const nextIdx = this._findNextUncompletedIndex(this.currentIndex);
      const byPlaylist = this._readProgressMap();
      byPlaylist[this.playlist.playlistId] = {
        schema: 'bitter_orbit_playtest_progress_v1',
        playlistId: this.playlist.playlistId,
        shipId: this.playlist.shipId || null,
        shipClass: this.playlist.shipClass || null,
        version: v.semver || this.playlist.updatedFor || 'dev',
        buildTag: v.tag || this.playlist.updatedFor || 'dev',
        sessionId: this.sessionId || `pt_${nowIsoStamp()}`,
        startedAt: this.startedAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        nextIndex: nextIdx,
        results: this.results,
        runtimeErrors: this.runtimeErrors || []
      };
      HB.Storage.setJSON(this._getProgressStorageKey(), {
        schema: 'bitter_orbit_playtest_progress_v2',
        byPlaylist
      });
      this._updateLandingBadge();
    }

    _clearSavedProgress(targetPlaylistId) {
      if (HB.Storage) {
        const key = this._getProgressStorageKey();
        const pid = targetPlaylistId || (this.playlist && this.playlist.playlistId);
        const byPlaylist = this._readProgressMap();
        if (pid) {
          delete byPlaylist[pid];
        }
        const remainingKeys = Object.keys(byPlaylist);
        if (remainingKeys.length === 0) {
          if (typeof HB.Storage.remove === 'function') {
            HB.Storage.remove(key);
          } else {
            HB.Storage.setJSON(key, null);
          }
        } else {
          HB.Storage.setJSON(key, {
            schema: 'bitter_orbit_playtest_progress_v2',
            byPlaylist
          });
        }
      }
      this._updateLandingBadge();
    }

    _updateLandingBadge() {
      if (typeof document === 'undefined') return;
      const isMob = this._isMobileMode();

      const desktopBtn = document.getElementById('btn-landing-playtest');
      if (desktopBtn && !isMob) {
        let badgeSuite = this.playlist;
        let saved = this._loadSavedProgress();
        if (!saved) {
          const suites = this._getAvailableSuites();
          for (let i = 0; i < suites.length; i++) {
            const s = this._loadSavedProgress(suites[i].playlistId);
            if (s) {
              badgeSuite = suites[i];
              saved = s;
              break;
            }
          }
        }
        const total = badgeSuite && badgeSuite.scenarios ? badgeSuite.scenarios.length : 0;
        const badgeEl = document.getElementById('landing-playtest-badge');
        if (badgeEl) {
          if (saved && total > 0) {
            const shipLabel = badgeSuite && badgeSuite.shipClass ? `${badgeSuite.shipClass.toUpperCase()} · ` : '';
            badgeEl.textContent = `${shipLabel}${saved.results.length}/${total} DONE`;
            desktopBtn.classList.add('has-progress');
          } else {
            badgeEl.textContent = '3 FIGHTS / SHIP';
            desktopBtn.classList.remove('has-progress');
          }
        } else if (saved && total > 0) {
          const shipLabel = badgeSuite && badgeSuite.shipClass ? `${badgeSuite.shipClass} ` : '';
          desktopBtn.textContent = `✦ Playtest Suite (${shipLabel}${saved.results.length}/${total})`;
        } else {
          desktopBtn.textContent = '✦ Playtest Suite';
        }
      }

      const mobBtn = document.getElementById('btn-mobile-playtest');
      if (mobBtn && isMob) {
        const saved = this._loadSavedProgress();
        const total = this.playlist && this.playlist.scenarios ? this.playlist.scenarios.length : 0;
        if (saved && total > 0) {
          mobBtn.textContent = `✦ PLAYTEST (${saved.results.length}/${total})`;
        } else {
          mobBtn.textContent = '✦ PLAYTEST';
        }
      }
    }

    _loadLastReport(targetPlaylistId) {
      if (!HB.Storage) return null;
      const list = HB.Storage.getJSON(this._getStorageKey(), []);
      if (!Array.isArray(list) || list.length === 0) return null;
      if (targetPlaylistId) {
        for (let i = list.length - 1; i >= 0; i--) {
          const item = list[i];
          if (item && typeof item === 'object' && Array.isArray(item.results) && item.playlistId === targetPlaylistId) {
            return item;
          }
        }
        return null;
      }
      const last = list[list.length - 1];
      return last && typeof last === 'object' && Array.isArray(last.results) ? last : null;
    }

    _findNextUncompletedIndex(fromIndex, resultsList) {
      const scenarios = (this.playlist && this.playlist.scenarios) || [];
      if (scenarios.length === 0) return -1;
      const list = Array.isArray(resultsList) ? resultsList : this.results || [];
      const doneIds = new Set(list.map((r) => r && r.scenarioId).filter(Boolean));
      const start = Number.isInteger(fromIndex) && fromIndex >= 0 ? fromIndex + 1 : 0;
      for (let i = start; i < scenarios.length; i++) {
        if (!doneIds.has(scenarios[i].id)) return i;
      }
      for (let i = 0; i < Math.min(start, scenarios.length); i++) {
        if (!doneIds.has(scenarios[i].id)) return i;
      }
      return -1;
    }

    /** Save current progress and cleanly return to the menu so the user can resume anytime */
    pauseAndSaveSuite() {
      if (!this.autoMode && this.results.length > 0) {
        this._saveProgress();
      }
      this.exitSuite();
    }

    _paintLauncherCanvases(pl) {
      if (!this._elModal || this._elModal.classList.contains('hidden')) return;
      const hangar = HB.HudHangar;
      if (hangar && typeof hangar.drawShipMiniCanvas === 'function') {
        const selectedHull = (pl && pl.shipDefId) || 'frigate_mk1';
        this._elModal.querySelectorAll('canvas.ship-strip-canvas').forEach((canvas) => {
          const hull = canvas.getAttribute('data-hull') || 'fighter_mk1';
          hangar.drawShipMiniCanvas(canvas, hull, 'treaty', { selected: hull === selectedHull });
        });
      }
      const preview = this._elModal.querySelector('#pt-ship-preview-canvas');
      if (preview && HB.HudBlueprint && typeof HB.HudBlueprint.drawShipBlueprintCanvas === 'function') {
        const hullId = (pl && pl.shipDefId) || 'frigate_mk1';
        HB.HudBlueprint.drawShipBlueprintCanvas(preview, hullId, {
          mode: 'mission',
          factionId: 'treaty',
          showShieldArc: hullId !== 'fighter_mk1' && hullId !== 'bomber_mk1',
          showMountSockets: false,
          showMountLabels: false,
          showTitle: false,
          showSubsystemVisuals: false
        });
      }
    }

    /** Open the visual ship-specific Playtest Bay launcher overlay */
    openLauncherModal() {
      this.syncPlaylistForMode();
      if (!this._ensureDom()) return;
      const isMob = this._isMobileMode();
      if (isMob && this.game && this.game.touchControls) {
        this.game.touchControls.reset();
        if (this.game.touchControls.elTouchLayer) {
          this.game.touchControls.elTouchLayer.classList.add('hidden');
        }
      }
      const suites = this._getAvailableSuites();
      const pl = this.playlist;
      const scenarios = pl.scenarios || [];
      const versionSemver = (HB.VERSION && HB.VERSION.semver) ? `v${HB.VERSION.semver}` : (pl.updatedFor || 'dev');
      const versionTag = (HB.VERSION && HB.VERSION.tag) || pl.updatedFor || 'dev';
      const saved = this._loadSavedProgress(pl.playlistId);
      const lastReport = !saved ? this._loadLastReport(isMob ? null : pl.playlistId) : null;
      const doneById = {};
      if (saved) {
        saved.results.forEach((r) => {
          if (r && r.scenarioId) doneById[r.scenarioId] = r;
        });
      }
      const doneCount = Object.keys(doneById).length;
      const nextResumeIdx = saved ? this._findNextUncompletedIndex(-1, saved.results) : 0;
      const allDone = saved && doneCount >= scenarios.length && scenarios.length > 0;
      const shipUpper = pl.shipClass ? String(pl.shipClass).toUpperCase() : '';
      const hangar = HB.HudHangar;

      // Order desktop ships cleanly along the 1pt -> 27pt hull ladder
      const ladderOrder = ['fighter', 'bomber', 'corvette', 'frigate', 'destroyer', 'cruiser'];
      const orderedSuites = suites.slice().sort((a, b) => {
        const ia = ladderOrder.indexOf(a.shipId);
        const ib = ladderOrder.indexOf(b.shipId);
        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
      });

      let shipPickerHtml = '';
      if (!isMob && orderedSuites.length > 1) {
        const btnsHtml = orderedSuites
          .map((suite) => {
            const isSelected = suite.playlistId === pl.playlistId;
            const suiteSaved = this._loadSavedProgress(suite.playlistId);
            const suiteTotal = Array.isArray(suite.scenarios) ? suite.scenarios.length : 3;
            const savedCount = suiteSaved && Array.isArray(suiteSaved.results) ? suiteSaved.results.length : 0;
            const hullId = suite.shipDefId || 'frigate_mk1';
            const meta = hangar && hangar.getShipMeta ? hangar.getShipMeta(hullId) : null;
            const dots = Array.from({ length: suiteTotal }, (_, i) =>
              `<i class="pt-pip${i < savedCount ? ' is-done' : ''}"></i>`
            ).join('');
            const featTag = suite.featured ? '<span class="pt-strip-feat">FOCUS</span>' : '';
            return `
              <button type="button" class="pt-ship-card${isSelected ? ' selected' : ''}${suite.featured ? ' is-featured' : ''}" data-pt-ship="${escapeHtml(suite.shipId)}" aria-pressed="${isSelected ? 'true' : 'false'}">
                <div class="pt-ship-card-top">
                  <span class="pt-ship-pts">${escapeHtml(suite.ptsLabel || (meta ? meta.ptsLabel : ''))}</span>
                  ${featTag}
                  <span class="pt-ship-pips" aria-label="${savedCount} of ${suiteTotal} completed">${dots}</span>
                </div>
                <canvas class="ship-strip-canvas" data-hull="${escapeHtml(hullId)}" width="118" height="44" aria-hidden="true"></canvas>
                <div class="pt-ship-card-foot">
                  <span class="stepper-dot ${meta ? meta.dotClass : 'dot-frigate'}" aria-hidden="true"></span>
                  <span class="pt-ship-name">${escapeHtml(suite.shipClass || suite.shipId)}</span>
                </div>
              </button>`;
          })
          .join('');
        shipPickerHtml = `
          <div class="pt-ship-strip-wrap">
            <div class="pt-ship-strip" role="group" aria-label="Choose ship class to playtest">${btnsHtml}</div>
          </div>`;
      }

      const resumeBannerHtml = saved
        ? `<div class="pt-resume-banner pt-resume-compact">
            <span><strong>SAVED RUN: ${doneCount}/${scenarios.length} DONE</strong> · ${allDone ? 'All scenarios rated — open report or redo any fight.' : `Next up: #${nextResumeIdx + 1}`}</span>
            <button type="button" class="btn-secondary pt-btn-xs" data-pt-action="discard-saved" title="Clear saved progress">DISCARD</button>
          </div>`
        : '';

      const rowsHtml = scenarios
        .map((sc, idx) => {
          const prev = doneById[sc.id] || null;
          const prevVerdict = prev && prev.feedback && prev.feedback.verdict
            ? prev.feedback.verdict.toUpperCase()
            : prev
              ? (prev.outcome || 'DONE').toUpperCase()
              : null;
          const crit = sc.criteria || {};
          const lookFirst = Array.isArray(crit.lookFor) && crit.lookFor.length > 0 ? crit.lookFor[0] : '';
          const checkCount = Array.isArray(crit.metricChecks) ? crit.metricChecks.length : 0;
          const critLine = lookFirst
            ? `<div class="pt-launch-crit pt-crit-clamp"><span class="pt-crit-tag">LOOK FOR</span> ${escapeHtml(lookFirst)}${checkCount > 0 ? ` <span class="pt-crit-count">(${checkCount})</span>` : ''}</div>`
            : '';
          return `
          <div class="pt-launch-row pt-bay-row ${prev ? 'pt-done' : ''}">
            <div class="pt-launch-num">${prev ? '✓' : idx + 1}</div>
            <div class="pt-launch-info">
              <div class="pt-launch-title-row">
                <strong>${escapeHtml(sc.title)}</strong>
                <span class="pt-tag-pill">${escapeHtml(sc.tag || '')}</span>
                ${prevVerdict ? `<span class="pt-done-pill">DONE · ${escapeHtml(prevVerdict)}</span>` : ''}
              </div>
              <div class="pt-launch-note pt-note-clamp">${escapeHtml(sc.focusNote || '')}</div>
              ${critLine}
            </div>
            <button type="button" class="btn-secondary pt-play-btn" data-pt-jump="${idx}">${prev ? 'REDO' : 'PLAY'}</button>
          </div>`;
        })
        .join('');

      const startLabel = shipUpper
        ? `▶ START ${scenarios.length} ${escapeHtml(shipUpper)} SCENARIOS`
        : `▶ START ALL ${scenarios.length} SCENARIOS`;
      const resumeLabel = shipUpper
        ? `▶ RESUME ${escapeHtml(shipUpper)} #${nextResumeIdx + 1} (${doneCount}/${scenarios.length})`
        : `▶ RESUME #${nextResumeIdx + 1} (${doneCount}/${scenarios.length})`;

      const primaryBtnHtml = saved
        ? allDone
          ? `<button type="button" class="btn-primary pt-btn-main" data-pt-action="view-saved-report">📋 OPEN SAVED REPORT (${doneCount}/${scenarios.length})</button>`
          : `<button type="button" class="btn-primary pt-btn-main" data-pt-action="resume-human">${resumeLabel}</button>`
        : `<button type="button" class="btn-primary pt-btn-main" data-pt-action="start-human">${startLabel}</button>`;

      const extraSavedBtnsHtml = saved
        ? `${!allDone ? `<button type="button" class="btn-secondary pt-btn-sub" data-pt-action="view-saved-report">📋 REPORT (${doneCount}/${scenarios.length})</button>` : ''}
           <button type="button" class="btn-secondary pt-btn-sub" data-pt-action="start-fresh">↺ FRESH</button>`
        : lastReport
          ? `<button type="button" class="btn-secondary pt-btn-sub" data-pt-action="view-last-report">📋 LAST REPORT</button>`
          : '';

      const watchBtnHtml = isMob
        ? ''
        : `<button type="button" class="btn-secondary pt-btn-sub" data-pt-action="start-watch">🤖 AUTO-PILOT DEMO</button>`;
      const eyebrowLabel = isMob ? 'MOBILE PLAYTEST BAY' : 'PLAYTEST BAY';

      // Quiet corner utility pill for local dev log folder (doesn't clutter the middle of the screen)
      const tel = this.game && this.game.telemetry;
      const fStat = tel && typeof tel.getFolderStatus === 'function' ? tel.getFolderStatus() : null;
      let folderPillHtml = '';
      if (fStat && fStat.supported) {
        if (fStat.state === 'granted') {
          folderPillHtml = `<button type="button" class="pt-util-pill is-ok" data-pt-action="link-folder" title="Auto-saving feedback JSON to ${escapeHtml(fStat.dirName || 'logs')}/">● ${escapeHtml(fStat.dirName || 'logs')}/</button>`;
        } else if (fStat.state === 'prompt') {
          folderPillHtml = `<button type="button" class="pt-util-pill is-warn" data-pt-action="reconnect-folder" title="Reconnect linked log folder">● Reconnect Logs</button>`;
        } else {
          folderPillHtml = `<button type="button" class="pt-util-pill" data-pt-action="link-folder" title="Optional: link a local folder to auto-save playtest feedback JSON">📁 Dev Log Folder</button>`;
        }
      }

      const activeHullId = pl.shipDefId || 'frigate_mk1';
      const activeMeta = hangar && hangar.getShipMeta ? hangar.getShipMeta(activeHullId) : null;
      const arcTokens = String(pl.arcSummary || (activeMeta ? activeMeta.keySummary : '') || '')
        .split('·')
        .map((s) => s.trim())
        .filter(Boolean);
      const arcChipsHtml = arcTokens
        .map((tok) => `<span class="pt-arc-chip">${escapeHtml(tok)}</span>`)
        .join('');
      const focusBlurb = pl.changesSinceLastRun || pl.subtitle || '';
      const cleanHeading = !isMob && pl.shipClass ? `${pl.shipClass} Playtest` : pl.title;

      const bodyHtml = !isMob
        ? `
          <div class="pt-bay-body">
            <aside class="pt-ship-brief">
              <div class="pt-brief-head">
                <span class="pt-brief-class">${escapeHtml(pl.shipClass || 'Ship')}</span>
                <span class="pt-brief-role">${escapeHtml(activeMeta ? `${activeMeta.shortRole} · ${activeMeta.ptsLabel}` : (pl.ptsLabel || ''))}</span>
              </div>
              <div class="pt-brief-canvas-wrap">
                <canvas id="pt-ship-preview-canvas" width="290" height="156" aria-label="Selected ship preview"></canvas>
              </div>
              ${arcChipsHtml ? `<div class="pt-arc-chips">${arcChipsHtml}</div>` : ''}
              ${focusBlurb ? `<div class="pt-brief-focus"><span class="pt-brief-focus-lbl">WHAT WE'RE TESTING</span><p>${escapeHtml(focusBlurb)}</p></div>` : ''}
            </aside>
            <div class="pt-scenarios-col">
              ${resumeBannerHtml}
              <div class="pt-launch-list pt-bay-list">${rowsHtml}</div>
            </div>
          </div>`
        : `
          ${resumeBannerHtml}
          <div class="pt-launch-list">${rowsHtml}</div>`;

      this._modalOpen = true;
      this._elModal.innerHTML = `
        <div class="pt-modal-card pt-launch-card pt-bay-card">
          <div class="pt-modal-head pt-bay-head">
            <div class="pt-bay-head-left">
              <span class="pt-eyebrow">${eyebrowLabel}</span>
              <h2 class="pt-modal-title pt-bay-title">${escapeHtml(cleanHeading)}</h2>
              <span class="pt-ver-pill" title="${escapeHtml(versionTag)}">${escapeHtml(versionSemver)}</span>
            </div>
            <div class="pt-bay-head-right">
              ${folderPillHtml}
              <button type="button" class="btn-secondary pt-btn-xs" data-pt-action="close-launcher" aria-label="Close Playtest Bay">✕</button>
            </div>
          </div>
          ${shipPickerHtml}
          ${bodyHtml}
          <div class="pt-modal-actions pt-bay-footer">
            ${primaryBtnHtml}
            ${extraSavedBtnsHtml}
            ${watchBtnHtml}
            <button type="button" class="btn-secondary pt-btn-sub" data-pt-action="close-launcher">
              BACK
            </button>
          </div>
        </div>
      `;
      this._elModal.classList.remove('hidden');
      this._paintLauncherCanvases(pl);

      if (!this._spritesReadyHooked && HB.Sprites && typeof HB.Sprites.onReady === 'function') {
        this._spritesReadyHooked = true;
        HB.Sprites.onReady(() => {
          if (this._modalOpen) {
            this._paintLauncherCanvases(this.playlist);
          }
        });
      }

      const tryReconnect = async () => {
        if (tel && tel.dirPermission === 'prompt' && typeof tel.reconnectFolder === 'function') {
          await tel.reconnectFolder();
        }
      };

      this._elModal.onclick = async (ev) => {
        const btn = ev.target && ev.target.closest ? ev.target.closest('button') : null;
        if (!btn) return;
        const shipPick = btn.getAttribute('data-pt-ship');
        if (shipPick) {
          this.selectShipSuite(shipPick);
          this.openLauncherModal();
          return;
        }
        const act = btn.getAttribute('data-pt-action');
        if (act === 'link-folder' && tel && typeof tel.linkFolder === 'function') {
          await tel.linkFolder();
          this.openLauncherModal();
          return;
        }
        if (act === 'reconnect-folder' && tel && typeof tel.reconnectFolder === 'function') {
          await tel.reconnectFolder();
          this.openLauncherModal();
          return;
        }
        const jumpIdx = btn.getAttribute('data-pt-jump');
        if (jumpIdx !== null) {
          await tryReconnect();
          this.startSuite({ autoMode: false, autoPilot: false, startIndex: Number(jumpIdx), resumeSaved: Boolean(saved) });
          return;
        }
        if (act === 'resume-human' && saved) {
          await tryReconnect();
          this.startSuite({ autoMode: false, autoPilot: false, startIndex: Math.max(0, nextResumeIdx), resumeSaved: true });
        } else if (act === 'view-saved-report' && saved) {
          this.sessionId = saved.sessionId || `pt_${nowIsoStamp()}`;
          this.startedAt = saved.startedAt || new Date().toISOString();
          this.results = saved.results.slice();
          this.runtimeErrors = Array.isArray(saved.runtimeErrors) ? saved.runtimeErrors.slice() : [];
          this.autoMode = false;
          this._showSummaryModal(this.buildReportObject());
        } else if (act === 'view-last-report' && lastReport) {
          this._showSummaryModal(lastReport, { readOnly: true });
        } else if (act === 'start-fresh') {
          await tryReconnect();
          this._clearSavedProgress();
          this.startSuite({ autoMode: false, autoPilot: false, startIndex: 0, resumeSaved: false });
        } else if (act === 'discard-saved') {
          this._clearSavedProgress();
          this.openLauncherModal();
        } else if (act === 'start-human') {
          await tryReconnect();
          this.startSuite({ autoMode: false, autoPilot: false, startIndex: 0, resumeSaved: false });
        } else if (act === 'start-watch') {
          await tryReconnect();
          this.startSuite({ autoMode: false, autoPilot: true, startIndex: 0, resumeSaved: false });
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
        startIndex: options.startIndex || 0,
        resumeSaved: false
      });
    }

    startSuite(opts) {
      this.syncPlaylistForMode();
      const options = opts || {};
      const scenarios = (this.playlist && this.playlist.scenarios) || [];
      if (scenarios.length === 0) return;

      this._savePrePlaytestState();
      this.active = true;
      this.autoMode = Boolean(options.autoMode);
      this.autoPilot = Boolean(options.autoPilot || options.autoMode);
      this.simSpeedMult = options.simSpeedMult || (this.autoMode ? 5 : 1);

      const saved = !this.autoMode && options.resumeSaved ? this._loadSavedProgress() : null;
      if (saved) {
        this.sessionId = saved.sessionId || `pt_${nowIsoStamp()}`;
        this.startedAt = saved.startedAt || new Date().toISOString();
        this.results = saved.results.slice();
        this.runtimeErrors = Array.isArray(saved.runtimeErrors) ? saved.runtimeErrors.slice() : [];
      } else {
        this.sessionId = `pt_${nowIsoStamp()}`;
        this.startedAt = new Date().toISOString();
        this.results = [];
        this.runtimeErrors = [];
      }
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
        enemyBomberPreset: g.enemyBomberPreset,
        enemyCorvettePreset: g.enemyCorvettePreset,
        enemyFrigatePreset: g.enemyFrigatePreset,
        enemyDestroyerPreset: g.enemyDestroyerPreset,
        enemyCruiserPreset: g.enemyCruiserPreset,
        convoySide: g.convoySide,
        convoyArena: g.convoyArena,
        convoyDuration: g.convoyDuration,
        convoyHull: g.convoyHull,
        survivalMode: g.survivalMode,
        survivalIntensity: g.survivalIntensity,
        unionPresence: g.unionPresence,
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
      g.enemyBomberPreset = s.enemyBomberPreset;
      g.enemyCorvettePreset = s.enemyCorvettePreset;
      g.enemyFrigatePreset = s.enemyFrigatePreset;
      g.enemyDestroyerPreset = s.enemyDestroyerPreset;
      g.enemyCruiserPreset = s.enemyCruiserPreset;
      g.convoySide = s.convoySide;
      g.convoyArena = s.convoyArena;
      g.convoyDuration = s.convoyDuration;
      g.convoyHull = s.convoyHull;
      if (s.survivalMode !== undefined) g.survivalMode = s.survivalMode;
      if (s.survivalIntensity !== undefined) g.survivalIntensity = s.survivalIntensity;
      if (s.unionPresence !== undefined) g.unionPresence = s.unionPresence;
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
      this._mobileHudExpanded = false;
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
        screenshotReady: false,
        _track: {
          telemetryMatchId: null,
          allyOrdnanceFired: Object.create(null),
          enemyOrdnanceFired: Object.create(null),
          allyOrdnanceIntercepted: Object.create(null),
          enemyOrdnanceIntercepted: Object.create(null),
          enemyOrdnanceHitsOnAllies: Object.create(null),
          quadBurnDmgDealt: 0,
          quadBurnDmgTaken: 0,
          ionMountsDisabled: 0,
          friedMountActive: new Set(),
          secCapLockouts: 0,
          prevSecCapLocked: false,
          fpsSamples: [],
          lastPerfMs: null
        }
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
      } else if (cfg.kind === 'survival') {
        g.campaignActive = false;
        g.activeCampaignSortie = null;
        g.gameMode = 'survival';
        g.arenaMode = cfg.arena || 'asteroids';
        g.survivalMode = cfg.survivalMode || 'gauntlet';
        g.survivalIntensity = cfg.survivalIntensity || 'standard';
        g.unionPresence = cfg.unionPresence !== undefined ? cfg.unionPresence : 'none';
        g.playerFaction = cfg.playerFaction || 'treaty';
        g.enemyFaction = cfg.enemyFaction || 'concord';
        g.playerShipClass = cfg.playerHull || 'fighter_mk1';
        if (cfg.playerPrimary) g.selectedPrimary = cfg.playerPrimary;
        if (cfg.playerSecondary) g.selectedSecondary = cfg.playerSecondary;
        g.enemyPreset = cfg.enemyPreset || 'random';
        g.allyFleet = Object.assign(
          { fighter_mk1: 0, bomber_mk1: 0, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
          cfg.allyFleet || {}
        );
        g.enemyFleet = Object.assign(
          { fighter_mk1: 0, bomber_mk1: 0, corvette_mk1: 0, frigate_mk1: 0, destroyer_mk1: 0, cruiser_mk1: 0 },
          cfg.enemyFleet || { fighter_mk1: 2 }
        );
        g.enemyAiDifficulty = cfg.enemySkill || 'veteran';
        g.startNewMatch();
      } else {
        g.campaignActive = false;
        g.activeCampaignSortie = null;
        g.gameMode = 'skirmish';
        g.arenaMode = cfg.arena || 'asteroids';
        if (cfg.unionPresence !== undefined) g.unionPresence = cfg.unionPresence;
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
        g.enemyBomberPreset = cfg.enemyBomberPreset || 'random';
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

      if (g.telemetry && g.telemetry.active && g.telemetry.active.id) {
        this.currentRun._track.telemetryMatchId = g.telemetry.active.id;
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
      const tr = run._track;
      run.elapsedSec += dt;

      if (!this.autoMode && tr && typeof performance !== 'undefined' && typeof performance.now === 'function') {
        const nowMs = performance.now();
        if (tr.lastPerfMs !== null) {
          const wallDt = (nowMs - tr.lastPerfMs) / 1000;
          if (run.elapsedSec >= 1.0 && wallDt > 0.002 && wallDt < 0.5 && tr.fpsSamples.length < 600) {
            tr.fpsSamples.push(Math.min(144, 1 / wallDt));
          }
        }
        tr.lastPerfMs = nowMs;
      }

      const world = this.game.world;
      if (world && Array.isArray(world.ships)) {
        // Check for NaN physics invariants across all live ships + live control/subsystem trackers
        for (let i = 0; i < world.ships.length; i++) {
          const s = world.ships[i];
          if (!s || !s.body) continue;
          if (!isFinite(s.body.x) || !isFinite(s.body.y) || !isFinite(s.body.vx) || !isFinite(s.body.vy) || !isFinite(s.hull)) {
            run.counts.nanEvents++;
            if (run.errors.length < 10) {
              run.errors.push(`NaN state detected on ${s.def ? s.def.id : 'ship'} at t=${run.elapsedSec.toFixed(1)}s`);
            }
          }
          if (s.isPlayer) {
            if (tr) {
              const locked = Boolean(s.secCapLocked);
              if (locked && !tr.prevSecCapLocked) tr.secCapLockouts++;
              tr.prevSecCapLocked = locked;
            }
            if (
              (s.controls && (s.controls.firePrimary || s.controls.fireSecondary || s.controls.fireSecondaryBank)) ||
              (Array.isArray(s.weapons) && s.weapons.some((sl) => sl && (sl.cooldown > 0 || sl.charging || sl.beamActive))) ||
              (Array.isArray(s.burstQueue) && s.burstQueue.length > 0)
            ) {
              this._markMilestone('fired');
              run.counts.shotsFired++;
            }
          } else if (tr && s.team === 'enemy' && Array.isArray(s.weapons)) {
            // Track Ion Cannon subsystem fries (rising edge per ship/mount)
            for (let si = 0; si < s.weapons.length; si++) {
              const sl = s.weapons[si];
              if (!sl) continue;
              const key = `${s.id}:${si}`;
              const fried = !sl.offline && (sl.ionFriedTimer || 0) > 0.05;
              if (fried && !tr.friedMountActive.has(key)) {
                tr.friedMountActive.add(key);
                tr.ionMountsDisabled++;
              } else if (!fried && tr.friedMountActive.has(key)) {
                tr.friedMountActive.delete(key);
              }
            }
          }
        }
      }

      if (world && Array.isArray(world.projectiles) && world.projectiles.length > 0) {
        for (let i = 0; i < world.projectiles.length; i++) {
          const pr = world.projectiles[i];
          if (!pr) continue;
          if (!run.milestones.fired && pr.owner && pr.owner.isPlayer) {
            this._markMilestone('fired');
          }
          if (tr && pr.alive && !pr._ptSeen && typeof pr.isInterceptable === 'function' && pr.isInterceptable()) {
            pr._ptSeen = true;
            const wId = (pr.weapon && pr.weapon.id) || 'unknown';
            if (pr.team === 'player') {
              tr.allyOrdnanceFired[wId] = (tr.allyOrdnanceFired[wId] || 0) + 1;
            } else if (pr.team === 'enemy') {
              tr.enemyOrdnanceFired[wId] = (tr.enemyOrdnanceFired[wId] || 0) + 1;
            }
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
        const minObserve = this._autoMinObserveSec(this.currentScenario, timeout);
        if (run.elapsedSec >= timeout || (allReq && run.elapsedSec >= minObserve && (run.counts.enemiesKilled > 0 || run.counts.partsDetached > 0 || run.counts.partsShattered > 0))) {
          this._completeAutoScenario(allReq ? 'auto_complete' : 'timeout');
          return;
        }
      }

      this._publishStatus();
    }

    /**
     * Minimum seconds an automated run must observe before early-exiting on milestones.
     * Honors explicit `autoMinObserveSec` and any `elapsedSec >=` criteria check so
     * duration/survival criteria are never failed by the harness cutting the run short.
     */
    _autoMinObserveSec(scenario, timeout) {
      let minSec = 14.0;
      if (scenario && isFinite(scenario.autoMinObserveSec)) minSec = Math.max(minSec, scenario.autoMinObserveSec);
      const checks = scenario && scenario.criteria && Array.isArray(scenario.criteria.metricChecks) ? scenario.criteria.metricChecks : [];
      for (let i = 0; i < checks.length; i++) {
        const c = checks[i];
        if (c && c.metric === 'elapsedSec' && (c.op === '>=' || c.op === '>') && isFinite(c.value)) {
          minSec = Math.max(minSec, c.value + 0.5);
        }
      }
      return Math.min(minSec, timeout);
    }

    /** Hook called from Game._damageInterceptable whenever PD/flak hits interceptable ordnance */
    onOrdnanceIntercepted(missile, attacker, res) {
      if (!this.active || !this.currentRun || !this.currentRun._track || !missile || !res || !res.destroyed) return;
      const tr = this.currentRun._track;
      const wId = (missile.weapon && missile.weapon.id) || 'unknown';
      if (missile.team === 'player') {
        tr.allyOrdnanceIntercepted[wId] = (tr.allyOrdnanceIntercepted[wId] || 0) + 1;
      } else if (missile.team === 'enemy') {
        tr.enemyOrdnanceIntercepted[wId] = (tr.enemyOrdnanceIntercepted[wId] || 0) + 1;
      }
    }

    /** Hook called from BattleTelemetry.recordHit for every weapon hit across all ships */
    onWeaponHit(attacker, target, weapon, result) {
      if (!this.active || !this.currentRun || !this.currentRun._track || !target || !result) return;
      const tr = this.currentRun._track;
      const wId = (weapon && weapon.id) || 'unknown';
      const totalDmg =
        Math.max(0, Number(result.shieldEnergyDrained) || 0) +
        Math.max(0, Number(result.armorAbsorbed) || 0) +
        Math.max(0, Number(result.hullDamage) || 0);

      if (wId === 'quad_burn') {
        if (target.team === 'enemy') tr.quadBurnDmgDealt += totalDmg;
        else if (target.isPlayer) tr.quadBurnDmgTaken += totalDmg;
      }

      if (
        target.team === 'player' &&
        attacker &&
        attacker.team === 'enemy' &&
        weapon &&
        (weapon.interceptable || wId === 'pincer_cruise' || wId === 'thermite_rockets' || wId === 'interceptor_missiles' || wId === 'missile_storm')
      ) {
        tr.enemyOrdnanceHitsOnAllies[wId] = (tr.enemyOrdnanceHitsOnAllies[wId] || 0) + 1;
      }

      if (result.mountDisabled && target.team === 'enemy' && weapon && (weapon.isIon || wId === 'ion_cannon')) {
        tr.ionMountsDisabled += 1;
      }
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

    /** Snapshot all 5 high-value playtest telemetry groups (works both mid-match and post-match) */
    _buildTelemetrySnapshot() {
      const g = this.game || {};
      const world = g.world || {};
      const tr = (this.currentRun && this.currentRun._track) || {};
      const tel = g.telemetry;
      let src = null;
      if (tel && tel.active && (!tr.telemetryMatchId || tel.active.id === tr.telemetryMatchId)) {
        src = tel.active;
      } else if (tel && tel.lastSavedMatch && (!tr.telemetryMatchId || tel.lastSavedMatch.id === tr.telemetryMatchId)) {
        src = tel.lastSavedMatch;
      }

      // 1. Loadouts & surviving fleet hull %
      const ships = Array.isArray(world.ships) ? world.ships : [];
      let allyTotal = 0;
      let allyAlive = 0;
      let enemyTotal = 0;
      let enemyAlive = 0;
      let enemyHullSum = 0;
      let enemyMinHullPct = null;
      const summarizeWeapons = (sh) =>
        Array.isArray(sh && sh.weapons)
          ? sh.weapons.map((sl) => (sl && (sl.weaponId || (sl.def && sl.def.id))) || 'unknown')
          : [];

      let playerLoadout = null;
      const enemyLoadouts = [];
      for (let i = 0; i < ships.length; i++) {
        const sh = ships[i];
        if (!sh || sh.isOrbitalBase || (sh.def && sh.def.isFreighter)) continue;
        const hullPct = sh.alive && sh.maxHull > 0 ? round1((Math.max(0, sh.hull || 0) / sh.maxHull) * 100) : 0;
        if (sh.team === 'player') {
          allyTotal++;
          if (sh.alive) allyAlive++;
          if (sh.isPlayer) {
            playerLoadout = {
              hull: (sh.def && sh.def.id) || 'unknown',
              preset: sh.presetId || (this.currentScenario && this.currentScenario.launch && this.currentScenario.launch.playerPreset) || null,
              weapons: summarizeWeapons(sh)
            };
          }
        } else if (sh.team === 'enemy') {
          enemyTotal++;
          if (sh.alive) enemyAlive++;
          enemyHullSum += hullPct;
          if (enemyMinHullPct === null || hullPct < enemyMinHullPct) enemyMinHullPct = hullPct;
          enemyLoadouts.push({
            hull: (sh.def && sh.def.id) || 'unknown',
            preset: sh.presetId || null,
            weapons: summarizeWeapons(sh)
          });
        }
      }

      const fleetEnd = {
        playerHullPct: this._getPlayerHullPct(),
        allyAlive,
        allyTotal,
        enemyAlive,
        enemyTotal,
        enemyAvgHullPct: enemyTotal > 0 ? round1(enemyHullSum / enemyTotal) : 0,
        enemyMinHullPct: enemyMinHullPct !== null ? enemyMinHullPct : 0
      };

      // 2. Per-weapon damage dealt & taken
      const weaponsDealt = {};
      if (src && src.damageDealtByWeapon) {
        Object.keys(src.damageDealtByWeapon).forEach((wId) => {
          const b = src.damageDealtByWeapon[wId];
          if (!b) return;
          const shots = Math.round(b.shots || 0);
          const hits = Math.round(b.hits || 0);
          const shieldDmg = Math.round(b.shieldDmg || 0);
          const armorDmg = Math.round(b.armorDmg || 0);
          const hullDmg = Math.round(b.hullDmg || 0);
          weaponsDealt[wId] = {
            shots,
            hits,
            hitPct: shots > 0 ? round1((Math.min(hits, shots) / shots) * 100) : 0,
            shieldDmg,
            armorDmg,
            hullDmg,
            totalDmg: shieldDmg + armorDmg + hullDmg,
            shieldBreaks: Math.round(b.shieldBreaks || 0),
            kills: Math.round(b.kills || 0)
          };
        });
      }

      const weaponsTaken = {};
      let totalHullTaken = 0;
      if (src && src.damageTakenByWeapon) {
        Object.keys(src.damageTakenByWeapon).forEach((wId) => {
          const b = src.damageTakenByWeapon[wId];
          if (!b) return;
          const shieldDmg = Math.round(b.shieldDmg || 0);
          const armorDmg = Math.round(b.armorDmg || 0);
          const hullDmg = Math.round(b.hullDmg || 0);
          totalHullTaken += hullDmg;
          weaponsTaken[wId] = {
            hits: Math.round(b.hits || 0),
            shieldDmg,
            armorDmg,
            hullDmg,
            totalDmg: shieldDmg + armorDmg + hullDmg,
            shieldBreaks: Math.round(b.shieldBreaks || 0)
          };
        });
      }

      // 3. Two-way PD & ordnance interception
      const allyFired = tr.allyOrdnanceFired || {};
      const allyInt = tr.allyOrdnanceIntercepted || {};
      const enemyFired = tr.enemyOrdnanceFired || {};
      const enemyInt = tr.enemyOrdnanceIntercepted || {};
      const enemyHits = tr.enemyOrdnanceHitsOnAllies || {};
      const thermiteFired = allyFired.thermite_rockets || 0;
      const thermitePdKills = allyInt.thermite_rockets || 0;
      const enemyThermiteFired = enemyFired.thermite_rockets || 0;
      const enemyThermitePdKills = enemyInt.thermite_rockets || 0;
      const enemyPincerFired = enemyFired.pincer_cruise || 0;
      const enemyPincerHits = enemyHits.pincer_cruise || 0;
      const playerMissilesShotDown =
        (g.matchStats && g.matchStats.playerMissilesShotDown) ||
        (src && src.playerControls && src.playerControls.missilesShotDown) ||
        0;

      const ordnance = {
        thermiteFired,
        thermitePdKills,
        thermitePdInterceptPct: thermiteFired > 0 ? Math.min(100, round1((thermitePdKills / thermiteFired) * 100)) : null,
        enemyThermiteFired,
        enemyThermitePdKills,
        enemyThermitePdInterceptPct: enemyThermiteFired > 0 ? Math.min(100, round1((enemyThermitePdKills / enemyThermiteFired) * 100)) : null,
        enemyPincerFired,
        enemyPincerHits,
        enemyPincerHitPct: enemyPincerFired > 0 ? Math.min(100, round1((enemyPincerHits / enemyPincerFired) * 100)) : null,
        playerMissilesShotDown,
        allyFired: Object.assign({}, allyFired),
        allyIntercepted: Object.assign({}, allyInt),
        enemyFired: Object.assign({}, enemyFired),
        enemyIntercepted: Object.assign({}, enemyInt)
      };

      // 4. Specials: Thermite quadrant burn & Ion disabled mounts
      const specials = {
        quadBurnDmgDealt: Math.round(tr.quadBurnDmgDealt || 0),
        quadBurnDmgTaken: Math.round(tr.quadBurnDmgTaken || 0),
        ionMountsDisabled: Math.round(tr.ionMountsDisabled || 0)
      };

      // 5. Pacing, controls & performance
      let avgCombatDistM = 0;
      let minCombatDistM = null;
      let p50DistM = 0;
      if (src && src._rt && Array.isArray(src._rt.distSamples) && src._rt.distSamples.length > 0) {
        const ds = src._rt.distSamples;
        const sorted = ds.slice().sort((x, y) => x - y);
        const sum = ds.reduce((acc, v) => acc + v, 0);
        avgCombatDistM = Math.round(sum / ds.length);
        minCombatDistM = Math.round(sorted[0]);
        p50DistM = Math.round(sorted[Math.floor(sorted.length * 0.5)]);
      } else if (src && src.pacing) {
        avgCombatDistM = Math.round(src.pacing.avgCombatDistM || 0);
        minCombatDistM = src.pacing.minCombatDistM !== null && src.pacing.minCombatDistM !== undefined ? Math.round(src.pacing.minCombatDistM) : null;
        p50DistM = Math.round(src.pacing.p50DistM || 0);
      }

      const pacing = {
        firstContactSec: src && src.pacing ? src.pacing.firstContactSec : null,
        avgCombatDistM,
        minCombatDistM,
        p50DistM
      };

      const pc = (src && src.playerControls) || {};
      const sm = pc.shieldModeSec || {};
      const controls = {
        shieldModeSec: {
          balanced: round1(sm.balanced || 0),
          high_shields: round1(sm.high_shields || 0),
          high_engines: round1(sm.high_engines || 0)
        },
        qShifts: Math.round(pc.qShifts || 0),
        boostSec: round1(pc.boostSec || 0),
        lmbShots: Math.round(pc.lmbShots || 0),
        rmbShots: Math.round(pc.rmbShots || 0),
        mmbShots: Math.round(pc.mmbShots || 0),
        secCapFireSec: round1(pc.secCapFireSec || 0),
        secCapLockouts: Math.round(tr.secCapLockouts || 0),
        playerMissilesShotDown
      };

      let avgFps = null;
      let minFps = null;
      if (Array.isArray(tr.fpsSamples) && tr.fpsSamples.length >= 3) {
        let sum = 0;
        let lo = Infinity;
        for (let i = 0; i < tr.fpsSamples.length; i++) {
          const f = tr.fpsSamples[i];
          sum += f;
          if (f < lo) lo = f;
        }
        avgFps = Math.round(sum / tr.fpsSamples.length);
        minFps = Math.round(lo);
      }

      // Derived balance ratios used by scenario metricChecks
      const enemyRotaryHullDmg = (weaponsTaken.flak_cannon && weaponsTaken.flak_cannon.hullDmg) || 0;
      const playerRotaryHullDmg = (weaponsDealt.flak_cannon && weaponsDealt.flak_cannon.hullDmg) || 0;
      const playerPlasmaTotalDmg = (weaponsDealt.plasma_cannon && weaponsDealt.plasma_cannon.totalDmg) || 0;
      const playerSiphonDmg = (weaponsDealt.ion_cannon && weaponsDealt.ion_cannon.totalDmg) || 0;

      const derived = {
        enemyRotaryHullSharePct: totalHullTaken >= 10 ? round1((enemyRotaryHullDmg / totalHullTaken) * 100) : null,
        playerRotaryVsLmbRatio: playerPlasmaTotalDmg >= 20 ? round2(playerRotaryHullDmg / playerPlasmaTotalDmg) : null,
        ionImpactScore: specials.ionMountsDisabled + (playerSiphonDmg >= 40 ? 1 : 0)
      };

      return {
        loadouts: { player: playerLoadout, enemies: enemyLoadouts },
        fleetEnd,
        weaponsDealt,
        weaponsTaken,
        ordnance,
        specials,
        pacing,
        controls,
        perf: { avgFps, minFps },
        derived
      };
    }

    /** Evaluate scenario criteria.metricChecks against live/final run telemetry */
    _evaluateCriteria(sc, run, telemetry) {
      const checks = (sc && sc.criteria && Array.isArray(sc.criteria.metricChecks)) ? sc.criteria.metricChecks : [];
      const root = Object.assign(
        {
          elapsedSec: round1(run ? run.elapsedSec : 0),
          timings: (run && run.timings) || {},
          counts: (run && run.counts) || {}
        },
        telemetry || {}
      );

      let passedCount = 0;
      let failedCount = 0;
      let skippedCount = 0;
      const items = checks.map((chk) => {
        const raw = resolveMetricPath(root, chk.metric);
        const actual = raw !== null && raw !== undefined && isFinite(Number(raw)) ? round2(Number(raw)) : null;
        const target = Number(chk.value);
        let status = 'fail';
        if (actual === null) {
          status = chk.optionalIfNull ? 'na' : 'fail';
        } else if (chk.op === '>=') {
          status = actual >= target ? 'pass' : 'fail';
        } else if (chk.op === '<=') {
          status = actual <= target ? 'pass' : 'fail';
        } else if (chk.op === '>') {
          status = actual > target ? 'pass' : 'fail';
        } else if (chk.op === '<') {
          status = actual < target ? 'pass' : 'fail';
        } else if (chk.op === '==') {
          status = actual === target ? 'pass' : 'fail';
        }
        if (status === 'pass') passedCount++;
        else if (status === 'na') skippedCount++;
        else failedCount++;

        return {
          id: chk.id,
          label: chk.label,
          metric: chk.metric,
          op: chk.op,
          target,
          actual,
          status
        };
      });

      return {
        passedCount,
        failedCount,
        skippedCount,
        totalCount: items.length,
        items
      };
    }

    _formatTeleSummaryPills(run, tele) {
      if (!tele) return '';
      const pills = [];
      const fe = tele.fleetEnd || {};
      pills.push(`<span>TIME <strong>${round1(run.elapsedSec)}s</strong></span>`);
      if (fe.playerHullPct !== null && fe.playerHullPct !== undefined) {
        pills.push(`<span>YOU <strong>${fe.playerHullPct}% HP</strong></span>`);
      }
      pills.push(`<span>FOES <strong>${fe.enemyAlive}/${fe.enemyTotal}</strong> (min ${fe.enemyMinHullPct}%)</span>`);

      const dealtEntries = Object.entries(tele.weaponsDealt || {})
        .filter(([, b]) => b && b.totalDmg > 0)
        .sort((a, b) => b[1].totalDmg - a[1].totalDmg);
      if (dealtEntries.length > 0) {
        const [wId, b] = dealtEntries[0];
        pills.push(`<span>TOP DEALT <strong>${escapeHtml(shortWeaponName(wId))} ${b.totalDmg}</strong></span>`);
      }
      const takenEntries = Object.entries(tele.weaponsTaken || {})
        .filter(([, b]) => b && b.totalDmg > 0)
        .sort((a, b) => b[1].totalDmg - a[1].totalDmg);
      if (takenEntries.length > 0) {
        const [wId, b] = takenEntries[0];
        pills.push(`<span>TOP TAKEN <strong>${escapeHtml(shortWeaponName(wId))} ${b.totalDmg}</strong></span>`);
      }
      const ord = tele.ordnance || {};
      if (ord.thermiteFired > 0) {
        pills.push(`<span>ENEMY PD <strong>${ord.thermitePdKills}/${ord.thermiteFired} (${ord.thermitePdInterceptPct ?? 0}%)</strong></span>`);
      }
      if (ord.enemyPincerFired > 0) {
        pills.push(`<span>ENEMY PINCER <strong>${ord.enemyPincerHits}/${ord.enemyPincerFired} (${ord.enemyPincerHitPct ?? 0}%)</strong></span>`);
      }
      if (tele.specials && tele.specials.quadBurnDmgDealt > 0) {
        pills.push(`<span>THERMITE BURN <strong>${tele.specials.quadBurnDmgDealt}</strong></span>`);
      }
      if (tele.specials && tele.specials.ionMountsDisabled > 0) {
        pills.push(`<span>ION FRIES <strong>${tele.specials.ionMountsDisabled}</strong></span>`);
      }
      if (tele.perf && tele.perf.avgFps !== null) {
        pills.push(`<span>FPS <strong>${tele.perf.avgFps}</strong> (min ${tele.perf.minFps})</span>`);
      }
      return pills.join('');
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
      const telemetry = this._buildTelemetrySnapshot();
      const criteriaEval = this._evaluateCriteria(this.currentScenario, this.currentRun, telemetry);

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
        telemetry,
        criteriaEval,
        errors: this.currentRun.errors.slice(),
        feedback: null
      });
      this._publishStatus();
      this._launchScenarioAt(this.currentIndex + 1);
    }

    /** Keep playtest HUD hidden during Pause / Victory / Defeat overlays and completely off during mobile combat */
    syncHudVisibility() {
      const isMob = this._isMobileMode();
      const hasLiveRun =
        !this.autoMode &&
        this.active &&
        Boolean(this.currentScenario) &&
        Boolean(this.currentRun) &&
        !this._modalOpen;
      const shouldShowDesktopHud =
        !isMob &&
        hasLiveRun &&
        Boolean(this.game && this.game.state === 'PLAYING');
      if (this._elHud) {
        this._elHud.classList.toggle('hidden', !shouldShowDesktopHud);
      }
      if (typeof document !== 'undefined' && document.documentElement && document.documentElement.classList) {
        document.documentElement.classList.toggle('hb-playtest-active', shouldShowDesktopHud);
      }
      this._syncMobilePauseBar();
    }

    /** Mobile playtest controls live inside the Pause menu instead of a persistent top combat strip */
    _syncMobilePauseBar() {
      if (typeof document === 'undefined') return;
      const bar = document.getElementById('mobile-pause-playtest');
      if (!bar) return;
      const isMob = this._isMobileMode();
      const shouldShow =
        isMob &&
        !this.autoMode &&
        this.active &&
        Boolean(this.currentScenario) &&
        Boolean(this.currentRun) &&
        !this._modalOpen;
      bar.classList.toggle('hidden', !shouldShow);
      if (!shouldShow) return;

      const total = (this.playlist && this.playlist.scenarios ? this.playlist.scenarios.length : 0);
      const shortTitle =
        (this.currentScenario && (this.currentScenario.shortTitle || this.currentScenario.title)) || '';
      bar.innerHTML = `
        <span class="mpp-label">PLAYTEST ${this.currentIndex + 1}/${total}${shortTitle ? ` · ${escapeHtml(shortTitle)}` : ''}</span>
        <div class="mpp-actions">
          <button type="button" class="mpp-btn mpp-btn-primary" data-pt-pause="rate">RATE NOW</button>
          <button type="button" class="mpp-btn" data-pt-pause="exit">SAVE &amp; EXIT</button>
        </div>
      `;
      bar.onclick = (ev) => {
        const btn = ev.target && ev.target.closest ? ev.target.closest('button') : null;
        if (!btn) return;
        const act = btn.getAttribute('data-pt-pause');
        if (act === 'rate') {
          this.openQuestionnaireModal(false);
        } else if (act === 'exit') {
          this.pauseAndSaveSuite();
        }
      };
    }

    _renderHud() {
      if (this.autoMode || !this._ensureDom()) return;
      if (!this.active || !this.currentScenario || !this.currentRun) {
        this.syncHudVisibility();
        return;
      }
      const sc = this.currentScenario;
      const run = this.currentRun;
      const total = (this.playlist.scenarios || []).length;
      const isMob = this._isMobileMode();
      this._elHud.classList.toggle('pt-hud-mobile', isMob);

      if (isMob) {
        // Mobile omits the top combat playtest strip for full-screen real estate;
        // RATE NOW and SAVE & EXIT live inside the Pause overlay (#mobile-pause-playtest).
        this._elHud.innerHTML = '';
        this.syncHudVisibility();
        return;
      }

      const msHtml = (sc.milestones || [])
        .map((m) => {
          const done = Boolean(run.milestones[m.id]);
          return `<div class="pt-ms-row ${done ? 'pt-ms-done' : ''}"><span>${done ? '✓' : '○'}</span><span>${escapeHtml(m.label)}</span></div>`;
        })
        .join('');
      const lookFor = (sc.criteria && Array.isArray(sc.criteria.lookFor)) ? sc.criteria.lookFor.slice(0, 2) : [];
      const lookHtml = lookFor.length > 0
        ? `<div class="pt-hud-criteria"><div class="pt-hud-crit-head">LOOK FOR</div>${lookFor.map((t) => `<div class="pt-hud-crit-item">• ${escapeHtml(t)}</div>`).join('')}</div>`
        : '';

      this._elHud.innerHTML = `
        <div class="pt-hud-head">
          <span class="pt-hud-badge">PLAYTEST ${this.currentIndex + 1} / ${total}</span>
          <span class="pt-hud-tag">${escapeHtml(sc.tag || '')}</span>
        </div>
        <div class="pt-hud-title">${escapeHtml(sc.title)}</div>
        <div class="pt-hud-note">${escapeHtml(sc.focusNote || '')}</div>
        <div class="pt-hud-ms">${msHtml}</div>
        ${lookHtml}
        <div class="pt-hud-actions">
          <button type="button" class="pt-hud-btn pt-hud-btn-primary" data-pt-hud="rate">RATE &amp; NEXT →</button>
          <button type="button" class="pt-hud-btn ${this.autoPilot ? 'pt-hud-btn-on' : ''}" data-pt-hud="autopilot">${this.autoPilot ? 'AUTO: ON' : 'AUTO: OFF'}</button>
          <button type="button" class="pt-hud-btn" data-pt-hud="restart" title="Restart Scenario">↺</button>
          <button type="button" class="pt-hud-btn" data-pt-hud="exit" title="Save progress &amp; exit to menu (resume anytime)">💾 EXIT</button>
        </div>
      `;
      this.syncHudVisibility();

      this._elHud.onclick = (ev) => {
        const btn = ev.target && ev.target.closest ? ev.target.closest('button') : null;
        if (!btn) return;
        const act = btn.getAttribute('data-pt-hud');
        if (act === 'rate') {
          this.openQuestionnaireModal(false);
        } else if (act === 'toggle-info') {
          this._mobileHudExpanded = !this._mobileHudExpanded;
          this._renderHud();
        } else if (act === 'autopilot') {
          this.autoPilot = !this.autoPilot;
          this._renderHud();
        } else if (act === 'restart') {
          this._launchScenarioAt(this.currentIndex);
        } else if (act === 'exit') {
          this.pauseAndSaveSuite();
        }
      };
    }

    /** Pause combat & show the fast 1-click Post-Scenario Feedback Questionnaire */
    openQuestionnaireModal(fromMatchEnd) {
      if (!this._ensureDom() || !this.currentScenario || !this.currentRun) return;
      const g = this.game;
      const isMob = this._isMobileMode();
      if (!fromMatchEnd && g.state === 'PLAYING') {
        g.state = 'PAUSED';
        g.world.tacticalPaused = false;
        if (g.keys && typeof g.keys.clear === 'function') g.keys.clear();
        if (g.audio) g.audio.updateContinuous(g.world.player, false, g.world);
      }
      if (g && g.hud && g.hud.overlayPause) {
        g.hud.overlayPause.classList.add('hidden');
      }
      if (isMob && g.touchControls) {
        g.touchControls.reset();
        g.touchControls.setScreenState('PAUSED');
      }
      this._modalOpen = true;
      this.syncHudVisibility();

      const sc = this.currentScenario;
      const pl = this.playlist;
      const total = (pl.scenarios || []).length;
      const isLast = this.currentIndex >= total - 1;
      const liveTelemetry = this._buildTelemetrySnapshot();
      const liveCriteria = this._evaluateCriteria(sc, this.currentRun, liveTelemetry);

      const state = {
        verdict: null,
        answers: {},
        tags: new Set(),
        note: ''
      };

      const teleStripHtml = this._formatTeleSummaryPills(this.currentRun, liveTelemetry);
      const critObj = sc.criteria || {};
      const checksHtml = (liveCriteria.items || [])
        .map((c) => {
          const badge = c.status === 'pass' ? 'PASS' : c.status === 'na' ? 'N/A' : 'MISS';
          const valStr = c.actual !== null ? `${c.actual} ${c.op} ${c.target}` : `— (target ${c.op} ${c.target})`;
          return `<div class="pt-crit-row"><span class="pt-crit-pill pt-crit-${c.status}">${badge}</span><span class="pt-crit-label">${escapeHtml(c.label)}</span><span class="pt-crit-val">${escapeHtml(valStr)}</span></div>`;
        })
        .join('');
      const lookForHtml = (critObj.lookFor || []).map((t) => `<li>${escapeHtml(t)}</li>`).join('');
      const redFlagsHtml = (critObj.redFlags || []).map((t) => `<li>${escapeHtml(t)}</li>`).join('');
      const criteriaBoxHtml =
        teleStripHtml || checksHtml || lookForHtml
          ? `
          <div class="pt-criteria-box">
            ${teleStripHtml ? `<div class="pt-tele-strip">${teleStripHtml}</div>` : ''}
            ${checksHtml ? `<div class="pt-crit-checks"><div class="pt-crit-subhead">OBJECTIVE CHECKS (${liveCriteria.passedCount}/${liveCriteria.totalCount - liveCriteria.skippedCount} MET)</div>${checksHtml}</div>` : ''}
            ${
              lookForHtml || redFlagsHtml
                ? `<details class="pt-criteria-details"><summary>What we're looking for &amp; red flags</summary>
                    ${lookForHtml ? `<ul class="pt-criteria-list">${lookForHtml}</ul>` : ''}
                    ${redFlagsHtml ? `<div class="pt-criteria-rf-title">RED FLAGS</div><ul class="pt-criteria-list pt-criteria-redflag">${redFlagsHtml}</ul>` : ''}
                  </details>`
                : ''
            }
          </div>`
          : '';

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

      const notePlaceholder = isMob
        ? 'e.g., heading stick felt smooth, boost/missiles easy to hit, radar clear...'
        : 'e.g., shattered prow looked great, plasma felt slightly slow...';

      this._elModal.innerHTML = `
        <div class="pt-modal-card pt-quiz-card">
          <div class="pt-modal-head">
            <div>
              <div class="pt-eyebrow">${isMob ? 'MOBILE ' : ''}SCENARIO ${this.currentIndex + 1} / ${total} FEEDBACK</div>
              <h2 class="pt-modal-title">${escapeHtml(sc.title)}</h2>
            </div>
            <button type="button" class="btn-secondary pt-btn-xs" data-pt-qact="resume">${fromMatchEnd ? '↺ REPLAY' : '↩ RESUME'}</button>
          </div>

          ${criteriaBoxHtml}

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
            <textarea id="pt-feedback-note" class="pt-note-input" rows="2" placeholder="${escapeHtml(notePlaceholder)}"></textarea>
          </div>

          <div class="pt-modal-actions">
            <button type="button" class="btn-primary pt-btn-main" data-pt-qact="submit">
              ${isLast ? '✓ FINISH &amp; VIEW REPORT' : 'SUBMIT &amp; NEXT SCENARIO →'}
            </button>
            ${isLast ? '' : '<button type="button" class="btn-secondary pt-btn-sub" data-pt-qact="submit-pause">💾 SUBMIT &amp; PAUSE</button>'}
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
            if (g.hud && typeof g.hud.setScreenState === 'function') {
              g.hud.setScreenState('PLAYING', g.matchStats);
            }
            if (isMob && g.touchControls) {
              g.touchControls.setScreenState('PLAYING');
            }
            this.syncHudVisibility();
            if (g.canvas && typeof g.canvas.focus === 'function') g.canvas.focus();
          }
          return;
        }
        if (act === 'skip') {
          this._recordHumanResult(null, true);
          const nextIdx = this._findNextUncompletedIndex(this.currentIndex);
          if (nextIdx >= 0) this._launchScenarioAt(nextIdx);
          else this._finishSuite();
          return;
        }
        if (act === 'submit' || act === 'submit-pause' || act === 'finish-now') {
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
          if (act === 'submit-pause') {
            this.pauseAndSaveSuite();
          } else if (act === 'finish-now') {
            this._finishSuite();
          } else {
            const nextIdx = this._findNextUncompletedIndex(this.currentIndex);
            if (nextIdx >= 0) this._launchScenarioAt(nextIdx);
            else this._finishSuite();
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
      const telemetry = this._buildTelemetrySnapshot();
      const criteriaEval = this._evaluateCriteria(this.currentScenario, this.currentRun, telemetry);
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
        telemetry,
        criteriaEval,
        errors: this.currentRun.errors.slice(),
        feedback
      };
      entry.aiComparison = this._compareAgainstAiBaseline(entry.scenarioId, entry);
      const existingIdx = this.results.findIndex((r) => r && r.scenarioId === entry.scenarioId);
      if (existingIdx >= 0) {
        this.results[existingIdx] = entry;
      } else {
        this.results.push(entry);
      }
      this._saveProgress();
      // Incremental auto-save after EVERY scenario so partial runs are never lost and land in the log folder immediately!
      if (!this.autoMode) {
        const liveReport = this.buildReportObject();
        this._persistReportLocal(liveReport);
        this.saveReportToLinkedFolder(liveReport, { promptToLink: false, allowReconnect: true });
      }
    }

    buildReportObject() {
      const v = HB.VERSION || {};
      const isMob = this._isMobileMode() || (this.playlist && this.playlist.platform === 'mobile');
      const passedCount = this.results.filter((r) => r.passed).length;
      const compared = this.results.filter((r) => r.aiComparison && r.aiComparison.alignment !== 'UNRATED');
      const matches = compared.filter((r) => r.aiComparison.alignment === 'MATCH').length;
      const close = compared.filter((r) => r.aiComparison.alignment === 'CLOSE').length;
      const gaps = compared.filter((r) => r.aiComparison.alignment === 'SURPRISE_GAP').length;
      const base = !isMob ? (HB.Data && HB.Data.PLAYTEST_AI_BASELINE) : null;
      return {
        schema: 'bitter_orbit_playtest_report_v1',
        platform: isMob ? 'mobile' : 'desktop',
        deviceInfo: isMob ? this._collectMobileDeviceInfo() : null,
        sessionId: this.sessionId || `pt_${nowIsoStamp()}`,
        startedAt: this.startedAt || new Date().toISOString(),
        finishedAt: new Date().toISOString(),
        version: v.semver || '0.19.18',
        buildTag: v.tag || this.playlist.updatedFor || 'dev',
        playlistId: this.playlist.playlistId,
        playlistTitle: this.playlist.title,
        shipId: this.playlist.shipId || null,
        shipClass: this.playlist.shipClass || null,
        mode: this.autoMode ? 'automated' : 'human',
        aiBaselineRef: base ? { generatedAt: base.generatedAt, buildTag: base.buildTag, playlistId: base.playlistId } : null,
        summary: {
          completed: this.results.length,
          totalScenarios: (this.playlist.scenarios || []).length,
          technicalPassCount: passedCount,
          runtimeErrorCount: this.runtimeErrors.length,
          aiAlignment: compared.length > 0 ? { compared: compared.length, matches, close, surpriseGaps: gaps } : null
        },
        results: (() => {
          const order = new Map(((this.playlist && this.playlist.scenarios) || []).map((sc, idx) => [sc.id, idx]));
          return this.results.slice().sort((a, b) => {
            const ia = order.has(a.scenarioId) ? order.get(a.scenarioId) : 999;
            const ib = order.has(b.scenarioId) ? order.get(b.scenarioId) : 999;
            return ia - ib;
          });
        })(),
        runtimeErrors: this.runtimeErrors
      };
    }

    buildMarkdownSummary(report) {
      const r = report || this.buildReportObject();
      const lines = [];
      const isMob = r.platform === 'mobile' || Boolean(r.deviceInfo);
      lines.push(`# BITTER ORBIT ${isMob ? 'Mobile ' : ''}Playtest Report — ${r.playlistTitle}`);
      const shipPart = r.shipClass ? ` · **Ship**: \`${r.shipClass}\`` : '';
      lines.push(`- **Build**: \`${r.buildTag}\` (${r.version})${shipPart} · **Playlist**: \`${r.playlistId}\` · **Mode**: \`${r.mode}\``);
      if (r.deviceInfo) {
        const d = r.deviceInfo;
        lines.push(`- **Device**: \`${d.viewport}\` (${d.orientation}, DPR ${d.dpr ?? '?'}) · **Controls**: aimAssist=\`${d.aimAssist}\`, hand=\`${d.handedness}\`, size=\`${d.controlSize}\`, autoZoom=\`${d.autoZoom}\``);
      }
      const align = r.summary && r.summary.aiAlignment;
      const alignStr = align
        ? ` · **AI Alignment**: ${align.matches} match / ${align.close} close / ${align.surpriseGaps} surprise gap(s)`
        : '';
      lines.push(`- **Completed**: ${r.summary.completed}/${r.summary.totalScenarios} · **Runtime Errors**: ${r.summary.runtimeErrorCount}${alignStr}`);
      lines.push('');
      lines.push('| # | Scenario | Human Verdict | AI Predicted | Criteria | Answers / Tags | Note | Telemetry |');
      lines.push('|---:|---|---|---|---|---|---|---|');
      r.results.forEach((item, idx) => {
        const fb = item.feedback;
        const verdict = fb ? fb.verdict.toUpperCase() : item.outcome.toUpperCase();
        const cmp = item.aiComparison;
        const aiVer = cmp ? `${cmp.aiVerdict.toUpperCase()} (${cmp.alignment})` : '—';
        const ce = item.criteriaEval;
        const critCell = ce && ce.totalCount > 0 ? `${ce.passedCount}/${ce.totalCount - ce.skippedCount}` : '—';
        const ans = fb && fb.answers
          ? Object.entries(fb.answers).map(([k, val]) => `${k}: ${val}`).join('; ')
          : '';
        const tags = fb && fb.tags && fb.tags.length ? `[${fb.tags.join(', ')}]` : '';
        const ansCell = [ans, tags].filter(Boolean).join(' ') || '—';
        const noteCell = (fb && fb.note ? fb.note : '—').replace(/\|/g, '/');
        const tel = item.telemetry || {};
        const fe = tel.fleetEnd || {};
        const ord = tel.ordnance || {};
        const sp = tel.specials || {};
        const parts = [`${item.elapsedSec}s`];
        if (fe.playerHullPct !== null && fe.playerHullPct !== undefined) parts.push(`P:${fe.playerHullPct}%`);
        if (fe.enemyTotal) parts.push(`E:${fe.enemyAlive}/${fe.enemyTotal} (min ${fe.enemyMinHullPct}%)`);
        const topDealt = Object.entries(tel.weaponsDealt || {})
          .filter(([, b]) => b && b.totalDmg > 0)
          .sort((a, b) => b[1].totalDmg - a[1].totalDmg)[0];
        if (topDealt) parts.push(`dealt:${shortWeaponName(topDealt[0])} ${topDealt[1].totalDmg}`);
        const topTaken = Object.entries(tel.weaponsTaken || {})
          .filter(([, b]) => b && b.totalDmg > 0)
          .sort((a, b) => b[1].totalDmg - a[1].totalDmg)[0];
        if (topTaken) parts.push(`taken:${shortWeaponName(topTaken[0])} ${topTaken[1].totalDmg}`);
        if (ord.thermiteFired > 0) parts.push(`PD:${ord.thermitePdKills}/${ord.thermiteFired}(${ord.thermitePdInterceptPct ?? 0}%)`);
        if (ord.enemyPincerFired > 0) parts.push(`Pincer:${ord.enemyPincerHits}/${ord.enemyPincerFired}(${ord.enemyPincerHitPct ?? 0}%)`);
        if (sp.quadBurnDmgDealt > 0) parts.push(`burn:${sp.quadBurnDmgDealt}`);
        if (sp.ionMountsDisabled > 0) parts.push(`ionOff:${sp.ionMountsDisabled}`);
        if (tel.perf && tel.perf.avgFps !== null) parts.push(`${tel.perf.avgFps}fps`);
        lines.push(`| ${idx + 1} | **${item.title}** | **${verdict}** | ${aiVer} | ${critCell} | ${ansCell.replace(/\|/g, '/')} | ${noteCell} | ${parts.join(' · ').replace(/\|/g, '/')} |`);
      });

      const failedCrit = r.results.filter((it) => it.criteriaEval && it.criteriaEval.failedCount > 0);
      if (failedCrit.length > 0) {
        lines.push('');
        lines.push('### Objective Criteria Misses');
        failedCrit.forEach((it) => {
          (it.criteriaEval.items || [])
            .filter((c) => c.status === 'fail')
            .forEach((c) => {
              lines.push(`- **${it.title}** — ${c.label}: actual \`${c.actual ?? 'null'}\` (target \`${c.op} ${c.target}\`)`);
            });
        });
      }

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
      if (!HB.Storage || !report) return;
      const key = this._getStorageKey();
      const list = HB.Storage.getJSON(key, []);
      const arr = Array.isArray(list) ? list : [];
      const existingIdx = report.sessionId
        ? arr.findIndex((item) => item && item.sessionId === report.sessionId)
        : -1;
      if (existingIdx >= 0) {
        arr[existingIdx] = report;
      } else {
        arr.push(report);
      }
      HB.Storage.setJSON(key, arr.slice(-30));
    }

    async saveReportToLinkedFolder(report, opts) {
      const options = opts || {};
      const promptToLink = options.promptToLink !== false;
      const allowReconnect = options.allowReconnect !== false;
      const tel = this.game && this.game.telemetry;
      if (!tel || !tel.dirSupported) {
        return { ok: false, reason: 'unsupported' };
      }
      if (tel.dirHandle && tel.dirPermission === 'prompt' && allowReconnect && typeof tel.reconnectFolder === 'function') {
        await tel.reconnectFolder();
      }
      if (!tel.dirHandle || tel.dirPermission !== 'granted') {
        if (!promptToLink) {
          return { ok: false, reason: tel.dirHandle ? 'prompt' : 'unlinked' };
        }
        const linked = await tel.linkFolder();
        if (!linked || !linked.ok) return linked || { ok: false, reason: 'cancelled' };
      }
      const md = this.buildMarkdownSummary(report);
      if (typeof tel.writePlaytestReportToFolder === 'function') {
        return tel.writePlaytestReportToFolder(report, md);
      }
      try {
        const fname = `playtest_${report.sessionId || nowIsoStamp()}.json`;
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
      a.download = `playtest_${report.sessionId || nowIsoStamp()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    /** Build an ASCII-compact Markdown report that fits cleanly inside GitHub's ~8KB issue URL limit even for 7+ scenarios */
    buildCompactGitHubSummary(report, opts) {
      const r = report || this.buildReportObject();
      const o = opts || {};
      const includeDeltas = o.includeDeltas !== false;
      const includeCriteria = o.includeCriteria !== false;
      const lines = [];
      const align = r.summary && r.summary.aiAlignment;
      const alignStr = align
        ? ` | AI: ${align.matches}M/${align.close}C/${align.surpriseGaps}G`
        : '';
      const shipStr = r.shipClass ? ` | **Ship:** \`${r.shipClass}\`` : '';
      lines.push(`**Build:** \`${r.buildTag}\`${shipStr} | **Playlist:** \`${r.playlistId}\` | **Done:** ${r.summary.completed}/${r.summary.totalScenarios} | **Err:** ${r.summary.runtimeErrorCount}${alignStr}`);
      if (r.deviceInfo) {
        const d = r.deviceInfo;
        lines.push(`**Mobile:** ${d.viewport} (${d.orientation}, dpr:${d.dpr ?? '?'}) | assist:${d.aimAssist} hand:${d.handedness} size:${d.controlSize} zoom:${d.autoZoom}`);
      }
      lines.push('');
      lines.push('| # | Scenario | Verdict | Crit | Answers & Note | Key Stats |');
      lines.push('|---:|---|---|---|---|---|');
      (r.results || []).forEach((item, idx) => {
        const fb = item.feedback;
        const verdict = fb ? fb.verdict.toUpperCase() : (item.outcome || '').toUpperCase();
        const cmp = item.aiComparison;
        const aiShort = cmp ? ` (AI:${cmp.aiVerdict.toUpperCase()})` : '';
        const ce = item.criteriaEval;
        const critCell = ce && ce.totalCount > 0 ? `${ce.passedCount}/${ce.totalCount - ce.skippedCount}` : '-';
        const shortTitle = String(item.title || '').replace(/×/g, 'x').replace(/—/g, '-').slice(0, 44);
        const ans = fb && fb.answers
          ? Object.values(fb.answers).join('; ')
          : '';
        const tags = fb && fb.tags && fb.tags.length ? `[${fb.tags.join(',')}]` : '';
        const note = fb && fb.note ? `"${fb.note.slice(0, 200)}"` : '';
        const fbCell = [ans, tags, note].filter(Boolean).join(' ') || '-';

        const tel = item.telemetry || {};
        const fe = tel.fleetEnd || {};
        const ord = tel.ordnance || {};
        const sp = tel.specials || {};
        const parts = [`${item.elapsedSec}s`];
        if (fe.playerHullPct !== null && fe.playerHullPct !== undefined) parts.push(`P:${fe.playerHullPct}%`);
        if (fe.enemyTotal) parts.push(`E:${fe.enemyAlive}/${fe.enemyTotal}(${fe.enemyMinHullPct}%)`);
        const topDealt = Object.entries(tel.weaponsDealt || {})
          .filter(([, b]) => b && b.totalDmg > 0)
          .sort((a, b) => b[1].totalDmg - a[1].totalDmg)[0];
        if (topDealt) parts.push(`+${shortWeaponName(topDealt[0])}:${topDealt[1].totalDmg}`);
        const topTaken = Object.entries(tel.weaponsTaken || {})
          .filter(([, b]) => b && b.totalDmg > 0)
          .sort((a, b) => b[1].totalDmg - a[1].totalDmg)[0];
        if (topTaken) parts.push(`-${shortWeaponName(topTaken[0])}:${topTaken[1].totalDmg}`);
        if (ord.playerMissilesShotDown > 0) parts.push(`PD:${ord.playerMissilesShotDown}`);
        else if (ord.thermiteFired > 0) parts.push(`PD:${ord.thermitePdKills}/${ord.thermiteFired}`);
        if (ord.enemyPincerFired > 0) parts.push(`Pinc:${ord.enemyPincerHits}/${ord.enemyPincerFired}`);
        if (sp.quadBurnDmgDealt > 0) parts.push(`burn:${sp.quadBurnDmgDealt}`);
        if (sp.ionMountsDisabled > 0) parts.push(`ion:${sp.ionMountsDisabled}`);
        if (tel.perf && tel.perf.avgFps !== null) parts.push(`${tel.perf.avgFps}fps`);

        const clean = (t) => String(t || '').replace(/\|/g, '/').replace(/\r?\n/g, ' ');
        lines.push(`| ${idx + 1} | ${clean(shortTitle)} | **${verdict}**${aiShort} | ${critCell} | ${clean(fbCell)} | ${clean(parts.join(' '))} |`);
      });

      if (includeCriteria) {
        const misses = [];
        (r.results || []).forEach((it, idx) => {
          if (!it.criteriaEval || !it.criteriaEval.failedCount) return;
          (it.criteriaEval.items || [])
            .filter((c) => c.status === 'fail')
            .forEach((c) => {
              misses.push(`- #${idx + 1} ${c.id}: ${c.actual ?? 'null'} (tgt ${c.op} ${c.target})`);
            });
        });
        if (misses.length > 0) {
          lines.push('');
          lines.push('**Criteria Misses:**');
          lines.push(misses.join('\n'));
        }
      }

      if (includeDeltas) {
        const gaps = [];
        (r.results || []).forEach((it, idx) => {
          if (it.aiComparison && it.aiComparison.alignment === 'SURPRISE_GAP') {
            gaps.push(`- #${idx + 1}: AI ${it.aiComparison.aiVerdict.toUpperCase()} vs Human ${(it.aiComparison.humanVerdict || '').toUpperCase()}`);
          }
        });
        if (gaps.length > 0) {
          lines.push('');
          lines.push('**Surprise Gaps:**');
          lines.push(gaps.join('\n'));
        }
      }

      if (r.runtimeErrors && r.runtimeErrors.length > 0) {
        lines.push('');
        lines.push('**Runtime Errors:**');
        r.runtimeErrors.slice(0, 5).forEach((e) => lines.push(`- ${e.scenarioId || 'global'} @ ${e.t}s: ${String(e.message || '').slice(0, 100)}`));
      }
      return lines.join('\n');
    }

    _buildGitHubIssueUrl(report) {
      const isMob = report.platform === 'mobile' || Boolean(report.deviceInfo) || String(report.playlistId || '').startsWith('mobile_');
      const prefixTag = isMob ? '[Mobile Playtest]' : '[Playtest]';
      const labels = isMob ? 'playtest,mobile' : 'playtest';
      const title = `${prefixTag} ${String(report.playlistTitle || 'Playtest').slice(0, 68)} (${report.buildTag})`;
      const basePrefix = `https://github.com/${GITHUB_REPO}/issues/new?labels=${encodeURIComponent(labels)}&title=${encodeURIComponent(title)}&body=`;
      const makeUrl = (body) => basePrefix + encodeURIComponent(body);

      const fullBody = this.buildMarkdownSummary(report);
      const fullUrl = makeUrl(fullBody);
      if (fullUrl.length <= MAX_GITHUB_URL_LEN) {
        return { url: fullUrl, mode: 'full', fullBody };
      }

      const compactBody = this.buildCompactGitHubSummary(report, { includeDeltas: true, includeCriteria: true });
      const compactUrl = makeUrl(compactBody);
      if (compactUrl.length <= MAX_GITHUB_URL_LEN) {
        return { url: compactUrl, mode: 'compact', fullBody };
      }

      const leanBody = this.buildCompactGitHubSummary(report, { includeDeltas: false, includeCriteria: true });
      const leanUrl = makeUrl(leanBody);
      if (leanUrl.length <= MAX_GITHUB_URL_LEN) {
        return { url: leanUrl, mode: 'compact', fullBody };
      }

      const footer = '\n\n_(Trimmed to fit GitHub URL limit — full report copied to clipboard; paste to replace.)_';
      let body = this.buildCompactGitHubSummary(report, { includeDeltas: false, includeCriteria: false });
      while (body.length > 200 && makeUrl(body + footer).length > MAX_GITHUB_URL_LEN) {
        body = body.slice(0, Math.floor(body.length * 0.85));
      }
      return { url: makeUrl(body + footer), mode: 'trimmed', fullBody };
    }

    _openTabSafely(url) {
      if (typeof global.open !== 'function') return false;
      const win = global.open(url, '_blank');
      if (!win) return false;
      try {
        win.opener = null;
      } catch (_) {
        // Cross-origin opener assignment may throw in strict sandboxes
      }
      return true;
    }

    async _openGitHubIssue(report) {
      const built = this._buildGitHubIssueUrl(report);
      this._openTabSafely(built.url);
      let copied = false;
      try {
        if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(built.fullBody);
          copied = true;
        }
      } catch (_) {
        copied = false;
      }
      return { mode: built.mode, copied, urlLen: built.url.length };
    }

    _finishSuite() {
      const report = this.buildReportObject();
      this._persistReportLocal(report);
      this.active = false;
      this.currentScenario = null;
      this.currentRun = null;
      if (this._elHud) this._elHud.classList.add('hidden');
      if (typeof document !== 'undefined' && document.documentElement && document.documentElement.classList) {
        document.documentElement.classList.remove('hb-playtest-active');
      }
      this._publishStatus(report);

      if (this.autoMode) {
        // Automated headless runner reads window.__HB_PLAYTEST_STATUS__ directly
        return;
      }

      this._showSummaryModal(report);

      // Automatically write final report (.json + .md + playtest_latest.*) to linked log folder!
      this.saveReportToLinkedFolder(report, { promptToLink: false, allowReconnect: true }).then((res) => {
        const st = document.getElementById('pt-save-status');
        if (!st) return;
        if (res && res.ok) {
          st.textContent = `✓ Auto-saved ${res.filename} + .md + playtest_latest.json to ${res.dirName}/`;
        } else if (res && res.reason === 'prompt') {
          st.textContent = 'Click "SAVE TO LOG FOLDER" to reconnect your folder and auto-sync all playtest reports.';
        } else if (res && res.reason === 'unlinked') {
          st.textContent = 'Tip: click "SAVE TO LOG FOLDER" once to link your log folder for automatic AI sync.';
        }
      });
    }

    _showSummaryModal(report, opts) {
      if (!this._ensureDom()) return;
      const options = opts || {};
      const readOnly = Boolean(options.readOnly);
      const isMob = this._isMobileMode();
      if (isMob && this.game && this.game.touchControls) {
        this.game.touchControls.reset();
        this.game.touchControls.setScreenState('PAUSED');
      }
      this._modalOpen = true;
      let submitted = readOnly;
      const md = this.buildMarkdownSummary(report);

      const markSubmitted = () => {
        if (submitted) return;
        submitted = true;
        this._persistReportLocal(report);
        this._clearSavedProgress();
        const resumeBtn = this._elModal && this._elModal.querySelector('[data-pt-sum="resume-more"]');
        if (resumeBtn) resumeBtn.classList.add('hidden');
        const closeBtn = this._elModal && this._elModal.querySelector('.pt-modal-actions [data-pt-sum="close"]');
        if (closeBtn) closeBtn.textContent = 'DONE · RETURN TO MENU';
      };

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
          const ce = r.criteriaEval;
          const critBadge =
            ce && ce.totalCount > 0
              ? `<span class="pt-crit-pill pt-crit-${ce.failedCount === 0 ? 'pass' : 'fail'}">CHECKS ${ce.passedCount}/${ce.totalCount - ce.skippedCount}</span>`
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
                <div class="pt-sum-title"><strong>${escapeHtml(r.title)}</strong> <span class="pt-verdict-pill pt-v-${escapeHtml((r.feedback && r.feedback.verdict) || 'skip')}">${escapeHtml(v)}</span> ${critBadge} ${aiBadge}</div>
                ${ansText ? `<div class="pt-sum-sub">${escapeHtml(ansText)}</div>` : ''}
                ${note ? `<div class="pt-sum-note">"${escapeHtml(note)}"</div>` : ''}
                ${deltaLine}
              </div>
              <div class="pt-sum-time">${r.elapsedSec}s</div>
            </div>`;
        })
        .join('');

      const exportButtonsHtml = isMob
        ? `
            <button type="button" class="btn-primary pt-btn-main" data-pt-sum="github">🐙 FILE ON GITHUB</button>
            <button type="button" class="btn-secondary pt-btn-sub" data-pt-sum="copy">📋 COPY REPORT</button>
            <button type="button" class="btn-secondary pt-btn-sub" data-pt-sum="json">⬇ DOWNLOAD .JSON</button>
          `
        : `
            <button type="button" class="btn-primary pt-btn-main" data-pt-sum="copy">📋 COPY FOR AGENT / CHAT</button>
            <button type="button" class="btn-secondary pt-btn-sub" data-pt-sum="folder">📁 SAVE TO LOG FOLDER</button>
            <button type="button" class="btn-secondary pt-btn-sub" data-pt-sum="json">⬇ DOWNLOAD .JSON</button>
            <button type="button" class="btn-secondary pt-btn-sub" data-pt-sum="github">🐙 FILE ON GITHUB</button>
          `;

      const eyebrowText = readOnly
        ? `LAST SUBMITTED REPORT · ${escapeHtml(report.buildTag)}`
        : `${isMob ? 'MOBILE ' : ''}PLAYTEST COMPLETE · ${escapeHtml(report.buildTag)}`;
      const subText = readOnly
        ? 'Previous submitted report — re-copy or file again anytime, or start a fresh run from the menu:'
        : 'Submitting via GitHub, Copy, or Download automatically resets the suite for your next run:';
      const showResumeMore = !readOnly && report.summary.completed < report.summary.totalScenarios;
      const showSwitchShip = !isMob && this._getAvailableSuites().length > 1;
      const closeLabel = readOnly
        ? 'BACK TO MENU'
        : report.summary.completed >= report.summary.totalScenarios
          ? 'DONE · RETURN TO MENU'
          : 'SAVE & RETURN TO MENU';

      this._elModal.innerHTML = `
        <div class="pt-modal-card pt-summary-card">
          <div class="pt-modal-head">
            <div>
              <div class="pt-eyebrow">${eyebrowText}</div>
              <h2 class="pt-modal-title">${escapeHtml(report.playlistTitle)}</h2>
              <p id="pt-save-status" class="pt-modal-sub">${subText}</p>
            </div>
            <button type="button" class="btn-secondary pt-btn-xs" data-pt-sum="close">✕</button>
          </div>
          ${alignBanner}
          <div class="pt-sum-list">${rowsHtml || '<div class="pt-sum-sub">No scenarios completed.</div>'}</div>
          <div class="pt-export-grid">${exportButtonsHtml}</div>
          <div class="pt-modal-actions">
            ${showResumeMore ? `<button type="button" class="btn-primary pt-btn-sub" data-pt-sum="resume-more">▶ RESUME REMAINING (${report.summary.totalScenarios - report.summary.completed} LEFT)</button>` : ''}
            ${showSwitchShip ? `<button type="button" class="btn-secondary pt-btn-sub" data-pt-sum="switch-ship">⇄ TEST ANOTHER SHIP</button>` : ''}
            <button type="button" class="btn-secondary pt-btn-sub" data-pt-sum="close">${closeLabel}</button>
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
              markSubmitted();
              if (st) st.textContent = '✓ Copied report & reset playtest for next run (still viewable under Last Report).';
            }
          } catch (_) {
            if (st) st.textContent = 'Clipboard blocked — use File on GitHub or Download .JSON instead.';
          }
        } else if (act === 'folder') {
          const res = await this.saveReportToLinkedFolder(report);
          if (res && res.ok) markSubmitted();
          if (st) {
            st.textContent = res && res.ok
              ? `✓ Saved ${res.filename} to ${res.dirName}/ & reset playtest for next run.`
              : `Folder save skipped (${(res && res.reason) || 'not supported'}) — use Download .JSON.`;
          }
        } else if (act === 'json') {
          this._downloadReportJson(report);
          markSubmitted();
          if (st) st.textContent = '✓ Downloaded .json report & reset playtest for next run (still viewable under Last Report).';
        } else if (act === 'github') {
          const info = await this._openGitHubIssue(report);
          markSubmitted();
          if (st) {
            st.textContent =
              info.mode === 'full'
                ? '✓ Opened GitHub issue & reset playtest for next run (still viewable under Last Report).'
                : info.copied
                  ? `✓ Opened compact GitHub issue (${info.urlLen} chars) & reset playtest. Full report also copied!`
                  : `✓ Opened compact GitHub issue (${info.urlLen} chars) & reset playtest for next run.`;
          }
        } else if (act === 'resume-more') {
          const nextIdx = this._findNextUncompletedIndex(-1, report.results);
          this.startSuite({ autoMode: false, autoPilot: false, startIndex: Math.max(0, nextIdx), resumeSaved: true });
        } else if (act === 'switch-ship') {
          if (readOnly) {
            this.openLauncherModal();
            return;
          }
          if (submitted || report.summary.completed >= report.summary.totalScenarios) {
            this._clearSavedProgress();
          } else {
            this._saveProgress();
          }
          this.exitSuite();
          this.openLauncherModal();
        } else if (act === 'close') {
          if (readOnly) {
            this._closeModal();
            return;
          }
          if (submitted || report.summary.completed >= report.summary.totalScenarios) {
            this._clearSavedProgress();
          } else {
            this._saveProgress();
          }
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
      this._mobileHudExpanded = false;
      this._closeModal();
      if (this._elHud) this._elHud.classList.add('hidden');
      if (typeof document !== 'undefined' && document.documentElement && document.documentElement.classList) {
        document.documentElement.classList.remove('hb-playtest-active');
      }
      this._syncMobilePauseBar();
      this._restorePrePlaytestState();
      const g = this.game;
      if (g) {
        g.state = 'LANDING';
        if (g.hud && typeof g.hud.setScreenState === 'function') {
          g.hud.setScreenState('LANDING', g.matchStats);
        }
        if (g.touchControls && typeof g.touchControls.setScreenState === 'function') {
          g.touchControls.setScreenState('LANDING');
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
