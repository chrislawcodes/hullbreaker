(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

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
          frontHalfRad: (da.frontHalfDeg || 35) * HB.Math.DEG_TO_RAD,
          rearHalfRad: (da.rearHalfDeg || 35) * HB.Math.DEG_TO_RAD,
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
      this.hullBreakSeed = Math.floor(Math.random() * 99991) + 1;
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
              defaultWeapon: (this.def.weaponLoadout && this.def.weaponLoadout[idx]) || 'plasma_cannon',
              defaultGroup: idx === 1 ? 'secondary' : 'primary'
            }));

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
          const candId = (mc && (mc.weaponId || mc.weapon)) || null;
          if (candId && HB.Data.SECONDARY_BANK_IDS && HB.Data.SECONDARY_BANK_IDS.indexOf(candId) !== -1) {
            syncedSecBankWeaponId = candId;
          }
        }
        if (!syncedSecBankWeaponId && mountConfigs.sec_aft) {
          const legId = mountConfigs.sec_aft.weaponId || mountConfigs.sec_aft.weapon || null;
          if (legId && HB.Data.SECONDARY_BANK_IDS && HB.Data.SECONDARY_BANK_IDS.indexOf(legId) !== -1) {
            syncedSecBankWeaponId = legId;
          }
        }
      }

      this.weapons = baseMounts.map((mount, idx) => {
        let weaponId = mount.defaultWeapon || 'plasma_cannon';
        let controlGroup = mount.defaultGroup || (idx === 1 ? 'secondary' : 'primary');

        if (mountConfigs) {
          let mc = Array.isArray(mountConfigs) ? mountConfigs[idx] : mountConfigs[mount.id];
          if (!mc && !Array.isArray(mountConfigs)) {
            if (mount.id === 'broad_port_fore' && mountConfigs.broad_port) mc = mountConfigs.broad_port;
            else if (mount.id === 'broad_stbd_fore' && mountConfigs.broad_stbd) mc = mountConfigs.broad_stbd;
          }
          if (mc) {
            if (mc.weaponId || mc.weapon) weaponId = mc.weaponId || mc.weapon;
            if (mc.group || mc.controlGroup) controlGroup = mc.group || mc.controlGroup;
          }
        } else if (Array.isArray(loadoutIds) && loadoutIds[idx]) {
          weaponId = loadoutIds[idx];
        }

        if (this.def && this.def.usesSecondaryCapacitor && (mount.linkedBank || mount.defaultGroup === 'secondary_bank')) {
          controlGroup = 'secondary_bank';
          if (syncedSecBankWeaponId) weaponId = syncedSecBankWeaponId;
          else if (HB.Data.SECONDARY_BANK_IDS && HB.Data.SECONDARY_BANK_IDS.indexOf(weaponId) === -1) {
            weaponId = mount.defaultWeapon || 'plasma_battery';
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
          autoAimJitter: 0,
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

      // Pending instant Arc, Cone, Lance, Wild Weasel Decoy, Capital Ion & Tractor discharges resolved by Game
      this.pendingArcDischarges = [];
      this.pendingConeDischarges = [];
      this.pendingLanceDischarges = [];
      this.pendingEcmDischarges = [];
      this.pendingDecoyLaunches = [];
      this.pendingCapitalIonDischarges = [];
      this.pendingTractorLocks = [];
      this.pendingPpdLocks = [];
      this.pendingSpinalDischarges = [];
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
      this.pendingCloakEvents = [];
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
      this.animPhase = Math.random() * HB.Math.TWO_PI;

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

      // EMP Disruption timer (from Multi-Arc / Ion Beam: -35% turn rate & turret traverse)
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
    }

    getSecondaryBankWeaponDef() {
      if (!Array.isArray(this.weapons)) return null;
      for (let i = 0; i < this.weapons.length; i++) {
        if (this.weapons[i] && this.weapons[i].controlGroup === 'secondary_bank') {
          return this.weapons[i].def || null;
        }
      }
      return null;
    }

    isPrimaryWeaponDef(weaponDef) {
      if (!weaponDef || !Array.isArray(this.weapons)) return false;
      for (let i = 0; i < this.weapons.length; i++) {
        const sl = this.weapons[i];
        if (sl && sl.controlGroup === 'primary' && sl.def && sl.def.id === weaponDef.id) {
          return true;
        }
      }
      return false;
    }

    getWeaponSlot(index) {
      return this.weapons[index] || null;
    }

    getActiveWeaponSlot() {
      return this.weapons[this.activeWeaponIndex] || this.weapons[0];
    }

    selectWeapon(index) {
      if (index >= 0 && index < this.weapons.length) {
        this.activeWeaponIndex = index;
      }
    }

    hasTurrets() {
      for (let i = 0; i < this.weapons.length; i++) {
        if (this.weapons[i].mount && this.weapons[i].mount.kind === 'turret') return true;
      }
      return false;
    }

    hasAutoMounts() {
      for (let i = 0; i < this.weapons.length; i++) {
        if (this.weapons[i].controlGroup === 'auto') return true;
      }
      return false;
    }

    isFiringBeam() {
      for (let i = 0; i < this.weapons.length; i++) {
        if (this.weapons[i].beamActive) return true;
      }
      return false;
    }

    isFiringTether() {
      for (let i = 0; i < this.weapons.length; i++) {
        if (this.weapons[i].tetherActive) return true;
      }
      return false;
    }

    isAnyCharging() {
      for (let i = 0; i < this.weapons.length; i++) {
        if (this.weapons[i].charge) return true;
      }
      return false;
    }

    _syncWeaponChargeRef() {
      for (let i = 0; i < this.weapons.length; i++) {
        const sl = this.weapons[i];
        if (sl.charge) {
          this.weaponCharge = {
            slot: sl,
            slotIndex: i,
            weaponDef: sl.def,
            elapsed: sl.charge.elapsed,
            duration: sl.charge.duration,
            targetShip: sl.charge.targetShip
          };
          return;
        }
      }
      this.weaponCharge = null;
    }

    _clearSlotChannels(sl) {
      if (!sl) return;
      sl.beamActive = false;
      sl.beamData = null;
      sl.tetherActive = false;
      sl.tetherTarget = null;
      sl.tetherData = null;
      sl.charge = null;
      sl.spoolLevel = 0;
    }

    _clearActiveChannels() {
      for (let i = 0; i < this.weapons.length; i++) {
        this._clearSlotChannels(this.weapons[i]);
      }
      this.weaponCharge = null;
    }

    /** Compute world position for a weapon slot's mount pivot (binds Fighter LMB/RMB to Port/Stbd pods) */
    getMountWorldPos(slot, shotIndex) {
      const m = slot && slot.mount ? slot.mount : { x: 18, y: 0 };
      const w = slot ? slot.def : null;

      if (this.def.shipClass === 'Fighter') {
        if (w && w.centerlineMount) {
          return HB.Math.localToWorld(this.body.x, this.body.y, this.body.angle, 25, 0);
        }
        if (
          shotIndex !== undefined &&
          w &&
          w.launchFanAngles &&
          this.def.hardpoints &&
          this.def.hardpoints.length > 0
        ) {
          const hp = this.def.hardpoints[shotIndex % this.def.hardpoints.length];
          return HB.Math.localToWorld(this.body.x, this.body.y, this.body.angle, hp.x, hp.y);
        }
      }

      return HB.Math.localToWorld(this.body.x, this.body.y, this.body.angle, m.x, m.y);
    }

    /**
     * Exact barrel-tip offset { fwd, lat } in turret-local coordinates, matching _drawOVATurret geometry
     * so charge orbs, sightlines, muzzle flashes, beams, and projectiles originate at the exact same tip.
     */
    getMountMuzzleOffset(slot, shotIndex) {
      const m = slot && slot.mount ? slot.mount : null;
      const w = slot ? slot.def : null;
      if (!m) return { fwd: 10, lat: 0 };

      const style = m.mountStyle || '';
      const isChargeGun = Boolean(
        w && (w.chargeTime > 0 || w.fireMode === 'flash_lance' || w.id === 'railgun' || w.id === 'mass_driver')
      );
      const isMissilePod = Boolean(w && (w.category === 'ordnance' || w.category === 'torpedo' || w.category === 'mlrs'));
      const isIonWep = Boolean(w && w.isIon);
      const isMortar = Boolean(w && w.id === 'plasma_mortar');
      const idx = shotIndex !== undefined ? shotIndex : slot._barrelToggle || 0;
      const altSign = idx % 2 === 0 ? -1 : 1;

      if (style === 'broadside_heavy') {
        const sizeScale = m.size === 'large' ? 1.32 : 1.0;
        const fwd = (isChargeGun ? 40 : isMissilePod ? 27 : isMortar ? 27 : 35) * sizeScale;
        const lat = (isChargeGun || isMissilePod || isMortar) ? 0 : altSign * 5.8 * sizeScale;
        return { fwd, lat };
      }
      if (style === 'prow_heavy') {
        const fwd = isMissilePod || isMortar ? 25 : 37;
        return { fwd, lat: 0 };
      }
      if (style === 'tactical_bay') {
        if (isIonWep) return { fwd: 19, lat: 0 };
        if (isMissilePod) return { fwd: 9, lat: altSign * 4.2 };
        return { fwd: 14, lat: 0 };
      }
      if (style === 'steady_turret') {
        const isMed = m.size === 'medium';
        const isRotary = Boolean(w && w.fireMode === 'rotary');
        const isBeam = Boolean(w && (w.fireMode === 'beam' || w.fireMode === 'tether'));
        const fwd = isMed ? 28 : 23;
        const lat = isRotary || isBeam ? 0 : altSign * (isMed ? 4.4 : 3.6);
        return { fwd, lat };
      }
      if (style === 'pd_turret' || style === 'tail_turret') {
        return { fwd: 14, lat: 0 };
      }
      if (style === 'bomber_strike_bay') {
        return { fwd: 13, lat: 0 };
      }
      if (style === 'bomber_nose_gun') {
        return { fwd: 12, lat: 0 };
      }
      if (style === 'wing_pylon') {
        return { fwd: 5.5, lat: 0 };
      }
      if (m.kind === 'hardpoint') {
        return { fwd: isChargeGun ? 21 : 17, lat: 0 };
      }
      if (m.size === 'medium') {
        return { fwd: isChargeGun ? 34 : isMissilePod ? 24 : 30, lat: isChargeGun || isMissilePod ? 0 : altSign * 5.0 };
      }
      return { fwd: 15, lat: 0 };
    }

    /** Compute world coordinates at the exact barrel muzzle tip of a weapon slot */
    getMountMuzzleWorldPos(slot, shotIndex) {
      const w = slot && slot.def ? slot.def : null;
      // Spinal Siege Cannon fires straight out of the warship's armored prow centerline!
      if (w && w.fixedForwardBow) {
        const prowFwd = (this.body ? this.body.radius : 120) * 0.88;
        return HB.Math.localToWorld(this.body.x, this.body.y, this.body.angle, prowFwd, 0);
      }
      // Macross 32-VLS Swarm ripples out of twin staggered dorsal VLS bays along the hull spine!
      if (w && w.isMacrossSwarm) {
        const idx = shotIndex !== undefined ? shotIndex : slot._barrelToggle || 0;
        const side = idx % 2 === 0 ? -1 : 1;
        const row = Math.floor(idx / 2) % 8; // 8 rows × 2 flanks = 16 dorsal VLS cells
        const r = this.body ? this.body.radius : 200;
        const baseX = slot.mount ? slot.mount.x : 0;
        const localX = baseX + (row - 3.5) * (r * 0.105);
        const localY = side * (r * 0.145);
        return HB.Math.localToWorld(this.body.x, this.body.y, this.body.angle, localX, localY);
      }
      const base = this.getMountWorldPos(slot, shotIndex);
      const off = this.getMountMuzzleOffset(slot, shotIndex);
      const aimAng =
        slot && slot.worldAimAngle !== undefined ? slot.worldAimAngle : this.body.angle;
      const cos = Math.cos(aimAng);
      const sin = Math.sin(aimAng);
      return {
        x: base.x + cos * off.fwd - sin * off.lat,
        y: base.y + sin * off.fwd + cos * off.lat
      };
    }

    /** Test whether a ship-local angle lies within a mount's firing arc */
    isLocalAngleInMountArc(mount, localAngle, extraSlack) {
      const slack = extraSlack || 0;
      const center = mount.arcCenter || 0;
      if (mount.kind !== 'turret') {
        return Math.abs(HB.Math.angleDelta(center, localAngle)) <= 0.14 + slack;
      }
      const halfArc = (mount.arcWidth || Math.PI) * 0.5;
      return Math.abs(HB.Math.angleDelta(center, localAngle)) <= halfArc + slack;
    }

    /** Returns active turn-rate lock multiplier when charging a Spinal Siege Cannon (0.25) */
    getSpinalChargeTurnMult() {
      if (!this.weapons) return 1.0;
      for (let i = 0; i < this.weapons.length; i++) {
        const sl = this.weapons[i];
        if (sl && sl.charge && sl.def && sl.def.spinalTurnLockMult > 0) {
          return sl.def.spinalTurnLockMult;
        }
      }
      return 1.0;
    }

    /**
     * Continuous Beyblade-spin overload [0..1] for quad-shield warships.
     * Allows legitimate naval turns and ~150° broadside flips cleanly (0.0 penalty);
     * activates only when holding same-direction full rudder past a full turn (>152° or >92% of a 180° flip).
     */
    getSpinOverload() {
      if (!this.hasQuadShields || this.isOrbitalBase) return 0;
      const flipSec = Math.PI / Math.max(0.25, this.def.maxTurnRate || 0.5);
      const yawOver = HB.Math.clamp(((this.continuousYawRad || 0) - 2.65) / 1.45, 0, 1);
      const timeOver = HB.Math.clamp(((this.sustainedSpinTime || 0) - flipSec * 0.92) / 2.2, 0, 1);
      const churnOver = HB.Math.clamp(((this.yawChurnTime || 0) - flipSec * 1.15) / 2.6, 0, 1);
      return Math.max(yawOver, timeOver, churnOver);
    }

    /** Smoothly slew a turret mount toward desiredWorldAngle, strictly clamped inside its firing arc */
    _slewMountToward(slot, desiredWorldAngle, dt) {
      const mount = slot.mount;
      if (slot.def && slot.def.fixedForwardBow) {
        slot.localAimAngle = 0;
        slot.worldAimAngle = this.body.angle;
        slot.aimErrorRad =
          desiredWorldAngle === null
            ? 0
            : Math.abs(HB.Math.angleDelta(this.body.angle, desiredWorldAngle));
        slot.canBearOnCursor = true;
        return;
      }
      if (slot.def && slot.def.vlsOmniLaunch) {
        const desiredLocal =
          desiredWorldAngle === null ? 0 : HB.Math.angleDelta(this.body.angle, desiredWorldAngle);
        slot.localAimAngle = desiredLocal;
        slot.worldAimAngle =
          desiredWorldAngle === null ? this.body.angle : desiredWorldAngle;
        slot.aimErrorRad = 0;
        slot.canBearOnCursor = true;
        return;
      }
      const isFixedPod = Boolean(slot.def && slot.def.fixedPodLaunch);
      if (isFixedPod) {
        const center = (mount && mount.arcCenter) || 0;
        slot.localAimAngle = center;
        slot.worldAimAngle = HB.Math.normalizeAngle(this.body.angle + center);
        if (desiredWorldAngle === null) {
          slot.aimErrorRad = 0;
          slot.canBearOnCursor = true;
        } else {
          const desiredLocal = HB.Math.angleDelta(this.body.angle, desiredWorldAngle);
          const relToCenter = Math.abs(HB.Math.angleDelta(center, desiredLocal));
          const halfArc = mount && mount.kind === 'turret' ? (mount.arcWidth || Math.PI) * 0.5 : 0.74;
          slot.aimErrorRad = relToCenter;
          slot.canBearOnCursor = relToCenter <= halfArc + 0.07;
        }
        return;
      }

      if (!mount || mount.kind !== 'turret') {
        slot.localAimAngle = (mount && mount.arcCenter) || 0;
        slot.worldAimAngle = HB.Math.normalizeAngle(this.body.angle + slot.localAimAngle);
        const err =
          desiredWorldAngle === null
            ? 0
            : Math.abs(HB.Math.angleDelta(slot.worldAimAngle, desiredWorldAngle));
        slot.aimErrorRad = err;
        slot.canBearOnCursor = desiredWorldAngle === null ? true : err <= 0.24;
        return;
      }

      const center = mount.arcCenter || 0;
      const halfArc = (mount.arcWidth || Math.PI) * 0.5;
      const desiredLocal =
        desiredWorldAngle === null ? center : HB.Math.angleDelta(this.body.angle, desiredWorldAngle);

      const relToCenter = HB.Math.angleDelta(center, desiredLocal);
      slot.canBearOnCursor = desiredWorldAngle === null ? true : Math.abs(relToCenter) <= halfArc + 0.002;

      const isFull360 = (mount.arcWidth || Math.PI) >= HB.Math.TWO_PI - 0.02;
      const clampedOffset = isFull360 ? relToCenter : HB.Math.clamp(relToCenter, -halfArc, halfArc);
      const curOffset = HB.Math.angleDelta(center, slot.localAimAngle);
      const weaponTraverseMult = slot.def && slot.def.traverseMult ? slot.def.traverseMult : 1.0;
      const shipTraverseMult = this.def && this.def.turretTraverseMult ? this.def.turretTraverseMult : 1.0;
      const disruptMult = (this.disruptedTimer || 0) > 0 ? 0.65 : 1.0;
      const ecmMult = (this.ecmJammedTimer || 0) > 0 ? 0.58 : 1.0;
      let spinSlewMult = 1.0;
      if (this.hasQuadShields && !this.isOrbitalBase) {
        const yawFrac = HB.Math.clamp(
          Math.abs(this.body.angularVelocity || 0) / Math.max(0.22, this.def.maxTurnRate || 0.5),
          0,
          1
        );
        const spinOverload = this.getSpinOverload();
        const spinLoad = Math.max(yawFrac > 0.55 ? (yawFrac - 0.55) / 0.45 * 0.55 : 0, spinOverload);
        if (spinLoad > 0) {
          spinSlewMult = HB.Math.lerp(1.0, 0.42, spinLoad);
        }
      }
      const maxStep =
        (mount.turnRate || 3.4) * weaponTraverseMult * shipTraverseMult * disruptMult * ecmMult * spinSlewMult * dt;
      const delta = isFull360
        ? HB.Math.angleDelta(curOffset, clampedOffset)
        : clampedOffset - curOffset;
      const nextOffset = curOffset + HB.Math.clamp(delta, -maxStep, maxStep);

      slot.localAimAngle = HB.Math.normalizeAngle(center + nextOffset);
      slot.worldAimAngle = HB.Math.normalizeAngle(this.body.angle + slot.localAimAngle);
      slot.aimErrorRad =
        desiredWorldAngle === null
          ? 0
          : Math.abs(HB.Math.angleDelta(slot.worldAimAngle, desiredWorldAngle));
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
        this.isOrbitalBase ||
        this.isFreighter
      ) {
        return;
      }
      this.overheated = true;
      this.runningHot = false;
      this.overheatStallTimer = this.reactorHot.overheatStallSec || 1.15;
    }

    /** Scale weapon energy cost by reactor specialization (0 EN Kinetics/Ordnance return 0 cleanly) */
    getWeaponEnergyCost(weaponDef, rawCost) {
      if (this.isFreighter) return 0;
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
      const baseMult = (1 / Math.max(rof, 0.25)) * (this.def.weaponCooldownMult || 1.0);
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
      this.pendingCloakEvents.push({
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
      this.pendingCloakEvents.push({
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
            label: 'HIGH SHIELDS (+22% REGEN · -52% SPD)',
            short: 'HI SHIELDS',
            deg: 360,
            halfRad: Math.PI,
            drainMult: 1.0,
            shieldDmgMult: 1.0,
            upkeepMult: 0,
            speedMult: 0.48,
            turnMult: 0.24,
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

    /** Temporarily fry 1 active weapon mount (preferring hit facing / primary-secondary banks) via Capital Ion Disruptor */
    applyCapitalIonMountFry(arcKey, durationSec, effects) {
      if (!this.alive || !durationSec || durationSec <= 0 || !Array.isArray(this.weapons)) return null;
      const candidates = [];
      for (let i = 0; i < this.weapons.length; i++) {
        const sl = this.weapons[i];
        if (!sl || sl.offline || (sl.ionFriedTimer || 0) > 0.2) continue;
        if (sl.controlGroup === 'auto') continue;
        const prio =
          (sl.armorArc === arcKey ? 4 : 0) +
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
            b.emberTimer = 0.11;
            const spreadAng = worldAng + HB.Math.randRange(-0.45, 0.45);
            const ex = this.body.x + Math.cos(spreadAng) * rimR;
            const ey = this.body.y + Math.sin(spreadAng) * rimR;
            effects.spawnParticle({
              x: ex,
              y: ey,
              vx: this.body.vx * 0.55 + Math.cos(spreadAng) * HB.Math.randRange(18, 52),
              vy: this.body.vy * 0.55 + Math.sin(spreadAng) * HB.Math.randRange(18, 52),
              drag: 2.0,
              size: HB.Math.randRange(2.4, 4.4),
              endSize: 0.4,
              life: HB.Math.randRange(0.24, 0.42),
              color: Math.random() < 0.35 ? '#fff7d6' : b.color || '#ff8c3a',
              alpha: 0.88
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
     * Classify a world impact point into one of 4 Cardinal armor arcs:
     * 'front' (±35° = 70°), 'rear' (±35° aft = 70°), 'left' (110°), 'right' (110°).
     */
    classifyArmorArc(worldX, worldY) {
      const impactAngle = Math.atan2(worldY - this.body.y, worldX - this.body.x);
      const rel = HB.Math.angleDelta(this.body.angle, impactAngle);
      const absRel = Math.abs(rel);
      const frontHalf =
        (this.armor && this.armor.frontHalfRad) || 35 * HB.Math.DEG_TO_RAD;
      const rearHalf =
        (this.armor && this.armor.rearHalfRad) || 35 * HB.Math.DEG_TO_RAD;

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
        this.hullBreakSeed || 1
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
      if (this.isOrbitalBase || this.def.shipClass === 'Fighter') return Infinity;
      if (this.def.shipClass === 'Bomber') {
        if (arcKey !== 'left' && arcKey !== 'right') return Infinity;
        return Math.round(this.maxHull * 0.34);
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
        const kickSign = partArc === 'left' ? 1 : partArc === 'right' ? -1 : Math.random() < 0.5 ? -1 : 1;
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
        const kickSign = Math.random() < 0.5 ? -1 : 1;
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

      // Stage 1 (Armor hits 0): immediately shear an unarmed outer armor slab on this side if one exists;
      // otherwise emit an armor-plate shatter burst so every ship/side gets an unmistakable visual breach cue!
      if (armorStripped && this.detachedParts && this.hull > 0) {
        const layout = this.getHullPartLayout();
        const arcList =
          layout && layout.arcParts && Array.isArray(layout.arcParts[arcKey]) && layout.arcParts[arcKey].length > 0
            ? layout.arcParts[arcKey]
            : [arcKey];
        let unarmedKey = null;
        for (let ai = 0; ai < arcList.length; ai++) {
          const pk = arcList[ai];
          if (this.detachedParts[pk] || (this.shatteredParts && this.shatteredParts[pk])) continue;
          if (this._partHasAnyMount(pk)) continue;
          if (this._wouldDecapitateFront(pk)) continue;
          unarmedKey = pk;
          break;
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
                if (this._wouldDecapitateFront(chosenKey)) {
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

      // --- 4-Quadrant Warship Shield Routing (Corvettes, Frigates, Destroyers & Cruisers) ---
      let effHitX = hitX;
      let effHitY = hitY;
      let hellboreEnveloping = false;
      let hellboreQuad = null;
      if (this.hasQuadShields && this.shields) {
        const s = this.shields;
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
            };
          } else {
            const prevSh = curQuad;
            const absorbRatio = prevSh / Math.max(shieldCost, 0.001);
            const damageBlocked = baseDamage * absorbRatio;
            const rawBleed = baseDamage * (1 - absorbRatio) * hullMult;
            const bleedDamage = isContinuous ? rawBleed : Math.max(1, Math.round(rawBleed));

            // Quadrant hits 0 -> SHIELDS DOWN for faction-tuned duration (+1.5s if broken by Particle Lance)
            s[quadKey] = 0;
            const extendSec = weapon && weapon.shieldBreakExtendSec ? weapon.shieldBreakExtendSec : 0;
            s.downTimers[quadKey] = (s.downDuration || 5.0) + extendSec;
            this._syncQuadShieldEnergy();

            let dirInfo = null;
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
            if (bleedDamage > 0) {
              this.hullDrainHoldTimer = Math.max(this.hullDrainHoldTimer || 0, 0.22);
            }
            this.hitFlashTimer = 0.14;
            const killed = this.hull <= 0;
            if (killed) {
              this.alive = false;
              this._clearActiveChannels();
            }

            return {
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
              ionBlocked: false,
              resisted: false,
              shieldEffective: false,
              shieldBreak: true,
              shieldDownHit: true,
              damageBlocked,
              shieldEnergyDrained: prevSh,
              hullDamage: dirInfo ? dirInfo.innerHullDmg : bleedDamage,
              effectiveDamage: dirInfo ? dirInfo.armorAbsorbed + dirInfo.innerHullDmg : bleedDamage,
              hullMultiplier: hullMult,
              killed,
              x: effHitX,
              y: effHitY
            };
          }
        } else if (baseDamage > 0 && !hitInfo.isBurnTick && (!isContinuous || baseDamage >= 0.35)) {
          // Option 3: Taking fire on an already SHIELDS DOWN facing resets its reboot timer!
          // Forces defender to shift to HIGH ENGINES / rotate a fresh shield quadrant instead of camping.
          s.downTimers[quadKey] = Math.max(s.downTimers[quadKey] || 0, s.downDuration || 5.5);
          s.hitTimers[quadKey] = 0;
        }
      } else if (this.def.hasShield !== false && arc === 'FRONT' && this.shieldActive && this.energy > 0) {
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
          const absorbRatio = prevEnergy / Math.max(energyCost, 0.001);
          const damageBlocked = baseDamage * absorbRatio;
          const rawBleed = baseDamage * (1 - absorbRatio) * hullMult;
          const bleedDamage = isContinuous ? rawBleed : Math.max(1, Math.round(rawBleed));

          this.energy = 0;
          this.shieldActive = false;
          const extendSec = weapon && weapon.shieldBreakExtendSec ? weapon.shieldBreakExtendSec : 0;
          this.shieldRebootTimer = 5.0 + extendSec;

          const minHullFloor =
            this.isCaptureTarget && this.captureState !== 'captured'
              ? Math.max(25, this.captureSuppressHull || Math.round(this.maxHull * 0.22))
              : 0;
          this.hull = Math.max(minHullFloor, this.hull - bleedDamage);
          if (bleedDamage > 0) {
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
            ionBlocked: false,
            resisted,
            shieldEffective: false,
            shieldBreak: true,
            shieldDownHit: true,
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

        // Heavy armored Bombers can lose a battered swept wing mid-flight; Fighters break up directly on death
        if (
          this.def.shipClass === 'Bomber' &&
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
              this.hull <= this.maxHull * 0.58 &&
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

    _kickSlotRecoil(slot, weaponDef, fireAngle, camera) {
      if (!slot || !weaponDef) return;
      const isRapid = weaponDef.category === 'ballistic' || weaponDef.category === 'rotary';
      const isHeavy =
        weaponDef.id === 'railgun' ||
        weaponDef.id === 'mass_driver' ||
        weaponDef.id === 'twin_cannon' ||
        weaponDef.id === 'airburst_howitzer' ||
        weaponDef.id === 'particle_lance' ||
        weaponDef.id === 'heavy_lance' ||
        weaponDef.id === 'plasma_mortar' ||
        weaponDef.id === 'siege_torpedo' ||
        weaponDef.id === 'photon_torpedo' ||
        weaponDef.id === 'shield_disruptor' ||
        weaponDef.id === 'breacher_pod' ||
        weaponDef.mountSize === 'large' ||
        weaponDef.category === 'kinetic' ||
        weaponDef.category === 'flak';
      const kick = isHeavy ? 1.0 : isRapid ? 0.56 : 0.82;
      slot.barrelRecoil = Math.max(slot.barrelRecoil || 0, kick);
      const heatStep = isRapid ? 0.14 : isHeavy ? 0.42 : 0.24;
      slot.barrelHeat = Math.min(1, (slot.barrelHeat || 0) + heatStep);
      slot.muzzleGlowTimer = Math.max(slot.muzzleGlowTimer || 0, isHeavy ? 0.30 : isRapid ? 0.12 : 0.18);
      slot.muzzleGlowColor = weaponDef.color || '#38bdf8';
    }

    /** Spawn projectile(s) from the slot's exact barrel muzzle tip & live worldAimAngle */
    _spawnWeaponShot(slot, projectiles, effects, audio, camera, targetShip, shotIndex) {
      const weaponDef = slot.def;
      if (HB.activeTelemetry && this.isPlayer && (!shotIndex || shotIndex === 0)) {
        HB.activeTelemetry.recordShot(this, slot, weaponDef);
      }
      const idx = shotIndex !== undefined ? shotIndex : (slot._barrelToggle || 0);
      slot._barrelToggle = ((slot._barrelToggle || 0) + 1) % 2;
      const worldPos = this.getMountMuzzleWorldPos(slot, idx);

      if (this.def.shipClass === 'Fighter' && this.def.hardpoints && this.def.hardpoints.length > 0) {
        this.hardpointCursor = (this.hardpointCursor + 1) % this.def.hardpoints.length;
      }

      const baseAngle = slot.worldAimAngle;
      const sideSignForMount = slot.mount && slot.mount.y < 0 ? -1 : 1;
      const isPD = slot.controlGroup === 'auto';
      const isHeavyTier =
        weaponDef.mountSize !== 'small' &&
        Boolean(
          weaponDef.id === 'railgun' ||
            weaponDef.id === 'mass_driver' ||
            weaponDef.id === 'twin_cannon' ||
            weaponDef.id === 'airburst_howitzer' ||
            weaponDef.id === 'siege_torpedo' ||
            weaponDef.id === 'photon_torpedo' ||
            weaponDef.id === 'rocket_salvo' ||
            weaponDef.id === 'plasma_mortar' ||
            weaponDef.id === 'mlrs_barrage' ||
            weaponDef.id === 'flanker_missiles' ||
            weaponDef.id === 'shield_disruptor' ||
            weaponDef.id === 'breacher_pod' ||
            weaponDef.mountSize === 'large' ||
            weaponDef.isIon ||
            slot.controlGroup === 'primary'
        );

      // Simultaneous multi-pellet scatter burst (Shrapnel Cone & Flechette Cannon)
      if (weaponDef.pelletCount && weaponDef.pelletCount > 1) {
        const count = weaponDef.pelletCount;
        const coneHalf = weaponDef.coneSpreadHalfAngle || 19 * HB.Math.DEG_TO_RAD;
        const jitter = weaponDef.pelletSpeedJitter || 0;

        for (let pIdx = 0; pIdx < count; pIdx++) {
          const frac = count > 1 ? (pIdx / (count - 1)) * 2 - 1 : 0;
          const pelletSpread =
            frac * coneHalf + HB.Math.randRange(-weaponDef.spreadRad, weaponDef.spreadRad);
          const pelletAngle = baseAngle + pelletSpread;
          const speedOverride =
            weaponDef.projectileSpeed + (jitter > 0 ? HB.Math.randRange(-jitter, jitter) : 0);

          const pellet = new HB.Projectile({
            owner: this,
            team: this.team,
            weapon: weaponDef,
            target: null,
            x: worldPos.x,
            y: worldPos.y,
            angle: pelletAngle,
            speedOverride,
            inheritVx: this.body.vx * weaponDef.inheritVelocityFactor,
            inheritVy: this.body.vy * weaponDef.inheritVelocityFactor
          });
          projectiles.push(pellet);
        }

        if (weaponDef.recoilImpulse > 0) {
          this.body.applyImpulse(
            -Math.cos(baseAngle) * weaponDef.recoilImpulse,
            -Math.sin(baseAngle) * weaponDef.recoilImpulse
          );
          const hullMult =
            this.def.shipClass === 'Cruiser'
              ? 0.14
              : this.def.shipClass === 'Frigate'
                ? 0.25
                : this.def.shipClass === 'Corvette'
                  ? 0.4
                  : 1.0;
          this.recoilVisual = Math.min(1, Math.max(this.recoilVisual || 0, 0.72 * hullMult));
        }
        this._kickSlotRecoil(slot, weaponDef, baseAngle, camera);

        if (effects) {
          if (typeof effects.spawnShrapnelMuzzle === 'function') {
            effects.spawnShrapnelMuzzle(worldPos.x, worldPos.y, baseAngle, coneHalf);
          } else {
            effects.spawnMuzzleFlash(
              worldPos.x,
              worldPos.y,
              baseAngle,
              weaponDef.color,
              weaponDef.muzzleFlashSize,
              { isPD }
            );
          }
        }

        if (audio) {
          audio.playWeaponFire(weaponDef, this.def.scale, worldPos.x, worldPos.y, camera, undefined, Boolean(this.isPlayer));
        }
        return;
      }

      let effSpread = weaponDef.spreadRad || 0;
      if (weaponDef.fireMode === 'rotary') {
        const minSp = weaponDef.minSpreadRad !== undefined ? weaponDef.minSpreadRad : effSpread * 0.45;
        effSpread = HB.Math.lerp(minSp, effSpread, HB.Math.clamp(slot.spoolLevel || 0, 0, 1));
      }
      if ((this.ecmJammedTimer || 0) > 0) {
        effSpread += 0.11;
      }
      if (this.hasQuadShields && !this.isOrbitalBase) {
        const yawFrac = HB.Math.clamp(
          Math.abs(this.body.angularVelocity || 0) / Math.max(0.22, this.def.maxTurnRate || 0.5),
          0,
          1
        );
        const spinOverload = this.getSpinOverload();
        const isBroad = slot.mount && slot.mount.mountStyle === 'broadside_heavy';
        const isSecOrSteady =
          slot.controlGroup === 'steady' || slot.controlGroup === 'secondary_bank';
        if (yawFrac > 0.55) {
          const turnT = (yawFrac - 0.55) / 0.45;
          effSpread += turnT * (isBroad ? 0.08 : isSecOrSteady ? 0.07 : 0.03);
        }
        if (spinOverload > 0) {
          effSpread += spinOverload * (isBroad ? 0.52 : isSecOrSteady ? 0.48 : 0.30);
        }
      }

      let spread = HB.Math.randRange(-effSpread, effSpread);
      if (slot.controlGroup === 'auto' && slot.autoAimJitter > 0 && !(weaponDef.homingTurnRate > 0)) {
        spread += HB.Math.randRange(-slot.autoAimJitter, slot.autoAimJitter);
      }
      let launchBaseAngle = baseAngle;
      if (weaponDef.isMacrossSwarm) {
        // 360° all-aspect Capital Pincer Cruise: dorsal VLS launches twin layered port/starboard pincer curtains toward target bearing (or cursor if unlocked)
        if (targetShip && targetShip.alive) {
          const tx = targetShip.body ? targetShip.body.x : targetShip.x;
          const ty = targetShip.body ? targetShip.body.y : targetShip.y;
          launchBaseAngle = Math.atan2(ty - worldPos.y, tx - worldPos.x);
        }
        const side = idx % 2 === 0 ? -1 : 1;
        const wave = (Math.floor(idx / 2) % 16) / 15; // 0..1 inner -> outer curtain
        spread = side * (0.40 + wave * 0.96) + HB.Math.randRange(-0.06, 0.06);
      } else if (weaponDef.launchFanAngles && weaponDef.launchFanAngles.length > 0) {
        spread += weaponDef.launchFanAngles[idx % weaponDef.launchFanAngles.length];
      } else if ((weaponDef.category === 'mlrs' || weaponDef.launchFanHalfRad > 0) && (weaponDef.burstCount || 1) > 1) {
        // Fan MLRS / Assault Rockets / Pincer Cruise Missiles cleanly out of the pod in an alternating outward wave
        const count = weaponDef.burstCount || 8;
        const halfIdx = Math.floor(idx / 2);
        const halfSpan = Math.max(1, Math.ceil(count / 2) - 1);
        const mag = 0.25 + 0.75 * (halfIdx / halfSpan);
        const side = idx % 2 === 0 ? -1 : 1;
        spread += side * mag * (weaponDef.launchFanHalfRad || 0.34);
      } else if (weaponDef.launchSpreadBias) {
        const sideSign = (idx % 2 === 0 ? -1 : 1) * (sideSignForMount < 0 ? 1 : -1);
        spread += sideSign * weaponDef.launchSpreadBias;
      }
      const fireAngle = launchBaseAngle + spread;

      // Airburst Howitzer & Secondary Bank Flak Curtain timed fuse: detonates at cursor/lock distance
      const rangeMult =
        slot.controlGroup === 'secondary_bank'
          ? (this.def && this.def.secondaryRangeMult) || 1.0
          : (this.def && this.def.primaryRangeMult) || 1.0;
      const effMaxRange = Math.round((weaponDef.range || 680) * rangeMult);
      let maxRangeOverride = rangeMult !== 1.0 ? effMaxRange : undefined;
      if (weaponDef.cursorDetonate || (weaponDef.airburstFlak && slot.controlGroup === 'secondary_bank')) {
        let aimDist =
          typeof slot._flakAimDist === 'number' && isFinite(slot._flakAimDist)
            ? slot._flakAimDist
            : effMaxRange * 0.75;
        if (!(typeof slot._flakAimDist === 'number' && isFinite(slot._flakAimDist))) {
          const ax = typeof slot._secAimX === 'number' ? slot._secAimX : this.controls.aimWorldX;
          const ay = typeof slot._secAimY === 'number' ? slot._secAimY : this.controls.aimWorldY;
          if (typeof ax === 'number' && typeof ay === 'number' && isFinite(ax) && isFinite(ay)) {
            aimDist = HB.Math.dist(worldPos.x, worldPos.y, ax, ay);
          } else if (targetShip && targetShip.alive) {
            const tx = targetShip.body ? targetShip.body.x : targetShip.x;
            const ty = targetShip.body ? targetShip.body.y : targetShip.y;
            aimDist = HB.Math.dist(worldPos.x, worldPos.y, tx, ty);
          }
        }
        const minDet = Math.round((weaponDef.minDetonateRange || 160) * rangeMult);
        maxRangeOverride = HB.Math.clamp(aimDist, Math.max(85, minDet), effMaxRange);
      }

      // Pincer Cruise Missiles & Capital Missile Storm: crisp symmetric twin-wing pincer alternation (left/right)
      // with layered outward sweep angles, durations & lateral cell spacing so the pincer curtains read cleanly!
      const doglegSign = idx % 2 === 0 ? -1 : 1;
      let doglegAngleOverride;
      let doglegDurationOverride;
      let spawnLatOffset = 0;
      if (weaponDef.doglegDuration > 0 && (weaponDef.burstCount || 1) >= 4) {
        const pairCount = Math.max(1, Math.ceil((weaponDef.burstCount || 10) / 2) - 1);
        const pairFrac = Math.min(1, Math.floor(idx / 2) / pairCount); // 0..1 inner -> outer wing
        const baseAng = weaponDef.doglegAngleRad || 0.86;
        const baseDur = weaponDef.doglegDuration || 0.44;
        doglegAngleOverride = baseAng * (0.72 + pairFrac * 0.48);
        doglegDurationOverride = baseDur * (0.78 + pairFrac * 0.40);
        spawnLatOffset = weaponDef.isMacrossSwarm ? 0 : doglegSign * (7 + pairFrac * 11);
      }

      let homingTarget = weaponDef.homingTurnRate > 0 ? targetShip : null;
      if (weaponDef.isInterceptor && Array.isArray(slot._interceptorTargets) && slot._interceptorTargets.length > 0) {
        homingTarget = slot._interceptorTargets[idx % slot._interceptorTargets.length];
      }

      const isCruiserVsFighter =
        this.def &&
        this.def.shipClass === 'Cruiser' &&
        ((homingTarget && homingTarget.def && homingTarget.def.shipClass === 'Fighter') ||
          (targetShip && targetShip.def && targetShip.def.shipClass === 'Fighter'));
      let finalFireAngle = fireAngle;
      if (isCruiserVsFighter && slot.controlGroup !== 'secondary_bank') {
        finalFireAngle += HB.Math.randRange(-0.16, 0.16);
      }

      const projWeapon =
        this.def && this.def.shipClass === 'Cruiser' && slot.controlGroup === 'secondary_bank'
          ? Object.assign({}, weaponDef, {
              projectileRadius: (weaponDef.projectileRadius || 6) * 1.85,
              projectileLength: (weaponDef.projectileLength || 18) * 1.85,
              splashRadius: weaponDef.splashRadius ? Math.round(weaponDef.splashRadius * 1.45) : 0
            })
          : weaponDef;

      const latPerpX = -Math.sin(finalFireAngle) * spawnLatOffset;
      const latPerpY = Math.cos(finalFireAngle) * spawnLatOffset;
      const proj = new HB.Projectile({
        owner: this,
        team: this.team,
        weapon: projWeapon,
        target: homingTarget,
        x: worldPos.x + latPerpX,
        y: worldPos.y + latPerpY,
        angle: finalFireAngle,
        maxRangeOverride,
        doglegSign,
        doglegAngleOverride,
        doglegDurationOverride,
        inheritVx: this.body.vx * weaponDef.inheritVelocityFactor,
        inheritVy: this.body.vy * weaponDef.inheritVelocityFactor,
        swirlPhase: idx * 1.65 + HB.Math.randRange(-0.25, 0.25),
        swirlSign: idx % 2 === 0 ? 1 : -1
      });
      if (this.def && this.def.antiFighterHitBonus > 0) {
        proj.antiFighterHitBonus = this.def.antiFighterHitBonus;
      }
      if (
        this.def &&
        this.def.shipClass === 'Cruiser' &&
        weaponDef.isInterceptor &&
        homingTarget &&
        homingTarget.def &&
        homingTarget.def.shipClass === 'Fighter'
      ) {
        // Heavy Cruiser pods track torpedoes/bombers cleanly, but agile gnats often juke their wider turn arc
        proj.homingTurnRate = (proj.homingTurnRate || weaponDef.homingTurnRate || 4.0) * 0.34;
      }
      if ((this.cloakAmbushTimer || 0) > 0 && slot.controlGroup === 'primary') {
        proj.damage *= 1.4;
        if (proj.interceptHp > 0) {
          proj.interceptHp *= 2.2;
          proj.vx *= 1.25;
          proj.vy *= 1.25;
        }
        proj.isAmbushShot = true;
      }
      projectiles.push(proj);

      const hullRecoilMult =
        this.def.shipClass === 'Cruiser'
          ? 0.14
          : this.def.shipClass === 'Frigate'
            ? 0.22
            : this.def.shipClass === 'Corvette'
              ? 0.38
              : 1.0;
      if (weaponDef.recoilImpulse > 0) {
        this.body.applyImpulse(
          -Math.cos(fireAngle) * weaponDef.recoilImpulse,
          -Math.sin(fireAngle) * weaponDef.recoilImpulse
        );
        const kick = HB.Math.clamp(weaponDef.recoilImpulse / 1400, 0.24, 1.0) * hullRecoilMult;
        this.recoilVisual = Math.min(1, Math.max(this.recoilVisual || 0, kick));
      } else {
        this.recoilVisual = Math.min(1, Math.max(this.recoilVisual || 0, 0.18 * hullRecoilMult));
      }
      this._kickSlotRecoil(slot, weaponDef, fireAngle, camera);

      if (effects) {
        const visScale =
          typeof HB.getWeaponVisualScale === 'function' ? HB.getWeaponVisualScale(this, weaponDef) : 1.0;
        if (
          typeof effects.spawnHeavyMuzzle === 'function' &&
          !weaponDef.isMacrossSwarm &&
          weaponDef.mountSize !== 'small' &&
          (weaponDef.id === 'railgun' ||
            weaponDef.id === 'mass_driver' ||
            weaponDef.id === 'twin_cannon' ||
            weaponDef.id === 'airburst_howitzer' ||
            weaponDef.id === 'siege_torpedo' ||
            weaponDef.id === 'photon_torpedo' ||
            weaponDef.id === 'rocket_salvo' ||
            weaponDef.id === 'plasma_mortar' ||
            weaponDef.id === 'plasma_bolt' ||
            weaponDef.id === 'plasma_jet' ||
            weaponDef.id === 'plasma_battery' ||
            weaponDef.id === 'mlrs_barrage' ||
            weaponDef.id === 'flanker_missiles' ||
            weaponDef.id === 'shield_disruptor' ||
            weaponDef.id === 'breacher_pod' ||
            weaponDef.mountSize === 'large' ||
            weaponDef.isIon)
        ) {
          effects.spawnHeavyMuzzle(
            worldPos.x,
            worldPos.y,
            fireAngle,
            weaponDef,
            this.body.vx,
            this.body.vy,
            visScale
          );
        } else if (weaponDef.category === 'rotary' && typeof effects.spawnRotaryMuzzle === 'function') {
          effects.spawnRotaryMuzzle(
            worldPos.x,
            worldPos.y,
            fireAngle,
            this.body.vx,
            this.body.vy,
            sideSignForMount,
            slot.spoolLevel || 0
          );
        } else if (
          (weaponDef.category === 'ballistic' || weaponDef.category === 'rotary') &&
          typeof effects.spawnBallisticMuzzle === 'function'
        ) {
          effects.spawnBallisticMuzzle(
            worldPos.x,
            worldPos.y,
            fireAngle,
            this.body.vx,
            this.body.vy,
            sideSignForMount,
            isPD
          );
        } else {
          effects.spawnMuzzleFlash(
            worldPos.x,
            worldPos.y,
            fireAngle,
            weaponDef.color,
            (weaponDef.muzzleFlashSize || 10) * Math.min(visScale, 2.2),
            { isPD, steady: slot.controlGroup === 'steady', heavy: isHeavyTier && !isPD }
          );
        }
      }

      if (audio && (!weaponDef.isMacrossSwarm || idx % 4 === 0)) {
        audio.playWeaponFire(
          weaponDef,
          this.def.scale,
          worldPos.x,
          worldPos.y,
          camera,
          weaponDef.fireMode === 'rotary' ? slot.spoolLevel || 0 : undefined,
          Boolean(this.isPlayer)
        );
      }
    }

    /**
     * Deploy floating proximity mines (Drift Mine or aimed 2-mine Mine Launcher) enforcing per-ship active cap.
     */
    _spawnDriftMine(slot, projectiles, effects, audio, camera) {
      const weaponDef = slot.def;
      const maxMines = weaponDef.maxActiveMines || 3;
      const count = weaponDef.burstCount || 1;
      const ownedMines = [];
      for (let i = 0; i < projectiles.length; i++) {
        const p = projectiles[i];
        if (p.alive && p.isMine && p.owner === this) {
          ownedMines.push(p);
        }
      }

      while (ownedMines.length + count > maxMines && ownedMines.length > 0) {
        const oldest = ownedMines.shift();
        oldest.alive = false;
        oldest.fizzled = true;
        if (effects && typeof effects.spawnMineFizzle === 'function') {
          effects.spawnMineFizzle(oldest.x, oldest.y);
        }
      }

      let lastWorldPos = null;
      let lastAngle = slot.worldAimAngle;
      for (let mIdx = 0; mIdx < count; mIdx++) {
        let worldPos;
        let deployAngle;
        const fanOffset = count > 1 ? (mIdx - (count - 1) * 0.5) * 0.28 : 0;
        if (this.def.shipClass === 'Fighter' && !weaponDef.lobbedMine) {
          this.mineDeploySide = -(this.mineDeploySide || 1);
          const side = this.mineDeploySide;
          worldPos = HB.Math.localToWorld(
            this.body.x,
            this.body.y,
            this.body.angle,
            -22 * this.def.scale,
            side * 13 * this.def.scale
          );
          deployAngle =
            this.body.angle +
            Math.PI +
            side * 0.42 +
            fanOffset +
            HB.Math.randRange(-weaponDef.spreadRad, weaponDef.spreadRad);
        } else {
          worldPos = this.getMountMuzzleWorldPos(slot, mIdx);
          deployAngle =
            slot.worldAimAngle + fanOffset + HB.Math.randRange(-weaponDef.spreadRad, weaponDef.spreadRad);
        }

        const mine = new HB.Projectile({
          owner: this,
          team: this.team,
          weapon: weaponDef,
          target: null,
          x: worldPos.x,
          y: worldPos.y,
          angle: deployAngle,
          inheritVx: this.body.vx * weaponDef.inheritVelocityFactor,
          inheritVy: this.body.vy * weaponDef.inheritVelocityFactor
        });
        projectiles.push(mine);
        lastWorldPos = worldPos;
        lastAngle = deployAngle;
      }

      if (weaponDef.recoilImpulse > 0) {
        this.body.applyImpulse(
          -Math.cos(lastAngle) * weaponDef.recoilImpulse,
          -Math.sin(lastAngle) * weaponDef.recoilImpulse
        );
      }
      this._kickSlotRecoil(slot, weaponDef, lastAngle, camera);

      if (effects && lastWorldPos) {
        effects.spawnMuzzleFlash(
          lastWorldPos.x,
          lastWorldPos.y,
          lastAngle,
          weaponDef.color,
          weaponDef.muzzleFlashSize
        );
      }

      if (audio && lastWorldPos) {
        audio.playWeaponFire(weaponDef, this.def.scale, lastWorldPos.x, lastWorldPos.y, camera, undefined, Boolean(this.isPlayer));
      }
    }

    /** Manage Channeled / Cutting Beam slot state (0 EN; ramps up while held on target, decays slowly over beamDecaySec) */
    _updateBeamSlot(slot, wantsFire, dt) {
      const w = slot.def;
      const maxDur = Math.max(0.8, w.beamMaxDuration || 6.5);
      const coolPerSec = (w.beamCoolRate || 1.35) / maxDur;
      const rampUpSec = Math.max(0.4, w.beamRampUpSec || 3.0);
      const decaySec = Math.max(0.4, w.beamDecaySec || 2.0);

      if (wantsFire && !slot.charge && !slot.beamOverheated) {
        if (!slot.beamActive && slot.cooldownTimer <= 0 && (slot.beamHeat || 0) < 0.92) {
          slot.beamActive = true;
          slot.beamCalloutTimer = 0;
          slot.beamCalloutDamage = 0;
        }

        if (slot.beamActive) {
          slot.beamHeat = Math.min(1, (slot.beamHeat || 0) + dt / maxDur);
          slot.beamRamp = Math.min(1, (slot.beamRamp || 0) + dt / rampUpSec);
          if (slot.beamHeat >= 1) {
            slot.beamActive = false;
            slot.beamData = null;
            slot.beamOverheated = true;
            slot.cooldownTimer = (w.cooldown || 0.25) * this.getWeaponCooldownMult();
          } else if (w.recoilForce > 0) {
            this.body.applyForce(
              -Math.cos(slot.worldAimAngle) * w.recoilForce,
              -Math.sin(slot.worldAimAngle) * w.recoilForce
            );
          }
        }
      } else {
        if (slot.beamActive) {
          slot.beamActive = false;
          slot.beamData = null;
          slot.cooldownTimer = (w.cooldown || 0.25) * this.getWeaponCooldownMult();
        }
        if ((slot.beamRamp || 0) > 0) {
          slot.beamRamp = Math.max(0, (slot.beamRamp || 0) - dt / decaySec);
        }
        if ((slot.beamHeat || 0) > 0) {
          slot.beamHeat = Math.max(0, (slot.beamHeat || 0) - coolPerSec * dt);
          if (slot.beamOverheated && slot.beamHeat <= 0.12) {
            slot.beamOverheated = false;
          }
        }
      }
    }

    /** Manage hold-to-fire MK-II Ion Beam (tether) slot state (0 EN self-contained 2.8s heat/cool cycle) */
    _updateTetherSlot(slot, wantsFire, dt) {
      const w = slot.def;
      const maxDur = Math.max(0.8, w.beamMaxDuration || 2.8);
      const coolPerSec = (w.beamCoolRate || 1.25) / maxDur;

      if (wantsFire && !slot.charge && !slot.beamOverheated) {
        if (!slot.tetherActive && slot.cooldownTimer <= 0 && (slot.beamHeat || 0) < 0.92) {
          slot.tetherActive = true;
          slot.tetherTarget = null;
          slot.tetherCalloutTimer = 0;
          slot.tetherCalloutDamage = 0;
        }

        if (slot.tetherActive) {
          slot.beamHeat = Math.min(1, (slot.beamHeat || 0) + dt / maxDur);
          if (slot.beamHeat >= 1) {
            slot.tetherActive = false;
            slot.tetherTarget = null;
            slot.tetherData = null;
            slot.beamOverheated = true;
            slot.cooldownTimer = (w.cooldown || 0.30) * this.getWeaponCooldownMult();
          }
        }
      } else {
        if (slot.tetherActive) {
          slot.tetherActive = false;
          slot.tetherTarget = null;
          slot.tetherData = null;
          slot.cooldownTimer = (w.cooldown || 0.30) * this.getWeaponCooldownMult();
        }
        if ((slot.beamHeat || 0) > 0) {
          slot.beamHeat = Math.max(0, (slot.beamHeat || 0) - coolPerSec * dt);
          if (slot.beamOverheated && slot.beamHeat <= 0.12) {
            slot.beamOverheated = false;
          }
        }
      }
    }

    /** Decrement magazine ammo for burst-clip weapons (Ballistic, Flak, Rotary) and start salvo reload when empty */
    _consumeSlotAmmo(slot) {
      const w = slot && slot.def;
      if (!w || !(w.magSize > 0)) return;
      if (slot.magAmmo === undefined || slot.magAmmo <= 0) {
        slot.magAmmo = w.magSize;
      }
      slot.magAmmo = Math.max(0, slot.magAmmo - 1);
      if (slot.magAmmo <= 0) {
        slot.reloadTimer = (w.reloadTime || 1.6) * this.getWeaponCooldownMult();
        slot.spoolLevel = 0;
      }
    }

    /** Manage hold-to-spool MK-II Heavy Rotary Cannon (0.24s -> 0.072s over 0.65s; decays over 0.7s; 0 EN burst magazine) */
    _updateRotarySlot(slot, wantsFire, dt, projectiles, effects, audio, camera, targetShip) {
      const w = slot.def;
      const upTime = Math.max(0.05, w.spoolUpTime || 0.65);
      const decayTime = Math.max(0.05, w.spoolDecayTime || 0.7);
      const baseCd = w.cooldown || 0.24;
      const minCd = w.minCooldown || 0.072;
      slot.rotarySpinSoundTimer = Math.max(0, (slot.rotarySpinSoundTimer || 0) - dt);
      const reloading = (slot.reloadTimer || 0) > 0;

      if (wantsFire && !slot.charge && !reloading) {
        const prevSpool = slot.spoolLevel || 0;
        slot.spoolLevel = Math.min(1, prevSpool + dt / upTime);

        if (
          prevSpool < 0.06 &&
          slot.rotarySpinSoundTimer <= 0 &&
          audio &&
          typeof audio.playRotarySpinUp === 'function'
        ) {
          const pos = this.getMountWorldPos(slot);
          audio.playRotarySpinUp(this.def.scale, pos.x, pos.y, camera);
          slot.rotarySpinSoundTimer = 0.55;
        }

        if (slot.cooldownTimer <= 0) {
          const curCd = HB.Math.lerp(baseCd, minCd, slot.spoolLevel) * this.getWeaponCooldownMult();
          slot.cooldownTimer = curCd;
          this._spawnWeaponShot(slot, projectiles, effects, audio, camera, targetShip, 0);
          this._consumeSlotAmmo(slot);
        }
      } else {
        slot.spoolLevel = Math.max(0, (slot.spoolLevel || 0) - dt / decayTime);
      }
    }

    /** Fire a specific weapon slot (all weapons cost 0 Reactor EN) */
    tryFireSlot(slotIndex, projectiles, effects, audio, camera, targetShip) {
      const slot = this.weapons[slotIndex];
      if (!slot || slot.charge || slot.offline || (slot.ionFriedTimer || 0) > 0 || (slot.reloadTimer || 0) > 0) return false;

      const weaponDef = slot.def;
      const cdMult = this.getWeaponCooldownMult();

      if (weaponDef.fireMode === 'beam') {
        if (slot.beamOverheated) return false;
        if (!slot.beamActive) {
          if (slot.cooldownTimer > 0 || (slot.beamHeat || 0) >= 0.92) return false;
          slot.beamActive = true;
          slot.beamCalloutTimer = 0;
          slot.beamCalloutDamage = 0;
          return true;
        }
        return true;
      }

      if (weaponDef.fireMode === 'tether') {
        if (slot.beamOverheated) return false;
        if (!slot.tetherActive) {
          if (slot.cooldownTimer > 0 || (slot.beamHeat || 0) >= 0.92) return false;
          slot.tetherActive = true;
          slot.tetherTarget = null;
          slot.tetherCalloutTimer = 0;
          slot.tetherCalloutDamage = 0;
          return true;
        }
        return true;
      }

      if (slot.cooldownTimer > 0) return false;
      const shotCost = this.getWeaponEnergyCost(weaponDef, weaponDef.energyCost);
      if (shotCost > 0 && !this.consumeEnergy(shotCost)) {
        return false;
      }

      if (weaponDef.fireMode === 'rotary') {
        const curCd =
          HB.Math.lerp(
            weaponDef.cooldown || 0.26,
            weaponDef.minCooldown || 0.075,
            HB.Math.clamp(slot.spoolLevel || 0, 0, 1)
          ) * cdMult;
        slot.cooldownTimer = curCd;
        this._spawnWeaponShot(slot, projectiles, effects, audio, camera, targetShip, 0);
        this._consumeSlotAmmo(slot);
        return true;
      }

      if (weaponDef.fireMode === 'arc') {
        slot.cooldownTimer = weaponDef.cooldown * cdMult;
        if (HB.activeTelemetry && this.isPlayer) HB.activeTelemetry.recordShot(this, slot, weaponDef);
        if (weaponDef.recoilImpulse > 0) {
          this.body.applyImpulse(
            -Math.cos(slot.worldAimAngle) * weaponDef.recoilImpulse,
            -Math.sin(slot.worldAimAngle) * weaponDef.recoilImpulse
          );
        }
        this._kickSlotRecoil(slot, weaponDef, slot.worldAimAngle, camera);
        this.pendingArcDischarges.push({
          slot,
          slotIndex,
          weaponDef,
          targetShip
        });
        return true;
      }

      if (weaponDef.fireMode === 'cone') {
        slot.cooldownTimer = weaponDef.cooldown * cdMult;
        if (HB.activeTelemetry && this.isPlayer) HB.activeTelemetry.recordShot(this, slot, weaponDef);
        if (weaponDef.recoilImpulse > 0) {
          this.body.applyImpulse(
            -Math.cos(slot.worldAimAngle) * weaponDef.recoilImpulse,
            -Math.sin(slot.worldAimAngle) * weaponDef.recoilImpulse
          );
        }
        this._kickSlotRecoil(slot, weaponDef, slot.worldAimAngle, camera);
        this.pendingConeDischarges.push({
          slot,
          slotIndex,
          weaponDef,
          targetShip
        });
        return true;
      }

      if (weaponDef.fireMode === 'cloak' || weaponDef.isCloak) {
        if (this.cloaked) {
          this.breakCloak('MANUAL', effects, audio, camera);
          return true;
        }
        if (slot.cooldownTimer > 0) return false;
        return this.engageCloak(slot, effects, audio, camera);
      }

      if (this.cloaked) {
        this.breakCloak('AMBUSH', effects, audio, camera);
      }

      if (weaponDef.fireMode === 'decoy' || weaponDef.isDecoy) {
        slot.cooldownTimer = weaponDef.cooldown * cdMult;
        if (HB.activeTelemetry && this.isPlayer) HB.activeTelemetry.recordShot(this, slot, weaponDef);
        this.pendingDecoyLaunches.push({
          slot,
          slotIndex,
          weaponDef,
          targetShip
        });
        return true;
      }

      if (weaponDef.fireMode === 'capital_ion' || weaponDef.isCapitalIon) {
        slot.cooldownTimer = weaponDef.cooldown * cdMult;
        if (HB.activeTelemetry && this.isPlayer) HB.activeTelemetry.recordShot(this, slot, weaponDef);
        if (weaponDef.recoilImpulse > 0) {
          this.body.applyImpulse(
            -Math.cos(slot.worldAimAngle) * weaponDef.recoilImpulse,
            -Math.sin(slot.worldAimAngle) * weaponDef.recoilImpulse
          );
        }
        this._kickSlotRecoil(slot, weaponDef, slot.worldAimAngle, camera);
        this.pendingCapitalIonDischarges.push({
          slot,
          slotIndex,
          weaponDef,
          targetShip
        });
        return true;
      }

      if (weaponDef.fireMode === 'tractor' || weaponDef.isTractor) {
        slot.cooldownTimer = weaponDef.cooldown * cdMult;
        if (HB.activeTelemetry && this.isPlayer) HB.activeTelemetry.recordShot(this, slot, weaponDef);
        this.pendingTractorLocks.push({
          slot,
          slotIndex,
          weaponDef,
          targetShip
        });
        return true;
      }

      if (weaponDef.fireMode === 'ppd' || weaponDef.isPpd) {
        slot.cooldownTimer = weaponDef.cooldown * cdMult;
        if (HB.activeTelemetry && this.isPlayer) HB.activeTelemetry.recordShot(this, slot, weaponDef);
        this.pendingPpdLocks.push({
          slot,
          slotIndex,
          weaponDef,
          targetShip
        });
        return true;
      }

      if (weaponDef.fireMode === 'ecm' || weaponDef.isEcm) {
        slot.cooldownTimer = weaponDef.cooldown * cdMult;
        if (HB.activeTelemetry && this.isPlayer) HB.activeTelemetry.recordShot(this, slot, weaponDef);
        this.ecmPulseAnimTimer = 0.85;
        this.pendingEcmDischarges.push({
          slot,
          slotIndex,
          weaponDef,
          targetShip
        });
        return true;
      }

      if (weaponDef.fireMode === 'mine' || weaponDef.isMine) {
        slot.cooldownTimer = weaponDef.cooldown * cdMult;
        if (HB.activeTelemetry && this.isPlayer) HB.activeTelemetry.recordShot(this, slot, weaponDef);
        this._spawnDriftMine(slot, projectiles, effects, audio, camera);
        return true;
      }

      // Per-slot charged telegraph weapon (Railgun, Particle Lance & Spinal Siege Cannon!)
      if (weaponDef.chargeTime > 0) {
        if (
          HB.activeTelemetry &&
          this.isPlayer &&
          (weaponDef.fireMode === 'flash_lance' || weaponDef.fireMode === 'spinal_siege')
        ) {
          HB.activeTelemetry.recordShot(this, slot, weaponDef);
        }
        slot.charge = {
          elapsed: 0,
          duration: weaponDef.chargeTime * (this.overheated ? 1.25 : 1.0),
          targetShip
        };
        this._syncWeaponChargeRef();
        if (audio) {
          const pos = this.getMountMuzzleWorldPos(slot, 0);
          if (
            (weaponDef.fireMode === 'flash_lance' || weaponDef.fireMode === 'spinal_siege') &&
            typeof audio.playLanceCharge === 'function'
          ) {
            audio.playLanceCharge(
              weaponDef.fireMode === 'spinal_siege' ? Math.max(this.def.scale, 16) : this.def.scale,
              pos.x,
              pos.y,
              camera,
              slot.charge.duration
            );
          } else {
            audio.playRailgunCharge(this.def.scale, pos.x, pos.y, camera, slot.charge.duration);
          }
        }
        return true;
      }

      slot.cooldownTimer = weaponDef.cooldown * cdMult;
      this._applyBroadsideStagger(slot);
      this._spawnWeaponShot(slot, projectiles, effects, audio, camera, targetShip, 0);
      this._consumeSlotAmmo(slot);

      const extraShots = (weaponDef.burstCount || 1) - 1;
      for (let i = 1; i <= extraShots; i++) {
        this.burstQueue.push({
          slot,
          weaponDef,
          targetShip,
          shotIndex: i,
          timer: i * (weaponDef.burstInterval || 0.12)
        });
      }

      return true;
    }

    /**
     * Cross-broadside fire-control stagger (1.5s): firing Port puts Starboard on a brief 1.5s link cooldown
     * (and vice versa), preventing spin-in-place 2x broadside DPS exploits while still allowing deliberate shield-flipping.
     */
    _applyBroadsideStagger(firedSlot) {
      if (
        !firedSlot ||
        !firedSlot.mount ||
        firedSlot.mount.mountStyle !== 'broadside_heavy' ||
        !Array.isArray(this.weapons)
      ) {
        return;
      }
      const firedArc = firedSlot.mount.armorArc;
      const pairId = firedSlot.mount.pairId;
      const staggerSec = Math.max(1.8, (firedSlot.cooldownTimer || 3.2) * 0.75);
      for (let i = 0; i < this.weapons.length; i++) {
        const other = this.weapons[i];
        if (!other || other === firedSlot || !other.mount || other.mount.mountStyle !== 'broadside_heavy') {
          continue;
        }
        const isOppositeFlank =
          (firedArc && other.mount.armorArc && other.mount.armorArc !== firedArc) ||
          (pairId && other.mount.id === pairId);
        if (isOppositeFlank && (other.cooldownTimer || 0) < staggerSec) {
          other.cooldownTimer = staggerSec;
        }
      }
    }

    /**
     * Fire-Control AUTO & STEADY turret controller:
     * - STEADY mounts: arc-locked steady auto-turrets prioritizing the Marked Target ([TAB] / Middle-Click),
     *   falling back to nearest in-arc hostile ship. Never distract themselves with missiles.
     * - AUTO mounts: point-defense & anti-fighter turrets intercepting incoming missiles/torpedoes/mines first.
     */
    _updateAutoMount(slot, dt, allShips, projectiles, effects, audio, camera, gravitySources) {
      if (this.cloaked || (this.isCaptureTarget && this.captureState === 'suppressed')) {
        slot.beamActive = false;
        slot.tetherActive = false;
        slot.trackedTargetId = null;
        slot.autoAimJitter = 0;
        return;
      }
      const isSteady = slot.controlGroup === 'steady';
      const mount = slot.mount;
      const w = slot.def;
      const origin = this.getMountWorldPos(slot);
      const rawMaxRange = w.range || 600;
      const rangeMult = this.def && this.def.autoRangeMult ? this.def.autoRangeMult : 1.0;
      const maxRange = this.isOrbitalBase
        ? Math.min(rawMaxRange, this.def.baseEngagementCap || 580)
        : rawMaxRange * rangeMult;
      const isPD = !isSteady && (HB.Data.isPDWeapon ? HB.Data.isPDWeapon(slot.weaponId) : false);
      const canTrackSmallCraft = Boolean(
        w.antiFighter !== undefined ? w.antiFighter : mount.size === 'small' || slot.weaponId === 'flak_cannon'
      );
      const shipOverMissile = isSteady || Boolean(this.def && this.def.autoShipOverMissile);

      let bestTarget = null;
      let targetIsProjectile = false;
      let bestDist = Infinity;
      let bestScore = Infinity;

      const blockedByPlanet = (tx, ty) =>
        Boolean(
          gravitySources &&
            gravitySources.length > 0 &&
            HB.PlanetUtils &&
            HB.PlanetUtils.segmentBlockedByPlanet(origin.x, origin.y, tx, ty, gravitySources)
        );
      const isHostileTeam = (otherTeam) =>
        HB.Factions && typeof HB.Factions.areTeamsHostile === 'function'
          ? HB.Factions.areTeamsHostile(this.team, otherTeam, this._diplomacy)
          : otherTeam !== this.team;

      const tryMarkedTarget = () => {
        if (!isSteady) return;
        const mt = this.controls && this.controls.markedTarget;
        if (!mt || !mt.alive || !isHostileTeam(mt.team)) return;
        if (typeof mt.isCloakedFrom === 'function' && mt.isCloakedFrom(this.team)) return;
        if (mt.isCaptureTarget && mt.captureState !== 'hostile') return;
        const isSmallCraft =
          mt.def && (mt.def.shipClass === 'Fighter' || mt.def.shipClass === 'Bomber');
        if (isSmallCraft && !canTrackSmallCraft) return;
        const d = HB.Math.dist(origin.x, origin.y, mt.body.x, mt.body.y);
        if (d > maxRange + mt.body.radius) return;
        const worldAng = Math.atan2(mt.body.y - origin.y, mt.body.x - origin.x);
        const localAng = HB.Math.angleDelta(this.body.angle, worldAng);
        if (!this.isLocalAngleInMountArc(mount, localAng, 0.08)) return;
        if (blockedByPlanet(mt.body.x, mt.body.y)) return;
        bestTarget = mt;
        bestDist = d;
        bestScore = -99999;
        targetIsProjectile = false;
      };

      const scanInterceptables = () => {
        if (!isPD || !projectiles || projectiles.length === 0) return;
        for (let i = 0; i < projectiles.length; i++) {
          const p = projectiles[i];
          if (!p.alive || !isHostileTeam(p.team) || !p.isInterceptable()) continue;
          const d = HB.Math.dist(origin.x, origin.y, p.x, p.y);
          if (d > maxRange) continue;
          const worldAng = Math.atan2(p.y - origin.y, p.x - origin.x);
          const localAng = HB.Math.angleDelta(this.body.angle, worldAng);
          if (!this.isLocalAngleInMountArc(mount, localAng, 0.1)) continue;
          if (blockedByPlanet(p.x, p.y)) continue;
          if (d < bestDist) {
            bestDist = d;
            bestScore = d;
            bestTarget = p;
            targetIsProjectile = true;
          }
        }
      };

      const scanHostileShips = () => {
        if (!allShips || allShips.length === 0) return;
        for (let i = 0; i < allShips.length; i++) {
          const sh = allShips[i];
          if (!sh || !sh.alive || !isHostileTeam(sh.team)) continue;
          if (typeof sh.isCloakedFrom === 'function' && sh.isCloakedFrom(this.team)) continue;
          if (this.isOrbitalBase && (sh.isOrbitalBase || sh.isFreighter)) continue;
          if (sh.isCaptureTarget && sh.captureState !== 'hostile') continue;
          // Naval Size Discipline: M-class anti-ship guns do NOT track Fighters or Bombers (only S guns & Flak do!)
          const isSmallCraft =
            sh.def && (sh.def.shipClass === 'Fighter' || sh.def.shipClass === 'Bomber');
          if (isSmallCraft && !canTrackSmallCraft) continue;
          // Warship AUTO Point Defense prioritizes ordnance -> Fighters/Bombers -> close-in warships (<=460m)
          const isPdCloseFallback =
            !isSteady && !this.isOrbitalBase && !this.isFreighter && !shipOverMissile && !isSmallCraft;
          const effShipRange = isPdCloseFallback ? Math.min(maxRange, 460) : maxRange;
          const d = HB.Math.dist(origin.x, origin.y, sh.body.x, sh.body.y);
          if (d > effShipRange + sh.body.radius) continue;
          const worldAng = Math.atan2(sh.body.y - origin.y, sh.body.x - origin.x);
          const localAng = HB.Math.angleDelta(this.body.angle, worldAng);
          if (!this.isLocalAngleInMountArc(mount, localAng, 0.1)) continue;
          if (blockedByPlanet(sh.body.x, sh.body.y)) continue;
          const isHostileCapture = Boolean(sh.isCaptureTarget && sh.captureState === 'hostile');
          const isNeutralBase = sh.isOrbitalBase && !sh.isSiegeBastion && !isHostileCapture;
          let score = !this.isOrbitalBase && isNeutralBase ? d + 260 : d;
          if (!isSteady && isSmallCraft) {
            score -= 450;
          } else if (isPdCloseFallback) {
            score += 220;
          }
          if (
            shipOverMissile &&
            (sh.def.shipClass === 'Cruiser' ||
              sh.def.shipClass === 'Destroyer' ||
              sh.def.shipClass === 'Frigate' ||
              sh.def.shipClass === 'Corvette')
          ) {
            score -= 120;
          }
          if (score < bestScore) {
            bestScore = score;
            bestDist = d;
            bestTarget = sh;
            targetIsProjectile = false;
          }
        }
      };

      if (isSteady) {
        tryMarkedTarget();
        if (!bestTarget) scanHostileShips();
      } else if (shipOverMissile) {
        scanHostileShips();
        if (!bestTarget) scanInterceptables();
      } else {
        scanInterceptables();
        if (!bestTarget) scanHostileShips();
      }

      const energyRatio = this.energy / Math.max(this.maxEnergy, 1);
      const isZeroEnergy = Boolean(w.zeroEnergy);
      const aboveSafetyFloor = isSteady || (this.autoEnabled && (isZeroEnergy || energyRatio >= this.autoSafetyFloor));

      if (!bestTarget) {
        slot.trackedTargetId = null;
        slot.autoAimJitter = 0;
        this._slewMountToward(slot, null, dt);
        if (w.fireMode === 'beam') this._updateBeamSlot(slot, false, dt);
        else if (w.fireMode === 'tether') this._updateTetherSlot(slot, false, dt);
        else if (w.fireMode === 'rotary') {
          this._updateRotarySlot(slot, false, dt, projectiles, effects, audio, camera, null);
        }
        return;
      }

      // First-order lead aim using fire-control smoothed velocity
      const tx = targetIsProjectile ? bestTarget.x : bestTarget.body.x;
      const ty = targetIsProjectile ? bestTarget.y : bestTarget.body.y;
      const tvx = targetIsProjectile ? bestTarget.vx : bestTarget.body.vx;
      const tvy = targetIsProjectile ? bestTarget.vy : bestTarget.body.vy;

      const targetKey = targetIsProjectile ? bestTarget : bestTarget.id || bestTarget;
      const lagSec = Math.max(
        0.06,
        isSteady ? 0.14 : this.def && this.def.autoLagSec !== undefined ? this.def.autoLagSec : 0.22
      );
      if (slot.trackedTargetId !== targetKey) {
        slot.trackedTargetId = targetKey;
        slot.trackedVx = tvx;
        slot.trackedVy = tvy;
      } else {
        const alpha = Math.min(1, dt / lagSec);
        slot.trackedVx += (tvx - slot.trackedVx) * alpha;
        slot.trackedVy += (tvy - slot.trackedVy) * alpha;
      }

      let aimWorldAngle = Math.atan2(ty - origin.y, tx - origin.x);
      if (
        (w.fireMode === 'projectile' || w.fireMode === 'rotary') &&
        w.projectileSpeed > 0 &&
        w.projectileSpeed < 5000
      ) {
        const effSpd = Math.max(w.projectileSpeed, 220);
        const leadT = HB.Math.clamp(bestDist / effSpd, 0, 1.3);
        const leadX = tx + (slot.trackedVx - this.body.vx * (w.inheritVelocityFactor || 0)) * leadT;
        const leadY = ty + (slot.trackedVy - this.body.vy * (w.inheritVelocityFactor || 0)) * leadT;
        aimWorldAngle = Math.atan2(leadY - origin.y, leadX - origin.x);
      }

      // Compute dynamic scatter (Steady guns stay tight on warships so orbiting feels reliable)
      const rangeFrac = HB.Math.clamp(bestDist / Math.max(1, maxRange), 0, 1.1);
      const targetRadius = targetIsProjectile ? 14 : bestTarget.body.radius || 24;
      const accelErr = Math.hypot(tvx - slot.trackedVx, tvy - slot.trackedVy) / 260;
      const relVx = tvx - this.body.vx;
      const relVy = tvy - this.body.vy;
      const transversal =
        Math.abs((tx - origin.x) * relVy - (ty - origin.y) * relVx) / Math.max(1, bestDist * bestDist);
      const rangeScatMult =
        this.def && this.def.autoRangeScatterMult !== undefined ? this.def.autoRangeScatterMult : 1.0;
      const scatMult =
        (isSteady ? 0.52 : 1.0) *
        (this.def && this.def.autoScatterMult !== undefined ? this.def.autoScatterMult : 1.0);
      const baseErr =
        (0.015 +
          rangeFrac * rangeFrac * 0.095 * rangeScatMult +
          (accelErr * 0.065 + Math.min(transversal, 2.5) * 0.042)) *
        scatMult;
      const sizeFactor = HB.Math.clamp(28 / Math.max(18, targetRadius), 0.35, 1.15);
      slot.autoAimJitter = HB.Math.clamp(baseErr * sizeFactor, 0.004, 0.24);

      this._slewMountToward(slot, aimWorldAngle, dt);

      const aimErr = Math.abs(HB.Math.angleDelta(slot.worldAimAngle, aimWorldAngle));
      const fireTol =
        w.fireMode === 'cone'
          ? 0.50
          : w.fireMode === 'arc'
            ? 0.40
            : w.fireMode === 'tether'
              ? 0.46
              : w.fireMode === 'beam' || w.fireMode === 'flash_lance'
                ? 0.16
                : w.fireMode === 'rotary'
                  ? 0.20
                  : 0.18;

      let poorLongShot = false;
      if (
        !isSteady &&
        !targetIsProjectile &&
        (w.fireMode === 'projectile' || w.fireMode === 'rotary') &&
        !(w.homingTurnRate > 0) &&
        !(w.pelletCount > 1) &&
        rangeFrac > 0.62
      ) {
        const angularTargetHalf = Math.atan2(targetRadius * 1.45, Math.max(60, bestDist));
        if (slot.autoAimJitter > angularTargetHalf * 2.6) {
          poorLongShot = true;
        }
      }

      const aimReady = w.fixedPodLaunch ? Boolean(slot.canBearOnCursor) : aimErr <= fireTol;
      const wantsAutoFire = aboveSafetyFloor && aimReady && !poorLongShot;
      const targetShipForShot = targetIsProjectile ? null : bestTarget;

      if (w.fireMode === 'beam') {
        this._updateBeamSlot(slot, wantsAutoFire, dt);
      } else if (w.fireMode === 'tether') {
        this._updateTetherSlot(slot, wantsAutoFire, dt);
      } else if (w.fireMode === 'rotary') {
        this._updateRotarySlot(slot, wantsAutoFire, dt, projectiles, effects, audio, camera, targetShipForShot);
      } else if (wantsAutoFire) {
        this.tryFireSlot(slot.index, projectiles, effects, audio, camera, targetShipForShot);
      }
    }

    update(dt, projectiles, effects, gravitySources, audio, camera, targetShip, allShips) {
      if (!this.alive) {
        this._clearActiveChannels();
        return;
      }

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
            wId === 'mass_driver' ||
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

      // Advance per-slot active weapon charge telegraphs (Railguns, Particle Lances & Spinal Siege Cannons)
      for (let i = 0; i < this.weapons.length; i++) {
        const sl = this.weapons[i];
        if (sl.offline) {
          if (sl.charge) sl.charge = null;
          continue;
        }
        if (!sl.charge) continue;
        sl.charge.elapsed += dt;
        if (sl.charge.elapsed >= sl.charge.duration) {
          const chTarget = sl.charge.targetShip || targetShip;
          sl.charge = null;
          sl.cooldownTimer = sl.def.cooldown * this.getWeaponCooldownMult();
          this._applyBroadsideStagger(sl);
          sl.worldAimAngle = sl.def.fixedForwardBow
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
            this.pendingSpinalDischarges.push({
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
            this.pendingLanceDischarges.push({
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
            this.pendingLanceDischarges.push({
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
        return;
      }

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

          const g = pl.getGravityAccelAt(this.body.x, this.body.y);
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
        const refTurn = Math.max(0.45, (this.def.maxTurnRate || 2.5) * 0.56);
        const velBank = HB.Math.clamp((this.body.angularVelocity || 0) / refTurn, -1, 1);
        const targetBank = HB.Math.clamp(turnInput * 0.62 + velBank * 0.68, -1, 1);
        const isLeaningIn = Math.abs(targetBank) > Math.abs(this.bankVisual || 0);
        const bankRate =
          this.def.shipClass === 'Bomber'
            ? isLeaningIn
              ? 9.5
              : 6.4
            : isLeaningIn
              ? 13.0
              : 8.2;
        this.bankVisual += (targetBank - (this.bankVisual || 0)) * Math.min(1, dt * bankRate);
      } else {
        this.bankVisual = 0;
      }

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
      const postureSpeedMult = rerouteActive ? Math.min(rawPostureSpeed, 0.88) : rawPostureSpeed;
      const engThrustPenalty = this.isFreighter ? 0.58 : 0.30;
      const engineThrustMult = (this.hasDirectionalArmor ? 1 - engThrustPenalty * (this.engineDamage || 0) : 1.0) * postureSpeedMult;

      const baseBoostBurn =
        this.def.shipClass === 'Cruiser'
          ? 20
          : this.def.shipClass === 'Frigate'
            ? 24
            : this.def.shipClass === 'Corvette'
              ? 28
              : 32;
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
            cos * this.def.boostForce * engineThrustMult,
            sin * this.def.boostForce * engineThrustMult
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
          if (this.hasQuadShields && !this.isOrbitalBase) {
            const vFwd = this.body.vx * cos + this.body.vy * sin;
            const maxRevSpd = (this.def.maxCruiseSpeed || 160) * 0.42 * postureSpeedMult;
            if (vFwd > 8) {
              // Full retro-braking power while arresting forward momentum
              const f = this.def.retroForce * thrustInput * engineThrustMult;
              this.body.applyForce(cos * f, sin * f);
            } else if (vFwd > -maxRevSpd) {
              // Bow retro thrusters backpedal gently up to 42% cruise (cannot full-speed reverse-kite!)
              const f = this.def.retroForce * 0.45 * thrustInput * engineThrustMult;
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

      // --- Role-Button Turret Slew & Multi-Group Firing (LMB / RMB / STEADY / AUTO) ---
      const hasAimPoint =
        typeof this.controls.aimWorldX === 'number' &&
        typeof this.controls.aimWorldY === 'number' &&
        isFinite(this.controls.aimWorldX) &&
        isFinite(this.controls.aimWorldY);

      const shipsList = Array.isArray(allShips) ? allShips : targetShip ? [this, targetShip] : [this];
      const FORGIVING_ARC_RAD = 13 * HB.Math.DEG_TO_RAD; // ~13° forgiving arc edge on loaded LMB cones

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
        if (group === 'auto' || group === 'steady') {
          this._updateAutoMount(slot, dt, shipsList, projectiles, effects, audio, camera, gravitySources);
          continue;
        }

        // Manual group ('primary' LMB Direct Knockout or 'secondary' RMB Tactical Bay)
        let canFireOnAim = true;
        let snappedEdgeLocal = null;
        if (slot.mount && slot.mount.kind === 'turret') {
          const mountPos = this.getMountWorldPos(slot);
          const desiredWorld = hasAimPoint
            ? Math.atan2(this.controls.aimWorldY - mountPos.y, this.controls.aimWorldX - mountPos.x)
            : null;
          this._slewMountToward(slot, desiredWorld, dt);
          if (desiredWorld !== null) {
            const desiredLocal = HB.Math.angleDelta(this.body.angle, desiredWorld);
            const relToCenter = HB.Math.angleDelta(slot.mount.arcCenter || 0, desiredLocal);
            const halfArc = (slot.mount.arcWidth || Math.PI) * 0.5;
            const margin = group === 'primary' && this.hasQuadShields ? FORGIVING_ARC_RAD : 0.08;
            canFireOnAim = Math.abs(relToCenter) <= halfArc + margin;
            if (
              canFireOnAim &&
              group === 'primary' &&
              this.hasQuadShields &&
              Math.abs(relToCenter) > halfArc
            ) {
              // Forgiving edge snap: fire cleanly along the cone edge instead of giving a dud click!
              snappedEdgeLocal = HB.Math.normalizeAngle(
                (slot.mount.arcCenter || 0) + Math.sign(relToCenter) * halfArc
              );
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
        }
        let wantsFire =
          canFireOnAim &&
          (slot.def && slot.def.isCloak
            ? group === 'secondary' && rmbJustPressed
            : group === 'primary'
              ? effFirePrimary
              : effFireSecondary);

        // RMB Ion Auto-Hold Guardrail: if target's facing shield is UP, hold fire & chirp instead of wasting cooldown
        if (wantsFire && group === 'secondary' && slot.def && slot.def.isIon) {
          const ionTarget = (this.controls && this.controls.markedTarget) || targetShip;
          if (ionTarget && ionTarget.alive && typeof ionTarget.isShieldUpFacingPoint === 'function') {
            const mPos = this.getMountWorldPos(slot);
            if (ionTarget.isShieldUpFacingPoint(mPos.x, mPos.y)) {
              wantsFire = false;
              this.rmbBufferTimer = 0;
              if (this.isPlayer && (this.ionHoldChirpTimer || 0) <= 0) {
                this.ionHoldChirpTimer = 0.80;
                if (audio && typeof audio.playIonBlockedChirp === 'function') {
                  audio.playIonBlockedChirp(this.body.x, this.body.y, camera);
                }
                if (effects) {
                  effects.spawnCallout(
                    this.body.x,
                    this.body.y - this.body.radius - 16,
                    'SHIELD UP — ION HELD',
                    '#60a5fa',
                    0.85
                  );
                }
              }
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
              if (!cand || !cand.alive || cand.team === this.team || cand.isCloakedFrom(this.team)) continue;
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

      if (this.reactorHot && this.reactorHot.enabled && !this.isOrbitalBase && !this.isFreighter) {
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
            const side = Math.random() < 0.5 ? -1 : 1;
            const ventPos = HB.Math.localToWorld(
              this.body.x,
              this.body.y,
              this.body.angle,
              -10 * this.def.scale,
              side * 10 * this.def.scale
            );
            const ventAngle = this.body.angle + side * (Math.PI * 0.62) + HB.Math.randRange(-0.22, 0.22);
            effects.spawnParticle({
              x: ventPos.x,
              y: ventPos.y,
              vx: this.body.vx * 0.5 + Math.cos(ventAngle) * HB.Math.randRange(45, 95),
              vy: this.body.vy * 0.5 + Math.sin(ventAngle) * HB.Math.randRange(45, 95),
              drag: 2.6,
              size: this.overheated ? HB.Math.randRange(2.4, 4.4) : HB.Math.randRange(1.6, 2.8),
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
                : Math.random() < 0.45
                  ? '#fbbf24'
                  : '#38bdf8';
            // Spray 2 crisp additive sparks scaled so they read clearly even at Cruiser zoom
            for (let k = 0; k < 2; k++) {
              const ang = Math.random() * HB.Math.TWO_PI;
              const spd = HB.Math.randRange(45, 135) * Math.min(2.6, fxSc);
              effects.spawnParticle({
                x: mp.x + HB.Math.randRange(-6, 6) * fxSc,
                y: mp.y + HB.Math.randRange(-6, 6) * fxSc,
                vx: this.body.vx * 0.5 + Math.cos(ang) * spd,
                vy: this.body.vy * 0.5 + Math.sin(ang) * spd,
                drag: 3.2,
                size: HB.Math.randRange(2.4, 4.4) * Math.min(3.2, fxSc),
                endSize: 0.4,
                life: HB.Math.randRange(0.18, 0.34),
                color: k === 0 ? '#ffffff' : sparkCol,
                alpha: 0.96,
                shape: 'spark',
                additive: true
              });
            }
            // Periodic short-circuit lightning crackle jumping off the damaged turret housing
            if (typeof effects.spawnLightningBolt === 'function' && Math.random() < 0.42) {
              const a1 = Math.random() * HB.Math.TWO_PI;
              const a2 = a1 + HB.Math.randRange(1.2, 2.6);
              const r1 = HB.Math.randRange(4, 14) * fxSc;
              const r2 = HB.Math.randRange(16, 32) * fxSc;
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
            if (sl.offline && Math.random() < 0.35) {
              const sa = Math.random() * HB.Math.TWO_PI;
              const sSpd = HB.Math.randRange(12, 34) * Math.min(2.2, fxSc);
              effects.spawnParticle({
                x: mp.x,
                y: mp.y,
                vx: this.body.vx * 0.4 + Math.cos(sa) * sSpd,
                vy: this.body.vy * 0.4 + Math.sin(sa) * sSpd,
                drag: 2.2,
                size: HB.Math.randRange(4.0, 6.5) * Math.min(2.8, fxSc),
                endSize: HB.Math.randRange(8.5, 13.5) * Math.min(2.8, fxSc),
                life: HB.Math.randRange(0.36, 0.58),
                color: '#2e3440',
                coreColor: '#ff7b29',
                strokeColor: '#090d16',
                alpha: 0.62,
                shape: 'cel_puff'
              });
            }
          }
          if (this.hasDirectionalArmor && this.coreStrain && Math.random() < 0.65) {
            const ang = Math.random() * HB.Math.TWO_PI;
            const side = Math.random() < 0.5 ? -1 : 1;
            const cp = HB.Math.localToWorld(
              this.body.x,
              this.body.y,
              this.body.angle,
              HB.Math.randRange(-16, 12),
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
            const aftY = HB.Math.randRange(
              this.def.shipClass === 'Cruiser' ? -30 : this.def.shipClass === 'Destroyer' ? -20 : -18,
              this.def.shipClass === 'Cruiser' ? 30 : this.def.shipClass === 'Destroyer' ? 20 : 18
            );
            const sp = HB.Math.localToWorld(this.body.x, this.body.y, this.body.angle, aftX, aftY);
            const backAng = this.body.angle + Math.PI + HB.Math.randRange(-0.35, 0.35);
            effects.spawnParticle({
              x: sp.x,
              y: sp.y,
              vx: this.body.vx * 0.35 + Math.cos(backAng) * HB.Math.randRange(40, 100),
              vy: this.body.vy * 0.35 + Math.sin(backAng) * HB.Math.randRange(40, 100),
              drag: 1.5,
              size:
                this.def.shipClass === 'Cruiser'
                  ? HB.Math.randRange(7.5, 12.5)
                  : this.def.shipClass === 'Destroyer'
                    ? HB.Math.randRange(6.0, 10.5)
                    : this.def.shipClass === 'Frigate'
                      ? HB.Math.randRange(5.5, 9.5)
                      : HB.Math.randRange(3.8, 6.8),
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
          const dKeys = Object.keys(this.detachedParts);
          for (let di = 0; di < dKeys.length; di++) {
            const dk = dKeys[di];
            if (!this.detachedParts[dk]) continue;
            activeDamaged.push({ key: dk, shattered: false });
            if (this.detachedPartGlow && this.detachedPartGlow[dk] > 0.22) {
              this.detachedPartGlow[dk] = Math.max(0.22, this.detachedPartGlow[dk] - dt * 0.24);
            }
          }
        }
        if (this.shatteredParts) {
          const sKeys = Object.keys(this.shatteredParts);
          for (let si = 0; si < sKeys.length; si++) {
            const sk = sKeys[si];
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
            const pick = activeDamaged[Math.floor(Math.random() * activeDamaged.length)];
            const pickKey = pick.key;
            const layout = this.getHullPartLayout();
            const partDef = layout && layout.parts ? layout.parts[pickKey] : null;
            if (partDef) {
              const half = this.getHullDrawSize() * 0.5;
              let ptX = partDef.seamMidX || 0;
              let ptY = partDef.seamMidY || 0;
              if (pick.shattered) {
                // Vent smoke & electrical arcs from across the shattered prow surface
                ptX = (partDef.cx || 0.45) + HB.Math.randRange(-0.14, 0.12);
                ptY = (partDef.cy || 0) + HB.Math.randRange(-0.14, 0.14);
              } else {
                const seam = partDef.seam && partDef.seam.length > 0 ? partDef.seam : [[ptX, ptY]];
                const pt = seam[Math.floor(Math.random() * seam.length)];
                ptX = pt[0];
                ptY = pt[1];
              }
              const wp = HB.Math.localToWorld(this.body.x, this.body.y, this.body.angle, ptX * half, ptY * half);
              const outAng =
                this.body.angle + Math.atan2(partDef.pushY || 0, partDef.pushX || 1) + HB.Math.randRange(-0.65, 0.65);
              const szScale = HB.Math.clamp(half / 120, 0.45, 2.6);
              const glowMap = pick.shattered ? this.shatteredPartGlow : this.detachedPartGlow;
              const hot = glowMap && glowMap[pickKey] > 0.45;
              effects.spawnParticle({
                x: wp.x,
                y: wp.y,
                vx: this.body.vx * 0.42 + Math.cos(outAng) * HB.Math.randRange(26, 72),
                vy: this.body.vy * 0.42 + Math.sin(outAng) * HB.Math.randRange(26, 72),
                drag: 1.8,
                size: HB.Math.randRange(4.8, 8.8) * Math.min(2.2, szScale),
                endSize: HB.Math.randRange(11, 17) * Math.min(2.2, szScale),
                life: HB.Math.randRange(0.45, 0.78),
                color: hot ? '#3f3e4b' : '#2a2f3a',
                coreColor: hot ? '#ff8a4c' : '#64748b',
                strokeColor: '#090d16',
                alpha: hot ? 0.56 : 0.40,
                shape: 'cel_puff'
              });
              if (Math.random() < (hot ? 0.72 : 0.42)) {
                const sparkSpd = HB.Math.randRange(65, 165) * Math.min(1.6, szScale);
                effects.spawnParticle({
                  x: wp.x,
                  y: wp.y,
                  vx: this.body.vx * 0.5 + Math.cos(outAng) * sparkSpd,
                  vy: this.body.vy * 0.5 + Math.sin(outAng) * sparkSpd,
                  drag: 3.0,
                  size: HB.Math.randRange(1.8, 3.4) * Math.min(1.7, szScale),
                  endSize: 0.35,
                  life: HB.Math.randRange(0.18, 0.36),
                  color: Math.random() < 0.45 ? '#7dd3fc' : '#ffd166',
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
      const engSpdPenalty = this.isFreighter ? 0.58 : 0.30;
      const engineSpdMult = (this.hasDirectionalArmor ? 1 - engSpdPenalty * (this.engineDamage || 0) : 1.0) * postureSpeedMult;
      const postureTurnCapMult = postureTurnMult;
      const engineTurnCapMult =
        (this.hasDirectionalArmor ? 1 - 0.15 * (this.engineDamage || 0) : 1.0) *
        postureTurnCapMult *
        rudderTurnMult *
        disruptTurnMult;
      this.body.maxTurnRate = this.def.maxTurnRate * engineTurnCapMult;
      this.body.activeSpeedCap = (this.boosting ? this.def.maxBoostSpeed : this.def.maxCruiseSpeed) * engineSpdMult;
      this.body.integrate(dt, gravitySources);

      // Smooth Fighter / Bomber wingtip contrail ribbons during hard banking turns or afterburner boost
      if (
        !this.isOrbitalBase &&
        !this.isFreighter &&
        (this.def.shipClass === 'Fighter' || this.def.shipClass === 'Bomber') &&
        this.wingTrails
      ) {
        const spd = Math.hypot(this.body.vx, this.body.vy);
        const bankAbs = Math.abs(this.bankVisual || 0);
        const emitTrail = this.boosting || (spd > 135 && bankAbs > 0.24);
        this._wingTrailSampleTimer = (this._wingTrailSampleTimer || 0) + dt;
        if (emitTrail && this._wingTrailSampleTimer >= 0.016) {
          this._wingTrailSampleTimer = 0;
          const sc = this.def.scale || 1;
          const wx = -12 * sc;
          const wy = (this.def.shipClass === 'Bomber' ? 23.5 : 21.5) * sc;
          const pL = HB.Math.localToWorld(this.body.x, this.body.y, this.body.angle, wx, -wy);
          const pR = HB.Math.localToWorld(this.body.x, this.body.y, this.body.angle, wx, wy);
          const intensity = this.boosting ? 1.0 : HB.Math.clamp((bankAbs - 0.18) * 1.45, 0.25, 0.85);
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
        const interval = this.boosting ? 0.024 : this.isFreighter ? 0.080 : 0.048;
        if (this.thrusterParticleTimer >= interval) {
          this.thrusterParticleTimer = 0;
          if (this.def.shipClass === 'Cruiser') {
            const offsets = [
              { x: -148, y: -44 },
              { x: -154, y: -16 },
              { x: -154, y: 16 },
              { x: -148, y: 44 }
            ];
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
                this.boosting,
                this.colors.engine
              );
            }
          } else if (this.def.shipClass === 'Destroyer') {
            const offsets = [
              { x: -116, y: -22 },
              { x: -116, y: 22 }
            ];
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
                this.boosting,
                this.colors.engine
              );
            }
          } else if (this.def.shipClass === 'Frigate') {
            const offsets = [
              { x: -102, y: -32 },
              { x: -106, y: -12 },
              { x: -106, y: 12 },
              { x: -102, y: 32 }
            ];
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
                this.boosting,
                this.colors.engine
              );
            }
          } else if (this.def.shipClass === 'Corvette') {
            const offsets = [
              { x: -56, y: -16 },
              { x: -58, y: 0 },
              { x: -56, y: 16 }
            ];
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
                this.boosting,
                this.colors.engine
              );
            }
          } else if (this.def.shipClass === 'Bomber') {
            const offsets = [
              { x: -35, y: -11 },
              { x: -35, y: 11 }
            ];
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
                this.boosting,
                this.colors.engine
              );
            }
          } else if (this.isFreighter) {
            const offsets = [
              { x: -38, y: -11 },
              { x: -38, y: 11 }
            ];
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
                false,
                this.colors.engine || '#f4b942'
              );
            }
          } else {
            const stern = HB.Math.localToWorld(
              this.body.x,
              this.body.y,
              this.body.angle,
              -21 * this.def.scale,
              0
            );
            effects.spawnThrusterPlume(
              stern.x,
              stern.y,
              this.body.angle + Math.PI,
              this.body.vx,
              this.body.vy,
              this.boosting,
              this.colors.engine
            );
          }
        }
      }

      this._updateSensorSignature(dt);
    }

    /** Detection range brackets (meters) scaled by hull size: Cold Drift vs Active Thrust vs Afterburner/Weapons Hot */
    _getSensorSignatureRanges() {
      if (this.isOrbitalBase || this.isCaptureTarget || this.isSiegeBastion) {
        return { cold: 18000, thrust: 18000, hot: 18000 };
      }
      if (this.isFreighter) {
        return { cold: 3200, thrust: 5600, hot: 8500 };
      }
      const sc = (this.def && this.def.scale) || 1;
      if (sc > 6) {
        // Dreadnought-scale signature
        return { cold: 5000, thrust: 9500, hot: 16000 };
      }
      if (sc >= 4.5 || (this.def && this.def.shipClass === 'Frigate')) {
        return { cold: 3500, thrust: 7200, hot: 13000 };
      }
      if (sc >= 2.2 || (this.def && this.def.shipClass === 'Corvette')) {
        return { cold: 2500, thrust: 5500, hot: 11000 };
      }
      if (sc >= 1.35 || (this.def && this.def.shipClass === 'Bomber')) {
        // Strike Bomber signature (can run Cold & ambush capitals!)
        return { cold: 2250, thrust: 5250, hot: 11200 };
      }
      // Agile Fighter signature (can truly run cold & ambush!)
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

      const firingWeapon =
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

    /**
     * Find hostile interceptable ordnance (torpedoes/missiles) and strike craft (Fighters/Bombers)
     * inside the Secondary Bank weapon's configured PD aim cone (`pdConeDeg`).
     */
    _findSecondaryPdTargets(mountPos, aimAngle, bankDef, shipsList, projectiles) {
      const halfCone = ((bankDef.pdConeDeg || 24) * 0.5) * HB.Math.DEG_TO_RAD;
      const secRangeMult = (this.def && this.def.secondaryRangeMult) || 1.0;
      const maxRange = (bankDef.range || 680) * secRangeMult * 1.04;
      const hits = [];

      if (Array.isArray(projectiles)) {
        for (let i = 0; i < projectiles.length; i++) {
          const p = projectiles[i];
          if (!p || !p.alive || p.team === this.team) continue;
          if (typeof p.isInterceptable !== 'function' || !p.isInterceptable()) continue;
          const dx = p.x - mountPos.x;
          const dy = p.y - mountPos.y;
          const dist = Math.hypot(dx, dy);
          if (dist > maxRange || dist < 12) continue;
          const bearing = Math.atan2(dy, dx);
          const angDiff = Math.abs(HB.Math.angleDelta(aimAngle, bearing));
          if (angDiff > halfCone) continue;

          // Prioritize high-threat torpedoes & missiles closing on our hull
          const closing =
            (p.vx * (this.body.x - p.x) + p.vy * (this.body.y - p.y)) / Math.max(1, dist);
          const dmgWeight = p.weapon && p.weapon.damage ? p.weapon.damage : 25;
          const score =
            (closing > 20 ? 120 : 35) +
            dmgWeight * 1.1 +
            (1 - dist / maxRange) * 90 +
            (1 - angDiff / Math.max(0.05, halfCone)) * 55;
          hits.push({
            kind: 'ordnance',
            ref: p,
            x: p.x,
            y: p.y,
            vx: p.vx || 0,
            vy: p.vy || 0,
            dist,
            angDiff,
            score
          });
        }
      }

      if (Array.isArray(shipsList)) {
        const craftConeMult = (this.def && this.def.antiFighterConeMult) || 1.0;
        const craftHalfCone = halfCone * craftConeMult;
        for (let i = 0; i < shipsList.length; i++) {
          const s = shipsList[i];
          if (!s || !s.alive || s.team === this.team || s.cloaked) continue;
          const cls = s.def && s.def.shipClass;
          if (cls !== 'Fighter' && cls !== 'Bomber') continue;
          const dx = s.body.x - mountPos.x;
          const dy = s.body.y - mountPos.y;
          const dist = Math.hypot(dx, dy);
          if (dist > maxRange || dist < 24) continue;
          const bearing = Math.atan2(dy, dx);
          const angDiff = Math.abs(HB.Math.angleDelta(aimAngle, bearing));
          if (angDiff > craftHalfCone) continue;
          const score =
            40 +
            (cls === 'Bomber' ? 35 : 20) +
            (1 - dist / maxRange) * 60 +
            (1 - angDiff / Math.max(0.05, craftHalfCone)) * 45;
          hits.push({
            kind: 'craft',
            ref: s,
            x: s.body.x,
            y: s.body.y,
            vx: s.body.vx || 0,
            vy: s.body.vy || 0,
            dist,
            angDiff,
            score
          });
        }
      }

      hits.sort((a, b) => b.score - a.score);
      return hits;
    }

    /**
     * Manual Secondary Capacitor Bank controller (Frigates & Cruisers — MMB / Space).
     * Zero passive auto-fire: player or AI explicitly fires the ship's unified Secondary Bank
     * from a shared 0-100% capacitor (18%/s regen, 0.70s pause, 0%->25% lockout).
     */
    _updateSecondaryCapacitorBank(dt, shipsList, projectiles, effects, audio, camera, targetShip) {
      const bankSlots = [];
      for (let i = 0; i < this.weapons.length; i++) {
        const sl = this.weapons[i];
        if (sl && sl.controlGroup === 'secondary_bank') {
          bankSlots.push(sl);
        }
      }
      if (bankSlots.length === 0) return;

      const bankDef = bankSlots[0].def;
      this.secCapFiring = false;
      this.secCapCadenceTimer = Math.max(0, (this.secCapCadenceTimer || 0) - dt);

      // Determine aim coordinates (AI may provide independent secondaryAimWorldX/Y for PD intercepts)
      let aimX = this.controls && this.controls.secondaryAimWorldX;
      let aimY = this.controls && this.controls.secondaryAimWorldY;
      if (typeof aimX !== 'number' || typeof aimY !== 'number' || !isFinite(aimX) || !isFinite(aimY)) {
        aimX = this.controls && this.controls.aimWorldX;
        aimY = this.controls && this.controls.aimWorldY;
      }
      if (typeof aimX !== 'number' || typeof aimY !== 'number' || !isFinite(aimX) || !isFinite(aimY)) {
        if (targetShip && targetShip.alive) {
          aimX = targetShip.body.x;
          aimY = targetShip.body.y;
        } else {
          aimX = this.body.x + Math.cos(this.body.angle) * 420;
          aimY = this.body.y + Math.sin(this.body.angle) * 420;
        }
      }

      // Slew all online secondary_bank mounts, collect all in-arc turrets, and track best-bearing lead mount
      let activeSlot = null;
      let bestArcRatio = Infinity;
      const inArcSlots = [];
      const FORGIVING_MARGIN = 0.16;

      for (let i = 0; i < bankSlots.length; i++) {
        const sl = bankSlots[i];
        if (sl.offline || (sl.ionFriedTimer || 0) > 0) {
          this._clearSlotChannels(sl);
          continue;
        }
        const mPos = this.getMountWorldPos(sl);
        const desiredWorld = Math.atan2(aimY - mPos.y, aimX - mPos.x);
        sl._secDesiredWorld = desiredWorld;

        const desiredLocal = HB.Math.angleDelta(this.body.angle, desiredWorld);
        const relToCenter = HB.Math.angleDelta((sl.mount && sl.mount.arcCenter) || 0, desiredLocal);
        const halfArc = ((sl.mount && sl.mount.arcWidth) || Math.PI * 2) * 0.5;
        if (Math.abs(relToCenter) <= halfArc + FORGIVING_MARGIN) {
          inArcSlots.push(sl);
          const ratio = Math.abs(relToCenter) / Math.max(0.1, halfArc);
          if (ratio < bestArcRatio) {
            bestArcRatio = ratio;
            activeSlot = sl;
          }
        }
      }

      // Order in-arc turrets bow-to-stern so multi-turret Cruisers ripple cleanly down the flank
      if (inArcSlots.length > 1) {
        inArcSlots.sort((a, b) => ((b.mount && b.mount.x) || 0) - ((a.mount && a.mount.x) || 0));
      }

      const wantsFire = Boolean(this.controls && this.controls.fireSecondaryBank);
      const mode = bankDef.secCapMode || 'tap';
      const secRangeMult = (this.def && this.def.secondaryRangeMult) || 1.0;
      const effBankRange = (bankDef.range || 720) * secRangeMult;
      this.secCapOutOfArc = Boolean(wantsFire && !this.secCapLocked && !activeSlot && this.secCap > 0);
      const canFire = Boolean(wantsFire && !this.secCapLocked && activeSlot && this.secCap > 0);

      // Helper to shut down any non-active linked beams / rotaries
      const shutDownOtherSlots = (keepSlots) => {
        for (let i = 0; i < bankSlots.length; i++) {
          const sl = bankSlots[i];
          if (keepSlots && keepSlots.indexOf(sl) !== -1) continue;
          if (sl.beamActive) {
            sl.beamActive = false;
            sl.beamData = null;
          }
          if ((sl.beamRamp || 0) > 0) {
            sl.beamRamp = Math.max(0, sl.beamRamp - dt / Math.max(0.4, bankDef.beamDecaySec || 1.6));
          }
          if ((sl.spoolLevel || 0) > 0) {
            sl.spoolLevel = Math.max(0, sl.spoolLevel - dt / Math.max(0.1, bankDef.spoolDecayTime || 0.7));
          }
        }
      };

      if (canFire) {
        const isMultiVolley = inArcSlots.length > 1;
        const volleySlots = isMultiVolley ? inArcSlots.slice(0, 3) : [activeSlot];
        const useRippleBank = isMultiVolley;
        if (useRippleBank) {
          this._secCapRippleIdx = (this._secCapRippleIdx || 0) % volleySlots.length;
        }
        const leadSlot = activeSlot || volleySlots[0];
        const mountPos = this.getMountWorldPos(leadSlot);
        const rawAimAngle = Math.atan2(aimY - mountPos.y, aimX - mountPos.x);
        const rawAimDist = Math.hypot(aimX - mountPos.x, aimY - mountPos.y);
        const pdTargets = this._findSecondaryPdTargets(
          mountPos,
          rawAimAngle,
          bankDef,
          shipsList,
          projectiles
        );

        // Apply cone-based PD aim assist / targeting inside bankDef.pdConeDeg
        let resolvedAimAngle = rawAimAngle;
        const lockedPt = pdTargets.length > 0 ? pdTargets[0] : null;
        const lockedOnFighter = Boolean(
          lockedPt &&
            lockedPt.kind === 'craft' &&
            lockedPt.ref &&
            lockedPt.ref.def &&
            lockedPt.ref.def.shipClass === 'Fighter'
        );
        const aimingAtFighter = Boolean(
          lockedOnFighter ||
            (!lockedPt && targetShip && targetShip.alive && targetShip.def && targetShip.def.shipClass === 'Fighter')
        );
        const afErr = (this.def && this.def.antiFighterAimError) || 0;

        let sharedInterceptorTargets = null;
        let sharedFlakDist = null;
        if (bankDef.id === 'interceptor_pods') {
          const lockList = [];
          for (let k = 0; k < pdTargets.length && lockList.length < (bankDef.burstCount || 4); k++) {
            lockList.push(pdTargets[k].ref);
          }
          if (lockList.length === 0 && targetShip && targetShip.alive && !targetShip.cloaked) {
            const dxT = targetShip.body.x - mountPos.x;
            const dyT = targetShip.body.y - mountPos.y;
            const angT = Math.atan2(dyT, dxT);
            const fallbackConeMult =
              targetShip.def && (targetShip.def.shipClass === 'Fighter' || targetShip.def.shipClass === 'Bomber')
                ? (this.def && this.def.antiFighterConeMult) || 1.0
                : 1.0;
            if (Math.abs(HB.Math.angleDelta(rawAimAngle, angT)) <= ((bankDef.pdConeDeg || 46) * 0.5 * fallbackConeMult) * HB.Math.DEG_TO_RAD) {
              lockList.push(targetShip);
            }
          }
          sharedInterceptorTargets = lockList;
          leadSlot._interceptorTargets = lockList;
          if (pdTargets.length > 0) {
            resolvedAimAngle = Math.atan2(pdTargets[0].y - mountPos.y, pdTargets[0].x - mountPos.x);
          }
        } else if (bankDef.id === 'flak_cannon') {
          const minFlakDist = Math.round(110 * secRangeMult);
          if (pdTargets.length > 0) {
            const pt = pdTargets[0];
            const spd = Math.max(300, bankDef.projectileSpeed || 720);
            const tLead = HB.Math.clamp(pt.dist / spd, 0.02, 0.9);
            const lx = pt.x + pt.vx * tLead;
            const ly = pt.y + pt.vy * tLead;
            resolvedAimAngle = Math.atan2(ly - mountPos.y, lx - mountPos.x);
            let aimD = Math.hypot(lx - mountPos.x, ly - mountPos.y);
            if (lockedOnFighter && this.def && this.def.shipClass === 'Cruiser') {
              // Heavy capital flak shells struggle to time airburst fuses on tiny agile gnats
              aimD += HB.Math.randRange(-125, 125);
            }
            sharedFlakDist = HB.Math.clamp(aimD, Math.max(85, minFlakDist), effBankRange);
            leadSlot._flakAimDist = sharedFlakDist;
          } else {
            let aimD = rawAimDist;
            if (aimingAtFighter && this.def && this.def.shipClass === 'Cruiser') {
              aimD += HB.Math.randRange(-125, 125);
            }
            sharedFlakDist = HB.Math.clamp(aimD, Math.max(90, minFlakDist), effBankRange);
            leadSlot._flakAimDist = sharedFlakDist;
          }
        } else if (pdTargets.length > 0) {
          const pt = pdTargets[0];
          if (bankDef.fireMode === 'beam') {
            resolvedAimAngle = Math.atan2(pt.y - mountPos.y, pt.x - mountPos.x);
          } else {
            const spd = Math.max(350, bankDef.projectileSpeed || 740);
            const tLead = HB.Math.clamp(pt.dist / spd, 0.02, 0.85);
            const lx = pt.x + pt.vx * tLead;
            const ly = pt.y + pt.vy * tLead;
            resolvedAimAngle = Math.atan2(ly - mountPos.y, lx - mountPos.x);
          }
        }

        if (aimingAtFighter && afErr > 0 && !(lockedPt && lockedPt.kind === 'ordnance')) {
          resolvedAimAngle += HB.Math.randRange(-afErr, afErr);
        }

        // Physically slew every MMB turret at mount.turnRate * weapon.traverseMult (fast for CIWS/PD, heavier for Plasma/Beam)
        const alignBankSlot = (sl, angleRad) => {
          this._slewMountToward(sl, angleRad, dt);
        };

        // Slew active volley turrets toward resolved aim, and non-volley online turrets toward cursor
        const spinOverload = typeof this.getSpinOverload === 'function' ? this.getSpinOverload() : 0;
        if (spinOverload > 0 && bankDef.fireMode === 'beam') {
          this._secSpinPhase = (this._secSpinPhase || 0) + dt * 11.5;
          resolvedAimAngle += Math.sin(this._secSpinPhase) * spinOverload * 0.34;
        }
        alignBankSlot(leadSlot, resolvedAimAngle);
        if (isMultiVolley) {
          for (let ri = 0; ri < volleySlots.length; ri++) {
            const rSlot = volleySlots[ri];
            if (rSlot === leadSlot) continue;
            const rPos = this.getMountWorldPos(rSlot);
            let rAng;
            if (lockedPt) {
              if (bankDef.fireMode === 'beam') {
                rAng = Math.atan2(lockedPt.y - rPos.y, lockedPt.x - rPos.x);
              } else {
                const rSpd = Math.max(350, bankDef.projectileSpeed || 740);
                const rDist = Math.hypot(lockedPt.x - rPos.x, lockedPt.y - rPos.y);
                const rLead = HB.Math.clamp(rDist / rSpd, 0.02, 0.85);
                rAng = Math.atan2(
                  lockedPt.y + (lockedPt.vy || 0) * rLead - rPos.y,
                  lockedPt.x + (lockedPt.vx || 0) * rLead - rPos.x
                );
              }
            } else {
              rAng = Math.atan2(aimY - rPos.y, aimX - rPos.x);
            }
            alignBankSlot(
              rSlot,
              rAng + (aimingAtFighter && afErr > 0 && !(lockedPt && lockedPt.kind === 'ordnance') ? HB.Math.randRange(-afErr, afErr) : 0)
            );
            if (sharedInterceptorTargets) rSlot._interceptorTargets = sharedInterceptorTargets;
            if (sharedFlakDist !== null) {
              // Slight fuse stagger across turrets creates a wide overlapping flak curtain!
              rSlot._flakAimDist = HB.Math.clamp(sharedFlakDist + (ri - 1) * 55, 95, effBankRange);
            }
          }
        }
        for (let bi = 0; bi < bankSlots.length; bi++) {
          const sl = bankSlots[bi];
          if (sl.offline || (sl.ionFriedTimer || 0) > 0) continue;
          if (volleySlots.indexOf(sl) !== -1) continue;
          if (sl._secDesiredWorld !== undefined) {
            this._slewMountToward(sl, sl._secDesiredWorld, dt);
          }
        }

        const isBeamMode = mode === 'continuous' && bankDef.fireMode === 'beam';
        const isRotaryMode = mode === 'continuous' && bankDef.fireMode === 'rotary';
        shutDownOtherSlots(volleySlots);

        if (isBeamMode) {
          const igniteCost = bankDef.secCapIgniteCost !== undefined ? bankDef.secCapIgniteCost : 8;
          const drainPerSec = bankDef.secCapDrainPerSec || 32;
          const anyActive = volleySlots.some((sl) => sl.beamActive);
          if (!anyActive && this.secCap >= igniteCost) {
            this.secCap = Math.max(0, this.secCap - igniteCost);
            for (let bi = 0; bi < volleySlots.length; bi++) {
              const bSl = volleySlots[bi];
              bSl.beamActive = true;
              bSl.beamHeat = 0;
              bSl.beamOverheated = false;
              bSl.beamCalloutTimer = 0;
              bSl.beamCalloutDamage = 0;
            }
            if (HB.activeTelemetry && this.isPlayer) {
              HB.activeTelemetry.recordShot(this, leadSlot, bankDef);
            }
          }
          // Ensure newly rotated-into-arc Cruiser turrets join the active converging beam array cleanly
          if (anyActive) {
            for (let bi = 0; bi < volleySlots.length; bi++) {
              const bSl = volleySlots[bi];
              if (!bSl.beamActive) {
                bSl.beamActive = true;
                bSl.beamRamp = leadSlot.beamRamp || 0;
              }
            }
          }
          if (volleySlots.some((sl) => sl.beamActive)) {
            this.secCap = Math.max(0, this.secCap - drainPerSec * dt);
            this.secCapFiring = true;
            this.secCapRegenPause = this.secCapRegenDelay;
            const rampUpSec = Math.max(0.4, bankDef.beamRampUpSec || 2.0);
            const heatVal = 1 - this.secCap / Math.max(1, this.secCapMax);
            for (let bi = 0; bi < volleySlots.length; bi++) {
              const bSl = volleySlots[bi];
              bSl.beamRamp = Math.min(1, (bSl.beamRamp || 0) + dt / rampUpSec);
              bSl.beamHeat = heatVal;
            }
            if (this.secCap <= 0.01) {
              this.secCap = 0;
              this.secCapLocked = true;
              for (let bi = 0; bi < volleySlots.length; bi++) {
                volleySlots[bi].beamActive = false;
                volleySlots[bi].beamData = null;
              }
            }
          }
        } else if (isRotaryMode) {
          const drainPerSec = bankDef.secCapDrainPerSec || 38;
          const upTime = Math.max(0.05, bankDef.spoolUpTime || 0.55);
          const baseCd = bankDef.cooldown || 0.22;
          const minCd = bankDef.minCooldown || 0.068;
          const prevSpool = this._secRotarySpool || leadSlot.spoolLevel || 0;
          const nextSpool = Math.min(1, prevSpool + dt / upTime);
          this._secRotarySpool = nextSpool;
          for (let ri = 0; ri < volleySlots.length; ri++) {
            volleySlots[ri].spoolLevel = nextSpool;
          }
          leadSlot.rotarySpinSoundTimer = Math.max(0, (leadSlot.rotarySpinSoundTimer || 0) - dt);
          if (
            prevSpool < 0.06 &&
            leadSlot.rotarySpinSoundTimer <= 0 &&
            audio &&
            typeof audio.playRotarySpinUp === 'function'
          ) {
            audio.playRotarySpinUp(this.def.scale, mountPos.x, mountPos.y, camera);
            leadSlot.rotarySpinSoundTimer = 0.55;
          }
          this.secCap = Math.max(0, this.secCap - drainPerSec * dt);
          this.secCapFiring = true;
          this.secCapRegenPause = this.secCapRegenDelay;
          this._secCapRotaryCd = Math.max(0, (this._secCapRotaryCd || 0) - dt);
          if (this._secCapRotaryCd <= 0) {
            // All in-arc rotary turrets ripple together in a physical wall-of-lead CIWS stream!
            const rateDiv = isMultiVolley ? volleySlots.length : 1;
            this._secCapRotaryCd = HB.Math.lerp(baseCd, minCd, nextSpool) / rateDiv;
            const fireSlot = isMultiVolley
              ? volleySlots[this._secCapRippleIdx % volleySlots.length]
              : leadSlot;
            if (isMultiVolley) {
              this._secCapRippleIdx = (this._secCapRippleIdx + 1) % volleySlots.length;
            }
            this._spawnWeaponShot(fireSlot, projectiles, effects, audio, camera, targetShip, 0);
          }
          if (this.secCap <= 0.01) {
            this.secCap = 0;
            this.secCapLocked = true;
            this._secRotarySpool = 0;
            for (let ri = 0; ri < bankSlots.length; ri++) bankSlots[ri].spoolLevel = 0;
          }
        } else {
          // Tap-cadence Secondary Bank (Plasma Battery / Flak Curtain / Interceptor Pods)
          const shotCost = bankDef.secCapCost || 20;
          const cadence = bankDef.secCapCadence || 0.55;
          if (this.secCapCadenceTimer > 0 && this.secCap >= shotCost) {
            this.secCapRegenPause = this.secCapRegenDelay;
          }
          if (this.secCapCadenceTimer <= 0 && this.secCap >= shotCost) {
            this.secCap = Math.max(0, this.secCap - shotCost);
            this.secCapCadenceTimer = cadence;
            this.secCapRegenPause = this.secCapRegenDelay;
            this.secCapFiring = true;
            if (this.cloaked) {
              this.breakCloak('AMBUSH', effects, audio, camera);
            }
            if (isMultiVolley) {
              // All in-arc secondary turrets open fire together in a 45ms staggered wave!
              const shotsPerTurret = bankDef.id === 'flak_cannon' ? 1 : Math.max(1, Math.min(2, bankDef.burstCount || 1));
              for (let vi = 0; vi < volleySlots.length; vi++) {
                const vSlot = volleySlots[vi];
                const turretDelay = vi * 0.045;
                for (let b = 0; b < shotsPerTurret; b++) {
                  const totalDelay = turretDelay + b * (bankDef.burstInterval || 0.07);
                  if (totalDelay <= 0.001) {
                    this._spawnWeaponShot(vSlot, projectiles, effects, audio, camera, targetShip, b);
                  } else {
                    this.burstQueue.push({
                      slot: vSlot,
                      weaponDef: bankDef,
                      targetShip,
                      shotIndex: vi * shotsPerTurret + b,
                      timer: totalDelay
                    });
                  }
                }
              }
            } else {
              this._spawnWeaponShot(leadSlot, projectiles, effects, audio, camera, targetShip, 0);
              const extraShots = (bankDef.burstCount || 1) - 1;
              for (let b = 1; b <= extraShots; b++) {
                this.burstQueue.push({
                  slot: leadSlot,
                  weaponDef: bankDef,
                  targetShip,
                  shotIndex: b,
                  timer: b * (bankDef.burstInterval || 0.06)
                });
              }
            }
            // Clean empty lockout on final full-bar shot (e.g. 3x33% Flak leaves 1% -> lock cleanly)
            if (this.secCap <= 1.5) {
              this.secCap = 0;
              this.secCapLocked = true;
            }
          }
        }
      } else {
        for (let bi = 0; bi < bankSlots.length; bi++) {
          const sl = bankSlots[bi];
          if (sl.offline || (sl.ionFriedTimer || 0) > 0) continue;
          if (sl._secDesiredWorld !== undefined) {
            this._slewMountToward(sl, sl._secDesiredWorld, dt);
          }
        }
        this._secRotarySpool = Math.max(0, (this._secRotarySpool || 0) - dt / Math.max(0.1, bankDef.spoolDecayTime || 0.7));
        shutDownOtherSlots(null);
      }

      // Recharge Secondary Capacitor independently of [Q] Shield/Engine Posture (damped only under continuous beyblade spinOverload)
      if (!this.secCapFiring) {
        if (this.secCapRegenPause > 0) {
          this.secCapRegenPause = Math.max(0, this.secCapRegenPause - dt);
        } else if (this.secCap < this.secCapMax) {
          const spinOv = typeof this.getSpinOverload === 'function' ? this.getSpinOverload() : 0;
          const spinRegenMult = spinOv > 0 ? HB.Math.lerp(1.0, 0.25, spinOv) : 1.0;
          this.secCap = Math.min(this.secCapMax, this.secCap + this.secCapRegenPerSec * spinRegenMult * dt);
          if (this.secCapLocked && this.secCap >= (this.secCapEmptyLockThreshold || 25)) {
            this.secCapLocked = false;
          }
        }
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

  HB.Ship = Ship;
})(window);
