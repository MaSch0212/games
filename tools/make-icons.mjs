// Draws the app icons into web/public (the favicon is Pim alone, on a clear background): Pim, the character of every game, in the middle of the app's background, with a
// soft shadow below and the background lighter at the top. (iOS 26 gives a web app's icon such a background and
// shadow only when the icon is transparent, and then on a grey of its own; drawn here they keep the app's colours.) Pim is
// drawn as the games draw Pim (drawPlayer in web/src/sokoban/game/paint.js), at rest. One
// description of the shapes makes both the SVG favicon and the PNGs. Run after changing the artwork:
//   node tools/make-icons.mjs
import { writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';

const BG = { top: '#3a4460', bottom: '#14171f' }; // from top to bottom of the icon

// Pim in units of Pim's radius, middle at 0,0. Painted in this order, each over the ones before.
const GRADIENT = { x0: -0.35, y0: -0.45, r0: 0.1, x1: 0, y1: 0, r1: 1.05, stops: [[0, '#a6d6ff'], [0.45, '#5aa9ff'], [1, '#2d6fd6']] };
const LOOK = 0.2; // as at rest in the games: a little down, at the player
const EYE_Y = -0.08 + LOOK * 0.12, PUPIL_Y = EYE_Y + LOOK * 0.23 * 0.35;
const PIM = [
  // the shadow: black, its opacity by the distance from its middle, a little below Pim's
  { shape: 'shadow', y: 0.2, stops: [[0, 0.65], [0.9, 0.55], [1.1, 0.25], [1.45, 0]] },
  { shape: 'body' },
  { shape: 'ring', r: 1, width: 0.09, fill: [10, 30, 70, 0.55] },
  { shape: 'ellipse', x: -0.42, y: -0.5, rx: 0.2, ry: 0.12, rot: -34, fill: [255, 255, 255, 0.45] }, // shine
  ...[-1, 1].flatMap((s) => [
    { shape: 'ellipse', x: s * 0.55, y: 0.2 + LOOK * 0.08, rx: 0.14, ry: 0.08, fill: [255, 130, 170, 0.45] }, // cheek
    { shape: 'ellipse', x: s * 0.32, y: EYE_Y, rx: 0.17, ry: 0.23, fill: [255, 255, 255, 1] },
    { shape: 'ellipse', x: s * 0.32, y: PUPIL_Y, rx: 0.1, ry: 0.14, fill: [13, 27, 46, 1] },
    // the glint, larger than in the game so that it still shows in a small icon
    { shape: 'ellipse', x: s * 0.32 - 0.03, y: PUPIL_Y - 0.05, rx: 0.045, ry: 0.045, fill: [255, 255, 255, 1] },
  ]),
];

// Where Pim sits, in units of the icon's size: middle and radius. The maskable icon keeps all of Pim inside the inner
// circle (radius 0.4) that every platform mask leaves visible.
// The favicon is Pim alone, as large as the rim allows.
const PLACES = { normal: { x: 0.5, y: 0.5, r: 0.37 }, maskable: { x: 0.5, y: 0.5, r: 0.32 }, favicon: { x: 0.5, y: 0.5, r: 0.475 } };

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

function gradientAt(x, y) {
  // the largest t at which the point lies on the circle between the start and the end circle (canvas' radial gradient)
  const { x0, y0, r0, x1, y1, r1, stops } = GRADIENT;
  const dx = x1 - x0, dy = y1 - y0, dr = r1 - r0, px = x - x0, py = y - y0;
  const a = dx * dx + dy * dy - dr * dr, b = px * dx + py * dy + r0 * dr, c = px * px + py * py - r0 * r0;
  const root = Math.sqrt(Math.max(0, b * b - a * c));
  const t = Math.min(1, Math.max(0, (b + root) / a, (b - root) / a));
  for (let i = 1; i < stops.length; i++) {
    const [ta, ca] = stops[i - 1], [tb, cb] = stops[i];
    if (t <= tb) {
      const k = (t - ta) / (tb - ta), A = hex(ca), B = hex(cb);
      return [...A.map((v, j) => v + (B[j] - v) * k), 1];
    }
  }
  return [...hex(stops.at(-1)[1]), 1];
}

const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

function shadowAlpha(p, d) {
  for (let i = 1; i < p.stops.length; i++) {
    const [da, aa] = p.stops[i - 1], [db, ab] = p.stops[i];
    if (d <= db) return aa + (ab - aa) * (d - da) / (db - da);
  }
  return 0;
}

// v: height in the icon, 0 at the top and 1 at the bottom. A clear icon (the favicon) is Pim alone: no background, no
// shadow. Gives red, green, blue and opacity.
function paintAt(x, y, v, clear) {
  let c = clear ? [0, 0, 0, 0] : [...mix(hex(BG.top), hex(BG.bottom), v), 1];
  for (const p of PIM) {
    let fill = null;
    if (p.shape === 'shadow') { if (!clear) fill = [0, 0, 0, shadowAlpha(p, Math.hypot(x, y - p.y))]; }
    else if (p.shape === 'body') { if (x * x + y * y <= 1) fill = gradientAt(x, y); }
    else if (p.shape === 'ring') { if (Math.abs(Math.hypot(x, y) - p.r) <= p.width / 2) fill = p.fill; }
    else {
      const a = ((p.rot ?? 0) * Math.PI) / 180, ux = x - p.x, uy = y - p.y;
      const ex = ux * Math.cos(a) + uy * Math.sin(a), ey = -ux * Math.sin(a) + uy * Math.cos(a);
      if ((ex / p.rx) ** 2 + (ey / p.ry) ** 2 <= 1) fill = p.fill;
    }
    if (fill) { // source over
      const a = fill[3] + c[3] * (1 - fill[3]);
      if (a > 0) c = [0, 1, 2].map((i) => (fill[i] * fill[3] + c[i] * c[3] * (1 - fill[3])) / a).concat(a);
    }
  }
  return c;
}

function png(size, place, clear = false) {
  const SS = 4; // samples per pixel and axis
  const ch = clear ? 4 : 3, raw = Buffer.alloc((size * ch + 1) * size);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const sum = [0, 0, 0, 0]; // colour weighted by opacity, and opacity
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const u = (px + (sx + 0.5) / SS) / size, v = (py + (sy + 0.5) / SS) / size;
          const c = paintAt((u - place.x) / place.r, (v - place.y) / place.r, v, clear);
          for (let i = 0; i < 3; i++) sum[i] += c[i] * c[3];
          sum[3] += c[3];
        }
      }
      const o = py * (size * ch + 1) + 1 + px * ch;
      for (let i = 0; i < 3; i++) raw[o + i] = sum[3] ? Math.round(sum[i] / sum[3]) : 0;
      if (clear) raw[o + 3] = Math.round((sum[3] / (SS * SS)) * 255);
    }
  }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, clear ? 6 : 2, 0, 0, 0], 8); // 8 bit RGBA or RGB
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

function svg(place, clear = false) {
  const n = (v) => +v.toFixed(4);
  const rgba = ([r, g, b, a]) => `rgb(${r} ${g} ${b}${a < 1 ? ` / ${a}` : ''})`;
  const { x0, y0, r0, x1, y1, r1, stops } = GRADIENT;
  const shadow = PIM.find((p) => p.shape === 'shadow'), reach = shadow.stops.at(-1)[0];
  const parts = PIM.map((p) => {
    if (p.shape === 'shadow') return clear ? '' : `<circle cy="${p.y}" r="${reach}" fill="url(#shadow)"/>`;
    if (p.shape === 'body') return '<circle r="1" fill="url(#pim)"/>';
    if (p.shape === 'ring') return `<circle r="${p.r}" fill="none" stroke="${rgba(p.fill)}" stroke-width="${p.width}"/>`;
    const rot = p.rot ? ` transform="rotate(${p.rot} ${n(p.x)} ${n(p.y)})"` : '';
    return `<ellipse cx="${n(p.x)}" cy="${n(p.y)}" rx="${p.rx}" ry="${p.ry}"${rot} fill="${rgba(p.fill)}"/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<defs><linearGradient id="bg" x2="0" y2="1"><stop offset="0" stop-color="${BG.top}"/><stop offset="1" stop-color="${BG.bottom}"/></linearGradient>
<radialGradient id="shadow" gradientUnits="userSpaceOnUse" cy="${shadow.y}" r="${reach}">${shadow.stops.map(([d, a]) => `<stop offset="${n(d / reach)}" stop-color="#000" stop-opacity="${a}"/>`).join('')}</radialGradient>
<radialGradient id="pim" gradientUnits="userSpaceOnUse" fx="${x0}" fy="${y0}" fr="${r0}" cx="${x1}" cy="${y1}" r="${r1}">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</radialGradient></defs>
${clear ? '' : '<rect width="512" height="512" fill="url(#bg)"/>\n'}<g transform="translate(${n(place.x * 512)} ${n(place.y * 512)}) scale(${n(place.r * 512)})">
${parts.filter(Boolean).join('\n')}
</g>
</svg>
`;
}

const out = (name) => new URL(`../web/public/${name}`, import.meta.url);
writeFileSync(out('favicon.svg'), svg(PLACES.favicon, true));
writeFileSync(out('favicon.png'), png(64, PLACES.favicon, true)); // for browsers without SVG favicons
for (const [name, size, place] of [['icon-192', 192, PLACES.normal], ['icon-512', 512, PLACES.normal], ['icon-maskable-512', 512, PLACES.maskable], ['apple-touch-icon', 180, PLACES.normal]]) {
  writeFileSync(out(`${name}.png`), png(size, place));
}
