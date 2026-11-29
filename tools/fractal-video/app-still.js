/* Screenshots the Fractal Explorer app for the video's closing card.

     NODE_PATH=tools/tiling-video/node_modules node tools/fractal-video/app-still.js

   It opens app/fractal/#demo=twisted-snowflake at 1620 x 1080 (3:2), so the
   app lays itself out at the video's shape, and writes
   renders/app-still-twisted-snowflake-3x2.png. */
const http = require('http'), fs = require('fs'), path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('playwright-core')); }

const ROOT = path.join(__dirname, '..', '..');
const OUT = path.join(__dirname, 'renders', 'app-still-twisted-snowflake-3x2.png');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };

const server = http.createServer((req, res) => {
  let file = path.join(ROOT, decodeURIComponent(req.url.split(/[?#]/)[0]));
  if (file.endsWith('/')) file += 'index.html';
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
});

(async () => {
  await new Promise(r => server.listen(0, r));
  let browser;
  try { browser = await chromium.launch(); } catch (e) { browser = await chromium.launch({ channel: 'chrome' }); }
  try {
    const page = await browser.newPage({ viewport: { width: 1620, height: 1080 }, colorScheme: 'dark' });
    await page.goto('http://localhost:' + server.address().port + '/app/fractal/#demo=twisted-snowflake');
    await page.waitForTimeout(4000);
    fs.mkdirSync(path.dirname(OUT), { recursive: true });
    await page.screenshot({ path: OUT });
    console.log(OUT);
  } finally {
    await browser.close(); server.close();
  }
})();
