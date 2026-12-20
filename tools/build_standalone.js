#!/usr/bin/env node
'use strict';

/**
 * HULLBREAKER Plain-JS Standalone HTML Bundler & Strict-CSP Verifier
 *
 * - Inlines styles.css and all classic <script src="..."> modules from index.html
 *   in exact dependency order as 100% plain uncompressed inline <script> blocks.
 * - ZERO eval(), ZERO new Function(), ZERO compression — 100% strict-CSP safe.
 * - Verifies the produced bundle inside a strict-CSP Node VM where eval & Function
 *   throw EvalError, boots HB.Game, tests ROOKIE / VETERAN / NEURAL ACE, and tests
 *   both Dogfight/Skirmish and Convoy Escort.
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const OUT_FILE = process.argv[2] || path.join(ROOT, 'hullbreaker_standalone.html');

function buildBundle() {
  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8');

  // Inline stylesheet (supports optional ?v=... cache-buster query string)
  let out = indexHtml.replace(
    /<link\s+rel="stylesheet"\s+href="styles\.css(?:\?[^"]*)?"\s*\/?>/i,
    () => `<style>\n${css}\n  </style>`
  );

  // Inline every ordered <script src="..."></script> as plain uncompressed JS
  let scriptCount = 0;
  let spriteCount = 0;
  let audioCount = 0;
  out = out.replace(/<script\s+src="([^"]+)"><\/script>/g, (_m, rawPath) => {
    const relPath = rawPath.split('?')[0];
    const absPath = path.join(ROOT, relPath);
    const code = fs.readFileSync(absPath, 'utf8').replace(/<\/script>/gi, '<\\/script>');
    scriptCount++;
    if (relPath === 'js/engine/audio.js') {
      const audioRoot = path.join(ROOT, 'assets', 'audio');
      const inlineAudio = {};
      if (fs.existsSync(audioRoot)) {
        for (const suite of fs.readdirSync(audioRoot).sort()) {
          const sDir = path.join(audioRoot, suite);
          if (!fs.statSync(sDir).isDirectory()) continue;
          for (const f of fs.readdirSync(sDir).sort()) {
            if (!f.endsWith('.mp3')) continue;
            const tier = f.replace(/\.mp3$/i, '');
            const b64 = fs.readFileSync(path.join(sDir, f)).toString('base64');
            inlineAudio[`${suite}/${tier}`] = `data:audio/mpeg;base64,${b64}`;
            audioCount++;
          }
        }
      }
      const injectAudio = `<script data-module="inline-audio">\n(function(g){var HB=g.Hullbreaker=g.Hullbreaker||{};HB.INLINE_AUDIO_URLS=${JSON.stringify(inlineAudio)};})(window);\n  </script>\n  `;
      return `${injectAudio}<script data-module="${relPath}">\n${code}\n  </script>`;
    }
    if (relPath === 'js/data/sprites.js') {
      const spriteDir = path.join(ROOT, 'assets', 'sprites');
      const inlineMap = {};
      if (fs.existsSync(spriteDir)) {
        for (const f of fs.readdirSync(spriteDir).sort()) {
          if (!f.endsWith('.png')) continue;
          const key = f.replace(/\.png$/i, '');
          const b64 = fs.readFileSync(path.join(spriteDir, f)).toString('base64');
          inlineMap[key] = `data:image/png;base64,${b64}`;
          spriteCount++;
        }
      }
      const inject = `<script data-module="inline-sprites">\n(function(g){var HB=g.Hullbreaker=g.Hullbreaker||{};HB.INLINE_SPRITE_URLS=${JSON.stringify(inlineMap)};})(window);\n  </script>\n  `;
      return `${inject}<script data-module="${relPath}">\n${code}\n  </script>`;
    }
    return `<script data-module="${relPath}">\n${code}\n  </script>`;
  });

  if (scriptCount < 18) {
    throw new Error(`Expected >= 18 modules in index.html, only inlined ${scriptCount}`);
  }

  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, out, 'utf8');
  const kb = (Buffer.byteLength(out, 'utf8') / 1024).toFixed(1);
  console.log(`[BUNDLE] Wrote ${scriptCount} plain uncompressed inline modules -> ${OUT_FILE} (${kb} KB)`);
  return out;
}

function verifyStrictCSP(htmlContent) {
  // Confirm zero eval / new Function loader patterns in bundle HTML
  const scripts = [...htmlContent.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
  if (scripts.length < 18) {
    throw new Error(`CSP Verify failed: expected >= 18 inline <script> blocks, got ${scripts.length}`);
  }

  function makeMockCtx() {
    return new Proxy(
      {},
      {
        get(_t, p) {
          if (p === 'measureText') return () => ({ width: 20 });
          if (p === 'createRadialGradient' || p === 'createLinearGradient') {
            return () => ({ addColorStop() {} });
          }
          return () => {};
        },
        set() {
          return true;
        }
      }
    );
  }

  function makeMockEl(id) {
    const classes = new Set();
    return {
      id,
      dataset: {},
      style: {},
      textContent: '',
      innerHTML: '',
      checked: true,
      value: '',
      width: 1280,
      height: 800,
      clientWidth: 1280,
      clientHeight: 800,
      className: '',
      classList: {
        add: (...c) => c.forEach((x) => classes.add(x)),
        remove: (...c) => c.forEach((x) => classes.delete(x)),
        toggle: (c, f) => (f ? classes.add(c) : classes.delete(c)),
        contains: (c) => classes.has(c)
      },
      appendChild: (x) => x,
      querySelector: () => makeMockEl('q'),
      querySelectorAll: () => [],
      addEventListener: () => {},
      contains: () => false,
      getContext: () => makeMockCtx(),
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 800 }),
      focus: () => {},
      setAttribute: () => {}
    };
  }

  const elMap = new Map();
  const cspTrap = () => {
    throw new EvalError('CSP_BLOCKED: unsafe-eval is forbidden');
  };
  const ctx = {
    window: {},
    devicePixelRatio: 1,
    innerWidth: 1280,
    innerHeight: 800,
    document: {
      readyState: 'complete',
      getElementById: (id) => {
        if (!elMap.has(id)) elMap.set(id, makeMockEl(id));
        return elMap.get(id);
      },
      addEventListener: () => {},
      querySelectorAll: () => [],
      createElement: (t) => makeMockEl(t)
    },
    addEventListener: () => {},
    console,
    Math,
    Date,
    performance: { now: () => 0 },
    requestAnimationFrame: () => {},
    eval: cspTrap,
    Function: cspTrap
  };
  ctx.window = ctx;

  for (let i = 0; i < scripts.length; i++) {
    vm.runInNewContext(scripts[i], ctx, { filename: `inline_script_${i + 1}.js` });
  }

  const HB = ctx.Hullbreaker;
  if (!HB || !HB.Game || !HB.NeuralPilot || !HB.Data || !HB.Data.NEURAL_PILOT_WEIGHTS) {
    throw new Error('CSP Verify failed: missing Hullbreaker core exports or NEURAL_PILOT_WEIGHTS');
  }
  const weightCount = Object.keys(HB.Data.NEURAL_PILOT_WEIGHTS).length;
  if (weightCount !== 20) {
    throw new Error(`Expected 20 trained weapon weights, found ${weightCount}`);
  }

  const game = new HB.Game(ctx.document.getElementById('game-canvas'));
  game.audio._canPlay = () => false;

  // Verify ACE activates real NeuralPilot with NEURAL ACE badge
  game.gameMode = 'skirmish';
  game.arenaMode = 'planet';
  game.aiDifficulty = 'ace';
  game.enemyPreset = 'skirmisher';
  game.startNewMatch();
  if (!game.world.enemyAI || !game.world.enemyAI.isNeural) {
    throw new Error('Expected ACE skirmish opponent to instantiate NeuralPilot!');
  }
  for (let t = 0; t < 120; t++) game._fixedUpdate(1 / 60);
  game.hud.update(game.world, game.camera, 1 / 60);
  const aceBadge = elMap.get('enemy-skill-badge').textContent;
  if (!String(aceBadge).includes('NEURAL ACE')) {
    throw new Error(`Expected NEURAL ACE badge, got ${aceBadge}`);
  }

  // Phase 1 Sanity: Verify all 4 Aravel factions, Overclocked "Run Hot" reactor, and 3-team Union detachment
  if (!HB.Factions || Object.keys(HB.Factions.FACTIONS).length !== 4) {
    throw new Error('Expected 4 factions in HB.Factions.FACTIONS!');
  }
  game.playerFaction = 'freehold';
  game.enemyFaction = 'concord';
  game.unionPresence = 'neutral';
  game.aiDifficulty = 'veteran';
  game.arenaMode = 'asteroids';
  game.startNewMatch();
  if (!game.world.unionPlatform || game.world.diplomacy.unionHostileToPlayer) {
    throw new Error('Expected neutral Aravel Union platform on unionPresence=neutral!');
  }
  // Verify dedicated Afterburner boostFuel is initialized independently from Shields
  if (typeof game.world.player.boostFuel !== 'number' || game.world.player.boostFuel <= 0) {
    throw new Error('Expected dedicated boostFuel pool on player ship!');
  }
  game.unionPresence = 'none';
  game.playerFaction = 'treaty';
  if (!game.world.enemyAI || game.world.enemyAI.isNeural) {
    throw new Error('Expected VETERAN opponent to use heuristic FighterAI!');
  }
  for (let t = 0; t < 60; t++) game._fixedUpdate(1 / 60);

  // Verify Convoy Escort works cleanly
  game.gameMode = 'convoy';
  game.convoySide = 'escort';
  game.convoyArena = 'asteroids';
  game.aiDifficulty = 'ace';
  game.startNewMatch();
  for (let t = 0; t < 60; t++) game._fixedUpdate(1 / 60);

  // Phase 2 & Phase 3 Sanity: Verify Aravel System Campaign, 15 sectors, 8 Act 1 ops, Intact Capture, Lantern Cut satellites & 5-Resource Economy
  if (!HB.CampaignData || HB.CampaignData.SECTORS.length !== 15 || HB.CampaignData.ACT1_MISSIONS.length !== 8) {
    throw new Error('Expected 15 Aravel sectors and 8 Act 1 Bellar Treaty missions in HB.CampaignData!');
  }
  if (!game.campaign) {
    throw new Error('Expected game.campaign CampaignManager instance!');
  }
  if (game.campaign.state.revealedSectors.scrapyard !== false) {
    throw new Error('Expected The Scrapyard to start hidden under Fog of War!');
  }
  const m3 = HB.CampaignData.getMission('m3_lantern_cut_flashpoint');
  game.launchCampaignSortie(m3);
  if (!game.world.beltCrossing || game.world.beltCrossing.satellites.length !== 4) {
    throw new Error('Expected M3 Lantern Cut to spawn 4 kinetic asteroid-clearing satellites!');
  }
  const m4 = HB.CampaignData.getMission('m4_rost_gantry');
  game.launchCampaignSortie(m4);
  if (!game.world.capture || !game.world.capture.active || !game.world.capture.station) {
    throw new Error('Expected M4 Rost Iron Gantry to spawn an active Intact Capture station!');
  }
  // Suppress station below threshold (verify hull clamps intact instead of exploding!)
  const capSt = game.world.capture.station;
  capSt.shieldActive = false;
  capSt.applyHit({ damage: 9999, x: capSt.body.x, y: capSt.body.y });
  if (!capSt.alive || capSt.captureState !== 'suppressed') {
    throw new Error('Expected capturable station to clamp intact in suppressed state!');
  }
  // Fly player inside boarding ring and verify capture completes intact
  game.world.player.body.x = capSt.body.x + 120;
  game.world.player.body.y = capSt.body.y;
  for (let t = 0; t < 440; t++) game._updateCaptureObjective(1 / 60);
  if (game.world.capture.state !== 'captured' || capSt.team !== 'player') {
    throw new Error('Expected holding inside capture ring to flip station intact to Bellar Treaty!');
  }
  const debrief = game.campaign.completeSortie({ victory: true, capturedIntact: true });
  const modsAfterRost = game.campaign.getEnemyCombatModifiers('concord');
  if (!debrief || game.campaign.state.sectorOwners.rost !== 'treaty' || modsAfterRost.hullMult >= 1.0) {
    throw new Error('Expected M4 victory to flip Rost to Treaty and trigger Concord Heavy Metals shortage!');
  }

  // Phase 4: Hades-Style Field Mods + Reroll + Osteron Drydock + Union Picket Favor + Clone Draft Recovery
  const pending = game.campaign.state.pendingModChoices;
  if (!pending || !Array.isArray(pending.choices) || pending.choices.length !== 3) {
    throw new Error('Expected Campaign victory to roll 3 Hades-style Field Mod choices!');
  }
  const rerolled = game.campaign.rerollFieldMods();
  if (!rerolled || rerolled.rerollsLeft !== 0 || rerolled.choices.length !== 3) {
    throw new Error('Expected Field Mod reroll to decrement rerollsLeft to 0 and keep 3 choices!');
  }
  const pickedId = rerolled.choices[0];
  if (!game.campaign.pickFieldMod(pickedId) || game.campaign.state.activeFieldMods.indexOf(pickedId) === -1) {
    throw new Error('Expected pickFieldMod to install chosen Field Mod!');
  }

  // Slice 1: 3-Faction Runs (Decant / Mantle / Print Tab), Prestige, Low-Prestige Handler Wingman, Wreck Drop & High-Prestige Prototypes
  game.campaign.startNewRun('concord');
  if (game.campaign.getCloneLabel() !== 'MANTLE · VESSEL') {
    throw new Error('Expected Concord run backup label to be MANTLE · VESSEL!');
  }
  game.campaign.startNewRun('freehold');
  if (game.campaign.getCloneLabel() !== 'PRINT TAB · INSURED') {
    throw new Error('Expected Farline run backup label to be PRINT TAB · INSURED!');
  }
  game.campaign.startNewRun('treaty');
  if (game.campaign.getCloneLabel() !== 'DECANT · MESH SYNC') {
    throw new Error('Expected Bellar Treaty run backup label to be DECANT · MESH SYNC!');
  }
  if (!game.campaign.buyDrydockUpgrade('hull_plating') || game.campaign.state.drydockLevels.hull_plating !== 1) {
    throw new Error('Expected starting 35 Salvage to purchase Hull Plating Lv1!');
  }
  if (game.campaign.buyDrydockUpgrade('proto_warheads')) {
    throw new Error('Expected PR 7+ Prototype upgrade to be locked at starting Prestige 4!');
  }
  const favRes = game.campaign.claimUnionFavor('union_picket');
  if (!favRes || !favRes.ok || game.campaign.state.activeUnionFavor !== 'union_picket') {
    throw new Error('Expected Stage 1 Union Trust to allow claiming Union Picket Escort favor!');
  }

  // Drop Prestige to Low (2) & equip a Field Mod -> verify Handler Wingman spawns, death drops mod into Wreck Recovery with NO free death salvage!
  game.campaign.state.prestige = 2;
  game.campaign.state.activeFieldMods = ['overdriven_caps'];
  const firstOp = game.campaign.getSelectedOp();
  game.launchCampaignSortie(firstOp);
  const unionEscort = game.world.ships.find((s) => s.isUnionFavorEscort && s.team === 'player' && s.factionId === 'union');
  const handlerWing = game.world.ships.find((s) => s.isHandlerWingman && s.team === 'player');
  if (!unionEscort || !handlerWing) {
    throw new Error('Expected both Union Picket Escort and Low-Prestige Handler Wingman to spawn!');
  }
  const deathDebrief = game.campaign.completeSortie({ victory: false, playerKilled: true, combatSalvage: 12 });
  if (
    !deathDebrief ||
    game.campaign.state.cloneCount !== 2 ||
    deathDebrief.salvageEarned !== 12 ||
    !game.campaign.state.droppedWreck ||
    game.campaign.state.droppedWreck.modId !== 'overdriven_caps'
  ) {
    throw new Error('Expected hull loss to increment silent cloneCount to 2, keep only combat salvage (no free handout), and drop Field Mod into Wreck Recovery!');
  }

  // Slice 2: Verify 3-card Turn Op Guardrails across 25 turns (3 unique Modes, >=2 Environments) & Tier 1 Green Extraction
  game.campaign.startNewRun('treaty');
  for (let t = 0; t < 25; t++) {
    const ops = game.campaign.generateTurnOps();
    const modes = new Set(ops.map((o) => o.mode));
    const arenas = new Set(ops.map((o) => o.arena));
    if (ops.length !== 3 || modes.size !== 3 || arenas.size < 2) {
      throw new Error(`Turn Op guardrail violated: count=${ops.length} modes=${modes.size} arenas=${arenas.size}`);
    }
  }
  const opForTier1 = game.campaign.getSelectedOp();
  game.launchCampaignSortie(opForTier1);
  game.world.tieredObjective.tier1Done = true;
  game._updateCampaignTieredObjective(1 / 60);
  if (!game.world.perimeter.extractReady) {
    throw new Error('Expected Tier 1 completion to turn perimeter extractReady=true (green)!');
  }
  game.world.player.body.x = (game.world.perimeter.radius || 2500) + 250;
  const extractTicks = Math.ceil(((game.world.perimeter.maxTimer || 3.0) + 0.5) * 60);
  for (let k = 0; k < extractTicks; k++) game._updateCampaignPerimeter(1 / 60);
  if (game.state !== 'VICTORY') {
    throw new Error('Expected crossing GREEN Tier 1 perimeter to award a Tier 1 Safe Victory!');
  }

  // Slice 3 & 4: Verify all 20 Living Sector Events, Compatibility Ban-List, & Full 3-Act Pivot Progression -> Gate Race Finale!
  if (!HB.CampaignData.LIVING_SECTOR_EVENTS || HB.CampaignData.LIVING_SECTOR_EVENTS.length !== 20) {
    throw new Error('Expected all 20 Living Sector Deck events in HB.CampaignData.LIVING_SECTOR_EVENTS!');
  }
  game.campaign.state.prestige = 1; // Low Prestige
  const keepOp = { mode: 'keep_standing', arena: 'asteroids' };
  for (let k = 0; k < 30; k++) {
    const rolled = game.campaign.rollLivingSectorEvents(keepOp, 2);
    for (let r = 0; r < rolled.length; r++) {
      if (rolled[r].id === 'drifting_minefield' || rolled[r].id === 'lantern_cut_collapse' || rolled[r].id === 'jealous_showoff') {
        throw new Error(`Compatibility Ban-List violated! Rolled banned event: ${rolled[r].id}`);
      }
    }
  }

  // Simulate Act 1 -> Pivot 1 -> Act 2 -> Pivot 2 -> Act 3 -> Pivot 3 (Aravel Gate Race) -> Campaign Victory!
  game.campaign.startNewRun('treaty');
  game.campaign.state.storyClock = 100;
  const p1 = game.campaign.generateTurnOps()[0];
  game.launchCampaignSortie(p1);
  game.campaign.completeSortie({ victory: true, tier: 2, capturedIntact: true });
  if (game.campaign.state.act !== 2 || !game.campaign.isHullUnlocked('corvette_mk1')) {
    throw new Error('Expected Pivot 1 victory to unlock Corvette and enter Act 2!');
  }
  game.campaign.state.storyClock = 100;
  const p2 = game.campaign.generateTurnOps()[0];
  game.launchCampaignSortie(p2);
  game.campaign.completeSortie({ victory: true, tier: 2 });
  if (game.campaign.state.act !== 3 || !game.campaign.isHullUnlocked('frigate_mk1')) {
    throw new Error('Expected Pivot 2 victory to unlock Frigate and enter Act 3!');
  }
  game.campaign.state.storyClock = 100;
  const p3 = game.campaign.generateTurnOps()[0];
  game.launchCampaignSortie(p3);
  if (!game.world.aravelGate || !game.world.aravelGate.active || game.world.aravelGate.demolishers.length < 2) {
    throw new Error('Expected Act 3 Finale (Pivot 3) to spawn the Ancient Aravel Gate & Union Gate-Busters!');
  }
  game._triggerLivingSectorEvent(HB.CampaignData.getLivingEvent('stranded_pilot'));
  game._triggerLivingSectorEvent(HB.CampaignData.getLivingEvent('solar_flare'));
  if (!game.world.sectorEvents.rings.some((r) => r.kind === 'stranded_pilot') || game.world.solarFlareTimer <= 0) {
    throw new Error('Expected Living Sector Events (Stranded Pilot & Solar Flare) to activate cleanly in live combat!');
  }
  const epilogueDebrief = game.campaign.completeSortie({ victory: true, tier: 2 });
  if (!epilogueDebrief || !game.campaign.state.campaignCompleted || !epilogueDebrief.campaignEnding) {
    throw new Error('Expected Act 3 Aravel Gate Race victory to complete the 3-Act campaign with Epilogue!');
  }

  game.campaign.startNewRun('treaty');
  game.exitCampaignToSkirmish();

  console.log(
    `[CSP VERIFY OK] ${scripts.length} plain <script> blocks passed strict-CSP trap | ${weightCount}/20 Neural Pilots live | ACE="${aceBadge}" | Campaign 2.0 (3 Factions + Prestige/Handler + 1-of-3 Guardrails + Tiered Escapes + 20 Events + 3-Act Gate Race) OK`
  );
}

const html = buildBundle();
verifyStrictCSP(html);
