'use strict';

/**
 * Shared evolutionary neural pilot genome, controller, and fitness helpers
 * used by `tools/balance/evolve_pilot.js` and `tools/balance/evolve_worker.js`.
 *
 * Compact MLP policy: 18 inputs -> 16 hidden (tanh) -> 7 outputs (423 floats).
 */

const N_IN = 18;
const N_HID = 16;
const N_OUT = 7;
const GENOME_LEN = N_IN * N_HID + N_HID + N_HID * N_OUT + N_OUT;

function createRandomGenome(rng, scale = 0.55) {
  const g = new Float32Array(GENOME_LEN);
  for (let i = 0; i < GENOME_LEN; i++) {
    // Approx normal via sum of 3 uniforms
    const n = (rng() + rng() + rng() - 1.5) * 1.15;
    g[i] = n * scale;
  }
  return g;
}

function mutateGenome(parent, rng, sigma, mutRate = 0.35) {
  const child = new Float32Array(parent.length);
  for (let i = 0; i < parent.length; i++) {
    let v = parent[i];
    if (rng() < mutRate) {
      const n = (rng() + rng() + rng() - 1.5) * 1.15;
      v += n * sigma;
      if (v > 4.5) v = 4.5;
      else if (v < -4.5) v = -4.5;
    }
    child[i] = v;
  }
  return child;
}

function crossoverGenome(a, b, rng) {
  const child = new Float32Array(a.length);
  for (let i = 0; i < a.length; i++) {
    child[i] = rng() < 0.5 ? a[i] : b[i];
  }
  return child;
}

function snapshotGenome(genome, decimals = 3) {
  return Array.from(genome, (v) => Number(v.toFixed(decimals)));
}

function computePilotFitness({ won, lost, enemyDmgPct, myHullPct, shieldDrained, duration }) {
  // Smooth shaping fitness: rewards kills, fast wins, hull preserved, damage & shield drain
  return (
    (won ? 120 : lost ? -40 : 0) +
    enemyDmgPct * 75 +
    myHullPct * 40 +
    Math.min(30, shieldDrained * 0.08) -
    (won ? duration * 0.45 : 0)
  );
}

function computeAntiPacifismFitness({
  won,
  lost,
  enemyDmgPct,
  aHullPct,
  shieldDrained,
  duration,
  maxSec,
  farFrac
}) {
  // Anti-Pacifism Shaping Fitness:
  // 1. Hull preservation bonus is strictly gated on real combat engagement (0 dmg = 0 survival credit!)
  // 2. Continuous cowardice penalty for lingering outside effective engagement range (>820m / >1050m)
  // 3. Stalemate penalty if match times out with <20% hull damage & <60 shield drained
  // 4. Strong kill + fast-TTK bonus so Aces actively finish opponents instead of kiting out the clock
  const combatEngagement = Math.min(1, enemyDmgPct / 0.35 + shieldDrained / 140);
  const survivalBonus = aHullPct * 34 * combatEngagement;
  const cowardicePenalty = farFrac * 62;
  const stalematePenalty = !won && !lost && enemyDmgPct < 0.2 && shieldDrained < 60 ? 38 : 0;
  const speedBonus = won ? Math.max(0, maxSec - duration) * 0.85 : 0;

  return (
    (won ? 140 : lost ? -40 : 0) +
    enemyDmgPct * 95 +
    survivalBonus +
    Math.min(34, shieldDrained * 0.11) +
    speedBonus -
    cowardicePenalty -
    stalematePenalty
  );
}

class NeuralPilotController {
  constructor(ship, genome, HB, opts = {}) {
    this.ship = ship;
    this.genome = genome;
    this.HB = HB;
    this.inputs = new Float32Array(N_IN);
    this.hidden = new Float32Array(N_HID);
    this.outputs = new Float32Array(N_OUT);
    this.state = 'NEURAL_ACE';
    this._initReady = opts.initReady != null ? opts.initReady : -1;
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

  update(dt, ships, projectiles, asteroids) {
    const s = this.ship;
    if (!s || !s.alive) return;

    let target = null;
    let bestD = Infinity;
    for (let i = 0; i < ships.length; i++) {
      const cand = ships[i];
      if (!cand.alive || cand.team === s.team) continue;
      const d = Math.hypot(cand.body.x - s.body.x, cand.body.y - s.body.y);
      if (d < bestD) {
        bestD = d;
        target = cand;
      }
    }
    if (!target) {
      s.controls.thrust = 0;
      s.controls.turn = 0;
      s.controls.boost = false;
      s.controls.firePrimary = false;
      s.controls.fireSecondary = false;
      return;
    }

    const dx = target.body.x - s.body.x;
    const dy = target.body.y - s.body.y;
    const dist = Math.max(1, bestD);
    const angleToTarget = Math.atan2(dy, dx);
    const relBearing = this.HB.Math.angleDelta(s.body.angle, angleToTarget);
    const enemyToMe = Math.atan2(-dy, -dx);
    const enemyFacingRel = this.HB.Math.angleDelta(target.body.angle, enemyToMe);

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
    for (let i = 0; i < projectiles.length; i++) {
      const p = projectiles[i];
      if (!p.alive || p.team === s.team) continue;
      const pdx = s.body.x - p.x;
      const pdy = s.body.y - p.y;
      const pd = Math.hypot(pdx, pdy);
      if (pd < 360) {
        const dot =
          (p.vx * pdx + p.vy * pdy) / (Math.max(1, Math.hypot(p.vx, p.vy)) * Math.max(1, pd));
        if (dot > 0.72) threat = Math.max(threat, 1 - pd / 360);
      }
    }

    let priReady = this._initReady;
    let secReady = this._initReady;
    for (let i = 0; i < s.weapons.length; i++) {
      const sl = s.weapons[i];
      const ready = sl.cooldownTimer <= 0.05 ? 1 : -1;
      if (sl.controlGroup === 'primary') priReady = Math.max(priReady, ready);
      if (sl.controlGroup === 'secondary') secReady = Math.max(secReady, ready);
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
    x[14] = s.shieldActive ? 1 : -1;
    x[15] = threat * 2 - 1;
    x[16] = priReady;
    x[17] = secReady;

    this._evalNet();
    const y = this.outputs;

    const thrustRaw = y[0];
    s.controls.thrust = thrustRaw > 0.15 ? 1 : thrustRaw < -0.35 ? -1 : 0;
    s.controls.turn = y[1];
    s.controls.boost = y[2] > 0.42 && s.controls.thrust > 0;

    // Hysteresis on shield toggle to prevent 60Hz flickering
    if (y[3] > 0.18) s.controls.shield = true;
    else if (y[3] < -0.18) s.controls.shield = false;

    s.controls.firePrimary = y[4] > 0.05;
    s.controls.fireSecondary = y[5] > 0.05;

    const leadT = Math.max(0, Math.min(1.2, (dist / 580) * (0.5 + 0.5 * y[6])));
    s.controls.aimWorldX = target.body.x + target.body.vx * leadT;
    s.controls.aimWorldY = target.body.y + target.body.vy * leadT;
  }
}

module.exports = {
  N_IN,
  N_HID,
  N_OUT,
  GENOME_LEN,
  createRandomGenome,
  mutateGenome,
  crossoverGenome,
  snapshotGenome,
  computePilotFitness,
  computeAntiPacifismFitness,
  NeuralPilotController
};
