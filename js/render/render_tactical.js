(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  if (!HB.Renderer) return;
  const INK = HB.Palette.INK;
  const RGB = HB.Palette.RGB;
  const rgba = HB.Color.rgba;

  // =========================================================================
  // Shared Option A Tactical Range & Firing-Arc Renderer (Combat + Range Finder)
  // Clean state-colored range outlines: zero interior fill bleed, zero hull-rim holsters.
  // =========================================================================
  const ARC_STATE_COLORS = {
    ready: { hex: '#22e58a', rgb: '34, 229, 138' },
    reload: { hex: '#f59e0b', rgb: '245, 158, 11' },
    offline: { hex: '#f43f5e', rgb: '244, 63, 94' },
    ion_fried: { hex: '#c084fc', rgb: '192, 132, 252' }
  };

  function normAngleRad(a) {
    let x = a;
    while (x > Math.PI) x -= Math.PI * 2;
    while (x <= -Math.PI) x += Math.PI * 2;
    return x;
  }

  function groupShortTag(grp) {
    if (grp === 'primary') return 'LMB';
    if (grp === 'secondary') return 'RMB';
    if (grp === 'secondary_bank') return 'MMB';
    if (grp === 'auto' || grp === 'steady') return 'PD';
    return 'WEP';
  }

  function groupSortRank(grp) {
    if (grp === 'secondary_bank') return 0;
    if (grp === 'primary') return 1;
    if (grp === 'secondary') return 2;
    return 3;
  }

  /**
   * Compute merged angular coverage intervals on [-PI, PI] (or fullCircle when >= 345 deg).
   */
  function mergeAngularIntervals(intervals) {
    if (!intervals || intervals.length === 0) return { fullCircle: false, arcs: [] };
    const pieces = [];
    for (let i = 0; i < intervals.length; i++) {
      const iv = intervals[i];
      const w = Math.max(0, iv.width || 0);
      if (w >= Math.PI * 1.92) {
        return { fullCircle: true, arcs: [{ a0: 0, a1: Math.PI * 2, center: 0, width: Math.PI * 2 }] };
      }
      const c = normAngleRad(iv.center || 0);
      let s = c - w * 0.5;
      let e = c + w * 0.5;
      if (s < -Math.PI) {
        pieces.push([s + Math.PI * 2, Math.PI]);
        pieces.push([-Math.PI, e]);
      } else if (e > Math.PI) {
        pieces.push([s, Math.PI]);
        pieces.push([-Math.PI, e - Math.PI * 2]);
      } else {
        pieces.push([s, e]);
      }
    }
    pieces.sort((a, b) => a[0] - b[0]);
    const merged = [];
    for (let i = 0; i < pieces.length; i++) {
      const cur = pieces[i];
      if (!merged.length || cur[0] > merged[merged.length - 1][1] + 0.04) {
        merged.push([cur[0], cur[1]]);
      } else {
        merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], cur[1]);
      }
    }
    // Check wrap-around merge across -PI / +PI
    if (merged.length > 1 && merged[0][0] <= -Math.PI + 0.04 && merged[merged.length - 1][1] >= Math.PI - 0.04) {
      const first = merged.shift();
      const last = merged[merged.length - 1];
      last[1] = first[1] + Math.PI * 2;
    }
    let totalSpan = 0;
    for (let i = 0; i < merged.length; i++) totalSpan += merged[i][1] - merged[i][0];
    if (totalSpan >= Math.PI * 1.92) {
      return { fullCircle: true, arcs: [{ a0: 0, a1: Math.PI * 2, center: 0, width: Math.PI * 2 }] };
    }
    return {
      fullCircle: false,
      arcs: merged.map((seg) => ({
        a0: seg[0],
        a1: seg[1],
        center: (seg[0] + seg[1]) * 0.5,
        width: seg[1] - seg[0]
      }))
    };
  }

  function evaluateSlotGroupState(slots, ship, controlGroup) {
    if (!slots || slots.length === 0) return { state: 'ready', frac: 1, tagSuffix: 'RDY' };

    let allOffline = true;
    let maxReboot = 0;
    for (let i = 0; i < slots.length; i++) {
      if (!slots[i].offline) {
        allOffline = false;
      } else {
        maxReboot = Math.max(maxReboot, slots[i].rebootProgress || 0);
      }
    }
    if (allOffline) {
      return { state: 'offline', frac: HB.Math.clamp(maxReboot, 0, 1), tagSuffix: 'OFFLINE' };
    }

    const online = slots.filter((s) => !s.offline);
    let allIonFried = true;
    let minIonRem = Infinity;
    for (let i = 0; i < online.length; i++) {
      const rem = online[i].ionFriedTimer || 0;
      if (rem <= 0.05) {
        allIonFried = false;
      } else if (rem < minIonRem) {
        minIonRem = rem;
      }
    }
    if (allIonFried && isFinite(minIonRem)) {
      return {
        state: 'ion_fried',
        frac: HB.Math.clamp(minIonRem / 6.0, 0.05, 1),
        tagSuffix: 'ION'
      };
    }

    // Secondary capacitor bank uses single-source-of-truth readiness (lockout, shot/ignite cost & tap cadence)
    if (controlGroup === 'secondary_bank' && ship && typeof ship.secCapMax === 'number' && ship.secCapMax > 0) {
      const evalSec = HB.WeaponBattery && HB.WeaponBattery.evaluateSecondaryBankReadiness;
      const r =
        typeof ship.getSecondaryBankReadiness === 'function'
          ? ship.getSecondaryBankReadiness(online)
          : evalSec
            ? evalSec(ship, online)
            : null;
      if (r) {
        return r.ready
          ? { state: 'ready', frac: 1, tagSuffix: 'RDY' }
          : { state: 'reload', frac: r.frac, tagSuffix: `${Math.round(r.frac * 100)}%` };
      }
    }

    // Standard primary / secondary / auto slots
    let anyReady = false;
    let bestFrac = 0;
    const cdMult = ship && typeof ship.getWeaponCooldownMult === 'function' ? ship.getWeaponCooldownMult() : 1;
    for (let i = 0; i < online.length; i++) {
      const sl = online[i];
      const w = sl.def || {};
      const isCharging = Boolean(sl.charge);
      const ready =
        isCharging ||
        ((sl.reloadTimer || 0) <= 0 &&
          (ship && typeof ship.isSlotReadyToFire === 'function'
            ? ship.isSlotReadyToFire(sl)
            : (sl.cooldownTimer || 0) <= 0));
      if (ready) {
        anyReady = true;
        bestFrac = 1;
        break;
      }
      let f = 0;
      if ((sl.reloadTimer || 0) > 0 && w.reloadTime > 0) {
        f = HB.Math.clamp(1 - sl.reloadTimer / w.reloadTime, 0, 1);
      } else if ((sl.cooldownTimer || 0) > 0) {
        const denom = Math.max(0.05, (w.cooldown || 1) * cdMult);
        f = HB.Math.clamp(1 - sl.cooldownTimer / denom, 0, 1);
      }
      if (f > bestFrac) bestFrac = f;
    }

    if (anyReady) {
      return { state: 'ready', frac: 1, tagSuffix: 'RDY' };
    }
    return {
      state: 'reload',
      frac: HB.Math.clamp(bestFrac, 0, 1),
      tagSuffix: `${Math.round(bestFrac * 100)}%`
    };
  }

  const SFB_QUADRANTS = [
    { key: 'port', center: -Math.PI * 0.5, a0: -Math.PI * 0.75, a1: -Math.PI * 0.25 },
    { key: 'fore', center: 0, a0: -Math.PI * 0.25, a1: Math.PI * 0.25 },
    { key: 'stbd', center: Math.PI * 0.5, a0: Math.PI * 0.25, a1: Math.PI * 0.75 },
    { key: 'aft', center: Math.PI, a0: Math.PI * 0.75, a1: Math.PI * 1.25 }
  ];

  function mountCoversAngle(mount, angleRad) {
    if (!mount) return false;
    const w = mount.arcWidth || 0;
    if (w >= Math.PI * 1.92) return true;
    const c = normAngleRad(mount.arcCenter || 0);
    return Math.abs(normAngleRad(angleRad - c)) <= w * 0.5 + 0.05;
  }

  function sideTagForSector(centerRad, fullCircle, spanRad) {
    if (fullCircle || spanRad >= Math.PI * 1.35) return '';
    const deg = normAngleRad(centerRad) * HB.Math.RAD_TO_DEG;
    if (deg < -35 && deg > -145) return 'PORT';
    if (deg > 35 && deg < 145) return 'STBD';
    if (Math.abs(deg) <= 35) return 'FORE';
    return 'AFT';
  }

  function weaponLabelForSlots(slots, grp, sideTag) {
    const def = slots && slots[0] ? slots[0].def : null;
    const raw = def ? def.shortName || def.name || '' : '';
    const wep = raw ? String(raw).trim().toUpperCase() : groupShortTag(grp);
    return sideTag ? `${sideTag} ${wep}` : wep;
  }

  /**
   * Build normalized Option A firing-arc descriptors from a live Player Ship.
   * Merges mirrored SFB quadrant mounts of the same weapon onto a single radius
   * (splitting cleanly by quadrant only if one flank is reloading/offline while another is ready).
   */
  function avgMountOffset(items) {
    if (!items || items.length === 0) return 0;
    let sum = 0;
    for (let i = 0; i < items.length; i++) {
      const m = items[i] && items[i].mount ? items[i].mount : items[i];
      if (!m) continue;
      sum += Math.hypot(m.x || 0, m.y || 0);
    }
    return Math.round(sum / items.length);
  }

  function angleInArcSpan(angleRad, a0, a1, fullCircle) {
    if (fullCircle) return true;
    const span = a1 - a0;
    if (span >= Math.PI * 1.92) return true;
    let d = normAngleRad(angleRad - a0);
    if (d < -0.05) d += Math.PI * 2;
    return d >= -0.05 && d <= span + 0.05;
  }

  function computeQuadrantCounts(slots, controlGroup, a0, a1, fullCircle) {
    const out = [];
    if (!Array.isArray(slots) || slots.length === 0) return out;
    const online = slots.filter(
      (sl) => sl && sl.mount && !sl.offline && !sl.sheared && (sl.ionFriedTimer || 0) <= 0
    );
    const active = online.length > 0 ? online : slots;
    for (let q = 0; q < SFB_QUADRANTS.length; q++) {
      const qDef = SFB_QUADRANTS[q];
      if (!angleInArcSpan(qDef.center, a0, a1, fullCircle)) continue;
      let cnt = 0;
      for (let i = 0; i < active.length; i++) {
        if (active[i] && mountCoversAngle(active[i].mount, qDef.center)) cnt++;
      }
      if (controlGroup === 'secondary_bank' && cnt > 3) {
        cnt = 3; // Cruiser secondary bank caps simultaneous volleys at 3 turrets
      }
      if (cnt > 0) {
        out.push({
          key: qDef.key,
          center: qDef.center,
          a0: qDef.a0,
          a1: qDef.a1,
          count: cnt
        });
      }
    }
    return out;
  }

  function summarizeQuadCounts(quadCounts) {
    let maxCount = 0;
    let minCount = Infinity;
    for (let i = 0; i < quadCounts.length; i++) {
      const c = quadCounts[i].count || 0;
      if (c > maxCount) maxCount = c;
      if (c < minCount) minCount = c;
    }
    if (quadCounts.length === 0) minCount = 0;
    return {
      maxQuadCount: maxCount,
      minQuadCount: minCount,
      uniformQuadCount: quadCounts.length > 0 && minCount === maxCount ? maxCount : 0
    };
  }

  function buildDescriptorsFromShip(ship) {
    if (!ship || !Array.isArray(ship.weapons)) return [];
    const hardpointGroups = new Map();
    const turretWeaponGroups = new Map();
    const secBankSlots = [];

    for (let i = 0; i < ship.weapons.length; i++) {
      const sl = ship.weapons[i];
      if (!sl || !sl.mount || !sl.def) continue;
      if (sl.def.isMine || !sl.def.range || sl.def.range > 20000) continue;
      const grp = sl.controlGroup || sl.mount.defaultGroup || 'primary';
      if (grp === 'secondary_bank') {
        secBankSlots.push(sl);
        continue;
      }
      const isHardpoint = sl.mount.kind === 'hardpoint';
      const rangeKey = Math.round(sl.def.range / 10) * 10;
      const wepKey = sl.def.id || sl.def.name || grp;
      if (isHardpoint) {
        const key = `${grp}|hp|${wepKey}|${rangeKey}`;
        if (!hardpointGroups.has(key)) {
          hardpointGroups.set(key, { controlGroup: grp, range: sl.def.range, slots: [] });
        }
        hardpointGroups.get(key).slots.push(sl);
      } else {
        const key = `${grp}|tur|${wepKey}|${rangeKey}`;
        if (!turretWeaponGroups.has(key)) {
          turretWeaponGroups.set(key, { controlGroup: grp, range: sl.def.range, slots: [] });
        }
        turretWeaponGroups.get(key).slots.push(sl);
      }
    }

    const out = [];

    // 1. Fixed forward hardpoints (Fighter / Bomber)
    hardpointGroups.forEach((entry) => {
      const st = evaluateSlotGroupState(entry.slots, ship, entry.controlGroup);
      const mOff = avgMountOffset(entry.slots);
      out.push({
        controlGroup: entry.controlGroup,
        isHardpoint: true,
        fullCircle: false,
        range: entry.range,
        drawRange: entry.range + mOff,
        a0: 0,
        a1: 0,
        arcCenter: 0,
        arcWidth: 0,
        state: st.state,
        frac: st.frac,
        sideTag: '',
        shortLabel: weaponLabelForSlots(entry.slots, entry.controlGroup, ''),
        statusLabel: st.tagSuffix,
        weaponName: entry.slots[0] && entry.slots[0].def ? entry.slots[0].def.name : ''
      });
    });

    // 2. Turret weapon groups: merge mirrored SFB quadrant mounts onto one clean arc per weapon
    turretWeaponGroups.forEach((entry) => {
      const slots = entry.slots;
      const mOff = avgMountOffset(slots);
      const quadStates = [];
      let coveredCount = 0;
      for (let q = 0; q < SFB_QUADRANTS.length; q++) {
        const qDef = SFB_QUADRANTS[q];
        const qSlots = [];
        for (let s = 0; s < slots.length; s++) {
          if (mountCoversAngle(slots[s].mount, qDef.center)) qSlots.push(slots[s]);
        }
        if (qSlots.length > 0) {
          coveredCount++;
          quadStates.push({
            qDef,
            slots: qSlots,
            st: evaluateSlotGroupState(qSlots, ship, entry.controlGroup)
          });
        } else {
          quadStates.push(null);
        }
      }

      // Check if all covered quadrants share the exact same readiness state -> single merged envelope!
      let uniformState = null;
      let allSame = coveredCount > 0;
      let minFrac = 1;
      for (let q = 0; q < quadStates.length; q++) {
        const qs = quadStates[q];
        if (!qs) continue;
        if (!uniformState) {
          uniformState = qs.st;
          minFrac = qs.st.frac;
        } else if (qs.st.state !== uniformState.state || Math.abs(qs.st.frac - uniformState.frac) > 0.08) {
          allSame = false;
        }
      }

      if (coveredCount === 0 || allSame) {
        const ivs = slots.map((sl) => ({
          center: sl.mount.arcCenter || 0,
          width: sl.mount.arcWidth || Math.PI * 0.5
        }));
        const merged = mergeAngularIntervals(ivs);
        const st = uniformState || evaluateSlotGroupState(slots, ship, entry.controlGroup);
        for (let m = 0; m < merged.arcs.length; m++) {
          const arc = merged.arcs[m];
          const sideTag = merged.arcs.length > 1 ? sideTagForSector(arc.center, merged.fullCircle, arc.width) : '';
          const quadCounts = computeQuadrantCounts(slots, entry.controlGroup, arc.a0, arc.a1, merged.fullCircle);
          const qSummary = summarizeQuadCounts(quadCounts);
          out.push({
            controlGroup: entry.controlGroup,
            isHardpoint: false,
            fullCircle: merged.fullCircle,
            range: entry.range,
            drawRange: entry.range + mOff,
            a0: arc.a0,
            a1: arc.a1,
            arcCenter: arc.center,
            arcWidth: arc.width,
            state: st.state,
            frac: st.state === 'reload' ? minFrac : st.frac,
            sideTag,
            shortLabel: weaponLabelForSlots(slots, entry.controlGroup, sideTag),
            statusLabel: st.tagSuffix,
            weaponName: slots[0] && slots[0].def ? slots[0].def.name : '',
            quadCounts,
            maxQuadCount: qSummary.maxQuadCount,
            minQuadCount: qSummary.minQuadCount,
            uniformQuadCount: qSummary.uniformQuadCount
          });
        }
      } else {
        // Coalesce adjacent covered quadrants that share the same live state (e.g., PORT offline, FORE+STBD ready)
        const runs = [];
        for (let q = 0; q < quadStates.length; q++) {
          const qs = quadStates[q];
          if (!qs) continue;
          const prev = runs.length > 0 ? runs[runs.length - 1] : null;
          if (
            prev &&
            prev.endIdx === q - 1 &&
            prev.st.state === qs.st.state &&
            Math.abs(prev.st.frac - qs.st.frac) <= 0.08
          ) {
            prev.endIdx = q;
            prev.a1 = qs.qDef.a1;
            prev.slots = prev.slots.concat(qs.slots);
          } else {
            runs.push({
              startIdx: q,
              endIdx: q,
              a0: qs.qDef.a0,
              a1: qs.qDef.a1,
              st: qs.st,
              slots: qs.slots.slice()
            });
          }
        }
        // Wrap-around merge if aft (3) and port (0) share state
        if (
          runs.length > 1 &&
          runs[0].startIdx === 0 &&
          runs[runs.length - 1].endIdx === 3 &&
          runs[0].st.state === runs[runs.length - 1].st.state &&
          Math.abs(runs[0].st.frac - runs[runs.length - 1].st.frac) <= 0.08
        ) {
          const first = runs.shift();
          const last = runs[runs.length - 1];
          last.a1 = first.a1 + Math.PI * 2;
          last.slots = last.slots.concat(first.slots);
        }

        for (let r = 0; r < runs.length; r++) {
          const run = runs[r];
          const span = run.a1 - run.a0;
          const center = normAngleRad((run.a0 + run.a1) * 0.5);
          const sideTag = runs.length > 1 ? sideTagForSector(center, false, span) : '';
          const quadCounts = computeQuadrantCounts(slots, entry.controlGroup, run.a0, run.a1, false);
          const qSummary = summarizeQuadCounts(quadCounts);
          out.push({
            controlGroup: entry.controlGroup,
            isHardpoint: false,
            fullCircle: false,
            range: entry.range,
            drawRange: entry.range + mOff,
            a0: run.a0,
            a1: run.a1,
            arcCenter: center,
            arcWidth: span,
            state: run.st.state,
            frac: run.st.frac,
            sideTag,
            shortLabel: weaponLabelForSlots(run.slots, entry.controlGroup, sideTag),
            statusLabel: run.st.tagSuffix,
            weaponName: run.slots[0] && run.slots[0].def ? run.slots[0].def.name : '',
            quadCounts,
            maxQuadCount: qSummary.maxQuadCount,
            minQuadCount: qSummary.minQuadCount,
            uniformQuadCount: qSummary.uniformQuadCount
          });
        }
      }
    });

    if (secBankSlots.length > 0) {
      const onlineSecSlots = secBankSlots.filter(
        (sl) => !sl.offline && !sl.sheared && (sl.ionFriedTimer || 0) <= 0
      );
      const activeSecSlots = onlineSecSlots.length > 0 ? onlineSecSlots : secBankSlots;
      let maxRange = 0;
      const ivs = [];
      for (let i = 0; i < activeSecSlots.length; i++) {
        const sl = activeSecSlots[i];
        if (sl.def.range > maxRange) maxRange = sl.def.range;
        ivs.push({
          center: sl.mount.arcCenter || 0,
          width: sl.mount.arcWidth || Math.PI * 1.4
        });
      }
      const secOff = avgMountOffset(activeSecSlots);
      const merged = mergeAngularIntervals(ivs);
      const st = evaluateSlotGroupState(activeSecSlots, ship, 'secondary_bank');
      const secLabel = weaponLabelForSlots(activeSecSlots, 'secondary_bank', '');
      for (let i = 0; i < merged.arcs.length; i++) {
        const arc = merged.arcs[i];
        const quadCounts = computeQuadrantCounts(activeSecSlots, 'secondary_bank', arc.a0, arc.a1, merged.fullCircle);
        const qSummary = summarizeQuadCounts(quadCounts);
        out.push({
          controlGroup: 'secondary_bank',
          isHardpoint: false,
          fullCircle: merged.fullCircle,
          range: maxRange,
          drawRange: maxRange + secOff,
          a0: arc.a0,
          a1: arc.a1,
          arcCenter: arc.center,
          arcWidth: arc.width,
          state: st.state,
          frac: st.frac,
          sideTag: '',
          shortLabel: secLabel,
          statusLabel: st.tagSuffix,
          weaponName: activeSecSlots[0] && activeSecSlots[0].def ? activeSecSlots[0].def.name : '',
          quadCounts,
          maxQuadCount: qSummary.maxQuadCount,
          minQuadCount: qSummary.minQuadCount,
          uniformQuadCount: qSummary.uniformQuadCount
        });
      }
    }

    return out;
  }

  /**
   * Build structured 4-Quadrant SFB weapon summaries from a ship def (used by Range Finder Option 2).
   */
  function buildQuadrantSummaryFromShipDef(shipDef, weaponOverrides, statePreset) {
    if (!shipDef || !HB.Data || typeof HB.Data.resolveShipMounts !== 'function') {
      return { hasOnlyHardpoints: false, weapons: [], maxRange: 1000, maxDrawRange: 1000 };
    }
    const mounts = HB.Data.resolveShipMounts(shipDef);
    const weaponsMap = HB.Data.WEAPONS || {};
    const overrides = weaponOverrides || {};
    const byWeapon = new Map();
    let anyTurret = false;
    let maxRange = 600;
    let maxDrawRange = 600;

    for (let i = 0; i < mounts.length; i++) {
      const m = mounts[i];
      const baseDef = weaponsMap[m.defaultWeapon];
      if (!baseDef || baseDef.isMine || !baseDef.range || baseDef.range > 20000) continue;
      const ov = overrides[baseDef.id];
      const effRange = ov && typeof ov.range === 'number' ? ov.range : baseDef.range;
      const mDist = Math.hypot(m.x || 0, m.y || 0);
      if (effRange > maxRange) maxRange = effRange;

      const grp = m.defaultGroup || 'primary';
      const isHardpoint = m.kind === 'hardpoint';
      if (!isHardpoint) anyTurret = true;
      const key = `${grp}|${baseDef.id}`;
      if (!byWeapon.has(key)) {
        byWeapon.set(key, {
          id: baseDef.id,
          controlGroup: grp,
          slotLabel: groupShortTag(grp),
          name: baseDef.name,
          shortName: (baseDef.shortName || baseDef.name || groupShortTag(grp)).toUpperCase(),
          def: baseDef,
          range: effRange,
          drawRange: effRange,
          _mountDistSum: 0,
          isHardpoint,
          quads: { fore: 0, port: 0, stbd: 0, aft: 0 },
          totalMounts: 0,
          state: 'ready',
          frac: 1,
          statusLabel: 'RDY'
        });
      }
      const entry = byWeapon.get(key);
      entry.totalMounts++;
      entry._mountDistSum += mDist;
      if (effRange > entry.range) entry.range = effRange;
      entry.drawRange = entry.range + Math.round(entry._mountDistSum / entry.totalMounts);
      if (entry.drawRange > maxDrawRange) maxDrawRange = entry.drawRange;
      if (isHardpoint) {
        entry.quads.fore++;
      } else {
        for (let q = 0; q < SFB_QUADRANTS.length; q++) {
          const qDef = SFB_QUADRANTS[q];
          if (mountCoversAngle(m, qDef.center)) {
            entry.quads[qDef.key]++;
          }
        }
      }
    }

    const weapons = Array.from(byWeapon.values()).sort((a, b) => {
      if (Math.abs(a.range - b.range) > 20) return b.range - a.range;
      return groupSortRank(b.controlGroup) - groupSortRank(a.controlGroup);
    });

    if (statePreset && statePreset !== 'ready') {
      for (let i = 0; i < weapons.length; i++) {
        const w = weapons[i];
        if (statePreset === 'far_offline') {
          if (w.controlGroup === 'secondary' && w.range >= maxRange - 40) {
            w.state = 'offline';
            w.frac = 0;
            w.statusLabel = 'OFFLINE';
          }
        } else if (statePreset === 'mixed') {
          if (w.controlGroup === 'primary') {
            w.state = 'reload';
            w.frac = 0.6;
            w.statusLabel = '60%';
          } else if (w.controlGroup === 'secondary_bank') {
            w.state = 'reload';
            w.frac = 0.6;
            w.statusLabel = '60%';
          }
        }
      }
    }

    return {
      hasOnlyHardpoints: !anyTurret,
      weapons,
      maxRange,
      maxDrawRange
    };
  }

  /**
   * Build Option A descriptors directly from a ship def (for Range Finder & headless checks).
   * statePreset: 'ready' | 'mixed' | 'far_offline'
   */
  function buildDescriptorsFromShipDef(shipDef, weaponOverrides, statePreset) {
    if (!shipDef || !HB.Data || typeof HB.Data.resolveShipMounts !== 'function') return [];
    const mounts = HB.Data.resolveShipMounts(shipDef);
    const weaponsMap = HB.Data.WEAPONS || {};
    const overrides = weaponOverrides || {};
    const fakeSlots = [];

    for (let i = 0; i < mounts.length; i++) {
      const m = mounts[i];
      const baseDef = weaponsMap[m.defaultWeapon];
      if (!baseDef) continue;
      const ov = overrides[baseDef.id];
      const effRange = ov && typeof ov.range === 'number' ? ov.range : baseDef.range;
      fakeSlots.push({
        mount: m,
        controlGroup: m.defaultGroup || 'primary',
        def: {
          id: baseDef.id,
          name: baseDef.name,
          shortName: baseDef.shortName,
          range: effRange,
          isMine: baseDef.isMine,
          fireMode: baseDef.fireMode,
          cooldown: baseDef.cooldown,
          reloadTime: baseDef.reloadTime,
          secCapMode: baseDef.secCapMode,
          secCapCost: baseDef.secCapCost,
          secCapIgniteCost: baseDef.secCapIgniteCost,
          secCapCadence: baseDef.secCapCadence,
          secCapCostPerShot: baseDef.secCapCostPerShot
        },
        offline: false,
        ionFriedTimer: 0,
        reloadTimer: 0,
        cooldownTimer: 0
      });
    }

    const descriptors = buildDescriptorsFromShip({ weapons: fakeSlots, secCapMax: 100, secCap: 100 });
    if (!statePreset || statePreset === 'ready') return descriptors;

    let maxRange = 0;
    for (let i = 0; i < descriptors.length; i++) {
      if (descriptors[i].range > maxRange) maxRange = descriptors[i].range;
    }
    for (let i = 0; i < descriptors.length; i++) {
      const d = descriptors[i];
      if (statePreset === 'far_offline') {
        const isFarRmb = d.controlGroup === 'secondary' && d.range >= maxRange - 40;
        if (isFarRmb) {
          d.state = 'offline';
          d.frac = 0;
          d.statusLabel = 'OFFLINE';
        } else if (d.controlGroup === 'primary' && d.sideTag === 'PORT') {
          d.state = 'reload';
          d.frac = 0.6;
          d.statusLabel = '60%';
        }
      } else if (statePreset === 'mixed') {
        if (d.controlGroup === 'primary') {
          d.state = 'reload';
          d.frac = 0.6;
          d.statusLabel = '60%';
        } else if (d.controlGroup === 'secondary_bank') {
          d.state = 'reload';
          d.frac = 0.6;
          d.statusLabel = '60%';
        }
      }
    }
    return descriptors;
  }

  const _pillTextWidthCache = new Map();

  function measureCachedTextWidth(ctx, fontStr, text) {
    const key = `${fontStr}|${text}`;
    let w = _pillTextWidthCache.get(key);
    if (w !== undefined) return w;
    if (_pillTextWidthCache.size > 512) _pillTextWidthCache.clear();
    ctx.font = fontStr;
    w = ctx.measureText(text).width;
    _pillTextWidthCache.set(key, w);
    return w;
  }

  function drawStatePill(ctx, x, y, text, rgb, fontSize, bgAlpha, knownWidth) {
    ctx.save();
    const fontStr = HB.Draw && HB.Draw.monoFont
      ? HB.Draw.monoFont(700, fontSize)
      : `700 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.font = fontStr;
    const scale = Math.max(0.75, fontSize / 11);
    const padX = Math.max(5.5 * scale, fontSize * 0.62);
    const h = fontSize + 7 * scale;
    const w = typeof knownWidth === 'number' ? knownWidth : measureCachedTextWidth(ctx, fontStr, text) + padX * 2;
    const rx = x - w * 0.5;
    const ry = y - h * 0.5;

    ctx.fillStyle = `rgba(9, 14, 26, ${bgAlpha !== undefined ? bgAlpha : 0.80})`;
    ctx.strokeStyle = `rgba(${rgb}, 0.78)`;
    ctx.lineWidth = 1.15 * scale;
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(rx, ry, w, h, 4 * scale);
    } else {
      ctx.rect(rx, ry, w, h);
    }
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = `rgb(${rgb})`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 0.5 * scale);
    ctx.restore();
  }

  function drawScaledStatePill(ctx, x, y, text, rgb, baseFontPx, pxUnit, bgAlpha, knownWidth) {
    if (pxUnit === 1) {
      drawStatePill(ctx, x, y, text, rgb, baseFontPx, bgAlpha, knownWidth);
      return;
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(pxUnit, pxUnit);
    drawStatePill(ctx, 0, 0, text, rgb, baseFontPx, bgAlpha, knownWidth);
    ctx.restore();
  }

  function formatArcLabelText(d, labelMode) {
    const countSuffix =
      d && d.uniformQuadCount >= 2 && d.state !== 'offline' ? ` ×${d.uniformQuadCount}` : '';
    const baseLabel = `${d.shortLabel}${countSuffix}`;
    if (labelMode === 'name') {
      if (d.state === 'offline' || d.state === 'ion_fried') {
        return `${d.shortLabel} ${d.statusLabel}`;
      }
      return baseLabel;
    }
    return `${Math.round(d.range)}m · ${baseLabel} ${d.statusLabel}`;
  }

  /**
   * Draw overlap intensity cues along ×2 / ×3 quadrants:
   * - Subtle boosted rim glow + 1 inner rail (×2) or 2 inner rails (×3)
   * - Crisp short radial seam ticks at quadrant transitions where gun count changes (e.g. ×1 <-> ×2)
   */
  function drawOverlapRimAccents(ctx, rDraw, d, col, lw, pxUnit) {
    if (!d || d.state === 'offline' || !Array.isArray(d.quadCounts) || d.quadCounts.length === 0) return;
    const hasOverlap = d.quadCounts.some((q) => q.count >= 2);
    if (!hasOverlap) return;

    const countByKey = Object.create(null);
    for (let i = 0; i < d.quadCounts.length; i++) {
      countByKey[d.quadCounts[i].key] = d.quadCounts[i].count;
    }
    // CCW / CW neighbor lookup around the 4 SFB quadrants (port -> fore -> stbd -> aft -> port)
    const prevKey = { port: 'aft', fore: 'port', stbd: 'fore', aft: 'stbd' };
    const nextKey = { port: 'fore', fore: 'stbd', stbd: 'aft', aft: 'port' };
    const seamAngles = new Set();

    ctx.save();
    for (let i = 0; i < d.quadCounts.length; i++) {
      const q = d.quadCounts[i];
      if (q.count < 2) continue;

      const inset = 0.022;
      const qa0 = q.a0 + inset;
      const qa1 = q.a1 - inset;
      const isTriple = q.count >= 3;

      // Boosted outer glow on overlapping multi-gun quadrants
      if (d.state === 'ready') {
        ctx.setLineDash([]);
        ctx.strokeStyle = `rgba(${col.rgb}, ${isTriple ? 0.24 : 0.16})`;
        ctx.lineWidth = lw + (isTriple ? 5.6 : 4.2) * pxUnit;
        ctx.beginPath();
        ctx.arc(0, 0, rDraw, qa0, qa1);
        ctx.stroke();
      }

      // Inner parallel concentric rail(s): 1 inner rail for ×2, 2 inner rails for ×3
      if (d.state === 'reload') {
        ctx.setLineDash([5 * pxUnit, 5 * pxUnit]);
      } else if (d.state === 'ion_fried') {
        ctx.setLineDash([6 * pxUnit, 6 * pxUnit]);
      } else {
        ctx.setLineDash([]);
      }

      const rInner1 = Math.max(12 * pxUnit, rDraw - 4.4 * pxUnit);
      ctx.strokeStyle = `rgba(${col.rgb}, ${d.state === 'ready' ? 0.72 : 0.48})`;
      ctx.lineWidth = Math.max(1.0 * pxUnit, lw * 0.56);
      ctx.beginPath();
      ctx.arc(0, 0, rInner1, qa0, qa1);
      ctx.stroke();

      if (isTriple) {
        const rInner2 = Math.max(10 * pxUnit, rDraw - 8.2 * pxUnit);
        ctx.strokeStyle = `rgba(${col.rgb}, ${d.state === 'ready' ? 0.58 : 0.36})`;
        ctx.lineWidth = Math.max(0.95 * pxUnit, lw * 0.48);
        ctx.beginPath();
        ctx.arc(0, 0, rInner2, qa0, qa1);
        ctx.stroke();
      }

      // Mark seam ticks where an adjacent covered quadrant has a different gun count
      const pCnt = countByKey[prevKey[q.key]] || 0;
      const nCnt = countByKey[nextKey[q.key]] || 0;
      if (pCnt > 0 && pCnt !== q.count) {
        seamAngles.add(Math.round(normAngleRad(q.a0) * 1000) / 1000);
      }
      if (nCnt > 0 && nCnt !== q.count) {
        seamAngles.add(Math.round(normAngleRad(q.a1) * 1000) / 1000);
      }
    }

    if (seamAngles.size > 0) {
      ctx.setLineDash([]);
      ctx.strokeStyle = `rgba(${col.rgb}, 0.78)`;
      ctx.lineWidth = 1.45 * pxUnit;
      const tIn = Math.max(8 * pxUnit, rDraw - 7.5 * pxUnit);
      const tOut = rDraw + 3.5 * pxUnit;
      ctx.beginPath();
      seamAngles.forEach((ang) => {
        ctx.moveTo(Math.cos(ang) * tIn, Math.sin(ang) * tIn);
        ctx.lineTo(Math.cos(ang) * tOut, Math.sin(ang) * tOut);
      });
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawOptionAOuterArc(ctx, r, a0, a1, state, frac, lw, invZ, isFullCircle, muted) {
    const col = ARC_STATE_COLORS[state] || ARC_STATE_COLORS.ready;
    ctx.save();
    if (state === 'ready') {
      ctx.setLineDash([]);
      if (!muted) {
        ctx.strokeStyle = `rgba(${col.rgb}, 0.22)`;
        ctx.lineWidth = lw + 3.4 * invZ;
        ctx.beginPath(); ctx.arc(0, 0, r, a0, a1); ctx.stroke();
      }
      ctx.strokeStyle = `rgba(${col.rgb}, ${muted ? 0.64 : 0.90})`;
      ctx.lineWidth = muted ? lw * 0.8 : lw;
      ctx.beginPath(); ctx.arc(0, 0, r, a0, a1); ctx.stroke();
    } else if (state === 'reload') {
      ctx.strokeStyle = `rgba(${col.rgb}, ${muted ? 0.22 : 0.30})`;
      ctx.lineWidth = lw * (muted ? 0.72 : 0.82);
      ctx.setLineDash([6 * invZ, 5 * invZ]);
      ctx.beginPath(); ctx.arc(0, 0, r, a0, a1); ctx.stroke();
      if (frac > 0.01) {
        const span = (a1 - a0) * frac;
        const mid = (a0 + a1) * 0.5;
        const s0 = isFullCircle ? -Math.PI * 0.5 : mid - span * 0.5;
        const s1 = isFullCircle ? s0 + span : mid + span * 0.5;
        ctx.setLineDash([]);
        ctx.strokeStyle = `rgba(${col.rgb}, ${muted ? 0.76 : 0.95})`;
        ctx.lineWidth = muted ? lw * 0.92 : lw + 1.0 * invZ;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(0, 0, r, s0, s1); ctx.stroke();
      }
    } else if (state === 'ion_fried') {
      const pulse = 0.5 + 0.5 * Math.sin((typeof performance !== 'undefined' ? performance.now() * 0.001 : 0) * 9.5);
      ctx.strokeStyle = `rgba(${col.rgb}, ${((muted ? 0.34 : 0.45) + pulse * (muted ? 0.26 : 0.35)).toFixed(3)})`;
      ctx.lineWidth = muted ? lw * 0.85 : lw;
      ctx.setLineDash([7 * invZ, 6 * invZ]);
      ctx.beginPath(); ctx.arc(0, 0, r, a0, a1); ctx.stroke();
    } else {
      ctx.strokeStyle = `rgba(${col.rgb}, ${muted ? 0.62 : 0.86})`;
      ctx.lineWidth = muted ? lw * 0.85 : lw;
      ctx.setLineDash([9 * invZ, 7 * invZ]);
      ctx.beginPath(); ctx.arc(0, 0, r, a0, a1); ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * Core Option A renderer used by BOTH live combat (_drawPlayerTacticalArcs)
   * and the Weapon Range Finder's 2D ARCS view.
   *
   * @param {CanvasRenderingContext2D} ctx - Canvas context (world-space in combat, pixel-space in Range Finder)
   * @param {Object} opts - { cx, cy, angle, innerRadius, descriptors, scale, showLabels, labelMode, labelFontPx, labelBgAlpha }
   */
  function drawOptionAArcs(ctx, opts) {
    const descriptors = opts && opts.descriptors ? opts.descriptors : [];
    if (descriptors.length === 0) return;

    const cx = opts.cx || 0;
    const cy = opts.cy || 0;
    const shipAngle = opts.angle || 0;
    // pxPerWorldUnit: camera.zoom in combat, pxPerM in Range Finder
    // unitScale converts descriptor.range (meters) -> current ctx coordinate space (1 in combat world space, pxPerM in Range Finder)
    const unitScale = typeof opts.unitScale === 'number' ? opts.unitScale : 1;
    const rangeOrigin = typeof opts.rangeOrigin === 'number' && isFinite(opts.rangeOrigin) ? opts.rangeOrigin : 0;
    const screenZoom = Math.max(0.08, typeof opts.screenZoom === 'number' ? opts.screenZoom : 1);
    const invZ = 1 / screenZoom; // 1 screen pixel expressed in current ctx units (when unitScale===1 -> 1/zoom; when unitScale===pxPerM -> 1)
    const pxUnit = unitScale === 1 ? invZ : 1;
    const innerR = Math.max(10 * pxUnit, (opts.innerRadius || 28) * unitScale + 6 * pxUnit);
    const showLabels = opts.showLabels !== false;
    const labelMode = opts.labelMode === 'name' ? 'name' : 'full';
    const baseLabelFontPx = opts.labelFontPx || 11;
    const labelBgAlpha = typeof opts.labelBgAlpha === 'number' ? opts.labelBgAlpha : 0.84;
    const muted = Boolean(opts.muted);
    // Sort: inner range first, then MMB -> LMB -> RMB -> PD
    const sorted = descriptors.slice().sort((a, b) => {
      if (Math.abs(a.range - b.range) > 20) return a.range - b.range;
      return groupSortRank(a.controlGroup) - groupSortRank(b.controlGroup);
    });

    const hardpoints = sorted.filter((d) => d.isHardpoint);
    const turrets = sorted.filter((d) => !d.isHardpoint);

    const pendingLabels = [];
    const pendingCountBadges = [];

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(shipAngle);

    // 1. Fixed Forward Hardpoints (Fighter / Bomber): forward bore spine + crisp curved range brackets at exact weapon ranges
    if (hardpoints.length > 0) {
      let maxHpR = 0;
      for (let i = 0; i < hardpoints.length; i++) {
        const hpR = hardpoints[i].drawRange || hardpoints[i].range;
        if (hpR > maxHpR) maxHpR = hpR;
      }
      const maxHpDrawR = (rangeOrigin + maxHpR) * unitScale;

      // Subtle dashed centerline spine out to farthest forward weapon
      ctx.save();
      ctx.strokeStyle = muted ? 'rgba(148, 197, 240, 0.16)' : 'rgba(148, 197, 240, 0.28)';
      ctx.lineWidth = (muted ? 0.9 : 1.2) * pxUnit;
      ctx.setLineDash([6 * pxUnit, 6 * pxUnit]);
      ctx.beginPath();
      ctx.moveTo(innerR, 0);
      ctx.lineTo(maxHpDrawR, 0);
      ctx.stroke();
      ctx.restore();

      const bracketHalf = 13 * HB.Math.DEG_TO_RAD;
      for (let i = 0; i < hardpoints.length; i++) {
        const d = hardpoints[i];
        const col = ARC_STATE_COLORS[d.state] || ARC_STATE_COLORS.ready;
        let rDraw = (rangeOrigin + d.range) * unitScale;
        if (i > 0 && Math.abs(hardpoints[i - 1].range - d.range) < 35) {
          rDraw += 8 * pxUnit;
        }
        // Subtle forward lane rails framing the narrow bore-sight cone
        ctx.save();
        const railAlpha = muted ? (d.state === 'offline' ? 0.24 : 0.14) : d.state === 'offline' ? 0.36 : 0.32;
        ctx.strokeStyle = `rgba(${col.rgb}, ${railAlpha})`;
        ctx.lineWidth = (muted ? 0.85 : 1.15) * pxUnit;
        if (d.state === 'offline' || d.state === 'ion_fried') {
          ctx.setLineDash([6 * pxUnit, 6 * pxUnit]);
        }
        ctx.beginPath();
        ctx.moveTo(Math.cos(-bracketHalf) * innerR, Math.sin(-bracketHalf) * innerR);
        ctx.lineTo(Math.cos(-bracketHalf) * rDraw, Math.sin(-bracketHalf) * rDraw);
        ctx.moveTo(Math.cos(bracketHalf) * innerR, Math.sin(bracketHalf) * innerR);
        ctx.lineTo(Math.cos(bracketHalf) * rDraw, Math.sin(bracketHalf) * rDraw);
        ctx.stroke();
        ctx.restore();

        // Crisp state-colored nose range bracket at exact weapon range
        drawOptionAOuterArc(ctx, rDraw, -bracketHalf, bracketHalf, d.state, d.frac, (muted ? 1.85 : 2.35) * pxUnit, pxUnit, false, muted);

        // Center range crossbar tick right on the spine
        ctx.save();
        ctx.strokeStyle = `rgba(${col.rgb}, ${muted ? 0.52 : 0.92})`;
        ctx.lineWidth = (muted ? 1.2 : 1.8) * pxUnit;
        const hpTick = (muted ? 4.5 : 7) * pxUnit;
        ctx.beginPath();
        ctx.moveTo(rDraw, -hpTick);
        ctx.lineTo(rDraw, hpTick);
        ctx.stroke();
        ctx.restore();

        if (showLabels) {
          const sign = i % 2 === 0 ? -1 : 1;
          const labelAngle = sign * (bracketHalf + 0.03);
          const lx = Math.cos(labelAngle) * rDraw;
          const ly = Math.sin(labelAngle) * rDraw + sign * 12 * pxUnit;
          pendingLabels.push({
            isHardpoint: true,
            sign,
            bracketHalf,
            rDraw,
            localX: lx,
            localY: ly,
            text: formatArcLabelText(d, labelMode),
            rgb: col.rgb
          });
        }
      }
    }

    // 2. Turret Arcs & Linked Secondary Rings (Corvette / Frigate / Destroyer / Cruiser)
    const drawnTurretRadii = [];
    const hasPrimaryBow = turrets.some(
      (t) => t.controlGroup === 'primary' && !t.fullCircle && Math.abs(normAngleRad(t.arcCenter)) < 0.5
    );

    const queueQuadrantBadges = (d, rDraw, col) => {
      if (!showLabels || d.state === 'offline' || !Array.isArray(d.quadCounts)) return;
      // Single-quadrant uniform multi-gun arcs (e.g. Frigate/Destroyer LMB) already show ×2 / ×3 inside the main pill
      if (d.quadCounts.length <= 1) return;
      for (let qi = 0; qi < d.quadCounts.length; qi++) {
        const q = d.quadCounts[qi];
        if (q.count < 2) continue;
        const insetR = (q.count >= 3 ? 18 : 15) * pxUnit;
        pendingCountBadges.push({
          r: Math.max(innerR + 12 * pxUnit, rDraw - insetR),
          rDraw,
          prefAngle: q.center,
          a0: q.a0,
          a1: q.a1,
          text: `×${q.count}`,
          rgb: col.rgb
        });
      }
    };

    for (let i = 0; i < turrets.length; i++) {
      const d = turrets[i];
      const col = ARC_STATE_COLORS[d.state] || ARC_STATE_COLORS.ready;
      const dRad = d.range;
      let rDraw = (rangeOrigin + dRad) * unitScale;

      // Step outward by +8px on screen if an earlier overlapping turret arc shares nearly the same range
      let stepCount = 0;
      for (let prev = 0; prev < drawnTurretRadii.length; prev++) {
        const p = drawnTurretRadii[prev];
        if (Math.abs(p.range - dRad) < 38) {
          // Only step outward if angular spans can visually overlap (or if either is a wide/full arc)
          const sameNarrowSide =
            !p.fullCircle &&
            !d.fullCircle &&
            Math.abs(normAngleRad(p.arcCenter - d.arcCenter)) > (p.arcWidth + d.arcWidth) * 0.5 - 0.05;
          if (!sameNarrowSide) {
            stepCount++;
          }
        }
      }
      if (stepCount > 0) {
        rDraw += stepCount * 8 * pxUnit;
      }
      drawnTurretRadii.push({
        range: dRad,
        fullCircle: d.fullCircle,
        arcCenter: d.arcCenter,
        arcWidth: d.arcWidth
      });

      const lw = (d.controlGroup === 'primary' ? 2.4 : d.controlGroup === 'secondary' ? 2.1 : 1.95) * pxUnit;

      if (d.fullCircle) {
        drawOptionAOuterArc(ctx, rDraw, 0, Math.PI * 2, d.state, d.frac, lw, pxUnit, true, muted);
        drawOverlapRimAccents(ctx, rDraw, d, col, lw, pxUnit);
        // Clean 30-degree perimeter range ticks so the close-in ring reads immediately as a range boundary
        ctx.save();
        ctx.strokeStyle = `rgba(${col.rgb}, ${muted ? 0.28 : 0.52})`;
        ctx.lineWidth = (muted ? 0.95 : 1.3) * pxUnit;
        const tickHalf = 4.5 * pxUnit;
        ctx.beginPath();
        for (let deg = 0; deg < 360; deg += 30) {
          const rad = deg * HB.Math.DEG_TO_RAD;
          ctx.moveTo(Math.cos(rad) * (rDraw - tickHalf), Math.sin(rad) * (rDraw - tickHalf));
          ctx.lineTo(Math.cos(rad) * (rDraw + tickHalf), Math.sin(rad) * (rDraw + tickHalf));
        }
        ctx.stroke();
        ctx.restore();

        if (showLabels) {
          pendingLabels.push({
            r: rDraw,
            rDraw,
            prefAngle: 24 * HB.Math.DEG_TO_RAD,
            a0: 0,
            a1: Math.PI * 2,
            fullCircle: true,
            controlGroup: d.controlGroup,
            text: formatArcLabelText(d, labelMode),
            rgb: col.rgb
          });
          queueQuadrantBadges(d, rDraw, col);
        }
      } else {
        // Side boundary rays (zero interior fill wash -> Far RED never tints Close GREEN!)
        ctx.save();
        const rayAlpha = muted ? (d.state === 'ready' ? 0.26 : d.state === 'reload' ? 0.22 : 0.20) : d.state === 'ready' ? 0.52 : d.state === 'reload' ? 0.45 : 0.40;
        ctx.strokeStyle = `rgba(${col.rgb}, ${rayAlpha})`;
        ctx.lineWidth = (muted ? 0.95 : d.controlGroup === 'primary' ? 1.4 : 1.2) * pxUnit;
        if (d.state === 'offline' || d.state === 'ion_fried') {
          ctx.setLineDash([7 * pxUnit, 7 * pxUnit]);
        }
        ctx.beginPath();
        ctx.moveTo(Math.cos(d.a0) * innerR, Math.sin(d.a0) * innerR);
        ctx.lineTo(Math.cos(d.a0) * rDraw, Math.sin(d.a0) * rDraw);
        ctx.moveTo(Math.cos(d.a1) * innerR, Math.sin(d.a1) * innerR);
        ctx.lineTo(Math.cos(d.a1) * rDraw, Math.sin(d.a1) * rDraw);
        ctx.stroke();
        ctx.restore();

        drawOptionAOuterArc(ctx, rDraw, d.a0, d.a1, d.state, d.frac, lw, pxUnit, false, muted);
        drawOverlapRimAccents(ctx, rDraw, d, col, lw, pxUnit);

        if (showLabels) {
          // Pick a clean non-colliding angle along the outer rim for the weapon pill
          let lblA = d.arcCenter;
          if (d.sideTag === 'PORT') {
            lblA = d.arcCenter - 14 * HB.Math.DEG_TO_RAD;
          } else if (d.controlGroup === 'secondary' && hasPrimaryBow) {
            lblA = d.arcCenter - 20 * HB.Math.DEG_TO_RAD;
          } else if (d.controlGroup === 'primary' && hasPrimaryBow) {
            lblA = d.arcCenter + 14 * HB.Math.DEG_TO_RAD;
          }
          const lblR = rDraw - (d.controlGroup === 'primary' ? 14 * pxUnit : 0);
          pendingLabels.push({
            r: lblR,
            rDraw,
            prefAngle: lblA,
            a0: d.a0,
            a1: d.a1,
            fullCircle: false,
            controlGroup: d.controlGroup,
            text: formatArcLabelText(d, labelMode),
            rgb: col.rgb
          });
          queueQuadrantBadges(d, rDraw, col);
        }
      }
    }

    ctx.restore();

    // 3. Draw all firing-arc weapon pills UPRIGHT in screen orientation, keeping them on their arc
    //    (or along a visible boundary ray when zoomed inside a long-range rim) and clear of HUD & each other.
    if (showLabels && (pendingLabels.length > 0 || pendingCountBadges.length > 0)) {
      const cosA = Math.cos(shipAngle);
      const sinA = Math.sin(shipAngle);
      const cam = opts.camera || null;
      const viewW = cam ? cam.viewportWidth || cam.width || 0 : 0;
      const viewH = cam ? cam.viewportHeight || cam.height || 0 : 0;
      const hasViewport = Boolean(cam && viewW && viewH);
      const placedRects = [];

      const pillFontStr = HB.Draw && HB.Draw.monoFont
        ? HB.Draw.monoFont(700, baseLabelFontPx)
        : `700 ${baseLabelFontPx}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      const pillScale = Math.max(0.75, baseLabelFontPx / 11);
      const pillPadX = Math.max(5.5 * pillScale, baseLabelFontPx * 0.62);
      const pillHpx = baseLabelFontPx + 7 * pillScale;
      const pillWidths = pendingLabels.map((lbl) => measureCachedTextWidth(ctx, pillFontStr, lbl.text) + pillPadX * 2);

      const badgeFontBase = Math.max(8.5, baseLabelFontPx - 1.5);
      const badgeFontStr = HB.Draw && HB.Draw.monoFont
        ? HB.Draw.monoFont(800, badgeFontBase)
        : `800 ${badgeFontBase}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      const badgeScale = Math.max(0.75, badgeFontBase / 11);
      const badgePadX = Math.max(4.5 * badgeScale, badgeFontBase * 0.52);
      const badgeHpx = badgeFontBase + 6 * badgeScale;
      const badgeWidths = pendingCountBadges.map((b) => measureCachedTextWidth(ctx, badgeFontStr, b.text) + badgePadX * 2);

      const worldToScreen = (wx, wy) => {
        if (!hasViewport) return { sx: wx, sy: wy };
        return {
          sx: (wx - cam.x) * screenZoom + viewW * 0.5,
          sy: (wy - cam.y) * screenZoom + viewH * 0.5
        };
      };

      const isRectClear = (wx, wy, wPx, hPx) => {
        const pt = worldToScreen(wx, wy);
        const halfW = (hasViewport ? wPx : wPx * pxUnit) * 0.5;
        const halfH = (hasViewport ? hPx : hPx * pxUnit) * 0.5;
        const x0 = pt.sx - halfW;
        const x1 = pt.sx + halfW;
        const y0 = pt.sy - halfH;
        const y1 = pt.sy + halfH;

        if (hasViewport) {
          if (x0 < 18 || x1 > viewW - 18 || y0 < 24 || y1 > viewH - 28) return false;
          // Avoid top-left [ESC] / [RNG] / [?] toggle strip
          if (x0 < 175 && y0 < 66) return false;
          // Avoid bottom-right tactical status card, weapon slots & radar panel
          if (x1 > viewW - 280 && y1 > viewH - 385) return false;
          // Avoid top-right target card
          if (x1 > viewW - 310 && y0 < 165) return false;
        }

        const gap = hasViewport ? 5 : 5 * pxUnit;
        for (let pi = 0; pi < placedRects.length; pi++) {
          const pr = placedRects[pi];
          if (x0 < pr.x1 + gap && x1 > pr.x0 - gap && y0 < pr.y1 + gap && y1 > pr.y0 - gap) {
            return false;
          }
        }
        return true;
      };

      const recordRect = (wx, wy, wPx, hPx) => {
        const pt = worldToScreen(wx, wy);
        const halfW = (hasViewport ? wPx : wPx * pxUnit) * 0.5;
        const halfH = (hasViewport ? hPx : hPx * pxUnit) * 0.5;
        placedRects.push({
          x0: pt.sx - halfW,
          x1: pt.sx + halfW,
          y0: pt.sy - halfH,
          y1: pt.sy + halfH
        });
      };

      // Find the farthest visible point along a ship-local ray angle inside the safe viewport
      const findPointOnVisibleRay = (localRayAngle, tMin, tMax, wPx, hPx) => {
        if (!hasViewport || tMax <= tMin) return null;
        const worldA = shipAngle + localRayAngle;
        const dirX = Math.cos(worldA);
        const dirY = Math.sin(worldA);
        const ox = (cx - cam.x) * screenZoom + viewW * 0.5;
        const oy = (cy - cam.y) * screenZoom + viewH * 0.5;
        const dx = dirX * screenZoom;
        const dy = dirY * screenZoom;

        const minX = 18 + wPx * 0.5;
        const maxX = viewW - 18 - wPx * 0.5;
        const minY = 24 + hPx * 0.5;
        const maxY = viewH - 28 - hPx * 0.5;

        let tLo = tMin;
        let tHi = tMax;
        if (Math.abs(dx) > 1e-6) {
          let tx0 = (minX - ox) / dx;
          let tx1 = (maxX - ox) / dx;
          if (tx0 > tx1) {
            const tmp = tx0;
            tx0 = tx1;
            tx1 = tmp;
          }
          tLo = Math.max(tLo, tx0);
          tHi = Math.min(tHi, tx1);
        } else if (ox < minX || ox > maxX) {
          return null;
        }
        if (Math.abs(dy) > 1e-6) {
          let ty0 = (minY - oy) / dy;
          let ty1 = (maxY - oy) / dy;
          if (ty0 > ty1) {
            const tmp = ty0;
            ty0 = ty1;
            ty1 = tmp;
          }
          tLo = Math.max(tLo, ty0);
          tHi = Math.min(tHi, ty1);
        } else if (oy < minY || oy > maxY) {
          return null;
        }

        if (tLo > tHi) return null;
        const step = 28 * pxUnit;
        for (let t = tHi - 10 * pxUnit; t >= tLo; t -= step) {
          const twx = cx + dirX * t;
          const twy = cy + dirY * t;
          if (isRectClear(twx, twy, wPx, hPx)) {
            return { wx: twx, wy: twy };
          }
        }
        const fallbackX = cx + dirX * tLo;
        const fallbackY = cy + dirY * tLo;
        if (isRectClear(fallbackX, fallbackY, wPx, hPx)) {
          return { wx: fallbackX, wy: fallbackY };
        }
        return null;
      };

      const offsetsDeg = [
        0, -10, 10, -20, 20, -30, 30, -42, 42, -55, 55,
        -70, 70, -88, 88, -108, 108, -130, 130, -155, 155, 180
      ];

      for (let i = 0; i < pendingLabels.length; i++) {
        const lbl = pendingLabels[i];
        const wPx = pillWidths[i];
        let wx = null;
        let wy = null;

        if (lbl.isHardpoint) {
          const candSigns = [lbl.sign, -lbl.sign];
          for (let si = 0; si < candSigns.length; si++) {
            const sgn = candSigns[si];
            const la = sgn * (lbl.bracketHalf + 0.03);
            const lx = Math.cos(la) * lbl.rDraw;
            const ly = Math.sin(la) * lbl.rDraw + sgn * 12 * pxUnit;
            const twx = cx + lx * cosA - ly * sinA;
            const twy = cy + lx * sinA + ly * cosA;
            if (isRectClear(twx, twy, wPx, pillHpx)) {
              wx = twx;
              wy = twy;
              break;
            }
          }
          if (wx === null && hasViewport) {
            const rayPt =
              findPointOnVisibleRay(lbl.sign * lbl.bracketHalf, innerR + 30 * pxUnit, lbl.rDraw, wPx, pillHpx) ||
              findPointOnVisibleRay(-lbl.sign * lbl.bracketHalf, innerR + 30 * pxUnit, lbl.rDraw, wPx, pillHpx);
            if (rayPt) {
              wx = rayPt.wx;
              wy = rayPt.wy;
            }
          }
          if (wx === null && !hasViewport) {
            wx = cx + lbl.localX * cosA - lbl.localY * sinA;
            wy = cy + lbl.localX * sinA + lbl.localY * cosA;
          }
        } else {
          for (let oi = 0; oi < offsetsDeg.length; oi++) {
            const candA = lbl.prefAngle + offsetsDeg[oi] * HB.Math.DEG_TO_RAD;
            if (!lbl.fullCircle && (candA < lbl.a0 + 0.06 || candA > lbl.a1 - 0.06)) continue;
            const lx = Math.cos(candA) * lbl.r;
            const ly = Math.sin(candA) * lbl.r;
            const twx = cx + lx * cosA - ly * sinA;
            const twy = cy + lx * sinA + ly * cosA;
            if (isRectClear(twx, twy, wPx, pillHpx)) {
              wx = twx;
              wy = twy;
              break;
            }
          }

          // When the outer arc rim is zoomed off-screen, anchor the weapon name on a visible boundary ray
          if (wx === null && !lbl.fullCircle && hasViewport) {
            const rayOrder = i % 2 === 0 ? [lbl.a0, lbl.a1] : [lbl.a1, lbl.a0];
            const minRayR = innerR + 32 * pxUnit;
            for (let ri = 0; ri < rayOrder.length; ri++) {
              const rayPt = findPointOnVisibleRay(rayOrder[ri], minRayR, lbl.rDraw, wPx, pillHpx);
              if (rayPt) {
                wx = rayPt.wx;
                wy = rayPt.wy;
                break;
              }
            }
          }

          // Headless / no-camera fallback: place at preferred angle
          if (wx === null && !hasViewport) {
            const lx = Math.cos(lbl.prefAngle) * lbl.r;
            const ly = Math.sin(lbl.prefAngle) * lbl.r;
            wx = cx + lx * cosA - ly * sinA;
            wy = cy + lx * sinA + ly * cosA;
          }
        }

        if (wx !== null && wy !== null) {
          recordRect(wx, wy, wPx, pillHpx);
          drawScaledStatePill(ctx, wx, wy, lbl.text, lbl.rgb, baseLabelFontPx, pxUnit, labelBgAlpha, wPx);
        }
      }

      // 4. Compact ×2 / ×3 quadrant gun-count badges along overlapping multi-gun quadrants
      const badgeOffsetsDeg = [0, -12, 12, -24, 24, -34, 34];
      for (let bi = 0; bi < pendingCountBadges.length; bi++) {
        const b = pendingCountBadges[bi];
        const wPx = badgeWidths[bi];
        let wx = null;
        let wy = null;
        for (let oi = 0; oi < badgeOffsetsDeg.length; oi++) {
          const candA = b.prefAngle + badgeOffsetsDeg[oi] * HB.Math.DEG_TO_RAD;
          if (candA < b.a0 + 0.08 || candA > b.a1 - 0.08) continue;
          const lx = Math.cos(candA) * b.r;
          const ly = Math.sin(candA) * b.r;
          const twx = cx + lx * cosA - ly * sinA;
          const twy = cy + lx * sinA + ly * cosA;
          if (isRectClear(twx, twy, wPx, badgeHpx)) {
            wx = twx;
            wy = twy;
            break;
          }
        }
        if (wx === null && !hasViewport) {
          const lx = Math.cos(b.prefAngle) * b.r;
          const ly = Math.sin(b.prefAngle) * b.r;
          wx = cx + lx * cosA - ly * sinA;
          wy = cy + lx * sinA + ly * cosA;
        }
        if (wx !== null && wy !== null) {
          recordRect(wx, wy, wPx, badgeHpx);
          drawScaledStatePill(ctx, wx, wy, b.text, b.rgb, badgeFontBase, pxUnit, Math.min(0.92, labelBgAlpha + 0.06));
        }
      }
    }
  }

  HB.TacticalArcs = {
    STATE_COLORS: ARC_STATE_COLORS,
    buildDescriptorsFromShip,
    buildDescriptorsFromShipDef,
    buildQuadrantSummaryFromShipDef,
    drawOptionAArcs,
    drawStatePill
  };

  const mixinMethods = {
    /**
     * In-Battle Weapon Range & Firing-Arc Overlay:
     * - Full mode ([V] / RNG button or Tactical Pause [P]): range + weapon name + status pills across all ship classes.
     * - Compact mode (default always-on Warship firing arcs): clean weapon name pills directly on each arc.
     */
    _drawPlayerTacticalArcs(ctx, player, camera, opts) {
      if (!player || !player.alive || !player.weapons) return;
      const b = player.body;
      const rawZoom =
        camera && typeof camera.getEffectiveZoom === 'function'
          ? camera.getEffectiveZoom()
          : camera
            ? camera.zoom
            : 0.3;
      const zoom = Math.max(rawZoom || 0.3, 0.10);
      const descriptors = buildDescriptorsFromShip(player);
      const compact = Boolean(opts && opts.compact);
      const tacticalPaused = Boolean(opts && opts.world && opts.world.tacticalPaused);
      const shipClass = player.def && player.def.shipClass;
      const isFighterCraft = shipClass === 'Fighter' || shipClass === 'Bomber';
      if (descriptors.length > 0) {
        const innerRadius =
          player.def && player.def.shieldRadius ? player.def.shieldRadius : b.radius + 10;
        const rangeOrigin =
          HB.Data && typeof HB.Data.getShipRangeOriginRadius === 'function'
            ? HB.Data.getShipRangeOriginRadius(player)
            : innerRadius;

        ctx.save();
        ctx.globalAlpha = tacticalPaused ? 0.72 : compact ? 0.52 : isFighterCraft ? 0.58 : 0.62;
        drawOptionAArcs(ctx, {
          cx: b.x,
          cy: b.y,
          angle: b.angle,
          innerRadius,
          rangeOrigin,
          descriptors,
          unitScale: 1,
          screenZoom: zoom,
          camera,
          muted: !tacticalPaused,
          showLabels: !isFighterCraft,
          labelMode: compact ? 'name' : 'full',
          labelFontPx: compact ? 10.5 : 11.5,
          labelBgAlpha: compact ? 0.62 : 0.72
        });
        ctx.restore();
      }
      if (opts && opts.world && !compact) {
        this._drawFriendlyCapOverlay(ctx, opts.world, camera);
      }
    },

    /**
     * Lightweight [V] Tactical Arcs CAP Debug Overlay (strictly filtered to player's team):
     * Draws subtle CAP bubble ring, 2-ship/3-ship Vic section tether lines, and peel chevrons.
     */
    _drawFriendlyCapOverlay(ctx, world, camera) {
      if (!world || !world.player || !world.fleetCoordinator || !Array.isArray(world.ships)) return;
      const fc = world.fleetCoordinator;
      const team = world.player.team || 'player';
      if (typeof fc.isTeamEnabled === 'function' && !fc.isTeamEnabled(team)) return;

      const rawZoom =
        camera && typeof camera.getEffectiveZoom === 'function'
          ? camera.getEffectiveZoom()
          : camera
            ? camera.zoom
            : 0.4;
      const invZ = 1 / Math.max(0.15, rawZoom || 0.4);
      const ships = world.ships;
      let drewBubble = false;

      ctx.save();
      for (let i = 0; i < ships.length; i++) {
        const sh = ships[i];
        if (!sh || !sh.alive || sh.team !== team) continue;
        if (!sh.def || sh.def.shipClass !== 'Fighter') continue;
        const dir = fc.getDirective(sh);
        if (!dir || dir.posture === 'NONE') continue;

        // Subtle CAP bubble ring (drawn once per defended asset)
        if (!drewBubble && dir.anchorType !== 'CENTROID' && dir.anchorType !== 'NONE') {
          drewBubble = true;
          const ax =
            dir.anchorShip && dir.anchorShip.alive
              ? dir.anchorShip.body.x + dir.anchorOffsetX
              : dir.anchorX;
          const ay =
            dir.anchorShip && dir.anchorShip.alive
              ? dir.anchorShip.body.y + dir.anchorOffsetY
              : dir.anchorY;
          ctx.save();
          ctx.setLineDash([8 * invZ, 6 * invZ]);
          ctx.strokeStyle = 'rgba(82, 229, 183, 0.22)';
          ctx.lineWidth = 1.2 * invZ;
          ctx.beginPath();
          ctx.arc(ax, ay, dir.innerFreeRadius || 600, 0, HB.Math.TWO_PI);
          ctx.stroke();
          ctx.restore();
        }

        // Section tether line from wingman to element lead
        if (
          dir.elementRole !== 'LEAD' &&
          dir.elementRole !== 'SOLO' &&
          dir.wingmate &&
          dir.wingmate.alive
        ) {
          ctx.strokeStyle = 'rgba(76, 201, 240, 0.24)';
          ctx.lineWidth = 1.1 * invZ;
          ctx.beginPath();
          ctx.moveTo(sh.body.x, sh.body.y);
          ctx.lineTo(dir.wingmate.body.x, dir.wingmate.body.y);
          ctx.stroke();
        }

        // Peel chevron pointing from peeling Fighter toward active peelTarget
        if (dir.peelTarget && dir.peelTarget.alive) {
          const ang = Math.atan2(
            dir.peelTarget.body.y - sh.body.y,
            dir.peelTarget.body.x - sh.body.x
          );
          const rOff = (sh.body.radius || 22) + 18 * invZ;
          const px = sh.body.x + Math.cos(ang) * rOff;
          const py = sh.body.y + Math.sin(ang) * rOff;
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(ang);
          ctx.strokeStyle = 'rgba(255, 209, 102, 0.72)';
          ctx.lineWidth = 1.6 * invZ;
          const sz = 6 * invZ;
          ctx.beginPath();
          ctx.moveTo(-sz, -sz);
          ctx.lineTo(sz, 0);
          ctx.lineTo(-sz, sz);
          ctx.stroke();
          ctx.restore();
        }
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

      // Priority 0: When actively firing MMB / Secondary Bank (Flak or Plasma Battery), show lead for that bank!
      if (player.controls && player.controls.fireSecondaryBank) {
        for (let i = 0; i < player.weapons.length; i++) {
          const sl = player.weapons[i];
          if (sl && sl.controlGroup === 'secondary_bank' && isProjectileLeadable(sl.def, false)) {
            return sl.def;
          }
        }
      }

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
      if (dist < 12) return;

      const w = this._getPlayerLeadWeaponDef(player);
      if (!w) return;
      const maxPipDist = Math.max(
        1650,
        (w.range || 1650) + (player.body.radius || 0) + (target.body.radius || 0) + 300
      );
      if (dist > maxPipDist) return;

      const effSpeed =
        w.projectileAccel > 0 && w.maxProjectileSpeed && w.maxProjectileSpeed > w.projectileSpeed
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

      // Aim Reticle + World-of-Warships Bearing Pips (decorative short hull wedge removed so all displayed arcs match true weapon range)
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
          if (sl.sheared) {
            // Permanently sheared mount: dark charred square + sharp red ×
            ctx.fillStyle = 'rgba(15, 10, 16, 0.85)';
            ctx.strokeStyle = 'rgba(239, 68, 68, 0.82)';
            ctx.lineWidth = 1.15 * invZ;
            ctx.fillRect(px - pipR, py - pipR, pipR * 2, pipR * 2);
            ctx.strokeRect(px - pipR, py - pipR, pipR * 2, pipR * 2);
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = 1.45 * invZ;
            ctx.beginPath();
            ctx.moveTo(px - pipR * 0.72, py - pipR * 0.72);
            ctx.lineTo(px + pipR * 0.72, py + pipR * 0.72);
            ctx.moveTo(px + pipR * 0.72, py - pipR * 0.72);
            ctx.lineTo(px - pipR * 0.72, py + pipR * 0.72);
            ctx.stroke();
          } else {
            // Knocked offline (repairing): crimson × + live cyan reboot progress arc
            const rb = HB.Math.clamp(sl.rebootProgress || 0, 0, 1);
            ctx.strokeStyle = 'rgba(248, 113, 113, 0.92)';
            ctx.lineWidth = 1.5 * invZ;
            ctx.beginPath();
            ctx.moveTo(px - pipR * 0.75, py - pipR * 0.75);
            ctx.lineTo(px + pipR * 0.75, py + pipR * 0.75);
            ctx.moveTo(px + pipR * 0.75, py - pipR * 0.75);
            ctx.lineTo(px - pipR * 0.75, py + pipR * 0.75);
            ctx.stroke();
            if (rb > 0.02) {
              ctx.strokeStyle = '#38bdf8';
              ctx.lineWidth = 1.55 * invZ;
              ctx.beginPath();
              ctx.arc(px, py, pipR * 1.15, -Math.PI * 0.5, -Math.PI * 0.5 + rb * HB.Math.TWO_PI);
              ctx.stroke();
            }
          }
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
        const secR = typeof player.getSecondaryBankReadiness === 'function' ? player.getSecondaryBankReadiness() : null;
        const capFrac = secR ? secR.capFrac : HB.Math.clamp((player.secCap || 0) / Math.max(1, player.secCapMax || 100), 0, 1);
        const uncharged = secR ? secR.locked || secR.lowCap : Boolean(player.secCapLocked);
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

        // Live charge fill (cyan when charged to fire, bright cyan when firing, amber during lockout or sub-shot charge)
        if (capFrac > 0.005) {
          ctx.strokeStyle = uncharged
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
            (sl) =>
              sl &&
              sl.controlGroup === 'secondary_bank' &&
              !sl.offline &&
              !sl.sheared &&
              (sl.ionFriedTimer || 0) <= 0
          );
          if (bankSlots.length > 0) {
            const ivs = [];
            let canBearSec = false;
            for (let i = 0; i < bankSlots.length; i++) {
              const m = bankSlots[i].mount;
              const arcW = (m && m.arcWidth) || Math.PI * 2;
              const arcC = (m && m.arcCenter) || 0;
              ivs.push({ center: arcC, width: arcW });
              if (arcW >= Math.PI * 1.92) {
                canBearSec = true;
              } else {
                const rel = HB.Math.angleDelta(arcC, localAim);
                if (Math.abs(rel) <= arcW * 0.5 + 0.16) {
                  canBearSec = true;
                }
              }
            }
            const merged = mergeAngularIntervals(ivs);

            // Only show a restricted arc guide when the combined online bank actually has a blind spot
            // (e.g. after losing an aft/fore turret on a Frigate)
            if (!merged.fullCircle && (canBearSec || player.secCapOutOfArc || firing)) {
              const guideR = (player.body.radius || 32) + 38;
              ctx.save();
              ctx.strokeStyle = player.secCapOutOfArc
                ? 'rgba(251, 191, 36, 0.52)'
                : firing
                  ? 'rgba(56, 189, 248, 0.42)'
                  : 'rgba(56, 189, 248, 0.18)';
              ctx.lineWidth = (player.secCapOutOfArc || firing ? 1.7 : 1.1) * invZ;
              if (player.secCapOutOfArc) ctx.setLineDash([5 * invZ, 4 * invZ]);
              for (let ai = 0; ai < merged.arcs.length; ai++) {
                const seg = merged.arcs[ai];
                ctx.beginPath();
                ctx.arc(
                  player.body.x,
                  player.body.y,
                  guideR,
                  player.body.angle + seg.a0,
                  player.body.angle + seg.a1
                );
                ctx.stroke();
              }
              ctx.setLineDash([]);
              ctx.restore();
            }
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

      // Distance tag (shown on both desktop and mobile)
      const labelText = isFreighter ? `${targetShip.shortTag || 'CVY'} ${distance}m` : `${distance}m`;
      const labelOffset = this.mobilePerfMode ? Math.max(20, Math.round(11 * chevScale + 9)) : 20;
      const labelY = iy > this.height - (labelOffset + 36) ? (this.mobilePerfMode ? -labelOffset : -18) : labelOffset;
      ctx.font = HB.Draw.monoFont(this.mobilePerfMode ? 800 : 700, this.mobilePerfMode ? 10.5 : 10);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const halfTextW = ctx.measureText(labelText).width * 0.5 + 6;
      const labelX = HB.Math.clamp(ix, halfTextW, this.width - halfTextW) - ix;
      if (this.mobilePerfMode) {
        ctx.strokeStyle = 'rgba(5, 10, 18, 0.92)';
        ctx.lineWidth = 2.6;
        ctx.lineJoin = 'round';
        ctx.strokeText(labelText, labelX, labelY);
      }
      ctx.fillStyle = isFreighter ? '#ffd166' : isAlly ? '#9ff2d8' : '#f4f8ff';
      ctx.fillText(labelText, labelX, labelY);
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

    /** Mobile-only diegetic Hull (left arc), Boost (right arc), prograde drift tick & planetary gravity-pull cue */
    _drawMobileDiegeticArcs(ctx, player, camera, planets) {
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

      // Compute strongest active planetary gravity pull (if orbiting a planet)
      let strongGrav = null;
      if (Array.isArray(planets) && planets.length > 0) {
        for (let i = 0; i < planets.length; i++) {
          const pl = planets[i];
          if (!pl || typeof pl.getGravityAccelAt !== 'function') continue;
          const g = pl.getGravityAccelAt(player.body.x, player.body.y);
          if (g && g.mag >= 14 && (!strongGrav || g.mag > strongGrav.mag)) {
            strongGrav = {
              mag: g.mag,
              dirX: g.dirX,
              dirY: g.dirY,
              lowAlt: pl.atmosphereRadius ? g.dist < pl.atmosphereRadius : g.altitude < 360
            };
          }
        }
      }

      // Prograde drift chevron (brightest in planetary gravity or during off-nose drift slides)
      const vx = player.body.vx || 0;
      const vy = player.body.vy || 0;
      const speed = Math.hypot(vx, vy);
      if (speed >= 45) {
        const velAng = Math.atan2(vy, vx);
        const slipRad = Math.abs(HB.Math.angleDelta(player.body.angle, velAng));
        if (strongGrav || slipRad > 0.32) {
          const velAlpha = strongGrav
            ? HB.Math.clamp(0.42 + (speed / 280) * 0.44, 0.42, 0.86)
            : HB.Math.clamp(0.24 + (slipRad - 0.32) * 0.55, 0.24, 0.72);
          const vRad = arcR + 6 / effZoom;
          const sz = HB.Math.clamp(4.8 / effZoom, 5.5, 16);
          ctx.save();
          ctx.rotate(velAng);
          ctx.globalAlpha = velAlpha;
          ctx.strokeStyle = '#d6f7ff';
          ctx.lineWidth = HB.Math.clamp(1.9 / effZoom, 2.2, 6.5);
          ctx.beginPath();
          ctx.moveTo(vRad - sz * 0.65, -sz * 0.6);
          ctx.lineTo(vRad + sz * 0.45, 0);
          ctx.lineTo(vRad - sz * 0.65, sz * 0.6);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Planetary gravity-pull arrow pointing directly toward planet center, scaling with pull intensity
      if (strongGrav) {
        const gravAng = Math.atan2(strongGrav.dirY, strongGrav.dirX);
        const pullFrac = HB.Math.clamp((strongGrav.mag - 14) / 85, 0.15, 1);
        const gInner = arcR + 4 / effZoom;
        const gLen = (7 + pullFrac * 11) / effZoom;
        const head = (4.2 + pullFrac * 2.2) / effZoom;
        const gCol = strongGrav.lowAlt || pullFrac > 0.7 ? '#ff6448' : '#ffb84d';

        ctx.save();
        ctx.rotate(gravAng);
        ctx.globalAlpha = 0.48 + pullFrac * 0.46;
        ctx.strokeStyle = gCol;
        ctx.fillStyle = gCol;
        ctx.lineWidth = HB.Math.clamp((1.9 + pullFrac * 1.1) / effZoom, 2.2, 7.5);
        ctx.beginPath();
        ctx.moveTo(gInner, 0);
        ctx.lineTo(gInner + gLen, 0);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(gInner + gLen + head * 0.6, 0);
        ctx.lineTo(gInner + gLen - head * 0.55, -head * 0.62);
        ctx.lineTo(gInner + gLen - head * 0.55, head * 0.62);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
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

      // Clean circular radar scope backdrop (more translucent on mobile so ships show through)
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, rRad, 0, HB.Math.TWO_PI);
      ctx.fillStyle = this.mobilePerfMode ? 'rgba(6, 12, 24, 0.40)' : 'rgba(6, 12, 24, 0.88)';
      ctx.fill();
      ctx.clip();

      const toRadar = (wx, wy) => ({
        x: cx + (wx - player.body.x) * scale,
        y: cy + (wy - player.body.y) * scale
      });

      // Subtle planet horizon disc when in Planetary Orbit
      if (hasPlanets) {
        for (let i = 0; i < world.planets.length; i++) {
          const pl = world.planets[i];
          if (!pl) continue;
          const pt = toRadar(pl.x, pl.y);
          const pr = pl.radius * scale;
          ctx.fillStyle = this.mobilePerfMode ? 'rgba(20, 48, 84, 0.34)' : 'rgba(20, 48, 84, 0.55)';
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pr, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.strokeStyle = 'rgba(92, 214, 255, 0.65)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pr, 0, HB.Math.TWO_PI);
          ctx.stroke();
        }
      }

      // Minimal single mid-range ring & subtle crosshairs
      ctx.strokeStyle = 'rgba(138, 174, 214, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, rRad * 0.5, 0, HB.Math.TWO_PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - rRad, cy);
      ctx.lineTo(cx + rRad, cy);
      ctx.moveTo(cx, cy - rRad);
      ctx.lineTo(cx, cy + rRad);
      ctx.stroke();

      const clampToEdge = (rx, ry, pad) => {
        const dx = rx - cx;
        const dy = ry - cy;
        const d = Math.hypot(dx, dy);
        const maxR = rRad - (pad || 5);
        if (d <= maxR || d < 0.001) return { x: rx, y: ry, clamped: false };
        return { x: cx + (dx / d) * maxR, y: cy + (dy / d) * maxR, clamped: true };
      };

      // Convoy Route dashed line (when in Convoy Escort/Raid)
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
