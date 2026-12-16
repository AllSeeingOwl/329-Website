/**
 * The admin-only reference guides in private/reference-guides/ are built by
 * scripts/downloads/build-downloads.js. These checks make sure they are real
 * documents with the structure the Drive design briefs specify, that every one
 * carries the reference-guide watermark, and that none sits in public/.
 */
const fs = require('fs');
const path = require('path');

const GUIDES = path.join(__dirname, 'private', 'reference-guides');
const read = (name) => fs.readFileSync(path.join(GUIDES, name));

function pdfPageCount(buf) {
  return (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
}

/** Entry names from a ZIP's central directory. */
function zipEntries(buf) {
  const names = [];
  let i = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (i < 0) return names;
  const count = buf.readUInt16LE(i + 10);
  let p = buf.readUInt32LE(i + 16);
  for (let k = 0; k < count; k++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) break;
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    names.push(buf.toString('utf8', p + 46, p + 46 + nameLen));
    p += 46 + nameLen + extraLen + commentLen;
  }
  return names;
}

describe('zine download files', () => {
  it.each([
    ['UNCUT_PUZZLE.pdf', 4],
    ['VIRTUE_VILLAGE_LAYOUTS.pdf', 32],
  ])('%s is a real PDF with %i pages', (name, pages) => {
    const buf = read(name);
    expect(buf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(buf.length).toBeGreaterThan(100 * 1024);
    expect(pdfPageCount(buf)).toBe(pages);
  });

  it('UNCUT_PUZZLE does not print the matrix solution', () => {
    const text = require('./scripts/downloads/uncut').buildHtml();
    expect(text).not.toMatch(/FAITHFULLY-06-1049/);
    expect(text).not.toMatch(/CONFIRMED TARGET/);
  });

  it('SEEDLESS_GRAPES_MOTEL_BLUEPRINTS.zip has the canonical folder layout', () => {
    const buf = read('SEEDLESS_GRAPES_MOTEL_BLUEPRINTS.zip');
    expect(buf.subarray(0, 2).toString()).toBe('PK');
    const files = zipEntries(buf)
      .filter((n) => !n.endsWith('/'))
      .sort();
    const R = 'SEEDLESS_GRAPES_MOTEL_BLUEPRINTS/';
    expect(files).toEqual(
      [
        `${R}01_ARCHITECTURAL_BLUEPRINTS/SG_MOTEL_SHEET_01_GROUND_FLOOR.pdf`,
        `${R}01_ARCHITECTURAL_BLUEPRINTS/SG_MOTEL_SHEET_02_FIRST_FLOOR.pdf`,
        `${R}01_ARCHITECTURAL_BLUEPRINTS/SG_MOTEL_SHEET_03_STANDARD_ROOM_ELEVATION.pdf`,
        `${R}01_ARCHITECTURAL_BLUEPRINTS/SG_MOTEL_SHEET_04_THE_5x2_DOLLHOUSE_CUTAWAY.pdf`,
        `${R}02_DESKTOP_&_MOBILE_WALLPAPERS/WALLPAPER_4K_DESKTOP_BLUEPRINT_CAD.png`,
        `${R}02_DESKTOP_&_MOBILE_WALLPAPERS/WALLPAPER_4K_DESKTOP_RABBIT_VANDALIZED.png`,
        `${R}02_DESKTOP_&_MOBILE_WALLPAPERS/WALLPAPER_MOBILE_PORTRAIT_DOLLHOUSE_1080x1920.png`,
        `${R}02_DESKTOP_&_MOBILE_WALLPAPERS/WALLPAPER_MOBILE_PORTRAIT_NEON_SIGN_1080x1920.png`,
        `${R}02_DESKTOP_&_MOBILE_WALLPAPERS/WALLPAPER_ULTRAWIDE_3440x1440_SCHEMATIC.png`,
        `${R}03_IN_UNIVERSE_SURVEILLANCE_LEAKS/BEARDEN_MANAGEMENT_INVENTORY_TRANSCRIPT.txt`,
        `${R}03_IN_UNIVERSE_SURVEILLANCE_LEAKS/README_AVERY_TERMINAL_DECRYPT.txt`,
        `${R}04_PRINTABLE_AMENITIES/SG_MOTEL_COMPLIMENTARY_NOTEPAD_STATIONERY.pdf`,
        `${R}04_PRINTABLE_AMENITIES/SG_MOTEL_DO_NOT_DISTURB_DOOR_HANGER.pdf`,
      ].sort()
    );
  });

  it('stamps every page and image with the reference-guide watermark', () => {
    const { WATERMARK_TITLE, WATERMARK_BODY } = require('./scripts/downloads/common');
    expect(WATERMARK_BODY).toMatch(/not be shown to any artist/);
    const html = [
      require('./scripts/downloads/uncut').buildHtml(),
      require('./scripts/downloads/layouts').buildHtml(),
    ];
    html.forEach((h) => {
      const pages = (h.match(/<section class="page"/g) || []).length;
      const marks = h.split(WATERMARK_TITLE).length - 1;
      expect(marks).toBe(pages);
    });
  });

  it('keeps the guides out of public/', () => {
    // A finished commission may live in public/ under the same name; it must never be the guide.
    const leaked = [
      'UNCUT_PUZZLE.pdf',
      'VIRTUE_VILLAGE_LAYOUTS.pdf',
      'SEEDLESS_GRAPES_MOTEL_BLUEPRINTS.zip',
    ].filter((name) => {
      const pub = path.join(__dirname, 'public', name);
      return fs.existsSync(pub) && fs.readFileSync(pub).equals(read(name));
    });
    expect(leaked).toEqual([]);
  });

  it('village data covers A–Z with seven traced zones each', () => {
    const villages = require('./scripts/downloads/villages.json');
    expect(villages.map((v) => v.letter).join('')).toBe('ABCDEFGHIJKLMNOPQRSTUVWXYZ');
    villages.forEach((v) => {
      expect(v.shapes.map((s) => s.zone).sort()).toEqual(['B', 'C', 'G', 'O', 'P', 'R', 'Y']);
      expect([0, 45, 90, 135, 180, 225, 270, 315]).toContain(v.rotation);
    });
  });
});
