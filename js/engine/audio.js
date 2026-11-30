(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  /**
   * Zero-dependency Procedural Web Audio Engine for Hullbreaker.
   * Synthesizes all weapon, shield, directional impact, thruster, and explosion SFX
   * using Web Audio oscillators + filtered noise buffers, with scale-aware pitch shifting
   * (ready for Corvettes, Cruisers, and Dreadnoughts) and subtle spatial panning.
   */
  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.compressor = null;
      this.noiseBuffer = null;

      this.muted = false;
      this.masterVolume = 0.55;
      this.unlocked = false;

      // Continuous player engine / boost / shield hum nodes
      this.engineNodes = null;
    }

    /** Lazily initialize & unlock AudioContext on first user gesture */
    unlock() {
      if (this.unlocked && this.ctx) {
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return true;
      }

      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return false;

      try {
        this.ctx = new AudioCtx();

        // Dynamics compressor keeps intense multi-rocket exchanges clean & punchy
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.setValueAtTime(-14, this.ctx.currentTime);
        this.compressor.knee.setValueAtTime(16, this.ctx.currentTime);
        this.compressor.ratio.setValueAtTime(6, this.ctx.currentTime);
        this.compressor.attack.setValueAtTime(0.004, this.ctx.currentTime);
        this.compressor.release.setValueAtTime(0.16, this.ctx.currentTime);

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.setValueAtTime(
          this.muted ? 0 : this.masterVolume,
          this.ctx.currentTime
        );

        this.compressor.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);

        this.noiseBuffer = this._createNoiseBuffer(1.5);
        this._initContinuousBeds();

        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        this.unlocked = true;
        return true;
      } catch (_err) {
        return false;
      }
    }

    _createNoiseBuffer(durationSec) {
      const sampleRate = this.ctx.sampleRate;
      const length = Math.floor(sampleRate * durationSec);
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      return buffer;
    }

    _initContinuousBeds() {
      const now = this.ctx.currentTime;

      // Thruster / Boost filtered noise loop
      const thrustSrc = this.ctx.createBufferSource();
      thrustSrc.buffer = this.noiseBuffer;
      thrustSrc.loop = true;

      const thrustFilter = this.ctx.createBiquadFilter();
      thrustFilter.type = 'lowpass';
      thrustFilter.frequency.setValueAtTime(160, now);
      thrustFilter.Q.setValueAtTime(1.2, now);

      const thrustGain = this.ctx.createGain();
      thrustGain.gain.setValueAtTime(0, now);

      thrustSrc.connect(thrustFilter);
      thrustFilter.connect(thrustGain);
      thrustGain.connect(this.compressor);
      thrustSrc.start(now);

      // Subtle Front Shield harmonic shimmer loop
      const shieldOsc = this.ctx.createOscillator();
      shieldOsc.type = 'sine';
      shieldOsc.frequency.setValueAtTime(172, now);

      const shieldOsc2 = this.ctx.createOscillator();
      shieldOsc2.type = 'triangle';
      shieldOsc2.frequency.setValueAtTime(258, now);

      const shieldGain = this.ctx.createGain();
      shieldGain.gain.setValueAtTime(0, now);

      shieldOsc.connect(shieldGain);
      shieldOsc2.connect(shieldGain);
      shieldGain.connect(this.compressor);
      shieldOsc.start(now);
      shieldOsc2.start(now);

      this.engineNodes = {
        thrustFilter,
        thrustGain,
        shieldOsc,
        shieldOsc2,
        shieldGain
      };
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      if (this.ctx && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(
          this.muted ? 0 : this.masterVolume,
          now,
          0.02
        );
      }
      return this.muted;
    }

    toggleMute() {
      return this.setMuted(!this.muted);
    }

    /** Compute subtle spatial pan (-0.75..0.75) and distance volume factor (0.2..1.0) */
    _computeSpatial(worldX, worldY, camera) {
      if (!camera || worldX === undefined || worldY === undefined) {
        return { pan: 0, gain: 1 };
      }
      const dx = worldX - camera.x;
      const dy = worldY - camera.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const pan = HB.Math.clamp(dx / 650, -0.75, 0.75);
      const gain = HB.Math.clamp(1 - dist / 2200, 0.22, 1);
      return { pan, gain };
    }

    /** Scale-aware pitch multiplier: heavier ship classes sound deeper */
    _scalePitch(scale) {
      const s = Math.max(0.5, scale || 1);
      return HB.Math.clamp(1 / Math.pow(s, 0.24), 0.35, 1.15);
    }

    /** Create an output node optionally routed through StereoPannerNode */
    _createOutNode(pan, gainVal) {
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(gainVal, this.ctx.currentTime);
      if (typeof this.ctx.createStereoPanner === 'function' && Math.abs(pan) > 0.01) {
        const panner = this.ctx.createStereoPanner();
        panner.pan.setValueAtTime(pan, this.ctx.currentTime);
        g.connect(panner);
        panner.connect(this.compressor);
      } else {
        g.connect(this.compressor);
      }
      return g;
    }

    _canPlay() {
      return this.unlocked && this.ctx && !this.muted && this.ctx.state === 'running';
    }

    /** Smoothly update continuous player thruster, boost, and shield hum */
    updateContinuous(player, isPlaying) {
      if (!this.engineNodes || !this.ctx) return;
      const now = this.ctx.currentTime;
      const active = isPlaying && !this.muted && player && player.alive;

      const targetThrustGain = !active
        ? 0
        : player.boosting
          ? 0.095
          : player.thrustingForward
            ? 0.036
            : player.thrustingReverse
              ? 0.022
              : 0;

      const targetThrustFreq = !active
        ? 140
        : player.boosting
          ? 520
          : player.thrustingForward
            ? 210
            : 290;

      this.engineNodes.thrustGain.gain.setTargetAtTime(targetThrustGain, now, 0.05);
      this.engineNodes.thrustFilter.frequency.setTargetAtTime(targetThrustFreq, now, 0.06);

      const targetShieldGain = active && player.shieldActive ? 0.032 : 0;
      this.engineNodes.shieldGain.gain.setTargetAtTime(targetShieldGain, now, 0.04);
    }

    /** Rising electromagnetic capacitor whine during Railgun charge telegraph */
    playRailgunCharge(scale, worldX, worldY, camera, duration) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const dur = duration || 0.38;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const pitch = this._scalePitch(scale);
      const out = this._createOutNode(spatial.pan, 0.2 * spatial.gain);

      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(190 * pitch, now);
      osc.frequency.exponentialRampToValueAtTime(1280 * pitch, now + dur);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(420 * pitch, now);
      filter.frequency.exponentialRampToValueAtTime(2200 * pitch, now + dur);
      filter.Q.setValueAtTime(2.6, now);

      g.gain.setValueAtTime(0.01, now);
      g.gain.linearRampToValueAtTime(0.65, now + dur * 0.85);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur + 0.02);

      osc.connect(filter);
      filter.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + dur + 0.03);
    }

    /** Dramatic booster ignition roar when Two-Stage Salvo Rockets light their main motor */
    playRocketIgnition(scale, worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const pitch = this._scalePitch(scale) * HB.Math.randRange(0.95, 1.05);
      const out = this._createOutNode(spatial.pan, 0.34 * spatial.gain);

      // Low ignition punch
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(115 * pitch, now);
      osc.frequency.exponentialRampToValueAtTime(52 * pitch, now + 0.22);
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(480, now);
      g.gain.setValueAtTime(0.55, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(flt);
      flt.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + 0.25);

      // Fierce rocket booster exhaust roar
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const nf = this.ctx.createBiquadFilter();
      nf.type = 'bandpass';
      nf.frequency.setValueAtTime(520 * pitch, now);
      nf.frequency.exponentialRampToValueAtTime(1950 * pitch, now + 0.14);
      nf.frequency.exponentialRampToValueAtTime(750 * pitch, now + 0.32);
      nf.Q.setValueAtTime(0.85, now);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.01, now);
      ng.gain.linearRampToValueAtTime(0.75, now + 0.03);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      noise.connect(nf);
      nf.connect(ng);
      ng.connect(out);
      noise.start(now);
      noise.stop(now + 0.36);
    }

    /** Crisp mid-air shootdown crack + chime when a Swarm Missile is intercepted by gunfire */
    playMissileIntercept(worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const out = this._createOutNode(spatial.pan, 0.26 * spatial.gain);

      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(1500, now);
      flt.frequency.exponentialRampToValueAtTime(420, now + 0.11);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.65, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      noise.connect(flt);
      flt.connect(ng);
      ng.connect(out);
      noise.start(now);
      noise.stop(now + 0.13);

      const ping = this.ctx.createOscillator();
      const pg = this.ctx.createGain();
      ping.type = 'sine';
      ping.frequency.setValueAtTime(1060, now + 0.01);
      ping.frequency.exponentialRampToValueAtTime(1540, now + 0.08);
      pg.gain.setValueAtTime(0.38, now + 0.01);
      pg.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      ping.connect(pg);
      pg.connect(out);
      ping.start(now + 0.01);
      ping.stop(now + 0.14);
    }

    /** Modular weapon firing audio driven by weapon.category / id */
    playWeaponFire(weaponDef, scale, worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const pitch = this._scalePitch(scale) * HB.Math.randRange(0.95, 1.05);

      if (weaponDef.category === 'kinetic' || weaponDef.id === 'railgun') {
        // Thunderous electromagnetic railgun crack + sub punch + metallic ring
        const out = this._createOutNode(spatial.pan, 0.44 * spatial.gain);

        const sub = this.ctx.createOscillator();
        const subG = this.ctx.createGain();
        sub.type = 'triangle';
        sub.frequency.setValueAtTime(220 * pitch, now);
        sub.frequency.exponentialRampToValueAtTime(36 * pitch, now + 0.24);
        subG.gain.setValueAtTime(0.95, now);
        subG.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
        sub.connect(subG);
        subG.connect(out);
        sub.start(now);
        sub.stop(now + 0.27);

        const noise = this.ctx.createBufferSource();
        noise.buffer = this.noiseBuffer;
        const nFlt = this.ctx.createBiquadFilter();
        nFlt.type = 'highpass';
        nFlt.frequency.setValueAtTime(1100, now);
        const nG = this.ctx.createGain();
        nG.gain.setValueAtTime(0.85, now);
        nG.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        noise.connect(nFlt);
        nFlt.connect(nG);
        nG.connect(out);
        noise.start(now);
        noise.stop(now + 0.15);

        const ring = this.ctx.createOscillator();
        const rG = this.ctx.createGain();
        ring.type = 'sine';
        ring.frequency.setValueAtTime(1680 * pitch, now);
        ring.frequency.exponentialRampToValueAtTime(640 * pitch, now + 0.22);
        rG.gain.setValueAtTime(0.32, now);
        rG.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        ring.connect(rG);
        rG.connect(out);
        ring.start(now);
        ring.stop(now + 0.25);
      } else if (weaponDef.category === 'missile' || weaponDef.id === 'swarm_missile') {
        // Staccato Robotech micro-missile pod ripple hiss + tiny seeker chirp
        const out = this._createOutNode(spatial.pan, 0.21 * spatial.gain);

        const chirp = this.ctx.createOscillator();
        const cg = this.ctx.createGain();
        chirp.type = 'sine';
        chirp.frequency.setValueAtTime(1320 * pitch, now);
        chirp.frequency.exponentialRampToValueAtTime(1760 * pitch, now + 0.045);
        cg.gain.setValueAtTime(0.24, now);
        cg.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
        chirp.connect(cg);
        cg.connect(out);
        chirp.start(now);
        chirp.stop(now + 0.06);

        const noise = this.ctx.createBufferSource();
        noise.buffer = this.noiseBuffer;
        const flt = this.ctx.createBiquadFilter();
        flt.type = 'bandpass';
        flt.frequency.setValueAtTime(1550 * pitch, now);
        flt.frequency.exponentialRampToValueAtTime(2800 * pitch, now + 0.13);
        flt.Q.setValueAtTime(1.6, now);
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.01, now);
        ng.gain.linearRampToValueAtTime(0.48, now + 0.015);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        noise.connect(flt);
        flt.connect(ng);
        ng.connect(out);
        noise.start(now);
        noise.stop(now + 0.16);
      } else if (weaponDef.category === 'ordnance' || weaponDef.id === 'dumbfire_rocket') {
        // Stage-1 pneumatic pod cold-launch clunk + short hiss (before Stage-2 ignition roar!)
        const out = this._createOutNode(spatial.pan, 0.24 * spatial.gain);

        const osc = this.ctx.createOscillator();
        const oscGain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(195 * pitch, now);
        osc.frequency.exponentialRampToValueAtTime(72 * pitch, now + 0.09);
        oscGain.gain.setValueAtTime(0.72, now);
        oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        osc.connect(oscGain);
        oscGain.connect(out);
        osc.start(now);
        osc.stop(now + 0.11);

        const noise = this.ctx.createBufferSource();
        noise.buffer = this.noiseBuffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.setValueAtTime(1100, now);
        const nGain = this.ctx.createGain();
        nGain.gain.setValueAtTime(0.28, now);
        nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        noise.connect(filter);
        filter.connect(nGain);
        nGain.connect(out);
        noise.start(now);
        noise.stop(now + 0.1);
      } else {
        // Plasma / energy pulse bolt
        const out = this._createOutNode(spatial.pan, 0.22 * spatial.gain);

        const osc = this.ctx.createOscillator();
        const oscGain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(760 * pitch, now);
        osc.frequency.exponentialRampToValueAtTime(210 * pitch, now + 0.11);
        oscGain.gain.setValueAtTime(0.7, now);
        oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.connect(oscGain);
        oscGain.connect(out);
        osc.start(now);
        osc.stop(now + 0.13);

        const snap = this.ctx.createOscillator();
        const snapGain = this.ctx.createGain();
        snap.type = 'sine';
        snap.frequency.setValueAtTime(1420 * pitch, now);
        snap.frequency.exponentialRampToValueAtTime(480 * pitch, now + 0.055);
        snapGain.gain.setValueAtTime(0.32, now);
        snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
        snap.connect(snapGain);
        snapGain.connect(out);
        snap.start(now);
        snap.stop(now + 0.065);
      }
    }

    /** Smooth energy-up chime when Q-Shield engages */
    playShieldEngage(scale, worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const pitch = this._scalePitch(scale);
      const out = this._createOutNode(spatial.pan, 0.16 * spatial.gain);

      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(240 * pitch, now);
      osc.frequency.exponentialRampToValueAtTime(460 * pitch, now + 0.11);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.7, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + 0.15);
    }

    /** Crisp crystalline deflect when Q-Shield absorbs a hit */
    playShieldBlock(scale, worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const pitch = this._scalePitch(scale) * HB.Math.randRange(0.96, 1.04);
      const out = this._createOutNode(spatial.pan, 0.28 * spatial.gain);

      const freqs = [660 * pitch, 990 * pitch];
      for (let i = 0; i < freqs.length; i++) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = i === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freqs[i], now);
        osc.frequency.exponentialRampToValueAtTime(freqs[i] * 1.18, now + 0.06);
        osc.frequency.exponentialRampToValueAtTime(freqs[i] * 0.88, now + 0.22);
        g.gain.setValueAtTime(i === 0 ? 0.55 : 0.35, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.24);
      }

      // Soft energy-absorb thud
      const sub = this.ctx.createOscillator();
      const subG = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(150 * pitch, now);
      sub.frequency.exponentialRampToValueAtTime(75 * pitch, now + 0.12);
      subG.gain.setValueAtTime(0.45, now);
      subG.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      sub.connect(subG);
      subG.connect(out);
      sub.start(now);
      sub.stop(now + 0.14);
    }

    /** Distinct descending overload crack when Q-Shield breaks from zero energy */
    playShieldBreak(scale, worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const pitch = this._scalePitch(scale);
      const out = this._createOutNode(spatial.pan, 0.38 * spatial.gain);

      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(520 * pitch, now);
      osc.frequency.exponentialRampToValueAtTime(88 * pitch, now + 0.36);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1800, now);
      filter.frequency.exponentialRampToValueAtTime(280, now + 0.36);
      g.gain.setValueAtTime(0.6, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

      osc.connect(filter);
      filter.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + 0.4);

      // Electric discharge crackle
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const nFilter = this.ctx.createBiquadFilter();
      nFilter.type = 'highpass';
      nFilter.frequency.setValueAtTime(900, now);
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.45, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      noise.connect(nFilter);
      nFilter.connect(nGain);
      nGain.connect(out);
      noise.start(now);
      noise.stop(now + 0.24);
    }

    /** Directional hull impact audio: FRONT (thud) vs SIDE FLANK (metallic crunch) vs REAR CRIT (heavy punch + crit ping) */
    playHullHit(arc, weaponDef, scale, worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const pitch = this._scalePitch(scale) * HB.Math.randRange(0.95, 1.05);
      const isHeavy = weaponDef && weaponDef.category === 'ordnance';
      const isRear = arc === 'REAR';
      const isSide = arc === 'SIDE';

      const baseVol = (isHeavy ? 0.38 : 0.26) * (isRear ? 1.2 : isSide ? 1.08 : 0.95);
      const out = this._createOutNode(spatial.pan, baseVol * spatial.gain);

      // Hull body punch
      const punch = this.ctx.createOscillator();
      const punchG = this.ctx.createGain();
      punch.type = isHeavy ? 'triangle' : 'sine';
      const startHz = (isHeavy ? 145 : 210) * pitch;
      punch.frequency.setValueAtTime(startHz, now);
      punch.frequency.exponentialRampToValueAtTime(42 * pitch, now + (isHeavy ? 0.2 : 0.12));
      punchG.gain.setValueAtTime(0.85, now);
      punchG.gain.exponentialRampToValueAtTime(0.001, now + (isHeavy ? 0.22 : 0.13));
      punch.connect(punchG);
      punchG.connect(out);
      punch.start(now);
      punch.stop(now + 0.24);

      // Armor impact crunch noise
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const nFilter = this.ctx.createBiquadFilter();
      nFilter.type = 'bandpass';
      nFilter.frequency.setValueAtTime(isRear ? 1350 : isSide ? 1100 : 720, now);
      nFilter.Q.setValueAtTime(1.4, now);
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(isHeavy ? 0.65 : 0.42, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + (isHeavy ? 0.18 : 0.1));
      noise.connect(nFilter);
      nFilter.connect(nGain);
      nGain.connect(out);
      noise.start(now);
      noise.stop(now + 0.2);

      // Tactile directional bonus feedback ping for Flank / Rear Crits
      if (isSide || isRear) {
        const ping = this.ctx.createOscillator();
        const pingG = this.ctx.createGain();
        ping.type = 'triangle';
        const f1 = isRear ? 920 : 690;
        ping.frequency.setValueAtTime(f1, now);
        if (isRear) {
          ping.frequency.setValueAtTime(1240, now + 0.045);
        }
        pingG.gain.setValueAtTime(isRear ? 0.36 : 0.22, now);
        pingG.gain.exponentialRampToValueAtTime(0.001, now + (isRear ? 0.17 : 0.11));
        ping.connect(pingG);
        pingG.connect(out);
        ping.start(now);
        ping.stop(now + 0.18);
      }
    }

    /** Metallic bump on ship-to-ship collision */
    playShipCollision(impactSpeed, worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const intensity = HB.Math.clamp(impactSpeed / 360, 0.2, 1);
      const out = this._createOutNode(spatial.pan, 0.28 * intensity * spatial.gain);

      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(125, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.16);
      g.gain.setValueAtTime(0.8, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + 0.19);
    }

    /** Layered sub-bass + debris roar ship destruction explosion */
    playExplosion(scale, worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const pitch = this._scalePitch(scale);
      const out = this._createOutNode(spatial.pan, 0.55 * spatial.gain);

      // Deep sub-bass core shockwave
      const sub = this.ctx.createOscillator();
      const subG = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(110 * pitch, now);
      sub.frequency.exponentialRampToValueAtTime(24 * pitch, now + 0.72);
      subG.gain.setValueAtTime(0.95, now);
      subG.gain.exponentialRampToValueAtTime(0.001, now + 0.78);
      sub.connect(subG);
      subG.connect(out);
      sub.start(now);
      sub.stop(now + 0.8);

      // Swept lowpass explosion roar
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1150 * pitch, now);
      filter.frequency.exponentialRampToValueAtTime(110 * pitch, now + 0.85);
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.85, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(out);
      noise.start(now);
      noise.stop(now + 0.92);
    }

    /** Crisp low-volume relay click on weapon swap */
    playWeaponSwitch() {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const out = this._createOutNode(0, 0.12);
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.exponentialRampToValueAtTime(1180, now + 0.032);
      g.gain.setValueAtTime(0.6, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + 0.045);
    }

    /** Clean tactical cadence on Victory or Defeat */
    playMatchResult(isVictory) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const out = this._createOutNode(0, 0.2);
      const notes = isVictory ? [392, 523.25, 659.25] : [349.23, 311.13, 233.08];

      notes.forEach((freq, idx) => {
        const t = now + idx * 0.12;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.55, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
        osc.connect(g);
        g.connect(out);
        osc.start(t);
        osc.stop(t + 0.36);
      });
    }
  }

  HB.AudioEngine = AudioEngine;
})(window);
