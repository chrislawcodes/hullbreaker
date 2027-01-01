/**
 * BITTER ORBIT — On-screen SYSTEM FAULT banner for uncaught runtime errors.
 *
 * Loaded immediately after `version.js` so it also catches errors thrown while later
 * scripts load. Any uncaught `error` / `unhandledrejection` reveals `#fault-banner`
 * (static markup in index.html) with the first error's message, location and a short
 * stack, plus a running count of follow-up errors. An uncaught error inside the main
 * `requestAnimationFrame` loop stops the game, so the banner is the player-visible
 * signal that the game has frozen instead of a silent stall.
 *
 * No dependencies on other HB modules (they may be the thing that failed to load).
 * Strict-CSP safe: DOM is filled with `textContent`, handlers via addEventListener.
 */
(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  const MAX_DETAIL_CHARS = 900;
  const STACK_LINES = 6;

  const state = {
    count: 0,
    first: null,
    wired: false
  };

  function byId(id) {
    const doc = global.document;
    return doc && typeof doc.getElementById === 'function' ? doc.getElementById(id) : null;
  }

  function trimStack(stack, message) {
    if (!stack) return '';
    const lines = String(stack).split('\n').map((l) => l.trim()).filter(Boolean);
    // Chromium repeats "TypeError: message" as the first stack line (the event message may add "Uncaught ").
    if (lines.length && message && (lines[0].indexOf(message) !== -1 || message.indexOf(lines[0]) !== -1)) {
      lines.shift();
    }
    return lines
      .slice(0, STACK_LINES)
      .map((l) => l.replace(/(?:https?|file):\/\/[^\s)]*?\/(js\/[^\s)?]+)(?:\?v=\d+)?/g, '$1'))
      .join('\n');
  }

  function shortSource(source) {
    if (!source) return '';
    const s = String(source).split('?')[0];
    const jsIdx = s.lastIndexOf('/js/');
    return jsIdx !== -1 ? s.slice(jsIdx + 1) : s.slice(s.lastIndexOf('/') + 1) || s;
  }

  function formatDetail(entry) {
    const loc = entry.source ? `${shortSource(entry.source)}${entry.line ? ':' + entry.line : ''}` : '';
    let text = entry.message;
    if (loc) text += `\n@ ${loc}`;
    if (entry.stack) text += `\n${entry.stack}`;
    return text.length > MAX_DETAIL_CHARS ? text.slice(0, MAX_DETAIL_CHARS) + '…' : text;
  }

  function wireButtons() {
    if (state.wired) return;
    const reload = byId('btn-fault-reload');
    const report = byId('btn-fault-report');
    const dismiss = byId('btn-fault-dismiss');
    if (!reload || !dismiss) return;
    state.wired = true;
    reload.addEventListener('click', () => {
      if (global.location && typeof global.location.reload === 'function') global.location.reload();
    });
    dismiss.addEventListener('click', hide);
    if (report) {
      report.addEventListener('click', () => {
        const bc = HB.instance && HB.instance.bugCapture;
        if (!bc || typeof bc.open !== 'function') return;
        hide();
        try {
          bc.open();
        } catch (err) {
          // Keep the original fault visible if the bug reporter itself is broken.
          show();
          if (global.console) global.console.error('[fault-banner] bug capture failed to open', err);
        }
      });
    }
  }

  function render() {
    const banner = byId('fault-banner');
    if (!banner || !state.first) return false;
    wireButtons();
    const detail = byId('fault-banner-detail');
    if (detail) detail.textContent = formatDetail(state.first);
    const count = byId('fault-banner-count');
    if (count) {
      const extra = state.count - 1;
      count.textContent = extra > 0 ? `+${extra} more` : '';
      count.classList.toggle('hidden', extra <= 0);
    }
    const report = byId('btn-fault-report');
    if (report) {
      const bc = HB.instance && HB.instance.bugCapture;
      report.classList.toggle('hidden', !(bc && typeof bc.open === 'function'));
    }
    return true;
  }

  function show() {
    const banner = byId('fault-banner');
    if (!banner || !render()) return;
    banner.classList.remove('hidden');
  }

  function hide() {
    const banner = byId('fault-banner');
    if (banner) banner.classList.add('hidden');
  }

  /** Record an uncaught fault and reveal the banner (safe to call before the DOM is ready). */
  function report(kind, message, source, line, stack) {
    const msg = String(message || (kind === 'unhandledrejection' ? 'Unhandled promise rejection' : 'Script error'));
    state.count++;
    if (!state.first) {
      state.first = {
        kind,
        message: msg,
        source: source ? String(source) : '',
        line: typeof line === 'number' && line > 0 ? line : 0,
        stack: trimStack(stack, msg)
      };
    }
    const doc = global.document;
    if (doc && doc.readyState === 'loading' && typeof doc.addEventListener === 'function') {
      doc.addEventListener('DOMContentLoaded', show, { once: true });
    } else {
      show();
    }
  }

  if (typeof global.addEventListener === 'function') {
    global.addEventListener('error', (e) => {
      // Resource load failures (img/script 404s) bubble as plain Events without a message; skip them.
      if (!e || (e.message === undefined && !e.error)) return;
      const err = e.error;
      report('error', e.message || (err && err.message), e.filename, e.lineno, err && err.stack);
    });
    global.addEventListener('unhandledrejection', (e) => {
      const reason = e && e.reason;
      const msg = reason && reason.message ? reason.message : String(reason || '');
      report('unhandledrejection', msg, '', 0, reason && reason.stack);
    });
  }

  HB.FaultBanner = {
    report,
    show,
    hide,
    get count() {
      return state.count;
    },
    /** Test hook: forget recorded faults and hide the banner. */
    reset() {
      state.count = 0;
      state.first = null;
      hide();
    }
  };
})(window);
