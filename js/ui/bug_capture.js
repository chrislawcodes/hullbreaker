(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  const STORAGE_TICKETS_KEY = 'bitter_orbit_bug_tickets_v1';
  const STORAGE_COUNTER_KEY = 'bitter_orbit_bug_counter_v1';
  const MAX_STORED_TICKETS = 40;
  const MAX_INPUT_EVENTS = 60;
  const INPUT_WINDOW_MS = 8000;
  const MAX_RUNTIME_ERRORS = 20;
  const GITHUB_REPO = 'chrislawcodes/hullbreaker';
  const MAX_GITHUB_URL_LEN = 6200;

  const CATEGORIES = [
    { id: 'visual', label: 'Visual / VFX' },
    { id: 'combat', label: 'Weapon / Combat' },
    { id: 'ai_physics', label: 'AI / Physics' },
    { id: 'ui_hud', label: 'UI / HUD' },
    { id: 'perf', label: 'Performance' },
    { id: 'other', label: 'Other' }
  ];

  const PRIORITIES = [
    { id: 'P1', label: 'P1 High', cls: 'prio-p1' },
    { id: 'P2', label: 'P2 Med', cls: 'prio-p2' },
    { id: 'P3', label: 'P3 Low', cls: 'prio-p3' }
  ];

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function round1(v) {
    return Math.round((Number(v) || 0) * 10) / 10;
  }

  function round2(v) {
    return Math.round((Number(v) || 0) * 100) / 100;
  }

  function pad4(n) {
    const s = String(Math.max(1, Math.floor(Number(n) || 1)));
    return s.length >= 4 ? s : '0000'.slice(s.length) + s;
  }

  function dataUrlToBlob(dataUrl) {
    if (!dataUrl || typeof dataUrl !== 'string') return null;
    const parts = dataUrl.split(',');
    if (parts.length !== 2) return null;
    const mimeMatch = parts[0].match(/data:([^;]+);base64/);
    const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
    try {
      const bin = global.atob(parts[1]);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) {
        bytes[i] = bin.charCodeAt(i);
      }
      return new Blob([bytes], { type: mime });
    } catch (_) {
      return null;
    }
  }

  function triggerDownload(blobOrText, filename, mime) {
    try {
      const blob =
        blobOrText instanceof Blob
          ? blobOrText
          : new Blob([blobOrText], { type: mime || 'application/octet-stream' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => {
        try {
          URL.revokeObjectURL(url);
        } catch (_) {
          // Ignore
        }
      }, 1500);
      return true;
    } catch (_) {
      return false;
    }
  }

  function snapshotShip(ship) {
    if (!ship) return null;
    const b = ship.body || {};
    const s = ship.shields || null;
    const a = ship.armor || null;
    const loadout = Array.isArray(ship.weapons)
      ? ship.weapons.map((sl) => (sl && sl.weaponId) || (sl && sl.def && sl.def.id) || 'unknown')
      : [];
    return {
      shipClass: ship.shipClass || (ship.def && ship.def.id) || 'unknown',
      team: ship.team || null,
      alive: Boolean(ship.alive),
      hull: round1(ship.hull),
      maxHull: round1(ship.maxHull),
      energy: round1(ship.energy),
      maxEnergy: round1(ship.maxEnergy),
      shieldActive: Boolean(ship.shieldActive),
      shieldPosture: ship.shieldPosture || null,
      shields: s
        ? {
            front: round1(s.front),
            left: round1(s.left),
            right: round1(s.right),
            rear: round1(s.rear)
          }
        : null,
      armor: a
        ? {
            front: round1(a.front),
            left: round1(a.left),
            right: round1(a.right),
            rear: round1(a.rear)
          }
        : null,
      pos: { x: round1(b.x), y: round1(b.y) },
      vel: { vx: round1(b.vx), vy: round1(b.vy) },
      angle: round2(b.angle),
      loadout
    };
  }

  function buildGitHubIssueUrl(ticket) {
    const title = `[${ticket.priority}][${ticket.category}] ${ticket.id}: ${(ticket.note || 'In-game bug snapshot').slice(0, 72)}`;
    const ctxLines = [
      `## ${ticket.id} (${ticket.priority} · ${ticket.category})`,
      '',
      ticket.note ? `**Note:** ${ticket.note}` : '_No note entered._',
      '',
      '### Captured Context',
      `- **Build:** \`${ticket.version && ticket.version.tag ? ticket.version.tag : 'unknown'}\``,
      `- **State / Mode:** \`${ticket.gameState.state}\` · mode \`${ticket.gameState.mode || 'unknown'}\` · elapsed \`${ticket.gameState.elapsedSec}s\``,
      `- **Seed:** \`${ticket.gameState.simSeed === null ? 'unseeded' : ticket.gameState.simSeed}\``,
      `- **Annotations:** ${Array.isArray(ticket.annotations) ? ticket.annotations.length : 0}`,
      `- **Runtime Errors:** ${Array.isArray(ticket.runtimeErrors) ? ticket.runtimeErrors.length : 0}`,
      '',
      '<details><summary>State Snapshot JSON</summary>',
      '',
      '```json',
      JSON.stringify(
        {
          gameState: ticket.gameState,
          player: ticket.player,
          target: ticket.target,
          entityCounts: ticket.entityCounts,
          runtimeErrors: ticket.runtimeErrors
        },
        null,
        2
      ),
      '```',
      '</details>'
    ];
    let body = ctxLines.join('\n');
    const base = `https://github.com/${GITHUB_REPO}/issues/new?title=${encodeURIComponent(title)}&body=`;
    const maxBodyEnc = Math.max(400, MAX_GITHUB_URL_LEN - base.length);
    if (encodeURIComponent(body).length > maxBodyEnc) {
      body = body.slice(0, Math.floor(maxBodyEnc * 0.6)) + '\n\n_(truncated — attach downloaded JSON + JPG)_';
    }
    return base + encodeURIComponent(body);
  }

  class BugCapture {
    constructor(game) {
      this.game = game;
      this.isOpen = false;
      this._elOverlay = null;
      this._annotCanvas = null;
      this._annotCtx = null;

      this._prevState = null;
      this._prevTacticalPaused = false;
      this._didFreeze = false;

      this._activeTool = 'box'; // 'box' | 'arrow'
      this._activeCategory = 'combat';
      this._activePriority = 'P2';
      this._annotations = [];
      this._dragging = null;

      this._rawScreenshotUrl = null;
      this._baseImage = null;
      this._currentDraft = null;

      this._inputBuffer = [];
      this._errorBuffer = [];

      this._installPassiveListeners();
      this._installHotkeyListener();
    }

    _installPassiveListeners() {
      const pushInput = (ev) => {
        if (this.isOpen) return;
        const now = Date.now();
        this._inputBuffer.push(Object.assign({ t: now }, ev));
        if (this._inputBuffer.length > MAX_INPUT_EVENTS) {
          this._inputBuffer.splice(0, this._inputBuffer.length - MAX_INPUT_EVENTS);
        }
      };

      global.addEventListener(
        'keydown',
        (e) => {
          if (e.repeat) return;
          pushInput({ type: 'keydown', code: e.code || e.key || '' });
        },
        true
      );
      global.addEventListener(
        'keyup',
        (e) => {
          pushInput({ type: 'keyup', code: e.code || e.key || '' });
        },
        true
      );
      global.addEventListener(
        'mousedown',
        (e) => {
          pushInput({ type: 'mousedown', btn: e.button, x: Math.round(e.clientX || 0), y: Math.round(e.clientY || 0) });
        },
        true
      );
      global.addEventListener(
        'mouseup',
        (e) => {
          pushInput({ type: 'mouseup', btn: e.button, x: Math.round(e.clientX || 0), y: Math.round(e.clientY || 0) });
        },
        true
      );

      global.addEventListener('error', (e) => {
        this._recordError('error', e && e.message ? e.message : 'Script error', e && e.filename, e && e.lineno);
      });
      global.addEventListener('unhandledrejection', (e) => {
        const reason = e && e.reason;
        const msg = reason && reason.message ? reason.message : String(reason || 'Unhandled rejection');
        this._recordError('unhandledrejection', msg);
      });
    }

    _recordError(kind, message, source, line) {
      this._errorBuffer.push({
        t: new Date().toISOString(),
        kind,
        message: String(message || '').slice(0, 260),
        source: source ? String(source).slice(0, 140) : null,
        line: typeof line === 'number' ? line : null
      });
      if (this._errorBuffer.length > MAX_RUNTIME_ERRORS) {
        this._errorBuffer.splice(0, this._errorBuffer.length - MAX_RUNTIME_ERRORS);
      }
    }

    _installHotkeyListener() {
      document.addEventListener(
        'keydown',
        (e) => {
          const isEditable = (el) => {
            if (!el) return false;
            const tag = el.tagName ? el.tagName.toUpperCase() : '';
            return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(el.isContentEditable);
          };
          const inTextInput = isEditable(e.target) || isEditable(document.activeElement);

          if (
            (e.code === 'Backslash' || e.key === '\\') &&
            !inTextInput &&
            !e.ctrlKey &&
            !e.metaKey &&
            !e.altKey
          ) {
            e.preventDefault();
            e.stopPropagation();
            if (typeof e.stopImmediatePropagation === 'function') {
              e.stopImmediatePropagation();
            }
            if (!e.repeat) {
              this.toggle();
            }
            return;
          }
          if (!this.isOpen) return;

          if (e.key === 'Escape' || e.code === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            if (typeof e.stopImmediatePropagation === 'function') {
              e.stopImmediatePropagation();
            }
            this.close();
            return;
          }

          if ((e.ctrlKey || e.metaKey) && (e.key === 'Enter' || e.code === 'Enter')) {
            e.preventDefault();
            e.stopPropagation();
            this.saveCurrentTicket();
            return;
          }

          if (!inTextInput) {
            e.stopPropagation();
          }
        },
        true
      );
    }

    _nextTicketId() {
      let next = 1;
      if (HB.Storage) {
        const cur = Number(HB.Storage.getJSON(STORAGE_COUNTER_KEY, 0)) || 0;
        next = cur + 1;
        HB.Storage.setJSON(STORAGE_COUNTER_KEY, next);
      } else {
        next = Date.now() % 10000;
      }
      return `BUG-${pad4(next)}`;
    }

    _peekNextTicketId() {
      if (HB.Storage) {
        const cur = Number(HB.Storage.getJSON(STORAGE_COUNTER_KEY, 0)) || 0;
        return `BUG-${pad4(cur + 1)}`;
      }
      return 'BUG-0001';
    }

    _captureCanvasFrame() {
      const canvas = (this.game && this.game.canvas) || document.getElementById('game-canvas');
      if (!canvas || !canvas.width || !canvas.height) return null;
      try {
        return canvas.toDataURL('image/jpeg', 0.85);
      } catch (_) {
        return null;
      }
    }

    _captureStateSnapshot() {
      const g = this.game || {};
      const w = g.world || {};
      const cam = g.camera || {};
      const now = Date.now();
      const recentInputs = this._inputBuffer
        .filter((ev) => now - ev.t <= INPUT_WINDOW_MS)
        .slice(-40)
        .map((ev) => Object.assign({}, ev, { dtMs: ev.t - now }));

      const lockedTarget =
        (w.lockedTarget && w.lockedTarget.alive ? w.lockedTarget : null) ||
        (w.enemy && w.enemy.alive ? w.enemy : null) ||
        w.enemy ||
        null;

      const ai = w.enemyAI || null;
      const version = HB.VERSION
        ? { semver: HB.VERSION.semver, tag: HB.VERSION.tag, date: HB.VERSION.date }
        : { semver: 'unknown', tag: 'unknown', date: null };

      return {
        schema: 'bitter_orbit_bug_ticket_v1',
        id: this._peekNextTicketId(),
        createdAt: new Date().toISOString(),
        version,
        viewport: {
          width: global.innerWidth || 0,
          height: global.innerHeight || 0,
          dpr: round2(global.devicePixelRatio || 1),
          mobileMode: Boolean(g.mobileMode)
        },
        gameState: {
          state: g.state || 'UNKNOWN',
          mode: g.mode || null,
          campaignActive: Boolean(g.campaignActive),
          playtestActive: Boolean(g.playtest && g.playtest.active),
          scenarioId:
            g.playtest && g.playtest.active && g.playtest.currentScenario
              ? g.playtest.currentScenario.id || null
              : null,
          elapsedSec: g.matchStats ? round2(g.matchStats.duration || 0) : 0,
          simSeed: HB.RNG && typeof HB.RNG.getSimSeed === 'function' ? HB.RNG.getSimSeed() : null,
          camera: {
            x: round1(cam.x),
            y: round1(cam.y),
            zoom: round2(cam.zoom)
          }
        },
        player: snapshotShip(w.player),
        target: snapshotShip(lockedTarget),
        enemyAI: ai
          ? {
              skillLevel: ai.skillLevel || null,
              difficulty: ai.difficulty || null,
              isNeural: Boolean(ai.isNeural),
              state: ai.state || null
            }
          : null,
        entityCounts: {
          ships: Array.isArray(w.ships) ? w.ships.length : 0,
          projectiles: Array.isArray(w.projectiles) ? w.projectiles.length : 0,
          particles: Array.isArray(w.particles) ? w.particles.length : 0,
          asteroids: Array.isArray(w.asteroids) ? w.asteroids.length : 0,
          planets: Array.isArray(w.planets) ? w.planets.length : 0
        },
        recentInputs,
        runtimeErrors: this._errorBuffer.slice()
      };
    }

    _freezeGame() {
      const g = this.game;
      if (!g) return;
      this._prevState = g.state;
      this._prevTacticalPaused = Boolean(g.world && g.world.tacticalPaused);
      this._didFreeze = false;

      if (g.state === 'PLAYING') {
        g.state = 'TACTICAL_PAUSE';
        if (g.world) g.world.tacticalPaused = true;
        if (g.keys && typeof g.keys.clear === 'function') g.keys.clear();
        g.mouseLeftDown = false;
        g.mouseRightDown = false;
        g.mouseMiddleDown = false;
        g.pendingPrimaryShot = false;
        g.pendingSecondaryShot = false;
        g.pendingSecondaryBankShot = false;
        if (g.touchControls && typeof g.touchControls.reset === 'function') {
          g.touchControls.reset();
        }
        if (g.audio && typeof g.audio.updateContinuous === 'function') {
          g.audio.updateContinuous(g.world && g.world.player, false, g.world);
        }
        this._didFreeze = true;
      }
    }

    _unfreezeGame() {
      const g = this.game;
      if (!g || !this._didFreeze) return;
      if (g.state === 'TACTICAL_PAUSE' && this._prevState === 'PLAYING') {
        g.state = 'PLAYING';
        if (g.world) g.world.tacticalPaused = this._prevTacticalPaused;
        if (g.canvas && typeof g.canvas.focus === 'function') {
          g.canvas.focus();
        }
      }
      this._didFreeze = false;
    }

    toggle() {
      if (this.isOpen) {
        this.close();
      } else {
        this.open();
      }
    }

    open() {
      if (this.isOpen) return;
      // Grab screenshot & state BEFORE freezing/modifying UI
      this._rawScreenshotUrl = this._captureCanvasFrame();
      this._currentDraft = this._captureStateSnapshot();
      this._annotations = [];
      this._dragging = null;
      this._freezeGame();
      this.isOpen = true;

      this._ensureOverlayDom();
      this._renderOverlay();
      this._elOverlay.classList.remove('hidden');

      const noteEl = this._elOverlay.querySelector('.bc-textarea');
      if (noteEl) {
        noteEl.value = '';
        setTimeout(() => {
          if (this.isOpen) noteEl.focus();
        }, 20);
      }
    }

    close() {
      if (!this.isOpen) return;
      this.isOpen = false;
      this._dragging = null;
      if (this._elOverlay) {
        this._elOverlay.classList.add('hidden');
      }
      this._unfreezeGame();
    }

    _ensureOverlayDom() {
      if (this._elOverlay) return;
      const root = document.createElement('div');
      root.className = 'bc-overlay hidden';
      root.setAttribute('role', 'dialog');
      root.setAttribute('aria-modal', 'true');
      root.setAttribute('aria-label', 'In-Game Visual Bug Capture');
      root.setAttribute('data-bc-overlay', '1');

      root.innerHTML = `
        <div class="bc-card">
          <div class="bc-header">
            <div class="bc-title-wrap">
              <span class="bc-badge">[\\] BUG SNAP</span>
              <h2 class="bc-title" data-bc-id>BUG-0001</h2>
              <span class="bc-meta-chip" data-bc-meta>v0.0.0</span>
            </div>
            <button type="button" class="bc-close-btn" data-bc-action="close">CLOSE [ESC]</button>
          </div>

          <div class="bc-body">
            <div class="bc-canvas-col">
              <div class="bc-tool-row">
                <div class="bc-tool-group">
                  <button type="button" class="bc-tool-btn active" data-bc-tool="box">BOX</button>
                  <button type="button" class="bc-tool-btn" data-bc-tool="arrow">ARROW</button>
                  <button type="button" class="bc-tool-btn" data-bc-action="undo">UNDO</button>
                  <button type="button" class="bc-tool-btn" data-bc-action="clear">CLEAR</button>
                </div>
                <span class="bc-hint">Drag on frame to highlight glitch</span>
              </div>
              <div class="bc-canvas-wrap">
                <canvas class="bc-annot-canvas" width="960" height="540"></canvas>
              </div>
              <details class="bc-context-box">
                <summary data-bc-ctx-summary>Captured State &amp; Inputs</summary>
                <pre class="bc-context-pre" data-bc-ctx-pre></pre>
              </details>
            </div>

            <div class="bc-form-col">
              <div>
                <span class="bc-field-label">Category</span>
                <div class="bc-pills" data-bc-cats></div>
              </div>

              <div>
                <span class="bc-field-label">Priority</span>
                <div class="bc-pills" data-bc-prios></div>
              </div>

              <div>
                <label class="bc-field-label" data-bc-note-label>What went wrong?</label>
                <textarea class="bc-textarea" placeholder="Describe what happened or looks wrong... (Ctrl+Enter to save)"></textarea>
              </div>

              <div class="bc-folder-bar" data-bc-folder-bar></div>

              <div class="bc-actions">
                <button type="button" class="bc-btn-primary" data-bc-action="save">SAVE TICKET [CTRL+ENTER]</button>
                <button type="button" class="bc-btn-secondary" data-bc-action="download">DOWNLOAD JPG+JSON</button>
                <button type="button" class="bc-btn-secondary" data-bc-action="github">GITHUB ISSUE</button>
              </div>

              <div class="bc-status-line" data-bc-status></div>
            </div>
          </div>

          <div class="bc-footer">
            <span data-bc-queue-info>Local queue: 0 tickets</span>
            <div class="bc-tool-group">
              <button type="button" class="bc-tool-btn" data-bc-action="export-all">EXPORT QUEUE JSON</button>
              <button type="button" class="bc-tool-btn" data-bc-action="clear-queue">CLEAR QUEUE</button>
            </div>
          </div>
        </div>
      `;

      document.body.appendChild(root);
      this._elOverlay = root;
      this._annotCanvas = root.querySelector('.bc-annot-canvas');
      this._annotCtx = this._annotCanvas ? this._annotCanvas.getContext('2d') : null;

      this._bindOverlayEvents();
    }

    _bindOverlayEvents() {
      const root = this._elOverlay;
      if (!root) return;

      root.addEventListener('click', (e) => {
        if (e.target === root) {
          this.close();
          return;
        }
        const toolBtn = e.target.closest('[data-bc-tool]');
        if (toolBtn) {
          this._activeTool = toolBtn.getAttribute('data-bc-tool') === 'arrow' ? 'arrow' : 'box';
          this._syncToolButtons();
          return;
        }
        const catBtn = e.target.closest('[data-bc-cat]');
        if (catBtn) {
          this._activeCategory = catBtn.getAttribute('data-bc-cat') || 'other';
          this._syncPills();
          return;
        }
        const prioBtn = e.target.closest('[data-bc-prio]');
        if (prioBtn) {
          this._activePriority = prioBtn.getAttribute('data-bc-prio') || 'P2';
          this._syncPills();
          return;
        }
        const actBtn = e.target.closest('[data-bc-action]');
        if (!actBtn) return;
        const act = actBtn.getAttribute('data-bc-action');
        if (act === 'close') this.close();
        else if (act === 'undo') {
          this._annotations.pop();
          this._redrawAnnotationCanvas();
        } else if (act === 'clear') {
          this._annotations = [];
          this._redrawAnnotationCanvas();
        } else if (act === 'save') {
          this.saveCurrentTicket();
        } else if (act === 'download') {
          this.downloadCurrentTicket();
        } else if (act === 'github') {
          this.openGitHubIssue();
        } else if (act === 'link-folder') {
          this._handleLinkFolder(false);
        } else if (act === 'reconnect-folder') {
          this._handleLinkFolder(true);
        } else if (act === 'export-all') {
          this.exportAllTickets();
        } else if (act === 'clear-queue') {
          this.clearSavedTickets();
          this._syncQueueInfo();
          this._setStatus('Cleared local ticket queue.', false);
        }
      });

      const cv = this._annotCanvas;
      if (cv) {
        const toNorm = (ev) => {
          const rect = cv.getBoundingClientRect();
          const w = Math.max(1, rect.width);
          const h = Math.max(1, rect.height);
          return {
            x: Math.max(0, Math.min(1, (ev.clientX - rect.left) / w)),
            y: Math.max(0, Math.min(1, (ev.clientY - rect.top) / h))
          };
        };

        cv.addEventListener('pointerdown', (ev) => {
          const pt = toNorm(ev);
          this._dragging = {
            type: this._activeTool,
            x1: pt.x,
            y1: pt.y,
            x2: pt.x,
            y2: pt.y
          };
          if (typeof cv.setPointerCapture === 'function') {
            try {
              cv.setPointerCapture(ev.pointerId);
            } catch (_) {
              // Ignore
            }
          }
          this._redrawAnnotationCanvas();
        });

        cv.addEventListener('pointermove', (ev) => {
          if (!this._dragging) return;
          const pt = toNorm(ev);
          this._dragging.x2 = pt.x;
          this._dragging.y2 = pt.y;
          this._redrawAnnotationCanvas();
        });

        const finishDrag = () => {
          if (!this._dragging) return;
          const d = this._dragging;
          this._dragging = null;
          const dx = d.x2 - d.x1;
          const dy = d.y2 - d.y1;
          if (Math.hypot(dx, dy) >= 0.012) {
            this._annotations.push({
              type: d.type,
              x1: round2(d.x1),
              y1: round2(d.y1),
              x2: round2(d.x2),
              y2: round2(d.y2)
            });
          }
          this._redrawAnnotationCanvas();
        };

        cv.addEventListener('pointerup', finishDrag);
        cv.addEventListener('pointercancel', finishDrag);
      }
    }

    async _handleLinkFolder(reconnect) {
      const tel = this.game && this.game.telemetry;
      if (!tel) return;
      const res = reconnect && typeof tel.reconnectFolder === 'function'
        ? await tel.reconnectFolder()
        : typeof tel.linkFolder === 'function'
          ? await tel.linkFolder()
          : { ok: false, reason: 'unavailable' };
      this._syncFolderBar();
      if (res && res.ok) {
        this._setStatus(`Linked ${res.dirName}/ — tickets will auto-save into bugs/.`, false);
      } else if (res && res.reason !== 'cancelled') {
        this._setStatus(`Could not link folder (${res.reason}). Local queue still works.`, true);
      }
    }

    _renderOverlay() {
      const root = this._elOverlay;
      const d = this._currentDraft;
      if (!root || !d) return;

      const idEl = root.querySelector('[data-bc-id]');
      if (idEl) idEl.textContent = d.id;

      const metaEl = root.querySelector('[data-bc-meta]');
      if (metaEl) {
        const ver = (d.version && d.version.semver) || '?';
        const st = (d.gameState && d.gameState.state) || '?';
        const sec = d.gameState ? d.gameState.elapsedSec : 0;
        metaEl.textContent = `v${ver} · ${st} · ${sec}s`;
      }

      const catsWrap = root.querySelector('[data-bc-cats]');
      if (catsWrap) {
        catsWrap.innerHTML = CATEGORIES.map(
          (c) =>
            `<button type="button" class="bc-pill${this._activeCategory === c.id ? ' active' : ''}" data-bc-cat="${escapeHtml(c.id)}">${escapeHtml(c.label)}</button>`
        ).join('');
      }

      const priosWrap = root.querySelector('[data-bc-prios]');
      if (priosWrap) {
        priosWrap.innerHTML = PRIORITIES.map(
          (p) =>
            `<button type="button" class="bc-pill ${p.cls}${this._activePriority === p.id ? ' active' : ''}" data-bc-prio="${escapeHtml(p.id)}">${escapeHtml(p.label)}</button>`
        ).join('');
      }

      const sumEl = root.querySelector('[data-bc-ctx-summary]');
      if (sumEl) {
        const errCnt = Array.isArray(d.runtimeErrors) ? d.runtimeErrors.length : 0;
        const inpCnt = Array.isArray(d.recentInputs) ? d.recentInputs.length : 0;
        const shipCnt = d.entityCounts ? d.entityCounts.ships : 0;
        sumEl.textContent = `Captured Context · ${shipCnt} ships · ${inpCnt} inputs · ${errCnt} errors`;
      }

      const preEl = root.querySelector('[data-bc-ctx-pre]');
      if (preEl) {
        preEl.textContent = JSON.stringify(
          {
            gameState: d.gameState,
            player: d.player,
            target: d.target,
            enemyAI: d.enemyAI,
            entityCounts: d.entityCounts,
            runtimeErrors: d.runtimeErrors
          },
          null,
          2
        );
      }

      this._syncToolButtons();
      this._syncFolderBar();
      this._syncQueueInfo();
      this._setStatus('', false);
      this._loadPreviewImage();
    }

    _syncToolButtons() {
      if (!this._elOverlay) return;
      const btns = this._elOverlay.querySelectorAll('[data-bc-tool]');
      btns.forEach((b) => {
        b.classList.toggle('active', b.getAttribute('data-bc-tool') === this._activeTool);
      });
    }

    _syncPills() {
      if (!this._elOverlay) return;
      this._elOverlay.querySelectorAll('[data-bc-cat]').forEach((b) => {
        b.classList.toggle('active', b.getAttribute('data-bc-cat') === this._activeCategory);
      });
      this._elOverlay.querySelectorAll('[data-bc-prio]').forEach((b) => {
        b.classList.toggle('active', b.getAttribute('data-bc-prio') === this._activePriority);
      });
    }

    _syncFolderBar() {
      const bar = this._elOverlay && this._elOverlay.querySelector('[data-bc-folder-bar]');
      if (!bar) return;
      const tel = this.game && this.game.telemetry;
      const st = tel && typeof tel.getFolderStatus === 'function' ? tel.getFolderStatus() : null;
      bar.classList.remove('is-ok', 'is-warn');

      if (st && st.linked && st.permission === 'granted') {
        bar.classList.add('is-ok');
        bar.innerHTML = `<span>🟢 Auto-saves to <strong>${escapeHtml(st.dirName || 'logs')}/bugs/</strong></span><button type="button" class="bc-tool-btn" data-bc-action="link-folder">CHANGE</button>`;
      } else if (st && st.permission === 'prompt') {
        bar.classList.add('is-warn');
        bar.innerHTML = `<span>🟡 Folder <strong>${escapeHtml(st.dirName || 'logs')}/</strong> paused</span><button type="button" class="bc-tool-btn" data-bc-action="reconnect-folder">RECONNECT</button>`;
      } else if (st && st.supported) {
        bar.innerHTML = `<span>📁 Link logs folder to auto-save JSON + JPG</span><button type="button" class="bc-tool-btn" data-bc-action="link-folder">LINK FOLDER</button>`;
      } else {
        bar.innerHTML = `<span>💾 Saving to browser queue (use Download for files)</span>`;
      }
    }

    _syncQueueInfo() {
      const el = this._elOverlay && this._elOverlay.querySelector('[data-bc-queue-info]');
      if (!el) return;
      const list = this.getSavedTickets();
      el.textContent = `Local queue: ${list.length} ticket${list.length === 1 ? '' : 's'}`;
    }

    _setStatus(msg, isError) {
      const el = this._elOverlay && this._elOverlay.querySelector('[data-bc-status]');
      if (!el) return;
      el.textContent = msg || '';
      el.classList.toggle('is-error', Boolean(isError));
    }

    _loadPreviewImage() {
      this._baseImage = null;
      if (!this._rawScreenshotUrl) {
        this._redrawAnnotationCanvas();
        return;
      }
      const img = new Image();
      img.onload = () => {
        this._baseImage = img;
        if (this._annotCanvas) {
          this._annotCanvas.width = img.naturalWidth || 960;
          this._annotCanvas.height = img.naturalHeight || 540;
        }
        this._redrawAnnotationCanvas();
      };
      img.onerror = () => {
        this._baseImage = null;
        this._redrawAnnotationCanvas();
      };
      img.src = this._rawScreenshotUrl;
    }

    _drawAnnotationsOnContext(ctx, w, h, items) {
      if (!ctx || !Array.isArray(items) || items.length === 0) return;
      const strokeWidth = Math.max(3, Math.round(Math.min(w, h) * 0.005));
      ctx.save();
      ctx.strokeStyle = '#ff3b5c';
      ctx.fillStyle = '#ff3b5c';
      ctx.lineWidth = strokeWidth;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const x1 = it.x1 * w;
        const y1 = it.y1 * h;
        const x2 = it.x2 * w;
        const y2 = it.y2 * h;

        if (it.type === 'arrow') {
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();

          const angle = Math.atan2(y2 - y1, x2 - x1);
          const headLen = Math.max(14, strokeWidth * 4.2);
          ctx.beginPath();
          ctx.moveTo(x2, y2);
          ctx.lineTo(x2 - headLen * Math.cos(angle - Math.PI / 6), y2 - headLen * Math.sin(angle - Math.PI / 6));
          ctx.lineTo(x2 - headLen * Math.cos(angle + Math.PI / 6), y2 - headLen * Math.sin(angle + Math.PI / 6));
          ctx.closePath();
          ctx.fill();
        } else {
          const rx = Math.min(x1, x2);
          const ry = Math.min(y1, y2);
          const rw = Math.abs(x2 - x1);
          const rh = Math.abs(y2 - y1);
          ctx.fillStyle = 'rgba(255, 59, 92, 0.14)';
          ctx.fillRect(rx, ry, rw, rh);
          ctx.strokeRect(rx, ry, rw, rh);
          ctx.fillStyle = '#ff3b5c';
        }
      }
      ctx.restore();
    }

    _redrawAnnotationCanvas() {
      const cv = this._annotCanvas;
      const ctx = this._annotCtx;
      if (!cv || !ctx) return;
      const w = cv.width || 960;
      const h = cv.height || 540;
      ctx.clearRect(0, 0, w, h);

      if (this._baseImage) {
        ctx.drawImage(this._baseImage, 0, 0, w, h);
      } else {
        ctx.fillStyle = '#071022';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#64748b';
        ctx.font = '16px monospace';
        ctx.fillText('Frame snapshot unavailable', 24, 42);
      }

      const list = this._dragging ? this._annotations.concat([this._dragging]) : this._annotations;
      this._drawAnnotationsOnContext(ctx, w, h, list);
    }

    _exportAnnotatedJpegDataUrl() {
      this._redrawAnnotationCanvas();
      if (!this._annotCanvas) return this._rawScreenshotUrl;
      try {
        return this._annotCanvas.toDataURL('image/jpeg', 0.84);
      } catch (_) {
        return this._rawScreenshotUrl;
      }
    }

    _buildFinalTicket(commitId) {
      const noteEl = this._elOverlay && this._elOverlay.querySelector('.bc-textarea');
      const note = noteEl ? noteEl.value.trim() : '';
      const base = this._currentDraft || this._captureStateSnapshot();
      const id = commitId ? this._nextTicketId() : base.id;
      const jpegDataUrl = this._exportAnnotatedJpegDataUrl();
      return {
        ticket: Object.assign({}, base, {
          id,
          category: this._activeCategory,
          priority: this._activePriority,
          note,
          annotations: this._annotations.slice(),
          hasScreenshot: Boolean(jpegDataUrl)
        }),
        jpegDataUrl
      };
    }

    getSavedTickets() {
      if (!HB.Storage) return [];
      const parsed = HB.Storage.getJSON(STORAGE_TICKETS_KEY, []);
      return Array.isArray(parsed) ? parsed : [];
    }

    clearSavedTickets() {
      if (HB.Storage) {
        HB.Storage.setJSON(STORAGE_TICKETS_KEY, []);
      }
    }

    _storeTicketLocally(ticket) {
      if (!HB.Storage) return false;
      const list = this.getSavedTickets();
      list.push(ticket);
      let trimmed = list.slice(-MAX_STORED_TICKETS);
      while (trimmed.length > 0) {
        if (HB.Storage.setJSON(STORAGE_TICKETS_KEY, trimmed)) {
          return true;
        }
        trimmed = trimmed.slice(Math.max(1, Math.floor(trimmed.length * 0.25)));
      }
      return false;
    }

    async saveCurrentTicket() {
      const { ticket, jpegDataUrl } = this._buildFinalTicket(true);
      const savedLocal = this._storeTicketLocally(ticket);
      const tel = this.game && this.game.telemetry;
      let diskRes = { ok: false, reason: 'not_linked' };
      if (tel && typeof tel.writeBugTicketToFolder === 'function') {
        const blob = dataUrlToBlob(jpegDataUrl);
        diskRes = await tel.writeBugTicketToFolder(ticket, blob);
      }

      this._syncQueueInfo();
      if (diskRes && diskRes.ok) {
        this._setStatus(`Saved ${ticket.id} to ${diskRes.dirName}/${diskRes.filename}`, false);
      } else if (savedLocal) {
        this._setStatus(`Saved ${ticket.id} to browser queue (link logs/ folder or Download for JPG).`, false);
      } else {
        this._setStatus(`Could not persist ${ticket.id} locally — use Download JPG+JSON.`, true);
      }
      return { ticket, savedLocal, diskRes };
    }

    downloadCurrentTicket() {
      const { ticket, jpegDataUrl } = this._buildFinalTicket(true);
      this._storeTicketLocally(ticket);
      const safeId = ticket.id.toLowerCase();
      const stamp = ticket.createdAt.replace(/[:.]/g, '-').slice(0, 19);
      const base = `${safeId}_${stamp}`;
      const jsonOk = triggerDownload(JSON.stringify(ticket, null, 2), `${base}.json`, 'application/json');
      const blob = dataUrlToBlob(jpegDataUrl);
      const jpgOk = blob ? triggerDownload(blob, `${base}.jpg`, 'image/jpeg') : false;
      this._syncQueueInfo();
      if (jsonOk) {
        this._setStatus(`Downloaded ${base}.json${jpgOk ? ` + ${base}.jpg` : ''}.`, false);
      } else {
        this._setStatus('Download blocked by browser.', true);
      }
      return ticket;
    }

    openGitHubIssue() {
      const { ticket } = this._buildFinalTicket(true);
      this._storeTicketLocally(ticket);
      this._syncQueueInfo();
      const url = buildGitHubIssueUrl(ticket);
      try {
        global.open(url, '_blank', 'noopener');
        this._setStatus(`Opened GitHub issue draft for ${ticket.id}.`, false);
      } catch (_) {
        this._setStatus('Popup blocked — use Download JPG+JSON instead.', true);
      }
      return url;
    }

    exportAllTickets() {
      const list = this.getSavedTickets();
      if (list.length === 0) {
        this._setStatus('Local ticket queue is empty.', true);
        return false;
      }
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const ok = triggerDownload(
        JSON.stringify({ schema: 'bitter_orbit_bug_queue_v1', exportedAt: new Date().toISOString(), tickets: list }, null, 2),
        `bitter_orbit_bugs_${stamp}.json`,
        'application/json'
      );
      this._setStatus(ok ? `Exported ${list.length} ticket(s).` : 'Export failed.', !ok);
      return ok;
    }
  }

  HB.BugCapture = BugCapture;
})(window);
