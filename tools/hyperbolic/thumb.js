/* Draws the still stand-in for the Hyperbolic Models Explorer's builder-page
   thumbnail, assets/thumbs/hyperbolic.webp: 240 x 240 with a transparent
   background, used where WebGL 2 is missing. The thumbnail itself is drawn
   live on the builder page by assets/hyperbolic-thumb.js. The share card is
   made with the other cards, as docs/share-cards.md describes.

   Run from the repo root, with a local server on port 8765:
     python3 -m http.server 8765 &
     node tools/hyperbolic/thumb.js

   It needs the Playwright install in tools/tiling-video/, or set CHROMIUM
   to a Chromium binary, and python3 with Pillow to assemble the WebP.
   WebGL runs in SwiftShader, so no graphics card is needed. */
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
let chromium;
try { ({ chromium } = require('playwright')); }
catch (e) { ({ chromium } = require('../tiling-video/node_modules/playwright-core')); }

const ROOT = path.join(__dirname, '..', '..');
const BASE = process.env.BASE || 'http://localhost:8765';
const VIEW = '/app/hyperbolic/#m=poincare&t=7,3&s=tiles&c=many&e=2&sh=70';
const HIDE = '.card { display: none !important; }';

async function thumb(browser) {
  const FRAMES = 1, SECONDS = 1, RADIUS = 0.42;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hyperbolic-thumb-'));
  const page = await browser.newPage({ viewport: { width: 120, height: 120 }, deviceScaleFactor: 2, colorScheme: 'light' });
  await page.goto(BASE + VIEW + '&bg=none');
  await page.addStyleTag({ content: HIDE });
  await page.waitForTimeout(1200);
  for (let i = 0; i < FRAMES; i++) {
    const a = 2 * Math.PI * i / FRAMES;
    await page.evaluate(([x, y]) => {
      const H = window.Hyper; H.resetView(); H.setT(H.step(x, y)); H.invalidate();
    }, [RADIUS * Math.cos(a), RADIUS * Math.sin(a)]);
    await page.waitForTimeout(60);
    await page.screenshot({ path: path.join(tmp, String(i).padStart(3, '0') + '.png'), omitBackground: true });
  }
  await page.close();
  const out = path.join(ROOT, 'assets', 'thumbs', 'hyperbolic.webp');
  execFileSync('python3', ['-I', '-c', `
import sys, glob
from PIL import Image
frames = [Image.open(f).convert('RGBA') for f in sorted(glob.glob(sys.argv[1] + '/*.png'))]
frames[0].save(sys.argv[2], quality=82, method=6)
`, tmp, out, String(Math.round(SECONDS * 1000 / FRAMES))]);
  console.log('assets/thumbs/hyperbolic.webp', fs.statSync(out).size, 'bytes');
  fs.rmSync(tmp, { recursive: true, force: true });
}

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  await thumb(browser);
  await browser.close();
})();
