#!/usr/bin/env node
'use strict';

/**
 * BITTER ORBIT — In-Game Bug Ticket Triage CLI
 *
 * Reads captured `\` (Backslash) bug tickets (`bug_*.json` or exported `bitter_orbit_bugs_*.json`
 * queues) from a linked logs folder or path, sorts by Priority (P1 -> P2 -> P3)
 * and recency, and prints an AI-ready summary with exact screenshot & state paths.
 *
 * Usage:
 *   node tools/triage_bugs.js
 *   node tools/triage_bugs.js playtest_logs/bugs/
 *   node tools/triage_bugs.js --priority P1 --category combat --limit 10
 *   node tools/triage_bugs.js --json
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PRIO_RANK = { P1: 0, P2: 1, P3: 2 };

function parseArgs(argv) {
  const opts = {
    target: null,
    priority: null,
    category: null,
    limit: 25,
    asJson: false
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--json') {
      opts.asJson = true;
    } else if (a === '--priority') {
      opts.priority = String(argv[++i] || '').toUpperCase();
    } else if (a.startsWith('--priority=')) {
      opts.priority = a.slice('--priority='.length).toUpperCase();
    } else if (a === '--category') {
      opts.category = String(argv[++i] || '').toLowerCase();
    } else if (a.startsWith('--category=')) {
      opts.category = a.slice('--category='.length).toLowerCase();
    } else if (a === '--limit') {
      opts.limit = Math.max(1, Number(argv[++i]) || 25);
    } else if (a.startsWith('--limit=')) {
      opts.limit = Math.max(1, Number(a.slice('--limit='.length)) || 25);
    } else if (!a.startsWith('-')) {
      opts.target = a;
    }
  }
  return opts;
}

function findDefaultBugFolders() {
  const candidates = [
    path.join(ROOT, 'logs', 'bugs'),
    path.join(ROOT, 'playtest_logs', 'bugs'),
    path.join(ROOT, 'human_logs', 'bugs'),
    path.join(ROOT, 'logs'),
    path.join(ROOT, 'playtest_logs')
  ];
  return candidates.filter((dir) => fs.existsSync(dir) && fs.statSync(dir).isDirectory());
}

function collectJsonFiles(targetPath) {
  const abs = path.resolve(targetPath);
  if (!fs.existsSync(abs)) return [];
  const st = fs.statSync(abs);
  if (st.isFile()) return [abs];

  const found = [];
  const walk = (dir) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        walk(full);
      } else if (
        ent.isFile() &&
        ent.name.endsWith('.json') &&
        ent.name !== 'bugs_latest.json' &&
        (ent.name.startsWith('bug_') || ent.name.startsWith('bug-') || ent.name.startsWith('bitter_orbit_bugs_'))
      ) {
        found.push(full);
      }
    }
  };
  walk(abs);
  return found.sort();
}

function resolveScreenshotPath(jsonFile, ticket) {
  const dir = path.dirname(jsonFile);
  if (ticket.screenshotFile) {
    const base = path.basename(ticket.screenshotFile);
    const sibling = path.join(dir, base);
    if (fs.existsSync(sibling)) return sibling;
    const relFromParent = path.join(path.dirname(dir), ticket.screenshotFile);
    if (fs.existsSync(relFromParent)) return relFromParent;
  }
  const guessed = jsonFile.replace(/\.json$/i, '.jpg');
  if (fs.existsSync(guessed)) return guessed;
  return null;
}

function loadTicketsFromFiles(files) {
  const seen = new Set();
  const tickets = [];

  for (const f of files) {
    let data;
    try {
      data = JSON.parse(fs.readFileSync(f, 'utf8'));
    } catch (_) {
      continue;
    }

    const batch =
      data && data.schema === 'bitter_orbit_bug_queue_v1' && Array.isArray(data.tickets)
        ? data.tickets
        : data && data.schema === 'bitter_orbit_bug_ticket_v1'
          ? [data]
          : [];

    for (const t of batch) {
      const dedupeKey = `${t.id || ''}|${t.createdAt || ''}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      tickets.push({
        sourceFile: path.relative(ROOT, f),
        screenshotPath: resolveScreenshotPath(f, t) ? path.relative(ROOT, resolveScreenshotPath(f, t)) : null,
        ticket: t
      });
    }
  }
  return tickets;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const searchTargets = opts.target ? [opts.target] : findDefaultBugFolders();
  const files = [];
  const seenFile = new Set();

  for (const tgt of searchTargets) {
    for (const f of collectJsonFiles(tgt)) {
      if (!seenFile.has(f)) {
        seenFile.add(f);
        files.push(f);
      }
    }
  }

  let items = loadTicketsFromFiles(files);
  if (opts.priority) {
    items = items.filter((it) => String(it.ticket.priority || '').toUpperCase() === opts.priority);
  }
  if (opts.category) {
    items = items.filter((it) => String(it.ticket.category || '').toLowerCase() === opts.category);
  }

  items.sort((a, b) => {
    const pa = PRIO_RANK[a.ticket.priority] ?? 9;
    const pb = PRIO_RANK[b.ticket.priority] ?? 9;
    if (pa !== pb) return pa - pb;
    return String(b.ticket.createdAt || '').localeCompare(String(a.ticket.createdAt || ''));
  });

  const shown = items.slice(0, opts.limit);

  if (opts.asJson) {
    console.log(JSON.stringify({ total: items.length, shown: shown.length, items: shown }, null, 2));
    return;
  }

  if (shown.length === 0) {
    console.log('BITTER ORBIT Bug Triage: 0 tickets found.');
    console.log('Tip: Press \\ (Backslash) in-game to capture a bug snapshot, and link playtest_logs/ or logs/ to auto-save into bugs/.');
    return;
  }

  console.log(`BITTER ORBIT Bug Triage — ${shown.length} of ${items.length} ticket(s)\n`);
  for (const it of shown) {
    const t = it.ticket;
    const gs = t.gameState || {};
    const ver = (t.version && t.version.semver) || '?';
    const annCnt = Array.isArray(t.annotations) ? t.annotations.length : 0;
    const errCnt = Array.isArray(t.runtimeErrors) ? t.runtimeErrors.length : 0;
    const seed = gs.simSeed === null || gs.simSeed === undefined ? 'unseeded' : gs.simSeed;
    const playerClass = t.player && t.player.shipClass ? t.player.shipClass : 'none';
    const targetClass = t.target && t.target.shipClass ? t.target.shipClass : 'none';

    console.log(`[${t.priority || 'P?'}][${t.category || 'other'}] ${t.id || 'BUG'} — v${ver} · ${gs.state || '?'} (${gs.mode || 'n/a'} @ ${gs.elapsedSec || 0}s, seed=${seed})`);
    console.log(`  Note:   ${t.note || '(no note)'}`);
    console.log(`  Match:  player=${playerClass} vs target=${targetClass} · annotations=${annCnt} · errors=${errCnt}`);
    console.log(`  Ticket: ${it.sourceFile}${it.screenshotPath ? ` | Image: ${it.screenshotPath}` : ''}`);
    console.log('');
  }
}

main();
