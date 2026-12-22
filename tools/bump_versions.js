#!/usr/bin/env node
'use strict';

/**
 * Hullbreaker `?v=` Cache-Buster Automation
 *
 * Updates or verifies `?v=N` query strings on local `<link rel="stylesheet">`
 * and `<script src="...">` tags in `index.html`.
 *
 * Usage:
 *   node tools/bump_versions.js                 # bump modified/untracked assets vs HEAD
 *   node tools/bump_versions.js --since <ref>   # bump assets changed since <ref>
 *   node tools/bump_versions.js js/game/ship.js # bump specific asset path(s)
 *   node tools/bump_versions.js --all           # bump all local CSS/JS tags
 *   node tools/bump_versions.js --dry-run       # preview bumps without writing
 *   node tools/bump_versions.js --check         # fail if modified assets lack a bumped ?v= vs HEAD
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const INDEX_PATH = path.join(ROOT, 'index.html');
const ASSET_TAG_RE = /((?:<link\s+[^>]*href=|<script\s+[^>]*src=)")((?:css|js)\/[^"?#]+)(?:\?v=(\d+))?([^"]*")/gi;

function parseArgs(argv) {
  const opts = {
    all: false,
    dryRun: false,
    check: false,
    since: null,
    paths: []
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--all') {
      opts.all = true;
    } else if (arg === '--dry-run') {
      opts.dryRun = true;
    } else if (arg === '--check') {
      opts.check = true;
    } else if (arg === '--since') {
      opts.since = argv[++i];
      if (!opts.since) {
        throw new Error('--since requires a git ref argument');
      }
    } else if (arg.startsWith('--since=')) {
      opts.since = arg.slice('--since='.length);
    } else if (arg.startsWith('-')) {
      throw new Error(`Unknown flag: ${arg}`);
    } else {
      opts.paths.push(arg.replace(/\\/g, '/').replace(/^\.\//, ''));
    }
  }
  return opts;
}

function runGit(args) {
  return execFileSync('git', args, {
    cwd: ROOT,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe']
  });
}

function parseVersions(html) {
  const map = new Map();
  let m;
  const re = new RegExp(ASSET_TAG_RE.source, 'gi');
  while ((m = re.exec(html)) !== null) {
    const asset = m[2];
    const ver = m[3] !== undefined ? Number(m[3]) : 0;
    map.set(asset, ver);
  }
  return map;
}

function getModifiedAssets(sinceRef) {
  const ref = sinceRef || 'HEAD';
  const changed = new Set();

  const diffOut = runGit(['diff', '--name-only', ref]).trim();
  if (diffOut) {
    for (const line of diffOut.split('\n')) {
      const p = line.trim().replace(/\\/g, '/');
      if (p) changed.add(p);
    }
  }

  const statusOut = runGit(['status', '--porcelain']).trimEnd();
  if (statusOut) {
    for (const line of statusOut.split('\n')) {
      if (line.length < 4) continue;
      const body = line.slice(3).trim();
      const target = body.includes(' -> ') ? body.split(' -> ').pop().trim() : body;
      const p = target.replace(/^"|"$/g, '').replace(/\\/g, '/');
      if (p) changed.add(p);
    }
  }

  return [...changed].filter((p) => /^(css\/.*\.css|js\/.*\.js)$/.test(p)).sort();
}

function checkVersions(html, sinceRef) {
  const ref = sinceRef || 'HEAD';
  const headHtml = runGit(['show', `${ref}:index.html`]);
  const headVers = parseVersions(headHtml);
  const workVers = parseVersions(html);
  const modified = getModifiedAssets(ref).filter((p) => workVers.has(p));

  const unbumped = [];
  for (const asset of modified) {
    // Newly added tags not present in HEAD:index.html are allowed with ?v=1 or higher
    if (!headVers.has(asset)) {
      if (workVers.get(asset) < 1) {
        unbumped.push({ asset, headVer: 0, workVer: workVers.get(asset) });
      }
      continue;
    }
    const hv = headVers.get(asset);
    const wv = workVers.get(asset);
    if (!(wv > hv)) {
      unbumped.push({ asset, headVer: hv, workVer: wv });
    }
  }

  if (unbumped.length > 0) {
    console.error('VERSIONS_STALE: modified assets need a bumped ?v= in index.html:');
    for (const item of unbumped) {
      console.error(`  ${item.asset}: HEAD v=${item.headVer}, working v=${item.workVer}`);
    }
    console.error('Run: npm run bump-versions');
    process.exit(1);
  }
  console.log(`VERSIONS_OK (${modified.length} modified assets checked)`);
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const html = fs.readFileSync(INDEX_PATH, 'utf8');

  if (opts.check) {
    checkVersions(html, opts.since);
    return;
  }

  const allVersions = parseVersions(html);
  let targets;
  if (opts.all) {
    targets = new Set(allVersions.keys());
  } else if (opts.paths.length > 0) {
    targets = new Set(opts.paths.filter((p) => allVersions.has(p)));
    const unknown = opts.paths.filter((p) => !allVersions.has(p));
    if (unknown.length > 0) {
      console.warn(`WARN: skipped path(s) not referenced in index.html: ${unknown.join(', ')}`);
    }
  } else {
    targets = new Set(getModifiedAssets(opts.since).filter((p) => allVersions.has(p)));
  }

  if (targets.size === 0) {
    console.log('No matching assets in index.html to bump.');
    return;
  }

  const changes = [];
  const nextHtml = html.replace(ASSET_TAG_RE, (match, prefix, asset, verStr, suffix) => {
    if (!targets.has(asset)) return match;
    const oldVer = verStr !== undefined ? Number(verStr) : 0;
    const newVer = oldVer + 1;
    changes.push({ asset, oldVer, newVer });
    return `${prefix}${asset}?v=${newVer}${suffix}`;
  });

  if (changes.length === 0) {
    console.log('No asset tags changed.');
    return;
  }

  for (const c of changes) {
    console.log(`${opts.dryRun ? '[dry-run] ' : ''}${c.asset}: v=${c.oldVer} -> v=${c.newVer}`);
  }

  if (!opts.dryRun && nextHtml !== html) {
    fs.writeFileSync(INDEX_PATH, nextHtml, 'utf8');
  }
  console.log(
    `${opts.dryRun ? 'Would bump' : 'Bumped'} ${changes.length} asset tag(s) in index.html.`
  );
}

main();
