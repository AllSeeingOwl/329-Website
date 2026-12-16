/**
 * Architectural drawings shared by VIRTUE_VILLAGE_LAYOUTS.pdf and the
 * SEEDLESS_GRAPES_MOTEL_BLUEPRINTS.zip sheets/wallpapers.
 *
 * Every function returns an SVG fragment drawn from 0,0 in millimetres and takes
 * a theme so the same plan can be printed on vellum or drawn white-on-navy.
 * Motel geometry follows the Drive press diagrams ("Seedless Grapes-Ground",
 * "-1st Floor" and "-Standard Room (Press)").
 */

const LIGHT = {
  ink: '#111111',
  paper: '#F4F1EA',
  fill: '#FFFFFF',
  muted: '#8A8577',
  accent: '#0038FF',
  font: 'Share Tech Mono',
  head: 'Oswald',
};
const BLUEPRINT = {
  ink: '#E8F7FF',
  paper: '#0A192F',
  fill: '#0F2440',
  muted: '#5A86A8',
  accent: '#00E5FF',
  font: 'Share Tech Mono',
  head: 'Oswald',
};

const n = (v) => Number(v.toFixed(2));

function rect(x, y, w, h, t, o = {}) {
  return `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${o.fill || t.fill}" stroke="${o.stroke || t.ink}" stroke-width="${o.sw || 0.35}"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}${o.rx ? ` rx="${o.rx}"` : ''}/>`;
}
function label(x, y, text, t, size = 2.4, o = {}) {
  return `<text x="${n(x)}" y="${n(y)}" font-family="${o.font || t.font}" font-size="${size}" fill="${o.fill || t.ink}" text-anchor="${o.anchor || 'middle'}" dominant-baseline="middle"${o.weight ? ` font-weight="${o.weight}"` : ''}${o.rotate ? ` transform="rotate(${o.rotate} ${n(x)} ${n(y)})"` : ''} letter-spacing="0.1">${text}</text>`;
}
function hatch(id, t, gap = 1.2) {
  return `<pattern id="${id}" width="${gap}" height="${gap}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="${gap}" stroke="${t.ink}" stroke-width="0.25"/></pattern>`;
}
function arrow(x1, y1, x2, y2, t, sw = 0.5, color) {
  const c = color || t.ink;
  const a = Math.atan2(y2 - y1, x2 - x1);
  const h = 2.2;
  const p1 = [x2 - h * Math.cos(a - 0.45), y2 - h * Math.sin(a - 0.45)];
  const p2 = [x2 - h * Math.cos(a + 0.45), y2 - h * Math.sin(a + 0.45)];
  return `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" stroke="${c}" stroke-width="${sw}"/><path d="M${n(x2)},${n(y2)} L${n(p1[0])},${n(p1[1])} L${n(p2[0])},${n(p2[1])}Z" fill="${c}"/>`;
}
/** Horizontal dimension line with end ticks and a centred label. */
function dimH(x1, x2, y, text, t) {
  return `<g stroke="${t.muted}" stroke-width="0.2"><line x1="${n(x1)}" y1="${n(y)}" x2="${n(x2)}" y2="${n(y)}"/><line x1="${n(x1)}" y1="${n(y - 1.2)}" x2="${n(x1)}" y2="${n(y + 1.2)}"/><line x1="${n(x2)}" y1="${n(y - 1.2)}" x2="${n(x2)}" y2="${n(y + 1.2)}"/></g>${label((x1 + x2) / 2, y - 1.6, text, t, 1.8, { fill: t.muted })}`;
}
function dimV(x, y1, y2, text, t) {
  return `<g stroke="${t.muted}" stroke-width="0.2"><line x1="${n(x)}" y1="${n(y1)}" x2="${n(x)}" y2="${n(y2)}"/><line x1="${n(x - 1.2)}" y1="${n(y1)}" x2="${n(x + 1.2)}" y2="${n(y1)}"/><line x1="${n(x - 1.2)}" y1="${n(y2)}" x2="${n(x + 1.2)}" y2="${n(y2)}"/></g>${label(x - 1.8, (y1 + y2) / 2, text, t, 1.8, { fill: t.muted, rotate: -90 })}`;
}

/** Small twin-bed room glyph (used inside plan rooms), w×h box. */
function roomFurniture(x, y, w, h, t) {
  const bw = w * 0.22;
  const bh = h * 0.46;
  return (
    rect(x + w * 0.16, y + h * 0.12, bw, bh, t, { sw: 0.2 }) +
    rect(x + w * 0.62, y + h * 0.12, bw, bh, t, { sw: 0.2 }) +
    rect(x + w * 0.44, y + h * 0.12, w * 0.12, h * 0.12, t, { sw: 0.2 }) +
    `<rect x="${n(x + w * 0.16)}" y="${n(y + h * 0.12)}" width="${n(bw)}" height="${n(bh * 0.18)}" fill="${t.muted}" opacity="0.4"/>` +
    `<rect x="${n(x + w * 0.62)}" y="${n(y + h * 0.12)}" width="${n(bw)}" height="${n(bh * 0.18)}" fill="${t.muted}" opacity="0.4"/>`
  );
}

/* --------------------------------------------------------------- motel plans */

/**
 * Sheet 01 — ground floor. Six rooms in a row, the stair head at the corner,
 * one room and the check-in office in the return wing, parking in the angle.
 * u = room size in mm. Returns {svg, w, h}.
 */
function motelGround(u, t, ids = 'g') {
  let s = `<defs>${hatch(`${ids}h`, t)}</defs>`;
  for (let i = 0; i < 6; i++) {
    s += rect(i * u, 0, u, u, t);
    s += roomFurniture(i * u, 0, u, u, t);
    s += label(i * u + u / 2, u * 0.8, `ROOM ${String(i + 1).padStart(2, '0')}`, t, u / 9);
    s += `<line x1="${n(i * u + u * 0.42)}" y1="${n(u)}" x2="${n(i * u + u * 0.58)}" y2="${n(u)}" stroke="${t.paper}" stroke-width="0.8"/>`;
    s += `<path d="M${n(i * u + u * 0.42)},${n(u)} A${n(u * 0.16)},${n(u * 0.16)} 0 0 0 ${n(i * u + u * 0.58)},${n(u - u * 0.16)}" fill="none" stroke="${t.ink}" stroke-width="0.2"/>`;
  }
  // Stair head (hatched) + return wing.
  s += `<rect x="${n(5.1 * u)}" y="${n(u + 0.02 * u)}" width="${n(0.9 * u)}" height="${n(0.26 * u)}" fill="url(#${ids}h)" stroke="${t.ink}" stroke-width="0.45" rx="0.6"/>`;
  s += label(6.1 * u, 1.15 * u, 'STAIRS ▲ 1ST', t, u / 11, { anchor: 'start' });
  s += rect(5 * u, 1.3 * u, u, u, t);
  s += roomFurniture(5 * u, 1.3 * u, u, u, t);
  s += label(5.5 * u, 2.1 * u, 'ROOM 07', t, u / 9);
  s += rect(5 * u, 2.3 * u, u, u, t, { fill: t.paper });
  s += label(5.5 * u, 2.7 * u, 'O', t, u / 3.5, { font: t.head, weight: 700 });
  s += label(5.5 * u, 3.05 * u, 'OFFICE / CHECK-IN', t, u / 12);
  s += rect(5.15 * u, 2.45 * u, 0.5 * u, 0.12 * u, t, { sw: 0.2 });
  // Parking lot in the angle of the L.
  const px = 0.2 * u;
  const py = 1.45 * u;
  const sw = 0.4 * u;
  s += rect(px - 0.1 * u, py - 0.05 * u, 4.7 * u, 1.9 * u, t, {
    fill: 'none',
    dash: '2 1',
    sw: 0.25,
  });
  for (let i = 0; i < 10; i++) {
    const x = px + 0.55 * u + i * sw;
    s += `<path d="M${n(x)},${n(py + 1.75 * u)} V${n(py + 1.05 * u)}" stroke="${t.ink}" stroke-width="0.3"/>`;
    s += label(x + sw / 2, py + 1.45 * u, String(i + 1).padStart(2, '0'), t, u / 12);
    s += `<circle cx="${n(x + sw / 2)}" cy="${n(py + 1.12 * u)}" r="${n(u * 0.035)}" fill="${t.accent}"/>`;
  }
  s += `<path d="M${n(px + 0.55 * u + 10 * sw)},${n(py + 1.75 * u)} V${n(py + 1.05 * u)}" stroke="${t.ink}" stroke-width="0.3"/>`;
  for (let i = 0; i < 3; i++) {
    s += rect(px, py + 0.1 * u + i * 0.55 * u, 0.42 * u, 0.45 * u, t, { fill: 'none', sw: 0.25 });
    s += label(px + 0.21 * u, py + 0.32 * u + i * 0.55 * u, `W${i + 1}`, t, u / 12);
  }
  s += arrow(px + 1.2 * u, py + 0.6 * u, px + 3.9 * u, py + 0.6 * u, t, 0.5);
  s += label(px + 2.55 * u, py + 0.45 * u, 'ONE WAY', t, u / 12);
  s += label(px + 2.55 * u, py + 0.85 * u, 'GOLF-CART CHARGING STALLS 01–10 ▼', t, u / 14);
  return { svg: s, w: 6 * u, h: 3.3 * u };
}

/** Sheet 02 — first floor: six rooms over, two in the wing, L gallery. */
function motelFirst(u, t, ids = 'f') {
  let s = `<defs>${hatch(`${ids}h`, t)}</defs>`;
  for (let i = 0; i < 6; i++) {
    s += rect(i * u, 0, u, u, t);
    s += roomFurniture(i * u, 0, u, u, t);
    s += label(i * u + u / 2, u * 0.8, `ROOM ${String(i + 8).padStart(2, '0')}`, t, u / 9);
  }
  // L-shaped gallery walkway with railing.
  s += `<path d="M0,${n(u)} H${n(5 * u)} V${n(3.3 * u)}" fill="none" stroke="${t.ink}" stroke-width="0.2"/>`;
  s += `<path d="M0,${n(1.2 * u)} H${n(4.8 * u)} V${n(3.3 * u)}" fill="none" stroke="${t.ink}" stroke-width="0.5" stroke-dasharray="0.6 0.6"/>`;
  s += label(2.4 * u, 1.1 * u, 'OPEN GALLERY // RAILING 1100 HIGH', t, u / 13);
  s += `<rect x="${n(5.1 * u)}" y="${n(u + 0.02 * u)}" width="${n(0.9 * u)}" height="${n(0.26 * u)}" fill="url(#${ids}h)" stroke="${t.ink}" stroke-width="0.45" rx="0.6"/>`;
  s += label(6.1 * u, 1.15 * u, 'STAIRS ▼ GROUND', t, u / 11, { anchor: 'start' });
  s += rect(5 * u, 1.3 * u, u, u, t);
  s += roomFurniture(5 * u, 1.3 * u, u, u, t);
  s += label(5.5 * u, 2.1 * u, 'ROOM 14', t, u / 9);
  s += rect(5 * u, 2.3 * u, u, u, t);
  s += roomFurniture(5 * u, 2.3 * u, u, u, t);
  s += label(5.5 * u, 3.1 * u, 'ROOM 15', t, u / 9);
  s += rect(4.82 * u, 1.24 * u, 0.16 * u, 0.22 * u, t, { fill: t.accent, sw: 0.2 });
  s += label(4.7 * u, 1.35 * u, 'ICE', t, u / 13, { anchor: 'end' });
  s += label(2.4 * u, 2.3 * u, 'VOID OVER PARKING', t, u / 10, { fill: t.muted });
  return { svg: s, w: 6 * u, h: 3.3 * u };
}

/**
 * Sheet 03 — standard room plan (from the press diagram), 70×72 units scaled
 * by k mm/unit. Two en-suites, twin beds, shared table, two round tables.
 */
function standardRoom(k, t) {
  const R = (x, y, w, h, o) => rect(x * k, y * k, w * k, h * k, t, o);
  const L = (x, y, txt, size = 2.6, o) => label(x * k, y * k, txt, t, size, o);
  let s = R(0, 0, 70, 70, { fill: t.fill, sw: 0.8 });
  // En-suites.
  s +=
    R(0, 0, 34.5, 16.5, { fill: t.paper, sw: 0.5 }) +
    R(35.5, 0, 34.5, 16.5, { fill: t.paper, sw: 0.5 });
  s += L(17, 4.5, "'EN-SUITE' BATHROOM", 2.2) + L(52.5, 4.5, "'EN-SUITE' BATHROOM", 2.2);
  [0, 35.5].forEach((ox) => {
    s += R(ox + 20, 1.5, 9, 9, { sw: 0.25 }); // shower tray
    s += `<line x1="${n((ox + 20) * k)}" y1="${n(1.5 * k)}" x2="${n((ox + 29) * k)}" y2="${n(10.5 * k)}" stroke="${t.ink}" stroke-width="0.15"/><line x1="${n((ox + 29) * k)}" y1="${n(1.5 * k)}" x2="${n((ox + 20) * k)}" y2="${n(10.5 * k)}" stroke="${t.ink}" stroke-width="0.15"/>`;
    s += `<ellipse cx="${n((ox + 6) * k)}" cy="${n(9 * k)}" rx="${n(2.2 * k)}" ry="${n(3 * k)}" fill="${t.fill}" stroke="${t.ink}" stroke-width="0.25"/>`;
    s += R(ox + 10.5, 1, 6, 3.5, { sw: 0.25, rx: 0.8 });
    s += L(ox + 24.5, 13, 'SHWR', 1.6) + L(ox + 6, 14.6, 'WC', 1.6) + L(ox + 13.5, 6, 'BASIN', 1.6);
  });
  // Bathroom doors (D).
  s +=
    R(3.5, 14.5, 5, 5, { sw: 0.3 }) +
    L(6, 17, 'D', 2.2) +
    R(61.5, 14.5, 5, 5, { sw: 0.3 }) +
    L(64, 17, 'D', 2.2);
  // Beds + shared table.
  s += R(13.5, 16.5, 16, 30, { sw: 0.4 }) + R(40.5, 16.5, 16, 30, { sw: 0.4 });
  s += R(15, 18, 13, 5, { sw: 0.2 }) + R(42, 18, 13, 5, { sw: 0.2 });
  s +=
    L(21.5, 33, 'BED', 3, { font: t.head, weight: 700 }) +
    L(48.5, 33, 'BED', 3, { font: t.head, weight: 700 });
  s += R(31, 16.5, 8, 8, { sw: 0.3 }) + L(35, 20.5, 'TABLE', 1.6);
  // Round tables + chairs.
  [
    [8.5, 58.5, 15.5, 61],
    [61.5, 58.5, 54, 61],
  ].forEach(([tx, ty, cx, cy]) => {
    s += `<circle cx="${n(tx * k)}" cy="${n(ty * k)}" r="${n(5 * k)}" fill="${t.fill}" stroke="${t.ink}" stroke-width="0.3"/>`;
    s += `<circle cx="${n(cx * k)}" cy="${n(cy * k)}" r="${n(2.5 * k)}" fill="${t.fill}" stroke="${t.ink}" stroke-width="0.3"/>`;
    s += L(tx, ty, 'TABLE', 2) + L(cx, cy, 'CH', 1.6);
  });
  // Front wall: window, door, window.
  s += R(3.5, 68.5, 20, 3, { fill: t.paper, sw: 0.4 }) + L(13.5, 70, 'WINDOW', 1.8);
  s += R(30, 68.5, 10, 3, { fill: t.paper, sw: 0.4 }) + L(35, 70, 'DOOR', 1.8);
  s += R(46.5, 68.5, 20, 3, { fill: t.paper, sw: 0.4 }) + L(56.5, 70, 'WINDOW', 1.8);
  s += `<path d="M${n(30 * k)},${n(68.5 * k)} A${n(10 * k)},${n(10 * k)} 0 0 1 ${n(40 * k)},${n(58.5 * k)}" fill="none" stroke="${t.ink}" stroke-width="0.2" stroke-dasharray="0.8 0.5"/>`;
  return { svg: s, w: 70 * k, h: 71.5 * k };
}

/** Front elevation of one room bay: window, door, window, ground-floor slab. */
function roomElevation(w, h, t) {
  let s = rect(0, 0, w, h, t, { fill: t.fill, sw: 0.6 });
  s += rect(w * 0.05, h * 0.3, w * 0.29, h * 0.38, t, { fill: t.paper, sw: 0.35 });
  s += rect(w * 0.66, h * 0.3, w * 0.29, h * 0.38, t, { fill: t.paper, sw: 0.35 });
  [0.05, 0.66].forEach((x) => {
    s += `<line x1="${n(w * (x + 0.145))}" y1="${n(h * 0.3)}" x2="${n(w * (x + 0.145))}" y2="${n(h * 0.68)}" stroke="${t.ink}" stroke-width="0.2"/>`;
  });
  s += rect(w * 0.42, h * 0.18, w * 0.16, h * 0.82, t, { fill: t.paper, sw: 0.4 });
  s += `<circle cx="${n(w * 0.55)}" cy="${n(h * 0.62)}" r="0.6" fill="${t.ink}"/>`;
  s += rect(w * 0.46, h * 0.26, w * 0.08, h * 0.08, t, { sw: 0.25 });
  s += label(w * 0.5, h * 0.3, '06', t, h * 0.05, { font: t.head });
  s += `<line x1="-4" y1="${n(h)}" x2="${n(w + 4)}" y2="${n(h)}" stroke="${t.ink}" stroke-width="0.8"/>`;
  return s;
}

/**
 * Sheet 04 / atlas p31 — 5×2 dollhouse cutaway of the standard 10-room block,
 * with plumbing cores between bays. Room numbers 01–10.
 */
function dollhouse(w, h, t, ids = 'd') {
  const bayW = w / 5;
  const flH = h / 2.25;
  let s = `<defs>${hatch(`${ids}h`, t, 1)}</defs>`;
  // Roof slab + parapet.
  s += rect(-2, -h * 0.06, w + 4, h * 0.06, t, { fill: t.paper, sw: 0.5 });
  for (let f = 0; f < 2; f++) {
    for (let b = 0; b < 5; b++) {
      const x = b * bayW;
      const y = f * flH;
      const num = f === 0 ? b + 6 : b + 1;
      s += rect(x, y, bayW, flH, t, { fill: t.fill, sw: 0.5 });
      // back-wall bathroom core strip + furniture in section
      s += rect(x + bayW * 0.04, y + flH * 0.16, bayW * 0.22, flH * 0.44, t, {
        fill: `url(#${ids}h)`,
        sw: 0.25,
      });
      s += rect(x + bayW * 0.32, y + flH * 0.66, bayW * 0.26, flH * 0.12, t, { sw: 0.3 });
      s += rect(x + bayW * 0.66, y + flH * 0.66, bayW * 0.26, flH * 0.12, t, { sw: 0.3 });
      s += `<rect x="${n(x + bayW * 0.32)}" y="${n(y + flH * 0.6)}" width="${n(bayW * 0.07)}" height="${n(flH * 0.18)}" fill="${t.ink}"/>`;
      s += `<rect x="${n(x + bayW * 0.85)}" y="${n(y + flH * 0.6)}" width="${n(bayW * 0.07)}" height="${n(flH * 0.18)}" fill="${t.ink}"/>`;
      s += rect(x + bayW * 0.59, y + flH * 0.7, bayW * 0.06, flH * 0.08, t, { sw: 0.2 });
      s += `<line x1="${n(x + bayW * 0.62)}" y1="${n(y)}" x2="${n(x + bayW * 0.62)}" y2="${n(y + flH * 0.2)}" stroke="${t.ink}" stroke-width="0.2"/><circle cx="${n(x + bayW * 0.62)}" cy="${n(y + flH * 0.23)}" r="${n(flH * 0.035)}" fill="${t.accent}"/>`;
      s += label(
        x + bayW * 0.5,
        y + flH * 0.92,
        `ROOM ${String(num).padStart(2, '0')}`,
        t,
        Math.min(bayW / 7, 3.2),
        { font: t.head, weight: 500 }
      );
    }
  }
  // Ground slab, stair + office.
  s += `<line x1="-6" y1="${n(2 * flH)}" x2="${n(w + bayW * 0.9)}" y2="${n(2 * flH)}" stroke="${t.ink}" stroke-width="0.9"/>`;
  const sx = w + 2;
  let st = '';
  for (let i = 0; i < 10; i++)
    st += `L${n(sx + (i + 1) * (bayW * 0.07))},${n(2 * flH - i * (flH / 10))} L${n(sx + (i + 1) * (bayW * 0.07))},${n(2 * flH - (i + 1) * (flH / 10))}`;
  s += `<path d="M${n(sx)},${n(2 * flH)} ${st}" fill="none" stroke="${t.ink}" stroke-width="0.4"/>`;
  s += label(sx + bayW * 0.4, 2 * flH + 3, 'EXTERNAL STAIR', t, 1.8, { anchor: 'middle' });
  s += label(
    w / 2,
    2 * flH + h * 0.1,
    'GROUND FLOOR: ROOMS 01–05 // FIRST FLOOR: ROOMS 06–10 // OFFICE AT RETURN WING',
    t,
    2
  );
  return { svg: s, w, h, bayW, flH };
}

/* ------------------------------------------------------- commercial modules */

/** Atlas p29 — the standardised parking lot ("The Safety Zone"), w×h mm. */
function parkingLot(w, h, t) {
  let s = rect(0, 0, w, h, t, { fill: '#D8D5CC', sw: 0.6 });
  s += rect(0, 0, w * 0.14, h, t, { fill: t.paper, sw: 0.4 });
  s += label(w * 0.07, h / 2, 'THE DISCARD // DINER ENTRANCE', t, 2.6, {
    rotate: -90,
    font: t.head,
  });
  s += rect(w * 0.86, 0, w * 0.14, h, t, { fill: t.paper, sw: 0.4 });
  s += label(w * 0.93, h / 2, 'THE GOD DAMMIT // CLUB ENTRANCE', t, 2.6, {
    rotate: 90,
    font: t.head,
  });
  const x0 = w * 0.18;
  const sw = (w * 0.64) / 10;
  for (let i = 0; i < 10; i++) {
    const x = x0 + i * sw;
    s += `<line x1="${n(x)}" y1="${n(h * 0.62)}" x2="${n(x)}" y2="${n(h)}" stroke="#fff" stroke-width="0.8"/>`;
    s += label(x + sw / 2, h * 0.8, String(i + 1).padStart(2, '0'), t, 4, {
      font: t.head,
      weight: 700,
    });
    s += rect(x + sw / 2 - 1.4, h - 6, 2.8, 4, t, { fill: t.accent, sw: 0.3 });
    s += `<path d="M${n(x + sw / 2)},${n(h - 4.8)} l-0.6,1.2 h1.2 l-0.6,1.2" fill="none" stroke="#fff" stroke-width="0.3"/>`;
  }
  s += `<line x1="${n(x0 + 10 * sw)}" y1="${n(h * 0.62)}" x2="${n(x0 + 10 * sw)}" y2="${n(h)}" stroke="#fff" stroke-width="0.8"/>`;
  s += label(w / 2, h * 0.95, 'GOLF-CART CHARGING STALLS // ELECTRIC POSTS AT KERB', t, 2);
  for (let i = 0; i < 3; i++) {
    const bx = x0 + 6 + i * (w * 0.2);
    s += rect(bx, h * 0.06, w * 0.15, h * 0.2, t, { fill: 'none', sw: 0.5, dash: '2 1' });
    s += `<path d="M${n(bx + 4)},${n(h * 0.2)} h${n(w * 0.08)} l3,-5 h-${n(w * 0.08 + 3)}Z" fill="none" stroke="${t.ink}" stroke-width="0.4"/><circle cx="${n(bx + 5)}" cy="${n(h * 0.22)}" r="1.6" fill="none" stroke="${t.ink}" stroke-width="0.4"/>`;
    s += label(bx + w * 0.075, h * 0.29, `WHEELBARROW BAY ${i + 1}`, t, 1.9);
  }
  s += label(w / 2, h * 0.33, 'REINFORCED WHEELBARROWS (CAPACITY: 2 INTOXICATED PERSONS)', t, 2.2);
  s += arrow(w * 0.3, h * 0.47, w * 0.7, h * 0.47, t, 1.2, t.ink);
  s += label(w / 2, h * 0.43, 'ONE WAY ▸ COMMERCIAL ENTRANCES', t, 2.2);
  return s;
}

/** Atlas p30 (top) — The Discard diner plan. */
function discardPlan(w, h, t) {
  let s = rect(0, 0, w, h, t, { fill: t.fill, sw: 0.8 });
  s += `<ellipse cx="${n(w / 2)}" cy="${n(h * 0.48)}" rx="${n(w * 0.2)}" ry="${n(h * 0.17)}" fill="${t.paper}" stroke="${t.ink}" stroke-width="0.5"/>`;
  s += `<ellipse cx="${n(w / 2)}" cy="${n(h * 0.48)}" rx="${n(w * 0.12)}" ry="${n(h * 0.08)}" fill="${t.fill}" stroke="${t.ink}" stroke-width="0.35"/>`;
  s += label(w / 2, h * 0.48, 'OVAL BAR', t, 2.2, { font: t.head });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    s += `<circle cx="${n(w / 2 + Math.cos(a) * w * 0.235)}" cy="${n(h * 0.48 + Math.sin(a) * h * 0.21)}" r="1.4" fill="none" stroke="${t.ink}" stroke-width="0.3"/>`;
  }
  const booth = (x, y, vertical, num) => {
    const bw = vertical ? w * 0.09 : w * 0.1;
    const bh = vertical ? h * 0.15 : h * 0.13;
    return (
      rect(x, y, bw, bh, t, { fill: '#C1121F', sw: 0.3 }) +
      rect(x + bw * 0.2, y + bh * 0.2, bw * 0.6, bh * 0.6, t, { fill: t.fill, sw: 0.3 }) +
      label(x + bw / 2, y + bh / 2, String(num).padStart(2, '0'), t, 1.8)
    );
  };
  for (let i = 0; i < 5; i++) s += booth(w * 0.17 + i * w * 0.135, 1.2, false, i + 1);
  for (let i = 0; i < 3; i++)
    s += booth(w * 0.27 + i * w * 0.175, h - h * 0.13 - 1.2, false, i + 6);
  s += booth(1.2, h * 0.3, true, 9) + booth(1.2, h * 0.52, true, 10);
  s +=
    rect(w * 0.86, h * 0.24, w * 0.14, h * 0.28, t, { fill: t.paper, sw: 0.5 }) +
    label(w * 0.93, h * 0.38, 'KITCHEN', t, 2);
  s +=
    rect(w * 0.845, h * 0.34, w * 0.015, h * 0.08, t, { fill: t.accent, sw: 0.2 }) +
    label(w * 0.82, h * 0.3, 'HATCH', t, 1.6);
  s +=
    rect(w * 0.86, h * 0.56, w * 0.07, h * 0.2, t, { fill: t.paper, sw: 0.4 }) +
    label(w * 0.895, h * 0.66, 'WC', t, 1.8);
  s +=
    rect(w * 0.93, h * 0.56, w * 0.07, h * 0.2, t, { fill: t.paper, sw: 0.4 }) +
    label(w * 0.965, h * 0.66, 'WC', t, 1.8);
  s +=
    rect(1.2, h * 0.78, w * 0.1, h * 0.18, t, { fill: t.paper, sw: 0.4 }) +
    label(1.2 + w * 0.05, h * 0.87, 'JUKEBOX', t, 1.6);
  s += rect(w * 0.45, h - 0.6, w * 0.1, 1.2, t, { fill: t.paper, sw: 0.3 });
  s += label(w * 0.5, h + 3, 'ENTRANCE ▲ FROM PARKING', t, 1.8);
  return s;
}

/** Atlas p30 (bottom) — The God Dammit, ground floor + first-floor mezzanine. */
function godDammitPlans(w, h, t) {
  const pw = w * 0.48;
  let s = '';
  // Ground floor.
  s += rect(0, 0, pw, h, t, { fill: t.fill, sw: 0.8 });
  s +=
    rect(pw * 0.06, h * 0.06, pw * 0.88, h * 0.14, t, { fill: t.paper, sw: 0.5 }) +
    label(pw / 2, h * 0.13, 'MAIN BAR', t, 2.2, { font: t.head });
  s +=
    rect(pw * 0.25, h * 0.72, pw * 0.5, h * 0.24, t, { fill: '#2B2B2B', sw: 0.5 }) +
    label(pw / 2, h * 0.84, 'BAND STAGE', t, 2.2, { fill: '#fff', font: t.head });
  s += `<circle cx="${n(pw / 2)}" cy="${n(h * 0.48)}" r="${n(h * 0.17)}" fill="none" stroke="${t.ink}" stroke-width="0.4" stroke-dasharray="1.5 1"/>`;
  s += label(pw / 2, h * 0.48, 'MOSH PIT', t, 2.2);
  let st = '';
  for (let i = 0; i < 8; i++)
    st += `<line x1="${n(pw * 0.86)}" y1="${n(h * 0.3 + i * h * 0.04)}" x2="${n(pw * 0.97)}" y2="${n(h * 0.3 + i * h * 0.04)}" stroke="${t.ink}" stroke-width="0.25"/>`;
  s +=
    rect(pw * 0.86, h * 0.3, pw * 0.11, h * 0.32, t, { fill: 'none', sw: 0.4 }) +
    st +
    label(pw * 0.8, h * 0.46, 'STAIR ▲', t, 1.8, { rotate: -90 });
  s += label(pw / 2, h + 4, 'GROUND FLOOR', t, 2.4, { font: t.head });
  // First floor mezzanine.
  const ox = w - pw;
  s += rect(ox, 0, pw, h, t, { fill: 'none', sw: 0.8, dash: '3 1.5' });
  s += `<path d="M${n(ox)},0 H${n(ox + pw)} V${n(h)} H${n(ox + pw * 0.72)} V${n(h * 0.3)} H${n(ox)}Z" fill="${t.fill}" stroke="${t.ink}" stroke-width="0.6"/>`;
  s += `<path d="M${n(ox)},${n(h * 0.3)} H${n(ox + pw * 0.72)} V${n(h)}" fill="none" stroke="${t.ink}" stroke-width="0.6" stroke-dasharray="0.6 0.6"/>`;
  s += label(ox + pw * 0.36, h * 0.35, 'VIEWING RAIL ▼ OVER PIT', t, 1.8);
  s +=
    rect(ox + pw * 0.08, h * 0.06, pw * 0.5, h * 0.14, t, { fill: t.paper, sw: 0.5 }) +
    label(ox + pw * 0.33, h * 0.13, 'SECONDARY BAR', t, 2, { font: t.head });
  s +=
    rect(ox + pw * 0.86, h * 0.3, pw * 0.11, h * 0.32, t, { fill: 'none', sw: 0.4 }) +
    label(ox + pw * 0.8, h * 0.46, 'STAIR ▼', t, 1.8, { rotate: -90 });
  s += label(ox + pw * 0.86, h * 0.82, 'MEZZANINE', t, 2, { rotate: -90 });
  s += label(ox + pw * 0.36, h * 0.65, 'OPEN TO BELOW', t, 2, { fill: t.muted });
  s += label(ox + pw / 2, h + 4, 'FIRST FLOOR', t, 2.4, { font: t.head });
  return s;
}

module.exports = {
  LIGHT,
  BLUEPRINT,
  rect,
  label,
  arrow,
  dimH,
  dimV,
  hatch,
  motelGround,
  motelFirst,
  standardRoom,
  roomElevation,
  dollhouse,
  parkingLot,
  discardPlan,
  godDammitPlans,
};
