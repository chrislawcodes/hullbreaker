(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  /**
   * Tactical 1v1 Fighter AI ("Vanguard-01").
   * Respects the exact same force-based physics, unified reactor energy,
   * weapon cooldowns, and directional shield rules as the player.
   */
  class FighterAI {
    constructor(ship) {
      this.ship = ship;
      this.state = 'APPROACH'; // 'APPROACH' | 'FLANK' | 'DEFEND' | 'RECHARGE'
      this.orbitDir = Math.random() < 0.5 ? 1 : -1;
      this.orbitSwapTimer = HB.Math.randRange(3.2, 5.8);
      this.decisionTimer = 0;
      this.shieldHoldTimer = 0;
    }

    /** Scan for incoming hostile projectiles likely to strike soon */
    _findIncomingThreat(projectiles) {
      const s = this.ship;
      let mostUrgent = null;
      let minTimeToHit = 0.85; // seconds lookahead

      for (let i = 0; i < projectiles.length; i++) {
        const p = projectiles[i];
        if (!p.alive || p.team === s.team) continue;

        const rx = s.body.x - p.x;
        const ry = s.body.y - p.y;
        const rvx = p.vx - s.body.vx;
        const rvy = p.vy - s.body.vy;
        const relSpeedSq = rvx * rvx + rvy * rvy;
        if (relSpeedSq < 100) continue;

        // Time of closest approach
        const tClosest = (rx * rvx + ry * rvy) / relSpeedSq;
        if (tClosest < 0.02 || tClosest > minTimeToHit) continue;

        const closestX = p.x + rvx * tClosest;
        const closestY = p.y + rvy * tClosest;
        const missDist = HB.Math.dist(s.body.x, s.body.y, closestX, closestY);

        const threatRadius = s.def.shieldRadius + p.radius + 20;
        if (missDist <= threatRadius) {
          minTimeToHit = tClosest;
          mostUrgent = {
            projectile: p,
            timeToHit: tClosest,
            threatAngle: Math.atan2(p.y - s.body.y, p.x - s.body.x)
          };
        }
      }

      return mostUrgent;
    }

    /** First-order intercept angle toward a moving target */
    _computeLeadAngle(target, projectileSpeed) {
      const s = this.ship;
      const dx = target.body.x - s.body.x;
      const dy = target.body.y - s.body.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const timeToTarget = HB.Math.clamp(distance / Math.max(projectileSpeed, 150), 0, 1.8);

      const leadX = target.body.x + (target.body.vx - s.body.vx * 0.25) * timeToTarget;
      const leadY = target.body.y + (target.body.vy - s.body.vy * 0.25) * timeToTarget;
      return Math.atan2(leadY - s.body.y, leadX - s.body.x);
    }

    /** Steer ship smoothly toward a desired heading using angular inertia */
    _steerToward(desiredAngle) {
      const s = this.ship;
      const delta = HB.Math.angleDelta(s.body.angle, desiredAngle);
      // PD-style damping to avoid overshooting with rotational inertia
      const desiredTurn = delta * 3.2 - s.body.angularVelocity * 0.42;
      return HB.Math.clamp(desiredTurn, -1, 1);
    }

    update(dt, target, projectiles) {
      const s = this.ship;
      if (!s.alive || !target || !target.alive) {
        s.controls.thrust = 0;
        s.controls.turn = 0;
        s.controls.boost = false;
        s.controls.shield = false;
        s.controls.fire = false;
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

      // Which arc of the player are we currently positioned to hit?
      const playerExposedArc = target.classifyHitArc(s.body.x, s.body.y);

      // 1. Check incoming projectile threat for reactive Q-Shield defense
      const threat = this._findIncomingThreat(projectiles);
      const canShield = s.shieldOverloadTimer <= 0 && s.energy > 22;

      // Default control state
      let desiredAngle = angleToTarget;
      let thrust = 0;
      let boost = false;
      let shield = false;
      let fire = false;

      if (threat && canShield && threat.timeToHit < 0.58) {
        this.state = 'DEFEND';
        desiredAngle = threat.threatAngle;
        const angleErr = Math.abs(HB.Math.angleDelta(s.body.angle, threat.threatAngle));
        // Raise shield once our nose is angled within front arc of the incoming round
        if (angleErr <= s.def.frontArcHalfAngle * 0.92 && threat.timeToHit < 0.42) {
          shield = true;
          this.shieldHoldTimer = 0.16;
        }
        // Keep slight evasive thrust while angling
        thrust = 0.45;
      } else if (this.shieldHoldTimer > 0 && canShield) {
        this.state = 'DEFEND';
        shield = true;
        desiredAngle = angleToTarget;
        thrust = 0.35;
      } else {
        // 2. Manage Unified Reactor Energy state
        if (s.energy < 22) {
          this.state = 'RECHARGE';
        } else if (this.state === 'RECHARGE' && s.energy > 56) {
          this.state = 'FLANK';
        } else if (distance > 560) {
          this.state = 'APPROACH';
        } else if (this.state !== 'RECHARGE') {
          this.state = 'FLANK';
        }

        // 3. Choose weapon situationally (Plasma vs. Salvo Rockets)
        const rocketSlot = s.weapons[1];
        const rocketReady = rocketSlot && rocketSlot.cooldownTimer <= 0.05;
        const goodRocketAngle =
          (playerExposedArc === 'SIDE' || playerExposedArc === 'REAR' || !target.shieldActive) &&
          distance > 180 &&
          distance < 720 &&
          s.energy >= 42;

        if (rocketReady && goodRocketAngle) {
          s.selectWeapon(1);
        } else {
          s.selectWeapon(0);
        }

        const activeWeapon = s.getActiveWeaponSlot().def;
        const leadAngle = this._computeLeadAngle(target, activeWeapon.projectileSpeed);

        if (this.state === 'RECHARGE') {
          // Keep front arc angled toward player while drifting safely at medium range
          desiredAngle = angleToTarget;
          if (distance < 320) {
            thrust = -0.65;
          } else if (distance > 640) {
            thrust = 0.5;
          } else {
            thrust = 0.25;
          }
        } else if (this.state === 'APPROACH') {
          // Close distance with slight offset to avoid pure head-on jousting
          desiredAngle = angleToTarget + this.orbitDir * 0.22;
          thrust = 1.0;
          if (distance > 780 && s.energy > 68) {
            boost = true;
          }
        } else {
          // FLANK / DOGFIGHT: Orbit toward the player's side/rear arc and swing in to fire
          const flankOffset = distance < 240 ? 1.15 : distance < 420 ? 0.62 : 0.28;
          const flankNavAngle = angleToTarget + this.orbitDir * flankOffset;

          // When weapon is ready and we have reactor budget, swing nose onto lead solution
          const slot = s.getActiveWeaponSlot();
          const readyToAttack = slot.cooldownTimer <= 0.22 && s.energy >= activeWeapon.energyCost + 18;

          if (readyToAttack && distance < activeWeapon.range * 0.88) {
            desiredAngle = leadAngle;
            thrust = distance < 220 ? -0.35 : distance > 460 ? 0.9 : 0.55;
          } else {
            desiredAngle = flankNavAngle;
            thrust = 0.95;
            // Occasional flanking boost burst when player is facing us directly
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

          // Fire if lined up with lead target and respecting reactor reserve
          const aimErr = Math.abs(HB.Math.angleDelta(s.body.angle, leadAngle));
          const aimTolerance = activeWeapon.id === 'dumbfire_rocket' ? 0.14 : 0.19;
          if (
            aimErr <= aimTolerance &&
            distance <= activeWeapon.range * 0.86 &&
            s.energy >= activeWeapon.energyCost + 16
          ) {
            fire = true;
          }
        }
      }

      s.controls.turn = this._steerToward(desiredAngle);
      s.controls.thrust = thrust;
      s.controls.boost = boost;
      s.controls.shield = shield;
      s.controls.fire = fire;
    }
  }

  HB.FighterAI = FighterAI;
})(window);
