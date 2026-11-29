(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  /**
   * Tactical HUD & Overlay Controller.
   * Dynamically renders weapon slots from the player's data-driven loadout
   * and updates live telemetry without rebuilding DOM nodes each frame.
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
      this.elEnemyAspect = document.getElementById('enemy-aspect');
      this.elEnemyHullText = document.getElementById('enemy-hull-text');
      this.elEnemyHullFill = document.getElementById('enemy-hull-fill');
      this.elEnemyEnergyText = document.getElementById('enemy-energy-text');
      this.elEnemyEnergyFill = document.getElementById('enemy-energy-fill');
      this.elEnemyRange = document.getElementById('enemy-range');
      this.elEnemyState = document.getElementById('enemy-state');

      // Weapon container
      this.elWeaponSlots = document.getElementById('weapon-slots');
      this.weaponSlotRefs = [];

      // End screen elements
      this.elEndEyebrow = document.getElementById('end-eyebrow');
      this.elEndHeading = document.getElementById('end-heading');
      this.elEndSummary = document.getElementById('end-summary-line');
      this.elStatDuration = document.getElementById('stat-duration');
      this.elStatDamageDealt = document.getElementById('stat-damage-dealt');
      this.elStatFlankHits = document.getElementById('stat-flank-hits');
      this.elStatShieldBlocked = document.getElementById('stat-shield-blocked');
    }

    /** Build weapon slot cards dynamically from a ship's modular weapon array */
    bindPlayerWeapons(playerShip) {
      this.elWeaponSlots.innerHTML = '';
      this.weaponSlotRefs = [];

      playerShip.weapons.forEach((slot, idx) => {
        const card = document.createElement('div');
        card.className = 'weapon-slot';
        card.id = `weapon-slot-${idx + 1}`;
        card.innerHTML = `
          <div class="weapon-slot-top">
            <span class="weapon-hotkey">[${idx + 1}]</span>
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
          ? 'Hostile fighter neutralized. Reactor and frame telemetry logged.'
          : 'Your fighter was destroyed. Re-engage and protect your flank arcs.';

        const mins = Math.floor(matchStats.duration / 60);
        const secs = Math.floor(matchStats.duration % 60);
        this.elStatDuration.textContent = `${mins}:${secs < 10 ? '0' : ''}${secs}`;
        this.elStatDamageDealt.textContent = String(Math.round(matchStats.playerDamageDealt));
        this.elStatFlankHits.textContent = String(matchStats.playerFlankHits);
        this.elStatShieldBlocked.textContent = String(Math.round(matchStats.playerDamageBlocked));
      }
    }

    update(world, camera) {
      const player = world.player;
      const enemy = world.enemy;
      if (!player || !enemy) return;

      // Top-left flight telemetry
      const speed = Math.round(player.body.getSpeed());
      this.elSpeed.textContent = String(speed);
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

      // Weapon Slot Cards
      for (let i = 0; i < player.weapons.length; i++) {
        const slot = player.weapons[i];
        const ref = this.weaponSlotRefs[i];
        if (!ref) continue;

        const isSelected = i === player.activeWeaponIndex;
        const lowEnergy = player.energy < slot.def.energyCost;
        ref.card.classList.toggle('selected', isSelected);
        ref.card.classList.toggle('low-energy', lowEnergy);

        const readyRatio =
          slot.def.cooldown > 0
            ? HB.Math.clamp(1 - slot.cooldownTimer / slot.def.cooldown, 0, 1)
            : 1;
        ref.cdFill.style.width = `${(readyRatio * 100).toFixed(1)}%`;
      }

      // Enemy Target Telemetry
      this.elEnemyName.textContent = enemy.name;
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

      // Show which arc of the enemy is currently exposed to the player!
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
