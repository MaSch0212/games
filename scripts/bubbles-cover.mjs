// Draws the placeholder cover of Bubbles for the home screen: web/public/covers/bubbles.svg (1200 × 675, like
// Sokoban's). A tilted board on the night sky with confetti, in the colours of the game. Run: node scripts/bubbles-cover.mjs
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const OUT = fileURLToPath(new URL('../web/public/covers/bubbles.svg', import.meta.url));
// the bubble colours of web/src/bubbles/game/renderer.js: light, base, dark
const COLS = [['#ffa0a8', '#e35d6a', '#8f2633'], ['#9ccbff', '#4f9bff', '#1f5aa8'], ['#ffdc97', '#ffb547', '#b5741c'],
  ['#a8f3cc', '#5ed39a', '#1f7a52'], ['#d6c0ff', '#a97cff', '#5f3bb0'], ['#a3f1f8', '#38d0e0', '#13808c']];
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

const W = 1200, H = 675, R = 30, RH = Math.sqrt(3) / 2;
const defs = COLS.map(([l, b, d], i) => `<radialGradient id="b${i}" cx="0.36" cy="0.32" r="0.75"><stop offset="0" stop-color="${l}"/><stop offset="0.45" stop-color="${b}"/><stop offset="1" stop-color="${d}"/></radialGradient>`).join('');
const bubble = (x, y, c, r = R, extra = '') => `<g${extra}><circle cx="${x}" cy="${y + r * 0.12}" r="${r}" fill="#000" opacity="0.25"/><circle cx="${x}" cy="${y}" r="${r * 0.97}" fill="url(#b${c})"/><ellipse cx="${x - r * 0.32}" cy="${y - r * 0.38}" rx="${r * 0.3}" ry="${r * 0.18}" fill="#fff" opacity="0.55" transform="rotate(-30 ${x - r * 0.32} ${y - r * 0.38})"/></g>`;

// the board: 9 columns like the game, clumps of colour, a ragged bottom
const COLSN = 9, ROWS = 7, BW = COLSN * 2 * R + 28, BH = 500, BX = (W - BW) / 2, BY = (H - BH) / 2 + 4;
const at = (r, c) => ({ x: BX + 14 + R + c * 2 * R + (r % 2 ? R : 0), y: BY + 24 + R + r * 2 * R * RH });
const POP = new Set(['4,3', '4,4', '3,4']); // a group just popped: rings and sparkles where it was
const DROP = new Set(['5,0', '6,0', '6,1', '5,3']); // cut loose: they fall
const grid = [];
for (let r = 0; r < ROWS; r++) for (let c = 0; c < (r % 2 ? COLSN - 1 : COLSN); c++) {
  if (POP.has(`${r},${c}`) || DROP.has(`${r},${c}`)) continue;
  if (r === 6 || (r === 5 && c > 4) || (r === 4 && c === 8)) continue; // the ragged bottom
  const zone = Math.floor((c + Math.floor(r / 2)) / 2.4) % 6;
  const col = rnd() < 0.8 ? [1, 3, 0, 4, 2, 5][zone] : Math.floor(rnd() * 6);
  grid.push({ ...at(r, c), col });
}
let out = '';
out += `<rect x="${BX}" y="${BY}" width="${BW}" height="${BH}" rx="26" fill="#4e5878"/>`;
out += `<rect x="${BX + 14}" y="${BY + 14}" width="${BW - 28}" height="${BH - 14}" rx="14" fill="url(#floor)"/>`;
out += `<rect x="${BX + 14}" y="${BY + 14}" width="${BW - 28}" height="10" fill="#5a6584"/>`;
for (let y = BY + 44; y < BY + BH - 10; y += 34) for (let x = BX + 40; x < BX + BW - 20; x += 34) out += `<circle cx="${x}" cy="${y}" r="2" fill="#fff" opacity="0.04"/>`;
for (const b of grid) out += bubble(b.x, b.y, b.col);
for (const k of POP) {
  const [r, c] = k.split(',').map(Number), { x, y } = at(r, c);
  out += `<circle cx="${x}" cy="${y}" r="${R * 0.85}" fill="none" stroke="#9ccbff" stroke-width="4" opacity="0.6"/>`;
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + r; out += `<circle cx="${x + Math.cos(a) * R * 1.15}" cy="${y + Math.sin(a) * R * 1.15}" r="3.5" fill="#cfe5ff" opacity="0.9"/>`; }
}
// the cut-loose ones tumble down, with motion streaks
for (const [k, c, dx, dy] of [['5,0', 4, -4, 46], ['6,0', 2, 8, 34], ['6,1', 4, 26, 56]]) {
  const [r, cc] = k.split(',').map(Number), { x, y } = at(r, cc);
  out += `<path d="M ${x + dx} ${y + dy - R - 6} l 0 -26 M ${x + dx - 12} ${y + dy - R} l 0 -18 M ${x + dx + 12} ${y + dy - R} l 0 -18" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity="0.18"/>`;
  out += bubble(x + dx, y + dy, c, R * 0.95, ` opacity="0.92"`);
}
// the cannon at the bottom, aimed up and right at a gap in the bottom row: the aim line, the shot on its way
const cx = BX + BW / 2, cy = BY + BH - 46, target = at(5, 5);
const ang = Math.atan2(cy - target.y, target.x - cx), aimRot = 90 - (ang * 180) / Math.PI;
const start = [cx + Math.cos(ang) * 96, cy - Math.sin(ang) * 96], end = [target.x - Math.cos(ang) * R, target.y + Math.sin(ang) * R];
const n = Math.floor(Math.hypot(end[0] - start[0], end[1] - start[1]) / 20);
for (let i = 1; i < n; i++) out += `<circle cx="${start[0] + ((end[0] - start[0]) * i) / n}" cy="${start[1] + ((end[1] - start[1]) * i) / n}" r="4.5" fill="#fff" opacity="0.5"/>`;
out += `<circle cx="${target.x}" cy="${target.y}" r="${R * 0.9}" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="6 7" opacity="0.45"/>`;
out += `<g transform="translate(${cx} ${cy})">`;
out += `<path d="M -66 62 L -66 20 A 66 66 0 0 1 66 20 L 66 62 Z" fill="url(#metal)"/>`;
for (let k = 0; k < 6; k++) { const a = Math.PI * (1.1 + (k * 0.8) / 5); out += `<circle cx="${Math.cos(a) * 55}" cy="${20 + Math.sin(a) * 55}" r="3.5" fill="#1a1e2b"/>`; }
out += `<g transform="rotate(${aimRot})"><path d="M -24 0 L -18 -74 L 18 -74 L 24 0 Z" fill="url(#brass)"/><rect x="-23" y="-42" width="46" height="8" rx="3" fill="url(#brass)"/><rect x="-24" y="-86" width="48" height="14" rx="4" fill="url(#brass)"/><rect x="-15" y="-85" width="30" height="5" rx="2.5" fill="#140c02" opacity="0.85"/></g>`;
out += `<circle r="38" fill="url(#metal)"/><circle r="32" fill="#07090e"/>`;
out += `</g>`;
out += bubble(cx, cy, 1, R * 0.95);
for (const [d, side, r, o] of [[96, 8, 22, 0.7], [118, -14, 26, 0.5], [104, 26, 16, 0.55], [134, 12, 18, 0.35]]) {
  const x = cx + Math.cos(ang) * d - Math.sin(ang) * side, y = cy - Math.sin(ang) * d - Math.cos(ang) * side;
  out += `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#smoke)" opacity="${o}"/>`;
}
// the reserve, bottom left, with its swap arrows
const rx = BX + BW - 64, ry = cy + 18;
out += bubble(rx, ry, 5, R * 0.72);
out += `<g fill="none" stroke="#c8cfe0" stroke-width="3" stroke-linecap="round" opacity="0.6"><path d="M ${rx - 32} ${ry - 8} A 33 33 0 0 1 ${rx + 10} ${ry - 31}"/><path d="M ${rx + 32} ${ry + 8} A 33 33 0 0 1 ${rx - 10} ${ry + 31}"/></g>`;

// the shot on its way, just out of the smoke
const fly = [start[0] + (end[0] - start[0]) * 0.8, start[1] + (end[1] - start[1]) * 0.8];
out += bubble(fly[0], fly[1], 0, R * 0.95);

// the night sky: stars and confetti around the board
let sky = '';
for (let i = 0; i < 70; i++) sky += `<circle cx="${rnd() * W}" cy="${rnd() * H}" r="${0.8 + rnd() * 1.8}" fill="#fff" opacity="${0.25 + rnd() * 0.6}"/>`;
const CONF = ['#ffb547', '#5ed39a', '#4f9bff', '#e35d6a', '#a97cff', '#38d0e0', '#ffffff'];
for (let i = 0; i < 46; i++) {
  const x = rnd() * W, y = rnd() * H;
  if (x > 280 && x < 920 && y > 30 && y < 645) continue;
  sky += `<rect x="${x}" y="${y}" width="${5 + rnd() * 5}" height="${10 + rnd() * 8}" rx="1.5" fill="${CONF[i % CONF.length]}" opacity="0.85" transform="rotate(${rnd() * 180} ${x} ${y})"/>`;
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<defs>${defs}
<radialGradient id="sky" cx="0.3" cy="0.95" r="1.1"><stop offset="0" stop-color="#3a2552"/><stop offset="0.45" stop-color="#1a1f33"/><stop offset="1" stop-color="#10131f"/></radialGradient>
<linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#262d40"/><stop offset="1" stop-color="#1b2030"/></linearGradient>
<linearGradient id="metal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#68728f"/><stop offset="1" stop-color="#2c3247"/></linearGradient>
<linearGradient id="brass" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8f5a17"/><stop offset="0.35" stop-color="#ffc768"/><stop offset="0.6" stop-color="#c9822a"/><stop offset="1" stop-color="#8f5a17"/></linearGradient>
<radialGradient id="smoke"><stop offset="0" stop-color="#cdd3e2" stop-opacity="0.8"/><stop offset="1" stop-color="#cdd3e2" stop-opacity="0"/></radialGradient>
<filter id="shadow" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="0" dy="18" stdDeviation="18" flood-color="#000" flood-opacity="0.5"/></filter>
</defs>
<rect width="${W}" height="${H}" fill="url(#sky)"/>
${sky}
<g transform="translate(${W / 2} ${H / 2 + 6}) rotate(-4) scale(1.16) translate(${-W / 2} ${-H / 2})" filter="url(#shadow)">${out}</g>
</svg>
`;
writeFileSync(OUT, svg);
console.log(`${OUT}: ${(svg.length / 1024).toFixed(1)} KB`);
