(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  /**
   * Loadout-Aware Tactical 1v1 Fighter AI ("Vanguard-01").
   * Operates any 2-weapon loadout via dual-trigger controls (firePrimary / fireSecondary),
   * shoots down incoming Robotech Swarm Missiles with direct-fire weapons when possible,
   * and angles its Q-Shield against telegraphed Railguns and heavy Rockets.
   */
  class FighterAI {
    constructor(ship) {
      this.ship = ship;
      this.state = 'APPROACH';
      this.orbitDir = Math.random() < 0.5 ? 1 : -1;
      this.orbitSwapTimer = HB.Math.randRange(3.2, 5.8);
      this.shieldHoldTimer = 0;
    }

    _findSlotByCategoryOrId(predicate) {
      for (let i = 0; i < this.ship.weapons.length; i++) {
        if (predicate(this.ship.weapons[i])) return i;
      }
      return -1;
    }

    _isSlotReady(index, energyBuffer) {
      if (index < 0 || index >= this.ship.weapons.length) return false;
      const slot = this.ship.weapons[index];
      return slot.cooldownTimer <= 0.05 && this.ship.energy >= slot.def.energyCost + (energyBuffer || 14);
    }

    /** Scan for incoming hostile projectiles likely to strike soon */
    _findIncomingThreat(projectiles) {
      const s = this.ship;
      let mostUrgent = null;
      let minTimeToHit = 1.05;

      for (let i = 0; i < projectiles.length; i++) {
        const p = projectiles[i];
        if (!p.alive || p.team === s.team) continue;

        const d = HB.Math.dist(s.body.x, s.body.y, p.x, p.y);

        // Homing Swarm Missiles curve inward even if currently angled off-axis
        if (p.isInterceptable() && d < 360) {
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

        const threatRadius = s.def.shieldRadius + p.radius + 22;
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

    _computeLeadAngle(target, projectileSpeed) {
      const s = this.ship;
      const dx = target.body.x - s.body.x;
      const dy = target.body.y - s.body.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const effSpeed = Math.max(projectileSpeed, 260);
      const timeToTarget = HB.Math.clamp(distance / effSpeed, 0, 1.7);

      const leadX = target.body.x + (target.body.vx - s.body.vx * 0.25) * timeToTarget;
      const leadY = target.body.y + (target.body.vy - s.body.vy * 0.25) * timeToTarget;
      return Math.atan2(leadY - s.body.y, leadX - s.body.x);
    }

    _steerToward(desiredAngle) {
      const s = this.ship;
      const delta = HB.Math.angleDelta(s.body.angle, desiredAngle);
      const desiredTurn = delta * 3.2 - s.body.angularVelocity * 0.42;
      return HB.Math.clamp(desiredTurn, -1, 1);
    }

    /** Score each of the AI's 2 equipped weapon slots for the current tactical situation */
    _pickBestSlot(distance, playerExposedArc, target) {
      const s = this.ship;
      let bestIdx = 0;
      let bestScore = -1;

      for (let i = 0; i < s.weapons.length; i++) {
        const slot = s.weapons[i];
        const w = slot.def;
        let score = 0;

        if (w.id === 'plasma_cannon') {
          score = distance <= 820 ? 55 : 20;
          if (target.shieldActive) score += 20;
        } else if (w.id === 'dumbfire_rocket') {
          score = distance > 170 && distance < 720 ? 60 : 18;
          if (playerExposedArc === 'SIDE' || playerExposedArc === 'REAR') score += 32;
          if (!target.shieldActive) score += 12;
        } else if (w.id === 'railgun') {
          score = distance > 360 && distance < 1180 ? 78 : 25;
          if (target.shieldActive) score += 16;
        } else if (w.id === 'swarm_missile') {
          score = distance > 280 && distance < 980 ? 74 : 25;
        }

        // Strongly prefer slots that are off cooldown and affordable
        if (slot.cooldownTimer > 0.2) score -= 50;
        if (s.energy < w.energyCost + 16) score -= 60;

        if (score > bestScore) {
          bestScore = score;
          bestIdx = i;
        }
      }

      return bestIdx;
    }

    update(dt, target, projectiles) {
      const s = this.ship;
      if (!s.alive || !target || !target.alive) {
        s.controls.thrust = 0;
        s.controls.turn = 0;
        s.controls.boost = false;
        s.controls.shield = false;
        s.controls.firePrimary = false;
        s.controls.fireSecondary = false;
        return;
      }

      this.orbitSwapTimer -= dt;
      if (this.orbitSwapTimer <= 0) {
        this.orbitDir *= -1;
        this.orbitSwapTimer = HB.Math.randRange(3.5, 6.5);
      }

      if (this.shieldHoldTimer > 0) {
        this.shieldHoldTimer = Math.max(0, this.shieldHoldTimer - dt);
      }

      const dx = target.body.x - s.body.x;
      const dy = target.body.y - s.body.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const angleToTarget = Math.atan2(dy, dx);
      const playerExposedArc = target.classifyHitArc(s.body.x, s.body.y);

      // Keep tracking target cleanly while charging a Railgun
      if (s.weaponCharge) {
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
      const canShield = s.shieldOverloadTimer <= 0 && s.energy > 22;
      const plasmaSlotIdx = this._findSlotByCategoryOrId((sl) => sl.weaponId === 'plasma_cannon');

      const playerChargingRail =
        target.weaponCharge &&
        Math.abs(
          HB.Math.angleDelta(
            target.body.angle,
            Math.atan2(s.body.y - target.body.y, s.body.x - target.body.x)
          )
        ) < 0.36;

      let desiredAngle = angleToTarget;
      let thrust = 0;
      let boost = false;
      let shield = false;
      let fireSlot = -1;

      // 1. Active shootdown of incoming Robotech Swarm Missiles with Plasma Cannon!
      if (
        threat &&
        threat.projectile.isInterceptable() &&
        threat.distance > 110 &&
        threat.distance < 340 &&
        this._isSlotReady(plasmaSlotIdx, 12)
      ) {
        this.state = 'INTERCEPT';
        desiredAngle = threat.threatAngle;
        const aimErr = Math.abs(HB.Math.angleDelta(s.body.angle, threat.threatAngle));
        thrust = 0.35;
        if (aimErr <= 0.22) {
          fireSlot = plasmaSlotIdx;
        }
      } else if (playerChargingRail && canShield) {
        this.state = 'DEFEND';
        desiredAngle = angleToTarget;
        if (Math.abs(HB.Math.angleDelta(s.body.angle, angleToTarget)) <= s.def.frontArcHalfAngle * 0.9) {
          shield = true;
          this.shieldHoldTimer = 0.22;
        }
        thrust = 0.5;
      } else if (threat && canShield && threat.timeToHit < 0.62) {
        this.state = 'DEFEND';
        desiredAngle = threat.threatAngle;
        const angleErr = Math.abs(HB.Math.angleDelta(s.body.angle, threat.threatAngle));
        if (angleErr <= s.def.frontArcHalfAngle * 0.92 && threat.timeToHit < 0.45) {
          shield = true;
          this.shieldHoldTimer = 0.16;
        }
        thrust = 0.45;
      } else if (this.shieldHoldTimer > 0 && canShield) {
        this.state = 'DEFEND';
        shield = true;
        desiredAngle = angleToTarget;
        thrust = 0.35;
      } else {
        // 2. Unified Reactor Energy state
        if (s.energy < 22) {
          this.state = 'RECHARGE';
        } else if (this.state === 'RECHARGE' && s.energy > 58) {
          this.state = 'FLANK';
        } else if (distance > 620) {
          this.state = 'APPROACH';
        } else if (this.state !== 'RECHARGE') {
          this.state = 'FLANK';
        }

        const chosenSlotIdx = this._pickBestSlot(distance, playerExposedArc, target);
        const chosenSlot = s.weapons[chosenSlotIdx];
        const activeWeapon = chosenSlot.def;
        const leadSpeed =
          activeWeapon.id === 'dumbfire_rocket' ? 430 : activeWeapon.projectileSpeed;
        const leadAngle = this._computeLeadAngle(target, leadSpeed);

        if (this.state === 'RECHARGE') {
          desiredAngle = angleToTarget;
          if (distance < 320) thrust = -0.65;
          else if (distance > 640) thrust = 0.5;
          else thrust = 0.25;
        } else if (this.state === 'APPROACH') {
          desiredAngle = angleToTarget + this.orbitDir * 0.22;
          thrust = 1.0;
          if (distance > 820 && s.energy > 70) boost = true;

          if (
            (activeWeapon.id === 'railgun' || activeWeapon.id === 'swarm_missile') &&
            distance <= activeWeapon.range * 0.8 &&
            this._isSlotReady(chosenSlotIdx, 18)
          ) {
            desiredAngle = activeWeapon.id === 'swarm_missile' ? angleToTarget : leadAngle;
            const aimErr = Math.abs(HB.Math.angleDelta(s.body.angle, desiredAngle));
            if (aimErr <= (activeWeapon.id === 'railgun' ? 0.11 : 0.34)) {
              fireSlot = chosenSlotIdx;
            }
          }
        } else {
          // FLANK / DOGFIGHT
          const flankOffset = distance < 240 ? 1.15 : distance < 420 ? 0.62 : 0.28;
          const flankNavAngle = angleToTarget + this.orbitDir * flankOffset;
          const readyToAttack =
            chosenSlot.cooldownTimer <= 0.22 && s.energy >= activeWeapon.energyCost + 16;

          if (readyToAttack && distance < activeWeapon.range * 0.88) {
            desiredAngle = activeWeapon.id === 'swarm_missile' ? angleToTarget : leadAngle;
            thrust = distance < 220 ? -0.35 : distance > 460 ? 0.9 : 0.55;
          } else {
            desiredAngle = flankNavAngle;
            thrust = 0.95;
            if (
              playerExposedArc === 'FRONT' &&
              distance > 220 &&
              distance < 460 &&
              s.energy > 72 &&
              Math.abs(HB.Math.angleDelta(s.body.angle, flankNavAngle)) < 0.45
            ) {
              boost = true;
            }
          }

          const aimErr = Math.abs(HB.Math.angleDelta(s.body.angle, desiredAngle));
          const aimTolerance =
            activeWeapon.id === 'railgun'
              ? 0.1
              : activeWeapon.id === 'dumbfire_rocket'
                ? 0.15
                : activeWeapon.id === 'swarm_missile'
                  ? 0.38
                  : 0.2;

          if (
            aimErr <= aimTolerance &&
            distance <= activeWeapon.range * 0.86 &&
            s.energy >= activeWeapon.energyCost + 16
          ) {
            fireSlot = chosenSlotIdx;
          }
        }
      }

      s.controls.turn = this._steerToward(desiredAngle);
      s.controls.thrust = thrust;
      s.controls.boost = boost;
      s.controls.shield = shield;
      s.controls.firePrimary = fireSlot === 0;
      s.controls.fireSecondary = fireSlot === 1;
    }
  }

  HB.FighterAI = FighterAI;
})(window);
