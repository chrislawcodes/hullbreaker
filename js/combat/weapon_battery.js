(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  if (!HB.Ship) return;

  const PRE_CLOAK_QUEUED_MODES = {
    arc: { type: 'arc', recoil: true },
    cone: { type: 'cone', recoil: true }
  };

  const POST_CLOAK_QUEUED_MODES = [
    { mode: 'decoy', flag: 'isDecoy', type: 'decoy', recoil: false },
    { mode: 'capital_ion', flag: 'isCapitalIon', type: 'capital_ion', recoil: true },
    { mode: 'tractor', flag: 'isTractor', type: 'tractor', recoil: false },
    { mode: 'ppd', flag: 'isPpd', type: 'ppd', recoil: false },
    { mode: 'ecm', flag: 'isEcm', type: 'ecm', recoil: false, ecmAnim: 0.85 }
  ];

  const weaponMethods = {
    queueDischarge(type, payload) {
      if (!this.pendingDischarges) {
        this.pendingDischarges = Object.create(null);
      }
      let q = this.pendingDischarges[type];
      if (!q) {
        q = [];
        this.pendingDischarges[type] = q;
      }
      q.push(payload);
    },

    drainDischarges(type, handler) {
      if (!this.pendingDischarges) return;
      const q = this.pendingDischarges[type];
      if (!q || q.length === 0) return;
      while (q.length > 0) {
        handler(q.shift());
      }
    },

    getSecondaryBankWeaponDef() {
      if (!Array.isArray(this.weapons)) return null;
      for (let i = 0; i < this.weapons.length; i++) {
        if (this.weapons[i] && this.weapons[i].controlGroup === 'secondary_bank') {
          return this.weapons[i].def || null;
        }
      }
      return null;
    },

    isPrimaryWeaponDef(weaponDef) {
      if (!weaponDef || !Array.isArray(this.weapons)) return false;
      for (let i = 0; i < this.weapons.length; i++) {
        const sl = this.weapons[i];
        if (sl && sl.controlGroup === 'primary' && sl.def && sl.def.id === weaponDef.id) {
          return true;
        }
      }
      return false;
    },

    getWeaponSlot(index) {
      return this.weapons[index] || null;
    },

    getActiveWeaponSlot() {
      return this.weapons[this.activeWeaponIndex] || this.weapons[0];
    },

    selectWeapon(index) {
      if (index >= 0 && index < this.weapons.length) {
        this.activeWeaponIndex = index;
      }
    },

    hasTurrets() {
      for (let i = 0; i < this.weapons.length; i++) {
        if (this.weapons[i].mount && this.weapons[i].mount.kind === 'turret') return true;
      }
      return false;
    },

    hasAutoMounts() {
      for (let i = 0; i < this.weapons.length; i++) {
        if (this.weapons[i].controlGroup === 'auto') return true;
      }
      return false;
    },

    isFiringBeam() {
      for (let i = 0; i < this.weapons.length; i++) {
        if (this.weapons[i].beamActive) return true;
      }
      return false;
    },

    isFiringTether() {
      for (let i = 0; i < this.weapons.length; i++) {
        if (this.weapons[i].tetherActive) return true;
      }
      return false;
    },

    isAnyCharging() {
      for (let i = 0; i < this.weapons.length; i++) {
        if (this.weapons[i].charge) return true;
      }
      return false;
    },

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
    },

    _clearSlotChannels(sl) {
      if (!sl) return;
      sl.beamActive = false;
      sl.beamData = null;
      sl.tetherActive = false;
      sl.tetherTarget = null;
      sl.tetherData = null;
      sl.charge = null;
      sl.spoolLevel = 0;
    },

    _clearActiveChannels() {
      for (let i = 0; i < this.weapons.length; i++) {
        this._clearSlotChannels(this.weapons[i]);
      }
      this.weaponCharge = null;
    },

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
    },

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
    },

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
    },

    /** Test whether a ship-local angle lies within a mount's firing arc */
    isLocalAngleInMountArc(mount, localAngle, extraSlack) {
      const slack = extraSlack || 0;
      const center = mount.arcCenter || 0;
      if (mount.kind !== 'turret') {
        return Math.abs(HB.Math.angleDelta(center, localAngle)) <= 0.14 + slack;
      }
      const halfArc = (mount.arcWidth || Math.PI) * 0.5;
      return Math.abs(HB.Math.angleDelta(center, localAngle)) <= halfArc + slack;
    },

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
    },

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
    },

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
    },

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
    },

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
    },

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
    },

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
    },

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
    },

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
    },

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
    },

    /** Fire a specific weapon slot (all weapons cost 0 Reactor EN) */
    _dispatchQueuedFireMode(cfg, slot, slotIndex, weaponDef, targetShip, cdMult, camera) {
      slot.cooldownTimer = weaponDef.cooldown * cdMult;
      if (HB.activeTelemetry && this.isPlayer) HB.activeTelemetry.recordShot(this, slot, weaponDef);
      if (cfg.recoil) {
        if (weaponDef.recoilImpulse > 0) {
          this.body.applyImpulse(
            -Math.cos(slot.worldAimAngle) * weaponDef.recoilImpulse,
            -Math.sin(slot.worldAimAngle) * weaponDef.recoilImpulse
          );
        }
        this._kickSlotRecoil(slot, weaponDef, slot.worldAimAngle, camera);
      }
      if (cfg.ecmAnim) {
        this.ecmPulseAnimTimer = cfg.ecmAnim;
      }
      this.queueDischarge(cfg.type, {
        slot,
        slotIndex,
        weaponDef,
        targetShip
      });
      return true;
    },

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

      const preCloakCfg = PRE_CLOAK_QUEUED_MODES[weaponDef.fireMode];
      if (preCloakCfg) {
        return this._dispatchQueuedFireMode(preCloakCfg, slot, slotIndex, weaponDef, targetShip, cdMult, camera);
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

      for (let qi = 0; qi < POST_CLOAK_QUEUED_MODES.length; qi++) {
        const cfg = POST_CLOAK_QUEUED_MODES[qi];
        if (weaponDef.fireMode === cfg.mode || weaponDef[cfg.flag]) {
          return this._dispatchQueuedFireMode(cfg, slot, slotIndex, weaponDef, targetShip, cdMult, camera);
        }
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
    },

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
    },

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
        HB.Targeting
          ? HB.Targeting.isHostileTeam(this.team, otherTeam, this._diplomacy)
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
          const isNeutralBase = HB.Targeting
            ? HB.Targeting.isNonCombatOrbitalBase(sh, false)
            : sh.isOrbitalBase && !sh.isSiegeBastion && !(sh.isCaptureTarget && sh.captureState === 'hostile');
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
    },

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
          if (!p || !p.alive || !HB.Targeting.isHostileTeam(this.team, p.team, this._diplomacy)) continue;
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
          if (!s || !s.alive || !HB.Targeting.isHostileTeam(this.team, s.team, this._diplomacy) || s.cloaked) continue;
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
    },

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
  };

  Object.assign(HB.Ship.prototype, weaponMethods);

  function createController(ship) {
    return {
      get weapons() { return ship.weapons; },
      set weapons(v) { ship.weapons = v; },
      get activeWeaponIndex() { return ship.activeWeaponIndex; },
      set activeWeaponIndex(v) { ship.activeWeaponIndex = v; },
      get pendingDischarges() { return ship.pendingDischarges; },
      set pendingDischarges(v) { ship.pendingDischarges = v; },
      get secondaryCap() { return ship.secCap; },
      set secondaryCap(v) { ship.secCap = v; },
      get secondaryCapMax() { return ship.secCapMax; },
      set secondaryCapMax(v) { ship.secCapMax = v; },
      get secondaryCapOverheated() { return ship.secCapLocked; },
      set secondaryCapOverheated(v) { ship.secCapLocked = v; },
      get weaponCharge() { return ship.weaponCharge; },
      set weaponCharge(v) { ship.weaponCharge = v; },
      get burstQueue() { return ship.burstQueue; },
      set burstQueue(v) { ship.burstQueue = v; },
      get lanceBurstQueue() { return ship.lanceBurstQueue; },
      set lanceBurstQueue(v) { ship.lanceBurstQueue = v; },
      queueDischarge(type, payload) { return ship.queueDischarge(type, payload); },
      drainDischarges(type, handler) { return ship.drainDischarges(type, handler); },
      tryFireSlot(slotIndex, projectiles, effects, audio, camera, targetShip) {
        return ship.tryFireSlot(slotIndex, projectiles, effects, audio, camera, targetShip);
      },
      getSlot(index) { return ship.getWeaponSlot(index); },
      getActiveSlot() { return ship.getActiveWeaponSlot(); },
      selectWeapon(index) { return ship.selectWeapon(index); },
      getSecondaryBankWeaponDef() { return ship.getSecondaryBankWeaponDef(); },
      hasTurrets() { return ship.hasTurrets(); },
      hasAutoMounts() { return ship.hasAutoMounts(); },
      isFiringBeam() { return ship.isFiringBeam(); },
      isFiringTether() { return ship.isFiringTether(); },
      isAnyCharging() { return ship.isAnyCharging(); },
      getMountWorldPos(slot, shotIndex) { return ship.getMountWorldPos(slot, shotIndex); },
      getMountMuzzleWorldPos(slot, shotIndex) { return ship.getMountMuzzleWorldPos(slot, shotIndex); }
    };
  }

  HB.WeaponBattery = {
    PRE_CLOAK_QUEUED_MODES,
    POST_CLOAK_QUEUED_MODES,
    methods: weaponMethods,
    createController
  };
})(window);
