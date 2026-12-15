#!/usr/bin/env node
/*
 * Rebuilds the EV-Docs catalogue from the HTML files in this repo.
 *   - index.html      landing page with a link to every document (GitHub Pages home)
 *   - LINKS.csv       one row per document; uploaded to Google Drive as the "EV-Docs-GitHub-Links" sheet
 *
 * Usage: node scripts/build-index.js
 * Node 12+ compatible (no optional chaining / nullish coalescing).
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const OWNER = 'Dhara-Popat';
const REPO = 'EV-Docs';
const BRANCH = 'main';
const PAGES = 'https://dhara-popat.github.io/' + REPO + '/';
const SOURCE = 'https://github.com/' + OWNER + '/' + REPO + '/blob/' + BRANCH + '/';
const SKIP_DIRS = new Set(['.git', 'scripts', 'node_modules']);

function walk(dir, out) {
  fs.readdirSync(dir, { withFileTypes: true }).forEach(function (e) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) walk(full, out); }
    else if (/\.html?$/i.test(e.name)) {
      const rel = path.relative(ROOT, full).split(path.sep).join('/');
      if (rel !== 'index.html') out.push(rel);
    }
  });
  return out;
}

function enc(rel) { return rel.split('/').map(encodeURIComponent).join('/'); }
function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function csv(s) { s = String(s); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }

function titleOf(file) {
  const head = fs.readFileSync(path.join(ROOT, file), 'utf8').slice(0, 20000);
  const m = head.match(/<title>([\s\S]*?)<\/title>/i);
  const t = m ? m[1].replace(/\s+/g, ' ').trim() : '';
  return t
    ? t.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    : path.basename(file).replace(/\.html?$/i, '');
}

function updatedOf(file) {
  try {
    const d = execSync('git log -1 --format=%cs -- "' + file + '"', { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    if (d) return d;
  } catch (e) { /* not committed yet */ }
  return new Date().toISOString().slice(0, 10);
}

// Add the private GitHub link under each screenshot caption, then remove the screenshot itself: reports keep
// links only, never embedded images (both idempotent).
require('./add-evidence-links').run(walk(ROOT, []).sort());
require('./strip-screenshots').run(walk(ROOT, []).sort());

const docs = walk(ROOT, []).sort().map(function (rel) {
  const folder = path.posix.dirname(rel);
  return {
    rel: rel,
    folder: folder === '.' ? '(root)' : folder,
    file: path.posix.basename(rel),
    title: titleOf(rel),
    updated: updatedOf(rel),
    pages: PAGES + enc(rel),
    source: SOURCE + enc(rel),
  };
});

// ---- LINKS.csv -------------------------------------------------------------
const header = ['Folder', 'File', 'Title', 'GitHub Pages link (rendered)', 'GitHub source link', 'Last updated'];
const indexRow = ['(index)', 'index.html', 'EV-Docs — all documents', PAGES, 'https://github.com/' + OWNER + '/' + REPO, new Date().toISOString().slice(0, 10)];
const rows = [header, indexRow].concat(docs.map(function (d) { return [d.folder, d.file, d.title, d.pages, d.source, d.updated]; }));
fs.writeFileSync(path.join(ROOT, 'LINKS.csv'), rows.map(function (r) { return r.map(csv).join(','); }).join('\n') + '\n');

// ---- index.html ------------------------------------------------------------
const groups = {};
docs.forEach(function (d) { (groups[d.folder] = groups[d.folder] || []).push(d); });
const accents = ['#F3645C', '#F9C55C', '#1BBC9B', '#446CB3'];
const sections = Object.keys(groups).sort(function (a, b) { return a === '(root)' ? -1 : b === '(root)' ? 1 : a.localeCompare(b); })
  .map(function (g, i) {
    const items = groups[g].map(function (d) {
      return '      <li><a class="doc" href="' + esc(enc(d.rel)) + '">' + esc(d.title) + '</a>' +
        '<span class="meta"><code>' + esc(d.file) + '</code> · updated ' + esc(d.updated) +
        ' · <a href="' + esc(d.source) + '">source</a></span></li>';
    }).join('\n');
    return '  <section class="card" style="border-top-color:' + accents[i % accents.length] + '">\n' +
      '    <h2>' + esc(g === '(root)' ? 'General' : g) + ' <span class="count">' + groups[g].length + '</span></h2>\n' +
      '    <ul>\n' + items + '\n    </ul>\n  </section>';
  }).join('\n');

const html = '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n' +
'<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>EV-Docs — EV project documentation</title>\n' +
'<link href="https://fonts.googleapis.com/css2?family=Urbanist:wght@400;500;600;700&family=Roboto+Mono:wght@500&display=swap" rel="stylesheet">\n' +
'<style>\n' +
':root{--navy:#0e1728;--primary:#282C3F;--secondary:#5F6470;--bg:#f4f5f8;--surface:#fff;--line:rgba(14,23,40,.10);--blue:#446CB3}\n' +
'*{box-sizing:border-box;margin:0;padding:0}\n' +
'body{font-family:Arial,Helvetica,sans-serif;background:var(--bg);color:var(--primary);font-size:14px;line-height:1.55}\n' +
'.topbar{height:60px;background:var(--navy);color:#fff;display:flex;align-items:center;gap:12px;padding:0 32px;font-family:Urbanist,Arial,sans-serif;font-weight:600;font-size:17px}\n' +
'.topbar .n{margin-left:auto;font-family:"Roboto Mono",monospace;font-size:11px;font-weight:500;color:rgba(255,255,255,.65)}\n' +
'main{max-width:980px;margin:0 auto;padding:32px}\n' +
'h1{font-family:Urbanist,Arial,sans-serif;font-weight:500;font-size:32px;line-height:40px;color:var(--navy)}\n' +
'.lede{color:var(--secondary);margin:6px 0 28px}\n' +
'.card{background:var(--surface);border-radius:12px;border-top:3px solid var(--blue);padding:20px 24px;margin-bottom:20px;box-shadow:0 1px 2px rgba(14,23,40,.05)}\n' +
'h2{font-family:Urbanist,Arial,sans-serif;font-weight:600;font-size:20px;color:var(--navy);margin-bottom:10px}\n' +
'.count{font-family:"Roboto Mono",monospace;font-size:11px;font-weight:500;background:rgba(14,23,40,.06);border-radius:99px;padding:2px 8px;vertical-align:middle}\n' +
'ul{list-style:none}li{padding:10px 0;border-top:1px solid var(--line)}li:first-child{border-top:0}\n' +
'a{color:var(--blue)}a.doc{font-weight:600;text-decoration:none;font-size:15px}a.doc:hover{text-decoration:underline}\n' +
'.meta{display:block;color:var(--secondary);font-size:12px;margin-top:2px}code{font-family:"Roboto Mono",monospace;font-size:11px}\n' +
'</style>\n</head>\n<body>\n<div class="topbar">EV-Docs<span class="n">' + docs.length + ' documents</span></div>\n<main>\n' +
'  <h1>EV project documentation</h1>\n' +
'  <p class="lede">All EV HTML documents: QA execution reports, trackers and more. Folders mirror the EV Google Drive folder.</p>\n' +
sections + '\n</main>\n</body>\n</html>\n';
fs.writeFileSync(path.join(ROOT, 'index.html'), html);

console.log('Indexed ' + docs.length + ' documents -> index.html, LINKS.csv');
