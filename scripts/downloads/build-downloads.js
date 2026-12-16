#!/usr/bin/env node
/**
 * Builds the protected zine downloads into public/:
 *   UNCUT_PUZZLE.pdf, VIRTUE_VILLAGE_LAYOUTS.pdf, SEEDLESS_GRAPES_MOTEL_BLUEPRINTS.zip
 *
 *   pnpm run build:downloads            # all three
 *   pnpm run build:downloads -- uncut   # just one (uncut | layouts | motel)
 *
 * Needs Playwright's Chromium, network access to Google Fonts, and the `zip` CLI.
 * Content comes from scripts/downloads/villages.json (built from the Drive canon).
 */
const path = require('path');
const { render } = require('./common');

const PUBLIC = path.join(__dirname, '..', '..', 'public');

async function main() {
  const only = process.argv.slice(2);
  const want = (k) => only.length === 0 || only.includes(k);
  if (want('uncut')) {
    console.log('UNCUT_PUZZLE.pdf');
    await render([
      {
        kind: 'pdf',
        html: require('./uncut').buildHtml(),
        out: path.join(PUBLIC, 'UNCUT_PUZZLE.pdf'),
      },
    ]);
  }
  if (want('layouts')) {
    console.log('VIRTUE_VILLAGE_LAYOUTS.pdf');
    await render([
      {
        kind: 'pdf',
        html: require('./layouts').buildHtml(),
        out: path.join(PUBLIC, 'VIRTUE_VILLAGE_LAYOUTS.pdf'),
      },
    ]);
  }
  if (want('motel')) {
    console.log('SEEDLESS_GRAPES_MOTEL_BLUEPRINTS.zip');
    await require('./motel').build(path.join(PUBLIC, 'SEEDLESS_GRAPES_MOTEL_BLUEPRINTS.zip'));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
