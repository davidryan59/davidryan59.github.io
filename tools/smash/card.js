/* Draws social/smash.jpg, the 1200 x 630 share card for app/smash/: the
   words down the left, as on every card, and to their right a monitor
   showing a synthwave sunset. Two half-strength blows have broken it, and
   the page's hammer is raised over the second.

   Run from anywhere: node tools/smash/card.js [seed1 seed2] [out.jpg] [scene] [strength]
   The two seeds pick the blows; the defaults draw the card as published.
   scene names another picture from app/smash/scenes.js, such as planet.
   strength is each blow's, from 0 to 1. Half strength leaves the sunset
   showing through the damage. */
const path = require('path');
const { card } = require('../social-cards/shoot');

const args = process.argv.slice(2);
const SEEDS = args.length >= 2 ? [+args[0], +args[1]] : [5, 30];
const OUT = args[2] ? path.resolve(args[2]) : 'social/smash.jpg';
const SCENE = args[3] || 'synthwave';
const STRENGTH = args[4] ? +args[4] : 0.5;

// The blows, as fractions of the screen, and the hammer over the second.
const HITS = [[0.3, 0.38, SEEDS[0]], [0.66, 0.58, SEEDS[1]]];

const html = `<!DOCTYPE html><html><head><meta charset="UTF-8">
<link rel="stylesheet" href="/tools/social-cards/words.css">
<style>
  html, body { margin: 0; width: 1200px; height: 630px; overflow: hidden; background: #141519; }
  canvas, .part { position: absolute; display: block; }
  .bezel { background: linear-gradient(#2c2f36, #1f2127); border-radius: 16px;
           box-shadow: 0 14px 40px rgba(0, 0, 0, .55), inset 0 0 0 1.5px #3a3e47; }
  .neck { background: linear-gradient(90deg, #23262c, #33363e, #23262c); }
  .foot { background: linear-gradient(#34373f, #1d1f24); border-radius: 8px 8px 4px 4px; }
  #hammer { position: absolute; left: 0; top: 0; width: 130px; height: 150px; transform-origin: 110px 140px; z-index: 5;
            filter: drop-shadow(0 6px 8px rgba(0, 0, 0, 0.5)); }
</style></head><body>
<div class="sc-ground"></div>
<div class="part neck" id="neck"></div><div class="part foot" id="foot"></div><div class="part bezel" id="bezel"></div>
<canvas id="screen"></canvas>
<svg id="hammer" viewBox="0 0 130 150"></svg>
<script src="/tools/social-cards/words.js"></script>
<script src="/app/smash/scenes.js"></script>
<script src="/app/smash/damage.js"></script>
<script src="/app/smash/hands.js"></script>
<script>
  var words = ShareCard.words({
    title: 'Smash Screen',
    text: 'Take a hammer, a fish or a bomb to a screen, and break every pixel.',
    path: 'smash'
  });

  // A 16:9 monitor on a stand, as wide as the space allows, centred in it.
  var box = ShareCard.pictureBox(words), B = 14;
  var w = box.right - box.left, sw = w - 2 * B, sh = Math.round(sw * 9 / 16), standH = 70;
  var y0 = Math.round((box.top + box.bottom - (sh + 2 * B + standH)) / 2), sx = box.left + B, sy = y0 + B;
  function place(id, x, y, ww, hh) {
    var el = document.getElementById(id);
    el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.width = ww + 'px'; el.style.height = hh + 'px';
    return el;
  }
  place('bezel', box.left, y0, w, sh + 2 * B);
  place('neck', box.left + w / 2 - 22, y0 + sh + 2 * B - 4, 44, standH - 10);
  place('foot', box.left + w / 2 - 110, y0 + sh + 2 * B + standH - 16, 220, 16);
  var cv = place('screen', sx, sy, sw, sh);
  cv.width = sw * 2; cv.height = sh * 2;

  // The page's own picture and damage, drawn at twice the card's pixels.
  document.getElementById('hammer').innerHTML = Smash.Hands.BARE_HAMMER;
  var W = 1778, H = 1000, k = sw / W, HITS = ${JSON.stringify(HITS)};
  var ctx = cv.getContext('2d');
  ctx.setTransform(2 * k, 0, 0, 2 * k, 0, 0);
  var scene = Smash.scenes.filter(function (s) { return s.id === ${JSON.stringify(SCENE)}; })[0];
  Smash.drawPicture(ctx, W, H, { scene: scene, seed: 1, device: 'monitor', time: new Date(2026, 8, 26, 10, 42) });
  // Pixel-sized details are drawn about three times their size on the page,
  // so the lines still show when the card is shown small. Both blows break
  // the same glass, so the second one's cracks stop at the first one's.
  var glass = Smash.Damage.glass(W, H, { radius: 4 });
  var hits = HITS.map(function (h, i) {
    return Smash.Damage.make({ x: h[0] * W, y: h[1] * H, W: W, H: H, seed: h[2], t0: 0, device: 'monitor',
                               px: 0.3, strength: ${STRENGTH}, first: i === 0, glass: glass });
  });
  var env = { k: k, dpr: 2, zoom: 1, still: true };
  Smash.Damage.drawLCD(ctx, hits, 30, env);
  Smash.Damage.drawGlass(ctx, hits, 30, env);

  // The page's hammer, a third larger again, lifted over the second blow.
  var el = document.getElementById('hammer'), b = 1.35, last = HITS[HITS.length - 1];
  var x = sx + last[0] * sw + 14, y = sy + last[1] * sh - 10;
  el.style.transform = 'translate(' + (x - 110 - b * (15.5 - 110)) + 'px,' + (y - 140 - b * (58.3 - 140)) + 'px) rotate(22deg) scale(' + b + ')';
  document.body.dataset.ready = '1';
</script>
</body></html>`;

card({ html, out: OUT }).catch(e => { console.error(e); process.exit(1); });
