(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  if (!HB.HUDController) return;

  const INK = HB.Palette.INK;
  const rgba = HB.Color.rgba;
  const {
    ALLY_FLEET_MAX,
    ENEMY_FLEET_MAX,
    makeFleet,
    normalizeFleetMap,
    sumFleetMap,
    getPrimaryEnemyClass
  } = HB.Data;
  const {
    ensureHiDPICanvas,
    computeBlueprintTransform,
    localToCanvasPt,
    drawShipBlueprintCanvas
  } = HB.HudBlueprint || {};
  const {
    ENEMY_FIGHTER_PRESET_OPTIONS,
    ENEMY_BOMBER_PRESET_OPTIONS,
    ENEMY_CORVETTE_PRESET_OPTIONS,
    ENEMY_FRIGATE_PRESET_OPTIONS,
    ENEMY_CRUISER_PRESET_OPTIONS,
    ENEMY_DESTROYER_PRESET_OPTIONS,
    LEGACY_MATCHUP_PRESETS,
    formatShipClassWord,
    formatFleetBadgeText,
    formatSkirmishLaunchLabel,
    getWeaponSfbRole,
    computeWeaponMetrics
  } = HB.HudHelpers || {};

  const mixinMethods = {
    setActiveTab(tabId) {
      const requestedSubsystems = tabId === 'subsystems';
      const valid =
        tabId === 'campaign' || tabId === 'weapons' || requestedSubsystems ? (requestedSubsystems ? 'weapons' : tabId) : 'mission';
      const prevTab = this.activeTab;
      this.activeTab = valid;
      this.setGuideOpen(false);
      this.setLogsOpen(false);

      if (this.elCommandTabs) {
        const tabs = this.elCommandTabs.querySelectorAll('.cmd-tab');
        tabs.forEach((btn) => {
          const isSel = btn.dataset.tab === valid;
          btn.classList.toggle('selected', isSel);
          btn.setAttribute('aria-selected', isSel ? 'true' : 'false');
        });
      }

      Object.keys(this.elTabPanels).forEach((key) => {
        const panel = this.elTabPanels[key];
        if (panel) panel.classList.toggle('hidden', key !== valid);
      });

      if (valid === 'campaign') {
        this._lastScreenWasCampaign = true;
        if (this.callbacks && typeof this.callbacks.onSwitchAppMode === 'function') {
          this.callbacks.onSwitchAppMode('campaign');
        }
        this.syncCampaignUI();
      } else if (valid === 'mission' && prevTab === 'campaign') {
        this._lastScreenWasCampaign = false;
        if (this.callbacks && typeof this.callbacks.onSwitchAppMode === 'function') {
          this.callbacks.onSwitchAppMode('skirmish');
        }
      }

      if (valid === 'weapons') {
        if (requestedSubsystems) {
          this.setRefitMode('preset');
        } else {
          this.setRefitMode(this.refitMode || 'preset');
        }
        const btnBack = document.getElementById('btn-refit-back');
        if (btnBack) {
          btnBack.textContent = this._lastScreenWasCampaign
            ? '← DONE · BACK TO READY ROOM'
            : '← DONE · BACK TO SKIRMISH';
        }
      }

      this._renderWeaponsReactorLoad();
      this.redrawAllBlueprints();
    },

    /** Compute live LMB / RMB / AUTO weapon energy draw vs ship effective reactor regen */
    computeReactorBudget(hullIdOverride) {
      const hullId = hullIdOverride || this._getActivePlayerHullId();
      const eff = HB.Data.buildEffectiveShipDef
        ? HB.Data.buildEffectiveShipDef(hullId, this.selectedSubsystems)
        : HB.Data.getShipDef(hullId);
      const regen = eff.energyRegenPerSec || eff.energyRegenRate || 17;
      const isWarship = this._isWarshipHull(hullId);

      let lmbDraw = 0;
      let rmbDraw = 0;
      let autoDraw = 0;

      if (!isWarship) {
        lmbDraw = computeWeaponMetrics(HB.Data.getWeapon(this.selectedPrimary)).energyPerSec;
        rmbDraw = computeWeaponMetrics(HB.Data.getWeapon(this.selectedSecondary)).energyPerSec;
      } else {
        const mounts = eff.mounts || [];
        const mountsMap = this._getActiveWarshipMountsMap(hullId);
        for (let i = 0; i < mounts.length; i++) {
          const m = mounts[i];
          const cfg = mountsMap[m.id] || { weaponId: m.defaultWeapon, group: m.defaultGroup };
          const draw = computeWeaponMetrics(HB.Data.getWeapon(cfg.weaponId)).energyPerSec;
          if (cfg.group === 'secondary') rmbDraw += draw;
          else if (cfg.group === 'auto') autoDraw += draw;
          else lmbDraw += draw;
        }
      }

      const peakSingleTrigger = Math.max(lmbDraw, rmbDraw);
      const evalDraw = peakSingleTrigger > 0 ? peakSingleTrigger : autoDraw;
      const ratio = evalDraw / Math.max(regen, 1);

      let status = 'SUSTAINABLE';
      let statusClass = 'status-ok';
      if (ratio > 2.1) {
        status = 'OVERDRAW';
        statusClass = 'status-over';
      } else if (ratio > 1.15) {
        status = 'HEAVY DRAW';
        statusClass = 'status-warn';
      }

      return {
        hullId,
        isWarship,
        regen,
        lmbDraw,
        rmbDraw,
        autoDraw,
        peakSingleTrigger,
        evalDraw,
        ratio,
        status,
        statusClass
      };
    },

    _renderWeaponsReactorLoad() {
      if (!this.elWeaponsReactorLoad) return;
      const hullId = this._getActivePlayerHullId();
      const isWarship = this._isWarshipHull(hullId);
      if (!isWarship) {
        const pw = HB.Data.getWeapon(this.selectedPrimary);
        const sw = HB.Data.getWeapon(this.selectedSecondary);
        this.elWeaponsReactorLoad.innerHTML = `
          <div class="rl-head role-summary-head">
            <div class="rl-metrics">
              <span class="rl-label">HARDPOINTS</span>
              <span class="rl-metric rl-lmb">LMB <strong>${pw ? pw.shortName : 'NONE'}</strong></span>
              <span class="rl-metric rl-rmb">RMB <strong>${sw ? sw.shortName : 'NONE'}</strong></span>
            </div>
            <span class="rl-status status-ok">FAMILY TRAITS ACTIVE</span>
          </div>
        `;
        return;
      }

      const shipDef = HB.Data.getShipDef(hullId);
      const mounts = (shipDef && shipDef.mounts) || [];
      const mountsMap = this._getActiveWarshipMountsMap(hullId);
      const counts = { primary: 0, secondary: 0, secondary_bank: 0, steady: 0, auto: 0 };
      for (let i = 0; i < mounts.length; i++) {
        const m = mounts[i];
        const cfg = mountsMap[m.id] || { weaponId: m.defaultWeapon, group: m.defaultGroup };
        const g = counts[cfg.group] !== undefined ? cfg.group : 'primary';
        counts[g]++;
      }

      if (shipDef && shipDef.usesSecondaryCapacitor) {
        this.elWeaponsReactorLoad.innerHTML = `
          <div class="rl-head role-summary-head">
            <div class="rl-metrics">
              <span class="rl-label">ROLES</span>
              <span class="rl-metric rl-lmb">LMB <strong>${counts.primary}</strong></span>
              <span class="rl-metric rl-rmb">RMB <strong>${counts.secondary}</strong></span>
              <span class="rl-metric rl-secbank">MMB BANK <strong>${counts.secondary_bank}</strong></span>
            </div>
          </div>
        `;
      } else {
        this.elWeaponsReactorLoad.innerHTML = `
          <div class="rl-head role-summary-head">
            <div class="rl-metrics">
              <span class="rl-label">ROLES</span>
              <span class="rl-metric rl-lmb">LMB <strong>${counts.primary}</strong></span>
              <span class="rl-metric rl-rmb">RMB <strong>${counts.secondary}</strong></span>
            </div>
          </div>
        `;
      }
    },

    _renderWeaponDetailFooter(container, weaponId, shipDef) {
      if (!container || !weaponId) return;
      const w = HB.Data.getWeapon(weaponId);
      if (!w) return;
      const activeShipDef =
        shipDef || (HB.Data.getShipDef ? HB.Data.getShipDef(this._getActivePlayerHullId()) : null);
      const m = computeWeaponMetrics(w, activeShipDef);
      const lawClass = `law-fam-${w.weaponFamily || 'ordnance'}`;
      const stat1Key = m.isUtility ? 'EFFECT' : 'DMG';
      const stat2Key = m.isUtility ? 'ROLE' : 'DPS';
      const rangeKey = w.isCloak ? 'REVEAL' : 'RANGE';

      container.innerHTML = `
        <div class="detail-top-row">
          <div class="detail-title-group">
            <span class="weapon-swatch" style="background:${w.color}"></span>
            <span>${w.name}</span>
            <span class="detail-law-tag ${lawClass}">${m.multBadge}</span>
          </div>
          <div class="detail-stat-pills">
            <span class="wstat-pill"><span class="wstat-k">${stat1Key}</span><strong>${m.dmgText}</strong></span>
            <span class="wstat-pill"><span class="wstat-k">${stat2Key}</span><strong>${m.dpsText}</strong></span>
            <span class="wstat-pill"><span class="wstat-k">${rangeKey}</span><strong>${m.rangeText}</strong></span>
            <span class="wstat-pill"><span class="wstat-k">CYCLE</span><strong>${m.cycleText}</strong></span>
          </div>
        </div>
        <div class="detail-desc-line">${w.summary}</div>
      `;
    },

    _renderEquippedSlot(el, weaponId) {
      if (!el) return;
      const w = HB.Data.getWeapon(weaponId);
      const displayName = w.name.replace(/^MK-I+\s+/i, '');
      el.innerHTML = `
        <div class="equipped-head">
          <span class="equipped-head-left">
            <span class="weapon-swatch" style="background:${w.color}"></span>
            <span>${displayName}</span>
            ${this._getDamagePillHtml(w, true)}
          </span>
          <span class="picker-opt-stats">${this._formatPickerStats(w)}</span>
        </div>
      `;
    },

    _syncWeaponSelectionUI() {
      const ids = Object.keys(this.weaponCardMap);
      for (let i = 0; i < ids.length; i++) {
        const id = ids[i];
        const entry = this.weaponCardMap[id];
        const isP = id === this.selectedPrimary;
        const isS = id === this.selectedSecondary;

        entry.btn.classList.toggle('selected-primary', isP && !isS);
        entry.btn.classList.toggle('selected-secondary', isS && !isP);
        entry.btn.classList.toggle('selected-both', isP && isS);

        let badges = '';
        if (isP) badges += '<span class="trigger-pill pill-lmb">LMB</span>';
        if (isS) badges += '<span class="trigger-pill pill-rmb">RMB</span>';
        entry.badgesEl.innerHTML = badges;
      }

      this._renderEquippedSlot(this.elEquippedPrimaryInfo, this.selectedPrimary);
      this._renderEquippedSlot(this.elEquippedSecondaryInfo, this.selectedSecondary);
      this._renderWeaponDetailFooter(
        this.elFighterWeaponDetail,
        this.inspectedFighterWeaponId || this.selectedPrimary
      );
      this._renderWeaponsReactorLoad();
      this.redrawFighterBlueprint();
      this._renderMissionReadiness();
    },

    _renderMissionReadiness() {
      const hullId = this._getActivePlayerHullId();
      const isWarship = this._isWarshipHull(hullId);
      const isCruiser = hullId === 'cruiser_mk1';
      const isDestroyer = hullId === 'destroyer_mk1';
      const isFrigate = hullId === 'frigate_mk1';
      const fid = this.playerFaction || 'treaty';
      const pFac = HB.Factions ? HB.Factions.getFaction(fid) : null;
      const eff = HB.Data.buildEffectiveShipDef
        ? HB.Data.buildEffectiveShipDef(hullId, this.selectedSubsystems, fid)
        : HB.Data.getShipDef(hullId);

      const clsWord = formatShipClassWord(hullId, false, false).toUpperCase();
      if (this.elTopbarHullTag) {
        if (pFac) {
          const hName = (pFac.shipNames && pFac.shipNames[hullId]) || eff.name;
          this.elTopbarHullTag.textContent = `${pFac.shortName} · ${hName.toUpperCase()} ${clsWord}`;
        } else {
          this.elTopbarHullTag.textContent = this._getHullTagText(hullId);
        }
      }

      if (this.elConvoyObjectiveLine) {
        const isOrbital = this.convoyArena === 'planet';
        this.elConvoyObjectiveLine.textContent =
          this.convoySide === 'raid'
            ? isOrbital
              ? '3 Freighters on Aurelia-IV orbital slingshot · +1 Pt / Kill · Intercept before Orbital Starbase'
              : '3 Freighters · +1 Point per Freighter Destroyed · Intercept before Starbase docking'
            : isOrbital
              ? '3 Freighters on Aurelia-IV orbital slingshot · Defend through gravity well to Orbital Starbase'
              : '3 Freighters · +1 Point per Freighter Destroyed · Escort safely to the Starbase';
      }

    },

    _ensureStatBarsDom() {
      if (!this.elSubsystemsStatBars || this.statBarRefs) return;
      const defs = [
        { key: 'hull', label: 'HULL' },
        { key: 'shields', label: '4-QUAD SHIELDS' },
        { key: 'recharge', label: 'SHIELD RECHARGE' },
        { key: 'speed', label: 'SPEED / BOOST' },
        { key: 'turn', label: 'TURN RATE' }
      ];
      this.elSubsystemsStatBars.innerHTML = '';
      this.statBarRefs = {};

      defs.forEach((d) => {
        const row = document.createElement('div');
        row.className = 'stat-bar-row';
        row.innerHTML = `
          <div class="stat-bar-head">
            <span class="stat-bar-label">${d.label}</span>
            <span class="stat-bar-value-group">
              <span class="stat-bar-value">0</span>
              <span class="stat-bar-delta"></span>
            </span>
          </div>
          <div class="stat-bar-track">
            <div class="stat-bar-fill" style="width:50%"></div>
            <div class="stat-bar-ref-tick" style="left:50%"></div>
          </div>
        `;
        this.elSubsystemsStatBars.appendChild(row);
        this.statBarRefs[d.key] = {
          rowEl: row,
          labelEl: row.querySelector('.stat-bar-label'),
          valEl: row.querySelector('.stat-bar-value'),
          deltaEl: row.querySelector('.stat-bar-delta'),
          fillEl: row.querySelector('.stat-bar-fill'),
          tickEl: row.querySelector('.stat-bar-ref-tick')
        };
      });
    },

    _renderSubsystemsStatBars() {
      if (!this.elSubsystemsStatBars || !HB.Data.buildEffectiveShipDef) return;
      this._ensureStatBarsDom();

      const hullId = this._getActivePlayerHullId();
      const base = HB.Data.getShipDef(hullId);
      const fid = this.playerFaction || 'treaty';
      const fac = HB.Factions ? HB.Factions.getFaction(fid) : null;
      const facBase = HB.Data.buildEffectiveShipDef(
        hullId,
        HB.Data.DEFAULT_SUBSYSTEMS || { shield: 'standard', engine: 'balanced', armor: 'standard', targeting: 'standard' },
        fid
      );
      const eff = HB.Data.buildEffectiveShipDef(hullId, this.selectedSubsystems, fid);

      if (this.elSubsystemsHullHeading) {
        const fHullName = (fac && fac.shipNames && fac.shipNames[hullId]) || base.name;
        const fTag = fac ? `${fac.shortName} · ` : '';
        this.elSubsystemsHullHeading.textContent = `${fTag}${fHullName.toUpperCase()} SCHEMATIC`;
      }
      if (this.elSubsystemsFitTag && HB.Data.formatSubsystemSummary) {
        const fitSummary = HB.Data.formatSubsystemSummary(this.selectedSubsystems, base, fid);
        this.elSubsystemsFitTag.textContent =
          fitSummary === 'STANDARD FIT' && fac && fac.shortName
            ? `${fac.shortName} SPEC`
            : fitSummary;
      }

      const refTurn = Math.round(facBase.maxTurnRate * HB.Math.RAD_TO_DEG);
      const effTurn = Math.round(eff.maxTurnRate * HB.Math.RAD_TO_DEG);

      const updateBar = (key, curVal, refVal, maxScale, textVal, customDelta) => {
        const ref = this.statBarRefs[key];
        if (!ref) return;
        const diff = curVal - refVal;
        const isBoost = diff > 0.05;
        const isRed = diff < -0.05;

        const pct = HB.Math.clamp((curVal / Math.max(maxScale, 1)) * 100, 6, 100);
        const refPct = HB.Math.clamp((refVal / Math.max(maxScale, 1)) * 100, 6, 100);

        ref.valEl.textContent = textVal;
        ref.valEl.className = `stat-bar-value${isBoost ? ' is-boosted' : isRed ? ' is-reduced' : ''}`;

        if (customDelta !== undefined) {
          ref.deltaEl.textContent = customDelta;
        } else if (isBoost || isRed) {
          const pctDelta = Math.round(((curVal - refVal) / Math.max(refVal, 0.001)) * 100);
          ref.deltaEl.textContent = `${pctDelta > 0 ? '+' : ''}${pctDelta}%`;
        } else {
          ref.deltaEl.textContent = '';
        }
        ref.deltaEl.className = `stat-bar-delta${isBoost ? ' is-boosted' : isRed ? ' is-reduced' : ''}`;

        ref.fillEl.style.width = `${pct.toFixed(1)}%`;
        ref.fillEl.className = `stat-bar-fill${isBoost ? ' is-boosted' : isRed ? ' is-reduced' : ''}`;
        ref.tickEl.style.left = `${refPct.toFixed(1)}%`;
      };

      updateBar('hull', eff.maxHull, facBase.maxHull, base.maxHull * 1.48, `${eff.maxHull} HP`);

      const isShieldFree = base.hasShield === false || !eff.quadShields;
      const shdRef = this.statBarRefs.shields;
      const recRef = this.statBarRefs.recharge;
      if (shdRef && shdRef.rowEl) shdRef.rowEl.classList.toggle('hidden', isShieldFree);
      if (recRef && recRef.rowEl) recRef.rowEl.classList.toggle('hidden', isShieldFree);

      if (!isShieldFree && eff.quadShields && facBase.quadShields && base.quadShields) {
        const bQ = base.quadShields;
        const fQ = facBase.quadShields;
        const eQ = eff.quadShields;
        const baseTot = (bQ.front || 0) + (bQ.left || 0) + (bQ.right || 0) + (bQ.rear || 0);
        const refTot = (fQ.front || 0) + (fQ.left || 0) + (fQ.right || 0) + (fQ.rear || 0);
        const effTot = (eQ.front || 0) + (eQ.left || 0) + (eQ.right || 0) + (eQ.rear || 0);
        updateBar(
          'shields',
          effTot,
          refTot,
          baseTot * 1.42,
          `F ${eQ.front} · S ${eQ.left} · A ${eQ.rear}`
        );
        const baseReg = bQ.rechargePoolPerSec || 28;
        const refReg = fQ.rechargePoolPerSec || 28;
        const effReg = eQ.rechargePoolPerSec || 28;
        const downSec = (eQ.downDuration || 5.0).toFixed(1);
        updateBar(
          'recharge',
          effReg,
          refReg,
          baseReg * 1.48,
          `${this._formatRegenRate(effReg)}/s · ${downSec}s DOWN`
        );
      }

      updateBar(
        'speed',
        eff.maxBoostSpeed,
        facBase.maxBoostSpeed,
        base.maxBoostSpeed * 1.40,
        `${Math.round(eff.maxCruiseSpeed)} / ${Math.round(eff.maxBoostSpeed)} m/s`
      );
      const baseTurnScale = Math.round(base.maxTurnRate * HB.Math.RAD_TO_DEG) * 1.38;
      updateBar('turn', effTurn, refTurn, baseTurnScale, `${effTurn}°/s`);
    },

    _syncSubsystemGroupUI(slotId) {
      const ref = this.subsystemGroupRefs[slotId];
      if (!ref || !HB.Data.SUBSYSTEMS) return;
      const baseShip = HB.Data.getShipDef(this._getActivePlayerHullId());
      const hideShieldSlot = slotId === 'shield' && baseShip && baseShip.hasShield === false;
      const hideTargetingSlot =
        slotId === 'targeting' &&
        baseShip &&
        (baseShip.usesSecondaryCapacitor ||
          baseShip.quadShields ||
          (HB.Data.shipHasTurrets && !HB.Data.shipHasTurrets(baseShip)));
      const hideSlot = Boolean(hideShieldSlot || hideTargetingSlot);
      if (ref.groupCard) {
        ref.groupCard.classList.toggle('hidden', hideSlot);
      }
      if (hideSlot) return;

      const slotDef = HB.Data.SUBSYSTEMS[slotId];
      const fid = this.playerFaction || 'treaty';
      const activeHullId = this._getActivePlayerHullId();
      const facBaseShip = HB.Data.buildEffectiveShipDef
        ? HB.Data.buildEffectiveShipDef(activeHullId, HB.Data.DEFAULT_SUBSYSTEMS, fid)
        : baseShip;
      const selectedId = this.selectedSubsystems[slotId];
      const activeOpt = HB.Data.getSubsystemOption(slotId, selectedId);

      if (ref.labelEl && slotDef) {
        ref.labelEl.textContent = slotDef.label;
      }
      if (ref.optGrid && slotDef) {
        ref.optGrid.setAttribute('aria-label', slotDef.label);
      }
      if (ref.activeTagEl && activeOpt) {
        ref.activeTagEl.textContent = activeOpt.name.toUpperCase();
      }

      let visibleCount = 0;
      ref.cards.forEach((entry) => {
        const optDef = HB.Data.getSubsystemOption(slotId, entry.optionId);
        const allowed =
          !HB.Factions || typeof HB.Factions.isSubsystemAllowedForFaction !== 'function'
            ? !optDef || !optDef.factionId
            : HB.Factions.isSubsystemAllowedForFaction(fid, slotId, entry.optionId);
        entry.btn.classList.toggle('hidden', !allowed);
        if (!allowed) return;
        visibleCount++;

        const isSel = entry.optionId === selectedId;
        entry.btn.classList.toggle('selected', isSel);
        const formatted = HB.Data.formatSubsystemOptionForShip
          ? HB.Data.formatSubsystemOptionForShip(slotId, entry.optionId, facBaseShip)
          : optDef;
        if (formatted) {
          const isTradeoff = entry.optionId !== slotDef.defaultId;
          if (entry.nameEl && optDef && optDef.name) {
            if (optDef.factionBadge) {
              entry.nameEl.innerHTML = `${optDef.name}<span class="sub-faction-pill fac-${optDef.factionId}">${optDef.factionBadge}</span>`;
            } else {
              entry.nameEl.textContent = optDef.name;
            }
          }
          entry.proEl.textContent = formatted.proText;
          entry.conEl.textContent = formatted.conText;
          entry.conEl.classList.toggle('is-tradeoff', isTradeoff);
          entry.btn.title = `${slotDef.label}: ${optDef ? optDef.name : ''} — ${formatted.summary}`;
        }
      });
      if (ref.optGrid) {
        ref.optGrid.classList.toggle('cols-4', visibleCount === 4);
        ref.optGrid.classList.toggle('cols-5', visibleCount >= 5);
      }
    },

    _syncAllSubsystemsUI() {
      if (!HB.Data.SUBSYSTEM_ORDER) return;
      HB.Data.SUBSYSTEM_ORDER.forEach((slotId) => this._syncSubsystemGroupUI(slotId));
      const anyVisibleSubsys = HB.Data.SUBSYSTEM_ORDER.some((slotId) => {
        const ref = this.subsystemGroupRefs && this.subsystemGroupRefs[slotId];
        return Boolean(ref && ref.groupCard && !ref.groupCard.classList.contains('hidden'));
      });
      const subsysCol =
        this.elPickerSubsystems && typeof this.elPickerSubsystems.closest === 'function'
          ? this.elPickerSubsystems.closest('.compact-subsys-col')
          : null;
      if (subsysCol) subsysCol.classList.toggle('hidden', !anyVisibleSubsys);
      const bPreset = document.getElementById('btn-refit-mode-preset');
      if (bPreset) {
        bPreset.textContent = anyVisibleSubsys ? 'PRESETS & FIRE CONTROL' : 'LOADOUT PRESETS';
      }
      this._renderSubsystemsStatBars();
      this.redrawSubsystemsSchematic();
      this._renderMissionReadiness();
    },

    _getWarshipPresetsMap(hullId) {
      if (hullId === 'cruiser_mk1') return HB.Data.CRUISER_PRESETS;
      if (hullId === 'destroyer_mk1') return HB.Data.DESTROYER_PRESETS;
      if (hullId === 'frigate_mk1') return HB.Data.FRIGATE_PRESETS;
      if (hullId === 'bomber_mk1') return HB.Data.BOMBER_PRESETS;
      return HB.Data.CORVETTE_PRESETS;
    },

    _getWarshipPresetId(hullId) {
      if (hullId === 'cruiser_mk1') return this.cruiserPreset;
      if (hullId === 'destroyer_mk1') return this.destroyerPreset;
      if (hullId === 'frigate_mk1') return this.frigatePreset;
      if (hullId === 'bomber_mk1') return this.bomberPreset;
      return this.corvettePreset;
    },

    _cloneWarshipPresetMounts(hullId, presetId) {
      if (hullId === 'cruiser_mk1') return HB.Data.cloneCruiserPresetMounts(presetId);
      if (hullId === 'destroyer_mk1') return HB.Data.cloneDestroyerPresetMounts(presetId);
      if (hullId === 'frigate_mk1') return HB.Data.cloneFrigatePresetMounts(presetId);
      if (hullId === 'bomber_mk1') return HB.Data.cloneBomberPresetMounts(presetId);
      return HB.Data.cloneCorvettePresetMounts(presetId);
    },

    _setWarshipPresetState(hullId, presetId, mounts) {
      if (hullId === 'cruiser_mk1') {
        this.cruiserPreset = presetId;
        if (mounts) this.cruiserMounts = mounts;
      } else if (hullId === 'destroyer_mk1') {
        this.destroyerPreset = presetId;
        if (mounts) this.destroyerMounts = mounts;
      } else if (hullId === 'frigate_mk1') {
        this.frigatePreset = presetId;
        if (mounts) this.frigateMounts = mounts;
      } else if (hullId === 'bomber_mk1') {
        this.bomberPreset = presetId;
        if (mounts) this.bomberMounts = mounts;
      } else {
        this.corvettePreset = presetId;
        if (mounts) this.corvetteMounts = mounts;
      }
    },

    _emitWarshipMountsUpdate(hullId, mounts, presetId) {
      const cb =
        hullId === 'cruiser_mk1'
          ? this.callbacks.onUpdateCruiserMounts
          : hullId === 'destroyer_mk1'
            ? this.callbacks.onUpdateDestroyerMounts
            : hullId === 'frigate_mk1'
              ? this.callbacks.onUpdateFrigateMounts
              : hullId === 'bomber_mk1'
                ? this.callbacks.onUpdateBomberMounts
                : this.callbacks.onUpdateCorvetteMounts;
      if (cb) cb(mounts, presetId);
    },

    /** Populate the Warship Preset <select> dropdowns on Tab 1 and Tab 2 */
    _renderWarshipPresetSelects(hullId) {
      const presetsMap = this._getWarshipPresetsMap(hullId);
      const activePresetId = this._getWarshipPresetId(hullId);
      const presetIds = presetsMap ? Object.keys(presetsMap) : [];

      const populate = (selectEl) => {
        if (!selectEl) return;
        selectEl.innerHTML = '';
        presetIds.forEach((pId) => {
          const opt = document.createElement('option');
          opt.value = pId;
          opt.textContent = presetsMap[pId].label;
          selectEl.appendChild(opt);
        });
        if (activePresetId === 'custom') {
          const cOpt = document.createElement('option');
          cOpt.value = 'custom';
          cOpt.textContent = 'CUSTOM REFIT';
          selectEl.appendChild(cOpt);
        }
        selectEl.value = activePresetId || presetIds[0] || '';
      };

      populate(this.elCorvettePresetSelect);
    },

    _applyWarshipPreset(presetId) {
      const hullId = this._getActivePlayerHullId();
      if (!this._isWarshipHull(hullId) || presetId === 'custom') return;
      const presetsMap = this._getWarshipPresetsMap(hullId);
      const preset = presetsMap && presetsMap[presetId];
      if (!preset) return;

      this._setWarshipPresetState(hullId, presetId, this._cloneWarshipPresetMounts(hullId, presetId));

      if (preset.subsystems) {
        this.selectedSubsystems = HB.Data.normalizeSubsystems(preset.subsystems);
        this._syncAllSubsystemsUI();
        if (this.callbacks.onPickSubsystem) {
          this.callbacks.onPickSubsystem('preset', presetId, Object.assign({}, this.selectedSubsystems));
        }
      }

      this._renderWarshipPresetSelects(hullId);
      this._renderMountInspector();
      this.redrawAllBlueprints();
      this._renderMissionReadiness();

      this._emitWarshipMountsUpdate(hullId, this._cloneWarshipPresetMounts(hullId, presetId), presetId);
    },

    syncForceConfig(forceCfg) {
      if (!forceCfg) return;
      if (forceCfg.playerShipClass) {
        this.playerShipClass = this._normalizeShipClass(forceCfg.playerShipClass);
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
        this.enemyFleet = normalizeFleetMap(forceCfg.enemyFleet, ENEMY_FLEET_MAX, true, 'corvette_mk1');
      } else if (forceCfg.enemyShipClass || forceCfg.enemyCount !== undefined) {
        const cls = this._normalizeShipClass(
          forceCfg.enemyShipClass || getPrimaryEnemyClass(this.enemyFleet)
        );
        const cnt = forceCfg.enemyCount !== undefined ? forceCfg.enemyCount : sumFleetMap(this.enemyFleet) || 1;
        const map = makeFleet();
        map[cls] = cnt;
        this.enemyFleet = normalizeFleetMap(map, ENEMY_FLEET_MAX, true, cls);
      }
      this.matchupMode = this._resolveMatchingPresetId(false) || 'custom';
      this._syncMatchupModeUI();
    },

    _notifyForceChanged() {
      this.playerShipClass = this._normalizeShipClass(this.playerShipClass);
      this.allyFleet = normalizeFleetMap(this.allyFleet, ALLY_FLEET_MAX, false);
      this.enemyFleet = normalizeFleetMap(this.enemyFleet, ENEMY_FLEET_MAX, true, 'corvette_mk1');
      this.matchupMode = this._resolveMatchingPresetId(false) || 'custom';

      this._syncMatchupModeUI();

      if (this.callbacks.onUpdateForceConfig) {
        this.callbacks.onUpdateForceConfig({
          playerShipClass: this.playerShipClass,
          allyFleet: Object.assign({}, this.allyFleet),
          enemyFleet: Object.assign({}, this.enemyFleet),
          matchupMode: this.matchupMode
        });
      } else if (this.callbacks.onPickMatchup && this.matchupMode !== 'custom') {
        this.callbacks.onPickMatchup(this.matchupMode);
      }
    },

    _syncForceBuilderUI() {
      this.allyFleet = normalizeFleetMap(this.allyFleet, ALLY_FLEET_MAX, false);
      this.enemyFleet = normalizeFleetMap(this.enemyFleet, ENEMY_FLEET_MAX, true, 'corvette_mk1');
      const activeQuickPreset = this._resolveMatchingPresetId(true);
      const isConvoy = this.gameMode === 'convoy';
      const activeHull = this._getActivePlayerHullId();

      if (this.elPickerPlayerHull) {
        const cards = this.elPickerPlayerHull.querySelectorAll('.flagship-pill, .ship-class-card');
        cards.forEach((card) => {
          card.classList.toggle('selected', card.dataset.hull === activeHull);
        });
      }

      if (this.elPilotingHullSub) {
        const pFac = HB.Factions && HB.Factions.getFaction ? HB.Factions.getFaction(this.playerFaction || 'treaty') : null;
        const facHullName = pFac && pFac.shipNames && pFac.shipNames[activeHull];
        const hDef = HB.Data && HB.Data.getShipDef ? HB.Data.getShipDef(activeHull) : null;
        const mCount = (hDef && hDef.mounts && hDef.mounts.length) || 2;
        const meta =
          activeHull === 'cruiser_mk1'
            ? `${facHullName || 'Sovereign'} · Capital · ${mCount} Mounts`
            : activeHull === 'destroyer_mk1'
              ? `${facHullName || 'Valkyrie'} · Hunter · ${mCount} Mounts`
              : activeHull === 'frigate_mk1'
                ? `${facHullName || 'Aegis'} · Heavy · ${mCount} Mounts`
                : activeHull === 'corvette_mk1'
                  ? `${facHullName || 'Vanguard'} · Medium · ${mCount} Mounts`
                  : activeHull === 'bomber_mk1'
                    ? `${facHullName || 'Harrier'} · Strike · ${mCount} Mounts`
                    : `${facHullName || 'Kestrel'} · Light · ${mCount} Mounts`;
        this.elPilotingHullSub.textContent = meta;
      }

      const playstyleEl = document.getElementById('piloting-playstyle-strip');
      if (playstyleEl) {
        playstyleEl.textContent =
          activeHull === 'cruiser_mk1'
            ? '4× Large Broadsides (LMB) · Capital Special (RMB) · 6× Linked Secondary/PD Bank (MMB/Space)'
            : activeHull === 'destroyer_mk1'
              ? '3× Front Prow Batteries (LMB) · 2× Tactical Pods (RMB) · 2× Linked Secondary/PD Bank (MMB/Space)'
              : activeHull === 'frigate_mk1'
                ? '2× Front Main Batteries (LMB) · 2× Tactical Pods (RMB) · 2× Linked Secondary/PD Bank (MMB/Space)'
                : activeHull === 'corvette_mk1'
                  ? '2× Small Prow Guns (LMB) · 2× Small Ordnance Pods (RMB) · 4-Quadrant Shields'
                  : activeHull === 'bomber_mk1'
                    ? 'Heavy Strike Craft · Small Nose Gun (LMB) · Medium Strike Bay (RMB) · No Shields'
                    : 'Agile dogfighter · Anti-Fighter Gun (LMB) · Strike Ordnance (RMB) · No Shields';
      }

      const allyTotalExtra = sumFleetMap(this.allyFleet);
      const enemyTotal = sumFleetMap(this.enemyFleet);

      // Sync Allied Fleet Steppers
      if (this.elPickerAllyFleet) {
        const rows = this.elPickerAllyFleet.querySelectorAll('.fleet-stepper-row');
        rows.forEach((row) => {
          const hull = row.dataset.hull;
          const cnt = this.allyFleet[hull] || 0;
          const maxVal = ALLY_FLEET_MAX[hull] || 0;
          row.classList.toggle('is-active', cnt > 0);
          const valEl = row.querySelector('.stepper-val');
          if (valEl) valEl.textContent = String(cnt);
          const decBtn = row.querySelector('.stepper-dec');
          const incBtn = row.querySelector('.stepper-inc');
          if (decBtn) decBtn.disabled = cnt <= 0;
          if (incBtn) incBtn.disabled = cnt >= maxVal;
        });
      }

      // Sync Enemy Fleet Steppers (Guardrail: total enemy count ALWAYS >= 1)
      if (this.elPickerEnemyFleet) {
        const rows = this.elPickerEnemyFleet.querySelectorAll('.fleet-stepper-row');
        rows.forEach((row) => {
          const hull = row.dataset.hull;
          const cnt = this.enemyFleet[hull] || 0;
          const maxVal = ENEMY_FLEET_MAX[hull] || 0;
          row.classList.toggle('is-active', cnt > 0);
          const valEl = row.querySelector('.stepper-val');
          if (valEl) valEl.textContent = String(cnt);
          const decBtn = row.querySelector('.stepper-dec');
          const incBtn = row.querySelector('.stepper-inc');
          if (decBtn) decBtn.disabled = cnt <= 0 || (enemyTotal <= 1 && cnt === 1);
          if (incBtn) incBtn.disabled = cnt >= maxVal;
        });
      }

      if (this.elBtnResetAllies) {
        this.elBtnResetAllies.classList.toggle('hidden', allyTotalExtra <= 0);
      }

      const isSiege = this.gameMode === 'siege';
      const isSiegeOffense = isSiege && this.siegeSide === 'offense';
      const isSurvival = this.gameMode === 'survival';

      if (this.elYourForceCountBadge) {
        const allyTxt =
          allyTotalExtra <= 0 ? 'SOLO' : formatFleetBadgeText(this.allyFleet, true, 'SOLO');
        this.elYourForceCountBadge.textContent =
          isConvoy && this.convoySide !== 'raid'
            ? `${allyTxt} · 3 CVY`
            : isSiege && !isSiegeOffense
              ? `${allyTxt} · BASTION`
              : allyTxt;
        this.elYourForceCountBadge.title = this.elYourForceCountBadge.textContent;
      }

      if (this.elEnemyForceCountBadge) {
        const enemyTxt = formatFleetBadgeText(this.enemyFleet, false, '1 FIGHTER');
        const badgeText = isSurvival
          ? this.survivalMode === 'endless'
            ? 'ENDLESS WAVES'
            : '5 WAVES'
          : isConvoy && this.convoySide === 'raid'
            ? `${enemyTxt} · 3 CVY`
            : isSiege && isSiegeOffense
              ? `${enemyTxt} · BASTION`
              : enemyTxt;
        this.elEnemyForceCountBadge.textContent = badgeText;
        this.elEnemyForceCountBadge.title = badgeText;
      }
    },

    _syncEnemyPresetDropdown() {
      if (!this.elSelectEnemyPreset) return;
      const enemyKind = this._getEnemyForceKind();

      if (this.elEnemyPresetLabel) {
        this.elEnemyPresetLabel.textContent =
          enemyKind === 'cruiser'
            ? 'ENEMY CRUISER FIT'
            : enemyKind === 'destroyer'
              ? 'ENEMY DESTROYER FIT'
              : enemyKind === 'frigate'
                ? 'ENEMY FRIGATE FIT'
                : enemyKind === 'corvette'
                  ? 'ENEMY CORVETTE FIT'
                  : enemyKind === 'bomber'
                    ? 'ENEMY BOMBER FIT'
                    : 'ENEMY FIGHTER FIT';
      }

      const opts =
        enemyKind === 'cruiser'
          ? ENEMY_CRUISER_PRESET_OPTIONS
          : enemyKind === 'destroyer'
            ? ENEMY_DESTROYER_PRESET_OPTIONS
            : enemyKind === 'frigate'
              ? ENEMY_FRIGATE_PRESET_OPTIONS
              : enemyKind === 'corvette'
                ? ENEMY_CORVETTE_PRESET_OPTIONS
                : enemyKind === 'bomber'
                  ? ENEMY_BOMBER_PRESET_OPTIONS
                  : ENEMY_FIGHTER_PRESET_OPTIONS;
      const currentVal =
        enemyKind === 'cruiser'
          ? this.enemyCruiserPreset
          : enemyKind === 'destroyer'
            ? this.enemyDestroyerPreset
            : enemyKind === 'frigate'
              ? this.enemyFrigatePreset
              : enemyKind === 'corvette'
                ? this.enemyCorvettePreset
                : enemyKind === 'bomber'
                  ? this.enemyBomberPreset || 'random'
                  : this.enemyPreset;

      this.elSelectEnemyPreset.innerHTML = '';
      opts.forEach((item) => {
        const opt = document.createElement('option');
        opt.value = item.value;
        opt.textContent = item.label;
        this.elSelectEnemyPreset.appendChild(opt);
      });
      this.elSelectEnemyPreset.value = currentVal || 'random';
    },

    /** Render live top-down scaled Order-of-Battle silhouettes & Fleet Power tug-of-war meter */
    _renderFleetMatchupVisual() {
      const isConvoy = this.gameMode === 'convoy';
      const isRaid = isConvoy && this.convoySide === 'raid';
      const isSiege = this.gameMode === 'siege';
      const isSiegeOffense = isSiege && this.siegeSide === 'offense';
      const isSurvival = this.gameMode === 'survival';
      const isBrutal = this.survivalIntensity === 'brutal';
      const hullId = this._getActivePlayerHullId();
      const powerOf = (h) =>
        h === 'cruiser_mk1'
          ? 27
          : h === 'destroyer_mk1'
            ? 18
            : h === 'siege_bastion_mk1'
              ? 9
              : h === 'frigate_mk1'
                ? 9
                : h === 'corvette_mk1'
                  ? 3
                  : h === 'bomber_mk1'
                    ? 2
                    : h === 'fighter_mk1'
                      ? 1
                      : 0;

      // Build concrete visual rosters from live YOUR FLEET & ENEMY FLEET (+ Convoy Freighters / Siege Bastion / Wave 1)
      const leftShips = [{ kind: hullId, isPlayer: true }];
      const rightShips = [];

      if (isConvoy && !isRaid) {
        leftShips.push({ kind: 'freighter_mk1' }, { kind: 'freighter_mk1' }, { kind: 'freighter_mk1' });
      }
      if (isSiege && !isSiegeOffense) {
        leftShips.push({ kind: 'siege_bastion_mk1' });
      }
      for (let i = 0; i < (this.allyFleet.cruiser_mk1 || 0); i++) leftShips.push({ kind: 'cruiser_mk1' });
      for (let i = 0; i < (this.allyFleet.destroyer_mk1 || 0); i++) leftShips.push({ kind: 'destroyer_mk1' });
      for (let i = 0; i < (this.allyFleet.frigate_mk1 || 0); i++) leftShips.push({ kind: 'frigate_mk1' });
      for (let i = 0; i < (this.allyFleet.corvette_mk1 || 0); i++) leftShips.push({ kind: 'corvette_mk1' });
      for (let i = 0; i < (this.allyFleet.bomber_mk1 || 0); i++) leftShips.push({ kind: 'bomber_mk1' });
      for (let i = 0; i < (this.allyFleet.fighter_mk1 || 0); i++) leftShips.push({ kind: 'fighter_mk1' });

      if (isSurvival) {
        // Preview Wave 1 hostiles (escalates every wave!)
        rightShips.push({ kind: 'fighter_mk1' }, { kind: 'fighter_mk1' });
        if (isBrutal) rightShips.push({ kind: 'fighter_mk1' });
      } else {
        if (isConvoy && isRaid) {
          rightShips.push({ kind: 'freighter_mk1' }, { kind: 'freighter_mk1' }, { kind: 'freighter_mk1' });
        }
        if (isSiege && isSiegeOffense) {
          rightShips.push({ kind: 'siege_bastion_mk1' });
        }
        for (let i = 0; i < (this.enemyFleet.cruiser_mk1 || 0); i++) rightShips.push({ kind: 'cruiser_mk1' });
        for (let i = 0; i < (this.enemyFleet.destroyer_mk1 || 0); i++) rightShips.push({ kind: 'destroyer_mk1' });
        for (let i = 0; i < (this.enemyFleet.frigate_mk1 || 0); i++) rightShips.push({ kind: 'frigate_mk1' });
        for (let i = 0; i < (this.enemyFleet.corvette_mk1 || 0); i++) rightShips.push({ kind: 'corvette_mk1' });
        for (let i = 0; i < (this.enemyFleet.bomber_mk1 || 0); i++) rightShips.push({ kind: 'bomber_mk1' });
        for (let i = 0; i < (this.enemyFleet.fighter_mk1 || 0); i++) rightShips.push({ kind: 'fighter_mk1' });
      }

      const allyPower = leftShips.reduce((s, sh) => s + powerOf(sh.kind), 0);
      const enemyPower = Math.max(1, rightShips.reduce((s, sh) => s + powerOf(sh.kind), 0));
      const totalPower = Math.max(1, allyPower + enemyPower);
      const allyPct = Math.round((allyPower / totalPower) * 100);
      const enemyPct = 100 - allyPct;

      if (this.elPowerLabelAlly) {
        this.elPowerLabelAlly.textContent = `YOUR POWER · ${allyPower}`;
      }
      if (this.elPowerLabelEnemy) {
        this.elPowerLabelEnemy.textContent = isSurvival
          ? `W1 POWER · ${enemyPower}+`
          : `${enemyPower} · ENEMY POWER`;
      }
      if (this.elPowerLabelRatio) {
        this.elPowerLabelRatio.textContent = isConvoy
          ? isRaid
            ? `${allyPct}% vs ${enemyPct}% · 3 TARGETS`
            : `${allyPct}% vs ${enemyPct}% · DEFEND 3`
          : isSiege
            ? isSiegeOffense
              ? `${allyPct}% vs ${enemyPct}% · ASSAULT BASTION`
              : `${allyPct}% vs ${enemyPct}% · DEFEND BASTION`
            : isSurvival
              ? this.survivalMode === 'endless'
                ? 'WAVE 1 → ∞ · +50% HULL RESUPPLY'
                : 'WAVE 1 → 5 · +50% HULL RESUPPLY'
              : `${allyPct}% vs ${enemyPct}%`;
      }
      if (this.elFleetPowerFillAlly) {
        this.elFleetPowerFillAlly.style.width = `${HB.Math.clamp(allyPct, 6, 94)}%`;
      }
      if (this.elMatchupBalancePill) {
        if (isSurvival) {
          const isEnd = this.survivalMode === 'endless';
          this.elMatchupBalancePill.textContent = isBrutal
            ? isEnd
              ? 'BRUTAL ENDLESS'
              : 'BRUTAL 5-WAVE'
            : isEnd
              ? 'ENDLESS WAVES'
              : '5-WAVE GAUNTLET';
          this.elMatchupBalancePill.className = `matchup-balance-pill ${isBrutal ? 'balance-extreme' : 'balance-hard'}`;
        } else {
          const ratio = allyPower / enemyPower;
          let label = 'EVEN MATCHUP';
          let cls = 'balance-even';
          if (ratio >= 1.45) {
            label = 'STRONG ADVANTAGE';
            cls = 'balance-favored';
          } else if (ratio >= 1.15) {
            label = 'SLIGHT EDGE';
            cls = 'balance-favored';
          } else if (ratio <= 0.45) {
            label = 'EXTREME ODDS';
            cls = 'balance-extreme';
          } else if (ratio <= 0.78) {
            label = 'OUTGUNNED';
            cls = 'balance-hard';
          }
          this.elMatchupBalancePill.textContent = label;
          this.elMatchupBalancePill.className = `matchup-balance-pill ${cls}`;
        }
      }

      const canvas = this.elFleetMatchupCanvas;
      if (!canvas) return;
      const hi = ensureHiDPICanvas(canvas, 1040, 76);
      const ctx = hi.ctx;
      if (!ctx) return;
      const w = hi.w;
      const h = hi.h;

      ctx.clearRect(0, 0, w, h);

      // 1984 OVA deep-indigo star-chart banner backdrop with cobalt & vermilion faction washes
      const baseBg = ctx.createLinearGradient(0, 0, w, 0);
      baseBg.addColorStop(0, 'rgba(9, 20, 42, 0.92)');
      baseBg.addColorStop(0.5, 'rgba(7, 11, 24, 0.94)');
      baseBg.addColorStop(1, 'rgba(34, 12, 20, 0.92)');
      ctx.fillStyle = baseBg;
      ctx.fillRect(0, 0, w, h);

      const gLeft = ctx.createRadialGradient(w * 0.22, h * 0.5, 10, w * 0.22, h * 0.5, w * 0.34);
      gLeft.addColorStop(0, 'rgba(56, 189, 248, 0.16)');
      gLeft.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = gLeft;
      ctx.fillRect(0, 0, w * 0.5, h);

      const gRight = ctx.createRadialGradient(w * 0.78, h * 0.5, 10, w * 0.78, h * 0.5, w * 0.34);
      gRight.addColorStop(0, 'rgba(239, 68, 68, 0.16)');
      gRight.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = gRight;
      ctx.fillRect(w * 0.5, 0, w * 0.5, h);

      // Subtle deterministic anime starfield specks & 4-point hero glints
      ctx.fillStyle = 'rgba(220, 236, 255, 0.32)';
      for (let s = 0; s < 28; s++) {
        const sx = ((s * 173 + 41) % 997) / 997 * w;
        const sy = ((s * 97 + 19) % 101) / 101 * h;
        if (s % 7 === 0) {
          ctx.strokeStyle = 'rgba(224, 242, 254, 0.45)';
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.moveTo(sx - 3.2, sy);
          ctx.lineTo(sx + 3.2, sy);
          ctx.moveTo(sx, sy - 3.2);
          ctx.lineTo(sx, sy + 3.2);
          ctx.stroke();
        } else {
          ctx.fillRect(sx, sy, 1.3, 1.3);
        }
      }

      // Fine tactical grid
      ctx.strokeStyle = 'rgba(148, 175, 206, 0.065)';
      ctx.lineWidth = 1;
      for (let gx = 28; gx < w; gx += 28) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      for (let gy = 24; gy < h; gy += 24) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }

      // Center VS divider
      ctx.save();
      ctx.strokeStyle = 'rgba(148, 175, 206, 0.24)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(w * 0.5, 8);
      ctx.lineTo(w * 0.5, h - 8);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#090f1d';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, 13.5, 0, HB.Math.TWO_PI);
      ctx.fill();
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.48)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = '#e2edf8';
      ctx.font = HB.Draw.monoFont(800, 9.5);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('VS', w * 0.5, h * 0.5 + 0.5);
      ctx.restore();

      // Draw one true-scale 1984 OVA ship sprite (or hand-inked cel Bastion) facing +X (dir===1) or -X (dir===-1)
      const drawMiniShip = (x, y, kind, dir, colors, isPlayer, isLeft) => {
        const fid = isLeft ? this.playerFaction || 'treaty' : this.enemyFaction || 'concord';
        const variant =
          fid === 'treaty'
            ? isLeft
              ? isPlayer
                ? 'ally'
                : 'wing'
              : 'treaty'
            : fid;
        const previewSpr =
          kind !== 'siege_bastion_mk1' && HB.Sprites && HB.Sprites.getPreviewSprite
            ? HB.Sprites.getPreviewSprite(kind, variant)
            : null;

        ctx.save();
        ctx.translate(x, y);
        if (dir < 0) ctx.scale(-1, 1);

        if (previewSpr) {
          const drawPx =
            kind === 'cruiser_mk1'
              ? 74
              : kind === 'destroyer_mk1'
                ? 54
                : kind === 'frigate_mk1'
                  ? 42
                  : kind === 'freighter_mk1'
                    ? 34
                    : kind === 'corvette_mk1'
                      ? 26
                      : kind === 'bomber_mk1'
                        ? 19
                        : 13;

          // Subtle faction backlight under player flagship
          if (isPlayer) {
            HB.Draw.glow(
              ctx,
              0,
              0,
              2,
              drawPx * 0.55,
              [
                [0, 'rgba(56, 189, 248, 0.34)'],
                [1, 'rgba(56, 189, 248, 0)']
              ]
            );
          }

          const dpr = hi.dpr;
          const mipImg =
            (HB.Sprites &&
              HB.Sprites.getMipImage &&
              HB.Sprites.getMipImage(previewSpr.key, drawPx * dpr)) ||
            previewSpr.img;
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(mipImg, -drawPx * 0.5, -drawPx * 0.5, drawPx, drawPx);
        } else if (kind === 'siege_bastion_mk1') {
          // 1984 OVA Hand-Inked Cel Octagonal Fortress Bastion with dual opposing shield arcs
          const ink = INK;
          const lit = isLeft ? '#e2eaf3' : '#4a505d';
          const shade = isLeft ? '#7b94b2' : '#262b35';
          const trim = isLeft ? '#2563eb' : '#dc2626';
          const shield = isLeft ? '#38bdf8' : '#fb7145';
          const r = 16.5;

          ctx.beginPath();
          for (let k = 0; k < 8; k++) {
            const a = (k / 8) * HB.Math.TWO_PI + Math.PI / 8;
            const px = Math.cos(a) * r;
            const py = Math.sin(a) * r;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fillStyle = lit;
          ctx.fill();
          ctx.save();
          ctx.clip();
          ctx.fillStyle = shade;
          ctx.fillRect(-r, 1, r * 2, r);
          ctx.restore();
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.8;
          ctx.stroke();

          // Shield emitter boom + reactor lens
          ctx.fillStyle = lit;
          ctx.fillRect(-17.5, -4, 35, 8);
          ctx.strokeRect(-17.5, -4, 35, 8);
          ctx.fillStyle = trim;
          ctx.fillRect(-15, -3.5, 5, 7);
          ctx.fillRect(10, -3.5, 5, 7);

          ctx.fillStyle = shield;
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(0, 0, 5.2, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.stroke();

          // Opposing dual spinning shield arcs
          ctx.strokeStyle = shield;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(0, 0, 21.5, -0.82, 0.82);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(0, 0, 21.5, Math.PI - 0.82, Math.PI + 0.82);
          ctx.stroke();
        } else {
          // Graceful vector fallback while sprites decode
          ctx.fillStyle = colors.fill;
          ctx.strokeStyle = colors.stroke;
          ctx.lineWidth = isPlayer ? 1.65 : 1.3;
          ctx.beginPath();
          if (kind === 'cruiser_mk1') {
            ctx.moveTo(34, 0);
            ctx.lineTo(20, -10);
            ctx.lineTo(4, -17);
            ctx.lineTo(-16, -18);
            ctx.lineTo(-30, -13);
            ctx.lineTo(-34, -7);
            ctx.lineTo(-30, 0);
            ctx.lineTo(-34, 7);
            ctx.lineTo(-30, 13);
            ctx.lineTo(-16, 18);
            ctx.lineTo(4, 17);
            ctx.lineTo(20, 10);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          } else if (kind === 'destroyer_mk1') {
            ctx.moveTo(30, 0);
            ctx.lineTo(14, -7);
            ctx.lineTo(-6, -13);
            ctx.lineTo(-24, -10);
            ctx.lineTo(-28, -5);
            ctx.lineTo(-23, 0);
            ctx.lineTo(-28, 5);
            ctx.lineTo(-24, 10);
            ctx.lineTo(-6, 13);
            ctx.lineTo(14, 7);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          } else if (kind === 'frigate_mk1') {
            ctx.moveTo(26, 0);
            ctx.lineTo(14, -9);
            ctx.lineTo(-4, -14);
            ctx.lineTo(-22, -11);
            ctx.lineTo(-26, -5);
            ctx.lineTo(-23, 0);
            ctx.lineTo(-26, 5);
            ctx.lineTo(-22, 11);
            ctx.lineTo(-4, 14);
            ctx.lineTo(14, 9);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          } else if (kind === 'corvette_mk1') {
            ctx.moveTo(18, 0);
            ctx.lineTo(9, -6);
            ctx.lineTo(-5, -10);
            ctx.lineTo(-16, -7);
            ctx.lineTo(-13, 0);
            ctx.lineTo(-16, 7);
            ctx.lineTo(-5, 10);
            ctx.lineTo(9, 6);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          } else if (kind === 'freighter_mk1') {
            ctx.fillStyle = '#334155';
            ctx.strokeStyle = '#f4b942';
            ctx.rect(-13, -6.5, 24, 13);
            ctx.fill();
            ctx.stroke();
          } else {
            ctx.moveTo(10, 0);
            ctx.lineTo(-7, -7);
            ctx.lineTo(-4, 0);
            ctx.lineTo(-7, 7);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }
        }
        ctx.restore();

        if (isPlayer) {
          ctx.save();
          ctx.fillStyle = '#7dd3fc';
          ctx.font = HB.Draw.monoFont(800, 8.5);
          ctx.textAlign = 'center';
          const yOff =
            kind === 'cruiser_mk1'
              ? 28
              : kind === 'destroyer_mk1'
                ? 25
                : kind === 'frigate_mk1'
                  ? 24
                  : kind === 'corvette_mk1'
                    ? 20
                    : 16;
          ctx.fillText('YOU', x, Math.min(h - 4, y + yOff));
          ctx.restore();
        } else if (kind === 'siege_bastion_mk1') {
          ctx.save();
          ctx.fillStyle = isLeft ? '#7dd3fc' : '#fca5a5';
          ctx.font = HB.Draw.monoFont(800, 8);
          ctx.textAlign = 'center';
          ctx.fillText('BASTION', x, Math.min(h - 4, y + 26));
          ctx.restore();
        }
      };

      // Lay out a fleet into clean tiered echelons (Cruisers/Destroyers/Bastion/Frigates rear, Corvettes/Freighters mid, Fighters vanguard)
      const layoutFleet = (ships, isLeft) => {
        const dir = isLeft ? 1 : -1;
        const heavies = ships.filter(
          (s) =>
            s.kind === 'cruiser_mk1' ||
            s.kind === 'destroyer_mk1' ||
            s.kind === 'siege_bastion_mk1' ||
            s.kind === 'frigate_mk1'
        );
        const mids = ships.filter((s) => s.kind === 'corvette_mk1' || s.kind === 'freighter_mk1');
        const fighters = ships.filter((s) => s.kind === 'fighter_mk1' || s.kind === 'bomber_mk1');
        const tiers = [];
        if (heavies.length) tiers.push(heavies);
        if (mids.length) tiers.push(mids);
        if (fighters.length) tiers.push(fighters);

        const padOuter = 44;
        const padCenter = 48;
        const halfW = w * 0.5;
        const spanX = halfW - padOuter - padCenter;
        const nTiers = tiers.length;

        tiers.forEach((tierShips, tIdx) => {
          const frac = nTiers === 1 ? 0.56 : tIdx / (nTiers - 1);
          const x = isLeft
            ? padOuter + frac * spanX
            : w - padOuter - frac * spanX;
          const count = tierShips.length;
          const usableH = h - 28;
          tierShips.forEach((sh, i) => {
            const y =
              count === 1
                ? h * 0.5
                : 18 + (usableH * i) / Math.max(1, count - 1);
            const stagger = count > 2 && i % 2 === 1 ? -12 * dir : 0;
            const palette = isLeft
              ? sh.isPlayer
                ? { fill: '#225978', stroke: '#6ee2ff', accent: '#7ceaff' }
                : sh.kind === 'siege_bastion_mk1'
                  ? { fill: '#1b3e5c', stroke: '#4cc9f0', accent: '#52e5b7' }
                  : { fill: '#1c4d57', stroke: '#52e5b7', accent: '#7cf2ce' }
              : sh.kind === 'siege_bastion_mk1'
                ? { fill: '#4f1e24', stroke: '#ff7043', accent: '#ef5350' }
                : { fill: '#5b2626', stroke: '#ff7b5c', accent: '#ffa185' };
            drawMiniShip(x + stagger, y, sh.kind, dir, palette, Boolean(sh.isPlayer), isLeft);
          });
        });
      };

      layoutFleet(leftShips, true);
      layoutFleet(rightShips, false);
    },

    _syncMatchupModeUI() {
      const isConvoy = this.gameMode === 'convoy';
      const isSiege = this.gameMode === 'siege';
      const isSiegeOffense = isSiege && this.siegeSide === 'offense';
      const isSurvival = this.gameMode === 'survival';
      const isBrutal = this.survivalIntensity === 'brutal';
      const hullId = this._getActivePlayerHullId();
      const isWarship = this._isWarshipHull(hullId);
      const isFrigate = hullId === 'frigate_mk1';

      if (this.elPickerMissionType) {
        const cards = this.elPickerMissionType.querySelectorAll('.mode-card');
        cards.forEach((c) => c.classList.toggle('selected', c.dataset.mission === this.gameMode));
      }
      if (this.elPickerConvoySide) {
        const btns = this.elPickerConvoySide.querySelectorAll('.seg-btn, .convoy-card');
        btns.forEach((b) => b.classList.toggle('selected', b.dataset.convoySide === this.convoySide));
      }
      if (this.elConvoyRouteStrip) {
        this.elConvoyRouteStrip.classList.toggle('hidden', !isConvoy);
      }
      if (this.elSiegeOptionsStrip) {
        this.elSiegeOptionsStrip.classList.toggle('hidden', !isSiege);
      }
      if (this.elPickerSiegeSide) {
        const btns = this.elPickerSiegeSide.querySelectorAll('.seg-btn');
        btns.forEach((b) => b.classList.toggle('selected', b.dataset.siegeSide === this.siegeSide));
      }
      if (this.elPickerSiegeDuration) {
        const btns = this.elPickerSiegeDuration.querySelectorAll('.seg-btn');
        btns.forEach((b) =>
          b.classList.toggle('selected', b.dataset.siegeDuration === this.siegeDuration)
        );
      }
      if (this.elSurvivalOptionsStrip) {
        this.elSurvivalOptionsStrip.classList.toggle('hidden', !isSurvival);
      }
      if (this.elPickerSurvivalMode) {
        const btns = this.elPickerSurvivalMode.querySelectorAll('.seg-btn');
        btns.forEach((b) =>
          b.classList.toggle('selected', b.dataset.survivalMode === this.survivalMode)
        );
      }
      if (this.elPickerSurvivalIntensity) {
        const btns = this.elPickerSurvivalIntensity.querySelectorAll('.seg-btn');
        btns.forEach((b) =>
          b.classList.toggle('selected', b.dataset.survivalIntensity === this.survivalIntensity)
        );
      }
      if (this.elSkirmishAllySection) this.elSkirmishAllySection.classList.remove('hidden');
      if (this.elConvoyAllyRoster) this.elConvoyAllyRoster.classList.add('hidden');
      if (this.elSkirmishEnemySection) {
        this.elSkirmishEnemySection.classList.toggle('hidden', isSurvival);
      }
      if (this.elConvoyEnemyRoster) {
        this.elConvoyEnemyRoster.classList.toggle('hidden', !isSurvival);
        if (isSurvival) {
          const w1 = isBrutal ? '3 Fighters' : '2 Fighters';
          const w3 = isBrutal ? '3 Fighters + 2 Corvettes' : '2 Fighters + 1 Corvette';
          const w5 = isBrutal ? '2 Fighters + 1 Corv + 1 Frigate' : '2 Fighters + 1 Frigate';
          const tail =
            this.survivalMode === 'endless'
              ? 'Wave 6+: Endless scaling fleets · +50% Hull Resupply between waves'
              : 'Clear Wave 5 to win · +50% Hull & full Shield / Boost Resupply between waves';
          this.elConvoyEnemyRoster.innerHTML = `
            <span class="roster-sec-label">WAVE ESCALATION (${isBrutal ? 'BRUTAL' : 'STANDARD'})</span>
            <div class="roster-item"><span class="stepper-dot dot-enemy-fighter"></span><strong>WAVE 1</strong><span>${w1}</span></div>
            <div class="roster-item"><span class="stepper-dot dot-enemy-corvette"></span><strong>WAVE 3</strong><span>${w3}</span></div>
            <div class="roster-item"><span class="stepper-dot dot-enemy-frigate"></span><strong>WAVE 5</strong><span>${w5}</span></div>
            <div class="roster-note">${tail}</div>
          `;
        }
      }
      if (this.elEnemyPresetBar) this.elEnemyPresetBar.classList.remove('hidden');

      const isRaid = isConvoy && this.convoySide === 'raid';
      if (this.elAllyShipsSubLabel) {
        this.elAllyShipsSubLabel.textContent = isConvoy
          ? isRaid
            ? 'RAIDER WINGMEN'
            : 'ALLIED ESCORTS (+ 3 FREIGHTERS)'
          : isSiege
            ? isSiegeOffense
              ? 'SIEGE ASSAULT FLEET'
              : 'ALLIED DEFENDERS (+ BASTION)'
            : isSurvival
              ? 'DEFENSE WINGMEN'
              : 'ALLIED ESCORTS';
      }
      if (this.elEnemyShipsSubLabel) {
        this.elEnemyShipsSubLabel.textContent = isConvoy
          ? isRaid
            ? 'ESCORT GUARD (+ 3 FREIGHTERS)'
            : 'RAIDER WAVE SHIPS'
          : isSiege
            ? isSiegeOffense
              ? 'FORTRESS GUARD (+ BASTION)'
              : 'SIEGE ATTACKERS'
            : 'HOSTILE SHIPS';
      }

      // Sync shared Terrain buttons (disable Open Space cleanly during Convoy only; Siege & Last Stand support all 3!)
      if (this.elPickerArena) {
        const activeSector = isConvoy ? this.convoyArena : this.arenaMode;
        const btns = this.elPickerArena.querySelectorAll('.seg-btn');
        btns.forEach((btn) => {
          const isOpen = btn.dataset.arena === 'open';
          btn.disabled = isConvoy && isOpen;
          btn.title =
            isConvoy && isOpen ? 'Convoy routes run through Asteroid Belts or Planetary Orbit' : '';
          btn.classList.toggle('selected', btn.dataset.arena === activeSector);
        });
      }

      if (this.elFighterPanel) this.elFighterPanel.classList.toggle('hidden', isWarship);
      if (this.elCorvettePanel) this.elCorvettePanel.classList.toggle('hidden', !isWarship);
      this._syncForceBuilderUI();
      this._syncFactionPickersUI();
      this._syncEnemyPresetDropdown();
      this._renderFleetMatchupVisual();
      if (this.redrawSkirmishShipPreview) this.redrawSkirmishShipPreview();
      if (this.elBtnStartMatch) {
        if (isConvoy) {
          const sideTxt = this.convoySide === 'raid' ? 'CONVOY RAID' : 'CONVOY ESCORT';
          this.elBtnStartMatch.textContent = `LAUNCH ${sideTxt} (${this.convoyDuration})`;
        } else if (isSiege) {
          const sideTxt = isSiegeOffense ? 'ASSAULT' : 'DEFEND';
          this.elBtnStartMatch.textContent = `LAUNCH ORBITAL SIEGE · ${sideTxt} (${this.siegeDuration})`;
        } else if (isSurvival) {
          const modeTxt = this.survivalMode === 'endless' ? 'ENDLESS' : '5 WAVES';
          const intTxt = isBrutal ? 'BRUTAL' : 'STANDARD';
          this.elBtnStartMatch.textContent = `LAUNCH LAST STAND · ${modeTxt} (${intTxt})`;
        } else {
          this.elBtnStartMatch.textContent = formatSkirmishLaunchLabel({
            playerShipClass: this.playerShipClass,
            allyFleet: this.allyFleet,
            enemyFleet: this.enemyFleet
          });
        }
      }

      if (this.elBlueprintLegend) {
        this.elBlueprintLegend.innerHTML =
          hullId === 'cruiser_mk1'
            ? `
              <span class="leg-lmb">LMB · 4× L BROADSIDE</span>
              <span class="leg-rmb">RMB · L TACTICAL</span>
              <span class="leg-secbank">MMB · SECONDARY BANK (6× VOLLEY)</span>
            `
            : hullId === 'destroyer_mk1'
              ? `
              <span class="leg-lmb">LMB · 2× PROW</span>
              <span class="leg-rmb">RMB · STEALTH/TAC</span>
              <span class="leg-secbank">MMB · SECONDARY BANK (2× LINKED)</span>
            `
            : isFrigate
              ? `
              <span class="leg-lmb">LMB · M BROADSIDE</span>
              <span class="leg-rmb">RMB · M TACTICAL</span>
              <span class="leg-secbank">MMB · SECONDARY BANK (2× LINKED)</span>
            `
          : hullId === 'bomber_mk1'
            ? `
              <span class="leg-lmb">LMB · NOSE GUN</span>
              <span class="leg-rmb">RMB · STRIKE BAY</span>
            `
            : `
              <span class="leg-lmb">LMB · PROW</span>
              <span class="leg-rmb">RMB · TACTICAL</span>
              <span class="leg-secbank">MMB · SECONDARY BANK (2× LINKED)</span>
            `;
      }

      const elBlueprintHint = document.getElementById('blueprint-hint');
      if (elBlueprintHint) {
        elBlueprintHint.innerHTML =
          hullId === 'bomber_mk1'
            ? 'Use <strong>LMB / RMB</strong> tabs to swap Nose Gun or Strike Bay live · Click a hardpoint to inspect'
            : 'Use <strong>LMB / RMB / MMB</strong> tabs to swap whole batteries live · Click a turret to customize individually';
      }

      this._syncAllSubsystemsUI();
      if (isWarship) {
        const shipDef = HB.Data.getShipDef(hullId);
        const mounts = shipDef.mounts || [];
        const savedId = this.selectedMountByHull[hullId];
        const valid = mounts.some((m) => m.id === savedId);
        this.selectedMountId = valid ? savedId : (mounts[0] && mounts[0].id) || 'bow_port';
        this.selectedMountByHull[hullId] = this.selectedMountId;
        this.hoveredMountId = null;

        this._renderWarshipPresetSelects(hullId);
        this._renderMountInspector();
      } else {
        this._syncWeaponSelectionUI();
      }
      this._renderWeaponsReactorLoad();
      this._renderMissionReadiness();
      this.redrawAllBlueprints();
    },

    redrawFighterBlueprint() {
      if (!this.elFighterBlueprint) return;
      this.drawShipBlueprintCanvas(this.elFighterBlueprint, 'fighter_mk1', {
        mode: 'weapons',
        factionId: this.playerFaction || 'treaty',
        subsystems: this.selectedSubsystems,
        fighterWeapons: { primary: this.selectedPrimary, secondary: this.selectedSecondary },
        selectedMountId: this.selectedFighterMountId,
        hoveredMountId: this.hoveredFighterMountId,
        showShieldArc: true,
        showMountSockets: true,
        showMountLabels: true,
        showTitle: true
      });
    },

    _getWarshipBatteries(shipDef) {
      const mounts = (shipDef && shipDef.mounts) || [];
      const primary = [];
      const secondary = [];
      const secBank = [];
      for (let i = 0; i < mounts.length; i++) {
        const m = mounts[i];
        if (m.linkedBank || m.defaultGroup === 'secondary_bank') {
          secBank.push(m);
        } else if (m.defaultGroup === 'secondary') {
          secondary.push(m);
        } else {
          primary.push(m);
        }
      }
      const list = [];
      if (primary.length > 0) {
        list.push({
          key: 'primary',
          badge: 'LMB',
          cssClass: 'bat-primary',
          title: primary.length > 1 ? 'MAIN BATTERY' : 'PRIMARY MOUNT',
          mounts: primary
        });
      }
      if (secondary.length > 0) {
        list.push({
          key: 'secondary',
          badge: 'RMB',
          cssClass: 'bat-secondary',
          title: secondary.length > 1 ? 'ORDNANCE PODS' : 'TACTICAL BAY',
          mounts: secondary
        });
      }
      if (secBank.length > 0) {
        list.push({
          key: 'secondary_bank',
          badge: 'MMB',
          cssClass: 'bat-secbank',
          title: secBank.length > 1 ? 'SECONDARY BANK' : 'TAIL TURRET',
          mounts: secBank
        });
      }
      return list;
    },

    _getBatteryForMount(shipDef, mount) {
      if (!mount) return null;
      const bats = this._getWarshipBatteries(shipDef);
      return bats.find((b) => b.mounts.some((m) => m.id === mount.id)) || bats[0] || null;
    },

    _getActiveTargetMountIds(hullId) {
      const shipDef = HB.Data.getShipDef(hullId);
      const mounts = shipDef.mounts || [];
      const mount = mounts.find((m) => m.id === this.selectedMountId) || mounts[0];
      if (!mount) return [];
      const bat = this._getBatteryForMount(shipDef, mount);
      if ((this.batteryEditMode || mount.linkedBank) && bat) {
        return bat.mounts.map((m) => m.id);
      }
      const ids = [mount.id];
      if (this.mirrorPairs && mount.pairId && mounts.some((m) => m.id === mount.pairId)) {
        ids.push(mount.pairId);
      }
      return ids;
    },

    _renderWarshipBatteryTabs(hullId) {
      if (!this.elWarshipBatteryTabs) return;
      const shipDef = HB.Data.getShipDef(hullId);
      const mountsMap = this._getActiveWarshipMountsMap(hullId);
      const mounts = shipDef.mounts || [];
      const curMount = mounts.find((m) => m.id === this.selectedMountId) || mounts[0];
      const activeBat = this._getBatteryForMount(shipDef, curMount);
      const batteries = this._getWarshipBatteries(shipDef);

      this.elWarshipBatteryTabs.innerHTML = '';
      this.elWarshipBatteryTabs.style.gridTemplateColumns = `repeat(${Math.max(1, batteries.length)}, minmax(0, 1fr))`;

      batteries.forEach((bat) => {
        const isSelectedBat = Boolean(activeBat && activeBat.key === bat.key);
        const equippedIds = bat.mounts.map((m) => (mountsMap[m.id] && mountsMap[m.id].weaponId) || m.defaultWeapon);
        const uniqueIds = Array.from(new Set(equippedIds));
        const firstW = HB.Data.getWeapon(equippedIds[0]);
        const isMixed = uniqueIds.length > 1;
        const countStr = bat.mounts.length > 1 ? `${bat.mounts.length}×` : '1×';
        const wepName = isMixed
          ? `MIXED (${uniqueIds.length})`
          : (firstW.shortName || firstW.name).replace(/^MK-I+\s+/i, '');
        let allUtility = true;
        let allShieldOnly = true;
        const mountDpsList = [];
        for (let ei = 0; ei < bat.mounts.length; ei++) {
          const ew = HB.Data.getWeapon(equippedIds[ei]);
          const em = computeWeaponMetrics(ew, shipDef);
          if (!em.isUtility) allUtility = false;
          if (!ew || !ew.isShieldDisruptor) allShieldOnly = false;
          mountDpsList.push({ mount: bat.mounts[ei], dps: em.isUtility ? 0 : (em.dps || 0) });
        }
        // Max simultaneous DPS that can bear on any single target direction (avoids double-counting opposite Port/Stbd or Fore/Aft arcs)
        let bestBearingDps = 0;
        for (let k = 0; k < 16; k++) {
          const testAng = (k * HB.Math.TWO_PI) / 16 - Math.PI;
          let sumAtAng = 0;
          for (let mi = 0; mi < mountDpsList.length; mi++) {
            const mt = mountDpsList[mi].mount;
            const halfArc = ((mt && mt.arcWidth) || Math.PI) * 0.5;
            const center = (mt && mt.arcCenter) || 0;
            if (halfArc >= Math.PI - 0.02 || Math.abs(HB.Math.angleDelta(center, testAng)) <= halfArc + 0.02) {
              sumAtAng += mountDpsList[mi].dps;
            }
          }
          if (sumAtAng > bestBearingDps) bestBearingDps = sumAtAng;
        }
        const unitLbl = allShieldOnly ? 'SHD/s' : 'DPS';
        const batDpsHtml = allUtility
          ? '<span class="battery-dps-tag util">UTIL</span>'
          : `<span class="battery-dps-tag">${Math.round(bestBearingDps)} ${unitLbl}</span>`;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.setAttribute('role', 'tab');
        btn.setAttribute('aria-selected', isSelectedBat ? 'true' : 'false');
        btn.dataset.batteryKey = bat.key;
        btn.className =
          `battery-tab-card ${bat.cssClass}` +
          (isSelectedBat ? ' selected' : '') +
          (isSelectedBat && !this.batteryEditMode && bat.mounts.length > 1 && bat.key !== 'secondary_bank'
            ? ' is-individual-focus'
            : '');
        btn.title = `Select ${bat.badge} ${bat.title} (${countStr}) — edits all ${bat.mounts.length} mount${bat.mounts.length > 1 ? 's' : ''} together`;
        btn.innerHTML = `
          <div class="battery-tab-top">
            <span class="battery-key-pill">${bat.badge}</span>
            <span class="battery-count-tag">${countStr} ${bat.title}</span>
          </div>
          <div class="battery-weapon-row">
            <span class="weapon-swatch" style="background:${isMixed ? '#94a3b8' : firstW.color}"></span>
            <span class="battery-weapon-name">${wepName}</span>
            ${batDpsHtml}
          </div>
        `;
        btn.addEventListener('click', () => {
          this.batteryEditMode = true;
          this.previewWeaponId = null;
          this.selectedMountId = bat.mounts[0].id;
          this.selectedMountByHull[hullId] = bat.mounts[0].id;
          this._renderMountInspector();
          this.redrawWarshipBlueprint();
        });
        this.elWarshipBatteryTabs.appendChild(btn);
      });
    },

    redrawWarshipBlueprint() {
      if (!this.elBlueprintCanvas) return;
      const hullId = this._isWarshipHull() ? this._getActivePlayerHullId() : 'corvette_mk1';
      this.drawShipBlueprintCanvas(this.elBlueprintCanvas, hullId, {
        mode: 'weapons',
        factionId: this.playerFaction || 'treaty',
        subsystems: this.selectedSubsystems,
        mountsMap: this._getActiveWarshipMountsMap(hullId),
        selectedMountId: this.selectedMountId,
        activeMountIds: this._getActiveTargetMountIds(hullId),
        previewWeaponId: this.previewWeaponId,
        hoveredMountId: this.hoveredMountId,
        mirrorPairs: this.mirrorPairs,
        showShieldArc: true,
        showMountSockets: true,
        showMountLabels: true,
        showTitle: true
      });
    },

    redrawSubsystemsSchematic() {
      if (!this.elSubsystemsCanvas) return;
      const hullId = this._getActivePlayerHullId();
      this.drawShipBlueprintCanvas(this.elSubsystemsCanvas, hullId, {
        mode: 'subsystems',
        factionId: this.playerFaction || 'treaty',
        subsystems: this.selectedSubsystems,
        showShieldArc: true,
        showSubsystemVisuals: true,
        showMountSockets: false,
        showMountLabels: false,
        showTitle: false
      });
    },

    redrawReadyHangar() {
      const canvas = document.getElementById('camp-ready-hangar-canvas');
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 20 && rect.height > 20) {
        const w = Math.round(rect.width);
        const h = Math.round(rect.height);
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
      }
      const hullId = this._getActivePlayerHullId();
      const facId =
        (this.campaign && this.campaign.state && this.campaign.state.playerFaction) ||
        this.playerFaction ||
        'treaty';
      this.drawShipBlueprintCanvas(canvas, hullId, {
        mode: 'mission',
        factionId: facId,
        subsystems: this.selectedSubsystems,
        mountsMap: this._getActiveWarshipMountsMap(hullId),
        fighterWeapons: { primary: this.selectedPrimary, secondary: this.selectedSecondary },
        showShieldArc: false,
        showMountSockets: false,
        showMountLabels: false,
        showTitle: false
      });
    },

    redrawAllBlueprints() {
      this._renderFleetMatchupVisual();
      if (this.redrawSkirmishShipPreview) this.redrawSkirmishShipPreview();
      this.redrawReadyHangar(); this.redrawFighterBlueprint();
      this.redrawWarshipBlueprint(); this.redrawSubsystemsSchematic();
    },

    /** Alias preserved for backward compatibility with Game.openLoadoutScreen */
    redrawCorvetteBlueprint() {
      this.redrawAllBlueprints();
    },

    _getBlueprintMountAt(canvas, hullId, canvasX, canvasY) {
      const shipDef = HB.Data.getShipDef(hullId);
      const mounts =
        HB.Data && typeof HB.Data.resolveShipMounts === 'function'
          ? HB.Data.resolveShipMounts(shipDef, this.selectedFaction || 'treaty')
          : shipDef.mounts || [];
      const xform = computeBlueprintTransform(canvas, hullId, 'weapons');
      let bestId = null;
      let bestDist = hullId === 'cruiser_mk1' ? 18 : hullId === 'frigate_mk1' ? 22 : hullId === 'fighter_mk1' ? 28 : 26;
      for (let i = 0; i < mounts.length; i++) {
        const m = mounts[i];
        const pos = localToCanvasPt(xform, m.x, m.y);
        const d = HB.Math.dist(canvasX, canvasY, pos.x, pos.y);
        if (d < bestDist) {
          bestDist = d;
          bestId = m.id;
        }
      }
      return bestId;
    },

    _renderMountInspector() {
      const hullId = this._isWarshipHull() ? this._getActivePlayerHullId() : 'corvette_mk1';
      const shipDef = HB.Data.getShipDef(hullId);
      const mounts = shipDef.mounts || [];
      const mountsMap = this._getActiveWarshipMountsMap(hullId);
      const mount = mounts.find((m) => m.id === this.selectedMountId) || mounts[0];
      if (!mount) return;
      this.selectedMountId = mount.id;
      this.selectedMountByHull[hullId] = mount.id;

      this._renderWarshipBatteryTabs(hullId);

      const cfg = mountsMap[mount.id] || {
        weaponId: mount.defaultWeapon,
        group: mount.defaultGroup
      };
      this.inspectedWarshipWeaponId = cfg.weaponId;

      const icon =
        mount.kind === 'hardpoint'
          ? '▲'
          : mount.size === 'large'
            ? '⬢'
            : mount.size === 'medium'
              ? '◎'
              : '●';
      const sizeStr = mount.size.toUpperCase();
      const kindStr = mount.kind === 'hardpoint' ? 'HARDPOINT' : 'TURRET';
      const isLinkedSecBank = Boolean(shipDef.usesSecondaryCapacitor && mount.linkedBank);
      const linkedCount = isLinkedSecBank
        ? mounts.filter((m) => m.linkedBank).length
        : 0;
      const activeBat = this._getBatteryForMount(shipDef, mount);
      const batCount = activeBat ? activeBat.mounts.length : 1;
      const isWholeBat = Boolean((this.batteryEditMode || isLinkedSecBank) && activeBat);

      if (this.elBtnSyncBattery) {
        const showSync = Boolean(!this.batteryEditMode && !isLinkedSecBank && activeBat && batCount > 1);
        this.elBtnSyncBattery.classList.toggle('hidden', !showSync);
        if (showSync) {
          this.elBtnSyncBattery.textContent = `SYNC ALL ${batCount}× ${activeBat.badge}`;
        }
      }

      if (this.elInspectorTitle) {
        if (isLinkedSecBank) {
          this.elInspectorTitle.textContent =
            linkedCount > 1
              ? `SHIP-WIDE SECONDARY BANK · MMB / SPACE (${linkedCount}× TURRETS)`
              : `${mount.label} · MMB / SPACE (${Math.round((mount.arcWidth || Math.PI) * HB.Math.RAD_TO_DEG)}° REAR ARC)`;
        } else if (isWholeBat && batCount > 1) {
          this.elInspectorTitle.textContent = `${activeBat.title} · ${activeBat.badge} (${batCount}× ${icon} ${sizeStr} ${kindStr}S)`;
        } else {
          this.elInspectorTitle.textContent = `${mount.label} · ${icon} ${sizeStr} ${kindStr}`;
        }
      }
      if (this.elInspectorSub) {
        if (isLinkedSecBank) {
          const capCfg = shipDef.secondaryCapacitorConfig || { regenPerSec: 18, regenDelay: 0.7, emptyLockThreshold: 25 };
          if (linkedCount > 1) {
            this.elInspectorSub.textContent =
              `100% Manual Capacitor (${capCfg.regenPerSec}%/s · ${capCfg.regenDelay}s pause · ${capCfg.emptyLockThreshold}% unlock) · 1-Click Syncs All Linked Turrets`;
          } else {
            this.elInspectorSub.textContent =
              `100% Manual Secondary Capacitor (${capCfg.regenPerSec}%/s · ${capCfg.regenDelay}s pause · ${capCfg.emptyLockThreshold}% unlock)`;
          }
        } else if (isWholeBat && batCount > 1) {
          const arcStr =
            mount.kind === 'turret'
              ? `${Math.round((mount.arcWidth || 2.75) * HB.Math.RAD_TO_DEG)}° Arc`
              : 'Fixed Bow';
          this.elInspectorSub.textContent = `Hover any weapon to preview live on ship · 1-Click equips all ${batCount} ${activeBat.badge} mounts (${arcStr})`;
        } else {
          const arcStr =
            mount.kind === 'turret'
              ? `${Math.round((mount.arcWidth || 2.75) * HB.Math.RAD_TO_DEG)}° Rotating Arc`
              : 'Fixed Forward Bow Mount';
          const pairMount = mount.pairId ? mounts.find((m) => m.id === mount.pairId) : null;
          const mirrorStr =
            this.mirrorPairs && pairMount
              ? ` · Mirrored ↔ ${pairMount.label}`
              : pairMount
                ? ' · Independent Mount'
                : ' · Centerline Mount';
          this.elInspectorSub.textContent = `${arcStr}${mirrorStr}`;
        }
      }

      const isLarge = mount.size === 'large';
      const isMedium = mount.size === 'medium';
      const isWarshipRoleLocked = Boolean(shipDef.usesSecondaryCapacitor || shipDef.quadShields);
      const isRoleLockedPrimary = Boolean(
        ((isLarge || isMedium) &&
          (mount.mountStyle === 'broadside_heavy' || mount.mountStyle === 'prow_heavy')) ||
          mount.mountStyle === 'bomber_nose_gun' ||
          (isWarshipRoleLocked && mount.defaultGroup === 'primary')
      );
      const isRoleLockedTactical = Boolean(
        ((isLarge || isMedium) && (mount.mountStyle === 'tactical_bay' || mount.id === 'dorsal_mid')) ||
          mount.mountStyle === 'bomber_strike_bay' ||
          (isWarshipRoleLocked && mount.defaultGroup === 'secondary')
      );
      const isRoleLockedMount = isRoleLockedPrimary || isRoleLockedTactical;

      if (this.elChkMirrorPairs && typeof this.elChkMirrorPairs.closest === 'function') {
        const hasEditablePairs = mounts.some((m) => Boolean(m.pairId && !(shipDef.usesSecondaryCapacitor && m.linkedBank)));
        const currentIsEditablePair = Boolean(mount.pairId && !(shipDef.usesSecondaryCapacitor && mount.linkedBank));
        const mirrorWrap = this.elChkMirrorPairs.closest('.mirror-toggle');
        if (mirrorWrap) {
          mirrorWrap.classList.toggle('hidden', !hasEditablePairs);
          mirrorWrap.classList.toggle('mirror-inactive', hasEditablePairs && !currentIsEditablePair);
          mirrorWrap.title = currentIsEditablePair
            ? 'Mirror Port & Starboard pair mounts together'
            : 'Applies to Port/Starboard pair mounts (linked MMB banks always stay synced)';
        }
      }

      if (this.elInspectorChannels) {
        this.elInspectorChannels.classList.toggle('hidden', isLinkedSecBank || isRoleLockedMount);
        const pills = this.elInspectorChannels.querySelectorAll('.channel-pill');
        pills.forEach((p) => {
          const isLegacyAuto = p.dataset.group === 'steady' || p.dataset.group === 'auto';
          p.classList.toggle('hidden', Boolean(isWarshipRoleLocked && isLegacyAuto));
          p.classList.toggle('selected', p.dataset.group === cfg.group);
        });
      }

      if (this.elInspectorWeapons) {
        const rawCompat = (isLinkedSecBank && typeof HB.Data.getSecondaryBankWeapons === 'function'
          ? HB.Data.getSecondaryBankWeapons()
          : HB.Data.getWeaponsForMountSize(mount.size)
        ).filter((w) => !w.hiddenInPicker);
        const mountTag = mount.mountTag || (mount.mountStyle === 'bomber_strike_bay' ? 'strike_bay' : '');
        const hullCompat = isLinkedSecBank
          ? rawCompat
          : rawCompat.filter(
              (w) =>
                !(shipDef.usesSecondaryCapacitor && w.isSecondaryBank) &&
                (!w.requiredMountTag || w.requiredMountTag === mountTag) &&
                (!w.excludedMountTag || w.excludedMountTag !== mountTag)
            );
        const fid = this.playerFaction || 'treaty';
        const compat =
          isLinkedSecBank || this.unlockAllWeapons
            ? hullCompat
            : hullCompat.filter(
                (w) =>
                  !HB.Factions ||
                  HB.Factions.isWeaponAllowedForFaction(fid, w.id, mount.size)
              );

        this.elInspectorWeapons.innerHTML = '';
        this.elInspectorWeapons.classList.toggle('secbank-fullwidth', isLinkedSecBank || isRoleLockedMount);
        this.elInspectorWeapons.classList.toggle(
          'medium-list',
          !isLinkedSecBank && !isRoleLockedMount && (isMedium || isLarge)
        );
        this.elInspectorWeapons.classList.toggle(
          'cols-2-medium',
          Boolean(!isLinkedSecBank && !isRoleLockedMount && isMedium && shipDef.usesSecondaryCapacitor)
        );

        const buildGroup = (title, headerClass, list) =>
          this._buildPickerGroup(title, headerClass, list, {
            skipEmpty: true,
            shipDef,
            getExtraClass: (w) =>
              cfg.weaponId === w.id ? `selected-mount-weapon grp-${cfg.group}` : '',
            onInspect: (w) => {
              this.inspectedWarshipWeaponId = w.id;
              this.previewWeaponId = w.id;
              this._renderWeaponDetailFooter(this.elWarshipWeaponDetail, w.id, shipDef);
              this.redrawWarshipBlueprint();
            },
            onSelect: (w) => {
              this.inspectedWarshipWeaponId = w.id;
              this.previewWeaponId = null;
              const patch = isLinkedSecBank
                ? { weaponId: w.id, group: 'secondary_bank' }
                : isRoleLockedPrimary
                  ? { weaponId: w.id, group: 'primary' }
                  : isRoleLockedTactical
                    ? { weaponId: w.id, group: 'secondary' }
                    : { weaponId: w.id };
              this._applyWarshipMountChange(mount.id, patch);
            }
          });

        if (isLinkedSecBank) {
          const secGroup = buildGroup('SECONDARY BANK · MMB / SPACE', 'group-secbank', compat);
          if (secGroup) this.elInspectorWeapons.appendChild(secGroup);
        } else if (isLarge) {
          const capMainList = compat.filter((w) => w.capitalSlot === 'primary' || getWeaponSfbRole(w) === 'heavy');
          const capTacList = compat.filter((w) => w.capitalSlot === 'secondary' || getWeaponSfbRole(w) === 'tactical');
          const groups = isRoleLockedPrimary
            ? [buildGroup('CAPITAL MAIN BATTERY · LMB', 'group-heavy', capMainList)]
            : isRoleLockedTactical
              ? [buildGroup('CAPITAL SPECIAL · RMB', 'group-tactical', capTacList)]
              : [
                  buildGroup('CAPITAL MAIN BATTERY · LMB', 'group-heavy', capMainList),
                  buildGroup('CAPITAL SPECIAL · RMB', 'group-tactical', capTacList)
                ];
          groups.forEach((el) => {
            if (el) this.elInspectorWeapons.appendChild(el);
          });
        } else if (isMedium) {
          const heavyList = compat.filter((w) => getWeaponSfbRole(w) === 'heavy');
          const tacList = compat.filter((w) => {
            const r = getWeaponSfbRole(w);
            return r === 'tactical' || r === 'ion';
          });
          const steadyPdList = shipDef.usesSecondaryCapacitor
            ? []
            : compat.filter((w) => {
                const r = getWeaponSfbRole(w);
                return r === 'steady' || r === 'pd';
              });
          const groups = isRoleLockedPrimary
            ? [buildGroup('MAIN BATTERY · LMB', 'group-heavy', heavyList)]
            : isRoleLockedTactical
              ? [buildGroup('TACTICAL & STRIKE · RMB', 'group-tactical', tacList)]
              : [
                  buildGroup('MAIN BATTERY · LMB', 'group-heavy', heavyList),
                  buildGroup('TACTICAL & STRIKE · RMB', 'group-tactical', tacList),
                  buildGroup('STEADY & PD · AUTO', 'group-steady', steadyPdList)
                ];
          groups.forEach((el) => {
            if (el) this.elInspectorWeapons.appendChild(el);
          });
        } else {
          const steadyIonList = compat.filter((w) => {
            const r = getWeaponSfbRole(w);
            return r === 'steady' || r === 'ion' || r === 'pd';
          });
          const strikeTacList = compat.filter((w) => {
            const r = getWeaponSfbRole(w);
            return r === 'heavy' || r === 'tactical';
          });
          const groups = isRoleLockedPrimary
            ? [buildGroup(isWarshipRoleLocked ? 'PROW GUNS · LMB' : 'NOSE GUN · LMB', 'group-steady', steadyIonList)]
            : isRoleLockedTactical
              ? [buildGroup('STRIKE ORDNANCE · RMB', 'group-heavy', strikeTacList)]
              : [
                  buildGroup('DIRECT GUNS · LMB', 'group-steady', steadyIonList),
                  buildGroup('STRIKE ORDNANCE · RMB', 'group-heavy', strikeTacList)
                ];
          groups.forEach((el) => {
            if (el) this.elInspectorWeapons.appendChild(el);
          });
        }
      }

      this._renderWeaponDetailFooter(this.elWarshipWeaponDetail, cfg.weaponId, shipDef);
      this._renderWeaponsReactorLoad();
    },

    _applyCorvetteMountChange(mountId, patch) {
      this._applyWarshipMountChange(mountId, patch);
    },

    _applyWarshipMountChange(mountId, patch) {
      const hullId = this._isWarshipHull() ? this._getActivePlayerHullId() : 'corvette_mk1';
      const shipDef = HB.Data.getShipDef(hullId);
      const mountsMap = this._getActiveWarshipMountsMap(hullId);
      const mount = (shipDef.mounts || []).find((m) => m.id === mountId);
      if (!mount) return;
      this.previewWeaponId = null;

      if (shipDef.usesSecondaryCapacitor && mount.linkedBank) {
        const nextWeaponId = patch.weaponId || (mountsMap[mountId] && mountsMap[mountId].weaponId) || mount.defaultWeapon;
        (shipDef.mounts || []).forEach((m) => {
          if (m.linkedBank) {
            mountsMap[m.id] = { weaponId: nextWeaponId, group: 'secondary_bank' };
          }
        });
      } else if (this.batteryEditMode) {
        const activeBat = this._getBatteryForMount(shipDef, mount);
        const targets = activeBat ? activeBat.mounts : [mount];
        for (let ti = 0; ti < targets.length; ti++) {
          const tm = targets[ti];
          const tCur = mountsMap[tm.id] || {
            weaponId: tm.defaultWeapon,
            group: tm.defaultGroup
          };
          mountsMap[tm.id] = Object.assign({}, tCur, patch);
        }
      } else {
        const cur = mountsMap[mountId] || {
          weaponId: mount.defaultWeapon,
          group: mount.defaultGroup
        };
        mountsMap[mountId] = Object.assign({}, cur, patch);

        if (this.mirrorPairs && mount.pairId) {
          const pairMount = (shipDef.mounts || []).find((m) => m.id === mount.pairId);
          if (pairMount) {
            const pCur = mountsMap[pairMount.id] || {
              weaponId: pairMount.defaultWeapon,
              group: pairMount.defaultGroup
            };
            mountsMap[pairMount.id] = Object.assign({}, pCur, patch);
          }
        }
      }

      this._setWarshipPresetState(hullId, 'custom', null);

      this._renderWarshipPresetSelects(hullId);
      this._renderMountInspector();
      this._renderWeaponsReactorLoad();
      this.redrawWarshipBlueprint();
      this._renderMissionReadiness();

      const copy = {};
      Object.keys(mountsMap).forEach((k) => {
        copy[k] = Object.assign({}, mountsMap[k]);
      });
      this._emitWarshipMountsUpdate(hullId, copy, 'custom');
    },

    /** Initialize the entire 3-Tab Command Deck Pre-Round UI */
    initLoadoutPicker(initialConfigOrPrimary, secondaryOrCallbacks, enemyPresetLegacy, subsLegacy, cbsLegacy) {
      let cfg;
      let cbs;
      if (initialConfigOrPrimary && typeof initialConfigOrPrimary === 'object') {
        cfg = initialConfigOrPrimary;
        cbs = secondaryOrCallbacks || {};
      } else {
        cfg = {
          matchupMode: 'fighter_1v1',
          primary: initialConfigOrPrimary || 'autocannon',
          secondary: secondaryOrCallbacks || 'assault_rockets',
          enemyPreset: enemyPresetLegacy || 'random',
          enemyCorvettePreset: 'random',
          enemyFrigatePreset: 'random',
          subsystems: subsLegacy || null,
          corvettePreset: 'escort_picket',
          corvetteMounts: HB.Data.cloneCorvettePresetMounts('escort_picket'),
          autoSafetyFloor: 0.25
        };
        cbs = cbsLegacy || {};
      }
      this.callbacks = cbs;

      this.gameMode = cfg.gameMode || 'skirmish';
      this.arenaMode = cfg.arenaMode || 'asteroids';
      this.playerFaction = cfg.playerFaction || 'treaty';
      this.enemyFaction = cfg.enemyFaction || 'concord';
      this.unionPresence = cfg.unionPresence || 'none';
      this.unlockAllWeapons = Boolean(cfg.unlockAllWeapons);
      this.convoySide = cfg.convoySide || 'escort';
      this.convoyHull = cfg.convoyHull || 'corvette_mk1';
      this.convoyDuration = cfg.convoyDuration || '3m';
      this.convoyArena = cfg.convoyArena || 'asteroids';
      this.siegeSide = cfg.siegeSide || 'defense';
      this.siegeDuration = cfg.siegeDuration || '3m';
      this.survivalMode = cfg.survivalMode || 'gauntlet';
      this.survivalIntensity = cfg.survivalIntensity || 'standard';
      this.allyAiDifficulty = cfg.allyAiDifficulty || 'veteran';
      this.enemyAiDifficulty = cfg.enemyAiDifficulty || cfg.aiDifficulty || 'veteran';
      this.aiDifficulty = this.enemyAiDifficulty;

      const presetFallback =
        LEGACY_MATCHUP_PRESETS[cfg.matchupMode] || LEGACY_MATCHUP_PRESETS.fighter_1v1;
      this.playerShipClass = this._normalizeShipClass(
        cfg.playerShipClass || presetFallback.playerShipClass
      );
      if (cfg.allyFleet && typeof cfg.allyFleet === 'object') {
        this.allyFleet = normalizeFleetMap(cfg.allyFleet, ALLY_FLEET_MAX, false);
      } else if (cfg.allyWingmenCount !== undefined) {
        this.allyFleet = normalizeFleetMap(
          { fighter_mk1: cfg.allyWingmenCount, corvette_mk1: 0, frigate_mk1: 0 },
          ALLY_FLEET_MAX,
          false
        );
      } else {
        this.allyFleet = normalizeFleetMap(presetFallback.allyFleet, ALLY_FLEET_MAX, false);
      }

      if (cfg.enemyFleet && typeof cfg.enemyFleet === 'object') {
        this.enemyFleet = normalizeFleetMap(cfg.enemyFleet, ENEMY_FLEET_MAX, true, 'fighter_mk1');
      } else if (cfg.enemyShipClass || cfg.enemyCount !== undefined) {
        const cls = this._normalizeShipClass(cfg.enemyShipClass || 'fighter_mk1');
        const map = makeFleet();
        map[cls] = cfg.enemyCount !== undefined ? cfg.enemyCount : 1;
        this.enemyFleet = normalizeFleetMap(map, ENEMY_FLEET_MAX, true, cls);
      } else {
        this.enemyFleet = normalizeFleetMap(presetFallback.enemyFleet, ENEMY_FLEET_MAX, true, 'fighter_mk1');
      }

      const sanitizeWeapon = HB.Data && typeof HB.Data.sanitizeWeaponForSlot === 'function'
        ? HB.Data.sanitizeWeaponForSlot
        : (wId) => wId;
      const sanitizeMountMap = (hullId, srcMap) => {
        const def = HB.Data && HB.Data.getShipDef ? HB.Data.getShipDef(hullId) : null;
        const mountDefs = (def && def.mounts) || [];
        const out = {};
        Object.keys(srcMap || {}).forEach((k) => {
          const entry = Object.assign({}, srcMap[k]);
          const mDef = mountDefs.find((m) => m.id === k);
          if (entry.weaponId) {
            entry.weaponId = sanitizeWeapon(
              entry.weaponId,
              mDef ? mDef.size : 'medium',
              entry.group || (mDef && mDef.defaultGroup) || 'primary',
              mDef
            );
          }
          out[k] = entry;
        });
        return out;
      };

      this.matchupMode = this._resolveMatchingPresetId(false) || 'custom';
      this.selectedPrimary = sanitizeWeapon(cfg.primary || 'autocannon', 'small', 'primary');
      this.selectedSecondary = sanitizeWeapon(cfg.secondary || 'assault_rockets', 'small', 'secondary');
      this.inspectedFighterWeaponId = this.selectedPrimary;

      this.enemyPreset = cfg.enemyPreset || 'random';
      this.enemyCorvettePreset = cfg.enemyCorvettePreset || 'random';
      this.enemyFrigatePreset = cfg.enemyFrigatePreset || 'random';
      this.enemyDestroyerPreset = cfg.enemyDestroyerPreset || 'random';
      this.enemyCruiserPreset = cfg.enemyCruiserPreset || 'random';

      this.selectedSubsystems = HB.Data.normalizeSubsystems
        ? HB.Data.normalizeSubsystems(cfg.subsystems, this.playerFaction)
        : { shield: 'standard', engine: 'balanced', armor: 'standard', targeting: 'standard' };
      this.corvettePreset = cfg.corvettePreset || 'escort_picket';
      const srcMounts = cfg.corvetteMounts || HB.Data.cloneCorvettePresetMounts(this.corvettePreset);
      this.corvetteMounts = sanitizeMountMap('corvette_mk1', srcMounts);
      this.frigatePreset = cfg.frigatePreset || 'aegis_line';
      const srcFrigMounts =
        cfg.frigateMounts ||
        (HB.Data.cloneFrigatePresetMounts ? HB.Data.cloneFrigatePresetMounts(this.frigatePreset) : {});
      this.frigateMounts = sanitizeMountMap('frigate_mk1', srcFrigMounts);
      this.destroyerPreset = cfg.destroyerPreset || 'pincer_hunter';
      const srcDestMounts =
        cfg.destroyerMounts ||
        (HB.Data.cloneDestroyerPresetMounts ? HB.Data.cloneDestroyerPresetMounts(this.destroyerPreset) : {});
      this.destroyerMounts = sanitizeMountMap('destroyer_mk1', srcDestMounts);
      this.cruiserPreset = cfg.cruiserPreset || 'line_breaker';
      const srcCruisMounts =
        cfg.cruiserMounts ||
        (HB.Data.cloneCruiserPresetMounts ? HB.Data.cloneCruiserPresetMounts(this.cruiserPreset) : {});
      this.cruiserMounts = sanitizeMountMap('cruiser_mk1', srcCruisMounts);
      this.bomberPreset = cfg.bomberPreset || 'thermite_striker';
      const srcBomberMounts =
        cfg.bomberMounts ||
        (HB.Data.cloneBomberPresetMounts ? HB.Data.cloneBomberPresetMounts(this.bomberPreset) : {});
      this.bomberMounts = sanitizeMountMap('bomber_mk1', srcBomberMounts);
      this.autoSafetyFloor = cfg.autoSafetyFloor !== undefined ? cfg.autoSafetyFloor : 0.25;

      const ctx = { cbs };
      this._bindDeckTabsAndGuide(ctx);
      this._bindMissionModeControls(ctx);
      this._bindFleetMatchupSteppers(ctx);
      this._bindSectorAndConvoyControls(ctx);
      this._bindFighterArmoryControls(ctx);
      this._bindWarshipRefitControls(ctx);
      this._bindSubsystemAndBattleControls(ctx);
      this._bindFactionPickerControls(ctx);

      this._syncMatchupModeUI();
      this._syncFactionPickersUI();
      this.setActiveTab('mission');
    },

    _bindDeckTabsAndGuide(ctx) {
      // 0. Command Deck Tab Navigation + ? GUIDE Popover
      if (this.elCommandTabs && !this._tabsBound) {
        const tabs = this.elCommandTabs.querySelectorAll('.cmd-tab');
        tabs.forEach((tab) => {
          tab.addEventListener('click', () => {
            this.setActiveTab(tab.dataset.tab);
          });
        });

        const navBtns = document.querySelectorAll('[data-goto-tab]');
        navBtns.forEach((btn) => {
          btn.addEventListener('click', () => {
            this.setActiveTab(btn.dataset.gotoTab);
          });
        });

        this._createPopover({
          toggleBtn: this.elBtnGuide,
          closeBtn: this.elBtnCloseGuide,
          panel: this.elGuidePopover,
          isOpen: () => this.guideOpen,
          setOpen: (open) => this.setGuideOpen(open)
        });
        this._tabsBound = true;
      }
    },

    _bindMissionModeControls(ctx) {
      const { cbs } = ctx;
      // 1. Unified Mission Picker (Skirmish | Convoy Escort | Orbital Siege | Last Stand)
      if (this.elPickerMissionType && !this._missionTypeBound) {
        const cards = this.elPickerMissionType.querySelectorAll('.mode-card');
        cards.forEach((card) => {
          card.addEventListener('click', () => {
            const m = card.dataset.mission;
            if (m === 'convoy' || m === 'convoy_escort' || m === 'convoy_raid') {
              this.gameMode = 'convoy';
              if (m === 'convoy_raid') this.convoySide = 'raid';
              else if (m === 'convoy_escort') this.convoySide = 'escort';
              this.convoyHull = this.playerShipClass;
              this.convoyArena = this.arenaMode === 'planet' ? 'planet' : 'asteroids';
              if (cbs.onPickConvoyHull) cbs.onPickConvoyHull(this.convoyHull);
              if (cbs.onPickConvoySide) cbs.onPickConvoySide(this.convoySide);
              if (cbs.onPickConvoyArena) cbs.onPickConvoyArena(this.convoyArena);
              if (cbs.onPickGameMode) cbs.onPickGameMode('convoy');
            } else if (m === 'siege') {
              this.gameMode = 'siege';
              if (cbs.onPickGameMode) cbs.onPickGameMode('siege');
            } else if (m === 'survival') {
              this.gameMode = 'survival';
              if (cbs.onPickGameMode) cbs.onPickGameMode('survival');
            } else {
              this.gameMode = 'skirmish';
              if (cbs.onPickGameMode) cbs.onPickGameMode('skirmish');
            }
            this._syncMatchupModeUI();
          });
        });
        this._missionTypeBound = true;
      }

      this._bindSegmented(this.elPickerSiegeSide, {
        boundKey: '_siegeSideBound',
        dataKey: 'siegeSide',
        getValue: () => this.siegeSide,
        normalize: (v) => (v === 'offense' ? 'offense' : 'defense'),
        onSelect: (v) => {
          this.siegeSide = v;
          if (cbs.onPickSiegeSide) cbs.onPickSiegeSide(this.siegeSide);
          this._syncMatchupModeUI();
        }
      });

      this._bindSegmented(this.elPickerSiegeDuration, {
        boundKey: '_siegeDurationBound',
        dataKey: 'siegeDuration',
        getValue: () => this.siegeDuration,
        normalize: (v) => (v === '5m' ? '5m' : '3m'),
        onSelect: (v) => {
          this.siegeDuration = v;
          if (cbs.onPickSiegeDuration) cbs.onPickSiegeDuration(this.siegeDuration);
          this._syncMatchupModeUI();
        }
      });

      this._bindSegmented(this.elPickerSurvivalMode, {
        boundKey: '_survivalModeBound',
        dataKey: 'survivalMode',
        getValue: () => this.survivalMode,
        normalize: (v) => (v === 'endless' ? 'endless' : 'gauntlet'),
        onSelect: (v) => {
          this.survivalMode = v;
          if (cbs.onPickSurvivalMode) cbs.onPickSurvivalMode(this.survivalMode);
          this._syncMatchupModeUI();
        }
      });

      this._bindSegmented(this.elPickerSurvivalIntensity, {
        boundKey: '_survivalIntensityBound',
        dataKey: 'survivalIntensity',
        getValue: () => this.survivalIntensity,
        normalize: (v) => (v === 'brutal' ? 'brutal' : 'standard'),
        onSelect: (v) => {
          this.survivalIntensity = v;
          if (cbs.onPickSurvivalIntensity) cbs.onPickSurvivalIntensity(this.survivalIntensity);
          this._syncMatchupModeUI();
        }
      });

      this._bindSegmented(this.elPickerConvoySide, {
        boundKey: '_convoySideBound',
        selector: '.seg-btn, .convoy-card',
        dataKey: 'convoySide',
        getValue: () => this.convoySide,
        normalize: (v) => (v === 'raid' ? 'raid' : 'escort'),
        onSelect: (v) => {
          this.convoySide = v;
          if (cbs.onPickConvoySide) cbs.onPickConvoySide(this.convoySide);
          this._syncMatchupModeUI();
        }
      });
    },

    _bindFleetMatchupSteppers(ctx) {
      const { cbs } = ctx;
      // 2. Unified Fleet Matchup: Piloted Flagship + Allied & Enemy Steppers
      if (this.elPickerPlayerHull && !this._forceBuilderBound) {
        const hullCards = this.elPickerPlayerHull.querySelectorAll('.flagship-pill, .ship-class-card');
        hullCards.forEach((card) => {
          card.addEventListener('click', () => {
            const prevHull = this.playerShipClass;
            const nextHull = this._normalizeShipClass(card.dataset.hull);
            if (
              this.gameMode === 'skirmish' &&
              nextHull !== prevHull &&
              sumFleetMap(this.allyFleet) === 0 &&
              sumFleetMap(this.enemyFleet) === 1 &&
              (this.enemyFleet[prevHull] || 0) === 1
            ) {
              this.enemyFleet = makeFleet();
              this.enemyFleet[nextHull] = 1;
            }
            this.playerShipClass = nextHull;
            this.convoyHull = nextHull;
            if (cbs.onPickConvoyHull) cbs.onPickConvoyHull(nextHull);
            this._notifyForceChanged();
          });
        });
      }

      if (this.elPickerAllyFleet && !this._forceBuilderBound) {
        const stepBtns = this.elPickerAllyFleet.querySelectorAll('.stepper-btn');
        stepBtns.forEach((btn) => {
          btn.addEventListener('click', () => {
            if (btn.disabled) return;
            const hull = this._normalizeShipClass(btn.dataset.hull);
            const delta = parseInt(btn.dataset.delta, 10) || 0;
            const maxVal = ALLY_FLEET_MAX[hull] || 0;
            const cur = this.allyFleet[hull] || 0;
            const next = HB.Math.clamp(cur + delta, 0, maxVal);
            if (next === cur) return;
            this.allyFleet[hull] = next;
            this._notifyForceChanged();
          });
        });
      }

      if (this.elBtnResetAllies && !this._forceBuilderBound) {
        this.elBtnResetAllies.addEventListener('click', () => {
          this.allyFleet = {
            fighter_mk1: 0,
            bomber_mk1: 0,
            corvette_mk1: 0,
            frigate_mk1: 0,
            destroyer_mk1: 0,
            cruiser_mk1: 0
          };
          this._notifyForceChanged();
        });
      }

      if (this.elPickerEnemyFleet && !this._forceBuilderBound) {
        const stepBtns = this.elPickerEnemyFleet.querySelectorAll('.stepper-btn');
        stepBtns.forEach((btn) => {
          btn.addEventListener('click', () => {
            if (btn.disabled) return;
            const hull = this._normalizeShipClass(btn.dataset.hull);
            const delta = parseInt(btn.dataset.delta, 10) || 0;
            const maxVal = ENEMY_FLEET_MAX[hull] || 0;
            const cur = this.enemyFleet[hull] || 0;
            const totalBefore = sumFleetMap(this.enemyFleet);
            if (delta < 0 && totalBefore <= 1) return;
            const next = HB.Math.clamp(cur + delta, 0, maxVal);
            if (next === cur) return;
            this.enemyFleet[hull] = next;
            this._notifyForceChanged();
          });
        });
      }

      this._forceBuilderBound = true;
    },

    _bindSectorAndConvoyControls(ctx) {
      const { cbs } = ctx;
      // 3. Shared Sector Environment Selector (applies cleanly to both Skirmish & Convoy)
      this._bindSegmented(this.elPickerArena, {
        boundKey: '_arenaBound',
        dataKey: 'arena',
        getValue: () => this.arenaMode,
        skipDisabled: true,
        onSelect: (chosen) => {
          this.arenaMode = chosen;
          if (chosen === 'planet' || chosen === 'asteroids') {
            this.convoyArena = chosen;
            if (cbs.onPickConvoyArena) cbs.onPickConvoyArena(this.convoyArena);
          }
          if (cbs.onPickArena) cbs.onPickArena(this.arenaMode);
          this._syncMatchupModeUI();
        }
      });

      if (this.elSelectEnemyPreset && !this._enemySelectBound) {
        this.elSelectEnemyPreset.addEventListener('change', () => {
          const val = this.elSelectEnemyPreset.value || 'random';
          const enemyKind = this._getEnemyForceKind();
          if (enemyKind === 'cruiser') {
            this.enemyCruiserPreset = val;
            if (this.callbacks.onPickEnemyCruiserPreset) {
              this.callbacks.onPickEnemyCruiserPreset(val);
            }
          } else if (enemyKind === 'destroyer') {
            this.enemyDestroyerPreset = val;
            if (this.callbacks.onPickEnemyDestroyerPreset) {
              this.callbacks.onPickEnemyDestroyerPreset(val);
            }
          } else if (enemyKind === 'frigate') {
            this.enemyFrigatePreset = val;
            if (this.callbacks.onPickEnemyFrigatePreset) {
              this.callbacks.onPickEnemyFrigatePreset(val);
            }
          } else if (enemyKind === 'corvette') {
            this.enemyCorvettePreset = val;
            if (this.callbacks.onPickEnemyCorvettePreset) {
              this.callbacks.onPickEnemyCorvettePreset(val);
            }
          } else if (enemyKind === 'bomber') {
            this.enemyBomberPreset = val;
            if (this.callbacks.onPickEnemyPreset) {
              this.callbacks.onPickEnemyPreset(val);
            }
          } else {
            this.enemyPreset = val;
            if (this.callbacks.onPickEnemyPreset) {
              this.callbacks.onPickEnemyPreset(val);
            }
          }
        });
        this._enemySelectBound = true;
      }

      // Convoy Route Duration toggle (3m Quick | 10m Full)
      this._bindSegmented(this.elPickerConvoyDuration, {
        boundKey: '_convoyDurBound',
        selector: '.seg-btn, .convoy-card',
        dataKey: 'convoyDuration',
        getValue: () => this.convoyDuration,
        syncSelectedOnClick: true,
        onSelect: (val) => {
          this.convoyDuration = val;
          this._syncMatchupModeUI();
          if (cbs.onPickConvoyDuration) cbs.onPickConvoyDuration(this.convoyDuration);
        }
      });

      this._bindSegmented(this.elPickerAllyAiDifficulty, {
        boundKey: '_allyAiDifficultyBound',
        dataKey: 'difficulty',
        getValue: () => this.allyAiDifficulty,
        normalize: (v) => v || 'veteran',
        syncSelectedOnClick: true,
        onSelect: (diff) => {
          this.allyAiDifficulty = diff;
          this.allyAiSkillLevel = null;
          if (this.elSelectAllyAiLevel) this.elSelectAllyAiLevel.value = '0';
          if (cbs.onPickAllyAiDifficulty) cbs.onPickAllyAiDifficulty(diff);
          if (cbs.onPickAllyAiLevel) cbs.onPickAllyAiLevel(null);
        }
      });

      this._bindSegmented(this.elPickerEnemyAiDifficulty, {
        boundKey: '_enemyAiDifficultyBound',
        dataKey: 'difficulty',
        getValue: () => this.enemyAiDifficulty,
        normalize: (v) => v || 'veteran',
        syncSelectedOnClick: true,
        onSelect: (diff) => {
          this.enemyAiDifficulty = diff;
          this.aiDifficulty = diff;
          this.enemyAiSkillLevel = null;
          if (this.elSelectEnemyAiLevel) this.elSelectEnemyAiLevel.value = '0';
          if (cbs.onPickEnemyAiDifficulty) cbs.onPickEnemyAiDifficulty(diff);
          else if (cbs.onPickAiDifficulty) cbs.onPickAiDifficulty(diff);
          if (cbs.onPickEnemyAiLevel) cbs.onPickEnemyAiLevel(null);
        }
      });

      const syncTierButtons = (container, diff) => {
        if (!container) return;
        const btns = container.querySelectorAll('.seg-btn');
        for (let i = 0; i < btns.length; i++) {
          btns[i].classList.toggle('selected', btns[i].dataset.difficulty === diff);
        }
      };

      if (this.elSelectAllyAiLevel && !this._allyAiLevelBound) {
        this._allyAiLevelBound = true;
        this.elSelectAllyAiLevel.addEventListener('change', () => {
          const raw = parseInt(this.elSelectAllyAiLevel.value, 10) || 0;
          const lvl = raw >= 1 && raw <= 10 ? raw : null;
          this.allyAiSkillLevel = lvl;
          if (lvl !== null) {
            const diff = lvl <= 3 ? 'rookie' : lvl <= 7 ? 'veteran' : 'ace';
            this.allyAiDifficulty = diff;
            syncTierButtons(this.elPickerAllyAiDifficulty, diff);
            if (cbs.onPickAllyAiDifficulty) cbs.onPickAllyAiDifficulty(diff);
          }
          if (cbs.onPickAllyAiLevel) cbs.onPickAllyAiLevel(lvl);
        });
      }

      if (this.elSelectEnemyAiLevel && !this._enemyAiLevelBound) {
        this._enemyAiLevelBound = true;
        this.elSelectEnemyAiLevel.addEventListener('change', () => {
          const raw = parseInt(this.elSelectEnemyAiLevel.value, 10) || 0;
          const lvl = raw >= 1 && raw <= 10 ? raw : null;
          this.enemyAiSkillLevel = lvl;
          if (lvl !== null) {
            const diff = lvl <= 3 ? 'rookie' : lvl <= 7 ? 'veteran' : 'ace';
            this.enemyAiDifficulty = diff;
            this.aiDifficulty = diff;
            syncTierButtons(this.elPickerEnemyAiDifficulty, diff);
            if (cbs.onPickEnemyAiDifficulty) cbs.onPickEnemyAiDifficulty(diff);
            else if (cbs.onPickAiDifficulty) cbs.onPickAiDifficulty(diff);
          }
          if (cbs.onPickEnemyAiLevel) cbs.onPickEnemyAiLevel(lvl);
        });
      }

      // 4. Quick Warship Preset <select> bindings (Tab 1 & Tab 2 stay synced)
      if (!this._presetSelectsBound) {
        const onPresetChange = (sel) => {
          if (!sel) return;
          sel.addEventListener('change', () => {
            this._applyWarshipPreset(sel.value);
          });
        };
        onPresetChange(this.elCorvettePresetSelect);
        this._presetSelectsBound = true;
      }
    },

    _bindFighterArmoryControls(ctx) {
      const { cbs } = ctx;
      // 5. Fighter Interactive Blueprint + Fighter-Legal Small Weapon Armory
      const smallWeapons = HB.Data.getWeaponsForMountSize('small').filter((w) => !w.excludeFromFighters);
      const gunWeapons = smallWeapons.filter((w) => {
        const r = getWeaponSfbRole(w);
        return r === 'steady' || r === 'pd' || r === 'ion';
      });
      const strikeWeapons = smallWeapons.filter((w) => {
        const r = getWeaponSfbRole(w);
        return r === 'heavy' || r === 'tactical';
      });

      const equipPrimary = (weaponId) => {
        this.selectedPrimary = weaponId;
        this.selectedFighterMountId = 'wing_port';
        this.inspectedFighterWeaponId = weaponId;
        this._syncWeaponSelectionUI();
        if (cbs.onPickPrimary) cbs.onPickPrimary(weaponId);
      };
      const equipSecondary = (weaponId) => {
        this.selectedSecondary = weaponId;
        this.selectedFighterMountId = 'wing_stbd';
        this.inspectedFighterWeaponId = weaponId;
        this._syncWeaponSelectionUI();
        if (cbs.onPickSecondary) cbs.onPickSecondary(weaponId);
      };

      if (this.elFighterBlueprint && !this._fighterBpBound) {
        const getFighterPt = (e) => {
          const rect = this.elFighterBlueprint.getBoundingClientRect();
          const lw = this.elFighterBlueprint._logicalW || this.elFighterBlueprint.width;
          const lh = this.elFighterBlueprint._logicalH || this.elFighterBlueprint.height;
          const sx = lw / Math.max(rect.width, 1);
          const sy = lh / Math.max(rect.height, 1);
          return { x: (e.clientX - rect.left) * sx, y: (e.clientY - rect.top) * sy };
        };
        this.elFighterBlueprint.addEventListener('mousemove', (e) => {
          const p = getFighterPt(e);
          const hit = this._getBlueprintMountAt(this.elFighterBlueprint, 'fighter_mk1', p.x, p.y);
          if (hit !== this.hoveredFighterMountId) {
            this.hoveredFighterMountId = hit;
            this.elFighterBlueprint.style.cursor = hit ? 'pointer' : 'crosshair';
            this.redrawFighterBlueprint();
          }
        });
        this.elFighterBlueprint.addEventListener('mouseleave', () => {
          if (this.hoveredFighterMountId !== null) {
            this.hoveredFighterMountId = null;
            this.redrawFighterBlueprint();
          }
        });
        this.elFighterBlueprint.addEventListener('click', (e) => {
          const p = getFighterPt(e);
          const hit = this._getBlueprintMountAt(this.elFighterBlueprint, 'fighter_mk1', p.x, p.y);
          if (hit) {
            this.selectedFighterMountId = hit;
            this.inspectedFighterWeaponId =
              hit === 'wing_stbd' ? this.selectedSecondary : this.selectedPrimary;
            this._renderWeaponDetailFooter(
              this.elFighterWeaponDetail,
              this.inspectedFighterWeaponId
            );
            this.redrawFighterBlueprint();
          }
        });
        this._fighterBpBound = true;
      }

      if (this.elWeaponArmory) {
        this.elWeaponArmory.innerHTML = '';
        this.weaponCardMap = {};

        if (!this._armoryContextBound) {
          this.elWeaponArmory.addEventListener('contextmenu', (e) => e.preventDefault());
          this._armoryContextBound = true;
        }

        const buildColumn = (title, headerClass, list, slotRole) =>
          this._buildPickerGroup(title, headerClass, list, {
            withTriggerBadges: true,
            onButton: (w, btn) => {
              const badgesEl = btn.querySelector('.trigger-badges');
              this.weaponCardMap[w.id] = { btn, badgesEl };
            },
            onInspect: (w) => {
              this.inspectedFighterWeaponId = w.id;
              this._renderWeaponDetailFooter(this.elFighterWeaponDetail, w.id);
            },
            onSelect: (w) => {
              if (slotRole === 'secondary') equipSecondary(w.id);
              else equipPrimary(w.id);
            },
            onContextMenu: (w) => {
              if (slotRole === 'secondary') equipSecondary(w.id);
              else equipPrimary(w.id);
            }
          });

        this.elWeaponArmory.appendChild(
          buildColumn('DIRECT GUNS · LMB', 'group-steady', gunWeapons, 'primary')
        );
        this.elWeaponArmory.appendChild(
          buildColumn('STRIKE ORDNANCE · RMB', 'group-heavy', strikeWeapons, 'secondary')
        );
        this._syncWeaponSelectionUI();
      }
    },

    _bindWarshipRefitControls(ctx) {
      const { cbs } = ctx;
      // 6. Warship Blueprint Refit Controls (Mirror Toggle, AUTO Floor, Interactive Canvas, Channel Pills)
      if (this.elChkMirrorPairs) {
        this.elChkMirrorPairs.checked = this.mirrorPairs;
        this.elChkMirrorPairs.addEventListener('change', () => {
          this.mirrorPairs = Boolean(this.elChkMirrorPairs.checked);
          this._renderMountInspector();
          this.redrawWarshipBlueprint();
        });
      }

      const floorPills = document.querySelectorAll('.floor-pill');
      floorPills.forEach((pill) => {
        const val = parseFloat(pill.dataset.floor);
        pill.classList.toggle('selected', Math.abs(val - this.autoSafetyFloor) < 0.01);
        pill.addEventListener('click', () => {
          this.autoSafetyFloor = parseFloat(pill.dataset.floor);
          floorPills.forEach((p) => p.classList.toggle('selected', p === pill));
          if (cbs.onPickAutoFloor) cbs.onPickAutoFloor(this.autoSafetyFloor);
        });
      });

      if (this.elInspectorChannels) {
        const chPills = this.elInspectorChannels.querySelectorAll('.channel-pill');
        chPills.forEach((pill) => {
          pill.addEventListener('click', () => {
            this._applyWarshipMountChange(this.selectedMountId, { group: pill.dataset.group });
          });
        });
      }

      if (this.elBlueprintCanvas && !this._blueprintBound) {
        const getCanvasPt = (e) => {
          const rect = this.elBlueprintCanvas.getBoundingClientRect();
          const lw = this.elBlueprintCanvas._logicalW || this.elBlueprintCanvas.width;
          const lh = this.elBlueprintCanvas._logicalH || this.elBlueprintCanvas.height;
          const sx = lw / Math.max(rect.width, 1);
          const sy = lh / Math.max(rect.height, 1);
          return {
            x: (e.clientX - rect.left) * sx,
            y: (e.clientY - rect.top) * sy
          };
        };

        this.elBlueprintCanvas.addEventListener('mousemove', (e) => {
          const hullId = this._isWarshipHull() ? this._getActivePlayerHullId() : 'corvette_mk1';
          const pt = getCanvasPt(e);
          const hit = this._getBlueprintMountAt(this.elBlueprintCanvas, hullId, pt.x, pt.y);
          if (hit !== this.hoveredMountId) {
            this.hoveredMountId = hit;
            this.elBlueprintCanvas.style.cursor = hit ? 'pointer' : 'crosshair';
            this.redrawWarshipBlueprint();
          }
        });

        this.elBlueprintCanvas.addEventListener('mouseleave', () => {
          if (this.hoveredMountId !== null) {
            this.hoveredMountId = null;
            this.redrawWarshipBlueprint();
          }
        });

        this.elBlueprintCanvas.addEventListener('click', (e) => {
          const hullId = this._isWarshipHull() ? this._getActivePlayerHullId() : 'corvette_mk1';
          const pt = getCanvasPt(e);
          const hit = this._getBlueprintMountAt(this.elBlueprintCanvas, hullId, pt.x, pt.y);
          if (hit) {
            const shipDef = HB.Data.getShipDef(hullId);
            const hitMount = (shipDef.mounts || []).find((m) => m.id === hit);
            const bat = this._getBatteryForMount(shipDef, hitMount);
            // Clicking a specific turret in a multi-mount LMB battery lets power users customize per-mount!
            this.batteryEditMode = Boolean(
              (hitMount && hitMount.linkedBank) || !bat || bat.mounts.length <= 1
            );
            this.previewWeaponId = null;
            this.selectedMountId = hit;
            this.selectedMountByHull[hullId] = hit;
            this._renderMountInspector();
            this.redrawWarshipBlueprint();
          }
        });
        if (this.elInspectorWeapons) {
          this.elInspectorWeapons.addEventListener('mouseleave', () => {
            if (this.previewWeaponId !== null) {
              this.previewWeaponId = null;
              this.redrawWarshipBlueprint();
            }
          });
        }
        if (this.elBtnSyncBattery) {
          this.elBtnSyncBattery.addEventListener('click', () => {
            const hullId = this._isWarshipHull() ? this._getActivePlayerHullId() : 'corvette_mk1';
            const shipDef = HB.Data.getShipDef(hullId);
            const mountsMap = this._getActiveWarshipMountsMap(hullId);
            const mount = (shipDef.mounts || []).find((m) => m.id === this.selectedMountId);
            this.batteryEditMode = true;
            this.previewWeaponId = null;
            if (mount) {
              const cur = mountsMap[mount.id] || { weaponId: mount.defaultWeapon, group: mount.defaultGroup };
              this._applyWarshipMountChange(mount.id, { weaponId: cur.weaponId, group: cur.group });
            } else {
              this._renderMountInspector();
              this.redrawWarshipBlueprint();
            }
          });
        }
        this._blueprintBound = true;
      }
    },

    _bindSubsystemAndBattleControls(ctx) {
      const { cbs } = ctx;
      // 7. Tab 3 Subsystems: 4 Spacious Sidegrade Groups (REACTOR, ENGINE, SHIELD, ARMOR)
      if (this.elPickerSubsystems && HB.Data.SUBSYSTEMS && HB.Data.SUBSYSTEM_ORDER) {
        this.elPickerSubsystems.innerHTML = '';
        this.subsystemGroupRefs = {};

        HB.Data.SUBSYSTEM_ORDER.forEach((slotId) => {
          const slotDef = HB.Data.SUBSYSTEMS[slotId];
          const groupCard = document.createElement('div');
          groupCard.className = 'subsystem-group-card';
          groupCard.dataset.subsystemSlot = slotId;

          const head = document.createElement('div');
          head.className = 'subsystem-group-head';
          head.innerHTML = `
            <span class="subsystem-group-label">${slotDef.label}</span>
            <span class="subsystem-active-tag"></span>
          `;
          const labelEl = head.querySelector('.subsystem-group-label');
          const activeTagEl = head.querySelector('.subsystem-active-tag');
          groupCard.appendChild(head);

          const optGrid = document.createElement('div');
          optGrid.className = 'subsystem-options-grid';
          optGrid.setAttribute('role', 'radiogroup');
          optGrid.setAttribute('aria-label', slotDef.label);

          const cards = [];
          slotDef.options.forEach((opt) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'subsystem-option-card';
            btn.dataset.slotId = slotId;
            btn.dataset.optionId = opt.id;
            btn.title = `${slotDef.label}: ${opt.name} — ${opt.summary}`;
            btn.innerHTML = `
              <span class="sub-opt-name">${opt.name}</span>
              <span class="sub-opt-pro">${opt.proText}</span>
              <span class="sub-opt-con">${opt.conText}</span>
            `;
            const nameEl = btn.querySelector('.sub-opt-name');
            const proEl = btn.querySelector('.sub-opt-pro');
            const conEl = btn.querySelector('.sub-opt-con');

            btn.addEventListener('click', () => {
              this.selectedSubsystems[slotId] = opt.id;
              this._syncSubsystemGroupUI(slotId);
              this._renderSubsystemsStatBars();
              this._renderWeaponsReactorLoad();
              this.redrawSubsystemsSchematic();
              this._renderMissionReadiness();
              this.redrawFighterBlueprint();
              if (cbs.onPickSubsystem) {
                cbs.onPickSubsystem(slotId, opt.id, Object.assign({}, this.selectedSubsystems));
              }
            });

            optGrid.appendChild(btn);
            cards.push({ optionId: opt.id, btn, nameEl, proEl, conEl });
          });

          groupCard.appendChild(optGrid);
          this.elPickerSubsystems.appendChild(groupCard);
          this.subsystemGroupRefs[slotId] = { groupCard, labelEl, activeTagEl, optGrid, cards };
        });
      }

      // Pass 1 & Pass 2 In-Battle Tactical HUD Button Bindings ([V] ARCS, [H] KEYS & 3-Key Allied Fleet Orders)
      if (!this._tacticalHudBound) {
        this._tacticalHudBound = true;
        if (this.elBtnToggleArcs) {
          this.elBtnToggleArcs.addEventListener('click', (e) => {
            e.stopPropagation();
            if (this.callbacks && this.callbacks.onToggleArcs) {
              this.callbacks.onToggleArcs();
            }
          });
        }
        if (this.elBtnToggleKeys) {
          this.elBtnToggleKeys.addEventListener('click', (e) => {
            e.stopPropagation();
            if (this.callbacks && this.callbacks.onToggleKeys) {
              this.callbacks.onToggleKeys();
            }
          });
        }
        if (this.elFleetOrderBtns && this.elFleetOrderBtns.length > 0) {
          this.elFleetOrderBtns.forEach((btn) => {
            btn.addEventListener('click', (e) => {
              e.stopPropagation();
              const order = btn.dataset.fleetOrder;
              if (order && this.callbacks && this.callbacks.onSetFleetOrder) {
                this.callbacks.onSetFleetOrder(order);
              }
            });
          });
        }
      }
    },

    _bindFactionPickerControls(ctx) {
      // 8. Aravel System 4-Faction Pickers, Aravel Union Presence & Faction Arsenal Filter
      if (!this._factionPickersBound) {
        if (this.elPickerPlayerFaction) {
          this.elPickerPlayerFaction.querySelectorAll('.faction-pill').forEach((btn) => {
            btn.addEventListener('click', () => {
              const fid = btn.dataset.faction || 'treaty';
              if (fid === this.playerFaction) return;
              this.playerFaction = fid;
              const f = HB.Factions ? HB.Factions.getFaction(fid) : null;
              if (f) {
                this.selectedSubsystems = HB.Data.normalizeSubsystems
                  ? HB.Data.normalizeSubsystems(f.defaultSubsystems, fid)
                  : Object.assign({}, f.defaultSubsystems);
                if (!this.unlockAllWeapons && f.defaultLoadouts) {
                  const matchPreset = (presetsMap, mountsObj) => {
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
                  if (Array.isArray(f.defaultLoadouts.fighter_mk1)) {
                    this.selectedPrimary = f.defaultLoadouts.fighter_mk1[0];
                    this.selectedSecondary = f.defaultLoadouts.fighter_mk1[1];
                  }
                  if (f.defaultLoadouts.bomber_mk1) {
                    const outB = {};
                    Object.keys(f.defaultLoadouts.bomber_mk1).forEach((k) => {
                      const e = f.defaultLoadouts.bomber_mk1[k];
                      outB[k] = { weaponId: e.weapon, group: e.group };
                    });
                    this.bomberMounts = outB;
                    this.bomberPreset = matchPreset(HB.Data && HB.Data.BOMBER_PRESETS, outB);
                  }
                  if (f.defaultLoadouts.corvette_mk1) {
                    const outC = {};
                    Object.keys(f.defaultLoadouts.corvette_mk1).forEach((k) => {
                      const e = f.defaultLoadouts.corvette_mk1[k];
                      outC[k] = { weaponId: e.weapon, group: e.group };
                    });
                    this.corvetteMounts = outC;
                    this.corvettePreset = matchPreset(HB.Data && HB.Data.CORVETTE_PRESETS, outC);
                  }
                  if (f.defaultLoadouts.frigate_mk1) {
                    const outF = {};
                    Object.keys(f.defaultLoadouts.frigate_mk1).forEach((k) => {
                      const e = f.defaultLoadouts.frigate_mk1[k];
                      outF[k] = { weaponId: e.weapon, group: e.group };
                    });
                    this.frigateMounts = outF;
                    this.frigatePreset = matchPreset(HB.Data && HB.Data.FRIGATE_PRESETS, outF);
                  }
                  if (f.defaultLoadouts.destroyer_mk1) {
                    const outD = {};
                    Object.keys(f.defaultLoadouts.destroyer_mk1).forEach((k) => {
                      const e = f.defaultLoadouts.destroyer_mk1[k];
                      outD[k] = { weaponId: e.weapon, group: e.group };
                    });
                    this.destroyerMounts = outD;
                    this.destroyerPreset = matchPreset(HB.Data && HB.Data.DESTROYER_PRESETS, outD);
                  }
                  if (f.defaultLoadouts.cruiser_mk1) {
                    const outCr = {};
                    Object.keys(f.defaultLoadouts.cruiser_mk1).forEach((k) => {
                      const e = f.defaultLoadouts.cruiser_mk1[k];
                      outCr[k] = { weaponId: e.weapon, group: e.group };
                    });
                    this.cruiserMounts = outCr;
                    this.cruiserPreset = matchPreset(HB.Data && HB.Data.CRUISER_PRESETS, outCr);
                  }
                }
              }
              if (this.callbacks && this.callbacks.onPickPlayerFaction) {
                this.callbacks.onPickPlayerFaction(fid);
              }
              const activeHullId = this._getActivePlayerHullId();
              if (typeof this._renderWarshipPresetSelects === 'function') {
                this._renderWarshipPresetSelects(activeHullId);
              }
              this._renderLoadoutPresetCards('refit-presets-grid');
              this._renderLoadoutPresetCards('camp-ready-presets-grid');
              this._syncFactionPickersUI();
              this._syncForceBuilderUI();
              this._syncWeaponSelectionUI();
              this._renderMountInspector();
              this._syncAllSubsystemsUI();
              this.redrawAllBlueprints();
            });
          });
        }

        if (this.elPickerEnemyFaction) {
          this.elPickerEnemyFaction.querySelectorAll('.faction-pill').forEach((btn) => {
            btn.addEventListener('click', () => {
              const fid = btn.dataset.faction || 'concord';
              this.enemyFaction = fid;
              if (this.callbacks && this.callbacks.onPickEnemyFaction) {
                this.callbacks.onPickEnemyFaction(fid);
              }
              this._syncFactionPickersUI();
              this._renderFleetMatchupVisual();
            });
          });
        }

        if (this.elPickerUnionPresence) {
          this.elPickerUnionPresence.querySelectorAll('.seg-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
              const mode = btn.dataset.union || 'none';
              this.unionPresence = mode;
              if (this.callbacks && this.callbacks.onPickUnionPresence) {
                this.callbacks.onPickUnionPresence(mode);
              }
              this._syncFactionPickersUI();
            });
          });
        }

        if (this.elChkUnlockAllWeapons) {
          this.elChkUnlockAllWeapons.addEventListener('change', () => {
            this.unlockAllWeapons = Boolean(this.elChkUnlockAllWeapons.checked);
            if (this.callbacks && this.callbacks.onToggleUnlockAllWeapons) {
              this.callbacks.onToggleUnlockAllWeapons(this.unlockAllWeapons);
            }
            this._syncFactionPickersUI();
            this._renderMountInspector();
          });
        }

        this._factionPickersBound = true;
      }
    },

    /** Synchronize Player/Enemy Faction pills, Aravel Union presence, and Fighter Arsenal filtering */
    _syncFactionPickersUI() {
      const pFac = HB.Factions ? HB.Factions.getFaction(this.playerFaction) : null;
      const eFac = HB.Factions ? HB.Factions.getFaction(this.enemyFaction) : null;

      if (this.elPickerPlayerFaction) {
        this.elPickerPlayerFaction.querySelectorAll('.faction-pill').forEach((btn) => {
          const isSel = btn.dataset.faction === this.playerFaction;
          btn.classList.toggle('selected', isSel);
          btn.setAttribute('aria-checked', isSel ? 'true' : 'false');
        });
      }
      if (this.elPlayerFactionMeta && pFac) {
        const activeHullId = this._getActivePlayerHullId();
        const isStrikeHull = activeHullId === 'fighter_mk1' || activeHullId === 'bomber_mk1';
        if (isStrikeHull && HB.Data && typeof HB.Data.getShipDef === 'function') {
          const sDef = HB.Data.getShipDef(activeHullId);
          const hm = pFac.hullMods || {};
          const hp = Math.round((sDef.maxHull || 205) * (hm.maxHullMult || 1));
          const spd = Math.round((sDef.maxCruiseSpeed || 350) * (hm.maxCruiseSpeedMult || 1));
          const turnDeg = Math.round((sDef.turnRate || 2.5) * (hm.turnRateMult || 1) * HB.Math.RAD_TO_DEG);
          this.elPlayerFactionMeta.textContent = `${hp} HP · ${spd} m/s · ${turnDeg}°/s (No Shields)`;
        } else {
          this.elPlayerFactionMeta.textContent = `${pFac.reactorType} · ${pFac.shieldType}`;
        }
      }

      if (this.elPickerEnemyFaction) {
        this.elPickerEnemyFaction.querySelectorAll('.faction-pill').forEach((btn) => {
          const isSel = btn.dataset.faction === this.enemyFaction;
          btn.classList.toggle('selected', isSel);
          btn.setAttribute('aria-checked', isSel ? 'true' : 'false');
        });
      }
      if (this.elEnemyFactionMeta && eFac) {
        this.elEnemyFactionMeta.textContent = `${eFac.reactorType} · ${eFac.shieldType}`;
      }

      if (this.elPickerUnionPresence) {
        this.elPickerUnionPresence.querySelectorAll('.seg-btn').forEach((btn) => {
          const isSel = btn.dataset.union === this.unionPresence;
          btn.classList.toggle('selected', isSel);
          btn.setAttribute('aria-checked', isSel ? 'true' : 'false');
        });
      }

      if (this.elChkUnlockAllWeapons) {
        this.elChkUnlockAllWeapons.checked = Boolean(this.unlockAllWeapons);
      }
      if (this.elArsenalFilterLabel) {
        this.elArsenalFilterLabel.textContent = this.unlockAllWeapons
          ? 'ALL FACTIONS UNLOCKED'
          : `MIX ALL FACTIONS (${pFac ? pFac.shortName : 'FACTION'} ONLY)`;
      }

      // Filter Fighter Armory cards by active faction arsenal unless sandbox unlocked
      if (this.weaponCardMap) {
        const fid = this.playerFaction || 'treaty';
        Object.keys(this.weaponCardMap).forEach((wId) => {
          const entry = this.weaponCardMap[wId];
          if (!entry || !entry.btn) return;
          const isEquipped = wId === this.selectedPrimary || wId === this.selectedSecondary;
          const allowed =
            this.unlockAllWeapons ||
            isEquipped ||
            !HB.Factions ||
            HB.Factions.isWeaponAllowedForFaction(fid, wId, 'small');
          entry.btn.classList.toggle('hidden', !allowed);
        });
        const armoryGrid = document.getElementById('weapon-armory-grid');
        if (armoryGrid && typeof armoryGrid.querySelectorAll === 'function') {
          armoryGrid.querySelectorAll('.picker-subgroup').forEach((sg) => {
            const visibleCount = sg.querySelectorAll('.picker-option:not(.hidden)').length;
            const badge = sg.querySelector('.picker-subgroup-header span:last-child');
            if (badge) badge.textContent = String(visibleCount);
          });
        }
      }

      // Update topbar hull tag with faction prefix
      if (this.elTopbarHullTag && pFac) {
        const hullId = this._getActivePlayerHullId();
        const hullName = (pFac.shipNames && pFac.shipNames[hullId]) || 'Kestrel';
        const clsName =
          hullId === 'cruiser_mk1'
            ? 'CRUISER'
            : hullId === 'destroyer_mk1'
              ? 'DESTROYER'
              : hullId === 'frigate_mk1'
                ? 'FRIGATE'
                : hullId === 'corvette_mk1'
                  ? 'CORVETTE'
                  : hullId === 'bomber_mk1'
                    ? 'BOMBER'
                    : 'FIGHTER';
        this.elTopbarHullTag.textContent = `${pFac.shortName} · ${hullName.toUpperCase()} ${clsName}`;
      }
    }
  };

  Object.assign(HB.HUDController.prototype, mixinMethods);

  HB.HudPicker = {
    methods: mixinMethods
  };
})(window);
