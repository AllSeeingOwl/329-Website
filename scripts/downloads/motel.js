/**
 * SEEDLESS_GRAPES_MOTEL_BLUEPRINTS.zip — folder layout from Drive "Design
 * Briefs: Seedless Grapes Motel Blueprints (.ZIP) & Uncut Puzzle (.PDF)".
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const {
  villages,
  INK,
  RED,
  VELLUM,
  esc,
  doc,
  render,
  svgWatermark,
  TXT_WATERMARK,
} = require('./common');
const D = require('./drawings');
const { railMap } = require('./layouts');

const ROOT = 'SEEDLESS_GRAPES_MOTEL_BLUEPRINTS';
const DIRS = {
  sheets: '01_ARCHITECTURAL_BLUEPRINTS',
  walls: '02_DESKTOP_&_MOBILE_WALLPAPERS',
  leaks: '03_IN_UNIVERSE_SURVEILLANCE_LEAKS',
  print: '04_PRINTABLE_AMENITIES',
};
// Sheet 04 room variations, in the order the brief lists them (rooms 01–10).
const DOLLHOUSE_VILLAGES = ['D', 'A', 'Y', 'S', 'C', 'R', 'T', 'U', 'W', 'Z'];
const NAVY = '#0A192F';
const CYAN = '#00E5FF';

/* ------------------------------------------------------------ CAD sheets */

const sheetCss = `
  @page { size: A4 landscape; margin: 0; }
  .page { width:297mm; height:210mm; }
  .tb { position:absolute; right:8mm; bottom:8mm; width:92mm; border:0.5mm solid ${INK}; font-size:2.3mm; background:${VELLUM}; }
  .tb div { border-top:0.25mm solid ${INK}; padding:1mm 2mm; display:flex; justify-content:space-between; }
  .tb div:first-child { border-top:none; font-family:'Oswald'; font-weight:700; font-size:3.6mm; letter-spacing:0.06em; display:block; }
  .border { position:absolute; left:6mm; top:6mm; right:6mm; bottom:6mm; border:0.6mm solid ${INK}; }
  .handnote { position:absolute; font-family:'Caveat'; font-weight:700; color:${RED}; line-height:1.02; }
`;

function cadSheet(num, title, scale, body) {
  return `<section class="page">
    <div class="border"></div>
    ${body}
    <div class="tb">
      <div>SEEDLESS GRAPES MOTEL // ${title}</div>
      <div><span>CLIENT: BEARDEN HOLDINGS</span><span>SHEET ${num} OF 04</span></div>
      <div><span>ISSUER: MLTK INFRASTRUCTURE DIV.</span><span>SCALE ${scale}</span></div>
      <div><span>DRAWN: M · L · T · K</span><span>CHECKED: F. BEARDEN</span></div>
      <div><span>STANDARD BLOCK — ALL 26 ESTATES</span><span>REV. 0408</span></div>
    </div>
  </section>`;
}

function sheetsHtml() {
  const t = D.LIGHT;
  const g = D.motelGround(36, t, 's1');
  const s1 = cadSheet(
    '01',
    'GROUND FLOOR',
    '1:200',
    `<svg style="position:absolute;left:24mm;top:22mm;width:${g.w}mm;height:${g.h + 10}mm" viewBox="0 0 ${g.w} ${g.h + 10}">${g.svg}
      ${D.dimH(0, 216, -4, '6 BAYS @ 7.20 M = 43.20 M', t)}</svg>
     <div class="handnote" style="left:120mm;top:150mm;width:66mm;font-size:5mm;transform:rotate(-3deg)">Office faces the lot. She sees every cart that comes in. — M.</div>
     <svg style="position:absolute;left:0;top:0;width:297mm;height:210mm" viewBox="0 0 297 210"><ellipse cx="222" cy="126" rx="22" ry="14" fill="none" stroke="${RED}" stroke-width="0.6"/></svg>`
  );
  const f = D.motelFirst(36, t, 's2');
  const s2 = cadSheet(
    '02',
    'FIRST FLOOR',
    '1:200',
    `<svg style="position:absolute;left:24mm;top:22mm;width:${f.w}mm;height:${f.h + 10}mm" viewBox="0 0 ${f.w} ${f.h + 10}">${f.svg}
      ${D.dimH(0, 216, -4, '6 BAYS @ 7.20 M = 43.20 M', t)}</svg>
     <svg style="position:absolute;left:0;top:0;width:297mm;height:210mm" viewBox="0 0 297 210"><circle cx="196" cy="70" r="9" fill="none" stroke="${RED}" stroke-width="0.6"/></svg>
     <div class="handnote" style="left:150mm;top:84mm;width:52mm;font-size:5mm;transform:rotate(-4deg)">Ice machine hasn't made ice since the last reset. Still hums though.</div>`
  );
  const r = D.standardRoom(1.9, t);
  const s3 = cadSheet(
    '03',
    'STANDARD ROOM & ELEVATION',
    '1:50',
    `<svg style="position:absolute;left:20mm;top:16mm;width:${r.w + 10}mm;height:${r.h + 10}mm" viewBox="-6 -4 ${r.w + 10} ${r.h + 10}">${r.svg}
      ${D.dimV(-3, 0, 133, '3.50 M', t)}</svg>
     <svg style="position:absolute;left:172mm;top:22mm;width:110mm;height:80mm" viewBox="-6 -10 110 80">
      <text x="0" y="-5" font-family="Oswald" font-weight="700" font-size="4" letter-spacing="0.3">FRONT ELEVATION</text>
      ${D.roomElevation(96, 58, t)}${D.dimH(0, 96, 64, '3.40 M', t)}</svg>
     <div style="position:absolute;left:172mm;top:108mm;width:112mm;font-size:2.6mm;line-height:1.6">
      TWIN SINGLE BEDS, SHARED CENTRE NIGHTSTAND.<br>TWO ROUND COCKTAIL TABLES WITH CHAIRS (CH).<br>
      FRONT DOOR FLANKED BY TWIN PICTURE WINDOWS.<br>PAIRED EN-SUITES: SHOWER, WC, BASIN. BATHROOM DOORS (D).<br>
      EXTERNAL FOOTPRINT TO CARTRIDGE PROPORTION.<br><b>FINISHED IN BITTER ANTI-TAMPERING RESIN.</b></div>
     <div class="handnote" style="left:176mm;top:146mm;width:80mm;font-size:5mm;transform:rotate(-2deg)">Don't lick the walls. They're bitter for a reason. — J.</div>`
  );
  const dh = D.dollhouse(225, 118, t, 's4');
  const bay = dh.bayW;
  let labels = '';
  DOLLHOUSE_VILLAGES.forEach((letter, i) => {
    const v = villages.find((x) => x.letter === letter);
    const floor = i < 5 ? 1 : 0; // rooms 01–05 ground, 06–10 first
    const col = i % 5;
    const x = col * bay + bay / 2;
    const y = floor * dh.flH + dh.flH * 0.05;
    labels += `<text x="${col * bay + bay * 0.04}" y="${y + 2.4}" font-family="Oswald" font-weight="700" font-size="2.5" text-anchor="start">${letter} · ${esc(v.name.toUpperCase())}</text>`;
    const prop = v.anomaly.split(';')[0];
    const words = prop.split(' ');
    const lines = [''];
    words.forEach((w) => {
      if ((lines[lines.length - 1] + ' ' + w).length > 26) lines.push(w);
      else lines[lines.length - 1] += (lines[lines.length - 1] ? ' ' : '') + w;
    });
    lines.slice(0, 3).forEach((ln, k) => {
      labels += `<text x="${x + bay * 0.12}" y="${y + dh.flH * 0.33 + k * 2.6}" font-family="Caveat" font-weight="700" font-size="2.8" fill="${RED}" text-anchor="middle">${esc(ln)}</text>`;
    });
  });
  const s4 = cadSheet(
    '04',
    'THE 5×2 DOLLHOUSE CUTAWAY',
    '1:100',
    `<svg style="position:absolute;left:18mm;top:22mm;width:262mm;height:150mm" viewBox="-4 -16 262 154">
      <text x="0" y="-10" font-family="Oswald" font-weight="700" font-size="4" letter-spacing="0.3">SECTION A–A // ROOM VARIATIONS AS FOUND IN 10 ESTATES</text>
      ${dh.svg}${labels}</svg>
     <div class="handnote" style="left:20mm;top:172mm;width:150mm;font-size:5mm;transform:rotate(-1deg)">Ten rooms, ten villages, ten different lies. The fund isn't in any of these. It's where the lines cross.</div>`
  );
  return doc('SEEDLESS GRAPES MOTEL — SHEETS', sheetCss, [s1, s2, s3, s4].join('<!--split-->'));
}

/* -------------------------------------------------------------- wallpapers */

function rulers(w, h, step, color) {
  let s = '';
  for (let x = 0; x <= w; x += step) {
    const major = x % (step * 10) === 0;
    s += `<line x1="${x}" y1="0" x2="${x}" y2="${major ? 6 : 3}" stroke="${color}" stroke-width="0.25"/><line x1="${x}" y1="${h}" x2="${x}" y2="${h - (major ? 6 : 3)}" stroke="${color}" stroke-width="0.25"/>`;
  }
  for (let y = 0; y <= h; y += step) {
    const major = y % (step * 10) === 0;
    s += `<line x1="0" y1="${y}" x2="${major ? 6 : 3}" y2="${y}" stroke="${color}" stroke-width="0.25"/><line x1="${w}" y1="${y}" x2="${w - (major ? 6 : 3)}" y2="${y}" stroke="${color}" stroke-width="0.25"/>`;
  }
  return s;
}

function blueprintGrid(w, h) {
  let s = `<rect width="${w}" height="${h}" fill="${NAVY}"/>`;
  for (let x = 0; x <= w; x += 4)
    s += `<line x1="${x}" y1="0" x2="${x}" y2="${h}" stroke="${CYAN}" stroke-opacity="${x % 20 === 0 ? 0.14 : 0.05}" stroke-width="0.15"/>`;
  for (let y = 0; y <= h; y += 4)
    s += `<line x1="0" y1="${y}" x2="${w}" y2="${y}" stroke="${CYAN}" stroke-opacity="${y % 20 === 0 ? 0.14 : 0.05}" stroke-width="0.15"/>`;
  return s + rulers(w, h, 2, CYAN);
}

const ring = (cx, cy, r, op = 0.18) =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#C8A27A" stroke-opacity="${op}" stroke-width="${r / 9}"/><circle cx="${cx + r * 0.08}" cy="${cy - r * 0.05}" r="${r * 0.97}" fill="none" stroke="#C8A27A" stroke-opacity="${op / 2}" stroke-width="${r / 20}"/>`;

const titleBlock = (
  x,
  y,
  t
) => `<g transform="translate(${x} ${y})" font-family="Share Tech Mono" fill="${t.ink}">
  <rect width="78" height="22" fill="${NAVY}" stroke="${t.ink}" stroke-width="0.35"/>
  <text x="3" y="7" font-family="Oswald" font-weight="700" font-size="4.6" letter-spacing="0.3">SEEDLESS GRAPES MOTEL</text>
  <text x="3" y="12.5" font-size="2.3">STANDARD BLOCK // ALL 26 ESTATES</text>
  <text x="3" y="17" font-size="2.3">MLTK INFRASTRUCTURE DIV. // REV. 0408</text>
  <text x="75" y="19.5" font-size="2" text-anchor="end" fill="${CYAN}">CLIENT: BEARDEN HOLDINGS</text></g>`;

function desktopSvg(vandal) {
  const t = D.BLUEPRINT;
  const W = 384;
  const H = 216;
  const g = D.motelGround(22, t, 'wg');
  const f = D.motelFirst(22, t, 'wf');
  const r = D.standardRoom(1.05, t);
  let s = blueprintGrid(W, H);
  s += `<g transform="translate(18 26)">${g.svg}<text x="0" y="-5" font-family="Oswald" font-size="4" fill="${CYAN}" letter-spacing="0.4">SHEET 01 // GROUND FLOOR</text></g>`;
  s += `<g transform="translate(18 124)">${f.svg}<text x="0" y="-5" font-family="Oswald" font-size="4" fill="${CYAN}" letter-spacing="0.4">SHEET 02 // FIRST FLOOR</text></g>`;
  s += `<g transform="translate(176 30)">${r.svg}<text x="0" y="-5" font-family="Oswald" font-size="4" fill="${CYAN}" letter-spacing="0.4">SHEET 03 // STANDARD UNIT</text></g>`;
  s += `<g transform="translate(268 34)">${D.roomElevation(86, 52, t)}<text x="0" y="-5" font-family="Oswald" font-size="4" fill="${CYAN}" letter-spacing="0.4">FRONT ELEVATION</text></g>`;
  s += `<g transform="translate(260 112)">${D.dimH(0, 100, 0, 'CARTRIDGE SLAB // BITTER ANTI-TAMPER RESIN', t)}</g>`;
  s += titleBlock(288, 180, t);
  s += ring(330, 150, 18) + ring(120, 196, 11, 0.12);
  if (vandal) {
    s += `<g font-family="Caveat" font-weight="700" fill="${RED}">
      <ellipse cx="240" cy="62" rx="40" ry="10" fill="none" stroke="${RED}" stroke-width="0.9" transform="rotate(-4 240 62)"/>
      <text x="196" y="45" font-size="7" transform="rotate(-4 196 45)">two en-suites. one plumbing wall. do the maths.</text>
      <circle cx="100" cy="33" r="13" fill="none" stroke="${RED}" stroke-width="0.9"/><circle cx="100" cy="33" r="15" fill="none" stroke="${RED}" stroke-width="0.6"/>
      <text x="40" y="12" font-size="7">rooms 04 / 05 — measure the gap</text>
      <path d="M86,14 C92,18 96,22 98,22" fill="none" stroke="${RED}" stroke-width="0.8"/>
      <text x="150" y="206" font-size="9" transform="rotate(-2 150 206)">WE'RE IN THE TRACES.</text></g>`;
    s += `<g transform="translate(300 18) rotate(-10)"><rect width="74" height="20" fill="none" stroke="${RED}" stroke-width="1.2"/><rect x="1.8" y="1.8" width="70.4" height="16.4" fill="none" stroke="${RED}" stroke-width="0.5"/>
      <text x="37" y="9" font-family="Oswald" font-weight="700" font-size="5" fill="${RED}" text-anchor="middle" letter-spacing="0.4">BREACHED //</text>
      <text x="37" y="15.5" font-family="Oswald" font-weight="700" font-size="3.4" fill="${RED}" text-anchor="middle">RE-ROUTED VIA TEAM RABBIT RELAY 104.9</text></g>`;
    // Rabbit-ear sigil.
    s += `<g transform="translate(360 196)" fill="none" stroke="${RED}" stroke-width="1"><path d="M-6,4 C-9,-10 -6,-16 -3,-4 M2,4 C4,-12 8,-14 5,-2"/><circle cx="-1" cy="7" r="6"/></g>`;
  }
  return { W, H, s };
}

function ultrawideSvg() {
  const t = D.BLUEPRINT;
  const W = 344;
  const H = 144;
  const dh = D.dollhouse(190, 96, t, 'uw');
  let s = blueprintGrid(W, H);
  s += `<g transform="translate(20 26)">${dh.svg}<text x="0" y="-9" font-family="Oswald" font-size="4" fill="${CYAN}" letter-spacing="0.4">SECTION A–A // 5 BAYS × 2 FLOORS // STANDARD BLOCK</text></g>`;
  s += `<g transform="translate(0 0)">${railMap(282, 70, 21, {
    labelColor: CYAN,
    bg: NAVY,
    size: 1.7,
  })
    .replace(/#C1121F/g, '#FF4D6D')
    .replace(/#1D6FD1/g, CYAN)}</g>`;
  s += `<text x="282" y="136" font-family="Oswald" font-size="3" fill="${CYAN}" text-anchor="middle" letter-spacing="0.4">MINI RAIL // ONE MOTEL PER STATION</text>`;
  s += ring(240, 118, 12, 0.14);
  return { W, H, s };
}

function mobileRooms(t, x, y, w, roomH) {
  // Three stacked rooms with plumbing voids between bathroom cores.
  let s = '';
  for (let i = 0; i < 3; i++) {
    const ry = y + i * roomH;
    s += D.rect(x, ry, w, roomH, t, { fill: t.fill, sw: 0.6 });
    s += D.rect(x + w * 0.06, ry + roomH * 0.12, w * 0.2, roomH * 0.55, t, {
      fill: 'none',
      sw: 0.35,
      dash: '1.2 0.8',
    });
    s += D.label(x + w * 0.16, ry + roomH * 0.4, 'EN-SUITE', t, 2, { rotate: -90 });
    s += D.rect(x + w * 0.34, ry + roomH * 0.66, w * 0.24, roomH * 0.12, t, { sw: 0.35 });
    s += D.rect(x + w * 0.68, ry + roomH * 0.66, w * 0.24, roomH * 0.12, t, { sw: 0.35 });
    s += `<line x1="${x + w * 0.63}" y1="${ry}" x2="${x + w * 0.63}" y2="${ry + roomH * 0.22}" stroke="${t.ink}" stroke-width="0.3"/><circle cx="${x + w * 0.63}" cy="${ry + roomH * 0.25}" r="1.6" fill="${CYAN}"/>`;
    s += D.label(x + w * 0.63, ry + roomH * 0.9, `UNIT ${['A', 'B', 'C'][i]}`, t, 3, {
      font: 'Oswald',
    });
  }
  // Plumbing void (hatched) running behind the bathroom cores.
  s += `<rect x="${x - 6}" y="${y}" width="5" height="${roomH * 3}" fill="url(#mvh)" stroke="${t.ink}" stroke-width="0.3"/>`;
  s += D.label(x - 3.5, y + roomH * 1.5, 'PLUMBING VOID', t, 2, { rotate: -90 });
  return s;
}

function neonSign(cx, cy, scale = 1) {
  const glow = 'filter="url(#glow)"';
  return `<g transform="translate(${cx} ${cy}) scale(${scale})">
    <rect x="-40" y="-20" width="80" height="44" rx="4" fill="#120818" stroke="#3A1E4A" stroke-width="1"/>
    <g ${glow}>
      <text x="0" y="-6" font-family="Oswald" font-weight="700" font-size="11" fill="none" stroke="#FF4FD8" stroke-width="0.8" text-anchor="middle" letter-spacing="0.6">SEEDLESS</text>
      <text x="0" y="7" font-family="Oswald" font-weight="700" font-size="11" fill="none" stroke="#FF4FD8" stroke-width="0.8" text-anchor="middle" letter-spacing="0.6">GRAPES</text>
      <text x="0" y="17" font-family="Oswald" font-weight="500" font-size="5.2" fill="none" stroke="${CYAN}" stroke-width="0.5" text-anchor="middle" letter-spacing="1.2">M O T E L</text>
    </g>
    <g ${glow} fill="none" stroke="#B26BFF" stroke-width="0.7">${[
      [-32, -14],
      [-28, -10],
      [-36, -10],
      [-32, -6],
      [-24, -6],
      [-28, -2],
    ]
      .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.4"/>`)
      .join('')}</g>
    <g transform="translate(0 30)" ${glow}><rect x="-17" y="-4" width="34" height="8" rx="1.5" fill="none" stroke="#FF3B3B" stroke-width="0.6"/>
      <text x="0" y="1.6" font-family="Share Tech Mono" font-size="4.4" fill="none" stroke="#FF3B3B" stroke-width="0.35" text-anchor="middle" letter-spacing="0.6">VACANCY</text></g>
  </g>`;
}

const glowDef = `<filter id="glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1.1" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;

function mobileDollhouseSvg() {
  const t = D.BLUEPRINT;
  const W = 108;
  const H = 192;
  let s = blueprintGrid(W, H);
  s += `<defs>${D.hatch('mvh', t, 1)}${glowDef}</defs>`;
  s += mobileRooms(t, 22, 52, 74, 38);
  s += neonSign(54, 26, 0.55);
  s += `<text x="54" y="180" font-family="Share Tech Mono" font-size="2.6" fill="${CYAN}" text-anchor="middle" letter-spacing="0.3">CUTAWAY // STANDARD BLOCK // REV. 0408</text>`;
  s += ring(84, 172, 7, 0.14);
  return { W, H, s };
}

function mobileNeonSvg() {
  const t = D.BLUEPRINT;
  const W = 108;
  const H = 192;
  let s = `<rect width="${W}" height="${H}" fill="#07050C"/>`;
  s += `<defs>${glowDef}${D.hatch('mvh', t, 1)}<radialGradient id="halo"><stop offset="0" stop-color="#FF4FD8" stop-opacity="0.22"/><stop offset="1" stop-color="#FF4FD8" stop-opacity="0"/></radialGradient></defs>`;
  s += `<circle cx="54" cy="70" r="70" fill="url(#halo)"/>`;
  s += `<g opacity="0.22">${mobileRooms(t, 22, 110, 74, 21)}</g>`;
  s += `<line x1="54" y1="96" x2="54" y2="112" stroke="#3A1E4A" stroke-width="2"/>`;
  s += neonSign(54, 68, 1.1);
  s += `<text x="54" y="186" font-family="Share Tech Mono" font-size="2.4" fill="#FF4FD8" fill-opacity="0.6" text-anchor="middle" letter-spacing="0.4">ROOMS BY THE HOUR · BY THE DAY · BY THE CYCLE</text>`;
  return { W, H, s };
}

function wallpaperJob(file, px, py, svgDef) {
  const { W, H, s } = svgDef;
  const html = doc(
    file,
    `html,body{margin:0;background:${NAVY}} svg{display:block}`,
    `<svg width="${px}" height="${py}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">${s}${svgWatermark(W, H)}</svg>`
  );
  return { kind: 'png', html, width: px, height: py, file };
}

/* ------------------------------------------------------- printable amenities */

function doorHangerHtml() {
  const hanger = (x, front) => `
    <svg style="position:absolute;left:${x}mm;top:14mm;width:90mm;height:250mm" viewBox="0 0 90 250">
      <path d="M8,1 H82 A7,7 0 0 1 89,8 V243 A6,6 0 0 1 83,249 H7 A6,6 0 0 1 1,243 V8 A7,7 0 0 1 8,1Z" fill="${front ? '#0A192F' : VELLUM}" stroke="${INK}" stroke-width="0.25" stroke-dasharray="1.2 0.9"/>
      <circle cx="45" cy="34" r="17" fill="#fff" stroke="${INK}" stroke-width="0.25" stroke-dasharray="1.2 0.9"/>
      <path d="M45,51 V60" stroke="${INK}" stroke-width="0.25" stroke-dasharray="1.2 0.9"/>
      ${
        front
          ? `<g font-family="Oswald" font-weight="700" fill="#FF4FD8" text-anchor="middle">
          <text x="45" y="98" font-size="13" letter-spacing="0.5">DO NOT</text><text x="45" y="116" font-size="13" letter-spacing="0.5">DISTURB</text></g>
          <text x="45" y="132" font-family="Share Tech Mono" font-size="3.4" fill="${CYAN}" text-anchor="middle">GUEST IS RESTING</text>
          <text x="45" y="140" font-family="Share Tech Mono" font-size="3" fill="${CYAN}" text-anchor="middle">UNTIL THE NEXT RESET</text>
          <g transform="translate(45 190)">${neonSignMini()}</g>
          <text x="45" y="238" font-family="Share Tech Mono" font-size="2.4" fill="#9FC9E0" text-anchor="middle">A BEARDEN PROPERTY</text>`
          : `<g font-family="Oswald" font-weight="700" fill="${INK}" text-anchor="middle">
          <text x="45" y="98" font-size="12" letter-spacing="0.5">PLEASE</text><text x="45" y="114" font-size="12" letter-spacing="0.5">SERVICE</text><text x="45" y="130" font-size="12" letter-spacing="0.5">ROOM</text></g>
          <g font-family="Share Tech Mono" font-size="3" fill="${INK}" text-anchor="middle">
          <text x="45" y="150">HOUSEKEEPING WILL ATTEND</text><text x="45" y="156">BETWEEN 10:00 AND 10:05</text>
          <text x="45" y="170">☐ FRESH TOWELS</text><text x="45" y="177">☐ FRESH LINEN</text><text x="45" y="184">☐ DO NOT TOUCH THE MATTRESS</text></g>
          <text x="45" y="238" font-family="Share Tech Mono" font-size="2.4" fill="${INK}" text-anchor="middle">SEEDLESS GRAPES MOTEL // ALL 26 ESTATES</text>`
      }
    </svg>`;
  return doc(
    'DO NOT DISTURB',
    '',
    `<section class="page">
      <div style="position:absolute;left:10mm;top:6mm;font-size:2.4mm;letter-spacing:0.08em">PRINT-AND-CUT // CUT ON DASHED LINES // FOLD-FREE: GLUE FRONT TO BACK</div>
      ${hanger(12, true)}${hanger(108, false)}
      <div style="position:absolute;left:10mm;bottom:8mm;font-size:2.2mm;letter-spacing:0.08em">LEFT: FRONT · RIGHT: BACK</div>
    </section>`
  );
}

function neonSignMini() {
  return `<g font-family="Oswald" font-weight="700" fill="none" text-anchor="middle">
    <text y="-4" font-size="9" stroke="#FF4FD8" stroke-width="0.5" letter-spacing="0.4">SEEDLESS</text>
    <text y="6" font-size="9" stroke="#FF4FD8" stroke-width="0.5" letter-spacing="0.4">GRAPES</text>
    <text y="13" font-size="4" stroke="${CYAN}" stroke-width="0.3" letter-spacing="1">M O T E L</text></g>`;
}

function notepadHtml() {
  const sheet = (x) => {
    let lines = '';
    for (let i = 0; i < 22; i++)
      lines += `<div style="height:7.5mm;border-bottom:0.2mm solid #B9C7CF"></div>`;
    return `<div style="position:absolute;left:${x}mm;top:12mm;width:90mm;height:273mm;border:0.25mm dashed ${INK};background:#FBF9F4;padding:8mm 7mm">
      <div style="text-align:center;font-family:'Oswald';font-weight:700;font-size:7mm;letter-spacing:0.08em;color:${NAVY}">SEEDLESS GRAPES</div>
      <div style="text-align:center;font-size:2.6mm;letter-spacing:0.5em;color:${NAVY};margin-top:0.5mm">M O T E L</div>
      <div style="text-align:center;font-size:2.2mm;letter-spacing:0.08em;margin-top:2mm;border-top:0.3mm solid ${NAVY};border-bottom:0.3mm solid ${NAVY};padding:1mm 0">COMPLIMENTARY STATIONERY // ROOM ____ // ESTATE ____</div>
      <div style="margin-top:4mm">${lines}</div>
      <div style="position:absolute;left:7mm;right:7mm;bottom:7mm;text-align:center;font-size:2mm;letter-spacing:0.06em;line-height:1.5">
        ROOMS BY THE HOUR · BY THE DAY · BY THE CYCLE<br>A BEARDEN PROPERTY · PLEASE LEAVE THIS PAD FOR THE NEXT GUEST</div>
    </div>`;
  };
  return doc(
    'NOTEPAD',
    '',
    `<section class="page">${sheet(10)}${sheet(110)}
      <div style="position:absolute;left:10mm;top:4mm;font-size:2.4mm;letter-spacing:0.08em">PRINT, CUT ON DASHED LINES, STACK AND STAPLE AT THE TOP</div></section>`
  );
}

/* --------------------------------------------------------------- text files */

const BEARDEN_MEMO = `SEEDLESS GRAPES MOTEL GROUP — INTERNAL
MEMORANDUM // NOT FOR GUEST AREAS

FROM:    Felicity Bearden, Proprietor (Deeds)
TO:      Frankie Bearden, Proprietor (Operations)
RE:      Quarterly room inventory, all 26 estates
STATUS:  Read, then shred. Shredder is in the office, under the desk.

Frankie,

Inventory below, as discussed over the last three pints. I would rather we
had discussed it sober. Please action in order and do not improvise.

ESTATE A  ALTRUISTICALLY   Nightstand drawers in all units are sticking. The
                           false bottoms were not fitted to tolerance. Do not
                           let guests "fix" them.
ESTATE B  BENEVOLENTLY     King mattresses are still resting on cinder blocks.
                           Serial tags on the televisions do not match the
                           purchase ledger. Leave both alone.
ESTATE C  COURAGEOUSLY     Suite reserved for the Mayor's nephew, again. Stop
                           housekeeping stacking the glasses into pyramids.
ESTATE D  DETERMINEDLY     Room 4 in Determinedly continues to experience
                           mattress sagging due to guests hiding foreign
                           coinage; do not adjust until our audit concludes.
                           The Wi-Fi router in that block is an empty shell.
                           It has always been an empty shell.
ESTATE E  EMPATHETICALLY   Fee meters on the pillows have jammed. Refund
                           nobody.
ESTATE F  FAITHFULLY       No issues to report. Do not send maintenance.
ESTATE G  GRACIOUSLY       Plastic wrap back on every mattress. Skate marks
                           on the floor wax. Bleach order doubled.
ESTATE H  HONOURABLY       Vendor desk toys are piling up. Bin them, but not
                           in the disc-golf baskets. The baskets are listening.
ESTATE I  INSPIRINGLY      Stock ticker on the televisions has been showing
                           numbers that are not ours. Find out whose.
ESTATE J  JUSTIFIABLY      Council enforcers searched the log furniture. They
                           found splinters. Bill them for the splinters.
ESTATE K  KINDHEARTEDLY    Member-gate on the beds is rejecting members.
ESTATE L  LUMINOUSLY       Drywall in two units has given up. Pendant lights
                           are on bare wire. Tell the guests it is a style.
ESTATE M  MAGNANIMOUSLY    Assets moved offshore as agreed. The pole stays.
ESTATE N  NOSTALGICALLY    The mirror is cracked. Not by us. Find out by whom.
ESTATE O  OPENHEARTEDLY    The fire exit poster is peeling at one corner. Glue.
ESTATE P  PERSEVERINGLY    Bathroom timer reduced to 90 seconds. Complaints
                           reduced to zero, mostly because the doors seal.
ESTATE Q  QUINTESSENTIALLY Soot on the ceilings again. Ban poi. Ban kerosene.
ESTATE R  RIGHTEOUSLY      Mini-fridge token locks are being picked with
                           hairpins. Change to bigger tokens.
ESTATE S  SELFLESSLY       Campaign buckets full. Do not count them on site.
ESTATE T  TRUTHFULLY       Ledger shows 140 guests in an empty corridor.
                           Excellent occupancy. Keep it that way.
ESTATE U  UNSELFISHLY      Intake questionnaire extended to 14 pages. Guests
                           now leave before check-in. Efficient.
ESTATE V  VIRTUOUSLY       Room rate display is ticking up two halfpennies
                           every fifteen minutes. As designed.
ESTATE W  WHOLEHEARTEDLY   Bunk slides drain into the canal. Do not store
                           anything at the bottom of a slide.
ESTATE X  XENODOCHIALLY    The Kin-Ball is still wedged in the doorway.
ESTATE Y  YEARNINGLY       Yankee's crew took the CRT casings. Let them.
ESTATE Z  ZEALOUSLY        Radiators are hissing sludge. Room is closed.

Reminder: the plumbing cores are not to be opened by contractors. Any
contractor. Any reason. If one asks why a wall is thicker than the drawing,
the answer is "insulation".

You know which room. I know which motel. That is the arrangement and it is
a good arrangement. Do not write either down.

— F.B.

cc: nobody
`;

const AVERY_README = `>> README // AVERY_H // TERMINAL DECRYPT 0408
>> RELAY 104.9 // PACKET: SEEDLESS_GRAPES_MOTEL_BLUEPRINTS

You're holding the municipal drawings for the Seedless Grapes standard
block. Same block in all 26 estates. Same rooms, same beds, same bitter
resin on the walls. MLTK says nothing about these buildings ever changes.
Good. That means anything that doesn't add up is the same in every one.

WHAT I FOUND

  1. Sheet 04, the dollhouse cutaway. Measure the party walls between the
     bays. They're all the same thickness except one.

  2. The plumbing core between Rooms 4 and 5 is drawn as a single wall.
     The services schedule puts two bathroom stacks back to back there.
     Two stacks plus the wall don't fit in the width on the drawing.
     There's a 45cm dead space in there that isn't on any MLTK record.

  3. 45cm is wide enough for a person to stand sideways. It's also wide
     enough for a lot of banknotes.

  4. Felicity's memo (other file in this folder) tells Frankie the walls
     are "insulation". Insulation doesn't need a lock.

WHAT TO DO WITH IT

  - Print the sheets. Mark the dead space in red on your copy.
  - Cross-reference against the matrix on page 4 of UNCUT_PUZZLE.pdf.
  - Listen to 104.9. The coordinates come over the air.

Don't go knocking on walls in person. They hear knocking.

>> END OF LINE_
`;

/* -------------------------------------------------------------- build ZIP */

async function build(outZip) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sg-motel-'));
  const root = path.join(tmp, ROOT);
  Object.values(DIRS).forEach((d) => fs.mkdirSync(path.join(root, d), { recursive: true }));
  const P = (dir, name) => path.join(root, DIRS[dir], name);

  // Sheets: render the combined doc once per sheet so each PDF is one page.
  const sheetParts = sheetsHtml().split('<!--split-->');
  const head = sheetParts[0].slice(0, sheetParts[0].indexOf('<section'));
  const sections = sheetParts.map((p) =>
    p.slice(p.indexOf('<section'), p.lastIndexOf('</section>') + 10)
  );
  const sheetNames = [
    'SG_MOTEL_SHEET_01_GROUND_FLOOR.pdf',
    'SG_MOTEL_SHEET_02_FIRST_FLOOR.pdf',
    'SG_MOTEL_SHEET_03_STANDARD_ROOM_ELEVATION.pdf',
    'SG_MOTEL_SHEET_04_THE_5x2_DOLLHOUSE_CUTAWAY.pdf',
  ];
  const jobs = sections.map((sec, i) => ({
    kind: 'pdf',
    html: `${head}${sec}</body></html>`,
    out: P('sheets', sheetNames[i]),
  }));
  const walls = [
    wallpaperJob('WALLPAPER_4K_DESKTOP_BLUEPRINT_CAD.png', 3840, 2160, desktopSvg(false)),
    wallpaperJob('WALLPAPER_4K_DESKTOP_RABBIT_VANDALIZED.png', 3840, 2160, desktopSvg(true)),
    wallpaperJob('WALLPAPER_ULTRAWIDE_3440x1440_SCHEMATIC.png', 3440, 1440, ultrawideSvg()),
    wallpaperJob(
      'WALLPAPER_MOBILE_PORTRAIT_DOLLHOUSE_1080x1920.png',
      1080,
      1920,
      mobileDollhouseSvg()
    ),
    wallpaperJob('WALLPAPER_MOBILE_PORTRAIT_NEON_SIGN_1080x1920.png', 1080, 1920, mobileNeonSvg()),
  ].map((j) => ({ ...j, out: P('walls', j.file) }));
  jobs.push(...walls);
  jobs.push({
    kind: 'pdf',
    html: doorHangerHtml(),
    out: P('print', 'SG_MOTEL_DO_NOT_DISTURB_DOOR_HANGER.pdf'),
  });
  jobs.push({
    kind: 'pdf',
    html: notepadHtml(),
    out: P('print', 'SG_MOTEL_COMPLIMENTARY_NOTEPAD_STATIONERY.pdf'),
  });
  await render(jobs);

  fs.writeFileSync(
    P('leaks', 'BEARDEN_MANAGEMENT_INVENTORY_TRANSCRIPT.txt'),
    (TXT_WATERMARK + BEARDEN_MEMO).replace(/\n/g, '\r\n')
  );
  fs.writeFileSync(
    P('leaks', 'README_AVERY_TERMINAL_DECRYPT.txt'),
    (TXT_WATERMARK + AVERY_README).replace(/\n/g, '\r\n')
  );

  // Fixed timestamps keep the archive listing stable between builds.
  execFileSync('find', [root, '-exec', 'touch', '-d', '2026-04-08 04:08:00', '{}', '+']);
  if (fs.existsSync(outZip)) fs.unlinkSync(outZip);
  execFileSync('zip', ['-X', '-r', '-9', '-q', outZip, ROOT], { cwd: tmp });
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`  built ${outZip}`);
}

module.exports = { build, ROOT, DIRS, DOLLHOUSE_VILLAGES, BEARDEN_MEMO, AVERY_README };
