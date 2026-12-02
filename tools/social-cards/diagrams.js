/* The diagrams on the audit and guide cards, as SVG strings, drawn in dark
   ink for a light figure. pictures.js loads this file and draws each one on
   a light card. ShareDiagrams[key]() returns the markup. */
(function () {
  'use strict';
  var INK = '#3d3c63', LINE = '#1552a1', SOFT = '#e4e0f5';
  function arrow(d, id) {
    return '<path d="' + d + '" fill="none" stroke="' + LINE + '" stroke-width="4" marker-end="url(#' + id + ')"/>';
  }
  function head(id) {
    return '<marker id="' + id + '" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto">' +
      '<path d="M0 0 10 5 0 10z" fill="' + LINE + '"/></marker>';
  }
  var diagrams = {
    // ETH in, WETH out, one for one, and back again.
    weth9: function () {
      return '<svg width="520" height="220" viewBox="0 0 520 220" font-family="Georgia, serif"><defs>' + head('a1') + '</defs>' +
        '<circle cx="105" cy="110" r="72" fill="' + SOFT + '" stroke="#5b5a8a" stroke-width="4"/>' +
        '<text x="105" y="124" text-anchor="middle" font-size="40" fill="' + INK + '">ETH</text>' +
        '<rect x="318" y="20" width="180" height="180" rx="34" fill="#eef3fb" stroke="' + LINE + '" stroke-width="4" stroke-dasharray="11 8"/>' +
        '<circle cx="408" cy="110" r="62" fill="' + SOFT + '" stroke="#5b5a8a" stroke-width="4"/>' +
        '<text x="408" y="122" text-anchor="middle" font-size="31" fill="' + INK + '">WETH</text>' +
        arrow('M 190 72 C 230 38, 270 36, 304 60', 'a1') + arrow('M 304 160 C 270 184, 230 182, 190 148', 'a1') +
        '<text x="248" y="30" text-anchor="middle" font-size="21" fill="' + LINE + '">deposit</text>' +
        '<text x="248" y="208" text-anchor="middle" font-size="21" fill="' + LINE + '">withdraw</text>' +
        '<text x="248" y="120" text-anchor="middle" font-size="30" fill="' + INK + '">1 : 1</text></svg>';
    },
    // The constant product curve, with one trade along it.
    'uniswap-v2': function () {
      var X0 = 70, Y0 = 195, W = 420, H = 175, k = 0.09;
      function px(x) { return X0 + x * W; }
      function py(y) { return Y0 - y * H; }
      var pts = [];
      for (var x = 0.1; x <= 1.0001; x += 0.01) pts.push(px(x).toFixed(1) + ' ' + py(k / x).toFixed(1));
      var ax = 0.22, bx = 0.42, ay = k / ax, by = k / bx;
      return '<svg width="520" height="220" viewBox="0 0 520 220" font-family="Georgia, serif">' +
        '<path d="M ' + X0 + ' 12 V ' + Y0 + ' H 505" fill="none" stroke="#8a8578" stroke-width="2.5"/>' +
        '<path d="M ' + pts.join(' L ') + '" fill="none" stroke="' + LINE + '" stroke-width="5" stroke-linecap="round"/>' +
        '<path d="M ' + px(ax) + ' ' + py(ay) + ' H ' + px(bx) + ' V ' + py(by) + '" fill="none" stroke="#c0263b" stroke-width="3" stroke-dasharray="8 6"/>' +
        '<circle cx="' + px(ax) + '" cy="' + py(ay) + '" r="8" fill="#c0263b"/><circle cx="' + px(bx) + '" cy="' + py(by) + '" r="8" fill="#c0263b"/>' +
        '<text x="' + (px(ax) + px(bx)) / 2 + '" y="' + (py(ay) - 10) + '" text-anchor="middle" font-size="22" fill="#c0263b">Δx</text>' +
        '<text x="' + (px(bx) + 10) + '" y="' + (py(ay) + py(by)) / 2 + '" font-size="22" fill="#c0263b">Δy</text>' +
        '<text x="330" y="70" font-size="34" fill="' + INK + '">x · y = k</text>' +
        '<text x="500" y="215" text-anchor="end" font-size="18" fill="#8a8578">reserve x</text>' +
        '<text x="' + (X0 - 10) + '" y="22" text-anchor="end" font-size="18" fill="#8a8578">y</text></svg>';
    },
    // A year of the price, held in a narrow band around one dollar.
    dai: function () {
      var X0 = 90, X1 = 500, Yc = 112, pts = [];
      for (var i = 0; i <= 200; i++) {
        var t = i / 200, wob = Math.sin(t * 47) * 0.5 + Math.sin(t * 131 + 1.3) * 0.3 + Math.sin(t * 17 + 0.4) * 0.35;
        pts.push((X0 + t * (X1 - X0)).toFixed(1) + ' ' + (Yc - wob * 9).toFixed(1));
      }
      return '<svg width="520" height="195" viewBox="0 0 520 195" font-family="Georgia, serif">' +
        '<rect x="' + X0 + '" y="' + (Yc - 26) + '" width="' + (X1 - X0) + '" height="52" fill="#eef3fb"/>' +
        '<path d="M ' + X0 + ' ' + Yc + ' H ' + X1 + '" stroke="#8a8578" stroke-width="2.5" stroke-dasharray="9 7"/>' +
        '<path d="M ' + pts.join(' L ') + '" fill="none" stroke="' + LINE + '" stroke-width="4" stroke-linejoin="round"/>' +
        '<text x="' + (X0 - 12) + '" y="' + (Yc + 7) + '" text-anchor="end" font-size="22" fill="' + INK + '">$1.00</text>' +
        '<text x="' + X0 + '" y="48" font-size="34" fill="' + INK + '">1 DAI ≈ $1</text>' +
        '<path d="M ' + X0 + ' 162 H ' + X1 + '" stroke="#8a8578" stroke-width="2.5"/>' +
        '<text x="' + X1 + '" y="186" text-anchor="end" font-size="18" fill="#8a8578">time</text></svg>';
    },
    // A risk scale for loan-to-value: low is safe, high is liquidated. A marker at 25%.
    'salary-loan': function () {
      var X0 = 20, W = 480, Y = 84, H = 46;
      function at(p) { return X0 + W * p / 100; }
      function seg(a, b, fill, label, ink) {
        return '<rect x="' + at(a) + '" y="' + Y + '" width="' + (at(b) - at(a)) + '" height="' + H + '" fill="' + fill + '"/>' +
          '<text x="' + (at(a) + at(b)) / 2 + '" y="' + (Y + 30) + '" text-anchor="middle" font-size="24" fill="' + ink + '">' + label + '</text>';
      }
      return '<svg width="520" height="196" viewBox="0 0 520 196" font-family="Georgia, serif"><defs>' +
        '<clipPath id="bar"><rect x="' + X0 + '" y="' + Y + '" width="' + W + '" height="' + H + '" rx="14"/></clipPath></defs>' +
        '<g clip-path="url(#bar)">' + seg(0, 50, '#2f8f5b', 'safe', '#fff') + seg(50, 80, '#e3b341', 'careful', INK) + seg(80, 100, '#c0263b', 'danger', '#fff') + '</g>' +
        '<path d="M ' + at(80) + ' ' + (Y - 16) + ' V ' + (Y + H + 16) + '" stroke="#c0263b" stroke-width="3" stroke-dasharray="8 6"/>' +
        '<path d="M ' + (at(25) - 13) + ' ' + (Y - 28) + ' H ' + (at(25) + 13) + ' L ' + at(25) + ' ' + (Y - 6) + ' Z" fill="' + INK + '"/>' +
        '<text x="' + at(25) + '" y="' + (Y - 44) + '" text-anchor="middle" font-size="32" fill="' + INK + '">your loan: 25%</text>' +
        '<text x="' + at(80) + '" y="' + (Y + H + 42) + '" text-anchor="middle" font-size="22" fill="#c0263b">liquidation starts</text></svg>';
    },
    // One code-size check sends each signer down one of two paths.
    permit2: function () {
      function box(y, name, share) {
        return '<rect x="300" y="' + y + '" width="205" height="84" rx="16" fill="#eef3fb" stroke="' + LINE + '" stroke-width="4"/>' +
          '<text x="402" y="' + (y + 38) + '" text-anchor="middle" font-size="28" fill="' + INK + '">' + name + '</text>' +
          '<text x="402" y="' + (y + 67) + '" text-anchor="middle" font-size="19" fill="#8a8578">' + share + ' of signers</text>';
      }
      return '<svg width="520" height="220" viewBox="0 0 520 220" font-family="Georgia, serif"><defs>' + head('a2') + '</defs>' +
        '<circle cx="95" cy="110" r="68" fill="' + SOFT + '" stroke="#5b5a8a" stroke-width="4"/>' +
        '<text x="95" y="120" text-anchor="middle" font-size="30" fill="' + INK + '">signer</text>' +
        arrow('M 168 88 C 205 60, 240 52, 286 52', 'a2') + arrow('M 168 132 C 205 160, 240 168, 286 168', 'a2') +
        '<text x="222" y="38" text-anchor="middle" font-size="20" fill="' + LINE + '">no code</text>' +
        '<text x="222" y="200" text-anchor="middle" font-size="20" fill="' + LINE + '">code</text>' +
        box(10, 'ecrecover', '83%') + box(126, 'ERC-1271', '17%') + '</svg>';
    },
    // A synthetic punk built from the original 24 x 24 layer system leads.
    cryptopunks: function () {
      return '<div class="punk-audit-visual"><img src="/assets/cryptopunks-punk.png" alt="">' +
        '<div class="punk-solvency"><strong>3,145.1533 ETH</strong>' +
        '<span>balance = liabilities</span><small>exactly, to the wei</small></div></div>';
    }
  };

  window.ShareDiagrams = diagrams;
})();
