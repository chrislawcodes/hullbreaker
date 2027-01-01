'use strict';

/**
 * BITTER ORBIT — Dependency-free JavaScript scanner for structural guards.
 *
 * Provides a real lexical tokenizer (comments, strings, nested template
 * literals, regex-vs-division disambiguation) plus token-level function
 * extraction and copy-paste clone measurement, so `tools/structural_guard.js`
 * can measure every function form (declarations, methods, function
 * expressions, brace-bodied arrow callbacks) without any npm dependency.
 *
 * Parity with a full ESTree parser (espree) is verified by
 * `node tools/lib/js_scan.js --parity <espree-path>` during development.
 */

const KEYWORDS = new Set([
  'break', 'case', 'catch', 'class', 'const', 'continue', 'debugger', 'default', 'delete', 'do',
  'else', 'export', 'extends', 'finally', 'for', 'function', 'if', 'import', 'in', 'instanceof',
  'new', 'return', 'super', 'switch', 'this', 'throw', 'try', 'typeof', 'var', 'void', 'while',
  'with', 'yield', 'let', 'static', 'async', 'await', 'of', 'null', 'true', 'false'
]);

/** Keywords after which a `/` starts a regex literal rather than a division. */
const REGEX_AFTER_NAME = new Set([
  'return', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete', 'void', 'throw', 'case', 'do',
  'else', 'yield', 'await'
]);

/** Names that can precede `(...) {` without that brace being a function body. */
const NON_FUNC_HEADS = new Set(['if', 'for', 'while', 'switch', 'catch', 'with']);

const PUNCTUATORS = [
  '>>>=', '...', '===', '!==', '**=', '<<=', '>>=', '>>>', '&&=', '||=', '??=',
  '=>', '==', '!=', '<=', '>=', '&&', '||', '??', '?.', '++', '--', '+=', '-=', '*=', '/=',
  '%=', '&=', '|=', '^=', '**', '<<', '>>'
];

function isIdentStart(c) {
  return (c >= 97 && c <= 122) || (c >= 65 && c <= 90) || c === 36 || c === 95 || c > 127;
}

function isIdentPart(c) {
  return isIdentStart(c) || (c >= 48 && c <= 57);
}

function isDigit(c) {
  return c >= 48 && c <= 57;
}

/**
 * Tokenize JavaScript source.
 * Token shape: { t: 'name'|'num'|'str'|'tpl'|'regex'|'punc', v: string, line: number }
 * Template literals emit one `tpl` token per literal chunk; `${ ... }` expressions
 * are tokenized normally (their delimiters are not emitted), so braces stay balanced.
 */
function tokenize(src) {
  const tokens = [];
  const n = src.length;
  let i = 0;
  let line = 1;
  const tplDepth = []; // brace depth inside each open `${` interpolation

  function prevSignificant() {
    return tokens.length ? tokens[tokens.length - 1] : null;
  }

  function regexAllowed() {
    const p = prevSignificant();
    if (!p) return true;
    if (p.t === 'num' || p.t === 'str' || p.t === 'tpl' || p.t === 'regex') return false;
    if (p.t === 'name') return REGEX_AFTER_NAME.has(p.v);
    return !(p.v === ')' || p.v === ']' || p.v === '}' || p.v === '++' || p.v === '--');
  }

  /** Scan a template chunk starting just after '`' or the closing '}' of `${`. */
  function scanTemplateChunk(startLine) {
    const s = i;
    while (i < n) {
      const c = src.charCodeAt(i);
      if (c === 92) { // backslash
        if (src.charCodeAt(i + 1) === 10) line++;
        i += 2;
        continue;
      }
      if (c === 96) { // closing backtick
        tokens.push({ t: 'tpl', v: src.slice(s, i), line: startLine });
        i++;
        return;
      }
      if (c === 36 && src.charCodeAt(i + 1) === 123) { // ${
        tokens.push({ t: 'tpl', v: src.slice(s, i), line: startLine });
        i += 2;
        tplDepth.push(0);
        return;
      }
      if (c === 10) line++;
      i++;
    }
    tokens.push({ t: 'tpl', v: src.slice(s, i), line: startLine });
  }

  while (i < n) {
    const c = src.charCodeAt(i);

    // Whitespace
    if (c === 10) { line++; i++; continue; }
    if (c === 32 || c === 9 || c === 13 || c === 0xfeff || c === 0xa0 || c === 0x2028 || c === 0x2029 || c === 11 || c === 12) {
      i++;
      continue;
    }

    // Comments
    if (c === 47 && src.charCodeAt(i + 1) === 47) {
      while (i < n && src.charCodeAt(i) !== 10) i++;
      continue;
    }
    if (c === 47 && src.charCodeAt(i + 1) === 42) {
      i += 2;
      while (i < n && !(src.charCodeAt(i) === 42 && src.charCodeAt(i + 1) === 47)) {
        if (src.charCodeAt(i) === 10) line++;
        i++;
      }
      i += 2;
      continue;
    }
    // Hashbang
    if (i === 0 && c === 35 && src.charCodeAt(1) === 33) {
      while (i < n && src.charCodeAt(i) !== 10) i++;
      continue;
    }

    // Identifiers / keywords / #private names
    if (isIdentStart(c) || (c === 35 && isIdentStart(src.charCodeAt(i + 1)))) {
      const s = i;
      i++;
      while (i < n && isIdentPart(src.charCodeAt(i))) i++;
      tokens.push({ t: 'name', v: src.slice(s, i), line });
      continue;
    }

    // Numbers (incl. .5, 1e-5, 0xff, 1_000, 10n)
    if (isDigit(c) || (c === 46 && isDigit(src.charCodeAt(i + 1)))) {
      const s = i;
      i++;
      while (i < n) {
        const d = src.charCodeAt(i);
        if (isIdentPart(d) || d === 46) {
          if ((d === 101 || d === 69) && (src.charCodeAt(i + 1) === 43 || src.charCodeAt(i + 1) === 45) &&
              !/^0[xX]/.test(src.slice(s, i))) {
            i += 2;
            continue;
          }
          i++;
          continue;
        }
        break;
      }
      tokens.push({ t: 'num', v: src.slice(s, i), line });
      continue;
    }

    // Strings
    if (c === 39 || c === 34) {
      const s = i;
      const startLine = line;
      i++;
      while (i < n) {
        const d = src.charCodeAt(i);
        if (d === 92) {
          if (src.charCodeAt(i + 1) === 10) line++;
          i += 2;
          continue;
        }
        i++;
        if (d === c) break;
        if (d === 10) { line++; break; } // unterminated — recover at newline
      }
      tokens.push({ t: 'str', v: src.slice(s, i), line: startLine });
      continue;
    }

    // Template literal start
    if (c === 96) {
      const startLine = line;
      i++;
      scanTemplateChunk(startLine);
      continue;
    }

    // Braces (with template interpolation tracking)
    if (c === 123) {
      if (tplDepth.length) tplDepth[tplDepth.length - 1]++;
      tokens.push({ t: 'punc', v: '{', line });
      i++;
      continue;
    }
    if (c === 125) {
      if (tplDepth.length) {
        if (tplDepth[tplDepth.length - 1] === 0) {
          tplDepth.pop();
          i++;
          scanTemplateChunk(line);
          continue;
        }
        tplDepth[tplDepth.length - 1]--;
      }
      tokens.push({ t: 'punc', v: '}', line });
      i++;
      continue;
    }

    // Regex literal
    if (c === 47 && regexAllowed()) {
      const s = i;
      i++;
      let inClass = false;
      while (i < n) {
        const d = src.charCodeAt(i);
        if (d === 92) { i += 2; continue; }
        if (d === 10) break;
        if (inClass) {
          if (d === 93) inClass = false;
        } else if (d === 91) {
          inClass = true;
        } else if (d === 47) {
          i++;
          break;
        }
        i++;
      }
      while (i < n && isIdentPart(src.charCodeAt(i))) i++; // flags
      tokens.push({ t: 'regex', v: src.slice(s, i), line });
      continue;
    }

    // Punctuators (longest match)
    let matched = null;
    for (let k = 0; k < PUNCTUATORS.length; k++) {
      const p = PUNCTUATORS[k];
      if (src.startsWith(p, i)) {
        if (p === '?.' && isDigit(src.charCodeAt(i + 2))) continue; // `a?.5:b` is a ternary
        matched = p;
        break;
      }
    }
    if (!matched) matched = src[i];
    tokens.push({ t: 'punc', v: matched, line });
    i += matched.length;
  }
  return tokens;
}

/** Compute matching bracket index for every (), [], {} token. */
function matchBrackets(tokens) {
  const match = new Int32Array(tokens.length).fill(-1);
  const stack = [];
  for (let i = 0; i < tokens.length; i++) {
    const tk = tokens[i];
    if (tk.t !== 'punc') continue;
    const v = tk.v;
    if (v === '(' || v === '[' || v === '{') {
      stack.push(i);
    } else if (v === ')' || v === ']' || v === '}') {
      const j = stack.pop();
      if (j !== undefined) {
        match[i] = j;
        match[j] = i;
      }
    }
  }
  return match;
}

/** Resolve the binding name for a function expression/arrow whose head starts at token h. */
function bindingName(tokens, h) {
  const before = tokens[h - 1];
  if (!before || before.t !== 'punc') return null;
  if (before.v === '=' || before.v === ':') {
    const nameTok = tokens[h - 2];
    if (!nameTok) return null;
    if (nameTok.t === 'name') return nameTok.v;
    if (nameTok.t === 'str') return nameTok.v.slice(1, -1);
    if (nameTok.v === ']') return '[computed]';
  }
  return null;
}

/**
 * Extract every brace-bodied function from a token stream.
 * Returns [{ name, anonymous, startLine, endLine, lines, startTok, bodyOpen, bodyClose, parent }]
 */
function extractFunctions(tokens, match) {
  const fns = [];
  for (let i = 0; i < tokens.length; i++) {
    const tk = tokens[i];
    if (tk.t !== 'punc' || tk.v !== '{' || match[i] < 0) continue;
    const prev = tokens[i - 1];
    if (!prev) continue;

    let head = -1;
    let name = null;

    if (prev.v === '=>' && prev.t === 'punc') {
      const p = tokens[i - 2];
      if (!p) continue;
      head = p.v === ')' && p.t === 'punc' ? match[i - 2] : i - 2;
      if (head < 0) continue;
      if (tokens[head - 1] && tokens[head - 1].t === 'name' && tokens[head - 1].v === 'async') head--;
      name = bindingName(tokens, head);
    } else if (prev.v === ')' && prev.t === 'punc') {
      const open = match[i - 1];
      if (open < 0) continue;
      const q = tokens[open - 1];
      if (!q) continue;
      if (q.t === 'name' && q.v === 'function') {
        head = open - 1;
        if (tokens[head - 1] && tokens[head - 1].v === 'async') head--;
        name = bindingName(tokens, head);
      } else if (q.t === 'punc' && q.v === '*' && tokens[open - 2] && tokens[open - 2].v === 'function') {
        head = open - 2;
        name = bindingName(tokens, head);
      } else if (q.t === 'name' && !NON_FUNC_HEADS.has(q.v)) {
        const qq = tokens[open - 2];
        if (qq && qq.t === 'name' && qq.v === 'function') {
          head = open - 2; // named function declaration/expression
        } else if (qq && qq.t === 'punc' && qq.v === '*' && tokens[open - 3] && tokens[open - 3].v === 'function') {
          head = open - 3;
        } else {
          head = open - 1; // method shorthand / class method
        }
        if (tokens[head - 1] && tokens[head - 1].v === 'async') head--;
        name = q.v;
      } else if (q.t === 'punc' && q.v === ']') {
        head = match[open - 1] >= 0 ? match[open - 1] : open - 1;
        name = '[computed]';
      } else {
        continue;
      }
    } else {
      continue;
    }

    const close = match[i];
    const startLine = tokens[head].line;
    const endLine = tokens[close].line;
    fns.push({
      name: name || '<anon>',
      anonymous: !name,
      startLine,
      endLine,
      lines: endLine - startLine + 1,
      startTok: head,
      bodyOpen: i,
      bodyClose: close,
      parent: -1
    });
  }

  // Parent links (functions are discovered in body-open order; ranges nest)
  const stack = [];
  for (let k = 0; k < fns.length; k++) {
    const f = fns[k];
    while (stack.length && fns[stack[stack.length - 1]].bodyClose < f.bodyOpen) stack.pop();
    f.parent = stack.length ? stack[stack.length - 1] : -1;
    stack.push(k);
  }
  return fns;
}

/**
 * Scan one file: tokens + functions with stable ratchet keys.
 * Outer module IIFE wrappers (anonymous, top-level, spanning >60% of the file) are dropped.
 * Anonymous callbacks get keys like `parentName>anon#2` (ordinal within nearest named ancestor).
 */
function scanFile(relPath, src) {
  const tokens = tokenize(src);
  const match = matchBrackets(tokens);
  const all = extractFunctions(tokens, match);
  const totalLines = src.split('\n').length;

  // Module wrappers: anonymous functions spanning >60% of the file whose ancestors are
  // themselves wrappers (outer `(function (global) {...})(window)` and nested module-pattern
  // `const X = (function () {...})()` namespaces).
  const dropped = new Set();
  for (let k = 0; k < all.length; k++) {
    const f = all[k];
    const parentIsWrapper = f.parent === -1 || dropped.has(f.parent);
    if (f.anonymous && parentIsWrapper && f.lines > totalLines * 0.6) dropped.add(k);
  }

  const anonCounters = new Map();
  const functions = [];
  for (let k = 0; k < all.length; k++) {
    if (dropped.has(k)) continue;
    const f = all[k];
    let owner = f.parent;
    while (owner !== -1 && (dropped.has(owner) || all[owner].anonymous)) owner = all[owner].parent;
    let key;
    if (f.anonymous) {
      const ownerName = owner === -1 ? '<module>' : all[owner].name;
      const counterKey = `${owner}`;
      const ord = (anonCounters.get(counterKey) || 0) + 1;
      anonCounters.set(counterKey, ord);
      key = `${relPath}::${ownerName}>anon#${ord}`;
    } else {
      key = `${relPath}::${f.name}`;
    }
    functions.push({
      key,
      file: relPath,
      name: f.name,
      anonymous: f.anonymous,
      startLine: f.startLine,
      endLine: f.endLine,
      lines: f.lines,
      startTok: f.startTok,
      endTok: f.bodyClose
    });
  }
  return { tokens, functions, totalLines };
}

/** Normalized token for structural clone detection: identifiers → I, literals → L. */
function normToken(tk) {
  if (tk.t === 'name') return KEYWORDS.has(tk.v) ? tk.v : 'I';
  if (tk.t === 'punc') return tk.v;
  return 'L';
}

/**
 * Measure copy-paste clone coverage across files using a rolling hash over
 * `windowTokens` consecutive normalized tokens (jscpd-style).
 * Returns per-file { rel, lines, dupLines } where lines = lines containing code tokens.
 */
function measureCloneCoverage(fileScans, windowTokens = 80) {
  const P1 = 67108859;
  const P2 = 67108837;
  const B = 1031;
  const vocab = new Map();
  let powW1 = 1;
  let powW2 = 1;
  for (let k = 0; k < windowTokens - 1; k++) {
    powW1 = (powW1 * B) % P1;
    powW2 = (powW2 * B) % P2;
  }

  const perFileHashes = [];
  const counts = new Map();
  for (const fsn of fileScans) {
    const toks = fsn.tokens;
    const ids = new Int32Array(toks.length);
    for (let k = 0; k < toks.length; k++) {
      const v = normToken(toks[k]);
      let id = vocab.get(v);
      if (id === undefined) {
        id = vocab.size + 1;
        vocab.set(v, id);
      }
      ids[k] = id;
    }
    const nWin = Math.max(0, toks.length - windowTokens + 1);
    const hashes = new Float64Array(nWin);
    let h1 = 0;
    let h2 = 0;
    for (let k = 0; k < toks.length; k++) {
      if (k >= windowTokens) {
        const out = ids[k - windowTokens];
        h1 = (h1 - ((out * powW1) % P1) + P1) % P1;
        h2 = (h2 - ((out * powW2) % P2) + P2) % P2;
      }
      h1 = (h1 * B + ids[k]) % P1;
      h2 = (h2 * B + ids[k]) % P2;
      if (k >= windowTokens - 1) {
        const key = h1 * 67108864 + h2;
        hashes[k - windowTokens + 1] = key;
        counts.set(key, (counts.get(key) || 0) + 1);
      }
    }
    perFileHashes.push(hashes);
  }

  const results = [];
  for (let f = 0; f < fileScans.length; f++) {
    const toks = fileScans[f].tokens;
    const hashes = perFileHashes[f];
    const dupTok = new Uint8Array(toks.length);
    for (let w = 0; w < hashes.length; w++) {
      if (counts.get(hashes[w]) > 1) {
        for (let k = w; k < w + windowTokens; k++) dupTok[k] = 1;
      }
    }
    const codeLines = new Set();
    const dupLines = new Set();
    for (let k = 0; k < toks.length; k++) {
      codeLines.add(toks[k].line);
      if (dupTok[k]) dupLines.add(toks[k].line);
    }
    results.push({ rel: fileScans[f].rel, lines: codeLines.size, dupLines: dupLines.size });
  }
  return results;
}

/**
 * Find exact duplicate function bodies (identical token values) of at least `minLines`.
 * Returns groups sorted by size: [{ lines, members: [{ key, file, name, startLine }] }]
 */
function findExactDuplicateFunctions(fileScans, minLines = 6) {
  const groups = new Map();
  for (const fsn of fileScans) {
    for (const fn of fsn.functions) {
      if (fn.lines < minLines) continue;
      // Signature = parameter list through closing brace, so the binding name, `function`,
      // `async` and method-name tokens never affect matching (`function a(){X}` == `b(){X}`).
      // Bare single-param arrows (`x => {`) have no `(` and start at the param itself.
      let sigStart = fn.startTok;
      for (let k = fn.startTok; k < fn.endTok; k++) {
        const tk = fsn.tokens[k];
        if (tk.t === 'punc' && (tk.v === '(' || tk.v === '=>' || tk.v === '{')) {
          if (tk.v === '(') sigStart = k;
          break;
        }
      }
      const parts = [];
      for (let k = sigStart; k <= fn.endTok; k++) parts.push(fsn.tokens[k].v);
      const sig = parts.join('\u0001');
      if (!groups.has(sig)) groups.set(sig, []);
      groups.get(sig).push({ key: fn.key, file: fn.file, name: fn.name, startLine: fn.startLine, lines: fn.lines });
    }
  }
  const out = [];
  for (const members of groups.values()) {
    if (members.length < 2) continue;
    // Drop nested duplicates (identical parent/child pairs can't occur; same fn can't repeat)
    out.push({ lines: members[0].lines, members });
  }
  out.sort((a, b) => b.lines * b.members.length - a.lines * a.members.length);
  return out;
}

module.exports = {
  tokenize,
  matchBrackets,
  extractFunctions,
  scanFile,
  measureCloneCoverage,
  findExactDuplicateFunctions,
  KEYWORDS
};

// ---------------------------------------------------------------------------
// Dev-only parity check against a full ESTree parser:
//   node tools/lib/js_scan.js --parity /path/to/espree
// ---------------------------------------------------------------------------
if (require.main === module && process.argv.includes('--parity')) {
  const fs = require('fs');
  const path = require('path');
  const espreePath = process.argv[process.argv.indexOf('--parity') + 1];
  const espree = require(espreePath);
  const root = path.resolve(__dirname, '..', '..');
  const files = [];
  (function walk(dir) {
    for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
      const rel = path.posix.join(dir, e.name);
      if (e.isDirectory()) walk(rel);
      else if (e.name.endsWith('.js')) files.push(rel);
    }
  })('js');
  (function walk(dir) {
    for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
      const rel = path.posix.join(dir, e.name);
      if (rel.startsWith('tools/balance/overnight_checkpoints')) continue;
      if (e.isDirectory()) walk(rel);
      else if (e.name.endsWith('.js')) files.push(rel);
    }
  })('tools');

  let tokMismatch = 0;
  let fnTotal = 0;
  let fnMatched = 0;
  const misses = [];
  for (const rel of files) {
    const src = fs.readFileSync(path.join(root, rel), 'utf8');
    let ast;
    try {
      ast = espree.parse(src, { ecmaVersion: 2023, sourceType: 'script', loc: true, tokens: true, allowReturnOutsideFunction: true });
    } catch (_e) {
      ast = espree.parse(src, { ecmaVersion: 2023, sourceType: 'module', loc: true, tokens: true });
    }
    const ours = tokenize(src);
    // Templates are chunked differently by design (espree folds `${`/`}` into Template tokens),
    // so compare the exact value sequence of every non-template token.
    const a = ours.filter((t) => t.t !== 'tpl');
    const b = ast.tokens.filter((t) => t.type !== 'Template');
    let firstDiff = -1;
    const len = Math.max(a.length, b.length);
    for (let k = 0; k < len; k++) {
      if (!a[k] || !b[k] || a[k].v !== b[k].value || a[k].line !== b[k].loc.start.line) {
        firstDiff = k;
        break;
      }
    }
    if (firstDiff >= 0) {
      tokMismatch++;
      if (tokMismatch <= 5) {
        const at = b[firstDiff] || a[firstDiff];
        const ln = at ? (at.loc ? at.loc.start.line : at.line) : '?';
        console.log(`TOKEN MISMATCH ${rel}:${ln} ours=${a[firstDiff] && a[firstDiff].v} espree=${b[firstDiff] && b[firstDiff].value}`);
      }
    }
    // Brace-bodied function extents
    const scan = scanFile(rel, src);
    const ourSet = new Set(scan.functions.map((f) => `${f.startLine}-${f.endLine}`));
    const walkAst = (node, parent) => {
      if (!node || typeof node.type !== 'string') return;
      if ((node.type === 'FunctionDeclaration' || node.type === 'FunctionExpression' || node.type === 'ArrowFunctionExpression') &&
          node.body && node.body.type === 'BlockStatement') {
        const isWrapper = parent && parent.type === 'CallExpression' && !node.id &&
          (node.loc.end.line - node.loc.start.line + 1) > scan.totalLines * 0.6;
        if (!isWrapper) {
          fnTotal++;
          let start = node.loc.start.line;
          if (parent && (parent.type === 'MethodDefinition' || (parent.type === 'Property' && (parent.method || parent.kind !== 'init')))) {
            start = parent.key.loc.start.line;
          }
          const k = `${start}-${node.loc.end.line}`;
          if (ourSet.has(k) || ourSet.has(`${node.loc.start.line}-${node.loc.end.line}`)) fnMatched++;
          else misses.push(`${rel}:${start}-${node.loc.end.line}`);
        }
      }
      for (const key of Object.keys(node)) {
        if (key === 'loc' || key === 'range') continue;
        const v = node[key];
        if (Array.isArray(v)) v.forEach((c) => c && typeof c.type === 'string' && walkAst(c, node));
        else if (v && typeof v.type === 'string') walkAst(v, node);
      }
    };
    walkAst(ast, null);
  }
  console.log(`PARITY files=${files.length} tokenStreamMismatches=${tokMismatch} braceFunctions espree=${fnTotal} matched=${fnMatched} (${((100 * fnMatched) / fnTotal).toFixed(2)}%)`);
  misses.slice(0, 20).forEach((m) => console.log('  MISS ' + m));
}
