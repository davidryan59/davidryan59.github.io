/* Builds a share card from its settings and its picture. The editor
   (editor.html) and the renderer (compose.html, run by compose-render.js)
   both call this, so the card David sets in the editor is the card that
   ships. Needs words.js loaded first.

   ShareCard.compose(card, s, pictures, base) fills card, a 1200 x 630
   element, and returns a promise that resolves when its picture has loaded.
     s         one card's settings from card-settings.js
     pictures  that card's entry in renders/pictures/manifest.js:
               { variant: { file, w, h, kind } }, w and h in card pixels
     base      the address of the pictures folder, ending in '/'

   Settings:
     title, text, path   the words; '\n' starts a new line
     logo                true to show the app's branded name, where its
                         pictures include one, instead of the title
     logoHeight          the branded name's height in card pixels
     layout              'left' (words down the left) or 'panel' (words in
                         a dark panel at the centre)
     mode                'inlaid' (the picture in the space right of the
                         words) or 'full' (the picture fills the card). A
                         panel card is always full
     picture             which of the card's pictures to show
     fit                 'contain' (all of the picture shows) or 'cover'
                         (the picture fills its space, cropped)
     zoom, x, y          scale, then shift right and down, as percentages
                         of the picture's space
     frame               true to round the inlaid picture's corners and
                         clip it, for a scene rather than an object
     shade               0 to 1: how dark the shade behind left-hand words
                         is on a full picture */
(function () {
  'use strict';
  var W = 1200, H = 630;

  function el(parent, cls) {
    var d = document.createElement('div');
    d.className = cls;
    parent.appendChild(d);
    return d;
  }
  function place(d, x, y, w, h) {
    d.style.left = x + 'px'; d.style.top = y + 'px'; d.style.width = w + 'px'; d.style.height = h + 'px';
  }

  function compose(card, s, pictures, base) {
    card.innerHTML = '';
    delete card.dataset.warn;
    card.classList.add('sc-card');
    el(card, 'sc-ground');
    pictures = pictures || {};
    var layout = s.layout === 'panel' ? 'panel' : 'left';
    var mode = layout === 'panel' ? 'full' : (s.mode || 'inlaid');
    var logo = s.logo && pictures.logo ? { src: base + pictures.logo.file, height: s.logoHeight || 140 } : null;
    var words = ShareCard.words({ title: s.title, text: s.text, path: s.path, layout: layout, parent: card, logo: logo });

    var pic = pictures[s.picture];
    var loaded = Promise.resolve();
    if (pic) {
      var space = mode === 'full' ? { left: 0, right: W, top: 0, bottom: H } : ShareCard.pictureBox(words);
      var cw = space.right - space.left, ch = space.bottom - space.top;
      var holder = el(card, 'sc-picture' + (mode === 'inlaid' && s.frame ? ' sc-framed' : ''));
      place(holder, space.left, space.top, cw, ch);
      var fit = s.fit === 'cover' ? Math.max(cw / pic.w, ch / pic.h) : Math.min(cw / pic.w, ch / pic.h);
      var k = fit * (s.zoom || 100) / 100, w = pic.w * k, h = pic.h * k;
      var img = document.createElement('img');
      img.alt = '';
      img.style.left = ((cw - w) / 2 + (s.x || 0) / 100 * cw) + 'px';
      img.style.top = ((ch - h) / 2 + (s.y || 0) / 100 * ch) + 'px';
      img.style.width = w + 'px';
      img.style.height = h + 'px';
      loaded = new Promise(function (resolve) { img.onload = img.onerror = resolve; });
      img.src = base + pic.file;
      holder.appendChild(img);
      if (mode === 'full' && layout === 'left') {
        var shade = el(card, 'sc-shade');
        shade.style.opacity = s.shade == null ? 1 : s.shade;
      }
    } else if (s.picture) {
      card.dataset.warn = 'no picture "' + s.picture + '": run pictures.js';
    }
    var logoImg = words.querySelector('img');
    if (logoImg && !logoImg.complete) {
      loaded = Promise.all([loaded, new Promise(function (r) { logoImg.onload = logoImg.onerror = r; })]);
    }
    return loaded;
  }

  window.ShareCard = window.ShareCard || {};
  window.ShareCard.compose = compose;
})();
