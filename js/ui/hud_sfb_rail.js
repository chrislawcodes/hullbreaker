(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  if (!HB.HUDController) return;

  const RGB = (HB.Palette && HB.Palette.RGB) || { AMBER: '251, 191, 36' };
  const rgba =
    (HB.Palette && HB.Palette.rgba) ||
    function (rgbStr, a) {
      return `rgba(${rgbStr}, ${a})`;
    };

  const mixinMethods = {
    /** Cache Unified Right-Edge SFB Rail DOM refs & bind expandable enemy blueprint toggle */
    _initSfbRailElements() {
      this.elRadarZoomMeta = document.getElementById('radar-zoom-meta');
      this.elRadarContactsLabel = document.getElementById('radar-contacts-label');
      this._lastRailSpeedText = '';
      this._lastRadarContactsText = '';

      this.elPlayerPanel = document.getElementById('hud-player-panel');
      this.elPlayerHullLabel = document.getElementById('player-hull-label');
      this.elPlayerRailSpeed = document.getElementById('player-rail-speed');
      this.elPlayerSsdPort = document.getElementById('player-ssd-port');
      this.elPlayerSsdStbd = document.getElementById('player-ssd-stbd');
      this.elPlayerSsdStern = document.getElementById('player-ssd-stern');

      this.elEnemyPanel = document.getElementById('hud-enemy-panel');
      this.elBtnToggleEnemySsd = document.getElementById('btn-toggle-enemy-ssd');
      this._enemySsdExpanded = false;
      if (this.elBtnToggleEnemySsd) {
        this.elBtnToggleEnemySsd.addEventListener('click', (e) => {
          e.stopPropagation();
          this._enemySsdExpanded = !this._enemySsdExpanded;
          this.elBtnToggleEnemySsd.setAttribute('aria-expanded', String(this._enemySsdExpanded));
          this.elBtnToggleEnemySsd.textContent = this._enemySsdExpanded ? '− SHIP' : '+ SHIP';
          this.elBtnToggleEnemySsd.classList.toggle('is-open', this._enemySsdExpanded);
          if (this.elEnemyPanel) {
            this.elEnemyPanel.classList.toggle('is-enemy-expanded', this._enemySsdExpanded);
          }
        });
      }
      this.elEnemyArmorRow = document.getElementById('enemy-armor-row');
      this.elEnemyArmorCanvas = document.getElementById('enemy-armor-canvas');
      this.elEnemyArmorSummary = document.getElementById('enemy-armor-summary');
      this.elEnemySysAlerts = document.getElementById('enemy-sys-alerts');
      this.elEnemyArmorStrip = document.getElementById('enemy-armor-strip');
      this.elEnemySsdPort = document.getElementById('enemy-ssd-port');
      this.elEnemySsdStbd = document.getElementById('enemy-ssd-stbd');
      this.elEnemySsdStern = document.getElementById('enemy-ssd-stern');
    },

    /** Sync speed & docked radar metadata on the unified Right-Edge Command Rail */
    _updateSfbRailTelemetry(world, spdStr, badgeTxt) {
      if (this.elPlayerRailSpeed && spdStr !== this._lastRailSpeedText) {
        this._lastRailSpeedText = spdStr;
        this.elPlayerRailSpeed.innerHTML = `${spdStr}<small>m/s</small>`;
      }
      if (this.elRadarZoomMeta) {
        const rngStr =
          world && typeof world.radarRange === 'number' && world.radarRange > 0
            ? `${(world.radarRange / 1000).toFixed(1)}km`
            : '3.5km';
        const metaTxt = `${rngStr} · ${badgeTxt}`;
        if (metaTxt !== this._lastRadarZoomMetaText) {
          this._lastRadarZoomMetaText = metaTxt;
          this.elRadarZoomMeta.textContent = metaTxt;
        }
      }
      if (this.elRadarContactsLabel && world && Array.isArray(world.ships)) {
        const playerTeam = (world.player && world.player.team) || 'player';
        let tracked = 0;
        let faint = 0;
        for (let i = 0; i < world.ships.length; i++) {
          const s = world.ships[i];
          if (!s || !s.alive || s.team !== 'enemy') continue;
          if (typeof s.isCloakedFrom === 'function' && s.isCloakedFrom(playerTeam)) continue;
          const st = s.radarStatePlayer || (s.detectedByPlayer === false ? 'dark' : 'tracked');
          if (st === 'tracked') tracked++;
          else if (st === 'faint') faint++;
        }
        const totalDetected = tracked + faint;
        const contactsTxt =
          tracked > 0 && faint > 0
            ? `${tracked} LOCK · ${faint} ?`
            : tracked > 0
              ? `${tracked} CONTACT${tracked === 1 ? '' : 'S'}`
              : faint > 0
                ? `${faint} FAINT ?`
                : 'NO CONTACTS';
        if (contactsTxt !== this._lastRadarContactsText) {
          this._lastRadarContactsText = contactsTxt;
          this.elRadarContactsLabel.textContent = contactsTxt;
          this.elRadarContactsLabel.classList.toggle('has-hostiles', totalDetected > 0);
        }
      }
    },

    /** Update unified Own-Ship Deck header class, side callouts, stern engine tag, and blueprint */
    _updatePlayerSfbRail(world, player, playerHasQuad) {
      if (this.elPlayerHullLabel) {
        const rawCls = (player.def && (player.def.className || player.def.id)) || 'HULL';
        const clsWord =
          String(rawCls)
            .toUpperCase()
            .replace(/_/g, ' ')
            .replace(/\s+MK\d+.*$/i, '')
            .trim() || 'HULL';
        if (this._lastPlayerHullLabel !== clsWord) {
          this._lastPlayerHullLabel = clsWord;
          this.elPlayerHullLabel.textContent = clsWord;
        }
      }
      if (this.elPlayerPanel) {
        this.elPlayerPanel.classList.toggle('has-side-ssd', playerHasQuad);
      }
      if (!playerHasQuad) {
        if (this.elPlayerPanel) {
          this.elPlayerPanel.classList.remove('ssd-alert', 'ssd-warn');
        }
        return;
      }

      const s = player.shields;
      const sideData = this._buildSideBlueprintEntries(player, world, true);
      if (this.elPlayerSsdPort) {
        const portHtml = this._renderSideCalloutsHtml(sideData.left, true, true);
        if (this._lastPlayerPortHtml !== portHtml) {
          this._lastPlayerPortHtml = portHtml;
          this.elPlayerSsdPort.innerHTML = portHtml;
        }
      }
      if (this.elPlayerSsdStbd) {
        const stbdHtml = this._renderSideCalloutsHtml(sideData.right, false, true);
        if (this._lastPlayerStbdHtml !== stbdHtml) {
          this._lastPlayerStbdHtml = stbdHtml;
          this.elPlayerSsdStbd.innerHTML = stbdHtml;
        }
      }
      this._updateSternEngineTag(this.elPlayerSsdStern, player, '_lastPlayerSternHtml');

      if (this.elPlayerShieldCanvas) {
        this._drawQuadShipSchematic(this.elPlayerShieldCanvas, player, {
          isEnemy: false,
          leftEntries: sideData.left,
          rightEntries: sideData.right
        });
      }

      const weapons = Array.isArray(player.weapons) ? player.weapons : [];
      let lostCnt = 0;
      let offCnt = 0;
      let friedCnt = 0;
      for (let wi = 0; wi < weapons.length; wi++) {
        const sl = weapons[wi];
        if (!sl) continue;
        if (sl.sheared) lostCnt++;
        else if (sl.offline) offCnt++;
        else if ((sl.ionFriedTimer || 0) > 0.05) friedCnt++;
      }
      const engCrit = (player.engineDamage || 0) >= 0.5;
      const engWarn = (player.engineDamage || 0) >= 0.15;
      const anyDown =
        (s.downTimers.front || 0) > 0 ||
        (s.downTimers.left || 0) > 0 ||
        (s.downTimers.right || 0) > 0 ||
        (s.downTimers.rear || 0) > 0;
      const a = player.hasDirectionalArmor && player.armor ? player.armor : null;
      const anyOpen = Boolean(a && (a.front <= 0 || a.left <= 0 || a.right <= 0 || a.rear <= 0));
      const isCrit = Boolean(lostCnt > 0 || offCnt > 0 || engCrit);
      const isWarn = !isCrit && Boolean(friedCnt > 0 || engWarn || anyOpen || anyDown);

      if (this.elPlayerPanel) {
        this.elPlayerPanel.classList.toggle('ssd-alert', isCrit);
        this.elPlayerPanel.classList.toggle('ssd-warn', isWarn);
      }
      if (this.elPlayerQuadRow) {
        this.elPlayerQuadRow.classList.toggle('ssd-alert', isCrit);
        this.elPlayerQuadRow.classList.toggle('ssd-warn', isWarn);
      }
    },

    /** Update Armor-Only Enemy Target telemetry & Expandable Side-Annotated Enemy Blueprint */
    _updateEnemyArmorAndBlueprint(world, player, enemy) {
      // Strictly armor-only on enemy (never display enemy shield percentages!)
      if (this.elEnemyShieldRow) {
        this.elEnemyShieldRow.classList.add('hidden');
      }

      const showArmor = Boolean(enemy.alive && enemy.hasDirectionalArmor && enemy.armor);
      const getArcArmorPct = (arcKey) => {
        if (!enemy.armor) return 0;
        const maxKey =
          arcKey === 'front'
            ? 'maxFront'
            : arcKey === 'rear'
              ? 'maxRear'
              : arcKey === 'left'
                ? 'maxLeft'
                : 'maxRight';
        const maxVal = enemy.armor[maxKey] || (enemy.maxArmor && enemy.maxArmor[arcKey]) || 1;
        return Math.round(HB.Math.clamp((enemy.armor[arcKey] || 0) / Math.max(1, maxVal), 0, 1) * 100);
      };

      if (enemy.alive) {
        if (enemy.isFreighter) {
          this.elEnemyAspect.textContent = 'CONVOY';
          this.elEnemyAspect.className = 'aspect-tag aspect-flank';
        } else if (showArmor) {
          const facingKey = enemy.classifyArmorArc(player.body.x, player.body.y);
          const lbl =
            facingKey === 'front' ? 'FORE' : facingKey === 'rear' ? 'AFT' : facingKey === 'left' ? 'PORT' : 'STBD';
          const armPct = getArcArmorPct(facingKey);
          if (armPct <= 0) {
            this.elEnemyAspect.textContent = `${lbl} OPEN`;
            this.elEnemyAspect.className = 'aspect-tag aspect-rear';
          } else {
            this.elEnemyAspect.textContent = `${lbl} ARM ${armPct}%`;
            this.elEnemyAspect.className = armPct <= 55 ? 'aspect-tag aspect-flank' : 'aspect-tag aspect-front';
          }
        } else {
          this.elEnemyAspect.textContent = '';
          this.elEnemyAspect.className = 'aspect-tag hidden';
        }
        this.elEnemyState.textContent = world.enemyAI ? world.enemyAI.state : 'ACTIVE';
      } else {
        this.elEnemyAspect.textContent = enemy.dockedSafe ? 'DOCKED SAFE' : 'DESTROYED';
        this.elEnemyAspect.className = `aspect-tag ${enemy.dockedSafe ? 'aspect-front' : 'aspect-rear'}`;
        this.elEnemyState.textContent = enemy.dockedSafe ? 'SAFE' : 'OFFLINE';
      }

      if (this.elBtnToggleEnemySsd) {
        this.elBtnToggleEnemySsd.classList.toggle('hidden', !showArmor);
      }
      if (this.elEnemyPanel) {
        this.elEnemyPanel.classList.toggle('is-enemy-expanded', Boolean(showArmor && this._enemySsdExpanded));
      }

      if (this.elEnemyArmorStrip) {
        this.elEnemyArmorStrip.classList.toggle('hidden', !showArmor);
        if (showArmor) {
          const arcDefs = [
            { k: 'front', l: 'F', pos: 'arm-fore' },
            { k: 'left', l: 'P', pos: 'arm-port' },
            { k: 'right', l: 'S', pos: 'arm-stbd' },
            { k: 'rear', l: 'A', pos: 'arm-aft' }
          ];
          const cellsHtml = arcDefs
            .map((d) => {
              const pct = getArcArmorPct(d.k);
              const cls = pct <= 0 ? 'arm-open' : pct <= 60 ? 'arm-warn' : 'arm-ok';
              const barW = pct <= 0 ? 100 : pct;
              return `<span class="enemy-arm-cell ${d.pos} ${cls}"><b>${d.l}</b> <span>${pct <= 0 ? 'OPEN' : `${pct}%`}</span><span class="enemy-arm-bar" style="width:${barW}%"></span></span>`;
            })
            .join('');
          const stripHtml = `${cellsHtml}<span class="enemy-arm-core" aria-hidden="true"><i>▲</i>ARM</span>`;
          if (this._lastEnemyArmorStripHtml !== stripHtml) {
            this._lastEnemyArmorStripHtml = stripHtml;
            this.elEnemyArmorStrip.innerHTML = stripHtml;
          }
        }
      }

      if (this.elEnemyArmorRow) {
        const showExpanded = Boolean(showArmor && this._enemySsdExpanded);
        this.elEnemyArmorRow.classList.toggle('hidden', !showExpanded);
        if (showExpanded) {
          const sideData = this._buildSideBlueprintEntries(enemy, world, false);
          if (this.elEnemySsdPort) {
            const portHtml = this._renderSideCalloutsHtml(sideData.left, true, false);
            if (this._lastEnemyPortHtml !== portHtml) {
              this._lastEnemyPortHtml = portHtml;
              this.elEnemySsdPort.innerHTML = portHtml;
            }
          }
          if (this.elEnemySsdStbd) {
            const stbdHtml = this._renderSideCalloutsHtml(sideData.right, false, false);
            if (this._lastEnemyStbdHtml !== stbdHtml) {
              this._lastEnemyStbdHtml = stbdHtml;
              this.elEnemySsdStbd.innerHTML = stbdHtml;
            }
          }
          this._updateSternEngineTag(this.elEnemySsdStern, enemy, '_lastEnemySternHtml');
          this._drawQuadShipSchematic(this.elEnemyArmorCanvas, enemy, {
            isEnemy: true,
            leftEntries: sideData.left,
            rightEntries: sideData.right
          });
        }
      }

      if (this.elEnemyArmorSummary) {
        if (showArmor) {
          this.elEnemyArmorSummary.textContent = `ARM F${getArcArmorPct('front')} · P${getArcArmorPct('left')} · S${getArcArmorPct('right')} · A${getArcArmorPct('rear')}`;
          this.elEnemyArmorSummary.classList.remove('hidden');
        } else {
          this.elEnemyArmorSummary.classList.add('hidden');
        }
      }

      if (this.elEnemySysAlerts) {
        const rowsHtml = enemy.alive ? this._buildEnemySystemRowsHtml(enemy, 4) : '';
        const hasAlerts = rowsHtml.length > 0;
        this.elEnemySysAlerts.classList.toggle('hidden', !hasAlerts);
        this.elEnemySysAlerts.classList.toggle('has-alerts', hasAlerts);
        if (this._lastEnemyAlertHtml !== rowsHtml) {
          this._lastEnemyAlertHtml = rowsHtml;
          this.elEnemySysAlerts.innerHTML = rowsHtml;
        }
      }
    },

    /** Clean concise weapon name without redundant P-FORE / S-AFT prefixes */
    _cleanWeaponLabel(sl) {
      const def = sl && sl.def;
      const raw = (def && (def.shortName || def.name)) || 'WEAPON';
      const cleaned = String(raw)
        .toUpperCase()
        .replace(/BATTERY/g, 'BAT')
        .replace(/CANNON/g, 'CAN')
        .replace(/AUTOCANNON/g, 'AUTO')
        .replace(/INTERCEPTORS?/g, 'INTERCEPT')
        .replace(/MISSILE\s+POD/g, 'MISSILE')
        .replace(/\s+/g, ' ')
        .trim();
      return cleaned.length > 13 ? cleaned.slice(0, 13).trim() : cleaned;
    },

    /** Build Port & Starboard weapon callout entries with exact logical (hx, hy) hull positions */
    _buildSideBlueprintEntries(target, world, isPlayer) {
      const weapons = Array.isArray(target && target.weapons) ? target.weapons : [];
      if (weapons.length === 0) return { left: [], right: [] };

      let maxAbsX = 18;
      let maxAbsY = 18;
      for (let i = 0; i < weapons.length; i++) {
        const m = weapons[i] && weapons[i].mount;
        if (!m) continue;
        const ax = Math.abs(m.x || 0);
        const ay = Math.abs(m.y || 0);
        if (ax > maxAbsX) maxAbsX = ax;
        if (ay > maxAbsY) maxAbsY = ay;
      }
      const span = Math.max(maxAbsX, maxAbsY, 1);

      const leftRaw = [];
      const rightRaw = [];
      const centerRaw = [];

      for (let i = 0; i < weapons.length; i++) {
        const sl = weapons[i];
        const m = sl && sl.mount;
        if (!m) continue;
        const hx = 100 + HB.Math.clamp((m.y || 0) / span, -1, 1) * 34;
        const hy = Math.min(118, 96 - HB.Math.clamp((m.x || 0) / span, -1, 1) * 38);
        const grpKey =
          sl.controlGroup === 'primary'
            ? 'LMB'
            : sl.controlGroup === 'secondary'
              ? 'RMB'
              : sl.controlGroup === 'secondary_bank' || sl.controlGroup === 'steady'
                ? 'MMB'
                : 'PD';
        const item = {
          sl,
          m,
          hx,
          hy,
          grpKey,
          name: this._cleanWeaponLabel(sl),
          isSecondary: sl.controlGroup === 'secondary_bank' || sl.controlGroup === 'auto' || sl.controlGroup === 'steady'
        };
        if ((m.y || 0) < -0.5) leftRaw.push(item);
        else if ((m.y || 0) > 0.5) rightRaw.push(item);
        else centerRaw.push(item);
      }

      centerRaw.sort((a, b) => a.hy - b.hy);
      for (let i = 0; i < centerRaw.length; i++) {
        if (rightRaw.length <= leftRaw.length) rightRaw.push(centerRaw[i]);
        else leftRaw.push(centerRaw[i]);
      }

      const collapseSide = (rawList) => {
        const out = [];
        const secGroups = new Map();
        for (let i = 0; i < rawList.length; i++) {
          const it = rawList[i];
          if (it.isSecondary) {
            const k = `${it.grpKey}:${it.name}`;
            if (!secGroups.has(k)) secGroups.set(k, []);
            secGroups.get(k).push(it);
          } else {
            out.push({
              kind: 'single',
              grpKey: it.grpKey,
              name: it.name,
              hx: it.hx,
              hy: it.hy,
              sl: it.sl,
              items: [it]
            });
          }
        }
        secGroups.forEach((items) => {
          if (items.length === 1) {
            const it = items[0];
            out.push({
              kind: 'single',
              grpKey: it.grpKey,
              name: it.name,
              hx: it.hx,
              hy: it.hy,
              sl: it.sl,
              items
            });
          } else {
            let sx = 0;
            let sy = 0;
            for (let j = 0; j < items.length; j++) {
              sx += items[j].hx;
              sy += items[j].hy;
            }
            out.push({
              kind: 'group',
              grpKey: items[0].grpKey,
              name: `${items.length}× ${items[0].name}`,
              hx: sx / items.length,
              hy: sy / items.length,
              sl: items[0].sl,
              items
            });
          }
        });
        out.sort((a, b) => a.hy - b.hy);
        return out;
      };

      const cdMult =
        isPlayer && target && typeof target.getCooldownMultiplier === 'function'
          ? target.getCooldownMultiplier()
          : 1;
      const attachStatus = (entries) => {
        const secBankReadiness =
          isPlayer && target && typeof target.getSecondaryBankReadiness === 'function'
            ? target.getSecondaryBankReadiness()
            : null;
        for (let i = 0; i < entries.length; i++) {
          entries[i].cdMult = cdMult;
          entries[i].secCapPct = target && target.secCapMax ? (target.secCap || 0) / Math.max(1, target.secCapMax) : 1;
          entries[i].secCapLocked = Boolean(target && target.secCapLocked);
          entries[i].secCapOutOfArc = Boolean(target && target.secCapOutOfArc);
          entries[i].secBankReadiness = secBankReadiness;
          entries[i].pdEnabled = target ? target.pdEnabled !== false : true;
        }
        return entries;
      };

      return {
        left: attachStatus(collapseSide(leftRaw)),
        right: attachStatus(collapseSide(rightRaw))
      };
    },

    /** Render crisp Port/Starboard weapon callout cards flanking the SFB ship blueprint */
    _renderSideCalloutsHtml(entries, alignRight, isPlayer) {
      if (!entries || entries.length === 0) return '';
      const dirCls = alignRight ? 'is-port' : 'is-stbd';
      const parts = [];

      for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        const grpCls =
          entry.grpKey === 'LMB'
            ? 'grp-lmb'
            : entry.grpKey === 'RMB'
              ? 'grp-rmb'
              : entry.grpKey === 'MMB'
                ? 'grp-mmb'
                : 'grp-pd';
        const keyBadge = isPlayer ? `<span class="ssd-key-pill ${grpCls}">${entry.grpKey}</span>` : '';

        if (entry.kind === 'single') {
          const sl = entry.sl;
          let stateCls = 'st-ok';
          let statusTxt = isPlayer ? 'RDY' : 'OK';
          let barHtml = '';
          let nameExtraCls = '';

          if (sl.sheared) {
            stateCls = 'st-lost';
            statusTxt = 'LOST ✕';
            nameExtraCls = 'is-sheared';
          } else if (sl.offline) {
            stateCls = 'st-off';
            const rb = Math.round(HB.Math.clamp(sl.rebootProgress || 0, 0, 1) * 100);
            statusTxt = rb > 2 ? `OFF ${rb}%` : 'OFFLINE';
            barHtml = `<span class="ssd-progress-bar is-reboot" style="width:${rb}%"></span>`;
          } else if ((sl.ionFriedTimer || 0) > 0.05) {
            stateCls = 'st-ion';
            statusTxt = `ION ${sl.ionFriedTimer.toFixed(1)}s`;
          } else if (isPlayer) {
            const cdMult = entry.cdMult || 1;
            const secR = entry.grpKey === 'MMB' ? entry.secBankReadiness : null;
            if (entry.grpKey === 'MMB' && entry.secCapOutOfArc) {
              stateCls = 'st-cd';
              statusTxt = 'NO ARC';
            } else if (secR && !secR.ready) {
              stateCls = 'st-cd';
              const p = Math.round(HB.Math.clamp(secR.frac, 0, 1) * 100);
              statusTxt = secR.locked
                ? 'LOCK'
                : secR.lowCap
                  ? 'CHG'
                  : `${secR.cadenceTimer.toFixed(1)}s`;
              barHtml = `<span class="ssd-progress-bar is-cd" style="width:${p}%"></span>`;
            } else if (sl.charge) {
              stateCls = 'st-cd';
              const p = Math.round(HB.Math.clamp(sl.charge.elapsed / Math.max(sl.charge.duration, 0.01), 0, 1) * 100);
              statusTxt = 'CHG';
              barHtml = `<span class="ssd-progress-bar is-cd" style="width:${p}%"></span>`;
            } else if ((sl.reloadTimer || 0) > 0.05 && sl.def && sl.def.reloadTime > 0) {
              stateCls = 'st-cd';
              const p = Math.round(HB.Math.clamp(1 - sl.reloadTimer / (sl.def.reloadTime * cdMult), 0, 1) * 100);
              statusTxt = `RLD ${sl.reloadTimer.toFixed(1)}s`;
              barHtml = `<span class="ssd-progress-bar is-cd" style="width:${p}%"></span>`;
            } else if ((sl.cooldownTimer || 0) > 0.08 && sl.def && sl.def.cooldown > 0.35) {
              stateCls = 'st-cd';
              const effCd = Math.max(sl.def.cooldown * cdMult, 0.05);
              const p = Math.round(HB.Math.clamp(1 - sl.cooldownTimer / effCd, 0, 1) * 100);
              statusTxt = `${sl.cooldownTimer.toFixed(1)}s`;
              barHtml = `<span class="ssd-progress-bar is-cd" style="width:${p}%"></span>`;
            } else if (entry.grpKey === 'PD' && !entry.pdEnabled) {
              stateCls = 'st-muted';
              statusTxt = 'HOLD';
            }
          }

          parts.push(
            `<div class="ssd-callout ${dirCls} ${stateCls}">${barHtml}` +
              `<div class="ssd-callout-top">${keyBadge}<span class="ssd-callout-name ${nameExtraCls}">${entry.name}</span></div>` +
              `<div class="ssd-callout-sub"><span class="ssd-callout-status">${statusTxt}</span></div>` +
              '</div>'
          );
          continue;
        }

        let brokenCnt = 0;
        let lostCnt = 0;
        let maxRb = 0;
        let pipsHtml = '';
        for (let j = 0; j < entry.items.length; j++) {
          const s = entry.items[j].sl;
          if (s.sheared) {
            brokenCnt++;
            lostCnt++;
            pipsHtml += '<span class="ssd-mini-pip mp-lost">×</span>';
          } else if (s.offline) {
            brokenCnt++;
            if ((s.rebootProgress || 0) > maxRb) maxRb = s.rebootProgress || 0;
            pipsHtml += '<span class="ssd-mini-pip mp-off">!</span>';
          } else if ((s.ionFriedTimer || 0) > 0.05) {
            brokenCnt++;
            pipsHtml += '<span class="ssd-mini-pip mp-fried">⚡</span>';
          } else {
            pipsHtml += '<span class="ssd-mini-pip mp-ok"></span>';
          }
        }
        const total = entry.items.length;
        const okCnt = total - brokenCnt;
        const allLost = lostCnt >= total;
        const allBad = brokenCnt >= total;
        let stateCls = allLost ? 'st-lost' : allBad ? 'st-off' : brokenCnt > 0 ? 'st-partial' : 'st-ok';
        const secR = isPlayer && entry.grpKey === 'MMB' ? entry.secBankReadiness : null;
        let secCdBarHtml = '';
        let statusTxt;
        if (allLost) {
          statusTxt = 'LOST ✕';
        } else if (allBad) {
          statusTxt = maxRb > 0.03 ? `OFF ${Math.round(maxRb * 100)}%` : 'OFF';
        } else if (brokenCnt > 0) {
          statusTxt = `${okCnt}/${total}`;
        } else if (isPlayer && entry.grpKey === 'MMB' && entry.secCapOutOfArc) {
          statusTxt = 'NO ARC';
          stateCls = 'st-cd';
        } else if (secR && !secR.ready) {
          statusTxt = secR.locked
            ? 'LOCK'
            : secR.lowCap
              ? 'CHG'
              : `${secR.cadenceTimer.toFixed(1)}s`;
          stateCls = 'st-cd';
          secCdBarHtml = `<span class="ssd-progress-bar is-cd" style="width:${Math.round(HB.Math.clamp(secR.frac, 0, 1) * 100)}%"></span>`;
        } else if (isPlayer && entry.grpKey === 'MMB' && entry.secCapLocked) {
          statusTxt = 'LOCK';
          stateCls = 'st-cd';
        } else if (isPlayer && entry.grpKey === 'PD' && !entry.pdEnabled) {
          statusTxt = 'HOLD';
          stateCls = 'st-cd';
        } else {
          statusTxt = isPlayer ? 'RDY' : 'OK';
        }
        const barHtml =
          maxRb > 0.03
            ? `<span class="ssd-progress-bar is-reboot" style="width:${Math.round(maxRb * 100)}%"></span>`
            : secCdBarHtml;
        parts.push(
          `<div class="ssd-callout ${dirCls} ${stateCls}">${barHtml}` +
            `<div class="ssd-callout-top">${keyBadge}<span class="ssd-callout-name ${allLost ? 'is-sheared' : ''}">${entry.name}</span></div>` +
            `<div class="ssd-callout-sub is-group"><span class="ssd-mini-pips">${pipsHtml}</span><span class="ssd-callout-status">${statusTxt}</span></div>` +
            '</div>'
        );
      }

      return parts.join('');
    },

    /** Update the stern-anchored engine damage tag directly below the ship tail (silence = healthy!) */
    _updateSternEngineTag(el, target, cacheKey) {
      if (!el) return;
      const engDmg = target && target.hasDirectionalArmor ? HB.Math.clamp(target.engineDamage || 0, 0, 1) : 0;
      if (engDmg < 0.15) {
        el.classList.add('hidden');
        if (this[cacheKey] !== '') {
          this[cacheKey] = '';
          el.innerHTML = '';
        }
        return;
      }
      const engPen = (target.def && target.def.engineDamagePenalty) || 0.30;
      const penPct = Math.max(5, Math.round(engDmg * engPen * 100));
      const rbPct = Math.round(HB.Math.clamp(target.engineRebootProgress || 0, 0, 1) * 100);
      const isCrit = engDmg >= 0.5;
      const html =
        (rbPct > 2 ? `<span class="ssd-progress-bar is-reboot" style="width:${rbPct}%"></span>` : '') +
        `<span>ENG -${penPct}%${rbPct > 2 ? ` · FIX ${rbPct}%` : ''}</span>`;
      el.classList.remove('hidden');
      el.classList.toggle('is-crit', isCrit);
      el.classList.toggle('is-warn', !isCrit);
      if (this[cacheKey] !== html) {
        this[cacheKey] = html;
        el.innerHTML = html;
      }
    },

    /** Clean enemy damaged-system rows (NO shield percentages, NO P-FORE/P-AFT prefix spam, NO Reactor Core!) */
    _buildEnemySystemRowsHtml(target, maxRows) {
      if (!target || !target.alive) return '';
      const rows = [];
      const addRow = (name, tag, cls) => {
        rows.push(
          `<div class="enemy-sys-row ${cls}"><span class="esr-name">${name}</span><span class="esr-tag">${tag}</span></div>`
        );
      };

      const weapons = Array.isArray(target.weapons) ? target.weapons : [];
      for (let i = 0; i < weapons.length; i++) {
        const sl = weapons[i];
        if (!sl) continue;
        const wName = this._cleanWeaponLabel(sl);
        if (sl.sheared) {
          addRow(wName, 'LOST ✕', 'is-lost');
        } else if (sl.offline) {
          const rb = Math.round(HB.Math.clamp(sl.rebootProgress || 0, 0, 1) * 100);
          addRow(wName, rb > 2 ? `OFF ${rb}%` : 'OFFLINE', 'is-off');
        } else if ((sl.ionFriedTimer || 0) > 0.05) {
          addRow(wName, `ION ${sl.ionFriedTimer.toFixed(1)}s`, 'is-ion');
        }
      }

      const engDmg = target.engineDamage || 0;
      if (engDmg >= 0.15) {
        const engPen = (target.def && target.def.engineDamagePenalty) || 0.30;
        const pct = Math.max(5, Math.round(engDmg * engPen * 100));
        addRow('ENGINES', `-${pct}%`, engDmg >= 0.5 ? 'is-off' : 'is-warn');
      }
      if ((target.tractorLockedTimer || 0) > 0.05) {
        addRow('TRACTOR', 'LOCKED', 'is-ion');
      }

      if (rows.length === 0) return '';
      const lim = maxRows || 4;
      if (rows.length <= lim) return rows.join('');
      const extra = rows.length - (lim - 1);
      return `${rows.slice(0, lim - 1).join('')}<div class="enemy-sys-row is-more"><span class="esr-name">+${extra} MORE HIT</span><span class="esr-tag">DMG</span></div>`;
    },

    /** Draw Player Shield + Armor rings OR Enemy Armor-Only rings */
    _drawSchematicRings(ctx, target, arcs, isEnemy, engBad, nowSec) {
      const cx = 100;
      const cy = 100;
      const a = target.armor;

      // 1. Player Outer Shield Ring (NEVER drawn for Enemy!)
      if (!isEnemy && target.hasQuadShields && target.shields) {
        const shieldR = 73.5;
        const s = target.shields;
        const isCloakedOff = Boolean(target.cloaked);
        const isCloakWarmup = !isCloakedOff && (target.cloakShieldLockTimer || 0) > 0.05;
        const thick = HB.Math.clamp(target.shieldThicknessVisual || 1.0, 0.35, 2.2);
        const isHiShd = !isCloakedOff && !isCloakWarmup && (thick > 1.38 || target.shieldMode === 'high_shields');
        const isHiEng = !isCloakedOff && !isCloakWarmup && (thick < 0.65 || target.shieldMode === 'high_engines');
        const lineW = isHiShd ? 8.2 : isHiEng ? 3.5 : 6.0;

        for (let i = 0; i < arcs.length; i++) {
          const sp = arcs[i];
          const downSec = s.downTimers[sp.key] || 0;
          const isDown = downSec > 0 || (s[sp.key] || 0) <= 0;
          const pct = target.getQuadShieldRatio(sp.key);

          ctx.save();
          ctx.lineCap = 'round';
          ctx.strokeStyle = 'rgba(148, 184, 218, 0.12)';
          ctx.lineWidth = 6.0;
          ctx.beginPath();
          ctx.arc(cx, cy, shieldR, sp.start, sp.end);
          ctx.stroke();

          if (isCloakedOff || target.shieldMode === 'high_engines') {
            ctx.strokeStyle = isCloakedOff ? 'rgba(167, 139, 250, 0.50)' : 'rgba(255, 209, 102, 0.55)';
            ctx.lineWidth = 3.5;
            ctx.setLineDash([6, 6]);
            ctx.beginPath();
            ctx.arc(cx, cy, shieldR, sp.start, sp.end);
            ctx.stroke();
          } else if (isCloakWarmup) {
            const pulseA = 0.48 + 0.38 * Math.sin(nowSec * 14 + i);
            ctx.strokeStyle = rgba(RGB.AMBER, pulseA);
            ctx.lineWidth = 4.8;
            ctx.setLineDash([7, 5]);
            ctx.beginPath();
            ctx.arc(cx, cy, shieldR, sp.start, sp.end);
            ctx.stroke();
          } else if (isDown) {
            const dp = 0.55 + 0.40 * Math.sin(nowSec * 8 + i);
            ctx.strokeStyle = `rgba(244, 63, 94, ${dp.toFixed(3)})`;
            ctx.lineWidth = 4.4;
            ctx.setLineDash([6, 5]);
            ctx.beginPath();
            ctx.arc(cx, cy, shieldR, sp.start, sp.end);
            ctx.stroke();
          } else {
            const baseCol = pct <= 0.25 ? '#ff6b5a' : pct <= 0.55 ? '#fbbf24' : isHiShd ? '#7dd3fc' : '#38bdf8';
            if (isHiEng) {
              ctx.setLineDash([8, 5]);
              ctx.globalAlpha = 0.72;
            }
            ctx.strokeStyle = baseCol;
            ctx.lineWidth = lineW;
            ctx.beginPath();
            ctx.arc(cx, cy, isHiShd ? shieldR + 1.0 : isHiEng ? shieldR - 1.0 : shieldR, sp.start, sp.end);
            ctx.stroke();
          }
          ctx.restore();
        }

        const drawPlayerShieldVal = (key, lx, ly, rotRad) => {
          const downSec = s.downTimers[key] || 0;
          const isDown = downSec > 0 || (s[key] || 0) <= 0;
          const pctInt = Math.round(target.getQuadShieldRatio(key) * 100);
          const col = isCloakedOff
            ? '#c4b5fd'
            : isDown
              ? '#fda4af'
              : pctInt <= 25
                ? '#ff8070'
                : pctInt <= 55
                  ? '#fde68a'
                  : '#bae6fd';
          ctx.save();
          ctx.translate(lx, ly);
          if (rotRad) ctx.rotate(rotRad);
          ctx.font = HB.Draw.monoFont(800, 11.2);
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = col;
          ctx.fillText(isDown ? `DN ${Math.ceil(downSec)}s` : `${pctInt}%`, 0, 0);
          ctx.restore();
        };
        drawPlayerShieldVal('front', cx, 13.5, 0);
        if (!engBad) drawPlayerShieldVal('rear', cx, 187.0, 0);
        drawPlayerShieldVal('left', 13.5, cy, -Math.PI * 0.5);
        drawPlayerShieldVal('right', 186.5, cy, Math.PI * 0.5);
      }

      // 2. Directional Armor Ring (Primary ring for Enemy armor-only mode; inner ring for Player)
      const armorR = isEnemy ? 71.5 : 60.5;
      const isArcSheared = (arcKey) => {
        if (typeof target.isArcDetached === 'function' && target.isArcDetached(arcKey)) return true;
        if (target.hasShatteredParts && target.shatteredParts) {
          const layout = typeof target.getHullPartLayout === 'function' ? target.getHullPartLayout() : null;
          const list = layout && layout.arcParts && layout.arcParts[arcKey];
          if (Array.isArray(list)) {
            for (let li = 0; li < list.length; li++) {
              if (target.shatteredParts[list[li]]) return true;
            }
          }
        }
        return false;
      };
      const sheared = {
        left: isArcSheared('left'),
        right: isArcSheared('right'),
        front: isArcSheared('front'),
        rear: isArcSheared('rear')
      };

      if (a) {
        const armorVals = [
          { key: 'front', val: a.front, max: a.maxFront, start: arcs[0].start, end: arcs[0].end, sheared: sheared.front },
          { key: 'right', val: a.right, max: a.maxRight, start: arcs[1].start, end: arcs[1].end, sheared: sheared.right },
          { key: 'rear', val: a.rear, max: a.maxRear, start: arcs[2].start, end: arcs[2].end, sheared: sheared.rear },
          { key: 'left', val: a.left, max: a.maxLeft, start: arcs[3].start, end: arcs[3].end, sheared: sheared.left }
        ];
        for (let i = 0; i < armorVals.length; i++) {
          const sp = armorVals[i];
          const pct = sp.max > 0 ? HB.Math.clamp(sp.val / sp.max, 0, 1) : 0;
          ctx.save();
          ctx.lineCap = 'round';
          if (sp.sheared) {
            const pA = 0.62 + 0.35 * Math.sin(nowSec * 7.5 + i);
            ctx.strokeStyle = `rgba(244, 63, 94, ${pA.toFixed(3)})`;
            ctx.lineWidth = isEnemy ? 7.0 : 5.8;
            ctx.setLineDash([4, 5]);
          } else if (pct <= 0) {
            ctx.strokeStyle = 'rgba(244, 63, 94, 0.88)';
            ctx.lineWidth = isEnemy ? 5.6 : 4.6;
            ctx.setLineDash([6, 5]);
          } else {
            ctx.strokeStyle = pct > 0.6 ? '#52e5b7' : '#fbbf24';
            ctx.lineWidth = isEnemy ? 7.4 : 6.2;
          }
          ctx.beginPath();
          ctx.arc(cx, cy, armorR, sp.start, sp.end);
          ctx.stroke();
          ctx.restore();
        }

        if (isEnemy) {
          const drawEnemyArmorVal = (sp, lx, ly, rotRad) => {
            const pctInt = sp.max > 0 ? Math.round(HB.Math.clamp(sp.val / sp.max, 0, 1) * 100) : 0;
            const col = pctInt <= 0 ? '#fda4af' : pctInt <= 60 ? '#fde68a' : '#6ee7b7';
            ctx.save();
            ctx.translate(lx, ly);
            if (rotRad) ctx.rotate(rotRad);
            ctx.font = HB.Draw.monoFont(800, 11.0);
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = col;
            ctx.fillText(pctInt <= 0 ? 'OPEN' : `${pctInt}%`, 0, 0);
            ctx.restore();
          };
          drawEnemyArmorVal(armorVals[0], cx, 13.5, 0);
          if (!engBad) drawEnemyArmorVal(armorVals[2], cx, 187.0, 0);
          drawEnemyArmorVal(armorVals[3], 13.5, cy, -Math.PI * 0.5);
          drawEnemyArmorVal(armorVals[1], 186.5, cy, Math.PI * 0.5);
        }
      }
      return sheared;
    },

    /** Draw clipped ship sprite cutaway (or blueprint polygon) + stern engine thrusters */
    _drawSchematicHullAndStern(ctx, target, isEnemy, sheared, engDmg, engBad, nowSec) {
      const cx = 100;
      const cy = 100;
      const hullId = target.def && target.def.id;
      const sprVariant = target.factionId || (target.isPlayer ? 'ally' : 'enemy');
      const ovaSpr =
        hullId && HB.Sprites && HB.Sprites.getPreviewSprite
          ? HB.Sprites.getPreviewSprite(hullId, sprVariant)
          : null;
      const layout = typeof target.getHullPartLayout === 'function' ? target.getHullPartLayout() : null;

      ctx.save();
      ctx.translate(cx, cy);
      if (ovaSpr && ovaSpr.img) {
        const half = 50;
        ctx.save();
        ctx.rotate(-Math.PI * 0.5);
        const hasDetach = Boolean(target.hasDetachedParts && target.detachedParts);
        const hasShatter = Boolean(target.hasShatteredParts && target.shatteredParts);
        if (layout && layout.parts && (hasDetach || hasShatter)) {
          const ext = half * 1.18;
          ctx.beginPath();
          ctx.rect(-ext, -ext, ext * 2, ext * 2);
          const traceNorm = (poly) => {
            if (!poly || poly.length < 3) return;
            ctx.moveTo(poly[0][0] * half, poly[0][1] * half);
            for (let pi = 1; pi < poly.length; pi++) ctx.lineTo(poly[pi][0] * half, poly[pi][1] * half);
            ctx.closePath();
          };
          if (hasDetach) {
            const dk = Object.keys(target.detachedParts);
            for (let di = 0; di < dk.length; di++) {
              const pDef = target.detachedParts[dk[di]] && layout.parts[dk[di]];
              if (pDef && pDef.poly) traceNorm(pDef.poly);
            }
          }
          if (hasShatter) {
            const sk = Object.keys(target.shatteredParts);
            for (let si = 0; si < sk.length; si++) {
              const k = sk[si];
              if (!target.shatteredParts[k] || (hasDetach && target.detachedParts[k])) continue;
              const pDef = layout.parts[k];
              if (pDef && Array.isArray(pDef.shatterBites)) {
                for (let bi = 0; bi < pDef.shatterBites.length; bi++) {
                  if (pDef.shatterBites[bi] && pDef.shatterBites[bi].poly) traceNorm(pDef.shatterBites[bi].poly);
                }
              }
            }
          }
          ctx.clip('evenodd');
        }
        ctx.globalAlpha = 0.72;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(ovaSpr.img, -half, -half, half * 2, half * 2);
        ctx.restore();

        if (layout && layout.parts && (hasDetach || hasShatter)) {
          ctx.save();
          ctx.rotate(-Math.PI * 0.5);
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          const drawSeam = (seam) => {
            if (!seam || seam.length < 2) return;
            ctx.strokeStyle = '#ff5a5f';
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.moveTo(seam[0][0] * half, seam[0][1] * half);
            for (let si = 1; si < seam.length; si++) ctx.lineTo(seam[si][0] * half, seam[si][1] * half);
            ctx.stroke();
          };
          if (hasDetach) {
            const dk = Object.keys(target.detachedParts);
            for (let di = 0; di < dk.length; di++) {
              const pDef = target.detachedParts[dk[di]] && layout.parts[dk[di]];
              if (pDef && pDef.seam) drawSeam(pDef.seam);
            }
          }
          if (hasShatter) {
            const sk = Object.keys(target.shatteredParts);
            for (let si = 0; si < sk.length; si++) {
              const k = sk[si];
              if (!target.shatteredParts[k] || (hasDetach && target.detachedParts[k])) continue;
              const pDef = layout.parts[k];
              if (pDef && Array.isArray(pDef.shatterBites)) {
                for (let bi = 0; bi < pDef.shatterBites.length; bi++) {
                  if (pDef.shatterBites[bi] && pDef.shatterBites[bi].seam) drawSeam(pDef.shatterBites[bi].seam);
                }
              }
            }
          }
          ctx.restore();
        }
      } else {
        const leftW = sheared.left ? 16 : 30;
        const rightW = sheared.right ? 16 : 30;
        const foreY = sheared.front ? -32 : -46;
        const aftY = sheared.rear ? 32 : 42;
        ctx.fillStyle = isEnemy ? 'rgba(56, 30, 42, 0.80)' : 'rgba(28, 50, 82, 0.84)';
        ctx.strokeStyle = isEnemy ? 'rgba(251, 113, 133, 0.78)' : 'rgba(148, 197, 255, 0.78)';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(0, foreY);
        ctx.lineTo(rightW * 0.45, -24);
        ctx.lineTo(rightW, 6);
        ctx.lineTo(rightW * 0.75, aftY);
        ctx.lineTo(-leftW * 0.75, aftY);
        ctx.lineTo(-leftW, 6);
        ctx.lineTo(-leftW * 0.45, -24);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();

      // Stern Engine Thrusters built directly onto the ship tail (NO Reactor Core box!)
      if (target.hasDirectionalArmor) {
        const engCol =
          engDmg >= 0.5
            ? `rgba(244, 63, 94, ${(0.72 + 0.28 * Math.sin(nowSec * 9)).toFixed(3)})`
            : engBad
              ? '#fbbf24'
              : '#38bdf8';
        ctx.save();
        ctx.fillStyle = engCol;
        const ey = cy + 43;
        ctx.beginPath();
        ctx.roundRect(cx - 17, ey, 9, 7, 2);
        ctx.roundRect(cx - 4.5, ey, 9, 8.5, 2);
        ctx.roundRect(cx + 8, ey, 9, 7, 2);
        ctx.fill();
        if (engBad) {
          ctx.strokeStyle = engCol;
          ctx.lineWidth = 1.8;
          ctx.setLineDash([3.5, 3]);
          ctx.beginPath();
          ctx.moveTo(cx, ey + 9);
          ctx.lineTo(cx, 198);
          ctx.stroke();
        }
        ctx.restore();
      }
    },

    /** Draw leader lines & hull mount nodes connecting to Port/Starboard callouts */
    _drawSchematicMountsAndLeaders(ctx, leftEntries, rightEntries, nowSec) {
      const cy = 100;
      const calcEdgeY = (idx, total) => {
        if (total <= 1) return cy;
        const span = Math.min(134, (total - 1) * 44);
        return cy - span * 0.5 + (idx / (total - 1)) * span;
      };
      const drawLeaders = (entries, isLeft) => {
        for (let i = 0; i < entries.length; i++) {
          const entry = entries[i];
          const ty = calcEdgeY(i, entries.length);
          let hasBad = false;
          let hasIon = false;
          for (let j = 0; j < entry.items.length; j++) {
            const s = entry.items[j].sl;
            if (s.sheared || s.offline) hasBad = true;
            else if ((s.ionFriedTimer || 0) > 0.05) {
              hasBad = true;
              hasIon = true;
            }
          }
          ctx.save();
          ctx.strokeStyle = !hasBad
            ? 'rgba(148, 163, 184, 0.34)'
            : hasIon
              ? 'rgba(192, 132, 252, 0.90)'
              : 'rgba(248, 113, 113, 0.92)';
          ctx.lineWidth = hasBad ? 1.8 : 1.15;
          if (hasBad) ctx.setLineDash([4, 3]);
          const xEdge = isLeft ? 2 : 198;
          const xKnee = isLeft ? 26 : 174;
          ctx.beginPath();
          ctx.moveTo(xEdge, ty);
          ctx.lineTo(xKnee, ty);
          ctx.lineTo(entry.hx, entry.hy);
          ctx.stroke();
          ctx.restore();
        }
      };
      drawLeaders(leftEntries, true);
      drawLeaders(rightEntries, false);

      const allItems = [];
      for (let i = 0; i < leftEntries.length; i++) {
        for (let j = 0; j < leftEntries[i].items.length; j++) allItems.push(leftEntries[i].items[j]);
      }
      for (let i = 0; i < rightEntries.length; i++) {
        for (let j = 0; j < rightEntries[i].items.length; j++) allItems.push(rightEntries[i].items[j]);
      }
      allItems.sort((aItem, bItem) => {
        const rank = (s) => (s.sheared ? 3 : s.offline ? 2 : (s.ionFriedTimer || 0) > 0.05 ? 1 : 0);
        return rank(aItem.sl) - rank(bItem.sl);
      });

      for (let i = 0; i < allItems.length; i++) {
        const { sl, hx, hy } = allItems[i];
        const isFried = !sl.offline && (sl.ionFriedTimer || 0) > 0.05;
        ctx.save();
        if (sl.sheared) {
          ctx.fillStyle = '#7f1d1d';
          ctx.strokeStyle = '#f87171';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(hx, hy, 5.5, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = '#fecaca';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(hx - 2.6, hy - 2.6);
          ctx.lineTo(hx + 2.6, hy + 2.6);
          ctx.moveTo(hx + 2.6, hy - 2.6);
          ctx.lineTo(hx - 2.6, hy + 2.6);
          ctx.stroke();
        } else if (sl.offline) {
          const p = 0.65 + 0.35 * Math.sin(nowSec * 9.5 + i);
          ctx.fillStyle = `rgba(244, 63, 94, ${p.toFixed(3)})`;
          ctx.strokeStyle = '#fecdd3';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(hx, hy, 5.2, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.stroke();
        } else if (isFried) {
          const p = 0.68 + 0.32 * Math.sin(nowSec * 12 + i);
          ctx.fillStyle = `rgba(168, 85, 247, ${p.toFixed(3)})`;
          ctx.strokeStyle = '#f5d0fe';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(hx, hy, 5.0, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.fillStyle = '#34d399';
          ctx.strokeStyle = '#064e3b';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.arc(hx, hy, 3.6, 0, HB.Math.TWO_PI);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }
    },

    /** Draw Clean Side-Annotated SFB Ship Blueprint (200x200 logical on Retina canvas) */
    _drawQuadShipSchematic(canvas, target, opts) {
      if (!canvas || !target) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const isEnemy = Boolean(opts && opts.isEnemy);
      const leftEntries = (opts && opts.leftEntries) || [];
      const rightEntries = (opts && opts.rightEntries) || [];
      const cw = canvas.width || 360;
      const ch = canvas.height || 360;

      ctx.clearRect(0, 0, cw, ch);
      ctx.save();
      ctx.scale(cw / 200, ch / 200);

      const up = -Math.PI * 0.5;
      const arcs = HB.Geom.quadArcs(target.armor, 0.095, { offset: up });
      const nowSec = typeof performance !== 'undefined' ? performance.now() * 0.001 : 0;

      const hitFlash = HB.Math.clamp(target.sysHitFlashTimer || 0, 0, 1);
      if (hitFlash > 0.02) {
        ctx.save();
        ctx.fillStyle = `rgba(244, 63, 94, ${(hitFlash * 0.24).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(100, 100, 86, 0, HB.Math.TWO_PI);
        ctx.fill();
        ctx.restore();
      }

      const engDmg = target.hasDirectionalArmor ? HB.Math.clamp(target.engineDamage || 0, 0, 1) : 0;
      const engBad = engDmg >= 0.15;
      const sheared = this._drawSchematicRings(ctx, target, arcs, isEnemy, engBad, nowSec);
      this._drawSchematicHullAndStern(ctx, target, isEnemy, sheared, engDmg, engBad, nowSec);
      this._drawSchematicMountsAndLeaders(ctx, leftEntries, rightEntries, nowSec);

      ctx.restore();
    },

    _drawTargetArmorCanvas(target) {
      this._drawQuadShipSchematic(this.elEnemyArmorCanvas, target, { isEnemy: true });
    }
  };

  Object.assign(HB.HUDController.prototype, mixinMethods);

  HB.HudSfbRail = {
    methods: mixinMethods
  };
})(window);
