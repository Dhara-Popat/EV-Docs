#!/usr/bin/env node
/*
 * Makes every EV-Docs report self-contained: each <img src="evidence/…"> that points at a file (not already a
 * data: URI) is replaced by a compressed JPEG embedded in the HTML. Everyone viewing the public report then sees the
 * screenshot, while the original full-quality file stays private in evergreen-automation; the link under each
 * screenshot (add-evidence-links.js) points there.
 *
 * Images are read from the evergreen-automation checkout (EV_AUTOMATION_DIR, default d:/EV/evergreen-automation),
 * using the module map in add-evidence-links.js, and compressed by scripts/compress-images.ps1 (Windows PowerShell).
 * Runs automatically from build-index.js. Already-embedded images are left alone, so re-running is safe.
 * Node 12+ compatible.
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const { resolveRef, AUTOMATION_DIR } = require('./add-evidence-links');

const ROOT = path.resolve(__dirname, '..');
const CACHE = path.join(os.tmpdir(), 'ev-docs-jpeg-cache');
const IMG = /(<img\b[^>]*?\bsrc=")([^"]+)(")/g;

function cacheFile(src) {
  const st = fs.statSync(src);
  const key = crypto.createHash('sha1').update(src + '|' + st.size + '|' + st.mtimeMs).digest('hex');
  return path.join(CACHE, key + '.jpg');
}

function run(files) {
  const plan = [];   // { rel, html, hits: [{ src, abs }] }
  const missing = [];
  files.forEach(function (rel) {
    const html = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    const hits = [];
    let m;
    IMG.lastIndex = 0;
    while ((m = IMG.exec(html))) {
      const src = m[2];
      if (/^(data:|https?:|\/)/i.test(src)) continue;
      const ref = resolveRef(rel, src);
      if (!ref) continue;
      const abs = path.join(AUTOMATION_DIR, ref);
      if (!fs.existsSync(abs)) { missing.push(rel + ' -> ' + ref); continue; }
      hits.push({ src: src, abs: abs });
    }
    if (hits.length) plan.push({ rel: rel, html: html, hits: hits });
  });

  // Compress everything not cached yet in one PowerShell call.
  const todo = {};
  plan.forEach(function (p) { p.hits.forEach(function (h) { const c = cacheFile(h.abs); if (!fs.existsSync(c)) todo[h.abs] = c; }); });
  const pairs = Object.keys(todo).map(function (a) { return a + '|' + todo[a]; });
  if (pairs.length) {
    fs.mkdirSync(CACHE, { recursive: true });
    const list = path.join(CACHE, 'list-' + process.pid + '.txt');
    fs.writeFileSync(list, pairs.join('\r\n'));
    console.log('  compressing ' + pairs.length + ' image(s) to JPEG…');
    execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File',
      path.join(__dirname, 'compress-images.ps1'), '-ListFile', list], { stdio: 'inherit' });
    fs.unlinkSync(list);
  }

  plan.forEach(function (p) {
    const uri = {};
    p.hits.forEach(function (h) {
      if (!uri[h.src]) uri[h.src] = 'data:image/jpeg;base64,' + fs.readFileSync(cacheFile(h.abs)).toString('base64');
    });
    const out = p.html.replace(IMG, function (m, a, src, b) { return uri[src] ? a + uri[src] + b : m; });
    fs.writeFileSync(path.join(ROOT, p.rel), out);
    console.log('  embedded ' + p.hits.length + ' screenshot(s) (' + (Buffer.byteLength(out) / 1048576).toFixed(1) + ' MB)  ' + p.rel);
  });

  if (missing.length) {
    console.warn('WARNING: ' + missing.length + ' screenshot(s) could not be embedded, not found in ' + AUTOMATION_DIR + ':');
    missing.forEach(function (x) { console.warn('  ' + x); });
  }
}

module.exports = { run: run };
if (require.main === module) {
  const args = process.argv.slice(2);
  if (!args.length) { console.error('Usage: node scripts/embed-evidence.js <file.html> [...]  (or run build-index.js)'); process.exit(1); }
  run(args.map(function (a) { return path.relative(ROOT, path.resolve(a)).split(path.sep).join('/'); }));
}
