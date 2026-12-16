#!/usr/bin/env node
/**
 * Builds watermarked reference guides for the three zine downloads into
 * private/reference-guides/ (NOT public/):
 *   UNCUT_PUZZLE.pdf, VIRTUE_VILLAGE_LAYOUTS.pdf, SEEDLESS_GRAPES_MOTEL_BLUEPRINTS.zip
 *
 * They are studio-built stand-ins for checking commissioned art against. Only
 * logged-in admins can download them (admin panel → Reference guides); they are
 * never served to players and must not be shown to artists, who are briefed blind.
 * The commissioned files go in public/ under the same names when they arrive.
 *
 *   pnpm run build:downloads            # all three
 *   pnpm run build:downloads -- uncut   # just one (uncut | layouts | motel)
 *
 * Needs Playwright's Chromium, network access to Google Fonts, and the `zip` CLI.
 * Content comes from scripts/downloads/villages.json (built from the Drive canon).
 */
const fs = require('fs');
const path = require('path');
const { render } = require('./common');

const OUT_DIR = path.join(__dirname, '..', '..', 'private', 'reference-guides');

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const only = process.argv.slice(2);
  const want = (k) => only.length === 0 || only.includes(k);
  if (want('uncut')) {
    console.log('UNCUT_PUZZLE.pdf');
    await render([
      {
        kind: 'pdf',
        html: require('./uncut').buildHtml(),
        out: path.join(OUT_DIR, 'UNCUT_PUZZLE.pdf'),
      },
    ]);
  }
  if (want('layouts')) {
    console.log('VIRTUE_VILLAGE_LAYOUTS.pdf');
    await render([
      {
        kind: 'pdf',
        html: require('./layouts').buildHtml(),
        out: path.join(OUT_DIR, 'VIRTUE_VILLAGE_LAYOUTS.pdf'),
      },
    ]);
  }
  if (want('motel')) {
    console.log('SEEDLESS_GRAPES_MOTEL_BLUEPRINTS.zip');
    await require('./motel').build(path.join(OUT_DIR, 'SEEDLESS_GRAPES_MOTEL_BLUEPRINTS.zip'));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
