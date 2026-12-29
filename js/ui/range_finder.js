(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  const PLAYABLE_HULL_IDS = [
    'fighter_mk1',
    'bomber_mk1',
    'corvette_mk1',
    'frigate_mk1',
    'destroyer_mk1',
    'cruiser_mk1'
  ];

  const MATCHUP_PRESETS = [
    { id: 'f_vs_f', label: 'Fighter vs Fighter', left: 'fighter_mk1', right: 'fighter_mk1', sep: 520 },
    { id: 'b_vs_fr', label: 'Bomber vs Frigate', left: 'bomber_mk1', right: 'frigate_mk1', sep: 980 },
    { id: 'c_vs_f', label: 'Corvette vs Fighter', left: 'corvette_mk1', right: 'fighter_mk1', sep: 720 },
    { id: 'c_vs_c', label: 'Corvette vs Corvette', left: 'corvette_mk1', right: 'corvette_mk1', sep: 950 },
    { id: 'c_vs_fr', label: 'Corvette vs Frigate', left: 'corvette_mk1', right: 'frigate_mk1', sep: 1350 },
    { id: 'fr_vs_fr', label: 'Frigate vs Frigate', left: 'frigate_mk1', right: 'frigate_mk1', sep: 2050 },
    { id: 'fr_vs_b', label: 'Frigate vs Bomber', left: 'frigate_mk1', right: 'bomber_mk1', sep: 1050 },
    { id: 'b_vs_cr', label: 'Bomber vs Cruiser', left: 'bomber_mk1', right: 'cruiser_mk1', sep: 1400 }
  ];

  const TACTICAL_CATEGORIES = new Set(['ordnance', 'missile', 'mlrs', 'tether', 'beam', 'mine', 'decoy', 'cloak', 'tractor']);

  function isWeaponTacticalRmb(w) {
    if (!w) return false;
    if (w.isSecondaryBank) return false;
    const role = w.roleLabel || '';
    if (role.indexOf('RMB') !== -1) return true;
    if (role.indexOf('LMB') !== -1) return false;
    if (w.fireMode === 'tether' || w.fireMode === 'spinal_siege') return true;
    return TACTICAL_CATEGORIES.has(w.category);
  }

  function getShipZoom(shipId) {
    const map = HB.Data && HB.Data.DEFAULT_SHIP_ZOOM;
    if (map && typeof map[shipId] === 'number') return map[shipId];
    return shipId === 'cruiser_mk1'
      ? 0.15
      : shipId === 'destroyer_mk1'
        ? 0.19
        : shipId === 'frigate_mk1'
          ? 0.30
          : shipId === 'corvette_mk1'
            ? 0.48
            : shipId === 'bomber_mk1'
              ? 0.85
              : 1.05;
  }

  function getHullDrawSize(shipId, shipDef) {
    const map = HB.Sprites && HB.Sprites.HULL_DRAW_SIZE;
    if (map && typeof map[shipId] === 'number') return map[shipId];
    return Math.round(((shipDef && shipDef.radius) || 24) * 3.1);
  }

  function getShipMeta(shipId) {
    const def = HB.Data && HB.Data.SHIPS ? HB.Data.SHIPS[shipId] : null;
    if (!def) return null;
    const ar = def.directionalArmor && typeof def.directionalArmor.armorRating === 'number'
      ? def.directionalArmor.armorRating
      : 0;
    return {
      id: shipId,
      def,
      name: def.shipClass || def.name || shipId,
      fullName: def.name || shipId,
      r: def.radius || 22,
      shdR: def.shieldRadius || 0,
      ar,
      drawSize: getHullDrawSize(shipId, def),
      zoom: getShipZoom(shipId)
    };
  }

  /**
   * Dynamically resolves every mountable active weapon for a ship directly from
   * HB.Data.resolveShipMounts + HB.Data.WEAPONS so weapon edits update automatically.
   */
  function getShipWeaponEntries(shipMeta) {
    if (!shipMeta || !shipMeta.def || !HB.Data) return [];
    const mounts = typeof HB.Data.resolveShipMounts === 'function'
      ? HB.Data.resolveShipMounts(shipMeta.def)
      : [];
    const seen = new Map();

    for (let i = 0; i < mounts.length; i++) {
      const m = mounts[i];
      const group = m.defaultGroup || 'primary';
      const size = m.size || 'small';
      const mountTag = m.mountTag || (m.mountStyle === 'bomber_strike_bay' ? 'strike_bay' : '');

      let candidates;
      if (group === 'secondary_bank') {
        candidates = typeof HB.Data.getSecondaryBankWeapons === 'function'
          ? HB.Data.getSecondaryBankWeapons()
          : [];
      } else {
        const allSize = typeof HB.Data.getWeaponsForMountSize === 'function'
          ? HB.Data.getWeaponsForMountSize(size)
          : [];
        candidates = allSize.filter((w) => {
          if (!w || w.isSecondaryBank) return false;
          if (w.requiredMountTag && w.requiredMountTag !== mountTag) return false;
          if (w.excludedMountTag && w.excludedMountTag === mountTag) return false;
          const isRmb = isWeaponTacticalRmb(w);
          return group === 'secondary' ? isRmb : !isRmb;
        });
      }

      const slotLabel = group === 'secondary_bank' ? 'MMB' : group === 'secondary' ? 'RMB' : 'LMB';
      for (let j = 0; j < candidates.length; j++) {
        const w = candidates[j];
        if (!w || !w.id || seen.has(w.id)) continue;
        seen.set(w.id, {
          id: w.id,
          w,
          slotLabel,
          controlGroup: group,
          mountSize: w.mountSize || size
        });
      }
    }

    const orderWeight = { LMB: 0, MMB: 1, RMB: 2 };
    return Array.from(seen.values()).sort((a, b) => {
      const wa = orderWeight[a.slotLabel] ?? 3;
      const wb = orderWeight[b.slotLabel] ?? 3;
      if (wa !== wb) return wa - wb;
      return (a.w.range || 0) - (b.w.range || 0);
    });
  }

  function formatWeaponColor(w) {
    if (!w) return '#38bdf8';
    if (w.id === 'heavy_rotary') return '#f59e0b';
    if (w.id === 'railgun') return '#38bdf8';
    if (w.id === 'mass_driver') return '#60a5fa';
    if (w.id === 'siphon_tether') return '#c084fc';
    return w.color || '#38bdf8';
  }

  function getSizeShort(sz) {
    return sz === 'large' ? 'L' : sz === 'medium' ? 'M' : 'S';
  }

  class RangeFinder {
    constructor(game) {
      this.game = game || null;
      this.root = null;
      this.canvas = null;
      this.lastGeom = null;
      this.dragging = false;
      this.boundKeyDown = null;
      this.boundResize = null;

      this.state = {
        presetId: 'b_vs_fr',
        leftId: 'bomber_mk1',
        rightId: 'frigate_mk1',
        screenMode: 'live', // 'live' | '1280' | '1440' | '1920'
        viewMode: 'ruler', // 'ruler' | 'arcs'
        arcStatePreset: 'ready', // 'ready' | 'mixed' | 'far_offline'
        targetBearingRad: 0,
        sep: 820,
        ionEdgeOverride: null, // null = follow live weapon flag; boolean = sandbox override
        selectedWeaponId: 'siphon_tether',
        overrides: {} // weaponId -> { range?: number, speed?: number }
      };

      this._initDom();
      if (HB.Sprites && typeof HB.Sprites.onReady === 'function') {
        HB.Sprites.onReady(() => {
          if (this.isOpen()) this.render();
        });
      }
    }

    _initDom() {
      if (typeof document === 'undefined') return;
      this.root = document.getElementById('overlay-range-finder');
      if (!this.root) return;

      this.elVersion = document.getElementById('rf-version-pill');
      this.elLiveBadge = document.getElementById('rf-live-badge');
      this.elPresetRow = document.getElementById('rf-preset-row');
      this.elSelLeft = document.getElementById('rf-sel-left');
      this.elSelRight = document.getElementById('rf-sel-right');
      this.elSelScreen = document.getElementById('rf-sel-screen');
      this.elHeadline = document.getElementById('rf-matchup-title');
      this.elGap = document.getElementById('rf-gap-readout');
      this.elBtnViewRuler = document.getElementById('rf-btn-view-ruler');
      this.elBtnViewArcs = document.getElementById('rf-btn-view-arcs');
      this.elArcStateWrap = document.getElementById('rf-arc-state-wrap');
      this.elSelArcState = document.getElementById('rf-sel-arc-state');
      this.canvas = document.getElementById('rf-canvas');

      this.elSep = document.getElementById('rf-sl-sep');
      this.elLblSep = document.getElementById('rf-lbl-sep');
      this.elSelOverrideWep = document.getElementById('rf-sel-override-wep');
      this.elSlWepRng = document.getElementById('rf-sl-wep-rng');
      this.elLblWepRng = document.getElementById('rf-lbl-wep-rng');
      this.elSlWepSpd = document.getElementById('rf-sl-wep-spd');
      this.elLblWepSpd = document.getElementById('rf-lbl-wep-spd');
      this.elChkIonEdge = document.getElementById('rf-chk-ion-edge');

      this.elLeftHead = document.getElementById('rf-left-head');
      this.elRightHead = document.getElementById('rf-right-head');
      this.elLeftList = document.getElementById('rf-left-list');
      this.elRightList = document.getElementById('rf-right-list');

      this.btnReset = document.getElementById('rf-btn-reset');
      this.btnClose = document.getElementById('rf-btn-close');

      this._populateSelects();
      this._bindEvents();
    }

    _populateSelects() {
      if (!this.elSelLeft || !this.elSelRight) return;
      this.elSelLeft.innerHTML = '';
      this.elSelRight.innerHTML = '';
      for (let i = 0; i < PLAYABLE_HULL_IDS.length; i++) {
        const meta = getShipMeta(PLAYABLE_HULL_IDS[i]);
        if (!meta) continue;
        const optL = document.createElement('option');
        optL.value = meta.id;
        optL.textContent = meta.name;
        this.elSelLeft.appendChild(optL);

        const optR = document.createElement('option');
        optR.value = meta.id;
        optR.textContent = meta.name;
        this.elSelRight.appendChild(optR);
      }

      if (this.elVersion && HB.VERSION) {
        this.elVersion.textContent = HB.VERSION.tag || `v${HB.VERSION.semver}`;
      }
    }

    setViewMode(mode) {
      const next = mode === 'arcs' ? 'arcs' : 'ruler';
      if (this.state.viewMode === next) return;
      this.state.viewMode = next;
      this._syncInputs();
      this.render();
    }

    _bindEvents() {
      if (this.btnClose) {
        this.btnClose.addEventListener('click', () => this.close());
      }
      if (this.btnReset) {
        this.btnReset.addEventListener('click', () => this.resetToLive());
      }
      if (this.root) {
        this.root.addEventListener('click', (ev) => {
          if (ev.target === this.root) this.close();
        });
      }

      if (this.elBtnViewRuler) {
        this.elBtnViewRuler.addEventListener('click', () => this.setViewMode('ruler'));
      }
      if (this.elBtnViewArcs) {
        this.elBtnViewArcs.addEventListener('click', () => this.setViewMode('arcs'));
      }
      if (this.elSelArcState) {
        this.elSelArcState.addEventListener('change', (ev) => {
          this.state.arcStatePreset = ev.target.value || 'ready';
          this.render();
        });
      }

      if (this.elSelLeft) {
        this.elSelLeft.addEventListener('change', (ev) => {
          this.state.leftId = ev.target.value;
          this.state.presetId = '';
          this._syncInputs();
          this.render();
        });
      }
      if (this.elSelRight) {
        this.elSelRight.addEventListener('change', (ev) => {
          this.state.rightId = ev.target.value;
          this.state.presetId = '';
          this._syncInputs();
          this.render();
        });
      }
      if (this.elSelScreen) {
        this.elSelScreen.addEventListener('change', (ev) => {
          this.state.screenMode = ev.target.value;
          this._syncInputs();
          this.render();
        });
      }
      if (this.elSep) {
        this.elSep.addEventListener('input', (ev) => {
          this.state.sep = Number(ev.target.value);
          this.render();
        });
      }
      if (this.elSelOverrideWep) {
        this.elSelOverrideWep.addEventListener('change', (ev) => {
          this.state.selectedWeaponId = ev.target.value;
          this._syncWeaponOverrideSliders();
          this.render();
        });
      }
      if (this.elSlWepRng) {
        this.elSlWepRng.addEventListener('input', (ev) => {
          const wid = this.state.selectedWeaponId;
          if (!wid) return;
          const ov = this.state.overrides[wid] || {};
          ov.range = Number(ev.target.value);
          this.state.overrides[wid] = ov;
          this.render();
        });
      }
      if (this.elSlWepSpd) {
        this.elSlWepSpd.addEventListener('input', (ev) => {
          const wid = this.state.selectedWeaponId;
          if (!wid) return;
          const ov = this.state.overrides[wid] || {};
          ov.speed = Number(ev.target.value);
          this.state.overrides[wid] = ov;
          this.render();
        });
      }
      if (this.elChkIonEdge) {
        this.elChkIonEdge.addEventListener('change', (ev) => {
          this.state.ionEdgeOverride = !!ev.target.checked;
          this.render();
        });
      }

      if (this.canvas) {
        const updateDrag = (clientX, clientY) => {
          if (!this.lastGeom) return;
          const rect = this.canvas.getBoundingClientRect();
          const x = clientX - rect.left;
          const y = clientY - rect.top;
          const minSep = Number(this.elSep ? this.elSep.min : 120);
          const maxSep = Number(this.elSep ? this.elSep.max : 4800);
          if (this.state.viewMode === 'arcs') {
            const dx = x - this.lastGeom.leftX;
            const dy = y - this.lastGeom.cy;
            const m = Math.round(Math.hypot(dx, dy) / Math.max(0.0001, this.lastGeom.pxPerM));
            this.state.sep = Math.max(minSep, Math.min(maxSep, m));
            this.state.targetBearingRad = Math.atan2(dy, dx);
          } else {
            const m = Math.round((x - this.lastGeom.leftX) / this.lastGeom.pxPerM);
            this.state.sep = Math.max(minSep, Math.min(maxSep, m));
          }
          if (this.elSep) this.elSep.value = String(this.state.sep);
          this.render();
        };

        this.canvas.addEventListener('pointerdown', (ev) => {
          this.dragging = true;
          if (typeof this.canvas.setPointerCapture === 'function') {
            this.canvas.setPointerCapture(ev.pointerId);
          }
          updateDrag(ev.clientX, ev.clientY);
        });
        this.canvas.addEventListener('pointermove', (ev) => {
          if (this.dragging) updateDrag(ev.clientX, ev.clientY);
        });
        this.canvas.addEventListener('pointerup', () => {
          this.dragging = false;
        });
        this.canvas.addEventListener('pointercancel', () => {
          this.dragging = false;
        });
      }

      this.boundKeyDown = (ev) => {
        if (ev.key === 'Escape' && this.isOpen()) {
          ev.preventDefault();
          this.close();
        }
      };
      document.addEventListener('keydown', this.boundKeyDown);

      this.boundResize = () => {
        if (this.isOpen()) {
          this._syncInputs();
          this.render();
        }
      };
      global.addEventListener('resize', this.boundResize);
    }

    isOpen() {
      return !!(this.root && !this.root.classList.contains('hidden'));
    }

    open(opts) {
      if (!this.root) return;
      if (opts && opts.presetId) {
        const preset = MATCHUP_PRESETS.find((p) => p.id === opts.presetId);
        if (preset) {
          this.state.presetId = preset.id;
          this.state.leftId = preset.left;
          this.state.rightId = preset.right;
          this.state.sep = preset.sep;
        }
      } else if (opts && opts.leftId) {
        this.state.leftId = opts.leftId;
        if (opts.rightId) this.state.rightId = opts.rightId;
      }
      this.root.classList.remove('hidden');
      this._syncInputs();
      this.render();
    }

    close() {
      if (!this.root) return;
      this.root.classList.add('hidden');
    }

    resetToLive() {
      this.state.ionEdgeOverride = null;
      this.state.overrides = {};
      this.state.targetBearingRad = 0;
      this._syncInputs();
      this.render();
    }

    checkAutoOpenFromUrl() {
      try {
        const params = new URLSearchParams(global.location ? global.location.search : '');
        const hash = global.location ? (global.location.hash || '').toLowerCase() : '';
        if (params.get('rangefinder') === '1' || params.get('range_finder') === '1' || hash === '#range-finder' || hash === '#rangefinder') {
          this.open();
          return true;
        }
      } catch (_) {
        // Ignore URL parsing issues in restricted contexts
      }
      return false;
    }

    _getScreenWidthPx() {
      if (this.state.screenMode === 'live') {
        const w = typeof global.innerWidth === 'number' && global.innerWidth > 320 ? global.innerWidth : 1440;
        return Math.round(w);
      }
      return Number(this.state.screenMode) || 1440;
    }

    _halfScreenMeters(shipMeta) {
      return Math.round((this._getScreenWidthPx() * 0.5) / (shipMeta ? shipMeta.zoom : 1.0));
    }

    _isSandboxModified() {
      if (this.state.ionEdgeOverride !== null) return true;
      return Object.keys(this.state.overrides).length > 0;
    }

    _isIonEdgeActive(w) {
      if (this.state.ionEdgeOverride !== null) return this.state.ionEdgeOverride;
      return !!(w && w.tetherEdgeBased);
    }

    _getWeaponReach(shooter, target, entry) {
      const w = entry.w;
      const ov = this.state.overrides[entry.id] || null;
      const liveBaseRange = w.range || 680;
      const baseRange = ov && typeof ov.range === 'number' ? ov.range : liveBaseRange;
      const liveSpeed = w.projectileSpeed || w.maxProjectileSpeed || 0;
      const speed = ov && typeof ov.speed === 'number' ? ov.speed : liveSpeed;
      const isTether = w.fireMode === 'tether' || w.category === 'tether';
      const isBeam = w.fireMode === 'spinal_siege' || w.category === 'beam';

      const travelRng = Math.round(baseRange);
      const muzzleOffset = shooter.r;
      const tgtSurface = target.shdR > 0 ? target.shdR : target.r;
      const edgeIon = this._isIonEdgeActive(w);

      // Matches live weapon_behaviors.js (tether: muzzle -> target center, or + target.r if edge-based)
      // and weapon_battery.js / projectile.js (projectiles: muzzle -> target shield/hull edge).
      const maxCenterToCenter = isTether
        ? muzzleOffset + travelRng + (edgeIon ? target.r : 0)
        : muzzleOffset + travelRng + tgtSurface;

      const splashR = w.splashRadius ? Math.round(w.splashRadius) : 0;

      const edited = !!(ov && (ov.range !== undefined || ov.speed !== undefined));
      return {
        entry,
        w,
        color: formatWeaponColor(w),
        baseRange,
        travelRng,
        speed,
        isTether,
        isBeam,
        edgeIon,
        maxCenterToCenter,
        splashR,
        edited
      };
    }

    _syncInputs() {
      const left = getShipMeta(this.state.leftId);
      const right = getShipMeta(this.state.rightId);
      if (!left || !right) return;

      const isArcs = this.state.viewMode === 'arcs';
      if (this.elBtnViewRuler) {
        this.elBtnViewRuler.classList.toggle('active', !isArcs);
        this.elBtnViewRuler.setAttribute('aria-selected', isArcs ? 'false' : 'true');
      }
      if (this.elBtnViewArcs) {
        this.elBtnViewArcs.classList.toggle('active', isArcs);
        this.elBtnViewArcs.setAttribute('aria-selected', isArcs ? 'true' : 'false');
      }
      if (this.elArcStateWrap) {
        this.elArcStateWrap.classList.toggle('hidden', !isArcs);
      }
      if (this.elSelArcState) {
        this.elSelArcState.value = this.state.arcStatePreset;
      }
      if (this.canvas) {
        this.canvas.classList.toggle('is-arcs-mode', isArcs);
      }

      const minSep = Math.max(120, Math.round(left.r + right.r + 50));
      const maxSep = Math.min(4800, Math.max(1800, this._halfScreenMeters(left) + right.shdR + 650));
      this.state.sep = Math.max(minSep, Math.min(maxSep, this.state.sep));

      if (this.elSep) {
        this.elSep.min = String(minSep);
        this.elSep.max = String(maxSep);
        this.elSep.value = String(this.state.sep);
      }
      if (this.elSelLeft) this.elSelLeft.value = this.state.leftId;
      if (this.elSelRight) this.elSelRight.value = this.state.rightId;
      if (this.elSelScreen) {
        const liveOpt = this.elSelScreen.querySelector('option[value="live"]');
        if (liveOpt) {
          const liveW = typeof global.innerWidth === 'number' && global.innerWidth > 320 ? Math.round(global.innerWidth) : 1440;
          liveOpt.textContent = `Live (${liveW}px)`;
        }
        this.elSelScreen.value = this.state.screenMode;
      }

      const ionDef = HB.Data && HB.Data.WEAPONS ? HB.Data.WEAPONS.siphon_tether : null;
      if (this.elChkIonEdge) {
        this.elChkIonEdge.checked = this._isIonEdgeActive(ionDef);
      }

      // Populate override weapon dropdown with weapons currently on Left or Right ship
      const combined = [];
      const seen = new Set();
      const leftList = getShipWeaponEntries(left);
      const rightList = getShipWeaponEntries(right);
      for (let i = 0; i < leftList.length; i++) {
        if (!seen.has(leftList[i].id)) {
          seen.add(leftList[i].id);
          combined.push(leftList[i]);
        }
      }
      for (let i = 0; i < rightList.length; i++) {
        if (!seen.has(rightList[i].id)) {
          seen.add(rightList[i].id);
          combined.push(rightList[i]);
        }
      }
      if (this.elSelOverrideWep) {
        if (!seen.has(this.state.selectedWeaponId) && combined.length > 0) {
          this.state.selectedWeaponId = combined[0].id;
        }
        this.elSelOverrideWep.innerHTML = '';
        for (let i = 0; i < combined.length; i++) {
          const opt = document.createElement('option');
          opt.value = combined[i].id;
          opt.textContent = combined[i].w.name;
          this.elSelOverrideWep.appendChild(opt);
        }
        this.elSelOverrideWep.value = this.state.selectedWeaponId;
      }

      this._syncWeaponOverrideSliders();
    }

    _syncWeaponOverrideSliders() {
      const wid = this.state.selectedWeaponId;
      const w = HB.Data && HB.Data.WEAPONS ? HB.Data.WEAPONS[wid] : null;
      if (!w) return;
      const ov = this.state.overrides[wid] || {};
      const liveRng = w.range || 680;
      const curRng = typeof ov.range === 'number' ? ov.range : liveRng;
      const maxSliderRng = Math.max(2000, Math.ceil((Math.max(liveRng, curRng) * 1.6) / 100) * 100);
      if (this.elSlWepRng) {
        this.elSlWepRng.min = '200';
        this.elSlWepRng.max = String(maxSliderRng);
        this.elSlWepRng.step = '20';
        this.elSlWepRng.value = String(curRng);
      }

      const isInstant = w.fireMode === 'tether' || w.fireMode === 'spinal_siege' || (w.projectileSpeed || 0) >= 9000;
      const liveSpd = w.projectileSpeed || w.maxProjectileSpeed || 1000;
      const curSpd = typeof ov.speed === 'number' ? ov.speed : liveSpd;
      if (this.elSlWepSpd) {
        this.elSlWepSpd.disabled = isInstant;
        this.elSlWepSpd.min = '160';
        this.elSlWepSpd.max = String(Math.max(2600, Math.ceil((liveSpd * 1.6) / 100) * 100));
        this.elSlWepSpd.step = '20';
        this.elSlWepSpd.value = String(Math.min(Number(this.elSlWepSpd.max), curSpd));
      }
    }

    _renderPresets() {
      if (!this.elPresetRow) return;
      this.elPresetRow.innerHTML = '';
      for (let i = 0; i < MATCHUP_PRESETS.length; i++) {
        const p = MATCHUP_PRESETS[i];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'rf-btn' + (this.state.presetId === p.id ? ' active' : '');
        btn.textContent = p.label;
        btn.addEventListener('click', () => {
          this.state.presetId = p.id;
          this.state.leftId = p.left;
          this.state.rightId = p.right;
          this.state.sep = p.sep;
          this._syncInputs();
          this.render();
        });
        this.elPresetRow.appendChild(btn);
      }
    }

    _computeWorldSpan(left, right) {
      const screenHalf = this._halfScreenMeters(left);
      const need = Math.max(
        this.state.sep + Math.max(right.shdR, right.r) + 260,
        screenHalf + 260,
        1550
      );
      return Math.min(5400, need);
    }

    _drawShipOnCanvas(ctx, shipMeta, team, cx, cy, pxPerM, faceLeft, accentColor) {
      // True-to-scale shield bubble
      if (shipMeta.shdR > 0) {
        ctx.save();
        ctx.fillStyle = faceLeft ? 'rgba(239, 83, 80, 0.08)' : 'rgba(76, 201, 240, 0.09)';
        ctx.strokeStyle = faceLeft ? 'rgba(239, 83, 80, 0.58)' : 'rgba(76, 201, 240, 0.68)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(6, shipMeta.shdR * pxPerM), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      const truePx = shipMeta.drawSize * pxPerM;
      const drawPx = Math.max(22, truePx);

      if (truePx < 22) {
        ctx.save();
        ctx.strokeStyle = accentColor;
        ctx.globalAlpha = 0.45;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.arc(cx, cy, 14, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      const dpr = global.devicePixelRatio || 1;
      const sprite = HB.Sprites && typeof HB.Sprites.getPreviewSprite === 'function'
        ? HB.Sprites.getPreviewSprite(shipMeta.id, team, drawPx * dpr)
        : null;

      if (sprite && sprite.img) {
        ctx.save();
        ctx.translate(cx, cy);
        if (faceLeft) ctx.rotate(Math.PI);
        ctx.drawImage(sprite.img, -drawPx * 0.5, -drawPx * 0.5, drawPx, drawPx);
        ctx.restore();
      } else {
        ctx.save();
        ctx.fillStyle = accentColor;
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(5, shipMeta.r * pxPerM), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Hull center pip
      ctx.save();
      ctx.fillStyle = accentColor;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(cx, cy, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _draw2DArcsCanvas(ctx, cssW, cssH, left, right) {
      const arcsApi = HB.TacticalArcs;
      const descriptors =
        arcsApi && typeof arcsApi.buildDescriptorsFromShipDef === 'function'
          ? arcsApi.buildDescriptorsFromShipDef(left.def, this.state.overrides, this.state.arcStatePreset)
          : [];

      let maxWeaponRange = 1000;
      let hasAftOrSide = false;
      for (let i = 0; i < descriptors.length; i++) {
        const d = descriptors[i];
        if (d.range > maxWeaponRange) maxWeaponRange = d.range;
        if (d.fullCircle || Math.abs(d.arcCenter) > 0.7 || d.arcWidth > Math.PI) {
          hasAftOrSide = true;
        }
      }

      // Compute clean uniform scale so the entire 2D arc envelope fits inside cssH with margin
      const halfH = cssH * 0.5 - 26;
      const cx = hasAftOrSide ? Math.round(cssW * 0.44) : Math.round(cssW * 0.18);
      const cy = Math.round(cssH * 0.5);
      const availRight = cssW - cx - 44;
      const maxFitR = Math.max(maxWeaponRange * 1.08, left.shdR + 240);
      const pxPerM = hasAftOrSide
        ? Math.min(halfH / maxFitR, (Math.min(cx - 32, availRight)) / maxFitR)
        : Math.min(availRight / maxFitR, halfH / (maxFitR * 0.78));

      this.lastGeom = { leftX: cx, pxPerM, rightX: cx + Math.cos(this.state.targetBearingRad) * this.state.sep * pxPerM, cy };

      // 1. Subtle concentric range grid & cardinal crosshairs centered on Left ship
      const ringStep = maxWeaponRange > 2400 ? 1000 : maxWeaponRange > 1300 ? 500 : 250;
      ctx.save();
      ctx.font = '10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      for (let rM = ringStep; rM <= maxWeaponRange * 1.4; rM += ringStep) {
        const rPx = rM * pxPerM;
        if (rPx > cssW) break;
        ctx.strokeStyle = 'rgba(142, 182, 224, 0.10)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx, cy, rPx, 0, Math.PI * 2);
        ctx.stroke();
        const lx = hasAftOrSide ? cx - rPx * 0.866 - 6 : cx + rPx * 0.707 + 4;
        const ly = hasAftOrSide ? cy - rPx * 0.5 - 2 : cy - rPx * 0.707 - 2;
        if (lx > 18 && lx < cssW - 44 && ly > 18 && ly < cssH - 36) {
          ctx.fillStyle = 'rgba(130, 160, 198, 0.52)';
          ctx.textAlign = hasAftOrSide ? 'right' : 'left';
          ctx.fillText(`${rM}m`, lx, ly);
        }
      }

      // Faint cardinal bearing lines (0 deg nose, +-90 deg broadside, 180 deg aft)
      ctx.strokeStyle = 'rgba(142, 182, 224, 0.12)';
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.moveTo(16, cy);
      ctx.lineTo(cssW - 16, cy);
      ctx.moveTo(cx, 16);
      ctx.lineTo(cx, cssH - 16);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // 2. Shared Option A Firing Arcs (1:1 identical to live combat [V] / RNG mode)
      if (arcsApi && typeof arcsApi.drawOptionAArcs === 'function') {
        arcsApi.drawOptionAArcs(ctx, {
          cx,
          cy,
          angle: 0,
          innerRadius: left.shdR > 0 ? left.shdR : left.r + 10,
          descriptors,
          unitScale: pxPerM,
          screenZoom: 1,
          showLabels: true,
          labelFontPx: 10.5
        });
      }

      // 3. Draw draggable Right (target) ship at (sep, targetBearingRad) & bearing vector line
      const bRad = this.state.targetBearingRad || 0;
      const tx = cx + Math.cos(bRad) * this.state.sep * pxPerM;
      const ty = cy + Math.sin(bRad) * this.state.sep * pxPerM;

      ctx.save();
      ctx.strokeStyle = 'rgba(239, 83, 80, 0.42)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Real OVA sprites at true-to-scale size
      this._drawShipOnCanvas(ctx, right, 'enemy', tx, ty, pxPerM, true, '#ef5350');
      this._drawShipOnCanvas(ctx, left, 'player', cx, cy, pxPerM, false, '#5dd39e');

      // Bearing & range badge near target ship
      const deg = Math.round((bRad * 180) / Math.PI);
      const degLabel = `${deg >= 0 ? '+' : ''}${deg}°`;
      if (arcsApi && typeof arcsApi.drawStatePill === 'function') {
        const clampedTx = Math.max(82, Math.min(cssW - 82, tx));
        const clampedTy = Math.max(28, Math.min(cssH - 42, ty + Math.max(22, (right.shdR || right.r) * pxPerM + 16)));
        arcsApi.drawStatePill(ctx, clampedTx, clampedTy, `${right.name} · ${this.state.sep}m (${degLabel})`, '239, 83, 80', 10, 0.84);
      }

      // Compact bottom-left Option A legend & drag hint
      ctx.save();
      const legText = 'EMERALD = READY · AMBER = RELOADING · DASHED RED = OFFLINE · DRAG ENEMY IN 2D';
      ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      const lw = ctx.measureText(legText).width + 20;
      ctx.fillStyle = 'rgba(7, 12, 24, 0.82)';
      ctx.strokeStyle = 'rgba(110, 165, 220, 0.34)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(12, cssH - 30, lw, 20, 4);
      } else {
        ctx.rect(12, cssH - 30, lw, 20);
      }
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#a8c6e8';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(legText, 22, cssH - 20);
      ctx.restore();
    }

    _drawCanvas(left, right, leftEntries, rightEntries) {
      if (!this.canvas) return;
      const ctx = this.canvas.getContext('2d');
      if (!ctx) return;

      const dpr = global.devicePixelRatio || 1;
      const cssW = Math.max(640, this.canvas.clientWidth || 880);
      const cssH = 436;
      this.canvas.width = Math.round(cssW * dpr);
      this.canvas.height = Math.round(cssH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);

      if (this.state.viewMode === 'arcs') {
        this._draw2DArcsCanvas(ctx, cssW, cssH, left, right);
        return;
      }

      const worldSpan = this._computeWorldSpan(left, right);
      const leftPad = Math.max(76, Math.min(140, left.shdR > 400 ? 130 : 92));
      const rightPad = 56;
      const pxPerM = (cssW - leftPad - rightPad) / worldSpan;
      const cy = 216;
      const leftX = leftPad;
      const rightX = leftX + this.state.sep * pxPerM;
      const screenPx = this._getScreenWidthPx();
      const screenHalfM = this._halfScreenMeters(left);
      const screenEdgeX = leftX + screenHalfM * pxPerM;

      this.lastGeom = { leftX, pxPerM, rightX, cy };

      // Off-screen zone beyond Left (player) ship's monitor edge
      if (screenEdgeX < cssW) {
        ctx.save();
        ctx.fillStyle = 'rgba(244, 185, 66, 0.075)';
        ctx.fillRect(screenEdgeX, 26, cssW - screenEdgeX, cssH - 44);
        ctx.restore();
      }

      // Meter grid & top ruler
      const stepM = worldSpan > 3200 ? 600 : worldSpan > 2000 ? 400 : 200;
      ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      for (let m = 0; m <= worldSpan; m += stepM) {
        const x = leftX + m * pxPerM;
        if (x > cssW - 14) break;
        ctx.strokeStyle = 'rgba(142, 182, 224, 0.14)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, 26);
        ctx.lineTo(x, cssH - 16);
        ctx.stroke();
        ctx.fillStyle = '#697e9b';
        ctx.fillText(`${m}m`, x, 17);
      }

      // Bold SCREEN EDGE dashed marker
      if (screenEdgeX <= cssW - 4) {
        ctx.save();
        ctx.strokeStyle = '#f4b942';
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.moveTo(screenEdgeX, 26);
        ctx.lineTo(screenEdgeX, cssH - 16);
        ctx.stroke();
        ctx.setLineDash([]);

        const labelRightSide = screenEdgeX < cssW - 195;
        ctx.textAlign = labelRightSide ? 'left' : 'right';
        const lx = labelRightSide ? screenEdgeX + 7 : screenEdgeX - 7;
        ctx.font = 'bold 11px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillStyle = '#f4b942';
        ctx.fillText(`SCREEN EDGE (${screenHalfM}m)`, lx, 40);
        ctx.font = '11px -apple-system, BlinkMacSystemFont, sans-serif';
        ctx.fillStyle = '#d4a64a';
        ctx.fillText(`${left.name} zoom ${left.zoom}× @ ${screenPx}px`, lx, 55);
        ctx.restore();
      }

      // Centerline
      ctx.save();
      ctx.strokeStyle = 'rgba(142, 182, 224, 0.22)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(16, cy);
      ctx.lineTo(cssW - 16, cy);
      ctx.stroke();
      ctx.restore();

      // Draw BOTH real OVA ship sprites FIRST so weapon bars & pill labels stay crisp on top
      this._drawShipOnCanvas(ctx, right, 'enemy', rightX, cy, pxPerM, true, '#ef5350');
      this._drawShipOnCanvas(ctx, left, 'player', leftX, cy, pxPerM, false, '#5dd39e');

      function drawPillLabel(text, x, y, align, color, highlight) {
        ctx.save();
        ctx.font = 'bold 11px -apple-system, BlinkMacSystemFont, sans-serif';
        const tw = ctx.measureText(text).width;
        const padX = 5;
        const boxX = align === 'right' ? x - tw - padX : align === 'center' ? x - tw * 0.5 - padX : x - padX;
        ctx.fillStyle = highlight ? 'rgba(30, 41, 59, 0.94)' : 'rgba(5, 10, 22, 0.86)';
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') {
          ctx.roundRect(boxX, y - 11, tw + padX * 2, 15, 3);
        } else {
          ctx.rect(boxX, y - 11, tw + padX * 2, 15);
        }
        ctx.fill();
        if (highlight) {
          ctx.strokeStyle = '#f4b942';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        ctx.fillStyle = color;
        ctx.textAlign = align;
        ctx.fillText(text, x, y);
        ctx.restore();
      }

      // --- TOP HALF: LEFT SHIP WEAPONS (firing Left -> Right) ---
      const topList = leftEntries.slice(0, 6);
      const topStartY = 74;
      const topStep = topList.length > 4 ? 22 : 26;
      for (let i = 0; i < topList.length; i++) {
        const info = this._getWeaponReach(left, right, topList[i]);
        const y = topStartY + i * topStep;
        const startX = leftX + left.r * pxPerM;
        const endX = Math.min(cssW - 10, leftX + info.maxCenterToCenter * pxPerM);
        const inRange = this.state.sep <= info.maxCenterToCenter;
        const isSel = topList[i].id === this.state.selectedWeaponId;

        ctx.save();
        ctx.strokeStyle = info.color;
        ctx.lineWidth = isSel || info.isTether ? 3 : 2;
        ctx.globalAlpha = inRange ? 0.96 : 0.45;
        ctx.beginPath();
        ctx.moveTo(startX, y);
        ctx.lineTo(endX, y);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(endX, y - 4);
        ctx.lineTo(endX, y + 4);
        ctx.stroke();

        if (info.isTether || isSel) {
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1.4;
          ctx.globalAlpha = 0.72;
          ctx.beginPath();
          ctx.moveTo(endX, y);
          ctx.lineTo(endX, cy);
          ctx.stroke();
        }
        ctx.restore();

        drawPillLabel(
          `→ ${info.w.name} (${info.travelRng}m) ${inRange ? '✓' : '·'}`,
          Math.min(startX + 4, Math.max(12, cssW - 220)),
          y - 4,
          'left',
          info.color,
          isSel
        );
      }

      // --- BOTTOM HALF: RIGHT SHIP WEAPONS (firing Right -> Left) ---
      const botList = rightEntries.slice(0, 6);
      const botStartY = 282;
      const botStep = botList.length > 4 ? 22 : 26;
      for (let i = 0; i < botList.length; i++) {
        const info = this._getWeaponReach(right, left, botList[i]);
        const y = botStartY + i * botStep;
        const startX = Math.min(cssW - 10, rightX - right.r * pxPerM);
        const endX = Math.max(10, rightX - info.maxCenterToCenter * pxPerM);
        const inRange = this.state.sep <= info.maxCenterToCenter;
        const isSel = botList[i].id === this.state.selectedWeaponId;

        ctx.save();
        ctx.strokeStyle = info.color;
        ctx.lineWidth = isSel || info.isTether ? 3 : 2;
        ctx.globalAlpha = inRange ? 0.96 : 0.45;
        ctx.beginPath();
        ctx.moveTo(startX, y);
        ctx.lineTo(endX, y);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(endX, y - 4);
        ctx.lineTo(endX, y + 4);
        ctx.stroke();

        if (info.isTether || isSel) {
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1.4;
          ctx.globalAlpha = 0.72;
          ctx.beginPath();
          ctx.moveTo(endX, cy);
          ctx.lineTo(endX, y);
          ctx.stroke();
        }
        ctx.restore();

        drawPillLabel(
          `${inRange ? '✓' : '·'} (${info.travelRng}m) ${info.w.name} ←`,
          Math.max(220, Math.min(startX - 4, cssW - 12)),
          y - 4,
          'right',
          info.color,
          isSel
        );
      }

      // Compact ship captions just below sprites
      drawPillLabel(
        `${left.name} (r=${left.r}m)`,
        Math.max(66, leftX),
        cy + Math.max(26, Math.min(46, (left.shdR || left.r) * pxPerM + 16)),
        'center',
        '#5dd39e',
        false
      );
      drawPillLabel(
        `${right.name} (r=${right.r}m)`,
        Math.min(cssW - 68, rightX),
        cy + Math.max(26, Math.min(46, (right.shdR || right.r) * pxPerM + 16)),
        'center',
        '#ef5350',
        false
      );
    }

    _renderShipPanel(headEl, listEl, shooter, target, entries, isRight) {
      if (!headEl || !listEl) return;
      const team = isRight ? 'enemy' : 'player';
      const dirLabel = isRight ? '← FIRING LEFT' : 'FIRING RIGHT →';
      const sideCls = isRight ? 'is-right' : 'is-left';

      headEl.innerHTML =
        `<div class="rf-ship-thumb"><canvas width="52" height="52"></canvas></div>` +
        `<div class="rf-ship-info">` +
          `<div class="rf-ship-name-row">` +
            `<span class="rf-ship-name">${shooter.name}</span>` +
            `<span class="rf-dir-tag ${sideCls}">${dirLabel}</span>` +
          `</div>` +
          `<div class="rf-ship-stats">Hull r=${shooter.r}m · Shd=${shooter.shdR ? shooter.shdR + 'm' : 'None'} · AR=${shooter.ar} · Zoom=${shooter.zoom}×</div>` +
        `</div>`;

      // Paint real OVA ship sprite into thumbnail canvas (supports both PNGs & standalone inline data URIs)
      const thumbCanvas = headEl.querySelector('canvas');
      if (thumbCanvas) {
        const tctx = thumbCanvas.getContext('2d');
        const spr = HB.Sprites && typeof HB.Sprites.getPreviewSprite === 'function'
          ? HB.Sprites.getPreviewSprite(shooter.id, team, 104)
          : null;
        if (tctx && spr && spr.img) {
          tctx.clearRect(0, 0, 52, 52);
          tctx.save();
          tctx.translate(26, 26);
          if (isRight) tctx.rotate(Math.PI);
          tctx.drawImage(spr.img, -22, -22, 44, 44);
          tctx.restore();
        }
      }

      const leftMeta = getShipMeta(this.state.leftId);
      const screenHalf = this._halfScreenMeters(leftMeta);
      const maxBarM = Math.max(1650, screenHalf * 1.4, this.state.sep + 400);

      listEl.innerHTML = '';
      for (let i = 0; i < entries.length; i++) {
        const info = this._getWeaponReach(shooter, target, entries[i]);
        const inRange = this.state.sep <= info.maxCenterToCenter;
        const pctBar = Math.min(100, Math.max(4, Math.round((info.maxCenterToCenter / maxBarM) * 100)));
        const pctScr = Math.round((info.maxCenterToCenter / Math.max(1, screenHalf)) * 100);
        const isSel = entries[i].id === this.state.selectedWeaponId;

        const flightGap = Math.max(0, this.state.sep - shooter.r - (target.shdR || target.r));
        const flightStr = info.isTether
          ? (info.edgeIon ? 'Tether (edge-based)' : 'Tether (center-only)')
          : info.isBeam
            ? 'Hitscan Beam'
            : info.speed > 0
              ? `${info.speed} u/s (${(flightGap / info.speed).toFixed(2)}s)`
              : '';

        const dmgTotal = Math.round((info.w.damage || 0) * (info.w.burstCount || 1) * (info.w.pelletCount || 1));
        const shdM = typeof info.w.shieldDamageMult === 'number' ? info.w.shieldDamageMult : 1.0;
        const hullM = typeof info.w.hullDamageMult === 'number' ? info.w.hullDamageMult : 1.0;
        const splashStr = info.splashR > 0 ? ` · ${info.splashR}m AOE` : '';

        const row = document.createElement('div');
        row.className = 'rf-weapon-row' + (isSel ? ' is-selected' : '');
        row.innerHTML =
          `<div class="rf-weapon-top">` +
            `<div class="rf-weapon-name-wrap">` +
              `<span class="rf-swatch" style="background:${info.color}"></span>` +
              `<span class="rf-weapon-name">${info.w.name}</span>` +
              `<span class="rf-weapon-slot">${getSizeShort(entries[i].mountSize)} · ${entries[i].slotLabel}</span>` +
            `</div>` +
            `<div class="rf-weapon-metrics">` +
              `<span class="rf-metric-rng">${info.travelRng}m</span>` +
              `<span class="rf-metric-scr">${pctScr}% scr</span>` +
              `<span class="rf-badge-hit ${inRange ? 'in' : 'out'}">${inRange ? 'IN' : 'OUT'}</span>` +
            `</div>` +
          `</div>` +
          `<div class="rf-bar-track">` +
            `<div class="rf-bar-fill ${sideCls}" style="width:${pctBar}%;background:${info.color};opacity:${inRange ? 0.92 : 0.36};"></div>` +
          `</div>` +
          `<div class="rf-weapon-sub">` +
            `<span>${flightStr}${splashStr}${info.edited ? ' <span class="rf-edited-tag">[SANDBOX]</span>' : ''}</span>` +
            `<span>${dmgTotal} dmg · ${shdM}× shd · ${hullM}× hull</span>` +
          `</div>`;

        row.addEventListener('click', () => {
          this.state.selectedWeaponId = entries[i].id;
          if (this.elSelOverrideWep) this.elSelOverrideWep.value = entries[i].id;
          this._syncWeaponOverrideSliders();
          this.render();
        });

        listEl.appendChild(row);
      }
    }

    render() {
      if (!this.root) return;
      const left = getShipMeta(this.state.leftId);
      const right = getShipMeta(this.state.rightId);
      if (!left || !right) return;

      const leftEntries = getShipWeaponEntries(left);
      const rightEntries = getShipWeaponEntries(right);

      this._renderPresets();

      const screenHalf = this._halfScreenMeters(left);
      const edgeGap = Math.max(0, this.state.sep - left.r - (right.shdR || right.r));
      const offScreen = this.state.sep - (right.shdR || right.r) > screenHalf;

      if (this.elHeadline) {
        this.elHeadline.textContent = `${left.name} (Left) vs. ${right.name} (Right)`;
      }
      if (this.elGap) {
        this.elGap.textContent = `Sep: ${this.state.sep}m · Gap: ${edgeGap}m · Screen Edge: ${screenHalf}m (${offScreen ? 'OFF SCREEN' : 'ON SCREEN'})`;
      }
      if (this.elLblSep) {
        this.elLblSep.textContent = `${this.state.sep}m`;
      }

      const selW = HB.Data && HB.Data.WEAPONS ? HB.Data.WEAPONS[this.state.selectedWeaponId] : null;
      const selOv = this.state.overrides[this.state.selectedWeaponId] || {};
      if (selW && this.elLblWepRng) {
        const curRng = typeof selOv.range === 'number' ? selOv.range : (selW.range || 0);
        this.elLblWepRng.textContent = `${curRng}m`;
      }
      if (selW && this.elLblWepSpd) {
        const isInst = selW.fireMode === 'tether' || selW.fireMode === 'spinal_siege' || (selW.projectileSpeed || 0) >= 9000;
        const curSpd = typeof selOv.speed === 'number' ? selOv.speed : (selW.projectileSpeed || 0);
        this.elLblWepSpd.textContent = isInst ? 'Instant' : `${curSpd} u/s`;
      }

      const isSandbox = this._isSandboxModified();
      if (this.elLiveBadge) {
        this.elLiveBadge.textContent = isSandbox ? 'SANDBOX PREVIEW' : 'LIVE DATA';
        this.elLiveBadge.classList.toggle('is-sandbox', isSandbox);
      }

      this._drawCanvas(left, right, leftEntries, rightEntries);
      this._renderShipPanel(this.elLeftHead, this.elLeftList, left, right, leftEntries, false);
      this._renderShipPanel(this.elRightHead, this.elRightList, right, left, rightEntries, true);
    }
  }

  HB.RangeFinder = RangeFinder;
  HB.RangeFinderHelpers = {
    PLAYABLE_HULL_IDS,
    MATCHUP_PRESETS,
    getShipMeta,
    getShipWeaponEntries
  };
})(window);
