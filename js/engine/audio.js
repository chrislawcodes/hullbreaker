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
      this.busInput = null;
      this.noiseBuffer = null;
      this.brownBuffer = null;

      this.muted = false;
      this.masterVolume = 0.62;
      this.unlocked = false;

      // Continuous player engine / boost / shield hum nodes
      this.engineNodes = null;
      this._lastShrapnelHitTime = -1;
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

        // Warm Cinema Master Bus: analog soft saturation + chest-punch low shelf + anti-fatigue treble rolloff
        const sat = this.ctx.createWaveShaper();
        sat.curve = this._makeSaturatorCurve(1.42);
        sat.oversample = '2x';

        const lowShelf = this.ctx.createBiquadFilter();
        lowShelf.type = 'lowshelf';
        lowShelf.frequency.setValueAtTime(135, now);
        lowShelf.gain.setValueAtTime(3.5, now);

        const highShelf = this.ctx.createBiquadFilter();
        highShelf.type = 'highshelf';
        highShelf.frequency.setValueAtTime(2100, now);
        highShelf.gain.setValueAtTime(-7.0, now);

        const lpGuard = this.ctx.createBiquadFilter();
        lpGuard.type = 'lowpass';
        lpGuard.frequency.setValueAtTime(3200, now);
        lpGuard.Q.setValueAtTime(0.65, now);

        // Dynamics compressor keeps intense multi-rocket exchanges clean & punchy
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.setValueAtTime(-13, now);
        this.compressor.knee.setValueAtTime(16, now);
        this.compressor.ratio.setValueAtTime(4.5, now);
        this.compressor.attack.setValueAtTime(0.004, now);
        this.compressor.release.setValueAtTime(0.14, now);

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.setValueAtTime(this.muted ? 0 : this.masterVolume, now);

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

      const tetherLfo = this.ctx.createOscillator();
      tetherLfo.type = 'sine';
      tetherLfo.frequency.setValueAtTime(5.5, now);
      const tetherLfoGain = this.ctx.createGain();
      tetherLfoGain.gain.setValueAtTime(36, now);
      tetherLfo.connect(tetherLfoGain);
      tetherLfoGain.connect(tetherOsc2.frequency);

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

    /** Create an output node optionally routed through StereoPannerNode into the Warm Cinema Bus */
    _createOutNode(pan, gainVal) {
      const dest = this.busInput || this.compressor;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(gainVal, this.ctx.currentTime);
      if (typeof this.ctx.createStereoPanner === 'function' && Math.abs(pan) > 0.01) {
        const panner = this.ctx.createStereoPanner();
        panner.pan.setValueAtTime(pan, this.ctx.currentTime);
        g.connect(panner);
        panner.connect(dest);
      } else {
        g.connect(dest);
      }
      return g;
    }

    /** Warm synth primitives shared across all 19 bespoke weapon profiles */
    _tone(out, type, f0, f1, dur, gainVal, delay, flt, atk) {
      const t = this.ctx.currentTime + (delay || 0);
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(Math.max(20, f0), t);
      if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
      const a = Math.min(atk !== undefined ? atk : 0.005, dur * 0.35);
      g.gain.setValueAtTime(0.001, t);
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
      const o = this.ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(Math.max(24, p0), t);
      if (p1 !== p0) o.frequency.exponentialRampToValueAtTime(Math.max(24, p1), t + dur);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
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
      const car = this.ctx.createOscillator();
      const mod = this.ctx.createOscillator();
      const mg = this.ctx.createGain();
      const lp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      car.type = carType;
      mod.type = 'sine';
      car.frequency.setValueAtTime(Math.max(24, f0), t);
      if (f1 !== f0) car.frequency.exponentialRampToValueAtTime(Math.max(24, f1), t + dur);
      mod.frequency.setValueAtTime(modF, t);
      mg.gain.setValueAtTime(depth, t);
      mg.gain.exponentialRampToValueAtTime(1, t + dur);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(lpF, t);
      lp.Q.setValueAtTime(1.1, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(gainVal, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      mod.connect(mg);
      mg.connect(car.frequency);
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
    }

    /** MK-II Railgun (Opt 1 — Mass Driver) low magnetic coil hum charge */
    playRailgunCharge(scale, worldX, worldY, camera, duration) {
      if (!this._canPlay()) return;
      const dur = duration || 0.36;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const pitch = this._scalePitch(scale);
      const out = this._createOutNode(spatial.pan, 0.34 * spatial.gain);
      this._tone(
        out,
        'sawtooth',
        90 * pitch,
        340 * pitch,
        dur,
        0.58,
        0,
        { type: 'lowpass', f0: 540 * pitch, f1: 1100 * pitch, Q: 2.4 },
        0.04
      );
    }

    /** MK-I Salvo Rockets (Opt 2 — Solid-Fuel Kick) Stage-2 roaring booster exhaust */
    playRocketIgnition(scale, worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const pitch = this._scalePitch(scale) * HB.Math.randRange(0.95, 1.05);
      const out = this._createOutNode(spatial.pan, 0.42 * spatial.gain);
      this._tone(out, 'sine', 115 * pitch, 34 * pitch, 0.22, 0.88, 0, null, 0.004);
      this._noise(out, 260 * pitch, 820 * pitch, 0.65, 'lowpass', 0.36, 0.88, 0.02, 0.025, true);
    }

    /** Crisp low-fatigue mid-air shootdown crack when a Swarm Missile is intercepted */
    playMissileIntercept(worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const out = this._createOutNode(spatial.pan, 0.28 * spatial.gain);
      this._noise(out, 1100, 340, 1.1, 'bandpass', 0.11, 0.72, 0, 0.003, true);
      this._tone(out, 'triangle', 460, 680, 0.075, 0.32, 0.01, null, 0.004);
    }

    /** Modular weapon firing audio mapped to all 19 bespoke user-selected profiles */
    playWeaponFire(weaponDef, scale, worldX, worldY, camera, spoolLevel) {
      if (!this._canPlay()) return;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const pitch = this._scalePitch(scale) * HB.Math.randRange(0.95, 1.05);

      if (weaponDef.id === 'twin_cannon') {
        // Heavy Twin Cannon — punchy naval dual-breech shell thump
        const out = this._createOutNode(spatial.pan, 0.44 * spatial.gain);
        this._tone(out, 'sawtooth', 165 * pitch, 34 * pitch, 0.16, 0.92, 0, { type: 'lowpass', f0: 680 * pitch, Q: 1.4 }, 0.003);
        this._noise(out, 980 * pitch, 240 * pitch, 0.75, 'lowpass', 0.14, 0.84, 0, 0.002, true);
      } else if (weaponDef.id === 'airburst_howitzer') {
        // Airburst Howitzer — deep heavy naval artillery thoomp
        const out = this._createOutNode(spatial.pan, 0.50 * spatial.gain);
        this._tone(out, 'sine', 115 * pitch, 26 * pitch, 0.28, 0.98, 0, null, 0.004);
        this._noise(out, 740 * pitch, 180 * pitch, 0.7, 'lowpass', 0.22, 0.86, 0, 0.003, true);
      } else if (weaponDef.id === 'plasma_jet') {
        // Plasma Jet — roaring superheated torch pulse
        const out = this._createOutNode(spatial.pan, 0.36 * spatial.gain);
        this._tone(out, 'sawtooth', 260 * pitch, 110 * pitch, 0.18, 0.68, 0, { type: 'bandpass', f0: 640 * pitch, Q: 1.2 }, 0.008);
        this._noise(out, 1180 * pitch, 380 * pitch, 0.9, 'bandpass', 0.19, 0.82, 0, 0.01, true);
      } else if (weaponDef.id === 'shield_disruptor') {
        // Shield Disruptor — resonant phase-capacitor discharge pulse
        const out = this._createOutNode(spatial.pan, 0.46 * spatial.gain);
        this._tone(out, 'sine', 520 * pitch, 140 * pitch, 0.26, 0.86, 0, null, 0.004);
        this._tone(out, 'triangle', 780 * pitch, 240 * pitch, 0.22, 0.55, 0.02, null, 0.004);
        this._noise(out, 1600 * pitch, 520 * pitch, 1.4, 'bandpass', 0.14, 0.52, 0, 0.003, false);
      } else if (weaponDef.id === 'breacher_pod') {
        // Breacher Pod — metallic armored spike rocket volley launch
        const out = this._createOutNode(spatial.pan, 0.40 * spatial.gain);
        this._tone(out, 'sine', 145 * pitch, 42 * pitch, 0.12, 0.90, 0, null, 0.004);
        this._clack(out, [260 * pitch, 440 * pitch], 0.05, 0.62, 0);
        this._noise(out, 620 * pitch, 260 * pitch, 0.9, 'bandpass', 0.15, 0.78, 0.01, 0.006, true);
      } else if (weaponDef.id === 'plasma_bolt') {
        // Plasma Bolt — crisp high-tempo snap-shot
        const out = this._createOutNode(spatial.pan, 0.38 * spatial.gain);
        this._tone(out, 'sine', 290 * pitch, 92 * pitch, 0.16, 0.94, 0, null, 0.003);
        this._noise(out, 1120 * pitch, 360 * pitch, 1.6, 'bandpass', 0.09, 0.62, 0, 0.003, false);
      } else if (weaponDef.id === 'plasma_mortar' || weaponDef.category === 'mortar') {
        // MK-II Plasma Mortar — Opt 1 (Hollow THOOMP)
        const out = this._createOutNode(spatial.pan, 0.48 * spatial.gain);
        this._tone(out, 'sine', 130 * pitch, 32 * pitch, 0.32, 0.95, 0, null, 0.005);
        this._formant(out, 'triangle', 200 * pitch, 76 * pitch, 260 * pitch, 480 * pitch, 2.8, 0.24, 0.72, 0);
      } else if (weaponDef.id === 'heavy_rotary' || weaponDef.category === 'rotary') {
        // MK-II Heavy Rotary — Opt 1 (Low BRRRT)
        const sp = HB.Math.clamp(spoolLevel || 0, 0, 1);
        const out = this._createOutNode(spatial.pan, (0.28 + sp * 0.09) * spatial.gain);
        this._tone(
          out,
          'sawtooth',
          (175 + sp * 35) * pitch,
          40 * pitch,
          0.068,
          0.85,
          0,
          { type: 'lowpass', f0: (760 + sp * 340) * pitch, Q: 1.3 },
          0.003
        );
        this._noise(out, (1050 + sp * 260) * pitch, 320 * pitch, 0.9, 'bandpass', 0.058, 0.75, 0, 0.002, true);
      } else if (weaponDef.id === 'siege_torpedo' || weaponDef.category === 'torpedo') {
        // MK-II Siege Torpedo — Opt 1 (Tube KA-THUNK -> roaring brown-noise burn)
        const out = this._createOutNode(spatial.pan, 0.5 * spatial.gain);
        this._tone(out, 'sine', 95 * pitch, 28 * pitch, 0.24, 0.96, 0, null, 0.005);
        this._clack(out, [210 * pitch, 380 * pitch], 0.055, 0.58, 0);
        this._noise(out, 240 * pitch, 860 * pitch, 0.65, 'lowpass', 0.48, 0.88, 0.2, 0.035, true);
      } else if (weaponDef.id === 'mlrs_barrage' || weaponDef.category === 'mlrs') {
        // MK-II MLRS Barrage — Opt 1 (6-Tube Ripple)
        const out = this._createOutNode(spatial.pan, 0.34 * spatial.gain);
        this._tone(out, 'sine', 165 * pitch, 48 * pitch, 0.085, 0.84, 0, null, 0.004);
        this._noise(out, 420 * pitch, 1120 * pitch, 0.9, 'bandpass', 0.17, 0.82, 0, 0.012, true);
      } else if (weaponDef.id === 'flak_cannon' || weaponDef.category === 'flak') {
        // MK-II Flak Cannon — Opt 1 (POM-POM Burst breech launch)
        const out = this._createOutNode(spatial.pan, 0.44 * spatial.gain);
        this._tone(out, 'sine', 150 * pitch, 36 * pitch, 0.17, 0.94, 0, null, 0.004);
        this._noise(out, 900 * pitch, 260 * pitch, 0.85, 'lowpass', 0.14, 0.78, 0, 0.002, true);
      } else if (weaponDef.id === 'gravity_vortex' || weaponDef.category === 'vortex') {
        // MK-II Gravity Vortex — Opt 1 (Vacuum Warp)
        const out = this._createOutNode(spatial.pan, 0.44 * spatial.gain);
        this._tone(out, 'sine', 55 * pitch, 165 * pitch, 0.24, 0.78, 0, null, 0.12);
        this._tone(out, 'sine', 165 * pitch, 38 * pitch, 0.44, 0.88, 0.22, null, 0.01);
        this._warmFM(out, 'triangle', 120 * pitch, 74 * pitch, 9, 36, 480, 0.62, 0.56, 0.12);
      } else if (weaponDef.id === 'shrapnel_cone' || weaponDef.category === 'shrapnel') {
        // MK-I Shrapnel Cone — Opt 1 (Flak Canister)
        const out = this._createOutNode(spatial.pan, 0.46 * spatial.gain);
        this._tone(out, 'sine', 145 * pitch, 34 * pitch, 0.2, 0.96, 0, null, 0.003);
        this._noise(out, 980 * pitch, 220 * pitch, 0.65, 'lowpass', 0.22, 0.88, 0, 0.002, true);
        this._noise(out, 1350 * pitch, 480 * pitch, 1.1, 'bandpass', 0.14, 0.46, 0.015, 0.004, false);
      } else if (weaponDef.id === 'repulsor_cone' || weaponDef.category === 'cone') {
        this.playRepulsorWave(scale, worldX, worldY, camera);
      } else if (weaponDef.id === 'energy_orb' || weaponDef.category === 'orb') {
        // MK-I Plasma Orb — Opt 3 (Sub-Mortar Lob)
        const out = this._createOutNode(spatial.pan, 0.44 * spatial.gain);
        this._tone(out, 'sine', 120 * pitch, 38 * pitch, 0.28, 0.96, 0, null, 0.005);
        this._noise(out, 560 * pitch, 180 * pitch, 1.3, 'bandpass', 0.22, 0.62, 0, 0.005, true);
      } else if (weaponDef.id === 'drift_mine' || weaponDef.category === 'mine') {
        // MK-I Drift Mines — Opt 3 (Hatch Slam)
        const out = this._createOutNode(spatial.pan, 0.42 * spatial.gain);
        this._tone(out, 'sine', 130 * pitch, 36 * pitch, 0.2, 0.95, 0, null, 0.004);
        this._clack(out, [220 * pitch, 360 * pitch, 540 * pitch], 0.06, 0.68, 0.01);
      } else if (weaponDef.id === 'ballistic_stream' || weaponDef.category === 'ballistic') {
        // MK-I Autocannon — Opt 4 (Dry Kinetic Tap)
        const out = this._createOutNode(spatial.pan, 0.28 * spatial.gain);
        this._tone(
          out,
          'triangle',
          280 * pitch,
          75 * pitch,
          0.045,
          0.9,
          0,
          { type: 'lowpass', f0: 950 * pitch, Q: 1.0 },
          0.002
        );
        this._noise(out, 880 * pitch, 320 * pitch, 1.5, 'bandpass', 0.035, 0.58, 0, 0.002, false);
      } else if (weaponDef.id === 'arc_lightning' || weaponDef.id === 'multi_arc_cannon' || weaponDef.category === 'arc') {
        this.playArcDischarge(scale, worldX, worldY, camera, false, weaponDef.id === 'multi_arc_cannon');
      } else if (weaponDef.id === 'railgun' || weaponDef.category === 'kinetic') {
        // MK-II Railgun — Opt 1 (Mass Driver seismic double-punch thunder)
        const out = this._createOutNode(spatial.pan, 0.54 * spatial.gain);
        this._tone(out, 'sine', 140 * pitch, 22 * pitch, 0.38, 0.98, 0, null, 0.003);
        this._noise(out, 1100 * pitch, 220 * pitch, 0.65, 'lowpass', 0.28, 0.88, 0, 0.002, true);
        this._tone(out, 'sine', 110 * pitch, 26 * pitch, 0.26, 0.65, 0.08, null, 0.005);
      } else if (weaponDef.category === 'missile' || weaponDef.id === 'swarm_missile') {
        // MK-I Swarm Missiles — Opt 5 (Tactical Ripple)
        const out = this._createOutNode(spatial.pan, 0.3 * spatial.gain);
        this._tone(out, 'sine', 160 * pitch, 58 * pitch, 0.08, 0.88, 0, null, 0.004);
        this._noise(out, 680 * pitch, 280 * pitch, 1.0, 'lowpass', 0.12, 0.76, 0, 0.006, true);
      } else if (weaponDef.category === 'ordnance' || weaponDef.id === 'dumbfire_rocket') {
        // MK-I Salvo Rockets — Opt 2 (Solid-Fuel Kick launch slam)
        const out = this._createOutNode(spatial.pan, 0.4 * spatial.gain);
        this._tone(out, 'sine', 115 * pitch, 34 * pitch, 0.2, 0.92, 0, null, 0.004);
        this._noise(out, 420 * pitch, 200 * pitch, 0.8, 'lowpass', 0.14, 0.56, 0, 0.005, true);
      } else {
        // MK-I Plasma Cannon — Opt 4 (Ion Bass Snap)
        const out = this._createOutNode(spatial.pan, 0.34 * spatial.gain);
        this._tone(out, 'sine', 210 * pitch, 72 * pitch, 0.14, 0.95, 0, null, 0.003);
        this._noise(out, 820 * pitch, 290 * pitch, 1.8, 'bandpass', 0.075, 0.58, 0, 0.003, false);
      }
    }

    /** MK-II Repulsor Wave — Opt 1 (Gravity Slam) */
    playRepulsorWave(scale, worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const pitch = this._scalePitch(scale) * HB.Math.randRange(0.95, 1.05);
      const out = this._createOutNode(spatial.pan, 0.54 * spatial.gain);
      this._tone(out, 'sine', 160 * pitch, 24 * pitch, 0.4, 0.98, 0, null, 0.004);
      this._noise(out, 880 * pitch, 180 * pitch, 0.75, 'lowpass', 0.34, 0.8, 0, 0.008, true);
    }

    /** Deep warm plasma splash burst for MK-I Plasma Orb detonation */
    playPlasmaOrbBurst(scale, worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const pitch = this._scalePitch(scale);
      const out = this._createOutNode(spatial.pan, 0.42 * spatial.gain);
      this._tone(out, 'sine', 155 * pitch, 36 * pitch, 0.32, 0.92, 0, null, 0.004);
      this._noise(out, 980 * pitch, 260 * pitch, 1.1, 'lowpass', 0.26, 0.72, 0, 0.004, true);
    }

    /** MK-I Drift Mines (Opt 3 — Hatch Slam) low-mid dual relay arm confirm (zero shrill beep!) */
    playMineArm(worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const out = this._createOutNode(spatial.pan, 0.24 * spatial.gain);
      this._tone(out, 'triangle', 320, 320, 0.07, 0.72, 0, null, 0.004);
      this._tone(out, 'triangle', 480, 480, 0.09, 0.72, 0.095, null, 0.004);
    }

    /** Deep warm explosive blast when an armed Drift Mine detonates */
    playMineExplosion(scale, worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const pitch = this._scalePitch(scale);
      const out = this._createOutNode(spatial.pan, 0.5 * spatial.gain);
      this._tone(out, 'sine', 130 * pitch, 26 * pitch, 0.44, 0.96, 0, null, 0.004);
      this._noise(out, 960 * pitch, 160 * pitch, 0.65, 'lowpass', 0.46, 0.88, 0, 0.003, true);
    }

    /** MK-II Flak Cannon (Opt 1 — POM-POM Burst) timed gravelly airburst POP */
    playFlakAirburst(scale, worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const pitch = this._scalePitch(scale) * HB.Math.randRange(0.93, 1.07);
      const out = this._createOutNode(spatial.pan, 0.44 * spatial.gain);
      this._tone(out, 'triangle', 125 * pitch, 42 * pitch, 0.14, 0.86, 0, null, 0.003);
      this._noise(out, 1180 * pitch, 300 * pitch, 0.7, 'bandpass', 0.2, 0.9, 0, 0.003, false);
    }

    /** MK-II Gravity Vortex (Opt 1 — Vacuum Warp) deep throbbing singularity bloom */
    playVortexBloom(scale, worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const pitch = this._scalePitch(scale);
      const out = this._createOutNode(spatial.pan, 0.46 * spatial.gain);
      this._tone(out, 'sine', 145 * pitch, 34 * pitch, 0.52, 0.92, 0, null, 0.04);
      this._warmFM(out, 'triangle', 115 * pitch, 64 * pitch, 9, 34, 440, 0.72, 0.65, 0.04);
    }

    /** Low warm magnetic snap when Siphon Tether leash breaks */
    playTetherSnap(worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const out = this._createOutNode(spatial.pan, 0.28 * spatial.gain);
      this._tone(out, 'triangle', 380, 95, 0.14, 0.75, 0, { type: 'lowpass', f0: 780, Q: 1.4 }, 0.004);
    }

    /** MK-II Particle Lance (Opt 1 — Reactor Charge) low rumbling turbine charge */
    playLanceCharge(scale, worldX, worldY, camera, duration) {
      if (!this._canPlay()) return;
      const dur = duration || 0.38;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const pitch = this._scalePitch(scale);
      const out = this._createOutNode(spatial.pan, 0.36 * spatial.gain);
      this._tone(
        out,
        'sawtooth',
        95 * pitch,
        280 * pitch,
        dur,
        0.65,
        0,
        { type: 'lowpass', f0: 420 * pitch, f1: 1100 * pitch, Q: 2.2 },
        0.04
      );
    }

    /** MK-II Particle Lance (Opt 1 — Reactor Charge) seismic bass tear + warm plasma blast */
    playParticleLanceFire(scale, worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const pitch = this._scalePitch(scale);
      const out = this._createOutNode(spatial.pan, 0.54 * spatial.gain);
      this._tone(out, 'sine', 155 * pitch, 26 * pitch, 0.36, 0.98, 0, null, 0.003);
      this._noise(out, 1200 * pitch, 260 * pitch, 0.75, 'lowpass', 0.3, 0.86, 0, 0.002, true);
    }

    /** MK-II Heavy Rotary (Opt 1 — Low BRRRT) deep mechanical motor spin-up */
    playRotarySpinUp(scale, worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const pitch = this._scalePitch(scale);
      const out = this._createOutNode(spatial.pan, 0.28 * spatial.gain);
      this._tone(
        out,
        'sawtooth',
        85 * pitch,
        195 * pitch,
        0.38,
        0.62,
        0,
        { type: 'lowpass', f0: 460 * pitch, f1: 780 * pitch, Q: 2.0 },
        0.06
      );
    }

    /** MK-II Plasma Mortar (Opt 1 — Hollow THOOMP) wide resonant teal shock detonation */
    playPlasmaMortarBurst(scale, worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const pitch = this._scalePitch(scale);
      const out = this._createOutNode(spatial.pan, 0.48 * spatial.gain);
      this._tone(out, 'sine', 140 * pitch, 30 * pitch, 0.44, 0.96, 0, null, 0.004);
      this._formant(out, 'triangle', 220 * pitch, 82 * pitch, 320 * pitch, 580 * pitch, 2.4, 0.34, 0.65, 0);
      this._noise(out, 920 * pitch, 240 * pitch, 0.8, 'lowpass', 0.32, 0.68, 0, 0.004, true);
    }

    /** Massive seismic detonation for MK-II Siege Torpedo (112m blast) */
    playSiegeTorpedoExplosion(scale, worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const pitch = this._scalePitch(scale);
      const out = this._createOutNode(spatial.pan, 0.58 * spatial.gain);
      this._tone(out, 'sine', 105 * pitch, 22 * pitch, 0.68, 1.0, 0, null, 0.004);
      this._noise(out, 980 * pitch, 110 * pitch, 0.6, 'lowpass', 0.72, 0.92, 0, 0.004, true);
    }

    /** MK-II Multi-Arc (Opt 1 — Thunderhead Arc) dry bass thunder + cascading warm mid-range chain cracks */
    playArcDischarge(scale, worldX, worldY, camera, hasChain, isHeavy) {
      if (!this._canPlay()) return;
      const spatial = this._computeSpatial(worldX, worldY, camera);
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

    /**
     * Distinct Q-Shield block SFX:
     * - isResisted = true (Anti-Hull 0.75x): dull metallic-thud deflection
     * - isResisted = false (Energy 1.5x): sharp resonant electromagnetic crackle
     */
    playShieldBlock(scale, worldX, worldY, camera, isResisted, shieldPct) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const strainLift =
        typeof shieldPct === 'number' && isFinite(shieldPct)
          ? 1 + (1 - HB.Math.clamp(shieldPct, 0, 1)) * 0.28
          : 1;
      const pitch = this._scalePitch(scale) * strainLift * HB.Math.randRange(0.96, 1.04);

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

      // Energy hitting shield: sharper resonant electromagnetic crackle that strains higher as shields drop
      const out = this._createOutNode(spatial.pan, 0.3 * spatial.gain);

      const freqs = [720 * pitch, 1080 * pitch];
      for (let i = 0; i < freqs.length; i++) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = i === 0 ? 'triangle' : 'sawtooth';
        osc.frequency.setValueAtTime(freqs[i], now);
        osc.frequency.exponentialRampToValueAtTime(freqs[i] * 1.22, now + 0.055);
        osc.frequency.exponentialRampToValueAtTime(freqs[i] * 0.85, now + 0.22);
        g.gain.setValueAtTime(i === 0 ? 0.5 : 0.24, now);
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
      hp.frequency.setValueAtTime(1600, now);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.45, now);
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

    /** Crisp 1984 OVA / Star-Trek bridge chime when player shields cross 50% (amber) or 25% (critical) */
    playShieldWarning(level) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const out = this._createOutNode(0, 0.18);
      const pulses = level <= 25 ? [0, 0.14] : [0];
      const baseFreq = level <= 25 ? 880 : 660;
      for (let i = 0; i < pulses.length; i++) {
        const t = now + pulses[i];
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(baseFreq, t);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * (level <= 25 ? 0.72 : 0.84), t + 0.11);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.48, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
        osc.connect(g);
        g.connect(out);
        osc.start(t);
        osc.stop(t + 0.14);
      }
    }

    /** Short crisp double-chirp when RMB Ion is auto-held because target's facing shield is UP */
    playIonBlockedChirp(worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const out = this._createOutNode(spatial.pan, 0.16 * spatial.gain);
      const offsets = [0, 0.075];
      for (let i = 0; i < offsets.length; i++) {
        const t = now + offsets[i];
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(i === 0 ? 520 : 390, t);
        osc.frequency.exponentialRampToValueAtTime(i === 0 ? 410 : 300, t + 0.055);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.55, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
        osc.connect(g);
        g.connect(out);
        osc.start(t);
        osc.stop(t + 0.07);
      }
    }

    /** Crisp [Q] 3-state power shift relay cue (HIGH SHIELDS / BALANCED / HIGH ENGINES) */
    playPowerShift(mode, worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const out = this._createOutNode(spatial.pan, 0.17 * spatial.gain);
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      if (mode === 'high_shields') {
        osc.frequency.setValueAtTime(340, now);
        osc.frequency.exponentialRampToValueAtTime(640, now + 0.11);
      } else if (mode === 'high_engines') {
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.10);
      } else {
        osc.frequency.setValueAtTime(480, now);
        osc.frequency.exponentialRampToValueAtTime(520, now + 0.09);
      }
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.52, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + 0.14);
    }

    /** Hull impact audio: Anti-Hull Kinetic/Explosive (1.5x heavy armor crack) vs Energy hull chip (0.75x lighter tap) */
    playHullHit(arc, weaponDef, scale, worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      if (weaponDef && weaponDef.category === 'shrapnel') {
        if (now - this._lastShrapnelHitTime < 0.04) return;
        this._lastShrapnelHitTime = now;
      }
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const pitch = this._scalePitch(scale) * HB.Math.randRange(0.95, 1.05);
      const isHeavy =
        weaponDef &&
        (weaponDef.category === 'ordnance' ||
          weaponDef.category === 'kinetic' ||
          weaponDef.category === 'mine' ||
          weaponDef.category === 'torpedo' ||
          weaponDef.category === 'mlrs');
      const isAntiHull = weaponDef && weaponDef.hullDamageMult > 1.0;

      const baseVol = (isHeavy ? 0.38 : 0.25) * (isAntiHull ? 1.12 : 0.88);
      const out = this._createOutNode(spatial.pan, baseVol * spatial.gain);

      // Hull body punch
      const punch = this.ctx.createOscillator();
      const punchG = this.ctx.createGain();
      punch.type = isAntiHull ? 'triangle' : 'sine';
      const startHz = (isHeavy ? 145 : isAntiHull ? 185 : 230) * pitch;
      punch.frequency.setValueAtTime(startHz, now);
      punch.frequency.exponentialRampToValueAtTime(42 * pitch, now + (isHeavy ? 0.2 : 0.12));
      punchG.gain.setValueAtTime(isAntiHull ? 0.88 : 0.65, now);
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
      nFilter.frequency.setValueAtTime(isAntiHull ? 1180 : 720, now);
      nFilter.Q.setValueAtTime(1.4, now);
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(isHeavy ? 0.66 : isAntiHull ? 0.46 : 0.3, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + (isHeavy ? 0.18 : 0.1));
      noise.connect(nFilter);
      nFilter.connect(nGain);
      nGain.connect(out);
      noise.start(now);
      noise.stop(now + 0.2);

      // Subtle crisp armor-crack confirm on Anti-Hull (1.5x) hits
      if (isAntiHull && (!weaponDef || (weaponDef.category !== 'ballistic' && weaponDef.category !== 'rotary'))) {
        const ping = this.ctx.createOscillator();
        const pingG = this.ctx.createGain();
        ping.type = 'triangle';
        ping.frequency.setValueAtTime(740, now);
        ping.frequency.exponentialRampToValueAtTime(420, now + 0.08);
        pingG.gain.setValueAtTime(0.2, now);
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
