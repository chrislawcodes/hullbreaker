(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  const SHIP_LADDER = [
    {
      hullId: 'fighter_mk1',
      shipId: 'fighter',
      className: 'Fighter',
      pts: 1,
      ptsLabel: '1pt',
      shortRole: 'Dogfighter',
      dotClass: 'dot-fighter',
      keySummary: 'LMB Nose Gun · RMB Strike Ordnance · No Shields',
      miniW: 36,
      miniH: 36
    },
    {
      hullId: 'bomber_mk1',
      shipId: 'bomber',
      className: 'Bomber',
      pts: 2,
      ptsLabel: '2pt',
      shortRole: 'Strike',
      dotClass: 'dot-bomber',
      keySummary: 'LMB Nose Gun · RMB Heavy Strike Bay · No Shields',
      miniW: 48,
      miniH: 40
    },
    {
      hullId: 'corvette_mk1',
      shipId: 'corvette',
      className: 'Corvette',
      pts: 3,
      ptsLabel: '3pt',
      shortRole: 'Escort',
      dotClass: 'dot-corvette',
      keySummary: 'LMB Prow Guns · RMB Flank Pods · 4-Quad Shields',
      miniW: 66,
      miniH: 42
    },
    {
      hullId: 'frigate_mk1',
      shipId: 'frigate',
      className: 'Frigate',
      pts: 9,
      ptsLabel: '9pt',
      shortRole: 'Line Warship',
      dotClass: 'dot-frigate',
      keySummary: 'LMB Front 90° · RMB Flanks 180° · MMB 360° Bank',
      miniW: 88,
      miniH: 42
    },
    {
      hullId: 'destroyer_mk1',
      shipId: 'destroyer',
      className: 'Destroyer',
      pts: 18,
      ptsLabel: '18pt',
      shortRole: 'Heavy Hunter',
      dotClass: 'dot-destroyer',
      keySummary: 'LMB 3× Prow · RMB Flanks · MMB 360° Bank',
      miniW: 98,
      miniH: 42
    },
    {
      hullId: 'cruiser_mk1',
      shipId: 'cruiser',
      className: 'Cruiser',
      pts: 27,
      ptsLabel: '27pt',
      shortRole: 'Capital',
      dotClass: 'dot-cruiser',
      keySummary: 'LMB 4× Broadsides · RMB Special · MMB 6× Bank',
      miniW: 112,
      miniH: 44
    }
  ];

  const SHIP_BY_HULL = {};
  const SHIP_BY_ID = {};
  SHIP_LADDER.forEach((entry) => {
    SHIP_BY_HULL[entry.hullId] = entry;
    SHIP_BY_ID[entry.shipId] = entry;
  });

  function getShipMeta(hullOrShipId) {
    return SHIP_BY_HULL[hullOrShipId] || SHIP_BY_ID[hullOrShipId] || SHIP_LADDER[0];
  }

  function ensureCanvas(canvas, fallbackW, fallbackH) {
    if (HB.HudBlueprint && typeof HB.HudBlueprint.ensureHiDPICanvas === 'function') {
      return HB.HudBlueprint.ensureHiDPICanvas(canvas, fallbackW, fallbackH);
    }
    const w = Number(canvas.width) || fallbackW || 120;
    const h = Number(canvas.height) || fallbackH || 48;
    const ctx = canvas.getContext && canvas.getContext('2d');
    return { ctx, w, h, dpr: 1 };
  }

  /**
   * Render a crisp top-down horizontal (bow-right) ship thumbnail for the 6-ship selector strip.
   * Uses live mipmapped sprites for sprite-backed hulls and the canonical procedural hull for Destroyer.
   */
  function drawShipMiniCanvas(canvas, hullId, factionId, opts) {
    if (!canvas) return;
    const hi = ensureCanvas(canvas, 128, 48);
    const ctx = hi.ctx;
    if (!ctx) return;

    const w = hi.w;
    const h = hi.h;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const meta = getShipMeta(hullId);
    const fid = factionId || 'treaty';
    const selected = Boolean(opts && opts.selected);

    ctx.clearRect(0, 0, w, h);

    // Subtle naval tactical reticle line behind ship
    ctx.save();
    ctx.strokeStyle = selected ? 'rgba(76, 201, 240, 0.24)' : 'rgba(148, 175, 206, 0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(8, cy);
    ctx.lineTo(w - 8, cy);
    ctx.stroke();

    // Soft radial backlight
    const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, Math.max(w * 0.45, 28));
    if (selected) {
      grad.addColorStop(0, 'rgba(76, 201, 240, 0.22)');
      grad.addColorStop(1, 'rgba(76, 201, 240, 0)');
    } else {
      grad.addColorStop(0, 'rgba(125, 211, 252, 0.08)');
      grad.addColorStop(1, 'rgba(125, 211, 252, 0)');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();

    const maxDrawW = Math.min(w - 14, meta.miniW * (w / 128));
    const maxDrawH = Math.min(h - 6, meta.miniH * (h / 48));

    if (hullId === 'destroyer_mk1') {
      ctx.save();
      ctx.translate(cx, cy);
      const ddDef = HB.Data && HB.Data.getShipDef ? HB.Data.getShipDef('destroyer_mk1') : null;
      const ddLen = Math.max(460, ((ddDef && ddDef.radius) || 320) * 2.55);
      const ddBeam = ddLen * 0.44;
      const scale = Math.min(maxDrawW / ddLen, maxDrawH / ddBeam);
      ctx.scale(scale, scale);
      if (HB.Renderer && typeof HB.Renderer.drawProceduralDestroyerHull === 'function') {
        HB.Renderer.drawProceduralDestroyerHull(ctx, fid);
      } else {
        ctx.fillStyle = '#334e70';
        ctx.strokeStyle = '#7dd3fc';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(130, 0);
        ctx.lineTo(50, -40);
        ctx.lineTo(-110, -50);
        ctx.lineTo(-120, 0);
        ctx.lineTo(-110, 50);
        ctx.lineTo(50, 40);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    const targetPx = Math.max(maxDrawW, maxDrawH) * (hi.dpr || 1) * 1.4;
    const spr =
      HB.Sprites && typeof HB.Sprites.getPreviewSprite === 'function'
        ? HB.Sprites.getPreviewSprite(hullId, fid, targetPx)
        : null;
    const sprImg = spr && spr.img ? spr.img : null;
    const iw = sprImg ? (sprImg.naturalWidth || sprImg.width || 0) : 0;
    const ih = sprImg ? (sprImg.naturalHeight || sprImg.height || 0) : 0;

    if (sprImg && iw > 0 && ih > 0) {
      // Ship sprites are natively bow-right (+X, matching Destroyer and the matchup bar).
      const fitScale = Math.min(maxDrawW / iw, maxDrawH / ih);
      const drawW = iw * fitScale;
      const drawH = ih * fitScale;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(sprImg, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
      ctx.restore();
      return;
    }

    // Crisp fallback silhouette while sprites decode
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = 'rgba(76, 201, 240, 0.25)';
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 1.5;
    const rx = maxDrawW * 0.45;
    const ry = maxDrawH * 0.34;
    ctx.beginPath();
    ctx.moveTo(rx, 0);
    ctx.lineTo(-rx * 0.5, -ry);
    ctx.lineTo(-rx, -ry * 0.55);
    ctx.lineTo(-rx * 0.8, 0);
    ctx.lineTo(-rx, ry * 0.55);
    ctx.lineTo(-rx * 0.5, ry);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  /**
   * Build compact, always-accurate live stat bars for the selected hull + faction.
   */
  function renderShipStatBars(container, hullId, factionId, subsystems) {
    if (!container || !HB.Data) return;
    const fid = factionId || 'treaty';
    const base = HB.Data.getShipDef ? HB.Data.getShipDef(hullId) : null;
    const eff =
      typeof HB.Data.buildEffectiveShipDef === 'function'
        ? HB.Data.buildEffectiveShipDef(hullId, subsystems, fid)
        : base;
    if (!eff) return;

    const isShieldFree = (base && base.hasShield === false) || !eff.quadShields;
    const maxHull = Math.round(eff.maxHull || 200);
    const hullPct = Math.min(100, Math.round(((Math.log10(Math.max(100, maxHull)) - 2.0) / 1.75) * 100));

    const speed = Math.round(eff.maxCruiseSpeed || 200);
    const boost = Math.round(eff.maxBoostSpeed || speed);
    const speedPct = Math.min(100, Math.round((speed / 380) * 100));

    const turnRad = eff.maxTurnRate !== undefined ? eff.maxTurnRate : (eff.turnRate || 1.0);
    const turnDeg = Math.round(turnRad * HB.Math.RAD_TO_DEG);
    const turnPct = Math.min(100, Math.round((turnDeg / 155) * 100));

    let shieldRow = '';
    if (isShieldFree) {
      shieldRow = `
        <div class="hs-row">
          <div class="hs-head"><span class="hs-lbl">DEFENSE</span><span class="hs-val hs-val-muted">NO SHIELDS · EVASIVE</span></div>
          <div class="hs-track"><div class="hs-fill hs-fill-muted" style="width:18%"></div></div>
        </div>`;
    } else {
      const q = eff.quadShields;
      const fore = Math.round(q.front || 0);
      const side = Math.round(q.left || 0);
      const aft = Math.round(q.rear || 0);
      const shieldPct = Math.min(100, Math.round((fore / 380) * 100));
      shieldRow = `
        <div class="hs-row">
          <div class="hs-head"><span class="hs-lbl">4-QUAD SHIELDS</span><span class="hs-val">F ${fore} · S ${side} · A ${aft}</span></div>
          <div class="hs-track"><div class="hs-fill hs-fill-shield" style="width:${Math.max(16, shieldPct)}%"></div></div>
        </div>`;
    }

    container.innerHTML = `
      <div class="hs-row">
        <div class="hs-head"><span class="hs-lbl">HULL</span><span class="hs-val">${maxHull} HP</span></div>
        <div class="hs-track"><div class="hs-fill hs-fill-hull" style="width:${Math.max(14, hullPct)}%"></div></div>
      </div>
      ${shieldRow}
      <div class="hs-row">
        <div class="hs-head"><span class="hs-lbl">SPEED / BOOST</span><span class="hs-val">${speed} / ${boost} m/s</span></div>
        <div class="hs-track"><div class="hs-fill hs-fill-speed" style="width:${Math.max(12, speedPct)}%"></div></div>
      </div>
      <div class="hs-row">
        <div class="hs-head"><span class="hs-lbl">TURN RATE</span><span class="hs-val">${turnDeg}°/s</span></div>
        <div class="hs-track"><div class="hs-fill hs-fill-turn" style="width:${Math.max(10, turnPct)}%"></div></div>
      </div>
    `;
  }

  function buildQuickMatchup(kind, playerHull) {
    const empty = () => HB.Data.makeFleet();
    const hull = playerHull || 'fighter_mk1';
    const pts = getShipMeta(hull).pts;

    if (kind === 'mirror') {
      const e = empty();
      e[hull] = 1;
      return { ally: empty(), enemy: e };
    }

    if (kind === 'pack') {
      const e = empty();
      if (hull === 'cruiser_mk1') e.frigate_mk1 = 3;
      else if (hull === 'destroyer_mk1') e.frigate_mk1 = 2;
      else if (hull === 'frigate_mk1') e.corvette_mk1 = 3;
      else if (hull === 'corvette_mk1') e.fighter_mk1 = 3;
      else if (hull === 'bomber_mk1') e.fighter_mk1 = 2;
      else e.fighter_mk1 = 2;
      return { ally: empty(), enemy: e };
    }

    if (kind === 'swarm') {
      const e = empty();
      if (pts >= 18) {
        e.bomber_mk1 = 4;
        e.fighter_mk1 = 4;
      } else if (pts >= 9) {
        e.bomber_mk1 = 3;
      } else if (pts >= 3) {
        e.fighter_mk1 = 3;
      } else {
        e.fighter_mk1 = 2;
        e.bomber_mk1 = 1;
      }
      return { ally: empty(), enemy: e };
    }

    // 'fleet': mixed skirmish with allied escorts
    const a = empty();
    const e = empty();
    if (pts >= 18) {
      a.corvette_mk1 = 2;
      a.fighter_mk1 = 2;
      e[hull] = 1;
      e.corvette_mk1 = 2;
      e.fighter_mk1 = 2;
    } else if (pts >= 9) {
      a.corvette_mk1 = 1;
      a.fighter_mk1 = 2;
      e.frigate_mk1 = 1;
      e.corvette_mk1 = 1;
      e.fighter_mk1 = 2;
    } else if (pts >= 3) {
      a.fighter_mk1 = 2;
      e.corvette_mk1 = 1;
      e.fighter_mk1 = 2;
    } else {
      a.fighter_mk1 = 2;
      e.fighter_mk1 = 3;
    }
    return { ally: a, enemy: e };
  }

  const mixinMethods = {
    redrawSkirmishShipStrip() {
      if (!this.elPickerPlayerHull) return;
      const activeHull = this._getActivePlayerHullId();
      const fid = this.playerFaction || 'treaty';
      const canvases = this.elPickerPlayerHull.querySelectorAll('canvas.ship-strip-canvas');
      canvases.forEach((canvas) => {
        const hull = canvas.dataset.hull || 'fighter_mk1';
        drawShipMiniCanvas(canvas, hull, fid, { selected: hull === activeHull });
      });
    },

    redrawSkirmishShipPreview() {
      const hullId = this._getActivePlayerHullId();
      const fid = this.playerFaction || 'treaty';
      const previewCanvas = document.getElementById('skirmish-ship-preview');
      if (previewCanvas && HB.HudBlueprint && typeof HB.HudBlueprint.drawShipBlueprintCanvas === 'function') {
        HB.HudBlueprint.drawShipBlueprintCanvas(previewCanvas, hullId, {
          mode: 'mission',
          factionId: fid,
          subsystems: this.selectedSubsystems,
          mountsMap: this._isWarshipHull(hullId) ? this._getActiveWarshipMountsMap(hullId) : null,
          fighterWeapons: { primary: this.selectedPrimary, secondary: this.selectedSecondary },
          showShieldArc: hullId !== 'fighter_mk1' && hullId !== 'bomber_mk1',
          showMountSockets: false,
          showMountLabels: false,
          showTitle: false,
          showSubsystemVisuals: false
        });
      }

      const statsEl = document.getElementById('skirmish-ship-stats');
      if (statsEl) {
        renderShipStatBars(statsEl, hullId, fid, this.selectedSubsystems);
      }

      if (typeof this._renderLoadoutPresetCards === 'function') {
        this._renderLoadoutPresetCards('skirmish-presets-grid');
      }

      this.redrawSkirmishShipStrip();
      this.updateSkirmishLaunchSummary();
    },

    updateSkirmishLaunchSummary() {
      const el = document.getElementById('skirmish-launch-summary');
      if (!el) return;
      const hullId = this._getActivePlayerHullId();
      const meta = getShipMeta(hullId);
      const pFac = HB.Factions && HB.Factions.getFaction ? HB.Factions.getFaction(this.playerFaction || 'treaty') : null;
      const eFac = HB.Factions && HB.Factions.getFaction ? HB.Factions.getFaction(this.enemyFaction || 'concord') : null;
      const shipName = (pFac && pFac.shipNames && pFac.shipNames[hullId]) || meta.className;

      let presetName = '';
      if (typeof this._getActivePresetListForHull === 'function') {
        const list = this._getActivePresetListForHull(hullId) || [];
        let activeId = this.selectedFighterPreset;
        if (hullId === 'corvette_mk1') activeId = this.corvettePreset;
        else if (hullId === 'frigate_mk1') activeId = this.frigatePreset;
        else if (hullId === 'destroyer_mk1') activeId = this.destroyerPreset;
        else if (hullId === 'cruiser_mk1') activeId = this.cruiserPreset;
        else if (hullId === 'bomber_mk1') activeId = this.bomberPreset;
        const found = list.find((p) => p.id === activeId);
        if (found) presetName = found.label;
      }

      const activeSector = this.gameMode === 'convoy' ? this.convoyArena : this.arenaMode;
      const arenaLabel =
        activeSector === 'open' ? 'Open Space' : activeSector === 'planet' ? 'Planet Orbit' : 'Asteroids';

      const enemyBadge = this.elEnemyForceCountBadge ? this.elEnemyForceCountBadge.textContent.trim() : '';
      const fitPart = presetName ? ` · ${presetName}` : '';
      const facEnemy = eFac ? eFac.shortName : 'Hostile';
      el.textContent = `${shipName} ${meta.className}${fitPart}  vs  ${facEnemy} (${enemyBadge || 'Hostiles'}) · ${arenaLabel}`;
    },

    _bindHangarControls() {
      if (this._hangarControlsBound) return;
      this._hangarControlsBound = true;

      const btnEditHardpoints = document.getElementById('btn-skirmish-edit-hardpoints');
      if (btnEditHardpoints) {
        btnEditHardpoints.addEventListener('click', () => {
          this.setActiveTab('weapons');
          if (typeof this.setRefitMode === 'function') {
            this.setRefitMode('hardpoints');
          }
        });
      }

      const btnRefitLaunch = document.getElementById('btn-refit-launch');
      if (btnRefitLaunch) {
        btnRefitLaunch.addEventListener('click', () => {
          if (this._lastScreenWasCampaign && this.callbacks && this.callbacks.onLaunchCampaignMission) {
            this.callbacks.onLaunchCampaignMission();
          } else if (this.callbacks && this.callbacks.onStartMatch) {
            this.callbacks.onStartMatch();
          }
        });
      }

      const quickWrap = document.getElementById('skirmish-quick-matchups');
      if (quickWrap) {
        quickWrap.querySelectorAll('[data-quick-matchup]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const kind = btn.getAttribute('data-quick-matchup');
            const built = buildQuickMatchup(kind, this._getActivePlayerHullId());
            this.allyFleet = built.ally;
            this.enemyFleet = built.enemy;
            if (typeof this._notifyForceChanged === 'function') {
              this._notifyForceChanged();
            }
          });
        });
      }

      if (HB.Sprites && typeof HB.Sprites.onReady === 'function') {
        HB.Sprites.onReady(() => {
          this.redrawSkirmishShipStrip();
          this.redrawSkirmishShipPreview();
        });
      }
    }
  };

  if (HB.HUDController) {
    Object.assign(HB.HUDController.prototype, mixinMethods);
  }

  HB.HudHangar = {
    SHIP_LADDER,
    getShipMeta,
    drawShipMiniCanvas,
    renderShipStatBars,
    buildQuickMatchup
  };
})(window);
