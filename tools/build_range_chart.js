#!/usr/bin/env node
'use strict';

/**
 * BITTER ORBIT — Standalone Weapon Range Chart Builder
 *
 * Builds a single self-contained HTML visualizer driven 100% by the live game
 * data modules (`js/data/weapons.js`, `js/data/ships.js`, `js/data/version.js`,
 * `js/render/render_tactical.js`, `js/ui/range_finder.js`) and real OVA ship
 * preview sprites from `assets/sprites/`.
 *
 * Zero hardcoded weapon/ship stats and zero eval()/new Function() — 100% strict-CSP safe.
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { makeMockEl } = require('./lib/headless');

const ROOT = path.resolve(__dirname, '..');
const OUT_FILE = process.argv[2] || path.join(ROOT, 'weapon_range_chart.html');

const PREVIEW_SPRITE_KEYS = [
  'fighter_ally_0',
  'fighter_concord_0',
  'bomber_ally',
  'bomber_concord',
  'corvette_ally',
  'corvette_concord',
  'frigate_ally',
  'frigate_concord',
  'cruiser_ally',
  'cruiser_concord'
];

const MODULES = [
  'js/data/version.js',
  'js/engine/math.js',
  'js/data/palette.js',
  'js/engine/draw.js',
  'js/data/weapons.js',
  'js/data/ships.js',
  'js/data/sprites.js',
  'js/render/render_tactical.js',
  'js/ui/range_finder.js'
];

function extractRangeFinderSection(indexHtml) {
  const startToken = '<section id="overlay-range-finder"';
  const startIdx = indexHtml.indexOf(startToken);
  if (startIdx === -1) {
    throw new Error('Could not locate #overlay-range-finder section in index.html');
  }
  const endIdx = indexHtml.indexOf('</section>', startIdx);
  if (endIdx === -1) {
    throw new Error('Could not locate closing </section> for #overlay-range-finder');
  }
  let section = indexHtml.slice(startIdx, endIdx + '</section>'.length);
  section = section.replace('class="rf-overlay hidden"', 'class="rf-overlay rf-standalone"');
  return section;
}

function buildInlineSpriteMap() {
  const spriteDir = path.join(ROOT, 'assets', 'sprites');
  const map = {};
  for (let i = 0; i < PREVIEW_SPRITE_KEYS.length; i++) {
    const key = PREVIEW_SPRITE_KEYS[i];
    const filePath = path.join(spriteDir, `${key}.png`);
    if (!fs.existsSync(filePath)) continue;
    const b64 = fs.readFileSync(filePath).toString('base64');
    map[key] = `data:image/png;base64,${b64}`;
  }
  return map;
}

function buildRangeChartHtml() {
  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const baseCss = fs.readFileSync(path.join(ROOT, 'css', 'base_hud.css'), 'utf8');
  const rfCss = fs.readFileSync(path.join(ROOT, 'css', 'range_finder.css'), 'utf8');
  const sectionHtml = extractRangeFinderSection(indexHtml);
  const inlineSprites = buildInlineSpriteMap();

  const standaloneCss = `
    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      min-height: 100vh;
      background: #040812;
      color: var(--text-primary, #edf2f9);
      overflow-y: auto;
    }
    .rf-overlay.rf-standalone {
      position: relative;
      inset: auto;
      display: flex;
      min-height: 100vh;
      padding: 14px;
      background: radial-gradient(circle at 30% 18%, rgba(20, 38, 70, 0.42) 0%, #040812 68%);
    }
    .rf-overlay.rf-standalone .rf-shell {
      max-height: none;
      margin: 0 auto;
    }
    .rf-overlay.rf-standalone #rf-btn-close {
      display: none;
    }
  `;

  const scriptBlocks = [];
  scriptBlocks.push(
    `<script data-module="standalone-bootstrap">\n` +
      `(function (g) {\n` +
      `  var HB = (g.Hullbreaker = g.Hullbreaker || {});\n` +
      `  HB.Renderer = HB.Renderer || function () {};\n` +
      `  HB.INLINE_SPRITES_ONLY = true;\n` +
      `  HB.INLINE_SPRITE_URLS = ${JSON.stringify(inlineSprites)};\n` +
      `})(window);\n` +
      `</script>`
  );

  for (let i = 0; i < MODULES.length; i++) {
    const relPath = MODULES[i];
    const absPath = path.join(ROOT, relPath);
    const code = fs.readFileSync(absPath, 'utf8').replace(/<\/script>/gi, '<\\/script>');
    scriptBlocks.push(`<script data-module="${relPath}">\n${code}\n</script>`);
  }

  scriptBlocks.push(
    `<script data-module="standalone-launch">\n` +
      `(function (g) {\n` +
      `  'use strict';\n` +
      `  function boot() {\n` +
      `    var HB = g.Hullbreaker;\n` +
      `    if (!HB || !HB.RangeFinder) return;\n` +
      `    if (HB.Sprites && typeof HB.Sprites.preload === 'function') {\n` +
      `      HB.Sprites.preload();\n` +
      `    }\n` +
      `    var rf = new HB.RangeFinder(null);\n` +
      `    rf.open({ leftId: 'frigate_mk1', rightId: 'frigate_mk1' });\n` +
      `    g.__bitterOrbitRangeFinder = rf;\n` +
      `  }\n` +
      `  if (document.readyState === 'loading') {\n` +
      `    document.addEventListener('DOMContentLoaded', boot);\n` +
      `  } else {\n` +
      `    boot();\n` +
      `  }\n` +
      `})(window);\n` +
      `</script>`
  );

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>BITTER ORBIT — Live Weapon Range &amp; Ship Scale Chart</title>
  <style data-sheet="css/base_hud.css">
${baseCss}
  </style>
  <style data-sheet="css/range_finder.css">
${rfCss}
  </style>
  <style data-sheet="standalone-overrides">
${standaloneCss}
  </style>
</head>
<body>
  ${sectionHtml}
  ${scriptBlocks.join('\n  ')}
</body>
</html>
`;

  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, html, 'utf8');
  return html;
}

function verifyBundle(html) {
  const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
  const elMap = new Map();
  const cspTrap = () => {
    throw new EvalError('CSP_BLOCKED: unsafe-eval is forbidden');
  };
  const ctx = {
    window: {},
    devicePixelRatio: 1,
    innerWidth: 1440,
    innerHeight: 900,
    Image: class MockImage {
      set src(_v) {}
    },
    URLSearchParams,
    document: {
      readyState: 'complete',
      getElementById: (id) => {
        if (!elMap.has(id)) elMap.set(id, makeMockEl(id));
        return elMap.get(id);
      },
      createElement: (tag) => makeMockEl(`created_${tag}`),
      addEventListener: () => {},
      querySelector: () => null,
      querySelectorAll: () => []
    },
    console,
    Math,
    Date,
    Set,
    Map,
    Array,
    Object,
    Number,
    String,
    Boolean,
    RegExp,
    JSON,
    Error,
    isFinite,
    isNaN,
    parseInt,
    parseFloat,
    addEventListener: () => {},
    eval: cspTrap,
    Function: cspTrap
  };
  ctx.window = ctx;
  ctx.self = ctx;
  ctx.globalThis = ctx;
  const sandbox = vm.createContext(ctx);
  for (let i = 0; i < scripts.length; i++) {
    vm.runInContext(scripts[i], sandbox, { filename: `range_chart_block_${i}.js` });
  }
  const HB = sandbox.Hullbreaker;
  if (!HB || !HB.RangeFinder || !HB.Data || !HB.Data.WEAPONS || !HB.Data.SHIPS) {
    throw new Error('Range chart failed to initialize HB.RangeFinder / live data');
  }
  const rf = sandbox.__bitterOrbitRangeFinder;
  if (!rf || !rf.state) {
    throw new Error('Range chart did not boot __bitterOrbitRangeFinder');
  }
  const pincerRng = HB.Data.WEAPONS.flanker_missiles.range;
  const railRng = HB.Data.WEAPONS.railgun.range;
  const ver = (HB.VERSION && HB.VERSION.tag) || 'unknown';
  const kb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
  console.log(
    `[RANGE CHART OK] ${ver} | Railgun=${railRng}m · Pincer=${pincerRng}m · Live HB.Data.WEAPONS & HB.Data.SHIPS | ${scripts.length} CSP-safe blocks -> ${OUT_FILE} (${kb} KB)`
  );
}

const html = buildRangeChartHtml();
verifyBundle(html);
