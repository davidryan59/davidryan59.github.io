/* Renders the builder page's share card, social/builder.jpg, and David's
   1500 x 500 Twitter profile header. Both are mosaics, laid out by
   builder-layout.json and twitter-header-layout.json in the montage
   designer. Every other share card is made by pictures.js, editor.html and
   compose-render.js, as docs/share-cards.md describes.

   Run from anywhere: node tools/social-cards/render.js [builder | twitter-header]
   With no arguments it renders the builder card. The Twitter header goes to
   tools/social-cards/renders/twitter-header.jpg, for David to upload. It needs
   Playwright and its Chromium, and a network connection: the builder card
   shows the live Cross and Wing site.

   Stage 1 captures the mosaic's pictures with montage-candidates.js into a
   temporary folder. Stage 2 lays out the mosaic in cards.html and saves a
   JPEG at the best quality under the byte limit: 300 KB for the share card,
   since WhatsApp shows no picture for anything larger, and 5 MB for the
   Twitter header. */
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const { capture } = require('./montage-candidates');
let chromium;
try { ({ chromium } = require('playwright')); }
catch (e) { ({ chromium } = require('../tiling-video/node_modules/playwright-core')); }

const ROOT = path.join(__dirname, '..', '..');
const OUT = path.join(ROOT, 'social');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'social-cards-'));
const MAX_BYTES = 300 * 1024;
const CARDS = ['builder'];
// Mosaics, each drawn from its layout file at that layout's size.
const MONTAGES = { builder: 'builder-layout.json', 'twitter-header': 'twitter-header-layout.json' };
// Pictures that are not share cards: where each goes, and its byte limit.
// Twitter takes a header of up to 5 MB.
const EXTRAS = { 'twitter-header': { dir: path.join(__dirname, 'renders'), maxBytes: 5 * 1024 * 1024 } };

// A static server for the repo, with stage 1's pictures under /__cards/.
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
                '.png': 'image/png', '.jpg': 'image/jpeg', '.txt': 'text/plain', '.json': 'application/json' };
function serve() {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split(/[?#]/)[0]);
    let file = p.startsWith('/__cards/') ? path.join(TMP, p.slice(9)) : path.join(ROOT, p);
    if (file.endsWith(path.sep) || p.endsWith('/')) file = path.join(file, 'index.html');
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
      res.end(data);
    });
  });
  return new Promise(resolve => server.listen(0, () => resolve(server)));
}

async function stageOne(browser, base, ids) {
  // The mosaics: the pictures their layouts' tiles use, into montage/.
  const mosaics = ids.filter(id => id in MONTAGES);
  if (mosaics.length) {
    const want = [];
    for (const id of mosaics) {
      const layout = JSON.parse(fs.readFileSync(path.join(__dirname, MONTAGES[id]), 'utf8'));
      want.push(...layout.tiles.map(t => t.id).filter(t => t !== '__name'));
      if (layout.name.style === 'glass') want.push(layout.name.backdrop);
      if (layout.name.style === 'photo') want.push('headshot');
    }
    const unique = [...new Set(want)];
    const got = await capture(unique, path.join(TMP, 'montage'), true);
    const missing = unique.filter(id => !got.some(m => m.id === id));
    if (missing.length) throw new Error('a layout names unknown pictures: ' + missing.join(', '));
  }
}

async function stageTwo(browser, base, ids) {
  fs.mkdirSync(OUT, { recursive: true });
  for (const id of ids) {
    const extra = EXTRAS[id] || { dir: OUT, maxBytes: MAX_BYTES };
    let viewport = { width: 1200, height: 630 };
    if (id in MONTAGES) {
      const L = JSON.parse(fs.readFileSync(path.join(__dirname, MONTAGES[id]), 'utf8'));
      viewport = { width: L.w || 1200, height: L.h || 630 };
    }
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.goto(base + '/tools/social-cards/cards.html?card=' + id);
    // A picture that failed to load gets one more try before the run stops.
    for (let attempt = 0; ; attempt++) {
      await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
      const broken = await page.$eval('body', b => b.dataset.broken);
      if (!broken) break;
      if (attempt) throw new Error(id + ': pictures failed to load: ' + broken);
      await page.reload();
    }
    let quality = 90, shot;
    do { shot = await page.screenshot({ type: 'jpeg', quality }); quality -= 5; } while (shot.length > extra.maxBytes && quality >= 50);
    fs.mkdirSync(extra.dir, { recursive: true });
    fs.writeFileSync(path.join(extra.dir, id + '.jpg'), shot);
    console.log(path.relative(ROOT, path.join(extra.dir, id + '.jpg')), Math.round(shot.length / 1024) + ' KB, quality ' + (quality + 5));
    await ctx.close();
  }
}

(async () => {
  const ids = process.argv.slice(2).length ? process.argv.slice(2) : CARDS;
  const unknown = ids.filter(id => !(id in MONTAGES));
  if (unknown.length) throw new Error(unknown.join(', ') + ': render.js draws only ' + Object.keys(MONTAGES).join(' and ') +
    '. Other cards come from compose-render.js.');
  const server = await serve();
  const base = 'http://localhost:' + server.address().port;
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || undefined,
  });
  try {
    await stageOne(browser, base, ids);
    await stageTwo(browser, base, ids);
  } finally {
    await browser.close();
    server.close();
    fs.rmSync(TMP, { recursive: true, force: true });
  }
})();
