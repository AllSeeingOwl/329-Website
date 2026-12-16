/**
 * UNCUT_PUZZLE.pdf — 4 pages, A4 portrait.
 *   1. Cover, Avery's preamble and the exploded assembly diagram
 *   2. Side B: Guess Who Mayor wheel (base disc + viewport disc)
 *   3. Side A: Codebreaker road-sign wheel (base disc + cipher disc)
 *   4. The 26-Village Master Deduction Matrix (no solution column)
 * Source: Drive "Design Briefs: Seedless Grapes Motel Blueprints (.ZIP) & Uncut
 * Puzzle (.PDF)" and "The 26-Village Master Deduction Matrix".
 */
const {
  villages,
  INK,
  RED,
  VELLUM,
  esc,
  doc,
  coffeeRing,
  stamp,
  polar,
  sector,
} = require('./common');

const NAVY = '#14213D';
const CUT = `fill="none" stroke="${INK}" stroke-width="0.18" stroke-dasharray="1.2 0.9"`;

const css = `
  .hdr { position:absolute; left:10mm; right:10mm; top:9mm; border-bottom:0.6mm solid ${INK}; padding-bottom:2mm; }
  .hdr .t { font-family:'Oswald'; font-weight:700; font-size:5.2mm; letter-spacing:0.05em; text-transform:uppercase; line-height:1.1; }
  .hdr .s { font-size:2.7mm; margin-top:1mm; letter-spacing:0.08em; }
  .art { position:absolute; left:0; top:0; width:210mm; height:297mm; }
  .note { position:absolute; font-size:2.6mm; line-height:1.45; }
  .term-box { background:#0B0F0B; color:#33FF66; font-family:'VT323'; font-size:4.6mm; line-height:1.18; padding:4mm 5mm; border-left:1.5mm solid ${RED}; }
  .steps { counter-reset: s; list-style:none; padding:0; margin:0; }
  .steps li { counter-increment:s; margin:0 0 1.8mm 7mm; position:relative; }
  .steps li::before { content: counter(s, decimal-leading-zero); position:absolute; left:-7mm; font-weight:bold; }
  table.mx { position:absolute; left:10mm; top:64mm; width:190mm; border-collapse:collapse; table-layout:fixed; }
  table.mx th, table.mx td { height:7mm; border:0.25mm solid ${INK}; padding:0 1.2mm; vertical-align:middle; overflow:hidden; }
  table.mx th { font-family:'Oswald'; font-weight:500; font-size:2.7mm; letter-spacing:0.06em; background:${INK}; color:${VELLUM}; text-align:left; }
  table.mx tr:nth-child(even) td { background:#F7F7F7; }
  table.mx td.code { text-align:center; font-weight:bold; font-size:3.2mm; }
  table.mx td.vil { font-family:'Oswald'; font-weight:500; font-size:2.9mm; letter-spacing:0.02em; }
  table.mx td.sport { font-family:'Oswald'; font-weight:400; font-size:2.6mm; }
  table.mx td.vice { font-size:2.4mm; }
  table.mx td.anom { font-family:'Oswald'; font-weight:400; font-size:7.5pt; line-height:1.05; letter-spacing:0; }
  table.mx td.stat { text-align:right; padding-right:1mm; font-size:2.2mm; letter-spacing:0.05em; }
  .box { display:inline-block; width:4mm; height:4mm; border:0.3mm solid ${INK}; vertical-align:middle; margin-left:1.5mm; background:#fff; }
`;

const header = (title, sub) =>
  `<div class="hdr"><div class="t">${title}</div><div class="s">${sub}</div></div>`;

/* ------------------------------------------------------------------ page 1 */

function explodedDiagram() {
  // Three discs in oblique projection, stacked on a split pin.
  const disc = (cy, rx, ry, fill, label, sub) => `
    <ellipse cx="105" cy="${cy + 2.2}" rx="${rx}" ry="${ry}" fill="#C9C3B5"/>
    <ellipse cx="105" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${INK}" stroke-width="0.35"/>
    <ellipse cx="105" cy="${cy}" rx="${rx * 0.55}" ry="${ry * 0.55}" fill="none" stroke="${INK}" stroke-width="0.2" stroke-dasharray="1 0.8"/>
    <line x1="${105 + rx}" y1="${cy}" x2="172" y2="${cy}" stroke="${INK}" stroke-width="0.2"/>
    <circle cx="${105 + rx}" cy="${cy}" r="0.7" fill="${INK}"/>
    <text x="174" y="${cy - 0.6}" font-family="Oswald" font-weight="500" font-size="3.1" letter-spacing="0.15">${label}</text>
    <text x="174" y="${cy + 3.4}" font-family="Share Tech Mono" font-size="2.3">${sub}</text>`;
  return `
    <line x1="105" y1="138" x2="105" y2="236" stroke="${INK}" stroke-width="0.25" stroke-dasharray="2 1.2"/>
    ${disc(228, 46, 14, '#E8E1D0', 'BASE DISC', 'SIDE B // MAYOR SPOKES')}
    ${disc(196, 36, 11, '#F7F3EA', 'VIEWPORT DISC', 'HAIR / EYES / EXPRESSION')}
    ${disc(170, 42, 12.5, '#DCE6F0', 'CIPHER DISC', 'SIDE A // DVORAK RING')}
    ${disc(147, 30, 9, '#FFFFFF', 'ROAD-SIGN BASE', 'SIDE A // 12 GLYPHS')}
    <g transform="translate(105,126)">
      <path d="M-3.5,0 A3.5,3.5 0 0 1 3.5,0 L3.5,1.2 L-3.5,1.2Z" fill="#C8A24A" stroke="${INK}" stroke-width="0.3"/>
      <path d="M-0.9,1.2 L-0.9,13 L-2.6,16 M0.9,1.2 L0.9,13 L2.6,16" fill="none" stroke="#B08A35" stroke-width="0.9"/>
    </g>
    <line x1="112" y1="133" x2="150" y2="122" stroke="${INK}" stroke-width="0.2"/>
    <text x="151" y="121" font-family="Oswald" font-weight="500" font-size="3.1">BRASS SPLIT-PIN</text>
    <text x="151" y="124.8" font-family="Share Tech Mono" font-size="2.3">PIERCE AT CENTRE CROSSHAIR</text>
    <text x="30" y="250" font-family="Share Tech Mono" font-size="2.3">FIG. 0 — EXPLODED ASSEMBLY // NOT TO SCALE // 200 GSM CARD</text>
    <path d="M22,206 C30,196 42,190 56,190" fill="none" stroke="${RED}" stroke-width="0.6"/>
    <path d="M56,190 l-3,-1.6 M56,190 l-2.6,2.2" stroke="${RED}" stroke-width="0.6" fill="none"/>
  `;
}

function page1() {
  return `<section class="page">
    ${header(
      '3minsto9 Underground Press // Restricted Insert: Code-Wheel Apparatus &amp; Uncut Deduction Grid',
      'SUPPRESSED FROM ZINE RUN #0408 // MLTK CENSORSHIP BYPASS // SHEET 1 OF 4'
    )}
    <div class="note term-box" style="left:10mm;top:34mm;width:125mm;">
      &gt;&gt; AVERY_H // RELAY 104.9 // PACKET 0408<br><br>
      If you bought the paper zine, keep your scissors away from the staples. Don't butcher the spine.
      We smuggled the raw print plates out of the municipal press so you can print this sheet on heavy
      200gsm cardstock at home. Cut the discs, pierce the center with a brass split-pin, and align your
      outer rings to the coordinates broadcast on 104.9 FM.<br><br>&gt;&gt; END OF LINE_
    </div>
    <div class="note" style="left:142mm;top:34mm;width:58mm;">
      <div class="osw" style="font-weight:700;font-size:3.2mm;margin-bottom:1.5mm;">Materials</div>
      <ol class="steps">
        <li>This sheet, printed at 100% (no scaling) on 200gsm card.</li>
        <li>Craft knife, metal ruler, cutting mat.</li>
        <li>Two brass split-pins (paper fasteners).</li>
        <li>A radio tuned to 104.9 FM, or Ollie's scanner.</li>
      </ol>
    </div>
    <svg class="art" viewBox="0 0 210 297">${explodedDiagram()}</svg>
    <div class="note" style="left:10mm;top:256mm;width:122mm;">
      <div class="osw" style="font-weight:700;font-size:3.2mm;margin-bottom:1.5mm;">Assembly</div>
      <ol class="steps" style="columns:2;column-gap:6mm;">
        <li>Cut every disc along the dashed line. Cut the viewport and cipher windows out completely.</li>
        <li>Pierce each disc at the crosshair.</li>
        <li>Stack viewport disc on Mayor base disc; cipher disc on road-sign base disc.</li>
        <li>Fasten with a split-pin and fold the legs flat behind.</li>
      </ol>
    </div>
    <div class="hand" style="position:absolute;left:142mm;top:258mm;width:58mm;font-size:5mm;line-height:1.05;transform:rotate(-3deg)">
      Sheet 4 is the one that matters. Don't cut it — write on it.
    </div>
    ${stamp('Breached //<br>Re-routed via Team Rabbit Relay 104.9', 140, 84, 9, 3.6)}
    ${coffeeRing(150, 200, 44, 20)}
  </section>`;
}

/* ------------------------------------------------------------------ page 2 */

// Mayor wheel geometry (mm, page coordinates).
const MB = { cx: 84, cy: 110, R: 72 }; // base disc
const MT = { cx: 142, cy: 228, R: 55 }; // viewport disc
const STEP = 360 / 26;

function silhouette(x, y, s) {
  // Generic head-and-shoulders bust, s = height in mm.
  return `<g transform="translate(${x},${y}) scale(${s / 10})">
    <circle cx="0" cy="-2.6" r="2.4" fill="${INK}"/>
    <path d="M-4.2,4.6 C-4.2,0.8 -2.4,-0.2 0,-0.2 C2.4,-0.2 4.2,0.8 4.2,4.6Z" fill="${INK}"/>
  </g>`;
}

function mayorBase() {
  const { cx, cy, R } = MB;
  let g = `<circle cx="${cx}" cy="${cy}" r="${R}" fill="#FBF8F1" stroke="none"/>`;
  g += `<circle cx="${cx}" cy="${cy}" r="${R}" ${CUT}/>`;
  g += `<circle cx="${cx}" cy="${cy}" r="55.5" fill="none" stroke="${INK}" stroke-width="0.3"/>`;
  g += `<circle cx="${cx}" cy="${cy}" r="21" fill="none" stroke="${INK}" stroke-width="0.3"/>`;
  villages.forEach((v, i) => {
    const a = i * STEP;
    const [lx, ly] = polar(cx, cy, R, a - STEP / 2);
    const [ix, iy] = polar(cx, cy, 21, a - STEP / 2);
    g += `<line x1="${ix.toFixed(2)}" y1="${iy.toFixed(2)}" x2="${lx.toFixed(2)}" y2="${ly.toFixed(2)}" stroke="${INK}" stroke-width="0.18"/>`;
    if (i % 2 === 0)
      g += `<path d="${sector(cx, cy, 55.5, R, a - STEP / 2, a + STEP / 2)}" fill="#EFE8D8"/>`;
    const mayor = v.mayor.split('(')[0].replace('Mayor ', '').trim().toUpperCase();
    g += `<g transform="rotate(${a.toFixed(3)} ${cx} ${cy})">
      <text x="${cx}" y="${cy - 66.6}" font-family="Oswald" font-weight="700" font-size="4.6" text-anchor="middle">${v.letter}</text>
      ${silhouette(cx, cy - 61.2, 4.4)}
      <text x="${cx}" y="${cy - 56.8}" font-family="Oswald" font-weight="500" font-size="1.85" text-anchor="middle" letter-spacing="0.05">${esc(mayor)}</text>
      ${[v.hair, v.eyes, v.expression]
        .map(
          (t, k) =>
            `<text transform="translate(${(cx - 1.55 + k * 1.6).toFixed(2)} ${cy - 22.5}) rotate(-90)" font-family="Share Tech Mono" font-size="1.42" dominant-baseline="middle">${esc(t.toUpperCase())}</text>`
        )
        .join('')}
    </g>`;
  });
  g += crosshair(cx, cy);
  return `<g>${g}</g>`;
}

function crosshair(cx, cy) {
  return `<circle cx="${cx}" cy="${cy}" r="3" fill="none" stroke="${INK}" stroke-width="0.25"/>
    <line x1="${cx - 5}" y1="${cy}" x2="${cx + 5}" y2="${cy}" stroke="${INK}" stroke-width="0.2"/>
    <line x1="${cx}" y1="${cy - 5}" x2="${cx}" y2="${cy + 5}" stroke="${INK}" stroke-width="0.2"/>`;
}

function arcText(id, cx, cy, r, text, size, startDeg = -90, extra = '') {
  // Text running clockwise along a circle of radius r.
  const [sx, sy] = polar(cx, cy, r, startDeg);
  const [ex, ey] = polar(cx, cy, r, startDeg + 359.9);
  return `<path id="${id}" d="M${sx},${sy} A${r},${r} 0 1 1 ${ex},${ey}" fill="none"/>
    <text font-family="Share Tech Mono" font-size="${size}" letter-spacing="0.25" ${extra}><textPath href="#${id}">${esc(text)}</textPath></text>`;
}

function mayorTop() {
  const { cx, cy, R } = MT;
  const w = STEP / 2;
  let g = `<path d="M${cx},${cy - R - 6} L${cx + 3.2},${cy - R + 0.5} L${cx - 3.2},${cy - R + 0.5}Z" fill="#FBF8F1" stroke="${INK}" stroke-width="0.18" stroke-dasharray="1.2 0.9"/>`;
  g += `<circle cx="${cx}" cy="${cy}" r="${R}" fill="#E4EDF2"/>`;
  g += `<circle cx="${cx}" cy="${cy}" r="${R}" ${CUT}/>`;
  g += `<path d="${sector(cx, cy, 21, 52.5, -w, w)}" fill="#FFFFFF" stroke="${INK}" stroke-width="0.25"/>`;
  g += `<path d="${sector(cx, cy, 21, 52.5, -w, w)}" fill="url(#cutx)"/>`;
  g += `<text transform="translate(${cx} ${cy - 37}) rotate(-90)" font-family="Oswald" font-size="2" text-anchor="middle" dominant-baseline="middle" fill="${RED}">CUT OUT</text>`;
  ['1 · HAIR', '2 · EYES', '3 · EXPRESSION'].forEach((t, k) => {
    g += `<text x="${cx - 8}" y="${cy - 44 + k * 3.6}" font-family="Oswald" font-weight="500" font-size="2.3" letter-spacing="0.1" text-anchor="end">${t}</text>`;
  });
  g += `<text x="${cx - 8}" y="${cy - 31}" font-family="Share Tech Mono" font-size="1.8" text-anchor="end">READ FROM HUB OUTWARD ▸</text>`;
  g += arcText(
    'mt-rim',
    cx,
    cy,
    R - 3.2,
    'MLTK CIVIC IDENTIFICATION APPARATUS // SIDE B // MAYORAL RECOGNITION DISC // ',
    2.2,
    15
  );
  g += `<g transform="translate(${cx + 16} ${cy + 6})" font-family="Share Tech Mono" font-size="2.1">
    <text y="0" font-family="Oswald" font-weight="700" font-size="3">VIEWPORT DISC</text>
    <text y="4">TURN THE POINTER TO A MAYOR.</text>
    <text y="7.2">THE WINDOW SHOWS WHAT THE</text>
    <text y="10.4">COUNCIL WON'T PRINT.</text>
  </g>`;
  g += crosshair(cx, cy);
  return `<g>${g}</g>`;
}

function page2() {
  return `<section class="page">
    ${header('Side B // Guess Who Mayor // 26-Spoke Identification Wheel', 'BASE DISC (A–Z) + VIEWPORT DISC // CUT ON DASHED LINES // SHEET 2 OF 4')}
    <svg class="art" viewBox="0 0 210 297">
      <defs><pattern id="cutx" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="3" stroke="${RED}" stroke-width="0.15"/></pattern></defs>
      ${mayorBase()}${mayorTop()}
    </svg>
    <div class="note" style="left:162mm;top:44mm;width:38mm;">
      <div class="osw" style="font-weight:700;font-size:3mm;">Spoke key</div>
      OUTER BAND: VILLAGE LETTER, MAYOR SILHOUETTE, CALL SIGN.<br><br>INNER LINES, OUTWARD FROM HUB:<br>1 · HAIR<br>2 · EYES / EYEWEAR<br>3 · EXPRESSION
    </div>
    <div class="note" style="left:10mm;top:196mm;width:72mm;">
      <div class="osw" style="font-weight:700;font-size:3mm;margin-bottom:1mm;">Field use</div>
      When a broadcast describes a mayor — a haircut, a squint, a grin — dial the viewport round until all
      three lines agree. The letter under the pointer is the village. Strike the others off Sheet 4.
    </div>
    <div class="hand" style="position:absolute;left:12mm;top:232mm;width:68mm;font-size:5.2mm;line-height:1.05;transform:rotate(-4deg)">
      Foxtrot's cravat is real silk. Everybody else is wearing a costume. — M.
    </div>
    ${coffeeRing(8, 250, 34, -30)}
  </section>`;
}

/* ------------------------------------------------------------------ page 3 */

const GLYPHS = [
  'Quarter Clock',
  'Glitch Flag',
  'Viper Fang',
  'Plunger',
  "Cat's Eye Marble",
  'UMD Disc',
  'Switch Cartridge',
  'Golf Cart',
  'Wheelbarrow',
  'Telephone Pole',
  'Domino Card',
  'Bob Ross Palette',
];

/** 12 simple road-sign pictograms, drawn in a 10×10 box centred on 0,0. */
function glyph(i) {
  const s = `stroke="${INK}" stroke-width="0.7" fill="none" stroke-linecap="round" stroke-linejoin="round"`;
  const f = `fill="${INK}"`;
  switch (i) {
    case 0:
      return `<circle r="4" ${s}/><path d="M0,-4 A4,4 0 0 1 4,0" stroke="${RED}" stroke-width="1.2" fill="none"/><line x1="0" y1="0" x2="-2.4" y2="-1.6" stroke="${RED}" stroke-width="0.8"/>`;
    case 1:
      return `<line x1="-3.5" y1="-4" x2="-3.5" y2="4.2" ${s}/><path d="M-3.5,-4 H3.6 V-2.4 H1.6 V-0.8 H3.2 V0.6 H-3.5" ${f}/>`;
    case 2:
      return `<path d="M-3,-3.6 C-3,0 -2.2,2.6 -1.2,4 C-1,1.6 -1.2,-1 -0.6,-3.6Z" ${f}/><path d="M3,-3.6 C3,0 2.2,2.6 1.2,4 C1,1.6 1.2,-1 0.6,-3.6Z" ${f}/>`;
    case 3:
      return `<line x1="0" y1="-4.4" x2="0" y2="0.6" ${s}/><path d="M-3.4,3.8 C-3.4,1 -1.8,0.4 0,0.4 C1.8,0.4 3.4,1 3.4,3.8Z" ${f}/>`;
    case 4:
      return `<circle r="4" ${s}/><path d="M-3,0 C-1.4,-2 1.4,-2 3,0 C1.4,2 -1.4,2 -3,0Z" ${f}/><ellipse rx="0.5" ry="1.4" fill="#fff"/>`;
    case 5:
      return `<rect x="-4.4" y="-3" width="8.8" height="6" rx="2.6" ${s}/><circle r="2" ${s}/><circle r="0.5" ${f}/>`;
    case 6:
      return `<path d="M-2.6,-4 H2.6 V4 H-2.6 V1 H-1.6 V-1 H-2.6Z" ${s}/><line x1="-1" y1="-2.4" x2="1.6" y2="-2.4" ${s}/>`;
    case 7:
      return `<path d="M-4.2,1.6 H4.2 V-0.4 L2.4,-0.6 L1.6,-2.4 H-2.6 V1.6" ${s}/><line x1="-3" y1="-2.4" x2="-3" y2="-3.6" ${s}/><line x1="-3.4" y1="-3.6" x2="2.4" y2="-3.6" ${s}/><circle cx="-2.4" cy="2.4" r="1.2" ${f}/><circle cx="2.4" cy="2.4" r="1.2" ${f}/>`;
    case 8:
      return `<path d="M-4.4,-1.6 H2 L0.8,1.4 H-3.2Z" ${f}/><circle cx="2.4" cy="2.4" r="1.4" ${s}/><line x1="-4.4" y1="-1.6" x2="-4.8" y2="3.4" ${s}/><line x1="2" y1="-1.6" x2="4.6" y2="-3.4" ${s}/>`;
    case 9:
      return `<line x1="0" y1="-4.6" x2="0" y2="4.6" ${s}/><line x1="-3.6" y1="-3" x2="3.6" y2="-3" ${s}/><line x1="-2.6" y1="-1.2" x2="2.6" y2="-1.2" ${s}/><circle cx="-3.6" cy="-3.6" r="0.5" ${f}/><circle cx="3.6" cy="-3.6" r="0.5" ${f}/>`;
    case 10:
      return `<rect x="-2.6" y="-4.4" width="5.2" height="8.8" rx="0.6" ${s}/><line x1="-2.6" y1="0" x2="2.6" y2="0" ${s}/><circle cx="0" cy="-2.2" r="0.6" ${f}/><circle cx="-1.2" cy="1.4" r="0.6" ${f}/><circle cx="1.2" cy="2.8" r="0.6" ${f}/>`;
    default:
      return `<path d="M-4,0 C-4,-3.4 0,-4.4 2.6,-3.2 C4.6,-2.2 4.4,0.4 2.6,0.6 C1.4,0.8 1.6,2.2 2.4,2.8 C1.4,4.2 -4,4 -4,0Z" ${s}/><circle cx="-2" cy="-1.6" r="0.8" fill="${RED}"/><circle cx="0.4" cy="-2.4" r="0.8" fill="#1A6FBF"/><circle cx="-2.2" cy="1.4" r="0.8" fill="#E8B10F"/><circle cx="2.4" cy="-1.4" r="0.6" fill="#2E8B57"/>`;
  }
}

// QWERTY letter → the character a Dvorak layout produces from the same key.
const DVORAK = {
  A: 'A',
  B: 'X',
  C: 'J',
  D: 'E',
  E: '.',
  F: 'U',
  G: 'I',
  H: 'D',
  I: 'C',
  J: 'H',
  K: 'T',
  L: 'N',
  M: 'M',
  N: 'B',
  O: 'R',
  P: 'L',
  Q: "'",
  R: 'P',
  S: 'O',
  T: 'Y',
  U: 'G',
  V: 'K',
  W: ',',
  X: 'Q',
  Y: 'F',
  Z: ';',
};

const CB = { cx: 84, cy: 110, R: 72 };
const CT = { cx: 150, cy: 234, R: 43 };

function codeBase() {
  const { cx, cy, R } = CB;
  let g = `<circle cx="${cx}" cy="${cy}" r="${R}" fill="${NAVY}"/>`;
  g += `<circle cx="${cx}" cy="${cy}" r="${R}" ${CUT}/>`;
  g += `<circle cx="${cx}" cy="${cy}" r="${R - 1.2}" fill="none" stroke="#fff" stroke-width="0.5"/>`;
  g += `<circle cx="${cx}" cy="${cy}" r="55" fill="#FBF8F1" stroke="${INK}" stroke-width="0.35"/>`;
  g += `<circle cx="${cx}" cy="${cy}" r="43.3" fill="#ECE6D7" stroke="${INK}" stroke-width="0.3"/>`;
  g += `<circle cx="${cx}" cy="${cy}" r="33.5" fill="none" stroke="${INK}" stroke-width="0.25"/>`;
  g += `<circle cx="${cx}" cy="${cy}" r="21.5" fill="none" stroke="${INK}" stroke-width="0.25"/>`;
  GLYPHS.forEach((name, i) => {
    const a = i * 30;
    const [gx, gy] = polar(cx, cy, 65.2, a);
    const [l1x, l1y] = polar(cx, cy, 55, a + 15);
    const [l2x, l2y] = polar(cx, cy, R - 1.2, a + 15);
    g += `<line x1="${l1x}" y1="${l1y}" x2="${l2x}" y2="${l2y}" stroke="#fff" stroke-width="0.3"/>`;
    g += `<g transform="translate(${gx.toFixed(2)} ${gy.toFixed(2)}) rotate(${a})">
      <circle r="5.6" fill="#fff" stroke="${RED}" stroke-width="0.9"/>${glyph(i)}</g>`;
    g += `<g transform="rotate(${a} ${cx} ${cy})"><text x="${cx}" y="${cy - 56.6}" font-family="Oswald" font-weight="500" font-size="1.9" fill="#fff" text-anchor="middle" letter-spacing="0.08">${esc(name.toUpperCase())}</text>
      <text x="${cx}" y="${cy - 52.6}" font-family="Share Tech Mono" font-size="1.5" fill="${INK}" text-anchor="middle">${String(i + 1).padStart(2, '0')}</text></g>`;
  });
  'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').forEach((c, i) => {
    const a = i * STEP;
    const [l1x, l1y] = polar(cx, cy, 43.3, a + STEP / 2);
    const [l2x, l2y] = polar(cx, cy, 51, a + STEP / 2);
    g += `<line x1="${l1x}" y1="${l1y}" x2="${l2x}" y2="${l2y}" stroke="${INK}" stroke-width="0.18"/>`;
    g += `<g transform="rotate(${a.toFixed(3)} ${cx} ${cy})"><text x="${cx}" y="${cy - 45.6}" font-family="Oswald" font-weight="700" font-size="4" text-anchor="middle">${c}</text></g>`;
  });
  for (let k = 0; k < 8; k++) {
    const a = k * 45;
    const [l1x, l1y] = polar(cx, cy, 21.5, a + 22.5);
    const [l2x, l2y] = polar(cx, cy, 33.5, a + 22.5);
    g += `<line x1="${l1x}" y1="${l1y}" x2="${l2x}" y2="${l2y}" stroke="${INK}" stroke-width="0.2"/>`;
    g += `<g transform="rotate(${a} ${cx} ${cy})"><text x="${cx}" y="${cy - 26}" font-family="Share Tech Mono" font-size="3.4" text-anchor="middle">${String(a).padStart(3, '0')}°</text></g>`;
  }
  g += crosshair(cx, cy);
  return `<g>${g}</g>`;
}

function codeTop() {
  const { cx, cy, R } = CT;
  let g = `<path d="M${cx},${cy - R - 9} L${cx + 3.4},${cy - R + 0.5} L${cx - 3.4},${cy - R + 0.5}Z" fill="${RED}" stroke="${INK}" stroke-width="0.18" stroke-dasharray="1.2 0.9"/>`;
  g += `<text x="${cx + 5}" y="${cy - R - 4}" font-family="Oswald" font-weight="700" font-size="2.4" fill="${RED}">SET</text>`;
  g += `<circle cx="${cx}" cy="${cy}" r="${R}" fill="#DCE6F0"/>`;
  g += `<circle cx="${cx}" cy="${cy}" r="${R}" ${CUT}/>`;
  g += `<circle cx="${cx}" cy="${cy}" r="35" fill="none" stroke="${INK}" stroke-width="0.3"/>`;
  'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').forEach((c, i) => {
    const a = i * STEP;
    const [l1x, l1y] = polar(cx, cy, 35, a + STEP / 2);
    const [l2x, l2y] = polar(cx, cy, R, a + STEP / 2);
    g += `<line x1="${l1x}" y1="${l1y}" x2="${l2x}" y2="${l2y}" stroke="${INK}" stroke-width="0.15"/>`;
    g += `<g transform="rotate(${a.toFixed(3)} ${cx} ${cy})"><text x="${cx}" y="${cy - 37.6}" font-family="Oswald" font-weight="700" font-size="3.8" text-anchor="middle" fill="${RED}">${esc(DVORAK[c])}</text></g>`;
  });
  g += `<path d="${sector(cx, cy, 21.5, 33.5, -22.5, 22.5)}" fill="#fff" stroke="${INK}" stroke-width="0.25"/>`;
  g += `<path d="${sector(cx, cy, 21.5, 33.5, -22.5, 22.5)}" fill="url(#cutx3)"/>`;
  g += `<text x="${cx}" y="${cy - 27}" font-family="Oswald" font-size="2" text-anchor="middle" fill="${RED}">CUT OUT // OFFSET</text>`;
  g += `<g font-family="Share Tech Mono" font-size="1.9" text-anchor="middle">
    <text x="${cx}" y="${cy + 10}" font-family="Oswald" font-weight="700" font-size="2.8">CIPHER DISC</text>
    <text x="${cx}" y="${cy + 14}">RED RING = DVORAK SUBSTITUTE</text>
    <text x="${cx}" y="${cy + 17}">FOR THE LETTER BENEATH IT</text></g>`;
  g += crosshair(cx, cy);
  return `<g>${g}</g>`;
}

function page3() {
  return `<section class="page">
    ${header('Side A // Codebreaker Road-Sign Wheel', 'ENAMEL GLYPH RING + PLAIN ALPHABET + DEGREE OFFSETS // CIPHER DISC // SHEET 3 OF 4')}
    <svg class="art" viewBox="0 0 210 297">
      <defs><pattern id="cutx3" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="3" stroke="${RED}" stroke-width="0.15"/></pattern></defs>
      ${codeBase()}${codeTop()}
    </svg>
    <div class="note" style="left:162mm;top:44mm;width:38mm;">
      <div class="osw" style="font-weight:700;font-size:3mm;">Rings</div>
      OUTER: 12 ROAD-SIGN GLYPHS.<br>MIDDLE: PLAIN ALPHABET A–Z.<br>INNER: DEGREE OFFSETS 000°–315°.<br><br>CIPHER DISC: DVORAK RING + OFFSET WINDOW.
    </div>
    <div class="note" style="left:10mm;top:196mm;width:88mm;">
      <div class="osw" style="font-weight:700;font-size:3mm;margin-bottom:1mm;">Field use</div>
      1. Turn the cipher disc until SET points at the glyph you heard on 104.9.<br>
      2. Read the offset in the window.<br>
      3. Turn the cipher disc clockwise by that many degrees, then read each red letter against the plain
      alphabet below it.<br><br>
      At SET = QUARTER CLOCK, offset 000°, the wheel is a straight QWERTY → DVORAK key swap.
    </div>
    <div class="hand" style="position:absolute;left:12mm;top:246mm;width:80mm;font-size:5.2mm;line-height:1.05;transform:rotate(-3deg)">
      If the announcer coughs before a glyph, it's a decoy. Skip it. — J.
    </div>
  </section>`;
}

/* ------------------------------------------------------------------ page 4 */

function page4() {
  const rows = villages
    .map(
      (v) => `<tr>
      <td class="code">${v.letter}</td>
      <td class="vil">${esc(v.name)}</td>
      <td class="sport">${esc(v.sport)}</td>
      <td class="vice">${esc(v.vice)}</td>
      <td class="anom">${esc(v.anomaly)}</td>
      <td class="stat">ELIM.<span class="box"></span></td>
    </tr>`
    )
    .join('');
  // Row F (index 5) sits 7mm header + 5×7mm below the table top (64mm).
  const fy = 64 + 7 + 5 * 7 + 3.5;
  return `<section class="page">
    ${header('The 26-Village Master Deduction Matrix', 'MLTK MUNICIPAL AUDIT DIVISION // BEARDEN SPLIT PROTOCOL // SHEET 4 OF 4 — DO NOT CUT')}
    <div class="note" style="left:10mm;top:28mm;width:86mm;font-size:2.5mm;">
      USE THIS TABLE TO CROSS-REFERENCE ZINE ANOMALIES, RADIO INTERCEPTS AND PHYSICAL ROOM EVIDENCE.
      STRIKE OUT EACH SETTLEMENT AS IT IS ELIMINATED. ONE ROOM IN ONE MOTEL HOLDS THE FUND. THE OTHER
      TWENTY-FIVE ARE WIRED TO THE QUARANTINE ALARM.
    </div>
    <div class="hand" style="position:absolute;left:104mm;top:25mm;width:96mm;font-size:4.3mm;line-height:1.02;transform:rotate(-1.5deg)">
      Felicity thinks she's untouchable because she owns the deed to all 26 slabs. She forgot Frankie talks in
      her sleep after three pints at The Discard. Gala Station is the only junction where the Crimson and
      Cerulean lines swap tracks. Cross out everything north of Pudding and south of De-Chat. The money is in
      the center. — AVERY_H
    </div>
    <table class="mx">
      <colgroup><col style="width:12mm"><col style="width:32mm"><col style="width:28mm"><col style="width:28mm"><col style="width:66mm"><col style="width:24mm"></colgroup>
      <thead><tr><th style="text-align:center">CODE</th><th>VILLAGE</th><th>SPORT</th><th>VICE</th><th>SEEDLESS GRAPES ANOMALY / PROP</th><th style="text-align:center">STATUS</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <svg class="art" viewBox="0 0 210 297">
      <ellipse cx="143" cy="${fy}" rx="35" ry="5.2" fill="none" stroke="${RED}" stroke-width="0.55" transform="rotate(-1.5 143 ${fy})"/>
      <ellipse cx="143.6" cy="${fy + 0.3}" rx="36.4" ry="6" fill="none" stroke="${RED}" stroke-width="0.4" transform="rotate(1 143 ${fy})"/>
      <path d="M179,${fy + 2} C192,${fy + 30} 196,200 196,262" fill="none" stroke="${RED}" stroke-width="0.6"/>
      <path d="M196,262 l-1.8,-3.2 M196,262 l2,-3" fill="none" stroke="${RED}" stroke-width="0.6"/>
      <g transform="translate(186 272)">
        <path d="M0,0 C6,-8 14,-8 14,0 C14,8 6,8 0,0 C-6,-8 -14,-8 -14,0 C-14,8 -6,8 0,0Z" fill="none" stroke="${INK}" stroke-width="0.6"/>
        <path d="M0,0 C6,-8 14,-8 14,0" fill="none" stroke="#C1121F" stroke-width="1.1"/>
        <path d="M0,0 C-6,8 -14,8 -14,0" fill="none" stroke="#1D6FD1" stroke-width="1.1"/>
        <circle r="1.6" fill="#fff" stroke="${INK}" stroke-width="0.5"/>
        <text y="12.5" font-family="Share Tech Mono" font-size="2" text-anchor="middle">MINI RAIL // CENTRAL JUNCTION</text>
      </g>
    </svg>
    ${stamp('Breached //<br>Re-routed via Team Rabbit Relay 104.9', 12, 262, -9, 3.6)}
    ${coffeeRing(120, 236, 30, 40)}
  </section>`;
}

function buildHtml() {
  return doc('UNCUT_PUZZLE', css, page1() + page2() + page3() + page4());
}

module.exports = { buildHtml, DVORAK, GLYPHS };
