'use strict';

/**
 * BITTER ORBIT — Regression tests for the dependency-free JS scanner
 * (`tools/lib/js_scan.js`) that powers the structural guard's function-length
 * and duplicate-code ratchets. Run standalone (`node tools/test_js_scan.js`)
 * or via `tools/run_tests.js` (Check 2c-i).
 */

const assert = require('assert');
const JsScan = require('./lib/js_scan');

function vals(src) {
  return JsScan.tokenize(src).map((t) => `${t.t}:${t.v}`);
}

function fnKeys(rel, src) {
  return JsScan.scanFile(rel, src).functions.map((f) => `${f.key}@${f.lines}`);
}

function runJsScanTests() {
  let checks = 0;
  const check = (label, fn) => {
    try {
      fn();
    } catch (err) {
      err.message = `[js_scan] ${label}: ${err.message}`;
      throw err;
    }
    checks++;
  };

  check('regex vs division', () => {
    const div = vals('a = b / c / d;');
    assert.ok(div.includes('punc:/'), 'division should tokenize as punctuator');
    assert.ok(!div.some((v) => v.startsWith('regex:')), 'division must not become a regex');
    const re = vals('x = s.replace(/}{/g, "");');
    assert.ok(re.includes('regex:/}{/g'), 'regex literal containing braces must be one token');
    const afterReturn = vals('function f(){ return /a\\/b[/]/.test(x); }');
    assert.ok(afterReturn.includes('regex:/a\\/b[/]/'), 'regex after return (escaped slash + class)');
    const paren = vals('y = (a + b) / 2;');
    assert.ok(!paren.some((v) => v.startsWith('regex:')), '`)` followed by `/` is division');
  });

  check('strings and comments hide braces', () => {
    const src = "const a = '{'; // }\n/* { */ const b = \"}\";";
    const braces = vals(src).filter((v) => v === 'punc:{' || v === 'punc:}');
    assert.strictEqual(braces.length, 0);
  });

  check('nested template literal braces', () => {
    const src = 'function t(o) {\n  return `a${o.map((x) => { return `${x}}`; }).join("")}b`;\n}\n';
    const fns = JsScan.scanFile('t.js', src).functions;
    assert.deepStrictEqual(
      fns.map((f) => [f.key, f.lines]),
      [
        ['t.js::t', 3],
        ['t.js::t>anon#1', 1]
      ]
    );
  });

  check('function forms + IIFE wrapper skip', () => {
    const src = [
      '(function (global) {',
      '  function decl(a) {',
      '    return a;',
      '  }',
      '  const arrow = (x) => {',
      '    return x;',
      '  };',
      '  const obj = {',
      '    method(y) {',
      '      return [1].map(function () {',
      '        return y;',
      '      });',
      '    },',
      '    prop: async (z) => {',
      '      await z;',
      '    }',
      '  };',
      '  class K {',
      '    constructor() {',
      '      if (true) {',
      '        this.k = 1;',
      '      }',
      '    }',
      '    *gen() {',
      '      yield 1;',
      '    }',
      '  }',
      '})(window);',
      ''
    ].join('\n');
    assert.deepStrictEqual(fnKeys('m.js', src), [
      'm.js::decl@3',
      'm.js::arrow@3',
      'm.js::method@5',
      'm.js::method>anon#1@3',
      'm.js::prop@3',
      'm.js::constructor@5',
      'm.js::gen@3'
    ]);
  });

  check('control-flow blocks are not functions', () => {
    const src = 'for (let i = 0; i < 3; i++) {\n  while (x) {\n    x--;\n  }\n}\nswitch (a) {\n  case 1: {\n    b();\n  }\n}\n';
    assert.deepStrictEqual(fnKeys('c.js', src), []);
  });

  check('exact duplicate detection ignores binding names', () => {
    const body = '{\n  const r = a + 1;\n  if (r > 2) {\n    return r;\n  }\n  return 0;\n}\n';
    const a = JsScan.scanFile('a.js', `function alpha(a) ${body}`);
    const b = JsScan.scanFile('b.js', `const beta = {\n  gamma(a) ${body}};\n`);
    const c = JsScan.scanFile('c.js', `function delta(a) ${body.replace('a + 1', 'a + 2')}`);
    const groups = JsScan.findExactDuplicateFunctions([a, b, c], 6);
    assert.strictEqual(groups.length, 1, `expected 1 group, got ${JSON.stringify(groups)}`);
    assert.deepStrictEqual(groups[0].members.map((m) => m.key).sort(), ['a.js::alpha', 'b.js::gamma']);
    assert.strictEqual(JsScan.findExactDuplicateFunctions([a, b], 20).length, 0, 'minLines threshold');
  });

  check('clone coverage measures shared token windows', () => {
    const shared = Array.from({ length: 30 }, (_, i) => `  total += values[${i}] * weight;`).join('\n');
    const a = Object.assign(JsScan.scanFile('a.js', `function a() {\n${shared}\n}\n`), { rel: 'a.js' });
    const b = Object.assign(JsScan.scanFile('b.js', `function b() {\n${shared}\n}\n`), { rel: 'b.js' });
    const u = Object.assign(JsScan.scanFile('u.js', 'function u() {\n  return 1;\n}\n'), { rel: 'u.js' });
    const res = JsScan.measureCloneCoverage([a, b, u], 80);
    const byRel = Object.fromEntries(res.map((r) => [r.rel, r]));
    assert.ok(byRel['a.js'].dupLines >= 30, `a.js dupLines ${byRel['a.js'].dupLines}`);
    assert.ok(byRel['b.js'].dupLines >= 30, `b.js dupLines ${byRel['b.js'].dupLines}`);
    assert.strictEqual(byRel['u.js'].dupLines, 0);
  });

  return `${checks} scanner checks`;
}

module.exports = { runJsScanTests };

if (require.main === module) {
  console.log(runJsScanTests());
}
