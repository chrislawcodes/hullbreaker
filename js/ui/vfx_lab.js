(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  const FIXED_DT = 1 / 60;
  const DEFAULT_ZOOM_MAP = {
    fighter_mk1: 1.0,
    bomber_mk1: 0.71,
    corvette_mk1: 0.35,
    frigate_mk1: 0.17,
    destroyer_mk1: 0.16,
    cruiser_mk1: 0.07
  };

  function makeSilentAudioProxy() {
    const noop = () => {};
    if (typeof Proxy === 'function') {
      return new Proxy(
        {
          muted: true,
          musicMuted: true,
          unlock: noop,
          updateContinuous: noop
        },
        {
          get(target, prop) {
            if (prop in target) return target[prop];
            return noop;
          }
        }
      );
    }
    return {
      muted: true,
      musicMuted: true,
      unlock: noop,
      updateContinuous: noop,
      playWeaponFire: noop,
      playHit: noop,
      playExplosion: noop,
      playShipCollision: noop,
      playUiBlip: noop
    };
  }

  function getDefaultShipZoom(shipId) {
    if (HB.Data && typeof HB.Data.getDefaultShipZoom === 'function') {
      return HB.Data.getDefaultShipZoom(shipId);
    }
    return DEFAULT_ZOOM_MAP[shipId] || 0.35;
  }

  function cloneWeaponWithOverrides(weaponId, rfOverrides, vfxScale) {
    const base = HB.Data && HB.Data.WEAPONS ? HB.Data.WEAPONS[weaponId] : null;
    if (!base) return null;
    const def = Object.assign({}, base);
    if (rfOverrides && typeof rfOverrides.range === 'number') {
      def.range = rfOverrides.range;
    }
    if (rfOverrides && typeof rfOverrides.speed === 'number' && def.projectileSpeed) {
      def.projectileSpeed = rfOverrides.speed;
      if (def.maxProjectileSpeed) def.maxProjectileSpeed = Math.max(rfOverrides.speed, def.maxProjectileSpeed);
    }
    const sc = typeof vfxScale === 'number' && isFinite(vfxScale) ? Math.max(0.4, Math.min(2.5, vfxScale)) : 1.0;
    if (Math.abs(sc - 1.0) > 0.01) {
      if (typeof def.projectileRadius === 'number') def.projectileRadius *= sc;
      if (typeof def.beamWidth === 'number') def.beamWidth *= sc;
      if (typeof def.splashRadius === 'number') def.splashRadius *= sc;
      if (typeof def.trailLength === 'number') def.trailLength *= sc;
      if (typeof def.flakRadius === 'number') def.flakRadius *= sc;
    }
    return def;
  }

  class VfxLab {
    constructor(rangeFinder) {
      this.rf = rangeFinder;
      this.game = rangeFinder ? rangeFinder.game : null;
      this.active = false;
      this._rafId = null;
      this._lastNow = 0;
      this._accum = 0;

      this.canvas = null;
      this.barEl = null;
      this.renderer = null;
      this.camera = null;
      this.effects = null;
      this.simCtx = null;

      this.state = {
        timeScale: 1.0, // 1.0 | 0.4 | 0.2 | 0
        autoFire: true,
        shieldsOn: true,
        zoomMode: 'fit', // 'fit' | 'gameplay' | 'closeup'
        vfxScale: 1.0,
        simTime: 0,
        shotsFired: 0
      };

      this._initDom();
      HB.vfxLab = this;
    }

    _initDom() {
      if (typeof document === 'undefined') return;
      this.canvas = document.getElementById('rf-vfx-canvas');
      this.barEl = document.getElementById('rf-vfx-bar');
      this.elWeaponSel = document.getElementById('rf-vfx-weapon');
      this.elTimeSel = document.getElementById('rf-vfx-timescale');
      this.elZoomSel = document.getElementById('rf-vfx-zoom');
      this.elScaleSl = document.getElementById('rf-vfx-scale');
      this.elScaleLbl = document.getElementById('rf-vfx-scale-lbl');
      this.elChkShields = document.getElementById('rf-vfx-shields');
      this.elChkAuto = document.getElementById('rf-vfx-autofire');
      this.elBtnFire = document.getElementById('rf-vfx-fire');
      this.elBtnStep = document.getElementById('rf-vfx-step');
      this.elBtnReset = document.getElementById('rf-vfx-reset-tgt');
      this.elBtnCopy = document.getElementById('rf-vfx-copy');
      this.elReadout = document.getElementById('rf-vfx-readout');

      this._populateWeaponPicker();
      this._bindEvents();
    }

    _populateWeaponPicker() {
      if (!this.elWeaponSel || !HB.Data || !HB.Data.WEAPONS) return;
      this.elWeaponSel.innerHTML = '';
      const weapons = Object.values(HB.Data.WEAPONS)
        .filter((w) => w && w.id && !w.hiddenInPicker)
        .sort((a, b) => String(a.mountSize || '').localeCompare(String(b.mountSize || '')) || String(a.name || '').localeCompare(String(b.name || '')));
      for (let i = 0; i < weapons.length; i++) {
        const w = weapons[i];
        const opt = document.createElement('option');
        opt.value = w.id;
        const sz = w.mountSize ? `[${w.mountSize[0].toUpperCase()}] ` : '';
        opt.textContent = `${sz}${w.name || w.id}`;
        this.elWeaponSel.appendChild(opt);
      }
    }

    _bindEvents() {
      if (this.elWeaponSel) {
        this.elWeaponSel.addEventListener('change', (ev) => {
          const id = ev.target.value;
          if (this.rf && id) {
            this.rf.state.selectedWeaponId = id;
            if (this.rf.elSelOverrideWep && this.rf.elSelOverrideWep.querySelector(`option[value="${id}"]`)) {
              this.rf.elSelOverrideWep.value = id;
            }
          }
          this.rebuildScene();
        });
      }
      if (this.elTimeSel) {
        this.elTimeSel.addEventListener('change', (ev) => {
          this.state.timeScale = Number(ev.target.value);
          if (!isFinite(this.state.timeScale)) this.state.timeScale = 1.0;
        });
      }
      if (this.elZoomSel) {
        this.elZoomSel.addEventListener('change', (ev) => {
          this.state.zoomMode = ev.target.value || 'fit';
          this._applyCameraFraming();
          this.renderOnce();
        });
      }
      if (this.elScaleSl) {
        this.elScaleSl.addEventListener('input', (ev) => {
          this.state.vfxScale = Number(ev.target.value) || 1.0;
          if (this.elScaleLbl) this.elScaleLbl.textContent = `${this.state.vfxScale.toFixed(1)}×`;
          this._applyWeaponDefToShooter();
        });
      }
      if (this.elChkShields) {
        this.elChkShields.addEventListener('change', (ev) => {
          this.state.shieldsOn = Boolean(ev.target.checked);
          this._syncTargetShields();
          this.renderOnce();
        });
      }
      if (this.elChkAuto) {
        this.elChkAuto.addEventListener('change', (ev) => {
          this.state.autoFire = Boolean(ev.target.checked);
        });
      }
      if (this.elBtnFire) {
        this.elBtnFire.addEventListener('click', () => {
          this.fireVolley();
          this.renderOnce();
        });
      }
      if (this.elBtnStep) {
        this.elBtnStep.addEventListener('click', () => {
          this.state.timeScale = 0;
          if (this.elTimeSel) this.elTimeSel.value = '0';
          this.stepFrames(1, FIXED_DT);
        });
      }
      if (this.elBtnReset) {
        this.elBtnReset.addEventListener('click', () => {
          this.rebuildScene();
        });
      }
      if (this.elBtnCopy) {
        this.elBtnCopy.addEventListener('click', () => {
          this._copyTuningSnapshot();
        });
      }
    }

    _copyTuningSnapshot() {
      const wId = this._getActiveWeaponId();
      const rfOv = this.rf && this.rf.state && this.rf.state.overrides ? this.rf.state.overrides[wId] : null;
      const payload = {
        weaponId: wId,
        leftId: this.rf ? this.rf.state.leftId : 'frigate_mk1',
        rightId: this.rf ? this.rf.state.rightId : 'frigate_mk1',
        sep: this.rf ? this.rf.state.sep : 900,
        vfxScale: this.state.vfxScale,
        rangeOverride: rfOv && rfOv.range !== undefined ? rfOv.range : null,
        speedOverride: rfOv && rfOv.speed !== undefined ? rfOv.speed : null
      };
      const text = JSON.stringify(payload, null, 2);
      if (global.navigator && global.navigator.clipboard && typeof global.navigator.clipboard.writeText === 'function') {
        global.navigator.clipboard.writeText(text).catch(() => {});
      }
      if (this.elReadout) {
        this.elReadout.textContent = `Copied tuning JSON for ${wId} (${this.state.vfxScale.toFixed(1)}× scale)`;
      }
      return payload;
    }

    _getActiveWeaponId() {
      const fromPicker = this.elWeaponSel && this.elWeaponSel.value ? this.elWeaponSel.value : null;
      const fromRf = this.rf && this.rf.state ? this.rf.state.selectedWeaponId : null;
      const candidate = fromRf || fromPicker || 'plasma_battery';
      if (HB.Data && HB.Data.WEAPONS && HB.Data.WEAPONS[candidate]) return candidate;
      return 'autocannon';
    }

    _ensureEngine() {
      if (!this.canvas || !HB.Renderer || !HB.Camera2D || !HB.EffectsManager || !HB.Game) return false;
      if (!this.renderer) {
        this.renderer = new HB.Renderer(this.canvas);
        this.renderer.maxDpr = 2;
      }
      if (!this.camera) {
        this.camera = new HB.Camera2D({ zoom: 0.35, defaultZoom: 0.35, minZoom: 0.025, maxZoom: 2.2 });
      }
      if (!this.effects) {
        this.effects = new HB.EffectsManager();
      }
      if (!this.simCtx) {
        const ctx = Object.create(HB.Game.prototype);
        ctx.canvas = this.canvas;
        ctx.renderer = this.renderer;
        ctx.camera = this.camera;
        ctx.effects = this.effects;
        ctx.audio = makeSilentAudioProxy();
        ctx.state = 'PLAYING';
        ctx.gameMode = 'skirmish';
        ctx.arenaMode = 'open';
        ctx.playerFaction = 'treaty';
        ctx.enemyFaction = 'concord';
        ctx.unionPresence = 'none';
        ctx.fixedDt = FIXED_DT;
        ctx.mobileMode = false;
        ctx.showTacticalArcs = false;
        ctx.showControlsBar = false;
        ctx.triggerHitstop = () => {};
        ctx.hud = {
          triggerDamageFlash: () => {},
          addKillFeed: () => {},
          showCombatToast: () => {},
          pushBridgeAlert: () => {}
        };
        ctx.telemetry = null;
        ctx.playtest = null;
        ctx.campaign = null;
        ctx.campaignActive = false;
        ctx.matchStats = typeof HB.Game.prototype._createEmptyStats === 'function' ? ctx._createEmptyStats() : { duration: 0 };
        ctx.diplomacy =
          HB.GameDiplomacyTargeting && typeof HB.GameDiplomacyTargeting.createController === 'function'
            ? HB.GameDiplomacyTargeting.createController(ctx)
            : null;
        this.simCtx = ctx;
      }
      return true;
    }

    _buildFreshWorld(leftId, rightId, sep) {
      const ctx = this.simCtx;
      this.effects = new HB.EffectsManager();
      ctx.effects = this.effects;

      const half = Math.max(120, Number(sep) || 900) * 0.5;
      const wId = this._getActiveWeaponId();

      const leftShip = this._createLabShip(leftId, 'player', 'treaty', -half, 0, 0, wId);
      const rightShip = this._createLabShip(rightId, 'enemy', 'concord', half, 0, Math.PI, null);

      ctx.world = {
        time: 0,
        arenaMode: 'open',
        convoyArena: 'open',
        playerFaction: 'treaty',
        enemyFaction: 'concord',
        unionPresence: 'none',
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
        allyAiDifficulty: 'veteran',
        enemyAiDifficulty: 'veteran',
        aiDifficulty: 'veteran',
        matchupMode: '1v1',
        ships: [leftShip, rightShip],
        ais: [],
        asteroids: [],
        planets: [],
        convoy: null,
        siege: null,
        survival: null,
        player: leftShip,
        enemy: rightShip,
        lockedTarget: rightShip,
        enemyAI: null,
        showTacticalArcs: false,
        showControlsBar: false,
        tacticalPaused: false,
        fleetOrder: 'engage',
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

      this._applyWeaponDefToShooter();
      this._syncTargetShields();
      this.state.simTime = 0;
      this.state.shotsFired = 0;
    }

    _createLabShip(hullId, team, factionId, x, y, angle, weaponId) {
      const spec =
        hullId === 'fighter_mk1'
          ? { hull: hullId, lmb: weaponId || 'autocannon', rmb: 'assault_rockets' }
          : { hull: hullId };
      const opts =
        HB.Sim && typeof HB.Sim.buildShipOpts === 'function'
          ? HB.Sim.buildShipOpts(spec, { team, factionId, x, y, angle, isPlayer: team === 'player' })
          : { shipDefId: hullId, team, factionId, x, y, angle, isPlayer: team === 'player' };
      const ship = new HB.Ship(opts);
      ship.body.vx = 0;
      ship.body.vy = 0;
      ship.body.angVel = 0;

      // For shooter, equip the selected weapon cleanly in slot 0 so any weapon can be previewed on any hull
      if (team === 'player' && weaponId && Array.isArray(ship.weapons) && ship.weapons.length > 0) {
        const slot = ship.weapons[0];
        slot.weaponId = weaponId;
        slot.group = 'primary';
        slot.controlGroup = 'primary';
        slot.mountAngle = 0;
        slot.turretAngle = 0;
        slot.aimAngle = 0;
        slot.arcWidth = Math.PI * 2;
        slot.cooldownTimer = 0;
        slot.reloadTimer = 0;
        slot.ammo = 999;
        // Disable other slots so VFX stays clean and focused on the selected weapon
        for (let i = 1; i < ship.weapons.length; i++) {
          ship.weapons[i].group = 'disabled';
          ship.weapons[i].controlGroup = 'disabled';
          ship.weapons[i].autoEnabled = false;
        }
      } else if (team === 'enemy' && Array.isArray(ship.weapons)) {
        for (let i = 0; i < ship.weapons.length; i++) {
          ship.weapons[i].autoEnabled = false;
        }
      }
      return ship;
    }

    _applyWeaponDefToShooter() {
      const ctx = this.simCtx;
      const shooter = ctx && ctx.world ? ctx.world.player : null;
      if (!shooter || !Array.isArray(shooter.weapons) || shooter.weapons.length === 0) return;
      const wId = this._getActiveWeaponId();
      const rfOv = this.rf && this.rf.state && this.rf.state.overrides ? this.rf.state.overrides[wId] : null;
      const cloned = cloneWeaponWithOverrides(wId, rfOv, this.state.vfxScale);
      if (!cloned) return;
      const slot = shooter.weapons[0];
      slot.weaponId = wId;
      slot.def = cloned;
      if (typeof cloned.magazineSize === 'number' && cloned.magazineSize > 0) {
        slot.ammo = cloned.magazineSize;
      }
    }

    _syncTargetShields() {
      const ctx = this.simCtx;
      const tgt = ctx && ctx.world ? ctx.world.enemy : null;
      if (!tgt) return;
      if (this.state.shieldsOn) {
        tgt.controls.shield = true;
        tgt.shieldActive = true;
        if (tgt.hasQuadShields && typeof tgt.setShieldMode === 'function') {
          tgt.setShieldMode('balanced');
        } else {
          tgt.shieldMode = 'balanced';
        }
        tgt.shieldPosture = 'balanced';
        if (tgt.shields) {
          tgt.shields.front = tgt.shields.maxFront || 100;
          tgt.shields.left = tgt.shields.maxLeft || 100;
          tgt.shields.right = tgt.shields.maxRight || 100;
          tgt.shields.rear = tgt.shields.maxRear || 100;
        }
      } else {
        tgt.controls.shield = false;
        tgt.shieldActive = false;
        tgt.shieldMode = 'off';
        if (tgt.shields) {
          tgt.shields.front = 0;
          tgt.shields.left = 0;
          tgt.shields.right = 0;
          tgt.shields.rear = 0;
        }
      }
    }

    _resizeCanvas() {
      if (!this.canvas || !this.renderer) return;
      const cssW = Math.max(640, this.canvas.clientWidth || 880);
      const cssH = 436;
      this.renderer.width = cssW;
      this.renderer.height = cssH;
      const dpr = Math.min(2, global.devicePixelRatio || 1);
      this.renderer.dpr = dpr;
      this.canvas.width = Math.round(cssW * dpr);
      this.canvas.height = Math.round(cssH * dpr);
      this.camera.setViewport(cssW, cssH);
    }

    _applyCameraFraming() {
      if (!this.camera || !this.simCtx || !this.simCtx.world) return;
      this._resizeCanvas();
      const left = this.simCtx.world.player;
      const right = this.simCtx.world.enemy;
      if (!left || !right) return;
      const leftDefId = (left.def && left.def.id) || 'fighter_mk1';
      const sep = Math.max(120, Math.abs(right.body.x - left.body.x));
      const padM = ((left.def && left.def.radius) || 24) + ((right.def && right.def.radius) || 24) + 220;
      const spanM = sep + padM * 2;
      const fitZoom = HB.Math.clamp((this.renderer.width * 0.86) / Math.max(240, spanM), 0.04, 1.5);

      if (this.state.zoomMode === 'gameplay') {
        const gz = getDefaultShipZoom(leftDefId);
        this.camera.x = (left.body.x + right.body.x) * 0.5;
        this.camera.y = 0;
        this.camera.zoom = gz;
        this.camera.targetZoom = gz;
      } else if (this.state.zoomMode === 'closeup') {
        const cz = Math.min(1.6, Math.max(fitZoom * 1.9, getDefaultShipZoom(leftDefId) * 1.35));
        this.camera.x = right.body.x - Math.min(180, sep * 0.25);
        this.camera.y = 0;
        this.camera.zoom = cz;
        this.camera.targetZoom = cz;
      } else {
        this.camera.x = (left.body.x + right.body.x) * 0.5;
        this.camera.y = 0;
        this.camera.zoom = fitZoom;
        this.camera.targetZoom = fitZoom;
      }
      this.camera._prevX = this.camera.x;
      this.camera._prevY = this.camera.y;
      this.camera._prevZoom = this.camera.zoom;
    }

    rebuildScene() {
      if (!this._ensureEngine()) return;
      const leftId = this.rf ? this.rf.state.leftId : 'frigate_mk1';
      const rightId = this.rf ? this.rf.state.rightId : 'frigate_mk1';
      const sep = this.rf ? this.rf.state.sep : 900;
      const wId = this._getActiveWeaponId();
      if (this.elWeaponSel && this.elWeaponSel.value !== wId && this.elWeaponSel.querySelector(`option[value="${wId}"]`)) {
        this.elWeaponSel.value = wId;
      }
      this._buildFreshWorld(leftId, rightId, sep);
      this._applyCameraFraming();
      this.renderOnce();
    }

    activate() {
      if (!this._ensureEngine()) return;
      this.active = true;
      if (this.canvas) this.canvas.classList.remove('hidden');
      if (this.barEl) this.barEl.classList.remove('hidden');
      this.rebuildScene();
      this._startLoop();
    }

    deactivate() {
      this.active = false;
      if (this._rafId !== null) {
        cancelAnimationFrame(this._rafId);
        this._rafId = null;
      }
      if (this.canvas) this.canvas.classList.add('hidden');
      if (this.barEl) this.barEl.classList.add('hidden');
    }

    /** Programmatic deterministic setup for AI visual audit scripts */
    openStage(opts) {
      const o = opts || {};
      if (this.rf) {
        if (!this.rf.isOpen()) this.rf.open();
        if (o.leftId) this.rf.state.leftId = o.leftId;
        if (o.rightId) this.rf.state.rightId = o.rightId;
        if (typeof o.sep === 'number') this.rf.state.sep = o.sep;
        if (o.weaponId) this.rf.state.selectedWeaponId = o.weaponId;
        this.rf.setViewMode('vfx');
      }
      if (typeof o.seed === 'number' && HB.RNG) {
        HB.RNG.seedSim(o.seed);
        HB.RNG.seedVfx(o.seed);
      }
      if (typeof o.shieldsOn === 'boolean') {
        this.state.shieldsOn = o.shieldsOn;
        if (this.elChkShields) this.elChkShields.checked = o.shieldsOn;
      }
      if (typeof o.autoFire === 'boolean') {
        this.state.autoFire = o.autoFire;
        if (this.elChkAuto) this.elChkAuto.checked = o.autoFire;
      }
      if (typeof o.timeScale === 'number') {
        this.state.timeScale = o.timeScale;
        if (this.elTimeSel) this.elTimeSel.value = String(o.timeScale);
      }
      if (typeof o.vfxScale === 'number') {
        this.state.vfxScale = o.vfxScale;
        if (this.elScaleSl) this.elScaleSl.value = String(o.vfxScale);
        if (this.elScaleLbl) this.elScaleLbl.textContent = `${o.vfxScale.toFixed(1)}×`;
      }
      if (o.zoomMode) {
        this.state.zoomMode = o.zoomMode;
        if (this.elZoomSel) this.elZoomSel.value = o.zoomMode;
      }
      this.rebuildScene();
      return this.getSnapshotMeta();
    }

    fireVolley() {
      const ctx = this.simCtx;
      const shooter = ctx && ctx.world ? ctx.world.player : null;
      const target = ctx && ctx.world ? ctx.world.enemy : null;
      if (!shooter || !target || !Array.isArray(shooter.weapons) || shooter.weapons.length === 0) return false;
      const slot = shooter.weapons[0];
      slot.cooldownTimer = 0;
      slot.reloadTimer = 0;
      slot.burstRemaining = 0;
      shooter.energy = shooter.maxEnergy || 100;
      shooter.controls.aimWorldX = target.body.x;
      shooter.controls.aimWorldY = target.body.y;
      shooter.controls.firePrimary = true;
      this.state.shotsFired++;
      this._stepSimOnce(FIXED_DT, true);
      return true;
    }

    stepFrames(count, dt) {
      const n = Math.max(1, Math.min(600, Math.floor(Number(count) || 1)));
      const stepDt = typeof dt === 'number' && dt > 0 ? dt : FIXED_DT;
      for (let i = 0; i < n; i++) {
        this._stepSimOnce(stepDt, false);
      }
      this.renderOnce();
      return this.getSnapshotMeta();
    }

    _stepSimOnce(dt, forceFire) {
      const ctx = this.simCtx;
      if (!ctx || !ctx.world) return;
      const w = ctx.world;
      const shooter = w.player;
      const target = w.enemy;
      if (!shooter || !target) return;

      const half = Math.max(120, this.rf ? this.rf.state.sep : 900) * 0.5;
      // Pin both hulls on range markers so recoil/impulse never pushes them out of frame
      shooter.body.x = -half;
      shooter.body.y = 0;
      shooter.body.vx = 0;
      shooter.body.vy = 0;
      shooter.body.angle = 0;
      shooter.body.angVel = 0;
      shooter.energy = shooter.maxEnergy || 100;

      target.body.x = half;
      target.body.y = 0;
      target.body.vx = 0;
      target.body.vy = 0;
      target.body.angle = Math.PI;
      target.body.angVel = 0;
      target.alive = true;
      target.hull = Math.max(target.hull, (target.maxHull || 100) * 0.55);
      target.energy = target.maxEnergy || 100;
      if (this.state.shieldsOn) {
        target.controls.shield = true;
        target.shieldActive = true;
        if (target.shields && target.shields.front < (target.shields.maxFront || 100) * 0.25) {
          target.shields.front = (target.shields.maxFront || 100) * 0.8;
        }
      } else {
        target.controls.shield = false;
        target.shieldActive = false;
      }

      shooter.controls.aimWorldX = target.body.x;
      shooter.controls.aimWorldY = target.body.y;
      shooter.controls.firePrimary = Boolean(forceFire || this.state.autoFire);
      shooter.controls.fireSecondary = false;
      shooter.controls.fireSecondaryBank = false;
      shooter.controls.thrust = 0;
      shooter.controls.turn = 0;
      shooter.controls.boost = false;

      if (typeof ctx._tickWeaponBehaviors === 'function') {
        ctx._tickWeaponBehaviors('prePhysics', dt);
      }

      for (let i = 0; i < w.ships.length; i++) {
        const sh = w.ships[i];
        const tgt = sh.isPlayer ? target : shooter;
        sh.update(dt, w.projectiles, this.effects, null, ctx.audio, this.camera, tgt, w.ships);
      }

      if (typeof ctx._tickWeaponBehaviors === 'function') {
        ctx._tickWeaponBehaviors('postCollision', dt);
      }
      if (typeof ctx._updateProjectiles === 'function') {
        ctx._updateProjectiles(dt);
      }
      if (this.effects && typeof this.effects.update === 'function') {
        this.effects.update(dt);
      }

      // Re-anchor positions post-step
      shooter.body.x = -half;
      shooter.body.y = 0;
      target.body.x = half;
      target.body.y = 0;

      w.time = (w.time || 0) + dt;
      this.state.simTime += dt;
    }

    renderOnce() {
      if (!this.renderer || !this.simCtx || !this.simCtx.world) return;
      this._resizeCanvas();
      this.renderer.render(this.simCtx.world, this.camera);
      this._updateReadout();
    }

    _updateReadout() {
      if (!this.elReadout || !this.simCtx || !this.simCtx.world) return;
      const w = this.simCtx.world;
      const wId = this._getActiveWeaponId();
      const projs = w.projectiles ? w.projectiles.length : 0;
      const parts = this.effects && this.effects.particles ? this.effects.particles.length : 0;
      const tgt = w.enemy;
      const shPct =
        tgt && tgt.shields && tgt.shields.maxFront > 0
          ? Math.round((tgt.shields.front / tgt.shields.maxFront) * 100)
          : 0;
      this.elReadout.textContent = `${wId} · t=${this.state.simTime.toFixed(2)}s · ${projs} proj · ${parts} vfx · tgt shield ${this.state.shieldsOn ? shPct + '%' : 'OFF'}`;
    }

    getSnapshotMeta() {
      const w = this.simCtx && this.simCtx.world ? this.simCtx.world : null;
      const shooter = w ? w.player : null;
      const tgt = w ? w.enemy : null;
      return {
        weaponId: this._getActiveWeaponId(),
        leftId: this.rf ? this.rf.state.leftId : null,
        rightId: this.rf ? this.rf.state.rightId : null,
        leftDefId: shooter && shooter.def ? shooter.def.id : null,
        rightDefId: tgt && tgt.def ? tgt.def.id : null,
        zoom: this.camera ? Math.round(this.camera.zoom * 100) / 100 : 0,
        sep: this.rf ? this.rf.state.sep : 0,
        zoomMode: this.state.zoomMode,
        shieldsOn: this.state.shieldsOn,
        vfxScale: this.state.vfxScale,
        simTime: Math.round(this.state.simTime * 100) / 100,
        projectiles: w && w.projectiles ? w.projectiles.length : 0,
        particles: this.effects && this.effects.particles ? this.effects.particles.length : 0,
        targetHullPct: tgt && tgt.maxHull ? Math.round((tgt.hull / tgt.maxHull) * 100) : 0
      };
    }

    _startLoop() {
      if (this._rafId !== null) return;
      this._lastNow = performance.now();
      this._accum = 0;

      const tick = (now) => {
        if (!this.active) {
          this._rafId = null;
          return;
        }
        const rawDt = Math.min(0.05, Math.max(0, (now - this._lastNow) / 1000));
        this._lastNow = now;
        const scale = this.state.timeScale;
        if (scale > 0) {
          this._accum += rawDt * scale;
          let steps = 0;
          while (this._accum >= FIXED_DT && steps < 4) {
            this._stepSimOnce(FIXED_DT, false);
            this._accum -= FIXED_DT;
            steps++;
          }
          if (steps >= 4) this._accum = 0;
        }
        this.renderOnce();
        this._rafId = requestAnimationFrame(tick);
      };
      this._rafId = requestAnimationFrame(tick);
    }
  }

  HB.VfxLab = VfxLab;
})(window);
