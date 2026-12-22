#!/usr/bin/env node
'use strict';

/**
 * BITTER ORBIT — Act 1 Mission Audit & Pacing Telemetry Runner
 *
 * Delegates to `audit_all_missions.js --act=1` so Act 1 and the full 3-act
 * mission audit share a single simulator implementation.
 *
 * Usage:
 *   node tools/balance/audit_act1_missions.js [startIdx] [endIdx]
 */

const { main: runMissionAudit } = require('./audit_all_missions');

if (require.main === module) {
  runMissionAudit(['--act=1', ...process.argv.slice(2)]);
}

module.exports = { runMissionAudit };
