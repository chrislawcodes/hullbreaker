(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  HB.AI = HB.AI || {};

  const _gravScratch = { ax: 0, ay: 0, mag: 0, dirX: 0, dirY: 1, dist: 0, altitude: 0 };

  /** Count active Drift Mines currently owned by a ship and locate the oldest mine. */
  function getOwnMineStats(ship, projectiles) {
    let count = 0;
    let oldest = null;
    for (let i = 0; i < projectiles.length; i++) {
      const p = projectiles[i];
      if (p.alive && p.isMine && p.owner === ship) {
        count++;
        if (!oldest) oldest = p;
      }
    }
    return { count, oldest };
  }

  /** Compute centroid of living Freighters in an active Convoy mission. */
  function getConvoyCentroid(convoy) {
    if (!convoy || !convoy.freighters) return null;
    let sx = 0;
    let sy = 0;
    let count = 0;
    for (let i = 0; i < convoy.freighters.length; i++) {
      const f = convoy.freighters[i];
      if (f && f.alive) {
        sx += f.body.x;
        sy += f.body.y;
        count++;
      }
    }
    if (count === 0) return null;
    return { x: sx / count, y: sy / count };
  }

  /** True for capital-class strike targets (Corvette and up, plus Siege Bastions). */
  function isCapitalTarget(target) {
    if (!target) return false;
    if (target.isSiegeBastion) return true;
    const cls = target.def ? target.def.shipClass : '';
    return cls === 'Cruiser' || cls === 'Destroyer' || cls === 'Frigate' || cls === 'Corvette';
  }

  /** True when this ship is a friendly combat escort/wingman obeying player fleet orders. */
  function isAlliedCombatShip(ship, fleetCtx) {
    return Boolean(
      fleetCtx &&
        fleetCtx.player &&
        fleetCtx.player.alive &&
        ship !== fleetCtx.player &&
        !ship.isPlayer &&
        !ship.isFreighter &&
        ship.team === fleetCtx.player.team
    );
  }

  /** Compute a staggered protective formation anchor around the player ship (~250-330m). */
  function computeFollowFormationAnchor(ship, player, allShips, orbitDir) {
    const s = ship;
    let slotIdx = 0;
    let totalAllies = 1;
    if (Array.isArray(allShips)) {
      const allies = [];
      for (let i = 0; i < allShips.length; i++) {
        const sh = allShips[i];
        if (sh && sh.alive && !sh.isPlayer && !sh.isFreighter && sh.team === player.team) {
          allies.push(sh);
        }
      }
      totalAllies = Math.max(1, allies.length);
      const found = allies.indexOf(s);
      if (found >= 0) slotIdx = found;
    }

    const baseRad =
      s.def.shipClass === 'Cruiser'
        ? 280
        : s.def.shipClass === 'Destroyer'
          ? 210
          : s.def.shipClass === 'Frigate'
            ? 175
            : s.def.shipClass === 'Corvette'
              ? 145
              : 120;
    const sideSign = slotIdx % 2 === 0 ? -1 : 1;
    const tier = Math.floor(slotIdx / 2);
    const fanOffset =
      totalAllies === 1
        ? Math.PI * 0.72 * (orbitDir || 1)
        : sideSign * (Math.PI * 0.56 + tier * 0.42);
    const anchorAng = HB.Math.normalizeAngle(player.body.angle + fanOffset);
    const playerClear = Math.max(player.body.radius, (player.def && player.def.shieldRadius) || 0);
    const radius = baseRad + tier * 52 + playerClear + s.body.radius;
    return {
      x: player.body.x + Math.cos(anchorAng) * radius,
      y: player.body.y + Math.sin(anchorAng) * radius
    };
  }

  /** Shared escort geometry and speed-matching context for allied wingmen. */
  function computeEscortContext(ship, fp, target, allShips, orbitDir, skipAnchor) {
    const s = ship;
    const distToPlayer = HB.Math.dist(s.body.x, s.body.y, fp.body.x, fp.body.y);
    const distTargetToPlayer = target
      ? HB.Math.dist(target.body.x, target.body.y, fp.body.x, fp.body.y)
      : Infinity;
    const playerSpeed = fp.body.getSpeed();
    const matchCruise = HB.Math.clamp(playerSpeed / Math.max(1, s.def.maxCruiseSpeed), 0.14, 1.0);
    const ctx = { fp, distToPlayer, distTargetToPlayer, playerSpeed, matchCruise };
    if (!skipAnchor) {
      const anchor = computeFollowFormationAnchor(s, fp, allShips, orbitDir);
      ctx.anchor = anchor;
      ctx.distToAnchor = HB.Math.dist(s.body.x, s.body.y, anchor.x, anchor.y);
      ctx.angleToAnchor = Math.atan2(anchor.y - s.body.y, anchor.x - s.body.x);
    }
    return ctx;
  }

  /** Pick best living opposing ship from multi-ship array (role-aware & Fleet Order-aware). */
  function acquireTarget(ship, shipsOrTarget, convoy, fleetCtx, opts) {
    if (!shipsOrTarget) return null;
    if (!Array.isArray(shipsOrTarget)) {
      return shipsOrTarget.alive ? shipsOrTarget : null;
    }
    const s = ship;
    const role = opts && opts.role ? opts.role : 'skirmish';
    const currentTarget = opts ? opts.currentTarget : null;
    const isAllied = isAlliedCombatShip(s, fleetCtx);
    const rawOrder = isAllied ? fleetCtx.fleetOrder || 'escort' : 'attack';
    const order =
      rawOrder === 'escort' || rawOrder === 'follow'
        ? 'escort'
        : rawOrder === 'focus'
          ? 'focus'
          : 'attack';
    const focusLocked =
      isAllied &&
      order === 'focus' &&
      fleetCtx &&
      fleetCtx.lockedTarget &&
      fleetCtx.lockedTarget.alive
        ? fleetCtx.lockedTarget
        : null;

    const convoyCenter = role === 'escort' ? getConvoyCentroid(convoy) : null;
    const siegeBastion =
      fleetCtx && fleetCtx.siegeBastion && fleetCtx.siegeBastion.alive
        ? fleetCtx.siegeBastion
        : null;
    const escortPlayer = isAllied && order === 'escort' ? fleetCtx.player : null;
    let best = null;
    let bestScore = Infinity;
    for (let i = 0; i < shipsOrTarget.length; i++) {
      const cand = shipsOrTarget[i];
      if (!cand || !cand.alive || cand.team === s.team || !HB.Targeting.isHostileTeam(s.team, cand.team, s._diplomacy)) continue;
      // Respect live thermal/EM scanner detection & Cloak Field stealth
      if (typeof cand.isCloakedFrom === 'function' && cand.isCloakedFrom(s.team)) continue;
      if (s.team === 'enemy' && cand.detectedByEnemy === false) continue;
      if (s.team === 'player' && cand.detectedByPlayer === false) continue;
      // Skip neutral non-siege orbital bases (allow hostile Capture Outposts until suppressed so allies help soften them!)
      const isHostileCaptureStation = HB.Targeting.isHostileCaptureStation(cand);
      if (HB.Targeting.isNonCombatOrbitalBase(cand, true)) continue;
      const candDist = HB.Math.dist(s.body.x, s.body.y, cand.body.x, cand.body.y);
      let score = candDist;
      if (isHostileCaptureStation) {
        score += s.def.shipClass === 'Bomber' ? 450 : 2200; // Bombers gladly run strikes on Capture Outposts!
      }
      if (s.def.shipClass === 'Bomber') {
        if (cand.def && cand.def.shipClass === 'Cruiser') score *= 0.54;
        else if (cand.def && cand.def.shipClass === 'Destroyer') score *= 0.58;
        else if (cand.def && cand.def.shipClass === 'Frigate') score *= 0.62;
        else if (cand.def && cand.def.shipClass === 'Corvette') score *= 0.72;
        else if (cand.isFreighter || cand.isSiegeBastion) score *= 0.70;
      } else if (
        s.def.shipClass === 'Corvette' &&
        !s.usesSecondaryCapacitor &&
        cand.def &&
        (cand.def.shipClass === 'Fighter' || cand.def.shipClass === 'Bomber')
      ) {
        // Gunboat Corvette anti-craft screen: strongly prefer agile hostiles in weapon range (<=760m)
        // and already inside the +/-55 deg forward bow turret cone instead of endlessly spinning 180 deg.
        const candAngle = Math.atan2(cand.body.y - s.body.y, cand.body.x - s.body.x);
        const bowErr = Math.abs(HB.Math.angleDelta(s.body.angle, candAngle));
        if (candDist <= 760) {
          if (bowErr <= 0.96) {
            score *= 0.46 + 0.20 * (bowErr / 0.96);
          } else {
            score *= 0.98 + 0.58 * ((bowErr - 0.96) / (Math.PI - 0.96));
          }
        } else {
          score *= 0.90 + 0.22 * (bowErr / Math.PI);
        }
      }
      if (focusLocked) {
        // [3] FOCUS order: hard-prioritize player's [Tab] locked target across all allied hulls
        if (cand === focusLocked) {
          score *= 0.12;
        }
      } else if (escortPlayer) {
        // ESCORT mode strongly prioritizes hostiles closest to or actively aiming at the player
        const distToPlayer = HB.Math.dist(
          escortPlayer.body.x,
          escortPlayer.body.y,
          cand.body.x,
          cand.body.y
        );
        score = score * 0.32 + distToPlayer * 0.78;
        const aimAtPlayer = Math.abs(
          HB.Math.angleDelta(
            cand.body.angle,
            Math.atan2(escortPlayer.body.y - cand.body.y, escortPlayer.body.x - cand.body.x)
          )
        );
        if (distToPlayer < 950 && aimAtPlayer < 0.45) {
          score *= 0.68; // Actively peel attackers off the player!
        }
      } else if (role === 'siege_attacker' && cand.isSiegeBastion) {
        // Siege attackers actively push in and assault the enemy Fortress Bastion
        score *= 0.68;
      } else if (role === 'siege_defender' && siegeBastion) {
        // Siege defenders prioritize attackers closest to their Fortress Bastion
        const distToBastion = HB.Math.dist(
          siegeBastion.body.x,
          siegeBastion.body.y,
          cand.body.x,
          cand.body.y
        );
        score = score * 0.48 + distToBastion * 0.58;
      } else if (role === 'raider' && cand.isFreighter) {
        // Raiders prioritize hunting the Convoy Freighters while still engaging nearby escorts
        score *= 0.78;
      } else if (role === 'escort' && convoyCenter) {
        // Escorts prioritize Raiders threatening the Convoy
        const distToConvoy = HB.Math.dist(convoyCenter.x, convoyCenter.y, cand.body.x, cand.body.y);
        score = score * 0.55 + distToConvoy * 0.55;
      }
      // Slight stickiness toward current target to prevent jittery target switching (yields to explicit [3] FOCUS)
      if (cand === currentTarget && (!focusLocked || cand === focusLocked)) score *= 0.86;
      if (score < bestScore) {
        bestScore = score;
        best = cand;
      }
    }
    return best;
  }

  /** Smooth obstacle avoidance steering vector around asteroids & Starbase hull. */
  function computeObstacleAvoidance(ship, asteroids, starbase) {
    const s = ship;
    let ax = 0;
    let ay = 0;
    const speed = s.body.getSpeed();
    const lookAhead = HB.Math.clamp(speed * 1.15 + s.body.radius * 3.4, 175, 580);
    const fwdX = Math.cos(s.body.angle);
    const fwdY = Math.sin(s.body.angle);
    const velDirX = speed > 25 ? s.body.vx / speed : fwdX;
    const velDirY = speed > 25 ? s.body.vy / speed : fwdY;
    const probeX = s.body.x + (fwdX * 0.45 + velDirX * 0.55) * lookAhead;
    const probeY = s.body.y + (fwdY * 0.45 + velDirY * 0.55) * lookAhead;

    const evalObstacle = (ox, oy, orad) => {
      const dx = s.body.x - ox;
      const dy = s.body.y - oy;
      const dist = Math.hypot(dx, dy);
      const safeR = orad + s.body.radius + 95;
      const checkR = safeR + 120;
      if (dist > checkR + lookAhead || dist < 1) return;

      const pathDistSq = HB.Math.pointToSegmentDistSq(ox, oy, s.body.x, s.body.y, probeX, probeY);
      const pathClearR = orad + s.body.radius + 48;
      const onPath = pathDistSq <= pathClearR * pathClearR;
      if (dist < safeR || onPath) {
        const rx = dx / dist;
        const ry = dy / dist;
        // Tangent detour blended with radial push so ships curve smoothly around rocks
        const cross = fwdX * (-ry) - fwdY * (-rx);
        const tangSign = cross >= 0 ? 1 : -1;
        const tx = -ry * tangSign;
        const ty = rx * tangSign;
        const urgency =
          dist < safeR
            ? HB.Math.clamp((safeR - dist) / safeR + 0.55, 0.3, 2.2)
            : HB.Math.clamp(1 - Math.sqrt(pathDistSq) / pathClearR, 0.2, 1.2);
        ax += (rx * 0.65 + tx * 0.95) * urgency;
        ay += (ry * 0.65 + ty * 0.95) * urgency;
      }
    };

    if (asteroids && asteroids.length > 0) {
      for (let i = 0; i < asteroids.length; i++) {
        const ast = asteroids[i];
        if (!ast || !ast.alive) continue;
        evalObstacle(ast.body.x, ast.body.y, ast.boundingRadius || ast.radius);
      }
    }

    if (starbase && !s.isFreighter) {
      evalObstacle(starbase.x, starbase.y, starbase.radius + 35);
    }

    return { x: ax, y: ay };
  }

  /**
   * Planetary Orbital Flight Safety:
   * Whenever an AI ship dips below safe orbital altitude (~540m+ or falling rapidly inward),
   * computes a smooth radial-outward + tangential orbital climb vector so AI ships dogfight
   * dynamically along the curved orbital horizon and NEVER crash mindlessly into the planet!
   */
  const NO_PLANET_SAFETY = Object.freeze({
    active: false,
    climbAngle: 0,
    urgency: 0,
    forceBoost: false,
    emergency: false
  });

  function computePlanetSafety(ship, planets) {
    if (!planets || planets.length === 0) {
      return NO_PLANET_SAFETY;
    }
    const s = ship;
    let worstUrgency = 0;
    let bestAngle = 0;
    let forceBoost = false;
    let emergency = false;

    for (let i = 0; i < planets.length; i++) {
      const pl = planets[i];
      if (!pl) continue;
      const dx = s.body.x - pl.x;
      const dy = s.body.y - pl.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 1) continue;

      const altitude = dist - pl.radius;
      const rx = dx / dist; // outward radial unit vector
      const ry = dy / dist;

      // Inward radial speed (positive when falling toward planet surface)
      const vInward = -(s.body.vx * rx + s.body.vy * ry);
      const gLocal =
        typeof pl.getGravityAccelAt === 'function'
          ? pl.getGravityAccelAt(s.body.x, s.body.y, _gravScratch).mag
          : (pl.gravityConstant * pl.mass) / Math.max(dist * dist, pl.radius * pl.radius * 0.25);

      // Look-ahead altitude accounting for current inward velocity & gravitational acceleration
      const lookTime =
        s.def.shipClass === 'Cruiser'
          ? 1.9
          : s.def.shipClass === 'Frigate'
            ? 1.55
            : s.def.shipClass === 'Corvette'
              ? 1.25
              : 1.0;
      const predAlt = altitude - Math.max(0, vInward) * lookTime - 0.5 * gLocal * lookTime * lookTime * 0.65;

      const safeAlt = 540 + s.body.radius * 1.45;
      const warnAlt = safeAlt + 190;
      if (altitude > warnAlt && predAlt > safeAlt - 80) continue;

      // Choose tangential orbital direction aligned with current velocity (or ship heading if slow)
      const speed = s.body.getSpeed();
      const refX = speed > 35 ? s.body.vx / speed : Math.cos(s.body.angle);
      const refY = speed > 35 ? s.body.vy / speed : Math.sin(s.body.angle);
      const cwX = -ry;
      const cwY = rx;
      const tangSign = refX * cwX + refY * cwY >= 0 ? 1 : -1;
      const tx = cwX * tangSign;
      const ty = cwY * tangSign;

      const altUrg = HB.Math.clamp((safeAlt - altitude) / 280, 0, 1.4);
      const predUrg = HB.Math.clamp((safeAlt - 40 - predAlt) / 360, 0, 1.2);
      const urgency = Math.max(altUrg, predUrg * 0.9);

      if (urgency > worstUrgency) {
        worstUrgency = urgency;
        // Higher urgency pitches more strongly radially outward; moderate urgency skims tangentially upward
        const radialWeight = HB.Math.clamp(0.45 + urgency * 0.58, 0.45, 0.96);
        const tangWeight = Math.max(0.18, 1.0 - radialWeight * 0.65);
        bestAngle = Math.atan2(ry * radialWeight + ty * tangWeight, rx * radialWeight + tx * tangWeight);
        if (altitude < 350 || predAlt < 160) {
          emergency = true;
          if (s.energy > s.maxEnergy * 0.22) {
            forceBoost = true;
          }
        }
      }
    }

    return {
      active: worstUrgency > 0.04,
      climbAngle: bestAngle,
      urgency: worstUrgency,
      forceBoost,
      emergency
    };
  }

  /** Check whether line-of-sight to target is clear of both asteroids AND planetary horizon. */
  function hasClearLOS(ship, target, asteroids, planets) {
    if (!target) return true;
    if (
      planets &&
      planets.length > 0 &&
      HB.PlanetUtils &&
      HB.PlanetUtils.segmentBlockedByPlanet &&
      HB.PlanetUtils.segmentBlockedByPlanet(
        ship.body.x,
        ship.body.y,
        target.body.x,
        target.body.y,
        planets,
        -6
      )
    ) {
      return false;
    }
    if (!asteroids || asteroids.length === 0) return true;
    if (!HB.AsteroidUtils || !HB.AsteroidUtils.segmentBlockedByAsteroid) return true;
    return !HB.AsteroidUtils.segmentBlockedByAsteroid(
      ship.body.x,
      ship.body.y,
      target.body.x,
      target.body.y,
      asteroids,
      -4
    );
  }

  /** Gentle repulsion vector away from nearby same-team allies & neutral orbital base hulls. */
  function computeAllySeparation(ship, allShips) {
    if (!Array.isArray(allShips) || allShips.length <= 2) return { x: 0, y: 0 };
    const s = ship;
    let sepX = 0;
    let sepY = 0;
    for (let i = 0; i < allShips.length; i++) {
      const other = allShips[i];
      if (!other || !other.alive || other === s) continue;
      const isBase = Boolean(other.isOrbitalBase);
      if (!isBase && other.team !== s.team) continue;
      const dx = s.body.x - other.body.x;
      const dy = s.body.y - other.body.y;
      const d = Math.hypot(dx, dy);
      const minSpace = isBase
        ? s.body.radius + other.body.radius + 110
        : (s.body.radius + other.body.radius) * 2.4 + 65;
      if (d > 1 && d < minSpace) {
        const weight = ((minSpace - d) / minSpace) * (isBase ? 1.85 : 1.0);
        sepX += (dx / d) * weight;
        sepY += (dy / d) * weight;
      }
    }
    return { x: sepX, y: sepY };
  }

  /** Detect hostile armed Drift Mines obstructing the AI's flight path. */
  function findMineHazard(ship, projectiles, out) {
    if (!projectiles || projectiles.length === 0) return null;
    const s = ship;
    const sx = s.body.x;
    const sy = s.body.y;
    const sRad = s.body.radius;
    const maxR = 260 + sRad;
    const maxRSq = maxR * maxR;
    const projX = sx + s.body.vx * 0.85;
    const projY = sy + s.body.vy * 0.85;
    const pathR = 82 + sRad;
    const pathRSq = pathR * pathR;
    let bestP = null;
    let bestScore = Infinity;
    let bestDx = 0;
    let bestDy = 0;

    for (let i = 0; i < projectiles.length; i++) {
      const p = projectiles[i];
      if (!p.alive || !p.isMine) continue;
      const dx = p.x - sx;
      const dy = p.y - sy;
      const dSq = dx * dx + dy * dy;
      if (dSq > maxRSq) continue;
      if (!HB.Targeting.isHostileTeam(s.team, p.team, s._diplomacy)) continue;
      const d = Math.sqrt(dSq);

      const pathDistSq = HB.Math.pointToSegmentDistSq(p.x, p.y, sx, sy, projX, projY);
      if (d <= 145 + sRad || pathDistSq <= pathRSq) {
        if (d < bestScore) {
          bestScore = d;
          bestP = p;
          bestDx = dx;
          bestDy = dy;
        }
      }
    }
    if (!bestP) return null;
    const res = out || { projectile: null, distance: 0, threatAngle: 0 };
    res.projectile = bestP;
    res.distance = bestScore;
    res.threatAngle = Math.atan2(bestDy, bestDx);
    return res;
  }

  /** Scan for incoming hostile projectiles likely to strike soon. */
  function findIncomingThreat(ship, projectiles, defendShip, out) {
    if (!projectiles || projectiles.length === 0) return null;
    const s = ship;
    const sx = s.body.x;
    const sy = s.body.y;
    const svx = s.body.vx || 0;
    const svy = s.body.vy || 0;
    const sRad = s.body.radius || 22;
    const hasDefend = Boolean(defendShip && defendShip.alive && defendShip.body);
    const defX = hasDefend ? defendShip.body.x : 0;
    const defY = hasDefend ? defendShip.body.y : 0;
    const baseThreatR = s.def.hasShield !== false ? s.def.shieldRadius : sRad + 10;
    let bestP = null;
    let bestDist = 0;
    let bestDx = 0;
    let bestDy = 0;
    let minTimeToHit = 1.05;

    for (let i = 0; i < projectiles.length; i++) {
      const p = projectiles[i];
      if (!p.alive || p.isMine || p.team === s.team) continue;
      const pdx = p.x - sx;
      const pdy = p.y - sy;
      const dSq = pdx * pdx + pdy * pdy;
      // Fast coarse cull: nothing beyond 2200u can hit within 1.05s
      if (dSq > 4840000) continue;
      if (!HB.Targeting.isHostileTeam(s.team, p.team, s._diplomacy)) continue;

      if (p.isInterceptable()) {
        const nearSelfMax = 390 + sRad;
        let near = dSq < nearSelfMax * nearSelfMax;
        if (!near && hasDefend && dSq < 384400) {
          const defPad =
            (defendShip.def && defendShip.def.shieldRadius) || (defendShip.body && defendShip.body.radius) || 220;
          const defMax = defPad + 240;
          const ddx = p.x - defX;
          const ddy = p.y - defY;
          near = ddx * ddx + ddy * ddy < defMax * defMax;
        }
        if (near) {
          const d = Math.sqrt(dSq);
          const estTime = d / Math.max(p.weapon.maxProjectileSpeed || 380, 200);
          if (estTime < minTimeToHit) {
            minTimeToHit = estTime;
            bestP = p;
            bestDist = d;
            bestDx = pdx;
            bestDy = pdy;
          }
          continue;
        }
      }

      const rvx = p.vx - svx;
      const rvy = p.vy - svy;
      const relSpeedSq = rvx * rvx + rvy * rvy;
      if (relSpeedSq < 100) continue;

      const tClosest = (-pdx * rvx - pdy * rvy) / relSpeedSq;
      if (tClosest < 0.02 || tClosest > minTimeToHit) continue;

      const missX = pdx + rvx * tClosest;
      const missY = pdy + rvy * tClosest;
      const cat = p.weapon.category;
      const threatRadius = baseThreatR + p.radius + (cat === 'orb' || cat === 'vortex' ? 42 : 22);
      if (missX * missX + missY * missY <= threatRadius * threatRadius) {
        minTimeToHit = tClosest;
        bestP = p;
        bestDist = Math.sqrt(dSq);
        bestDx = pdx;
        bestDy = pdy;
      }
    }

    if (!bestP) return null;
    const res = out || { projectile: null, timeToHit: 0, distance: 0, threatAngle: 0 };
    res.projectile = bestP;
    res.timeToHit = minTimeToHit;
    res.distance = bestDist;
    res.threatAngle = Math.atan2(bestDy, bestDx);
    return res;
  }

  /** Count non-freighter living hostiles within a given radius of ship. */
  function countNearbyHostiles(ship, allShips, radius) {
    let count = 0;
    if (!Array.isArray(allShips)) return 0;
    for (let i = 0; i < allShips.length; i++) {
      const sh = allShips[i];
      if (!sh || !sh.alive || sh === ship) continue;
      if (!HB.Targeting.isHostileTeam(ship.team, sh.team, ship._diplomacy)) continue;
      if (sh.isFreighter) continue;
      if (HB.Math.dist(ship.body.x, ship.body.y, sh.body.x, sh.body.y) <= radius) {
        count++;
      }
    }
    return count;
  }

  /** True if any hostile homing projectile is within `radius` of ship. */
  function hasInboundHomingInRadius(ship, projectiles, radius) {
    if (!Array.isArray(projectiles)) return false;
    for (let i = 0; i < projectiles.length; i++) {
      const pr = projectiles[i];
      if (
        !pr ||
        !pr.alive ||
        !HB.Targeting.isHostileTeam(ship.team, pr.team, ship._diplomacy) ||
        !pr.weapon ||
        !(pr.weapon.homingTurnRate > 0)
      ) {
        continue;
      }
      if (HB.Math.dist(ship.body.x, ship.body.y, pr.x, pr.y) <= radius) {
        return true;
      }
    }
    return false;
  }

  /** Scan surrounding ships and projectiles for Cloak Field activation conditions. */
  function scanCloakThreats(ship, distance, allShips, projectiles) {
    const s = ship;
    let nearestHostileDist = distance;
    let closeHostiles = 0;
    let ecmThreat = false;
    if (Array.isArray(allShips)) {
      for (let hi = 0; hi < allShips.length; hi++) {
        const h = allShips[hi];
        if (!h || !h.alive || h === s) continue;
        if (!HB.Targeting.isHostileTeam(s.team, h.team, s._diplomacy)) continue;
        const hd = HB.Math.dist(s.body.x, s.body.y, h.body.x, h.body.y);
        if (hd < nearestHostileDist) nearestHostileDist = hd;
        if (hd <= 640) closeHostiles++;
        if (
          hd <= 840 &&
          Array.isArray(h.weapons) &&
          h.weapons.some((hw) => hw && hw.def && hw.def.isEcm && !hw.offline)
        ) {
          ecmThreat = true;
        }
      }
    }

    let inboundHoming = false;
    let inboundHeavyHoming = false;
    let inboundDirect = false;
    if (Array.isArray(projectiles)) {
      for (let pi = 0; pi < projectiles.length; pi++) {
        const pr = projectiles[pi];
        if (!pr || !pr.alive || !HB.Targeting.isHostileTeam(s.team, pr.team, s._diplomacy) || !pr.weapon) {
          continue;
        }
        const pdx = s.body.x - pr.x;
        const pdy = s.body.y - pr.y;
        const pd = Math.hypot(pdx, pdy);
        if (pr.weapon.homingTurnRate > 0) {
          if (pd <= 440) {
            inboundHoming = true;
            if ((pr.weapon.damage || 0) >= 45) inboundHeavyHoming = true;
          }
        } else if (pd <= 290) {
          const pspd = Math.hypot(pr.vx || 0, pr.vy || 0);
          if (pspd > 40) {
            const closing = ((pr.vx || 0) * pdx + (pr.vy || 0) * pdy) / Math.max(1, pd * pspd);
            if (closing > 0.72) inboundDirect = true;
          }
        }
      }
    }

    return {
      nearestHostileDist,
      closeHostiles,
      ecmThreat,
      inboundHoming,
      inboundHeavyHoming,
      inboundDirect
    };
  }

  /** Scan target's rotating turrets for active charges or beams aimed near us. */
  function scanTargetTurretThreats(target, distance, angleFromTargetToUs, out) {
    let targetChargingAtUs = false;
    let targetBeamingUs = false;
    if (target && target.weapons && target.weapons.length > 0) {
      for (let i = 0; i < target.weapons.length; i++) {
        const tw = target.weapons[i];
        if (!tw || tw.offline) continue;
        const aimDiff = Math.abs(HB.Math.angleDelta(tw.worldAimAngle, angleFromTargetToUs));
        if (tw.charge && aimDiff < 0.68) targetChargingAtUs = true;
        if (tw.beamActive && distance < (tw.def.range || 520) + 50 && aimDiff < 0.34) {
          targetBeamingUs = true;
        }
      }
    }
    if (out) {
      out.targetChargingAtUs = targetChargingAtUs;
      out.targetBeamingUs = targetBeamingUs;
      return out;
    }
    return { targetChargingAtUs, targetBeamingUs };
  }

  /** Create pre-allocated per-controller anti-kite / anti-backpedal / anti-spin EMA state (zero hot-path alloc). */
  function createKiteState() {
    return {
      targetId: null,
      emaOutSpd: 0,
      emaFacingCos: 0,
      emaSpinRate: 0,
      targetOutSpd: 0,
      enemyFacingRel: Math.PI,
      isBackpedaling: false,
      isKiting: false,
      isSpinning: false,
      kiteConfidence: 0
    };
  }

  /**
   * Update 0.42s EMA anti-kite / anti-backpedal telemetry and 0.65s EMA spin-rate telemetry in-place.
   * - isBackpedaling: target moving away (emaOutSpd > 24) while facing toward us (emaFacingCos > 0.72)
   * - isKiting: target pulling away near/beyond preferredRange
   * - isSpinning: sustained continuous rotation (emaSpinRate > 0.85 rad/s), ignoring brief 180-deg turns
   */
  function updateKiteTelemetry(state, dt, ship, target, preferredRange) {
    if (!state) return null;
    if (!ship || !ship.body || !target || !target.alive || !target.body) {
      state.targetId = null;
      state.emaOutSpd = 0;
      state.emaFacingCos = 0;
      state.emaSpinRate = 0;
      state.targetOutSpd = 0;
      state.enemyFacingRel = Math.PI;
      state.isBackpedaling = false;
      state.isKiting = false;
      state.isSpinning = false;
      state.kiteConfidence = 0;
      return state;
    }

    const tid = target.id !== undefined ? target.id : target;
    if (state.targetId !== tid) {
      state.targetId = tid;
      state.emaOutSpd = 0;
      state.emaFacingCos = 0;
      state.emaSpinRate = 0;
      state.kiteConfidence = 0;
    }

    const dx = target.body.x - ship.body.x;
    const dy = target.body.y - ship.body.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const invD = 1 / dist;
    const rX = dx * invD;
    const rY = dy * invD;

    const targetOutSpd = (target.body.vx || 0) * rX + (target.body.vy || 0) * rY;
    const angleFromTargetToUs = Math.atan2(-dy, -dx);
    const enemyFacingRel = HB.Math.angleDelta(target.body.angle, angleFromTargetToUs);
    const facingCos = Math.cos(enemyFacingRel);
    const spinRate = Math.abs(target.body.angularVelocity || 0);

    const alpha = dt > 0 ? 1 - Math.exp(-dt / 0.42) : 1;
    const spinAlpha = dt > 0 ? 1 - Math.exp(-dt / 0.65) : 1;
    state.emaOutSpd += (targetOutSpd - state.emaOutSpd) * alpha;
    state.emaFacingCos += (facingCos - state.emaFacingCos) * alpha;
    state.emaSpinRate += (spinRate - state.emaSpinRate) * spinAlpha;
    state.targetOutSpd = targetOutSpd;
    state.enemyFacingRel = enemyFacingRel;

    const pref = preferredRange > 0 ? preferredRange : 420;
    const isAgile = Boolean(target.def && (target.def.shipClass === 'Fighter' || target.def.shipClass === 'Bomber'));
    const isSpinning = !isAgile && state.emaSpinRate > 0.55;
    const tgtSpinning = isSpinning || spinRate > 0.72;
    const isBackpedaling = Boolean(!tgtSpinning && state.emaOutSpd > 24 && state.emaFacingCos > 0.72);
    const isKiting = Boolean(
      isBackpedaling ||
        (!tgtSpinning && state.emaOutSpd > 46 && dist > pref * 0.92) ||
        (!tgtSpinning && state.emaOutSpd > 22 && dist > pref * 1.24)
    );
    const rawConf =
      isBackpedaling || isKiting ? HB.Math.clamp((state.emaOutSpd - 16) / 150, 0.25, 1.0) : 0;
    state.kiteConfidence += (rawConf - state.kiteConfidence) * alpha;
    state.isBackpedaling = isBackpedaling;
    state.isKiting = isKiting;
    state.isSpinning = isSpinning;
    return state;
  }

  HB.AI.Sensors = {
    getOwnMineStats,
    getConvoyCentroid,
    isAlliedCombatShip,
    isCapitalTarget,
    computeFollowFormationAnchor,
    computeEscortContext,
    acquireTarget,
    computeObstacleAvoidance,
    computePlanetSafety,
    hasClearLOS,
    computeAllySeparation,
    findMineHazard,
    findIncomingThreat,
    countNearbyHostiles,
    hasInboundHomingInRadius,
    scanCloakThreats,
    scanTargetTurretThreats,
    createKiteState,
    updateKiteTelemetry
  };
})(window);
