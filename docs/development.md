# Development

## Summary

How to run, check and deploy this site, and the decisions that a new developer
would not guess. The site is static files with no build step. Each app's own
doc in `docs/` covers its code; this page covers what they share.

## Run it

- Open any page straight from the disk, such as `app/northwind/index.html`.
  Most apps need no server.
- For the browser checks, serve the repo root:
  `python3 -m http.server 8000`, then open `http://localhost:8000/`.
- The tests in `tools/<app>/` run in Node 18 or later, with no packages, for
  example `node tools/northwind/test.js`.

## Browser checks

The screen-fit check and the app checks drive Chrome through Playwright.

1. Run `npm install` in `tools/tiling-video/`. It installs `playwright-core`,
   which the other checks borrow.
2. Point `CHROMIUM` at a Chrome binary, or run
   `npx playwright@1.57.0 install chromium` once.
3. Run `node tools/screen-fit/check.js <url> '<selector>'`. It must pass all six
   sizes → [screen-fit.md](screen-fit.md).

## Deploy

Push to `main`. GitHub Pages builds the site with its own Jekyll and serves it
at <https://drbuild.uk/> within a few minutes. Then run
`node tools/check-addresses/check.js`, which fails if a published address has
stopped working. To roll back, revert the commit and push.

## Constraints that are not obvious

- **No libraries and no build step.** A page keeps working for years with no
  upkeep, and any developer can read it.
- **No page loads a script from another site.** GoatCounter's script is a copy
  at `assets/count.js` → [site-layout.md](site-layout.md).
- **Apps show no version number or commit hash.** The apps are pages of one
  site, not separately released apps. The commit on `main` is the version.
- **Fonts are served from the app's own folder,** so no page calls a font
  service.
- **Northwind has no server.** Each visitor's changes stay in their own
  browser, so one visitor never changes what the next one sees, and the demo
  costs nothing to run → [northwind.md](northwind.md).
- **Published addresses never break.** A moved page leaves a redirect in
  `redirects/`, and `tools/check-addresses/addresses.json` lists every address.
