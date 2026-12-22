#!/usr/bin/env node
'use strict';

/**
 * BITTER ORBIT — Human vs. AI Playtest Calibration & Feedback Aggregator
 *
 * Reads one or more exported `playtest_*.json` files (or a linked log folder),
 * compares human subjective ratings & answers against the pre-run AI baseline
 * (`js/data/playtest_ai_baseline.js`), and highlights Surprise Gaps so the AI
 * learns how the human actually evaluates combat feel, readability, and pacing.
 *
 * Usage:
 *   node tools/analyze_playtest_feedback.js path/to/playtest_report.json
 *   node tools/analyze_playtest_feedback.js path/to/linked_logs_folder/
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');

function loadAiBaseline() {
  const p = path.join(ROOT, 'js', 'data', 'playtest_ai_baseline.js');
  if (!fs.existsSync(p)) return null;
  const ctx = { window: {} };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(p, 'utf8'), ctx, { filename: 'playtest_ai_baseline.js' });
  return (ctx.Hullbreaker && ctx.Hullbreaker.Data && ctx.Hullbreaker.Data.PLAYTEST_AI_BASELINE) || null;
}

function collectJsonFiles(targetPath) {
  const abs = path.resolve(targetPath);
  if (!fs.existsSync(abs)) {
    console.error(`Path not found: ${abs}`);
    process.exit(1);
  }
  const st = fs.statSync(abs);
  if (st.isFile()) return [abs];
  return fs
    .readdirSync(abs)
    .filter((f) => f.startsWith('playtest_') && f.endsWith('.json'))
    .sort()
    .map((f) => path.join(abs, f));
}

function main() {
  const target = process.argv[2];
  if (!target) {
    console.log('Usage: node tools/analyze_playtest_feedback.js <report.json | log_folder>');
    process.exit(0);
  }
  const files = collectJsonFiles(target);
  if (files.length === 0) {
    console.log(`No playtest_*.json files found in ${target}`);
    process.exit(0);
  }

  const aiBaseline = loadAiBaseline();
  const byScenario = new Map();
  let totalSessions = 0;
  let totalErrors = 0;
  const alignTotals = { MATCH: 0, CLOSE: 0, SURPRISE_GAP: 0 };
  const allLessons = [];

  for (const f of files) {
    const data = JSON.parse(fs.readFileSync(f, 'utf8'));
    if (data.schema !== 'bitter_orbit_playtest_report_v1') continue;
    totalSessions++;
    totalErrors += (data.runtimeErrors || []).length;
    for (const r of data.results || []) {
      if (!byScenario.has(r.scenarioId)) {
        byScenario.set(r.scenarioId, {
          title: r.title,
          verdicts: {},
          answers: {},
          tags: {},
          notes: [],
          deltas: [],
          runs: 0
        });
      }
      const agg = byScenario.get(r.scenarioId);
      agg.runs++;
      const fb = r.feedback;
      const cmp = r.aiComparison || null;
      const ai = (aiBaseline && aiBaseline.scenarios && aiBaseline.scenarios[r.scenarioId]) || null;

      if (cmp && cmp.alignment && cmp.alignment in alignTotals) {
        alignTotals[cmp.alignment]++;
      }
      if (cmp && Array.isArray(cmp.deltas)) {
        for (const d of cmp.deltas) {
          agg.deltas.push(d);
          allLessons.push(`[${r.title}] ${d}`);
        }
      } else if (fb && ai) {
        const rank = { great: 3, tweak: 2, off: 1, broken: 0 };
        const diff = Math.abs((rank[fb.verdict] ?? 2) - (rank[ai.aiPredictedVerdict] ?? 2));
        const al = diff === 0 ? 'MATCH' : diff === 1 ? 'CLOSE' : 'SURPRISE_GAP';
        alignTotals[al]++;
        if (al === 'SURPRISE_GAP') {
          const msg = `AI predicted ${String(ai.aiPredictedVerdict).toUpperCase()} vs Human rated ${String(fb.verdict).toUpperCase()}`;
          agg.deltas.push(msg);
          allLessons.push(`[${r.title}] ${msg}`);
        }
      }

      if (fb) {
        if (fb.verdict) agg.verdicts[fb.verdict] = (agg.verdicts[fb.verdict] || 0) + 1;
        for (const [qid, ans] of Object.entries(fb.answers || {})) {
          agg.answers[qid] = agg.answers[qid] || {};
          agg.answers[qid][ans] = (agg.answers[qid][ans] || 0) + 1;
        }
        for (const t of fb.tags || []) {
          agg.tags[t] = (agg.tags[t] || 0) + 1;
        }
        if (fb.note) agg.notes.push(fb.note);
      }
    }
  }

  const comparedN = alignTotals.MATCH + alignTotals.CLOSE + alignTotals.SURPRISE_GAP;
  console.log(`\n=== HUMAN vs. AI PLAYTEST CALIBRATION (${totalSessions} session(s) · ${totalErrors} error(s)) ===`);
  if (comparedN > 0) {
    console.log(
      `AI Prediction Accuracy: ${alignTotals.MATCH}/${comparedN} Exact Match · ${alignTotals.CLOSE} Close · ${alignTotals.SURPRISE_GAP} Surprise Gap(s)`
    );
  }

  for (const [id, agg] of byScenario.entries()) {
    const ai = aiBaseline && aiBaseline.scenarios && aiBaseline.scenarios[id];
    const vStr =
      Object.entries(agg.verdicts)
        .map(([k, n]) => `${k.toUpperCase()}:${n}`)
        .join(', ') || 'unrated';
    const aiTag = ai ? ` | AI Predicted: ${String(ai.aiPredictedVerdict).toUpperCase()}` : '';
    console.log(`\n• ${agg.title} (${id}) — ${agg.runs} run(s) [Human: ${vStr}${aiTag}]`);
    for (const [qid, counts] of Object.entries(agg.answers)) {
      const aStr = Object.entries(counts)
        .map(([k, n]) => `${k} (${n})`)
        .join(' · ');
      const aiExp = ai && ai.aiPredictedAnswers && ai.aiPredictedAnswers[qid];
      console.log(`    Q[${qid}]: ${aStr}${aiExp ? `   (AI expected: ${aiExp})` : ''}`);
    }
    const tagList = Object.entries(agg.tags)
      .sort((a, b) => b[1] - a[1])
      .map(([k, n]) => `${k}×${n}`);
    if (tagList.length) console.log(`    Tags: ${tagList.join(', ')}`);
    for (const note of agg.notes) {
      console.log(`    Human Note: "${note}"`);
    }
    for (const d of agg.deltas) {
      console.log(`    Δ Calibration Gap: ${d}`);
    }
  }

  if (allLessons.length > 0) {
    console.log('\n=== KEY LEARNING SIGNALS FOR NEXT ITERATION ===');
    for (const l of allLessons) {
      console.log(`  - ${l}`);
    }
  }
}

main();
