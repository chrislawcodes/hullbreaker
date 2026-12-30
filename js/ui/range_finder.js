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
    if (HB.Data && typeof HB.Data.getDefaultShipZoom === 'function') {
      return HB.Data.getDefaultShipZoom(shipId);
    }
    const map = HB.Data && HB.Data.DEFAULT_SHIP_ZOOM;
    if (map && typeof map[shipId] === 'number') return map[shipId];
    return shipId === 'cruiser_mk1'
      ? 0.07
      : shipId === 'destroyer_mk1'
        ? 0.16
        : shipId === 'frigate_mk1'
          ? 0.17
          : shipId === 'corvette_mk1'
            ? 0.35
            : shipId === 'bomber_mk1'
              ? 0.71
              : 1.00;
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
    if (w.id === 'flak_cannon') return '#f59e0b';
    if (w.id === 'railgun') return '#38bdf8';
    if (w.id === 'heavy_railgun') return '#60a5fa';
    if (w.id === 'ion_cannon') return '#c084fc';
    if (w.id === 'pincer_cruise') return '#fb923c';
    if (w.id === 'plasma_battery') return '#22e58a';
    if (w.id === 'spinal_siege') return '#c084fc';
    if (w.id === 'interceptor_missiles') return '#fb7185';
    return w.color || '#38bdf8';
  }

  function hexToRgbStr(hex) {
    if (!hex || typeof hex !== 'string') return '56, 189, 248';
    const clean = hex.replace('#', '');
    if (clean.length === 3) {
      const r = parseInt(clean[0] + clean[0], 16);
      const g = parseInt(clean[1] + clean[1], 16);
      const b = parseInt(clean[2] + clean[2], 16);
      return `${r}, ${g}, ${b}`;
    }
    if (clean.length === 6) {
      const r = parseInt(clean.slice(0, 2), 16);
      const g = parseInt(clean.slice(2, 4), 16);
      const b = parseInt(clean.slice(4, 6), 16);
      if (isFinite(r) && isFinite(g) && isFinite(b)) return `${r}, ${g}, ${b}`;
    }
    return '56, 189, 248';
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
      this.arcCardHits = [];
      this.hoveredArcWeaponId = null;
      this.dragging = false;
      this.boundKeyDown = null;
      this.boundResize = null;

      this.state = {
        leftId: 'frigate_mk1',
        rightId: 'frigate_mk1',
        screenMode: 'live', // 'live' | '1280' | '1440' | '1920'
        viewMode: 'ruler', // 'ruler' | 'arcs'
        arcStatePreset: 'ready', // 'ready' | 'mixed' | 'far_offline'
        targetBearingRad: 0,
        isolatedWeaponId: null,
        sep: 1950,
        ionEdgeOverride: null, // null = follow live weapon flag; boolean = sandbox override
        selectedWeaponId: 'ion_cannon',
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
      this.elSelLeft = document.getElementById('rf-sel-left');
      this.elSelRight = document.getElementById('rf-sel-right');
      this.elSelScreen = document.getElementById('rf-sel-screen');
      this.elHeadline = document.getElementById('rf-matchup-title');
      this.elGap = document.getElementById('rf-gap-readout');
      this.elBtnViewRuler = document.getElementById('rf-btn-view-ruler');
      this.elBtnViewArcs = document.getElementById('rf-btn-view-arcs');
      this.elBtnViewVfx = document.getElementById('rf-btn-view-vfx');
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
      this.vfxLab = HB.VfxLab ? new HB.VfxLab(this) : null;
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
      const next = mode === 'arcs' ? 'arcs' : mode === 'vfx' ? 'vfx' : 'ruler';
      if (this.state.viewMode === next) {
        if (next === 'vfx' && this.vfxLab && !this.vfxLab.active) {
          this.vfxLab.activate();
        }
        return;
      }
      this.state.viewMode = next;
      this._syncInputs();
      if (this.vfxLab) {
        if (next === 'vfx') this.vfxLab.activate();
        else this.vfxLab.deactivate();
      }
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
      if (this.elBtnViewVfx) {
        this.elBtnViewVfx.addEventListener('click', () => this.setViewMode('vfx'));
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
          this.state.sep = this._defaultSepForPair(this.state.leftId, this.state.rightId);
          this._syncInputs();
          this.render();
        });
      }
      if (this.elSelRight) {
        this.elSelRight.addEventListener('change', (ev) => {
          this.state.rightId = ev.target.value;
          this.state.sep = this._defaultSepForPair(this.state.leftId, this.state.rightId);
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
          this._syncSepBounds();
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
          this._syncSepBounds();
          this.render();
        });
      }

      if (this.canvas) {
        const hitTestArcWeapon = (clientX, clientY) => {
          if (this.state.viewMode !== 'arcs' || !this.arcCardHits || this.arcCardHits.length === 0) return null;
          const rect = this.canvas.getBoundingClientRect();
          const x = clientX - rect.left;
          const y = clientY - rect.top;
          for (let i = 0; i < this.arcCardHits.length; i++) {
            const h = this.arcCardHits[i];
            if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) {
              return h;
            }
          }
          return null;
        };

        const updateDrag = (clientX, clientY) => {
          if (!this.lastGeom) return;
          const rect = this.canvas.getBoundingClientRect();
          const x = clientX - rect.left;
          const y = clientY - rect.top;
          const minSep = Number(this.elSep ? this.elSep.min : 120);
          const maxSep = Number(this.elSep ? this.elSep.max : 7600);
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
          const hit = hitTestArcWeapon(ev.clientX, ev.clientY);
          if (hit) {
            this.state.isolatedWeaponId = this.state.isolatedWeaponId === hit.weaponId ? null : hit.weaponId;
            if (hit.weaponId && this.elSelOverrideWep) {
              const hasOpt = Array.from(this.elSelOverrideWep.options).some((o) => o.value === hit.weaponId);
              if (hasOpt) {
                this.state.selectedWeaponId = hit.weaponId;
                this.elSelOverrideWep.value = hit.weaponId;
                this._syncWeaponOverrideSliders();
              }
            }
            this.render();
            return;
          }
          this.dragging = true;
          if (typeof this.canvas.setPointerCapture === 'function') {
            this.canvas.setPointerCapture(ev.pointerId);
          }
          updateDrag(ev.clientX, ev.clientY);
        });
        this.canvas.addEventListener('pointermove', (ev) => {
          if (this.dragging) {
            updateDrag(ev.clientX, ev.clientY);
            return;
          }
          if (this.state.viewMode === 'arcs') {
            const hit = hitTestArcWeapon(ev.clientX, ev.clientY);
            const nextId = hit ? hit.weaponId : null;
            this.canvas.style.cursor = hit ? 'pointer' : 'move';
            if (nextId !== this.hoveredArcWeaponId) {
              this.hoveredArcWeaponId = nextId;
              this.render();
            }
          } else {
            this.canvas.style.cursor = '';
          }
        });
        this.canvas.addEventListener('pointerleave', () => {
          if (this.hoveredArcWeaponId !== null) {
            this.hoveredArcWeaponId = null;
            if (this.state.viewMode === 'arcs') this.render();
          }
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

    _defaultSepForPair(leftId, rightId) {
      const l = getShipMeta(leftId);
      const r = getShipMeta(rightId);
      if (!l || !r) return 1200;
      const minSep = Math.max(160, Math.round(l.r + r.r + 90));
      const largerHalf = Math.max(this._halfScreenMeters(l), this._halfScreenMeters(r));
      const target = Math.round((largerHalf * 0.78) / 50) * 50;
      return Math.max(minSep, Math.min(4600, target));
    }

    open(opts) {
      if (!this.root) return;
      if (opts && opts.leftId) {
        this.state.leftId = opts.leftId;
      }
      if (opts && opts.rightId) {
        this.state.rightId = opts.rightId;
      }
      if (opts && typeof opts.sep === 'number') {
        this.state.sep = opts.sep;
      } else if (opts && (opts.leftId || opts.rightId)) {
        this.state.sep = this._defaultSepForPair(this.state.leftId, this.state.rightId);
      }
      this.state.isolatedWeaponId = null;
      this.root.classList.remove('hidden');
      this._syncInputs();
      if (this.state.viewMode === 'vfx' && this.vfxLab) {
        this.vfxLab.activate();
      }
      this.render();
    }

    close() {
      if (!this.root) return;
      if (this.vfxLab) this.vfxLab.deactivate();
      this.root.classList.add('hidden');
    }

    resetToLive() {
      this.state.ionEdgeOverride = null;
      this.state.overrides = {};
      this.state.targetBearingRad = 0;
      this.state.isolatedWeaponId = null;
      this._syncInputs();
      if (this.state.viewMode === 'vfx' && this.vfxLab) {
        this.vfxLab.rebuildScene();
      }
      this.render();
    }

    checkAutoOpenFromUrl() {
      try {
        const params = new URLSearchParams(global.location ? global.location.search : '');
        const hash = global.location ? (global.location.hash || '').toLowerCase() : '';
        if (params.get('vfxlab') === '1' || hash === '#vfxlab') {
          this.open();
          this.setViewMode('vfx');
          return true;
        }
        if (params.get('rangefinder') === '1' || params.get('range_finder') === '1' || hash === '#range-finder' || hash === '#rangefinder') {
          this.open();
          return true;
        }
      } catch (_) {
        // Ignore URL parsing issues in restricted contexts
      }
      return false;
    }

    _getScreenDimsPx() {
      if (this.state.screenMode === 'live') {
        const w = typeof global.innerWidth === 'number' && global.innerWidth > 320 ? global.innerWidth : 1440;
        const h = typeof global.innerHeight === 'number' && global.innerHeight > 240 ? global.innerHeight : Math.round(w * 0.625);
        return { w: Math.round(w), h: Math.round(h) };
      }
      const w = Number(this.state.screenMode) || 1440;
      const h = w === 1280 ? 720 : w === 1920 ? 1080 : 900;
      return { w, h };
    }

    _getScreenWidthPx() {
      return this._getScreenDimsPx().w;
    }

    _getShipFitMetrics(shipMeta, entries) {
      const dims = this._getScreenDimsPx();
      const list = entries || getShipWeaponEntries(shipMeta);
      const originR = shipMeta ? (shipMeta.shdR > 0 ? shipMeta.shdR : shipMeta.r) : 22;
      let maxOuter = 0;
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        const ov = this.state.overrides[e.id];
        const rng = ov && typeof ov.range === 'number' ? ov.range : (e.w && e.w.range) || 0;
        if (rng > 0 && rng < 90000) {
          const outer = originR + rng;
          if (outer > maxOuter) maxOuter = outer;
        }
      }
      const halfVertPx = Math.min(dims.w, dims.h) * 0.5;
      const zoom =
        HB.Data && typeof HB.Data.computeWeaponFitZoom === 'function'
          ? HB.Data.computeWeaponFitZoom(shipMeta ? shipMeta.def || shipMeta : null, maxOuter || null, dims.w, {
              viewHeightPx: dims.h
            })
          : halfVertPx / Math.max(originR + 260, (maxOuter || originR + 680) * 1.04);
      const halfScreenM = Math.round((dims.w * 0.5) / zoom);
      const vertHalfM = Math.round(halfVertPx / zoom);
      return { zoom, halfScreenM, vertHalfM, maxOuter, screenW: dims.w, screenH: dims.h };
    }

    _halfScreenMeters(shipMeta, entries) {
      return this._getShipFitMetrics(shipMeta, entries).halfScreenM;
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
      const shooterEdge = shooter.shdR > 0 ? shooter.shdR : shooter.r;
      const tgtSurface = target.shdR > 0 ? target.shdR : target.r;
      const edgeIon = this._isIonEdgeActive(w);

      // All weapon ranges are measured outward from where the shooter's shield ends (or hull edge if shieldless)
      const outerReach = shooterEdge + travelRng;
      const maxCenterToCenter = outerReach + tgtSurface;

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
        shooterEdge,
        outerReach,
        maxCenterToCenter,
        splashR,
        edited
      };
    }

    _getMaxWeaponReach(left, right, leftEntries, rightEntries) {
      let maxLeft = 0;
      let maxRight = 0;
      for (let i = 0; i < leftEntries.length; i++) {
        const reach = this._getWeaponReach(left, right, leftEntries[i]).maxCenterToCenter;
        if (reach > maxLeft) maxLeft = reach;
      }
      for (let i = 0; i < rightEntries.length; i++) {
        const reach = this._getWeaponReach(right, left, rightEntries[i]).maxCenterToCenter;
        if (reach > maxRight) maxRight = reach;
      }
      return { maxLeft, maxRight, maxBoth: Math.max(maxLeft, maxRight) };
    }

    _syncSepBounds(left, right, leftEntries, rightEntries) {
      const l = left || getShipMeta(this.state.leftId);
      const r = right || getShipMeta(this.state.rightId);
      if (!l || !r) return;
      const lEnt = leftEntries || getShipWeaponEntries(l);
      const rEnt = rightEntries || getShipWeaponEntries(r);
      const reaches = this._getMaxWeaponReach(l, r, lEnt, rEnt);

      const minSep = Math.max(120, Math.round(l.r + r.r + 50));
      const rawMax = Math.max(
        1800,
        this._halfScreenMeters(l) + r.shdR + 650,
        reaches.maxBoth + 400
      );
      const maxSep = Math.min(12000, Math.ceil(rawMax / 50) * 50);
      this.state.sep = Math.max(minSep, Math.min(maxSep, this.state.sep));

      if (this.elSep) {
        this.elSep.min = String(minSep);
        this.elSep.max = String(maxSep);
        this.elSep.value = String(this.state.sep);
      }
    }

    _syncInputs() {
      const left = getShipMeta(this.state.leftId);
      const right = getShipMeta(this.state.rightId);
      if (!left || !right) return;

      const isArcs = this.state.viewMode === 'arcs';
      const isVfx = this.state.viewMode === 'vfx';
      const isRuler = !isArcs && !isVfx;
      if (this.elBtnViewRuler) {
        this.elBtnViewRuler.classList.toggle('active', isRuler);
        this.elBtnViewRuler.setAttribute('aria-selected', isRuler ? 'true' : 'false');
      }
      if (this.elBtnViewArcs) {
        this.elBtnViewArcs.classList.toggle('active', isArcs);
        this.elBtnViewArcs.setAttribute('aria-selected', isArcs ? 'true' : 'false');
      }
      if (this.elBtnViewVfx) {
        this.elBtnViewVfx.classList.toggle('active', isVfx);
        this.elBtnViewVfx.setAttribute('aria-selected', isVfx ? 'true' : 'false');
      }
      if (this.elArcStateWrap) {
        this.elArcStateWrap.classList.toggle('hidden', !isArcs);
      }
      if (this.elSelArcState) {
        this.elSelArcState.value = this.state.arcStatePreset;
      }
      if (this.canvas) {
        this.canvas.classList.toggle('is-arcs-mode', isArcs);
        this.canvas.classList.toggle('hidden', isVfx);
      }

      const leftList = getShipWeaponEntries(left);
      const rightList = getShipWeaponEntries(right);
      this._syncSepBounds(left, right, leftList, rightList);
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

      const ionDef = HB.Data && HB.Data.WEAPONS ? HB.Data.WEAPONS.ion_cannon : null;
      if (this.elChkIonEdge) {
        this.elChkIonEdge.checked = this._isIonEdgeActive(ionDef);
      }

      // Populate override weapon dropdown with weapons currently on Left or Right ship
      const combined = [];
      const seen = new Set();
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
      const maxSliderRng = Math.max(2400, Math.ceil((Math.max(liveRng, curRng) * 1.6) / 100) * 100);
      if (this.elSlWepRng) {
        this.elSlWepRng.min = '200';
        this.elSlWepRng.max = String(maxSliderRng);
        this.elSlWepRng.step = maxSliderRng > 3600 ? '50' : '20';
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

    _computeWorldSpan(left, right, leftEntries, rightEntries) {
      const screenHalf = this._halfScreenMeters(left);
      const reaches = this._getMaxWeaponReach(left, right, leftEntries || [], rightEntries || []);
      const need = Math.max(
        this.state.sep + Math.max(right.shdR, right.r) + 280,
        screenHalf + 260,
        reaches.maxLeft + 220,
        1550
      );
      return Math.min(14500, need);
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
      const summary =
        arcsApi && typeof arcsApi.buildQuadrantSummaryFromShipDef === 'function'
          ? arcsApi.buildQuadrantSummaryFromShipDef(left.def, this.state.overrides, this.state.arcStatePreset)
          : { hasOnlyHardpoints: false, weapons: [], maxRange: 1000 };

      this.arcCardHits = [];
      const weapons = summary.weapons || [];
      const maxWeaponRange = Math.max(600, summary.maxRange || 1000);
      const isStateMode = this.state.arcStatePreset !== 'ready';
      const statePalette = (arcsApi && arcsApi.STATE_COLORS) || {
        ready: { hex: '#22e58a', rgb: '34, 229, 138' },
        reload: { hex: '#f59e0b', rgb: '245, 158, 11' },
        offline: { hex: '#f43f5e', rgb: '244, 63, 94' }
      };

      const roundBox = (x, y, w, h, rad) => {
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') {
          ctx.roundRect(x, y, w, h, rad);
        } else {
          ctx.rect(x, y, w, h);
        }
      };

      const colorForWeapon = (w) => {
        if (isStateMode) {
          const st = statePalette[w.state] || statePalette.ready;
          return { hex: st.hex, rgb: st.rgb };
        }
        const hex = formatWeaponColor(w.def);
        return { hex, rgb: hexToRgbStr(hex) };
      };

      const leftEdge = left.shdR > 0 ? left.shdR : left.r;
      const weaponReachesTarget = (w) => {
        if (w.state === 'offline') return false;
        const tgtSurf = right.shdR > 0 ? right.shdR : right.r;
        const maxCenterDist = leftEdge + w.range + tgtSurf;
        return this.state.sep <= maxCenterDist;
      };

      const focusWeaponId = this.hoveredArcWeaponId || this.state.isolatedWeaponId || null;
      const bRad = this.state.targetBearingRad || 0;
      let bDeg = Math.round((bRad * 180) / Math.PI);
      while (bDeg > 180) bDeg -= 360;
      while (bDeg <= -180) bDeg += 360;

      const DEG = Math.PI / 180;
      const cardW = Math.min(234, Math.max(188, Math.round(cssW * 0.21)));

      // =====================================================================
      // A. FIXED-FORWARD STRIKE CRAFT (Fighter / Bomber) — Single FORE Card
      // =====================================================================
      if (summary.hasOnlyHardpoints) {
        const cx = Math.round(cssW * 0.22);
        const cy = Math.round(cssH * 0.50);
        const availRight = cssW - cx - cardW - 44;
        const halfH = cssH * 0.5 - 32;
        const maxOuterRange = leftEdge + maxWeaponRange;
        const maxFitR = Math.max(maxOuterRange * 1.28, 850);
        const pxPerM = Math.min(availRight / maxFitR, halfH / (maxFitR * 0.52));

        this.lastGeom = {
          leftX: cx,
          pxPerM,
          rightX: cx + Math.cos(bRad) * this.state.sep * pxPerM,
          cy
        };

        // Concentric scale rings (250m / 500m / 750m / 1000m / 1250m)
        const ringStep = maxOuterRange > 1400 ? 500 : 250;
        ctx.save();
        ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
        for (let rM = ringStep; rM <= maxOuterRange * 1.25; rM += ringStep) {
          const rPx = rM * pxPerM;
          if (cx + rPx > cssW - cardW - 18) break;
          ctx.strokeStyle = 'rgba(142, 182, 224, 0.11)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(cx, cy, rPx, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = 'rgba(130, 160, 198, 0.56)';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'bottom';
          ctx.fillText(`${rM}m`, cx + rPx * 0.72 + 4, cy - rPx * 0.69);
        }
        ctx.strokeStyle = 'rgba(142, 182, 224, 0.14)';
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        ctx.moveTo(16, cy);
        ctx.lineTo(cssW - cardW - 24, cy);
        ctx.moveTo(cx, 16);
        ctx.lineTo(cx, cssH - 16);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        const bracketHalf = 14 * DEG;
        const inNoseArc = Math.abs(bDeg) <= 16;
        const innerR = Math.max(16, leftEdge * pxPerM + 10);

        // Subtle forward lane fill
        ctx.save();
        ctx.fillStyle = inNoseArc ? 'rgba(34, 229, 138, 0.055)' : 'rgba(142, 182, 224, 0.03)';
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, maxOuterRange * pxPerM, -bracketHalf, bracketHalf);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // Draw each nose weapon's true-range bracket (from shield/hull edge)
        const sortedAsc = weapons.slice().sort((a, b) => a.range - b.range);
        for (let i = 0; i < sortedAsc.length; i++) {
          const w = sortedAsc[i];
          const col = colorForWeapon(w);
          const isFocused = !focusWeaponId || focusWeaponId === w.id;
          const rPx = (leftEdge + w.range) * pxPerM;

          ctx.save();
          ctx.strokeStyle = `rgba(${col.rgb}, ${isFocused ? 0.36 : 0.12})`;
          ctx.lineWidth = 1.15;
          if (w.state === 'offline') ctx.setLineDash([6, 5]);
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(-bracketHalf) * innerR, cy + Math.sin(-bracketHalf) * innerR);
          ctx.lineTo(cx + Math.cos(-bracketHalf) * rPx, cy + Math.sin(-bracketHalf) * rPx);
          ctx.moveTo(cx + Math.cos(bracketHalf) * innerR, cy + Math.sin(bracketHalf) * innerR);
          ctx.lineTo(cx + Math.cos(bracketHalf) * rPx, cy + Math.sin(bracketHalf) * rPx);
          ctx.stroke();
          ctx.setLineDash([]);

          if (isFocused && w.state !== 'offline') {
            ctx.strokeStyle = `rgba(${col.rgb}, 0.24)`;
            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.arc(cx, cy, rPx, -bracketHalf, bracketHalf);
            ctx.stroke();
          }
          ctx.strokeStyle = `rgba(${col.rgb}, ${isFocused ? 0.94 : 0.22})`;
          ctx.lineWidth = isFocused ? 2.6 : 1.4;
          if (w.state === 'offline') ctx.setLineDash([8, 6]);
          ctx.beginPath();
          ctx.arc(cx, cy, rPx, -bracketHalf, bracketHalf);
          ctx.stroke();
          ctx.restore();

          if (isFocused && arcsApi && typeof arcsApi.drawStatePill === 'function') {
            const sign = i % 2 === 0 ? -1 : 1;
            const py = cy + sign * (Math.sin(bracketHalf) * rPx + 14);
            arcsApi.drawStatePill(ctx, cx + rPx, py, `${Math.round(w.range)}m · ${w.shortName}`, col.rgb, 9.5, 0.86);
          }
        }

        // Target vector + sprites
        const tx = cx + Math.cos(bRad) * this.state.sep * pxPerM;
        const ty = cy + Math.sin(bRad) * this.state.sep * pxPerM;
        ctx.save();
        ctx.strokeStyle = 'rgba(239, 83, 80, 0.5)';
        ctx.lineWidth = 1.25;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.restore();

        this._drawShipOnCanvas(ctx, right, 'enemy', tx, ty, pxPerM, true, '#ef5350');
        this._drawShipOnCanvas(ctx, left, 'player', cx, cy, pxPerM, false, '#5dd39e');

        // Single clean FORE (NOSE) Card on the right
        const cardX = cssW - cardW - 14;
        const cardH = Math.max(96, 48 + weapons.length * 26);
        const cardY = Math.round(cy - cardH * 0.5);
        ctx.save();
        ctx.fillStyle = inNoseArc ? 'rgba(10, 26, 34, 0.92)' : 'rgba(8, 14, 28, 0.90)';
        ctx.strokeStyle = inNoseArc ? 'rgba(34, 229, 138, 0.78)' : 'rgba(110, 165, 220, 0.36)';
        ctx.lineWidth = inNoseArc ? 1.5 : 1.1;
        roundBox(cardX, cardY, cardW, cardH, 6);
        ctx.fill();
        ctx.stroke();

        ctx.font = '700 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillStyle = inNoseArc ? '#34d399' : '#9bb8d9';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText('FORE (FIXED NOSE)', cardX + 11, cardY + 16);
        ctx.textAlign = 'right';
        ctx.fillStyle = inNoseArc ? '#fca5a5' : '#94a3b8';
        ctx.fillText(inNoseArc ? `TARGET ${this.state.sep}m` : 'OFF-AXIS', cardX + cardW - 11, cardY + 16);

        for (let i = 0; i < weapons.length; i++) {
          const w = weapons[i];
          const col = colorForWeapon(w);
          const ry = cardY + 42 + i * 26;
          const isIso = this.state.isolatedWeaponId === w.id;
          const isHov = this.hoveredArcWeaponId === w.id;
          const rowHit = { x: cardX + 6, y: ry - 11, w: cardW - 12, h: 22, weaponId: w.id };
          this.arcCardHits.push(rowHit);

          if (isIso || isHov) {
            ctx.fillStyle = `rgba(${col.rgb}, ${isIso ? 0.18 : 0.10})`;
            roundBox(rowHit.x, rowHit.y, rowHit.w, rowHit.h, 4);
            ctx.fill();
          }

          const hits = inNoseArc && weaponReachesTarget(w);
          ctx.fillStyle = col.hex;
          ctx.fillRect(cardX + 11, ry - 4, 6, 8);
          ctx.font = '700 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
          ctx.fillStyle = '#e5f0ff';
          ctx.textAlign = 'left';
          ctx.fillText(w.shortName, cardX + 22, ry);
          ctx.textAlign = 'right';
          ctx.fillStyle = w.state === 'offline' ? '#f43f5e' : hits ? '#34d399' : '#64748b';
          const badge = w.state === 'offline' ? 'OFF' : hits ? `${Math.round(w.range)}m ✓` : `${Math.round(w.range)}m ·`;
          ctx.fillText(badge, cardX + cardW - 11, ry);
        }
        ctx.restore();

        this._draw2DArcsHintBar(ctx, cssH, focusWeaponId);
        return;
      }

      // =====================================================================
      // B. WARSHIP 4-QUADRANT TACTICAL SHEET (Corvette / Frigate / Destroyer / Cruiser)
      // =====================================================================
      const cx = Math.round(cssW * 0.50);
      const cy = Math.round(cssH * 0.49);
      const maxOuterRange = leftEdge + maxWeaponRange;
      const maxRpx = Math.min(cssH * 0.41, (cssW - cardW * 2 - 72) * 0.48);
      const pxPerM = maxRpx / maxOuterRange;

      this.lastGeom = {
        leftX: cx,
        pxPerM,
        rightX: cx + Math.cos(bRad) * this.state.sep * pxPerM,
        cy
      };

      const activeQuad =
        bDeg >= -45 && bDeg <= 45
          ? 'fore'
          : bDeg < -45 && bDeg >= -135
            ? 'port'
            : bDeg > 45 && bDeg <= 135
              ? 'stbd'
              : 'aft';

      const quadDefs = {
        fore: { label: 'FORE (FRONT 90°)', a0: -45 * DEG, a1: 45 * DEG, mid: 0 },
        port: { label: 'PORT (LEFT 90°)', a0: -135 * DEG, a1: -45 * DEG, mid: -90 * DEG },
        stbd: { label: 'STBD (RIGHT 90°)', a0: 45 * DEG, a1: 135 * DEG, mid: 90 * DEG },
        aft: { label: 'AFT (REAR 90°)', a0: 135 * DEG, a1: 225 * DEG, mid: 180 * DEG }
      };
      const quadKeys = ['fore', 'port', 'stbd', 'aft'];

      // 1. Subtle highlight on active target quadrant
      const aq = quadDefs[activeQuad];
      ctx.save();
      ctx.fillStyle = 'rgba(34, 229, 138, 0.065)';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, maxRpx, aq.a0, aq.a1);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 2. Concentric meter rings + dashed VERT SCREEN EDGE ring + crisp +-45 / +-135 SFB Quadrant Diagonals
      const leftFit2d = this._getShipFitMetrics(left);
      const vertHalfM = leftFit2d.vertHalfM;
      const ringStep = maxOuterRange > 2600 ? 1000 : maxOuterRange > 1200 ? 500 : 250;
      ctx.save();
      ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
      for (let rM = ringStep; rM <= maxOuterRange * 1.15; rM += ringStep) {
        const rPx = rM * pxPerM;
        ctx.strokeStyle = 'rgba(142, 182, 224, 0.11)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx, cy, rPx, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(130, 160, 198, 0.54)';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'bottom';
        ctx.fillText(`${rM}m`, cx - rPx * 0.94 - 3, cy - rPx * 0.34);
      }

      const screenRingPx = vertHalfM * pxPerM;
      if (screenRingPx > 28 && screenRingPx <= maxRpx * 1.12) {
        ctx.strokeStyle = 'rgba(244, 185, 66, 0.45)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.arc(cx, cy, screenRingPx, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(244, 185, 66, 0.82)';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(`VERT SCREEN (${vertHalfM}m)`, cx + screenRingPx * 0.707 + 4, cy + screenRingPx * 0.707 + 2);
      }

      ctx.strokeStyle = 'rgba(120, 175, 235, 0.25)';
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 5]);
      const diagDegs = [-135, -45, 45, 135];
      for (let i = 0; i < diagDegs.length; i++) {
        const a = diagDegs[i] * DEG;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * (maxRpx + 12), cy + Math.sin(a) * (maxRpx + 12));
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.restore();

      // 3. Draw clean per-quadrant weapon range arcs (measured outward from shield edge!)
      const rimBadges = [];
      for (let qIdx = 0; qIdx < quadKeys.length; qIdx++) {
        const qKey = quadKeys[qIdx];
        const qDef = quadDefs[qKey];
        const isActQuad = qKey === activeQuad;

        for (let wIdx = 0; wIdx < weapons.length; wIdx++) {
          const w = weapons[wIdx];
          const cnt = w.quads[qKey] || 0;
          if (!cnt) continue;
          const col = colorForWeapon(w);
          const rPx = (leftEdge + w.range) * pxPerM;

          const isHighlightedWeapon = focusWeaponId ? focusWeaponId === w.id : isActQuad;
          const isDimmedByFocus = Boolean(focusWeaponId && focusWeaponId !== w.id);
          const alpha = isHighlightedWeapon ? 0.95 : isDimmedByFocus ? 0.14 : 0.32;
          const lw = isHighlightedWeapon ? (cnt >= 2 ? 3.0 : 2.1) : 1.35;

          ctx.save();
          if (isHighlightedWeapon && w.state !== 'offline') {
            ctx.strokeStyle = `rgba(${col.rgb}, ${cnt >= 2 ? 0.26 : 0.16})`;
            ctx.lineWidth = lw + 4.2;
            ctx.beginPath();
            ctx.arc(cx, cy, rPx, qDef.a0 + 0.018, qDef.a1 - 0.018);
            ctx.stroke();
          }
          ctx.strokeStyle = `rgba(${col.rgb}, ${alpha})`;
          ctx.lineWidth = lw;
          if (w.state === 'offline') {
            ctx.setLineDash([7, 5]);
          } else if (w.state === 'reload') {
            ctx.setLineDash([5, 4]);
          }
          ctx.beginPath();
          ctx.arc(cx, cy, rPx, qDef.a0 + 0.014, qDef.a1 - 0.014);
          ctx.stroke();
          ctx.restore();

          // When a single weapon is hovered/isolated, display weapon name + count + range on every covered quadrant!
          if (focusWeaponId && focusWeaponId === w.id) {
            const bx = cx + Math.cos(qDef.mid) * Math.max(24, rPx - 14);
            const by = cy + Math.sin(qDef.mid) * Math.max(24, rPx - 14);
            rimBadges.push({
              x: bx,
              y: by,
              text: `${w.shortName} · ${cnt}× · ${Math.round(w.range)}m`,
              rgb: col.rgb,
              fontSize: 9.5,
              bgAlpha: 0.88
            });
          }
        }
      }

      // 4. Target bearing line + true-scale OVA sprites
      const tx = cx + Math.cos(bRad) * this.state.sep * pxPerM;
      const ty = cy + Math.sin(bRad) * this.state.sep * pxPerM;
      ctx.save();
      ctx.strokeStyle = 'rgba(239, 83, 80, 0.55)';
      ctx.lineWidth = 1.3;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      this._drawShipOnCanvas(ctx, right, 'enemy', tx, ty, pxPerM, true, '#ef5350');
      this._drawShipOnCanvas(ctx, left, 'player', cx, cy, pxPerM, false, '#5dd39e');

      // In default (non-isolated) view, place a clean weapon-name pill directly on each weapon's firing arc
      if (!focusWeaponId && weapons.length > 0) {
        const placedRimRects = [];
        const badgeFont = 9.0;
        ctx.save();
        ctx.font = `700 ${badgeFont}px ui-monospace, SFMono-Regular, Menlo, monospace`;
        const bScale = Math.max(0.75, badgeFont / 11);
        const bPadX = Math.max(5.5 * bScale, badgeFont * 0.62);
        const bH = badgeFont + 7 * bScale;
        const safeMinX = cardW + 22;
        const safeMaxX = cssW - cardW - 22;
        const safeMinY = 16;
        const safeMaxY = cssH - 36;
        const angOffsets = [0, -14, 14, -26, 26, -34, 34];

        for (let wIdx = 0; wIdx < weapons.length; wIdx++) {
          const w = weapons[wIdx];
          const prefQuads = [activeQuad, 'fore', 'port', 'stbd', 'aft'];
          let targetQ = null;
          for (let qi = 0; qi < prefQuads.length; qi++) {
            const qk = prefQuads[qi];
            if ((w.quads[qk] || 0) > 0) {
              targetQ = qk;
              break;
            }
          }
          if (!targetQ) continue;

          const col = colorForWeapon(w);
          const rPx = (leftEdge + w.range) * pxPerM;
          const labelText = w.shortName;
          const bW = ctx.measureText(labelText).width + bPadX * 2;
          const halfW = bW * 0.5;
          const halfH = bH * 0.5;

          const tryQuads = [targetQ].concat(
            quadKeys.filter((qk) => qk !== targetQ && (w.quads[qk] || 0) > 0)
          );
          let bestPt = null;
          let bestScore = -Infinity;

          for (let tqi = 0; tqi < tryQuads.length && bestScore < 1000; tqi++) {
            const qDef = quadDefs[tryQuads[tqi]];
            const qPenalty = tqi === 0 ? 0 : 120;
            for (let oi = 0; oi < angOffsets.length; oi++) {
              const candA = qDef.mid + angOffsets[oi] * DEG;
              if (candA < qDef.a0 + 0.08 || candA > qDef.a1 - 0.08) continue;
              const bx = cx + Math.cos(candA) * Math.max(26, rPx);
              const by = cy + Math.sin(candA) * Math.max(26, rPx);
              const x0 = bx - halfW;
              const x1 = bx + halfW;
              const y0 = by - halfH;
              const y1 = by + halfH;
              if (x0 < safeMinX || x1 > safeMaxX || y0 < safeMinY || y1 > safeMaxY) continue;

              let overlaps = false;
              for (let pi = 0; pi < placedRimRects.length; pi++) {
                const pr = placedRimRects[pi];
                if (x0 < pr.x1 + 4 && x1 > pr.x0 - 4 && y0 < pr.y1 + 4 && y1 > pr.y0 - 4) {
                  overlaps = true;
                  break;
                }
              }
              if (overlaps) continue;

              const distTarget = Math.hypot(bx - tx, by - ty);
              const distShip = Math.hypot(bx - cx, by - cy);
              const clearTarget = distTarget > 28;
              const clearShip = distShip > 28;
              const score =
                (clearTarget && clearShip ? 1000 : 0) +
                Math.min(distTarget, 80) -
                Math.abs(angOffsets[oi]) * 0.5 -
                qPenalty;
              if (score > bestScore) {
                bestScore = score;
                bestPt = { x: bx, y: by, x0, x1, y0, y1 };
              }
            }
          }

          if (bestPt) {
            placedRimRects.push(bestPt);
            rimBadges.push({
              x: bestPt.x,
              y: bestPt.y,
              text: labelText,
              rgb: col.rgb,
              fontSize: badgeFont,
              bgAlpha: 0.84
            });
          }
        }
        ctx.restore();
      }

      // Draw firing-arc weapon pills cleanly above sprites
      if (arcsApi && typeof arcsApi.drawStatePill === 'function') {
        for (let i = 0; i < rimBadges.length; i++) {
          const b = rimBadges[i];
          arcsApi.drawStatePill(ctx, b.x, b.y, b.text, b.rgb, b.fontSize || 9.5, b.bgAlpha || 0.88);
        }
      }

      // 5. Four Pinned Quadrant Firepower Cards (PORT / AFT / STBD left, FORE right) with dashed leaders
      const cardH = 114;
      const cardPos = {
        port: { x: 14, y: 18 },
        aft: { x: 14, y: 148 },
        stbd: { x: 14, y: 278 },
        fore: { x: cssW - cardW - 14, y: Math.round(cy - cardH * 0.5) }
      };

      const anchors = {
        port: { rx: cx - maxRpx * 0.25, ry: cy - maxRpx * 0.88, cx: cardPos.port.x + cardW, cy: cardPos.port.y + cardH * 0.5 },
        aft: { rx: cx - maxRpx * 0.78, ry: cy, cx: cardPos.aft.x + cardW, cy: cardPos.aft.y + cardH * 0.5 },
        stbd: { rx: cx - maxRpx * 0.25, ry: cy + maxRpx * 0.88, cx: cardPos.stbd.x + cardW, cy: cardPos.stbd.y + cardH * 0.5 },
        fore: { rx: cx + maxRpx * 0.94, ry: cy, cx: cardPos.fore.x, cy: cardPos.fore.y + cardH * 0.5 }
      };

      for (let qIdx = 0; qIdx < quadKeys.length; qIdx++) {
        const qk = quadKeys[qIdx];
        const a = anchors[qk];
        const isAct = qk === activeQuad;
        ctx.save();
        ctx.strokeStyle = isAct ? 'rgba(34, 229, 138, 0.55)' : 'rgba(110, 165, 220, 0.20)';
        ctx.lineWidth = isAct ? 1.4 : 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(a.cx, a.cy);
        ctx.lineTo(a.rx, a.ry);
        ctx.stroke();
        ctx.restore();
      }

      for (let qIdx = 0; qIdx < quadKeys.length; qIdx++) {
        const qKey = quadKeys[qIdx];
        const pos = cardPos[qKey];
        const isAct = qKey === activeQuad;
        const wepsInQ = weapons.filter((w) => (w.quads[qKey] || 0) > 0);

        ctx.save();
        ctx.fillStyle = isAct ? 'rgba(10, 26, 34, 0.92)' : 'rgba(8, 14, 28, 0.88)';
        ctx.strokeStyle = isAct ? 'rgba(34, 229, 138, 0.82)' : 'rgba(110, 165, 220, 0.30)';
        ctx.lineWidth = isAct ? 1.55 : 1.05;
        roundBox(pos.x, pos.y, cardW, cardH, 6);
        ctx.fill();
        ctx.stroke();

        // Card header
        ctx.font = '700 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillStyle = isAct ? '#34d399' : '#9bb8d9';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(quadDefs[qKey].label, pos.x + 10, pos.y + 15);
        if (isAct) {
          ctx.textAlign = 'right';
          ctx.fillStyle = '#fca5a5';
          ctx.fillText(`TGT ${this.state.sep}m`, pos.x + cardW - 10, pos.y + 15);
        }

        if (wepsInQ.length === 0) {
          ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
          ctx.fillStyle = '#64748b';
          ctx.textAlign = 'left';
          ctx.fillText('BLIND SPOT (NO WEAPONS)', pos.x + 10, pos.y + 44);
        } else {
          const rowStep = wepsInQ.length > 3 ? 20 : 24;
          for (let wi = 0; wi < wepsInQ.length; wi++) {
            const w = wepsInQ[wi];
            const cnt = w.quads[qKey];
            const col = colorForWeapon(w);
            const ry = pos.y + 39 + wi * rowStep;
            const isIso = this.state.isolatedWeaponId === w.id;
            const isHov = this.hoveredArcWeaponId === w.id;
            const hitRect = { x: pos.x + 5, y: ry - 10, w: cardW - 10, h: 20, weaponId: w.id };
            this.arcCardHits.push(hitRect);

            if (isIso || isHov) {
              ctx.fillStyle = `rgba(${col.rgb}, ${isIso ? 0.20 : 0.11})`;
              roundBox(hitRect.x, hitRect.y, hitRect.w, hitRect.h, 4);
              ctx.fill();
            }

            const hits = isAct && weaponReachesTarget(w);
            ctx.fillStyle = col.hex;
            ctx.fillRect(pos.x + 10, ry - 4, 6, 8);

            ctx.font = '700 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
            ctx.fillStyle = focusWeaponId && focusWeaponId !== w.id ? '#64748b' : '#e5f0ff';
            ctx.textAlign = 'left';
            ctx.fillText(`${cnt}× ${w.shortName}`, pos.x + 21, ry);

            ctx.textAlign = 'right';
            if (w.state === 'offline') {
              ctx.fillStyle = '#f43f5e';
              ctx.fillText('OFF', pos.x + cardW - 10, ry);
            } else if (isAct) {
              ctx.fillStyle = hits ? '#34d399' : '#64748b';
              ctx.fillText(hits ? `${Math.round(w.range)}m ✓` : `${Math.round(w.range)}m ·`, pos.x + cardW - 10, ry);
            } else {
              ctx.fillStyle = focusWeaponId === w.id ? col.hex : '#9bb8d9';
              ctx.fillText(`${Math.round(w.range)}m`, pos.x + cardW - 10, ry);
            }
          }
        }
        ctx.restore();
      }

      this._draw2DArcsHintBar(ctx, cssH, focusWeaponId);
    }

    _draw2DArcsHintBar(ctx, cssH, focusWeaponId) {
      ctx.save();
      const legText = focusWeaponId
        ? 'ISOLATED WEAPON ACTIVE · CLICK ROW AGAIN TO SHOW ALL · DRAG ENEMY IN 2D'
        : 'DRAG ENEMY IN 2D TO TEST QUADRANT COVERAGE · HOVER OR CLICK ANY WEAPON ROW TO ISOLATE';
      ctx.font = '600 9.8px ui-monospace, SFMono-Regular, Menlo, monospace';
      const lw = ctx.measureText(legText).width + 20;
      ctx.fillStyle = 'rgba(7, 12, 24, 0.84)';
      ctx.strokeStyle = focusWeaponId ? 'rgba(56, 189, 248, 0.55)' : 'rgba(110, 165, 220, 0.32)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(14, cssH - 26, lw, 19, 4);
      } else {
        ctx.rect(14, cssH - 26, lw, 19);
      }
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = focusWeaponId ? '#7dd3fc' : '#9ab8da';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(legText, 24, cssH - 16.5);
      ctx.restore();
    }

    _drawCanvas(left, right, leftEntries, rightEntries) {
      if (this.state.viewMode === 'vfx') {
        if (this.vfxLab && this.vfxLab.active) {
          this.vfxLab.rebuildScene();
        }
        return;
      }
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

      const worldSpan = this._computeWorldSpan(left, right, leftEntries, rightEntries);
      const leftPad = Math.max(76, Math.min(140, left.shdR > 400 ? 130 : 92));
      const rightPad = 56;
      const pxPerM = (cssW - leftPad - rightPad) / worldSpan;
      const cy = 216;
      const leftX = leftPad;
      const rightX = leftX + this.state.sep * pxPerM;
      const leftFit = this._getShipFitMetrics(left, leftEntries);
      const screenHalfM = leftFit.halfScreenM;
      const screenEdgeX = leftX + screenHalfM * pxPerM;

      this.lastGeom = { leftX, pxPerM, rightX, cy };

      // Off-screen zone beyond Left (player) ship's monitor edge
      if (screenEdgeX < cssW) {
        ctx.save();
        ctx.fillStyle = 'rgba(244, 185, 66, 0.075)';
        ctx.fillRect(screenEdgeX, 26, cssW - screenEdgeX, cssH - 44);
        ctx.restore();
      }

      // Meter grid & top ruler (clean naval intervals with guaranteed label clearance)
      const stepCandidates = [200, 250, 400, 500, 1000, 1500, 2000];
      let stepM = worldSpan > 5000 ? 1000 : worldSpan > 2600 ? 500 : worldSpan > 1600 ? 400 : 200;
      for (let i = 0; i < stepCandidates.length; i++) {
        if (stepCandidates[i] >= stepM && stepCandidates[i] * pxPerM >= 56) {
          stepM = stepCandidates[i];
          break;
        }
      }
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
        ctx.fillText(`SCREEN EDGE (${screenHalfM}m H · ${leftFit.vertHalfM}m V)`, lx, 40);
        ctx.font = '11px -apple-system, BlinkMacSystemFont, sans-serif';
        ctx.fillStyle = '#d4a64a';
        ctx.fillText(`${left.name} v-fit ${leftFit.zoom.toFixed(2)}× @ ${leftFit.screenW}×${leftFit.screenH}`, lx, 55);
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

      // --- TOP HALF: LEFT SHIP WEAPONS (firing Left -> Right, shield-edge to physical tip) ---
      const topList = leftEntries.slice(0, 6);
      const topStartY = 74;
      const topStep = topList.length > 4 ? 22 : 26;
      for (let i = 0; i < topList.length; i++) {
        const info = this._getWeaponReach(left, right, topList[i]);
        const y = topStartY + i * topStep;
        const startX = leftX + info.shooterEdge * pxPerM;
        const rawEndX = leftX + info.outerReach * pxPerM;
        const clippedRight = rawEndX > cssW - 12;
        const endX = Math.min(cssW - 12, rawEndX);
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
        if (clippedRight) {
          ctx.beginPath();
          ctx.moveTo(endX - 6, y - 4);
          ctx.lineTo(endX, y);
          ctx.lineTo(endX - 6, y + 4);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.moveTo(endX, y - 4);
          ctx.lineTo(endX, y + 4);
          ctx.stroke();
        }

        if ((info.isTether || isSel) && !clippedRight) {
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1.4;
          ctx.globalAlpha = 0.72;
          ctx.beginPath();
          ctx.moveTo(endX, y);
          ctx.lineTo(endX, cy);
          ctx.stroke();
        }
        ctx.restore();

        const clipTag = clippedRight ? ` +${Math.round((rawEndX - endX) / pxPerM)}m▸` : '';
        drawPillLabel(
          `→ ${info.w.name} (${info.travelRng}m) ${inRange ? '✓' : '·'}${clipTag}`,
          Math.min(startX + 4, Math.max(12, cssW - 220)),
          y - 4,
          'left',
          info.color,
          isSel
        );
      }

      // --- BOTTOM HALF: RIGHT SHIP WEAPONS (firing Right -> Left, shield-edge to physical tip) ---
      const botList = rightEntries.slice(0, 6);
      const botStartY = 282;
      const botStep = botList.length > 4 ? 22 : 26;
      for (let i = 0; i < botList.length; i++) {
        const info = this._getWeaponReach(right, left, botList[i]);
        const y = botStartY + i * botStep;
        const startX = Math.min(cssW - 10, rightX - info.shooterEdge * pxPerM);
        const rawEndX = rightX - info.outerReach * pxPerM;
        const clippedLeft = rawEndX < 12;
        const endX = Math.max(12, rawEndX);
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
        if (clippedLeft) {
          ctx.beginPath();
          ctx.moveTo(endX + 6, y - 4);
          ctx.lineTo(endX, y);
          ctx.lineTo(endX + 6, y + 4);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.moveTo(endX, y - 4);
          ctx.lineTo(endX, y + 4);
          ctx.stroke();
        }

        if ((info.isTether || isSel) && !clippedLeft) {
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1.4;
          ctx.globalAlpha = 0.72;
          ctx.beginPath();
          ctx.moveTo(endX, cy);
          ctx.lineTo(endX, y);
          ctx.stroke();
        }
        ctx.restore();

        const overM = Math.max(0, Math.round(info.outerReach - this.state.sep));
        const clipTag = clippedLeft && overM > 0 ? `◂+${overM}m past ` : '';
        drawPillLabel(
          `${clipTag}${inRange ? '✓' : '·'} (${info.travelRng}m) ${info.w.name} ←`,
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

    _renderShipPanel(headEl, listEl, shooter, target, entries, isRight, sharedMaxBarM) {
      if (!headEl || !listEl) return;
      const team = isRight ? 'enemy' : 'player';
      const dirLabel = isRight ? '← FIRING LEFT' : 'FIRING RIGHT →';
      const sideCls = isRight ? 'is-right' : 'is-left';
      const shooterFit = this._getShipFitMetrics(shooter, entries);

      headEl.innerHTML =
        `<div class="rf-ship-thumb"><canvas width="52" height="52"></canvas></div>` +
        `<div class="rf-ship-info">` +
          `<div class="rf-ship-name-row">` +
            `<span class="rf-ship-name">${shooter.name}</span>` +
            `<span class="rf-dir-tag ${sideCls}">${dirLabel}</span>` +
          `</div>` +
          `<div class="rf-ship-stats">Hull r=${shooter.r}m · Shd=${shooter.shdR ? shooter.shdR + 'm' : 'None'} · AR=${shooter.ar} · Fit Zoom=${shooterFit.zoom.toFixed(2)}×</div>` +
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
      const maxBarM = Math.max(1650, screenHalf * 1.15, this.state.sep + 300, sharedMaxBarM || 0);

      listEl.innerHTML = '';
      for (let i = 0; i < entries.length; i++) {
        const info = this._getWeaponReach(shooter, target, entries[i]);
        const inRange = this.state.sep <= info.maxCenterToCenter;
        const pctBar = Math.min(100, Math.max(4, Math.round((info.outerReach / maxBarM) * 100)));
        const pctScr = Math.round((info.outerReach / Math.max(1, screenHalf)) * 100);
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

      const reaches = this._getMaxWeaponReach(left, right, leftEntries, rightEntries);
      const sharedMaxBarM = Math.ceil(reaches.maxBoth * 1.06);

      this._drawCanvas(left, right, leftEntries, rightEntries);
      this._renderShipPanel(this.elLeftHead, this.elLeftList, left, right, leftEntries, false, sharedMaxBarM);
      this._renderShipPanel(this.elRightHead, this.elRightList, right, left, rightEntries, true, sharedMaxBarM);
    }
  }

  HB.RangeFinder = RangeFinder;
  HB.RangeFinderHelpers = {
    PLAYABLE_HULL_IDS,
    getShipMeta,
    getShipWeaponEntries
  };
})(window);
