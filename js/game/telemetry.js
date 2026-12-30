(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  const STORAGE_KEY = 'bitter_orbit_human_logs_v1';
  const MAX_STORED_MATCHES = 120;
  const MAX_EVENTS = 48;
  const TIMELINE_INTERVAL_SEC = 5.0;
  const DIST_SAMPLE_INTERVAL_SEC = 0.25;
  const GITHUB_REPO = 'chrislawcodes/hullbreaker';

  function getVersionInfo() {
    const v = HB.VERSION || {};
    return {
      version: v.semver || '0.15.0',
      build: v.tag || 'v0.15.0'
    };
  }

  function round1(v) {
    return Math.round((Number(v) || 0) * 10) / 10;
  }

  function round2(v) {
    return Math.round((Number(v) || 0) * 100) / 100;
  }

  function safeStorageGet() {
    const parsed = HB.Storage ? HB.Storage.getJSON(STORAGE_KEY, null) : null;
    return Array.isArray(parsed) ? parsed : [];
  }

  function safeStorageSet(list) {
    if (!HB.Storage) return false;
    let arr = Array.isArray(list) ? list.slice(-MAX_STORED_MATCHES) : [];
    while (arr.length > 0) {
      if (HB.Storage.setJSON(STORAGE_KEY, arr)) {
        return true;
      }
      arr = arr.slice(Math.max(1, Math.floor(arr.length * 0.25)));
    }
    return HB.Storage.setJSON(STORAGE_KEY, []);
  }

  function snapShieldPct(ship) {
    if (!ship || !ship.shields) return null;
    const s = ship.shields;
    const p = (v, m) => Math.round((Math.max(0, v || 0) / Math.max(1, m || 1)) * 100);
    return [
      p(s.front, s.maxFront),
      p(s.left, s.maxLeft),
      p(s.right, s.maxRight),
      p(s.rear, s.maxRear)
    ];
  }

  function snapArmorPct(ship) {
    if (!ship || !ship.armor) return null;
    const a = ship.armor;
    const p = (v, m) => Math.round((Math.max(0, v || 0) / Math.max(1, m || 1)) * 100);
    return [
      p(a.front, a.maxFront),
      p(a.left, a.maxLeft),
      p(a.right, a.maxRight),
      p(a.rear, a.maxRear)
    ];
  }

  function summarizeShipStart(ship, presetId) {
    const def = (ship && ship.def) || {};
    const weapons = Array.isArray(ship && ship.weapons)
      ? ship.weapons.map((sl) => ({
          slot: sl.mount ? sl.mount.id : `slot_${sl.index}`,
          id: sl.weaponId || (sl.def && sl.def.id) || 'unknown',
          group: sl.controlGroup || 'primary'
        }))
      : [];
    const maxShields = ship && ship.shields
      ? {
          front: Math.round(ship.shields.maxFront || 0),
          left: Math.round(ship.shields.maxLeft || 0),
          right: Math.round(ship.shields.maxRight || 0),
          rear: Math.round(ship.shields.maxRear || 0)
        }
      : null;
    const maxArmor = ship && ship.armor
      ? {
          front: Math.round(ship.armor.maxFront || 0),
          left: Math.round(ship.armor.maxLeft || 0),
          right: Math.round(ship.armor.maxRight || 0),
          rear: Math.round(ship.armor.maxRear || 0),
          ar: Math.round(ship.armor.armorRating || 0)
        }
      : null;
    const subIds = def.subsystems && def.subsystems.ids ? def.subsystems.ids : {};
    return {
      id: ship.id,
      name: ship.name || def.name || def.id,
      shipClass: def.shipClass || 'Unknown',
      defId: def.id || 'unknown',
      factionId: ship.factionId || 'treaty',
      presetId: presetId || null,
      targeting: subIds.targeting || 'standard',
      weapons,
      maxHull: Math.round(ship.maxHull || 0),
      maxShields,
      maxArmor,
      endAlive: true,
      endHullPct: 100,
      deathTimeSec: null,
      killedByWeapon: null,
      offlineMountsAtEnd: 0,
      engineDamageAtEnd: 0
    };
  }

  const IDB_NAME = 'bitter_orbit_telemetry_fs_v1';
  const IDB_STORE = 'handles';
  const IDB_KEY = 'logDir';

  function sanitizeToken(str) {
    return String(str || 'unknown')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 24) || 'unknown';
  }

  function makeMatchFilename(match) {
    const iso = (match && match.recordedAt) || new Date().toISOString();
    const stamp = iso.replace(/[:.]/g, '-').replace('T', '_').slice(0, 19);
    const hull = sanitizeToken(match && match.player && match.player.shipClass);
    const outcome = sanitizeToken(match && match.outcome);
    const id = sanitizeToken(match && match.id);
    return `match_${stamp}_${hull}_${outcome}_${id}.json`;
  }

  function idbOpen() {
    return new Promise((resolve, reject) => {
      try {
        if (typeof global.indexedDB === 'undefined') {
          reject(new Error('IndexedDB unavailable'));
          return;
        }
        const req = global.indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error || new Error('IDB open failed'));
      } catch (err) {
        reject(err);
      }
    });
  }

  function idbGetHandle() {
    return idbOpen().then(
      (db) =>
        new Promise((resolve, reject) => {
          try {
            const tx = db.transaction(IDB_STORE, 'readonly');
            const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
            req.onsuccess = () => resolve(req.result || null);
            req.onerror = () => reject(req.error);
          } catch (err) {
            reject(err);
          }
        })
    );
  }

  function idbSetHandle(handle) {
    return idbOpen().then(
      (db) =>
        new Promise((resolve, reject) => {
          try {
            const tx = db.transaction(IDB_STORE, 'readwrite');
            const req = tx.objectStore(IDB_STORE).put(handle, IDB_KEY);
            req.onsuccess = () => resolve(true);
            req.onerror = () => reject(req.error);
          } catch (err) {
            reject(err);
          }
        })
    );
  }

  function idbDeleteHandle() {
    return idbOpen().then(
      (db) =>
        new Promise((resolve, reject) => {
          try {
            const tx = db.transaction(IDB_STORE, 'readwrite');
            const req = tx.objectStore(IDB_STORE).delete(IDB_KEY);
            req.onsuccess = () => resolve(true);
            req.onerror = () => reject(req.error);
          } catch (err) {
            reject(err);
          }
        })
    );
  }

  class BattleTelemetry {
    constructor() {
      this.active = null;
      this.lastSavedMatch = null;
      this.dirHandle = null;
      this.dirName = null;
      this.dirSupported = typeof global.showDirectoryPicker === 'function';
      this.dirPermission = this.dirSupported ? 'unlinked' : 'unsupported';
      this.lastDiskWrite = null;
      this._folderListeners = [];
      this._noteWriteTimers = Object.create(null);
      if (this.dirSupported) {
        this._restoreSavedDirectory();
      }
    }

    startMatch(ctx) {
      const world = ctx && ctx.world;
      const player = world && world.player;
      if (!world || !player || !player.isPlayer) {
        this.active = null;
        HB.activeTelemetry = null;
        return;
      }

      const ships = Array.isArray(world.ships) ? world.ships : [];
      const shipRecordsById = Object.create(null);
      const allies = [];
      const enemies = [];
      const playerRec = summarizeShipStart(player, ctx.playerPresetId);
      shipRecordsById[player.id] = playerRec;

      for (let i = 0; i < ships.length; i++) {
        const sh = ships[i];
        if (!sh || sh === player || sh.isOrbitalBase || sh.def.isFreighter) continue;
        const rec = summarizeShipStart(sh, sh.presetId || (sh.team === 'enemy' ? ctx.enemyPresetId : null));
        shipRecordsById[sh.id] = rec;
        if (sh.team === 'player') allies.push(rec);
        else if (sh.team === 'enemy') enemies.push(rec);
      }

      const now = Date.now();
      const randTag = Math.floor(HB.RNG.vfx() * 0xffff)
        .toString(16)
        .padStart(4, '0');
      const host =
        typeof global.location !== 'undefined' && global.location
          ? global.location.hostname || global.location.protocol || 'local'
          : 'local';

      const verInfo = getVersionInfo();
      this.active = {
        schemaVersion: 2,
        id: `m_${now}_${randTag}`,
        recordedAt: new Date(now).toISOString(),
        version: verInfo.version,
        build: verInfo.build,
        host,
        mode: ctx.campaignActive ? 'campaign' : 'skirmish',
        gameMode: ctx.gameMode || 'dogfight',
        matchupId: ctx.matchupId || null,
        missionTitle: ctx.missionTitle || null,
        arenaMode: ctx.arenaMode || 'asteroids',
        aiDifficulty: ctx.aiDifficulty || 'veteran',
        outcome: null,
        disengaged: false,
        durationSec: 0,
        note: '',
        player: playerRec,
        allies,
        enemies,
        pacing: {
          firstContactSec: null,
          firstPlayerShieldBreakSec: null,
          firstEnemyShieldBreakSec: null,
          firstPlayerHullDmgSec: null,
          firstEnemyHullDmgSec: null,
          avgCombatDistM: 0,
          minCombatDistM: null,
          p50DistM: 0,
          p90DistM: 0
        },
        playerControls: {
          shieldModeSec: { balanced: 0, high_shields: 0, high_engines: 0 },
          qShifts: 0,
          rapidFlickers: 0,
          reroutePenaltySec: 0,
          boostSec: 0,
          thrustFwdSec: 0,
          thrustRevSec: 0,
          fullTurnSec: 0,
          spinOverloadSec: 0,
          avgSpeed: 0,
          maxSpeed: 0,
          avgAngularDegPerSec: 0,
          lmbShots: 0,
          rmbShots: 0,
          mmbShots: 0,
          secCapFireSec: 0,
          cloakEngages: 0,
          cloakAmbushes: 0,
          cloakDisrupted: 0,
          missilesShotDown: 0
        },
        damageDealtByWeapon: {},
        damageTakenByWeapon: {},
        damageTakenByArc: {
          front: { shield: 0, armor: 0, hull: 0, breaks: 0 },
          left: { shield: 0, armor: 0, hull: 0, breaks: 0 },
          right: { shield: 0, armor: 0, hull: 0, breaks: 0 },
          rear: { shield: 0, armor: 0, hull: 0, breaks: 0 }
        },
        events: [],
        timeline: [],
        // Internal runtime accumulators (stripped on finalize)
        _rt: {
          elapsed: 0,
          distAccumTimer: 0,
          timelineTimer: TIMELINE_INTERVAL_SEC,
          distSamples: [],
          speedSum: 0,
          angVelSum: 0,
          sampleTime: 0,
          shipRecordsById,
          finalized: false
        }
      };

      HB.activeTelemetry = this;
      this._captureTimelinePoint(world, 0);
    }

    _pushEvent(ev) {
      const a = this.active;
      if (!a || a._rt.finalized) return;
      if (a.events.length >= MAX_EVENTS) return;
      a.events.push(Object.assign({ t: round1(a._rt.elapsed) }, ev));
    }

    _ensureDealtBucket(wId) {
      const m = this.active.damageDealtByWeapon;
      if (!m[wId]) {
        m[wId] = {
          shots: 0,
          hits: 0,
          hitPct: 0,
          shieldDmg: 0,
          armorDmg: 0,
          hullDmg: 0,
          glances: 0,
          shieldBreaks: 0,
          kills: 0
        };
      }
      return m[wId];
    }

    _ensureTakenBucket(wId) {
      const m = this.active.damageTakenByWeapon;
      if (!m[wId]) {
        m[wId] = {
          hits: 0,
          shieldDmg: 0,
          armorDmg: 0,
          hullDmg: 0,
          shieldBreaks: 0,
          byArc: { front: 0, left: 0, right: 0, rear: 0 }
        };
      }
      return m[wId];
    }

    recordShot(ship, slot, weaponDef) {
      const a = this.active;
      if (!a || a._rt.finalized || !ship || !ship.isPlayer) return;
      const wId = (weaponDef && weaponDef.id) || (slot && slot.weaponId) || 'unknown';
      const b = this._ensureDealtBucket(wId);
      b.shots += 1;
      const group = (slot && slot.controlGroup) || 'primary';
      if (group === 'primary') a.playerControls.lmbShots += 1;
      else if (group === 'secondary') a.playerControls.rmbShots += 1;
      else if (group === 'secondary_bank') a.playerControls.mmbShots += 1;
    }

    recordShieldShift(ship, newMode, rapidShift) {
      const a = this.active;
      if (!a || a._rt.finalized || !ship || !ship.isPlayer) return;
      a.playerControls.qShifts += 1;
      if (rapidShift) a.playerControls.rapidFlickers += 1;
    }

    recordCloakEvent(ship, kind) {
      const a = this.active;
      if (!a || a._rt.finalized || !ship) return;
      const who = ship.isPlayer ? 'player' : ship.id;
      if (ship.isPlayer) {
        if (kind === 'ENGAGE') a.playerControls.cloakEngages += 1;
        else if (kind === 'AMBUSH') a.playerControls.cloakAmbushes += 1;
        else if (kind === 'HIT' || kind === 'ECM') a.playerControls.cloakDisrupted += 1;
      }
      if (kind === 'AMBUSH' || kind === 'HIT' || kind === 'ECM') {
        this._pushEvent({ type: `CLOAK_${kind}`, ship: who });
      }
    }

    recordHit(attacker, target, weapon, result) {
      const a = this.active;
      if (!a || a._rt.finalized || !target || !result) return;
      const t = a._rt.elapsed;
      const wId = (weapon && weapon.id) || 'unknown';
      const shdDmg = Math.max(0, Number(result.shieldEnergyDrained) || 0);
      const armDmg = Math.max(0, Number(result.armorAbsorbed) || 0);
      const hullDmg = Math.max(0, Number(result.hullDamage) || 0);
      const totalDmg = shdDmg + armDmg + hullDmg;
      const isContinuous = Boolean(weapon && (weapon.fireMode === 'beam' || weapon.fireMode === 'tether' || wId === 'quad_burn'));

      if (HB.instance && HB.instance.playtest && HB.instance.playtest.active && typeof HB.instance.playtest.onWeaponHit === 'function') {
        HB.instance.playtest.onWeaponHit(attacker, target, weapon, result);
      }

      if (totalDmg > 0.2 && a.pacing.firstContactSec === null) {
        a.pacing.firstContactSec = round1(t);
      }

      const rawArc = (result.shieldArc || result.armorArc || result.arc || 'front').toLowerCase();
      const arcKey = rawArc === 'left' || rawArc === 'right' || rawArc === 'rear' ? rawArc : 'front';

      // Player dealt damage
      if (attacker && attacker.isPlayer && target.team !== 'player') {
        const b = this._ensureDealtBucket(wId);
        if (!isContinuous) b.hits += 1;
        else if (totalDmg >= 0.5) b.hits += 0.25;
        b.shieldDmg += shdDmg;
        b.armorDmg += armDmg;
        b.hullDmg += hullDmg;
        if (result.glanced) b.glances += 1;
        if (result.shieldBreak) b.shieldBreaks += 1;
        if (result.killed) b.kills += 1;

        if (result.shieldBreak && a.pacing.firstEnemyShieldBreakSec === null) {
          a.pacing.firstEnemyShieldBreakSec = round1(t);
        }
        if ((armDmg + hullDmg) > 1 && a.pacing.firstEnemyHullDmgSec === null) {
          a.pacing.firstEnemyHullDmgSec = round1(t);
        }
      }

      // Player took damage
      if (target.isPlayer) {
        const tb = this._ensureTakenBucket(wId);
        if (!isContinuous) tb.hits += 1;
        else if (totalDmg >= 0.5) tb.hits += 0.25;
        tb.shieldDmg += shdDmg;
        tb.armorDmg += armDmg;
        tb.hullDmg += hullDmg;
        if (result.shieldBreak) tb.shieldBreaks += 1;
        tb.byArc[arcKey] = (tb.byArc[arcKey] || 0) + totalDmg;

        const ab = a.damageTakenByArc[arcKey];
        if (ab) {
          ab.shield += shdDmg;
          ab.armor += armDmg;
          ab.hull += hullDmg;
          if (result.shieldBreak) ab.breaks += 1;
        }
        if (result.shieldBreak && a.pacing.firstPlayerShieldBreakSec === null) {
          a.pacing.firstPlayerShieldBreakSec = round1(t);
        }
        if ((armDmg + hullDmg) > 1 && a.pacing.firstPlayerHullDmgSec === null) {
          a.pacing.firstPlayerHullDmgSec = round1(t);
        }
      }

      // Key milestone events
      const targetTag = target.isPlayer ? 'player' : target.id;
      if (result.shieldBreak && (target.isPlayer || (attacker && attacker.isPlayer))) {
        this._pushEvent({ type: 'SHIELD_DOWN', target: targetTag, arc: arcKey, weapon: wId });
      }
      if (result.armorStripped && (target.isPlayer || (attacker && attacker.isPlayer))) {
        this._pushEvent({ type: 'ARMOR_BREACH', target: targetTag, arc: arcKey, weapon: wId });
      }
      if (result.mountDisabled) {
        this._pushEvent({ type: 'MOUNT_OFFLINE', target: targetTag, mount: result.mountDisabled, weapon: wId });
      }
      if (result.engineDamaged) {
        this._pushEvent({ type: 'ENGINE_HIT', target: targetTag, weapon: wId });
      }
      if (result.killed) {
        const rec = a._rt.shipRecordsById[target.id];
        if (rec) {
          rec.endAlive = false;
          rec.endHullPct = 0;
          rec.deathTimeSec = round1(t);
          rec.killedByWeapon = wId;
        }
        this._pushEvent({
          type: 'KILL',
          target: targetTag,
          by: attacker ? (attacker.isPlayer ? 'player' : attacker.id) : 'env',
          weapon: wId
        });
      }
    }

    _findNearestEnemy(world, player) {
      const ships = world && world.ships;
      if (!Array.isArray(ships) || !player) return { enemy: null, dist: null };
      let best = null;
      let bestD = Infinity;
      for (let i = 0; i < ships.length; i++) {
        const sh = ships[i];
        if (!sh || !sh.alive || sh.team !== 'enemy') continue;
        const d = HB.Math.dist(player.body.x, player.body.y, sh.body.x, sh.body.y);
        if (d < bestD) {
          bestD = d;
          best = sh;
        }
      }
      return { enemy: best, dist: isFinite(bestD) ? bestD : null };
    }

    _captureTimelinePoint(world, elapsedSec) {
      const a = this.active;
      const player = world && world.player;
      if (!a || !player) return;
      const { enemy, dist } = this._findNearestEnemy(world, player);
      let enemyState = null;
      if (enemy && Array.isArray(world.ais)) {
        for (let i = 0; i < world.ais.length; i++) {
          if (world.ais[i] && world.ais[i].ship === enemy) {
            enemyState = world.ais[i].state || null;
            break;
          }
        }
      }
      a.timeline.push({
        t: round1(elapsedSec),
        dist: dist !== null ? Math.round(dist) : null,
        pHull: Math.round((Math.max(0, player.hull) / Math.max(1, player.maxHull)) * 100),
        pShd: snapShieldPct(player),
        pArm: snapArmorPct(player),
        pMode: player.shieldMode || 'off',
        pSpd: Math.round(player.body ? player.body.getSpeed() : 0),
        eHull: enemy ? Math.round((Math.max(0, enemy.hull) / Math.max(1, enemy.maxHull)) * 100) : 0,
        eShd: enemy ? snapShieldPct(enemy) : null,
        eMode: enemy ? enemy.shieldMode || 'off' : null,
        eState: enemyState
      });
    }

    sampleTick(dt, world) {
      const a = this.active;
      if (!a || a._rt.finalized || !world || !world.player) return;
      const rt = a._rt;
      const p = world.player;
      rt.elapsed += dt;

      if (p.alive) {
        const ctrl = a.playerControls;
        if (p.hasQuadShields) {
          const m =
            p.shieldMode === 'high_shields'
              ? 'high_shields'
              : p.shieldMode === 'high_engines'
                ? 'high_engines'
                : 'balanced';
          ctrl.shieldModeSec[m] = (ctrl.shieldModeSec[m] || 0) + dt;
        }
        if ((p.shieldModeReroutePause || 0) > 0) ctrl.reroutePenaltySec += dt;
        if (p.boosting) ctrl.boostSec += dt;
        if (p.secCapFiring) ctrl.secCapFireSec += dt;
        if (p.thrustingForward) ctrl.thrustFwdSec += dt;
        if (p.thrustingReverse) ctrl.thrustRevSec += dt;
        if (Math.abs((p.controls && p.controls.turn) || 0) > 0.65) ctrl.fullTurnSec += dt;
        if (typeof p.getSpinOverload === 'function' && p.getSpinOverload() > 0.05) {
          ctrl.spinOverloadSec += dt;
        }
        const spd = p.body ? p.body.getSpeed() : 0;
        const angVel = p.body ? Math.abs(p.body.angularVelocity || 0) : 0;
        rt.speedSum += spd * dt;
        rt.angVelSum += angVel * dt;
        rt.sampleTime += dt;
        if (spd > ctrl.maxSpeed) ctrl.maxSpeed = spd;
      }

      rt.distAccumTimer += dt;
      if (rt.distAccumTimer >= DIST_SAMPLE_INTERVAL_SEC) {
        rt.distAccumTimer -= DIST_SAMPLE_INTERVAL_SEC;
        const { dist } = this._findNearestEnemy(world, p);
        if (dist !== null) rt.distSamples.push(dist);
      }

      rt.timelineTimer -= dt;
      if (rt.timelineTimer <= 0 && a.timeline.length < 72) {
        rt.timelineTimer += TIMELINE_INTERVAL_SEC;
        this._captureTimelinePoint(world, rt.elapsed);
      }
    }

    finishMatch(meta) {
      const a = this.active;
      if (!a || a._rt.finalized) return this.lastSavedMatch;
      const rt = a._rt;
      rt.finalized = true;

      const world = meta && meta.world;
      const player = world && world.player;
      const matchStats = meta && meta.matchStats;

      a.outcome = meta && meta.disengaged ? 'DISENGAGED' : meta && meta.won ? 'VICTORY' : 'DEFEAT';
      a.disengaged = Boolean(meta && meta.disengaged);
      a.durationSec = round1(rt.elapsed || (matchStats && matchStats.duration) || 0);

      // Final timeline point
      if (world && player) {
        this._captureTimelinePoint(world, a.durationSec);
      }

      // Finalize ship ending states
      if (world && Array.isArray(world.ships)) {
        for (let i = 0; i < world.ships.length; i++) {
          const sh = world.ships[i];
          const rec = sh && rt.shipRecordsById[sh.id];
          if (!rec) continue;
          rec.endAlive = Boolean(sh.alive);
          rec.endHullPct = round1((Math.max(0, sh.hull) / Math.max(1, sh.maxHull)) * 100);
          rec.endShields = sh.shields
            ? {
                front: Math.round(sh.shields.front || 0),
                left: Math.round(sh.shields.left || 0),
                right: Math.round(sh.shields.right || 0),
                rear: Math.round(sh.shields.rear || 0)
              }
            : null;
          rec.endArmor = sh.armor
            ? {
                front: Math.round(sh.armor.front || 0),
                left: Math.round(sh.armor.left || 0),
                right: Math.round(sh.armor.right || 0),
                rear: Math.round(sh.armor.rear || 0)
              }
            : null;
          rec.offlineMountsAtEnd = typeof sh.getOfflineMountCount === 'function' ? sh.getOfflineMountCount() : 0;
          rec.engineDamageAtEnd = round2(sh.engineDamage || 0);
        }
      }

      // Distance percentiles
      const ds = rt.distSamples;
      if (ds.length > 0) {
        const sorted = ds.slice().sort((x, y) => x - y);
        const sum = ds.reduce((acc, v) => acc + v, 0);
        a.pacing.avgCombatDistM = Math.round(sum / ds.length);
        a.pacing.minCombatDistM = Math.round(sorted[0]);
        a.pacing.p50DistM = Math.round(sorted[Math.floor(sorted.length * 0.5)]);
        a.pacing.p90DistM = Math.round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.9))]);
      }

      // Round playerControls
      const ctrl = a.playerControls;
      ctrl.shieldModeSec.balanced = round1(ctrl.shieldModeSec.balanced);
      ctrl.shieldModeSec.high_shields = round1(ctrl.shieldModeSec.high_shields);
      ctrl.shieldModeSec.high_engines = round1(ctrl.shieldModeSec.high_engines);
      ctrl.reroutePenaltySec = round1(ctrl.reroutePenaltySec);
      ctrl.boostSec = round1(ctrl.boostSec);
      ctrl.secCapFireSec = round1(ctrl.secCapFireSec || 0);
      ctrl.thrustFwdSec = round1(ctrl.thrustFwdSec);
      ctrl.thrustRevSec = round1(ctrl.thrustRevSec);
      ctrl.fullTurnSec = round1(ctrl.fullTurnSec);
      ctrl.spinOverloadSec = round1(ctrl.spinOverloadSec);
      ctrl.avgSpeed = rt.sampleTime > 0 ? round1(rt.speedSum / rt.sampleTime) : 0;
      ctrl.maxSpeed = round1(ctrl.maxSpeed);
      ctrl.avgAngularDegPerSec =
        rt.sampleTime > 0 ? round1((rt.angVelSum / rt.sampleTime) * (180 / Math.PI)) : 0;
      ctrl.missilesShotDown = (matchStats && matchStats.playerMissilesShotDown) || 0;

      // Round weapon & arc tables
      Object.keys(a.damageDealtByWeapon).forEach((k) => {
        const b = a.damageDealtByWeapon[k];
        b.hits = Math.round(b.hits);
        b.hitPct = b.shots > 0 ? round1((Math.min(b.hits, b.shots) / b.shots) * 100) : 0;
        b.shieldDmg = Math.round(b.shieldDmg);
        b.armorDmg = Math.round(b.armorDmg);
        b.hullDmg = Math.round(b.hullDmg);
      });
      Object.keys(a.damageTakenByWeapon).forEach((k) => {
        const b = a.damageTakenByWeapon[k];
        b.hits = Math.round(b.hits);
        b.shieldDmg = Math.round(b.shieldDmg);
        b.armorDmg = Math.round(b.armorDmg);
        b.hullDmg = Math.round(b.hullDmg);
        ['front', 'left', 'right', 'rear'].forEach((arc) => {
          b.byArc[arc] = Math.round(b.byArc[arc] || 0);
        });
      });
      ['front', 'left', 'right', 'rear'].forEach((arc) => {
        const ab = a.damageTakenByArc[arc];
        ab.shield = Math.round(ab.shield);
        ab.armor = Math.round(ab.armor);
        ab.hull = Math.round(ab.hull);
      });

      delete a._rt;
      HB.activeTelemetry = null;
      this.active = null;
      this.lastSavedMatch = a;

      const logs = safeStorageGet();
      logs.push(a);
      safeStorageSet(logs);
      if (this.dirHandle && this.dirPermission === 'granted') {
        this.writeMatchToFolder(a);
      }
      return a;
    }

    onFolderStateChange(fn) {
      if (typeof fn === 'function' && this._folderListeners.indexOf(fn) === -1) {
        this._folderListeners.push(fn);
      }
    }

    _notifyFolderState() {
      const status = this.getFolderStatus();
      for (let i = 0; i < this._folderListeners.length; i++) {
        try {
          this._folderListeners[i](status);
        } catch (_) {
          // Ignore UI listener errors
        }
      }
    }

    getFolderStatus() {
      return {
        supported: Boolean(this.dirSupported),
        state: this.dirPermission,
        dirName: this.dirName,
        lastDiskWrite: this.lastDiskWrite
      };
    }

    async _restoreSavedDirectory() {
      try {
        const handle = await idbGetHandle();
        if (!handle) {
          this.dirHandle = null;
          this.dirName = null;
          this.dirPermission = this.dirSupported ? 'unlinked' : 'unsupported';
          this._notifyFolderState();
          return;
        }
        this.dirHandle = handle;
        this.dirName = handle.name || 'logs';
        let perm = 'prompt';
        if (typeof handle.queryPermission === 'function') {
          perm = await handle.queryPermission({ mode: 'readwrite' });
        }
        this.dirPermission = perm === 'granted' ? 'granted' : 'prompt';
        this._notifyFolderState();
      } catch (_) {
        this.dirHandle = null;
        this.dirName = null;
        this.dirPermission = this.dirSupported ? 'unlinked' : 'unsupported';
        this._notifyFolderState();
      }
    }

    async linkFolder() {
      if (!this.dirSupported) {
        return { ok: false, reason: 'unsupported' };
      }
      try {
        const handle = await global.showDirectoryPicker({
          id: 'bitter-orbit-logs',
          mode: 'readwrite'
        });
        if (!handle) return { ok: false, reason: 'cancelled' };
        this.dirHandle = handle;
        this.dirName = handle.name || 'logs';
        this.dirPermission = 'granted';
        try {
          await idbSetHandle(handle);
        } catch (_) {
          // Non-fatal if IndexedDB blocked
        }
        const synced = await this.syncAllToFolder(false);
        this._notifyFolderState();
        return { ok: true, dirName: this.dirName, syncedCount: synced.written };
      } catch (err) {
        if (err && err.name === 'AbortError') {
          return { ok: false, reason: 'cancelled' };
        }
        return { ok: false, reason: (err && err.message) || 'error' };
      }
    }

    async reconnectFolder() {
      if (!this.dirHandle) {
        return this.linkFolder();
      }
      try {
        let perm = 'denied';
        if (typeof this.dirHandle.requestPermission === 'function') {
          perm = await this.dirHandle.requestPermission({ mode: 'readwrite' });
        }
        if (perm !== 'granted') {
          this.dirPermission = 'prompt';
          this._notifyFolderState();
          return { ok: false, reason: 'denied' };
        }
        this.dirPermission = 'granted';
        const synced = await this.syncAllToFolder(false);
        this._notifyFolderState();
        return { ok: true, dirName: this.dirName, syncedCount: synced.written };
      } catch (err) {
        return { ok: false, reason: (err && err.message) || 'error' };
      }
    }

    async unlinkFolder() {
      this.dirHandle = null;
      this.dirName = null;
      this.dirPermission = this.dirSupported ? 'unlinked' : 'unsupported';
      this.lastDiskWrite = null;
      try {
        await idbDeleteHandle();
      } catch (_) {
        // Ignore
      }
      this._notifyFolderState();
      return true;
    }

    async writeMatchToFolder(match) {
      if (!match || !this.dirHandle || this.dirPermission !== 'granted') {
        return { ok: false, reason: 'not_linked' };
      }
      try {
        if (typeof this.dirHandle.queryPermission === 'function') {
          const perm = await this.dirHandle.queryPermission({ mode: 'readwrite' });
          if (perm !== 'granted') {
            this.dirPermission = 'prompt';
            this._notifyFolderState();
            return { ok: false, reason: 'prompt' };
          }
        }
        const filename = makeMatchFilename(match);
        const fileHandle = await this.dirHandle.getFileHandle(filename, { create: true });
        const writable = await fileHandle.createWritable();
        await writable.write(JSON.stringify(match, null, 2));
        await writable.close();
        this.lastDiskWrite = {
          ok: true,
          matchId: match.id,
          filename,
          dirName: this.dirName
        };
        this._notifyFolderState();
        return { ok: true, filename, dirName: this.dirName };
      } catch (err) {
        this.lastDiskWrite = {
          ok: false,
          matchId: match.id,
          dirName: this.dirName,
          error: (err && err.message) || 'write failed'
        };
        this._notifyFolderState();
        return { ok: false, reason: (err && err.message) || 'write_failed' };
      }
    }

    async writePlaytestReportToFolder(report, markdownSummary) {
      if (!report || !this.dirHandle || this.dirPermission !== 'granted') {
        return { ok: false, reason: 'not_linked' };
      }
      try {
        if (typeof this.dirHandle.queryPermission === 'function') {
          const perm = await this.dirHandle.queryPermission({ mode: 'readwrite' });
          if (perm !== 'granted') {
            this.dirPermission = 'prompt';
            this._notifyFolderState();
            return { ok: false, reason: 'prompt' };
          }
        }
        const safeSid = String(report.sessionId || 'session').replace(/[^a-zA-Z0-9_-]/g, '_');
        const jsonName = `playtest_${safeSid}.json`;
        const jsonText = JSON.stringify(report, null, 2);

        const writeOne = async (fname, text) => {
          const fh = await this.dirHandle.getFileHandle(fname, { create: true });
          const w = await fh.createWritable();
          await w.write(text);
          await w.close();
        };

        await writeOne(jsonName, jsonText);
        await writeOne('playtest_latest.json', jsonText);
        if (markdownSummary) {
          await writeOne(`playtest_${safeSid}.md`, markdownSummary);
          await writeOne('playtest_latest.md', markdownSummary);
        }

        this.lastDiskWrite = {
          ok: true,
          matchId: report.sessionId,
          filename: jsonName,
          dirName: this.dirName
        };
        this._notifyFolderState();
        return { ok: true, filename: jsonName, dirName: this.dirName };
      } catch (err) {
        return { ok: false, reason: (err && err.message) || 'write_failed' };
      }
    }

    async writeBugTicketToFolder(ticket, jpegBlob) {
      if (!ticket || !this.dirHandle || this.dirPermission !== 'granted') {
        return { ok: false, reason: 'not_linked' };
      }
      try {
        if (typeof this.dirHandle.queryPermission === 'function') {
          const perm = await this.dirHandle.queryPermission({ mode: 'readwrite' });
          if (perm !== 'granted') {
            this.dirPermission = 'prompt';
            this._notifyFolderState();
            return { ok: false, reason: 'prompt' };
          }
        }
        const bugsDir =
          typeof this.dirHandle.getDirectoryHandle === 'function'
            ? await this.dirHandle.getDirectoryHandle('bugs', { create: true })
            : this.dirHandle;
        const safeId = String(ticket.id || 'BUG-0000').replace(/[^a-zA-Z0-9_-]/g, '_').toLowerCase();
        const safeStamp = String(ticket.createdAt || '')
          .replace(/[:.]/g, '-')
          .replace(/[^a-zA-Z0-9_-]/g, '')
          .slice(0, 19) || 'snap';
        const baseName = `${safeId}_${safeStamp}`;
        const jsonName = `${baseName}.json`;
        const jpgName = jpegBlob ? `${baseName}.jpg` : null;

        const diskPayload = Object.assign({}, ticket, {
          screenshotFile: jpgName ? `bugs/${jpgName}` : null
        });
        delete diskPayload.screenshotDataUrl;

        const writeOne = async (fname, content) => {
          const fh = await bugsDir.getFileHandle(fname, { create: true });
          const w = await fh.createWritable();
          await w.write(content);
          await w.close();
        };

        const jsonText = JSON.stringify(diskPayload, null, 2);
        await writeOne(jsonName, jsonText);
        await writeOne('bugs_latest.json', jsonText);
        if (jpegBlob && jpgName) {
          await writeOne(jpgName, jpegBlob);
        }

        this.lastDiskWrite = {
          ok: true,
          matchId: ticket.id,
          filename: `bugs/${jsonName}`,
          dirName: this.dirName
        };
        this._notifyFolderState();
        return {
          ok: true,
          filename: `bugs/${jsonName}`,
          screenshotFile: jpgName ? `bugs/${jpgName}` : null,
          dirName: this.dirName
        };
      } catch (err) {
        return { ok: false, reason: (err && err.message) || 'write_failed' };
      }
    }

    async syncPlaytestReportsToFolder(overwriteExisting) {
      if (!this.dirHandle || this.dirPermission !== 'granted') {
        return { ok: false, written: 0, skipped: 0 };
      }
      let reports = [];
      try {
        const keys = ['bitter_orbit_playtest_sessions_v1', 'bitter_orbit_mobile_playtest_sessions_v1'];
        for (let ki = 0; ki < keys.length; ki++) {
          let parsed = [];
          if (HB.Storage && typeof HB.Storage.getJSON === 'function') {
            parsed = HB.Storage.getJSON(keys[ki], []);
          } else if (typeof global.localStorage !== 'undefined') {
            const raw = global.localStorage.getItem(keys[ki]);
            parsed = raw ? JSON.parse(raw) : [];
          }
          if (Array.isArray(parsed)) reports = reports.concat(parsed);
        }
      } catch (_) {
        reports = [];
      }
      let written = 0;
      let skipped = 0;
      for (let i = 0; i < reports.length; i++) {
        const rep = reports[i];
        if (!rep || !rep.sessionId) continue;
        const safeSid = String(rep.sessionId).replace(/[^a-zA-Z0-9_-]/g, '_');
        const jsonName = `playtest_${safeSid}.json`;
        if (!overwriteExisting) {
          let exists = false;
          try {
            await this.dirHandle.getFileHandle(jsonName, { create: false });
            exists = true;
          } catch (_) {
            exists = false;
          }
          if (exists) {
            skipped += 1;
            continue;
          }
        }
        const res = await this.writePlaytestReportToFolder(rep, null);
        if (res.ok) written += 1;
      }
      return { ok: true, written, skipped };
    }

    async syncAllToFolder(overwriteExisting) {
      if (!this.dirHandle || this.dirPermission !== 'granted') {
        return { ok: false, written: 0, skipped: 0 };
      }
      const logs = safeStorageGet();
      let written = 0;
      let skipped = 0;
      for (let i = 0; i < logs.length; i++) {
        const m = logs[i];
        const filename = makeMatchFilename(m);
        if (!overwriteExisting) {
          let exists = false;
          try {
            await this.dirHandle.getFileHandle(filename, { create: false });
            exists = true;
          } catch (_) {
            exists = false;
          }
          if (exists) {
            skipped += 1;
            continue;
          }
        }
        const res = await this.writeMatchToFolder(m);
        if (res.ok) written += 1;
      }
      const ptSync = await this.syncPlaytestReportsToFolder(overwriteExisting);
      return {
        ok: true,
        written: written + (ptSync.written || 0),
        skipped: skipped + (ptSync.skipped || 0)
      };
    }

    getLogs() {
      return safeStorageGet();
    }

    getCount() {
      return safeStorageGet().length;
    }

    getLatest() {
      if (this.lastSavedMatch) return this.lastSavedMatch;
      const logs = safeStorageGet();
      return logs.length > 0 ? logs[logs.length - 1] : null;
    }

    setNote(matchId, noteText) {
      const clean = String(noteText || '').trim().slice(0, 400);
      let targetMatch = null;
      if (this.lastSavedMatch && (!matchId || this.lastSavedMatch.id === matchId)) {
        this.lastSavedMatch.note = clean;
        targetMatch = this.lastSavedMatch;
      }
      const logs = safeStorageGet();
      let updated = false;
      for (let i = logs.length - 1; i >= 0; i--) {
        if (!matchId || logs[i].id === matchId) {
          logs[i].note = clean;
          if (!targetMatch) targetMatch = logs[i];
          updated = true;
          break;
        }
      }
      if (updated) {
        safeStorageSet(logs);
        if (targetMatch && this.dirHandle && this.dirPermission === 'granted') {
          const key = targetMatch.id;
          if (this._noteWriteTimers[key]) clearTimeout(this._noteWriteTimers[key]);
          const snapshot = Object.assign({}, targetMatch);
          this._noteWriteTimers[key] = setTimeout(() => {
            delete this._noteWriteTimers[key];
            this.writeMatchToFolder(snapshot);
          }, 400);
        }
      }
      return updated;
    }

    clearLogs() {
      this.lastSavedMatch = null;
      return safeStorageSet([]);
    }

    exportAllPayload() {
      const logs = safeStorageGet();
      const verInfo = getVersionInfo();
      return {
        exportedAt: new Date().toISOString(),
        version: verInfo.version,
        build: verInfo.build,
        matchCount: logs.length,
        matches: logs
      };
    }

    downloadAllJson() {
      const payload = JSON.stringify(this.exportAllPayload(), null, 2);
      const stamp = new Date().toISOString().slice(0, 10);
      const filename = `bitter_orbit_human_logs_${stamp}.json`;
      try {
        const blob = new Blob([payload], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        return true;
      } catch (_) {
        return false;
      }
    }

    buildGitHubIssueUrl(match) {
      const m = match || this.getLatest();
      if (!m) return `https://github.com/${GITHUB_REPO}/issues/new`;
      const enemySummary =
        m.enemies && m.enemies.length > 0
          ? m.enemies.length === 1
            ? `${m.enemies[0].shipClass} (${m.enemies[0].presetId || m.enemies[0].factionId})`
            : `${m.enemies.length}x hostiles`
          : 'hostiles';
      const verTag = m.version ? `v${m.version}` : m.build || 'dev';
      const title = `[Playtest ${verTag}] ${m.player.shipClass} (${m.player.presetId || m.player.factionId}) vs ${enemySummary} — ${m.outcome} (${m.durationSec}s)`;
      // Keep issue URL safely under browser GET limits (~5,500 chars) by trimming dense timeline if large
      const compact = Object.assign({}, m);
      if (compact.timeline && compact.timeline.length > 16) {
        const step = Math.ceil(compact.timeline.length / 16);
        compact.timeline = compact.timeline.filter((_, idx) => idx % step === 0 || idx === compact.timeline.length - 1);
      }
      const noteBlock = m.note ? `**Player Feedback:**\n${m.note}\n\n` : `**Player Feedback:**\n_(add notes here)_\n\n`;
      const body = `${noteBlock}**Match Summary (${verTag}):** ${m.outcome} in \`${m.durationSec}s\` | \`${m.player.factionId} ${m.player.shipClass}\` (${m.player.endHullPct}% hull left) vs ${enemySummary} | Avg dist \`${m.pacing.avgCombatDistM}m\`\n\n<details>\n<summary>Combat Telemetry JSON (${m.id})</summary>\n\n\`\`\`json\n${JSON.stringify(compact)}\n\`\`\`\n</details>`;
      return `https://github.com/${GITHUB_REPO}/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
    }
  }

  HB.BattleTelemetry = BattleTelemetry;
  HB.activeTelemetry = null;
})(window);
