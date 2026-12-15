#!/usr/bin/env node
/*
 * EV-Docs reports never embed screenshots (user decision 2026-12-15): each evidence <img> (embedded data: URI or an
 * evidence/… path) that sits before a <figcaption class="src"> is removed, leaving the caption path and the GitHub
 * link that add-evidence-links.js puts there. The image files stay private in evergreen-automation.
 * Runs automatically from build-index.js; idempotent. Standalone: node scripts/strip-screenshots.js <file.html> [...]
 * Node 12+ compatible.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
// An <img> (plus the whitespace after it) directly followed by the evidence caption.
const SHOT = /<img\b[^>]*>\s*(?=<figcaption class="src">)/g;
const LEFT = /<img\b[^>]*\bsrc="(?:data:image|evidence\/|docs\/qa\/)/i;

function run(files) {
  const left = [];
  files.forEach(function (rel) {
    const full = path.join(ROOT, rel);
    const html = fs.readFileSync(full, 'utf8');
    let n = 0;
    const out = html.replace(SHOT, function () { n++; return ''; });
    if (n) {
      fs.writeFileSync(full, out);
      console.log('  removed ' + n + ' embedded screenshot(s), links kept  ' + rel);
    }
    if (LEFT.test(out)) left.push(rel);
  });
  if (left.length) {
    console.warn('WARNING: screenshot <img> without an evidence caption left in (remove by hand, keep a link):');
    left.forEach(function (r) { console.warn('  ' + r); });
  }
  return { left: left };
}

module.exports = { run: run };
if (require.main === module) {
  const args = process.argv.slice(2);
  if (!args.length) { console.error('Usage: node scripts/strip-screenshots.js <file.html> [...]  (or run build-index.js)'); process.exit(1); }
  run(args.map(function (a) { return path.relative(ROOT, path.resolve(a)).split(path.sep).join('/'); }));
}
