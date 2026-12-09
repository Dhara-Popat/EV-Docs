#!/usr/bin/env node
/*
 * Adds a GitHub link under every evidence screenshot in the EV-Docs HTML reports, so collaborators can open or
 * download it. Evidence images live in the PRIVATE repo Dhara-Popat/evergreen-automation (not in EV-Docs):
 *
 *   report  EV-Automation-Docs/<Module>/x-report.html
 *   caption <figcaption class="src">evidence/…/X.png</figcaption>
 *   link    https://github.com/Dhara-Popat/evergreen-automation/blob/main/docs/qa/<module-folder>/evidence/…/X.png
 *
 * Links are rebuilt from the caption path on EVERY run, so they follow path changes automatically. Re-running adds
 * no duplicates. Images missing from the local evergreen-automation checkout are listed as warnings.
 * Runs automatically from build-index.js; standalone: node scripts/add-evidence-links.js [file.html ...]
 * Node 12+ compatible.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const AUTOMATION_DIR = process.env.EV_AUTOMATION_DIR || 'd:/EV/evergreen-automation';
const BLOB = 'https://github.com/Dhara-Popat/evergreen-automation/blob/main/';
// EV-Docs module folder -> evergreen-automation docs/qa folder. Add new modules here.
const MODULES = { DO: 'delivery-order', Quotation: 'quotation', Documentations: 'documentations' };

const CSS_MARK = '/* ev-evidence-link */';
const CSS = CSS_MARK + '.ev-link{display:block;margin-top:2px;font-family:Arial,Helvetica,sans-serif;font-size:12px;' +
  'font-weight:400;color:#446CB3;word-break:break-all;text-decoration:underline}';
// Caption text, optionally followed by a link added by an earlier run (which is replaced).
const CAPTION = /<figcaption class="src">([^<]+)(?:<a class="ev-link"[^>]*>[^<]*<\/a>)?<\/figcaption>/g;

function enc(rel) { return rel.split('/').map(encodeURIComponent).join('/'); }
function unesc(s) { return s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"'); }

// evergreen-automation path of the image a caption points to, or null (remote source / unknown module).
function resolveRef(reportRel, cap) {
  const src = unesc(cap.trim());
  if (/^(https?:|data:|\/)/i.test(src)) return null;
  // Cross-module reports (e.g. the global bug report) give the full evergreen-automation path.
  if (/^docs\/qa\//.test(src)) return path.posix.normalize(src);
  const m = reportRel.match(/^(?:EV-Automation-Docs|EV-Automation-New-Process-Docs)\/([^/]+)\//);
  if (!m || !MODULES[m[1]]) return null;
  return path.posix.normalize('docs/qa/' + MODULES[m[1]] + '/' + src);
}

// Every evidence path each report references: { 'report.html': ['docs/qa/…/evidence/x.png', …] }
function references(files) {
  const map = {};
  files.forEach(function (rel) {
    const html = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    const refs = [];
    let m;
    CAPTION.lastIndex = 0;
    while ((m = CAPTION.exec(html))) { const r = resolveRef(rel, m[1]); if (r) refs.push(r); }
    map[rel] = refs;
  });
  return map;
}

function processFile(rel) {
  const full = path.join(ROOT, rel);
  const html = fs.readFileSync(full, 'utf8');
  const canCheck = fs.existsSync(AUTOMATION_DIR);
  let changed = 0;
  const missing = [];
  let out = html.replace(CAPTION, function (m, cap) {
    const ref = resolveRef(rel, cap);
    if (!ref) return m;
    if (canCheck && !fs.existsSync(path.join(AUTOMATION_DIR, ref))) missing.push(ref);
    const url = BLOB + enc(ref);
    const next = '<figcaption class="src">' + cap + '<a class="ev-link" href="' + url + '" target="_blank" rel="noopener">' +
      url + '</a></figcaption>';
    if (next !== m) changed++;
    return next;
  });
  if (changed && out.indexOf(CSS_MARK) === -1) out = out.replace('</style>', CSS + '\n</style>');
  if (out !== html) fs.writeFileSync(full, out);
  return { changed: changed, missing: missing };
}

function run(files) {
  let total = 0;
  const allMissing = [];
  files.forEach(function (rel) {
    const r = processFile(rel);
    total += r.changed;
    if (r.changed) console.log('  evidence links added/updated: ' + r.changed + '  ' + rel);
    r.missing.forEach(function (p) { allMissing.push(rel + ' -> ' + p); });
  });
  if (allMissing.length) {
    console.warn('WARNING: ' + allMissing.length + ' evidence file(s) not found in ' + AUTOMATION_DIR +
      ' (commit + push them to evergreen-automation):');
    allMissing.forEach(function (m) { console.warn('  ' + m); });
  }
  return { total: total, missing: allMissing };
}

module.exports = { run: run, references: references, resolveRef: resolveRef, AUTOMATION_DIR: AUTOMATION_DIR };

if (require.main === module) {
  const args = process.argv.slice(2);
  if (!args.length) { console.error('Usage: node scripts/add-evidence-links.js <file.html> [...]  (or run build-index.js)'); process.exit(1); }
  run(args.map(function (a) { return path.relative(ROOT, path.resolve(a)).split(path.sep).join('/'); }));
}
