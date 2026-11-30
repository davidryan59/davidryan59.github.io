/* The motion between David's stills, copied from renders/motion-v08.html
   (the same code as v06 and v07). KEYS comes from sequences.json. */
(function (root) {
  'use strict';
  var KEYS = root.FRACTAL_KEYS;
  var SPEED = 0.3, MIN_LEG = 2.0, MAX_LEG = 4.0; // frame widths a second; seconds

  function det(m) { return m[0] * m[3] - m[1] * m[2]; }
  function rot(th, x, y) { var c = Math.cos(th), s = Math.sin(th); return [c * x - s * y, s * x + c * y]; }
  // The turn between two stills: the angle that best lines up the second
  // matrix with the first, snapped to 45°. Under 30° counts as no turn. A
  // half turn goes clockwise, the way Rotate R turns.
  function turnBetween(m0, m1) {
    var dot = m0[0] * m1[0] + m0[1] * m1[1] + m0[2] * m1[2] + m0[3] * m1[3];
    var cross = m0[0] * m1[1] - m0[1] * m1[0] + m0[2] * m1[3] - m0[3] * m1[2];
    var th = Math.atan2(cross, dot) * 180 / Math.PI;
    if (det(m0) * det(m1) < 0 || Math.abs(th) < 30) return 0;
    th = Math.round(th / 45) * 45;
    if (th === 180) th = -180;
    return th * Math.PI / 180;
  }
  function legOf(k0, k1) {
    var kids = Object.keys(k0).filter(function (c) { return k1[c]; }), moves = {}, far = 0;
    kids.forEach(function (c) {
      var m0 = k0[c], m1 = k1[c], th = turnBetween(m0, m1);
      var u = rot(-th, m1[0], m1[1]), v = rot(-th, m1[2], m1[3]);
      var t1 = [u[0], u[1], v[0], v[1]];
      var size = Math.hypot(m0[0], m0[1], m0[2], m0[3]) / 2;
      var dist = Math.hypot(m1[4] - m0[4], m1[5] - m0[5]) + Math.abs(th) * size +
        Math.hypot(t1[0] - m0[0], t1[1] - m0[1], t1[2] - m0[2], t1[3] - m0[3]) / 2;
      far = Math.max(far, dist);
      moves[c] = { m0: m0, t1: t1, m1: m1, th: th, moving: dist > 1e-6 };
    });
    return { moves: moves, kids: kids, T: Math.max(MIN_LEG, Math.min(MAX_LEG, far / SPEED)) };
  }
  function at(mv, u) {
    var L = [0, 1, 2, 3].map(function (i) { return mv.m0[i] + (mv.t1[i] - mv.m0[i]) * u; });
    var p = rot(mv.th * u, L[0], L[1]), q = rot(mv.th * u, L[2], L[3]);
    return [p[0], p[1], q[0], q[1], mv.m0[4] + (mv.m1[4] - mv.m0[4]) * u, mv.m0[5] + (mv.m1[5] - mv.m0[5]) * u];
  }

  // Stills the children pass through without stopping, by index from 0
  // (David, 2026-11-30: F6 still 3).
  var PASS = { F6: [2] };
  // A leg through a still without stopping: every entry of each child's
  // matrix follows the quadratic through the three stills, so the path bends
  // smoothly at the middle still. One 1 − cos pace covers the whole leg.
  function passLeg(k0, kv, k1) {
    var a = legOf(k0, kv), b = legOf(kv, k1), d1 = 0, d2 = 0;
    a.kids.forEach(function (c) {
      var m0 = k0[c], mv = kv[c], m1 = k1[c];
      d1 = Math.max(d1, Math.hypot(mv[4] - m0[4], mv[5] - m0[5])); d2 = Math.max(d2, Math.hypot(m1[4] - mv[4], m1[5] - mv[5]));
    });
    var sm = d1 + d2 > 0 ? d1 / (d1 + d2) : 0.5, moves = {};
    a.kids.forEach(function (c) { moves[c] = { m0: k0[c], via: kv[c], m1: k1[c], sm: sm, moving: a.moves[c].moving || b.moves[c].moving }; });
    return { moves: moves, kids: a.kids, T: Math.max(MIN_LEG, Math.min(MAX_LEG, (d1 + d2) / SPEED)) };
  }
  function viaAt(mv, s) {
    var h = mv.sm, w0 = (s - h) * (s - 1) / h, wv = s * (s - 1) / (h * (h - 1)), w1 = s * (s - h) / (1 - h);
    return mv.m0.map(function (v, i) { return w0 * v + wv * mv.via[i] + w1 * mv.m1[i]; });
  }

  var SEQS = Object.keys(KEYS).map(function (id) {
    var keys = KEYS[id], legs = [], clock = 0;
    for (var i = 0; i < keys.length - 1; i++) {
      var l;
      if ((PASS[id] || []).indexOf(i + 1) >= 0 && i + 2 < keys.length) { l = passLeg(keys[i], keys[i + 1], keys[i + 2]); i++; }
      else l = legOf(keys[i], keys[i + 1]);
      l.t0 = clock; clock += l.T; legs.push(l);
    }
    return { id: id, keys: keys, legs: legs, T: clock };
  });
  // The rule at time t: every child on its straight path, the clock steady.
  function stateAt(seq, t) {
    t = Math.max(0, Math.min(seq.T - 1e-9, t));
    var i = 0; while (i < seq.legs.length - 1 && t >= seq.legs[i + 1].t0) i++;
    var leg = seq.legs[i], u = (t - leg.t0) / leg.T;
    // The pace: s(u) = u − sin(2πu)/2π, so the speed 1 − cos 2πu is zero at each still.
    var s = u - Math.sin(2 * Math.PI * u) / (2 * Math.PI);
    var kids = leg.kids.map(function (c) { return { name: c, matrix: leg.moves[c].via ? viaAt(leg.moves[c], s) : at(leg.moves[c], s), moving: leg.moves[c].moving }; })
      .filter(function (k) { return Math.abs(det(k.matrix)) > 1e-7 || k.moving; });
    return { kids: kids, leg: i, u: u };
  }

  // The camera: fit the points the page draws, smoothed over half a second.
  var NPTS = 2000, DEPTH = 40, RAND = (function () {
    var a = 20261129, out = new Float32Array(NPTS * DEPTH);
    for (var i = 0; i < out.length; i++) {
      a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; out[i] = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    return out;
  })();
  function weights(kids) {
    var ws = kids.map(function (k) { return Math.max(Math.sqrt(Math.abs(det(k.matrix))), 1e-4); });
    var total = ws.reduce(function (a, w) { return a + w; }, 0), run = 0;
    return ws.map(function (w) { run += w / total; return run; });
  }
  function points(kids) {
    var cum = weights(kids), out = [];
    for (var s = 0; s < NPTS; s++) {
      var A = 1, B = 0, Cc = 0, D = 1, E = 0, F = 0;
      for (var d = 0; d < DEPTH; d++) {
        var r = RAND[s * DEPTH + d], j = 0; while (j < kids.length - 1 && cum[j] < r) j++;
        var m = kids[j].matrix, a = A * m[0] + Cc * m[1], b = B * m[0] + D * m[1], c = A * m[2] + Cc * m[3], dd = B * m[2] + D * m[3];
        E = A * m[4] + Cc * m[5] + E; F = B * m[4] + D * m[5] + F; A = a; B = b; Cc = c; D = dd;
      }
      out.push([E, F]);
    }
    return out;
  }
  function gauss(values, sigma) {
    var n = values.length, out = new Array(n), r = Math.ceil(sigma * 3);
    for (var i = 0; i < n; i++) {
      var s = 0, w = 0;
      for (var j = -r; j <= r; j++) { var g = Math.exp(-j * j / (2 * sigma * sigma)); s += g * values[Math.max(0, Math.min(n - 1, i + j))]; w += g; }
      out[i] = s / w;
    }
    return out;
  }
  function extent(vals) { var v = vals.slice().sort(function (a, b) { return a - b; }), k = Math.floor(v.length * 0.002); return [v[k], v[v.length - 1 - k]]; }
  function camera(seq) {
    var N = Math.max(60, Math.round(seq.T * 12)), cx = [], cy = [], ls = [], ext = [];
    for (var i = 0; i <= N; i++) {
      var P = points(stateAt(seq, seq.T * i / N).kids);
      var ex = extent(P.map(function (p) { return p[0]; })), ey = extent(P.map(function (p) { return p[1]; }));
      cx.push((ex[0] + ex[1]) / 2); cy.push((ey[0] + ey[1]) / 2); ls.push(Math.log(0.86 / Math.max(ex[1] - ex[0], ey[1] - ey[0], 1e-3))); ext.push([ex, ey]);
    }
    var sig = 0.25 * N / seq.T;
    cx = gauss(cx, sig); cy = gauss(cy, sig); ls = gauss(ls, sig);
    for (i = 0; i <= N; i++) {
      var e = ext[i], k = Math.exp(ls[i]);
      var worst = k * Math.max(Math.abs(e[0][0] - cx[i]), Math.abs(e[0][1] - cx[i]), Math.abs(e[1][0] - cy[i]), Math.abs(e[1][1] - cy[i]));
      if (worst > 0.47) ls[i] -= Math.log(worst / 0.47);
    }
    return function (t) {
      var x = Math.max(0, Math.min(N, t / seq.T * N)), i0 = Math.min(N - 1, Math.floor(x)), f = x - i0;
      return { cx: cx[i0] + (cx[i0 + 1] - cx[i0]) * f, cy: cy[i0] + (cy[i0 + 1] - cy[i0]) * f, s: Math.exp(ls[i0] + (ls[i0 + 1] - ls[i0]) * f) };
    };
  }

  root.MotionCore = { SEQS: SEQS, stateAt: stateAt, camera: camera, det: det, weights: weights };
})(window);
