// Canvas drawing of the tiles, boxes and player, shared by the board and the tutorial illustrations.
// `ctx` is the context currently drawn on: the board sets it with use() before every frame.
import { onThemeChange, theme } from '../../shared/theme';
import { crateExtras, floorExtras, holidayBox, outfitBack, outfitFront, wallDrift, wallExtras, wallSnow } from './holiday-paint.js';

let ctx = null;
export const use = (c) => { ctx = c; };
// The animation clock (ms) for tiles that move on their own (teleporters, belts, keys, targets); the tutorial
// illustrations keep it at 0, a still picture.
let T = 0;
export const setClock = (ms) => { T = ms; };
// Canvas pixels per CSS pixel: the screen's, but at most 2. A phone's 3x makes 2.25 times the pixels of 2x for a
// difference hardly anyone sees, and every frame has to fill them.
export const pixelRatio = () => Math.min(2, window.devicePixelRatio || 1);

// Glows (shadowBlur) cost Chromium up to 40% of a frame (/crates/bench measures it), while copying a picture costs
// it almost nothing. So a glowing part is drawn once into a small picture of its own and copied from then
// on: cached(key, cx, cy, half, paint) shows what paint() draws within `half` of (cx, cy), glow included, in the
// current coordinates. paint draws as it would on the board (with ctx, at cx, cy). key names everything else that
// changes the picture (colour, the blur rounded to whole pixels, ...); null draws directly, for a state that changes
// every frame (a door opening). A picture drawn somewhere else is the same picture moved, so a key may ignore where.
// Whether to use the pictures at all depends on the browser. Chromium and Firefox copy them fast, and a frame takes
// 20-40% less. Safari's engine (WebKit, in every browser on an iPhone) draws glows fast but copies small canvases
// slowly: 10-20% slower with them, so it draws directly. /crates/bench compares both on any device.
export const glowModes = ['direct', 'canvas'];
const webkit = typeof navigator !== 'undefined' && /AppleWebKit\//.test(navigator.userAgent) && !/Chrome\/|Chromium\//.test(navigator.userAgent);
export const defaultGlowMode = webkit ? 'direct' : 'canvas';
let glowMode = defaultGlowMode;
export function setGlowMode(mode) { glowMode = mode; forgetGlows(); }
// Crates (drawBox) have a switch of their own: a picture of a whole crate replaces some fifteen shapes, not one glow,
// so it may pay off where the glows do not. Chromium: 12 crates about 70% cheaper. iPhone (Safari 27, dpr 2): 12
// crates 3.49 ms drawn, 2.99 as pictures, but level 534 (six boxes, as most levels) 2.64 drawn, 3.05-3.32 as pictures,
// so WebKit draws them. Pictures kept as images (a PNG data URL in an <img>) were slower still there (3.20 ms).
export const defaultCrateMode = defaultGlowMode;
let crateMode = defaultCrateMode;
export function setCrateMode(mode) { crateMode = mode; forgetGlows(); }
const glows = new Map(); // id -> canvas, or null (no canvas: draw directly)
let glowPixels = 0;
function forgetGlows() { glows.clear(); glowPixels = 0; }
function cached(key, cx, cy, half, paint, mode = glowMode) {
  const dpr = pixelRatio(), size = Math.ceil(2 * half * dpr);
  if (key === null || !size || mode === 'direct') { paint(); return; }
  const id = `${key}|${size}|${dpr}|${DECO}`; // (plain help scenes run beside a dressed level)
  let pic = glows.get(id);
  if (pic === undefined) {
    if (glowPixels > 8e6) forgetGlows(); // about 32 MB: start over (sizes changed a lot)
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    pic = g ? c : null; // no canvas (tests): draw directly
    if (g) {
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.translate(half - cx, half - cy);
      const main = ctx;
      ctx = g;
      try { paint(); } finally { ctx = main; }
      glowPixels += size * size;
    }
    glows.set(id, pic);
  }
  if (pic) ctx.drawImage(pic, cx - half, cy - half, size / dpr, size / dpr);
  else paint();
}
// How far a glow of `blur` (device pixels, as shadowBlur takes it) reaches, in canvas units, rounded up to whole ones
// (so that a picture of a tile stays on whole pixels).
const reach = (blur) => Math.ceil((1.5 * blur) / pixelRatio()) + 1;

// The room (floor, walls and what is cut into them) in each theme. The pieces on it look the same in both; only the
// target and the laser get deeper colours on the light floor, where the dark theme's glow would fade into it.
const ROOMS = {
  dark: {
    floor: ['#2a3247', '#272e42'], floorLit: 'rgba(255, 255, 255, 0.035)', floorShade: 'rgba(0, 0, 0, 0.16)', speck: 'rgba(255, 255, 255, 0.04)',
    wallTop: ['#4e5878', '#3f4764'], seam: 'rgba(20, 24, 40, 0.28)', wallSpeck: 'rgba(255, 255, 255, 0.06)',
    rim: '#76819f', rimSide: 'rgba(118, 129, 159, 0.45)', rimDark: 'rgba(25, 29, 46, 0.55)', wallFront: ['#323955', '#21263a'],
    shade: '5, 7, 14', shadeA: [0.5, 0.35, 0.2], shadow: '0, 0, 0', shadowK: 1,
    recess: '#131722', recessLip: 'rgba(255, 255, 255, 0.09)', holeWall: ['#323a52', '#141824'],
    crumb: [['#434a5f', '#353b4d'], ['#3b4155', '#2f3445'], ['#474e62', '#383e50'], ['#363c4f', '#2b3040'], ['#3f4659', '#323749']],
    crumbVoid: ['#07090e', '#1b2030', '#05070c'],
    ice: [['#3b7398', '#376d90'], ['#295a7a', '#265574']], iceLit: 'rgba(220, 245, 255, 0.35)', iceShade: 'rgba(10, 30, 50, 0.35)',
    iceCrack: 'rgba(200, 240, 255, 0.55)', iceSpeck: 'rgba(255, 255, 255, 0.5)',
    doorOpen: ['#2a3044', '#20253a'], doorSlot: '#0c0f17', barOff: ['#1c2130', '#151926'],
    target: '#ffb547', halo: 0.16, beam: ['rgba(255, 77, 94, 0.18)', 'rgba(255, 77, 94, 0.55)', '#ffd0d5'],
  },
  light: {
    floor: ['#dfe3ec', '#d8dde8'], floorLit: 'rgba(255, 255, 255, 0.6)', floorShade: 'rgba(60, 72, 105, 0.13)', speck: 'rgba(60, 72, 105, 0.07)',
    wallTop: ['#8c97b3', '#7c87a4'], seam: 'rgba(40, 48, 75, 0.22)', wallSpeck: 'rgba(255, 255, 255, 0.14)',
    rim: '#b3bcd2', rimSide: 'rgba(179, 188, 210, 0.6)', rimDark: 'rgba(40, 48, 75, 0.35)', wallFront: ['#5f6a88', '#4b5572'],
    shade: '45, 55, 90', shadeA: [0.3, 0.2, 0.12], shadow: '35, 45, 75', shadowK: 0.75,
    recess: '#7e88a2', recessLip: 'rgba(255, 255, 255, 0.5)', holeWall: ['#5f6a88', '#20263a'],
    crumb: [['#cfd5e1', '#bfc6d5'], ['#c7cddb', '#b7bfcf'], ['#d3d9e4', '#c3cad8'], ['#c2c9d7', '#b1b9ca'], ['#cbd1de', '#bbc3d2']],
    crumbVoid: ['#2c3347', '#4a5470', '#262c3e'],
    ice: [['#bfe3f7', '#b8def4'], ['#93c6e6', '#8cc0e2']], iceLit: 'rgba(255, 255, 255, 0.8)', iceShade: 'rgba(40, 100, 150, 0.35)',
    iceCrack: 'rgba(255, 255, 255, 0.9)', iceSpeck: 'rgba(255, 255, 255, 0.9)',
    doorOpen: ['#9aa4bd', '#8590ab'], doorSlot: '#59637e', barOff: ['#7d88a4', '#6b7592'],
    target: '#f08c00', halo: 0.26, beam: ['rgba(230, 40, 60, 0.18)', 'rgba(230, 40, 60, 0.7)', '#ffe6e9'],
  },
};
let R = ROOMS[theme()];
onThemeChange((t) => { R = ROOMS[t]; forgetGlows(); });
/** The colours of the room in the theme shown now. */
export const room = () => R;

// The holiday the board is decorated for (null: none), the outfit the player wears (null: none) and whether a
// Christmas outfit comes with its scarf. Set before a level is drawn (the walls and floor are drawn once per level).
let DECO = null, OUTFIT = null, SCARF = false;
export function setDeco(holiday, outfit, scarf = false) {
  DECO = holiday; OUTFIT = outfit; SCARF = scarf;
}
/** The holiday the board is decorated for, or null. */
export const deco = () => DECO;
/** The outfit the player wears, or null. */
export const outfit = () => OUTFIT;
/**
 * Draws on another canvas, the player in `outfit` (null: none), and leaves everything as it was: a picture of him may
 * be painted while a level runs.
 */
export function aside(canvas, outfit, draw) {
  const was = [ctx, OUTFIT, SCARF];
  ctx = canvas; OUTFIT = outfit; SCARF = false;
  try { draw(); } finally { [ctx, OUTFIT, SCARF] = was; }
}
/** Draws a picture dressed up as setDeco says and leaves the looks as they were: a level may be on the screen. */
export function dressedAs(holiday, outfit, scarf, draw) {
  const was = [DECO, OUTFIT, SCARF];
  setDeco(holiday, outfit, scarf);
  try { return draw(); } finally { setDeco(...was); }
}
// what holiday-paint.js draws with
const kit = {
  get ctx() { return ctx; }, get T() { return T; },
  cached: (...a) => cached(...a), reach: (b) => reach(b), mix: (a, b, f) => mix(a, b, f), hash: (x, y, z) => hash(x, y, z),
};

const BOX = [['#c98a47', '#7d4c1d'], ['#e35d6a', '#8f2633'], ['#4f9bff', '#1f5aa8'], ['#a97cff', '#5f3bb0']];
const ID_COL = ['#ffb547', '#38d0e0', '#ff7eb6'];
export const idColor = (id) => ID_COL[id % 3];
export const boxColor = (col) => BOX[col][0];
// a small stable pseudo-random number (0-1) per cell, for texture that does not flicker
const hash = (x, y, s = 0) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };

// Neighbour bits for drawWall: which sides are wall too.
export const W_UP = 1, W_DOWN = 2, W_LEFT = 4, W_RIGHT = 8;

// A wall block seen slightly from the front: a light top face and, where the cell below is open, a darker front face
// with brick seams. Neighbouring walls merge into one mass; `nb` says which sides are wall (W_* bits).
// A wall; `snow`: false where the renderer draws its Christmas snow itself (drawWallSnow), in front of what stands
// behind the wall.
export function drawWall(px, py, t, nb = 0, snow = true) {
  wallBase(px, py, t, nb);
  if (DECO) wallExtras(kit, DECO, px, py, t, nb, nb & W_DOWN ? 0 : t * 0.26);
  if (snow) drawWallSnow(px, py, t, nb);
}

// At Christmas, snow on the open top edge of a wall.
export function drawWallSnow(px, py, t, nb) {
  if (DECO === 'christmas' && !(nb & W_UP)) wallSnow(kit, px, py, t, nb);
}
function wallBase(px, py, t, nb) {
  const x = Math.round(px / t), y = Math.round(py / t);
  const lip = nb & W_DOWN ? 0 : t * 0.26;
  const top = ctx.createLinearGradient(0, py, 0, py + t);
  top.addColorStop(0, R.wallTop[0]); top.addColorStop(1, R.wallTop[1]);
  ctx.fillStyle = top;
  ctx.fillRect(px, py, t, t - lip);
  // slab seams between neighbouring wall cells and a few specks of stone
  ctx.fillStyle = R.seam;
  if (nb & W_LEFT) ctx.fillRect(px, py, Math.max(1, t * 0.025), t - lip);
  if (nb & W_UP) ctx.fillRect(px, py, t, Math.max(1, t * 0.025));
  ctx.fillStyle = R.wallSpeck;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.arc(px + t * (0.15 + 0.7 * hash(x, y, i)), py + (t - lip) * (0.15 + 0.7 * hash(y, x, i + 3)), t * 0.035, 0, Math.PI * 2); ctx.fill();
  }
  // rim light on the open edges
  ctx.fillStyle = R.rim;
  if (!(nb & W_UP)) ctx.fillRect(px, py, t, Math.max(1.5, t * 0.05));
  ctx.fillStyle = R.rimSide;
  if (!(nb & W_LEFT)) ctx.fillRect(px, py, Math.max(1, t * 0.04), t - lip);
  ctx.fillStyle = R.rimDark;
  if (!(nb & W_RIGHT)) ctx.fillRect(px + t - Math.max(1, t * 0.04), py, Math.max(1, t * 0.04), t - lip);
  if (!lip) return;
  const front = ctx.createLinearGradient(0, py + t - lip, 0, py + t);
  front.addColorStop(0, R.wallFront[0]); front.addColorStop(1, R.wallFront[1]);
  ctx.fillStyle = front;
  ctx.fillRect(px, py + t - lip, t, lip);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.fillRect(px, py + t - lip, t, Math.max(1, t * 0.03));
  ctx.fillRect(px + t * ((x % 2) ? 0.3 : 0.7), py + t - lip, Math.max(1, t * 0.03), lip);
}

// What a holiday puts on a plain floor tile (no target, nothing on it): cobwebs, grass, confetti. `wb`: which
// neighbours are walls (W_* bits).
export function drawFloorDeco(px, py, t, x, y, wb) {
  if (DECO) floorExtras(kit, DECO, px, py, t, x, y, wb);
}

// At Christmas, snow at the foot of a wall, on the floor tile below it: drawn over the tile's target, paint or exit.
export function drawWallDrift(px, py, t, x, y) {
  if (DECO === 'christmas') wallDrift(kit, px, py, t, x, y);
}

// A floor tile: a slightly bevelled slab, checkered, with a speck or two.
export function drawFloor(px, py, t, x, y) {
  ctx.fillStyle = R.floor[(x + y) % 2 ? 0 : 1];
  ctx.fillRect(px, py, t, t);
  ctx.fillStyle = R.floorLit;
  ctx.fillRect(px, py, t, Math.max(1, t * 0.03));
  ctx.fillRect(px, py, Math.max(1, t * 0.03), t);
  ctx.fillStyle = R.floorShade;
  ctx.fillRect(px, py + t - Math.max(1, t * 0.03), t, Math.max(1, t * 0.03));
  ctx.fillRect(px + t - Math.max(1, t * 0.03), py, Math.max(1, t * 0.03), t);
  if (hash(x, y) > 0.55) {
    ctx.fillStyle = R.speck;
    ctx.beginPath(); ctx.arc(px + t * (0.2 + 0.6 * hash(x, y, 1)), py + t * (0.2 + 0.6 * hash(x, y, 2)), t * 0.05, 0, Math.PI * 2); ctx.fill();
  }
}

// The soft shadow walls cast onto a floor tile (`nb` W_* bits: which neighbours are wall).
export function drawWallShadow(px, py, t, nb) {
  if (nb & W_UP) {
    const g = ctx.createLinearGradient(0, py, 0, py + t * 0.4);
    g.addColorStop(0, `rgba(${R.shade}, ${R.shadeA[0]})`); g.addColorStop(1, `rgba(${R.shade}, 0)`);
    ctx.fillStyle = g; ctx.fillRect(px, py, t, t * 0.4);
  }
  if (nb & W_LEFT) {
    const g = ctx.createLinearGradient(px, 0, px + t * 0.22, 0);
    g.addColorStop(0, `rgba(${R.shade}, ${R.shadeA[1]})`); g.addColorStop(1, `rgba(${R.shade}, 0)`);
    ctx.fillStyle = g; ctx.fillRect(px, py, t * 0.22, t);
  }
  if (nb & W_RIGHT) {
    const g = ctx.createLinearGradient(px + t, 0, px + t * 0.85, 0);
    g.addColorStop(0, `rgba(${R.shade}, ${R.shadeA[2]})`); g.addColorStop(1, `rgba(${R.shade}, 0)`);
    ctx.fillStyle = g; ctx.fillRect(px + t * 0.85, py, t * 0.15, t);
  }
}

// Ice. `nb` (W_* bits): which neighbours are ice too; the frosted bevel runs only round the outside of a patch.
export function drawIce(px, py, t, k, nb = 0) {
  const g = ctx.createLinearGradient(px, py, px + t, py + t);
  g.addColorStop(0, R.ice[0][k % 2 ? 0 : 1]); g.addColorStop(1, R.ice[1][k % 2 ? 0 : 1]);
  ctx.fillStyle = g;
  ctx.fillRect(px, py, t, t);
  const e = Math.max(1, t * 0.04);
  ctx.fillStyle = R.iceLit;
  if (!(nb & W_UP)) ctx.fillRect(px, py, t, e);
  if (!(nb & W_LEFT)) ctx.fillRect(px, py, e, t);
  ctx.fillStyle = R.iceShade;
  if (!(nb & W_DOWN)) ctx.fillRect(px, py + t - e, t, e);
  if (!(nb & W_RIGHT)) ctx.fillRect(px + t - e, py, e, t);
  ctx.strokeStyle = R.iceCrack;
  ctx.lineWidth = Math.max(1.5, t * 0.045);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(px + t * 0.2, py + t * 0.45); ctx.lineTo(px + t * 0.45, py + t * 0.2);
  ctx.moveTo(px + t * 0.5, py + t * 0.8); ctx.lineTo(px + t * 0.8, py + t * 0.5);
  ctx.stroke();
  // frost specks
  ctx.fillStyle = R.iceSpeck;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(px + t * (0.15 + 0.7 * hash(k, i, 5)), py + t * (0.15 + 0.7 * hash(i, k, 6)), t * 0.018, 0, Math.PI * 2); ctx.fill(); }
  if (!T) return;
  // a glint that sweeps over every ice tile of the board as one band (a line x + y = pos in board pixels), every 7 s
  const pos = ((T % 7000) / 7000) * 3200 - 300, d = px + py + t - pos;
  if (Math.abs(d) > t * 1.3) return;
  ctx.save();
  ctx.beginPath(); ctx.rect(px, py, t, t); ctx.clip();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = t * 0.22;
  ctx.beginPath(); ctx.moveTo(pos - py + t, py - t); ctx.lineTo(pos - py - t * 2, py + t * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = t * 0.05;
  ctx.beginPath(); ctx.moveTo(pos - py + t * 1.25, py - t); ctx.lineTo(pos - py - t * 1.75, py + t * 2); ctx.stroke();
  ctx.restore();
}

// ---- shared shapes: things sunk into the floor and things that stand on it ----
const rr = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };
const dark = (c, f = 0.5) => mix(c, '#000000', f);
const light = (c, f = 0.35) => mix(c, '#ffffff', f);

// A recess in the floor: dark, shaded from its far (top) edge, with a lit near lip.
function recess(x, y, w, h, r, fill = R.recess) {
  rr(x, y, w, h, r);
  ctx.fillStyle = fill; ctx.fill();
  ctx.save(); ctx.clip();
  const g = ctx.createLinearGradient(0, y, 0, y + h * 0.5);
  g.addColorStop(0, 'rgba(0, 0, 0, 0.55)'); g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  ctx.restore();
  ctx.strokeStyle = R.recessLip;
  ctx.lineWidth = Math.max(1, h * 0.035);
  ctx.beginPath(); ctx.moveTo(x + r, y + h - ctx.lineWidth / 2); ctx.lineTo(x + w - r, y + h - ctx.lineWidth / 2); ctx.stroke();
}

// A soft contact shadow on the floor under something standing there.
function floorShadow(cx, cy, rx, ry, a = 0.35) {
  ctx.fillStyle = `rgba(${R.shadow}, ${a * R.shadowK})`;
  ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
}

// A four-pointed glint.
function glint(cx, cy, r, alpha = 1) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, q = i % 2 ? r * 0.22 : r; ctx.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); }
  ctx.closePath(); ctx.fill();
  ctx.restore();
}
// 0-1, for a glint that flashes now and then (seed spreads them out)
const flash = (seed, every = 3200) => {
  if (!T) return 0;
  const p = ((T + seed * 977) % every) / 400;
  return p < 1 ? Math.sin(Math.PI * p) : 0;
};

// One-way gate in direction dir (engine direction index), like the swing barriers at a shop's way in: a ribbed mat with
// a green arrow, chrome rails along both sides, and a pair of pinball flippers at the way in and at the way out that
// only swing in the arrow's direction (drawGateFlippers, drawn after this). `flash` (0-1) tints the arrow red (someone pushed against it). The parts are laid out along the
// arrow and turned with it; light and shadows stay as on the screen (from above, shadows fall down).
export function drawGate(px, py, t, dir, flash = 0) {
  if (!flash) { cached(`gate|${dir}|${t}`, px + t / 2, py + t / 2, Math.ceil(t * 0.62), () => paintGate(px, py, t, dir, 0)); return; }
  paintGate(px, py, t, dir, flash);
}
const GATE_E = 0.36, GATE_V = 0.42; // where the flippers hang (along the arrow) and the rails run (across it)
const GATE_REST = 0.22; // the flippers' angle when shut (radians from straight across)
// (u, v) on a gate's cell -> canvas point: u along the arrow of direction dir, v across it (both -0.5-0.5)
const gateAt = (px, py, t, dir) => {
  const [dx, dy] = [[0, -1], [0, 1], [-1, 0], [1, 0]][dir], cx = px + t / 2, cy = py + t / 2;
  return (u, v) => [cx + (u * dx - v * dy) * t, cy + (u * dy + v * dx) * t];
};
function paintGate(px, py, t, dir, flash) {
  const [dx, dy] = [[0, -1], [0, 1], [-1, 0], [1, 0]][dir];
  const cx = px + t / 2, cy = py + t / 2;
  const at = gateAt(px, py, t, dir);
  const lw = (f) => Math.max(1, t * f);
  ctx.save();
  // the mat, ribbed across the way through
  const m = t * 0.06;
  rr(px + m, py + m, t - 2 * m, t - 2 * m, t * 0.05);
  ctx.fillStyle = '#1d2231'; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)'; ctx.lineWidth = lw(0.03);
  ctx.beginPath();
  for (let k = -0.38; k <= 0.39; k += 0.095) { const [a, b] = at(k, -0.44), [c, d] = at(k, 0.44); ctx.moveTo(a, b); ctx.lineTo(c, d); }
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)'; ctx.lineWidth = lw(0.02); ctx.stroke();
  // the painted arrow
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(Math.atan2(dy, dx));
  ctx.fillStyle = flash > 0 ? `rgba(${Math.round(110 + 145 * flash)}, ${Math.round(220 - 130 * flash)}, ${Math.round(140 - 40 * flash)}, ${0.55 + 0.25 * flash})` : 'rgba(110, 220, 140, 0.55)';
  ctx.beginPath();
  ctx.moveTo(t * 0.2, 0); ctx.lineTo(t * 0.03, -t * 0.15); ctx.lineTo(t * 0.03, -t * 0.06); ctx.lineTo(-t * 0.17, -t * 0.06);
  ctx.lineTo(-t * 0.17, t * 0.06); ctx.lineTo(t * 0.03, t * 0.06); ctx.lineTo(t * 0.03, t * 0.15); ctx.closePath();
  ctx.fill();
  ctx.restore();
  // the side rails: chrome tubes with their shadows
  const V = GATE_V;
  ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    const [x0, y0] = at(-0.46, s * V), [x1, y1] = at(0.46, s * V), w = lw(0.06), hl = lw(0.009);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)'; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(x0, y0 + t * 0.035); ctx.lineTo(x1, y1 + t * 0.035); ctx.stroke();
    ctx.strokeStyle = '#8d97b3';
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.strokeStyle = '#e6ecff'; ctx.lineWidth = lw(0.023);
    ctx.beginPath(); ctx.moveTo(x0, y0 - hl); ctx.lineTo(x1, y1 - hl); ctx.stroke();
  }
  // small green chevrons on the rails, pointing along the arrow: they show the way even with a box in the gate
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (const s of [-1, 1]) for (const u of [-0.13, 0, 0.13]) {
    const [ax, ay] = at(u - 0.035, s * V - 0.045), [bx, by] = at(u + 0.025, s * V), [cx2, cy2] = at(u - 0.035, s * V + 0.045);
    ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(cx2, cy2);
  }
  ctx.strokeStyle = 'rgba(14, 40, 24, 0.85)'; ctx.lineWidth = lw(0.04); ctx.stroke();
  ctx.strokeStyle = '#6fe39a'; ctx.lineWidth = lw(0.02); ctx.stroke();
  ctx.restore();
}
// The flippers of a one-way gate (see drawGate). `entry` / `exit` (-1-1) say how far each pair is swung: 1 open along
// the rails, 0 shut (meeting in a shallow chevron that points along the arrow), below 0 pushed the wrong way against
// their stop.
export function drawGateFlippers(px, py, t, dir, entry = 0, exit = 0) {
  const still = (v) => v === 0 || v === 1;
  if (still(entry) && still(exit)) cached(`flip|${dir}|${t}|${entry}${exit}`, px + t / 2, py + t / 2, Math.ceil(t * 0.62), () => paintFlippers(px, py, t, dir, entry, exit));
  else paintFlippers(px, py, t, dir, entry, exit);
}
function paintFlippers(px, py, t, dir, entry, exit) {
  const at = gateAt(px, py, t, dir), V = GATE_V;
  // a pair on their pivots at u: `open` swings them on along the arrow (up to about 80 degrees), a push the wrong way
  // flattens them against their stop
  const pair = (u, open) => {
    const ang = GATE_REST + (open >= 0 ? open * 1.2 : Math.max(-1, open) * 0.4);
    const len = (V - 0.02) / Math.cos(GATE_REST);
    for (const s of [-1, 1]) flipper(at(u, s * V), at(u + Math.sin(ang) * len, s * V - s * Math.cos(ang) * len), t);
  };
  pair(-GATE_E, entry);
  pair(GATE_E, exit);
}
// A pinball flipper from its pivot a to its tip b (canvas points): a tapered white bat, round at both ends, in a green
// rubber ring, on a chrome pivot bolt.
function flipper([ax, ay], [bx, by], t) {
  const d = Math.hypot(bx - ax, by - ay), ra = t * 0.095, rb = t * 0.045, th = Math.acos((ra - rb) / d);
  const shape = (r0, r1) => { ctx.beginPath(); ctx.arc(0, 0, r0, th, -th); ctx.arc(d, 0, r1, -th, th); ctx.closePath(); };
  const rot = Math.atan2(by - ay, bx - ax);
  ctx.save();
  ctx.translate(ax, ay + t * 0.045); ctx.rotate(rot); // the shadow, straight down
  shape(ra, rb); ctx.fillStyle = 'rgba(0, 0, 0, 0.4)'; ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(ax, ay); ctx.rotate(rot);
  shape(ra, rb); ctx.fillStyle = '#1f7a40'; ctx.fill(); // the rubber ring
  const i = t * 0.02;
  ctx.translate(d * 0.02, 0); ctx.scale(0.97, 1);
  shape(ra - i, rb - i);
  const g = ctx.createLinearGradient(0, -ra, 0, ra); // the plastic bat, lit along one edge
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.45, '#e9edf7'); g.addColorStop(1, '#9fa8c0');
  ctx.fillStyle = g; ctx.fill();
  ctx.restore();
  const r = t * 0.034, gb = ctx.createRadialGradient(ax - r * 0.4, ay - r * 0.4, r * 0.1, ax, ay, r); // the pivot bolt
  gb.addColorStop(0, '#ffffff'); gb.addColorStop(0.5, '#aab3cc'); gb.addColorStop(1, '#565f7a');
  ctx.fillStyle = gb; ctx.beginPath(); ctx.arc(ax, ay, r, 0, Math.PI * 2); ctx.fill();
}

// A hole: a pit with its far wall visible and darkness at the bottom. `nb` (W_* bits): neighbouring open holes, which
// join it into one trench.
export function drawHole(px, py, t, nb = 0) {
  const up = nb & W_UP, dn = nb & W_DOWN, lf = nb & W_LEFT, rt = nb & W_RIGHT;
  const m = t * 0.06, r = t * 0.16;
  const x = px + (lf ? 0 : m), y = py + (up ? 0 : m), w = t - (lf ? 0 : m) - (rt ? 0 : m), h = t - (up ? 0 : m) - (dn ? 0 : m);
  const radii = [up || lf ? 0 : r, up || rt ? 0 : r, dn || rt ? 0 : r, dn || lf ? 0 : r];
  rr(x, y, w, h, radii);
  ctx.fillStyle = '#05070c'; ctx.fill();
  ctx.save(); ctx.clip();
  if (!up) {
    const wall = ctx.createLinearGradient(0, y, 0, y + t * 0.52);
    wall.addColorStop(0, R.holeWall[0]); wall.addColorStop(0.6, R.holeWall[1]); wall.addColorStop(1, 'rgba(5, 7, 12, 0)');
    ctx.fillStyle = wall; ctx.fillRect(x, y, w, t * 0.52);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)'; // brick seams in the far wall
    ctx.fillRect(x, y + t * 0.15, w, Math.max(1, t * 0.02));
    for (const f of [0.3, 0.7]) ctx.fillRect(px + t * f, y, Math.max(1, t * 0.02), t * 0.15);
  }
  const g = ctx.createRadialGradient(px + t / 2, py + t * 0.68, 0, px + t / 2, py + t * 0.68, t * 0.55);
  g.addColorStop(0, 'rgba(0, 0, 0, 0.9)'); g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  ctx.restore();
  ctx.lineWidth = Math.max(1, t * 0.035);
  if (!dn) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.beginPath(); ctx.moveTo(x + (lf ? 0 : r), y + h); ctx.lineTo(x + w - (rt ? 0 : r), y + h); ctx.stroke();
  }
}

// Crumbling floor that is still whole: a floor tile cracked into loose plates, dark gaps between them. `shake` (0-1)
// rattles the plates while someone stands on it.
const CRUMB_PLATES = [
  [[0.03, 0.03], [0.55, 0.03], [0.47, 0.37], [0.03, 0.29]],
  [[0.55, 0.03], [0.97, 0.03], [0.97, 0.45], [0.63, 0.53], [0.47, 0.37]],
  [[0.03, 0.29], [0.47, 0.37], [0.63, 0.53], [0.4, 0.7], [0.03, 0.62]],
  [[0.63, 0.53], [0.97, 0.45], [0.97, 0.97], [0.58, 0.97], [0.4, 0.7]],
  [[0.03, 0.62], [0.4, 0.7], [0.58, 0.97], [0.03, 0.97]],
];
function crumbPlate(px, py, t, pts, i, shrink, dx, dy, shade) {
  const cx = pts.reduce((a, q) => a + q[0], 0) / pts.length, cy = pts.reduce((a, q) => a + q[1], 0) / pts.length;
  const at = ([a, b]) => [px + (cx + (a - cx) * shrink) * t + dx, py + (cy + (b - cy) * shrink) * t + dy];
  ctx.beginPath();
  pts.forEach((q, j) => { const [X, Y] = at(q); if (j) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); });
  ctx.closePath();
  const g = ctx.createLinearGradient(0, py + (cy - 0.3) * t, 0, py + (cy + 0.3) * t);
  // the floor's own slate, a little warmer, each piece tipped at its own angle
  const base = R.crumb[i];
  g.addColorStop(0, mix(base[0], '#000000', shade)); g.addColorStop(1, mix(base[1], '#000000', shade));
  ctx.fillStyle = g; ctx.fill();
  ctx.save(); ctx.clip(); // a lit upper edge and a dark lower edge on each piece
  ctx.lineWidth = Math.max(1, t * 0.035);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)'; ctx.translate(t * 0.012, t * 0.012); ctx.stroke();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)'; ctx.translate(-t * 0.024, -t * 0.024); ctx.stroke();
  ctx.restore();
}
export function drawCrumble(px, py, t, shake = 0) {
  ctx.save();
  ctx.fillStyle = R.crumbVoid[0]; // the void under the cracks
  ctx.fillRect(px, py, t, t);
  // the gaps glow faintly from far below, so they read as depth rather than paint
  const deep = ctx.createRadialGradient(px + t / 2, py + t / 2, 0, px + t / 2, py + t / 2, t * 0.7);
  deep.addColorStop(0, R.crumbVoid[1]); deep.addColorStop(1, R.crumbVoid[2]);
  ctx.fillStyle = deep; ctx.fillRect(px + t * 0.02, py + t * 0.02, t * 0.96, t * 0.96);
  const sink = [0, 0.03, 0.015, 0.05, 0.025]; // pieces that have already sagged a little
  CRUMB_PLATES.forEach((pts, i) => {
    const j = shake && T ? Math.sin(T / 28 + i * 2.1) * t * 0.014 * shake : 0;
    crumbPlate(px, py, t, pts, i, 0.86 - sink[i], j, j * 0.6 + sink[i] * t * 0.6, sink[i] * 4);
  });
  ctx.fillStyle = 'rgba(160, 170, 195, 0.25)'; // loose grit on the pieces
  for (const [a, b] of [[0.3, 0.16], [0.78, 0.25], [0.2, 0.5], [0.8, 0.8], [0.25, 0.85]]) { ctx.beginPath(); ctx.arc(px + a * t, py + b * t, t * 0.018, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}
// Crumbling floor giving way (p 0-1): its plates drop into the hole and fade.
export function drawCrumbleFalling(px, py, t, p) {
  ctx.save();
  ctx.beginPath(); ctx.rect(px, py, t, t); ctx.clip();
  CRUMB_PLATES.forEach((pts, i) => {
    const q = Math.max(0, Math.min(1, p * 1.4 - i * 0.08));
    ctx.globalAlpha = 1 - q;
    crumbPlate(px, py, t, pts, i, 0.9 * (1 - 0.55 * q), 0, q * q * t * 0.25, 0.5 * q);
  });
  ctx.restore();
}

// A filled hole: the lid of the box that fell in (in its colour), sunk a little below the floor.
export function drawFilled(px, py, t, col = 0) {
  const [lc, dc] = BOX[col] ?? BOX[0];
  const m = t * 0.06, x = px + m, y = py + m, w = t - 2 * m, i = t * 0.05;
  rr(x, y, w, w, t * 0.14); ctx.fillStyle = '#0a0d14'; ctx.fill();
  const g = ctx.createLinearGradient(0, y, 0, y + w);
  g.addColorStop(0, mix(lc, '#000000', 0.25)); g.addColorStop(1, mix(lc, dc, 0.55));
  rr(x + i, y + i * 1.4, w - 2 * i, w - i * 2.4, t * 0.1); ctx.fillStyle = g; ctx.fill();
  const bx = x + i, by = y + i * 1.4, bw = w - 2 * i, bh = w - i * 2.4, f = t * 0.11;
  ctx.save();
  ctx.strokeStyle = mix(dc, '#000000', 0.25); ctx.lineWidth = Math.max(1.5, t * 0.05); ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.roundRect(bx + f, by + f, bw - 2 * f, bh - 2 * f, t * 0.04); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(bx + f, by + bh - f); ctx.lineTo(bx + bw - f, by + f); ctx.stroke();
  ctx.fillStyle = 'rgba(255, 240, 220, 0.35)';
  for (const [ox, oy] of [[f * 0.5, f * 0.5], [bw - f * 0.5, f * 0.5], [f * 0.5, bh - f * 0.5], [bw - f * 0.5, bh - f * 0.5]]) { ctx.beginPath(); ctx.arc(bx + ox, by + oy, t * 0.022, 0, Math.PI * 2); ctx.fill(); }
  // the hole's rim throws a shadow onto the lid's top edge
  const sh = ctx.createLinearGradient(0, by, 0, by + t * 0.12);
  sh.addColorStop(0, 'rgba(0, 0, 0, 0.5)'); sh.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = sh; ctx.fillRect(bx, by, bw, t * 0.12);
  ctx.restore();
}

// A pressure plate: a coloured button in a socket. Up, it stands proud; held down, it sinks flush and lights up.
export function drawPlate(px, py, t, id, pressed) {
  const col = ID_COL[id], m = t * 0.17, x = px + m, y = py + m, w = t - 2 * m, r = t * 0.12;
  ctx.save();
  recess(x - t * 0.05, y - t * 0.05, w + t * 0.1, w + t * 0.1, r * 1.3);
  const lip = pressed ? t * 0.015 : t * 0.08;
  const blur = pressed ? Math.round(t * (0.35 + (T ? 0.08 * Math.sin(T / 260) : 0))) : 0;
  cached(pressed ? `plate|${col}|${blur}` : null, px + t / 2, py + t / 2, t / 2 + reach(blur), () => {
    ctx.shadowColor = col; ctx.shadowBlur = blur;
    rr(x, y, w, w, r); ctx.fillStyle = dark(col, 0.55); ctx.fill();
    ctx.shadowBlur = 0;
  });
  const g = ctx.createLinearGradient(0, y, 0, y + w - lip);
  if (pressed) { g.addColorStop(0, light(col, 0.3)); g.addColorStop(1, col); }
  else { g.addColorStop(0, mix(col, '#1b2030', 0.3)); g.addColorStop(1, mix(col, '#1b2030', 0.5)); }
  rr(x, y, w, w - lip, r); ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)'; ctx.lineWidth = Math.max(1, t * 0.025);
  ctx.beginPath(); ctx.moveTo(x + r, y + ctx.lineWidth / 2); ctx.lineTo(x + w - r, y + ctx.lineWidth / 2); ctx.stroke();
  ctx.strokeStyle = pressed ? 'rgba(255, 255, 255, 0.6)' : 'rgba(0, 0, 0, 0.3)';
  ctx.lineWidth = Math.max(1, t * 0.035);
  ctx.beginPath(); ctx.arc(px + t / 2, y + (w - lip) / 2, t * 0.09, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

// A latching switch: a plate with a padlock on the button; once latched it stays down, the padlock snapped shut.
export function drawLatch(px, py, t, id, latched) {
  drawPlate(px, py, t, id, latched);
  const lip = latched ? t * 0.015 : t * 0.08;
  const cx = px + t / 2, cy = py + t / 2 - lip / 2 + t * 0.02;
  ctx.save();
  ctx.strokeStyle = latched ? 'rgba(20, 24, 36, 0.85)' : 'rgba(255, 255, 255, 0.85)';
  ctx.fillStyle = ctx.strokeStyle;
  ctx.lineWidth = Math.max(1.5, t * 0.045);
  // the shackle: lifted open (free on the left) until latched
  const top = latched ? cy - t * 0.05 : cy - t * 0.12;
  ctx.beginPath(); ctx.moveTo(cx - t * 0.075, latched ? cy - t * 0.04 : top + t * 0.02); ctx.arc(cx, top, t * 0.075, Math.PI, 0);
  ctx.lineTo(cx + t * 0.075, cy - t * 0.04); ctx.stroke();
  rr(cx - t * 0.11, cy - t * 0.04, t * 0.22, t * 0.15, t * 0.03);
  if (latched) ctx.fill(); else ctx.stroke();
  ctx.restore();
}

// mode: 0 = open while a plate is held, 1 = inverted, 2 = every plate (need = how many plates, lit = how many are
// held). `rise` (0-1), while it moves: how far the gate is up out of its slot (it slides down into the floor).
export function drawDoor(px, py, t, id, open, mode = 0, need = 0, lit = 0, rise = -1) {
  const col = ID_COL[id], r = rise < 0 ? (open ? 0 : 1) : Math.max(0, rise);
  const mid = drawDoorBody(px, py, t, col, r);
  if (mode) drawDoorBadge(px, mid - t / 2, t, col, r < 0.5, mode, need, lit);
}

function drawDoorBadge(px, py, t, col, open, mode, need, lit = 0) {
  const cx = px + t / 2, cy = py + t / 2, r = t * 0.22;
  ctx.save();
  ctx.globalAlpha = open ? 0.75 : 1;
  const g = ctx.createLinearGradient(0, cy - r, 0, cy + r);
  g.addColorStop(0, '#2c3348'); g.addColorStop(1, '#171b27');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = light(col, 0.2); ctx.lineWidth = Math.max(1.5, t * 0.035); ctx.stroke();
  ctx.strokeStyle = col; ctx.fillStyle = col;
  ctx.lineWidth = Math.max(1.5, t * 0.045);
  if (mode === 1) { // a crossed-out ring: open when nothing holds the plate
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.58, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - r * 0.58, cy + r * 0.58); ctx.lineTo(cx + r * 0.58, cy - r * 0.58); ctx.stroke();
  } else { // one dot per plate it needs
    const k = Math.max(1, Math.min(need, 4)), d = r * (k > 2 ? 0.5 : 0.62);
    for (let i = 0; i < k; i++) { // a dot lights up for each plate held
      const on = i < lit, x = cx + (i - (k - 1) / 2) * d * 1.2;
      const blur = on ? Math.round(t * 0.2) : 0;
      cached(on ? `dot|${col}|${blur}` : null, x, cy, d * 0.42 + reach(blur), () => {
        ctx.save();
        if (on) { ctx.shadowColor = col; ctx.shadowBlur = blur; ctx.fillStyle = light(col, 0.55); }
        else ctx.fillStyle = dark(col, 0.45);
        ctx.beginPath(); ctx.arc(x, cy, d * 0.42, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      });
    }
  }
  ctx.restore();
}

// A door: a steel gate with glowing bars in its colour, no taller than its tile. Closed (rise 1) it shows a top face
// level with the walls and a front face below it; opening, the front face shrinks to nothing and the top stretches down
// to fill its slot (rise 0), the bars keeping their size in the middle while their glow goes out.
export const DOOR_LIFT = 0.2; // how far (in tiles) a shut door stands up off the floor: what stands in it is lifted that far
function drawDoorBody(px, py, t, col, rise) {
  ctx.save();
  const m = t * 0.05, x = px + m, w = t - 2 * m;
  // closed, the top reaches up over its slot's rim to the tile's top edge, level with the walls beside it; open, it
  // sits down inside the slot, whose rim shows all round
  const top = py + m * (1 - rise), full = py + t - m - top;
  const face = t * DOOR_LIFT * rise, h = full - face; // top face height
  rr(x - t * 0.015, py + m - t * 0.015, w + t * 0.03, t - 2 * m + t * 0.03, t * 0.08); ctx.fillStyle = R.doorSlot; ctx.fill(); // the slot
  if (rise > 0.02) {
    ctx.save(); ctx.beginPath(); ctx.rect(px, py, t, t); ctx.clip();
    floorShadow(px + t / 2, py + t - t * 0.09, w * 0.5, t * 0.07, 0.4 * rise);
    ctx.restore();
    rr(x, top, w, full, t * 0.08); ctx.fillStyle = dark(col, 0.62); ctx.fill(); // front face
    ctx.fillStyle = dark(col, 0.4);
    for (let i = 0; i < 4; i++) ctx.fillRect(x + w * (0.1 + i * 0.22), top + h + face * 0.2, w * 0.1, face * 0.6);
  }
  const g = ctx.createLinearGradient(0, top, 0, top + h);
  g.addColorStop(0, mix('#454e6c', R.doorOpen[0], 1 - rise)); g.addColorStop(1, mix('#2d3449', R.doorOpen[1], 1 - rise));
  rr(x, top, w, h, t * 0.08); ctx.fillStyle = g; ctx.fill();
  // the bars: as tall and as far apart as on the closed gate, centred on the top face however tall it is
  const pulse = T ? 0.12 * Math.sin(T / 300 + px * 0.01) : 0;
  const blur = rise === 1 ? Math.round(t * (0.18 + pulse)) : t * (0.18 + pulse) * rise; // closed: from pictures
  const bh = t * 0.1, gap = (t * (0.75 - DOOR_LIFT)) / 2.6, mid = top + h / 2; // spaced as on the closed gate
  for (let i = -1; i <= 1; i++) {
    const by = mid + i * gap - bh / 2;
    cached(rise === 1 ? `bar|${col}|${blur}` : null, x + w / 2, by + bh / 2, w / 2 + reach(blur), () => {
      ctx.shadowColor = col; ctx.shadowBlur = blur;
      const bg = ctx.createLinearGradient(0, by, 0, by + bh);
      bg.addColorStop(0, mix(light(col, 0.35), R.barOff[0], 1 - rise)); bg.addColorStop(1, mix(col, R.barOff[1], 1 - rise));
      rr(x + t * 0.1, by, w - t * 0.2, bh, bh / 2); ctx.fillStyle = bg; ctx.fill();
      ctx.shadowBlur = 0;
    });
  }
  ctx.globalAlpha = 0.4 + 0.6 * rise;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)'; // rivets and a rim light
  for (const [a, b] of [[0.06, 0.06], [0.94, 0.06]]) { ctx.beginPath(); ctx.arc(x + w * a, top + t * 0.06, t * 0.025, 0, Math.PI * 2); ctx.fill(); }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)'; ctx.lineWidth = Math.max(1, t * 0.03);
  ctx.beginPath(); ctx.moveTo(x + t * 0.08, top + ctx.lineWidth / 2); ctx.lineTo(x + w - t * 0.08, top + ctx.lineWidth / 2); ctx.stroke();
  ctx.restore();
  return mid; // where the top face's middle is, for the badge
}


// A teleporter: a stone ring around a swirling well of its colour.
export function drawTele(px, py, t, id) {
  const cx = px + t / 2, cy = py + t / 2, col = ID_COL[id % 3], spin = T / 700;
  ctx.save();
  floorShadow(cx, cy + t * 0.05, t * 0.44, t * 0.4, 0.3);
  const ring = ctx.createLinearGradient(0, cy - t * 0.42, 0, cy + t * 0.42);
  ring.addColorStop(0, '#5d6890'); ring.addColorStop(1, '#353c57');
  ctx.fillStyle = ring;
  ctx.beginPath(); ctx.arc(cx, cy, t * 0.42, 0, Math.PI * 2); ctx.fill();
  const well = ctx.createRadialGradient(cx, cy, 0, cx, cy, t * 0.32);
  well.addColorStop(0, light(col, 0.5)); well.addColorStop(0.35, col); well.addColorStop(1, dark(col, 0.8));
  ctx.fillStyle = well;
  ctx.beginPath(); ctx.arc(cx, cy, t * 0.32, 0, Math.PI * 2); ctx.fill();
  // runes on the ring
  const blur = Math.round(t * 0.12);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - spin * 0.3, rx = cx + Math.cos(a) * t * 0.37, ry = cy + Math.sin(a) * t * 0.37;
    ctx.globalAlpha = 0.5 + 0.5 * Math.sin(T / 300 + i);
    cached(`rune|${col}|${blur}`, rx, ry, t * 0.025 + reach(blur), () => {
      ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = blur;
      ctx.beginPath(); ctx.arc(rx, ry, t * 0.025, 0, Math.PI * 2); ctx.fill();
    });
  }
  // swirl: three arms, the same picture turned
  ctx.globalAlpha = 0.85;
  ctx.beginPath(); ctx.arc(cx, cy, t * 0.32, 0, Math.PI * 2); ctx.clip();
  const lw = Math.max(1.5, t * 0.05);
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.translate(cx, cy); ctx.rotate(spin * 2 + (i / 3) * Math.PI * 2);
    cached(`swirl|${col}|${blur}|${lw}`, 0, 0, t * 0.32 + lw + reach(blur), () => {
      ctx.strokeStyle = light(col, 0.6); ctx.lineCap = 'round'; ctx.lineWidth = lw;
      ctx.shadowColor = col; ctx.shadowBlur = blur;
      ctx.beginPath();
      for (let s = 0; s <= 12; s++) {
        const f = s / 12, rad = t * (0.04 + 0.28 * f), ang = f * 2.4;
        (s ? ctx.lineTo : ctx.moveTo).call(ctx, Math.cos(ang) * rad, Math.sin(ang) * rad);
      }
      ctx.stroke();
    });
    ctx.restore();
  }
  ctx.restore();
}

// A box teleporter: a square steel pad with corner brackets that breathe and a glowing core (the player's are round).
export function drawBoxTele(px, py, t, id) {
  const col = ID_COL[id % 3], m = t * 0.07, x = px + m, y = py + m, w = t - 2 * m;
  ctx.save();
  rr(x, y, w, w, t * 0.1);
  const g = ctx.createLinearGradient(0, y, 0, y + w);
  g.addColorStop(0, '#3d4560'); g.addColorStop(1, '#262c40');
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)'; ctx.lineWidth = Math.max(1, t * 0.03); ctx.stroke();
  const core = ctx.createRadialGradient(px + t / 2, py + t / 2, 0, px + t / 2, py + t / 2, t * 0.3);
  core.addColorStop(0, light(col, 0.4)); core.addColorStop(0.5, dark(col, 0.2)); core.addColorStop(1, '#151925');
  rr(px + t * 0.22, py + t * 0.22, t * 0.56, t * 0.56, t * 0.06); ctx.fillStyle = core; ctx.fill();
  // a crate outline in the core
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)'; ctx.lineWidth = Math.max(1, t * 0.03);
  ctx.strokeRect(px + t * 0.4, py + t * 0.4, t * 0.2, t * 0.2);
  // corner brackets
  const b = t * (0.1 + (T ? 0.025 * Math.sin(T / 280) : 0)), L = t * 0.16;
  const lw = Math.max(2, t * 0.06), blur = Math.round(t * 0.15);
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { // one picture, mirrored into each corner
    ctx.save();
    ctx.translate(px + t / 2 - sx * (t / 2 - b), py + t / 2 - sy * (t / 2 - b)); ctx.scale(sx, sy);
    cached(`bracket|${col}|${blur}|${lw}`, 0, 0, L + lw + reach(blur), () => {
      ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.shadowColor = col; ctx.shadowBlur = blur;
      ctx.beginPath(); ctx.moveTo(L, 0); ctx.lineTo(0, 0); ctx.lineTo(0, L); ctx.stroke();
    });
    ctx.restore();
  }
  ctx.restore();
}

// Steps: a low wooden platform with a step up on every open side, all within its own tile. The player climbs over,
// boxes cannot be pushed up. `nb` (W_* bits): neighbouring steps, which the platform runs on into.
export function drawFence(px, py, t, nb = 0) {
  ctx.save();
  const up = nb & W_UP, dn = nb & W_DOWN, lf = nb & W_LEFT, rt = nb & W_RIGHT;
  // a tier: its tread from top to bottom - riser, the riser's front face below it
  const tier = (x0, x1, y0, y1, riser, top, face) => {
    const r = t * 0.05, rad = [up || lf ? 0 : r, up || rt ? 0 : r, dn || rt ? 0 : r, dn || lf ? 0 : r];
    rr(x0, y0, x1 - x0, y1 - y0, rad); ctx.fillStyle = face; ctx.fill();
    const g = ctx.createLinearGradient(0, y0, 0, y1 - riser);
    g.addColorStop(0, top[0]); g.addColorStop(1, top[1]);
    rr(x0, y0, x1 - x0, y1 - y0 - riser, rad); ctx.fillStyle = g; ctx.fill();
    ctx.fillStyle = 'rgba(60, 35, 10, 0.35)'; // plank seams
    for (let k = 1; k < 3; k++) { const yy = y0 + (y1 - riser - y0) * k / 3; ctx.fillRect(x0 + t * 0.02, yy, x1 - x0 - t * 0.04, Math.max(1, t * 0.02)); }
    if (!up) { ctx.fillStyle = 'rgba(255, 235, 200, 0.4)'; ctx.fillRect(x0 + r, y0, x1 - x0 - 2 * r, Math.max(1, t * 0.025)); }
  };
  const e = t * 0.05, bx0 = px + (lf ? 0 : e), bx1 = px + t - (rt ? 0 : e), by0 = py + (up ? 0 : e), by1 = py + t - (dn ? 0 : e);
  floorShadow(px + t / 2, by1 - t * 0.02, (bx1 - bx0) * 0.48, t * 0.05, 0.3);
  tier(bx0, bx1, by0, by1, dn ? 0 : t * 0.1, ['#b88a55', '#9a7143'], '#5e4126');
  const i = t * 0.2, tx0 = px + (lf ? 0 : i), tx1 = px + t - (rt ? 0 : i), ty0 = py + (up ? 0 : t * 0.12), ty1 = py + t - (dn ? 0 : t * 0.27);
  tier(tx0, tx1, ty0, ty1, dn ? 0 : t * 0.09, ['#dcb078', '#c0925a'], '#6e4c2b');
  ctx.fillStyle = 'rgba(60, 35, 10, 0.5)'; // nail heads on the top tread
  for (const a of [0.2, 0.8]) { ctx.beginPath(); ctx.arc(tx0 + (tx1 - tx0) * a, ty0 + t * 0.07, t * 0.018, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}

// The glue under a box held on a sticky target, drawn before the box: a glossy green puddle squeezed out round its
// foot, reaching past the box on every side and bulging most at the front.
export function drawStuck(x, y, t) {
  ctx.save();
  const x0 = x + t * 0.02, x1 = x + t * 0.98, y0 = y + t * 0.1, y1 = y + t * 1.0;
  ctx.beginPath(); // a rounded slab with a few soft bulges along its front edge
  ctx.moveTo(x0 + t * 0.12, y0);
  ctx.lineTo(x1 - t * 0.12, y0);
  ctx.quadraticCurveTo(x1, y0, x1, y0 + t * 0.14);
  ctx.lineTo(x1 + t * 0.01, y1 - t * 0.14);
  ctx.quadraticCurveTo(x1 + t * 0.02, y1 + t * 0.02, x1 - t * 0.16, y1);
  ctx.quadraticCurveTo(x + t * 0.66, y1 + t * 0.06, x + t * 0.5, y1 - t * 0.01);
  ctx.quadraticCurveTo(x + t * 0.3, y1 + t * 0.07, x0 + t * 0.14, y1);
  ctx.quadraticCurveTo(x0 - t * 0.02, y1 + t * 0.01, x0 - t * 0.01, y1 - t * 0.14);
  ctx.lineTo(x0, y0 + t * 0.14);
  ctx.quadraticCurveTo(x0, y0, x0 + t * 0.12, y0);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, '#3e8f2f'); g.addColorStop(1, '#68c24a');
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(20, 60, 15, 0.75)'; ctx.lineWidth = Math.max(1, t * 0.025); ctx.stroke();
  ctx.fillStyle = 'rgba(225, 255, 205, 0.6)'; // a glossy rim along the front
  for (const [a, w] of [[0.24, 0.1], [0.62, 0.08]]) { ctx.beginPath(); ctx.ellipse(x + t * a, y1 - t * 0.015, t * w, t * 0.016, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}

// A sticky target: a glossy puddle of green glue with bubbles.
export function drawSticky(px, py, t) {
  const cx = px + t / 2, cy = py + t / 2;
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i <= 20; i++) {
    const a = (i / 20) * Math.PI * 2, r = t * (0.38 + 0.04 * Math.sin(i * 2.7) + 0.02 * Math.cos(i * 5.1));
    (i ? ctx.lineTo : ctx.moveTo).call(ctx, cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  ctx.closePath();
  const g = ctx.createRadialGradient(cx - t * 0.1, cy - t * 0.12, t * 0.05, cx, cy, t * 0.42);
  g.addColorStop(0, 'rgba(160, 235, 130, 0.75)'); g.addColorStop(1, 'rgba(60, 150, 55, 0.7)');
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(30, 80, 30, 0.6)'; ctx.lineWidth = Math.max(1, t * 0.03); ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.beginPath(); ctx.ellipse(cx - t * 0.18, cy - t * 0.2, t * 0.08, t * 0.035, -0.5, 0, Math.PI * 2); ctx.fill();
  // bubbles that grow and pop
  ctx.strokeStyle = 'rgba(220, 255, 200, 0.7)'; ctx.lineWidth = Math.max(1, t * 0.02);
  for (const [a, b, s] of [[0.26, 0.3, 0], [-0.28, 0.24, 1.7], [0.22, -0.26, 3.1]]) {
    const p = T ? ((T / 1400 + s / 5) % 1) : 0.6;
    ctx.globalAlpha = 1 - p * p;
    ctx.beginPath(); ctx.arc(cx + a * t, cy + b * t, t * 0.035 * (0.4 + p), 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

// A paint tile: a glossy splash of the colour it gives a box (1-3).
export function drawPaint(px, py, t, col) {
  const cx = px + t / 2, cy = py + t / 2, [lc, dc] = BOX[col];
  ctx.save();
  ctx.fillStyle = dc;
  ctx.globalAlpha = 0.75;
  ctx.beginPath();
  for (let i = 0; i <= 16; i++) { // a blob with eight bulges
    const a = (i / 16) * Math.PI * 2, r = t * (i % 2 ? 0.27 : 0.37);
    if (i === 0) ctx.moveTo(cx + r, cy); else ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  ctx.closePath(); ctx.fill();
  ctx.globalAlpha = 1;
  const g = ctx.createRadialGradient(cx - t * 0.06, cy - t * 0.07, t * 0.02, cx, cy, t * 0.22);
  g.addColorStop(0, light(lc, 0.35)); g.addColorStop(1, lc);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(cx, cy, t * 0.21, 0, Math.PI * 2); ctx.fill();
  for (const [dx, dy, r] of [[0.36, -0.3, 0.05], [-0.34, 0.32, 0.04], [0.3, 0.36, 0.035]]) {
    ctx.beginPath(); ctx.arc(cx + dx * t, cy + dy * t, r * t, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.beginPath(); ctx.ellipse(cx - t * 0.08, cy - t * 0.09, t * 0.06, t * 0.03, -0.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// A gold key centred on (cx, cy), s = its size (about a tile).
function keyShape(cx, cy, s) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-Math.PI / 4);
  const g = ctx.createLinearGradient(0, -s * 0.15, 0, s * 0.15);
  g.addColorStop(0, '#ffe58a'); g.addColorStop(1, '#e0a42a');
  ctx.fillStyle = g;
  ctx.strokeStyle = '#9c6c12';
  ctx.lineWidth = Math.max(1, s * 0.025);
  ctx.beginPath(); // bow with a hole, shaft and two bits as one shape
  ctx.arc(-s * 0.2, 0, s * 0.15, 0, Math.PI * 2);
  ctx.moveTo(-s * 0.2 + s * 0.06, 0); ctx.arc(-s * 0.2, 0, s * 0.06, 0, Math.PI * 2, true);
  ctx.rect(-s * 0.07, -s * 0.045, s * 0.4, s * 0.09);
  ctx.rect(s * 0.2, 0, s * 0.07, s * 0.15);
  ctx.rect(s * 0.08, 0, s * 0.06, s * 0.11);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.fillRect(-s * 0.05, -s * 0.035, s * 0.3, s * 0.02);
  ctx.restore();
}
// A key floating over the floor, with its shadow and a glint now and then.
export function drawKey(px, py, t) {
  const bob = T ? Math.sin(T / 400) : 0;
  ctx.save();
  floorShadow(px + t / 2, py + t * 0.78, t * (0.22 - 0.03 * bob), t * 0.06, 0.35);
  const blur = Math.round(t * (0.1 + 0.03 * bob)), kx = px + t / 2, ky = py + t * 0.45 - t * 0.05 * bob;
  cached(`key|${blur}`, kx, ky, t * 0.42 + reach(blur), () => {
    ctx.shadowColor = 'rgba(255, 207, 77, 0.6)'; ctx.shadowBlur = blur;
    keyShape(kx, ky, t);
  });
  ctx.restore();
  glint(px + t * 0.33, py + t * 0.33 - t * 0.05 * bob, t * 0.12, flash(px + py));
}
// A lock: a raised steel gate with a big padlock while closed; opened, only its frame is left in the floor.
export function drawLock(px, py, t, open) {
  const m = t * 0.03;
  ctx.save();
  if (open) { // the gate lowered flush with the floor: a steel frame with the bars' slots, the padlock hanging open
    const x = px + t * 0.08, y = py + t * 0.08, w = t * 0.84;
    rr(x, y, w, w, t * 0.08);
    const fg = ctx.createLinearGradient(0, y, 0, y + w);
    fg.addColorStop(0, '#4a5370'); fg.addColorStop(1, '#353c54');
    ctx.fillStyle = fg; ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)'; ctx.lineWidth = Math.max(1, t * 0.025); ctx.stroke();
    ctx.fillStyle = 'rgba(10, 12, 20, 0.7)';
    for (let i = 1; i <= 4; i++) ctx.fillRect(x + (w * i) / 5 - t * 0.02, y + t * 0.1, t * 0.04, w - t * 0.2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    for (const [a, b] of [[0.08, 0.08], [0.92, 0.08], [0.08, 0.92], [0.92, 0.92]]) { ctx.beginPath(); ctx.arc(x + w * a, y + w * b, t * 0.02, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
    return;
  }
  const lip = t * 0.2, x = px + m, y = py + m - t * 0.04, w = t - 2 * m, h = t - 2 * m + t * 0.04;
  floorShadow(px + t / 2, py + t - t * 0.09, w * 0.5, t * 0.07, 0.4); // kept inside its tile
  rr(x, y, w, h, t * 0.08); ctx.fillStyle = '#23283a'; ctx.fill();
  const g = ctx.createLinearGradient(0, y, 0, y + h - lip);
  g.addColorStop(0, '#5a6382'); g.addColorStop(1, '#3a4159');
  rr(x, y, w, h - lip, t * 0.08); ctx.fillStyle = g; ctx.fill();
  // vertical bars
  for (let i = 1; i <= 4; i++) {
    const bx = x + (w * i) / 5 - t * 0.035;
    const bg = ctx.createLinearGradient(bx, 0, bx + t * 0.07, 0);
    bg.addColorStop(0, '#c6cde0'); bg.addColorStop(1, '#6b7493');
    ctx.fillStyle = bg; ctx.fillRect(bx, y + t * 0.05, t * 0.07, h - lip - t * 0.1);
  }
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  for (let i = 1; i <= 4; i++) ctx.fillRect(x + (w * i) / 5 - t * 0.035, y + h - lip, t * 0.07, lip * 0.6);
  // padlock
  const cx = px + t / 2, cy = py + t * 0.44;
  ctx.strokeStyle = '#d9dee9'; ctx.lineWidth = Math.max(1.5, t * 0.065);
  ctx.beginPath(); ctx.arc(cx, cy - t * 0.07, t * 0.11, Math.PI, 0); ctx.stroke();
  const blur = Math.round(t * 0.1);
  cached(`padlock|${blur}`, cx, cy + t * 0.055, t * 0.17 + t * 0.03 + reach(blur), () => {
    const pg = ctx.createLinearGradient(0, cy - t * 0.08, 0, cy + t * 0.2);
    pg.addColorStop(0, '#ffe58a'); pg.addColorStop(1, '#d89a22');
    ctx.shadowColor = 'rgba(0, 0, 0, 0.5)'; ctx.shadowBlur = blur; ctx.shadowOffsetY = t * 0.03;
    rr(cx - t * 0.17, cy - t * 0.08, t * 0.34, t * 0.27, t * 0.05); ctx.fillStyle = pg; ctx.fill();
  });
  rr(cx - t * 0.17, cy - t * 0.08, t * 0.34, t * 0.27, t * 0.05);
  ctx.strokeStyle = '#9c6c12'; ctx.lineWidth = Math.max(1, t * 0.02); ctx.stroke();
  ctx.fillStyle = '#4a3410';
  ctx.beginPath(); ctx.arc(cx, cy + t * 0.03, t * 0.035, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(cx - t * 0.015, cy + t * 0.03, t * 0.03, t * 0.08);
  ctx.restore();
  glint(cx - t * 0.1, cy - t * 0.04, t * 0.08, flash(px * 3 + py));
}
// A small dark badge next to the player (for keys and magnets carried), with a count when more than one.
function heldBadge(cx, cy, t, n, color, icon, countX) {
  ctx.save();
  ctx.fillStyle = 'rgba(20, 24, 36, 0.9)';
  ctx.beginPath(); ctx.arc(cx, cy, t * 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = Math.max(1, t * 0.03); ctx.stroke();
  icon();
  if (n > 1) {
    ctx.fillStyle = '#fff'; ctx.font = `bold ${Math.round(t * 0.22)}px sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(2, t * 0.05); ctx.strokeStyle = 'rgba(20, 24, 36, 0.9)';
    ctx.strokeText(String(n), cx + countX * t * 0.18, cy + t * 0.16);
    ctx.fillText(String(n), cx + countX * t * 0.18, cy + t * 0.16);
  }
  ctx.restore();
}
// The keys the player carries: a small key next to the player (centre px, py) and their number when more than one.
export function drawKeysHeld(px, py, t, n) {
  if (n <= 0) return;
  const cx = px + t * 0.32, cy = py - t * 0.3;
  heldBadge(cx, cy, t, n, '#ffcf4d', () => keyShape(cx, cy, t * 0.45), 1);
}

// A horseshoe magnet centred on (cx, cy), s wide: red, with silver poles pointing down.
function magnetShape(cx, cy, s) {
  const r = s * 0.22, lw = s * 0.14;
  ctx.save();
  ctx.lineCap = 'butt';
  const arc = () => { ctx.beginPath(); ctx.moveTo(cx - r, cy + s * 0.14); ctx.lineTo(cx - r, cy); ctx.arc(cx, cy, r, Math.PI, 0); ctx.lineTo(cx + r, cy + s * 0.14); };
  ctx.lineWidth = lw + Math.max(1, s * 0.03); ctx.strokeStyle = '#7a1c24'; arc(); ctx.stroke();
  ctx.lineWidth = lw;
  const g = ctx.createLinearGradient(0, cy - r - lw / 2, 0, cy + s * 0.14);
  g.addColorStop(0, '#ff7a83'); g.addColorStop(1, '#d23a46');
  ctx.strokeStyle = g; arc(); ctx.stroke();
  ctx.lineWidth = lw * 0.25; ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.beginPath(); ctx.arc(cx, cy, r + lw * 0.2, Math.PI * 1.15, Math.PI * 1.6); ctx.stroke();
  ctx.lineWidth = lw;
  const p = ctx.createLinearGradient(cx - r - lw / 2, 0, cx - r + lw / 2, 0);
  p.addColorStop(0, '#f4f6fa'); p.addColorStop(1, '#9aa3b8');
  ctx.strokeStyle = p;
  ctx.beginPath(); ctx.moveTo(cx - r, cy + s * 0.14); ctx.lineTo(cx - r, cy + s * 0.25); ctx.moveTo(cx + r, cy + s * 0.14); ctx.lineTo(cx + r, cy + s * 0.25); ctx.stroke();
  ctx.restore();
}
export function drawMagnet(px, py, t) {
  const bob = T ? Math.sin(T / 400 + 1) : 0;
  ctx.save();
  floorShadow(px + t / 2, py + t * 0.8, t * (0.2 - 0.03 * bob), t * 0.055, 0.35);
  const blur = Math.round(t * (0.22 + 0.08 * bob)), mx = px + t / 2, my = py + t * 0.44 - t * 0.05 * bob;
  cached(`magnet|${blur}`, mx, my, t * 0.4 + reach(blur), () => {
    ctx.shadowColor = '#e8505b'; ctx.shadowBlur = blur;
    magnetShape(mx, my, t);
  });
  ctx.restore();
  // little field lines between the poles
  if (T) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 200, 205, 0.6)'; ctx.lineWidth = Math.max(1, t * 0.02);
    const k = (T / 600) % 1;
    ctx.globalAlpha = 1 - k;
    ctx.beginPath(); ctx.arc(px + t / 2, py + t * (0.72 - 0.05 * bob), t * (0.08 + 0.12 * k), Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
    ctx.restore();
  }
}
// The pulls the player has left: a small magnet next to the player (centre px, py) and their number when more than one.
export function drawPullsHeld(px, py, t, n) {
  if (n <= 0) return;
  const cx = px - t * 0.32, cy = py - t * 0.3;
  heldBadge(cx, cy, t, n, '#e8505b', () => magnetShape(cx, cy - t * 0.02, t * 0.5), -1);
}

// An exit: a stone archway with a dark doorway; once every box is home light pours out and its arrow bobs.
export function drawExit(px, py, t, open) {
  const m = t * 0.1, x = px + m, y = py + m * 0.6, w = t - 2 * m, h = t - m * 1.4, R = w / 2;
  ctx.save();
  floorShadow(px + t / 2, py + t - t * 0.09, w * 0.55, t * 0.07, 0.35); // kept inside its tile
  const arch = (inset) => {
    ctx.beginPath();
    ctx.moveTo(x + inset, y + h);
    ctx.lineTo(x + inset, y + R);
    ctx.arc(x + R, y + R, R - inset, Math.PI, 0);
    ctx.lineTo(x + w - inset, y + h);
    ctx.closePath();
  };
  const stone = ctx.createLinearGradient(0, y, 0, y + h);
  stone.addColorStop(0, '#6a7598'); stone.addColorStop(1, '#434b68');
  arch(0); ctx.fillStyle = stone; ctx.fill();
  const inner = t * 0.09;
  if (open) { // the light pouring out
    const blur = Math.round(t * (0.4 + (T ? 0.15 * Math.sin(T / 220) : 0)));
    cached(`exit|${blur}`, px + t / 2, py + t / 2, t / 2 + reach(blur), () => {
      const g = ctx.createLinearGradient(0, y + h, 0, y + inner);
      g.addColorStop(0, '#d6ffe9'); g.addColorStop(0.5, '#5ed39a'); g.addColorStop(1, '#1d6b47');
      ctx.shadowColor = '#5ed39a'; ctx.shadowBlur = blur;
      arch(inner); ctx.fillStyle = g; ctx.fill();
    });
  } else { arch(inner); ctx.fillStyle = '#0c0f17'; ctx.fill(); }
  // keystone and stone joints
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.fillRect(x + R - t * 0.015, y, t * 0.03, inner);
  ctx.fillRect(x, y + h * 0.62, inner, t * 0.025); ctx.fillRect(x + w - inner, y + h * 0.62, inner, t * 0.025);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.beginPath(); ctx.arc(x + R, y + R, R - t * 0.015, Math.PI * 1.1, Math.PI * 1.5); ctx.lineTo(x + R, y + t * 0.03); ctx.arc(x + R, y + R, R - t * 0.045, Math.PI * 1.5, Math.PI * 1.1, true); ctx.fill();
  // the arrow pointing out of the room
  const cx = px + t / 2, cy = py + t * 0.58 - (open && T ? t * 0.05 * Math.abs(Math.sin(T / 250)) : 0);
  ctx.fillStyle = open ? '#ffffff' : '#4d5672';
  ctx.beginPath();
  ctx.moveTo(cx, cy - t * 0.19); ctx.lineTo(cx + t * 0.14, cy - t * 0.04); ctx.lineTo(cx + t * 0.05, cy - t * 0.04);
  ctx.lineTo(cx + t * 0.05, cy + t * 0.15); ctx.lineTo(cx - t * 0.05, cy + t * 0.15); ctx.lineTo(cx - t * 0.05, cy - t * 0.04);
  ctx.lineTo(cx - t * 0.14, cy - t * 0.04); ctx.closePath(); ctx.fill();
  ctx.restore();
}

// A conveyor belt moving in direction dir (engine direction index): a ribbed rubber band between steel rails, chevrons
// running along it, three to a tile so that they flow on from one belt to the next. `from`: the direction of the belt
// feeding into it (-1 for none); at a turn it is drawn as a curve. `back`/`front`: draw an end roller there (where no
// belt joins). `merges`: the sides (-1 left of the way it runs, 1 right) where another belt runs into it from the side.
// The tile is drawn turned to its direction, but the rails are lit from the top left of the screen whichever way it runs.
const ROT = [-Math.PI / 2, Math.PI / 2, Math.PI, 0];
const BAND = 0.34, RAIL = 0.37, RAIL_W = 0.1;
const RAIL_COL = '#5d6788', RAIL_LIT = '#a7b0cc', RAIL_DARK = '#2e3447';
// the colour of a rail edge between dark (0) and lit (1)
const mixRail = (q) => `rgb(${[[0x2e, 0xa7], [0x34, 0xb0], [0x47, 0xcc]].map(([a, b]) => Math.round(a + (b - a) * q)).join(', ')})`;
function chevron(t) { ctx.beginPath(); ctx.moveTo(-t * 0.08, -t * 0.17); ctx.lineTo(t * 0.08, 0); ctx.lineTo(-t * 0.08, t * 0.17); ctx.stroke(); }
// a glowing chevron at (x, y) in the belt's frame
function glowChevron(t, x, y) {
  const blur = Math.round(t * 0.12), lw = Math.max(2, t * 0.08);
  cached(`chevron|${blur}|${lw}`, x, y, t * 0.17 + lw + reach(blur), () => {
    ctx.strokeStyle = '#f2c14e'; ctx.shadowColor = '#e6a92a'; ctx.shadowBlur = blur;
    ctx.lineWidth = lw; ctx.lineCap = ctx.lineJoin = 'round';
    ctx.save(); ctx.translate(x, y); chevron(t); ctx.restore();
  });
}
// An end roller across the band at x (in the belt's own frame), its shading along the light's direction.
function roller(t, x, lx) {
  const g = ctx.createLinearGradient(x, 0, x + t * 0.12, 0);
  const [a, c] = lx <= 0 ? ['#9aa3bf', '#2f3549'] : ['#2f3549', '#9aa3bf'];
  g.addColorStop(0, a); g.addColorStop(0.5, '#5d6788'); g.addColorStop(1, c);
  ctx.fillStyle = g; rr(x, -t * (RAIL + RAIL_W / 2), t * 0.12, t * (RAIL + RAIL_W / 2) * 2, t * 0.04); ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.beginPath(); ctx.arc(x + t * 0.06, 0, t * 0.025, 0, Math.PI * 2); ctx.fill();
}
export function drawBelt(px, py, t, dir, from = -1, back = false, front = false, merges = []) {
  ctx.save();
  ctx.translate(px + t / 2, py + t / 2);
  ctx.rotate(ROT[dir]);
  ctx.beginPath(); ctx.rect(-t / 2, -t / 2, t, t); ctx.clip();
  const run = T ? ((T / 600) % 1) : 0; // a chevron moves on by a third of a tile every 600 ms
  const turn = from >= 0 && from !== dir && from !== (dir ^ 1) ? Math.round(Math.sin(ROT[from] - ROT[dir])) : 0; // 1: it arrives moving down (in this frame), -1: up
  if (turn < 0) ctx.scale(1, -1);
  // where the light comes from, in this frame (it comes from the top left of the screen)
  const c = Math.cos(-ROT[dir]), sn = Math.sin(-ROT[dir]), Lx = -0.45 * c + 0.9 * sn, Ly = (-0.45 * sn - 0.9 * c) * (turn < 0 ? -1 : 1);
  ctx.lineCap = 'butt';
  if (turn) {
    // a quarter circle round the corner the belt turns about: in at the top edge, out at the right edge
    const cx = t / 2, cy = -t / 2, R = t / 2, len = (Math.PI / 2) * R;
    const arc = (r, lw, style) => { ctx.strokeStyle = style; ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI / 2, Math.PI); ctx.stroke(); };
    arc(R, t * (BAND + 0.08) * 2, 'rgba(0, 0, 0, 0.25)');
    arc(R, t * BAND * 2, '#171a24');
    ctx.setLineDash([t * 0.025, len / 6 - t * 0.025]); ctx.lineDashOffset = run * len / 3;
    arc(R, t * BAND * 2 - t * 0.04, 'rgba(255, 255, 255, 0.05)');
    ctx.setLineDash([]);
    // the rails: each bit of them lit on the side that faces the light there, blending smoothly round the curve from
    // the shading of the straight belt at one end to that of the one at the other (the outward normal at angle a is
    // (cos a, sin a) in this frame; straight rails face the light by at least 0.45, so that is fully lit or dark)
    const SEG = 24;
    for (const rc of [R - t * RAIL, R + t * RAIL]) {
      arc(rc, t * RAIL_W, RAIL_COL);
      for (let i = 0; i < SEG; i++) {
        const a0 = Math.PI / 2 + (i / SEG) * (Math.PI / 2), a1 = a0 + Math.PI / 2 / SEG, am = (a0 + a1) / 2;
        const f = Math.max(0, Math.min(1, 0.5 + (Math.cos(am) * Lx + Math.sin(am) * Ly) / 0.9)); // 1: the outer edge faces the light
        for (const [off, q] of [[1, f], [-1, 1 - f]]) {
          ctx.strokeStyle = mixRail(q); ctx.lineWidth = t * 0.025;
          ctx.beginPath(); ctx.arc(cx, cy, rc + off * t * (RAIL_W / 2 - 0.0125), a0 - 0.002, a1 + 0.002); ctx.stroke();
        }
      }
    }
    for (let k = -1; k <= 3; k++) { // three chevrons along the arc, at the same pace in and out as on the straights
      const q = (k + run) / 3;
      if (q < -0.15 || q > 1.15) continue;
      const a = Math.PI - q * (Math.PI / 2);
      ctx.save(); ctx.translate(cx + Math.cos(a) * R, cy + Math.sin(a) * R); ctx.rotate(Math.atan2(-Math.cos(a), Math.sin(a)));
      glowChevron(t, 0, 0);
      ctx.restore();
    }
    if (front) roller(t, t / 2 - t * 0.12, Lx);
    ctx.restore();
    return;
  }
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.fillRect(-t / 2, -t * (BAND + 0.08), t, t * (BAND + 0.08) * 2);
  ctx.fillStyle = '#171a24';
  ctx.fillRect(-t / 2, -t * BAND, t, t * BAND * 2);
  for (const sd of merges) ctx.fillRect(-t * BAND, sd < 0 ? -t / 2 : t * BAND - 1, t * BAND * 2, t * (0.5 - BAND) + 1); // the band runs on into the side belt
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)'; // ribs, moving with the chevrons
  for (let k = -1; k <= 6; k++) { const o = ((k + 2 * run) * t) / 6 - t / 2; if (o > -t / 2 - t * 0.03 && o < t / 2) ctx.fillRect(o, -t * BAND, t * 0.025, t * BAND * 2); }
  for (const sd of [-1, 1]) { // rails, with a gap where a belt merges in from that side
    const y0 = sd * t * RAIL - (t * RAIL_W) / 2;
    const gap = merges.includes(sd);
    const parts = gap ? [[-t / 2, -t * BAND], [t * BAND, t / 2]] : [[-t / 2, t / 2]];
    for (const [a, b] of parts) {
      ctx.fillStyle = RAIL_COL; ctx.fillRect(a, y0, b - a, t * RAIL_W);
      ctx.fillStyle = RAIL_LIT; ctx.fillRect(a, Ly < 0 ? y0 : y0 + t * (RAIL_W - 0.025), b - a, t * 0.025);
      ctx.fillStyle = RAIL_DARK; ctx.fillRect(a, Ly < 0 ? y0 + t * (RAIL_W - 0.025) : y0, b - a, t * 0.025);
    }
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    for (const bx of gap ? [-t * 0.42, t * 0.42] : [-t / 3, 0, t / 3]) { ctx.beginPath(); ctx.arc(bx, y0 + (t * RAIL_W) / 2, t * 0.022, 0, Math.PI * 2); ctx.fill(); }
  }
  if (back) roller(t, -t / 2, Lx);
  if (front) roller(t, t / 2 - t * 0.12, Lx);
  ctx.beginPath();
  ctx.rect(-t / 2 + (back ? t * 0.12 : 0), -t * (BAND - 0.02), t - (back ? t * 0.12 : 0) - (front ? t * 0.12 : 0), t * (BAND - 0.02) * 2);
  ctx.clip();
  for (let k = -1; k <= 3; k++) { // chevrons a third of a tile apart: at the edges they meet the next belt's
    glowChevron(t, ((k + run) * t) / 3 - t / 2, 0);
  }
  ctx.restore();
}

// A deflector: a raised diagonal bumper, / (kind 0) or \ (kind 1), on round steel posts.
// `bend` (-1-1) bows the bumper, for the twang when something bounces off it.
export function drawDeflect(px, py, t, kind, bend = 0) {
  ctx.save();
  ctx.translate(px + t / 2, py + t / 2);
  if (kind === 1) ctx.scale(-1, 1);
  ctx.lineCap = 'round';
  const b = bend * t * 0.13;
  const line = (dy = 0) => { ctx.beginPath(); ctx.moveTo(-t * 0.32, t * 0.32 + dy); ctx.quadraticCurveTo(b, b + dy, t * 0.32, -t * 0.32 + dy); };
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)'; ctx.lineWidth = t * 0.24; line(t * 0.08); ctx.stroke();
  ctx.strokeStyle = '#1d6e67'; ctx.lineWidth = t * 0.2; line(t * 0.05); ctx.stroke();
  const blur0 = t * (0.12 + Math.abs(bend) * 0.4 + (T ? 0.06 * Math.sin(T / 300) : 0)), blur = bend ? blur0 : Math.round(blur0);
  cached(bend ? null : `deflect|${blur}`, 0, 0, t * 0.32 + t * 0.09 + reach(blur), () => { // still: from pictures
    const g = ctx.createLinearGradient(-t * 0.1, -t * 0.1, t * 0.1, t * 0.1);
    g.addColorStop(0, '#8ff0e5'); g.addColorStop(1, '#2fb3a7');
    ctx.strokeStyle = g; ctx.lineWidth = t * 0.17; ctx.lineCap = 'round';
    ctx.shadowColor = bend ? '#c8fff8' : '#4fd1c5'; ctx.shadowBlur = blur;
    line(); ctx.stroke();
    ctx.shadowBlur = 0;
  });
  ctx.strokeStyle = `rgba(255, 255, 255, ${0.55 + 0.45 * Math.abs(bend)})`; ctx.lineWidth = t * 0.035;
  ctx.beginPath(); ctx.moveTo(-t * 0.26, t * 0.21); ctx.quadraticCurveTo(b - t * 0.05, b - t * 0.05, t * 0.21, -t * 0.26); ctx.stroke();
  for (const s of [-1, 1]) {
    const cx = s * t * 0.32, cy = -s * t * 0.32;
    const pg = ctx.createRadialGradient(cx - t * 0.03, cy - t * 0.03, 0, cx, cy, t * 0.1);
    pg.addColorStop(0, '#ffffff'); pg.addColorStop(1, '#8a94b0');
    ctx.fillStyle = pg;
    ctx.beginPath(); ctx.arc(cx, cy, t * 0.09, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// A laser emitter (on a wall cell) firing in direction dir (engine direction index): a steel housing with glowing
// vents and a lens, and the beam leaving the lens. `pulse` (0-1) is the beam's hum, so the lens throbs with it.
export function drawEmitter(px, py, t, dir, pulse = 0.5) {
  pulse = Math.round(pulse * 16) / 16; // in steps, so that the glowing parts come from a few pictures
  ctx.save();
  ctx.translate(px + t / 2, py + t / 2);
  ctx.rotate([-Math.PI / 2, Math.PI / 2, Math.PI, 0][dir]);
  const g = ctx.createLinearGradient(0, -t * 0.3, 0, t * 0.3);
  g.addColorStop(0, '#4a5272'); g.addColorStop(1, '#1c2030');
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  rr(-t * 0.32, -t * 0.27, t * 0.66, t * 0.6, t * 0.12); ctx.fill();
  ctx.fillStyle = g;
  rr(-t * 0.34, -t * 0.3, t * 0.62, t * 0.6, t * 0.12); ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)'; ctx.lineWidth = Math.max(1, t * 0.025); ctx.stroke();
  // vents glowing red from the light inside
  const ventBlur = Math.round(t * 0.08 * (0.6 + pulse));
  cached(`vents|${pulse}|${ventBlur}`, -t * 0.13, 0, t * 0.19 + reach(ventBlur), () => {
    ctx.shadowColor = '#ff4d5e'; ctx.shadowBlur = ventBlur;
    for (const y of [-0.16, 0.16]) { ctx.fillStyle = `rgba(255, 90, 105, ${0.45 + 0.4 * pulse})`; rr(-t * 0.27, y * t - t * 0.025, t * 0.28, t * 0.05, t * 0.025); ctx.fill(); }
  });
  // the beam from the lens to the edge of the wall
  for (const [w, col] of [[t * 0.26, R.beam[0]], [t * 0.1, R.beam[1]], [t * 0.04, R.beam[2]]]) {
    ctx.globalAlpha = 0.85 + 0.15 * pulse;
    ctx.fillStyle = col; ctx.fillRect(t * 0.25, -w / 2, t * 0.25, w);
  }
  ctx.globalAlpha = 1;
  const lensBlur = Math.round(t * (0.2 + 0.25 * pulse));
  cached(`lens|${pulse}|${lensBlur}`, t * 0.25, 0, t * 0.15 + reach(lensBlur), () => {
    const lens = ctx.createRadialGradient(t * 0.25, 0, 0, t * 0.25, 0, t * 0.15);
    lens.addColorStop(0, '#ffffff'); lens.addColorStop(0.35, '#ff7a88'); lens.addColorStop(1, '#a3182b');
    ctx.fillStyle = lens;
    ctx.shadowColor = '#ff4d5e'; ctx.shadowBlur = lensBlur;
    ctx.beginPath(); ctx.arc(t * 0.25, 0, t * (0.12 + 0.025 * pulse), 0, Math.PI * 2); ctx.fill();
  });
  ctx.restore();
}

// A beam crossing a cell, horizontal or vertical; `from` and `to` (0-1) cut it short at the emitter or a box.
export function drawBeam(px, py, t, vertical, from = 0, to = 1) {
  ctx.save();
  ctx.lineCap = 'butt';
  for (const [w, col] of [[t * 0.26, R.beam[0]], [t * 0.1, R.beam[1]], [t * 0.04, R.beam[2]]]) {
    ctx.strokeStyle = col; ctx.lineWidth = w;
    ctx.beginPath();
    if (vertical) { ctx.moveTo(px + t / 2, py + t * from); ctx.lineTo(px + t / 2, py + t * to); }
    else { ctx.moveTo(px + t * from, py + t / 2); ctx.lineTo(px + t * to, py + t / 2); }
    ctx.stroke();
  }
  ctx.restore();
}

// A target: a glowing socket that breathes (plain targets are amber, coloured ones take their box's colour).
export function drawTarget(px, py, t, col) {
  const cx = px + t / 2, cy = py + t / 2;
  const c = col === 0 ? R.target : BOX[col][0];
  const pulse = 0.5 + 0.5 * Math.sin(T / 450 + (px + py) / (t * 3));
  ctx.save();
  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, t * 0.42);
  halo.addColorStop(0, c); halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.globalAlpha = R.halo + 0.1 * pulse;
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(cx, cy, t * 0.42, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = c;
  ctx.lineWidth = Math.max(1.5, t * 0.05);
  ctx.setLineDash([t * 0.09, t * 0.07]);
  ctx.lineDashOffset = -T / 120;
  ctx.globalAlpha = 0.55 + 0.3 * pulse;
  ctx.beginPath(); ctx.arc(cx, cy, t * 0.3, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  const blur = Math.round(t * 0.2), lw = Math.max(2, t * 0.07);
  cached(`target|${col}|${blur}|${lw}`, cx, cy, t * 0.18 + lw + reach(blur), () => {
    ctx.shadowColor = c; ctx.shadowBlur = blur;
    ctx.fillStyle = c; ctx.strokeStyle = c;
    if (col === 0) {
      ctx.beginPath(); ctx.arc(cx, cy, t * 0.12, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.lineWidth = lw;
      ctx.beginPath(); ctx.arc(cx, cy, t * 0.18, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 0.35; ctx.fill();
    }
  });
  ctx.restore();
}

// A wooden crate (tinted in its colour), with a front face, planks, a brace and corner bolts. `home`: on a matching
// target, it glows. `lift` raises it off the floor (its shadow stays), for hops.
export function drawBox(x, y, t, col, home, scale = 1, alpha = 1, lift = 0) {
  const [light, dark] = BOX[col];
  ctx.save();
  ctx.globalAlpha = alpha;
  const m = t * 0.08, w = t - 2 * m, r = t * 0.12;
  // shadow on the floor, kept to its own tile (it must not fall on a wall in front)
  ctx.save();
  ctx.beginPath(); ctx.rect(x - t * 0.1, y, t * 1.2, t); ctx.clip();
  ctx.fillStyle = `rgba(${R.shadow}, ${0.35 * R.shadowK})`;
  const foot = y + t / 2 + (t / 2 - m * 0.9) * Math.min(1, scale); // under its foot, which comes up as it shrinks to its middle
  ctx.beginPath(); ctx.ellipse(x + t / 2, foot, w * 0.48 * scale * (1 - lift * 0.8), t * 0.09 * scale, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.translate(0, -lift * t);
  if (scale !== 1) {
    ctx.translate(x + t / 2, y + t / 2);
    ctx.scale(scale, scale);
    ctx.translate(-(x + t / 2), -(y + t / 2));
  }
  if (DECO && holidayBox(kit, DECO, x, y, t, col, light, dark, home)) { ctx.restore(); return; }
  const blur = home ? Math.round(t * (0.35 + 0.12 * Math.sin(T / 300))) : 0;
  // A crate of its full size is a picture of the tile (the many shapes of it cost more than copying one); one that
  // grows or shrinks is drawn, to stay sharp.
  cached(scale === 1 && !DECO ? `crate|${col}|${home ? blur : '-'}|${t}` : null, x + t / 2, y + t / 2, t / 2 + reach(blur), () => crate(x, y, t, col, home, blur), crateMode);
  if (DECO) crateExtras(kit, DECO, x, y, t);
  ctx.restore();
}
function crate(x, y, t, col, home, blur) {
  const [light, dark] = BOX[col];
  const m = t * 0.08, w = t - 2 * m, r = t * 0.12;
  const bx = x + m, by = y + m - t * 0.04, h = w + t * 0.02, face = t * 0.16;
  // front face (darker) under the top face; at home it glows
  cached(home ? `boxhome|${col}|${blur}` : null, bx + w / 2, by + h / 2, w / 2 + reach(blur), () => {
    if (home) { ctx.shadowColor = '#5ed39a'; ctx.shadowBlur = blur; }
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.roundRect(bx, by, w, h, r); ctx.fill();
    ctx.shadowBlur = 0;
  });
  const g = ctx.createLinearGradient(0, by, 0, by + h - face);
  g.addColorStop(0, light); g.addColorStop(1, mix(light, dark, 0.35));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.roundRect(bx, by, w, h - face, r); ctx.fill();
  // planks: an inner frame with a diagonal brace
  const i = t * 0.13;
  ctx.strokeStyle = home ? '#5ed39a' : mix(dark, '#000000', 0.15);
  ctx.lineWidth = Math.max(1.5, t * 0.055);
  ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.roundRect(bx + i, by + i, w - 2 * i, h - face - 2 * i, t * 0.04); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(bx + i, by + h - face - i); ctx.lineTo(bx + w - i, by + i); ctx.stroke();
  // grain on the front face
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.fillRect(bx + w * 0.33, by + h - face + 1, Math.max(1, t * 0.025), face - 2);
  ctx.fillRect(bx + w * 0.66, by + h - face + 1, Math.max(1, t * 0.025), face - 2);
  // bolts and a highlight along the top
  ctx.fillStyle = 'rgba(255, 240, 220, 0.55)';
  for (const [ox, oy] of [[i * 0.5, i * 0.5], [w - i * 0.5, i * 0.5], [i * 0.5, h - face - i * 0.5], [w - i * 0.5, h - face - i * 0.5]]) {
    ctx.beginPath(); ctx.arc(bx + ox, by + oy, t * 0.025, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = Math.max(1, t * 0.03);
  ctx.beginPath(); ctx.moveTo(bx + r, by + ctx.lineWidth / 2); ctx.lineTo(bx + w - r, by + ctx.lineWidth / 2); ctx.stroke();
  if (home) { // a little check mark on the lid
    ctx.strokeStyle = '#eafff3';
    ctx.lineWidth = Math.max(1.5, t * 0.06);
    ctx.lineCap = 'round';
    const cx = bx + w / 2, cy = by + (h - face) / 2;
    ctx.beginPath(); ctx.moveTo(cx - t * 0.1, cy); ctx.lineTo(cx - t * 0.03, cy + t * 0.07); ctx.lineTo(cx + t * 0.11, cy - t * 0.08); ctx.stroke();
  }
}

function mix(a, b, f) {
  const p = (c) => (c[0] === '#' ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : c.match(/\d+/g).slice(0, 3).map(Number)); // #rrggbb or rgb()
  const [x, y] = [p(a), p(b)];
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * f)).join(',')})`;
}

// The face of a player who has just seen there is no way out: wide eyes with tiny pupils, raised brows, an open
// mouth, a bead of sweat and an exclamation mark. `k` (0-1) fades it in.
function drawShocked(px, cy, rx, ry, t, k, bang = true) {
  const ey = cy - ry * 0.12, ex = rx * 0.33, er = rx * 0.24 * (0.8 + 0.2 * k);
  const jit = T ? Math.sin(T / 30) * rx * 0.02 : 0; // the pupils tremble
  for (const s of [-1, 1]) {
    const x = px + s * ex;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x, ey, er, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(10, 30, 70, 0.6)'; ctx.lineWidth = Math.max(1, t * 0.02); ctx.stroke();
    ctx.fillStyle = '#0d1b2e';
    ctx.beginPath(); ctx.arc(x + jit, ey + ry * 0.02, rx * 0.065, 0, Math.PI * 2); ctx.fill();
    // brows shoot up
    ctx.strokeStyle = '#0d1b2e'; ctx.lineWidth = Math.max(1.5, t * 0.04); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(x, ey - ry * 0.12 * k, er * 1.25, Math.PI * 1.25, Math.PI * 1.75); ctx.stroke();
  }
  // mouth: a gasping O
  ctx.fillStyle = '#3b0d1e';
  ctx.beginPath(); ctx.ellipse(px, cy + ry * 0.4, rx * 0.12, ry * 0.16 * (0.6 + 0.4 * k), 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff8aa8';
  ctx.beginPath(); ctx.ellipse(px, cy + ry * 0.48, rx * 0.07, ry * 0.05, 0, 0, Math.PI * 2); ctx.fill();
  // a bead of sweat sliding down the side
  const d = T ? ((T / 1100) % 1) : 0.3;
  const sx = px + rx * 0.82, sy = cy - ry * 0.55 + d * ry * 0.5;
  ctx.globalAlpha = k * (1 - d * 0.6);
  ctx.fillStyle = '#bfe6ff';
  ctx.beginPath(); ctx.moveTo(sx, sy - rx * 0.2); ctx.quadraticCurveTo(sx + rx * 0.14, sy, sx, sy + rx * 0.08); ctx.quadraticCurveTo(sx - rx * 0.14, sy, sx, sy - rx * 0.2); ctx.fill();
  ctx.globalAlpha = 1;
  if (bang) drawBang(px, cy, rx, ry, t, k);
}

/**
 * The red "!" over the player's head, popping in as `k` (0-1) rises. Drawn by drawPlayer's shocked face, or by a game
 * itself (o.bang false) when it puts something on the head first (Hive's beekeeper hat).
 */
export function drawBang(px, cy, rx, ry, t, k) {
  const bob = T ? Math.sin(T / 140) * t * 0.02 : 0, s = 1.35 * (k < 1 ? 0.6 + 0.4 * k + 0.25 * Math.sin(Math.PI * k) : 1);
  const bx = px + rx * 0.55, by = cy - ry - t * 0.22 + bob;
  ctx.save();
  ctx.translate(bx, by); ctx.scale(s, s); ctx.rotate(0.18);
  ctx.globalAlpha = Math.min(1, k * 1.5);
  ctx.fillStyle = '#ff5c5c';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.5)'; ctx.shadowBlur = t * 0.06;
  ctx.beginPath(); ctx.roundRect(-t * 0.045, -t * 0.16, t * 0.09, t * 0.2, t * 0.04); ctx.fill();
  ctx.beginPath(); ctx.arc(0, t * 0.1, t * 0.048, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// The player: a round blue critter. `o` animates it: sx/sy squash and stretch, lookX/lookY (-1-1) where the eyes look,
// blink (0-1) closes them, happy draws smiling ^ ^ eyes, shock (0-1) a shocked face (with a "!" unless bang is false), lift raises it off the floor (its shadow stays), tilt
// (radians) leans it from its feet.
export function drawPlayer(px, py, t, pScale = 1, o = {}) {
  const { sx = 1, sy = 1, lookX = 0, lookY = 0.2, blink = 0, happy = false, lift = 0, shock = 0, tilt = 0, wince = false, bang = true } = o;
  const r = t * 0.33 * pScale;
  ctx.save();
  ctx.fillStyle = `rgba(${R.shadow}, ${0.35 * R.shadowK})`;
  ctx.beginPath(); ctx.ellipse(px, py + r * 0.92, r * 0.85 * (1 - lift * 0.5) * sx, r * 0.24, 0, 0, Math.PI * 2); ctx.fill();
  if (tilt) { ctx.translate(px, py + r); ctx.rotate(tilt); ctx.translate(-px, -py - r); } // leaning, from its feet
  const rx = r * sx, ry = r * sy;
  const cy = py + r - ry - lift * t; // feet stay on the ground while it squashes
  if (OUTFIT) outfitBack(ctx, OUTFIT, px, cy, rx, ry, t, o);
  const body = ctx.createRadialGradient(px - rx * 0.35, cy - ry * 0.45, r * 0.1, px, cy, r * 1.05);
  body.addColorStop(0, '#a6d6ff'); body.addColorStop(0.45, '#5aa9ff'); body.addColorStop(1, '#2d6fd6');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(px, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(10, 30, 70, 0.55)';
  ctx.lineWidth = Math.max(1, t * 0.03);
  ctx.stroke();
  // shine
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.beginPath(); ctx.ellipse(px - rx * 0.42, cy - ry * 0.5, rx * 0.2, ry * 0.12, -0.6, 0, Math.PI * 2); ctx.fill();
  // cheeks
  ctx.fillStyle = 'rgba(255, 130, 170, 0.45)';
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(px + s * rx * 0.55 + lookX * rx * 0.12, cy + ry * 0.2 + lookY * ry * 0.08, rx * 0.14, ry * 0.08, 0, 0, Math.PI * 2); ctx.fill(); }
  if (shock) drawShocked(px, cy, rx, ry, t, shock, bang);
  else if (wince) drawWince(px, cy, rx, ry, t, lookX);
  else drawEyes(px, cy, rx, ry, t, lookX, lookY, blink, happy);
  if (OUTFIT) outfitFront(ctx, OUTFIT, px, cy, rx, ry, t, { ...o, lookX, clock: T }, SCARF);
  ctx.restore();
}

/** His arm, from his side (sx, sy) to a hand at (hx, hy), w wide: for what he works with (a lever, a gate). */
export function drawArm(sx, sy, hx, hy, w) {
  ctx.strokeStyle = '#3d86e8'; ctx.lineWidth = Math.max(2, w); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo((sx + hx) / 2, (sy + hy) / 2 + w / 2, hx, hy); ctx.stroke();
  ctx.fillStyle = '#5aa9ff';
  ctx.beginPath(); ctx.arc(hx, hy, w * 0.75, 0, Math.PI * 2); ctx.fill();
}

// Eyes squeezed shut (>.<), as at a loud bang; a small tight mouth.
function drawWince(px, cy, rx, ry, t, lookX) {
  const ex = rx * 0.3, ey = cy - ry * 0.08, shift = lookX * rx * 0.1, w = rx * 0.09, h = ry * 0.09;
  ctx.strokeStyle = '#0d1b2e'; ctx.lineWidth = Math.max(1, t * 0.028); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const s of [-1, 1]) { // > on the left, < on the right: both point to the nose
    const x = px + s * ex + shift;
    ctx.beginPath(); ctx.moveTo(x + s * w, ey - h); ctx.lineTo(x - s * w, ey); ctx.lineTo(x + s * w, ey + h); ctx.stroke();
  }
  const my = cy + ry * 0.3;
  ctx.lineWidth = Math.max(1, t * 0.024);
  ctx.beginPath(); ctx.moveTo(px + shift - rx * 0.12, my);
  for (let k = 1; k <= 4; k++) ctx.lineTo(px + shift - rx * 0.12 + (k * rx * 0.24) / 4, my + (k % 2 ? -1 : 1) * ry * 0.035);
  ctx.stroke();
}

function drawEyes(px, cy, rx, ry, t, lookX, lookY, blink, happy) {
  // eyes
  const ex = rx * 0.32, ey = cy - ry * 0.08 + lookY * ry * 0.12, shift = lookX * rx * 0.18;
  for (const s of [-1, 1]) {
    const x = px + s * ex + shift;
    if (happy) {
      ctx.strokeStyle = '#0d1b2e'; ctx.lineWidth = Math.max(1.5, t * 0.045); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(x, ey + ry * 0.06, rx * 0.13, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      continue;
    }
    const h = ry * 0.23 * (1 - blink * 0.9);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(x, ey, rx * 0.17, h, 0, 0, Math.PI * 2); ctx.fill();
    if (blink < 0.6) {
      ctx.fillStyle = '#0d1b2e';
      ctx.beginPath(); ctx.ellipse(x + lookX * rx * 0.07, ey + lookY * h * 0.35, rx * 0.1, Math.min(h * 0.75, ry * 0.14), 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(x + lookX * rx * 0.06 - rx * 0.03, ey + lookY * h * 0.35 - ry * 0.04, Math.max(0.8, rx * 0.03), 0, Math.PI * 2); ctx.fill();
    }
  }
}

export const FEATURES = {
  basic: {
    title: 'f.basic.title',
    cols: 5, rows: 1,
    draw: (t) => { floorGrid(5, 1, t); drawTarget(t * 3, 0, t, 0); drawBox(t, 0, t, 0, false); drawPlayer(t * 0.5, t / 2, t); },
  },
  color: {
    title: 'f.color.title',
    cols: 5, rows: 2,
    draw: (t) => {
      floorGrid(5, 2, t);
      drawBox(t, 0, t, 1, false); drawTarget(t * 3, 0, t, 1);
      drawBox(t, t, t, 2, false); drawTarget(t * 3, t, t, 2);
    },
  },
  ice: {
    title: 'f.ice.title',
    cols: 5, rows: 1,
    draw: (t) => {
      floorGrid(5, 1, t);
      for (const x of [1, 2, 3]) drawIce(x * t, 0, t, x);
      drawBox(t, 0, t, 0, false); drawPlayer(t * 0.5, t / 2, t);
      drawTarget(t * 4, 0, t, 0);
    },
  },
  arrow: {
    title: 'f.arrow.title',
    cols: 5, rows: 1,
    draw: (t) => { floorGrid(5, 1, t); for (const x of [1, 2, 3]) drawGate(t * x, 0, t, 3); for (const x of [1, 2, 3]) drawGateFlippers(t * x, 0, t, 3, 0, x === 2 ? 0.7 : 0); drawPlayer(t * 2.5, t / 2, t); },
  },
  tele: {
    title: 'f.tele.title',
    cols: 5, rows: 1,
    draw: (t) => { floorGrid(5, 1, t); drawTele(0, 0, t, 0); drawTele(t * 4, 0, t, 0); drawPlayer(t / 2, t / 2, t); },
  },
  hole: {
    title: 'f.hole.title',
    cols: 5, rows: 1,
    draw: (t) => { floorGrid(5, 1, t); drawBox(t, 0, t, 0, false); drawHole(t * 2, 0, t); drawPlayer(t * 0.5, t / 2, t); drawFilled(t * 4, 0, t); },
  },
  fence: {
    title: 'f.fence.title',
    cols: 5, rows: 1,
    draw: (t) => { floorGrid(5, 1, t); drawFence(t * 2, 0, t); drawBox(t, 0, t, 0, false); drawPlayer(t * 3.5, t / 2, t); },
  },
  sticky: {
    title: 'f.sticky.title',
    cols: 5, rows: 1,
    draw: (t) => { floorGrid(5, 1, t); drawSticky(t * 3, 0, t); drawTarget(t * 3, 0, t, 0); drawBox(t * 2, 0, t, 0, false); drawPlayer(t * 1.5, t / 2, t); },
  },
  laser: {
    title: 'f.laser.title',
    cols: 5, rows: 1,
    draw: (t) => {
      floorGrid(5, 1, t); drawWall(0, 0, t); drawEmitter(0, 0, t, 3);
      drawBeam(t, 0, t, false); drawBeam(t * 2, 0, t, false, 0, 0.5);
      drawBox(t * 2, 0, t, 0, false); drawPlayer(t * 3.5, t / 2, t);
    },
  },
  paint: {
    title: 'f.paint.title',
    cols: 5, rows: 2,
    draw: (t) => {
      floorGrid(5, 2, t);
      drawPaint(t * 2, 0, t, 1); drawBox(t, 0, t, 0, false); drawPlayer(t * 0.5, t / 2, t);
      drawPaint(t * 2, t, t, 1); drawBox(t * 2, t, t, 1, false); drawTarget(t * 4, t, t, 1); drawPlayer(t * 1.5, t * 1.5, t);
    },
  },
  exit: {
    title: 'f.exit.title',
    cols: 5, rows: 1,
    draw: (t) => {
      floorGrid(5, 1, t);
      drawTarget(t, 0, t, 0); drawBox(t, 0, t, 0, true); drawPlayer(t * 2.5, t / 2, t); drawExit(t * 4, 0, t, true);
    },
  },
  belt: {
    title: 'f.belt.title',
    cols: 5, rows: 2,
    draw: (t) => {
      floorGrid(5, 2, t);
      drawBelt(t * 2, 0, t, 3); drawBelt(t * 3, 0, t, 1); drawBelt(t * 3, t, t, 3); drawTarget(t * 4, t, t, 0);
      drawBox(t, 0, t, 0, false); drawPlayer(t * 0.5, t / 2, t);
    },
  },
  deflect: {
    title: 'f.deflect.title',
    cols: 5, rows: 2,
    draw: (t) => {
      floorGrid(5, 2, t);
      drawDeflect(t * 3, 0, t, 1); drawTarget(t * 3, t, t, 0);
      drawBox(t * 2, 0, t, 0, false); drawPlayer(t * 1.5, t / 2, t);
    },
  },
  btele: {
    title: 'f.btele.title',
    cols: 5, rows: 2,
    draw: (t) => {
      floorGrid(5, 2, t);
      drawBoxTele(t * 2, 0, t, 1); drawBoxTele(t * 3, t, t, 1); drawTarget(t * 4, t, t, 0);
      drawBox(t, 0, t, 0, false); drawPlayer(t * 0.5, t / 2, t);
    },
  },
  crumble: {
    title: 'f.crumble.title',
    cols: 5, rows: 1,
    draw: (t) => {
      floorGrid(5, 1, t);
      drawHole(t, 0, t); drawCrumble(t * 2, 0, t); drawPlayer(t * 3.5, t / 2, t); drawBox(t * 4, 0, t, 0, false);
    },
  },
  latch: {
    title: 'f.latch.title',
    cols: 5, rows: 2,
    draw: (t) => {
      floorGrid(5, 2, t);
      drawLatch(0, 0, t, 0, false); drawDoor(t * 3, 0, t, 0, false); drawPlayer(t * 1.5, t / 2, t);
      drawLatch(0, t, t, 0, true); drawDoor(t * 3, t, t, 0, true); drawPlayer(t * 3.5, t * 1.5, t);
    },
  },
  pull: {
    title: 'f.pull.title',
    cols: 5, rows: 2,
    draw: (t) => {
      floorGrid(5, 2, t);
      drawMagnet(t, 0, t); drawPlayer(t * 0.5, t / 2, t); drawBox(t * 4, 0, t, 0, false);
      drawBox(t * 2, t, t, 0, false); drawPlayer(t * 3.5, t * 1.5, t); drawPullsHeld(t * 3.5, t * 1.5, t, 1);
      drawTip([], [t * 3.85, t * 1.5], [t * 4.7, t * 1.5], null, t, 1);
    },
  },
  key: {
    title: 'f.key.title',
    cols: 5, rows: 1,
    draw: (t) => {
      floorGrid(5, 1, t);
      drawKey(t, 0, t); drawLock(t * 3, 0, t, false); drawPlayer(t * 0.5, t / 2, t); drawBox(t * 4, 0, t, 0, false);
    },
  },
  invdoor: {
    title: 'f.invdoor.title',
    cols: 5, rows: 2,
    draw: (t) => {
      floorGrid(5, 2, t);
      drawPlate(0, 0, t, 0, true); drawBox(0, 0, t, 0, false); drawDoor(t * 3, 0, t, 0, false, 1);
      drawPlate(0, t, t, 0, false); drawDoor(t * 3, t, t, 0, true, 1); drawPlayer(t * 3.5, t * 1.5, t);
    },
  },
  alldoor: {
    title: 'f.alldoor.title',
    cols: 5, rows: 2,
    draw: (t) => {
      floorGrid(5, 2, t);
      drawPlate(0, 0, t, 0, true); drawBox(0, 0, t, 0, false); drawPlate(t, 0, t, 0, false); drawDoor(t * 3, 0, t, 0, false, 2, 2);
      drawPlate(0, t, t, 0, true); drawBox(0, t, t, 0, false); drawPlate(t, t, t, 0, true); drawBox(t, t, t, 0, false);
      drawDoor(t * 3, t, t, 0, true, 2, 2); drawPlayer(t * 3.5, t * 1.5, t);
    },
  },
  door: {
    title: 'f.door.title',
    cols: 5, rows: 1,
    draw: (t) => {
      floorGrid(5, 1, t);
      drawPlate(0, 0, t, 0, true); drawBox(0, 0, t, 0, false);
      drawDoor(t * 2, 0, t, 0, true); drawDoor(t * 4, 0, t, 0, false);
      drawPlayer(t * 1.5, t / 2, t);
    },
  },
};

function floorGrid(cols, rows, t) {
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      drawFloor(x * t, y * t, t, x, y);
    }
  }
}

export function drawIllustration(cv, id) {
  const feat = FEATURES[id];
  const t = 46, dpr = pixelRatio();
  cv.width = feat.cols * t * dpr;
  cv.height = feat.rows * t * dpr;
  cv.style.width = feat.cols * t + 'px';
  cv.style.height = feat.rows * t + 'px';
  const saved = ctx;
  ctx = cv.getContext('2d');
  if (!ctx) { ctx = saved; return; }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  feat.draw(t);
  ctx = saved;
}


// A tip: a dashed line along the walk (cell centres in `route`), then a large golden arrow for the move that changes
// something, from `a` to `b` (pixel centres). `ring` marks where a teleport lands. `pulse` (0-1) breathes: the arrow
// nudges the way it points.
const TIP_GOLD = '#ffc94d', TIP_DARK = '#5a3500';
// the arrow pointing right, of its length: its tip, the head's back, the shaft's half height
const ARROW = { head: 0.48, half: 0.43, shaft: 0.185 };
export function drawTip(route, a, b, ring, t, pulse) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (route.length > 1) {
    ctx.setLineDash([t * 0.12, t * 0.2]);
    ctx.lineDashOffset = -pulse * t * 0.32;
    ctx.beginPath();
    ctx.moveTo(route[0][0], route[0][1]);
    for (const [x, y] of route.slice(1)) ctx.lineTo(x, y);
    // the same line twice: dark round the gold, so it shows on a light floor and a dark one
    for (const [color, width] of [[TIP_DARK, Math.max(4, t * 0.16)], [TIP_GOLD, Math.max(2, t * 0.09)]]) { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke(); }
    ctx.setLineDash([]);
  }
  // as long as the step, a little more than a tile at most: over the way that is meant, not over the whole room
  const dx = b[0] - a[0], dy = b[1] - a[1], far = Math.hypot(dx, dy) || 1, ux = dx / far, uy = dy / far;
  const len = Math.min(t * 1.25, Math.max(t * 1.05, far)), nudge = t * 0.08 * (pulse - 0.5);
  const tipX = a[0] + ux * (Math.max(far, len * 0.7) + t * 0.12 + nudge), tipY = a[1] + uy * (Math.max(far, len * 0.7) + t * 0.12 + nudge);
  /** `back` along the arrow from its tip, `side` across it, both of its length. */
  const p = (back, side) => [tipX - ux * back * len - uy * side * len, tipY - uy * back * len + ux * side * len];
  const { head, half, shaft } = ARROW;
  ctx.beginPath();
  [p(0, 0), p(head, half), p(head, shaft), p(1, shaft), p(1, -shaft), p(head, -shaft), p(head, -half)].forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.6)'; ctx.shadowBlur = t * 0.1; ctx.shadowOffsetY = t * 0.06;
  ctx.strokeStyle = TIP_DARK; ctx.lineWidth = Math.max(3, t * 0.12); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = TIP_GOLD; ctx.fill();
  ctx.strokeStyle = TIP_GOLD;
  if (ring) {
    ctx.lineWidth = Math.max(2, t * 0.08);
    ctx.beginPath();
    ctx.arc(ring[0], ring[1], t * (0.3 + 0.08 * pulse), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}
