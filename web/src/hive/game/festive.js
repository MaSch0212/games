// Hive: the holiday looks of the board (shared/holiday.ts says which holiday it is; Pim's outfit comes from Sokoban's
// wardrobe, like the holiday itself). Only looks: a cap stays a cap, an opened cell, its number and the clues look as on
// any other day. The caps (covered cells) get a touch of the holiday (snow, glitter, flowers, confetti, a wax heart,
// cobwebs and lanterns, googly eyes), the smoker puffs the holiday (snowflakes, sparkles, petals, confetti, hearts, wisps,
// soap bubbles), Pim's ledge has its own props and at Halloween bats fly instead of bees.
const TAU = Math.PI * 2;
const CONFETTI = ['#ff5c8a', '#ffd23f', '#5aa9ff', '#5ed39a', '#c58bff', '#ff9f1c'];
const PASTEL = [['#ffe27a', '#e0901a'], ['#ffc2dc', '#d9487f'], ['#bfe9ff', '#2f8fd6'], ['#d4f7a8', '#5aa02c'], ['#e2c9ff', '#7d4fd6']];
/** A number in [0, 1) from two (the same two, the same number). */
const hash = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + 0.5) * 43758.5453; return s - Math.floor(s); };

/**
 * Which of a holiday's cap pictures cell c gets: 0 for most, another for some (a holly sprig, a lantern, googly eyes ...).
 * Kept small, so the caps' pictures stay few.
 */
export function capVariant(deco, c) {
  if (!deco) return 0;
  const r = hash(c, 7);
  switch (deco) {
    case 'christmas': return r < 0.16 ? 1 : 0; // holly on some
    case 'newyear': return r < 0.12 ? 1 : 0; // a star on some
    case 'easter': return r < 0.3 ? 1 + Math.floor(hash(c, 3) * PASTEL.length) : 0; // a flower on some, in one of five colours
    case 'carnival': return Math.floor(r * 4); // four sprinklings of confetti
    case 'valentine': return r < 0.22 ? 1 : 0; // a heart pressed into some
    case 'halloween': return r < 0.1 ? 2 : r < 0.28 ? 1 : 0; // a lantern on a few, a cobweb on some
    case 'aprilfools': return r < 0.13 ? 1 : 0; // googly eyes on some
    default: return 0;
  }
}

/**
 * The holiday's touch on a cap's picture (device px): `m` its middle, `top` its outline (points round its middle),
 * `upper` the outline's upper edges (left to right), `ex`/`ey` half its width and height, `rr` a hexagon's radius.
 */
export function decorateCap(g, deco, v, { m, top, upper, ex, ey, rr }) {
  const k = Math.min(ex, ey);
  const clip = () => { g.beginPath(); top.forEach(([x, y], i) => (i ? g.lineTo(m + x, m + y) : g.moveTo(m + x, m + y))); g.closePath(); g.clip(); };
  g.save();
  if (deco === 'christmas') {
    // snow on its upper edges: a thick white band, wavy below, with a few drops hanging down
    clip();
    g.beginPath();
    upper.forEach(([x, y], i) => (i ? g.lineTo(m + x, m + y - rr) : g.moveTo(m + x, m + y - rr)));
    const n = 14;
    const [lx, ly] = upper[upper.length - 1], [fx, fy] = upper[0];
    for (let i = 0; i <= n; i++) {
      const f = 1 - i / n, x = fx + (lx - fx) * f;
      // under the upper edge at x: the band's depth, waving
      const yEdge = edgeY(upper, x);
      g.lineTo(m + x, m + yEdge + k * (0.22 + 0.07 * Math.sin(f * 17 + 1.3) + (i % 5 === 2 ? 0.12 : 0)));
    }
    g.closePath();
    g.fillStyle = '#f7fbff'; g.fill();
    g.strokeStyle = 'rgba(150, 180, 210, 0.55)'; g.lineWidth = Math.max(1, rr * 0.03); g.stroke();
    g.restore(); g.save();
    if (v === 1) holly(g, m + ex * 0.15, m + ey * 0.2, k * 0.42);
  } else if (deco === 'newyear') {
    clip();
    for (let i = 0; i < 9; i++) { // gold glitter
      const x = m + (hash(i, 1) - 0.5) * ex * 1.6, y = m + (hash(i, 2) - 0.5) * ey * 1.6, s = k * (0.025 + 0.03 * hash(i, 3));
      g.fillStyle = i % 3 ? '#ffe08a' : '#fff6d0';
      g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill();
    }
    if (v === 1) star(g, m + ex * 0.05, m + ey * 0.05, k * 0.42, '#ffd23f', '#b8860b');
  } else if (deco === 'easter') {
    if (v >= 1) flower(g, m + ex * 0.1, m + ey * 0.1, k * 0.4, PASTEL[(v - 1) % PASTEL.length]);
  } else if (deco === 'carnival') {
    clip();
    for (let i = 0; i < 7; i++) { // confetti fallen on it
      const x = m + (hash(i + v * 11, 1) - 0.5) * ex * 1.6, y = m + (hash(i + v * 11, 2) - 0.5) * ey * 1.6, s = k * 0.09;
      g.save(); g.translate(x, y); g.rotate(hash(i + v * 11, 3) * TAU);
      g.fillStyle = CONFETTI[(i + v) % CONFETTI.length];
      if (i % 3 === 0) { g.beginPath(); g.arc(0, 0, s * 0.55, 0, TAU); g.fill(); } else g.fillRect(-s, -s * 0.3, s * 2, s * 0.6);
      g.restore();
    }
  } else if (deco === 'valentine') {
    if (v === 1) { // a heart pressed into the wax, pink and soft (not red: red is a mistake's colour)
      const x = m + ex * 0.02, y = m + ey * 0.05, s2 = k * 0.36;
      heart(g, x, y + s2 * 0.06, s2); g.fillStyle = 'rgba(150, 70, 40, 0.35)'; g.fill(); // its shade: pressed in
      heart(g, x, y, s2); g.fillStyle = 'rgba(255, 128, 160, 0.8)'; g.fill();
      g.fillStyle = 'rgba(255, 255, 255, 0.5)'; g.beginPath(); g.ellipse(x - s2 * 0.4, y - s2 * 0.35, s2 * 0.16, s2 * 0.09, -0.6, 0, TAU); g.fill();
    }
  } else if (deco === 'halloween') {
    if (v === 1) { clip(); cobweb(g, m + top[0][0], m + top[0][1], m, ex, ey, rr); }
    if (v === 2) lantern(g, m, m + ey * 0.05, k * 0.6);
  } else if (deco === 'aprilfools') {
    if (v === 1) for (const s of [-1, 1]) googly(g, m + s * k * 0.26, m - k * 0.05, k * 0.22, s);
  }
  g.restore();
}

/** The y of the chain of points `upper` (left to right) at x. */
function edgeY(upper, x) {
  for (let i = 1; i < upper.length; i++) {
    const [ax, ay] = upper[i - 1], [bx, by] = upper[i];
    if ((x >= ax && x <= bx) || (x <= ax && x >= bx)) return bx === ax ? Math.min(ay, by) : ay + ((x - ax) / (bx - ax)) * (by - ay);
  }
  return x < upper[0][0] ? upper[0][1] : upper[upper.length - 1][1];
}

function holly(g, x, y, s) {
  g.fillStyle = '#2f8f4e'; g.strokeStyle = '#1d5c31'; g.lineWidth = Math.max(1, s * 0.08);
  for (const a of [-0.5, 0.5]) {
    g.save(); g.translate(x, y); g.rotate(a);
    g.beginPath(); g.ellipse(s * 0.55 * Math.sign(a), 0, s * 0.6, s * 0.26, 0, 0, TAU); g.fill(); g.stroke();
    g.restore();
  }
  g.fillStyle = '#e02f3c';
  for (const [dx, dy] of [[-0.12, -0.18], [0.14, -0.15], [0, 0.05]]) { g.beginPath(); g.arc(x + dx * s, y + dy * s, s * 0.17, 0, TAU); g.fill(); }
}

function star(g, x, y, s, fill, edge) {
  g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? s * 0.45 : s; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
  g.closePath(); g.fillStyle = fill; g.fill(); g.strokeStyle = edge; g.lineWidth = Math.max(1, s * 0.08); g.stroke();
}

function flower(g, x, y, s, [petal, middle]) {
  g.fillStyle = petal; g.strokeStyle = 'rgba(0, 0, 0, 0.15)'; g.lineWidth = Math.max(1, s * 0.05);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    g.beginPath(); g.ellipse(x + Math.cos(a) * s * 0.5, y + Math.sin(a) * s * 0.5, s * 0.36, s * 0.26, a, 0, TAU); g.fill(); g.stroke();
  }
  g.fillStyle = middle; g.beginPath(); g.arc(x, y, s * 0.28, 0, TAU); g.fill();
}

export function heart(g, x, y, s) {
  g.beginPath();
  g.moveTo(x, y + s * 0.7);
  g.bezierCurveTo(x - s * 1.1, y - s * 0.1, x - s * 0.55, y - s * 0.95, x, y - s * 0.35);
  g.bezierCurveTo(x + s * 0.55, y - s * 0.95, x + s * 1.1, y - s * 0.1, x, y + s * 0.7);
  g.closePath();
}

/** A cobweb from the corner at (cx, cy) over the cap. */
function cobweb(g, cx, cy, m, ex, ey, rr) {
  g.strokeStyle = 'rgba(245, 245, 250, 0.75)'; g.lineWidth = Math.max(1, rr * 0.025);
  const ang = Math.atan2(m - cy, m - cx), len = Math.min(ex, ey) * 1.1;
  const spokes = [-0.6, -0.2, 0.2, 0.6].map((d) => ang + d);
  for (const a of spokes) { g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len); g.stroke(); }
  for (const f of [0.35, 0.6, 0.85]) {
    g.beginPath();
    spokes.forEach((a, i) => {
      const x = cx + Math.cos(a) * len * f, y = cy + Math.sin(a) * len * f;
      if (!i) g.moveTo(x, y);
      else { const pa = spokes[i - 1], mx = cx + Math.cos((a + pa) / 2) * len * f * 0.88, my = cy + Math.sin((a + pa) / 2) * len * f * 0.88; g.quadraticCurveTo(mx, my, x, y); }
    });
    g.stroke();
  }
}

/** A jack-o'-lantern glowing on the cap. */
function lantern(g, x, y, s) {
  const glow = g.createRadialGradient(x, y, 0, x, y, s * 1.2);
  glow.addColorStop(0, 'rgba(255, 170, 40, 0.45)'); glow.addColorStop(1, 'rgba(255, 170, 40, 0)');
  g.fillStyle = glow; g.beginPath(); g.arc(x, y, s * 1.2, 0, TAU); g.fill();
  g.fillStyle = '#f07c12'; g.strokeStyle = '#8a3d06'; g.lineWidth = Math.max(1, s * 0.06);
  for (const dx of [-0.32, 0.32, 0]) { g.beginPath(); g.ellipse(x + dx * s, y, s * (dx ? 0.42 : 0.5), s * 0.62, 0, 0, TAU); g.fill(); g.stroke(); }
  g.fillStyle = '#4a7a22'; g.fillRect(x - s * 0.07, y - s * 0.82, s * 0.14, s * 0.24);
  g.fillStyle = '#ffe066';
  for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(x + sx * s * 0.32, y - s * 0.22); g.lineTo(x + sx * s * 0.12, y - s * 0.02); g.lineTo(x + sx * s * 0.42, y - s * 0.02); g.closePath(); g.fill(); }
  g.beginPath(); g.moveTo(x - s * 0.36, y + s * 0.16);
  for (let i = 1; i <= 6; i++) g.lineTo(x - s * 0.36 + i * s * 0.12, y + s * (i % 2 ? 0.3 : 0.18));
  g.lineTo(x + s * 0.36, y + s * 0.36); g.quadraticCurveTo(x, y + s * 0.5, x - s * 0.36, y + s * 0.36); g.closePath(); g.fill();
}

function googly(g, x, y, s, side) {
  g.fillStyle = '#ffffff'; g.strokeStyle = '#222'; g.lineWidth = Math.max(1, s * 0.1);
  g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = '#111'; g.beginPath(); g.arc(x + side * s * 0.3, y + s * 0.35, s * 0.45, 0, TAU); g.fill();
}

/**
 * One puff from the smoker at age `a` (0 to 1) at (x, y), r its size: the holiday's own (true), or nothing drawn
 * (false: the plain smoke). `i` tells puffs apart.
 */
export function drawPuff(g, deco, x, y, r, a, i) {
  if (!deco) return false;
  const fade = 1 - a;
  g.save(); g.globalAlpha = Math.min(1, fade * 1.4);
  const spin = a * 3 + i;
  switch (deco) {
    case 'christmas': snowflake(g, x, y, r * 0.8, spin); break;
    case 'newyear': star(g, x, y, r * 0.7, '#ffe08a', '#c9962c'); break;
    case 'easter': g.translate(x, y); g.rotate(spin); g.fillStyle = PASTEL[i % PASTEL.length][0]; g.beginPath(); g.ellipse(0, 0, r * 0.55, r * 0.3, 0, 0, TAU); g.fill(); break;
    case 'carnival': g.translate(x, y); g.rotate(spin * 2); g.fillStyle = CONFETTI[i % CONFETTI.length]; g.fillRect(-r * 0.5, -r * 0.16, r, r * 0.32); break;
    case 'valentine': heart(g, x, y, r * 0.75); g.fillStyle = i % 2 ? '#ff7eb6' : '#e0435e'; g.fill(); break;
    case 'halloween': {
      const w = g.createRadialGradient(x, y, 0, x, y, r);
      w.addColorStop(0, `rgba(160, 120, 220, ${0.55 * fade})`); w.addColorStop(1, 'rgba(90, 200, 120, 0)');
      g.globalAlpha = 1; g.fillStyle = w; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); break;
    }
    case 'aprilfools': { // a soap bubble
      g.strokeStyle = `hsl(${(i * 70 + a * 200) % 360}, 80%, 70%)`; g.lineWidth = Math.max(1, r * 0.1);
      g.fillStyle = 'rgba(255, 255, 255, 0.12)';
      g.beginPath(); g.arc(x, y, r * 0.8, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = 'rgba(255, 255, 255, 0.7)'; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.3, r * 0.15, 0, TAU); g.fill(); break;
    }
    default: g.restore(); return false;
  }
  g.restore();
  return true;
}

function snowflake(g, x, y, s, a) {
  g.save(); g.translate(x, y); g.rotate(a);
  g.strokeStyle = '#f4f9ff'; g.lineWidth = Math.max(1, s * 0.16); g.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    g.rotate(Math.PI / 3);
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -s); g.moveTo(0, -s * 0.55); g.lineTo(-s * 0.25, -s * 0.8); g.moveTo(0, -s * 0.55); g.lineTo(s * 0.25, -s * 0.8); g.stroke();
  }
  g.restore();
}

/**
 * The holiday's props on Pim's ledge (CSS px): `top` the ledge's top, `w` its width, `H` the stage's height, `r` Pim's
 * body radius, `px` his middle, `sx` the smoker's middle, `now` the clock.
 */
export function drawLedgeDecor(g, deco, { top, w, H, r, px, sx, now }) {
  if (!deco) return;
  g.save();
  if (deco === 'christmas') {
    // snow on the ledge, icicles under its edge, a little tree at the far end
    g.fillStyle = '#f4f8ff';
    g.beginPath(); g.moveTo(0, top + 2);
    for (let x = 0; x <= w; x += 6) g.lineTo(x, top - 3 - 2.5 * Math.abs(Math.sin(x * 0.11)));
    g.lineTo(w, top + 3); g.lineTo(0, top + 3); g.closePath(); g.fill();
    g.fillStyle = 'rgba(220, 240, 255, 0.85)';
    for (let x = 10, i = 0; x < w - 6; x += 13, i++) { const l = 5 + (i * 7) % 8; g.beginPath(); g.moveTo(x - 2.5, top + 3); g.lineTo(x + 2.5, top + 3); g.lineTo(x, top + 3 + l); g.closePath(); g.fill(); }
    tree(g, w - r * 0.45, top, r * 1.25, now);
  } else if (deco === 'newyear') {
    // streamers over the ledge's edge and a bottle in a bucket at its end
    streamers(g, w, top, ['#ffd166', '#e6eaf3', '#c9962c']);
    bottle(g, w - r * 0.4, top, r * 1.05);
  } else if (deco === 'easter') {
    // grass on the ledge with eggs in it
    g.strokeStyle = '#5fae4a'; g.lineWidth = 2; g.lineCap = 'round';
    for (let x = 2; x < w; x += 4) { const k = hash(x, 5); g.beginPath(); g.moveTo(x, top + 2); g.lineTo(x + (k - 0.5) * 5, top - 4 - k * 7); g.stroke(); }
    for (const [d, i] of [[0.95, 1], [0.35, 3]]) egg(g, w - r * d, top - r * 0.22, r * 0.3, PASTEL[i], i);
    egg(g, px - r * 1.2, top - r * 0.2, r * 0.27, PASTEL[4], 4);
  } else if (deco === 'carnival') {
    streamers(g, w, top, CONFETTI);
    for (let i = 0; i < 18; i++) { // confetti lying on the ledge
      g.fillStyle = CONFETTI[i % CONFETTI.length];
      g.save(); g.translate(hash(i, 4) * (w - 8) + 4, top - 1 - hash(i, 6) * 2); g.rotate(hash(i, 8) * TAU); g.fillRect(-2.5, -1, 5, 2); g.restore();
    }
  } else if (deco === 'valentine') {
    // a rose in a vase at the ledge's end, small hearts carved in its front
    g.fillStyle = 'rgba(255, 150, 180, 0.55)';
    for (let x = 14; x < w - 10; x += 22) { heart(g, x, top + (H - top) * 0.3, 4); g.fill(); }
    rose(g, w - r * 0.4, top, r * 1.15);
  } else if (deco === 'halloween') {
    // a pumpkin at the ledge's end, a cobweb in its lower corner
    pumpkin(g, w - r * 0.5, top, r * 0.55, now);
    g.save(); g.translate(0, H); g.scale(1, -1);
    cobweb(g, 0, 0, r * 1.2, r * 1.6, r * 1.6, r * 0.6);
    g.restore();
  } else if (deco === 'aprilfools') {
    // a banana peel on the ledge, waiting for someone
    banana(g, (px + sx) / 2 + r * 0.1, top, r * 0.42);
  }
  g.restore();
}

function tree(g, x, base, s, now) {
  g.fillStyle = '#6e431c'; g.fillRect(x - s * 0.07, base - s * 0.22, s * 0.14, s * 0.22);
  g.fillStyle = '#2f8f4e';
  for (const [y, half] of [[0.25, 0.42], [0.55, 0.33], [0.82, 0.22]]) {
    g.beginPath(); g.moveTo(x - half * s, base - y * s + s * 0.05); g.lineTo(x + half * s, base - y * s + s * 0.05); g.lineTo(x, base - (y + 0.38) * s); g.closePath(); g.fill();
  }
  ['#ff5c5c', '#ffd23f', '#5aa9ff', '#ff7eb6'].forEach((col, i) => {
    const on = 0.6 + 0.4 * Math.sin(now / 400 + i * 1.7);
    g.globalAlpha = on; g.fillStyle = col;
    g.beginPath(); g.arc(x + [-0.18, 0.16, -0.08, 0.1][i] * s, base - [0.3, 0.42, 0.62, 0.78][i] * s, s * 0.05, 0, TAU); g.fill();
  });
  g.globalAlpha = 1;
  star(g, x, base - 1.2 * s, s * 0.11, '#ffd23f', '#b8860b');
}

function streamers(g, w, top, cols) {
  g.lineWidth = 3; g.lineCap = 'round';
  for (let i = 0, x = 8; x < w - 4; x += 15, i++) {
    g.strokeStyle = cols[i % cols.length];
    const l = 14 + (i * 11) % 14;
    g.beginPath(); g.moveTo(x, top + 2);
    for (let y = 0; y <= l; y += 2) g.lineTo(x + Math.sin(y * 0.45 + i) * 3, top + 2 + y);
    g.stroke();
  }
}

function bottle(g, x, base, s) {
  g.fillStyle = '#9aa7b8'; g.strokeStyle = '#4b535e'; g.lineWidth = 1;
  g.beginPath(); g.moveTo(x - s * 0.34, base - s * 0.5); g.lineTo(x + s * 0.34, base - s * 0.5); g.lineTo(x + s * 0.28, base); g.lineTo(x - s * 0.28, base); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#1f5c3a';
  g.beginPath(); g.roundRect(x - s * 0.12, base - s * 1.05, s * 0.24, s * 0.6, s * 0.06); g.fill();
  g.fillStyle = '#ffd23f'; g.fillRect(x - s * 0.07, base - s * 1.22, s * 0.14, s * 0.2);
  g.fillStyle = '#e6eaf3'; g.fillRect(x - s * 0.12, base - s * 0.8, s * 0.24, s * 0.12);
}

function egg(g, x, y, s, [light, dark], i) {
  g.save(); g.translate(x, y); g.rotate((i % 3 - 1) * 0.3);
  g.fillStyle = light; g.strokeStyle = 'rgba(0, 0, 0, 0.2)'; g.lineWidth = 1;
  g.beginPath(); g.ellipse(0, 0, s * 0.75, s, 0, 0, TAU); g.fill(); g.stroke();
  g.strokeStyle = dark; g.lineWidth = Math.max(1, s * 0.18);
  g.beginPath(); for (let k = 0; k <= 6; k++) g.lineTo(-s * 0.7 + k * s * 0.23, k % 2 ? -s * 0.05 : s * 0.15); g.stroke();
  g.restore();
}

function rose(g, x, base, s) {
  g.fillStyle = 'rgba(200, 230, 255, 0.55)'; g.strokeStyle = 'rgba(120, 160, 200, 0.8)'; g.lineWidth = 1;
  g.beginPath(); g.moveTo(x - s * 0.2, base - s * 0.5); g.lineTo(x + s * 0.2, base - s * 0.5); g.lineTo(x + s * 0.15, base); g.lineTo(x - s * 0.15, base); g.closePath(); g.fill(); g.stroke();
  g.strokeStyle = '#2f8f4e'; g.lineWidth = Math.max(1.5, s * 0.06);
  g.beginPath(); g.moveTo(x, base - s * 0.45); g.quadraticCurveTo(x + s * 0.08, base - s * 0.8, x, base - s * 1.05); g.stroke();
  g.fillStyle = '#2f8f4e'; g.beginPath(); g.ellipse(x + s * 0.12, base - s * 0.72, s * 0.12, s * 0.05, -0.6, 0, TAU); g.fill();
  g.fillStyle = '#d61f45';
  g.beginPath(); g.arc(x, base - s * 1.12, s * 0.17, 0, TAU); g.fill();
  g.strokeStyle = '#8f0f2b'; g.lineWidth = 1;
  g.beginPath(); g.arc(x, base - s * 1.12, s * 0.08, 0, Math.PI * 1.5); g.stroke();
}

function pumpkin(g, x, base, s, now) {
  const y = base - s * 0.62;
  lantern(g, x, y, s);
  // its glow flickers a little
  g.globalAlpha = 0.25 + 0.15 * Math.sin(now / 130) * Math.sin(now / 370);
  g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(x, y, s * 0.3, 0, TAU); g.fill();
  g.globalAlpha = 1;
}

function banana(g, x, base, s) {
  g.fillStyle = '#ffd84d'; g.strokeStyle = '#a07a10'; g.lineWidth = 1;
  for (const a of [-0.9, 0, 0.9]) {
    g.save(); g.translate(x, base - s * 0.15); g.rotate(a);
    g.beginPath(); g.ellipse(0, -s * 0.45, s * 0.16, s * 0.5, 0, 0, TAU); g.fill(); g.stroke();
    g.restore();
  }
  g.fillStyle = '#7a5a10'; g.beginPath(); g.arc(x, base - s * 0.15, s * 0.12, 0, TAU); g.fill();
}

/** A bat (Halloween's bees): at (x, y), size s, its wings by the clock. */
export function drawBat(g, x, y, s, now) {
  const flap = Math.sin(now / 55);
  g.save(); g.translate(x, y);
  g.fillStyle = '#2a2233';
  for (const side of [-1, 1]) {
    g.beginPath(); g.moveTo(0, 0);
    g.quadraticCurveTo(side * s * 0.7, -s * (0.6 + 0.4 * flap), side * s * 1.3, -s * 0.1 * flap);
    g.quadraticCurveTo(side * s * 1.0, s * 0.05, side * s * 0.85, s * 0.25);
    g.quadraticCurveTo(side * s * 0.6, s * 0.1, side * s * 0.4, s * 0.3);
    g.quadraticCurveTo(side * s * 0.25, s * 0.1, 0, s * 0.2);
    g.closePath(); g.fill();
  }
  g.beginPath(); g.ellipse(0, 0, s * 0.3, s * 0.36, 0, 0, TAU); g.fill();
  for (const side of [-1, 1]) { g.beginPath(); g.moveTo(side * s * 0.12, -s * 0.25); g.lineTo(side * s * 0.22, -s * 0.52); g.lineTo(side * s * 0.25, -s * 0.2); g.fill(); }
  g.fillStyle = '#ffcf3f'; for (const side of [-1, 1]) { g.beginPath(); g.arc(side * s * 0.1, -s * 0.08, s * 0.05, 0, TAU); g.fill(); }
  g.restore();
}

/** What trails behind a bee on its way: sparkles at New Year, hearts on Valentine's Day (nothing else). */
export function drawTrail(g, deco, x, y, s, now, i) {
  if (deco === 'newyear') { g.globalAlpha = 0.8; star(g, x, y, s * 0.35, '#ffe08a', '#c9962c'); g.globalAlpha = 1; }
  else if (deco === 'valentine') { heart(g, x, y, s * 0.35); g.fillStyle = i % 2 ? '#ff7eb6' : '#e0435e'; g.fill(); }
  else if (deco === 'christmas') snowflake(g, x, y, s * 0.3, now / 400 + i);
}
