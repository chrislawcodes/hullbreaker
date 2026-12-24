(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  const MOBILE_SCENARIOS = [
    {
      id: 'duel',
      label: '1v1 DUEL',
      sub: 'Fighter vs Fighter · Asteroids',
      apply(game) {
        game.gameMode = 'skirmish';
        game.arenaMode = 'asteroids';
        game.unionPresence = 'none';
        game.setForceConfig(
          {
            playerShipClass: 'fighter_mk1',
            allyFleet: HB.Data.makeFleet(),
            enemyFleet: HB.Data.makeFleet({ fighter_mk1: 1 })
          },
          true
        );
      }
    },
    {
      id: 'raid',
      label: '3v1 RAID',
      sub: 'Squadron vs Corvette · Asteroids',
      apply(game) {
        game.gameMode = 'skirmish';
        game.arenaMode = 'asteroids';
        game.unionPresence = 'none';
        game.setForceConfig(
          {
            playerShipClass: 'fighter_mk1',
            allyFleet: HB.Data.makeFleet({ fighter_mk1: 2 }),
            enemyFleet: HB.Data.makeFleet({ corvette_mk1: 1 })
          },
          true
        );
      }
    },
    {
      id: 'survival',
      label: 'SURVIVAL',
      sub: '5-Wave Gauntlet · Asteroids',
      apply(game) {
        game.gameMode = 'survival';
        game.arenaMode = 'asteroids';
        game.survivalMode = 'gauntlet';
        game.survivalIntensity = 'standard';
        game.unionPresence = 'none';
        game.setForceConfig(
          {
            playerShipClass: 'fighter_mk1',
            allyFleet: HB.Data.makeFleet(),
            enemyFleet: HB.Data.makeFleet({ fighter_mk1: 2 })
          },
          true
        );
      }
    },
    {
      id: 'orbit',
      label: 'ORBIT DUEL',
      sub: '1v1 Fighter · Planetary Gravity',
      apply(game) {
        game.gameMode = 'skirmish';
        game.arenaMode = 'planet';
        game.unionPresence = 'none';
        game.setForceConfig(
          {
            playerShipClass: 'fighter_mk1',
            allyFleet: HB.Data.makeFleet(),
            enemyFleet: HB.Data.makeFleet({ fighter_mk1: 1 })
          },
          true
        );
      }
    }
  ];

  const MOBILE_LOADOUTS = [
    {
      id: 'dogfighter',
      label: 'DOGFIGHTER',
      sub: 'Autocannon + Rockets',
      primary: 'ballistic_stream',
      secondary: 'dumbfire_rocket'
    },
    {
      id: 'swarm',
      label: 'INTERCEPTOR',
      sub: 'Autocannon + Missiles',
      primary: 'ballistic_stream',
      secondary: 'swarm_missile'
    },
    {
      id: 'brawler',
      label: 'BRAWLER',
      sub: 'Shrapnel + Rockets',
      primary: 'shrapnel_cone',
      secondary: 'dumbfire_rocket'
    },
    {
      id: 'hunter',
      label: 'HUNTER',
      sub: 'Shrapnel + Missiles',
      primary: 'shrapnel_cone',
      secondary: 'swarm_missile'
    }
  ];

  const WEAPON_SHORT_NAMES = {
    ballistic_stream: 'AUTOCANNON',
    shrapnel_cone: 'SHRAPNEL',
    dumbfire_rocket: 'ROCKETS',
    swarm_missile: 'MISSILES',
    plasma_cannon: 'PLASMA',
    drift_mine: 'MINES',
    ion_blaster: 'ION',
    energy_orb: 'ORB'
  };

  function detectMobileMode() {
    if (typeof window === 'undefined') return false;
    try {
      if (window.location && typeof window.location.search === 'string') {
        const params = new URLSearchParams(window.location.search);
        const m = params.get('mobile');
        const d = params.get('desktop');
        if (d === '1' || d === 'true' || m === '0' || m === 'false') return false;
        if (m === '1' || m === 'true') return true;
      }
    } catch (_) {
      // Ignore invalid URLSearchParams in restricted environments
    }

    let coarse = false;
    try {
      if (typeof window.matchMedia === 'function') {
        coarse = Boolean(window.matchMedia('(pointer: coarse)').matches);
      }
    } catch (_) {
      coarse = false;
    }
    const maxTouch =
      typeof navigator !== 'undefined' && typeof navigator.maxTouchPoints === 'number'
        ? navigator.maxTouchPoints
        : 0;
    const hasTouch = coarse || maxTouch > 0 || 'ontouchstart' in window;
    const w = window.innerWidth || 1280;
    const h = window.innerHeight || 720;
    const shortSide = Math.min(w, h);
    const longSide = Math.max(w, h);
    return Boolean(hasTouch && shortSide <= 620 && longSide <= 1024);
  }

  function safeReadPref(key, fallback) {
    try {
      if (typeof localStorage !== 'undefined') {
        const val = localStorage.getItem(key);
        if (val) return val;
      }
    } catch (_) {
      // Ignore storage access restrictions
    }
    return fallback;
  }

  function safeWritePref(key, value) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(key, String(value));
      }
    } catch (_) {
      // Ignore storage access restrictions
    }
  }

  function pulseHaptic(ms) {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(ms || 8);
      }
    } catch (_) {
      // Haptics unsupported or blocked
    }
  }

  /**
   * Phase 1 Mobile Touch Controller & Fighter Quick Launcher:
   * - Floating left heading-stick (inner ring = rotate/coast, outer ring = forward thrust)
   * - Right thumb action cluster (Primary, Secondary, Boost, Retro Brake)
   * - Direct canvas tap-to-lock + auto-lock fallback
   * - 100% isolated from desktop unless ?mobile=1 or compact touch phone detected
   */
  class TouchControls {
    constructor(game) {
      this.game = game;
      this.enabled = detectMobileMode();

      this.selectedScenarioId = safeReadPref('hb_mobile_scenario', 'duel');
      this.selectedLoadoutId = safeReadPref('hb_mobile_loadout', 'dogfighter');
      this.selectedDifficulty = safeReadPref('hb_mobile_diff', 'veteran');
      if (
        this.selectedDifficulty !== 'rookie' &&
        this.selectedDifficulty !== 'veteran' &&
        this.selectedDifficulty !== 'ace'
      ) {
        this.selectedDifficulty = 'veteran';
      }

      // Live stick & action state
      this.stickPointerId = null;
      this.stickOriginX = 0;
      this.stickOriginY = 0;
      this.stickMaxRadius = 60;
      this.stickActive = false;
      this.stickMode = 'idle'; // 'idle' | 'coast' | 'thrust'
      this.desiredAngle = 0;
      this.stickThrust = 0;

      this.primaryPointers = new Set();
      this.secondaryPointers = new Set();
      this.boostPointers = new Set();
      this.turnLeftPointers = new Set();
      this.turnRightPointers = new Set();
      this.thrustPointers = new Set();

      this.pendingPrimary = false;
      this.pendingSecondary = false;
      this.rotateDismissed = false;

      // Phase 2 persisted mobile control preferences
      const savedScheme = safeReadPref('hb_mobile_scheme', 'stick');
      this.controlScheme = savedScheme === 'classic' ? 'classic' : 'stick';
      this.aimAssistEnabled = safeReadPref('hb_mobile_aim_assist', 'on') !== 'off';
      const savedHand = safeReadPref('hb_mobile_hand', 'right');
      this.handedness = savedHand === 'left' ? 'left' : 'right';
      const savedSize = safeReadPref('hb_mobile_size', 'm');
      this.controlSize = savedSize === 's' || savedSize === 'l' ? savedSize : 'm';

      // Bounded mobile zoom levels: WIDE default (~22% further out) -> MID -> CLOSE (max zoom = previous fixed zoom)
      this.zoomPresets = [
        { id: 'wide', label: 'WIDE', mult: 0.78 },
        { id: 'mid', label: 'MID', mult: 0.89 },
        { id: 'close', label: 'CLOSE', mult: 1.0 }
      ];
      this.zoomPresetIndex = 0;

      // DOM refs
      this.elLauncher = null;
      this.elTouchLayer = null;
      this.elStickZone = null;
      this.elStickBase = null;
      this.elStickPuck = null;
      this.elStickMode = null;
      this.elBtnPrimary = null;
      this.elBtnSecondary = null;
      this.elBtnBoost = null;
      this.elBtnTurnLeft = null;
      this.elBtnTurnRight = null;
      this.elBtnThrust = null;
      this.elBtnZoom = null;
      this.elPrimaryName = null;
      this.elSecondaryName = null;
      this.elBoostPct = null;
      this.elRotatePrompt = null;

      this._lastPrimaryLabel = '';
      this._lastSecondaryLabel = '';

      if (this.enabled) {
        this._activateDom();
      }
    }

    _activateDom() {
      if (typeof document === 'undefined') return;
      if (document.documentElement && document.documentElement.classList) {
        document.documentElement.classList.add('hb-mobile-mode');
      }
      if (document.body && document.body.classList) {
        document.body.classList.add('hb-mobile-mode');
      }

      this.elLauncher = document.getElementById('mobile-launcher');
      this.elTouchLayer = document.getElementById('mobile-touch-layer');
      this.elStickZone = document.getElementById('mobile-stick-zone');
      this.elStickBase = document.getElementById('mobile-stick-base');
      this.elStickPuck = document.getElementById('mobile-stick-puck');
      this.elStickMode = document.getElementById('mobile-stick-mode');
      this.elBtnPrimary = document.getElementById('mobile-btn-primary');
      this.elBtnSecondary = document.getElementById('mobile-btn-secondary');
      this.elBtnBoost = document.getElementById('mobile-btn-boost');
      this.elBtnTurnLeft = document.getElementById('mobile-btn-turn-left');
      this.elBtnTurnRight = document.getElementById('mobile-btn-turn-right');
      this.elBtnThrust = document.getElementById('mobile-btn-thrust');
      this.elBtnZoom = document.getElementById('btn-mobile-zoom');
      this.elPrimaryName = document.getElementById('mobile-primary-name');
      this.elSecondaryName = document.getElementById('mobile-secondary-name');
      this.elBoostPct = document.getElementById('mobile-boost-pct');
      this.elRotatePrompt = document.getElementById('mobile-rotate-prompt');

      const btnHudPause = document.getElementById('btn-hud-pause');
      if (btnHudPause) {
        btnHudPause.textContent = '❚❚';
      }

      if (this.elBtnZoom) {
        this.elBtnZoom.addEventListener('click', (e) => {
          e.stopPropagation();
          this.cycleZoomPreset();
        });
      }

      this._bindZoomLockEvents();
      this._bindSettingsEvents();
      this._bindLauncherEvents();
      this._bindCombatTouchEvents();
      this._syncLauncherSelections();
      this._applySettingsToDom();
      this._syncZoomButtonLabel();
      this.applySelectedConfig();
    }

    _bindSettingsEvents() {
      if (typeof document === 'undefined' || this._settingsBound) return;
      this._settingsBound = true;

      const btnToggle = document.getElementById('btn-mobile-settings-toggle');
      const launcherSettings = document.getElementById('mobile-launcher-settings');
      if (btnToggle && launcherSettings) {
        btnToggle.addEventListener('click', () => {
          const isOpen = launcherSettings.classList.toggle('hidden') === false;
          btnToggle.classList.toggle('active', isOpen);
          btnToggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
        });
      }

      const pills = document.querySelectorAll('[data-mob-opt][data-mob-val]');
      for (let i = 0; i < pills.length; i++) {
        const pill = pills[i];
        pill.addEventListener('click', () => {
          if (this.game && this.game.audio) {
            this.game.audio.unlock();
            if (typeof this.game.audio.playWeaponSwitch === 'function') {
              this.game.audio.playWeaponSwitch();
            }
          }
          const opt = pill.getAttribute('data-mob-opt');
          const val = pill.getAttribute('data-mob-val');
          this.setOption(opt, val);
        });
      }
    }

    setOption(opt, val) {
      if (opt === 'scheme') {
        this.controlScheme = val === 'classic' ? 'classic' : 'stick';
        safeWritePref('hb_mobile_scheme', this.controlScheme);
        this.reset();
      } else if (opt === 'aimAssist') {
        this.aimAssistEnabled = val !== 'off';
        safeWritePref('hb_mobile_aim_assist', this.aimAssistEnabled ? 'on' : 'off');
      } else if (opt === 'hand') {
        this.handedness = val === 'left' ? 'left' : 'right';
        safeWritePref('hb_mobile_hand', this.handedness);
        this.reset();
      } else if (opt === 'size') {
        this.controlSize = val === 's' || val === 'l' ? val : 'm';
        safeWritePref('hb_mobile_size', this.controlSize);
      }
      this._applySettingsToDom();
    }

    _applySettingsToDom() {
      if (typeof document === 'undefined') return;
      const root = document.documentElement;
      if (root && root.classList) {
        root.classList.toggle('hb-mobile-classic', this.controlScheme === 'classic');
        root.classList.toggle('hb-mobile-left-handed', this.handedness === 'left');
      }
      if (root && root.style) {
        const scale = this.controlSize === 's' ? 0.88 : this.controlSize === 'l' ? 1.14 : 1.0;
        root.style.setProperty('--mob-scale', String(scale));
      }
      const pills = document.querySelectorAll('[data-mob-opt][data-mob-val]');
      for (let i = 0; i < pills.length; i++) {
        const pill = pills[i];
        const opt = pill.getAttribute('data-mob-opt');
        const val = pill.getAttribute('data-mob-val');
        const cur =
          opt === 'scheme'
            ? this.controlScheme
            : opt === 'aimAssist'
              ? this.aimAssistEnabled
                ? 'on'
                : 'off'
              : opt === 'hand'
                ? this.handedness
                : opt === 'size'
                  ? this.controlSize
                  : '';
        const active = cur === val;
        pill.classList.toggle('selected', active);
        pill.setAttribute('aria-pressed', active ? 'true' : 'false');
      }
    }

    _syncZoomButtonLabel() {
      if (!this.elBtnZoom) return;
      const preset = this.zoomPresets[this.zoomPresetIndex] || this.zoomPresets[0];
      this.elBtnZoom.textContent = preset.label;
    }

    cycleZoomPreset() {
      if (!this.enabled) return;
      this.zoomPresetIndex = (this.zoomPresetIndex + 1) % this.zoomPresets.length;
      this._syncZoomButtonLabel();
      this.applyZoomPreset(false);
      if (this.game && this.game.audio) {
        this.game.audio.unlock();
        if (typeof this.game.audio.playUiBlip === 'function') {
          this.game.audio.playUiBlip(1.0 + this.zoomPresetIndex * 0.08);
        }
      }
    }

    applyZoomPreset(snap) {
      if (!this.enabled || !this.game || !this.game.camera) return;
      const cam = this.game.camera;
      const preset = this.zoomPresets[this.zoomPresetIndex] || this.zoomPresets[0];
      const base = cam.defaultZoom || 1.0;
      const desired = HB.Math.clamp(base * preset.mult, cam.minZoom, base);
      cam.targetZoom = desired;
      if (snap) {
        cam.zoom = desired;
      }
      this._syncZoomButtonLabel();
    }

    /** Block accidental iOS Safari pinch-zoom and double-tap page zoom while mobile mode is active */
    _bindZoomLockEvents() {
      if (typeof document === 'undefined' || this._zoomLockBound) return;
      this._zoomLockBound = true;

      const blockGesture = (e) => {
        if (!this.enabled) return;
        e.preventDefault();
      };
      document.addEventListener('gesturestart', blockGesture, { passive: false });
      document.addEventListener('gesturechange', blockGesture, { passive: false });
      document.addEventListener('gestureend', blockGesture, { passive: false });

      // Prevent browser multi-touch pinch-zoom across separate controls (PointerEvents still fire independently)
      const blockPinchTouch = (e) => {
        if (!this.enabled) return;
        if (e.touches && e.touches.length > 1) {
          e.preventDefault();
        }
      };
      document.addEventListener('touchstart', blockPinchTouch, { passive: false });
      document.addEventListener('touchmove', blockPinchTouch, { passive: false });

      // Prevent rapid double-tap zoom on iOS Safari during combat or repeated button taps
      let lastTouchEndAt = 0;
      document.addEventListener(
        'touchend',
        (e) => {
          if (!this.enabled) return;
          const now = Date.now();
          if (now - lastTouchEndAt <= 320 && this.game && this.game.state === 'PLAYING') {
            e.preventDefault();
          }
          lastTouchEndAt = now;
        },
        { passive: false }
      );
    }

    _bindLauncherEvents() {
      if (!this.elLauncher) return;

      const scenBtns = this.elLauncher.querySelectorAll('[data-mobile-scenario]');
      for (let i = 0; i < scenBtns.length; i++) {
        const btn = scenBtns[i];
        btn.addEventListener('click', () => {
          this.game.audio.unlock();
          this.selectedScenarioId = btn.getAttribute('data-mobile-scenario') || 'duel';
          safeWritePref('hb_mobile_scenario', this.selectedScenarioId);
          this._syncLauncherSelections();
          this.applySelectedConfig();
          if (typeof this.game.audio.playWeaponSwitch === 'function') {
            this.game.audio.playWeaponSwitch();
          }
        });
      }

      const loadBtns = this.elLauncher.querySelectorAll('[data-mobile-loadout]');
      for (let i = 0; i < loadBtns.length; i++) {
        const btn = loadBtns[i];
        btn.addEventListener('click', () => {
          this.game.audio.unlock();
          this.selectedLoadoutId = btn.getAttribute('data-mobile-loadout') || 'dogfighter';
          safeWritePref('hb_mobile_loadout', this.selectedLoadoutId);
          this._syncLauncherSelections();
          this.applySelectedConfig();
          if (typeof this.game.audio.playWeaponSwitch === 'function') {
            this.game.audio.playWeaponSwitch();
          }
        });
      }

      const diffBtns = this.elLauncher.querySelectorAll('[data-mobile-diff]');
      for (let i = 0; i < diffBtns.length; i++) {
        const btn = diffBtns[i];
        btn.addEventListener('click', () => {
          this.game.audio.unlock();
          const d = btn.getAttribute('data-mobile-diff');
          this.selectedDifficulty = d === 'rookie' || d === 'ace' ? d : 'veteran';
          safeWritePref('hb_mobile_diff', this.selectedDifficulty);
          this._syncLauncherSelections();
          this.applySelectedConfig();
          if (typeof this.game.audio.playWeaponSwitch === 'function') {
            this.game.audio.playWeaponSwitch();
          }
        });
      }

      const btnLaunch = document.getElementById('btn-mobile-launch');
      if (btnLaunch) {
        btnLaunch.addEventListener('click', () => {
          this.game.audio.unlock();
          this.applySelectedConfig();
          this.game.startNewMatch();
        });
      }

      const btnDesktop = document.getElementById('btn-mobile-desktop');
      if (btnDesktop) {
        btnDesktop.addEventListener('click', () => {
          this.disableToDesktop();
        });
      }

      const btnDismissRotate = document.getElementById('btn-mobile-rotate-dismiss');
      if (btnDismissRotate && this.elRotatePrompt) {
        btnDismissRotate.addEventListener('click', () => {
          this.rotateDismissed = true;
          this.elRotatePrompt.classList.add('dismissed');
        });
      }
    }

    disableToDesktop() {
      this.reset();
      this.enabled = false;
      if (this.game) {
        this.game.mobileMode = false;
      }
      if (typeof document !== 'undefined') {
        if (document.documentElement && document.documentElement.classList) {
          document.documentElement.classList.remove('hb-mobile-mode', 'hb-mobile-classic', 'hb-mobile-left-handed');
          if (document.documentElement.style) {
            document.documentElement.style.removeProperty('--mob-scale');
          }
        }
        if (document.body && document.body.classList) {
          document.body.classList.remove('hb-mobile-mode');
        }
      }
      if (this.elLauncher) this.elLauncher.classList.add('hidden');
      if (this.elTouchLayer) this.elTouchLayer.classList.add('hidden');
      const btnHudPause = document.getElementById('btn-hud-pause');
      if (btnHudPause) {
        btnHudPause.textContent = '[ESC]';
      }
      if (this.game) {
        this.game._handleResize();
        this.game.state = 'LANDING';
        this.game.hud.setScreenState('LANDING', this.game.matchStats);
      }
    }

    _syncLauncherSelections() {
      if (!this.elLauncher) return;
      const scenBtns = this.elLauncher.querySelectorAll('[data-mobile-scenario]');
      for (let i = 0; i < scenBtns.length; i++) {
        const active = scenBtns[i].getAttribute('data-mobile-scenario') === this.selectedScenarioId;
        scenBtns[i].classList.toggle('selected', active);
        scenBtns[i].setAttribute('aria-pressed', active ? 'true' : 'false');
      }
      const loadBtns = this.elLauncher.querySelectorAll('[data-mobile-loadout]');
      for (let i = 0; i < loadBtns.length; i++) {
        const active = loadBtns[i].getAttribute('data-mobile-loadout') === this.selectedLoadoutId;
        loadBtns[i].classList.toggle('selected', active);
        loadBtns[i].setAttribute('aria-pressed', active ? 'true' : 'false');
      }
      const diffBtns = this.elLauncher.querySelectorAll('[data-mobile-diff]');
      for (let i = 0; i < diffBtns.length; i++) {
        const active = diffBtns[i].getAttribute('data-mobile-diff') === this.selectedDifficulty;
        diffBtns[i].classList.toggle('selected', active);
        diffBtns[i].setAttribute('aria-pressed', active ? 'true' : 'false');
      }
    }

    applySelectedConfig() {
      if (!this.game) return;
      const scen =
        MOBILE_SCENARIOS.find((s) => s.id === this.selectedScenarioId) || MOBILE_SCENARIOS[0];
      const loadout =
        MOBILE_LOADOUTS.find((l) => l.id === this.selectedLoadoutId) || MOBILE_LOADOUTS[0];

      this.game.campaignActive = false;
      this.game.selectedPrimary = loadout.primary;
      this.game.selectedSecondary = loadout.secondary;
      this.game.selectedSubsystems = HB.Data.normalizeSubsystems
        ? HB.Data.normalizeSubsystems({ engine: 'balanced', armor: 'standard', targeting: 'standard' }, this.game.playerFaction)
        : { engine: 'balanced', armor: 'standard', targeting: 'standard' };
      this.game.enemyAiDifficulty = this.selectedDifficulty;
      this.game.allyAiDifficulty = this.selectedDifficulty;
      this.game.world.enemyAiDifficulty = this.selectedDifficulty;
      this.game.world.allyAiDifficulty = this.selectedDifficulty;
      this.game.world.aiDifficulty = this.selectedDifficulty;
      this.game.enemyPreset = 'random';

      scen.apply(this.game);
    }

    _bindCombatTouchEvents() {
      if (this.elStickZone) {
        this.elStickZone.addEventListener('pointerdown', (e) => {
          if (!this.enabled || this.game.state !== 'PLAYING') return;
          if (this.stickPointerId !== null) return;
          e.preventDefault();
          e.stopPropagation();
          this.game.audio.unlock();

          const rect = this.elStickZone.getBoundingClientRect();
          const pad = this.stickMaxRadius + 10;
          const localX = HB.Math.clamp(e.clientX - rect.left, pad, Math.max(pad, rect.width - pad));
          const localY = HB.Math.clamp(e.clientY - rect.top, pad, Math.max(pad, rect.height - pad));

          this.stickPointerId = e.pointerId;
          this.stickOriginX = rect.left + localX;
          this.stickOriginY = rect.top + localY;
          this.stickActive = false;
          this.stickMode = 'idle';
          this.stickThrust = 0;

          try {
            this.elStickZone.setPointerCapture(e.pointerId);
          } catch (_) {
            // Ignore in browsers/mocks without pointer capture
          }

          this._positionStickBase(localX, localY, true);
          this._updateStickFromClient(e.clientX, e.clientY);
        });

        this.elStickZone.addEventListener('pointermove', (e) => {
          if (e.pointerId !== this.stickPointerId) return;
          e.preventDefault();
          this._updateStickFromClient(e.clientX, e.clientY);
        });

        const releaseStick = (e) => {
          if (e.pointerId !== this.stickPointerId) return;
          this._releaseStick();
        };
        this.elStickZone.addEventListener('pointerup', releaseStick);
        this.elStickZone.addEventListener('pointercancel', releaseStick);
      }

      this._bindActionButton(this.elBtnPrimary, this.primaryPointers, () => {
        this.pendingPrimary = true;
        pulseHaptic(8);
      });
      this._bindActionButton(this.elBtnSecondary, this.secondaryPointers, () => {
        this.pendingSecondary = true;
        pulseHaptic(12);
      });
      this._bindActionButton(this.elBtnBoost, this.boostPointers, () => {
        pulseHaptic(10);
      });
      this._bindActionButton(this.elBtnTurnLeft, this.turnLeftPointers, null);
      this._bindActionButton(this.elBtnTurnRight, this.turnRightPointers, null);
      this._bindActionButton(this.elBtnThrust, this.thrustPointers, null);

      // Global cleanup so fingers lifted off-button never leave controls stuck
      window.addEventListener('pointerup', (e) => {
        this._releasePointerId(e.pointerId);
      });
      window.addEventListener('pointercancel', (e) => {
        this._releasePointerId(e.pointerId);
      });

      // Direct canvas tap-to-lock hostile target
      if (this.game && this.game.canvas) {
        this.game.canvas.addEventListener('pointerdown', (e) => {
          if (!this.enabled || this.game.state !== 'PLAYING') return;
          this.game.audio.unlock();
          const rect = this.game.canvas.getBoundingClientRect();
          const sx = e.clientX - rect.left;
          const sy = e.clientY - rect.top;
          const worldPt = this.game.camera.screenToWorld(sx, sy);
          const effZoom = Math.max(this.game.camera.getEffectiveZoom(), 0.2);
          const pickRadius = 64 / effZoom;
          if (typeof this.game.lockHostileNearestPoint === 'function') {
            this.game.lockHostileNearestPoint(worldPt.x, worldPt.y, pickRadius);
          }
        });
      }
    }

    _bindActionButton(el, pointerSet, onPress) {
      if (!el) return;
      el.addEventListener('pointerdown', (e) => {
        if (!this.enabled || this.game.state !== 'PLAYING') return;
        e.preventDefault();
        e.stopPropagation();
        this.game.audio.unlock();
        pointerSet.add(e.pointerId);
        el.classList.add('is-pressed');
        try {
          el.setPointerCapture(e.pointerId);
        } catch (_) {
          // Ignore unsupported pointer capture
        }
        if (onPress) onPress();
      });

      const onRelease = (e) => {
        if (pointerSet.delete(e.pointerId) && pointerSet.size === 0) {
          el.classList.remove('is-pressed');
        }
      };
      el.addEventListener('pointerup', onRelease);
      el.addEventListener('pointercancel', onRelease);
    }

    _releasePointerId(pointerId) {
      if (pointerId === this.stickPointerId) {
        this._releaseStick();
      }
      if (this.primaryPointers.delete(pointerId) && this.primaryPointers.size === 0 && this.elBtnPrimary) {
        this.elBtnPrimary.classList.remove('is-pressed');
      }
      if (this.secondaryPointers.delete(pointerId) && this.secondaryPointers.size === 0 && this.elBtnSecondary) {
        this.elBtnSecondary.classList.remove('is-pressed');
      }
      if (this.boostPointers.delete(pointerId) && this.boostPointers.size === 0 && this.elBtnBoost) {
        this.elBtnBoost.classList.remove('is-pressed');
      }
      if (this.turnLeftPointers.delete(pointerId) && this.turnLeftPointers.size === 0 && this.elBtnTurnLeft) {
        this.elBtnTurnLeft.classList.remove('is-pressed');
      }
      if (this.turnRightPointers.delete(pointerId) && this.turnRightPointers.size === 0 && this.elBtnTurnRight) {
        this.elBtnTurnRight.classList.remove('is-pressed');
      }
      if (this.thrustPointers.delete(pointerId) && this.thrustPointers.size === 0 && this.elBtnThrust) {
        this.elBtnThrust.classList.remove('is-pressed');
      }
    }

    _positionStickBase(localX, localY, engaged) {
      if (!this.elStickBase) return;
      this.elStickBase.classList.toggle('engaged', Boolean(engaged));
      if (engaged) {
        this.elStickBase.style.left = `${Math.round(localX)}px`;
        this.elStickBase.style.top = `${Math.round(localY)}px`;
        this.elStickBase.style.bottom = 'auto';
      } else {
        this.elStickBase.style.left = '';
        this.elStickBase.style.top = '';
        this.elStickBase.style.bottom = '';
      }
    }

    _updateStickFromClient(clientX, clientY) {
      const dx = clientX - this.stickOriginX;
      const dy = clientY - this.stickOriginY;
      const dist = Math.hypot(dx, dy);
      const maxR = this.stickMaxRadius;
      const clampedDist = Math.min(dist, maxR);
      const nx = dist > 1e-4 ? dx / dist : 0;
      const ny = dist > 1e-4 ? dy / dist : 0;
      const mag = clampedDist / maxR;

      if (this.elStickPuck) {
        this.elStickPuck.style.transform = `translate3d(${(nx * clampedDist).toFixed(1)}px, ${(ny * clampedDist).toFixed(1)}px, 0)`;
      }

      let nextMode = 'idle';
      if (mag < 0.12) {
        this.stickActive = false;
        this.stickThrust = 0;
      } else if (mag < 0.38) {
        this.stickActive = true;
        this.desiredAngle = Math.atan2(dy, dx);
        nextMode = 'coast';
        this.stickThrust = 0;
      } else {
        this.stickActive = true;
        this.desiredAngle = Math.atan2(dy, dx);
        nextMode = 'thrust';
        this.stickThrust = HB.Math.clamp((mag - 0.34) / 0.56, 0.28, 1.0);
      }

      if (nextMode !== this.stickMode) {
        this.stickMode = nextMode;
        if (this.elStickBase) {
          this.elStickBase.classList.toggle('mode-coast', nextMode === 'coast');
          this.elStickBase.classList.toggle('mode-thrust', nextMode === 'thrust');
        }
        if (this.elStickMode) {
          this.elStickMode.textContent =
            nextMode === 'thrust' ? 'THRUST' : nextMode === 'coast' ? 'AIM · DRIFT' : 'FLIGHT';
        }
      }
    }

    _releaseStick() {
      this.stickPointerId = null;
      this.stickActive = false;
      this.stickMode = 'idle';
      this.stickThrust = 0;
      if (this.elStickPuck) {
        this.elStickPuck.style.transform = 'translate3d(0px, 0px, 0)';
      }
      if (this.elStickBase) {
        this.elStickBase.classList.remove('engaged', 'mode-coast', 'mode-thrust');
      }
      this._positionStickBase(0, 0, false);
      if (this.elStickMode) {
        this.elStickMode.textContent = 'FLIGHT';
      }
    }

    reset() {
      this._releaseStick();
      this.primaryPointers.clear();
      this.secondaryPointers.clear();
      this.boostPointers.clear();
      this.turnLeftPointers.clear();
      this.turnRightPointers.clear();
      this.thrustPointers.clear();
      this.pendingPrimary = false;
      this.pendingSecondary = false;
      this._lastPrimaryCd = -1;
      this._lastSecondaryCd = -1;
      this._lastBoostPct = -1;
      if (this.elBtnPrimary) this.elBtnPrimary.classList.remove('is-pressed');
      if (this.elBtnSecondary) this.elBtnSecondary.classList.remove('is-pressed');
      if (this.elBtnBoost) this.elBtnBoost.classList.remove('is-pressed');
      if (this.elBtnTurnLeft) this.elBtnTurnLeft.classList.remove('is-pressed');
      if (this.elBtnTurnRight) this.elBtnTurnRight.classList.remove('is-pressed');
      if (this.elBtnThrust) this.elBtnThrust.classList.remove('is-pressed');
    }

    setScreenState(state) {
      if (!this.enabled) return;
      const showLauncher = state === 'LANDING' || state === 'TITLE' || state === 'CONTRACT' || state === 'BRIEFING';
      const showCombat = state === 'PLAYING';
      if (this.elLauncher) {
        this.elLauncher.classList.toggle('hidden', !showLauncher);
      }
      if (this.elTouchLayer) {
        this.elTouchLayer.classList.toggle('hidden', !showCombat);
      }
      if (!showCombat) {
        this.reset();
      }
      if (state === 'PAUSED') {
        const btnPauseLoadout = document.getElementById('btn-pause-loadout');
        if (btnPauseLoadout) btnPauseLoadout.textContent = 'MODES / LOADOUT';
      } else if (state === 'VICTORY' || state === 'DEFEAT') {
        const btnChange = document.getElementById('btn-change-loadout');
        if (btnChange) btnChange.textContent = 'MODES / LOADOUT';
      }
    }

    /**
     * Gentle touch nose-magnet inside a narrow ±11 deg forward cone while firing.
     * Computes first-order intercept lead so fixed hardpoints feel crisp on glass without bypassing turn physics.
     */
    _computeAimAssistTurn(player) {
      if (!this.aimAssistEnabled || !this.game || !this.game.world) return 0;
      const world = this.game.world;
      const ships = world.ships || [];

      let target =
        world.lockedTarget &&
        world.lockedTarget.alive &&
        world.lockedTarget.team === 'enemy' &&
        world.lockedTarget.detectedByPlayer !== false
          ? world.lockedTarget
          : null;

      // Determine primary projectile speed for first-order intercept lead
      let projSpeed = 860;
      const slots = player.weapons || [];
      for (let i = 0; i < slots.length; i++) {
        if (slots[i] && slots[i].controlGroup === 'primary' && slots[i].def && slots[i].def.projectileSpeed) {
          projSpeed = slots[i].def.projectileSpeed;
          break;
        }
      }

      const maxRange = 1150;
      const coneHalfRad = 11 * HB.Math.DEG_TO_RAD;

      const evalLeadErr = (sh) => {
        const dx = sh.body.x - player.body.x;
        const dy = sh.body.y - player.body.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 16 || dist > maxRange) return null;
        const rvx = (sh.body.vx || 0) - (player.body.vx || 0);
        const rvy = (sh.body.vy || 0) - (player.body.vy || 0);
        const tLead = HB.Math.clamp(dist / Math.max(projSpeed, 300), 0, 1.15);
        const leadAngle = Math.atan2(dy + rvy * tLead, dx + rvx * tLead);
        const err = HB.Math.angleDelta(player.body.angle, leadAngle);
        if (Math.abs(err) > coneHalfRad) return null;
        return err;
      };

      let bestErr = target ? evalLeadErr(target) : null;
      if (bestErr === null) {
        let bestAbs = Infinity;
        for (let i = 0; i < ships.length; i++) {
          const sh = ships[i];
          if (
            !sh ||
            !sh.alive ||
            sh.team !== 'enemy' ||
            sh.detectedByPlayer === false ||
            (typeof sh.isCloakedFrom === 'function' && sh.isCloakedFrom(player.team || 'player'))
          ) {
            continue;
          }
          const err = evalLeadErr(sh);
          if (err !== null && Math.abs(err) < bestAbs) {
            bestAbs = Math.abs(err);
            bestErr = err;
          }
        }
      }

      if (bestErr === null) return 0;
      const omega = player.body.angularVelocity || 0;
      return HB.Math.clamp(bestErr * 2.4 - omega * 0.16, -0.42, 0.42);
    }

    /**
     * Map virtual heading-stick OR classic buttons + action cluster into Ship.controls.
     * Leaves keyboard/mouse inputs working if both are present.
     */
    applyToPlayer(player) {
      if (!this.enabled || !player || !player.alive) return;

      const boostDown = this.boostPointers.size > 0;
      const primaryDown = this.primaryPointers.size > 0 || this.pendingPrimary;
      const secondaryDown = this.secondaryPointers.size > 0 || this.pendingSecondary;

      let manualTurn = player.controls.turn || 0;
      if (this.controlScheme === 'classic') {
        let cTurn = 0;
        if (this.turnLeftPointers.size > 0) cTurn -= 1;
        if (this.turnRightPointers.size > 0) cTurn += 1;
        if (cTurn !== 0) {
          player.controls.turn = cTurn;
          manualTurn = cTurn;
        }
        if (this.thrustPointers.size > 0) {
          player.controls.thrust = 1;
        }
      } else if (this.stickActive) {
        const err = HB.Math.angleDelta(player.body.angle, this.desiredAngle);
        const omega = player.body.angularVelocity || 0;
        const absErr = Math.abs(err);
        // Smooth continuous deadzone + damped PD controller (no discontinuous snap around target heading)
        const deadband = 0.015;
        const effErr = absErr <= deadband ? 0 : Math.sign(err) * (absErr - deadband);
        const turnCmd = HB.Math.clamp(effErr * 2.95 - omega * 0.27, -1, 1);
        const finalTurn = Math.abs(turnCmd) < 0.012 ? 0 : turnCmd;
        player.controls.turn = finalTurn;
        manualTurn = finalTurn;

        if (this.stickThrust > 0) {
          // Ease forward thrust while swinging nose >106 deg around so 180-deg flips feel crisp
          const alignMult = absErr <= 1.85 ? 1.0 : HB.Math.clamp(1.0 - (absErr - 1.85) * 0.55, 0.32, 1.0);
          player.controls.thrust = this.stickThrust * alignMult;
        }
      }

      if (boostDown) {
        player.controls.boost = true;
      }
      if (primaryDown) {
        player.controls.firePrimary = true;
      }
      if (secondaryDown) {
        player.controls.fireSecondary = true;
      }

      // Apply subtle forward-cone aim assist while firing (unless player is deliberately pulling a hard turn)
      if ((primaryDown || secondaryDown) && Math.abs(manualTurn) < 0.72) {
        const assistTurn = this._computeAimAssistTurn(player);
        if (assistTurn !== 0) {
          player.controls.turn = HB.Math.clamp((player.controls.turn || 0) * 0.55 + assistTurn, -1, 1);
        }
      }

      this.pendingPrimary = false;
      this.pendingSecondary = false;
    }

    /** Ensure mobile Fighter always has an active lock on nearest hostile when none manually selected */
    ensureAutoLock(world) {
      if (!this.enabled || !world || !world.player || !world.player.alive) return;
      const cur = world.lockedTarget;
      if (cur && cur.alive && cur.team === 'enemy') return;

      const p = world.player;
      const ships = world.ships || [];
      let best = null;
      let bestScore = Infinity;
      const fwdX = Math.cos(p.body.angle);
      const fwdY = Math.sin(p.body.angle);

      for (let i = 0; i < ships.length; i++) {
        const sh = ships[i];
        if (
          !sh ||
          !sh.alive ||
          sh.team !== 'enemy' ||
          sh.detectedByPlayer === false ||
          (typeof sh.isCloakedFrom === 'function' && sh.isCloakedFrom(p.team || 'player'))
        ) {
          continue;
        }
        const dx = sh.body.x - p.body.x;
        const dy = sh.body.y - p.body.y;
        const d = Math.hypot(dx, dy);
        // Slightly prefer targets near forward nose arc
        const dot = d > 1 ? (dx * fwdX + dy * fwdY) / d : 1;
        const score = d * (1.18 - 0.28 * dot);
        if (score < bestScore) {
          bestScore = score;
          best = sh;
        }
      }

      if (best && this.game) {
        this.game.lockedTargetId = best.id;
        world.lockedTarget = best;
      }
    }

    /** Refresh live weapon labels, cooldown sweeps, and boost fuel fill on touch pads (cached to skip no-op DOM writes) */
    updateVisuals(player) {
      if (!this.enabled || !player) return;

      const slots = player.weapons || [];
      let priSlot = null;
      let secSlot = null;
      for (let i = 0; i < slots.length; i++) {
        if (!priSlot && slots[i].controlGroup === 'primary') priSlot = slots[i];
        else if (!secSlot && slots[i].controlGroup === 'secondary') secSlot = slots[i];
      }

      if (this.elBtnPrimary && priSlot) {
        const label =
          WEAPON_SHORT_NAMES[priSlot.weaponId] ||
          (priSlot.def && priSlot.def.name ? priSlot.def.name.split(' ')[0].toUpperCase() : 'PRIMARY');
        if (label !== this._lastPrimaryLabel && this.elPrimaryName) {
          this.elPrimaryName.textContent = label;
          this._lastPrimaryLabel = label;
        }
        const maxCd = Math.max(0.08, (priSlot.def && priSlot.def.cooldown) || 0.25);
        const cdInt = Math.round(HB.Math.clamp((priSlot.cooldownTimer || 0) / maxCd, 0, 1) * 20) * 5;
        if (cdInt !== this._lastPrimaryCd) {
          this._lastPrimaryCd = cdInt;
          this.elBtnPrimary.style.setProperty('--cd-pct', `${cdInt}%`);
          this.elBtnPrimary.classList.toggle('is-cooling', cdInt > 5);
        }
      }

      if (this.elBtnSecondary && secSlot) {
        const label =
          WEAPON_SHORT_NAMES[secSlot.weaponId] ||
          (secSlot.def && secSlot.def.name ? secSlot.def.name.split(' ')[0].toUpperCase() : 'SECONDARY');
        if (label !== this._lastSecondaryLabel && this.elSecondaryName) {
          this.elSecondaryName.textContent = label;
          this._lastSecondaryLabel = label;
        }
        const maxCd = Math.max(0.15, (secSlot.def && secSlot.def.cooldown) || 1.2);
        const cdInt = Math.round(HB.Math.clamp((secSlot.cooldownTimer || 0) / maxCd, 0, 1) * 20) * 5;
        if (cdInt !== this._lastSecondaryCd) {
          this._lastSecondaryCd = cdInt;
          this.elBtnSecondary.style.setProperty('--cd-pct', `${cdInt}%`);
          this.elBtnSecondary.classList.toggle('is-cooling', cdInt > 5);
        }
      }

      if (this.elBtnBoost) {
        const maxFuel = Math.max(1, player.maxBoostFuel || 100);
        const pctInt = Math.round(HB.Math.clamp((player.boostFuel || 0) / maxFuel, 0, 1) * 100);
        if (pctInt !== this._lastBoostPct) {
          this._lastBoostPct = pctInt;
          this.elBtnBoost.style.setProperty('--fuel-pct', `${pctInt}%`);
          this.elBtnBoost.classList.toggle('is-empty', pctInt < 12);
          if (this.elBoostPct) {
            this.elBoostPct.textContent = `${pctInt}%`;
          }
        }
        this.elBtnBoost.classList.toggle('is-boosting', Boolean(player.boosting));
      }
    }
  }

  TouchControls.detectMobileMode = detectMobileMode;
  TouchControls.MOBILE_SCENARIOS = MOBILE_SCENARIOS;
  TouchControls.MOBILE_LOADOUTS = MOBILE_LOADOUTS;
  HB.TouchControls = TouchControls;
})(window);
