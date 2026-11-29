(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  /**
   * Main Game Controller for Hullbreaker Phase 1 (1v1 Fighter Sandbox).
   * Runs a clean fixed-timestep simulation (1/60s) decoupled from render FPS,
   * manages inputs, projectiles, directional hit events, match stats, and restart loop.
   */
  class Game {
    constructor(canvas) {
      this.canvas = canvas;
      this.renderer = new HB.Renderer(canvas);
      this.camera = new HB.Camera2D({
        zoom: 0.95,
        defaultZoom: 0.95,
        minZoom: 0.1,
        maxZoom: 2.0
      });
      this.hud = new HB.HUDController();
      this.effects = new HB.EffectsManager();
      this.audio = new HB.AudioEngine();
      this.btnToggleAudio = document.getElementById('btn-toggle-audio');

      this.state = 'TITLE'; // 'TITLE' | 'PLAYING' | 'PAUSED' | 'VICTORY' | 'DEFEAT'
      this.fixedDt = 1 / 60;
      this.accumulator = 0;
      this.lastFrameTime = 0;
      this.endDelayTimer = 0;

      // World state (gravitySources reserved for Phase 5 planets/moons)
      this.world = {
        ships: [],
        player: null,
        enemy: null,
        enemyAI: null,
        projectiles: [],
        effects: this.effects,
        gravitySources: []
      };

      this.matchStats = this._createEmptyStats();

      // Input state
      this.keys = new Set();
      this.mouseLeftDown = false;
      this.playerShieldToggled = false;

      this._bindEvents();
      this._handleResize();
      this._initMatchEntities();
      this.hud.setScreenState('TITLE', this.matchStats);
    }

    _createEmptyStats() {
      return {
        duration: 0,
        playerDamageDealt: 0,
        playerFlankHits: 0,
        playerDamageBlocked: 0
      };
    }

    _initMatchEntities() {
      this.effects.clear();
      this.world.projectiles.length = 0;
      this.world.ships.length = 0;
      this.matchStats = this._createEmptyStats();
      this.endDelayTimer = 0;
      this.playerShieldToggled = false;

      // Spawn Player Fighter (left) and Enemy Fighter (right) facing each other
      const player = new HB.Ship({
        id: 'player_fighter',
        name: 'KESTREL-01',
        team: 'player',
        isPlayer: true,
        shipDefId: 'fighter_mk1',
        x: -340,
        y: 0,
        angle: 0,
        colors: {
          hull: '#dce8f5',
          trim: '#4cc9f0',
          engine: '#4cc9f0',
          shield: '#4cc9f0'
        }
      });

      const enemy = new HB.Ship({
        id: 'enemy_fighter',
        name: 'VANGUARD-01',
        team: 'enemy',
        isPlayer: false,
        shipDefId: 'fighter_mk1',
        x: 340,
        y: 0,
        angle: Math.PI,
        colors: {
          hull: '#e8d8d8',
          trim: '#ef5350',
          engine: '#ff8a4c',
          shield: '#f07167'
        }
      });

      this.world.player = player;
      this.world.enemy = enemy;
      this.world.ships.push(player, enemy);
      this.world.enemyAI = new HB.FighterAI(enemy);

      this.camera.snapTo(player.body.x, player.body.y, this.camera.defaultZoom);
      this.hud.bindPlayerWeapons(player);
      this.hud.update(this.world, this.camera);
    }

    startNewMatch() {
      this.audio.unlock();
      this._initMatchEntities();
      this.state = 'PLAYING';
      this.hud.setScreenState('PLAYING', this.matchStats);
    }

    togglePause() {
      if (this.state === 'PLAYING') {
        this.state = 'PAUSED';
        this.keys.clear();
        this.mouseLeftDown = false;
        this.audio.updateContinuous(this.world.player, false);
        this.hud.setScreenState('PAUSED', this.matchStats);
      } else if (this.state === 'PAUSED') {
        this.state = 'PLAYING';
        this.hud.setScreenState('PLAYING', this.matchStats);
      }
    }

    toggleAudioMute() {
      this.audio.unlock();
      const muted = this.audio.toggleMute();
      if (this.btnToggleAudio) {
        this.btnToggleAudio.textContent = muted ? 'SFX OFF' : 'SFX ON';
        this.btnToggleAudio.classList.toggle('muted', muted);
      }
      this.audio.updateContinuous(this.world.player, this.state === 'PLAYING');
    }

    start() {
      this.lastFrameTime = performance.now();
      const loop = (now) => {
        const rawDt = (now - this.lastFrameTime) / 1000;
        this.lastFrameTime = now;
        const clampedDt = Math.min(rawDt, 0.1);

        this._tick(clampedDt);
        this.renderer.render(this.world, this.camera);
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }

    _tick(dt) {
      if (this.state === 'TITLE') {
        this.audio.updateContinuous(this.world.player, false);
        // Gentle ambient camera frame on title screen
        this.camera.update(dt, { x: 0, y: 0, vx: 0, vy: 0 });
        return;
      }

      if (this.state === 'PAUSED') {
        this.audio.updateContinuous(this.world.player, false);
        return;
      }

      // Run fixed-step simulation while playing or during post-explosion settle
      this.accumulator += dt;
      while (this.accumulator >= this.fixedDt) {
        this._fixedUpdate(this.fixedDt);
        this.accumulator -= this.fixedDt;
      }

      this.audio.updateContinuous(this.world.player, this.state === 'PLAYING');

      // Smooth camera follows player (or explosion focus if destroyed)
      const camTarget = this.world.player.alive
        ? this.world.player.body
        : { x: this.world.player.body.x, y: this.world.player.body.y, vx: 0, vy: 0 };
      this.camera.update(dt, camTarget);
      this.hud.update(this.world, this.camera);
    }

    _fixedUpdate(dt) {
      const player = this.world.player;
      const enemy = this.world.enemy;

      if (this.state === 'PLAYING') {
        this.matchStats.duration += dt;
        this._applyPlayerInputs(player);
        this.world.enemyAI.update(dt, player, this.world.projectiles);
      } else {
        // End-of-match coasting after destruction
        player.controls.thrust = 0;
        player.controls.turn = 0;
        player.controls.boost = false;
        player.controls.shield = false;
        player.controls.fire = false;
      }

      // Update ships (force-based physics, unified reactor, weapons)
      for (let i = 0; i < this.world.ships.length; i++) {
        this.world.ships[i].update(
          dt,
          this.world.projectiles,
          this.effects,
          this.world.gravitySources,
          this.audio,
          this.camera
        );
      }

      // Auto-disengage Q toggle if shield runs out of energy or enters overload lockout
      if (this.playerShieldToggled && (!player.shieldActive || player.shieldOverloadTimer > 0)) {
        this.playerShieldToggled = false;
      }

      // Ship-to-ship physical momentum collision
      if (player.alive && enemy.alive) {
        const col = HB.Physics.resolveCircleCollision(player.body, enemy.body, 0.5);
        if (col && col.impactSpeed > 40) {
          this.effects.spawnHitBurst(col.x, col.y, Math.random() * HB.Math.TWO_PI, '#dce8f5', 8, 22);
          this.camera.addShake(HB.Math.clamp(col.impactSpeed / 550, 0.1, 0.35));
          this.audio.playShipCollision(col.impactSpeed, col.x, col.y, this.camera);
        }
      }

      // Update projectiles & resolve directional hits
      this._updateProjectiles(dt);

      // Also sync toggle off if a projectile hit caused a shield break
      if (this.playerShieldToggled && (!player.shieldActive || player.shieldOverloadTimer > 0)) {
        this.playerShieldToggled = false;
      }

      // Update particles, rings, floating callouts
      this.effects.update(dt);

      // Check match conclusion with brief dramatic pause so player sees the explosion
      if (this.state === 'PLAYING') {
        if (!enemy.alive || !player.alive) {
          this.endDelayTimer += dt;
          if (this.endDelayTimer >= 0.85) {
            this.state = enemy.alive ? 'DEFEAT' : 'VICTORY';
            this.audio.playMatchResult(this.state === 'VICTORY');
            this.hud.setScreenState(this.state, this.matchStats);
          }
        }
      }
    }

    _applyPlayerInputs(player) {
      if (!player.alive) return;

      let thrust = 0;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) thrust += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) thrust -= 1;

      let turn = 0;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) turn -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) turn += 1;

      player.controls.thrust = thrust;
      player.controls.turn = turn;
      player.controls.boost = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
      player.controls.shield = this.playerShieldToggled;
      player.controls.fire = this.keys.has('Space') || this.mouseLeftDown;
    }

    _updateProjectiles(dt) {
      const projectiles = this.world.projectiles;
      const ships = this.world.ships;

      for (let i = projectiles.length - 1; i >= 0; i--) {
        const p = projectiles[i];
        p.update(dt, this.effects, this.world.gravitySources);

        if (!p.alive) {
          // Rockets fizzle with a tiny puff at max range
          if (p.weapon.splashRadius > 0) {
            this.effects.spawnRing(p.x, p.y, 4, p.weapon.splashRadius * 0.6, p.weapon.color, 0.22, 1.5);
          }
          projectiles.splice(i, 1);
          continue;
        }

        // Check direct / shield hit against opposing ships
        for (let sIdx = 0; sIdx < ships.length; sIdx++) {
          const target = ships[sIdx];
          if (p.checkHitShip(target)) {
            this._resolveProjectileHit(p, target);
            p.alive = false;
            projectiles.splice(i, 1);
            break;
          }
        }
      }
    }

    _resolveProjectileHit(projectile, target) {
      const w = projectile.weapon;
      const spd = Math.max(1, Math.hypot(projectile.vx, projectile.vy));
      const dirX = projectile.vx / spd;
      const dirY = projectile.vy / spd;

      const result = target.applyHit({
        x: projectile.x,
        y: projectile.y,
        damage: w.damage,
        weapon: w,
        impulseX: dirX * (w.impactImpulse || 0),
        impulseY: dirY * (w.impactImpulse || 0)
      });

      if (!result) return;

      const sparkNormal = projectile.angle + Math.PI;

      // Record match telemetry
      if (projectile.owner && projectile.owner.isPlayer) {
        this.matchStats.playerDamageDealt += result.hullDamage;
        if (!result.blocked && (result.arc === 'SIDE' || result.arc === 'REAR')) {
          this.matchStats.playerFlankHits += 1;
        }
      }
      if (target.isPlayer && result.damageBlocked > 0) {
        this.matchStats.playerDamageBlocked += result.damageBlocked;
      }

      // Visual & Audio feedback tailored to directional hit outcome
      if (result.blocked) {
        this.effects.spawnHitBurst(
          result.x,
          result.y,
          sparkNormal,
          target.colors.shield,
          10,
          w.splashRadius > 0 ? 34 : 20
        );
        this.effects.spawnCallout(result.x, result.y, 'SHIELD', '#7be0ff', 0.92);
        this.audio.playShieldBlock(target.def.scale, result.x, result.y, this.camera);
        if (target.isPlayer) {
          this.camera.addShake(0.14);
        }
      } else if (result.shieldBreak) {
        this.effects.spawnHitBurst(result.x, result.y, sparkNormal, '#ef5350', 18, 46);
        this.effects.spawnCallout(result.x, result.y, 'SHIELD BREAK!', '#ff6b6b', 1.15);
        this.audio.playShieldBreak(target.def.scale, result.x, result.y, this.camera);
        this.camera.addShake(0.42);
      } else {
        const isRear = result.arc === 'REAR';
        const isSide = result.arc === 'SIDE';
        const hitColor = isRear ? '#ff7043' : isSide ? '#f4b942' : w.color;
        const burstCount = isRear ? 18 : isSide ? 14 : 10;
        const ringR = w.splashRadius > 0 ? w.splashRadius : isRear ? 32 : 20;

        this.effects.spawnHitBurst(result.x, result.y, sparkNormal, hitColor, burstCount, ringR);
        this.audio.playHullHit(result.arc, w, target.def.scale, result.x, result.y, this.camera);

        if (isRear) {
          this.effects.spawnCallout(result.x, result.y, `REAR -${result.hullDamage}`, '#ff7043', 1.15);
        } else if (isSide) {
          this.effects.spawnCallout(result.x, result.y, `FLANK -${result.hullDamage}`, '#f4b942', 1.05);
        } else {
          this.effects.spawnCallout(result.x, result.y, `-${result.hullDamage}`, '#dce8f5', 0.92);
        }

        const shakeAmt = target.isPlayer
          ? isRear
            ? 0.38
            : 0.24
          : isRear
            ? 0.22
            : 0.12;
        this.camera.addShake(shakeAmt);
      }

      // Ship destruction explosion
      if (result.killed) {
        this.effects.spawnShipExplosion(target.body.x, target.body.y, target.colors.trim);
        this.audio.playExplosion(target.def.scale, target.body.x, target.body.y, this.camera);
        this.camera.addShake(0.75);
      }
    }

    _handleResize() {
      this.renderer.resize();
      this.camera.setViewport(this.renderer.width, this.renderer.height);
    }

    _bindEvents() {
      window.addEventListener('resize', () => this._handleResize());

      window.addEventListener('keydown', (e) => {
        this.audio.unlock();

        // Prevent browser scrolling on gameplay keys
        if (
          e.code === 'Space' ||
          e.code === 'ArrowUp' ||
          e.code === 'ArrowDown' ||
          e.code === 'ArrowLeft' ||
          e.code === 'ArrowRight'
        ) {
          e.preventDefault();
        }

        if (e.code === 'KeyM') {
          this.toggleAudioMute();
          return;
        }

        if (this.state === 'TITLE' && (e.code === 'Enter' || e.code === 'Space')) {
          this.startNewMatch();
          return;
        }

        if ((this.state === 'VICTORY' || this.state === 'DEFEAT') && (e.code === 'Enter' || e.code === 'Space')) {
          this.startNewMatch();
          return;
        }

        if (e.code === 'KeyP' || e.code === 'Escape') {
          if (this.state === 'PLAYING' || this.state === 'PAUSED') {
            this.togglePause();
          }
          return;
        }

        if (this.state !== 'PLAYING') return;

        this.keys.add(e.code);

        if (e.code === 'KeyQ' && !e.repeat) {
          const p = this.world.player;
          if (this.playerShieldToggled) {
            this.playerShieldToggled = false;
          } else if (
            p &&
            p.alive &&
            p.shieldOverloadTimer <= 0 &&
            p.energy >= p.def.shieldMinActivateEnergy
          ) {
            this.playerShieldToggled = true;
          }
          return;
        }

        // Modular weapon selection hotkeys (1, 2, ... and F to cycle)
        if (e.code === 'Digit1') {
          if (this.world.player.activeWeaponIndex !== 0) {
            this.world.player.selectWeapon(0);
            this.audio.playWeaponSwitch();
          }
        } else if (e.code === 'Digit2') {
          if (this.world.player.activeWeaponIndex !== 1) {
            this.world.player.selectWeapon(1);
            this.audio.playWeaponSwitch();
          }
        } else if (e.code === 'KeyF') {
          this.world.player.cycleWeapon();
          this.audio.playWeaponSwitch();
        } else if (e.code === 'Digit0') {
          this.camera.resetZoom();
        }
      });

      window.addEventListener('keyup', (e) => {
        this.keys.delete(e.code);
      });

      window.addEventListener('blur', () => {
        this.keys.clear();
        this.mouseLeftDown = false;
      });

      // Mouse wheel smooth camera zoom (works during combat to test massive scale!)
      this.canvas.addEventListener(
        'wheel',
        (e) => {
          e.preventDefault();
          this.camera.adjustZoom(e.deltaY);
        },
        { passive: false }
      );

      // Left-click fire, Right-click quick weapon cycle, Middle-click reset zoom
      this.canvas.addEventListener('mousedown', (e) => {
        this.audio.unlock();
        if (this.state !== 'PLAYING') return;
        if (e.button === 0) {
          this.mouseLeftDown = true;
        } else if (e.button === 2) {
          this.world.player.cycleWeapon();
          this.audio.playWeaponSwitch();
        } else if (e.button === 1) {
          e.preventDefault();
          this.camera.resetZoom();
        }
      });

      window.addEventListener('mouseup', (e) => {
        if (e.button === 0) {
          this.mouseLeftDown = false;
        }
      });

      this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

      // UI overlay buttons
      const btnStart = document.getElementById('btn-start-match');
      const btnResume = document.getElementById('btn-resume-match');
      const btnPauseRestart = document.getElementById('btn-pause-restart');
      const btnRestart = document.getElementById('btn-restart-match');

      if (btnStart) btnStart.addEventListener('click', () => this.startNewMatch());
      if (btnResume) btnResume.addEventListener('click', () => this.togglePause());
      if (btnPauseRestart) btnPauseRestart.addEventListener('click', () => this.startNewMatch());
      if (btnRestart) btnRestart.addEventListener('click', () => this.startNewMatch());
      if (this.btnToggleAudio) {
        this.btnToggleAudio.addEventListener('click', (e) => {
          e.stopPropagation();
          this.toggleAudioMute();
        });
      }
    }
  }

  HB.Game = Game;
})(window);
