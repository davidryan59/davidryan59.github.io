/* Renders the Fractal Explorer video from stage.html, silent.

     node tools/fractal-video/render.js                    preview: 540 x 360 (3:2), 10 fps
     node tools/fractal-video/render.js --full             1620 x 1080 (3:2), 30 fps
     node tools/fractal-video/render.js --stills 2,30,50   stills at these seconds

   Output goes to renders/: fractal-preview-<version>.mp4 or fractal-<version>.mp4.
   It needs ffmpeg and playwright-core, as in tools/tiling-video/:
   NODE_PATH=tools/tiling-video/node_modules node tools/fractal-video/render.js */
const http = require('http'), fs = require('fs'), path = require('path'), { spawn } = require('child_process');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('playwright-core')); }

const VERSION = 'v07';
const ROOT = path.join(__dirname, '..', '..');
const RENDERS = path.join(__dirname, 'renders');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png' };

function serve() {
  const server = http.createServer((req, res) => {
    const file = path.join(ROOT, decodeURIComponent(req.url.split(/[?#]/)[0]));
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
      res.end(data);
    });
  });
  return new Promise(resolve => server.listen(0, () => resolve(server)));
}

(async () => {
  const args = process.argv.slice(2), full = args.includes('--full');
  const stillsAt = args.includes('--stills') ? args[args.indexOf('--stills') + 1].split(',').map(Number) : null;
  const [W, H, FPS] = full ? [1620, 1080, 30] : [540, 360, 10];
  const server = await serve();
  let browser;
  try { browser = await chromium.launch(); } catch (e) { browser = await chromium.launch({ channel: 'chrome' }); }
  try {
    const page = await browser.newPage({ viewport: { width: W, height: H } });
    page.on('pageerror', e => { console.error('page error:', e.message); process.exitCode = 1; });
    await page.goto('http://localhost:' + server.address().port + '/tools/fractal-video/stage.html');
    await page.waitForFunction(() => window.stage && window.stage.ready());
    await page.evaluate(([w, h]) => window.stage.setSize(w, h), [W, H]);
    const total = await page.evaluate(() => window.stage.total);
    fs.mkdirSync(RENDERS, { recursive: true });
    const grab = async t => Buffer.from((await page.evaluate(t => window.stage.frame(t, 0.92), t)).split(',')[1], 'base64');

    if (stillsAt) {
      for (const t of stillsAt) fs.writeFileSync(path.join(RENDERS, 'stage-' + t + 's.jpg'), await grab(t));
      console.log('stills in', RENDERS);
      return;
    }
    const out = path.join(RENDERS, (full ? 'fractal-' : 'fractal-preview-') + VERSION + '.mp4');
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-',
      '-c:v', 'libx264', '-vf', 'scale=in_range=full:out_range=tv,format=yuv420p', '-crf', full ? '18' : '23', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
    const n = Math.round(total * FPS), start = Date.now();
    // One full line every 10 s of video, so a background log shows progress.
    for (let i = 0; i < n; i++) {
      const buf = await grab(i / FPS);
      if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
      if (i > 0 && i % (FPS * 10) === 0) {
        const done = i / n, secs = (Date.now() - start) / 1000;
        const left = Math.round(secs / done - secs);
        console.log((i / FPS).toFixed(0) + ' of ' + total.toFixed(0) + ' s, ' + Math.round(done * 100) + '%, about '
          + Math.floor(left / 60) + ' min ' + (left % 60) + ' s left');
      }
    }
    ff.stdin.end();
    await new Promise((resolve, reject) => ff.on('close', c => c ? reject(new Error('ffmpeg failed')) : resolve()));
    console.log('\n' + out + ' – ' + n + ' frames, ' + total.toFixed(1) + ' s');
  } finally {
    await browser.close(); server.close();
  }
})();
