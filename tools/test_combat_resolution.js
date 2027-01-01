'use strict';

/**
 * BITTER ORBIT — Combat resolution regression tests (hit resolver + ship damage layers).
 *
 * Exercises the REAL engine paths (`HB.Game` hit-resolver mixin, `HB.Ship` damage mixin)
 * on a headless game; spies are only used to observe which targets a splash selects,
 * never to re-implement damage math. Run standalone (`node tools/test_combat_resolution.js`)
 * or via `tools/run_tests.js` (Check 5b).
 */

const assert = require('assert');
const { createHeadlessGame } = require('./lib/headless');

const EPS = 1e-6;

/** Structural equality that ignores realm (engine objects live in a separate vm context). */
function deepEq(actual, expected, msg) {
  assert.deepStrictEqual(JSON.parse(JSON.stringify(actual)), JSON.parse(JSON.stringify(expected)), msg);
}

function runCombatResolutionTests() {
  const { HB, game } = createHeadlessGame({ seed: 2027, localStorage: true, mockImage: true, stubVisuals: true });
  const world = game.world;
  let checks = 0;
  const check = (label, fn) => {
    const saved = {
      ships: world.ships,
      asteroids: world.asteroids,
      planets: world.planets,
      projectiles: world.projectiles,
      diplomacy: world.diplomacy
    };
    try {
      world.asteroids = [];
      world.planets = [];
      world.projectiles = [];
      fn();
    } catch (err) {
      err.message = `[combat] ${label}: ${err.message}`;
      throw err;
    } finally {
      Object.assign(world, saved);
      // Drop any per-instance spies so the prototype methods are live again.
      for (const k of ['_resolveDirectHit', '_resolveAsteroidHit', '_damageInterceptable']) {
        if (Object.prototype.hasOwnProperty.call(game, k)) delete game[k];
      }
    }
    checks++;
  };
  const ship = (team, x, y, angle, hull) =>
    new HB.Ship({ shipDefId: hull || 'corvette_mk1', x, y, angle: angle || 0, team });
  const shieldTotal = (s) => s.shields.front + s.shields.left + s.shields.right + s.shields.rear;
  const armorTotal = (s) => s.armor.front + s.armor.left + s.armor.right + s.armor.rear;
  const effectiveHp = (s) => s.hull + armorTotal(s) + shieldTotal(s);
  const spyOn = (name) => {
    const calls = [];
    game[name] = (...args) => {
      calls.push(args);
      return { destroyed: false };
    };
    return calls;
  };

  // ---------------------------------------------------------------------------
  // _castWeaponRay: closest-hit ordering, diplomacy, shields vs hull, occlusion, pierce
  // ---------------------------------------------------------------------------
  check('castWeaponRay closest hostile, skips friendlies, stops at shield wall', () => {
    const shooter = ship('player', 0, 0);
    const friend = ship('player', 200, 0);
    const near = ship('enemy', 400, 0); // faces +X, so the shooter sits in its rear arc
    const far = ship('enemy', 900, 0);
    world.ships = [shooter, friend, near, far];
    const r = game._castWeaponRay(0, 0, 1, 0, 2000, shooter, {});
    assert.strictEqual(r.hitTarget, near, 'nearest hostile must be hit; friendly in path ignored');
    assert.strictEqual(r.hitType, 'shield');
    assert.ok(Math.abs(r.dist - (400 - near.def.shieldRadius)) < EPS, `shield-wall dist ${r.dist}`);
    assert.ok(Math.abs(r.endX - r.dist) < EPS && Math.abs(r.endY) < EPS, 'end point lies on the ray');
    assert.strictEqual(r.shipHits, null, 'non-pierce mode has no shipHits list');
  });

  check('castWeaponRay hull contact when struck facing is down; beam half-width pads', () => {
    const shooter = ship('player', 0, 0);
    const target = ship('enemy', 400, 0);
    world.ships = [shooter, target];
    const padded = game._castWeaponRay(0, 0, 1, 0, 2000, shooter, { beamHalfW: 20 });
    // Default shield pad is 40% of the beam half-width.
    assert.ok(Math.abs(padded.dist - (400 - target.def.shieldRadius - 8)) < EPS, `padded dist ${padded.dist}`);
    target.shields.rear = 0;
    target.shields.downTimers.rear = 2.0;
    const r = game._castWeaponRay(0, 0, 1, 0, 2000, shooter, {});
    assert.strictEqual(r.hitType, 'ship');
    assert.ok(Math.abs(r.dist - (400 - target.body.radius)) < EPS, `hull dist ${r.dist}`);
  });

  check('castWeaponRay range limit, skipShips and pierce ordering', () => {
    const shooter = ship('player', 0, 0);
    const near = ship('enemy', 400, 0);
    const far = ship('enemy', 900, 0);
    world.ships = [shooter, far, near]; // deliberately out of distance order
    const short = game._castWeaponRay(0, 0, 1, 0, 200, shooter, {});
    assert.strictEqual(short.hitType, 'none');
    assert.strictEqual(short.dist, 200);
    const skipped = game._castWeaponRay(0, 0, 1, 0, 2000, shooter, { skipShips: true });
    assert.strictEqual(skipped.hitType, 'none');
    assert.strictEqual(skipped.hitTarget, null);
    const pierce = game._castWeaponRay(0, 0, 1, 0, 2000, shooter, { pierce: true });
    const order = pierce.shipHits.map((h) => (h.target === near ? 'near' : h.target === far ? 'far' : h.target.id));
    deepEq(order, ['near', 'far'], 'pierce hits must be sorted nearest-first');
    assert.ok(pierce.shipHits[0].t < pierce.shipHits[1].t);
    assert.strictEqual(pierce.hitTarget, null, 'pierce mode reports hits via shipHits only');
  });

  check('castWeaponRay monolith-only occlusion blocks ships behind indestructible rock', () => {
    const shooter = ship('player', 0, 0);
    const target = ship('enemy', 400, 0);
    world.ships = [shooter, target];
    const mono = { alive: true, indestructible: true, body: { x: 150, y: 0, radius: 30 } };
    const rubble = { alive: true, indestructible: false, body: { x: 150, y: 0, radius: 30 } };
    world.asteroids = [mono];
    const blocked = game._castWeaponRay(0, 0, 1, 0, 2000, shooter, { monolithsOnly: true });
    assert.strictEqual(blocked.hitType, 'asteroid');
    assert.strictEqual(blocked.hitAsteroid, mono);
    assert.strictEqual(blocked.hitTarget, null, 'ship behind the monolith must not be hit');
    assert.ok(Math.abs(blocked.dist - 120) < EPS, `monolith dist ${blocked.dist}`);
    world.asteroids = [rubble];
    const through = game._castWeaponRay(0, 0, 1, 0, 2000, shooter, { monolithsOnly: true });
    assert.strictEqual(through.hitTarget, target, 'destructible rubble is ignored in monolith-only mode');
  });

  // ---------------------------------------------------------------------------
  // _applyRadialSplash: target selection, falloff shape, multi-tick, asteroid + ordnance filters
  // ---------------------------------------------------------------------------
  check('radial splash hits hostiles inside radius only, with monotonic falloff', () => {
    const owner = ship('player', -3000, 0);
    const R = ship('enemy', 0, 0).def.shieldRadius; // all facings start shielded
    const surface = ship('enemy', 0, R); // exactly on the shield wall
    const nearT = ship('enemy', R + 20, 0);
    const farT = ship('enemy', -(R + 60), 0);
    const outside = ship('enemy', 1000, 0);
    const friendly = ship('player', 0, -(R + 10));
    world.ships = [owner, surface, nearT, farT, outside, friendly];
    const calls = spyOn('_resolveDirectHit');
    const p = { x: 0, y: 0, team: 'player', owner, weapon: { damage: 100 } };
    game._applyRadialSplash(p, { splashRadius: 80, radialFalloff: true, minFalloff: 0.5 });
    const dmgBy = new Map(calls.map((c) => [c[2], c[7]]));
    const label = new Map([[surface, 'surface'], [nearT, 'near'], [farT, 'far'], [outside, 'outside'], [friendly, 'friendly']]);
    deepEq([...dmgBy.keys()].map((t) => label.get(t)), ['surface', 'near', 'far'], 'only hostiles inside splash radius');
    assert.ok(Math.abs(dmgBy.get(surface) - 100) < EPS, 'surface contact takes full damage');
    assert.ok(dmgBy.get(nearT) < 100 && dmgBy.get(nearT) > dmgBy.get(farT), 'damage falls off with distance');
    assert.ok(dmgBy.get(farT) >= 50 - EPS, 'falloff floors at minFalloff');
    for (const c of calls) {
      assert.strictEqual(c[0], owner, 'kill credit goes to the projectile owner');
      const [hx, hy, tgt] = [c[3], c[4], c[2]];
      const rr = Math.hypot(hx - tgt.body.x, hy - tgt.body.y);
      assert.ok(Math.abs(rr - tgt.def.shieldRadius) < 1e-3, 'impact snapped onto the shield wall');
    }
  });

  check('radial splash without falloff, multi-tick contacts', () => {
    const owner = ship('player', -3000, 0);
    const t = ship('enemy', 150, 0);
    world.ships = [owner, t];
    const calls = spyOn('_resolveDirectHit');
    const p = { x: 0, y: 0, team: 'player', owner, weapon: { damage: 40 } };
    game._applyRadialSplash(p, { splashRadius: 80 });
    assert.strictEqual(calls.length, 1);
    assert.strictEqual(calls[0][7], 40, 'no falloff => full weapon damage');
    calls.length = 0;
    game._applyRadialSplash(p, { splashRadius: 80, ticks: 3 });
    assert.strictEqual(calls.length, 3, 'ticks=3 => three jittered contacts');
    const xs = new Set(calls.map((c) => c[4].toFixed(6)));
    assert.strictEqual(xs.size, 3, 'multi-tick contacts are jittered around the rim');
  });

  check('radial splash chips destructible asteroids and pops hostile ordnance in range', () => {
    const owner = ship('player', -3000, 0);
    world.ships = [owner];
    const mk = (x, extra) => Object.assign({ alive: true, radius: 20, body: { x, y: 0 } }, extra);
    const chip = mk(60);
    const mono = mk(60, { indestructible: true });
    const skip = mk(60);
    const tooFar = mk(500);
    world.asteroids = [chip, mono, skip, tooFar];
    const mkOrd = (team, x, interceptable) => ({
      alive: true,
      team,
      x,
      y: 0,
      weapon: { interceptRadius: 15 },
      isInterceptable: () => interceptable
    });
    const hostileOrd = mkOrd('enemy', 50, true);
    world.projectiles = [hostileOrd, mkOrd('player', 50, true), mkOrd('enemy', 50, false), mkOrd('enemy', 400, true)];
    const astCalls = spyOn('_resolveAsteroidHit');
    const ordCalls = spyOn('_damageInterceptable');
    const p = { x: 0, y: 0, team: 'player', owner, weapon: { damage: 30 } };
    game._applyRadialSplash(p, { splashRadius: 80, skipAsteroid: skip, interceptableDamage: 5, asteroidDamage: 12 });
    assert.ok(astCalls.length === 1 && astCalls[0][0] === chip, 'skips indestructible, skipAsteroid and out-of-range rocks');
    assert.strictEqual(astCalls[0][6], 12, 'asteroidDamage override is honoured');
    assert.ok(ordCalls.length === 1 && ordCalls[0][0] === hostileOrd, 'only hostile interceptable ordnance in range');
    assert.strictEqual(ordCalls[0][1], 5);
  });

  // ---------------------------------------------------------------------------
  // _damageInterceptable: dead/non-interceptable guard and shoot-down stat accounting
  // ---------------------------------------------------------------------------
  check('damageInterceptable guards and player shoot-down accounting', () => {
    let applied = 0;
    const mkMissile = (over) =>
      Object.assign(
        {
          alive: true,
          x: 0,
          y: 0,
          isMine: false,
          weapon: { category: 'missile' },
          isInterceptable: () => true,
          applyInterceptDamage: (d) => {
            applied++;
            return { destroyed: d >= 5 };
          }
        },
        over
      );
    deepEq(game._damageInterceptable(mkMissile({ alive: false }), 10, null), { destroyed: false });
    deepEq(
      game._damageInterceptable(mkMissile({ isInterceptable: () => false }), 10, null),
      { destroyed: false }
    );
    assert.strictEqual(applied, 0, 'guarded ordnance must not take damage');
    const player = { isPlayer: true };
    const before = game.matchStats.playerMissilesShotDown;
    assert.strictEqual(game._damageInterceptable(mkMissile(), 1, player).destroyed, false);
    assert.strictEqual(game.matchStats.playerMissilesShotDown, before, 'survived hit is not a shoot-down');
    assert.strictEqual(game._damageInterceptable(mkMissile(), 10, player).destroyed, true);
    assert.strictEqual(game.matchStats.playerMissilesShotDown, before + 1);
    game._damageInterceptable(mkMissile({ isMine: true }), 10, player);
    game._damageInterceptable(mkMissile(), 10, { isPlayer: false });
    assert.strictEqual(game.matchStats.playerMissilesShotDown, before + 1, 'mines and AI kills do not count');
  });

  // ---------------------------------------------------------------------------
  // _resolveProjectileHit -> applyHit: damage layers absorb in order shield -> armor -> hull
  // ---------------------------------------------------------------------------
  check('projectile hit layering: shields, then armor, then hull', () => {
    const shooter = ship('player', 0, 0);
    const target = ship('enemy', 400, 0);
    world.ships = [shooter, target];
    const fire = (weaponId) => {
      const p = new HB.Projectile({
        x: 300,
        y: 0,
        vx: 800,
        vy: 0,
        team: 'player',
        weapon: HB.Data.WEAPONS[weaponId],
        owner: shooter
      });
      p.prevX = 250;
      p.prevY = 0;
      game._resolveProjectileHit(p, target);
    };
    const hull0 = target.hull;
    const armor0 = target.armor.rear;
    const shield0 = target.shields.rear;
    fire('autocannon');
    assert.ok(target.shields.rear < shield0, 'raised rear shield absorbs the round');
    assert.strictEqual(target.hull, hull0, 'hull untouched while shield holds');
    assert.strictEqual(target.armor.rear, armor0, 'armor untouched while shield holds');

    target.shields.rear = 0;
    target.shields.downTimers.rear = 2.0;
    fire('autocannon');
    assert.ok(target.armor.rear < armor0, 'armor plate absorbs once the facing is down');
    assert.strictEqual(target.hull, hull0, 'light round is stopped by intact armor');

    fire('railgun');
    assert.ok(target.hull < hull0, 'heavy round breaches armor into the hull');
    assert.ok(target.armor.rear <= EPS, 'breached plate is stripped');
  });

  // ---------------------------------------------------------------------------
  // Ship quadrant burn DoT (ship_damage.js)
  // ---------------------------------------------------------------------------
  check('quad burn input guards, facing fallback and non-stacking re-application', () => {
    const s = ship('enemy', 0, 0);
    s.applyQuadBurn('rear', 0, 3);
    s.applyQuadBurn('rear', 30, 0);
    assert.ok(!s.quadBurns || !s.quadBurns.rear, 'zero damage / duration is ignored');
    s.applyQuadBurn('top', 30, 3);
    assert.ok(s.quadBurns.front, 'unknown facing falls back to front');
    s.applyQuadBurn('rear', 30, 3); // 10 dps, 3 s
    s.applyQuadBurn('rear', 6, 1); // weaker + shorter: must not downgrade
    assert.ok(Math.abs(s.quadBurns.rear.dps - 10) < EPS, 'weaker burn keeps the stronger dps');
    assert.ok(Math.abs(s.quadBurns.rear.remaining - 3) < EPS, 'shorter burn keeps the longer timer');
    s.applyQuadBurn('rear', 60, 4); // 15 dps, 4 s
    assert.ok(Math.abs(s.quadBurns.rear.dps - 15) < EPS);
    assert.ok(Math.abs(s.quadBurns.rear.remaining - 4) < EPS);
  });

  check('quad burn ticks damage over its duration, never exceeding the total, then expires', () => {
    const s = ship('enemy', 0, 0);
    const total = 45;
    s.applyQuadBurn('rear', total, 3);
    const hp0 = effectiveHp(s);
    const dt = 1 / 30;
    for (let t = 0; t < 4; t += dt) s._updateQuadBurns(dt, null);
    const lost = hp0 - effectiveHp(s);
    assert.ok(lost > 0, 'burn must deal damage');
    assert.ok(lost <= total + EPS, `burn dealt ${lost} > total ${total}`);
    assert.strictEqual(s.quadBurns.rear, null, 'expired burn is cleared');
    assert.ok(s.alive);
  });

  return `${checks} combat checks`;
}

module.exports = { runCombatResolutionTests };

if (require.main === module) {
  console.log(runCombatResolutionTests());
}
