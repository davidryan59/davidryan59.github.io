/* Draws social/sieve.jpg, the 1200 x 630 share card for app/sieve/: the
   words down the left, as on every card, and the page's own board, drawn by
   app/sieve/board.js in its dark theme, to their right. The board is ten
   wide with 2, 3, 5 and 7 chosen, so every grey number left in view is
   below 11 x 11 and so is prime.

   Run from anywhere: node tools/sieve/card.js [out.jpg] */
const path = require('path');
const { card } = require('../social-cards/shoot');

const OUT = process.argv[2] ? path.resolve(process.argv[2]) : 'social/sieve.jpg';

const html = `<!DOCTYPE html><html><head><meta charset="UTF-8">
<link rel="stylesheet" href="/tools/social-cards/words.css">
<style>
  html, body { margin: 0; width: 1200px; height: 630px; overflow: hidden; background: #141519; }
  canvas, #back { position: absolute; display: block; border-radius: 18px; }
</style></head><body>
<div class="sc-ground"></div>
<div id="back"></div>
<canvas id="board"></canvas>
<script src="/tools/social-cards/words.js"></script>
<script src="/app/sieve/model.js"></script>
<script src="/app/sieve/board.js"></script>
<script>
  var words = ShareCard.words({
    title: 'Sieve of\\nEratosthenes',
    text: 'Choose your own primes, and watch each one colour its multiples.',
    path: 'sieve'
  });
  // A square board, as tall as the space allows, centred in it.
  var box = ShareCard.pictureBox(words), cv = document.getElementById('board');
  var side = Math.min(box.right - box.left, box.bottom - box.top);
  cv.style.left = Math.round((box.left + box.right - side) / 2) + 'px';
  cv.style.top = Math.round((box.top + box.bottom - side) / 2) + 'px';
  cv.style.width = side + 'px'; cv.style.height = side + 'px';
  var model = new Sieve.Model();
  [2, 3, 5, 7].forEach(function (p) { model.choose(p); });
  var board = new Sieve.Board(cv, model, {});
  board.setTheme(true);
  board.resize();
  board.width = 10;
  board.fit(10);
  board.render();
  // The board draws the next row into its 12px bottom margin. Hide that
  // margin, and let a plain panel in the board's colour stand behind it.
  cv.style.clipPath = 'inset(0 0 12px 0)';
  var back = document.getElementById('back');
  ['left', 'top', 'width', 'height'].forEach(function (k) { back.style[k] = cv.style[k]; });
  back.style.background = Sieve.css(board.theme.board);
  setTimeout(function () { document.body.dataset.ready = '1'; }, 600);
</script>
</body></html>`;

card({ html, out: OUT }).catch(e => { console.error(e); process.exit(1); });
