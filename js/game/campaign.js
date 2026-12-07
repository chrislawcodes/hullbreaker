(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  const STORAGE_KEY = 'hullbreaker_aravel_campaign_v1';

  /**
   * Persistent Campaign & Behind-the-Scenes 5-Resource Economy Controller (Phase 2 + Phase 3).
   * - Tracks Act 1 progression (8 Bellar Treaty missions), unlocked hulls, Fog of War,
   *   dynamic sector control, and 3-Stage Aravel Union Trust (0..100).
   * - Simulates 5-resource flows across Aravel hubs + automated freighter lanes behind the scenes
   *   and emits clean Light Mechanical Combat Links applied directly to enemy ships in battle.
   */
  class CampaignManager {
    constructor() {
      this.state = this._createFreshState();
      this.activeSortie = null; // { kind: 'mission' | 'convoy_raid', mission, lane, sectorId }
      this.lastDebrief = null;
      this.load();
    }

    _createFreshState() {
      const cd = HB.CampaignData;
      const sectorOwners = {};
      const revealedSectors = {};
      if (cd && cd.SECTORS) {
        cd.SECTORS.forEach((s) => {
          sectorOwners[s.id] = s.initialOwner;
          revealedSectors[s.id] = Boolean(s.initialRevealed);
        });
      }
      return {
        version: 1,
        act: 1,
        turn: 1,
        playerFaction: 'treaty',
        completedMissions: [],
        unlockedHulls: ['fighter_mk1'],
        sectorOwners,
        revealedSectors,
        unionTrust: 74, // 50-100 = Stage 1 Open Doors, 25-49 = Stage 2 Cracks & Paranoia, 0-24 = Stage 3 The Snap
        // { [factionId]: { [resourceId]: remainingTurnsDisrupted } }
        disruptions: {
          concord: {},
          freehold: {},
          treaty: {}
        },
        lanternCutCollapsedTurns: 0,
        activeRaidLaneId: 'fuel_spine',
        act1Completed: false,
        stats: {
          sortiesFlown: 0,
          victories: 0,
          stationsCaptured: 0,
          convoysRaided: 0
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

    reset() {
      this.state = this._createFreshState();
      this.activeSortie = null;
      this.lastDebrief = null;
      this.save();
    }

    save() {
      try {
        if (global.localStorage) {
          global.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
        }
      } catch (_err) {
        // Ignore storage errors in strict sandboxed contexts
      }
    }

    load() {
      try {
        if (!global.localStorage) return;
        const raw = global.localStorage.getItem(STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (parsed && parsed.version === 1 && parsed.sectorOwners) {
          const fresh = this._createFreshState();
          this.state = Object.assign(fresh, parsed);
          this.state.sectorOwners = Object.assign(fresh.sectorOwners, parsed.sectorOwners || {});
          this.state.revealedSectors = Object.assign(fresh.revealedSectors, parsed.revealedSectors || {});
          this.state.disruptions = Object.assign(fresh.disruptions, parsed.disruptions || {});
          this.state.stats = Object.assign(fresh.stats, parsed.stats || {});
          if (!Array.isArray(this.state.unlockedHulls) || this.state.unlockedHulls.length === 0) {
            this.state.unlockedHulls = ['fighter_mk1'];
          }
        }
      } catch (_err) {
        // Fallback to fresh state
      }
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
     * Phase 3: Compute behind-the-scenes 5-resource health for a faction ('concord' | 'freehold' | 'treaty').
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
      const enemyFac = lane.ownerFaction === 'freehold' ? 'freehold' : 'concord';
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
        briefing: `${lane.raidDesc} Sinking the convoy disrupts ${enemyFac.toUpperCase()} ${cd.RESOURCES[lane.resource].name} for 3 turns (${cd.RESOURCES[lane.resource].combatEffectDesc}).`,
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
      this.activeSortie = {
        kind: mission.isConvoyRaid ? 'convoy_raid' : 'mission',
        mission,
        sectorId: mission.sectorId,
        enemyMods: this.getEnemyCombatModifiers(mission.enemyFaction)
      };
      this.state.stats.sortiesFlown = (this.state.stats.sortiesFlown || 0) + 1;
      this.save();
      return this.activeSortie;
    }

    /**
     * Resolve a finished Campaign sortie, advance behind-the-scenes economy turn,
     * apply rewards/disruptions/Union Trust shifts, and return a clean Debrief summary.
     */
    completeSortie(outcome) {
      const sortie = this.activeSortie;
      if (!sortie || !sortie.mission) return null;
      const m = sortie.mission;
      const victory = Boolean(outcome && outcome.victory);
      const disengaged = Boolean(outcome && outcome.disengaged);
      const provokedUnion = Boolean(outcome && outcome.provokedUnion);
      const capturedIntact = Boolean(outcome && outcome.capturedIntact);
      const cutCollapsed = Boolean(outcome && outcome.cutCollapsed);

      const notes = [];
      let trustDelta = 0;

      // Decay existing supply disruptions & belt cut collapse timer by 1 turn on every sortie
      this.state.turn = (this.state.turn || 1) + 1;
      if ((this.state.lanternCutCollapsedTurns || 0) > 0) {
        this.state.lanternCutCollapsedTurns = Math.max(0, this.state.lanternCutCollapsedTurns - 1);
      }
      if (cutCollapsed) {
        this.state.lanternCutCollapsedTurns = 2;
        notes.push({
          type: 'warn',
          text: 'LANTERN CUT COLLAPSED! Drifting rocks sealed the channel for 2 turns — trade rerouted to Cinder Crossing.'
        });
      }
      ['concord', 'freehold', 'treaty'].forEach((fac) => {
        const map = this.state.disruptions[fac];
        if (!map) return;
        Object.keys(map).forEach((r) => {
          map[r] = Math.max(0, (map[r] || 0) - 1);
          if (map[r] <= 0) delete map[r];
        });
      });

      if (provokedUnion) {
        trustDelta -= 22;
        notes.push({
          type: 'warn',
          text: 'ARAVEL UNION PROVOKED (-22 Union Trust — local batteries escalating!)'
        });
      }

      if (victory) {
        this.state.stats.victories = (this.state.stats.victories || 0) + 1;
        const rew = m.rewards || {};

        if (!m.isConvoyRaid) {
          if (this.state.completedMissions.indexOf(m.id) === -1) {
            this.state.completedMissions.push(m.id);
          }
        } else {
          this.state.stats.convoysRaided = (this.state.stats.convoysRaided || 0) + 1;
        }

        if (rew.unionTrustDelta && !provokedUnion) {
          trustDelta += rew.unionTrustDelta;
          if (rew.unionTrustDelta > 0) {
            notes.push({ type: 'good', text: `UNION TRUST +${rew.unionTrustDelta} (Respected local sovereignty)` });
          } else {
            notes.push({ type: 'info', text: `UNION TRUST ${rew.unionTrustDelta} (Cold Peace friction rising)` });
          }
        }

        if (capturedIntact) {
          this.state.stats.stationsCaptured = (this.state.stats.stationsCaptured || 0) + 1;
          notes.push({ type: 'good', text: `${m.captureTarget ? m.captureTarget.name : 'STATION'} CAPTURED INTACT!` });
        }

        if (rew.flipSector && rew.flipSector.sectorId) {
          this.state.sectorOwners[rew.flipSector.sectorId] = rew.flipSector.owner;
          const sec = HB.CampaignData.getSector(rew.flipSector.sectorId);
          notes.push({
            type: 'good',
            text: `SECTOR CONTROL: ${(sec ? sec.name : rew.flipSector.sectorId).toUpperCase()} -> BELLAR TREATY`
          });
        }

        if (rew.unlockHull && this.state.unlockedHulls.indexOf(rew.unlockHull) === -1) {
          this.state.unlockedHulls.push(rew.unlockHull);
          const hullLabel =
            rew.unlockHull === 'frigate_mk1'
              ? 'AEGIS FRIGATE'
              : rew.unlockHull === 'corvette_mk1'
                ? 'VANGUARD CORVETTE'
                : 'KESTREL FIGHTER';
          notes.push({ type: 'unlock', text: `NEW HULL UNLOCKED: ${hullLabel}` });
        }

        if (rew.disruptResource && rew.disruptResource.resource) {
          const dr = rew.disruptResource;
          this.state.disruptions[dr.faction] = this.state.disruptions[dr.faction] || {};
          this.state.disruptions[dr.faction][dr.resource] = Math.max(
            this.state.disruptions[dr.faction][dr.resource] || 0,
            dr.turns || 3
          );
          const rDef = HB.CampaignData.RESOURCES[dr.resource];
          notes.push({
            type: 'good',
            text: `SUPPLY DISRUPTED: ${dr.faction.toUpperCase()} ${rDef ? rDef.name.toUpperCase() : dr.resource} (${dr.turns || 3} turns)`
          });
        }

        if (Array.isArray(rew.revealSectors) && rew.revealSectors.length > 0) {
          const newly = [];
          rew.revealSectors.forEach((sid) => {
            if (!this.state.revealedSectors[sid]) {
              this.state.revealedSectors[sid] = true;
              const s = HB.CampaignData.getSector(sid);
              newly.push(s ? s.name : sid);
            }
          });
          if (newly.length > 0) {
            notes.push({ type: 'info', text: `FOG OF WAR CLEARED: ${newly.join(', ')}` });
          }
        }

        if (this.state.completedMissions.length >= HB.CampaignData.ACT1_MISSIONS.length) {
          this.state.act1Completed = true;
          notes.push({
            type: 'unlock',
            text: 'ACT 1 COMPLETE — THE COLD PEACE HAS ENDED! Freeplay & Supply Raids unlocked.'
          });
        }
      } else if (disengaged) {
        notes.push({
          type: 'info',
          text: 'EMERGENCY JUMP COMPLETE — Fleet disengaged intact to Osteron staging orbit.'
        });
      } else {
        notes.push({
          type: 'warn',
          text: 'SORTIE FAILED — Regroup at Osteron, refit weapons/subsystems, and strike again.'
        });
      }

      this.state.unionTrust = Math.max(0, Math.min(100, (this.state.unionTrust || 70) + trustDelta));

      // Rotate the live Trade Lane Convoy Opportunity for next turn
      const lanes = HB.CampaignData.TRADE_LANES;
      if (lanes && lanes.length > 0) {
        this.state.activeRaidLaneId = lanes[this.state.turn % lanes.length].id;
      }

      this.lastDebrief = {
        missionTitle: m.title,
        missionCode: m.code,
        victory,
        disengaged,
        unionTrust: this.state.unionTrust,
        unionStage: this.getUnionStage(),
        notes
      };
      this.activeSortie = null;
      this.save();
      return this.lastDebrief;
    }
  }

  HB.CampaignManager = CampaignManager;
})(window);
