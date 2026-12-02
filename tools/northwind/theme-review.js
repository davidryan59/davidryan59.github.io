/* Northwind theme review. Copies the app into renders/, adds a theme loader,
   screenshots home and orders in light and dark for every theme in themes/,
   and writes a contact sheet to review and score them.
   Run: node tools/northwind/theme-review.js [version] [round]   (default v01, 1)
   A round's themes, in display order, come from themes/round-<n>.json.
   Opens as a file: renders/theme-review-<version>.html, with a fixed copy at
   renders/theme-review.html. */
const fs = require('fs');
const path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); }
catch (_) { ({ chromium } = require('../tiling-video/node_modules/playwright-core')); }

const version = process.argv[2] || 'v01';
const round = process.argv[3] || '1';
const here = __dirname;
const site = path.resolve(here, '../..');
const appSrc = path.join(site, 'app/northwind');
const out = path.join(here, 'renders', 'theme-review-' + version);
const appOut = path.join(out, 'app');
const shots = path.join(out, 'shots');
const all = require('./themes/themes.json');
const roundList = require('./themes/round-' + round + '.json');
const themes = roundList.themes.map(r => Object.assign({}, all.find(t => t.id === r.id), r));

function copyApp() {
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(path.join(appOut, 'themes'), { recursive: true });
  fs.mkdirSync(shots, { recursive: true });
  for (const f of ['app.js', 'data.js', 'model.js']) fs.copyFileSync(path.join(appSrc, f), path.join(appOut, f));
  // Each theme sits on the neutral stylesheet the app had before Bridge,
  // so a reserve theme looks as it did in its round.
  fs.copyFileSync(path.join(here, 'themes', 'base.css'), path.join(appOut, 'style.css'));
  fs.copyFileSync(path.join(site, 'assets/theme.js'), path.join(appOut, 'theme.js'));
  for (const t of themes) fs.copyFileSync(path.join(here, 'themes', t.file), path.join(appOut, 'themes', t.file));
  const list = JSON.stringify(themes.map(t => ({ id: t.id, name: t.name, file: t.file })));
  let html = fs.readFileSync(path.join(appSrc, 'index.html'), 'utf8');
  html = html
    .replace(/<link rel="(icon|apple-touch-icon)"[^>]*>\n/g, '')
    .replace(/<script data-goatcounter[\s\S]*?<\/script>\n/, '')
    .replace('../../assets/theme.js', 'theme.js')
    .replace('<link rel="stylesheet" href="style.css">',
      '<link rel="stylesheet" href="style.css">\n<script>\n' +
      '(function () {\n' +
      '  var THEMES = ' + list + ';\n' +
      '  var q = new URLSearchParams(location.search), id = q.get("t") || "01";\n' +
      '  var t = THEMES.find(function (x) { return x.id === id; }) || THEMES[0];\n' +
      '  document.write(\'<link rel="stylesheet" href="themes/\' + t.file + \'">\');\n' +
      '  if (q.get("m") === "light" || q.get("m") === "dark") document.documentElement.dataset.theme = q.get("m");\n' +
      '  if (q.get("shot")) return;\n' +
      '  addEventListener("DOMContentLoaded", function () {\n' +
      '    var s = document.createElement("select");\n' +
      '    s.className = "theme-pick"; s.setAttribute("aria-label", "Theme");\n' +
      '    s.innerHTML = THEMES.map(function (x) { return \'<option value="\' + x.id + \'"\' + (x.id === t.id ? " selected" : "") + ">" + x.id + " " + x.name + "</option>"; }).join("");\n' +
      '    s.onchange = function () { q.set("t", s.value); q.set("m", document.documentElement.dataset.theme); location.search = q.toString(); };\n' +
      '    document.body.appendChild(s);\n' +
      '  });\n' +
      '})();\n</script>\n' +
      '<style>.theme-pick{position:fixed;z-index:60;right:10px;bottom:72px;width:auto;min-height:0;padding:6px 8px;font:13px system-ui,sans-serif;color:#111;background:#fff;border:1px solid #999;border-radius:6px;box-shadow:0 4px 14px rgba(0,0,0,.25)}@media(min-width:761px){.theme-pick{bottom:12px}}</style>');
  fs.writeFileSync(path.join(appOut, 'index.html'), html);
}

async function shoot() {
  const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  const views = [['home', ''], ['orders', '#/orders']];
  try {
    for (const t of themes) for (const mode of ['light', 'dark']) {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
      await ctx.addInitScript(m => localStorage.setItem('theme', m), mode);
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      for (const [view, hash] of views) {
        const url = 'file://' + path.join(appOut, 'index.html') + '?t=' + t.id + '&shot=1' + hash;
        await page.goto(url);
        await page.waitForFunction(() => document.querySelector('#main .page'));
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(250);
        const file = t.id + '-' + view + '-' + mode + '.jpg';
        await page.screenshot({ path: path.join(shots, file), type: 'jpeg', quality: 86 });
        process.stdout.write('\r' + t.id + ' ' + t.name + ' ' + view + ' ' + mode + '        ');
      }
      if (errors.length) console.log('\n' + t.id + ' errors: ' + errors.join('; '));
      await ctx.close();
    }
  } finally { await browser.close(); }
  console.log('\nshots done');
}

function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

function sheet() {
  const dir = 'theme-review-' + version;
  const live = (t, m, hash) => dir + '/app/index.html?t=' + t.id + '&m=' + m + (hash || '');
  const cell = (t, view, mode) => {
    const src = dir + '/shots/' + t.id + '-' + view + '-' + mode + '.jpg';
    return '<figure class="shot" data-view="' + view + '" data-mode="' + mode + '"><a href="' + live(t, mode, view === 'orders' ? '#/orders' : '') + '" target="_blank">' +
      '<img src="' + src + '" alt="' + esc(t.name + ', ' + view + ', ' + mode) + '" loading="lazy" width="1440" height="900"></a>' +
      '<figcaption>' + (view === 'home' ? 'Home' : 'Orders') + ', ' + mode + ' · <a href="' + src + '" target="_blank">full size</a></figcaption></figure>';
  };
  const body = themes.map(t =>
    '<section class="theme" id="t' + t.id + '" data-id="' + t.id + '" data-name="' + esc(t.name) + '">' +
    '<header><h2><span class="id">' + t.id + '</span> ' + esc(t.name) + '</h2>' +
    '<div class="score" role="group" aria-label="Score for ' + esc(t.name) + '">' + [1, 2, 3, 4, 5].map(n => '<button type="button" data-n="' + n + '">' + n + '</button>').join('') + '</div></header>' +
    '<p class="line">' + esc(t.line) + '</p>' +
    (t.said ? '<p class="said"><b>You said</b> ' + esc(t.said) + '</p>' : '') +
    (t.changed ? '<p class="changed"><b>Changed</b> ' + esc(t.changed) + '</p>' : '') +
    '<p class="meta"><b>Draws on</b> ' + esc(t.ref) + ' · <b>Type</b> ' + esc(t.fonts) + ' · <b>Weight</b> ' + esc(t.weight) + ' · <b>Open live</b> <a href="' + live(t, 'light') + '" target="_blank">light</a>, <a href="' + live(t, 'dark') + '" target="_blank">dark</a></p>' +
    '<div class="grid">' + cell(t, 'home', 'light') + cell(t, 'home', 'dark') + cell(t, 'orders', 'light') + cell(t, 'orders', 'dark') + '</div>' +
    '<label class="note">Note <input type="text" placeholder="What to keep or change"></label>' +
    '</section>').join('\n');
  const html = `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Northwind themes – round ${round}</title>
<style>
:root { color-scheme: light dark; --bg: #f4f4f2; --card: #fff; --ink: #1c1d1f; --muted: #686b70; --rule: #dedfdc; --accent: #1552a1; --on: #fff; }
@media (prefers-color-scheme: dark) { :root { --bg: #121314; --card: #1b1c1e; --ink: #e8e9ea; --muted: #9a9ca0; --rule: #2e3033; --accent: #8ab4ec; --on: #0d1117; } }
* { box-sizing: border-box; }
body { margin: 0; background: var(--bg); color: var(--ink); font: 15px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; }
a { color: var(--accent); }
.top { position: sticky; top: 0; z-index: 5; background: color-mix(in srgb, var(--bg) 92%, transparent); backdrop-filter: blur(8px); border-bottom: 1px solid var(--rule); padding: 12px 16px; }
.top h1 { margin: 0 0 6px; font-size: 1.25rem; }
.row { display: flex; flex-wrap: wrap; gap: 6px 14px; align-items: center; }
.views button, .tools button { font: inherit; font-size: 0.85rem; padding: 4px 10px; border-radius: 999px; border: 1px solid var(--rule); background: var(--card); color: var(--ink); cursor: pointer; }
.views button[aria-pressed="true"] { background: var(--accent); color: var(--on); border-color: var(--accent); }
.jump { display: flex; flex-wrap: wrap; gap: 4px 10px; margin-top: 6px; font-size: 0.85rem; }
.jump a { text-decoration: none; white-space: nowrap; }
.jump a .n { color: var(--muted); margin-right: 3px; }
.jump a.scored::after { content: attr(data-score); margin-left: 3px; font-size: 0.75rem; font-weight: 700; color: var(--on); background: var(--accent); border-radius: 6px; padding: 0 5px; }
.intro { max-width: 980px; padding: 16px; margin: 0 auto; color: var(--muted); }
.intro p { margin: 0 0 8px; }
main { padding: 0 16px 60px; max-width: 2400px; margin: 0 auto; }
.theme { background: var(--card); border: 1px solid var(--rule); border-radius: 12px; padding: 14px 16px 16px; margin: 0 0 20px; scroll-margin-top: 120px; }
.theme header { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; }
.theme h2 { margin: 0; font-size: 1.2rem; margin-right: auto; }
.theme h2 .id { color: var(--muted); font-variant-numeric: tabular-nums; margin-right: 4px; }
.line { margin: 4px 0 2px; }
.said, .changed { margin: 2px 0; font-size: 0.88rem; }
.said b, .changed b { font-weight: 600; }
.changed { color: var(--accent); }
.meta { margin: 4px 0 12px; font-size: 0.85rem; color: var(--muted); }
.meta b { color: var(--ink); font-weight: 600; }
.score { display: flex; gap: 4px; }
.score button { width: 34px; height: 30px; font: inherit; font-weight: 600; border: 1px solid var(--rule); border-radius: 8px; background: var(--bg); color: var(--ink); cursor: pointer; }
.score button.on { background: var(--accent); color: var(--on); border-color: var(--accent); }
.grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
body[data-view="light"] .shot[data-mode="dark"], body[data-view="dark"] .shot[data-mode="light"],
body[data-view="home"] .shot[data-view="orders"], body[data-view="orders"] .shot[data-view="home"] { display: none; }
.shot { margin: 0; min-width: 0; }
.shot img { display: block; width: 100%; height: auto; border-radius: 6px; border: 1px solid var(--rule); }
.shot figcaption { font-size: 0.8rem; color: var(--muted); margin-top: 4px; }
.note { display: flex; gap: 8px; align-items: center; margin-top: 10px; font-size: 0.85rem; color: var(--muted); }
.note input { flex: 1; font: inherit; font-size: 0.9rem; padding: 6px 8px; border: 1px solid var(--rule); border-radius: 8px; background: var(--bg); color: var(--ink); }
@media (max-width: 640px) { .grid, body:not([data-view="all"]) .grid { grid-template-columns: 1fr; } .top { position: static; } }
</style>
</head>
<body data-view="all">
<div class="top">
  <h1>Northwind themes – round ${round}, ${themes.length} themes</h1>
  <div class="row">
    <div class="views row" role="group" aria-label="Show">
      <button type="button" data-v="all" aria-pressed="true">All, 2×2</button>
      <button type="button" data-v="light">Light only</button>
      <button type="button" data-v="dark">Dark only</button>
      <button type="button" data-v="home">Home only</button>
      <button type="button" data-v="orders">Orders only</button>
    </div>
    <div class="tools row"><button type="button" id="copy">Copy my scores</button><span id="copied" class="muted"></span></div>
  </div>
  <nav class="jump" aria-label="Themes">${themes.map(t => '<a href="#t' + t.id + '" data-id="' + t.id + '"><span class="n">' + t.id + '</span>' + esc(t.name) + '</a>').join('')}</nav>
</div>
<div class="intro">
  <p>Each theme is the real Northwind app with one extra stylesheet, so every screen holds real data. Click a screenshot to open that view live. A theme picker sits in the live app's bottom-right corner, and the ◐ button switches light and dark.</p>
  ${roundList.intro ? '<p>' + esc(roundList.intro) + '</p>' : ''}
  <p>Score each theme from 1 to 5 and add a note. Scores stay in this browser. <b>Copy my scores</b> puts them all on the clipboard to paste back. Built ${new Date().toISOString().slice(0, 10)}, version ${version}.</p>
</div>
<main>
${body}
</main>
<script>
(function () {
  var KEY = 'northwind-theme-review-r${round}-${version}';
  var data = {};
  try {
    data = JSON.parse(localStorage.getItem(KEY)) || null;
    if (!data) {
      var older = Object.keys(localStorage).filter(function (k) { return k.indexOf('northwind-theme-review-r${round}-') === 0 && k < KEY; }).sort().pop();
      data = older ? JSON.parse(localStorage.getItem(older)) || {} : {};
    }
  } catch (e) { data = data || {}; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {} }
  document.querySelectorAll('.theme').forEach(function (sec) {
    var id = sec.dataset.id, d = data[id] || (data[id] = {});
    var buttons = sec.querySelectorAll('.score button'), input = sec.querySelector('.note input');
    function paint() {
      buttons.forEach(function (b) { b.classList.toggle('on', +b.dataset.n === d.score); b.setAttribute('aria-pressed', +b.dataset.n === d.score); });
      var j = document.querySelector('.jump a[data-id="' + id + '"]');
      j.classList.toggle('scored', !!d.score); j.dataset.score = d.score || '';
    }
    buttons.forEach(function (b) { b.onclick = function () { d.score = d.score === +b.dataset.n ? 0 : +b.dataset.n; save(); paint(); }; });
    input.value = d.note || '';
    input.oninput = function () { d.note = input.value; save(); };
    paint();
  });
  document.querySelectorAll('.views button').forEach(function (b) {
    b.onclick = function () {
      document.body.dataset.view = b.dataset.v;
      document.querySelectorAll('.views button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
    };
  });
  document.getElementById('copy').onclick = function () {
    var lines = [].map.call(document.querySelectorAll('.theme'), function (sec) {
      var d = data[sec.dataset.id] || {};
      return sec.dataset.id + ' ' + sec.dataset.name + ' – ' + (d.score || '–') + (d.note ? ' – ' + d.note : '');
    });
    var text = 'Northwind themes round ${round} (${version}) scores\\n' + lines.join('\\n');
    var done = function () { document.getElementById('copied').textContent = 'Copied'; };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, function () { prompt('Copy these scores', text); });
    else prompt('Copy these scores', text);
  };
})();
</script>
</body>
</html>
`;
  fs.writeFileSync(path.join(here, 'renders', dir + '.html'), html);
  fs.writeFileSync(path.join(here, 'renders', 'theme-review.html'), html);
  console.log('sheet: ' + path.join(here, 'renders', dir + '.html'));
}

(async () => {
  copyApp();
  if (!process.env.SHEET_ONLY) await shoot();
  sheet();
})();
