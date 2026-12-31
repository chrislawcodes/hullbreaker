(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  if (!HB.Ship) return;

  const mixinMethods = {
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
    },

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
    },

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
    },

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
    },

    hasDamagedSystems() {
      if (!this.hasDirectionalArmor) return false;
      if ((this.engineDamage || 0) > 0.04) return true;
      for (let i = 0; i < this.weapons.length; i++) {
        if (this.weapons[i].offline) return true;
      }
      return false;
    },

    getOfflineMountCount() {
      let n = 0;
      for (let i = 0; i < this.weapons.length; i++) {
        if (this.weapons[i].offline) n++;
      }
      return n;
    },

    canTriggerRepair() {
      return false;
    },

    /** Active [R] repair removed — offline mounts & damaged engines recover passively only when kept out of fire */
    triggerRepair() {
      return false;
    },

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
    },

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
    },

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
    },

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
    },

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
    },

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
    },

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
    },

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
    },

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
    },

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
    },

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
    },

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
    },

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
    },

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
    },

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
    },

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
        this.shieldMode !== 'high_engines' &&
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
    },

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
    },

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
  };

  Object.assign(HB.Ship.prototype, mixinMethods);
})(window);
