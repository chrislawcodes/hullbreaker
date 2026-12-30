(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  if (!HB.Game) return;

  const mixinMethods = {
    /** Spawn Aravel Union 3rd-Team Orbital Defense Platform + short-range Frontier Patrol */
    _spawnUnionDetachment(maxScale) {
      const uFac = HB.Factions ? HB.Factions.getFaction('union') : null;
      const uCols = (uFac && uFac.colors) || {};
      const unionColors = {
        hull: '#d1fae5',
        trim: uCols.accent || '#34d399',
        engine: uCols.engine || '#4ade80',
        boost: uCols.boost || '#bef264',
        shield: uCols.shield || '#34d399'
      };
      // Place Union Defense Platform cleanly on a distant flank (>=2,600m clear of main fleets & freighters)
      let platX = 0;
      let platY = this.arenaMode === 'planet' ? -2650 : -2550;
      const minUnionClear = 2600;
      const convoyWps = (this.world.convoy && this.world.convoy.waypoints) || [];
      for (let pass = 0; pass < 4; pass++) {
        let pushed = false;
        for (let s = 0; s < this.world.ships.length; s++) {
          const sh = this.world.ships[s];
          if (!sh || !sh.body || sh.isOrbitalBase) continue;
          const d = HB.Math.dist(platX, platY, sh.body.x, sh.body.y);
          if (d < minUnionClear) {
            const ang = d > 1 ? Math.atan2(platY - sh.body.y, platX - sh.body.x) : -Math.PI * 0.5;
            platX = Math.round(sh.body.x + Math.cos(ang) * (minUnionClear + 200));
            platY = Math.round(sh.body.y + Math.sin(ang) * (minUnionClear + 200));
            pushed = true;
          }
        }
        for (let w = 0; w < convoyWps.length; w++) {
          const d = HB.Math.dist(platX, platY, convoyWps[w].x, convoyWps[w].y);
          if (d < 2200) {
            const ang = d > 1 ? Math.atan2(platY - convoyWps[w].y, platX - convoyWps[w].x) : -Math.PI * 0.5;
            platX = Math.round(convoyWps[w].x + Math.cos(ang) * 2400);
            platY = Math.round(convoyWps[w].y + Math.sin(ang) * 2400);
            pushed = true;
          }
        }
        if (!pushed) break;
      }
      const baseDefId = 'orbital_bastion_mk1';
      const platform = new HB.Ship({
        id: 'union_platform',
        name: 'UNION DEFENSE PLATFORM',
        team: 'union',
        factionId: 'union',
        diplomacy: this.world.diplomacy,
        isPlayer: false,
        shipDefId: baseDefId,
        autoSafetyFloor: 0.1,
        x: platX,
        y: platY,
        angle: Math.PI * 0.5,
        colors: unionColors
      });
      platform.isOrbitalBase = true;
      this.world.ships.push(platform);
      if (HB.StationAI) this.world.ais.push(new HB.StationAI(platform));
      this.world.unionPlatform = platform;

      const uLoadouts = (uFac && uFac.defaultLoadouts) || {};
      const uSubs = (uFac && uFac.defaultSubsystems) || {
        reactor: 'balanced',
        engine: 'balanced',
        shield: 'standard',
        armor: 'standard'
      };

      // 2 Frontier Militia Dart Fighters orbiting the Defense Platform
      const fSlots = [
        { x: platX - 280, y: platY + 110, ang: 0.4 },
        { x: platX + 280, y: platY + 110, ang: Math.PI - 0.4 }
      ];
      for (let i = 0; i < fSlots.length; i++) {
        const st = fSlots[i];
        const uFight = new HB.Ship({
          id: `union_dart_${i + 1}`,
          name: `MILITIA DART-0${i + 1}`,
          team: 'union',
          factionId: 'union',
          diplomacy: this.world.diplomacy,
          isPlayer: false,
          shipDefId: 'fighter_mk1',
          weaponLoadout: (uLoadouts.fighter_mk1 || ['autocannon', 'assault_rockets']).slice(),
          subsystems: Object.assign({}, uSubs),
          x: st.x,
          y: st.y,
          angle: st.ang,
          colors: unionColors
        });
        this.world.ships.push(uFight);
        this.world.ais.push(this._createAI(uFight));
      }

      // 1 Hearth Picket Corvette (or Dusk Gun-Barge Frigate only in Frigate-scale Act 3 / capital skirmishes)
      const isPlayerFrigate = this.playerShipClass === 'frigate_mk1';
      const escortHull = maxScale >= 6 && (!this.campaignActive || isPlayerFrigate) ? 'frigate_mk1' : 'corvette_mk1';
      const rawMountMap = uLoadouts[escortHull] || null;
      const mountConfigs = {};
      if (rawMountMap) {
        const ks = Object.keys(rawMountMap);
        for (let i = 0; i < ks.length; i++) {
          mountConfigs[ks[i]] = {
            weaponId: rawMountMap[ks[i]].weapon,
            group: rawMountMap[ks[i]].group
          };
        }
      }
      const uEscort = new HB.Ship({
        id: 'union_picket_1',
        name: escortHull === 'frigate_mk1' ? 'DUSK GUN-BARGE' : 'HEARTH PICKET-01',
        team: 'union',
        factionId: 'union',
        diplomacy: this.world.diplomacy,
        isPlayer: false,
        shipDefId: escortHull,
        mountConfigs: Object.keys(mountConfigs).length > 0 ? mountConfigs : undefined,
        autoSafetyFloor: 0.25,
        subsystems: Object.assign({}, uSubs),
        x: platX,
        y: platY + (escortHull === 'frigate_mk1' ? 340 : 280),
        angle: Math.PI * 0.5,
        colors: unionColors
      });
      this.world.ships.push(uEscort);
      this.world.ais.push(this._createAI(uEscort));
    },

    /** Immediately flip Aravel Union hostility if either outside power fires upon Union ships or platforms */
    _notifyUnionProvocation(attacker, target) {
      if (!attacker || !target || target.team !== 'union' || attacker.team === 'union') return;
      const dip = this.world.diplomacy;
      if (!dip) return;
      if (attacker.team === 'player' && !dip.unionHostileToPlayer) {
        dip.unionHostileToPlayer = true;
        dip.unionWarnPlayer = false;
        this.effects.spawnCallout(target.body.x, target.body.y - 36, 'ARAVEL UNION PROVOKED!', '#fb923c', 1.25);
        if (this.audio && typeof this.audio.playUiBlip === 'function') {
          this.audio.playUiBlip(0.72);
        }
      } else if (attacker.team === 'enemy' && !dip.unionHostileToEnemy) {
        dip.unionHostileToEnemy = true;
        dip.unionWarnEnemy = false;
        this.effects.spawnCallout(target.body.x, target.body.y - 36, 'UNION ENGAGING HOSTILES!', '#6ee7b7', 1.15);
      }
    },

    /** Evaluate Aravel Union territorial perimeter encroachment each tick */
    _updateUnionDiplomacy(dt) {
      const plat = this.world.unionPlatform;
      const dip = this.world.diplomacy;
      if (!plat || !plat.alive || !dip) return;
      const perimR = dip.unionPerimeterRadius || 460;
      let playerInside = false;
      let enemyInside = false;

      for (let i = 0; i < this.world.ships.length; i++) {
        const sh = this.world.ships[i];
        if (!sh || !sh.alive || sh.team === 'union' || sh.isFreighter) continue;
        const d = HB.Math.dist(sh.body.x, sh.body.y, plat.body.x, plat.body.y);
        if (d < perimR) {
          if (sh.team === 'player') playerInside = true;
          else if (sh.team === 'enemy') enemyInside = true;
        }
      }

      if (!dip.unionHostileToPlayer) {
        dip.unionWarnPlayer = playerInside;
        if (playerInside) {
          dip.playerPerimeterTimer = (dip.playerPerimeterTimer || 0) + dt;
          if (dip.playerPerimeterTimer >= 3.5) {
            dip.unionHostileToPlayer = true;
            dip.unionWarnPlayer = false;
            this.effects.spawnCallout(plat.body.x, plat.body.y - 44, 'UNION PERIMETER BREACHED!', '#f97316', 1.25);
          }
        } else {
          dip.playerPerimeterTimer = Math.max(0, (dip.playerPerimeterTimer || 0) - dt * 1.5);
        }
      }

      if (!dip.unionHostileToEnemy) {
        dip.unionWarnEnemy = enemyInside;
        if (enemyInside) {
          dip.enemyPerimeterTimer = (dip.enemyPerimeterTimer || 0) + dt;
          if (dip.enemyPerimeterTimer >= 3.5) {
            dip.unionHostileToEnemy = true;
            dip.unionWarnEnemy = false;
            this.effects.spawnCallout(plat.body.x, plat.body.y - 44, 'UNION DEFENDING TERRITORY!', '#6ee7b7', 1.15);
          }
        } else {
          dip.enemyPerimeterTimer = Math.max(0, (dip.enemyPerimeterTimer || 0) - dt * 1.5);
        }
      }
    },

    _getLivingHostiles() {
      const playerTeam = this.world.player ? this.world.player.team : 'player';
      const hostiles = [];
      for (let i = 0; i < this.world.ships.length; i++) {
        const sh = this.world.ships[i];
        if (
          HB.Targeting.isTargetable(playerTeam, sh, this.world.diplomacy, {
            rawTeamOnly: true,
            requireDetected: true,
            checkCloak: true,
            skipNeutralBases: false
          }) &&
          sh.detectedByPlayer !== false
        ) {
          hostiles.push(sh);
        }
      }
      hostiles.sort((a, b) => String(a.id || '').localeCompare(String(b.id || '')));
      return hostiles;
    },

    setLockedTarget(ship, options) {
      const opts = options || {};
      const playerTeam = this.world.player ? this.world.player.team : 'player';
      if (
        HB.Targeting.isTargetable(playerTeam, ship, this.world.diplomacy, {
          rawTeamOnly: true,
          checkCloak: true,
          skipNeutralBases: false
        }) &&
        ship.detectedByPlayer !== false
      ) {
        this.lockedTargetId = ship.id;
      } else {
        this.lockedTargetId = null;
      }
      this._syncPrimaryEnemyRef();
      if (!opts.silent && this.world.lockedTarget) {
        this.audio.unlock();
        if (typeof this.audio.playUiBlip === 'function') {
          this.audio.playUiBlip(1.16);
        } else {
          this.audio.playWeaponSwitch();
        }
      }
      if (this.hud && this.world.player) {
        this.hud.update(this.world, this.camera);
      }
      return this.world.lockedTarget;
    },

    cycleLockedTarget(reverse) {
      const hostiles = this._getLivingHostiles();
      if (hostiles.length === 0) {
        this.lockedTargetId = null;
        this._syncPrimaryEnemyRef();
        return null;
      }
      let currIdx = -1;
      for (let i = 0; i < hostiles.length; i++) {
        if (hostiles[i].id === this.lockedTargetId) {
          currIdx = i;
          break;
        }
      }
      const step = reverse ? -1 : 1;
      const nextIdx = currIdx === -1 ? 0 : (currIdx + step + hostiles.length) % hostiles.length;
      return this.setLockedTarget(hostiles[nextIdx]);
    },

    lockHostileNearestPoint(worldX, worldY, maxPickDist) {
      const hit = HB.Targeting.findNearest(worldX, worldY, this._getLivingHostiles());
      if (!hit) return null;
      const best = hit.ship;
      if (typeof maxPickDist === 'number') {
        const effectivePickR = Math.max(maxPickDist, (best.body.radius || 22) * 1.65);
        if (hit.dist > effectivePickR) return null;
      }
      return this.setLockedTarget(best);
    },

    lockHostileNearestCursor(maxPickDist) {
      let wx = this.world.player ? this.world.player.body.x : 0;
      let wy = this.world.player ? this.world.player.body.y : 0;
      if (this.mouseScreenX !== null && this.mouseScreenY !== null) {
        const pt = this.camera.screenToWorld(this.mouseScreenX, this.mouseScreenY);
        wx = pt.x;
        wy = pt.y;
      }
      return this.lockHostileNearestPoint(wx, wy, maxPickDist);
    },

    _syncPrimaryEnemyRef() {
      const player = this.world.player;
      const playerTeam = player ? player.team : 'player';
      let lockedAlive = null;
      let nearestEnemyAlive = null;
      let nearestEnemyDist = Infinity;
      let nearestAnyAlive = null;
      let nearestAnyDist = Infinity;
      let anyHostile = null;

      for (let i = 0; i < this.world.ships.length; i++) {
        const sh = this.world.ships[i];
        if (!sh || sh.team === playerTeam) continue;
        const isNeutralUnion =
          sh.team === 'union' && !(this.world.diplomacy && this.world.diplomacy.unionHostileToPlayer);
        const isNeutralBase = HB.Targeting.isNonCombatOrbitalBase(sh, false) || isNeutralUnion;
        if (!isNeutralBase) anyHostile = anyHostile || sh;
        if (
          !sh.alive ||
          sh.detectedByPlayer === false ||
          (typeof sh.isCloakedFrom === 'function' && sh.isCloakedFrom(playerTeam))
        ) {
          continue;
        }
        if (this.lockedTargetId && sh.id === this.lockedTargetId) {
          lockedAlive = sh;
        }
        const d = player
          ? HB.Math.dist(player.body.x, player.body.y, sh.body.x, sh.body.y)
          : 0;
        if (!isNeutralBase && d < nearestEnemyDist) {
          nearestEnemyDist = d;
          nearestEnemyAlive = sh;
        }
        if (d < nearestAnyDist) {
          nearestAnyDist = d;
          nearestAnyAlive = sh;
        }
      }

      const activeTarget = lockedAlive || nearestEnemyAlive || (!anyHostile ? nearestAnyAlive : null) || null;
      this.lockedTargetId = activeTarget ? activeTarget.id : null;
      this.world.lockedTarget = activeTarget;
      this.world.enemy = activeTarget || anyHostile;
      this.world.enemyAI = null;
      if (this.world.enemy) {
        for (let i = 0; i < this.world.ais.length; i++) {
          if (this.world.ais[i].ship === this.world.enemy) {
            this.world.enemyAI = this.world.ais[i];
            break;
          }
        }
      }
    },

    _findNearestHostileFor(ship) {
      const hit = HB.Targeting.findNearest(
        ship.body.x,
        ship.body.y,
        this.world.ships,
        (cand) => HB.Targeting.isTargetable(ship.team, cand, this.world.diplomacy)
      );
      return hit ? hit.ship : null;
    },

    /** Resolve player homing target: cursor-near hostile -> [TAB] locked target -> nearest hostile */
    _resolvePlayerHomingTarget(player) {
      if (!player || !player.alive) return null;
      const isValidHostile = (cand) =>
        HB.Targeting.isTargetable(player.team, cand, this.world.diplomacy);

      const hasCursor =
        player.controls &&
        typeof player.controls.aimWorldX === 'number' &&
        typeof player.controls.aimWorldY === 'number' &&
        isFinite(player.controls.aimWorldX) &&
        isFinite(player.controls.aimWorldY);

      if (hasCursor) {
        const cursorHit = HB.Targeting.findNearest(
          player.controls.aimWorldX,
          player.controls.aimWorldY,
          this.world.ships,
          isValidHostile,
          { maxRange: 260, subtractRadius: true }
        );
        if (cursorHit) return cursorHit.ship;
      }

      if (this.world.lockedTarget && isValidHostile(this.world.lockedTarget)) {
        return this.world.lockedTarget;
      }

      return this._findNearestHostileFor(player);
    },

    /** Star-Trek style one-shot bridge alerts when player warship shields cross 50%, 25%, or SHIELDS DOWN */
    _updatePlayerShieldAlerts(player) {
      if (!player || !player.alive || (player.def && player.def.hasShield === false)) return;

      if (player.hasQuadShields && player.shields) {
        const s = player.shields;
        const quads = [
          { key: 'front', label: 'FORE' },
          { key: 'left', label: 'PORT' },
          { key: 'right', label: 'STBD' },
          { key: 'rear', label: 'AFT' }
        ];
        for (let i = 0; i < quads.length; i++) {
          const q = quads[i];
          const k = q.key;
          const pct = player.getQuadShieldRatio(k);
          const isDown = (s.downTimers[k] || 0) > 0;
          let st = s.warnState[k] || 0;

          // Hysteresis reset once quadrant recovers cleanly
          if (!isDown && pct >= 0.65) {
            s.warnState[k] = 0;
            continue;
          } else if (!isDown && pct >= 0.35 && st >= 2) {
            s.warnState[k] = 1;
            continue;
          } else if (!isDown && pct > 0 && st >= 3) {
            s.warnState[k] = 2;
            continue;
          }

          if (isDown && st < 3) {
            s.warnState[k] = 3;
            if (this.hud && typeof this.hud.showCombatRadioToast === 'function') {
              this.hud.showCombatRadioToast(
                {
                  speaker: 'TACTICAL',
                  role: 'SHIELDS',
                  color: '#ff5a5f',
                  text: `${q.label} shields down! Rotate fresh facing (${s.downTimers[k].toFixed(1)}s).`
                },
                3.0
              );
            }
          } else if (!isDown && pct <= 0.25 && pct > 0 && st < 2) {
            s.warnState[k] = 2;
            if (this.effects) {
              this.effects.spawnCallout(
                player.body.x,
                player.body.y - player.body.radius - 16,
                `${q.label} SHIELDS CRITICAL!`,
                '#ff5a5f',
                1.1
              );
            }
            if (this.audio && typeof this.audio.playShieldWarning === 'function') {
              this.audio.playShieldWarning(25);
            }
            if (this.hud && typeof this.hud.showCombatRadioToast === 'function') {
              this.hud.showCombatRadioToast(
                {
                  speaker: 'TACTICAL',
                  role: 'SHIELDS',
                  color: '#ff5a5f',
                  text: `${q.label} shields critical (${Math.round(pct * 100)}%) — angle fresh quadrant!`
                },
                2.6
              );
            }
          } else if (!isDown && pct <= 0.50 && pct > 0.25 && st < 1) {
            s.warnState[k] = 1;
            if (this.effects) {
              this.effects.spawnCallout(
                player.body.x,
                player.body.y - player.body.radius - 16,
                `${q.label} SHIELDS AT 50%!`,
                '#fbbf24',
                1.0
              );
            }
            if (this.audio && typeof this.audio.playShieldWarning === 'function') {
              this.audio.playShieldWarning(50);
            }
          }
        }
        this._updatePlayerSystemAlerts(player);
        return;
      }

      const pct = HB.Math.clamp(player.energy / Math.max(1, player.maxEnergy), 0, 1);
      const isDown = (player.shieldRebootTimer || 0) > 0;

      if (pct >= 0.65) player._shieldWarn50 = false;
      if (pct >= 0.35) player._shieldWarn25 = false;
      if (!isDown && player.shieldActive) player._shieldWarnDown = false;

      if (isDown && !player._shieldWarnDown) {
        player._shieldWarnDown = true;
        player._shieldWarn50 = true;
        player._shieldWarn25 = true;
        if (this.hud && typeof this.hud.showCombatRadioToast === 'function') {
          this.hud.showCombatRadioToast(
            {
              speaker: 'TACTICAL',
              role: 'SHIELDS',
              color: '#ff5a5f',
              text: `Shields down! Rebooting capacitors (${player.shieldRebootTimer.toFixed(1)}s).`
            },
            3.2
          );
        }
      } else if (!isDown && pct <= 0.25 && pct > 0 && !player._shieldWarn25) {
        player._shieldWarn25 = true;
        player._shieldWarn50 = true;
        if (this.effects) {
          this.effects.spawnCallout(player.body.x, player.body.y - player.body.radius - 16, 'SHIELDS CRITICAL!', '#ff5a5f', 1.15);
        }
        if (this.audio && typeof this.audio.playShieldWarning === 'function') {
          this.audio.playShieldWarning(25);
        }
      } else if (!isDown && pct <= 0.50 && pct > 0.25 && !player._shieldWarn50) {
        player._shieldWarn50 = true;
        if (this.effects) {
          this.effects.spawnCallout(player.body.x, player.body.y - player.body.radius - 16, 'SHIELDS AT 50%!', '#fbbf24', 1.05);
        }
        if (this.audio && typeof this.audio.playShieldWarning === 'function') {
          this.audio.playShieldWarning(50);
        }
      }
      this._updatePlayerSystemAlerts(player);
    },

    /** One-shot SFB Damage Control bridge alerts for Core Strain onset and repaired mounts/engines */
    _updatePlayerSystemAlerts(player) {
      if (!player || !player.alive || !player.hasDirectionalArmor) return;

      // 1. Core Strain (<30% hull: -20% shield/reactor recharge)
      if (player.coreStrain && !player._coreStrainWarned) {
        player._coreStrainWarned = true;
        player.sysHitFlashTimer = Math.max(player.sysHitFlashTimer || 0, 0.9);
        if (this.effects) {
          this.effects.spawnCallout(
            player.body.x,
            player.body.y - player.body.radius - 20,
            'CORE STRAIN -20% REGEN!',
            '#fb923c',
            1.12
          );
        }
        if (this.audio && typeof this.audio.playSystemOffline === 'function') {
          this.audio.playSystemOffline('core', true, player.body.x, player.body.y, this.camera);
        }
        if (this.hud && typeof this.hud.showCombatRadioToast === 'function') {
          this.hud.showCombatRadioToast(
            {
              speaker: 'DAMAGE CTRL',
              role: 'REACTOR',
              color: '#fb923c',
              text: 'Hull critical — Core Strain (-20% shield recharge)!'
            },
            3.2
          );
        }
      } else if (!player.coreStrain && player._coreStrainWarned) {
        player._coreStrainWarned = false;
      }

      // 2. Repaired mounts coming back online
      const weapons = Array.isArray(player.weapons) ? player.weapons : [];
      if (!player._prevMountOffline) {
        player._prevMountOffline = weapons.map((sl) => Boolean(sl && sl.offline));
      }
      for (let i = 0; i < weapons.length; i++) {
        const sl = weapons[i];
        const curOff = Boolean(sl && sl.offline);
        const prevOff = Boolean(player._prevMountOffline[i]);
        if (prevOff && !curOff && sl && sl.mount) {
          if (this.audio && typeof this.audio.playSystemRestored === 'function') {
            this.audio.playSystemRestored(true);
          }
          if (this.hud && typeof this.hud.showCombatRadioToast === 'function') {
            this.hud.showCombatRadioToast(
              {
                speaker: 'DAMAGE CTRL',
                role: 'ONLINE',
                color: '#52e5b7',
                text: `${sl.mount.label} repaired and back online.`
              },
              2.6
            );
          }
        }
        player._prevMountOffline[i] = curOff;
      }

      // 3. Aft engines fully restored after sustaining damage
      const engDmg = player.engineDamage || 0;
      if (engDmg >= 0.15) {
        player._hadEngineDamage = true;
      } else if (player._hadEngineDamage && engDmg <= 0.01) {
        player._hadEngineDamage = false;
        if (this.audio && typeof this.audio.playSystemRestored === 'function') {
          this.audio.playSystemRestored(true);
        }
        if (this.hud && typeof this.hud.showCombatRadioToast === 'function') {
          this.hud.showCombatRadioToast(
            {
              speaker: 'DAMAGE CTRL',
              role: 'ENGINES',
              color: '#52e5b7',
              text: 'Aft engines restored to full thrust.'
            },
            2.6
          );
        }
      }
    },

    _hasAlliedCombatShips() {
      const player = this.world.player;
      if (!player) return false;
      for (let i = 0; i < this.world.ships.length; i++) {
        const sh = this.world.ships[i];
        if (
          sh &&
          sh.alive &&
          !sh.isPlayer &&
          !sh.isFreighter &&
          !sh.isOrbitalBase &&
          sh.team === player.team
        ) {
          return true;
        }
      }
      return false;
    },

    toggleTacticalArcs() {
      this.showTacticalArcs = !this.showTacticalArcs;
      this.world.showTacticalArcs = this.showTacticalArcs;
      this.audio.unlock();
      if (typeof this.audio.playUiBlip === 'function') {
        this.audio.playUiBlip(this.showTacticalArcs ? 1.15 : 0.86);
      } else {
        this.audio.playWeaponSwitch();
      }
      if (this.hud && this.world.player) {
        this.hud.update(this.world, this.camera);
      }
    },

    toggleControlsBar() {
      this.showControlsBar = !this.showControlsBar;
      this.world.showControlsBar = this.showControlsBar;
      this.audio.unlock();
      if (typeof this.audio.playUiBlip === 'function') {
        this.audio.playUiBlip(this.showControlsBar ? 1.08 : 0.84);
      } else {
        this.audio.playWeaponSwitch();
      }
      if (this.hud && typeof this.hud.setControlsBarVisible === 'function') {
        this.hud.setControlsBarVisible(this.showControlsBar);
      }
    },

    _computeFleetSurvivorsSummary() {
      if (this.world.convoy && this.world.convoy.active) {
        const c = this.world.convoy;
        return `SAFE ${c.freightersSafe}/${c.freightersTotal} · RAID ${c.attackerScore}/${c.freightersTotal}`;
      }
      if (this.world.survival && this.world.survival.active) {
        const sv = this.world.survival;
        const wText = sv.maxWaves ? `${sv.wavesCleared}/${sv.maxWaves}` : `${sv.wavesCleared}`;
        return `WAVES ${wText} · KILLS ${sv.kills}`;
      }
      const ships = this.world.ships || [];
      const playerTeam = (this.world.player && this.world.player.team) || 'player';
      let totalAllies = 0;
      let aliveAllies = 0;
      let totalFoes = 0;
      let aliveFoes = 0;
      for (let i = 0; i < ships.length; i++) {
        const sh = ships[i];
        if (!sh || sh.isFreighter || sh.isOrbitalBase) continue;
        if (sh.team === playerTeam) {
          totalAllies++;
          if (sh.alive) aliveAllies++;
        } else {
          totalFoes++;
          if (sh.alive) aliveFoes++;
        }
      }
      if (this.world.siege && this.world.siege.active) {
        const b = this.world.siege.bastion;
        const bPct = b && b.alive ? `${Math.max(1, Math.round((b.hull / b.maxHull) * 100))}%` : 'LOST';
        return `BASTION ${bPct} · ALLIES ${aliveAllies}/${totalAllies} · FOES ${aliveFoes}/${totalFoes}`;
      }
      return `ALLIES ${aliveAllies}/${totalAllies} · FOES ${aliveFoes}/${totalFoes}`;
    },

    setFleetOrder(order) {
      const normalized =
        order === 'escort' || order === 'follow'
          ? 'escort'
          : order === 'focus'
            ? 'focus'
            : order === 'attack' || order === 'engage'
              ? 'attack'
              : null;
      if (!normalized) return;
      this.world.fleetOrder = normalized;
      if (normalized === 'focus' && (!this.world.lockedTarget || !this.world.lockedTarget.alive)) {
        this._syncPrimaryEnemyRef();
      }
      const hasAllies = this._hasAlliedCombatShips();

      if (hasAllies) {
        this.audio.unlock();
        if (typeof this.audio.playRadioChirp === 'function') {
          this.audio.playRadioChirp(
            normalized === 'escort' ? 'follow' : normalized === 'focus' ? 'focus' : 'engage'
          );
        } else {
          this.audio.playWeaponSwitch();
        }
        const player = this.world.player;
        if (player && player.alive && this.effects) {
          let label = 'FLEET: ATTACK FREELY';
          let col = '#52e5b7';
          if (normalized === 'escort') {
            label = 'FLEET: ESCORT ME';
            col = '#5ce1ff';
          } else if (normalized === 'focus') {
            const tgt = this.world.lockedTarget;
            const tgtLabel = tgt && tgt.alive && tgt.name ? String(tgt.name).toUpperCase() : 'TARGET';
            label = `FLEET: FOCUS ${tgtLabel}`;
            col = '#ffb25c';
          }
          this.effects.spawnCallout(
            player.body.x,
            player.body.y - (player.body.radius + 26),
            label,
            col,
            1.04
          );
        }
      }

      if (this.hud && this.world.player) {
        this.hud.update(this.world, this.camera);
      }
    }
  };

  Object.assign(HB.Game.prototype, mixinMethods);

  function createController(game) {
    return {
      get state() {
        return game.world && game.world.diplomacy;
      },
      get lockedTarget() {
        return game.world && game.world.lockedTarget;
      },
      get fleetOrder() {
        return game.world && game.world.fleetOrder !== undefined
          ? game.world.fleetOrder
          : game.fleetOrder;
      },
      get unionHostileToPlayer() {
        return Boolean(
          game.world && game.world.diplomacy && game.world.diplomacy.unionHostileToPlayer
        );
      },
      isHostile(teamA, teamB) {
        return HB.Targeting && typeof HB.Targeting.isHostileTeam === 'function'
          ? HB.Targeting.isHostileTeam(teamA, teamB, game.world && game.world.diplomacy)
          : Boolean(teamA && teamB && teamA !== teamB);
      },
      notifyProvocation(attacker, target) {
        return game._notifyUnionProvocation(attacker, target);
      },
      update(dt) {
        return game._updateUnionDiplomacy(dt);
      },
      spawnUnionDetachment(maxScale) {
        return game._spawnUnionDetachment(maxScale);
      },
      getLivingHostiles() {
        return game._getLivingHostiles();
      },
      setLockedTarget(ship, options) {
        return game.setLockedTarget(ship, options);
      },
      cycleLockedTarget(reverse) {
        return game.cycleLockedTarget(reverse);
      },
      lockHostileNearestPoint(worldX, worldY, maxPickDist) {
        return game.lockHostileNearestPoint(worldX, worldY, maxPickDist);
      },
      lockHostileNearestCursor(maxPickDist) {
        return game.lockHostileNearestCursor(maxPickDist);
      },
      setFleetOrder(order) {
        return game.setFleetOrder(order);
      }
    };
  }

  HB.GameDiplomacyTargeting = {
    methods: mixinMethods,
    createController
  };
})(window);
