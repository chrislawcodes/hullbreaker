(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  HB.AI = HB.AI || {};

  const UPDATE_INTERVAL = 0.25; // 4 Hz team tactical coordination
  const TEAM_PHASE_OFFSETS = {
    player: 0.0,
    enemy: 0.08333333333333333, // 5 ticks @ 60 Hz
    union: 0.16666666666666666  // 10 ticks @ 60 Hz
  };

  const WARSHIP_CLASS_RANK = {
    Corvette: 1,
    Frigate: 2,
    Destroyer: 3,
    Cruiser: 4
  };

  const BRACKET_OFFSET_RAD = Math.PI / 4; // +/- 45 deg 2v1 pincer offset
  const TARGETABLE_OPTS = Object.freeze({
    requireDetected: true,
    checkCloak: true,
    skipNeutralBases: true
  });

  /** Canonical deterministic ship ordering by string ID (zero RNG consumption). */
  function compareShipId(a, b) {
    const idA = a && a.id !== undefined ? String(a.id) : '';
    const idB = b && b.id !== undefined ? String(b.id) : '';
    if (idA < idB) return -1;
    if (idA > idB) return 1;
    return 0;
  }

  /** Effective protective surface pad around a ship hull/shield. */
  function getShipPad(ship) {
    if (!ship || !ship.body) return 0;
    const hullR = ship.body.radius || 0;
    const shieldR = ship.def && ship.def.shieldRadius ? ship.def.shieldRadius : 0;
    return hullR > shieldR ? hullR : shieldR;
  }

  /** Class threat weighting for threat-axis projection around a defended asset. */
  function classThreatMult(ship) {
    const cls = ship && ship.def ? ship.def.shipClass : '';
    if (cls === 'Bomber') return 1.65;
    if (cls === 'Fighter') return 1.35;
    if (cls === 'Corvette') return 1.15;
    return 0.85;
  }

  /** Pre-allocated per-Fighter directive record mutated in-place at 4 Hz. */
  function createEmptyDirective() {
    return {
      posture: 'NONE',          // 'NONE' | 'CAP_SCREEN' | 'CAP_INTERCEPT' | 'ESCORT_CLOSE' | 'FREE_ATTACK'
      anchorType: 'NONE',       // 'NONE' | 'PLAYER' | 'CONVOY' | 'WARSHIP' | 'BASTION' | 'CENTROID'
      anchorShip: null,
      anchorPad: 0,
      anchorOffsetX: 0,
      anchorOffsetY: 0,
      anchorX: 0,
      anchorY: 0,
      anchorVx: 0,
      anchorVy: 0,
      threatAxisX: 1,
      threatAxisY: 0,
      innerFreeRadius: 600,
      outerLeashRadius: 1200,
      surfFreeRadius: 750,
      surfLeashRadius: 1250,
      stationWeight: 0,

      elementId: -1,
      elementRole: 'SOLO',      // 'SOLO' | 'LEAD' | 'WINGMAN' | 'VIC_PORT' | 'VIC_STBD'
      wingmate: null,
      wingmate2: null,
      formationLocalX: 0,
      formationLocalY: 0,
      formationWorldX: 0,
      formationWorldY: 0,

      assignedTarget: null,
      peelTarget: null,
      peelProtectee: null,
      peelUrgency: 0,
      tailThreat: null,
      hasActivePeeler: false,
      focusThreatCount: 0,
      focusWeight: 1.0,

      bracketSide: 0,
      bracketAngleRad: 0,

      holdFireUntilSync: false,
      hasPreferredBearing: false,
      preferredBearing: 0,

      assignedAttackerCount: 0,
      lastUpdatedTime: 0
    };
  }

  /** Reset a pooled directive to solo/inactive state in-place. */
  function resetDirectiveInPlace(d, simTime) {
    d.posture = 'NONE';
    d.anchorType = 'NONE';
    d.anchorShip = null;
    d.anchorPad = 0;
    d.anchorOffsetX = 0;
    d.anchorOffsetY = 0;
    d.anchorX = 0;
    d.anchorY = 0;
    d.anchorVx = 0;
    d.anchorVy = 0;
    d.threatAxisX = 1;
    d.threatAxisY = 0;
    d.innerFreeRadius = 600;
    d.outerLeashRadius = 1200;
    d.surfFreeRadius = 0;
    d.surfLeashRadius = 0;
    d.stationWeight = 0;

    d.elementId = -1;
    d.elementRole = 'SOLO';
    d.wingmate = null;
    d.wingmate2 = null;
    d.formationLocalX = 0;
    d.formationLocalY = 0;
    d.formationWorldX = 0;
    d.formationWorldY = 0;

    d.assignedTarget = null;
    d.peelTarget = null;
    d.peelProtectee = null;
    d.peelUrgency = 0;
    d.tailThreat = null;
    d.hasActivePeeler = false;
    d.focusThreatCount = 0;
    d.focusWeight = 1.0;

    d.bracketSide = 0;
    d.bracketAngleRad = 0;

    d.holdFireUntilSync = false;
    d.hasPreferredBearing = false;
    d.preferredBearing = 0;

    d.assignedAttackerCount = 0;
    d.lastUpdatedTime = simTime || 0;
  }

  /** Pre-allocated per-Fighter persistent hysteresis memory record. */
  function createShipState() {
    return {
      elementId: -1,
      elementRole: 'SOLO',
      sideSign: 1,
      lastTargetId: null,
      targetHoldTimer: 0,
      peelTargetId: null,
      peelProtecteeId: null,
      peelHoldTimer: 0,
      peelBreakCount: 0,
      bracketSide: 0,
      bracketHoldTimer: 0
    };
  }

  function resetShipStateInPlace(st) {
    st.elementId = -1;
    st.elementRole = 'SOLO';
    st.sideSign = 1;
    st.lastTargetId = null;
    st.targetHoldTimer = 0;
    st.peelTargetId = null;
    st.peelProtecteeId = null;
    st.peelHoldTimer = 0;
    st.peelBreakCount = 0;
    st.bracketSide = 0;
    st.bracketHoldTimer = 0;
  }

  /**
   * 60 Hz zero-allocation kinematic helper shared by FleetDirector, FighterBrain, and NeuralPilot.
   * Recomputes live CAP bubble center and cubic-Hermite stationWeight against moving protectees.
   */
  function computeLiveAnchorAndWeight(ship, directive, out) {
    if (!ship || !ship.body || !directive || directive.posture === 'NONE') {
      out.x = 0;
      out.y = 0;
      out.vx = 0;
      out.vy = 0;
      out.dBubble = 0;
      out.dSurf = 0;
      out.vOut = 0;
      out.stationWeight = 0;
      return out;
    }

    let liveX;
    let liveY;
    let liveVx;
    let liveVy;
    const anchorShip = directive.anchorShip;
    if (anchorShip && anchorShip.alive && anchorShip.body) {
      liveX = anchorShip.body.x + directive.anchorOffsetX;
      liveY = anchorShip.body.y + directive.anchorOffsetY;
      liveVx = anchorShip.body.vx || 0;
      liveVy = anchorShip.body.vy || 0;
    } else {
      liveX = directive.anchorX;
      liveY = directive.anchorY;
      liveVx = directive.anchorVx || 0;
      liveVy = directive.anchorVy || 0;
    }

    const bdx = ship.body.x - liveX;
    const bdy = ship.body.y - liveY;
    const dBubble = Math.hypot(bdx, bdy);
    const bubbleSpan = Math.max(1, directive.outerLeashRadius - directive.innerFreeRadius);
    const tBubble = HB.Math.clamp((dBubble - directive.innerFreeRadius) / bubbleSpan, 0, 1);

    let dSurf = 0;
    let tSurf = 0;
    if (directive.surfLeashRadius > 0) {
      let px;
      let py;
      let pvx;
      let pvy;
      if (anchorShip && anchorShip.alive && anchorShip.body) {
        px = anchorShip.body.x;
        py = anchorShip.body.y;
        pvx = anchorShip.body.vx || 0;
        pvy = anchorShip.body.vy || 0;
      } else {
        px = directive.anchorX - directive.anchorOffsetX;
        py = directive.anchorY - directive.anchorOffsetY;
        pvx = directive.anchorVx || 0;
        pvy = directive.anchorVy || 0;
      }
      const sdx = ship.body.x - px;
      const sdy = ship.body.y - py;
      const dCenter = Math.hypot(sdx, sdy);
      dSurf = Math.max(0, dCenter - directive.anchorPad);
      // Physics-exact Newtonian stopping distance margin when moving outward toward the CAP leash:
      // Negligible during low-vOut dogfighting (<= 100 u/s -> <= 21m), decisive during afterburner chase (500 u/s -> 530m).
      let brakePad = 0;
      let vOut = 0;
      if (dCenter > 1) {
        vOut = ((ship.body.vx || 0) - pvx) * (sdx / dCenter) + ((ship.body.vy || 0) - pvy) * (sdy / dCenter);
        if (dSurf > directive.surfFreeRadius - 220 && vOut > 75) {
          const decel = ship.def && ship.def.thrustForce && ship.def.mass ? ship.def.thrustForce / ship.def.mass : 235;
          brakePad = Math.min(540, (vOut * vOut) / (2 * Math.max(120, decel)));
        }
      }
      out.vOut = vOut;
      const surfSpan = Math.max(1, directive.surfLeashRadius - directive.surfFreeRadius);
      tSurf = HB.Math.clamp((dSurf + brakePad - directive.surfFreeRadius) / surfSpan, 0, 1);
    } else {
      out.vOut = 0;
    }

    // For defended protectees (surfLeashRadius > 0), stationWeight is purely protectee surface clearance so
    // Fighters defending the protectee's flank/aft never false-trigger CAP RETURN due to forward offset distance!
    const t = directive.surfLeashRadius > 0 ? tSurf : tBubble;
    out.x = liveX;
    out.y = liveY;
    out.vx = liveVx;
    out.vy = liveVy;
    out.dBubble = dBubble;
    out.dSurf = dSurf;
    out.stationWeight = t * t * (3 - 2 * t);
    return out;
  }

  /**
   * Layer 0 Team Tactical Blackboard (CAP Core — Slice 4A/5A).
   * Strictly team-isolated, sensor/cloak filtered, deterministic, and zero-allocation on hot paths.
   */
  class FleetDirector {
    constructor(team) {
      this.team = team;
      this._phaseOffset = TEAM_PHASE_OFFSETS[team] || 0;
      this._accum = this._phaseOffset;
      this._bootstrapped = false;
      this._simTime = 0;
      this._lastTickTime = 0;

      // Pre-allocated scratch arrays & maps (never recreated per tick)
      this._allies = [];
      this._fighters = [];
      this._bombers = [];
      this._bomberWave = { phase: 'STAGING', timer: 0, targetId: null };
      this._hostiles = [];
      this._eligibleHostiles = [];
      this._unattached = [];
      this._unassignedFighters = [];
      this._singleIds = [];
      this._peelQueue = [];
      this._costMatrix = new Float64Array(512);
      this._assignedHostileCaps = new Int32Array(64);
      this._assignedHostileCnts = new Int32Array(64);
      this._fighterDone = new Uint8Array(64);
      this._bpFreeH = new Int32Array(16);
      this._bpCurChoice = new Int32Array(8);
      this._bpBestChoice = new Int32Array(8);
      this._bpUsedH = new Uint8Array(16);

      this._directives = new Map();
      this._shipState = new Map();
      this._shipById = new Map();
      this._attackerCounts = new Map();
      this._hostileAttackerA = new Map();
      this._hostileAttackerB = new Map();
      this._peeledHostiles = new Set();
      this._tailThreatHostile = new Map();
      this._tailThreatScore = new Map();
      this._elementMembers = new Map();
      this._elementPool = [];
      this._livingFighterIds = new Set();

      this._nextElementId = 1;
      this._threatAxisX = 1;
      this._threatAxisY = 0;
      this._hasThreatAxis = false;

      // Bound deterministic comparator (zero per-tick closure allocations)
      this._peelSortFn = (fa, fb) => {
        const sa = this._tailThreatScore.get(fa.id) || 0;
        const sb = this._tailThreatScore.get(fb.id) || 0;
        if (Math.abs(sb - sa) > 1e-6) return sb - sa;
        return compareShipId(fa, fb);
      };

      // Pre-allocated anchor descriptor & live-weight scratch
      this._anchor = {
        type: 'NONE',
        ship: null,
        pad: 0,
        baseOffset: 0,
        innerFree: 600,
        outerLeash: 1200,
        surfFree: 0,
        surfLeash: 0,
        px: 0,
        py: 0,
        pvx: 0,
        pvy: 0,
        fallbackAngle: 0,
        offsetX: 0,
        offsetY: 0,
        x: 0,
        y: 0
      };
      this._liveScratch = { x: 0, y: 0, vx: 0, vy: 0, dBubble: 0, dSurf: 0, stationWeight: 0 };
    }

    reset() {
      this._accum = this._phaseOffset;
      this._bootstrapped = false;
      this._simTime = 0;
      this._lastTickTime = 0;
      this._allies.length = 0;
      this._fighters.length = 0;
      this._bombers.length = 0;
      this._bomberWave.phase = 'STAGING';
      this._bomberWave.timer = 0;
      this._bomberWave.targetId = null;
      this._hostiles.length = 0;
      this._eligibleHostiles.length = 0;
      this._unattached.length = 0;
      this._unassignedFighters.length = 0;
      this._singleIds.length = 0;
      this._peelQueue.length = 0;

      for (const d of this._directives.values()) resetDirectiveInPlace(d, 0);
      for (const st of this._shipState.values()) resetShipStateInPlace(st);
      this._shipById.clear();
      this._attackerCounts.clear();
      this._hostileAttackerA.clear();
      this._hostileAttackerB.clear();
      this._peeledHostiles.clear();
      this._tailThreatHostile.clear();
      this._tailThreatScore.clear();
      this._releaseElementArrays();
      this._livingFighterIds.clear();

      this._nextElementId = 1;
      this._threatAxisX = 1;
      this._threatAxisY = 0;
      this._hasThreatAxis = false;
    }

    _releaseElementArrays() {
      for (const arr of this._elementMembers.values()) {
        arr.length = 0;
        this._elementPool.push(arr);
      }
      this._elementMembers.clear();
    }

    _acquireElementArray() {
      return this._elementPool.length > 0 ? this._elementPool.pop() : [];
    }

    _getOrCreateDirective(shipId) {
      let d = this._directives.get(shipId);
      if (!d) {
        d = createEmptyDirective();
        this._directives.set(shipId, d);
      }
      return d;
    }

    _getOrCreateState(shipId) {
      let st = this._shipState.get(shipId);
      if (!st) {
        st = createShipState();
        this._shipState.set(shipId, st);
      }
      return st;
    }

    getDirective(ship) {
      if (!ship || ship.team !== this.team) return null;
      return this._directives.get(ship.id) || null;
    }

    /** 3rd-team Aravel Union sensor parity: require close visual (550m) or unoccluded sensor range. */
    _canUnionDetect(target, world) {
      if (target.isOrbitalBase || target.isCaptureTarget || target.isSiegeBastion || target.isGateDemolisher) {
        return true;
      }
      const sigRange = target.sensorDetectRange || 2200;
      const allies = this._allies;
      for (let i = 0; i < allies.length; i++) {
        const obs = allies[i];
        const d = Math.hypot(obs.body.x - target.body.x, obs.body.y - target.body.y);
        if (d <= 550) return true;
        if (d <= sigRange) {
          if (HB.Targeting.segmentClear(obs.body.x, obs.body.y, target.body.x, target.body.y, world)) {
            return true;
          }
        }
      }
      return false;
    }

    /** Strict team-filtered contact refresh (zero cloak / sensor-fog leakage). */
    _refreshContacts(world) {
      this._allies.length = 0;
      this._fighters.length = 0;
      this._bombers.length = 0;
      this._hostiles.length = 0;
      this._shipById.clear();

      const ships = world && Array.isArray(world.ships) ? world.ships : null;
      if (!ships || ships.length === 0) return;
      const diplomacy = world.diplomacy;

      // Pass 1: collect team allies first (needed for Union sensor parity check)
      for (let i = 0; i < ships.length; i++) {
        const sh = ships[i];
        if (!sh || !sh.alive) continue;
        this._shipById.set(sh.id, sh);
        if (sh.team === this.team) {
          this._allies.push(sh);
          if (sh.def && !sh.isPlayer) {
            if (sh.def.shipClass === 'Fighter') {
              this._fighters.push(sh);
            } else if (sh.def.shipClass === 'Bomber') {
              this._bombers.push(sh);
            }
          }
        }
      }

      if (this._fighters.length === 0 && this._bombers.length === 0) return;

      // Pass 2: collect strictly sensor-detected, uncloaked hostiles
      for (let i = 0; i < ships.length; i++) {
        const sh = ships[i];
        if (!sh || !sh.alive || sh.team === this.team) continue;
        if (!HB.Targeting.isTargetable(this.team, sh, diplomacy, TARGETABLE_OPTS)) {
          continue;
        }
        if (this.team === 'union' && !this._canUnionDetect(sh, world)) {
          continue;
        }
        this._hostiles.push(sh);
      }

      if (this._fighters.length > 1) this._fighters.sort(compareShipId);
      if (this._bombers.length > 1) this._bombers.sort(compareShipId);
      if (this._hostiles.length > 1) this._hostiles.sort(compareShipId);
    }

    /** Evaluate CAP Anchor Priority Ladder: Player [1] ESCORT > Convoy > Heaviest Warship > Bastion > Centroid. */
    _selectAnchor(world, fleetCtx) {
      const a = this._anchor;
      a.type = 'NONE';
      a.ship = null;
      a.pad = 0;
      a.baseOffset = 0;
      a.innerFree = 600;
      a.outerLeash = 1200;
      a.surfFree = 0;
      a.surfLeash = 0;
      a.px = 0;
      a.py = 0;
      a.pvx = 0;
      a.pvy = 0;
      a.fallbackAngle = 0;

      const fighters = this._fighters;
      const allies = this._allies;
      const rawOrder = (fleetCtx && fleetCtx.fleetOrder) || (world && world.fleetOrder) || 'engage';
      const isEscortOrder = rawOrder === 'escort' || rawOrder === 'follow';

      // Priority 1: Player ship under [1] ESCORT
      const player = (fleetCtx && fleetCtx.player) || (world && world.player) || null;
      const isHumanPlayerTeam = Boolean(
        player && player.alive && player.team === this.team && player.isPlayer
      );
      const isHumanOffensiveOrder = Boolean(
        isHumanPlayerTeam && (rawOrder === 'attack' || rawOrder === 'focus')
      );
      if (player && player.alive && player.team === this.team && isEscortOrder) {
        let hasEscortFighter = false;
        for (let i = 0; i < fighters.length; i++) {
          if (fighters[i] !== player) {
            hasEscortFighter = true;
            break;
          }
        }
        if (hasEscortFighter) {
          a.type = 'PLAYER';
          a.ship = player;
          a.pad = getShipPad(player);
          a.baseOffset = 450;
          a.innerFree = 520;
          a.outerLeash = 1100;
          a.surfFree = 650;
          a.surfLeash = 1100;
          a.px = player.body.x;
          a.py = player.body.y;
          a.pvx = player.body.vx || 0;
          a.pvy = player.body.vy || 0;
          const spd = Math.hypot(a.pvx, a.pvy);
          a.fallbackAngle = spd > 40 ? Math.atan2(a.pvy, a.pvx) : player.body.angle;
          return a;
        }
      }

      // Priority 2: Active Convoy Freighters owned by this team (bypassed when human explicitly orders [2] ATTACK / [3] FOCUS)
      const convoy = world && world.convoy;
      if (!isHumanOffensiveOrder && convoy && convoy.active && Array.isArray(convoy.freighters)) {
        let cx = 0;
        let cy = 0;
        let cvx = 0;
        let cvy = 0;
        let fCount = 0;
        for (let i = 0; i < convoy.freighters.length; i++) {
          const fr = convoy.freighters[i];
          if (fr && fr.alive && fr.team === this.team && fr.body) {
            cx += fr.body.x;
            cy += fr.body.y;
            cvx += fr.body.vx || 0;
            cvy += fr.body.vy || 0;
            fCount++;
          }
        }
        if (fCount > 0) {
          a.type = 'CONVOY';
          a.ship = null;
          a.pad = 228;
          a.baseOffset = 520;
          a.innerFree = 650;
          a.outerLeash = 1250;
          a.surfFree = 840;
          a.surfLeash = 1250;
          a.px = cx / fCount;
          a.py = cy / fCount;
          a.pvx = cvx / fCount;
          a.pvy = cvy / fCount;
          const spd = Math.hypot(a.pvx, a.pvy);
          if (spd > 20) {
            a.fallbackAngle = Math.atan2(a.pvy, a.pvx);
          } else if (convoy.waypoints && convoy.waypoints.length > 0) {
            const wp = convoy.waypoints[convoy.waypoints.length - 1];
            a.fallbackAngle = Math.atan2(wp.y - a.py, wp.x - a.px);
          }
          return a;
        }
      }

      // Priority 3: Heaviest living friendly warship (Cruiser > Destroyer > Frigate > Corvette)
      // Bypassed when human explicitly orders [2] ATTACK / [3] FOCUS so allies actually break leash and sweep/focus!
      let bestWarship = null;
      let bestRank = 0;
      let bestHullFrac = -1;
      if (!isHumanOffensiveOrder) {
        for (let i = 0; i < allies.length; i++) {
          const sh = allies[i];
          if (!sh || !sh.alive || sh.isOrbitalBase || sh.isFreighter) continue;
          const cls = sh.def ? sh.def.shipClass : '';
          const rank = WARSHIP_CLASS_RANK[cls] || 0;
          if (rank <= 0) continue;
          const hullFrac = sh.hull / Math.max(1, sh.maxHull);
          if (
            rank > bestRank ||
            (rank === bestRank && hullFrac > bestHullFrac + 1e-6) ||
            (rank === bestRank && Math.abs(hullFrac - bestHullFrac) <= 1e-6 && compareShipId(sh, bestWarship) < 0)
          ) {
            bestRank = rank;
            bestHullFrac = hullFrac;
            bestWarship = sh;
          }
        }
      }
      if (bestWarship) {
        a.type = 'WARSHIP';
        a.ship = bestWarship;
        a.pad = getShipPad(bestWarship);
        a.baseOffset = bestRank >= 3 ? 720 : 680;
        a.innerFree = 720;
        a.outerLeash = 1200;
        a.surfFree = 840;
        a.surfLeash = 1160;
        a.px = bestWarship.body.x;
        a.py = bestWarship.body.y;
        a.pvx = bestWarship.body.vx || 0;
        a.pvy = bestWarship.body.vy || 0;
        const spd = Math.hypot(a.pvx, a.pvy);
        a.fallbackAngle = spd > 40 ? Math.atan2(a.pvy, a.pvx) : bestWarship.body.angle;
        return a;
      }

      // Priority 4: Friendly Bastion / Union Platform / armed Orbital Base
      let bastion = null;
      if (!isHumanOffensiveOrder) {
        if (world && world.siege && world.siege.bastion && world.siege.bastion.alive && world.siege.bastion.team === this.team) {
          bastion = world.siege.bastion;
        } else if (world && world.unionPlatform && world.unionPlatform.alive && world.unionPlatform.team === this.team) {
          bastion = world.unionPlatform;
        } else {
          for (let i = 0; i < allies.length; i++) {
            const sh = allies[i];
            if (sh && sh.alive && sh.isOrbitalBase && sh.weapons && sh.weapons.length > 0) {
              if (!bastion || compareShipId(sh, bastion) < 0) bastion = sh;
            }
          }
        }
      }
      if (bastion) {
        a.type = 'BASTION';
        a.ship = bastion;
        a.pad = getShipPad(bastion);
        a.baseOffset = 680;
        a.innerFree = 650;
        a.outerLeash = 1300;
        a.surfFree = 800;
        a.surfLeash = 1300;
        a.px = bastion.body.x;
        a.py = bastion.body.y;
        a.pvx = bastion.body.vx || 0;
        a.pvy = bastion.body.vy || 0;
        a.fallbackAngle = bastion.body.angle || 0;
        return a;
      }

      // Priority 5: Pure-Fighter Flight Centroid (requires >= 2 Fighters; 1v1 solo stays NONE)
      if (fighters.length >= 2) {
        let sx = 0;
        let sy = 0;
        let svx = 0;
        let svy = 0;
        for (let i = 0; i < fighters.length; i++) {
          const f = fighters[i];
          sx += f.body.x;
          sy += f.body.y;
          svx += f.body.vx || 0;
          svy += f.body.vy || 0;
        }
        const invN = 1 / fighters.length;
        a.type = 'CENTROID';
        a.ship = null;
        a.pad = 0;
        a.baseOffset = 0;
        a.innerFree = 850;
        a.outerLeash = 1300;
        a.surfFree = 0;
        a.surfLeash = 0;
        a.px = sx * invN;
        a.py = sy * invN;
        a.pvx = svx * invN;
        a.pvy = svy * invN;
        const spd = Math.hypot(a.pvx, a.pvy);
        a.fallbackAngle = spd > 40 ? Math.atan2(a.pvy, a.pvx) : fighters[0].body.angle;
      }

      return a;
    }

    /** Project smoothed threat axis from protectee toward dominant hostile approach vector. */
    _computeThreatAxis() {
      const a = this._anchor;
      const hostiles = this._hostiles;
      let sumX = 0;
      let sumY = 0;

      if (hostiles.length > 0 && a.type !== 'CENTROID' && a.type !== 'NONE') {
        const outerGate = a.surfLeash > 0 ? a.surfLeash + 150 : 99999;
        for (let i = 0; i < hostiles.length; i++) {
          const h = hostiles[i];
          const dx = h.body.x - a.px;
          const dy = h.body.y - a.py;
          const d = Math.hypot(dx, dy);
          if (d < 1) continue;
          const dSurf = Math.max(0, d - a.pad);
          // Downweight distant kiters far beyond defense perimeter so decoys cannot skew the CAP screen
          const perimeterMult = dSurf > outerGate ? 0.22 : 1.0;
          const w = (classThreatMult(h) * perimeterMult) / Math.max(400, d);
          sumX += (dx / d) * w;
          sumY += (dy / d) * w;
        }
      }

      let rawX;
      let rawY;
      const mag = Math.hypot(sumX, sumY);
      if (mag > 1e-6) {
        rawX = sumX / mag;
        rawY = sumY / mag;
      } else {
        rawX = Math.cos(a.fallbackAngle);
        rawY = Math.sin(a.fallbackAngle);
      }

      if (!this._hasThreatAxis) {
        this._threatAxisX = rawX;
        this._threatAxisY = rawY;
        this._hasThreatAxis = true;
      } else {
        const sx = this._threatAxisX * 0.65 + rawX * 0.35;
        const sy = this._threatAxisY * 0.65 + rawY * 0.35;
        const sm = Math.hypot(sx, sy);
        if (sm > 1e-6) {
          this._threatAxisX = sx / sm;
          this._threatAxisY = sy / sm;
        } else {
          this._threatAxisX = rawX;
          this._threatAxisY = rawY;
        }
      }

      const offsetDist = a.type === 'CENTROID' || a.type === 'NONE' ? 0 : a.pad + a.baseOffset;
      a.offsetX = this._threatAxisX * offsetDist;
      a.offsetY = this._threatAxisY * offsetDist;
      a.x = a.px + a.offsetX;
      a.y = a.py + a.offsetY;
    }

    /** Hard Anti-Kite target eligibility & drop predicate relative to defended protectee. */
    _isHostileLeashEligible(h, prevTargetId) {
      const a = this._anchor;
      if (a.type === 'CENTROID' || a.type === 'NONE' || a.surfLeash <= 0) return true;
      const dx = h.body.x - a.px;
      const dy = h.body.y - a.py;
      const d = Math.hypot(dx, dy);
      const dSurf = Math.max(0, d - a.pad);
      if (d <= 1) return true;
      const ux = dx / d;
      const uy = dy / d;
      const hOwnOutSpd = (h.body.vx || 0) * ux + (h.body.vy || 0) * uy;
      const relOutSpd = ((h.body.vx || 0) - a.pvx) * ux + ((h.body.vy || 0) - a.pvy) * uy;
      // Drop retreating or stationary kiters strictly before surfLeash so decoys break off immediately (< 0.30s)
      if ((relOutSpd > 15 || hOwnOutSpd > 15) && dSurf > a.surfLeash - 100) return false;
      if (dSurf > a.surfLeash) return false;
      void prevTargetId;
      return true;
    }

    /** Stable 2-ship element (Section) & 3-ship Vic pairing with casualty promotion. */
    _updateElements() {
      const fighters = this._fighters;
      this._releaseElementArrays();
      this._unattached.length = 0;
      this._livingFighterIds.clear();

      for (let i = 0; i < fighters.length; i++) {
        const f = fighters[i];
        this._livingFighterIds.add(f.id);
        const st = this._getOrCreateState(f.id);
        if (st.elementId >= 0) {
          let arr = this._elementMembers.get(st.elementId);
          if (!arr) {
            arr = this._acquireElementArray();
            this._elementMembers.set(st.elementId, arr);
          }
          arr.push(f);
        } else {
          this._unattached.push(f);
        }
      }

      // Prune broken 1-ship elements and promote casualties in surviving 2-ship / 3-ship elements
      const singleIds = this._singleIds;
      singleIds.length = 0;
      for (const [elId, arr] of this._elementMembers) {
        if (arr.length <= 1) {
          for (let i = 0; i < arr.length; i++) {
            const st = this._getOrCreateState(arr[i].id);
            st.elementId = -1;
            st.elementRole = 'SOLO';
            this._unattached.push(arr[i]);
          }
          singleIds.push(elId);
        } else if (arr.length === 2) {
          const st0 = this._getOrCreateState(arr[0].id);
          const st1 = this._getOrCreateState(arr[1].id);
          let lead = arr[0];
          let wing = arr[1];
          if (st1.elementRole === 'LEAD' || (st0.elementRole !== 'LEAD' && st1.elementRole === 'VIC_PORT')) {
            lead = arr[1];
            wing = arr[0];
          }
          arr[0] = lead;
          arr[1] = wing;
          this._getOrCreateState(lead.id).elementRole = 'LEAD';
          const wSt = this._getOrCreateState(wing.id);
          wSt.elementRole = 'WINGMAN';
          wSt.sideSign = elId % 2 === 0 ? 1 : -1;
        } else if (arr.length === 3) {
          // Ensure LEAD is index 0, VIC_PORT index 1, VIC_STBD index 2
          let leadIdx = -1;
          for (let i = 0; i < 3; i++) {
            if (this._getOrCreateState(arr[i].id).elementRole === 'LEAD') {
              leadIdx = i;
              break;
            }
          }
          if (leadIdx < 0) leadIdx = 0;
          if (leadIdx !== 0) {
            const tmp = arr[0];
            arr[0] = arr[leadIdx];
            arr[leadIdx] = tmp;
          }
          this._getOrCreateState(arr[0].id).elementRole = 'LEAD';
          const stP = this._getOrCreateState(arr[1].id);
          stP.elementRole = 'VIC_PORT';
          stP.sideSign = -1;
          const stS = this._getOrCreateState(arr[2].id);
          stS.elementRole = 'VIC_STBD';
          stS.sideSign = 1;
        }
      }
      for (let i = 0; i < singleIds.length; i++) {
        const arr = this._elementMembers.get(singleIds[i]);
        if (arr) {
          arr.length = 0;
          this._elementPool.push(arr);
          this._elementMembers.delete(singleIds[i]);
        }
      }

      // If reinforcement arrives while a 3-ship Vic exists, split VIC_STBD off into a clean 2-ship pair
      if (this._unattached.length >= 1) {
        for (const [elId, arr] of this._elementMembers) {
          if (arr.length === 3 && this._unattached.length >= 1) {
            const splitShip = arr.pop();
            const splitSt = this._getOrCreateState(splitShip.id);
            splitSt.elementId = -1;
            splitSt.elementRole = 'SOLO';
            this._unattached.push(splitShip);
            const remWingSt = this._getOrCreateState(arr[1].id);
            remWingSt.elementRole = 'WINGMAN';
            remWingSt.sideSign = elId % 2 === 0 ? 1 : -1;
          }
        }
      }

      // Greedy proximity pairing of unattached Fighters (canonical id order)
      if (this._unattached.length > 1) {
        this._unattached.sort(compareShipId);
      }
      while (this._unattached.length >= 2) {
        const lead = this._unattached.shift();
        let bestIdx = 0;
        let bestDist = Infinity;
        for (let i = 0; i < this._unattached.length; i++) {
          const cand = this._unattached[i];
          const d = Math.hypot(cand.body.x - lead.body.x, cand.body.y - lead.body.y);
          if (d < bestDist - 1e-6) {
            bestDist = d;
            bestIdx = i;
          }
        }
        const wing = this._unattached.splice(bestIdx, 1)[0];
        const elId = this._nextElementId++;
        const arr = this._acquireElementArray();
        arr.push(lead, wing);
        this._elementMembers.set(elId, arr);

        const lSt = this._getOrCreateState(lead.id);
        lSt.elementId = elId;
        lSt.elementRole = 'LEAD';
        lSt.sideSign = 0;

        const wSt = this._getOrCreateState(wing.id);
        wSt.elementId = elId;
        wSt.elementRole = 'WINGMAN';
        wSt.sideSign = elId % 2 === 0 ? 1 : -1;
      }

      // Odd-count handling: attach lone Fighter to nearest 2-ship section to form a 3-ship Vic
      if (this._unattached.length === 1) {
        const lone = this._unattached.pop();
        let bestElId = -1;
        let bestArr = null;
        let bestDist = Infinity;
        for (const [elId, arr] of this._elementMembers) {
          if (arr.length !== 2) continue;
          const lead = arr[0];
          const d = Math.hypot(lead.body.x - lone.body.x, lead.body.y - lone.body.y);
          if (d < bestDist - 1e-6 || (Math.abs(d - bestDist) <= 1e-6 && elId < bestElId)) {
            bestDist = d;
            bestElId = elId;
            bestArr = arr;
          }
        }
        if (bestArr) {
          bestArr.push(lone);
          const portSt = this._getOrCreateState(bestArr[1].id);
          portSt.elementRole = 'VIC_PORT';
          portSt.sideSign = -1;

          const stbdSt = this._getOrCreateState(lone.id);
          stbdSt.elementId = bestElId;
          stbdSt.elementRole = 'VIC_STBD';
          stbdSt.sideSign = 1;
        } else {
          const soloSt = this._getOrCreateState(lone.id);
          soloSt.elementId = -1;
          soloSt.elementRole = 'SOLO';
          soloSt.sideSign = 0;
        }
      }

      // Populate directive element links & wingman cruise slots
      for (let i = 0; i < fighters.length; i++) {
        const f = fighters[i];
        const st = this._getOrCreateState(f.id);
        const dir = this._getOrCreateDirective(f.id);
        dir.elementId = st.elementId;
        dir.elementRole = st.elementRole;
        dir.wingmate = null;
        dir.wingmate2 = null;
        dir.formationLocalX = 0;
        dir.formationLocalY = 0;
        dir.formationWorldX = f.body.x;
        dir.formationWorldY = f.body.y;

        if (st.elementId >= 0) {
          const members = this._elementMembers.get(st.elementId);
          if (members && members.length >= 2) {
            if (st.elementRole === 'LEAD') {
              dir.wingmate = members[1];
              dir.wingmate2 = members.length >= 3 ? members[2] : null;
            } else {
              const lead = members[0];
              dir.wingmate = lead;
              dir.formationLocalX = -25;
              dir.formationLocalY = st.sideSign * 165;
              const lSpd = lead.body.getSpeed();
              const refAng = lSpd >= 60 ? Math.atan2(lead.body.vy, lead.body.vx) : lead.body.angle;
              const cosR = Math.cos(refAng);
              const sinR = Math.sin(refAng);
              dir.formationWorldX = lead.body.x + dir.formationLocalX * cosR - dir.formationLocalY * sinR;
              dir.formationWorldY = lead.body.y + dir.formationLocalX * sinR + dir.formationLocalY * cosR;
            }
          }
        }
      }
    }

    /** Compute Clear-My-Six tail-threat scores and dispatch/maintain peels with hysteresis. */
    _updatePeels(dtElapsed, world, fleetCtx) {
      const fighters = this._fighters;
      const eligible = this._eligibleHostiles;
      const a = this._anchor;

      this._tailThreatHostile.clear();
      this._tailThreatScore.clear();
      this._peeledHostiles.clear();
      this._peelQueue.length = 0;

      // Under explicit human [3] FOCUS with a living eligible lockedTarget, commit the flight to the target
      // rather than diverting wingmen into voluntary peels.
      const rawOrder = (fleetCtx && fleetCtx.fleetOrder) || (world && world.fleetOrder) || 'engage';
      const player = (fleetCtx && fleetCtx.player) || (world && world.player) || null;
      const hasHumanPlayer = Boolean(
        this.team === 'player' && player && player.alive && player.isPlayer
      );
      const lockedTarget = hasHumanPlayer ? fleetCtx && fleetCtx.lockedTarget : null;
      if (
        hasHumanPlayer &&
        rawOrder === 'focus' &&
        lockedTarget &&
        lockedTarget.alive &&
        this._isHostileInList(lockedTarget, eligible)
      ) {
        for (let i = 0; i < fighters.length; i++) {
          const f = fighters[i];
          const dir = this._getOrCreateDirective(f.id);
          const st = this._getOrCreateState(f.id);
          dir.focusThreatCount = 0;
          dir.tailThreat = null;
          dir.hasActivePeeler = false;
          dir.peelTarget = null;
          dir.peelProtectee = null;
          dir.peelUrgency = 0;
          st.peelTargetId = null;
          st.peelProtecteeId = null;
          st.peelHoldTimer = 0;
          st.peelBreakCount = 0;
        }
        return;
      }

      // 1. Score genuine tail threats & double-team pressure against each friendly Fighter (Section 3.2 formula)
      for (let i = 0; i < fighters.length; i++) {
        const f = fighters[i];
        const fDir = this._getOrCreateDirective(f.id);
        const fHullFrac = f.hull / Math.max(1, f.maxHull);
        let bestH = null;
        let bestScore = 0;
        let focusCnt = 0;
        for (let j = 0; j < eligible.length; j++) {
          const h = eligible[j];
          const dx = f.body.x - h.body.x;
          const dy = f.body.y - h.body.y;
          const dSq = dx * dx + dy * dy;
          if (dSq > 490000) continue; // 700m
          const dHF = Math.sqrt(dSq);
          const angHtoF = Math.atan2(dy, dx);
          const aimErr = Math.abs(HB.Math.angleDelta(h.body.angle, angHtoF));
          if (aimErr < 0.62) focusCnt++;
          if (dHF > 650 || aimErr >= 0.55) continue;
          const invD = 1 / Math.max(1, dHF);
          const ux = dx * invD;
          const uy = dy * invD;
          const closingSpd = ((h.body.vx || 0) - (f.body.vx || 0)) * ux + ((h.body.vy || 0) - (f.body.vy || 0)) * uy;
          const angFtoH = Math.atan2(-dy, -dx);
          const onSix = Math.abs(HB.Math.angleDelta(f.body.angle, angFtoH)) > 1.35;
          if (!onSix && closingSpd <= -40) continue;
          const hullStress = fHullFrac < 0.55 ? 0.25 : 0.0;
          const score =
            (1 - dHF / 650) * 0.55 +
            (1 - aimErr / 0.55) * 0.35 +
            (onSix ? 0.30 : 0.0) +
            hullStress;
          // Dispatch peels on genuine six-o'clock tails, wounded wingmen, or close-in furball pressure (latency <= 0.45s)
          const genuineTail =
            (onSix && score >= 0.42) ||
            (fHullFrac < 0.48 && score >= 0.56) ||
            (a.type === 'CENTROID' && score >= 0.58);
          if (genuineTail && score > bestScore) {
            bestScore = score;
            bestH = h;
          }
        }
        fDir.focusThreatCount = focusCnt;
        fDir.tailThreat = bestH;
        fDir.hasActivePeeler = false;
        if (bestH) {
          this._tailThreatHostile.set(f.id, bestH);
          this._tailThreatScore.set(f.id, bestScore);
          this._peelQueue.push(f);
        }
      }

      // 2. Validate & tick existing peel commits (2.50s hysteresis with clean break-off overrides)
      for (let i = 0; i < fighters.length; i++) {
        const f = fighters[i];
        const st = this._getOrCreateState(f.id);
        const dir = this._getOrCreateDirective(f.id);
        dir.peelTarget = null;
        dir.peelProtectee = null;
        dir.peelUrgency = 0;

        if (st.peelHoldTimer > 0) {
          st.peelHoldTimer = Math.max(0, st.peelHoldTimer - dtElapsed);
        }

        if (!st.peelTargetId) continue;

        const h = this._shipById.get(st.peelTargetId) || null;
        const prot = st.peelProtecteeId ? this._shipById.get(st.peelProtecteeId) || null : null;
        let valid = Boolean(
          h &&
            h.alive &&
            prot &&
            prot.alive &&
            this._isHostileInList(h, eligible) &&
            this._isHostileLeashEligible(h, st.peelTargetId)
        );
        if (valid) {
          const dHP = Math.hypot(prot.body.x - h.body.x, prot.body.y - h.body.y);
          const maxHoldD =
            prot === a.ship && (a.type === 'PLAYER' || a.type === 'WARSHIP')
              ? a.pad + 920
              : 880;
          if (dHP > maxHoldD) {
            valid = false;
          } else {
            const angHtoP = Math.atan2(prot.body.y - h.body.y, prot.body.x - h.body.x);
            const aimErr = Math.abs(HB.Math.angleDelta(h.body.angle, angHtoP));
            if (aimErr > 0.95) {
              st.peelBreakCount++;
              if (st.peelBreakCount >= 2) valid = false;
            } else {
              st.peelBreakCount = 0;
            }
          }
        }

        if (valid && (st.peelHoldTimer > 0 || this._tailThreatHostile.get(prot.id) === h)) {
          dir.peelTarget = h;
          dir.peelProtectee = prot;
          dir.peelUrgency = HB.Math.clamp(this._tailThreatScore.get(prot.id) || 0.72, 0.35, 1.0);
          this._peeledHostiles.add(h.id);
          const pDir = this._directives.get(prot.id);
          if (pDir) pDir.hasActivePeeler = true;
        } else {
          st.peelTargetId = null;
          st.peelProtecteeId = null;
          st.peelHoldTimer = 0;
          st.peelBreakCount = 0;
        }
      }

      // Count eligible strike craft for anti-dogpile peel guard when N_f <= N_hs
      let nHostileStrike = 0;
      for (let i = 0; i < eligible.length; i++) {
        const cls = eligible[i].def ? eligible[i].def.shipClass : '';
        if (cls === 'Fighter' || cls === 'Bomber') nHostileStrike++;
      }
      const strictSingleMark = fighters.length <= nHostileStrike && nHostileStrike > 0;

      // 3. Protectee Peel: Player [1] ESCORT or defended Warship close-in attacker peel
      if (a.type === 'PLAYER' && player && player.alive) {
        let bestH = null;
        let bestD = 750;
        for (let i = 0; i < eligible.length; i++) {
          const h = eligible[i];
          const d = Math.hypot(player.body.x - h.body.x, player.body.y - h.body.y);
          if (d > bestD) continue;
          const aimErr = Math.abs(
            HB.Math.angleDelta(h.body.angle, Math.atan2(player.body.y - h.body.y, player.body.x - h.body.x))
          );
          if (aimErr < 0.50) {
            bestD = d;
            bestH = h;
          }
        }
        if (bestH && !this._peeledHostiles.has(bestH.id)) {
          let bestPeeler = null;
          let bestPeelerD = 1200;
          for (let i = 0; i < fighters.length; i++) {
            const f = fighters[i];
            if (f === player) continue;
            const fDir = this._getOrCreateDirective(f.id);
            if (fDir.peelTarget) continue;
            const d = Math.hypot(f.body.x - bestH.body.x, f.body.y - bestH.body.y);
            if (d < bestPeelerD) {
              bestPeelerD = d;
              bestPeeler = f;
            }
          }
          if (bestPeeler) {
            this._assignPeel(bestPeeler, bestH, player, HB.Math.clamp(1 - bestD / 750, 0.5, 1.0));
          }
        }
      } else if (a.type === 'WARSHIP' && a.ship && a.ship.alive) {
        // Peel hostile strike craft breaching < 760m of defended warship's shield rim (1000m AC / 1500m Rocket envelope)
        const prot = a.ship;
        const maxRange = a.pad + 760;
        for (let i = 0; i < eligible.length; i++) {
          const h = eligible[i];
          if (this._peeledHostiles.has(h.id)) continue;
          const hCls = h.def ? h.def.shipClass : '';
          if (hCls !== 'Fighter' && hCls !== 'Bomber') continue;
          const d = Math.hypot(prot.body.x - h.body.x, prot.body.y - h.body.y);
          if (d > maxRange) continue;
          const aimErr = Math.abs(
            HB.Math.angleDelta(h.body.angle, Math.atan2(prot.body.y - h.body.y, prot.body.x - h.body.x))
          );
          if (aimErr > 0.65) continue;
          let bestPeeler = null;
          let bestPeelerD = 1050;
          for (let j = 0; j < fighters.length; j++) {
            const f = fighters[j];
            const fDir = this._getOrCreateDirective(f.id);
            if (fDir.peelTarget) continue;
            const fSt = this._getOrCreateState(f.id);
            if (fSt.lastTargetId && fSt.lastTargetId !== h.id) {
              const cur = this._shipById.get(fSt.lastTargetId);
              if (cur && cur.alive) {
                const curDistProt = Math.hypot(cur.body.x - prot.body.x, cur.body.y - prot.body.y);
                if (
                  curDistProt < d + 180 ||
                  (cur.hull / Math.max(1, cur.maxHull) < 0.55 && Math.hypot(cur.body.x - f.body.x, cur.body.y - f.body.y) < 520)
                ) {
                  continue;
                }
              }
            }
            const df = Math.hypot(f.body.x - h.body.x, f.body.y - h.body.y);
            if (df < bestPeelerD) {
              bestPeelerD = df;
              bestPeeler = f;
            }
          }
          if (bestPeeler) {
            this._assignPeel(bestPeeler, h, prot, HB.Math.clamp(1 - Math.max(0, d - a.pad) / 760, 0.55, 1.0));
          }
        }
      }

      // 4. Section-mate Clear-My-Six peels (highest urgency first, canonical tie-break)
      if (this._peelQueue.length > 1) {
        this._peelQueue.sort(this._peelSortFn);
      }

      for (let i = 0; i < this._peelQueue.length; i++) {
        const victim = this._peelQueue[i];
        const threatH = this._tailThreatHostile.get(victim.id);
        const vScore = this._tailThreatScore.get(victim.id) || 0;
        if (!threatH || vScore < 0.42) continue;
        if (strictSingleMark && this._peeledHostiles.has(threatH.id)) continue;

        const vDir = this._getOrCreateDirective(victim.id);
        const chosenPeeler = this._pickSectionPeeler(victim, vDir, threatH, vScore);
        if (chosenPeeler) {
          this._assignPeel(chosenPeeler, threatH, victim, HB.Math.clamp(vScore, 0, 1));
        }
      }
    }

    _isHostileInList(h, list) {
      for (let i = 0; i < list.length; i++) {
        if (list[i] === h) return true;
      }
      return false;
    }

    _canPeelFor(cand, victim, threatH, vScore, maxDist) {
      if (!cand || !cand.alive || cand === victim) return false;
      const cDir = this._getOrCreateDirective(cand.id);
      if (cDir.peelTarget) return false;
      // Don't rip a Fighter off finishing a critically wounded enemy (< 48% hull) right in front of it
      const cSt = this._getOrCreateState(cand.id);
      if (cSt.lastTargetId && cSt.lastTargetId !== threatH.id) {
        const curTgt = this._shipById.get(cSt.lastTargetId);
        if (curTgt && curTgt.alive) {
          const dCur = Math.hypot(curTgt.body.x - cand.body.x, curTgt.body.y - cand.body.y);
          if (dCur < 480 && curTgt.hull / Math.max(1, curTgt.maxHull) < 0.48) {
            return false;
          }
        }
      }
      const d = Math.hypot(cand.body.x - threatH.body.x, cand.body.y - threatH.body.y);
      if (d > maxDist) return false;
      const cScore = this._tailThreatScore.get(cand.id) || 0;
      if (cScore < vScore - 0.15) return true;
      // Mutual-tail tie-break: higher hull% peels for lower hull%, tie-break canonical id
      if (Math.abs(cScore - vScore) <= 0.15) {
        const cHull = cand.hull / Math.max(1, cand.maxHull);
        const vHull = victim.hull / Math.max(1, victim.maxHull);
        if (cHull > vHull + 1e-4) return true;
        if (Math.abs(cHull - vHull) <= 1e-4 && compareShipId(cand, victim) < 0) return true;
      }
      return false;
    }

    _pickSectionPeeler(victim, vDir, threatH, vScore) {
      const isFurball = this._anchor && this._anchor.type === 'CENTROID';
      const secReach = isFurball ? 760 : 700;
      let best = null;
      let bestD = secReach;
      const m1 = vDir.wingmate;
      const m2 = vDir.wingmate2;
      if (m1 && this._canPeelFor(m1, victim, threatH, vScore, secReach)) {
        const d = Math.hypot(m1.body.x - threatH.body.x, m1.body.y - threatH.body.y);
        if (d < bestD) {
          bestD = d;
          best = m1;
        }
      }
      if (m2 && this._canPeelFor(m2, victim, threatH, vScore, secReach)) {
        const d = Math.hypot(m2.body.x - threatH.body.x, m2.body.y - threatH.body.y);
        if (d < bestD) {
          bestD = d;
          best = m2;
        }
      }
      // If victim is VIC_PORT or VIC_STBD, also check sibling wingman in the 3-ship Vic
      if (!best && vDir.elementId >= 0) {
        const members = this._elementMembers.get(vDir.elementId);
        if (members && members.length > 2) {
          for (let i = 0; i < members.length; i++) {
            const m = members[i];
            if (m === victim || m === m1 || m === m2) continue;
            if (this._canPeelFor(m, victim, threatH, vScore, secReach)) {
              const d = Math.hypot(m.body.x - threatH.body.x, m.body.y - threatH.body.y);
              if (d < bestD) {
                bestD = d;
                best = m;
              }
            }
          }
        }
      }
      // Cross-section snap-peel: if wingmate is busy/far, allow any nearby friendly Fighter
      // already roughly facing the tail threat to immediately punish the tunnel-visioned attacker!
      if (!best) {
        let oppD = isFurball ? 600 : 560;
        const fighters = this._fighters;
        for (let i = 0; i < fighters.length; i++) {
          const cand = fighters[i];
          if (cand === victim || cand === m1 || cand === m2) continue;
          if (!this._canPeelFor(cand, victim, threatH, vScore, oppD)) continue;
          const dx = threatH.body.x - cand.body.x;
          const dy = threatH.body.y - cand.body.y;
          const d = Math.hypot(dx, dy);
          if (d >= oppD) continue;
          const noseErr = Math.abs(HB.Math.angleDelta(cand.body.angle, Math.atan2(dy, dx)));
          if (noseErr > 1.15) continue;
          oppD = d;
          best = cand;
        }
      }
      return best;
    }

    _assignPeel(peeler, threatH, protectee, urgency) {
      const st = this._getOrCreateState(peeler.id);
      const dir = this._getOrCreateDirective(peeler.id);
      st.peelTargetId = threatH.id;
      st.peelProtecteeId = protectee.id;
      st.peelHoldTimer = 2.40;
      st.peelBreakCount = 0;
      dir.peelTarget = threatH;
      dir.peelProtectee = protectee;
      dir.peelUrgency = urgency;
      this._peeledHostiles.add(threatH.id);
      const pDir = this._directives.get(protectee.id);
      if (pDir) pDir.hasActivePeeler = true;
    }

    _getMaxAttackers(h, nFighters, nHostileStrike, hasHumanPlayer, lockedTarget, isFocusOrder, hasDefendAsset, anchor) {
      if (isFocusOrder && h === lockedTarget) {
        return Math.max(4, nFighters);
      }
      const cls = h.def ? h.def.shipClass : '';
      const hHullFrac = h.hull / Math.max(1, h.maxHull);
      let cap;
      if (cls === 'Fighter') {
        if (hasDefendAsset && anchor) {
          const dSurf = Math.max(0, Math.hypot(h.body.x - anchor.px, h.body.y - anchor.py) - anchor.pad);
          // Defending a Warship/Convoy: allow 2v1 pincer focus-fire on raiders breaching the inner killzone or already wounded
          cap = dSurf < 820 || hHullFrac < 0.65 ? 2 : 1;
        } else {
          // Pure Fighter furball: strict anti-dogpile except executing critically crippled (<16% hull) targets
          cap = nFighters <= nHostileStrike ? (hHullFrac < 0.16 ? 2 : 1) : 2;
        }
      } else if (cls === 'Bomber') {
        cap = 2;
      } else {
        cap = 3;
      }
      if (hasHumanPlayer && h === lockedTarget) {
        const maxBoosted = cls === 'Fighter' ? 2 : 3;
        cap = Math.min(maxBoosted, cap + 1);
      }
      return cap;
    }

    _recordAssignment(fighter, dir, st, target, hasHumanPlayer, lockedTarget, isFocusOrder) {
      dir.assignedTarget = target;
      dir.focusWeight =
        isFocusOrder && target === lockedTarget
          ? 1.85
          : hasHumanPlayer && target === lockedTarget
            ? 1.35
            : 1.0;
      if (target) {
        if (st.lastTargetId !== target.id) {
          st.lastTargetId = target.id;
          st.targetHoldTimer = 2.10;
        }
        const c = (this._attackerCounts.get(target.id) || 0) + 1;
        this._attackerCounts.set(target.id, c);
        if (c === 1) this._hostileAttackerA.set(target.id, fighter);
        else if (c === 2) this._hostileAttackerB.set(target.id, fighter);
      } else {
        st.lastTargetId = null;
        st.targetHoldTimer = 0;
      }
    }

    _scoreAssignmentEdge(f, st, h, a, hasDefendAsset, hasHumanPlayer, lockedTarget, outnumbering, isFocusOrder) {
      const dxFH = h.body.x - f.body.x;
      const dyFH = h.body.y - f.body.y;
      const dShipToH = Math.hypot(dxFH, dyFH);
      let cost = dShipToH;
      if (hasDefendAsset) {
        const dAnchorToH = Math.hypot(h.body.x - a.px, h.body.y - a.py);
        cost = dShipToH * 0.45 + dAnchorToH * 0.55;
        // Strongly prioritize raiders closing inside 820m of protectee surface (1000m AC / 1500m Rocket envelope)
        const dSurfH = Math.max(0, dAnchorToH - a.pad);
        if (dSurfH < 820) {
          cost *= 0.48 + 0.52 * (dSurfH / 820);
        }
      }

      // Geometry & flank advantage: strongly reward targets already ahead of our nose and showing their flank/rear!
      if (dShipToH > 1) {
        const angFtoH = Math.atan2(dyFH, dxFH);
        const myTurnErr = Math.abs(HB.Math.angleDelta(f.body.angle, angFtoH));
        cost *= 1.0 + 0.34 * (myTurnErr / Math.PI);
        const hFacingUsErr = Math.abs(HB.Math.angleDelta(h.body.angle, HB.Math.normalizeAngle(angFtoH + Math.PI)));
        if (hFacingUsErr > 1.15) {
          cost *= 0.74; // Punish hostiles showing flank/rear while engaged with someone else!
        }
      }

      const hClass = h.def ? h.def.shipClass : '';
      if (hClass === 'Bomber' && hasDefendAsset) cost *= 0.72;
      else if (hClass === 'Fighter') cost *= 0.85;
      else if (hClass === 'Corvette') cost *= 1.15;
      else if (hClass === 'Frigate' || hClass === 'Destroyer' || hClass === 'Cruiser' || h.isSiegeBastion) {
        cost *= 1.35;
      }

      // Focus-fire kill snowball: finish off wounded enemies
      const hHullFrac = h.hull / Math.max(1, h.maxHull);
      if (outnumbering) {
        if (hHullFrac < 0.80) cost *= 0.48 + 0.42 * (hHullFrac / 0.80);
      } else if (hHullFrac < 0.65) {
        cost *= 0.52 + 0.38 * (hHullFrac / 0.65);
      }
      if (h.hasQuadShields && !h.shieldActive) cost *= 0.88;

      if (isFocusOrder && h === lockedTarget) {
        cost *= 0.12;
      } else if (hasHumanPlayer && h === lockedTarget) {
        cost *= a.type === 'PLAYER' ? 0.78 : 0.65;
      }

      if (h.id === st.lastTargetId && (!isFocusOrder || h === lockedTarget)) {
        if (hasDefendAsset) {
          cost *= st.targetHoldTimer > 0 ? 0.50 : 0.64;
        } else if (dShipToH < 720) {
          // Strong close-dogfight commitment prevents 3-cycle bipartite target thrashing mid-kill
          cost *= st.targetHoldTimer > 0 ? 0.46 : 0.60;
        } else {
          cost *= st.targetHoldTimer > 0 ? 0.72 : 0.84;
        }
      }

      return cost;
    }

    /** Zero-allocation recursive helper for exact minimum-total-cost bipartite matching. */
    _dfsExactBipartite(fi, acc, nU, nH, nFree, costMat) {
      if (acc >= this._bpBestSum - 1e-6) return;
      const curChoice = this._bpCurChoice;
      if (fi === nU) {
        this._bpBestSum = acc;
        const bestChoice = this._bpBestChoice;
        for (let i = 0; i < nU; i++) bestChoice[i] = curChoice[i];
        return;
      }
      const freeH = this._bpFreeH;
      const usedH = this._bpUsedH;
      const row = fi * nH;
      for (let k = 0; k < nFree; k++) {
        if (usedH[k]) continue;
        const j = freeH[k];
        usedH[k] = 1;
        curChoice[fi] = j;
        this._dfsExactBipartite(fi + 1, acc + costMat[row + j], nU, nH, nFree, costMat);
        usedH[k] = 0;
      }
    }

    /** Exact zero-alloc minimum-total-cost bipartite matching for small flights (<=5 fighters vs <=8 free hostiles). */
    _solveExactBipartite(nU, nH, nFree, costMat) {
      const usedH = this._bpUsedH;
      for (let k = 0; k < nFree; k++) usedH[k] = 0;
      this._bpBestSum = Infinity;
      this._dfsExactBipartite(0, 0, nU, nH, nFree, costMat);
      return this._bpBestSum < Infinity;
    }

    /** Capacity-constrained anti-dogpile zero-alloc global optimal target sorting & +/-45 deg 2v1 bracketing. */
    _assignTargetsAndBrackets(dtElapsed, fleetCtx) {
      const fighters = this._fighters;
      const eligible = this._eligibleHostiles;
      const a = this._anchor;
      const hasDefendAsset = a.type !== 'CENTROID' && a.type !== 'NONE';
      const isPlayerTeam = this.team === 'player';
      const hasHumanPlayer = Boolean(
        isPlayerTeam && fleetCtx && fleetCtx.player && fleetCtx.player.alive && fleetCtx.player.isPlayer
      );
      const rawOrder = (fleetCtx && fleetCtx.fleetOrder) || 'engage';
      const lockedTarget = hasHumanPlayer ? fleetCtx.lockedTarget : null;
      const isFocusOrder = Boolean(
        hasHumanPlayer && rawOrder === 'focus' && lockedTarget && lockedTarget.alive
      );

      this._attackerCounts.clear();
      this._hostileAttackerA.clear();
      this._hostileAttackerB.clear();
      this._unassignedFighters.length = 0;

      // Count leash-eligible hostile strike craft for maxAttackers calculation
      let nHostileStrike = 0;
      for (let i = 0; i < eligible.length; i++) {
        const cls = eligible[i].def ? eligible[i].def.shipClass : '';
        if (cls === 'Fighter' || cls === 'Bomber') nHostileStrike++;
      }
      const nFighters = fighters.length;
      const outnumbering = nFighters > nHostileStrike && nHostileStrike > 0;

      // Tick timers & Pass 1: Lock active peels first
      for (let i = 0; i < fighters.length; i++) {
        const f = fighters[i];
        const st = this._getOrCreateState(f.id);
        const dir = this._getOrCreateDirective(f.id);
        if (st.targetHoldTimer > 0) st.targetHoldTimer = Math.max(0, st.targetHoldTimer - dtElapsed);
        if (st.bracketHoldTimer > 0) st.bracketHoldTimer = Math.max(0, st.bracketHoldTimer - dtElapsed);
        dir.assignedTarget = null;
        dir.bracketSide = 0;
        dir.bracketAngleRad = 0;
        dir.assignedAttackerCount = 0;

        if (dir.peelTarget) {
          this._recordAssignment(f, dir, st, dir.peelTarget, hasHumanPlayer, lockedTarget, isFocusOrder);
        } else {
          this._unassignedFighters.push(f);
        }
      }

      // Pass 2: Explicit [3] FOCUS convergence OR exact minimum-total-cost bipartite matching
      const unassigned = this._unassignedFighters;
      const nU = unassigned.length;
      const nH = eligible.length;
      let focusIdx = -1;
      if (isFocusOrder) {
        for (let j = 0; j < nH; j++) {
          if (eligible[j] === lockedTarget) {
            focusIdx = j;
            break;
          }
        }
      }
      if (nU > 0 && focusIdx >= 0) {
        // Explicit [3] FOCUS: commit all unassigned CAP Fighters onto the player's locked target
        for (let i = 0; i < nU; i++) {
          const f = unassigned[i];
          this._recordAssignment(
            f,
            this._getOrCreateDirective(f.id),
            this._getOrCreateState(f.id),
            lockedTarget,
            hasHumanPlayer,
            lockedTarget,
            true
          );
        }
      } else if (nU > 0 && nH > 0) {
        const needed = nU * nH;
        if (this._costMatrix.length < needed) {
          this._costMatrix = new Float64Array(needed);
        }
        if (this._assignedHostileCaps.length < nH) {
          this._assignedHostileCaps = new Int32Array(nH);
          this._assignedHostileCnts = new Int32Array(nH);
        }
        if (this._fighterDone.length < nU) {
          this._fighterDone = new Uint8Array(nU);
        }
        const costMat = this._costMatrix;
        const hCaps = this._assignedHostileCaps;
        const hCnts = this._assignedHostileCnts;
        const fDone = this._fighterDone;

        let nFree = 0;
        let hasPriorityFocus = false;
        for (let j = 0; j < nH; j++) {
          const h = eligible[j];
          hCaps[j] = this._getMaxAttackers(h, nFighters, nHostileStrike, hasHumanPlayer, lockedTarget, isFocusOrder, hasDefendAsset, a);
          hCnts[j] = this._attackerCounts.get(h.id) || 0;
          if (hCaps[j] >= 2 && (hasDefendAsset || h.hull / Math.max(1, h.maxHull) < 0.16)) {
            hasPriorityFocus = true;
          }
          if (hCnts[j] === 0 && nFree < 16) {
            this._bpFreeH[nFree++] = j;
          }
        }
        for (let i = 0; i < nU; i++) {
          fDone[i] = 0;
          const f = unassigned[i];
          const st = this._getOrCreateState(f.id);
          const row = i * nH;
          for (let j = 0; j < nH; j++) {
            costMat[row + j] = this._scoreAssignmentEdge(
              f,
              st,
              eligible[j],
              a,
              hasDefendAsset,
              hasHumanPlayer,
              lockedTarget,
              outnumbering,
              isFocusOrder
            );
          }
        }

        let remaining = nU;
        // Exact Stage 0 minimum-total-cost assignment when every unassigned fighter should take a distinct free hostile!
        if (!hasPriorityFocus && nU >= 2 && nU <= 5 && nFree >= nU && nFree <= 8) {
          if (this._solveExactBipartite(nU, nH, nFree, costMat)) {
            for (let i = 0; i < nU; i++) {
              const j = this._bpBestChoice[i];
              fDone[i] = 1;
              hCnts[j]++;
              remaining--;
              const f = unassigned[i];
              this._recordAssignment(
                f,
                this._getOrCreateDirective(f.id),
                this._getOrCreateState(f.id),
                eligible[j],
                hasHumanPlayer,
                lockedTarget,
                isFocusOrder
              );
            }
          }
        }

        // Iterative global minimum-edge matching for remaining fighters / 2v1 focus-kill bracketing / overflow
        const startStage = hasPriorityFocus ? 1 : 0;
        for (let stage = startStage; stage < 3 && remaining > 0; stage++) {
          while (remaining > 0) {
            let bestI = -1;
            let bestJ = -1;
            let bestCost = Infinity;
            let bestCnt = Infinity;
            for (let i = 0; i < nU; i++) {
              if (fDone[i]) continue;
              const row = i * nH;
              for (let j = 0; j < nH; j++) {
                const cnt = hCnts[j];
                if (stage === 0) {
                  if (cnt >= 1) continue;
                } else if (stage === 1) {
                  if (cnt >= hCaps[j]) continue;
                }
                const c = costMat[row + j];
                if (stage < 2) {
                  if (c < bestCost - 1e-6) {
                    bestCost = c;
                    bestI = i;
                    bestJ = j;
                  }
                } else if (cnt < bestCnt || (cnt === bestCnt && c < bestCost - 1e-6)) {
                  bestCnt = cnt;
                  bestCost = c;
                  bestI = i;
                  bestJ = j;
                }
              }
            }
            if (bestI < 0) break;
            fDone[bestI] = 1;
            hCnts[bestJ]++;
            remaining--;
            const f = unassigned[bestI];
            const st = this._getOrCreateState(f.id);
            const dir = this._getOrCreateDirective(f.id);
            this._recordAssignment(f, dir, st, eligible[bestJ], hasHumanPlayer, lockedTarget, isFocusOrder);
          }
        }
      }

      // Pass 4: +/- 45 deg 2v1 Bracketing + multi-attacker focus pincer fan + diagnostics count
      for (let i = 0; i < fighters.length; i++) {
        const f = fighters[i];
        const dir = this._getOrCreateDirective(f.id);
        const tgt = dir.peelTarget || dir.assignedTarget;
        if (!tgt) continue;
        dir.assignedAttackerCount = this._attackerCounts.get(tgt.id) || 0;
      }

      for (let j = 0; j < nH; j++) {
        const h = eligible[j];
        const cnt = this._attackerCounts.get(h.id) || 0;
        if (cnt === 2) {
          const fA = this._hostileAttackerA.get(h.id);
          const fB = this._hostileAttackerB.get(h.id);
          if (!fA || !fB) continue;

          const stA = this._getOrCreateState(fA.id);
          const stB = this._getOrCreateState(fB.id);
          const dirA = this._getOrCreateDirective(fA.id);
          const dirB = this._getOrCreateDirective(fB.id);

          if (stA.bracketHoldTimer <= 0 || stA.bracketSide === 0 || stB.bracketSide === 0) {
            const midX = (fA.body.x + fB.body.x) * 0.5;
            const midY = (fA.body.y + fB.body.y) * 0.5;
            const axisAng = Math.atan2(midY - h.body.y, midX - h.body.x);
            const angA = Math.atan2(fA.body.y - h.body.y, fA.body.x - h.body.x);
            const sideA = HB.Math.angleDelta(axisAng, angA) >= 0 ? 1 : -1;
            stA.bracketSide = sideA;
            stB.bracketSide = -sideA;
            stA.bracketHoldTimer = 2.0;
            stB.bracketHoldTimer = 2.0;
          }
          dirA.bracketSide = stA.bracketSide;
          dirA.bracketAngleRad = stA.bracketSide * BRACKET_OFFSET_RAD;
          dirB.bracketSide = stB.bracketSide;
          dirB.bracketAngleRad = stB.bracketSide * BRACKET_OFFSET_RAD;
        } else if (cnt >= 3) {
          // Multi-attacker pincer fan (e.g. 3+ Fighters on [3] FOCUS): spread cleanly across +/- 60 deg
          let k = 0;
          const maxFan = 1.0472; // 60 deg
          for (let i = 0; i < fighters.length; i++) {
            const f = fighters[i];
            const dir = this._getOrCreateDirective(f.id);
            const tgt = dir.peelTarget || dir.assignedTarget;
            if (tgt !== h) continue;
            const frac = cnt > 1 ? (k / (cnt - 1)) * 2 - 1 : 0; // [-1 .. +1]
            const ang = frac * maxFan;
            dir.bracketSide = ang > 0.05 ? 1 : ang < -0.05 ? -1 : 0;
            dir.bracketAngleRad = ang;
            k++;
          }
        }
      }
    }

    /**
     * Slice 5B — Synchronized Multi-Bomber Anti-Capital Strike Waves (`STRIKE_STAGE` -> `STRIKE_GO`).
     * Groups >= 2 alive Bombers against a primary hostile Warship/Bastion, assigns spread pincer
     * bearings to saturate Flak/PD simultaneously, and enforces a strict 3.5s max staging hold.
     */
    _updateBomberStrikeSync(dtElapsed, world, fleetCtx) {
      const bombers = this._bombers;
      if (bombers.length === 0) return;

      // Solo Bomber fast-path: zero wave-sync interference (Bomber 1v1 & 1v1 vs Frigate)
      if (bombers.length === 1) {
        const dir = this._getOrCreateDirective(bombers[0].id);
        resetDirectiveInPlace(dir, this._simTime);
        return;
      }

      // Pick primary capital / bastion strike target (respects player [3] FOCUS order)
      const rawOrder = (fleetCtx && fleetCtx.fleetOrder) || (world && world.fleetOrder) || 'engage';
      const locked = fleetCtx && fleetCtx.lockedTarget && fleetCtx.lockedTarget.alive ? fleetCtx.lockedTarget : null;
      const isFocus = this.team === 'player' && rawOrder === 'focus' && locked;

      let strikeTarget = null;
      let bestScore = -Infinity;
      for (let i = 0; i < this._hostiles.length; i++) {
        const h = this._hostiles[i];
        const cls = h.def ? h.def.shipClass : '';
        const isCap = h.isSiegeBastion || cls === 'Cruiser' || cls === 'Destroyer' || cls === 'Frigate' || cls === 'Corvette';
        if (!isCap) continue;
        let sc = h.isSiegeBastion ? 500 : (WARSHIP_CLASS_RANK[cls] || 1) * 120;
        const hullFrac = h.hull / Math.max(1, h.maxHull);
        sc += (1 - hullFrac) * 90;
        if (isFocus && h === locked) sc += 2000;
        if (h.id === this._bomberWave.targetId) sc += 60; // hysteresis
        if (sc > bestScore) {
          bestScore = sc;
          strikeTarget = h;
        }
      }

      if (!strikeTarget) {
        this._bomberWave.phase = 'STAGING';
        this._bomberWave.timer = 0;
        this._bomberWave.targetId = null;
        for (let i = 0; i < bombers.length; i++) {
          resetDirectiveInPlace(this._getOrCreateDirective(bombers[i].id), this._simTime);
        }
        return;
      }

      const wave = this._bomberWave;
      if (wave.targetId !== strikeTarget.id) {
        wave.targetId = strikeTarget.id;
        wave.phase = 'STAGING';
        wave.timer = 0;
      }
      wave.timer += dtElapsed;

      const targetRad = strikeTarget.body.radius || 64;
      const stageMaxDist = targetRad + 1500;
      let cx = 0;
      let cy = 0;
      let stagedReadyCount = 0;

      for (let i = 0; i < bombers.length; i++) {
        const bm = bombers[i];
        cx += bm.body.x;
        cy += bm.body.y;
        const d = Math.hypot(bm.body.x - strikeTarget.body.x, bm.body.y - strikeTarget.body.y);
        const boostRatio = bm.maxBoostFuel > 0 ? (bm.boostFuel || 0) / bm.maxBoostFuel : 1;
        let strikeCd = 0;
        for (let w = 0; w < bm.weapons.length; w++) {
          const sl = bm.weapons[w];
          if (sl && sl.controlGroup !== 'auto' && sl.mount && sl.mount.size === 'medium') {
            strikeCd = sl.cooldownTimer || 0;
            break;
          }
        }
        if (d <= stageMaxDist && boostRatio >= 0.38 && strikeCd <= 0.85) {
          stagedReadyCount++;
        }
      }
      cx /= bombers.length;
      cy /= bombers.length;

      if (wave.phase === 'STAGING') {
        if (stagedReadyCount >= 2 || wave.timer >= 2.5) {
          wave.phase = 'GO';
          wave.timer = 0;
        }
      } else if (wave.timer >= 7.5) {
        wave.phase = 'STAGING';
        wave.timer = 0;
      }

      const baseAxis = Math.atan2(cy - strikeTarget.body.y, cx - strikeTarget.body.x);
      const maxSpread = bombers.length === 2 ? 0.66 : 1.12; // +/-38 deg (2) or +/-64 deg (3+)
      for (let i = 0; i < bombers.length; i++) {
        const bm = bombers[i];
        const dir = this._getOrCreateDirective(bm.id);
        resetDirectiveInPlace(dir, this._simTime);
        const frac = bombers.length > 1 ? (i / (bombers.length - 1)) * 2 - 1 : 0;
        dir.posture = wave.phase === 'GO' ? 'STRIKE_GO' : 'STRIKE_STAGE';
        dir.assignedTarget = strikeTarget;
        dir.holdFireUntilSync = wave.phase === 'STAGING';
        dir.hasPreferredBearing = true;
        dir.preferredBearing = HB.Math.normalizeAngle(baseAxis + frac * maxSpread);
        dir.lastUpdatedTime = this._simTime;
      }
    }

    /** Execute a single 4 Hz team coordination pass. */
    _runDirectorTick(world, fleetCtx) {
      const dtElapsed = Math.max(0.016, this._simTime - this._lastTickTime);
      this._lastTickTime = this._simTime;

      this._refreshContacts(world);
      this._updateBomberStrikeSync(dtElapsed, world, fleetCtx);
      const fighters = this._fighters;
      if (fighters.length === 0) return;

      const a = this._selectAnchor(world, fleetCtx);

      // 1v1 / Solo Fast-Path: zero CAP interference when 1 Fighter and no protectee
      if (fighters.length <= 1 && (a.type === 'NONE' || a.type === 'CENTROID')) {
        const solo = fighters[0];
        const dir = this._getOrCreateDirective(solo.id);
        resetDirectiveInPlace(dir, this._simTime);
        const st = this._getOrCreateState(solo.id);
        resetShipStateInPlace(st);
        return;
      }

      this._computeThreatAxis();

      // Filter hostiles by leash eligibility once per 4 Hz tick
      this._eligibleHostiles.length = 0;
      for (let i = 0; i < this._hostiles.length; i++) {
        const h = this._hostiles[i];
        if (this._isHostileLeashEligible(h, null)) {
          this._eligibleHostiles.push(h);
        }
      }

      this._updateElements();
      this._updatePeels(dtElapsed, world, fleetCtx);
      this._assignTargetsAndBrackets(dtElapsed, fleetCtx);

      const rawOrder = (fleetCtx && fleetCtx.fleetOrder) || (world && world.fleetOrder) || 'engage';
      const player = (fleetCtx && fleetCtx.player) || (world && world.player) || null;
      const isHumanFocusOrder = Boolean(
        this.team === 'player' &&
          player &&
          player.alive &&
          player.isPlayer &&
          rawOrder === 'focus' &&
          fleetCtx &&
          fleetCtx.lockedTarget &&
          fleetCtx.lockedTarget.alive
      );

      // Write shared CAP anchor fields, posture, and initial stationWeight onto each directive
      const scratch = this._liveScratch;
      for (let i = 0; i < fighters.length; i++) {
        const f = fighters[i];
        const dir = this._getOrCreateDirective(f.id);
        dir.anchorType = a.type;
        dir.anchorShip = a.ship;
        dir.anchorPad = a.pad;
        dir.anchorOffsetX = a.offsetX;
        dir.anchorOffsetY = a.offsetY;
        dir.anchorX = a.x;
        dir.anchorY = a.y;
        dir.anchorVx = a.pvx;
        dir.anchorVy = a.pvy;
        dir.threatAxisX = this._threatAxisX;
        dir.threatAxisY = this._threatAxisY;
        dir.innerFreeRadius = a.innerFree;
        dir.outerLeashRadius = a.outerLeash;
        dir.surfFreeRadius = a.surfFree;
        dir.surfLeashRadius = a.surfLeash;

        if (a.type === 'PLAYER') {
          dir.posture = 'ESCORT_CLOSE';
        } else if (a.type === 'CENTROID') {
          dir.posture = isHumanFocusOrder ? 'FOCUS_STRIKE' : 'FREE_ATTACK';
        } else {
          dir.posture = dir.peelTarget || dir.assignedTarget ? 'CAP_INTERCEPT' : 'CAP_SCREEN';
        }

        computeLiveAnchorAndWeight(f, dir, scratch);
        dir.stationWeight = scratch.stationWeight;
        dir.lastUpdatedTime = this._simTime;
      }
    }

    /** Advance team clock and execute staggered 4 Hz update (with tick-0 bootstrap). */
    update(dt, world, fleetCtx) {
      if (!this._bootstrapped) {
        this._bootstrapped = true;
        this._runDirectorTick(world, fleetCtx);
        this._simTime += dt;
        return;
      }
      this._simTime += dt;
      this._accum += dt;
      if (this._accum >= UPDATE_INTERVAL - 1e-6) {
        this._accum -= UPDATE_INTERVAL;
        if (this._accum >= UPDATE_INTERVAL) {
          this._accum = this._accum % UPDATE_INTERVAL;
        }
        this._runDirectorTick(world, fleetCtx);
      }
    }
  }

  FleetDirector.computeLiveAnchorAndWeight = computeLiveAnchorAndWeight;

  /**
   * Per-match Coordinator owning isolated FleetDirector instances for player, enemy, and union teams.
   * Supports per-team enable/disable for clean A/B CAP benchmarking.
   */
  class FleetCoordinator {
    constructor() {
      this.directors = {
        player: new FleetDirector('player'),
        enemy: new FleetDirector('enemy'),
        union: new FleetDirector('union')
      };
      this.enabledTeams = {
        player: true,
        enemy: true,
        union: true
      };
      this._boundGetDirective = (ship) => this.getDirective(ship);
    }

    setTeamEnabled(team, enabled) {
      if (!Object.prototype.hasOwnProperty.call(this.enabledTeams, team)) return;
      const flag = Boolean(enabled);
      this.enabledTeams[team] = flag;
      if (!flag && this.directors[team]) {
        this.directors[team].reset();
      }
    }

    isTeamEnabled(team) {
      return Boolean(this.enabledTeams[team]);
    }

    reset() {
      this.enabledTeams.player = true;
      this.enabledTeams.enemy = true;
      this.enabledTeams.union = true;
      this.directors.player.reset();
      this.directors.enemy.reset();
      this.directors.union.reset();
    }

    update(dt, world, fleetCtx) {
      if (!world || !Array.isArray(world.ships) || world.ships.length === 0) return;
      if (this.enabledTeams.player) {
        this.directors.player.update(dt, world, fleetCtx);
      }
      if (this.enabledTeams.enemy) {
        this.directors.enemy.update(dt, world, fleetCtx);
      }
      if (this.enabledTeams.union) {
        this.directors.union.update(dt, world, fleetCtx);
      }
    }

    stepAndBuildCtx(dt, world, outCtx) {
      const ctx = outCtx || {};
      const projs = world && world.projectiles;
      let hasActiveMines = false;
      if (projs && projs.length > 0) {
        for (let pi = 0; pi < projs.length; pi++) {
          const pr = projs[pi];
          if (pr && pr.alive && pr.isMine) {
            hasActiveMines = true;
            break;
          }
        }
      }
      ctx.fleetOrder = world.fleetOrder || 'escort';
      ctx.enemyAlerted = world.enemyAlerted !== false;
      ctx.player = world.player;
      ctx.lockedTarget = world.lockedTarget;
      ctx.missionNavPoint = world.missionNavPoint || null;
      ctx.siegeBastion = world.siege && world.siege.active ? world.siege.bastion : null;
      ctx.unionPlatform =
        world.unionPlatform && world.unionPlatform.alive ? world.unionPlatform : null;
      ctx.fleetCoordinator = this;
      ctx.getDirective = this._boundGetDirective;
      ctx.hasActiveMines = hasActiveMines;
      this.update(dt, world, ctx);
      return ctx;
    }

    getDirective(ship) {
      if (!ship || !ship.team) return null;
      if (!this.enabledTeams[ship.team]) return null;
      const dir = this.directors[ship.team];
      return dir ? dir.getDirective(ship) : null;
    }
  }

  HB.AI.createEmptyDirective = createEmptyDirective;
  HB.AI.FleetDirector = FleetDirector;
  HB.AI.FleetCoordinator = FleetCoordinator;
})(window);
