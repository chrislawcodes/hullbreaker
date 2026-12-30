(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  HB.AI = HB.AI || {};

  const NUM_BINS = 16;
  const BIN_MASK = NUM_BINS - 1;
  const BIN_STEP = (Math.PI * 2) / NUM_BINS; // 22.5 deg (PI / 8 rad)

  const DIR_X = new Float32Array(NUM_BINS);
  const DIR_Y = new Float32Array(NUM_BINS);
  const DIR_ANG = new Float32Array(NUM_BINS);

  for (let i = 0; i < NUM_BINS; i++) {
    const a = HB.Math.normalizeAngle(i * BIN_STEP);
    DIR_ANG[i] = a;
    DIR_X[i] = Math.cos(a);
    DIR_Y[i] = Math.sin(a);
  }

  function clamp01(v) {
    return v <= 0 ? 0 : v >= 1 ? 1 : v;
  }

  /**
   * Circular 3-point parabolic peak interpolation on a 16-bin ring.
   * Eliminates 22.5-degree bin quantization wobble and yields continuous sub-degree angles.
   */
  function interpolatePeakAngle(arr, bestIdx) {
    const kPrev = (bestIdx + NUM_BINS - 1) & BIN_MASK;
    const kNext = (bestIdx + 1) & BIN_MASK;
    const vL = arr[kPrev];
    const vC = arr[bestIdx];
    const vR = arr[kNext];
    const denom = vL - 2 * vC + vR;
    let frac = 0;
    if (denom < -1e-6) {
      frac = HB.Math.clamp((0.5 * (vL - vR)) / denom, -0.5, 0.5);
    }
    return HB.Math.normalizeAngle(DIR_ANG[bestIdx] + frac * BIN_STEP);
  }

  /**
   * Pre-allocated 16-Vector Context Steering Solver (Layer 2 — Pure Ace, ZERO skill checks).
   * Composes interest lobes (seek, Newtonian velocity-match, orbit, anti-kite intercept, escort spring)
   * and danger masks (planet orbital floor, asteroids/starbase, mines, ally/base separation) into
   * reusable Float32Array(16) maps and resolves a single continuous desiredAngle per tick.
   */
  class ContextSolver {
    constructor(ship) {
      this.ship = ship || null;
      this.interest = new Float32Array(NUM_BINS);
      this.danger = new Float32Array(NUM_BINS);
      this._net = new Float32Array(NUM_BINS);
      this._safe = new Float32Array(NUM_BINS);
      this._planetEmergency = false;
      this._planetUrgency = 0;
      this._planetForceBoost = false;
      this._obstacleUrgency = 0;
      this._mineUrgency = 0;
      this._hasInterest = false;
      this._outScratch = {
        desiredAngle: 0,
        maxDanger: 0,
        safetyBypass: false,
        emergencyAvoid: false,
        planetEmergency: false,
        forceBoost: false,
        obstacleUrgency: 0,
        recommendedThrust: 0
      };
    }

    /** Zero all 16-bin maps and per-tick danger flags (zero allocations). */
    reset() {
      const interest = this.interest;
      const danger = this.danger;
      for (let i = 0; i < NUM_BINS; i++) {
        interest[i] = 0;
        danger[i] = 0;
      }
      this._planetEmergency = false;
      this._planetUrgency = 0;
      this._planetForceBoost = false;
      this._obstacleUrgency = 0;
      this._mineUrgency = 0;
      this._hasInterest = false;
      return this;
    }

    /** Add directional interest lobe: max(0, dot(dir[i], angle))^falloff * weight. */
    addSeek(angle, weight, falloff) {
      const w = typeof weight === 'number' ? weight : 1.0;
      if (w <= 0) return this;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const p = typeof falloff === 'number' ? falloff : 1.5;
      const interest = this.interest;

      if (p === 1) {
        for (let i = 0; i < NUM_BINS; i++) {
          const dot = DIR_X[i] * cosA + DIR_Y[i] * sinA;
          if (dot > 0) interest[i] += dot * w;
        }
      } else if (p === 2) {
        for (let i = 0; i < NUM_BINS; i++) {
          const dot = DIR_X[i] * cosA + DIR_Y[i] * sinA;
          if (dot > 0) interest[i] += dot * dot * w;
        }
      } else {
        for (let i = 0; i < NUM_BINS; i++) {
          const dot = DIR_X[i] * cosA + DIR_Y[i] * sinA;
          if (dot > 0) interest[i] += Math.pow(dot, p) * w;
        }
      }
      this._hasInterest = true;
      return this;
    }

    /**
     * Add Newtonian delta-V interest lobe matching desired world velocity (wantVx, wantVy).
     * Cancels lateral drift cleanly in low-drag space instead of chasing tails.
     * Supports both `addVelocityMatch(ship, wantVx, wantVy, weight)` and bound `addVelocityMatch(wantVx, wantVy, weight)`.
     */
    addVelocityMatch(shipOrVx, wantVxOrVy, wantVyOrW, weightArg) {
      let s;
      let wantVx;
      let wantVy;
      let weight;
      if (typeof shipOrVx === 'number') {
        s = this.ship;
        wantVx = shipOrVx;
        wantVy = wantVxOrVy;
        weight = wantVyOrW;
      } else {
        s = shipOrVx || this.ship;
        wantVx = wantVxOrVy;
        wantVy = wantVyOrW;
        weight = weightArg;
      }
      const w = typeof weight === 'number' ? weight : 1.0;
      if (!s || !s.body || w <= 0) return this;

      const dvx = wantVx - (s.body.vx || 0);
      const dvy = wantVy - (s.body.vy || 0);
      const dvMag = Math.hypot(dvx, dvy);
      if (dvMag < 8) return this;

      const cruiseRef =
        s.def && s.def.maxCruiseSpeed ? Math.max(60, s.def.maxCruiseSpeed * 0.45) : 120;
      const scale = HB.Math.clamp(dvMag / cruiseRef, 0.25, 1.0);
      return this.addSeek(Math.atan2(dvy, dvx), w * scale, 2);
    }

    /**
     * Add overspeed-safe Newtonian closing intercept toward `target` with optional `obliqueOffset`.
     * Cancels excess lateral drift cleanly (defeating OrbitSpam) while never U-turning backwards
     * when current closing speed already exceeds `closeSpd` (e.g. during afterburner boost).
     */
    addIntercept(ship, target, obliqueOffset, closeSpd, weight, maxLatFactor) {
      const s = ship || this.ship;
      const w = typeof weight === 'number' ? weight : 1.35;
      if (!s || !s.body || !target || !target.body || w <= 0) return this;

      const dx = target.body.x - s.body.x;
      const dy = target.body.y - s.body.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 1) return this;

      const cruiseSpd = (s.def && s.def.maxCruiseSpeed) || 350;
      const wantClose = closeSpd > 0 ? closeSpd : cruiseSpd * 0.94;
      const interceptAng = HB.Math.normalizeAngle(Math.atan2(dy, dx) + (obliqueOffset || 0));
      const ux = Math.cos(interceptAng);
      const uy = Math.sin(interceptAng);
      const px = -uy;
      const py = ux;

      const rvx = (s.body.vx || 0) - (target.body.vx || 0);
      const rvy = (s.body.vy || 0) - (target.body.vy || 0);
      const vAlong = rvx * ux + rvy * uy;
      const vPerp = rvx * px + rvy * py;

      const latCap = typeof maxLatFactor === 'number' ? maxLatFactor : 0.95;
      const fwdNeed = Math.max(wantClose * (latCap > 1.2 ? 0.22 : 0.45), wantClose - vAlong);
      const latCancel = HB.Math.clamp(vPerp * (latCap > 1.2 ? 1.15 : 0.85), -wantClose * latCap, wantClose * latCap);
      const bx = ux * fwdNeed - px * latCancel;
      const by = uy * fwdNeed - py * latCancel;
      const burnAng = Math.hypot(bx, by) > 8 ? Math.atan2(by, bx) : interceptAng;

      return this.addSeek(burnAng, w, 2);
    }

    /**
     * Add smooth drift-canceling tangent + radial-spring orbit around `target` at `desiredRange`.
     */
    addOrbit(ship, target, desiredRange, orbitDir, weight) {
      const s = ship || this.ship;
      const w = typeof weight === 'number' ? weight : 1.0;
      if (!s || !s.body || !target || !target.body || w <= 0) return this;

      const dx = target.body.x - s.body.x;
      const dy = target.body.y - s.body.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 1) return this;

      const invD = 1 / dist;
      const rX = dx * invD;
      const rY = dy * invD;
      const dir = orbitDir < 0 ? -1 : 1;
      const tX = -rY * dir;
      const tY = rX * dir;

      const cruiseSpd = (s.def && s.def.maxCruiseSpeed) || 350;
      const rvx = (s.body.vx || 0) - (target.body.vx || 0);
      const rvy = (s.body.vy || 0) - (target.body.vy || 0);
      const curRad = rvx * rX + rvy * rY;
      const curTang = rvx * tX + rvy * tY;

      const radErr = dist - desiredRange;
      const wantRad = HB.Math.clamp(radErr * 0.95, -cruiseSpd * 0.55, cruiseSpd * 0.92);
      const tangFrac = dist > desiredRange * 1.4 ? 0.30 : dist < desiredRange * 0.7 ? 0.82 : 0.68;
      const wantTang = cruiseSpd * tangFrac;

      // Avoid backwards U-turn when already closing fast outside desiredRange
      const dRad =
        dist > desiredRange * 1.15
          ? Math.max(cruiseSpd * 0.32, wantRad - curRad)
          : wantRad - curRad;
      const dTang = wantTang - curTang;
      const bx = rX * dRad + tX * dTang;
      const by = rY * dRad + tY * dTang;
      if (Math.hypot(bx, by) < 8) {
        return this.addSeek(Math.atan2(tY, tX), w * 0.5, 2);
      }
      return this.addSeek(Math.atan2(by, bx), w, 2);
    }

    /**
     * Anti-kite / anti-backpedal overspeed-safe Newtonian lead-intercept pursuit.
     * Matches target velocity + rapid closing vector with a crisp oblique offset when facing a
     * backpedaling gun-line so the pursuer closes inside optimal range while spoiling straight-line
     * bore sights (e.g. ReverseBackpedal rockets & MaxRangeKiter standoffs).
     * `kiterCtx` may be a target Ship or `{ target, isBackpedaling, isKiting, orbitDir, obliqueOffset }`.
     */
    addAntiKitePursuit(ship, kiterCtx, preferredRange, weight) {
      const s = ship || this.ship;
      const w = typeof weight === 'number' ? weight : 1.25;
      if (!s || !s.body || !kiterCtx || w <= 0) return this;

      const target = kiterCtx.body ? kiterCtx : kiterCtx.target;
      if (!target || !target.body) return this;

      const dx = target.body.x - s.body.x;
      const dy = target.body.y - s.body.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 1) return this;

      const dir = typeof kiterCtx.orbitDir === 'number' && kiterCtx.orbitDir < 0 ? -1 : 1;
      const isBackpedal = Boolean(kiterCtx.isBackpedaling);
      const pref = preferredRange > 0 ? preferredRange : 400;

      let oblique = 0;
      if (typeof kiterCtx.obliqueOffset === 'number') {
        oblique = kiterCtx.obliqueOffset;
      } else if (isBackpedal) {
        oblique = dir * (dist < pref * 0.65 ? 0.44 : dist < pref * 1.1 ? 0.28 : 0.22);
      } else {
        oblique = dir * 0.14;
      }

      const cruiseSpd = (s.def && s.def.maxCruiseSpeed) || 350;
      const boostSpd = (s.def && s.def.maxBoostSpeed) || cruiseSpd * 1.45;
      const closeSpd =
        dist > pref * 0.80
          ? boostSpd * 0.94
          : dist > pref * 0.45
            ? cruiseSpd * 0.96
            : cruiseSpd * 0.78;
      const latCap = typeof kiterCtx.maxLatFactor === 'number' ? kiterCtx.maxLatFactor : 2.2;

      return this.addIntercept(s, target, oblique, closeSpd, w, latCap);
    }

    /**
     * Elastic escort / formation spring pulling ship back toward (anchorX, anchorY).
     * Zero pull inside `leashRadius`; smoothstep cubic Hermite ramp outside `leashRadius`.
     * Supports:
     *   - addEscortTether(ship, anchorX, anchorY, leashRadius, weight)
     *   - addEscortTether(anchorX, anchorY, weight)  [Slice 4A/5A precomputed-weight form]
     */
    addEscortTether(shipOrX, xOrY, yOrW, leashArg, weightArg) {
      let s;
      let ax;
      let ay;
      let leashRadius;
      let weight;

      if (typeof shipOrX === 'number') {
        s = this.ship;
        ax = shipOrX;
        ay = xOrY;
        if (typeof leashArg === 'number') {
          leashRadius = yOrW;
          weight = leashArg;
        } else {
          leashRadius = 0;
          weight = yOrW;
        }
      } else {
        s = shipOrX || this.ship;
        ax = xOrY;
        ay = yOrW;
        if (typeof weightArg === 'number') {
          leashRadius = leashArg;
          weight = weightArg;
        } else {
          leashRadius = 0;
          weight = leashArg;
        }
      }

      const w = typeof weight === 'number' ? weight : 1.0;
      if (!s || !s.body || w <= 0) return this;

      const dx = ax - s.body.x;
      const dy = ay - s.body.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 1) return this;

      let effW = w;
      if (leashRadius > 0) {
        if (dist <= leashRadius) return this;
        const rampSpan = Math.max(120, leashRadius * 0.65);
        const t = clamp01((dist - leashRadius) / rampSpan);
        effW = w * t * t * (3 - 2 * t);
      }

      return this.addSeek(Math.atan2(dy, dx), effW, 1.5);
    }

    /** Alias for Slice 4A/5A formation & CAP anchor spring composition. */
    addFormationSpring(shipOrX, xOrY, yOrW, leashArg, weightArg) {
      return this.addEscortTether(shipOrX, xOrY, yOrW, leashArg, weightArg);
    }

    /**
     * Mask angular bins obstructed by nearby asteroids or Starbase hull and add subtle tangent
     * detour interest so ships glide cleanly around obstacle clusters.
     */
    addObstacleDanger(shipOrAst, astOrBase, baseArg) {
      let s;
      let asteroids;
      let starbase;
      if (shipOrAst && shipOrAst.body) {
        s = shipOrAst;
        asteroids = astOrBase;
        starbase = baseArg;
      } else {
        s = this.ship;
        asteroids = shipOrAst;
        starbase = astOrBase;
      }
      if (!s || !s.body) return this;

      const hasAst = Boolean(asteroids && asteroids.length > 0);
      const hasBase = Boolean(starbase && !s.isFreighter);
      if (!hasAst && !hasBase) return this;

      const sx = s.body.x;
      const sy = s.body.y;
      const sRad = s.body.radius || 22;
      const speed = s.body.getSpeed();
      const lookAhead = HB.Math.clamp(speed * 1.15 + sRad * 3.4, 175, 580);
      const fwdX = Math.cos(s.body.angle);
      const fwdY = Math.sin(s.body.angle);
      const velDirX = speed > 25 ? s.body.vx / speed : fwdX;
      const velDirY = speed > 25 ? s.body.vy / speed : fwdY;
      const probeX = sx + (fwdX * 0.45 + velDirX * 0.55) * lookAhead;
      const probeY = sy + (fwdY * 0.45 + velDirY * 0.55) * lookAhead;
      const danger = this.danger;

      const evalObs = (ox, oy, orad) => {
        const odx = ox - sx;
        const ody = oy - sy;
        const safeR = orad + sRad + 95;
        const maxCheck = safeR + lookAhead + 120;
        const distSq = odx * odx + ody * ody;
        if (distSq > maxCheck * maxCheck || distSq < 1) return;

        const dist = Math.sqrt(distSq);
        const pathDistSq = HB.Math.pointToSegmentDistSq(ox, oy, sx, sy, probeX, probeY);
        const pathClearR = orad + sRad + 52;
        const onPath = pathDistSq <= pathClearR * pathClearR;
        if (dist >= safeR + 120 && !onPath) return;

        let urg = 0;
        if (dist < safeR) {
          urg = HB.Math.clamp((safeR - dist) / safeR + 0.55, 0.35, 1.0);
        } else if (onPath) {
          urg = HB.Math.clamp((1 - Math.sqrt(pathDistSq) / pathClearR) * 0.95, 0.25, 0.95);
        } else {
          urg = HB.Math.clamp(((safeR + 120 - dist) / 120) * 0.42, 0.05, 0.42);
        }
        if (urg > this._obstacleUrgency) this._obstacleUrgency = urg;

        const obsAng = Math.atan2(ody, odx);
        const clearR = orad + sRad + 60;
        const halfCone =
          dist <= clearR
            ? Math.PI * 0.62
            : Math.asin(HB.Math.clamp(clearR / dist, 0, 0.98)) + 0.24;

        for (let i = 0; i < NUM_BINS; i++) {
          const rel = Math.abs(HB.Math.angleDelta(DIR_ANG[i], obsAng));
          if (rel < halfCone) {
            const binD = urg * HB.Math.clamp(1.12 - 0.62 * (rel / halfCone), 0.35, 1.0);
            if (binD > danger[i]) danger[i] = binD;
          }
        }

        // Smooth tangent-detour nudge around rocks when on collision course
        if (urg >= 0.28) {
          const invD = 1 / dist;
          const rx = -odx * invD;
          const ry = -ody * invD;
          const cross = fwdX * (-ry) - fwdY * (-rx);
          const tangSign = cross >= 0 ? 1 : -1;
          const detourX = rx * 0.55 + -ry * tangSign * 0.95;
          const detourY = ry * 0.55 + rx * tangSign * 0.95;
          this.addSeek(Math.atan2(detourY, detourX), urg * 0.65, 1.5);
        }
      };

      if (hasAst) {
        for (let i = 0; i < asteroids.length; i++) {
          const ast = asteroids[i];
          if (!ast || !ast.alive) continue;
          evalObs(ast.body.x, ast.body.y, ast.boundingRadius || ast.radius);
        }
      }
      if (hasBase) {
        evalObs(starbase.x, starbase.y, starbase.radius + 35);
      }

      return this;
    }

    /**
     * Mask planet-inward bins proportional to `planetSafety.urgency` and inject climb interest.
     * Under `planetSafety.emergency`, hard-masks all inward bins (danger -> 1.0) and sets safetyBypass.
     */
    addPlanetDanger(shipOrSafe, safeArg) {
      let planetSafety;
      if (shipOrSafe && shipOrSafe.body) {
        planetSafety = safeArg;
      } else {
        planetSafety = shipOrSafe;
      }
      if (!planetSafety || !planetSafety.active) return this;

      const climbAng = planetSafety.climbAngle;
      const urg = HB.Math.clamp(planetSafety.urgency || 0, 0, 1.5);
      const emerg = Boolean(planetSafety.emergency);

      if (urg > this._planetUrgency) this._planetUrgency = urg;
      if (emerg) this._planetEmergency = true;
      if (planetSafety.forceBoost) this._planetForceBoost = true;

      const cosC = Math.cos(climbAng);
      const sinC = Math.sin(climbAng);
      const danger = this.danger;

      if (emerg) {
        for (let i = 0; i < NUM_BINS; i++) {
          const dotClimb = DIR_X[i] * cosC + DIR_Y[i] * sinC;
          if (dotClimb <= 0) {
            danger[i] = 1.0;
          } else if (dotClimb < 0.42) {
            const dVal = HB.Math.clamp(0.75 + ((0.42 - dotClimb) / 0.42) * 0.25, 0.75, 1.0);
            if (dVal > danger[i]) danger[i] = dVal;
          }
        }
      } else {
        const scale = 0.65 + urg * 0.55;
        for (let i = 0; i < NUM_BINS; i++) {
          const dotClimb = DIR_X[i] * cosC + DIR_Y[i] * sinC;
          if (dotClimb < 0.15) {
            const dVal = HB.Math.clamp((0.15 - dotClimb) * scale, 0, 0.98);
            if (dVal > danger[i]) danger[i] = dVal;
          }
        }
      }

      const climbWeight = emerg ? 3.5 : HB.Math.clamp(0.85 + urg * 1.45, 0.85, 2.5);
      this.addSeek(climbAng, climbWeight, 1.5);
      return this;
    }

    /** Mask angular bins pointing toward nearby hostile Drift Mines. */
    addMineDanger(shipOrProjs, projsArg) {
      let s;
      let projectiles;
      if (shipOrProjs && shipOrProjs.body) {
        s = shipOrProjs;
        projectiles = projsArg;
      } else {
        s = this.ship;
        projectiles = shipOrProjs;
      }
      if (!s || !s.body || !Array.isArray(projectiles) || projectiles.length === 0) return this;

      const sx = s.body.x;
      const sy = s.body.y;
      const sRad = s.body.radius || 22;
      const maxR = 260 + sRad;
      const maxRSq = maxR * maxR;
      const safeR = 138 + sRad;
      const danger = this.danger;

      for (let i = 0; i < projectiles.length; i++) {
        const p = projectiles[i];
        if (!p || !p.alive || !p.isMine) continue;
        if (!HB.Targeting.isHostileTeam(s.team, p.team, s._diplomacy)) continue;

        const mdx = p.x - sx;
        const mdy = p.y - sy;
        const dSq = mdx * mdx + mdy * mdy;
        if (dSq > maxRSq || dSq < 1) continue;

        const d = Math.sqrt(dSq);
        const urg =
          d < safeR
            ? HB.Math.clamp((safeR - d) / safeR + 0.55, 0.45, 1.0)
            : HB.Math.clamp(((maxR - d) / Math.max(1, maxR - safeR)) * 0.52, 0.08, 0.52);
        if (urg > this._mineUrgency) this._mineUrgency = urg;

        const mineAng = Math.atan2(mdy, mdx);
        const halfCone = d < safeR ? 1.15 : 0.72;
        for (let b = 0; b < NUM_BINS; b++) {
          const rel = Math.abs(HB.Math.angleDelta(DIR_ANG[b], mineAng));
          if (rel < halfCone) {
            const binD = urg * HB.Math.clamp(1.1 - 0.6 * (rel / halfCone), 0.35, 1.0);
            if (binD > danger[b]) danger[b] = binD;
          }
        }
      }
      return this;
    }

    /**
     * Mask angular bins pointing into nearby same-team allies or neutral orbital base hulls.
     * When `skipWeak` is true (e.g. while actively firing), ignores mild ally proximity so shots stay steady.
     */
    addSeparationDanger(shipOrAll, allOrSkip, skipArg) {
      let s;
      let allShips;
      let skipWeak;
      if (shipOrAll && shipOrAll.body) {
        s = shipOrAll;
        allShips = allOrSkip;
        skipWeak = Boolean(skipArg);
      } else {
        s = this.ship;
        allShips = shipOrAll;
        skipWeak = Boolean(allOrSkip);
      }
      if (!s || !s.body || !Array.isArray(allShips) || allShips.length <= 2) return this;

      const sx = s.body.x;
      const sy = s.body.y;
      const sRad = s.body.radius || 22;
      const danger = this.danger;

      for (let i = 0; i < allShips.length; i++) {
        const other = allShips[i];
        if (!other || !other.alive || other === s || !other.body) continue;
        const isBase = Boolean(other.isOrbitalBase);
        if (!isBase && other.team !== s.team) continue;

        const oRad = other.body.radius || 22;
        const minSpace = isBase ? sRad + oRad + 110 : (sRad + oRad) * 2.4 + 65;
        const odx = other.body.x - sx;
        const ody = other.body.y - sy;
        const dSq = odx * odx + ody * ody;
        if (dSq < 1 || dSq >= minSpace * minSpace) continue;

        const d = Math.sqrt(dSq);
        const frac = (minSpace - d) / minSpace;
        if (skipWeak && !isBase && frac < 0.45) continue;

        const urg = HB.Math.clamp(frac * (isBase ? 1.05 : 0.65), 0.12, isBase ? 0.98 : 0.72);
        if (isBase && frac > 0.45 && urg > this._obstacleUrgency) {
          this._obstacleUrgency = urg;
        }

        const invD = 1 / d;
        const ux = odx * invD;
        const uy = ody * invD;
        const cosHalf = isBase ? 0.497571 : 0.724836; // cos(1.05) and cos(0.76)
        const invSpan = 1 / (1 - cosHalf);
        for (let b = 0; b < NUM_BINS; b++) {
          const dot = DIR_X[b] * ux + DIR_Y[b] * uy;
          if (dot > cosHalf) {
            // Monotonic linear falloff matching 1.05 - 0.55 * (rel / halfCone) clamped to [0.3, 1.0]
            const tCenter = (dot - cosHalf) * invSpan;
            const mult = 0.50 + 0.50 * tCenter;
            const binD = urg * (mult > 1 ? 1 : mult < 0.3 ? 0.3 : mult);
            if (binD > danger[b]) danger[b] = binD;
          }
        }
      }
      return this;
    }

    /**
     * Resolve interest & danger maps into a continuous sub-degree `desiredAngle` and safety flags.
     * Writes into `outCmd` (or reusable internal scratch object if omitted) — zero allocations.
     */
    resolve(ship, outCmd) {
      const s = ship || this.ship;
      const out = outCmd || this._outScratch;
      const interest = this.interest;
      const danger = this.danger;
      const net = this._net;
      const safe = this._safe;

      let maxNet = -1;
      let bestIdx = 0;
      let maxDanger = 0;
      let minDanger = Infinity;
      let minDangerIdx = 0;

      for (let i = 0; i < NUM_BINS; i++) {
        const d = clamp01(danger[i]);
        if (d > maxDanger) maxDanger = d;
        if (d < minDanger) {
          minDanger = d;
          minDangerIdx = i;
        }
        const sf = 1 - d;
        safe[i] = sf;
        const n = interest[i] * sf;
        net[i] = n;
        if (n > maxNet) {
          maxNet = n;
          bestIdx = i;
        }
      }

      let desiredAngle;
      if (maxNet >= 0.05) {
        desiredAngle = interpolatePeakAngle(net, bestIdx);
      } else if (maxDanger > 0.02) {
        desiredAngle = interpolatePeakAngle(safe, minDangerIdx);
      } else {
        desiredAngle = s && s.body ? s.body.angle : 0;
      }

      const emergencyAvoid = Boolean(
        this._planetEmergency || this._obstacleUrgency >= 0.78 || this._mineUrgency >= 0.82
      );
      const safetyBypass = Boolean(
        this._planetEmergency ||
          this._planetUrgency > 0.55 ||
          this._obstacleUrgency >= 0.55 ||
          this._mineUrgency >= 0.68
      );

      let recThrust = 0.75;
      if (emergencyAvoid) {
        recThrust = 1.0;
      } else if (s && s.body) {
        const alignCos = Math.cos(HB.Math.angleDelta(s.body.angle, desiredAngle));
        recThrust = HB.Math.clamp(alignCos, -0.35, 1.0);
      }

      out.desiredAngle = desiredAngle;
      out.maxDanger = maxDanger;
      out.safetyBypass = safetyBypass;
      out.emergencyAvoid = emergencyAvoid;
      out.planetEmergency = this._planetEmergency;
      out.forceBoost = this._planetForceBoost;
      out.obstacleUrgency = this._obstacleUrgency;
      out.recommendedThrust = recThrust;
      if (out.thrust === undefined || out.thrust === null) {
        out.thrust = recThrust;
      }

      return out;
    }
  }

  function createSolver(ship) {
    return new ContextSolver(ship);
  }

  HB.AI.Steering = {
    NUM_BINS,
    BIN_STEP,
    DIR_X,
    DIR_Y,
    DIR_ANG,
    ContextSolver,
    createSolver
  };
})(window);
