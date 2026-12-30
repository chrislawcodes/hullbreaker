(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  const _gravScratch = { ax: 0, ay: 0, mag: 0, dirX: 0, dirY: 1, dist: 0, altitude: 0 };

  /**
   * Modular Warship Entity (Phase 3A: Unified Starsector Mounts + Turrets + AUTO Floor).
   * Built strictly on PhysicsBody force accumulation, Unified Reactor Energy,
   * directional Front Shield arc, strict 1.5x / 0.75x Shield vs. Hull combat law,
   * and Starsector-style fixed hardpoints + slewing turrets with LMB / RMB / AUTO groups.
   */
  class Ship {
    constructor(config) {
      this.id = config.id;
      this.name = config.name || 'Fighter';
      this.team = config.team || 'player';
      this.isPlayer = Boolean(config.isPlayer);
      this.factionId =
        config.factionId ||
        (this.team === 'union' ? 'union' : this.team === 'enemy' ? 'concord' : 'treaty');
      this.faction =
        HB.Factions && typeof HB.Factions.getFaction === 'function'
          ? HB.Factions.getFaction(this.factionId)
          : null;
      this.def = HB.Data.buildEffectiveShipDef(
        config.shipDefId || 'fighter_mk1',
        config.subsystems,
        this.factionId
      );
      this.subsystems = this.def.subsystems;

      this.isFreighter = Boolean(this.def.isFreighter);
      this.isOrbitalBase = Boolean(this.def.isOrbitalBase);
      this.isSiegeBastion = Boolean(this.def.isSiegeBastion);
      this.dualShieldArcs = Boolean(this.def.dualShieldArcs);
      this.orbitalRail = config.orbitalRail || null;
      this.dockedSafe = false;
      this.convoyStatus = 'ACTIVE';
      this._diplomacy = config.diplomacy || null;

      const fc = (this.faction && this.faction.colors) || null;
      this.colors = config.colors || {
        hull: '#dce6f2',
        trim: (fc && fc.accent) || '#4cc9f0',
        engine: (fc && fc.engine) || '#4cc9f0',
        shield: (fc && fc.shield) || '#4cc9f0'
      };
      if (fc && !this.isFreighter) {
        this.colors.engine = fc.engine || this.colors.engine;
        this.colors.shield = fc.shield || this.colors.shield;
        this.colors.boost = fc.boost || '#ffd166';
      }

      // Force-based rigid body with Space Glide Momentum
      this.body = new HB.Physics.PhysicsBody({
        x: config.x || 0,
        y: config.y || 0,
        vx: config.vx || 0,
        vy: config.vy || 0,
        angle: config.angle || 0,
        mass: this.def.mass,
        radius: this.def.radius,
        linearDrag: this.def.linearDrag,
        maxCruiseSpeed: this.def.maxCruiseSpeed,
        maxBoostSpeed: this.def.maxBoostSpeed,
        overspeedDrag: this.def.overspeedDrag,
        maxTurnRate: this.def.maxTurnRate,
        angularDrag: this.def.angularDrag
      });

      // Hull, Dedicated Shields & Independent Afterburner Boost Fuel
      this.maxHull = this.def.maxHull;
      this.hull = this.maxHull;
      this.maxEnergy = this.def.maxEnergy;
      this.energy = this.maxEnergy;
      this.energyRegenDelayTimer = 0;
      this.maxBoostFuel = 100;
      this.boostFuel = 100;
      this.boostRegenDelayTimer = 0;
      this._shieldWarn50 = false;
      this._shieldWarn25 = false;
      this._shieldWarnDown = false;
      this.alive = true;

      // 4-Arc Cardinal Directional Armor (Warships & Armored Freighters; Fighters & Bombers stay single-HP)
      this.hasDirectionalArmor = Boolean(this.def.directionalArmor && !this.isOrbitalBase);
      if (this.hasDirectionalArmor) {
        const da = this.def.directionalArmor;
        this.armor = {
          front: da.front || 0,
          left: da.left || 0,
          right: da.right || 0,
          rear: da.rear || 0,
          maxFront: da.front || 0,
          maxLeft: da.left || 0,
          maxRight: da.right || 0,
          maxRear: da.rear || 0,
          armorRating: da.armorRating || 0,
          frontHalfRad: (da.frontHalfDeg || 45) * HB.Math.DEG_TO_RAD,
          rearHalfRad: (da.rearHalfDeg || 45) * HB.Math.DEG_TO_RAD,
          hitTimers: { front: 99, left: 99, right: 99, rear: 99 },
          breachFlash: { front: 0, left: 0, right: 0, rear: 0 }
        };
      } else {
        this.armor = null;
      }
      this.glanceCalloutTimer = 0;
      this.engineDamage = 0;
      this.coreStrain = false;
      this.repairActiveTimer = 0;
      this.repairCooldown = 0;
      this.repairCooldownMax = 18;
      this.engineSmokeTimer = 0;
      this.sparkParticleTimer = 0;

      // Chunky modular hull part tracking (mid-combat side shear on Warships/Freighters/Bombers; Fighters break up directly on death)
      this.hullBreakSeed = Math.floor(HB.RNG.vfx() * 99991) + 1;
      this.detachedParts = {};
      this.detachedPartGlow = {};
      this.shatteredParts = {};
      this.shatteredPartGlow = {};
      this.partSideDamage = { front: 0, left: 0, right: 0, rear: 0 };
      this.gunShearedByArc = { front: 0, left: 0, right: 0, rear: 0 };
      this.hasDetachedParts = false;
      this.hasShatteredParts = false;
      this._detachedVentTimer = 0;
      this._hullPartLayout = null;

      // Optional "Run Hot" Reactor State (legacy compatibility)
      this.reactorHot = this.def.reactorHot || { enabled: false };
      this.runningHot = false;
      this.overheated = false;
      this.overheatStallTimer = 0;
      this.heatVentParticleTimer = 0;

      // Active states & 4-Quadrant 360° Shields (Warships & Freighters: FORE / PORT / STBD / AFT)
      this.hasShield = this.def.hasShield !== false;
      this.hasQuadShields = Boolean(this.hasShield && this.def.quadShields && !this.isOrbitalBase);
      if (this.hasQuadShields) {
        const qs = this.def.quadShields;
        this.shields = {
          front: qs.front || 130,
          left: qs.left || 105,
          right: qs.right || 105,
          rear: qs.rear || 75,
          maxFront: qs.front || 130,
          maxLeft: qs.left || 105,
          maxRight: qs.right || 105,
          maxRear: qs.rear || 75,
          downTimers: { front: 0, left: 0, right: 0, rear: 0 },
          hitTimers: { front: 99, left: 99, right: 99, rear: 99 },
          warnState: { front: 0, left: 0, right: 0, rear: 0 },
          ghostRatios: { front: 1, left: 1, right: 1, rear: 1 },
          ghostHoldTimers: { front: 0, left: 0, right: 0, rear: 0 },
          rechargePoolPerSec: qs.rechargePoolPerSec || 28,
          downDuration: qs.downDuration || 5.0
        };
        this.maxEnergy =
          this.shields.maxFront + this.shields.maxLeft + this.shields.maxRight + this.shields.maxRear;
        this.energy = this.maxEnergy;
      } else {
        this.shields = null;
      }
      this.thrustingForward = false;
      this.thrustingReverse = false;
      this.boosting = false;
      this.shieldActive = this.hasShield;
      this.shieldImpactRipples = []; // { localAngle, quadKey, life, maxLife, resisted }
      this.hitFlashTimer = 0;
      this.thrusterParticleTimer = 0;

      // Planetary upper-atmosphere re-entry & surface impact telemetry
      this.inAtmosphere = false;
      this.atmosphereIntensity = 0;
      this.planetSurfaceCooldown = 0;
      this.reentryParticleTimer = 0;

      // Thermal / EM Scanner Signature state (Cold Drift vs Active Thrust vs Afterburner/Weapons Hot)
      const sigRanges = this._getSensorSignatureRanges();
      this.sensorHotTimer = 0;
      this.sensorThrustTimer = 0;
      this.sensorState = 'cold'; // 'cold' | 'thrust' | 'hot'
      this.sensorDetectRange = sigRanges.cold;
      this.detectedByPlayer = true;
      this.detectedByEnemy = true;
      this.sensorAlpha = 1;
      this.lastKnownPlayerPos = null;
      this.radarPingFlash = 0;

      // AUTO Turret state
      this.autoEnabled = config.autoEnabled !== undefined ? Boolean(config.autoEnabled) : true;
      this.autoSafetyFloor =
        config.autoSafetyFloor !== undefined ? HB.Math.clamp(config.autoSafetyFloor, 0, 0.9) : 0.25;

      // Unified Mounts -> Weapon Slots (primary / secondary / steady / auto)
      const resolvedMounts =
        HB.Data && typeof HB.Data.resolveShipMounts === 'function'
          ? HB.Data.resolveShipMounts(this.def, this.factionId)
          : this.def.mounts;
      const baseMounts =
        Array.isArray(resolvedMounts) && resolvedMounts.length > 0
          ? resolvedMounts
          : (this.def.hardpoints || []).map((hp, idx) => ({
              id: `hp_${idx}`,
              label: `MOUNT ${idx + 1}`,
              x: hp.x,
              y: hp.y,
              kind: 'hardpoint',
              size: hp.mountSize || 'small',
              arcCenter: 0,
              arcWidth: 0,
              turnRate: 0,
              pairId: null,
              defaultWeapon: (this.def.weaponLoadout && this.def.weaponLoadout[idx]) || 'autocannon',
              defaultGroup: idx === 1 ? 'secondary' : 'primary'
            }));

      const resolveWep = (id) =>
        HB.Data && typeof HB.Data.resolveLegacyWeaponId === 'function'
          ? HB.Data.resolveLegacyWeaponId(id)
          : id;
      const mountConfigs = config.mountConfigs || null;
      const loadoutIds =
        Array.isArray(config.weaponLoadout) && config.weaponLoadout.length > 0
          ? config.weaponLoadout
          : this.def.weaponLoadout;

      let syncedSecBankWeaponId = null;
      if (this.def && this.def.usesSecondaryCapacitor && mountConfigs && !Array.isArray(mountConfigs)) {
        const linkedCandidates = baseMounts.filter((m) => m.linkedBank || m.defaultGroup === 'secondary_bank');
        for (let ci = 0; ci < linkedCandidates.length && !syncedSecBankWeaponId; ci++) {
          const mc = mountConfigs[linkedCandidates[ci].id];
          const candId = resolveWep((mc && (mc.weaponId || mc.weapon)) || null);
          if (candId && HB.Data.SECONDARY_BANK_IDS && HB.Data.SECONDARY_BANK_IDS.indexOf(candId) !== -1) {
            syncedSecBankWeaponId = candId;
          }
        }
        if (!syncedSecBankWeaponId && mountConfigs.sec_aft) {
          const legId = resolveWep(mountConfigs.sec_aft.weaponId || mountConfigs.sec_aft.weapon || null);
          if (legId && HB.Data.SECONDARY_BANK_IDS && HB.Data.SECONDARY_BANK_IDS.indexOf(legId) !== -1) {
            syncedSecBankWeaponId = legId;
          }
        }
      }

      this.weapons = baseMounts.map((mount, idx) => {
        let weaponId = resolveWep(mount.defaultWeapon || 'autocannon');
        let controlGroup = mount.defaultGroup || (idx === 1 ? 'secondary' : 'primary');

        if (mountConfigs) {
          let mc = Array.isArray(mountConfigs) ? mountConfigs[idx] : mountConfigs[mount.id];
          if (!mc && !Array.isArray(mountConfigs)) {
            if (mount.id === 'broad_port_fore' && mountConfigs.broad_port) mc = mountConfigs.broad_port;
            else if (mount.id === 'broad_stbd_fore' && mountConfigs.broad_stbd) mc = mountConfigs.broad_stbd;
            else if (mount.id === 'prow_center' && mountConfigs.prow_port) mc = mountConfigs.prow_port;
            else if ((mount.id === 'rmb_port' || mount.id === 'rmb_stbd') && mountConfigs.dorsal_mid) mc = mountConfigs.dorsal_mid;
          }
          if (mc) {
            if (mc.weaponId || mc.weapon) weaponId = resolveWep(mc.weaponId || mc.weapon);
            if (mc.group || mc.controlGroup) controlGroup = mc.group || mc.controlGroup;
          }
        } else if (Array.isArray(loadoutIds) && loadoutIds[idx]) {
          weaponId = resolveWep(loadoutIds[idx]);
        }

        if (controlGroup === 'auto' || controlGroup === 'steady') {
          controlGroup = 'primary';
        }
        if (this.def && this.def.usesSecondaryCapacitor && (mount.linkedBank || mount.defaultGroup === 'secondary_bank')) {
          controlGroup = 'secondary_bank';
          if (syncedSecBankWeaponId) weaponId = syncedSecBankWeaponId;
          else if (HB.Data.SECONDARY_BANK_IDS && HB.Data.SECONDARY_BANK_IDS.indexOf(weaponId) === -1) {
            weaponId = resolveWep(mount.defaultWeapon || 'plasma_battery');
          }
        }

        const localAim = mount.arcCenter || 0;
        return {
          index: idx,
          mount: Object.assign({}, mount),
          weaponId,
          def: HB.Data.getWeapon(weaponId),
          controlGroup,
          armorArc: mount.armorArc || null,
          offline: false,
          mountDamage: 0,
          rebootProgress: 0,
          localAimAngle: localAim,
          worldAimAngle: HB.Math.normalizeAngle(this.body.angle + localAim),
          canBearOnCursor: true,
          cooldownTimer: 0,
          charge: null, // { elapsed, duration, targetShip }
          beamActive: false,
          beamHeat: 0,
          beamRamp: 0,
          beamOverheated: false,
          beamData: null,
          beamSparkTimer: 0,
          beamRippleTimer: 0,
          beamCalloutTimer: 0,
          beamCalloutDamage: 0,
          beamCalloutArc: 'FRONT',
          beamCalloutBlocked: false,
          beamCalloutResisted: false,
          beamCalloutX: 0,
          beamCalloutY: 0,
          tetherActive: false,
          tetherTarget: null,
          tetherData: null,
          tetherSparkTimer: 0,
          tetherRippleTimer: 0,
          tetherCalloutTimer: 0,
          tetherCalloutDamage: 0,
          spoolLevel: 0,
          rotarySpinSoundTimer: 0,
          trackedTargetId: null,
          trackedVx: 0,
          trackedVy: 0,
          barrelRecoil: 0,
          barrelHeat: 0,
          magAmmo: HB.Data.getWeapon(weaponId).magSize || 0,
          reloadTimer: 0,
          aimErrorRad: 0,
          arcReadyFlash: 0,
          arcResetFlash: 0
        };
      });

      this.activeWeaponIndex = 0;
      this.hardpointCursor = 0;

      // Pending burst shots (Salvo Rockets, 4x Robotech Swarm Missiles, 8x MLRS Barrage)
      this.burstQueue = [];
      // Pending multi-tick Burst Laser discharges
      this.lanceBurstQueue = [];
      // Active per-quadrant thermal DoT burns (Thermite Torpedo, Plasma Jet)
      this.quadBurns = { front: null, left: null, right: null, rear: null };

      // Pending instant Arc, Cone, Lance, Wild Weasel Decoy, Capital Ion, Tractor, PPD, Spinal & Cloak queues
      this.pendingDischarges = Object.create(null);
      this.tractorLockedTimer = 0;
      this.hellboreCageTimer = 0;
      this.hellboreCageQuad = null;
      this.ecmJammedTimer = 0;
      this.ecmPulseAnimTimer = 0;
      this.cloaked = false;
      this.cloakTimer = 0;
      this.cloakMaxDuration = 6.5;
      this.cloakAlpha = 1.0;
      this.cloakRevealTimer = 0;
      this.cloakShieldLockTimer = 0;
      this.cloakSlotIndex = -1;
      this.mineDeploySide = 1;

      // Active weapon charge reference (synced to first charging slot for HUD/AI compatibility)
      this.weaponCharge = null;

      // Smooth normalized bank factor (-1 left .. +1 right) for 30° OVA wing-dip animation
      this.bankVisual = 0;
      this.turnVisual = 0;
      this.thrustVisual = 0.26;
      this.retroVisual = 0;
      this.boostIgniteTimer = 0;
      this.recoilVisual = 0;
      this.animPhase = HB.RNG.vfx() * HB.Math.TWO_PI;

      // LoL-style delayed white "damage chunk" drain bar tracker
      this.hullDrainVisual = this.hull;
      this.hullDrainHoldTimer = 0;

      // [Q] 3-State Power Shift on Quad-Shield Warships ('balanced' | 'high_shields' | 'high_engines')
      // Legacy posture preserved for orbital bases / freighters
      this.shieldMode =
        this.def.hasShield === false ? 'off' : this.hasQuadShields ? 'balanced' : 'front';
      this.shieldModeShiftCooldown = 0;
      this.shieldModePulseTimer = 0;
      this.shieldModePulseMode = this.shieldMode;
      this.shieldThicknessVisual = 1.0;
      this.shieldActive = this.def.hasShield !== false;
      this.shieldRebootTimer = 0;
      this.shieldDeployVisual = this.def.hasShield !== false ? 1 : 0;
      this.shieldArcVisualRad =
        this.def.hasShield === false
          ? 0
          : this.isOrbitalBase
            ? this.def.frontArcHalfAngle
            : this.hasQuadShields
              ? Math.PI
              : 90 * HB.Math.DEG_TO_RAD;

      // Input buffering & Ion auto-hold feedback timers
      this.lmbBufferTimer = 0;
      this.rmbBufferTimer = 0;
      this.ionHoldChirpTimer = 0;
      this._prevFirePrimary = false;
      this._prevFireSecondary = false;

      // EMP Disruption timer (from Multi-Arc / Ion Cannon: -35% turn rate & turret traverse)
      this.disruptedTimer = 0;

      // Fighter / Bomber wingtip tapered contrail ribbon history (left & right tips)
      this.wingTrails = [[], []];
      this._wingTrailSampleTimer = 0;

      // Unified Manual Secondary Capacitor (MMB / SPACE on Frigates & Cruisers)
      this.usesSecondaryCapacitor = Boolean(this.def && this.def.usesSecondaryCapacitor);
      const secCfg = (this.def && this.def.secondaryCapacitorConfig) || {
        max: 100,
        regenPerSec: 18,
        regenDelay: 0.70,
        emptyLockThreshold: 25
      };
      this.secCapMax = secCfg.max || 100;
      this.secCap = this.secCapMax;
      this.secCapRegenPerSec = secCfg.regenPerSec || 18;
      this.secCapRegenDelay = secCfg.regenDelay || 0.70;
      this.secCapEmptyLockThreshold = secCfg.emptyLockThreshold || 25;
      this.secCapRegenPause = 0;
      this.secCapLocked = false;
      this.secCapCadenceTimer = 0;
      this.secCapActive = false;
      this._secCapRippleIdx = 0;

      // Control inputs applied each tick by Player or AI
      this.controls = {
        thrust: 0, // -1 (retro) to +1 (forward)
        turn: 0, // -1 (left/CCW) to +1 (right/CW)
        boost: false,
        shield: false,
        firePrimary: false, // Fires loaded 'primary' heavy bank(s) (LMB)
        fireSecondary: false, // Fires 'secondary' tactical bay (RMB)
        fireSecondaryBank: false, // Fires unified Secondary/PD Capacitor Bank (MMB / Space on Frigate & Cruiser)
        aimWorldX: null, // Mouse cursor world X (or AI target aim X) for slewing turrets
        aimWorldY: null,
        secondaryAimWorldX: null, // Optional independent AI aim point for Secondary Capacitor PD intercepts
        secondaryAimWorldY: null,
        markedTarget: null // [TAB] marked target for STEADY auto-turrets & Ion check
      };

      this.battery =
        HB.WeaponBattery && typeof HB.WeaponBattery.createController === 'function'
          ? HB.WeaponBattery.createController(this)
          : null;
      this.damage = createDamageController(this);
    }

    /** Spend from the Unified Reactor Energy pool */
    consumeEnergy(amount) {
      if (amount <= 0) return true;
      if (this.energy < amount) return false;
      this.energy = Math.max(0, this.energy - amount);
      this.energyRegenDelayTimer = this.def.energyRegenDelay;
      if (this.energy <= 0.5) {
        this._checkReactorRedline();
      }
      return true;
    }

    /** Trigger brief Overheat venting if a "Run Hot" reactor is pushed all the way to 0 EN */
    _checkReactorRedline() {
      if (
        !this.reactorHot ||
        !this.reactorHot.enabled ||
        this.overheated ||
        this.isOrbitalBase
      ) {
        return;
      }
      this.overheated = true;
      this.runningHot = false;
      this.overheatStallTimer = this.reactorHot.overheatStallSec || 1.15;
    }

    /** Scale weapon energy cost by reactor specialization (0 EN Kinetics/Ordnance return 0 cleanly) */
    getWeaponEnergyCost(weaponDef, rawCost) {
      if (weaponDef && weaponDef.zeroEnergy) return 0;
      const base =
        rawCost !== undefined
          ? rawCost
          : weaponDef && weaponDef.energyCost !== undefined
            ? weaponDef.energyCost
            : 0;
      if (!weaponDef || base <= 0) return 0;
      const mult =
        weaponDef.damageType === 'energy'
          ? this.def.energyWeaponCostMult || 1.0
          : this.def.kineticWeaponCostMult || 1.0;
      return base * mult;
    }

    /** Effective weapon cooldown multiplier (Overclocked / Running Hot fires faster; Overheat throttles 40%) */
    getWeaponCooldownMult() {
      let rof = this.def.weaponFireRateMult || 1.0;
      if (this.runningHot && !this.overheated && this.reactorHot && this.reactorHot.hotFireRateBonus) {
        rof *= 1 + this.reactorHot.hotFireRateBonus;
      }
      const baseMult = 1 / Math.max(rof, 0.25);
      return this.overheated ? baseMult * 1.40 : baseMult;
    }

    /** 4-Quadrant Shield Helpers (FORE / PORT / STBD / AFT) */
    getQuadShieldMax(arcKey) {
      if (!this.shields) return 0;
      return arcKey === 'front'
        ? this.shields.maxFront
        : arcKey === 'rear'
          ? this.shields.maxRear
          : arcKey === 'left'
            ? this.shields.maxLeft
            : this.shields.maxRight;
    }

    getQuadShieldRatio(arcKey) {
      if (!this.shields) return 0;
      const maxV = Math.max(1, this.getQuadShieldMax(arcKey));
      return HB.Math.clamp((this.shields[arcKey] || 0) / maxV, 0, 1);
    }

    isShieldUpOnArc(arcKey) {
      if (this.def.hasShield === false) return false;
      if (this.cloaked || (this.cloakShieldLockTimer || 0) > 0) return false;
      if (this.hasQuadShields && this.shields) {
        return Boolean((this.shields[arcKey] || 0) > 0 && (this.shields.downTimers[arcKey] || 0) <= 0);
      }
      return Boolean(this.shieldActive && this.energy > 0);
    }

    isShieldUpFacingPoint(worldX, worldY) {
      if (this.def.hasShield === false) return false;
      if (this.cloaked || (this.cloakShieldLockTimer || 0) > 0) return false;
      if (this.hasQuadShields && this.shields) {
        const k = this.classifyArmorArc(worldX, worldY);
        return this.isShieldUpOnArc(k);
      }
      return Boolean(this.shieldActive && this.energy > 0 && this.classifyHitArc(worldX, worldY) === 'FRONT');
    }

    _syncQuadShieldEnergy() {
      if (!this.hasQuadShields || !this.shields) return;
      const s = this.shields;
      this.maxEnergy = s.maxFront + s.maxLeft + s.maxRight + s.maxRear;
      this.energy = s.front + s.left + s.right + s.rear;
      if (this.cloaked || (this.cloakShieldLockTimer || 0) > 0) {
        this.shieldActive = false;
        return;
      }
      this.shieldActive =
        (s.front > 0 && s.downTimers.front <= 0) ||
        (s.left > 0 && s.downTimers.left <= 0) ||
        (s.right > 0 && s.downTimers.right <= 0) ||
        (s.rear > 0 && s.downTimers.rear <= 0);
    }

    isCloakedFrom(observerTeam) {
      if (!this.cloaked || !this.alive) return false;
      if (observerTeam && observerTeam === this.team) return false;
      return (this.cloakRevealTimer || 0) <= 0;
    }

    getCloakSlot() {
      if (this.cloakSlotIndex >= 0 && this.weapons[this.cloakSlotIndex]) {
        return this.weapons[this.cloakSlotIndex];
      }
      for (let i = 0; i < this.weapons.length; i++) {
        const sl = this.weapons[i];
        if (sl && sl.def && (sl.def.fireMode === 'cloak' || sl.def.isCloak)) {
          this.cloakSlotIndex = i;
          return sl;
        }
      }
      return null;
    }

    engageCloak(slot, effects, audio, camera) {
      if (!slot || !slot.def || this.cloaked || !this.alive) return false;
      const w = slot.def;
      this.cloaked = true;
      this.cloakSlotIndex = slot.index;
      this.cloakMaxDuration = w.cloakDuration || 6.5;
      this.cloakTimer = this.cloakMaxDuration;
      this.cloakRevealTimer = 0;
      this.shieldActive = false;
      this._clearActiveChannels();
      this.queueDischarge('cloak', {
        type: 'engage',
        x: this.body.x,
        y: this.body.y,
        radius: this.body.radius
      });
      if (HB.activeTelemetry) {
        HB.activeTelemetry.recordCloakEvent(this, 'ENGAGE');
      }
      return true;
    }

    breakCloak(reason, effects, audio, camera) {
      if (!this.cloaked) return false;
      const elapsedStealth = (this.cloakMaxDuration || 6.5) - (this.cloakTimer || 0);
      const earnedAmbush = reason === 'AMBUSH' && elapsedStealth >= 1.0;
      this.cloaked = false;
      this.cloakTimer = 0;
      if (earnedAmbush) {
        this.cloakAmbushTimer = 1.05;
      }
      if (HB.activeTelemetry) {
        HB.activeTelemetry.recordCloakEvent(
          this,
          earnedAmbush ? 'AMBUSH' : reason || 'MANUAL'
        );
      }
      const slot = this.getCloakSlot();
      const w = slot && slot.def ? slot.def : null;
      const cdMult = this.getWeaponCooldownMult();
      if (slot && w) {
        slot.cooldownTimer = (w.cooldown || 13.0) * cdMult;
      }
      const forcedExpose = reason === 'ECM' || reason === 'HIT';
      this.cloakShieldLockTimer = forcedExpose
        ? (w && w.decloakShieldDelay) || 1.5
        : 0.65;
      this.queueDischarge('cloak', {
        type: 'decloak',
        reason: reason || 'MANUAL',
        ambushArmed: earnedAmbush,
        shieldDelay: this.cloakShieldLockTimer,
        x: this.body.x,
        y: this.body.y,
        radius: this.body.radius
      });
      return true;
    }

    isSlotReadyToFire(slot) {
      if (!slot || slot.offline || (slot.ionFriedTimer || 0) > 0 || slot.charge || (slot.reloadTimer || 0) > 0) return false;
      if (slot.def && (slot.def.fireMode === 'cloak' || slot.def.isCloak)) {
        return this.cloaked || (slot.cooldownTimer || 0) <= 0;
      }
      if (slot.def && (slot.def.fireMode === 'beam' || slot.def.fireMode === 'tether')) {
        return !slot.beamOverheated && (slot.beamActive || slot.tetherActive || slot.cooldownTimer <= 0);
      }
      return (slot.cooldownTimer || 0) <= 0;
    }

    /** [Q] 3-State Power Shift on Quad-Shield Warships (HIGH SHIELDS / BALANCED / HIGH ENGINES) */
    getShieldModeConfig(modeOverride) {
      if (!modeOverride && this.cloaked) {
        const highEngSpd =
          (this.def.quadShields && this.def.quadShields.highEnginesSpeedMult) || 1.32;
        const highEngPct = Math.round((highEngSpd - 1) * 100);
        return {
          id: 'cloaked',
          label: `CLOAKED · SHIELDS OFF (+${highEngPct}% SPD)`,
          short: 'CLOAKED',
          deg: 0,
          halfRad: 0,
          drainMult: 1.0,
          shieldDmgMult: 1.0,
          upkeepMult: 0,
          speedMult: highEngSpd,
          turnMult: 1.24,
          regenMult: 1.0,
          hitDelay: 4.5,
          visualThickness: 0
        };
      }
      const mode =
        modeOverride ||
        this.shieldMode ||
        (this.def.hasShield === false ? 'off' : this.hasQuadShields ? 'balanced' : 'front');

      if (this.hasQuadShields || mode === 'high_shields' || mode === 'balanced' || mode === 'high_engines') {
        const highEngSpd =
          (this.def.quadShields && this.def.quadShields.highEnginesSpeedMult) || 1.30;
        const highEngPct = Math.round((highEngSpd - 1) * 100);
        if (mode === 'high_shields' || mode === 'focused' || mode === 'wide') {
          return {
            id: 'high_shields',
            label: 'HIGH SHIELDS (+22% REGEN · -76% TURN · -45% BOOST)',
            short: 'HI SHIELDS',
            deg: 360,
            halfRad: Math.PI,
            drainMult: 1.0,
            shieldDmgMult: 1.0,
            upkeepMult: 0,
            speedMult: 1.0,
            turnMult: 0.24,
            boostMult: 0.55,
            regenMult: 1.22,
            hitDelay: 5.2,
            visualThickness: 2.15
          };
        }
        if (mode === 'high_engines' || mode === 'off') {
          return {
            id: 'high_engines',
            label: `HIGH ENGINES (+${highEngPct}% SPD)`,
            short: 'HI ENGINES',
            deg: 360,
            halfRad: Math.PI,
            drainMult: 1.08,
            shieldDmgMult: 1.08,
            upkeepMult: 0,
            speedMult: highEngSpd,
            turnMult: 1.28,
            regenMult: 0.45,
            hitDelay: 6.8,
            visualThickness: 0.36
          };
        }
        return {
          id: 'balanced',
          label: 'BALANCED (FULL TURN & REGEN)',
          short: 'BALANCED',
          deg: 360,
          halfRad: Math.PI,
          drainMult: 1.0,
          shieldDmgMult: 1.0,
          upkeepMult: 0,
          speedMult: 1.0,
          turnMult: 1.0,
          regenMult: 1.0,
          hitDelay: 5.5,
          visualThickness: 1.0
        };
      }

      if (mode === 'off') {
        return {
          id: 'off',
          label: 'ENGINES +25%',
          short: 'OFF',
          deg: 0,
          halfRad: 0,
          drainMult: 1.0,
          shieldDmgMult: 1.0,
          upkeepMult: 0,
          speedMult: 1.25,
          turnMult: 1.20,
          regenMult: 1.35,
          hitDelay: 4.5,
          visualThickness: 0.5
        };
      }
      return {
        id: 'front',
        label: 'SHIELD 180°',
        short: '180°',
        deg: 180,
        halfRad: 90 * HB.Math.DEG_TO_RAD,
        drainMult: 1.0,
        shieldDmgMult: 1.0,
        upkeepMult: 1.0,
        speedMult: 1.0,
        turnMult: 1.0,
        regenMult: 1.0,
        hitDelay: 4.5,
        visualThickness: 1.0
      };
    }

    /** Active shield half-angle in radians */
    getActiveShieldHalfAngle() {
      if (this.def.hasShield === false) return 0;
      if (this.isOrbitalBase) return this.def.frontArcHalfAngle;
      if (this.hasQuadShields) return Math.PI;
      return this.getShieldModeConfig().halfRad;
    }

    /** Set [Q] Power Shift state (used by AI and [Q] cycle) */
    setShieldMode(mode, effects, audio, camera, bypassCooldown) {
      if (this.def.hasShield === false || this.isOrbitalBase) return this.shieldMode;

      if (this.hasQuadShields) {
        let valid = 'balanced';
        if (mode === 'high_shields' || mode === 'focused' || mode === 'wide') valid = 'high_shields';
        else if (mode === 'high_engines' || mode === 'off') valid = 'high_engines';
        else valid = 'balanced';

        if (this.shieldMode === valid) return valid;
        if (!bypassCooldown && (this.shieldModeShiftCooldown || 0) > 0) return this.shieldMode;

        const rapidShift = (this.shieldModeRapidWindow || 0) > 0;
        this.shieldMode = valid;
        this.shieldModeShiftCooldown = 1.5;
        this.highShieldWarmup = valid === 'high_shields' ? 1.5 : 0;
        this.shieldModeReroutePause = rapidShift ? 1.8 : 0;
        this.shieldModeRapidWindow = 3.8;
        if (HB.activeTelemetry) {
          HB.activeTelemetry.recordShieldShift(this, valid, rapidShift);
        }
        this.shieldModePulseTimer = 0.50;
        this.shieldModePulseMode = valid;
        const cfg = this.getShieldModeConfig(valid);
        if (audio && this.isPlayer) {
          if (typeof audio.playPowerShift === 'function') {
            audio.playPowerShift(valid, this.body.x, this.body.y, camera);
          } else {
            audio.playShieldEngage(this.def.scale * 0.85, this.body.x, this.body.y, camera);
          }
        }
        if (effects && this.isPlayer) {
          const col =
            valid === 'high_shields' ? '#7dd3fc' : valid === 'high_engines' ? '#ffd166' : '#52e5b7';
          effects.spawnCallout(this.body.x, this.body.y - this.body.radius - 16, cfg.label, col, 1.05);
          if (typeof effects.spawnRing === 'function') {
            const sr = this.def.shieldRadius || this.body.radius + 20;
            effects.spawnRing(
              this.body.x,
              this.body.y,
              valid === 'high_engines' ? sr * 0.95 : this.body.radius * 0.7,
              valid === 'high_shields' ? sr + 22 : valid === 'high_engines' ? sr * 0.45 : sr + 8,
              col,
              0.38,
              valid === 'high_shields' ? 3.8 : 2.6
            );
          }
        }
        return valid;
      }

      const valid = mode === 'off' ? 'off' : 'front';
      if (this.shieldMode === valid) return valid;
      this.shieldMode = valid;
      if (valid === 'off') this.shieldActive = false;
      return valid;
    }

    /** Cycle [Q] Power Shift: BALANCED -> HIGH SHIELDS -> HIGH ENGINES -> BALANCED (0.8s anti-flicker lock) */
    cycleShieldMode(effects, audio, camera) {
      if (this.def.hasShield === false || this.isOrbitalBase) return 'off';
      if (this.hasQuadShields) {
        if ((this.shieldModeShiftCooldown || 0) > 0) return this.shieldMode;
        const order = ['balanced', 'high_shields', 'high_engines'];
        const curIdx = order.indexOf(this.shieldMode);
        const nextMode = order[(curIdx + 1) % order.length];
        return this.setShieldMode(nextMode, effects, audio, camera, false);
      }
      const nextMode = this.shieldMode === 'off' ? 'front' : 'off';
      return this.setShieldMode(nextMode, effects, audio, camera, true);
    }

    /** Apply EMP Disruption debuff (-35% turn rate & turret traverse speed) */
    applyDisruption(durationSec, effects) {
      if (!this.alive || !durationSec || durationSec <= 0) return;
      const wasDisrupted = (this.disruptedTimer || 0) > 0.1;
      this.disruptedTimer = Math.max(this.disruptedTimer || 0, durationSec);
      if (!wasDisrupted && effects) {
        effects.spawnCallout(this.body.x, this.body.y - this.body.radius - 10, 'DISRUPTED', '#62e8ff', 0.92);
      }
    }

    /** Check whether the struck arc currently has at least one active, non-fried weapon mount eligible for Ion frying */
    hasEligibleIonFryMount(arcKey) {
      if (!this.alive || !Array.isArray(this.weapons)) return false;
      for (let i = 0; i < this.weapons.length; i++) {
        const sl = this.weapons[i];
        if (!sl || sl.offline || (sl.ionFriedTimer || 0) > 0.2) continue;
        if (sl.controlGroup === 'auto') continue;
        const slotArc = sl.armorArc || (sl.mount && sl.mount.armorArc) || null;
        if (this.hasDirectionalArmor && slotArc && arcKey && slotArc !== arcKey) continue;
        return true;
      }
      return false;
    }

    /** Temporarily fry 1 active weapon mount strictly on the struck arc (preferring primary > secondary > secondary_bank) */
    applyCapitalIonMountFry(arcKey, durationSec, effects) {
      if (!this.alive || !durationSec || durationSec <= 0 || !Array.isArray(this.weapons)) return null;
      const candidates = [];
      for (let i = 0; i < this.weapons.length; i++) {
        const sl = this.weapons[i];
        if (!sl || sl.offline || (sl.ionFriedTimer || 0) > 0.2) continue;
        if (sl.controlGroup === 'auto') continue;
        const slotArc = sl.armorArc || (sl.mount && sl.mount.armorArc) || null;
        if (this.hasDirectionalArmor && slotArc && slotArc !== arcKey) continue;
        const prio =
          (slotArc === arcKey ? 4 : 0) +
          (sl.controlGroup === 'primary' ? 3 : sl.controlGroup === 'secondary' ? 2 : 1);
        candidates.push({ sl, prio });
      }
      if (candidates.length === 0) return null;
      candidates.sort((a, b) => b.prio - a.prio);
      const picked = candidates[0].sl;
      picked.ionFriedTimer = Math.max(picked.ionFriedTimer || 0, durationSec);
      this._clearSlotChannels(picked);
      if (effects) {
        const lbl = (picked.mount && picked.mount.label) || (picked.def && picked.def.shortName) || 'WEAPON';
        effects.spawnCallout(
          this.body.x,
          this.body.y - this.body.radius - 26,
          `${lbl} FRIED!`,
          '#c084fc',
          1.08
        );
      }
      return picked.mount ? picked.mount.id : picked.weaponId;
    }

    /**
     * Attach a thermal Quadrant Burn DoT (Thermite Torpedo / Plasma Jet) to a specific hull facing.
     * Delays shield recharge & pauses SHIELDS DOWN reboot while burning, WITHOUT resetting offline mount repair!
     */
    applyQuadBurn(quadKey, totalDamage, durationSec, color, effects) {
      if (!this.alive || !totalDamage || totalDamage <= 0 || !durationSec || durationSec <= 0) return;
      const k =
        quadKey === 'front' || quadKey === 'left' || quadKey === 'right' || quadKey === 'rear'
          ? quadKey
          : 'front';
      if (!this.quadBurns) {
        this.quadBurns = { front: null, left: null, right: null, rear: null };
      }
      const dps = totalDamage / Math.max(0.5, durationSec);
      const existing = this.quadBurns[k];
      if (existing && existing.remaining > 0) {
        existing.dps = Math.max(existing.dps, dps);
        existing.remaining = Math.max(existing.remaining, durationSec);
        existing.duration = Math.max(existing.duration, durationSec);
        if (color) existing.color = color;
      } else {
        this.quadBurns[k] = {
          dps,
          remaining: durationSec,
          duration: durationSec,
          tickTimer: 0.45,
          emberTimer: 0.05,
          color: color || '#ff8c3a'
        };
        if (effects) {
          const label = k === 'front' ? 'FORE' : k === 'rear' ? 'AFT' : k === 'left' ? 'PORT' : 'STBD';
          effects.spawnCallout(
            this.body.x,
            this.body.y - this.body.radius - 14,
            `${label} BURNING`,
            color || '#ff8c3a',
            0.88
          );
        }
      }
    }

    _updateQuadBurns(dt, effects) {
      if (!this.alive || !this.quadBurns) return;
      const quads = ['front', 'left', 'right', 'rear'];
      const tickInterval = 0.45;
      for (let i = 0; i < quads.length; i++) {
        const k = quads[i];
        const b = this.quadBurns[k];
        if (!b) continue;
        b.remaining -= dt;
        if (this.hasQuadShields && this.shields) {
          this.shields.hitTimers[k] = 0;
        }
        const localAng =
          k === 'front' ? 0 : k === 'rear' ? Math.PI : k === 'left' ? -Math.PI * 0.5 : Math.PI * 0.5;
        const worldAng = this.body.angle + localAng;
        const rimR = (this.body.radius || 28) * 0.85;
        const bx = this.body.x + Math.cos(worldAng) * rimR;
        const by = this.body.y + Math.sin(worldAng) * rimR;

        if (effects) {
          b.emberTimer -= dt;
          if (b.emberTimer <= 0) {
            b.emberTimer = 0.095;
            const spreadAng = worldAng + HB.RNG.vfxRange(-0.45, 0.45);
            const ex = this.body.x + Math.cos(spreadAng) * rimR;
            const ey = this.body.y + Math.sin(spreadAng) * rimR;
            // Billowing dark charcoal cel-inked burn plume lit crimson from inside
            effects.spawnParticle({
              x: ex,
              y: ey,
              vx: this.body.vx * 0.52 + Math.cos(spreadAng) * HB.RNG.vfxRange(14, 34),
              vy: this.body.vy * 0.52 + Math.sin(spreadAng) * HB.RNG.vfxRange(14, 34),
              drag: 1.8,
              size: HB.RNG.vfxRange(3.4, 5.2),
              endSize: HB.RNG.vfxRange(10.5, 14.5),
              life: HB.RNG.vfxRange(0.46, 0.72),
              color: HB.RNG.vfx() < 0.55 ? '#111827' : '#1f2937',
              coreColor: 'rgba(239, 68, 68, 0.42)',
              strokeColor: HB.Palette.INK,
              alpha: 0.86,
              shape: 'cel_puff'
            });
            // Dripping/flickering molten slag spark
            effects.spawnParticle({
              x: ex,
              y: ey,
              vx: this.body.vx * 0.55 + Math.cos(spreadAng) * HB.RNG.vfxRange(26, 68),
              vy: this.body.vy * 0.55 + Math.sin(spreadAng) * HB.RNG.vfxRange(26, 68),
              drag: 1.9,
              size: HB.RNG.vfxRange(2.2, 3.8),
              endSize: 0.5,
              life: HB.RNG.vfxRange(0.28, 0.48),
              color: HB.RNG.vfx() < 0.35 ? '#fb923c' : b.color || '#ef4444',
              alpha: 0.94,
              shape: 'spark',
              additive: true
            });
          }
        }

        b.tickTimer -= dt;
        if (b.tickTimer <= 0) {
          b.tickTimer += tickInterval;
          const tickDmg = b.dps * tickInterval;
          const hitRes = this.applyHit({
            x: bx,
            y: by,
            damage: tickDmg,
            weapon: {
              id: 'quad_burn',
              shieldDamageMult: 1.0,
              hullDamageMult: 1.0
            },
            continuous: true,
            skipRepairReset: true,
            suppressRipple: true,
            isBurnTick: true
          });
          if (hitRes && HB.activeTelemetry) {
            HB.activeTelemetry.recordHit(null, this, { id: 'quad_burn' }, hitRes);
          }
          if (effects && hitRes && this.alive) {
            effects.spawnRing(bx, by, 3, 13, b.color || '#ff8c3a', 0.18, 1.4);
            if (hitRes.armorBreachPlates && typeof effects.spawnArmorBreachPlates === 'function') {
              effects.spawnArmorBreachPlates(this, hitRes.armorBreachPlates, bx, by);
            }
            if (hitRes.partDetached && typeof effects.spawnDetachedHullPart === 'function') {
              const snap =
                HB.instance && HB.instance.renderer && typeof HB.instance.renderer.getShipSpriteSnapshot === 'function'
                  ? HB.instance.renderer.getShipSpriteSnapshot(this)
                  : null;
              effects.spawnDetachedHullPart(this, hitRes.partDetached, snap, bx, by);
              const lbl =
                HB.HullParts && typeof HB.HullParts.getDetachCallout === 'function'
                  ? HB.HullParts.getDetachCallout(this.def.id, this.def.shipClass, hitRes.partDetached)
                  : `${String(hitRes.partDetached).toUpperCase()} SHEARED!`;
              effects.spawnCallout(bx, by - 22, lbl, '#ffb84d', 1.14);
            }
            if (hitRes.partShattered && typeof effects.spawnShatteredProwDebris === 'function') {
              const snap =
                HB.instance && HB.instance.renderer && typeof HB.instance.renderer.getShipSpriteSnapshot === 'function'
                  ? HB.instance.renderer.getShipSpriteSnapshot(this)
                  : null;
              effects.spawnShatteredProwDebris(this, hitRes.partShattered, snap, bx, by);
              const lbl =
                HB.HullParts && typeof HB.HullParts.getShatterCallout === 'function'
                  ? HB.HullParts.getShatterCallout(this.def.id, this.def.shipClass, hitRes.partShattered)
                  : 'PROW SHATTERED!';
              effects.spawnCallout(bx, by - 22, lbl, '#ff8b38', 1.14);
            }
          }
          if (!this.alive) return;
        }

        if (b.remaining <= 0) {
          this.quadBurns[k] = null;
        }
      }
    }

    /**
     * Classify whether the given world point falls inside this ship's active Shield arc(s).
     */
    classifyHitArc(worldX, worldY) {
      if (this.def.hasShield === false) {
        return 'EXPOSED';
      }
      if (this.hasQuadShields && this.shields) {
        const quadKey = this.classifyArmorArc(worldX, worldY);
        return this.isShieldUpOnArc(quadKey) ? quadKey.toUpperCase() : 'EXPOSED';
      }
      const halfAngle = this.getActiveShieldHalfAngle();
      if (halfAngle <= 0.01) return 'EXPOSED';
      const impactAngle = Math.atan2(worldY - this.body.y, worldX - this.body.x);
      const rel = Math.abs(HB.Math.angleDelta(this.body.angle, impactAngle));

      if (rel <= halfAngle) {
        return 'FRONT';
      }
      if (this.dualShieldArcs) {
        const oppRel = Math.abs(HB.Math.angleDelta(this.body.angle + Math.PI, impactAngle));
        if (oppRel <= halfAngle) {
          return 'FRONT';
        }
      }
      return 'EXPOSED';
    }

    /**
     * Classify a world impact point into one of 4 equal 90° Cardinal armor/shield quadrants:
     * 'front' (±45° = 90°), 'rear' (±45° aft = 90°), 'left' (90°), 'right' (90°).
     */
    classifyArmorArc(worldX, worldY) {
      const impactAngle = Math.atan2(worldY - this.body.y, worldX - this.body.x);
      const rel = HB.Math.angleDelta(this.body.angle, impactAngle);
      const absRel = Math.abs(rel);
      const frontHalf =
        (this.armor && this.armor.frontHalfRad) || 45 * HB.Math.DEG_TO_RAD;
      const rearHalf =
        (this.armor && this.armor.rearHalfRad) || 45 * HB.Math.DEG_TO_RAD;

      if (absRel <= frontHalf) return 'front';
      if (absRel >= Math.PI - rearHalf) return 'rear';
      return rel < 0 ? 'left' : 'right';
    }

    hasDamagedSystems() {
      if (!this.hasDirectionalArmor) return false;
      if ((this.engineDamage || 0) > 0.04) return true;
      for (let i = 0; i < this.weapons.length; i++) {
        if (this.weapons[i].offline) return true;
      }
      return false;
    }

    getOfflineMountCount() {
      let n = 0;
      for (let i = 0; i < this.weapons.length; i++) {
        if (this.weapons[i].offline) n++;
      }
      return n;
    }

    canTriggerRepair() {
      return false;
    }

    /** Active [R] repair removed — offline mounts & damaged engines recover passively only when kept out of fire */
    triggerRepair() {
      return false;
    }

    _updateDirectionalArmorAndRepair(dt, effects) {
      const a = this.armor;
      if (!a) return;
      const arcs = ['front', 'left', 'right', 'rear'];
      for (let i = 0; i < arcs.length; i++) {
        const k = arcs[i];
        a.hitTimers[k] = (a.hitTimers[k] || 0) + dt;
        if (a.breachFlash[k] > 0) {
          a.breachFlash[k] = Math.max(0, a.breachFlash[k] - dt * 2.4);
        }
      }

      if (this.sysHitFlashTimer > 0) {
        this.sysHitFlashTimer = Math.max(0, this.sysHitFlashTimer - dt * 1.4);
      }

      this.repairCooldown = 0;
      this.repairActiveTimer = 0;

      const da = this.def.directionalArmor || {};
      const rebootDelay = da.rebootDelay !== undefined ? da.rebootDelay : 2.0;
      const rebootDur = Math.max(5.0, da.rebootDuration || 22.5);
      const passiveRate = dt / rebootDur;

      // Purely passive reboot for offline mounts (requires breached side out of fire; sheared-off parts cannot reboot)
      for (let i = 0; i < this.weapons.length; i++) {
        const sl = this.weapons[i];
        if (!sl.offline || sl.sheared) continue;
        const arcKey = sl.armorArc || 'front';
        if ((a.hitTimers[arcKey] || 0) >= rebootDelay) {
          sl.rebootProgress = Math.min(1, (sl.rebootProgress || 0) + passiveRate);
          if (sl.rebootProgress >= 1) {
            sl.offline = false;
            sl.mountDamage = 0;
            sl.rebootProgress = 0;
            sl.arcReadyFlash = 1.0;
            if (effects) {
              const mp = this.getMountWorldPos(sl);
              effects.spawnRing(mp.x, mp.y, 4, 22, '#52e5b7', 0.25, 2.0);
              if (this.isPlayer) {
                effects.spawnCallout(mp.x, mp.y - 12, `${sl.mount.label} ONLINE`, '#52e5b7', 0.85);
              }
            }
          }
        }
      }

      // Purely passive recovery for damaged rear engines
      if (this.engineDamage > 0) {
        if ((a.hitTimers.rear || 0) >= rebootDelay) {
          this.engineRebootProgress = Math.min(1, (this.engineRebootProgress || 0) + passiveRate);
          if (this.engineRebootProgress >= 1) {
            this.engineDamage = 0;
            this.engineRebootProgress = 0;
            if (effects && this.isPlayer) {
              effects.spawnCallout(
                this.body.x,
                this.body.y - this.body.radius - 10,
                'ENGINES RESTORED',
                '#52e5b7',
                0.85
              );
            }
          }
        }
      } else {
        this.engineRebootProgress = 0;
      }
    }

    /** Cached normalized disjoint hull-part fracture layout for this ship */
    getHullPartLayout() {
      if (this._hullPartLayout) return this._hullPartLayout;
      if (!HB.HullParts || typeof HB.HullParts.getShipLayout !== 'function') return null;
      this._hullPartLayout = HB.HullParts.getShipLayout(
        this.def.id,
        this.def.shipClass,
        this.hullBreakSeed || 1,
        this.factionId
      );
      return this._hullPartLayout;
    }

    /** Exact world-space square draw size matching the renderer's hull sprite/canvas */
    getHullDrawSize() {
      if (HB.Sprites && HB.Sprites.HULL_DRAW_SIZE && HB.Sprites.HULL_DRAW_SIZE[this.def.id]) {
        return HB.Sprites.HULL_DRAW_SIZE[this.def.id];
      }
      if (this.def.shipClass === 'Destroyer') {
        const r = (this.def && this.def.radius) || (this.body && this.body.radius) || 320;
        return Math.round(r * 2.3);
      }
      return Math.round(((this.body && this.body.radius) || 60) * 2.8);
    }

    /** Universal exposed-damage threshold before a battered ship side's gun-bearing section shears/shatters (34% maxHull = ~66% hull) */
    getPartShearThreshold(arcKey) {
      if (this.isOrbitalBase) return Infinity;
      const fs = this.def && this.def.flankShear;
      if (fs) {
        if (Array.isArray(fs.arcs) && fs.arcs.indexOf(arcKey) === -1) return Infinity;
        return Math.round(this.maxHull * (fs.damageRatio || 0.34));
      }
      if (!this.hasDirectionalArmor) return Infinity;
      return Math.max(55, Math.round(this.maxHull * 0.34));
    }

    /** True if any weapon mount (online, offline, or sheared) physically sits inside this hull section */
    _partHasAnyMount(partKey) {
      const layout = this.getHullPartLayout();
      const partDef = layout && layout.parts ? layout.parts[partKey] : null;
      if (!partDef || !partDef.poly || !HB.HullParts || !Array.isArray(this.weapons)) return false;
      const half = this.getHullDrawSize() * 0.5;
      for (let i = 0; i < this.weapons.length; i++) {
        const sl = this.weapons[i];
        if (!sl || !sl.mount) continue;
        if (HB.HullParts.pointInPoly((sl.mount.x || 0) / half, (sl.mount.y || 0) / half, partDef.poly)) {
          return true;
        }
      }
      return false;
    }

    /** True if every weapon mount physically seated inside this hull section is already knocked offline */
    _areSeatedMountsDisabled(arcKey) {
      const layout = this.getHullPartLayout();
      const partDef = layout && layout.parts ? layout.parts[arcKey] : null;
      if (!partDef || !partDef.poly || !HB.HullParts || !Array.isArray(this.weapons)) return true;
      const half = this.getHullDrawSize() * 0.5;
      for (let i = 0; i < this.weapons.length; i++) {
        const sl = this.weapons[i];
        if (!sl || !sl.mount || sl.offline || sl.sheared) continue;
        if (HB.HullParts.pointInPoly((sl.mount.x || 0) / half, (sl.mount.y || 0) / half, partDef.poly)) {
          return false;
        }
      }
      return true;
    }

    /** True if clipping off this front/bow section would leave 0 intact bow sections (preventing headless living ships!) */
    _wouldDecapitateFront(partKey) {
      const layout = this.getHullPartLayout();
      if (!layout || !layout.parts || !layout.parts[partKey]) return false;
      if (layout.parts[partKey].arc !== 'front') return false;
      const frontList =
        layout.arcParts && Array.isArray(layout.arcParts.front) && layout.arcParts.front.length > 0
          ? layout.arcParts.front
          : ['front'];
      let remainingIntactAfter = 0;
      for (let i = 0; i < frontList.length; i++) {
        const k = frontList[i];
        if (k === partKey) continue;
        if (!this.detachedParts || !this.detachedParts[k]) {
          remainingIntactAfter++;
        }
      }
      return remainingIntactAfter <= 0;
    }

    /** True if clipping off this rear/stern section would leave 0 intact stern engine banks on a living ship */
    _wouldStripAllRearEngines(partKey) {
      const layout = this.getHullPartLayout();
      if (!layout || !layout.parts || !layout.parts[partKey]) return false;
      if (layout.parts[partKey].arc !== 'rear') return false;
      const rearList =
        layout.arcParts && Array.isArray(layout.arcParts.rear) && layout.arcParts.rear.length > 0
          ? layout.arcParts.rear
          : ['rear'];
      let remainingIntactAfter = 0;
      for (let i = 0; i < rearList.length; i++) {
        const k = rearList[i];
        if (k === partKey) continue;
        if (!this.detachedParts || !this.detachedParts[k]) {
          remainingIntactAfter++;
        }
      }
      return remainingIntactAfter <= 0;
    }

    /** True if any hull sub-part belonging to the given cardinal arc has been sheared or shattered */
    isArcDetached(arcKey) {
      if (!this.hasDetachedParts || !this.detachedParts) return false;
      if (this.detachedParts[arcKey]) return true;
      const layout = this.getHullPartLayout();
      const list = layout && layout.arcParts && layout.arcParts[arcKey];
      if (Array.isArray(list)) {
        for (let i = 0; i < list.length; i++) {
          if (this.detachedParts[list[i]]) return true;
        }
      }
      return false;
    }

    /** Helper: permanently shear off all weapon mounts physically seated inside a destroyed/sheared hull section */
    _shearSeatedMounts(partKey) {
      const layout = this.getHullPartLayout();
      const partDef = layout && layout.parts ? layout.parts[partKey] : null;
      const half = this.getHullDrawSize() * 0.5;
      if (partDef && partDef.poly && HB.HullParts && Array.isArray(this.weapons)) {
        for (let i = 0; i < this.weapons.length; i++) {
          const sl = this.weapons[i];
          if (!sl || !sl.mount || sl.sheared) continue;
          if (HB.HullParts.pointInPoly((sl.mount.x || 0) / half, (sl.mount.y || 0) / half, partDef.poly)) {
            sl.sheared = true;
            sl.offline = true;
            sl.rebootProgress = 0;
            sl.arcResetFlash = 1.0;
            this._clearSlotChannels(sl);
          }
        }
      }
      return partDef;
    }

    /** Physically shear a battered side/sub-section off this ship (updates detachedParts & marks seated offline mounts sheared) */
    _detachHullPart(partKey) {
      if (!partKey || !this.detachedParts || this.detachedParts[partKey]) return false;
      this.detachedParts[partKey] = true;
      this.detachedPartGlow[partKey] = 1.0;
      this.hasDetachedParts = true;

      const partDef = this._shearSeatedMounts(partKey);

      // Subtle tactile recoil shudder when a wing/sponson rips loose
      if (this.body && typeof this.body.applyAngularImpulse === 'function') {
        const partArc = (partDef && partDef.arc) || partKey;
        const kickSign = partArc === 'left' ? 1 : partArc === 'right' ? -1 : HB.RNG.sim() < 0.5 ? -1 : 1;
        this.body.applyAngularImpulse(kickSign * Math.min(0.10, (this.def.maxTurnRate || 0.6) * 0.14));
      }
      return true;
    }

    /** Shatter a bow/prow section in-place (marks seated mounts permanently LOST & blasts armor plating off without decapitating the hull) */
    _shatterHullPart(partKey) {
      if (!partKey || !this.shatteredParts || this.shatteredParts[partKey] || (this.detachedParts && this.detachedParts[partKey])) {
        return false;
      }
      this.shatteredParts[partKey] = true;
      this.shatteredPartGlow[partKey] = 1.0;
      this.hasShatteredParts = true;

      this._shearSeatedMounts(partKey);

      if (this.body && typeof this.body.applyAngularImpulse === 'function') {
        const kickSign = HB.RNG.sim() < 0.5 ? -1 : 1;
        this.body.applyAngularImpulse(kickSign * Math.min(0.08, (this.def.maxTurnRate || 0.6) * 0.10));
      }
      return true;
    }

    /** Helper: get Live Armor Rating (AR) on a given arc (scales linearly down to 0 as armor plate thins) */
    getLiveArmorRating(arcKey) {
      if (!this.hasDirectionalArmor || !this.armor) return 0;
      const a = this.armor;
      const maxAR = a.armorRating || 0;
      if (maxAR <= 0) return 0;
      const cur = a[arcKey] || 0;
      if (cur <= 0) return 0;
      const maxKey =
        arcKey === 'front' ? 'maxFront' : arcKey === 'rear' ? 'maxRear' : arcKey === 'left' ? 'maxLeft' : 'maxRight';
      const maxVal = Math.max(1, a[maxKey] || 1);
      return maxAR * HB.Math.clamp(cur / maxVal, 0, 1);
    }

    /**
     * Route post-shield hull damage through 4-Arc Directional Armor using ONE universal law:
     *   LiveAR = MaxAR * (RemainingArmor / MaxArmor)
     *   Penetration = D / (D + LiveAR)
     * - Universal 3-stage structural breakdown per side:
     *     1) Armor hits 0 -> unarmed outer armor slab shears off (or armor-plate shatter burst if all chunks hold guns)
     *     2) Every 15% of maxHull exposed on that side (~85% hull) -> knocks 1 seated mount offline (Ion = 2.4x)
     *     3) 34% of maxHull exposed on that side (~66% hull, +15% per extra gun) -> gun-bearing section shears off
     *        (or shatters in-place for the last intact bow section so living ships never look headless!)
     */
    _applyDirectionalHullDamage(
      dmg,
      hitX,
      hitY,
      isContinuous,
      weapon,
      effectiveHitSizeOverride,
      skipRepairReset
    ) {
      const a = this.armor;
      const da = this.def.directionalArmor || {};
      const arcKey = this.classifyArmorArc(hitX, hitY);

      if (!skipRepairReset && (!isContinuous || dmg >= 0.45)) {
        a.hitTimers[arcKey] = 0;
      }

      let armorAbsorbed = 0;
      let armorStripped = false;
      let armorBreachPlates = null;
      let innerHullDmg = 0;
      let mountDisabled = null;
      let engineDamagedNow = false;
      let partDetached = null;
      let partShattered = null;
      let penRatio = 1.0;
      let glanced = false;
      let liveAR = 0;

      const prevArmor = a[arcKey] || 0;
      if (prevArmor > 0) {
        liveAR = this.getLiveArmorRating(arcKey);
        // Framerate-independent effective hit size for continuous beams (0.25s pulse or ramping Cutting Beam D)
        const effectiveHitSize =
          effectiveHitSizeOverride !== undefined && effectiveHitSizeOverride > 0
            ? effectiveHitSizeOverride
            : isContinuous
              ? Math.max(8, ((weapon && weapon.damagePerSec) || 30) * 0.25)
              : dmg;
        penRatio = liveAR > 0 ? effectiveHitSize / (effectiveHitSize + liveAR) : 1.0;
        glanced = liveAR > 0 && penRatio < 0.35 && !(weapon && weapon.armorAblationMult > 1);

        const ablationMult = (weapon && weapon.armorAblationMult) || 1.0;
        const effectiveArmorDmg = dmg * penRatio * ablationMult;
        armorAbsorbed = Math.min(prevArmor, effectiveArmorDmg);
        a[arcKey] = Math.max(0, prevArmor - armorAbsorbed);
        a.breachFlash[arcKey] = Math.max(
          a.breachFlash[arcKey] || 0,
          glanced ? 0.24 : isContinuous ? 0.38 : 0.85
        );
        if (a[arcKey] <= 0) {
          armorStripped = true;
          a.breachFlash[arcKey] = 1.0;
        }
        const leftoverFrac =
          effectiveArmorDmg > 0 ? Math.max(0, (effectiveArmorDmg - armorAbsorbed) / effectiveArmorDmg) : 0;
        innerHullDmg = dmg * leftoverFrac;
      } else {
        innerHullDmg = dmg;
        a.breachFlash[arcKey] = Math.max(a.breachFlash[arcKey] || 0, isContinuous ? 0.25 : 0.65);
      }

      // Ion weapons hit exposed hulls (or any unshielded ship) with heavy subsystem knockout pressure (2.4x)
      const subMult = weapon && weapon.subsystemDamageMult ? weapon.subsystemDamageMult : 1.0;
      const subsystemHitDmg =
        innerHullDmg > 0
          ? innerHullDmg * subMult
          : weapon && weapon.isIon
            ? dmg * 0.55 * subMult
            : 0;

      if (innerHullDmg > 0) {
        const minHullFloor =
          this.isCaptureTarget && this.captureState !== 'captured'
            ? Math.max(25, this.captureSuppressHull || Math.round(this.maxHull * 0.22))
            : 0;
        this.hull = Math.max(minHullFloor, this.hull - innerHullDmg);

        // Taking direct fire on an open/breached side sets back ongoing repair progress by 25% (instead of a full wipe)
        if (!skipRepairReset) {
          for (let i = 0; i < this.weapons.length; i++) {
            const sl = this.weapons[i];
            if (sl.offline && !sl.sheared && sl.armorArc === arcKey && (sl.rebootProgress || 0) > 0) {
              sl.rebootProgress = Math.max(0, sl.rebootProgress - 0.25);
              sl.arcResetFlash = 0.7;
            }
          }
          if (arcKey === 'rear' && (this.engineDamage || 0) > 0) {
            this.engineRebootProgress = Math.max(0, (this.engineRebootProgress || 0) - 0.25);
          }
        }
      }

      if (subsystemHitDmg > 0) {
        // Universal 15% maxHull threshold per mount disable (~85% hull on 1st mount, ~70% on 2nd, ~55% on 3rd)
        const mountThresh = Math.max(35, Math.round(this.maxHull * 0.15));
        for (let i = 0; i < this.weapons.length; i++) {
          const sl = this.weapons[i];
          if (sl.offline || sl.sheared || sl.armorArc !== arcKey) continue;
          sl.mountDamage = (sl.mountDamage || 0) + subsystemHitDmg;
          if (sl.mountDamage >= mountThresh) {
            sl.offline = true;
            sl.mountDamage = mountThresh;
            sl.rebootProgress = 0;
            sl.arcResetFlash = 1.0;
            this._clearSlotChannels(sl);
            mountDisabled = sl;
          }
          break;
        }

        if (arcKey === 'rear') {
          const engThresh = Math.max(30, da.engineDisableThreshold || 65);
          const prevEng = this.engineDamage || 0;
          this.engineDamage = Math.min(1, prevEng + subsystemHitDmg / engThresh);
          this.engineRebootProgress = 0;
          if (prevEng < 0.5 && this.engineDamage >= 0.5) {
            engineDamagedNow = true;
          }
        }
      }

      // Stage 1 (Armor hits 0): immediately shear the nearest unarmed outer armor slab on this side if one exists;
      // otherwise emit an armor-plate shatter burst so every ship/side gets an unmistakable visual breach cue!
      if (armorStripped && this.detachedParts && this.hull > 0) {
        const layout = this.getHullPartLayout();
        const arcList =
          layout && layout.arcParts && Array.isArray(layout.arcParts[arcKey]) && layout.arcParts[arcKey].length > 0
            ? layout.arcParts[arcKey]
            : [arcKey];
        let hasHitLoc = false;
        let locNX = 0;
        let locNY = 0;
        if (typeof hitX === 'number' && typeof hitY === 'number' && isFinite(hitX) && isFinite(hitY) && this.body) {
          const half = Math.max(1, this.getHullDrawSize() * 0.5);
          const dx = hitX - this.body.x;
          const dy = hitY - this.body.y;
          const cosA = Math.cos(-this.body.angle);
          const sinA = Math.sin(-this.body.angle);
          locNX = (dx * cosA - dy * sinA) / half;
          locNY = (dx * sinA + dy * cosA) / half;
          hasHitLoc = true;
        }
        let unarmedKey = null;
        let bestDistSq = Infinity;
        for (let ai = 0; ai < arcList.length; ai++) {
          const pk = arcList[ai];
          if (this.detachedParts[pk] || (this.shatteredParts && this.shatteredParts[pk])) continue;
          if (this._partHasAnyMount(pk)) continue;
          if (this._wouldDecapitateFront(pk) || this._wouldStripAllRearEngines(pk)) continue;
          if (!hasHitLoc || !layout || !layout.parts || !layout.parts[pk]) {
            unarmedKey = pk;
            break;
          }
          const pd = layout.parts[pk];
          const ddx = locNX - (pd.cx || 0);
          const ddy = locNY - (pd.cy || 0);
          const d2 = ddx * ddx + ddy * ddy;
          if (d2 < bestDistSq) {
            bestDistSq = d2;
            unarmedKey = pk;
          }
        }
        if (unarmedKey && this._detachHullPart(unarmedKey)) {
          partDetached = unarmedKey;
        } else {
          armorBreachPlates = arcKey;
        }
      }

      // Stage 3 (Exposed structural overkill): accumulate inner hull damage on this side;
      // at 34% maxHull (~66% hull, +15% per additional gun chunk on multi-gun sides), shear or shatter the next section!
      if (innerHullDmg > 0 && this.partSideDamage && this.detachedParts && this.hull > 0) {
        this.partSideDamage[arcKey] = (this.partSideDamage[arcKey] || 0) + innerHullDmg;
        if (!partDetached && !partShattered) {
          const layout = this.getHullPartLayout();
          const arcList =
            layout && layout.arcParts && Array.isArray(layout.arcParts[arcKey]) && layout.arcParts[arcKey].length > 0
              ? layout.arcParts[arcKey]
              : [arcKey];
          const remaining = [];
          for (let ai = 0; ai < arcList.length; ai++) {
            const pk = arcList[ai];
            if (!this.detachedParts[pk] && !(this.shatteredParts && this.shatteredParts[pk])) {
              remaining.push(pk);
            }
          }
          if (remaining.length > 0) {
            const priorGunShears = (this.gunShearedByArc && this.gunShearedByArc[arcKey]) || 0;
            const stepThresh = Math.max(55, Math.round(this.maxHull * (0.34 + priorGunShears * 0.15)));
            if (this.partSideDamage[arcKey] >= stepThresh) {
              // Convert hit position into ship-local normalized coordinates so hits rip off the struck sub-section first
              let hasHitLoc = false;
              let locNX = 0;
              let locNY = 0;
              if (typeof hitX === 'number' && typeof hitY === 'number' && isFinite(hitX) && isFinite(hitY) && this.body) {
                const half = Math.max(1, this.getHullDrawSize() * 0.5);
                const dx = hitX - this.body.x;
                const dy = hitY - this.body.y;
                const cosA = Math.cos(-this.body.angle);
                const sinA = Math.sin(-this.body.angle);
                locNX = (dx * cosA - dy * sinA) / half;
                locNY = (dx * sinA + dy * cosA) / half;
                hasHitLoc = true;
              }
              let chosenKey = null;
              let bestDistSq = Infinity;
              for (let ri = 0; ri < remaining.length; ri++) {
                const pk = remaining[ri];
                if (!this._areSeatedMountsDisabled(pk)) continue;
                if (!hasHitLoc || !layout || !layout.parts || !layout.parts[pk]) {
                  chosenKey = pk;
                  break;
                }
                const pd = layout.parts[pk];
                const ddx = locNX - (pd.cx || 0);
                const ddy = locNY - (pd.cy || 0);
                const d2 = ddx * ddx + ddy * ddy;
                if (d2 < bestDistSq) {
                  bestDistSq = d2;
                  chosenKey = pk;
                }
              }
              if (chosenKey) {
                if (this._wouldDecapitateFront(chosenKey) || this._wouldStripAllRearEngines(chosenKey)) {
                  if (this._shatterHullPart(chosenKey)) {
                    partShattered = chosenKey;
                    if (this.gunShearedByArc) this.gunShearedByArc[arcKey] = priorGunShears + 1;
                  }
                } else if (this._detachHullPart(chosenKey)) {
                  partDetached = chosenKey;
                  if (this.gunShearedByArc) this.gunShearedByArc[arcKey] = priorGunShears + 1;
                }
              }
            }
          }
        }
      }

      return {
        armorArc: arcKey,
        armorAbsorbed,
        armorStripped,
        armorBreachPlates,
        innerHullDmg,
        mountDisabled,
        engineDamagedNow,
        partDetached,
        partShattered,
        penRatio,
        glanced,
        liveAR
      };
    }

    /**
     * Unified shield & hull damage resolver:
     * - Pure 1.0x vs Shields on ALL non-Ion weapons (no Energy/Kinetic color multipliers!).
     * - 4-Quadrant Shields (FORE / PORT / STBD / AFT) on Corvettes & Frigates:
     *   hits drain the matching facing quadrant; reaching 0 triggers faction-specific SHIELDS DOWN timer.
     * - Ion (Electric Blue): BLOCKED BY SHIELDS (0.12x shield, no disruption while shielded);
     *   cripples turns/turrets & 2.4x subsystem disable on unshielded hits!
     */
    applyHit(hitInfo) {
      if (!this.alive) return null;

      const hitX = hitInfo.x;
      const hitY = hitInfo.y;
      const weapon = hitInfo.weapon;
      const baseDamage = hitInfo.damage;
      const arc = this.classifyHitArc(hitX, hitY);
      const isContinuous = Boolean(hitInfo.continuous);

      const shieldMult =
        weapon && weapon.shieldDamageMult !== undefined ? weapon.shieldDamageMult : 1.0;
      const hullMult =
        weapon && weapon.hullDamageMult !== undefined ? weapon.hullDamageMult : 1.0;

      if (hitInfo.impulseX || hitInfo.impulseY) {
        this.body.applyImpulse(hitInfo.impulseX || 0, hitInfo.impulseY || 0);
      }
      if (hitInfo.angularImpulse) {
        this.body.applyAngularImpulse(hitInfo.angularImpulse);
      }

      if (this.cloaked && baseDamage > 0) {
        this.breakCloak('HIT', null, null, null);
      }

      let effHitX = hitX;
      let effHitY = hitY;
      let hellboreEnveloping = false;
      let hellboreQuad = null;

      if (this.hasQuadShields && this.shields) {
        const quadOutcome = this._applyQuadShieldHit(
          hitInfo,
          hitX,
          hitY,
          weapon,
          baseDamage,
          isContinuous,
          shieldMult,
          hullMult
        );
        if (quadOutcome.result) return quadOutcome.result;
        effHitX = quadOutcome.effHitX;
        effHitY = quadOutcome.effHitY;
        hellboreEnveloping = quadOutcome.hellboreEnveloping;
        hellboreQuad = quadOutcome.hellboreQuad;
      } else if (this.def.hasShield !== false && arc === 'FRONT' && this.shieldActive && this.energy > 0) {
        return this._applyLegacyShieldHit(
          hitInfo,
          hitX,
          hitY,
          weapon,
          baseDamage,
          arc,
          isContinuous,
          shieldMult,
          hullMult
        );
      }

      return this._applyHullAndArmorHit(
        hitInfo,
        effHitX,
        effHitY,
        weapon,
        baseDamage,
        arc,
        isContinuous,
        hullMult,
        hellboreEnveloping,
        hellboreQuad
      );
    }

    _applyQuadShieldHit(hitInfo, hitX, hitY, weapon, baseDamage, isContinuous, shieldMult, hullMult) {
      // --- 4-Quadrant Warship Shield Routing (Corvettes, Frigates, Destroyers & Cruisers) ---
      const s = this.shields;
      let effHitX = hitX;
      let effHitY = hitY;
      let hellboreEnveloping = false;
      let hellboreQuad = null;
      let quadKey = this.classifyArmorArc(hitX, hitY);
      if (weapon && weapon.isHellbore) {
        // Classic SFB Hydran Hellbore: wraps all 4 quadrants and dumps payload into the WEAKEST or DOWN facing!
        const quads = ['front', 'left', 'right', 'rear'];
        const maxMap = {
          front: Math.max(1, s.maxFront || 1),
          left: Math.max(1, s.maxLeft || 1),
          right: Math.max(1, s.maxRight || 1),
          rear: Math.max(1, s.maxRear || 1)
        };
        let bestQ = quadKey;
        let bestDown = false;
        let bestScore = Infinity;
        for (let qi = 0; qi < quads.length; qi++) {
          const q = quads[qi];
          const isDown = (s.downTimers[q] || 0) > 0 || (s[q] || 0) <= 0.01;
          const ratio = (s[q] || 0) / maxMap[q];
          if (isDown) {
            const armRatio = this.armor ? (this.armor[q] || 0) / Math.max(1, this.armor['max' + q[0].toUpperCase() + q.slice(1)] || 1) : 1;
            if (!bestDown || armRatio < bestScore) {
              bestDown = true;
              bestScore = armRatio;
              bestQ = q;
            }
          } else if (!bestDown) {
            const sc = ratio + (s[q] || 0) * 1e-6;
            if (sc < bestScore) {
              bestScore = sc;
              bestQ = q;
            }
          }
        }
        quadKey = bestQ;
        hellboreEnveloping = true;
        hellboreQuad = quadKey;
        this.hellboreCageDuration = 1.35;
        this.hellboreCageTimer = 1.35;
        this.hellboreCageQuad = quadKey;
        this.hellboreImpactLocalAngle = HB.Math.normalizeAngle(
          Math.atan2(hitY - this.body.y, hitX - this.body.x) - this.body.angle
        );
        const qLocalAng =
          quadKey === 'front' ? 0 : quadKey === 'right' ? Math.PI * 0.5 : quadKey === 'left' ? -Math.PI * 0.5 : Math.PI;
        const qWorldAng = this.body.angle + qLocalAng;
        effHitX = this.body.x + Math.cos(qWorldAng) * this.body.radius;
        effHitY = this.body.y + Math.sin(qWorldAng) * this.body.radius;
        // Flash enveloping ripples across all 4 quadrants
        if (!hitInfo.suppressRipple) {
          const qAngs = [0, -Math.PI * 0.5, Math.PI * 0.5, Math.PI];
          for (let ri = 0; ri < 4; ri++) {
            this.shieldImpactRipples.push({
              localAngle: qAngs[ri],
              quadKey: quads[ri],
              life: 0.42,
              maxLife: 0.42,
              resisted: false
            });
          }
        }
      }
      const curQuad = s[quadKey] || 0;
      const isQuadUp =
        !this.cloaked &&
        (this.cloakShieldLockTimer || 0) <= 0 &&
        curQuad > 0 &&
        (s.downTimers[quadKey] || 0) <= 0;

      if (isQuadUp) {
        const modeCfg = this.getShieldModeConfig();
        const ionBlocked = Boolean(weapon && weapon.isIon);
        const rerouteFragile = (this.shieldModeReroutePause || 0) > 0 ? 1.40 : 1.0;
        const shieldCost = baseDamage * shieldMult * (modeCfg.shieldDmgMult || 1.0) * rerouteFragile;

        if (!hitInfo.suppressRipple && !hellboreEnveloping) {
          const impactAngle = Math.atan2(effHitY - this.body.y, effHitX - this.body.x);
          const localImpactAngle = HB.Math.angleDelta(this.body.angle, impactAngle);
          this.shieldImpactRipples.push({
            localAngle: localImpactAngle,
            quadKey,
            life: 0.34,
            maxLife: 0.34,
            resisted: ionBlocked
          });
        }

        if (!isContinuous || shieldCost >= 0.4) {
          const stallSec = weapon && weapon.ppdRegenStallSec > 0 ? weapon.ppdRegenStallSec : 0;
          s.hitTimers[quadKey] = stallSec > 0 ? -stallSec : 0;
        }

        if (curQuad >= shieldCost) {
          s[quadKey] = curQuad - shieldCost;
          this._syncQuadShieldEnergy();
          return {
            effHitX,
            effHitY,
            hellboreEnveloping,
            hellboreQuad,
            result: {
              arc: quadKey.toUpperCase(),
              shieldArc: quadKey,
              hellboreEnveloping,
              hellboreQuad,
              blocked: true,
              ionBlocked,
              resisted: ionBlocked,
              shieldEffective: false,
              shieldBreak: false,
              shieldDownHit: false,
              damageBlocked: baseDamage,
              shieldEnergyDrained: shieldCost,
              hullDamage: 0,
              penRatio: 1,
              glanced: false,
              killed: false,
              x: effHitX,
              y: effHitY
            }
          };
        } else {
          const prevSh = curQuad;
          const noShieldPen = Boolean(ionBlocked && weapon && !weapon.ionFiresThroughShields);
          const absorbRatio = noShieldPen ? 1 : prevSh / Math.max(shieldCost, 0.001);
          const damageBlocked = baseDamage * absorbRatio;
          const rawBleed = noShieldPen ? 0 : baseDamage * (1 - absorbRatio) * hullMult;
          const bleedDamage = noShieldPen
            ? 0
            : isContinuous
              ? rawBleed
              : Math.max(1, Math.round(rawBleed));

          // Quadrant hits 0 -> SHIELDS DOWN for faction-tuned duration (+1.5s if broken by Particle Lance)
          s[quadKey] = 0;
          const extendSec = weapon && weapon.shieldBreakExtendSec ? weapon.shieldBreakExtendSec : 0;
          s.downTimers[quadKey] = (s.downDuration || 5.0) + extendSec;
          this._syncQuadShieldEnergy();

          let dirInfo = null;
          if (bleedDamage > 0) {
            if (this.hasDirectionalArmor && this.armor) {
              dirInfo = this._applyDirectionalHullDamage(
                bleedDamage,
                effHitX,
                effHitY,
                isContinuous,
                weapon,
                hitInfo.effectiveHitSize,
                Boolean(hitInfo.skipRepairReset)
              );
            } else {
              this.hull = Math.max(0, this.hull - bleedDamage);
            }
            this.hullDrainHoldTimer = Math.max(this.hullDrainHoldTimer || 0, 0.22);
          }
          this.hitFlashTimer = 0.14;
          const killed = this.hull <= 0;
          if (killed) {
            this.alive = false;
            this._clearActiveChannels();
          }

          return {
            effHitX,
            effHitY,
            hellboreEnveloping,
            hellboreQuad,
            result: {
              arc: quadKey.toUpperCase(),
              shieldArc: quadKey,
              shieldBreakArc: quadKey,
              hellboreEnveloping,
              hellboreQuad,
              shieldDownDuration: s.downTimers[quadKey],
              armorArc: dirInfo ? dirInfo.armorArc : quadKey,
              armorAbsorbed: dirInfo ? dirInfo.armorAbsorbed : 0,
              armorStripped: dirInfo ? dirInfo.armorStripped : false,
              armorBreachPlates: dirInfo ? dirInfo.armorBreachPlates : null,
              mountDisabled: dirInfo ? dirInfo.mountDisabled : null,
              engineDamaged: dirInfo ? dirInfo.engineDamagedNow : false,
              partDetached: dirInfo ? dirInfo.partDetached : null,
              partShattered: dirInfo ? dirInfo.partShattered : null,
              penRatio: dirInfo ? dirInfo.penRatio : 1,
              glanced: dirInfo ? dirInfo.glanced : false,
              liveAR: dirInfo ? dirInfo.liveAR : 0,
              blocked: false,
              ionBlocked: noShieldPen,
              resisted: noShieldPen,
              shieldEffective: false,
              shieldBreak: true,
              shieldDownHit: !noShieldPen,
              damageBlocked,
              shieldEnergyDrained: prevSh,
              hullDamage: dirInfo ? dirInfo.innerHullDmg : bleedDamage,
              effectiveDamage: dirInfo ? dirInfo.armorAbsorbed + dirInfo.innerHullDmg : bleedDamage,
              hullMultiplier: hullMult,
              killed,
              x: effHitX,
              y: effHitY
            }
          };
        }
      } else if (baseDamage > 0 && !hitInfo.isBurnTick && (!isContinuous || baseDamage >= 0.35)) {
        // Option 3: Taking fire on an already SHIELDS DOWN facing resets its reboot timer!
        // Forces defender to shift to HIGH ENGINES / rotate a fresh shield quadrant instead of camping.
        s.downTimers[quadKey] = Math.max(s.downTimers[quadKey] || 0, s.downDuration || 5.5);
        s.hitTimers[quadKey] = 0;
      }

      return { result: null, effHitX, effHitY, hellboreEnveloping, hellboreQuad };
    }

    _applyLegacyShieldHit(hitInfo, hitX, hitY, weapon, baseDamage, arc, isContinuous, shieldMult, hullMult) {
      // --- Legacy Single/Dual-Arc Shield Routing (Orbital Bases & Freighters) ---
      const shieldScaledDmg = baseDamage * shieldMult;
      const modeDrainMult = this.isOrbitalBase ? 1.0 : this.getShieldModeConfig().drainMult;
      const energyCost = shieldScaledDmg * this.def.shieldEnergyPerDamage * modeDrainMult;
      const ionBlocked = Boolean(weapon && weapon.isIon);
      const resisted = ionBlocked;

      if (!hitInfo.suppressRipple) {
        const impactAngle = Math.atan2(hitY - this.body.y, hitX - this.body.x);
        const localImpactAngle = HB.Math.angleDelta(this.body.angle, impactAngle);
        this.shieldImpactRipples.push({
          localAngle: localImpactAngle,
          life: 0.34,
          maxLife: 0.34,
          resisted
        });
      }

      const shieldDelay =
        this.def.shieldHitRegenDelay !== undefined
          ? this.def.shieldHitRegenDelay
          : Math.max(this.def.energyRegenDelay || 0.35, 1.6);
      this.energyRegenDelayTimer = Math.max(this.energyRegenDelayTimer || 0, shieldDelay);

      if (this.energy >= energyCost) {
        this.energy -= energyCost;
        return {
          arc,
          blocked: true,
          ionBlocked,
          resisted,
          shieldEffective: false,
          shieldBreak: false,
          shieldDownHit: false,
          damageBlocked: baseDamage,
          shieldEnergyDrained: energyCost,
          hullDamage: 0,
          penRatio: 1,
          glanced: false,
          killed: false,
          x: hitX,
          y: hitY
        };
      } else {
        const prevEnergy = this.energy;
        const noShieldPen = Boolean(ionBlocked && weapon && !weapon.ionFiresThroughShields);
        const absorbRatio = noShieldPen ? 1 : prevEnergy / Math.max(energyCost, 0.001);
        const damageBlocked = baseDamage * absorbRatio;
        const rawBleed = noShieldPen ? 0 : baseDamage * (1 - absorbRatio) * hullMult;
        const bleedDamage = noShieldPen
          ? 0
          : isContinuous
            ? rawBleed
            : Math.max(1, Math.round(rawBleed));

        this.energy = 0;
        this.shieldActive = false;
        const extendSec = weapon && weapon.shieldBreakExtendSec ? weapon.shieldBreakExtendSec : 0;
        this.shieldRebootTimer = 5.0 + extendSec;

        const minHullFloor =
          this.isCaptureTarget && this.captureState !== 'captured'
            ? Math.max(25, this.captureSuppressHull || Math.round(this.maxHull * 0.22))
            : 0;
        if (bleedDamage > 0) {
          this.hull = Math.max(minHullFloor, this.hull - bleedDamage);
          this.hullDrainHoldTimer = Math.max(this.hullDrainHoldTimer || 0, 0.22);
        }
        this.hitFlashTimer = 0.14;
        if (this.isCaptureTarget && this.captureState !== 'captured' && this.hull <= minHullFloor) {
          this.captureState = 'suppressed';
          this.shieldActive = false;
          this._clearActiveChannels();
        }
        const killed = this.hull <= 0;
        if (killed) {
          this.alive = false;
          this._clearActiveChannels();
        }

        return {
          arc,
          armorArc: null,
          armorAbsorbed: 0,
          armorStripped: false,
          mountDisabled: null,
          engineDamaged: false,
          penRatio: 1,
          glanced: false,
          liveAR: 0,
          blocked: false,
          ionBlocked: noShieldPen,
          resisted,
          shieldEffective: false,
          shieldBreak: true,
          shieldDownHit: !noShieldPen,
          damageBlocked,
          shieldEnergyDrained: prevEnergy,
          hullDamage: bleedDamage,
          effectiveDamage: bleedDamage,
          hullMultiplier: hullMult,
          killed,
          x: hitX,
          y: hitY
        };
      }
    }

    _applyHullAndArmorHit(
      hitInfo,
      effHitX,
      effHitY,
      weapon,
      baseDamage,
      arc,
      isContinuous,
      hullMult,
      hellboreEnveloping,
      hellboreQuad
    ) {
      const rawDamage = baseDamage * hullMult;
      const finalDamage = isContinuous ? rawDamage : Math.max(1, Math.round(rawDamage));
      const shieldDownHit = Boolean(this.hasQuadShields && this.shields);

      let dirInfo = null;
      let bomberPartDetached = null;
      if (this.hasDirectionalArmor && this.armor) {
        dirInfo = this._applyDirectionalHullDamage(
          finalDamage,
          effHitX,
          effHitY,
          isContinuous,
          weapon,
          hitInfo.effectiveHitSize,
          Boolean(hitInfo.skipRepairReset)
        );
      } else {
        const minHullFloor =
          this.isCaptureTarget && this.captureState !== 'captured'
            ? Math.max(25, this.captureSuppressHull || Math.round(this.maxHull * 0.22))
            : 0;
        this.hull = Math.max(minHullFloor, this.hull - finalDamage);

        // Hulls with explicit flankShear data can lose a battered wing/flank section mid-flight
        const flankShearCfg = this.def && this.def.flankShear;
        if (
          flankShearCfg &&
          this.hull > 0 &&
          finalDamage > 0 &&
          this.partSideDamage &&
          this.detachedParts
        ) {
          const hitAng = Math.atan2(effHitY - this.body.y, effHitX - this.body.x);
          const rel = HB.Math.angleDelta(this.body.angle, hitAng);
          const flank = rel < 0 ? 'left' : 'right';
          if (!this.detachedParts[flank]) {
            this.partSideDamage[flank] = (this.partSideDamage[flank] || 0) + finalDamage;
            if (
              this.hull <= this.maxHull * (flankShearCfg.hullRatio || 0.58) &&
              this.partSideDamage[flank] >= this.getPartShearThreshold(flank)
            ) {
              if (this._detachHullPart(flank)) {
                bomberPartDetached = flank;
              }
            }
          }
        }
      }

      if ((dirInfo ? dirInfo.innerHullDmg : finalDamage) > 0) {
        this.hullDrainHoldTimer = Math.max(this.hullDrainHoldTimer || 0, isContinuous ? 0.14 : 0.22);
      }

      const minHullFloorCheck =
        this.isCaptureTarget && this.captureState !== 'captured'
          ? Math.max(25, this.captureSuppressHull || Math.round(this.maxHull * 0.22))
          : 0;
      if (this.isCaptureTarget && this.captureState !== 'captured' && this.hull <= minHullFloorCheck) {
        this.captureState = 'suppressed';
        this.shieldActive = false;
        this._clearActiveChannels();
      }
      // Only trigger white silhouette hit-flash on real armor cracks or internal hull hits (glancing shots ricochet!)
      if (!dirInfo || !dirInfo.glanced) {
        if (!isContinuous) {
          this.hitFlashTimer = 0.11;
        } else if (this.hitFlashTimer <= 0.02) {
          this.hitFlashTimer = 0.05;
        }
      }

      const killed = this.hull <= 0;
      if (killed) {
        this.alive = false;
        this._clearActiveChannels();
      }

      const effectiveDmg = dirInfo ? dirInfo.armorAbsorbed + dirInfo.innerHullDmg : finalDamage;
      return {
        arc,
        shieldArc: hellboreQuad || (dirInfo ? dirInfo.armorArc : null),
        armorArc: dirInfo ? dirInfo.armorArc : hellboreQuad,
        hellboreEnveloping,
        hellboreQuad,
        armorAbsorbed: dirInfo ? dirInfo.armorAbsorbed : 0,
        armorStripped: dirInfo ? dirInfo.armorStripped : false,
        armorBreachPlates: dirInfo ? dirInfo.armorBreachPlates : null,
        mountDisabled: dirInfo ? dirInfo.mountDisabled : null,
        engineDamaged: dirInfo ? dirInfo.engineDamagedNow : false,
        partDetached: (dirInfo && dirInfo.partDetached) || bomberPartDetached || null,
        partShattered: dirInfo ? dirInfo.partShattered : null,
        penRatio: dirInfo ? dirInfo.penRatio : 1,
        glanced: dirInfo ? dirInfo.glanced : false,
        liveAR: dirInfo ? dirInfo.liveAR : 0,
        blocked: false,
        ionBlocked: false,
        resisted: false,
        shieldEffective: false,
        shieldBreak: false,
        shieldDownHit,
        damageBlocked: 0,
        shieldEnergyDrained: 0,
        hullDamage: dirInfo ? dirInfo.innerHullDmg : finalDamage,
        effectiveDamage: effectiveDmg,
        multiplier: hullMult,
        hullMultiplier: hullMult,
        killed,
        x: effHitX,
        y: effHitY
      };
    }

    update(dt, projectiles, effects, gravitySources, audio, camera, targetShip, allShips) {
      if (!this.alive) {
        this._clearActiveChannels();
        return;
      }

      const inputState = this._updateInputBuffersAndTimers(dt, effects, audio, camera);

      if (!this._updateWeaponChargesAndBursts(dt, projectiles, effects, audio, camera, targetShip)) {
        return;
      }

      this._updateOrbitalBaseControl(dt);

      const { shieldModeCfg, disruptTurnMult } = this._updateShieldPowerMode(dt, audio, camera);

      const { rudderTurnMult, rerouteActive, postureTurnMult } = this._updateRotationalDynamics(
        dt,
        shieldModeCfg,
        disruptTurnMult
      );

      const { postureSpeedMult, boostModeMult } = this._updateLinearThrustAndBoost(dt, shieldModeCfg, rerouteActive);

      this._updateTurretsAndWeaponFiring(
        dt,
        projectiles,
        effects,
        gravitySources,
        audio,
        camera,
        targetShip,
        allShips,
        inputState
      );

      this._updateQuadShieldPool(dt, effects, audio, camera, shieldModeCfg);

      this._updateDamageAndThrusterVfx(dt, effects, gravitySources, {
        postureSpeedMult,
        boostModeMult,
        postureTurnMult,
        rudderTurnMult,
        disruptTurnMult
      });

      this._updateSensorSignature(dt);
    }

    _updateInputBuffersAndTimers(dt, effects, audio, camera) {
      if (this.hitFlashTimer > 0) {
        this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
      }
      if (this.planetSurfaceCooldown > 0) {
        this.planetSurfaceCooldown = Math.max(0, this.planetSurfaceCooldown - dt);
      }
      if (this.energyRegenDelayTimer > 0) {
        this.energyRegenDelayTimer = Math.max(0, this.energyRegenDelayTimer - dt);
      }
      if (this.shieldRebootTimer > 0) {
        this.shieldRebootTimer = Math.max(0, this.shieldRebootTimer - dt);
      }
      if (this.shieldModeShiftCooldown > 0) {
        this.shieldModeShiftCooldown = Math.max(0, this.shieldModeShiftCooldown - dt);
      }
      if (this.shieldModePulseTimer > 0) {
        this.shieldModePulseTimer = Math.max(0, this.shieldModePulseTimer - dt);
      }
      if (this.ionHoldChirpTimer > 0) {
        this.ionHoldChirpTimer = Math.max(0, this.ionHoldChirpTimer - dt);
      }
      if (this.disruptedTimer > 0) {
        this.disruptedTimer = Math.max(0, this.disruptedTimer - dt);
      }
      if (this.tractorLockedTimer > 0) {
        this.tractorLockedTimer = Math.max(0, this.tractorLockedTimer - dt);
      }
      if (Array.isArray(this.weapons)) {
        for (let wi = 0; wi < this.weapons.length; wi++) {
          const sl = this.weapons[wi];
          if (sl && (sl.ionFriedTimer || 0) > 0) {
            sl.ionFriedTimer = Math.max(0, sl.ionFriedTimer - dt);
          }
        }
      }
      if (this.ecmJammedTimer > 0) {
        this.ecmJammedTimer = Math.max(0, this.ecmJammedTimer - dt);
      }
      if (this.ecmPulseAnimTimer > 0) {
        this.ecmPulseAnimTimer = Math.max(0, this.ecmPulseAnimTimer - dt);
      }
      if (this.cloakRevealTimer > 0) {
        this.cloakRevealTimer = Math.max(0, this.cloakRevealTimer - dt);
      }
      if (this.cloakShieldLockTimer > 0) {
        this.cloakShieldLockTimer = Math.max(0, this.cloakShieldLockTimer - dt);
      }
      if (this.cloakAmbushTimer > 0) {
        this.cloakAmbushTimer = Math.max(0, this.cloakAmbushTimer - dt);
      }
      if (this.cloaked) {
        this.cloakTimer = Math.max(0, (this.cloakTimer || 0) - dt);
        if (this.cloakTimer <= 0) {
          this.breakCloak('EXPIRED', effects, audio, camera);
        }
      }
      const targetCloakAlpha = this.cloaked ? (this.cloakRevealTimer > 0 ? 0.55 : 0.0) : 1.0;
      this.cloakAlpha = HB.Math.damp(
        this.cloakAlpha !== undefined ? this.cloakAlpha : 1.0,
        targetCloakAlpha,
        8.5,
        dt
      );
      if (this.glanceCalloutTimer > 0) {
        this.glanceCalloutTimer = Math.max(0, this.glanceCalloutTimer - dt);
      }
      if (this.highShieldWarmup > 0) {
        this.highShieldWarmup = Math.max(0, this.highShieldWarmup - dt);
      }
      if (this.shieldModeReroutePause > 0) {
        this.shieldModeReroutePause = Math.max(0, this.shieldModeReroutePause - dt);
      }
      if (this.shieldModeRapidWindow > 0) {
        this.shieldModeRapidWindow = Math.max(0, this.shieldModeRapidWindow - dt);
      }
      if (this.hasQuadShields && !this.isOrbitalBase) {
        const tCmd = this.controls.turn || 0;
        if (Math.abs(tCmd) > 0.65) {
          const dir = tCmd > 0 ? 1 : -1;
          if (this.sustainedSpinDir && this.sustainedSpinDir !== dir) {
            this.sustainedSpinTime = 0;
            this.continuousYawRad = 0;
          }
          this.sustainedSpinDir = dir;
          this.sustainedSpinTime = Math.min(14.0, (this.sustainedSpinTime || 0) + dt);
          this.continuousYawRad = Math.min(
            8.0,
            (this.continuousYawRad || 0) + Math.abs(this.body.angularVelocity || 0) * dt
          );
          this.yawChurnTime = Math.min(18.0, (this.yawChurnTime || 0) + dt);
        } else {
          if ((this.sustainedSpinTime || 0) > 0) {
            this.sustainedSpinTime = Math.max(0, this.sustainedSpinTime - dt * 3.0);
          }
          if ((this.continuousYawRad || 0) > 0) {
            this.continuousYawRad = Math.max(0, this.continuousYawRad - dt * 2.2);
          }
          if (Math.abs(tCmd) < 0.45 && (this.yawChurnTime || 0) > 0) {
            this.yawChurnTime = Math.max(0, this.yawChurnTime - dt * 2.8);
          }
          if ((this.sustainedSpinTime || 0) <= 0.01) this.sustainedSpinDir = 0;
        }
      }

      // 0.20s LMB / RMB Input Buffering so clicking just before a reload finishes fires cleanly
      const rawFirePrimary = Boolean(this.controls.firePrimary);
      const rawFireSecondary = Boolean(this.controls.fireSecondary);
      const rmbJustPressed = rawFireSecondary && !this._prevFireSecondary;
      if (rawFirePrimary && !this._prevFirePrimary) {
        this.lmbBufferTimer = 0.20;
      } else if (!rawFirePrimary && this.lmbBufferTimer > 0) {
        this.lmbBufferTimer = Math.max(0, this.lmbBufferTimer - dt);
      }
      if (rmbJustPressed) {
        this.rmbBufferTimer = 0.20;
      } else if (!rawFireSecondary && this.rmbBufferTimer > 0) {
        this.rmbBufferTimer = Math.max(0, this.rmbBufferTimer - dt);
      }
      this._prevFirePrimary = rawFirePrimary;
      this._prevFireSecondary = rawFireSecondary;

      const effFirePrimary = rawFirePrimary || this.lmbBufferTimer > 0;
      const effFireSecondary = rawFireSecondary || this.rmbBufferTimer > 0;
      const spinCdMult = HB.Math.lerp(1.0, 0.56, this.getSpinOverload());

      for (let i = 0; i < this.weapons.length; i++) {
        const wSlot = this.weapons[i];
        if (wSlot.cooldownTimer > 0) {
          wSlot.cooldownTimer = Math.max(0, wSlot.cooldownTimer - dt * spinCdMult);
          if (wSlot.cooldownTimer <= 0 && (wSlot.reloadTimer || 0) <= 0 && !wSlot.offline) {
            wSlot.arcReadyFlash = 1.0;
          }
        }
        if (wSlot.reloadTimer > 0) {
          wSlot.reloadTimer = Math.max(0, wSlot.reloadTimer - dt * spinCdMult);
          if (wSlot.reloadTimer <= 0 && wSlot.def && wSlot.def.magSize > 0) {
            wSlot.magAmmo = wSlot.def.magSize;
            if ((wSlot.cooldownTimer || 0) <= 0 && !wSlot.offline) {
              wSlot.arcReadyFlash = 1.0;
            }
          }
        }
        if (wSlot.arcReadyFlash > 0) {
          wSlot.arcReadyFlash = Math.max(0, wSlot.arcReadyFlash - dt * 3.8);
        }
        if (wSlot.arcResetFlash > 0) {
          wSlot.arcResetFlash = Math.max(0, wSlot.arcResetFlash - dt * 2.2);
        }
        if (wSlot.barrelRecoil > 0) {
          const wId = wSlot.def ? wSlot.def.id : '';
          const mSt = wSlot.mount ? wSlot.mount.mountStyle : '';
          const isHeavyRec =
            wId === 'railgun' ||
            wId === 'heavy_railgun' ||
            wId === 'particle_lance' ||
            wId === 'heavy_lance' ||
            wId === 'plasma_mortar' ||
            wId === 'siege_torpedo' ||
            wId === 'photon_torpedo' ||
            (wSlot.def && wSlot.def.mountSize === 'large') ||
            mSt === 'broadside_heavy' ||
            mSt === 'prow_heavy';
          const recRate = isHeavyRec ? 3.1 : 7.8;
          wSlot.barrelRecoil = Math.max(0, wSlot.barrelRecoil - dt * recRate);
        }
        if (wSlot.barrelHeat > 0) {
          wSlot.barrelHeat = Math.max(0, wSlot.barrelHeat - dt * 0.45);
        }
        if (wSlot.muzzleGlowTimer > 0) {
          wSlot.muzzleGlowTimer = Math.max(0, wSlot.muzzleGlowTimer - dt);
        }
        if (wSlot.beamActive) {
          wSlot.barrelHeat = Math.min(1, (wSlot.barrelHeat || 0) + dt * 0.95);
          wSlot.muzzleGlowTimer = Math.max(wSlot.muzzleGlowTimer || 0, 0.14);
        }
      }

      // LoL-style delayed white damage-chunk drain bar smoothing
      if (this.hull > (this.hullDrainVisual || 0)) {
        this.hullDrainVisual = this.hull;
        this.hullDrainHoldTimer = 0;
      } else if (this.hullDrainVisual > this.hull) {
        if (this.hullDrainHoldTimer > 0) {
          this.hullDrainHoldTimer = Math.max(0, this.hullDrainHoldTimer - dt);
        } else {
          const gap = this.hullDrainVisual - this.hull;
          const drainRate = Math.max(this.maxHull * 0.52, gap * 6.8);
          this.hullDrainVisual = Math.max(this.hull, this.hullDrainVisual - drainRate * dt);
        }
      }

      if (this.hasQuadShields && this.shields && this.shields.ghostRatios) {
        const s = this.shields;
        const keys = ['front', 'left', 'right', 'rear'];
        for (let qi = 0; qi < keys.length; qi++) {
          const k = keys[qi];
          const curR = (s.downTimers[k] || 0) > 0 ? 0 : this.getQuadShieldRatio(k);
          const prevG = typeof s.ghostRatios[k] === 'number' ? s.ghostRatios[k] : curR;
          if (curR >= prevG) {
            s.ghostRatios[k] = curR;
            s.ghostHoldTimers[k] = 0;
          } else {
            // Brief hold when a fresh hit lands so big chunks visually pop before draining inward
            if ((s.hitTimers[k] || 99) < 0.06 && prevG - curR > 0.025) {
              s.ghostHoldTimers[k] = Math.max(s.ghostHoldTimers[k] || 0, 0.14);
            }
            if ((s.ghostHoldTimers[k] || 0) > 0) {
              s.ghostHoldTimers[k] = Math.max(0, s.ghostHoldTimers[k] - dt);
            } else {
              const gap = prevG - curR;
              const drainRate = Math.max(0.42, gap * 4.2);
              s.ghostRatios[k] = Math.max(curR, prevG - drainRate * dt);
            }
          }
        }
      }

      if (this.hasDirectionalArmor && this.armor) {
        this._updateDirectionalArmorAndRepair(dt, effects);
      }

      if (this.hellboreCageTimer > 0) {
        this.hellboreCageTimer = Math.max(0, this.hellboreCageTimer - dt);
      }

      for (let i = this.shieldImpactRipples.length - 1; i >= 0; i--) {
        this.shieldImpactRipples[i].life -= dt;
        if (this.shieldImpactRipples[i].life <= 0) {
          this.shieldImpactRipples.splice(i, 1);
        }
      }

      return { rmbJustPressed, effFirePrimary, effFireSecondary };
    }

    _updateWeaponChargesAndBursts(dt, projectiles, effects, audio, camera, targetShip) {
      // Advance per-slot active weapon charge telegraphs (Railguns, Particle Lances & Spinal Siege Cannons)
      for (let i = 0; i < this.weapons.length; i++) {
        const sl = this.weapons[i];
        if (sl.offline) {
          if (sl.charge) sl.charge = null;
          continue;
        }
        if (!sl.charge) continue;
        sl.charge.elapsed += dt;
        const lockFrac = sl.def && sl.def.chargeLockFrac > 0 ? sl.def.chargeLockFrac : 0;
        if (
          lockFrac > 0 &&
          typeof sl.charge.lockedWorldAngle !== 'number' &&
          sl.charge.elapsed >= sl.charge.duration * lockFrac
        ) {
          sl.charge.lockedWorldAngle = sl.def.fixedForwardBow
            ? this.body.angle
            : HB.Math.normalizeAngle(this.body.angle + sl.localAimAngle);
          sl.worldAimAngle = sl.charge.lockedWorldAngle;
        }
        if (sl.charge.elapsed >= sl.charge.duration) {
          const chTarget = sl.charge.targetShip || targetShip;
          const lockedAng =
            typeof sl.charge.lockedWorldAngle === 'number' ? sl.charge.lockedWorldAngle : null;
          sl.charge = null;
          sl.cooldownTimer = sl.def.cooldown * this.getWeaponCooldownMult();
          this._applyBroadsideStagger(sl);
          sl.worldAimAngle =
            lockedAng !== null
              ? lockedAng
              : sl.def.fixedForwardBow
                ? this.body.angle
                : HB.Math.normalizeAngle(this.body.angle + sl.localAimAngle);
          if (sl.def.fireMode === 'spinal_siege') {
            if (sl.def.recoilImpulse > 0) {
              this.body.applyImpulse(
                -Math.cos(sl.worldAimAngle) * sl.def.recoilImpulse,
                -Math.sin(sl.worldAimAngle) * sl.def.recoilImpulse
              );
            }
            this._kickSlotRecoil(sl, sl.def, sl.worldAimAngle, camera);
            this.queueDischarge('spinal', {
              slot: sl,
              slotIndex: i,
              weaponDef: sl.def,
              targetShip: chTarget
            });
          } else if (sl.def.fireMode === 'flash_lance') {
            if (sl.def.recoilImpulse > 0) {
              this.body.applyImpulse(
                -Math.cos(sl.worldAimAngle) * sl.def.recoilImpulse,
                -Math.sin(sl.worldAimAngle) * sl.def.recoilImpulse
              );
            }
            this._kickSlotRecoil(sl, sl.def, sl.worldAimAngle, camera);
            this.queueDischarge('lance', {
              slot: sl,
              slotIndex: i,
              weaponDef: sl.def,
              targetShip: chTarget,
              tickIndex: 0
            });
            const totalTicks = sl.def.lanceTicks || 1;
            const tickInterval = sl.def.lanceBurstInterval || 0.14;
            for (let t = 1; t < totalTicks; t++) {
              this.lanceBurstQueue.push({
                slot: sl,
                slotIndex: i,
                weaponDef: sl.def,
                targetShip: chTarget,
                tickIndex: t,
                timer: t * tickInterval
              });
            }
          } else {
            this._spawnWeaponShot(sl, projectiles, effects, audio, camera, chTarget, 0);
          }
        }
      }
      this._syncWeaponChargeRef();

      // Process queued Burst Laser follow-up ticks
      for (let i = this.lanceBurstQueue.length - 1; i >= 0; i--) {
        this.lanceBurstQueue[i].timer -= dt;
        if (this.lanceBurstQueue[i].timer <= 0) {
          const item = this.lanceBurstQueue[i];
          this.lanceBurstQueue.splice(i, 1);
          const lSlot = item.slot;
          if (lSlot && !lSlot.offline) {
            lSlot.worldAimAngle = HB.Math.normalizeAngle(this.body.angle + lSlot.localAimAngle);
            this._kickSlotRecoil(lSlot, item.weaponDef, lSlot.worldAimAngle, camera);
            this.queueDischarge('lance', {
              slot: lSlot,
              slotIndex: item.slotIndex,
              weaponDef: item.weaponDef,
              targetShip: item.targetShip || targetShip,
              tickIndex: item.tickIndex
            });
          }
        }
      }

      // Process queued burst follow-up shots
      for (let i = this.burstQueue.length - 1; i >= 0; i--) {
        this.burstQueue[i].timer -= dt;
        if (this.burstQueue[i].timer <= 0) {
          const item = this.burstQueue[i];
          this.burstQueue.splice(i, 1);
          const burstSlot = item.slot || this.weapons[0];
          if (burstSlot && !burstSlot.offline) {
            burstSlot.worldAimAngle = HB.Math.normalizeAngle(this.body.angle + burstSlot.localAimAngle);
            this._spawnWeaponShot(
              burstSlot,
              projectiles,
              effects,
              audio,
              camera,
              item.targetShip || targetShip,
              item.shotIndex
            );
          }
        }
      }

      // Advance per-quadrant thermal DoT burns (Thermite Torpedo / Plasma Jet)
      this._updateQuadBurns(dt, effects);
      if (!this.alive) {
        this._clearActiveChannels();
        return false;
      }
      return true;
    }

    _updateOrbitalBaseControl(dt) {
      // --- Orbital Base / Siege Bastion Station-Keeping, Spinning Shield Control & Crippled Failure ---
      if (this.isOrbitalBase) {
        const rail = this.orbitalRail;
        if (rail && !rail.failed && this.hull <= this.maxHull * 0.25) {
          rail.failed = true;
          this.controls.shield = false;
        }
        if (rail && !rail.failed && rail.planet) {
          this.controls.shield = true;
          rail.angle = HB.Math.normalizeAngle(rail.angle + rail.angularSpeed * dt);
          const pl = rail.planet;
          const targetX = pl.x + Math.cos(rail.angle) * rail.radius;
          const targetY = pl.y + Math.sin(rail.angle) * rail.radius;
          const tangSpd = rail.radius * rail.angularSpeed;
          const targetVx = -Math.sin(rail.angle) * tangSpd;
          const targetVy = Math.cos(rail.angle) * tangSpd;

          const g = pl.getGravityAccelAt(this.body.x, this.body.y, _gravScratch);
          const kPos = 3.2;
          const kVel = 2.6;
          const ax = -g.ax + (targetX - this.body.x) * kPos + (targetVx - this.body.vx) * kVel;
          const ay = -g.ay + (targetY - this.body.y) * kPos + (targetVy - this.body.vy) * kVel;
          this.body.applyForce(ax * this.body.mass, ay * this.body.mass);

          const spinRate = rail.spinRate !== undefined ? rail.spinRate : this.def.spinRate || 0.35;
          const angAcc = (spinRate - this.body.angularVelocity) * 4.5;
          this.body.applyAngularAccel(angAcc);
        } else if (rail && !rail.failed && rail.anchorX !== undefined) {
          this.controls.shield = true;
          const kPos = 2.6;
          const kVel = 2.4;
          const ax = (rail.anchorX - this.body.x) * kPos - this.body.vx * kVel;
          const ay = (rail.anchorY - this.body.y) * kPos - this.body.vy * kVel;
          this.body.applyForce(ax * this.body.mass, ay * this.body.mass);

          const spinRate = rail.spinRate !== undefined ? rail.spinRate : this.def.spinRate || 0.22;
          const angAcc = (spinRate - this.body.angularVelocity) * 4.5;
          this.body.applyAngularAccel(angAcc);
        } else {
          this.controls.shield = false;
        }
      }
    }

    _updateShieldPowerMode(dt, audio, camera) {
      // --- [Q] 3-State Power Shift & Shield Thickness Visual ---
      const shieldModeCfg = this.getShieldModeConfig();
      const disruptTurnMult = (this.disruptedTimer || 0) > 0 ? 0.65 : 1.0;

      if (this.def.hasShield === false) {
        this.shieldActive = false;
        this.shieldArcVisualRad = 0;
        this.shieldThicknessVisual = 0;
      } else if (this.hasQuadShields && this.shields) {
        this._syncQuadShieldEnergy();
        this.shieldArcVisualRad = Math.PI;
        this.shieldThicknessVisual = HB.Math.damp(
          this.shieldThicknessVisual || 1.0,
          shieldModeCfg.visualThickness || 1.0,
          12.5,
          dt
        );
      } else {
        const wasShieldActive = this.shieldActive;
        const wantsShield = this.isOrbitalBase
          ? Boolean(this.controls.shield)
          : this.shieldMode !== 'off' && (this.shieldRebootTimer || 0) <= 0;
        if (wantsShield) {
          const minThreshold = this.shieldActive ? 0.5 : this.def.shieldMinActivateEnergy;
          this.shieldActive = this.energy >= minThreshold;
        } else {
          this.shieldActive = false;
        }

        if (this.shieldActive && !wasShieldActive && audio && !this.isOrbitalBase) {
          audio.playShieldEngage(this.def.scale, this.body.x, this.body.y, camera);
        }

        const targetArcHalf = this.getActiveShieldHalfAngle();
        if (targetArcHalf > 0.01) {
          this.shieldArcVisualRad = HB.Math.damp(
            this.shieldArcVisualRad > 0.01 ? this.shieldArcVisualRad : targetArcHalf,
            targetArcHalf,
            11.5,
            dt
          );
        }
        this.shieldThicknessVisual = 1.0;
      }

      // Smooth Q-Shield unzip/fold envelope
      if (this.shieldActive) {
        this.shieldDeployVisual = Math.min(1, (this.shieldDeployVisual || 0) + dt * 6.8);
      } else if ((this.shieldDeployVisual || 0) > 0) {
        this.shieldDeployVisual = Math.max(0, this.shieldDeployVisual - dt * 10.5);
      }

      return { shieldModeCfg, disruptTurnMult };
    }

    _updateRotationalDynamics(dt, shieldModeCfg, disruptTurnMult) {
      // --- Rotational Force / Angular Acceleration ---
      // Momentum-weighted naval rudder: warships parked dead in space pivot sluggishly (0.35x turn authority),
      // ramping smoothly to 1.0x at >=55% cruise speed so ships must commit forward headway to carve arcs.
      const rudderCos = Math.cos(this.body.angle);
      const rudderSin = Math.sin(this.body.angle);
      const vFwdRudder = this.body.vx * rudderCos + this.body.vy * rudderSin;
      const totalSpdForRudder = Math.hypot(this.body.vx, this.body.vy);
      const curSpdForRudder = vFwdRudder < -8 ? totalSpdForRudder * 0.25 : totalSpdForRudder;
      const rudderRefSpd = Math.max(45, (this.def.maxCruiseSpeed || 180) * 0.55);
      const rudderTurnMult =
        this.hasQuadShields && !this.isOrbitalBase
          ? HB.Math.lerp(0.35, 1.0, HB.Math.clamp(curSpdForRudder / rudderRefSpd, 0, 1))
          : 1.0;
      const rerouteActive = (this.shieldModeReroutePause || 0) > 0;
      const engineTurnMult = this.hasDirectionalArmor ? 1 - 0.15 * (this.engineDamage || 0) : 1.0;
      const rawPostureTurn = this.isOrbitalBase || this.def.hasShield === false ? 1.0 : shieldModeCfg.turnMult;
      const postureTurnMult = rerouteActive ? Math.min(rawPostureTurn, 0.85) : rawPostureTurn;
      const spinalTurnMult = this.getSpinalChargeTurnMult();
      this.body.activeMaxTurnRate =
        (this.def.maxTurnRate || 2.5) *
        engineTurnMult *
        postureTurnMult *
        rudderTurnMult *
        disruptTurnMult *
        spinalTurnMult;
      if (spinalTurnMult < 1.0 && Math.abs(this.body.angularVelocity || 0) > this.body.activeMaxTurnRate) {
        this.body.angularVelocity =
          Math.sign(this.body.angularVelocity) * this.body.activeMaxTurnRate;
      }
      const turnInput = HB.Math.clamp(this.controls.turn, -1, 1);
      if (Math.abs(turnInput) > 0.01) {
        this.body.applyAngularAccel(
          turnInput *
            this.def.turnAccel *
            engineTurnMult *
            postureTurnMult *
            rudderTurnMult *
            disruptTurnMult *
            spinalTurnMult
        );
      }

      let targetTurnVis = 0;
      if (!this.isOrbitalBase) {
        if (Math.abs(turnInput) > 0.02) {
          targetTurnVis = turnInput;
        } else {
          const omega = this.body.angularVelocity || 0;
          const maxT = Math.max(0.45, this.def.maxTurnRate || 2.5);
          if (Math.abs(omega) > maxT * 0.16) {
            targetTurnVis = -HB.Math.clamp(omega / maxT, -0.50, 0.50);
          }
        }
      }
      this.turnVisual += (targetTurnVis - (this.turnVisual || 0)) * Math.min(1, dt * 18);
      if (Math.abs(this.turnVisual) < 0.015 && targetTurnVis === 0) {
        this.turnVisual = 0;
      }

      if (
        !this.isOrbitalBase &&
        !this.isFreighter &&
        (this.def.shipClass === 'Fighter' || this.def.shipClass === 'Bomber')
      ) {
        const isBomber = this.def.shipClass === 'Bomber';
        const refTurn = Math.max(0.45, (this.def.maxTurnRate || 2.5) * 0.56);
        const velBank = HB.Math.clamp((this.body.angularVelocity || 0) / refTurn, -1, 1);
        const targetBank = HB.Math.clamp(turnInput * (isBomber ? 0.62 : 0.68) + velBank * 0.68, -1, 1);
        const isLeaningIn = Math.abs(targetBank) > Math.abs(this.bankVisual || 0);
        const bankRate = isBomber
          ? isLeaningIn
            ? 9.5
            : 6.4
          : isLeaningIn
            ? 14.5
            : 8.2;
        this.bankVisual += (targetBank - (this.bankVisual || 0)) * Math.min(1, dt * bankRate);
      } else {
        this.bankVisual = 0;
      }

      return { rudderTurnMult, rerouteActive, postureTurnMult };
    }

    _updateLinearThrustAndBoost(dt, shieldModeCfg, rerouteActive) {
      // --- Force-Based Thrust & Dedicated Afterburner Boost (decoupled from Shields!) ---
      const thrustInput = HB.Math.clamp(this.controls.thrust, -1, 1);
      const wantsBoost = Boolean(this.controls.boost) && thrustInput >= 0;
      const wasBoosting = this.boosting;

      this.boosting = false;
      this.thrustingForward = false;
      this.thrustingReverse = false;

      const cos = Math.cos(this.body.angle);
      const sin = Math.sin(this.body.angle);

      const rawPostureSpeed = this.isOrbitalBase || this.def.hasShield === false ? 1.0 : shieldModeCfg.speedMult;
      // Rapid Q-switching suppresses HI ENGINES bonus without braking below 100% cruise speed
      const postureSpeedMult = rerouteActive ? Math.min(rawPostureSpeed, 1.0) : rawPostureSpeed;
      const boostModeMult =
        this.isOrbitalBase || this.def.hasShield === false
          ? 1.0
          : shieldModeCfg && shieldModeCfg.boostMult !== undefined
            ? shieldModeCfg.boostMult
            : 1.0;
      const engThrustPenalty = (this.def && this.def.engineDamagePenalty) || 0.30;
      const engineThrustMult = (this.hasDirectionalArmor ? 1 - engThrustPenalty * (this.engineDamage || 0) : 1.0) * postureSpeedMult;

      const baseBoostBurn = (this.def && this.def.boostBurnPerSec) || 32;
      const boostRatioMod =
        this.def.boostEnergyPerSec && this.def.maxEnergy
          ? HB.Math.clamp(this.def.boostEnergyPerSec / Math.max(10, this.def.maxEnergy * 0.25), 0.72, 1.35)
          : 1.0;
      const boostBurnPerSec = baseBoostBurn * boostRatioMod;

      if (this.boostRegenDelayTimer > 0) {
        this.boostRegenDelayTimer = Math.max(0, this.boostRegenDelayTimer - dt);
      }

      if (wantsBoost && this.boostFuel > 1) {
        const boostCost = boostBurnPerSec * dt;
        if (this.boostFuel >= boostCost) {
          this.boostFuel = Math.max(0, this.boostFuel - boostCost);
          this.boostRegenDelayTimer = 0.55;
          this.boosting = true;
          this.thrustingForward = true;
          this.body.applyForce(
            cos * this.def.boostForce * engineThrustMult * boostModeMult,
            sin * this.def.boostForce * engineThrustMult * boostModeMult
          );
        }
      } else if (this.boostRegenDelayTimer <= 0 && this.boostFuel < this.maxBoostFuel) {
        const boostRegen = this.def.hasShield === false ? 28 : 24;
        this.boostFuel = Math.min(this.maxBoostFuel, this.boostFuel + boostRegen * dt);
      }

      if (!this.boosting) {
        if (thrustInput > 0.01) {
          this.thrustingForward = true;
          const f = this.def.thrustForce * thrustInput * engineThrustMult;
          this.body.applyForce(cos * f, sin * f);
        } else if (thrustInput < -0.01) {
          this.thrustingReverse = true;
          if (!this.isOrbitalBase) {
            const vFwd = this.body.vx * cos + this.body.vy * sin;
            const revCapFrac = this.hasQuadShields ? 0.26 : 0.42;
            const revThrustFrac = this.hasQuadShields ? 0.30 : 0.45;
            const maxRevSpd = (this.def.maxCruiseSpeed || 160) * revCapFrac * postureSpeedMult;
            if (vFwd > 8) {
              // Full retro-braking power while arresting forward momentum
              const f = this.def.retroForce * thrustInput * engineThrustMult;
              this.body.applyForce(cos * f, sin * f);
            } else if (vFwd > -maxRevSpd) {
              // Bow retro thrusters backpedal gently (warships capped at 26% cruise to prevent SFB reverse-kiting!)
              const f = this.def.retroForce * revThrustFrac * thrustInput * engineThrustMult;
              this.body.applyForce(cos * f, sin * f);
            }
          } else {
            const f = this.def.retroForce * thrustInput * engineThrustMult;
            this.body.applyForce(cos * f, sin * f);
          }
        }
      }

      if (this.boosting && !wasBoosting) {
        this.boostIgniteTimer = 0.23;
        this.thrustVisual = Math.max(this.thrustVisual || 0, 1.52);
      } else if (this.boostIgniteTimer > 0) {
        this.boostIgniteTimer = Math.max(0, this.boostIgniteTimer - dt);
      }

      const targetThrustVis = this.boosting
        ? 1.38
        : this.thrustingForward
          ? 0.50 + Math.max(0.44, thrustInput) * 0.47
          : this.thrustingReverse
            ? 0.10
            : 0.21;
      const throttleRate = targetThrustVis > (this.thrustVisual || 0) ? 16 : 9;
      this.thrustVisual += (targetThrustVis - (this.thrustVisual || 0.21)) * Math.min(1, dt * throttleRate);

      const targetRetroVis = this.thrustingReverse ? Math.max(0.65, Math.abs(thrustInput)) : 0;
      this.retroVisual += (targetRetroVis - (this.retroVisual || 0)) * Math.min(1, dt * 16);

      if (this.recoilVisual > 0) {
        this.recoilVisual = Math.max(0, this.recoilVisual - dt * 6.5);
      }

      return { postureSpeedMult, boostModeMult };
    }

    _updateTurretsAndWeaponFiring(
      dt,
      projectiles,
      effects,
      gravitySources,
      audio,
      camera,
      targetShip,
      allShips,
      inputState
    ) {
      const { rmbJustPressed, effFirePrimary, effFireSecondary } = inputState;
      // --- Role-Button Turret Slew & Multi-Group Firing (LMB / RMB / STEADY / AUTO) ---
      const hasAimPoint =
        typeof this.controls.aimWorldX === 'number' &&
        typeof this.controls.aimWorldY === 'number' &&
        isFinite(this.controls.aimWorldX) &&
        isFinite(this.controls.aimWorldY);

      const shipsList = Array.isArray(allShips) ? allShips : targetShip ? [this, targetShip] : [this];
      const FORGIVING_ARC_RAD = 5 * HB.Math.DEG_TO_RAD; // Crisp 5° edge snap on ship-centered 4×90° quadrant lines
      const shipDesiredWorld = hasAimPoint
        ? Math.atan2(this.controls.aimWorldY - this.body.y, this.controls.aimWorldX - this.body.x)
        : null;
      const shipDesiredLocal =
        shipDesiredWorld !== null ? HB.Math.angleDelta(this.body.angle, shipDesiredWorld) : null;

      for (let i = 0; i < this.weapons.length; i++) {
        const slot = this.weapons[i];
        if (slot.offline || (slot.ionFriedTimer || 0) > 0) {
          this._clearSlotChannels(slot);
          continue;
        }
        const group = slot.controlGroup || (i === 1 ? 'secondary' : 'primary');

        if (group === 'secondary_bank') {
          continue;
        }

        // Manual group ('primary' LMB Direct Knockout or 'secondary' RMB Tactical Bay)
        // Legality is measured strictly from ship center (zero turret parallax); barrels still converge onto cursor.
        let canFireOnAim = true;
        let snappedEdgeLocal = null;
        let isTurretAligned = true;
        if (slot.mount && slot.mount.kind === 'turret') {
          const mountPos = this.getMountWorldPos(slot);
          const desiredWorld = hasAimPoint
            ? Math.atan2(this.controls.aimWorldY - mountPos.y, this.controls.aimWorldX - mountPos.x)
            : null;
          if (shipDesiredLocal !== null) {
            const relToCenter = HB.Math.angleDelta(slot.mount.arcCenter || 0, shipDesiredLocal);
            const halfArc = (slot.mount.arcWidth || Math.PI) * 0.5;
            const margin = group === 'primary' && this.hasQuadShields ? FORGIVING_ARC_RAD : 0.06;
            canFireOnAim = Math.abs(relToCenter) <= halfArc + margin;
            if (
              canFireOnAim &&
              group === 'primary' &&
              this.hasQuadShields &&
              Math.abs(relToCenter) > halfArc
            ) {
              // Forgiving edge snap: fire cleanly along the quadrant line instead of giving a dud click!
              snappedEdgeLocal = HB.Math.normalizeAngle(
                (slot.mount.arcCenter || 0) + Math.sign(relToCenter) * halfArc
              );
            }
          }
          // Grant barrel convergence gimbal slack when ship-centered bearing is legal so close-range shots converge cleanly
          this._slewMountToward(slot, desiredWorld, dt, canFireOnAim ? 0.45 : 0);
          slot.canBearOnCursor = canFireOnAim;
          if (hasAimPoint && typeof this.isSlotAlignedToAim === 'function') {
            isTurretAligned = this.isSlotAlignedToAim(slot);
            if (!isTurretAligned && snappedEdgeLocal !== null) {
              isTurretAligned = Math.abs(HB.Math.angleDelta(slot.localAimAngle, snappedEdgeLocal)) <= 0.18;
            }
          }
        } else {
          slot.localAimAngle = (slot.mount && slot.mount.arcCenter) || 0;
          slot.worldAimAngle = HB.Math.normalizeAngle(this.body.angle + slot.localAimAngle);
          slot.canBearOnCursor = true;
        }

        if (
          slot.def &&
          (slot.def.isEcm ||
            slot.def.isCloak ||
            slot.def.isDecoy ||
            slot.def.isSpinalSiege ||
            slot.def.isPpd ||
            slot.def.vlsOmniLaunch)
        ) {
          canFireOnAim = true;
          isTurretAligned = true;
        }
        let wantsFire =
          canFireOnAim &&
          isTurretAligned &&
          (slot.def && slot.def.isCloak
            ? group === 'secondary' && rmbJustPressed
            : group === 'primary'
              ? effFirePrimary
              : effFireSecondary);

        // RMB Ion Auto-Hold Guardrail: AI ships hold burst Ion fire if target's facing shield is UP.
        // Players always fire Ion Cannon freely even against raised shields, where bolts deflect with
        // ION BLOCKED and zero shield penetration (no hull damage, disruption, or mount frying).
        if (
          !this.isPlayer &&
          wantsFire &&
          group === 'secondary' &&
          slot.def &&
          slot.def.isIon &&
          slot.def.fireMode !== 'tether' &&
          !slot.def.ionFiresThroughShields
        ) {
          const ionTarget = (this.controls && this.controls.markedTarget) || targetShip;
          if (ionTarget && ionTarget.alive && typeof ionTarget.isShieldUpFacingPoint === 'function') {
            const mPos = this.getMountWorldPos(slot);
            if (ionTarget.isShieldUpFacingPoint(mPos.x, mPos.y)) {
              wantsFire = false;
              this.rmbBufferTimer = 0;
            }
          }
        }

        if (wantsFire && snappedEdgeLocal !== null && this.isSlotReadyToFire(slot)) {
          slot.localAimAngle = snappedEdgeLocal;
          slot.worldAimAngle = HB.Math.normalizeAngle(this.body.angle + snappedEdgeLocal);
        }

        if (slot.def.fireMode === 'beam') {
          this._updateBeamSlot(slot, wantsFire, dt);
        } else if (slot.def.fireMode === 'tether') {
          this._updateTetherSlot(slot, wantsFire, dt);
        } else if (slot.def.fireMode === 'rotary') {
          this._updateRotarySlot(slot, wantsFire, dt, projectiles, effects, audio, camera, targetShip);
        } else if (wantsFire) {
          let fireTarget = (this.controls && this.controls.markedTarget && this.controls.markedTarget.alive)
            ? this.controls.markedTarget
            : targetShip;
          if (
            slot.def &&
            slot.def.homingTurnRate > 0 &&
            (!fireTarget || !fireTarget.alive || fireTarget.isCloakedFrom(this.team)) &&
            Array.isArray(shipsList)
          ) {
            const refX = hasAimPoint ? this.controls.aimWorldX : this.body.x;
            const refY = hasAimPoint ? this.controls.aimWorldY : this.body.y;
            let bestCand = null;
            let bestD = Infinity;
            for (let si = 0; si < shipsList.length; si++) {
              const cand = shipsList[si];
              if (!cand || !cand.alive || !HB.Targeting.isHostileTeam(this.team, cand.team, this._diplomacy) || cand.isCloakedFrom(this.team)) continue;
              const d = HB.Math.dist(refX, refY, cand.body.x, cand.body.y);
              if (d < bestD) {
                bestD = d;
                bestCand = cand;
              }
            }
            if (bestCand) fireTarget = bestCand;
          }
          const fired = this.tryFireSlot(i, projectiles, effects, audio, camera, fireTarget);
          if (fired) {
            if (group === 'primary') this.lmbBufferTimer = 0;
            else this.rmbBufferTimer = 0;
          }
        }
      }

      if (this.usesSecondaryCapacitor) {
        this._updateSecondaryCapacitorBank(
          dt,
          shipsList,
          projectiles,
          effects,
          audio,
          camera,
          targetShip
        );
      }
    }

    _updateQuadShieldPool(dt, effects, audio, camera, shieldModeCfg) {
      // --- 4-Quadrant Shared Shield Recharge Pool & Per-Quadrant SHIELDS DOWN Recovery ---
      this.coreStrain = Boolean(
        this.hasDirectionalArmor && this.hull > 0 && this.hull < this.maxHull * 0.30
      );
      this.overheated = false;
      this.runningHot = false;
      this.overheatStallTimer = 0;

      if (this.def.hasShield === false) {
        // Shield-free Fighters & Bombers: mirror boostFuel into energy so Neural Ace pilots read exact boost fuel
        this.maxEnergy = this.maxBoostFuel;
        this.energy = this.boostFuel;
      } else if (this.hasQuadShields && this.shields) {
        const s = this.shields;
        const quads = ['front', 'left', 'right', 'rear'];
        const warmupActive = this.shieldMode === 'high_shields' && (this.highShieldWarmup || 0) > 0;
        const hitDelay = warmupActive
          ? 5.5
          : shieldModeCfg.hitDelay !== undefined
            ? shieldModeCfg.hitDelay
            : 4.5;
        const spinOverload = this.getSpinOverload();
        const spinDownRate = spinOverload > 0 ? HB.Math.lerp(1.0, 0.45, spinOverload) : 1.0;
        const eligible = [];

        for (let q = 0; q < quads.length; q++) {
          const k = quads[q];
          const maxK = this.getQuadShieldMax(k);
          const isBurning = Boolean(this.quadBurns && this.quadBurns[k] && this.quadBurns[k].remaining > 0);
          if (isBurning) {
            s.hitTimers[k] = 0;
            continue;
          }
          s.hitTimers[k] = (s.hitTimers[k] || 0) + dt;

          if ((s.downTimers[k] || 0) > 0) {
            s.downTimers[k] = Math.max(0, s.downTimers[k] - dt * spinDownRate);
            if (s.downTimers[k] <= 0) {
              // Quadrant reboots cleanly to 20% strength!
              s[k] = Math.round(maxK * 0.20);
              s.hitTimers[k] = hitDelay;
              if (effects && this.isPlayer) {
                const label = k === 'front' ? 'FORE' : k === 'rear' ? 'AFT' : k === 'left' ? 'PORT' : 'STBD';
                effects.spawnCallout(
                  this.body.x,
                  this.body.y - this.body.radius - 14,
                  `${label} SHIELDS UP`,
                  '#7dd3fc',
                  0.85
                );
              }
              if (audio && this.isPlayer && typeof audio.playShieldEngage === 'function') {
                audio.playShieldEngage(this.def.scale * 0.72, this.body.x, this.body.y, camera);
              }
            }
          } else if (s[k] < maxK && s.hitTimers[k] >= hitDelay) {
            eligible.push(k);
          }
        }

        if (eligible.length > 0 && (this.shieldModeReroutePause || 0) <= 0) {
          const coreRegenMult = this.coreStrain ? 0.80 : 1.0;
          const effRegenMult = warmupActive ? 1.0 : shieldModeCfg.regenMult || 1.0;
          const spinRegenMult = spinOverload > 0 ? HB.Math.lerp(1.0, 0.0, spinOverload) : 1.0;
          const totalPool =
            (s.rechargePoolPerSec || 28) * effRegenMult * coreRegenMult * spinRegenMult;
          const perQuad = (totalPool / eligible.length) * dt;
          for (let q = 0; q < eligible.length; q++) {
            const k = eligible[q];
            s[k] = Math.min(this.getQuadShieldMax(k), s[k] + perQuad);
          }
        }

        this._syncQuadShieldEnergy();
      } else if (
        this.energyRegenDelayTimer <= 0 &&
        (this.shieldRebootTimer || 0) <= 0
      ) {
        const coreRegenMult = this.coreStrain ? 0.80 : 1.0;
        const postureRegenMult = this.isOrbitalBase ? 1.0 : shieldModeCfg.regenMult;
        const baseRegen = this.def.energyRegenPerSec * coreRegenMult * postureRegenMult;
        const shieldUpRegenMult = this.shieldActive && !this.isOrbitalBase ? 0.30 : 1.0;
        this.energy = Math.min(this.maxEnergy, this.energy + baseRegen * shieldUpRegenMult * dt);
      }

      if (this.reactorHot && this.reactorHot.enabled && !this.isOrbitalBase) {
        const enRatio = this.energy / Math.max(this.maxEnergy, 1);
        if (this.overheated) {
          const resumeRatio = this.reactorHot.overheatResumeRatio || 0.30;
          if (enRatio >= resumeRatio) {
            this.overheated = false;
          }
        }
        this.runningHot = !this.overheated && enRatio <= (this.reactorHot.hotThreshold || 0.35);

        // Amber radiator vent wisps ONLY on "Run Hot" reactors when running hot or venting overheat
        if (effects && (this.overheated || this.runningHot)) {
          this.heatVentParticleTimer += dt;
          const ventInt = this.overheated ? 0.055 : 0.14;
          if (this.heatVentParticleTimer >= ventInt) {
            this.heatVentParticleTimer = 0;
            const side = HB.RNG.vfx() < 0.5 ? -1 : 1;
            const ventPos = HB.Math.localToWorld(
              this.body.x,
              this.body.y,
              this.body.angle,
              -10 * this.def.scale,
              side * 10 * this.def.scale
            );
            const ventAngle = this.body.angle + side * (Math.PI * 0.62) + HB.RNG.vfxRange(-0.22, 0.22);
            effects.spawnParticle({
              x: ventPos.x,
              y: ventPos.y,
              vx: this.body.vx * 0.5 + Math.cos(ventAngle) * HB.RNG.vfxRange(45, 95),
              vy: this.body.vy * 0.5 + Math.sin(ventAngle) * HB.RNG.vfxRange(45, 95),
              drag: 2.6,
              size: this.overheated ? HB.RNG.vfxRange(2.4, 4.4) : HB.RNG.vfxRange(1.6, 2.8),
              endSize: 0.4,
              life: this.overheated ? 0.28 : 0.18,
              color: this.overheated ? '#fb923c' : '#fde68a',
              alpha: this.overheated ? 0.56 : 0.34
            });
          }
        }
      } else {
        this.runningHot = false;
        this.overheated = false;
      }
    }

    _updateDamageAndThrusterVfx(dt, effects, gravitySources, dynamics) {
      const { postureSpeedMult, boostModeMult, postureTurnMult, rudderTurnMult, disruptTurnMult } = dynamics;
      // Diegetic crackling sparks, arcing bolts & smoke wisps for offline / ion-fried mounts, Core Strain & damaged engines
      if (effects && !this.cloaked) {
        this.sparkParticleTimer = (this.sparkParticleTimer || 0) + dt;
        if (this.sparkParticleTimer >= 0.12) {
          this.sparkParticleTimer = 0;
          const fxSc = HB.Math.clamp((this.def && this.def.radius ? this.def.radius : 40) / 135, 1.0, 3.6);
          for (let wi = 0; wi < this.weapons.length; wi++) {
            const sl = this.weapons[wi];
            const isFried = !sl.offline && (sl.ionFriedTimer || 0) > 0.05;
            if (!sl.offline && !isFried) continue;
            const mp = this.getMountWorldPos(sl);
            const sparkCol = isFried
              ? '#c084fc'
              : this.repairActiveTimer > 0
                ? '#52e5b7'
                : HB.RNG.vfx() < 0.45
                  ? '#fbbf24'
                  : '#38bdf8';
            // Spray 2 crisp additive sparks scaled so they read clearly even at Cruiser zoom
            for (let k = 0; k < 2; k++) {
              const ang = HB.RNG.vfx() * HB.Math.TWO_PI;
              const spd = HB.RNG.vfxRange(45, 135) * Math.min(2.6, fxSc);
              effects.spawnParticle({
                x: mp.x + HB.RNG.vfxRange(-6, 6) * fxSc,
                y: mp.y + HB.RNG.vfxRange(-6, 6) * fxSc,
                vx: this.body.vx * 0.5 + Math.cos(ang) * spd,
                vy: this.body.vy * 0.5 + Math.sin(ang) * spd,
                drag: 3.2,
                size: HB.RNG.vfxRange(2.4, 4.4) * Math.min(3.2, fxSc),
                endSize: 0.4,
                life: HB.RNG.vfxRange(0.18, 0.34),
                color: k === 0 ? '#ffffff' : sparkCol,
                alpha: 0.96,
                shape: 'spark',
                additive: true
              });
            }
            // Periodic short-circuit lightning crackle jumping off the damaged turret housing
            if (typeof effects.spawnLightningBolt === 'function' && HB.RNG.vfx() < 0.42) {
              const a1 = HB.RNG.vfx() * HB.Math.TWO_PI;
              const a2 = a1 + HB.RNG.vfxRange(1.2, 2.6);
              const r1 = HB.RNG.vfxRange(4, 14) * fxSc;
              const r2 = HB.RNG.vfxRange(16, 32) * fxSc;
              effects.spawnLightningBolt(
                mp.x + Math.cos(a1) * r1,
                mp.y + Math.sin(a1) * r1,
                mp.x + Math.cos(a2) * r2,
                mp.y + Math.sin(a2) * r2,
                isFried ? '#a855f7' : '#38bdf8',
                '#ffffff',
                0.14,
                Math.min(4.8, 1.9 * fxSc),
                true
              );
            }
            // Occasional dark cel-inked electrical smoke puff rising off knocked-offline turrets
            if (sl.offline && HB.RNG.vfx() < 0.35) {
              const sa = HB.RNG.vfx() * HB.Math.TWO_PI;
              const sSpd = HB.RNG.vfxRange(12, 34) * Math.min(2.2, fxSc);
              effects.spawnParticle({
                x: mp.x,
                y: mp.y,
                vx: this.body.vx * 0.4 + Math.cos(sa) * sSpd,
                vy: this.body.vy * 0.4 + Math.sin(sa) * sSpd,
                drag: 2.2,
                size: HB.RNG.vfxRange(4.0, 6.5) * Math.min(2.8, fxSc),
                endSize: HB.RNG.vfxRange(8.5, 13.5) * Math.min(2.8, fxSc),
                life: HB.RNG.vfxRange(0.36, 0.58),
                color: '#2e3440',
                coreColor: '#ff7b29',
                strokeColor: '#090d16',
                alpha: 0.62,
                shape: 'cel_puff'
              });
            }
          }
          if (this.hasDirectionalArmor && this.coreStrain && HB.RNG.vfx() < 0.65) {
            const ang = HB.RNG.vfx() * HB.Math.TWO_PI;
            const side = HB.RNG.vfx() < 0.5 ? -1 : 1;
            const cp = HB.Math.localToWorld(
              this.body.x,
              this.body.y,
              this.body.angle,
              HB.RNG.vfxRange(-16, 12),
              side * this.body.radius * 0.32
            );
            effects.spawnParticle({
              x: cp.x,
              y: cp.y,
              vx: this.body.vx * 0.4 + Math.cos(ang) * 55,
              vy: this.body.vy * 0.4 + Math.sin(ang) * 55,
              drag: 2.8,
              size: 2.8,
              endSize: 0.4,
              life: 0.3,
              color: '#fb923c',
              alpha: 0.72
            });
          }
        }

        if (this.engineDamage > 0.12 && !this.cloaked) {
          this.engineSmokeTimer = (this.engineSmokeTimer || 0) + dt;
          const smokeInterval = Math.max(0.045, 0.13 - this.engineDamage * 0.08);
          if (this.engineSmokeTimer >= smokeInterval) {
            this.engineSmokeTimer = 0;
            const aftX =
              this.def.shipClass === 'Cruiser'
                ? -144
                : this.def.shipClass === 'Destroyer'
                  ? -112
                  : this.def.shipClass === 'Frigate'
                    ? -98
                    : -54;
            const aftY = HB.RNG.vfxRange(
              this.def.shipClass === 'Cruiser' ? -30 : this.def.shipClass === 'Destroyer' ? -20 : -18,
              this.def.shipClass === 'Cruiser' ? 30 : this.def.shipClass === 'Destroyer' ? 20 : 18
            );
            const sp = HB.Math.localToWorld(this.body.x, this.body.y, this.body.angle, aftX, aftY);
            const backAng = this.body.angle + Math.PI + HB.RNG.vfxRange(-0.35, 0.35);
            effects.spawnParticle({
              x: sp.x,
              y: sp.y,
              vx: this.body.vx * 0.35 + Math.cos(backAng) * HB.RNG.vfxRange(40, 100),
              vy: this.body.vy * 0.35 + Math.sin(backAng) * HB.RNG.vfxRange(40, 100),
              drag: 1.5,
              size:
                this.def.shipClass === 'Cruiser'
                  ? HB.RNG.vfxRange(7.5, 12.5)
                  : this.def.shipClass === 'Destroyer'
                    ? HB.RNG.vfxRange(6.0, 10.5)
                    : this.def.shipClass === 'Frigate'
                      ? HB.RNG.vfxRange(5.5, 9.5)
                      : HB.RNG.vfxRange(3.8, 6.8),
              endSize:
                this.def.shipClass === 'Cruiser'
                  ? 19
                  : this.def.shipClass === 'Destroyer'
                    ? 16
                    : this.def.shipClass === 'Frigate'
                      ? 14
                      : 10,
              life: 0.65,
              color: this.repairActiveTimer > 0 ? '#38bdf8' : '#334155',
              alpha: 0.62
            });
          }
        }
      }

      // Live exposed jagged hull-tear & shattered-prow cooling ember glow + venting smoke & electrical conduit sparks
      if ((this.hasDetachedParts && this.detachedParts) || (this.hasShatteredParts && this.shatteredParts)) {
        const activeDamaged = [];
        if (this.detachedParts) {
          for (const dk in this.detachedParts) {
            if (!this.detachedParts[dk]) continue;
            activeDamaged.push({ key: dk, shattered: false });
            if (this.detachedPartGlow && this.detachedPartGlow[dk] > 0.22) {
              this.detachedPartGlow[dk] = Math.max(0.22, this.detachedPartGlow[dk] - dt * 0.24);
            }
          }
        }
        if (this.shatteredParts) {
          for (const sk in this.shatteredParts) {
            if (!this.shatteredParts[sk]) continue;
            activeDamaged.push({ key: sk, shattered: true });
            if (this.shatteredPartGlow && this.shatteredPartGlow[sk] > 0.26) {
              this.shatteredPartGlow[sk] = Math.max(0.26, this.shatteredPartGlow[sk] - dt * 0.22);
            }
          }
        }
        if (activeDamaged.length > 0 && effects && !this.cloaked) {
          this._detachedVentTimer = (this._detachedVentTimer || 0) - dt;
          if (this._detachedVentTimer <= 0) {
            this._detachedVentTimer = this.def.shipClass === 'Cruiser' ? 0.14 : 0.20;
            const pick = activeDamaged[Math.floor(HB.RNG.vfx() * activeDamaged.length)];
            const pickKey = pick.key;
            const layout = this.getHullPartLayout();
            const partDef = layout && layout.parts ? layout.parts[pickKey] : null;
            if (partDef) {
              const half = this.getHullDrawSize() * 0.5;
              let ptX = partDef.seamMidX || 0;
              let ptY = partDef.seamMidY || 0;
              if (pick.shattered) {
                // Vent smoke & electrical arcs from across the shattered prow surface
                ptX = (partDef.cx || 0.45) + HB.RNG.vfxRange(-0.14, 0.12);
                ptY = (partDef.cy || 0) + HB.RNG.vfxRange(-0.14, 0.14);
              } else {
                const seam = partDef.seam && partDef.seam.length > 0 ? partDef.seam : [[ptX, ptY]];
                const pt = seam[Math.floor(HB.RNG.vfx() * seam.length)];
                ptX = pt[0];
                ptY = pt[1];
              }
              const wp = HB.Math.localToWorld(this.body.x, this.body.y, this.body.angle, ptX * half, ptY * half);
              const outAng =
                this.body.angle + Math.atan2(partDef.pushY || 0, partDef.pushX || 1) + HB.RNG.vfxRange(-0.65, 0.65);
              const szScale = HB.Math.clamp(half / 120, 0.45, 2.6);
              const glowMap = pick.shattered ? this.shatteredPartGlow : this.detachedPartGlow;
              const hot = glowMap && glowMap[pickKey] > 0.45;
              effects.spawnParticle({
                x: wp.x,
                y: wp.y,
                vx: this.body.vx * 0.42 + Math.cos(outAng) * HB.RNG.vfxRange(26, 72),
                vy: this.body.vy * 0.42 + Math.sin(outAng) * HB.RNG.vfxRange(26, 72),
                drag: 1.8,
                size: HB.RNG.vfxRange(4.8, 8.8) * Math.min(2.2, szScale),
                endSize: HB.RNG.vfxRange(11, 17) * Math.min(2.2, szScale),
                life: HB.RNG.vfxRange(0.45, 0.78),
                color: hot ? '#3f3e4b' : '#2a2f3a',
                coreColor: hot ? '#ff8a4c' : '#64748b',
                strokeColor: '#090d16',
                alpha: hot ? 0.56 : 0.40,
                shape: 'cel_puff'
              });
              if (HB.RNG.vfx() < (hot ? 0.72 : 0.42)) {
                const sparkSpd = HB.RNG.vfxRange(65, 165) * Math.min(1.6, szScale);
                effects.spawnParticle({
                  x: wp.x,
                  y: wp.y,
                  vx: this.body.vx * 0.5 + Math.cos(outAng) * sparkSpd,
                  vy: this.body.vy * 0.5 + Math.sin(outAng) * sparkSpd,
                  drag: 3.0,
                  size: HB.RNG.vfxRange(1.8, 3.4) * Math.min(1.7, szScale),
                  endSize: 0.35,
                  life: HB.RNG.vfxRange(0.18, 0.36),
                  color: HB.RNG.vfx() < 0.45 ? '#7dd3fc' : '#ffd166',
                  alpha: 0.94,
                  shape: 'spark',
                  additive: true
                });
              }
            }
          }
        }
      }

      // Update soft cruise/boost speed cap & turn cap (applying Rear engine damage, [Q] Engines Overdrive, & EMP Disruption)
      const engSpdPenalty = (this.def && this.def.engineDamagePenalty) || 0.30;
      const engineSpdMult = (this.hasDirectionalArmor ? 1 - engSpdPenalty * (this.engineDamage || 0) : 1.0) * postureSpeedMult;
      const postureTurnCapMult = postureTurnMult;
      const engineTurnCapMult =
        (this.hasDirectionalArmor ? 1 - 0.15 * (this.engineDamage || 0) : 1.0) *
        postureTurnCapMult *
        rudderTurnMult *
        disruptTurnMult;
      this.body.maxTurnRate = this.def.maxTurnRate * engineTurnCapMult;
      const effBoostMult = boostModeMult !== undefined ? boostModeMult : 1.0;
      const modeSpeedCap = this.boosting
        ? this.def.maxCruiseSpeed + Math.max(0, this.def.maxBoostSpeed - this.def.maxCruiseSpeed) * effBoostMult
        : this.def.maxCruiseSpeed;
      this.body.activeSpeedCap = modeSpeedCap * engineSpdMult;
      this.body.integrate(dt, gravitySources);

      // Smooth Fighter / Bomber wingtip contrail ribbons during hard banking turns, active fighter thrust, or boost
      if (
        !this.isOrbitalBase &&
        !this.isFreighter &&
        (this.def.shipClass === 'Fighter' || this.def.shipClass === 'Bomber') &&
        this.wingTrails
      ) {
        const isFighter = this.def.shipClass === 'Fighter';
        const spd = Math.hypot(this.body.vx, this.body.vy);
        const bankAbs = Math.abs(this.bankVisual || 0);
        const bankTrail = isFighter ? spd > 115 && bankAbs > 0.18 : spd > 135 && bankAbs > 0.24;
        const cruiseTrail = isFighter && this.thrustingForward && spd > 150;
        const emitTrail = this.boosting || bankTrail || cruiseTrail;
        this._wingTrailSampleTimer = (this._wingTrailSampleTimer || 0) + dt;
        if (emitTrail && this._wingTrailSampleTimer >= 0.016) {
          this._wingTrailSampleTimer = 0;
          const sc = this.def.scale || 1;
          const wx = -12 * sc;
          const wy = (this.def.shipClass === 'Bomber' ? 23.5 : 21.5) * sc;
          const pL = HB.Math.localToWorld(this.body.x, this.body.y, this.body.angle, wx, -wy);
          const pR = HB.Math.localToWorld(this.body.x, this.body.y, this.body.angle, wx, wy);
          const bankInt = bankTrail
            ? HB.Math.clamp((bankAbs - (isFighter ? 0.12 : 0.18)) * 1.45, isFighter ? 0.36 : 0.25, 0.88)
            : 0;
          const cruiseInt = cruiseTrail ? HB.Math.clamp((spd - 135) / 215, 0.24, 0.44) : 0;
          const intensity = this.boosting ? 1.0 : Math.max(bankInt, cruiseInt);
          this.wingTrails[0].push({ x: pL.x, y: pL.y, life: 0.34, maxLife: 0.34, intensity, boost: this.boosting });
          this.wingTrails[1].push({ x: pR.x, y: pR.y, life: 0.34, maxLife: 0.34, intensity, boost: this.boosting });
          if (this.wingTrails[0].length > 18) this.wingTrails[0].shift();
          if (this.wingTrails[1].length > 18) this.wingTrails[1].shift();
        }
        for (let s = 0; s < 2; s++) {
          const arr = this.wingTrails[s];
          for (let j = arr.length - 1; j >= 0; j--) {
            arr[j].life -= dt;
            if (arr[j].life <= 0) {
              arr.splice(j, 1);
            }
          }
        }
      }

      // Keep worldAimAngle fresh after angular integration
      for (let i = 0; i < this.weapons.length; i++) {
        const slot = this.weapons[i];
        slot.worldAimAngle = HB.Math.normalizeAngle(this.body.angle + slot.localAimAngle);
      }

      // Thruster plumes (suppressed while silent-running under Cloak Field!)
      if (effects && (this.thrustingForward || this.boosting) && !(this.cloaked && this.cloakRevealTimer <= 0)) {
        this.thrusterParticleTimer += dt;
        const interval = this.boosting
          ? 0.024
          : this.isFreighter
            ? 0.080
            : this.def.shipClass === 'Fighter'
              ? 0.036
              : 0.048;
        if (this.thrusterParticleTimer >= interval) {
          this.thrusterParticleTimer = 0;
          const vis =
            HB.Data && typeof HB.Data.getClassVisuals === 'function'
              ? HB.Data.getClassVisuals(this.isFreighter ? 'Freighter' : this.def.shipClass)
              : null;
          const offsets =
            vis && Array.isArray(vis.nozzleOffsets)
              ? vis.nozzleOffsets
              : [{ x: -21 * this.def.scale, y: 0 }];
          const plumeBoost = vis && vis.freighterPlume ? false : this.boosting;
          const plumeColor =
            vis && vis.freighterPlume ? this.colors.engine || '#f4b942' : this.colors.engine;
          for (let o = 0; o < offsets.length; o++) {
            const nozzle = HB.Math.localToWorld(
              this.body.x,
              this.body.y,
              this.body.angle,
              offsets[o].x,
              offsets[o].y
            );
            effects.spawnThrusterPlume(
              nozzle.x,
              nozzle.y,
              this.body.angle + Math.PI,
              this.body.vx,
              this.body.vy,
              plumeBoost,
              plumeColor
            );
          }
        }
      }
    }

    /** Detection range brackets (meters) scaled by hull size: Cold Drift vs Active Thrust vs Afterburner/Weapons Hot */
    _getSensorSignatureRanges() {
      if (this.isOrbitalBase || this.isCaptureTarget || this.isSiegeBastion) {
        return { cold: 18000, thrust: 18000, hot: 18000 };
      }
      if (this.def && this.def.sensorSignature) {
        return this.def.sensorSignature;
      }
      const sc = (this.def && this.def.scale) || 1;
      if (sc > 6) {
        return { cold: 5000, thrust: 9500, hot: 16000 };
      }
      if (sc >= 4.5) {
        return { cold: 3500, thrust: 7200, hot: 13000 };
      }
      if (sc >= 2.2) {
        return { cold: 2500, thrust: 5500, hot: 11000 };
      }
      if (sc >= 1.35) {
        return { cold: 2250, thrust: 5250, hot: 11200 };
      }
      return { cold: 1800, thrust: 4200, hot: 9500 };
    }

    /** Advance thermal/EM signature timers & smoothly damp live scanner detectability radius */
    _updateSensorSignature(dt) {
      const ranges = this._getSensorSignatureRanges();
      if (this.isOrbitalBase || this.isCaptureTarget || this.isSiegeBastion) {
        this.sensorState = 'hot';
        this.sensorDetectRange = ranges.hot;
        return;
      }

      if (this.weaponFiredTimer > 0) {
        this.weaponFiredTimer = Math.max(0, this.weaponFiredTimer - dt);
      }
      const firingWeapon =
        Boolean((this.weaponFiredTimer || 0) > 0) ||
        Boolean(this.recoilVisual > 0.05) ||
        Boolean(this.secCapFiring) ||
        (typeof this.isFiringBeam === 'function' && this.isFiringBeam()) ||
        (typeof this.isFiringTether === 'function' && this.isFiringTether()) ||
        Boolean(
          this.controls &&
            (this.controls.firePrimary || this.controls.fireSecondary || this.controls.fireSecondaryBank)
        );
      const activeBurn =
        Boolean(this.thrustingForward || this.thrustingReverse) ||
        Math.abs((this.controls && this.controls.strafe) || 0) > 0.12 ||
        Boolean(this.shieldActive);

      if (this.boosting || firingWeapon) {
        this.sensorHotTimer = 2.6;
        this.sensorThrustTimer = Math.max(this.sensorThrustTimer || 0, 1.0);
      } else {
        this.sensorHotTimer = Math.max(0, (this.sensorHotTimer || 0) - dt);
      }

      if (activeBurn) {
        this.sensorThrustTimer = 0.65;
      } else {
        this.sensorThrustTimer = Math.max(0, (this.sensorThrustTimer || 0) - dt);
      }

      let targetRange = ranges.cold;
      if (this.sensorHotTimer > 0) {
        this.sensorState = 'hot';
        targetRange = ranges.hot;
      } else if (this.sensorThrustTimer > 0) {
        this.sensorState = 'thrust';
        targetRange = ranges.thrust;
      } else {
        this.sensorState = 'cold';
        targetRange = ranges.cold;
      }

      // Flare fast when boosting/firing; cool smoothly when cutting engines to drift cold
      const dampRate = targetRange > (this.sensorDetectRange || ranges.cold) ? 7.5 : 2.3;
      this.sensorDetectRange = HB.Math.damp(
        this.sensorDetectRange || ranges.cold,
        targetRange,
        dampRate,
        dt
      );
      if (this.radarPingFlash > 0) {
        this.radarPingFlash = Math.max(0, this.radarPingFlash - dt * 1.4);
      }
    }

  }

  /**
   * Hull-proportional visual scale for Medium warship weapons so Frigate/Destroyer/Cruiser shots
   * match their scaled-up turrets & silhouettes without inflating collision hitboxes against Fighters.
   */
  HB.getWeaponVisualScale = function getWeaponVisualScale(ship, weaponDef) {
    if (!weaponDef || weaponDef.mountSize === 'small' || weaponDef.mountSize === 'large') {
      return 1.0;
    }
    const r =
      (ship && ship.def && ship.def.radius) ||
      (ship && ship.body && ship.body.radius) ||
      90;
    let sc = 1.0;
    if (r <= 50) sc = 1.0; // Bomber (r=35)
    else if (r <= 130) sc = 1.45; // Corvette (r=92)
    else if (r <= 250) sc = 2.45; // Frigate (r=212)
    else if (r <= 400) sc = 2.75; // Destroyer (r=320)
    else sc = 2.6; // Cruiser MMB Secondary Bank (r=590)

    // Keep MMB Secondary Bank shots crisp secondary/PD caliber (~1.36x on Frigate vs 2.45x main broadside cannons)
    if (weaponDef.isSecondaryBank && sc > 1.0) {
      return 1.0 + (sc - 1.0) * 0.25;
    }
    return sc;
  };

  function createDamageController(ship) {
    return {
      get hull() { return ship.hull; },
      set hull(v) { ship.hull = v; },
      get maxHull() { return ship.maxHull; },
      set maxHull(v) { ship.maxHull = v; },
      get alive() { return ship.alive; },
      set alive(v) { ship.alive = v; },
      get armor() { return ship.armor; },
      set armor(v) { ship.armor = v; },
      get shields() { return ship.shields; },
      set shields(v) { ship.shields = v; },
      get hasDirectionalArmor() { return ship.hasDirectionalArmor; },
      set hasDirectionalArmor(v) { ship.hasDirectionalArmor = v; },
      get hasQuadShields() { return ship.hasQuadShields; },
      set hasQuadShields(v) { ship.hasQuadShields = v; },
      get detachedParts() { return ship.detachedParts; },
      set detachedParts(v) { ship.detachedParts = v; },
      get detachedPartGlow() { return ship.detachedPartGlow; },
      set detachedPartGlow(v) { ship.detachedPartGlow = v; },
      get shatteredParts() { return ship.shatteredParts; },
      set shatteredParts(v) { ship.shatteredParts = v; },
      get engineDamage() { return ship.engineDamage; },
      set engineDamage(v) { ship.engineDamage = v; },
      get coreStrain() { return ship.coreStrain; },
      set coreStrain(v) { ship.coreStrain = v; },
      get repairActiveTimer() { return ship.repairActiveTimer; },
      set repairActiveTimer(v) { ship.repairActiveTimer = v; },
      get repairCooldown() { return ship.repairCooldown; },
      set repairCooldown(v) { ship.repairCooldown = v; },
      get quadBurns() { return ship.quadBurns; },
      set quadBurns(v) { ship.quadBurns = v; },
      applyHit(hitInfo) { return ship.applyHit(hitInfo); },
      applyQuadBurn(quadKey, totalDamage, durationSec, color, effects) {
        return ship.applyQuadBurn(quadKey, totalDamage, durationSec, color, effects);
      },
      applyDisruption(durationSec, effects) { return ship.applyDisruption(durationSec, effects); },
      hasEligibleIonFryMount(arcKey) { return ship.hasEligibleIonFryMount(arcKey); },
      applyCapitalIonMountFry(arcKey, durationSec, effects) {
        return ship.applyCapitalIonMountFry(arcKey, durationSec, effects);
      },
      getLiveArmorRating(arcKey) { return ship.getLiveArmorRating(arcKey); },
      isArcDetached(arcKey) { return ship.isArcDetached(arcKey); },
      hasDamagedSystems() { return ship.hasDamagedSystems(); },
      getOfflineMountCount() { return ship.getOfflineMountCount(); },
      canTriggerRepair() { return ship.canTriggerRepair(); },
      triggerRepair() { return ship.triggerRepair(); },
      classifyHitArc(worldX, worldY) { return ship.classifyHitArc(worldX, worldY); },
      classifyArmorArc(worldX, worldY) { return ship.classifyArmorArc(worldX, worldY); },
      isShieldUpOnArc(arcKey) { return ship.isShieldUpOnArc(arcKey); },
      isShieldUpFacingPoint(worldX, worldY) { return ship.isShieldUpFacingPoint(worldX, worldY); }
    };
  }

  HB.ShipDamage = {
    createController: createDamageController
  };
  HB.Ship = Ship;
})(window);
