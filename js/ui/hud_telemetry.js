(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  if (!HB.HUDController) return;

  const mixinMethods = {
    _copyTextToClipboard(text) {
      const str = String(text || '');
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        return navigator.clipboard.writeText(str).then(
          () => true,
          () => this._fallbackCopyText(str)
        );
      }
      return Promise.resolve(this._fallbackCopyText(str));
    },

    _fallbackCopyText(str) {
      try {
        const ta = document.createElement('textarea');
        ta.value = str;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        return Boolean(ok);
      } catch (_) {
        return false;
      }
    },

    _flashButtonText(btn, tempText, fallbackText) {
      if (!btn) return;
      const orig = fallbackText || btn.dataset.origLabel || btn.textContent;
      btn.dataset.origLabel = orig;
      btn.textContent = tempText;
      if (btn._flashTimer) clearTimeout(btn._flashTimer);
      btn._flashTimer = setTimeout(() => {
        btn.textContent = orig;
      }, 1700);
    },

    _setLogsStatus(msg) {
      if (!this.elLogsPopStatus) return;
      this.elLogsPopStatus.textContent = msg || '';
    },

    bindTelemetry(telemetry) {
      this.telemetry = telemetry || null;
      if (this._telemetryBound) {
        this.syncTelemetryUI();
        return;
      }
      this._telemetryBound = true;

      this._createPopover({
        toggleBtn: this.elBtnLogs,
        closeBtn: this.elBtnCloseLogs,
        panel: this.elLogsPopover,
        isOpen: () => this.logsOpen,
        setOpen: (open) => this.setLogsOpen(open)
      });

      if (this.elEndTelemetryNote) {
        this.elEndTelemetryNote.addEventListener('input', () => {
          if (!this.telemetry) return;
          const latest = this.telemetry.getLatest();
          if (latest) {
            this.telemetry.setNote(latest.id, this.elEndTelemetryNote.value);
          }
        });
      }

      if (this.elBtnCopyMatchLog) {
        this.elBtnCopyMatchLog.addEventListener('click', () => {
          if (!this.telemetry) return;
          const latest = this.telemetry.getLatest();
          if (!latest) {
            this._flashButtonText(this.elBtnCopyMatchLog, 'NO LOG YET', 'COPY MATCH LOG');
            return;
          }
          this._copyTextToClipboard(JSON.stringify(latest, null, 2)).then((ok) => {
            this._flashButtonText(this.elBtnCopyMatchLog, ok ? 'COPIED ✓' : 'COPY FAILED', 'COPY MATCH LOG');
          });
        });
      }

      if (this.elBtnExportAllLogs) {
        this.elBtnExportAllLogs.addEventListener('click', () => {
          if (!this.telemetry) return;
          const ok = this.telemetry.downloadAllJson();
          this._flashButtonText(this.elBtnExportAllLogs, ok ? 'DOWNLOADED ✓' : 'EXPORT FAILED', 'EXPORT ALL (.JSON)');
        });
      }

      if (this.elBtnGithubFeedback) {
        this.elBtnGithubFeedback.addEventListener('click', () => {
          if (!this.telemetry) return;
          const latest = this.telemetry.getLatest();
          const url = this.telemetry.buildGitHubIssueUrl(latest);
          global.open(url, '_blank', 'noopener,noreferrer');
        });
      }

      if (this.elBtnLogsCopyLatest) {
        this.elBtnLogsCopyLatest.addEventListener('click', () => {
          if (!this.telemetry) return;
          const latest = this.telemetry.getLatest();
          if (!latest) {
            this._setLogsStatus('No human matches recorded yet. Play a sortie first.');
            return;
          }
          this._copyTextToClipboard(JSON.stringify(latest, null, 2)).then((ok) => {
            this._setLogsStatus(ok ? `Copied latest match (${latest.id}) JSON to clipboard.` : 'Clipboard copy failed — use DOWNLOAD ALL.');
          });
        });
      }

      if (this.elBtnLogsDownloadAll) {
        this.elBtnLogsDownloadAll.addEventListener('click', () => {
          if (!this.telemetry) return;
          const count = this.telemetry.getCount();
          if (count <= 0) {
            this._setLogsStatus('No human matches recorded yet.');
            return;
          }
          const ok = this.telemetry.downloadAllJson();
          this._setLogsStatus(ok ? `Downloaded ${count} match log(s) as JSON.` : 'Download blocked by browser.');
        });
      }

      if (this.elBtnLogsGithubLatest) {
        this.elBtnLogsGithubLatest.addEventListener('click', () => {
          if (!this.telemetry) return;
          const latest = this.telemetry.getLatest();
          if (!latest) {
            this._setLogsStatus('No human matches recorded yet.');
            return;
          }
          const url = this.telemetry.buildGitHubIssueUrl(latest);
          global.open(url, '_blank', 'noopener,noreferrer');
          this._setLogsStatus('Opened pre-filled GitHub issue draft in a new tab.');
        });
      }

      if (this.elBtnLogsClear) {
        this.elBtnLogsClear.addEventListener('click', () => {
          if (!this.telemetry) return;
          if (!this._logsClearArmed) {
            this._logsClearArmed = true;
            this.elBtnLogsClear.textContent = 'CONFIRM CLEAR';
            this._setLogsStatus('Click CONFIRM CLEAR again to wipe local logs.');
            return;
          }
          this._logsClearArmed = false;
          this.elBtnLogsClear.textContent = 'CLEAR';
          this.telemetry.clearLogs();
          this._setLogsStatus('Cleared all local human match logs.');
          this.syncTelemetryUI();
        });
      }

      if (this.telemetry && typeof this.telemetry.onFolderStateChange === 'function') {
        this.telemetry.onFolderStateChange(() => {
          this.syncTelemetryUI();
        });
      }

      const handleLinkOrReconnect = () => {
        if (!this.telemetry) return;
        const st = this.telemetry.getFolderStatus();
        const op = st.state === 'prompt' ? this.telemetry.reconnectFolder() : this.telemetry.linkFolder();
        Promise.resolve(op).then((res) => {
          if (res && res.ok) {
            const syncMsg =
              res.syncedCount > 0 ? ` Synced ${res.syncedCount} existing match(es).` : '';
            this._setLogsStatus(`Auto-saving matches to "${res.dirName}/".${syncMsg}`);
          } else if (res && res.reason === 'unsupported') {
            this._setLogsStatus('Auto-save folder requires Chrome/Edge on HTTPS or localhost.');
          } else if (res && res.reason !== 'cancelled') {
            this._setLogsStatus(`Could not link folder (${res.reason || 'permission denied'}).`);
          }
          this.syncTelemetryUI();
        });
      };

      if (this.elBtnLogsLinkFolder) {
        this.elBtnLogsLinkFolder.addEventListener('click', handleLinkOrReconnect);
      }
      if (this.elBtnEndFolderAction) {
        this.elBtnEndFolderAction.addEventListener('click', handleLinkOrReconnect);
      }
      if (this.elBtnLogsSyncFolder) {
        this.elBtnLogsSyncFolder.addEventListener('click', () => {
          if (!this.telemetry) return;
          this.telemetry.syncAllToFolder(true).then((res) => {
            if (res && res.ok) {
              this._setLogsStatus(`Synced ${res.written} match file(s) to "${this.telemetry.dirName}/".`);
            } else {
              this._setLogsStatus('Reconnect the folder first to sync.');
            }
            this.syncTelemetryUI();
          });
        });
      }
      if (this.elBtnLogsUnlinkFolder) {
        this.elBtnLogsUnlinkFolder.addEventListener('click', () => {
          if (!this.telemetry) return;
          this.telemetry.unlinkFolder().then(() => {
            this._setLogsStatus('Unlinked auto-save folder (browser logs kept).');
            this.syncTelemetryUI();
          });
        });
      }

      this.syncTelemetryUI();
    },

    syncTelemetryUI() {
      if (!this.telemetry) return;
      const logs = this.telemetry.getLogs();
      const count = logs.length;
      const latest = this.telemetry.getLatest();
      const folder =
        typeof this.telemetry.getFolderStatus === 'function'
          ? this.telemetry.getFolderStatus()
          : { supported: false, state: 'unsupported', dirName: null, lastDiskWrite: null };

      if (this.elTopbarLogsCount) {
        this.elTopbarLogsCount.textContent = String(count);
      }
      if (this.elTopbarLogsDirDot) {
        const showDot = folder.state === 'granted' || folder.state === 'prompt';
        this.elTopbarLogsDirDot.classList.toggle('hidden', !showDot);
        this.elTopbarLogsDirDot.classList.toggle('prompt', folder.state === 'prompt');
        this.elTopbarLogsDirDot.title =
          folder.state === 'granted'
            ? `Auto-saving matches to ${folder.dirName}/`
            : folder.state === 'prompt'
              ? `Click LOGS to reconnect auto-save folder "${folder.dirName}"`
              : '';
      }

      // Sync Auto-Save Folder Bar inside LOGS popover
      if (this.elLogsFolderBadge && this.elLogsFolderLabel && this.elBtnLogsLinkFolder) {
        if (!folder.supported) {
          this.elLogsFolderBadge.textContent = 'BROWSER';
          this.elLogsFolderBadge.className = 'logs-folder-badge off';
          this.elLogsFolderLabel.textContent = 'Folder auto-save requires Chrome/Edge on HTTPS';
          this.elBtnLogsLinkFolder.classList.add('hidden');
          if (this.elBtnLogsSyncFolder) this.elBtnLogsSyncFolder.classList.add('hidden');
          if (this.elBtnLogsUnlinkFolder) this.elBtnLogsUnlinkFolder.classList.add('hidden');
        } else if (folder.state === 'granted') {
          this.elLogsFolderBadge.textContent = 'AUTO-SAVE';
          this.elLogsFolderBadge.className = 'logs-folder-badge on';
          this.elLogsFolderLabel.textContent = `Writing JSON → ${folder.dirName}/`;
          this.elBtnLogsLinkFolder.classList.remove('hidden');
          this.elBtnLogsLinkFolder.textContent = 'CHANGE FOLDER';
          this.elBtnLogsLinkFolder.className = 'btn-secondary logs-act-btn';
          if (this.elBtnLogsSyncFolder) this.elBtnLogsSyncFolder.classList.remove('hidden');
          if (this.elBtnLogsUnlinkFolder) this.elBtnLogsUnlinkFolder.classList.remove('hidden');
        } else if (folder.state === 'prompt') {
          this.elLogsFolderBadge.textContent = 'PAUSED';
          this.elLogsFolderBadge.className = 'logs-folder-badge prompt';
          this.elLogsFolderLabel.textContent = `Click Reconnect to resume → ${folder.dirName}/`;
          this.elBtnLogsLinkFolder.classList.remove('hidden');
          this.elBtnLogsLinkFolder.textContent = `RECONNECT "${folder.dirName}"`;
          this.elBtnLogsLinkFolder.className = 'btn-primary logs-act-btn';
          if (this.elBtnLogsSyncFolder) this.elBtnLogsSyncFolder.classList.add('hidden');
          if (this.elBtnLogsUnlinkFolder) this.elBtnLogsUnlinkFolder.classList.remove('hidden');
        } else {
          this.elLogsFolderBadge.textContent = 'OFF';
          this.elLogsFolderBadge.className = 'logs-folder-badge off';
          this.elLogsFolderLabel.textContent = 'Pick a folder once to auto-save every match to disk';
          this.elBtnLogsLinkFolder.classList.remove('hidden');
          this.elBtnLogsLinkFolder.textContent = 'LINK LOG FOLDER';
          this.elBtnLogsLinkFolder.className = 'btn-primary logs-act-btn';
          if (this.elBtnLogsSyncFolder) this.elBtnLogsSyncFolder.classList.add('hidden');
          if (this.elBtnLogsUnlinkFolder) this.elBtnLogsUnlinkFolder.classList.add('hidden');
        }
      }

      if (this.elEndTelemetryTitle) {
        if (folder.state === 'granted' && folder.dirName) {
          this.elEndTelemetryTitle.textContent = `AUTO-SAVED → ${folder.dirName}/`;
        } else {
          this.elEndTelemetryTitle.textContent = 'MATCH LOGGED LOCALLY';
        }
      }
      if (this.elBtnEndFolderAction) {
        if (folder.supported && folder.state === 'prompt') {
          this.elBtnEndFolderAction.classList.remove('hidden');
          this.elBtnEndFolderAction.textContent = `RECONNECT "${folder.dirName}"`;
        } else if (folder.supported && folder.state === 'unlinked') {
          this.elBtnEndFolderAction.classList.remove('hidden');
          this.elBtnEndFolderAction.textContent = 'LINK LOG FOLDER';
        } else {
          this.elBtnEndFolderAction.classList.add('hidden');
        }
      }
      if (this.elEndTelemetryCount) {
        this.elEndTelemetryCount.textContent = `${count} SAVED`;
      }
      if (this.elEndTelemetryBox) {
        this.elEndTelemetryBox.classList.toggle('hidden', !latest);
      }
      if (this.elEndTelemetryNote && document.activeElement !== this.elEndTelemetryNote) {
        this.elEndTelemetryNote.value = latest && latest.note ? latest.note : '';
      }

      if (!this.elLogsPopList) return;
      this.elLogsPopList.textContent = '';
      if (count === 0) {
        const empty = document.createElement('div');
        empty.className = 'logs-list-row';
        empty.textContent = 'No matches logged yet. Play a Skirmish or Campaign sortie — telemetry records automatically.';
        this.elLogsPopList.appendChild(empty);
        return;
      }

      const recent = logs.slice(-15).reverse();
      for (let i = 0; i < recent.length; i++) {
        const m = recent[i];
        const row = document.createElement('div');
        row.className = 'logs-list-row';

        const top = document.createElement('div');
        top.className = 'logs-row-top';

        const left = document.createElement('div');
        const badge = document.createElement('span');
        const outcome = m.outcome || 'DONE';
        badge.className =
          'logs-badge ' + (outcome === 'VICTORY' ? 'win' : outcome === 'DISENGAGED' ? 'dis' : 'loss');
        badge.textContent = outcome;
        left.appendChild(badge);

        const pInfo = m.player || {};
        const pTag = `${pInfo.shipClass || 'Ship'} (${pInfo.presetId || pInfo.factionId || '?'})`;
        const enemies = Array.isArray(m.enemies) ? m.enemies : [];
        const eTag =
          enemies.length === 1
            ? `${enemies[0].shipClass || 'Enemy'} (${enemies[0].presetId || enemies[0].factionId || '?'})`
            : `${enemies.length} hostiles`;
        const titleSpan = document.createElement('span');
        titleSpan.textContent = ` ${pTag} vs ${eTag}`;
        left.appendChild(titleSpan);

        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'btn-secondary logs-act-btn';
        copyBtn.textContent = 'COPY';
        copyBtn.addEventListener('click', () => {
          this._copyTextToClipboard(JSON.stringify(m, null, 2)).then((ok) => {
            this._setLogsStatus(ok ? `Copied ${m.id} JSON.` : 'Clipboard copy failed.');
          });
        });

        top.appendChild(left);
        top.appendChild(copyBtn);
        row.appendChild(top);

        const meta = document.createElement('div');
        const dist = m.pacing && m.pacing.avgCombatDistM ? `${m.pacing.avgCombatDistM}m avg` : '—';
        const hull = pInfo.endHullPct !== undefined ? `${pInfo.endHullPct}% hull` : '';
        const mode = m.mode === 'campaign' ? 'CAMP' : 'SKIRM';
        meta.textContent = `${mode} · ${m.durationSec || 0}s · ${dist} · ${hull}`;
        row.appendChild(meta);

        if (m.note) {
          const noteEl = document.createElement('div');
          noteEl.className = 'logs-row-note';
          noteEl.textContent = `"${m.note}"`;
          row.appendChild(noteEl);
        }

        this.elLogsPopList.appendChild(row);
      }
    }
  };

  Object.assign(HB.HUDController.prototype, mixinMethods);

  HB.HudTelemetry = {
    methods: mixinMethods
  };
})(window);
