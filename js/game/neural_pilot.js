(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  const N_IN = 18;
  const N_HID = 16;
  const N_OUT = 7;
  const GENOME_LEN = N_IN * N_HID + N_HID + N_HID * N_OUT + N_OUT; // 423 floats

  /**
   * Runtime Evolved Neural Pilot Controller (18 -> 16 -> 7 tanh MLP, 423 floats).
   * - Bit-for-bit compatible with genomes trained by tools/balance/overnight_evolve.js.
   * - Wrapped with hard production safety rails borrowed from HB.FighterAI:
   *   1. Planetary Orbital Flight Safety (never crashes into Aurelia-IV).
   *   2. Asteroid & Starbase obstacle avoidance steering (never gets stuck on rocks).
   *   3. Allied Fleet Order compliance ([1] FOLLOW / [3] FOCUS TARGET) and Convoy role awareness.
   */
  class NeuralPilot {
    constructor(ship, genome, options) {
      const opts = options || {};
      this.ship = ship;
      this.genome = genome instanceof Float32Array ? genome : new Float32Array(genome);
      this.difficulty = opts.difficulty || 'ace';
      this.role = opts.role || 'skirmish';
      this.isNeural = true;
      this.state =
        this.difficulty === 'rookie'
          ? 'NEURAL ROOKIE'
          : this.difficulty === 'veteran'
            ? 'NEURAL VET'
            : 'NEURAL ACE';
      this.inputs = new Float32Array(N_IN);
      this.hidden = new Float32Array(N_HID);
      this.outputs = new Float32Array(N_OUT);
      // Lightweight safety, target-acquisition, & CAP-aware Fighter tactical delegate
      const HelperCtor =
        ship &&
        ship.def &&
        ship.def.shipClass === 'Fighter' &&
        HB.AI &&
        HB.AI.ShipAIController
          ? HB.AI.ShipAIController
          : HB.FighterAI;
      this.helper = new HelperCtor(ship, {
        role: this.role,
        difficulty: this.difficulty,
        skillLevel: opts.skillLevel
      });
      this.currentTarget = null;
      this._capScratch = { x: 0, y: 0, vx: 0, vy: 0, dBubble: 0, dSurf: 0, stationWeight: 0 };
      this.skillLevel = this.helper.skillLevel;
      this.skill = this.helper.skill;
    }

    _evalNet() {
      const w = this.genome;
      const x = this.inputs;
      const h = this.hidden;
      const y = this.outputs;
      let off = 0;

      for (let j = 0; j < N_HID; j++) {
        let sum = w[N_IN * N_HID + j];
        for (let i = 0; i < N_IN; i++) {
          sum += x[i] * w[off + i];
        }
        off += N_IN;
        h[j] = Math.tanh(sum);
      }

      let outWOff = N_IN * N_HID + N_HID;
      const outBOff = outWOff + N_HID * N_OUT;
      for (let k = 0; k < N_OUT; k++) {
        let sum = w[outBOff + k];
        for (let j = 0; j < N_HID; j++) {
          sum += h[j] * w[outWOff + j];
        }
        outWOff += N_HID;
        y[k] = Math.tanh(sum);
      }
    }

    update(dt, shipsOrTarget, projectiles, asteroids, convoy, planets, fleetCtx) {
      const s = this.ship;
      if (!s || !s.alive) {
        s.controls.thrust = 0;
        s.controls.turn = 0;
        s.controls.boost = false;
        s.controls.shield = false;
        s.controls.firePrimary = false;
        s.controls.fireSecondary = false;
        return;
      }

      if (fleetCtx && fleetCtx.enemyAlerted === false && s.team === 'enemy') {
        this.helper._updatePatrolLoop(dt, asteroids, convoy, planets);
        this.state = 'PATROL';
        return;
      }

      // Layer 0 CAP directive handoff (peel > assignedTarget > autonomous sensor target)
      const directive =
        fleetCtx && typeof fleetCtx.getDirective === 'function' ? fleetCtx.getDirective(s) : null;
      const hasCap = Boolean(directive && directive.posture !== 'NONE');

      // Shield-free Ace Fighters: run CAP-aware ShipAIController + FighterBrain first, then apply
      // neural maneuvering blend ONLY inside the Close Dogfight Regime (dist <= 700m, stationWeight <= 0.35,
      // clear of Tier 1/2 safety/evade/intercept/CAP-return overrides).
      if (s.def.shipClass === 'Fighter' && s.def.hasShield === false) {
        this.helper.update(dt, shipsOrTarget, projectiles, asteroids, convoy, planets, fleetCtx);
        this.currentTarget = this.helper.currentTarget || null;
        const hState = this.helper.state;
        const blend = this.skill && typeof this.skill.neuralBlend === 'number' ? this.skill.neuralBlend : 0.0;

        let liveStationWeight = 0;
        if (hasCap && HB.AI && HB.AI.FleetDirector && typeof HB.AI.FleetDirector.computeLiveAnchorAndWeight === 'function') {
          HB.AI.FleetDirector.computeLiveAnchorAndWeight(s, directive, this._capScratch);
          liveStationWeight = this._capScratch.stationWeight;
        } else if (hasCap) {
          liveStationWeight = directive.stationWeight || 0;
        }

        const activeTgt = this.currentTarget;
        const dxF = activeTgt && activeTgt.alive ? activeTgt.body.x - s.body.x : 0;
        const dyF = activeTgt && activeTgt.alive ? activeTgt.body.y - s.body.y : 0;
        const distF = activeTgt && activeTgt.alive ? Math.max(1, Math.hypot(dxF, dyF)) : Infinity;

        const escortQuiet = Boolean(
          hasCap &&
            directive.posture === 'ESCORT_CLOSE' &&
            fleetCtx &&
            fleetCtx.player &&
            fleetCtx.player.alive &&
            (!activeTgt ||
              HB.Math.dist(activeTgt.body.x, activeTgt.body.y, fleetCtx.player.body.x, fleetCtx.player.body.y) > 950)
        );

        const inCloseDogfight = Boolean(
          blend > 0 &&
            activeTgt &&
            activeTgt.alive &&
            distF <= 700 &&
            liveStationWeight <= 0.35 &&
            !escortQuiet &&
            hState !== 'EVADE' &&
            hState !== 'EVADE ORB' &&
            hState !== 'EVADE MINE' &&
            hState !== 'INTERCEPT' &&
            hState !== 'MINE CLEAR' &&
            hState !== 'ORBIT CLIMB' &&
            hState !== 'ESCORT' &&
            hState !== 'CAP RETURN' &&
            hState !== 'CAP PATROL' &&
            hState !== 'CAP CRUISE' &&
            !s.controls.firePrimary &&
            !s.controls.fireSecondary
        );

        if (inCloseDogfight) {
          const angleToTarget = Math.atan2(dyF, dxF);
          const relBearing = HB.Math.angleDelta(s.body.angle, angleToTarget);
          const enemyFacingRel = HB.Math.angleDelta(activeTgt.body.angle, Math.atan2(-dyF, -dxF));
          const cosA = Math.cos(-s.body.angle);
          const sinA = Math.sin(-s.body.angle);
          const myLocalVx = s.body.vx * cosA - s.body.vy * sinA;
          const myLocalVy = s.body.vx * sinA + s.body.vy * cosA;
          const rvx = activeTgt.body.vx - s.body.vx;
          const rvy = activeTgt.body.vy - s.body.vy;
          const ux = dxF / distF;
          const uy = dyF / distF;
          const closingSpeed = -(rvx * ux + rvy * uy);
          const lateralSpeed = -rvx * uy + rvy * ux;

          let priReady = -1;
          let secReady = -1;
          for (let i = 0; i < s.weapons.length; i++) {
            const sl = s.weapons[i];
            if (sl.offline) continue;
            const ready = sl.cooldownTimer <= 0.05 ? 1 : -1;
            if (sl.controlGroup === 'primary') priReady = Math.max(priReady, ready);
            if (sl.controlGroup === 'secondary') secReady = Math.max(secReady, ready);
          }

          const x = this.inputs;
          x[0] = Math.min(1.5, distF / 900);
          x[1] = Math.sin(relBearing);
          x[2] = Math.cos(relBearing);
          x[3] = Math.sin(enemyFacingRel);
          x[4] = Math.cos(enemyFacingRel);
          x[5] = Math.max(-1.5, Math.min(1.5, myLocalVx / 350));
          x[6] = Math.max(-1.5, Math.min(1.5, myLocalVy / 350));
          x[7] = Math.max(-1.5, Math.min(1.5, closingSpeed / 350));
          x[8] = Math.max(-1.5, Math.min(1.5, lateralSpeed / 350));
          x[9] = (s.energy / Math.max(1, s.maxEnergy)) * 2 - 1;
          x[10] = (activeTgt.energy / Math.max(1, activeTgt.maxEnergy)) * 2 - 1;
          x[11] = (s.hull / Math.max(1, s.maxHull)) * 2 - 1;
          x[12] = (activeTgt.hull / Math.max(1, activeTgt.maxHull)) * 2 - 1;
          x[13] = activeTgt.shieldActive ? 1 : -1;
          x[14] = -1;
          x[15] = -1;
          x[16] = priReady;
          x[17] = secReady;

          this._evalNet();
          const y = this.outputs;
          const nThrust = y[0] > 0.15 ? 1 : y[0] < -0.35 ? -0.45 : 0.25;
          const nTurn = HB.Math.clamp(y[1], -1, 1);
          const nBoost = y[2] > 0.55 && nThrust > 0 && s.energy > s.maxEnergy * 0.58;

          s.controls.turn = HB.Math.clamp(s.controls.turn * (1 - blend) + nTurn * blend, -1, 1);
          s.controls.thrust = HB.Math.clamp(s.controls.thrust * (1 - blend * 0.65) + nThrust * (blend * 0.65), -1, 1);
          if (nBoost && Math.abs(relBearing) > 0.35) {
            s.controls.boost = true;
          }
        }
        this.state = this.skillLevel ? `NEURAL ACE LV ${this.skillLevel}` : 'NEURAL ACE';
        return;
      }

      // Delegate escort formation holding ([1] ESCORT) or missing targets to helper
      let target = null;
      if (hasCap) {
        const dirTgt = directive.peelTarget || directive.assignedTarget;
        if (
          dirTgt &&
          dirTgt.alive &&
          HB.Targeting.isTargetable(s.team, dirTgt, s._diplomacy, {
            requireDetected: true,
            checkCloak: true,
            skipNeutralBases: true
          })
        ) {
          target = dirTgt;
        }
      }
      if (!target) {
        target = this.helper._acquireTarget(shipsOrTarget, convoy, fleetCtx);
      }
      this.currentTarget = target;

      const isAlliedFollow =
        this.helper._isAlliedCombatShip(fleetCtx) &&
        (fleetCtx.fleetOrder === 'escort' || fleetCtx.fleetOrder === 'follow');
      if (!target || !target.alive) {
        this.helper.update(dt, shipsOrTarget, projectiles, asteroids, convoy, planets, fleetCtx);
        this.currentTarget = this.helper.currentTarget || null;
        this.state = this.helper.state;
        return;
      }
      if (isAlliedFollow && fleetCtx && fleetCtx.player) {
        const esc = this.helper._computeEscortContext(fleetCtx.player, target, null, true);
        if (esc.distToPlayer > 420 || esc.distTargetToPlayer > 950) {
          this.helper.update(dt, shipsOrTarget, projectiles, asteroids, convoy, planets, fleetCtx);
          this.currentTarget = this.helper.currentTarget || null;
          this.state = this.helper.state || 'ESCORT';
          return;
        }
      }

      // Hard Safety Rail 1: Planetary Orbital Emergency Climb
      const planetSafe = this.helper._computePlanetSafety(planets);
      if (planetSafe.active && (planetSafe.emergency || planetSafe.urgency > 0.45)) {
        this.state = 'ORBIT CLIMB';
        s.controls.turn = this.helper._steerToward(planetSafe.climbAngle);
        s.controls.thrust = 1.0;
        s.controls.boost = Boolean(planetSafe.forceBoost);
        s.controls.shield = false;
        s.controls.firePrimary = false;
        s.controls.fireSecondary = false;
        return;
      }

      const dx = target.body.x - s.body.x;
      const dy = target.body.y - s.body.y;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const angleToTarget = Math.atan2(dy, dx);
      const relBearing = HB.Math.angleDelta(s.body.angle, angleToTarget);
      const enemyToMe = Math.atan2(-dy, -dx);
      const enemyFacingRel = HB.Math.angleDelta(target.body.angle, enemyToMe);

      const cosA = Math.cos(-s.body.angle);
      const sinA = Math.sin(-s.body.angle);
      const myLocalVx = s.body.vx * cosA - s.body.vy * sinA;
      const myLocalVy = s.body.vx * sinA + s.body.vy * cosA;

      const rvx = target.body.vx - s.body.vx;
      const rvy = target.body.vy - s.body.vy;
      const ux = dx / dist;
      const uy = dy / dist;
      const closingSpeed = -(rvx * ux + rvy * uy);
      const lateralSpeed = -rvx * uy + rvy * ux;

      let threat = 0;
      const projs = projectiles || [];
      for (let i = 0; i < projs.length; i++) {
        const p = projs[i];
        if (!p.alive || !HB.Targeting.isHostileTeam(s.team, p.team, s._diplomacy)) continue;
        const pdx = s.body.x - p.x;
        const pdy = s.body.y - p.y;
        const pd = Math.hypot(pdx, pdy);
        if (pd < 360) {
          const dot =
            (p.vx * pdx + p.vy * pdy) / (Math.max(1, Math.hypot(p.vx, p.vy)) * Math.max(1, pd));
          if (dot > 0.72) threat = Math.max(threat, 1 - pd / 360);
        }
      }

      if (s.canTriggerRepair && s.canTriggerRepair() && (s.getOfflineMountCount() >= 1 || s.engineDamage >= 0.45)) {
        s.triggerRepair(null, null, null);
      }

      let priReady = -1;
      let secReady = -1;
      let hasOnlineBow = false;
      let hasBowSlots = false;
      for (let i = 0; i < s.weapons.length; i++) {
        const sl = s.weapons[i];
        if (sl.armorArc === 'front') {
          hasBowSlots = true;
          if (!sl.offline) hasOnlineBow = true;
        }
        if (sl.offline) continue;
        const ready = sl.cooldownTimer <= 0.05 ? 1 : -1;
        if (sl.controlGroup === 'primary') priReady = Math.max(priReady, ready);
        if (sl.controlGroup === 'secondary') secReady = Math.max(secReady, ready);
      }

      // If a Corvette Neural Ace loses its bow guns, delegate to helper flank-angling until bow guns reboot
      if (s.hasDirectionalArmor && hasBowSlots && !hasOnlineBow) {
        this.helper.update(dt, shipsOrTarget, projectiles, asteroids, convoy, planets, fleetCtx);
        this.state = this.helper.state || 'FLANK ANGLE';
        return;
      }

      const x = this.inputs;
      x[0] = Math.min(1.5, dist / 900);
      x[1] = Math.sin(relBearing);
      x[2] = Math.cos(relBearing);
      x[3] = Math.sin(enemyFacingRel);
      x[4] = Math.cos(enemyFacingRel);
      x[5] = Math.max(-1.5, Math.min(1.5, myLocalVx / 350));
      x[6] = Math.max(-1.5, Math.min(1.5, myLocalVy / 350));
      x[7] = Math.max(-1.5, Math.min(1.5, closingSpeed / 350));
      x[8] = Math.max(-1.5, Math.min(1.5, lateralSpeed / 350));
      x[9] = (s.energy / Math.max(1, s.maxEnergy)) * 2 - 1;
      x[10] = (target.energy / Math.max(1, target.maxEnergy)) * 2 - 1;
      x[11] = (s.hull / Math.max(1, s.maxHull)) * 2 - 1;
      x[12] = (target.hull / Math.max(1, target.maxHull)) * 2 - 1;
      x[13] = target.shieldActive ? 1 : -1;
      x[14] = s.def.hasShield !== false && s.shieldActive ? 1 : -1;
      x[15] = threat * 2 - 1;
      x[16] = priReady;
      x[17] = secReady;

      this._evalNet();
      const y = this.outputs;

      let thrust = y[0] > 0.15 ? 1 : y[0] < -0.35 ? -1 : 0;
      let turn = HB.Math.clamp(y[1], -1, 1);
      let boost = y[2] > 0.42 && thrust > 0;

      if (s.def.hasShield === false) {
        s.controls.shield = false;
      } else {
        if (y[3] > 0.18) s.controls.shield = true;
        else if (y[3] < -0.18) s.controls.shield = false;
      }

      let firePrimary = y[4] > 0.05;
      let fireSecondary = y[5] > 0.05;

      const leadT = Math.max(0, Math.min(1.2, (dist / 580) * (0.5 + 0.5 * y[6])));
      s.controls.aimWorldX = target.body.x + target.body.vx * leadT;
      s.controls.aimWorldY = target.body.y + target.body.vy * leadT;

      // Hard Safety Rail 2: Asteroid & Starbase Obstacle Avoidance Override
      const starbase = convoy ? convoy.starbase : null;
      const avoid = this.helper._computeObstacleAvoidance(asteroids, starbase);
      const avoidMag = Math.hypot(avoid.x, avoid.y);
      if (avoidMag > 0.28) {
        const avoidAngle = Math.atan2(avoid.y, avoid.x);
        const avoidTurn = this.helper._steerToward(avoidAngle);
        const blend = HB.Math.clamp(avoidMag * 0.72, 0.35, 0.94);
        turn = turn * (1 - blend) + avoidTurn * blend;
        thrust = Math.max(thrust, 0.72);
        if (avoidMag > 0.85) {
          firePrimary = false;
          fireSecondary = false;
        }
      }

      // Gentle Planetary Pull-Up Blend when dipping near safe orbital floor
      if (planetSafe.active) {
        const climbTurn = this.helper._steerToward(planetSafe.climbAngle);
        const blend = HB.Math.clamp(0.4 + planetSafe.urgency * 0.55, 0.4, 0.9);
        turn = turn * (1 - blend) + climbTurn * blend;
        thrust = Math.max(thrust, 0.85);
        if (planetSafe.forceBoost) boost = true;
      }

      // Hold expensive shots if blocked squarely by asteroid/planet horizon
      if ((firePrimary || fireSecondary) && !this.helper._hasClearLOS(target, asteroids, planets)) {
        firePrimary = false;
        fireSecondary = false;
      }

      s.controls.turn = HB.Math.clamp(turn, -1, 1);
      s.controls.thrust = thrust;
      s.controls.boost = boost;
      s.controls.firePrimary = firePrimary;
      s.controls.fireSecondary = fireSecondary;

      this.state =
        this.difficulty === 'rookie'
          ? 'NEURAL ROOKIE'
          : this.difficulty === 'veteran'
            ? 'NEURAL VET'
            : 'NEURAL ACE';
    }
  }

  /**
   * Look up a matching trained genome from HB.Data.NEURAL_PILOT_WEIGHTS (if loaded).
   * Returns Float32Array(423) or null.
   */
  function findTrainedGenome(ship, difficulty) {
    const bank = HB.Data && HB.Data.NEURAL_PILOT_WEIGHTS;
    if (!bank || !ship || !ship.weapons || ship.weapons.length === 0) return null;
    // Legacy 18->16->7 neural weights were trained strictly for shieldless Fighters;
    // Bombers & multi-mount Warships (Corvette/Frigate/Destroyer/Cruiser) use dedicated tactical controllers.
    if (!ship.def || ship.def.shipClass !== 'Fighter') return null;

    const tier = difficulty === 'rookie' || difficulty === 'veteran' ? difficulty : 'ace';
    for (let i = 0; i < ship.weapons.length; i++) {
      const sl = ship.weapons[i];
      if (sl.controlGroup === 'auto') continue;
      const wid =
        HB.Data && typeof HB.Data.resolveLegacyWeaponId === 'function'
          ? HB.Data.resolveLegacyWeaponId(sl.weaponId)
          : sl.weaponId;
      const entry = bank[wid];
      if (entry && entry[tier] && entry[tier].length === GENOME_LEN) {
        return new Float32Array(entry[tier]);
      }
    }
    return null;
  }

  NeuralPilot.findTrainedGenome = findTrainedGenome;
  HB.NeuralPilot = NeuralPilot;
})(window);
