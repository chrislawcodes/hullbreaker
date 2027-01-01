'use strict';

/**
 * Shared recursive file walker for the log / bug / playtest triage tools.
 * Each tool keeps its own name filter and missing-path policy; only the directory
 * recursion lives here so the walkers cannot drift apart.
 */

const fs = require('fs');
const path = require('path');

/**
 * Recursively collect files under `rootDir` whose basename passes `accept(name, fullPath)`.
 * Results are in directory-read order (callers sort if they need a stable order).
 *
 * @param {string} rootDir  Absolute directory to walk.
 * @param {(name: string, fullPath: string) => boolean} accept
 * @param {{ skipDotEntries?: boolean }} [opts]  Skip files and folders whose name starts with '.'.
 * @returns {string[]}
 */
function walkFiles(rootDir, accept, opts = {}) {
  const found = [];
  const walk = (dir) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (opts.skipDotEntries && ent.name.startsWith('.')) continue;
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(full);
      else if (ent.isFile() && accept(ent.name, full)) found.push(full);
    }
  };
  walk(rootDir);
  return found;
}

module.exports = { walkFiles };
