(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  if (!HB.Renderer) return;
  const INK = HB.Palette.INK;
  const RGB = HB.Palette.RGB;
  const rgba = HB.Color.rgba;

  const mixinMethods = {
    /**
     * Toggleable In-Battle Weapon Range & Turret Arc Overlay ([V] or auto-visible in Tactical Pause):
     * - Subtle dashed max-range rings per active weapon group (LMB cyan, RMB emerald, AUTO amber)
     * - Translucent firing arc wedges for every rotating turret on the player's ship
     */
    _drawPlayerTacticalArcs(ctx, player, camera) {
      if (!player || !player.alive || !player.weapons) return;
      const b = player.body;
      const invZ = 1 / Math.max(camera.zoom, 0.12);
      const groupPalette = {
        primary: { rgb: '76, 201, 240', tag: 'LMB' },
        secondary: { rgb: '82, 229, 183', tag: 'RMB' },
        auto: { rgb: '244, 185, 66', tag: 'AUTO' }
      };

      ctx.save();

      // 1. Turret Firing Arc Wedges (underneath ship hull so broadside & wing coverage reads instantly)
      const capWedgeR =
        player.def && player.def.shipClass === 'Cruiser'
          ? 390
          : player.def && player.def.shipClass === 'Frigate'
            ? 310
            : 240;
      for (let i = 0; i < player.weapons.length; i++) {
        const sl = player.weapons[i];
        if (!sl || !sl.mount || sl.mount.kind !== 'turret') continue;
        const pal = groupPalette[sl.controlGroup] || groupPalette.secondary;
        const mountPos = player.getMountWorldPos(sl);
        const wRange =
          sl.def && sl.def.range && sl.def.range < 5000 && !sl.def.isMine
            ? sl.def.range
            : capWedgeR;
        const wedgeR = Math.min(wRange, capWedgeR);
        const worldArcCenter = b.angle + (sl.mount.arcCenter || 0);
        const halfArc = (sl.mount.arcWidth || 2.75) * 0.5;
        const startA = worldArcCenter - halfArc;
        const endA = worldArcCenter + halfArc;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(mountPos.x, mountPos.y);
        ctx.arc(mountPos.x, mountPos.y, wedgeR, startA, endA);
        ctx.closePath();
        ctx.fillStyle = `rgba(${pal.rgb}, 0.08)`;
        ctx.fill();

        ctx.strokeStyle = `rgba(${pal.rgb}, 0.34)`;
        ctx.lineWidth = Math.max(1.0, 1.15 * Math.min(invZ, 3.0));
        ctx.stroke();
        ctx.restore();
      }

      // 2. Dashed Max-Range Rings per active weapon group (skipping infinite-range Drift Mines)
      const groupOrder = ['primary', 'secondary', 'auto'];
      const rings = [];
      for (let g = 0; g < groupOrder.length; g++) {
        const grp = groupOrder[g];
        let maxR = 0;
        for (let i = 0; i < player.weapons.length; i++) {
          const sl = player.weapons[i];
          if (!sl || sl.controlGroup !== grp || !sl.def) continue;
          if (sl.def.isMine || !sl.def.range || sl.def.range > 5000) continue;
          if (sl.def.range > maxR) maxR = sl.def.range;
        }
        if (maxR > 0) {
          rings.push({ grp, range: maxR, pal: groupPalette[grp] });
        }
      }

      const fontPx = HB.Math.clamp(10.5 * invZ, 10, 44);
      ctx.font = HB.Draw.monoFont(700, fontPx);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';

      for (let rIdx = 0; rIdx < rings.length; rIdx++) {
        const ring = rings[rIdx];
        const r = ring.range;
        ctx.save();
        ctx.strokeStyle = `rgba(${ring.pal.rgb}, 0.22)`;
        ctx.lineWidth = Math.max(1.0, 1.25 * Math.min(invZ, 3.5));
        ctx.setLineDash([8 * Math.min(invZ, 4.0), 7 * Math.min(invZ, 4.0)]);
        ctx.beginPath();
        ctx.arc(b.x, b.y, r, 0, HB.Math.TWO_PI);
        ctx.stroke();
        ctx.setLineDash([]);

        // Stagger label horizontally if another ring has nearly identical radius
        let xShift = 0;
        for (let prev = 0; prev < rIdx; prev++) {
          if (Math.abs(rings[prev].range - r) < 42) {
            xShift += 74 * Math.min(invZ, 2.5);
          }
        }
        const lx = b.x + xShift;
        const ly = b.y - r - 4 * Math.min(invZ, 2.5);
        ctx.fillStyle = `rgba(${ring.pal.rgb}, 0.78)`;
        ctx.fillText(`${ring.pal.tag} ${Math.round(r)}m`, lx, ly);
        ctx.restore();
      }

      ctx.restore();
    },

    /**
     * Fixed-Hardpoint Nose Bore-Sight Guide:
     * Drawn whenever the player's ship has at least one fixed forward hardpoint (Fighter / Corvette bow guns)
     * so nose-gun aim line is immediately readable against the mouse turret reticle.
     */
    _drawPlayerBoreSight(ctx, player, camera) {
      if (!player || !player.alive || !player.weapons) return;
      let hasFixedHardpoint = false;
      for (let i = 0; i < player.weapons.length; i++) {
        const sl = player.weapons[i];
        if (sl && sl.mount && sl.mount.kind === 'hardpoint') {
          hasFixedHardpoint = true;
          break;
        }
      }
      if (!hasFixedHardpoint) return;

      const b = player.body;
      const invZ = 1 / Math.max(camera.zoom, 0.22);
      const startDist = (player.def.shieldRadius || b.radius + 12) + 12;
      const guideLen = 260;
      const endDist = startDist + guideLen;
      const midDist = startDist + guideLen * 0.5;
      const tick = 5.5 * invZ;
      const midTick = 3.0 * invZ;

      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);

      // Subtle clean dashed bore-sight beam extending ~260m ahead of ship nose
      ctx.strokeStyle = 'rgba(126, 232, 255, 0.28)';
      ctx.lineWidth = 1.15 * invZ;
      ctx.setLineDash([6 * invZ, 6 * invZ]);
      ctx.beginPath();
      ctx.moveTo(startDist, 0);
      ctx.lineTo(endDist, 0);
      ctx.stroke();
      ctx.setLineDash([]);

      // Tiny crisp midpoint reference tick
      ctx.strokeStyle = 'rgba(126, 232, 255, 0.34)';
      ctx.lineWidth = 1.1 * invZ;
      ctx.beginPath();
      ctx.moveTo(midDist, -midTick);
      ctx.lineTo(midDist, midTick);
      ctx.stroke();

      // Tiny crisp crosshair tick at ~260m nose bore-sight tip
      ctx.strokeStyle = 'rgba(126, 232, 255, 0.68)';
      ctx.lineWidth = 1.35 * invZ;
      ctx.beginPath();
      ctx.moveTo(endDist, -tick);
      ctx.lineTo(endDist, tick);
      ctx.moveTo(endDist - tick * 0.75, 0);
      ctx.lineTo(endDist + tick * 0.85, 0);
      ctx.stroke();

      ctx.restore();
    },

    /** Crisp pulsing hostile corner brackets around the manually locked target */
    _drawTargetLockBracket(ctx, target, camera) {
      if (!target || !target.alive) {
        this._lastLockedTargetId = null;
        return;
      }
      const now = performance.now();
      const targetKey = target.id || target.name;
      if (this._lastLockedTargetId !== targetKey) {
        this._lastLockedTargetId = targetKey;
        this._lockAcquireAt = now;
      }
      const acquireAge = Math.max(0, (now - (this._lockAcquireAt || 0)) * 0.001);
      // Crisp LoL-style damped spring: snaps inward from 1.46x with slight overshoot and settles cleanly in 0.28s
      const springScale =
        acquireAge < 0.36
          ? 1.0 + 0.46 * Math.exp(-13.5 * acquireAge) * Math.cos(22.0 * acquireAge)
          : 1.0;
      const acquireFlash = acquireAge < 0.16 ? 1 - acquireAge / 0.16 : 0;

      const b = target.body;
      const invZ = 1 / Math.max(camera.getEffectiveZoom ? camera.getEffectiveZoom() : camera.zoom, 0.12);
      const pulse = 0.5 + 0.5 * Math.sin(now * 0.0075);
      const baseR = Math.max(
        (target.def && target.def.shieldRadius ? target.def.shieldRadius : b.radius + 10) + 6,
        b.radius + 12
      );
      const pad = (3.5 + pulse * 3.0) * Math.min(invZ, 3.0);
      const half = (baseR + pad) * springScale;
      const arm = HB.Math.clamp(half * 0.34, 9 * Math.min(invZ, 2.5), 28 * Math.min(invZ, 2.5));

      ctx.save();
      ctx.translate(b.x, b.y);

      // Outer subtle glow pass (brightens crisp white-coral during acquire snap)
      ctx.strokeStyle = acquireFlash > 0.15
        ? `rgba(255, 226, 210, ${(0.34 + acquireFlash * 0.55).toFixed(3)})`
        : `rgba(255, 92, 88, ${(0.28 + pulse * 0.2).toFixed(3)})`;
      ctx.lineWidth = (3.8 + acquireFlash * 2.2) * Math.min(invZ, 2.6);
      ctx.lineCap = 'square';
      const drawCorners = () => {
        ctx.beginPath();
        // Top-left
        ctx.moveTo(-half, -half + arm);
        ctx.lineTo(-half, -half);
        ctx.lineTo(-half + arm, -half);
        // Top-right
        ctx.moveTo(half - arm, -half);
        ctx.lineTo(half, -half);
        ctx.lineTo(half, -half + arm);
        // Bottom-right
        ctx.moveTo(half, half - arm);
        ctx.lineTo(half, half);
        ctx.lineTo(half - arm, half);
        // Bottom-left
        ctx.moveTo(-half + arm, half);
        ctx.lineTo(-half, half);
        ctx.lineTo(-half, half - arm);
        ctx.stroke();
      };
      drawCorners();

      // Crisp bright inner corner brackets
      ctx.strokeStyle = acquireFlash > 0.2
        ? `rgba(255, 248, 240, ${(0.85 + acquireFlash * 0.15).toFixed(3)})`
        : `rgba(255, 118, 102, ${(0.78 + pulse * 0.2).toFixed(3)})`;
      ctx.lineWidth = 1.6 * Math.min(invZ, 2.6);
      drawCorners();

      // Tiny top center lock diamond chevron
      const pipS = 3.2 * Math.min(invZ, 2.2);
      const pipY = -half - 4.5 * Math.min(invZ, 2.2);
      ctx.fillStyle = '#ff6b5e';
      ctx.beginPath();
      ctx.moveTo(0, pipY - pipS);
      ctx.lineTo(pipS, pipY);
      ctx.lineTo(0, pipY + pipS);
      ctx.lineTo(-pipS, pipY);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    },

    /** Pick representative projectile weapon for the player's target lead indicator pip */
    _getPlayerLeadWeaponDef(player) {
      if (!player || !player.weapons) return null;
      const isProjectileLeadable = (w, allowHoming) => {
        if (!w || w.isMine) return false;
        if (w.fireMode !== 'projectile' && w.fireMode !== 'rotary') return false;
        if (!w.projectileSpeed || w.projectileSpeed >= 5000) return false;
        if (!allowHoming && w.homingTurnRate) return false;
        return true;
      };

      // Priority 1: Non-homing projectile weapon in Primary, then Secondary
      const groups = ['primary', 'secondary'];
      for (let g = 0; g < groups.length; g++) {
        for (let i = 0; i < player.weapons.length; i++) {
          const sl = player.weapons[i];
          if (sl && sl.controlGroup === groups[g] && isProjectileLeadable(sl.def, false)) {
            return sl.def;
          }
        }
      }
      // Priority 2: Homing projectile weapon in Primary, then Secondary (if player has only missiles/torpedoes)
      for (let g = 0; g < groups.length; g++) {
        for (let i = 0; i < player.weapons.length; i++) {
          const sl = player.weapons[i];
          if (sl && sl.controlGroup === groups[g] && isProjectileLeadable(sl.def, true)) {
            return sl.def;
          }
        }
      }
      return null;
    },

    /**
     * First-Order Target Lead Indicator Pip:
     * Shows where to aim manual projectile weapons (Rockets, Plasma, Flak, Autocannon, Railgun, Mortar)
     * accounting for relative velocity (target.v - player.v * inheritFactor), clamped <= 2.2s.
     */
    _drawTargetLeadPip(ctx, player, target, camera) {
      if (!player || !player.alive || !target || !target.alive) return;
      const dx = target.body.x - player.body.x;
      const dy = target.body.y - player.body.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 1650 || dist < 12) return;

      const w = this._getPlayerLeadWeaponDef(player);
      if (!w) return;

      const effSpeed =
        w.maxProjectileSpeed && w.maxProjectileSpeed > w.projectileSpeed
          ? w.projectileSpeed * 0.35 + w.maxProjectileSpeed * 0.65
          : w.projectileSpeed;
      if (!effSpeed || effSpeed <= 1) return;

      const inheritFactor = w.inheritVelocityFactor !== undefined ? w.inheritVelocityFactor : 0.25;
      const rvx = target.body.vx - player.body.vx * inheritFactor;
      const rvy = target.body.vy - player.body.vy * inheritFactor;

      // Two-pass first-order intercept time, clamped cleanly to <= 2.2s
      let t = HB.Math.clamp(dist / effSpeed, 0, 2.2);
      const px1 = target.body.x + rvx * t;
      const py1 = target.body.y + rvy * t;
      t = HB.Math.clamp(HB.Math.dist(player.body.x, player.body.y, px1, py1) / effSpeed, 0, 2.2);

      const leadX = target.body.x + rvx * t;
      const leadY = target.body.y + rvy * t;

      const invZ = 1 / Math.max(camera.zoom, 0.14);
      const r = 8 * invZ;

      ctx.save();

      // Clean thin dotted connector from locked target center to lead pip
      const leadShift = HB.Math.dist(target.body.x, target.body.y, leadX, leadY);
      if (leadShift > r * 0.8) {
        ctx.strokeStyle = 'rgba(255, 198, 108, 0.42)';
        ctx.lineWidth = 1.1 * invZ;
        ctx.setLineDash([3 * invZ, 4 * invZ]);
        ctx.beginPath();
        ctx.moveTo(target.body.x, target.body.y);
        ctx.lineTo(leadX, leadY);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Crisp open Lead Diamond Pip (~8px screen-invariant radius)
      ctx.translate(leadX, leadY);
      ctx.strokeStyle = 'rgba(255, 214, 118, 0.9)';
      ctx.lineWidth = 1.55 * invZ;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r, 0);
      ctx.closePath();
      ctx.stroke();

      // Tiny crisp center aim dot
      ctx.fillStyle = '#ffe7a3';
      ctx.beginPath();
      ctx.arc(0, 0, 1.55 * invZ, 0, HB.Math.TWO_PI);
      ctx.fill();

      ctx.restore();
    },

    /**
     * World-of-Warships style Naval Broadside Reticle & Active-Arc Hull Wedge:
     * - Draws subtle active-arc firing sector(s) around player Corvette/Frigate ONLY for manual turrets whose arc covers the cursor.
     * - Draws crisp turret bearing pips orbiting the aim reticle:
     *   ● Solid glowing dot = In arc + aimed (< 10°) + loaded & ready to fire
     *   ○ Hollow crisp ring = In arc, turret still slewing onto cursor
     *   ◔ Radial reload pie = Reloading magazine or salvo cooldown
     *   · Faint slate tick  = Out of firing arc
     *   × Dim red cross     = Mount knocked offline
     */
    _drawTurretAimReticle(ctx, player, camera) {
      const ax = player.controls.aimWorldX;
      const ay = player.controls.aimWorldY;
      if (ax === null || ay === null) return;
      const invZ = 1 / Math.max(camera.zoom, 0.28);
      const r = 11.5 * invZ;

      const manualSlots = [];
      for (let i = 0; i < player.weapons.length; i++) {
        const sl = player.weapons[i];
        if (
          !sl.mount ||
          sl.controlGroup === 'auto' ||
          sl.controlGroup === 'steady' ||
          sl.controlGroup === 'secondary_bank'
        ) {
          continue;
        }
        manualSlots.push(sl);
      }

      // 1. Subtle Active-Arc Hull Wedge around player Corvette/Frigate/Destroyer/Cruiser for manual turrets that can bear on cursor
      if (
        player.def &&
        (player.def.shipClass === 'Corvette' ||
          player.def.shipClass === 'Frigate' ||
          player.def.shipClass === 'Destroyer' ||
          player.def.shipClass === 'Cruiser') &&
        manualSlots.length > 0
      ) {
        ctx.save();
        ctx.translate(player.body.x, player.body.y);
        ctx.rotate(player.body.angle);
        const wedgeInner = player.body.radius * 0.92;
        const wedgeOuter =
          (player.def.shieldRadius || player.body.radius + 26) +
          (player.def.shipClass === 'Cruiser'
            ? 92
            : player.def.shipClass === 'Destroyer'
              ? 78
              : player.def.shipClass === 'Frigate'
                ? 68
                : 48);
        for (let i = 0; i < manualSlots.length; i++) {
          const sl = manualSlots[i];
          if (sl.offline || !sl.canBearOnCursor || sl.mount.kind !== 'turret') continue;
          const arcW = sl.mount.arcWidth || Math.PI;
          if (arcW >= Math.PI * 1.92) continue;
          const cA = sl.mount.arcCenter || 0;
          const halfA = arcW * 0.5;
          const isPrimary = sl.controlGroup === 'primary';
          const fillRgba = isPrimary ? 'rgba(76, 201, 240, 0.055)' : 'rgba(82, 229, 183, 0.065)';
          const edgeRgba = isPrimary ? 'rgba(76, 201, 240, 0.24)' : 'rgba(82, 229, 183, 0.28)';

          ctx.fillStyle = fillRgba;
          ctx.beginPath();
          ctx.arc(0, 0, wedgeOuter, cA - halfA, cA + halfA);
          ctx.arc(0, 0, wedgeInner, cA + halfA, cA - halfA, true);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = edgeRgba;
          ctx.lineWidth = Math.max(1.0, 1.2 * invZ);
          ctx.beginPath();
          ctx.moveTo(Math.cos(cA - halfA) * wedgeInner, Math.sin(cA - halfA) * wedgeInner);
          ctx.lineTo(Math.cos(cA - halfA) * wedgeOuter, Math.sin(cA - halfA) * wedgeOuter);
          ctx.moveTo(Math.cos(cA + halfA) * wedgeInner, Math.sin(cA + halfA) * wedgeInner);
          ctx.lineTo(Math.cos(cA + halfA) * wedgeOuter, Math.sin(cA + halfA) * wedgeOuter);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 2. Aim Reticle + World-of-Warships Bearing Pips
      ctx.save();
      ctx.translate(ax, ay);

      // Subtle crosshair ticks
      ctx.strokeStyle = 'rgba(200, 232, 255, 0.52)';
      ctx.lineWidth = 1.25 * invZ;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, HB.Math.TWO_PI);
      ctx.moveTo(-r - 3 * invZ, 0);
      ctx.lineTo(-r + 2.5 * invZ, 0);
      ctx.moveTo(r - 2.5 * invZ, 0);
      ctx.lineTo(r + 3 * invZ, 0);
      ctx.moveTo(0, -r - 3 * invZ);
      ctx.lineTo(0, -r + 2.5 * invZ);
      ctx.moveTo(0, r - 2.5 * invZ);
      ctx.lineTo(0, r + 3 * invZ);
      ctx.stroke();

      const total = manualSlots.length;
      const orbitR = r + 7.5 * invZ;
      for (let pipIdx = 0; pipIdx < total; pipIdx++) {
        const sl = manualSlots[pipIdx];
        const w = sl.def;
        const angle =
          total <= 2
            ? -Math.PI * 0.5 + (pipIdx === 0 ? -0.42 : 0.42)
            : -Math.PI * 0.5 + (pipIdx / total) * HB.Math.TWO_PI;
        const px = Math.cos(angle) * orbitR;
        const py = Math.sin(angle) * orbitR;
        const pipR = (sl.mount.size === 'medium' ? 3.4 : 2.6) * invZ;
        const activeCol = sl.controlGroup === 'primary' ? '#4cc9f0' : '#52e5b7';

        if (sl.offline) {
          // Knocked offline: dim red ×
          ctx.strokeStyle = 'rgba(248, 113, 113, 0.85)';
          ctx.lineWidth = 1.4 * invZ;
          ctx.beginPath();
          ctx.moveTo(px - pipR * 0.75, py - pipR * 0.75);
          ctx.lineTo(px + pipR * 0.75, py + pipR * 0.75);
          ctx.moveTo(px + pipR * 0.75, py - pipR * 0.75);
          ctx.lineTo(px - pipR * 0.75, py + pipR * 0.75);
          ctx.stroke();
          continue;
        }

        if (!sl.canBearOnCursor) {
          // Out of firing arc: faint slate dash tick
          ctx.fillStyle = 'rgba(148, 175, 206, 0.28)';
          ctx.beginPath();
          ctx.arc(px, py, pipR * 0.55, 0, HB.Math.TWO_PI);
          ctx.fill();
          continue;
        }

        // Compute reload / salvo cooldown progress (0 -> 1 ready) using hull cooldown multiplier
        const cdMult = typeof player.getWeaponCooldownMult === 'function' ? player.getWeaponCooldownMult() : 1;
        let reloadFrac = 1;
        if ((sl.reloadTimer || 0) > 0 && w && w.reloadTime > 0) {
          reloadFrac = HB.Math.clamp(1 - sl.reloadTimer / Math.max(0.05, w.reloadTime * cdMult), 0, 1);
        } else if ((sl.cooldownTimer || 0) > 0.14 && w && (w.cooldown || 0) > 0.35) {
          reloadFrac = HB.Math.clamp(1 - sl.cooldownTimer / Math.max(0.05, w.cooldown * cdMult), 0, 1);
        }

        if (reloadFrac < 0.99) {
          // Reloading / cooling down: radial pie ◔
          ctx.strokeStyle = 'rgba(148, 175, 206, 0.45)';
          ctx.lineWidth = 1.15 * invZ;
          ctx.beginPath();
          ctx.arc(px, py, pipR, 0, HB.Math.TWO_PI);
          ctx.stroke();

          ctx.strokeStyle = w && w.zeroEnergy ? '#fbbf24' : activeCol;
          ctx.lineWidth = 1.85 * invZ;
          ctx.beginPath();
          ctx.arc(px, py, pipR, -Math.PI * 0.5, -Math.PI * 0.5 + reloadFrac * HB.Math.TWO_PI);
          ctx.stroke();
          continue;
        }

        const isSlewing = sl.mount.kind === 'turret' && (sl.aimErrorRad || 0) > 0.18;
        if (isSlewing) {
          // In arc, slewing onto cursor: hollow crisp ring ○
          ctx.strokeStyle = activeCol;
          ctx.lineWidth = 1.65 * invZ;
          ctx.beginPath();
          ctx.arc(px, py, pipR, 0, HB.Math.TWO_PI);
          ctx.stroke();
        } else {
          // In arc + aimed + loaded & READY: solid glowing dot ●
          ctx.fillStyle = activeCol;
          ctx.beginPath();
          ctx.arc(px, py, pipR, 0, HB.Math.TWO_PI);
          ctx.fill();

          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(px, py, pipR * 0.42, 0, HB.Math.TWO_PI);
          ctx.fill();
        }
      }
      ctx.restore();

      if (player.usesSecondaryCapacitor) {
        ctx.save();
        const capFrac = HB.Math.clamp(
          (player.secCap || 0) / Math.max(1, player.secCapMax || 100),
          0,
          1
        );
        const locked = Boolean(player.secCapLocked);
        const firing = Boolean(player.secCapFiring);
        const arcR = 23 * invZ;
        const span = Math.PI * 0.72;
        const startA = Math.PI * 0.5 - span * 0.5;
        const endA = startA + span;

        // Subtle track under cursor reticle
        ctx.strokeStyle = 'rgba(148, 175, 206, 0.24)';
        ctx.lineWidth = 2.0 * invZ;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(ax, ay, arcR, startA, endA);
        ctx.stroke();

        // Live charge fill (cyan when ready, bright cyan when firing, amber during 0->25% lockout)
        if (capFrac > 0.005) {
          ctx.strokeStyle = locked
            ? 'rgba(251, 191, 36, 0.88)'
            : firing
              ? 'rgba(125, 211, 252, 0.96)'
              : 'rgba(56, 189, 248, 0.72)';
          ctx.lineWidth = (firing ? 2.6 : 2.1) * invZ;
          ctx.beginPath();
          ctx.arc(ax, ay, arcR, startA, startA + span * capFrac);
          ctx.stroke();
        }

        // For restricted-arc secondary banks, show subtle firing-arc guide (no auto-aim cone)
        const bankDef =
          typeof player.getSecondaryBankWeaponDef === 'function'
            ? player.getSecondaryBankWeaponDef()
            : null;
        if (bankDef) {
          const aimAng = Math.atan2(ay - player.body.y, ax - player.body.x);
          const localAim = HB.Math.angleDelta(player.body.angle, aimAng);
          const bankSlots = (player.weapons || []).filter(
            (sl) => sl && sl.controlGroup === 'secondary_bank' && !sl.offline && (sl.ionFriedTimer || 0) <= 0
          );
          let canBearSec = bankSlots.length > 0;
          let restrictedMount = null;
          if (bankSlots.length > 0) {
            canBearSec = false;
            for (let i = 0; i < bankSlots.length; i++) {
              const m = bankSlots[i].mount;
              const arcW = (m && m.arcWidth) || Math.PI * 2;
              if (arcW < Math.PI * 1.92) restrictedMount = m;
              if (arcW >= Math.PI * 1.92) {
                canBearSec = true;
                break;
              }
              const rel = HB.Math.angleDelta((m && m.arcCenter) || 0, localAim);
              if (Math.abs(rel) <= arcW * 0.5 + 0.16) {
                canBearSec = true;
                break;
              }
            }
          }

          // For restricted-arc secondary banks (e.g. Bomber 165° aft tail turret), show subtle aft firing-arc guide
          if (restrictedMount && (canBearSec || player.secCapOutOfArc || firing)) {
            const cA = player.body.angle + (restrictedMount.arcCenter || Math.PI);
            const hA = (restrictedMount.arcWidth || Math.PI * 0.9) * 0.5;
            const guideR = (player.body.radius || 32) + 38;
            ctx.save();
            ctx.strokeStyle = player.secCapOutOfArc
              ? 'rgba(251, 191, 36, 0.52)'
              : firing
                ? 'rgba(56, 189, 248, 0.42)'
                : 'rgba(56, 189, 248, 0.18)';
            ctx.lineWidth = (player.secCapOutOfArc || firing ? 1.7 : 1.1) * invZ;
            if (player.secCapOutOfArc) ctx.setLineDash([5 * invZ, 4 * invZ]);
            ctx.beginPath();
            ctx.arc(player.body.x, player.body.y, guideR, cA - hA, cA + hA);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();
          }


        }
        ctx.restore();
      }
    },

    /** Subtle pulsing amber objective ring around living Convoy Freighters in RAID mode */
    _drawRaidFreighterObjectiveRing(ctx, freighter, camera) {
      if (!freighter || !freighter.alive) return;
      const b = freighter.body;
      const invZ = 1 / Math.max(camera.zoom, 0.14);
      const pulse = 0.5 + 0.5 * Math.sin(Date.now() * 0.0068 + b.x * 0.01);
      const r = b.radius + 11 + pulse * 4;

      ctx.save();
      ctx.translate(b.x, b.y);

      // Soft pulsing amber dashed target ring
      ctx.strokeStyle = `rgba(255, 190, 74, ${(0.38 + pulse * 0.34).toFixed(3)})`;
      ctx.lineWidth = Math.max(1.5, 1.8 * Math.min(invZ, 2.4));
      ctx.setLineDash([7 * Math.min(invZ, 2.2), 5 * Math.min(invZ, 2.2)]);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, HB.Math.TWO_PI);
      ctx.stroke();
      ctx.setLineDash([]);

      // 4 crisp amber cardinal diamond pips on ring
      const pip = 3.2 * Math.min(invZ, 2.1);
      ctx.fillStyle = `rgba(255, 212, 108, ${(0.72 + pulse * 0.25).toFixed(3)})`;
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI * 0.5;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        ctx.beginPath();
        ctx.moveTo(px, py - pip);
        ctx.lineTo(px + pip, py);
        ctx.lineTo(px, py + pip);
        ctx.lineTo(px - pip, py);
        ctx.closePath();
        ctx.fill();
      }

      // Subtle overhead TARGET tag
      const fontSize = HB.Math.clamp(9.5 * Math.min(invZ, 2.1), 9, 18);
      ctx.font = HB.Draw.monoFont(800, fontSize);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = `rgba(255, 214, 118, ${(0.76 + pulse * 0.2).toFixed(3)})`;
      ctx.fillText(`TARGET · ${freighter.shortTag || 'CVY'}`, 0, -r - 4 * Math.min(invZ, 2.0));
      ctx.restore();
    },

    /** Screen-edge directional chevron whenever an enemy, Siege Bastion, or allied wingman leaves the viewport */
    _drawOffscreenTargetIndicator(ctx, player, targetShip, camera, world, placedIndicators) {
      if (
        player &&
        typeof targetShip.isCloakedFrom === 'function' &&
        targetShip.isCloakedFrom(player.team)
      ) {
        return;
      }
      const isSiegeBastion = Boolean(targetShip.isSiegeBastion);
      if (targetShip.isOrbitalBase && !isSiegeBastion && (!world || world.lockedTarget !== targetShip)) {
        return;
      }
      const screenPos = camera.worldToScreen(targetShip.body.x, targetShip.body.y);
      const isFreighter = Boolean(targetShip.isFreighter);
      const isRaidObjective = Boolean(
        isFreighter && world && world.convoy && world.convoy.active && world.convoy.side === 'raid'
      );
      const margin = isRaidObjective || isSiegeBastion ? 54 : 44;

      if (
        screenPos.x >= margin &&
        screenPos.x <= this.width - margin &&
        screenPos.y >= margin &&
        screenPos.y <= this.height - margin
      ) {
        return;
      }

      const cx = this.width * 0.5;
      const cy = this.height * 0.5;
      const dx = screenPos.x - cx;
      const dy = screenPos.y - cy;
      const angle = Math.atan2(dy, dx);

      const maxX = cx - margin;
      const maxY = cy - margin;
      const scaleX = Math.abs(dx) > 0.001 ? maxX / Math.abs(dx) : Infinity;
      const scaleY = Math.abs(dy) > 0.001 ? maxY / Math.abs(dy) : Infinity;
      const t = Math.min(scaleX, scaleY);

      let ix = cx + dx * t;
      let iy = cy + dy * t;
      if (Array.isArray(placedIndicators)) {
        const onVerticalEdge = scaleX <= scaleY;
        const step = onVerticalEdge ? 34 : 52;
        const collides = (px, py) => {
          for (let k = 0; k < placedIndicators.length; k++) {
            const p = placedIndicators[k];
            if (Math.abs(px - p.x) < 40 && Math.abs(py - p.y) < 30) return true;
          }
          return false;
        };
        if (collides(ix, iy)) {
          for (let attempt = 1; attempt <= 8; attempt++) {
            const sign = attempt % 2 === 1 ? 1 : -1;
            const mult = Math.ceil(attempt / 2);
            const nx = onVerticalEdge ? ix : HB.Math.clamp(ix + sign * mult * step, margin, this.width - margin);
            const ny = onVerticalEdge ? HB.Math.clamp(iy + sign * mult * step, margin, this.height - margin) : iy;
            if (!collides(nx, ny)) {
              ix = nx;
              iy = ny;
              break;
            }
          }
        }
        placedIndicators.push({ x: ix, y: iy });
      }
      const distance = Math.round(
        HB.Math.dist(player.body.x, player.body.y, targetShip.body.x, targetShip.body.y)
      );

      // Orbital Siege: prominent faction-colored Bastion objective indicator
      if (isSiegeBastion) {
        const isAllyB = targetShip.team === player.team;
        const pulse = 0.5 + 0.5 * Math.sin(Date.now() * 0.0075);
        const colMain = isAllyB ? '#4cc9f0' : '#ff7043';
        const colLight = isAllyB ? '#a6f0ff' : '#ffbfa8';
        ctx.save();
        ctx.translate(ix, iy);

        const haloR = 13 + pulse * 3.5;
        ctx.strokeStyle = isAllyB
          ? rgba(RGB.PLAYER, 0.35 + pulse * 0.45)
          : rgba(RGB.CRIT, 0.38 + pulse * 0.45);
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * HB.Math.TWO_PI + Math.PI / 8;
          const ox = Math.cos(a) * haloR;
          const oy = Math.sin(a) * haloR;
          if (k === 0) ctx.moveTo(ox, oy);
          else ctx.lineTo(ox, oy);
        }
        ctx.closePath();
        ctx.stroke();

        ctx.fillStyle = isAllyB ? 'rgba(76, 201, 240, 0.25)' : 'rgba(255, 112, 67, 0.28)';
        ctx.strokeStyle = colMain;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * HB.Math.TWO_PI + Math.PI / 8;
          const ox = Math.cos(a) * 8.5;
          const oy = Math.sin(a) * 8.5;
          if (k === 0) ctx.moveTo(ox, oy);
          else ctx.lineTo(ox, oy);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.save();
        ctx.rotate(angle);
        ctx.fillStyle = colMain;
        ctx.beginPath();
        ctx.moveTo(16.5, 0);
        ctx.lineTo(9.5, 4.5);
        ctx.lineTo(11.5, 0);
        ctx.lineTo(9.5, -4.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        const labelY = iy > this.height - 76 ? -24 : 21;
        ctx.font = HB.Draw.monoFont(800, 9.5);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = colLight;
        ctx.fillText(isAllyB ? 'DEFEND · BASTION' : 'TARGET · BASTION', 0, labelY);
        ctx.font = HB.Draw.monoFont(700, 9.5);
        ctx.fillStyle = '#e7eef7';
        ctx.fillText(`${distance}m`, 0, labelY + (iy > this.height - 76 ? -12 : 12));
        ctx.restore();
        return;
      }

      // Convoy RAID mode: pulsing amber TARGET · CONVOY diamond chevron + distance readout
      if (isRaidObjective) {
        const pulse = 0.5 + 0.5 * Math.sin(Date.now() * 0.0085 + (targetShip.body.x || 0) * 0.02);
        ctx.save();
        ctx.translate(ix, iy);

        // Pulsing outer amber diamond halo
        const haloR = 12 + pulse * 4;
        ctx.strokeStyle = `rgba(255, 188, 66, ${(0.35 + pulse * 0.45).toFixed(3)})`;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(0, -haloR);
        ctx.lineTo(haloR, 0);
        ctx.lineTo(0, haloR);
        ctx.lineTo(-haloR, 0);
        ctx.closePath();
        ctx.stroke();

        // Crisp inner amber diamond + directional tip
        ctx.fillStyle = 'rgba(255, 180, 56, 0.28)';
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.lineTo(8, 0);
        ctx.lineTo(0, 8);
        ctx.lineTo(-8, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.save();
        ctx.rotate(angle);
        ctx.fillStyle = '#ffbe42';
        ctx.beginPath();
        ctx.moveTo(16, 0);
        ctx.lineTo(9, 4.5);
        ctx.lineTo(11, 0);
        ctx.lineTo(9, -4.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // Crisp TARGET · CONVOY + distance readout clamped comfortably inside screen edges
        const labelY = iy > this.height - 76 ? -24 : 21;
        ctx.font = HB.Draw.monoFont(800, 9.5);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffd670';
        ctx.fillText(`TARGET · CONVOY`, 0, labelY);
        ctx.font = HB.Draw.monoFont(700, 9.5);
        ctx.fillStyle = '#fff0c2';
        ctx.fillText(`${targetShip.shortTag || 'CVY'} · ${distance}m`, 0, labelY + 11);
        ctx.restore();
        return;
      }

      const isAlly = targetShip.team === player.team;
      const isCruiser = targetShip.def && targetShip.def.shipClass === 'Cruiser';
      const isFrigate = targetShip.def && targetShip.def.shipClass === 'Frigate';
      const isCorvette = targetShip.def && targetShip.def.shipClass === 'Corvette';
      const mobBoost = this.mobilePerfMode && !isAlly ? 1.32 : this.mobilePerfMode ? 1.15 : 1.0;
      const chevScale =
        (isCruiser ? 1.82 : isFrigate ? 1.54 : isCorvette ? 1.28 : isFreighter ? 1.1 : isAlly ? 0.88 : 1.0) *
        mobBoost;

      ctx.save();
      ctx.translate(ix, iy);

      // Directional chevron (gold for Freighters, cyan-mint for friendly wingmen, red for enemies)
      ctx.save();
      ctx.rotate(angle);
      ctx.fillStyle = isFreighter
        ? '#f4b942'
        : isAlly
          ? 'rgba(82, 229, 183, 0.86)'
          : '#ff5252';
      ctx.beginPath();
      ctx.moveTo(12 * chevScale, 0);
      ctx.lineTo(-7 * chevScale, 7 * chevScale);
      ctx.lineTo(-3 * chevScale, 0);
      ctx.lineTo(-7 * chevScale, -7 * chevScale);
      ctx.closePath();
      ctx.fill();
      if (this.mobilePerfMode) {
        ctx.strokeStyle = 'rgba(5, 10, 18, 0.92)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      ctx.restore();

      // Distance tag (crisp high-contrast badge on mobile 6" screens)
      const labelText = isFreighter ? `${targetShip.shortTag || 'CVY'} ${distance}m` : `${distance}m`;
      const labelY = iy > this.height - 56 ? -18 : 20;
      ctx.font = HB.Draw.monoFont(this.mobilePerfMode ? 800 : 700, this.mobilePerfMode ? 11 : 10);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (this.mobilePerfMode) {
        const tw = ctx.measureText(labelText).width + 8;
        ctx.fillStyle = 'rgba(6, 12, 22, 0.78)';
        ctx.fillRect(-tw * 0.5, labelY - 7, tw, 14);
      }
      ctx.fillStyle = isFreighter ? '#ffd166' : isAlly ? '#9ff2d8' : '#f4f8ff';
      ctx.fillText(labelText, 0, labelY);
      ctx.restore();
    },

    /** Mobile-only compact screen-edge threat pips for off-screen incoming hostile missiles/torpedoes */
    _drawMobileMissileEdgeAlerts(ctx, player, projectiles, camera) {
      if (!this.mobilePerfMode || !player || !player.alive || !projectiles || projectiles.length === 0) {
        return;
      }
      const threats = [];
      for (let i = 0; i < projectiles.length; i++) {
        const pr = projectiles[i];
        if (!pr || !pr.alive || pr.team === player.team) continue;
        const w = pr.weaponDef;
        if (!w || (!w.homing && !w.interceptable && !w.isPlasmaTorpedo)) continue;
        const d = HB.Math.dist(player.body.x, player.body.y, pr.x, pr.y);
        if (d > 1600) continue;
        const sp = camera.worldToScreen(pr.x, pr.y);
        const margin = 26;
        if (sp.x >= margin && sp.x <= this.width - margin && sp.y >= margin && sp.y <= this.height - margin) {
          continue;
        }
        threats.push({ pr, sp, d });
      }
      if (threats.length === 0) return;
      threats.sort((a, b) => a.d - b.d);

      const maxShown = Math.min(3, threats.length);
      const cx = this.width * 0.5;
      const cy = this.height * 0.5;
      const pulse = 0.55 + 0.45 * Math.sin(performance.now() * 0.018);

      for (let i = 0; i < maxShown; i++) {
        const { sp } = threats[i];
        const dx = sp.x - cx;
        const dy = sp.y - cy;
        const ang = Math.atan2(dy, dx);
        const margin = 26;
        const maxX = cx - margin;
        const maxY = cy - margin;
        const t = Math.min(
          Math.abs(dx) > 0.001 ? maxX / Math.abs(dx) : Infinity,
          Math.abs(dy) > 0.001 ? maxY / Math.abs(dy) : Infinity
        );
        const ex = cx + dx * t;
        const ey = cy + dy * t;

        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(ang);
        ctx.fillStyle = `rgba(255, 138, 61, ${(0.62 + pulse * 0.36).toFixed(3)})`;
        ctx.strokeStyle = 'rgba(10, 14, 22, 0.9)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(9, 0);
        ctx.lineTo(-5, 5.5);
        ctx.lineTo(-2.5, 0);
        ctx.lineTo(-5, -5.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    },

    /** Mobile-only subtle diegetic Hull (left arc) & Boost (right arc) gauges orbiting the player Fighter */
    _drawMobileDiegeticArcs(ctx, player, camera) {
      if (!this.mobilePerfMode || !player || !player.alive) return;
      const hullFrac = HB.Math.clamp(player.hull / Math.max(1, player.maxHull || 1), 0, 1);
      const boostFrac = HB.Math.clamp(
        (player.boostFuel || 0) / Math.max(1, player.maxBoostFuel || 100),
        0,
        1
      );
      const effZoom = Math.max(camera && camera.getEffectiveZoom ? camera.getEffectiveZoom() : 0.4, 0.25);
      // Keep arc visually consistent (~26px screen radius) even in WIDE zoom
      const arcR = Math.max((player.body.radius || 22) * 1.45, 27 / effZoom);
      const lw = HB.Math.clamp(2.8 / effZoom, 3.0, 9.5);
      const span = 1.12; // ~64 deg sweep per side

      const hullAlpha = hullFrac < 0.99 ? 0.86 : 0.22;
      const boostAlpha = player.boosting || boostFrac < 0.98 ? 0.84 : 0.20;
      const hullColor =
        hullFrac <= 0.30 ? '#ff5252' : hullFrac <= 0.60 ? '#ffb84d' : '#3ee6a8';
      const boostColor = boostFrac < 0.14 ? '#ff7043' : '#5ce1ff';

      ctx.save();
      ctx.translate(player.body.x, player.body.y);
      ctx.lineCap = 'round';
      ctx.lineWidth = lw;

      // Left arc: Hull (centered at PI, filling bottom-to-top)
      const hStart = Math.PI - span * 0.5;
      const hEnd = Math.PI + span * 0.5;
      ctx.strokeStyle = `rgba(10, 18, 30, ${(hullAlpha * 0.55).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(0, 0, arcR, hStart, hEnd);
      ctx.stroke();

      if (hullFrac > 0.01) {
        ctx.strokeStyle = hullColor;
        ctx.globalAlpha = hullAlpha;
        ctx.beginPath();
        ctx.arc(0, 0, arcR, hStart, hStart + span * hullFrac);
        ctx.stroke();
      }

      // Right arc: Boost fuel (centered at 0, filling bottom-to-top)
      ctx.globalAlpha = 1;
      const bBottom = span * 0.5;
      const bTop = -span * 0.5;
      ctx.strokeStyle = `rgba(10, 18, 30, ${(boostAlpha * 0.55).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(0, 0, arcR, bTop, bBottom);
      ctx.stroke();

      if (boostFrac > 0.01) {
        ctx.strokeStyle = boostColor;
        ctx.globalAlpha = boostAlpha;
        ctx.beginPath();
        ctx.arc(0, 0, arcR, bBottom - span * boostFrac, bBottom);
        ctx.stroke();
      }

      ctx.restore();
    },

    /** Screen-edge Starbase destination cue in Convoy Escort */
    _drawOffscreenStarbaseIndicator(ctx, player, starbase, camera) {
      const screenPos = camera.worldToScreen(starbase.x, starbase.y);
      const margin = 48;
      if (
        screenPos.x >= margin &&
        screenPos.x <= this.width - margin &&
        screenPos.y >= margin &&
        screenPos.y <= this.height - margin
      ) {
        return;
      }

      const cx = this.width * 0.5;
      const cy = this.height * 0.5;
      const dx = screenPos.x - cx;
      const dy = screenPos.y - cy;
      const maxX = cx - margin;
      const maxY = cy - margin;
      const scaleX = Math.abs(dx) > 0.001 ? maxX / Math.abs(dx) : Infinity;
      const scaleY = Math.abs(dy) > 0.001 ? maxY / Math.abs(dy) : Infinity;
      const t = Math.min(scaleX, scaleY);
      const ix = cx + dx * t;
      const iy = cy + dy * t;
      const distance = Math.round(HB.Math.dist(player.body.x, player.body.y, starbase.x, starbase.y));

      ctx.save();
      ctx.translate(ix, iy);
      ctx.strokeStyle = '#52e5b7';
      ctx.fillStyle = 'rgba(82, 229, 183, 0.2)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * HB.Math.TWO_PI + Math.PI / 8;
        const px = Math.cos(a) * 9;
        const py = Math.sin(a) * 9;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.font = HB.Draw.monoFont(700, 9.5);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#7bf5ce';
      ctx.fillText(`BASE ${(distance / 1000).toFixed(1)}km`, 0, 20);
      ctx.restore();
    },

    /**
     * Render crisp bottom-right 1984 OVA Cockpit CRT Tactical Sector Radar (<canvas id="sector-radar">).
     * Plots: Asteroids (muted gray), Route line, Starbase (emerald octagon),
     * Freighters (gold squares), Allies (cyan), Enemies (red), and Player (bright white arrow).
     */
    renderSectorRadar(radarCanvas, world) {
      if (!radarCanvas || !world || !world.player) return;
      const ctx = radarCanvas.getContext('2d');
      if (!ctx) return;

      const baseW = Number(radarCanvas._logicalW || radarCanvas.width) || 168;
      const baseH = Number(radarCanvas._logicalH || radarCanvas.height) || 168;
      radarCanvas._logicalW = baseW;
      radarCanvas._logicalH = baseH;
      const radarMaxDpr = this.mobilePerfMode ? 1.5 : 3;
      const { dpr } = HB.Draw.ensureHiDPI(radarCanvas, baseW, baseH, radarMaxDpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const w = baseW;
      const h = baseH;
      const cx = w * 0.5;
      const cy = h * 0.5;
      const rRad = Math.min(cx, cy) - 6;
      const player = world.player;
      const isConvoy = Boolean(world.convoy && world.convoy.active);
      const hasPlanets = Boolean(world.planets && world.planets.length > 0);
      const baseRadarRange = isConvoy ? 4600 : hasPlanets ? 4200 : 3200;
      let maxContactDist = Math.max(baseRadarRange, (player.sensorDetectRange || 1800) * 1.15);
      const ships = world.ships || [];
      for (let i = 0; i < ships.length; i++) {
        const s = ships[i];
        if (!s || !s.alive || s === player || s.isOrbitalBase || s.detectedByPlayer === false) continue;
        const d = HB.Math.dist(player.body.x, player.body.y, s.body.x, s.body.y);
        if (d > maxContactDist) maxContactDist = d;
      }
      const radarRange = Math.min(13500, Math.max(baseRadarRange, Math.ceil((maxContactDist * 1.1) / 500) * 500));
      world.radarRange = radarRange;
      const scale = rRad / radarRange;

      ctx.clearRect(0, 0, w, h);

      // Circular 1984 OVA CRT radar scope backdrop + subtle phosphor sweep
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, rRad, 0, HB.Math.TWO_PI);
      ctx.fillStyle = 'rgba(6, 12, 24, 0.90)';
      ctx.fill();
      ctx.clip();

      const sweepAng = ((typeof performance !== 'undefined' ? performance.now() : 0) * 0.0011) % HB.Math.TWO_PI;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, rRad, sweepAng - 0.52, sweepAng);
      ctx.closePath();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.075)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.24)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(sweepAng) * rRad, cy + Math.sin(sweepAng) * rRad);
      ctx.stroke();
      ctx.restore();

      const toRadar = (wx, wy) => ({
        x: cx + (wx - player.body.x) * scale,
        y: cy + (wy - player.body.y) * scale
      });

      // 0. True-to-Scale Planet Disc & Atmosphere Horizon on Radar (underneath grid & contacts!)
      if (hasPlanets) {
        for (let i = 0; i < world.planets.length; i++) {
          const pl = world.planets[i];
          if (!pl) continue;
          const pt = toRadar(pl.x, pl.y);
          const pr = pl.radius * scale;
          const atmPr = (pl.atmosphereRadius || pl.radius + 1700) * scale;

          // Subtle midnight-indigo planetary body fill
          const pGrad = ctx.createRadialGradient(
            pt.x + (pl.sunDirX || -0.6) * pr * 0.45,
            pt.y + (pl.sunDirY || -0.78) * pr * 0.45,
            pr * 0.1,
            pt.x,
            pt.y,
            pr * 1.15
          );
          pGrad.addColorStop(0, 'rgba(46, 114, 158, 0.52)');
          pGrad.addColorStop(0.55, 'rgba(20, 46, 82, 0.62)');
          pGrad.addColorStop(1, 'rgba(8, 16, 36, 0.78)');
          ctx.fillStyle = pGrad;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pr, 0, HB.Math.TWO_PI);
          ctx.fill();

          // Luminous cyan planetary horizon limb
          ctx.strokeStyle = 'rgba(92, 214, 255, 0.72)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pr, 0, HB.Math.TWO_PI);
          ctx.stroke();

          // Dashed upper-atmosphere re-entry threshold ring
          ctx.strokeStyle = 'rgba(255, 174, 96, 0.42)';
          ctx.lineWidth = 1.0;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, atmPr, 0, HB.Math.TWO_PI);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      // Concentric range rings & crosshairs
      ctx.strokeStyle = 'rgba(138, 174, 214, 0.14)';
      ctx.lineWidth = 1;
      for (let ring = 1; ring <= 3; ring++) {
        ctx.beginPath();
        ctx.arc(cx, cy, (rRad * ring) / 3, 0, HB.Math.TWO_PI);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(cx - rRad, cy);
      ctx.lineTo(cx + rRad, cy);
      ctx.moveTo(cx, cy - rRad);
      ctx.lineTo(cx, cy + rRad);
      ctx.stroke();

      // 0b. Live Player Emission / Detectability Signature Ring (COLD cyan / THRUST sky / HOT orange-red)
      if (player.alive && player.sensorDetectRange > 0) {
        const sigR = Math.min(rRad - 2, Math.max(8, player.sensorDetectRange * scale));
        const sigState = player.sensorState || 'cold';
        ctx.save();
        if (sigState === 'hot') {
          ctx.fillStyle = 'rgba(251, 146, 60, 0.07)';
          ctx.beginPath();
          ctx.arc(cx, cy, sigR, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.strokeStyle = 'rgba(251, 146, 60, 0.85)';
          ctx.lineWidth = 1.45;
          ctx.setLineDash([6, 3]);
        } else if (sigState === 'thrust') {
          ctx.strokeStyle = 'rgba(125, 211, 252, 0.58)';
          ctx.lineWidth = 1.15;
          ctx.setLineDash([4, 4]);
        } else {
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.48)';
          ctx.lineWidth = 1.1;
          ctx.setLineDash([2.5, 3.5]);
        }
        ctx.beginPath();
        ctx.arc(cx, cy, sigR, 0, HB.Math.TWO_PI);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      const clampToEdge = (rx, ry, pad) => {
        const dx = rx - cx;
        const dy = ry - cy;
        const d = Math.hypot(dx, dy);
        const maxR = rRad - (pad || 5);
        if (d <= maxR || d < 0.001) return { x: rx, y: ry, clamped: false };
        return { x: cx + (dx / d) * maxR, y: cy + (dy / d) * maxR, clamped: true };
      };

      // 1. Convoy Route dashed line
      if (isConvoy && world.convoy.waypoints && world.convoy.waypoints.length >= 2) {
        const wps = world.convoy.waypoints;
        ctx.strokeStyle = 'rgba(244, 185, 66, 0.34)';
        ctx.lineWidth = 1.25;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        for (let i = 0; i < wps.length; i++) {
          const pt = toRadar(wps[i].x, wps[i].y);
          if (i === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // 2. Asteroids (muted slate gray circles)
      if (world.asteroids && world.asteroids.length > 0) {
        for (let i = 0; i < world.asteroids.length; i++) {
          const ast = world.asteroids[i];
          if (!ast || !ast.alive) continue;
          const pt = toRadar(ast.body.x, ast.body.y);
          if (HB.Math.distSq(pt.x, pt.y, cx, cy) > (rRad + 12) * (rRad + 12)) continue;
          const ar = Math.max(1.8, ast.radius * scale);
          ctx.fillStyle = ast.indestructible
            ? 'rgba(126, 146, 170, 0.58)'
            : 'rgba(138, 130, 120, 0.44)';
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, ar, 0, HB.Math.TWO_PI);
          ctx.fill();
        }
      }

      // 3. Friendly Starbase (emerald octagon — clamped to radar rim if distant!)
      if (isConvoy && world.convoy.starbase) {
        const sb = world.convoy.starbase;
        const rawPt = toRadar(sb.x, sb.y);
        const pt = clampToEdge(rawPt.x, rawPt.y, 7);
        if (!pt.clamped) {
          ctx.strokeStyle = 'rgba(82, 229, 183, 0.42)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, Math.max(6, sb.safetyRadius * scale), 0, HB.Math.TWO_PI);
          ctx.stroke();
        }
        ctx.fillStyle = '#52e5b7';
        ctx.strokeStyle = '#d9fff3';
        ctx.lineWidth = 1;
        ctx.beginPath();
        const octR = pt.clamped ? 4.5 : 5.5;
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * HB.Math.TWO_PI + Math.PI / 8;
          const ox = pt.x + Math.cos(a) * octR;
          const oy = pt.y + Math.sin(a) * octR;
          if (k === 0) ctx.moveTo(ox, oy);
          else ctx.lineTo(ox, oy);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // 4. Ships (Respect thermal scanner detection; draw 4s ghost rings when contacts go dark!)
      for (let i = 0; i < ships.length; i++) {
        const sh = ships[i];
        if (!sh || !sh.alive || sh.isPlayer) continue;

        if (sh.detectedByPlayer === false) {
          if (sh.lastKnownPlayerPos && sh.lastKnownPlayerPos.age < 4.0) {
            const gPt = toRadar(sh.lastKnownPlayerPos.x, sh.lastKnownPlayerPos.y);
            if (HB.Math.distSq(gPt.x, gPt.y, cx, cy) <= (rRad - 2) * (rRad - 2)) {
              const fade = HB.Math.clamp(1 - sh.lastKnownPlayerPos.age / 4.0, 0, 1);
              ctx.strokeStyle = rgba(RGB.ORANGE, 0.72 * fade);
              ctx.lineWidth = 1.1;
              ctx.beginPath();
              ctx.arc(gPt.x, gPt.y, 3.6, 0, HB.Math.TWO_PI);
              ctx.stroke();
            }
          }
          continue;
        }

        const rawPt = toRadar(sh.body.x, sh.body.y);
        const shouldClamp = Boolean(
          sh.isFreighter || sh.isSiegeBastion || (sh.team === 'union' && sh.isOrbitalBase)
        );
        const pt = shouldClamp ? clampToEdge(rawPt.x, rawPt.y, 6) : rawPt;
        if (!shouldClamp && HB.Math.distSq(pt.x, pt.y, cx, cy) > (rRad - 2) * (rRad - 2)) {
          continue;
        }

        if (sh.isFreighter) {
          ctx.fillStyle = '#ffd166';
          ctx.strokeStyle = '#141a24';
          ctx.lineWidth = 1;
          ctx.fillRect(pt.x - 3.2, pt.y - 3.2, 6.4, 6.4);
          ctx.strokeRect(pt.x - 3.2, pt.y - 3.2, 6.4, 6.4);
        } else if (sh.team === 'union' && sh.isOrbitalBase) {
          const hostileP = Boolean(sh._diplomacy && sh._diplomacy.unionHostileToPlayer);
          const octR = pt.clamped ? 4.6 : 5.8;
          ctx.fillStyle = hostileP ? '#f97316' : '#34d399';
          ctx.strokeStyle = hostileP ? '#fecaca' : '#d1fae5';
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          for (let k = 0; k < 8; k++) {
            const a = (k / 8) * HB.Math.TWO_PI + Math.PI / 8;
            const ox = pt.x + Math.cos(a) * octR;
            const oy = pt.y + Math.sin(a) * octR;
            if (k === 0) ctx.moveTo(ox, oy);
            else ctx.lineTo(ox, oy);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (sh.isSiegeBastion) {
          const isAllyB = sh.team === player.team;
          const octR = pt.clamped ? 4.8 : 6.0;
          ctx.fillStyle = isAllyB ? '#4cc9f0' : '#ff5c4d';
          ctx.strokeStyle = isAllyB ? '#d9fbff' : '#ffd8cc';
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          for (let k = 0; k < 8; k++) {
            const a = (k / 8) * HB.Math.TWO_PI + Math.PI / 8;
            const ox = pt.x + Math.cos(a) * octR;
            const oy = pt.y + Math.sin(a) * octR;
            if (k === 0) ctx.moveTo(ox, oy);
            else ctx.lineTo(ox, oy);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (sh.isOrbitalBase) {
          const dSz =
            sh.def.baseTier === 'bastion' ? 5.2 : sh.def.baseTier === 'outpost' ? 3.8 : 2.7;
          ctx.fillStyle = '#c084fc';
          ctx.strokeStyle = '#ffb347';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(pt.x, pt.y - dSz);
          ctx.lineTo(pt.x + dSz, pt.y);
          ctx.lineTo(pt.x, pt.y + dSz);
          ctx.lineTo(pt.x - dSz, pt.y);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (sh.team === 'union') {
          if (typeof sh.isCloakedFrom === 'function' && sh.isCloakedFrom(player.team)) continue;
          const hostileP = Boolean(sh._diplomacy && sh._diplomacy.unionHostileToPlayer);
          ctx.fillStyle = hostileP ? '#fb923c' : '#34d399';
          ctx.beginPath();
          const rad =
            sh.def.shipClass === 'Cruiser'
              ? 6.2
              : sh.def.shipClass === 'Destroyer'
                ? 5.4
                : sh.def.shipClass === 'Frigate'
                  ? 4.8
                  : sh.def.shipClass === 'Corvette'
                    ? 3.6
                    : 2.6;
          ctx.arc(pt.x, pt.y, rad, 0, HB.Math.TWO_PI);
          ctx.fill();
        } else if (sh.team === player.team) {
          ctx.fillStyle = sh.cloaked ? '#a78bfa' : '#4cc9f0';
          ctx.beginPath();
          const rad =
            sh.def.shipClass === 'Cruiser'
              ? 6.0
              : sh.def.shipClass === 'Destroyer'
                ? 5.3
                : sh.def.shipClass === 'Frigate'
                  ? 4.8
                  : sh.def.shipClass === 'Corvette'
                    ? 3.4
                    : 2.5;
          ctx.arc(pt.x, pt.y, rad, 0, HB.Math.TWO_PI);
          ctx.fill();
        } else {
          if (typeof sh.isCloakedFrom === 'function' && sh.isCloakedFrom(player.team)) continue;
          ctx.fillStyle = '#ef5350';
          ctx.beginPath();
          const rad =
            sh.def.shipClass === 'Cruiser'
              ? 6.6
              : sh.def.shipClass === 'Destroyer'
                ? 5.8
                : sh.def.shipClass === 'Frigate'
                  ? 5.2
                  : sh.def.shipClass === 'Corvette'
                    ? 3.8
                    : 2.7;
          ctx.arc(pt.x, pt.y, rad, 0, HB.Math.TWO_PI);
          ctx.fill();
          // Brief expanding contact acquisition ripple when a dark contact flares onto scanners
          if ((sh.radarPingFlash || 0) > 0.02) {
            const p = 1 - sh.radarPingFlash;
            ctx.strokeStyle = `rgba(255, 196, 148, ${(sh.radarPingFlash * 0.85).toFixed(3)})`;
            ctx.lineWidth = 1.25;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, rad + 2 + p * 10, 0, HB.Math.TWO_PI);
            ctx.stroke();
          }
        }

        if (world.lockedTarget && sh === world.lockedTarget) {
          ctx.strokeStyle = '#ff9c9a';
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 7.2, 0, HB.Math.TWO_PI);
          ctx.stroke();
        }
      }

      // 5. Player (bright white directional arrow at radar center)
      if (player.alive) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(player.body.angle);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(6.5, 0);
        ctx.lineTo(-4.2, 4.0);
        ctx.lineTo(-2.2, 0);
        ctx.lineTo(-4.2, -4.0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();

      // Crisp radar rim border
      ctx.strokeStyle = 'rgba(148, 175, 206, 0.36)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, rRad, 0, HB.Math.TWO_PI);
      ctx.stroke();
    }
  };

  Object.assign(HB.Renderer.prototype, mixinMethods);

  HB.RenderTactical = {
    methods: mixinMethods
  };
})(window);
