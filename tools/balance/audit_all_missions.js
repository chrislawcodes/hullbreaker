#!/usr/bin/env node
'use strict';

/**
 * BITTER ORBIT — Full 3-Act Mission Balance & Pacing Simulator
 *
 * Audits Act 1 (Fighter), Act 2 (Corvette), Act 3 (Frigate), all 3 Major Battles (Pivots),
 * and Follow-Up missions under live Thermal Scanners & 40km Steep Planetary Gravity!
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..', '..');

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeMockCtx() {
  return new Proxy(
    {},
    {
      get(target, prop) {
        if (prop === 'measureText') return () => ({ width: 20 });
        if (prop === 'createRadialGradient' || prop === 'createLinearGradient') {
          return () => ({ addColorStop() {} });
        }
        return () => {};
      },
      set() {
        return true;
      }
    }
  );
}

function makeMockEl(id) {
  const classes = new Set();
  return {
    id,
    dataset: {},
    style: {},
    textContent: '',
    innerHTML: '',
    checked: true,
    value: '',
    width: 1280,
    height: 800,
    clientWidth: 1280,
    clientHeight: 800,
    className: '',
    classList: {
      add: (...c) => c.forEach((x) => classes.add(x)),
      remove: (...c) => c.forEach((x) => classes.delete(x)),
      toggle: (c, f) => {
        if (f === undefined) {
          if (classes.has(c)) classes.delete(c);
          else classes.add(c);
        } else if (f) classes.add(c);
        else classes.delete(c);
      },
      contains: (c) => classes.has(c)
    },
    appendChild: (c) => c,
    querySelector: () => makeMockEl('q'),
    querySelectorAll: () => [],
    addEventListener: () => {},
    contains: () => false,
    closest: () => null,
    getContext: () => makeMockCtx(),
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 800 }),
    focus: () => {},
    setAttribute: () => {}
  };
}

function createEnv() {
  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const scriptFiles = [...indexHtml.matchAll(/<script src="([^"]+)"><\/script>/g)]
    .map((m) => m[1].split('?')[0])
    .filter((f) => f !== 'js/main.js');

  let rng = mulberry32(1234);
  const seededMath = Object.create(Math);
  seededMath.random = () => rng();

  const elMap = new Map();
  const storage = new Map();
  const ctx = {
    window: {},
    devicePixelRatio: 1,
    innerWidth: 1280,
    innerHeight: 800,
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: (k) => storage.delete(k)
    },
    document: {
      getElementById: (id) => {
        if (!elMap.has(id)) elMap.set(id, makeMockEl(id));
        return elMap.get(id);
      },
      addEventListener: () => {},
      querySelectorAll: () => [],
      createElement: (tag) => makeMockEl(tag)
    },
    addEventListener: () => {},
    console,
    Math: seededMath,
    Date,
    performance: { now: () => 0 },
    requestAnimationFrame: () => {}
  };
  ctx.window = ctx;

  for (const rel of scriptFiles) {
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), ctx, { filename: rel });
  }
  const HB = ctx.Hullbreaker;
  const game = new HB.Game(ctx.document.getElementById('game-canvas'));
  game.hud.update = () => {};
  game.hud.setScreenState = () => {};
  game.hud.showCampaignDebrief = () => {};
  game.audio._canPlay = () => false;

  return {
    HB,
    game,
    reseed(seed) {
      rng = mulberry32(seed);
    }
  };
}

function simulateOp(env, seed, sc, playerLevel) {
  const { HB, game } = env;
  env.reseed(seed);

  game.campaign.reset('treaty');
  game.campaign.state.act = sc.act;
  game.campaign.state.turn = sc.turn;
  game.campaign.state.selectedOpId = sc.op.id;
  game.campaign.state.turnOps = [sc.op];
  if (sc.act >= 2) {
    game.campaign.state.unlockedHulls = ['fighter_mk1', 'corvette_mk1'];
    game.campaign.state.drydockLevels = { hull_plating: 2, reactor_tuning: 2, fire_control: 1 };
  }
  if (sc.act >= 3) {
    game.campaign.state.unlockedHulls = ['fighter_mk1', 'corvette_mk1', 'frigate_mk1'];
    game.campaign.state.drydockLevels = { hull_plating: 3, reactor_tuning: 3, fire_control: 2, escort_wing: 2 };
  }

  game.playerShipClass = sc.act === 3 ? 'frigate_mk1' : sc.act === 2 ? 'corvette_mk1' : 'fighter_mk1';
  if (game.playerShipClass === 'fighter_mk1') {
    game.selectedPrimary = 'ballistic_stream';
    game.selectedSecondary = 'dumbfire_rocket';
  } else if (game.playerShipClass === 'corvette_mk1') {
    game.corvettePreset = 'escort_flak';
    game.corvetteMounts = HB.Data.cloneCorvettePresetMounts('escort_flak');
  } else {
    game.frigatePreset = 'aegis_bastion';
    game.frigateMounts = HB.Data.cloneFrigatePresetMounts('aegis_bastion');
  }
  game.selectedSubsystems = { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'standard' };

  game.launchCampaignSortie(sc.op, true);

  const p = game.world.player;
  const playerRole =
    sc.op.gameMode === 'convoy' ? (sc.op.convoySide === 'raid' ? 'raider' : 'escort') : 'skirmish';
  const diffTier = HB.getFighterPilotProfile(playerLevel).id;
  const playerAI = HB.createShipAI(p, {
    difficulty: diffTier,
    skillLevel: playerLevel,
    role: playerRole,
    useNeural: false
  });
  game._applyPlayerInputs = () => {};
  game.world.ais.unshift(playerAI);

  const enemiesInit = game.world.ships.filter(
    (s) => s.team !== 'player' && s.team !== 'union' && !s.isOrbitalBase && !s.isFreighter
  );
  let minStartDist = Infinity;
  for (const e of enemiesInit) {
    const d = Math.hypot(e.body.x - p.body.x, e.body.y - p.body.y);
    if (d < minStartDist) minStartDist = d;
  }
  const enemyLevels = game.world.ais
    .filter((ai) => ai && ai.ship && ai.ship.team === 'enemy' && ai.skillLevel)
    .map((ai) => ai.skillLevel);

  const dt = 1 / 60;
  const maxSeconds = sc.act === 3 ? 160 : sc.act === 2 ? 140 : 120;
  const maxTicks = Math.round(maxSeconds / dt);

  let firstShotTime = null;
  let firstPlayerDmgTime = null;
  let ticks = 0;
  const initPlayerHull = p.hull;
  const freighters = (game.world.convoy && game.world.convoy.freighters) || [];

  const origUpdate = playerAI.update.bind(playerAI);
  playerAI.update = function (dtArg, shipsArg, projsArg, astsArg, convoyArg, planetsArg, fleetCtxArg) {
    if (sc.op.mode === 'station_capture' && game.world.capture && game.world.capture.station) {
      const ct = game.world.capture.station;
      const enemiesAlive = game.world.ships.filter(
        (s) => s.alive && s.team === 'enemy' && !s.isOrbitalBase && !s.isCaptureTarget
      ).length;
      if (ct.alive && (ct.captureState === 'suppressed' || ct.hull <= (ct.captureSuppressHull || ct.maxHull * 0.35)) && enemiesAlive === 0) {
        const dx = ct.body.x - p.body.x;
        const dy = ct.body.y - p.body.y;
        const d = Math.hypot(dx, dy);
        p.controls.firePrimary = false;
        p.controls.fireSecondary = false;
        p.controls.boost = false;
        if (d > 140) {
          p.controls.turn = playerAI._steerToward(Math.atan2(dy, dx));
          p.controls.thrust = d > 420 ? 1.0 : 0.45;
        } else {
          // Gently brake inside capture radius for 6.5s boarding
          const spd = Math.hypot(p.body.vx, p.body.vy);
          if (spd > 35) {
            p.controls.turn = playerAI._steerToward(Math.atan2(-p.body.vy, -p.body.vx));
            p.controls.thrust = 0.5;
          } else {
            p.controls.turn = 0;
            p.controls.thrust = 0;
          }
        }
        return;
      }
    }
    return origUpdate(dtArg, shipsArg, projsArg, astsArg, convoyArg, planetsArg, fleetCtxArg);
  };

  for (let t = 0; t < maxTicks; t++) {
    if (game.state !== 'PLAYING') break;

    game._fixedUpdate(dt);
    ticks++;
    const now = ticks * dt;

    if (firstShotTime === null && game.world.projectiles && game.world.projectiles.length > 0) {
      if (game.world.projectiles.some((pr) => pr && pr.team !== 'union')) firstShotTime = now;
    }
    if (firstPlayerDmgTime === null && p.hull < initPlayerHull - 0.5) {
      firstPlayerDmgTime = now;
    }
  }

  const tier1Clear = Boolean(game.world.tieredObjective && game.world.tieredObjective.tier1Done);
  const captureClear = Boolean(game.world.capture && game.world.capture.state === 'captured');
  const won =
    game.state === 'VICTORY' ||
    (p.alive && (tier1Clear || captureClear)) ||
    (p.alive &&
      sc.op.mode !== 'station_capture' &&
      enemiesInit.every((e) => !e.alive) &&
      (sc.op.mode !== 'keep_standing' || freighters.filter((f) => f.alive).length >= 2));

  return {
    won,
    playerAlive: p.alive,
    duration: ticks * dt,
    minStartDist: Number.isFinite(minStartDist) ? Math.round(minStartDist) : 0,
    firstShotTime,
    firstPlayerDmgTime,
    enemyLevels
  };
}

function main() {
  const env = createEnv();
  const { HB, game } = env;
  const cd = HB.CampaignData;

  const buildOp = (act, templateId, turn, isHard, arenaOverride) => {
    game.campaign.reset('treaty');
    game.campaign.state.act = act;
    game.campaign.state.turn = turn;
    const tpl = cd.OP_TEMPLATES.find((t) => t.templateId === templateId);
    const op = game.campaign._buildOpFromTemplate(
      tpl,
      arenaOverride || tpl.arenas[0],
      ['concord', 'freehold'],
      isHard ? 2 : 0,
      turn
    );
    if (isHard) {
      return game.campaign._materializeProceduralOp(Object.assign({}, op, { isUnderdog: true }));
    }
    return op;
  };

  const scenarios = [
    // ACT 1 (Fighter · Target L1-L6)
    { act: 1, name: 'A1 T1 Patrol (Normal)', turn: 1, levels: [1, 2, 4, 6], op: buildOp(1, 'denial_skirmish', 1, false, 'open') },
    { act: 1, name: 'A1 T1 Convoy Raid', turn: 1, levels: [1, 2, 4, 6], op: buildOp(1, 'convoy_ambush', 1, false, 'asteroids') },
    { act: 1, name: 'A1 T1 Convoy Escort', turn: 1, levels: [1, 2, 4, 6], op: buildOp(1, 'keep_standing', 1, false, 'asteroids') },
    { act: 1, name: 'A1 T3 Hard (+Light Corv)', turn: 3, levels: [2, 4, 6], op: buildOp(1, 'denial_skirmish', 3, true, 'open') },
    { act: 1, name: 'A1 T4 Capture (Planet)', turn: 4, levels: [2, 4, 6], op: buildOp(1, 'station_capture', 4, false, 'planet') },
    { act: 1, name: 'A1 PIVOT: Belt Breakpoint', turn: 5, levels: [3, 5, 6], op: cd.buildPivotOp(1, 'treaty', {}) },

    // ACT 2 (Corvette · Target L4-L8)
    { act: 2, name: 'A2 T6 Patrol (Normal)', turn: 6, levels: [4, 6, 8], op: buildOp(2, 'denial_skirmish', 6, false, 'asteroids') },
    { act: 2, name: 'A2 T6 Convoy Raid (Planet)', turn: 6, levels: [4, 6, 8], op: buildOp(2, 'convoy_ambush', 6, false, 'planet') },
    { act: 2, name: 'A2 T7 Hard Strike', turn: 7, levels: [4, 6, 8], op: buildOp(2, 'denial_skirmish', 7, true, 'open') },
    { act: 2, name: 'A2 T8 Station Capture', turn: 8, levels: [4, 6, 8], op: buildOp(2, 'station_capture', 8, false, 'planet') },
    { act: 2, name: 'A2 PIVOT: The Union Snaps', turn: 9, levels: [5, 7, 8], op: cd.buildPivotOp(2, 'treaty', {}) },

    // ACT 3 (Frigate · Target L6-L10)
    { act: 3, name: 'A3 T10 Patrol (Normal)', turn: 10, levels: [6, 8, 10], op: buildOp(3, 'denial_skirmish', 10, false, 'open') },
    { act: 3, name: 'A3 T11 Hard Fleet Clash', turn: 11, levels: [6, 8, 10], op: buildOp(3, 'denial_skirmish', 11, true, 'planet') },
    { act: 3, name: 'A3 T11 Convoy Escort', turn: 11, levels: [6, 8, 10], op: buildOp(3, 'keep_standing', 11, false, 'asteroids') },
    { act: 3, name: 'A3 FINALE: Aravel Gate Race', turn: 12, levels: [6, 8, 10], op: cd.buildPivotOp(3, 'treaty', { p1Clean: true }) }
  ];

  const reps = parseInt(process.env.REPS || '4', 10);
  const startIdx = parseInt(process.argv[2] || '0', 10);
  const endIdx = parseInt(process.argv[3] || String(scenarios.length), 10);
  let seed = 91001 + startIdx * 1000;

  if (startIdx === 0) console.log('=== BITTER ORBIT — FULL 3-ACT MISSION AUDIT ===');
  for (let si = startIdx; si < Math.min(endIdx, scenarios.length); si++) {
    const sc = scenarios[si];
    let sumDist = 0, sumShot = 0, nShot = 0, sumPDmg = 0, nPDmg = 0, sumDur = 0, total = 0;
    const enLvls = new Set();
    const lvStrs = [];

    for (const lv of sc.levels) {
      let wins = 0;
      for (let r = 0; r < reps; r++) {
        const res = simulateOp(env, seed++, sc, lv);
        if (res.won) wins++;
        sumDist += res.minStartDist;
        if (res.firstShotTime !== null) { sumShot += res.firstShotTime; nShot++; }
        if (res.firstPlayerDmgTime !== null) { sumPDmg += res.firstPlayerDmgTime; nPDmg++; }
        sumDur += res.duration;
        total++;
        for (const el of res.enemyLevels) enLvls.add(el);
      }
      lvStrs.push(`L${lv}:${String(Math.round((wins / reps) * 100)).padStart(3)}%`);
    }

    const avgDist = Math.round(sumDist / total);
    const avgShot = nShot ? (sumShot / nShot).toFixed(1) : '-';
    const avgPDmg = nPDmg ? (sumPDmg / nPDmg).toFixed(1) : '-';
    const avgDur = (sumDur / total).toFixed(1);
    const lvRange = [...enLvls].sort((a, b) => a - b);
    console.log(
      `${sc.name.padEnd(28)} | Dist:${String(avgDist).padStart(5)}m | 1stShot:${String(avgShot).padStart(4)}s | 1stDmg:${String(avgPDmg).padStart(4)}s | Dur:${String(avgDur).padStart(5)}s | EnLv:[${lvRange.join(',')}] | ${lvStrs.join(' ')}`
    );
  }
}

main();
