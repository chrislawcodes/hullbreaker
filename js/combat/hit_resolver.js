(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  if (!HB.Game) return;

  const hitMethods = {
    /**
     * Unified weapon raycast against planets, asteroids, and hostile ships.
     * Supports single closest-hit mode (beams, lances) and multi-hit pierce mode
     * with monolith-only asteroid occlusion and beam half-width inflation (spinal beams).
     */
    _castWeaponRay(originX, originY, dirX, dirY, range, shooter, opts) {
      const o = opts || {};
      const asteroids = this.world.asteroids;
      const planets = this.world.planets;
      const ships = this.world.ships;
      const dip = this.world.diplomacy;
      const beamHalfW = o.beamHalfW || 0;
      const shieldPad = o.shieldPad !== undefined ? o.shieldPad : beamHalfW * 0.4;
      const hullPad = o.hullPad !== undefined ? o.hullPad : beamHalfW;

      let bestDist = range;
      let hitTarget = null;
      let hitAsteroid = null;
      let hitPlanet = null;
      let hitType = 'none';

      // 0. Planet horizon occlusion first
      if (planets && planets.length > 0 && HB.PlanetUtils && HB.PlanetUtils.raycastPlanets) {
        const pHit = HB.PlanetUtils.raycastPlanets(originX, originY, dirX, dirY, bestDist, planets);
        if (pHit) {
          bestDist = pHit.t;
          hitPlanet = pHit.planet;
          hitType = 'planet';
        }
      }

      // 1. Asteroid occlusion closer than planet horizon
      if (asteroids && asteroids.length > 0) {
        if (o.monolithsOnly) {
          for (let aIdx = 0; aIdx < asteroids.length; aIdx++) {
            const ast = asteroids[aIdx];
            if (!ast || !ast.alive || !ast.indestructible) continue;
            const tAst =
              typeof ast.raycast === 'function'
                ? ast.raycast(originX, originY, dirX, dirY, bestDist, beamHalfW)
                : HB.Math.rayCircleIntersect(
                    originX,
                    originY,
                    dirX,
                    dirY,
                    bestDist,
                    ast.body.x,
                    ast.body.y,
                    ast.body.radius + beamHalfW
                  );
            if (tAst !== null && tAst < bestDist) {
              bestDist = tAst;
              hitAsteroid = ast;
              hitPlanet = null;
              hitType = 'asteroid';
            }
          }
        } else if (HB.AsteroidUtils && HB.AsteroidUtils.raycastAsteroids) {
          const astHit = HB.AsteroidUtils.raycastAsteroids(
            originX,
            originY,
            dirX,
            dirY,
            bestDist,
            asteroids,
            beamHalfW
          );
          if (astHit) {
            bestDist = astHit.t;
            hitAsteroid = astHit.asteroid;
            hitPlanet = null;
            hitType = 'asteroid';
          }
        }
      }

      // 2. Hostile ships closer than any blocking asteroid/planet
      const shipHits = o.pierce ? [] : null;
      if (!o.skipShips) {
        for (let tIdx = 0; tIdx < ships.length; tIdx++) {
          const target = ships[tIdx];
          if (!target || !target.alive || !HB.Targeting.isHostileTeam(shooter.team, target.team, dip)) continue;

          let shipHitT = null;
          let shipHitType = 'none';

          if (target.def && target.def.hasShield !== false && target.def.shieldRadius > 0) {
            const tShield = HB.Math.rayCircleIntersect(
              originX,
              originY,
              dirX,
              dirY,
              bestDist,
              target.body.x,
              target.body.y,
              target.def.shieldRadius + shieldPad
            );
            if (tShield !== null) {
              const sx = originX + dirX * tShield;
              const sy = originY + dirY * tShield;
              if (this._isTargetShieldUpAt(target, sx, sy)) {
                shipHitT = tShield;
                shipHitType = 'shield';
              }
            }
          }

          if (shipHitT === null) {
            const tHull = HB.Math.rayCircleIntersect(
              originX,
              originY,
              dirX,
              dirY,
              bestDist,
              target.body.x,
              target.body.y,
              target.body.radius + hullPad
            );
            if (tHull !== null) {
              shipHitT = tHull;
              shipHitType = 'ship';
            }
          }

          if (shipHitT !== null && shipHitT <= bestDist) {
            if (o.pierce) {
              shipHits.push({ target, t: shipHitT, hitType: shipHitType });
            } else {
              bestDist = shipHitT;
              hitTarget = target;
              hitAsteroid = null;
              hitPlanet = null;
              hitType = shipHitType;
            }
          }
        }
        if (shipHits) {
          shipHits.sort((a, b) => a.t - b.t);
        }
      }

      return {
        dist: bestDist,
        endX: originX + dirX * bestDist,
        endY: originY + dirY * bestDist,
        hitType,
        hitTarget,
        hitAsteroid,
        hitPlanet,
        shipHits
      };
    },

    /**
     * Unified interceptable ordnance damage helper:
     * - 1-HP Swarm Missiles & Drift Mines pop immediately as before.
     * - 28-HP Armored Siege Torpedoes spark/chip on light hits and explode once HP reaches 0!
     */
    _damageInterceptable(missile, damage, attacker, accentColor, labelOverride, isContinuous) {
      if (!missile || !missile.alive || !missile.isInterceptable()) return { destroyed: false };
      const res = missile.applyInterceptDamage(damage);
      if (this.playtest && this.playtest.active && typeof this.playtest.onOrdnanceIntercepted === 'function') {
        this.playtest.onOrdnanceIntercepted(missile, attacker, res);
      }
      const isTorp = missile.weapon.category === 'torpedo';

      if (res.destroyed) {
        if (attacker && attacker.isPlayer && !missile.isMine) {
          this.matchStats.playerMissilesShotDown += 1;
        }
        if (isTorp) {
          this.effects.spawnInterceptPop(missile.x, missile.y, '#ff7b38');
          this.effects.spawnRing(missile.x, missile.y, 6, 46, '#ffb84d', 0.28, 2.8);
          this.effects.spawnCallout(
            missile.x,
            missile.y,
            labelOverride || 'TORP KILL',
            '#ffd166',
            1.02
          );
        } else {
          this.effects.spawnInterceptPop(
            missile.x,
            missile.y,
            missile.isMine ? '#ff9f43' : accentColor || '#ffd166'
          );
          // Point-defense kills from capacitor-bank PD turrets show a crisp flak ring + white core
          const pdByWarship = Boolean(attacker && attacker.usesSecondaryCapacitor);
          if (pdByWarship && !missile.isMine) {
            this.effects.spawnRing(missile.x, missile.y, 5, 38, '#ffd166', 0.26, 2.6);
            this.effects.spawnRing(missile.x, missile.y, 3, 20, '#ffffff', 0.16, 1.8);
          }
          this.effects.spawnCallout(
            missile.x,
            missile.y,
            labelOverride || (missile.isMine ? 'MINE CLEAR' : pdByWarship ? 'PD KILL' : 'INTERCEPT'),
            missile.isMine ? '#ffb84d' : accentColor || '#ffd166',
            pdByWarship ? 0.96 : 0.9
          );
        }
        this.audio.playMissileIntercept(missile.x, missile.y, this.camera);
        return res;
      }

      // Armored torpedo survived hit: spark off armor without destroying it
      if (!isContinuous) {
        this.effects.spawnHitBurst(
          missile.x,
          missile.y,
          HB.RNG.vfx() * HB.Math.TWO_PI,
          '#ffd18a',
          6,
          16
        );
        this.audio.playRockHit(true, missile.x, missile.y, this.camera);
      } else if (HB.RNG.vfx() < 0.3) {
        this.effects.spawnBeamSizzle(missile.x, missile.y, HB.RNG.vfx() * HB.Math.TWO_PI, '#ffd18a');
      }
      return res;
    },

    /** Compute shield/hull surface contact point on `ship` facing world point (px, py). */
    _shipContactPoint(ship, px, py, onShieldOverride) {
      const onShield =
        onShieldOverride === undefined
          ? this._isTargetShieldUpAt(ship, px, py)
          : Boolean(onShieldOverride);
      const contactR = onShield ? ship.def.shieldRadius : ship.body.radius;
      const angle = Math.atan2(py - ship.body.y, px - ship.body.x);
      return {
        x: ship.body.x + Math.cos(angle) * contactR,
        y: ship.body.y + Math.sin(angle) * contactR,
        contactR,
        onShield,
        angle
      };
    },

    /**
     * Shared radial splash pipeline for flak airbursts, timed-fuse howitzer airbursts,
     * and splash-detonating ordnance. Preserves exact loop order (ships -> interceptables -> asteroids),
     * cruiser-vs-fighter radius scaling, jittered multi-tick contacts, and RNG call order.
     */
    _applyRadialSplash(p, opts) {
      const w = p.weapon;
      const splashR = opts.splashRadius;
      const ships = this.world.ships;
      const asteroids = this.world.asteroids;
      const ticks = opts.ticks || 1;
      const skipAsteroid = opts.skipAsteroid;

      // 1. Damage hostile ships inside splash radius
      for (let sIdx = 0; sIdx < ships.length; sIdx++) {
        const target = ships[sIdx];
        if (!target.alive || !HB.Targeting.isHostileTeam(p.team, target.team, this.world.diplomacy)) continue;

        const d = HB.Math.dist(p.x, p.y, target.body.x, target.body.y);
        const contact = this._shipContactPoint(target, p.x, p.y);
        const effR = splashR + contact.contactR;
        if (d > effR) continue;

        const surfaceDist = Math.max(0, d - contact.contactR);
        const minFalloff = typeof opts.minFalloff === 'number' ? opts.minFalloff : 0.5;
        const falloff = opts.radialFalloff
          ? HB.Math.clamp(1 - (surfaceDist / Math.max(1, splashR)) * (1 - minFalloff), minFalloff, 1)
          : 1;
        const hitDmg = w.damage * falloff;

        const dx = target.body.x - p.x;
        const dy = target.body.y - p.y;
        const len = Math.max(1, Math.hypot(dx, dy));
        const dirX = dx / len;
        const dirY = dy / len;

        if (ticks > 1) {
          for (let t = 0; t < ticks; t++) {
            if (!target.alive) break;
            const jitterAng = contact.angle + (t - (ticks - 1) * 0.5) * 0.08;
            const hitX = target.body.x + Math.cos(jitterAng) * contact.contactR;
            const hitY = target.body.y + Math.sin(jitterAng) * contact.contactR;
            this._resolveDirectHit(p.owner, w, target, hitX, hitY, dirX, dirY, hitDmg, 0);
          }
        } else {
          this._resolveDirectHit(p.owner, w, target, contact.x, contact.y, dirX, dirY, hitDmg, 0);
        }
      }

      // 2. Optional anti-ordnance pop inside splash radius
      if (opts.interceptableDamage > 0) {
        const projectiles = this.world.projectiles;
        const interceptColor = opts.interceptColor || '#ffb84d';
        const interceptLabelFn = opts.interceptLabel;
        for (let mIdx = 0; mIdx < projectiles.length; mIdx++) {
          const m = projectiles[mIdx];
          if (!m.alive || !HB.Targeting.isHostileTeam(p.team, m.team, this.world.diplomacy) || !m.isInterceptable()) continue;
          const d = HB.Math.dist(p.x, p.y, m.x, m.y);
          if (d <= splashR + (m.weapon.interceptRadius || 15)) {
            const label = typeof interceptLabelFn === 'function' ? interceptLabelFn(m) : interceptLabelFn;
            this._damageInterceptable(m, opts.interceptableDamage, p.owner, interceptColor, label, false);
          }
        }
      }

      // 3. Chip nearby destructible asteroids inside blast radius
      if (asteroids && asteroids.length > 0) {
        const astDmg = opts.asteroidDamage !== undefined ? opts.asteroidDamage : w.damage;
        for (let aIdx = 0; aIdx < asteroids.length; aIdx++) {
          const ast = asteroids[aIdx];
          if (!ast || !ast.alive || ast === skipAsteroid || ast.indestructible) continue;
          const surfDist =
            typeof ast.distanceToPoint === 'function'
              ? ast.distanceToPoint(p.x, p.y)
              : Math.max(0, HB.Math.dist(p.x, p.y, ast.body.x, ast.body.y) - ast.radius);
          if (surfDist <= splashR) {
            const d = HB.Math.dist(p.x, p.y, ast.body.x, ast.body.y);
            const len = Math.max(1, d);
            const dirX = (ast.body.x - p.x) / len;
            const dirY = (ast.body.y - p.y) / len;
            this._resolveAsteroidHit(ast, w, p.x, p.y, dirX, dirY, astDmg, false);
          }
        }
      }
    },

    /** Detonate a MK-II Flak Cannon proximity airburst: shrapnel damage with radial falloff + bonus anti-ordnance pop */
    _detonateFlakAirburst(p, skipAsteroid) {
      const w = p.weapon;
      const splashR = w.splashRadius || 90;
      const isMatteSlate = Boolean(w && w.matteSlateFlak);

      if (isMatteSlate && typeof this.effects.spawnMatteSlateFlak === 'function') {
        this.effects.spawnMatteSlateFlak(p.x, p.y, splashR);
      } else if (typeof this.effects.spawnFlakAirburst === 'function') {
        this.effects.spawnFlakAirburst(p.x, p.y, splashR);
      } else {
        this.effects.spawnRing(p.x, p.y, 6, splashR, w.color, 0.3, 3.0);
      }
      if (typeof this.audio.playFlakAirburst === 'function') {
        this.audio.playFlakAirburst(p.owner ? p.owner.def.scale : 1, p.x, p.y, this.camera, isMatteSlate);
      }

      const flakPdDmg = (w && w.antiOrdnanceDamage) || 24;
      const flakTicks = (w && w.airburstTicks) || 1;

      // Flak airburst splash applies uniformly across all targets (with radial falloff on ships when enabled)
      this._applyRadialSplash(p, {
        splashRadius: splashR,
        ticks: flakTicks,
        radialFalloff: Boolean(w && w.flakRadialFalloff),
        minFalloff: w && typeof w.flakMinFalloff === 'number' ? w.flakMinFalloff : 0.5,
        interceptableDamage: flakPdDmg,
        interceptColor: isMatteSlate ? '#fdba74' : '#ffb84d',
        interceptLabel: (m) => (m.isMine ? 'FLAK CLEAR' : m.weapon.category === 'torpedo' ? 'FLAK TORP KILL' : 'FLAK PD'),
        asteroidDamage: w.damage * flakTicks * 0.85,
        skipAsteroid
      });
    },

    /** Detonate an Airburst Howitzer timed-fuse shell at cursor distance (or direct hit): 4× discrete shrapnel hits across 90m ring */
    _detonateAirburstHowitzer(p, skipAsteroid) {
      const w = p.weapon;
      const splashR = w.splashRadius || 90;
      const ticks = w.airburstTicks || 4;

      if (typeof this.effects.spawnFlakAirburst === 'function') {
        this.effects.spawnFlakAirburst(p.x, p.y, splashR);
      }
      this.effects.spawnRing(p.x, p.y, 10, splashR, '#f8fafc', 0.24, 2.8);
      this.effects.spawnRing(p.x, p.y, 4, splashR * 0.65, w.color || '#fb923c', 0.30, 3.2);
      if (typeof this.audio.playFlakAirburst === 'function') {
        this.audio.playFlakAirburst(p.owner ? p.owner.def.scale : 1, p.x, p.y, this.camera);
      }

      this._applyRadialSplash(p, {
        splashRadius: splashR,
        ticks,
        interceptableDamage: w.damage || 24,
        interceptColor: '#fb923c',
        interceptLabel: 'AIRBURST CLEAR',
        asteroidDamage: w.damage * ticks * 0.5,
        skipAsteroid
      });
    },

    /** Detonate a splash-based projectile (Plasma Mortar, Siege Torpedo, MLRS, Plasma Orb, or armed Drift Mine) */
    _detonateSplashProjectile(p, skipAsteroid) {
      const w = p.weapon;
      const splashR = w.splashRadius || 56;
      const scale = p.owner ? p.owner.def.scale : 1;

      if (p.isMine) {
        this.effects.spawnMineExplosion(p.x, p.y, splashR);
        this.audio.playMineExplosion(scale, p.x, p.y, this.camera);
      } else if (w.category === 'mortar') {
        if (typeof this.effects.spawnPlasmaMortarBurst === 'function') {
          this.effects.spawnPlasmaMortarBurst(p.x, p.y, splashR, w.color);
        } else {
          this.effects.spawnPlasmaOrbBurst(p.x, p.y, splashR, w.color);
        }
        if (typeof this.audio.playPlasmaMortarBurst === 'function') {
          this.audio.playPlasmaMortarBurst(scale, p.x, p.y, this.camera);
        }
        this._spawnPlasmaCloud(p);
      } else if (w.category === 'torpedo') {
        if (w.id === 'photon_torpedo' && typeof this.effects.spawnPhotonTorpedoExplosion === 'function') {
          this.effects.spawnPhotonTorpedoExplosion(p.x, p.y, splashR);
        } else if (typeof this.effects.spawnSiegeTorpedoExplosion === 'function') {
          this.effects.spawnSiegeTorpedoExplosion(p.x, p.y, splashR);
        } else {
          this.effects.spawnMineExplosion(p.x, p.y, splashR);
        }
        if (typeof this.audio.playSiegeTorpedoExplosion === 'function') {
          this.audio.playSiegeTorpedoExplosion(scale, p.x, p.y, this.camera);
        }
      } else if (w.category === 'mlrs') {
        if (typeof this.effects.spawnMlrsExplosion === 'function') {
          this.effects.spawnMlrsExplosion(p.x, p.y, splashR);
        } else {
          this.effects.spawnRing(p.x, p.y, 4, splashR, w.color, 0.28, 2.4);
        }
      } else if (w.category === 'orb') {
        this.effects.spawnPlasmaOrbBurst(p.x, p.y, splashR, w.color);
        this.audio.playPlasmaOrbBurst(scale, p.x, p.y, this.camera);
      } else {
        this.effects.spawnRing(p.x, p.y, 4, splashR, w.color, 0.28, 2.4);
      }

      // Splash damage against hostile ships and nearby destructible asteroids (strict 1.5x Explosive vs 0.75x Energy!)
      this._applyRadialSplash(p, {
        splashRadius: splashR,
        asteroidDamage: w.damage,
        skipAsteroid
      });
    },

    /**
     * Unified projectile detonation dispatcher for expiry, asteroid, planet, and ship impacts.
     * Preserves exact expiry vs direct-hit semantics (e.g. mines fizzle on expiry, torpedoes/mlrs/
     * isSplashDetonator splash on impact only) and fixes the previously omitted isSplashDetonator
     * check on ship hits.
     */
    _detonateProjectile(p, opts) {
      const w = p.weapon;
      const o = opts || {};
      const reason = o.reason || 'impact';
      const skipAst = o.skipAsteroid;

      if (reason === 'expiry' && p.isMine) {
        this.effects.spawnMineFizzle(p.x, p.y);
        return true;
      }
      if (w.cursorDetonate) {
        this._detonateAirburstHowitzer(p, skipAst);
        return true;
      }
      if (w.airburstFlak) {
        this._detonateFlakAirburst(p, skipAst);
        return true;
      }
      if (w.isVortexLauncher || w.category === 'vortex') {
        this._spawnGravityVortex(p);
        return true;
      }
      if (p.isMine || w.category === 'orb' || w.category === 'mortar') {
        this._detonateSplashProjectile(p, skipAst);
        return true;
      }
      if (
        reason !== 'expiry' &&
        (w.isSplashDetonator || w.category === 'torpedo' || w.category === 'mlrs')
      ) {
        this._detonateSplashProjectile(p, skipAst);
        return true;
      }
      if (reason === 'expiry' && w.splashRadius > 0) {
        this.effects.spawnRing(p.x, p.y, 3, w.splashRadius * 0.55, w.color, 0.2, 1.4);
        return true;
      }
      return false;
    },

    _updateProjectiles(dt) {
      const projectiles = this.world.projectiles;
      const ships = this.world.ships;
      const asteroids = this.world.asteroids;
      const dip = this.world.diplomacy;

      // 1. Advance all projectiles (and trigger max-range airbursts / mortar waves / vortex blooms)
      for (let i = projectiles.length - 1; i >= 0; i--) {
        const p = projectiles[i];
        if (!p.alive) {
          projectiles.splice(i, 1);
          continue;
        }
        p.update(dt, this.effects, this.world.gravitySources, this.audio, this.camera);
        if (!p.alive) {
          this._detonateProjectile(p, { reason: 'expiry' });
          projectiles.splice(i, 1);
        }
      }

      // 2. Flak proximity airbursts against hostile Swarm Missiles, Siege Torpedoes & Drift Mines + direct gunfire intercepts
      for (let i = 0; i < projectiles.length; i++) {
        const shooterProj = projectiles[i];
        if (!shooterProj.alive || shooterProj.isInterceptable()) continue;

        if (shooterProj.weapon.airburstFlak) {
          let triggeredFlak = false;
          for (let j = 0; j < projectiles.length; j++) {
            const missile = projectiles[j];
            if (!missile.alive || !missile.isInterceptable()) continue;
            if (shooterProj.checkFlakProximityMissile(missile, dip)) {
              triggeredFlak = true;
              break;
            }
          }
          if (triggeredFlak) {
            shooterProj.alive = false;
            this._detonateFlakAirburst(shooterProj);
            continue;
          }
        }

        for (let j = 0; j < projectiles.length; j++) {
          const missile = projectiles[j];
          if (!missile.alive || !missile.isInterceptable()) continue;
          if (shooterProj.checkInterceptMissile(missile, dip)) {
            if (!shooterProj.weapon.piercesMissiles) {
              shooterProj.alive = false;
            }
            const sw = shooterProj.weapon;
            const interceptDmg = (sw && (sw.antiOrdnanceDamage || sw.damage)) || 10;
            const label = sw && sw.id === 'interceptor_pods' ? 'POD INTERCEPT' : null;
            this._damageInterceptable(
              missile,
              interceptDmg,
              shooterProj.owner,
              sw ? sw.color : '#38bdf8',
              label,
              false
            );
            if (!shooterProj.alive) break;
          }
        }
      }

      // 2a. Wild Weasel Holo-Decoy interception: hostile projectiles & torpedoes smash into active decoys
      const decoys = this.world.decoys;
      if (decoys && decoys.length > 0) {
        for (let i = projectiles.length - 1; i >= 0; i--) {
          const p = projectiles[i];
          if (!p || !p.alive) continue;
          for (let dIdx = decoys.length - 1; dIdx >= 0; dIdx--) {
            const dec = decoys[dIdx];
            if (!dec || !dec.alive || !HB.Targeting.isHostileTeam(dec.team, p.team, dip)) continue;
            const hitR = (dec.body ? dec.body.radius : 34) + (p.radius || 4);
            const distSq = HB.Math.distSq(p.x, p.y, dec.body.x, dec.body.y);
            if (distSq <= hitR * hitR) {
              const dmg = (p.weapon && p.weapon.damage) || 20;
              dec.hp -= dmg;
              dec.hitFlash = 0.16;
              p.alive = false;
              if (this.effects) {
                this.effects.spawnHitBurst(p.x, p.y, HB.RNG.vfx() * HB.Math.TWO_PI, '#38f2d8', 10, 32);
                if (p.weapon && (p.weapon.splashRadius || 0) >= 60) {
                  this.effects.spawnRing(p.x, p.y, 8, Math.min(85, p.weapon.splashRadius * 0.7), '#38f2d8', 0.28, 2.4);
                }
              }
              if (dec.hp <= 0) {
                dec.alive = false;
                if (this.effects) {
                  this.effects.spawnRing(dec.body.x, dec.body.y, 12, 78, '#38f2d8', 0.34, 2.8);
                  this.effects.spawnCallout(dec.body.x, dec.body.y - 26, 'DECOY DESTROYED', '#7dd3fc', 0.9);
                }
                decoys.splice(dIdx, 1);
              }
              break;
            }
          }
        }
      }

      // 2b. Swept Projectile-vs-Asteroid impacts (Monoliths block all shots; Fractured/Chunks take 1.5x Kinetic/Exp, 0.75x Energy)
      if (asteroids && asteroids.length > 0) {
        for (let i = projectiles.length - 1; i >= 0; i--) {
          const p = projectiles[i];
          if (!p.alive) {
            projectiles.splice(i, 1);
            continue;
          }
          for (let aIdx = 0; aIdx < asteroids.length; aIdx++) {
            const ast = asteroids[aIdx];
            if (!ast || !ast.alive) continue;
            if (p.checkHitAsteroid(ast)) {
              const spd = Math.max(1, Math.hypot(p.vx, p.vy));
              const dirX = p.vx / spd;
              const dirY = p.vy / spd;
              const hitPt =
                typeof p.getAsteroidImpactPoint === 'function'
                  ? p.getAsteroidImpactPoint(ast)
                  : { x: p.x, y: p.y };
              p.x = hitPt.x;
              p.y = hitPt.y;
              p.alive = false;

              const astDmg = p.weapon.cursorDetonate
                ? p.weapon.damage * 2
                : p.weapon.isVortexLauncher || p.weapon.category === 'vortex'
                  ? p.weapon.damage * 0.5
                  : p.weapon.damage;
              this._resolveAsteroidHit(ast, p.weapon, hitPt.x, hitPt.y, dirX, dirY, astDmg, false);
              this._detonateProjectile(p, { reason: 'asteroid', skipAsteroid: ast });

              projectiles.splice(i, 1);
              break;
            }
          }
        }
      }

      // 2b-bis. Swept Projectile-vs-Hull-Wreckage impacts (substantial solid broken ship sections block shots, get knocked/spun, and shatter!)
      const hulks = this.effects && Array.isArray(this.effects.hulks) ? this.effects.hulks : null;
      if (hulks && hulks.length > 0) {
        for (let i = projectiles.length - 1; i >= 0; i--) {
          const p = projectiles[i];
          if (!p.alive) {
            projectiles.splice(i, 1);
            continue;
          }
          if ((p.age || 0) < 0.035) continue;

          const segX = p.x - (p.prevX !== undefined ? p.prevX : p.x);
          const segY = p.y - (p.prevY !== undefined ? p.prevY : p.y);
          const segLen = Math.hypot(segX, segY);
          const spd = Math.max(1, Math.hypot(p.vx, p.vy));
          const dirX = p.vx / spd;
          const dirY = p.vy / spd;
          const rayDx = segLen > 1e-4 ? segX / segLen : dirX;
          const rayDy = segLen > 1e-4 ? segY / segLen : dirY;

          for (let hIdx = hulks.length - 1; hIdx >= 0; hIdx--) {
            const h = hulks[hIdx];
            if (!h || (h.spawnGraceTimer || 0) > 0) continue;
            // Skip tiny fighter scraps so dogfight shots stay crisp, and skip freshly sheared chunks still clearing their parent hull
            const hR = h.hitRadius || 0;
            if (hR < 22) continue;
            if ((h.ownerGraceTimer || 0) > 0.45) continue;
            const lifeFrac = h.life / Math.max(0.1, h.maxLife || 1);
            if (lifeFrac < (h.solidCutoffFrac || 0.22)) continue;

            const hitR = hR * 0.9 + (p.radius || 3);
            let hit = false;
            let hitX = p.x;
            let hitY = p.y;
            const prevX = p.prevX !== undefined ? p.prevX : p.x;
            const prevY = p.prevY !== undefined ? p.prevY : p.y;
            const dEndSq = (p.x - h.x) * (p.x - h.x) + (p.y - h.y) * (p.y - h.y);
            if (dEndSq <= hitR * hitR) {
              hit = true;
            } else if (segLen > 1e-4 && HB.Math.rayCircleIntersect) {
              const tHit = HB.Math.rayCircleIntersect(prevX, prevY, rayDx, rayDy, segLen, h.x, h.y, hitR);
              if (tHit !== null) {
                hit = true;
                hitX = prevX + rayDx * tHit;
                hitY = prevY + rayDy * tHit;
              }
            }
            if (!hit) continue;

            p.x = hitX;
            p.y = hitY;
            p.alive = false;

            const w = p.weapon || {};
            const hMass = Math.max(24, h.mass || 90);
            const projDmg = Math.max(2, (w.damage || 12) * (p.pierceMult || 1.0));
            // Knock & spin the broken slab with ballistic momentum!
            const pushImpulse = Math.max(projDmg * 45, (w.impactImpulse || 0) * 0.65);
            const dv = HB.Math.clamp(pushImpulse / hMass, 4, 145);
            h.vx += dirX * dv;
            h.vy += dirY * dv;
            const rx = hitX - h.x;
            const ry = hitY - h.y;
            const cross = rx * dirY - ry * dirX;
            h.spin = HB.Math.clamp((h.spin || 0) + (cross / Math.max(24, hR)) * (dv * 0.015), -7.5, 7.5);
            if (p.owner && p.owner.alive) {
              h.sourceAttacker = p.owner;
            }
            h.hp = (h.hp !== undefined ? h.hp : 80) - projDmg;
            h.hitFlashTimer = 0.12;
            h.heatLife = Math.min(h.maxHeatLife || 4.0, (h.heatLife || 0) + 0.45);

            const sparkNormal = Math.atan2(-dirY, -dirX);
            this.effects.spawnHitBurst(hitX, hitY, sparkNormal, w.color || '#ffb84d', 9, 24);
            if (this.audio && typeof this.audio.playShipCollision === 'function') {
              this.audio.playShipCollision(120, hitX, hitY, this.camera);
            }

            if (h.hp <= 0) {
              if (typeof this.effects.shatterHullChunk === 'function') {
                this.effects.shatterHullChunk(hIdx, hitX, hitY, this.audio, this.camera);
              }
              if (hulks[hIdx] === h) {
                hulks.splice(hIdx, 1);
              }
            }

            this._detonateProjectile(p, { reason: 'wreckage' });
            projectiles.splice(i, 1);
            break;
          }
        }
      }

      // 2c. Swept Projectile-vs-Planet surface impacts (burn up with atmospheric flash & trigger splash weapons!)
      const planets = this.world.planets;
      if (planets && planets.length > 0) {
        for (let i = projectiles.length - 1; i >= 0; i--) {
          const p = projectiles[i];
          if (!p.alive) {
            projectiles.splice(i, 1);
            continue;
          }
          for (let plIdx = 0; plIdx < planets.length; plIdx++) {
            const pl = planets[plIdx];
            if (!pl) continue;
            if (p.checkHitPlanet(pl)) {
              const dx = p.x - pl.x;
              const dy = p.y - pl.y;
              const d = Math.hypot(dx, dy);
              const nx = d > 1e-4 ? dx / d : 0;
              const ny = d > 1e-4 ? dy / d : -1;
              p.x = pl.x + nx * pl.radius;
              p.y = pl.y + ny * pl.radius;
              p.alive = false;

              const outAng = Math.atan2(ny, nx);
              if (typeof this.effects.spawnPlanetEntryBurn === 'function') {
                this.effects.spawnPlanetEntryBurn(p.x, p.y, outAng, p.weapon.color);
              }
              if (typeof this.audio.playPlanetBurn === 'function') {
                this.audio.playPlanetBurn(p.x, p.y, this.camera);
              }

              this._detonateProjectile(p, { reason: 'planet' });

              projectiles.splice(i, 1);
              break;
            }
          }
        }
      }

      // 3. Direct / shield / proximity hits against all opposing ships
      for (let i = projectiles.length - 1; i >= 0; i--) {
        const p = projectiles[i];
        if (!p.alive) {
          projectiles.splice(i, 1);
          continue;
        }
        const w = p.weapon;
        const isDetonator =
          p.isMine ||
          w.cursorDetonate ||
          w.airburstFlak ||
          w.isVortexLauncher ||
          w.category === 'vortex' ||
          w.category === 'orb' ||
          w.category === 'mortar' ||
          w.isSplashDetonator ||
          w.category === 'torpedo' ||
          w.category === 'mlrs';
        const allowProximity =
          !w.cursorDetonate &&
          (w.airburstFlak ||
            w.isVortexLauncher ||
            w.category === 'vortex' ||
            p.isMine ||
            w.category === 'orb' ||
            w.category === 'mortar');
        for (let sIdx = 0; sIdx < ships.length; sIdx++) {
          const target = ships[sIdx];
          if (isDetonator) {
            if (p.checkHitShip(target, dip) || (allowProximity && p.checkProximityTrigger(target, dip))) {
              p.alive = false;
              this._detonateProjectile(p, { reason: 'ship' });
              projectiles.splice(i, 1);
              break;
            }
          } else if (p.checkHitShip(target, dip)) {
            if (p.weapon && p.weapon.pierceShips) {
              if (!p.hitShips) p.hitShips = new Set();
              if (p.hitShips.has(target)) continue;
              p.hitShips.add(target);
              this._resolveProjectileHit(p, target);
              p.pierceMult = (p.pierceMult || 1.0) * 0.70;
              if (p.pierceMult < 0.32 || p.hitShips.size >= 3) {
                p.alive = false;
                projectiles.splice(i, 1);
                break;
              }
            } else {
              this._resolveProjectileHit(p, target);
              p.alive = false;
              projectiles.splice(i, 1);
              break;
            }
          }
        }
      }
    },

    _handleDirectionalDamageEvents(target, result, attacker) {
      if (!target || !result) return;
      if (this.playtest && this.playtest.active) {
        this.playtest.onCombatEvent(target, result);
      }
      if (result.killed) return;
      if (result.armorStripped && result.armorArc) {
        const arcLabel = result.armorArc.toUpperCase();
        this.effects.spawnHitBurst(
          result.x,
          result.y,
          Math.atan2(result.y - target.body.y, result.x - target.body.x),
          '#ff7043',
          14,
          38
        );
        if (result.armorBreachPlates && typeof this.effects.spawnArmorBreachPlates === 'function') {
          this.effects.spawnArmorBreachPlates(target, result.armorBreachPlates, result.x, result.y);
          if (this.audio && typeof this.audio.playHullShear === 'function') {
            this.audio.playHullShear(target.def.scale * 0.44, result.x, result.y, this.camera);
          }
        }
        this.effects.spawnCallout(
          result.x,
          result.y - 12,
          `${arcLabel} ARMOR STRIPPED`,
          '#ff8a4c',
          1.02
        );
      }
      const isPlayerAttacker = Boolean(attacker && attacker.isPlayer);
      const isPlayerOrLock = Boolean(target.isPlayer || this.world.lockedTarget === target);

      if (result.partDetached) {
        target.sysHitFlashTimer = 1.0;
        const spriteSnap =
          this.renderer && typeof this.renderer.getShipSpriteSnapshot === 'function'
            ? this.renderer.getShipSpriteSnapshot(target)
            : null;
        if (typeof this.effects.spawnDetachedHullPart === 'function') {
          this.effects.spawnDetachedHullPart(target, result.partDetached, spriteSnap, result.x, result.y, attacker);
        }
        if (this.audio && typeof this.audio.playHullShear === 'function') {
          this.audio.playHullShear(target.def.scale * 0.72, result.x, result.y, this.camera);
        } else if (this.audio && typeof this.audio.playExplosion === 'function') {
          this.audio.playExplosion(Math.max(0.7, target.def.scale * 0.45), result.x, result.y, this.camera);
        }
        const label =
          HB.HullParts && typeof HB.HullParts.getDetachCallout === 'function'
            ? HB.HullParts.getDetachCallout(target.def.id, target.def.shipClass, result.partDetached)
            : `${String(result.partDetached).toUpperCase()} SHEARED!`;
        this.effects.spawnCallout(result.x, result.y - 22, label, target.isPlayer ? '#ff5a5f' : '#ffb84d', 1.18);
        if (this.camera && typeof this.camera.addShake === 'function') {
          const isBig = ((target.def && target.def.scale) || 1) >= 6;
          this.camera.addShake(isPlayerOrLock ? (isBig ? 0.42 : 0.28) : isBig ? 0.18 : 0.10);
        }
        if (isPlayerOrLock) {
          this._triggerHitstop(0.036);
        }
        if (this.hud && typeof this.hud.showCombatRadioToast === 'function') {
          if (target.isPlayer) {
            this.hud.showCombatRadioToast(
              {
                speaker: 'DAMAGE CTRL',
                role: 'HULL SHEAR',
                color: '#ff5a5f',
                text: `${label} Seated weapon mounts permanently destroyed!`
              },
              3.4
            );
          } else if (isPlayerAttacker || this.world.lockedTarget === target) {
            this.hud.showCombatRadioToast(
              {
                speaker: 'TACTICAL',
                role: 'INTERNALS',
                color: '#ffb84d',
                text: `Target ${label.toLowerCase()} — section torn free!`
              },
              2.8
            );
          }
        }
      }
      if (result.partShattered) {
        target.sysHitFlashTimer = 1.0;
        const spriteSnap =
          this.renderer && typeof this.renderer.getShipSpriteSnapshot === 'function'
            ? this.renderer.getShipSpriteSnapshot(target)
            : null;
        if (typeof this.effects.spawnShatteredProwDebris === 'function') {
          this.effects.spawnShatteredProwDebris(target, result.partShattered, spriteSnap, result.x, result.y, attacker);
        }
        if (this.audio && typeof this.audio.playHullShear === 'function') {
          this.audio.playHullShear(target.def.scale * 0.68, result.x, result.y, this.camera);
        }
        const label =
          HB.HullParts && typeof HB.HullParts.getShatterCallout === 'function'
            ? HB.HullParts.getShatterCallout(target.def.id, target.def.shipClass, result.partShattered)
            : 'PROW SHATTERED!';
        this.effects.spawnCallout(result.x, result.y - 22, label, target.isPlayer ? '#ff5a5f' : '#ff8b38', 1.18);
        if (this.camera && typeof this.camera.addShake === 'function') {
          const isBig = ((target.def && target.def.scale) || 1) >= 6;
          this.camera.addShake(isPlayerOrLock ? (isBig ? 0.38 : 0.24) : isBig ? 0.16 : 0.09);
        }
        if (isPlayerOrLock) {
          this._triggerHitstop(0.032);
        }
        if (this.hud && typeof this.hud.showCombatRadioToast === 'function') {
          if (target.isPlayer) {
            this.hud.showCombatRadioToast(
              {
                speaker: 'DAMAGE CTRL',
                role: 'HULL BREACH',
                color: '#ff5a5f',
                text: `${label} Mounted weapons permanently lost!`
              },
              3.4
            );
          } else if (isPlayerAttacker || this.world.lockedTarget === target) {
            this.hud.showCombatRadioToast(
              {
                speaker: 'TACTICAL',
                role: 'INTERNALS',
                color: '#ff8b38',
                text: `Target ${label.toLowerCase()} — bow mounts destroyed!`
              },
              2.8
            );
          }
        }
      }
      if (result.mountDisabled && result.mountDisabled.mount) {
        target.sysHitFlashTimer = Math.max(target.sysHitFlashTimer || 0, 0.85);
        const mp = target.getMountWorldPos(result.mountDisabled);
        const calloutCol = target.isPlayer ? '#ff5a5f' : '#fbbf24';
        this.effects.spawnHitBurst(mp.x, mp.y, HB.RNG.vfx() * HB.Math.TWO_PI, calloutCol, 16, 34);
        this.effects.spawnRing(mp.x, mp.y, 4, 28, calloutCol, 0.26, 2.4);
        const mLabel = result.mountDisabled.mount.label || 'WEAPON';
        this.effects.spawnCallout(
          mp.x,
          mp.y - 18,
          `${mLabel} OFFLINE!`,
          calloutCol,
          1.12
        );
        if (target.isPlayer && this.camera && typeof this.camera.addShake === 'function') {
          this.camera.addShake(0.14);
        }
        if (
          (target.isPlayer || isPlayerAttacker || this.world.lockedTarget === target) &&
          this.audio &&
          typeof this.audio.playSystemOffline === 'function'
        ) {
          this.audio.playSystemOffline('mount', Boolean(target.isPlayer), mp.x, mp.y, this.camera);
        }
        if (this.hud && typeof this.hud.showCombatRadioToast === 'function') {
          const arcName = String(result.mountDisabled.armorArc || result.armorArc || 'damaged').toUpperCase();
          if (target.isPlayer) {
            this.hud.showCombatRadioToast(
              {
                speaker: 'DAMAGE CTRL',
                role: 'SYSTEMS',
                color: '#ff5a5f',
                text: `${mLabel} knocked offline! Protect ${arcName} side to reboot.`
              },
              3.2
            );
          } else if (isPlayerAttacker || this.world.lockedTarget === target) {
            this.hud.showCombatRadioToast(
              {
                speaker: 'TACTICAL',
                role: 'INTERNALS',
                color: '#fbbf24',
                text: `Internal hit — enemy ${mLabel} knocked offline!`
              },
              2.6
            );
          }
        }
      }
      if (result.engineDamaged) {
        target.sysHitFlashTimer = Math.max(target.sysHitFlashTimer || 0, 0.9);
        const engPen = (target.def && target.def.engineDamagePenalty) || 0.30;
        const penPct = Math.max(10, Math.round((target.engineDamage || 0.5) * engPen * 100));
        this.effects.spawnRing(target.body.x, target.body.y, 8, target.body.radius * 0.9, '#fb923c', 0.32, 2.5);
        this.effects.spawnCallout(
          target.body.x,
          target.body.y + target.body.radius + 14,
          `ENGINES HIT -${penPct}%!`,
          '#fb923c',
          1.12
        );
        if (target.isPlayer && this.camera && typeof this.camera.addShake === 'function') {
          this.camera.addShake(0.16);
        }
        if (
          (target.isPlayer || isPlayerAttacker || this.world.lockedTarget === target) &&
          this.audio &&
          typeof this.audio.playSystemOffline === 'function'
        ) {
          this.audio.playSystemOffline('engine', Boolean(target.isPlayer), target.body.x, target.body.y, this.camera);
        }
        if (this.hud && typeof this.hud.showCombatRadioToast === 'function') {
          if (target.isPlayer) {
            this.hud.showCombatRadioToast(
              {
                speaker: 'DAMAGE CTRL',
                role: 'ENGINES',
                color: '#fb923c',
                text: `Aft engines damaged (-${penPct}% thrust)! Shield stern to restore.`
              },
              3.2
            );
          } else if (isPlayerAttacker || this.world.lockedTarget === target) {
            this.hud.showCombatRadioToast(
              {
                speaker: 'TACTICAL',
                role: 'INTERNALS',
                color: '#fbbf24',
                text: `Target aft engines crippled (-${penPct}% speed)!`
              },
              2.6
            );
          }
        }
      }
    },

    /** Minimum single-hit damage required to shake the player's camera (prevents constant shake on Cruisers!) */
    _getBigHitShakeThreshold(ship) {
      const mh = (ship && ship.maxHull) || 400;
      if (mh > 2400) return 95; // Cruiser: ignores MMB/fighter/small hits, shakes on capital broadsides (Photon/Heavy Rail/Lance/Torp)
      if (mh > 1600) return 80; // Destroyer
      if (mh > 700) return 65;  // Frigate
      if (mh > 450) return 45;  // Corvette
      return 30;                // Fighter / Bomber
    },

    /** True if the target has an active shield wall facing world point (x, y) */
    _isTargetShieldUpAt(target, x, y) {
      if (!target || !target.def || target.def.hasShield === false || !(target.def.shieldRadius > 0)) return false;
      if (target.hasQuadShields && target.shields) {
        if (target.cloaked || target.shieldMode === 'high_engines' || (target.cloakShieldLockTimer || 0) > 0) return false;
        const q = typeof target.classifyArmorArc === 'function' ? target.classifyArmorArc(x, y) : 'front';
        return (target.shields[q] || 0) > 0 && (target.shields.downTimers[q] || 0) <= 0;
      }
      return Boolean(target.shieldActive && target.energy > 0 && target.classifyHitArc(x, y) === 'FRONT');
    },

    _resolveProjectileHit(projectile, target) {
      const w = projectile.weapon;
      const spd = Math.max(1, Math.hypot(projectile.vx, projectile.vy));
      const dirX = projectile.vx / spd;
      const dirY = projectile.vy / spd;

      // Compute true ray-segment entry point on shield wall (if struck shield facing is UP) or hull surface
      let hitX = projectile.x;
      let hitY = projectile.y;
      const segX = projectile.x - projectile.prevX;
      const segY = projectile.y - projectile.prevY;
      const segLenSq = segX * segX + segY * segY;
      const probeX = segLenSq > 1e-4 ? projectile.prevX : projectile.x;
      const probeY = segLenSq > 1e-4 ? projectile.prevY : projectile.y;
      const shieldUp = this._isTargetShieldUpAt(target, probeX, probeY);
      const surfaceR = shieldUp ? target.def.shieldRadius : target.body.radius;

      if (segLenSq > 1e-4) {
        const segLen = Math.sqrt(segLenSq);
        const rayDx = segX / segLen;
        const rayDy = segY / segLen;
        const fx = projectile.prevX - target.body.x;
        const fy = projectile.prevY - target.body.y;
        const hitR = surfaceR + (projectile.radius || 0);
        const c = fx * fx + fy * fy - hitR * hitR;
        if (c > 0 || (c === 0 && fx * segX + fy * segY <= 0)) {
          const hitDist = HB.Math.rayCircleIntersect(
            projectile.prevX,
            projectile.prevY,
            rayDx,
            rayDy,
            segLen,
            target.body.x,
            target.body.y,
            hitR
          );
          if (hitDist !== null) {
            hitX = projectile.prevX + rayDx * hitDist;
            hitY = projectile.prevY + rayDy * hitDist;
          } else if (c > 0) {
            const b = fx * rayDx + fy * rayDy;
            if (b * b - c >= 0) {
              const tProj = HB.Math.clamp(-b / segLen, 0, 1);
              hitX = projectile.prevX + segX * tProj;
              hitY = projectile.prevY + segY * tProj;
            }
          }
        }
      }
      // Snap impact cleanly onto outer shield wall or hull perimeter so explosions never hide inside the ship center
      const curDist = HB.Math.dist(hitX, hitY, target.body.x, target.body.y);
      if (shieldUp) {
        const ang = curDist > 1 ? Math.atan2(hitY - target.body.y, hitX - target.body.x) : Math.atan2(-dirY, -dirX);
        hitX = target.body.x + Math.cos(ang) * target.def.shieldRadius;
        hitY = target.body.y + Math.sin(ang) * target.def.shieldRadius;
      } else if (curDist < target.body.radius * 0.55) {
        hitX = target.body.x - dirX * target.body.radius * 0.88;
        hitY = target.body.y - dirY * target.body.radius * 0.88;
      }

      const plasmaMult =
        w.isPlasmaTorpedo && typeof projectile.getPlasmaEnergyMult === 'function'
          ? projectile.getPlasmaEnergyMult()
          : 1.0;
      const dmgOut = w.damage * (projectile.pierceMult || 1.0) * plasmaMult;
      if (w.isPlasmaTorpedo && this.effects) {
        this.effects.spawnRing(hitX, hitY, 18, Math.round(95 + 145 * plasmaMult), '#34f5c5', 0.42, 4.2);
        this.effects.spawnCallout(
          hitX,
          hitY - 26,
          `PLASMA ${Math.round(plasmaMult * 100)}%`,
          '#34f5c5',
          1.12
        );
      }
      this._resolveDirectHit(projectile.owner, w, target, hitX, hitY, dirX, dirY, dmgOut, 0);
    },

    /**
     * Unified ship-hit core shared by discrete hits (_resolveDirectHit) and
     * continuous damage paths (plasma clouds, gravity vortices, tethers, beams).
     * Guarantees consistent telemetry, Union provocation, matchStats accounting,
     * Shield-Blocked Ion disruption, directional damage events, and kill credit.
     */
    _applyShipHit(attacker, w, target, hitInfo, onFeedback) {
      const result = target.applyHit(hitInfo);
      if (!result) return null;

      if (this.telemetry) this.telemetry.recordHit(attacker, target, w, result);
      this._notifyUnionProvocation(attacker, target);

      if (attacker && attacker.isPlayer) {
        this.matchStats.playerDamageDealt += result.effectiveDamage || result.hullDamage || 0;
        if (result.shieldEnergyDrained > 0) {
          this.matchStats.playerShieldDamageDealt += result.shieldEnergyDrained;
        }
      }
      if (target.isPlayer && result.damageBlocked > 0) {
        this.matchStats.playerDamageBlocked += result.damageBlocked;
      }

      // Ion Projectile & Disruption Law:
      // - Raised shields: NEVER fry weapons; Ion Cannons with `ionFiresThroughShields` pin quadrant
      //   regen and apply brief slew jam (`ionShieldJamSec`).
      // - Exposed hull / shieldless craft: apply full disruption + fry 1 mount strictly on struck arc.
      if (w && w.isIon && w.fireMode !== 'tether' && target.alive) {
        const hitX = result.x !== undefined ? result.x : hitInfo.x;
        const hitY = result.y !== undefined ? result.y : hitInfo.y;
        const arcKey =
          result.armorArc ||
          (typeof target.classifyArmorArc === 'function' ? target.classifyArmorArc(hitX, hitY) : 'front');
        if (result.blocked || result.ionBlocked) {
          if (w.ionFiresThroughShields) {
            const sh = target.shields;
            if (sh && sh.hitTimers && typeof sh.hitTimers[arcKey] === 'number') {
              sh.hitTimers[arcKey] = Math.min(sh.hitTimers[arcKey], 0);
            }
            if ((w.ionShieldJamSec || 0) > 0 && typeof target.applyDisruption === 'function') {
              target.applyDisruption(w.ionShieldJamSec, this.effects);
              result.ionDisrupted = true;
            }
          }
        } else {
          if (w.disruptDuration > 0 && typeof target.applyDisruption === 'function') {
            target.applyDisruption(w.disruptDuration, this.effects);
            result.ionDisrupted = true;
          }
          if ((w.ionExposedFrySec || 0) > 0 && typeof target.applyCapitalIonMountFry === 'function') {
            const frySec = w.ionExposedFrySec;
            const friedId = target.applyCapitalIonMountFry(arcKey, frySec, this.effects);
            if (friedId) {
              result.ionMountFried = friedId;
              if (this.effects) {
                const tRad = (target.body && target.body.radius) || 40;
                const empR = Math.max(85, Math.round(tRad * 0.85));
                let fxX = hitX;
                let fxY = hitY;
                let friedSlot = null;
                if (Array.isArray(target.weapons)) {
                  for (let i = 0; i < target.weapons.length; i++) {
                    const sl = target.weapons[i];
                    if (sl && ((sl.mount && sl.mount.id === friedId) || sl.weaponId === friedId)) {
                      friedSlot = sl;
                      break;
                    }
                  }
                }
                if (friedSlot && typeof target.getMountWorldPos === 'function') {
                  const mp = target.getMountWorldPos(friedSlot);
                  fxX = mp.x;
                  fxY = mp.y;
                  if (typeof this.effects.spawnLightningBolt === 'function') {
                    this.effects.spawnLightningBolt(hitX, hitY, mp.x, mp.y, '#f0abfc', '#ffffff', 0.36, 4.8, true);
                  }
                }
                this.effects.spawnRing(fxX, fxY, 10, empR, '#c084fc', 0.38, 3.8);
                if (typeof this.effects.spawnLightFlash === 'function') {
                  this.effects.spawnLightFlash(fxX, fxY, Math.max(135, Math.round(empR * 1.3)), '#e879f9', 0.26, 0.85);
                }
              }
              if (this.audio && typeof this.audio.playArcDischarge === 'function') {
                this.audio.playArcDischarge(Math.max(1.4, (target.def && target.def.scale) || 1.4), hitX, hitY, this.camera, true, false);
              }
            }
          }
        }
      } else if (
        !result.blocked &&
        w &&
        w.disruptDuration > 0 &&
        target.alive &&
        typeof target.applyDisruption === 'function'
      ) {
        target.applyDisruption(w.disruptDuration, this.effects);
        result.ionDisrupted = true;
      }

      if (typeof onFeedback === 'function') {
        onFeedback(result);
      }

      this._handleDirectionalDamageEvents(target, result, attacker);

      if (result.killed) {
        this._onShipDestroyed(target, attacker);
      }

      return result;
    },

    /** Shared shield-break feedback for continuous damage ticks (clouds, vortices, tethers, beams) */
    _spawnContinuousShieldBreakFx(target, result, normalAngle, opts) {
      const o = opts || {};
      if (o.hitBurst !== false) {
        this.effects.spawnHitBurst(result.x, result.y, normalAngle, '#ef5350', 18, 46);
      }
      this.effects.spawnCallout(result.x, result.y, 'SHIELD BREAK!', '#ff6b6b', o.calloutScale || 1.15);
      this.audio.playShieldBreak(target.def.scale, result.x, result.y, this.camera);
      if (o.shake && (!o.playerOnlyShake || target.isPlayer)) {
        this.camera.addShake(0.42);
      }
    },

    /** Unified discrete hit resolver for Projectiles, Flak, Repulsor Wave, and Arc Lightning */
    _resolveDirectHit(attacker, w, target, hitX, hitY, dirX, dirY, baseDamage, angularImpulse) {
      return this._applyShipHit(
        attacker,
        w,
        target,
        {
          x: hitX,
          y: hitY,
          damage: baseDamage,
          weapon: w,
          impulseX: dirX * (w.impactImpulse || 0),
          impulseY: dirY * (w.impactImpulse || 0),
          angularImpulse: angularImpulse || 0
        },
        (result) => {
      if (result.hellboreEnveloping && this.effects) {
        const qLabel = (result.hellboreQuad || 'WEAKEST').toUpperCase();
        const cageR = (target.def && target.def.shieldRadius ? target.def.shieldRadius : target.body.radius) + 34;
        this.effects.spawnRing(target.body.x, target.body.y, target.body.radius * 0.45, cageR, '#ff5266', 0.46, 4.4);
        this.effects.spawnCallout(
          target.body.x,
          target.body.y - (target.body.radius || 60) - 24,
          `ENVELOPING! [${qLabel}]`,
          '#ff6b6b',
          1.18
        );
      }
      const sparkNormal = Math.atan2(-dirY, -dirX);
      // Thermal Quadrant Burn DoT (Thermite Furnace Barrels & Thermite Torpedoes)
      if (w && w.quadBurnDamage > 0 && w.quadBurnDuration > 0 && target.alive && typeof target.applyQuadBurn === 'function') {
        const burnQuad =
          result.shieldArc ||
          result.armorArc ||
          (typeof target.classifyArmorArc === 'function' ? target.classifyArmorArc(hitX, hitY) : 'front');
        target.applyQuadBurn(
          burnQuad,
          w.quadBurnDamage,
          w.quadBurnDuration,
          w.quadBurnColor || w.color,
          this.effects
        );
        if (this.effects && typeof this.effects.spawnThermiteSlagBurst === 'function') {
          this.effects.spawnThermiteSlagBurst(result.x, result.y, sparkNormal);
        }
      }


      if (result.blocked) {
        const isPlasmaHit = Boolean(w && w.weaponFamily === 'plasma');
        const isHeavyPlasma = Boolean(isPlasmaHit && (w.id === 'plasma_cannon' || w.mountSize === 'large' || (w.damage || 0) >= 35));
        const shdFxScale = HB.Math.clamp((target.def && target.def.radius ? target.def.radius : 40) / 145, 1.0, 2.3);
        const ringR =
          (w.isShieldDisruptor ? 44 : w.splashRadius > 0 ? 36 : isPlasmaHit ? 30 : w.category === 'ballistic' ? 18 : 26) *
          shdFxScale;
        this.effects.spawnShieldDeflect(
          result.x,
          result.y,
          sparkNormal,
          result.resisted,
          isPlasmaHit ? '#4ade80' : target.colors.shield,
          ringR
        );
        if (w && w.isShieldDisruptor) {
          this.effects.spawnRing(result.x, result.y, 8 * shdFxScale, 52 * shdFxScale, '#22d3ee', 0.28, 3.4);
          this.effects.spawnCallout(result.x, result.y, 'SHIELD DISRUPTED', '#22d3ee', 0.98);
        } else if (isPlasmaHit && !result.resisted) {
          this.effects.spawnRing(result.x, result.y, 5 * shdFxScale, ringR + 10, '#4ade80', 0.24, 2.8);
          if (typeof this.effects.spawnPlasmaSplatter === 'function') {
            this.effects.spawnPlasmaSplatter(
              result.x,
              result.y,
              sparkNormal,
              isHeavyPlasma,
              true,
              target.body ? target.body.vx : 0,
              target.body ? target.body.vy : 0
            );
          }
          if (!result.hellboreEnveloping) {
            this.effects.spawnCallout(result.x, result.y, 'SHIELD', '#4ade80', 0.92);
          }
        } else if (result.ionBlocked) {
          this.effects.spawnCallout(result.x, result.y, 'ION BLOCKED', '#94a3b8', 0.84);
        } else if (result.resisted) {
          this.effects.spawnCallout(result.x, result.y, 'RESISTED', '#d0b892', 0.84);
        } else if (!result.hellboreEnveloping) {
          this.effects.spawnCallout(result.x, result.y, 'SHIELD', '#5ce1ff', 0.92);
        }
        if (w && (w.id === 'railgun' || w.id === 'heavy_railgun') && typeof this.effects.spawnRailgunSpallBurst === 'function') {
          this.effects.spawnRailgunSpallBurst(
            result.x,
            result.y,
            Math.atan2(dirY, dirX),
            true,
            target.body ? target.body.vx : 0,
            target.body ? target.body.vy : 0
          );
        }
        const shieldPct =
          target.hasQuadShields && result.shieldArc
            ? target.getQuadShieldRatio(result.shieldArc)
            : target.energy / Math.max(1, target.maxEnergy);
        this.audio.playShieldBlock(
          target.def.scale,
          result.x,
          result.y,
          this.camera,
          result.resisted,
          shieldPct
        );
        if (target.isPlayer && !result.resisted) {
          const hitDmg = result.shieldEnergyDrained || result.damageBlocked || baseDamage || 0;
          const bigThresh = this._getBigHitShakeThreshold(target);
          if (hitDmg >= bigThresh) {
            const overRatio = HB.Math.clamp((hitDmg - bigThresh) / Math.max(80, bigThresh), 0, 1);
            this.camera.addShake(HB.Math.clamp(0.20 + overRatio * 0.36, 0.20, 0.56));
            if (this.camera.addImpulse) {
              this.camera.addImpulse(dirX, dirY, 6 + overRatio * 10);
            }
          }
        }
      } else if (result.shieldBreak) {
        const shdFxScale = HB.Math.clamp((target.def && target.def.radius ? target.def.radius : 40) / 145, 1.0, 2.3);
        this.effects.spawnHitBurst(result.x, result.y, sparkNormal, '#ef5350', 22, 62 * shdFxScale);
        if (w && w.isShieldDisruptor) {
          this.effects.spawnRing(result.x, result.y, 12, 74 * shdFxScale, '#38bdf8', 0.34, 3.8);
        }
        if (typeof this.effects.spawnShieldShatter === 'function') {
          const shatterHalfAngle =
            target.hasQuadShields
              ? 42 * HB.Math.DEG_TO_RAD
              : typeof target.getActiveShieldHalfAngle === 'function'
                ? target.getActiveShieldHalfAngle() || target.def.frontArcHalfAngle
                : target.def.frontArcHalfAngle;
          const arcOffset =
            result.shieldBreakArc === 'left'
              ? -Math.PI * 0.5
              : result.shieldBreakArc === 'right'
                ? Math.PI * 0.5
                : result.shieldBreakArc === 'rear'
                  ? Math.PI
                  : 0;
          this.effects.spawnShieldShatter(
            target.body.x,
            target.body.y,
            target.body.angle + arcOffset,
            target.def.shieldRadius,
            shatterHalfAngle,
            target.colors.shield,
            Boolean(target.dualShieldArcs)
          );
        }
        const quadLabel = result.shieldBreakArc
          ? result.shieldBreakArc === 'front'
            ? 'FORE '
            : result.shieldBreakArc === 'rear'
              ? 'AFT '
              : result.shieldBreakArc === 'left'
                ? 'PORT '
                : 'STBD '
          : '';
        const breakText =
          w && w.shieldBreakExtendSec > 0
            ? `${quadLabel}SHIELDS DOWN! (${(result.shieldDownDuration || 6.5).toFixed(1)}s)`
            : `${quadLabel}SHIELDS DOWN!`;
        this.effects.spawnCallout(result.x, result.y, breakText, '#ff6b6b', 1.15);
        this.audio.playShieldBreak(target.def.scale, result.x, result.y, this.camera);
        if (target.isPlayer) {
          this.camera.addShake(0.54);
          if (this.camera.addImpulse) {
            this.camera.addImpulse(dirX, dirY, 14);
          }
          this._triggerHitstop(0.044);
        }
      } else if (result.glanced) {
        // Tier 1: GLANCE / RICOCHET (pen < 35% against thick intact armor — sideways metallic sparks, no screen punch!)
        if (typeof this.effects.spawnArmorGlance === 'function') {
          this.effects.spawnArmorGlance(result.x, result.y, sparkNormal);
        } else {
          this.effects.spawnHitBurst(result.x, result.y, sparkNormal, '#cbd5e1', 5, 10);
        }
        this.audio.playShieldBlock(target.def.scale * 0.75, result.x, result.y, this.camera, true);
        if ((target.glanceCalloutTimer || 0) <= 0) {
          this.effects.spawnCallout(result.x, result.y, 'GLANCE', '#94a3b8', 0.78);
          target.glanceCalloutTimer = 0.45;
        }
      } else {
        if (w && w.isIon && this.effects && typeof this.effects.spawnLightningBolt === 'function') {
          const arcAng = HB.RNG.vfx() * HB.Math.TWO_PI;
          const arcSpan = Math.min(target.body.radius * 0.85, 58);
          this.effects.spawnLightningBolt(
            result.x,
            result.y,
            target.body.x + Math.cos(arcAng) * arcSpan,
            target.body.y + Math.sin(arcAng) * arcSpan,
            '#a855f7',
            '#f3e8ff',
            0.22,
            2.2,
            true
          );
        }
        const isArmorCrack = result.armorAbsorbed > 0 && !result.armorStripped && result.hullDamage <= 0.5;
        const isAntiHull = w.damageType !== 'energy';
        const isHeavy =
          w.category === 'ordnance' ||
          w.category === 'kinetic' ||
          w.category === 'flak' ||
          w.category === 'torpedo' ||
          w.category === 'mlrs' ||
          w.category === 'lance' ||
          w.mountSize === 'large' ||
          w.id === 'railgun' ||
          w.id === 'heavy_railgun' ||
          w.id === 'twin_cannon' ||
          w.id === 'airburst_howitzer' ||
          w.id === 'thermite_rockets' ||
          w.id === 'breacher_pod';
        const isUltraHeavy =
          w.id === 'railgun' ||
          w.id === 'heavy_railgun' ||
          w.id === 'twin_cannon' ||
          w.id === 'particle_lance' ||
          w.id === 'heavy_lance' ||
          w.id === 'siege_torpedo' ||
          w.id === 'photon_torpedo' ||
          w.id === 'plasma_torpedo' ||
          w.id === 'hellbore' ||
          w.id === 'spinal_siege' ||
          w.id === 'plasma_mortar';
        const isShieldDownKnockout = Boolean(result.shieldDownHit && (isUltraHeavy || isHeavy));
        const isRapid = w.category === 'ballistic' || w.category === 'rotary';
        const hitColor = w.isIon ? '#a855f7' : w.isBreacher ? '#fb923c' : isAntiHull ? '#ff7b4a' : w.color;
        const shipFxScale = HB.Math.clamp((target.def && target.def.radius ? target.def.radius : 40) / 150, 1.0, 3.6);
        const burstCount = Math.round((isShieldDownKnockout ? 24 : isUltraHeavy ? 20 : isHeavy ? 16 : isRapid ? 8 : 12) * Math.min(1.5, shipFxScale));
        const ringR =
          (isShieldDownKnockout
            ? 68
            : w.id === 'heavy_railgun' || w.id === 'heavy_lance' || w.id === 'photon_torpedo' || w.id === 'hellbore'
              ? 64
              : w.id === 'railgun' || w.id === 'particle_lance'
                ? 48
                : w.splashRadius > 0
                  ? Math.min(w.splashRadius, 64)
                  : isRapid
                    ? 18
                    : 30) * shipFxScale;

        // Place bare-hull explosions directly onto the ship's elongated armor plating (not floating in empty space at the circular bounding rim!)
        let fxX = result.x;
        let fxY = result.y;
        if (target.hasQuadShields && target.body && target.body.radius > 80) {
          const rdx = result.x - target.body.x;
          const rdy = result.y - target.body.y;
          const cosA = Math.cos(-target.body.angle);
          const sinA = Math.sin(-target.body.angle);
          let lx = rdx * cosA - rdy * sinA; // forward/aft local axis
          let ly = rdx * sinA + rdy * cosA; // port/stbd beam axis
          const maxL = target.body.radius * 0.86;
          const maxW = target.body.radius * 0.34;
          const normSq = (lx * lx) / (maxL * maxL) + (ly * ly) / (maxW * maxW);
          if (normSq > 1.0) {
            const inv = 1 / Math.sqrt(normSq);
            lx *= inv;
            ly *= inv;
            const cW = Math.cos(target.body.angle);
            const sW = Math.sin(target.body.angle);
            fxX = target.body.x + lx * cW - ly * sW;
            fxY = target.body.y + lx * sW + ly * cW;
          }
        }

        if (w && w.matteSlateFlak && typeof this.effects.spawnMatteSlateImpact === 'function') {
          this.effects.spawnMatteSlateImpact(fxX, fxY, sparkNormal);
        } else if (isArmorCrack && typeof this.effects.spawnArmorCrack === 'function') {
          this.effects.spawnArmorCrack(fxX, fxY, sparkNormal, isHeavy || isUltraHeavy);
          this.effects.spawnHitBurst(fxX, fxY, sparkNormal, hitColor, Math.max(10, Math.round(burstCount * 0.72)), ringR * 0.9);
        } else {
          this.effects.spawnHitBurst(fxX, fxY, sparkNormal, hitColor, burstCount, ringR);
        }
        if (w && w.weaponFamily === 'plasma' && typeof this.effects.spawnPlasmaSplatter === 'function') {
          const isHeavyPlasmaHull = Boolean(w.id === 'plasma_cannon' || w.mountSize === 'large' || (w.damage || 0) >= 35);
          this.effects.spawnPlasmaSplatter(
            fxX,
            fxY,
            sparkNormal,
            isHeavyPlasmaHull,
            false,
            target.body ? target.body.vx : 0,
            target.body ? target.body.vy : 0
          );
        }
        if (w && (w.id === 'railgun' || w.id === 'heavy_railgun') && typeof this.effects.spawnRailgunSpallBurst === 'function') {
          this.effects.spawnRailgunSpallBurst(
            fxX,
            fxY,
            Math.atan2(dirY, dirX),
            false,
            target.body ? target.body.vx : 0,
            target.body ? target.body.vy : 0
          );
        }
        if (w && w.id === 'interceptor_missiles' && typeof this.effects.spawnInterceptorStarburst === 'function') {
          this.effects.spawnInterceptorStarburst(fxX, fxY);
        }
        if (w && w.id === 'autocannon' && typeof this.effects.spawnNeedleStitchImpact === 'function') {
          this.effects.spawnNeedleStitchImpact(fxX, fxY, sparkNormal, result.armorAbsorbed > 0);
        }
        if (w && w.id === 'shrapnel_cannon' && typeof this.effects.spawnShrapnelImpact === 'function') {
          this.effects.spawnShrapnelImpact(fxX, fxY, sparkNormal);
        }
        if (w && w.isBreacher && result.armorAbsorbed > 0) {
          this.effects.spawnRing(fxX, fxY, 6, 40 * shipFxScale, '#fb923c', 0.24, 3.2);
        }
        if (isShieldDownKnockout) {
          // Bright crisp gold-white knockout impact flash when an LMB hit connects on a SHIELDS DOWN facing!
          this.effects.spawnRing(fxX, fxY, 10, ringR * 1.25, '#fde68a', 0.28, 4.6);
        }
        this.audio.playHullHit(
          result.arc,
          w,
          target.def.scale,
          result.x,
          result.y,
          this.camera,
          Boolean(target.isPlayer || (attacker && attacker.isPlayer))
        );

        const shownDmg = Math.max(1, Math.round(result.effectiveDamage || result.hullDamage || result.armorAbsorbed));
        const dmgText =
          w && w.isBreacher && result.armorAbsorbed > 0
            ? `-${shownDmg} BREACH`
            : isArmorCrack
              ? `-${shownDmg} ARMOR`
              : `-${shownDmg}`;
        const dmgColor = w.isIon
          ? '#d8b4fe'
          : isShieldDownKnockout
            ? '#fde047'
            : isArmorCrack
              ? '#fbbf24'
              : isAntiHull
                ? '#ff7b54'
                : '#b8d4e8';
        const dmgScale = isShieldDownKnockout ? 1.14 : isHeavy ? 1.04 : isAntiHull ? 0.96 : 0.86;
        this.effects.spawnCallout(result.x, result.y, dmgText, dmgColor, dmgScale);

        // Big-hit threshold: only shake camera when the player takes a genuinely heavy hit!
        const bigThresh = this._getBigHitShakeThreshold(target);
        if (target.isPlayer && shownDmg >= bigThresh) {
          const overRatio = HB.Math.clamp((shownDmg - bigThresh) / Math.max(80, bigThresh), 0, 1);
          const shakeAmt = HB.Math.clamp(0.24 + overRatio * 0.44 + (isShieldDownKnockout ? 0.14 : 0), 0.22, 0.72);
          this.camera.addShake(shakeAmt);
          if (this.camera.addImpulse) {
            this.camera.addImpulse(dirX, dirY, 8 + overRatio * 12);
          }
          if (isUltraHeavy || isShieldDownKnockout || result.armorStripped) {
            this._triggerHitstop(result.armorStripped ? 0.044 : 0.036);
          }
        }
      }

        }
      );
    }
  };

  Object.assign(HB.Game.prototype, hitMethods);

  HB.HitResolver = {
    methods: hitMethods
  };
})(window);
