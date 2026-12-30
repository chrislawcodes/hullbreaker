(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  const STORAGE_KEY = 'hullbreaker_aravel_campaign_v2';

  /**
   * Persistent Campaign 2.0 ("Living Aravel") & Behind-the-Scenes 5-Resource Economy Controller.
   * - 3 Playable Factions (Bellar Treaty, Meridian Concord, Farline) with authentic Cloning Lore (Tour/Vessel/Print).
   * - Pick 1 of 3 Procedural Live Ops each turn (enforcing 3 unique Modes, >=2 Environments, 2-step Follow-Ups, Wreck Recovery).
   * - Visible 3-Act Story Clocks -> Pivot 1 (Belt Breakpoint) -> Pivot 2 (Union Snaps) -> Pivot 3 (Aravel Gate Race).
   * - Prestige (0..10) driving Low-Prestige Handler Wingman & High-Prestige Prototype Gear.
   * - 20-Event Living Sector Deck roller enforcing Compatibility Ban-List & Prestige biases.
   */
  class CampaignManager {
    constructor() {
      this.state = this._createFreshState('treaty');
      this.activeSortie = null;
      this.lastDebrief = null;
      this.hasSavedRun = false;
      this.load();
      if (!Array.isArray(this.state.turnOps) || this.state.turnOps.length === 0) {
        this.generateTurnOps(true);
      }
    }

    _createFreshState(factionId) {
      const cd = HB.CampaignData;
      const resolved = HB.Factions && HB.Factions.resolveLegacyFactionId ? HB.Factions.resolveLegacyFactionId(factionId) : factionId;
      const fid = resolved === 'concord' || resolved === 'farline' ? resolved : 'treaty';
      const prof = cd && cd.getFactionProfile ? cd.getFactionProfile(fid) : null;
      const sectorOwners = {};
      const revealedSectors = {};
      if (cd && cd.SECTORS) {
        cd.SECTORS.forEach((s) => {
          sectorOwners[s.id] = s.initialOwner;
          revealedSectors[s.id] = prof && Array.isArray(prof.startingRevealed)
            ? prof.startingRevealed.indexOf(s.id) !== -1
            : Boolean(s.initialRevealed);
        });
      }
      return {
        version: 2,
        act: 1,
        turn: 1,
        storyClock: 0, // 0..100 per Act -> triggers Act Pivot at 100%
        pivotOutcomes: { p1Clean: true, p2UnionSnapped: false },
        campaignCompleted: false,
        campaignEnding: null,
        playerFaction: fid,
        completedMissions: [],
        unlockedHulls: ['fighter_mk1'],
        sectorOwners,
        revealedSectors,
        unionTrust: 74, // 50-100 = Stage 1 Open Doors, 25-49 = Stage 2 Cracks & Paranoia, 0-24 = Stage 3 The Snap
        disruptions: {
          concord: {},
          farline: {},
          treaty: {}
        },
        lanternCutCollapsedTurns: 0,
        activeRaidLaneId: 'fuel_spine',
        act1Completed: false,

        // Section 10 & 11: Prestige, Cloning (Tour / Vessel / Print), Wreck Recovery, Drydock & Field Mods
        prestige: 3, // 0..10 (0-2 Low -> Handler Wingman, 3-6 Normal, 7-10 High -> Prototype Gear)
        cloneCount: 1,
        cloneDraft: 1, // legacy alias kept synced with cloneCount
        lastDeathSectorId: null,
        lastDeathSignalLag: false,
        droppedWreck: null, // { sectorId, modId, modName }
        pendingFollowUpId: null,
        turnOps: [],
        selectedOpId: null,
        lastSkippedSummary: '',
        drydockDiscountNext: false, // 40% off next upgrade (from Black-Box Beacon event)

        salvage: 35,
        drydockLevels: {
          hull_plating: 0,
          reactor_tuning: 0,
          weapon_calib: 0,
          escort_hangar: 0,
          mod_bay: 0,
          proto_warheads: 0,
          proto_shield_harmonics: 0
        },
        activeFieldMods: [],
        pendingModChoices: null, // { choices: [id, id, id], rerollsLeft: N }
        activeUnionFavor: null, // 'union_picket' | 'dusk_yard_armor'
        unionFavorCooldown: 0,
        lastRadio: null,

        stats: {
          sortiesFlown: 0,
          victories: 0,
          tier2Wins: 0,
          heroicRescues: 0,
          stationsCaptured: 0,
          convoysRaided: 0
        }
      };
    }

    getFactionProfile() {
      return HB.CampaignData && HB.CampaignData.getFactionProfile
        ? HB.CampaignData.getFactionProfile(this.state.playerFaction || 'treaty')
        : null;
    }

    getCloneLabel() {
      const prof = this.getFactionProfile();
      return (prof && prof.cloneLabel) || (prof && prof.cloneTerm) || 'DECANT · MESH SYNC';
    }

    getPrestigeBand() {
      const pr = this.state.prestige !== undefined ? this.state.prestige : 3;
      if (pr <= 2) return 'low';
      if (pr >= 7) return 'high';
      return 'normal';
    }

    getActDefinition() {
      const cd = HB.CampaignData;
      const actNum = this.state.act || 1;
      return (cd && cd.ACT_DEFINITIONS && cd.ACT_DEFINITIONS[actNum]) || {
        act: 1,
        title: 'ACT 1 · COLD PEACE',
        clockName: 'COLD PEACE TENSION',
        pivotTitle: 'PIVOT 1: THE BELT BREAKPOINT'
      };
    }

    /** Section 10: Low Prestige (0..2) assigns exactly 1 defensive Handler Wingman (strong shields, Flak, Repulsor) */
    getHandlerWingmanSpec() {
      if (this.getPrestigeBand() !== 'low') return null;
      const prof = this.getFactionProfile();
      return {
        name: (prof && prof.handlerName) || 'FLEET AUDITOR',
        role: (prof && prof.handlerRole) || 'DEFENSIVE HANDLER',
        factionId: this.state.playerFaction || 'treaty',
        shipDefId: 'corvette_mk1',
        mountConfigs: {
          bow_port: { weaponId: 'autocannon', group: 'primary' },
          bow_stbd: { weaponId: 'autocannon', group: 'primary' },
          pod_port: { weaponId: 'interceptor_missiles', group: 'secondary' },
          pod_stbd: { weaponId: 'interceptor_missiles', group: 'secondary' }
        },
        subsystems: {
          reactor: 'high_capacity',
          engine: 'agile',
          shield: 'wide_arc',
          armor: 'heavy'
        }
      };
    }

    getDay() {
      return 1 + Math.max(0, (this.state.turn || 1) - 1) * 5;
    }

    /** Slow Keplerian orbital angle for any sector at the current campaign turn */
    getSectorAngle(sectorId, turnOffset) {
      const s = HB.CampaignData && HB.CampaignData.getSector(sectorId);
      if (!s) return 0;
      const turnsElapsed = Math.max(0, (this.state.turn || 1) - 1 + (turnOffset || 0));
      const degPerTurn = s.orbitDegPerTurn !== undefined ? s.orbitDegPerTurn : 2.0;
      return s.a + turnsElapsed * degPerTurn * (Math.PI / 180);
    }

    /** Compute normalized unit-circle coordinates (x, y in [-1, 1]) for an orbiting sector */
    getSectorNormPos(sectorId, turnOffset) {
      const s = HB.CampaignData && HB.CampaignData.getSector(sectorId);
      if (!s) return { x: 0, y: 0 };
      const ang = this.getSectorAngle(sectorId, turnOffset);
      return {
        x: Math.cos(ang) * s.r,
        y: Math.sin(ang) * s.r
      };
    }

    /** Dynamically pick whichever open public crossing (Cinder Crossing vs Lantern Cut) is shortest right now */
    getBestPublicCrossing(fromId, toId) {
      const lanternOpen =
        (this.state.lanternCutCollapsedTurns || 0) <= 0 &&
        this.getUnionStage().duskYardOpen;
      if (!lanternOpen) return 'cinder_crossing';
      const pA = this.getSectorNormPos(fromId);
      const pB = this.getSectorNormPos(toId);
      const pC = this.getSectorNormPos('cinder_crossing');
      const pL = this.getSectorNormPos('lantern_cut');
      const distC = Math.hypot(pA.x - pC.x, pA.y - pC.y) + Math.hypot(pB.x - pC.x, pB.y - pC.y);
      const distL = Math.hypot(pA.x - pL.x, pA.y - pL.y) + Math.hypot(pB.x - pL.x, pB.y - pL.y);
      return distL < distC ? 'lantern_cut' : 'cinder_crossing';
    }

    /** Return ordered sector IDs for a trade lane, dynamically adapting to orbiting crossings */
    getLaneNodes(lane) {
      if (!lane) return [];
      if (lane.usesPublicCrossing && Array.isArray(lane.endpoints) && lane.endpoints.length === 2) {
        const crossId = this.getBestPublicCrossing(lane.endpoints[0], lane.endpoints[1]);
        if (lane.id === 'factory_loop') {
          return ['hearth', 'dusk_yard', crossId, 'sarn'];
        }
        return [lane.endpoints[0], crossId, lane.endpoints[1]];
      }
      return lane.nodes || [];
    }

    hasActiveSave() {
      return Boolean(this.hasSavedRun);
    }

    startNewRun(factionId) {
      const fid = factionId || this.state.playerFaction || 'treaty';
      this.state = this._createFreshState(fid);
      this.activeSortie = null;
      this.lastDebrief = null;
      this.hasSavedRun = true;
      this.generateTurnOps();
      this.save();
    }

    reset(factionId) {
      this.startNewRun(factionId || this.state.playerFaction || 'treaty');
    }

    save() {
      this.hasSavedRun = true;
      if (HB.Storage) {
        HB.Storage.setJSON(STORAGE_KEY, this.state);
      }
    }

    load() {
      const parsed = HB.Storage ? HB.Storage.getJSON(STORAGE_KEY, null) : null;
      if (!parsed) return;
      try {
        if (parsed && parsed.version >= 1 && parsed.sectorOwners) {
          const resolveFac = (id) =>
            HB.Factions && typeof HB.Factions.resolveLegacyFactionId === 'function'
              ? HB.Factions.resolveLegacyFactionId(id)
              : id;
          this.hasSavedRun = true;
          const playerFac = resolveFac(parsed.playerFaction || 'treaty');
          const fresh = this._createFreshState(playerFac);
          this.state = Object.assign(fresh, parsed);
          this.state.playerFaction = playerFac;
          this.state.version = 2;
          const migratedOwners = Object.assign({}, fresh.sectorOwners);
          const rawOwners = parsed.sectorOwners || {};
          Object.keys(rawOwners).forEach((sid) => {
            migratedOwners[sid] = resolveFac(rawOwners[sid]);
          });
          this.state.sectorOwners = migratedOwners;
          this.state.revealedSectors = Object.assign(fresh.revealedSectors, parsed.revealedSectors || {});
          const rawDis = parsed.disruptions || {};
          this.state.disruptions = Object.assign({}, fresh.disruptions, rawDis);
          if (rawDis.freehold) {
            this.state.disruptions.farline = Object.assign({}, this.state.disruptions.farline, rawDis.freehold);
            delete this.state.disruptions.freehold;
          }
          this.state.drydockLevels = Object.assign(fresh.drydockLevels, parsed.drydockLevels || {});
          this.state.stats = Object.assign(fresh.stats, parsed.stats || {});
          if (parsed.cloneCount === undefined && parsed.cloneDraft !== undefined) {
            this.state.cloneCount = parsed.cloneDraft;
          }
          this.state.cloneDraft = this.state.cloneCount || 1;
          if (!Array.isArray(this.state.unlockedHulls) || this.state.unlockedHulls.length === 0) {
            this.state.unlockedHulls = ['fighter_mk1'];
          }
          if (
            this.state.unlockedHulls.indexOf('bomber_mk1') === -1 &&
            ((this.state.turn || 1) >= 3 || (this.state.prestige || 0) >= 4 || (this.state.act || 1) >= 2)
          ) {
            this.state.unlockedHulls.push('bomber_mk1');
          }
          if (!Array.isArray(this.state.activeFieldMods)) {
            this.state.activeFieldMods = [];
          }
          if (!Array.isArray(this.state.turnOps)) {
            this.state.turnOps = [];
          } else {
            this.state.turnOps.forEach((op) => {
              if (op && op.enemyFaction) op.enemyFaction = resolveFac(op.enemyFaction);
            });
          }
        }
      } catch (_err) {
        // Fallback to fresh state
      }
    }

    /**
     * Section 10: Generate 3 Procedural Live Ops each turn (or the Act Pivot Set-Piece at 100% Story Clock).
     * Strictly enforces Guardrails: 3 different Modes, >= 2 different Environments, Optional Wreck Recovery,
     * 2-Step FOLLOW-UP Mini-Chains, and 1 high-risk Underdog (+1 PR) card.
     */
    generateTurnOps(skipSave) {
      const cd = HB.CampaignData;
      if (!cd || !cd.OP_TEMPLATES) return [];
      const st = this.state;
      const prof = this.getFactionProfile();
      const act = st.act || 1;

      // Story Clock >= 100%: Spawn the Act Pivot Set-Piece!
      if ((st.storyClock || 0) >= 100 && !st.campaignCompleted) {
        const pivot = cd.buildPivotOp(act, st.playerFaction, st.pivotOutcomes);
        st.turnOps = [pivot];
        st.selectedOpId = pivot.id;
        if (!skipSave) this.save();
        return st.turnOps;
      }

      const ops = [];
      const usedModes = new Set();
      const usedArenas = new Set();
      const rivals = (prof && prof.rivals) || ['concord', 'farline'];
      const turn = st.turn || 1;

      // Slot 0 override: Optional Wreck Recovery card if player lost a Field Mod last turn
      if (st.droppedWreck && cd.buildWreckRecoveryOp) {
        const wreckOp = cd.buildWreckRecoveryOp(st.droppedWreck, st.playerFaction);
        if (wreckOp) {
          ops.push(wreckOp);
          usedModes.add(wreckOp.mode);
          usedArenas.add(wreckOp.arena);
        }
      }

      // Slot 1 override: 2-Step Mini-Chain FOLLOW-UP card if unlocked last turn
      if (st.pendingFollowUpId && cd.FOLLOW_UP_TEMPLATES && cd.FOLLOW_UP_TEMPLATES[st.pendingFollowUpId]) {
        const fu = cd.FOLLOW_UP_TEMPLATES[st.pendingFollowUpId];
        if (!usedModes.has(fu.mode)) {
          const sec = cd.getSector(fu.sectorId);
          const enemyFac = rivals[turn % rivals.length];
          const res = cd.RESOURCES[fu.resourceImpact];
          const fuOp = this._materializeProceduralOp({
            id: `op_fu_${fu.id}_t${turn}`,
            code: 'FOLLOW-UP',
            isFollowUp: true,
            mode: fu.mode,
            gameMode: fu.gameMode,
            convoySide: fu.convoySide,
            modeLabel: fu.modeLabel,
            title: fu.title,
            sectorId: fu.sectorId,
            arena: fu.arena,
            enemyFaction: enemyFac,
            resourceImpact: fu.resourceImpact,
            clockDelta: fu.clockDelta,
            tier1Desc: fu.tier1Desc,
            tier2Desc: fu.tier2Desc,
            briefing: fu.briefing,
            tag1: `${fu.modeLabel} · ${(sec ? sec.name : fu.sectorId).toUpperCase()}`,
            tag2: `${res ? `CUT ${res.shortName}` : 'CLOCK'} · +${fu.clockDelta}%`,
            tag3: '2-STEP FOLLOW-UP · EXPIRES NEXT TURN',
            followUpId: null,
            isUnderdog: false
          });
          ops.push(fuOp);
          usedModes.add(fuOp.mode);
          usedArenas.add(fuOp.arena);
        }
      }

      // Fill remaining slots up to 3 from OP_TEMPLATES enforcing 3 unique Modes & >=2 unique Environments
      // On Turn 1, skip heavily fortified armed Station Capture so new players start with approachable missions
      const pool = cd.OP_TEMPLATES.filter((t) => !(turn <= 1 && t.mode === 'station_capture'));
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(HB.RNG.sim() * (i + 1));
        const tmp = pool[i];
        pool[i] = pool[j];
        pool[j] = tmp;
      }

      for (let i = 0; i < pool.length && ops.length < 3; i++) {
        const tpl = pool[i];
        if (usedModes.has(tpl.mode)) continue;

        let arena = tpl.arenas[Math.floor(HB.RNG.sim() * tpl.arenas.length)];
        if (ops.length === 2 && usedArenas.size < 2) {
          const alt = tpl.arenas.find((a) => !usedArenas.has(a));
          if (alt) {
            arena = alt;
          } else {
            const altTpl = pool.find(
              (other) => !usedModes.has(other.mode) && other.arenas.some((a) => !usedArenas.has(a))
            );
            if (altTpl) {
              const chosenArena = altTpl.arenas.find((a) => !usedArenas.has(a));
              const built = this._buildOpFromTemplate(altTpl, chosenArena, rivals, ops.length, turn);
              ops.push(built);
              usedModes.add(built.mode);
              usedArenas.add(built.arena);
              continue;
            }
          }
        }

        const built = this._buildOpFromTemplate(tpl, arena, rivals, ops.length, turn);
        ops.push(built);
        usedModes.add(built.mode);
        usedArenas.add(built.arena);
      }

      // Ensure at least 1 card is flagged as the optional Hard (+1 Prestige) card without overloading Turn 1
      if (ops.length >= 2 && !ops.some((o) => o.isUnderdog)) {
        const candidate = ops[ops.length - 1];
        candidate.isUnderdog = true;
        if (act === 1 && turn <= 1) {
          candidate.enemySkill = 'rookie';
          candidate.enemyLevelRange = [2, 3];
          candidate.enemyFleet.fighter_mk1 = Math.max(2, candidate.enemyFleet.fighter_mk1 || 2);
        } else if (act === 1 && turn <= 3) {
          candidate.enemySkill = 'veteran';
          candidate.enemyLevelRange = [4, 5];
          candidate.act1LightCorvette = true;
          candidate.enemyFleet.fighter_mk1 = 1;
          candidate.enemyFleet.corvette_mk1 = 1;
        } else if (act === 1) {
          candidate.enemySkill = 'veteran';
          candidate.enemyLevelRange = [6, 7];
          candidate.act1LightCorvette = true;
          candidate.enemyFleet.fighter_mk1 = 1;
          candidate.enemyFleet.corvette_mk1 = 1;
        } else {
          candidate.enemySkill = act >= 2 ? 'ace' : 'veteran';
          candidate.enemyFleet.corvette_mk1 = (candidate.enemyFleet.corvette_mk1 || 0) + 1;
        }
        candidate.tag3 = 'HARD MISSION (+1 PRESTIGE)';
      }

      st.turnOps = ops;
      st.selectedOpId = ops[0] ? ops[0].id : null;
      if (!skipSave) this.save();
      return ops;
    }

    _buildOpFromTemplate(tpl, arena, rivals, slotIdx, turn) {
      const cd = HB.CampaignData;
      const secId = tpl.sectors[(turn + slotIdx) % tpl.sectors.length] || 'cinder_crossing';
      const sec = cd.getSector(secId);
      const enemyFac = rivals[(turn + slotIdx) % rivals.length] || 'concord';
      const title = tpl.titles[(turn + slotIdx) % tpl.titles.length];
      const isUnderdog = slotIdx === 2;

      return this._materializeProceduralOp({
        id: `op_${tpl.templateId}_t${turn}_${slotIdx}`,
        code: `OP-${turn}${String.fromCharCode(65 + slotIdx)}`,
        isFollowUp: false,
        mode: tpl.mode,
        gameMode: tpl.gameMode,
        convoySide: tpl.convoySide,
        modeLabel: tpl.modeLabel,
        title,
        sectorId: secId,
        arena,
        enemyFaction: enemyFac,
        resourceImpact: tpl.resourceImpact,
        clockDelta: tpl.clockDelta,
        tier1Desc: tpl.tier1Desc,
        tier2Desc: tpl.tier2Desc,
        briefing: `${tpl.tier1Desc}. Bonus: ${tpl.tier2Desc}.`,
        tag1: `${tpl.modeLabel} · ${(sec ? sec.name : secId).toUpperCase()}`,
        tag2: '',
        tag3: isUnderdog ? 'HARD MISSION (+1 PRESTIGE)' : '',
        followUpId: tpl.followUpId || null,
        isUnderdog
      });
    }

    _materializeProceduralOp(spec) {
      const act = this.state.act || 1;
      const turn = this.state.turn || 1;
      const uStage = this.getUnionStage().stage;
      const isStructureOp = spec.mode === 'station_capture' || spec.gameMode === 'convoy';
      const isHard = Boolean(spec.isUnderdog);

      // Generous allied flight wing so players start with a tactical edge
      const baseAlly =
        act === 1
          ? { fighter_mk1: 2, corvette_mk1: 0, frigate_mk1: 0 }
          : act === 2
            ? { fighter_mk1: 2, corvette_mk1: 1, frigate_mk1: 0 }
            : { fighter_mk1: 2, corvette_mk1: 1, frigate_mk1: 0 };
      const hasWingmen =
        baseAlly.fighter_mk1 + baseAlly.corvette_mk1 + baseAlly.frigate_mk1 > 0;

      // Simulator-balanced Act 1 curve:
      // - Turn 1: L1-2 (Normal), L2-3 (Hard)
      // - Turns 2-3: L2-4 (Normal), L4-5 (Hard + weakened Patrol Corvette if player has wingmen)
      // - Turn 4+: L4-6 (Normal + weakened Patrol Corvette if wingmen), L6-7 (Hard push-your-luck)
      let baseEnemy;
      let enemySkill = 'veteran';
      let enemyLevelRange = null;
      let act1LightCorvette = false;
      let act1LightStructure = false;

      if (act === 1) {
        act1LightStructure = spec.mode === 'station_capture';
        if (turn <= 1) {
          enemySkill = 'rookie';
          enemyLevelRange = isHard ? [2, 3] : [1, 1];
          baseEnemy = isStructureOp
            ? { fighter_mk1: isHard ? 2 : 1, corvette_mk1: 0, frigate_mk1: 0 }
            : { fighter_mk1: isHard ? 2 : 2, corvette_mk1: 0, frigate_mk1: 0 };
        } else if (turn <= 3) {
          enemySkill = isHard ? 'veteran' : 'rookie';
          enemyLevelRange = isHard ? [4, 5] : [2, 4];
          if (isStructureOp) {
            baseEnemy = { fighter_mk1: isHard ? 2 : 1, corvette_mk1: 0, frigate_mk1: 0 };
          } else if (isHard && hasWingmen) {
            act1LightCorvette = true;
            baseEnemy = { fighter_mk1: 1, corvette_mk1: 1, frigate_mk1: 0 };
          } else {
            baseEnemy = { fighter_mk1: 2, corvette_mk1: 0, frigate_mk1: 0 };
          }
        } else {
          enemySkill = 'veteran';
          enemyLevelRange = isHard ? [5, 7] : [4, 6];
          if (isStructureOp) {
            baseEnemy = { fighter_mk1: isHard ? 2 : 2, corvette_mk1: 0, frigate_mk1: 0 };
          } else if (hasWingmen) {
            act1LightCorvette = true;
            baseEnemy = isHard
              ? { fighter_mk1: 2, corvette_mk1: 1, frigate_mk1: 0 }
              : { fighter_mk1: 1, corvette_mk1: 1, frigate_mk1: 0 };
          } else {
            baseEnemy = { fighter_mk1: isHard ? 3 : 2, corvette_mk1: 0, frigate_mk1: 0 };
          }
        }
      } else if (act === 2) {
        // Act 2: Player commands a Corvette (3pt) + 1 Corvette + 2 Fighters allies (8 pts total)
        enemySkill = isHard && turn >= 8 ? 'ace' : 'veteran';
        enemyLevelRange =
          turn <= 7
            ? isHard
              ? [6, 7]
              : [4, 6]
            : isHard
              ? [7, 8]
              : [5, 7];
        if (isStructureOp) {
          baseEnemy = isHard
            ? { fighter_mk1: 2, corvette_mk1: 1, frigate_mk1: 0 }
            : { fighter_mk1: 2, corvette_mk1: 1, frigate_mk1: 0 };
        } else {
          baseEnemy = isHard
            ? { fighter_mk1: 1, corvette_mk1: 2, frigate_mk1: 0 }
            : { fighter_mk1: 2, corvette_mk1: 1, frigate_mk1: 0 };
        }
      } else {
        // Act 3: Player commands a Frigate (9pt) + 1 Corvette + 2 Fighters allies (14 pts total)
        enemySkill = isHard ? 'ace' : 'veteran';
        enemyLevelRange = isHard ? [8, 10] : [6, 8];
        if (isStructureOp) {
          baseEnemy = isHard
            ? { fighter_mk1: 2, corvette_mk1: 2, frigate_mk1: 0 }
            : { fighter_mk1: 1, corvette_mk1: 2, frigate_mk1: 0 };
        } else {
          baseEnemy = isHard
            ? { fighter_mk1: 2, corvette_mk1: 2, frigate_mk1: 1 }
            : { fighter_mk1: 1, corvette_mk1: 1, frigate_mk1: 1 };
        }
      }

      const op = {
        id: spec.id,
        code: spec.code,
        isProcedural: true,
        isFollowUp: Boolean(spec.isFollowUp),
        isUnderdog: Boolean(spec.isUnderdog),
        mode: spec.mode,
        gameMode: spec.gameMode || 'skirmish',
        convoySide: spec.convoySide || 'raid',
        modeLabel: spec.modeLabel,
        title: spec.title,
        sectorId: spec.sectorId,
        arena: spec.arena || 'asteroids',
        enemyFaction: spec.enemyFaction || 'concord',
        unionPresence:
          spec.sectorId === 'lantern_cut' || spec.sectorId === 'dusk_yard' || spec.sectorId === 'hearth'
            ? uStage >= 3 || act >= 3
              ? 'hostile'
              : 'neutral'
            : 'none',
        beltCrossing:
          spec.sectorId === 'lantern_cut'
            ? 'lantern_cut'
            : spec.sectorId === 'quiet'
              ? 'quiet_repulsor'
              : null,
        allyFleet: baseAlly,
        enemyFleet: baseEnemy,
        enemySkill,
        enemyLevelRange,
        act1LightCorvette,
        act1LightStructure,
        allySkill: 'veteran',
        clockDelta: spec.clockDelta || 26,
        resourceImpact: spec.resourceImpact || null,
        followUpId: spec.followUpId || null,
        tag1: spec.tag1,
        tag2: spec.tag2,
        tag3: spec.tag3,
        tier1Desc: spec.tier1Desc,
        tier2Desc: spec.tier2Desc,
        briefing: spec.briefing
      };

      if (spec.mode === 'station_capture') {
        const sec = HB.CampaignData && HB.CampaignData.getSector(spec.sectorId);
        op.captureTarget = {
          defId: 'orbital_outpost_mk1',
          name: `${(sec ? sec.name : 'ORBITAL').toUpperCase()} GANTRY`,
          suppressRatio: 0.35,
          captureRadius: 270,
          captureDuration: 6.0
        };
      }
      return op;
    }

    getTurnOps() {
      if (!Array.isArray(this.state.turnOps) || this.state.turnOps.length === 0) {
        this.generateTurnOps();
      }
      return this.state.turnOps;
    }

    selectOp(opId) {
      const ops = this.getTurnOps();
      const found = ops.find((o) => o.id === opId);
      if (!found) return null;
      this.state.selectedOpId = found.id;
      this.save();
      return found;
    }

    getSelectedOp() {
      const ops = this.getTurnOps();
      return ops.find((o) => o.id === this.state.selectedOpId) || ops[0] || null;
    }

    /**
     * Section 10: Resolve the 2 ops the player skipped in the background!
     * Updates rival supply state, expires unflown Wreck/Follow-Up windows, and builds a 1-line summary.
     */
    resolveSkippedOps(chosenOpId) {
      const ops = this.state.turnOps || [];
      const skipped = ops.filter((o) => o && o.id !== chosenOpId);
      const parts = [];
      let skippedEvent = null;
      for (let i = 0; i < skipped.length; i++) {
        const sk = skipped[i];
        if (sk.isWreckRecovery) {
          this.state.droppedWreck = null;
          parts.push('scavengers stripped your unrecovered wreck');
          skippedEvent = { lostWreck: true };
          continue;
        }
        if (sk.isFollowUp) {
          parts.push(`follow-up on ${sk.title.replace('FOLLOW-UP: ', '')} expired`);
          continue;
        }
        if (sk.resourceImpact && sk.enemyFaction && this.state.disruptions[sk.enemyFaction]) {
          const cur = this.state.disruptions[sk.enemyFaction][sk.resourceImpact] || 0;
          if (cur > 0) {
            this.state.disruptions[sk.enemyFaction][sk.resourceImpact] = Math.max(0, cur - 1);
            if (this.state.disruptions[sk.enemyFaction][sk.resourceImpact] <= 0) {
              delete this.state.disruptions[sk.enemyFaction][sk.resourceImpact];
            }
          }
          const res = HB.CampaignData && HB.CampaignData.RESOURCES[sk.resourceImpact];
          const resShort = res ? res.shortName : sk.resourceImpact;
          const facShort = (HB.Factions && HB.Factions.getFaction && HB.Factions.getFaction(sk.enemyFaction)?.shortName) || sk.enemyFaction.toUpperCase();
          parts.push(`${facShort} moved ${resShort} safely`);
          if (!skippedEvent) {
            skippedEvent = { enemyFaction: sk.enemyFaction, resourceShort: resShort };
          }
        }
      }
      this.state.lastSkippedSummary = parts.slice(0, 2).join('; ');
      this.state.lastSkippedEvent = skippedEvent;
      return skippedEvent;
    }

    /**
     * Section 10: Roll 1 (~65%) or 2 (~15%) Living Sector Deck mid-fight events strictly obeying the Compatibility Ban-List!
     */
    rollLivingSectorEvents(mission, forceCount) {
      const cd = HB.CampaignData;
      if (!cd || !Array.isArray(cd.LIVING_SECTOR_EVENTS) || !mission) return [];

      let targetCount = 0;
      const curTurn = (this.state && this.state.turn) || 1;
      if (typeof forceCount === 'number') {
        targetCount = forceCount;
      } else if (curTurn <= 1) {
        // Turn 1: Keep the opening mission clean with zero surprise mid-fight ambushes or flares
        targetCount = 0;
      } else if (curTurn === 2) {
        targetCount = HB.RNG.sim() < 0.45 ? 1 : 0;
      } else {
        const r = HB.RNG.sim();
        if (r < 0.15) targetCount = 2;
        else if (r < 0.65) targetCount = 1;
        else targetCount = 0;
      }
      if (targetCount <= 0) return [];

      const prBand = this.getPrestigeBand();
      const act = this.state.act || 1;
      const uStage = this.getUnionStage().stage;
      const arena = mission.arena || 'asteroids';
      const mode = mission.mode || 'denial_skirmish';

      const pivotBannedEvents = mission.isPivot
        ? { transponder_leak: true, bounty_hunter: true, third_party_ambush: true }
        : null;
      const eligible = cd.LIVING_SECTOR_EVENTS.filter((ev) => {
        if (pivotBannedEvents && pivotBannedEvents[ev.id]) return false;
        if (ev.bannedModes && ev.bannedModes.indexOf(mode) !== -1) return false;
        if (ev.bannedPrestige && ev.bannedPrestige === prBand) return false;
        if (ev.allowedArenas && ev.allowedArenas.indexOf(arena) === -1) return false;
        if (ev.allowedActs && ev.allowedActs.indexOf(act) === -1) return false;
        if (ev.requiresUnionStage1 && uStage !== 1) return false;
        return true;
      });
      if (eligible.length === 0) return [];

      const picked = [];
      const pool = eligible.slice();
      while (picked.length < targetCount && pool.length > 0) {
        let totalW = 0;
        for (let i = 0; i < pool.length; i++) {
          totalW += pool[i].prestigeBias === prBand ? 2.5 : 1.0;
        }
        let roll = HB.RNG.sim() * totalW;
        let idx = 0;
        for (let i = 0; i < pool.length; i++) {
          roll -= pool[i].prestigeBias === prBand ? 2.5 : 1.0;
          if (roll <= 0) {
            idx = i;
            break;
          }
        }
        picked.push(pool[idx]);
        pool.splice(idx, 1);
      }
      return picked;
    }

    getUnionStage() {
      const t = HB.Math ? HB.Math.clamp(this.state.unionTrust, 0, 100) : Math.max(0, Math.min(100, this.state.unionTrust));
      if (t >= 50) {
        return {
          stage: 1,
          code: 'STAGE 1',
          label: 'OPEN DOORS',
          desc: 'Friendly trade · Dusk Yard passage open · Union stays neutral unless provoked',
          color: '#34d399',
          duskYardOpen: true
        };
      }
      if (t >= 25) {
        return {
          stage: 2,
          code: 'STAGE 2',
          label: 'CRACKS & PARANOIA',
          desc: 'High alert · Dusk Yard docking restricted · Union batteries twitchy near borders',
          color: '#f59e0b',
          duskYardOpen: false
        };
      }
      return {
        stage: 3,
        code: 'STAGE 3',
        label: 'THE SNAP',
        desc: 'Hostile to outsiders · Union platforms lock collars and engage on sight!',
        color: '#ef4444',
        duskYardOpen: false
      };
    }

    getNextMission() {
      const cd = HB.CampaignData;
      if (!cd || !cd.ACT1_MISSIONS) return null;
      const done = this.state.completedMissions || [];
      for (let i = 0; i < cd.ACT1_MISSIONS.length; i++) {
        if (done.indexOf(cd.ACT1_MISSIONS[i].id) === -1) {
          return cd.ACT1_MISSIONS[i];
        }
      }
      return null;
    }

    isMissionCompleted(missionId) {
      return (this.state.completedMissions || []).indexOf(missionId) !== -1;
    }

    isMissionAvailable(mission) {
      if (!mission) return false;
      const next = this.getNextMission();
      if (next && next.id === mission.id) return true;
      return this.isMissionCompleted(mission.id);
    }

    getMissionForSector(sectorId) {
      const cd = HB.CampaignData;
      if (!cd || !cd.ACT1_MISSIONS) return null;
      const next = this.getNextMission();
      if (next && next.sectorId === sectorId) return next;
      // Otherwise return most recent mission located at this sector
      for (let i = cd.ACT1_MISSIONS.length - 1; i >= 0; i--) {
        if (cd.ACT1_MISSIONS[i].sectorId === sectorId) {
          return cd.ACT1_MISSIONS[i];
        }
      }
      return null;
    }

    getActiveRaidLane() {
      const cd = HB.CampaignData;
      if (!cd || !cd.TRADE_LANES) return null;
      return cd.getTradeLane(this.state.activeRaidLaneId) || cd.TRADE_LANES[0];
    }

    isHullUnlocked(hullId) {
      return (this.state.unlockedHulls || ['fighter_mk1']).indexOf(hullId) !== -1;
    }

    /**
     * Phase 3: Compute behind-the-scenes 5-resource health for a faction ('concord' | 'farline' | 'treaty').
     * Combines controlled hubs + active convoy/raid disruptions -> clean combat modifiers.
     */
    getFactionSupplyState(factionId) {
      const cd = HB.CampaignData;
      const out = {};
      if (!cd) return out;
      const dis = (this.state.disruptions && this.state.disruptions[factionId]) || {};
      const owners = this.state.sectorOwners || {};

      cd.RESOURCE_IDS.forEach((resId) => {
        const res = cd.RESOURCES[resId];
        let baseTotal = 0;
        let heldTotal = 0;
        Object.keys(res.producers || {}).forEach((secId) => {
          const prod = res.producers[secId];
          if (prod.owner === factionId) {
            baseTotal += prod.weight;
          }
          const curOwner = owners[secId];
          if (curOwner === factionId) {
            heldTotal += prod.weight;
          } else if (curOwner === 'union' && factionId === 'treaty' && this.state.unionTrust >= 50) {
            heldTotal += prod.weight * 0.35;
          }
        });
        const disruptedTurns = dis[resId] || 0;
        let ratio = baseTotal > 0 ? Math.min(1, heldTotal / baseTotal) : 0.75;
        if (disruptedTurns > 0) {
          ratio = Math.min(ratio, 0.32);
        }
        const shortage = disruptedTurns > 0 || ratio < 0.5;
        out[resId] = {
          id: resId,
          name: res.name,
          shortName: res.shortName,
          color: res.color,
          ratio,
          disruptedTurns,
          shortage,
          shortageLabel: res.shortageLabel,
          combatEffectDesc: res.combatEffectDesc
        };
      });
      return out;
    }

    /**
     * Light Mechanical Combat Links applied automatically to enemy fleets in Campaign sorties.
     */
    getEnemyCombatModifiers(enemyFactionId) {
      const supply = this.getFactionSupplyState(enemyFactionId || 'concord');
      const mods = {
        hullMult: 1.0,
        boostSpeedMult: 1.0,
        fireRateMult: 1.0,
        shieldDrainMult: 1.0,
        regenMult: 1.0,
        moralePenalty: false,
        activeTags: []
      };

      if (supply.metals && supply.metals.shortage) {
        mods.hullMult *= 0.86;
        mods.activeTags.push({ res: 'metals', label: 'PATCHED HULLS (-14% ENEMY HULL)', color: '#f97316' });
      }
      if (supply.fuel && supply.fuel.shortage) {
        mods.boostSpeedMult *= 0.88;
        mods.activeTags.push({ res: 'fuel', label: 'FUEL SHORTAGE (-12% ENEMY BOOST)', color: '#38bdf8' });
      }
      if (supply.parts && supply.parts.shortage) {
        mods.fireRateMult *= 0.86;
        mods.activeTags.push({ res: 'parts', label: 'RATIONED AMMO (-14% ENEMY ROF)', color: '#facc15' });
      }
      if (supply.cores && supply.cores.shortage) {
        mods.shieldDrainMult *= 1.18;
        mods.regenMult *= 0.88;
        mods.activeTags.push({ res: 'cores', label: 'WORN CAPACITORS (+18% SHD DRAIN)', color: '#c084fc' });
      }
      if (supply.food && supply.food.shortage) {
        mods.moralePenalty = true;
        mods.activeTags.push({ res: 'food', label: 'LOW MORALE (GARRISON FATIGUED)', color: '#4ade80' });
      }
      return mods;
    }

    /**
     * Build a live Raid Sortie descriptor for an active trade lane convoy interception.
     */
    buildConvoyRaidMission(laneId) {
      const cd = HB.CampaignData;
      const lane = cd ? cd.getTradeLane(laneId) : null;
      if (!lane) return null;
      const unlockedCorvette = this.isHullUnlocked('corvette_mk1');
      const enemyFac = lane.ownerFaction === 'farline' ? 'farline' : 'concord';
      const sectorId = lane.nodes[Math.min(1, lane.nodes.length - 1)] || 'cinder_crossing';
      return {
        id: `raid_${lane.id}_t${this.state.turn}`,
        isConvoyRaid: true,
        laneId: lane.id,
        order: 0,
        code: 'RAID',
        title: lane.raidTitle,
        sectorId,
        mode: 'convoy',
        convoySide: 'raid',
        arena: lane.id === 'shadow_lane' || lane.id === 'fuel_spine' ? 'asteroids' : 'open',
        enemyFaction: enemyFac,
        unionPresence: 'none',
        recommendedHull: unlockedCorvette ? 'corvette_mk1' : 'fighter_mk1',
        forcePlayerHull: null,
        allyFleet: unlockedCorvette
          ? { fighter_mk1: 1, corvette_mk1: 0, frigate_mk1: 0 }
          : { fighter_mk1: 1, corvette_mk1: 0, frigate_mk1: 0 },
        enemyFleet: unlockedCorvette
          ? { fighter_mk1: 2, corvette_mk1: 1, frigate_mk1: 0 }
          : { fighter_mk1: 2, corvette_mk1: 0, frigate_mk1: 0 },
        enemySkill: 'veteran',
        allySkill: 'veteran',
        teachingTag: `SUPPLY INTERDICTION · ${cd.RESOURCES[lane.resource].shortName}`,
        briefing: `${lane.raidDesc} Sinking the convoy disrupts ${(HB.Factions && HB.Factions.getFaction && HB.Factions.getFaction(enemyFac)?.shortName) || enemyFac.toUpperCase()} ${cd.RESOURCES[lane.resource].name} for 3 turns (${cd.RESOURCES[lane.resource].combatEffectDesc}).`,
        commsQuote: `"Treaty Recon: Live freighter transponder spotted on ${lane.name}. Strike fast and cut their supply line."`,
        rewards: {
          unionTrustDelta: -3,
          unlockHull: null,
          flipSector: null,
          disruptResource: { resource: lane.resource, faction: enemyFac, turns: 3 },
          revealSectors: []
        }
      };
    }

    startSortie(mission) {
      const rolledEvents = this.rollLivingSectorEvents(mission);
      this.activeSortie = {
        kind: mission.isConvoyRaid ? 'convoy_raid' : 'mission',
        mission,
        sectorId: mission.sectorId,
        enemyMods: this.getEnemyCombatModifiers(mission.enemyFaction),
        livingEvents: rolledEvents
      };
      this.state.stats.sortiesFlown = (this.state.stats.sortiesFlown || 0) + 1;
      this.save();
      return this.activeSortie;
    }

    /**
     * Campaign 2.0 (Sections 10 & 11): Resolve a finished sortie (Tier 1 Safe Win, Tier 2 Greedy Bonus,
     * Fail-Forward Loss with Wreck Drop & Clone Increment, Living Sector Event bonuses, Background Skipped Ops,
     * Story Clock -> Act Pivots -> Act 3 Gate Race Epilogue).
     */
    completeSortie(outcome) {
      const sortie = this.activeSortie;
      if (!sortie || !sortie.mission) return null;
      const m = sortie.mission;
      const cd = HB.CampaignData;
      const prof = this.getFactionProfile();

      const victory = Boolean(outcome && outcome.victory);
      const disengaged = Boolean(outcome && outcome.disengaged);
      const tier = victory ? (outcome && outcome.tier === 2 ? 2 : 1) : 0;
      const provokedUnion = Boolean(outcome && outcome.provokedUnion);
      const collateralUnion = Boolean(outcome && outcome.collateralUnion) || provokedUnion;
      const capturedIntact = Boolean(outcome && outcome.capturedIntact);
      const cutCollapsed = Boolean(outcome && outcome.cutCollapsed);
      const playerKilled = Boolean(outcome && outcome.playerKilled);
      const wreckRecovered = Boolean(outcome && outcome.wreckRecovered);
      const solarFlareActive = Boolean(outcome && outcome.solarFlareActive);
      const combatSalvage = Math.max(0, Math.round((outcome && outcome.combatSalvage) || 0));
      const eventResults = (outcome && outcome.eventResults) || {};

      const notes = [];
      let trustDelta = 0;
      let prestigeDelta = 0;
      const prevPrestige = this.state.prestige !== undefined ? this.state.prestige : 4;

      // Advance turn & decay disruptions / cooldowns
      this.state.turn = (this.state.turn || 1) + 1;
      if ((this.state.lanternCutCollapsedTurns || 0) > 0) {
        this.state.lanternCutCollapsedTurns = Math.max(0, this.state.lanternCutCollapsedTurns - 1);
      }
      if ((this.state.unionFavorCooldown || 0) > 0) {
        this.state.unionFavorCooldown = Math.max(0, this.state.unionFavorCooldown - 1);
      }
      if (this.state.activeUnionFavor) {
        this.state.activeUnionFavor = null;
      }

      const skippedRes = this._resolveSkippedOps(m, cutCollapsed, provokedUnion, notes);
      trustDelta += skippedRes.trustDelta;

      const lossRes = this._resolveSortieSalvageAndLoss(m, cd, {
        victory,
        disengaged,
        tier,
        capturedIntact,
        playerKilled,
        wreckRecovered,
        solarFlareActive,
        combatSalvage,
        eventResults,
        notes
      });
      prestigeDelta += lossRes.prestigeDelta;

      const evRes = this._applyLivingEventRewards(eventResults, cd, notes);
      prestigeDelta += evRes.prestigeDelta;
      trustDelta += evRes.trustDelta;

      const clockRes = this._advanceStoryClockAndSector(m, prof, {
        victory,
        disengaged,
        tier,
        collateralUnion,
        capturedIntact,
        playerKilled,
        eventResults,
        notes
      });
      prestigeDelta += clockRes.prestigeDelta;
      trustDelta += clockRes.trustDelta;

      return this._finalizeSortieTurnAndComms(m, cd, {
        victory,
        tier,
        disengaged,
        capturedIntact,
        cutCollapsed,
        wreckRecovered,
        eventResults,
        prevPrestige,
        prestigeDelta,
        trustDelta,
        salvageEarned: lossRes.salvageEarned,
        justDied: lossRes.justDied,
        signalLag: lossRes.signalLag,
        skippedEvent: skippedRes.skippedEvent,
        notes
      });
    }

    _resolveSkippedOps(m, cutCollapsed, provokedUnion, notes) {
      let trustDelta = 0;
      // Resolve the 2 skipped ops silently in the background and feed natural lore snippet to commander comms
      let skippedEvent = null;
      if (m.isProcedural && !m.isPivot) {
        skippedEvent = this.resolveSkippedOps(m.id);
      }

      if (cutCollapsed) {
        this.state.lanternCutCollapsedTurns = 2;
        notes.push({
          type: 'warn',
          text: 'LANTERN CUT COLLAPSED — Drifting rocks sealed the channel for 2 turns.'
        });
      }
      ['concord', 'farline', 'treaty'].forEach((fac) => {
        const map = this.state.disruptions[fac];
        if (!map) return;
        Object.keys(map).forEach((r) => {
          map[r] = Math.max(0, (map[r] || 0) - 1);
          if (map[r] <= 0) delete map[r];
        });
      });

      if (provokedUnion) {
        trustDelta -= 20;
        notes.push({
          type: 'warn',
          text: 'MINERS PROVOKED (-20 Trust — neutral belt crews were hit in the crossfire).'
        });
      }
      return { skippedEvent, trustDelta };
    }

    _resolveSortieSalvageAndLoss(m, cd, ctx) {
      const {
        victory,
        disengaged,
        tier,
        capturedIntact,
        playerKilled,
        wreckRecovered,
        solarFlareActive,
        combatSalvage,
        eventResults,
        notes
      } = ctx;
      let prestigeDelta = 0;

      // Section 11: Salvage — NO free death handout! Keep basic combat salvage on loss; earn full payout on victory.
      let salvageEarned = combatSalvage;
      if (victory) {
        salvageEarned +=
          (tier === 2 ? 65 : 45) +
          (this.state.act || 1) * 10 +
          (capturedIntact ? 25 : 0) +
          (eventResults.bonusSalvage || 0);
      } else if (disengaged) {
        salvageEarned += 15 + (eventResults.bonusSalvage || 0);
      } else {
        salvageEarned += eventResults.bonusSalvage || 0;
      }
      this.state.salvage = (this.state.salvage || 0) + salvageEarned;

      // Section 11: Ship Destruction -> Increment Tour/Vessel/Print, -1 Prestige, drop best Field Mod into Optional Wreck Recovery!
      let justDied = false;
      let signalLag = false;
      let droppedModName = null;
      if (playerKilled && !disengaged) {
        justDied = true;
        this.state.cloneCount = (this.state.cloneCount || 1) + 1;
        this.state.cloneDraft = this.state.cloneCount;
        this.state.lastDeathSectorId = m.sectorId || 'rost';
        signalLag = m.sectorId === 'quiet' || solarFlareActive;
        this.state.lastDeathSignalLag = signalLag;
        prestigeDelta -= 1;

        // Drop best equipped Field Mod into drifting wreck (preferring Prototype mod if owned)
        const activeMods = this.state.activeFieldMods || [];
        if (activeMods.length > 0) {
          let dropIdx = activeMods.length - 1;
          for (let i = activeMods.length - 1; i >= 0; i--) {
            const md = cd && cd.getFieldMod(activeMods[i]);
            if (md && md.prototype) {
              dropIdx = i;
              break;
            }
          }
          const droppedId = activeMods.splice(dropIdx, 1)[0];
          const dMod = cd && cd.getFieldMod(droppedId);
          droppedModName = dMod ? dMod.name : droppedId;
          this.state.droppedWreck = {
            sectorId: m.sectorId || 'rost',
            modId: droppedId,
            modName: droppedModName
          };
        }

        if (droppedModName) {
          notes.push({
            type: 'info',
            text: `WRECK RECOVERY AVAILABLE NEXT TURN: Recover dropped ${droppedModName} or skip it.`
          });
        }
      }

      // Wreck Recovery Mod Restoration
      if (wreckRecovered && m.wreckModId) {
        this.state.activeFieldMods = this.state.activeFieldMods || [];
        if (this.state.activeFieldMods.indexOf(m.wreckModId) === -1) {
          if (this.state.activeFieldMods.length >= this.getMaxFieldModSlots()) {
            this.state.activeFieldMods.shift();
          }
          this.state.activeFieldMods.push(m.wreckModId);
        }
        this.state.droppedWreck = null;
        notes.push({
          type: 'unlock',
          text: `WRECK RECOVERED: ${m.wreckModName || m.wreckModId} bolted back onto your hull!`
        });
      } else if (m.isWreckRecovery && !wreckRecovered) {
        this.state.droppedWreck = null;
      }

      return { salvageEarned, justDied, signalLag, prestigeDelta };
    }

    _applyLivingEventRewards(eventResults, cd, notes) {
      let prestigeDelta = 0;
      let trustDelta = 0;

      // Apply Living Sector Event rewards (can trigger even on safe extract!)
      if (eventResults.heroicRescue) {
        prestigeDelta += 1;
        this.state.stats.heroicRescues = (this.state.stats.heroicRescues || 0) + 1;
        notes.push({ type: 'good', text: 'HEROIC RESCUE (+1 Prestige · Stranded crew recovered!)' });
      }
      if (eventResults.bonusPrestige) {
        prestigeDelta += eventResults.bonusPrestige;
        notes.push({
          type: 'good',
          text: `SECTOR EVENT BONUS (+${eventResults.bonusPrestige} Prestige · ${eventResults.bonusPrestigeReason || 'Tactical feat'})`
        });
      }
      if (eventResults.fuelStarvedFaction) {
        const tf = eventResults.fuelStarvedFaction;
        this.state.disruptions[tf] = this.state.disruptions[tf] || {};
        this.state.disruptions[tf].fuel = Math.max(this.state.disruptions[tf].fuel || 0, 3);
        notes.push({ type: 'good', text: `STRAY TANKER SUNK: ${tf.toUpperCase()} FUEL STARVED (3 turns)` });
      }
      if (eventResults.revealHiddenSector && cd && cd.SECTORS) {
        for (let i = 0; i < cd.SECTORS.length; i++) {
          if (!this.state.revealedSectors[cd.SECTORS[i].id]) {
            this.state.revealedSectors[cd.SECTORS[i].id] = true;
            notes.push({ type: 'unlock', text: `WIPING BUOY DECODED: ${cd.SECTORS[i].name.toUpperCase()} revealed!` });
            break;
          }
        }
      }
      if (eventResults.grantDrydockDiscount) {
        this.state.drydockDiscountNext = true;
        notes.push({ type: 'good', text: 'BLACK-BOX BEACON: Next Drydock upgrade is 40% OFF!' });
      }
      if (eventResults.unionTrustBonus) {
        trustDelta += eventResults.unionTrustBonus;
        notes.push({ type: 'good', text: `UNION DISTRESS SAVED (+${eventResults.unionTrustBonus} Union Trust)` });
      }

      return { prestigeDelta, trustDelta };
    }

    _advanceStoryClockAndSector(m, prof, ctx) {
      const {
        victory,
        disengaged,
        tier,
        collateralUnion,
        capturedIntact,
        playerKilled,
        eventResults,
        notes
      } = ctx;
      let prestigeDelta = 0;
      let trustDelta = 0;

      // Clear previous turn's pendingFollowUp before possibly setting a fresh one
      this.state.pendingFollowUpId = null;

      // Story Clock advances on BOTH wins AND fail-forward losses (Section 10)!
      const clockGain = m.isPivot ? 0 : m.clockDelta || 26;
      if (!m.isPivot && !this.state.campaignCompleted) {
        this.state.storyClock = Math.min(100, (this.state.storyClock || 0) + (victory ? clockGain : Math.round(clockGain * 0.75)));
      }

      if (victory) {
        this.state.stats.victories = (this.state.stats.victories || 0) + 1;
        if (tier === 2) {
          this.state.stats.tier2Wins = (this.state.stats.tier2Wins || 0) + 1;
          prestigeDelta += 1;
        }
        if (m.isUnderdog) {
          prestigeDelta += 1;
        }
        if (m.mode === 'keep_standing' && tier === 2) {
          trustDelta += 8;
        } else if (!collateralUnion && (this.state.act || 1) === 1) {
          trustDelta += 3;
        } else if (this.state.act === 2) {
          trustDelta -= 7;
        }

        if (m.resourceImpact && m.enemyFaction) {
          this.state.disruptions[m.enemyFaction] = this.state.disruptions[m.enemyFaction] || {};
          this.state.disruptions[m.enemyFaction][m.resourceImpact] = Math.max(
            this.state.disruptions[m.enemyFaction][m.resourceImpact] || 0,
            3
          );
        }

        if (capturedIntact) {
          this.state.stats.stationsCaptured = (this.state.stats.stationsCaptured || 0) + 1;
          if (m.sectorId) this.state.sectorOwners[m.sectorId] = this.state.playerFaction || 'treaty';
        }

        // Legacy Act 1 mission rewards compatibility
        const rew = m.rewards || {};
        if (rew.flipSector && rew.flipSector.sectorId) {
          this.state.sectorOwners[rew.flipSector.sectorId] = rew.flipSector.owner;
        }
        if (rew.disruptResource && rew.disruptResource.resource) {
          const dr = rew.disruptResource;
          this.state.disruptions[dr.faction] = this.state.disruptions[dr.faction] || {};
          this.state.disruptions[dr.faction][dr.resource] = Math.max(
            this.state.disruptions[dr.faction][dr.resource] || 0,
            dr.turns || 3
          );
        }
        if (rew.unlockHull && this.state.unlockedHulls.indexOf(rew.unlockHull) === -1) {
          this.state.unlockedHulls.push(rew.unlockHull);
        }
        if (m.id && this.state.completedMissions.indexOf(m.id) === -1) {
          this.state.completedMissions.push(m.id);
        }

        // Unlock 2-Step Follow-Up card on next turn silently without cluttering debrief
        if (m.followUpId) {
          this.state.pendingFollowUpId = m.followUpId;
        }

        // Act Pivot Transitions (Pivot 1 -> Act 2 + Corvette, Pivot 2 -> Act 3 + Frigate, Pivot 3 -> Epilogue!)
        if (m.isPivot) {
          if (m.pivotAct === 1) {
            this.state.act = 2;
            this.state.storyClock = 0;
            this.state.act1Completed = true;
            this.state.pivotOutcomes.p1Clean = !collateralUnion;
            if (this.state.unlockedHulls.indexOf('corvette_mk1') === -1) {
              this.state.unlockedHulls.push('corvette_mk1');
            }
            this.state.sectorOwners.cinder_crossing = this.state.playerFaction || 'treaty';
            notes.push({
              type: 'unlock',
              text: 'CORVETTE CLASS UNLOCKED — You now command a Corvette in the Ready Room.'
            });
          } else if (m.pivotAct === 2) {
            this.state.act = 3;
            this.state.storyClock = 0;
            this.state.pivotOutcomes.p2UnionSnapped = true;
            this.state.unionTrust = Math.min(this.state.unionTrust, 18);
            if (this.state.unlockedHulls.indexOf('frigate_mk1') === -1) {
              this.state.unlockedHulls.push('frigate_mk1');
            }
            notes.push({
              type: 'unlock',
              text: 'FRIGATE CLASS UNLOCKED — You now command a Frigate for the final push to Aravel Gate.'
            });
          } else if (m.pivotAct === 3 || m.isGateFinale) {
            this.state.campaignCompleted = true;
            this.state.storyClock = 100;
            this.state.sectorOwners.gate = this.state.playerFaction || 'treaty';
            this.state.campaignEnding = (prof && prof.epilogueVictory) || 'The Aravel Gate is yours!';
            notes.push({
              type: 'unlock',
              text: `CAMPAIGN VICTORY — ${(prof ? prof.shortName : 'YOUR FLEET')} CONTROLS THE ARAVEL GATE!`
            });
          }
        }

        // Act 1 Sidegrade Unlock: Strike Bomber unlocks after Turn 2 (entering Turn 3) or at Prestige 4+
        if (
          this.state.unlockedHulls.indexOf('bomber_mk1') === -1 &&
          ((this.state.turn || 1) >= 3 || (this.state.prestige || 0) >= 4 || (this.state.act || 1) >= 2)
        ) {
          this.state.unlockedHulls.push('bomber_mk1');
          notes.push({
            type: 'unlock',
            text: 'STRIKE BOMBER UNLOCKED — Heavy 3-hardpoint Strike Bomber is now ready in the Ready Room.'
          });
        }

        // Offer Field Mods only on milestone/special wins so they feel special & don't crowd every debrief!
        const shouldRollFieldMod =
          (this.state.stats.victories || 0) % 2 === 0 ||
          Boolean(m.isPivot) ||
          Boolean(m.isUnderdog) ||
          Boolean(capturedIntact);
        if (shouldRollFieldMod) {
          this.rollPendingFieldMods();
        }
      } else if (!victory && !playerKilled && !disengaged) {
        prestigeDelta -= 2;
      }

      if (eventResults.bonusModRoll && !this.state.pendingModChoices) {
        this.rollPendingFieldMods();
        notes.push({ type: 'unlock', text: 'JETTISONED CORE SCOOPED — Bonus Field Mod unlocked.' });
      }

      return { prestigeDelta, trustDelta };
    }

    _finalizeSortieTurnAndComms(m, cd, ctx) {
      const {
        victory,
        tier,
        disengaged,
        capturedIntact,
        cutCollapsed,
        wreckRecovered,
        eventResults,
        prevPrestige,
        prestigeDelta,
        trustDelta,
        salvageEarned,
        justDied,
        signalLag,
        skippedEvent,
        notes
      } = ctx;

      // Clamp Prestige (0..10) & Union Trust (0..100)
      this.state.prestige = Math.max(0, Math.min(10, prevPrestige + prestigeDelta));
      this.state.unionTrust = Math.max(0, Math.min(100, (this.state.unionTrust || 70) + trustDelta));

      const prBand = this.getPrestigeBand();

      // Rotate Trade Lane & Generate Next Turn's 3 Live Ops (or Act Pivot at 100% Clock!)
      const lanes = cd && cd.TRADE_LANES;
      if (lanes && lanes.length > 0) {
        this.state.activeRaidLaneId = lanes[this.state.turn % lanes.length].id;
      }
      this.generateTurnOps();

      // Reactive 1984 OVA Radio Comms obeying 3-Trigger Sparing Dialogue Rule + Natural Lore Snippets
      const deathSec = cd && this.state.lastDeathSectorId ? cd.getSector(this.state.lastDeathSectorId) : null;
      this.state.lastRadio = cd && cd.pickReactiveComms
        ? cd.pickReactiveComms({
            playerFaction: this.state.playerFaction,
            act: this.state.act,
            turn: this.state.turn,
            victory,
            justDied,
            signalLag,
            cloneCount: this.state.cloneCount,
            lastDeathSector: this.state.lastDeathSectorId,
            lastDeathSectorName: deathSec ? deathSec.name : 'orbit',
            cutCollapsed,
            campaignCompleted: this.state.campaignCompleted,
            wreckRecovered,
            heroicRescue: Boolean(eventResults.heroicRescue),
            prestigeBand: prBand,
            unionStage: this.getUnionStage().stage,
            victories: this.state.stats.victories,
            skippedEvent
          })
        : null;

      this.lastDebrief = {
        missionTitle: m.title,
        missionCode: m.code,
        victory,
        tier,
        disengaged,
        salvageEarned,
        salvageTotal: this.state.salvage,
        isUnderdog: Boolean(m.isUnderdog),
        capturedIntact: Boolean(victory && capturedIntact),
        prestigeBefore: prevPrestige,
        prestigeAfter: this.state.prestige,
        prestigeBand: prBand,
        cloneCount: this.state.cloneCount,
        cloneDraft: this.state.cloneCount,
        cloneLabel: this.getCloneLabel(),
        signalLag,
        campaignCompleted: this.state.campaignCompleted,
        campaignEnding: this.state.campaignEnding,
        pendingModChoices: this.state.pendingModChoices,
        radio: this.state.lastRadio,
        unionTrust: this.state.unionTrust,
        unionStage: this.getUnionStage(),
        notes
      };
      this.activeSortie = null;
      this.save();
      return this.lastDebrief;
    }

    // ==================== PHASE 4 + CAMPAIGN 2.0 PROGRESSION METHODS ====================

    getMaxFieldModSlots() {
      const modBayLv = (this.state.drydockLevels && this.state.drydockLevels.mod_bay) || 0;
      return 3 + modBayLv;
    }

    getDefaultRerolls() {
      const modBayLv = (this.state.drydockLevels && this.state.drydockLevels.mod_bay) || 0;
      return 1 + modBayLv;
    }

    /** Generate 3 distinct unowned Field Mod choices (High Prestige 7+ unlocks Rare Prototype Mods!) */
    rollPendingFieldMods(rerollsOverride) {
      const cd = HB.CampaignData;
      if (!cd || !cd.FIELD_MODS) return null;
      const owned = this.state.activeFieldMods || [];
      const allowProto = this.getPrestigeBand() === 'high';
      let pool = cd.FIELD_MODS.filter(
        (m) => owned.indexOf(m.id) === -1 && (!m.prototype || allowProto)
      );
      if (pool.length < 3) {
        pool = cd.FIELD_MODS.filter((m) => !m.prototype || allowProto);
      }
      const shuffled = pool.slice();
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(HB.RNG.sim() * (i + 1));
        const tmp = shuffled[i];
        shuffled[i] = shuffled[j];
        shuffled[j] = tmp;
      }
      // Guarantee at least 1 Prototype mod appears on High Prestige if available
      if (allowProto && !shuffled.slice(0, 3).some((m) => m.prototype)) {
        const pIdx = shuffled.findIndex((m) => m.prototype);
        if (pIdx >= 3) {
          const tmp = shuffled[0];
          shuffled[0] = shuffled[pIdx];
          shuffled[pIdx] = tmp;
        }
      }
      const choices = shuffled.slice(0, 3).map((m) => m.id);
      this.state.pendingModChoices = {
        choices,
        rerollsLeft: rerollsOverride !== undefined ? rerollsOverride : this.getDefaultRerolls()
      };
      this.save();
      return this.state.pendingModChoices;
    }

    rerollFieldMods() {
      const p = this.state.pendingModChoices;
      if (!p || (p.rerollsLeft || 0) <= 0) return null;
      return this.rollPendingFieldMods(p.rerollsLeft - 1);
    }

    pickFieldMod(modId) {
      const p = this.state.pendingModChoices;
      if (!p || !Array.isArray(p.choices) || p.choices.indexOf(modId) === -1) return false;
      this.state.activeFieldMods = this.state.activeFieldMods || [];
      if (this.state.activeFieldMods.indexOf(modId) === -1) {
        const maxSlots = this.getMaxFieldModSlots();
        if (this.state.activeFieldMods.length >= maxSlots) {
          this.state.activeFieldMods.shift();
        }
        this.state.activeFieldMods.push(modId);
      }
      this.state.pendingModChoices = null;
      this.save();
      return true;
    }

    dismissPendingFieldMods() {
      this.state.pendingModChoices = null;
      this.save();
    }

    getDrydockUpgradeCost(upgradeId) {
      const u = HB.CampaignData && HB.CampaignData.getDrydockUpgrade(upgradeId);
      if (!u) return 0;
      const curLv = (this.state.drydockLevels && this.state.drydockLevels[upgradeId]) || 0;
      if (curLv >= u.maxLevel) return 0;
      const base = u.costs[curLv];
      return this.state.drydockDiscountNext ? Math.max(10, Math.round(base * 0.6)) : base;
    }

    /** Buy a permanent Drydock Upgrade using Salvage (enforces High Prestige gate on Prototypes + 40% Beacon discount) */
    buyDrydockUpgrade(upgradeId) {
      const u = HB.CampaignData && HB.CampaignData.getDrydockUpgrade(upgradeId);
      if (!u) return false;
      if (u.requiresPrestige && (this.state.prestige || 0) < u.requiresPrestige) return false;
      this.state.drydockLevels = this.state.drydockLevels || {};
      const curLv = this.state.drydockLevels[upgradeId] || 0;
      if (curLv >= u.maxLevel) return false;
      const cost = this.getDrydockUpgradeCost(upgradeId);
      if ((this.state.salvage || 0) < cost) return false;
      this.state.salvage -= cost;
      this.state.drydockLevels[upgradeId] = curLv + 1;
      if (this.state.drydockDiscountNext) {
        this.state.drydockDiscountNext = false;
      }
      this.save();
      return true;
    }

    /** Claim a FREE Aravel Union Favor when Union Trust is in Stage 1: Open Doors (>= 50%) */
    canClaimUnionFavor() {
      return (
        this.getUnionStage().stage === 1 &&
        (this.state.unionFavorCooldown || 0) <= 0 &&
        !this.state.activeUnionFavor
      );
    }

    claimUnionFavor(favorId) {
      if (!this.canClaimUnionFavor()) return { ok: false, reason: 'Requires Union Stage 1 & ready cooldown' };
      const fav = HB.CampaignData && HB.CampaignData.getUnionFavor(favorId);
      if (!fav) return { ok: false };
      if (favorId === 'frontier_charts') {
        let revealedName = null;
        const sectors = HB.CampaignData.SECTORS || [];
        for (let i = 0; i < sectors.length; i++) {
          if (!this.state.revealedSectors[sectors[i].id]) {
            this.state.revealedSectors[sectors[i].id] = true;
            revealedName = sectors[i].name;
            break;
          }
        }
        this.state.salvage = (this.state.salvage || 0) + 45;
        this.state.unionFavorCooldown = 2;
        this.state.lastRadio = {
          speaker: 'UNION CAPT. HAL',
          role: 'DUSK YARD DISPATCH',
          color: '#34d399',
          text: revealedName
            ? `"Sent over fresh miner nav-charts for ${revealedName} plus +45 Salvage. Keep our lanes clean."`
            : `"All sectors charted—sent +45 Salvage from Dusk Yard surplus instead. Good hunting."`
        };
        this.save();
        return { ok: true, revealedName };
      }
      this.state.activeUnionFavor = favorId;
      this.state.unionFavorCooldown = 2;
      this.state.lastRadio = {
        speaker: 'UNION CAPT. HAL',
        role: 'DUSK YARD DISPATCH',
        color: '#34d399',
        text:
          favorId === 'union_picket'
            ? `"One of our Picket Corvettes is fueled and standing by to jump in on your wing next sortie."`
            : `"Dusk Yard welders bolted +25% bonus armor onto your hull for your next sortie. Bring it back in one piece."`
      };
      this.save();
      return { ok: true };
    }

    getCurrentRadio() {
      if (this.state.lastRadio) return this.state.lastRadio;
      if (HB.CampaignData && HB.CampaignData.pickReactiveComms) {
        return HB.CampaignData.pickReactiveComms({
          playerFaction: this.state.playerFaction,
          act: this.state.act,
          cloneCount: this.state.cloneCount || 1,
          prestigeBand: this.getPrestigeBand(),
          victories: (this.state.stats && this.state.stats.victories) || 0,
          unionStage: this.getUnionStage().stage
        });
      }
      return null;
    }

    /** Compute combined permanent Drydock + Prototype Gear + active Field Mods + Union Favor + Handler Wingman */
    getPlayerCampaignModifiers() {
      const lv = this.state.drydockLevels || {};
      const out = {
        hullMult: 1 + (lv.hull_plating || 0) * 0.07,
        maxEnergyMult: 1 + (lv.reactor_tuning || 0) * 0.05,
        regenMult: 1 + (lv.reactor_tuning || 0) * 0.07,
        fireRateMult: 1 + (lv.weapon_calib || 0) * 0.06,
        autoFireRateMult: 1.0,
        shieldDrainMult: Math.max(0.55, 1 - (lv.proto_shield_harmonics || 0) * 0.12),
        boostSpeedMult: 1 + (lv.proto_shield_harmonics || 0) * 0.10,
        boostCostMult: 1.0,
        turnRateMult: 1.0,
        energyWeaponCostMult: 1.0,
        damageMult: 1 + (lv.proto_warheads || 0) * 0.10,
        allyHullMult: 1 + (lv.escort_hangar || 0) * 0.15,
        allyFireRateMult: 1 + (lv.escort_hangar || 0) * 0.10,
        spawnUnionEscort: this.state.activeUnionFavor === 'union_picket',
        handlerWingman: this.getHandlerWingmanSpec()
      };

      if (this.state.activeUnionFavor === 'dusk_yard_armor') {
        out.hullMult *= 1.25;
      }

      const activeMods = this.state.activeFieldMods || [];
      for (let i = 0; i < activeMods.length; i++) {
        const mod = HB.CampaignData && HB.CampaignData.getFieldMod(activeMods[i]);
        if (!mod || !mod.mods) continue;
        const m = mod.mods;
        if (m.hullMult) out.hullMult *= m.hullMult;
        if (m.maxEnergyMult) out.maxEnergyMult *= m.maxEnergyMult;
        if (m.regenMult) out.regenMult *= m.regenMult;
        if (m.fireRateMult) out.fireRateMult *= m.fireRateMult;
        if (m.autoFireRateMult) out.autoFireRateMult *= m.autoFireRateMult;
        if (m.shieldDrainMult) out.shieldDrainMult *= m.shieldDrainMult;
        if (m.boostSpeedMult) out.boostSpeedMult *= m.boostSpeedMult;
        if (m.boostCostMult) out.boostCostMult *= m.boostCostMult;
        if (m.turnRateMult) out.turnRateMult *= m.turnRateMult;
        if (m.energyWeaponCostMult) out.energyWeaponCostMult *= m.energyWeaponCostMult;
        if (m.damageMult) out.damageMult *= m.damageMult;
        if (m.allyHullMult) out.allyHullMult *= m.allyHullMult;
        if (m.allyFireRateMult) out.allyFireRateMult *= m.allyFireRateMult;
      }

      return out;
    }
  }

  HB.CampaignManager = CampaignManager;
})(window);
