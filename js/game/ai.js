(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  const AI_SKILL_PROFILES = {
    rookie: {
      id: 'rookie',
      label: 'ROOKIE',
      aimErrorRad: 0.28,
      leadFactor: 0.35,
      shieldWindow: 0.20,
      shieldMinEnergyRatio: 0.45,
      boostThreshold: 0.92,
      fireCooldownSlack: 0.62,
      dodgeOrbs: false,
      interceptMissiles: false,
      turnGain: 2.0,
      weaponSmartWeight: 0.4
    },
    veteran: {
      id: 'veteran',
      label: 'VETERAN',
      aimErrorRad: 0.06,
      leadFactor: 0.88,
      shieldWindow: 0.34,
      shieldMinEnergyRatio: 0.24,
      boostThreshold: 0.72,
      fireCooldownSlack: 0.16,
      dodgeOrbs: true,
      interceptMissiles: true,
      turnGain: 3.1,
      weaponSmartWeight: 1.0
    },
    ace: {
      id: 'ace',
      label: 'ACE',
      aimErrorRad: 0.0,
      leadFactor: 1.0,
      shieldWindow: 0.28, // Split-second reactive parries maximize fire uptime & Unified Reactor economy
      shieldMinEnergyRatio: 0.26,
      boostThreshold: 0.76,
      fireCooldownSlack: 0.0,
      dodgeOrbs: true,
      interceptMissiles: true,
      turnGain: 3.9,
      weaponSmartWeight: 1.45
    }
  };

  /**
   * Generalized Tactical Warship AI (Phase 3A–4: Fighters, Wingmen, Corvettes & Frigates).
   * - Supports 3 Pilot Skill Tiers: ROOKIE, VETERAN (default), and ACE.
   * - Operates for any team ('enemy' or allied 'player' wingmen) across multi-ship battles.
   * - Handles weapon archetypes intelligently (drift_mine kiting, siphon_tether shield-down close-in,
   *   channeled_laser beam commitment, broadside Frigate obliquing, and AUTO PD turrets).
   * - Respects strict 1.5x / 0.75x Shield vs. Hull law and planetary orbital flight safety.
   */
  class FighterAI {
    constructor(ship, options) {
      const opts = options || {};
      this.ship = ship;
      this.role = opts.role || 'skirmish'; // 'skirmish' | 'escort' | 'raider'
      const diffKey = opts.difficulty && AI_SKILL_PROFILES[opts.difficulty] ? opts.difficulty : 'veteran';
      this.difficulty = diffKey;
      this.skill = AI_SKILL_PROFILES[diffKey];
      this.isNeural = false;
      this.state = 'APPROACH';
      this.orbitDir = Math.random() < 0.5 ? 1 : -1;
      this.orbitSwapTimer = HB.Math.randRange(3.2, 5.8);
      this.broadsideSide = Math.random() < 0.5 ? -1 : 1;
      this.broadsideSwapTimer = HB.Math.randRange(7.0, 12.0);
      this.shieldHoldTimer = 0;
      this.aimNoisePhase = Math.random() * Math.PI * 2;
      this.fireDelayTimer = 0;
      this.currentTarget = null;
    }

    _hasWeapon(weaponId) {
      for (let i = 0; i < this.ship.weapons.length; i++) {
        if (this.ship.weapons[i].weaponId === weaponId) return true;
      }
      return false;
    }

    _findSlotByPredicate(predicate) {
      for (let i = 0; i < this.ship.weapons.length; i++) {
        if (predicate(this.ship.weapons[i])) return i;
      }
      return -1;
    }

    _isSlotReady(index, energyBuffer) {
      if (index < 0 || index >= this.ship.weapons.length) return false;
      if (this.fireDelayTimer > 0) return false;
      const slot = this.ship.weapons[index];
      const w = slot.def;
      if (w.fireMode === 'beam' || w.fireMode === 'tether') {
        const active = w.fireMode === 'beam' ? slot.beamActive : slot.tetherActive;
        if (active) {
          return this.ship.energy > Math.max(10, energyBuffer || 10);
        }
        return slot.cooldownTimer <= 0.05 && this.ship.energy >= Math.max(22, (energyBuffer || 12) + 10);
      }
      if (w.fireMode === 'rotary') {
        return this.ship.energy >= w.energyCost + (energyBuffer || 10);
      }
      return slot.cooldownTimer <= 0.05 && this.ship.energy >= w.energyCost + (energyBuffer || 12);
    }

    /** Count active Drift Mines currently owned by this ship and locate oldest mine */
    _getOwnMineStats(projectiles) {
      let count = 0;
      let oldest = null;
      for (let i = 0; i < projectiles.length; i++) {
        const p = projectiles[i];
        if (p.alive && p.isMine && p.owner === this.ship) {
          count++;
          if (!oldest) oldest = p;
        }
      }
      return { count, oldest };
    }

    /** Compute centroid of living Freighters in an active Convoy mission */
    _getConvoyCentroid(convoy) {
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

    /** True when this AI controls a friendly combat escort/wingman obeying player fleet orders */
    _isAlliedCombatShip(fleetCtx) {
      return Boolean(
        fleetCtx &&
          fleetCtx.player &&
          fleetCtx.player.alive &&
          !this.ship.isPlayer &&
          !this.ship.isFreighter &&
          this.ship.team === fleetCtx.player.team
      );
    }

    /** Compute a staggered protective formation anchor around the player ship (~250-330m) */
    _computeFollowFormationAnchor(player, allShips) {
      const s = this.ship;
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
        s.def.shipClass === 'Frigate' ? 320 : s.def.shipClass === 'Corvette' ? 280 : 250;
      const sideSign = slotIdx % 2 === 0 ? -1 : 1;
      const tier = Math.floor(slotIdx / 2);
      const fanOffset =
        totalAllies === 1
          ? Math.PI * 0.72 * this.orbitDir
          : sideSign * (Math.PI * 0.56 + tier * 0.42);
      const anchorAng = HB.Math.normalizeAngle(player.body.angle + fanOffset);
      const radius = baseRad + tier * 42 + player.body.radius * 0.45;
      return {
        x: player.body.x + Math.cos(anchorAng) * radius,
        y: player.body.y + Math.sin(anchorAng) * radius
      };
    }

    /** Pick best living opposing ship from multi-ship array (role-aware & Fleet Order-aware) */
    _acquireTarget(shipsOrTarget, convoy, fleetCtx) {
      if (!shipsOrTarget) return null;
      if (!Array.isArray(shipsOrTarget)) {
        return shipsOrTarget.alive ? shipsOrTarget : null;
      }
      const s = this.ship;
      const isAllied = this._isAlliedCombatShip(fleetCtx);
      const order = isAllied ? fleetCtx.fleetOrder || 'engage' : 'engage';

      // [3] FOCUS TARGET: Allied combat ships lock onto the player's manually locked hostile
      if (
        isAllied &&
        order === 'focus' &&
        fleetCtx.lockedTarget &&
        fleetCtx.lockedTarget.alive &&
        fleetCtx.lockedTarget.team !== s.team
      ) {
        this.currentTarget = fleetCtx.lockedTarget;
        return fleetCtx.lockedTarget;
      }

      const convoyCenter = this.role === 'escort' ? this._getConvoyCentroid(convoy) : null;
      const siegeBastion =
        fleetCtx && fleetCtx.siegeBastion && fleetCtx.siegeBastion.alive
          ? fleetCtx.siegeBastion
          : null;
      const followPlayer = isAllied && order === 'follow' ? fleetCtx.player : null;
      let best = null;
      let bestScore = Infinity;
      for (let i = 0; i < shipsOrTarget.length; i++) {
        const cand = shipsOrTarget[i];
        if (!cand || !cand.alive || cand.team === s.team) continue;
        // Skip neutral orbital bases, but DO allow targeting faction-owned Siege Bastions!
        if (cand.isOrbitalBase && !cand.isSiegeBastion) continue;
        let score = HB.Math.dist(s.body.x, s.body.y, cand.body.x, cand.body.y);
        if (followPlayer) {
          // Follow mode prioritizes threats closest to the player ship
          const distToPlayer = HB.Math.dist(
            followPlayer.body.x,
            followPlayer.body.y,
            cand.body.x,
            cand.body.y
          );
          score = score * 0.45 + distToPlayer * 0.65;
        } else if (this.role === 'siege_attacker' && cand.isSiegeBastion) {
          // Siege attackers actively push in and assault the enemy Fortress Bastion
          score *= 0.68;
        } else if (this.role === 'siege_defender' && siegeBastion) {
          // Siege defenders prioritize attackers closest to their Fortress Bastion
          const distToBastion = HB.Math.dist(
            siegeBastion.body.x,
            siegeBastion.body.y,
            cand.body.x,
            cand.body.y
          );
          score = score * 0.48 + distToBastion * 0.58;
        } else if (this.role === 'raider' && cand.isFreighter) {
          // Raiders prioritize hunting the Convoy Freighters while still engaging nearby escorts
          score *= 0.78;
        } else if (this.role === 'escort' && convoyCenter) {
          // Escorts prioritize Raiders threatening the Convoy
          const distToConvoy = HB.Math.dist(convoyCenter.x, convoyCenter.y, cand.body.x, cand.body.y);
          score = score * 0.55 + distToConvoy * 0.55;
        }
        // Slight stickiness toward current target to prevent jittery target switching
        if (cand === this.currentTarget) score *= 0.86;
        if (score < bestScore) {
          bestScore = score;
          best = cand;
        }
      }
      this.currentTarget = best;
      return best;
    }

    /** Smooth obstacle avoidance steering vector around asteroids & Starbase hull */
    _computeObstacleAvoidance(asteroids, starbase) {
      const s = this.ship;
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
          const urgency = dist < safeR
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
          evalObstacle(ast.body.x, ast.body.y, ast.radius);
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
    _computePlanetSafety(planets) {
      if (!planets || planets.length === 0) {
        return { active: false, climbAngle: 0, urgency: 0, forceBoost: false, emergency: false };
      }
      const s = this.ship;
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
        const gLocal = (pl.gravityConstant * pl.mass) / Math.max(dist * dist, pl.radius * pl.radius * 0.25);

        // Look-ahead altitude accounting for current inward velocity & gravitational acceleration
        const lookTime = s.def.shipClass === 'Frigate' ? 1.55 : s.def.shipClass === 'Corvette' ? 1.25 : 1.0;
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

    /** Check whether line-of-sight to target is clear of both asteroids AND planetary horizon */
    _hasClearLOS(target, asteroids, planets) {
      if (!target) return true;
      if (
        planets &&
        planets.length > 0 &&
        HB.PlanetUtils &&
        HB.PlanetUtils.segmentBlockedByPlanet &&
        HB.PlanetUtils.segmentBlockedByPlanet(
          this.ship.body.x,
          this.ship.body.y,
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
        this.ship.body.x,
        this.ship.body.y,
        target.body.x,
        target.body.y,
        asteroids,
        -4
      );
    }

    /** Gentle repulsion vector away from nearby same-team allies & neutral orbital base hulls */
    _computeAllySeparation(allShips) {
      if (!Array.isArray(allShips) || allShips.length <= 2) return { x: 0, y: 0 };
      const s = this.ship;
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

    /** Pick best manual slot for intercepting incoming Swarm Missile or Drift Mine */
    _findBestInterceptSlot(threatDist) {
      const priority = [
        { id: 'repulsor_cone', maxRange: 425, buffer: 14 },
        { id: 'shrapnel_cone', maxRange: 315, buffer: 10 },
        { id: 'multi_arc_cannon', maxRange: 430, buffer: 12 },
        { id: 'flak_cannon', maxRange: 700, buffer: 12 },
        { id: 'ballistic_stream', maxRange: 440, buffer: 8 },
        { id: 'channeled_laser', maxRange: 620, buffer: 14 },
        { id: 'plasma_cannon', maxRange: 420, buffer: 10 }
      ];

      for (let p = 0; p < priority.length; p++) {
        const spec = priority[p];
        if (threatDist > spec.maxRange) continue;
        const idx = this._findSlotByPredicate(
          (sl) => sl.weaponId === spec.id && sl.controlGroup !== 'auto'
        );
        if (idx >= 0 && this._isSlotReady(idx, spec.buffer)) {
          return idx;
        }
      }
      return -1;
    }

    /** Compute ideal engagement distance from the ship's non-auto weapons & hull class */
    _getPreferredRange() {
      const s = this.ship;
      const isFrigate = s.def.shipClass === 'Frigate';
      const isCorvette = s.def.shipClass === 'Corvette';
      const isWarship = isFrigate || isCorvette;
      let sum = 0;
      let count = 0;
      for (let i = 0; i < s.weapons.length; i++) {
        const sl = s.weapons[i];
        if (isWarship && sl.controlGroup === 'auto') continue;
        const id = sl.weaponId;
        if (id === 'shrapnel_cone') sum += 235;
        else if (id === 'siphon_tether') sum += 325;
        else if (id === 'repulsor_cone') sum += 340;
        else if (id === 'drift_mine') sum += 520; // Layer 3 proven: kiting at ~480-640m quadruples mine value
        else if (id === 'ballistic_stream') sum += 365;
        else if (id === 'dumbfire_rocket') sum += 380;
        else if (id === 'multi_arc_cannon') sum += 410;
        else if (id === 'energy_orb') sum += 430;
        else if (id === 'plasma_cannon') sum += 460;
        else if (id === 'swarm_missile') sum += 470;
        else if (id === 'heavy_rotary') sum += 480;
        else if (id === 'channeled_laser') sum += 500;
        else if (id === 'gravity_vortex') sum += 510;
        else if (id === 'flak_cannon') sum += 530;
        else if (id === 'plasma_mortar') sum += 560;
        else if (id === 'mlrs_barrage') sum += 580;
        else if (id === 'siege_torpedo') sum += 620;
        else if (id === 'particle_lance') sum += 680;
        else if (id === 'railgun') sum += 700;
        else sum += 460;
        count++;
      }
      const base = count > 0 ? sum / count : 460;
      if (isFrigate) return HB.Math.clamp(base, 390, 620);
      return isCorvette ? Math.max(300, base) : base;
    }

    /** Detect hostile armed Drift Mines obstructing the AI's flight path */
    _findMineHazard(projectiles) {
      const s = this.ship;
      const projX = s.body.x + s.body.vx * 0.85;
      const projY = s.body.y + s.body.vy * 0.85;
      let bestMine = null;
      let bestScore = Infinity;

      for (let i = 0; i < projectiles.length; i++) {
        const p = projectiles[i];
        if (!p.alive || p.team === s.team || !p.isMine) continue;
        const d = HB.Math.dist(s.body.x, s.body.y, p.x, p.y);
        if (d > 260 + s.body.radius) continue;

        const pathDistSq = HB.Math.pointToSegmentDistSq(
          p.x,
          p.y,
          s.body.x,
          s.body.y,
          projX,
          projY
        );
        const nearPath = pathDistSq <= (82 + s.body.radius) * (82 + s.body.radius);
        if (d <= 145 + s.body.radius || nearPath) {
          if (d < bestScore) {
            bestScore = d;
            bestMine = {
              projectile: p,
              distance: d,
              threatAngle: Math.atan2(p.y - s.body.y, p.x - s.body.x)
            };
          }
        }
      }
      return bestMine;
    }

    /** Scan for incoming hostile projectiles likely to strike soon */
    _findIncomingThreat(projectiles) {
      const s = this.ship;
      let mostUrgent = null;
      let minTimeToHit = 1.05;

      for (let i = 0; i < projectiles.length; i++) {
        const p = projectiles[i];
        if (!p.alive || p.team === s.team) continue;
        if (p.isMine) continue;

        const d = HB.Math.dist(s.body.x, s.body.y, p.x, p.y);

        if (p.isInterceptable() && d < 390 + s.body.radius) {
          const estTime = d / Math.max(p.weapon.maxProjectileSpeed || 380, 200);
          if (estTime < minTimeToHit) {
            minTimeToHit = estTime;
            mostUrgent = {
              projectile: p,
              timeToHit: estTime,
              distance: d,
              threatAngle: Math.atan2(p.y - s.body.y, p.x - s.body.x)
            };
          }
          continue;
        }

        const rx = s.body.x - p.x;
        const ry = s.body.y - p.y;
        const rvx = p.vx - s.body.vx;
        const rvy = p.vy - s.body.vy;
        const relSpeedSq = rvx * rvx + rvy * rvy;
        if (relSpeedSq < 100) continue;

        const tClosest = (rx * rvx + ry * rvy) / relSpeedSq;
        if (tClosest < 0.02 || tClosest > minTimeToHit) continue;

        const closestX = p.x + rvx * tClosest;
        const closestY = p.y + rvy * tClosest;
        const missDist = HB.Math.dist(s.body.x, s.body.y, closestX, closestY);

        const baseThreatR = s.def.hasShield !== false ? s.def.shieldRadius : s.body.radius + 10;
        const threatRadius =
          baseThreatR + p.radius + (p.weapon.category === 'orb' || p.weapon.category === 'vortex' ? 42 : 22);
        if (missDist <= threatRadius) {
          minTimeToHit = tClosest;
          mostUrgent = {
            projectile: p,
            timeToHit: tClosest,
            distance: d,
            threatAngle: Math.atan2(p.y - s.body.y, p.x - s.body.x)
          };
        }
      }

      return mostUrgent;
    }

    _computeLeadPoint(target, projectileSpeed) {
      const s = this.ship;
      const dx = target.body.x - s.body.x;
      const dy = target.body.y - s.body.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const effSpeed = Math.max(projectileSpeed, 220);
      const leadScale = this.skill ? this.skill.leadFactor : 1.0;
      const timeToTarget = HB.Math.clamp(distance / effSpeed, 0, 1.5) * leadScale;
      return {
        x: target.body.x + (target.body.vx - s.body.vx * 0.25) * timeToTarget,
        y: target.body.y + (target.body.vy - s.body.vy * 0.25) * timeToTarget
      };
    }

    _computeLeadAngle(target, projectileSpeed) {
      const pt = this._computeLeadPoint(target, projectileSpeed);
      let ang = Math.atan2(pt.y - this.ship.body.y, pt.x - this.ship.body.x);
      if (this.skill && this.skill.aimErrorRad > 0) {
        ang = HB.Math.normalizeAngle(ang + Math.sin(this.aimNoisePhase) * this.skill.aimErrorRad);
      }
      return ang;
    }

    _steerToward(desiredAngle) {
      const s = this.ship;
      const delta = HB.Math.angleDelta(s.body.angle, desiredAngle);
      const gain = this.skill ? this.skill.turnGain : 3.2;
      const desiredTurn = delta * gain - s.body.angularVelocity * 0.42;
      return HB.Math.clamp(desiredTurn, -1, 1);
    }

    _shouldDropMine(mineSlotIdx, distance, target, projectiles) {
      if (mineSlotIdx < 0) return false;
      const s = this.ship;
      if (!this._isSlotReady(mineSlotIdx, 18)) return false;

      const maxMines = s.weapons[mineSlotIdx].def.maxActiveMines || 3;
      const ownMines = this._getOwnMineStats(projectiles);
      const canRecycleOldest =
        ownMines.oldest &&
        HB.Math.dist(ownMines.oldest.x, ownMines.oldest.y, target.body.x, target.body.y) > 460;

      if (ownMines.count >= maxMines && !canRecycleOldest) {
        return false;
      }

      if (distance < 85 || distance > 460) return false;

      for (let i = 0; i < projectiles.length; i++) {
        const p = projectiles[i];
        if (p.alive && p.isMine && p.owner === s) {
          if (HB.Math.dist(s.body.x, s.body.y, p.x, p.y) < 115) {
            return false;
          }
        }
      }

      const angleFromTargetToUs = Math.atan2(s.body.y - target.body.y, s.body.x - target.body.x);
      const targetChasingUs =
        Math.abs(HB.Math.angleDelta(target.body.angle, angleFromTargetToUs)) < 0.78;
      const weArePullingAway =
        Math.abs(HB.Math.angleDelta(s.body.angle, angleFromTargetToUs)) < 1.2;

      return (targetChasingUs && distance <= 450) || (weArePullingAway && distance <= 390) || distance < 245;
    }

    _pickBestSlot(distance, targetExposedArc, target, projectiles) {
      const s = this.ship;
      let bestIdx = 0;
      let bestScore = -999;

      const hittingFrontShield = target.shieldActive && targetExposedArc === 'FRONT';
      const bypassingShieldArc = targetExposedArc !== 'FRONT';
      const ownMines = this._getOwnMineStats(projectiles);
      const smartW = this.skill ? this.skill.weaponSmartWeight : 1.0;

      for (let i = 0; i < s.weapons.length; i++) {
        const slot = s.weapons[i];
        if (slot.controlGroup === 'auto') continue;
        const w = slot.def;
        let score = 0;

        if (w.id === 'plasma_cannon') score = distance <= 820 ? 54 : 22;
        else if (w.id === 'repulsor_cone') {
          score = distance <= 435 ? 86 : 6;
          if (hittingFrontShield && distance <= 435) score += 14 * smartW;
        } else if (w.id === 'channeled_laser') {
          score = distance <= 650 ? (slot.beamActive ? 94 : 78) : 10;
        } else if (w.id === 'siphon_tether') {
          score = distance <= 430 ? (hittingFrontShield ? 104 : 64) : 10;
        } else if (w.id === 'gravity_vortex') {
          score = distance >= 120 && distance <= 820 ? 82 : 20;
        } else if (w.id === 'flak_cannon') {
          score = distance <= 840 ? 76 : 18;
        } else if (w.id === 'energy_orb') {
          score = distance >= 140 && distance <= 780 ? 72 : 20;
        } else if (w.id === 'multi_arc_cannon') {
          score = distance <= 430 ? 80 : 8;
        } else if (w.id === 'ballistic_stream') {
          score = distance <= 560 ? 64 : 16;
        } else if (w.id === 'shrapnel_cone') {
          score = distance <= 325 ? 86 : 8;
        } else if (w.id === 'dumbfire_rocket') {
          score = distance > 150 && distance < 700 ? 58 : 16;
          if (bypassingShieldArc) score += 18 * smartW;
        } else if (w.id === 'swarm_missile') {
          score = distance > 240 && distance < 980 ? 68 : 22;
          if (hittingFrontShield) score += 16 * smartW;
        } else if (w.id === 'drift_mine') {
          const underCap = ownMines.count < (w.maxActiveMines || 3);
          score = distance <= 440 && underCap ? 52 : 6;
        } else if (w.id === 'railgun') {
          score = distance > 260 && distance < 1350 ? 78 : 20;
        }

        if (w.damageType === 'energy') {
          if (hittingFrontShield) score += 34 * smartW;
          else if (bypassingShieldArc) score -= 6 * smartW;
        } else if (w.id !== 'swarm_missile' && w.id !== 'drift_mine') {
          if (hittingFrontShield) score -= 24 * smartW;
          else score += 28 * smartW;
        }

        if (w.fireMode === 'beam' || w.fireMode === 'tether') {
          const active = w.fireMode === 'beam' ? slot.beamActive : slot.tetherActive;
          if (!active && (slot.cooldownTimer > 0.1 || s.energy < 22)) score -= 65;
          else if (active && s.energy < 12) score -= 80;
        } else {
          if (slot.cooldownTimer > 0.18) score -= 52;
          if (s.energy < w.energyCost + 14) score -= 60;
        }

        if (score > bestScore) {
          bestScore = score;
          bestIdx = i;
        }
      }

      return bestIdx;
    }

    /** Specialized 6-mount Corvette AI: slews turrets onto target, lines up Medium bow weapons, manages Q-Shield */
    _updateCorvette(dt, target, allShips, projectiles, asteroids, convoy, planets, fleetCtx) {
      const s = this.ship;
      const dx = target.body.x - s.body.x;
      const dy = target.body.y - s.body.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const angleToTarget = Math.atan2(dy, dx);
      const preferredRange = this._getPreferredRange();
      const clearLOS = this._hasClearLOS(target, asteroids, planets);
      const starbase = convoy ? convoy.starbase : null;
      const planetSafe = this._computePlanetSafety(planets);
      const followPlayer =
        this._isAlliedCombatShip(fleetCtx) && fleetCtx.fleetOrder === 'follow'
          ? fleetCtx.player
          : null;

      // Aim all manual turrets smoothly at lead-predicted target position
      const turretLead = this._computeLeadPoint(target, 600);
      s.controls.aimWorldX = turretLead.x;
      s.controls.aimWorldY = turretLead.y;

      // Keep bow lined up while charging twin Railguns (unless emergency planet climb required!)
      if (s.isAnyCharging() && !planetSafe.emergency) {
        this.state = 'RAIL LOCK';
        const leadAngle = this._computeLeadAngle(target, 1180);
        s.controls.turn = this._steerToward(leadAngle);
        s.controls.thrust = 0.15;
        s.controls.boost = false;
        s.controls.shield = false;
        s.controls.firePrimary = false;
        s.controls.fireSecondary = false;
        return;
      }

      const threat = this._findIncomingThreat(projectiles);
      const shieldWin = this.skill ? this.skill.shieldWindow : 0.52;
      const boostThresh = this.skill ? this.skill.boostThreshold : 0.65;
      const canShield = s.energy > s.maxEnergy * (this.skill ? this.skill.shieldMinEnergyRatio : 0.2);

      // Determine primary bow weapon lead speed
      let primarySpeed = 690;
      let hasSiphonPrimary = false;
      for (let i = 0; i < s.weapons.length; i++) {
        const sl = s.weapons[i];
        if (sl.def.id === 'siphon_tether' && sl.controlGroup !== 'auto') hasSiphonPrimary = true;
        if (sl.controlGroup === 'primary') {
          if (sl.def.projectileSpeed > 0 && sl.def.projectileSpeed < 5000) {
            primarySpeed = sl.def.projectileSpeed;
          }
          break;
        }
      }
      const effPreferredRange =
        hasSiphonPrimary && target.shieldActive ? Math.min(preferredRange, 385) : preferredRange;

      const bowAimAngle = hasSiphonPrimary ? angleToTarget : this._computeLeadAngle(target, primarySpeed);
      let desiredAngle = bowAimAngle;
      let thrust = 0.45;
      let boost = false;
      let shield = false;
      let firePrimary = false;
      let fireSecondary = false;

      // Escort tether: [1] FOLLOW order holds formation near player (~240-380m) without chasing across the map
      const convoyCenter = !followPlayer && this.role === 'escort' ? this._getConvoyCentroid(convoy) : null;
      if (followPlayer) {
        this.state = 'FOLLOW';
        const distToPlayer = HB.Math.dist(s.body.x, s.body.y, followPlayer.body.x, followPlayer.body.y);
        const anchor = this._computeFollowFormationAnchor(followPlayer, allShips);
        const distToAnchor = HB.Math.dist(s.body.x, s.body.y, anchor.x, anchor.y);
        const angleToAnchor = Math.atan2(anchor.y - s.body.y, anchor.x - s.body.x);

        if (distToPlayer > 360 || distToAnchor > 175) {
          desiredAngle = angleToAnchor;
          thrust = distToAnchor > 220 ? 0.92 : 0.45;
          if (distToPlayer > 560 && s.energy > s.maxEnergy * 0.52) boost = true;
        } else if (distance <= 760) {
          desiredAngle = bowAimAngle;
          thrust = distToPlayer < 220 ? -0.25 : 0.2;
        } else {
          desiredAngle = followPlayer.body.angle;
          thrust = distToAnchor > 90 ? 0.35 : 0.12;
        }

        if (threat && canShield && threat.timeToHit < shieldWin && !threat.projectile.isInterceptable()) {
          const threatErr = Math.abs(HB.Math.angleDelta(s.body.angle, threat.threatAngle));
          if (threatErr <= s.def.frontArcHalfAngle * 0.92) {
            shield = true;
            this.shieldHoldTimer = 0.18;
          }
        } else if (this.shieldHoldTimer > 0 && canShield) {
          shield = true;
        }
      } else if (convoyCenter && distance > 1050) {
        this.state = 'ESCORT';
        const distToConvoy = HB.Math.dist(s.body.x, s.body.y, convoyCenter.x, convoyCenter.y);
        const angleToConvoy = Math.atan2(convoyCenter.y - s.body.y, convoyCenter.x - s.body.x);
        desiredAngle = distToConvoy > 260 ? angleToConvoy : angleToConvoy + this.orbitDir * 0.7;
        thrust = distToConvoy > 300 ? 0.85 : 0.35;
      } else {
        // Energy management
        if (s.energy < s.maxEnergy * 0.18 && !s.isFiringBeam() && !s.isFiringTether()) {
          this.state = 'RECHARGE';
        } else if (this.state === 'RECHARGE' && s.energy > s.maxEnergy * 0.5) {
          this.state = 'ENGAGE';
        } else if (distance > effPreferredRange + 220) {
          this.state = 'APPROACH';
        } else if (this.state !== 'RECHARGE') {
          this.state = 'ENGAGE';
        }

        // Reactive Q-Shield against heavy incoming fire (dropped while siphoning, except imminent lethal parries!)
        const imminentLethalHit = Boolean(
          threat &&
            !threat.projectile.isInterceptable() &&
            threat.timeToHit < 0.24 &&
            (threat.projectile.weapon.damage || 0) >= 12
        );
        const activeSiphonLeech =
          hasSiphonPrimary &&
          target.shieldActive &&
          distance <= 510 &&
          s.energy < s.maxEnergy * 0.94 &&
          !imminentLethalHit;
        if (!activeSiphonLeech && threat && canShield && threat.timeToHit < shieldWin && !threat.projectile.isInterceptable()) {
          const threatErr = Math.abs(HB.Math.angleDelta(s.body.angle, threat.threatAngle));
          if (threatErr <= s.def.frontArcHalfAngle * 0.92) {
            shield = true;
            this.shieldHoldTimer = 0.18;
            this.state = 'DEFEND';
          }
        } else if (!activeSiphonLeech && this.shieldHoldTimer > 0 && canShield) {
          shield = true;
        }

        // Corvette deliberate standoff positioning (weighty warship maneuvering)
        if (this.state === 'RECHARGE') {
          desiredAngle = angleToTarget;
          thrust = distance < 340 ? -0.55 : 0.25;
        } else if (this.state === 'APPROACH') {
          desiredAngle = angleToTarget + this.orbitDir * 0.14;
          thrust = 1.0;
          if (distance > effPreferredRange + 300 && s.energy > s.maxEnergy * boostThresh) boost = true;
        } else {
          desiredAngle = bowAimAngle;
          if (distance < effPreferredRange * 0.62) {
            thrust = -0.45;
          } else if (distance > effPreferredRange * 1.12) {
            thrust = 0.85;
          } else {
            thrust = 0.35;
          }
        }
      }

      // Smooth obstacle avoidance steering around asteroids & Starbase
      const avoid = this._computeObstacleAvoidance(asteroids, starbase);
      const avoidMag = Math.hypot(avoid.x, avoid.y);
      if (avoidMag > 0.12) {
        const avoidAngle = Math.atan2(avoid.y, avoid.x);
        const blend = HB.Math.clamp(avoidMag * 0.62, 0.22, 0.88);
        desiredAngle = HB.Math.normalizeAngle(
          desiredAngle + HB.Math.angleDelta(desiredAngle, avoidAngle) * blend
        );
        thrust = Math.max(thrust, 0.55);
      }

      // Blend gentle ally separation if operating in a multi-ship fleet
      const sep = this._computeAllySeparation(allShips);
      if (Math.hypot(sep.x, sep.y) > 0.15) {
        const sepAngle = Math.atan2(sep.y, sep.x);
        desiredAngle = HB.Math.normalizeAngle(
          desiredAngle + HB.Math.angleDelta(desiredAngle, sepAngle) * 0.3
        );
      }

      // Planetary Orbital Flight Safety: smooth orbital climb whenever dipping below safe altitude
      if (planetSafe.active) {
        const blend = planetSafe.emergency
          ? 0.96
          : HB.Math.clamp(0.45 + planetSafe.urgency * 0.55, 0.45, 0.94);
        desiredAngle = HB.Math.normalizeAngle(
          desiredAngle + HB.Math.angleDelta(desiredAngle, planetSafe.climbAngle) * blend
        );
        thrust = Math.max(thrust, planetSafe.emergency ? 1.0 : 0.85);
        if (planetSafe.forceBoost) boost = true;
        if (planetSafe.emergency) this.state = 'ORBIT CLIMB';
      }

      // Evaluate firing for 'primary' and 'secondary' groups independently (with asteroid + planet LOS check)
      if (this.state !== 'RECHARGE' && this.state !== 'ESCORT') {
        for (let i = 0; i < s.weapons.length; i++) {
          const sl = s.weapons[i];
          if (sl.controlGroup === 'auto') continue;
          const w = sl.def;
          const maxR = (w.range || 600) + target.body.radius;
          if (distance > maxR * 0.94) continue;
          if (!this._isSlotReady(i, s.maxEnergy * 0.12)) continue;

          // Hold high-cost weapons if an asteroid or planet squarely blocks line-of-sight
          if (!clearLOS && (w.energyCost >= 14 || w.fireMode === 'tether' || w.fireMode === 'beam' || w.fireMode === 'flash_lance')) {
            continue;
          }

          const mountPos = s.getMountWorldPos(sl);
          const aimPt =
            w.fireMode === 'projectile' && w.projectileSpeed < 5000
              ? this._computeLeadPoint(target, w.projectileSpeed)
              : { x: target.body.x, y: target.body.y };
          const wantedAngle = Math.atan2(aimPt.y - mountPos.y, aimPt.x - mountPos.x);
          const aimErr = Math.abs(HB.Math.angleDelta(sl.worldAimAngle, wantedAngle));
          const tol =
            w.fireMode === 'tether'
              ? 0.56
              : w.fireMode === 'cone'
                ? 0.62
                : w.fireMode === 'arc'
                  ? 0.48
                  : w.fireMode === 'beam'
                    ? sl.mount && sl.mount.kind === 'hardpoint'
                      ? 0.08
                      : 0.14
                    : w.id === 'railgun'
                      ? 0.12
                      : w.id === 'flak_cannon'
                        ? 0.22
                        : 0.24;

          if (aimErr <= tol) {
            if (sl.controlGroup === 'primary') firePrimary = true;
            else if (sl.controlGroup === 'secondary') fireSecondary = true;
          }
        }
      }

      s.controls.turn = this._steerToward(desiredAngle);
      s.controls.thrust = thrust;
      s.controls.boost = boost;
      s.controls.shield = shield;
      s.controls.firePrimary = firePrimary;
      s.controls.fireSecondary = fireSecondary;
    }

    /**
     * Broadside-Aware 6x Frigate AI:
     * - Maintains warship standoff range (~380–620m).
     * - Angles hull obliquely (~45°–56°) to bring BOTH Dorsal Medium turrets AND Port/Starboard
     *   Medium broadside turrets onto target simultaneously while keeping Front Shield arc facing threats.
     * - Smoothly steers around Giant Monolith asteroids & Starbase and fires LMB/RMB turret groups intelligently.
     */
    _updateFrigate(dt, target, allShips, projectiles, asteroids, convoy, planets, fleetCtx) {
      const s = this.ship;
      const dx = target.body.x - s.body.x;
      const dy = target.body.y - s.body.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const angleToTarget = Math.atan2(dy, dx);
      const preferredRange = this._getPreferredRange();
      const clearLOS = this._hasClearLOS(target, asteroids, planets);
      const starbase = convoy ? convoy.starbase : null;
      const planetSafe = this._computePlanetSafety(planets);
      const followPlayer =
        this._isAlliedCombatShip(fleetCtx) && fleetCtx.fleetOrder === 'follow'
          ? fleetCtx.player
          : null;

      this.broadsideSwapTimer -= dt;
      if (this.broadsideSwapTimer <= 0) {
        this.broadsideSide *= -1;
        this.broadsideSwapTimer = HB.Math.randRange(8.0, 14.0);
      }

      // Pick dominant lead speed from manual Medium turrets for unified aim convergence
      let leadSpeed = 680;
      let hasSiphonManual = false;
      for (let i = 0; i < s.weapons.length; i++) {
        const sl = s.weapons[i];
        if (sl.controlGroup === 'auto') continue;
        if (sl.def.id === 'siphon_tether') hasSiphonManual = true;
        if (sl.def.projectileSpeed > 0 && sl.def.projectileSpeed < 5000) {
          leadSpeed = sl.def.projectileSpeed;
        }
      }
      const aimPt = hasSiphonManual
        ? { x: target.body.x, y: target.body.y }
        : this._computeLeadPoint(target, leadSpeed);
      s.controls.aimWorldX = aimPt.x;
      s.controls.aimWorldY = aimPt.y;

      const threat = this._findIncomingThreat(projectiles);
      const canShield = s.energy > 48;

      // Adapt broadside side cleanly if target is already clearly on one beam
      const relTargetLocal = HB.Math.angleDelta(s.body.angle, angleToTarget);
      if (Math.abs(relTargetLocal) > 0.35 && Math.abs(relTargetLocal) < 2.6) {
        this.broadsideSide = relTargetLocal < 0 ? -1 : 1;
      }

      // Oblique broadside offset: brings dorsal (210°/240° bow) + chosen broadside (±90°, 145° arc)
      // on target simultaneously while keeping Front Shield arc aimed toward incoming fire!
      const shieldHalf = s.def.frontArcHalfAngle || Math.PI * 0.5;
      const broadsideOffset = HB.Math.clamp(shieldHalf * 0.6, 0.68, 0.96); // ~39°..55°

      let desiredAngle = HB.Math.normalizeAngle(angleToTarget - this.broadsideSide * broadsideOffset);
      let thrust = 0.35;
      let boost = false;
      let shield = false;
      let firePrimary = false;
      let fireSecondary = false;

      // [1] FOLLOW order holds formation near player (~240-380m) while turrets engage threats in range
      const convoyCenter = !followPlayer && this.role === 'escort' ? this._getConvoyCentroid(convoy) : null;
      if (followPlayer) {
        this.state = 'FOLLOW';
        const distToPlayer = HB.Math.dist(s.body.x, s.body.y, followPlayer.body.x, followPlayer.body.y);
        const anchor = this._computeFollowFormationAnchor(followPlayer, allShips);
        const distToAnchor = HB.Math.dist(s.body.x, s.body.y, anchor.x, anchor.y);
        const angleToAnchor = Math.atan2(anchor.y - s.body.y, anchor.x - s.body.x);

        if (distToPlayer > 380 || distToAnchor > 190) {
          desiredAngle = angleToAnchor;
          thrust = distToAnchor > 240 ? 0.92 : 0.45;
          if (distToPlayer > 600 && s.energy > s.maxEnergy * 0.55) boost = true;
        } else if (distance <= 880) {
          desiredAngle = HB.Math.normalizeAngle(angleToTarget - this.broadsideSide * broadsideOffset);
          thrust = distToPlayer < 240 ? -0.2 : 0.22;
        } else {
          desiredAngle = followPlayer.body.angle;
          thrust = distToAnchor > 100 ? 0.35 : 0.12;
        }

        if (threat && canShield && threat.timeToHit < 0.6 && !threat.projectile.isInterceptable()) {
          const threatErr = Math.abs(HB.Math.angleDelta(s.body.angle, threat.threatAngle));
          if (threatErr <= shieldHalf * 0.94) {
            shield = true;
            this.shieldHoldTimer = 0.22;
          }
        } else if (this.shieldHoldTimer > 0 && canShield) {
          shield = true;
        }
      } else if (convoyCenter && distance > 1250) {
        this.state = 'ESCORT';
        const distToConvoy = HB.Math.dist(s.body.x, s.body.y, convoyCenter.x, convoyCenter.y);
        const angleToConvoy = Math.atan2(convoyCenter.y - s.body.y, convoyCenter.x - s.body.x);
        desiredAngle = distToConvoy > 340 ? angleToConvoy : angleToConvoy + this.broadsideSide * 0.75;
        thrust = distToConvoy > 380 ? 0.85 : 0.3;
      } else {
        // Reactor energy management
        if (s.energy < s.maxEnergy * 0.16 && !s.isFiringBeam() && !s.isFiringTether()) {
          this.state = 'RECHARGE';
        } else if (this.state === 'RECHARGE' && s.energy > s.maxEnergy * 0.46) {
          this.state = 'BROADSIDE';
        } else if (distance > preferredRange + 260) {
          this.state = 'APPROACH';
        } else if (this.state !== 'RECHARGE') {
          this.state = 'BROADSIDE';
        }

        // Reactive Front Q-Shield against heavy incoming non-interceptable fire
        const activeSiphonLeech =
          hasSiphonManual && target.shieldActive && distance <= 435 && s.energy < s.maxEnergy * 0.86;
        if (!activeSiphonLeech && threat && canShield && threat.timeToHit < 0.6 && !threat.projectile.isInterceptable()) {
          const threatErr = Math.abs(HB.Math.angleDelta(s.body.angle, threat.threatAngle));
          if (threatErr <= shieldHalf * 0.94) {
            shield = true;
            this.shieldHoldTimer = 0.22;
            this.state = 'DEFEND';
          }
        } else if (!activeSiphonLeech && this.shieldHoldTimer > 0 && canShield) {
          shield = true;
        }

        const standoffMin = Math.max(360, preferredRange * 0.72);
        const standoffMax = Math.max(540, preferredRange * 1.15);

        if (this.state === 'RECHARGE') {
          desiredAngle = angleToTarget;
          thrust = distance < standoffMin ? -0.55 : 0.2;
        } else if (this.state === 'APPROACH') {
          desiredAngle = HB.Math.normalizeAngle(angleToTarget - this.broadsideSide * 0.35);
          thrust = 1.0;
          if (distance > standoffMax + 340 && s.energy > s.maxEnergy * 0.68) boost = true;
        } else {
          // Standoff oblique broadside cruise: hold ~380-620m while presenting dorsal + broadside turrets
          desiredAngle = HB.Math.normalizeAngle(angleToTarget - this.broadsideSide * broadsideOffset);
          if (distance < standoffMin) {
            // Gently peel outward while keeping broadside bearing
            desiredAngle = HB.Math.normalizeAngle(
              angleToTarget - this.broadsideSide * Math.min(1.22, broadsideOffset + 0.28)
            );
            thrust = 0.45;
          } else if (distance > standoffMax) {
            desiredAngle = HB.Math.normalizeAngle(angleToTarget - this.broadsideSide * 0.42);
            thrust = 0.85;
          } else {
            thrust = 0.32;
          }
        }
      }

      // Smooth obstacle avoidance steering around Giant Monolith asteroids & Starbase
      const avoid = this._computeObstacleAvoidance(asteroids, starbase);
      const avoidMag = Math.hypot(avoid.x, avoid.y);
      if (avoidMag > 0.1) {
        const avoidAngle = Math.atan2(avoid.y, avoid.x);
        const blend = HB.Math.clamp(avoidMag * 0.68, 0.25, 0.9);
        desiredAngle = HB.Math.normalizeAngle(
          desiredAngle + HB.Math.angleDelta(desiredAngle, avoidAngle) * blend
        );
        thrust = Math.max(thrust, 0.62);
      }

      // Gentle ally separation in multi-ship fleets
      const sep = this._computeAllySeparation(allShips);
      if (Math.hypot(sep.x, sep.y) > 0.15) {
        const sepAngle = Math.atan2(sep.y, sep.x);
        desiredAngle = HB.Math.normalizeAngle(
          desiredAngle + HB.Math.angleDelta(desiredAngle, sepAngle) * 0.28
        );
      }

      // Planetary Orbital Flight Safety: smooth orbital climb whenever dipping below safe altitude
      if (planetSafe.active) {
        const blend = planetSafe.emergency
          ? 0.96
          : HB.Math.clamp(0.48 + planetSafe.urgency * 0.52, 0.48, 0.95);
        desiredAngle = HB.Math.normalizeAngle(
          desiredAngle + HB.Math.angleDelta(desiredAngle, planetSafe.climbAngle) * blend
        );
        thrust = Math.max(thrust, planetSafe.emergency ? 1.0 : 0.88);
        if (planetSafe.forceBoost) boost = true;
        if (planetSafe.emergency) this.state = 'ORBIT CLIMB';
      }

      // Evaluate 'primary' (dorsal) and 'secondary' (broadside) turret groups independently
      if (this.state !== 'RECHARGE' && this.state !== 'ESCORT') {
        for (let i = 0; i < s.weapons.length; i++) {
          const sl = s.weapons[i];
          if (sl.controlGroup === 'auto') continue;
          const w = sl.def;
          const maxR = (w.range || 680) + target.body.radius;
          if (distance > maxR * 0.96) continue;
          if (!this._isSlotReady(i, s.maxEnergy * 0.1)) continue;

          if (!clearLOS && (w.energyCost >= 14 || w.fireMode === 'tether' || w.fireMode === 'beam' || w.fireMode === 'flash_lance')) {
            continue;
          }

          const mountPos = s.getMountWorldPos(sl);
          const shotPt =
            (w.fireMode === 'projectile' || w.fireMode === 'rotary') && w.projectileSpeed < 5000
              ? this._computeLeadPoint(target, w.projectileSpeed)
              : { x: target.body.x, y: target.body.y };
          const wantedAngle = Math.atan2(shotPt.y - mountPos.y, shotPt.x - mountPos.x);
          const aimErr = Math.abs(HB.Math.angleDelta(sl.worldAimAngle, wantedAngle));
          const tol =
            w.fireMode === 'tether'
              ? 0.56
              : w.fireMode === 'cone'
                ? 0.62
                : w.fireMode === 'arc'
                  ? 0.52
                  : w.fireMode === 'beam' || w.fireMode === 'flash_lance' || w.id === 'railgun'
                    ? 0.14
                    : w.fireMode === 'rotary' || w.id === 'flak_cannon' || w.id === 'mlrs_barrage'
                      ? 0.28
                      : 0.24;

          if (aimErr <= tol) {
            if (sl.controlGroup === 'primary') firePrimary = true;
            else if (sl.controlGroup === 'secondary') fireSecondary = true;
          }
        }
      }

      s.controls.turn = this._steerToward(desiredAngle);
      s.controls.thrust = thrust;
      s.controls.boost = boost;
      s.controls.shield = shield;
      s.controls.firePrimary = firePrimary;
      s.controls.fireSecondary = fireSecondary;
    }

    update(dt, shipsOrTarget, projectiles, asteroids, convoy, planets, fleetCtx) {
      const s = this.ship;
      const target = this._acquireTarget(shipsOrTarget, convoy, fleetCtx);
      const starbase = convoy ? convoy.starbase : null;

      if (!s.alive) {
        s.controls.thrust = 0;
        s.controls.turn = 0;
        s.controls.boost = false;
        s.controls.shield = false;
        s.controls.firePrimary = false;
        s.controls.fireSecondary = false;
        return;
      }

      const planetSafe = this._computePlanetSafety(planets);
      const isAlliedFollow =
        this._isAlliedCombatShip(fleetCtx) && fleetCtx.fleetOrder === 'follow';

      // If no living hostiles yet (e.g., between Convoy waves), hold Follow formation or escort Convoy!
      if (!target || !target.alive) {
        if (isAlliedFollow && fleetCtx.player) {
          this.state = 'FOLLOW';
          const anchor = this._computeFollowFormationAnchor(fleetCtx.player, shipsOrTarget);
          const distToAnchor = HB.Math.dist(s.body.x, s.body.y, anchor.x, anchor.y);
          let navAngle =
            distToAnchor > 90
              ? Math.atan2(anchor.y - s.body.y, anchor.x - s.body.x)
              : fleetCtx.player.body.angle;
          const avoid = this._computeObstacleAvoidance(asteroids, starbase);
          if (Math.hypot(avoid.x, avoid.y) > 0.12) {
            const avoidAngle = Math.atan2(avoid.y, avoid.x);
            navAngle = HB.Math.normalizeAngle(navAngle + HB.Math.angleDelta(navAngle, avoidAngle) * 0.72);
          }
          let followThrust = distToAnchor > 220 ? 0.85 : distToAnchor > 90 ? 0.42 : 0.12;
          if (planetSafe.active) {
            navAngle = HB.Math.normalizeAngle(
              navAngle + HB.Math.angleDelta(navAngle, planetSafe.climbAngle) * 0.85
            );
            followThrust = Math.max(followThrust, 0.9);
          }
          s.controls.turn = this._steerToward(navAngle);
          s.controls.thrust = followThrust;
          s.controls.boost = Boolean(planetSafe.forceBoost || (distToAnchor > 520 && s.energy > s.maxEnergy * 0.55));
          s.controls.shield = false;
          s.controls.firePrimary = false;
          s.controls.fireSecondary = false;
          return;
        }
        const convoyCenter = this.role === 'escort' ? this._getConvoyCentroid(convoy) : null;
        if (convoyCenter) {
          this.state = 'ESCORT';
          const distToConvoy = HB.Math.dist(s.body.x, s.body.y, convoyCenter.x, convoyCenter.y);
          let navAngle = Math.atan2(convoyCenter.y - s.body.y, convoyCenter.x - s.body.x);
          if (distToConvoy < 230) {
            navAngle = HB.Math.normalizeAngle(navAngle + this.orbitDir * 1.15);
          }
          const avoid = this._computeObstacleAvoidance(asteroids, starbase);
          if (Math.hypot(avoid.x, avoid.y) > 0.12) {
            const avoidAngle = Math.atan2(avoid.y, avoid.x);
            navAngle = HB.Math.normalizeAngle(navAngle + HB.Math.angleDelta(navAngle, avoidAngle) * 0.72);
          }
          let escortThrust = distToConvoy > 260 ? 0.8 : 0.35;
          if (planetSafe.active) {
            navAngle = HB.Math.normalizeAngle(
              navAngle + HB.Math.angleDelta(navAngle, planetSafe.climbAngle) * 0.85
            );
            escortThrust = Math.max(escortThrust, 0.9);
          }
          s.controls.turn = this._steerToward(navAngle);
          s.controls.thrust = escortThrust;
          s.controls.boost = Boolean(planetSafe.forceBoost);
          s.controls.shield = false;
          s.controls.firePrimary = false;
          s.controls.fireSecondary = false;
          return;
        }
        if (planetSafe.active) {
          s.controls.turn = this._steerToward(planetSafe.climbAngle);
          s.controls.thrust = 1.0;
          s.controls.boost = Boolean(planetSafe.forceBoost);
        } else {
          s.controls.thrust = 0;
          s.controls.turn = 0;
          s.controls.boost = false;
        }
        s.controls.shield = false;
        s.controls.firePrimary = false;
        s.controls.fireSecondary = false;
        return;
      }

      this.aimNoisePhase += dt * 1.9;
      if (this.fireDelayTimer > 0) {
        this.fireDelayTimer = Math.max(0, this.fireDelayTimer - dt);
      }
      this.orbitSwapTimer -= dt;
      if (this.orbitSwapTimer <= 0) {
        this.orbitDir *= -1;
        this.orbitSwapTimer = HB.Math.randRange(3.4, 6.2);
      }

      if (this.shieldHoldTimer > 0) {
        this.shieldHoldTimer = Math.max(0, this.shieldHoldTimer - dt);
      }

      // Dedicated multi-mount capital warship controllers for Frigates & Corvettes
      if (s.def.shipClass === 'Frigate') {
        this._updateFrigate(dt, target, shipsOrTarget, projectiles, asteroids, convoy, planets, fleetCtx);
        return;
      }
      if (s.def.shipClass === 'Corvette') {
        this._updateCorvette(dt, target, shipsOrTarget, projectiles, asteroids, convoy, planets, fleetCtx);
        return;
      }

      // --- Agile Fighter AI (enemy OR allied wingman / escort / raider) ---
      const dx = target.body.x - s.body.x;
      const dy = target.body.y - s.body.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const angleToTarget = Math.atan2(dy, dx);
      const targetExposedArc = target.classifyHitArc(s.body.x, s.body.y);
      const targetClassPad =
        target.def.shipClass === 'Frigate' ? 145 : target.def.shipClass === 'Corvette' ? 65 : 0;
      const preferredRange = this._getPreferredRange() + targetClassPad;
      const clearLOS = this._hasClearLOS(target, asteroids, planets);
      const shieldWin = this.skill ? this.skill.shieldWindow : 0.52;
      const boostThresh = this.skill ? this.skill.boostThreshold : 0.64;
      const allowIntercept = this.skill ? this.skill.interceptMissiles : true;
      const allowDodgeOrbs = this.skill ? this.skill.dodgeOrbs : true;

      if (s.weaponCharge && !planetSafe.emergency) {
        this.state = 'RAIL LOCK';
        const leadAngle = this._computeLeadAngle(target, s.weaponCharge.weaponDef.projectileSpeed);
        s.controls.turn = this._steerToward(leadAngle);
        s.controls.thrust = 0.2;
        s.controls.boost = false;
        s.controls.shield = false;
        s.controls.firePrimary = false;
        s.controls.fireSecondary = false;
        return;
      }

      const threat = this._findIncomingThreat(projectiles);
      const mineHazard = this._findMineHazard(projectiles);
      const hasShield = s.def.hasShield !== false;
      const canShield =
        hasShield && s.energy > s.maxEnergy * (this.skill ? this.skill.shieldMinEnergyRatio : 0.2);
      const evadeCost = s.def.evadeEnergyCost || 22;
      const evadeReserve = this.skill && this.skill.id === 'rookie' ? 24 : 8;
      const canEvade =
        !hasShield && s.evadeCooldownTimer <= 0 && s.energy >= evadeCost + evadeReserve;
      const chaffR = s.def.chaffRadius || 120;
      const mineSlotIdx = this._findSlotByPredicate((sl) => sl.weaponId === 'drift_mine');
      const hasMineKiter = mineSlotIdx >= 0;

      const targetAimedAtUs =
        Math.abs(
          HB.Math.angleDelta(
            target.body.angle,
            Math.atan2(s.body.y - target.body.y, s.body.x - target.body.x)
          )
        ) < 0.34;
      const targetChargingRail = Boolean(target.weaponCharge && targetAimedAtUs);
      const targetBeamingUs = Boolean(
        target.isFiringBeam && target.isFiringBeam() && distance < 470 && targetAimedAtUs
      );

      let desiredAngle = angleToTarget;
      let thrust = 0;
      let boost = false;
      let shield = false;
      let triggerEvade = false;
      let firePrimary = false;
      let fireSecondary = false;

      // Shield-Free Fighter reactive Q (Evasive Thruster + Chaff Flare) — never holds Q to shield-tank!
      if (canEvade) {
        const isRookie = Boolean(this.skill && this.skill.id === 'rookie');
        const closeMissile = Boolean(
          threat && threat.projectile.isInterceptable() && threat.distance <= chaffR * 0.96
        );
        const closeMine = Boolean(mineHazard && mineHazard.distance <= Math.min(chaffR * 0.92, 115));
        const railAboutToFire = Boolean(
          !isRookie &&
            targetChargingRail &&
            target.weaponCharge &&
            target.weaponCharge.elapsed / Math.max(target.weaponCharge.duration, 0.01) >= 0.72
        );
        const heavyIncoming = Boolean(
          threat &&
            !threat.projectile.isInterceptable() &&
            threat.timeToHit < (isRookie ? 0.22 : 0.34) &&
            (threat.projectile.weapon.category === 'flak' ||
              threat.projectile.weapon.category === 'ordnance' ||
              threat.projectile.weapon.category === 'kinetic' ||
              threat.projectile.weapon.category === 'orb' ||
              threat.projectile.weapon.category === 'vortex' ||
              threat.projectile.weapon.category === 'mortar' ||
              threat.projectile.weapon.category === 'torpedo' ||
              (threat.projectile.weapon.damage || 0) >= 15)
        );
        const takingRapidFire = Boolean(
          !isRookie &&
            s.hitFlashTimer > 0.08 &&
            s.hull < s.maxHull * 0.55 &&
            distance < 400 &&
            s.energy >= evadeCost + 24
        );

        if (closeMissile || closeMine || railAboutToFire || heavyIncoming || takingRapidFire) {
          triggerEvade = true;
        }
      }

      const triggerSlot = (idx) => {
        const sl = s.weapons[idx];
        if (!sl) return;
        if (sl.controlGroup === 'secondary') fireSecondary = true;
        else firePrimary = true;
      };

      const interceptSlotIdx =
        allowIntercept && threat && threat.projectile.isInterceptable()
          ? this._findBestInterceptSlot(threat.distance)
          : -1;
      const mineClearSlotIdx =
        allowIntercept && mineHazard ? this._findBestInterceptSlot(mineHazard.distance) : -1;

      // If Chaff Flare is popping on a close missile/mine right now, stay aggressive instead of turning away!
      const chaffClearingThreat = Boolean(
        triggerEvade && threat && threat.projectile.isInterceptable() && threat.distance <= chaffR * 0.96
      );

      if (
        !chaffClearingThreat &&
        threat &&
        threat.projectile.isInterceptable() &&
        threat.distance > 65 &&
        interceptSlotIdx >= 0
      ) {
        const iDef = s.weapons[interceptSlotIdx].def;
        this.state = 'INTERCEPT';
        desiredAngle = threat.threatAngle;
        const aimErr = Math.abs(HB.Math.angleDelta(s.body.angle, threat.threatAngle));
        thrust = 0.3;
        const interceptTol =
          iDef.fireMode === 'cone'
            ? 0.64
            : iDef.fireMode === 'arc'
              ? 0.48
              : iDef.id === 'shrapnel_cone'
                ? 0.28
                : iDef.fireMode === 'beam'
                  ? 0.16
                  : 0.24;
        if (aimErr <= interceptTol) {
          triggerSlot(interceptSlotIdx);
        }
      } else if (!triggerEvade && mineHazard && mineClearSlotIdx >= 0) {
        const mDef = s.weapons[mineClearSlotIdx].def;
        this.state = 'MINE CLEAR';
        desiredAngle = mineHazard.threatAngle;
        const aimErr = Math.abs(HB.Math.angleDelta(s.body.angle, mineHazard.threatAngle));
        thrust = mineHazard.distance < 110 ? -0.5 : 0.15;
        const clearTol =
          mDef.fireMode === 'cone'
            ? 0.64
            : mDef.fireMode === 'arc'
              ? 0.48
              : mDef.id === 'shrapnel_cone'
                ? 0.28
                : 0.2;
        if (aimErr <= clearTol) {
          triggerSlot(mineClearSlotIdx);
        }
      } else if (mineHazard && mineHazard.distance < 120) {
        this.state = 'EVADE MINE';
        desiredAngle = HB.Math.normalizeAngle(mineHazard.threatAngle + Math.PI);
        thrust = 1.0;
        if (s.energy > s.maxEnergy * Math.min(0.7, boostThresh)) boost = true;
      } else if (targetChargingRail && canShield) {
        this.state = 'DEFEND';
        desiredAngle = angleToTarget;
        if (Math.abs(HB.Math.angleDelta(s.body.angle, angleToTarget)) <= s.def.frontArcHalfAngle * 0.9) {
          shield = true;
          this.shieldHoldTimer = 0.22;
        }
        thrust = 0.5;
      } else if (targetChargingRail && !hasShield) {
        // Shield-free Fighter jukes hard perpendicular instead of nose-tanking Railguns/Lances
        this.state = 'EVADE';
        desiredAngle = HB.Math.normalizeAngle(angleToTarget + this.orbitDir * (Math.PI * 0.52));
        thrust = 1.0;
        if (s.energy > s.maxEnergy * Math.min(0.58, boostThresh)) boost = true;
      } else if (
        allowDodgeOrbs &&
        targetBeamingUs &&
        s.energy > s.maxEnergy * 0.35 &&
        (!hasShield || Math.abs(HB.Math.angleDelta(s.body.angle, angleToTarget)) > 0.7)
      ) {
        this.state = 'EVADE';
        desiredAngle = angleToTarget + this.orbitDir * 1.15;
        thrust = 1.0;
        if (s.energy > s.maxEnergy * Math.min(0.62, boostThresh)) boost = true;
      } else if (
        allowDodgeOrbs &&
        threat &&
        (threat.projectile.weapon.category === 'orb' || threat.projectile.weapon.category === 'vortex') &&
        s.energy > s.maxEnergy * 0.38 &&
        threat.distance > 95 &&
        threat.timeToHit < 0.65
      ) {
        this.state = 'EVADE ORB';
        desiredAngle = threat.threatAngle + this.orbitDir * (Math.PI * 0.55);
        thrust = 1.0;
        if (threat.distance < 210 && s.energy > s.maxEnergy * boostThresh) boost = true;
      } else if (hasShield && threat && canShield && threat.timeToHit < shieldWin + 0.12) {
        this.state = 'DEFEND';
        desiredAngle = threat.threatAngle;
        const angleErr = Math.abs(HB.Math.angleDelta(s.body.angle, threat.threatAngle));
        if (angleErr <= s.def.frontArcHalfAngle * 0.92 && threat.timeToHit < shieldWin) {
          shield = true;
          this.shieldHoldTimer = 0.16;
        }
        thrust = 0.45;
      } else if (hasShield && this.shieldHoldTimer > 0 && canShield) {
        this.state = 'DEFEND';
        shield = true;
        desiredAngle = angleToTarget;
        thrust = 0.35;
      } else {
        if (s.energy < Math.max(16, s.maxEnergy * 0.18) && !s.isFiringBeam()) {
          this.state = 'RECHARGE';
        } else if (this.state === 'RECHARGE' && s.energy > s.maxEnergy * 0.54) {
          this.state = 'FLANK';
        } else if (distance > preferredRange + 175) {
          this.state = 'APPROACH';
        } else if (this.state !== 'RECHARGE') {
          this.state = 'FLANK';
        }

        const chosenSlotIdx = this._pickBestSlot(distance, targetExposedArc, target, projectiles);
        const chosenSlot = s.weapons[chosenSlotIdx];
        const activeWeapon = chosenSlot.def;
        const isHitscan =
          activeWeapon.fireMode === 'beam' ||
          activeWeapon.fireMode === 'arc' ||
          activeWeapon.fireMode === 'cone' ||
          activeWeapon.fireMode === 'tether';
        const leadSpeed =
          activeWeapon.id === 'dumbfire_rocket' ? 430 : activeWeapon.projectileSpeed;
        const aimAngle =
          isHitscan || activeWeapon.id === 'swarm_missile' || activeWeapon.isMine
            ? angleToTarget
            : this._computeLeadAngle(target, leadSpeed);

        const canFireThroughLOS =
          clearLOS ||
          (!activeWeapon.isMine &&
            activeWeapon.fireMode !== 'beam' &&
            activeWeapon.fireMode !== 'tether' &&
            activeWeapon.energyCost < 14);

        if (this.state === 'RECHARGE') {
          desiredAngle = angleToTarget;
          if (distance < 300) thrust = -0.6;
          else if (distance > 620) thrust = 0.5;
          else thrust = 0.25;
        } else if (this.state === 'APPROACH') {
          desiredAngle = angleToTarget + this.orbitDir * 0.18;
          thrust = 1.0;
          if (distance > preferredRange + 260 && s.energy > s.maxEnergy * boostThresh) boost = true;

          if (
            canFireThroughLOS &&
            (activeWeapon.id === 'swarm_missile' ||
              activeWeapon.id === 'plasma_cannon' ||
              activeWeapon.id === 'energy_orb' ||
              activeWeapon.id === 'railgun') &&
            distance <= activeWeapon.range * 0.84 &&
            this._isSlotReady(chosenSlotIdx, 18)
          ) {
            desiredAngle = aimAngle;
            const aimErr = Math.abs(HB.Math.angleDelta(s.body.angle, desiredAngle));
            const tol = activeWeapon.id === 'swarm_missile' ? 0.38 : 0.19;
            if (aimErr <= tol) {
              triggerSlot(chosenSlotIdx);
            }
          }
        } else {
          const closeDist = Math.max(145, preferredRange * 0.62);
          const farDist = preferredRange + 90;
          const flankOffset = distance < closeDist ? 1.08 : distance < preferredRange ? 0.58 : 0.24;
          const flankNavAngle = angleToTarget + this.orbitDir * flankOffset;

          const maxFireDist =
            activeWeapon.fireMode === 'beam'
              ? activeWeapon.range - 15
              : activeWeapon.fireMode === 'arc'
                ? activeWeapon.range - 10
                : activeWeapon.fireMode === 'cone'
                  ? activeWeapon.range - 12
                  : activeWeapon.id === 'shrapnel_cone'
                    ? activeWeapon.range - 15
                    : activeWeapon.isMine
                      ? 450
                      : activeWeapon.range * 0.88;

          const readyToAttack = this._isSlotReady(
            chosenSlotIdx,
            activeWeapon.fireMode === 'beam' ? 12 : 14
          );

          // Layer 3 proven: Drift Mine kiter pulls obliquely away when enemy closes inside 385m,
          // laying mines across the pursuer's chase vector instead of nose-charging!
          if (hasMineKiter && distance < 385 && (activeWeapon.isMine || this._shouldDropMine(mineSlotIdx, distance, target, projectiles))) {
            this.state = 'KITE';
            desiredAngle = HB.Math.normalizeAngle(angleToTarget + Math.PI + this.orbitDir * 0.45);
            thrust = 1.0;
            if (distance < 250 && s.energy > s.maxEnergy * boostThresh) boost = true;
            if (this._shouldDropMine(mineSlotIdx, distance, target, projectiles)) {
              triggerSlot(mineSlotIdx);
            }
          } else if (activeWeapon.isMine) {
            desiredAngle = distance < 460 ? HB.Math.normalizeAngle(angleToTarget + Math.PI + this.orbitDir * 0.65) : flankNavAngle;
            thrust = 0.92;
            if (this._shouldDropMine(chosenSlotIdx, distance, target, projectiles)) {
              triggerSlot(chosenSlotIdx);
            }
          } else if (activeWeapon.fireMode === 'beam' && chosenSlot.beamActive && canFireThroughLOS && distance <= maxFireDist + target.body.radius) {
            // Smooth beam commitment: hold nose locked steadily while Channeled Laser is burning
            this.state = 'BEAM LOCK';
            desiredAngle = angleToTarget;
            thrust = distance < 230 ? -0.45 : distance > 395 ? 0.85 : 0.2;
          } else if (readyToAttack && canFireThroughLOS && distance <= maxFireDist + target.body.radius) {
            desiredAngle = aimAngle;
            if (distance < closeDist * 0.85) thrust = -0.35;
            else if (distance > preferredRange * 0.95) thrust = 0.88;
            else thrust = 0.48;
          } else {
            desiredAngle = distance > farDist ? angleToTarget + this.orbitDir * 0.22 : flankNavAngle;
            thrust = 0.95;
            if (
              (targetExposedArc === 'FRONT' || distance > farDist) &&
              distance > 200 &&
              distance < 560 &&
              s.energy > s.maxEnergy * boostThresh &&
              Math.abs(HB.Math.angleDelta(s.body.angle, desiredAngle)) < 0.48
            ) {
              boost = true;
            }
          }

          if (!activeWeapon.isMine && canFireThroughLOS) {
            const aimErr = Math.abs(HB.Math.angleDelta(s.body.angle, desiredAngle));
            const aimTolerance =
              activeWeapon.fireMode === 'beam'
                ? 0.22
                : activeWeapon.fireMode === 'cone'
                  ? 0.62
                  : activeWeapon.fireMode === 'arc'
                    ? 0.48
                    : activeWeapon.id === 'shrapnel_cone'
                      ? 0.24
                      : activeWeapon.id === 'railgun'
                        ? 0.1
                        : activeWeapon.id === 'dumbfire_rocket'
                          ? 0.15
                          : activeWeapon.id === 'swarm_missile'
                            ? 0.38
                            : activeWeapon.id === 'energy_orb'
                              ? 0.2
                              : activeWeapon.id === 'ballistic_stream'
                                ? 0.22
                                : 0.2;

            if (aimErr <= aimTolerance && distance <= maxFireDist + target.body.radius && readyToAttack) {
              triggerSlot(chosenSlotIdx);
            }
          }
        }
      }

      // [1] FOLLOW order tether for Allied Fighters: hold protective formation near player (~240-380m)
      // and shoot threats within range without chasing enemies across the map!
      if (isAlliedFollow && fleetCtx && fleetCtx.player) {
        const fp = fleetCtx.player;
        const distToPlayer = HB.Math.dist(s.body.x, s.body.y, fp.body.x, fp.body.y);
        const anchor = this._computeFollowFormationAnchor(fp, shipsOrTarget);
        const distToAnchor = HB.Math.dist(s.body.x, s.body.y, anchor.x, anchor.y);
        const angleToAnchor = Math.atan2(anchor.y - s.body.y, anchor.x - s.body.x);

        if (distToPlayer > 360 || distance > 620) {
          this.state = 'FOLLOW';
          desiredAngle = distToAnchor > 90 ? angleToAnchor : fp.body.angle;
          thrust = distToAnchor > 220 ? 0.95 : distToAnchor > 95 ? 0.45 : 0.16;
          boost = distToPlayer > 560 && s.energy > s.maxEnergy * 0.52;
          // Only fire if target happens to be right in front within range
          if (distance > 580 || Math.abs(HB.Math.angleDelta(s.body.angle, angleToTarget)) > 0.34) {
            firePrimary = false;
            fireSecondary = false;
          }
        } else if (distToPlayer > 290) {
          this.state = 'FOLLOW';
          const pullBlend = HB.Math.clamp((distToPlayer - 290) / 90, 0.25, 0.72);
          desiredAngle = HB.Math.normalizeAngle(
            desiredAngle + HB.Math.angleDelta(desiredAngle, angleToAnchor) * pullBlend
          );
          thrust = Math.max(thrust, 0.5);
        }
      }

      // Smooth obstacle avoidance steering around asteroids & Starbase
      const avoid = this._computeObstacleAvoidance(asteroids, starbase);
      const avoidMag = Math.hypot(avoid.x, avoid.y);
      if (avoidMag > 0.12) {
        const avoidAngle = Math.atan2(avoid.y, avoid.x);
        const blend = HB.Math.clamp(avoidMag * 0.68, 0.28, 0.92);
        desiredAngle = HB.Math.normalizeAngle(
          desiredAngle + HB.Math.angleDelta(desiredAngle, avoidAngle) * blend
        );
        thrust = Math.max(thrust, 0.72);
        if (avoidMag > 0.85) {
          firePrimary = false;
          fireSecondary = false;
        }
      }

      // Gentle ally separation so 3-Fighter squadrons & wingmen fan out cleanly
      const sep = this._computeAllySeparation(shipsOrTarget);
      if (Math.hypot(sep.x, sep.y) > 0.18 && !firePrimary && !fireSecondary) {
        const sepAngle = Math.atan2(sep.y, sep.x);
        desiredAngle = HB.Math.normalizeAngle(
          desiredAngle + HB.Math.angleDelta(desiredAngle, sepAngle) * 0.38
        );
      }

      // Planetary Orbital Flight Safety: smooth radial-outward + tangential climb when dipping low
      if (planetSafe.active) {
        const blend = planetSafe.emergency
          ? 0.96
          : HB.Math.clamp(0.48 + planetSafe.urgency * 0.52, 0.48, 0.94);
        desiredAngle = HB.Math.normalizeAngle(
          desiredAngle + HB.Math.angleDelta(desiredAngle, planetSafe.climbAngle) * blend
        );
        thrust = Math.max(thrust, planetSafe.emergency ? 1.0 : 0.88);
        if (planetSafe.forceBoost) boost = true;
        if (planetSafe.emergency) {
          this.state = 'ORBIT CLIMB';
          firePrimary = false;
          fireSecondary = false;
        }
      }

      if (
        mineSlotIdx >= 0 &&
        this.state !== 'RECHARGE' &&
        !planetSafe.emergency &&
        s.energy > 34 &&
        this._shouldDropMine(mineSlotIdx, distance, target, projectiles)
      ) {
        triggerSlot(mineSlotIdx);
      }

      if ((firePrimary || fireSecondary) && this.skill && this.skill.fireCooldownSlack > 0 && !s.isFiringBeam()) {
        this.fireDelayTimer = this.skill.fireCooldownSlack;
      }

      s.controls.turn = this._steerToward(desiredAngle);
      s.controls.thrust = thrust;
      s.controls.boost = boost;
      s.controls.shield = hasShield ? shield : triggerEvade;
      s.controls.firePrimary = firePrimary;
      s.controls.fireSecondary = fireSecondary;
    }
  }

  /**
   * Dedicated Convoy Freighter Navigation AI:
   * - Follows gently curving convoy route waypoints steadily (~50-52 u/s).
   * - Maintains staggered formation lateral offset until approaching the Starbase dock.
   * - Steers cleanly around any asteroids or split chunks without getting stuck.
   * - In Planetary Orbit mode, uses ventral orbital-stabilizer force thrusters + climb safety
   *   to stay cleanly on its curved orbital slingshot arc above the atmosphere.
   */
  class FreighterAI {
    constructor(ship, options) {
      const opts = options || {};
      this.ship = ship;
      this.state = 'CRUISING';
      this.waypointIndex = 1;
      this.formationLateral = opts.formationLateral || 0;
      this.targetCruiseSpeed = opts.targetCruiseSpeed || 52;
    }

    _steerToward(desiredAngle) {
      const s = this.ship;
      const delta = HB.Math.angleDelta(s.body.angle, desiredAngle);
      const desiredTurn = delta * 2.8 - s.body.angularVelocity * 0.45;
      return HB.Math.clamp(desiredTurn, -1, 1);
    }

    update(dt, allShips, projectiles, asteroids, convoy, planets) {
      void dt;
      void projectiles;
      const s = this.ship;
      if (!s.alive || !convoy || !convoy.waypoints || convoy.waypoints.length < 2) {
        s.controls.thrust = 0;
        s.controls.turn = 0;
        s.controls.boost = false;
        s.controls.shield = false;
        s.controls.firePrimary = false;
        s.controls.fireSecondary = false;
        return;
      }

      const wps = convoy.waypoints;
      if (this.waypointIndex >= wps.length) {
        this.waypointIndex = wps.length - 1;
      }

      const isFinalWp = this.waypointIndex === wps.length - 1;
      const prevWp = wps[Math.max(0, this.waypointIndex - 1)];
      const curWp = wps[this.waypointIndex];

      // Compute route tangent normal for formation offset (tapers to 0 at final Starbase dock)
      const segDx = curWp.x - prevWp.x;
      const segDy = curWp.y - prevWp.y;
      const segLen = Math.max(1, Math.hypot(segDx, segDy));
      const nx = -segDy / segLen;
      const ny = segDx / segLen;
      const latOffset = isFinalWp ? 0 : this.formationLateral;

      const goalX = curWp.x + nx * latOffset;
      const goalY = curWp.y + ny * latOffset;
      const distToGoal = HB.Math.dist(s.body.x, s.body.y, goalX, goalY);

      if (!isFinalWp && distToGoal < 220) {
        this.waypointIndex = Math.min(wps.length - 1, this.waypointIndex + 1);
      }

      let desiredAngle = Math.atan2(goalY - s.body.y, goalX - s.body.x);

      // Gentle asteroid avoidance so Freighters glide cleanly past rocks & split chunks
      if (asteroids && asteroids.length > 0) {
        let ax = 0;
        let ay = 0;
        const fwdX = Math.cos(desiredAngle);
        const fwdY = Math.sin(desiredAngle);
        const probeX = s.body.x + fwdX * 260;
        const probeY = s.body.y + fwdY * 260;

        for (let i = 0; i < asteroids.length; i++) {
          const ast = asteroids[i];
          if (!ast || !ast.alive) continue;
          const dx = s.body.x - ast.body.x;
          const dy = s.body.y - ast.body.y;
          const dist = Math.hypot(dx, dy);
          const safeR = ast.radius + s.body.radius + 78;
          if (dist > safeR + 280 || dist < 1) continue;

          const pathDistSq = HB.Math.pointToSegmentDistSq(ast.body.x, ast.body.y, s.body.x, s.body.y, probeX, probeY);
          const clearR = ast.radius + s.body.radius + 45;
          if (dist < safeR || pathDistSq <= clearR * clearR) {
            const rx = dx / dist;
            const ry = dy / dist;
            const cross = fwdX * (-ry) - fwdY * (-rx);
            const tangSign = cross >= 0 ? 1 : -1;
            const tx = -ry * tangSign;
            const ty = rx * tangSign;
            const weight = dist < safeR ? 1.5 : 0.85;
            ax += (rx * 0.6 + tx * 0.9) * weight;
            ay += (ry * 0.6 + ty * 0.9) * weight;
          }
        }
        const aMag = Math.hypot(ax, ay);
        if (aMag > 0.1) {
          const avoidAngle = Math.atan2(ay, ax);
          desiredAngle = HB.Math.normalizeAngle(
            desiredAngle + HB.Math.angleDelta(desiredAngle, avoidAngle) * HB.Math.clamp(aMag * 0.55, 0.25, 0.85)
          );
        }
      }

      // Soft separation between sibling Freighters so the 3-ship convoy stays tidy
      if (Array.isArray(allShips)) {
        let sx = 0;
        let sy = 0;
        for (let i = 0; i < allShips.length; i++) {
          const other = allShips[i];
          if (!other || !other.alive || other === s || !other.isFreighter) continue;
          const dx = s.body.x - other.body.x;
          const dy = s.body.y - other.body.y;
          const d = Math.hypot(dx, dy);
          const minSep = 115;
          if (d > 1 && d < minSep) {
            const w = (minSep - d) / minSep;
            sx += (dx / d) * w;
            sy += (dy / d) * w;
          }
        }
        if (Math.hypot(sx, sy) > 0.15) {
          const sepAngle = Math.atan2(sy, sx);
          desiredAngle = HB.Math.normalizeAngle(
            desiredAngle + HB.Math.angleDelta(desiredAngle, sepAngle) * 0.28
          );
        }
      }

      // Planetary Orbit station-keeping: ventral repulsor stabilizers counteract radial gravity
      // via pure force accumulation (applyForce), plus radial climb safety if knocked below 560m!
      if (planets && planets.length > 0) {
        for (let p = 0; p < planets.length; p++) {
          const pl = planets[p];
          if (!pl) continue;
          const grav = pl.getGravityAccelAt(s.body.x, s.body.y);
          if (grav.dist > pl.radius * 0.5) {
            // Ventral orbital station-keeping force (~96% radial counter-thrust)
            s.body.applyForce(-grav.ax * s.body.mass * 0.96, -grav.ay * s.body.mass * 0.96);
          }
          if (grav.altitude < 580) {
            const outAng = Math.atan2(-grav.dirY, -grav.dirX);
            const urg = HB.Math.clamp((580 - grav.altitude) / 260, 0.35, 0.95);
            desiredAngle = HB.Math.normalizeAngle(
              desiredAngle + HB.Math.angleDelta(desiredAngle, outAng) * urg
            );
            // Extra emergency lift thruster force
            s.body.applyForce(-grav.dirX * s.body.mass * 22 * urg, -grav.dirY * s.body.mass * 22 * urg);
          }
        }
      }

      const speed = s.body.getSpeed();
      const angleErr = Math.abs(HB.Math.angleDelta(s.body.angle, desiredAngle));
      const speedErr = this.targetCruiseSpeed - speed;
      const throttle = angleErr > 1.1
        ? 0.25
        : HB.Math.clamp(0.75 + speedErr * 0.04, 0.2, 1.0);

      this.state = isFinalWp && distToGoal < 700 ? 'DOCKING' : 'CRUISING';

      s.controls.turn = this._steerToward(desiredAngle);
      s.controls.thrust = throttle;
      s.controls.boost = false;
      s.controls.shield = false;
      s.controls.firePrimary = false;
      s.controls.fireSecondary = false;
    }
  }

  HB.AI_SKILL_PROFILES = AI_SKILL_PROFILES;
  HB.FighterAI = FighterAI;
  HB.ShipAI = FighterAI;
  HB.FreighterAI = FreighterAI;
})(window);
