#!/usr/bin/env node
/*
 * Adds a GitHub link under every evidence screenshot in the EV-Docs HTML reports, so anyone can open or download it.
 *
 * It finds each   <figcaption class="src">evidence/…/X.png</figcaption>
 * resolves the path against the report's folder, and adds a link to
 *   https://github.com/Dhara-Popat/EV-Docs/blob/main/<repo path>
 *
 * Links are rebuilt from the caption path on EVERY run: when a report or image path changes, its link follows
 * automatically. Re-running adds no duplicates. Missing evidence files are listed as warnings.
 * Runs automatically from build-index.js; standalone: node scripts/add-evidence-links.js [file.html ...]
 * Node 12+ compatible.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const BLOB = 'https://github.com/Dhara-Popat/EV-Docs/blob/main/';
const CSS_MARK = '/* ev-evidence-link */';
const CSS = CSS_MARK + '.ev-link{display:block;margin-top:2px;font-family:Arial,Helvetica,sans-serif;font-size:12px;' +
  'font-weight:400;color:#446CB3;word-break:break-all;text-decoration:underline}';
// Caption text, optionally followed by a link added by an earlier run (which is replaced).
const CAPTION = /<figcaption class="src">([^<]+)(?:<a class="ev-link"[^>]*>[^<]*<\/a>)?<\/figcaption>/g;

function enc(rel) { return rel.split('/').map(encodeURIComponent).join('/'); }
function unesc(s) { return s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"'); }

// Repo path of the image a caption points to, or null for absolute/remote sources.
function resolveRef(dir, cap) {
  const src = unesc(cap.trim());
  if (/^(https?:|data:|\/)/i.test(src)) return null;
  return path.posix.normalize(dir === '.' ? src : dir + '/' + src);
}

// Every evidence path each report references: { 'report.html': ['…/evidence/x.png', …] }
function references(files) {
  const map = {};
  files.forEach(function (rel) {
    const html = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    const dir = path.posix.dirname(rel);
    const refs = [];
    let m;
    CAPTION.lastIndex = 0;
    while ((m = CAPTION.exec(html))) { const r = resolveRef(dir, m[1]); if (r) refs.push(r); }
    map[rel] = refs;
  });
  return map;
}

function processFile(rel) {
  const full = path.join(ROOT, rel);
  const html = fs.readFileSync(full, 'utf8');
  const dir = path.posix.dirname(rel);
  let added = 0;
  const missing = [];
  let out = html.replace(CAPTION, function (m, cap) {
    const ref = resolveRef(dir, cap);
    if (!ref) return m;
    if (!fs.existsSync(path.join(ROOT, ref))) missing.push(ref);
    const url = BLOB + enc(ref);
    const next = '<figcaption class="src">' + cap + '<a class="ev-link" href="' + url + '" target="_blank" rel="noopener">' +
      url + '</a></figcaption>';
    if (next !== m) added++;
    return next;
  });
  if (added && out.indexOf(CSS_MARK) === -1) out = out.replace('</style>', CSS + '\n</style>');
  if (out !== html) fs.writeFileSync(full, out);
  return { added: added, missing: missing };
}

function run(files) {
  let total = 0;
  const allMissing = [];
  files.forEach(function (rel) {
    const r = processFile(rel);
    total += r.added;
    if (r.added) console.log('  evidence links added/updated: ' + r.added + '  ' + rel);
    r.missing.forEach(function (p) { allMissing.push(rel + ' -> ' + p); });
  });
  if (allMissing.length) {
    console.warn('WARNING: ' + allMissing.length + ' evidence file(s) referenced but not in the repo (add them under the report folder):');
    allMissing.forEach(function (m) { console.warn('  ' + m); });
  }
  return { total: total, missing: allMissing };
}

module.exports = { run: run, references: references };

if (require.main === module) {
  const args = process.argv.slice(2);
  if (!args.length) { console.error('Usage: node scripts/add-evidence-links.js <file.html> [...]  (or run build-index.js)'); process.exit(1); }
  run(args.map(function (a) { return path.relative(ROOT, path.resolve(a)).split(path.sep).join('/'); }));
}
