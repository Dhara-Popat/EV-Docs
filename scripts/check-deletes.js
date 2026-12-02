#!/usr/bin/env node
/*
 * Delete guard for EV-Docs, run by the pre-commit hook (scripts/hooks/pre-commit).
 *
 * Blocks a commit that:
 *   - deletes or renames a report (.html), whose Drive "(GitHub link)" doc would then break, or
 *   - leaves any report linking to an evidence image that is missing from evergreen-automation
 *     (evidence lives there, not in EV-Docs).
 * It prints which reports use each file, so the user can be asked first.
 *
 * Only after the user has confirmed, commit with:   EV_DOCS_CONFIRM_DELETE=1 git commit ...
 * Manual check of the staged changes:               node scripts/check-deletes.js
 * Node 12+ compatible.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const { references, AUTOMATION_DIR } = require('./add-evidence-links');

const ROOT = path.resolve(__dirname, '..');
function git(cmd) { return execSync('git ' + cmd, { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString(); }

const removed = [];   // paths that disappear in this commit (deleted, or old name of a rename)
git('diff --cached --name-status -M').split('\n').filter(Boolean).forEach(function (line) {
  const parts = line.split('\t');
  if (parts[0] === 'D') removed.push(parts[1]);
  else if (parts[0].charAt(0) === 'R') removed.push(parts[1]);
});

const tracked = new Set(git('ls-files').split('\n').filter(Boolean));
const reports = Array.from(tracked).filter(function (p) {
  return /\.html?$/i.test(p) && p !== 'index.html' && p.indexOf('scripts/') !== 0 && fs.existsSync(path.join(ROOT, p));
});
const refs = references(reports);
const usedBy = {};
Object.keys(refs).forEach(function (r) {
  refs[r].forEach(function (p) {
    const list = usedBy[p] = usedBy[p] || [];
    if (list.indexOf(r) === -1) list.push(r);
  });
});

const problems = [];
removed.forEach(function (p) {
  if (/\.html?$/i.test(p) && p !== 'index.html') {
    problems.push('REPORT removed: ' + p + '\n      Its Drive "(GitHub link)" doc will stop working; trash or update it too.');
  }
  if (usedBy[p]) {
    problems.push('EVIDENCE removed but still used: ' + p + '\n      Used in: ' + usedBy[p].join(', '));
  }
});
// Evidence lives in evergreen-automation; flag report links that point at images missing there.
if (fs.existsSync(AUTOMATION_DIR)) {
  Object.keys(usedBy).forEach(function (p) {
    if (!fs.existsSync(path.join(AUTOMATION_DIR, p))) {
      problems.push('MISSING evidence in evergreen-automation: ' + p + '\n      Used in: ' + usedBy[p].join(', '));
    }
  });
}

if (!problems.length) process.exit(0);
console.error('\nEV-Docs delete guard: this commit removes or breaks documents that reports use.\n');
problems.forEach(function (p) { console.error('  - ' + p); });
if (process.env.EV_DOCS_CONFIRM_DELETE === '1') {
  console.error('\nEV_DOCS_CONFIRM_DELETE=1 is set (user confirmed); continuing.\n');
  process.exit(0);
}
console.error('\nAsk the user first. After they confirm, commit with EV_DOCS_CONFIRM_DELETE=1.\n');
process.exit(1);
