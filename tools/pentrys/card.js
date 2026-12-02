/* Draws social/pentrys.jpg, the 1200 x 630 share card for app/pentrys/: the
   words down the left, as on every card, and to their right the inside of
   the game's dark well, ten columns wide. A glowing X falls towards a stack
   of pieces of 3 to 5 squares, with special squares scattered through it.

   Run from anywhere: node tools/pentrys/card.js [seed] [out.jpg]
   The seed picks how the stack is tiled; the default draws the card as
   published. The pieces, colours and specials are drawn by the game's own
   app/pentrys/draw.js, in its dark theme. */
const path = require('path');
const { card } = require('../social-cards/shoot');

const args = process.argv.slice(2);
const SEED = args.length ? +args[0] : 7;
const OUT = args[1] ? path.resolve(args[1]) : 'social/pentrys.jpg';

const SCENE = {
  cols: 10,
  // The stack's height in each column, left to right. Low under the X.
  heights: [3, 3, 4, 4, 3, 3, 2, 2, 3, 3],
  // The falling X: its box's left column and its lowest row, counted up from 0.
  fall: { shape: 'X5', col: 6, row: 4, specials: [[2, 'bomb']] },
  // One special square each on this many pieces of the stack.
  specials: [2, 'flood', 0, 'rowbomb', 3],
  seed: SEED
};

const html = `<!DOCTYPE html><html><head><meta charset="UTF-8">
<link rel="stylesheet" href="/tools/social-cards/words.css">
<style>
  html, body { margin: 0; width: 1200px; height: 630px; overflow: hidden; background: #141519; }
  canvas { position: absolute; display: block; }
  #well { position: absolute; overflow: hidden; border-radius: 18px; background: linear-gradient(#151b3d, #0a0d20);
          box-shadow: 0 14px 40px rgba(0, 0, 0, .55), inset 0 0 0 1.5px #2a3260; }
</style></head><body>
<div class="sc-ground"></div>
<div id="well"><canvas id="dots"></canvas></div>
<script src="/tools/social-cards/words.js"></script>
<script src="/app/pentrys/pieces.js"></script>
<script src="/app/pentrys/config.js"></script>
<script src="/app/pentrys/rules.js"></script>
<script src="/app/pentrys/title.js"></script>
<script src="/app/pentrys/draw.js"></script>
<script>
  var words = ShareCard.words({
    title: 'Pentrys',
    text: 'Falling pieces of one to five squares, with bombs, floods and glass.',
    path: 'pentrys'
  });
  var P = Pentrys, Pieces = P.Pieces, Draw = P.Draw, S = ${JSON.stringify(SCENE)};
  Draw.setTheme(false);

  // The well fills the space right of the words: whole cells only, centred.
  var space = ShareCard.pictureBox(words), s = Math.floor((space.right - space.left) / S.cols);
  var rows = Math.floor((space.bottom - space.top) / s), W = S.cols * s, H = rows * s, DPR = 2;
  var well = document.getElementById('well');
  well.style.left = Math.round((space.left + space.right - W) / 2) + 'px';
  well.style.top = Math.round((space.top + space.bottom - H) / 2) + 'px';
  well.style.width = W + 'px'; well.style.height = H + 'px';

  function canvas(x, y) {
    var cv = document.createElement('canvas');
    cv.style.left = x + 'px'; cv.style.top = y + 'px';
    well.appendChild(cv); return cv;
  }
  // Column c and row r, counted up from the bottom, to the well's pixels.
  function px(c) { return c * s; }
  function py(r) { return H - (r + 1) * s; }

  // The well's dot grid, at the corners of the cells.
  var dots = document.getElementById('dots');
  dots.width = W * DPR; dots.height = H * DPR; dots.style.width = W + 'px'; dots.style.height = H + 'px';
  var dc = dots.getContext('2d'); dc.scale(DPR, DPR); dc.fillStyle = 'rgba(170,190,255,0.16)';
  for (var c = 1; c < S.cols; c++) for (var r = 0; py(r) > 0; r++) { dc.beginPath(); dc.arc(px(c), py(r), 1.6, 0, Math.PI * 2); dc.fill(); }

  // A seeded random number, so a seed always tiles the stack the same way.
  var seed = S.seed >>> 0 || 1;
  function rand() { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  // Tile the stack with pieces of 3 to 5 squares, by backtracking. Each step
  // fills the lowest, leftmost empty cell. No two touching pieces share a shape.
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
  // True when every empty pocket left holds at least three cells, the
  // smallest piece. Without this the search wastes its steps on dead ends.
  function pocketsFit() {
    var seen = S.heights.map(function () { return []; });
    for (var c0 = 0; c0 < S.cols; c0++) for (var r0 = 0; r0 < S.heights[c0]; r0++) {
      if (owner[c0][r0] != null || seen[c0][r0]) continue;
      var size = 0, todo = [[c0, r0]];
      seen[c0][r0] = true;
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

  // Draw one piece with the game's own icon drawing: cells in card columns
  // and rows, specials as [cell index, kind] in the order of shapeCells.
  function drawPiece(shape, o, col, row, specials) {
    var cells = Pieces.shapeCells(shape, o), h = 0;
    cells.forEach(function (q) { h = Math.max(h, q[1] + 1); });
    var cv = canvas(px(col) - 1, py(row + h - 1) - 1);
    Draw.icon(cv, shape, o, specials, s);
    return cv;
  }
  // A placed piece's box: its left column and its lowest row.
  function box(p) {
    var cells = Pieces.shapeCells(p.shape, p.o), col = 1e9, row = 1e9;
    p.cells.forEach(function (q) { col = Math.min(col, q[0]); row = Math.min(row, q[1]); });
    return { col: col, row: row, cells: cells };
  }
  // Specials go on pieces spread across the stack, each on a cell in the top
  // half of its piece, where it shows.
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

  // The falling X, with the game's glow behind it.
  var f = S.fall, fcells = Pieces.shapeCells(f.shape, 0), glow = canvas(px(f.col) - 2 * s, py(f.row + 2) - 2 * s);
  glow.width = 7 * s * DPR; glow.height = 7 * s * DPR; glow.style.width = 7 * s + 'px'; glow.style.height = 7 * s + 'px';
  var g = glow.getContext('2d'); g.scale(DPR, DPR); g.filter = 'blur(' + Math.round(s * 0.4) + 'px)';
  g.globalAlpha = 0.8; g.fillStyle = Draw.colour(f.shape);
  fcells.forEach(function (q) { g.beginPath(); g.roundRect((q[0] + 2) * s + 4, (q[1] + 2) * s + 4, s - 8, s - 8, s * 0.2); g.fill(); });
  drawPiece(f.shape, 0, f.col, f.row, f.specials);

  document.body.dataset.ready = '1';
</script>
</body></html>`;

card({ html, out: OUT }).catch(e => { console.error(e); process.exit(1); });
