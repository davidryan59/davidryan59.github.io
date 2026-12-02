/* Puts the words on a share card: a title, a short paragraph and the page's
   address. Styles are in words.css. Load both in a card page:

     <link rel="stylesheet" href="/tools/social-cards/words.css">
     <script src="/tools/social-cards/words.js"></script>

   ShareCard.words({ title, text, path, layout, parent, logo }) adds the
   words to parent, a 1200 x 630 card element (the page body by default).
   A '\n' in the title or the text starts a new line. path is the part after
   drbuild.uk/, such as 'sieve'. layout is 'left' (the default) or 'panel'.
   logo, where an app has a branded name, is { src, height }: a picture
   that stands in for the title.

   A title stays on its lines: a line too wide for its box shrinks the title,
   down to 56px. The text should take two lines, three at most, so a longer
   text is flagged in the card's dataset.warn, which shoot.js prints.

   ShareCard.pictureBox(words) gives the space right of left-hand words, as
   { left, right, top, bottom } in card pixels. Its border is two text lines
   on every side, as on the Fractal Explorer card. A card shown scaled down,
   as in the editor, gives the same numbers. */
(function () {
  'use strict';
  var W = 1200, H = 630, MIN_TITLE = 56, MAX_LINES = 3;

  function add(parent, tag, cls, text) {
    var el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    parent.appendChild(el);
    return el;
  }

  function warn(card, message) {
    card.dataset.warn = (card.dataset.warn ? card.dataset.warn + '; ' : '') + message;
  }

  // The rendered lines of an element, from its text's line boxes.
  function lineCount(el) {
    var range = document.createRange(), tops = [];
    range.selectNodeContents(el);
    Array.prototype.forEach.call(range.getClientRects(), function (r) {
      if (!tops.some(function (t) { return Math.abs(t - r.top) < 2; })) tops.push(r.top);
    });
    return tops.length;
  }

  function words(o) {
    var card = o.parent || document.body;
    var box = add(card, 'div', 'sc-words sc-' + (o.layout || 'left'));
    if (o.logo) {
      var img = add(box, 'img', 'sc-logo');
      img.src = o.logo.src;
      img.style.height = o.logo.height + 'px';
      img.alt = o.title;
    } else {
      var h1 = add(box, 'h1', '', o.title);
      var size = parseFloat(getComputedStyle(h1).fontSize);
      while (h1.scrollWidth > h1.clientWidth + 1 && size > MIN_TITLE) { size -= 1; h1.style.fontSize = size + 'px'; }
      if (h1.scrollWidth > h1.clientWidth + 1) warn(card, 'title too wide even at ' + MIN_TITLE + 'px');
    }
    var p = add(box, 'p', '', o.text);
    add(box, 'div', 'sc-site', 'drbuild.uk/' + o.path);
    var lines = lineCount(p);
    box.dataset.lines = lines;
    if (lines > MAX_LINES) warn(card, 'text takes ' + lines + ' lines; keep it to two, three at most');
    return box;
  }

  // Card pixels, whatever scale the card is shown at.
  function frame(box) {
    var card = box.parentNode, r = card.getBoundingClientRect();
    return { left: r.left, top: r.top, k: r.width / W };
  }

  function pictureBox(box) {
    var f = frame(box), right = 0;
    Array.prototype.forEach.call(box.children, function (el) {
      if (el.tagName === 'IMG') { right = Math.max(right, el.getBoundingClientRect().right); return; }
      var range = document.createRange();
      range.selectNodeContents(el);
      Array.prototype.forEach.call(range.getClientRects(), function (r) { right = Math.max(right, r.right); });
    });
    var p = box.querySelector('p'), border = Math.round(2 * parseFloat(getComputedStyle(p).lineHeight));
    right = (right - f.left) / f.k;
    return { left: Math.round(right) + border, right: W - border, top: border, bottom: H - border };
  }

  window.ShareCard = window.ShareCard || {};
  window.ShareCard.words = words;
  window.ShareCard.pictureBox = pictureBox;
  window.ShareCard.W = W;
  window.ShareCard.H = H;
})();
