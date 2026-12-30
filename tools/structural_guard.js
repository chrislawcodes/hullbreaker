#!/usr/bin/env node
'use strict';

/**
 * BITTER ORBIT — Automated Structural & Anti-Regression Guard
 *
 * Zero external dependencies. Enforces:
 *   1. File-size ratchet       — 3,000-line cap for js/ & css/ (2,000 for tools/),
 *                                with strict no-growth high-water marks for grandfathered files.
 *   2. Function-length ratchet — 300-line cap for JS functions/methods in js/,
 *                                with strict no-growth caps for grandfathered functions.
 *   3. Simulation determinism  — bans raw Math.random() in gameplay simulation modules
 *                                (must use seeded HB.RNG.sim*).
 *   4. Strict-CSP hygiene      — bans eval(), new Function() in js/, and inline on*= in index.html.
 *   5. Handover doc integrity  — keeps AGENTS.md <= 200 lines and verifies all doc file links exist.
 *
 * Usage:
 *   node tools/structural_guard.js                 # run all guards (exit 0 + VERDICT: PASS)
 *   node tools/structural_guard.js --init-ratchet  # generate tools/structural_limits.json
 *   node tools/structural_guard.js --update-ratchet # tighten caps downward as files/functions shrink
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const LIMITS_PATH = path.join(__dirname, 'structural_limits.json');

const DEFAULT_JS_CSS_MAX_LINES = 3000;
const DEFAULT_TOOLS_MAX_LINES = 2000;
const DEFAULT_FUNC_MAX_LINES = 300;
const AGENTS_MD_MAX_LINES = 200;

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

const NON_FUNC_KEYWORDS = new Set([
  'if',
  'for',
  'while',
  'switch',
  'catch',
  'with',
  'else',
  'do',
  'try',
  'finally',
  'return',
  'throw',
  'new',
  'case',
  'class',
  'typeof',
  'delete',
  'void'
]);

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
 * Measure named functions and class methods in a JS file.
 * Ignores outer IIFE wrappers like `(function (global) { ... })` so module wrappers
 * don't get flagged as giant functions.
 */
function measureFunctions(relPath, rawSrc) {
  const clean = stripCommentsAndStrings(rawSrc);
  const lines = clean.split('\n');
  const results = [];

  const fnDeclRe = /^\s*(?:async\s+)?function\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*\([^)]*\)\s*\{/;
  const methodRe = /^\s*(?:static\s+)?(?:async\s+)?(?:get\s+|set\s+)?([A-Za-z_$][A-Za-z0-9_$]*)\s*\([^)]*\)\s*\{/;
  const arrowAssignRe = /^\s*(?:const|let|var)\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*=\s*(?:async\s+)?(?:\([^)]*\)|[A-Za-z_$][A-Za-z0-9_$]*)\s*=>\s*\{/;

  let depth = 0;
  const openFns = [];

  for (let ln = 0; ln < lines.length; ln++) {
    const line = lines[ln];
    const prevDepth = depth;
    let matchedName = null;

    const mFn = line.match(fnDeclRe);
    if (mFn) {
      matchedName = mFn[1];
    } else {
      const mArr = line.match(arrowAssignRe);
      if (mArr) {
        matchedName = mArr[1];
      } else if (prevDepth >= 1 && prevDepth <= 2) {
        // Class method or object method inside module IIFE
        const mMeth = line.match(methodRe);
        if (mMeth && !NON_FUNC_KEYWORDS.has(mMeth[1])) {
          matchedName = mMeth[1];
        }
      }
    }

    let opens = 0;
    let closes = 0;
    for (let k = 0; k < line.length; k++) {
      if (line[k] === '{') opens++;
      else if (line[k] === '}') closes++;
    }

    if (matchedName && opens > closes) {
      openFns.push({
        name: matchedName,
        startLine: ln + 1,
        targetDepth: prevDepth
      });
    }

    depth += opens - closes;

    while (openFns.length > 0 && depth <= openFns[openFns.length - 1].targetDepth) {
      const fin = openFns.pop();
      const span = ln + 1 - fin.startLine + 1;
      results.push({
        key: `${relPath}::${fin.name}`,
        file: relPath,
        name: fin.name,
        startLine: fin.startLine,
        lines: span
      });
    }
  }

  return results;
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

  return { jsFiles, cssFiles, toolFiles, fileMetrics, fnMaxByKey };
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
    functionLineCaps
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

  if (updateRatchet) {
    let tightened = 0;
    const nextFileCaps = {};
    for (const fm of metrics.fileMetrics) {
      if (fm.lines <= fm.defaultCap) {
        if (fileCaps[fm.rel] !== undefined) tightened++;
        continue;
      }
      const prev = fileCaps[fm.rel];
      const cap = prev !== undefined ? Math.min(prev, fm.lines) : fm.lines;
      if (prev !== undefined && cap < prev) tightened++;
      nextFileCaps[fm.rel] = cap;
    }

    const nextFnCaps = {};
    for (const [key, info] of [...metrics.fnMaxByKey.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
      if (info.lines <= DEFAULT_FUNC_MAX_LINES) {
        if (fnCaps[key] !== undefined) tightened++;
        continue;
      }
      const prev = fnCaps[key];
      const cap = prev !== undefined ? Math.min(prev, info.lines) : info.lines;
      if (prev !== undefined && cap < prev) tightened++;
      nextFnCaps[key] = cap;
    }

    limits.fileLineCaps = nextFileCaps;
    limits.functionLineCaps = nextFnCaps;
    fs.writeFileSync(LIMITS_PATH, JSON.stringify(limits, null, 2) + '\n', 'utf8');
    console.log(`Updated ratchet (${tightened} cap(s) tightened).`);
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

  // 2. Function-length ratchet
  for (const [key, info] of metrics.fnMaxByKey.entries()) {
    const cap = fnCaps[key] !== undefined ? fnCaps[key] : DEFAULT_FUNC_MAX_LINES;
    if (info.lines > cap) {
      failures.push(
        `[FuncSize] ${key} (L${info.startLine}): ${info.lines} lines exceeds cap ${cap}`
      );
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

  if (failures.length > 0) {
    console.error(`STRUCTURAL_GUARD_FAIL (${failures.length} violation(s)):`);
    for (const f of failures) {
      console.error(`  - ${f}`);
    }
    console.log('VERDICT: FAIL');
    process.exit(1);
  }

  console.log(
    `STRUCTURAL_GUARD_OK (${metrics.fileMetrics.length} files, ${metrics.fnMaxByKey.size} functions, ${det.checked} sim files deterministic, ${csp.checked} CSP-clean, ${docs.refsChecked} handover refs valid)`
  );
  console.log('VERDICT: PASS');
}

main();
