/* Draws every share card's pictures, with no words on them, into
   tools/social-cards/renders/pictures/, and lists them in manifest.js there.
   The editor (editor.html) and the renderer (compose-render.js) put the
   words on top, as card-settings.js says.

   Run from anywhere: node tools/social-cards/pictures.js [card ...]
   With no names it draws every card's pictures. A run for some cards keeps
   the others' entries in the manifest.

   Each picture is one of three kinds:
     object  a thing on a transparent ground, such as a solid or a diagram,
             saved as PNG at its own size
     scene   a picture that fills the card, saved as JPEG at 1200 x 630
     logo    an app's branded name, on a transparent ground
   Everything is drawn at twice the card's pixels, so a picture can be
   zoomed a little and stay sharp.

   It needs Playwright's Chromium (or Google Chrome), a network connection
   for the audits' bytecode, and pdftoppm (Poppler) for the papers. WebGL
   runs in SwiftShader, so no graphics card is needed. */
const fs = require('fs'), path = require('path'), os = require('os');
const { execFileSync } = require('child_process');
const { ROOT, serve, launch } = require('./shoot');

const OUT = path.join(__dirname, 'renders', 'pictures');
const MANIFEST = path.join(OUT, 'manifest.js');
const DPR = 2;
const routes = {};
let base, browser;
const manifest = readManifest();

function readManifest() {
  try { return JSON.parse(fs.readFileSync(MANIFEST, 'utf8').replace(/^[^{]*/, '').replace(/;\s*$/, '')); }
  catch (e) { return {}; }
}
function writeManifest() {
  fs.writeFileSync(MANIFEST, '/* Written by pictures.js. Each card\'s pictures: file, size in card pixels, kind. */\n' +
    'window.SHARE_PICTURES = ' + JSON.stringify(manifest, null, 1) + ';\n');
}
function record(card, variant, file, w, h, kind) {
  (manifest[card] = manifest[card] || {})[variant] = { file, w: Math.round(w), h: Math.round(h), kind };
  console.log('  ' + card + '/' + variant + ': ' + file + ' ' + Math.round(w) + ' x ' + Math.round(h) + ' ' + kind);
}

async function newPage(opts = {}) {
  const ctx = await browser.newContext({
    viewport: { width: opts.w || 1200, height: opts.h || 630 }, deviceScaleFactor: DPR,
    colorScheme: opts.scheme || 'dark', reducedMotion: 'no-preference'
  });
  const page = await ctx.newPage();
  await page.route('**/gc.zgo.at/**', r => r.abort());
  if (opts.theme) await page.addInitScript(t => localStorage.setItem('theme', t), opts.theme);
  page.on('pageerror', e => console.log('    page error: ' + e.message));
  return page;
}
async function done(page) { await page.context().close(); }

// A page held in memory, served beside the repository.
async function htmlPage(name, html, opts) {
  routes['/__pic/' + name + '.html'] = html;
  const page = await newPage(opts);
  await page.goto(base + '/__pic/' + name + '.html');
  await page.waitForFunction(() => document.body.dataset.ready === '1', null, { timeout: 60000 });
  return page;
}

// A whole-card scene, as JPEG.
async function scene(page, card, variant) {
  const file = card + '-' + variant + '.jpg';
  await page.screenshot({ path: path.join(OUT, file), type: 'jpeg', quality: 92 });
  record(card, variant, file, 1200, 630, 'scene');
}
// One element on a transparent ground, as PNG at its own size.
async function object(page, selector, card, variant, kind) {
  const file = card + '-' + variant + '.png';
  const el = page.locator(selector).first();
  const box = await el.boundingBox();
  await el.screenshot({ path: path.join(OUT, file), omitBackground: true });
  record(card, variant, file, box.width, box.height, kind || 'object');
}

const HEAD = '<!DOCTYPE html><html><head><meta charset="UTF-8"><style>html, body { margin: 0; background: transparent; } ' +
  'body { width: 1200px; height: 630px; overflow: hidden; position: relative; }</style>';
// Every rule that clears an app's own backgrounds, so its picture can be
// cut out onto a transparent ground.
const CLEAR = 'html, body, body *:not(canvas):not(svg):not(svg *) { background: transparent !important; box-shadow: none !important; } ' +
  'body *::before, body *::after { display: none !important; }';

/* ------------------------------------------------------------ explorers */

const CAPTURES = {};

CAPTURES.e8 = async () => {
  const page = await newPage({ theme: 'dark' });
  await page.goto(base + '/app/e8/#v=coxeter&s=coxeter&pause=1', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__e8Explorer);
  await page.addStyleTag({ content: `
    .topbar, .control-panel, .details, .display-controls, .view-controls,
    .gesture-hint, .stage-status, .hover-card { display: none !important; }
    html, body { width: 1200px !important; height: 630px !important; overflow: hidden !important; }
    .workspace { position: absolute !important; inset: 0 !important; display: block !important; height: 630px !important; }
    .stage { position: absolute !important; inset: 0 !important; width: 1200px !important; height: 630px !important; }
    #viewer { inset: 0 !important; width: 1200px !important; height: 630px !important; }
    ${CLEAR}` });
  await page.evaluate(() => window.dispatchEvent(new Event('resize')));
  await page.waitForTimeout(600);
  await object(page, 'body', 'e8', 'roots');
  await done(page);
};

CAPTURES.noble = async () => {
  const page = await newPage({ theme: 'dark' });
  await page.goto(base + '/app/noble/#I-2', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => document.getElementById('loading').hidden);
  await page.click('[data-spin="false"]');
  await page.addStyleTag({ content: `
    .topbar, .catalogue, .details, .display-controls, .face-controls,
    .render-controls, .view-controls, .gesture-hint { display: none !important; }
    html, body { width: 1200px !important; height: 630px !important; overflow: hidden !important; }
    .workspace { position: absolute !important; inset: 0 !important; display: block !important; height: 630px !important; }
    .stage { position: absolute !important; inset: 0 !important; width: 1200px !important; height: 630px !important; }
    #viewer { left: 0 !important; width: 1200px !important; }
    ${CLEAR}` });
  await page.evaluate(() => window.dispatchEvent(new Event('resize')));
  await page.waitForTimeout(800);
  await object(page, 'body', 'noble', 'solid');
  await done(page);
};

CAPTURES.leech = async () => {
  const page = await newPage({ theme: 'dark' });
  await page.goto(base + '/app/leech/#ui=0&z=1.250&pan=0.000,0.000&s=1.10', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__leechExplorer);
  await page.addStyleTag({ content: '.show-controls { display: none !important; } ' + CLEAR });
  await page.mouse.move(1190, 620);
  await page.waitForTimeout(2800);
  await object(page, 'body', 'leech', 'lattice');
  await done(page);
};

CAPTURES.nonrup = async () => {
  const page = await newPage();
  await page.goto(base + '/app/nonrup/#stellated', { waitUntil: 'networkidle' });
  await page.click('#cut');
  await page.waitForTimeout(700);
  await page.click('#push');
  await page.waitForTimeout(2600);
  await page.addStyleTag({ content: `
    .topbar, footer, .shapes, .steps, .fit-panel, .scene-copy, .scene-tip, .view-reset { display: none !important; }
    html, body { width: 1200px !important; height: 630px !important; overflow: hidden !important; }
    body { display: block !important; }
    .stage { position: absolute !important; inset: 0 !important; display: block !important; }
    .play { position: absolute !important; inset: 0 !important; display: block !important; }
    .scene-card { position: absolute !important; inset: 0 !important; }
    ${CLEAR}` });
  await page.evaluate(() => window.dispatchEvent(new Event('resize')));
  await page.waitForTimeout(600);
  await object(page, 'body', 'nonrup', 'jam');
  await done(page);
};

CAPTURES.hyperbolic = async () => {
  const page = await newPage({ scheme: 'light' });
  await page.goto(base + '/app/hyperbolic/#m=poincare&t=7,3&s=tiles&c=many&e=2&sh=70&bg=none');
  await page.addStyleTag({ content: '.card { display: none !important; } ' + CLEAR });
  await page.waitForTimeout(1800);
  await object(page, 'body', 'hyperbolic', 'disk');
  await done(page);
};

CAPTURES['traffic-sim'] = async () => {
  const page = await newPage();
  await page.goto(base + '/app/traffic-sim/#length=2000&lanes=2&extra=1&keep=1&density=60&av=10&selfish=20&speed=1&colour=type&camera=top&seed=11');
  await page.waitForFunction(() => window.trafficSim);
  await page.click('#run');
  await page.evaluate(() => { const { ring } = window.trafficSim; while (ring.time < 900) ring.step(); });
  await page.addStyleTag({ content: '.controls, .numbers, .map-tools, .gesture-hint, .title { display: none !important; }' });
  await page.evaluate(() => window.dispatchEvent(new Event('resize')));
  await page.waitForTimeout(300);
  // The queue before the lane drop, with the straight along the bottom and
  // the bend at the right, as on the first card.
  await page.evaluate(() => {
    const { view, goal } = window.trafficSim, o = view.oval;
    const H = 630, k = 0.6 / 1.3 * 1.1;
    const dist = k * H / (2 * Math.tan(20 * Math.PI / 180));
    const bend = 1080 - (o.R + o.half + 12) / k;
    const aim = { x: (bend - 600) * k - o.S / 2, z: 221 * k - o.R, yaw: Math.PI, dist, pitch: Math.PI / 2 };
    Object.assign(goal, aim);
    Object.assign(view.cam, aim, { follow: null });
  });
  await page.waitForTimeout(450);
  await scene(page, 'traffic-sim', 'road');
  await done(page);
};

CAPTURES['roll-shapes'] = async () => {
  const [A, B] = [182, 51], PEN = 1, ROUND = 0.5;
  const page = await htmlPage('roll-shapes', HEAD + `</head><body>
<canvas id="c" width="1200" height="1200" style="position:absolute;left:300px;top:15px;width:600px;height:600px"></canvas>
<script type="module">
  import { buildShape, bounds } from '/app/roll-shapes/shapes.js';
  import { formulaPoses } from '/app/roll-shapes/rolling.js';
  const size = 120 * ${B} / ${A};
  const outer = buildShape('polygon', { sides: 7, round: ${ROUND}, bulge: 0 }, 120), inner = buildShape('circle', {}, size);
  const { poses, count } = formulaPoses(outer, inner, ${B}, { maxPoses: ${B} * 1500 });
  const ctx = document.getElementById('c').getContext('2d');
  const b = bounds(outer), k = Math.min(1160 / (b.maxY - b.minY), 1160 / (b.maxX - b.minX));
  const cx = 600 - k * (b.minX + b.maxX) / 2, cy = 600 + k * (b.minY + b.maxY) / 2;
  const X = x => cx + k * x, Y = y => cy - k * y;
  let mid = 0, low = Infinity;
  for (let i = 0; i < outer.n; i++) {
    const j = (i + 1) % outer.n;
    if (outer.x[i] * outer.x[j] > 0) continue;
    const t = outer.x[i] === outer.x[j] ? 0 : -outer.x[i] / (outer.x[j] - outer.x[i]), y = outer.y[i] + t * (outer.y[j] - outer.y[i]);
    if (y < low) { low = y; mid = outer.cum[i] + t * outer.len[i]; }
  }
  const angle = (mid % size) / size * Math.PI * 2, radius = ${PEN} * size / (Math.PI * 2);
  const penX = radius * Math.cos(angle), penY = radius * Math.sin(angle), parts = 490;
  ctx.lineWidth = 1.9; ctx.lineJoin = 'round';
  for (let s = 0; s < parts; s++) {
    ctx.strokeStyle = 'hsl(' + (s / parts * 7 % 1) * 360 + ' 90% 62%)';
    ctx.beginPath();
    const a = Math.floor(s / parts * (count - 1)), e = Math.floor((s + 1) / parts * (count - 1));
    for (let i = a; i <= e; i++) {
      const p = i * 4, x = poses[p] * penX - poses[p + 1] * penY + poses[p + 2], y = poses[p + 1] * penX + poses[p] * penY + poses[p + 3];
      if (i === a) ctx.moveTo(X(x), Y(y)); else ctx.lineTo(X(x), Y(y));
    }
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(235,232,222,0.55)'; ctx.lineWidth = 3;
  ctx.beginPath();
  for (let v = 0; v < outer.n; v++) ctx.lineTo(X(outer.x[v]), Y(outer.y[v]));
  ctx.closePath(); ctx.stroke();
  document.body.dataset.ready = '1';
</script></body></html>`);
  await object(page, '#c', 'roll-shapes', 'curve');
  await done(page);
};

// The Dragon preset from app/fractal/presets.js, coloured by order, as on
// the Fractal Explorer card David chose on 2026-11-30.
CAPTURES.fractal = async () => {
  const page = await htmlPage('fractal', HEAD + `</head><body>
<canvas id="c" width="1200" height="1200" style="position:absolute;left:300px;top:15px;width:600px;height:600px"></canvas>
<script>
  var MAPS = [[0.5, 0.5, -0.5, 0.5, -0.5, 0], [-0.5, 0.5, -0.5, -0.5, 0.5, 0]];
  function hsl(h, s, l) {
    var a = s * Math.min(l, 1 - l);
    function f(n) { var k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }
    return [f(0), f(8), f(4)];
  }
  var ORDER = []; for (var i = 0; i < 256; i++) ORDER.push(hsl(i / 255 * 225, .78, .56));
  function sample(n, tiny, each) {
    for (var s = 0; s < n; s++) {
      var A = 1, B = 0, C = 0, D = 1, E = 0, F = 0, lo = 0, w = 1, depth = 0;
      while (true) {
        var j = Math.random() < 0.5 ? 0 : 1, m = MAPS[j];
        var a = A * m[0] + C * m[1], b = B * m[0] + D * m[1], c = A * m[2] + C * m[3], d = B * m[2] + D * m[3];
        E = A * m[4] + C * m[5] + E; F = B * m[4] + D * m[5] + F; A = a; B = b; C = c; D = d;
        lo += w * j / 2; w /= 2; depth++;
        if (Math.abs(A) + Math.abs(B) + Math.abs(C) + Math.abs(D) < tiny || depth > 60) break;
      }
      each(E, F, lo + w / 2);
    }
  }
  var xs = [], ys = [];
  sample(40000, 1e-3, function (x, y) { xs.push(x); ys.push(y); });
  var N = 1200, M = 24, best = null;
  for (var deg = 0; deg <= 25; deg += 0.5) {
    var t = deg * Math.PI / 180, c = Math.cos(t), sn = Math.sin(t), b = [Infinity, -Infinity, Infinity, -Infinity];
    for (i = 0; i < xs.length; i++) {
      var x = xs[i] * c - ys[i] * sn, y = xs[i] * sn + ys[i] * c;
      b[0] = Math.min(b[0], x); b[1] = Math.max(b[1], x); b[2] = Math.min(b[2], y); b[3] = Math.max(b[3], y);
    }
    var sc = Math.min((N - 2 * M) / (b[1] - b[0]), (N - 2 * M) / (b[3] - b[2]));
    if (!best || sc > best.s) best = { t: t, b: b, s: sc };
  }
  var s = best.s, bb = best.b, cosT = Math.cos(best.t), sinT = Math.sin(best.t);
  var cx = N / 2 - (bb[0] + bb[1]) / 2 * s, cy = N / 2 + (bb[2] + bb[3]) / 2 * s;
  var ctx = document.getElementById('c').getContext('2d'), img = ctx.createImageData(N, N), px = img.data;
  sample(2400000, 0.6 / s, function (x0, y0, frac) {
    var x = x0 * cosT - y0 * sinT, y = x0 * sinT + y0 * cosT, X = (cx + x * s) | 0, Y = (cy - y * s) | 0;
    if (X >= 0 && X < N && Y >= 0 && Y < N) { var o = (Y * N + X) * 4, col = ORDER[Math.min(255, (frac * 256) | 0)]; px[o] = col[0]; px[o + 1] = col[1]; px[o + 2] = col[2]; px[o + 3] = 255; }
  });
  ctx.putImageData(img, 0, 0);
  document.body.dataset.ready = '1';
</script></body></html>`);
  await object(page, '#c', 'fractal', 'dragon');
  await done(page);
};

/* ---------------------------------------------------------------- games */

CAPTURES.sieve = async () => {
  // The board on its own: ten wide, 0 to 99, with 2, 3, 5 and 7 chosen.
  function board(id, cols, chosen, w, h, rows, framed) {
    return HEAD + `<style>
  #wrap { position: absolute; left: 0; top: 0; width: ${w}px; height: ${h}px; overflow: hidden; ${framed ? 'border-radius: 18px;' : ''} }
  #clip { position: absolute; left: 0; top: 0; width: ${w}px; height: ${h}px; overflow: hidden; }
  canvas { position: absolute; left: 0; top: 0; width: ${w}px; height: ${h}px; display: block; }
</style></head><body><div id="wrap"><div id="clip"><canvas id="b"></canvas></div></div>
<script src="/app/sieve/model.js"></script><script src="/app/sieve/board.js"></script>
<script>
  var cv = document.getElementById('b'), model = new Sieve.Model();
  ${JSON.stringify(chosen)}.forEach(function (p) { model.choose(p); });
  var board = new Sieve.Board(cv, model, {});
  board.setTheme(true); board.resize(); board.width = ${cols}; board.fit(${rows || 0}); board.render();
  // The board draws the next row into its 12px bottom margin, so a ten-row
  // board is cut off just below row ten, and its frame grows by the margin.
  var wrap = document.getElementById('wrap');
  wrap.style.background = Sieve.css(board.theme.board);
  if (${rows || 0}) {
    var tall = Math.round(12 + ${rows || 0} * board.size);
    document.getElementById('clip').style.height = tall + 'px';
    wrap.style.height = (tall + 12) + 'px';
  }
  setTimeout(function () { document.body.dataset.ready = '1'; }, 600);
</script></body></html>`;
  }
  let page = await htmlPage('sieve-board', board('board', 10, [2, 3, 5, 7], 480, 480, 10, true));
  await object(page, '#wrap', 'sieve', 'board');
  await done(page);
  page = await htmlPage('sieve-wide', board('wide', 30, [2, 3, 5, 7, 11, 13, 17, 19], 1200, 630, 0, false));
  await scene(page, 'sieve', 'wide');
  await done(page);
};

CAPTURES.smash = async () => {
  // The screen, broken by two half-strength blows, the hammer over the second.
  function screen(sw, sh, monitor) {
    const HITS = [[0.3, 0.38, 5], [0.66, 0.58, 30]];
    return HEAD + `<style>
  .part { position: absolute; display: block; }
  .bezel { background: linear-gradient(#2c2f36, #1f2127); border-radius: 16px; box-shadow: inset 0 0 0 1.5px #3a3e47; }
  .neck { background: linear-gradient(90deg, #23262c, #33363e, #23262c); }
  .foot { background: linear-gradient(#34373f, #1d1f24); border-radius: 8px 8px 4px 4px; }
  #hammer { position: absolute; left: 0; top: 0; width: 130px; height: 150px; transform-origin: 110px 140px; z-index: 5;
            filter: drop-shadow(0 6px 8px rgba(0, 0, 0, 0.5)); }
  #all { position: absolute; left: 0; top: 0; }
</style></head><body><div id="all">
<div class="part neck" id="neck"></div><div class="part foot" id="foot"></div><div class="part bezel" id="bezel"></div>
<canvas class="part" id="screen"></canvas><svg id="hammer" viewBox="0 0 130 150"></svg></div>
<script src="/app/smash/scenes.js"></script><script src="/app/smash/damage.js"></script><script src="/app/smash/hands.js"></script>
<script>
  var MON = ${monitor}, B = MON ? 14 : 0, sw = ${sw}, sh = ${sh}, standH = MON ? 70 : 0, pad = MON ? 60 : 0;
  function place(id, x, y, w, h) { var el = document.getElementById(id); el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.width = w + 'px'; el.style.height = h + 'px'; return el; }
  // Room above and right for the raised hammer.
  var ox = 0, oy = MON ? pad : 0, w = sw + 2 * B;
  place('all', 0, 0, w + pad, oy + sh + 2 * B + standH);
  if (MON) {
    place('bezel', ox, oy, w, sh + 2 * B);
    place('neck', ox + w / 2 - 22, oy + sh + 2 * B - 4, 44, standH - 10);
    place('foot', ox + w / 2 - 110, oy + sh + 2 * B + standH - 16, 220, 16);
  } else { ['bezel', 'neck', 'foot'].forEach(function (id) { document.getElementById(id).style.display = 'none'; }); }
  var sx = ox + B, sy = oy + B, cv = place('screen', sx, sy, sw, sh);
  cv.width = sw * 2; cv.height = sh * 2;
  document.getElementById('hammer').innerHTML = Smash.Hands.BARE_HAMMER;
  var W = 1778, H = 1000, k = Math.max(sw / W, sh / H), HITS = ${JSON.stringify(HITS)};
  var ctx = cv.getContext('2d');
  ctx.setTransform(2 * k, 0, 0, 2 * k, (sw - W * k), (sh - H * k));
  var scene = Smash.scenes.filter(function (s) { return s.id === 'synthwave'; })[0];
  Smash.drawPicture(ctx, W, H, { scene: scene, seed: 1, device: 'monitor', time: new Date(2026, 8, 26, 10, 42) });
  var glass = Smash.Damage.glass(W, H, { radius: 4 });
  var hits = HITS.map(function (h, i) {
    return Smash.Damage.make({ x: h[0] * W, y: h[1] * H, W: W, H: H, seed: h[2], t0: 0, device: 'monitor',
                               px: 0.3, strength: 0.5, first: i === 0, glass: glass });
  });
  var env = { k: k, dpr: 2, zoom: 1, still: true };
  Smash.Damage.drawLCD(ctx, hits, 30, env);
  Smash.Damage.drawGlass(ctx, hits, 30, env);
  var el = document.getElementById('hammer'), b = MON ? 1.35 : 2, last = HITS[HITS.length - 1];
  var x = sx + (last[0] * W * k + (sw - W * k) / 2) + 14, y = sy + (last[1] * H * k + (sh - H * k) / 2) - 10;
  el.style.transform = 'translate(' + (x - 110 - b * (15.5 - 110)) + 'px,' + (y - 140 - b * (58.3 - 140)) + 'px) rotate(22deg) scale(' + b + ')';
  document.body.dataset.ready = '1';
</script></body></html>`;
  }
  let page = await htmlPage('smash-monitor', screen(560, 315, true));
  await object(page, '#all', 'smash', 'monitor');
  await done(page);
  page = await htmlPage('smash-screen', screen(1200, 630, false));
  await scene(page, 'smash', 'screen');
  await done(page);
  // The title screen's heading, as the game draws it.
  page = await htmlPage('smash-logo', HEAD + `<style>
  h2 { position: absolute; left: 0; top: 0; margin: 0; padding: 4px 18px 14px 4px; white-space: nowrap;
       font: italic 900 96px/1.05 "Arial Black", "Helvetica Neue", Impact, sans-serif; color: #ffce2e;
       text-shadow: 5px 5px 0 #b3001b, 10px 10px 0 rgba(0, 0, 0, 0.5); }
</style></head><body><h2 id="logo">SMASH<br>SCREEN</h2><script>document.fonts.ready.then(function () { document.body.dataset.ready = '1'; });</script></body></html>`);
  await object(page, '#logo', 'smash', 'logo', 'logo');
  await done(page);
};

CAPTURES.pentrys = async () => {
  // The inside of the game's well: the stack, the falling X and its glow,
  // drawn by the game's own app/pentrys/draw.js in its dark theme.
  function well(S, s, rows, framed) {
    const W = S.cols * s, H = rows * s;
    return HEAD + `<style>
  #well { position: absolute; left: 0; top: 0; width: ${W}px; height: ${H}px; overflow: hidden; background: linear-gradient(#151b3d, #0a0d20);
          ${framed ? 'border-radius: 18px; box-shadow: inset 0 0 0 1.5px #2a3260;' : ''} }
  canvas { position: absolute; display: block; }
</style></head><body><div id="well"><canvas id="dots"></canvas></div>
<script src="/app/pentrys/pieces.js"></script><script src="/app/pentrys/config.js"></script><script src="/app/pentrys/rules.js"></script>
<script src="/app/pentrys/title.js"></script><script src="/app/pentrys/draw.js"></script>
<script>
  var P = Pentrys, Pieces = P.Pieces, Draw = P.Draw, S = ${JSON.stringify(S)};
  var s = ${s}, W = ${W}, H = ${H}, DPR = 2, well = document.getElementById('well');
  Draw.setTheme(false);
  function canvas(x, y) { var cv = document.createElement('canvas'); cv.style.left = x + 'px'; cv.style.top = y + 'px'; well.appendChild(cv); return cv; }
  function px(c) { return c * s; }
  function py(r) { return H - (r + 1) * s; }
  var dots = document.getElementById('dots');
  dots.width = W * DPR; dots.height = H * DPR; dots.style.width = W + 'px'; dots.style.height = H + 'px';
  var dc = dots.getContext('2d'); dc.scale(DPR, DPR); dc.fillStyle = 'rgba(170,190,255,0.16)';
  for (var c = 1; c < S.cols; c++) for (var r = 0; py(r) > 0; r++) { dc.beginPath(); dc.arc(px(c), py(r), 1.6, 0, Math.PI * 2); dc.fill(); }
  var seed = S.seed >>> 0 || 1;
  function rand() { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  // Tile the stack with pieces of 3 to 5 squares, by backtracking. No two
  // touching pieces share a shape, and no move leaves a pocket under three
  // cells, which no piece could fill.
  var shapes = Pieces.SHAPES.filter(function (n) { return Pieces.SHAPE[n].size >= 3; });
  var owner = S.heights.map(function () { return []; }), placed = [];
  function inside(c, r) { return c >= 0 && c < S.cols && r >= 0 && r < S.heights[c]; }
  function firstEmpty() {
    for (var r = 0; r < 5; r++) for (var c = 0; c < S.cols; c++) if (inside(c, r) && owner[c][r] == null) return [c, r];
    return null;
  }
  function fits(shape, o, at) {
    var cells = Pieces.shapeCells(shape, o), a = cells[0];
    cells.forEach(function (q) { if (q[1] > a[1] || (q[1] === a[1] && q[0] < a[0])) a = q; });
    var out = cells.map(function (q) { return [at[0] + q[0] - a[0], at[1] - (q[1] - a[1])]; });
    for (var i = 0; i < out.length; i++) if (!inside(out[i][0], out[i][1]) || owner[out[i][0]][out[i][1]] != null) return null;
    for (i = 0; i < out.length; i++) {
      var n = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (var k = 0; k < 4; k++) {
        var x = out[i][0] + n[k][0], y = out[i][1] + n[k][1];
        if (inside(x, y) && owner[x][y] != null && placed[owner[x][y]].shape === shape) return null;
      }
    }
    return out;
  }
  function pocketsFit() {
    var seen = S.heights.map(function () { return []; });
    for (var c0 = 0; c0 < S.cols; c0++) for (var r0 = 0; r0 < S.heights[c0]; r0++) {
      if (owner[c0][r0] != null || seen[c0][r0]) continue;
      var size = 0, todo = [[c0, r0]]; seen[c0][r0] = true;
      while (todo.length) {
        var q = todo.pop(); size++;
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
          var x = q[0] + d[0], y = q[1] + d[1];
          if (inside(x, y) && owner[x][y] == null && !seen[x][y]) { seen[x][y] = true; todo.push([x, y]); }
        });
      }
      if (size < 3) return false;
    }
    return true;
  }
  var steps = 0;
  function solve() {
    var at = firstEmpty();
    if (!at) return true;
    if (++steps > 200000) return false;
    var tries = [];
    shuffle(shapes.slice()).forEach(function (n) { shuffle([0, 1, 2, 3, 4, 5, 6, 7]).forEach(function (o) { tries.push([n, o]); }); });
    for (var t = 0; t < tries.length; t++) {
      var cells = fits(tries[t][0], tries[t][1], at);
      if (!cells) continue;
      var id = placed.length;
      placed.push({ shape: tries[t][0], o: tries[t][1], cells: cells });
      cells.forEach(function (q) { owner[q[0]][q[1]] = id; });
      if (pocketsFit() && solve()) return true;
      cells.forEach(function (q) { owner[q[0]][q[1]] = null; });
      placed.pop();
    }
    return false;
  }
  if (!solve()) throw new Error('no tiling for seed ' + S.seed);
  function drawPiece(shape, o, col, row, specials) {
    var cells = Pieces.shapeCells(shape, o), h = 0;
    cells.forEach(function (q) { h = Math.max(h, q[1] + 1); });
    var cv = canvas(px(col) - 1, py(row + h - 1) - 1);
    Draw.icon(cv, shape, o, specials, s);
  }
  function box(p) {
    var cells = Pieces.shapeCells(p.shape, p.o), col = 1e9, row = 1e9;
    p.cells.forEach(function (q) { col = Math.min(col, q[0]); row = Math.min(row, q[1]); });
    return { col: col, row: row, cells: cells };
  }
  var order = placed.map(function (p, i) { return i; }).sort(function (a, b) {
    return Math.min.apply(null, placed[a].cells.map(function (q) { return q[0]; })) - Math.min.apply(null, placed[b].cells.map(function (q) { return q[0]; }));
  });
  var gets = {}, step = order.length / S.specials.length;
  S.specials.forEach(function (kind, i) { gets[order[Math.floor(i * step + step / 2)]] = kind; });
  placed.forEach(function (p, i) {
    var b = box(p), sp = [];
    if (i in gets) {
      var top = 0;
      b.cells.forEach(function (q, k) { if (q[1] < b.cells[top][1]) top = k; });
      sp.push([top, gets[i]]);
    }
    drawPiece(p.shape, p.o, b.col, b.row, sp);
  });
  var f = S.fall, fcells = Pieces.shapeCells(f.shape, 0), glow = canvas(px(f.col) - 2 * s, py(f.row + 2) - 2 * s);
  glow.width = 7 * s * DPR; glow.height = 7 * s * DPR; glow.style.width = 7 * s + 'px'; glow.style.height = 7 * s + 'px';
  var g = glow.getContext('2d'); g.scale(DPR, DPR); g.filter = 'blur(' + Math.round(s * 0.4) + 'px)';
  g.globalAlpha = 0.8; g.fillStyle = Draw.colour(f.shape);
  fcells.forEach(function (q) { g.beginPath(); g.roundRect((q[0] + 2) * s + 4, (q[1] + 2) * s + 4, s - 8, s - 8, s * 0.2); g.fill(); });
  drawPiece(f.shape, 0, f.col, f.row, f.specials);
  document.body.dataset.ready = '1';
</script></body></html>`;
  }
  const narrow = { cols: 10, heights: [3, 3, 4, 4, 3, 3, 2, 2, 3, 3], fall: { shape: 'X5', col: 6, row: 4, specials: [[2, 'bomb']] },
                   specials: [2, 'flood', 0, 'rowbomb', 3], seed: 7 };
  const wide = { cols: 22, heights: [4, 4, 3, 3, 4, 5, 5, 4, 3, 3, 4, 4, 3, 3, 2, 2, 2, 3, 4, 4, 5, 5],
                 fall: { shape: 'X5', col: 14, row: 4, specials: [[2, 'bomb']] },
                 specials: [2, 3, 0, 'flood', 2, 'rowbomb', 3, 'deluge', 2, 0], seed: 7 };
  let page = await htmlPage('pentrys-well', well(narrow, 53, 9, true));
  await object(page, '#well', 'pentrys', 'well');
  await done(page);
  page = await htmlPage('pentrys-wide', well(wide, 1200 / 22, 12, false));
  await scene(page, 'pentrys', 'wide');
  await done(page);
  page = await htmlPage('pentrys-logo', HEAD + `</head><body><div id="wrap" style="position:absolute;left:0;top:0;overflow:hidden"><canvas id="logo" style="position:absolute;left:0;top:0"></canvas></div>
<script src="/app/pentrys/pieces.js"></script><script src="/app/pentrys/config.js"></script><script src="/app/pentrys/rules.js"></script>
<script src="/app/pentrys/title.js"></script><script src="/app/pentrys/draw.js"></script>
<script>
  Pentrys.Draw.setTheme(false);
  var cv = document.getElementById('logo');
  Pentrys.Draw.logo(cv, 500, 300);
  // Trim the canvas to the logo's own pixels, so its height is the logo's.
  var ctx = cv.getContext('2d'), d = ctx.getImageData(0, 0, cv.width, cv.height).data, b = [cv.width, cv.height, 0, 0];
  for (var y = 0; y < cv.height; y++) for (var x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3] > 8) {
    b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y);
  }
  var k = cv.width / cv.clientWidth, wrap = document.getElementById('wrap');
  wrap.style.width = Math.ceil((b[2] - b[0] + 1) / k + 4) + 'px'; wrap.style.height = Math.ceil((b[3] - b[1] + 1) / k + 4) + 'px';
  cv.style.left = (2 - b[0] / k) + 'px'; cv.style.top = (2 - b[1] / k) + 'px';
  document.body.dataset.ready = '1';
</script></body></html>`);
  await object(page, '#wrap', 'pentrys', 'logo', 'logo');
  await done(page);
};

/* -------------------------------------------------------------- tilings */

// The tiling explorer's tabs with their panels hidden. The four tabs show
// Rich colours in Glow, each tile lit from its own random point, as chosen
// on 2026-10-31.
const TILINGS = {
  hat: '/app/tiles/hat/#v=0,0,14,0,0,0&c=rich&t=30&s=glow,1,0',
  spectre: '/app/tiles/spectre/#v=0,0,16,0&c=rich&e=curve&b=0.18&a=alt&p=waves%3A1&s=glow,1,0',
  'hat-extended': '/app/tiles/hat-extended/#v=0,0,34,0,0,0&c=rich&t=30&e=jigsaw&ha=0.22&hb=0.22&a=S&p=neck%3A0.55&s=glow,1,0',
  krinkle: '/app/tiles/krinkle/#v=-25,0,16,0&c=pastel&mk=3,7&t=2&o=1&a=fan&s=glow,1,0'
};
for (const [name, view] of Object.entries(TILINGS)) {
  CAPTURES[name] = async () => {
    // WebGL sometimes loses its context on the first load and draws a blank
    // page. Draw again, up to three times.
    for (let attempt = 0; attempt < 3; attempt++) {
      const page = await newPage({ scheme: 'light' });
      await page.goto(base + view);
      await page.addStyleTag({ content: '.card { display: none !important; }' });
      await page.waitForTimeout(5000);
      await scene(page, name, 'tiles');
      await done(page);
      if (fs.statSync(path.join(OUT, name + '-tiles.jpg')).size > 120 * 1024) break;
    }
  };
}

// A Hat patch and a Spectre patch, each built by four presses of Fill a
// ring in the Tiling Puzzle, so its rings show in their colours.
CAPTURES.puzzle = async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'puzzle-'));
  for (const piece of ['hat', 'spectre']) {
    const page = await newPage({ w: 600, h: 600, scheme: 'light' });
    await page.goto(base + '/app/tiling-puzzle/#p=' + piece);
    await page.waitForFunction(() => window.TilingPuzzle && window.TilingPuzzle.ready(), null, { timeout: 60000 });
    for (let ring = 0; ring < 4; ring++) {
      await page.click('#fill-ring');
      await page.waitForFunction(() => !/Filling/.test(document.body.innerText), null, { timeout: 60000 });
    }
    await page.click('#home');
    await page.addStyleTag({ content: '.card, .bar { display: none !important; }' });
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(tmp, piece + '.png') });
    await done(page);
  }
  const img = n => 'data:image/png;base64,' + fs.readFileSync(path.join(tmp, n + '.png')).toString('base64');
  const page = await htmlPage('puzzle', HEAD + `<style>
  body { background: #f6f3ec; }
  img { position: absolute; top: 15px; width: 600px; height: 600px; }
</style></head><body><img src="${img('hat')}" style="left:-70px"><img src="${img('spectre')}" style="right:-70px">
<script>document.body.dataset.ready = '1';</script></body></html>`);
  await scene(page, 'puzzle', 'patches');
  await done(page);
  fs.rmSync(tmp, { recursive: true, force: true });
};

// Penrose kites and darts, and rhombs, by the gallery's subdivision rules.
CAPTURES['aperiodic-pairs'] = async () => {
  const draw = `
  var PHI = (1 + Math.sqrt(5)) / 2, W = 1200, H = 630, TILE_A = '#9db4dc', TILE_B = '#ecc680', LINE = '#2a2922';
  function rect(r, a) { return [r * Math.cos(a), r * Math.sin(a)]; }
  function add(a, b) { return [a[0] + b[0], a[1] + b[1]]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1]]; }
  function div(a, k) { return [a[0] / k, a[1] / k]; }
  var O = [0, 0], RAD = Math.PI / 180;
  function kitesAndDarts(steps) {
    var tris = [];
    for (var i = 0; i < 10; i++) {
      var a = rect(PHI, (-18 + 36 * i) * RAD), c = rect(PHI, (18 + 36 * i) * RAD);
      if (i % 2) { var t = a; a = c; c = t; }
      tris.push([0, a, O, c]);
    }
    for (var s = 0; s < steps; s++) {
      var out = [];
      tris.forEach(function (T) {
        var col = T[0], a = T[1], b = T[2], c = T[3];
        if (col === 0) { var q = add(a, div(sub(b, a), PHI)), r = add(b, div(sub(c, b), PHI)); out.push([1, r, q, b], [0, q, a, r], [0, c, a, r]); }
        else { var p = add(c, div(sub(a, c), PHI)); out.push([1, b, p, a], [0, p, c, b]); }
      });
      tris = out;
    }
    return tris.map(function (T) { return { col: T[0], pts: [T[1], T[2], T[3]], edges: [[T[1], T[2]], [T[1], T[3]]] }; });
  }
  function rhombs(steps) {
    var tris = [];
    for (var i = 0; i < 10; i++) {
      var b = rect(1, (2 * i - 1) * Math.PI / 10), c = rect(1, (2 * i + 1) * Math.PI / 10);
      if (i % 2 === 0) { var t = b; b = c; c = t; }
      tris.push([0, O, b, c]);
    }
    for (var s = 0; s < steps; s++) {
      var out = [];
      tris.forEach(function (T) {
        var col = T[0], a = T[1], b = T[2], c = T[3];
        if (col === 0) { var p = add(a, div(sub(b, a), PHI)); out.push([0, c, p, b], [1, p, c, a]); }
        else { var q = add(b, div(sub(a, b), PHI)), r = add(b, div(sub(c, b), PHI)); out.push([1, r, c, a], [1, q, r, b], [0, r, q, a]); }
      });
      tris = out;
    }
    return tris.map(function (T) { return { col: 1 - T[0], pts: [T[1], T[2], T[3]], edges: [[T[3], T[1]], [T[1], T[2]]] }; });
  }
  // Fill x0 to x0 + w of the card: the patch's inscribed circle covers it.
  function patch(ctx, tris, radius, x0, w) {
    var cx = x0 + w / 2, cy = H / 2, reach = Math.hypot(w / 2, H / 2) / Math.cos(Math.PI / 10), k = reach / radius;
    function xy(z) { return [cx + z[0] * k, cy - z[1] * k]; }
    ctx.save(); ctx.beginPath(); ctx.rect(x0, 0, w, H); ctx.clip();
    tris.forEach(function (t) {
      ctx.beginPath();
      t.pts.forEach(function (z, i) { var p = xy(z); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); });
      ctx.closePath(); ctx.fillStyle = t.col ? TILE_B : TILE_A; ctx.fill();
      ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 0.6; ctx.stroke();
    });
    ctx.beginPath();
    tris.forEach(function (t) { t.edges.forEach(function (e) { var u = xy(e[0]), v = xy(e[1]); ctx.moveTo(u[0], u[1]); ctx.lineTo(v[0], v[1]); }); });
    ctx.strokeStyle = LINE; ctx.lineWidth = 1.1; ctx.lineCap = 'round'; ctx.stroke();
    ctx.restore();
  }`;
  const variants = {
    pair: 'patch(ctx, kitesAndDarts(6), PHI, 0, W / 2); patch(ctx, rhombs(6), 1, W / 2, W / 2); ctx.fillStyle = "#141519"; ctx.fillRect(W / 2 - 2, 0, 4, H);',
    kites: 'patch(ctx, kitesAndDarts(7), PHI, 0, W);',
    rhombs: 'patch(ctx, rhombs(7), 1, 0, W);'
  };
  for (const [v, call] of Object.entries(variants)) {
    const page = await htmlPage('aperiodic-' + v, HEAD + `</head><body><canvas id="c" width="2400" height="1260" style="width:1200px;height:630px"></canvas>
<script>${draw}
  var ctx = document.getElementById('c').getContext('2d'); ctx.scale(2, 2); ${call}
  document.body.dataset.ready = '1';</script></body></html>`);
    await scene(page, 'aperiodic-pairs', v);
    await done(page);
  }
};

/* ---------------------------------------------------------------- art */

// The Merge Fractals animate: each is caught where its shapes are clearest.
CAPTURES['merge-fractals'] = async () => {
  const FRACTALS = { '1509': 17.5, '1904': 17.5, '2757': 11.5 };
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'merge-'));
  for (const [id, t] of Object.entries(FRACTALS)) {
    const page = await newPage({ w: 400, h: 400 });
    await page.goto(base + '/merge-fractals/merge-fractal-' + id + '.svg');
    await page.evaluate(t => { const svg = document.documentElement; svg.pauseAnimations(); svg.setCurrentTime(t); }, t);
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(tmp, id + '.png'), omitBackground: true });
    await done(page);
  }
  const srcs = Object.keys(FRACTALS).map(id => 'data:image/png;base64,' + fs.readFileSync(path.join(tmp, id + '.png')).toString('base64'));
  await artRow('merge-fractals', srcs);
  fs.rmSync(tmp, { recursive: true, force: true });
};
// Token 12 stands in for token 133, which is a portrait, so no card shows a face.
CAPTURES['moving-mondrian'] = async () => {
  await artRow('moving-mondrian', ['/tools/social-cards/moving-mondrian-12.svg', '/moving-mondrian/moving-mondrian-563.svg', '/moving-mondrian/moving-mondrian-951.svg']);
};
async function artRow(card, srcs) {
  const page = await htmlPage(card, HEAD + `<style>
  #row { position: absolute; left: 0; top: 0; display: flex; align-items: center; gap: 34px; padding: 4px; }
  #row img { width: 290px; height: 290px; } #row img.mid { width: 350px; height: 350px; }
  #one { position: absolute; left: 0; top: 400px; width: 500px; height: 500px; }
</style></head><body><div id="row">${srcs.map((s, i) => '<img src="' + s + '"' + (i === 1 ? ' class="mid"' : '') + '>').join('')}</div>
<img id="one" src="${srcs[1]}">
<script>Promise.all(Array.prototype.map.call(document.images, function (im) { return im.complete ? 0 : new Promise(function (r) { im.onload = r; }); }))
  .then(function () { document.body.dataset.ready = '1'; });</script></body></html>`, { w: 1200, h: 900 });
  await object(page, '#row', card, 'row');
  await object(page, '#one', card, 'single');
  await done(page);
}

/* ------------------------------------------------------- audits, guides */

const CONTRACTS = {
  weth9: '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2',
  'uniswap-v2': '0xB4e16d0168e52d35CaCD2c6185b44281Ec28C9Dc',
  dai: '0x6B175474E89094C44Da98b954EedeAC495271d0F',
  permit2: '0x000000000022D473030F116dDEE9F6B43aC78BA3',
  cryptopunks: '0xb47e3cd837dDF8e4c57F05d70Ab865de6e193BBB'
};
const RPC = 'https://ethereum-rpc.publicnode.com';

// A diagram from diagrams.js on a light card.
async function diagram(card) {
  const page = await htmlPage(card + '-diagram', HEAD + `<style>
  #fig { position: absolute; left: 0; top: 0; padding: 30px 38px; background: #fdfbf6; border-radius: 24px; }
  #fig svg { display: block; }
  .punk-audit-visual { display: flex; align-items: center; justify-content: center; gap: 28px; }
  .punk-audit-visual img { width: 190px; height: 190px; image-rendering: pixelated; background: #638596; border-radius: 18px; }
  .punk-solvency { width: 280px; color: #3d3c63; text-align: left; font-family: Georgia, serif; }
  .punk-solvency strong { display: block; font-size: 34px; font-weight: normal; line-height: 1.1; }
  .punk-solvency span { display: block; margin-top: 12px; color: #1552a1; font-size: 25px; line-height: 1.2; }
  .punk-solvency small { display: block; margin-top: 8px; color: #8a8578; font-size: 20px; }
</style></head><body><div id="fig"></div><script src="/tools/social-cards/diagrams.js"></script>
<script>document.getElementById('fig').innerHTML = ShareDiagrams[${JSON.stringify(card)}]();
  Promise.all(Array.prototype.map.call(document.images, function (im) { return im.complete ? 0 : new Promise(function (r) { im.onload = r; }); }))
  .then(function () { return document.fonts.ready; }).then(function () { document.body.dataset.ready = '1'; });</script></body></html>`);
  await object(page, '#fig', card, 'diagram');
  await done(page);
}

for (const [card, address] of Object.entries(CONTRACTS)) {
  CAPTURES[card] = async () => {
    await diagram(card);
    // The contract's own bytecode, read from the chain, as a dark ground.
    const res = await fetch(RPC, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_getCode', params: [address, 'latest'] })
    });
    const code = (await res.json()).result;
    if (!code || code.length < 100) throw new Error('no bytecode for ' + card);
    let text = code.replace(/^0x/, '');
    while (text.length < 14000) text += text;
    const page = await htmlPage(card + '-bytecode', HEAD + `<style>
  body { background: radial-gradient(ellipse 70% 90% at 72% 50%, #262a31 0%, #1b1d22 55%, #141519 100%); }
  pre { position: absolute; inset: -6px; margin: 0; font: 13px/16px ui-monospace, SFMono-Regular, Menlo, monospace;
        color: rgba(190, 200, 225, 0.16); white-space: pre-wrap; word-break: break-all; overflow: hidden; }
</style></head><body><pre>${text}</pre><script>document.body.dataset.ready = '1';</script></body></html>`);
    await scene(page, card, 'bytecode');
    await done(page);
  };
}
CAPTURES['salary-loan'] = async () => { await diagram('salary-loan'); };

// The app's road and pin across a green ground, and the app's icon.
CAPTURES.parfly = async () => {
  const road = 'M -60 470 C 160 420, 240 250, 430 250 S 700 430, 880 380 S 1080 140, 1280 120';
  const page = await htmlPage('parfly-road', HEAD + `<style>
  body { background: linear-gradient(180deg, #f3f8ef 0%, #cfe6c2 55%, #93c77f 100%); }
</style></head><body><svg width="1200" height="630" viewBox="0 0 1200 630">
<path d="${road}" fill="none" stroke="#222a33" stroke-width="64" stroke-linecap="round"/>
<path d="${road}" fill="none" stroke="#f2c230" stroke-width="7" stroke-dasharray="34 26"/></svg>
<script>document.body.dataset.ready = '1';</script></body></html>`);
  await scene(page, 'parfly', 'road');
  await done(page);
  const icon = await htmlPage('parfly-icon', HEAD + `<style>img { position: absolute; left: 0; top: 0; width: 256px; height: 256px; border-radius: 56px; }</style>
</head><body><img id="icon" src="/tools/social-cards/parfly-icon.png"><script>
  var im = document.getElementById('icon'); (im.complete ? Promise.resolve() : new Promise(function (r) { im.onload = r; })).then(function () { document.body.dataset.ready = '1'; });</script></body></html>`);
  await object(icon, '#icon', 'parfly', 'icon');
  await done(icon);
};

// The app's home screen in its Bridge theme, as a window with rounded
// corners and a shadow: one in light mode and one in dark.
CAPTURES.northwind = async () => {
  // The app's branded name, drawn as the sidebar draws it at four times its
  // size: the gold diamond, NORTHWIND in white and TRADERS in gold below.
  // The ring inside the diamond is the light theme's navy, the card's own.
  const brand = await htmlPage('northwind-logo', HEAD + `<style>
  @font-face { font-family: "Red Hat Display"; font-weight: 500 800; src: url(/app/northwind/fonts/red-hat-display.woff2) format("woff2"); }
  #logo { position: absolute; left: 0; top: 0; padding: 12px 16px 12px 12px; display: grid; grid-template-columns: 104px auto;
          align-items: center; column-gap: 40px; row-gap: 8px; line-height: 1.1; white-space: nowrap;
          font: 800 64px "Red Hat Display", sans-serif; letter-spacing: 0.06em; text-transform: uppercase; color: #fff; }
  #logo i { width: 104px; height: 104px; box-sizing: border-box; border: 8px solid #c9a24c;
            transform: rotate(45deg) scale(0.78); box-shadow: inset 0 0 0 16px #0f1d36, inset 0 0 0 80px #c9a24c; }
  #logo span { grid-column: 2; color: #c9a24c; font-weight: 600; font-size: 46px; letter-spacing: 0.2em; }
</style></head><body><div id="logo"><i></i><b style="font-weight: inherit">Northwind</b><span>Traders</span></div><script>document.fonts.load('800 64px "Red Hat Display"').then(function () { return document.fonts.ready; }).then(function () { document.body.dataset.ready = '1'; });</script></body></html>`);
  await object(brand, '#logo', 'northwind', 'logo', 'logo');
  await done(brand);
  for (const theme of ['light', 'dark']) {
    const app = await newPage({ w: 1100, h: 720, theme, scheme: theme });
    await app.goto(base + '/app/northwind/');
    await app.waitForFunction(() => document.querySelector('#main .page'));
    await app.addStyleTag({ content: '.back { display: none !important; }' });
    await app.evaluate(() => document.fonts.ready);
    await app.waitForTimeout(300);
    const src = 'data:image/png;base64,' + (await app.screenshot()).toString('base64');
    await done(app);
    const page = await htmlPage('northwind-' + theme, HEAD + `<style>
  #wrap { position: absolute; left: 0; top: 0; padding: 50px; }
  #wrap img { display: block; width: 1100px; border-radius: 18px;
              box-shadow: 0 0 0 1px rgba(255, 255, 255, .08), 0 30px 70px rgba(0, 0, 0, .6), 0 4px 12px rgba(0, 0, 0, .4); }
</style></head><body><div id="wrap"><img src="${src}"></div><script>
  var im = document.querySelector('img'); (im.complete ? Promise.resolve() : new Promise(function (r) { im.onload = r; })).then(function () { document.body.dataset.ready = '1'; });</script></body></html>`, { w: 1200, h: 820 });
    await object(page, '#wrap', 'northwind', 'dashboard-' + theme);
    await done(page);
    // The same screen filling the card, for words on a shade over it. A
    // wider window shows more of the dashboard at card size.
    const wide = await newPage({ w: 1500, h: 788, theme, scheme: theme });
    await wide.goto(base + '/app/northwind/');
    await wide.waitForFunction(() => document.querySelector('#main .page'));
    await wide.addStyleTag({ content: '.back { display: none !important; }' });
    await wide.evaluate(() => document.fonts.ready);
    await wide.waitForTimeout(300);
    const full = 'data:image/png;base64,' + (await wide.screenshot()).toString('base64');
    await done(wide);
    const fill = await htmlPage('northwind-screen-' + theme, HEAD + `<style>img { display: block; width: 1200px; height: 630px; }</style>
</head><body><img src="${full}"><script>
  var im = document.querySelector('img'); (im.complete ? Promise.resolve() : new Promise(function (r) { im.onload = r; })).then(function () { document.body.dataset.ready = '1'; });</script></body></html>`);
    await scene(fill, 'northwind', 'screen-' + theme);
    await done(fill);
    // The screen bleeding off the right edge of a Bridge-navy card, fading
    // into the navy where the words sit. The mask hides the app's sidebar,
    // so its logo and menu never show behind the card's own words.
    const navy = theme === 'light' ? '#0f1d36' : '#060b15';
    const bleed = await htmlPage('northwind-bleed-' + theme, HEAD + `<style>
  body { background: radial-gradient(ellipse 60% 80% at 20% 45%, ${theme === 'light' ? '#16284a' : '#0c1426'} 0%, ${navy} 70%); }
  img { position: absolute; left: 430px; top: 56px; width: 1100px; border-radius: 16px 0 0 0;
        -webkit-mask-image: linear-gradient(90deg, transparent 0, transparent 165px, rgba(0, 0, 0, .55) 230px, #000 320px);
        mask-image: linear-gradient(90deg, transparent 0, transparent 165px, rgba(0, 0, 0, .55) 230px, #000 320px);
        box-shadow: 0 30px 80px rgba(0, 0, 0, .5); }
</style></head><body><img src="${full}"><script>
  var im = document.querySelector('img'); (im.complete ? Promise.resolve() : new Promise(function (r) { im.onload = r; })).then(function () { document.body.dataset.ready = '1'; });</script></body></html>`);
    await scene(bleed, 'northwind', 'bleed-' + theme);
    await done(bleed);
  }
};

// The offer page: an old order spreadsheet, tilted at the back, with the
// rebuilt Northwind app in front of it. The words sit on the dark left.
CAPTURES.rebuild = async () => {
  const app = await newPage({ w: 1280, h: 800, theme: 'light', scheme: 'light' });
  await app.goto(base + '/app/northwind/');
  await app.waitForFunction(() => document.querySelector('#main .page'));
  await app.addStyleTag({ content: '.back { display: none !important; }' });
  await app.evaluate(() => document.fonts.ready);
  await app.waitForTimeout(300);
  const src = 'data:image/png;base64,' + (await app.screenshot()).toString('base64');
  await done(app);
  const rows = [
    ['11008', 'Ernst Handel', '02/12/2026', 'LATE!!', '4760.36'],
    ['11019', 'Rancho grande', '07/12/2026', 'late', '79.17'],
    ['11039', 'LINO-Delicateses', '15/12/2026', 'to ship', '3155.00'],
    ['11040', 'Great Lakes Food', '16/12/2026', 'to ship', '1200.80'],
    ['11045', 'Bottom-Dollar', '18/12/2026', 'to ship', '1309.50'],
    ['11051', 'La maison d\'Asie', '20/12/2026', '??', '36.00'],
    ['11054', 'Cactus Comidas', '21/12/2026', 'to ship', '305.00'],
    ['11058', 'Blauer See', '22/12/2026', 'to ship', '858.00'],
    ['', '', '', 'TOTAL', '=SUM(E2:E9)']
  ];
  const cells = rows.map((r, i) => '<tr><th>' + (i + 2) + '</th>' + r.map((c, j) =>
    '<td' + (j === 4 ? ' class="n"' : '') + (c === 'LATE!!' || c === '??' ? ' class="hi"' : '') + '>' + c + '</td>').join('') + '</tr>').join('');
  const page = await htmlPage('rebuild-scene', HEAD + `<style>
  body { background: radial-gradient(ellipse 60% 85% at 18% 45%, #24242b 0%, #16161a 70%); }
  #sheet { position: absolute; left: 560px; top: 46px; width: 600px; transform: rotate(-5deg); transform-origin: 0 0;
           background: #fff; border-radius: 6px; overflow: hidden; filter: saturate(.7) brightness(.82);
           box-shadow: 0 24px 60px rgba(0, 0, 0, .55); font: 13px/1 Arial, sans-serif; color: #222; }
  #sheet .bar { background: #e9e9e9; border-bottom: 1px solid #c8c8c8; padding: 7px 10px; font-size: 12px; color: #555; }
  #sheet table { border-collapse: collapse; width: 100%; }
  #sheet th, #sheet td { border: 1px solid #d4d4d4; padding: 6px 7px; text-align: left; white-space: nowrap; }
  #sheet th { background: #efefef; color: #777; font-weight: normal; text-align: center; width: 22px; }
  #sheet thead th { width: auto; }
  #sheet td.n { text-align: right; }
  #sheet td.hi { background: #fff27a; font-weight: bold; }
  #sheet .tabs { background: #e9e9e9; border-top: 1px solid #c8c8c8; padding: 6px 10px; font-size: 12px; color: #555; }
  #sheet .tabs b { background: #fff; padding: 3px 10px; border: 1px solid #c8c8c8; border-top: 0; font-weight: normal; }
  #app { position: absolute; left: 700px; top: 226px; width: 820px; border-radius: 14px;
         box-shadow: 0 0 0 1px rgba(255, 255, 255, .1), 0 34px 80px rgba(0, 0, 0, .65), 0 4px 14px rgba(0, 0, 0, .45); }
</style></head><body>
<div id="sheet"><div class="bar">orders.xlsx</div><table><thead><tr><th></th><th>A</th><th>B</th><th>C</th><th>D</th><th>E</th></tr>
<tr><th>1</th><td><b>Order</b></td><td><b>Customer</b></td><td><b>Required</b></td><td><b>Status</b></td><td class="n"><b>Total</b></td></tr></thead>
<tbody>${cells}</tbody></table><div class="tabs"><b>Orders_v3_FINAL</b> &nbsp; Customers &nbsp; Sheet3</div></div>
<img id="app" src="${src}"><script>
  var im = document.getElementById('app'); (im.complete ? Promise.resolve() : new Promise(function (r) { im.onload = r; })).then(function () { document.body.dataset.ready = '1'; });</script></body></html>`);
  await scene(page, 'rebuild', 'before-after');
  await done(page);
};

/* --------------------------------------------------------------- papers */

const PAPERS = { 'undecanope-paper': 'undecanope', 'polygonal-spectre-paper': 'polygonal-spectre', 'monotile-clusters-paper': 'monotile-clusters' };
for (const [card, name] of Object.entries(PAPERS)) {
  CAPTURES[card] = async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'paper-'));
    execFileSync('pdftoppm', ['-f', '1', '-l', '1', '-r', '200', '-png', '-singlefile', path.join(ROOT, 'papers', name + '.pdf'), path.join(tmp, name)]);
    const src = 'data:image/png;base64,' + fs.readFileSync(path.join(tmp, name + '.png')).toString('base64');
    const page = await htmlPage(card, HEAD + `<style>
  #wrap { position: absolute; left: 0; top: 0; padding: 40px 60px 80px; }
  #wrap img { display: block; width: 470px; transform: rotate(2.5deg);
              box-shadow: 0 24px 60px rgba(0, 0, 0, .55), 0 2px 8px rgba(0, 0, 0, .4); }
</style></head><body><div id="wrap"><img src="${src}"></div><script>
  var im = document.querySelector('img'); (im.complete ? Promise.resolve() : new Promise(function (r) { im.onload = r; })).then(function () { document.body.dataset.ready = '1'; });</script></body></html>`, { w: 1200, h: 900 });
    await object(page, '#wrap', card, 'page');
    await done(page);
    fs.rmSync(tmp, { recursive: true, force: true });
  };
}

/* ------------------------------------------------------------------ run */

(async () => {
  const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(CAPTURES);
  const unknown = ids.filter(id => !CAPTURES[id]);
  if (unknown.length) throw new Error('no pictures for ' + unknown.join(', ') + '. Cards: ' + Object.keys(CAPTURES).join(', '));
  fs.mkdirSync(OUT, { recursive: true });
  const server = await serve(routes);
  base = 'http://localhost:' + server.address().port;
  browser = await launch(['--use-gl=swiftshader', '--enable-unsafe-swiftshader']);
  const failed = [];
  try {
    for (const id of ids) {
      console.log(id);
      try { await CAPTURES[id](); } catch (e) { failed.push(id); console.log('  FAILED: ' + e.message.split('\n')[0]); }
      writeManifest();
    }
  } finally {
    await browser.close();
    server.close();
  }
  if (failed.length) { console.log('Failed: ' + failed.join(', ')); process.exit(1); }
})().catch(e => { console.error(e); process.exit(1); });
