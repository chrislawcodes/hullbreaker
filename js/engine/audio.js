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
      gain: 0.56,
      steps: [
        { kind: 'tone', type: 'triangle', f0: 132, f1: 42, dur: 0.15, gain: 0.9, delay: 0, flt: null, atk: 0.003 },
        { kind: 'noise', f0: 1240, f1: 310, Q: 0.72, type: 'bandpass', dur: 0.21, gain: 0.94, delay: 0, atk: 0.003, useBrown: false }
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

      let savedMuted = false;
      let savedMusicMuted = false;
      try {
        if (typeof localStorage !== 'undefined') {
          savedMuted = localStorage.getItem('hb_audio_muted') === '1';
          savedMusicMuted = localStorage.getItem('hb_music_muted') === '1';
        }
      } catch (_) {
        // Ignore storage restrictions
      }
      this.muted = savedMuted;
      this.musicMuted = savedMusicMuted;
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

    /** Suspend or resume AudioContext cleanly when mobile Safari / browser backgrounds or returns */
    handleVisibilityChange(hidden) {
      if (!this.ctx) return;
      try {
        if (hidden) {
          if (this.ctx.state === 'running' && typeof this.ctx.suspend === 'function') {
            this.ctx.suspend().catch(() => {});
          }
        } else if (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') {
          this.ctx.resume().catch(() => {});
        }
      } catch (_) {
        // Ignore browser AudioContext state errors
      }
    }

    /** Lazily initialize & unlock AudioContext on first user gesture */
    unlock() {
      if (this.unlocked && this.ctx) {
        if (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') {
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

        if (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') {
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
        const r = HB.RNG.vfx() * 2 - 1;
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

      // Ion Cannon Tether — Opt 1 (Warm Drain): 120–155 Hz bass siphon + rhythmic warm 160–280 Hz drain pulse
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
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem('hb_audio_muted', this.muted ? '1' : '0');
        }
      } catch (_) {
        // Ignore storage restrictions
      }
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
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem('hb_music_muted', this.musicMuted ? '1' : '0');
        }
      } catch (_) {
        // Ignore storage restrictions
      }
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

    /** Return tonal frequencies matching the currently active orchestral suite (E Minor, C Minor, or D Minor) */
    _getSuiteKey() {
      const suiteId = this.music && this.music.activeSuiteId;
      if (suiteId === 'sovereign_fleet') {
        return { root: 329.63, minorThird: 392.0, majorThird: 415.3, fifth: 493.88, oct: 659.25 };
      }
      if (suiteId === 'aegis_choir') {
        return { root: 261.63, minorThird: 311.13, majorThird: 329.63, fifth: 392.0, oct: 523.25 };
      }
      if (suiteId === 'nocturne_orbit') {
        return { root: 174.61, minorThird: 207.65, majorThird: 220.0, fifth: 261.63, oct: 349.23 };
      }
      if (suiteId === 'iron_afterburner') {
        return { root: 220.0, minorThird: 261.63, majorThird: 277.18, fifth: 329.63, oct: 440.0 };
      }
      if (suiteId === 'valkyrie_requiem') {
        return { root: 196.0, minorThird: 233.08, majorThird: 246.94, fifth: 293.66, oct: 392.0 };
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
      src.start(t, HB.RNG.vfx() * 0.35);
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
        pitch *= HB.RNG.vfxRange(recipe.pitchJitter[0], recipe.pitchJitter[1]);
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

    /** Smoothly update continuous player thruster, boost, shield hum, Focus Laser (Thermal Hum) & Ion Cannon (Warm Drain) */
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

      // Ion Cannon Tether (Opt 1 — Warm Drain) deep rhythmic bass siphon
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

    /** Railgun (Opt 1 — Heavy Railgun) low magnetic coil hum charge */
    playRailgunCharge(scale, worldX, worldY, camera, duration) {
      this._playRecipe('railgunCharge', { scale, worldX, worldY, camera, duration });
    }

    /** MK-I Salvo Rockets (Opt 2 — Solid-Fuel Kick) Stage-2 roaring booster exhaust */
    playRocketIgnition(scale, worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      this.notifyMusicCombat(0.06 * (0.35 + 0.65 * spatial.gain), false, 'fire');
      const pitch = this._scalePitch(scale) * HB.RNG.vfxRange(0.95, 1.05);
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
          weaponDef.id === 'thermite_rockets' ||
          weaponDef.id === 'assault_rockets' ||
          weaponDef.id === 'plasma_mortar' ||
          weaponDef.id === 'plasma_cannon' ||
          weaponDef.id === 'plasma_jet' ||
          weaponDef.id === 'shield_disruptor' ||
          weaponDef.id === 'breacher_pod' ||
          weaponDef.id === 'pincer_cruise' ||
          weaponDef.id === 'mlrs_barrage');
      const isRapidWpn =
        weaponDef &&
        (weaponDef.id === 'autocannon' ||
          weaponDef.id === 'pulse_repeater' ||
          weaponDef.id === 'flak_cannon' ||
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
      const pitch = this._scalePitch(scale) * rrStep * HB.RNG.vfxRange(0.97, 1.03);

      if (weaponDef.id === 'pulse_repeater') {
        // Treaty Pulse Repeater (A2 Uniform Laser Rods) — crisp high-tech harmonic laser chirp (zero ballistic thump)
        const out = this._createOutNode(spatial.pan, 0.28 * distGain * burstMul, outOpts);
        this._tone(out, 'triangle', 980 * pitch, 290 * pitch, 0.082, 0.76, 0, { type: 'bandpass', f0: 1450 * pitch, Q: 1.3 }, 0.002);
        this._tone(out, 'sine', 1620 * pitch, 480 * pitch, 0.058, 0.44, 0, null, 0.002);
      } else if (weaponDef.id === 'twin_cannon') {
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
      } else if (weaponDef.id === 'plasma_cannon') {
        // Plasma Bolt — crisp high-tempo snap-shot carved cleanly above orchestral cellos
        const out = this._createOutNode(spatial.pan, 0.36 * distGain, outOpts);
        this._tone(out, 'sine', 320 * pitch, 125 * pitch, 0.13, 0.88, 0, null, 0.003);
        this._noise(out, 1650 * pitch, 520 * pitch, 1.4, 'bandpass', 0.085, 0.64, 0, 0.002, false);
      } else if (weaponDef.id === 'plasma_mortar' || weaponDef.category === 'mortar') {
        // MK-II Plasma Mortar — Opt 1 (Hollow THOOMP)
        const out = this._createOutNode(spatial.pan, 0.48 * distGain, outOpts);
        this._tone(out, 'sine', 130 * pitch, 32 * pitch, 0.32, 0.95, 0, null, 0.005);
        this._formant(out, 'triangle', 200 * pitch, 76 * pitch, 260 * pitch, 480 * pitch, 2.8, 0.24, 0.72, 0);
      } else if (weaponDef.id === 'flak_cannon' || weaponDef.category === 'rotary') {
        // Flak Cannon — crisp mechanical BRRRT carved cleanly above orchestral bass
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
      } else if (weaponDef.id === 'flak_curtain' || weaponDef.category === 'flak') {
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
      } else if (weaponDef.id === 'shrapnel_cannon' || weaponDef.category === 'shrapnel') {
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
      } else if (weaponDef.id === 'autocannon' || weaponDef.category === 'ballistic') {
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
      } else if (weaponDef.id === 'multi_arc_cannon' || weaponDef.category === 'arc') {
        this.playArcDischarge(scale, worldX, worldY, camera, false, weaponDef.id === 'multi_arc_cannon');
      } else if (weaponDef.id === 'railgun' || weaponDef.category === 'kinetic') {
        // Railgun — Opt 1 (Heavy Railgun seismic double-punch thunder)
        const out = this._createOutNode(spatial.pan, 0.54 * distGain, outOpts);
        this._clack(out, [1850 * pitch, 3100 * pitch], 0.026, 0.48, 0);
        this._tone(out, 'sine', 140 * pitch, 22 * pitch, 0.38, 0.98, 0, null, 0.003);
        this._noise(out, 1280 * pitch, 240 * pitch, 0.65, 'lowpass', 0.28, 0.88, 0, 0.002, true);
        this._tone(out, 'sine', 110 * pitch, 26 * pitch, 0.26, 0.65, 0.08, null, 0.005);
      } else if (weaponDef.category === 'missile' || weaponDef.id === 'interceptor_missiles') {
        // Swarm Missiles — crisp micro-pod metallic pop + agile thruster ripple (carved cleanly above sub-bass)
        const out = this._createOutNode(spatial.pan, 0.29 * distGain, outOpts);
        this._clack(out, [1380 * pitch, 2240 * pitch], 0.020, 0.40, 0);
        this._tone(out, 'sine', 215 * pitch, 108 * pitch, 0.065, 0.72, 0, null, 0.003);
        this._noise(out, 1180 * pitch, 460 * pitch, 1.0, 'bandpass', 0.11, 0.72, 0.004, 0.006, true);
      } else if (weaponDef.category === 'ordnance' || weaponDef.id === 'assault_rockets') {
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
    playFlakAirburst(scale, worldX, worldY, camera, isRapidFlak) {
      if (isRapidFlak && this.ctx) {
        const now = this.ctx.currentTime || 0;
        const lastT = (this._rapidVoiceTimes && this._rapidVoiceTimes.flakAirburst) || -99;
        if (now - lastT < 0.055) return;
        if (this._rapidVoiceTimes) this._rapidVoiceTimes.flakAirburst = now;
      }
      this._playRecipe('flakAirburst', {
        scale: isRapidFlak ? Math.min(1.0, (scale || 1) * 0.82) : scale,
        worldX,
        worldY,
        camera
      });
    }

    /** MK-II Gravity Vortex (Opt 1 — Vacuum Warp) deep throbbing singularity bloom */
    playVortexBloom(scale, worldX, worldY, camera) {
      this._playRecipe('vortexBloom', { scale, worldX, worldY, camera });
    }

    /** Low warm magnetic snap when Ion Cannon leash breaks */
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

    /** Flak Cannon (Opt 1 — Low BRRRT) deep mechanical motor spin-up */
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
      const pitch = this._scalePitch(scale) * HB.RNG.vfxRange(0.94, 1.06);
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
      const pitch = this._scalePitch(scale) * strainLift * HB.RNG.vfxRange(0.97, 1.03);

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

    /** Crisp SFB breaker-trip + warning klaxon (player) or electric arc-pop + disable confirm (enemy) */
    playSystemOffline(kind, isPlayer, worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      if (now - (this._lastSysOffTime || 0) < 0.08) return;
      this._lastSysOffTime = now;

      const key = this._getSuiteKey();
      const spatial = isPlayer ? { pan: 0, gain: 1 } : this._computeSpatial(worldX, worldY, camera);
      const out = this._createOutNode(spatial.pan, (isPlayer ? 0.28 : 0.22) * spatial.gain, {
        hero: Boolean(isPlayer)
      });

      // 1. Short crisp electrical breaker-arc snap
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(isPlayer ? 2100 : 2600, now);
      bp.frequency.exponentialRampToValueAtTime(520, now + 0.11);
      bp.Q.setValueAtTime(1.8, now);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.62, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      noise.connect(bp);
      bp.connect(ng);
      ng.connect(out);
      noise.start(now);
      noise.stop(now + 0.13);

      // 2. Descending power-down relay drop
      const drop = this.ctx.createOscillator();
      const dropG = this.ctx.createGain();
      drop.type = 'sawtooth';
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(isPlayer ? 1100 : 1400, now);
      const startHz = kind === 'engine' || kind === 'core' ? key.root * 1.5 : key.fifth;
      const endHz = kind === 'engine' || kind === 'core' ? key.root * 0.45 : key.root * 0.6;
      drop.frequency.setValueAtTime(startHz, now);
      drop.frequency.exponentialRampToValueAtTime(endHz, now + 0.20);
      dropG.gain.setValueAtTime(0.38, now);
      dropG.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      drop.connect(lp);
      lp.connect(dropG);
      dropG.connect(out);
      drop.start(now);
      drop.stop(now + 0.23);

      // 3. Bridge double-klaxon for player loss OR crisp high disable-confirm chirp for enemy knockout
      if (isPlayer) {
        const pulses = kind === 'core' ? [0.06, 0.20, 0.34] : [0.06, 0.20];
        for (let i = 0; i < pulses.length; i++) {
          const t = now + pulses[i];
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(kind === 'engine' ? key.minorThird : key.fifth, t);
          osc.frequency.exponentialRampToValueAtTime(key.root, t + 0.10);
          g.gain.setValueAtTime(0.001, t);
          g.gain.linearRampToValueAtTime(0.42, t + 0.012);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.115);
          osc.connect(g);
          g.connect(out);
          osc.start(t);
          osc.stop(t + 0.12);
        }
      } else {
        const t = now + 0.04;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(key.oct * 1.5, t);
        osc.frequency.exponentialRampToValueAtTime(key.fifth * 2, t + 0.12);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.36, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
        osc.connect(g);
        g.connect(out);
        osc.start(t);
        osc.stop(t + 0.14);
      }
    }

    /** Clean ascending 2-note bridge relay-online chime when a player mount or engine finishes rebooting */
    playSystemRestored(isPlayer) {
      if (!this._canPlay() || !isPlayer) return;
      const now = this.ctx.currentTime;
      const key = this._getSuiteKey();
      const out = this._createOutNode(0, 0.20, { hero: true });
      const notes = [
        { t: 0, hz: key.fifth },
        { t: 0.09, hz: key.oct }
      ];
      for (let i = 0; i < notes.length; i++) {
        const t = now + notes[i].t;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(notes[i].hz, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.45, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
        osc.connect(g);
        g.connect(out);
        osc.start(t);
        osc.stop(t + 0.16);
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
      const pitch = this._scalePitch(scale) * HB.RNG.vfxRange(0.95, 1.05);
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
      osc.frequency.setValueAtTime(baseHz * HB.RNG.vfxRange(0.92, 1.08), now);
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
      const hasRealVictorySong = Boolean(isVictory && this.music && this.music.victoryMode && !this.musicMuted && this.music.stemsActive);
      if (!hasRealVictorySong) {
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
      }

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
  }

  HB.AudioEngine = AudioEngine;
})(window);
