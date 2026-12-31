(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  if (!HB.Game) return;

  const LEGACY_QUEUE_TO_TYPE = {
    pendingLanceDischarges: 'lance',
    pendingArcDischarges: 'arc',
    pendingEcmDischarges: 'ecm',
    pendingDecoyLaunches: 'decoy',
    pendingCapitalIonDischarges: 'capital_ion',
    pendingTractorLocks: 'tractor',
    pendingSpinalDischarges: 'spinal',
    pendingPpdLocks: 'ppd',
    pendingCloakEvents: 'cloak',
    pendingConeDischarges: 'cone'
  };

  const registry = Object.create(null);
  const phases = {
    prePhysics: [],
    postCollision: []
  };

  function register(id, phase, tickFn) {
    if (!phases[phase]) {
      phases[phase] = [];
    }
    const existing = registry[id];
    if (existing) {
      existing.phase = phase;
      existing.tick = tickFn;
      return existing;
    }
    const entry = { id, phase, tick: tickFn };
    registry[id] = entry;
    phases[phase].push(id);
    return entry;
  }

  function tickPhase(phase, game, dt) {
    const list = phases[phase];
    if (!list) return;
    for (let i = 0; i < list.length; i++) {
      const entry = registry[list[i]];
      if (entry && entry.tick) {
        entry.tick(game, dt);
      }
    }
  }

  // Preserves exact pre-Phase-2 _fixedUpdate execution order (vaulted handlers supplied by weapon_behaviors_vault.js)
  register('vortex', 'prePhysics', (g, dt) => g._updateVortices && g._updateVortices(dt));
  register('tractor', 'prePhysics', (g, dt) => g._updateTractorBeams && g._updateTractorBeams(dt));

  register('beam', 'postCollision', (g, dt) => g._updateActiveBeams && g._updateActiveBeams(dt));
  register('lance', 'postCollision', (g) => g._updateLanceDischarges && g._updateLanceDischarges());
  register('spinal', 'postCollision', (g) => g._updateSpinalDischarges());
  register('ppd', 'postCollision', (g, dt) => g._updatePpdVolleys && g._updatePpdVolleys(dt));
  register('tether', 'postCollision', (g, dt) => g._updateActiveTethers && g._updateActiveTethers(dt));
  register('cone', 'postCollision', (g) => g._updateConeDischarges && g._updateConeDischarges());
  register('ecm', 'postCollision', (g) => g._updateEcmDischarges && g._updateEcmDischarges());
  register('decoy', 'postCollision', (g, dt) => g._updateWildWeaselDecoys && g._updateWildWeaselDecoys(dt));
  register('capital_ion', 'postCollision', (g) => g._updateCapitalIonDischarges && g._updateCapitalIonDischarges());
  register('cloak', 'postCollision', (g, dt) => g._updateCloakStealth(dt));
  register('arc', 'postCollision', (g) => g._updateArcDischarges());

  const behaviorMethods = {
    _drainDischarges(type, handler) {
      const ships = this.world.ships;
      for (let i = 0; i < ships.length; i++) {
        const ship = ships[i];
        if (!ship || !ship.alive) continue;
        if (typeof ship.drainDischarges === 'function') {
          ship.drainDischarges(type, (req) => handler(ship, req));
        }
      }
    },

    _drainShipQueue(queueKey, handler) {
      const mapped = LEGACY_QUEUE_TO_TYPE[queueKey];
      if (mapped) {
        this._drainDischarges(mapped, handler);
        return;
      }
      const ships = this.world.ships;
      for (let i = 0; i < ships.length; i++) {
        const ship = ships[i];
        if (!ship || !ship.alive) continue;
        const queue = ship[queueKey];
        if (!queue || queue.length === 0) continue;
        while (queue.length > 0) {
          handler(ship, queue.shift());
        }
      }
    },

    _tickWeaponBehaviors(phase, dt) {
      WeaponBehaviors.tickPhase(phase, this, dt);
    },

    /** Crackling violet arcs on every Ion-fried mount so knocked-out turrets read clearly at a glance */
    _updateIonFriedSparks(dt) {
      if (!this.effects || typeof this.effects.spawnLightningBolt !== 'function') return;
      const ships = this.world.ships;
      for (let i = 0; i < ships.length; i++) {
        const sh = ships[i];
        if (!sh || !sh.alive || !Array.isArray(sh.weapons)) continue;
        for (let k = 0; k < sh.weapons.length; k++) {
          const sl = sh.weapons[k];
          if (!sl || sl.offline || (sl.ionFriedTimer || 0) <= 0.05) continue;
          sl._ionSparkT = (sl._ionSparkT || 0) - dt;
          if (sl._ionSparkT > 0) continue;
          sl._ionSparkT = 0.14 + HB.RNG.vfx() * 0.1;
          const mp = sh.getMountWorldPos(sl);
          const a = HB.RNG.vfx() * HB.Math.TWO_PI;
          const len = 12 + HB.RNG.vfx() * 16;
          this.effects.spawnLightningBolt(
            mp.x,
            mp.y,
            mp.x + Math.cos(a) * len,
            mp.y + Math.sin(a) * len,
            '#c084fc',
            '#ffffff',
            0.12,
            1.6,
            true
          );
        }
      }
    },

    /**
     * Resolve instant Arc Emitter & MK-II Multi-Arc Cannon discharges (occluded by Planets & Asteroids!):
     * - Small `arc_lightning`: hits 1 ship + chains across hostile missiles/mines.
     * - Medium `multi_arc_cannon` (`chainsToShips: true`): jumps across MULTIPLE hostile ships (75% hop dmg)
     *   AND missiles/mines/torpedoes up to `arcChainCount` (5) hops within `arcChainRange` (210m)!
     */
    _updateArcDischarges() {
      const ships = this.world.ships;
      const projectiles = this.world.projectiles;
      const asteroids = this.world.asteroids;
      const planets = this.world.planets;

      this._drainDischarges('arc', (ship, req) => {
        const w = req.weaponDef;
        const slot = req.slot;
        const origin = ship.getMountMuzzleWorldPos(slot);
        const aimAngle = slot ? slot.worldAimAngle : ship.body.angle;
        const range = w.range || 320;
        const cone = w.arcConeHalfAngle || 32 * HB.Math.DEG_TO_RAD;
        const maxChains = w.arcChainCount || 4;
        const chainRange = w.arcChainRange || 135;
        const boltLife = w.arcDuration || 0.16;
        const chainsToShips = Boolean(w.chainsToShips);
        const isHeavy = w.mountSize === 'medium';
        const arcVisScale =
          typeof HB.getWeaponVisualScale === 'function' ? HB.getWeaponVisualScale(ship, w) : 1.0;
        const primaryBoltWidth = (isHeavy ? 4.4 : 3.0) * Math.min(arcVisScale, 2.2);
        const chainBoltWidth = (isHeavy ? 3.5 : 2.1) * Math.min(arcVisScale, 2.2);

        this.effects.spawnMuzzleFlash(
          origin.x,
          origin.y,
          aimAngle,
          w.color,
          (w.muzzleFlashSize || 12) * Math.min(arcVisScale, 2.2)
        );

        const hasLOS = (x1, y1, x2, y2) => HB.Targeting.segmentClear(x1, y1, x2, y2, asteroids, planets);

        const hitShips = new Set();
        const hitProjs = new Set();

        let bestTarget = null;
        let bestTargetDist = Infinity;
        for (let tIdx = 0; tIdx < ships.length; tIdx++) {
          const candidate = ships[tIdx];
          if (!candidate.alive || !HB.Targeting.isHostileTeam(ship.team, candidate.team, this.world.diplomacy)) continue;
          const d = HB.Math.dist(origin.x, origin.y, candidate.body.x, candidate.body.y);
          const effRange = range + (candidate.shieldActive ? candidate.def.shieldRadius : candidate.body.radius);
          if (d > effRange) continue;
          const angTo = Math.atan2(candidate.body.y - origin.y, candidate.body.x - origin.x);
          if (Math.abs(HB.Math.angleDelta(aimAngle, angTo)) <= cone && d < bestTargetDist) {
            if (!hasLOS(origin.x, origin.y, candidate.body.x, candidate.body.y)) continue;
            bestTarget = candidate;
            bestTargetDist = d;
          }
        }

        let chainFromX = null;
        let chainFromY = null;
        let chainHits = 0;

        if (bestTarget) {
          const contact = this._shipContactPoint(bestTarget, origin.x, origin.y);
          const hitX = contact.x;
          const hitY = contact.y;

          const dirDist = Math.max(1, HB.Math.dist(origin.x, origin.y, hitX, hitY));
          const dirX = (hitX - origin.x) / dirDist;
          const dirY = (hitY - origin.y) / dirDist;

          this.effects.spawnLightningBolt(
            origin.x,
            origin.y,
            hitX,
            hitY,
            w.color,
            w.coreColor,
            boltLife,
            primaryBoltWidth,
            false
          );
          this._resolveDirectHit(ship, w, bestTarget, hitX, hitY, dirX, dirY, w.damage);
          hitShips.add(bestTarget);
          chainFromX = hitX;
          chainFromY = hitY;
        } else {
          let firstMissile = null;
          let bestMDist = Infinity;
          for (let mIdx = 0; mIdx < projectiles.length; mIdx++) {
            const m = projectiles[mIdx];
            if (!m.alive || !HB.Targeting.isHostileTeam(ship.team, m.team, this.world.diplomacy) || !m.isInterceptable()) continue;
            const d = HB.Math.dist(origin.x, origin.y, m.x, m.y);
            if (d > range + 16) continue;
            const angTo = Math.atan2(m.y - origin.y, m.x - origin.x);
            if (Math.abs(HB.Math.angleDelta(aimAngle, angTo)) <= cone && d < bestMDist) {
              if (!hasLOS(origin.x, origin.y, m.x, m.y)) continue;
              firstMissile = m;
              bestMDist = d;
            }
          }

          if (firstMissile) {
            hitProjs.add(firstMissile);
            chainHits += 1;
            this.effects.spawnLightningBolt(
              origin.x,
              origin.y,
              firstMissile.x,
              firstMissile.y,
              w.color,
              w.coreColor,
              boltLife,
              primaryBoltWidth,
              false
            );
            this._damageInterceptable(
              firstMissile,
              w.damage,
              ship,
              w.color,
              firstMissile.isMine ? 'MINE CLEAR' : 'ZAP',
              false
            );
            chainFromX = firstMissile.x;
            chainFromY = firstMissile.y;
          } else {
            // Whiff bolt — clips cleanly against any blocking Planet or Asteroid!
            let whiffLen = range * 0.85;
            let whiffAst = null;
            const adx = Math.cos(aimAngle);
            const ady = Math.sin(aimAngle);
            if (planets && planets.length > 0 && HB.PlanetUtils && HB.PlanetUtils.raycastPlanets) {
              const pHit = HB.PlanetUtils.raycastPlanets(origin.x, origin.y, adx, ady, whiffLen, planets);
              if (pHit) whiffLen = pHit.t;
            }
            if (asteroids && asteroids.length > 0 && HB.AsteroidUtils && HB.AsteroidUtils.raycastAsteroids) {
              const aHit = HB.AsteroidUtils.raycastAsteroids(origin.x, origin.y, adx, ady, whiffLen, asteroids);
              if (aHit) {
                whiffLen = aHit.t;
                whiffAst = aHit.asteroid;
              }
            }
            const endX = origin.x + adx * whiffLen;
            const endY = origin.y + ady * whiffLen;
            this.effects.spawnLightningBolt(
              origin.x,
              origin.y,
              endX,
              endY,
              w.color,
              w.coreColor,
              boltLife * 0.88,
              isHeavy ? 3.4 : 2.4,
              false
            );
            if (whiffAst && whiffAst.alive) {
              this._resolveAsteroidHit(whiffAst, w, endX, endY, adx, ady, w.damage, false);
            }
          }
        }

        if (chainFromX !== null) {
          let curX = chainFromX;
          let curY = chainFromY;
          const remainingJumps = bestTarget ? maxChains : Math.max(0, maxChains - 1);
          const shipHopDmg = w.damage * (w.shipChainDamageMult !== undefined ? w.shipChainDamageMult : 0.75);

          for (let jump = 0; jump < remainingJumps; jump++) {
            let nextKind = null;
            let nextTarget = null;
            let nextDist = Infinity;

            // Check unhit hostile ships when weapon supports ship-to-ship chaining (MK-II Multi-Arc Cannon!)
            if (chainsToShips) {
              for (let sIdx = 0; sIdx < ships.length; sIdx++) {
                const cand = ships[sIdx];
                if (!cand.alive || !HB.Targeting.isHostileTeam(ship.team, cand.team, this.world.diplomacy) || hitShips.has(cand)) continue;
                const d = HB.Math.dist(curX, curY, cand.body.x, cand.body.y);
                const effMax = chainRange + (cand.shieldActive ? cand.def.shieldRadius : cand.body.radius);
                if (d <= effMax && d < nextDist) {
                  if (!hasLOS(curX, curY, cand.body.x, cand.body.y)) continue;
                  nextDist = d;
                  nextKind = 'ship';
                  nextTarget = cand;
                }
              }
            }

            // Check unhit hostile interceptables (Swarm Missiles, Drift Mines, Siege Torpedoes)
            for (let mIdx = 0; mIdx < projectiles.length; mIdx++) {
              const m = projectiles[mIdx];
              if (!m.alive || !HB.Targeting.isHostileTeam(ship.team, m.team, this.world.diplomacy) || !m.isInterceptable() || hitProjs.has(m)) continue;
              const d = HB.Math.dist(curX, curY, m.x, m.y);
              if (d <= chainRange + (m.weapon.interceptRadius || 15) && d < nextDist) {
                if (!hasLOS(curX, curY, m.x, m.y)) continue;
                nextDist = d;
                nextKind = 'projectile';
                nextTarget = m;
              }
            }

            if (!nextTarget) break;

            if (nextKind === 'ship') {
              hitShips.add(nextTarget);
              chainHits += 1;
              const contact = this._shipContactPoint(nextTarget, curX, curY);
              const hx = contact.x;
              const hy = contact.y;
              const hDist = Math.max(1, HB.Math.dist(curX, curY, hx, hy));

              this.effects.spawnLightningBolt(
                curX,
                curY,
                hx,
                hy,
                w.color,
                w.coreColor,
                boltLife,
                chainBoltWidth,
                true
              );
              this._resolveDirectHit(
                ship,
                w,
                nextTarget,
                hx,
                hy,
                (hx - curX) / hDist,
                (hy - curY) / hDist,
                shipHopDmg
              );
              curX = hx;
              curY = hy;
            } else {
              hitProjs.add(nextTarget);
              chainHits += 1;
              this.effects.spawnLightningBolt(
                curX,
                curY,
                nextTarget.x,
                nextTarget.y,
                w.color,
                w.coreColor,
                boltLife,
                chainBoltWidth,
                true
              );
              this._damageInterceptable(
                nextTarget,
                w.damage,
                ship,
                w.color,
                nextTarget.isMine ? 'MINE CLEAR' : 'CHAIN ZAP',
                false
              );
              curX = nextTarget.x;
              curY = nextTarget.y;
            }
          }
        }

        this.audio.playArcDischarge(
          ship.def.scale,
          origin.x,
          origin.y,
          this.camera,
          chainHits > 0,
          isHeavy
        );
        if (isHeavy && ship.isPlayer) {
          this.camera.addShake(0.16);
        }
      });
    },

    /**
     * Spinal Siege Cannon: fixed-forward telegraphed bow mega-beam.
     * Vaporizes destructible fractured/chunk asteroids along its corridor, stops only at planets &
     * indestructible monoliths, slices hostile ordnance, and pierces up to 2 warships!
     */
    _updateSpinalDischarges() {
      const ships = this.world.ships;
      const projectiles = this.world.projectiles;
      const asteroids = this.world.asteroids;
      const planets = this.world.planets;

      this._drainDischarges('spinal', (ship, req) => {
        const w = req.weaponDef;
        const slot = req.slot;
        const origin = ship.getMountMuzzleWorldPos(slot, 0);
        const aimAngle = ship.body.angle;
        const dx = Math.cos(aimAngle);
        const dy = Math.sin(aimAngle);
        const outerSpinalR =
          HB.Data && typeof HB.Data.getWeaponOuterRange === 'function'
            ? HB.Data.getWeaponOuterRange(ship, w, w.range || 3400)
            : w.range || 3400;
        const maxDist =
          HB.Data && typeof HB.Data.getMuzzleRangeToOuterCircle === 'function'
            ? HB.Data.getMuzzleRangeToOuterCircle(ship, origin.x, origin.y, aimAngle, outerSpinalR)
            : outerSpinalR;

        const beamHalfW = (w.beamWidth || 68) * 0.35;
        const ray = this._castWeaponRay(origin.x, origin.y, dx, dy, maxDist, ship, {
          monolithsOnly: true,
          pierce: true,
          beamHalfW,
          shieldPad: beamHalfW * 0.4,
          hullPad: beamHalfW
        });
        const endDist = ray.dist;
        const hitPlanet = ray.hitPlanet;
        const hitMonolith = ray.hitAsteroid;
        const endX = ray.endX;
        const endY = ray.endY;

        // 2. Vaporize every destructible fractured/chunk asteroid in the beam corridor!
        if (asteroids && asteroids.length > 0) {
          const corridorR = (w.beamWidth || 68) * 0.45;
          for (let aIdx = asteroids.length - 1; aIdx >= 0; aIdx--) {
            const ast = asteroids[aIdx];
            if (!ast || !ast.alive || ast.indestructible) continue;
            const hit =
              typeof ast.intersectsSegment === 'function'
                ? ast.intersectsSegment(origin.x, origin.y, endX, endY, corridorR)
                : HB.Math.pointToSegmentDistSq(ast.body.x, ast.body.y, origin.x, origin.y, endX, endY) <=
                  (ast.body.radius + corridorR) * (ast.body.radius + corridorR);
            if (hit) {
              // Vaporize cleanly without splitting into blocking rubble
              ast.canSplit = false;
              this._resolveAsteroidHit(ast, w, ast.body.x, ast.body.y, dx, dy, Math.max(w.damage * 4, (ast.hull || 200) + 500), false);
            }
          }
        }

        // 3. Slice all hostile interceptable ordnance along the corridor
        for (let mIdx = 0; mIdx < projectiles.length; mIdx++) {
          const m = projectiles[mIdx];
          if (!m || !m.alive || !HB.Targeting.isHostileTeam(ship.team, m.team, this.world.diplomacy) || !m.isInterceptable()) continue;
          const sliceR = (m.weapon.interceptRadius || 16) + 24;
          const dSq = HB.Math.pointToSegmentDistSq(m.x, m.y, origin.x, origin.y, endX, endY);
          if (dSq <= sliceR * sliceR) {
            this._damageInterceptable(m, w.damage || 460, ship, w.color, 'SPINAL VAPORIZED', false);
          }
        }

        // 4. Collect hostile ships along corridor & pierce up to pierceMaxTargets (2)
        const hits = ray.shipHits;

        const maxPierce = w.pierceMaxTargets || 1;
        const falloff = w.pierceFalloff || 1.0;
        let hitCount = 0;
        let beamEndX = endX;
        let beamEndY = endY;
        for (let hIdx = 0; hIdx < hits.length && hitCount < maxPierce; hIdx++) {
          const h = hits[hIdx];
          if (!h.target || !h.target.alive) continue;
          const hx = origin.x + dx * h.t;
          const hy = origin.y + dy * h.t;
          const dmg = (w.damage || 460) * Math.pow(falloff, hitCount);
          this._resolveDirectHit(ship, w, h.target, hx, hy, dx, dy, dmg, 0);
          if (this.effects) {
            this.effects.spawnRing(hx, hy, 22, (h.target.body.radius || 80) + 70, w.color, 0.36, 4.2);
          }
          beamEndX = hx;
          beamEndY = hy;
          hitCount++;
        }

        if (hitCount === 0) {
          if (hitPlanet) {
            const outAng = Math.atan2(endY - hitPlanet.y, endX - hitPlanet.x);
            if (typeof this.effects.spawnPlanetEntryBurn === 'function') {
              this.effects.spawnPlanetEntryBurn(endX, endY, outAng, w.color);
            }
          } else if (hitMonolith && hitMonolith.alive) {
            this._resolveAsteroidHit(hitMonolith, w, endX, endY, dx, dy, w.damage, false);
          }
        }

        // 5. Colossal OVA Spinal Mega-Beam visual (stops cleanly on target ship!) + cannon boom
        if (this.effects && typeof this.effects.spawnFlashLance === 'function') {
          this.effects.spawnFlashLance(
            origin.x,
            origin.y,
            beamEndX,
            beamEndY,
            w.color || '#ffd166',
            w.coreColor || '#ffffff',
            w.lanceTrailDuration || 0.58,
            w.beamWidth || 68,
            hitCount > 0 ? 'ship' : hitMonolith ? 'asteroid' : hitPlanet ? 'planet' : 'none'
          );
          this.effects.spawnRing(origin.x, origin.y, 18, 128, '#ffd166', 0.34, 4.0);
        }
        if (this.audio && typeof this.audio.playParticleLanceFire === 'function') {
          this.audio.playParticleLanceFire(Math.max(ship.def.scale || 10, 18), origin.x, origin.y, this.camera);
        }
      });
    },

    /** Resolve Cloak Field phase-shift FX/SFX, break hostile homing locks, and check 220m proximity sensor reveal */
    _updateCloakStealth(dt) {
      const ships = this.world.ships;
      const projectiles = this.world.projectiles;

      // 1. Drain pending engage / decloak visual & audio events
      this._drainDischarges('cloak', (ship, ev) => {
      const engaged = ev.type === 'engage';
      if (this.effects && typeof this.effects.spawnCloakRipple === 'function') {
        this.effects.spawnCloakRipple(ev.x, ev.y, ev.radius || ship.body.radius || 64, engaged);
      }
      if (this.audio && typeof this.audio.playCloakToggle === 'function') {
        this.audio.playCloakToggle(engaged, ev.x, ev.y, this.camera);
      }
      if (this.effects) {
        const showCallout =
          ship.isPlayer || !engaged || (ship.cloakRevealTimer || 0) > 0;
        if (showCallout) {
          const delayStr = ev.shieldDelay ? `${Number(ev.shieldDelay).toFixed(ev.shieldDelay < 1 ? 2 : 1)}s` : '0.65s';
          const label = engaged
            ? 'CLOAK ENGAGED'
            : ev.reason === 'AMBUSH'
              ? ev.ambushArmed
                ? 'AMBUSH STRIKE · +40% DMG!'
                : 'AMBUSH DECLOAK!'
              : ev.reason === 'ECM'
                ? `ECM EXPOSED! · SHD ${delayStr}`
                : ev.reason === 'HIT'
                  ? `CLOAK DISRUPTED! · SHD ${delayStr}`
                  : `DECLOAKED · SHD ${delayStr}`;
          const col = engaged
            ? '#c4b5fd'
            : ev.reason === 'AMBUSH'
              ? '#fde047'
              : ev.reason === 'ECM' || ev.reason === 'HIT'
                ? '#f472b6'
                : '#a78bfa';
          this.effects.spawnCallout(
            ev.x,
            ev.y - (ship.body.radius || 64) - 20,
            label,
            col,
            1.05
          );
        }
      }
      });

      for (let i = 0; i < ships.length; i++) {
        const ship = ships[i];
        if (!ship || !ship.alive) continue;

        // 1. Drain pending engage / decloak visual & audio events

        if (!ship.cloaked) continue;

        // 2. Break homing missile & torpedo locks targeting this cloaked ship
        for (let pIdx = 0; pIdx < projectiles.length; pIdx++) {
          const proj = projectiles[pIdx];
          if (!proj || !proj.alive || !HB.Targeting.isHostileTeam(ship.team, proj.team, this.world.diplomacy)) continue;
          if (proj.target === ship) {
            proj.target = null;
          }
        }

        // 3. Proximity sensor shimmer reveal: hostile ships closing within 220m (or ~70m hull-to-hull on capitals) expose cloak silhouette
        const cloakSlot = typeof ship.getCloakSlot === 'function' ? ship.getCloakSlot() : null;
        const revealMargin =
          (cloakSlot && cloakSlot.def && cloakSlot.def.cloakRevealRadius) || 220;
        const shipRad = ship.body.radius || 64;
        for (let j = 0; j < ships.length; j++) {
          const other = ships[j];
          if (!other || !other.alive || !HB.Targeting.isHostileTeam(ship.team, other.team, this.world.diplomacy)) continue;
          const d = HB.Math.dist(ship.body.x, ship.body.y, other.body.x, other.body.y);
          const proxR = Math.max(revealMargin, shipRad + (other.body.radius || 24) + 70);
          if (d <= proxR) {
            ship.cloakRevealTimer = Math.max(ship.cloakRevealTimer || 0, 0.35);
            break;
          }
        }
      }
    }

  };

  Object.assign(HB.Game.prototype, behaviorMethods);

  const WeaponBehaviors = {
    registry,
    phases,
    register,
    tickPhase,
    methods: behaviorMethods
  };
  HB.WeaponBehaviors = WeaponBehaviors;
})(window);
