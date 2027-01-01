#!/usr/bin/env node
'use strict';

/**
 * BITTER ORBIT — Automated Structural & Anti-Regression Guard
 *
 * Zero external dependencies. Enforces:
 *   1. File-size ratchet       — 3,000-line cap for js/ & css/ (2,000 for tools/),
 *                                with strict no-growth high-water marks for grandfathered files.
 *   2. Function-length ratchet — 300-line cap for every brace-bodied JS function in js/
 *                                (declarations, methods, function expressions, arrow callbacks),
 *                                measured by the token-accurate scanner in tools/lib/js_scan.js,
 *                                with strict no-growth caps for grandfathered functions.
 *   3. Simulation determinism  — bans raw Math.random() in gameplay simulation modules
 *                                (must use seeded HB.RNG.sim*).
 *   4. Strict-CSP hygiene      — bans eval(), new Function() in js/, and inline on*= in index.html.
 *   5. Handover doc integrity  — keeps AGENTS.md <= 200 lines and verifies all doc file links exist.
 *   6. Duplicate-code ratchet  — no exact duplicate functions (>= 6 lines) in js/ unless allowlisted,
 *                                and copy-paste clone coverage of logic files may only go down.
 *
 * Usage:
 *   node tools/structural_guard.js                 # run all guards (exit 0 + VERDICT: PASS)
 *   node tools/structural_guard.js --init-ratchet  # generate tools/structural_limits.json
 *   node tools/structural_guard.js --update-ratchet # tighten caps downward as files/functions/clones shrink
 */

const fs = require('fs');
const path = require('path');
const JsScan = require('./lib/js_scan');

const ROOT = path.resolve(__dirname, '..');
const LIMITS_PATH = path.join(__dirname, 'structural_limits.json');

const DEFAULT_JS_CSS_MAX_LINES = 3000;
const DEFAULT_TOOLS_MAX_LINES = 2000;
const DEFAULT_FUNC_MAX_LINES = 300;
const AGENTS_MD_MAX_LINES = 200;
const DUP_EXACT_MIN_LINES = 6;
const DUP_WINDOW_TOKENS = 80;

/** Per-run cache of scanned js/ files (tokens + functions) shared by size & duplicate checks. */
const SCAN_CACHE = new Map();

const DETERMINISM_EXEMPT = new Set([
  'js/game/particles.js',
  'js/game/renderer.js',
  'js/game/hud.js',
  'js/game/hud_blueprint.js',
  'js/game/sim_harness.js'
]);

const HANDOVER_DOCS = [
  'AGENTS.md',
  'CLAUDE.md',
  'docs/routines/pre_flight_new_system.md',
  'docs/routines/finish_change.md'
];

function walkFiles(relDir, exts, out = []) {
  const abs = path.join(ROOT, relDir);
  if (!fs.existsSync(abs)) return out;
  for (const ent of fs.readdirSync(abs, { withFileTypes: true })) {
    const childRel = path.posix.join(relDir, ent.name);
    if (childRel.startsWith('tools/balance/overnight_checkpoints')) continue;
    if (ent.isDirectory()) {
      walkFiles(childRel, exts, out);
    } else if (ent.isFile() && exts.some((ext) => ent.name.endsWith(ext))) {
      out.push(childRel);
    }
  }
  return out.sort();
}

function countLines(text) {
  if (!text) return 0;
  return text.split('\n').length;
}

/**
 * Replace comments and string/template contents with spaces while preserving
 * exact newline positions so line numbers stay 1:1 with the original source.
 */
function stripCommentsAndStrings(src) {
  const out = [];
  const n = src.length;
  let i = 0;
  const tplBraceStack = [];

  while (i < n) {
    const ch = src[i];
    const next = i + 1 < n ? src[i + 1] : '';

    // Single-line comment
    if (ch === '/' && next === '/') {
      out.push(' ', ' ');
      i += 2;
      while (i < n && src[i] !== '\n') {
        out.push(' ');
        i++;
      }
      continue;
    }

    // Block comment
    if (ch === '/' && next === '*') {
      out.push(' ', ' ');
      i += 2;
      while (i < n && !(src[i] === '*' && src[i + 1] === '/')) {
        out.push(src[i] === '\n' ? '\n' : ' ');
        i++;
      }
      if (i + 1 < n) {
        out.push(' ', ' ');
        i += 2;
      }
      continue;
    }

    // Single or double quoted string
    if (ch === "'" || ch === '"') {
      const quote = ch;
      out.push(' ');
      i++;
      while (i < n) {
        if (src[i] === '\\' && i + 1 < n) {
          out.push(' ', src[i + 1] === '\n' ? '\n' : ' ');
          i += 2;
          continue;
        }
        if (src[i] === quote) {
          out.push(' ');
          i++;
          break;
        }
        out.push(src[i] === '\n' ? '\n' : ' ');
        i++;
      }
      continue;
    }

    // Template literal
    if (ch === '`') {
      out.push(' ');
      i++;
      while (i < n) {
        if (src[i] === '\\' && i + 1 < n) {
          out.push(' ', src[i + 1] === '\n' ? '\n' : ' ');
          i += 2;
          continue;
        }
        if (src[i] === '`') {
          out.push(' ');
          i++;
          break;
        }
        if (src[i] === '$' && src[i + 1] === '{') {
          out.push(' ', ' ');
          i += 2;
          tplBraceStack.push(1);
          break;
        }
        out.push(src[i] === '\n' ? '\n' : ' ');
        i++;
      }
      continue;
    }

    // Track closing of template literal interpolation `${...}`
    if (tplBraceStack.length > 0) {
      if (ch === '{') {
        tplBraceStack[tplBraceStack.length - 1]++;
      } else if (ch === '}') {
        tplBraceStack[tplBraceStack.length - 1]--;
        if (tplBraceStack[tplBraceStack.length - 1] === 0) {
          tplBraceStack.pop();
          out.push(' ');
          i++;
          // Resume consuming template literal body until next `${` or `` ` ``
          while (i < n) {
            if (src[i] === '\\' && i + 1 < n) {
              out.push(' ', src[i + 1] === '\n' ? '\n' : ' ');
              i += 2;
              continue;
            }
            if (src[i] === '`') {
              out.push(' ');
              i++;
              break;
            }
            if (src[i] === '$' && src[i + 1] === '{') {
              out.push(' ', ' ');
              i += 2;
              tplBraceStack.push(1);
              break;
            }
            out.push(src[i] === '\n' ? '\n' : ' ');
            i++;
          }
          continue;
        }
      }
    }

    out.push(ch);
    i++;
  }

  return out.join('');
}

/**
 * Measure every brace-bodied function in a JS file (declarations, class/object methods,
 * function expressions and arrow callbacks) using the token-accurate scanner in
 * tools/lib/js_scan.js. Outer module IIFE wrappers are ignored so they don't get flagged
 * as giant functions. Anonymous callbacks are keyed `owner>anon#N` so a long closure can't
 * hide inside a short named wrapper.
 */
function measureFunctions(relPath, rawSrc) {
  const scan = JsScan.scanFile(relPath, rawSrc);
  scan.rel = relPath;
  SCAN_CACHE.set(relPath, scan);
  return scan.functions.map((f) => ({
    key: f.key,
    file: relPath,
    name: f.name,
    startLine: f.startLine,
    lines: f.lines
  }));
}

/**
 * Duplicate-code metrics over js/:
 *  - exact duplicate functions (identical token bodies, >= DUP_EXACT_MIN_LINES lines)
 *  - copy-paste clone coverage of logic files (js/ minus js/data/ tuning tables), i.e. the
 *    share of code lines inside a >= DUP_WINDOW_TOKENS structurally identical token run.
 */
function measureDuplication(jsFiles) {
  const scans = jsFiles.map((rel) => SCAN_CACHE.get(rel)).filter(Boolean);
  const exactGroups = JsScan.findExactDuplicateFunctions(scans, DUP_EXACT_MIN_LINES);
  const logicScans = scans.filter((s) => !s.rel.startsWith('js/data/'));
  const coverage = JsScan.measureCloneCoverage(logicScans, DUP_WINDOW_TOKENS);
  let lines = 0;
  let dupLines = 0;
  for (const c of coverage) {
    lines += c.lines;
    dupLines += c.dupLines;
  }
  const pct = lines > 0 ? Math.round((1000 * dupLines) / lines) / 10 : 0;
  const topFiles = coverage
    .filter((c) => c.dupLines > 0)
    .sort((a, b) => b.dupLines - a.dupLines)
    .slice(0, 8);
  return { exactGroups, logicLines: lines, logicDupLines: dupLines, logicClonePct: pct, topFiles };
}

function exactGroupId(group) {
  return group.members
    .map((m) => m.key)
    .sort()
    .join(' | ');
}

function scanCodebaseMetrics() {
  const jsFiles = walkFiles('js', ['.js']);
  const cssFiles = walkFiles('css', ['.css']);
  const toolFiles = walkFiles('tools', ['.js']);

  const fileMetrics = [];
  for (const rel of [...jsFiles, ...cssFiles]) {
    const raw = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    fileMetrics.push({ rel, lines: countLines(raw), defaultCap: DEFAULT_JS_CSS_MAX_LINES });
  }
  for (const rel of toolFiles) {
    const raw = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    fileMetrics.push({ rel, lines: countLines(raw), defaultCap: DEFAULT_TOOLS_MAX_LINES });
  }

  // Deduplicate keys (if two methods share a name in one file, keep the max line span)
  const fnMaxByKey = new Map();
  for (const rel of jsFiles) {
    const raw = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    const fns = measureFunctions(rel, raw);
    for (const f of fns) {
      const prev = fnMaxByKey.get(f.key);
      if (!prev || f.lines > prev.lines) {
        fnMaxByKey.set(f.key, f);
      }
    }
  }

  const duplication = measureDuplication(jsFiles);

  return { jsFiles, cssFiles, toolFiles, fileMetrics, fnMaxByKey, duplication };
}

function buildRatchetManifest(metrics) {
  const fileLineCaps = {};
  for (const fm of metrics.fileMetrics) {
    if (fm.lines > fm.defaultCap) {
      fileLineCaps[fm.rel] = fm.lines;
    }
  }

  const functionLineCaps = {};
  const longFns = [...metrics.fnMaxByKey.values()]
    .filter((f) => f.lines > DEFAULT_FUNC_MAX_LINES)
    .sort((a, b) => a.key.localeCompare(b.key));
  for (const f of longFns) {
    functionLineCaps[f.key] = f.lines;
  }

  return {
    schema: 'bitter_orbit_structural_limits_v1',
    defaults: {
      jsCssMaxLines: DEFAULT_JS_CSS_MAX_LINES,
      toolsMaxLines: DEFAULT_TOOLS_MAX_LINES,
      functionMaxLines: DEFAULT_FUNC_MAX_LINES,
      agentsMdMaxLines: AGENTS_MD_MAX_LINES
    },
    fileLineCaps,
    functionLineCaps,
    duplicates: {
      exactFunctionMinLines: DUP_EXACT_MIN_LINES,
      cloneWindowTokens: DUP_WINDOW_TOKENS,
      logicClonePctMax: metrics.duplication.logicClonePct,
      exactFunctionAllowlist: metrics.duplication.exactGroups.map(exactGroupId).sort()
    }
  };
}

function checkDeterminism(jsFiles) {
  const violations = [];
  const simFiles = jsFiles.filter((rel) => {
    if (DETERMINISM_EXEMPT.has(rel)) return false;
    return (
      rel === 'js/engine/physics.js' ||
      rel.startsWith('js/game/') ||
      rel.startsWith('js/combat/') ||
      rel.startsWith('js/ai/') ||
      rel.startsWith('js/modes/')
    );
  });

  for (const rel of simFiles) {
    const raw = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    const clean = stripCommentsAndStrings(raw);
    const lines = clean.split('\n');
    for (let i = 0; i < lines.length; i++) {
      if (/\bMath\s*\.\s*random\s*\(/.test(lines[i])) {
        violations.push(`${rel}:${i + 1} uses Math.random() inside simulation code (use HB.RNG.sim*)`);
      }
    }
  }
  return { checked: simFiles.length, violations };
}

function checkStrictCsp(jsFiles) {
  const violations = [];
  for (const rel of jsFiles) {
    const raw = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    const clean = stripCommentsAndStrings(raw);
    const lines = clean.split('\n');
    for (let i = 0; i < lines.length; i++) {
      if (/\beval\s*\(/.test(lines[i])) {
        violations.push(`${rel}:${i + 1} contains eval() (breaks strict CSP)`);
      }
      if (/\bnew\s+Function\s*\(/.test(lines[i])) {
        violations.push(`${rel}:${i + 1} contains new Function() (breaks strict CSP)`);
      }
    }
  }

  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const htmlLines = indexHtml.split('\n');
  for (let i = 0; i < htmlLines.length; i++) {
    const m = htmlLines[i].match(/\s(on(?:click|change|input|submit|keydown|keyup|mousedown|mouseup|load|error))\s*=\s*["']/i);
    if (m) {
      violations.push(`index.html:${i + 1} contains inline ${m[1]}= handler (breaks strict CSP)`);
    }
  }
  return { checked: jsFiles.length + 1, violations };
}

function checkHandoverDocs() {
  const violations = [];
  let refsChecked = 0;

  const agentsPath = path.join(ROOT, 'AGENTS.md');
  if (!fs.existsSync(agentsPath)) {
    violations.push('AGENTS.md is missing');
  } else {
    const agentsLines = countLines(fs.readFileSync(agentsPath, 'utf8'));
    if (agentsLines > AGENTS_MD_MAX_LINES) {
      violations.push(`AGENTS.md is ${agentsLines} lines (max ${AGENTS_MD_MAX_LINES} lines)`);
    }
  }

  const refRe =
    /`((?:docs|js|css|tools)\/[A-Za-z0-9_./-]+\.(?:md|js|py|html|css|json)|(?:AGENTS|CLAUDE|DESIGN|PLAN|WEAPONS_SPEC|WEAPON_VAULT|WEAPON_BALANCE_TESTS|MOBILE_PLAN)\.md|index\.html)`/g;

  for (const rel of HANDOVER_DOCS) {
    const abs = path.join(ROOT, rel);
    if (!fs.existsSync(abs)) {
      violations.push(`Missing handover doc: ${rel}`);
      continue;
    }
    const text = fs.readFileSync(abs, 'utf8');
    for (const m of text.matchAll(refRe)) {
      const target = m[1];
      if (target.includes('*')) continue;
      refsChecked++;
      if (!fs.existsSync(path.join(ROOT, target))) {
        violations.push(`${rel} references missing file: ${target}`);
      }
    }
  }

  return { docsChecked: HANDOVER_DOCS.length, refsChecked, violations };
}

function main() {
  const initRatchet = process.argv.includes('--init-ratchet');
  const updateRatchet = process.argv.includes('--update-ratchet');
  const metrics = scanCodebaseMetrics();

  if (initRatchet) {
    const manifest = buildRatchetManifest(metrics);
    fs.writeFileSync(LIMITS_PATH, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
    console.log(
      `Initialized ${path.relative(ROOT, LIMITS_PATH)} (${Object.keys(manifest.fileLineCaps).length} grandfathered files, ${Object.keys(manifest.functionLineCaps).length} grandfathered functions).`
    );
    console.log('VERDICT: PASS');
    return;
  }

  if (!fs.existsSync(LIMITS_PATH)) {
    console.error(`Missing ${path.relative(ROOT, LIMITS_PATH)} — run: node tools/structural_guard.js --init-ratchet`);
    console.log('VERDICT: FAIL');
    process.exit(1);
  }

  const limits = JSON.parse(fs.readFileSync(LIMITS_PATH, 'utf8'));
  const fileCaps = limits.fileLineCaps || {};
  const fnCaps = limits.functionLineCaps || {};
  const dupLimits = limits.duplicates || {};
  const dup = metrics.duplication;
  const allowlist = new Set(dupLimits.exactFunctionAllowlist || []);

  if (updateRatchet) {
    // Tighten-only: caps move down to current measurements and stale entries are pruned.
    // New violations are NEVER auto-grandfathered here — they must be fixed (or explicitly
    // added to structural_limits.json in a reviewed change).
    let tightened = 0;
    const untracked = [];
    const nextFileCaps = {};
    for (const fm of metrics.fileMetrics) {
      const prev = fileCaps[fm.rel];
      if (fm.lines <= fm.defaultCap) {
        if (prev !== undefined) tightened++;
        continue;
      }
      if (prev === undefined) {
        untracked.push(`${fm.rel} (${fm.lines} lines)`);
        continue;
      }
      const cap = Math.min(prev, fm.lines);
      if (cap < prev) tightened++;
      nextFileCaps[fm.rel] = cap;
    }

    const nextFnCaps = {};
    for (const [key, info] of [...metrics.fnMaxByKey.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
      const prev = fnCaps[key];
      if (info.lines <= DEFAULT_FUNC_MAX_LINES) {
        if (prev !== undefined) tightened++;
        continue;
      }
      if (prev === undefined) {
        untracked.push(`${key} (${info.lines} lines)`);
        continue;
      }
      const cap = Math.min(prev, info.lines);
      if (cap < prev) tightened++;
      nextFnCaps[key] = cap;
    }
    for (const key of Object.keys(fnCaps)) {
      if (!metrics.fnMaxByKey.has(key)) tightened++; // stale key pruned
    }

    const currentGroups = new Set(dup.exactGroups.map(exactGroupId));
    const nextAllow = [...allowlist].filter((id) => currentGroups.has(id)).sort();
    tightened += allowlist.size - nextAllow.length;
    const prevPct = typeof dupLimits.logicClonePctMax === 'number' ? dupLimits.logicClonePctMax : dup.logicClonePct;
    const nextPct = Math.min(prevPct, dup.logicClonePct);
    if (nextPct < prevPct) tightened++;

    limits.fileLineCaps = nextFileCaps;
    limits.functionLineCaps = nextFnCaps;
    limits.duplicates = {
      exactFunctionMinLines: DUP_EXACT_MIN_LINES,
      cloneWindowTokens: DUP_WINDOW_TOKENS,
      logicClonePctMax: nextPct,
      exactFunctionAllowlist: nextAllow
    };
    fs.writeFileSync(LIMITS_PATH, JSON.stringify(limits, null, 2) + '\n', 'utf8');
    console.log(`Updated ratchet (${tightened} cap(s) tightened or pruned).`);
    if (untracked.length) {
      console.log(`NOTE: ${untracked.length} over-cap item(s) are NOT grandfathered (fix them, or add explicitly in a reviewed change):`);
      for (const u of untracked) console.log(`  - ${u}`);
    }
    console.log('VERDICT: PASS');
    return;
  }

  const failures = [];

  // 1. File-size ratchet
  for (const fm of metrics.fileMetrics) {
    const cap = fileCaps[fm.rel] !== undefined ? fileCaps[fm.rel] : fm.defaultCap;
    if (fm.lines > cap) {
      failures.push(
        `[FileSize] ${fm.rel}: ${fm.lines} lines exceeds cap ${cap} (extract into a focused module rather than growing past cap)`
      );
    }
  }

  // 2. Function-length ratchet (+ stale grandfathered keys, so the manifest stays truthful)
  for (const [key, info] of metrics.fnMaxByKey.entries()) {
    const cap = fnCaps[key] !== undefined ? fnCaps[key] : DEFAULT_FUNC_MAX_LINES;
    if (info.lines > cap) {
      failures.push(
        `[FuncSize] ${key} (L${info.startLine}): ${info.lines} lines exceeds cap ${cap}`
      );
    }
  }
  for (const key of Object.keys(fnCaps)) {
    if (!metrics.fnMaxByKey.has(key)) {
      failures.push(`[StaleCap] ${key} no longer exists — run: node tools/structural_guard.js --update-ratchet`);
    }
  }

  // 3. Simulation determinism
  const det = checkDeterminism(metrics.jsFiles);
  for (const v of det.violations) failures.push(`[Determinism] ${v}`);

  // 4. Strict CSP hygiene
  const csp = checkStrictCsp(metrics.jsFiles);
  for (const v of csp.violations) failures.push(`[StrictCSP] ${v}`);

  // 5. Handover doc integrity
  const docs = checkHandoverDocs();
  for (const v of docs.violations) failures.push(`[HandoverDocs] ${v}`);

  // 6. Duplicate-code ratchet
  for (const g of dup.exactGroups) {
    if (allowlist.has(exactGroupId(g))) continue;
    const where = g.members.map((m) => `${m.file}:${m.startLine} ${m.name}`).join('  ==  ');
    failures.push(
      `[DupFunc] ${g.members.length}x identical ${g.lines}-line function: ${where} (extract one shared helper into the owning module)`
    );
  }
  if (typeof dupLimits.logicClonePctMax !== 'number') {
    failures.push(
      `[DupCode] ${path.relative(ROOT, LIMITS_PATH)} has no duplicates.logicClonePctMax (current ${dup.logicClonePct}%) — run: node tools/structural_guard.js --update-ratchet`
    );
  } else if (dup.logicClonePct > dupLimits.logicClonePctMax) {
    const top = dup.topFiles.map((f) => `${f.rel} ${f.dupLines}`).join(', ');
    failures.push(
      `[DupCode] logic copy-paste coverage ${dup.logicClonePct}% exceeds ratchet ${dupLimits.logicClonePctMax}% (${dup.logicDupLines}/${dup.logicLines} lines in >=${DUP_WINDOW_TOKENS}-token clones; top: ${top})`
    );
  }

  if (failures.length > 0) {
    console.error(`STRUCTURAL_GUARD_FAIL (${failures.length} violation(s)):`);
    for (const f of failures) {
      console.error(`  - ${f}`);
    }
    console.log('VERDICT: FAIL');
    process.exit(1);
  }

  console.log(
    `STRUCTURAL_GUARD_OK (${metrics.fileMetrics.length} files, ${metrics.fnMaxByKey.size} functions, ${dup.exactGroups.length} exact dup fns, ${dup.logicClonePct}% logic clones, ${det.checked} sim files deterministic, ${csp.checked} CSP-clean, ${docs.refsChecked} handover refs valid)`
  );
  console.log('VERDICT: PASS');
}

main();
