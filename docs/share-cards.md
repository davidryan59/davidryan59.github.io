# Share cards

## Summary

A share card is the 1200 × 630 picture that Twitter, LinkedIn and WhatsApp
show for a drbuild.uk link. Each page's `og:image` names one card in
`social/`. Twitter shows the picture with no title under it, so the words on
the card are the only title a Twitter reader sees. Every card carries the
same three things in the same type: a title, a short paragraph and the page's
address. The pictures differ, and each one shows its own app. The standard
was set on 2026-12-02, with the Fractal Explorer card as the model.

## Implementation Checklist

- [x] Shared words: `tools/social-cards/words.css` and `words.js`
- [x] One composer for every card: `compose.js`, with settings in `card-settings.js`
- [x] Pictures without words for all 29 cards: `pictures.js`
- [x] Editor with every card live: `tools/social-cards/editor.html`
- [x] David set each card in the editor (2026-12-02); his settings are in `card-settings.js` and all 29 cards are in `social/`
- [x] Short addresses `/hat`, `/spectre` and `/hat-extended` in `redirects/`
- [x] Northwind card added in the Bridge theme: the words on Bridge navy, with the app's light home screen bleeding off the right edge. David chose it from six options (2026-12-02)
- [x] Northwind card redrawn from the current app, with the app's own logo in place of the Georgia title: the gold diamond, NORTHWIND in white and TRADERS in gold. The app's sidebar is masked out behind the words (2026-12-08)
- [x] Offer page card at `social/rebuild.jpg`: an old order spreadsheet behind the Northwind app, with the words on the site's dark ground (2026-12-08)
- [ ] Redo the Parfly card's picture when the app is released: David finds the road picture below standard (2026-12-02)
- [x] Old per-card scripts removed, and `cards.html` and `render.js` cut to the builder mosaic and the Twitter header (2026-12-02)

## The standard

- **Three elements only:** a title, a paragraph and the address. No eyebrow
  or category label above the title.
- **The paragraph takes two lines,** three at most, and about 15 words.
  `words.js` flags anything longer.
- **The address is always `drbuild.uk/<path>`,** using the page's short
  address where one exists. No bare `drbuild.uk`, no "Mint at", and no ` · `
  separators. A card's address must open the page, so add a redirect in
  `redirects/` before a card uses a new short address.
- **Light words on dark.** A card has one version, because `og:image` names
  one picture for every viewer, whatever their theme. Every card is dark
  where its words sit. A picture can still fill the card, as a tiling or the
  traffic map does.
- **One type:** Georgia. Title 76px in `#f3efe6`, paragraph 27px in
  `#cfc9bc`, address 34px in `#7fb0ee`. A title too wide for its box
  shrinks, down to 56px.

## Two layouts

| Layout | Class | For | Picture |
|---|---|---|---|
| Left | `sc-left` | Explorers, games, papers, art, the traffic simulator | Right of the words, in the space `ShareCard.pictureBox()` gives, with a border of two text lines. A picture that fills the card gets `.sc-shade` behind the words |
| Panel | `sc-panel` | Tilings, audits, guides | Fills the card. The words sit in a dark, blurred panel at the centre |

The builder card's mosaic is the one card with neither.

## Making the cards

Every card except the builder mosaic is a picture with no words, plus its
settings. The pipeline has three steps:

1. `node tools/social-cards/pictures.js [card ...]` draws each card's
   pictures from the apps themselves into `tools/social-cards/renders/pictures/`
   and lists them in `manifest.js` there. A card can have several pictures:
   an object on a transparent ground for an inlaid picture, a scene that fills
   the card, and the app's logo where its name is branded.
2. Open `tools/social-cards/editor.html` straight from disk. It shows every
   card live, with its words, layout, picture, fit, zoom, position, frame and
   shade beside it. Changes stay in that browser. Save settings file
   downloads them as `share-card-settings.json`.
3. `node tools/social-cards/compose-render.js [card ...] [--settings file.json] [--out dir]`
   saves each card as a JPEG under 300 KB, which WhatsApp needs. Without
   `--settings` it reads `card-settings.js`; without `--out` it writes to
   `social/`.

`compose.js` builds the card in both the editor and the renderer, so the
editor shows exactly what ships. Its header describes every setting.
`shoot.js` holds the server, the browser launch and the JPEG saving; it uses
Playwright's Chromium, or the installed Google Chrome where that is missing.

Branded names: Pentrys, Smash Screen and Northwind show their own logos in place of the
Georgia title. Every other card uses the Georgia title.

The builder mosaic is still drawn by `node tools/social-cards/render.js builder`.
