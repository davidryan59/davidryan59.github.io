/* Saves each share card as social/<id>.jpg: compose.html builds it from
   card-settings.js and the pictures that pictures.js drew.

   Run from anywhere:
     node tools/social-cards/compose-render.js [card ...] [--settings file.json] [--out dir]

   With no cards it saves every card in card-settings.js. --settings takes a
   file saved by the editor in place of card-settings.js, so a trial can run
   before the settings are pasted in. --out saves somewhere other than
   social/, such as a renders/ folder for review. Run pictures.js first. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const { ROOT, serve, launch, save } = require('./shoot');

const args = process.argv.slice(2);
function option(name) {
  const i = args.indexOf(name);
  if (i < 0) return null;
  const value = args[i + 1];
  args.splice(i, 2);
  return value;
}
const settingsFile = option('--settings');
const outDir = path.resolve(option('--out') || path.join(ROOT, 'social'));

function defaults() {
  const box = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'card-settings.js'), 'utf8'), box);
  return box.window.SHARE_CARD_SETTINGS;
}

(async () => {
  let settings = defaults();
  if (settingsFile) {
    const saved = JSON.parse(fs.readFileSync(settingsFile, 'utf8'));
    settings = Object.assign(settings, saved.cards || saved);
  }
  const ids = args.length ? args : Object.keys(settings);
  const missing = ids.filter(id => !settings[id]);
  if (missing.length) throw new Error('no settings for ' + missing.join(', '));
  const server = await serve();
  const browser = await launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
    await page.goto('http://localhost:' + server.address().port + '/tools/social-cards/compose.html');
    for (const id of ids) {
      await page.evaluate(([id, s]) => window.renderCard(id, s), [id, settings[id]]);
      await page.waitForSelector('body[data-ready="1"]');
      await save(page, path.join(outDir, id + '.jpg'));
    }
  } finally {
    await browser.close();
    server.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
