#!/usr/bin/env node
/*
 * Adds a GitHub link under every evidence screenshot in the EV-Docs HTML reports, so anyone can open or download it.
 *
 * It finds each   <figcaption class="src">evidence/…/X.png</figcaption>
 * resolves the path against the report's folder, and adds a link to
 *   https://github.com/Dhara-Popat/EV-Docs/blob/main/<repo path>
 *
 * Idempotent: a caption that already has a link is left unchanged. Missing evidence files are listed as warnings.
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
const CAPTION = /<figcaption class="src">([^<]+)<\/figcaption>/g;

function enc(rel) { return rel.split('/').map(encodeURIComponent).join('/'); }
function unesc(s) { return s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"'); }

function processFile(rel) {
  const full = path.join(ROOT, rel);
  const html = fs.readFileSync(full, 'utf8');
  const dir = path.posix.dirname(rel);
  let added = 0;
  const missing = [];
  let out = html.replace(CAPTION, function (m, cap) {
    const src = unesc(cap.trim());
    if (/^(https?:|data:|\/)/i.test(src)) return m;
    const repoPath = path.posix.normalize(dir === '.' ? src : dir + '/' + src);
    if (!fs.existsSync(path.join(ROOT, repoPath))) missing.push(repoPath);
    const url = BLOB + enc(repoPath);
    added++;
    return '<figcaption class="src">' + cap + '<a class="ev-link" href="' + url + '" target="_blank" rel="noopener">' +
      url + '</a></figcaption>';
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
    if (r.added) console.log('  evidence links: +' + r.added + '  ' + rel);
    r.missing.forEach(function (p) { allMissing.push(rel + ' -> ' + p); });
  });
  if (allMissing.length) {
    console.warn('WARNING: ' + allMissing.length + ' evidence file(s) referenced but not in the repo (add them under the report folder):');
    allMissing.forEach(function (m) { console.warn('  ' + m); });
  }
  return { total: total, missing: allMissing };
}

module.exports = { run: run };

if (require.main === module) {
  const args = process.argv.slice(2);
  if (!args.length) { console.error('Usage: node scripts/add-evidence-links.js <file.html> [...]  (or run build-index.js)'); process.exit(1); }
  run(args.map(function (a) { return path.relative(ROOT, path.resolve(a)).split(path.sep).join('/'); }));
}
