/**
 * VIRTUE_VILLAGE_LAYOUTS.pdf — 32-page A4 atlas.
 *   1 cover · 2 doctrine + Mini Rail map · 3–28 villages A–Z
 *   29 parking lot · 30 The Discard / The God Dammit · 31 motel cross-section
 *   32 escapement vector composite
 * Source: Drive "Design Brief: Virtue Village Layouts" and "The VV Layouts"
 * slides (site plans traced into villages.json).
 */
const {
  villages,
  ZONES,
  INK,
  RED,
  VELLUM,
  esc,
  doc,
  coffeeRing,
  stamp,
  bounds,
  sitePlanShapes,
  HATCH_DEF,
  northArrow,
  polar,
} = require('./common');
const D = require('./drawings');

const DOC_CODE = 'MLTK-MPD // BZC-TET-A–Z';
const DLD_LETTERS = ['C', 'I', 'R', 'Y']; // atlas pages 5, 11, 20, 27
const CRIMSON = '#C1121F';
const CERULEAN = '#1D6FD1';

const css = `
  .top { position:absolute; left:10mm; right:10mm; top:9mm; height:28mm; border-bottom:0.7mm solid ${INK}; }
  .letter { position:absolute; left:0; top:0; width:24mm; height:24mm; background:${INK}; color:${VELLUM}; font-family:'Oswald'; font-weight:700; font-size:19mm; line-height:24mm; text-align:center; }
  .vname { position:absolute; left:28mm; top:0.5mm; font-family:'Oswald'; font-weight:700; font-size:7.4mm; letter-spacing:0.05em; text-transform:uppercase; line-height:1.05; }
  .vsub { position:absolute; left:28mm; top:11.5mm; font-size:2.8mm; letter-spacing:0.06em; line-height:1.55; }
  .sheet { position:absolute; right:0; top:0.5mm; text-align:right; font-size:2.4mm; letter-spacing:0.08em; line-height:1.5; }
  .frame { position:absolute; left:10mm; top:42mm; width:190mm; height:150mm; }
  .data { position:absolute; left:10mm; top:198mm; width:100mm; }
  .data h3, .notes h3 { font-family:'Oswald'; font-weight:700; font-size:3.2mm; letter-spacing:0.08em; margin:0 0 1.5mm; text-transform:uppercase; }
  .data table { width:100%; border-collapse:collapse; font-size:2.5mm; }
  .data td { border-top:0.25mm solid ${INK}; padding:1.3mm 1mm; vertical-align:top; line-height:1.35; }
  .data td.k { width:27mm; font-weight:bold; letter-spacing:0.06em; }
  .data tr:last-child td { border-bottom:0.25mm solid ${INK}; }
  .notes { position:absolute; left:116mm; top:198mm; width:84mm; }
  .notes p { font-family:'Libre Baskerville'; font-style:italic; font-size:2.7mm; line-height:1.5; margin:0 0 2mm; }
  .foot { position:absolute; left:10mm; right:10mm; bottom:6mm; font-size:2.1mm; letter-spacing:0.1em; display:flex; justify-content:space-between; border-top:0.25mm solid ${INK}; padding-top:1mm; }
  .handnote { position:absolute; font-family:'Caveat'; font-weight:700; color:${RED}; line-height:1.02; }
  .doctrine p { font-family:'Libre Baskerville'; font-size:3mm; line-height:1.6; margin:0 0 3mm; text-align:justify; }
  .term-box { background:#0B0F0B; color:#33FF66; font-family:'VT323'; font-size:5mm; line-height:1.2; padding:4mm 5mm; border-left:1.5mm solid ${RED}; }
`;

const pad = (num) => String(num).padStart(2, '0');
const foot = (num, title) =>
  `<div class="foot"><span>${DOC_CODE}</span><span>${esc(title)}</span><span>SHEET ${pad(num)} / 32</span></div>`;

/* ------------------------------------------------------------ Mini Rail map */

/** Figure-of-eight Mini Rail loop. Crimson (A–M) north, Cerulean (N–Z) south, F at the crossing. */
function stationPositions(cx, cy, r) {
  const pos = {};
  pos.F = [cx, cy];
  const crimson = 'ABCDEGHIJKLM'.split('');
  crimson.forEach((c, i) => {
    pos[c] = polar(cx, cy - r, r, 180 + ((i + 1) * 360) / 13);
  });
  'NOPQRSTUVWXYZ'.split('').forEach((c, i) => {
    pos[c] = polar(cx, cy + r, r, ((i + 1) * 360) / 14);
  });
  return pos;
}

function railMap(cx, cy, r, opts = {}) {
  const { labelColor = INK, bg = VELLUM, labels = true, size = 2.4 } = opts;
  const pos = stationPositions(cx, cy, r);
  let s = `<circle cx="${cx}" cy="${cy - r}" r="${r}" fill="none" stroke="${CRIMSON}" stroke-width="${r / 22}"/>`;
  s += `<circle cx="${cx}" cy="${cy + r}" r="${r}" fill="none" stroke="${CERULEAN}" stroke-width="${r / 22}"/>`;
  villages.forEach((v) => {
    const [x, y] = pos[v.letter];
    const hub = v.letter === 'F';
    s += `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${hub ? r / 9 : r / 16}" fill="${bg}" stroke="${labelColor}" stroke-width="${r / 60}"/>`;
    if (labels) {
      const out =
        v.letter === 'F'
          ? [x + r / 6, y]
          : (() => {
              const c = v.line === 'Crimson' ? [cx, cy - r] : [cx, cy + r];
              const dx = x - c[0];
              const dy = y - c[1];
              const k = (r + size * 2.6) / r;
              return [c[0] + dx * k, c[1] + dy * k];
            })();
      const anchor =
        v.letter === 'F' ? 'start' : out[0] < cx - 1 ? 'end' : out[0] > cx + 1 ? 'start' : 'middle';
      s += `<text x="${out[0].toFixed(2)}" y="${out[1].toFixed(2)}" font-family="Share Tech Mono" font-size="${size}" fill="${labelColor}" text-anchor="${anchor}" dominant-baseline="middle">${v.letter} · ${esc(v.station.toUpperCase())}</text>`;
    }
  });
  return s;
}

/* ------------------------------------------------------------------- pages */

function cover() {
  const wire = railMap(105, 150, 52, { labelColor: '#00E5FF', bg: '#0B0F14', size: 2.3 });
  let grid = '';
  for (let x = 0; x <= 210; x += 10)
    grid += `<line x1="${x}" y1="0" x2="${x}" y2="297" stroke="#00E5FF" stroke-opacity="0.08" stroke-width="0.2"/>`;
  for (let y = 0; y <= 297; y += 10)
    grid += `<line x1="0" y1="${y}" x2="210" y2="${y}" stroke="#00E5FF" stroke-opacity="0.08" stroke-width="0.2"/>`;
  return `<section class="page" style="background:#0B0F14;color:#E8F7FF">
    <svg style="position:absolute;left:0;top:0;width:210mm;height:297mm" viewBox="0 0 210 297">${grid}${wire}
      <line x1="105" y1="40" x2="105" y2="262" stroke="#00E5FF" stroke-width="0.3" stroke-dasharray="3 2"/>
      <text x="108" y="44" font-family="Share Tech Mono" font-size="2.2" fill="#00E5FF">CENTRAL TRANSIT SPINE</text></svg>
    <div style="position:absolute;left:14mm;top:14mm;right:14mm;">
      <div class="osw" style="font-size:4mm;color:#00E5FF;font-weight:500">MLTK Municipal Planning Division //</div>
      <div class="osw" style="font-size:11mm;font-weight:700;line-height:1.02;margin-top:1mm">Buffer Zone Codex:<br>Sector Tetromino (A–Z)</div>
    </div>
    <div style="position:absolute;left:14mm;bottom:14mm;font-size:2.6mm;letter-spacing:0.1em;line-height:1.6;color:#9FC9E0">
      CARTRIDGE ESTATE SITE PLANS // 26 SETTLEMENTS // SCALE 1:2500<br>
      CLR-SEC LEVEL 4 // MUNICIPAL INTELLIGENCE ARCHIVE // NOT FOR CIRCULATION
    </div>
    ${stamp('Breached //<br>Re-routed via Team Rabbit Relay 104.9', 100, 232, -11, 5.4)}
  </section>`;
}

function doctrine() {
  const legend = Object.entries(ZONES)
    .map(
      ([, z]) =>
        `<div style="display:flex;align-items:center;margin-bottom:1.6mm"><span style="display:inline-block;width:8mm;height:4.5mm;background:${z.fill};border:0.25mm solid ${INK};margin-right:2.5mm"></span><b style="width:14mm">${z.piece}-PIECE</b>${z.label}</div>`
    )
    .join('');
  return `<section class="page">
    <div class="top"><div class="vname" style="left:0">The Cartridge Estate Doctrine</div>
      <div class="vsub" style="left:0">MUNICIPAL ZONING WHITE PAPER // ISSUED BY ORDER OF M · L · T · K</div>
      <div class="sheet">${DOC_CODE}<br>SHEET 02 / 32</div></div>
    <div class="doctrine" style="position:absolute;left:10mm;top:44mm;width:92mm;">
      <p>Between the analogue disorder of the Town of There and the perfected efficiency of the City of Everywhere
      lie twenty-six settlements of exemplary conduct. Each is a Cartridge Estate: a standardised civic slab laid
      to a fixed pattern, so that no citizen need ever feel lost, and no citizen need ever be unaccounted for.</p>
      <p>Every estate is zoned within one square kilometre and assembled from seven functional pieces. The pieces
      may be rotated to suit the terrain, in increments of forty-five degrees, but never altered. A village that
      deviates from its plan is not a village; it is a planning error, and planning errors are corrected.</p>
      <p>Each estate observes the twenty-four-hour cycle. At the close of the cycle, conditions are restored to
      their approved state. Citizens are reminded that the reset is a courtesy and not a matter for discussion.</p>
      <p>The estates are joined by the Mini Rail, a single figure-of-eight loop. The Crimson Line serves the
      thirteen northern and western settlements; the Cerulean Line serves the thirteen southern and eastern
      settlements. The lines meet once, at Gala, in the Village of Faithfully. There is no other crossing.</p>
    </div>
    <svg style="position:absolute;left:104mm;top:42mm;width:96mm;height:156mm" viewBox="0 0 96 156">
      ${railMap(48, 78, 30, { size: 1.9 })}
      <text x="48" y="153" font-family="Oswald" font-size="2.8" text-anchor="middle" letter-spacing="0.2">FIG. 1 — MINI RAIL FIGURE-OF-EIGHT</text>
    </svg>
    <div style="position:absolute;left:10mm;top:206mm;width:190mm;border:0.4mm solid ${INK};padding:4mm 5mm;font-size:2.7mm;">
      <div class="osw" style="font-weight:700;font-size:3.4mm;margin-bottom:2.5mm">Functional zone key</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;column-gap:8mm">${legend}</div>
    </div>
    <div class="handnote" style="left:118mm;top:258mm;width:80mm;font-size:5mm;transform:rotate(-3deg)">"Not altered." Funny — Faithfully's
      got a signal box under the tree that isn't on any plan. — J.</div>
    ${foot(2, 'DOCTRINE')}
  </section>`;
}

function villagePage(v, idx) {
  const num = idx + 3;
  const b = bounds(v.shapes);
  const W = 190;
  const H = 150;
  const unit = Math.min(158 / b.maxX, 112 / b.maxY, 17);
  const ox = (W - b.maxX * unit) / 2;
  const oy = (H - b.maxY * unit) / 2 + 2;
  let grid = '';
  for (let x = 0; x <= W; x += 5)
    grid += `<line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="#B9C7CF" stroke-width="${x % 25 === 0 ? 0.25 : 0.12}"/>`;
  for (let y = 0; y <= H; y += 5)
    grid += `<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="#B9C7CF" stroke-width="${y % 25 === 0 ? 0.25 : 0.12}"/>`;
  const centroid = (zone) => {
    const s = v.shapes.find((x) => x.zone === zone);
    return [
      ox + (s.pts.reduce((a, p) => a + p[0], 0) / s.pts.length) * unit,
      oy + (s.pts.reduce((a, p) => a + p[1], 0) / s.pts.length) * unit,
    ];
  };
  const [mx, my] = centroid('B');
  const dld = DLD_LETTERS.includes(v.letter)
    ? (() => {
        const [gx, gy] = centroid('G');
        return `<text x="${(gx + 1.5).toFixed(2)}" y="${(gy + 2).toFixed(2)}" font-family="Share Tech Mono" font-size="1.35" fill="#00A050" transform="rotate(-12 ${gx} ${gy})" letter-spacing="0.3">D.L.D.</text>`;
      })()
    : '';
  // Scale bar: 1 cell = 100 m on the ground.
  const scale = `<g transform="translate(6 ${H - 8})">
    ${[0, 1, 2].map((i) => `<rect x="${i * unit}" y="0" width="${unit}" height="1.6" fill="${i % 2 ? VELLUM : INK}" stroke="${INK}" stroke-width="0.2"/>`).join('')}
    <text x="0" y="4.6" font-family="Share Tech Mono" font-size="1.9">0</text>
    <text x="${3 * unit}" y="4.6" font-family="Share Tech Mono" font-size="1.9" text-anchor="end">300 M</text>
    <text x="0" y="-1.6" font-family="Share Tech Mono" font-size="1.9">SCALE 1:2500 (AT A1) // 1 CELL = 100 M</text></g>`;
  const circleNote = `<ellipse cx="${mx.toFixed(2)}" cy="${my.toFixed(2)}" rx="${(unit * 1.25).toFixed(2)}" ry="${(unit * 0.85).toFixed(2)}" fill="none" stroke="${RED}" stroke-width="0.6" transform="rotate(-8 ${mx} ${my})"/>`;
  const plan = `<svg class="frame" viewBox="0 0 ${W} ${H}">
    <defs>${HATCH_DEF('hatch', INK, 2)}</defs>
    <rect width="${W}" height="${H}" fill="#F8F6F0"/>${grid}
    <rect x="${ox - unit * 0.4}" y="${oy - unit * 0.4}" width="${b.maxX * unit + unit * 0.8}" height="${b.maxY * unit + unit * 0.8}" fill="none" stroke="${INK}" stroke-width="0.3" stroke-dasharray="3 1 0.6 1"/>
    <g transform="translate(${ox} ${oy})">${sitePlanShapes(v, unit, { labels: true })}</g>
    ${dld}
    ${circleNote}
    ${northArrow(W - 13, 15, 7, v.rotation)}
    <text x="${W - 13}" y="31" font-family="Share Tech Mono" font-size="2" text-anchor="middle">ROT ${String(v.rotation).padStart(3, '0')}°</text>
    ${scale}
    <rect width="${W}" height="${H}" fill="none" stroke="${INK}" stroke-width="0.6"/>
    <text x="4" y="5.5" font-family="Oswald" font-size="2.6" letter-spacing="0.2">SITE PLAN // ${esc(v.name.toUpperCase())} // ${v.piece.toUpperCase()} MACRO FOOTPRINT</text>
  </svg>`;
  // Hand note beside the motel circle; keep it inside the frame.
  const noteLeft = Math.min(Math.max(10 + mx + unit * 1.3, 14), 150);
  const noteTop = Math.min(Math.max(42 + my - unit * 1.4, 46), 176);
  const firstProp = v.anomaly.split(';')[0];
  return `<section class="page">
    <div class="top"><div class="letter">${v.letter}</div>
      <div class="vname">Village of ${esc(v.name)}</div>
      <div class="vsub">STATION: (C) ${esc(v.station.toUpperCase())}${v.stationNote ? ` — ${esc(v.stationNote.toUpperCase())}` : ''}<br>
      LINE: ${v.line === 'Interchange' ? 'CRIMSON &amp; CERULEAN INTERCHANGE' : `${v.line.toUpperCase()} LINE`} // MACRO ROTATION: ${String(v.rotation).padStart(3, '0')}° // ${esc(v.piece.toUpperCase())}</div>
      <div class="sheet">${DOC_CODE}<br>SHEET ${pad(num)} / 32</div></div>
    ${plan}
    <div class="handnote" style="left:${noteLeft.toFixed(1)}mm;top:${noteTop.toFixed(1)}mm;width:46mm;font-size:4.1mm;transform:rotate(-4deg)">Seedless Grapes — ${esc(firstProp.toLowerCase())}</div>
    <div class="data"><h3>Municipal data</h3><table>
      <tr><td class="k">CIVIC VIRTUE</td><td>${esc(v.virtue)}</td></tr>
      <tr><td class="k">CLASSIFIED VICE</td><td>${esc(v.viceDetail)}</td></tr>
      <tr><td class="k">LANDMARK HALL</td><td>${esc(v.hall)}</td></tr>
      <tr><td class="k">SANCTIONED SPORT</td><td>${esc(v.sport)}</td></tr>
      <tr><td class="k">PRESIDING MAYOR</td><td>${esc(v.mayor)}</td></tr>
    </table></div>
    <div class="notes"><h3>Site plan notes</h3><p>${esc(v.site)}.</p>
      <div class="handnote" style="position:relative;font-size:4.3mm;transform:rotate(-1.5deg);margin-top:2mm">${esc(v.note)}</div></div>
    ${foot(num, `VILLAGE ${v.letter} // ${v.name.toUpperCase()}`)}
  </section>`;
}

function invariantPage(num, sheet, title, sub, svg, extra = '') {
  return `<section class="page">
    <div class="top"><div class="vname" style="left:0">${title}</div>
      <div class="vsub" style="left:0">${sub}</div>
      <div class="sheet">${DOC_CODE}<br>SHEET ${pad(num)} / 32 // ${sheet}</div></div>
    ${svg}${extra}
    ${foot(num, `INVARIANT MODULE ${sheet}`)}
  </section>`;
}

function parkingPage() {
  const svg = `<svg style="position:absolute;left:10mm;top:46mm;width:190mm;height:150mm" viewBox="0 0 190 150">${D.parkingLot(190, 140, D.LIGHT)}</svg>`;
  const notes = `<div class="notes" style="left:10mm;top:204mm;width:120mm"><h3>Module specification</h3>
    <p>The Safety Zone is laid identically in every estate, between the diner and the club. Ten golf-cart stalls,
    each with its own charging post. Three bays for reinforced wheelbarrows, for citizens who have celebrated
    responsibly but walked irresponsibly. Traffic flows one way only.</p></div>
    <div class="handnote" style="left:138mm;top:212mm;width:60mm;font-size:5mm;transform:rotate(-4deg)">Stall 07's charger is dead every night. Nobody fixes it. Nobody parks there. Ask why. — M.</div>`;
  return invariantPage(
    29,
    '27A',
    'The Standardised Parking Lot',
    '"THE SAFETY ZONE" // IDENTICAL IN ALL 26 ESTATES',
    svg,
    notes
  );
}

function commercialPage() {
  const svg = `<svg style="position:absolute;left:10mm;top:44mm;width:190mm;height:236mm" viewBox="0 0 190 236">
    <text x="0" y="4" font-family="Oswald" font-weight="700" font-size="4" letter-spacing="0.3">THE DISCARD // DINER</text>
    <g transform="translate(0 9)">${D.discardPlan(190, 100, D.LIGHT)}</g>
    <text x="0" y="128" font-family="Oswald" font-weight="700" font-size="4" letter-spacing="0.3">THE GOD DAMMIT // CLUB &amp; PUB</text>
    <g transform="translate(0 133)">${D.godDammitPlans(190, 88, D.LIGHT)}</g></svg>`;
  return invariantPage(
    30,
    '27B',
    'Commercial Twins',
    'THE DISCARD &amp; THE GOD DAMMIT // FLOORPLANS // IDENTICAL IN ALL 26 ESTATES',
    svg
  );
}

function motelPage() {
  const dh = D.dollhouse(150, 110, D.LIGHT, 'atl');
  const svg = `<svg style="position:absolute;left:10mm;top:46mm;width:190mm;height:236mm" viewBox="0 0 190 236">
    <text x="0" y="4" font-family="Oswald" font-weight="700" font-size="4" letter-spacing="0.3">SECTION A–A // 5 BAYS × 2 FLOORS</text>
    <g transform="translate(6 16)">${dh.svg}</g>
    <text x="0" y="146" font-family="Oswald" font-weight="700" font-size="4" letter-spacing="0.3">STANDARD TWIN UNIT // PLAN</text>
    <g transform="translate(6 152)">${D.standardRoom(1.12, D.LIGHT).svg}</g>
    <g transform="translate(100 156)" font-family="Share Tech Mono" font-size="2.6">
      <text y="0">· GROUND-FLOOR CHECK-IN OFFICE AT RETURN WING</text>
      <text y="5">· EXTERNAL OPEN-AIR CONCRETE STAIRCASE</text>
      <text y="10">· TWIN-BED UNIT, PAIRED EN-SUITES</text>
      <text y="15">· BATHROOM PLUMBING CORES ON PARTY WALLS</text>
      <text y="20">· FOOTPRINT: CARTRIDGE SLAB, ANTI-TAMPER RESIN</text></g></svg>`;
  const extra = `<div class="handnote" style="left:112mm;top:240mm;width:86mm;font-size:5mm;transform:rotate(-3deg)">Measure the party walls yourself. One of them is thicker than the plan says. — A.H.</div>`;
  return invariantPage(
    31,
    '27C',
    'Seedless Grapes Motel',
    'MASTER CROSS-SECTION // STANDARD 10-ROOM BLOCK // IDENTICAL IN ALL 26 ESTATES',
    svg,
    extra
  );
}

function escapementPage() {
  const cx = 105;
  const cy = 128;
  const r = 40;
  const pos = stationPositions(cx, cy, r);
  let tiles = '';
  villages.forEach((v) => {
    const [x, y] = pos[v.letter];
    const c = v.letter === 'F' ? [x, y] : v.line === 'Crimson' ? [cx, cy - r] : [cx, cy + r];
    const k = v.letter === 'F' ? 0 : 1.34;
    const tx = c[0] + (x - c[0]) * k;
    const ty = c[1] + (y - c[1]) * k;
    const b = bounds(v.shapes);
    const unit = 9 / Math.max(b.maxX, b.maxY);
    tiles += `<g transform="translate(${tx.toFixed(2)} ${ty.toFixed(2)}) rotate(${v.rotation}) translate(${(-b.maxX * unit) / 2} ${(-b.maxY * unit) / 2})">${sitePlanShapes(v, unit, { hatch: false, stroke: '#333' })}</g>`;
    tiles += `<text x="${tx.toFixed(2)}" y="${(ty + 8.5).toFixed(2)}" font-family="Oswald" font-weight="700" font-size="2.4" text-anchor="middle">${v.letter}</text>`;
  });
  const island = `<path d="M${cx},${cy - 2.6 * r} C${cx + 1.9 * r},${cy - 2.7 * r} ${cx + 2.1 * r},${cy - 0.5 * r} ${cx + 1.4 * r},${cy} C${cx + 2.2 * r},${cy + 0.6 * r} ${cx + 1.9 * r},${cy + 2.8 * r} ${cx},${cy + 2.6 * r} C${cx - 1.9 * r},${cy + 2.7 * r} ${cx - 2.2 * r},${cy + 0.5 * r} ${cx - 1.4 * r},${cy} C${cx - 2.1 * r},${cy - 0.6 * r} ${cx - 1.9 * r},${cy - 2.8 * r} ${cx},${cy - 2.6 * r}Z" fill="#E6EEDC" stroke="${INK}" stroke-width="0.4"/>`;
  const route = `<path d="M${cx - 1.7 * r},${cy - 2.3 * r} C${cx - 0.6 * r},${cy - 1.8 * r} ${cx + 0.5 * r},${cy - 1.2 * r} ${cx},${cy} C${cx - 0.5 * r},${cy + 1.2 * r} ${cx + 0.6 * r},${cy + 1.8 * r} ${cx + 1.7 * r},${cy + 2.3 * r}" fill="none" stroke="${RED}" stroke-width="1" stroke-dasharray="3 1.4"/>
    <circle cx="${cx}" cy="${cy}" r="5" fill="none" stroke="${RED}" stroke-width="0.6"/><circle cx="${cx}" cy="${cy}" r="6.4" fill="none" stroke="${RED}" stroke-width="0.4"/>`;
  return `<section class="page">
    <div class="top"><div class="vname" style="left:0;right:42mm;color:${RED};font-size:6mm">Sub-Level Corridor Matrix:<br>Escapement Vector (Unauthorized)</div>
      <div class="vsub" style="left:0;top:16.5mm">COMPOSITE OF ALL 26 ESTATES AT CANONICAL ROTATION // OVERLAY: TEAM RABBIT</div>
      <div class="sheet">${DOC_CODE}<br>SHEET 32 / 32</div></div>
    <svg style="position:absolute;left:0;top:30mm;width:210mm;height:210mm" viewBox="0 30 210 210">${island}${railMap(cx, cy, r, { labels: false })}${tiles}${route}</svg>
    <div class="handnote" style="left:14mm;top:58mm;width:44mm;font-size:4.6mm;transform:rotate(-6deg)">Turn every slab to its own angle. Look at the gaps, not the buildings.</div>
    <div class="term-box" style="position:absolute;left:10mm;top:240mm;width:190mm;">
      "THEY THINK IT'S JUST BAD ZONING. IT'S NOT. IT'S A CIRCUIT BOARD. WE'RE IN THE TRACES.
      MEET AT FAITHFULLY STATION BEFORE THE 24-HOUR PURGE." — AVERY_H
    </div>
    ${foot(32, 'ANNEX // NOT AN MLTK DOCUMENT')}
  </section>`;
}

function buildHtml() {
  const pages = [cover(), doctrine()];
  villages.forEach((v, i) => pages.push(villagePage(v, i)));
  pages.push(parkingPage(), commercialPage(), motelPage(), escapementPage());
  // A few coffee rings on the vandalised copy.
  pages[7] = pages[7].replace('</section>', `${coffeeRing(150, 240, 40, 12)}</section>`);
  pages[19] = pages[19].replace('</section>', `${coffeeRing(4, 220, 36, -40)}</section>`);
  return doc('VIRTUE_VILLAGE_LAYOUTS', css, pages.join(''));
}

module.exports = { buildHtml, railMap, stationPositions };
