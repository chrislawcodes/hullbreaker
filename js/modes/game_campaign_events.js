(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  if (!HB.Game) return;

  const { makeFleet } = HB.Data;

  const mixinMethods = {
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
    },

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
    },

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

      this.allyFleet = makeFleet(mission.allyFleet);
      this.enemyFleet = makeFleet(
        mission.enemyFleet || { fighter_mk1: 1 }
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
    },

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
    },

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
    },

    /** One-time just-in-time combat hints for first Warship command and first 4-Quadrant Enemy Warship */
    _showJustInTimeCombatHints() {
      if (!this.hud || typeof this.hud.showCombatRadioToast !== 'function') return;
      const st = HB.Storage;
      if (!st) return;
      const pHull = this.world.player && this.world.player.shipDefId;
      if (
        pHull === 'frigate_mk1' &&
        st.once('bitter_orbit_hint_frigate_v2', () => {
          this.hud.showCombatRadioToast(
            {
              speaker: 'FRIGATE',
              role: 'HELM',
              color: '#fde047',
              text: 'PORT / STBD BROADSIDES ON LMB · [Q] SHIELDS ↔ ENGINES'
            },
            5.0
          );
        })
      ) {
        return;
      }
      if (
        pHull === 'corvette_mk1' &&
        st.once('bitter_orbit_hint_corvette_v2', () => {
          this.hud.showCombatRadioToast(
            {
              speaker: 'CORVETTE',
              role: 'HELM',
              color: '#38bdf8',
              text: 'PROW HEAVY ON LMB · [Q] SHIELDS ↔ ENGINES'
            },
            5.0
          );
        })
      ) {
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
      if (hasShieldedEnemy) {
        st.once('bitter_orbit_hint_enemy_shield_v2', () => {
          this.hud.showCombatRadioToast(
            {
              speaker: 'TACTICAL',
              role: 'SENSORS',
              color: '#38bdf8',
              text: 'CRACK ONE FACING — STAY ON IT TO BLOCK REBOOT'
            },
            5.0
          );
        });
      }
    },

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
      this.allyFleet = makeFleet();
      this.enemyFleet = makeFleet({ fighter_mk1: 1 });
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
    },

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
    },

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
    },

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
    },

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
            if (HB.Storage) {
              HB.Storage.setItem('hb_aptitude_rating', String(apt.ratedLevel));
            }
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
              if (HB.Storage) {
                HB.Storage.setItem('hb_aptitude_rating', '10');
              }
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
    },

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
    },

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
          engine: 'balanced',
          shield: 'standard',
          armor: 'standard'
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
    },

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
      if (HB.StationAI) this.world.ais.push(new HB.StationAI(station));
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
    },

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
    },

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
          a.body.y = (a.body.y >= 0 ? 1 : -1) * (310 + HB.RNG.sim() * 240);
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
              vx: HB.RNG.simRange(-8, 8),
              vy: HB.RNG.simRange(-8, 8)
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
        if (HB.StationAI) this.world.ais.push(new HB.StationAI(sat));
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
    },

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
            const fromTop = HB.RNG.sim() < 0.5;
            asts.push(
              new HB.Asteroid({
                x: HB.RNG.simRange(-520, 520),
                y: fromTop ? -580 : 580,
                radius: HB.RNG.simRange(26, 44),
                vx: HB.RNG.simRange(-20, 20),
                vy: fromTop ? HB.RNG.simRange(55, 95) : HB.RNG.simRange(-95, -55)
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
    },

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
    },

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
    },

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
    },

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
    },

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
    },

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
    },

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
    },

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
    },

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
    },

    /** Section 10: Initialize the 20-Event "Living Sector Deck" Mid-Fight Director */
    _initLivingSectorEvents(rolledEvents, mission) {
      const queue = (rolledEvents || []).map((ev, idx) => ({
        def: ev,
        triggerAt: idx === 0 ? 28 + HB.RNG.sim() * 10 : 54 + HB.RNG.sim() * 12,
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
    },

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
    },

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
    },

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

      const ang = HB.RNG.sim() * Math.PI * 2;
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
                  x: player.body.x + HB.RNG.simRange(-480, 480),
                  y: player.body.y - 520,
                  radius: HB.RNG.simRange(26, 42),
                  vx: HB.RNG.simRange(-25, 25),
                  vy: HB.RNG.simRange(65, 110)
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
    },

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
  };

  Object.assign(HB.Game.prototype, mixinMethods);

  HB.GameCampaignEvents = {
    methods: mixinMethods
  };
})(window);
