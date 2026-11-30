(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  /**
   * Tactical HUD & Pre-Round Loadout Picker Controller.
   * Manages the 2-slot dual-trigger HUD ([LMB] Primary + [RMB] Secondary),
   * Enemy Loadout & Aspect readout, and Pre-Round Loadout Picker cards.
   */
  class HUDController {
    constructor() {
      this.hudLayer = document.getElementById('hud-layer');
      this.overlayTitle = document.getElementById('overlay-title');
      this.overlayPause = document.getElementById('overlay-pause');
      this.overlayEnd = document.getElementById('overlay-end');

      // Telemetry elements
      this.elSpeed = document.getElementById('hud-speed');
      this.elZoom = document.getElementById('hud-zoom');
      this.elCoords = document.getElementById('hud-coords');

      // Player vitals
      this.elPlayerHullText = document.getElementById('player-hull-text');
      this.elPlayerHullFill = document.getElementById('player-hull-fill');
      this.elPlayerEnergyText = document.getElementById('player-energy-text');
      this.elPlayerEnergyFill = document.getElementById('player-energy-fill');
      this.elReactorTag = document.getElementById('reactor-state-tag');

      // Subsystem chips
      this.elShieldChip = document.getElementById('status-shield');
      this.elShieldState = document.getElementById('status-shield-state');
      this.elBoostChip = document.getElementById('status-boost');
      this.elBoostState = document.getElementById('status-boost-state');

      // Enemy telemetry
      this.elEnemyName = document.getElementById('enemy-name');
      this.elEnemyLoadout = document.getElementById('enemy-loadout-text');
      this.elEnemyAspect = document.getElementById('enemy-aspect');
      this.elEnemyHullText = document.getElementById('enemy-hull-text');
      this.elEnemyHullFill = document.getElementById('enemy-hull-fill');
      this.elEnemyEnergyText = document.getElementById('enemy-energy-text');
      this.elEnemyEnergyFill = document.getElementById('enemy-energy-fill');
      this.elEnemyRange = document.getElementById('enemy-range');
      this.elEnemyState = document.getElementById('enemy-state');

      // Dual-trigger weapon container
      this.elWeaponSlots = document.getElementById('weapon-slots');
      this.weaponSlotRefs = [];

      // Pre-round Loadout Picker containers
      this.elPickerPrimary = document.getElementById('picker-primary');
      this.elPickerSecondary = document.getElementById('picker-secondary');
      this.elPickerEnemy = document.getElementById('picker-enemy');

      // End screen elements
      this.elEndEyebrow = document.getElementById('end-eyebrow');
      this.elEndHeading = document.getElementById('end-heading');
      this.elEndSummary = document.getElementById('end-summary-line');
      this.elStatDuration = document.getElementById('stat-duration');
      this.elStatDamageDealt = document.getElementById('stat-damage-dealt');
      this.elStatFlankHits = document.getElementById('stat-flank-hits');
      this.elStatMissilesShot = document.getElementById('stat-missiles-shot');
    }

    /** Populate the Pre-Round Loadout Picker directly from WEAPONS data */
    initLoadoutPicker(initialPrimary, initialSecondary, initialEnemyPreset, callbacks) {
      const weapons = HB.Data.getWeaponList();
      const renderSlotList = (container, slotType, selectedId, onPick) => {
        if (!container) return;
        container.innerHTML = '';
        weapons.forEach((w) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'picker-option';
          btn.dataset.weaponId = w.id;
          if (w.id === selectedId) {
            btn.classList.add(slotType === 'primary' ? 'selected-primary' : 'selected-secondary');
          }
          btn.innerHTML = `
            <div class="picker-opt-top">
              <span class="picker-opt-name">
                <span class="weapon-swatch" style="background:${w.color}"></span>
                ${w.name}
              </span>
              <span class="picker-opt-stats">${w.energyCost} EN · ${w.cooldown.toFixed(1)}s</span>
            </div>
            <div class="picker-opt-desc">${w.summary}</div>
          `;
          btn.addEventListener('click', () => {
            container.querySelectorAll('.picker-option').forEach((el) => {
              el.classList.remove('selected-primary', 'selected-secondary');
            });
            btn.classList.add(slotType === 'primary' ? 'selected-primary' : 'selected-secondary');
            onPick(w.id);
          });
          container.appendChild(btn);
        });
      };

      renderSlotList(this.elPickerPrimary, 'primary', initialPrimary, callbacks.onPickPrimary);
      renderSlotList(this.elPickerSecondary, 'secondary', initialSecondary, callbacks.onPickSecondary);

      if (this.elPickerEnemy) {
        const pills = this.elPickerEnemy.querySelectorAll('.preset-pill');
        pills.forEach((pill) => {
          pill.classList.toggle('selected', pill.dataset.preset === initialEnemyPreset);
          pill.addEventListener('click', () => {
            pills.forEach((p) => p.classList.remove('selected'));
            pill.classList.add('selected');
            callbacks.onPickEnemyPreset(pill.dataset.preset);
          });
        });
      }
    }

    /** Build the 2-slot dual-trigger weapon cards ([LMB] Primary + [RMB] Secondary) */
    bindPlayerWeapons(playerShip) {
      this.elWeaponSlots.innerHTML = '';
      this.weaponSlotRefs = [];

      const triggerLabels = ['LMB / SPACE', 'RMB / F'];
      playerShip.weapons.forEach((slot, idx) => {
        const card = document.createElement('div');
        card.className = `weapon-slot ${idx === 1 ? 'slot-secondary-hud' : ''}`;
        card.id = `weapon-slot-${idx + 1}`;
        card.innerHTML = `
          <div class="weapon-slot-top">
            <span class="weapon-hotkey">${triggerLabels[idx] || `SLOT ${idx + 1}`}</span>
            <span class="weapon-cost">${slot.def.energyCost} EN</span>
          </div>
          <div class="weapon-name">${slot.def.shortName}</div>
          <div class="weapon-role">${slot.def.roleLabel}</div>
          <div class="weapon-cd-track">
            <div class="weapon-cd-fill"></div>
          </div>
        `;
        this.elWeaponSlots.appendChild(card);
        this.weaponSlotRefs.push({
          card,
          cdFill: card.querySelector('.weapon-cd-fill')
        });
      });
    }

    setScreenState(state, matchStats) {
      this.overlayTitle.classList.toggle('hidden', state !== 'TITLE');
      this.overlayPause.classList.toggle('hidden', state !== 'PAUSED');
      const isEnd = state === 'VICTORY' || state === 'DEFEAT';
      this.overlayEnd.classList.toggle('hidden', !isEnd);
      this.hudLayer.classList.toggle('hidden', state === 'TITLE');

      if (isEnd && matchStats) {
        const won = state === 'VICTORY';
        this.elEndEyebrow.textContent = won ? 'TARGET DESTROYED' : 'HULL BREACHED';
        this.elEndHeading.textContent = won ? 'VICTORY' : 'DEFEAT';
        this.elEndHeading.className = `overlay-subtitle ${won ? 'victory' : 'defeat'}`;
        this.elEndSummary.textContent = won
          ? 'Hostile fighter neutralized. Swap loadouts or launch an immediate rematch.'
          : 'Your fighter was destroyed. Adapt your loadout or protect your flank arcs.';

        const mins = Math.floor(matchStats.duration / 60);
        const secs = Math.floor(matchStats.duration % 60);
        this.elStatDuration.textContent = `${mins}:${secs < 10 ? '0' : ''}${secs}`;
        this.elStatDamageDealt.textContent = String(Math.round(matchStats.playerDamageDealt));
        this.elStatFlankHits.textContent = String(matchStats.playerFlankHits);
        if (this.elStatMissilesShot) {
          this.elStatMissilesShot.textContent = String(matchStats.playerMissilesShotDown || 0);
        }
      }
    }

    update(world, camera) {
      const player = world.player;
      const enemy = world.enemy;
      if (!player || !enemy) return;

      // Top-left flight telemetry
      this.elSpeed.textContent = String(Math.round(player.body.getSpeed()));
      this.elZoom.textContent = camera.zoom.toFixed(2);
      const sx = Math.round(player.body.x / 100);
      const sy = Math.round(player.body.y / 100);
      this.elCoords.textContent = `${sx >= 0 ? '+' : ''}${sx}, ${sy >= 0 ? '+' : ''}${sy}`;

      // Player Hull
      const pHullPct = HB.Math.clamp(player.hull / player.maxHull, 0, 1);
      this.elPlayerHullText.textContent = `${Math.ceil(player.hull)} / ${player.maxHull}`;
      this.elPlayerHullFill.style.width = `${(pHullPct * 100).toFixed(1)}%`;
      this.elPlayerHullFill.classList.toggle('warn', pHullPct <= 0.55 && pHullPct > 0.28);
      this.elPlayerHullFill.classList.toggle('critical', pHullPct <= 0.28);

      // Player Unified Reactor Energy
      const pEnergyPct = HB.Math.clamp(player.energy / player.maxEnergy, 0, 1);
      this.elPlayerEnergyText.textContent = `${Math.floor(player.energy)} / ${player.maxEnergy}`;
      this.elPlayerEnergyFill.style.width = `${(pEnergyPct * 100).toFixed(1)}%`;

      const overloaded = player.shieldOverloadTimer > 0;
      const draining = player.shieldActive || player.boosting;
      this.elPlayerEnergyFill.classList.toggle('overload', overloaded);
      this.elReactorTag.className = 'reactor-tag';
      if (overloaded) {
        this.elReactorTag.textContent = 'OVERLOAD';
        this.elReactorTag.classList.add('overload');
      } else if (draining) {
        this.elReactorTag.textContent = 'DRAINING';
        this.elReactorTag.classList.add('draining');
      } else if (player.energy < player.maxEnergy - 0.5 && player.energyRegenDelayTimer <= 0) {
        this.elReactorTag.textContent = 'CHARGING';
      } else {
        this.elReactorTag.textContent = 'STABLE';
      }

      // Shield & Boost Chips
      this.elShieldChip.className = 'sys-chip';
      if (overloaded) {
        this.elShieldChip.classList.add('locked');
        this.elShieldState.textContent = `LOCK ${player.shieldOverloadTimer.toFixed(1)}s`;
      } else if (player.shieldActive) {
        this.elShieldChip.classList.add('active-shield');
        this.elShieldState.textContent = 'ACTIVE';
      } else if (player.energy < player.def.shieldMinActivateEnergy) {
        this.elShieldState.textContent = 'LOW EN';
      } else {
        this.elShieldState.textContent = 'STANDBY';
      }

      this.elBoostChip.className = 'sys-chip';
      if (player.boosting) {
        this.elBoostChip.classList.add('active-boost');
        this.elBoostState.textContent = 'BURNING';
      } else if (player.energy < 8) {
        this.elBoostState.textContent = 'LOW EN';
      } else {
        this.elBoostState.textContent = 'READY';
      }

      // Dual-trigger weapon cards (independent cooldown + Railgun charge progress)
      for (let i = 0; i < player.weapons.length; i++) {
        const slot = player.weapons[i];
        const ref = this.weaponSlotRefs[i];
        if (!ref) continue;

        const isCharging = Boolean(player.weaponCharge && player.weaponCharge.slot === slot);
        const lowEnergy = !isCharging && player.energy < slot.def.energyCost;

        ref.card.classList.toggle('charging', isCharging);
        ref.card.classList.toggle('low-energy', lowEnergy);

        if (isCharging) {
          const pct = HB.Math.clamp(
            player.weaponCharge.elapsed / Math.max(player.weaponCharge.duration, 0.001),
            0,
            1
          );
          ref.cdFill.style.width = `${(pct * 100).toFixed(1)}%`;
        } else {
          const readyRatio =
            slot.def.cooldown > 0
              ? HB.Math.clamp(1 - slot.cooldownTimer / slot.def.cooldown, 0, 1)
              : 1;
          ref.cdFill.style.width = `${(readyRatio * 100).toFixed(1)}%`;
        }
      }

      // Enemy Target Telemetry
      this.elEnemyName.textContent = enemy.name;
      if (this.elEnemyLoadout) {
        this.elEnemyLoadout.textContent = enemy.weapons.map((sl) => sl.def.shortName).join(' · ');
      }

      const eHullPct = HB.Math.clamp(enemy.hull / enemy.maxHull, 0, 1);
      this.elEnemyHullText.textContent = `${Math.ceil(enemy.hull)} / ${enemy.maxHull}`;
      this.elEnemyHullFill.style.width = `${(eHullPct * 100).toFixed(1)}%`;

      const eEnergyPct = HB.Math.clamp(enemy.energy / enemy.maxEnergy, 0, 1);
      this.elEnemyEnergyText.textContent = `${Math.floor(enemy.energy)}`;
      this.elEnemyEnergyFill.style.width = `${(eEnergyPct * 100).toFixed(1)}%`;

      const range = Math.round(
        HB.Math.dist(player.body.x, player.body.y, enemy.body.x, enemy.body.y)
      );
      this.elEnemyRange.textContent = `${range}m`;

      if (enemy.alive) {
        const enemyExposedArc = enemy.classifyHitArc(player.body.x, player.body.y);
        if (enemyExposedArc === 'REAR') {
          this.elEnemyAspect.textContent = 'REAR 1.75x';
          this.elEnemyAspect.className = 'aspect-tag aspect-rear';
        } else if (enemyExposedArc === 'SIDE') {
          this.elEnemyAspect.textContent = 'FLANK 1.35x';
          this.elEnemyAspect.className = 'aspect-tag aspect-flank';
        } else {
          this.elEnemyAspect.textContent = enemy.shieldActive ? 'SHIELDED' : 'FRONT 1.0x';
          this.elEnemyAspect.className = 'aspect-tag aspect-front';
        }
        this.elEnemyState.textContent = world.enemyAI ? world.enemyAI.state : 'ACTIVE';
      } else {
        this.elEnemyAspect.textContent = 'DESTROYED';
        this.elEnemyAspect.className = 'aspect-tag aspect-rear';
        this.elEnemyState.textContent = 'OFFLINE';
      }
    }
  }

  HB.HUDController = HUDController;
})(window);
