#!/usr/bin/env node
'use strict';

/**
 * BITTER ORBIT — Headless Act 1 Mission Audit & Pacing Telemetry Simulator
 *
 * Runs REAL Campaign Act 1 missions (via CampaignManager + GameEngine) with an AI
 * stand-in piloting the player's ship at Skill Levels L1..L6 to objectively measure:
 *   - Initial enemy separation (m)
 *   - Time to first weapon exchange / damage (s) — checking the 20s+ lead-up target
 *   - Time until friendly Freighter takes first damage (Convoy Escort)
 *   - Win Rate %, Survival %, Avg Hull Remaining, Avg Duration across Player Levels L1..L6
 *   - Exact enemy pilot skill levels rolled in each mission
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

function simulateCampaignOp(env, seed, op, playerLevel, opts) {
  const { HB, game } = env;
  const options = opts || {};
  env.reseed(seed);

  // Configure campaign state so game.launchCampaignSortie runs identically to live play
  game.campaign.reset('treaty');
  game.campaign.state.act = 1;
  game.campaign.state.turn = options.turn || 1;
  game.campaign.state.selectedOpId = op.id;
  game.campaign.state.turnOps = [op];

  // Use standard Act 1 player Fighter loadout
  game.playerShipClass = 'fighter_mk1';
  game.selectedPrimary = options.primary || 'plasma_cannon';
  game.selectedSecondary = options.secondary || 'dumbfire_rocket';
  game.selectedSubsystems = { reactor: 'balanced', engine: 'balanced', shield: 'standard', armor: 'standard' };

  // Launch the op through exact production GameEngine path (skipping briefing modal)
  game.launchCampaignSortie(op, true);

  // Disable human input and pilot player with a Level-N FighterAI
  const p = game.world.player;
  const playerRole =
    op.gameMode === 'convoy' ? (op.convoySide === 'raid' ? 'raider' : 'escort') : 'skirmish';
  const diffTier = HB.getFighterPilotProfile(playerLevel).id;
  const playerAI = HB.createShipAI(p, {
    difficulty: diffTier,
    skillLevel: playerLevel,
    role: playerRole,
    useNeural: false
  });
  game._applyPlayerInputs = () => {};
  game.world.ais.unshift(playerAI);

  // Use ATTACK order once combat starts or ESCORT during approach? Keep default ESCORT to match real new-player default!
  if (options.fleetOrder) {
    game.setFleetOrder(options.fleetOrder);
  }

  const enemiesInit = game.world.ships.filter(
    (s) => s.team !== 'player' && s.team !== 'union' && !s.isOrbitalBase && !s.isFreighter
  );
  let minStartDist = Infinity;
  for (const e of enemiesInit) {
    const d = Math.hypot(e.body.x - p.body.x, e.body.y - p.body.y);
    if (d < minStartDist) minStartDist = d;
  }
  const enemyLevels = game.world.ais
    .filter((ai) => ai && ai.ship && ai.ship.team !== 'player' && ai.skillLevel)
    .map((ai) => ai.skillLevel);

  const dt = 1 / 60;
  const maxSeconds = options.maxSeconds || 120;
  const maxTicks = Math.round(maxSeconds / dt);

  let firstShotTime = null;
  let firstPlayerDmgTime = null;
  let firstFreighterDmgTime = null;
  let firstEnemyDmgTime = null;
  let ticks = 0;

  const initPlayerHull = p.hull;
  const freighters = (game.world.convoy && game.world.convoy.freighters) || [];
  const initFreighterHull = freighters.reduce((sum, f) => sum + f.hull, 0);
  const initEnemyHull = enemiesInit.reduce((sum, e) => sum + e.hull, 0);

  for (let t = 0; t < maxTicks; t++) {
    if (game.state !== 'PLAYING') break;
    // In station capture, if player stand-in suppresses station below 35%, steer player into capture ring so sim can complete Boarding!
    if (op.mode === 'station_capture' && game.world.capture && game.world.capture.station) {
      const ct = game.world.capture.station;
      const enemiesAlive = game.world.ships.filter(
        (s) => s.alive && s.team !== 'player' && !s.isOrbitalBase && s.team !== 'union'
      ).length;
      if (ct.alive && ct.hull <= (ct.captureSuppressHull || ct.maxHull * 0.35) && enemiesAlive === 0) {
        // Park inside capture ring
        const dx = ct.body.x - p.body.x;
        const dy = ct.body.y - p.body.y;
        const d = Math.hypot(dx, dy);
        if (d > 140) {
          p.controls.turn = playerAI._steerToward(Math.atan2(dy, dx));
          p.controls.thrust = 0.7;
          p.controls.firePrimary = false;
          p.controls.fireSecondary = false;
        } else {
          p.controls.thrust = 0;
          p.controls.firePrimary = false;
          p.controls.fireSecondary = false;
        }
      }
    }

    game._fixedUpdate(dt);
    ticks++;
    const now = ticks * dt;

    if (firstShotTime === null && game.world.projectiles && game.world.projectiles.length > 0) {
      const combatProj = game.world.projectiles.some((pr) => pr && pr.team !== 'union');
      if (combatProj) firstShotTime = now;
    }
    if (firstPlayerDmgTime === null && p.hull < initPlayerHull - 0.5) {
      firstPlayerDmgTime = now;
    }
    if (firstFreighterDmgTime === null && freighters.length > 0) {
      const curF = freighters.reduce((sum, f) => sum + (f.alive ? f.hull : 0), 0);
      if (curF < initFreighterHull - 0.5) firstFreighterDmgTime = now;
    }
    if (firstEnemyDmgTime === null && enemiesInit.length > 0) {
      const curE = enemiesInit.reduce((sum, e) => sum + (e.alive ? e.hull : 0), 0);
      if (curE < initEnemyHull - 0.5) firstEnemyDmgTime = now;
    }
  }

  // Determine win: either victory state, or Tier 1 achieved + player alive
  const tier1Clear = Boolean(game.world.tieredObjective && game.world.tieredObjective.tier1Done);
  const captureClear = Boolean(game.world.capture && game.world.capture.state === 'captured');
  const won =
    game.state === 'VICTORY' ||
    (p.alive && (tier1Clear || captureClear)) ||
    (p.alive &&
      op.mode !== 'station_capture' &&
      enemiesInit.every((e) => !e.alive) &&
      (op.mode !== 'keep_standing' || freighters.filter((f) => f.alive).length >= 2));

  return {
    won,
    playerAlive: p.alive,
    hullPct: p.alive ? p.hull / p.maxHull : 0,
    duration: ticks * dt,
    minStartDist: Number.isFinite(minStartDist) ? Math.round(minStartDist) : 0,
    firstShotTime,
    firstPlayerDmgTime,
    firstFreighterDmgTime,
    firstEnemyDmgTime,
    enemyLevels,
    endState: game.state
  };
}

function main() {
  const env = createEnv();
  const { HB, game } = env;
  const cd = HB.CampaignData;

  // Build representative Act 1 mission roster across turns & modes
  game.campaign.reset('treaty');
  const buildOp = (templateId, turn, isHard, arenaOverride) => {
    const tpl = cd.OP_TEMPLATES.find((t) => t.templateId === templateId);
    game.campaign.state.act = 1;
    game.campaign.state.turn = turn;
    const op = game.campaign._buildOpFromTemplate(
      tpl,
      arenaOverride || tpl.arenas[0],
      ['concord', 'freehold'],
      isHard ? 2 : 0,
      turn
    );
    if (isHard) {
      op.isUnderdog = true;
      // Re-run materialize with isUnderdog = true cleanly
      return game.campaign._materializeProceduralOp(Object.assign({}, op, { isUnderdog: true }));
    }
    return op;
  };

  const scenarios = [
    { name: 'T1 Deniable Raid (Normal)', turn: 1, op: buildOp('denial_skirmish', 1, false, 'open') },
    { name: 'T1 Belt Sweep (Normal)', turn: 1, op: buildOp('belt_patrol', 1, false, 'asteroids') },
    { name: 'T1 Deniable Raid (Hard)', turn: 1, op: buildOp('denial_skirmish', 1, true, 'open') },
    { name: 'T1 Convoy Ambush (Raid)', turn: 1, op: buildOp('convoy_ambush', 1, false, 'asteroids') },
    { name: 'T1 Keep It Standing (Escort)', turn: 1, op: buildOp('keep_standing', 1, false, 'asteroids') },
    { name: 'T2-3 Deniable Raid (Normal)', turn: 3, op: buildOp('denial_skirmish', 3, false, 'asteroids') },
    { name: 'T2-3 Hard Raid (+Corvette)', turn: 3, op: buildOp('denial_skirmish', 3, true, 'open') },
    { name: 'T2-3 Intact Capture (Normal)', turn: 2, op: buildOp('station_capture', 2, false, 'asteroids') },
    { name: 'T4 Deniable Raid (Normal)', turn: 4, op: buildOp('denial_skirmish', 4, false, 'open') },
    { name: 'T4 Hard Raid (Vet+Corv)', turn: 4, op: buildOp('denial_skirmish', 4, true, 'asteroids') },
    { name: 'T4 Intact Capture (Vet)', turn: 4, op: buildOp('station_capture', 4, false, 'planet') },
    { name: 'ACT 1 PIVOT: Belt Breakpoint', turn: 5, op: cd.buildPivotOp(1, 'treaty', {}) }
  ];

  const testLevels = [1, 2, 3, 4, 5, 6];
  const reps = 4;
  let seed = 80001;

  console.log('=== ACT 1 MISSION AUDIT — SIMULATOR TELEMETRY ===');
  const results = [];
  for (const sc of scenarios) {
    const levelWins = {};
    let sumStartDist = 0;
    let sumFirstShot = 0;
    let nFirstShot = 0;
    let sumFirstPDmg = 0;
    let nFirstPDmg = 0;
    let sumFirstFDmg = 0;
    let nFirstFDmg = 0;
    let sumDur = 0;
    let totalRuns = 0;
    const allEnemyLvls = new Set();

    for (const lv of testLevels) {
      let wins = 0;
      let alive = 0;
      for (let r = 0; r < reps; r++) {
        const res = simulateCampaignOp(env, seed++, sc.op, lv, { turn: sc.turn });
        if (res.won) wins++;
        if (res.playerAlive) alive++;
        sumStartDist += res.minStartDist;
        if (res.firstShotTime !== null) { sumFirstShot += res.firstShotTime; nFirstShot++; }
        if (res.firstPlayerDmgTime !== null) { sumFirstPDmg += res.firstPlayerDmgTime; nFirstPDmg++; }
        if (res.firstFreighterDmgTime !== null) { sumFirstFDmg += res.firstFreighterDmgTime; nFirstFDmg++; }
        sumDur += res.duration;
        totalRuns++;
        for (const el of res.enemyLevels) allEnemyLvls.add(el);
      }
      levelWins[lv] = {
        winPct: Math.round((wins / reps) * 100),
        alivePct: Math.round((alive / reps) * 100)
      };
    }

    const row = {
      name: sc.name,
      mode: sc.op.mode,
      arena: sc.op.arena,
      enemySkill: sc.op.enemySkill,
      enemyFleet: sc.op.enemyFleet,
      allyFleet: sc.op.allyFleet,
      enemyLvls: [...allEnemyLvls].sort((a, b) => a - b),
      avgStartDist: Math.round(sumStartDist / totalRuns),
      avgFirstShot: nFirstShot ? Number((sumFirstShot / nFirstShot).toFixed(1)) : null,
      avgFirstPDmg: nFirstPDmg ? Number((sumFirstPDmg / nFirstPDmg).toFixed(1)) : null,
      avgFirstFDmg: nFirstFDmg ? Number((sumFirstFDmg / nFirstFDmg).toFixed(1)) : null,
      avgDur: Number((sumDur / totalRuns).toFixed(1)),
      levelWins
    };
    results.push(row);

    const winStr = testLevels.map((lv) => `L${lv}:${String(levelWins[lv].winPct).padStart(3)}%`).join(' ');
    console.log(
      `${sc.name.padEnd(30)} | Dist:${String(row.avgStartDist).padStart(4)}m | 1stShot:${String(row.avgFirstShot ?? '-').padStart(4)}s | 1stPDmg:${String(row.avgFirstPDmg ?? '-').padStart(4)}s | 1stFDmg:${String(row.avgFirstFDmg ?? '-').padStart(4)}s | EnLv:[${row.enemyLvls.join(',')}] | ${winStr}`
    );
  }

  fs.writeFileSync(
    path.join(ROOT, 'tools', 'balance', 'act1_audit_data.json'),
    JSON.stringify(results, null, 2)
  );
  console.log('\nSaved detailed telemetry -> tools/balance/act1_audit_data.json');
}

main();
