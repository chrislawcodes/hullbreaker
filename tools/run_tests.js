#!/usr/bin/env node
'use strict';

/**
 * Hullbreaker Fast Automated Test Suite
 *
 * Zero external npm dependencies. Runs:
 *   1. JS Syntax       — individual `node --check` on every game & tool script
 *   2. CSS Integrity   — balanced braces, no var() in url(), no broken rgba(var()), no undefined custom props
 *   2b. DOM-ID Contract — duplicate IDs in index.html + getElementById literals checked against HTML/JS IDs
 *   3. Weapons Spec    — `node tools/verify_weapons_spec.js`
 *   4. Standalone CSP  — `node tools/build_standalone.js <tmp>` + inline stylesheet check (skipped with --fast)
 *   5. Headless Tests  — unit & W1/W2/W3 regression tests via `tools/lib/headless.js`
 *   5b. Combat Resolution — hit resolver + ship damage layers (`tools/test_combat_resolution.js`)
 *   5c. Weapon Battery — turret slew/arcs, fire gating, bursts, charge, mines, magazines, rotary, stagger, MMB bank (`tools/test_weapon_battery.js`)
 *   6. Browser Smoke   — real Chromium Canvas/UI smoke via `tools/browser_smoke_test.py` (skipped with --fast)
 *
 * Usage:
 *   node tools/run_tests.js
 *   node tools/run_tests.js --fast
 *   node tools/run_tests.js --require-browser
 */

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');
const {
  createHeadlessGame,
  loadGame,
  getIndexScripts,
  makeMockClassList,
  makeMockEl,
  makeMockStorage
} = require('./lib/headless');

const ROOT = path.resolve(__dirname, '..');
const FAST = process.argv.includes('--fast');
const REQUIRE_BROWSER =
  process.argv.includes('--require-browser') || Boolean(process.env.CI);
const CSS_ALLOW_UNDEF = new Set(['--mod-accent', '--pt-vcol']);

function listJsFiles(dirRel) {
  const abs = path.join(ROOT, dirRel);
  if (!fs.existsSync(abs)) return [];
  return fs
    .readdirSync(abs)
    .filter((f) => f.endsWith('.js'))
    .sort()
    .map((f) => path.posix.join(dirRel, f));
}

function getIndexStylesheets() {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  return [...html.matchAll(/<link\s+rel="stylesheet"\s+href="([^"]+)"/gi)].map(
    (m) => m[1].split('?')[0]
  );
}

function stripCssComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

function runSuite(name, fn) {
  const t0 = process.hrtime.bigint();
  try {
    const detail = fn();
    const sec = Number(process.hrtime.bigint() - t0) / 1e9;
    if (detail && typeof detail === 'object' && detail.skipped) {
      const reason = detail.reason ? ` (${detail.reason})` : '';
      console.log(`SKIP  ${name.padEnd(32)} ${sec.toFixed(2)}s${reason}`);
      return { name, ok: true, skipped: true, sec };
    }
    const suffix = detail ? ` (${detail})` : '';
    console.log(`PASS  ${name.padEnd(32)} ${sec.toFixed(2)}s${suffix}`);
    return { name, ok: true, skipped: false, sec };
  } catch (err) {
    const sec = Number(process.hrtime.bigint() - t0) / 1e9;
    console.error(`FAIL  ${name.padEnd(32)} ${sec.toFixed(2)}s`);
    const msg = err && err.stack ? err.stack : String(err);
    for (const line of msg.split('\n')) {
      console.error(`      ${line}`);
    }
    return { name, ok: false, skipped: false, sec };
  }
}

function checkJsSyntax() {
  const ordered = [
    ...getIndexScripts(),
    'js/main.js',
    ...listJsFiles('tools/lib'),
    'tools/build_standalone.js',
    'tools/bump_versions.js',
    'tools/verify_weapons_spec.js',
    'tools/playtest_fighter_to_frigate.js',
    'tools/analyze_playtest_feedback.js',
    'tools/triage_bugs.js',
    'tools/structural_guard.js',
    ...listJsFiles('tools/balance')
  ];
  const seen = new Set();
  const files = [];
  for (const rel of ordered) {
    if (seen.has(rel)) continue;
    seen.add(rel);
    files.push(rel);
  }

  const failures = [];
  for (const rel of files) {
    const abs = path.join(ROOT, rel);
    if (!fs.existsSync(abs)) {
      failures.push(`${rel}: file not found`);
      continue;
    }
    try {
      execFileSync(process.execPath, ['--check', rel], { cwd: ROOT, stdio: 'pipe' });
    } catch (err) {
      const stderr = err.stderr ? String(err.stderr).trim() : err.message;
      failures.push(`${rel}: ${stderr}`);
    }
  }
  assert.strictEqual(
    failures.length,
    0,
    `Syntax errors in ${failures.length} file(s):\n${failures.join('\n')}`
  );
  return `${files.length} files`;
}

function checkCssIntegrity() {
  const sheets = getIndexStylesheets();
  assert.ok(sheets.length > 0, 'Expected at least 1 stylesheet in index.html');

  const combinedParts = [];
  for (const rel of sheets) {
    const abs = path.join(ROOT, rel);
    assert.ok(fs.existsSync(abs), `Missing stylesheet: ${rel}`);
    const stripped = stripCssComments(fs.readFileSync(abs, 'utf8'));

    // Balanced braces per file
    let depth = 0;
    let minDepth = 0;
    for (let i = 0; i < stripped.length; i++) {
      const ch = stripped[i];
      if (ch === '{') depth++;
      else if (ch === '}') {
        depth--;
        if (depth < minDepth) minDepth = depth;
      }
    }
    assert.strictEqual(
      depth === 0 && minDepth === 0,
      true,
      `Unbalanced braces in ${rel}: final depth=${depth}, minDepth=${minDepth}`
    );

    // Zero var(-- inside url(...)
    const badUrlMatch = stripped.match(/url\([^)]*var\(--[^)]*\)/i);
    assert.strictEqual(
      badUrlMatch,
      null,
      `Forbidden var(--...) inside url(...) in ${rel}: ${badUrlMatch && badUrlMatch[0]}`
    );

    combinedParts.push(stripped);
  }

  const combined = combinedParts.join('\n');

  // Collect custom property definitions and values
  const defs = new Map();
  for (const m of combined.matchAll(/(--[a-zA-Z0-9_-]+)\s*:\s*([^;{}]+);/g)) {
    defs.set(m[1], m[2].trim());
  }

  // Zero broken rgba(var(--...)) referencing undefined or non-RGB-triplet vars
  const brokenRgba = [];
  for (const m of combined.matchAll(/rgba\(\s*var\(\s*(--[a-zA-Z0-9_-]+)\s*(?:,[^)]*)?\)/gi)) {
    const name = m[1];
    if (!defs.has(name)) {
      brokenRgba.push(`${name} (undefined)`);
    } else if (!/^\d+\s*,\s*\d+\s*,\s*\d+$/.test(defs.get(name))) {
      brokenRgba.push(`${name} (value="${defs.get(name)}" is not an R,G,B triplet)`);
    }
  }
  assert.strictEqual(
    brokenRgba.length,
    0,
    `Broken rgba(var(...)) references: ${brokenRgba.join(', ')}`
  );

  // Zero undefined custom properties across combined sheets (allow-list runtime-injected vars)
  const undefVars = new Set();
  for (const m of combined.matchAll(/var\(\s*(--[a-zA-Z0-9_-]+)/g)) {
    const name = m[1];
    if (!defs.has(name) && !CSS_ALLOW_UNDEF.has(name)) {
      undefVars.add(name);
    }
  }
  assert.strictEqual(
    undefVars.size,
    0,
    `Undefined CSS custom properties: ${[...undefVars].sort().join(', ')}`
  );

  return `${sheets.length} sheets, ${defs.size} vars`;
}

function checkDomIdContract() {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const htmlIds = new Set();
  const duplicateIds = [];
  for (const m of html.matchAll(/\bid="([^"]+)"/g)) {
    const id = m[1];
    if (htmlIds.has(id)) {
      duplicateIds.push(id);
    } else {
      htmlIds.add(id);
    }
  }
  assert.strictEqual(
    duplicateIds.length,
    0,
    `Duplicate id attributes in index.html: ${[...new Set(duplicateIds)].join(', ')}`
  );

  const seen = new Set();
  const scripts = [];
  for (const rel of [...getIndexScripts(), 'js/main.js']) {
    if (seen.has(rel)) continue;
    seen.add(rel);
    scripts.push(rel);
  }

  const dynamicIds = new Set();
  const refs = [];
  for (const rel of scripts) {
    const raw = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    // Blank out block comments while preserving line numbers
    const noBlock = raw.replace(/\/\*[\s\S]*?\*\//g, (blk) => blk.replace(/[^\n]/g, ' '));
    const lines = noBlock.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();
      if (trimmed.startsWith('//') || trimmed.startsWith('*')) continue;

      for (const dm of line.matchAll(/\bid=["'`]([A-Za-z0-9_-]+)["'`]|\.id\s*=\s*['"]([A-Za-z0-9_-]+)['"]/g)) {
        dynamicIds.add(dm[1] || dm[2]);
      }
      for (const rm of line.matchAll(/document\.getElementById\(\s*['"]([^'"]+)['"]\s*\)/g)) {
        refs.push({ rel, line: i + 1, id: rm[1] });
      }
    }
  }

  const missing = refs.filter((r) => !htmlIds.has(r.id) && !dynamicIds.has(r.id));
  assert.strictEqual(
    missing.length,
    0,
    `Missing DOM IDs referenced by getElementById:\n${missing
      .map((m) => `  ${m.rel}:${m.line} -> #${m.id}`)
      .join('\n')}`
  );

  return `${refs.length} refs (${htmlIds.size} HTML + ${dynamicIds.size} dynamic IDs)`;
}

function checkStructuralGuard() {
  let stdout = '';
  try {
    stdout = execFileSync(process.execPath, ['tools/structural_guard.js'], {
      cwd: ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe']
    });
  } catch (err) {
    const out = [err.stdout, err.stderr].filter(Boolean).map(String).join('\n').trim();
    throw new Error(`structural_guard.js failed:\n${out}`);
  }
  const lines = String(stdout || '')
    .trim()
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const lastLine = lines[lines.length - 1] || '';
  assert.strictEqual(
    lastLine,
    'VERDICT: PASS',
    `structural_guard.js exited 0 without explicit "VERDICT: PASS" final line (got: ${JSON.stringify(lastLine)})`
  );
  const summaryLine = lines.find((l) => l.startsWith('STRUCTURAL_GUARD_OK')) || '';
  const m = summaryLine.match(/STRUCTURAL_GUARD_OK\s*\(([^)]+)\)/);
  return m ? m[1] : 'VERDICT: PASS';
}

function checkWeaponsSpec() {
  let stdout = '';
  try {
    stdout = execFileSync(process.execPath, ['tools/verify_weapons_spec.js'], {
      cwd: ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe']
    });
  } catch (err) {
    const out = [err.stdout, err.stderr].filter(Boolean).map(String).join('\n').trim();
    throw new Error(`verify_weapons_spec.js failed:\n${out}`);
  }
  assert.ok(
    String(stdout || '').includes('[WEAPONS SPEC OK]'),
    'verify_weapons_spec.js exited 0 without printing explicit [WEAPONS SPEC OK] verdict'
  );
  return 'VERDICT: [WEAPONS SPEC OK]';
}

function checkStandaloneBundle() {
  const sheets = getIndexStylesheets();
  const tmpPath = path.join(
    os.tmpdir(),
    `hullbreaker-standalone-test-${process.pid}-${Date.now()}.html`
  );
  try {
    let stdout = '';
    try {
      stdout = execFileSync(process.execPath, ['tools/build_standalone.js', tmpPath], {
        cwd: ROOT,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe']
      });
    } catch (err) {
      const out = [err.stdout, err.stderr].filter(Boolean).map(String).join('\n').trim();
      throw new Error(`build_standalone.js failed:\n${out}`);
    }
    assert.ok(
      String(stdout || '').includes('[CSP VERIFY OK]'),
      'build_standalone.js exited 0 without printing explicit [CSP VERIFY OK] verdict'
    );
    assert.ok(fs.existsSync(tmpPath), 'Standalone bundle file was not created');
    const html = fs.readFileSync(tmpPath, 'utf8');
    for (const rel of sheets) {
      const marker = `<style data-sheet="${rel}">`;
      assert.ok(html.includes(marker), `Missing inlined stylesheet marker: ${marker}`);
    }
    return `${sheets.length} sheets inlined, ${(Buffer.byteLength(html, 'utf8') / 1024).toFixed(0)} KB`;
  } finally {
    try {
      fs.unlinkSync(tmpPath);
    } catch (_) {
      // Ignore cleanup error if file was not created
    }
  }
}

function makeFakeAudioContext() {
  const toneRamps = [];
  const makeParam = (initial = 0) => ({
    value: initial,
    setValueAtTime: () => {},
    linearRampToValueAtTime: (val, t) => {
      toneRamps.push({ val, t });
    },
    exponentialRampToValueAtTime: () => {},
    setTargetAtTime: () => {},
    cancelScheduledValues: () => {}
  });
  const makeNode = () => ({
    connect: () => {},
    disconnect: () => {},
    start: () => {},
    stop: () => {},
    gain: makeParam(1),
    frequency: makeParam(440),
    Q: makeParam(1),
    playbackRate: makeParam(1),
    pan: makeParam(0),
    type: 'sine',
    buffer: null,
    loop: false
  });
  const ctx = {
    currentTime: 1.0,
    sampleRate: 44100,
    destination: makeNode(),
    createGain: () => makeNode(),
    createOscillator: () => makeNode(),
    createBiquadFilter: () => makeNode(),
    createBufferSource: () => makeNode(),
    createStereoPanner: () => makeNode(),
    createBuffer: (_ch, len) => ({
      getChannelData: () => new Float32Array(len)
    })
  };
  return { ctx, out: makeNode(), toneRamps };
}

function makeEmptyContainer() {
  return {
    innerHTML: '',
    children: [],
    querySelector: () => null,
    querySelectorAll: () => []
  };
}

function makeToggleEl() {
  const attrs = new Map();
  return {
    classList: makeMockClassList(['hidden']),
    setAttribute: (k, v) => attrs.set(k, String(v)),
    getAttribute: (k) => (attrs.has(k) ? attrs.get(k) : null)
  };
}

function runHeadlessUnitAndRegressionTests() {
  const checks = [];
  const check = (label, fn) => {
    fn();
    checks.push(label);
  };
  const deepEq = (actual, expected, msg) => {
    assert.deepStrictEqual(
      JSON.parse(JSON.stringify(actual)),
      JSON.parse(JSON.stringify(expected)),
      msg
    );
  };

  // Shared headless game environment for most tests
  const env = createHeadlessGame({ seed: 1337, localStorage: true, mockImage: true });
  const { HB, game } = env;

  check('HB.Math', () => {
    const M = HB.Math;
    assert.ok(Math.abs(M.lerpAngle(0, Math.PI * 0.5, 0) - 0) < 1e-9);
    assert.ok(Math.abs(M.lerpAngle(0, Math.PI * 0.5, 1) - Math.PI * 0.5) < 1e-9);
    assert.ok(Math.abs(M.lerpAngle(0, Math.PI * 0.5, 0.5) - Math.PI * 0.25) < 1e-9);
    // Shortest arc across +/-PI seam
    const wrapped = M.lerpAngle(Math.PI - 0.1, -Math.PI + 0.1, 0.5);
    assert.ok(Math.abs(Math.abs(wrapped) - Math.PI) < 1e-6, `Expected near +/-PI, got ${wrapped}`);

    assert.strictEqual(M.rayCircleIntersect(0, 0, 1, 0, 100, 50, 0, 10), 40);
    assert.strictEqual(M.rayCircleIntersect(50, 0, 1, 0, 100, 50, 0, 10), 0);
    assert.strictEqual(M.rayCircleIntersect(0, 0, 1, 0, 100, 50, 30, 10), null);
    assert.strictEqual(M.rayCircleIntersect(0, 0, 1, 0, 30, 50, 0, 10), null);
  });

  check('HB.Storage', () => {
    const S = HB.Storage;
    env.global.localStorage.clear();
    assert.strictEqual(S.setJSON('hb_test_obj', { a: 1, b: [2, 3] }), true);
    deepEq(S.getJSON('hb_test_obj', null), { a: 1, b: [2, 3] });
    env.global.localStorage.setItem('hb_bad_json', '{not-json');
    deepEq(S.getJSON('hb_bad_json', { ok: false }), { ok: false });
    deepEq(S.getJSON('hb_missing', 'fallback'), 'fallback');

    let calls = 0;
    assert.strictEqual(S.once('hb_once_key', () => calls++), true);
    assert.strictEqual(S.once('hb_once_key', () => calls++), false);
    assert.strictEqual(calls, 1);

    // Safe degradation when localStorage is absent
    const bare = loadGame({ seed: 2, localStorage: false, files: ['js/engine/storage.js'] });
    const BS = bare.HB.Storage;
    assert.strictEqual(BS.getItem('x'), null);
    assert.strictEqual(BS.setItem('x', '1'), false);
    assert.strictEqual(BS.removeItem('x'), false);
    deepEq(BS.getJSON('x', { d: 1 }), { d: 1 });
    assert.strictEqual(BS.setJSON('x', { d: 2 }), false);
    let ran = 0;
    assert.strictEqual(BS.once('x', () => ran++), true);
    assert.strictEqual(ran, 1);
  });

  check('HB.Draw.ensureHiDPI & HB.Geom.quadArcs', () => {
    const prevDpr = env.global.devicePixelRatio;
    try {
      env.global.devicePixelRatio = 4;
      const canvas = makeMockEl('hidpi-test');
      canvas.width = 100;
      canvas.height = 50;
      const r1 = HB.Draw.ensureHiDPI(canvas, 200, 100, 2);
      assert.strictEqual(r1.dpr, 2, 'DPR should clamp to maxDpr=2');
      assert.strictEqual(r1.width, 400);
      assert.strictEqual(r1.height, 200);
      assert.strictEqual(r1.resized, true);
      assert.strictEqual(canvas.width, 400);
      assert.strictEqual(canvas.height, 200);

      const r2 = HB.Draw.ensureHiDPI(canvas, 200, 100, 2);
      assert.strictEqual(r2.resized, false);
    } finally {
      env.global.devicePixelRatio = prevDpr;
    }

    const armor = {
      frontHalfRad: 0.7,
      rearHalfRad: 0.5,
      front: 80,
      maxFront: 100,
      right: 90,
      maxRight: 100,
      rear: 60,
      maxRear: 100,
      left: 70,
      maxLeft: 100
    };
    const arcs = HB.Geom.quadArcs(armor, 0.1);
    deepEq(arcs.map((a) => a.key), ['front', 'right', 'rear', 'left']);
    assert.ok(Math.abs(arcs[0].start - (-0.7 + 0.1)) < 1e-9);
    assert.ok(Math.abs(arcs[0].end - (0.7 - 0.1)) < 1e-9);
    assert.ok(Math.abs(arcs[2].start - (Math.PI - 0.5 + 0.1)) < 1e-9);
    assert.ok(Math.abs(arcs[2].end - (Math.PI + 0.5 - 0.1)) < 1e-9);
    assert.strictEqual(arcs[0].val, 80);
    assert.strictEqual(arcs[3].max, 100);
  });

  check('HB.Physics.accumulateGravity & Planet.getGravityAccelAt', () => {
    const planet = new HB.Planet({ x: 0, y: 0, radius: 1000, mass: 10000 });
    const gOut = { ax: 0, ay: 0, mag: 0, dirX: 0, dirY: 1, dist: 0, altitude: 0 };
    const g1 = planet.getGravityAccelAt(2000, 0, gOut);
    assert.strictEqual(g1, gOut, 'Planet.getGravityAccelAt should return out when provided');
    assert.ok(g1.ax < 0 && Math.abs(g1.ay) < 1e-9 && g1.mag > 0);
    const g2 = planet.getGravityAccelAt(2000, 0);
    const g3 = planet.getGravityAccelAt(2000, 0);
    assert.notStrictEqual(g2, g3, 'Planet.getGravityAccelAt should allocate fresh object when omitted');
    assert.ok(Math.abs(g2.ax - g1.ax) < 1e-9);

    const aOut = { ax: 0, ay: 0 };
    const a1 = HB.Physics.accumulateGravity(2000, 0, [planet], 1, true, aOut);
    assert.strictEqual(a1, aOut, 'accumulateGravity should return out when provided');
    assert.ok(Math.abs(a1.ax - g1.ax) < 1e-9);
    const a2 = HB.Physics.accumulateGravity(2000, 0, [planet], 1, true);
    const a3 = HB.Physics.accumulateGravity(2000, 0, [planet], 1, true);
    assert.notStrictEqual(a2, a3, 'accumulateGravity should allocate fresh object when omitted');
    assert.ok(Math.abs(a2.ax - a1.ax) < 1e-9);
  });

  check('HB.WeaponBattery / pendingDischarges / _drainShipQueue', () => {
    const ship = new HB.Ship({ shipDefId: 'corvette_mk1', x: 0, y: 0, team: 'player' });
    ship.queueDischarge('lance', { seq: 1 });
    ship.queueDischarge('lance', { seq: 2 });
    ship.queueDischarge('lance', { seq: 3 });

    const seen = [];
    ship.drainDischarges('lance', (ev) => seen.push(ev.seq));
    deepEq(seen, [1, 2, 3]);

    const seenAgain = [];
    ship.drainDischarges('lance', (ev) => seenAgain.push(ev.seq));
    deepEq(seenAgain, []);

    // Verify _drainShipQueue legacy compat shim
    const prevShips = game.world.ships;
    try {
      game.world.ships = [ship];
      ship.queueDischarge('lance', { seq: 10 });
      ship.queueDischarge('lance', { seq: 20 });
      const shimSeen = [];
      game._drainShipQueue('pendingLanceDischarges', (_s, req) => shimSeen.push(req.seq));
      deepEq(shimSeen, [10, 20]);
    } finally {
      game.world.ships = prevShips;
    }
  });

  check('HB.WeaponBehaviors.phases', () => {
    deepEq(HB.WeaponBehaviors.phases.prePhysics, ['vortex', 'tractor']);
    deepEq(HB.WeaponBehaviors.phases.postCollision, [
      'beam',
      'lance',
      'spinal',
      'ppd',
      'tether',
      'cone',
      'ecm',
      'decoy',
      'capital_ion',
      'cloak',
      'arc'
    ]);
  });

  check('W1/W2 regression (beam shields, diplomacy, contact point, checkHitShip)', () => {
    const shooter = new HB.Ship({ shipDefId: 'corvette_mk1', x: 0, y: 0, angle: 0, team: 'player' });
    const target = new HB.Ship({ shipDefId: 'corvette_mk1', x: 300, y: 0, angle: 0, team: 'enemy' });
    assert.ok(target.hasQuadShields && target.shields, 'Target corvette should have quad shields');

    // Target faces right (+X); shooter is at -X (rear arc). Side arc is +/-Y.
    const rearContactUp = game._shipContactPoint.call(game, target, 0, 0);
    assert.strictEqual(rearContactUp.onShield, true);
    assert.strictEqual(rearContactUp.contactR, target.def.shieldRadius);

    const sideContactUp = game._shipContactPoint.call(game, target, 300, 200);
    assert.strictEqual(sideContactUp.onShield, true);
    assert.strictEqual(sideContactUp.contactR, target.def.shieldRadius);

    target.shields.rear = 0;
    target.shields.downTimers.rear = 2.0;
    const rearContactDown = game._shipContactPoint.call(game, target, 0, 0);
    assert.strictEqual(rearContactDown.onShield, false);
    assert.strictEqual(rearContactDown.contactR, target.body.radius);

    // Continuous beam respects 4-quadrant shields (side/rear blocked) and diplomacy
    const origShips = game.world.ships;
    const origAst = game.world.asteroids;
    const origPlanets = game.world.planets;
    const origProjs = game.world.projectiles;
    const origDip = game.world.diplomacy;
    try {
      game.world.asteroids = [];
      game.world.planets = [];
      game.world.projectiles = [];

      const beamTarget = new HB.Ship({
        shipDefId: 'corvette_mk1',
        x: 300,
        y: 0,
        angle: 0,
        team: 'enemy'
      });
      const beamSlot = shooter.weapons[0];
      assert.ok(beamSlot, 'Shooter should have at least 1 weapon slot');
      const ionBeamDef = Object.assign({}, HB.Data.WEAPONS.channeled_laser, {
        range: 700,
        damageType: 'ion',
        isIon: true,
        damagePerSec: 100,
        shieldMult: 0
      });
      const savedSlot = {
        def: beamSlot.def,
        beamActive: beamSlot.beamActive,
        worldAimAngle: beamSlot.worldAimAngle,
        beamData: beamSlot.beamData
      };
      beamSlot.def = ionBeamDef;
      beamSlot.beamActive = true;
      beamSlot.worldAimAngle = 0;
      beamSlot.beamSparkTimer = 10;
      beamSlot.beamRippleTimer = 10;
      beamSlot.beamCalloutTimer = 10;

      // Rear quad shield up -> beam hits shield (rear blocked)
      game.world.ships = [shooter, beamTarget];
      game.world.diplomacy = { unionHostileToPlayer: false };
      const rearHullBefore = beamTarget.hull;
      game._updateActiveBeams(0.05);
      assert.strictEqual(beamSlot.beamData.hitType, 'shield', 'Rear quad shield should intercept beam');
      assert.strictEqual(beamTarget.hull, rearHullBefore, 'Ion Cannon blocked by rear shield must not damage hull');

      // Side quad shield up -> beam from +Y hits side shield
      beamTarget.body.x = 300;
      beamTarget.body.y = 0;
      beamTarget.body.angle = Math.PI * 0.5;
      const sideHullBefore = beamTarget.hull;
      game._updateActiveBeams(0.05);
      assert.strictEqual(beamSlot.beamData.hitType, 'shield', 'Side quad shield should intercept beam');
      assert.strictEqual(beamTarget.hull, sideHullBefore, 'Ion Cannon blocked by side shield must not damage hull');

      // Union diplomacy: neutral Union ship skipped when unionHostileToPlayer=false, hit when true
      const unionShip = new HB.Ship({
        shipDefId: 'corvette_mk1',
        x: 300,
        y: 0,
        angle: 0,
        team: 'union'
      });
      game.world.ships = [shooter, unionShip];
      game.world.diplomacy = { unionHostileToPlayer: false };
      game._updateActiveBeams(0.05);
      assert.strictEqual(beamSlot.beamData.hitTarget, null, 'Beam must skip neutral Union ship');

      game.world.diplomacy = { unionHostileToPlayer: true };
      game._updateActiveBeams(0.05);
      assert.strictEqual(beamSlot.beamData.hitTarget, unionShip, 'Beam must hit provoked Union ship');

      // Restore slot
      Object.assign(beamSlot, savedSlot);

      // Projectile.checkHitShip diplomacy + non-quad depleted/cloaked shield tests
      const proj = new HB.Projectile({
        x: 260,
        y: 0,
        vx: 500,
        vy: 0,
        team: 'player',
        weapon: HB.Data.WEAPONS.railgun || HB.Data.WEAPONS.autocannon,
        owner: shooter
      });
      proj.prevX = 240;
      proj.prevY = 0;
      assert.strictEqual(
        proj.checkHitShip(unionShip, { unionHostileToPlayer: false }),
        false,
        'Projectile must ignore neutral Union ship'
      );
      assert.strictEqual(
        proj.checkHitShip(unionShip, { unionHostileToPlayer: true }),
        true,
        'Projectile must hit provoked Union ship'
      );

      const nonQuad = new HB.Ship({
        shipDefId: 'corvette_mk1',
        x: 300,
        y: 0,
        angle: Math.PI,
        team: 'enemy'
      });
      nonQuad.hasQuadShields = false;
      nonQuad.shieldActive = true;
      nonQuad.energy = 100;
      nonQuad.cloaked = false;
      // Put segment strictly between shieldRadius (132) and hull radius (92)
      const outer = nonQuad.body.x - nonQuad.def.shieldRadius + 8;
      proj.prevX = outer;
      proj.x = outer + 6;
      assert.strictEqual(
        proj.checkHitShip(nonQuad, { unionHostileToPlayer: false }),
        true,
        'Active non-quad front shield should intercept at shieldRadius'
      );
      nonQuad.energy = 0;
      assert.strictEqual(
        proj.checkHitShip(nonQuad, { unionHostileToPlayer: false }),
        false,
        'Depleted non-quad shield must not intercept at shieldRadius'
      );
      nonQuad.energy = 100;
      nonQuad.cloaked = true;
      assert.strictEqual(
        proj.checkHitShip(nonQuad, { unionHostileToPlayer: false }),
        false,
        'Cloaked non-quad ship must not intercept at shieldRadius'
      );
    } finally {
      game.world.ships = origShips;
      game.world.asteroids = origAst;
      game.world.planets = origPlanets;
      game.world.projectiles = origProjs;
      game.world.diplomacy = origDip;
    }
  });

  check('W3 regression (_computePlanetSafety & _detonateProjectile)', () => {
    const ship = new HB.Ship({
      shipDefId: 'fighter_mk1',
      x: 1200,
      y: 0,
      vx: -50,
      vy: 0,
      team: 'enemy'
    });
    const ai = new HB.FighterAI(ship);
    const planet = new HB.Planet({ x: 0, y: 0, radius: 1000, mass: 10000 });
    let calls = 0;
    const origFn = planet.getGravityAccelAt.bind(planet);
    planet.getGravityAccelAt = (x, y, out) => {
      calls++;
      return origFn(x, y, out);
    };
    const res = ai._computePlanetSafety([planet]);
    assert.ok(calls >= 1, 'FighterAI._computePlanetSafety must call Planet.getGravityAccelAt');
    assert.strictEqual(res.active, true);

    // _detonateProjectile triggers isSplashDetonator on ship hit, NOT on expiry
    let splashCalls = 0;
    const origSplash = game._detonateSplashProjectile;
    try {
      game._detonateSplashProjectile = () => {
        splashCalls++;
      };
      const fakeProj = {
        x: 0,
        y: 0,
        isMine: false,
        weapon: {
          isSplashDetonator: true,
          category: 'kinetic',
          splashRadius: 90,
          color: '#ffaa00'
        }
      };
      game._detonateProjectile(fakeProj, { reason: 'expiry' });
      assert.strictEqual(splashCalls, 0, 'isSplashDetonator must NOT splash on expiry');
      game._detonateProjectile(fakeProj, { reason: 'impact' });
      assert.strictEqual(splashCalls, 1, 'isSplashDetonator MUST splash on impact/ship hit');
    } finally {
      game._detonateSplashProjectile = origSplash;
    }
  });

  check('AudioEngine (_tone, _playRecipe, audio_music)', () => {
    const audio = new HB.AudioEngine();
    const { ctx, out, toneRamps } = makeFakeAudioContext();
    audio.ctx = ctx;
    audio.unlocked = true;
    audio.muted = false;
    audio.masterGain = out;
    audio.sfxHeroBus = out;
    audio.sfxWorldBus = out;
    audio.busInput = out;
    audio.noiseBuffer = ctx.createBuffer(1, 256);
    audio._canPlay = () => true;
    audio._createOutNode = () => out;

    // Options object with atk: 0
    toneRamps.length = 0;
    audio._tone({ out, type: 'sine', f0: 440, f1: 220, dur: 0.2, gain: 0.5, atk: 0 });
    assert.ok(toneRamps.length >= 1, '_tone(opts) should schedule linear ramp');
    assert.strictEqual(toneRamps[0].t, ctx.currentTime, 'atk: 0 must not fall back to default attack');

    // Positional args with atk: 0
    toneRamps.length = 0;
    audio._tone(out, 'triangle', 320, 160, 0.25, 0.4, 0, null, 0);
    assert.ok(toneRamps.length >= 1, '_tone(positional) should schedule linear ramp');
    assert.strictEqual(toneRamps[0].t, ctx.currentTime, 'positional atk: 0 must be respected');

    // _playRecipe
    toneRamps.length = 0;
    audio._playRecipe('railgunCharge', { scale: 1, duration: 0.3 });
    assert.ok(toneRamps.length >= 1, '_playRecipe("railgunCharge") should emit synth ramps');

    // audio_music.js methods present
    for (const m of [
      '_initMusicEngine',
      'getMusicState',
      'notifyMusicCombat',
      '_scheduleMusicStep',
      'updateMusic'
    ]) {
      assert.strictEqual(typeof audio[m], 'function', `Missing AudioEngine music method: ${m}`);
    }
  });

  check('HUDController (stepper rows, popover mutex, formatShipClassWord)', () => {
    const hud = game.hud;
    const allyBox = makeEmptyContainer();
    const enemyBox = makeEmptyContainer();
    const origAlly = hud.elPickerAllyFleet;
    const origEnemy = hud.elPickerEnemyFleet;
    try {
      hud.elPickerAllyFleet = allyBox;
      hud.elPickerEnemyFleet = enemyBox;
      hud._renderFleetStepperRows();
      const allyRows = (allyBox.innerHTML.match(/class="fleet-stepper-row[^"]*"\s+data-fleet="ally"/g) || []).length;
      const enemyRows = (enemyBox.innerHTML.match(/class="fleet-stepper-row[^"]*"\s+data-fleet="enemy"/g) || []).length;
      assert.strictEqual(allyRows, 6, `Expected 6 ally stepper rows, got ${allyRows}`);
      assert.strictEqual(enemyRows, 6, `Expected 6 enemy stepper rows, got ${enemyRows}`);
    } finally {
      hud.elPickerAllyFleet = origAlly;
      hud.elPickerEnemyFleet = origEnemy;
    }

    // Popover mutual exclusion
    const savedPop = {
      guideOpen: hud.guideOpen,
      logsOpen: hud.logsOpen,
      elGuidePopover: hud.elGuidePopover,
      elBtnGuide: hud.elBtnGuide,
      elLogsPopover: hud.elLogsPopover,
      elBtnLogs: hud.elBtnLogs
    };
    try {
      hud.elGuidePopover = makeToggleEl();
      hud.elBtnGuide = makeToggleEl();
      hud.elLogsPopover = makeToggleEl();
      hud.elBtnLogs = makeToggleEl();
      hud.setGuideOpen(true);
      assert.strictEqual(hud.guideOpen, true);
      assert.strictEqual(hud.logsOpen, false);
      assert.strictEqual(hud.elGuidePopover.classList.contains('hidden'), false);
      assert.strictEqual(hud.elLogsPopover.classList.contains('hidden'), true);
      assert.strictEqual(hud.elBtnGuide.getAttribute('aria-expanded'), 'true');
      hud.setLogsOpen(true);
      assert.strictEqual(hud.logsOpen, true);
      assert.strictEqual(hud.guideOpen, false);
      assert.strictEqual(hud.elLogsPopover.classList.contains('hidden'), false);
      assert.strictEqual(hud.elGuidePopover.classList.contains('hidden'), true);
      hud.setLogsOpen(false);
      assert.strictEqual(hud.logsOpen, false);
    } finally {
      Object.assign(hud, savedPop);
    }

    // formatShipClassWord across all 6 hulls
    const fmt = HB.HudHelpers.formatShipClassWord;
    const expected = [
      ['fighter_mk1', 'FIGHTER', 'FIGHTERS', 'Fighter'],
      ['bomber_mk1', 'BOMBER', 'BOMBERS', 'Bomber'],
      ['corvette_mk1', 'CORVETTE', 'CORVETTES', 'Corvette'],
      ['frigate_mk1', 'FRIGATE', 'FRIGATES', 'Frigate'],
      ['destroyer_mk1', 'DESTROYER', 'DESTROYERS', 'Destroyer'],
      ['cruiser_mk1', 'CRUISER', 'CRUISERS', 'Cruiser']
    ];
    for (const [id, sing, plur, title] of expected) {
      assert.strictEqual(fmt(id, false, false), sing);
      assert.strictEqual(fmt(id, true, false), plur);
      assert.strictEqual(fmt(id, false, true), title);
    }
  });

  check('Renderer + EffectsManager + HullParts', () => {
    game.startNewMatch();
    game._fixedUpdate(1 / 60);
    game._renderFrame();
    game.effects.spawnVortexBloom(100, 100, 60, '#a78bfa');
    game.effects.spawnFlakAirburst(150, 120, 75, '#ffaa44');

    const layout = HB.HullParts.getShipLayout('corvette_mk1', 42);
    assert.ok(layout && typeof layout === 'object', 'HullParts.getShipLayout should return layout');
    assert.strictEqual(typeof HB.HullParts.pointInPoly, 'function');
    assert.strictEqual(typeof HB.HullParts.snapshotMounts, 'function');
    assert.strictEqual(typeof HB.HullParts.filterMountsInPart, 'function');
  });

  check('tools/lib/{stats,loadouts,ladder,genome}', () => {
    const stats = require('./lib/stats');
    const loadouts = require('./lib/loadouts');
    const ladder = require('./lib/ladder');
    const genome = require('./lib/genome');

    for (const k of ['wilsonCI', 'avg', 'pct', 'fmtNum']) {
      assert.strictEqual(typeof stats[k], 'function', `stats.${k} missing`);
    }
    for (const k of [
      'DEFAULT_SUBSYSTEMS',
      'defaultSubsystems',
      'cloneMounts',
      'makeControlCorvetteMounts',
      'makeControlFrigateMounts'
    ]) {
      assert.ok(loadouts[k] !== undefined, `loadouts.${k} missing`);
    }
    deepEq(loadouts.DEFAULT_SUBSYSTEMS, HB.Data.DEFAULT_SUBSYSTEMS);

    for (const k of [
      'computeEloRatings',
      'makeTracker',
      'recordPair',
      'summarizeTracker',
      'printRankTable'
    ]) {
      assert.strictEqual(typeof ladder[k], 'function', `ladder.${k} missing`);
    }
    for (const k of [
      'GENOME_LEN',
      'createRandomGenome',
      'mutateGenome',
      'crossoverGenome',
      'snapshotGenome',
      'computePilotFitness',
      'computeAntiPacifismFitness',
      'NeuralPilotController'
    ]) {
      assert.ok(genome[k] !== undefined, `genome.${k} missing`);
    }
  });

  // Note: Workers 2 & 3 add ship.battery, ship.damage, game.missions, and game.diplomacy concurrently.
  check('Composition controllers (battery, damage, missions, diplomacy)', () => {
    const ship = new HB.Ship({ shipDefId: 'corvette_mk1', x: 0, y: 0, angle: 0, team: 'player' });
    const pending = [];
    if (!ship.battery) pending.push('ship.battery');
    if (!ship.damage) pending.push('ship.damage');
    if (!game.missions) pending.push('game.missions');
    if (!game.diplomacy) pending.push('game.diplomacy');

    if (ship.battery) {
      assert.strictEqual(ship.battery.weapons, ship.weapons, 'ship.battery.weapons must reference ship.weapons');
      ship.battery.queueDischarge('lance', { seq: 'a' });
      ship.battery.queueDischarge('lance', { seq: 'b' });
      ship.battery.queueDischarge('lance', { seq: 'c' });
      const fifo = [];
      ship.battery.drainDischarges('lance', (ev) => fifo.push(ev.seq));
      deepEq(fifo, ['a', 'b', 'c']);
      assert.strictEqual(
        ship.battery.hasTurrets(),
        ship.hasTurrets(),
        'ship.battery.hasTurrets() must match ship.hasTurrets()'
      );
    }

    if (ship.damage) {
      assert.strictEqual(ship.damage.armor, ship.armor, 'ship.damage.armor must match ship.armor');
      assert.strictEqual(ship.damage.hull, ship.hull, 'ship.damage.hull must match ship.hull');
      const prevHull = ship.hull;
      try {
        ship.damage.hull = prevHull - 5;
        assert.strictEqual(ship.hull, prevHull - 5, 'ship.damage.hull setter must propagate to ship.hull');
      } finally {
        ship.hull = prevHull;
      }
      for (const arc of ['front', 'right', 'rear', 'left']) {
        assert.strictEqual(
          ship.damage.isShieldUpOnArc(arc),
          ship.isShieldUpOnArc(arc),
          `ship.damage.isShieldUpOnArc('${arc}') must match ship.isShieldUpOnArc('${arc}')`
        );
      }
    }

    if (game.missions) {
      assert.strictEqual(game.missions.mode, game.gameMode, 'game.missions.mode must match game.gameMode');
      assert.strictEqual(game.missions.convoy, game.world.convoy, 'game.missions.convoy must match game.world.convoy');
    }

    if (game.diplomacy) {
      const origDip = game.world.diplomacy;
      const savedHostile = origDip ? origDip.unionHostileToPlayer : false;
      try {
        if (!origDip) {
          game.world.diplomacy = { unionHostileToPlayer: false };
        }
        assert.strictEqual(
          game.diplomacy.state,
          game.world.diplomacy,
          'game.diplomacy.state must reference game.world.diplomacy'
        );
        game.world.diplomacy.unionHostileToPlayer = false;
        assert.strictEqual(
          game.diplomacy.unionHostileToPlayer,
          false,
          'game.diplomacy.unionHostileToPlayer getter must track false'
        );
        assert.strictEqual(
          game.diplomacy.isHostile('player', 'union'),
          false,
          'game.diplomacy.isHostile(player, union) must be false when neutral'
        );
        game.world.diplomacy.unionHostileToPlayer = true;
        assert.strictEqual(
          game.diplomacy.unionHostileToPlayer,
          true,
          'game.diplomacy.unionHostileToPlayer getter must track true'
        );
        assert.strictEqual(
          game.diplomacy.isHostile('player', 'union'),
          true,
          'game.diplomacy.isHostile(player, union) must flip true when provoked'
        );
      } finally {
        if (!origDip) {
          game.world.diplomacy = origDip;
        } else {
          origDip.unionHostileToPlayer = savedHostile;
        }
      }
    }

    if (pending.length > 0) {
      console.log(`NOTE  Check 5 #13 pending concurrent controllers: ${pending.join(', ')}`);
    }
  });

  // 14. Sim / VFX RNG Isolation
  check('HB.RNG sim/vfx isolation & determinism', () => {
    const { HB } = loadGame({ seed: 42 });
    assert.ok(HB.RNG, 'HB.RNG must be defined');

    HB.RNG.seedSim(42);
    const baseline = [];
    for (let i = 0; i < 8; i++) {
      baseline.push(HB.RNG.sim(), HB.RNG.simRange(-10, 10), HB.RNG.simInt(1, 6));
    }

    HB.RNG.seedSim(42);
    for (let i = 0; i < 500; i++) {
      HB.RNG.vfx();
      HB.RNG.vfxRange(0, 100);
    }
    const afterVfx = [];
    for (let i = 0; i < 8; i++) {
      if (i % 2 === 0) {
        for (let k = 0; k < 25; k++) HB.RNG.vfx();
      }
      afterVfx.push(HB.RNG.sim(), HB.RNG.simRange(-10, 10), HB.RNG.simInt(1, 6));
    }
    assert.deepStrictEqual(
      afterVfx,
      baseline,
      'VFX RNG calls must never perturb HB.RNG.sim sequence'
    );

    const runA = createHeadlessGame({ seed: 12345, stubVisuals: true });
    const runB = createHeadlessGame({ seed: 12345, stubVisuals: false });
    runA.game.startNewMatch();
    runB.game.startNewMatch();

    const dt = 1 / 60;
    for (let tick = 0; tick < 60; tick++) {
      if (tick % 15 === 0) {
        for (let k = 0; k < 100; k++) runB.HB.RNG.vfx();
        if (runB.game.effects && typeof runB.game.effects.spawnExplosion === 'function') {
          runB.game.effects.spawnExplosion(0, 0, 1.2);
        }
      }
      runA.game._tick(dt);
      runB.game._tick(dt);
    }

    const snap = (env) => {
      const p = env.game.world.player;
      const e = env.game.world.enemy;
      return {
        px: p.body.x,
        py: p.body.y,
        pvx: p.body.vx,
        pvy: p.body.vy,
        pAngle: p.body.angle,
        pHull: p.hull,
        ex: e.body.x,
        ey: e.body.y,
        evx: e.body.vx,
        evy: e.body.vy,
        eAngle: e.body.angle,
        eHull: e.hull,
        nextSim: env.HB.RNG.sim()
      };
    };

    assert.deepStrictEqual(
      snap(runB),
      snap(runA),
      'stubVisuals:true vs stubVisuals:false + extra VFX must produce bit-for-bit identical simulation state'
    );
  });

  // 15. Near-vacuum coasting drift & HI SHIELDS momentum decoupling
  check('Near-vacuum drift & HI SHIELDS cruise preservation', () => {
    const { HB } = loadGame({ seed: 99 });
    const dt = 1 / 60;
    const allClasses = [
      'fighter_mk1',
      'bomber_mk1',
      'corvette_mk1',
      'destroyer_mk1',
      'frigate_mk1',
      'cruiser_mk1'
    ];
    for (const cid of allClasses) {
      const sh = new HB.Ship({
        id: 'coast_' + cid,
        team: 'player',
        factionId: 'treaty',
        shipDefId: cid,
        x: 0,
        y: 0,
        angle: 0
      });
      const c0 = sh.def.maxCruiseSpeed;
      sh.body.vx = c0;
      for (let f = 0; f < 60 * 5; f++) {
        sh.controls.thrust = 0;
        sh.controls.boost = false;
        sh.controls.turn = 0;
        sh.update(dt, [], null, null, null, null, null, [sh]);
      }
      const retain5s = sh.body.getSpeed() / c0;
      assert.ok(
        retain5s >= 0.99,
        `${cid} 5s engines-off coast retention too low: ${(retain5s * 100).toFixed(1)}% < 99%`
      );

      // Post-boost coasting excess retention over 1.5s
      const shB = new HB.Ship({
        id: 'bcoast_' + cid,
        team: 'player',
        factionId: 'treaty',
        shipDefId: cid,
        x: 0,
        y: 0,
        angle: 0
      });
      const b0 = shB.def.maxBoostSpeed;
      shB.body.vx = b0;
      for (let f = 0; f < 90; f++) {
        shB.controls.thrust = 0;
        shB.controls.boost = false;
        shB.controls.turn = 0;
        shB.update(dt, [], null, null, null, null, null, [shB]);
      }
      const excessRetain = (shB.body.getSpeed() - c0) / Math.max(1, b0 - c0);
      assert.ok(
        excessRetain >= 0.55,
        `${cid} 1.5s post-boost glide excess retention too low: ${(excessRetain * 100).toFixed(1)}% < 55%`
      );
    }

    // HI SHIELDS must never brake drifting momentum or cap cruise speed below 100%
    const quadClasses = ['corvette_mk1', 'destroyer_mk1', 'frigate_mk1', 'cruiser_mk1'];
    for (const cid of quadClasses) {
      const mk = () =>
        new HB.Ship({
          id: 'hshd_' + cid,
          team: 'player',
          factionId: 'treaty',
          shipDefId: cid,
          x: 0,
          y: 0,
          angle: 0
        });

      const shBal = mk();
      const shHi = mk();
      const c0 = shBal.def.maxCruiseSpeed;
      shBal.body.vx = c0;
      shHi.body.vx = c0;
      shHi.setShieldMode('high_shields', null, null, null, true);

      for (let f = 0; f < 60 * 2; f++) {
        shBal.controls.thrust = 0;
        shHi.controls.thrust = 0;
        shBal.update(dt, [], null, null, null, null, null, [shBal]);
        shHi.update(dt, [], null, null, null, null, null, [shHi]);
      }
      const speedDiff = Math.abs(shHi.body.getSpeed() - shBal.body.getSpeed());
      assert.ok(
        speedDiff < 0.5,
        `${cid} switching to high_shields braked coasting ship (bal=${shBal.body.getSpeed().toFixed(1)}, hi=${shHi.body.getSpeed().toFixed(1)})`
      );

      // Turning in HI SHIELDS remains reduced while cruise thrust still reaches full cruise speed
      const shDrive = mk();
      shDrive.setShieldMode('high_shields', null, null, null, true);
      for (let f = 0; f < 60 * 6; f++) {
        shDrive.controls.thrust = 1.0;
        shDrive.controls.boost = false;
        shDrive.controls.turn = 0;
        shDrive.update(dt, [], null, null, null, null, null, [shDrive]);
      }
      assert.ok(
        shDrive.body.getSpeed() >= c0 * 0.96,
        `${cid} in high_shields should reach full cruise speed (${shDrive.body.getSpeed().toFixed(1)} < ${(c0 * 0.96).toFixed(1)})`
      );
      assert.ok(
        shDrive.getShieldModeConfig('high_shields').turnMult < 0.4,
        `${cid} high_shields should retain turn-rate trade-off`
      );
    }
  });

  // 15-variant oil-impasto asteroid sprite manifest + exact concave rotated polygon hitbox checks
  check('15 asteroid sprites & exact concave polygon hitboxes', () => {
    const { HB } = loadGame();
    const tiers = ['monolith', 'fractured', 'chunk'];
    let totalCount = 0;
    for (const tier of tiers) {
      assert.strictEqual(HB.Sprites.ASTEROID_VARIANT_COUNTS[tier], 5, `${tier} must have 5 variants`);
      for (let v = 1; v <= 5; v++) {
        const key = `asteroid_${tier}_${v}`;
        const filePath = path.join(ROOT, 'assets', 'sprites', `${key}.png`);
        assert.ok(fs.existsSync(filePath), `Missing sprite file: ${key}.png`);
        const hull = HB.Sprites.ASTEROID_HULLS[key];
        assert.ok(hull && Array.isArray(hull.vertices) && hull.vertices.length >= 14, `Invalid hull for ${key}`);
        assert.ok(hull.drawScale > 1.8 && hull.boundingRadius >= 1.0, `Invalid scale/bounds for ${key}`);
        totalCount++;
      }
    }
    assert.strictEqual(totalCount, 15, 'Expected exactly 15 asteroid sprite variants');

    // Test concave crescent bay on fractured_2 (unflipped, angle = 0):
    // Open crescent notch at (+0.65R, -0.75R) lies INSIDE old 1.0R circle (~0.99R), must NOT hit!
    const crescent = new HB.Asteroid({
      tier: 'fractured',
      variant: 2,
      flipX: 1,
      radius: 200,
      x: 0,
      y: 0,
      angle: 0,
      angularVelocity: 0
    });
    assert.strictEqual(
      crescent.containsPoint(130, -150, 0),
      false,
      'Open crescent bay inside 1.0R circle must not register as solid rock'
    );
    // Solid upper horn tip at (0, -230) lies OUTSIDE old 1.0R circle (1.15R), MUST hit!
    assert.strictEqual(
      crescent.containsPoint(0, -230, 0),
      true,
      'Solid crescent horn tip beyond 1.0R must register as solid rock'
    );
    // Ray grazing cleanly through the concave bay must miss
    const bayMiss = HB.AsteroidUtils.raycastAsteroids(130, -350, 0, 1, 220, [crescent]);
    assert.strictEqual(bayMiss, null, 'Ray into empty crescent bay must not hit invisible circle wall');
    // Ray hitting the solid upper horn at y = -230 must hit cleanly
    const hornHit = HB.AsteroidUtils.raycastAsteroids(-200, -225, 1, 0, 400, [crescent]);
    assert.ok(hornHit && hornHit.asteroid === crescent, 'Ray striking protruding crescent horn must register hit');

    // Test rotation: rotating monolith_1 by PI/2 rotates its long axis from NW-SE to NE-SW
    const mono = new HB.Asteroid({
      tier: 'monolith',
      variant: 1,
      flipX: 1,
      radius: 500,
      x: 0,
      y: 0,
      angle: 0,
      angularVelocity: 0
    });
    const r0Hit = mono.containsPoint(480, 420, 0);
    assert.strictEqual(r0Hit, true, 'monolith_1 SE lobe should be solid at angle=0');
    assert.strictEqual(mono.containsPoint(480, -420, 0), false, 'monolith_1 NE flank should be empty at angle=0');
    mono.body.angle = Math.PI * 0.5;
    assert.strictEqual(mono.containsPoint(-420, 480, 0), true, 'monolith_1 rotated +90 deg should move solid lobe');
    assert.strictEqual(mono.containsPoint(480, 420, 0), false, 'monolith_1 rotated +90 deg should vacate old lobe');

    // Ship-vs-asteroid polygon collision pushes ship cleanly out without sticking
    const shipBody = new HB.Physics.PhysicsBody({ x: 0, y: -255, vx: 0, vy: 120, radius: 22, mass: 10 });
    const col = HB.Physics.resolveCirclePolygonCollision(
      shipBody,
      crescent.body,
      crescent.getWorldHull(),
      crescent.boundingRadius,
      0.35
    );
    assert.ok(col && col.impactSpeed > 100, 'Ship colliding with protruding crescent horn must bounce');
    assert.ok(shipBody.vy < 0, 'Ship must bounce back upward off crescent horn');
    assert.ok(
      crescent.distanceToPoint(shipBody.x, shipBody.y) >= shipBody.radius - 0.5,
      'Ship must be separated cleanly outside polygon boundary'
    );

    // Field generator spans 2x belt (>6km reach) and deals all 5 variants per tier
    const field = HB.AsteroidFieldGenerator.generateSkirmishField({ seed: 1337 });
    const monoVars = new Set(field.filter((a) => a.tier === 'monolith').map((a) => a.variant));
    const fracVars = new Set(field.filter((a) => a.tier === 'fractured').map((a) => a.variant));
    const chunkVars = new Set(field.filter((a) => a.tier === 'chunk').map((a) => a.variant));
    const maxDist = Math.max(...field.map((a) => Math.hypot(a.x, a.y)));
    assert.strictEqual(monoVars.size, 5, `Expected all 5 monolith variants in 2x field, got ${monoVars.size}`);
    assert.strictEqual(fracVars.size, 5, `Expected all 5 fractured variants in field, got ${fracVars.size}`);
    assert.strictEqual(chunkVars.size, 5, `Expected all 5 chunk variants in field, got ${chunkVars.size}`);
    assert.ok(maxDist > 6000, `Expected 2x expanded asteroid field reach > 6000m, got ${maxDist.toFixed(0)}m`);
  });

  // Regression: Frigate Flak Cannon (flak_cannon) secondary bank firing with only 1 turret in arc (bow/stern)
  // Previously crashed with TypeError in _spawnWeaponShot when _secCapRippleIdx was undefined.
  check('Frigate secondary rotary (Flak) fires cleanly in 1-turret & 2-turret arcs', () => {
    const { HB } = loadGame({ seed: 2026 });
    const dt = 1 / 60;
    const flakMounts = HB.Data.cloneFrigatePresetMounts('ironclad_escort');
    const frigate = new HB.Ship({
      id: 'reg_frigate_flak',
      team: 'player',
      factionId: 'treaty',
      shipDefId: 'frigate_mk1',
      x: 0,
      y: 0,
      angle: 0,
      mountLoadout: flakMounts
    });
    const target = new HB.Ship({
      id: 'reg_frigate_target',
      team: 'enemy',
      factionId: 'concord',
      shipDefId: 'frigate_mk1',
      x: 650,
      y: 0,
      angle: Math.PI,
      mountLoadout: flakMounts
    });
    const projectiles = [];
    // Simulate both fresh state and explicitly cleared _secCapRippleIdx while aiming dead ahead (1 turret in arc)
    delete frigate._secCapRippleIdx;
    for (let f = 0; f < 45; f++) {
      frigate.controls.aimWorldX = target.body.x;
      frigate.controls.aimWorldY = target.body.y;
      frigate.controls.fireSecondaryBank = true;
      frigate.update(dt, projectiles, null, null, null, target, null, [frigate, target]);
    }
    assert.ok(projectiles.length > 0, 'Expected Frigate Flak Cannon to fire in 1-turret forward arc');
    const bowShots = projectiles.length;

    // Also aim broadside (both dorsal_fore + sec_aft in arc) and verify ripple fires cleanly
    for (let f = 0; f < 60; f++) {
      frigate.controls.aimWorldX = 0;
      frigate.controls.aimWorldY = 650;
      frigate.controls.fireSecondaryBank = true;
      frigate.update(dt, projectiles, null, null, null, target, null, [frigate, target]);
    }
    assert.ok(projectiles.length > bowShots, 'Expected Frigate Flak Cannon to ripple in 2-turret broadside arc');
    assert.ok(Number.isInteger(frigate._secCapRippleIdx), 'Expected _secCapRippleIdx to remain an integer');
  });

  // Regression: 3-mode Allied Fleet Orders ([1] ESCORT / [2] ATTACK leash release / [3] FOCUS concentration)
  check('Allied fleet orders ([1] ESCORT, [2] ATTACK leash release, [3] FOCUS)', () => {
    const { HB, game } = createHeadlessGame({ seed: 4242, stubVisuals: true });
    const playerFrig = new HB.Ship({
      id: 'p_frig',
      name: 'AEGIS-1',
      team: 'player',
      isPlayer: true,
      shipDefId: 'frigate_mk1',
      x: 0,
      y: 0,
      angle: 0
    });
    const allyF1 = new HB.Ship({ id: 'af_1', team: 'player', shipDefId: 'fighter_mk1', x: 180, y: -120, angle: 0 });
    const allyF2 = new HB.Ship({ id: 'af_2', team: 'player', shipDefId: 'fighter_mk1', x: 180, y: 120, angle: 0 });
    const allyF3 = new HB.Ship({ id: 'af_3', team: 'player', shipDefId: 'fighter_mk1', x: 220, y: 0, angle: 0 });
    const allyCorv = new HB.Ship({ id: 'ac_1', team: 'player', shipDefId: 'corvette_mk1', x: 120, y: 200, angle: 0 });
    const enemyNear = new HB.Ship({ id: 'en_near', name: 'SCEPTRE-1', team: 'enemy', shipDefId: 'fighter_mk1', x: 650, y: 0, angle: Math.PI });
    const enemyFar = new HB.Ship({ id: 'en_far', name: 'REGENT-1', team: 'enemy', shipDefId: 'frigate_mk1', x: 1500, y: 100, angle: Math.PI });
    const enemyEscort = new HB.Ship({ id: 'en_f2', name: 'SCEPTRE-2', team: 'enemy', shipDefId: 'fighter_mk1', x: 1350, y: -100, angle: Math.PI });
    const ships = [playerFrig, allyF1, allyF2, allyF3, allyCorv, enemyNear, enemyFar, enemyEscort];
    for (const sh of ships) {
      sh.detectedByPlayer = true;
      sh.detectedByEnemy = true;
    }

    game.world.ships = ships;
    game.world.player = playerFrig;
    game.world.lockedTarget = enemyFar;
    game.world.diplomacy = { unionHostileToPlayer: false };
    const fc = new HB.AI.FleetCoordinator();
    game.world.fleetCoordinator = fc;

    const runOrder = (order) => {
      game.setFleetOrder(order);
      assert.strictEqual(game.world.fleetOrder, order, `setFleetOrder('${order}') must persist on world.fleetOrder`);
      fc.reset();
      const fleetCtx = {
        fleetOrder: game.world.fleetOrder,
        player: playerFrig,
        lockedTarget: enemyFar,
        fleetCoordinator: fc,
        getDirective: (sh) => fc.getDirective(sh)
      };
      fc.update(1 / 60, game.world, fleetCtx);
      return fleetCtx;
    };

    // 1. [1] ESCORT anchors tightly on player Frigate
    runOrder('escort');
    const dEsc1 = fc.getDirective(allyF1);
    assert.strictEqual(dEsc1.anchorType, 'PLAYER', '[1] ESCORT must anchor CAP on PLAYER');
    assert.strictEqual(dEsc1.posture, 'ESCORT_CLOSE', '[1] ESCORT must set ESCORT_CLOSE posture');
    assert.ok(dEsc1.surfLeashRadius > 0, '[1] ESCORT must keep protectee surface leash active');

    // 2. [2] ATTACK releases Frigate warship leash so player's Fighters sweep freely
    runOrder('attack');
    const dAtk1 = fc.getDirective(allyF1);
    assert.strictEqual(dAtk1.anchorType, 'CENTROID', '[2] ATTACK must release player warship anchor to CENTROID');
    assert.strictEqual(dAtk1.posture, 'FREE_ATTACK', '[2] ATTACK must set FREE_ATTACK posture');
    assert.strictEqual(dAtk1.surfLeashRadius, 0, '[2] ATTACK must drop protectee surface leash');

    // Autonomous enemy team (non-player Frigate + 2 Fighters) must STILL anchor on its WARSHIP
    const dEnemy = fc.getDirective(enemyNear);
    assert.strictEqual(dEnemy.anchorType, 'WARSHIP', 'Autonomous enemy CAP must still anchor on its Frigate');
    assert.ok(dEnemy.surfLeashRadius > 0, 'Autonomous enemy CAP must retain warship surface leash');

    // 3. [3] FOCUS concentrates ALL allied Fighters (with pincer bracket fan) AND Corvette onto lockedTarget
    const focusCtx = runOrder('focus');
    const dFoc1 = fc.getDirective(allyF1);
    const dFoc2 = fc.getDirective(allyF2);
    const dFoc3 = fc.getDirective(allyF3);
    assert.strictEqual(dFoc1.posture, 'FOCUS_STRIKE', '[3] FOCUS must set FOCUS_STRIKE posture');
    assert.strictEqual(dFoc1.assignedTarget, enemyFar, 'Ally Fighter 1 must focus lockedTarget');
    assert.strictEqual(dFoc2.assignedTarget, enemyFar, 'Ally Fighter 2 must focus lockedTarget');
    assert.strictEqual(dFoc3.assignedTarget, enemyFar, 'Ally Fighter 3 must focus lockedTarget');
    assert.ok(dFoc1.focusWeight >= 1.8, '[3] FOCUS must set elevated focusWeight');
    assert.ok(
      Math.abs(dFoc1.bracketAngleRad - dFoc3.bracketAngleRad) > 0.5,
      '3+ focusing Fighters must fan bracket angles rather than stacking'
    );
    const corvTgt = HB.AI.Sensors.acquireTarget(allyCorv, ships, null, focusCtx, { role: 'skirmish' });
    assert.strictEqual(corvTgt, enemyFar, 'Non-Fighter allied Corvette must also target lockedTarget under [3] FOCUS');
  });

  // Regression: All slewing turrets (LMB, RMB, MMB tap & rotary) must not fire off-target while mid-slew
  check('Slewing turrets hold fire until aligned within 0.18 rad (LMB & MMB)', () => {
    const { HB } = loadGame({ seed: 2027 });
    const dt = 1 / 60;
    const frigate = new HB.Ship({
      id: 'reg_align_frigate',
      team: 'player',
      factionId: 'treaty',
      shipDefId: 'frigate_mk1',
      x: 0,
      y: 0,
      angle: 0,
      mountConfigs: HB.Data.cloneFrigatePresetMounts('aegis_line')
    });
    const projectiles = [];
    // Point LMB front turrets far port (-40 deg) and aim far starboard (+40 deg)
    for (const sl of frigate.weapons) {
      if (sl.controlGroup === 'primary') {
        sl.localAimAngle = -40 * HB.Math.DEG_TO_RAD;
        sl.worldAimAngle = sl.localAimAngle;
      }
    }
    const aimAng = 40 * HB.Math.DEG_TO_RAD;
    frigate.controls.aimWorldX = Math.cos(aimAng) * 900;
    frigate.controls.aimWorldY = Math.sin(aimAng) * 900;
    frigate.controls.firePrimary = true;
    frigate.update(dt, projectiles, null, null, null, null, null, [frigate]);
    const anyPrimaryCharging = frigate.weapons.some((sl) => sl.controlGroup === 'primary' && Boolean(sl.charge));
    assert.strictEqual(anyPrimaryCharging, false, 'LMB turrets must not start charging while mid-slew > 0.18 rad');
    assert.strictEqual(projectiles.length, 0, 'LMB turrets must not emit shots while mid-slew');

    // Now test MMB tap-mode Plasma Battery: aim starboard (+90 deg) while fore is at 0 deg and aft is at 180 deg
    frigate.controls.firePrimary = false;
    frigate.controls.aimWorldX = 0;
    frigate.controls.aimWorldY = 900;
    frigate.controls.fireSecondaryBank = true;
    const capBefore = frigate.secCap;
    frigate.update(dt, projectiles, null, null, null, null, null, [frigate]);
    assert.strictEqual(projectiles.length, 0, 'MMB Plasma Battery must not fire off-target while mid-slew');
    assert.strictEqual(frigate.secCap, capBefore, 'MMB capacitor must not drain when no turret is aligned');

    // Slew long enough for both fore & aft Plasma Battery turrets to align onto +90 deg and fire
    for (let f = 0; f < 90; f++) {
      frigate.update(dt, projectiles, null, null, null, null, null, [frigate]);
    }
    assert.ok(projectiles.length > 0, 'MMB Plasma Battery should fire cleanly once turrets finish slewing onto target');
  });

  // Regression: Blind-spot center parking prevents 270 deg bow-crossing whip & idle convergence aligns close flank targets
  check('Frigate sec_aft parks astern on bow-cross & converges on close flank while idle', () => {
    const { HB } = loadGame({ seed: 2028 });
    const dt = 1 / 60;
    const frigate = new HB.Ship({
      id: 'reg_park_frigate',
      team: 'player',
      factionId: 'treaty',
      shipDefId: 'frigate_mk1',
      x: 0,
      y: 0,
      angle: 0,
      mountConfigs: HB.Data.cloneFrigatePresetMounts('aegis_line')
    });
    const secAft = frigate.weapons.find((sl) => sl.mount && sl.mount.id === 'sec_aft');
    assert.ok(secAft, 'Expected sec_aft mount on Frigate');

    // Aim across the bow centerline (+3 deg then -3 deg) without firing: sec_aft must stay parked at stern (PI)
    for (let f = 0; f < 30; f++) {
      const a = (f < 15 ? 3 : -3) * HB.Math.DEG_TO_RAD;
      frigate.controls.aimWorldX = Math.cos(a) * 900;
      frigate.controls.aimWorldY = Math.sin(a) * 900;
      frigate.update(dt, [], null, null, null, null, null, [frigate]);
    }
    const distFromStern = Math.abs(HB.Math.angleDelta(Math.PI, secAft.localAimAngle));
    assert.ok(
      distFromStern < 0.05,
      `Expected sec_aft to remain parked astern during bow aim, got offset ${(distFromStern * HB.Math.RAD_TO_DEG).toFixed(1)} deg`
    );

    // Aim at a close starboard-forward flank target (+50 deg, 400u) WITHOUT pressing MMB:
    // idle convergence gimbal slack must allow sec_aft to align within 0.18 rad before clicking MMB
    const flankAng = 50 * HB.Math.DEG_TO_RAD;
    frigate.controls.aimWorldX = Math.cos(flankAng) * 400;
    frigate.controls.aimWorldY = Math.sin(flankAng) * 400;
    frigate.controls.fireSecondaryBank = false;
    for (let f = 0; f < 150; f++) {
      frigate.update(dt, [], null, null, null, null, null, [frigate]);
    }
    assert.ok(
      secAft.aimErrorRad <= 0.18,
      `Expected sec_aft to converge on close flank target while idle, got aimErrorRad=${secAft.aimErrorRad.toFixed(3)}`
    );
  });

  // Regression: Tactical MMB range ring excludes knocked-out turrets to expose real blind spots
  check('Tactical MMB range ring reflects offline sec_aft rear dead zone', () => {
    const { HB } = loadGame({ seed: 2029 });
    const frigate = new HB.Ship({
      id: 'reg_ring_frigate',
      team: 'player',
      factionId: 'treaty',
      shipDefId: 'frigate_mk1',
      x: 0,
      y: 0,
      angle: 0,
      mountConfigs: HB.Data.cloneFrigatePresetMounts('aegis_line')
    });
    const fullDesc = HB.TacticalArcs.buildDescriptorsFromShip(frigate).find(
      (d) => d.controlGroup === 'secondary_bank'
    );
    assert.ok(fullDesc && fullDesc.fullCircle === true, 'Expected 360 deg combined MMB ring when both turrets are online');

    const secAft = frigate.weapons.find((sl) => sl.mount && sl.mount.id === 'sec_aft');
    secAft.offline = true;
    const damagedDesc = HB.TacticalArcs.buildDescriptorsFromShip(frigate).find(
      (d) => d.controlGroup === 'secondary_bank'
    );
    assert.ok(damagedDesc, 'Expected remaining online MMB arc descriptor when sec_aft is offline');
    assert.strictEqual(damagedDesc.fullCircle, false, 'MMB ring must no longer claim 360 deg when sec_aft is offline');
    assert.ok(
      Math.abs(damagedDesc.arcWidth - 1.5 * Math.PI) < 0.1,
      `Expected 270 deg remaining fore MMB arc, got ${(damagedDesc.arcWidth * HB.Math.RAD_TO_DEG).toFixed(1)} deg`
    );
  });

  // Regression: Per-quadrant ×2 / ×3 overlap gun counts across Frigate, Destroyer & Cruiser arcs
  check('Tactical arc descriptors expose accurate ×2 / ×3 quadrant gun counts', () => {
    const { HB } = loadGame({ seed: 2030 });
    const countMap = (desc) => {
      const m = {};
      for (const q of desc.quadCounts || []) m[q.key] = q.count;
      return m;
    };

    const frigate = new HB.Ship({
      id: 'reg_cnt_frigate',
      team: 'player',
      factionId: 'treaty',
      shipDefId: 'frigate_mk1',
      x: 0,
      y: 0,
      angle: 0,
      mountConfigs: HB.Data.cloneFrigatePresetMounts('aegis_line')
    });
    const fDescs = HB.TacticalArcs.buildDescriptorsFromShip(frigate);
    const fLmb = fDescs.find((d) => d.controlGroup === 'primary');
    const fRmb = fDescs.find((d) => d.controlGroup === 'secondary');
    const fMmb = fDescs.find((d) => d.controlGroup === 'secondary_bank');
    assert.strictEqual(fLmb.uniformQuadCount, 2, 'Frigate LMB should report uniform ×2 fore');
    assert.deepStrictEqual(countMap(fRmb), { port: 1, fore: 2, stbd: 1 }, 'Frigate RMB should report ×2 fore, ×1 flanks');
    assert.deepStrictEqual(countMap(fMmb), { port: 2, fore: 1, stbd: 2, aft: 1 }, 'Frigate MMB should report ×2 flanks, ×1 fore/aft');

    const destroyer = new HB.Ship({
      id: 'reg_cnt_destroyer',
      team: 'player',
      factionId: 'treaty',
      shipDefId: 'destroyer_mk1',
      x: 0,
      y: 0,
      angle: 0,
      mountConfigs: HB.Data.cloneDestroyerPresetMounts('pincer_hunter')
    });
    const dDescs = HB.TacticalArcs.buildDescriptorsFromShip(destroyer);
    const dLmb = dDescs.find((d) => d.controlGroup === 'primary');
    const dMmb = dDescs.find((d) => d.controlGroup === 'secondary_bank');
    assert.strictEqual(dLmb.uniformQuadCount, 3, 'Destroyer LMB should report uniform ×3 fore');
    assert.deepStrictEqual(countMap(dMmb), { port: 1, fore: 2, stbd: 1, aft: 2 }, 'Destroyer MMB should report ×2 fore/aft, ×1 flanks');

    const cruiser = new HB.Ship({
      id: 'reg_cnt_cruiser',
      team: 'player',
      factionId: 'treaty',
      shipDefId: 'cruiser_mk1',
      x: 0,
      y: 0,
      angle: 0,
      mountConfigs: HB.Data.cloneCruiserPresetMounts('line_breaker')
    });
    const cDescs = HB.TacticalArcs.buildDescriptorsFromShip(cruiser);
    const cLmb = cDescs.find((d) => d.controlGroup === 'primary');
    const cMmb = cDescs.find((d) => d.controlGroup === 'secondary_bank');
    assert.strictEqual(cLmb.uniformQuadCount, 2, 'Cruiser LMB should report uniform ×2 across fore/port/stbd');
    assert.strictEqual(cMmb.uniformQuadCount, 3, 'Cruiser MMB should cap simultaneous volley count at ×3 per quadrant');
  });

  // Regression: MMB tactical firing arcs must never turn green/ready when uncharged, on cadence, or locked
  check('MMB tactical arc state matches true firing readiness (tap cost, cadence, lockout, rotary, beam)', () => {
    const { HB } = loadGame({ seed: 2031 });
    const getMmbArc = (ship) =>
      HB.TacticalArcs.buildDescriptorsFromShip(ship).find((d) => d.controlGroup === 'secondary_bank');

    // 1. Tap-cadence MMB (Plasma Battery: secCapCost=16, secCapCadence=0.55)
    const plasmaMounts = HB.Data.cloneFrigatePresetMounts('aegis_line');
    plasmaMounts.dorsal_fore = { weaponId: 'plasma_battery', group: 'secondary_bank' };
    plasmaMounts.sec_aft = { weaponId: 'plasma_battery', group: 'secondary_bank' };
    const plasmaFrigate = new HB.Ship({
      id: 'reg_mmb_plasma',
      team: 'player',
      factionId: 'treaty',
      shipDefId: 'frigate_mk1',
      x: 0,
      y: 0,
      angle: 0,
      mountConfigs: plasmaMounts
    });
    plasmaFrigate.controls = { aimWorldX: 600, aimWorldY: 0, fireSecondaryBank: true };
    assert.strictEqual(getMmbArc(plasmaFrigate).state, 'ready', 'Full-cap Plasma MMB arc should be ready');

    // Depleted to 4% (unlocked because > 1.5, but < 16 shotCost -> CANNOT fire!)
    plasmaFrigate.secCap = 4;
    plasmaFrigate.secCapLocked = false;
    plasmaFrigate.secCapCadenceTimer = 0;
    const lowPlasma = getMmbArc(plasmaFrigate);
    assert.strictEqual(lowPlasma.state, 'reload', 'Sub-shot Plasma MMB (4% < 16%) must show reload/amber, not green');
    assert.ok(Math.abs(lowPlasma.frac - 0.25) < 0.02, `Expected 25% progress toward 16% shot cost, got ${lowPlasma.frac}`);

    // Stepping real weapon battery while at 4% must spawn 0 projectiles
    const projectiles = [];
    plasmaFrigate._updateSecondaryCapacitorBank(1 / 60, [plasmaFrigate], projectiles, null, null, null, null);
    assert.strictEqual(projectiles.length, 0, 'Sub-shot Plasma MMB at 4% must not spawn shots');

    // Recharge to 16% -> arc turns ready AND real weapon battery fires immediately
    plasmaFrigate.secCap = 16;
    plasmaFrigate.secCapCadenceTimer = 0;
    // Align fore turret directly onto aim point (angle 0)
    const foreSlot = plasmaFrigate.weapons.find((sl) => sl.mount && sl.mount.id === 'dorsal_fore');
    foreSlot.worldAimAngle = 0;
    foreSlot.localAimAngle = 0;
    assert.strictEqual(getMmbArc(plasmaFrigate).state, 'ready', 'Plasma MMB at 16% with 0 cadence must be ready');
    plasmaFrigate._updateSecondaryCapacitorBank(1 / 60, [plasmaFrigate], projectiles, null, null, null, null);
    assert.ok(projectiles.length > 0, 'Plasma MMB at 16% must fire when arc reports ready');

    // Tap cadence cooldown while still having plenty of cap (68%) -> must show reload/amber until timer expires
    plasmaFrigate.secCap = 68;
    plasmaFrigate.secCapLocked = false;
    plasmaFrigate.secCapCadenceTimer = 0.275;
    const cadPlasma = getMmbArc(plasmaFrigate);
    assert.strictEqual(cadPlasma.state, 'reload', 'Plasma MMB during tap cadence cooldown must show reload/amber');
    assert.ok(Math.abs(cadPlasma.frac - 0.5) < 0.04, `Expected ~50% cadence sweep, got ${cadPlasma.frac}`);

    // 2. Continuous Rotary MMB (Flak Cannon: secCapCostPerShot=7.0, emptyLockThreshold=25)
    const flakMounts = HB.Data.cloneFrigatePresetMounts('aegis_line');
    flakMounts.dorsal_fore = { weaponId: 'flak_cannon', group: 'secondary_bank' };
    flakMounts.sec_aft = { weaponId: 'flak_cannon', group: 'secondary_bank' };
    const flakFrigate = new HB.Ship({
      id: 'reg_mmb_flak',
      team: 'player',
      factionId: 'treaty',
      shipDefId: 'frigate_mk1',
      x: 0,
      y: 0,
      angle: 0,
      mountConfigs: flakMounts
    });
    flakFrigate.secCap = 12.5;
    flakFrigate.secCapLocked = true;
    const lockedFlak = getMmbArc(flakFrigate);
    assert.strictEqual(lockedFlak.state, 'reload', 'Locked Flak MMB must show reload/amber');
    assert.ok(
      Math.abs(lockedFlak.frac - 0.5) < 0.02,
      `Locked Flak MMB frac should track progress toward 25% unlock (0.5), got ${lockedFlak.frac}`
    );
    flakFrigate.secCap = 3.5;
    flakFrigate.secCapLocked = false;
    flakFrigate.secCapFiring = false;
    const lowFlak = getMmbArc(flakFrigate);
    assert.strictEqual(lowFlak.state, 'reload', 'Sub-shell Flak MMB (3.5 < 7) when idle must show reload/amber');
    assert.ok(Math.abs(lowFlak.frac - 0.5) < 0.02, `Expected 50% progress toward 7% shell cost, got ${lowFlak.frac}`);
    flakFrigate.secCapFiring = true;
    assert.strictEqual(getMmbArc(flakFrigate).state, 'ready', 'Actively firing Flak MMB stays ready until lock');

    // 3. Continuous Beam MMB (Cutting Laser: secCapIgniteCost=8)
    const beamShip = {
      secCapMax: 100,
      secCap: 4,
      secCapLocked: false,
      secCapEmptyLockThreshold: 25,
      weapons: [
        {
          controlGroup: 'secondary_bank',
          offline: false,
          ionFriedTimer: 0,
          beamActive: false,
          mount: { arcCenter: 0, arcWidth: Math.PI * 2, x: 0, y: 0 },
          def: HB.Data.WEAPONS.channeled_laser
        }
      ]
    };
    const lowBeam = getMmbArc(beamShip);
    assert.strictEqual(lowBeam.state, 'reload', 'Cutting Laser below ignite cost (4 < 8) must show reload/amber');
    assert.ok(Math.abs(lowBeam.frac - 0.5) < 0.02, `Expected 50% progress toward 8% ignite cost, got ${lowBeam.frac}`);
    beamShip.weapons[0].beamActive = true;
    assert.strictEqual(getMmbArc(beamShip).state, 'ready', 'Active Cutting Laser stays ready while draining');
    beamShip.weapons[0].beamActive = false;
    beamShip.secCap = 8;
    assert.strictEqual(getMmbArc(beamShip).state, 'ready', 'Cutting Laser at ignite cost (8) must be ready');
  });

  // Regression: Signal Points radar, two-tier FAINT/TRACKED, uniform asteroid cover, player visual LOS & HI ENGINES shield drop
  check('Radar Signal Points, uniform asteroid cover, two-tier detection, visual LOS & HI ENGINES shield drop', () => {
    const { HB } = loadGame({ seed: 2042 });
    const mkShip = (id, team, hull, x, y) =>
      new HB.Ship({ id, team, factionId: 'treaty', shipDefId: hull, x, y, angle: 0 });
    const player = mkShip('p1', 'player', 'fighter_mk1', 0, 0);
    const enemyF = mkShip('e_f', 'enemy', 'fighter_mk1', 1200, 0);
    const enemyFrig = mkShip('e_frig', 'enemy', 'frigate_mk1', 2000, 0);
    const world = { player, ships: [player, enemyF, enemyFrig], asteroids: [], planets: [], matchTime: 10 };

    // 1. HI ENGINES drops shields completely (protection + 0 shield signal points)
    enemyFrig.setShieldMode('balanced', null, null, null, true);
    assert.strictEqual(enemyFrig.isShieldUpOnArc('front'), true, 'BALANCED warship must have active shields');
    const balPts = HB.RadarSensors.computeShipSignalBreakdown(enemyFrig).total;
    enemyFrig.setShieldMode('high_engines', null, null, null, true);
    assert.strictEqual(enemyFrig.isShieldUpOnArc('front'), false, 'HI ENGINES must drop quad shields');
    assert.strictEqual(enemyFrig.shieldActive, false, 'HI ENGINES must set shieldActive = false');
    const hiEngPts = HB.RadarSensors.computeShipSignalBreakdown(enemyFrig).total;
    assert.ok(hiEngPts < balPts, `HI ENGINES (${hiEngPts}) must have lower signal than BALANCED (${balPts})`);
    const hullBefore = enemyFrig.hull;
    const hitRes = enemyFrig.applyHit({
      x: enemyFrig.body.x + enemyFrig.body.radius,
      y: enemyFrig.body.y,
      damage: 25,
      weapon: HB.Data.WEAPONS.railgun,
      suppressRipple: true
    });
    assert.strictEqual(hitRes.blocked, false, 'Damage while in HI ENGINES must bypass dropped shields');
    assert.ok(enemyFrig.hull < hullBefore || enemyFrig.armor.front < enemyFrig.armor.maxFront, 'HI ENGINES hit must strike armor/hull directly');

    // 2. Velocity Doppler & weapon-specific signal points
    const parkedPts = HB.RadarSensors.computeShipSignalBreakdown(enemyF).total;
    assert.strictEqual(parkedPts, 6, `Cold parked Fighter should be 6 pts, got ${parkedPts}`);
    enemyF.body.vx = 350;
    const fastPts = HB.RadarSensors.computeShipSignalBreakdown(enemyF).total;
    assert.ok(fastPts >= 16, `Fast Fighter at 350 m/s should include Doppler velocity pts (got ${fastPts})`);
    enemyF.body.vx = 0;
    enemyF.recordWeaponSignal(HB.Data.WEAPONS.autocannon);
    const acPts = HB.RadarSensors.computeShipSignalBreakdown(enemyF).total;
    enemyF.sensorWeaponTimer = 0;
    enemyF.recordWeaponSignal(HB.Data.WEAPONS.light_plasma_cannon);
    const plPts = HB.RadarSensors.computeShipSignalBreakdown(enemyF).total;
    assert.ok(plPts > acPts && acPts > parkedPts, `Weapon signals should differentiate: parked=${parkedPts} < AC=${acPts} < Plasma=${plPts}`);
    enemyF.sensorWeaponTimer = 0;
    enemyF.sensorWeaponPoints = 0;

    // 3. Two-tier detection (DARK / FAINT / TRACKED) + anti-zoom-out Optical Sight Range
    enemyF.sensorDetectRange = 600;
    enemyF.body.x = 1200; // > 960m faint & > 900m Fighter optical sight
    HB.RadarSensors.updateWorldSensors(world, 1 / 60, { instant: true });
    assert.strictEqual(enemyF.radarStatePlayer, 'dark', 'Cold Fighter at 1200m must be DARK');
    assert.strictEqual(enemyF.visualVisibleToPlayer, false, 'Cold Fighter beyond 900m optical sight must not be visually revealed by zooming out');
    assert.strictEqual(enemyF.canEmitVisibleVfx(), false, 'Hidden enemy must suppress leaking spark/smoke/plume VFX');

    enemyF.body.x = 800; // between 600m tracked and 960m faint, inside 900m optical sight
    HB.RadarSensors.updateWorldSensors(world, 1 / 60, { instant: true });
    assert.strictEqual(enemyF.radarStatePlayer, 'faint', 'Cold Fighter at 800m must be FAINT');
    assert.strictEqual(enemyF.detectedByPlayer, false, 'FAINT contact must not grant full lock');
    assert.ok(enemyF.faintRadarPos, 'FAINT contact must carry deterministic faintRadarPos');
    assert.strictEqual(enemyF.visualVisibleToPlayer, true, 'Unobstructed ship inside optical sight range must be visually visible');

    enemyF.body.x = 560; // inside 600m full track
    HB.RadarSensors.updateWorldSensors(world, 1 / 60, { instant: true });
    assert.strictEqual(enemyF.radarStatePlayer, 'tracked', 'Cold Fighter at 560m must be TRACKED');
    assert.strictEqual(enemyF.detectedByPlayer, true, 'TRACKED contact sets detectedByPlayer = true');

    // 4. Uniform asteroid cover: small chunk & monolith apply identical -35 pts cover + block visual LOS
    const smallChunk = new HB.Asteroid({ tier: 'chunk', radius: 55, x: 1000, y: 0, seed: 7 });
    const giantMono = new HB.Asteroid({ tier: 'monolith', radius: 550, x: 1000, y: 0, seed: 8 });
    enemyFrig.body.x = 2000;
    enemyFrig.sensorDetectRange = 2400; // 24 pts (HI ENGINES cold Frigate)
    world.asteroids = [smallChunk];
    HB.RadarSensors.updateWorldSensors(world, 1 / 60, { instant: true });
    assert.strictEqual(enemyFrig.radarStatePlayer, 'dark', 'Cold Frigate (24 pts) behind small chunk (-35 pts) must be DARK');
    assert.strictEqual(enemyFrig.visualVisibleToPlayer, false, 'Asteroid must block player visual LOS');

    // Hot Frigate (65 pts = 6500m) behind small chunk OR monolith -> identical net 30 pts (3000m) -> TRACKED at 2000m, still visually occluded!
    enemyFrig.sensorDetectRange = 6500;
    HB.RadarSensors.updateWorldSensors(world, 1 / 60, { instant: true });
    const stateBehindChunk = enemyFrig.radarStatePlayer;
    assert.strictEqual(stateBehindChunk, 'tracked', 'Hot 65pt Frigate behind asteroid bleeds onto radar at 2000m');
    assert.strictEqual(enemyFrig.visualVisibleToPlayer, false, 'Radar bleed through asteroid must NOT reveal hull visually');
    world.asteroids = [giantMono];
    HB.RadarSensors.updateWorldSensors(world, 1 / 60, { instant: true });
    assert.strictEqual(enemyFrig.radarStatePlayer, stateBehindChunk, 'Small chunk and giant monolith must treat radar cover identically');

    // 5. Player boost/fire must NOT stretch radar scope range
    world.asteroids = [];
    enemyF.body.x = 1500;
    enemyF.sensorDetectRange = 600; // dark
    enemyFrig.sensorDetectRange = 600; // dark
    HB.RadarSensors.updateWorldSensors(world, 1 / 60, { instant: true });
    player.sensorDetectRange = 12000;
    const scopeR = HB.RenderRadar.computeTargetRadarRange(world, player, false, false);
    assert.strictEqual(scopeR, 3500, `Player own hot signature must not stretch radar range (got ${scopeR})`);
  });

  return `${checks.length} sub-checks`;
}

function checkBrowserSmoke() {
  const args = ['tools/browser_smoke_test.py'];
  if (REQUIRE_BROWSER) {
    args.push('--strict');
  }
  const res = spawnSync('python3', args, {
    cwd: ROOT,
    encoding: 'utf8',
    env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' }
  });
  if (res.error) {
    throw res.error;
  }
  if (res.status === 0) {
    const out = (res.stdout || '').trim();
    const m = out.match(/BROWSER_SMOKE_OK\s*\(([^)]+)\)/);
    if (!m) {
      throw new Error(
        `browser_smoke_test.py exited 0 without explicit BROWSER_SMOKE_OK verdict (stdout: ${JSON.stringify(out.slice(-200))})`
      );
    }
    // Strip elapsed time already printed by runSuite, e.g. "6 stages, 4.12s, 0 errors" -> "6 stages, 0 errors"
    return m[1]
      .split(',')
      .map((s) => s.trim())
      .filter((s) => !/^\d+(?:\.\d+)?s$/.test(s))
      .join(', ');
  }
  if (res.status === 77 && !REQUIRE_BROWSER) {
    return { skipped: true, reason: 'playwright not installed' };
  }
  const combined = [res.stdout, res.stderr]
    .map((s) => (s || '').trim())
    .filter(Boolean)
    .join('\n');
  throw new Error(combined || `browser_smoke_test.py exited with status ${res.status}`);
}

function main() {
  const suites = [
    ['Check 1: JS Syntax', checkJsSyntax],
    ['Check 2: CSS Integrity', checkCssIntegrity],
    ['Check 2b: DOM-ID Contract', checkDomIdContract],
    ['Check 2c: Structural Guard', checkStructuralGuard],
    ['Check 2d: Guard JS Scanner', () => require('./test_js_scan').runJsScanTests()],
    ['Check 3: Weapons Spec', checkWeaponsSpec]
  ];
  if (!FAST) {
    suites.push(['Check 4: Standalone CSP Bundle', checkStandaloneBundle]);
  }
  suites.push(['Check 5: Headless Unit & Regress', runHeadlessUnitAndRegressionTests]);
  suites.push(['Check 5b: Combat Resolution', () => require('./test_combat_resolution').runCombatResolutionTests()]);
  suites.push(['Check 5c: Weapon Battery', () => require('./test_weapon_battery').runWeaponBatteryTests()]);
  if (!FAST) {
    suites.push(['Check 6: Browser UI & Canvas Smoke', checkBrowserSmoke]);
  }

  console.log(`Hullbreaker Test Suite${FAST ? ' (--fast)' : ''}`);
  console.log('='.repeat(56));

  const tStart = process.hrtime.bigint();
  const results = suites.map(([name, fn]) => runSuite(name, fn));
  const totalSec = Number(process.hrtime.bigint() - tStart) / 1e9;
  const failed = results.filter((r) => !r.ok).length;
  const skipped = results.filter((r) => r.skipped).length;
  const passed = results.length - failed - skipped;

  console.log('='.repeat(56));
  if (FAST) {
    console.log('SKIP  Check 4: Standalone CSP Bundle (--fast)');
    console.log('SKIP  Check 6: Browser UI & Canvas Smoke (--fast)');
  }
  console.log(
    `${failed === 0 ? 'ALL PASSED' : `${failed} FAILED`}  (${passed}/${results.length - skipped} suites${skipped > 0 ? `, ${skipped} skipped` : ''}, ${totalSec.toFixed(2)}s)`
  );
  process.exit(failed === 0 ? 0 : 1);
}

main();
