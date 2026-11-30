'use strict';

// Fractal Explorer browser check. It keeps to what a person would not notice
// by using the app for a minute: the drag geometry of every handle on every
// frame, the grid fill, the saved and address formats, the phone fit, and a
// clean console. Labels, tooltips and button wiring are left to the eye.
//
// Usage: node tools/fractal/browser-check.js [url]
// The url defaults to http://localhost:8000/app/fractal/. A file:// url to
// app/fractal/index.html works too. Set CHROMIUM to a browser binary when
// Playwright has none installed.

const assert = require('assert');
let chromium;
try { ({ chromium } = require('playwright')); }
catch (error) { ({ chromium } = require('../tiling-video/node_modules/playwright-core')); }

const url = process.argv[2] || 'http://localhost:8000/app/fractal/';
const executablePath = process.env.CHROMIUM || undefined;
const M = require('../../app/fractal/model.js');
let checks = 0;
function check(condition, message) { assert(condition, message); checks++; }
function equal(actual, expected, message) { assert.strictEqual(actual, expected, message); checks++; }

// An address for a rule, as the app writes it.
function ruleAddress(saved) {
  const text = Buffer.from(encodeURIComponent(JSON.stringify(saved)).replace(/%([0-9A-F]{2})/g, (_, p) => String.fromCharCode(parseInt(p, 16))), 'binary')
    .toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return url + '#rule=' + text;
}
// The saved rule in a page's address, or a preset's rule for #demo=.
function readAddress(page) {
  return page.evaluate(() => {
    const hash = location.hash.slice(1);
    if (hash.startsWith('demo=')) { const preset = window.FractalPresets.find(p => p.key === hash.slice(5)); return { rule: preset.rule, current: preset.current || preset.rule.letters[0].id }; }
    let text = hash.slice(5).replace(/-/g, '+').replace(/_/g, '/'); while (text.length % 4) text += '=';
    const binary = atob(text); let escaped = '';
    for (let i = 0; i < binary.length; i++) escaped += '%' + binary.charCodeAt(i).toString(16).padStart(2, '0');
    const saved = JSON.parse(decodeURIComponent(escaped));
    return { rule: saved.rule, current: saved.current || saved.rule.letters[0].id };
  });
}
async function matrices(page) {
  const { rule, current } = await readAddress(page);
  return rule.letters.find(l => l.id === current).children.map(c => c.matrix);
}
const same = (m, want) => m.every((v, i) => Math.abs(v - want[i]) < 1e-9);
const nearly = (m, want, tolerance) => m.every((v, i) => Math.abs(v - want[i]) < (tolerance || 0.01));
const show = m => m.map(v => v.toFixed(4)).join(', ');

(async () => {
  const browser = await chromium.launch(executablePath ? { executablePath } : undefined);
  const errors = [];
  async function newPage(viewport, options) {
    const page = await browser.newPage(Object.assign({ viewport: viewport || { width: 1440, height: 900 } }, options));
    page.setDefaultTimeout(8000);
    await page.route('**/*', route => {
      const target = new URL(route.request().url());
      if (target.protocol === 'file:' || target.hostname === '127.0.0.1' || target.hostname === 'localhost') route.continue();
      else route.abort();
    });
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error' && !message.text().startsWith('Failed to load resource:')) errors.push(message.text()); });
    return page;
  }
  async function open(page, address) {
    await page.goto('about:blank');
    await page.goto(address, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#status-badge', { state: 'attached' });
    await page.waitForTimeout(100);
  }

  // The editor fits the parent frame plus an 8% margin inside a 24-pixel
  // inset. px maps a frame point, y up, to page pixels for each frame.
  const h = Math.sqrt(3) / 2;
  async function editorMap(page, frame) {
    const box = await page.locator('#rule-editor').boundingBox();
    if (frame === 'triangle') {
      const scale = Math.min((box.width - 48) / 1.16, (box.height - 48) / (h + 0.16));
      return p => [box.x + box.width / 2 + p[0] * scale, box.y + box.height / 2 + h / 6 * scale - p[1] * scale];
    }
    const scale = frame === 'hexagon' ? Math.min((box.width - 48) / 2.32, (box.height - 48) / (2 * h + 0.32)) : Math.min(box.width - 48, box.height - 48) / 1.16;
    return p => [box.x + box.width / 2 + p[0] * scale, box.y + box.height / 2 - p[1] * scale];
  }
  // A drag from one frame point to another, with an optional key held, an
  // offset at the start (for a turn knob on its stalk) and a wobble at the
  // end, in pixels.
  async function drag(page, px, from, to, options) {
    options = options || {};
    const a = px(from), b = px(to), o = options.offset || [0, 0], w = options.wobble || [0, 0];
    await page.mouse.move(a[0] + o[0], a[1] + o[1]);
    if (options.key) await page.keyboard.down(options.key);
    await page.mouse.down();
    await page.mouse.move(b[0] + w[0], b[1] + w[1], { steps: 10 });
    await page.mouse.up();
    if (options.key) await page.keyboard.up(options.key);
    await page.waitForTimeout(50);
    return (await matrices(page))[0];
  }
  const singleChild = (frame, matrix) => ruleAddress({ rule: { version: 3, frame, grid: { rows: 4, cols: 4, side: 2 }, letters: [{ id: 'p1', children: [{ id: 'a', letter: 'p1', matrix }] }] }, current: 'p1', depth: 3 });

  const page = await newPage();

  // Smoke: the presets open, and the Sieve's numbers are right.
  await open(page, url);
  equal((await page.locator('#demo option').allTextContents()).join('|'), require('../../app/fractal/presets.js').map(p => p.name).concat('Custom rule').join('|'), 'the Rule menu lists every preset in order');
  await page.selectOption('#demo', 'fern');
  check(page.url().endsWith('#demo=fern'), 'an untouched preset keeps its short address');
  await open(page, ruleAddress({ rule: M.examples().sieve }));
  equal(await page.locator('#status-badge').textContent(), 'Converges', 'the Sieve converges');
  check(Math.abs(Number(await page.locator('#dimension-value').textContent()) - Math.log(3) / Math.log(2)) < 0.001, 'the Sieve has dimension log 3 / log 2');
  console.log('Opened the presets and the Sieve.');

  // Square handles on the Sieve, a 2 by 2 grid. Child A fills the top-left
  // quarter: centre (−0.25, 0.25), matrix [0.5, 0, 0, 0.5, −0.25, 0.25],
  // with its bottom-right corner at (0, 0) and its right edge's middle at
  // (0, 0.25). Each drag is undone before the next.
  const px = await editorMap(page, 'square');
  await page.mouse.click(...px([-0.25, 0.25]));
  const startA = (await matrices(page))[0];
  async function sq(from, to, options) { const m = await drag(page, px, from, to, options); await page.click('#undo'); return m; }
  let m = await sq([-0.25, 0.5], [0.2, 0.25], { offset: [0, -20] });
  check(same(m, [0, -0.5, 0.5, 0, -0.25, 0.25]), 'the turn knob turns a quarter turn clockwise about the centre: ' + show(m));
  check(same((await matrices(page))[0], startA), 'Undo restores the child');
  m = await sq([-0.25, 0.25], [-0.15, 0.25], { wobble: [0, 2] });
  check(Math.abs(m[5] - 0.25) < 1e-9 && Math.abs(m[4] + 0.15) < 0.02, 'a sideways move sticks to the top edge: ' + show(m));
  m = await sq([0, 0], [0.25, -0.125]);
  check(nearly(m, [0.75, 0, 0, 0.625, -0.125, 0.1875]), 'a corner drag stretches each way about the opposite corner: ' + show(m));
  m = await sq([0, 0], [0.25, -0.24], { key: 'Shift' });
  check(nearly(m, [0.75, 0, 0, 0.75, -0.125, 0.125]), 'Shift on a corner scales evenly about the opposite corner: ' + show(m));
  m = await sq([0, 0], [0.125, -0.125], { key: 'Alt' });
  check(nearly(m, [0.75, 0, 0, 0.75, -0.25, 0.25]), 'Alt on a corner works about the centre: ' + show(m));
  m = await sq([0, 0], [-0.75, 0]);
  check(nearly(m, [-0.25, 0, 0, 0.5, -0.625, 0.25]), 'a corner dragged past the opposite corner flips the child: ' + show(m));
  m = await sq([0, 0.25], [0.25, 0.25]);
  check(nearly(m, [0.75, 0, 0, 0.5, -0.125, 0.25]), 'across an edge stretches: ' + show(m));
  m = await sq([0, 0.25], [0, 0.1]);
  check(Math.abs(m[0] - 0.5) < 0.01 && Math.abs(m[1]) > 0.1 && Math.abs(m[3] - 0.5) < 0.01, 'along an edge skews: ' + show(m));
  m = await sq([0, 0.25], [0.25, 0.1], { key: 'Meta' });
  check(nearly(m, [0.75, -0.15, 0, 0.5, -0.125, 0.175]), 'Cmd on an edge stretches and skews at once: ' + show(m));
  m = await sq([0, 0.25], [0.25, 0.25], { key: 'Shift' });
  check(nearly(m, [0.75, 0, 0, 0.75, -0.125, 0.25]), 'Shift on an edge scales evenly about the opposite edge: ' + show(m));
  // Cmd pressed mid-drag frees the drag at once. Without it, the same drag
  // snaps the corner to the grid point (0.5, 0).
  m = await sq([0, 0], [0.496, -0.004]);
  check(Math.abs(m[0] - 1) < 1e-9, 'a corner near a grid point snaps to it: ' + show(m));
  {
    const a = px([0, 0]), b = px([0.496, -0.004]);
    await page.mouse.move(a[0], a[1]); await page.mouse.down();
    await page.mouse.move(b[0], b[1], { steps: 10 });
    await page.keyboard.down('Meta'); await page.waitForTimeout(50);
    await page.mouse.up(); await page.keyboard.up('Meta'); await page.waitForTimeout(50);
    m = (await matrices(page))[0]; await page.click('#undo');
    check(m[0] > 0.98 && m[0] < 0.9999, 'Cmd pressed mid-drag lets the snap go: ' + show(m));
  }
  // Zero skew is sticky: a skew dragged back near square lands on square.
  {
    const a = px([0, 0.25]), b = px([0, 0.1]);
    await page.mouse.move(a[0], a[1]); await page.mouse.down();
    await page.mouse.move(b[0], b[1], { steps: 6 });
    await page.mouse.move(a[0] + 1, a[1] + 3, { steps: 6 }); await page.mouse.up();
    await page.waitForTimeout(50);
    m = (await matrices(page))[0];
    check(Math.abs(m[1]) < 1e-9 && Math.abs(m[2]) < 1e-9, 'a skew dragged back near zero holds at zero: ' + show(m));
  }
  console.log('Turned, moved, stretched, skewed and scaled a square child.');

  // Grid snapping on a 4 by 4 grid: a skew lands exactly on a grid corner,
  // a corner drag grows a 1 by 1 child to 2 by 1 and 2 by 2, and a snap
  // never makes a flat child.
  await open(page, singleChild('square', [0.75, 0, 0, 0.5, -0.125, -0.25]));
  let gpx = await editorMap(page, 'square');
  await page.mouse.click(...gpx([-0.3, -0.3]));
  m = await drag(page, gpx, [0.25, -0.25], [0.25, 0], { wobble: [4, 3] });
  check(Math.abs(m[0] * 0.5 + m[2] * 0.5 + m[4] - 0.25) < 1e-9 && Math.abs(m[1] * 0.5 + m[3] * 0.5 + m[5] - 0.25) < 1e-9, 'a skew lands exactly on a grid corner: ' + show(m));
  await open(page, singleChild('square', [0.25, 0, 0, 0.25, -0.375, -0.375]));
  gpx = await editorMap(page, 'square');
  await page.mouse.click(...gpx([-0.375, -0.375]));
  m = await drag(page, gpx, [-0.25, -0.25], [0, 0], { wobble: [4, -3] }); await page.click('#undo');
  check(same(m, [0.5, 0, 0, 0.5, -0.25, -0.25]), 'a corner drag grows a cell to 2 by 2 on the grid: ' + show(m));
  m = await drag(page, gpx, [-0.25, -0.25], [-0.5, -0.25], { wobble: [3, 0] });
  check(m[0] > 0 && m[0] < 0.02, 'a corner snap never makes a flat child: width ' + m[0]);
  console.log('Snapped square children to the grid.');

  // Triangle handles, 2 per side. Child A is per side 1 in the bottom-left
  // corner: apex (−0.25, h/6), bottom right (0, −h/3), bottom left
  // (−0.5, −h/3).
  {
    await open(page, singleChild('triangle', [0.5, 0, 0, 0.5, -0.25, -h / 6]));
    const tpx = await editorMap(page, 'triangle');
    const corners = m => [[0, 2 * h / 3], [0.5, -h / 3], [-0.5, -h / 3]].map(([x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]);
    const at = (m, want) => corners(m).every((p, i) => Math.abs(p[0] - want[i][0]) < 1e-9 && Math.abs(p[1] - want[i][1]) < 1e-9);
    const bl = [-0.5, -h / 3], br = [0, -h / 3], apex = [-0.25, h / 6];
    async function tri(from, to, options) { const m = await drag(page, tpx, from, to, options); await page.click('#undo'); return m; }
    await page.mouse.click(...tpx([-0.25, -h / 6]));
    m = await tri([-0.125, -h / 12], [0.25, h / 6], { wobble: [3, 2] });
    check(at(m, [[0, 2 * h / 3], [0.5, -h / 3], bl]), 'a triangle edge resizes about the opposite corner onto the grid: ' + show(m));
    m = await tri(apex, [-0.25, 2 * h / 3], { wobble: [2, -1] });
    check(at(m, [[-0.25, 2 * h / 3], br, bl]), 'a triangle corner stretches across its opposite edge onto the next row: ' + show(m));
    m = await tri(apex, [0.25, h / 6], { wobble: [1, 2] });
    check(at(m, [[0.25, h / 6], br, bl]), 'a triangle corner skews along its opposite edge onto a grid point: ' + show(m));
    m = await tri(apex, [0, 2 * h / 3], { wobble: [3, -2], key: 'Meta' });
    const freed = corners(m), gap = Math.hypot(freed[0][0], freed[0][1] - 2 * h / 3);
    check(at(m, [freed[0], br, bl]) && gap > 1e-6 && gap < 0.05, 'Cmd frees a triangle corner, with no snap: ' + show(m));
    m = await tri(apex, [-0.25, 2 * h / 3], { wobble: [2, -1], key: 'Shift' });
    check(at(m, [[-0.25, 2 * h / 3], [0.25, -h / 3], [-0.75, -h / 3]]), 'Shift on a triangle corner scales evenly about the opposite edge: ' + show(m));
    // The turn knob stands 20 pixels below the bottom edge. A drag round 62
    // degrees anticlockwise holds at 60.
    const c = [-0.25, -h / 6];
    m = await tri([-0.25, -h / 3], [c[0] + 0.4 * Math.cos(-28 * Math.PI / 180), c[1] + 0.4 * Math.sin(-28 * Math.PI / 180)], { offset: [0, 20] });
    check(same(m.slice(0, 2), [0.25, 0.25 * Math.sqrt(3)]) && same(m.slice(4), c), 'a triangle turn holds at 60 degrees: ' + show(m));
  }
  console.log('Resized, stretched, skewed and turned a triangle child.');

  // Hexagon handles, 2 per side. Child A has side 1/2 and sits at the
  // centre: corners (±1/4, ±h/2) and (±1/2, 0).
  {
    await open(page, singleChild('hexagon', [0.5, 0, 0, 0.5, 0, 0]));
    const hpx = await editorMap(page, 'hexagon');
    async function hex(from, to, options) { const m = await drag(page, hpx, from, to, options); await page.click('#undo'); return m; }
    await page.mouse.click(...hpx([0, 0]));
    m = await hex([0.5, 0], [1, 0], { wobble: [2, 3] });
    check(same(m, [0.75, 0, 0, 0.75, 0.25, 0]), 'a hexagon corner scales evenly about the opposite corner onto the grid: ' + show(m));
    m = await hex([0, h / 2], [0, 3 * h / 2], { wobble: [1, -2] });
    check(same(m, [0.5, 0, 0, 1, 0, h / 2]), 'a hexagon edge stretches with the opposite edge fixed: ' + show(m));
    m = await hex([0, h / 2], [0.6 * Math.cos(152 * Math.PI / 180), 0.6 * Math.sin(152 * Math.PI / 180)], { offset: [0, -20] });
    check(same(m, [0.25, 0.25 * Math.sqrt(3), -0.25 * Math.sqrt(3), 0.25, 0, 0]), 'a hexagon turn holds at 60 degrees: ' + show(m));
  }
  console.log('Scaled, stretched and turned a hexagon child.');

  // + fills an empty parent from the bottom left, one grid cell each, then
  // goes outside the frame. Switching the frame keeps every map.
  const centres = async () => (await matrices(page)).map(m => [m[4], m[5]].map(v => Math.round(v * 1000) / 1000 + 0).join(','));
  await open(page, ruleAddress({ rule: M.examples().sieve }));
  await page.click('#add-letter');
  for (let i = 0; i < 5; i++) await page.click('#add-child');
  equal((await centres()).slice(0, 4).join(' '), '-0.25,-0.25 0.25,-0.25 -0.25,0.25 0.25,0.25', '+ fills the 2 by 2 grid from the bottom left');
  check((await centres())[4].split(',').map(Number).some(v => Math.abs(v) > 0.5), 'with the frame full, + goes outside it');
  await open(page, ruleAddress({ rule: M.examples().hexaflake }));
  await page.click('#add-letter');
  for (let i = 0; i < 7; i++) await page.click('#add-child');
  const h3 = Math.round(2 * Math.sqrt(3) / 6 * 1000) / 1000;
  equal((await centres()).join(' '), ['-0.333,-' + h3, '0.333,-' + h3, '-0.667,0', '0,0', '0.667,0', '-0.333,' + h3, '0.333,' + h3].join(' '), '+ fills a hexagon with the hexaflake');
  await open(page, ruleAddress({ rule: M.examples().gasket }));
  const before = JSON.stringify(await matrices(page));
  await page.click('#toggle-menu');
  await page.click('[data-frame="square"]');
  await page.click('[data-frame="hexagon"]');
  await page.click('#toggle-menu');
  equal(JSON.stringify(await matrices(page)), before, 'switching the frame keeps every map');
  console.log('Filled grids and switched frames.');

  // Saved formats. A saved fractal keeps its view settings and limits; an
  // old save without them opens with the defaults; an address restores the
  // rule in a new page.
  await open(page, ruleAddress({ rule: M.examples().linked }));
  await page.click('#toggle-menu');
  await page.click('[data-preset="fast"]'); await page.click('[data-shape="frame"]'); await page.click('[data-numbers="show"]'); await page.click('[data-style="blend"]');
  await page.fill('#save-name', 'Check settings');
  await page.click('#save-fractal');
  await page.click('[data-preset="balanced"]'); await page.click('[data-shape="hull"]'); await page.click('[data-numbers="hide"]'); await page.click('[data-style="solid"]');
  await page.click('#toggle-menu');
  await page.locator('.library-list .open-saved', { hasText: 'Check settings' }).click();
  const view = async () => { await page.click('#toggle-menu'); const v = await page.locator('#shape-mode .active, #numbers-mode .active, #style-mode .active, [data-preset].active').allTextContents(); await page.click('#toggle-menu'); return v.join(' '); };
  equal(await view(), 'Frame Show Blend Fast', 'a saved fractal keeps its shape, numbers, style and limits');
  await page.evaluate(() => {
    const list = JSON.parse(localStorage.getItem('fractal-library')), saved = list.find(entry => entry.name === 'Check settings');
    list.push({ name: 'Old save', savedAt: saved.savedAt, rule: saved.rule, current: saved.current, level: 7, colourMode: null });
    localStorage.setItem('fractal-library', JSON.stringify(list));
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('.library-list .open-saved', { hasText: 'Old save' }).click();
  equal(await view(), 'Hull Hide Solid Balanced', 'an old save opens with the default view and limits');
  await page.evaluate(() => { localStorage.removeItem('fractal-library'); localStorage.removeItem('fractal-limits-copy'); });
  const restored = await newPage({ width: 900, height: 700 });
  await open(restored, page.url());
  equal(await restored.locator('#letter-tabs button').count(), 2, 'the address restores the rule in a new page');
  await restored.close();
  console.log('Saved and restored fractals.');

  // Phone: Options fits the screen.
  const phone = await newPage({ width: 393, height: 659 }, { hasTouch: true, isMobile: true });
  await open(phone, url);
  await phone.click('#toggle-menu');
  const popover = await phone.locator('#toggle-popover').boundingBox(), stage = await phone.locator('#main-stage').boundingBox();
  check(popover.x >= -1 && popover.x + popover.width <= 394 && popover.y + popover.height <= stage.y + stage.height + 1, 'Options fits a phone screen');
  await phone.close();

  assert.deepStrictEqual(errors, [], `Browser errors: ${errors.join('; ')}`); checks++;
  await browser.close();
  console.log('Fractal browser: ' + checks + ' checks passed.');
})().catch(error => { console.error(error); process.exit(1); });
