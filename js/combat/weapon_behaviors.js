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

  // Preserves exact pre-Phase-2 _fixedUpdate execution order
  register('vortex', 'prePhysics', (g, dt) => g._updateVortices(dt));
  register('tractor', 'prePhysics', (g, dt) => g._updateTractorBeams(dt));

  register('beam', 'postCollision', (g, dt) => g._updateActiveBeams(dt));
  register('lance', 'postCollision', (g) => g._updateLanceDischarges());
  register('spinal', 'postCollision', (g) => g._updateSpinalDischarges());
  register('ppd', 'postCollision', (g, dt) => g._updatePpdVolleys(dt));
  register('tether', 'postCollision', (g, dt) => g._updateActiveTethers(dt));
  register('cone', 'postCollision', (g) => g._updateConeDischarges());
  register('ecm', 'postCollision', (g) => g._updateEcmDischarges());
  register('decoy', 'postCollision', (g, dt) => g._updateWildWeaselDecoys(dt));
  register('capital_ion', 'postCollision', (g) => g._updateCapitalIonDischarges());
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

    /** Spawn a swirling Gravity Vortex singularity in world space */
    _spawnGravityVortex(proj) {
      const w = proj.weapon;
      const radius = w.vortexRadius || 145;
      const duration = w.vortexDuration || 2.3;
      this.world.vortices.push({
        x: proj.x,
        y: proj.y,
        owner: proj.owner,
        team: proj.team,
        weapon: w,
        radius,
        pullForce: w.vortexPullForce || 54000,
        life: duration,
        maxLife: duration,
        spin: HB.RNG.vfx() * HB.Math.TWO_PI,
        calloutTimer: 0,
        rippleTimer: 0
      });

      if (typeof this.effects.spawnVortexBloom === 'function') {
        this.effects.spawnVortexBloom(proj.x, proj.y, radius);
      } else {
        this.effects.spawnRing(proj.x, proj.y, 8, radius, w.color, 0.35, 3.0);
      }
      if (typeof this.audio.playVortexBloom === 'function') {
        this.audio.playVortexBloom(proj.owner ? proj.owner.def.scale : 1, proj.x, proj.y, this.camera);
      }
      this.camera.addShake(0.24);
    },

    /** Spawn a persistent 140m burning shield-melt Plasma Cloud when a Plasma Mortar detonates */
    _spawnPlasmaCloud(proj) {
      const w = proj.weapon;
      if (!w || !(w.burnDuration > 0)) return;
      if (!this.world.plasmaClouds) this.world.plasmaClouds = [];
      this.world.plasmaClouds.push({
        x: proj.x,
        y: proj.y,
        owner: proj.owner,
        team: proj.team,
        weapon: w,
        radius: w.burnRadius || w.splashRadius || 140,
        dps: w.burnDps || 22,
        life: w.burnDuration || 3.2,
        maxLife: w.burnDuration || 3.2,
        phase: HB.RNG.vfx() * HB.Math.TWO_PI,
        rippleTimer: 0
      });
    },

    /** Tick persistent Plasma Mortar burning clouds (continuous shield-melting Energy DoT) */
    _updatePlasmaClouds(dt) {
      const clouds = this.world.plasmaClouds;
      if (!clouds || clouds.length === 0) return;
      const ships = this.world.ships;
      for (let i = clouds.length - 1; i >= 0; i--) {
        const c = clouds[i];
        c.life -= dt;
        c.phase += dt * 3.1;
        c.rippleTimer = Math.max(0, c.rippleTimer - dt);
        if (c.life <= 0) {
          clouds.splice(i, 1);
          continue;
        }
        const tickDmg = c.dps * dt;
        for (let sIdx = 0; sIdx < ships.length; sIdx++) {
          const target = ships[sIdx];
          if (!target.alive) continue;
          if (!HB.Targeting.isHostileTeam(c.team, target.team, this.world.diplomacy)) continue;
          const d = HB.Math.dist(c.x, c.y, target.body.x, target.body.y);
          if (d > c.radius + target.body.radius) continue;
          const contact = this._shipContactPoint(target, c.x, c.y);
          const hitX = contact.x;
          const hitY = contact.y;
          const suppressRipple = c.rippleTimer > 0;
          this._applyShipHit(
            c.owner,
            c.weapon,
            target,
            {
              x: hitX,
              y: hitY,
              damage: tickDmg,
              weapon: c.weapon,
              continuous: true,
              suppressRipple
            },
            (result) => {
              if (result.blocked && !suppressRipple) c.rippleTimer = 0.22;
              if (result.shieldBreak) {
                this._spawnContinuousShieldBreakFx(target, result, 0, {
                  hitBurst: false,
                  calloutScale: 1.1,
                  shake: false
                });
              }
            }
          );
        }
      }
    },

    /** Update active Gravity Vortices: real applyForce pull + shield-burning Energy DPS + missile/mine crush */
    _updateVortices(dt) {
      this._updatePlasmaClouds(dt);
      const vortices = this.world.vortices;
      const ships = this.world.ships;
      const projectiles = this.world.projectiles;

      for (let i = vortices.length - 1; i >= 0; i--) {
        const v = vortices[i];
        v.life -= dt;
        v.spin += dt * 3.8;
        v.calloutTimer = Math.max(0, v.calloutTimer - dt);
        v.rippleTimer = Math.max(0, v.rippleTimer - dt);

        if (v.life <= 0) {
          vortices.splice(i, 1);
          continue;
        }

        const w = v.weapon;
        const dps = w.damagePerSec || w.damage || 18;

        // 1. Pull hostile ships inward via real PhysicsBody.applyForce & burn shields (1.5x Shield / 0.75x Hull)
        for (let sIdx = 0; sIdx < ships.length; sIdx++) {
          const target = ships[sIdx];
          if (!target.alive || !HB.Targeting.isHostileTeam(v.team, target.team, this.world.diplomacy)) continue;

          const dx = v.x - target.body.x;
          const dy = v.y - target.body.y;
          const d = Math.hypot(dx, dy);
          const effR = v.radius + target.body.radius;
          if (d > effR) continue;

          if (d > 8) {
            const distFactor = 0.48 + 0.52 * HB.Math.clamp(1 - d / effR, 0, 1);
            const forceMag = v.pullForce * distFactor;
            target.body.applyForce((dx / d) * forceMag, (dy / d) * forceMag);
          }

          // Continuous shield-melting Energy damage inside vortex well
          const contact = this._shipContactPoint(target, v.x, v.y);
          const hitX = contact.x;
          const hitY = contact.y;

          const suppressRipple = v.rippleTimer > 0;
          this._applyShipHit(
            v.owner,
            w,
            target,
            {
              x: hitX,
              y: hitY,
              damage: dps * dt,
              weapon: w,
              continuous: true,
              suppressRipple
            },
            (result) => {
              if (result.blocked && !suppressRipple) {
                v.rippleTimer = 0.18;
              }
              if (result.shieldBreak) {
                this._spawnContinuousShieldBreakFx(target, result, contact.angle + Math.PI, {
                  shake: true,
                  playerOnlyShake: false
                });
              } else if (v.calloutTimer <= 0) {
                if (result.blocked) {
                  this.effects.spawnCallout(result.x, result.y, 'VORTEX', '#b59bff', 0.85);
                }
                v.calloutTimer = 0.38;
              }
            }
          );
        }

        // 1b. Tug light Split Chunks & movable asteroids inward via real PhysicsBody.applyForce!
        const asteroids = this.world.asteroids;
        if (asteroids && asteroids.length > 0) {
          for (let aIdx = 0; aIdx < asteroids.length; aIdx++) {
            const ast = asteroids[aIdx];
            if (!ast || !ast.alive || ast.indestructible || ast.body.invMass === 0) continue;
            const dx = v.x - ast.body.x;
            const dy = v.y - ast.body.y;
            const d = Math.hypot(dx, dy);
            const effR = v.radius + ast.radius;
            if (d > effR || d < 8) continue;
            const distFactor = 0.45 + 0.55 * HB.Math.clamp(1 - d / effR, 0, 1);
            const forceMag = v.pullForce * 0.9 * distFactor;
            ast.body.applyForce((dx / d) * forceMag, (dy / d) * forceMag);
          }
        }

        // 2. Pull hostile Swarm Missiles, Siege Torpedoes & Drift Mines inward and crush them at the singularity core!
        for (let mIdx = 0; mIdx < projectiles.length; mIdx++) {
          const m = projectiles[mIdx];
          if (!m.alive || !HB.Targeting.isHostileTeam(v.team, m.team, this.world.diplomacy) || !m.isInterceptable()) continue;
          const dx = v.x - m.x;
          const dy = v.y - m.y;
          const d = Math.hypot(dx, dy);
          if (d > v.radius) continue;

          if (d <= 26) {
            const crushDmg = m.maxInterceptHp > 1 ? dps * 2.4 * dt : 99;
            this._damageInterceptable(
              m,
              crushDmg,
              v.owner,
              '#9b7bff',
              m.isMine ? 'CRUSHED' : 'VORTEX PD',
              m.maxInterceptHp > 1
            );
          } else {
            const pullAccel = m.weapon.category === 'torpedo' ? 680 : 1150;
            m.vx += (dx / d) * pullAccel * dt;
            m.vy += (dy / d) * pullAccel * dt;
          }
        }
      }
    },

    /**
     * Resolve continuous Guarded Siphon Tethers with ALL 3 STRICT GUARDRAILS + ASTEROID OCCLUSION:
     * 1. Shield-Only Leech: energy returned ONLY when hitting an active enemy Front Shield (0 on bare hull).
     * 2. Disabled While Own Q-Shield Active: if ship.shieldActive === true, 0 energy returned.
     * 3. Breakable Leash (440m / ±42° hold arc / Asteroid cover): snaps immediately if broken or occluded!
     */
    _updateActiveTethers(dt) {
      const ships = this.world.ships;
      const asteroids = this.world.asteroids;
      const planets = this.world.planets;

      const isOccluded = (x1, y1, x2, y2) => HB.Targeting.isSegmentOccluded(x1, y1, x2, y2, asteroids, planets);

      for (let i = 0; i < ships.length; i++) {
        const ship = ships[i];
        if (!ship.alive) continue;

        for (let s = 0; s < ship.weapons.length; s++) {
          const slot = ship.weapons[s];
          if (!slot.tetherActive) {
            slot.tetherData = null;
            slot.tetherTarget = null;
            if (slot.ionCharge > 0) slot.ionCharge = Math.max(0, slot.ionCharge - dt * 0.5);
            continue;
          }

          const w = slot.def;
          const origin = ship.getMountMuzzleWorldPos(slot);
          const aimAngle = slot.worldAimAngle;
          const maxRange = w.range || 440;
          const acquireCone = w.tetherConeHalfAngle || 35 * HB.Math.DEG_TO_RAD;
          const holdCone = w.tetherHoldHalfAngle || 42 * HB.Math.DEG_TO_RAD;

          // Validate existing latch against breakable leash, hold arc & Asteroid/Planet occlusion
          if (slot.tetherTarget) {
            const t = slot.tetherTarget;
            const d = t.alive ? HB.Math.dist(origin.x, origin.y, t.body.x, t.body.y) : Infinity;
            const effMaxRange = maxRange + (w.tetherEdgeBased && t.alive ? (t.body.radius || 0) : 0);
            const angTo = t.alive ? Math.atan2(t.body.y - origin.y, t.body.x - origin.x) : 0;
            const relAng = Math.abs(HB.Math.angleDelta(aimAngle, angTo));
            const occluded = t.alive && isOccluded(origin.x, origin.y, t.body.x, t.body.y);
            if (!t.alive || d > effMaxRange || relAng > holdCone || occluded) {
              // Snap tether cleanly!
              if (typeof this.effects.spawnTetherSnap === 'function') {
                this.effects.spawnTetherSnap(origin.x, origin.y);
              }
              if (typeof this.audio.playTetherSnap === 'function') {
                this.audio.playTetherSnap(origin.x, origin.y, this.camera);
              }
              slot.tetherActive = false;
              slot.tetherTarget = null;
              slot.tetherData = null;
              slot.cooldownTimer = w.cooldown || 0.35;
              continue;
            }
          }

          // Acquire best unoccluded hostile ship inside range & ±35° cone if not yet latched
          if (!slot.tetherTarget) {
            let bestTarget = null;
            let bestDist = Infinity;
            for (let tIdx = 0; tIdx < ships.length; tIdx++) {
              const cand = ships[tIdx];
              if (!cand.alive || !HB.Targeting.isHostileTeam(ship.team, cand.team, this.world.diplomacy)) continue;
              const d = HB.Math.dist(origin.x, origin.y, cand.body.x, cand.body.y);
              const effMaxRange = maxRange + (w.tetherEdgeBased ? (cand.body.radius || 0) : 0);
              if (d > effMaxRange) continue;
              const angTo = Math.atan2(cand.body.y - origin.y, cand.body.x - origin.x);
              if (Math.abs(HB.Math.angleDelta(aimAngle, angTo)) <= acquireCone && d < bestDist) {
                if (isOccluded(origin.x, origin.y, cand.body.x, cand.body.y)) continue;
                bestDist = d;
                bestTarget = cand;
              }
            }
            slot.tetherTarget = bestTarget;
          }

          const target = slot.tetherTarget;
          if (!target) {
            // Unlatched searching filament out to full maxRange (clamped by asteroids & planets) so true reach reads clearly
            let probeLen = maxRange;
            const pdx = Math.cos(aimAngle);
            const pdy = Math.sin(aimAngle);
            if (planets && planets.length > 0 && HB.PlanetUtils && HB.PlanetUtils.raycastPlanets) {
              const pHit = HB.PlanetUtils.raycastPlanets(origin.x, origin.y, pdx, pdy, probeLen, planets);
              if (pHit) probeLen = pHit.t;
            }
            if (asteroids && asteroids.length > 0 && HB.AsteroidUtils) {
              const hit = HB.AsteroidUtils.raycastAsteroids(
                origin.x,
                origin.y,
                pdx,
                pdy,
                probeLen,
                asteroids
              );
              if (hit) probeLen = hit.t;
            }
            slot.tetherData = {
              startX: origin.x,
              startY: origin.y,
              endX: origin.x + pdx * probeLen,
              endY: origin.y + pdy * probeLen,
              hitTarget: null,
              isLeeching: false,
              isBlocked: false,
              leechedAmount: 0
            };
            continue;
          }

          // Determine contact point on target Shield or Hull
          const contact = this._shipContactPoint(target, origin.x, origin.y);
          const toOriginAngle = contact.angle;
          const endX = contact.x;
          const endY = contact.y;

          slot.tetherSparkTimer = Math.max(0, slot.tetherSparkTimer - dt);
          slot.tetherRippleTimer = Math.max(0, slot.tetherRippleTimer - dt);
          slot.tetherCalloutTimer = Math.max(0, slot.tetherCalloutTimer - dt);

          const suppressRipple = slot.tetherRippleTimer > 0;
          const tickDmg = (w.damagePerSec || w.damage || 30) * dt;
          let isIonLock = false;
          let isIonBlocked = false;

          const result = this._applyShipHit(
            ship,
            w,
            target,
            {
              x: endX,
              y: endY,
              damage: tickDmg,
              weapon: w,
              continuous: true,
              suppressRipple
            },
            (res) => {
              isIonBlocked = Boolean(res.blocked);
              isIonLock = Boolean(res.ionDisrupted);

              if (res.blocked && !suppressRipple) {
                slot.tetherRippleTimer = 0.14;
              }

              if (slot.tetherSparkTimer <= 0) {
                this.effects.spawnBeamSizzle(
                  endX,
                  endY,
                  toOriginAngle,
                  res.blocked ? '#cbd5e1' : '#a78bfa'
                );
                slot.tetherSparkTimer = 0.04;
              }

              if (res.shieldBreak) {
                this._spawnContinuousShieldBreakFx(target, res, toOriginAngle, {
                  shake: true,
                  playerOnlyShake: true
                });
                slot.tetherCalloutDamage = 0;
                slot.tetherCalloutTimer = 0.28;
              } else {
                slot.tetherCalloutDamage += res.effectiveDamage || res.hullDamage;
                if (slot.tetherCalloutTimer <= 0) {
                  if (res.blocked && w.ionFiresThroughShields) {
                    this.effects.spawnCallout(res.x, res.y, 'ION JAM', '#a5b4fc', 0.80);
                    slot.tetherCalloutDamage = 0;
                    slot.tetherCalloutTimer = 0.85;
                  } else if (res.blocked) {
                    this.effects.spawnCallout(res.x, res.y, 'ION BLOCKED', '#94a3b8', 0.82);
                    slot.tetherCalloutTimer = 0.70;
                  } else if (isIonLock) {
                    this.effects.spawnCallout(res.x, res.y, 'ION LOCK', '#c4b5fd', 0.84);
                    slot.tetherCalloutDamage = 0;
                    slot.tetherCalloutTimer = 0.70;
                  } else if (slot.tetherCalloutDamage >= 1) {
                    this.effects.spawnCallout(
                      res.x,
                      res.y,
                      `-${Math.round(slot.tetherCalloutDamage)}`,
                      '#c4b5fd',
                      0.85
                    );
                    slot.tetherCalloutDamage = 0;
                    slot.tetherCalloutTimer = 0.48;
                  }
                }
              }
            }
          );

          if (result && result.killed) {
            slot.tetherTarget = null;
          }

          const ionJamming = Boolean(w.isIon && w.ionFiresThroughShields && isIonBlocked);
          let ionFrying = false;
          if (w.isIon && result && target.alive && (!isIonBlocked || w.ionFiresThroughShields)) {
            ionFrying = this._tickIonCharge(ship, slot, w, target, origin, endX, endY, isIonBlocked, dt);
          } else if (slot.ionCharge > 0) {
            slot.ionCharge = Math.max(0, slot.ionCharge - dt * 1.6);
          }

          slot.tetherData = {
            startX: origin.x,
            startY: origin.y,
            endX,
            endY,
            hitTarget: target,
            isLeeching: !isIonBlocked && isIonLock,
            isBlocked: isIonBlocked,
            isJamming: ionJamming,
            isFrying: ionFrying,
            ionCharge: ionFrying ? slot.ionCharge || 0 : 0,
            leechedAmount: 0
          };
        }
      }

      this._updateIonFriedSparks(dt);
    },

    /**
     * Ion Beam charge & strictly directional mount fry:
     * - Shield UP on the struck quadrant (`blocked === true`): blocked completely unless
     *   `w.ionFiresThroughShields` is enabled — decays any partial charge and returns false.
     * - Shield DOWN / exposed hull (`blocked === false`): only charges & reports `isFrying` when
     *   the struck `arcKey` actually has an eligible active mount to fry, then fries it for
     *   `ionExposedFrySec` seconds.
     */
    _tickIonCharge(ship, slot, w, target, origin, endX, endY, blocked, dt) {
      if (blocked && !w.ionFiresThroughShields) {
        if (slot.ionCharge > 0) slot.ionCharge = Math.max(0, slot.ionCharge - dt * 1.6);
        return false;
      }

      const arcKey =
        typeof target.classifyArmorArc === 'function' ? target.classifyArmorArc(origin.x, origin.y) : 'front';

      if (blocked) {
        const sh = target.shields;
        if (sh && sh.hitTimers && typeof sh.hitTimers[arcKey] === 'number') {
          sh.hitTimers[arcKey] = Math.min(sh.hitTimers[arcKey], 0);
        }
        if ((w.ionShieldJamSec || 0) > 0 && typeof target.applyDisruption === 'function') {
          target.applyDisruption(w.ionShieldJamSec, this.effects);
        }
        // Raised shields block weapon frying completely — bleed off any partial charge and return early.
        slot.ionCharge = Math.max(0, (slot.ionCharge || 0) - dt * 1.6);
        return false;
      }

      const hasEligibleMount =
        typeof target.hasEligibleIonFryMount === 'function' ? target.hasEligibleIonFryMount(arcKey) : true;
      if (!hasEligibleMount) {
        // Every eligible mount on this arc is already fried/offline (or arc has none) — zero fake charge/arcs
        if (slot.ionCharge > 0) slot.ionCharge = Math.max(0, slot.ionCharge - dt * 1.6);
        return false;
      }

      const chargeSec = w.ionExposedFryChargeSec || 0.9;
      slot.ionCharge = Math.min(1, (slot.ionCharge || 0) + dt / Math.max(0.2, chargeSec));
      if (slot.ionCharge < 1) return true;

      const frySec = w.ionExposedFrySec || 4.5;
      const friedId =
        typeof target.applyCapitalIonMountFry === 'function'
          ? target.applyCapitalIonMountFry(arcKey, frySec, this.effects)
          : null;
      if (!friedId) {
        slot.ionCharge = 0;
        return false;
      }
      slot.ionCharge = 0;
      slot.tetherCalloutTimer = Math.max(slot.tetherCalloutTimer || 0, 0.95);

      if (this.effects) {
        let fxX = endX;
        let fxY = endY;
        const tRad = (target.body && target.body.radius) || 40;
        const empR = Math.max(105, Math.round(tRad * 0.95));
        if (typeof this.effects.spawnLightningBolt === 'function') {
          this.effects.spawnLightningBolt(origin.x, origin.y, endX, endY, '#e879f9', '#ffffff', 0.38, 7.6, false);
          let friedSlot = null;
          for (let i = 0; i < target.weapons.length; i++) {
            const sl = target.weapons[i];
            if (sl && ((sl.mount && sl.mount.id === friedId) || sl.weaponId === friedId)) {
              friedSlot = sl;
              break;
            }
          }
          if (friedSlot && typeof target.getMountWorldPos === 'function') {
            const mp = target.getMountWorldPos(friedSlot);
            fxX = mp.x;
            fxY = mp.y;
            this.effects.spawnLightningBolt(endX, endY, mp.x, mp.y, '#f0abfc', '#ffffff', 0.44, 5.6, true);
            this.effects.spawnRing(mp.x, mp.y, 10, Math.max(76, Math.round(empR * 0.65)), '#e879f9', 0.44, 4.4);
          }
        }
        this.effects.spawnRing(endX, endY, 14, empR, '#c084fc', 0.46, 4.6);
        this.effects.spawnRing(fxX, fxY, 10, Math.round(empR * 0.82), '#ffffff', 0.32, 3.0);
        if (typeof this.effects.spawnLightFlash === 'function') {
          this.effects.spawnLightFlash(fxX, fxY, Math.max(165, Math.round(empR * 1.45)), '#e879f9', 0.32, 0.90);
        }
        if (typeof this.effects.spawnCallout === 'function') {
          this.effects.spawnCallout(fxX, fxY - 18, `⚡ MOUNT FRIED ${frySec.toFixed(0)}s`, '#ffffff', 1.28);
        }
      }
      if (this.audio && typeof this.audio.playArcDischarge === 'function') {
        this.audio.playArcDischarge(Math.max(1.6, (target.def && target.def.scale) || 1.6), endX, endY, this.camera, true, false);
      }
      if (target.isPlayer && this.camera) this.camera.addShake(0.2);
      return true;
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

    /** Raycast active Channeled Focus Laser beams from each slot's exact barrel tip & worldAimAngle (occluded by Planets & Asteroids!) */
    _updateActiveBeams(dt) {
      const ships = this.world.ships;
      const projectiles = this.world.projectiles;

      for (let i = 0; i < ships.length; i++) {
        const ship = ships[i];
        if (!ship.alive) continue;

        for (let s = 0; s < ship.weapons.length; s++) {
          const slot = ship.weapons[s];
          if (!slot.beamActive) {
            slot.beamData = null;
            continue;
          }

          const w = slot.def;
          const origin = ship.getMountMuzzleWorldPos(slot);
          const aimAngle = slot.worldAimAngle;
          const dx = Math.cos(aimAngle);
          const dy = Math.sin(aimAngle);
          const outerBeamR =
            HB.Data && typeof HB.Data.getWeaponOuterRange === 'function'
              ? HB.Data.getWeaponOuterRange(ship, w, w.range || 460)
              : w.range || 460;
          const maxDist =
            HB.Data && typeof HB.Data.getMuzzleRangeToOuterCircle === 'function'
              ? HB.Data.getMuzzleRangeToOuterCircle(ship, origin.x, origin.y, aimAngle, outerBeamR)
              : outerBeamR;

          const ray = this._castWeaponRay(origin.x, origin.y, dx, dy, maxDist, ship);
          const { endX, endY, hitType, hitTarget, hitAsteroid, hitPlanet } = ray;
          const ramp = HB.Math.clamp(slot.beamRamp !== undefined ? slot.beamRamp : slot.beamHeat || 0, 0, 1);

          let bd = slot.beamData;
          if (!bd) {
            bd = slot.beamData = {
              startX: origin.x,
              startY: origin.y,
              endX,
              endY,
              angle: aimAngle,
              hitType,
              hitTarget,
              hitAsteroid,
              hitPlanet,
              ramp
            };
          } else {
            bd.startX = origin.x;
            bd.startY = origin.y;
            bd.endX = endX;
            bd.endY = endY;
            bd.angle = aimAngle;
            bd.hitType = hitType;
            bd.hitTarget = hitTarget;
            bd.hitAsteroid = hitAsteroid;
            bd.hitPlanet = hitPlanet;
            bd.ramp = ramp;
          }

          for (let mIdx = 0; mIdx < projectiles.length; mIdx++) {
            const missile = projectiles[mIdx];
            if (!missile.alive || !HB.Targeting.isHostileTeam(ship.team, missile.team, this.world.diplomacy) || !missile.isInterceptable()) continue;
            const sliceR = (missile.weapon.interceptRadius || 15) + 5;
            const dSq = HB.Math.pointToSegmentDistSq(
              missile.x,
              missile.y,
              origin.x,
              origin.y,
              endX,
              endY
            );
            if (dSq <= sliceR * sliceR) {
              const sliceDmg =
                missile.maxInterceptHp > 1
                  ? (w.antiOrdnanceDamage || w.damagePerSec || 34) * 1.65 * dt
                  : 99;
              this._damageInterceptable(
                missile,
                sliceDmg,
                ship,
                missile.isMine ? '#ff9f43' : w.color,
                missile.isMine ? 'MINE CLEAR' : 'BEAM SLICE',
                missile.maxInterceptHp > 1
              );
            }
          }

          slot.beamSparkTimer = Math.max(0, slot.beamSparkTimer - dt);
          slot.beamRippleTimer = Math.max(0, slot.beamRippleTimer - dt);
          slot.beamCalloutTimer = Math.max(0, slot.beamCalloutTimer - dt);

          if (hitPlanet) {
            if (slot.beamSparkTimer <= 0) {
              const outAng = Math.atan2(endY - hitPlanet.y, endX - hitPlanet.x);
              this.effects.spawnBeamSizzle(endX, endY, outAng, '#ff9848');
              slot.beamSparkTimer = 0.04;
            }
          } else if (hitAsteroid && hitAsteroid.alive) {
            const tickDmg = (w.damagePerSec || w.damage || 28) * dt;
            this._resolveAsteroidHit(hitAsteroid, w, endX, endY, dx, dy, tickDmg, true);
            if (slot.beamSparkTimer <= 0) {
              this.effects.spawnBeamSizzle(endX, endY, aimAngle + Math.PI, '#c8b498');
              slot.beamSparkTimer = 0.04;
            }
          } else if (hitTarget && hitTarget.alive) {
            const suppressRipple = slot.beamRippleTimer > 0;
            const rampFrac = HB.Math.clamp(
              slot.beamRamp !== undefined ? slot.beamRamp : slot.beamHeat || 0,
              0,
              1
            );
            const rampMin = w.beamRampMin !== undefined ? w.beamRampMin : 1.0;
            const rampMax = w.beamRampMax !== undefined ? w.beamRampMax : 1.0;
            const rampMult = HB.Math.lerp(rampMin, rampMax, rampFrac);
            const tickDmg = (w.damagePerSec || w.damage || 28) * rampMult * dt;
            const beamArmorD =
              w.beamArmorDMin !== undefined
                ? HB.Math.lerp(w.beamArmorDMin, w.beamArmorDMax || w.beamArmorDMin, rampFrac)
                : undefined;
            this._applyShipHit(
              ship,
              w,
              hitTarget,
              {
                x: endX,
                y: endY,
                damage: tickDmg,
                effectiveHitSize: beamArmorD,
                weapon: w,
                impulseX: dx * (w.impactImpulsePerSec || 0) * dt,
                impulseY: dy * (w.impactImpulsePerSec || 0) * dt,
                continuous: true,
                suppressRipple
              },
              (result) => {
                if (result.blocked && !suppressRipple) {
                  slot.beamRippleTimer = 0.13;
                }

                if (slot.beamSparkTimer <= 0) {
                  this.effects.spawnBeamSizzle(
                    endX,
                    endY,
                    aimAngle + Math.PI,
                    result.blocked ? '#7be0ff' : w.color
                  );
                  slot.beamSparkTimer = 0.032;
                }

                if (result.shieldBreak) {
                  this._spawnContinuousShieldBreakFx(hitTarget, result, aimAngle + Math.PI, {
                    shake: true,
                    playerOnlyShake: true
                  });
                  slot.beamCalloutDamage = 0;
                  slot.beamCalloutTimer = 0.25;
                } else {
                  slot.beamCalloutDamage += result.hullDamage;
                  slot.beamCalloutArc = result.arc;
                  slot.beamCalloutBlocked = result.blocked;
                  slot.beamCalloutResisted = result.resisted;
                  slot.beamCalloutX = result.x;
                  slot.beamCalloutY = result.y;

                  if (slot.beamCalloutTimer <= 0) {
                    if (result.blocked) {
                      const txt = result.resisted ? 'RESISTED' : 'SHIELD';
                      const col = result.resisted ? '#d0b892' : '#5ce1ff';
                      this.effects.spawnCallout(result.x, result.y, txt, col, 0.86);
                    } else if (slot.beamCalloutDamage >= 1) {
                      const shown = Math.round(slot.beamCalloutDamage);
                      const isAntiHull = w.hullDamageMult > 1.0;
                      const dmgCol = isAntiHull ? '#ffb84d' : '#b8d4e8';
                      this.effects.spawnCallout(
                        result.x,
                        result.y,
                        `-${shown}`,
                        dmgCol,
                        isAntiHull ? 0.96 : 0.86
                      );
                      slot.beamCalloutDamage = 0;
                    }
                    slot.beamCalloutTimer = 0.26;
                  }
                }
              }
            );
          }
        }
      }
    },

    /**
     * Resolve instant charged MK-II Particle Lance flash beams (1,400m raycast):
     * - Clipped by nearest Asteroid (0.75x Energy on fractured rock / stopped by monolith) or hostile Ship
     * - Strict 1.5x Shield / 0.75x Hull damage via _resolveDirectHit
     * - Slices through all hostile Swarm Missiles, Drift Mines & Siege Torpedoes along the ray
     */
    _updateLanceDischarges() {
      const ships = this.world.ships;
      const projectiles = this.world.projectiles;
      const asteroids = this.world.asteroids;
      const planets = this.world.planets;

      this._drainDischarges('lance', (ship, req) => {
        const w = req.weaponDef;
        const slot = req.slot;
        const origin = ship.getMountMuzzleWorldPos(slot);
        const aimAngle = slot ? slot.worldAimAngle : ship.body.angle;
        const dx = Math.cos(aimAngle);
        const dy = Math.sin(aimAngle);
        const outerLanceR =
          HB.Data && typeof HB.Data.getWeaponOuterRange === 'function'
            ? HB.Data.getWeaponOuterRange(ship, w, w.range || 1400)
            : w.range || 1400;
        const maxDist =
          HB.Data && typeof HB.Data.getMuzzleRangeToOuterCircle === 'function'
            ? HB.Data.getMuzzleRangeToOuterCircle(ship, origin.x, origin.y, aimAngle, outerLanceR)
            : outerLanceR;

        const ray = this._castWeaponRay(origin.x, origin.y, dx, dy, maxDist, ship);
        const { endX, endY, hitType, hitTarget, hitAsteroid, hitPlanet } = ray;

        // 3. Slice through every hostile Swarm Missile, Drift Mine & Siege Torpedo along the flash ray!
        for (let mIdx = 0; mIdx < projectiles.length; mIdx++) {
          const m = projectiles[mIdx];
          if (!m.alive || !HB.Targeting.isHostileTeam(ship.team, m.team, this.world.diplomacy) || !m.isInterceptable()) continue;
          const sliceR = (m.weapon.interceptRadius || 15) + 8;
          const dSq = HB.Math.pointToSegmentDistSq(m.x, m.y, origin.x, origin.y, endX, endY);
          if (dSq <= sliceR * sliceR) {
            this._damageInterceptable(
              m,
              w.damage || 32,
              ship,
              w.color,
              m.isMine ? 'MINE CLEAR' : 'LANCE PD',
              false
            );
          }
        }

        // 4. Visual flash lance trail + radial lens bursts + tachyon crack SFX
        if (typeof this.effects.spawnFlashLance === 'function') {
          const lanceVisScale =
            typeof HB.getWeaponVisualScale === 'function' ? HB.getWeaponVisualScale(ship, w) : 1.0;
          this.effects.spawnFlashLance(
            origin.x,
            origin.y,
            endX,
            endY,
            w.color,
            w.coreColor,
            w.lanceTrailDuration || 0.28,
            (w.beamWidth || 9.0) * lanceVisScale,
            hitType
          );
        }
        if (typeof this.audio.playParticleLanceFire === 'function') {
          this.audio.playParticleLanceFire(ship.def.scale, origin.x, origin.y, this.camera);
        }

        // 5. Resolve impact on clipped Planet, Asteroid or Ship
        if (hitPlanet) {
          const outAng = Math.atan2(endY - hitPlanet.y, endX - hitPlanet.x);
          if (typeof this.effects.spawnPlanetEntryBurn === 'function') {
            this.effects.spawnPlanetEntryBurn(endX, endY, outAng, w.color);
          }
          if (typeof this.audio.playPlanetBurn === 'function') {
            this.audio.playPlanetBurn(endX, endY, this.camera);
          }
        } else if (hitAsteroid && hitAsteroid.alive) {
          this._resolveAsteroidHit(hitAsteroid, w, endX, endY, dx, dy, w.damage, false);
        } else if (hitTarget && hitTarget.alive) {
          this._resolveDirectHit(ship, w, hitTarget, endX, endY, dx, dy, w.damage, 0);
        }
      });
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

    /** Resolve capital ECM Jammer pulses: breaks hostile missile/torpedo homing & scrambles hostile fire-control */
    _updateEcmDischarges() {
      const ships = this.world.ships;
      const projectiles = this.world.projectiles;

      this._drainDischarges('ecm', (ship, req) => {
        const w = req.weaponDef || {};
        const radius = w.ecmRadius || w.range || 860;
        const dur = w.ecmDuration || 4.8;
        const ox = ship.body.x;
        const oy = ship.body.y;

        if (this.effects && typeof this.effects.spawnEcmPulse === 'function') {
          this.effects.spawnEcmPulse(ox, oy, radius);
        }
        if (this.audio && typeof this.audio.playEcmPulse === 'function') {
          this.audio.playEcmPulse(ox, oy, this.camera);
        }
        if (ship.isPlayer) {
          this.camera.addShake(0.14);
        }

        // 1. Scramble hostile ships within ECM radius & expose cloaked vessels
        let jammedShips = 0;
        let exposedCloaks = 0;
        for (let tIdx = 0; tIdx < ships.length; tIdx++) {
          const target = ships[tIdx];
          if (!target || !target.alive || !HB.Targeting.isHostileTeam(ship.team, target.team, this.world.diplomacy)) continue;
          const d = HB.Math.dist(ox, oy, target.body.x, target.body.y);
          if (d > radius + (target.body.radius || 0)) continue;
          target.ecmJammedTimer = Math.max(target.ecmJammedTimer || 0, dur);
          jammedShips += 1;
          if (target.cloaked && typeof target.breakCloak === 'function') {
            target.breakCloak('ECM', this.effects, this.audio, this.camera);
            exposedCloaks += 1;
          }
          if (this.effects) {
            this.effects.spawnCallout(
              target.body.x,
              target.body.y - (target.body.radius || 40) - 22,
              exposedCloaks > 0 && target.cloakShieldLockTimer > 0 ? 'CLOAK EXPOSED!' : 'ECM JAMMED',
              '#38bdf8',
              1.15
            );
          }
        }

        // 2. Break homing locks on all hostile missiles & torpedoes within ECM radius and deflect them off-course
        let spoofedOrdnance = 0;
        for (let pIdx = 0; pIdx < projectiles.length; pIdx++) {
          const proj = projectiles[pIdx];
          if (!proj || !proj.alive || !HB.Targeting.isHostileTeam(ship.team, proj.team, this.world.diplomacy)) continue;
          if (!proj.weapon || !(proj.weapon.homingTurnRate > 0)) continue;
          const d = HB.Math.dist(ox, oy, proj.x, proj.y);
          if (d > radius) continue;
          proj.target = null;
          proj.ecmSpoofed = true;
          const spd = Math.hypot(proj.vx, proj.vy) || 260;
          const veer = (HB.RNG.sim() < 0.5 ? -1 : 1) * HB.RNG.simRange(0.55, 1.15);
          const curA = Math.atan2(proj.vy, proj.vx);
          const newA = curA + veer;
          proj.vx = Math.cos(newA) * spd;
          proj.vy = Math.sin(newA) * spd;
          proj.angle = newA;
          spoofedOrdnance += 1;
        }

        if (ship.isPlayer && this.effects) {
          const msg =
            exposedCloaks > 0
              ? `ECM PULSE · CLOAK EXPOSED!`
              : spoofedOrdnance > 0
                ? `ECM PULSE · ${spoofedOrdnance} LOCKS BROKEN`
                : jammedShips > 0
                  ? `ECM PULSE · ${jammedShips} TARGET${jammedShips > 1 ? 'S' : ''} JAMMED`
                  : 'ECM PULSE ACTIVE';
          this.effects.spawnCallout(ox, oy - (ship.body.radius || 90) - 24, msg, '#7dd3fc', 1.15);
        }
      });
    },

    /** Wild Weasel Holo-Decoy Shuttles: sensor-flare cloaked ships, hijack hostile torpedoes/missiles & lure fire */
    _updateWildWeaselDecoys(dt) {
      const ships = this.world.ships;
      const projectiles = this.world.projectiles;
      if (!this.world.decoys) this.world.decoys = [];
      const decoys = this.world.decoys;

      // 1. Spawn newly launched decoys
      this._drainDischarges('decoy', (ship, req) => {
        const w = req.weaponDef || {};
        const slot = req.slot;
        const aimAngle = slot ? slot.worldAimAngle : ship.body.angle;
        const origin = slot ? ship.getMountMuzzleWorldPos(slot) : { x: ship.body.x, y: ship.body.y };
        const launchSpd = w.decoySpeed || 235;
        const life = w.decoyDuration || 5.5;
        const hp = w.decoyHp || 220;
        const radius = w.decoyRadius || 36;
        const pullRadius = w.decoyPullRadius || 920;
        const revealRadius = w.decoyRevealRadius || 820;

        const dec = {
          id: `decoy_${Date.now()}_${Math.floor(HB.RNG.vfx() * 9999)}`,
          alive: true,
          isDecoy: true,
          owner: ship,
          team: ship.team,
          hp,
          maxHp: hp,
          life,
          maxLife: life,
          pullRadius,
          hitFlash: 0,
          phase: 0,
          scale: Math.max(2.2, (ship.def && ship.def.scale ? ship.def.scale * 0.42 : 3.2)),
          body: {
            x: origin.x + Math.cos(aimAngle) * 28,
            y: origin.y + Math.sin(aimAngle) * 28,
            vx: (ship.body ? ship.body.vx * 0.45 : 0) + Math.cos(aimAngle) * launchSpd,
            vy: (ship.body ? ship.body.vy * 0.45 : 0) + Math.sin(aimAngle) * launchSpd,
            angle: aimAngle,
            radius
          }
        };
        decoys.push(dec);

        if (this.effects) {
          this.effects.spawnRing(origin.x, origin.y, 16, 150, '#38f2d8', 0.42, 2.4);
        }
        if (this.audio && typeof this.audio.playEcmPulse === 'function') {
          this.audio.playEcmPulse(origin.x, origin.y, this.camera);
        }

        // Immediate launch sensor flare: expose cloaked ships within revealRadius
        let exposed = 0;
        for (let tIdx = 0; tIdx < ships.length; tIdx++) {
          const target = ships[tIdx];
          if (!target || !target.alive || !HB.Targeting.isHostileTeam(ship.team, target.team, this.world.diplomacy) || !target.cloaked) continue;
          if (HB.Math.dist(ship.body.x, ship.body.y, target.body.x, target.body.y) <= revealRadius) {
            if (typeof target.breakCloak === 'function') {
              target.breakCloak('ECM', this.effects, this.audio, this.camera);
            }
            exposed += 1;
          }
        }

        // Immediately redirect hostile homing missiles & torpedoes within pullRadius to the decoy
        let lured = 0;
        for (let pIdx = 0; pIdx < projectiles.length; pIdx++) {
          const pr = projectiles[pIdx];
          if (!pr || !pr.alive || !HB.Targeting.isHostileTeam(ship.team, pr.team, this.world.diplomacy)) continue;
          if (!pr.weapon || !(pr.weapon.homingTurnRate > 0)) continue;
          if (HB.Math.dist(dec.body.x, dec.body.y, pr.x, pr.y) <= pullRadius) {
            pr.target = dec;
            lured += 1;
          }
        }

        if (ship.isPlayer && this.effects) {
          const msg =
            exposed > 0
              ? 'WILD WEASEL · CLOAK EXPOSED!'
              : lured > 0
                ? `WILD WEASEL · ${lured} LOCKS LURED`
                : 'WILD WEASEL DEPLOYED';
          this.effects.spawnCallout(ship.body.x, ship.body.y - (ship.body.radius || 90) - 22, msg, '#38f2d8', 1.12);
        }
      });

      // 2. Tick active decoys: coast with smooth drag & continuously hijack nearby hostile homing ordnance
      for (let i = decoys.length - 1; i >= 0; i--) {
        const dec = decoys[i];
        dec.life -= dt;
        dec.phase += dt * 5.2;
        if (dec.hitFlash > 0) dec.hitFlash = Math.max(0, dec.hitFlash - dt);
        if (!dec.alive || dec.life <= 0) {
          dec.alive = false;
          if (this.effects) {
            this.effects.spawnRing(dec.body.x, dec.body.y, 10, 52, '#38f2d8', 0.25, 1.8);
          }
          decoys.splice(i, 1);
          continue;
        }
        const drag = Math.exp(-0.55 * dt);
        dec.body.vx *= drag;
        dec.body.vy *= drag;
        dec.body.x += dec.body.vx * dt;
        dec.body.y += dec.body.vy * dt;

        // Continuously lure hostile homing projectiles within pullRadius
        for (let pIdx = 0; pIdx < projectiles.length; pIdx++) {
          const pr = projectiles[pIdx];
          if (!pr || !pr.alive || !HB.Targeting.isHostileTeam(dec.team, pr.team, this.world.diplomacy)) continue;
          if (!pr.weapon || !(pr.weapon.homingTurnRate > 0)) continue;
          if (pr.target === dec) continue;
          if (HB.Math.dist(dec.body.x, dec.body.y, pr.x, pr.y) <= dec.pullRadius) {
            pr.target = dec;
          }
        }
      }
    },

    /** Capital Ion Disruptor: shield-blocked 920m capital lightning lance that fries an exposed mount + chains 1 hop */
    _updateCapitalIonDischarges() {
      const ships = this.world.ships;
      const asteroids = this.world.asteroids;
      const planets = this.world.planets;

      const hasLOS = (x1, y1, x2, y2) => HB.Targeting.segmentClear(x1, y1, x2, y2, asteroids, planets);

      this._drainDischarges('capital_ion', (ship, req) => {
        const w = req.weaponDef || {};
        const slot = req.slot;
        const origin = slot ? ship.getMountMuzzleWorldPos(slot) : { x: ship.body.x, y: ship.body.y };
        const aimAngle = slot ? slot.worldAimAngle : ship.body.angle;
        const range = w.range || 920;
        const cone = w.arcConeHalfAngle || 28 * HB.Math.DEG_TO_RAD;
        const boltLife = w.arcDuration || 0.32;

        if (this.effects) {
          this.effects.spawnMuzzleFlash(origin.x, origin.y, aimAngle, w.color || '#a855f7', w.muzzleFlashSize || 28);
        }
        if (this.audio && typeof this.audio.playArcDischarge === 'function') {
          this.audio.playArcDischarge(ship.def.scale || 1, origin.x, origin.y, this.camera);
        }

        let bestTarget = null;
        let bestScore = Infinity;
        for (let tIdx = 0; tIdx < ships.length; tIdx++) {
          const cand = ships[tIdx];
          if (!cand || !cand.alive || !HB.Targeting.isHostileTeam(ship.team, cand.team, this.world.diplomacy)) continue;
          const d = HB.Math.dist(origin.x, origin.y, cand.body.x, cand.body.y);
          const effRange = range + (cand.body ? cand.body.radius : 40);
          if (d > effRange) continue;
          const angTo = Math.atan2(cand.body.y - origin.y, cand.body.x - origin.x);
          const angErr = Math.abs(HB.Math.angleDelta(aimAngle, angTo));
          if (angErr > cone) continue;
          if (!hasLOS(origin.x, origin.y, cand.body.x, cand.body.y)) continue;
          const score = angErr * 320 + d * 0.25;
          if (score < bestScore) {
            bestScore = score;
            bestTarget = cand;
          }
        }

        if (!bestTarget) {
          const missX = origin.x + Math.cos(aimAngle) * Math.min(range * 0.65, 520);
          const missY = origin.y + Math.sin(aimAngle) * Math.min(range * 0.65, 520);
          if (this.effects && typeof this.effects.spawnLightningBolt === 'function') {
            this.effects.spawnLightningBolt(origin.x, origin.y, missX, missY, '#a855f7', '#f3e8ff', 0.22, 4.8, false);
          }
          return;
        }

        const applyCapitalIonHit = (srcX, srcY, target, dmgMult, boltW) => {
          const shieldUp =
            typeof target.isShieldUpFacingPoint === 'function'
              ? target.isShieldUpFacingPoint(srcX, srcY)
              : Boolean(target.shieldActive);
          const contact = this._shipContactPoint(target, srcX, srcY, shieldUp);
          const hitX = contact.x;
          const hitY = contact.y;
          const len = Math.max(1, HB.Math.dist(srcX, srcY, hitX, hitY));
          const dirX = (hitX - srcX) / len;
          const dirY = (hitY - srcY) / len;

          if (this.effects && typeof this.effects.spawnLightningBolt === 'function') {
            this.effects.spawnLightningBolt(srcX, srcY, hitX, hitY, '#a855f7', '#f3e8ff', boltLife, boltW, false);
          }

          if (target.cloaked && typeof target.breakCloak === 'function') {
            target.breakCloak('HIT', this.effects, this.audio, this.camera);
          }

          const res = this._resolveDirectHit(ship, w, target, hitX, hitY, dirX, dirY, (w.damage || 55) * dmgMult, 0);
          if (res && !res.blocked && target.alive) {
            const frySec = w.ionDisableMountSec || 5.5;
            const hitArc =
              res.armorArc ||
              (typeof target.classifyArmorArc === 'function' ? target.classifyArmorArc(hitX, hitY) : 'front');
            if (typeof target.applyCapitalIonMountFry === 'function') {
              target.applyCapitalIonMountFry(hitArc, frySec, this.effects);
            }
            if (this.effects) {
              this.effects.spawnRing(hitX, hitY, 10, 68, '#a855f7', 0.34, 2.8);
            }
            if (target.isPlayer) {
              this.camera.addShake(0.24);
            }
          } else if (res && res.blocked && this.effects) {
            this.effects.spawnCallout(hitX, hitY - 14, 'ION BLOCKED', '#60a5fa', 0.9);
          }
          return { hitX, hitY, blocked: Boolean(res && res.blocked) };
        };

        const primaryRes = applyCapitalIonHit(origin.x, origin.y, bestTarget, 1.0, 5.8);

        // Secondary capital chain hop (up to 1 nearby exposed hostile within 270m)
        if (!primaryRes.blocked && (w.arcChainCount || 0) > 0) {
          const chainR = w.arcChainRange || 270;
          let chainTarget = null;
          let bestChainD = Infinity;
          for (let tIdx = 0; tIdx < ships.length; tIdx++) {
            const cand = ships[tIdx];
            if (!cand || !cand.alive || !HB.Targeting.isHostileTeam(ship.team, cand.team, this.world.diplomacy) || cand === bestTarget) continue;
            const d = HB.Math.dist(primaryRes.hitX, primaryRes.hitY, cand.body.x, cand.body.y);
            if (d <= chainR && d < bestChainD && hasLOS(primaryRes.hitX, primaryRes.hitY, cand.body.x, cand.body.y)) {
              bestChainD = d;
              chainTarget = cand;
            }
          }
          if (chainTarget) {
            applyCapitalIonHit(primaryRes.hitX, primaryRes.hitY, chainTarget, 0.72, 4.0);
          }
        }
      });
    },

    /** Capital Tractor Beam: locks onto a target within 760m, arrests relative drift & holds them in broadside range */
    _updateTractorBeams(dt) {
      const ships = this.world.ships;
      const asteroids = this.world.asteroids;
      const planets = this.world.planets;
      if (!this.world.tractorBeams) this.world.tractorBeams = [];
      const beams = this.world.tractorBeams;

      const hasLOS = (x1, y1, x2, y2) => HB.Targeting.segmentClear(x1, y1, x2, y2, asteroids, planets);

      // 1. Spawn new tractor locks
      this._drainDischarges('tractor', (ship, req) => {
        const w = req.weaponDef || {};
        const slot = req.slot;
        const origin = slot ? ship.getMountMuzzleWorldPos(slot) : { x: ship.body.x, y: ship.body.y };
        const aimAngle = slot ? slot.worldAimAngle : ship.body.angle;
        const range = w.range || 760;
        const cone = w.tractorConeHalfAngle || 38 * HB.Math.DEG_TO_RAD;

        let bestTarget = null;
        let bestScore = Infinity;
        for (let tIdx = 0; tIdx < ships.length; tIdx++) {
          const cand = ships[tIdx];
          if (!cand || !cand.alive || !HB.Targeting.isHostileTeam(ship.team, cand.team, this.world.diplomacy) || cand.cloaked) continue;
          const d = HB.Math.dist(origin.x, origin.y, cand.body.x, cand.body.y);
          if (d > range + (cand.body ? cand.body.radius : 40)) continue;
          const angTo = Math.atan2(cand.body.y - origin.y, cand.body.x - origin.x);
          const angErr = Math.abs(HB.Math.angleDelta(aimAngle, angTo));
          if (angErr > cone) continue;
          if (!hasLOS(origin.x, origin.y, cand.body.x, cand.body.y)) continue;
          const score = angErr * 280 + d * 0.2;
          if (score < bestScore) {
            bestScore = score;
            bestTarget = cand;
          }
        }

        if (!bestTarget) {
          // Refund half cooldown on clean whiff so it never feels punishing
          if (slot) slot.cooldownTimer *= 0.45;
          if (ship.isPlayer && this.effects) {
            this.effects.spawnCallout(ship.body.x, ship.body.y - (ship.body.radius || 90) - 20, 'NO TRACTOR LOCK', '#94a3b8', 0.85);
          }
          return;
        }

        // Replace any existing tractor beam owned by this ship
        for (let bIdx = beams.length - 1; bIdx >= 0; bIdx--) {
          if (beams[bIdx].owner === ship) beams.splice(bIdx, 1);
        }

        const dur = w.tractorDuration || 3.6;
        beams.push({
          owner: ship,
          target: bestTarget,
          slot,
          weapon: w,
          life: dur,
          maxLife: dur,
          maxRange: w.tractorMaxRange || 860,
          holdRange: Math.min(w.tractorHoldRange || 440, HB.Math.dist(ship.body.x, ship.body.y, bestTarget.body.x, bestTarget.body.y)),
          pullForce: w.tractorPullForce || 155000,
          damp: w.tractorDamp || 3.6,
          phase: 0
        });

        if (this.effects) {
          this.effects.spawnCallout(
            bestTarget.body.x,
            bestTarget.body.y - (bestTarget.body.radius || 40) - 22,
            'TRACTOR LOCK!',
            '#34d399',
            1.12
          );
          this.effects.spawnRing(bestTarget.body.x, bestTarget.body.y, 16, (bestTarget.body.radius || 40) + 28, '#34d399', 0.32, 2.4);
        }
        if (this.audio && typeof this.audio.playEcmPulse === 'function') {
          this.audio.playEcmPulse(origin.x, origin.y, this.camera);
        }
      });

      // 2. Tick active tractor beams & apply Newtonian hold/pull forces
      for (let i = beams.length - 1; i >= 0; i--) {
        const tb = beams[i];
        tb.life -= dt;
        tb.phase += dt * 4.5;
        const owner = tb.owner;
        const target = tb.target;
        if (!owner || !owner.alive || !target || !target.alive || target.cloaked || tb.life <= 0) {
          beams.splice(i, 1);
          continue;
        }
        const dx = owner.body.x - target.body.x;
        const dy = owner.body.y - target.body.y;
        const dist = Math.hypot(dx, dy);
        if (dist > tb.maxRange + (owner.body.radius || 0) + (target.body.radius || 0)) {
          beams.splice(i, 1);
          continue;
        }

        target.tractorLockedTimer = Math.max(target.tractorLockedTimer || 0, 0.25);

        // Arrest relative escape velocity & pull target toward broadside holdRange
        const nx = dist > 1 ? dx / dist : 1;
        const ny = dist > 1 ? dy / dist : 0;
        const relVx = target.body.vx - owner.body.vx;
        const relVy = target.body.vy - owner.body.vy;

        // Damping force matching target velocity toward Cruiser's frame (scaled gently by mass so Cruisers & Frigates both feel it)
        const massScale = HB.Math.clamp((target.body.mass || 1000) / 1600, 0.45, 2.2);
        const dampFx = -relVx * tb.damp * 900 * massScale;
        const dampFy = -relVy * tb.damp * 900 * massScale;

        // Radial pull if farther than holdRange (or mild push if closer than 220m so ships don't ram involuntarily)
        let radialMag = 0;
        if (dist > tb.holdRange) {
          const stretch = HB.Math.clamp((dist - tb.holdRange) / 260, 0.25, 1.0);
          radialMag = tb.pullForce * stretch;
        } else if (dist < 220) {
          radialMag = -tb.pullForce * 0.35;
        }

        const fx = nx * radialMag + dampFx;
        const fy = ny * radialMag + dampFy;
        target.body.applyForce(fx, fy);
        // Gentle reciprocal Newtonian tug on the firing Cruiser (0.16x)
        owner.body.applyForce(-fx * 0.16, -fy * 0.16);
      }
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

    /**
     * Classic SFB ISC Plasmatic Pulsar Device (PPD):
     * - Arming band: 850m–2950m (<850m is an unarmed dead-zone!).
     * - Locks target and fires 4 rhythmic violet-cyan shock-waves (0.55s apart) that hammer shields & stall regen.
     * - Counterplay: charge inside <850m dead-zone, duck behind an asteroid/planet, cloak, or flee >3180m to cancel remaining pulses!
     */
    _updatePpdVolleys(dt) {
      if (!this.world.ppdVolleys) this.world.ppdVolleys = [];
      if (!this.world.ppdWaves) this.world.ppdWaves = [];
      const volleys = this.world.ppdVolleys;
      const waves = this.world.ppdWaves;
      const ships = this.world.ships;
      const asteroids = this.world.asteroids;
      const planets = this.world.planets;

      const hasLOS = (x1, y1, x2, y2) => HB.Targeting.segmentClear(x1, y1, x2, y2, asteroids, planets);

      // 1. Initiate new PPD locks
      this._drainDischarges('ppd', (ship, req) => {
        const w = req.weaponDef || {};
        const slot = req.slot;
        const origin = slot ? ship.getMountMuzzleWorldPos(slot, 0) : { x: ship.body.x, y: ship.body.y };
        // Aim toward live cursor for players (never blocked by slow turret slew!), turret aim for AI
        const hasCursorAim =
          ship.isPlayer &&
          ship.controls &&
          typeof ship.controls.aimWorldX === 'number' &&
          typeof ship.controls.aimWorldY === 'number' &&
          isFinite(ship.controls.aimWorldX) &&
          isFinite(ship.controls.aimWorldY);
        const aimAngle = hasCursorAim
          ? Math.atan2(ship.controls.aimWorldY - origin.y, ship.controls.aimWorldX - origin.x)
          : slot
            ? slot.worldAimAngle
            : ship.body.angle;
        const minR = w.ppdMinRange || 650;
        const maxR = w.ppdMaxRange || 3400;
        const cone = w.ppdConeHalfAngle || 55 * HB.Math.DEG_TO_RAD;

        let bestTarget = null;
        let bestScore = Infinity;
        let tooCloseTarget = null;
        let tooFarTarget = null;
        let losBlockedTarget = null;
        const marked = ship.controls && ship.controls.markedTarget;

        for (let tIdx = 0; tIdx < ships.length; tIdx++) {
          const cand = ships[tIdx];
          if (!cand || !cand.alive || !HB.Targeting.isHostileTeam(ship.team, cand.team, this.world.diplomacy) || cand.cloaked) continue;
          const centerD = HB.Math.dist(ship.body.x, ship.body.y, cand.body.x, cand.body.y);
          const edgeD = Math.max(0, centerD - (ship.body.radius || 0) - (cand.body.radius || 0));
          const angTo = Math.atan2(cand.body.y - origin.y, cand.body.x - origin.x);
          const angErr = Math.abs(HB.Math.angleDelta(aimAngle, angTo));
          const isMarked = cand === marked;
          if (!isMarked && angErr > cone) continue;
          if (edgeD > maxR) {
            tooFarTarget = cand;
            continue;
          }
          if (edgeD < minR) {
            tooCloseTarget = cand;
            continue;
          }
          if (!hasLOS(origin.x, origin.y, cand.body.x, cand.body.y)) {
            losBlockedTarget = cand;
            continue;
          }
          const markBonus = isMarked ? -220 : 0;
          const score = angErr * 320 + edgeD * 0.12 + markBonus;
          if (score < bestScore) {
            bestScore = score;
            bestTarget = cand;
          }
        }

        if (!bestTarget) {
          // Brief 0.55s retry lockout instead of burning full 10s cooldown on a range/LOS miss
          if (slot) slot.cooldownTimer = Math.min(slot.cooldownTimer || 0.55, 0.55);
          if (ship.isPlayer && this.effects) {
            const reasonText = tooCloseTarget
              ? `PPD TOO CLOSE (<${minR}m)`
              : tooFarTarget
                ? `PPD OUT OF RANGE (>${maxR}m)`
                : losBlockedTarget
                  ? 'PPD BLOCKED — NO LOS'
                  : 'NO PPD TARGET IN ARC';
            this.effects.spawnCallout(
              ship.body.x,
              ship.body.y - (ship.body.radius || 120) * 0.65,
              reasonText,
              tooCloseTarget ? '#f59e0b' : '#c084fc',
              1.15
            );
          }
          if (ship.isPlayer && this.audio && typeof this.audio.playIonBlockedChirp === 'function') {
            this.audio.playIonBlockedChirp(ship.body.x, ship.body.y, this.camera);
          }
          return;
        }

        // Replace any existing PPD volley owned by this ship
        for (let vIdx = volleys.length - 1; vIdx >= 0; vIdx--) {
          if (volleys[vIdx].owner === ship) volleys.splice(vIdx, 1);
        }

        volleys.push({
          owner: ship,
          target: bestTarget,
          slot,
          weapon: w,
          pulsesTotal: w.ppdPulseCount || 4,
          pulsesRemaining: w.ppdPulseCount || 4,
          pulseIndex: 0,
          pulseTimer: 0.01,
          interval: w.ppdPulseInterval || 0.55,
          minRange: minR,
          breakRange: w.ppdBreakRange || maxR + 350,
          phase: 0
        });

        if (this.effects) {
          this.effects.spawnCallout(
            bestTarget.body.x,
            bestTarget.body.y - (bestTarget.body.radius || 60) - 36,
            `PPD LOCK! (${w.ppdPulseCount || 4}×)`,
            '#c084fc',
            1.25
          );
          this.effects.spawnRing(
            bestTarget.body.x,
            bestTarget.body.y,
            28,
            (bestTarget.def && bestTarget.def.shieldRadius ? bestTarget.def.shieldRadius : bestTarget.body.radius || 60) + 90,
            '#c084fc',
            0.42,
            6.0
          );
        }
      });

      // 2. Tick active 4-wave PPD volleys
      for (let i = volleys.length - 1; i >= 0; i--) {
        const v = volleys[i];
        v.phase += dt * 5.2;
        const owner = v.owner;
        const target = v.target;
        if (!owner || !owner.alive || !target || !target.alive || target.cloaked || v.pulsesRemaining <= 0) {
          volleys.splice(i, 1);
          continue;
        }
        const centerDist = HB.Math.dist(owner.body.x, owner.body.y, target.body.x, target.body.y);
        const edgeDist = Math.max(0, centerDist - (owner.body.radius || 0) - (target.body.radius || 0));
        const origin = v.slot ? owner.getMountMuzzleWorldPos(v.slot, 0) : { x: owner.body.x, y: owner.body.y };
        let breakReason = null;
        if (edgeDist < v.minRange) breakReason = 'PPD BROKEN — MIN RANGE!';
        else if (edgeDist > v.breakRange) breakReason = 'PPD BROKEN — RANGE';
        else if (!hasLOS(origin.x, origin.y, target.body.x, target.body.y)) breakReason = 'PPD BROKEN — LOS';

        if (breakReason) {
          if ((owner.isPlayer || target.isPlayer) && this.effects) {
            this.effects.spawnCallout(
              target.body.x,
              target.body.y - (target.body.radius || 60) - 28,
              breakReason,
              '#38bdf8',
              1.05
            );
          }
          volleys.splice(i, 1);
          continue;
        }

        v.pulseTimer -= dt;
        if (v.pulseTimer <= 0) {
          v.pulseIndex++;
          v.pulsesRemaining--;
          v.pulseTimer = v.interval;

          const dx = target.body.x - origin.x;
          const dy = target.body.y - origin.y;
          const dLen = Math.max(1, Math.hypot(dx, dy));
          const nx = dx / dLen;
          const ny = dy / dLen;
          const hitR = target.def && target.def.shieldRadius ? target.def.shieldRadius : target.body.radius;
          const hitX = target.body.x - nx * hitR;
          const hitY = target.body.y - ny * hitR;
          const fireAng = Math.atan2(ny, nx);

          if (v.slot) {
            v.slot.worldAimAngle = fireAng;
            v.slot.localAimAngle = HB.Math.angleDelta(owner.body.angle, fireAng);
            owner._kickSlotRecoil(v.slot, v.weapon, fireAng, this.camera);
          }

          this._resolveDirectHit(owner, v.weapon, target, hitX, hitY, nx, ny, v.weapon.damage || 90, 0);

          // Colossal animated pulsar shock-wave packet streaking from Cruiser to target!
          waves.push({
            x1: origin.x,
            y1: origin.y,
            x2: hitX,
            y2: hitY,
            color: v.weapon.color || '#c084fc',
            coreColor: v.weapon.coreColor || '#a5f3fc',
            life: 0.52,
            maxLife: 0.52,
            pulseIndex: v.pulseIndex
          });

          if (this.effects) {
            this.effects.spawnLightFlash(origin.x, origin.y, 260, '#a5f3fc', 0.22, 0.85);
            this.effects.spawnRing(origin.x, origin.y, 22, 165, '#a5f3fc', 0.34, 6.5);
            this.effects.spawnLightFlash(hitX, hitY, 340, '#c084fc', 0.28, 0.92);
            this.effects.spawnRing(hitX, hitY, 32, 260, '#c084fc', 0.44, 8.5);
            this.effects.spawnRing(hitX, hitY, 18, 160, '#a5f3fc', 0.30, 5.5);
            this.effects.spawnHitBurst(hitX, hitY, Math.atan2(-ny, -nx), '#c084fc', 16, 72);
          }
          if (this.audio && typeof this.audio.playEcmPulse === 'function') {
            this.audio.playEcmPulse(origin.x, origin.y, this.camera);
          }

          if (v.pulsesRemaining <= 0) {
            volleys.splice(i, 1);
          }
        }
      }

      // 3. Tick visual pulsar wave packets
      for (let i = waves.length - 1; i >= 0; i--) {
        waves[i].life -= dt;
        if (waves[i].life <= 0) waves.splice(i, 1);
      }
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
    },

    /** Resolve instant Repulsor Wave cones from mount world pos & worldAimAngle (with Planet & Asteroid occlusion & shove!) */
    _updateConeDischarges() {
      const ships = this.world.ships;
      const projectiles = this.world.projectiles;
      const asteroids = this.world.asteroids;
      const planets = this.world.planets;

      this._drainDischarges('cone', (ship, req) => {
        const w = req.weaponDef;
        const slot = req.slot;
        const origin = ship.getMountMuzzleWorldPos(slot);
        const aimAngle = slot ? slot.worldAimAngle : ship.body.angle;
        const range = w.range || 300;
        const coneHalf = w.coneHalfAngle || 42 * HB.Math.DEG_TO_RAD;
        const waveLife = w.coneDuration || 0.24;

        this.effects.spawnConeWave(
          origin.x,
          origin.y,
          aimAngle,
          coneHalf,
          range,
          w.color,
          w.coreColor,
          waveLife
        );
        this.audio.playRepulsorWave(ship.def.scale, origin.x, origin.y, this.camera);
        if (ship.isPlayer) {
          this.camera.addShake(0.18);
        }

        for (let tIdx = 0; tIdx < ships.length; tIdx++) {
          const target = ships[tIdx];
          if (!target.alive || !HB.Targeting.isHostileTeam(ship.team, target.team, this.world.diplomacy)) continue;

          const d = HB.Math.dist(origin.x, origin.y, target.body.x, target.body.y);
          const effRange = range + (target.shieldActive ? target.def.shieldRadius : target.body.radius);
          if (d > effRange) continue;

          const angTo = Math.atan2(target.body.y - origin.y, target.body.x - origin.x);
          const relAng = HB.Math.angleDelta(aimAngle, angTo);
          const angularSlack = Math.atan2(target.body.radius * 0.65, Math.max(d, 24));
          if (Math.abs(relAng) > coneHalf + angularSlack) continue;

          if (HB.Targeting.isSegmentOccluded(origin.x, origin.y, target.body.x, target.body.y, asteroids, planets)) {
            continue;
          }

          const pushDx = target.body.x - origin.x;
          const pushDy = target.body.y - origin.y;
          const pushDist = Math.max(1, Math.hypot(pushDx, pushDy));
          const dirX = pushDx / pushDist;
          const dirY = pushDy / pushDist;

          const contact = this._shipContactPoint(target, origin.x, origin.y);
          const hitX = contact.x;
          const hitY = contact.y;

          const spinSign = relAng >= 0 ? 1 : -1;
          const spinKick = spinSign * (w.spinKick || 4.8);

          this._resolveDirectHit(ship, w, target, hitX, hitY, dirX, dirY, w.damage, spinKick);
          this.camera.addShake(target.isPlayer ? 0.34 : 0.22);
        }

        // Shove movable asteroids/chunks inside cone (0.75x Energy)
        if (asteroids && asteroids.length > 0) {
          const surfPt = { x: 0, y: 0, inside: false };
          for (let aIdx = 0; aIdx < asteroids.length; aIdx++) {
            const ast = asteroids[aIdx];
            if (!ast || !ast.alive) continue;
            const surfDist =
              typeof ast.distanceToPoint === 'function'
                ? ast.distanceToPoint(origin.x, origin.y, surfPt)
                : Math.max(0, HB.Math.dist(origin.x, origin.y, ast.body.x, ast.body.y) - ast.radius);
            if (surfDist > range) continue;
            const hitX = typeof ast.distanceToPoint === 'function' ? surfPt.x : ast.body.x;
            const hitY = typeof ast.distanceToPoint === 'function' ? surfPt.y : ast.body.y;
            const angTo = Math.atan2(hitY - origin.y, hitX - origin.x);
            if (Math.abs(HB.Math.angleDelta(aimAngle, angTo)) > coneHalf + 0.12) continue;
            const d = HB.Math.dist(origin.x, origin.y, ast.body.x, ast.body.y);
            const len = Math.max(1, d);
            const dirX = (ast.body.x - origin.x) / len;
            const dirY = (ast.body.y - origin.y) / len;
            this._resolveAsteroidHit(
              ast,
              w,
              hitX,
              hitY,
              dirX,
              dirY,
              w.damage,
              false
            );
          }
        }

        for (let mIdx = 0; mIdx < projectiles.length; mIdx++) {
          const m = projectiles[mIdx];
          if (!m.alive || !HB.Targeting.isHostileTeam(ship.team, m.team, this.world.diplomacy) || !m.isInterceptable()) continue;
          const d = HB.Math.dist(origin.x, origin.y, m.x, m.y);
          if (d > range + (m.weapon.interceptRadius || 16)) continue;
          const angTo = Math.atan2(m.y - origin.y, m.x - origin.x);
          if (Math.abs(HB.Math.angleDelta(aimAngle, angTo)) <= coneHalf + 0.08) {
            const res = this._damageInterceptable(
              m,
              w.damage || 14,
              ship,
              w.color,
              m.isMine ? 'MINE SWEPT' : 'SWEPT',
              false
            );
            // If an armored Siege Torpedo survived, shove it away with the Repulsor wave!
            if (!res.destroyed && m.alive) {
              const len = Math.max(1, d);
              m.vx += ((m.x - origin.x) / len) * 210;
              m.vy += ((m.y - origin.y) / len) * 210;
            }
          }
        }
      });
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
