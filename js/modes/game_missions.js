(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  if (!HB.Game) return;

  const {
    ALLY_FLEET_MAX,
    ENEMY_FLEET_MAX,
    getPrimaryEnemyClass,
    normalizeFleetMap,
    normalizeShipClassId
  } = HB.Data;

  const mixinMethods = {
    _buildConvoyWaypoints(durationPreset) {
      const isFull = durationPreset === '10m';
      const totalLen = isFull ? 29000 : 9200;
      const segments = isFull ? 14 : 6;
      const stepX = totalLen / segments;
      const wps = [{ x: 0, y: 0 }];
      for (let i = 1; i <= segments; i++) {
        const frac = i / segments;
        const curveY =
          i === segments
            ? 0
            : Math.round(Math.sin(frac * Math.PI * (isFull ? 3.5 : 2.0)) * 540);
        wps.push({ x: Math.round(i * stepX), y: curveY });
      }
      // Compute exact polyline length
      let routeLength = 0;
      for (let i = 0; i < wps.length - 1; i++) {
        routeLength += HB.Math.dist(wps[i].x, wps[i].y, wps[i + 1].x, wps[i + 1].y);
      }
      return { waypoints: wps, routeLength };
    },

    /**
     * Build a dramatic curved Orbital Slingshot Convoy arc around the Dreadnought-scale Planet:
     * - Starts at (0, 0) in Low Orbit (~2,600m altitude) and curves clockwise along the
     *   sunlit northern & eastern planetary limb toward an Orbital Starbase!
     * - Uses scale-independent arc length (~9.5km 3m / ~25km 10m) so mission pacing stays crisp.
     */
    _buildOrbitalConvoyWaypoints(planet, durationPreset) {
      const isFull = durationPreset === '10m';
      const startOrbitR = planet.lowOrbitRadius || planet.radius + 2600;
      const startAngle = -Math.PI * 0.5; // (0, 0) when planet is at (0, startOrbitR)
      const targetArcLen = isFull ? 25000 : 9500;
      const totalArcAngle = HB.Math.clamp(targetArcLen / Math.max(startOrbitR, 1), 0.12, 5.65);
      const segments = isFull ? 24 : 12;
      const wps = [];

      for (let i = 0; i <= segments; i++) {
        const frac = i / segments;
        const ang = startAngle + frac * totalArcAngle;
        // Gentle outward orbital climb along route so Starbase stays cleanly framed in Low Orbit
        const orbitR = startOrbitR + (isFull ? frac * 420 : Math.sin(frac * Math.PI) * 160);
        wps.push({
          x: Math.round(planet.x + Math.cos(ang) * orbitR),
          y: Math.round(planet.y + Math.sin(ang) * orbitR)
        });
      }

      let routeLength = 0;
      for (let i = 0; i < wps.length - 1; i++) {
        routeLength += HB.Math.dist(wps[i].x, wps[i].y, wps[i + 1].x, wps[i + 1].y);
      }
      return { waypoints: wps, routeLength };
    },

    /** Compute normalized [0..1] polyline arc-length progress of point (x,y) along convoy waypoints */
    _computeConvoyPointProgress(convoy, x, y) {
      const wps = convoy.waypoints;
      if (!wps || wps.length < 2 || !convoy.routeLength) return 0;
      let bestDistSq = Infinity;
      let bestCum = 0;
      let cum = 0;
      for (let i = 0; i < wps.length - 1; i++) {
        const ax = wps[i].x;
        const ay = wps[i].y;
        const bx = wps[i + 1].x;
        const by = wps[i + 1].y;
        const abx = bx - ax;
        const aby = by - ay;
        const segLenSq = abx * abx + aby * aby;
        const segLen = Math.sqrt(segLenSq);
        const t = segLenSq > 1e-6 ? HB.Math.clamp(((x - ax) * abx + (y - ay) * aby) / segLenSq, 0, 1) : 0;
        const cx = ax + abx * t;
        const cy = ay + aby * t;
        const dSq = HB.Math.distSq(x, y, cx, cy);
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestCum = cum + segLen * t;
        }
        cum += segLen;
      }
      return HB.Math.clamp(bestCum / Math.max(convoy.routeLength, 1), 0, 0.995);
    },

    /** Give ships a gentle initial clockwise orbital drift tangent to the planet */
    _applyInitialOrbitalDrift(ships, planet, speedMag) {
      if (!planet || !ships || !ships.length) return;
      const spd = speedMag !== undefined ? speedMag : 90;
      for (let i = 0; i < ships.length; i++) {
        const sh = ships[i];
        if (!sh || !sh.body || sh.isOrbitalBase) continue;
        const dx = sh.body.x - planet.x;
        const dy = sh.body.y - planet.y;
        const d = Math.max(1, Math.hypot(dx, dy));
        const rx = dx / d;
        const ry = dy / d;
        // Clockwise orbital tangent (eastward along northern horizon)
        const tx = -ry;
        const ty = rx;
        const useSpd = sh.isFreighter ? Math.min(spd, 48) : spd;
        sh.body.vx = tx * useSpd;
        sh.body.vy = ty * useSpd;
      }
    },

    /**
     * Spawn neutral multi-altitude orbiting defense bases around a Dreadnought-scale planet:
     * - Low Orbit (14,600m, alt 2.6km): Fighter-sized Sentinel Satellites (far flank wings only)
     * - Mid Orbit (16,900m, alt 4.9km): Corvette-sized Aegis Outposts (+2.3km above Low Orbit)
     * - Geosynchronous Orbit (19,600m, alt 7.6km): Frigate-sized GSO Bastions (+5.0km above Low Orbit)
     * Strictly enforces >=2,600m clearance from all fleet ships/freighters and >=2,200m from convoy routes!
     */
    _spawnOrbitalBases(planet, options) {
      if (!planet) return [];
      const opts = options || {};
      const isConvoy = Boolean(opts.isConvoy);
      const isSiege = Boolean(opts.isSiege);
      const spawnZones = opts.spawnZones || [];
      const lowR = planet.lowOrbitRadius || planet.radius + 5200;
      const midR = planet.midOrbitRadius || planet.radius + 9800;
      const gsoR = planet.geoSyncRadius || planet.radius + 15200;

      const neutralColors = {
        hull: '#d6d2e8',
        trim: '#ffb347',
        engine: '#ffb347',
        shield: '#c084fc'
      };

      const north = -Math.PI * 0.5;
      const arcOn = (r, meters) => meters / Math.max(r, 1);
      const specs = isConvoy
        ? [
            // Keep Low Orbit convoy lane 100% clear; place neutral stations high in Mid Orbit (+4.6km) & GSO (+10km)
            { id: 'base_gso_1', name: 'BASTION-GSO-1', shipDefId: 'orbital_bastion_mk1', radius: gsoR, angle: north + arcOn(gsoR, 4500), spinDir: 1, orbitLabel: 'GSO ORBIT' },
            { id: 'base_mid_1', name: 'OUTPOST-M1', shipDefId: 'orbital_outpost_mk1', radius: midR + 600, angle: north + arcOn(midR + 600, 7500), spinDir: -1, orbitLabel: 'MID ORBIT' },
            { id: 'base_sat_1', name: 'SAT-H1', shipDefId: 'orbital_sat_mk1', radius: gsoR - 1800, angle: north - arcOn(gsoR - 1800, 4500), spinDir: 1, orbitLabel: 'HIGH ORBIT' }
          ]
        : isSiege
          ? [
              // Keep Northern GSO ring clear for the Fortress Siege Bastion; frame distant lower orbits
              { id: 'base_mid_1', name: 'OUTPOST-M1', shipDefId: 'orbital_outpost_mk1', radius: midR, angle: north - arcOn(midR, 5500), spinDir: 1, orbitLabel: 'MID ORBIT' },
              { id: 'base_mid_2', name: 'OUTPOST-M2', shipDefId: 'orbital_outpost_mk1', radius: midR, angle: north + arcOn(midR, 5500), spinDir: -1, orbitLabel: 'MID ORBIT' },
              { id: 'base_sat_1', name: 'SAT-L1', shipDefId: 'orbital_sat_mk1', radius: lowR, angle: north - arcOn(lowR, 7000), spinDir: 1, orbitLabel: 'LOW ORBIT' },
              { id: 'base_sat_2', name: 'SAT-L2', shipDefId: 'orbital_sat_mk1', radius: lowR, angle: north + arcOn(lowR, 7000), spinDir: -1, orbitLabel: 'LOW ORBIT' }
            ]
          : [
              // 2x Frigate-sized GSO Bastions on True Geosynchronous Orbit (+15.2km altitude)
              { id: 'base_gso_1', name: 'BASTION-GSO-1', shipDefId: 'orbital_bastion_mk1', radius: gsoR, angle: north, spinDir: 1, orbitLabel: 'GSO ORBIT' },
              { id: 'base_gso_2', name: 'BASTION-GSO-2', shipDefId: 'orbital_bastion_mk1', radius: gsoR, angle: north + Math.PI, spinDir: -1, orbitLabel: 'GSO ORBIT' },
              // 2x Corvette-sized Aegis Outposts in Mid Orbit (+9.8km altitude, +4.6km above Low Orbit fleets)
              { id: 'base_mid_1', name: 'OUTPOST-M1', shipDefId: 'orbital_outpost_mk1', radius: midR, angle: north - arcOn(midR, 5200), spinDir: 1, orbitLabel: 'MID ORBIT' },
              { id: 'base_mid_2', name: 'OUTPOST-M2', shipDefId: 'orbital_outpost_mk1', radius: midR, angle: north + arcOn(midR, 5200), spinDir: -1, orbitLabel: 'MID ORBIT' },
              // 2x Fighter-sized Sentinel Satellites far out on Low Orbit flanks (~7km from battle center)
              { id: 'base_sat_1', name: 'SAT-L1', shipDefId: 'orbital_sat_mk1', radius: lowR, angle: north - arcOn(lowR, 7000), spinDir: 1, orbitLabel: 'LOW ORBIT' },
              { id: 'base_sat_2', name: 'SAT-L2', shipDefId: 'orbital_sat_mk1', radius: lowR, angle: north + arcOn(lowR, 7000), spinDir: -1, orbitLabel: 'LOW ORBIT' }
            ];

      const minShipClear = 2600;
      const minRouteClear = 2200;
      const convoyWps = (this.world.convoy && this.world.convoy.waypoints) || [];
      const convoySb = this.world.convoy && this.world.convoy.starbase ? this.world.convoy.starbase : null;

      const isBasePosClear = (px, py) => {
        for (let s = 0; s < this.world.ships.length; s++) {
          const sh = this.world.ships[s];
          if (!sh || !sh.body || sh.isOrbitalBase) continue;
          if (HB.Math.dist(px, py, sh.body.x, sh.body.y) < minShipClear) return false;
        }
        for (let w = 0; w < convoyWps.length; w++) {
          if (HB.Math.dist(px, py, convoyWps[w].x, convoyWps[w].y) < minRouteClear) return false;
        }
        if (convoySb && HB.Math.dist(px, py, convoySb.x, convoySb.y) < minRouteClear + 400) return false;
        return true;
      };

      const spawned = [];
      for (let i = 0; i < specs.length; i++) {
        const sp = specs[i];
        let useAng = sp.angle;
        let x = planet.x + Math.cos(useAng) * sp.radius;
        let y = planet.y + Math.sin(useAng) * sp.radius;
        if (!isBasePosClear(x, y)) {
          let found = false;
          const dirSign = useAng >= north ? 1 : -1;
          const stepRad = arcOn(sp.radius, 1200);
          for (let step = 1; step <= 24; step++) {
            const tryAng = sp.angle + dirSign * step * stepRad;
            const tx = planet.x + Math.cos(tryAng) * sp.radius;
            const ty = planet.y + Math.sin(tryAng) * sp.radius;
            if (isBasePosClear(tx, ty)) {
              useAng = tryAng;
              x = tx;
              y = ty;
              found = true;
              break;
            }
          }
          if (!found) continue;
        }
        const orbitSpeed =
          typeof planet.getStationOrbitSpeed === 'function'
            ? planet.getStationOrbitSpeed(sp.radius)
            : 82;
        const angularSpeed = orbitSpeed / Math.max(sp.radius, 1);
        const vx = -Math.sin(useAng) * orbitSpeed;
        const vy = Math.cos(useAng) * orbitSpeed;
        const baseDef = HB.Data.getShipDef(sp.shipDefId);
        const spinRate = (baseDef.spinRate || 0.35) * (sp.spinDir || 1);

        const baseShip = new HB.Ship({
          id: sp.id,
          name: sp.name,
          team: 'neutral',
          isPlayer: false,
          shipDefId: sp.shipDefId,
          autoSafetyFloor: 0.12,
          x,
          y,
          vx,
          vy,
          angle: useAng + Math.PI * 0.25,
          colors: neutralColors,
          orbitalRail: {
            planet,
            radius: sp.radius,
            angle: useAng,
            angularSpeed,
            spinRate,
            orbitLabel: sp.orbitLabel || 'ORBITAL',
            failed: false
          }
        });
        baseShip.controls.shield = true;
        baseShip.shieldActive = true;
        this.world.ships.push(baseShip);
        if (HB.StationAI) this.world.ais.push(new HB.StationAI(baseShip));
        spawned.push(baseShip);

        // Keep asteroids clear of each station's starting footprint
        spawnZones.push({
          x,
          y,
          clearRadius: baseShip.body.radius + 260
        });
      }
      return spawned;
    },

    _initConvoyMission(playerColors, allyColors, enemyColors) {
      const isEscort = this.convoySide !== 'raid';
      const isFull = this.convoyDuration === '10m';
      const isPlanetConvoy = this.convoyArena === 'planet' && Boolean(HB.Planet);
      const cruiseSpeed = isFull ? 60 : 68;
      const targetDurationSec = isFull ? 600 : 180;

      let planet = null;
      if (isPlanetConvoy) {
        planet = new HB.Planet({
          x: 0,
          sunAngle: -0.68
        });
        this.world.planets = [planet];
        this.world.gravitySources = [planet];
      }

      const route = isPlanetConvoy
        ? this._buildOrbitalConvoyWaypoints(planet, this.convoyDuration)
        : this._buildConvoyWaypoints(this.convoyDuration);
      const wps = route.waypoints;
      const endPt = wps[wps.length - 1];
      const convoyTeam = isEscort ? 'player' : 'enemy';
      const raiderTeam = isEscort ? 'enemy' : 'player';

      // Friendly Starbase at end of convoy corridor (260m safety ring + 2 automated defense turrets)
      const starbase = {
        x: endPt.x,
        y: endPt.y,
        radius: 150,
        safetyRadius: 260,
        team: convoyTeam,
        isOrbital: isPlanetConvoy,
        body: new HB.Physics.PhysicsBody({
          x: endPt.x,
          y: endPt.y,
          mass: Infinity,
          isStatic: true,
          radius: 150
        }),
        turrets: [
          { localX: -32, localY: -102, angle: Math.PI, cooldown: 0 },
          { localX: -32, localY: 102, angle: Math.PI, cooldown: 0 }
        ]
      };

      // Generate Asteroid Corridor framing the Convoy route (respecting planet atmosphere when orbital!)
      this.world.asteroids =
        HB.AsteroidFieldGenerator && HB.AsteroidFieldGenerator.generateConvoyField
          ? HB.AsteroidFieldGenerator.generateConvoyField(wps, starbase, {
              planets: this.world.planets
            })
          : [];

      const freighterColors = {
        hull: '#e8dfc8',
        trim: '#f4b942',
        engine: '#f4b942',
        shield: '#ffd166'
      };

      // Spawn 3 smaller Freighters in tight staggered formation
      const freighterSpecs = [
        { id: 'convoy_f1', name: 'CONVOY-1', shortTag: 'C-1', x: 0, y: 0, lat: 0 },
        { id: 'convoy_f2', name: 'CONVOY-2', shortTag: 'C-2', x: -145, y: -110, lat: -105 },
        { id: 'convoy_f3', name: 'CONVOY-3', shortTag: 'C-3', x: -145, y: 110, lat: 105 }
      ];

      const campAct =
        this.campaignActive && this.campaign && this.campaign.state
          ? this.campaign.state.act || 1
          : 3;
      const targetFreighterHull =
        campAct === 1
          ? isEscort
            ? 300
            : 240
          : campAct === 2
            ? isEscort
              ? 420
              : 360
            : 520;

      const freighters = [];
      for (let i = 0; i < freighterSpecs.length; i++) {
        const sp = freighterSpecs[i];
        const f = new HB.Ship({
          id: sp.id,
          name: sp.name,
          team: convoyTeam,
          isPlayer: false,
          shipDefId: 'freighter_mk1',
          x: sp.x,
          y: sp.y,
          angle: 0,
          colors: freighterColors
        });
        f.maxHull = targetFreighterHull;
        f.hull = targetFreighterHull;
        f.shortTag = sp.shortTag;
        this.world.ships.push(f);
        freighters.push(f);
        this.world.ais.push(
          new HB.FreighterAI(f, {
            formationLateral: sp.lat,
            targetCruiseSpeed: cruiseSpeed
          })
        );
      }

      const convoy = {
        active: true,
        side: isEscort ? 'escort' : 'raid',
        durationPreset: this.convoyDuration,
        targetDurationSec,
        cruiseSpeed,
        routeLength: route.routeLength,
        waypoints: wps,
        freighters,
        starbase,
        attackerScore: 0, // +1 for each Freighter destroyed (0..3)
        freightersSafe: 0, // +1 for each Freighter docked safe (0..3)
        freightersTotal: freighters.length,
        waveTimer: 55,
        nextWaveTimer: 55,
        finalApproach: false,
        waveCount: 1,
        progress: 0,
        estTimeRemaining: targetDurationSec
      };
      this.world.convoy = convoy;

      const allyFleet = {
        fighter_mk1: Math.max(0, Math.min(4, Math.floor((this.allyFleet && this.allyFleet.fighter_mk1) || 0))),
        corvette_mk1: Math.max(0, Math.min(2, Math.floor((this.allyFleet && this.allyFleet.corvette_mk1) || 0))),
        frigate_mk1: Math.max(0, Math.min(1, Math.floor((this.allyFleet && this.allyFleet.frigate_mk1) || 0)))
      };
      const enemyFleet = {
        fighter_mk1: Math.max(0, Math.min(6, Math.floor((this.enemyFleet && this.enemyFleet.fighter_mk1) || 0))),
        corvette_mk1: Math.max(0, Math.min(3, Math.floor((this.enemyFleet && this.enemyFleet.corvette_mk1) || 0))),
        frigate_mk1: Math.max(0, Math.min(2, Math.floor((this.enemyFleet && this.enemyFleet.frigate_mk1) || 0)))
      };
      if (enemyFleet.fighter_mk1 + enemyFleet.corvette_mk1 + enemyFleet.frigate_mk1 <= 0) {
        enemyFleet.fighter_mk1 = 1;
      }

      const allyFighterTemplates = [
        { weapons: ['ballistic_stream', 'swarm_missile'], subsystems: { reactor: 'fast_recharge', engine: 'agile', armor: 'standard' } },
        { weapons: ['ballistic_stream', 'dumbfire_rocket'], subsystems: { reactor: 'balanced', engine: 'high_speed', armor: 'standard' } },
        { weapons: ['shrapnel_cone', 'dumbfire_rocket'], subsystems: { reactor: 'high_capacity', engine: 'agile', armor: 'heavy' } },
        { weapons: ['shrapnel_cone', 'swarm_missile'], subsystems: { reactor: 'fast_recharge', engine: 'high_speed', armor: 'standard' } }
      ];

      const spawnConvoyFleetGroup = (fleetMap, opts) => {
        const team = opts.team;
        const role = opts.role;
        const colors = opts.colors;
        const angle = opts.angle;
        const dirX = Math.cos(angle);
        const ax = opts.anchorX;
        const ay = opts.anchorY;
        const isEnemyGroup = Boolean(opts.isEnemy);
        const prefix = opts.namePrefix || (isEnemyGroup ? 'HOSTILE' : 'ALLY');
        const idPrefix = opts.idPrefix || (isEnemyGroup ? 'convoy_enemy' : 'convoy_ally');

        for (let i = 0; i < fleetMap.frigate_mk1; i++) {
          const side = i % 2 === 0 ? -1 : 1;
          const x = ax - dirX * (85 + i * 70);
          const y = ay + side * (225 + Math.floor(i / 2) * 140);
          const build = isEnemyGroup
            ? this._resolveEnemyFrigateBuild(i)
            : this._resolveAllyPresetBuild('frigate_mk1', i, ['broadside_brawler', 'lance_escort', 'beam_guardian'], {
                reactor: 'balanced',
                engine: 'balanced',
                shield: 'standard',
                armor: 'standard'
              });
          this._spawnShip('frigate_mk1', {
            id: `${idPrefix}_frig_${i + 1}`,
            name: `${prefix}-FRIG-${i + 1}`,
            team,
            mountConfigs: build.mountConfigs,
            subsystems: build.subsystems,
            x,
            y,
            angle,
            colors,
            aiOpts: { role }
          });
        }

        for (let i = 0; i < fleetMap.corvette_mk1; i++) {
          const side = i % 2 === 0 ? 1 : -1;
          const tier = Math.floor(i / 2);
          const x = ax + dirX * (45 - tier * 110);
          const y = ay + side * (170 + tier * 125);
          const build = isEnemyGroup
            ? this._resolveEnemyCorvetteBuild(i)
            : this._resolveAllyPresetBuild('corvette_mk1', i, ['escort_flak', 'siphon_duelist', 'lance_rotary'], {
                reactor: 'balanced',
                engine: 'balanced',
                shield: 'standard',
                armor: 'standard'
              });
          this._spawnShip('corvette_mk1', {
            id: `${idPrefix}_corv_${i + 1}`,
            name: `${prefix}-CORV-${i + 1}`,
            team,
            mountConfigs: build.mountConfigs,
            subsystems: build.subsystems,
            x,
            y,
            angle,
            colors,
            aiOpts: { role }
          });
        }

        for (let i = 0; i < fleetMap.fighter_mk1; i++) {
          const side = i % 2 === 0 ? -1 : 1;
          const tier = Math.floor(i / 2);
          const x = ax + dirX * (75 - tier * 90);
          const y = ay + side * (145 + tier * 95);
          const build = isEnemyGroup
            ? this._resolveEnemyFighterBuild(i)
            : allyFighterTemplates[i % allyFighterTemplates.length];
          this._spawnShip('fighter_mk1', {
            id: `${idPrefix}_f_${i + 1}`,
            name: `${prefix}-0${i + 1}`,
            team,
            weaponLoadout: build.weapons,
            subsystems: build.subsystems,
            x,
            y,
            angle,
            colors,
            aiOpts: { role }
          });
        }
      };

      const playerHull = this.playerShipClass || this.convoyHull || 'corvette_mk1';
      let player;
      if (isEscort) {
        // Player defends 3 Freighters with their chosen allyFleet vs Raider waves matching enemyFleet
        const escortSpawnX = playerHull === 'frigate_mk1' ? 180 : 120;
        player = this._createPlayerShip(playerHull, escortSpawnX, 0, 0, playerColors);
        this.world.ships.push(player);

        spawnConvoyFleetGroup(allyFleet, {
          team: 'player',
          role: 'escort',
          colors: allyColors,
          anchorX: escortSpawnX + 20,
          anchorY: 0,
          angle: 0,
          isEnemy: false,
          namePrefix: 'ESCORT',
          idPrefix: 'ally_escort'
        });

        // Initial Raider ambush wave ahead of the convoy matching chosen enemyFleet
        this._spawnConvoyRaiderWave(convoy, enemyColors, true);
      } else {
        // Player RAIDS Convoy: Campaign spawns on a clean northern flank (~7.2km from convoy & far from eastern Starbase)
        const raidX = this.campaignActive
          ? playerHull === 'frigate_mk1'
            ? 2800
            : playerHull === 'corvette_mk1'
              ? 3000
              : 3200
          : playerHull === 'frigate_mk1'
            ? 2400
            : playerHull === 'corvette_mk1'
              ? 3000
              : 3800;
        const raidY = this.campaignActive
          ? playerHull === 'frigate_mk1'
            ? -5400
            : playerHull === 'corvette_mk1'
              ? -6400
              : -6600
          : playerHull === 'frigate_mk1'
            ? -340
            : -320;
        const raidAngle = Math.atan2(0 - raidY, 600 - raidX);
        player = this._createPlayerShip(playerHull, raidX, raidY, raidAngle, playerColors);
        this.world.ships.push(player);

        spawnConvoyFleetGroup(allyFleet, {
          team: raiderTeam,
          role: 'raider',
          colors: allyColors,
          anchorX: raidX - Math.cos(raidAngle) * 40,
          anchorY: raidY - Math.sin(raidAngle) * 40,
          angle: raidAngle,
          isEnemy: false,
          namePrefix: 'RAIDER',
          idPrefix: 'raider_ally'
        });

        spawnConvoyFleetGroup(enemyFleet, {
          team: convoyTeam,
          role: 'escort',
          colors: enemyColors,
          anchorX: 110,
          anchorY: 0,
          angle: 0,
          isEnemy: true,
          namePrefix: 'GUARD',
          idPrefix: 'enemy_escort'
        });
      }

      if (planet) {
        this._spawnOrbitalBases(planet, { isConvoy: true });
        this._applyInitialOrbitalDrift(this.world.ships, planet, 75);
      }

      return player;
    },

    /** Spawn a staggered Raider ambush wave ahead/flanking the Convoy in ESCORT mode */
    _spawnConvoyRaiderWave(convoy, enemyColors, isInitial) {
      if (!convoy || !convoy.active) return;

      // Find lead living freighter along the convoy route polyline
      let lead = null;
      let leadProg = -1;
      for (let i = 0; i < convoy.freighters.length; i++) {
        const f = convoy.freighters[i];
        if (!f || !f.alive) continue;
        const prog = this._computeConvoyPointProgress(convoy, f.body.x, f.body.y);
        if (prog > leadProg) {
          leadProg = prog;
          lead = f;
        }
      }
      if (!lead) return;

      const sb = convoy.starbase;
      const distToBase = HB.Math.dist(lead.body.x, lead.body.y, sb.x, sb.y);
      if (!isInitial && distToBase < sb.safetyRadius + 420) return;

      const maxSafeAhead = Math.max(900, distToBase - sb.safetyRadius - 320);
      const initAheadCap = this.campaignActive ? 7800 : 3400;
      const aheadDist = isInitial ? Math.min(initAheadCap, maxSafeAhead) : Math.min(1800, maxSafeAhead);
      const sideSign = convoy.waveCount % 2 === 0 ? -1 : 1;

      // Compute forward route tangent (curves around planet in PLANETARY ORBIT!)
      let fwdX = 1;
      let fwdY = 0;
      if (this.world.planets && this.world.planets.length > 0) {
        const pl = this.world.planets[0];
        const rdx = lead.body.x - pl.x;
        const rdy = lead.body.y - pl.y;
        const rd = Math.max(1, Math.hypot(rdx, rdy));
        const rx = rdx / rd;
        const ry = rdy / rd;
        fwdX = -ry;
        fwdY = rx;
      }
      const latX = -fwdY;
      const latY = fwdX;
      const spawnDist = Math.max(460, aheadDist);
      const baseX = lead.body.x + fwdX * spawnDist + latX * (sideSign * 260);
      const baseY = lead.body.y + fwdY * spawnDist + latY * (sideSign * 260);
      const faceAngle = Math.atan2(-fwdY, -fwdX);

      // Push spawn point gently clear of any overlapping asteroid AND planet atmosphere
      const findClearSpot = (x, y, rad) =>
        this._findClearSpot(x, y, rad, {
          passes: 3,
          planetPad: 260,
          asteroidPad: 65,
          fallbackAngle: sideSign * Math.PI * 0.5
        });

      const targetFleet = {
        frigate_mk1: Math.max(0, Math.min(2, Math.floor((this.enemyFleet && this.enemyFleet.frigate_mk1) || 0))),
        corvette_mk1: Math.max(0, Math.min(3, Math.floor((this.enemyFleet && this.enemyFleet.corvette_mk1) || 0))),
        fighter_mk1: Math.max(0, Math.min(6, Math.floor((this.enemyFleet && this.enemyFleet.fighter_mk1) || 0)))
      };
      if (targetFleet.frigate_mk1 + targetFleet.corvette_mk1 + targetFleet.fighter_mk1 <= 0) {
        targetFleet.fighter_mk1 = 1;
      }

      const liveCounts = { frigate_mk1: 0, corvette_mk1: 0, fighter_mk1: 0 };
      if (!isInitial) {
        for (let i = 0; i < this.world.ships.length; i++) {
          const sh = this.world.ships[i];
          if (!sh || !sh.alive || sh.team !== 'enemy' || sh.isOrbitalBase) continue;
          const id = sh.def && sh.def.id;
          if (liveCounts[id] !== undefined) liveCounts[id]++;
        }
      }

      // Wave 1 spawns the full chosen enemyFleet; subsequent ambush waves send light harassing flights
      // instead of respawning killed capital ships 1-for-1 (so escorts are rewarded for wiping the main force!)
      const reinfCap = {
        frigate_mk1: 0,
        corvette_mk1: targetFleet.corvette_mk1 >= 2 ? 1 : 0,
        fighter_mk1: Math.min(2, Math.max(1, targetFleet.fighter_mk1))
      };
      const toSpawn = {
        frigate_mk1: isInitial ? targetFleet.frigate_mk1 : 0,
        corvette_mk1: isInitial ? targetFleet.corvette_mk1 : Math.max(0, reinfCap.corvette_mk1 - liveCounts.corvette_mk1),
        fighter_mk1: isInitial ? targetFleet.fighter_mk1 : Math.max(0, reinfCap.fighter_mk1 - liveCounts.fighter_mk1)
      };
      if (!isInitial && toSpawn.frigate_mk1 + toSpawn.corvette_mk1 + toSpawn.fighter_mk1 === 0) {
        toSpawn.fighter_mk1 = 1;
      }

      const waveIdx = convoy.waveCount;
      let slotCounter = 0;

      for (let i = 0; i < toSpawn.frigate_mk1; i++) {
        const sOff = (i % 2 === 0 ? -1 : 1) * (135 + Math.floor(i / 2) * 165);
        const pos = findClearSpot(baseX + fwdX * (160 + i * 90) + latX * sOff, baseY + fwdY * (160 + i * 90) + latY * sOff, 108);
        const fb = this._resolveEnemyFrigateBuild(waveIdx + i);
        this._spawnShip('frigate_mk1', {
          id: `raider_frig_w${waveIdx}_${i + 1}`,
          name: `RAIDER-FRIG-${waveIdx}${i + 1}`,
          team: 'enemy',
          mountConfigs: fb.mountConfigs,
          subsystems: fb.subsystems,
          x: pos.x,
          y: pos.y,
          angle: faceAngle,
          colors: enemyColors,
          aiOpts: { role: 'raider' }
        });
        slotCounter++;
      }

      for (let i = 0; i < toSpawn.corvette_mk1; i++) {
        const sOff = (slotCounter % 2 === 0 ? -1 : 1) * (120 + Math.floor(i / 2) * 145);
        const pos = findClearSpot(baseX + fwdX * (80 + i * 65) + latX * sOff, baseY + fwdY * (80 + i * 65) + latY * sOff, 58);
        const cb = this._resolveEnemyCorvetteBuild(waveIdx + i);
        this._spawnShip('corvette_mk1', {
          id: `raider_corv_w${waveIdx}_${i + 1}`,
          name: `RAIDER-CORV-${waveIdx}${i + 1}`,
          team: 'enemy',
          mountConfigs: cb.mountConfigs,
          subsystems: cb.subsystems,
          x: pos.x,
          y: pos.y,
          angle: faceAngle,
          colors: enemyColors,
          aiOpts: { role: 'raider' }
        });
        slotCounter++;
      }

      for (let i = 0; i < toSpawn.fighter_mk1; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const tier = Math.floor(i / 2);
        const pos = findClearSpot(
          baseX + fwdX * (tier * 95) + latX * (side * (95 + tier * 70)),
          baseY + fwdY * (tier * 95) + latY * (side * (95 + tier * 70)),
          24
        );
        const build = this._resolveEnemyFighterBuild(waveIdx + i);
        this._spawnShip('fighter_mk1', {
          id: `raider_w${waveIdx}_${i + 1}`,
          name: `RAIDER-${waveIdx}${String.fromCharCode(65 + (i % 26))}`,
          team: 'enemy',
          weaponLoadout: build.weapons,
          subsystems: build.subsystems,
          x: pos.x,
          y: pos.y,
          angle: faceAngle,
          colors: enemyColors,
          aiOpts: { role: 'raider' }
        });
      }

      if (!isInitial && this.world.player && this.world.player.alive) {
        const heavyLabel =
          toSpawn.frigate_mk1 > 0
            ? 'RAIDER FRIGATE INBOUND!'
            : toSpawn.corvette_mk1 > 0
              ? 'RAIDER CORVETTE INBOUND!'
              : 'RAIDER WAVE INBOUND!';
        this.effects.spawnCallout(
          this.world.player.body.x,
          this.world.player.body.y - 45,
          heavyLabel,
          '#ff7043',
          1.15
        );
      }
      convoy.waveCount += 1;
    },

    /** Compute wave name and ship composition for LAST STAND wave number & intensity */
    _getSurvivalWaveSpec(waveNum, intensity) {
      const w = Math.max(1, Math.floor(waveNum || 1));
      const brutal = intensity === 'brutal';
      const presets = brutal
        ? [
            { name: 'VANGUARD RAID', fighter_mk1: 3, corvette_mk1: 0, frigate_mk1: 0 },
            { name: 'HUNTER PACK', fighter_mk1: 2, corvette_mk1: 1, frigate_mk1: 0 },
            { name: 'ASSAULT ECHELON', fighter_mk1: 3, corvette_mk1: 2, frigate_mk1: 0 },
            { name: 'SPEARHEAD PACK', fighter_mk1: 2, corvette_mk1: 3, frigate_mk1: 0 },
            { name: 'DREAD ARMADA', fighter_mk1: 2, corvette_mk1: 1, frigate_mk1: 1 }
          ]
        : [
            { name: 'SCOUT SCREEN', fighter_mk1: 2, corvette_mk1: 0, frigate_mk1: 0 },
            { name: 'RAIDER FLIGHT', fighter_mk1: 3, corvette_mk1: 0, frigate_mk1: 0 },
            { name: 'INTERCEPTOR PACK', fighter_mk1: 2, corvette_mk1: 1, frigate_mk1: 0 },
            { name: 'ASSAULT ECHELON', fighter_mk1: 2, corvette_mk1: 2, frigate_mk1: 0 },
            { name: 'CAPITAL VANGUARD', fighter_mk1: 2, corvette_mk1: 0, frigate_mk1: 1 }
          ];
      if (w <= presets.length) {
        return Object.assign({ wave: w }, presets[w - 1]);
      }
      const extra = w - 5;
      const frig = Math.min(3, (brutal ? 2 : 1) + Math.floor(extra / 2));
      const corv = Math.min(4, (brutal ? 2 : 2) + (extra % 2));
      const fight = Math.min(6, (brutal ? 4 : 3) + (extra % 3));
      const names = ['OVERLOAD WAVE', 'SIEGE ARMADA', 'APEX STRIKE', 'DOOMSDAY FLEET'];
      return {
        wave: w,
        name: names[(extra - 1) % names.length],
        fighter_mk1: fight,
        corvette_mk1: corv,
        frigate_mk1: frig
      };
    },

    /** Initialize a LAST STAND survival mission (5-Wave Gauntlet or Endless across all 3 Terrains) */
    _initSurvivalMission(playerColors, allyColors, enemyColors) {
      const playerClass = normalizeShipClassId(this.playerShipClass);
      const allyFleet = normalizeFleetMap(this.allyFleet, ALLY_FLEET_MAX, false);
      this.playerShipClass = playerClass;
      this.allyFleet = allyFleet;

      const isPlanet = this.arenaMode === 'planet' && Boolean(HB.Planet);
      const player = this._createPlayerShip(playerClass, 0, 0, 0, playerColors);
      this.world.ships.push(player);

      const playerRad = player.body.radius || 24;
      const allyFighterTemplates = [
        { weapons: ['ballistic_stream', 'swarm_missile'], subsystems: { reactor: 'fast_recharge', engine: 'agile', armor: 'standard' } },
        { weapons: ['ballistic_stream', 'dumbfire_rocket'], subsystems: { reactor: 'balanced', engine: 'high_speed', armor: 'standard' } },
        { weapons: ['shrapnel_cone', 'dumbfire_rocket'], subsystems: { reactor: 'high_capacity', engine: 'agile', armor: 'heavy' } },
        { weapons: ['shrapnel_cone', 'swarm_missile'], subsystems: { reactor: 'fast_recharge', engine: 'high_speed', armor: 'standard' } }
      ];

      for (let i = 0; i < allyFleet.frigate_mk1; i++) {
        const build = this._resolveAllyPresetBuild('frigate_mk1', i, ['lance_escort', 'broadside_brawler', 'beam_guardian'], {
          reactor: 'balanced',
          engine: 'balanced',
          shield: 'wide_arc',
          armor: 'heavy'
        });
        this._spawnShip('frigate_mk1', {
          id: `surv_ally_frig_${i + 1}`,
          name: `AEGIS-A${i + 1}`,
          team: 'player',
          mountConfigs: build.mountConfigs,
          subsystems: build.subsystems,
          x: -(playerRad + 220),
          y: i === 0 ? 0 : i % 2 === 1 ? -320 : 320,
          angle: 0,
          colors: allyColors
        });
      }

      for (let i = 0; i < allyFleet.corvette_mk1; i++) {
        const build = this._resolveAllyPresetBuild('corvette_mk1', i, ['escort_flak', 'siphon_duelist', 'lance_rotary'], {
          reactor: 'balanced',
          engine: 'balanced',
          shield: 'standard',
          armor: 'standard'
        });
        const sideSign = i % 2 === 0 ? -1 : 1;
        this._spawnShip('corvette_mk1', {
          id: `surv_ally_corv_${i + 1}`,
          name: `VANGUARD-A${i + 1}`,
          team: 'player',
          mountConfigs: build.mountConfigs,
          subsystems: build.subsystems,
          x: -Math.max(145, playerRad + 70),
          y: sideSign * Math.max(220, playerRad + 155),
          angle: 0,
          colors: allyColors
        });
      }

      for (let i = 0; i < allyFleet.fighter_mk1; i++) {
        const tpl = allyFighterTemplates[i % allyFighterTemplates.length];
        const side = i % 2 === 0 ? -1 : 1;
        const tier = Math.floor(i / 2);
        this._spawnShip('fighter_mk1', {
          id: `surv_ally_f_${i + 1}`,
          name: `WINGMAN-0${i + 1}`,
          team: 'player',
          weaponLoadout: tpl.weapons.slice(),
          subsystems: Object.assign({}, tpl.subsystems),
          x: -40 - tier * 140,
          y: side * (Math.max(135, playerRad + 100) + tier * 135),
          angle: 0,
          colors: allyColors
        });
      }

      const spawnZones = [{ x: 0, y: 0, clearRadius: 520 }];
      for (let i = 0; i < this.world.ships.length; i++) {
        const sh = this.world.ships[i];
        spawnZones.push({ x: sh.body.x, y: sh.body.y, clearRadius: (sh.body.radius || 30) + 210 });
      }

      if (isPlanet) {
        const planet = new HB.Planet({
          x: 0,
          sunAngle: -0.68
        });
        this.world.planets = [planet];
        this.world.gravitySources = [planet];
        this._applyInitialOrbitalDrift(this.world.ships, planet, 85);
        this._spawnOrbitalBases(planet, { spawnZones });
        if (HB.AsteroidFieldGenerator && HB.AsteroidFieldGenerator.generateOrbitalRing) {
          this.world.asteroids = HB.AsteroidFieldGenerator.generateOrbitalRing(planet, { spawnZones });
        }
      } else if (this.arenaMode === 'asteroids' && HB.AsteroidFieldGenerator) {
        this.world.asteroids = HB.AsteroidFieldGenerator.generateSkirmishField({ spawnZones });
      }

      this.world.survival = {
        active: true,
        mode: this.survivalMode === 'endless' ? 'endless' : 'gauntlet',
        intensity: this.survivalIntensity === 'brutal' ? 'brutal' : 'standard',
        maxWaves: this.survivalMode === 'endless' ? null : 5,
        wave: 0,
        wavesCleared: 0,
        kills: 0,
        waveKills: 0,
        waveTotal: 0,
        waveName: '',
        phase: 'combat', // 'combat' | 'intermission' | 'complete'
        intermissionTimer: 0,
        intermissionDuration: 6.5,
        elapsed: 0
      };

      // Spawn Wave 1 immediately on mission start
      this.world.player = player;
      this._spawnSurvivalWave(1, enemyColors);
      return player;
    },

    /** Spawn an escalating hostile wave at a safe perimeter bearing around the player */
    _spawnSurvivalWave(waveNum, enemyColorsOverride) {
      const surv = this.world.survival;
      if (!surv || !surv.active) return;
      const player = this.world.player;
      if (!player) return;

      const enemyColors = enemyColorsOverride || {
        hull: '#e8d8d8',
        trim: '#ef5350',
        engine: '#ff8a4c',
        shield: '#f07167'
      };
      const spec = this._getSurvivalWaveSpec(waveNum, surv.intensity);
      const px = player.body.x;
      const py = player.body.y;
      const planet = this.world.planets && this.world.planets[0] ? this.world.planets[0] : null;

      // Choose a clean perimeter approach direction (always safely above horizon in Planet Orbit!)
      let approachAngle;
      if (planet) {
        const upAng = Math.atan2(py - planet.y, px - planet.x);
        const tangentSign = waveNum % 2 === 1 ? 1 : -1;
        approachAngle = upAng + tangentSign * (Math.PI * 0.42);
      } else {
        const bearings = [0, Math.PI * 0.65, -Math.PI * 0.65, Math.PI, Math.PI * 0.35, -Math.PI * 0.35];
        approachAngle = bearings[(waveNum - 1) % bearings.length];
      }

      const distRing = spec.frigate_mk1 > 0 ? 1160 : 980;
      let baseX = px + Math.cos(approachAngle) * distRing;
      let baseY = py + Math.sin(approachAngle) * distRing;

      const findClearSpot = (x, y, rad) =>
        this._findClearSpot(x, y, rad, {
          passes: 4,
          planetPad: 300,
          asteroidPad: 72,
          fallbackAngle: approachAngle,
          planets: planet ? [planet] : []
        });

      const faceAngle = Math.atan2(py - baseY, px - baseX);
      const fwdX = Math.cos(faceAngle);
      const fwdY = Math.sin(faceAngle);
      const latX = -fwdY;
      const latY = fwdX;
      const spawned = [];

      for (let i = 0; i < spec.frigate_mk1; i++) {
        const sOff = (i - (spec.frigate_mk1 - 1) * 0.5) * 280;
        const pos = findClearSpot(baseX - fwdX * 150 + latX * sOff, baseY - fwdY * 150 + latY * sOff, 108);
        const fb = this._resolveEnemyFrigateBuild(waveNum + i);
        spawned.push(
          this._spawnShip('frigate_mk1', {
            id: `surv_w${waveNum}_frig_${i + 1}`,
            name: `W${waveNum}-AEGIS-${i + 1}`,
            team: 'enemy',
            mountConfigs: fb.mountConfigs,
            subsystems: fb.subsystems,
            x: pos.x,
            y: pos.y,
            angle: faceAngle,
            colors: enemyColors
          })
        );
      }

      for (let i = 0; i < spec.corvette_mk1; i++) {
        const sOff = (i - (spec.corvette_mk1 - 1) * 0.5) * 190;
        const pos = findClearSpot(baseX + latX * sOff, baseY + latY * sOff, 58);
        const cb = this._resolveEnemyCorvetteBuild(waveNum + i);
        spawned.push(
          this._spawnShip('corvette_mk1', {
            id: `surv_w${waveNum}_corv_${i + 1}`,
            name: `W${waveNum}-CORV-${i + 1}`,
            team: 'enemy',
            mountConfigs: cb.mountConfigs,
            subsystems: cb.subsystems,
            x: pos.x,
            y: pos.y,
            angle: faceAngle,
            colors: enemyColors
          })
        );
      }

      for (let i = 0; i < spec.fighter_mk1; i++) {
        const sOff = (i - (spec.fighter_mk1 - 1) * 0.5) * 125;
        const tier = i % 2;
        const pos = findClearSpot(
          baseX + fwdX * (135 - tier * 75) + latX * sOff,
          baseY + fwdY * (135 - tier * 75) + latY * sOff,
          24
        );
        const build = this._resolveEnemyFighterBuild(waveNum + i);
        spawned.push(
          this._spawnShip('fighter_mk1', {
            id: `surv_w${waveNum}_f_${i + 1}`,
            name: `W${waveNum}-RAIDER-${i + 1}`,
            team: 'enemy',
            weaponLoadout: build.weapons,
            subsystems: build.subsystems,
            x: pos.x,
            y: pos.y,
            angle: faceAngle,
            colors: enemyColors
          })
        );
      }

      if (planet && spawned.length > 0) {
        this._applyInitialOrbitalDrift(spawned, planet, 78);
      }

      surv.wave = waveNum;
      surv.waveName = spec.name;
      surv.waveTotal = spawned.length;
      surv.waveKills = 0;
      surv.phase = 'combat';

      if (player.alive && this.effects) {
        const label = surv.maxWaves
          ? `WAVE ${waveNum}/${surv.maxWaves} · ${spec.name}`
          : `WAVE ${waveNum} · ${spec.name}`;
        this.effects.spawnCallout(px, py - (player.body.radius + 46), label, '#ff8a4c', 1.25);
      }
      if (waveNum > 1 && this.audio && typeof this.audio.playUiBlip === 'function') {
        this.audio.playUiBlip(0.88);
      }
    },

    /** Between-wave Field Resupply: restore +50% Max Hull & 100% Reactor to Player + surviving Allies */
    _triggerSurvivalResupply() {
      const ships = this.world.ships || [];
      for (let i = 0; i < ships.length; i++) {
        const sh = ships[i];
        if (!sh || !sh.alive || sh.team !== 'player' || sh.isOrbitalBase) continue;
        const healAmt = Math.round(sh.maxHull * 0.5);
        const prevHull = sh.hull;
        sh.hull = Math.min(sh.maxHull, sh.hull + healAmt);
        sh.energy = sh.maxEnergy;
        const gained = Math.round(sh.hull - prevHull);
        if (this.effects) {
          this.effects.spawnRing(sh.body.x, sh.body.y, sh.body.radius * 0.6, sh.body.radius * 2.4, '#52e5b7', 0.55, 3.2);
          if (gained > 0) {
            this.effects.spawnCallout(sh.body.x, sh.body.y - (sh.body.radius + 22), `+${gained} HULL`, '#52e5b7', 1.12);
          } else if (sh.isPlayer) {
            this.effects.spawnCallout(sh.body.x, sh.body.y - (sh.body.radius + 22), 'SHIELDS FULL', '#52e5b7', 1.05);
          }
        }
      }
      const p = this.world.player;
      if (p && p.alive && this.audio && typeof this.audio.playDockSafe === 'function') {
        this.audio.playDockSafe(p.body.x, p.body.y, this.camera);
      }
    },

    /** Advance Last Stand waves, intermission resupply countdown, and next wave spawns */
    _updateSurvival(dt) {
      const surv = this.world.survival;
      if (!surv || !surv.active) return;
      surv.elapsed += dt;

      if (surv.phase === 'combat') {
        let aliveHostiles = 0;
        const ships = this.world.ships;
        for (let i = 0; i < ships.length; i++) {
          const sh = ships[i];
          if (sh && sh.alive && sh.team === 'enemy' && !sh.isOrbitalBase) {
            aliveHostiles++;
          }
        }
        if (aliveHostiles === 0 && surv.wave > 0) {
          surv.wavesCleared = Math.max(surv.wavesCleared, surv.wave);
          if (surv.mode === 'gauntlet' && surv.wave >= (surv.maxWaves || 5)) {
            surv.phase = 'complete';
            return;
          }
          surv.phase = 'intermission';
          surv.intermissionTimer = surv.intermissionDuration || 6.5;
          this._triggerSurvivalResupply();
          const p = this.world.player;
          if (p && p.alive && this.effects) {
            this.effects.spawnCallout(
              p.body.x,
              p.body.y - (p.body.radius + 52),
              `WAVE ${surv.wave} CLEARED · RESUPPLY`,
              '#52e5b7',
              1.28
            );
          }
        }
      } else if (surv.phase === 'intermission') {
        surv.intermissionTimer = Math.max(0, surv.intermissionTimer - dt);
        if (surv.intermissionTimer <= 0) {
          this._spawnSurvivalWave(surv.wave + 1);
        }
      }
    },

    /** Build detailed Victory/Defeat summary for Last Stand missions */
    _buildSurvivalOutcome(won) {
      const s = this.world.survival;
      if (!s) return null;
      const mins = Math.floor(s.elapsed / 60);
      const secs = Math.floor(s.elapsed % 60);
      const tStr = `${mins}:${secs < 10 ? '0' : ''}${secs}`;
      const intenLabel = s.intensity === 'brutal' ? 'BRUTAL' : 'STANDARD';

      if (s.mode === 'gauntlet') {
        if (won) {
          return {
            eyebrow: `GAUNTLET CLEARED · ${intenLabel}`,
            heading: 'VICTORY',
            summary: `All 5 escalating waves defeated! ${s.kills} hostiles destroyed in ${tStr}.`
          };
        }
        return {
          eyebrow: `FALLEN ON WAVE ${s.wave} / ${s.maxWaves} · ${intenLabel}`,
          heading: 'DEFEAT',
          summary: `Your flagship fell during ${s.waveName || `Wave ${s.wave}`}. Waves cleared: ${s.wavesCleared} / ${s.maxWaves} · Hostiles destroyed: ${s.kills}.`
        };
      }

      // ENDLESS mode
      const milestone = s.wavesCleared >= 5;
      return {
        eyebrow: `ENDLESS LAST STAND · ${intenLabel}`,
        heading: milestone ? 'LEGENDARY STAND' : 'STAND ENDED',
        summary: `Reached Wave ${s.wave} (${s.wavesCleared} cleared) · ${s.kills} hostiles destroyed over ${tStr}.`
      };
    },

    /** Initialize an ORBITAL SIEGE mission (DEFENSE · HOLD or OFFENSE · SIEGE across all 3 Terrains) */
    _initSiegeMission(playerColors, allyColors, enemyColors) {
      const isDefense = this.siegeSide !== 'offense';
      const timeTotal = this.siegeDuration === '5m' ? 300 : 180;
      const isPlanet = this.arenaMode === 'planet' && Boolean(HB.Planet);
      const bastionTeam = isDefense ? 'player' : 'enemy';
      const bastionColors = isDefense
        ? { hull: '#d2eaf8', trim: '#4cc9f0', engine: '#52e5b7', shield: '#4cc9f0' }
        : { hull: '#f0d8d8', trim: '#ff7043', engine: '#ef5350', shield: '#f07167' };

      let planet = null;
      let bx = isDefense ? -520 : 520;
      let by = 0;
      let bVx = 0;
      let bVy = 0;
      let orbitalRail = {
        anchorX: bx,
        anchorY: by,
        spinRate: 0.22,
        orbitLabel: 'SIEGE BASTION',
        failed: false
      };

      let defAnchorX = isDefense ? -320 : 320;
      let defAnchorY = 0;
      let atkAnchorX = isDefense ? 680 : -680;
      let atkAnchorY = 0;
      let defAngle = isDefense ? 0 : Math.PI;
      let atkAngle = isDefense ? Math.PI : 0;

      if (isPlanet) {
        planet = new HB.Planet({
          x: 0,
          sunAngle: -0.68
        });
        this.world.planets = [planet];
        this.world.gravitySources = [planet];

        const gsoR = planet.geoSyncRadius || planet.radius + 7600;
        const north = -Math.PI * 0.5;
        const bastionArcRad = 520 / Math.max(gsoR, 1);
        const defArcRad = 180 / Math.max(gsoR, 1);
        const atkArcRad = 2250 / Math.max(gsoR, 1);
        const bastionAngle = north + (isDefense ? -bastionArcRad : bastionArcRad);
        bx = planet.x + Math.cos(bastionAngle) * gsoR;
        by = planet.y + Math.sin(bastionAngle) * gsoR;

        const orbitSpeed =
          typeof planet.getStationOrbitSpeed === 'function'
            ? planet.getStationOrbitSpeed(gsoR)
            : 82;
        const angularSpeed = orbitSpeed / Math.max(gsoR, 1);
        bVx = -Math.sin(bastionAngle) * orbitSpeed;
        bVy = Math.cos(bastionAngle) * orbitSpeed;

        orbitalRail = {
          planet,
          radius: gsoR,
          angle: bastionAngle,
          angularSpeed,
          spinRate: 0.22,
          orbitLabel: 'GSO FORTRESS',
          failed: false
        };

        const defFleetAng = north + (isDefense ? -defArcRad : defArcRad);
        const atkFleetAng = north + (isDefense ? atkArcRad : -atkArcRad);
        const defR = gsoR - 140;
        const atkR = gsoR - 220;
        defAnchorX = planet.x + Math.cos(defFleetAng) * defR;
        defAnchorY = planet.y + Math.sin(defFleetAng) * defR;
        atkAnchorX = planet.x + Math.cos(atkFleetAng) * atkR;
        atkAnchorY = planet.y + Math.sin(atkFleetAng) * atkR;
        defAngle = Math.atan2(atkAnchorY - defAnchorY, atkAnchorX - defAnchorX);
        atkAngle = Math.atan2(by - atkAnchorY, bx - atkAnchorX);
      }

      const bastion = new HB.Ship({
        id: 'siege_bastion',
        name: isDefense ? 'CITADEL AEGIS' : 'IRON BASTION',
        team: bastionTeam,
        isPlayer: false,
        shipDefId: 'siege_bastion_mk1',
        autoSafetyFloor: 0.1,
        x: bx,
        y: by,
        vx: bVx,
        vy: bVy,
        angle: defAngle + Math.PI * 0.25,
        colors: bastionColors,
        orbitalRail
      });
      bastion.controls.shield = true;
      bastion.shieldActive = true;
      this.world.ships.push(bastion);
      if (HB.StationAI) this.world.ais.push(new HB.StationAI(bastion));

      const playerClass = normalizeShipClassId(this.playerShipClass);
      const allyFleet = normalizeFleetMap(this.allyFleet, ALLY_FLEET_MAX, false);
      const enemyFleet = normalizeFleetMap(this.enemyFleet, ENEMY_FLEET_MAX, true, 'fighter_mk1');
      this.playerShipClass = playerClass;
      this.allyFleet = allyFleet;
      this.enemyFleet = enemyFleet;

      const playerAnchorX = isDefense ? defAnchorX : atkAnchorX;
      const playerAnchorY = isDefense ? defAnchorY : atkAnchorY;
      const playerAngle = isDefense ? defAngle : atkAngle;
      const enemyAnchorX = isDefense ? atkAnchorX : defAnchorX;
      const enemyAnchorY = isDefense ? atkAnchorY : defAnchorY;
      const enemyAngle = isDefense ? atkAngle : defAngle;

      const player = this._createPlayerShip(
        playerClass,
        playerAnchorX,
        playerAnchorY,
        playerAngle,
        playerColors
      );
      this.world.ships.push(player);

      const allyFighterTemplates = [
        { weapons: ['ballistic_stream', 'swarm_missile'], subsystems: { reactor: 'fast_recharge', engine: 'agile', armor: 'standard' } },
        { weapons: ['ballistic_stream', 'dumbfire_rocket'], subsystems: { reactor: 'balanced', engine: 'high_speed', armor: 'standard' } },
        { weapons: ['shrapnel_cone', 'dumbfire_rocket'], subsystems: { reactor: 'high_capacity', engine: 'agile', armor: 'heavy' } },
        { weapons: ['shrapnel_cone', 'swarm_missile'], subsystems: { reactor: 'fast_recharge', engine: 'high_speed', armor: 'standard' } }
      ];

      const spawnSiegeFleet = (fleetMap, opts) => {
        const fwdX = Math.cos(opts.angle);
        const fwdY = Math.sin(opts.angle);
        const latX = -fwdY;
        const latY = fwdX;
        const ax = opts.anchorX;
        const ay = opts.anchorY;
        const isEnemyGroup = Boolean(opts.isEnemy);
        const prefix = opts.namePrefix;
        const idPrefix = opts.idPrefix;

        for (let i = 0; i < fleetMap.frigate_mk1; i++) {
          const side = i % 2 === 0 ? -1 : 1;
          const x = ax - fwdX * (110 + i * 75) + latX * (side * (235 + Math.floor(i / 2) * 140));
          const y = ay - fwdY * (110 + i * 75) + latY * (side * (235 + Math.floor(i / 2) * 140));
          const build = isEnemyGroup
            ? this._resolveEnemyFrigateBuild(i)
            : this._resolveAllyPresetBuild('frigate_mk1', i, ['broadside_brawler', 'lance_escort', 'beam_guardian'], {
                reactor: 'balanced',
                engine: 'balanced',
                shield: 'standard',
                armor: 'standard'
              });
          this._spawnShip('frigate_mk1', {
            id: `${idPrefix}_frig_${i + 1}`,
            name: `${prefix}-FRIG-${i + 1}`,
            team: opts.team,
            mountConfigs: build.mountConfigs,
            subsystems: build.subsystems,
            x,
            y,
            angle: opts.angle,
            colors: opts.colors,
            aiOpts: { role: opts.role }
          });
        }

        for (let i = 0; i < fleetMap.corvette_mk1; i++) {
          const side = i % 2 === 0 ? 1 : -1;
          const tier = Math.floor(i / 2);
          const x = ax + fwdX * (40 - tier * 100) + latX * (side * (175 + tier * 120));
          const y = ay + fwdY * (40 - tier * 100) + latY * (side * (175 + tier * 120));
          const build = isEnemyGroup
            ? this._resolveEnemyCorvetteBuild(i)
            : this._resolveAllyPresetBuild('corvette_mk1', i, ['escort_flak', 'siphon_duelist', 'lance_rotary'], {
                reactor: 'balanced',
                engine: 'balanced',
                shield: 'standard',
                armor: 'standard'
              });
          this._spawnShip('corvette_mk1', {
            id: `${idPrefix}_corv_${i + 1}`,
            name: `${prefix}-CORV-${i + 1}`,
            team: opts.team,
            mountConfigs: build.mountConfigs,
            subsystems: build.subsystems,
            x,
            y,
            angle: opts.angle,
            colors: opts.colors,
            aiOpts: { role: opts.role }
          });
        }

        for (let i = 0; i < fleetMap.fighter_mk1; i++) {
          const side = i % 2 === 0 ? -1 : 1;
          const tier = Math.floor(i / 2);
          const x = ax + fwdX * (85 - tier * 95) + latX * (side * (135 + tier * 90));
          const y = ay + fwdY * (85 - tier * 95) + latY * (side * (135 + tier * 90));
          const build = isEnemyGroup
            ? this._resolveEnemyFighterBuild(i)
            : allyFighterTemplates[i % allyFighterTemplates.length];
          this._spawnShip('fighter_mk1', {
            id: `${idPrefix}_f_${i + 1}`,
            name: `${prefix}-0${i + 1}`,
            team: opts.team,
            weaponLoadout: build.weapons,
            subsystems: build.subsystems,
            x,
            y,
            angle: opts.angle,
            colors: opts.colors,
            aiOpts: { role: opts.role }
          });
        }
      };

      spawnSiegeFleet(allyFleet, {
        team: 'player',
        role: isDefense ? 'siege_defender' : 'siege_attacker',
        colors: allyColors,
        anchorX: playerAnchorX,
        anchorY: playerAnchorY,
        angle: playerAngle,
        isEnemy: false,
        namePrefix: isDefense ? 'WARDEN' : 'STRIKER',
        idPrefix: 'siege_ally'
      });

      spawnSiegeFleet(enemyFleet, {
        team: 'enemy',
        role: isDefense ? 'siege_attacker' : 'siege_defender',
        colors: enemyColors,
        anchorX: enemyAnchorX,
        anchorY: enemyAnchorY,
        angle: enemyAngle,
        isEnemy: true,
        namePrefix: isDefense ? 'SIEGE' : 'GARRISON',
        idPrefix: 'siege_enemy'
      });

      // Keep ships cleanly separated from each other and from the Fortress Bastion
      const separateShips = () => {
        const ships = this.world.ships;
        for (let pass = 0; pass < 6; pass++) {
          for (let i = 0; i < ships.length; i++) {
            const a = ships[i];
            const ra = a.body.radius || 24;
            for (let j = i + 1; j < ships.length; j++) {
              const b = ships[j];
              const rb = b.body.radius || 24;
              const dx = b.body.x - a.body.x;
              const dy = b.body.y - a.body.y;
              const d = Math.hypot(dx, dy);
              const minD = ra + rb + 78;
              if (d < minD) {
                const nx = d > 1e-4 ? dx / d : b.team === 'enemy' ? 1 : -1;
                const ny = d > 1e-4 ? dy / d : j % 2 === 0 ? -1 : 1;
                const push = minD - d;
                const aFixed = a.isOrbitalBase || a.isPlayer;
                const bFixed = b.isOrbitalBase || b.isPlayer;
                if (aFixed && !bFixed) {
                  b.body.x += nx * push;
                  b.body.y += ny * push;
                } else if (bFixed && !aFixed) {
                  a.body.x -= nx * push;
                  a.body.y -= ny * push;
                } else if (!aFixed && !bFixed) {
                  a.body.x -= nx * push * 0.5;
                  a.body.y -= ny * push * 0.5;
                  b.body.x += nx * push * 0.5;
                  b.body.y += ny * push * 0.5;
                }
              }
            }
          }
        }
      };
      separateShips();

      const spawnZones = [
        { x: bx, y: by, clearRadius: 360 },
        { x: playerAnchorX, y: playerAnchorY, clearRadius: 380 },
        { x: enemyAnchorX, y: enemyAnchorY, clearRadius: 380 }
      ];
      for (let i = 0; i < this.world.ships.length; i++) {
        const sh = this.world.ships[i];
        spawnZones.push({
          x: sh.body.x,
          y: sh.body.y,
          clearRadius: (sh.body.radius || 30) + 210
        });
      }

      if (planet) {
        // Push any mobile ship safely above the atmosphere before orbital drift
        for (let i = 0; i < this.world.ships.length; i++) {
          const sh = this.world.ships[i];
          if (sh.isOrbitalBase) continue;
          const dx = sh.body.x - planet.x;
          const dy = sh.body.y - planet.y;
          const d = Math.hypot(dx, dy);
          const minD = (planet.atmosphereRadius || 3480) + (sh.body.radius || 24) + 280;
          if (d < minD) {
            const ang = d > 1 ? Math.atan2(dy, dx) : -Math.PI * 0.5;
            sh.body.x = planet.x + Math.cos(ang) * minD;
            sh.body.y = planet.y + Math.sin(ang) * minD;
          }
        }
        separateShips();
        this._applyInitialOrbitalDrift(this.world.ships, planet, 76);
        this._spawnOrbitalBases(planet, { isSiege: true, spawnZones });
        if (HB.AsteroidFieldGenerator && HB.AsteroidFieldGenerator.generateOrbitalRing) {
          this.world.asteroids = HB.AsteroidFieldGenerator.generateOrbitalRing(planet, { spawnZones });
        }
      } else if (this.arenaMode === 'asteroids' && HB.AsteroidFieldGenerator) {
        this.world.asteroids = HB.AsteroidFieldGenerator.generateSkirmishField({ spawnZones });
        for (let sIdx = 0; sIdx < this.world.ships.length; sIdx++) {
          const sh = this.world.ships[sIdx];
          if (!sh || sh.isOrbitalBase) continue;
          const shRad = sh.body.radius || 24;
          for (let pass = 0; pass < 3; pass++) {
            for (let aIdx = 0; aIdx < this.world.asteroids.length; aIdx++) {
              const ast = this.world.asteroids[aIdx];
              if (!ast || !ast.alive) continue;
              const dx = sh.body.x - ast.body.x;
              const dy = sh.body.y - ast.body.y;
              const d = Math.hypot(dx, dy);
              const minD = ast.radius + shRad + 70;
              if (d < minD) {
                const pushAng = d > 1 ? Math.atan2(dy, dx) : 0;
                sh.body.x = ast.body.x + Math.cos(pushAng) * minD;
                sh.body.y = ast.body.y + Math.sin(pushAng) * minD;
              }
            }
          }
        }
        separateShips();
      }

      this.world.siege = {
        active: true,
        side: isDefense ? 'defense' : 'offense',
        durationPreset: this.siegeDuration,
        bastion,
        bastionTeam,
        timeTotal,
        timeRemaining: timeTotal,
        deorbitAlerted: false
      };

      return player;
    },

    /** Advance Orbital Siege timer and crippled Bastion station-keeping alerts */
    _updateSiege(dt) {
      const s = this.world.siege;
      if (!s || !s.active) return;
      s.timeRemaining = Math.max(0, s.timeRemaining - dt);

      const b = s.bastion;
      if (b && b.alive && b.orbitalRail && b.orbitalRail.failed && !s.deorbitAlerted) {
        s.deorbitAlerted = true;
        const msg = b.orbitalRail.planet
          ? 'STATION-KEEPING LOST · DE-ORBITING!'
          : 'BASTION SHIELDS FAILED!';
        this.effects.spawnCallout(b.body.x, b.body.y - 68, msg, '#ff7043', 1.32);
        this.camera.addShake(0.45);
      }
    },

    /** Build detailed Victory/Defeat summary for Orbital Siege missions */
    _buildSiegeOutcome(won) {
      const s = this.world.siege;
      if (!s) return null;
      const b = s.bastion;
      const hullPct = b && b.alive ? Math.max(1, Math.round((b.hull / b.maxHull) * 100)) : 0;
      const remSec = Math.max(0, Math.ceil(s.timeRemaining || 0));
      const mins = Math.floor(remSec / 60);
      const secs = remSec % 60;
      const timeStr = `${mins}:${secs < 10 ? '0' : ''}${secs}`;
      const playerAlive = this.world.player && this.world.player.alive;

      if (!playerAlive) {
        return {
          eyebrow: s.side === 'defense' ? 'COMMANDER LOST' : 'ASSAULT FLAGSHIP LOST',
          heading: 'DEFEAT',
          summary: `Your flagship was destroyed. Bastion integrity: ${hullPct}% · Clock remaining: ${timeStr}.`
        };
      }

      if (s.side === 'defense') {
        if (won) {
          const byTimer = remSec <= 0;
          return {
            eyebrow: byTimer ? 'BASTION HELD · SIEGE BROKEN' : 'SIEGE FLEET ANNIHILATED',
            heading: 'VICTORY',
            summary: byTimer
              ? `${b.name} survived the assault with ${hullPct}% hull integrity.`
              : `All hostile siege ships destroyed with ${timeStr} left on the clock (${b.name} at ${hullPct}% hull).`
          };
        }
        return {
          eyebrow: 'FORTRESS BASTION LOST',
          heading: 'DEFEAT',
          summary: `${b ? b.name : 'Citadel Aegis'} was destroyed with ${timeStr} remaining in the siege.`
        };
      }

      // OFFENSE · SIEGE
      if (won) {
        return {
          eyebrow: 'FORTRESS BASTION DESTROYED',
          heading: 'VICTORY',
          summary: `${b ? b.name : 'Iron Bastion'} neutralized with ${timeStr} to spare!`
        };
      }
      return {
        eyebrow: 'SIEGE TIMER EXPIRED',
        heading: 'DEFEAT',
        summary: `${b ? b.name : 'Iron Bastion'} held out at ${hullPct}% hull integrity when reinforcements arrived.`
      };
    },

    /** Build detailed Victory/Defeat summary for Convoy Escort missions */
    _buildConvoyOutcome(won) {
      const c = this.world.convoy;
      if (!c) return null;
      const raidScore = c.attackerScore;
      const saved = c.freightersSafe;
      const playerAlive = this.world.player && this.world.player.alive;

      if (!playerAlive) {
        return {
          eyebrow: c.side === 'raid' ? 'RAIDER DESTROYED' : 'ESCORT DESTROYED',
          heading: 'DEFEAT',
          summary: `Your ship was lost. RAID SCORE: ${raidScore} / 3 Freighters Destroyed · ${saved} / 3 Docked Safe.`
        };
      }

      if (c.side === 'raid') {
        if (raidScore >= 3) {
          return {
            eyebrow: 'TOTAL RAID VICTORY (3 / 3)',
            heading: 'VICTORY',
            summary: `All 3 Convoy Freighters destroyed! RAID SCORE: 3 / 3 FREIGHTERS DESTROYED.`
          };
        }
        if (raidScore === 2) {
          return {
            eyebrow: 'PARTIAL RAID VICTORY (2 / 3)',
            heading: 'VICTORY',
            summary: `Convoy crippled! RAID SCORE: 2 / 3 FREIGHTERS DESTROYED · 1 / 3 Escaped to Starbase.`
          };
        }
        return {
          eyebrow: `CONVOY ESCAPED (${raidScore} / 3)`,
          heading: 'DEFEAT',
          summary: `The convoy reached the Starbase sanctuary. RAID SCORE: ${raidScore} / 3 DESTROYED · ${saved} / 3 Docked Safe.`
        };
      }

      // ESCORT side
      if (won) {
        return {
          eyebrow: saved === 3 ? 'PERFECT ESCORT (3 / 3 SAVED)' : `CONVOY SAVED (${saved} / 3 DOCKED)`,
          heading: 'VICTORY',
          summary: `CONVOY SAVED: ${saved} / 3 DOCKED SAFE · RAID SCORE: ${raidScore} / 3.`
        };
      }
      return {
        eyebrow: 'CONVOY WIPED OUT',
        heading: 'DEFEAT',
        summary: `All 3 Freighters were lost before reaching the Starbase. RAID SCORE: ${raidScore} / 3.`
      };
    },

    /** Advance Convoy docking, progress telemetry, Starbase defense turrets, and Escort Raider waves */
    _updateConvoy(dt) {
      const convoy = this.world.convoy;
      if (!convoy || !convoy.active) return;

      const sb = convoy.starbase;
      const ships = this.world.ships;

      // 1. Check Freighter docking into Friendly Starbase safety perimeter (260m)
      let maxProgress = 0;
      let anyAliveFreighter = false;
      let leadDistToBase = Infinity;

      for (let i = 0; i < convoy.freighters.length; i++) {
        const f = convoy.freighters[i];
        if (!f) continue;
        if (!f.alive) {
          if (f.dockedSafe) maxProgress = Math.max(maxProgress, 1);
          continue;
        }
        anyAliveFreighter = true;
        const distToBase = HB.Math.dist(f.body.x, f.body.y, sb.x, sb.y);
        if (distToBase < leadDistToBase) {
          leadDistToBase = distToBase;
        }
        if (distToBase <= sb.safetyRadius) {
          f.dockedSafe = true;
          f.alive = false;
          f._convoyResolved = true;
          f.convoyStatus = 'SAFE';
          convoy.freightersSafe += 1;
          this.effects.spawnDockWarpFlash(f.body.x, f.body.y);
          this.effects.spawnCallout(f.body.x, f.body.y, 'DOCKED SAFE!', '#52e5b7', 1.25);
          this.audio.playDockSafe(f.body.x, f.body.y, this.camera);
          maxProgress = 1;
        } else {
          const p = this._computeConvoyPointProgress(convoy, f.body.x, f.body.y);
          if (p > maxProgress) maxProgress = p;
        }
      }

      convoy.finalApproach = Boolean(anyAliveFreighter && leadDistToBase < sb.safetyRadius + 420);
      convoy.progress = anyAliveFreighter ? maxProgress : convoy.freightersSafe > 0 ? 1 : convoy.progress;
      const remainingDist = Math.max(0, (1 - convoy.progress) * convoy.routeLength);
      convoy.estTimeRemaining = anyAliveFreighter
        ? remainingDist / Math.max(convoy.cruiseSpeed || 50, 1)
        : 0;

      // 2. Automated Starbase Defense Turrets (2 turrets, 520m range vs Raiders near the Starbase!)
      if (sb && sb.turrets) {
        const baseWeapon = HB.Data.getWeapon('ballistic_stream');
        for (let tIdx = 0; tIdx < sb.turrets.length; tIdx++) {
          const tur = sb.turrets[tIdx];
          tur.cooldown = Math.max(0, tur.cooldown - dt);
          const wx = sb.x + tur.localX;
          const wy = sb.y + tur.localY;

          let bestRaider = null;
          let bestDist = 520;
          for (let sIdx = 0; sIdx < ships.length; sIdx++) {
            const sh = ships[sIdx];
            if (!sh.alive || !HB.Targeting.isHostileTeam(sb.team, sh.team, this.world.diplomacy)) continue;
            const d = HB.Math.dist(wx, wy, sh.body.x, sh.body.y);
            if (d < bestDist) {
              bestDist = d;
              bestRaider = sh;
            }
          }

          if (bestRaider) {
            const leadT = HB.Math.clamp(bestDist / 580, 0, 0.9);
            const aimX = bestRaider.body.x + bestRaider.body.vx * leadT;
            const aimY = bestRaider.body.y + bestRaider.body.vy * leadT;
            const targetAngle = Math.atan2(aimY - wy, aimX - wx);
            const delta = HB.Math.angleDelta(tur.angle, targetAngle);
            tur.angle = HB.Math.normalizeAngle(tur.angle + HB.Math.clamp(delta, -3.5 * dt, 3.5 * dt));

            if (tur.cooldown <= 0 && Math.abs(delta) < 0.28) {
              tur.cooldown = 0.72;
              const proj = new HB.Projectile({
                owner: null,
                team: sb.team,
                weapon: baseWeapon,
                target: null,
                x: wx + Math.cos(tur.angle) * 20,
                y: wy + Math.sin(tur.angle) * 20,
                angle: tur.angle,
                inheritVx: 0,
                inheritVy: 0
              });
              this.world.projectiles.push(proj);
              this.effects.spawnMuzzleFlash(wx + Math.cos(tur.angle) * 20, wy + Math.sin(tur.angle) * 20, tur.angle, '#52e5b7', 12);
              this.audio.playWeaponFire(baseWeapon, 1.5, wx, wy, this.camera);
            }
          }
        }
      }

      // 3. Staggered Raider Ambush Waves (in ESCORT mode)
      if (convoy.side === 'escort' && anyAliveFreighter && !convoy.finalApproach) {
        const curTimer =
          convoy.nextWaveTimer !== undefined ? convoy.nextWaveTimer : convoy.waveTimer || 0;
        const nextVal = curTimer - dt;
        convoy.nextWaveTimer = nextVal;
        convoy.waveTimer = nextVal;
        if (convoy.nextWaveTimer <= 0) {
          let aliveEnemies = 0;
          for (let i = 0; i < ships.length; i++) {
            if (ships[i].team === 'enemy' && ships[i].alive) aliveEnemies++;
          }
          if (aliveEnemies < 4) {
            const enemyColors = {
              hull: '#e8d8d8',
              trim: '#ef5350',
              engine: '#ff8a4c',
              shield: '#f07167'
            };
            this._spawnConvoyRaiderWave(convoy, enemyColors, false);
            convoy.nextWaveTimer = 56;
            convoy.waveTimer = 56;
          } else {
            convoy.nextWaveTimer = 10;
            convoy.waveTimer = 10;
          }
        }
      }
    },

    _initMatchEntities() {
      this.effects.clear();
      this.world.projectiles.length = 0;
      this.world.vortices.length = 0;
      if (this.world.plasmaClouds) this.world.plasmaClouds.length = 0;
      else this.world.plasmaClouds = [];
      if (this.world.decoys) this.world.decoys.length = 0;
      else this.world.decoys = [];
      if (this.world.tractorBeams) this.world.tractorBeams.length = 0;
      else this.world.tractorBeams = [];
      if (this.world.ppdVolleys) this.world.ppdVolleys.length = 0;
      else this.world.ppdVolleys = [];
      if (this.world.ppdWaves) this.world.ppdWaves.length = 0;
      else this.world.ppdWaves = [];
      this.world.ships.length = 0;
      this.world.ais.length = 0;
      this.world.asteroids = [];
      this.world.planets = [];
      this.world.gravitySources = [];
      this.world.convoy = null;
      this.world.siege = null;
      this.world.survival = null;
      this.matchStats = this._createEmptyStats();
      this.endDelayTimer = 0;
      this.playerShieldToggled = false;
      this.mouseLeftDown = false;
      this.mouseRightDown = false;
      this.lockedTargetId = null;
      this.world.lockedTarget = null;
      this.world.fleetOrder = 'escort';
      this.world.tacticalPaused = false;
      this.world.showTacticalArcs = this.showTacticalArcs;

      this.world.gameMode = this.gameMode;
      this.world.arenaMode = this.arenaMode;
      this.world.convoyArena = this.convoyArena;
      this.world.playerFaction = this.playerFaction;
      this.world.enemyFaction = this.enemyFaction;
      this.world.unionPresence = this.unionPresence;
      this.world.unionPlatform = null;
      this.world.diplomacy = {
        unionHostileToPlayer: this.unionPresence === 'hostile',
        unionHostileToEnemy: this.unionPresence === 'hostile',
        unionWarnPlayer: false,
        unionWarnEnemy: false,
        playerPerimeterTimer: 0,
        enemyPerimeterTimer: 0,
        unionPerimeterRadius: 460
      };
      this.world.allyAiDifficulty = this.allyAiDifficulty;
      this.world.enemyAiDifficulty = this.enemyAiDifficulty;
      this.world.aiDifficulty = this.enemyAiDifficulty;

      const pFac = HB.Factions ? HB.Factions.getFaction(this.playerFaction) : null;
      const eFac = HB.Factions ? HB.Factions.getFaction(this.enemyFaction) : null;
      const pCols = (pFac && pFac.colors) || {};
      const eCols = (eFac && eFac.colors) || {};
      const playerColors = {
        hull: '#dce8f5',
        trim: pCols.accent || '#4cc9f0',
        engine: pCols.engine || '#38bdf8',
        boost: pCols.boost || '#ffd166',
        shield: pCols.shield || '#38bdf8'
      };
      const allyColors = {
        hull: '#cfe6f5',
        trim: pCols.secondary || '#52e5b7',
        engine: pCols.engine || '#52e5b7',
        boost: pCols.boost || '#ffd166',
        shield: pCols.shield || '#52e5b7'
      };
      const enemyColors = {
        hull: '#e8d8d8',
        trim: eCols.accent || '#ef5350',
        engine: eCols.engine || '#f59e0b',
        boost: eCols.boost || '#fde047',
        shield: eCols.shield || '#f59e0b'
      };

      let player;
      let defaultZoom = 1.0;

      if (this.gameMode === 'convoy') {
        this.world.matchupMode = `convoy_${this.convoySide}`;
        player = this._initConvoyMission(playerColors, allyColors, enemyColors);
        defaultZoom =
          this.convoyHull === 'frigate_mk1'
            ? 0.26
            : this.convoyHull === 'corvette_mk1'
              ? 0.48
              : this.convoyHull === 'bomber_mk1'
                ? 0.84
                : 1.00;
      } else if (this.gameMode === 'siege') {
        this.world.matchupMode = `siege_${this.siegeSide}`;
        player = this._initSiegeMission(playerColors, allyColors, enemyColors);
        defaultZoom =
          this.arenaMode === 'planet'
            ? this.playerShipClass === 'cruiser_mk1'
              ? 0.13
              : this.playerShipClass === 'destroyer_mk1'
                ? 0.17
                : this.playerShipClass === 'frigate_mk1'
                  ? 0.23
                  : this.playerShipClass === 'corvette_mk1'
                    ? 0.43
                    : this.playerShipClass === 'bomber_mk1'
                      ? 0.78
                      : 0.95
            : this.playerShipClass === 'cruiser_mk1'
              ? 0.15
              : this.playerShipClass === 'destroyer_mk1'
                ? 0.19
                : this.playerShipClass === 'frigate_mk1'
                  ? 0.26
                  : this.playerShipClass === 'corvette_mk1'
                    ? 0.48
                    : this.playerShipClass === 'bomber_mk1'
                      ? 0.84
                      : 1.02;
      } else if (this.gameMode === 'survival') {
        this.world.matchupMode = `survival_${this.survivalMode}`;
        player = this._initSurvivalMission(playerColors, allyColors, enemyColors);
        defaultZoom =
          this.arenaMode === 'planet'
            ? this.playerShipClass === 'cruiser_mk1'
              ? 0.13
              : this.playerShipClass === 'destroyer_mk1'
                ? 0.17
                : this.playerShipClass === 'frigate_mk1'
                  ? 0.23
                  : this.playerShipClass === 'corvette_mk1'
                    ? 0.43
                    : this.playerShipClass === 'bomber_mk1'
                      ? 0.78
                      : 0.95
            : this.playerShipClass === 'cruiser_mk1'
              ? 0.15
              : this.playerShipClass === 'destroyer_mk1'
                ? 0.19
                : this.playerShipClass === 'frigate_mk1'
                  ? 0.26
                  : this.playerShipClass === 'corvette_mk1'
                    ? 0.48
                    : this.playerShipClass === 'bomber_mk1'
                      ? 0.84
                      : 1.02;
      } else {
        const playerClass = normalizeShipClassId(this.playerShipClass);
        const allyFleet = normalizeFleetMap(this.allyFleet, ALLY_FLEET_MAX, false);
        const enemyFleet = normalizeFleetMap(this.enemyFleet, ENEMY_FLEET_MAX, true, 'corvette_mk1');

        this.playerShipClass = playerClass;
        this.allyFleet = allyFleet;
        this.enemyFleet = enemyFleet;
        this.world.matchupMode = this.matchupMode;

        defaultZoom =
          playerClass === 'cruiser_mk1'
            ? 0.15
            : playerClass === 'destroyer_mk1'
              ? 0.19
              : playerClass === 'frigate_mk1'
                ? 0.26
                : playerClass === 'corvette_mk1'
                  ? 0.48
                  : playerClass === 'bomber_mk1'
                    ? 0.85
                    : 1.05;

        const playerDef = HB.Data.getShipDef(playerClass);
        const enemyPrimaryDef = HB.Data.getShipDef(getPrimaryEnemyClass(enemyFleet));
        const hasAnyCruiser =
          playerClass === 'cruiser_mk1' ||
          (allyFleet.cruiser_mk1 || 0) > 0 ||
          (enemyFleet.cruiser_mk1 || 0) > 0;
        const hasAnyDestroyer =
          playerClass === 'destroyer_mk1' ||
          (allyFleet.destroyer_mk1 || 0) > 0 ||
          (enemyFleet.destroyer_mk1 || 0) > 0;
        const hasAnyFrigate =
          playerClass === 'frigate_mk1' ||
          allyFleet.frigate_mk1 > 0 ||
          enemyFleet.frigate_mk1 > 0;
        const hasAnyCorvette =
          playerClass === 'corvette_mk1' ||
          allyFleet.corvette_mk1 > 0 ||
          enemyFleet.corvette_mk1 > 0;
        const maxScale = hasAnyCruiser
          ? 9
          : hasAnyDestroyer
            ? 7
            : hasAnyFrigate
              ? 6
              : hasAnyCorvette
                ? 3
                : 1;

        // Tactical lead-up:
        // - Campaign missions start enemies on PATROL ~11.2km out for a 20s+ tactical approach + arrival story beat
        // - Skirmish sandbox uses ~12-16s head-on max-thrust closing time scaled cleanly for 1800px Cruisers
        const closingSpeed =
          ((playerDef && playerDef.maxCruiseSpeed) || 350) +
          ((enemyPrimaryDef && enemyPrimaryDef.maxCruiseSpeed) || 350);
        const baseX = this.campaignActive
          ? Math.round(HB.Math.clamp(closingSpeed * 7.8 + 750, 3200, 5600))
          : Math.round(
              HB.Math.clamp(
                closingSpeed * 6.0 + (hasAnyCruiser ? 2200 : hasAnyDestroyer ? 1150 : hasAnyFrigate ? 750 : 350),
                2400,
                5200
              )
            );

        // 1. Spawn Player Flagship on the left facing East (angle 0)
        player = this._createPlayerShip(playerClass, -baseX, 0, 0, playerColors);
        this.world.ships.push(player);

        // 2. Spawn ALL Allied Escort Ships from this.allyFleet
        this._spawnSkirmishAllyFleet(player, playerDef, allyFleet, baseX, pFac, allyColors);

        // 3. Spawn ALL Enemy Ships from this.enemyFleet
        this._spawnSkirmishEnemyFleet(enemyFleet, baseX, eFac, enemyColors);

        // 3c-2. Aravel Union 3rd-Team Neutral/Territorial or Hostile Detachment (when enabled)
        if (this.unionPresence && this.unionPresence !== 'none') {
          this._spawnUnionDetachment(maxScale);
        }

        // 3d-5. Non-overlap separation, spawn clearance bubbles & planet/asteroid arena setup
        defaultZoom = this._initArenaEnvironment(playerClass, baseX, maxScale, defaultZoom);
      }

      this._initCampaignMatchHooks(player);

      // Universal pass: attach diplomacy ref to every spawned ship across all modes
      for (let i = 0; i < this.world.ships.length; i++) {
        const sh = this.world.ships[i];
        if (sh) sh._diplomacy = this.world.diplomacy;
      }

      this.world.player = player;
      this._computeInitialIntelBearing();
      this._updateSensorDetection(0, true);
      this._syncPrimaryEnemyRef();

      this.camera.defaultZoom = defaultZoom;
      this.camera.snapTo(player.body.x, player.body.y, defaultZoom);
      this.hud.bindPlayerWeapons(player);
      if (typeof this.hud.bindConvoyHud === 'function') {
        this.hud.bindConvoyHud(this.world.convoy);
      }
      if (this.telemetry && !(this.aptitudeTest && this.aptitudeTest.active)) {
        const sortie = this.activeCampaignSortie;
        const m = sortie && sortie.mission;
        const pPreset =
          this.playerShipClass === 'cruiser_mk1'
            ? this.selectedCruiserPreset
            : this.playerShipClass === 'destroyer_mk1'
              ? this.selectedDestroyerPreset
              : this.playerShipClass === 'frigate_mk1'
                ? this.selectedFrigatePreset
                : this.playerShipClass === 'corvette_mk1'
                  ? this.selectedCorvettePreset
                  : this.playerShipClass === 'bomber_mk1'
                    ? this.selectedBomberPreset
                    : this.selectedFighterPreset;
        this.telemetry.startMatch({
          world: this.world,
          campaignActive: Boolean(this.campaignActive),
          gameMode: this.gameMode,
          matchupId: this.matchupMode || null,
          missionTitle: m ? `${m.code} ${m.title}` : null,
          arenaMode: this.arenaMode,
          aiDifficulty: this.enemyAiDifficulty || this.aiDifficulty || 'veteran',
          playerPresetId: pPreset || null,
          enemyPresetId: this.enemyPreset || null
        });
      }
      this.hud.update(this.world, this.camera);
    },

    _spawnSkirmishAllyFleet(player, playerDef, allyFleet, baseX, pFac, allyColors) {
      const playerRad = playerDef.radius || 24;

      // 2. Spawn ALL Allied Escort Ships from this.allyFleet (Cruisers, Destroyers, Frigates, Corvettes, Bombers, Fighters)
      const pShipNames = (pFac && pFac.shipNames) || {};
      const allyCruisName = (pShipNames.cruiser_mk1 || 'SOVEREIGN').toUpperCase();
      const allyDestName = (pShipNames.destroyer_mk1 || 'VALKYRIE').toUpperCase();
      const allyFrigName = (pShipNames.frigate_mk1 || 'AEGIS').toUpperCase();
      const allyCorvName = (pShipNames.corvette_mk1 || 'VANGUARD').toUpperCase();
      const allyBombName = (pShipNames.bomber_mk1 || 'HARRIER').toUpperCase();
      const allyFightName = (pShipNames.fighter_mk1 || 'WINGMAN').toUpperCase();

      const playerClear = Math.max(
        playerRad + 65,
        ((player.def && player.def.shieldRadius) || playerRad) + 55
      );

      // 2a0. Allied Cruisers (0..1) heavy capital line anchor
      const allyCruisPresets = ['line_breaker', 'lance_command'];
      const allyCruisDef = HB.Data.getShipDef('cruiser_mk1');
      const allyCruisRad = (allyCruisDef && (allyCruisDef.shieldRadius || allyCruisDef.radius)) || 380;
      for (let i = 0; i < (allyFleet.cruiser_mk1 || 0); i++) {
        const build = this._resolveAllyPresetBuild('cruiser_mk1', i, allyCruisPresets, {
          reactor: 'balanced',
          engine: 'balanced',
          shield: 'standard',
          armor: 'heavy'
        });
        this._spawnShip('cruiser_mk1', {
          id: `ally_cruiser_${i + 1}`,
          name: `${allyCruisName}-A${i + 1}`,
          team: 'player',
          mountConfigs: build.mountConfigs,
          subsystems: build.subsystems,
          x: -baseX - (playerClear + allyCruisRad + 120),
          y: i === 0 ? -(playerClear + allyCruisRad + 40) : (playerClear + allyCruisRad + 40),
          angle: 0,
          colors: allyColors
        });
      }

      // 2a1. Allied Destroyers (0..1) stealth capital hunter wing
      const allyDestPresets = ['ghost_sub', 'rail_lancer'];
      const allyDestDef = HB.Data.getShipDef('destroyer_mk1');
      const allyDestRad = (allyDestDef && (allyDestDef.shieldRadius || allyDestDef.radius)) || 240;
      for (let i = 0; i < (allyFleet.destroyer_mk1 || 0); i++) {
        const build = this._resolveAllyPresetBuild('destroyer_mk1', i, allyDestPresets, {
          reactor: 'balanced',
          engine: 'high_speed',
          shield: 'standard',
          armor: 'standard'
        });
        this._spawnShip('destroyer_mk1', {
          id: `ally_destroyer_${i + 1}`,
          name: `${allyDestName}-A${i + 1}`,
          team: 'player',
          mountConfigs: build.mountConfigs,
          subsystems: build.subsystems,
          x: -baseX - (playerClear + allyDestRad + 95),
          y: i === 0 ? (playerClear + allyDestRad + 35) : -(playerClear + allyDestRad + 35),
          angle: 0,
          colors: allyColors
        });
      }

      // 2a. Allied Frigates (0..1) staggered flank-astern support (off-axis so faster frigates never clip flagship stern)
      const allyFrigPresets = ['lance_escort', 'broadside_brawler'];
      const allyFrigDef = HB.Data.getShipDef('frigate_mk1');
      const allyFrigRad = (allyFrigDef && (allyFrigDef.shieldRadius || allyFrigDef.radius)) || 178;
      for (let i = 0; i < allyFleet.frigate_mk1; i++) {
        const build = this._resolveAllyPresetBuild('frigate_mk1', i, allyFrigPresets, {
          reactor: 'balanced',
          engine: 'balanced',
          shield: 'wide_arc',
          armor: 'heavy'
        });
        this._spawnShip('frigate_mk1', {
          id: `ally_frigate_${i + 1}`,
          name: `${allyFrigName}-A${i + 1}`,
          team: 'player',
          mountConfigs: build.mountConfigs,
          subsystems: build.subsystems,
          x: -baseX - (playerClear + allyFrigRad + 85),
          y: i === 0 ? -(playerClear + allyFrigRad + 35) : (i % 2 === 1 ? (playerClear + allyFrigRad + 35) : -(playerClear + allyFrigRad * 2 + 120)),
          angle: 0,
          colors: allyColors
        });
      }

      // 2b. Allied Corvettes (0..2) flanking upper/lower mid-line
      const allyCorvPresets = ['escort_flak', 'lance_rotary'];
      const allyCorvY = Math.max(260, playerClear + 175);
      const allyCorvX = -baseX - Math.max(145, playerClear * 0.45);
      for (let i = 0; i < allyFleet.corvette_mk1; i++) {
        const build = this._resolveAllyPresetBuild('corvette_mk1', i, allyCorvPresets, {
          reactor: 'balanced',
          engine: 'balanced',
          shield: 'standard',
          armor: 'standard'
        });
        const sideSign = i % 2 === 0 ? -1 : 1;
        this._spawnShip('corvette_mk1', {
          id: `ally_corvette_${i + 1}`,
          name: `${allyCorvName}-A${i + 1}`,
          team: 'player',
          mountConfigs: build.mountConfigs,
          subsystems: build.subsystems,
          x: allyCorvX,
          y: sideSign * allyCorvY,
          angle: 0,
          colors: allyColors
        });
      }

      // 2b2. Allied Strike Bombers (0..3) in heavy strike echelon behind flanks
      const allyBomberPresets = ['torpedo_striker', 'shield_breaker', 'salvo_carpet'];
      for (let i = 0; i < (allyFleet.bomber_mk1 || 0); i++) {
        const build = this._resolveAllyPresetBuild('bomber_mk1', i, allyBomberPresets, {
          reactor: 'high_capacity',
          engine: 'high_speed',
          armor: 'heavy'
        });
        const sideSign = i % 2 === 0 ? -1 : 1;
        const tier = Math.floor(i / 2);
        this._spawnShip('bomber_mk1', {
          id: `ally_bomber_${i + 1}`,
          name: `${allyBombName}-B${i + 1}`,
          team: 'player',
          mountConfigs: build.mountConfigs,
          subsystems: build.subsystems,
          x: -baseX - Math.max(95, playerClear * 0.3) - tier * 110,
          y: sideSign * (Math.max(195, playerClear + 105) + tier * 130),
          angle: 0,
          colors: allyColors
        });
      }

      // 2c. Allied Fighters (0..4) in crisp staggered wingman echelon
      const allyFighterTemplates = [
        {
          weapons: ['ballistic_stream', 'swarm_missile'],
          subsystems: { reactor: 'fast_recharge', engine: 'agile', armor: 'standard' }
        },
        {
          weapons: ['ballistic_stream', 'dumbfire_rocket'],
          subsystems: { reactor: 'balanced', engine: 'high_speed', armor: 'standard' }
        },
        {
          weapons: ['shrapnel_cone', 'dumbfire_rocket'],
          subsystems: { reactor: 'high_capacity', engine: 'agile', armor: 'heavy' }
        },
        {
          weapons: ['shrapnel_cone', 'swarm_missile'],
          subsystems: { reactor: 'fast_recharge', engine: 'high_speed', armor: 'standard' }
        }
      ];
      const fLatBase = Math.max(150, playerClear + 75);
      const allyFighterSlots = [
        { x: -baseX + Math.min(80, playerRad * 0.3), y: -fLatBase },
        { x: -baseX + Math.min(80, playerRad * 0.3), y: fLatBase },
        { x: -baseX - Math.max(145, playerClear * 0.5), y: -(fLatBase + 150) },
        { x: -baseX - Math.max(145, playerClear * 0.5), y: fLatBase + 150 }
      ];
      for (let i = 0; i < allyFleet.fighter_mk1; i++) {
        const tpl = allyFighterTemplates[i % allyFighterTemplates.length];
        const slot = allyFighterSlots[i] || { x: -baseX - 240, y: (i % 2 === 0 ? -1 : 1) * 380 };
        this._spawnShip('fighter_mk1', {
          id: `ally_wing_${i + 1}`,
          name: `${allyFightName}-A${i + 1}`,
          team: 'player',
          weaponLoadout: tpl.weapons.slice(),
          subsystems: Object.assign({}, tpl.subsystems),
          x: slot.x,
          y: slot.y,
          angle: 0,
          colors: allyColors
        });
      }
    },

    _spawnSkirmishEnemyFleet(enemyFleet, baseX, eFac, enemyColors) {
      const eShipNames = (eFac && eFac.shipNames) || {};
      const enemyCruisName = (eShipNames.cruiser_mk1 || 'IMPERATOR').toUpperCase();
      const enemyDestName = (eShipNames.destroyer_mk1 || 'VINDICATOR').toUpperCase();
      const enemyFrigName = (eShipNames.frigate_mk1 || 'REGENT').toUpperCase();
      const enemyCorvName = (eShipNames.corvette_mk1 || 'SIGNET').toUpperCase();
      const enemyBombName = (eShipNames.bomber_mk1 || 'HALBERD').toUpperCase();
      const enemyFightName = (eShipNames.fighter_mk1 || 'SCEPTRE').toUpperCase();

      // 3. Spawn ALL Enemy Ships from this.enemyFleet in tiered battle formation facing West (Math.PI)
      const nEnemyCruis = enemyFleet.cruiser_mk1 || 0;
      const nEnemyDest = enemyFleet.destroyer_mk1 || 0;
      const nEnemyFrig = enemyFleet.frigate_mk1;
      const nEnemyCorv = enemyFleet.corvette_mk1;
      const nEnemyBomb = enemyFleet.bomber_mk1 || 0;
      const nEnemyFight = enemyFleet.fighter_mk1;
      const totalEnemies =
        nEnemyCruis + nEnemyDest + nEnemyFrig + nEnemyCorv + nEnemyBomb + nEnemyFight;
      const hasEnemyWarships =
        nEnemyCruis > 0 || nEnemyDest > 0 || nEnemyFrig > 0 || nEnemyCorv > 0;

      // 3a0. Enemy Cruisers (0..2) — Heavy Capital Line Anchor
      if (nEnemyCruis > 0) {
        const cruisX =
          baseX + (nEnemyDest > 0 || nEnemyFrig > 0 || nEnemyCorv > 0 || nEnemyFight > 0 ? 1150 : 0);
        const cruisPositions =
          nEnemyCruis === 1
            ? [{ x: cruisX, y: 0 }]
            : [
                { x: cruisX, y: -1020 },
                { x: cruisX, y: 1020 }
              ];
        for (let i = 0; i < cruisPositions.length; i++) {
          const pos = cruisPositions[i];
          const eBuild = this._resolveEnemyCruiserBuild(i);
          this._spawnShip('cruiser_mk1', {
            id: nEnemyCruis === 1 ? 'enemy_cruiser' : `enemy_cruiser_${i + 1}`,
            name: nEnemyCruis === 1 ? `${enemyCruisName}-01` : `${enemyCruisName}-0${i + 1}`,
            team: 'enemy',
            mountConfigs: eBuild.mountConfigs,
            subsystems: eBuild.subsystems,
            x: pos.x,
            y: pos.y,
            angle: Math.PI,
            colors: enemyColors
          });
        }
      }

      // 3a1. Enemy Destroyers (0..2) — Twin-Prow Stealth Hunters
      if (nEnemyDest > 0) {
        const destX =
          baseX + (nEnemyCruis > 0 ? -360 : nEnemyFrig > 0 || nEnemyCorv > 0 || nEnemyFight > 0 ? 440 : 0);
        const destPositions =
          nEnemyDest === 1
            ? [{ x: destX, y: 0 }]
            : [
                { x: destX, y: -620 },
                { x: destX, y: 620 }
              ];
        for (let i = 0; i < destPositions.length; i++) {
          const pos = destPositions[i];
          const eBuild = this._resolveEnemyDestroyerBuild(i);
          this._spawnShip('destroyer_mk1', {
            id: nEnemyDest === 1 ? 'enemy_destroyer' : `enemy_destroyer_${i + 1}`,
            name: nEnemyDest === 1 ? `${enemyDestName}-01` : `${enemyDestName}-0${i + 1}`,
            team: 'enemy',
            mountConfigs: eBuild.mountConfigs,
            subsystems: eBuild.subsystems,
            x: pos.x,
            y: pos.y,
            angle: Math.PI,
            colors: enemyColors
          });
        }
      }

      // 3a. Enemy Frigates (0..3) — Anchor core / battle line
      if (nEnemyFrig > 0) {
        const frigX =
          baseX + (nEnemyCruis > 0 ? -90 : nEnemyDest > 0 ? 90 : nEnemyCorv > 0 || nEnemyFight > 0 ? 230 : 0);
        let frigPositions;
        if (nEnemyFrig === 1) {
          frigPositions = [{ x: frigX, y: 0 }];
        } else if (nEnemyFrig === 2) {
          frigPositions = [
            { x: frigX, y: -215 },
            { x: frigX, y: 215 }
          ];
        } else {
          frigPositions = [
            { x: frigX - 85, y: 0 },
            { x: frigX + 85, y: -295 },
            { x: frigX + 85, y: 295 }
          ];
        }
        for (let i = 0; i < frigPositions.length; i++) {
          const pos = frigPositions[i];
          const eBuild = this._resolveEnemyFrigateBuild(i);
          this._spawnShip('frigate_mk1', {
            id: nEnemyFrig === 1 ? 'enemy_frigate' : `enemy_frigate_${i + 1}`,
            name: nEnemyFrig === 1 ? `${enemyFrigName}-01` : `${enemyFrigName}-0${i + 1}`,
            team: 'enemy',
            mountConfigs: eBuild.mountConfigs,
            subsystems: eBuild.subsystems,
            x: pos.x,
            y: pos.y,
            angle: Math.PI,
            colors: enemyColors
          });
        }
      }

      // 3b. Enemy Corvettes (0..3) — Mid-line assault / flankers
      if (nEnemyCorv > 0) {
        const corvX = baseX + (nEnemyFrig > 0 ? -45 : nEnemyFight > 0 ? 85 : 0);
        let corvPositions;
        if (nEnemyCorv === 1) {
          corvPositions = [{ x: corvX, y: 0 }];
        } else if (nEnemyCorv === 2) {
          corvPositions = [
            { x: corvX, y: -165 },
            { x: corvX, y: 165 }
          ];
        } else {
          corvPositions = [
            { x: corvX - 75, y: 0 },
            { x: corvX + 70, y: -255 },
            { x: corvX + 70, y: 255 }
          ];
        }
        for (let i = 0; i < corvPositions.length; i++) {
          const pos = corvPositions[i];
          const eBuild = this._resolveEnemyCorvetteBuild(i);
          this._spawnShip('corvette_mk1', {
            id: nEnemyCorv === 1 ? 'enemy_corvette' : `enemy_corv_${i + 1}`,
            name: `${enemyCorvName}-0${i + 1}`,
            team: 'enemy',
            mountConfigs: eBuild.mountConfigs,
            subsystems: eBuild.subsystems,
            x: pos.x,
            y: pos.y,
            angle: Math.PI,
            colors: enemyColors
          });
        }
      }

      // 3b2. Enemy Strike Bombers (0..4) — Heavy strike wave behind vanguard screen
      if (nEnemyBomb > 0) {
        const bombPresets =
          this.enemyBomberPreset && this.enemyBomberPreset !== 'random'
            ? [this.enemyBomberPreset]
            : ['torpedo_striker', 'shield_breaker', 'salvo_carpet', 'rail_breacher'];
        const bombX = baseX + (nEnemyFight > 0 ? 25 : -40);
        for (let i = 0; i < nEnemyBomb; i++) {
          const sideSign = i % 2 === 0 ? -1 : 1;
          const tier = Math.floor(i / 2);
          const build = this._resolveAllyPresetBuild('bomber_mk1', i, bombPresets, {
            reactor: 'high_capacity',
            engine: 'high_speed',
            armor: 'heavy'
          });
          this._spawnShip('bomber_mk1', {
            id: `enemy_bomber_${i + 1}`,
            name: `${enemyBombName}-0${i + 1}`,
            team: 'enemy',
            mountConfigs: build.mountConfigs,
            subsystems: build.subsystems,
            x: bombX + tier * 105,
            y: nEnemyBomb === 1 ? 0 : sideSign * (135 + tier * 120),
            angle: Math.PI,
            colors: enemyColors
          });
        }
      }

      // 3c. Enemy Fighters (0..6) — Vanguard screen / flanking echelons
      if (nEnemyFight > 0) {
        const fightX = baseX - (hasEnemyWarships ? 210 : 0);
        const fightPositions = [];
        if (nEnemyFight === 1) {
          fightPositions.push({ x: fightX, y: 0 });
        } else if (nEnemyFight === 2) {
          fightPositions.push({ x: fightX, y: -100 }, { x: fightX, y: 100 });
        } else if (nEnemyFight === 3) {
          fightPositions.push(
            { x: fightX - 55, y: 0 },
            { x: fightX + 65, y: -150 },
            { x: fightX + 65, y: 150 }
          );
        } else {
          // 4..6 Fighters: crisp 2-rank staggered vanguard screen
          const frontCount = Math.ceil(nEnemyFight / 2);
          const rearCount = nEnemyFight - frontCount;
          const spacingY = 140;
          for (let i = 0; i < frontCount; i++) {
            const offset = (i - (frontCount - 1) * 0.5) * spacingY;
            fightPositions.push({ x: fightX - 55, y: offset });
          }
          for (let i = 0; i < rearCount; i++) {
            const offset = (i - (rearCount - 1) * 0.5) * spacingY;
            fightPositions.push({ x: fightX + 80, y: offset + (rearCount === frontCount ? 0 : 0) });
          }
        }
        for (let i = 0; i < fightPositions.length; i++) {
          const pos = fightPositions[i];
          const eBuild = this._resolveEnemyFighterBuild(i);
          this._spawnShip('fighter_mk1', {
            id: totalEnemies === 1 ? 'enemy_fighter' : `enemy_raider_${i + 1}`,
            name: `${enemyFightName}-0${i + 1}`,
            team: 'enemy',
            weaponLoadout: eBuild.weapons,
            subsystems: eBuild.subsystems,
            x: pos.x,
            y: pos.y,
            angle: Math.PI,
            colors: enemyColors
          });
        }
      }
    },

    _initArenaEnvironment(playerClass, baseX, maxScale, defaultZoom) {
      // 3d. Guaranteed Ship-vs-Ship Non-Overlap Separation Pass (keep player fixed)
      const separateOverlappingShips = () => {
        const ships = this.world.ships;
        for (let pass = 0; pass < 6; pass++) {
          for (let i = 0; i < ships.length; i++) {
            const a = ships[i];
            const ra = a.radius || a.def.radius || 24;
            for (let j = i + 1; j < ships.length; j++) {
              const b = ships[j];
              const rb = b.radius || b.def.radius || 24;
              const dx = b.body.x - a.body.x;
              const dy = b.body.y - a.body.y;
              const d = Math.hypot(dx, dy);
              const minD = ra + rb + 78;
              if (d < minD) {
                const nx = d > 1e-4 ? dx / d : b.team === 'enemy' ? 1 : -1;
                const ny = d > 1e-4 ? dy / d : (j % 2 === 0 ? -1 : 1);
                const push = minD - d;
                if (a.isPlayer) {
                  b.body.x += nx * push;
                  b.body.y += ny * push;
                } else if (b.isPlayer) {
                  a.body.x -= nx * push;
                  a.body.y -= ny * push;
                } else {
                  a.body.x -= nx * push * 0.5;
                  a.body.y -= ny * push * 0.5;
                  b.body.x += nx * push * 0.5;
                  b.body.y += ny * push * 0.5;
                }
              }
            }
          }
        }
      };
      separateOverlappingShips();

      // 4. Build generous spawn clearance bubbles covering every spawned ship & both team zones
      const teamBubbleR = maxScale >= 6 ? 480 : 380;
      const spawnZones = [
        { x: -baseX, y: 0, clearRadius: teamBubbleR },
        { x: baseX, y: 0, clearRadius: teamBubbleR }
      ];
      for (let i = 0; i < this.world.ships.length; i++) {
        const sh = this.world.ships[i];
        spawnZones.push({
          x: sh.body.x,
          y: sh.body.y,
          clearRadius: (sh.radius || sh.def.radius || 30) + 215
        });
      }

      // 5. Generate Terrain: Size-Tiered Asteroid Field OR True-to-Scale PLANETARY ORBIT Arena
      if (this.arenaMode === 'planet' && HB.Planet) {
        const planet = new HB.Planet({
          x: 0,
          sunAngle: -0.68
        });
        this.world.planets = [planet];
        this.world.gravitySources = [planet];

        // Push any large fleet flanker cleanly above planet atmosphere before orbital drift
        for (let sIdx = 0; sIdx < this.world.ships.length; sIdx++) {
          const sh = this.world.ships[sIdx];
          const shRad = sh.radius || sh.def.radius || 24;
          const dx = sh.body.x - planet.x;
          const dy = sh.body.y - planet.y;
          const d = Math.hypot(dx, dy);
          const minD = (planet.atmosphereRadius || planet.radius + 850) + shRad + 420;
          if (d < minD) {
            const ang = d > 1 ? Math.atan2(dy, dx) : -Math.PI * 0.5;
            sh.body.x = planet.x + Math.cos(ang) * minD;
            sh.body.y = planet.y + Math.sin(ang) * minD;
          }
        }
        separateOverlappingShips();

        // Gentle initial tangential orbital drift (~90 u/s) so orbital pull & glide feel immediate
        this._applyInitialOrbitalDrift(this.world.ships, planet, 90);

        // Spawn neutral multi-altitude orbiting defense bases (Satellites, Outposts, GSO Bastions)
        this._spawnOrbitalBases(planet, { spawnZones });

        if (HB.AsteroidFieldGenerator && HB.AsteroidFieldGenerator.generateOrbitalRing) {
          this.world.asteroids = HB.AsteroidFieldGenerator.generateOrbitalRing(planet, {
            spawnZones
          });
        }

        // Slightly wider default zoom so the luminous curved northern horizon frames the battle immediately
        defaultZoom =
          playerClass === 'cruiser_mk1'
            ? 0.13
            : playerClass === 'destroyer_mk1'
              ? 0.17
              : playerClass === 'frigate_mk1'
                ? 0.23
                : playerClass === 'corvette_mk1'
                  ? 0.43
                  : playerClass === 'bomber_mk1'
                    ? 0.78
                    : 0.95;
      } else if (this.arenaMode === 'asteroids' && HB.AsteroidFieldGenerator) {
        this.world.asteroids = HB.AsteroidFieldGenerator.generateSkirmishField({
          spawnZones
        });
      }

      // Safety clearance pass: push any ship gently clear if any asteroid sits too close
      if (this.world.asteroids.length > 0) {
        for (let sIdx = 0; sIdx < this.world.ships.length; sIdx++) {
          const sh = this.world.ships[sIdx];
          if (!sh || sh.isOrbitalBase) continue;
          const shRad = sh.radius || sh.def.radius || 24;
          for (let pass = 0; pass < 3; pass++) {
            for (let aIdx = 0; aIdx < this.world.asteroids.length; aIdx++) {
              const ast = this.world.asteroids[aIdx];
              if (!ast || !ast.alive) continue;
              const dx = sh.body.x - ast.body.x;
              const dy = sh.body.y - ast.body.y;
              const d = Math.hypot(dx, dy);
              const minD = ast.radius + shRad + 70;
              if (d < minD) {
                const pushAng =
                  d > 1 ? Math.atan2(dy, dx) : sh.team === 'enemy' ? 0 : Math.PI;
                sh.body.x = ast.body.x + Math.cos(pushAng) * minD;
                sh.body.y = ast.body.y + Math.sin(pushAng) * minD;
              }
            }
          }
        }
        separateOverlappingShips();
      }

      return defaultZoom;
    },

    _initCampaignMatchHooks(player) {
      // Phase 2 + Phase 3 + Campaign 2.0 Hooks (Capture, Belt Crossings, Wreck Recovery, Gate Finale, Tiered Escapes & 20-Event Director)
      this.world.capture = null;
      this.world.beltCrossing = null;
      this.world.perimeter = null;
      this.world.tieredObjective = null;
      this.world.wreckPod = null;
      this.world.aravelGate = null;
      this.world.sectorEvents = null;
      this.world.solarFlareTimer = 0;
      this.world.combatSalvageEarned = 0;
      this.world.campaignSortie = this.campaignActive ? this.activeCampaignSortie : null;
      if (this.campaignActive && this.activeCampaignSortie) {
        const cm = this.activeCampaignSortie.mission;
        this._applyCampaignEnemyModifiers(this.activeCampaignSortie.enemyMods);
        if (this.campaign && typeof this.campaign.getPlayerCampaignModifiers === 'function') {
          this._applyCampaignPlayerModifiers(player, this.campaign.getPlayerCampaignModifiers());
        }
        if (cm && cm.captureTarget) {
          this._spawnCaptureObjective(cm);
        }
        if (cm && cm.beltCrossing) {
          this._spawnBeltCrossing(cm.beltCrossing);
        }
        if (cm && cm.isWreckRecovery) {
          this._spawnWreckRecoveryPod(cm);
        }
        if (cm && cm.isGateFinale) {
          this._spawnAravelGateSetPiece(cm);
        }
        // Act 1 Light Patrol Corvette & Softened Outpost trim (fighter-appropriate durability & weapon output)
        if (cm && (cm.act1LightCorvette || cm.act1LightStructure)) {
          for (let si = 0; si < this.world.ships.length; si++) {
            const sh = this.world.ships[si];
            if (!sh || !sh.alive || sh.team !== 'enemy') continue;
            if (cm.act1LightCorvette && sh.def && sh.def.shipClass === 'Corvette') {
              sh.maxHull = Math.round(sh.maxHull * 0.42);
              sh.hull = sh.maxHull;
              sh.maxEnergy = Math.round(sh.maxEnergy * 0.54);
              sh.energy = sh.maxEnergy;
              const trimmedRegen = (sh.def.energyRegenPerSec || 24) * 0.42;
              sh.def = Object.assign({}, sh.def, { energyRegenPerSec: trimmedRegen });
              sh.energyRegenPerSec = trimmedRegen;
              if (Array.isArray(sh.weapons)) {
                for (let wi = 0; wi < sh.weapons.length; wi++) {
                  const sl = sh.weapons[wi];
                  if (sl && sl.def) {
                    const isAuto = sl.controlGroup === 'auto';
                    sl.def = Object.assign({}, sl.def, {
                      cooldown: (sl.def.cooldown || 0.4) * (isAuto ? 2.15 : 1.72),
                      damage: Math.max(4, Math.round((sl.def.damage || 10) * 0.44)),
                      shieldDamage: sl.def.shieldDamage
                        ? Math.max(4, Math.round(sl.def.shieldDamage * 0.46))
                        : undefined
                    });
                  }
                }
              }
            }
            if (cm.act1LightStructure && sh.isCaptureTarget) {
              sh.maxHull = Math.round(sh.maxHull * 0.50);
              sh.hull = sh.maxHull;
              sh.maxEnergy = Math.round(sh.maxEnergy * 0.42);
              sh.energy = sh.maxEnergy;
              const stRegen = Math.max(7, Math.round((sh.def.energyRegenPerSec || 30) * 0.30));
              sh.def = Object.assign({}, sh.def, { energyRegenPerSec: stRegen });
              sh.energyRegenPerSec = stRegen;
              sh.captureSuppressHull = Math.max(40, Math.round(sh.maxHull * 0.35));
              if (Array.isArray(sh.weapons)) {
                for (let wi = 0; wi < sh.weapons.length; wi++) {
                  const sl = sh.weapons[wi];
                  if (sl && sl.def) {
                    sl.def = Object.assign({}, sl.def, {
                      cooldown: (sl.def.cooldown || 0.5) * 2.25,
                      damage: Math.max(3, Math.round((sl.def.damage || 12) * 0.38))
                    });
                  }
                }
              }
            }
          }
        }
        let maxSpawnDist = 0;
        for (let si = 0; si < this.world.ships.length; si++) {
          const sh = this.world.ships[si];
          if (!sh || !sh.body) continue;
          const d = Math.hypot(sh.body.x, sh.body.y);
          if (d > maxSpawnDist) maxSpawnDist = d;
        }
        if (this.world.convoy && this.world.convoy.active) {
          const sb = this.world.convoy.starbase;
          if (sb) {
            maxSpawnDist = Math.max(maxSpawnDist, Math.hypot(sb.x, sb.y));
          }
          const wps = this.world.convoy.waypoints || [];
          for (let wi = 0; wi < wps.length; wi++) {
            maxSpawnDist = Math.max(maxSpawnDist, Math.hypot(wps[wi].x, wps[wi].y));
          }
        }
        this.world.perimeter = {
          active: true,
          radius: Math.max(3800, Math.round(maxSpawnDist + 2400)),
          timer: 0,
          maxTimer: 4.5,
          extractReady: false
        };
        this.world.enemyAlerted = false;
        this.world.matchTime = 0;
        this.world.inFlightArrivalSent = false;
        const beatSec = cm && HB.CampaignData ? HB.CampaignData.getSector(cm.sectorId) : null;
        const beatEFac = cm && HB.Factions ? HB.Factions.getFaction(cm.enemyFaction) : null;
        this.world.inFlightBeats =
          HB.StoryData && typeof HB.StoryData.getInFlightBeats === 'function'
            ? HB.StoryData.getInFlightBeats(cm, this.playerFaction, beatSec, beatEFac)
            : null;
        this._initCampaignTieredObjective(cm);
        this._initLivingSectorEvents(this.activeCampaignSortie.livingEvents || [], cm);
      } else {
        this.world.enemyAlerted = true;
        this.world.matchTime = 0;
        this.world.inFlightBeats = null;
      }
    },

    _computeInitialIntelBearing() {
      // Compute approximate Intel Zone bearing so players know where to search while hostiles are cold/hidden
      let navX = 0;
      let navY = 0;
      let navN = 0;
      for (let i = 0; i < this.world.ships.length; i++) {
        const sh = this.world.ships[i];
        if (!sh || !sh.alive || sh.team !== 'enemy' || sh.isOrbitalBase) continue;
        navX += sh.body.x;
        navY += sh.body.y;
        navN++;
      }
      this.world.missionNavPoint =
        navN > 0
          ? {
              x: navX / navN,
              y: navY / navN,
              label: this.world.convoy && this.world.convoy.active ? 'CONVOY INTEL' : 'HOSTILE INTEL'
            }
          : null;
      return this.world.missionNavPoint;
    }
  };

  Object.assign(HB.Game.prototype, mixinMethods);

  function createController(game) {
    return {
      get mode() {
        return game.gameMode;
      },
      get convoy() {
        return game.world && game.world.convoy;
      },
      get siege() {
        return game.world && game.world.siege;
      },
      get survival() {
        return game.world && game.world.survival;
      },
      get missionNavPoint() {
        return game.world && game.world.missionNavPoint;
      },
      initMatch() {
        return game._initMatchEntities();
      },
      updateConvoy(dt) {
        return game._updateConvoy(dt);
      },
      updateSiege(dt) {
        return game._updateSiege(dt);
      },
      updateSurvival(dt) {
        return game._updateSurvival(dt);
      },
      buildConvoyOutcome(won) {
        return game._buildConvoyOutcome(won);
      },
      buildSiegeOutcome(won) {
        return game._buildSiegeOutcome(won);
      },
      buildSurvivalOutcome(won) {
        return game._buildSurvivalOutcome(won);
      },
      spawnConvoyRaiderWave(convoy, enemyColors, isInitial) {
        return game._spawnConvoyRaiderWave(convoy, enemyColors, isInitial);
      },
      spawnSurvivalWave(waveNum, enemyColorsOverride) {
        return game._spawnSurvivalWave(waveNum, enemyColorsOverride);
      }
    };
  }

  HB.GameMissions = {
    methods: mixinMethods,
    createController
  };
})(window);
