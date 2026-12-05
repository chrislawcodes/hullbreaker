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
      this._lastShrapnelHitTime = -1;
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

      // Continuous Channeled Focus Laser hum + contact sizzle loop
      const laserOsc1 = this.ctx.createOscillator();
      laserOsc1.type = 'sawtooth';
      laserOsc1.frequency.setValueAtTime(285, now);

      const laserOsc2 = this.ctx.createOscillator();
      laserOsc2.type = 'triangle';
      laserOsc2.frequency.setValueAtTime(574, now);

      const laserFilter = this.ctx.createBiquadFilter();
      laserFilter.type = 'bandpass';
      laserFilter.frequency.setValueAtTime(920, now);
      laserFilter.Q.setValueAtTime(2.2, now);

      const laserGain = this.ctx.createGain();
      laserGain.gain.setValueAtTime(0, now);

      laserOsc1.connect(laserFilter);
      laserOsc2.connect(laserFilter);
      laserFilter.connect(laserGain);
      laserGain.connect(this.compressor);
      laserOsc1.start(now);
      laserOsc2.start(now);

      const sizzleSrc = this.ctx.createBufferSource();
      sizzleSrc.buffer = this.noiseBuffer;
      sizzleSrc.loop = true;

      const sizzleFilter = this.ctx.createBiquadFilter();
      sizzleFilter.type = 'highpass';
      sizzleFilter.frequency.setValueAtTime(2200, now);

      const sizzleGain = this.ctx.createGain();
      sizzleGain.gain.setValueAtTime(0, now);

      sizzleSrc.connect(sizzleFilter);
      sizzleFilter.connect(sizzleGain);
      sizzleGain.connect(this.compressor);
      sizzleSrc.start(now);

      // Continuous Siphon Tether electric hum + reverse-shimmer leech harmonic
      const tetherOsc1 = this.ctx.createOscillator();
      tetherOsc1.type = 'sine';
      tetherOsc1.frequency.setValueAtTime(196, now);

      const tetherOsc2 = this.ctx.createOscillator();
      tetherOsc2.type = 'triangle';
      tetherOsc2.frequency.setValueAtTime(392, now);

      const tetherFilter = this.ctx.createBiquadFilter();
      tetherFilter.type = 'bandpass';
      tetherFilter.frequency.setValueAtTime(640, now);
      tetherFilter.Q.setValueAtTime(2.8, now);

      const tetherGain = this.ctx.createGain();
      tetherGain.gain.setValueAtTime(0, now);

      tetherOsc1.connect(tetherFilter);
      tetherOsc2.connect(tetherFilter);
      tetherFilter.connect(tetherGain);
      tetherGain.connect(this.compressor);
      tetherOsc1.start(now);
      tetherOsc2.start(now);

      // Subtle upper-atmosphere re-entry hiss & thermal rumble bed
      const reentrySrc = this.ctx.createBufferSource();
      reentrySrc.buffer = this.noiseBuffer;
      reentrySrc.loop = true;

      const reentryFilter = this.ctx.createBiquadFilter();
      reentryFilter.type = 'bandpass';
      reentryFilter.frequency.setValueAtTime(580, now);
      reentryFilter.Q.setValueAtTime(0.85, now);

      const reentryGain = this.ctx.createGain();
      reentryGain.gain.setValueAtTime(0, now);

      reentrySrc.connect(reentryFilter);
      reentryFilter.connect(reentryGain);
      reentryGain.connect(this.compressor);
      reentrySrc.start(now);

      this.engineNodes = {
        thrustFilter,
        thrustGain,
        shieldOsc,
        shieldOsc2,
        shieldGain,
        laserFilter,
        laserGain,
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

    /** Smoothly update continuous player thruster, boost, shield hum, and Channeled Laser beam hum/sizzle */
    updateContinuous(player, isPlaying, world) {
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

      // Channeled Laser continuous hum & target contact sizzle (player or enemy)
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

      const targetLaserGain = laserStrength > 0 ? 0.082 * laserStrength : 0;
      const targetLaserFreq = laserHitShield ? 1480 : laserHitting ? 1180 : 880;
      const targetSizzleGain = laserHitting ? (laserHitShield ? 0.062 : 0.044) * laserStrength : 0;

      this.engineNodes.laserGain.gain.setTargetAtTime(targetLaserGain, now, 0.028);
      this.engineNodes.laserFilter.frequency.setTargetAtTime(targetLaserFreq, now, 0.035);
      this.engineNodes.sizzleGain.gain.setTargetAtTime(targetSizzleGain, now, 0.025);

      // Siphon Tether continuous electric hum + upward reverse-shimmer when actively leeching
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
        const targetTetherGain = tetherStrength > 0 ? (tetherLeeching ? 0.088 : 0.058) * tetherStrength : 0;
        const targetTetherFreq = tetherLeeching ? 1140 : 620;
        const targetOsc2Freq = tetherLeeching ? 588 : 392;
        this.engineNodes.tetherGain.gain.setTargetAtTime(targetTetherGain, now, 0.035);
        this.engineNodes.tetherFilter.frequency.setTargetAtTime(targetTetherFreq, now, 0.04);
        this.engineNodes.tetherOsc2.frequency.setTargetAtTime(targetOsc2Freq, now, 0.05);
      }

      // Upper-atmosphere re-entry hiss & thermal rumble when player dips inside planet atmosphereRadius
      if (this.engineNodes.reentryGain && this.engineNodes.reentryFilter) {
        const atmosInten =
          active && player.inAtmosphere ? HB.Math.clamp(player.atmosphereIntensity || 0, 0, 1) : 0;
        const speedFactor = active
          ? HB.Math.clamp(player.body.getSpeed() / 260, 0.35, 1.3)
          : 0;
        const targetReentryGain = atmosInten > 0 ? 0.068 * atmosInten * speedFactor : 0;
        const targetReentryFreq = 420 + atmosInten * 680;
        this.engineNodes.reentryGain.gain.setTargetAtTime(targetReentryGain, now, 0.06);
        this.engineNodes.reentryFilter.frequency.setTargetAtTime(targetReentryFreq, now, 0.08);
      }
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
    playWeaponFire(weaponDef, scale, worldX, worldY, camera, spoolLevel) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const pitch = this._scalePitch(scale) * HB.Math.randRange(0.94, 1.06);

      if (weaponDef.id === 'plasma_mortar' || weaponDef.category === 'mortar') {
        // Deep hollow plasma mortar thump + resonant energy shimmer
        const out = this._createOutNode(spatial.pan, 0.4 * spatial.gain);
        const thump = this.ctx.createOscillator();
        const tG = this.ctx.createGain();
        thump.type = 'sine';
        thump.frequency.setValueAtTime(160 * pitch, now);
        thump.frequency.exponentialRampToValueAtTime(42 * pitch, now + 0.24);
        tG.gain.setValueAtTime(0.95, now);
        tG.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
        thump.connect(tG);
        tG.connect(out);
        thump.start(now);
        thump.stop(now + 0.27);

        const plasma = this.ctx.createOscillator();
        const pF = this.ctx.createBiquadFilter();
        const pG = this.ctx.createGain();
        plasma.type = 'triangle';
        plasma.frequency.setValueAtTime(620 * pitch, now);
        plasma.frequency.exponentialRampToValueAtTime(240 * pitch, now + 0.2);
        pF.type = 'bandpass';
        pF.frequency.setValueAtTime(920 * pitch, now);
        pF.Q.setValueAtTime(2.0, now);
        pG.gain.setValueAtTime(0.45, now);
        pG.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        plasma.connect(pF);
        pF.connect(pG);
        pG.connect(out);
        plasma.start(now);
        plasma.stop(now + 0.23);
      } else if (weaponDef.id === 'heavy_rotary' || weaponDef.category === 'rotary') {
        // Heavy roaring Gatling thump (punchier & slightly brighter as barrels spool up)
        const sp = HB.Math.clamp(spoolLevel || 0, 0, 1);
        const out = this._createOutNode(spatial.pan, (0.22 + sp * 0.08) * spatial.gain);
        const rotPitch = pitch * (0.88 + sp * 0.24);

        const thump = this.ctx.createOscillator();
        const thumpG = this.ctx.createGain();
        thump.type = 'sawtooth';
        thump.frequency.setValueAtTime(175 * rotPitch, now);
        thump.frequency.exponentialRampToValueAtTime(48 * rotPitch, now + 0.068);
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(680 + sp * 450, now);
        thumpG.gain.setValueAtTime(0.82, now);
        thumpG.gain.exponentialRampToValueAtTime(0.001, now + 0.074);
        thump.connect(lp);
        lp.connect(thumpG);
        thumpG.connect(out);
        thump.start(now);
        thump.stop(now + 0.08);

        const crack = this.ctx.createBufferSource();
        crack.buffer = this.noiseBuffer;
        const flt = this.ctx.createBiquadFilter();
        flt.type = 'bandpass';
        flt.frequency.setValueAtTime(1250 * rotPitch, now);
        flt.Q.setValueAtTime(1.0, now);
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.75, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.056);
        crack.connect(flt);
        flt.connect(ng);
        ng.connect(out);
        crack.start(now);
        crack.stop(now + 0.062);
      } else if (weaponDef.id === 'siege_torpedo' || weaponDef.category === 'torpedo') {
        // Deep heavy submarine-style torpedo tube hydraulic launch + pressurized vent
        const out = this._createOutNode(spatial.pan, 0.36 * spatial.gain);
        const tube = this.ctx.createOscillator();
        const tubeG = this.ctx.createGain();
        tube.type = 'triangle';
        tube.frequency.setValueAtTime(130 * pitch, now);
        tube.frequency.exponentialRampToValueAtTime(38 * pitch, now + 0.26);
        tubeG.gain.setValueAtTime(0.92, now);
        tubeG.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        tube.connect(tubeG);
        tubeG.connect(out);
        tube.start(now);
        tube.stop(now + 0.3);

        const vent = this.ctx.createBufferSource();
        vent.buffer = this.noiseBuffer;
        const vF = this.ctx.createBiquadFilter();
        vF.type = 'bandpass';
        vF.frequency.setValueAtTime(620 * pitch, now);
        vF.frequency.exponentialRampToValueAtTime(240 * pitch, now + 0.24);
        vF.Q.setValueAtTime(1.2, now);
        const vG = this.ctx.createGain();
        vG.gain.setValueAtTime(0.55, now);
        vG.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
        vent.connect(vF);
        vF.connect(vG);
        vG.connect(out);
        vent.start(now);
        vent.stop(now + 0.28);
      } else if (weaponDef.id === 'mlrs_barrage' || weaponDef.category === 'mlrs') {
        // Crisp staggered rocket-pod ripple pop + quick hiss
        const out = this._createOutNode(spatial.pan, 0.25 * spatial.gain);
        const pop = this.ctx.createOscillator();
        const pG = this.ctx.createGain();
        pop.type = 'triangle';
        pop.frequency.setValueAtTime(215 * pitch, now);
        pop.frequency.exponentialRampToValueAtTime(64 * pitch, now + 0.085);
        pG.gain.setValueAtTime(0.72, now);
        pG.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
        pop.connect(pG);
        pG.connect(out);
        pop.start(now);
        pop.stop(now + 0.1);

        const hiss = this.ctx.createBufferSource();
        hiss.buffer = this.noiseBuffer;
        const hF = this.ctx.createBiquadFilter();
        hF.type = 'bandpass';
        hF.frequency.setValueAtTime(1380 * pitch, now);
        hF.frequency.exponentialRampToValueAtTime(2350 * pitch, now + 0.11);
        hF.Q.setValueAtTime(1.3, now);
        const hG = this.ctx.createGain();
        hG.gain.setValueAtTime(0.54, now);
        hG.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        hiss.connect(hF);
        hF.connect(hG);
        hG.connect(out);
        hiss.start(now);
        hiss.stop(now + 0.13);
      } else if (weaponDef.id === 'flak_cannon' || weaponDef.category === 'flak') {
        // Heavy naval flak cannon boom + crisp mechanical breech thump
        const out = this._createOutNode(spatial.pan, 0.36 * spatial.gain);
        const boom = this.ctx.createOscillator();
        const boomG = this.ctx.createGain();
        boom.type = 'triangle';
        boom.frequency.setValueAtTime(195 * pitch, now);
        boom.frequency.exponentialRampToValueAtTime(42 * pitch, now + 0.16);
        boomG.gain.setValueAtTime(0.95, now);
        boomG.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        boom.connect(boomG);
        boomG.connect(out);
        boom.start(now);
        boom.stop(now + 0.19);

        const crack = this.ctx.createBufferSource();
        crack.buffer = this.noiseBuffer;
        const flt = this.ctx.createBiquadFilter();
        flt.type = 'bandpass';
        flt.frequency.setValueAtTime(980 * pitch, now);
        flt.frequency.exponentialRampToValueAtTime(360 * pitch, now + 0.14);
        flt.Q.setValueAtTime(0.9, now);
        const cg = this.ctx.createGain();
        cg.gain.setValueAtTime(0.85, now);
        cg.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        crack.connect(flt);
        flt.connect(cg);
        cg.connect(out);
        crack.start(now);
        crack.stop(now + 0.16);
      } else if (weaponDef.id === 'gravity_vortex' || weaponDef.category === 'vortex') {
        // Deep resonant gravity-well launch pulse
        const out = this._createOutNode(spatial.pan, 0.36 * spatial.gain);
        const osc = this.ctx.createOscillator();
        const oscG = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(260 * pitch, now);
        osc.frequency.exponentialRampToValueAtTime(74 * pitch, now + 0.28);
        const flt = this.ctx.createBiquadFilter();
        flt.type = 'lowpass';
        flt.frequency.setValueAtTime(1100 * pitch, now);
        flt.frequency.exponentialRampToValueAtTime(240 * pitch, now + 0.28);
        flt.Q.setValueAtTime(3.6, now);
        oscG.gain.setValueAtTime(0.75, now);
        oscG.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        osc.connect(flt);
        flt.connect(oscG);
        oscG.connect(out);
        osc.start(now);
        osc.stop(now + 0.31);
      } else if (weaponDef.id === 'shrapnel_cone' || weaponDef.category === 'shrapnel') {
        // Snappy shotgun-flak procedural blast + crisp metallic scatter crack
        const out = this._createOutNode(spatial.pan, 0.34 * spatial.gain);

        const thump = this.ctx.createOscillator();
        const thumpG = this.ctx.createGain();
        thump.type = 'triangle';
        thump.frequency.setValueAtTime(240 * pitch, now);
        thump.frequency.exponentialRampToValueAtTime(52 * pitch, now + 0.11);
        thumpG.gain.setValueAtTime(0.9, now);
        thumpG.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        thump.connect(thumpG);
        thumpG.connect(out);
        thump.start(now);
        thump.stop(now + 0.13);

        const blast = this.ctx.createBufferSource();
        blast.buffer = this.noiseBuffer;
        const bFlt = this.ctx.createBiquadFilter();
        bFlt.type = 'bandpass';
        bFlt.frequency.setValueAtTime(1450 * pitch, now);
        bFlt.frequency.exponentialRampToValueAtTime(520 * pitch, now + 0.13);
        bFlt.Q.setValueAtTime(0.75, now);
        const bG = this.ctx.createGain();
        bG.gain.setValueAtTime(0.95, now);
        bG.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        blast.connect(bFlt);
        bFlt.connect(bG);
        bG.connect(out);
        blast.start(now);
        blast.stop(now + 0.15);

        const rattle = this.ctx.createBufferSource();
        rattle.buffer = this.noiseBuffer;
        const rFlt = this.ctx.createBiquadFilter();
        rFlt.type = 'highpass';
        rFlt.frequency.setValueAtTime(2400, now);
        const rG = this.ctx.createGain();
        rG.gain.setValueAtTime(0.5, now);
        rG.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        rattle.connect(rFlt);
        rFlt.connect(rG);
        rG.connect(out);
        rattle.start(now);
        rattle.stop(now + 0.09);
      } else if (weaponDef.id === 'repulsor_cone' || weaponDef.category === 'cone') {
        this.playRepulsorWave(scale, worldX, worldY, camera);
      } else if (weaponDef.id === 'energy_orb' || weaponDef.category === 'orb') {
        // Deep resonant sci-fi plasma-cannon launch
        const out = this._createOutNode(spatial.pan, 0.34 * spatial.gain);

        const body = this.ctx.createOscillator();
        const bodyF = this.ctx.createBiquadFilter();
        const bodyG = this.ctx.createGain();
        body.type = 'sawtooth';
        body.frequency.setValueAtTime(340 * pitch, now);
        body.frequency.exponentialRampToValueAtTime(108 * pitch, now + 0.24);
        bodyF.type = 'lowpass';
        bodyF.frequency.setValueAtTime(1450 * pitch, now);
        bodyF.frequency.exponentialRampToValueAtTime(320 * pitch, now + 0.24);
        bodyF.Q.setValueAtTime(3.2, now);
        bodyG.gain.setValueAtTime(0.72, now);
        bodyG.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
        body.connect(bodyF);
        bodyF.connect(bodyG);
        bodyG.connect(out);
        body.start(now);
        body.stop(now + 0.27);

        const shimmer = this.ctx.createOscillator();
        const shimG = this.ctx.createGain();
        shimmer.type = 'sine';
        shimmer.frequency.setValueAtTime(860 * pitch, now);
        shimmer.frequency.exponentialRampToValueAtTime(420 * pitch, now + 0.18);
        shimG.gain.setValueAtTime(0.36, now);
        shimG.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        shimmer.connect(shimG);
        shimG.connect(out);
        shimmer.start(now);
        shimmer.stop(now + 0.21);
      } else if (weaponDef.id === 'drift_mine' || weaponDef.category === 'mine') {
        // Metallic pneumatic clank-deploy
        const out = this._createOutNode(spatial.pan, 0.26 * spatial.gain);

        const clank = this.ctx.createOscillator();
        const cG = this.ctx.createGain();
        clank.type = 'triangle';
        clank.frequency.setValueAtTime(220 * pitch, now);
        clank.frequency.exponentialRampToValueAtTime(78 * pitch, now + 0.1);
        cG.gain.setValueAtTime(0.75, now);
        cG.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        clank.connect(cG);
        cG.connect(out);
        clank.start(now);
        clank.stop(now + 0.12);

        const latch = this.ctx.createOscillator();
        const lG = this.ctx.createGain();
        latch.type = 'square';
        latch.frequency.setValueAtTime(740 * pitch, now + 0.015);
        latch.frequency.exponentialRampToValueAtTime(460 * pitch, now + 0.075);
        const lF = this.ctx.createBiquadFilter();
        lF.type = 'bandpass';
        lF.frequency.setValueAtTime(1100, now);
        lF.Q.setValueAtTime(2.4, now);
        lG.gain.setValueAtTime(0.34, now + 0.015);
        lG.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
        latch.connect(lF);
        lF.connect(lG);
        lG.connect(out);
        latch.start(now + 0.015);
        latch.stop(now + 0.09);
      } else if (weaponDef.id === 'ballistic_stream' || weaponDef.category === 'ballistic') {
        // Punchy rapid procedural autocannon bark + metallic bolt transient
        const out = this._createOutNode(spatial.pan, 0.2 * spatial.gain);

        const thump = this.ctx.createOscillator();
        const thumpG = this.ctx.createGain();
        thump.type = 'triangle';
        thump.frequency.setValueAtTime(255 * pitch, now);
        thump.frequency.exponentialRampToValueAtTime(68 * pitch, now + 0.055);
        thumpG.gain.setValueAtTime(0.85, now);
        thumpG.gain.exponentialRampToValueAtTime(0.001, now + 0.062);
        thump.connect(thumpG);
        thumpG.connect(out);
        thump.start(now);
        thump.stop(now + 0.068);

        const noise = this.ctx.createBufferSource();
        noise.buffer = this.noiseBuffer;
        const flt = this.ctx.createBiquadFilter();
        flt.type = 'bandpass';
        flt.frequency.setValueAtTime(1650 * pitch, now);
        flt.Q.setValueAtTime(1.1, now);
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.72, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
        noise.connect(flt);
        flt.connect(ng);
        ng.connect(out);
        noise.start(now);
        noise.stop(now + 0.056);
      } else if (weaponDef.id === 'arc_lightning' || weaponDef.category === 'arc') {
        this.playArcDischarge(scale, worldX, worldY, camera, false);
      } else if (weaponDef.id === 'railgun' || weaponDef.category === 'kinetic') {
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

    /** Deep bass-whoosh electromagnetic shockwave SFX for MK-I Repulsor Wave */
    playRepulsorWave(scale, worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const pitch = this._scalePitch(scale) * HB.Math.randRange(0.95, 1.05);
      const out = this._createOutNode(spatial.pan, 0.4 * spatial.gain);

      // Sub-bass pressure shove drop
      const sub = this.ctx.createOscillator();
      const subG = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(160 * pitch, now);
      sub.frequency.exponentialRampToValueAtTime(34 * pitch, now + 0.28);
      subG.gain.setValueAtTime(0.92, now);
      subG.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      sub.connect(subG);
      subG.connect(out);
      sub.start(now);
      sub.stop(now + 0.31);

      // Resonant electromagnetic wave sweep
      const wave = this.ctx.createOscillator();
      const waveF = this.ctx.createBiquadFilter();
      const waveG = this.ctx.createGain();
      wave.type = 'sawtooth';
      wave.frequency.setValueAtTime(220 * pitch, now);
      wave.frequency.exponentialRampToValueAtTime(520 * pitch, now + 0.07);
      wave.frequency.exponentialRampToValueAtTime(110 * pitch, now + 0.25);
      waveF.type = 'bandpass';
      waveF.frequency.setValueAtTime(420 * pitch, now);
      waveF.frequency.exponentialRampToValueAtTime(1550 * pitch, now + 0.08);
      waveF.frequency.exponentialRampToValueAtTime(360 * pitch, now + 0.25);
      waveF.Q.setValueAtTime(2.4, now);
      waveG.gain.setValueAtTime(0.56, now);
      waveG.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      wave.connect(waveF);
      waveF.connect(waveG);
      waveG.connect(out);
      wave.start(now);
      wave.stop(now + 0.27);

      // Filtered shockwave whoosh
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const nf = this.ctx.createBiquadFilter();
      nf.type = 'bandpass';
      nf.frequency.setValueAtTime(900 * pitch, now);
      nf.frequency.exponentialRampToValueAtTime(2400 * pitch, now + 0.06);
      nf.frequency.exponentialRampToValueAtTime(480 * pitch, now + 0.24);
      nf.Q.setValueAtTime(1.1, now);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.68, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      noise.connect(nf);
      nf.connect(ng);
      ng.connect(out);
      noise.start(now);
      noise.stop(now + 0.26);
    }

    /** Deep resonant electromagnetic plasma burst SFX for MK-I Plasma Orb detonation */
    playPlasmaOrbBurst(scale, worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const pitch = this._scalePitch(scale);
      const out = this._createOutNode(spatial.pan, 0.36 * spatial.gain);

      const sub = this.ctx.createOscillator();
      const subG = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(185 * pitch, now);
      sub.frequency.exponentialRampToValueAtTime(42 * pitch, now + 0.32);
      subG.gain.setValueAtTime(0.85, now);
      subG.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      sub.connect(subG);
      subG.connect(out);
      sub.start(now);
      sub.stop(now + 0.35);

      const crack = this.ctx.createBufferSource();
      crack.buffer = this.noiseBuffer;
      const cf = this.ctx.createBiquadFilter();
      cf.type = 'bandpass';
      cf.frequency.setValueAtTime(1900 * pitch, now);
      cf.frequency.exponentialRampToValueAtTime(440 * pitch, now + 0.24);
      cf.Q.setValueAtTime(1.4, now);
      const cg = this.ctx.createGain();
      cg.gain.setValueAtTime(0.62, now);
      cg.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      crack.connect(cf);
      cf.connect(cg);
      cg.connect(out);
      crack.start(now);
      crack.stop(now + 0.28);
    }

    /** Subtle dual-tone arm-chirp when a Drift Mine finishes its 0.65s arming delay */
    playMineArm(worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const out = this._createOutNode(spatial.pan, 0.14 * spatial.gain);

      const freqs = [880, 1320];
      for (let i = 0; i < freqs.length; i++) {
        const t = now + i * 0.048;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freqs[i], t);
        g.gain.setValueAtTime(0.45, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
        osc.connect(g);
        g.connect(out);
        osc.start(t);
        osc.stop(t + 0.05);
      }
    }

    /** Deep warm explosive blast when an armed Drift Mine detonates */
    playMineExplosion(scale, worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const pitch = this._scalePitch(scale);
      const out = this._createOutNode(spatial.pan, 0.44 * spatial.gain);

      const sub = this.ctx.createOscillator();
      const subG = this.ctx.createGain();
      sub.type = 'triangle';
      sub.frequency.setValueAtTime(140 * pitch, now);
      sub.frequency.exponentialRampToValueAtTime(28 * pitch, now + 0.42);
      subG.gain.setValueAtTime(0.95, now);
      subG.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      sub.connect(subG);
      subG.connect(out);
      sub.start(now);
      sub.stop(now + 0.46);

      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(1400 * pitch, now);
      flt.frequency.exponentialRampToValueAtTime(180 * pitch, now + 0.44);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.82, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
      noise.connect(flt);
      flt.connect(ng);
      ng.connect(out);
      noise.start(now);
      noise.stop(now + 0.48);
    }

    /** Crisp booming airburst crack + steel shrapnel rattle for MK-II Flak Cannon */
    playFlakAirburst(scale, worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const pitch = this._scalePitch(scale) * HB.Math.randRange(0.93, 1.07);
      const out = this._createOutNode(spatial.pan, 0.42 * spatial.gain);

      const punch = this.ctx.createOscillator();
      const pG = this.ctx.createGain();
      punch.type = 'triangle';
      punch.frequency.setValueAtTime(165 * pitch, now);
      punch.frequency.exponentialRampToValueAtTime(34 * pitch, now + 0.24);
      pG.gain.setValueAtTime(0.95, now);
      pG.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      punch.connect(pG);
      pG.connect(out);
      punch.start(now);
      punch.stop(now + 0.27);

      const crack = this.ctx.createBufferSource();
      crack.buffer = this.noiseBuffer;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(1750 * pitch, now);
      flt.frequency.exponentialRampToValueAtTime(380 * pitch, now + 0.26);
      flt.Q.setValueAtTime(0.8, now);
      const cG = this.ctx.createGain();
      cG.gain.setValueAtTime(0.92, now);
      cG.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      crack.connect(flt);
      flt.connect(cG);
      cG.connect(out);
      crack.start(now);
      crack.stop(now + 0.3);
    }

    /** Deep resonant sub-bass warble bloom for MK-II Gravity Vortex */
    playVortexBloom(scale, worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const pitch = this._scalePitch(scale);
      const out = this._createOutNode(spatial.pan, 0.4 * spatial.gain);

      const sub = this.ctx.createOscillator();
      const lfo = this.ctx.createOscillator();
      const lfoG = this.ctx.createGain();
      const subG = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(92 * pitch, now);
      sub.frequency.exponentialRampToValueAtTime(48 * pitch, now + 0.72);
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(9.5, now);
      lfoG.gain.setValueAtTime(16, now);
      lfo.connect(lfoG);
      lfoG.connect(sub.frequency);

      subG.gain.setValueAtTime(0.01, now);
      subG.gain.linearRampToValueAtTime(0.9, now + 0.08);
      subG.gain.exponentialRampToValueAtTime(0.001, now + 0.78);
      sub.connect(subG);
      subG.connect(out);
      sub.start(now);
      lfo.start(now);
      sub.stop(now + 0.8);
      lfo.stop(now + 0.8);

      const shimmer = this.ctx.createOscillator();
      const shimG = this.ctx.createGain();
      shimmer.type = 'triangle';
      shimmer.frequency.setValueAtTime(520 * pitch, now);
      shimmer.frequency.exponentialRampToValueAtTime(190 * pitch, now + 0.55);
      shimG.gain.setValueAtTime(0.32, now);
      shimG.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
      shimmer.connect(shimG);
      shimG.connect(out);
      shimmer.start(now);
      shimmer.stop(now + 0.6);
    }

    /** Electric snap when Siphon Tether leash breaks */
    playTetherSnap(worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const out = this._createOutNode(spatial.pan, 0.24 * spatial.gain);

      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(840, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.14);
      g.gain.setValueAtTime(0.55, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + 0.16);
    }

    /** Crisp prism convergence charge hum for MK-II Particle Lance (0.42s) */
    playLanceCharge(scale, worldX, worldY, camera, duration) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const dur = duration || 0.42;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const pitch = this._scalePitch(scale);
      const out = this._createOutNode(spatial.pan, 0.24 * spatial.gain);

      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(420 * pitch, now);
      osc1.frequency.exponentialRampToValueAtTime(1920 * pitch, now + dur);
      osc2.frequency.setValueAtTime(630 * pitch, now);
      osc2.frequency.exponentialRampToValueAtTime(2880 * pitch, now + dur);

      g.gain.setValueAtTime(0.01, now);
      g.gain.linearRampToValueAtTime(0.62, now + dur * 0.88);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur + 0.02);

      osc1.connect(g);
      osc2.connect(g);
      g.connect(out);
      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + dur + 0.03);
      osc2.stop(now + dur + 0.03);
    }

    /** Blinding tachyon flash crack + crystalline laser discharge for MK-II Particle Lance */
    playParticleLanceFire(scale, worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const pitch = this._scalePitch(scale);
      const out = this._createOutNode(spatial.pan, 0.44 * spatial.gain);

      // Sharp high-energy laser crack
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(2400 * pitch, now);
      hp.frequency.exponentialRampToValueAtTime(680 * pitch, now + 0.22);
      hp.Q.setValueAtTime(1.1, now);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.95, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      noise.connect(hp);
      hp.connect(ng);
      ng.connect(out);
      noise.start(now);
      noise.stop(now + 0.26);

      // Tachyon sub-snap
      const sub = this.ctx.createOscillator();
      const subG = this.ctx.createGain();
      sub.type = 'triangle';
      sub.frequency.setValueAtTime(320 * pitch, now);
      sub.frequency.exponentialRampToValueAtTime(52 * pitch, now + 0.24);
      subG.gain.setValueAtTime(0.88, now);
      subG.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      sub.connect(subG);
      subG.connect(out);
      sub.start(now);
      sub.stop(now + 0.28);

      // High crystalline tachyon shimmer decay
      const ring = this.ctx.createOscillator();
      const rG = this.ctx.createGain();
      ring.type = 'sine';
      ring.frequency.setValueAtTime(2200 * pitch, now);
      ring.frequency.exponentialRampToValueAtTime(760 * pitch, now + 0.3);
      rG.gain.setValueAtTime(0.42, now);
      rG.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      ring.connect(rG);
      rG.connect(out);
      ring.start(now);
      ring.stop(now + 0.34);
    }

    /** Mechanical barrel spin-up whir for MK-II Heavy Rotary Cannon */
    playRotarySpinUp(scale, worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const pitch = this._scalePitch(scale);
      const out = this._createOutNode(spatial.pan, 0.2 * spatial.gain);

      const whir = this.ctx.createOscillator();
      const flt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      whir.type = 'sawtooth';
      whir.frequency.setValueAtTime(85 * pitch, now);
      whir.frequency.exponentialRampToValueAtTime(310 * pitch, now + 0.45);
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(380 * pitch, now);
      flt.frequency.exponentialRampToValueAtTime(1120 * pitch, now + 0.45);
      flt.Q.setValueAtTime(3.0, now);
      g.gain.setValueAtTime(0.01, now);
      g.gain.linearRampToValueAtTime(0.52, now + 0.14);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      whir.connect(flt);
      flt.connect(g);
      g.connect(out);
      whir.start(now);
      whir.stop(now + 0.5);
    }

    /** Wide resonant plasma wave shock burst for MK-II Plasma Mortar detonation */
    playPlasmaMortarBurst(scale, worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const pitch = this._scalePitch(scale);
      const out = this._createOutNode(spatial.pan, 0.44 * spatial.gain);

      const sub = this.ctx.createOscillator();
      const subG = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(155 * pitch, now);
      sub.frequency.exponentialRampToValueAtTime(32 * pitch, now + 0.42);
      subG.gain.setValueAtTime(0.95, now);
      subG.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
      sub.connect(subG);
      subG.connect(out);
      sub.start(now);
      sub.stop(now + 0.46);

      const wave = this.ctx.createOscillator();
      const wF = this.ctx.createBiquadFilter();
      const wG = this.ctx.createGain();
      wave.type = 'sawtooth';
      wave.frequency.setValueAtTime(520 * pitch, now);
      wave.frequency.exponentialRampToValueAtTime(140 * pitch, now + 0.34);
      wF.type = 'bandpass';
      wF.frequency.setValueAtTime(1400 * pitch, now);
      wF.frequency.exponentialRampToValueAtTime(380 * pitch, now + 0.34);
      wF.Q.setValueAtTime(2.2, now);
      wG.gain.setValueAtTime(0.55, now);
      wG.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      wave.connect(wF);
      wF.connect(wG);
      wG.connect(out);
      wave.start(now);
      wave.stop(now + 0.38);

      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const nf = this.ctx.createBiquadFilter();
      nf.type = 'bandpass';
      nf.frequency.setValueAtTime(1600 * pitch, now);
      nf.frequency.exponentialRampToValueAtTime(420 * pitch, now + 0.3);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.55, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      noise.connect(nf);
      nf.connect(ng);
      ng.connect(out);
      noise.start(now);
      noise.stop(now + 0.34);
    }

    /** Massive seismic detonation for MK-II Siege Torpedo (112m blast) */
    playSiegeTorpedoExplosion(scale, worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const pitch = this._scalePitch(scale);
      const out = this._createOutNode(spatial.pan, 0.56 * spatial.gain);

      const sub = this.ctx.createOscillator();
      const subG = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(105 * pitch, now);
      sub.frequency.exponentialRampToValueAtTime(22 * pitch, now + 0.68);
      subG.gain.setValueAtTime(1.0, now);
      subG.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
      sub.connect(subG);
      subG.connect(out);
      sub.start(now);
      sub.stop(now + 0.74);

      const crunch = this.ctx.createBufferSource();
      crunch.buffer = this.noiseBuffer;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(1350 * pitch, now);
      flt.frequency.exponentialRampToValueAtTime(110 * pitch, now + 0.72);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.92, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.76);
      crunch.connect(flt);
      flt.connect(ng);
      ng.connect(out);
      crunch.start(now);
      crunch.stop(now + 0.78);
    }

    /** Crisp procedural electric crack / zap for MK-I Arc Emitter & booming thunder-arc for MK-II Multi-Arc Cannon */
    playArcDischarge(scale, worldX, worldY, camera, hasChain, isHeavy) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const pitch = this._scalePitch(scale) * HB.Math.randRange(0.93, 1.07);
      const baseVol = isHeavy ? (hasChain ? 0.44 : 0.38) : hasChain ? 0.34 : 0.29;
      const out = this._createOutNode(spatial.pan, baseVol * spatial.gain);

      // Booming heavy thunder crack for MK-II Multi-Arc Cannon
      if (isHeavy) {
        const thunder = this.ctx.createOscillator();
        const thG = this.ctx.createGain();
        thunder.type = 'triangle';
        thunder.frequency.setValueAtTime(185 * pitch, now);
        thunder.frequency.exponentialRampToValueAtTime(38 * pitch, now + 0.26);
        thG.gain.setValueAtTime(0.88, now);
        thG.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        thunder.connect(thG);
        thG.connect(out);
        thunder.start(now);
        thunder.stop(now + 0.3);
      }

      // Sharp electric arc snap (high-passed crackle noise)
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(isHeavy ? 1400 : 1900, now);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.95, now);
      ng.gain.exponentialRampToValueAtTime(0.2, now + 0.06);
      ng.gain.exponentialRampToValueAtTime(0.001, now + (isHeavy ? 0.24 : 0.16));
      noise.connect(hp);
      hp.connect(ng);
      ng.connect(out);
      noise.start(now);
      noise.stop(now + (isHeavy ? 0.26 : 0.17));

      // Jagged Tesla coil buzz drop
      const buzz = this.ctx.createOscillator();
      const buzzF = this.ctx.createBiquadFilter();
      const bg = this.ctx.createGain();
      buzz.type = 'sawtooth';
      buzz.frequency.setValueAtTime((isHeavy ? 1180 : 1480) * pitch, now);
      buzz.frequency.exponentialRampToValueAtTime(340 * pitch, now + 0.05);
      buzz.frequency.exponentialRampToValueAtTime(840 * pitch, now + 0.1);
      buzz.frequency.exponentialRampToValueAtTime(150 * pitch, now + (isHeavy ? 0.22 : 0.15));
      buzzF.type = 'bandpass';
      buzzF.frequency.setValueAtTime(isHeavy ? 1350 : 1600, now);
      buzzF.Q.setValueAtTime(2.0, now);
      bg.gain.setValueAtTime(0.62, now);
      bg.gain.exponentialRampToValueAtTime(0.001, now + (isHeavy ? 0.23 : 0.16));
      buzz.connect(buzzF);
      buzzF.connect(bg);
      bg.connect(out);
      buzz.start(now);
      buzz.stop(now + (isHeavy ? 0.25 : 0.17));

      // Secondary chain-jump zing when arching across ships or missiles
      if (hasChain) {
        const zing = this.ctx.createOscillator();
        const zg = this.ctx.createGain();
        zing.type = 'triangle';
        zing.frequency.setValueAtTime(2150 * pitch, now + 0.03);
        zing.frequency.exponentialRampToValueAtTime(1020 * pitch, now + (isHeavy ? 0.2 : 0.13));
        zg.gain.setValueAtTime(isHeavy ? 0.42 : 0.32, now + 0.03);
        zg.gain.exponentialRampToValueAtTime(0.001, now + (isHeavy ? 0.22 : 0.14));
        zing.connect(zg);
        zg.connect(out);
        zing.start(now + 0.03);
        zing.stop(now + (isHeavy ? 0.23 : 0.15));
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
    playShieldBlock(scale, worldX, worldY, camera, isResisted) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const pitch = this._scalePitch(scale) * HB.Math.randRange(0.96, 1.04);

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

      // Energy 1.5x hitting shield: sharper resonant electromagnetic crackle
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

    /** Crisp lateral RCS thruster whoosh + metallic Chaff Flare pop for Shield-Free Fighters */
    playEvadeChaff(scale, worldX, worldY, camera) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const spatial = this._computeSpatial(worldX, worldY, camera);
      const pitch = this._scalePitch(scale || 1);
      const out = this._createOutNode(spatial.pan, 0.34 * spatial.gain);

      // Lateral RCS thruster burst (swept bandpass air/plasma jet)
      const jet = this.ctx.createBufferSource();
      jet.buffer = this.noiseBuffer;
      const jFilter = this.ctx.createBiquadFilter();
      jFilter.type = 'bandpass';
      jFilter.frequency.setValueAtTime(2150 * pitch, now);
      jFilter.frequency.exponentialRampToValueAtTime(480 * pitch, now + 0.19);
      jFilter.Q.setValueAtTime(1.2, now);
      const jGain = this.ctx.createGain();
      jGain.gain.setValueAtTime(0.75, now);
      jGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      jet.connect(jFilter);
      jFilter.connect(jGain);
      jGain.connect(out);
      jet.start(now);
      jet.stop(now + 0.22);

      // Crisp metallic chaff canister pop + shimmer ping
      const pop = this.ctx.createOscillator();
      const popG = this.ctx.createGain();
      pop.type = 'triangle';
      pop.frequency.setValueAtTime(1040 * pitch, now);
      pop.frequency.exponentialRampToValueAtTime(1620 * pitch, now + 0.055);
      popG.gain.setValueAtTime(0.32, now);
      popG.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      pop.connect(popG);
      popG.connect(out);
      pop.start(now);
      pop.stop(now + 0.095);

      const crackle = this.ctx.createBufferSource();
      crackle.buffer = this.noiseBuffer;
      const cFilter = this.ctx.createBiquadFilter();
      cFilter.type = 'highpass';
      cFilter.frequency.setValueAtTime(2600, now);
      const cGain = this.ctx.createGain();
      cGain.gain.setValueAtTime(0.38, now + 0.02);
      cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      crackle.connect(cFilter);
      cFilter.connect(cGain);
      cGain.connect(out);
      crackle.start(now + 0.015);
      crackle.stop(now + 0.18);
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
