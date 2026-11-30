(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  const ENEMY_LOADOUT_PRESETS = {
    plasma_rockets: ['plasma_cannon', 'dumbfire_rocket'],
    plasma_swarm: ['plasma_cannon', 'swarm_missile'],
    rail_swarm: ['railgun', 'swarm_missile'],
    rail_rockets: ['railgun', 'dumbfire_rocket']
  };

  /**
   * Main Game Controller for Hullbreaker Phase 2 (Weapon Arsenal & Pre-Round Loadouts).
   * Fixed-timestep simulation (1/60s), Pre-Round Loadout Picker, dual-trigger LMB/RMB firing,
   * Q-toggle Front Shield, Two-Stage Rockets, and gunfire interception of Robotech Swarm Missiles.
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

      // Pre-round selected loadouts
      this.selectedPrimary = 'plasma_cannon';
      this.selectedSecondary = 'swarm_missile';
      this.enemyPreset = 'random';

      // World state (gravitySources reserved for Phase 6 planets/moons)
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

      // Input state (dual-trigger LMB Primary + RMB Secondary)
      this.keys = new Set();
      this.mouseLeftDown = false;
      this.mouseRightDown = false;
      this.pendingPrimaryShot = false;
      this.pendingSecondaryShot = false;
      this.playerShieldToggled = false;

      this.hud.initLoadoutPicker(
        this.selectedPrimary,
        this.selectedSecondary,
        this.enemyPreset,
        {
          onPickPrimary: (id) => {
            this.audio.unlock();
            this.selectedPrimary = id;
            this.audio.playWeaponSwitch();
          },
          onPickSecondary: (id) => {
            this.audio.unlock();
            this.selectedSecondary = id;
            this.audio.playWeaponSwitch();
          },
          onPickEnemyPreset: (preset) => {
            this.audio.unlock();
            this.enemyPreset = preset;
            this.audio.playWeaponSwitch();
          }
        }
      );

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
        playerDamageBlocked: 0,
        playerMissilesShotDown: 0
      };
    }

    _resolveEnemyLoadout() {
      if (this.enemyPreset === 'mirror') {
        return [this.selectedPrimary, this.selectedSecondary];
      }
      if (ENEMY_LOADOUT_PRESETS[this.enemyPreset]) {
        return ENEMY_LOADOUT_PRESETS[this.enemyPreset].slice();
      }
      // Random balanced 2-weapon combo (always at least one direct gun + distinct secondary)
      const combos = [
        ['plasma_cannon', 'dumbfire_rocket'],
        ['plasma_cannon', 'swarm_missile'],
        ['plasma_cannon', 'railgun'],
        ['railgun', 'swarm_missile'],
        ['railgun', 'dumbfire_rocket']
      ];
      return combos[Math.floor(Math.random() * combos.length)].slice();
    }

    _initMatchEntities() {
      this.effects.clear();
      this.world.projectiles.length = 0;
      this.world.ships.length = 0;
      this.matchStats = this._createEmptyStats();
      this.endDelayTimer = 0;
      this.playerShieldToggled = false;
      this.mouseLeftDown = false;
      this.mouseRightDown = false;

      const player = new HB.Ship({
        id: 'player_fighter',
        name: 'KESTREL-01',
        team: 'player',
        isPlayer: true,
        shipDefId: 'fighter_mk1',
        weaponLoadout: [this.selectedPrimary, this.selectedSecondary],
        x: -360,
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
        weaponLoadout: this._resolveEnemyLoadout(),
        x: 360,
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
      this.canvas.focus();
    }

    openLoadoutScreen() {
      this.state = 'TITLE';
      this.keys.clear();
      this.mouseLeftDown = false;
      this.mouseRightDown = false;
      this.playerShieldToggled = false;
      this.audio.updateContinuous(this.world.player, false);
      this.hud.setScreenState('TITLE', this.matchStats);
    }

    togglePause() {
      if (this.state === 'PLAYING') {
        this.state = 'PAUSED';
        this.keys.clear();
        this.mouseLeftDown = false;
        this.mouseRightDown = false;
        this.audio.updateContinuous(this.world.player, false);
        this.hud.setScreenState('PAUSED', this.matchStats);
      } else if (this.state === 'PAUSED') {
        this.state = 'PLAYING';
        this.hud.setScreenState('PLAYING', this.matchStats);
        this.canvas.focus();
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
        this.camera.update(dt, { x: 0, y: 0, vx: 0, vy: 0 });
        return;
      }

      if (this.state === 'PAUSED') {
        this.audio.updateContinuous(this.world.player, false);
        return;
      }

      this.accumulator += dt;
      while (this.accumulator >= this.fixedDt) {
        this._fixedUpdate(this.fixedDt);
        this.accumulator -= this.fixedDt;
      }

      this.audio.updateContinuous(this.world.player, this.state === 'PLAYING');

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
        player.controls.thrust = 0;
        player.controls.turn = 0;
        player.controls.boost = false;
        player.controls.shield = false;
        player.controls.firePrimary = false;
        player.controls.fireSecondary = false;
      }

      // Update ships (force-based physics, unified reactor, dual-trigger weapons)
      for (let i = 0; i < this.world.ships.length; i++) {
        const ship = this.world.ships[i];
        const targetShip = ship.team === 'player' ? enemy : player;
        ship.update(
          dt,
          this.world.projectiles,
          this.effects,
          this.world.gravitySources,
          this.audio,
          this.camera,
          targetShip
        );
      }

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

      // Update projectiles, resolve mid-air missile shootdowns & directional ship hits
      this._updateProjectiles(dt);

      if (this.playerShieldToggled && (!player.shieldActive || player.shieldOverloadTimer > 0)) {
        this.playerShieldToggled = false;
      }

      this.effects.update(dt);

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
      player.controls.firePrimary = this.keys.has('Space') || this.mouseLeftDown || this.pendingPrimaryShot;
      player.controls.fireSecondary = this.keys.has('KeyF') || this.mouseRightDown || this.pendingSecondaryShot;
      this.pendingPrimaryShot = false;
      this.pendingSecondaryShot = false;
    }

    _updateProjectiles(dt) {
      const projectiles = this.world.projectiles;
      const ships = this.world.ships;

      // 1. Advance all projectiles
      for (let i = projectiles.length - 1; i >= 0; i--) {
        const p = projectiles[i];
        if (!p.alive) {
          projectiles.splice(i, 1);
          continue;
        }
        p.update(dt, this.effects, this.world.gravitySources, this.audio, this.camera);
        if (!p.alive) {
          if (p.weapon.splashRadius > 0) {
            this.effects.spawnRing(p.x, p.y, 3, p.weapon.splashRadius * 0.55, p.weapon.color, 0.2, 1.4);
          }
          projectiles.splice(i, 1);
        }
      }

      // 2. Active mid-air shootdown of Robotech Swarm Missiles by opposing gunfire!
      for (let i = 0; i < projectiles.length; i++) {
        const shooterProj = projectiles[i];
        if (!shooterProj.alive || shooterProj.isInterceptable()) continue;

        for (let j = 0; j < projectiles.length; j++) {
          const missile = projectiles[j];
          if (!missile.alive || !missile.isInterceptable()) continue;
          if (shooterProj.checkInterceptMissile(missile)) {
            missile.alive = false;
            // Heavy Railgun slugs pierce right through tiny micro-missiles; Plasma bolts stop on intercept
            if (shooterProj.weapon.category !== 'kinetic') {
              shooterProj.alive = false;
            }
            if (shooterProj.owner && shooterProj.owner.isPlayer) {
              this.matchStats.playerMissilesShotDown += 1;
            }
            this.effects.spawnInterceptPop(missile.x, missile.y);
            this.effects.spawnCallout(missile.x, missile.y, 'INTERCEPT', '#52e5b7', 0.92);
            this.audio.playMissileIntercept(missile.x, missile.y, this.camera);
            if (!shooterProj.alive) break;
          }
        }
      }

      // 3. Direct / shield hits against opposing ships
      for (let i = projectiles.length - 1; i >= 0; i--) {
        const p = projectiles[i];
        if (!p.alive) {
          projectiles.splice(i, 1);
          continue;
        }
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

      if (projectile.owner && projectile.owner.isPlayer) {
        this.matchStats.playerDamageDealt += result.hullDamage;
        if (!result.blocked && (result.arc === 'SIDE' || result.arc === 'REAR')) {
          this.matchStats.playerFlankHits += 1;
        }
      }
      if (target.isPlayer && result.damageBlocked > 0) {
        this.matchStats.playerDamageBlocked += result.damageBlocked;
      }

      if (result.blocked) {
        this.effects.spawnHitBurst(
          result.x,
          result.y,
          sparkNormal,
          target.colors.shield,
          10,
          w.splashRadius > 0 ? 32 : 20
        );
        this.effects.spawnCallout(result.x, result.y, 'SHIELD', '#7be0ff', 0.9);
        this.audio.playShieldBlock(target.def.scale, result.x, result.y, this.camera);
        if (target.isPlayer) this.camera.addShake(0.13);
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
        const ringR =
          w.category === 'kinetic'
            ? 38
            : w.splashRadius > 0
              ? w.splashRadius
              : isRear
                ? 32
                : 20;

        this.effects.spawnHitBurst(result.x, result.y, sparkNormal, hitColor, burstCount, ringR);
        this.audio.playHullHit(result.arc, w, target.def.scale, result.x, result.y, this.camera);

        if (isRear) {
          this.effects.spawnCallout(result.x, result.y, `REAR -${result.hullDamage}`, '#ff7043', 1.12);
        } else if (isSide) {
          this.effects.spawnCallout(result.x, result.y, `FLANK -${result.hullDamage}`, '#f4b942', 1.04);
        } else {
          this.effects.spawnCallout(result.x, result.y, `-${result.hullDamage}`, '#dce8f5', 0.9);
        }

        const shakeAmt = target.isPlayer
          ? isRear
            ? 0.36
            : 0.22
          : isRear
            ? 0.2
            : 0.11;
        this.camera.addShake(shakeAmt);
      }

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

        if (this.state === 'TITLE' && e.code === 'Enter') {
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

        if (e.code === 'Digit0') {
          this.camera.resetZoom();
        }
      });

      window.addEventListener('keyup', (e) => {
        this.keys.delete(e.code);
      });

      window.addEventListener('blur', () => {
        this.keys.clear();
        this.mouseLeftDown = false;
        this.mouseRightDown = false;
      });

      this.canvas.addEventListener(
        'wheel',
        (e) => {
          e.preventDefault();
          this.camera.adjustZoom(e.deltaY);
        },
        { passive: false }
      );

      // Dual-trigger mouse controls: LMB = Primary, RMB = Secondary, Middle = Reset Zoom
      this.canvas.addEventListener('mousedown', (e) => {
        this.audio.unlock();
        this.canvas.focus();
        if (this.state !== 'PLAYING') return;
        if (e.button === 0) {
          this.mouseLeftDown = true;
          this.pendingPrimaryShot = true;
        } else if (e.button === 2) {
          e.preventDefault();
          this.mouseRightDown = true;
          this.pendingSecondaryShot = true;
        } else if (e.button === 1) {
          e.preventDefault();
          this.camera.resetZoom();
        }
      });

      window.addEventListener('mouseup', (e) => {
        if (e.button === 0) {
          this.mouseLeftDown = false;
        } else if (e.button === 2) {
          this.mouseRightDown = false;
        }
      });

      window.addEventListener('contextmenu', (e) => {
        if (this.state === 'PLAYING' || e.target === this.canvas) {
          e.preventDefault();
        }
      });

      // UI overlay buttons
      const btnStart = document.getElementById('btn-start-match');
      const btnResume = document.getElementById('btn-resume-match');
      const btnPauseRestart = document.getElementById('btn-pause-restart');
      const btnPauseLoadout = document.getElementById('btn-pause-loadout');
      const btnRestart = document.getElementById('btn-restart-match');
      const btnChangeLoadout = document.getElementById('btn-change-loadout');

      if (btnStart) btnStart.addEventListener('click', () => this.startNewMatch());
      if (btnResume) btnResume.addEventListener('click', () => this.togglePause());
      if (btnPauseRestart) btnPauseRestart.addEventListener('click', () => this.startNewMatch());
      if (btnPauseLoadout) btnPauseLoadout.addEventListener('click', () => this.openLoadoutScreen());
      if (btnRestart) btnRestart.addEventListener('click', () => this.startNewMatch());
      if (btnChangeLoadout) btnChangeLoadout.addEventListener('click', () => this.openLoadoutScreen());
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
