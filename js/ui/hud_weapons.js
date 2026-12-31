(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  if (!HB.HUDController) return;

  const mixinMethods = {
    /** Summarize a Warship firing group's assigned weapons (e.g. "2x FLAK" or "FLAK + VORTEX") */
    _summarizeGroup(slots) {
      if (!slots || slots.length === 0) return { name: 'NONE', role: 'Unassigned', pill: '' };
      const counts = {};
      const order = [];
      for (let i = 0; i < slots.length; i++) {
        const sn = slots[i].def.shortName;
        if (!counts[sn]) {
          counts[sn] = 0;
          order.push(sn);
        }
        counts[sn]++;
      }
      const label = order.map((sn) => (counts[sn] > 1 ? `${counts[sn]}x ${sn}` : sn)).join(' + ');
      return {
        name: label,
        role: slots[0].def.roleLabel,
        pill: this._getDamagePillHtml(slots[0].def),
        cost: this._formatSlotCost(slots[0].def)
      };
    },

    /** Build bottom-center HUD weapon cards (2-slot Fighter OR Role-Button LMB / RMB / STEADY & PD Warship strip) */
    bindPlayerWeapons(playerShip) {
      this.elWeaponSlots.innerHTML = '';
      this.weaponSlotRefs = [];
      this.corvetteHudRefs = null;

      const isShieldFree = Boolean(playerShip && playerShip.def && playerShip.def.hasShield === false);
      const isQuadPlayer = Boolean(playerShip && playerShip.hasQuadShields);
      const hasRangeWeapons = Boolean(
        playerShip && Array.isArray(playerShip.weapons) && playerShip.weapons.length > 0
      );
      if (this.elBtnToggleArcs) {
        this.elBtnToggleArcs.classList.toggle('hidden', !hasRangeWeapons);
      }
      if (this.elCtrlV) {
        this.elCtrlV.classList.toggle('hidden', !hasRangeWeapons);
      }
      const hcgWarship = document.getElementById('hcg-body-warship');
      const hcgBomber = document.getElementById('hcg-body-bomber');
      const hcgStrike = document.getElementById('hcg-body-strike');
      const isBomberGuide = Boolean(playerShip && playerShip.def && playerShip.def.shipClass === 'Bomber');
      if (hcgWarship && hcgStrike) {
        hcgWarship.classList.toggle('hidden', isShieldFree);
        if (hcgBomber) hcgBomber.classList.toggle('hidden', !isBomberGuide);
        hcgStrike.classList.toggle('hidden', !isShieldFree || isBomberGuide);
      }
      if (this.elShieldChip) {
        this.elShieldChip.classList.toggle('hidden', isShieldFree);
      }
      if (this.elShieldName && playerShip && playerShip.def && !isShieldFree) {
        if (playerShip.hasQuadShields) {
          this.elShieldName.textContent = 'BALANCED';
        } else {
          const arcTotalDeg =
            playerShip.def.frontArcTotalDeg ||
            Math.round(playerShip.def.frontArcHalfAngle * HB.Math.RAD_TO_DEG) * 2;
          this.elShieldName.textContent = `FRONT SHIELD ${arcTotalDeg}°`;
        }
      }
      if (this.elCtrlQ) {
        this.elCtrlQ.classList.toggle('hidden', isShieldFree);
        if (!isShieldFree) {
          this.elCtrlQ.innerHTML = playerShip && playerShip.hasQuadShields
            ? '<kbd>Q</kbd> Power Shift'
            : '<kbd>Q</kbd> Front Shield';
        }
      }

      const isWarship =
        playerShip &&
        playerShip.def &&
        (playerShip.def.shipClass === 'Bomber' ||
          playerShip.def.shipClass === 'Corvette' ||
          playerShip.def.shipClass === 'Frigate' ||
          playerShip.def.shipClass === 'Destroyer' ||
          playerShip.def.shipClass === 'Cruiser');
      const usesSecCap = Boolean(playerShip.usesSecondaryCapacitor);
      const primarySlots = isWarship ? playerShip.weapons.filter((sl) => sl.controlGroup === 'primary') : [];
      const secondarySlots = isWarship ? playerShip.weapons.filter((sl) => sl.controlGroup === 'secondary') : [];
      const secBankSlots = isWarship ? playerShip.weapons.filter((sl) => sl.controlGroup === 'secondary_bank') : [];
      const steadySlots = isWarship ? playerShip.weapons.filter((sl) => sl.controlGroup === 'steady') : [];
      const autoSlots = isWarship ? playerShip.weapons.filter((sl) => sl.controlGroup === 'auto') : [];
      const hasAutoPd = Boolean(isWarship && !usesSecCap && (autoSlots.length > 0 || steadySlots.length > 0));
      if (this.elCtrlMmb) {
        this.elCtrlMmb.classList.toggle('hidden', !usesSecCap);
      }
      if (this.elCtrlT) {
        this.elCtrlT.classList.toggle('hidden', !hasAutoPd);
      }
      this.elWeaponSlots.classList.toggle('corvette-weapons-col', isWarship);

      if (isWarship) {
        this._bindWarshipWeaponTiles(playerShip, {
          isQuadPlayer,
          usesSecCap,
          hasAutoPd,
          primarySlots,
          secondarySlots,
          secBankSlots,
          steadySlots,
          autoSlots
        });
        return;
      }

      this._bindFighterWeaponTiles(playerShip);
    },

    _bindWarshipWeaponTiles(playerShip, cfg) {
      const {
        isQuadPlayer,
        usesSecCap,
        hasAutoPd,
        primarySlots,
        secondarySlots,
        secBankSlots,
        steadySlots,
        autoSlots
      } = cfg;
      {
        const portBroad = primarySlots.find((sl) => sl.mount && sl.mount.id === 'broad_port');
        const stbdBroad = primarySlots.find((sl) => sl.mount && sl.mount.id === 'broad_stbd');
        const portProw = primarySlots.find((sl) => sl.mount && sl.mount.id === 'prow_port');
        const stbdProw = primarySlots.find((sl) => sl.mount && sl.mount.id === 'prow_stbd');
        const isBroadsidePair = Boolean(portBroad && stbdBroad);
        const isAsymmetricProw = Boolean(
          portProw && stbdProw && portProw.def && stbdProw.def && portProw.def.id !== stbdProw.def.id
        );
        const isMirroredBroadside = isBroadsidePair || isAsymmetricProw;
        const splitPortSlot = isBroadsidePair ? portBroad : isAsymmetricProw ? portProw : null;
        const splitStbdSlot = isBroadsidePair ? stbdBroad : isAsymmetricProw ? stbdProw : null;
        const isAsymmetricSplit = Boolean(
          splitPortSlot &&
            splitStbdSlot &&
            splitPortSlot.def &&
            splitStbdSlot.def &&
            splitPortSlot.def.id !== splitStbdSlot.def.id
        );

        const compactSideName = (w) => {
          if (!w) return '';
          const sn = String(w.shortName || w.name || '').trim();
          return sn.length > 7 ? sn.split(/\s+/)[0].slice(0, 7) : sn;
        };

        const buildPipStripHtml = (count, extraCls) => {
          let html = `<div class="weapon-pip-strip${extraCls ? ` ${extraCls}` : ''}">`;
          for (let pi = 0; pi < count; pi++) {
            html += '<span class="weapon-pip"><span class="weapon-pip-fill" style="width:100%"></span></span>';
          }
          html += '</div>';
          return html;
        };

        const buildMountPipsHtml = (groupSlots) => {
          if (!playerShip || !playerShip.hasDirectionalArmor || !Array.isArray(groupSlots) || groupSlots.length === 0) {
            return '';
          }
          let html = '<span class="weapon-mount-pips" aria-label="Mount integrity">';
          for (let mi = 0; mi < groupSlots.length; mi++) {
            const m = groupSlots[mi] && groupSlots[mi].mount;
            const lbl = (m && m.label) || `Mount ${mi + 1}`;
            html += `<span class="mount-pip mp-ok" title="${lbl}"><span class="mount-pip-fill"></span></span>`;
          }
          html += '</span>';
          return html;
        };

        const makeCompactWeaponTile = (hotkey, extraClass, summary, mirrored, silentArcStatus, splitLabels, groupSlots) => {
          const card = document.createElement('div');
          const leadDef = groupSlots && groupSlots[0] && groupSlots[0].def;
          const mineDef = groupSlots ? (groupSlots.find((sl) => sl && sl.def && sl.def.isMine) || {}).def : null;
          const pipCount = !mirrored
            ? mineDef && (mineDef.maxActiveMines || 0) >= 2
              ? mineDef.maxActiveMines
              : leadDef && leadDef.magSize >= 2 && leadDef.magSize <= 12
                ? leadDef.magSize
                : 0
            : 0;
          const hasPips = pipCount > 1;
          card.className = `weapon-slot slot-compact ${extraClass}${silentArcStatus ? ' slot-arc-silent' : ''}${hasPips ? ' has-pips' : ''}`;
          const pLbl = splitLabels ? splitLabels.port : 'P';
          const sLbl = splitLabels ? splitLabels.stbd : 'S';
          const asymCls = splitLabels ? ' is-asymmetric' : '';
          const barHtml = mirrored
            ? `
            <div class="weapon-split-bars">
              <div class="weapon-split-cell">
                <div class="weapon-split-label${asymCls}" data-side="port"><span>${pLbl}</span>${silentArcStatus ? '' : '<span class="split-status">RDY</span>'}</div>
                <div class="weapon-split-track"><div class="weapon-split-fill" data-side="port"></div></div>
              </div>
              <div class="weapon-split-cell">
                <div class="weapon-split-label${asymCls}" data-side="stbd"><span>${sLbl}</span>${silentArcStatus ? '' : '<span class="split-status">RDY</span>'}</div>
                <div class="weapon-split-track"><div class="weapon-split-fill" data-side="stbd"></div></div>
              </div>
            </div>`
            : hasPips
              ? `
            ${buildPipStripHtml(pipCount, mineDef ? 'is-mine-pips' : '')}
            <div class="weapon-single-bar-wrap">
              <div class="weapon-cd-track compact-track">
                <div class="weapon-cd-fill"></div>
              </div>
            </div>`
              : `
            <div class="weapon-single-bar-wrap">
              <div class="weapon-cd-track compact-track">
                <div class="weapon-cd-fill"></div>
              </div>
            </div>`;
          const mountPipsHtml = buildMountPipsHtml(groupSlots);
          card.innerHTML = `
            <div class="weapon-slot-top">
              <span class="weapon-hotkey">${hotkey}</span>
              <span class="weapon-cost">${mirrored || silentArcStatus ? '' : 'RDY'}</span>
            </div>
            <div class="weapon-name-row">
              <span class="weapon-name">${summary.name}</span>
              ${mountPipsHtml}
            </div>
            ${barHtml}
          `;
          if (splitLabels && splitLabels.title) {
            card.title = splitLabels.title;
          }
          this.elWeaponSlots.appendChild(card);
          return {
            card,
            hotkeyEl: card.querySelector('.weapon-hotkey'),
            nameEl: card.querySelector('.weapon-name'),
            baseName: summary.name,
            costEl: card.querySelector('.weapon-cost'),
            roleEl: null,
            baseRole: '',
            cdFill: card.querySelector('.weapon-cd-fill'),
            pipFills: hasPips ? Array.from(card.querySelectorAll('.weapon-pip-fill')) : null,
            pipCount,
            mountPips: mountPipsHtml ? Array.from(card.querySelectorAll('.mount-pip')) : null,
            portFill: card.querySelector('.weapon-split-fill[data-side="port"]'),
            stbdFill: card.querySelector('.weapon-split-fill[data-side="stbd"]'),
            portLabel: card.querySelector('.weapon-split-label[data-side="port"]'),
            stbdLabel: card.querySelector('.weapon-split-label[data-side="stbd"]'),
            portStatus: card.querySelector('.weapon-split-label[data-side="port"] .split-status'),
            stbdStatus: card.querySelector('.weapon-split-label[data-side="stbd"] .split-status')
          };
        };

        const makeSecondaryCapacitorCard = (bankSlots) => {
          const w = bankSlots && bankSlots[0] && bankSlots[0].def;
          const displayName = w ? w.name.replace(/^MK-I+\s+/i, '') : 'Secondary Bank';
          const ticks = w && w.secCapTicks > 1 ? w.secCapTicks : 0;
          const hasPips = ticks > 1;
          let tickMarksHtml = '';
          if (ticks > 1) {
            for (let t = 1; t < ticks; t++) {
              const pct = ((t / ticks) * 100).toFixed(2);
              tickMarksHtml += `<span class="sec-cap-tick" style="left:${pct}%"></span>`;
            }
          }
          const card = document.createElement('div');
          card.className = `weapon-slot slot-compact slot-sec-cap-hud${hasPips ? ' has-pips' : ''}`;
          card.id = 'hud-sec-cap-card';
          card.title = `${displayName} — Hold or tap MMB / Space to fire Secondary Capacitor Bank (Manual Aim)`;
          const mountPipsHtml = buildMountPipsHtml(bankSlots);
          card.innerHTML = `
            <div class="weapon-slot-top">
              <span class="weapon-hotkey">MMB · SPC</span>
              <span class="weapon-cost sec-cap-pct">${hasPips ? 'RDY' : '100%'}</span>
            </div>
            <div class="weapon-name-row">
              <span class="weapon-name">${displayName}</span>
              ${mountPipsHtml}
            </div>
            ${hasPips ? buildPipStripHtml(ticks, 'is-cap-pips') : ''}
            <div class="weapon-single-bar-wrap">
              <div class="weapon-cd-track compact-track sec-cap-track">
                <div class="weapon-cd-fill sec-cap-fill" style="width:100%"></div>
                ${tickMarksHtml}
              </div>
            </div>
          `;
          this.elWeaponSlots.appendChild(card);
          return {
            card,
            hotkeyEl: card.querySelector('.weapon-hotkey'),
            costEl: card.querySelector('.sec-cap-pct'),
            roleEl: null,
            baseRole: '',
            cdFill: card.querySelector('.sec-cap-fill'),
            pipFills: hasPips ? Array.from(card.querySelectorAll('.weapon-pip-fill')) : null,
            pipCount: ticks,
            mountPips: mountPipsHtml ? Array.from(card.querySelectorAll('.mount-pip')) : null
          };
        };

        const makeCompactPdPill = (pdSlots) => {
          const card = document.createElement('div');
          card.className = 'weapon-slot slot-auto-hud slot-pd-pill';
          const mountPipsHtml = buildMountPipsHtml(pdSlots);
          card.innerHTML = `
            <span class="weapon-hotkey">[T] PD</span>
            ${mountPipsHtml}
            <span class="pd-pill-state">ON</span>
            <div class="weapon-cd-track compact-track">
              <div class="weapon-cd-fill"></div>
            </div>
          `;
          this.elWeaponSlots.appendChild(card);
          return {
            card,
            hotkeyEl: card.querySelector('.weapon-hotkey'),
            costEl: card.querySelector('.pd-pill-state'),
            roleEl: null,
            baseRole: '',
            cdFill: card.querySelector('.weapon-cd-fill'),
            mountPips: mountPipsHtml ? Array.from(card.querySelectorAll('.mount-pip')) : null
          };
        };

        const pSummary = this._summarizeGroup(primarySlots);
        let pSplitLabels = null;
        if (isAsymmetricSplit) {
          pSummary.name = isBroadsidePair ? 'MIXED BROADSIDE' : 'MIXED PROW';
          pSplitLabels = {
            port: `P·${compactSideName(splitPortSlot.def)}`,
            stbd: `S·${compactSideName(splitStbdSlot.def)}`,
            title: `Port: ${splitPortSlot.def.name} · Starboard: ${splitStbdSlot.def.name}`
          };
        }
        const sSummary = this._summarizeGroup(secondarySlots);
        const silentArcPrimary = isQuadPlayer;
        const pRef = makeCompactWeaponTile('LMB', '', pSummary, isMirroredBroadside, silentArcPrimary, pSplitLabels, primarySlots);
        const sRef = makeCompactWeaponTile('RMB', 'slot-secondary-hud', sSummary, false, false, null, secondarySlots);
        const pdSlots = autoSlots.length > 0 ? autoSlots : steadySlots;
        const aRef = usesSecCap
          ? makeSecondaryCapacitorCard(secBankSlots)
          : hasAutoPd
            ? makeCompactPdPill(pdSlots)
            : null;

        this.corvetteHudRefs = {
          primary: {
            ref: pRef,
            slots: primarySlots,
            isMirroredBroadside,
            silentArcStatus: silentArcPrimary,
            portSlot: splitPortSlot,
            stbdSlot: splitStbdSlot
          },
          secondary: { ref: sRef, slots: secondarySlots, silentArcStatus: false },
          auto: usesSecCap
            ? { ref: aRef, slots: secBankSlots, isSecCap: true }
            : hasAutoPd
              ? { ref: aRef, slots: autoSlots.length > 0 ? autoSlots : steadySlots, hasSteady: steadySlots.length > 0, isPdPill: true }
              : null
        };
        return;
      }
    },

    _bindFighterWeaponTiles(playerShip) {
      // Fighter 2-Slot Dual-Trigger Cards
      const triggerLabels = ['LMB / SPACE', 'RMB / F'];
      playerShip.weapons.forEach((slot, idx) => {
        const w = slot.def;
        const card = document.createElement('div');
        const isHullWpn = w && w.damageType !== 'energy';
        const pipCount =
          w && w.isMine && (w.maxActiveMines || 3) >= 2
            ? w.maxActiveMines || 3
            : w && w.magSize >= 2 && w.magSize <= 12
              ? w.magSize
              : 0;
        const hasPips = pipCount > 1;
        card.className = `weapon-slot ${idx === 1 ? 'slot-secondary-hud' : ''} ${isHullWpn ? 'role-hull' : 'role-shield'}${hasPips ? ' has-pips' : ''}`;
        card.id = `weapon-slot-${idx + 1}`;
        const mineBadgeHtml = w.isMine
          ? `<span class="mine-cap-badge">MINES 0/${w.maxActiveMines || 3}</span>`
          : '';
        let pipHtml = '';
        if (hasPips) {
          pipHtml = `<div class="weapon-pip-strip${w.isMine ? ' is-mine-pips' : ''}">`;
          for (let pi = 0; pi < pipCount; pi++) {
            pipHtml += '<span class="weapon-pip"><span class="weapon-pip-fill" style="width:100%"></span></span>';
          }
          pipHtml += '</div>';
        }
        card.innerHTML = `
          <div class="weapon-slot-top">
            <span class="weapon-hotkey">${triggerLabels[idx] || `SLOT ${idx + 1}`}</span>
            <span class="weapon-cost">RDY</span>
          </div>
          <div class="weapon-name-row">
            <span class="weapon-name">${w.shortName}</span>
            ${this._getDamagePillHtml(w, true)}
          </div>
          <div class="weapon-role-row">
            <span class="weapon-role">${w.roleLabel}</span>
            ${mineBadgeHtml}
          </div>
          ${pipHtml}
          <div class="weapon-cd-track">
            <div class="weapon-cd-fill"></div>
          </div>
        `;
        this.elWeaponSlots.appendChild(card);
        this.weaponSlotRefs.push({
          card,
          costEl: card.querySelector('.weapon-cost'),
          cdFill: card.querySelector('.weapon-cd-fill'),
          mineBadge: card.querySelector('.mine-cap-badge'),
          pipFills: hasPips ? Array.from(card.querySelectorAll('.weapon-pip-fill')) : null,
          pipCount
        });
      });
    },

    _updateWeaponSlotsHud(world, player, enemy) {
      // Weapon Slots Update (Compact Warship Cooldown Tiles vs Fighter 2-Slot Strip)
      const cdMult =
        typeof player.getWeaponCooldownMult === 'function' ? player.getWeaponCooldownMult() : 1;
      const ionTargetShared =
        world.lockedTarget && world.lockedTarget.alive ? world.lockedTarget : enemy;
      const targetFacingShieldUpShared = Boolean(
        ionTargetShared &&
          ionTargetShared.alive &&
          player.body &&
          typeof ionTargetShared.isShieldUpFacingPoint === 'function' &&
          ionTargetShared.isShieldUpFacingPoint(player.body.x, player.body.y)
      );

      if (this.corvetteHudRefs) {
        this._updateWarshipWeaponTiles(
          world,
          player,
          cdMult,
          ionTargetShared,
          targetFacingShieldUpShared
        );
      } else {
        this._updateFighterWeaponTiles(
          world,
          player,
          cdMult,
          ionTargetShared,
          targetFacingShieldUpShared
        );
      }
    },

    _updateWarshipSplitSide(slot, fillEl, labelEl, statusEl, cdMult) {
      if (!slot || !fillEl) return;
      const isFried = !slot.offline && (slot.ionFriedTimer || 0) > 0.05;
      if (labelEl) {
        labelEl.classList.toggle('side-bearing', Boolean(slot.canBearOnCursor && !slot.offline && !isFried));
      }
      if (slot.offline) {
        const rb = Math.round((slot.rebootProgress || 0) * 100);
        fillEl.style.width = `${rb}%`;
        fillEl.classList.add('is-offline');
        fillEl.classList.remove('is-reloading', 'is-ion-fried');
        if (labelEl) {
          labelEl.classList.add('is-offline');
          labelEl.classList.remove('is-reloading', 'is-ion-fried');
        }
        if (statusEl) statusEl.textContent = slot.sheared ? 'LOST' : rb > 0 ? `${rb}%` : 'OFF';
        return;
      }
      fillEl.classList.remove('is-offline');
      if (labelEl) labelEl.classList.remove('is-offline');
      if (isFried) {
        const fp = HB.Math.clamp((slot.ionFriedTimer || 0) / 6.0, 0.06, 1);
        fillEl.style.width = `${(fp * 100).toFixed(1)}%`;
        fillEl.classList.add('is-ion-fried');
        fillEl.classList.remove('is-reloading');
        if (labelEl) {
          labelEl.classList.add('is-ion-fried');
          labelEl.classList.remove('is-reloading');
        }
        if (statusEl) statusEl.textContent = `ION ${slot.ionFriedTimer.toFixed(1)}s`;
        return;
      }
      fillEl.classList.remove('is-ion-fried');
      if (labelEl) labelEl.classList.remove('is-ion-fried');
      if (slot.charge) {
        const p = HB.Math.clamp(slot.charge.elapsed / Math.max(slot.charge.duration, 0.001), 0, 1);
        fillEl.style.width = `${(p * 100).toFixed(1)}%`;
        fillEl.classList.remove('is-reloading');
        if (labelEl) labelEl.classList.remove('is-reloading');
        if (statusEl) statusEl.textContent = 'CHG';
      } else if ((slot.cooldownTimer || 0) > 0.02) {
        const effCd = Math.max((slot.def.cooldown || 1) * cdMult, 0.01);
        const p = HB.Math.clamp(1 - slot.cooldownTimer / effCd, 0, 1);
        fillEl.style.width = `${(p * 100).toFixed(1)}%`;
        fillEl.classList.add('is-reloading');
        if (labelEl) labelEl.classList.add('is-reloading');
        if (statusEl) statusEl.textContent = `${slot.cooldownTimer.toFixed(1)}s`;
      } else {
        fillEl.style.width = '100%';
        fillEl.classList.remove('is-reloading');
        if (labelEl) labelEl.classList.remove('is-reloading');
        if (statusEl) statusEl.textContent = 'RDY';
      }
    },

    _updateWarshipWeaponGroup(entry, world, player, cdMult, ionTargetShared, targetFacingShieldUpShared) {
      const { ref, slots } = entry;
      if (!slots || slots.length === 0) {
        if (ref.cdFill) ref.cdFill.style.width = '0%';
        return;
      }
      if (entry.isMirroredBroadside) {
        this._updateWarshipSplitSide(entry.portSlot, ref.portFill, ref.portLabel, ref.portStatus, cdMult);
        this._updateWarshipSplitSide(entry.stbdSlot, ref.stbdFill, ref.stbdLabel, ref.stbdStatus, cdMult);
      }

      let anyCharging = false;
      let chargePct = 0;
      let anyBeam = false;
      let anyTether = false;
      let maxReady = 0;
      let minCdSec = Infinity;
      let offlineCount = 0;
      let shearedCount = 0;
      let friedCount = 0;
      let minFriedSec = Infinity;
      let maxReboot = 0;

      for (let i = 0; i < slots.length; i++) {
        const sl = slots[i];
        if (sl.offline) {
          offlineCount++;
          if (sl.sheared) shearedCount++;
          if ((sl.rebootProgress || 0) > maxReboot) maxReboot = sl.rebootProgress || 0;
          continue;
        }
        if ((sl.ionFriedTimer || 0) > 0.05) {
          friedCount++;
          if (sl.ionFriedTimer < minFriedSec) minFriedSec = sl.ionFriedTimer;
          continue;
        }
        if (sl.charge) {
          anyCharging = true;
          chargePct = Math.max(
            chargePct,
            HB.Math.clamp(sl.charge.elapsed / Math.max(sl.charge.duration, 0.001), 0, 1)
          );
        }
        if (sl.beamActive) anyBeam = true;
        if (sl.tetherActive) anyTether = true;
        const remSec =
          (sl.reloadTimer || 0) > 0 ? sl.reloadTimer : (sl.cooldownTimer || 0);
        if (remSec < minCdSec) minCdSec = remSec;
        const effRel = (sl.def.reloadTime || 0) * cdMult;
        const effCd = (sl.def.cooldown || 0) * cdMult;
        const r =
          (sl.reloadTimer || 0) > 0 && effRel > 0
            ? HB.Math.clamp(1 - sl.reloadTimer / effRel, 0, 1)
            : effCd > 0
              ? HB.Math.clamp(1 - sl.cooldownTimer / effCd, 0, 1)
              : 1;
        if (r > maxReady) maxReady = r;
      }

      const hasCloakSlot = slots.some((sl) => sl.def && sl.def.isCloak);
      const hasTractorSlot = slots.some((sl) => sl.def && sl.def.isTractor);
      const hasPpdSlot = slots.some((sl) => sl.def && sl.def.isPpd);
      const hasDecoySlot = slots.some((sl) => sl.def && sl.def.isDecoy);
      const hasIonSlot = slots.some((sl) => sl.def && sl.def.isIon);
      const hasShieldDisruptorSlot = slots.some((sl) => sl.def && sl.def.isShieldDisruptor);
      const mineSlot = slots.find((sl) => sl.def && sl.def.isMine);
      const cloakActiveNow = Boolean(hasCloakSlot && player.cloaked);
      const cloakAmbushReady = Boolean(
        cloakActiveNow &&
          (player.cloakMaxDuration || 6.5) - (player.cloakTimer || 0) >= 1.0 &&
          (player.cloakRevealTimer || 0) <= 0
      );
      const cloakWarmupNow = Boolean(
        hasCloakSlot && !player.cloaked && (player.cloakShieldLockTimer || 0) > 0.05
      );
      const activeTractor =
        hasTractorSlot && world.tractorBeams
          ? world.tractorBeams.find((tb) => tb && tb.owner === player && (tb.life || 0) > 0.02)
          : null;
      const activePpd =
        hasPpdSlot && world.ppdVolleys
          ? world.ppdVolleys.find((pv) => pv && pv.owner === player && (pv.pulsesRemaining || 0) > 0)
          : null;
      const ppdTooClose = Boolean(
        hasPpdSlot &&
          !activePpd &&
          ionTargetShared &&
          ionTargetShared.alive &&
          Math.max(
            0,
            HB.Math.dist(player.body.x, player.body.y, ionTargetShared.body.x, ionTargetShared.body.y) -
              (player.body.radius || 0) -
              (ionTargetShared.body.radius || 0)
          ) < 650
      );
      const activeDecoy =
        hasDecoySlot && world.decoys
          ? world.decoys.find((dec) => dec && dec.alive && dec.owner === player && (dec.life || 0) > 0.02)
          : null;
      const allOffline = offlineCount >= slots.length;
      const allFried = !allOffline && friedCount > 0 && offlineCount + friedCount >= slots.length;
      const partialOffline = (offlineCount > 0 || friedCount > 0) && !allOffline && !allFried;
      const ionShieldBlocked = Boolean(
        hasIonSlot && !allOffline && !allFried && ionTargetShared && ionTargetShared.alive && targetFacingShieldUpShared
      );
      const shdDisruptorNoShield = Boolean(
        hasShieldDisruptorSlot &&
          !allOffline &&
          !allFried &&
          ionTargetShared &&
          ionTargetShared.alive &&
          !targetFacingShieldUpShared
      );
      const isRecharging =
        !allOffline &&
        !allFried &&
        !cloakActiveNow &&
        !activeTractor &&
        !activePpd &&
        !activeDecoy &&
        !anyCharging &&
        !anyBeam &&
        !anyTether &&
        minCdSec > 0.02 &&
        minCdSec < Infinity;

      let activeMines = 0;
      if (mineSlot) {
        if (world.projectiles) {
          for (let mi = 0; mi < world.projectiles.length; mi++) {
            const p = world.projectiles[mi];
            if (p.alive && p.isMine && p.owner === player) activeMines++;
          }
        }
        const maxMines = mineSlot.def.maxActiveMines || 4;
        if (ref.nameEl) {
          ref.nameEl.textContent = ref.pipFills ? 'MINES' : `MINES ${activeMines}/${maxMines}`;
        }
        if (ref.pipFills) {
          this._updatePipStrip(ref.pipFills, Math.max(0, maxMines - activeMines));
        }
      } else if (ref.pipFills && slots[0] && slots[0].def && slots[0].def.magSize > 0) {
        const s0 = slots[0];
        const mSize = s0.def.magSize;
        if ((s0.reloadTimer || 0) > 0.02 && s0.def.reloadTime > 0) {
          const relRatio = HB.Math.clamp(1 - s0.reloadTimer / (s0.def.reloadTime * cdMult), 0, 1);
          this._updatePipStrip(ref.pipFills, relRatio * mSize);
        } else {
          const mRem = s0.magAmmo !== undefined ? s0.magAmmo : mSize;
          this._updatePipStrip(ref.pipFills, mRem);
        }
      }

      const allSheared = shearedCount >= slots.length && slots.length > 0;
      const onlineCount = Math.max(0, slots.length - offlineCount - friedCount);
      if (ref.mountPips) {
        this._updateMountPips(ref.mountPips, slots);
      }

      ref.card.classList.toggle('mount-offline', allOffline);
      ref.card.classList.toggle('mount-sheared', allSheared);
      ref.card.classList.toggle('is-ion-fried', allFried);
      ref.card.classList.toggle('mount-partial', partialOffline);
      ref.card.classList.toggle('charging', !allOffline && !allFried && anyCharging);
      ref.card.classList.toggle('firing-beam', !allOffline && !allFried && anyBeam);
      ref.card.classList.toggle('firing-tether', !allOffline && !allFried && (anyTether || cloakActiveNow));
      ref.card.classList.toggle('cloak-ambush-ready', cloakAmbushReady);
      ref.card.classList.toggle('active-tractor', Boolean(activeTractor || activePpd));
      ref.card.classList.toggle('active-decoy', Boolean(activeDecoy));
      ref.card.classList.toggle('is-reloading', isRecharging);
      ref.card.classList.toggle(
        'ion-shield-blocked',
        (ionShieldBlocked || shdDisruptorNoShield || ppdTooClose) && !isRecharging
      );
      ref.card.classList.remove('low-energy');

      if (!entry.isPdPill && ref.costEl) {
        const mineAtCap = Boolean(mineSlot && activeMines >= (mineSlot.def.maxActiveMines || 4));
        const offLabel = allSheared ? 'LOST' : maxReboot > 0.02 ? `FIX ${Math.round(maxReboot * 100)}%` : 'OFF';
        const partialBadge = `${onlineCount}/${slots.length}`;
        if (entry.isMirroredBroadside) {
          ref.costEl.textContent = allOffline
            ? offLabel
            : allFried
              ? `FRIED ${minFriedSec.toFixed(1)}s`
              : partialOffline
                ? partialBadge
                : '';
        } else if (entry.silentArcStatus) {
          ref.costEl.textContent = allOffline
            ? offLabel
            : allFried
              ? `FRIED ${minFriedSec.toFixed(1)}s`
              : partialOffline
                ? partialBadge
                : '';
        } else if (allOffline) {
          ref.costEl.textContent = offLabel;
        } else if (allFried) {
          ref.costEl.textContent = `FRIED ${minFriedSec.toFixed(1)}s`;
        } else if (cloakActiveNow) {
          const remStr = Math.max(0, player.cloakTimer || 0).toFixed(1);
          ref.costEl.textContent = cloakAmbushReady ? `+40% ${remStr}s` : `CLOAK ${remStr}s`;
        } else if (activeTractor) {
          ref.costEl.textContent = `LOCK ${activeTractor.life.toFixed(1)}s`;
        } else if (activePpd) {
          ref.costEl.textContent = `PPD ${activePpd.pulsesRemaining}×`;
        } else if (activeDecoy) {
          ref.costEl.textContent = `DECOY ${activeDecoy.life.toFixed(1)}s`;
        } else if (cloakWarmupNow) {
          ref.costEl.textContent = `SHD ${(player.cloakShieldLockTimer || 0).toFixed(1)}s`;
        } else if (anyCharging) {
          ref.costEl.textContent = 'CHG';
        } else if (anyBeam || anyTether) {
          ref.costEl.textContent = 'FIRE';
        } else if (ppdTooClose && !isRecharging) {
          ref.costEl.textContent = '<650m';
        } else if (mineAtCap) {
          ref.costEl.textContent = 'CAP';
        } else if (minCdSec > 0.05 && minCdSec < Infinity) {
          ref.costEl.textContent = `${minCdSec.toFixed(1)}s`;
        } else if (ionShieldBlocked) {
          ref.costEl.textContent = 'SHD BLK';
        } else if (shdDisruptorNoShield) {
          ref.costEl.textContent = 'NO SHD';
        } else if (partialOffline) {
          ref.costEl.textContent = partialBadge;
        } else {
          ref.costEl.textContent = 'RDY';
        }
      }

      if (ref.cdFill) {
        ref.cdFill.classList.toggle('is-offline', allOffline);
        ref.cdFill.classList.toggle('is-ion-fried', allFried);
        ref.cdFill.classList.toggle('is-reloading', isRecharging);
        if (allOffline) {
          ref.cdFill.style.width = `${(maxReboot * 100).toFixed(1)}%`;
        } else if (allFried) {
          const friedFrac = HB.Math.clamp(minFriedSec / 6.0, 0.06, 1);
          ref.cdFill.style.width = `${(friedFrac * 100).toFixed(1)}%`;
        } else if (cloakActiveNow) {
          const cloakFrac = HB.Math.clamp(
            (player.cloakTimer || 0) / Math.max(0.5, player.cloakMaxDuration || 6.5),
            0,
            1
          );
          ref.cdFill.style.width = `${(cloakFrac * 100).toFixed(1)}%`;
        } else if (activeTractor) {
          const tFrac = HB.Math.clamp(
            activeTractor.life / Math.max(0.5, activeTractor.maxLife || 3.6),
            0,
            1
          );
          ref.cdFill.style.width = `${(tFrac * 100).toFixed(1)}%`;
        } else if (activeDecoy) {
          const dFrac = HB.Math.clamp(
            activeDecoy.life / Math.max(0.5, activeDecoy.maxLife || 5.5),
            0,
            1
          );
          ref.cdFill.style.width = `${(dFrac * 100).toFixed(1)}%`;
        } else if (anyCharging) {
          ref.cdFill.style.width = `${(chargePct * 100).toFixed(1)}%`;
        } else if (anyBeam || anyTether) {
          let maxRampOrHeat = 0;
          for (let i = 0; i < slots.length; i++) {
            const s = slots[i];
            if (s.beamActive) {
              maxRampOrHeat = Math.max(maxRampOrHeat, HB.Math.clamp(s.beamRamp || 0, 0, 1));
            } else if (s.tetherActive || (s.beamHeat || 0) > 0) {
              maxRampOrHeat = Math.max(maxRampOrHeat, HB.Math.clamp(1 - (s.beamHeat || 0), 0, 1));
            }
          }
          ref.cdFill.style.width = `${(maxRampOrHeat * 100).toFixed(1)}%`;
        } else {
          ref.cdFill.style.width = `${(maxReady * 100).toFixed(1)}%`;
        }
      }
    },

    _updateMountPips(mountPips, slots) {
      if (!mountPips || !slots) return;
      const n = Math.min(mountPips.length, slots.length);
      for (let i = 0; i < n; i++) {
        const pip = mountPips[i];
        const sl = slots[i];
        if (!pip || !sl) continue;
        const isLost = Boolean(sl.sheared);
        const isOff = !isLost && Boolean(sl.offline);
        const isFried = !isLost && !isOff && (sl.ionFriedTimer || 0) > 0.05;
        const cls = isLost ? 'mount-pip mp-lost' : isOff ? 'mount-pip mp-off' : isFried ? 'mount-pip mp-fried' : 'mount-pip mp-ok';
        if (pip.className !== cls) {
          pip.className = cls;
        }
        const fill = pip.firstElementChild;
        if (fill) {
          const pct = isOff ? `${Math.round(HB.Math.clamp(sl.rebootProgress || 0, 0, 1) * 100)}%` : '0%';
          if (fill.style.height !== pct) {
            fill.style.height = pct;
          }
        }
      }
    },

    _updatePipStrip(pipFills, filledValue) {
      if (!pipFills || pipFills.length === 0) return;
      for (let k = 0; k < pipFills.length; k++) {
        const fillEl = pipFills[k];
        const frac = HB.Math.clamp(filledValue - k, 0, 1);
        const pctStr = `${(frac * 100).toFixed(1)}%`;
        if (fillEl.style.width !== pctStr) {
          fillEl.style.width = pctStr;
        }
        const pip = fillEl.parentElement;
        if (pip) {
          pip.classList.toggle('is-full', frac >= 0.999);
          pip.classList.toggle('is-charging', frac > 0.01 && frac < 0.999);
        }
      }
    },

    _updateWarshipWeaponTiles(world, player, cdMult, ionTargetShared, targetFacingShieldUpShared) {
      this._updateWarshipWeaponGroup(
        this.corvetteHudRefs.primary,
        world,
        player,
        cdMult,
        ionTargetShared,
        targetFacingShieldUpShared
      );
      this._updateWarshipWeaponGroup(
        this.corvetteHudRefs.secondary,
        world,
        player,
        cdMult,
        ionTargetShared,
        targetFacingShieldUpShared
      );

      const autoGroup = this.corvetteHudRefs.auto;
      if (!autoGroup || !autoGroup.ref) return;
      const aRef = autoGroup.ref;
      if (autoGroup.isSecCap && player.usesSecondaryCapacitor) {
        const capPct = HB.Math.clamp(
          ((player.secCap || 0) / Math.max(1, player.secCapMax || 100)) * 100,
          0,
          100
        );
        const secReadiness =
          typeof player.getSecondaryBankReadiness === 'function'
            ? player.getSecondaryBankReadiness(autoGroup.slots)
            : null;
        const locked = Boolean(player.secCapLocked);
        const lowCap = Boolean(secReadiness && secReadiness.lowCap);
        const firing = Boolean(player.secCapFiring);
        let bankOff = 0;
        let bankSheared = 0;
        let bankMaxRb = 0;
        for (let bi = 0; bi < autoGroup.slots.length; bi++) {
          const sl = autoGroup.slots[bi];
          if (sl.offline || (sl.ionFriedTimer || 0) > 0.05) {
            bankOff++;
            if (sl.sheared) bankSheared++;
            if (sl.offline && (sl.rebootProgress || 0) > bankMaxRb) bankMaxRb = sl.rebootProgress || 0;
          }
        }
        const totalBank = autoGroup.slots.length;
        const allOffline = totalBank > 0 && bankOff >= totalBank;
        const allSheared = totalBank > 0 && bankSheared >= totalBank;
        const partialOffline = bankOff > 0 && !allOffline;
        if (aRef.mountPips) {
          this._updateMountPips(aRef.mountPips, autoGroup.slots);
        }
        aRef.card.classList.toggle('sec-cap-locked', locked || lowCap);
        aRef.card.classList.toggle('sec-cap-firing', firing);
        aRef.card.classList.toggle('slot-offline', allOffline);
        aRef.card.classList.toggle('mount-offline', allOffline);
        aRef.card.classList.toggle('mount-partial', partialOffline);
        if (aRef.cdFill) {
          aRef.cdFill.style.width = `${capPct.toFixed(1)}%`;
        }
        const offText = allSheared ? 'LOST' : bankMaxRb > 0.02 ? `FIX ${Math.round(bankMaxRb * 100)}%` : 'OFF';
        if (aRef.pipFills && aRef.pipCount > 1) {
          const exactCharges = (capPct / 100) * aRef.pipCount;
          this._updatePipStrip(aRef.pipFills, exactCharges);
          if (aRef.costEl) {
            const readyCount = Math.floor(exactCharges + 1e-6);
            const hasCharge = secReadiness ? !secReadiness.locked && !secReadiness.lowCap : readyCount >= 1;
            aRef.costEl.textContent = allOffline
              ? offText
              : locked
                ? 'LOCK'
                : player.secCapOutOfArc
                  ? 'NO ARC'
                  : partialOffline
                    ? `${totalBank - bankOff}/${totalBank}`
                    : hasCharge
                      ? 'RDY'
                      : 'CHG';
          }
        } else if (aRef.costEl) {
          aRef.costEl.textContent = allOffline
            ? offText
            : locked
              ? `LOCK ${Math.round(capPct)}%`
              : lowCap
                ? `CHG ${Math.round(capPct)}%`
                : player.secCapOutOfArc
                  ? 'NO ARC'
                  : partialOffline
                    ? `${totalBank - bankOff}/${totalBank}`
                    : `${Math.round(capPct)}%`;
        }
      } else {
        this._updateWarshipWeaponGroup(
          autoGroup,
          world,
          player,
          cdMult,
          ionTargetShared,
          targetFacingShieldUpShared
        );
        aRef.card.classList.toggle('auto-off', !player.autoEnabled);
        aRef.card.classList.toggle('auto-hold', false);
        if (aRef.hotkeyEl) aRef.hotkeyEl.textContent = '[T] PD';
        if (aRef.costEl) {
          const offCnt = autoGroup.slots.filter((sl) => sl.offline || (sl.ionFriedTimer || 0) > 0.05).length;
          if (autoGroup.slots.length > 0 && offCnt >= autoGroup.slots.length) {
            aRef.costEl.textContent = 'OFF';
          } else if (offCnt > 0 && player.autoEnabled) {
            aRef.costEl.textContent = `${autoGroup.slots.length - offCnt}/${autoGroup.slots.length}`;
          } else {
            aRef.costEl.textContent = player.autoEnabled ? 'ON' : 'OFF';
          }
        }
      }
    },

    _updateFighterWeaponTiles(world, player, cdMult, ionTargetShared, targetFacingShieldUpShared) {
      let playerActiveMines = 0;
      if (world.projectiles) {
        for (let i = 0; i < world.projectiles.length; i++) {
          const p = world.projectiles[i];
          if (p.alive && p.isMine && p.owner === player) playerActiveMines++;
        }
      }

      for (let i = 0; i < player.weapons.length; i++) {
        const slot = player.weapons[i];
        const ref = this.weaponSlotRefs[i];
        if (!ref) continue;

        const isCharging = Boolean(slot.charge);
        const isBeaming = Boolean(slot.beamActive);
        const isReloading = (slot.reloadTimer || 0) > 0.02;
        const isCooldown = !isReloading && (slot.cooldownTimer || 0) > 0.05;
        const isIonBlocked = Boolean(
          slot.def &&
            slot.def.isIon &&
            !isReloading &&
            !isCooldown &&
            ionTargetShared &&
            ionTargetShared.alive &&
            targetFacingShieldUpShared
        );
        const minEn = slot.def.zeroEnergy
          ? 0
          : slot.def.fireMode === 'beam'
            ? Math.max(slot.def.energyCost || 4, 6)
            : slot.def.energyCost;
        const lowEnergy = !isCharging && !isBeaming && minEn > 0 && player.energy < minEn;
        const hasMagPips = Boolean(ref.pipFills && slot.def && !slot.def.isMine && slot.def.magSize >= 2 && slot.def.magSize <= 12);
        const hasMinePips = Boolean(ref.pipFills && slot.def && slot.def.isMine);
        const maxMines = (slot.def && slot.def.maxActiveMines) || 3;
        const mineAtCap = Boolean(hasMinePips && playerActiveMines >= maxMines);

        ref.card.classList.toggle('charging', isCharging);
        ref.card.classList.toggle('firing-beam', isBeaming);
        ref.card.classList.toggle('low-energy', lowEnergy);
        ref.card.classList.toggle('is-reloading', isReloading || (!hasMagPips && isCooldown));
        ref.card.classList.toggle('ion-shield-blocked', isIonBlocked);

        if (ref.costEl) {
          if (isCharging) {
            ref.costEl.textContent = 'CHG';
          } else if (isReloading) {
            ref.costEl.textContent = `RLD ${slot.reloadTimer.toFixed(1)}s`;
          } else if (mineAtCap) {
            ref.costEl.textContent = 'CAP';
          } else if (isCooldown && !hasMagPips) {
            ref.costEl.textContent = `${slot.cooldownTimer.toFixed(1)}s`;
          } else if (isIonBlocked) {
            ref.costEl.textContent = 'SHD BLK';
          } else if (hasMagPips) {
            ref.costEl.textContent = 'RDY';
          } else if (slot.def && slot.def.magSize > 0) {
            const magRem = slot.magAmmo !== undefined ? slot.magAmmo : slot.def.magSize;
            ref.costEl.textContent = `${magRem}/${slot.def.magSize}`;
          } else {
            ref.costEl.textContent = 'RDY';
          }
        }

        if (ref.mineBadge) {
          ref.mineBadge.textContent = `MINES ${playerActiveMines}/${maxMines}`;
          ref.mineBadge.classList.toggle('at-cap', playerActiveMines >= maxMines);
        }

        if (hasMagPips) {
          const mSize = slot.def.magSize;
          if (isReloading && slot.def.reloadTime > 0) {
            const relRatio = HB.Math.clamp(1 - slot.reloadTimer / (slot.def.reloadTime * cdMult), 0, 1);
            this._updatePipStrip(ref.pipFills, relRatio * mSize);
          } else {
            const magRem = slot.magAmmo !== undefined ? slot.magAmmo : mSize;
            this._updatePipStrip(ref.pipFills, magRem);
          }
        } else if (hasMinePips) {
          this._updatePipStrip(ref.pipFills, Math.max(0, maxMines - playerActiveMines));
        }

        if (isCharging) {
          const pct = HB.Math.clamp(
            slot.charge.elapsed / Math.max(slot.charge.duration, 0.001),
            0,
            1
          );
          ref.cdFill.style.width = `${(pct * 100).toFixed(1)}%`;
        } else if (isBeaming) {
          ref.cdFill.style.width = `${(HB.Math.clamp(1 - (slot.beamHeat || 0), 0, 1) * 100).toFixed(1)}%`;
        } else if ((slot.reloadTimer || 0) > 0 && slot.def.reloadTime > 0) {
          const relRatio = HB.Math.clamp(1 - slot.reloadTimer / (slot.def.reloadTime * cdMult), 0, 1);
          ref.cdFill.style.width = `${(relRatio * 100).toFixed(1)}%`;
        } else {
          const readyRatio =
            slot.def.cooldown > 0
              ? HB.Math.clamp(1 - slot.cooldownTimer / (slot.def.cooldown * cdMult), 0, 1)
              : 1;
          ref.cdFill.style.width = `${(readyRatio * 100).toFixed(1)}%`;
        }
      }
    }
  };

  Object.assign(HB.HUDController.prototype, mixinMethods);
})(window);
