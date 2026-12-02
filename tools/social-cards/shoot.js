/* What every card script shares: a static server for the repository,
   Chromium, and a JPEG at the best quality under 300 KB, since WhatsApp
   shows no picture for anything larger.

   A card script that builds its own page calls card():

     require('../social-cards/shoot').card({ html, out: 'social/sieve.jpg' })

   html is served at /__card.html, beside the rest of the repository, so it
   can load app scripts and /tools/social-cards/words.css and words.js. The
   page sets body.dataset.ready = '1' when it has drawn. Anything in
   body.dataset.warn, such as a paragraph that runs too long, is printed.

   It needs Playwright's Chromium (npx playwright install chromium).
   CHROMIUM names another browser binary. */
const http = require('http'), fs = require('fs'), path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const MAX_BYTES = 300 * 1024;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
                '.png': 'image/png', '.jpg': 'image/jpeg', '.txt': 'text/plain', '.json': 'application/json' };

function chromium() {
  try { return require('playwright').chromium; }
  catch (e) { return require('../tiling-video/node_modules/playwright-core').chromium; }
}

// routes maps an address to a page held in memory; anything else is a file
// in the repository.
function serve(routes) {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(req.url.split(/[?#]/)[0]);
    if (routes && url in routes) { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(routes[url]); return; }
    let file = path.join(ROOT, url);
    if (url.endsWith('/')) file = path.join(file, 'index.html');
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
      res.end(data);
    });
  });
  return new Promise(resolve => server.listen(0, () => resolve(server)));
}

// Saves the page as a JPEG under the byte limit, and prints any warning.
async function save(page, out, maxBytes) {
  const warn = await page.$eval('body', b => b.dataset.warn || '');
  let quality = 92, shot;
  do { shot = await page.screenshot({ type: 'jpeg', quality, scale: 'css' }); quality -= 4; }
  while (shot.length > (maxBytes || MAX_BYTES) && quality >= 48);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, shot);
  console.log(path.relative(process.cwd(), out) + ': ' + Math.round(shot.length / 1024) + ' KB, quality ' + (quality + 4) +
    (warn ? '\n  WARNING: ' + warn : ''));
}

// Playwright's own Chromium, or the installed Google Chrome where that
// Chromium is missing.
async function launch(args) {
  const options = { executablePath: process.env.CHROMIUM || undefined,
                    args: ['--force-color-profile=srgb', '--hide-scrollbars'].concat(args || []) };
  try { return await chromium().launch(options); }
  catch (e) {
    if (options.executablePath) throw e;
    return chromium().launch(Object.assign({}, options, { channel: 'chrome' }));
  }
}

async function card({ html, out, scale = 2, timeout = 30000 }) {
  const server = await serve({ '/__card.html': html });
  const browser = await launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: scale });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('http://localhost:' + server.address().port + '/__card.html');
    await page.waitForSelector('body[data-ready="1"]', { timeout }).catch(() => {
      throw new Error('the card did not draw: ' + (errors.join('; ') || 'no error reported'));
    });
    await page.evaluate(() => document.fonts.ready);
    await save(page, path.resolve(ROOT, out));
  } finally {
    await browser.close();
    server.close();
  }
}

module.exports = { ROOT, MAX_BYTES, chromium, launch, serve, save, card };
