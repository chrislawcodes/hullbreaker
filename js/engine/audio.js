(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  /** Declarative pure-data recipes for one-shot SFX played via AudioEngine._playRecipe. */
  const SFX_RECIPES = {
    railgunCharge: {
      gain: 0.34,
      defaultDuration: 0.36,
      steps: [
        {
          kind: 'tone',
          type: 'sawtooth',
          f0: 90,
          f1: 340,
          useDuration: true,
          gain: 0.58,
          delay: 0,
          flt: { type: 'lowpass', f0: 540, f1: 1100, Q: 2.4 },
          atk: 0.04
        }
      ]
    },
    missileIntercept: {
      useScale: false,
      gain: 0.28,
      outOpts: { hero: false },
      steps: [
        { kind: 'noise', f0: 1100, f1: 340, Q: 1.1, type: 'bandpass', dur: 0.11, gain: 0.72, delay: 0, atk: 0.003, useBrown: true },
        { kind: 'tone', type: 'triangle', f0: 460, f1: 680, dur: 0.075, gain: 0.32, delay: 0.01, flt: null, atk: 0.004 }
      ]
    },
    repulsorWave: {
      combat: { amount: 0.14, major: false },
      pitchJitter: [0.95, 1.05],
      gain: 0.54,
      steps: [
        { kind: 'tone', type: 'sine', f0: 160, f1: 24, dur: 0.4, gain: 0.98, delay: 0, flt: null, atk: 0.004 },
        { kind: 'noise', f0: 880, f1: 180, Q: 0.75, type: 'lowpass', dur: 0.34, gain: 0.8, delay: 0, atk: 0.008, useBrown: true }
      ]
    },
    plasmaOrbBurst: {
      combat: { amount: 0.13, major: false },
      gain: 0.42,
      steps: [
        { kind: 'tone', type: 'sine', f0: 155, f1: 36, dur: 0.32, gain: 0.92, delay: 0, flt: null, atk: 0.004 },
        { kind: 'noise', f0: 980, f1: 260, Q: 1.1, type: 'lowpass', dur: 0.26, gain: 0.72, delay: 0, atk: 0.004, useBrown: true }
      ]
    },
    mineExplosion: {
      gain: 0.5,
      steps: [
        { kind: 'tone', type: 'sine', f0: 130, f1: 26, dur: 0.44, gain: 0.96, delay: 0, flt: null, atk: 0.004 },
        { kind: 'noise', f0: 960, f1: 160, Q: 0.65, type: 'lowpass', dur: 0.46, gain: 0.88, delay: 0, atk: 0.003, useBrown: true }
      ]
    },
    flakAirburst: {
      pitchJitter: [0.93, 1.07],
      gain: 0.44,
      steps: [
        { kind: 'tone', type: 'triangle', f0: 125, f1: 42, dur: 0.14, gain: 0.86, delay: 0, flt: null, atk: 0.003 },
        { kind: 'noise', f0: 1180, f1: 300, Q: 0.7, type: 'bandpass', dur: 0.2, gain: 0.9, delay: 0, atk: 0.003, useBrown: false }
      ]
    },
    vortexBloom: {
      gain: 0.46,
      steps: [
        { kind: 'tone', type: 'sine', f0: 145, f1: 34, dur: 0.52, gain: 0.92, delay: 0, flt: null, atk: 0.04 },
        { kind: 'fm', type: 'triangle', f0: 115, f1: 64, modF: 9, depth: 34, lpF: 440, dur: 0.72, gain: 0.65, delay: 0.04 }
      ]
    },
    tetherSnap: {
      useScale: false,
      gain: 0.28,
      steps: [
        { kind: 'tone', type: 'triangle', f0: 380, f1: 95, dur: 0.14, gain: 0.75, delay: 0, flt: { type: 'lowpass', f0: 780, Q: 1.4 }, atk: 0.004 }
      ]
    },
    lanceCharge: {
      gain: 0.36,
      defaultDuration: 0.38,
      steps: [
        {
          kind: 'tone',
          type: 'sawtooth',
          f0: 95,
          f1: 280,
          useDuration: true,
          gain: 0.65,
          delay: 0,
          flt: { type: 'lowpass', f0: 420, f1: 1100, Q: 2.2 },
          atk: 0.04
        }
      ]
    },
    particleLanceFire: {
      combat: { amount: 0.14, major: false, kind: 'fire' },
      gain: 0.54,
      steps: [
        { kind: 'tone', type: 'sine', f0: 155, f1: 26, dur: 0.36, gain: 0.98, delay: 0, flt: null, atk: 0.003 },
        { kind: 'noise', f0: 1200, f1: 260, Q: 0.75, type: 'lowpass', dur: 0.3, gain: 0.86, delay: 0, atk: 0.002, useBrown: true }
      ]
    },
    rotarySpinUp: {
      gain: 0.28,
      steps: [
        {
          kind: 'tone',
          type: 'sawtooth',
          f0: 85,
          f1: 195,
          dur: 0.38,
          gain: 0.62,
          delay: 0,
          flt: { type: 'lowpass', f0: 460, f1: 780, Q: 2.0 },
          atk: 0.06
        }
      ]
    },
    plasmaMortarBurst: {
      combat: { amount: 0.18, major: false, kind: 'hit' },
      gain: 0.48,
      steps: [
        { kind: 'tone', type: 'sine', f0: 140, f1: 30, dur: 0.44, gain: 0.96, delay: 0, flt: null, atk: 0.004 },
        { kind: 'formant', type: 'triangle', p0: 220, p1: 82, formA: 320, formB: 580, Q: 2.4, dur: 0.34, gain: 0.65, delay: 0 },
        { kind: 'noise', f0: 920, f1: 240, Q: 0.8, type: 'lowpass', dur: 0.32, gain: 0.68, delay: 0, atk: 0.004, useBrown: true }
      ]
    },
    siegeTorpedoExplosion: {
      combat: { amount: 0.32, major: true, kind: 'hit' },
      gain: 0.58,
      steps: [
        { kind: 'tone', type: 'sine', f0: 105, f1: 22, dur: 0.68, gain: 1.0, delay: 0, flt: null, atk: 0.004 },
        { kind: 'noise', f0: 980, f1: 110, Q: 0.6, type: 'lowpass', dur: 0.72, gain: 0.92, delay: 0, atk: 0.004, useBrown: true }
      ]
    }
  };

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
      this.busInput = null;
      this.noiseBuffer = null;
      this.brownBuffer = null;

      this.muted = false;
      this.musicMuted = false;
      this.masterVolume = 0.62;
      this.musicVolume = 0.64;
      this.unlocked = false;

      // Continuous player engine / boost / shield hum nodes & Grand Orchestral Adaptive Score engine
      this.engineNodes = null;
      this.music = null;
      this.sfxHeroBus = null;
      this.sfxWorldBus = null;
      this._lastShrapnelHitTime = -1;
      this._lastRapidHitTime = -1;
      this._rapidVoiceTimes = {};
      this._playerBurstCount = 0;
      this._lastPlayerShotTime = -99;
      this._shotRoundRobin = 0;
    }

    _makeSaturatorCurve(drive) {
      const n = 512;
      const curve = new Float32Array(n);
      const norm = Math.tanh(drive);
      for (let i = 0; i < n; i++) {
        const x = (i * 2) / n - 1;
        curve[i] = Math.tanh(x * drive) / norm;
      }
      return curve;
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
        const now = this.ctx.currentTime;

        // Warm Cinema Master SFX Bus: carved for orchestral clarity (crisp fighter transients above cellos,
        // controlled low-end punch so sub-bass is reserved for ordnance & explosions)
        const sat = this.ctx.createWaveShaper();
        sat.curve = this._makeSaturatorCurve(1.36);
        sat.oversample = '2x';

        const lowShelf = this.ctx.createBiquadFilter();
        lowShelf.type = 'lowshelf';
        lowShelf.frequency.setValueAtTime(115, now);
        lowShelf.gain.setValueAtTime(2.0, now);

        const highShelf = this.ctx.createBiquadFilter();
        highShelf.type = 'highshelf';
        highShelf.frequency.setValueAtTime(3200, now);
        highShelf.gain.setValueAtTime(-2.2, now);

        const lpGuard = this.ctx.createBiquadFilter();
        lpGuard.type = 'lowpass';
        lpGuard.frequency.setValueAtTime(5800, now);
        lpGuard.Q.setValueAtTime(0.65, now);

        // Lightweight HDR priority sub-buses: Hero (player weapons, impacts, ordnance) vs World (AI gunfire)
        this.sfxHeroBus = this.ctx.createGain();
        this.sfxHeroBus.gain.setValueAtTime(1.0, now);
        this.sfxWorldBus = this.ctx.createGain();
        this.sfxWorldBus.gain.setValueAtTime(1.0, now);

        // Dynamics compressor keeps intense multi-rocket exchanges clean & punchy
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.setValueAtTime(-13, now);
        this.compressor.knee.setValueAtTime(16, now);
        this.compressor.ratio.setValueAtTime(4.2, now);
        this.compressor.attack.setValueAtTime(0.004, now);
        this.compressor.release.setValueAtTime(0.14, now);

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.setValueAtTime(this.muted ? 0 : this.masterVolume, now);

        this.sfxHeroBus.connect(sat);
        this.sfxWorldBus.connect(sat);
        sat.connect(lowShelf);
        lowShelf.connect(highShelf);
        highShelf.connect(lpGuard);
        lpGuard.connect(this.compressor);
        this.compressor.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
        this.busInput = sat;

        this.noiseBuffer = this._createNoiseBuffer(1.6, false);
        this.brownBuffer = this._createNoiseBuffer(1.6, true);
        this._initContinuousBeds();
        this._initMusicEngine();

        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        this.unlocked = true;
        return true;
      } catch (_err) {
        return false;
      }
    }

    _createNoiseBuffer(durationSec, isBrown) {
      const sampleRate = this.ctx.sampleRate;
      const length = Math.floor(sampleRate * durationSec);
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < length; i++) {
        const r = Math.random() * 2 - 1;
        if (isBrown) {
          last = (last + 0.055 * r) / 1.055;
          data[i] = Math.max(-1, Math.min(1, last * 3.4));
        } else {
          data[i] = r;
        }
      }
      return buffer;
    }

    _initContinuousBeds() {
      const now = this.ctx.currentTime;
      const dest = this.busInput || this.compressor;

      // Thruster / Boost warm brown-noise rumble loop
      const thrustSrc = this.ctx.createBufferSource();
      thrustSrc.buffer = this.brownBuffer || this.noiseBuffer;
      thrustSrc.loop = true;

      const thrustFilter = this.ctx.createBiquadFilter();
      thrustFilter.type = 'lowpass';
      thrustFilter.frequency.setValueAtTime(160, now);
      thrustFilter.Q.setValueAtTime(1.1, now);

      const thrustGain = this.ctx.createGain();
      thrustGain.gain.setValueAtTime(0, now);

      thrustSrc.connect(thrustFilter);
      thrustFilter.connect(thrustGain);
      thrustGain.connect(dest);
      thrustSrc.start(now);

      // Subtle Front Shield warm low harmonic loop
      const shieldOsc = this.ctx.createOscillator();
      shieldOsc.type = 'sine';
      shieldOsc.frequency.setValueAtTime(148, now);

      const shieldOsc2 = this.ctx.createOscillator();
      shieldOsc2.type = 'triangle';
      shieldOsc2.frequency.setValueAtTime(222, now);

      const shieldGain = this.ctx.createGain();
      shieldGain.gain.setValueAtTime(0, now);

      shieldOsc.connect(shieldGain);
      shieldOsc2.connect(shieldGain);
      shieldGain.connect(dest);
      shieldOsc.start(now);
      shieldOsc2.start(now);

      // MK-II Focus Laser — Opt 1 (Thermal Hum): rich 110 + 220 Hz twin-harmonic + soft brown-noise burn
      const laserOsc1 = this.ctx.createOscillator();
      laserOsc1.type = 'sine';
      laserOsc1.frequency.setValueAtTime(110, now);

      const laserOsc2 = this.ctx.createOscillator();
      laserOsc2.type = 'triangle';
      laserOsc2.frequency.setValueAtTime(220, now);

      const laserFilter = this.ctx.createBiquadFilter();
      laserFilter.type = 'lowpass';
      laserFilter.frequency.setValueAtTime(760, now);
      laserFilter.Q.setValueAtTime(1.5, now);

      const laserGain = this.ctx.createGain();
      laserGain.gain.setValueAtTime(0, now);

      laserOsc1.connect(laserFilter);
      laserOsc2.connect(laserFilter);
      laserFilter.connect(laserGain);
      laserGain.connect(dest);
      laserOsc1.start(now);
      laserOsc2.start(now);

      const sizzleSrc = this.ctx.createBufferSource();
      sizzleSrc.buffer = this.brownBuffer || this.noiseBuffer;
      sizzleSrc.loop = true;

      const sizzleFilter = this.ctx.createBiquadFilter();
      sizzleFilter.type = 'bandpass';
      sizzleFilter.frequency.setValueAtTime(480, now);
      sizzleFilter.Q.setValueAtTime(1.1, now);

      const sizzleGain = this.ctx.createGain();
      sizzleGain.gain.setValueAtTime(0, now);

      sizzleSrc.connect(sizzleFilter);
      sizzleFilter.connect(sizzleGain);
      sizzleGain.connect(dest);
      sizzleSrc.start(now);

      // MK-II Siphon Tether — Opt 1 (Warm Drain): 120–155 Hz bass siphon + rhythmic warm 160–280 Hz drain pulse
      const tetherOsc1 = this.ctx.createOscillator();
      tetherOsc1.type = 'sine';
      tetherOsc1.frequency.setValueAtTime(132, now);

      const tetherOsc2 = this.ctx.createOscillator();
      tetherOsc2.type = 'triangle';
      tetherOsc2.frequency.setValueAtTime(215, now);

      const { osc: tetherLfo } = this._voice('sine', 5.5, 36, tetherOsc2.frequency, now);

      const tetherFilter = this.ctx.createBiquadFilter();
      tetherFilter.type = 'lowpass';
      tetherFilter.frequency.setValueAtTime(740, now);
      tetherFilter.Q.setValueAtTime(1.8, now);

      const tetherGain = this.ctx.createGain();
      tetherGain.gain.setValueAtTime(0, now);

      tetherOsc1.connect(tetherFilter);
      tetherOsc2.connect(tetherFilter);
      tetherFilter.connect(tetherGain);
      tetherGain.connect(dest);
      tetherOsc1.start(now);
      tetherOsc2.start(now);
      tetherLfo.start(now);

      // Subtle upper-atmosphere re-entry thermal rumble bed
      const reentrySrc = this.ctx.createBufferSource();
      reentrySrc.buffer = this.brownBuffer || this.noiseBuffer;
      reentrySrc.loop = true;

      const reentryFilter = this.ctx.createBiquadFilter();
      reentryFilter.type = 'bandpass';
      reentryFilter.frequency.setValueAtTime(420, now);
      reentryFilter.Q.setValueAtTime(0.85, now);

      const reentryGain = this.ctx.createGain();
      reentryGain.gain.setValueAtTime(0, now);

      reentrySrc.connect(reentryFilter);
      reentryFilter.connect(reentryGain);
      reentryGain.connect(dest);
      reentrySrc.start(now);

      this.engineNodes = {
        thrustFilter,
        thrustGain,
        shieldOsc,
        shieldOsc2,
        shieldGain,
        laserFilter,
        laserGain,
        sizzleFilter,
        sizzleGain,
        tetherOsc2,
        tetherFilter,
        tetherGain,
        reentryFilter,
        reentryGain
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

    setMusicMuted(muted) {
      this.musicMuted = Boolean(muted);
      if (this.ctx && this.music && this.music.masterGain) {
        const now = this.ctx.currentTime;
        this.music.masterGain.gain.cancelScheduledValues(now);
        this.music.masterGain.gain.setTargetAtTime(
          this.muted || this.musicMuted ? 0 : this.musicVolume,
          now,
          0.12
        );
      }
      return this.musicMuted;
    }

    toggleMusicMute() {
      return this.setMusicMuted(!this.musicMuted);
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
      return HB.Math.clamp(1 / Math.pow(s, 0.2), 0.55, 1.12);
    }

    /** Create an output node routed through Hero/World priority bus with optional distance air-absorption LPF */
    _createOutNode(pan, gainVal, opts) {
      const hero = !opts || opts.hero !== false;
      const dest = (hero ? this.sfxHeroBus : this.sfxWorldBus) || this.busInput || this.compressor;
      const now = this.ctx.currentTime;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(gainVal, now);

      let tail = g;
      if (opts && opts.distanceLp && opts.distanceLp < 5500) {
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(Math.max(850, opts.distanceLp), now);
        lp.Q.setValueAtTime(0.65, now);
        tail.connect(lp);
        tail = lp;
      }

      if (typeof this.ctx.createStereoPanner === 'function' && Math.abs(pan) > 0.01) {
        const panner = this.ctx.createStereoPanner();
        panner.pan.setValueAtTime(pan, now);
        tail.connect(panner);
        panner.connect(dest);
      } else {
        tail.connect(dest);
      }
      return g;
    }

    /** Lightweight HDR Audio: briefly push lower-priority AI gunfire down when big hero/explosion events hit */
    _duckWorldSfx(targetGain, holdSec) {
      if (!this.ctx || !this.sfxWorldBus || this.muted) return;
      const now = this.ctx.currentTime;
      const wg = this.sfxWorldBus.gain;
      const lvl = HB.Math.clamp(targetGain || 0.6, 0.25, 1.0);
      const hold = Math.max(0.06, holdSec || 0.18);
      wg.cancelScheduledValues(now);
      wg.setTargetAtTime(lvl, now, 0.018);
      wg.setTargetAtTime(1.0, now + hold, 0.22);
    }

    /** Surgical EQ Sidechaining on orchestral stemBus: carves only colliding frequency band (zero audible pumping!) */
    _duckMusicBand(band, dbDip, holdSec) {
      const m = this.music;
      if (!this.ctx || !m || !m.stemsActive || this.muted || this.musicMuted) return;
      const node = band === 'low' ? m.stemLowCarve : m.stemMidCarve;
      if (!node || !node.gain) return;
      const now = this.ctx.currentTime;
      const dip = HB.Math.clamp(dbDip || -2.4, -7.0, 0);
      const hold = Math.max(0.05, holdSec || 0.14);
      const attackTau = band === 'low' ? 0.018 : 0.014;
      const releaseTau = band === 'low' ? 0.24 : 0.14;
      node.gain.cancelScheduledValues(now);
      node.gain.setTargetAtTime(dip, now, attackTau);
      node.gain.setTargetAtTime(0, now + hold, releaseTau);
    }

    /** Return tonal frequencies matching the currently active orchestral suite (E Minor vs D Minor) */
    _getSuiteKey() {
      const isEm = this.music && this.music.activeSuiteId === 'sovereign_fleet';
      if (isEm) {
        return { root: 329.63, minorThird: 392.0, majorThird: 415.3, fifth: 493.88, oct: 659.25 };
      }
      return { root: 293.66, minorThird: 349.23, majorThird: 369.99, fifth: 440.0, oct: 587.33 };
    }

    /** Create an oscillator + gain voice pair, optionally connecting osc -> gain -> dest. */
    _voice(type, freq, gainVal, dest, atTime) {
      const t = atTime !== undefined ? atTime : this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(gainVal, t);
      if (dest) {
        osc.connect(gain);
        gain.connect(dest);
      }
      return { osc, gain };
    }

    /**
     * Warm synth primitives shared across all 19 bespoke weapon profiles.
     * Supports both positional args _tone(out, type, f0, f1, dur, gainVal, delay, flt, atk)
     * and options object _tone({ out, type, f0, f1, dur, gain, delay, flt, atk }).
     */
    _tone(out, type, f0, f1, dur, gainVal, delay, flt, atk) {
      if (out && typeof out === 'object' && typeof out.connect !== 'function') {
        const opts = out;
        out = opts.out;
        type = opts.type;
        f0 = opts.f0;
        f1 = opts.f1 !== undefined ? opts.f1 : f0;
        dur = opts.dur;
        gainVal = opts.gain !== undefined ? opts.gain : opts.gainVal;
        delay = opts.delay;
        flt = opts.flt;
        atk = opts.atk;
      }
      const t = this.ctx.currentTime + (delay || 0);
      const { osc: o, gain: g } = this._voice(type, Math.max(20, f0), 0.001, null, t);
      if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
      const a = Math.min(atk !== undefined ? atk : 0.004, dur * 0.35);
      g.gain.linearRampToValueAtTime(gainVal, t + a);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      if (flt) {
        const f = this.ctx.createBiquadFilter();
        f.type = flt.type || 'lowpass';
        f.frequency.setValueAtTime(Math.max(40, flt.f0 || 900), t);
        if (flt.f1) f.frequency.exponentialRampToValueAtTime(Math.max(40, flt.f1), t + dur);
        f.Q.setValueAtTime(flt.Q || 1.2, t);
        o.connect(f);
        f.connect(g);
      } else {
        o.connect(g);
      }
      g.connect(out);
      o.start(t);
      o.stop(t + dur + 0.025);
    }

    _formant(out, type, p0, p1, formA, formB, Q, dur, gainVal, delay) {
      const t = this.ctx.currentTime + (delay || 0);
      const { osc: o, gain: g } = this._voice(type, Math.max(24, p0), 0.001, null, t);
      if (p1 !== p0) o.frequency.exponentialRampToValueAtTime(Math.max(24, p1), t + dur);
      g.gain.linearRampToValueAtTime(gainVal, t + Math.min(0.01, dur * 0.25));
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);

      const forms = [formA, formB];
      for (let i = 0; i < forms.length; i++) {
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(Math.max(40, forms[i]), t);
        bp.frequency.exponentialRampToValueAtTime(Math.max(50, forms[i] * 0.58), t + dur);
        bp.Q.setValueAtTime(Q * (i === 0 ? 1 : 1.15), t);
        o.connect(bp);
        bp.connect(g);
      }
      g.connect(out);
      o.start(t);
      o.stop(t + dur + 0.025);
    }

    _warmFM(out, carType, f0, f1, modF, depth, lpF, dur, gainVal, delay) {
      const t = this.ctx.currentTime + (delay || 0);
      const { osc: car, gain: g } = this._voice(carType, Math.max(24, f0), 0.001, null, t);
      const { osc: mod, gain: mg } = this._voice('sine', modF, depth, car.frequency, t);
      const lp = this.ctx.createBiquadFilter();
      if (f1 !== f0) car.frequency.exponentialRampToValueAtTime(Math.max(24, f1), t + dur);
      mg.gain.exponentialRampToValueAtTime(1, t + dur);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(lpF, t);
      lp.Q.setValueAtTime(1.1, t);
      g.gain.linearRampToValueAtTime(gainVal, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      car.connect(lp);
      lp.connect(g);
      g.connect(out);
      mod.start(t);
      car.start(t);
      mod.stop(t + dur + 0.025);
      car.stop(t + dur + 0.025);
    }

    _noise(out, f0, f1, Q, type, dur, gainVal, delay, atk, useBrown) {
      const t = this.ctx.currentTime + (delay || 0);
      const src = this.ctx.createBufferSource();
      src.buffer = useBrown && this.brownBuffer ? this.brownBuffer : this.noiseBuffer;
      const flt = this.ctx.createBiquadFilter();
      flt.type = type || 'bandpass';
      flt.frequency.setValueAtTime(Math.max(40, f0), t);
      if (f1 && f1 !== f0) flt.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
      flt.Q.setValueAtTime(Q || 0.9, t);
      const g = this.ctx.createGain();
      const a = Math.min(atk !== undefined ? atk : 0.005, dur * 0.5);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(gainVal, t + a);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(flt);
      flt.connect(g);
      g.connect(out);
      src.start(t, Math.random() * 0.35);
      src.stop(t + dur + 0.03);
    }

    _clack(out, freqs, dur, gainVal, delay) {
      for (let i = 0; i < freqs.length; i++) {
        const fr = freqs[i];
        this._tone(
          out,
          i % 2 === 0 ? 'triangle' : 'square',
          fr,
          fr * 0.86,
          dur * (1 - i * 0.12),
          gainVal / freqs.length,
          delay || 0,
          { type: 'bandpass', f0: fr, Q: 4.5 },
          0.002
        );
      }
    }

    _canPlay() {
      return this.unlocked && this.ctx && !this.muted && this.ctx.state === 'running';
    }

    /** Play a declarative SFX entry from SFX_RECIPES with centralized _canPlay() guard. */
    _playRecipe(name, opts) {
      if (!this._canPlay()) return;
      const recipe = SFX_RECIPES[name];
      if (!recipe) return;
      const o = opts || {};
      const spatial = this._computeSpatial(o.worldX, o.worldY, o.camera);
      if (recipe.combat) {
        const amt = recipe.combat.amount * (0.35 + 0.65 * spatial.gain);
        if (recipe.combat.kind !== undefined) {
          this.notifyMusicCombat(amt, Boolean(recipe.combat.major), recipe.combat.kind);
        } else {
          this.notifyMusicCombat(amt, Boolean(recipe.combat.major));
        }
      }
      let pitch = recipe.useScale === false ? 1 : this._scalePitch(o.scale);
      if (recipe.pitchJitter) {
        pitch *= HB.Math.randRange(recipe.pitchJitter[0], recipe.pitchJitter[1]);
      }
      const durOverride = o.duration || recipe.defaultDuration;
      const out = this._createOutNode(spatial.pan, recipe.gain * spatial.gain, recipe.outOpts);
      for (let i = 0; i < recipe.steps.length; i++) {
        const step = recipe.steps[i];
        const p = step.unscaled ? 1 : pitch;
        const d = step.useDuration ? durOverride : step.dur;
        if (step.kind === 'tone') {
          let flt = null;
          if (step.flt) {
            flt = { type: step.flt.type, f0: step.flt.f0 * p, Q: step.flt.Q };
            if (step.flt.f1 !== undefined) flt.f1 = step.flt.f1 * p;
          }
          this._tone({
            out,
            type: step.type,
            f0: step.f0 * p,
            f1: step.f1 * p,
            dur: d,
            gain: step.gain,
            delay: step.delay || 0,
            flt,
            atk: step.atk
          });
        } else if (step.kind === 'noise') {
          this._noise(
            out,
            step.f0 * p,
            step.f1 * p,
            step.Q,
            step.type,
            d,
            step.gain,
            step.delay || 0,
            step.atk,
            step.useBrown
          );
        } else if (step.kind === 'formant') {
          this._formant(
            out,
            step.type,
            step.p0 * p,
            step.p1 * p,
            step.formA * p,
            step.formB * p,
            step.Q,
            d,
            step.gain,
            step.delay || 0
          );
        } else if (step.kind === 'fm') {
          this._warmFM(
            out,
            step.type,
            step.f0 * p,
            step.f1 * p,
            step.modF,
            step.depth,
            step.lpF,
            d,
            step.gain,
            step.delay || 0
          );
        }
      }
    }

    /** Smoothly update continuous player thruster, boost, shield hum, Focus Laser (Thermal Hum) & Siphon Tether (Warm Drain) */
    updateContinuous(player, isPlaying, world) {
      if (!this.engineNodes || !this.ctx) return;
      const now = this.ctx.currentTime;
      const active = isPlaying && !this.muted && player && player.alive;

      const targetThrustGain = !active
        ? 0
        : player.boosting
          ? 0.11
          : player.thrustingForward
            ? 0.045
            : player.thrustingReverse
              ? 0.028
              : 0;

      const targetThrustFreq = !active
        ? 140
        : player.boosting
          ? 440
          : player.thrustingForward
            ? 200
            : 260;

      this.engineNodes.thrustGain.gain.setTargetAtTime(targetThrustGain, now, 0.05);
      this.engineNodes.thrustFilter.frequency.setTargetAtTime(targetThrustFreq, now, 0.06);

      const targetShieldGain = active && player.shieldActive ? 0.034 : 0;
      this.engineNodes.shieldGain.gain.setTargetAtTime(targetShieldGain, now, 0.04);

      // MK-II Focus Laser (Opt 1 — Thermal Hum) continuous twin-harmonic + warm brown-noise burn
      let laserStrength = 0;
      let laserHitting = false;
      let laserHitShield = false;
      if (isPlaying && !this.muted) {
        const ships = world && world.ships ? world.ships : player ? [player] : [];
        for (let i = 0; i < ships.length; i++) {
          const sh = ships[i];
          if (!sh || !sh.alive) continue;
          for (let w = 0; w < sh.weapons.length; w++) {
            const sl = sh.weapons[w];
            if (sl.beamActive && sl.beamData) {
              const weight = sh.isPlayer ? 1.0 : 0.55;
              if (weight > laserStrength) laserStrength = weight;
              if (sl.beamData.hitType === 'shield' || sl.beamData.hitType === 'ship') {
                laserHitting = true;
                if (sl.beamData.hitType === 'shield') laserHitShield = true;
              }
            }
          }
        }
      }

      const targetLaserGain = laserStrength > 0 ? 0.105 * laserStrength : 0;
      const targetLaserFreq = laserHitShield ? 920 : laserHitting ? 820 : 720;
      const targetSizzleGain = laserStrength > 0 ? (laserHitting ? 0.085 : 0.042) * laserStrength : 0;

      this.engineNodes.laserGain.gain.setTargetAtTime(targetLaserGain, now, 0.028);
      this.engineNodes.laserFilter.frequency.setTargetAtTime(targetLaserFreq, now, 0.035);
      this.engineNodes.sizzleGain.gain.setTargetAtTime(targetSizzleGain, now, 0.025);

      // MK-II Siphon Tether (Opt 1 — Warm Drain) deep rhythmic bass siphon
      let tetherStrength = 0;
      let tetherLeeching = false;
      if (isPlaying && !this.muted && this.engineNodes.tetherGain) {
        const ships = world && world.ships ? world.ships : player ? [player] : [];
        for (let i = 0; i < ships.length; i++) {
          const sh = ships[i];
          if (!sh || !sh.alive) continue;
          for (let w = 0; w < sh.weapons.length; w++) {
            const sl = sh.weapons[w];
            if (sl.tetherActive && sl.tetherData && sl.tetherData.hitTarget) {
              const weight = sh.isPlayer ? 1.0 : 0.52;
              if (weight > tetherStrength) tetherStrength = weight;
              if (sl.tetherData.isLeeching) tetherLeeching = true;
            }
          }
        }
      }
      if (this.engineNodes.tetherGain) {
        const targetTetherGain = tetherStrength > 0 ? (tetherLeeching ? 0.11 : 0.072) * tetherStrength : 0;
        const targetTetherFreq = tetherLeeching ? 780 : 540;
        const targetOsc2Freq = tetherLeeching ? 250 : 190;
        this.engineNodes.tetherGain.gain.setTargetAtTime(targetTetherGain, now, 0.035);
        this.engineNodes.tetherFilter.frequency.setTargetAtTime(targetTetherFreq, now, 0.04);
        this.engineNodes.tetherOsc2.frequency.setTargetAtTime(targetOsc2Freq, now, 0.05);
      }

      // Upper-atmosphere re-entry thermal rumble when player dips inside planet atmosphereRadius
      if (this.engineNodes.reentryGain && this.engineNodes.reentryFilter) {
        const atmosInten =
          active && player.inAtmosphere ? HB.Math.clamp(player.atmosphereIntensity || 0, 0, 1) : 0;
        const speedFactor = active
          ? HB.Math.clamp(player.body.getSpeed() / 260, 0.35, 1.3)
          : 0;
        const targetReentryGain = atmosInten > 0 ? 0.075 * atmosInten * speedFactor : 0;
        const targetReentryFreq = 320 + atmosInten * 460;
        this.engineNodes.reentryGain.gain.setTargetAtTime(targetReentryGain, now, 0.06);
        this.engineNodes.reentryFilter.frequency.setTargetAtTime(targetReentryFreq, now, 0.08);
      }

      // Advance Grand Orchestral Adaptive Score (Subtle Strings -> Approach -> Spiccato & Brass -> Heroic Theme -> Symphonic Climax)
      this.updateMusic(player, isPlaying, world, Math.max(laserStrength, tetherStrength));
    }

    /** MK-II Railgun (Opt 1 — Mass Driver) low magnetic coil hum charge */
    playRailgunCharge(scale, worldX, worldY, camera, duration) {
      this._playRecipe('railgunCharge', { scale, worldX, worldY, camera, duration });
    }

    /** MK-I Salvo Rockets (Opt 2 — Solid-Fuel Kick) Stage-2 roaring booster exhaust */
    playRocketIgnition(scale, worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      this.notifyMusicCombat(0.06 * (0.35 + 0.65 * spatial.gain), false, 'fire');
      const pitch = this._scalePitch(scale) * HB.Math.randRange(0.95, 1.05);
      const isClose = spatial.gain >= 0.75;
      if (isClose) {
        this._duckMusicBand('low', -3.2, 0.20);
      }
      const out = this._createOutNode(spatial.pan, 0.40 * spatial.gain, {
        hero: isClose,
        distanceLp: isClose ? 0 : 1900 + spatial.gain * 2800
      });
      this._clack(out, [1420 * pitch, 2280 * pitch], 0.022, 0.28, 0);
      this._tone(out, 'sine', 115 * pitch, 34 * pitch, 0.22, 0.88, 0, null, 0.004);
      this._noise(out, 280 * pitch, 920 * pitch, 0.65, 'lowpass', 0.34, 0.86, 0.018, 0.022, true);
    }

    /** Crisp low-fatigue mid-air shootdown crack when a Swarm Missile is intercepted */
    playMissileIntercept(worldX, worldY, camera) {
      this._playRecipe('missileIntercept', { worldX, worldY, camera });
    }

    /** Modular weapon firing audio mapped to all 19 bespoke profiles, carved cleanly against the orchestral score */
    playWeaponFire(weaponDef, scale, worldX, worldY, camera, spoolLevel, isPlayerHint) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const isPlayer =
        typeof isPlayerHint === 'boolean'
          ? isPlayerHint
          : spatial.gain >= 0.96 && Math.abs(spatial.pan) < 0.08;
      const isHeavyWpn =
        weaponDef &&
        (weaponDef.id === 'railgun' ||
          weaponDef.id === 'twin_cannon' ||
          weaponDef.id === 'airburst_howitzer' ||
          weaponDef.id === 'siege_torpedo' ||
          weaponDef.id === 'rocket_salvo' ||
          weaponDef.id === 'dumbfire_rocket' ||
          weaponDef.id === 'plasma_mortar' ||
          weaponDef.id === 'plasma_bolt' ||
          weaponDef.id === 'plasma_jet' ||
          weaponDef.id === 'shield_disruptor' ||
          weaponDef.id === 'breacher_pod' ||
          weaponDef.id === 'flanker_missiles' ||
          weaponDef.id === 'mlrs_barrage');
      const isRapidWpn =
        weaponDef &&
        (weaponDef.id === 'ballistic_stream' ||
          weaponDef.id === 'heavy_rotary' ||
          weaponDef.category === 'ballistic' ||
          weaponDef.category === 'rotary');

      // Voice concurrency throttling for non-player rapid gunfire (prevents 3v3 squadron compressor mud!)
      if (!isPlayer && isRapidWpn) {
        const key = weaponDef.id || 'rapid';
        const lastT = this._rapidVoiceTimes[key] || -99;
        if (now - lastT < 0.048) return;
        this._rapidVoiceTimes[key] = now;
      }

      // Range-gated, hit-weighted combat heat: gunfire builds tension gently while hits drive decisive surges
      const baseHeat = isHeavyWpn ? 0.11 : isRapidWpn ? 0.045 : 0.075;
      this.notifyMusicCombat(baseHeat * (0.35 + 0.65 * spatial.gain), false, 'fire');

      // Player sustained-burst shaping: crisp opening shots (1.0x), smooth calm-down (-2.1 dB) on long holds
      let burstMul = 1.0;
      if (isPlayer && isRapidWpn) {
        if (now - this._lastPlayerShotTime < 0.24) {
          this._playerBurstCount = Math.min(8, this._playerBurstCount + 1);
        } else {
          this._playerBurstCount = 0;
        }
        this._lastPlayerShotTime = now;
        burstMul = this._playerBurstCount <= 1 ? 1.0 : this._playerBurstCount === 2 ? 0.90 : 0.78;
      }

      // Surgical spectral EQ sidechain & lightweight HDR ducking so hero weapons slice through the mix cleanly
      if (isPlayer) {
        if (isHeavyWpn) {
          this._duckMusicBand('low', -3.6, 0.22);
          this._duckWorldSfx(0.70, 0.16);
        } else {
          this._duckMusicBand('mid', isRapidWpn ? -2.2 : -2.6, 0.12);
        }
      } else if (isHeavyWpn && spatial.gain >= 0.72) {
        this._duckMusicBand('low', -2.4, 0.18);
      }

      // Distance air-absorption LPF on non-player gunfire + player-priority bus routing
      const distGain = isPlayer ? 1.0 : spatial.gain * 0.86;
      const outOpts = {
        hero: isPlayer || (isHeavyWpn && spatial.gain >= 0.75),
        distanceLp: !isPlayer && spatial.gain < 0.80 ? 1850 + spatial.gain * 3100 : 0
      };

      const rrStep = [0.965, 1.0, 1.035][this._shotRoundRobin++ % 3];
      const pitch = this._scalePitch(scale) * rrStep * HB.Math.randRange(0.97, 1.03);

      if (weaponDef.id === 'twin_cannon') {
        // Heavy Twin Cannon — punchy naval dual-breech shell thump
        const out = this._createOutNode(spatial.pan, 0.44 * distGain, outOpts);
        this._tone(out, 'sawtooth', 165 * pitch, 34 * pitch, 0.16, 0.92, 0, { type: 'lowpass', f0: 760 * pitch, Q: 1.4 }, 0.003);
        this._noise(out, 1180 * pitch, 260 * pitch, 0.75, 'lowpass', 0.14, 0.84, 0, 0.002, true);
      } else if (weaponDef.id === 'airburst_howitzer') {
        // Airburst Howitzer — deep heavy naval artillery thoomp
        const out = this._createOutNode(spatial.pan, 0.50 * distGain, outOpts);
        this._tone(out, 'sine', 115 * pitch, 26 * pitch, 0.28, 0.98, 0, null, 0.004);
        this._noise(out, 820 * pitch, 190 * pitch, 0.7, 'lowpass', 0.22, 0.86, 0, 0.003, true);
      } else if (weaponDef.id === 'plasma_jet') {
        // Plasma Jet — roaring superheated torch pulse
        const out = this._createOutNode(spatial.pan, 0.36 * distGain, outOpts);
        this._tone(out, 'sawtooth', 260 * pitch, 110 * pitch, 0.18, 0.68, 0, { type: 'bandpass', f0: 720 * pitch, Q: 1.2 }, 0.008);
        this._noise(out, 1280 * pitch, 420 * pitch, 0.9, 'bandpass', 0.19, 0.82, 0, 0.01, true);
      } else if (weaponDef.id === 'shield_disruptor') {
        // Shield Disruptor — resonant phase-capacitor discharge pulse
        const out = this._createOutNode(spatial.pan, 0.46 * distGain, outOpts);
        this._tone(out, 'sine', 520 * pitch, 140 * pitch, 0.26, 0.86, 0, null, 0.004);
        this._tone(out, 'triangle', 780 * pitch, 240 * pitch, 0.22, 0.55, 0.02, null, 0.004);
        this._noise(out, 1750 * pitch, 560 * pitch, 1.4, 'bandpass', 0.14, 0.52, 0, 0.003, false);
      } else if (weaponDef.id === 'breacher_pod') {
        // Breacher Pod — metallic armored spike rocket volley launch
        const out = this._createOutNode(spatial.pan, 0.40 * distGain, outOpts);
        this._tone(out, 'sine', 145 * pitch, 42 * pitch, 0.12, 0.90, 0, null, 0.004);
        this._clack(out, [320 * pitch, 560 * pitch, 1450 * pitch], 0.042, 0.58, 0);
        this._noise(out, 720 * pitch, 280 * pitch, 0.9, 'bandpass', 0.15, 0.78, 0.01, 0.006, true);
      } else if (weaponDef.id === 'plasma_bolt') {
        // Plasma Bolt — crisp high-tempo snap-shot carved cleanly above orchestral cellos
        const out = this._createOutNode(spatial.pan, 0.36 * distGain, outOpts);
        this._tone(out, 'sine', 320 * pitch, 125 * pitch, 0.13, 0.88, 0, null, 0.003);
        this._noise(out, 1650 * pitch, 520 * pitch, 1.4, 'bandpass', 0.085, 0.64, 0, 0.002, false);
      } else if (weaponDef.id === 'plasma_mortar' || weaponDef.category === 'mortar') {
        // MK-II Plasma Mortar — Opt 1 (Hollow THOOMP)
        const out = this._createOutNode(spatial.pan, 0.48 * distGain, outOpts);
        this._tone(out, 'sine', 130 * pitch, 32 * pitch, 0.32, 0.95, 0, null, 0.005);
        this._formant(out, 'triangle', 200 * pitch, 76 * pitch, 260 * pitch, 480 * pitch, 2.8, 0.24, 0.72, 0);
      } else if (weaponDef.id === 'heavy_rotary' || weaponDef.category === 'rotary') {
        // MK-II Heavy Rotary — crisp mechanical BRRRT carved cleanly above orchestral bass
        const sp = HB.Math.clamp(spoolLevel || 0, 0, 1);
        const out = this._createOutNode(spatial.pan, (0.26 + sp * 0.08) * distGain * burstMul, outOpts);
        this._clack(out, [(1320 + sp * 320) * pitch, (2300 + sp * 450) * pitch], 0.018, 0.36, 0);
        this._tone(
          out,
          'sawtooth',
          (195 + sp * 40) * pitch,
          72 * pitch,
          0.058,
          0.78,
          0,
          { type: 'lowpass', f0: (980 + sp * 420) * pitch, Q: 1.2 },
          0.002
        );
        this._noise(out, (1520 + sp * 380) * pitch, 480 * pitch, 1.0, 'bandpass', 0.052, 0.72, 0, 0.002, true);
      } else if (weaponDef.id === 'siege_torpedo' || weaponDef.category === 'torpedo') {
        // MK-II Siege Torpedo — Opt 1 (Tube KA-THUNK -> roaring brown-noise burn)
        const out = this._createOutNode(spatial.pan, 0.50 * distGain, outOpts);
        this._tone(out, 'sine', 95 * pitch, 28 * pitch, 0.24, 0.96, 0, null, 0.005);
        this._clack(out, [240 * pitch, 440 * pitch, 1280 * pitch], 0.05, 0.56, 0);
        this._noise(out, 260 * pitch, 920 * pitch, 0.65, 'lowpass', 0.48, 0.88, 0.2, 0.035, true);
      } else if (weaponDef.id === 'mlrs_barrage' || weaponDef.category === 'mlrs') {
        // MK-II MLRS Barrage — Opt 1 (6-Tube Ripple)
        const out = this._createOutNode(spatial.pan, 0.34 * distGain, outOpts);
        this._clack(out, [1280 * pitch, 2100 * pitch], 0.022, 0.34, 0);
        this._tone(out, 'sine', 165 * pitch, 54 * pitch, 0.085, 0.82, 0, null, 0.004);
        this._noise(out, 480 * pitch, 1320 * pitch, 0.9, 'bandpass', 0.16, 0.80, 0, 0.012, true);
      } else if (weaponDef.id === 'flak_cannon' || weaponDef.category === 'flak') {
        // MK-II Flak Cannon — Opt 1 (POM-POM Burst breech launch)
        const out = this._createOutNode(spatial.pan, 0.44 * distGain, outOpts);
        this._tone(out, 'sine', 150 * pitch, 38 * pitch, 0.17, 0.94, 0, null, 0.004);
        this._noise(out, 1080 * pitch, 280 * pitch, 0.85, 'lowpass', 0.14, 0.78, 0, 0.002, true);
      } else if (weaponDef.id === 'gravity_vortex' || weaponDef.category === 'vortex') {
        // MK-II Gravity Vortex — Opt 1 (Vacuum Warp)
        const out = this._createOutNode(spatial.pan, 0.44 * distGain, outOpts);
        this._tone(out, 'sine', 55 * pitch, 165 * pitch, 0.24, 0.78, 0, null, 0.12);
        this._tone(out, 'sine', 165 * pitch, 38 * pitch, 0.44, 0.88, 0.22, null, 0.01);
        this._warmFM(out, 'triangle', 120 * pitch, 74 * pitch, 9, 36, 480, 0.62, 0.56, 0.12);
      } else if (weaponDef.id === 'shrapnel_cone' || weaponDef.category === 'shrapnel') {
        // Shrapnel Cannon — punchy flak canister scatter with crisp upper metallic crack
        const out = this._createOutNode(spatial.pan, 0.44 * distGain, outOpts);
        this._clack(out, [1450 * pitch, 2450 * pitch], 0.025, 0.42, 0);
        this._tone(out, 'sine', 150 * pitch, 42 * pitch, 0.18, 0.90, 0, null, 0.003);
        this._noise(out, 1180 * pitch, 260 * pitch, 0.65, 'lowpass', 0.20, 0.84, 0, 0.002, true);
        this._noise(out, 1950 * pitch, 640 * pitch, 1.1, 'bandpass', 0.13, 0.52, 0.012, 0.003, false);
      } else if (weaponDef.id === 'repulsor_cone' || weaponDef.category === 'cone') {
        this.playRepulsorWave(scale, worldX, worldY, camera);
      } else if (weaponDef.id === 'energy_orb' || weaponDef.category === 'orb') {
        // MK-I Plasma Orb — Opt 3 (Sub-Mortar Lob)
        const out = this._createOutNode(spatial.pan, 0.44 * distGain, outOpts);
        this._tone(out, 'sine', 125 * pitch, 42 * pitch, 0.26, 0.94, 0, null, 0.005);
        this._noise(out, 680 * pitch, 220 * pitch, 1.3, 'bandpass', 0.20, 0.62, 0, 0.005, true);
      } else if (weaponDef.id === 'drift_mine' || weaponDef.category === 'mine') {
        // MK-I Drift Mines — Opt 3 (Hatch Slam)
        const out = this._createOutNode(spatial.pan, 0.42 * distGain, outOpts);
        this._tone(out, 'sine', 135 * pitch, 42 * pitch, 0.18, 0.92, 0, null, 0.004);
        this._clack(out, [240 * pitch, 420 * pitch, 960 * pitch], 0.055, 0.65, 0.01);
      } else if (weaponDef.id === 'ballistic_stream' || weaponDef.category === 'ballistic') {
        // Fighter Autocannon — crisp tactile kinetic breech-snap carved cleanly ABOVE orchestral cellos & timpani
        const out = this._createOutNode(spatial.pan, 0.25 * distGain * burstMul, outOpts);
        // Mechanical bolt/breech transient (cuts transparently over strings without low-end mud)
        this._clack(out, [1680 * pitch, 2920 * pitch], 0.016, 0.42, 0);
        // Tight upper-bass chest punch (225 -> 118 Hz: zero sub-90 Hz cello/timpani collision!)
        this._tone(
          out,
          'triangle',
          225 * pitch,
          118 * pitch,
          0.036,
          0.74,
          0,
          { type: 'bandpass', f0: 360 * pitch, Q: 0.9 },
          0.0015
        );
        // Dry pneumatic muzzle crack
        this._noise(out, 2150 * pitch, 780 * pitch, 1.35, 'bandpass', 0.032, 0.64, 0, 0.0015, false);
      } else if (weaponDef.id === 'arc_lightning' || weaponDef.id === 'multi_arc_cannon' || weaponDef.category === 'arc') {
        this.playArcDischarge(scale, worldX, worldY, camera, false, weaponDef.id === 'multi_arc_cannon');
      } else if (weaponDef.id === 'railgun' || weaponDef.category === 'kinetic') {
        // MK-II Railgun — Opt 1 (Mass Driver seismic double-punch thunder)
        const out = this._createOutNode(spatial.pan, 0.54 * distGain, outOpts);
        this._clack(out, [1850 * pitch, 3100 * pitch], 0.026, 0.48, 0);
        this._tone(out, 'sine', 140 * pitch, 22 * pitch, 0.38, 0.98, 0, null, 0.003);
        this._noise(out, 1280 * pitch, 240 * pitch, 0.65, 'lowpass', 0.28, 0.88, 0, 0.002, true);
        this._tone(out, 'sine', 110 * pitch, 26 * pitch, 0.26, 0.65, 0.08, null, 0.005);
      } else if (weaponDef.category === 'missile' || weaponDef.id === 'swarm_missile') {
        // Swarm Missiles — crisp micro-pod metallic pop + agile thruster ripple (carved cleanly above sub-bass)
        const out = this._createOutNode(spatial.pan, 0.29 * distGain, outOpts);
        this._clack(out, [1380 * pitch, 2240 * pitch], 0.020, 0.40, 0);
        this._tone(out, 'sine', 215 * pitch, 108 * pitch, 0.065, 0.72, 0, null, 0.003);
        this._noise(out, 1180 * pitch, 460 * pitch, 1.0, 'bandpass', 0.11, 0.72, 0.004, 0.006, true);
      } else if (weaponDef.category === 'ordnance' || weaponDef.id === 'dumbfire_rocket') {
        // Assault Rockets — crisp metallic rail-release clack into deep sub-bass solid-fuel kick
        const out = this._createOutNode(spatial.pan, 0.40 * distGain, outOpts);
        this._clack(out, [1480 * pitch, 2460 * pitch], 0.026, 0.44, 0);
        this._tone(out, 'sine', 115 * pitch, 34 * pitch, 0.20, 0.92, 0.004, null, 0.004);
        this._noise(out, 520 * pitch, 220 * pitch, 0.8, 'lowpass', 0.15, 0.60, 0.008, 0.005, true);
      } else {
        // MK-I Plasma Cannon — crisp energetic magnetic discharge snap cleanly separated from kinetic & cello band
        const key = this._getSuiteKey();
        const out = this._createOutNode(spatial.pan, 0.32 * distGain, outOpts);
        this._tone(out, 'sine', 285 * pitch, 132 * pitch, 0.11, 0.80, 0, null, 0.002);
        // Brief harmonic plasma whip tuned gently to active suite fifth/octave
        this._tone(out, 'triangle', key.oct * 2.0 * rrStep, key.fifth * rrStep, 0.062, 0.26, 0, { type: 'bandpass', f0: 1950, Q: 1.5 }, 0.002);
        this._noise(out, 1950 * pitch, 640 * pitch, 1.5, 'bandpass', 0.068, 0.62, 0, 0.002, false);
      }
    }

    /** MK-II Repulsor Wave — Opt 1 (Gravity Slam) */
    playRepulsorWave(scale, worldX, worldY, camera) {
      this._playRecipe('repulsorWave', { scale, worldX, worldY, camera });
    }

    /** Deep warm plasma splash burst for MK-I Plasma Orb detonation */
    playPlasmaOrbBurst(scale, worldX, worldY, camera) {
      this._playRecipe('plasmaOrbBurst', { scale, worldX, worldY, camera });
    }

    /** MK-I Drift Mines (Opt 3 — Hatch Slam) key-matched dual relay arm confirm (zero shrill beep!) */
    playMineArm(worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const key = this._getSuiteKey();
      const out = this._createOutNode(spatial.pan, 0.24 * spatial.gain);
      this._tone(out, 'triangle', key.root, key.root, 0.07, 0.72, 0, null, 0.004);
      this._tone(out, 'triangle', key.fifth, key.fifth, 0.09, 0.72, 0.095, null, 0.004);
    }

    /** Deep warm explosive blast when an armed Drift Mine detonates */
    playMineExplosion(scale, worldX, worldY, camera) {
      this._playRecipe('mineExplosion', { scale, worldX, worldY, camera });
    }

    /** MK-II Flak Cannon (Opt 1 — POM-POM Burst) timed gravelly airburst POP */
    playFlakAirburst(scale, worldX, worldY, camera) {
      this._playRecipe('flakAirburst', { scale, worldX, worldY, camera });
    }

    /** MK-II Gravity Vortex (Opt 1 — Vacuum Warp) deep throbbing singularity bloom */
    playVortexBloom(scale, worldX, worldY, camera) {
      this._playRecipe('vortexBloom', { scale, worldX, worldY, camera });
    }

    /** Low warm magnetic snap when Siphon Tether leash breaks */
    playTetherSnap(worldX, worldY, camera) {
      this._playRecipe('tetherSnap', { worldX, worldY, camera });
    }

    /** MK-II Particle Lance (Opt 1 — Reactor Charge) low rumbling turbine charge */
    playLanceCharge(scale, worldX, worldY, camera, duration) {
      this._playRecipe('lanceCharge', { scale, worldX, worldY, camera, duration });
    }

    /** MK-II Particle Lance (Opt 1 — Reactor Charge) seismic bass tear + warm plasma blast */
    playParticleLanceFire(scale, worldX, worldY, camera) {
      this._playRecipe('particleLanceFire', { scale, worldX, worldY, camera });
    }

    /** MK-II Heavy Rotary (Opt 1 — Low BRRRT) deep mechanical motor spin-up */
    playRotarySpinUp(scale, worldX, worldY, camera) {
      this._playRecipe('rotarySpinUp', { scale, worldX, worldY, camera });
    }

    /** MK-II Plasma Mortar (Opt 1 — Hollow THOOMP) wide resonant teal shock detonation */
    playPlasmaMortarBurst(scale, worldX, worldY, camera) {
      this._playRecipe('plasmaMortarBurst', { scale, worldX, worldY, camera });
    }

    /** Massive seismic detonation for MK-II Siege Torpedo (112m blast) */
    playSiegeTorpedoExplosion(scale, worldX, worldY, camera) {
      this._playRecipe('siegeTorpedoExplosion', { scale, worldX, worldY, camera });
    }

    /** MK-II Multi-Arc (Opt 1 — Thunderhead Arc) dry bass thunder + cascading warm mid-range chain cracks */
    playArcDischarge(scale, worldX, worldY, camera, hasChain, isHeavy) {
      if (!this._canPlay()) return;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      this.notifyMusicCombat((isHeavy ? 0.14 : 0.09) * (0.35 + 0.65 * spatial.gain), false, 'fire');
      const pitch = this._scalePitch(scale) * HB.Math.randRange(0.94, 1.06);
      const baseVol = isHeavy ? (hasChain ? 0.48 : 0.44) : hasChain ? 0.38 : 0.34;
      const out = this._createOutNode(spatial.pan, baseVol * spatial.gain);

      this._tone(out, 'sine', 140 * pitch, 36 * pitch, 0.24, 0.96, 0, null, 0.003);
      this._noise(out, 980 * pitch, 280 * pitch, 0.85, 'bandpass', 0.16, 0.76, 0, 0.002, false);

      const hops = hasChain ? (isHeavy ? 4 : 3) : 2;
      for (let h = 1; h <= hops; h++) {
        this._noise(out, (880 + h * 110) * pitch, 320 * pitch, 1.3, 'bandpass', 0.065, 0.5, h * 0.048, 0.002, false);
        this._tone(out, 'triangle', (320 + h * 45) * pitch, 110 * pitch, 0.055, 0.38, h * 0.048, null, 0.003);
      }
    }

    /** Smooth key-matched energy-up chime when Q-Shield engages */
    playShieldEngage(scale, worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const key = this._getSuiteKey();
      const out = this._createOutNode(spatial.pan, 0.16 * spatial.gain);

      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(key.root, now);
      osc.frequency.exponentialRampToValueAtTime(key.fifth, now + 0.11);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.7, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + 0.15);
    }

    /**
     * Distinct Q-Shield block SFX:
     * - isResisted = true (Anti-Hull 0.75x): dull metallic-thud deflection
     * - isResisted = false (Energy 1.5x): sharp key-matched resonant electromagnetic crackle
     */
    playShieldBlock(scale, worldX, worldY, camera, isResisted, shieldPct) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      this.notifyMusicCombat(0.18 * (0.35 + 0.65 * spatial.gain), false, 'hit');
      const strainLift =
        typeof shieldPct === 'number' && isFinite(shieldPct)
          ? 1 + (1 - HB.Math.clamp(shieldPct, 0, 1)) * 0.22
          : 1;
      const pitch = this._scalePitch(scale) * strainLift * HB.Math.randRange(0.97, 1.03);

      if (isResisted) {
        // Dull metallic-thud repulsor deflection (Kinetic/Explosive RESISTED)
        const out = this._createOutNode(spatial.pan, 0.24 * spatial.gain);

        const thud = this.ctx.createOscillator();
        const thudG = this.ctx.createGain();
        thud.type = 'triangle';
        thud.frequency.setValueAtTime(145 * pitch, now);
        thud.frequency.exponentialRampToValueAtTime(56 * pitch, now + 0.11);
        thudG.gain.setValueAtTime(0.78, now);
        thudG.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        thud.connect(thudG);
        thudG.connect(out);
        thud.start(now);
        thud.stop(now + 0.13);

        // Muffled metallic glance clank
        const clank = this.ctx.createOscillator();
        const clankF = this.ctx.createBiquadFilter();
        const clankG = this.ctx.createGain();
        clank.type = 'sine';
        clank.frequency.setValueAtTime(360 * pitch, now);
        clank.frequency.exponentialRampToValueAtTime(240 * pitch, now + 0.09);
        clankF.type = 'lowpass';
        clankF.frequency.setValueAtTime(620, now);
        clankG.gain.setValueAtTime(0.42, now);
        clankG.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        clank.connect(clankF);
        clankF.connect(clankG);
        clankG.connect(out);
        clank.start(now);
        clank.stop(now + 0.11);
        return;
      }

      // Energy hitting shield: key-matched resonant electromagnetic crackle that strains higher as shields drop
      const key = this._getSuiteKey();
      const out = this._createOutNode(spatial.pan, 0.29 * spatial.gain);
      if (spatial.gain >= 0.72) {
        this._duckMusicBand('mid', -2.2, 0.13);
      }

      const freqs = [key.oct * strainLift, key.fifth * 2 * strainLift];
      for (let i = 0; i < freqs.length; i++) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = i === 0 ? 'triangle' : 'sawtooth';
        osc.frequency.setValueAtTime(freqs[i], now);
        osc.frequency.exponentialRampToValueAtTime(freqs[i] * 1.16, now + 0.055);
        osc.frequency.exponentialRampToValueAtTime(freqs[i] * 0.92, now + 0.22);
        g.gain.setValueAtTime(i === 0 ? 0.48 : 0.22, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.24);
      }

      // High-energy static crackle burst
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(1750, now);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.42, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      noise.connect(hp);
      hp.connect(ng);
      ng.connect(out);
      noise.start(now);
      noise.stop(now + 0.14);
    }

    /** Distinct descending overload crack when Q-Shield breaks from zero energy */
    playShieldBreak(scale, worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      this.notifyMusicCombat(0.38 * (0.4 + 0.6 * spatial.gain), true, 'hit');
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

    /** Crisp key-matched Star-Trek bridge chime when player shields cross 50% (amber) or 25% (critical) */
    playShieldWarning(level) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const key = this._getSuiteKey();
      const out = this._createOutNode(0, 0.18);
      const pulses = level <= 25 ? [0, 0.14] : [0];
      const startHz = level <= 25 ? key.fifth * 2 : key.oct;
      const endHz = level <= 25 ? key.oct : key.fifth;
      for (let i = 0; i < pulses.length; i++) {
        const t = now + pulses[i];
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(startHz, t);
        osc.frequency.exponentialRampToValueAtTime(endHz, t + 0.11);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.48, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
        osc.connect(g);
        g.connect(out);
        osc.start(t);
        osc.stop(t + 0.14);
      }
    }

    /** Short crisp key-matched double-chirp when RMB Ion is auto-held because target's facing shield is UP */
    playIonBlockedChirp(worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const key = this._getSuiteKey();
      const out = this._createOutNode(spatial.pan, 0.16 * spatial.gain);
      const offsets = [0, 0.075];
      for (let i = 0; i < offsets.length; i++) {
        const t = now + offsets[i];
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(i === 0 ? key.fifth : key.minorThird, t);
        osc.frequency.exponentialRampToValueAtTime(i === 0 ? key.minorThird : key.root, t + 0.055);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.55, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
        osc.connect(g);
        g.connect(out);
        osc.start(t);
        osc.stop(t + 0.07);
      }
    }

    /** Crisp key-matched [Q] 3-state power shift relay cue (HIGH SHIELDS / BALANCED / HIGH ENGINES) */
    playPowerShift(mode, worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const key = this._getSuiteKey();
      const out = this._createOutNode(spatial.pan, 0.17 * spatial.gain);
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      if (mode === 'high_shields') {
        osc.frequency.setValueAtTime(key.root, now);
        osc.frequency.exponentialRampToValueAtTime(key.fifth, now + 0.11);
      } else if (mode === 'high_engines') {
        osc.frequency.setValueAtTime(key.fifth, now);
        osc.frequency.exponentialRampToValueAtTime(key.oct, now + 0.10);
      } else {
        osc.frequency.setValueAtTime(key.minorThird, now);
        osc.frequency.exponentialRampToValueAtTime(key.fifth, now + 0.09);
      }
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.52, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + 0.14);
    }

    /** Hull impact audio: crisp tactile hit-confirm sweetening separated cleanly from muzzle fire & orchestra */
    playHullHit(arc, weaponDef, scale, worldX, worldY, camera, isPlayerInvolved) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const isRapidHit = weaponDef && (weaponDef.category === 'ballistic' || weaponDef.category === 'rotary');
      if (weaponDef && weaponDef.category === 'shrapnel') {
        if (now - this._lastShrapnelHitTime < 0.04) return;
        this._lastShrapnelHitTime = now;
      } else if (isRapidHit && !isPlayerInvolved) {
        if (now - this._lastRapidHitTime < 0.052) return;
        this._lastRapidHitTime = now;
      }

      const spatial = this._computeSpatial(worldX, worldY, camera);
      this.notifyMusicCombat(0.24 * (0.35 + 0.65 * spatial.gain), false, 'hit');
      const pitch = this._scalePitch(scale) * HB.Math.randRange(0.95, 1.05);
      const isHeavy =
        weaponDef &&
        (weaponDef.category === 'ordnance' ||
          weaponDef.category === 'kinetic' ||
          weaponDef.category === 'mine' ||
          weaponDef.category === 'torpedo' ||
          weaponDef.category === 'mlrs');
      const isAntiHull = weaponDef && weaponDef.hullDamageMult > 1.0;
      const hero = Boolean(isPlayerInvolved) || isHeavy || spatial.gain >= 0.85;

      if (hero) {
        if (isHeavy) {
          this._duckMusicBand('low', -3.6, 0.22);
          this._duckWorldSfx(0.68, 0.16);
        } else {
          this._duckMusicBand('mid', -2.4, 0.11);
        }
      }

      const baseVol = (isHeavy ? 0.38 : 0.25) * (isAntiHull ? 1.10 : 0.88);
      const out = this._createOutNode(spatial.pan, baseVol * spatial.gain, {
        hero,
        distanceLp: !hero && spatial.gain < 0.78 ? 1900 + spatial.gain * 2800 : 0
      });

      // Hull body punch (carved slightly tighter on rapid hits so impacts stay punchy without cello mud)
      const punch = this.ctx.createOscillator();
      const punchG = this.ctx.createGain();
      punch.type = isAntiHull ? 'triangle' : 'sine';
      const startHz = (isHeavy ? 145 : isRapidHit ? 210 : isAntiHull ? 185 : 230) * pitch;
      const endHz = (isHeavy ? 42 : isRapidHit ? 92 : 54) * pitch;
      const punchDur = isHeavy ? 0.20 : isRapidHit ? 0.075 : 0.12;
      punch.frequency.setValueAtTime(startHz, now);
      punch.frequency.exponentialRampToValueAtTime(endHz, now + punchDur);
      punchG.gain.setValueAtTime(isAntiHull ? 0.86 : 0.64, now);
      punchG.gain.exponentialRampToValueAtTime(0.001, now + punchDur + 0.015);
      punch.connect(punchG);
      punchG.connect(out);
      punch.start(now);
      punch.stop(now + punchDur + 0.03);

      // Armor impact crunch noise
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const nFilter = this.ctx.createBiquadFilter();
      nFilter.type = 'bandpass';
      nFilter.frequency.setValueAtTime(isAntiHull ? 1680 : 980, now);
      nFilter.Q.setValueAtTime(1.4, now);
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(isHeavy ? 0.66 : isAntiHull ? 0.50 : 0.34, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + (isHeavy ? 0.18 : 0.095));
      noise.connect(nFilter);
      nFilter.connect(nGain);
      nGain.connect(out);
      noise.start(now);
      noise.stop(now + 0.2);

      // Tactile crisp armor-confirm sweetener (lean metallic tick for player rapid hits; full crack for heavy anti-hull)
      if (isPlayerInvolved && isRapidHit) {
        this._clack(out, [2450 * pitch, 3650 * pitch], 0.014, 0.34, 0);
      } else if (isAntiHull && !isRapidHit) {
        const ping = this.ctx.createOscillator();
        const pingG = this.ctx.createGain();
        ping.type = 'triangle';
        ping.frequency.setValueAtTime(840, now);
        ping.frequency.exponentialRampToValueAtTime(480, now + 0.08);
        pingG.gain.setValueAtTime(0.22, now);
        pingG.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        ping.connect(pingG);
        pingG.connect(out);
        ping.start(now);
        ping.stop(now + 0.1);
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
      this.notifyMusicCombat(0.42 * (0.4 + 0.6 * spatial.gain), true);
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

    /** Chunky metallic structural shear + pressurized hull blowout when a ship section tears off */
    playHullShear(scale, worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      this.notifyMusicCombat(0.32 * (0.4 + 0.6 * spatial.gain), true);
      const pitch = this._scalePitch(scale);
      const out = this._createOutNode(spatial.pan, 0.50 * spatial.gain);

      // 1. Heavy structural snap sub-punch
      const punch = this.ctx.createOscillator();
      const punchG = this.ctx.createGain();
      punch.type = 'triangle';
      punch.frequency.setValueAtTime(145 * pitch, now);
      punch.frequency.exponentialRampToValueAtTime(34 * pitch, now + 0.34);
      punchG.gain.setValueAtTime(0.9, now);
      punchG.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      punch.connect(punchG);
      punchG.connect(out);
      punch.start(now);
      punch.stop(now + 0.4);

      // 2. Metallic steel-girder shear groan (resonant detuned saw pair)
      const metalFreqs = [340 * pitch, 485 * pitch];
      for (let i = 0; i < metalFreqs.length; i++) {
        const osc = this.ctx.createOscillator();
        const bp = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(metalFreqs[i], now);
        osc.frequency.exponentialRampToValueAtTime(metalFreqs[i] * 0.42, now + 0.28);
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(920 * pitch, now);
        bp.Q.setValueAtTime(3.2, now);
        g.gain.setValueAtTime(0.28, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
        osc.connect(bp);
        bp.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.34);
      }

      // 3. Sharp tearing debris burst
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1650 * pitch, now);
      filter.frequency.exponentialRampToValueAtTime(340 * pitch, now + 0.42);
      filter.Q.setValueAtTime(1.1, now);
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.75, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(out);
      noise.start(now);
      noise.stop(now + 0.48);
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

    /** Crisp tactical UI blip (target lock, arcs toggle, tactical pause) */
    playUiBlip(pitchMult) {
      if (!this._canPlay()) return;
      const p = pitchMult || 1.0;
      const now = this.ctx.currentTime;
      const out = this._createOutNode(0, 0.11);
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(760 * p, now);
      osc.frequency.exponentialRampToValueAtTime(1040 * p, now + 0.042);
      g.gain.setValueAtTime(0.55, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.052);
      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + 0.058);
    }

    /** Two-tone tactical radio chirp on Allied Fleet Orders (1 Follow, 2 Engage, 3 Focus) */
    playRadioChirp(order) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const out = this._createOutNode(0, 0.12);
      const notes =
        order === 'follow'
          ? [660, 880]
          : order === 'focus'
            ? [880, 1175]
            : [740, 932];
      notes.forEach((freq, idx) => {
        const t = now + idx * 0.048;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.5, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
        osc.connect(g);
        g.connect(out);
        osc.start(t);
        osc.stop(t + 0.062);
      });
    }

    /** Dull mineral thud when projectiles impact an asteroid */
    playRockHit(isMonolith, worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const out = this._createOutNode(spatial.pan, (isMonolith ? 0.18 : 0.22) * spatial.gain);

      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const baseHz = isMonolith ? 105 : 135;
      osc.frequency.setValueAtTime(baseHz * HB.Math.randRange(0.92, 1.08), now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.11);
      g.gain.setValueAtTime(0.75, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + 0.13);

      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(isMonolith ? 520 : 880, now);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.45, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      noise.connect(flt);
      flt.connect(ng);
      ng.connect(out);
      noise.start(now);
      noise.stop(now + 0.11);
    }

    /** Deep rocky crack & rumble when an asteroid splits or shatters */
    playAsteroidShatter(isSplit, worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const out = this._createOutNode(spatial.pan, (isSplit ? 0.42 : 0.34) * spatial.gain);

      const sub = this.ctx.createOscillator();
      const sg = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(isSplit ? 95 : 118, now);
      sub.frequency.exponentialRampToValueAtTime(28, now + (isSplit ? 0.48 : 0.32));
      sg.gain.setValueAtTime(0.9, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + (isSplit ? 0.52 : 0.35));
      sub.connect(sg);
      sg.connect(out);
      sub.start(now);
      sub.stop(now + (isSplit ? 0.55 : 0.38));

      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(920, now);
      flt.frequency.exponentialRampToValueAtTime(160, now + (isSplit ? 0.55 : 0.36));
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.8, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + (isSplit ? 0.58 : 0.38));
      noise.connect(flt);
      flt.connect(ng);
      ng.connect(out);
      noise.start(now);
      noise.stop(now + (isSplit ? 0.6 : 0.4));
    }

    /** Celebratory ascending emerald warp chime when a Freighter docks safely at the Starbase */
    playDockSafe(worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const out = this._createOutNode(spatial.pan, 0.24 * Math.max(0.55, spatial.gain));
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        const t = now + idx * 0.075;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.45, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
        osc.connect(g);
        g.connect(out);
        osc.start(t);
        osc.stop(t + 0.3);
      });
    }

    /** Deep atmospheric scorch & sub-bass rumble when a ship bounces off a planetary surface */
    playPlanetImpact(scale, worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const pitch = this._scalePitch(scale || 1);
      const out = this._createOutNode(spatial.pan, 0.44 * spatial.gain);

      const sub = this.ctx.createOscillator();
      const sg = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(92 * pitch, now);
      sub.frequency.exponentialRampToValueAtTime(26 * pitch, now + 0.48);
      sg.gain.setValueAtTime(0.95, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
      sub.connect(sg);
      sg.connect(out);
      sub.start(now);
      sub.stop(now + 0.55);

      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(780 * pitch, now);
      flt.frequency.exponentialRampToValueAtTime(190 * pitch, now + 0.46);
      flt.Q.setValueAtTime(0.8, now);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.75, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      noise.connect(flt);
      flt.connect(ng);
      ng.connect(out);
      noise.start(now);
      noise.stop(now + 0.5);
    }

    /** Crisp thermal sizzle pop when ordnance burns up against a planetary surface */
    playPlanetBurn(worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const out = this._createOutNode(spatial.pan, 0.16 * spatial.gain);

      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(1600, now);
      flt.frequency.exponentialRampToValueAtTime(420, now + 0.14);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.65, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      noise.connect(flt);
      flt.connect(ng);
      ng.connect(out);
      noise.start(now);
      noise.stop(now + 0.16);
    }

    /** Clean key-matched tactical cadence + Grounded Orchestral resolution on Victory or Defeat */
    playMatchResult(isVictory) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const key = this._getSuiteKey();
      const out = this._createOutNode(0, 0.2);
      const notes = isVictory
        ? [key.root, key.majorThird, key.fifth, key.oct]
        : [key.minorThird, key.root, key.fifth * 0.5];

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

      // Grounded Orchestral Resolution: wind down real stems cleanly, or play procedural D-minor chord fallback
      if (this.music && !this.musicMuted) {
        this.music.combatHeat = 0;
        this.music.engagementMomentum = 0;
        this.music.climaxActive = false;
        this.music.inCombatMode = false;
        if (!this.music.stemsActive) {
          if (isVictory) {
            this._musicTimpani(73.42, now + 0.02, 1.35, 0.34);
            this._musicCymbal(now + 0.04, 2.2, 0.14, false);
            this._musicBowedBass(73.42, now + 0.04, 3.4, 0.28);
            this._musicStringHarmony([293.66, 369.99, 440.0], now + 0.06, 3.6, 0.24);
            this._musicBowedViolin(587.33, now + 0.14, 3.2, 0.24, 440.0, true);
            this._musicFrenchHorn(293.66, now + 0.08, 3.2, 0.19, 220.0);
          } else {
            this._musicTimpani(73.42, now + 0.04, 1.5, 0.24);
            this._musicBowedBass(73.42, now + 0.06, 3.4, 0.26);
            this._musicStringHarmony([146.83, 220.0, 261.63, 349.23], now + 0.08, 3.6, 0.20);
          }
        }
      }
    }

    // =========================================================================
    // GROUNDED ORCHESTRAL ADAPTIVE SCORE ENGINE (String-Led D Minor Suite)
    // Two-Axis Adaptation:
    //   1. intensity   (0..1): Duel-normalized combat ferocity (works in 1v1!)
    //   2. battleScale (0..1): Encounter size (1v1 Chamber Strings -> Squadron -> Full Fleet Symphony)
    // Acoustic Wooden String-Body Formant Bus + Dry-Forward Scoring Stage (Zero Synth Drone!)
    // =========================================================================

    _createReverbImpulse(durationSec, decay) {
      const sr = this.ctx.sampleRate;
      const length = Math.max(1, Math.floor(sr * durationSec));
      const impulse = this.ctx.createBuffer(2, length, sr);
      for (let ch = 0; ch < 2; ch++) {
        const data = impulse.getChannelData(ch);
        let lp = 0;
        const tapOffset = ch === 0 ? 0 : 149;
        for (let i = 0; i < length; i++) {
          const t = i / length;
          const env = Math.pow(1 - t, decay);
          // Warm wooden scoring-stage acoustic decay (grounded, crisp, never cavernous/spacey)
          const white = Math.random() * 2 - 1;
          lp = lp * 0.62 + white * 0.38;
          // Distinct studio-stage wooden early reflections in first 38ms
          const early =
            i < sr * 0.038
              ? (i + tapOffset) % 380 < 16
                ? 0.78
                : 0.18
              : 1.0;
          data[i] = lp * env * early * 0.88;
        }
      }
      return impulse;
    }

    _initMusicEngine() {
      if (!this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime;

      const musicMasterGain = this.ctx.createGain();
      musicMasterGain.gain.setValueAtTime(this.muted || this.musicMuted ? 0 : this.musicVolume * 0.44, now);

      const duckGain = this.ctx.createGain();
      duckGain.gain.setValueAtTime(1.0, now);

      // Gentle scoring-stage glue compressor keeps dense string ostinatos & fleet tutti punchy & clean
      const musicComp = this.ctx.createDynamicsCompressor();
      musicComp.threshold.setValueAtTime(-15, now);
      musicComp.knee.setValueAtTime(16, now);
      musicComp.ratio.setValueAtTime(3.0, now);
      musicComp.attack.setValueAtTime(0.014, now);
      musicComp.release.setValueAtTime(0.2, now);

      // Grounded low-wood chest warmth (contrabass, cello & timpani body)
      const musicLowShelf = this.ctx.createBiquadFilter();
      musicLowShelf.type = 'lowshelf';
      musicLowShelf.frequency.setValueAtTime(125, now);
      musicLowShelf.gain.setValueAtTime(3.0, now);

      // Adaptive studio brightness filter: warm wood in calm, crisp bow rosin & brass clarity in combat
      const toneLP = this.ctx.createBiquadFilter();
      toneLP.type = 'lowpass';
      toneLP.frequency.setValueAtTime(2400, now);
      toneLP.Q.setValueAtTime(0.55, now);

      // Dry-forward Scoring Stage mix (intimate, physical, grounded — NOT washed-out space reverb)
      const dryBus = this.ctx.createGain();
      dryBus.gain.setValueAtTime(0.94, now);

      const wetBus = this.ctx.createGain();
      wetBus.gain.setValueAtTime(0.21, now);

      const percDryBus = this.ctx.createGain();
      percDryBus.gain.setValueAtTime(0.96, now);

      const percWetSend = this.ctx.createGain();
      percWetSend.gain.setValueAtTime(0.32, now);

      const convolver = this.ctx.createConvolver();
      convolver.buffer = this._createReverbImpulse(1.15, 3.6);

      // Dedicated Acoustic Wooden String-Body Formant Bus (turns oscillators into grounded bowed wood!)
      const stringInput = this.ctx.createGain();
      stringInput.gain.setValueAtTime(1.0, now);

      const stringHP = this.ctx.createBiquadFilter();
      stringHP.type = 'highpass';
      stringHP.frequency.setValueAtTime(52, now);
      stringHP.Q.setValueAtTime(0.7, now);

      // Cello / Contrabass spruce air-cavity resonance (~235 Hz)
      const woodBody1 = this.ctx.createBiquadFilter();
      woodBody1.type = 'peaking';
      woodBody1.frequency.setValueAtTime(235, now);
      woodBody1.Q.setValueAtTime(1.25, now);
      woodBody1.gain.setValueAtTime(4.2, now);

      // Violin / Viola main wooden top-plate resonance (~520 Hz)
      const woodBody2 = this.ctx.createBiquadFilter();
      woodBody2.type = 'peaking';
      woodBody2.frequency.setValueAtTime(520, now);
      woodBody2.Q.setValueAtTime(1.45, now);
      woodBody2.gain.setValueAtTime(3.2, now);

      // Bridge & bow-hair clarity presence (~1550 Hz)
      const bridgePresence = this.ctx.createBiquadFilter();
      bridgePresence.type = 'peaking';
      bridgePresence.frequency.setValueAtTime(1550, now);
      bridgePresence.Q.setValueAtTime(1.35, now);
      bridgePresence.gain.setValueAtTime(2.4, now);

      // Smooth acoustic rolloff above 3.4kHz removes raw sawtooth synth buzz
      const stringWarmLP = this.ctx.createBiquadFilter();
      stringWarmLP.type = 'lowpass';
      stringWarmLP.frequency.setValueAtTime(3400, now);
      stringWarmLP.Q.setValueAtTime(0.6, now);

      const musicInput = this.ctx.createGain();
      musicInput.gain.setValueAtTime(1.0, now);

      const percInput = this.ctx.createGain();
      percInput.gain.setValueAtTime(1.0, now);

      // Route Acoustic String Bus -> Main Stage Bus
      stringInput.connect(stringHP);
      stringHP.connect(woodBody1);
      woodBody1.connect(woodBody2);
      woodBody2.connect(bridgePresence);
      bridgePresence.connect(stringWarmLP);
      stringWarmLP.connect(musicInput);

      // Route Orchestra & Percussion through Scoring Stage dry/wet
      musicInput.connect(dryBus);
      musicInput.connect(convolver);

      percInput.connect(percDryBus);
      percInput.connect(percWetSend);
      percWetSend.connect(convolver);

      convolver.connect(wetBus);
      dryBus.connect(musicLowShelf);
      percDryBus.connect(musicLowShelf);
      wetBus.connect(musicLowShelf);
      musicLowShelf.connect(toneLP);
      toneLP.connect(musicComp);

      // Separate clean studio stem bus (bypasses procedural formant/lowpass filters!)
      // and procedural fallback bus (crossfades out automatically once stems decode).
      const procBus = this.ctx.createGain();
      procBus.gain.setValueAtTime(1.0, now);
      musicComp.connect(procBus);
      procBus.connect(duckGain);

      const stemBus = this.ctx.createGain();
      stemBus.gain.setValueAtTime(0.0001, now);

      // Surgical spectral EQ sidechain nodes on stemBus (carve narrow windows for SFX without audible volume pumping!)
      const stemLowCarve = this.ctx.createBiquadFilter();
      stemLowCarve.type = 'lowshelf';
      stemLowCarve.frequency.setValueAtTime(125, now);
      stemLowCarve.gain.setValueAtTime(0, now);

      const stemMidCarve = this.ctx.createBiquadFilter();
      stemMidCarve.type = 'peaking';
      stemMidCarve.frequency.setValueAtTime(2100, now);
      stemMidCarve.Q.setValueAtTime(1.1, now);
      stemMidCarve.gain.setValueAtTime(0, now);

      stemBus.connect(stemLowCarve);
      stemLowCarve.connect(stemMidCarve);
      stemMidCarve.connect(duckGain);

      duckGain.connect(musicMasterGain);
      musicMasterGain.connect(this.masterGain);

      // 16-Bar A-B Grounded Symphonic Progression in D Minor (procedural fallback only)
      // A (0-7):  Dm | Dm | Bb | Bb | C | C | Gm | A
      // B (8-15): Dm | Dm | F  | F  | Bb | Bb | C | A
      const C_DM = {
        root: 73.42,
        fifth: 110.0,
        brass: [146.83, 220.0, 293.66],
        strings: [220.0, 293.66, 349.23],
        pizz: [73.42, 110.0, 146.83, 174.61],
        ost: [146.83, 146.83, 174.61, 220.0, 146.83, 220.0, 174.61, 164.81]
      };
      const C_BB = {
        root: 58.27,
        fifth: 87.31,
        brass: [116.54, 174.61, 233.08],
        strings: [174.61, 233.08, 293.66],
        pizz: [58.27, 87.31, 116.54, 146.83],
        ost: [116.54, 116.54, 146.83, 174.61, 116.54, 174.61, 146.83, 130.81]
      };
      const C_C = {
        root: 65.41,
        fifth: 98.0,
        brass: [130.81, 196.0, 261.63],
        strings: [196.0, 261.63, 329.63],
        pizz: [65.41, 98.0, 130.81, 164.81],
        ost: [130.81, 130.81, 164.81, 196.0, 130.81, 196.0, 164.81, 146.83]
      };
      const C_GM = {
        root: 98.0,
        fifth: 73.42,
        brass: [98.0, 146.83, 233.08],
        strings: [196.0, 233.08, 293.66],
        pizz: [98.0, 116.54, 146.83, 196.0],
        ost: [98.0, 98.0, 116.54, 146.83, 98.0, 146.83, 116.54, 130.81]
      };
      const C_A = {
        root: 55.0,
        fifth: 82.41,
        brass: [110.0, 164.81, 220.0],
        strings: [164.81, 220.0, 277.18],
        pizz: [55.0, 82.41, 110.0, 138.59],
        ost: [110.0, 110.0, 138.59, 164.81, 110.0, 164.81, 138.59, 164.81]
      };
      const C_F = {
        root: 87.31,
        fifth: 65.41,
        brass: [174.61, 261.63, 349.23],
        strings: [174.61, 261.63, 349.23],
        pizz: [87.31, 130.81, 174.61, 220.0],
        ost: [87.31, 87.31, 130.81, 174.61, 87.31, 174.61, 130.81, 146.83]
      };

      const chords = [
        C_DM, C_DM, C_BB, C_BB, C_C, C_C, C_GM, C_A,
        C_DM, C_DM, C_F,  C_F,  C_BB, C_BB, C_C, C_A
      ];

      // Heroic 16-Bar Bowed Violin & Horn Theme: [stepInBar, freq, stepsDur, slideFromFreq]
      const melodyBars = [
        [[0, 293.66, 6], [6, 329.63, 2], [8, 349.23, 6], [14, 440.0, 2]],
        [[0, 392.0, 4], [4, 349.23, 4], [8, 329.63, 4], [12, 293.66, 4]],
        [[0, 466.16, 8, 440.0], [8, 440.0, 4], [12, 349.23, 4]],
        [[0, 293.66, 8], [8, 349.23, 8]],
        [[0, 392.0, 6], [6, 440.0, 2], [8, 392.0, 4], [12, 329.63, 4]],
        [[0, 523.25, 8, 466.16], [8, 392.0, 4], [12, 329.63, 4]],
        [[0, 392.0, 6], [6, 440.0, 2], [8, 466.16, 8]],
        [[0, 440.0, 10], [10, 392.0, 2], [12, 329.63, 4]],
        [[0, 440.0, 6], [6, 587.33, 6, 523.25], [12, 523.25, 4]],
        [[0, 440.0, 8], [8, 349.23, 4], [12, 440.0, 4]],
        [[0, 523.25, 8, 440.0], [8, 587.33, 4], [12, 523.25, 4]],
        [[0, 440.0, 8], [8, 349.23, 8]],
        [[0, 587.33, 6], [6, 523.25, 2], [8, 466.16, 4], [12, 440.0, 4]],
        [[0, 349.23, 6], [6, 392.0, 2], [8, 440.0, 8]],
        [[0, 523.25, 6], [6, 587.33, 2], [8, 659.25, 8, 587.33]],
        [[0, 659.25, 6], [6, 587.33, 2], [8, 554.37, 8]]
      ];

      this.music = {
        masterGain: musicMasterGain,
        duckGain,
        procBus,
        stemBus,
        stemLowCarve,
        stemMidCarve,
        toneLP,
        input: musicInput,
        stringInput,
        percInput,
        wetBus,
        chords,
        melodyBars,
        bpm: 108,
        stepDur: 60 / 108 / 4,
        stepIndex: 0,
        nextStepTime: now + 0.16,
        lastUpdateTime: now,
        wasPlaying: false,
        intensity: 0.05,
        targetIntensity: 0.05,
        battleScale: 0,
        targetBattleScale: 0,
        battlePoints: 2.0,
        climaxHeat: 0,
        combatHeat: 0,
        engagementMomentum: 0,
        sensorHintHeat: 0,
        sectorClear: true,
        nearestHostileDist: Infinity,
        lastContactStingTime: -99,
        lastHintStingTime: -99,
        lastEngageStingTime: -99,
        lastStingerPlayTime: -99,
        wasInCombat: false,
        // Dual-Suite 7-Movement Real Orchestral Stem State + Beat-Quantized Transition Stingers
        suites: ['sovereign_fleet', 'starlight_vanguard'],
        suiteBpm: { sovereign_fleet: 104, starlight_vanguard: 112 },
        tiers: ['approach', 'duel', 'duel_climax', 'skirmish', 'skirmish_climax', 'capital', 'capital_climax'],
        stingers: ['ignite', 'climax_hit'],
        suiteCache: {},
        stingerCache: {},
        suitePromises: {},
        activeSuiteId: null,
        suiteStreak: 0,
        suiteLoadToken: 0,
        stemStartTime: now,
        stemNodes: null,
        stemsActive: false,
        activeMovement: 'approach',
        activeScaleTier: 'duel',
        inCombatMode: false,
        combatModeChangeTime: now,
        climaxActive: false,
        climaxStartTime: -99,
        hasCapitalEngaged: false,
        warmedAlternate: false
      };

      // Begin loading a randomly selected orchestral suite immediately on unlock
      const initialSuite = this._pickRandomSuite(null);
      this._activateMusicSuite(initialSuite);
    }

    /** Pick randomly between both orchestral suites while preventing repetitive streaks */
    _pickRandomSuite(prevSuite) {
      const m = this.music;
      const list = m && m.suites ? m.suites : ['sovereign_fleet', 'starlight_vanguard'];
      if (!prevSuite || list.length < 2) {
        const picked = list[Math.floor(Math.random() * list.length)];
        if (m) m.suiteStreak = 1;
        return picked;
      }
      const others = list.filter((s) => s !== prevSuite);
      // Guarantee switch after 2 matches in a row; otherwise 68% switch / 32% stay for genuine variety
      const shouldSwitch = (m.suiteStreak || 0) >= 2 || Math.random() < 0.68;
      if (shouldSwitch) {
        const picked = others[Math.floor(Math.random() * others.length)];
        m.suiteStreak = 1;
        return picked;
      }
      m.suiteStreak = (m.suiteStreak || 1) + 1;
      return prevSuite;
    }

    /** Decode a single movement MP3 from inline standalone data-URI map or assets/audio/ */
    _fetchAndDecodeMovement(suiteId, tierId) {
      if (!this.ctx || typeof this.ctx.decodeAudioData !== 'function') {
        return Promise.reject(new Error('decodeAudioData unavailable'));
      }
      const key = `${suiteId}/${tierId}`;
      const inlineMap = HB.INLINE_AUDIO_URLS;
      if (inlineMap && typeof inlineMap[key] === 'string' && typeof global.atob === 'function') {
        try {
          const uri = inlineMap[key];
          const commaIdx = uri.indexOf(',');
          const b64 = commaIdx >= 0 ? uri.slice(commaIdx + 1) : uri;
          const bin = global.atob(b64);
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          return this.ctx.decodeAudioData(bytes.buffer.slice(0));
        } catch (err) {
          return Promise.reject(err);
        }
      }
      if (typeof global.fetch !== 'function') {
        return Promise.reject(new Error('fetch unavailable'));
      }
      const url = `assets/audio/${suiteId}/${tierId}.mp3`;
      return global
        .fetch(url)
        .then((res) => {
          if (!res || !res.ok) throw new Error(`HTTP ${res ? res.status : 0} for ${url}`);
          return res.arrayBuffer();
        })
        .then((ab) => this.ctx.decodeAudioData(ab));
    }

    /** Load & cache all 7 sample-locked movements + optional orchestral transition stingers for one suite */
    _loadMusicSuite(suiteId) {
      const m = this.music;
      if (!m) return Promise.reject(new Error('music uninitialized'));
      if (m.suiteCache[suiteId]) return Promise.resolve(m.suiteCache[suiteId]);
      if (m.suitePromises[suiteId]) return m.suitePromises[suiteId];

      const p = Promise.all(
        m.tiers.map((tierId) =>
          this._fetchAndDecodeMovement(suiteId, tierId).then((buf) => [tierId, buf])
        )
      )
        .then((entries) => {
          const decoded = {};
          for (let i = 0; i < entries.length; i++) {
            decoded[entries[i][0]] = entries[i][1];
          }
          m.suiteCache[suiteId] = decoded;

          // Load key-matched transition stingers non-blockingly (ignite, climax_hit)
          if (m.stingers && !m.stingerCache[suiteId]) {
            m.stingerCache[suiteId] = {};
            m.stingers.forEach((stId) => {
              this._fetchAndDecodeMovement(suiteId, stId)
                .then((buf) => {
                  if (this.music && this.music.stingerCache[suiteId]) {
                    this.music.stingerCache[suiteId][stId] = buf;
                  }
                })
                .catch(() => {});
            });
          }

          return decoded;
        })
        .catch((err) => {
          delete m.suitePromises[suiteId];
          throw err;
        });

      m.suitePromises[suiteId] = p;
      return p;
    }

    /** Fade out and stop currently running orchestral stem AudioBufferSourceNodes */
    _stopMusicSuiteStems(fadeTau) {
      const m = this.music;
      if (!m || !m.stemNodes || !this.ctx) return;
      const old = m.stemNodes;
      m.stemNodes = null;
      const now = this.ctx.currentTime;
      const tau = fadeTau || 0.24;
      for (let i = 0; i < m.tiers.length; i++) {
        const t = m.tiers[i];
        try {
          if (old.gains[t]) old.gains[t].gain.setTargetAtTime(0.0001, now, tau);
          if (old.sources[t]) old.sources[t].stop(now + tau * 4.5);
        } catch (_) {}
      }
    }

    /** Start all 7 decoded movements of suiteId sample-locked on the same AudioContext clock */
    _startMusicSuiteStems(suiteId, decoded) {
      const m = this.music;
      if (!m || !this.ctx || !decoded) return;
      this._stopMusicSuiteStems(0.28);

      const now = this.ctx.currentTime + 0.04;
      const sources = {};
      const gains = {};
      const activeMv = m.activeMovement || 'approach';

      for (let i = 0; i < m.tiers.length; i++) {
        const t = m.tiers[i];
        const buf = decoded[t];
        if (!buf) continue;
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        src.loopStart = 0;
        src.loopEnd = buf.duration;

        const g = this.ctx.createGain();
        const target = t === activeMv ? 1.0 : 0.0001;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.setTargetAtTime(target, now, 0.28);

        src.connect(g);
        g.connect(m.stemBus);
        src.start(now);

        sources[t] = src;
        gains[t] = g;
      }

      m.stemNodes = { suiteId, sources, gains };
      m.activeSuiteId = suiteId;
      m.stemStartTime = now;
      m.stemsActive = true;

      // Crossfade cleanly out of procedural fallback and into the studio orchestra
      if (m.procBus) m.procBus.gain.setTargetAtTime(0.0001, now, 0.22);
      if (m.stemBus) m.stemBus.gain.setTargetAtTime(1.0, now, 0.28);
    }

    /** Activate a suite (instant if cached, async load otherwise with stale-request protection) */
    _activateMusicSuite(suiteId) {
      const m = this.music;
      if (!m || !suiteId) return;
      const token = ++m.suiteLoadToken;
      m.activeSuiteId = suiteId;

      if (m.suiteCache[suiteId]) {
        this._startMusicSuiteStems(suiteId, m.suiteCache[suiteId]);
        return;
      }

      this._loadMusicSuite(suiteId)
        .then((decoded) => {
          if (!this.music || this.music.suiteLoadToken !== token) return;
          this._startMusicSuiteStems(suiteId, decoded);
          // Politely warm-cache the alternate suite in the background so future match switches are 0ms instant
          if (!this.music.warmedAlternate && typeof global.setTimeout === 'function') {
            this.music.warmedAlternate = true;
            const alt = this.music.suites.find((s) => s !== suiteId);
            if (alt && !this.music.suiteCache[alt]) {
              global.setTimeout(() => {
                if (this.music && !this.music.suiteCache[alt]) {
                  this._loadMusicSuite(alt).catch(() => {});
                }
              }, 2200);
            }
          }
        })
        .catch(() => {
          // Automatic graceful fallback: procedural orchestral engine remains active on procBus
        });
    }

    /** Compute the next beat timestamp aligned to the active orchestral suite's clock */
    _nextBeatTime(now) {
      const m = this.music;
      if (!m || !m.stemsActive) return now;
      const bpm = (m.suiteBpm && m.suiteBpm[m.activeSuiteId]) || 104;
      const beatSec = 60 / bpm;
      const elapsed = Math.max(0, now - (m.stemStartTime || now));
      const nextBeatIdx = Math.ceil((elapsed + 0.025) / beatSec);
      const tBeat = (m.stemStartTime || now) + nextBeatIdx * beatSec;
      return Math.min(now + beatSec, Math.max(now + 0.02, tBeat));
    }

    /** Fire a key-matched real orchestral transition stinger (ignite / climax_hit) on the quantized beat */
    _playOrchestralStinger(stingerId, atTime) {
      const m = this.music;
      if (!m || !m.stemsActive || !this.ctx || this.muted || this.musicMuted) return false;
      const now = this.ctx.currentTime;
      if (now - (m.lastStingerPlayTime || -99) < 5.5) return false;
      const suiteStingers = m.stingerCache && m.stingerCache[m.activeSuiteId];
      const buf = suiteStingers && suiteStingers[stingerId];
      if (!buf) return false;

      m.lastStingerPlayTime = now;
      const tStart = Math.max(now + 0.01, atTime || now);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const g = this.ctx.createGain();
      const lvl = stingerId === 'climax_hit' ? 0.82 : 0.78;
      g.gain.setValueAtTime(lvl, tStart);
      src.connect(g);
      g.connect(m.stemBus);
      src.start(tStart);
      return true;
    }

    /** Smoothly crossfade horizontal movement gains to the target movement (optionally beat-quantized) */
    _applyStemMovementGains(targetMovement, atTime, tau) {
      const m = this.music;
      if (!m || !m.stemNodes) return;
      const tConst = tau || 0.55;
      const tStart = Math.max(this.ctx.currentTime, atTime || this.ctx.currentTime);
      for (let i = 0; i < m.tiers.length; i++) {
        const tier = m.tiers[i];
        const gNode = m.stemNodes.gains[tier];
        if (!gNode) continue;
        gNode.gain.setTargetAtTime(tier === targetMovement ? 1.0 : 0.0001, tStart, tConst);
      }
    }

    /** Compute target movement among all 7 movements with smooth tier & climax hysteresis */
    _selectTargetMovement(isPlaying, now) {
      const m = this.music;
      if (!m) return 'approach';

      if (!isPlaying) {
        m.inCombatMode = false;
        m.climaxActive = false;
        return 'approach';
      }

      // 1. Out-of-combat Approach vs Active Combat (with hysteresis to prevent flicker)
      if (!m.inCombatMode) {
        if (m.intensity >= 0.34 || m.combatHeat >= 0.16) {
          m.inCombatMode = true;
          m.combatModeChangeTime = now;
        }
      } else if (m.sectorClear && m.intensity < 0.24 && now - (m.combatModeChangeTime || 0) >= 3.0) {
        m.inCombatMode = false;
        m.climaxActive = false;
        m.combatModeChangeTime = now;
      }

      if (!m.inCombatMode) {
        return 'approach';
      }

      // 2. Encounter Scale Tier (1v1 Duel vs Squadron Skirmish vs Capital Fleet Clash)
      const bp = m.battlePoints || 2.0;
      let scaleTier = m.activeScaleTier || 'duel';
      if (m.hasCapitalEngaged || bp >= 14.5) {
        scaleTier = 'capital';
      } else if (scaleTier === 'capital') {
        if (bp < 11.5 && !m.hasCapitalEngaged) {
          scaleTier = bp >= 3.4 ? 'skirmish' : 'duel';
        }
      } else if (bp >= 3.4) {
        scaleTier = 'skirmish';
      } else if (scaleTier === 'skirmish') {
        if (bp < 2.6) scaleTier = 'duel';
      } else {
        scaleTier = 'duel';
      }
      m.activeScaleTier = scaleTier;

      // 3. Dedicated Climax Trigger (with 4.5s minimum phrase hold & hysteresis)
      if (!m.climaxActive) {
        if ((m.climaxHeat || 0) >= 0.40 || m.intensity >= 0.84) {
          m.climaxActive = true;
          m.climaxStartTime = now;
        }
      } else if (now - (m.climaxStartTime || 0) >= 4.5 && (m.climaxHeat || 0) < 0.22 && m.intensity < 0.68) {
        m.climaxActive = false;
      }

      return m.climaxActive ? `${scaleTier}_climax` : scaleTier;
    }

    /** Expose current orchestral suite & movement name for HUD/telemetry/tests */
    getMusicState() {
      const m = this.music;
      if (!m) return { suite: null, movement: 'approach', stemsActive: false };
      return {
        suite: m.activeSuiteId,
        movement: m.activeMovement || 'approach',
        stemsActive: Boolean(m.stemsActive),
        intensity: m.intensity || 0,
        battleScale: m.battleScale || 0,
        climaxActive: Boolean(m.climaxActive)
      };
    }

    /**
     * Bump live combat intensity when weapons fire, shields block/collapse, or hulls explode.
     * - sourceType === 'fire' is range-gated so test-firing into empty space on approach never breaks Approach.
     * - duckBig applies surgical low-band EQ sidechaining + lightweight HDR world-SFX ducking (minimal full-band dip).
     */
    notifyMusicCombat(amount, duckBig, sourceType) {
      if (!this.music || !this.ctx) return;
      let add = Math.max(0, amount || 0.05);
      // Range-gate gunfire heat so firing blind out of combat range never prematurely kicks Approach into Combat
      if (sourceType === 'fire' && (this.music.nearestHostileDist || 0) > 1300) {
        add *= 0.08;
      }
      this.music.combatHeat = Math.min(1.0, (this.music.combatHeat || 0) + add);
      this.music.engagementMomentum = Math.min(1.0, (this.music.engagementMomentum || 0) + add * 0.85);
      if (duckBig && !this.muted && !this.musicMuted) {
        const now = this.ctx.currentTime;
        // Surgical low-end carve + HDR world-SFX ducking keeps massive explosions huge without pumping the score
        this._duckMusicBand('low', -4.5, 0.28);
        this._duckWorldSfx(0.56, 0.22);
        const dg = this.music.duckGain.gain;
        dg.cancelScheduledValues(now);
        dg.setTargetAtTime(this.music.stemsActive ? 0.85 : 0.74, now, 0.025);
        dg.setTargetAtTime(1.0, now + 0.16, 0.28);
      }
    }

    /** Crisp, grounded string + timpani ignition cue when a duel or battle breaks out from calm (procedural fallback only) */
    _triggerEngagementSting(now, battleScale) {
      const m = this.music;
      if (!m || m.stemsActive || !this._canPlay() || this.musicMuted) return;
      if (now - (m.lastEngageStingTime || -99) < 11.0) return;
      m.lastEngageStingTime = now;
      const sc = HB.Math.clamp(battleScale || 0, 0, 1);
      // Crisp double timpani + aggressive rising spiccato cello/viola run + bowed bass downbeat
      this._musicTimpani(73.42, now, 0.42, 0.28 + 0.06 * sc);
      this._musicTimpani(110.0, now + 0.13, 0.72, 0.34 + 0.08 * sc);
      this._musicSpiccato(146.83, now, 0.12, 0.22, true);
      this._musicSpiccato(174.61, now + 0.065, 0.12, 0.20, false);
      this._musicSpiccato(220.0, now + 0.13, 0.24, 0.26, true);
      this._musicBowedBass(73.42, now + 0.13, 1.15, 0.28);
      if (sc >= 0.2) {
        this._musicFrenchHorn(220.0, now + 0.14, 1.1, 0.16 + 0.10 * sc, 196.0);
      }
      if (sc >= 0.45) {
        this._musicCymbal(now + 0.12, 1.3, 0.12 * sc, false);
      }
    }

    /**
     * Trigger grounded orchestral sensor contact cue:
     * - isHint = true: unseen enemy approaching outer sensor edge (tense muted cello interval)
     * - isHint = false: confirmed sensor lock (woody pizzicato bass/cello + bowed cello/timpani gravitas)
     */
    triggerSensorContactSting(shipClass, isHint) {
      if (!this._canPlay() || this.musicMuted || !this.music) return;
      const now = this.ctx.currentTime;
      const m = this.music;

      if (isHint) {
        if (now - m.lastHintStingTime < 14.0) return;
        m.lastHintStingTime = now;
        m.sensorHintHeat = Math.max(m.sensorHintHeat || 0, 0.45);
        if (m.stemsActive) return;
        // Subtle tense muted cello pizzicato + hushed low bow (procedural fallback only)
        this._musicPizzicato(146.83, now, 0.45, 0.15);
        this._musicBowedBass(73.42, now + 0.05, 1.4, 0.14);
        return;
      }

      if (now - m.lastContactStingTime < 7.5) return;
      m.lastContactStingTime = now;
      m.sensorHintHeat = 1.0;
      if (m.stemsActive) return;

      const isCapital =
        shipClass === 'Cruiser' ||
        shipClass === 'Destroyer' ||
        shipClass === 'Frigate' ||
        shipClass === 'Corvette' ||
        shipClass === 'Bastion';
      // Grounded pizzicato double-pluck + deep bowed cello & timpani (plus low brass for capital ships)
      this._musicPizzicato(isCapital ? 146.83 : 293.66, now, 0.55, 0.20);
      this._musicPizzicato(isCapital ? 220.0 : 440.0, now + 0.13, 0.55, 0.16);
      this._musicTimpani(isCapital ? 55.0 : 73.42, now + 0.02, 0.85, isCapital ? 0.28 : 0.18);
      this._musicBowedBass(shipClass === 'Cruiser' ? 55.0 : 73.42, now + 0.04, 1.8, isCapital ? 0.28 : 0.20);
      if (isCapital) {
        this._musicLowBrass(shipClass === 'Cruiser' ? 55.0 : 73.42, now + 0.06, 2.0, 0.20, 760);
      }
    }

    /** Stealth Cloak Field engage / decloak crystalline phase-shift shimmer */
    playCloakToggle(engaging, worldX, worldY, camera) {
      if (!this.ready || this.muted) return;
      const att = this._spatialAttenuation(worldX, worldY, camera);
      if (att <= 0.02) return;
      const now = this.ctx.currentTime;
      const o1 = this.ctx.createOscillator();
      const o2 = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o1.type = 'sine';
      o2.type = 'triangle';
      if (engaging) {
        o1.frequency.setValueAtTime(520, now);
        o1.frequency.exponentialRampToValueAtTime(165, now + 0.42);
        o2.frequency.setValueAtTime(780, now);
        o2.frequency.exponentialRampToValueAtTime(248, now + 0.42);
      } else {
        o1.frequency.setValueAtTime(175, now);
        o1.frequency.exponentialRampToValueAtTime(620, now + 0.34);
        o2.frequency.setValueAtTime(260, now);
        o2.frequency.exponentialRampToValueAtTime(930, now + 0.34);
      }
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.18 * att, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + (engaging ? 0.46 : 0.38));
      o1.connect(g);
      o2.connect(g);
      g.connect(this.masterGain);
      o1.start(now);
      o2.start(now);
      o1.stop(now + 0.48);
      o2.stop(now + 0.48);
    }

    /** Capital ECM Countermeasure Pulse: sweeping resonant electromagnetic warble + static burst */
    playEcmPulse(worldX, worldY, camera) {
      if (!this.ready || this.muted) return;
      const att = this._spatialAttenuation(worldX, worldY, camera);
      if (att <= 0.02) return;
      const now = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      const g = this.ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(640, now);
      o.frequency.exponentialRampToValueAtTime(115, now + 0.68);
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(28, now);
      lfoGain.gain.setValueAtTime(95, now);
      lfo.connect(lfoGain);
      lfoGain.connect(o.frequency);
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(1100, now);
      filt.frequency.exponentialRampToValueAtTime(240, now + 0.68);
      filt.Q.setValueAtTime(3.2, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.24 * att, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
      o.connect(filt);
      filt.connect(g);
      g.connect(this.masterGain);
      o.start(now);
      lfo.start(now);
      o.stop(now + 0.74);
      lfo.stop(now + 0.74);
    }

    // --- Grounded Acoustic Orchestral Voices (Strings Front & Center) ---

    /** Grounded woody Pizzicato Cello / Contrabass (plucked acoustic string, zero spacey shimmer) */
    _musicPizzicato(freq, time, dur, vol) {
      const m = this.music;
      if (!m || vol <= 0.002 || !freq) return;
      const safeDur = Math.max(0.12, Math.min(0.65, dur || 0.34));
      const dest = m.stringInput || m.input;

      const body = this.ctx.createOscillator();
      const harm = this.ctx.createOscillator();
      const harmG = this.ctx.createGain();
      const flt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();

      body.type = 'triangle';
      harm.type = 'sine';
      // Slight natural pluck pitch settle (+1.2% -> true pitch over 18ms)
      body.frequency.setValueAtTime(freq * 1.012, time);
      body.frequency.exponentialRampToValueAtTime(freq, time + 0.018);
      harm.frequency.setValueAtTime(freq * 2.0, time);
      harmG.gain.setValueAtTime(0.24, time);

      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(Math.min(2200, freq * 5.0), time);
      flt.frequency.exponentialRampToValueAtTime(Math.max(180, freq * 1.35), time + safeDur * 0.65);
      flt.Q.setValueAtTime(0.7, time);

      g.gain.setValueAtTime(0.0008, time);
      g.gain.linearRampToValueAtTime(vol, time + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0008, time + safeDur);

      body.connect(flt);
      harm.connect(harmG);
      harmG.connect(flt);
      flt.connect(g);
      g.connect(dest);
      body.start(time);
      harm.start(time);
      body.stop(time + safeDur + 0.03);
      harm.stop(time + safeDur + 0.03);
    }

    /** Articulated Bowed Contrabass & Cello Section (real bow attack & release — replaces endless synth drone!) */
    _musicBowedBass(freq, time, dur, vol) {
      const m = this.music;
      if (!m || vol <= 0.002 || !freq) return;
      const safeDur = Math.max(0.22, dur);
      const dest = m.stringInput || m.input;

      const o1 = this.ctx.createOscillator();
      const o2 = this.ctx.createOscillator();
      const tri = this.ctx.createOscillator();
      const triG = this.ctx.createGain();
      const flt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();

      o1.type = 'sawtooth';
      o2.type = 'sawtooth';
      tri.type = 'triangle';
      o1.frequency.setValueAtTime(freq, time);
      o2.frequency.setValueAtTime(freq, time);
      tri.frequency.setValueAtTime(freq, time);
      o1.detune.setValueAtTime(-7, time);
      o2.detune.setValueAtTime(7, time);
      triG.gain.setValueAtTime(0.7, time);

      // Non-resonant woody lowpass (Q=0.68 -> zero synth filter-sweep honk!)
      const peakCut = Math.min(1350, Math.max(420, freq * 6.5));
      const atk = Math.min(0.14, safeDur * 0.25);
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(Math.max(180, freq * 2.2), time);
      flt.frequency.exponentialRampToValueAtTime(peakCut, time + atk);
      flt.frequency.exponentialRampToValueAtTime(Math.max(200, peakCut * 0.55), time + safeDur);
      flt.Q.setValueAtTime(0.68, time);

      g.gain.setValueAtTime(0.0008, time);
      g.gain.linearRampToValueAtTime(vol, time + atk);
      g.gain.setValueAtTime(vol * 0.86, time + Math.max(atk + 0.01, safeDur * 0.72));
      g.gain.exponentialRampToValueAtTime(0.0008, time + safeDur);

      o1.connect(flt);
      o2.connect(flt);
      tri.connect(triG);
      triG.connect(flt);
      flt.connect(g);
      g.connect(dest);

      o1.start(time);
      o2.start(time);
      tri.start(time);
      o1.stop(time + safeDur + 0.04);
      o2.stop(time + safeDur + 0.04);
      tri.stop(time + safeDur + 0.04);
    }

    /** Fierce Bowed Cello / Viola Spiccato Ostinato (woody triangle+saw blend + bow rosin scratch) */
    _musicSpiccato(freq, time, dur, vol, accent) {
      const m = this.music;
      if (!m || vol <= 0.002 || !freq) return;
      const safeDur = Math.max(0.075, dur);
      const dest = m.stringInput || m.input;

      const o1 = this.ctx.createOscillator();
      const o2 = this.ctx.createOscillator();
      const tri = this.ctx.createOscillator();
      const triG = this.ctx.createGain();
      const flt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();

      o1.type = 'sawtooth';
      o2.type = 'sawtooth';
      tri.type = 'triangle';
      o1.frequency.setValueAtTime(freq, time);
      o2.frequency.setValueAtTime(freq, time);
      tri.frequency.setValueAtTime(freq, time);
      o1.detune.setValueAtTime(-6.5, time);
      o2.detune.setValueAtTime(6.5, time);
      triG.gain.setValueAtTime(0.55, time);

      // Flat-Q woody bow envelope (Q=0.82 -> crisp acoustic bow pull, zero synth zap!)
      const peakCut = Math.min(2800, freq * (accent ? 7.8 : 5.4));
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(Math.max(240, freq * 2.0), time);
      flt.frequency.exponentialRampToValueAtTime(Math.max(360, peakCut), time + 0.015);
      flt.frequency.exponentialRampToValueAtTime(Math.max(240, freq * 1.8), time + safeDur);
      flt.Q.setValueAtTime(0.82, time);

      g.gain.setValueAtTime(0.0008, time);
      g.gain.linearRampToValueAtTime(vol, time + 0.013);
      g.gain.exponentialRampToValueAtTime(0.0008, time + safeDur);

      o1.connect(flt);
      o2.connect(flt);
      tri.connect(triG);
      triG.connect(flt);
      flt.connect(g);
      g.connect(dest);

      o1.start(time);
      o2.start(time);
      tri.start(time);
      o1.stop(time + safeDur + 0.03);
      o2.stop(time + safeDur + 0.03);
      tri.stop(time + safeDur + 0.03);

      // Tactile bow-hair rosin attack scratch on accented strokes
      if (accent && this.noiseBuffer) {
        const n = this.ctx.createBufferSource();
        n.buffer = this.noiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1750, time);
        bp.Q.setValueAtTime(2.2, time);
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.0008, time);
        ng.gain.linearRampToValueAtTime(vol * 0.28, time + 0.004);
        ng.gain.exponentialRampToValueAtTime(0.0008, time + 0.024);
        n.connect(bp);
        bp.connect(ng);
        ng.connect(dest);
        n.start(time, Math.random() * 0.4);
        n.stop(time + 0.032);
      }
    }

    /** Passionate Bowed Violin / Viola Lead (staggered acoustic bow entries + rosin attack + delayed vibrato) */
    _musicBowedViolin(freq, time, dur, vol, slideFromFreq, isSection) {
      const m = this.music;
      if (!m || vol <= 0.002 || !freq) return;
      const safeDur = Math.max(0.14, dur);
      const dest = m.stringInput || m.input;

      const flt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();

      const peakCut = Math.min(3200, Math.max(1600, freq * 5.2));
      const atk = Math.min(0.095, safeDur * 0.24);
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(Math.max(420, peakCut * 0.48), time);
      flt.frequency.exponentialRampToValueAtTime(peakCut, time + atk * 1.2);
      flt.frequency.exponentialRampToValueAtTime(Math.max(460, peakCut * 0.68), time + safeDur);
      flt.Q.setValueAtTime(0.72, time);

      g.gain.setValueAtTime(0.0008, time);
      g.gain.linearRampToValueAtTime(vol, time + atk);
      g.gain.setValueAtTime(vol * 0.9, time + Math.max(atk + 0.01, safeDur * 0.72));
      g.gain.exponentialRampToValueAtTime(0.0008, time + safeDur);

      let vibGain = null;
      if (safeDur >= 0.3) {
        const vib = this.ctx.createOscillator();
        vibGain = this.ctx.createGain();
        vib.type = 'sine';
        vib.frequency.setValueAtTime(5.6, time);
        vibGain.gain.setValueAtTime(0.001, time);
        vibGain.gain.linearRampToValueAtTime(freq * 0.0085, time + Math.min(0.28, safeDur * 0.4));
        vib.connect(vibGain);
        vib.start(time);
        vib.stop(time + safeDur + 0.05);
      }

      // Micro-staggered detuned voices breathe like real violinists bowing in unison (never locked-phase synth!)
      const detunes = isSection ? [-9.5, 0.5, 9.5] : [-5.5, 5.5];
      const staggers = isSection ? [0, 0.014, 0.026] : [0, 0.01];
      const voiceGain = 1 / Math.sqrt(detunes.length);
      const startF = slideFromFreq && slideFromFreq !== freq ? slideFromFreq : freq * 0.994;

      for (let i = 0; i < detunes.length; i++) {
        const vt = time + staggers[i];
        const o = this.ctx.createOscillator();
        const vg = this.ctx.createGain();
        o.type = i === 1 && isSection ? 'triangle' : 'sawtooth';
        o.frequency.setValueAtTime(startF, vt);
        o.frequency.exponentialRampToValueAtTime(freq, vt + Math.min(0.07, safeDur * 0.2));
        o.detune.setValueAtTime(detunes[i], vt);
        if (vibGain) vibGain.connect(o.frequency);
        vg.gain.setValueAtTime(voiceGain * 0.65, vt);
        o.connect(vg);
        vg.connect(flt);
        o.start(vt);
        o.stop(time + safeDur + 0.05);
      }

      // Subtle rosin bow-catch air transient on note onset
      if (this.noiseBuffer) {
        const n = this.ctx.createBufferSource();
        n.buffer = this.noiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(2200, time);
        bp.Q.setValueAtTime(2.0, time);
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.0008, time);
        ng.gain.linearRampToValueAtTime(vol * 0.14, time + 0.012);
        ng.gain.exponentialRampToValueAtTime(0.0008, time + 0.042);
        n.connect(bp);
        bp.connect(ng);
        ng.connect(dest);
        n.start(time, Math.random() * 0.4);
        n.stop(time + 0.05);
      }

      flt.connect(g);
      g.connect(dest);
    }

    /** Articulated Bowed Viola / 2nd-Violin Inner Chord Swell (grounded bowed harmony, not endless pad) */
    _musicStringHarmony(freqs, time, dur, vol) {
      const m = this.music;
      if (!m || vol <= 0.002 || !freqs || !freqs.length) return;
      const safeDur = Math.max(0.24, dur);
      const dest = m.stringInput || m.input;

      const flt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      const atk = Math.min(0.24, safeDur * 0.3);

      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(950, time);
      flt.frequency.exponentialRampToValueAtTime(2050, time + atk * 1.2);
      flt.frequency.exponentialRampToValueAtTime(1100, time + safeDur);
      flt.Q.setValueAtTime(0.68, time);

      g.gain.setValueAtTime(0.0008, time);
      g.gain.linearRampToValueAtTime(vol, time + atk);
      g.gain.setValueAtTime(vol * 0.82, time + Math.max(atk + 0.01, safeDur * 0.68));
      g.gain.exponentialRampToValueAtTime(0.0008, time + safeDur);

      const perNote = 1 / Math.sqrt(freqs.length);
      for (let i = 0; i < freqs.length; i++) {
        const fr = freqs[i];
        const o1 = this.ctx.createOscillator();
        const o2 = this.ctx.createOscillator();
        const ng = this.ctx.createGain();
        o1.type = 'sawtooth';
        o2.type = 'triangle';
        o1.frequency.setValueAtTime(fr, time);
        o2.frequency.setValueAtTime(fr, time);
        o1.detune.setValueAtTime(-8, time);
        o2.detune.setValueAtTime(8, time);
        ng.gain.setValueAtTime(perNote * 0.58, time);
        o1.connect(ng);
        o2.connect(ng);
        ng.connect(flt);
        o1.start(time);
        o2.start(time);
        o1.stop(time + safeDur + 0.05);
        o2.stop(time + safeDur + 0.05);
      }

      flt.connect(g);
      g.connect(dest);
    }

    /** Acoustic Trombones & Tuba (flat-Q warm brass foundation — zero resonant synth filter wah!) */
    _musicLowBrass(freq, time, dur, vol, peakCut) {
      const m = this.music;
      if (!m || vol <= 0.002 || !freq) return;
      const safeDur = Math.max(0.16, dur);
      const o1 = this.ctx.createOscillator();
      const o2 = this.ctx.createOscillator();
      const tri = this.ctx.createOscillator();
      const triG = this.ctx.createGain();
      const flt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();

      o1.type = 'sawtooth';
      o2.type = 'sawtooth';
      tri.type = 'triangle';
      o1.frequency.setValueAtTime(freq, time);
      o2.frequency.setValueAtTime(freq, time);
      tri.frequency.setValueAtTime(freq >= 105 ? freq * 0.5 : freq, time);
      o1.detune.setValueAtTime(-5.5, time);
      o2.detune.setValueAtTime(5.5, time);
      triG.gain.setValueAtTime(0.65, time);

      const cut = Math.max(300, peakCut || 1050);
      const blareTime = Math.min(0.14, safeDur * 0.22);
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(Math.max(180, cut * 0.42), time);
      flt.frequency.exponentialRampToValueAtTime(cut, time + blareTime);
      flt.frequency.exponentialRampToValueAtTime(Math.max(200, cut * 0.65), time + safeDur);
      flt.Q.setValueAtTime(0.76, time);

      const atk = Math.min(0.095, safeDur * 0.2);
      g.gain.setValueAtTime(0.0008, time);
      g.gain.linearRampToValueAtTime(vol, time + atk);
      g.gain.setValueAtTime(vol * 0.85, time + Math.max(atk + 0.01, safeDur * 0.7));
      g.gain.exponentialRampToValueAtTime(0.0008, time + safeDur);

      o1.connect(flt);
      o2.connect(flt);
      tri.connect(triG);
      triG.connect(flt);
      flt.connect(g);
      g.connect(m.input);

      o1.start(time);
      o2.start(time);
      tri.start(time);
      o1.stop(time + safeDur + 0.05);
      o2.stop(time + safeDur + 0.05);
      tri.stop(time + safeDur + 0.05);
    }

    /** Noble Acoustic French Horn (mellow flat-Q warm horn bell, triangle+saw blend) */
    _musicFrenchHorn(freq, time, dur, vol, slideFromFreq) {
      const m = this.music;
      if (!m || vol <= 0.002 || !freq) return;
      const safeDur = Math.max(0.14, dur);
      const o1 = this.ctx.createOscillator();
      const o2 = this.ctx.createOscillator();
      const tri = this.ctx.createOscillator();
      const triG = this.ctx.createGain();
      const bell = this.ctx.createBiquadFilter();
      const flt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();

      o1.type = 'sawtooth';
      o2.type = 'sawtooth';
      tri.type = 'triangle';
      const startF = slideFromFreq && slideFromFreq !== freq ? slideFromFreq : freq * 0.994;
      o1.frequency.setValueAtTime(startF, time);
      o2.frequency.setValueAtTime(startF, time);
      tri.frequency.setValueAtTime(startF, time);
      const glideT = Math.min(0.065, safeDur * 0.2);
      o1.frequency.exponentialRampToValueAtTime(freq, time + glideT);
      o2.frequency.exponentialRampToValueAtTime(freq, time + glideT);
      tri.frequency.exponentialRampToValueAtTime(freq, time + glideT);
      o1.detune.setValueAtTime(-4.5, time);
      o2.detune.setValueAtTime(4.5, time);
      triG.gain.setValueAtTime(0.75, time);

      // Warm French horn bell formant (~580 Hz)
      bell.type = 'peaking';
      bell.frequency.setValueAtTime(580, time);
      bell.Q.setValueAtTime(1.2, time);
      bell.gain.setValueAtTime(3.6, time);

      const peakCut = Math.min(2200, Math.max(1100, freq * 4.2));
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(Math.max(300, freq * 1.6), time);
      flt.frequency.exponentialRampToValueAtTime(peakCut, time + Math.min(0.1, safeDur * 0.24));
      flt.frequency.exponentialRampToValueAtTime(Math.max(420, peakCut * 0.65), time + safeDur);
      flt.Q.setValueAtTime(0.72, time);

      const atk = Math.min(0.065, safeDur * 0.18);
      g.gain.setValueAtTime(0.0008, time);
      g.gain.linearRampToValueAtTime(vol, time + atk);
      g.gain.setValueAtTime(vol * 0.86, time + Math.max(atk + 0.01, safeDur * 0.72));
      g.gain.exponentialRampToValueAtTime(0.0008, time + safeDur);

      o1.connect(bell);
      o2.connect(bell);
      tri.connect(triG);
      triG.connect(bell);
      bell.connect(flt);
      flt.connect(g);
      g.connect(m.input);

      o1.start(time);
      o2.start(time);
      tri.start(time);
      o1.stop(time + safeDur + 0.05);
      o2.stop(time + safeDur + 0.05);
      tri.stop(time + safeDur + 0.05);
    }

    /** Marcato Symphonic Brass Chord Hit (reserved for large fleet-scale climaxes) */
    _musicBrassStab(freqs, time, dur, vol) {
      const m = this.music;
      if (!m || vol <= 0.002 || !freqs || !freqs.length) return;
      const perVoice = vol / Math.sqrt(freqs.length);
      for (let i = 0; i < freqs.length; i++) {
        this._musicLowBrass(freqs[i], time, dur, perVoice * 0.72, 1550);
      }
    }

    /** Tuned Concert Timpani (pitched kettle fundamental + 1.50x kettle overtone + felt mallet) */
    _musicTimpani(freq, time, dur, vol) {
      const m = this.music;
      if (!m || vol <= 0.002 || !freq) return;
      const safeDur = Math.max(0.2, dur || 0.75);
      const dest = m.percInput || m.input;

      const body = this.ctx.createOscillator();
      const bodyG = this.ctx.createGain();
      body.type = 'sine';
      body.frequency.setValueAtTime(freq * 1.16, time);
      body.frequency.exponentialRampToValueAtTime(freq, time + 0.042);
      bodyG.gain.setValueAtTime(0.0008, time);
      bodyG.gain.linearRampToValueAtTime(vol, time + 0.006);
      bodyG.gain.exponentialRampToValueAtTime(0.0008, time + safeDur);
      body.connect(bodyG);
      bodyG.connect(dest);
      body.start(time);
      body.stop(time + safeDur + 0.04);

      // Characteristic timpani 5th kettle mode overtone
      const over = this.ctx.createOscillator();
      const overG = this.ctx.createGain();
      over.type = 'triangle';
      over.frequency.setValueAtTime(freq * 1.55, time);
      over.frequency.exponentialRampToValueAtTime(freq * 1.5, time + 0.045);
      overG.gain.setValueAtTime(0.0008, time);
      overG.gain.linearRampToValueAtTime(vol * 0.34, time + 0.005);
      overG.gain.exponentialRampToValueAtTime(0.0008, time + safeDur * 0.42);
      over.connect(overG);
      overG.connect(dest);
      over.start(time);
      over.stop(time + safeDur * 0.48 + 0.03);

      // Warm felt mallet thud
      if (this.brownBuffer || this.noiseBuffer) {
        const n = this.ctx.createBufferSource();
        n.buffer = this.brownBuffer || this.noiseBuffer;
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(460, time);
        lp.frequency.exponentialRampToValueAtTime(135, time + 0.058);
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(vol * 0.54, time);
        ng.gain.exponentialRampToValueAtTime(0.0008, time + 0.062);
        n.connect(lp);
        lp.connect(ng);
        ng.connect(dest);
        n.start(time, Math.random() * 0.3);
        n.stop(time + 0.08);
      }
    }

    /** Gran Cassa / Concert Bass Drum (grounded orchestral chest-thump) */
    _musicBassDrum(time, vol) {
      const m = this.music;
      if (!m || vol <= 0.002) return;
      const dest = m.percInput || m.input;

      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(86, time);
      o.frequency.exponentialRampToValueAtTime(34, time + 0.32);
      g.gain.setValueAtTime(0.0008, time);
      g.gain.linearRampToValueAtTime(vol, time + 0.007);
      g.gain.exponentialRampToValueAtTime(0.0008, time + 0.48);
      o.connect(g);
      g.connect(dest);
      o.start(time);
      o.stop(time + 0.52);

      if (this.brownBuffer) {
        const n = this.ctx.createBufferSource();
        n.buffer = this.brownBuffer;
        const f = this.ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.setValueAtTime(230, time);
        f.frequency.exponentialRampToValueAtTime(75, time + 0.25);
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(vol * 0.65, time);
        ng.gain.exponentialRampToValueAtTime(0.0008, time + 0.28);
        n.connect(f);
        f.connect(ng);
        ng.connect(dest);
        n.start(time, Math.random() * 0.35);
        n.stop(time + 0.3);
      }
    }

    /** Crisp Martial Orchestral Field Snare (woody drum shell + tight snare wires) */
    _musicOrchestralSnare(time, vol, accent) {
      const m = this.music;
      if (!m || vol <= 0.002) return;
      const dest = m.percInput || m.input;

      const shell = this.ctx.createOscillator();
      const sg = this.ctx.createGain();
      shell.type = 'triangle';
      shell.frequency.setValueAtTime(accent ? 225 : 205, time);
      shell.frequency.exponentialRampToValueAtTime(142, time + 0.046);
      sg.gain.setValueAtTime(0.0008, time);
      sg.gain.linearRampToValueAtTime(vol * 0.5, time + 0.003);
      sg.gain.exponentialRampToValueAtTime(0.0008, time + 0.052);
      shell.connect(sg);
      sg.connect(dest);
      shell.start(time);
      shell.stop(time + 0.068);

      if (this.noiseBuffer) {
        const n = this.ctx.createBufferSource();
        n.buffer = this.noiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(accent ? 2350 : 1950, time);
        bp.Q.setValueAtTime(1.15, time);
        const dur = accent ? 0.095 : 0.062;
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.0008, time);
        ng.gain.linearRampToValueAtTime(vol * (accent ? 0.9 : 0.62), time + 0.003);
        ng.gain.exponentialRampToValueAtTime(0.0008, time + dur);
        n.connect(bp);
        bp.connect(ng);
        ng.connect(dest);
        n.start(time, Math.random() * 0.4);
        n.stop(time + dur + 0.02);
      }
    }

    /** Suspended Concert Cymbal Swell or Crash (restrained bronze shimmer for squadron/fleet peaks) */
    _musicCymbal(time, dur, vol, isSwell) {
      const m = this.music;
      if (!m || vol <= 0.002 || !this.noiseBuffer) return;
      const safeDur = Math.max(0.25, dur || 1.4);
      const dest = m.percInput || m.input;

      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(3600, time);
      hp.Q.setValueAtTime(0.7, time);

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(8200, time);

      const g = this.ctx.createGain();
      if (isSwell) {
        g.gain.setValueAtTime(0.0008, time);
        g.gain.exponentialRampToValueAtTime(vol, time + safeDur * 0.88);
        g.gain.exponentialRampToValueAtTime(0.0008, time + safeDur);
      } else {
        g.gain.setValueAtTime(0.0008, time);
        g.gain.linearRampToValueAtTime(vol, time + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0008, time + safeDur);
      }

      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      n.loop = true;
      n.connect(hp);

      const partials = [1865, 2790, 3910, 5140];
      for (let i = 0; i < partials.length; i++) {
        const po = this.ctx.createOscillator();
        const pg = this.ctx.createGain();
        po.type = 'square';
        po.frequency.setValueAtTime(partials[i], time);
        pg.gain.setValueAtTime(0.048, time);
        po.connect(pg);
        pg.connect(hp);
        po.start(time);
        po.stop(time + safeDur + 0.05);
      }

      hp.connect(lp);
      lp.connect(g);
      g.connect(dest);
      n.start(time, Math.random() * 0.3);
      n.stop(time + safeDur + 0.05);
    }

    /**
     * Schedule one 16th-note step across Two-Axis Orchestration:
     * - intensity   (0..1): Duel-normalized combat ferocity (full drive even in 1v1!)
     * - battleScale (0..1): Fleet size (0.0 = 1v1 Chamber Strings -> 0.5 = Squadron -> 1.0 = Full Capital Symphony)
     */
    _scheduleMusicStep(stepIdx, time, intensity, battleScale, isPlaying) {
      const m = this.music;
      if (!m) return;

      const stepInBar = stepIdx % 16;
      const barInCycle = Math.floor(stepIdx / 16) % 16;
      const chord = m.chords[barInCycle];
      const sd = m.stepDur;
      const sc = HB.Math.clamp(battleScale || 0, 0, 1);
      const isChordChange =
        barInCycle % 2 === 0 || barInCycle === 6 || barInCycle === 7 || barInCycle === 14 || barInCycle === 15;

      // --- LAYER 0 / LAYER 1 (Calm / Approach: Grounded Pizzicato Bass & Articulated Bowed Cellos) ---
      // Re-bowed every chord (zero endless spacey drone!)
      if (stepInBar === 0 && isChordChange) {
        const bowSteps = barInCycle === 6 || barInCycle === 7 || barInCycle === 14 || barInCycle === 15 ? 14 : 26;
        const bassVol = isPlaying ? 0.19 + intensity * 0.10 + sc * 0.04 : 0.14;
        this._musicBowedBass(chord.root, time, sd * bowSteps, bassVol);
        // Gentle inner viola/cello harmony in calm/menus (fades into spiccato & melody when combat roars)
        if (!isPlaying || intensity < 0.45) {
          this._musicStringHarmony(chord.strings, time, sd * (bowSteps - 2), isPlaying ? 0.11 : 0.085);
        }
      }

      // Grounded Pizzicato Cello/Bass pulse during calm & approach (fades out cleanly once full bowed spiccato locks in)
      if (isPlaying && intensity < 0.58) {
        const pizzFade = HB.Math.clamp(1 - (intensity - 0.28) / 0.30, 0, 1);
        if (stepInBar === 0 || stepInBar === 6 || stepInBar === 10 || (barInCycle % 2 === 1 && stepInBar === 14)) {
          const pIdx = stepInBar === 0 ? 0 : stepInBar === 6 ? 2 : stepInBar === 10 ? 1 : 3;
          this._musicPizzicato(chord.pizz[pIdx], time, sd * 3.2, (0.145 + intensity * 0.06) * pizzFade);
        }
      } else if (!isPlaying && (stepInBar === 0 || stepInBar === 8)) {
        // Quiet grounded pizzicato pulse in menus
        this._musicPizzicato(chord.pizz[stepInBar === 0 ? 0 : 2], time, sd * 4.0, 0.085);
      }

      if (!isPlaying || intensity < 0.12) return;

      // Subtle muted timpani heartbeat on approach before shots are fired
      const l1 = HB.Math.clamp((intensity - 0.12) / 0.18, 0, 1);
      if (l1 > 0 && intensity < 0.36) {
        if (stepInBar === 0) {
          this._musicTimpani(chord.root, time, sd * 4.5, 0.14 * l1);
        } else if (stepInBar === 10 && barInCycle % 2 === 1) {
          this._musicTimpani(chord.fifth, time, sd * 3.0, 0.09 * l1);
        }
      }

      // --- LAYER 2 (0.22+): Combat Ignites! Fierce Spiccato Cellos/Violas & Tuned Timpani (Full Force in 1v1!) ---
      const l2 = HB.Math.clamp((intensity - 0.22) / 0.22, 0, 1);
      if (l2 > 0) {
        // Driving acoustic spiccato cello & viola ostinato (prominent & woody in ALL battle sizes!)
        if (stepInBar % 2 === 0) {
          const idx = Math.floor(stepInBar / 2) % chord.ost.length;
          const isAccent = stepInBar === 0 || stepInBar === 6 || stepInBar === 12;
          const spiccVol = (isAccent ? 0.24 : 0.165) * (0.45 + 0.55 * l2);
          this._musicSpiccato(chord.ost[idx], time, sd * (isAccent ? 1.75 : 1.3), spiccVol, isAccent);
          // Add upper-octave viola double on accents as battle grows (or at high duel intensity!)
          if (isAccent && (sc > 0.25 || intensity > 0.65)) {
            this._musicSpiccato(chord.ost[idx] * 2, time + 0.008, sd * 1.45, 0.085 * l2 * Math.max(sc, (intensity - 0.5) * 1.4), false);
          }
        }

        // Tuned Concert Timpani driving chord roots & fifths
        if (stepInBar === 0) {
          this._musicTimpani(chord.root, time, sd * 5.0, (0.25 + 0.06 * sc) * l2);
        } else if (stepInBar === 6) {
          this._musicTimpani(chord.root, time, sd * 3.2, 0.17 * l2);
        } else if (stepInBar === 10) {
          this._musicTimpani(chord.fifth, time, sd * 3.6, 0.20 * l2);
        } else if (stepInBar === 14 && barInCycle % 2 === 1) {
          this._musicTimpani(chord.fifth, time, sd * 2.8, 0.15 * l2);
        }

        // Trombones & Tuba foundation scales up with battle size (lean in 1v1, huge in Squadron/Fleet battles!)
        const brassWeight = 0.15 + 0.85 * sc;
        if (stepInBar === 0 && isChordChange && brassWeight > 0.22) {
          const brassDur = barInCycle === 6 || barInCycle === 7 || barInCycle === 14 || barInCycle === 15 ? sd * 14.0 : sd * 26.0;
          this._musicLowBrass(chord.brass[0], time, brassDur, 0.185 * l2 * brassWeight, 780 + 480 * l2);
          if (sc > 0.35) {
            this._musicLowBrass(chord.brass[1], time + 0.015, brassDur * 0.94, 0.12 * l2 * sc, 920 + 420 * l2);
          }
        }
      }

      // --- LAYER 3 (0.38+): Active Dogfight / Battle! Passionate Bowed Violin Theme, 16th-Note Strings & Snare ---
      const l3 = HB.Math.clamp((intensity - 0.38) / 0.24, 0, 1);
      if (l3 > 0) {
        // String-Led 16-Bar Heroic Theme (Intimate duo violins in 1v1 -> Full Violin Section in Fleet Battles!)
        const barMelody = m.melodyBars[barInCycle];
        for (let i = 0; i < barMelody.length; i++) {
          const ev = barMelody[i];
          if (ev[0] === stepInBar) {
            const noteDur = ev[2] * sd * 0.96;
            const useSection = sc >= 0.25 || intensity >= 0.78;
            this._musicBowedViolin(ev[1], time, noteDur, 0.255 * (0.55 + 0.45 * l3), ev[3], useSection);

            // French Horn accompaniment: warm accent on long notes in 1v1, full heroic unison in Squadron/Fleet!
            if (sc >= 0.25) {
              this._musicFrenchHorn(ev[1] * 0.5, time + 0.01, noteDur * 0.96, (0.14 + 0.11 * sc) * l3, ev[3] ? ev[3] * 0.5 : null);
            } else if (ev[2] >= 6 && l3 > 0.45) {
              this._musicFrenchHorn(ev[1] * 0.5, time + 0.012, noteDur * 0.92, 0.105 * l3, null);
            }
          }
        }

        // Urgent 16th-note double-bow spiccato drive (really makes 1v1 dogfights feel taut & relentless!)
        if (l3 > 0.2 && (stepInBar === 3 || stepInBar === 7 || stepInBar === 11 || stepInBar === 15)) {
          const pickNote = chord.ost[Math.floor(stepInBar / 2) % chord.ost.length];
          this._musicSpiccato(pickNote, time, sd * 1.05, 0.125 * l3, false);
        }

        // Crisp Orchestral Field Snare driving combat rhythm
        if (stepInBar === 4 || stepInBar === 12) {
          this._musicOrchestralSnare(time, (0.13 + 0.03 * sc) * l3, true);
        } else if (stepInBar === 2 || stepInBar === 7 || stepInBar === 10 || stepInBar === 14 || stepInBar === 15) {
          this._musicOrchestralSnare(time, (stepInBar === 14 || stepInBar === 15 ? 0.088 : 0.055) * l3, false);
        }

        // Concert Bass Drum (Gran Cassa): restrained punch in 1v1, monumental weight in larger battles
        if (stepInBar === 0 || (barInCycle % 2 === 1 && stepInBar === 8 && sc > 0.25)) {
          const bdScale = 0.48 + 0.52 * sc;
          const climaxBoost = HB.Math.clamp((intensity - 0.72) / 0.28, 0, 1);
          const bdVol = (stepInBar === 0 ? 0.28 * l3 + 0.08 * climaxBoost : 0.20 * l3) * bdScale;
          this._musicBassDrum(time, bdVol);
        }

        // Suspended cymbal swell on phrase turnarounds for Squadron / Fleet battles
        if (sc >= 0.3 && (barInCycle === 7 || barInCycle === 15) && stepInBar === 8) {
          this._musicCymbal(time, sd * 8.2, (0.10 + 0.06 * sc) * l3, true);
        }
      }

      // --- LAYER 4 (0.72+): Climax! Soaring Octave Violins, Inner Bowed Chords, Timpani Rolls & Fleet Brass ---
      const l4 = HB.Math.clamp((intensity - 0.72) / 0.28, 0, 1);
      if (l4 > 0) {
        // Soaring Octave High Violins doubling the melody an octave up (exciting in BOTH 1v1 duels & fleet climaxes!)
        const barMelody = m.melodyBars[barInCycle];
        for (let i = 0; i < barMelody.length; i++) {
          const ev = barMelody[i];
          if (ev[0] === stepInBar) {
            const hiFreq = ev[1] * 2 <= 1320 ? ev[1] * 2 : ev[1];
            const noteDur = ev[2] * sd * 0.98;
            this._musicBowedViolin(hiFreq, time + 0.008, noteDur, 0.165 * l4, ev[3] ? ev[3] * 2 : null, true);
          }
        }

        // Bowed inner viola/violin harmony swell on chord changes
        if (stepInBar === 0 && isChordChange) {
          const harmDur = barInCycle === 6 || barInCycle === 7 || barInCycle === 14 || barInCycle === 15 ? sd * 13.5 : sd * 24.0;
          this._musicStringHarmony(chord.strings, time, harmDur, (0.14 + 0.06 * sc) * l4);
        }

        // Dramatic crescendo timpani roll into Bar 0 & Bar 8
        if ((barInCycle === 7 || barInCycle === 15) && stepInBar >= 8) {
          const rollFrac = (stepInBar - 7) / 8;
          this._musicTimpani(stepInBar % 2 === 0 ? chord.root : chord.fifth, time, sd * 2.2, (0.14 + 0.18 * rollFrac) * l4);
        }

        // Full Fleet Scale Climax Brass Fanfare Stabs & Grand Cymbal Crashes (only when battleScale >= 0.25!)
        if (sc >= 0.25) {
          if (stepInBar === 0 && (barInCycle % 2 === 0 || barInCycle === 7 || barInCycle === 15)) {
            this._musicBrassStab([chord.brass[1], chord.brass[2]], time, sd * 5.0, 0.18 * l4 * sc);
          }
          if ((barInCycle === 0 || barInCycle === 8) && stepInBar === 0) {
            this._musicCymbal(time, 2.0, 0.17 * l4 * sc, false);
          }
        }
      }
    }

    /**
     * Compute Two-Axis Battlefield Score State & Drive the 7-Movement Orchestral Stem Engine:
     * 1. intensity   (0..1): Duel-normalized combat ferocity (1v1 duels surge cleanly from subtle -> fierce climax!)
     * 2. battleScale (0..1): Force size (1v1 Duel -> Squadron Skirmish -> Capital Fleet Clash)
     * 3. climaxHeat  (0..1): Hull damage / shield collapse / close knife-fight peak -> Dedicated Climax movement
     */
    updateMusic(player, isPlaying, world, activeBeamStrength) {
      if (!this.ctx || !this.music) return;
      const m = this.music;
      const now = this.ctx.currentTime;
      const dt = HB.Math.clamp(now - (m.lastUpdateTime || now), 0, 0.12);
      m.lastUpdateTime = now;

      // Reset musical state cleanly when entering a mission & randomly select between both suites for variety
      if (isPlaying && !m.wasPlaying) {
        m.stepIndex = 0;
        m.intensity = 0.08;
        m.targetIntensity = 0.08;
        m.combatHeat = 0;
        m.engagementMomentum = 0;
        m.climaxHeat = 0;
        m.battlePoints = 2.0;
        m.wasInCombat = false;
        m.inCombatMode = false;
        m.climaxActive = false;
        m.activeMovement = 'approach';
        m.activeScaleTier = 'duel';
        m.combatModeChangeTime = now;

        if (m.hasPlayedFirstBattle) {
          const nextSuite = this._pickRandomSuite(m.activeSuiteId);
          if (nextSuite !== m.activeSuiteId || !m.stemNodes) {
            this._activateMusicSuite(nextSuite);
          } else {
            this._applyStemMovementGains('approach', now, 0.45);
          }
        } else {
          m.hasPlayedFirstBattle = true;
          this._applyStemMovementGains('approach', now, 0.45);
        }
      }
      m.wasPlaying = Boolean(isPlaying);

      // Continuous beams / tethers feed combat heat smoothly
      if (isPlaying && activeBeamStrength > 0) {
        m.combatHeat = Math.min(1.0, (m.combatHeat || 0) + dt * 0.48 * activeBeamStrength);
        m.engagementMomentum = Math.min(1.0, (m.engagementMomentum || 0) + dt * 0.36 * activeBeamStrength);
      }

      // Smooth heat decay: holds steady through 1v1 turning passes, drops cleanly once sector clears
      const clearMul = m.sectorClear ? 2.8 : 1.0;
      m.combatHeat = Math.max(0, (m.combatHeat || 0) - dt * 0.088 * clearMul);
      m.engagementMomentum = Math.max(0, (m.engagementMomentum || 0) - dt * 0.042 * clearMul);
      m.sensorHintHeat = Math.max(0, (m.sensorHintHeat || 0) - dt * 0.08);

      const silent = this.muted || this.musicMuted;
      if (silent) {
        m.masterGain.gain.setTargetAtTime(0, now, 0.12);
        return;
      }

      let targetIntensity = 0.05;
      let targetBattleScale = 0;
      let targetBattlePoints = 2.0;
      let targetClimaxHeat = 0;
      let hasCapitalEngaged = false;
      m.sectorClear = true;

      if (isPlaying && player && player.alive && world) {
        const ships = world.ships || [];
        const projs = world.projectiles || [];
        const pTeam = player.team || 'player';
        const px = player.body.x;
        const py = player.body.y;

        let sensorSignal = m.sensorHintHeat * 0.45;
        let minHostileDist = Infinity;
        let activeFightersHeat = 0;
        let damagePressure = 0;
        let battlePoints = 0;

        for (let i = 0; i < ships.length; i++) {
          const sh = ships[i];
          if (!sh || !sh.alive || sh.isFreighter) continue;
          const cls = sh.def ? sh.def.shipClass : 'Fighter';
          if (cls === 'Satellite') continue;

          const d = sh === player ? 0 : HB.Math.dist(px, py, sh.body.x, sh.body.y);
          const isCapital =
            cls === 'Cruiser' || cls === 'Destroyer' || cls === 'Frigate' || cls === 'Corvette' || cls === 'Bastion';
          const isHeavyCapital = cls === 'Cruiser' || cls === 'Destroyer' || cls === 'Bastion';

          // Measure total encounter size (both friendly & hostile combatants near the fight!)
          if (sh === player || d <= 3200) {
            const pts =
              cls === 'Cruiser' || cls === 'Bastion'
                ? 18
                : cls === 'Destroyer'
                  ? 12
                  : cls === 'Frigate'
                    ? 7.5
                    : cls === 'Corvette'
                      ? 4.0
                      : cls === 'Bomber'
                        ? 1.5
                        : 1.0;
            battlePoints += pts * (sh === player || d <= 2000 ? 1.0 : 0.55);
            if (isHeavyCapital && d <= 2800) {
              hasCapitalEngaged = true;
            }
          }

          if (sh.team === pTeam) continue;
          if (d < minHostileDist) minHostileDist = d;

          const sigRange = sh.sensorDetectRange || 2200;
          if (sh.detectedByPlayer) {
            sensorSignal = Math.max(sensorSignal, 1.0);
          } else if (d <= sigRange * 1.48) {
            const edgeProx = 1 - (d - sigRange) / Math.max(1, sigRange * 0.48);
            sensorSignal = Math.max(sensorSignal, 0.25 + edgeProx * 0.65);
          }

          // Detect hostile weapon fire / hot engagement (normalized so even a SINGLE enemy fighter registers strongly!)
          if (d <= 1500) {
            const proxW = HB.Math.clamp(1 - (d - 320) / 1180, 0.3, 1.0);
            const isFiringOrHot =
              Boolean(sh.recoilVisual > 0.04) ||
              sh.sensorState === 'hot' ||
              Boolean(sh.controls && (sh.controls.firePrimary || sh.controls.fireSecondary || sh.controls.fireSecondaryBank));
            if (isFiringOrHot && d <= 1400) {
              activeFightersHeat = Math.max(activeFightersHeat, (isCapital ? 0.38 : 0.34) * proxW);
            }
          }

          // Track damage & shield strain for BOTH 1v1 Fighters AND Capitals!
          if (sh.detectedByPlayer && d <= 1650) {
            const hFrac = sh.hull / Math.max(1, sh.maxHull);
            if (hFrac < 0.78) {
              damagePressure = Math.max(damagePressure, HB.Math.clamp((0.78 - hFrac) / 0.55, 0.28, 0.95));
            }
            if (sh.hasQuadShields && sh.shields) {
              const dtMap = sh.shields.downTimers;
              if (dtMap.front > 0 || dtMap.left > 0 || dtMap.right > 0 || dtMap.rear > 0) {
                damagePressure = Math.max(damagePressure, 0.68);
              }
            } else if (sh.hasShield && sh.maxEnergy > 0) {
              const eFrac = (sh.energy || 0) / sh.maxEnergy;
              if (eFrac < 0.45) {
                damagePressure = Math.max(damagePressure, HB.Math.clamp((0.45 - eFrac) / 0.45, 0.3, 0.8));
              }
            }
          }
        }

        // Battle Scale (0.0 for 1v1 Fighter Duel -> 0.22 for 3v3 -> 0.60+ for Escorts -> 1.0 for Capital Fleet!)
        m.nearestHostileDist = minHostileDist;
        targetBattlePoints = Math.max(1.0, battlePoints);
        targetBattleScale = HB.Math.clamp((battlePoints - 2.0) / 20.0, 0, 1);

        // Player firing or boosting in duel range registers immediately!
        const playerHot =
          Boolean(player.recoilVisual > 0.04) ||
          Boolean(player.controls && (player.controls.firePrimary || player.controls.fireSecondary || player.controls.fireSecondaryBank));
        if (playerHot && minHostileDist <= 1300) {
          activeFightersHeat = Math.max(activeFightersHeat, 0.34);
        } else if (player.boosting && minHostileDist <= 950) {
          activeFightersHeat = Math.max(activeFightersHeat, 0.20);
        }

        // Player hull / shield / burn danger (Fighter energy shields AND Warship quad shields)
        let playerDanger = 0;
        const pHullFrac = player.hull / Math.max(1, player.maxHull);
        if (pHullFrac < 0.78) {
          playerDanger = Math.max(playerDanger, HB.Math.clamp((0.78 - pHullFrac) / 0.52, 0.25, 1.0));
        }
        if (player.hasQuadShields && player.shields) {
          const dtMap = player.shields.downTimers;
          if (dtMap.front > 0 || dtMap.left > 0 || dtMap.right > 0 || dtMap.rear > 0) {
            playerDanger = Math.max(playerDanger, 0.68);
          }
        } else if (player.hasShield && player.maxEnergy > 0) {
          const pEnergyFrac = (player.energy || 0) / player.maxEnergy;
          if (pEnergyFrac < 0.45) {
            playerDanger = Math.max(playerDanger, HB.Math.clamp((0.45 - pEnergyFrac) / 0.45, 0.32, 0.82));
          }
        }
        if (player.quadBurns) {
          const qb = player.quadBurns;
          if (qb.front || qb.left || qb.right || qb.rear) {
            playerDanger = Math.max(playerDanger, 0.7);
          }
        }

        // Count nearby projectiles in flight (only escalates when an enemy is within engagement range)
        let nearProjs = 0;
        for (let i = 0; i < projs.length; i++) {
          const pr = projs[i];
          if (!pr) continue;
          const pdx = pr.x - px;
          const pdy = pr.y - py;
          if (pdx * pdx + pdy * pdy <= 1550 * 1550) nearProjs++;
        }
        m.sectorClear = minHostileDist > 1750 && nearProjs === 0;
        const projHeat = minHostileDist <= 1450 ? HB.Math.clamp(nearProjs * 0.085, 0, 0.42) : 0;

        // Close knife-fight sustain: circling/jousting an opponent inside 850m once shots have started
        const duelStarted =
          m.combatHeat > 0.06 || m.engagementMomentum > 0.12 || (nearProjs > 0 && minHostileDist <= 1350) || activeFightersHeat > 0.15;
        const closeDuelHeat =
          duelStarted && minHostileDist < 900 ? HB.Math.clamp((900 - minHostileDist) / 550, 0.25, 1.0) * 0.32 : 0;

        // 1. Subtle Pre-Combat Approach (strictly capped <= 0.24 so every fight opens subtle & tense!)
        const approachProx =
          minHostileDist < 1900 ? HB.Math.clamp((1900 - minHostileDist) / 1300, 0, 1) : 0;
        const passiveBase = 0.08 + sensorSignal * 0.08 + approachProx * 0.08; // max 0.24

        // 2. Duel-Normalized Live Combat (even a 1v1 Fighter Duel surges cleanly to 0.72-0.86 on engagement!)
        const liveCombat = HB.Math.clamp(
          Math.max(m.combatHeat * 0.95, m.engagementMomentum * 0.72) +
            Math.max(projHeat, activeFightersHeat) * 0.75 +
            closeDuelHeat,
          0,
          1.0
        );

        // 3. Duel / Battle Climax Pressure (damaged hull or strained shields push cleanly to 0.90-1.0!)
        targetClimaxHeat = HB.Math.clamp(Math.max(playerDanger, damagePressure), 0, 1.0);
        const engagedFactor = HB.Math.clamp(liveCombat * 1.5 + (minHostileDist < 750 && duelStarted ? 0.35 : 0), 0, 1);

        targetIntensity = HB.Math.clamp(
          passiveBase + liveCombat * 0.56 + targetClimaxHeat * engagedFactor * 0.26,
          0.08,
          1.0
        );

        // Trigger procedural ignition cue only when real stems are not yet active
        if (!m.wasInCombat && liveCombat >= 0.22 && targetIntensity >= 0.38) {
          m.wasInCombat = true;
          this._triggerEngagementSting(now, Math.max(m.battleScale, targetBattleScale));
        } else if (m.wasInCombat && m.intensity < 0.24 && liveCombat < 0.05) {
          m.wasInCombat = false;
        }
      } else {
        m.nearestHostileDist = Infinity;
      }

      // Smooth Battle Scale, Battle Points, and Climax envelopes
      m.targetBattleScale = targetBattleScale;
      m.hasCapitalEngaged = hasCapitalEngaged;
      const scaleAlpha = 1 - Math.exp(-dt / 1.4);
      m.battleScale += (targetBattleScale - m.battleScale) * scaleAlpha;
      m.battlePoints = (m.battlePoints || 2.0) + (targetBattlePoints - (m.battlePoints || 2.0)) * scaleAlpha;

      const climaxTau = targetClimaxHeat > (m.climaxHeat || 0) ? 0.55 : 2.8;
      m.climaxHeat = (m.climaxHeat || 0) + (targetClimaxHeat - (m.climaxHeat || 0)) * (1 - Math.exp(-dt / climaxTau));

      // Snappy surge when combat starts (~0.62s), graceful wind-down once clear (~4.2s)
      m.targetIntensity = targetIntensity;
      const tau = targetIntensity > m.intensity ? 0.62 : 4.2;
      const alpha = 1 - Math.exp(-dt / tau);
      m.intensity += (targetIntensity - m.intensity) * alpha;

      // Beat-Quantized Horizontal 7-Movement Transitions + Key-Matched Orchestral Stingers
      const nextMovement = this._selectTargetMovement(isPlaying, now);
      if (nextMovement !== m.activeMovement) {
        const prev = m.activeMovement || 'approach';
        m.activeMovement = nextMovement;
        const isIgnite = prev === 'approach' && nextMovement !== 'approach';
        const isClimaxSurge = !prev.endsWith('_climax') && nextMovement.endsWith('_climax');
        const isWindingDown = nextMovement === 'approach' || (prev.endsWith('_climax') && !nextMovement.endsWith('_climax'));
        const fadeTau = isWindingDown ? 1.25 : isIgnite || isClimaxSurge ? 0.42 : 0.65;

        if (m.stemsActive && (isIgnite || isClimaxSurge)) {
          const tBeat = this._nextBeatTime(now);
          this._playOrchestralStinger(isClimaxSurge ? 'climax_hit' : 'ignite', tBeat);
          this._applyStemMovementGains(nextMovement, tBeat, fadeTau);
        } else {
          this._applyStemMovementGains(nextMovement, now, fadeTau);
        }
      }

      // If studio orchestral stems are active, let their calibrated dynamics breathe cleanly & skip synth scheduler!
      if (m.stemsActive) {
        const stemGainScale = isPlaying ? 0.92 : 0.58;
        m.masterGain.gain.setTargetAtTime(this.musicVolume * stemGainScale, now, 0.18);
        return;
      }

      // --- AUTOMATIC PROCEDURAL ORCHESTRAL FALLBACK (offline file:// or pre-decode window) ---
      const peakBpm = 126 - m.battleScale * 6;
      m.bpm = isPlaying ? 104 + m.intensity * (peakBpm - 104) : 100;
      m.stepDur = 60 / m.bpm / 4;

      const gainScale = isPlaying ? 0.44 + 0.56 * Math.pow(m.intensity, 0.78) : 0.40;
      m.masterGain.gain.setTargetAtTime(this.musicVolume * gainScale, now, 0.15);

      const targetMasterLP = isPlaying ? 2250 + m.intensity * 4750 : 1900;
      m.toneLP.frequency.setTargetAtTime(targetMasterLP, now, 0.22);

      if (m.nextStepTime < now - 0.35) {
        m.nextStepTime = now + 0.05;
      }
      const lookahead = 0.14;
      while (m.nextStepTime < now + lookahead) {
        this._scheduleMusicStep(m.stepIndex, m.nextStepTime, m.intensity, m.battleScale, isPlaying);
        m.stepIndex = (m.stepIndex + 1) % 256;
        m.nextStepTime += m.stepDur;
      }
    }
  }

  HB.AudioEngine = AudioEngine;
})(window);
