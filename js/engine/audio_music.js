(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  if (!HB.AudioEngine) return;

  Object.assign(HB.AudioEngine.prototype, {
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
          const white = HB.RNG.vfx() * 2 - 1;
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
    },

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
        // 6-Suite 7-Movement Adaptive Score State + Beat-Quantized Stingers + Parallel-Major Victory Songs
        suites: [
          'sovereign_fleet',
          'starlight_vanguard',
          'aegis_choir',
          'nocturne_orbit',
          'iron_afterburner',
          'valkyrie_requiem'
        ],
        suiteBpm: {
          sovereign_fleet: 104,
          starlight_vanguard: 112,
          aegis_choir: 108,
          nocturne_orbit: 112,
          iron_afterburner: 114,
          valkyrie_requiem: 112
        },
        suiteTierBpm: {
          aegis_choir: {
            approach: 92,
            duel: 104,
            duel_climax: 112,
            skirmish: 110,
            skirmish_climax: 118,
            capital: 112,
            capital_climax: 120
          },
          nocturne_orbit: {
            approach: 84,
            duel: 104,
            duel_climax: 114,
            skirmish: 112,
            skirmish_climax: 120,
            capital: 116,
            capital_climax: 126
          },
          iron_afterburner: {
            approach: 96,
            duel: 108,
            duel_climax: 114,
            skirmish: 114,
            skirmish_climax: 120,
            capital: 118,
            capital_climax: 124
          },
          valkyrie_requiem: {
            approach: 94,
            duel: 106,
            duel_climax: 114,
            skirmish: 112,
            skirmish_climax: 120,
            capital: 116,
            capital_climax: 124
          }
        },
        tiers: ['approach', 'duel', 'duel_climax', 'skirmish', 'skirmish_climax', 'capital', 'capital_climax'],
        stingers: ['ignite', 'climax_hit'],
        suiteCache: {},
        stingerCache: {},
        victoryCache: {},
        suitePromises: {},
        activeSuiteId: null,
        suiteStreak: 0,
        suiteLoadToken: 0,
        victoryMode: false,
        victoryNode: null,
        victoryToken: 0,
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

      // Begin loading a randomly selected adaptive suite immediately on unlock
      const initialSuite = this._pickRandomSuite(null);
      this._activateMusicSuite(initialSuite);
    },

    /** Pick randomly among all adaptive suites while preventing repetitive streaks */
    _pickRandomSuite(prevSuite) {
      const m = this.music;
      const list =
        m && m.suites
          ? m.suites
          : [
              'sovereign_fleet',
              'starlight_vanguard',
              'aegis_choir',
              'nocturne_orbit',
              'iron_afterburner',
              'valkyrie_requiem'
            ];
      if (!prevSuite || list.length < 2) {
        const picked = list[Math.floor(HB.RNG.vfx() * list.length)];
        if (m) m.suiteStreak = 1;
        return picked;
      }
      const others = list.filter((s) => s !== prevSuite);
      // Guarantee switch after 2 matches in a row; otherwise 68% switch / 32% stay for genuine variety
      const shouldSwitch = (m.suiteStreak || 0) >= 2 || HB.RNG.vfx() < 0.68;
      if (shouldSwitch) {
        const picked = others[Math.floor(HB.RNG.vfx() * others.length)];
        m.suiteStreak = 1;
        return picked;
      }
      m.suiteStreak = (m.suiteStreak || 1) + 1;
      return prevSuite;
    },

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
    },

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

          // Preload key-matched Victory Screen song non-blockingly so win transitions are instant
          if (m.victoryCache && !m.victoryCache[suiteId]) {
            this._fetchAndDecodeMovement(suiteId, 'victory')
              .then((buf) => {
                if (this.music && this.music.victoryCache) {
                  this.music.victoryCache[suiteId] = buf;
                }
              })
              .catch(() => {});
          }

          return decoded;
        })
        .catch((err) => {
          delete m.suitePromises[suiteId];
          throw err;
        });

      m.suitePromises[suiteId] = p;
      return p;
    },

    /** Fade out and stop currently running Victory Screen song */
    _stopVictoryTrack(fadeTau) {
      const m = this.music;
      if (!m || !m.victoryNode || !this.ctx) return;
      const old = m.victoryNode;
      m.victoryNode = null;
      const now = this.ctx.currentTime;
      const tau = fadeTau || 0.36;
      try {
        if (old.gain) old.gain.gain.setTargetAtTime(0.0001, now, tau);
        if (old.src) old.src.stop(now + tau * 4.5);
      } catch (_) {}
    },

    /** Enter or exit dedicated Victory Screen music for the active suite */
    setVictoryMusicActive(active) {
      const m = this.music;
      if (!m || !this.ctx) return;
      const want = Boolean(active);

      if (!want) {
        const wasVictory = Boolean(m.victoryMode || m.victoryNode);
        m.victoryMode = false;
        m.victoryToken = (m.victoryToken || 0) + 1;
        this._stopVictoryTrack(0.42);
        // Smoothly restore ambient approach loop when returning to menus after victory
        if (wasVictory && !m.stemNodes && m.activeSuiteId && m.suiteCache[m.activeSuiteId]) {
          m.activeMovement = 'approach';
          this._startMusicSuiteStems(m.activeSuiteId, m.suiteCache[m.activeSuiteId]);
        }
        return;
      }

      m.victoryMode = true;
      const token = (m.victoryToken = (m.victoryToken || 0) + 1);
      const suiteId = m.activeSuiteId || (m.suites && m.suites[0]) || 'sovereign_fleet';
      this._stopMusicSuiteStems(0.55);

      const startVictoryBuf = (buf) => {
        if (!this.music || !this.music.victoryMode || this.music.victoryToken !== token || !this.ctx || !buf) {
          return;
        }
        this._stopVictoryTrack(0.22);
        const now = this.ctx.currentTime + 0.04;
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        src.loopStart = 0;
        src.loopEnd = buf.duration;

        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.setTargetAtTime(1.0, now, 0.38);

        src.connect(g);
        g.connect(m.stemBus);
        src.start(now, 0);

        m.victoryNode = { suiteId, src, gain: g };
        m.stemsActive = true;
        if (m.procBus) m.procBus.gain.setTargetAtTime(0.0001, now, 0.22);
        if (m.stemBus) m.stemBus.gain.setTargetAtTime(1.0, now, 0.28);
        if (m.masterGain && !this.muted && !this.musicMuted) {
          m.masterGain.gain.setTargetAtTime(this.musicVolume * 0.86, now, 0.24);
        }
      };

      const cached = m.victoryCache && m.victoryCache[suiteId];
      if (cached) {
        startVictoryBuf(cached);
        return;
      }
      this._fetchAndDecodeMovement(suiteId, 'victory')
        .then((buf) => {
          if (this.music && this.music.victoryCache) {
            this.music.victoryCache[suiteId] = buf;
          }
          startVictoryBuf(buf);
        })
        .catch(() => {});
    },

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
    },

    /** Start decoded movements of suiteId (sample-locked for fixed-tempo suites; phase-locked fractional-bar for multi-tempo suites) */
    _startMusicSuiteStems(suiteId, decoded) {
      const m = this.music;
      if (!m || !this.ctx || !decoded) return;
      this._stopMusicSuiteStems(0.28);

      const now = this.ctx.currentTime + 0.04;
      const sources = {};
      const gains = {};
      const activeMv = m.activeMovement || 'approach';
      const isMultiTempo = Boolean(m.suiteTierBpm && m.suiteTierBpm[suiteId]);

      if (isMultiTempo) {
        const buf = decoded[activeMv] || decoded.approach;
        if (buf) {
          const src = this.ctx.createBufferSource();
          src.buffer = buf;
          src.loop = true;
          src.loopStart = 0;
          src.loopEnd = buf.duration;

          const g = this.ctx.createGain();
          g.gain.setValueAtTime(0.0001, now);
          g.gain.setTargetAtTime(1.0, now, 0.28);

          src.connect(g);
          g.connect(m.stemBus);
          src.start(now, 0);

          sources[activeMv] = src;
          gains[activeMv] = g;
          m.stemNodes = {
            suiteId,
            multiTempo: true,
            decoded,
            activeTier: activeMv,
            activeStartCtx: now,
            activeStartOffset: 0,
            activeDuration: buf.duration,
            sources,
            gains
          };
        }
      } else {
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
        m.stemNodes = { suiteId, multiTempo: false, sources, gains };
      }

      m.activeSuiteId = suiteId;
      m.stemStartTime = now;
      m.stemsActive = true;

      // Crossfade cleanly out of procedural fallback and into the studio orchestra
      if (m.procBus) m.procBus.gain.setTargetAtTime(0.0001, now, 0.22);
      if (m.stemBus) m.stemBus.gain.setTargetAtTime(1.0, now, 0.28);
    },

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
          // Politely warm-cache one alternate suite in the background so future match switches are 0ms instant
          if (!this.music.warmedAlternate && typeof global.setTimeout === 'function') {
            this.music.warmedAlternate = true;
            const alts = this.music.suites.filter((s) => s !== suiteId && !this.music.suiteCache[s]);
            const alt = alts.length > 0 ? alts[Math.floor(HB.RNG.vfx() * alts.length)] : null;
            if (alt) {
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
    },

    /** Compute the next beat timestamp aligned to the active orchestral/choral suite's clock */
    _nextBeatTime(now) {
      const m = this.music;
      if (!m || !m.stemsActive) return now;
      const tierMap = m.suiteTierBpm && m.suiteTierBpm[m.activeSuiteId];
      const bpm =
        (tierMap && tierMap[m.activeMovement]) ||
        (m.suiteBpm && m.suiteBpm[m.activeSuiteId]) ||
        104;
      const beatSec = 60 / bpm;
      const elapsed = Math.max(0, now - (m.stemStartTime || now));
      const nextBeatIdx = Math.ceil((elapsed + 0.025) / beatSec);
      const tBeat = (m.stemStartTime || now) + nextBeatIdx * beatSec;
      return Math.min(now + beatSec, Math.max(now + 0.02, tBeat));
    },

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
    },

    /** Smoothly crossfade horizontal movement gains to the target movement (optionally beat-quantized) */
    _applyStemMovementGains(targetMovement, atTime, tau) {
      const m = this.music;
      if (!m || !m.stemNodes) return;
      const tConst = tau || 0.55;
      const tStart = Math.max(this.ctx.currentTime, atTime || this.ctx.currentTime);

      // Multi-tempo suite (e.g. Aegis Choir): spawn incoming tempo stem at the exact same
      // fractional bar position in the 16-bar progression so chords align with zero harmonic clash!
      if (m.stemNodes.multiTempo) {
        const sn = m.stemNodes;
        if (sn.activeTier === targetMovement) return;
        const nextBuf = sn.decoded && sn.decoded[targetMovement];
        if (!nextBuf) return;

        const dur = Math.max(0.1, sn.activeDuration || 36);
        const pos = (((tStart - sn.activeStartCtx + (sn.activeStartOffset || 0)) % dur) + dur) % dur;
        const frac = pos / dur;
        const nextOffset = frac * nextBuf.duration;

        const oldTier = sn.activeTier;
        const oldSrc = sn.sources[oldTier];
        const oldGain = sn.gains[oldTier];
        if (oldGain) oldGain.gain.setTargetAtTime(0.0001, tStart, tConst);
        if (oldSrc) {
          try { oldSrc.stop(tStart + tConst * 4.5); } catch (_) {}
        }

        const src = this.ctx.createBufferSource();
        src.buffer = nextBuf;
        src.loop = true;
        src.loopStart = 0;
        src.loopEnd = nextBuf.duration;

        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, tStart);
        g.gain.setTargetAtTime(1.0, tStart, tConst);

        src.connect(g);
        g.connect(m.stemBus);
        src.start(tStart, nextOffset);

        sn.sources[targetMovement] = src;
        sn.gains[targetMovement] = g;
        sn.activeTier = targetMovement;
        sn.activeStartCtx = tStart;
        sn.activeStartOffset = nextOffset;
        sn.activeDuration = nextBuf.duration;
        m.stemStartTime = tStart - nextOffset;
        return;
      }

      for (let i = 0; i < m.tiers.length; i++) {
        const tier = m.tiers[i];
        const gNode = m.stemNodes.gains[tier];
        if (!gNode) continue;
        gNode.gain.setTargetAtTime(tier === targetMovement ? 1.0 : 0.0001, tStart, tConst);
      }
    },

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
    },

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
    },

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
    },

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
    },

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
    },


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
    },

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
    },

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
        n.start(time, HB.RNG.vfx() * 0.4);
        n.stop(time + 0.032);
      }
    },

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
        n.start(time, HB.RNG.vfx() * 0.4);
        n.stop(time + 0.05);
      }

      flt.connect(g);
      g.connect(dest);
    },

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
    },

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
    },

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
    },

    /** Marcato Symphonic Brass Chord Hit (reserved for large fleet-scale climaxes) */
    _musicBrassStab(freqs, time, dur, vol) {
      const m = this.music;
      if (!m || vol <= 0.002 || !freqs || !freqs.length) return;
      const perVoice = vol / Math.sqrt(freqs.length);
      for (let i = 0; i < freqs.length; i++) {
        this._musicLowBrass(freqs[i], time, dur, perVoice * 0.72, 1550);
      }
    },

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
        n.start(time, HB.RNG.vfx() * 0.3);
        n.stop(time + 0.08);
      }
    },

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
        n.start(time, HB.RNG.vfx() * 0.35);
        n.stop(time + 0.3);
      }
    },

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
        n.start(time, HB.RNG.vfx() * 0.4);
        n.stop(time + dur + 0.02);
      }
    },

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
      n.start(time, HB.RNG.vfx() * 0.3);
      n.stop(time + safeDur + 0.05);
    },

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
    },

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

      // Reset musical state cleanly when entering a mission & randomly select between suites for variety
      if (isPlaying && !m.wasPlaying) {
        if (m.victoryMode || m.victoryNode) {
          m.victoryMode = false;
          m.victoryToken = (m.victoryToken || 0) + 1;
          this._stopVictoryTrack(0.42);
        }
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
          if (!m.stemNodes && m.activeSuiteId && m.suiteCache[m.activeSuiteId]) {
            this._startMusicSuiteStems(m.activeSuiteId, m.suiteCache[m.activeSuiteId]);
          } else {
            this._applyStemMovementGains('approach', now, 0.45);
          }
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

      // While on the Victory screen, keep the suite's dedicated Victory Song playing cleanly
      if (m.victoryMode && !isPlaying) {
        m.masterGain.gain.setTargetAtTime(this.musicVolume * 0.86, now, 0.22);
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
  });
})(window);
