/**
 * Shared helpers for building the zine download files (UNCUT_PUZZLE.pdf,
 * VIRTUE_VILLAGE_LAYOUTS.pdf, SEEDLESS_GRAPES_MOTEL_BLUEPRINTS.zip).
 *
 * Pages are written as HTML/SVG and rendered with Playwright's Chromium, so the
 * PDFs stay vector. Fonts come from Google Fonts at build time.
 */
const villages = require('./villages.json');

const FONTS_HREF =
  'https://fonts.googleapis.com/css2?family=Oswald:wght@400;500;700&family=Share+Tech+Mono&family=VT323&family=Libre+Baskerville:ital,wght@0,400;0,700;1,400&family=Caveat:wght@500;700&display=block';

const INK = '#111111';
const RED = '#D62828';
const VELLUM = '#F4F1EA';
const TERMINAL = '#33FF66';

/** Canonical Tetromino zone fills (atlas brief §4). */
const ZONES = {
  C: { fill: '#00E5FF', label: 'MINI RAIL STATION / RETAIL', piece: 'I' },
  Y: { fill: '#FFE600', label: 'ADMIN BLOCK / PARKING', piece: 'O' },
  P: { fill: '#7B1FA2', label: 'VILLAGE HALL', piece: 'T' },
  B: { fill: '#0038FF', label: 'SEEDLESS GRAPES MOTEL', piece: 'L' },
  O: { fill: '#FF9100', label: 'THE DISCARD / THE GOD DAMMIT', piece: 'J' },
  G: { fill: '#00E676', label: 'SANCTUARY GARDENS', piece: 'S' },
  R: { fill: '#FF1744', label: 'CRAZY GOLF HAZARD', piece: 'Z' },
};

const esc = (s) =>
  String(s).replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]
  );

/** Base stylesheet shared by every A4 document. */
const BASE_CSS = `
  @page { size: A4; margin: 0; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  body { font-family: 'Share Tech Mono', monospace; color: ${INK}; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .page { width: 210mm; height: 297mm; position: relative; overflow: hidden; page-break-after: always; break-after: page; background: ${VELLUM}; }
  .page:last-child { page-break-after: auto; break-after: auto; }
  .osw { font-family: 'Oswald', sans-serif; text-transform: uppercase; letter-spacing: 0.05em; }
  .mono { font-family: 'Share Tech Mono', monospace; }
  .serif { font-family: 'Libre Baskerville', serif; }
  .term { font-family: 'VT323', monospace; color: ${TERMINAL}; }
  .hand { font-family: 'Caveat', cursive; color: ${RED}; font-weight: 700; }
  .stamp { position: absolute; border: 1.2mm double ${RED}; color: ${RED}; font-family: 'Oswald', sans-serif; font-weight: 700;
           text-transform: uppercase; letter-spacing: 0.06em; padding: 2mm 4mm; opacity: 0.82; text-align: center; line-height: 1.15; mix-blend-mode: multiply; }
  .ring { position: absolute; border-radius: 50%; border: 1.6mm solid rgba(120, 80, 40, 0.16); }
`;

/*
 * Reference-guide watermark. These files are studio-built stand-ins kept for the
 * admins only, to check commissioned art against; artists are briefed blind.
 */
const WATERMARK_TITLE = 'REFERENCE GUIDE — NOT THE FINISHED FILE';
const WATERMARK_BODY =
  'Studio-built from the design briefs, only as a guide for checking the commissioned art. ' +
  'Not for release. This guide will not be shown to any artist: commissions are briefed blind.';
const WATERMARK_DIAGONAL = 'REFERENCE GUIDE · NOT FINAL ART';

const WATERMARK_CSS = `
  .wm { position:absolute; inset:0; pointer-events:none; z-index:100; overflow:hidden; }
  .wm-banner { position:absolute; left:0; right:0; top:0; background:${RED}; color:#fff; font-family:'Share Tech Mono', monospace;
               font-size:2.1mm; line-height:1.3; padding:0.9mm 4mm; text-align:center; letter-spacing:0.02em; }
  .wm-banner b { font-family:'Oswald', sans-serif; font-weight:700; letter-spacing:0.08em; margin-right:2mm; }
  .wm-diag { position:absolute; left:50%; top:50%; width:0; height:0; }
  .wm-diag div { position:absolute; left:-200mm; width:400mm; text-align:center; transform:rotate(-35deg);
                 font-family:'Oswald', sans-serif; font-weight:700; font-size:13mm; letter-spacing:0.08em;
                 color:rgba(214, 40, 40, 0.16); white-space:nowrap; }
`;

/** Overlay added to every printed page: a red top banner plus diagonal text. */
const watermarkHtml = () =>
  `<div class="wm" aria-hidden="true"><div class="wm-banner"><b>${WATERMARK_TITLE}</b>${esc(WATERMARK_BODY)}</div>
    <div class="wm-diag">${[-95, -32, 32, 95].map((y) => `<div style="top:${y}mm">${WATERMARK_DIAGONAL}</div>`).join('')}</div></div>`;

/** The same watermark for an SVG drawn in a W×H viewBox (wallpapers). */
function svgWatermark(W, H) {
  const titleSize = Math.min(W, H) * 0.035;
  const bodySize = titleSize * 0.5;
  const perLine = Math.floor((W * 0.94) / (bodySize * 0.6));
  const lines = [''];
  WATERMARK_BODY.split(' ').forEach((word) => {
    const cur = lines[lines.length - 1];
    if (cur && (cur + ' ' + word).length > perLine) lines.push(word);
    else lines[lines.length - 1] = cur ? cur + ' ' + word : word;
  });
  const bh = titleSize * 1.9 + lines.length * bodySize * 1.35;
  const size = Math.min(W, H) * 0.075;
  const diag = [-1.5, -0.5, 0.5, 1.5]
    .map(
      (k) =>
        `<text x="${W / 2}" y="${H / 2 + k * size * 3}" font-family="Oswald" font-weight="700" font-size="${size}" fill="${RED}" fill-opacity="0.2" text-anchor="middle" letter-spacing="${size * 0.08}" transform="rotate(-30 ${W / 2} ${H / 2})">${WATERMARK_DIAGONAL}</text>`
    )
    .join('');
  const body = lines
    .map(
      (ln, i) =>
        `<text x="${W / 2}" y="${titleSize * 1.75 + (i + 0.6) * bodySize * 1.35}" font-family="Share Tech Mono" font-size="${bodySize}" fill="#fff" text-anchor="middle">${esc(ln)}</text>`
    )
    .join('');
  return `<g pointer-events="none">${diag}
    <rect x="0" y="0" width="${W}" height="${bh}" fill="${RED}"/>
    <text x="${W / 2}" y="${titleSize * 1.3}" font-family="Oswald" font-weight="700" font-size="${titleSize}" fill="#fff" text-anchor="middle" letter-spacing="${titleSize * 0.06}">${WATERMARK_TITLE}</text>${body}</g>`;
}

/** Plain-text header for the .txt leaks. */
const TXT_WATERMARK = [
  '=================================================================',
  WATERMARK_TITLE,
  'Studio-built from the design briefs, only as a guide for checking',
  'the commissioned art. Not for release. This guide will not be',
  'shown to any artist: commissions are briefed blind.',
  '=================================================================',
  '',
  '',
].join('\n');

/** Full HTML document. Every <section class="page"> gets the watermark overlay. */
const doc = (title, css, body) => `<!DOCTYPE html>
<html lang="en-GB"><head><meta charset="utf-8"><title>${esc(title)}</title>
<link rel="stylesheet" href="${FONTS_HREF}">
<style>${BASE_CSS}${WATERMARK_CSS}${css}</style></head><body>${body.replace(/<\/section>/g, `${watermarkHtml()}</section>`)}</body></html>`;

/** Coffee-ring stain, positioned in mm. */
const coffeeRing = (left, top, size, rot = 0) =>
  `<div class="ring" style="left:${left}mm;top:${top}mm;width:${size}mm;height:${size}mm;transform:rotate(${rot}deg);border-width:${(size / 28).toFixed(2)}mm;border-right-color:rgba(120,80,40,0.06)"></div>`;

const stamp = (text, left, top, rot = -8, size = 4.2) =>
  `<div class="stamp" style="left:${left}mm;top:${top}mm;transform:rotate(${rot}deg);font-size:${size}mm">${text}</div>`;

/** Bounding box of a village's traced shapes (cell units). */
function bounds(shapes) {
  const xs = [];
  const ys = [];
  shapes.forEach((s) =>
    s.pts.forEach(([x, y]) => {
      xs.push(x);
      ys.push(y);
    })
  );
  return {
    minX: Math.min(...xs),
    minY: Math.min(...ys),
    maxX: Math.max(...xs),
    maxY: Math.max(...ys),
  };
}

/**
 * SVG <g> of a village site plan: the traced Tetromino zones drawn as CAD
 * footprints. `unit` is the size of one grid cell in SVG user units.
 */
function sitePlanShapes(village, unit, opts = {}) {
  const { stroke = INK, hatch = true, opacity = 1, labels = false } = opts;
  return village.shapes
    .map((s) => {
      const zone = ZONES[s.zone];
      const d =
        'M' +
        s.pts.map(([x, y]) => `${(x * unit).toFixed(2)},${(y * unit).toFixed(2)}`).join('L') +
        'Z';
      let out = `<path d="${d}" fill="${zone.fill}" fill-opacity="${opacity}" stroke="${stroke}" stroke-width="${(unit / 40).toFixed(2)}" stroke-linejoin="miter"/>`;
      if (hatch) out += `<path d="${d}" fill="url(#hatch)" opacity="0.35"/>`;
      if (labels) {
        const cx = s.pts.reduce((a, p) => a + p[0], 0) / s.pts.length;
        const cy = s.pts.reduce((a, p) => a + p[1], 0) / s.pts.length;
        out += `<text x="${(cx * unit).toFixed(1)}" y="${(cy * unit).toFixed(1)}" font-family="Share Tech Mono" font-size="${(unit / 4.2).toFixed(1)}" text-anchor="middle" dominant-baseline="middle" fill="${s.zone === 'P' || s.zone === 'B' ? '#fff' : INK}">${zone.piece}</text>`;
      }
      return out;
    })
    .join('');
}

const HATCH_DEF = (id = 'hatch', color = INK, gap = 6) =>
  `<pattern id="${id}" width="${gap}" height="${gap}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="${gap}" stroke="${color}" stroke-width="0.6"/></pattern>`;

/** North arrow canted to `deg` degrees. */
function northArrow(cx, cy, r, deg, color = INK) {
  return `<g transform="translate(${cx},${cy}) rotate(${deg})">
    <circle r="${r}" fill="none" stroke="${color}" stroke-width="0.8"/>
    <circle r="${r * 0.82}" fill="none" stroke="${color}" stroke-width="0.4" stroke-dasharray="1.5 1.5"/>
    <path d="M0,${-r * 0.95} L${r * 0.28},${r * 0.35} L0,${r * 0.15} L${-r * 0.28},${r * 0.35}Z" fill="${color}"/>
    <path d="M0,${-r * 0.95} L${-r * 0.28},${r * 0.35} L0,${r * 0.15}Z" fill="${VELLUM}" stroke="${color}" stroke-width="0.5"/>
    <text y="${-r * 1.15}" font-family="Oswald" font-weight="700" font-size="${r * 0.55}" text-anchor="middle" fill="${color}">N</text>
  </g>`;
}

/** Point on a circle, 0° at 12 o'clock, clockwise. */
const polar = (cx, cy, r, deg) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
};

/** Annular sector path between radii r1<r2 and angles a1<a2 (degrees). */
function sector(cx, cy, r1, r2, a1, a2) {
  const [x1, y1] = polar(cx, cy, r2, a1);
  const [x2, y2] = polar(cx, cy, r2, a2);
  const [x3, y3] = polar(cx, cy, r1, a2);
  const [x4, y4] = polar(cx, cy, r1, a1);
  const large = a2 - a1 > 180 ? 1 : 0;
  return `M${x1.toFixed(3)},${y1.toFixed(3)} A${r2},${r2} 0 ${large} 1 ${x2.toFixed(3)},${y2.toFixed(3)} L${x3.toFixed(3)},${y3.toFixed(3)} A${r1},${r1} 0 ${large} 0 ${x4.toFixed(3)},${y4.toFixed(3)}Z`;
}

/** Render a list of {html, out, kind:'pdf'|'png', width, height} jobs. */
async function render(jobs) {
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  try {
    for (const job of jobs) {
      const page = await browser.newPage(
        job.kind === 'png'
          ? { viewport: { width: job.width, height: job.height }, deviceScaleFactor: 1 }
          : {}
      );
      await page.setContent(job.html, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      if (job.kind === 'png') {
        await page.screenshot({
          path: job.out,
          clip: { x: 0, y: 0, width: job.width, height: job.height },
        });
      } else {
        await page.pdf({ path: job.out, printBackground: true, preferCSSPageSize: true });
      }
      await page.close();
      console.log(`  built ${job.out}`);
    }
  } finally {
    await browser.close();
  }
}

module.exports = {
  WATERMARK_TITLE,
  WATERMARK_BODY,
  svgWatermark,
  TXT_WATERMARK,
  villages,
  ZONES,
  INK,
  RED,
  VELLUM,
  TERMINAL,
  esc,
  doc,
  coffeeRing,
  stamp,
  bounds,
  sitePlanShapes,
  HATCH_DEF,
  northArrow,
  polar,
  sector,
  render,
};
