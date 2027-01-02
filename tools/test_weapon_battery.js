'use strict';

/**
 * BITTER ORBIT — Weapon battery regression tests (`js/combat/weapon_battery.js`).
 *
 * Drives the REAL `HB.Ship` weapon mixin on a headless game: turret arcs & slew, fire gating,
 * bursts, charge telegraphs, mines, magazines, rotary spool, broadside stagger and the
 * Secondary Capacitor Bank. Ships are built through the normal constructor (`weaponLoadout` /
 * `mountConfigs`), never by re-implementing slot logic, and shared `HB.Data.WEAPONS` defs are
 * never mutated (tests that need a variant clone the def onto their own slot).
 * Run standalone (`node tools/test_weapon_battery.js`) or via `tools/run_tests.js` (Check 5c).
 */

const assert = require('assert');
const { createHeadlessGame } = require('./lib/headless');

const EPS = 1e-9;

function near(actual, expected, tol, msg) {
  assert.ok(Math.abs(actual - expected) <= (tol === undefined ? 1e-6 : tol), `${msg}: got ${actual}, expected ${expected}`);
}

function runWeaponBatteryTests() {
  const { HB, game } = createHeadlessGame({ seed: 2027, localStorage: true, mockImage: true, stubVisuals: true });
  const W = HB.Data.WEAPONS;
  const FX = game.effects;
  const AU = game.audio;
  const CAM = game.camera;
  const angleDelta = HB.Math.angleDelta;
  let checks = 0;
  const check = (label, fn) => {
    const savedProjectiles = game.world.projectiles;
    try {
      game.world.projectiles = [];
      fn();
    } catch (err) {
      err.message = `[weapon_battery] ${label}: ${err.message}`;
      throw err;
    } finally {
      game.world.projectiles = savedProjectiles;
    }
    checks++;
  };
  const ship = (hull, extra) =>
    new HB.Ship(Object.assign({ shipDefId: hull, x: 0, y: 0, angle: 0, team: 'player' }, extra || {}));
  const fire = (s, idx, projectiles, target) => s.tryFireSlot(idx, projectiles || [], FX, AU, CAM, target || null);
  /** Give one slot a private variant of a weapon def (shared data stays untouched). */
  const withDef = (slot, baseId, overrides) => {
    slot.def = Object.assign({}, W[baseId], overrides || {});
    slot.weaponId = slot.def.id;
    return slot;
  };

  // ---------------------------------------------------------------------------
  // Firing arcs
  // ---------------------------------------------------------------------------
  check('isLocalAngleInMountArc: turret half-arc edges, slack, hardpoint window, seam wrap', () => {
    const cv = ship('corvette_mk1');
    const m = cv.weapons[0].mount; // bow_port turret: center -PI/4, width PI
    assert.strictEqual(m.kind, 'turret');
    const half = m.arcWidth / 2;
    assert.ok(cv.isLocalAngleInMountArc(m, m.arcCenter + half - 1e-3), 'just inside +edge');
    assert.ok(cv.isLocalAngleInMountArc(m, m.arcCenter - half + 1e-3), 'just inside -edge');
    assert.ok(!cv.isLocalAngleInMountArc(m, m.arcCenter + half + 0.01), 'just outside +edge');
    assert.ok(cv.isLocalAngleInMountArc(m, m.arcCenter + half + 0.01, 0.02), 'slack widens the arc');

    const fighter = ship('fighter_mk1');
    const hp = fighter.weapons[0].mount;
    assert.strictEqual(hp.kind, 'hardpoint');
    assert.ok(fighter.isLocalAngleInMountArc(hp, 0.13), 'hardpoint accepts inside 0.14 rad');
    assert.ok(!fighter.isLocalAngleInMountArc(hp, 0.16), 'hardpoint rejects past 0.14 rad');

    const aft = { kind: 'turret', arcCenter: Math.PI, arcWidth: 0.5 };
    assert.ok(cv.isLocalAngleInMountArc(aft, -Math.PI + 0.1), 'arc centred on the +/-PI seam wraps');
    assert.ok(!cv.isLocalAngleInMountArc(aft, -Math.PI + 0.3), 'seam arc still rejects outside half-width');
  });

  // ---------------------------------------------------------------------------
  // Turret slew
  // ---------------------------------------------------------------------------
  check('_slewMountToward: rate-limited step, converges in arc, clamps at edge', () => {
    const cv = ship('corvette_mk1');
    const slot = cv.weapons[0];
    const dt = 0.05;
    const rate = slot.mount.turnRate * (slot.def.traverseMult || 1) * (cv.def.turretTraverseMult || 1);
    const target = slot.mount.arcCenter + 0.9; // well inside the PI-wide arc
    const before = slot.localAimAngle;
    cv._slewMountToward(slot, target, dt, 0);
    near(angleDelta(before, slot.localAimAngle), rate * dt, 1e-9, 'one step moves exactly turnRate*traverse*dt');
    assert.ok(slot.canBearOnCursor, 'in-arc target is bearable');
    for (let i = 0; i < 60; i++) cv._slewMountToward(slot, target, dt, 0);
    near(slot.aimErrorRad, 0, 1e-9, 'converges onto an in-arc target');
    near(slot.worldAimAngle, HB.Math.normalizeAngle(cv.body.angle + slot.localAimAngle), 1e-12, 'world = body + local');

    const half = slot.mount.arcWidth / 2;
    const outside = slot.mount.arcCenter + half + 0.15; // past the edge but not a deep blind spot
    for (let i = 0; i < 80; i++) cv._slewMountToward(slot, outside, dt, 0);
    near(angleDelta(slot.mount.arcCenter, slot.localAimAngle), half, 1e-9, 'parks on the arc edge');
    assert.ok(!slot.canBearOnCursor, 'out-of-arc target is not bearable');
    near(slot.aimErrorRad, 0.15, 1e-9, 'aim error reports the remaining gap');
  });

  check('_slewMountToward: deep blind spot parks toward arc centre', () => {
    const cv = ship('corvette_mk1');
    const slot = cv.weapons[0];
    const half = slot.mount.arcWidth / 2;
    for (let i = 0; i < 80; i++) cv._slewMountToward(slot, slot.mount.arcCenter + half, 0.05, 0);
    const edgeOffset = angleDelta(slot.mount.arcCenter, slot.localAimAngle);
    near(edgeOffset, half, 1e-9, 'starts on the edge');
    cv._slewMountToward(slot, slot.mount.arcCenter + Math.PI, 0.05, 0); // directly behind the arc
    const after = angleDelta(slot.mount.arcCenter, slot.localAimAngle);
    assert.ok(after < edgeOffset - EPS, `moves back toward centre (${edgeOffset} -> ${after})`);
  });

  check('_slewMountToward: disruption (x0.5) and ECM jamming (x0.58) slow traverse', () => {
    const step = (setup) => {
      const cv = ship('corvette_mk1');
      setup(cv);
      const slot = cv.weapons[0];
      const before = slot.localAimAngle;
      cv._slewMountToward(slot, slot.mount.arcCenter + 1.2, 0.05, 0);
      return Math.abs(angleDelta(before, slot.localAimAngle));
    };
    const base = step(() => {});
    near(step((s) => { s.disruptedTimer = 1; }) / base, 0.5, 1e-9, 'disrupted ratio');
    near(step((s) => { s.ecmJammedTimer = 1; }) / base, 0.58, 1e-9, 'ECM ratio');
  });

  check('_slewMountToward: full-360 mounts take the short way across the seam', () => {
    const sat = ship('orbital_sat_mk1');
    const slot = sat.weapons[0];
    assert.ok(slot.mount.arcWidth >= Math.PI * 2 - 0.02, 'sentry turret is full 360');
    slot.localAimAngle = Math.PI - 0.1;
    sat._slewMountToward(slot, -Math.PI + 0.1, 0.01, 0);
    const moved = angleDelta(Math.PI - 0.1, slot.localAimAngle);
    assert.ok(moved > 0 && moved <= 0.2 + EPS, `short path through +/-PI (moved ${moved})`);
  });

  check('_slewMountToward: charge lock, fixed bow, VLS omni, fixed pod and hardpoint behaviours', () => {
    const cv = ship('corvette_mk1', { angle: 0.3 });
    const s0 = cv.weapons[0];
    s0.charge = { elapsed: 0, duration: 1, lockedWorldAngle: 1.0 };
    cv._slewMountToward(s0, -2.0, 0.05, 0);
    assert.strictEqual(s0.worldAimAngle, 1.0, 'charged shot keeps its locked bearing');
    near(s0.localAimAngle, angleDelta(0.3, 1.0), 1e-12, 'local follows the locked bearing');
    s0.charge = null;

    const bow = withDef(cv.weapons[1], 'spinal_siege');
    cv._slewMountToward(bow, 2.0, 0.05, 0);
    assert.strictEqual(bow.worldAimAngle, 0.3, 'fixedForwardBow always points along the hull');
    near(bow.aimErrorRad, 1.7, 1e-9, 'bow aim error = |hull - desired|');

    const vls = withDef(cv.weapons[2], 'missile_storm');
    cv._slewMountToward(vls, -2.5, 0.05, 0);
    assert.strictEqual(vls.worldAimAngle, -2.5, 'VLS launches straight at the desired bearing');
    assert.strictEqual(vls.aimErrorRad, 0);

    const pod = withDef(cv.weapons[3], 'thermite_rockets');
    const podHalf = pod.mount.arcWidth / 2;
    cv._slewMountToward(pod, 0.3 + pod.mount.arcCenter + podHalf + 0.05, 0.05, 0);
    near(pod.localAimAngle, pod.mount.arcCenter, 1e-12, 'fixed pod never slews off its centre');
    assert.ok(pod.canBearOnCursor, 'fixed pod tolerates +0.07 rad past its half-arc');
    cv._slewMountToward(pod, 0.3 + pod.mount.arcCenter + podHalf + 0.1, 0.05, 0);
    assert.ok(!pod.canBearOnCursor, 'fixed pod rejects beyond the tolerance');

    const fighter = ship('fighter_mk1');
    const hp = fighter.weapons[0];
    fighter._slewMountToward(hp, 0.2, 0.05, 0);
    assert.strictEqual(hp.localAimAngle, 0, 'hardpoint stays on its boresight');
    assert.ok(hp.canBearOnCursor, 'hardpoint bears within 0.24 rad');
    fighter._slewMountToward(hp, 0.3, 0.05, 0);
    assert.ok(!hp.canBearOnCursor, 'hardpoint cannot bear past 0.24 rad');
  });

  check('isSlotAlignedToAim: turret tolerance, hardpoints and utility mounts always aligned', () => {
    const cv = ship('corvette_mk1');
    const slot = cv.weapons[0];
    slot.aimErrorRad = 0.17;
    assert.ok(cv.isSlotAlignedToAim(slot), '0.17 rad within default 0.18');
    slot.aimErrorRad = 0.19;
    assert.ok(!cv.isSlotAlignedToAim(slot), '0.19 rad outside default 0.18');
    assert.ok(cv.isSlotAlignedToAim(slot, 0.2), 'custom tolerance honoured');
    const mine = withDef(cv.weapons[1], 'drift_mine');
    mine.aimErrorRad = 2;
    assert.ok(cv.isSlotAlignedToAim(mine), 'mines ignore turret alignment');
    const fighter = ship('fighter_mk1');
    fighter.weapons[0].aimErrorRad = 2;
    assert.ok(fighter.isSlotAlignedToAim(fighter.weapons[0]), 'hardpoints are always aligned');
    assert.ok(cv.isSlotAlignedToAim(null), 'missing slot is treated as aligned');
  });

  // ---------------------------------------------------------------------------
  // Muzzle geometry
  // ---------------------------------------------------------------------------
  check('getMountMuzzleWorldPos rotates rigidly with the hull and barrel', () => {
    const cv = ship('corvette_mk1', { x: 100, y: 50 });
    const slot = cv.weapons[0];
    const a = cv.getMountMuzzleWorldPos(slot, 0);
    const rot = Math.PI / 2;
    cv.body.angle += rot;
    slot.worldAimAngle += rot;
    const b = cv.getMountMuzzleWorldPos(slot, 0);
    const ax = a.x - 100;
    const ay = a.y - 50;
    near(b.x - 100, ax * Math.cos(rot) - ay * Math.sin(rot), 1e-6, 'rotated muzzle x');
    near(b.y - 50, ax * Math.sin(rot) + ay * Math.cos(rot), 1e-6, 'rotated muzzle y');
    assert.ok(Math.hypot(ax, ay) > 1, 'muzzle is offset from the hull centre');
  });

  // ---------------------------------------------------------------------------
  // tryFireSlot gating, bursts, charge, mines, queued modes
  // ---------------------------------------------------------------------------
  check('tryFireSlot: burst weapon fires, starts cooldown, queues follow-up shots', () => {
    const cv = ship('corvette_mk1', { x: 100, y: 50 });
    const projectiles = [];
    const def = cv.weapons[0].def;
    assert.strictEqual(def.id, 'autocannon');
    assert.ok(def.burstCount > 1, 'autocannon is a burst weapon');
    assert.strictEqual(fire(cv, 0, projectiles), true);
    assert.strictEqual(projectiles.length, 1, 'first shot spawns immediately');
    assert.strictEqual(projectiles[0].owner, cv);
    assert.strictEqual(projectiles[0].team, 'player');
    assert.strictEqual(projectiles[0].weapon, def);
    near(cv.weapons[0].cooldownTimer, def.cooldown * cv.getWeaponCooldownMult(), 1e-12, 'cooldown');
    assert.strictEqual(cv.burstQueue.length, def.burstCount - 1, 'remaining burst shots queued');
    cv.burstQueue.forEach((q, i) => {
      assert.strictEqual(q.slot, cv.weapons[0]);
      assert.strictEqual(q.shotIndex, i + 1);
      near(q.timer, (i + 1) * def.burstInterval, 1e-12, `burst timer ${i + 1}`);
    });
    assert.strictEqual(fire(cv, 0, projectiles), false, 'cooldown blocks an immediate second shot');
    assert.strictEqual(projectiles.length, 1);
  });

  check('tryFireSlot: refuses offline, ion-fried, reloading and charging slots', () => {
    const blockers = [
      ['offline', (s) => { s.offline = true; }],
      ['ionFried', (s) => { s.ionFriedTimer = 0.5; }],
      ['reloading', (s) => { s.reloadTimer = 0.5; }],
      ['charging', (s) => { s.charge = { elapsed: 0, duration: 1 }; }]
    ];
    for (const [name, block] of blockers) {
      const cv = ship('corvette_mk1');
      const projectiles = [];
      block(cv.weapons[0]);
      assert.strictEqual(fire(cv, 0, projectiles), false, `${name} slot must not fire`);
      assert.strictEqual(projectiles.length, 0, `${name}: nothing spawned`);
      assert.strictEqual(cv.burstQueue.length, 0, `${name}: nothing queued`);
    }
    assert.strictEqual(fire(ship('corvette_mk1'), 99), false, 'missing slot index');
  });

  check('tryFireSlot: charge weapon starts a telegraph instead of firing', () => {
    const fr = ship('frigate_mk1');
    const idx = fr.weapons.findIndex((s) => s.weaponId === 'railgun');
    const slot = fr.weapons[idx];
    const projectiles = [];
    const target = ship('corvette_mk1', { team: 'enemy', x: 800 });
    assert.strictEqual(fire(fr, idx, projectiles, target), true);
    assert.strictEqual(projectiles.length, 0, 'charging spawns nothing yet');
    assert.ok(slot.charge, 'slot charge started');
    assert.strictEqual(slot.charge.elapsed, 0);
    near(slot.charge.duration, W.railgun.chargeTime, 1e-12, 'charge duration');
    assert.strictEqual(slot.charge.targetShip, target);
    assert.ok(fr.isAnyCharging(), 'ship reports a charge');
    assert.strictEqual(fr.weaponCharge.slot, slot, 'weaponCharge mirrors the charging slot');
    assert.strictEqual(fr.weaponCharge.slotIndex, idx);
    assert.strictEqual(fire(fr, idx, projectiles, target), false, 'cannot re-trigger mid-charge');

    const hot = ship('frigate_mk1');
    hot.overheated = true;
    fire(hot, idx, []);
    near(hot.weapons[idx].charge.duration, W.railgun.chargeTime * 1.25, 1e-12, 'overheat stretches charge x1.25');
  });

  check('tryFireSlot: paired bomb drop releases a pair now and queues the rest in pairs', () => {
    const bomber = ship('bomber_mk1');
    const idx = bomber.weapons.findIndex((s) => s.def.pairedBurstDrop);
    assert.ok(idx >= 0, 'bomber carries a paired-drop weapon');
    const def = bomber.weapons[idx].def;
    const projectiles = [];
    assert.strictEqual(fire(bomber, idx, projectiles), true);
    assert.strictEqual(projectiles.length, 2, 'port + starboard released together');
    assert.strictEqual(bomber.burstQueue.length, def.burstCount - 2);
    bomber.burstQueue.forEach((q) => {
      near(q.timer, Math.floor(q.shotIndex / 2) * def.burstInterval, 1e-12, `pair timer for shot ${q.shotIndex}`);
    });
  });

  check('tryFireSlot: drift mines respect the per-owner live-mine cap', () => {
    const cv = ship('corvette_mk1', { weaponLoadout: ['autocannon', 'autocannon', 'autocannon', 'drift_mine'] });
    const slot = cv.weapons[3];
    const cap = slot.def.maxActiveMines;
    assert.ok(cap > 0, 'drift mine declares a cap');
    const projectiles = [];
    for (let i = 0; i < cap + 2; i++) {
      slot.cooldownTimer = 0;
      assert.strictEqual(fire(cv, 3, projectiles), true, `mine ${i}`);
    }
    near(slot.cooldownTimer, slot.def.cooldown * cv.getWeaponCooldownMult(), 1e-12, 'mine cooldown');
    const live = projectiles.filter((p) => p.alive && p.isMine && p.owner === cv);
    assert.strictEqual(live.length, cap, 'live mines capped');
    assert.strictEqual(projectiles.filter((p) => p.fizzled).length, 2, 'oldest mines fizzle');
    assert.ok(projectiles[0].fizzled && projectiles[1].fizzled, 'fizzle order is oldest-first');
  });

  check('tryFireSlot: arc / decoy modes queue a discharge instead of spawning', () => {
    for (const id of ['multi_arc_cannon', 'wild_weasel']) {
      const cv = ship('corvette_mk1');
      const slot = withDef(cv.weapons[0], id);
      const projectiles = [];
      assert.strictEqual(fire(cv, 0, projectiles), true, `${id} fires`);
      assert.strictEqual(projectiles.length, 0, `${id} spawns no projectile directly`);
      near(slot.cooldownTimer, slot.def.cooldown * cv.getWeaponCooldownMult(), 1e-12, `${id} cooldown`);
      const drained = [];
      cv.drainDischarges(slot.def.fireMode, (p) => drained.push(p));
      assert.strictEqual(drained.length, 1, `${id} queued exactly one discharge`);
      assert.strictEqual(drained[0].slot, slot);
      assert.strictEqual(drained[0].slotIndex, 0);
      assert.strictEqual(drained[0].weaponDef, slot.def);
      cv.drainDischarges(slot.def.fireMode, () => assert.fail('queue must be empty after draining'));
    }
  });

  check('tryFireSlot: beam and tether ignite, refuse when hot or overheated', () => {
    for (const [mode, activeKey] of [['beam', 'beamActive'], ['tether', 'tetherActive']]) {
      const cv = ship('corvette_mk1');
      const slot = withDef(cv.weapons[0], 'channeled_laser', { fireMode: mode });
      assert.strictEqual(fire(cv, 0), true, `${mode} ignites`);
      assert.strictEqual(slot[activeKey], true);
      assert.strictEqual(fire(cv, 0), true, `${mode} keeps channelling`);
      slot[activeKey] = false;
      slot.beamHeat = 0.95;
      assert.strictEqual(fire(cv, 0), false, `${mode} refuses to ignite above 0.92 heat`);
      slot.beamHeat = 0;
      slot.beamOverheated = true;
      assert.strictEqual(fire(cv, 0), false, `${mode} refuses while overheated`);
      slot.beamOverheated = false;
      slot.cooldownTimer = 0.2;
      assert.strictEqual(fire(cv, 0), false, `${mode} refuses to ignite on cooldown`);
    }
  });

  check('_updateBeamSlot: held beam heats and ramps, overheats, then cools and recovers', () => {
    const cv = ship('corvette_mk1');
    const slot = withDef(cv.weapons[0], 'channeled_laser');
    const w = slot.def;
    const maxDur = Math.max(0.8, w.beamMaxDuration);
    const dt = 0.1;
    cv._updateBeamSlot(slot, true, dt);
    assert.strictEqual(slot.beamActive, true, 'holding fire ignites the beam');
    near(slot.beamHeat, dt / maxDur, 1e-12, 'heat climbs by dt/beamMaxDuration');
    near(slot.beamRamp, dt / Math.max(0.4, w.beamRampUpSec), 1e-12, 'ramp climbs by dt/beamRampUpSec');

    cv._updateBeamSlot(slot, false, dt);
    assert.strictEqual(slot.beamActive, false, 'release cuts the beam');
    near(slot.cooldownTimer, w.cooldown * cv.getWeaponCooldownMult(), 1e-12, 'release starts cooldown');

    slot.cooldownTimer = 0;
    let t = 0;
    while (!slot.beamOverheated && t < maxDur + 1) {
      cv._updateBeamSlot(slot, true, dt);
      t += dt;
    }
    assert.ok(slot.beamOverheated, 'sustained fire overheats');
    assert.strictEqual(slot.beamActive, false, 'overheat shuts the beam');
    cv._updateBeamSlot(slot, true, dt);
    assert.strictEqual(slot.beamActive, false, 'cannot re-ignite while overheated');
    let cool = 0;
    while (slot.beamOverheated && cool < 20) {
      cv._updateBeamSlot(slot, false, dt);
      cool += dt;
    }
    assert.ok(!slot.beamOverheated && slot.beamHeat <= 0.12 + EPS, 'overheat clears once heat falls to 0.12');
  });

  // ---------------------------------------------------------------------------
  // Magazines and rotary spool
  // ---------------------------------------------------------------------------
  check('_consumeSlotAmmo: magazine drains, reloads at empty, no-op without a magazine', () => {
    const cv = ship('corvette_mk1', { weaponLoadout: ['autocannon', 'autocannon', 'flak_curtain', 'autocannon'] });
    const slot = cv.weapons[2];
    const mag = slot.def.magSize;
    assert.ok(mag > 0, 'flak curtain has a magazine');
    assert.strictEqual(slot.magAmmo, mag, 'slot starts with a full magazine');
    for (let i = 1; i < mag; i++) {
      cv._consumeSlotAmmo(slot);
      assert.strictEqual(slot.magAmmo, mag - i);
      assert.ok(!(slot.reloadTimer > 0), 'no reload before empty');
    }
    slot.spoolLevel = 0.7;
    cv._consumeSlotAmmo(slot);
    assert.strictEqual(slot.magAmmo, 0);
    near(slot.reloadTimer, slot.def.reloadTime * cv.getWeaponCooldownMult(), 1e-12, 'reload starts at empty');
    assert.strictEqual(slot.spoolLevel, 0, 'reload resets spool');
    assert.strictEqual(fire(cv, 2), false, 'cannot fire while reloading');
    slot.reloadTimer = 0;
    cv._consumeSlotAmmo(slot);
    assert.strictEqual(slot.magAmmo, mag - 1, 'empty magazine refills on the next shot');

    const plain = cv.weapons[0];
    const ammoBefore = plain.magAmmo;
    cv._consumeSlotAmmo(plain);
    assert.strictEqual(plain.magAmmo, ammoBefore, 'no magazine -> untouched');
    assert.ok(!(plain.reloadTimer > 0));
  });

  check('_updateRotarySlot: spools up while held, fires faster, decays on release', () => {
    const cv = ship('corvette_mk1', { weaponLoadout: ['flak_cannon', 'autocannon', 'autocannon', 'autocannon'] });
    const slot = cv.weapons[0];
    const w = slot.def;
    assert.strictEqual(w.fireMode, 'rotary');
    const projectiles = [];
    const dt = 0.05;
    cv._updateRotarySlot(slot, true, dt, projectiles, FX, AU, CAM, null);
    assert.strictEqual(projectiles.length, 1, 'first held tick fires');
    near(slot.spoolLevel, dt / w.spoolUpTime, 1e-12, 'spool grows by dt/spoolUpTime');
    let ticks = 0;
    while (slot.spoolLevel < 1 && ticks++ < 200) {
      slot.cooldownTimer = Math.max(0, slot.cooldownTimer - dt);
      cv._updateRotarySlot(slot, true, dt, projectiles, FX, AU, CAM, null);
    }
    assert.strictEqual(slot.spoolLevel, 1, 'fully spooled');
    slot.cooldownTimer = 0;
    cv._updateRotarySlot(slot, true, dt, projectiles, FX, AU, CAM, null);
    near(slot.cooldownTimer, w.minCooldown * cv.getWeaponCooldownMult(), 1e-12, 'full spool uses minCooldown');
    assert.ok(w.minCooldown < w.cooldown, 'spool makes the gun faster');
    cv._updateRotarySlot(slot, false, 0.1, projectiles, FX, AU, CAM, null);
    near(slot.spoolLevel, 1 - 0.1 / w.spoolDecayTime, 1e-12, 'spool decays by dt/spoolDecayTime');

    slot.reloadTimer = 1;
    const shots = projectiles.length;
    slot.cooldownTimer = 0;
    cv._updateRotarySlot(slot, true, dt, projectiles, FX, AU, CAM, null);
    assert.strictEqual(projectiles.length, shots, 'reloading rotary holds fire');
  });

  check('tryFireSlot: rotary cooldown interpolates with spool level', () => {
    const cv = ship('corvette_mk1', { weaponLoadout: ['flak_cannon', 'autocannon', 'autocannon', 'autocannon'] });
    const slot = cv.weapons[0];
    const w = slot.def;
    slot.spoolLevel = 0.5;
    const projectiles = [];
    assert.strictEqual(fire(cv, 0, projectiles), true);
    assert.strictEqual(projectiles.length, 1);
    near(slot.cooldownTimer, HB.Math.lerp(w.cooldown, w.minCooldown, 0.5) * cv.getWeaponCooldownMult(), 1e-12, 'half-spool cooldown');
  });

  // ---------------------------------------------------------------------------
  // Broadside diagonal stagger
  // ---------------------------------------------------------------------------
  check('broadside stagger: firing a 4-battery mount delays only its diagonal opposite', () => {
    const cr = ship('cruiser_mk1', { mountConfigs: { broad_port_fore: { weaponId: 'twin_cannon' } } });
    const byId = (id) => cr.weapons.findIndex((s) => s.mount.id === id);
    const portFore = byId('broad_port_fore');
    const stbdAft = byId('broad_stbd');
    const portAft = byId('broad_port');
    const stbdFore = byId('broad_stbd_fore');
    assert.ok([portFore, stbdAft, portAft, stbdFore].every((i) => i >= 0), 'cruiser has all four broadside mounts');
    assert.strictEqual(cr.weapons[portFore].def.chargeTime || 0, 0, 'test mount uses a non-charge weapon');
    assert.strictEqual(fire(cr, portFore, []), true);
    const fired = cr.weapons[portFore].cooldownTimer;
    near(cr.weapons[stbdAft].cooldownTimer, Math.max(1.8, fired * 0.75), 1e-12, 'diagonal opposite staggered');
    assert.strictEqual(cr.weapons[portAft].cooldownTimer, 0, 'same-flank aft mount untouched');
    assert.strictEqual(cr.weapons[stbdFore].cooldownTimer, 0, 'opposite-flank fore mount untouched');

    cr.weapons[stbdAft].cooldownTimer = 9;
    cr._applyBroadsideStagger(cr.weapons[portFore]);
    assert.strictEqual(cr.weapons[stbdAft].cooldownTimer, 9, 'stagger never shortens a longer cooldown');

    const fr = ship('frigate_mk1');
    const heavy = fr.weapons.filter((s) => s.mount.mountStyle === 'broadside_heavy');
    assert.ok(heavy.length > 0 && heavy.length < 4, 'frigate has fewer than four broadside mounts');
    fr._applyBroadsideStagger(heavy[0]);
    assert.ok(fr.weapons.every((s) => s.cooldownTimer === 0), 'no stagger below four broadside mounts');

    // Same cruiser geometry with one battery re-styled (per-slot mount copy): three mounts -> no stagger.
    const cr3 = ship('cruiser_mk1');
    const idx3 = (id) => cr3.weapons.findIndex((s) => s.mount.id === id);
    cr3.weapons[idx3('broad_port')].mount.mountStyle = 'steady_turret';
    cr3.weapons[idx3('broad_port_fore')].cooldownTimer = 3;
    cr3._applyBroadsideStagger(cr3.weapons[idx3('broad_port_fore')]);
    assert.strictEqual(cr3.weapons[idx3('broad_stbd')].cooldownTimer, 0, 'three broadside mounts do not stagger');
    assert.ok(ship('cruiser_mk1').weapons.every((s) => s.mount.mountStyle !== 'steady_turret' || !/^broad_/.test(s.mount.id)), 'shared mount data untouched');
  });

  // ---------------------------------------------------------------------------
  // Secondary Capacitor Bank
  // ---------------------------------------------------------------------------
  check('evaluateSecondaryBankReadiness: ready / charging / locked / cadence', () => {
    const fr = ship('frigate_mk1');
    const def = fr.getSecondaryBankWeaponDef();
    assert.ok(def && def.secCapCost > 0, 'frigate bank is a tap weapon with a shot cost');
    let r = fr.getSecondaryBankReadiness();
    assert.strictEqual(r.ready, true);
    assert.strictEqual(r.reason, 'ready');
    assert.strictEqual(r.requiredCap, def.secCapCost);

    fr.secCap = def.secCapCost / 2;
    r = fr.getSecondaryBankReadiness();
    assert.strictEqual(r.reason, 'charging');
    near(r.frac, 0.5, 1e-9, 'charging frac = cap / shot cost');

    fr.secCapLocked = true;
    r = fr.getSecondaryBankReadiness();
    assert.strictEqual(r.reason, 'locked');
    assert.strictEqual(r.requiredCap, Math.max(fr.secCapEmptyLockThreshold, def.secCapCost));

    fr.secCapLocked = false;
    fr.secCap = fr.secCapMax;
    fr.secCapCadenceTimer = def.secCapCadence / 2;
    r = fr.getSecondaryBankReadiness();
    assert.strictEqual(r.reason, 'cadence');
    near(r.frac, 0.5, 1e-9, 'cadence frac');
    const viaModule = HB.WeaponBattery.evaluateSecondaryBankReadiness(fr, []);
    assert.strictEqual(viaModule.reason, 'cadence', 'empty override falls back to the ship bank def');
  });

  check('_updateSecondaryCapacitorBank: tap volley spends cap, then regenerates and unlocks', () => {
    const fr = ship('frigate_mk1');
    const def = fr.getSecondaryBankWeaponDef();
    fr.controls.aimWorldX = 600;
    fr.controls.aimWorldY = 0;
    fr.controls.fireSecondaryBank = true;
    const projectiles = [];
    const dt = 1 / 60;
    fr._updateSecondaryCapacitorBank(dt, [fr], projectiles, FX, AU, CAM, null);
    assert.ok(fr.secCapFiring, 'bank fired on the first tick');
    const spent = fr.secCapMax - fr.secCap;
    assert.ok(spent > 0 && Math.abs(spent / def.secCapCost - Math.round(spent / def.secCapCost)) < 1e-9, `cap spent in whole shots (${spent})`);
    assert.ok(projectiles.length >= 1, 'at least one shell spawned now');
    near(fr.secCapCadenceTimer, def.secCapCadence, 1e-12, 'cadence timer armed');

    const capAfter = fr.secCap;
    fr._updateSecondaryCapacitorBank(dt, [fr], projectiles, FX, AU, CAM, null);
    assert.strictEqual(fr.secCap, capAfter, 'no second volley during cadence');

    fr.controls.fireSecondaryBank = false;
    fr.secCap = 10;
    fr.secCapLocked = true;
    fr.secCapRegenPause = 0;
    let t = 0;
    while (fr.secCapLocked && t < 5) {
      fr._updateSecondaryCapacitorBank(dt, [fr], projectiles, FX, AU, CAM, null);
      t += dt;
    }
    assert.ok(!fr.secCapLocked, 'lock clears once the cap refills');
    assert.ok(fr.secCap >= fr.secCapEmptyLockThreshold, 'unlock happens at the empty-lock threshold');
    near(t, (fr.secCapEmptyLockThreshold - 10) / fr.secCapRegenPerSec, 2 * dt, 'regen rate');
  });

  check('_updateSecondaryCapacitorBank: continuous rotary bank spools and pays per shell', () => {
    const fr = ship('frigate_mk1', { mountConfigs: { dorsal_fore: { weaponId: 'flak_cannon' } } });
    const def = fr.getSecondaryBankWeaponDef();
    assert.strictEqual(def.id, 'flak_cannon');
    assert.strictEqual(def.secCapMode, 'continuous');
    assert.ok(def.secCapCostPerShot > 0, 'flak bank charges per shell');
    fr.controls.aimWorldX = 600;
    fr.controls.aimWorldY = 0;
    fr.controls.fireSecondaryBank = true;
    const projectiles = [];
    const dt = 1 / 60;
    for (let i = 0; i < 30; i++) fr._updateSecondaryCapacitorBank(dt, [fr], projectiles, FX, AU, CAM, null);
    assert.ok(projectiles.length > 0, 'rotary bank fired');
    near(fr.secCapMax - fr.secCap, projectiles.length * def.secCapCostPerShot, 1e-9, 'cap spent = shells x per-shell cost');
    assert.ok(fr._secRotarySpool > 0.5, `bank spooled (${fr._secRotarySpool})`);

    fr.controls.fireSecondaryBank = false;
    const spool = fr._secRotarySpool;
    fr._updateSecondaryCapacitorBank(0.1, [fr], projectiles, FX, AU, CAM, null);
    assert.ok(fr._secRotarySpool < spool, 'spool decays on release');
  });

  check('Treaty pulse_repeater: alternates port/stbd wingtip spawn positions on fighter hardpoint', () => {
    const f = ship('fighter_mk1', { weaponLoadout: ['pulse_repeater', 'pulse_lance'] });
    const projectiles = [];
    assert.ok(f.tryFireSlot(0, projectiles, FX, AU, CAM, null), 'first pulse_repeater burst fires');
    assert.strictEqual(projectiles.length, 1, 'first wingtip laser rod spawned immediately');
    for (let i = 0; i < 6; i++) f.update(1 / 60, projectiles, FX, [], AU, CAM, null, [f]); // 0.10s -> fires 2nd burst rod
    assert.strictEqual(projectiles.length, 2, 'second wingtip laser rod spawned from burst queue');
    assert.strictEqual(projectiles[0].weapon.trailStyle, 'laser_rod');
    assert.ok(projectiles[0].y * projectiles[1].y < 0, `wingtip alternation flips sign (${projectiles[0].y} vs ${projectiles[1].y})`);
    near(Math.abs(projectiles[0].y), 8, 1e-6, 'wingtip offset matches alternateWingtipOffset');
  });

  check('Treaty pulse_lance & focus_beam: lock-in 3-tick lance and 1.8s thermal cutter without missile-slicing', () => {
    const f = ship('fighter_mk1', { weaponLoadout: ['pulse_repeater', 'pulse_lance'] });
    const projectiles = [];
    assert.ok(f.tryFireSlot(1, projectiles, FX, AU, CAM, null), 'pulse_lance begins charge');
    assert.ok(f.weapons[1].charge, 'charge state created');
    assert.strictEqual(f.weapons[1].def.piercesMissiles, false, 'pulse_lance does not slice missiles');
    const dt = 1 / 60;
    for (let i = 0; i < 11; i++) f.update(dt, projectiles, FX, [], AU, CAM, null, [f]); // 0.183s -> past 0.68 lock commit
    assert.strictEqual(typeof f.weapons[1].charge.lockedWorldAngle, 'number', 'aim angle locks before snap fire');
    for (let i = 0; i < 5; i++) f.update(dt, projectiles, FX, [], AU, CAM, null, [f]); // crosses 0.25s charge completion
    assert.strictEqual(f.weapons[1].charge, null, 'charge completed and fired');
    const fired = [];
    f.drainDischarges('lance', (r) => fired.push(r));
    assert.strictEqual(fired.length, 1, 'first instant snap queued immediately');
    assert.strictEqual(f.lanceBurstQueue.length, 2, 'two follow-up snaps queued');
    for (let i = 0; i < 14; i++) f.update(dt, projectiles, FX, [], AU, CAM, null, [f]); // 0.23s -> fires remaining 2 snaps
    f.drainDischarges('lance', (r) => fired.push(r));
    assert.strictEqual(fired.length, 3, 'all three staggered pulse_lance snaps discharged');
    assert.strictEqual(f.lanceBurstQueue.length, 0, 'lance burst queue drained');

    const fc = ship('fighter_mk1', { weaponLoadout: ['pulse_repeater', 'focus_beam'] });
    const bSlot = fc.weapons[1];
    assert.strictEqual(bSlot.def.slicesMissiles, false, 'focus_beam does not slice missiles');
    assert.strictEqual(bSlot.def.color, '#ff5a26', 'focus_beam uses Molten Orange-Red anti-armor color');
    fc._updateBeamSlot(bSlot, true, 0.5);
    assert.ok(bSlot.beamActive && bSlot.beamHeat > 0.25, 'focus_beam activates and heats');
    fc._updateBeamSlot(bSlot, true, 1.5);
    assert.ok(bSlot.beamOverheated && !bSlot.beamActive, 'focus_beam overheats cleanly at 1.8s');
  });

  check('_updateSecondaryCapacitorBank: continuous beam bank (channeled_laser) ignites, drains, and stops on release', () => {
    const fr = ship('frigate_mk1', {
      mountConfigs: {
        dorsal_fore: { weaponId: 'channeled_laser', group: 'secondary_bank' },
        sec_aft: { weaponId: 'channeled_laser', group: 'secondary_bank' }
      }
    });
    const def = fr.getSecondaryBankWeaponDef();
    assert.strictEqual(def.id, 'channeled_laser');
    assert.strictEqual(def.slicesMissiles, true, 'Cutting Laser MMB retains missile-slicing');
    assert.strictEqual(def.color, '#ff5a26', 'Cutting Laser uses Molten Orange-Red anti-armor color');
    fr.controls.aimWorldX = 600;
    fr.controls.aimWorldY = 0;
    fr.controls.fireSecondaryBank = true;
    const projectiles = [];
    const dt = 1 / 60;
    for (let i = 0; i < 20; i++) fr._updateSecondaryCapacitorBank(dt, [fr], projectiles, FX, AU, CAM, null);
    assert.ok(fr.secCapFiring, 'beam secondary bank firing');
    assert.ok(fr.secCap < fr.secCapMax - def.secCapIgniteCost, `beam bank paid ignite + continuous drain (${fr.secCap})`);
    assert.ok(fr.weapons.some((s) => s.controlGroup === 'secondary_bank' && s.beamActive), 'at least one MMB laser turret active');

    fr.controls.fireSecondaryBank = false;
    fr._updateSecondaryCapacitorBank(dt, [fr], projectiles, FX, AU, CAM, null);
    assert.ok(!fr.weapons.some((s) => s.controlGroup === 'secondary_bank' && s.beamActive), 'MMB beam shuts off on release');
  });

  check('HB.Factions: Treaty Energy weapon and preset gating stays isolated from Concord/Farline', () => {
    assert.ok(HB.Factions.isWeaponAllowedForFaction('treaty', 'pulse_repeater', 'small'));
    assert.ok(HB.Factions.isWeaponAllowedForFaction('treaty', 'focus_beam', 'small'));
    assert.ok(!HB.Factions.isWeaponAllowedForFaction('treaty', 'autocannon', 'small'));
    assert.ok(HB.Factions.isWeaponAllowedForFaction('treaty', 'channeled_laser', 'medium'));
    assert.ok(HB.Factions.isWeaponAllowedForFaction('treaty', 'shield_disruptor', 'medium'));
    assert.ok(!HB.Factions.isWeaponAllowedForFaction('concord', 'pulse_repeater', 'small'));
    assert.ok(HB.Factions.isWeaponAllowedForFaction('concord', 'autocannon', 'small'));
    assert.ok(HB.Factions.isPresetAllowedForFaction('treaty', HB.Data.FIGHTER_PRESETS.treaty_interceptor, HB.Data.SHIPS.fighter_mk1));
    assert.ok(!HB.Factions.isPresetAllowedForFaction('treaty', HB.Data.FIGHTER_PRESETS.assault_striker, HB.Data.SHIPS.fighter_mk1));
    assert.ok(HB.Factions.isPresetAllowedForFaction('treaty', HB.Data.FRIGATE_PRESETS.treaty_aegis_plasma, HB.Data.SHIPS.frigate_mk1));
    assert.ok(!HB.Factions.isPresetAllowedForFaction('treaty', HB.Data.FRIGATE_PRESETS.aegis_line, HB.Data.SHIPS.frigate_mk1));
    assert.ok(HB.Factions.isPresetAllowedForFaction('concord', HB.Data.FIGHTER_PRESETS.assault_striker, HB.Data.SHIPS.fighter_mk1));
  });

  return `${checks} checks`;
}

module.exports = { runWeaponBatteryTests };

if (require.main === module) {
  console.log(`Weapon battery tests: ${runWeaponBatteryTests()}`);
}
