/* Draws social/aperiodic-pairs.jpg, the 1200 x 630 share card for the
   Aperiodic Pair Gallery: Penrose kites and darts on the left, rhombs on the
   right, in the page's light colours, with the words in a dark panel over
   the join, as on every tiling card. It uses the same subdivision rules as
   the page.

   Run from anywhere: node tools/aperiodic-pairs/card.js [out.jpg] */
const path = require('path');
const { card } = require('../social-cards/shoot');

const OUT = process.argv[2] ? path.resolve(process.argv[2]) : 'social/aperiodic-pairs.jpg';

const html = `<!DOCTYPE html><html><head><meta charset="UTF-8">
<link rel="stylesheet" href="/tools/social-cards/words.css">
<style>
  html, body { margin: 0; width: 1200px; height: 630px; overflow: hidden; background: #141519; }
  canvas { position: absolute; left: 0; top: 0; width: 1200px; height: 630px; }
</style></head><body>
<canvas id="tiles" width="2400" height="1260"></canvas>
<script src="/tools/social-cards/words.js"></script>
<script>
  var PHI = (1 + Math.sqrt(5)) / 2, W = 1200, H = 630;
  var TILE_A = '#9db4dc', TILE_B = '#ecc680', LINE = '#2a2922', SEAM = '#141519';
  // Complex numbers as [re, im].
  function rect(r, a) { return [r * Math.cos(a), r * Math.sin(a)]; }
  function add(a, b) { return [a[0] + b[0], a[1] + b[1]]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1]]; }
  function div(a, k) { return [a[0] / k, a[1] / k]; }
  var O = [0, 0], RAD = Math.PI / 180;

  // Robinson triangles for kites (0) and darts (1). Halves pair across BC,
  // so each triangle strokes AB and AC.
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
        if (col === 0) {
          var q = add(a, div(sub(b, a), PHI)), r = add(b, div(sub(c, b), PHI));
          out.push([1, r, q, b], [0, q, a, r], [0, c, a, r]);
        } else {
          var p = add(c, div(sub(a, c), PHI));
          out.push([1, b, p, a], [0, p, c, b]);
        }
      });
      tris = out;
    }
    return tris.map(function (T) { return { col: T[0], pts: [T[1], T[2], T[3]], edges: [[T[1], T[2]], [T[1], T[3]]] }; });
  }

  // Robinson triangles for thin (0) and thick (1) rhombs. Halves pair across
  // BC, so each triangle strokes CA and AB.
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
        if (col === 0) {
          var p = add(a, div(sub(b, a), PHI));
          out.push([0, c, p, b], [1, p, c, a]);
        } else {
          var q = add(b, div(sub(a, b), PHI)), r = add(b, div(sub(c, b), PHI));
          out.push([1, r, c, a], [1, q, r, b], [0, r, q, a]);
        }
      });
      tris = out;
    }
    return tris.map(function (T) { return { col: 1 - T[0], pts: [T[1], T[2], T[3]], edges: [[T[3], T[1]], [T[1], T[2]]] }; });
  }

  // Fill one half of the card: the patch's inscribed circle covers it.
  function half(ctx, tris, radius, x0) {
    var cx = x0 + W / 4, cy = H / 2, reach = Math.hypot(W / 4, H / 2) / Math.cos(Math.PI / 10), k = reach / radius;
    function xy(z) { return [cx + z[0] * k, cy - z[1] * k]; }
    ctx.save();
    ctx.beginPath(); ctx.rect(x0, 0, W / 2, H); ctx.clip();
    tris.forEach(function (t) {
      ctx.beginPath();
      t.pts.forEach(function (z, i) { var p = xy(z); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); });
      ctx.closePath(); ctx.fillStyle = t.col ? TILE_B : TILE_A; ctx.fill();
      // A hairline of the fill closes the gaps that antialiasing leaves.
      ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 0.6; ctx.stroke();
    });
    ctx.beginPath();
    tris.forEach(function (t) { t.edges.forEach(function (e) { var u = xy(e[0]), v = xy(e[1]); ctx.moveTo(u[0], u[1]); ctx.lineTo(v[0], v[1]); }); });
    ctx.strokeStyle = LINE; ctx.lineWidth = 1.1; ctx.lineCap = 'round'; ctx.stroke();
    ctx.restore();
  }

  var ctx = document.getElementById('tiles').getContext('2d');
  ctx.scale(2, 2);
  half(ctx, kitesAndDarts(6), PHI, 0);
  half(ctx, rhombs(6), 1, W / 2);
  ctx.fillStyle = SEAM; ctx.fillRect(W / 2 - 2, 0, 4, H);

  ShareCard.words({
    title: 'Aperiodic Pair Gallery',
    text: 'Six tilings that never repeat, each built from two tiles.',
    path: 'aperiodic-pairs',
    layout: 'panel'
  });
  document.body.dataset.ready = '1';
</script>
</body></html>`;

card({ html, out: OUT }).catch(e => { console.error(e); process.exit(1); });
