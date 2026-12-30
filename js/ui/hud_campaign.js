(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  if (!HB.HUDController) return;

  const rgba = HB.Color.rgba;

  const mixinMethods = {
    /** Phase 2 & Phase 3: Bind CampaignManager and interactive Aravel System Map controls */
    bindCampaignManager(campaignMgr) {
      this.campaign = campaignMgr;
      if (!this.campaign) return;
      const next = this.campaign.getNextMission();
      if (next && next.sectorId) {
        this.campaignSelectedSectorId = next.sectorId;
      }
      this._bindCampaignControls();
      this.syncCampaignUI();
    },

    setPlayerHullClass(hullId) {
      if (!hullId) return;
      this.playerShipClass = hullId;
      if (typeof this._syncMatchupModeUI === 'function') {
        this._syncMatchupModeUI();
      }
    },

    syncFromGameState(game) {
      if (!game) return;
      this.playerFaction = game.playerFaction || 'treaty';
      this.enemyFaction = game.enemyFaction || 'concord';
      this.unionPresence = game.unionPresence || 'none';
      this.playerShipClass = game.playerShipClass || 'fighter_mk1';
      if (typeof this._syncFactionPickersUI === 'function') this._syncFactionPickersUI();
      if (typeof this._syncMatchupModeUI === 'function') this._syncMatchupModeUI();
    },

    syncLandingScreen() {
      const hasSave = Boolean(this.campaign && this.campaign.hasActiveSave && this.campaign.hasActiveSave());
      const elPriTitle = document.getElementById('landing-primary-title');
      const elPriSub = document.getElementById('landing-primary-sub');
      const elCampTitle = document.getElementById('landing-campaign-title');
      const elReplay = document.getElementById('btn-landing-replay-test');

      if (hasSave && this.campaign) {
        const prof = this.campaign.getFactionProfile ? this.campaign.getFactionProfile() : null;
        const facName = prof ? prof.shortName : 'BELLAR TREATY';
        const cloneLbl = this.campaign.getCloneLabel ? this.campaign.getCloneLabel() : 'DECANT · MESH SYNC';
        const actNum = (this.campaign.state && this.campaign.state.act) || 1;
        if (elPriTitle) elPriTitle.textContent = '▸ Continue Campaign';
        if (elPriSub) {
          elPriSub.textContent = `(${facName} · Act ${actNum})`;
          elPriSub.classList.remove('hidden');
        }
        if (elCampTitle) elCampTitle.textContent = '★ New Campaign';
        if (elReplay) elReplay.classList.remove('hidden');
      } else {
        if (elPriTitle) elPriTitle.textContent = '▸ 45s Flight Warm-Up';
        if (elPriSub) {
          elPriSub.textContent = '';
          elPriSub.classList.add('hidden');
        }
        if (elCampTitle) elCampTitle.textContent = '★ Campaign (WIP)';
        if (elReplay) elReplay.classList.add('hidden');
      }
    },

    openContractPicker(fromAptitude, returnTarget, ratedLevel) {
      this._contractReturnTarget = returnTarget || 'landing';
      const elEye = document.getElementById('contract-eyebrow');
      const elSub = document.getElementById('contract-sub');
      if (elEye) {
        if (fromAptitude && typeof ratedLevel === 'number' && ratedLevel > 0) {
          elEye.textContent = `APTITUDE TEST PASSED · RATED LV ${ratedLevel}`;
        } else {
          elEye.textContent = fromAptitude ? 'APTITUDE TEST PASSED' : 'NEW CAMPAIGN';
        }
      }
      if (elSub) {
        elSub.textContent = "Pick the fleet you'll command in the Aravel System.";
      }
      if (this.overlayContract && HB.INLINE_SPRITE_URLS) {
        this.overlayContract.querySelectorAll('img[data-sprite-src]').forEach((img) => {
          const key = img.getAttribute('data-sprite-src');
          if (key && HB.INLINE_SPRITE_URLS[key]) {
            img.src = HB.INLINE_SPRITE_URLS[key];
          }
        });
      }
      this.setScreenState('CONTRACT');
    },

    /** Pre-Sortie Tactical Briefing Card (gives mission context, roster & Prestige explanation before live fire) */
    openSortieBriefing(mission, campaign, playerShipClass) {
      if (!mission) return;
      const cd = HB.CampaignData;
      const st = (campaign && campaign.state) || {};
      const sec = cd && cd.getSector ? cd.getSector(mission.sectorId) : null;
      const facNames = {
        treaty: 'BELLAR TREATY',
        concord: 'MERIDIAN CONCORD',
        farline: 'FARLINE',
        union: 'ARAVEL UNION'
      };
      const enemyFac = (mission.enemyFaction || 'concord').toLowerCase();
      const enemyLabel = facNames[enemyFac] || enemyFac.toUpperCase();

      const elSec = document.getElementById('sb-sector-tag');
      const elEnemy = document.getElementById('sb-enemy-tag');
      const elTitle = document.getElementById('sb-title');
      const elCmdBar = document.getElementById('sb-commander-bar');
      const elCmdName = document.getElementById('sb-commander-name');
      const elCmdRole = document.getElementById('sb-commander-role');
      const elMileBox = document.getElementById('sb-milestone-note');
      const elMileHead = document.getElementById('sb-milestone-head');
      const elMileTxt = document.getElementById('sb-milestone-text');
      const elCtx = document.getElementById('sb-context');
      const elGoal = document.getElementById('sb-goal');
      const elBonus = document.getElementById('sb-bonus');
      const elHostiles = document.getElementById('sb-hostiles');
      const elAllies = document.getElementById('sb-allies');
      const elPrBox = document.getElementById('sb-prestige-note');
      const elPrHead = document.getElementById('sb-prestige-head');
      const elPrTxt = document.getElementById('sb-prestige-text');

      if (elSec) {
        elSec.textContent = sec ? `${sec.name.toUpperCase()} · ${sec.zone}` : (mission.code || 'SORTIE');
      }
      if (elEnemy) elEnemy.textContent = `VS ${enemyLabel}`;
      if (elTitle) elTitle.textContent = (mission.title || 'ACTIVE SORTIE').toUpperCase();

      const story =
        HB.StoryData && typeof HB.StoryData.getMissionStory === 'function'
          ? HB.StoryData.getMissionStory(mission, st.playerFaction || 'treaty', sec)
          : null;

      if (story && story.commander) {
        if (elCmdBar) elCmdBar.style.borderLeftColor = story.commander.color || '#38bdf8';
        if (elCmdName) {
          elCmdName.textContent = story.commander.name;
          elCmdName.style.color = story.commander.color || '#7dd3fc';
        }
        if (elCmdRole) elCmdRole.textContent = story.commander.role;
      }

      if (elMileBox && elMileHead && elMileTxt) {
        const milestone =
          HB.StoryData && typeof HB.StoryData.getMilestoneNote === 'function'
            ? HB.StoryData.getMilestoneNote(st)
            : null;
        if (milestone) {
          elMileBox.classList.remove('hidden');
          elMileHead.textContent = milestone.head;
          elMileTxt.textContent = milestone.text;
          if ((st.cloneCount || 1) === 2) st._seenFirstCloneNote = true;
        } else {
          elMileBox.classList.add('hidden');
        }
      }

      if (elCtx) {
        let hazardNote = '';
        if (mission.arena === 'planet') {
          hazardNote = ' Watch planetary gravity — thrust upward to stay out of the lower atmosphere.';
        } else if (mission.sectorId === 'lantern_cut') {
          hazardNote = ' Keep fire off Aravel Union clearing satellites so the belt passage stays open.';
        } else if (mission.sectorId === 'quiet') {
          hazardNote = ' Dense asteroid pocket — use cover and watch repulsor buoys.';
        }
        const baseSitrep =
          (story && story.briefing) ||
          `${enemyLabel} patrols are moving on ${sec ? sec.name : 'this sector'}. Break through their line to open extraction, or sweep the field for extra Prestige.`;
        elCtx.textContent = baseSitrep + hazardNote;
      }

      if (elGoal) elGoal.textContent = mission.tier1Desc || 'Complete primary objective to unlock Green Extraction';
      if (elBonus) elBonus.textContent = mission.tier2Desc || 'Clear all hostile forces (+2 Prestige)';

      // Plain-English Hostile & Allied Force Roster
      const formatFleet = (fmap, isEnemy) => {
        if (!fmap) return '1× Fighter';
        const parts = [];
        if (fmap.cruiser_mk1 > 0) parts.push(`${fmap.cruiser_mk1}× Cruiser${fmap.cruiser_mk1 > 1 ? 's' : ''}${isEnemy ? ' (Capital)' : ''}`);
        if (fmap.destroyer_mk1 > 0) parts.push(`${fmap.destroyer_mk1}× Destroyer${fmap.destroyer_mk1 > 1 ? 's' : ''}${isEnemy ? ' (Hunter)' : ''}`);
        if (fmap.frigate_mk1 > 0) parts.push(`${fmap.frigate_mk1}× Frigate${fmap.frigate_mk1 > 1 ? 's' : ''}${isEnemy ? ' (Shielded)' : ''}`);
        if (fmap.corvette_mk1 > 0) parts.push(`${fmap.corvette_mk1}× Corvette${fmap.corvette_mk1 > 1 ? 's' : ''}${isEnemy ? ' (Shielded)' : ''}`);
        if (fmap.bomber_mk1 > 0) parts.push(`${fmap.bomber_mk1}× Bomber${fmap.bomber_mk1 > 1 ? 's' : ''}`);
        if (fmap.fighter_mk1 > 0) parts.push(`${fmap.fighter_mk1}× Fighter${fmap.fighter_mk1 > 1 ? 's' : ''}`);
        return parts.join(' + ') || 'Patrol Wing';
      };
      if (elHostiles) {
        elHostiles.textContent = formatFleet(mission.enemyFleet, true);
      }
      if (elAllies) {
        const hullLabel =
          playerShipClass === 'cruiser_mk1'
            ? 'Cruiser Flagship'
            : playerShipClass === 'destroyer_mk1'
              ? 'Destroyer Flagship'
              : playerShipClass === 'frigate_mk1'
                ? 'Frigate Flagship'
                : playerShipClass === 'corvette_mk1'
                  ? 'Corvette Flagship'
                  : playerShipClass === 'bomber_mk1'
                    ? 'Bomber Flagship'
                    : 'Fighter Flagship';
        const extras = [];
        const af = mission.allyFleet || {};
        if ((af.corvette_mk1 || 0) > 0) extras.push(`${af.corvette_mk1}× Corvette${af.corvette_mk1 > 1 ? 's' : ''}`);
        if ((af.bomber_mk1 || 0) > 0) extras.push(`${af.bomber_mk1}× Bomber${af.bomber_mk1 > 1 ? 's' : ''}`);
        if ((af.fighter_mk1 || 0) > 0) extras.push(`${af.fighter_mk1}× Wingm${af.fighter_mk1 > 1 ? 'en' : 'an'}`);
        if (st.activeUnionFavor === 'union_picket') extras.push('Union Picket Corvette');
        const hw = campaign && campaign.getHandlerWingmanSpec ? campaign.getHandlerWingmanSpec() : null;
        if (hw) extras.push(`Handler (${hw.name})`);
        elAllies.textContent = extras.length > 0 ? `${hullLabel} + ${extras.join(' + ')}` : hullLabel;
      }

      // First-Missions & Band-Shift Prestige Explanation (answers "What is Prestige?" cleanly!)
      if (elPrBox && elPrHead && elPrTxt) {
        const pr = st.prestige !== undefined ? st.prestige : 4;
        const turn = st.turn || 1;
        if (turn <= 2) {
          elPrBox.classList.remove('hidden');
          elPrHead.textContent = `PRESTIGE (${pr} / 10):`;
          elPrTxt.textContent =
            'Bonus goals raise Prestige — hitting 7+ unlocks Prototype Drydock upgrades. If your ship is destroyed, your sponsor decants a fresh clone and lowers your Prestige.';
        } else if (pr <= 2) {
          elPrBox.classList.remove('hidden');
          elPrHead.textContent = `LOW PRESTIGE (${pr} / 10):`;
          elPrTxt.textContent =
            'Your faction has assigned a Handler wingman to fly with you until your Prestige recovers.';
        } else if (pr >= 7) {
          elPrBox.classList.remove('hidden');
          elPrHead.textContent = `HIGH PRESTIGE (${pr} / 10):`;
          elPrTxt.textContent =
            'Elite standing active — Prototype upgrades and Prototype Field Mods are unlocked!';
        } else {
          elPrBox.classList.add('hidden');
        }
      }

      this.setScreenState('BRIEFING');
    },

    setCampaignStep(step) {
      this.campaignStep = step === 'ready' ? 'ready' : 'map';
      const isReady = this.campaignStep === 'ready';
      const paneMap = document.getElementById('camp-step-map');
      const paneReady = document.getElementById('camp-step-ready');
      const btnMap = document.getElementById('btn-camp-step-map');
      const btnReady = document.getElementById('btn-camp-step-ready');
      const pop = document.getElementById('camp-supply-popover');
      if (pop) pop.classList.add('hidden');
      if (paneMap) paneMap.classList.toggle('hidden', isReady);
      if (paneReady) paneReady.classList.toggle('hidden', !isReady);
      if (btnMap) {
        btnMap.classList.toggle('selected', !isReady);
        btnMap.setAttribute('aria-selected', String(!isReady));
      }
      if (btnReady) {
        btnReady.classList.toggle('selected', isReady);
        btnReady.setAttribute('aria-selected', String(isReady));
      }
      if (isReady) {
        if (!this._campaignPrepTabUserChosen && this.campaign) {
          this.campaignReadyPrepTab = this.campaign.canClaimUnionFavor() ? 'perks' : 'upgrades';
        }
        this._renderLoadoutPresetCards('camp-ready-presets-grid');
        this._syncCampaignPrepTabs();
        this.redrawReadyHangar();
      } else {
        this.redrawCampaignMap();
      }
    },

    setCampaignPrepTab(tab, userInitiated) {
      this.campaignReadyPrepTab = tab === 'upgrades' ? 'upgrades' : 'perks';
      if (userInitiated) this._campaignPrepTabUserChosen = true;
      this._syncCampaignPrepTabs();
    },

    _syncCampaignPrepTabs() {
      const tab = this.campaignReadyPrepTab === 'upgrades' ? 'upgrades' : 'perks';
      const isUpgrades = tab === 'upgrades';
      const btnPerks = document.getElementById('btn-prep-tab-perks');
      const btnUpgrades = document.getElementById('btn-prep-tab-upgrades');
      const panePerks = document.getElementById('camp-prep-pane-perks');
      const paneUpgrades = document.getElementById('camp-prep-pane-upgrades');
      if (btnPerks) {
        btnPerks.classList.toggle('active', !isUpgrades);
        btnPerks.setAttribute('aria-selected', String(!isUpgrades));
      }
      if (btnUpgrades) {
        btnUpgrades.classList.toggle('active', isUpgrades);
        btnUpgrades.setAttribute('aria-selected', String(isUpgrades));
      }
      if (panePerks) panePerks.classList.toggle('hidden', isUpgrades);
      if (paneUpgrades) paneUpgrades.classList.toggle('hidden', !isUpgrades);
    },

    setCampaignDrawerView(view) {
      this.setCampaignStep(view === 'drydock' || view === 'ready' ? 'ready' : 'map');
    },

    setRefitMode(mode) {
      this.refitMode = mode === 'hardpoints' ? 'hardpoints' : 'preset';
      const isHp = this.refitMode === 'hardpoints';
      const vPreset = document.getElementById('refit-preset-view');
      const vHp = document.getElementById('refit-hardpoints-view');
      const bPreset = document.getElementById('btn-refit-mode-preset');
      const bHp = document.getElementById('btn-refit-mode-hardpoints');
      if (vPreset) vPreset.classList.toggle('hidden', isHp);
      if (vHp) vHp.classList.toggle('hidden', !isHp);
      if (bPreset) {
        bPreset.classList.toggle('selected', !isHp);
        bPreset.setAttribute('aria-selected', String(!isHp));
      }
      if (bHp) {
        bHp.classList.toggle('selected', isHp);
        bHp.setAttribute('aria-selected', String(isHp));
      }
      if (!isHp) {
        this._renderLoadoutPresetCards('refit-presets-grid');
        if (typeof this._syncAllSubsystemsUI === 'function') this._syncAllSubsystemsUI();
      }
      this.redrawAllBlueprints();
    },

    _getActivePresetListForHull(hullId) {
      const hid = hullId || this._getActivePlayerHullId();
      if (hid === 'cruiser_mk1' && HB.Data && HB.Data.CRUISER_PRESETS) {
        return Object.keys(HB.Data.CRUISER_PRESETS).map((k) => {
          const p = HB.Data.CRUISER_PRESETS[k];
          return { id: p.id, label: p.label, role: p.role || 'Cruiser', summary: p.summary, raw: p };
        });
      }
      if (hid === 'destroyer_mk1' && HB.Data && HB.Data.DESTROYER_PRESETS) {
        return Object.keys(HB.Data.DESTROYER_PRESETS).map((k) => {
          const p = HB.Data.DESTROYER_PRESETS[k];
          return { id: p.id, label: p.label, role: p.role || 'Destroyer', summary: p.summary, raw: p };
        });
      }
      if (hid === 'frigate_mk1' && HB.Data && HB.Data.FRIGATE_PRESETS) {
        return Object.keys(HB.Data.FRIGATE_PRESETS).map((k) => {
          const p = HB.Data.FRIGATE_PRESETS[k];
          return { id: p.id, label: p.label, role: p.role || 'Frigate', summary: p.summary, raw: p };
        });
      }
      if (hid === 'bomber_mk1' && HB.Data && HB.Data.BOMBER_PRESETS) {
        return Object.keys(HB.Data.BOMBER_PRESETS).map((k) => {
          const p = HB.Data.BOMBER_PRESETS[k];
          return { id: p.id, label: p.label, role: p.role || 'Bomber', summary: p.summary, raw: p };
        });
      }
      if (hid === 'corvette_mk1' && HB.Data && HB.Data.CORVETTE_PRESETS) {
        return Object.keys(HB.Data.CORVETTE_PRESETS).map((k) => {
          const p = HB.Data.CORVETTE_PRESETS[k];
          return { id: p.id, label: p.label, role: p.role || 'Corvette', summary: p.summary, raw: p };
        });
      }
      if (HB.Data && HB.Data.FIGHTER_PRESETS) {
        return Object.keys(HB.Data.FIGHTER_PRESETS).map((k) => {
          const p = HB.Data.FIGHTER_PRESETS[k];
          return { id: p.id, label: p.label, role: p.role || 'Fighter', summary: p.summary, raw: p };
        });
      }
      return [];
    },

    _applyLoadoutPreset(presetId) {
      const hullId = this._getActivePlayerHullId();
      if (hullId === 'fighter_mk1') {
        const p = HB.Data && HB.Data.FIGHTER_PRESETS && HB.Data.FIGHTER_PRESETS[presetId];
        if (!p) return;
        const w1 = HB.Data.getWeapon ? HB.Data.getWeapon(p.primary) : null;
        const w2 = HB.Data.getWeapon ? HB.Data.getWeapon(p.secondary) : null;
        const safePrimary = w1 && w1.mountSize === 'small' && !w1.excludeFromFighters && !w1.hiddenInPicker ? p.primary : 'autocannon';
        const safeSecondary = w2 && w2.mountSize === 'small' && !w2.excludeFromFighters && !w2.hiddenInPicker ? p.secondary : 'assault_rockets';
        this.selectedFighterPreset = p.id;
        this.selectedPrimary = safePrimary;
        this.selectedSecondary = safeSecondary;
        if (this.callbacks && this.callbacks.onPickPrimary) this.callbacks.onPickPrimary(safePrimary);
        if (this.callbacks && this.callbacks.onPickSecondary) this.callbacks.onPickSecondary(safeSecondary);
        if (p.subsystems) {
          this.selectedSubsystems = HB.Data.normalizeSubsystems
            ? HB.Data.normalizeSubsystems(Object.assign({}, this.selectedSubsystems, p.subsystems), this.playerFaction)
            : Object.assign({}, this.selectedSubsystems, p.subsystems);
          if (this.callbacks && this.callbacks.onPickSubsystem) {
            this.callbacks.onPickSubsystem('targeting', this.selectedSubsystems.targeting, this.selectedSubsystems);
          }
        }
        if (typeof this._syncWeaponSelectionUI === 'function') this._syncWeaponSelectionUI();
      } else if (hullId === 'corvette_mk1') {
        const p = HB.Data && HB.Data.CORVETTE_PRESETS && HB.Data.CORVETTE_PRESETS[presetId];
        if (!p) return;
        this.corvettePreset = p.id;
        this.corvetteMounts = HB.Data.cloneCorvettePresetMounts(p.id);
        if (this.callbacks && this.callbacks.onUpdateCorvetteMounts) {
          this.callbacks.onUpdateCorvetteMounts(this.corvetteMounts, p.id);
        }
        if (p.subsystems) {
          this.selectedSubsystems = HB.Data.normalizeSubsystems
            ? HB.Data.normalizeSubsystems(Object.assign({}, this.selectedSubsystems, p.subsystems), this.playerFaction)
            : Object.assign({}, this.selectedSubsystems, p.subsystems);
          if (this.callbacks && this.callbacks.onPickSubsystem) {
            this.callbacks.onPickSubsystem('targeting', this.selectedSubsystems.targeting, this.selectedSubsystems);
          }
        }
        if (this.elCorvettePresetSelect) this.elCorvettePresetSelect.value = p.id;
        if (typeof this._renderMountInspector === 'function') this._renderMountInspector();
      } else if (hullId === 'frigate_mk1') {
        const p = HB.Data && HB.Data.FRIGATE_PRESETS && HB.Data.FRIGATE_PRESETS[presetId];
        if (!p) return;
        this.frigatePreset = p.id;
        this.frigateMounts = HB.Data.cloneFrigatePresetMounts(p.id);
        if (this.callbacks && this.callbacks.onUpdateFrigateMounts) {
          this.callbacks.onUpdateFrigateMounts(this.frigateMounts, p.id);
        }
        if (p.subsystems) {
          this.selectedSubsystems = HB.Data.normalizeSubsystems
            ? HB.Data.normalizeSubsystems(Object.assign({}, this.selectedSubsystems, p.subsystems), this.playerFaction)
            : Object.assign({}, this.selectedSubsystems, p.subsystems);
          if (this.callbacks && this.callbacks.onPickSubsystem) {
            this.callbacks.onPickSubsystem('targeting', this.selectedSubsystems.targeting, this.selectedSubsystems);
          }
        }
        if (this.elCorvettePresetSelect) this.elCorvettePresetSelect.value = p.id;
        if (typeof this._renderMountInspector === 'function') this._renderMountInspector();
      } else if (hullId === 'destroyer_mk1') {
        const p = HB.Data && HB.Data.DESTROYER_PRESETS && HB.Data.DESTROYER_PRESETS[presetId];
        if (!p) return;
        this.destroyerPreset = p.id;
        this.destroyerMounts = HB.Data.cloneDestroyerPresetMounts(p.id);
        if (this.callbacks && this.callbacks.onUpdateDestroyerMounts) {
          this.callbacks.onUpdateDestroyerMounts(this.destroyerMounts, p.id);
        }
        if (p.subsystems) {
          this.selectedSubsystems = HB.Data.normalizeSubsystems
            ? HB.Data.normalizeSubsystems(Object.assign({}, this.selectedSubsystems, p.subsystems), this.playerFaction)
            : Object.assign({}, this.selectedSubsystems, p.subsystems);
          if (this.callbacks && this.callbacks.onPickSubsystem) {
            this.callbacks.onPickSubsystem('targeting', this.selectedSubsystems.targeting, this.selectedSubsystems);
          }
        }
        if (this.elCorvettePresetSelect) this.elCorvettePresetSelect.value = p.id;
        if (typeof this._renderMountInspector === 'function') this._renderMountInspector();
      } else if (hullId === 'cruiser_mk1') {
        const p = HB.Data && HB.Data.CRUISER_PRESETS && HB.Data.CRUISER_PRESETS[presetId];
        if (!p) return;
        this.cruiserPreset = p.id;
        this.cruiserMounts = HB.Data.cloneCruiserPresetMounts(p.id);
        if (this.callbacks && this.callbacks.onUpdateCruiserMounts) {
          this.callbacks.onUpdateCruiserMounts(this.cruiserMounts, p.id);
        }
        if (p.subsystems) {
          this.selectedSubsystems = HB.Data.normalizeSubsystems
            ? HB.Data.normalizeSubsystems(Object.assign({}, this.selectedSubsystems, p.subsystems), this.playerFaction)
            : Object.assign({}, this.selectedSubsystems, p.subsystems);
          if (this.callbacks && this.callbacks.onPickSubsystem) {
            this.callbacks.onPickSubsystem('targeting', this.selectedSubsystems.targeting, this.selectedSubsystems);
          }
        }
        if (this.elCorvettePresetSelect) this.elCorvettePresetSelect.value = p.id;
        if (typeof this._renderMountInspector === 'function') this._renderMountInspector();
      } else if (hullId === 'bomber_mk1') {
        const p = HB.Data && HB.Data.BOMBER_PRESETS && HB.Data.BOMBER_PRESETS[presetId];
        if (!p) return;
        this.bomberPreset = p.id;
        this.bomberMounts = HB.Data.cloneBomberPresetMounts(p.id);
        if (this.callbacks && this.callbacks.onUpdateBomberMounts) {
          this.callbacks.onUpdateBomberMounts(HB.Data.cloneBomberPresetMounts(p.id), p.id);
        }
        if (p.subsystems) {
          this.selectedSubsystems = HB.Data.normalizeSubsystems
            ? HB.Data.normalizeSubsystems(Object.assign({}, this.selectedSubsystems, p.subsystems), this.playerFaction)
            : Object.assign({}, this.selectedSubsystems, p.subsystems);
          if (this.callbacks && this.callbacks.onPickSubsystem) {
            this.callbacks.onPickSubsystem('targeting', this.selectedSubsystems.targeting, this.selectedSubsystems);
          }
        }
        if (this.elCorvettePresetSelect) this.elCorvettePresetSelect.value = p.id;
        if (typeof this._renderMountInspector === 'function') this._renderMountInspector();
      }

      if (typeof this._syncAllSubsystemsUI === 'function') this._syncAllSubsystemsUI();
      if (typeof this._renderMissionReadiness === 'function') this._renderMissionReadiness();
      this._renderLoadoutPresetCards('camp-ready-presets-grid');
      this._renderLoadoutPresetCards('refit-presets-grid');
      this._renderLoadoutPresetCards('skirmish-presets-grid');
      if (typeof this.updateSkirmishLaunchSummary === 'function') this.updateSkirmishLaunchSummary();
      this._renderWeaponsReactorLoad();
      this.redrawAllBlueprints();
    },

    _renderLoadoutPresetCards(containerId) {
      const box = document.getElementById(containerId);
      if (!box) return;
      const isReadyCompact = containerId === 'camp-ready-presets-grid' || containerId === 'skirmish-presets-grid';
      const hullId = this._getActivePlayerHullId();
      const presets = this._getActivePresetListForHull(hullId);
      let activeId = this.selectedFighterPreset;
      if (hullId === 'corvette_mk1') activeId = this.corvettePreset;
      else if (hullId === 'frigate_mk1') activeId = this.frigatePreset;
      else if (hullId === 'destroyer_mk1') activeId = this.destroyerPreset;
      else if (hullId === 'cruiser_mk1') activeId = this.cruiserPreset;
      else if (hullId === 'bomber_mk1') activeId = this.bomberPreset;
      else {
        const match = presets.find(
          (p) => p.raw && p.raw.primary === this.selectedPrimary && p.raw.secondary === this.selectedSecondary
        );
        activeId = match ? match.id : '';
      }

      const formatPresetSummaryHtml = (p) => {
        if (hullId === 'fighter_mk1' && p.raw && HB.Data && HB.Data.getWeapon) {
          const w1 = HB.Data.getWeapon(p.raw.primary);
          const w2 = HB.Data.getWeapon(p.raw.secondary);
          const parts = String(p.summary || '').split('·').map((s) => s.trim()).filter(Boolean);
          const blurb = parts.length >= 3 ? parts[2] : '';
          const line1 = `${w1 ? w1.name : 'Autocannon'} (LMB) · ${w2 ? w2.name : 'Assault Rockets'} (RMB)`;
          return blurb ? `${line1}<br><span class="pc-sub">${blurb}</span>` : line1;
        }
        const parts = String(p.summary || '').split('·').map((s) => s.trim()).filter(Boolean);
        if (parts.length >= 3) {
          const third = parts[2];
          const isMmb = /\(MMB\)/i.test(third);
          const line1 = `${parts[0]} · ${parts[1]}`;
          const line2 = isMmb
            ? `<span class="pc-mmb">${third}</span>`
            : `<span class="pc-sub">${third}</span>`;
          return `${line1}<br>${line2}`;
        }
        return p.summary || '';
      };

      const isCols2Four = !isReadyCompact && (presets.length === 4 || hullId === 'fighter_mk1');
      const isCols3Spacious = !isReadyCompact && !isCols2Four && presets.length >= 5 && presets.length <= 6;
      const isCols2Frigate = !isReadyCompact && presets.length > 6;
      box.classList.toggle('cols-2-spacious', isCols2Four);
      box.classList.toggle('cols-3-cruiser', isCols3Spacious);
      box.classList.toggle('cols-2-frigate', isCols2Frigate);
      box.classList.toggle('cols-4-compact', false);

      box.innerHTML = presets
        .map((p) => {
          const sel = p.id === activeId;
          const descHtml = formatPresetSummaryHtml(p);
          return (
            `<button type="button" class="preset-card-btn${sel ? ' selected' : ''}" data-apply-preset="${p.id}" title="${p.summary || ''}">` +
            `<div class="pc-head"><span class="pc-name">${p.label}</span><span class="pc-role">${p.role}</span></div>` +
            `<div class="pc-summary">${descHtml}</div>` +
            `</button>`
          );
        })
        .join('');

      box.querySelectorAll('[data-apply-preset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this._applyLoadoutPreset(btn.dataset.applyPreset);
        });
      });

      const cur = presets.find((p) => p.id === activeId) || presets[0] || null;
      const elSummary = document.getElementById('camp-ready-fit-summary');
      const elWpnBadges = document.getElementById('camp-ready-weapon-badges');
      const elRoleTag = document.getElementById('camp-ready-role-tag');
      let badgeList = [];
      if (hullId === 'fighter_mk1' && HB.Data && HB.Data.getWeapon) {
        const w1 = HB.Data.getWeapon(this.selectedPrimary);
        const w2 = HB.Data.getWeapon(this.selectedSecondary);
        badgeList = [w1 ? w1.name : 'Autocannon', w2 ? w2.name : 'Assault Rockets'];
        if (elSummary) {
          elSummary.textContent = `${w1 ? w1.shortName : 'AUTOCANNON'} · ${w2 ? w2.shortName : 'ROCKETS'}`;
        }
      } else {
        const mountsMap = this._getActiveWarshipMountsMap(hullId) || {};
        const seen = {};
        Object.keys(mountsMap).forEach((mk) => {
          const cfg = mountsMap[mk];
          const w = cfg && HB.Data && HB.Data.getWeapon ? HB.Data.getWeapon(cfg.weaponId) : null;
          if (w && !seen[w.name] && badgeList.length < 3) {
            seen[w.name] = true;
            badgeList.push(w.name);
          }
        });
        if (elSummary) elSummary.textContent = cur ? cur.label : 'CUSTOM HARDPOINTS';
      }
      if (elWpnBadges) {
        elWpnBadges.innerHTML = badgeList
          .map((lbl) => `<span class="camp-hangar-wpn-pill">${lbl}</span>`)
          .join('');
      }
      if (elRoleTag) {
        elRoleTag.textContent = (cur && cur.role ? cur.role : 'CUSTOM FIT').toUpperCase();
      }
    },

    updateAptitudeHUD(apt) {
      if (!this.elAptitudeHud) return;
      if (!apt || !apt.active) {
        this.elAptitudeHud.classList.add('hidden');
        return;
      }
      this.elAptitudeHud.classList.remove('hidden');
      const elStage = document.getElementById('apt-stage-pill');
      const elTitle = this.elAptitudeHud.querySelector('.apt-title');
      const elSteps = document.getElementById('apt-steps');
      const elTip = document.getElementById('apt-tip');

      const phase = apt.stage || 1;
      if (elStage) elStage.textContent = `PHASE ${phase} / 3`;
      if (elTitle) {
        elTitle.textContent =
          phase === 1
            ? 'FLIGHT CHECK'
            : phase === 2
              ? 'WEAPONS CHECK'
              : 'LIVE COMBAT TRIAL';
      }
      if (elSteps) {
        if (phase === 1) {
          const cleared = apt.ringsCleared || 0;
          const totalRings = apt.ringsTotal || 3;
          const ringsDone = cleared >= totalRings;
          const boostDone = Boolean(apt.boosted);
          elSteps.innerHTML =
            `<div class="apt-step${ringsDone ? ' done' : ''}"><span class="apt-check">${ringsDone ? '✓' : '○'}</span><span>Fly through Flight Rings (<strong>${cleared} / ${totalRings}</strong>) — <kbd>W</kbd>/<kbd>S</kbd> Thrust, <kbd>A</kbd>/<kbd>D</kbd> Turn</span></div>` +
            `<div class="apt-step${boostDone ? ' done' : ''}"><span class="apt-check">${boostDone ? '✓' : '○'}</span><span>Burst Boost (<kbd>Shift</kbd>)</span></div>`;
        } else if (phase === 2) {
          const lmbDone = Boolean(apt.firedPrimary);
          const rmbDone = Boolean(apt.firedSecondary);
          const droneDone = Boolean(apt.droneKilled);
          elSteps.innerHTML =
            `<div class="apt-step${lmbDone ? ' done' : ''}"><span class="apt-check">${lmbDone ? '✓' : '○'}</span><span><strong>Autocannon</strong> (<kbd>LMB</kbd> / <kbd>Space</kbd>) — rapid steady fire</span></div>` +
            `<div class="apt-step${rmbDone ? ' done' : ''}"><span class="apt-check">${rmbDone ? '✓' : '○'}</span><span><strong>Assault Rockets</strong> (<kbd>RMB</kbd> / <kbd>F</kbd>) — 2-stage HE burst</span></div>` +
            `<div class="apt-step${droneDone ? ' done' : ''}"><span class="apt-check">${droneDone ? '✓' : '○'}</span><span>Destroy Target Drone 01</span></div>`;
        } else {
          const curLv = apt.gauntletLevel || 1;
          const beaten = apt.highestLevelBeaten || 0;
          const waiting = (apt.gauntletIntermission || 0) > 0;
          elSteps.innerHTML =
            `<div class="apt-step"><span class="apt-check">⚔</span><span>${
              waiting
                ? `Next Opponent Inbound: <strong>Pilot LV ${curLv} / 10</strong>`
                : `Defeat <strong>Eval Pilot LV ${curLv}</strong> (escalates to LV 10)`
            }</span></div>` +
            `<div class="apt-step${beaten > 0 ? ' done' : ''}"><span class="apt-check">${beaten > 0 ? '✓' : '○'}</span><span>Calibrated Rating: <strong>${beaten > 0 ? `LEVEL ${beaten}` : 'IN PROGRESS'}</strong></span></div>`;
        }
      }
      if (elTip) {
        elTip.textContent =
          phase === 1
            ? 'Follow the glowing cyan gates ahead — feel space glide, bank with A/D, and tap Shift to boost.'
            : phase === 2
              ? 'Target Drone 01 holds fire — close in, aim at the yellow lead diamond ◊, and try both weapons.'
              : 'Live AI Gauntlet! Opponents get smarter each wave (LV 1 → LV 10) until you are defeated — your hull repairs between waves.';
      }
    },

    showCombatRadioToast(radio, durationSec) {
      const box = document.getElementById('combat-radio-toast');
      const spk = document.getElementById('crt-speaker');
      const role = document.getElementById('crt-role');
      const txt = document.getElementById('crt-text');
      if (!box || !spk || !role || !txt || !radio) return;
      box.style.borderLeftColor = radio.color || '#38bdf8';
      spk.style.color = radio.color || '#7dd3fc';
      spk.textContent = radio.speaker || 'OPS';
      role.textContent = radio.role || 'COMMS';
      txt.textContent = radio.text || '';
      box.classList.remove('hidden');
      if (this._combatToastTimer && typeof clearTimeout === 'function') clearTimeout(this._combatToastTimer);
      if (typeof setTimeout === 'function') {
        this._combatToastTimer = setTimeout(() => {
          box.classList.add('hidden');
        }, Math.max(2000, Math.round((durationSec || 5.0) * 1000)));
      }
    },

    _bindOnboardingAndRefitControls() {
      if (this._landingControlsBound) return;
      this._landingControlsBound = true;

      // Front Door Title Screen buttons
      const btnLandingPrimary = document.getElementById('btn-landing-primary');
      const btnLandingCampaign = document.getElementById('btn-landing-campaign');
      const btnLandingSkirmish = document.getElementById('btn-landing-skirmish');
      const btnLandingReplay = document.getElementById('btn-landing-replay-test');
      const btnLandingGuide = document.getElementById('btn-landing-guide');
      const guideBox = document.getElementById('landing-guide-box');

      if (btnLandingPrimary) {
        btnLandingPrimary.addEventListener('click', () => {
          const hasSave = Boolean(this.campaign && this.campaign.hasActiveSave && this.campaign.hasActiveSave());
          if (hasSave) {
            this._lastScreenWasCampaign = true;
            this.setCampaignStep('map');
            if (this.callbacks && this.callbacks.onEnterCampaign) {
              this.callbacks.onEnterCampaign();
            } else {
              this.setScreenState('TITLE');
              this.setActiveTab('campaign');
            }
          } else if (this.callbacks && this.callbacks.onStartAptitudeTest) {
            this.callbacks.onStartAptitudeTest();
          }
        });
      }
      if (btnLandingCampaign) {
        btnLandingCampaign.addEventListener('click', () => {
          this.openContractPicker(false, 'landing');
        });
      }
      if (btnLandingSkirmish) {
        btnLandingSkirmish.addEventListener('click', () => {
          this._lastScreenWasCampaign = false;
          if (this.callbacks && this.callbacks.onEnterSkirmish) {
            this.callbacks.onEnterSkirmish();
          } else {
            this.setScreenState('TITLE');
            this.setActiveTab('mission');
          }
        });
      }
      if (btnLandingReplay) {
        btnLandingReplay.addEventListener('click', () => {
          if (this.callbacks && this.callbacks.onStartAptitudeTest) {
            this.callbacks.onStartAptitudeTest();
          }
        });
      }
      if (btnLandingGuide && guideBox) {
        btnLandingGuide.addEventListener('click', () => {
          guideBox.classList.toggle('hidden');
        });
      }
      if (typeof this._bindHangarControls === 'function') {
        this._bindHangarControls();
      }

      // 3-Faction Contract Picker buttons
      if (this.overlayContract) {
        this.overlayContract.querySelectorAll('[data-contract-faction]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const fid = btn.dataset.contractFaction;
            this._lastScreenWasCampaign = true;
            this.setCampaignStep('map');
            if (this.callbacks && this.callbacks.onStartCampaignRun) {
              this.callbacks.onStartCampaignRun(fid);
            } else if (this.campaign) {
              this.campaign.startNewRun(fid);
              this.setScreenState('TITLE');
              this.setActiveTab('campaign');
              this.syncCampaignUI();
            }
          });
        });
      }
      const btnContractBack = document.getElementById('btn-contract-back');
      if (btnContractBack) {
        btnContractBack.addEventListener('click', () => {
          if (this._contractReturnTarget === 'campaign') {
            this.setScreenState('TITLE');
            this.setActiveTab('campaign');
          } else {
            this.setScreenState('LANDING');
          }
        });
      }

      // Command Deck <- TITLE button
      if (this.elBtnDeckBackTitle) {
        this.elBtnDeckBackTitle.addEventListener('click', () => {
          if (this.callbacks && this.callbacks.onReturnToLanding) {
            this.callbacks.onReturnToLanding();
          } else {
            this.setScreenState('LANDING');
          }
        });
      }

      // Combat HUD Pause button & Aptitude Skip button
      if (this.elBtnHudPause) {
        this.elBtnHudPause.addEventListener('click', () => {
          if (this.callbacks && this.callbacks.onTogglePause) {
            this.callbacks.onTogglePause();
          }
        });
      }
      const btnAptSkip = document.getElementById('btn-apt-skip');
      if (btnAptSkip) {
        btnAptSkip.addEventListener('click', () => {
          if (this.callbacks && this.callbacks.onSkipAptitudeTest) {
            this.callbacks.onSkipAptitudeTest();
          }
        });
      }

      // Pre-Sortie Mission Briefing Launch / Back buttons
      const btnSbEngage = document.getElementById('btn-sb-engage');
      const btnSbBack = document.getElementById('btn-sb-back');
      if (btnSbEngage) {
        btnSbEngage.addEventListener('click', () => {
          if (this.callbacks && this.callbacks.onEngageSortie) {
            this.callbacks.onEngageSortie();
          }
        });
      }
      if (btnSbBack) {
        btnSbBack.addEventListener('click', () => {
          if (this.callbacks && this.callbacks.onCancelSortieBriefing) {
            this.callbacks.onCancelSortieBriefing();
          } else {
            this.setScreenState('TITLE');
            this.setActiveTab('campaign');
            this.setCampaignStep('ready');
          }
        });
      }

      // Unified REFIT Mode Toggle & Back button
      const btnRefitPreset = document.getElementById('btn-refit-mode-preset');
      const btnRefitHp = document.getElementById('btn-refit-mode-hardpoints');
      const btnRefitOpenHp = document.getElementById('btn-refit-open-hardpoints');
      const btnRefitBack = document.getElementById('btn-refit-back');
      if (btnRefitPreset) btnRefitPreset.addEventListener('click', () => this.setRefitMode('preset'));
      if (btnRefitHp) btnRefitHp.addEventListener('click', () => this.setRefitMode('hardpoints'));
      if (btnRefitOpenHp) btnRefitOpenHp.addEventListener('click', () => this.setRefitMode('hardpoints'));
      if (btnRefitBack) {
        btnRefitBack.addEventListener('click', () => {
          if (this._lastScreenWasCampaign) {
            this.setActiveTab('campaign');
            this.setCampaignStep('ready');
          } else {
            this.setActiveTab('mission');
          }
        });
      }
    },

    _bindCampaignControls() {
      this._bindOnboardingAndRefitControls();
      if (this._campaignControlsBound) return;
      this._campaignControlsBound = true;

      const btnStepMap = document.getElementById('btn-camp-step-map');
      const btnStepReady = document.getElementById('btn-camp-step-ready');
      const btnPrepare = document.getElementById('btn-camp-prepare-sortie');
      const btnBackMap = document.getElementById('btn-camp-back-map');
      const btnQuickLaunch = document.getElementById('btn-camp-quick-launch');
      if (btnStepMap) btnStepMap.addEventListener('click', () => this.setCampaignStep('map'));
      if (btnStepReady) btnStepReady.addEventListener('click', () => this.setCampaignStep('ready'));
      if (btnPrepare) btnPrepare.addEventListener('click', () => this.setCampaignStep('ready'));
      if (btnBackMap) btnBackMap.addEventListener('click', () => this.setCampaignStep('map'));

      // Supply Summary Popover Toggle
      const btnSupply = document.getElementById('btn-camp-supply-toggle');
      const popSupply = document.getElementById('camp-supply-popover');
      if (btnSupply && popSupply) {
        btnSupply.addEventListener('click', () => {
          const open = popSupply.classList.toggle('hidden') === false;
          btnSupply.setAttribute('aria-expanded', String(open));
        });
      }

      const btnLanes = document.getElementById('btn-camp-toggle-lanes');
      if (btnLanes) {
        btnLanes.addEventListener('click', () => {
          this.campaignShowLanes = !this.campaignShowLanes;
          btnLanes.classList.toggle('active', this.campaignShowLanes);
          this.redrawCampaignMap();
        });
      }

      const btnNewRun = document.getElementById('btn-camp-new-run');
      if (btnNewRun) {
        btnNewRun.addEventListener('click', () => {
          this.openContractPicker(false, 'campaign');
        });
      }

      const btnRefit = document.getElementById('btn-camp-refit');
      if (btnRefit) {
        btnRefit.addEventListener('click', () => {
          this._lastScreenWasCampaign = true;
          this.setActiveTab('weapons');
          this.setRefitMode('hardpoints');
        });
      }

      const btnPrepPerks = document.getElementById('btn-prep-tab-perks');
      const btnPrepUpgrades = document.getElementById('btn-prep-tab-upgrades');
      if (btnPrepPerks) btnPrepPerks.addEventListener('click', () => this.setCampaignPrepTab('perks', true));
      if (btnPrepUpgrades) btnPrepUpgrades.addEventListener('click', () => this.setCampaignPrepTab('upgrades', true));

      const hullPills = document.getElementById('camp-hull-pills');
      if (hullPills) {
        hullPills.querySelectorAll('.camp-hull-btn').forEach((btn) => {
          btn.addEventListener('click', () => {
            const hullId = btn.dataset.hull;
            if (!this.campaign || !this.campaign.isHullUnlocked(hullId)) return;
            this.playerShipClass = hullId;
            if (this.callbacks && this.callbacks.onPickPlayerShipClass) {
              this.callbacks.onPickPlayerShipClass(hullId);
            }
            this.syncCampaignUI();
            this._renderLoadoutPresetCards('camp-ready-presets-grid');
            this.redrawReadyHangar();
          });
        });
      }

      const doLaunch = () => {
        if (!this.campaign || !this.callbacks || !this.callbacks.onLaunchCampaignSortie) return;
        const op = this.campaign.getSelectedOp ? this.campaign.getSelectedOp() : this._getSelectedOrNextCampaignMission();
        if (op) {
          this.callbacks.onLaunchCampaignSortie(op);
        }
      };

      const btnLaunch = document.getElementById('btn-launch-campaign-mission');
      if (btnLaunch) btnLaunch.addEventListener('click', doLaunch);
      if (btnQuickLaunch) btnQuickLaunch.addEventListener('click', doLaunch);

      if (this.elCampaignCanvas) {
        this.campaignMapZoom = 1.0;
        this.campaignMapPanX = 0;
        this.campaignMapPanY = 0;
        this._campDragActive = false;
        this._campDragMoved = false;
        this._campDragStartX = 0;
        this._campDragStartY = 0;
        this._campPanStartX = 0;
        this._campPanStartY = 0;

        const btnZoomIn = document.getElementById('btn-camp-zoom-in');
        const btnZoomOut = document.getElementById('btn-camp-zoom-out');
        const btnZoomFit = document.getElementById('btn-camp-zoom-fit');
        if (btnZoomIn) {
          btnZoomIn.addEventListener('click', () => {
            this.campaignMapZoom = Math.min(2.8, (this.campaignMapZoom || 1) * 1.28);
            this.redrawCampaignMap();
          });
        }
        if (btnZoomOut) {
          btnZoomOut.addEventListener('click', () => {
            this.campaignMapZoom = Math.max(0.72, (this.campaignMapZoom || 1) / 1.28);
            this.redrawCampaignMap();
          });
        }
        if (btnZoomFit) {
          btnZoomFit.addEventListener('click', () => {
            this.campaignMapZoom = 1.0;
            this.campaignMapPanX = 0;
            this.campaignMapPanY = 0;
            this.redrawCampaignMap();
          });
        }

        this.elCampaignCanvas.addEventListener(
          'wheel',
          (e) => {
            e.preventDefault();
            const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
            this.campaignMapZoom = Math.max(0.72, Math.min(2.8, (this.campaignMapZoom || 1) * factor));
            this.redrawCampaignMap();
          },
          { passive: false }
        );

        this.elCampaignCanvas.addEventListener('mousedown', (e) => {
          this._campDragActive = true;
          this._campDragMoved = false;
          this._campDragStartX = e.clientX;
          this._campDragStartY = e.clientY;
          this._campPanStartX = this.campaignMapPanX || 0;
          this._campPanStartY = this.campaignMapPanY || 0;
        });

        window.addEventListener('mouseup', () => {
          this._campDragActive = false;
        });

        const hitSector = (clientX, clientY) => {
          const cd = HB.CampaignData;
          if (!cd || !cd.SECTORS || !this.campaign) return null;
          const rect = this.elCampaignCanvas.getBoundingClientRect();
          const proj = this._getCampaignMapProjector(
            Math.max(360, rect.width || 720),
            Math.max(240, rect.height || 440)
          );
          const mx = clientX - rect.left;
          const my = clientY - rect.top;
          let best = null;
          let bestDist = 30;
          for (let i = 0; i < cd.SECTORS.length; i++) {
            const s = cd.SECTORS[i];
            const np = this.campaign.getSectorNormPos(s.id);
            const pt = proj.project(np.x, np.y);
            const d = Math.hypot(mx - pt.x, my - pt.y);
            if (d < bestDist) {
              bestDist = d;
              best = s.id;
            }
          }
          return best;
        };

        this.elCampaignCanvas.addEventListener('mousemove', (e) => {
          if (this._campDragActive) {
            const dx = e.clientX - this._campDragStartX;
            const dy = e.clientY - this._campDragStartY;
            if (Math.hypot(dx, dy) > 4) this._campDragMoved = true;
            this.campaignMapPanX = Math.max(-480, Math.min(480, this._campPanStartX + dx));
            this.campaignMapPanY = Math.max(-360, Math.min(360, this._campPanStartY + dy));
            this.redrawCampaignMap();
            return;
          }
          const hit = hitSector(e.clientX, e.clientY);
          if (hit !== this.campaignHoveredSectorId) {
            this.campaignHoveredSectorId = hit;
            this.redrawCampaignMap();
          }
        });

        this.elCampaignCanvas.addEventListener('click', (e) => {
          if (this._campDragMoved) return;
          const hit = hitSector(e.clientX, e.clientY);
          if (hit) {
            this.campaignSelectedSectorId = hit;
            if (this.campaign && typeof this.campaign.getTurnOps === 'function') {
              const matchOp = this.campaign.getTurnOps().find((o) => o && o.sectorId === hit);
              if (matchOp && typeof this.campaign.selectOp === 'function') {
                this.campaign.selectOp(matchOp.id);
              }
            }
            this.syncCampaignUI();
          }
        });
      }

      // Gentle 20fps animation pulse for freighters & mission beacons while Campaign tab is open
      if (!this._campaignAnimTimer && typeof setInterval === 'function') {
        this._campaignAnimTimer = setInterval(() => {
          if (this.activeTab === 'campaign' && !this.overlayTitle.classList.contains('hidden')) {
            this.campaignMapAnimTime += 0.05;
            this.redrawCampaignMap();
          }
        }, 50);
      }
    },

    _getSelectedOrNextCampaignMission() {
      if (!this.campaign) return null;
      const secMission = this.campaign.getMissionForSector(this.campaignSelectedSectorId);
      if (secMission && this.campaign.isMissionAvailable(secMission)) {
        return secMission;
      }
      const next = this.campaign.getNextMission();
      if (next) return next;
      return secMission || (HB.CampaignData && HB.CampaignData.ACT1_MISSIONS[0]);
    },

    syncCampaignUI() {
      if (!this.campaign || !HB.CampaignData) return;
      const st = this.campaign.state;
      const cd = HB.CampaignData;
      const prof = this.campaign.getFactionProfile ? this.campaign.getFactionProfile() : null;
      const actDef = this.campaign.getActDefinition ? this.campaign.getActDefinition() : { act: 1, title: 'ACT 1 · COLD PEACE', clockName: 'COLD PEACE TENSION', pivotTitle: 'PIVOT 1' };
      const salvage = st.salvage || 0;
      const cloneLabel = this.campaign.getCloneLabel ? this.campaign.getCloneLabel() : 'DECANT · MESH SYNC';
      const prestige = st.prestige !== undefined ? st.prestige : 4;
      const prBand = this.campaign.getPrestigeBand ? this.campaign.getPrestigeBand() : 'normal';
      const clockPct = Math.max(0, Math.min(100, Math.round(st.storyClock || 0)));
      const turnOps = this.campaign.getTurnOps ? this.campaign.getTurnOps() : [];
      const selectedOp = this.campaign.getSelectedOp ? this.campaign.getSelectedOp() : null;

      // Top Map Header Pills
      const elActPill = document.getElementById('camp-act-pill');
      const elDraftPill = document.getElementById('camp-draft-pill');
      const elPrPill = document.getElementById('camp-prestige-pill');
      const elSalvagePill = document.getElementById('camp-salvage-pill');
      const elDryBadge = document.getElementById('camp-drydock-badge');
      const elDrySalvage = document.getElementById('camp-drydock-salvage');
      const elDrySalvageSub = document.getElementById('camp-drydock-salvage-sub');
      const elProg = document.getElementById('camp-progress-text');
      if (elActPill) {
        elActPill.textContent = st.campaignCompleted ? 'CAMPAIGN COMPLETE' : actDef.title;
      }
      if (elDraftPill) elDraftPill.textContent = cloneLabel;
      if (elPrPill) {
        elPrPill.textContent = `PRESTIGE ${prestige}/10`;
        elPrPill.className = `campaign-prestige-pill${prBand === 'low' ? ' band-low' : prBand === 'high' ? ' band-high' : ''}`;
      }
      if (elSalvagePill) elSalvagePill.textContent = `⚙ ${salvage}`;
      if (elDryBadge) elDryBadge.textContent = `⚙ ${salvage} SALVAGE`;
      if (elDrySalvage) elDrySalvage.textContent = `⚙ ${salvage}`;
      if (elDrySalvageSub) elDrySalvageSub.textContent = `⚙ ${salvage} SALVAGE`;
      if (elProg) elProg.textContent = `DAY ${this.campaign.getDay()}`;

      // Plain-English Next Major Battle Progress Bar
      const elClockBar = document.getElementById('camp-story-clock-bar');
      const elClockLbl = document.getElementById('camp-clock-label');
      const elClockFill = document.getElementById('camp-clock-fill');
      const elClockPct = document.getElementById('camp-clock-pct');
      const isPivotReady = clockPct >= 100 && !st.campaignCompleted;
      if (elClockBar && elClockLbl && elClockFill && elClockPct) {
        const missionsLeft = Math.max(1, Math.ceil((100 - clockPct) / 25));
        elClockBar.classList.toggle('is-pivot', isPivotReady);
        elClockLbl.textContent = st.campaignCompleted
          ? 'CAMPAIGN COMPLETE'
          : isPivotReady
            ? 'MAJOR BATTLE READY'
            : 'NEXT MAJOR BATTLE';
        elClockFill.style.width = `${clockPct}%`;
        elClockPct.textContent = st.campaignCompleted
          ? 'ARAVEL GATE SECURED ✓'
          : isPivotReady
            ? 'LAUNCH TO ADVANCE'
            : `${missionsLeft} MISSION${missionsLeft > 1 ? 'S' : ''} AWAY`;
      }

      // Dynamic Plain-English Campaign Goal line at bottom of map
      const elGoalTxt = document.getElementById('camp-goal-text');
      if (elGoalTxt) {
        if (st.campaignCompleted) {
          elGoalTxt.textContent = 'Aravel Gate secured! Keep flying missions or start a New Run with another faction.';
        } else if (isPivotReady) {
          elGoalTxt.textContent = 'Major Battle ready! Prep your ship in the Ready Room and launch the decisive engagement.';
        } else if ((st.act || 1) === 1) {
          elGoalTxt.textContent = 'Pick a mission to earn Salvage & Prestige. Win ~4 missions to trigger a Major Battle and unlock your Corvette.';
        } else if ((st.act || 1) === 2) {
          elGoalTxt.textContent = 'Push deeper into the Aravel system. Trigger the next Major Battle to unlock your Frigate.';
        } else {
          elGoalTxt.textContent = 'Build your strength for the final Battle of Aravel Gate.';
        }
      }

      // Miner Allies (Aravel Union) Status — shown inside Ready Room next to Free Favors
      const uStage = this.campaign.getUnionStage();
      const elUStage = document.getElementById('camp-union-stage-tag');
      if (elUStage) {
        const minerWord = uStage.stage === 1 ? 'FRIENDLY' : uStage.stage === 2 ? 'WARY' : 'HOSTILE';
        elUStage.textContent = `${minerWord} (${Math.round(st.unionTrust)}%)`;
        elUStage.className = `camp-union-stage stage-${uStage.stage}`;
      }

      // Progressive Reveal: Primary Rival Supply (hidden on Turn 1 until Turn 2+ or a line is disrupted)
      const mainRival = (prof && prof.rivals && prof.rivals[0]) || 'concord';
      const elEconHead = document.getElementById('camp-econ-heading');
      if (elEconHead) elEconHead.textContent = 'RIVAL SUPPLY';
      const elSupplyWrap = document.getElementById('camp-supply-wrap');
      const elSupply = document.getElementById('camp-supply-pills');
      const elSupplyStatus = document.getElementById('camp-supply-summary-status');
      const btnSupplyToggle = document.getElementById('btn-camp-supply-toggle');
      let shortageCount = 0;
      if (elSupply) {
        const sup = this.campaign.getFactionSupplyState(mainRival);
        let okCount = 0;
        const totalCount = cd.RESOURCE_IDS.length;
        elSupply.innerHTML = cd.RESOURCE_IDS.map((rid) => {
          const r = sup[rid];
          if (!r) return '';
          if (r.shortage) shortageCount++;
          else okCount++;
          const status = r.shortage ? (r.disruptedTurns > 0 ? `CUT (${r.disruptedTurns}t)` : 'LOW') : 'OK';
          return `<span class="camp-res-pill${r.shortage ? ' is-shortage' : ''}" title="${r.name}: ${r.combatEffectDesc}">${r.shortName}: ${status}</span>`;
        }).join('');
        if (elSupplyStatus) {
          elSupplyStatus.textContent =
            shortageCount > 0
              ? `⚠ ${shortageCount} CUT ▾`
              : `${okCount}/${totalCount} ACTIVE ▾`;
        }
        if (btnSupplyToggle) {
          btnSupplyToggle.classList.toggle('has-shortage', shortageCount > 0);
        }
      }
      const showSupply = (st.turn || 1) >= 2 || shortageCount > 0;
      if (elSupplyWrap) {
        elSupplyWrap.classList.toggle('hidden', !showSupply);
      }

      // Selected Sector Compact Strip (show passage alert only on active collapse/restriction)
      const secId = (selectedOp && selectedOp.sectorId) || this.campaignSelectedSectorId;
      const sec = cd.getSector(secId) || cd.SECTORS[0];
      const revealed = Boolean(st.revealedSectors[sec.id]);
      const owner = revealed ? st.sectorOwners[sec.id] || sec.initialOwner : 'unclaimed';
      const ownerLabels = {
        treaty: 'BELLAR TREATY',
        concord: 'MERIDIAN CONCORD',
        farline: 'FARLINE',
        union: 'ARAVEL UNION',
        unclaimed: 'UNCHARTED'
      };
      const elZone = document.getElementById('camp-sec-zone');
      const elName = document.getElementById('camp-sec-name');
      const elOwner = document.getElementById('camp-sec-owner');
      const elPass = document.getElementById('camp-sec-passage');
      if (elZone) elZone.textContent = sec.zone;
      if (elName) elName.textContent = revealed ? sec.name : `? ${sec.name}`;
      if (elOwner) elOwner.textContent = ownerLabels[owner] || owner.toUpperCase();
      if (elPass) {
        if (sec.id === 'lantern_cut' && (st.lanternCutCollapsedTurns || 0) > 0) {
          elPass.textContent = `LANTERN CUT COLLAPSED (${st.lanternCutCollapsedTurns} turns) · Passage sealed`;
          elPass.classList.remove('hidden');
        } else if (sec.id === 'dusk_yard' && !uStage.duskYardOpen) {
          elPass.textContent = 'DUSK YARD RESTRICTED · Miners Wary';
          elPass.classList.remove('hidden');
        } else {
          elPass.classList.add('hidden');
        }
      }

      // Streamlined Numbered 1-3 Mission Cards (matched to numbered pins on the Solar Map!)
      const elOpsTabLbl = document.getElementById('camp-ops-tab-label');
      if (elOpsTabLbl) {
        elOpsTabLbl.textContent =
          turnOps.length === 1 && turnOps[0].isPivot
            ? `★ MAJOR BATTLE`
            : `PICK MISSION (${turnOps.length})`;
      }
      const elOpsList = document.getElementById('camp-turn-ops-list');
      if (elOpsList) {
        elOpsList.innerHTML = turnOps
          .map((op, idx) => {
            const isSel = selectedOp && selectedOp.id === op.id;
            const cls = [
              'op-card',
              isSel ? 'selected' : '',
              op.isWreckRecovery ? 'is-wreck' : '',
              op.isFollowUp ? 'is-followup' : '',
              op.isPivot ? 'is-pivot' : ''
            ]
              .filter(Boolean)
              .join(' ');
            const hasSpecial = Boolean(
              op.isUnderdog ||
                op.isFollowUp ||
                op.isWreckRecovery ||
                op.isPivot
            );
            const t3Cls = op.isUnderdog || op.isPivot ? 't-risk' : 't-special';
            const cleanTag3 = op.isUnderdog
              ? 'HARD · +1 PRESTIGE'
              : op.isPivot
                ? 'MAJOR BATTLE'
                : op.isWreckRecovery
                  ? 'RECOVER GEAR'
                  : op.tag3 || 'SPECIAL';
            const tag3Html = hasSpecial
              ? `<span class="op-tag ${t3Cls}">${cleanTag3}</span>`
              : '';
            const resKey = op.resourceImpact || op.stakeResource;
            const resDef = resKey && cd.RESOURCES ? cd.RESOURCES[resKey] : null;
            const stakeHtml =
              showSupply && resDef
                ? `<span class="op-tag t-stake">WEAKENS RIVAL ${resDef.shortName}</span>`
                : '';
            const opSec = cd.getSector ? cd.getSector(op.sectorId) : null;
            const opStory =
              HB.StoryData && typeof HB.StoryData.getMissionStory === 'function'
                ? HB.StoryData.getMissionStory(op, st.playerFaction || 'treaty', opSec)
                : null;
            const storyHookHtml =
              opStory && opStory.cardHook
                ? `<div class="op-card-story">${opStory.cardHook}</div>`
                : '';
            const tiersHtml = isSel
              ? `<div class="op-card-tiers"><strong>GOAL:</strong> ${op.tier1Desc}<br/><strong>BONUS:</strong> ${op.tier2Desc}</div>`
              : '';
            const opEnemyLabel =
              (HB.Factions && HB.Factions.getFaction && HB.Factions.getFaction(op.enemyFaction || 'concord')?.shortName) ||
              ownerLabels[op.enemyFaction] ||
              (op.enemyFaction || 'CONCORD').toUpperCase();
            return (
              `<button type="button" class="${cls}" data-select-op="${op.id}">` +
              `<div class="op-card-top">` +
              `<span class="op-card-title-wrap"><span class="op-num-badge">${idx + 1}</span><span class="op-card-title">${op.title}</span></span>` +
              `<span class="op-card-enemy">VS ${opEnemyLabel}</span>` +
              `</div>` +
              `<div class="op-card-tags">` +
              `<span class="op-tag t-mode">${op.tag1 || op.modeLabel}</span>` +
              stakeHtml +
              tag3Html +
              `</div>` +
              storyHookHtml +
              tiersHtml +
              `</button>`
            );
          })
          .join('');

        elOpsList.querySelectorAll('[data-select-op]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const picked = this.campaign.selectOp(btn.dataset.selectOp);
            if (picked && picked.sectorId) {
              this.campaignSelectedSectorId = picked.sectorId;
            }
            this.syncCampaignUI();
          });
        });
      }

      const elMods = document.getElementById('camp-enemy-mods');
      const btnLaunch = document.getElementById('btn-launch-campaign-mission');
      const elReadyOpCode = document.getElementById('camp-ready-op-code');
      const elReadyOpTitle = document.getElementById('camp-ready-op-title');
      const elReadyOpEnemy = document.getElementById('camp-ready-op-enemy');
      const elReadyOpGoal = document.getElementById('camp-ready-op-goal');
      if (selectedOp) {
        const enemyMods = this.campaign.getEnemyCombatModifiers(selectedOp.enemyFaction);
        if (elMods) {
          if (enemyMods.activeTags.length > 0) {
            elMods.classList.remove('hidden');
            elMods.innerHTML = enemyMods.activeTags
              .map((t) => `<span class="camp-mod-chip">${t.label}</span>`)
              .join('');
          } else {
            elMods.classList.add('hidden');
            elMods.innerHTML = '';
          }
        }
        const selEnemyLabel =
          (HB.Factions && HB.Factions.getFaction && HB.Factions.getFaction(selectedOp.enemyFaction || 'concord')?.shortName) ||
          ownerLabels[selectedOp.enemyFaction] ||
          (selectedOp.enemyFaction || 'CONCORD').toUpperCase();
        if (elReadyOpCode) elReadyOpCode.textContent = selectedOp.code || 'OP';
        if (elReadyOpTitle) elReadyOpTitle.textContent = selectedOp.title || 'ACTIVE SORTIE';
        if (elReadyOpEnemy) elReadyOpEnemy.textContent = `VS ${selEnemyLabel}`;
        if (elReadyOpGoal) {
          elReadyOpGoal.textContent = `GOAL: ${selectedOp.tier1Desc || 'Complete primary goal'} · BONUS: ${selectedOp.tier2Desc || 'Clear all hostiles'}`;
        }
        if (btnLaunch) {
          btnLaunch.textContent = `LAUNCH ${selectedOp.code || 'OP'} · ${selectedOp.title.toUpperCase()}`;
        }
      }

      // Active Field Mods + Low-Prestige Handler Wingman Badge + Queued Union Favor + Inline Pending Mod Picker
      const activeModIds = st.activeFieldMods || [];
      const maxSlots = this.campaign.getMaxFieldModSlots();
      const hasPendingMods = Boolean(
        st.pendingModChoices && Array.isArray(st.pendingModChoices.choices) && st.pendingModChoices.choices.length > 0
      );
      const elModsStrip = document.getElementById('camp-mods-strip');
      const elModsLbl = document.getElementById('camp-mods-label');
      const elModsList = document.getElementById('camp-active-mods-list');
      const elHandlerBadge = document.getElementById('camp-handler-badge');
      const elFavorTag = document.getElementById('camp-favor-active-tag');
      const elPendingBox = document.getElementById('camp-pending-mod-box');

      if (elModsStrip) {
        elModsStrip.classList.toggle('hidden', activeModIds.length === 0 && !hasPendingMods);
      }
      if (elModsLbl) elModsLbl.textContent = `ACTIVE FIELD MODS (${activeModIds.length} / ${maxSlots})`;
      if (elHandlerBadge) {
        const hw = this.campaign.getHandlerWingmanSpec ? this.campaign.getHandlerWingmanSpec() : null;
        if (hw) {
          elHandlerBadge.textContent = `HANDLER: ${hw.name}`;
          elHandlerBadge.classList.remove('hidden');
        } else {
          elHandlerBadge.classList.add('hidden');
        }
      }
      if (elFavorTag) {
        if (st.activeUnionFavor) {
          const fav = cd.getUnionFavor(st.activeUnionFavor);
          elFavorTag.textContent = fav ? `✓ ${fav.shortLabel}` : '✓ UNION PERK READY';
          elFavorTag.classList.remove('hidden');
        } else {
          elFavorTag.classList.add('hidden');
        }
      }
      if (elModsList) {
        elModsList.innerHTML = activeModIds
          .map((mid) => {
            const mod = cd.getFieldMod(mid);
            if (!mod) return '';
            return `<span class="camp-field-mod-chip" title="${mod.effect}">${mod.name} <em>${mod.shortEffect}</em></span>`;
          })
          .join('');
      }
      if (elPendingBox) {
        const pend = st.pendingModChoices;
        if (pend && Array.isArray(pend.choices) && pend.choices.length > 0) {
          elPendingBox.classList.remove('hidden');
          const rerolls = pend.rerollsLeft || 0;
          elPendingBox.innerHTML =
            `<div class="camp-pending-head">` +
            `<span>★ UNCLAIMED FIELD MOD — PICK 1 OF 3</span>` +
            `<button type="button" class="camp-mini-btn" id="btn-camp-inline-reroll"${rerolls <= 0 ? ' disabled' : ''}>↻ REROLL (${rerolls})</button>` +
            `</div>` +
            `<div class="camp-pending-btns">` +
            pend.choices
              .map((cid) => {
                const mod = cd.getFieldMod(cid);
                if (!mod) return '';
                return `<button type="button" class="camp-pending-pick" data-inline-mod="${mod.id}"><strong>${mod.name}</strong><span>${mod.shortEffect}</span></button>`;
              })
              .join('') +
            `</div>`;
          elPendingBox.querySelectorAll('[data-inline-mod]').forEach((b) => {
            b.addEventListener('click', () => {
              if (this.campaign.pickFieldMod(b.dataset.inlineMod)) {
                this.syncCampaignUI();
              }
            });
          });
          const btnIR = elPendingBox.querySelector('#btn-camp-inline-reroll');
          if (btnIR) {
            btnIR.addEventListener('click', () => {
              if (this.campaign.rerollFieldMods()) this.syncCampaignUI();
            });
          }
        } else {
          elPendingBox.classList.add('hidden');
          elPendingBox.innerHTML = '';
        }
      }

      // Dynamic Faction Drydock (Hide locked PR 7+ prototypes & banner until Prestige 6+)
      const elDryHead = document.getElementById('camp-drydock-heading');
      if (elDryHead && prof) elDryHead.textContent = `${prof.drydockName.toUpperCase()} · UPGRADES`;
      const elDisc = document.getElementById('camp-drydock-discount-tag');
      if (elDisc) elDisc.classList.toggle('hidden', !st.drydockDiscountNext);

      let canBuyAnyUpgrade = false;
      const elDryList = document.getElementById('camp-drydock-list');
      if (elDryList && Array.isArray(cd.DRYDOCK_UPGRADES)) {
        const levels = st.drydockLevels || {};
        let hiddenProtoCount = 0;
        const rowsHtml = cd.DRYDOCK_UPGRADES.map((u) => {
          const lv = levels[u.id] || 0;
          const maxed = lv >= u.maxLevel;
          const prLocked = Boolean(u.requiresPrestige && prestige < u.requiresPrestige);
          if (prLocked) {
            hiddenProtoCount++;
            return '';
          }
          const nextCost = maxed ? 0 : this.campaign.getDrydockUpgradeCost(u.id);
          const canBuy = !maxed && salvage >= nextCost;
          if (canBuy) canBuyAnyUpgrade = true;
          let pips = '';
          for (let p = 0; p < u.maxLevel; p++) {
            pips += `<span class="drydock-pip${p < lv ? ' filled' : ''}"></span>`;
          }
          const curTxt = lv > 0 ? `<strong>${u.effectText(lv)}</strong> · ` : '';
          const rowCls = `drydock-row${u.requiresPrestige ? ' is-proto' : ''}${!canBuy && !maxed ? ' is-unaffordable' : ''}`;
          const btnLabel = maxed ? 'MAXED' : `⚙ ${nextCost}`;
          return (
            `<div class="${rowCls}">` +
            `<div class="drydock-info">` +
            `<div class="drydock-title-row"><span class="drydock-name">${u.name}</span><span class="drydock-pips">${pips}</span></div>` +
            `<div class="drydock-desc">${curTxt}${u.perLevelDesc}</div>` +
            `</div>` +
            `<button type="button" class="drydock-buy-btn${maxed ? ' is-maxed' : ''}" data-buy-upgrade="${u.id}"${!canBuy ? ' disabled' : ''}>${btnLabel}</button>` +
            `</div>`
          );
        }).join('');
        // Only hint at Prestige 7+ Prototypes once player reaches Prestige 6+
        const protoHintHtml =
          hiddenProtoCount > 0 && prestige >= 6
            ? `<div class="drydock-proto-hint">★ 1 Prestige away from unlocking ${hiddenProtoCount} Prototype Upgrades (Prestige 7+)</div>`
            : '';
        elDryList.innerHTML = rowsHtml + protoHintHtml;
        elDryList.querySelectorAll('[data-buy-upgrade]').forEach((b) => {
          b.addEventListener('click', () => {
            if (this.campaign.buyDrydockUpgrade(b.dataset.buyUpgrade)) {
              this.syncCampaignUI();
            }
          });
        });
      }

      const canClaimFavor = this.campaign.canClaimUnionFavor();
      const elPerkDot = document.getElementById('camp-perk-tab-dot');
      if (elPerkDot) elPerkDot.classList.toggle('hidden', !canClaimFavor);

      const elFavStatus = document.getElementById('camp-favor-status');
      const elFavList = document.getElementById('camp-favors-list');
      const elMinerSub = document.getElementById('camp-miner-sub');
      if (elFavStatus) {
        if (st.activeUnionFavor) {
          elFavStatus.textContent = 'CLAIMED ✓';
          elFavStatus.className = 'camp-favor-status active';
        } else if (uStage.stage !== 1) {
          elFavStatus.textContent = 'MINERS WARY';
          elFavStatus.className = 'camp-favor-status locked';
        } else if ((st.unionFavorCooldown || 0) > 0) {
          elFavStatus.textContent = `COOLDOWN (${st.unionFavorCooldown}t)`;
          elFavStatus.className = 'camp-favor-status locked';
        } else {
          elFavStatus.textContent = 'PICK 1 FREE';
          elFavStatus.className = 'camp-favor-status ready';
        }
      }
      if (elFavList && Array.isArray(cd.UNION_FAVORS)) {
        if (st.activeUnionFavor) {
          const fav = cd.getUnionFavor(st.activeUnionFavor);
          if (elMinerSub) elMinerSub.textContent = 'Miner support is locked in for this sortie.';
          elFavList.innerHTML =
            `<div class="camp-favor-claimed-card">` +
            `<div class="camp-favor-claimed-title">✓ ${fav ? fav.name : 'Miner Support Active'}</div>` +
            `<div class="camp-favor-claimed-desc">${fav ? fav.desc : 'Active for your next launch.'}</div>` +
            `<button type="button" class="camp-favor-go-upgrades" id="btn-favor-jump-upgrades">Check Ship Upgrades (⚙ ${salvage}) →</button>` +
            `</div>`;
          const btnJump = document.getElementById('btn-favor-jump-upgrades');
          if (btnJump) {
            btnJump.addEventListener('click', () => this.setCampaignPrepTab('upgrades', true));
          }
        } else if (!canClaimFavor) {
          const reason =
            uStage.stage !== 1
              ? 'Aravel Union miners are no longer Friendly. Protect neutral miner vessels in combat to regain free support.'
              : `Miner support is recharging (${st.unionFavorCooldown} mission${st.unionFavorCooldown > 1 ? 's' : ''} remaining).`;
          if (elMinerSub) elMinerSub.textContent = 'No free perk available before this sortie.';
          elFavList.innerHTML = `<div class="camp-favor-unavail-card">${reason}</div>`;
        } else {
          if (elMinerSub) elMinerSub.textContent = 'Neutral belt miners will lend you 1 free boost for this sortie.';
          elFavList.innerHTML = cd.UNION_FAVORS.map((f) => {
            return (
              `<div class="favor-row">` +
              `<div class="favor-info">` +
              `<span class="favor-name">${f.name}</span>` +
              `<span class="favor-desc">${f.desc}</span>` +
              `</div>` +
              `<button type="button" class="favor-claim-btn" data-claim-favor="${f.id}">CLAIM</button>` +
              `</div>`
            );
          }).join('');
          elFavList.querySelectorAll('[data-claim-favor]').forEach((b) => {
            b.addEventListener('click', () => {
              const res = this.campaign.claimUnionFavor(b.dataset.claimFavor);
              if (res && res.ok) {
                this.syncCampaignUI();
              }
            });
          });
        }
      }

      const hasReadyAlert = canBuyAnyUpgrade || canClaimFavor || hasPendingMods;
      const elReadyDot = document.getElementById('camp-ready-alert-dot');
      if (elReadyDot) {
        elReadyDot.classList.toggle('hidden', !hasReadyAlert);
      }

      const elLoreNote = document.getElementById('camp-clone-lore-note');
      if (elLoreNote && prof) {
        const bayNote =
          prof.bayLoreNote ||
          'Off-world commanders back up across faction vats; mortal Aravel Union crews have no vats and bitterly call outsiders "Spares."';
        elLoreNote.innerHTML =
          `<strong>${prof.bayName.toUpperCase()} · ${cloneLabel}:</strong> ${bayNote}`;
      }

      // Dynamic Faction Flagship Hull Names — Hide locked hulls & hide switcher until 2+ hulls unlocked!
      const elFlagLbl = document.getElementById('camp-flagship-label');
      const elFlagName = document.getElementById('camp-flagship-name');
      if (elFlagLbl && prof) elFlagLbl.textContent = `${prof.shortName} FLAGSHIP`;
      const hullPills = document.getElementById('camp-hull-pills');
      const facNames = {
        treaty: { fighter_mk1: 'Kestrel Fighter', bomber_mk1: 'Harrier Bomber', corvette_mk1: 'Vanguard Corvette', frigate_mk1: 'Aegis Frigate', destroyer_mk1: 'Valkyrie Destroyer', cruiser_mk1: 'Sovereign Cruiser' },
        concord: { fighter_mk1: 'Sceptre Fighter', bomber_mk1: 'Halberd Bomber', corvette_mk1: 'Signet Corvette', frigate_mk1: 'Regent Frigate', destroyer_mk1: 'Vindicator Destroyer', cruiser_mk1: 'Imperator Cruiser' },
        farline: { fighter_mk1: 'Scrapper Fighter', bomber_mk1: 'Brimstone Bomber', corvette_mk1: 'Mule-Rig Corvette', frigate_mk1: 'Ironclad Frigate', destroyer_mk1: 'Corsair Destroyer', cruiser_mk1: 'Foundry Cruiser' }
      };
      const names = facNames[st.playerFaction || 'treaty'] || facNames.treaty;
      const curName = names[this.playerShipClass || 'fighter_mk1'] || 'Fighter';
      if (elFlagName) elFlagName.textContent = curName;
      if (this.elTopbarHullTag && prof) {
        this.elTopbarHullTag.textContent = `${prof.shortName.replace('THE ', '')} · ${curName.toUpperCase()}`;
      }
      if (hullPills) {
        let unlockedCount = 0;
        hullPills.querySelectorAll('.camp-hull-btn').forEach((btn) => {
          const hid = btn.dataset.hull;
          const unlocked = this.campaign.isHullUnlocked(hid);
          if (unlocked) unlockedCount++;
          btn.classList.toggle('hidden', !unlocked);
          btn.classList.toggle('locked', !unlocked);
          btn.classList.toggle('selected', unlocked && this.playerShipClass === hid);
          btn.textContent = names[hid];
          btn.title = unlocked ? `Deploy ${names[hid]}` : '';
        });
        hullPills.classList.toggle('hidden', unlockedCount <= 1);
      }

      if (!this._campaignPrepTabUserChosen) {
        this.campaignReadyPrepTab = canClaimFavor ? 'perks' : 'upgrades';
      }
      this._syncCampaignPrepTabs();
      this._renderLoadoutPresetCards('camp-ready-presets-grid');
      this.redrawReadyHangar();
      this.redrawCampaignMap();
    },

    /**
     * High-angle top-down Expanse CIC perspective projector (looking DOWN from above:
     * bottom/front edge ny > 0 appears slightly closer/wider, top/far edge ny < 0 recedes).
     */
    _getCampaignMapProjector(w, h) {
      const zoom = this.campaignMapZoom || 1.0;
      const R = Math.min(w * 0.56, h * 0.54) * zoom;
      const cx = w * 0.5 + (this.campaignMapPanX || 0);
      const cy = h * 0.49 + (this.campaignMapPanY || 0);
      const squashY = 0.85;
      const project = (nx, ny) => {
        const persp = 1 / (1 - ny * 0.14);
        return {
          x: cx + nx * R * persp,
          y: cy + ny * R * squashY * persp,
          persp
        };
      };
      return { w, h, cx, cy, R, zoom, squashY, project };
    },

    redrawCampaignMap() {
      const canvas = this.elCampaignCanvas;
      if (!canvas || !this.campaign || !HB.CampaignData) return;
      const ctx = canvas.getContext && canvas.getContext('2d');
      if (!ctx) return;

      const rect = canvas.getBoundingClientRect();
      const w = Math.max(360, Math.round(rect.width || canvas.width || 760));
      const h = Math.max(240, Math.round(rect.height || canvas.height || 520));
      const { dpr } = HB.Draw.ensureHiDPI(canvas, w, h, 2);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const proj = this._getCampaignMapProjector(w, h);
      const { cx, cy, R, zoom, project } = proj;
      const cd = HB.CampaignData;
      const st = this.campaign.state;
      const activeRaidLane = this.campaign.getActiveRaidLane();
      const animT = this.campaignMapAnimTime || 0;

      const FACTION_COLS = {
        treaty: '#38bdf8',
        concord: '#fb7185',
        farline: '#fbbf24',
        union: '#34d399',
        unclaimed: '#64748b'
      };

      const posOf = (sectorId) => {
        const np = this.campaign.getSectorNormPos(sectorId);
        return project(np.x, np.y);
      };

      const drawOrbitEllipse = (normR, steps) => {
        const n = steps || 72;
        ctx.beginPath();
        for (let i = 0; i <= n; i++) {
          const a = (i / n) * Math.PI * 2;
          const pt = project(Math.cos(a) * normR, Math.sin(a) * normR);
          if (i === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
      };

      // 1. Deep-Space Radial Backdrop & Subtle Twinkling Starfield
      const bgGrad = ctx.createRadialGradient(cx, cy, 18, cx, cy, Math.max(w, h) * 0.72);
      bgGrad.addColorStop(0, '#091529');
      bgGrad.addColorStop(0.65, '#050b18');
      bgGrad.addColorStop(1, '#02050d');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < 140; i++) {
        const h1 = Math.sin(i * 19.31 + 1.7) * 43758.5453;
        const h2 = Math.sin(i * 91.73 + 3.1) * 24634.6345;
        const sx = (h1 - Math.floor(h1)) * w;
        const sy = (h2 - Math.floor(h2)) * h;
        const sr = 0.55 + (i % 3) * 0.35;
        const tw = 0.65 + 0.35 * Math.sin(animT * 1.6 + i);
        ctx.fillStyle = `rgba(210, 232, 255, ${(0.14 + (i % 5) * 0.08) * tw})`;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Expanse CIC Top-Down Polar Grid & Outer Astrolabe Compass Ticks
      ctx.save();
      const polarRings = [
        { r: 0.27, label: '1.5 AU' },
        { r: 0.40, label: '' },
        { r: 0.56, label: 'CINDER BELT' },
        { r: 0.78, label: '' },
        { r: 0.96, label: '9.6 AU · OUTER RIM' }
      ];
      ctx.font = HB.Draw.monoFont(700, 8.5);
      ctx.textAlign = 'center';
      for (let ri = 0; ri < polarRings.length; ri++) {
        const ring = polarRings[ri];
        drawOrbitEllipse(ring.r, 84);
        ctx.strokeStyle =
          ri === polarRings.length - 1
            ? 'rgba(116, 186, 238, 0.24)'
            : 'rgba(86, 168, 226, 0.13)';
        ctx.lineWidth = ri === polarRings.length - 1 ? 1.15 : 0.9;
        ctx.stroke();
        if (ring.label) {
          const topPt = project(0, -ring.r);
          ctx.fillStyle = 'rgba(148, 190, 226, 0.42)';
          ctx.fillText(ring.label, topPt.x, topPt.y - 5);
        }
      }

      // 24 subtle azimuth ticks around outer compass rim + 8 faint radial spokes
      for (let k = 0; k < 24; k++) {
        const ang = (k / 24) * Math.PI * 2;
        const isMajor = k % 3 === 0;
        const p0 = project(Math.cos(ang) * (isMajor ? 0.14 : 0.93), Math.sin(ang) * (isMajor ? 0.14 : 0.93));
        const p1 = project(Math.cos(ang) * 0.985, Math.sin(ang) * 0.985);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.strokeStyle = isMajor ? 'rgba(86, 168, 226, 0.085)' : 'rgba(125, 211, 252, 0.22)';
        ctx.lineWidth = isMajor ? 0.85 : 1.0;
        ctx.stroke();
      }
      ctx.restore();

      // 3. Tilted 360° Cinder Belt Debris Field (340 crisp dust & rock flecks with carved crossings!)
      ctx.save();
      drawOrbitEllipse(0.48, 84);
      ctx.strokeStyle = 'rgba(120, 152, 188, 0.09)';
      ctx.lineWidth = Math.max(24, R * 0.155);
      ctx.stroke();

      const angCinder = this.campaign.getSectorAngle('cinder_crossing');
      const angLantern = this.campaign.getSectorAngle('lantern_cut');
      const angQuiet = this.campaign.getSectorAngle('quiet');
      const beltDrift = ((st.turn || 1) - 1) * 2.8 * (Math.PI / 180) + animT * 0.008;
      const lanternCollapsed = (st.lanternCutCollapsedTurns || 0) > 0;

      for (let i = 0; i < 340; i++) {
        const h1 = Math.sin(i * 12.9898) * 43758.5453;
        const h2 = Math.sin(i * 78.233) * 24634.6345;
        const f1 = h1 - Math.floor(h1);
        const f2 = h2 - Math.floor(h2);
        const ang = f1 * Math.PI * 2 + beltDrift;
        const rr = 0.40 + f2 * 0.158;

        const dCinder = Math.abs(Math.atan2(Math.sin(ang - angCinder), Math.cos(ang - angCinder)));
        const dLantern = Math.abs(Math.atan2(Math.sin(ang - angLantern), Math.cos(ang - angLantern)));
        const dQuiet = Math.abs(Math.atan2(Math.sin(ang - angQuiet), Math.cos(ang - angQuiet)));
        if (dCinder < 0.082) continue;
        if (!lanternCollapsed && dLantern < 0.062) continue;
        if (dQuiet < 0.052 && rr > 0.448 && rr < 0.512) continue;

        const pt = project(Math.cos(ang) * rr, Math.sin(ang) * rr);
        const sz = (0.85 + (i % 3) * 0.55) * pt.persp;
        ctx.fillStyle =
          i % 7 === 0
            ? 'rgba(216, 232, 248, 0.48)'
            : i % 3 === 0
              ? 'rgba(156, 184, 214, 0.30)'
              : 'rgba(128, 154, 184, 0.20)';
        ctx.fillRect(pt.x, pt.y, sz, sz);
      }
      ctx.restore();

      // Active missions indexed 1..3
      const turnOps = this.campaign.getTurnOps ? this.campaign.getTurnOps() : [];
      const selectedOp = this.campaign.getSelectedOp ? this.campaign.getSelectedOp() : null;
      const opsBySector = {};
      turnOps.forEach((op, idx) => {
        if (!op || !op.sectorId) return;
        if (!opsBySector[op.sectorId]) opsBySector[op.sectorId] = [];
        opsBySector[op.sectorId].push({
          num: idx + 1,
          op,
          isSelected: Boolean(selectedOp && selectedOp.id === op.id)
        });
      });

      // 4. Individual Orbital Ellipses (highlight selected mission's orbital track!)
      ctx.save();
      cd.SECTORS.forEach((s) => {
        const revealed = Boolean(st.revealedSectors[s.id]);
        const hasMission = Boolean(opsBySector[s.id]);
        if (!revealed && !hasMission) return;
        if (s.beltCrossing || s.isPublicCrossing) return;
        const isSelOrbit = Boolean(
          (selectedOp && selectedOp.sectorId === s.id) || s.id === this.campaignSelectedSectorId
        );
        drawOrbitEllipse(s.r, 72);
        ctx.strokeStyle = isSelOrbit ? 'rgba(56, 189, 248, 0.42)' : 'rgba(125, 178, 224, 0.13)';
        ctx.lineWidth = isSelOrbit ? 1.35 : 0.85;
        ctx.stroke();
      });
      ctx.restore();

      // 5. Optional Freighter Trade Lanes (when ROUTES toggle enabled)
      if (this.campaignShowLanes) {
        cd.TRADE_LANES.forEach((lane, lIdx) => {
          const isRaidLane = activeRaidLane && activeRaidLane.id === lane.id;
          const nodeIds = this.campaign.getLaneNodes(lane);
          const pts = nodeIds.map((nid) => posOf(nid));
          ctx.save();
          ctx.strokeStyle = lane.color + (isRaidLane ? 'bb' : '55');
          ctx.lineWidth = isRaidLane ? 2.0 : 1.25;
          if (lane.dashed) ctx.setLineDash([4, 5]);
          for (let s = 0; s < pts.length - 1; s++) {
            const p0 = pts[s];
            const p1 = pts[s + 1];
            const mx = (p0.x + p1.x) * 0.5;
            const my = (p0.y + p1.y) * 0.5;
            const dStar = Math.hypot(mx - cx, my - cy);
            const push = dStar < R * 0.24 ? R * 0.26 - dStar : 14;
            const angOut = dStar > 1 ? Math.atan2(my - cy, mx - cx) : s;
            const cpx = mx + Math.cos(angOut) * push;
            const cpy = my + Math.sin(angOut) * push;

            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.quadraticCurveTo(cpx, cpy, p1.x, p1.y);
            ctx.stroke();

            const t = (animT * 0.16 + lIdx * 0.27 + s * 0.33) % 1;
            const u = 1 - t;
            const fx = u * u * p0.x + 2 * u * t * cpx + t * t * p1.x;
            const fy = u * u * p0.y + 2 * u * t * cpy + t * t * p1.y;
            ctx.fillStyle = isRaidLane ? '#fde68a' : lane.color;
            ctx.beginPath();
            ctx.arc(fx, fy, isRaidLane ? 2.8 : 2.0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.setLineDash([]);
          ctx.restore();
        });
      }

      // 6. Central Star: ARAVEL (Layered Volumetric Corona + Subtle Optical Flare)
      const starPt = project(0, 0);
      const starPulse = 1 + 0.04 * Math.sin(animT * 2.2);
      const starRad = Math.max(14, 17 * Math.min(1.25, Math.sqrt(zoom)));
      HB.Draw.glow(
        ctx,
        starPt.x,
        starPt.y,
        starRad * 0.2,
        starRad * 3.8 * starPulse,
        [
          [0, '#ffffff'],
          [0.22, '#ffd87a'],
          [0.52, 'rgba(255, 178, 68, 0.22)'],
          [1, 'rgba(251, 191, 36, 0)']
        ],
        { save: false }
      );

      ctx.save();
      ctx.strokeStyle = 'rgba(255, 232, 165, 0.38)';
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.moveTo(starPt.x - starRad * 2.6, starPt.y);
      ctx.lineTo(starPt.x + starRad * 2.6, starPt.y);
      ctx.moveTo(starPt.x, starPt.y - starRad * 1.2);
      ctx.lineTo(starPt.x, starPt.y + starRad * 1.2);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#fffbeb';
      ctx.beginPath();
      ctx.arc(starPt.x, starPt.y, starRad * 0.52, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = HB.Draw.monoFont(800, 9);
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(253, 230, 138, 0.88)';
      ctx.fillText('ARAVEL', starPt.x, starPt.y + starRad * 0.85 + 11);

      // Helper: Day/Night Lit 3D-feel Planet Sphere facing Aravel!
      const drawLitPlanet = (px, py, rad, baseHex, atmoHex) => {
        const sunAng = Math.atan2(starPt.y - py, starPt.x - px);
        if (atmoHex) {
          const halo = ctx.createRadialGradient(px, py, rad * 0.82, px, py, rad * 1.65);
          halo.addColorStop(0, atmoHex + '55');
          halo.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(px, py, rad * 1.65, 0, Math.PI * 2);
          ctx.fill();
        }
        const litX = px + Math.cos(sunAng) * rad * 0.44;
        const litY = py + Math.sin(sunAng) * rad * 0.44;
        const g = ctx.createRadialGradient(litX, litY, rad * 0.08, px, py, rad * 1.12);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.28, baseHex);
        g.addColorStop(0.76, baseHex + 'aa');
        g.addColorStop(1, '#060c1a');
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
        ctx.fillStyle = g;
        ctx.fill();

        // Crisp illuminated crescent rim facing Aravel
        ctx.beginPath();
        ctx.arc(px, py, rad, sunAng - 1.05, sunAng + 1.05);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.lineWidth = 1.15;
        ctx.stroke();
      };

      // 7. Animated Expanse Curved Burn Trajectory from Faction Homeworld -> Selected Mission
      const homeByFac = { treaty: 'osteron', concord: 'sarn', farline: 'scrapyard' };
      const homeId = homeByFac[st.playerFaction] || 'osteron';
      const targetSecId = (selectedOp && selectedOp.sectorId) || this.campaignSelectedSectorId;
      const homeSec = cd.getSector(homeId);
      const targetSec = targetSecId ? cd.getSector(targetSecId) : null;
      if (homeSec && targetSec && homeSec.id !== targetSec.id) {
        const pA = posOf(homeSec.id);
        const pB = posOf(targetSec.id);
        const midX = (pA.x + pB.x) * 0.5;
        const midY = (pA.y + pB.y) * 0.5;
        // Bow arc slightly away from Aravel so burn vector never cuts through the star
        const dMidStar = Math.hypot(midX - starPt.x, midY - starPt.y);
        const bowDir = dMidStar > 1 ? Math.atan2(midY - starPt.y, midX - starPt.x) : -Math.PI * 0.5;
        const bowAmt = dMidStar < R * 0.35 ? R * 0.36 - dMidStar + 18 : 26;
        const cpX = midX + Math.cos(bowDir) * bowAmt;
        const cpY = midY + Math.sin(bowDir) * bowAmt;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(pA.x, pA.y);
        ctx.quadraticCurveTo(cpX, cpY, pB.x, pB.y);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.24)';
        ctx.lineWidth = 4.5;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(pA.x, pA.y);
        ctx.quadraticCurveTo(cpX, cpY, pB.x, pB.y);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.65;
        ctx.setLineDash([7, 5]);
        ctx.lineDashOffset = -animT * 26;
        ctx.stroke();
        ctx.setLineDash([]);

        // Animated transit pulse pip along burn curve
        const u = (animT * 0.26) % 1;
        const inv = 1 - u;
        const tx = inv * inv * pA.x + 2 * inv * u * cpX + u * u * pB.x;
        const ty = inv * inv * pA.y + 2 * inv * u * cpY + u * u * pB.y;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(tx, ty, 2.8, 0, Math.PI * 2);
        ctx.fill();

        // Midpoint Flip & Burn amber marker
        const fx = 0.25 * pA.x + 0.5 * cpX + 0.25 * pB.x;
        const fy = 0.25 * pA.y + 0.5 * cpY + 0.25 * pB.y;
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(fx, fy, 2.6, 0, Math.PI * 2);
        ctx.fill();

        // Subtle top-left Expanse CIC burn vector readout
        const nA = this.campaign.getSectorNormPos(homeSec.id);
        const nB = this.campaign.getSectorNormPos(targetSec.id);
        const auDist = Math.hypot(
          nA.x * (homeSec.au || 4.0) - nB.x * (targetSec.au || 4.0),
          nA.y * (homeSec.au || 4.0) - nB.y * (targetSec.au || 4.0)
        );
        const readout = `BURN VECTOR · ${homeSec.name.toUpperCase()} → ${targetSec.name.toUpperCase()} · ${Math.max(0.4, auDist).toFixed(1)} AU`;
        ctx.font = HB.Draw.monoFont(700, 9.5);
        const tw = ctx.measureText(readout).width;
        ctx.fillStyle = 'rgba(4, 10, 22, 0.72)';
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
        ctx.lineWidth = 1;
        ctx.fillRect(10, 10, tw + 16, 22);
        ctx.strokeRect(10, 10, tw + 16, 22);
        ctx.fillStyle = '#bae6fd';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(readout, 18, 21);
        ctx.restore();
      }

      // 8. Pass 1: Draw Revealed Celestial Bodies (depth-sorted top to bottom for top-down overlap!)
      const visibleSectors = cd.SECTORS.filter(
        (s) => Boolean(st.revealedSectors[s.id]) || Boolean(opsBySector[s.id])
      ).map((s) => ({ s, p: posOf(s.id) }));
      visibleSectors.sort((a, b) => a.p.y - b.p.y);

      visibleSectors.forEach(({ s, p }) => {
        const sectorOps = opsBySector[s.id] || [];
        const hasMission = sectorOps.length > 0;
        const revealed = Boolean(st.revealedSectors[s.id]);
        const owner = revealed ? st.sectorOwners[s.id] || s.initialOwner : 'unclaimed';
        const fCol = FACTION_COLS[owner] || '#64748b';
        const isSel =
          s.id === this.campaignSelectedSectorId || (selectedOp && selectedOp.sectorId === s.id);
        const isHov = s.id === this.campaignHoveredSectorId;
        const primaryOp = sectorOps.find((x) => x.isSelected) || sectorOps[0] || null;
        const isSelectedOpTarget = Boolean(primaryOp && primaryOp.isSelected);
        const sz = s.size * Math.min(1.3, Math.max(0.92, Math.sqrt(zoom))) * p.persp;

        ctx.save();
        ctx.globalAlpha = hasMission || isSel || isHov ? 1.0 : 0.72;

        // Rotating Target Acquisition Reticle on selected / hovered node
        if (isSelectedOpTarget || isSel || isHov) {
          const rr = sz + (isSelectedOpTarget ? 10 : 7);
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(animT * (isSelectedOpTarget ? 0.65 : -0.4));
          ctx.strokeStyle = isSelectedOpTarget ? '#38bdf8' : isSel ? '#e2e8f0' : fCol;
          ctx.lineWidth = isSelectedOpTarget ? 2.0 : 1.3;
          for (let b = 0; b < 4; b++) {
            const a0 = (b * Math.PI) / 2 - 0.34;
            const a1 = (b * Math.PI) / 2 + 0.34;
            ctx.beginPath();
            ctx.arc(0, 0, rr, a0, a1);
            ctx.stroke();
          }
          ctx.restore();
        } else if (primaryOp) {
          const pulse = 0.5 + 0.5 * Math.sin(animT * 3.8);
          ctx.strokeStyle = primaryOp.op.isPivot ? '#f59e0b' : 'rgba(125, 211, 252, 0.55)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(p.x, p.y, sz + 5 + pulse * 3.0, 0, Math.PI * 2);
          ctx.stroke();
        }

        if (s.isGate) {
          // Glowing rotating ancient Aravel Gate ring
          ctx.save();
          ctx.translate(p.x, p.y);
          const gg = ctx.createRadialGradient(0, 0, 1, 0, 0, sz * 1.45);
          gg.addColorStop(0, 'rgba(192, 132, 252, 0.55)');
          gg.addColorStop(0.6, 'rgba(56, 189, 248, 0.18)');
          gg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = gg;
          ctx.beginPath();
          ctx.arc(0, 0, sz * 1.45, 0, Math.PI * 2);
          ctx.fill();
          ctx.rotate(animT * 0.35);
          ctx.strokeStyle = '#d8b4fe';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.ellipse(0, 0, sz * 1.05, sz * 0.65, 0.25, 0, Math.PI * 2);
          ctx.stroke();
          for (let k = 0; k < 4; k++) {
            const a = (k * Math.PI) / 2;
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(Math.cos(a) * sz * 1.05, Math.sin(a) * sz * 0.65, 1.6, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        } else if (s.beltCrossing || s.isPublicCrossing) {
          const collapsed = s.id === 'lantern_cut' && lanternCollapsed;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(Math.PI / 4);
          ctx.strokeStyle = collapsed ? '#ef4444' : fCol;
          ctx.fillStyle = collapsed ? 'rgba(239, 68, 68, 0.28)' : 'rgba(10, 20, 36, 0.9)';
          ctx.lineWidth = 1.8;
          ctx.fillRect(-sz * 0.62, -sz * 0.62, sz * 1.24, sz * 1.24);
          ctx.strokeRect(-sz * 0.62, -sz * 0.62, sz * 1.24, sz * 1.24);
          ctx.restore();
        } else if (s.id === 'sarn' || s.id === 'sarn_nadir') {
          // Twin industrial moons orbiting each other
          const off = sz * 0.48;
          const a1 = animT * 0.5;
          drawLitPlanet(p.x + Math.cos(a1) * off, p.y + Math.sin(a1) * off * 0.75, sz * 0.72, s.color || '#f87171', '#fb7185');
          drawLitPlanet(p.x - Math.cos(a1) * off, p.y - Math.sin(a1) * off * 0.75, sz * 0.56, '#fda4af', null);
          ctx.strokeStyle = fCol;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.arc(p.x, p.y, sz + 2.5, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          const atmo = s.id === 'osteron' ? '#7dd3fc' : s.id === 'hearth' ? '#34d399' : null;
          drawLitPlanet(p.x, p.y, sz * 0.92, revealed ? s.color : '#475569', atmo);
          // Thin faction ownership ring
          ctx.strokeStyle = fCol;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(p.x, p.y, sz + 2.0, 0, Math.PI * 2);
          ctx.stroke();
          if (s.id === 'pell' || s.id === 'pell_grit') {
            const ma = animT * 0.85;
            ctx.fillStyle = '#e2e8f0';
            ctx.beginPath();
            ctx.arc(p.x + Math.cos(ma) * (sz + 6), p.y + Math.sin(ma) * (sz + 6) * 0.7, 2.0, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        const labelOffsets = {
          pell_grit: { dx: -16, dy: 4 },
          scrapyard: { dx: 18, dy: -2 },
          quiet: { dx: 0, dy: 2 }
        };
        const loff = labelOffsets[s.id] || { dx: 0, dy: 0 };
        ctx.font =
          hasMission || isSel ? HB.Draw.monoFont(800, 11) : HB.Draw.monoFont(600, 9.5);
        ctx.textAlign = 'center';
        ctx.fillStyle = isSelectedOpTarget ? '#ffffff' : hasMission ? '#e2e8f0' : 'rgba(186, 204, 224, 0.78)';
        ctx.fillText(s.name, p.x + loff.dx, p.y + sz + 15 + loff.dy);
        ctx.restore();
      });

      // 9. Pass 2: Draw crisp numbered Mission Pins (1, 2, 3) cleanly above active mission sectors
      Object.keys(opsBySector).forEach((secId) => {
        const list = opsBySector[secId];
        const sec = cd.getSector(secId);
        if (!sec || !list || list.length === 0) return;
        const p = posOf(secId);
        const sz = sec.size * Math.min(1.3, Math.max(0.92, Math.sqrt(zoom))) * p.persp;
        const spacing = 20;
        const startX = p.x - ((list.length - 1) * spacing) * 0.5;
        const pinY = p.y - sz - 15;

        list.forEach((item, i) => {
          const bx = startX + i * spacing;
          const by = pinY;
          ctx.save();
          ctx.beginPath();
          ctx.arc(bx, by, 9, 0, Math.PI * 2);
          ctx.fillStyle = item.isSelected
            ? '#38bdf8'
            : item.op.isPivot
              ? '#f59e0b'
              : '#0b1829';
          ctx.fill();
          ctx.lineWidth = item.isSelected ? 1.8 : 1.5;
          ctx.strokeStyle = item.isSelected ? '#e0f2fe' : '#38bdf8';
          ctx.stroke();

          ctx.font = HB.Draw.monoFont(800, 10.5);
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = item.isSelected || item.op.isPivot ? '#06131f' : '#7dd3fc';
          ctx.fillText(String(item.num), bx, by + 0.5);
          ctx.restore();
        });
      });
    }
  };

  Object.assign(HB.HUDController.prototype, mixinMethods);

  HB.HudCampaign = {
    methods: mixinMethods
  };
})(window);
