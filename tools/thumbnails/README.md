# Thumbnails

The builder page shows a 120 px picture beside most of its entries. The two
NFT pictures are the artworks themselves. Nifty Ink's is a crop of a screenshot of one piece, `assets/thumbs/nifty-ink.jpg`. The other pictures live in `assets/thumbs/`,
and one script here draws each of them, except the four audits, which share `audits.js`. The scripts need only Node. Each
prints the file it wrote and the file's size. Rerun a script after you change
it, then check the result with `frames.js`.

| Picture | Script | What it shows |
|---|---|---|
| `assets/thumbs/traffic-sim.svg`, `traffic-sim-dark.svg` | `traffic-sim.js` | A clockwise ring with a jam moving backwards on a 10 s loop. Car positions and speeds come from the simulator engine |
| `assets/thumbs/northwind.svg`, `northwind-dark.svg` | `northwind.js` | A square dashboard in the app's Bridge theme, light and dark, on an 8 s loop: a navy header with a gold diamond, navy bars in light and gold in dark. The sales bars grow in, then a new order arrives: a gold row slides into the order list, the count ticks from 829 to 830, the ORDERS badge flashes and the latest bar rises |
| `assets/thumbs/e8.svg` | `e8.js` | A dark, near-full-circle view of all 240 E8 roots moving through the Petrie, Octagonal and Squares presets on a 6 s loop. `e8-light.svg` preserves the earlier light 12 s version |
| `assets/thumbs/leech.gif` | `leech.js` | A black circle of all 196,560 Leech balls as white dots, cutting between the explorer's 30-fold, 36-fold and 42-fold views every 1 s. Each ball is a disc of radius 1.2 px at 240 px, brighter where balls pile up. Three frames of 240 px greys come to about 72 KB, written by the script's own GIF encoder |
| `assets/nonrup-thumb.js`, `assets/rid-paper-thumb.js`, `assets/undecanope-paper-thumb.js` | `nonrup.js` | A canvas, drawn live on the page: a solid turns and sways slowly. The script writes the page's thumbnail code with the solid's vertices and faces baked in from `app/nonrup/models.js`. Run `node tools/thumbnails/nonrup.js stellated nonrup-thumb nonrup-thumb.js`, then `rid rid-paper-thumb rid-paper-thumb.js` and `c11 undecanope-paper-thumb undecanope-paper-thumb.js`. A paper page reuses the same file and names its own canvas in the script tag: `<script data-canvas="rid-paper-page-thumb" src="…">` |
| `assets/thumbs/tiling-explorer.svg` | `tiling-explorer.js` | A patch of the Hat tiling that morphs from chevron to comet and back on a 10 s loop: 0.5 s still, 4.5 s sliding, each way. Light-mode Pastel colours, drawn from the explorer's own engine in `app/tiles/` |
| `assets/hyperbolic-thumb.js`, `assets/thumbs/hyperbolic.webp` | Written by hand; the still from `../hyperbolic/thumb.js` | A canvas, drawn live on the page: the {7,3} heptagon tiling in the Poincaré disk drifts round a small circle on a 10 s loop, with a transparent background for both themes. It is a cut-down copy of the explorer's shader with its eight-colour colouring baked in. The still WebP stands in where WebGL 2 is missing |
| `assets/thumbs/krinkle.svg` | `krinkle.js` | The (3, 7, 22') Modulo Krinkle tiling of the share card, centred on the swirl, zooming gently in and out on a 5 s loop. Pastel 1 colours, one per wedge, from `app/tiles/krinkle/tiling.js` |
| `assets/thumbs/puzzle.jpg` | `puzzle.js` | A still of a Hat patch built in the Tiling Puzzle by three presses of Fill a ring, coloured by ring in light-mode Pastel. The page draws it, so this script needs the Playwright install in `tools/tiling-video/` |
| `assets/thumbs/aperiodic-pairs.svg` | `aperiodic-pairs.js` | Penrose kites and darts in the gallery's light colours, zooming in and out about the central sun over 7 s |
| `assets/thumbs/dice-to-seed.svg` | `dice-to-seed.js` | Six red dice thrown into the corner of a craps table. They settle, rest and fade on an 11 s loop |
| `assets/thumbs/pentrys.svg` | `pentrys.js` | A still: a glowing X falls above a stack of six pieces in a dark well. The colours and lighting are the game's own, from `app/pentrys/pieces.js` and `app/pentrys/draw.js` |
| `assets/thumbs/smash.svg` | `smash.js` | A monitor showing a white web page takes a hammer blow: cracks, black ink, then lines of stuck pixels, and back to whole on an 8 s loop. The damage is the page's own, from `app/smash/damage.js` with seed 7 |
| `assets/thumbs/roll-shapes.svg`, `roll-shapes-dark.svg` | `roll-shapes.js` | The share card's curve: a circle rolling inside a rounded heptagon draws a rainbow curve of 51 laps with 7-fold symmetry. It draws in 7 s, holds for 2 s and undraws in 0.5 s, on a 9.8 s loop. The curve is the app's own, from `app/roll-shapes/` |
| `assets/thumbs/sieve.svg` | `sieve.js` | A hundred square, 0 to 99. 2, 3, 5 and 7 are chosen in turn and their multiples turn pale, until only primes stay grey, then it fades back on an 8 s loop. The rules and colours are the page's own, from `app/sieve/model.js` |
| `assets/thumbs/retuner.svg` | `retuner.js` | The left half of ReTuner's keyboard. The note keys breathe and the octave rings turn, slowly |
| `assets/thumbs/dino-dash.svg` | `dino-dash.js` | A lap of a Dino Dash maze on a 6.4 s loop: coins, the "Yay!" at the tenth, a dinosaur, a cat and an eagle |
| `assets/thumbs/sonic-asteroids.svg` | `sonic-asteroids.js` | Sonic fires rings at a Mario head, which bursts into two Luigis, on a 6 s loop |
| `assets/thumbs/highlight-buffs.svg` | `highlight-buffs.js` | A still: the plugin's seven ring colours round planets on a Dark Forest map |
| `assets/thumbs/weth9.svg`, `uniswap-v2.svg`, `dai.svg`, `permit2.svg` | `audits.js` | Stills of the diagrams on each audit's social card in `tools/social-cards/cards.html`, cut down to what reads at 120 px: ETH and WETH with arrows, the x·y=k curve, the price band round $1, and signers split 83% and 17% |
| `assets/cryptopunks-punk.png` | Composed at 24 × 24 from the original layer system, using the [CC0 clean-room layer set](https://github.com/cryptopunksnotdead/punks.whitelabel) | A synthetic Male 4 punk with Luxurious Beard and Earring. This combination does not occur in the original 10,000. The page and builder thumbnail mirror it to face left. The sharing card keeps it facing right |
| `assets/thumbs/salary-loan.svg` | `salary-loan.js` | A still: a risk scale for loan-to-value, green on the left where low is safe, amber, then red where liquidation starts at 80%. A marker sits at 25%. It is the diagram on the guide's social card |
| `assets/thumbs/polygonal-spectre.svg` | `polygonal-spectre.js` | A still of the paper's default tile, p = 29/50 and h = 13/50, with the plain Spectre dashed beneath. Built as in `papers/verify-polygonal-spectre.py` |
| `assets/thumbs/undecanope.svg` | `undecanope.js` | A still of the Undecanope for its paper, in the view and shading of the explorer's thumbnail at its first frame, on the Polygonal Spectre still's paper colour |
| `assets/thumbs/rid.svg` | `rid.js` | A still of the purple rhombicosidodecahedron for the independent audit of its Nopert certificate, in the same view and shading format as the Undecanope paper still |
| `assets/thumbs/rcn.svg` | `rcn.js` | A still: C4 D4 E'4 G4 on a staff, with the numeric accidental 5 before E'4 |
| `assets/thumbs/harmony.svg` | `harmony.js` | A still: the divisors of 60 as tiles, with the major triad 4:5:6 in blue and the minor triad 10:12:15 in red |

Run any of them from anywhere, for example `node tools/thumbnails/dino-dash.js`.

## Notes

- The page clips the tilings, ReTuner and Highlight Buffs to a circle, like
  the NFT artworks. It shows the dice, Northwind, Pentrys, Smash Screen, the sieve, the Tiling Puzzle and the two games as rounded squares:
  `.thumb-link.square` in `index.html`.
- The game pictures use each game's own colours and sprites, ported from its
  repo. The ReTuner keys are measured from a screenshot of the live app.
- The dice come from a small rigid-body simulation. The script defaults to
  seed 334. `node tools/thumbnails/dice-to-seed.js --search` tries 400 throws
  and lists the good ones, where every die lands flat, apart from the others
  and in view. Pass a seed to draw another throw.
- The dice faces animate with CSS keyframes, each written as translate,
  rotate, skewX and scale. Keep that form. Browsers blend two `matrix()`
  keyframes by taking each matrix apart, and a face nearly edge-on then
  smears across the picture for a frame.
- The other pictures animate with SMIL. SMIL and CSS animations both run
  inside an `<img>` in every current browser. Scripts do not, so none of the
  pictures uses one.
- `frames.js` renders a picture at chosen moments into one sheet, clipped as
  the page clips it. It needs the Playwright install in `tools/tiling-video/`.
