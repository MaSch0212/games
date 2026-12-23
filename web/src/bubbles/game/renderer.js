// Bubbles: the board on a canvas. Draws on demand and runs frames only while something moves (a shot, pops, falls,
// the view scrolling). Everything is laid out in level units (one bubble = 1) and scaled to the stage.
import { sfx } from '../../shared/audio';
import { christmasDays, holiday, now as today } from '../../shared/holiday';
import { leftHanded } from '../../shared/prefs';
import { onThemeChange, theme } from '../../shared/theme';
import { boardFrame } from '../../shared/frames';
import { setDeco } from '../../crates/game/paint.js';
import { wardrobe } from '../../crates/state/outfit';
import { BLAST, BOMB, BOMB_R, burn, cannonX, cannonY, cellX, cellY, chamNext, CLEAR, CLOUD, colorOf, COUNT, countOf, fireLine, hueOf, isBreaker, isCham, isCount, isFly, isIce, isKey, isLock, isPaint, isTurn, lineCells, LOW_ROW, MIN_ANGLE, PEG_BAR, place, RH, ROW, STONE, trace, TURN, WILD } from '../core/engine.js';
import { crewMoving, drawCrew } from './crew.js';
import { PAD, paintBreaker, paintBreakerBeam, paintBubble, paintSpecial } from './bubble-art.js';
import { drawBackDeco, drawFloorDeco, drawFrontDeco, drawWallDeco } from './festive.js';

// When nothing moves, the board only idles (the character breathes and blinks, holiday lights twinkle): it is drawn
// IDLE_FPS times a second instead of at the display's rate, as in Crates; phones grow warm when the whole board is
// drawn 60 to 120 times a second for nothing. Shots and other real animations: at most MAX_FPS, also on fast screens.
const IDLE_FPS = 24;
const MAX_FPS = 60;
export const reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
// ?perf: time each part of a frame (window.__bubblesPerf: total ms and frames per part), to find what makes frames slow
const PERF = typeof location !== 'undefined' && new URLSearchParams(location.search).has('perf');
let perfT = 0;
function perfMark(k) {
  const t = performance.now();
  if (k) { const s = (window.__bubblesPerf ??= {}), e = (s[k] ??= { ms: 0, n: 0, max: 0 }); e.ms += t - perfT; e.n++; e.max = Math.max(e.max, t - perfT); }
  perfT = t;
}
/** ms per unit of distance from the shot: how fast the wave of pops, and of falls, runs out. */
const POP_WAVE = 60, FALL_WAVE = 35;
/** Gravity on the bubbles thrown out at a win (level units per s², halved: y = vy t + TOSS_G t²). */
const TOSS_G = 22;
/** ms after the last shot settles before the first bubble left flies out: its falls are through by then. */
const TOSS_DELAY = 650;
const pixelRatio = () => Math.min(2, window.devicePixelRatio || 1);

export const WALL = 0.5; // side walls: their inner faces, seen in perspective like the floor
export const TOP = 0.62; // the centre of the screen's first row, below the ceiling bar
export const FOOT = 1.8; // below the cannon's centre: the floor the cannon and the character stand on
const SPEED = 24; // of a shot, units per second
const RELOAD_MS = 520; // the cannon swapping a colour that left the board
const LOAD_MS = 300; // the reserve moving up into the cannon
const SWAP_MS = 240; // the cannon and the reserve trading places
const WIND_MS = 110; // the cannon drawing back before it fires
const RECOIL_MS = 300; // the barrel kicking back and settling after it fired
const BARREL = 1.24; // from the pivot to the muzzle
const R = 0.5; // a bubble's radius (in the rules)
const COLORS_N = 6; // the plain colours: a cell value above them with a colour shows that colour's bubble (and a mark)
const ICE_MIN = 135; // cell values from here on (ice, keys, locks, paint, fireflies) have an overlay
const BR = 0.44; // as drawn on the board: a little smaller, so holiday shapes have room around them
const FLOOR_BACK = 0.5, FLOOR_FRONT = 1.3; // the floor's walkable top, from its back edge to its front edge (below the cannon's centre)
const REWIND_MS = 420; // an undo: the picture plays like a video tape rewinding (as in Crates)
// light, base and dark tone of each colour
export const COLS = [null,
  ['#ffa0a8', '#e35d6a', '#8f2633'], ['#9ccbff', '#4f9bff', '#1f5aa8'], ['#ffdc97', '#ffb547', '#b5741c'],
  ['#dcf7a8', '#8bd23e', '#3f7a14'], ['#d6c0ff', '#a97cff', '#5f3bb0'], ['#a3f1f8', '#38d0e0', '#13808c']];
/** A colour's tones mixed toward white by f: the lighter bubble under a row breaker's bar, so it stands out. */
const lighter = (cols, f) => cols.map((hex) => {
  const n = parseInt(hex.slice(1), 16), m = (v) => Math.round(v + (255 - v) * f);
  return `rgb(${m(n >> 16)}, ${m((n >> 8) & 255)}, ${m(n & 255)})`;
});
export const LITE = COLS.map((c) => c && lighter(c, 0.32));
const ROOMS = {
  dark: { floor: ['#262d40', '#1b2030'], dot: 'rgba(255, 255, 255, 0.035)', wall: ['#4e5878', '#3f4764'], rim: '#76819f', rimDark: 'rgba(25, 29, 46, 0.55)',
    ceiling: ['#5a6584', '#2f364f'], aim: 'rgba(255, 255, 255, ', base: ['#3f4764', '#232839'], barrel: ['#ffc768', '#c9822a', '#8f5a17'], fade: '20, 23, 31',
    metal: ['#68728f', '#2c3247'], chamber: ['#07090e', '#232839'], bolt: ['#1a1e2b', '#8590ad'], smoke: '205, 211, 226',
    floorTop: ['#4a5373', '#5b6587'], floorFace: ['#323955', '#1c2133'], seam: 'rgba(15, 18, 30, 0.35)', plate: ['#303852', '#1e2330', '#0c0e14'] },
  light: { floor: ['#e4e8f0', '#d3d9e5'], dot: 'rgba(60, 72, 105, 0.07)', wall: ['#8c97b3', '#7c87a4'], rim: '#b3bcd2', rimDark: 'rgba(40, 48, 75, 0.35)',
    ceiling: ['#9aa4bd', '#6b7592'], aim: 'rgba(40, 48, 75, ', base: ['#7c87a4', '#545e7b'], barrel: ['#ffc768', '#d98a1e', '#9c5a0a'], fade: '216, 221, 232',
    metal: ['#b7c0d6', '#6b7592'], chamber: ['#2a3146', '#566079'], bolt: ['#454e69', '#e6eaf3'], smoke: '120, 128, 152',
    floorTop: ['#9aa4bd', '#b3bcd2'], floorFace: ['#6b7592', '#4b5572'], seam: 'rgba(40, 48, 75, 0.25)', plate: ['#ffffff', '#dfe5f0', '#8b96b3'] },
};

/** The colour of a bit of a popped bubble: its own, or grey for a stone, amber for a blast, white for a wild one. */

/** A small mark inside each colour, so the colours can be told apart without seeing them. */
export function glyph(g, c, x, y, s) {
  g.beginPath();
  if (c === 1) g.arc(x, y, s * 0.5, 0, Math.PI * 2);
  else if (c === 2) { g.moveTo(x, y - s * 0.62); g.lineTo(x + s * 0.58, y + s * 0.42); g.lineTo(x - s * 0.58, y + s * 0.42); g.closePath(); }
  else if (c === 3) g.rect(x - s * 0.45, y - s * 0.45, s * 0.9, s * 0.9);
  else if (c === 4) { g.moveTo(x, y - s * 0.65); g.lineTo(x + s * 0.55, y); g.lineTo(x, y + s * 0.65); g.lineTo(x - s * 0.55, y); g.closePath(); }
  else if (c === 5) { for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? s * 0.28 : s * 0.66; g.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a)); } g.closePath(); }
  else { g.arc(x, y, s * 0.55, 0, Math.PI * 2); g.moveTo(x + s * 0.25, y); g.arc(x, y, s * 0.25, 0, Math.PI * 2, true); }
  g.fill();
}

/**
 * opts.follow (default true): the view moves to each state's `top` after a shot; Rush sets the view itself (setView).
 * opts.loseRow: a dashed line that many rows below the top of the screen (Rush: where the run ends).
 * opts.play: a play area's board: as large as the stage allows; on a phone the bubbles reach from edge to edge and the side
 *   walls lie outside the screen (edges: () => whether they are shown). onSize({ unit, width, height, x, y }): its size, the
 *   px of one bubble and the cannon's place on it, for what stands on it. tool: () => something stands on the free side of
 *   the floor (holiday things make room for it).
 * opts.silent: no sounds (the help's little scenes).
 * opts.unit: the editor's board: the px of one bubble; what is taller than the stage is scrolled to (the stage scrolls).
 */
export function createRenderer(canvas, stage, L, opts = {}) {
  const follow = opts.follow ?? true;
  const sound = opts.silent ? () => {} : sfx;
  const ctx = canvas.getContext('2d');
  const TW = L.W + 2 * WALL, TH = TOP + L.view * RH + FOOT;
  let C = ROOMS[theme()];
  let scale = 40, raf = 0, idleTimer = 0, due = 0;
  let st = null; // the state shown
  let view = 0; // the view's top row (animated)
  let aim = null; // degrees, or null
  let flying = null; // { color, path, len, t0, done }
  let effects = []; // pops and falls
  let scroll = null; // { from, to, t0, dur }
  let reload = null; // the cannon swapping a colour that left the board: { from, t0 }
  let pending = null; // what the cannon shows while a shot flies: { cur, next, left }
  let loadAnim = null; // the reserve moving up after a shot: { t0 }
  let swapAnim = null; // the cannon and the reserve trading places: { t0 }
  let fireAnim = null; // the wind-up and the recoil of a shot: { t0 }
  let smoke = []; // puffs from the muzzle, in canvas units: { x, y, vx, vy, t0, dur, r }
  let pointer = null; // the mouse over the board, in canvas units: our own crosshair is drawn there
  let armed = null; // a power-up loaded in the cannon instead of its bubble: 'blast', 'fire' or 'wild'
  // the holiday (decorations, and the character's outfit, which Crates' paint.js draws)
  let deco = null;
  const dressUp = () => { deco = holiday(); setDeco(deco, wardrobe.worn(), deco === 'christmas' && christmasDays(today())); };
  dressUp();
  const crew = { pullT0: -1, hopT0: -1, bangT0: -1, aim: null, mood: null, moodT0: -1, partyEnd: 0 }; // the character beside the cannon (crew.js)
  let rewindT0 = -1e9, vhs = null;
  const sprites = new Map();

  const sx = (x) => WALL + x; // level x to canvas units
  const sy = (y) => TOP + y - view * RH; // level y to canvas units

  /** The picture of cell value c at radius r; 'bar' + colour: a row breaker's bar alone (drawn level over its bubble). */
  /** A bubble's picture (`t`: the tilt of a Christmas ornament, baked in so its light stays level), drawn once. */
  function sprite(c, r, t = 0) {
    const dpr = pixelRatio(), px = Math.ceil(2 * r * PAD * scale * dpr) + 2, key = `${c}|${px}|${deco}|${t}`;
    let pic = sprites.get(key);
    if (pic) return pic;
    pic = document.createElement('canvas');
    pic.width = pic.height = px;
    const g = pic.getContext('2d');
    if (g) {
      const h = px / 2, rr = (px / 2 - 1) / PAD;
      if (c === 'wildbody' || c === 'wildshine') paintSpecial(g, c, h, rr);
      else if (c === STONE || c === BLAST || c === WILD || c === BOMB || c === CLOUD || c === TURN || c === COUNT || c === CLEAR) paintSpecial(g, c === STONE ? 'stone' : c === BLAST ? 'blast' : c === BOMB ? 'bomb' : c === CLOUD ? 'cloud' : c === TURN ? 'turn' : c === COUNT ? 'count' : c === CLEAR ? 'glass' : 'wild', h, rr);
      else if (typeof c === 'string') { // a row breaker's parts: its lighter bubble, the beam and the bar
        const col = Number(c.slice(4));
        if (c.startsWith('lite')) paintBubble(g, deco, LITE[col], h, rr, glyph, col, t);
        else if (c.startsWith('beam')) paintBreakerBeam(g, h, rr, COLS[col]);
        else paintBreaker(g, h, rr, glyph, col, COLS[col]);
      }
      else { const col = hueOf(c); paintBubble(g, deco, COLS[col], h, rr, glyph, col, t); }
    }
    sprites.set(key, pic);
    return pic;
  }
  /** A row breaker's beam of light (it pulses) and its bar over it: both stay level, whatever the bubble's tilt. */
  function breakerBar(c, x, y, r = BR, alpha = 1) {
    const size = r <= BR * 1.02 ? BR : BR * 1.5, s = r * PAD + 1 / scale;
    const p = reducedMotion ? 0.85 : 0.7 + 0.3 * Math.sin(performance.now() / 320);
    ctx.globalAlpha = alpha * p;
    ctx.drawImage(sprite(`beam${colorOf(c)}`, size), x - s, y - s, 2 * s, 2 * s);
    ctx.globalAlpha = alpha;
    ctx.drawImage(sprite(`bars${colorOf(c)}`, size), x - s, y - s, 2 * s, 2 * s);
    ctx.globalAlpha = 1;
  }
  /**
   * Text of `size` board units at (x, y), outlined when stroke is given. Drawn at a real font size and scaled down:
   * Firefox draws nothing for a font below about a pixel, and the board's units are far smaller than that.
   */
  function label(text, x, y, size, { fill = '#ffffff', stroke = '', lineWidth = 0, baseline = 'middle' } = {}) {
    const k = size / 40;
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
    ctx.font = '800 40px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = baseline;
    if (stroke) { ctx.lineWidth = lineWidth / k; ctx.strokeStyle = stroke; ctx.strokeText(text, 0, 0); }
    ctx.fillStyle = fill; ctx.fillText(text, 0, 0);
    ctx.restore();
  }
  /** What a countdown and a chameleon show on top: the shots to go, the colour that comes next. */
  function marks(c, x, y, r = BR) {
    if (isCount(c)) { // its number on the watch's face: the shots left before it turns to stone
      label(String(countOf(c)), x, y + r * 0.05, r * 0.8, { fill: countOf(c) <= 1 ? '#d8321e' : '#2a1d08' });
    }
    if (isCham(c)) { // the colour it turns next, as a bubble on its shoulder (over the neighbours)
      const nx = x + r * 0.58, ny = y - r * 0.58, nr = r * 0.46;
      ctx.fillStyle = 'rgba(16, 18, 28, 0.8)'; ctx.beginPath(); ctx.arc(nx, ny, nr + r * 0.09, 0, Math.PI * 2); ctx.fill();
      ctx.drawImage(sprite(chamNext(c), BR), nx - nr * PAD, ny - nr * PAD, 2 * nr * PAD, 2 * nr * PAD);
    }
  }
  /**
   * What ice, locks, keys, paint and fireflies show over their bubble: a block of ice, a padlock, a key, a paint mark,
   * a glowing firefly.
   */
  function overlay(c, x, y, r) {
    ctx.save();
    if (isIce(c)) { // a block of ice: a frosted hexagon over the bubble, a light edge and two streaks of shine
      ctx.beginPath();
      for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2 + Math.PI / 6; ctx[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r * 1.08, y + Math.sin(a) * r * 1.08); }
      ctx.closePath();
      ctx.fillStyle = 'rgba(205, 238, 255, 0.3)'; ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)'; ctx.lineWidth = r * 0.08; ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)'; ctx.lineWidth = r * 0.09; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x - r * 0.55, y - r * 0.1); ctx.lineTo(x - r * 0.15, y - r * 0.55); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - r * 0.35, y + r * 0.25); ctx.lineTo(x + r * 0.1, y - r * 0.2); ctx.stroke();
    } else if (isLock(c)) { // a padlock over a darkened bubble
      ctx.fillStyle = 'rgba(10, 12, 20, 0.28)'; ctx.beginPath(); ctx.arc(x, y, r * 0.98, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#2a2d36'; ctx.lineWidth = r * 0.26;
      ctx.beginPath(); ctx.arc(x, y - r * 0.12, r * 0.3, Math.PI, 0); ctx.stroke();
      ctx.strokeStyle = '#c9ced9'; ctx.lineWidth = r * 0.13;
      ctx.beginPath(); ctx.arc(x, y - r * 0.12, r * 0.3, Math.PI, 0); ctx.stroke();
      const g = ctx.createLinearGradient(0, y - r * 0.15, 0, y + r * 0.55);
      g.addColorStop(0, '#ffe08a'); g.addColorStop(1, '#b67f1c');
      ctx.fillStyle = g; ctx.strokeStyle = '#3a2808'; ctx.lineWidth = r * 0.07;
      ctx.beginPath(); ctx.roundRect(x - r * 0.46, y - r * 0.14, r * 0.92, r * 0.68, r * 0.12); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#3a2808'; ctx.beginPath(); ctx.arc(x, y + r * 0.13, r * 0.1, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(x - r * 0.04, y + r * 0.13, r * 0.08, r * 0.22);
    } else if (isKey(c)) { // a golden key across the bubble
      ctx.translate(x, y); ctx.rotate(-Math.PI / 4);
      ctx.strokeStyle = '#3a2808'; ctx.lineWidth = r * 0.3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-r * 0.2, 0); ctx.lineTo(r * 0.62, 0); ctx.moveTo(r * 0.42, 0); ctx.lineTo(r * 0.42, r * 0.22); ctx.moveTo(r * 0.6, 0); ctx.lineTo(r * 0.6, r * 0.2); ctx.stroke();
      ctx.beginPath(); ctx.arc(-r * 0.42, 0, r * 0.26, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = r * 0.14;
      ctx.beginPath(); ctx.moveTo(-r * 0.2, 0); ctx.lineTo(r * 0.62, 0); ctx.moveTo(r * 0.42, 0); ctx.lineTo(r * 0.42, r * 0.22); ctx.moveTo(r * 0.6, 0); ctx.lineTo(r * 0.6, r * 0.2); ctx.stroke();
      ctx.beginPath(); ctx.arc(-r * 0.42, 0, r * 0.26, 0, Math.PI * 2); ctx.stroke();
    } else if (isPaint(c)) { // a paint bucket on the rainbow: a white pail, its paint every colour, a drip down its side
      ctx.lineWidth = r * 0.06; ctx.strokeStyle = 'rgba(25, 25, 35, 0.85)';
      ctx.beginPath(); ctx.arc(x, y - r * 0.18, r * 0.42, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke(); // the handle
      const top = y - r * 0.2, bot = y + r * 0.5;
      const g = ctx.createLinearGradient(x - r * 0.4, 0, x + r * 0.4, 0);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.7, '#e6eaf1'); g.addColorStop(1, '#b9c1cf');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(x - r * 0.42, top); ctx.lineTo(x + r * 0.42, top); ctx.lineTo(x + r * 0.32, bot);
      ctx.quadraticCurveTo(x, bot + r * 0.1, x - r * 0.32, bot); ctx.closePath(); ctx.fill(); ctx.stroke();
      const p = ctx.createLinearGradient(x - r * 0.42, 0, x + r * 0.42, 0);
      for (let k = 1; k <= COLORS_N; k++) p.addColorStop((k - 1) / (COLORS_N - 1), COLS[k][1]);
      ctx.fillStyle = p;
      ctx.beginPath(); ctx.ellipse(x, top, r * 0.42, r * 0.13, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.roundRect(x + r * 0.08, top, r * 0.11, r * 0.34, r * 0.055); ctx.fill(); // the drip
    } else if (isFly(c)) { // a firefly glowing inside: its light pulses
      const p = reducedMotion ? 0.6 : 0.5 + 0.5 * Math.sin(performance.now() / 380 + x * 3);
      // a small bright core, so the bubble's colour still shows around it; the halo reaches past its edge
      const hr = r * (1.05 + 0.2 * p), gl = ctx.createRadialGradient(x, y, 0, x, y, hr);
      gl.addColorStop(0, 'rgba(255, 252, 200, 0.95)'); gl.addColorStop(0.22, `rgba(240, 255, 150, ${0.45 + 0.2 * p})`);
      gl.addColorStop(0.55, 'rgba(220, 255, 110, 0.12)'); gl.addColorStop(0.85, `rgba(210, 255, 90, ${0.18 + 0.12 * p})`); gl.addColorStop(1, 'rgba(200, 255, 80, 0)');
      ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(x, y, hr, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      // the firefly: two wings, a dark body with a head, and its glowing tail
      for (const s of [1, -1]) { ctx.beginPath(); ctx.ellipse(x + s * r * 0.3, y - r * 0.22, r * 0.3, r * 0.16, s * 0.6, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#3b3410'; ctx.beginPath(); ctx.ellipse(x, y - r * 0.02, r * 0.13, r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x, y - r * 0.36, r * 0.1, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fbff9c'; ctx.beginPath(); ctx.arc(x, y + r * 0.3, r * 0.17, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  /** A power-up as it sits in the cannon or flies: a blast bubble, a rainbow bubble or a fireball. */
  function powerShot(kind, x, y, r = BR, dir = null, alpha = 1) {
    if (kind === 'blast') { bubble(BLAST, x, y, r, alpha); return; }
    if (kind === 'wild') { bubble(WILD, x, y, r, alpha); return; }
    const p = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(performance.now() / 70);
    if (dir) { // a trail of embers behind it
      ctx.fillStyle = 'rgba(255, 140, 40, 0.5)';
      for (let k = 1; k <= 4; k++) { ctx.beginPath(); ctx.arc(x - dir.x * r * k * 0.7, y - dir.y * r * k * 0.7, r * (0.6 - k * 0.11), 0, Math.PI * 2); ctx.fill(); }
    }
    const gl = ctx.createRadialGradient(x, y, 0, x, y, r * 1.5);
    gl.addColorStop(0, 'rgba(255, 255, 220, 1)'); gl.addColorStop(0.35, 'rgba(255, 200, 60, 0.95)'); gl.addColorStop(0.7, `rgba(255, 90, 20, ${0.55 + 0.2 * p})`); gl.addColorStop(1, 'rgba(255, 60, 0, 0)');
    ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(x, y, r * 1.5, 0, Math.PI * 2); ctx.fill();
  }
  /** A turning breaker's bar along its line now (d: 0 across, 1 /, 2 \\), glowing. */
  function turnBar(d, x, y, r) {
    const a = d === 0 ? 0 : d === 1 ? -Math.PI / 3 : Math.PI / 3, p = reducedMotion ? 0.8 : 0.65 + 0.35 * Math.sin(performance.now() / 300);
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    ctx.fillStyle = `rgba(120, 210, 255, ${0.35 * p})`;
    ctx.beginPath(); ctx.roundRect(-r * 1.05, -r * 0.3, r * 2.1, r * 0.6, r * 0.3); ctx.fill();
    ctx.fillStyle = '#eaf8ff'; ctx.strokeStyle = 'rgba(10, 30, 50, 0.8)'; ctx.lineWidth = r * 0.08;
    ctx.beginPath(); ctx.roundRect(-r * 0.86, -r * 0.14, r * 1.72, r * 0.28, r * 0.14); ctx.fill(); ctx.stroke();
    // arrow tips at both ends, so the line reads as reaching on
    ctx.fillStyle = '#eaf8ff';
    for (const s of [1, -1]) { ctx.beginPath(); ctx.moveTo(s * r * 1.02, 0); ctx.lineTo(s * r * 0.74, -r * 0.24); ctx.lineTo(s * r * 0.74, r * 0.24); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    ctx.restore();
  }
  /** A bubble (a cell value: a colour or a special bubble) at (x, y), radius r, faded to alpha, turned by rot (radians). */
  function bubble(c, x, y, r = BR, alpha = 1, rot = 0, bar = true) {
    if (!c || r < 0.02) return; // nothing to see (a bubble that starts growing in)
    // a Christmas ornament hangs askew: the tilt is baked into its sprite (in steps), so its light stays on the upper
    // left; the special bubbles are no ornaments and stay level
    const t = rot && colorOf(c) && !(isKey(c) || isPaint(c) || isFly(c)) ? Math.round(rot / TILT_STEP) * TILT_STEP : 0;
    rot = c === WILD && !reducedMotion ? performance.now() / 2600 : 0; // the wild bubble's rainbow turns slowly
    // two sprite sizes only (the board's, and a larger one for bubbles that grow as they pop), scaled to r: a sprite
    // per size would paint a new one for every frame of a growing pop, which made big pops stutter
    const size = r <= BR * 1.02 ? BR : BR * 1.5, s = r * PAD + 1 / scale;
    // chameleons are bubbles of their colour with a mark on top; turning breakers share one body, countdowns another
    const pic = sprite(isBreaker(c) ? `lite${colorOf(c)}` : c === WILD || isPaint(c) ? 'wildbody' : isTurn(c) ? TURN : isCount(c) ? COUNT : c > COLORS_N && hueOf(c) ? hueOf(c) : c, size, t);
    ctx.globalAlpha = alpha;
    if (rot) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
      ctx.drawImage(pic, -s, -s, 2 * s, 2 * s);
      ctx.restore();
    } else ctx.drawImage(pic, x - s, y - s, 2 * s, 2 * s);
    if (c === WILD || isPaint(c)) ctx.drawImage(sprite('wildshine', size), x - s, y - s, 2 * s, 2 * s); // its shine stays put
    if (isBreaker(c) && bar) breakerBar(c, x, y, r, alpha);
    if (isTurn(c)) turnBar(c - TURN, x, y, r);
    if (bar) marks(c, x, y, r);
    if (c > ICE_MIN) overlay(c, x, y, r);
    if (c === BOMB) { // its fuse sparks
      const p = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(performance.now() / 90);
      const fx = x + r * 0.4, fy = y - r * 1.12, gl = ctx.createRadialGradient(fx, fy, 0, fx, fy, r * (0.3 + 0.2 * p));
      gl.addColorStop(0, 'rgba(255, 250, 210, 0.95)'); gl.addColorStop(1, 'rgba(255, 150, 30, 0)');
      ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(fx, fy, r * (0.3 + 0.2 * p), 0, Math.PI * 2); ctx.fill();
    }
    if (c === BLAST) { // its core glows, a little brighter and dimmer
      const p = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(performance.now() / 260);
      const gl = ctx.createRadialGradient(x, y, 0, x, y, r * 0.9);
      gl.addColorStop(0, `rgba(255, 200, 90, ${0.35 + 0.3 * p})`); gl.addColorStop(1, 'rgba(255, 140, 30, 0)');
      ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(x, y, r * 0.9, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    if (opts.play) {
      const edges = opts.edges?.() ?? true, pad = edges && w < TW / TH * h + 24 ? 12 : 0; // room for its shadow at the sides
      scale = Math.max(8, Math.min(edges ? (w - 2 * pad) / TW : w / (L.W + 0.06), h / TH));
    } else if (opts.unit) scale = opts.unit;
    else {
      // room around the board for its shadow (the stage clips what goes beyond it); on a phone the board takes the width
      const pad = w < 560 ? 3 : Math.min(28, w * 0.05);
      scale = Math.max(8, Math.min((w - 2 * pad) / TW, (h - pad) / TH));
    }
    const dpr = pixelRatio();
    canvas.style.width = `${TW * scale}px`;
    canvas.style.height = `${TH * scale}px`;
    canvas.width = Math.round(TW * scale * dpr);
    canvas.height = Math.round(TH * scale * dpr);
    sprites.clear();
    opts.onSize?.({ unit: scale, width: TW * scale, height: TH * scale, x: sx(cannonX(L)) * scale, y: (TOP + (cannonY(0, L.view))) * scale });
    draw();
  }

  const cy = () => sy(cannonY(view, L.view));
  // On the floor, from the cannon towards the hand: its lever, the character, the reserve on its raised plate.
  const side = () => (leftHanded() ? -1 : 1);
  const nextAt = () => ({ x: sx(cannonX(L)) + side() * 3.85, y: cy() + 0.47, r: 0.42 });
  /** Christmas: how far an ornament on cell i hangs turned (the same each time). */
  const TILT_STEP = 0.075; // radians: an ornament's tilt in steps, a sprite for each
  const tilt = (i) => (Math.sin(i * 12.9898) * 43758.5453 % 1) * 0.45;

  function drawRoom() {
    const g = ctx.createLinearGradient(0, 0, 0, TH);
    g.addColorStop(0, C.floor[0]); g.addColorStop(1, C.floor[1]);
    ctx.fillStyle = g;
    ctx.fillRect(WALL, 0, L.W, TH);
    // faint dots where bubbles can sit, so the grid can be read
    ctx.fillStyle = C.dot;
    const r0 = Math.floor(view), r1 = Math.ceil(view) + L.view;
    for (let r = Math.max(0, r0); r <= r1; r++) {
      const y = sy(r * RH);
      if (y > cy() - 0.8) break;
      for (let c = 0; c < L.rowW(r); c++) { ctx.beginPath(); ctx.arc(sx(c + 0.5 + (r & 1 ? 0.5 : 0)), y, 0.06, 0, Math.PI * 2); ctx.fill(); }
    }
    drawWalls();
    drawWallDeco(ctx, deco, { left: WALL / 2, right: TW - WALL / 2, top: Math.max(0, sy(0) - R) + 0.3, bottom: cy() + FLOOR_BACK - 0.2 }, performance.now());
    drawFloor();
    // the ceiling, while it is on screen
    const ceil = sy(0) - R;
    if (ceil > -0.3) {
      const cg = ctx.createLinearGradient(0, ceil - 0.2, 0, ceil);
      cg.addColorStop(0, C.ceiling[0]); cg.addColorStop(1, C.ceiling[1]);
      ctx.fillStyle = cg;
      ctx.fillRect(0, 0, TW, Math.max(0, ceil));
      ctx.fillStyle = C.rim;
      ctx.fillRect(0, ceil - 0.04, TW, 0.04);
    }
  }

  // The room in perspective: the side walls' inner faces and the floor's top narrow towards a point in the middle of
  // the screen, above the floor (persp): their back edges are where the play area is.
  function persp() {
    const y0 = cy() + FLOOR_BACK, y1 = cy() + FLOOR_FRONT, mid = TW / 2, k = (mid - WALL) / mid;
    return { y0, y1, mid, k, vy: (y0 - k * y1) / (1 - k) };
  }
  /** On the left wall's face: the point at depth f (0 front, 1 back) on the line that is at `yb` on the back edge. */
  const wallPt = (p, yb, f) => { const yf = p.vy + (yb - p.vy) / p.k; return [f * WALL, yf + (yb - yf) * f]; };

  /**
   * The side walls: their inner faces seen from the room, stone courses running back to the vanishing point, a lit
   * front edge and a dark line where they meet the back.
   */
  function drawWalls() {
    const p = persp(), now = performance.now();
    for (const side of [0, 1]) {
      ctx.save();
      if (side) { ctx.translate(TW, 0); ctx.scale(-1, 1); } // the right wall is the left one mirrored
      const g = ctx.createLinearGradient(0, 0, WALL, 0);
      g.addColorStop(0, C.wall[0]); g.addColorStop(1, C.wall[1]);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(WALL, 0); ctx.lineTo(WALL, p.y0); ctx.lineTo(0, p.y1); ctx.closePath(); ctx.fill();
      ctx.save(); ctx.clip();
      // the courses: every 0.9 on the back edge, with joints at a third and two thirds of the depth, staggered
      ctx.strokeStyle = C.seam; ctx.lineWidth = 0.025;
      const off = ((view * RH) % 0.9 + 0.9) % 0.9; // they scroll with the level, like the room
      for (let n = -1, yb = -off; yb < p.y0 + 0.9; yb += 0.9, n++) {
        const [ax, ay] = wallPt(p, yb, 0), [bx, by] = wallPt(p, yb, 1);
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
        const f = (n + Math.round(view * RH / 0.9)) % 2 ? 0.33 : 0.66, [jx, jy] = wallPt(p, yb, f), [kx, ky] = wallPt(p, yb + 0.9, f);
        ctx.beginPath(); ctx.moveTo(jx, jy); ctx.lineTo(kx, ky); ctx.stroke();
      }
      ctx.restore();
      // the edges: lit at the front, dark where the wall meets the back of the room
      ctx.fillStyle = C.rim; ctx.fillRect(0, 0, 0.05, p.y1);
      ctx.strokeStyle = C.rimDark; ctx.lineWidth = 0.05;
      ctx.beginPath(); ctx.moveTo(WALL, 0); ctx.lineTo(WALL, p.y0); ctx.stroke();
      ctx.restore();
    }
  }

  /** Pegs: metal bars between the bubbles and the cannon, fixed to the screen, with a bolt at each end. */
  function drawPegs() {
    for (const [x1, y1, x2, y2] of L.pegs) {
      const ax = sx(x1), ay = TOP + y1, bx = sx(x2), by = TOP + y2;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)'; ctx.lineWidth = 2 * PEG_BAR + 0.06; // a shadow below it
      ctx.beginPath(); ctx.moveTo(ax, ay + 0.08); ctx.lineTo(bx, by + 0.08); ctx.stroke();
      const nx = -(by - ay), ny = bx - ax, nl = Math.hypot(nx, ny) || 1;
      const g = ctx.createLinearGradient(ax + (nx / nl) * PEG_BAR, ay + (ny / nl) * PEG_BAR, ax - (nx / nl) * PEG_BAR, ay - (ny / nl) * PEG_BAR);
      g.addColorStop(0, C.metal[1]); g.addColorStop(0.45, '#dfe5f2'); g.addColorStop(1, C.metal[0]);
      ctx.strokeStyle = g; ctx.lineWidth = 2 * PEG_BAR;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      for (const [x, y] of [[ax, ay], [bx, by]]) {
        ctx.fillStyle = C.bolt[0]; ctx.beginPath(); ctx.arc(x, y, PEG_BAR * 0.7, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = C.bolt[1]; ctx.beginPath(); ctx.arc(x - 0.015, y - 0.02, PEG_BAR * 0.3, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }

  /**
   * The floor at the bottom, seen a little from above: a top of stone tiles narrowing to the back, a lit front edge and
   * a front face of blocks. The cannon and the character stand on it; the reserve comes up through a hole in it.
   */
  function drawFloor() {
    // the top, between the walls; the seams run towards the middle at the back, so it seems to go back into the room
    const { y0, y1, mid, k } = persp(), xl = WALL, xr = TW - WALL;
    const top = ctx.createLinearGradient(0, y0, 0, y1);
    top.addColorStop(0, C.floorTop[0]); top.addColorStop(1, C.floorTop[1]);
    ctx.fillStyle = top;
    const shape = () => { ctx.beginPath(); ctx.moveTo(xl, y0); ctx.lineTo(xr, y0); ctx.lineTo(TW, y1); ctx.lineTo(0, y1); ctx.closePath(); };
    shape(); ctx.fill();
    ctx.save();
    shape(); ctx.clip();
    ctx.strokeStyle = C.seam; ctx.lineWidth = 0.025;
    for (let i = -7; i <= 7; i++) {
      const xf = mid + i * 0.95;
      ctx.beginPath(); ctx.moveTo(xf, y1); ctx.lineTo(mid + (xf - mid) * k, y0); ctx.stroke();
    }
    const ym = y0 + (y1 - y0) * 0.45, wm = mid * (k + (1 - k) * 0.45);
    ctx.beginPath(); ctx.moveTo(mid - wm, ym); ctx.lineTo(mid + wm, ym); ctx.stroke();
    // shade where the floor meets the back and the side walls
    const sh = ctx.createLinearGradient(0, y0, 0, y0 + 0.2);
    sh.addColorStop(0, 'rgba(0, 0, 0, 0.35)'); sh.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = sh; ctx.fillRect(xl, y0, xr - xl, 0.2);
    ctx.restore();
    ctx.strokeStyle = C.rimDark; ctx.lineWidth = 0.04; // where it meets the walls
    ctx.beginPath(); ctx.moveTo(xl, y0); ctx.lineTo(0, y1); ctx.moveTo(xr, y0); ctx.lineTo(TW, y1); ctx.stroke();
    // the front: a lit edge, then a face of blocks
    ctx.fillStyle = C.rim; ctx.fillRect(0, y1, TW, 0.05);
    const face = ctx.createLinearGradient(0, y1, 0, TH);
    face.addColorStop(0, C.floorFace[0]); face.addColorStop(1, C.floorFace[1]);
    ctx.fillStyle = face; ctx.fillRect(0, y1 + 0.05, TW, TH - y1);
    ctx.strokeStyle = C.seam; ctx.lineWidth = 0.025;
    const rowY = y1 + 0.05 + (TH - y1) * 0.5;
    ctx.beginPath(); ctx.moveTo(0, rowY); ctx.lineTo(TW, rowY); ctx.stroke();
    for (let x = 0.4; x < TW; x += 1.2) {
      ctx.beginPath(); ctx.moveTo(x, y1 + 0.05); ctx.lineTo(x, rowY); ctx.moveTo(x + 0.6, rowY); ctx.lineTo(x + 0.6, TH); ctx.stroke();
    }
  }
  /** The raised plate the reserve lies on, ringed in gold: a tap on it swaps. */
  function drawPlate() {
    const n = nextAt(), r = 0.76;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath(); ctx.ellipse(n.x, n.y + 0.2, r + 0.06, r + 0.02, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = C.plate[2];
    ctx.beginPath(); ctx.arc(n.x, n.y + 0.11, r, 0, Math.PI * 2); ctx.fill();
    const g = ctx.createLinearGradient(0, n.y - r, 0, n.y + r);
    g.addColorStop(0, C.plate[0]); g.addColorStop(1, C.plate[1]);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(n.x, n.y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffb547'; ctx.lineWidth = 0.04;
    ctx.beginPath(); ctx.arc(n.x, n.y, r - 0.02, 0, Math.PI * 2); ctx.stroke();
  }

  function floorAt() {
    const cx = sx(cannonX(L)), c0 = cy(), far = (edge, tool) => (opts.tool?.() ? tool : edge);
    return { x0: WALL, w: L.W, back: c0 + FLOOR_BACK, front: c0 + FLOOR_FRONT, cannon: { x: cx, y: c0 }, props: side() < 0 ? { x0: cx + 1.2, x1: far(TW - WALL - 0.3, cx + 3) } : { x0: far(WALL + 0.3, cx - 3), x1: cx - 1.2 } };
  }

  let shadowPic = null;
  /** A soft round shadow, drawn once per size of the board. */
  function shadowSprite() {
    const px = Math.max(8, Math.round(BR * 2.7 * scale * pixelRatio()));
    if (shadowPic?.width === px) return shadowPic;
    shadowPic = document.createElement('canvas');
    shadowPic.width = shadowPic.height = px;
    const g = shadowPic.getContext('2d');
    if (g) {
      const gr = g.createRadialGradient(px / 2, px / 2, 0, px / 2, px / 2, px / 2);
      gr.addColorStop(0, 'rgba(0, 0, 0, 0.42)'); gr.addColorStop(0.55, 'rgba(0, 0, 0, 0.22)'); gr.addColorStop(1, 'rgba(0, 0, 0, 0)');
      g.fillStyle = gr; g.fillRect(0, 0, px, px);
    }
    return shadowPic;
  }

  function drawBoard() {
    if (!st) return;
    const fading = new Set(effects.map((e) => e.cell));
    // a soft shadow under every bubble, on the back wall: it gives the board depth
    const sh = shadowSprite(), ss = BR * 1.35;
    for (let i = 0; i < L.N; i++) {
      if (!st.cells[i] || fading.has(i)) continue;
      const y = sy(cellY(L, i));
      if (y < -R || y > TH) continue;
      ctx.drawImage(sh, sx(cellX(L, i)) + 0.05 - ss, y + 0.14 - ss, 2 * ss, 2 * ss);
    }
    for (let i = 0; i < L.N; i++) {
      const c = st.cells[i];
      if (!c || fading.has(i)) continue;
      const y = sy(cellY(L, i));
      if (y < -R || y > TH) continue;
      bubble(c, sx(cellX(L, i)), y, BR, 1, deco === 'christmas' ? tilt(i) : 0, false);
    }
    // row breakers' beams and bars last, over their neighbours, so they show at a glance
    for (let i = 0; i < L.N; i++) {
      const c = st.cells[i];
      if (!(isBreaker(c) || isCount(c) || isCham(c)) || fading.has(i)) continue;
      const y = sy(cellY(L, i));
      if (y < -R || y > TH) continue;
      if (isBreaker(c)) breakerBar(c, sx(cellX(L, i)), y); else marks(c, sx(cellX(L, i)), y);
    }
    // the rows above the screen fade out (the notes above the board say how many there are)
    if (sy(0) - R < -0.3) {
      const fg = ctx.createLinearGradient(0, 0, 0, 1.2);
      fg.addColorStop(0, `rgba(${C.fade}, 0.85)`); fg.addColorStop(1, `rgba(${C.fade}, 0)`);
      ctx.fillStyle = fg;
      ctx.fillRect(WALL, 0, L.W, 1.2);
    }
  }

  /** What the aimed shot would pop: { base, cell, view, popped } (see drawAim). */
  let popCache = null;
  let over = false; // the level is lost: nothing left to aim
  let aimOff = false; // a finger held below the cannon: the shot is called off, so no line and no outlines
  function drawAim() {
    // while a shot is on its way, the line already goes over the board as it will be once it lands: the next shot can
    // be aimed and fired at once
    const base = current ? current.after : st;
    if (aim == null || aimOff || over || !base || base.left === 0) return;
    // a fireball goes straight, through everything, to a wall or the top of the screen
    const fire = armed === 'fire', vb = { ...base, top: view };
    const tr = fire ? { ...fireLine(L, vb, aim), cell: -1, blocked: false } : trace(L, vb, aim);
    ctx.fillStyle = `${C.aim}0.55)`;
    let carry = 0.4; // distance to the next dot
    for (let k = 1; k < tr.path.length; k++) {
      const a = tr.path[k - 1], b = tr.path[k];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      let d = carry;
      for (; d < len; d += 0.42) {
        const f = d / len;
        ctx.beginPath(); ctx.arc(sx(a.x + (b.x - a.x) * f), sy(a.y + (b.y - a.y) * f), 0.075, 0, Math.PI * 2); ctx.fill();
      }
      carry = d - len;
    }
    if (tr.blocked) { // nothing up there to stick to: a red cross where it would stop, and no shot
      const e = tr.path[tr.path.length - 1], x = sx(e.x), y = sy(e.y) + 0.05, d = 0.17;
      ctx.save();
      ctx.lineCap = 'round';
      for (const [w, col] of [[0.16, 'rgba(10, 12, 20, 0.6)'], [0.08, '#ff6470']]) {
        ctx.strokeStyle = col; ctx.lineWidth = w;
        ctx.beginPath(); ctx.moveTo(x - d, y - d); ctx.lineTo(x + d, y + d); ctx.moveTo(x + d, y - d); ctx.lineTo(x - d, y + d); ctx.stroke();
      }
      ctx.restore();
    }
    if (tr.cell >= 0 || fire) {
      // the bubbles this shot would pop get an outline (not those that would only fall); worked out again only when
      // the board, the bubble in the cannon or the landing cell changes (for a fireball: its angle)
      const key = fire ? `f${Math.round(aim * 20)}` : tr.cell;
      if (!popCache || popCache.base !== base || popCache.cell !== key || popCache.view !== view || popCache.power !== armed) {
        const r = fire ? burn(L, vb, aim) : place(L, vb, tr.cell, armed);
        popCache = { base, cell: key, view, power: armed, popped: r.popped.filter((i) => i !== tr.cell) };
      }
      if (popCache.popped.length) {
        ctx.save();
        for (const [w, col] of [[0.13, 'rgba(10, 12, 20, 0.55)'], [0.06, 'rgba(255, 255, 255, 0.95)']]) {
          ctx.strokeStyle = col; ctx.lineWidth = w;
          ctx.beginPath();
          for (const i of popCache.popped) {
            const x = sx(cellX(L, i)), y = sy(cellY(L, i));
            if (y < -R || y > TH) continue;
            ctx.moveTo(x + BR + 0.05, y);
            ctx.arc(x, y, BR + 0.05, 0, Math.PI * 2);
          }
          ctx.stroke();
        }
        ctx.restore();
      }
      if (fire) return;
      ctx.strokeStyle = `${C.aim}0.7)`; ctx.lineWidth = 0.05; ctx.setLineDash([0.12, 0.1]);
      ctx.beginPath(); ctx.arc(sx(cellX(L, tr.cell)), sy(cellY(L, tr.cell)), BR, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      if (armed) powerShot(armed, sx(cellX(L, tr.cell)), sy(cellY(L, tr.cell)), BR, null, 0.32);
      else bubble(base.cur, sx(cellX(L, tr.cell)), sy(cellY(L, tr.cell)), BR, 0.28);
    }
  }

  const ease = (t) => 1 - Math.pow(1 - Math.min(1, t), 3);
  /** A scale from 0 to 1 with a small overshoot, for a bubble growing in. */
  const grow = (t) => (t <= 0 ? 0 : t < 0.7 ? (t / 0.7) * 1.12 : t < 1 ? 1.12 - 0.12 * ((t - 0.7) / 0.3) : 1);
  /** A bubble on its way between its plate and the cannon (e: 0 to 1), on an arc over the character (side 1: higher). */
  function travel(color, from, to, e, side) {
    const lift = Math.sin(Math.PI * e) * (side > 0 ? 1.55 : 1.2);
    bubble(color, from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e - lift, from.r + (to.r - from.r) * e);
  }
  /** The bubble in the cannon; after a colour left the board, the old one bursts and the new one grows in. */
  function drawLoaded(color, c, now) {
    if (flying && !pending) return;
    const t = reload ? (now - reload.t0) / RELOAD_MS : 1;
    if (t >= 1) { reload = null; bubble(color, c.x, c.y, c.r); return; }
    if (t < 0) { bubble(reload.from, c.x, c.y, c.r); return; } // until the pops on the board begin
    const a = Math.min(1, t / 0.4);
    if (a < 1) {
      bubble(reload.from, c.x, c.y, c.r * (1 + 0.5 * a), 1 - a);
      ctx.fillStyle = COLS[reload.from][0];
      ctx.globalAlpha = 1 - a;
      for (let k = 0; k < 6; k++) {
        const ang = (k * Math.PI) / 3 + 0.4, d = 0.45 + a * 0.55;
        ctx.beginPath(); ctx.arc(c.x + Math.cos(ang) * d, c.y + Math.sin(ang) * d, 0.08 * (1 - a), 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    bubble(color, c.x, c.y, c.r * grow((t - 0.3) / 0.7));
  }
  /** The sign at the reserve's plate that says it can be swapped: two crossing arrows on gold. */
  function swapMarker(n) {
    const x = n.x + side() * 0.53, y = n.y - 0.72, u = 0.34 / 24;
    ctx.fillStyle = '#ffb547';
    ctx.beginPath(); ctx.arc(x, y, 0.31, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.translate(x - 12 * u, y - 12 * u); ctx.scale(u, u);
    ctx.strokeStyle = '#1a1300'; ctx.lineWidth = 2.6; ctx.lineCap = ctx.lineJoin = 'round';
    ctx.beginPath();
    for (const dy of [0, 12]) { ctx.moveTo(18, 2 + dy); ctx.lineTo(22, 6 + dy); ctx.lineTo(18, 10 + dy); }
    ctx.moveTo(2, 18); ctx.lineTo(4, 18); ctx.bezierCurveTo(9, 18, 11, 6, 16, 6); ctx.lineTo(22, 6);
    ctx.moveTo(2, 6); ctx.lineTo(4, 6); ctx.quadraticCurveTo(6.4, 6, 7.6, 8.2);
    ctx.moveTo(22, 18); ctx.lineTo(16, 18); ctx.quadraticCurveTo(13.6, 18, 12.4, 15.8);
    ctx.stroke();
    ctx.restore();
  }

  /** Puffs of smoke: they grow, drift and fade. */
  function drawSmoke(now) {
    smoke = smoke.filter((p) => now - p.t0 < p.dur);
    for (const p of smoke) {
      const t = (now - p.t0) / p.dur;
      if (t < 0) continue;
      const s = (now - p.t0) / 1000, slow = 1 - t * 0.6; // the puffs slow down as they spread
      const px = p.x + p.vx * s * slow, py = p.y + p.vy * s * slow - 0.35 * s; // and rise a little
      const r = p.r * (0.6 + 1.5 * ease(t)), alpha = 0.6 * (1 - t) * Math.min(1, t * 8);
      const g = ctx.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, `rgba(${C.smoke}, ${alpha})`); g.addColorStop(0.6, `rgba(${C.smoke}, ${alpha * 0.5})`); g.addColorStop(1, `rgba(${C.smoke}, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawCannon(now) {
    const x = sx(cannonX(L)), y = cy();
    // how far the barrel is drawn back (wind-up, then the kick of the shot) and how much the chamber glows
    let back = 0, glow = 0;
    if (fireAnim) {
      const t = now - fireAnim.t0;
      if (t < WIND_MS) { back = 0.16 * ease(t / WIND_MS); glow = t / WIND_MS; }
      else if (t < WIND_MS + RECOIL_MS) {
        const u = (t - WIND_MS) / RECOIL_MS;
        back = 0.24 * (1 - u) * (1 - u) * Math.cos(u * Math.PI * 1.5); // kicks back, overshoots a little, settles
        glow = 1 - u;
      } else fireAnim = null;
    }
    // the turret: a dome of dark metal with a ring of bolts
    const dome = ctx.createRadialGradient(x - 0.3, y - 0.25, 0.1, x, y + 0.3, 1.0);
    dome.addColorStop(0, C.metal[0]); dome.addColorStop(1, C.metal[1]);
    ctx.fillStyle = dome;
    const foot = y + (FLOOR_BACK + FLOOR_FRONT) / 2 + 0.06;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)'; // its shadow on the floor
    ctx.beginPath(); ctx.ellipse(x, foot, 1.1, 0.16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = dome;
    ctx.beginPath(); ctx.arc(x, y + 0.32, 0.95, Math.PI, 0); ctx.lineTo(x + 0.95, foot); ctx.quadraticCurveTo(x, foot + 0.12, x - 0.95, foot); ctx.closePath(); ctx.fill();
    for (let k = 0; k < 6; k++) {
      const ang = Math.PI * (1.1 + (k * 0.8) / 5), bx = x + Math.cos(ang) * 0.8, by = y + 0.32 + Math.sin(ang) * 0.8;
      ctx.fillStyle = C.bolt[0];
      ctx.beginPath(); ctx.arc(bx, by, 0.05, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = C.bolt[1];
      ctx.globalAlpha = 0.55;
      ctx.beginPath(); ctx.arc(bx - 0.012, by - 0.015, 0.022, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    // the barrel, turned to the aim: a brass tube, narrower at the muzzle, with two bands and a muzzle ring
    const a = ((aim ?? 90) * Math.PI) / 180;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-a + Math.PI / 2);
    ctx.translate(0, back);
    const brass = (w) => {
      const g = ctx.createLinearGradient(-w, 0, w, 0);
      g.addColorStop(0, C.barrel[2]); g.addColorStop(0.35, C.barrel[0]); g.addColorStop(0.6, C.barrel[1]); g.addColorStop(1, C.barrel[2]);
      return g;
    };
    ctx.fillStyle = brass(0.36);
    ctx.beginPath(); ctx.moveTo(-0.36, 0); ctx.lineTo(-0.27, -BARREL + 0.12); ctx.lineTo(0.27, -BARREL + 0.12); ctx.lineTo(0.36, 0); ctx.closePath(); ctx.fill();
    for (const [by, w] of [[-0.5, 0.34], [-0.86, 0.31]]) {
      ctx.fillStyle = brass(w + 0.03);
      ctx.beginPath(); ctx.roundRect(-w - 0.03, by - 0.06, 2 * w + 0.06, 0.12, 0.04); ctx.fill();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.fillRect(-w - 0.03, by + 0.03, 2 * w + 0.06, 0.03);
    }
    ctx.fillStyle = brass(0.35);
    ctx.beginPath(); ctx.roundRect(-0.35, -BARREL - 0.02, 0.7, 0.2, 0.06); ctx.fill();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
    ctx.fillRect(-0.35, -BARREL + 0.13, 0.7, 0.04);
    ctx.fillStyle = 'rgba(12, 8, 2, 0.85)'; // the bore
    ctx.beginPath(); ctx.roundRect(-0.22, -BARREL + 0.01, 0.44, 0.07, 0.035); ctx.fill();
    ctx.restore();
    // the socket on top of the turret, where the bubble sits: a dark chamber that glows as the cannon fires
    const ring = ctx.createLinearGradient(x, y - 0.58, x, y + 0.58);
    ring.addColorStop(0, C.metal[0]); ring.addColorStop(1, C.metal[1]);
    ctx.fillStyle = ring;
    ctx.beginPath(); ctx.arc(x, y, 0.58, 0, Math.PI * 2); ctx.fill();
    const ch = ctx.createRadialGradient(x, y + 0.12, 0.05, x, y, 0.49);
    ch.addColorStop(0, C.chamber[1]); ch.addColorStop(1, C.chamber[0]);
    ctx.fillStyle = ch;
    ctx.beginPath(); ctx.arc(x, y, 0.49, 0, Math.PI * 2); ctx.fill();
    if (glow > 0) {
      // warm light in the chamber and on the socket's rim (added as light, so it never muddies the dark)
      ctx.save();
      ctx.globalCompositeOperation = theme() === 'dark' ? 'lighter' : 'source-over';
      const gg = ctx.createRadialGradient(x, y, 0.1, x, y, 0.5);
      gg.addColorStop(0, `rgba(255, 170, 60, ${0.45 * glow})`); gg.addColorStop(1, 'rgba(255, 140, 30, 0)');
      ctx.fillStyle = gg;
      ctx.beginPath(); ctx.arc(x, y, 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = `rgba(255, 190, 90, ${0.85 * glow})`; ctx.lineWidth = 0.07;
      ctx.beginPath(); ctx.arc(x, y, 0.535, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    if (!st) return;
    const n = nextAt(), c = { x, y, r: R * 0.86 };
    // from the moment a shot leaves until it lands, the cannon already shows what comes next
    const show = pending ?? { cur: st.cur, next: st.next, left: st.left };
    if (show.left > 0) {
      const ts = swapAnim ? (now - swapAnim.t0) / SWAP_MS : 1;
      const tl = loadAnim ? (now - loadAnim.t0) / LOAD_MS : 1;
      if (ts >= 1) swapAnim = null;
      if (tl >= 1) loadAnim = null;
      if (swapAnim) {
        // the two trade places: the one going up passes above, the other below
        const e = ease(Math.max(0, ts));
        travel(show.next, c, n, e, 1);
        travel(show.cur, n, c, e, -1);
      } else {
        if (loadAnim) {
          // the reserve flies up into the cannon, a new one grows on its plate
          const e = ease(Math.max(0, tl));
          travel(show.cur, n, c, e, 1);
          if (show.next) bubble(show.next, n.x, n.y, n.r * grow((tl - 0.3) / 0.7));
        } else {
          if (armed && !flying) powerShot(armed, c.x, c.y, c.r); else drawLoaded(show.cur, c, now);
          if (show.next) { bubble(show.next, n.x, n.y, n.r); if (show.next !== show.cur) swapMarker(n); }
        }
      }
    }
    // the shot in flight
    if (flying) {
      const p = at(flying, Math.min(1, (now - flying.t0) / flying.dur));
      if (flying.power) powerShot(flying.power, sx(p.x), sy(p.y), BR, flying.dir); else bubble(flying.color, sx(p.x), sy(p.y), BR);
    }
  }

  // the point a fraction f along a path
  function at(fl, f) {
    let d = f * fl.len;
    for (let k = 1; k < fl.path.length; k++) {
      const a = fl.path[k - 1], b = fl.path[k], len = Math.hypot(b.x - a.x, b.y - a.y);
      if (d <= len || k === fl.path.length - 1) { const u = len ? Math.min(1, d / len) : 1; return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }; }
      d -= len;
    }
    return fl.path[fl.path.length - 1];
  }

  /** Rush: the dashed line the board must not reach, redder as the lowest bubble comes near. */
  function drawLoseLine() {
    if (opts.loseRow == null) return;
    const y = sy((view + opts.loseRow) * RH) + R;
    const near = Math.max(0, Math.min(1, 1 - (opts.loseRow - (opts.depth?.() ?? 0)) / 3));
    ctx.save();
    ctx.strokeStyle = `rgba(${Math.round(150 + 105 * near)}, ${Math.round(160 - 90 * near)}, ${Math.round(185 - 115 * near)}, ${0.45 + 0.4 * near})`;
    ctx.lineWidth = 0.06;
    ctx.setLineDash([0.22, 0.16]);
    ctx.beginPath(); ctx.moveTo(WALL, y); ctx.lineTo(WALL + L.W, y); ctx.stroke();
    ctx.restore();
  }

  /** A popping bubble first swells a little for this long (ms), then bursts. */
  const SWELL = 80;
  /**
   * How a bubble pops: it swells a little, then is gone at once and leaves pieces of itself. A bubble of a colour bursts into a splash of
   * drops of its colour (a rainbow bubble of every colour) with the film snapping as a ring; a cloud goes up in puffs;
   * a blast or bomb, a turning breaker and a countdown burst into shards of their shell.
   */
  function popParts(v) {
    const R01 = Math.random, TAU = Math.PI * 2;
    if (v === CLOUD) {
      return { style: 'poof', dur: SWELL + 620, parts: Array.from({ length: 7 }, (_, k) => ({ a: (k / 7) * TAU + R01() * 0.6, v: 0.5 + R01() * 0.5, r: 0.16 + R01() * 0.12 })) };
    }
    const shell = v === BLAST || v === BOMB ? ['#3a3d47', '#6a6f7e', '#ffb547'] : isTurn(v) ? ['#4d6a86', '#a9c6dc', '#eaf8ff'] : isCount(v) ? ['#b98a2e', '#f3dc9a', '#fffaf0']
      : v === CLEAR || v === STONE ? ['#cfe8f5', '#ffffff', '#9fc3d8'] : null;
    if (shell) {
      return { style: 'shards', dur: SWELL + 480, parts: Array.from({ length: v === BOMB ? 9 : 6 }, () => ({
        a: R01() * TAU, v: 1.8 + R01() * 1.8, r: 0.07 + R01() * 0.07, rot: R01() * TAU, spin: (R01() - 0.5) * 18, c: shell[Math.floor(R01() * 3)] })) };
    }
    const rainbow = v === WILD || isPaint(v), base = COLS[hueOf(v)] ?? COLS[1];
    return { style: 'splat', dur: SWELL + 420, ring: rainbow ? '#ffffff' : base[0], parts: Array.from({ length: 6 }, (_, k) => {
      const cols = rainbow ? COLS[(k % 6) + 1] : base;
      return { a: (k / 6) * TAU + R01() * 0.8, v: 1.2 + R01() * 1.6, r: 0.045 + R01() * 0.055, c: cols[1], hi: cols[0] };
    }) };
  }
  function popBurst(e, t, s) {
    const x = sx(e.x), y = sy(e.y), G = 7, sw = SWELL / 1000;
    if (s < sw) { bubble(e.color, x, y, BR * (1 + 0.14 * Math.sin((s / sw) * Math.PI * 0.5)), 1, e.rot); return; }
    // from here on the burst: time and progress counted from it
    s -= sw; t = s / ((e.dur - SWELL) / 1000);
    ctx.save();
    if (e.style === 'poof') {
      ctx.fillStyle = '#ffffff';
      for (const p of e.parts) {
        const d = 0.2 + p.v * (1 - (1 - t) ** 2) * 0.7;
        ctx.globalAlpha = 0.7 * (1 - t);
        ctx.beginPath(); ctx.arc(x + Math.cos(p.a) * d, y + Math.sin(p.a) * d - t * 0.25, p.r * (1 + t * 1.2), 0, Math.PI * 2); ctx.fill();
      }
    } else if (e.style === 'shards') {
      for (const p of e.parts) {
        const px = x + Math.cos(p.a) * (0.25 + p.v * s), py = y + Math.sin(p.a) * (0.25 + p.v * s) + G * s * s * 0.5;
        ctx.globalAlpha = t < 0.7 ? 1 : (1 - t) / 0.3;
        ctx.fillStyle = p.c;
        ctx.save(); ctx.translate(px, py); ctx.rotate(p.rot + p.spin * s);
        ctx.beginPath(); ctx.moveTo(p.r, 0); ctx.lineTo(-p.r * 0.7, p.r * 0.8); ctx.lineTo(-p.r * 0.5, -p.r * 0.9); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    } else {
      // the film snapping: a thin ring, quick
      if (t < 0.35) {
        const k = t / 0.35;
        ctx.globalAlpha = 0.5 * (1 - k); ctx.strokeStyle = e.ring; ctx.lineWidth = 0.045 * (1 - k);
        ctx.beginPath(); ctx.arc(x, y, BR * (1 + 0.5 * k), 0, Math.PI * 2); ctx.stroke();
      }
      // the drops: out from the rim, falling, stretched along the way they fly, shrinking
      for (const p of e.parts) {
        const vx = Math.cos(p.a) * p.v, vy = Math.sin(p.a) * p.v + G * s;
        const px = x + Math.cos(p.a) * BR * 0.6 + Math.cos(p.a) * p.v * s, py = y + Math.sin(p.a) * BR * 0.6 + Math.sin(p.a) * p.v * s + G * s * s * 0.5;
        const r = p.r * (1 - t * 0.7), sp = Math.hypot(vx, vy);
        ctx.globalAlpha = t < 0.75 ? 1 : (1 - t) / 0.25;
        ctx.save(); ctx.translate(px, py); ctx.rotate(Math.atan2(vy, vx));
        ctx.fillStyle = p.c; ctx.beginPath(); ctx.ellipse(0, 0, r * (1 + Math.min(0.8, sp * 0.15)), r, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = p.hi; ctx.beginPath(); ctx.arc(r * 0.3, -r * 0.35, r * 0.35, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  function drawEffects(now) {
    effects = effects.filter((e) => now - e.t0 < e.dur);
    for (const e of effects) {
      const t = (now - e.t0) / e.dur;
      if (e.kind === 'fly') { // a bomb, key or firefly cut off, flying to where it hangs again
        const f = Math.max(0, Math.min(1, t)), k = 1 - (1 - f) ** 3;
        const x = e.x + (e.tx - e.x) * k, y = e.y + (e.ty - e.y) * k - Math.sin(f * Math.PI) * 0.8;
        bubble(e.v ?? BOMB, sx(x), sy(y));
        continue;
      }
      if (e.kind === 'fireball') { // burning on along its line
        if (t < 0) continue;
        const f = Math.min(1, t), dx = e.tx - e.x, dy = e.ty - e.y, d = Math.hypot(dx, dy) || 1;
        powerShot('fire', sx(e.x + dx * f), sy(e.y + dy * f), BR, { x: dx / d, y: dy / d });
        continue;
      }
      if (e.kind === 'wave') { // a splash of paint spreading two cells around the bucket
        if (t < 0) continue;
        const rr = BR + (2.3 - BR) * Math.sqrt(t);
        ctx.save(); ctx.fillStyle = e.color; ctx.globalAlpha = 0.35 * (1 - t);
        ctx.beginPath(); ctx.arc(sx(e.x), sy(e.y), rr, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.9 * (1 - t); ctx.strokeStyle = e.color; ctx.lineWidth = 0.1;
        ctx.stroke(); ctx.restore();
        continue;
      }
      if (e.kind === 'ring') { // a bubble that changed: a ring of light grows and fades
        if (t < 0) continue;
        ctx.save(); ctx.globalAlpha = 0.8 * (1 - t); ctx.strokeStyle = e.color; ctx.lineWidth = 0.07 * (1 - t);
        ctx.beginPath(); ctx.arc(sx(e.x), sy(e.y), BR * (1 + 0.45 * t), 0, Math.PI * 2); ctx.stroke(); ctx.restore();
        continue;
      }
      if (e.kind === 'free') { // a firefly set free: it flies up in a wobble and away, glowing
        if (t < 0) continue;
        const x = sx(e.x + e.side * Math.sin(t * 7) * 0.5 * t), y = sy(e.y - t * 6);
        const gl = ctx.createRadialGradient(x, y, 0, x, y, 0.4);
        gl.addColorStop(0, `rgba(255, 252, 190, ${1 - t})`); gl.addColorStop(1, 'rgba(210, 255, 90, 0)');
        ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(x, y, 0.4, 0, Math.PI * 2); ctx.fill();
        continue;
      }
      if (e.kind === 'toss') { // a bubble left over at a win, thrown up out of the cannon and falling away
        if (t < 0) continue;
        const s = (now - e.t0) / 1000;
        bubble(e.color, sx(e.x + e.vx * s), sy(e.y + e.vy * s + TOSS_G * s * s), BR, Math.min(1, 3 * (1 - t)));
        continue;
      }
      if (e.kind === 'num') { // the points of one bubble, rising a little and fading
        if (t < 0) continue;
        const a = t < 0.15 ? t / 0.15 : (1 - t) / 0.85;
        ctx.save();
        ctx.globalAlpha = Math.max(0, a);
        label(e.text, sx(e.x), sy(e.y) - t * 0.7, e.big ? 0.46 : 0.36, { fill: e.big ? '#ffd36b' : '#ffffff', stroke: 'rgba(0, 0, 0, 0.55)', lineWidth: 0.09 });
        ctx.restore();
        continue;
      }
      if (e.kind === 'text') {
        // points rising from where a shot landed
        if (t < 0) continue;
        ctx.save();
        ctx.globalAlpha = Math.min(1, (1 - t) * 2.5);
        label(e.text, sx(Math.min(L.W - 1, Math.max(1, e.x))), sy(e.y) - 0.3 - t * 1.1, 0.62 + 0.08 * Math.min(1, e.size),
          { fill: '#ffd36b', stroke: 'rgba(0, 0, 0, 0.45)', lineWidth: 0.12, baseline: 'alphabetic' });
        ctx.restore();
        continue;
      }
      if (e.kind === 'blast') { // a flash and a ring of fire going out
        if (t < 0) continue;
        const x = sx(e.x), y = sy(e.y);
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - t * 1.6);
        const big = e.big ? BOMB_R / 1.1 : 1, fr = 1.6 * big;
        const fl = ctx.createRadialGradient(x, y, 0, x, y, fr);
        fl.addColorStop(0, 'rgba(255, 245, 200, 0.95)'); fl.addColorStop(0.4, 'rgba(255, 170, 60, 0.6)'); fl.addColorStop(1, 'rgba(255, 120, 20, 0)');
        ctx.fillStyle = fl; ctx.beginPath(); ctx.arc(x, y, fr, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1 - t;
        ctx.strokeStyle = '#ffb547'; ctx.lineWidth = 0.12 * (1 - t) * big;
        ctx.beginPath(); ctx.arc(x, y, 0.4 + t * 1.4 * big, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        continue;
      }
      if (e.kind === 'row') { // a bolt of lightning along the row, out from the breaker to both walls, crackling
        if (t < 0) continue;
        // a turning breaker's slant: the same bolt, turned along its line (e.ang), reaching e.l back and e.r on
        let y = sy(e.y), x = sx(e.x), left = WALL + 0.05, right = TW - WALL - 0.05;
        const turned = e.ang != null;
        if (turned) { ctx.save(); ctx.translate(x, y); ctx.rotate(e.ang); x = 0; y = 0; left = -e.l; right = e.r; }
        const grow = Math.min(1, t / 0.22), x0 = x - (x - left) * grow, x1 = x + (right - x) * grow;
        const frame = Math.floor((now - e.t0) / 45); // the bolt takes a new shape every 45 ms
        const rnd = (k) => { const v = Math.sin((frame + 1) * 78.233 + k * 12.9898 + e.x * 3.1) * 43758.5453; return v - Math.floor(v); };
        const flick = t < 0.55 ? 1 : ((1 - t) / 0.45) * (0.55 + 0.45 * rnd(999));
        const path = (from, to, seed) => { // a jagged line, pinned at both ends
          const n = Math.max(2, Math.ceil(Math.abs(to - from) / 0.42)), pts = [[from, y]];
          for (let k = 1; k < n; k++) pts.push([from + ((to - from) * k) / n + (rnd(seed + k * 2) - 0.5) * 0.2, y + (rnd(seed + k * 2 + 1) - 0.5) * 0.24]);
          pts.push([to, y]);
          return pts;
        };
        const bolts = [path(x, x0, 0), path(x, x1, 200)];
        for (const [b, pts] of bolts.entries()) for (let k = 2; k < pts.length - 1; k += 2) { // forks off the bolt
          if (rnd(400 + b * 100 + k) > 0.55) continue;
          const [px, py] = pts[k], dir = b ? 1 : -1, up = rnd(500 + k) < 0.5 ? -1 : 1, len = 0.3 + rnd(600 + k) * 0.35;
          bolts.push([[px, py], [px + dir * len * 0.5, py + up * 0.1], [px + dir * len, py + up * (0.12 + rnd(700 + k) * 0.08)]]); // stays in the row
        }
        const stroke = (w, col) => {
          ctx.strokeStyle = col; ctx.lineWidth = w;
          for (const pts of bolts) { ctx.beginPath(); pts.forEach(([px, py], k) => (k ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.stroke(); }
        };
        ctx.save();
        ctx.globalCompositeOperation = 'lighter'; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        ctx.globalAlpha = flick;
        const glow = e.glow ?? '#9cc8ff';
        stroke(0.3, glow + '40'); stroke(0.12, glow + 'c0'); stroke(0.04, '#ffffff');
        if (t < 0.35) { // the flash where it starts, and a flash along the whole row
          const f = 1 - t / 0.35, fl = ctx.createRadialGradient(x, y, 0, x, y, 0.75);
          fl.addColorStop(0, `rgba(255, 255, 255, ${0.9 * f})`); fl.addColorStop(0.4, `rgba(180, 215, 255, ${0.5 * f})`); fl.addColorStop(1, 'rgba(120, 170, 255, 0)');
          ctx.fillStyle = fl; ctx.beginPath(); ctx.arc(x, y, 0.75, 0, Math.PI * 2); ctx.fill();
          const band = ctx.createLinearGradient(0, y - 0.38, 0, y + 0.38);
          band.addColorStop(0, 'rgba(150, 190, 255, 0)'); band.addColorStop(0.5, `rgba(190, 220, 255, ${0.35 * f})`); band.addColorStop(1, 'rgba(150, 190, 255, 0)');
          ctx.fillStyle = band; ctx.fillRect(x0, y - 0.38, x1 - x0, 0.76);
        }
        if (grow >= 1) for (const wx of [left, right]) { // sparks where it strikes the walls
          const sp = ctx.createRadialGradient(wx, y, 0, wx, y, 0.35);
          sp.addColorStop(0, 'rgba(255, 255, 255, 0.9)'); sp.addColorStop(1, 'rgba(150, 200, 255, 0)');
          ctx.fillStyle = sp; ctx.beginPath(); ctx.arc(wx, y, 0.35, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.05;
          for (let k = 0; k < 4; k++) {
            const a = (wx < x ? 0 : Math.PI) + (rnd(800 + k) - 0.5) * 1.2, l = 0.2 + rnd(900 + k) * 0.2;
            ctx.beginPath(); ctx.moveTo(wx, y); ctx.lineTo(wx + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke();
          }
        }
        ctx.restore();
        if (turned) ctx.restore();
        continue;
      }
      if (t < 0) { bubble(e.color, sx(e.x), sy(e.y), BR, 1, e.rot); continue; }
      if (e.kind === 'pop') popBurst(e, t, (now - e.t0) / 1000);
      else {
        const s = (now - e.t0) / 1000;
        bubble(e.color, sx(e.x + e.vx * s), sy(e.y + e.vy * s + 22 * s * s), BR, Math.min(1, 2.2 * (1 - t)), e.rot);
      }
    }
  }

  function draw() {
    if (!ctx) return; // no canvas to draw on (tests): draw nothing
    const now = performance.now();
    if (scroll) {
      const t = Math.min(1, (now - scroll.t0) / scroll.dur);
      if (t >= 0) view = scroll.from + (scroll.to - scroll.from) * (1 - Math.pow(1 - t, 3));
      if (t >= 1) { view = scroll.to; scroll = null; }
    }
    const dpr = pixelRatio();
    ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
    ctx.clearRect(0, 0, TW, TH);
    const P = PERF ? perfMark : (_k) => {};
    P(null);
    drawRoom(); P('room');
    drawBoard(); P('board');
    drawPegs();
    drawBackDeco(ctx, deco, { x0: WALL, w: L.W, ceiling: sy(0) - R }, now); P('backDeco');
    drawLoseLine();
    drawEffects(now); P('effects');
    drawAim(); P('aim');
    ctx.save(); // holiday things on the floor stay between the walls (and on the floor, which reaches under them)
    { const p = persp(); ctx.beginPath(); ctx.moveTo(WALL, 0); ctx.lineTo(TW - WALL, 0); ctx.lineTo(TW - WALL, p.y0); ctx.lineTo(TW, p.y1); ctx.lineTo(TW, TH); ctx.lineTo(0, TH); ctx.lineTo(0, p.y1); ctx.lineTo(WALL, p.y0); ctx.closePath(); ctx.clip(); }
    drawFloorDeco(ctx, deco, floorAt(), now);
    ctx.restore();
    drawPlate();
    drawCannon(now);
    const cx = sx(cannonX(L)), c0 = cy();
    drawCrew(ctx, { x: cx + side() * 2.05, feet: c0 + (FLOOR_BACK + FLOOR_FRONT) / 2 + 0.04, lever: { x: cx + side() * 0.7, y: c0 + 0.12 }, side: side() }, now, crew, scale, dpr, { metal: C.metal });
    drawFrontDeco(ctx, deco, { x0: WALL, w: L.W, cannon: { x: cx, y: c0 } });
    P('front');
    drawSmoke(now);
    drawPointer();
    if (now - rewindT0 < REWIND_MS) drawRewind((now - rewindT0) / REWIND_MS);
    P('end');
  }

  // An undo plays like rewinding a video tape (the same as Crates'): the picture tears into shifted bands, colour
  // fringes, scan lines and a rolling bar of noise, with a rewind sign in the corner.
  function drawRewind(p) {
    const W = canvas.width, H = canvas.height, dpr = pixelRatio(), k = 1 - p;
    if (!vhs) vhs = document.createElement('canvas');
    if (vhs.width !== W || vhs.height !== H) { vhs.width = W; vhs.height = H; }
    const v = vhs.getContext('2d');
    if (!v) return;
    v.clearRect(0, 0, W, H); v.drawImage(canvas, 0, 0);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    for (let y = 0; y < H;) { // torn bands
      const bh = Math.round((6 + Math.random() * 26) * dpr), dx = (Math.random() - 0.5) * 18 * dpr * k * (Math.random() < 0.3 ? 2.5 : 1);
      ctx.drawImage(vhs, 0, y, W, bh, dx, y, W, bh);
      y += bh;
    }
    ctx.globalCompositeOperation = 'lighter'; // colour fringes
    ctx.globalAlpha = 0.22 * k;
    ctx.drawImage(vhs, 4 * dpr * k, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = `rgba(120, 160, 255, ${0.12 * k})`; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = `rgba(0, 0, 0, ${0.25 * k})`; // scan lines
    for (let y = 0; y < H; y += 3 * dpr) ctx.fillRect(0, y, W, dpr);
    const bar = H * (1 - ((p * 1.6) % 1)), bh = 26 * dpr; // the rolling noise bar
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = `rgba(255, 255, 255, ${Math.random() * 0.45 * k})`;
      ctx.fillRect(Math.random() * W, bar + Math.random() * bh - bh / 2, (4 + Math.random() * 30) * dpr, dpr * (1 + Math.random() * 2));
    }
    ctx.globalCompositeOperation = 'source-over';
    const s = 11 * dpr, x0 = 14 * dpr, y0 = 14 * dpr; // ◀◀
    ctx.globalAlpha = Math.min(1, k * 2);
    ctx.fillStyle = '#ffffff'; ctx.shadowColor = 'rgba(0, 0, 0, 0.7)'; ctx.shadowBlur = 6 * dpr;
    for (const o of [0, s]) { ctx.beginPath(); ctx.moveTo(x0 + o, y0 + s / 2); ctx.lineTo(x0 + o + s, y0); ctx.lineTo(x0 + o + s, y0 + s); ctx.closePath(); ctx.fill(); }
    ctx.restore();
  }

  /** The mouse cursor, drawn on the board: a ring with four ticks and a dot, outlined so it shows on any colour. */
  function drawPointer() {
    if (!pointer) return;
    const { x, y } = pointer, r = 0.3, gap = 0.12, tick = 0.2;
    ctx.save();
    ctx.lineCap = 'round';
    const shape = () => {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        ctx.moveTo(x + dx * (r - tick / 2), y + dy * (r - tick / 2));
        ctx.lineTo(x + dx * (r + tick), y + dy * (r + tick));
      }
      ctx.stroke();
    };
    ctx.strokeStyle = 'rgba(10, 12, 20, 0.75)';
    ctx.lineWidth = 0.13;
    shape();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 0.055;
    shape();
    ctx.beginPath();
    ctx.arc(x, y, gap / 2 + 0.02, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(10, 12, 20, 0.75)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y, gap / 2 - 0.015, 0, Math.PI * 2);
    ctx.fillStyle = '#ffb547';
    ctx.fill();
    ctx.restore();
  }

  const idle = () => {
    const now = performance.now();
    return !(flying || effects.length || scroll || reload || loadAnim || swapAnim || fireAnim || smoke.length || crewMoving(crew, now) || now - rewindT0 < REWIND_MS);
  };

  /** Something moves: draw at full rate (up to MAX_FPS) until it stops, then idle at IDLE_FPS. */
  function loop() {
    if (idleTimer) { clearTimeout(idleTimer); idleTimer = 0; }
    if (!raf) raf = requestAnimationFrame(tick);
  }
  function tick() {
    raf = 0;
    const t = performance.now();
    // too soon after the last frame (a fast screen): wait for the next one; the cadence is kept, so a 90 Hz screen
    // draws two frames out of three
    if (t < due - 2) { raf = requestAnimationFrame(tick); return; }
    due = t - due > 1000 / MAX_FPS ? t + 1000 / MAX_FPS : due + 1000 / MAX_FPS;
    draw();
    boardFrame(t); // the holiday background draws in the same frames
    if (!idle()) loop();
    else if (!reducedMotion && !idleTimer) idleTimer = setTimeout(() => { idleTimer = 0; loop(); }, Math.max(0, t + 1000 / IDLE_FPS - performance.now()));
  }

  // The shot on screen, in three stages: 'wind' (the cannon draws back), 'fly' and 'settle' (pops, falls and the view
  // moving). A new shot, a swap or a new board may cut it short: finish() jumps to its end.
  let current = null; // { stage, timer, shot, after, done }
  let tosses = []; // the timers of the bubbles left flying out at a win (celebrate)

  /** The shot leaves the cannon: the flight, smoke from the muzzle, the reserve moving up. */
  function launch(cur) {
    const { shot, after } = cur;
    // a fireball flies to the first bubble it burns; from there it burns on while the board pops behind it (land)
    let path = shot.path;
    if (shot.power === 'fire' && shot.popped.length) {
      const [a, b] = shot.path, d = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / d, uy = (b.y - a.y) / d;
      const i = shot.popped[0], along = (cellX(L, i) - a.x) * ux + (cellY(L, i) - a.y) * uy;
      path = [a, { x: a.x + ux * along, y: a.y + uy * along }];
    }
    const len = path.reduce((s, p, k) => (k ? s + Math.hypot(p.x - path[k - 1].x, p.y - path[k - 1].y) : 0), 0);
    const flight = reducedMotion ? 0 : (len / SPEED) * 1000;
    cur.stage = 'fly';
    sound('shoot');
    // a tick at each side wall the shot bounces off (the path's corners), when the shot gets there
    if (!reducedMotion) for (let k = 1, d = 0; k < shot.path.length - 1; k++) {
      d += Math.hypot(shot.path[k].x - shot.path[k - 1].x, shot.path[k].y - shot.path[k - 1].y);
      sound('bounce', { delay: d / SPEED, rate: 1 + 0.05 * k });
    }
    if (shot.power) armed = null; // the power-up has left the cannon
    const dx = path[1].x - path[0].x, dy = path[1].y - path[0].y, dl = Math.hypot(dx, dy) || 1;
    flying = { color: shot.color, power: shot.power, dir: { x: dx / dl, y: dy / dl }, path, len, t0: performance.now(), dur: Math.max(1, flight) };
    if (!reducedMotion) {
      const a = ((aim ?? 90) * Math.PI) / 180, dx = Math.cos(a), dy = -Math.sin(a), now = performance.now();
      const mx = sx(cannonX(L)) + dx * BARREL, my = cy() + dy * BARREL;
      for (let k = 0; k < 10; k++) {
        const along = 0.4 + Math.random() * 1.4, side = (Math.random() - 0.5) * 1.8;
        smoke.push({ x: mx + dx * 0.06 * k, y: my + dy * 0.06 * k, vx: dx * along - dy * side, vy: dy * along + dx * side,
          t0: now + k * 10, dur: 600 + Math.random() * 300, r: 0.24 + Math.random() * 0.16 });
      }
    }
    // the reserve moves up at once (in its own colour: a colour that left the board is swapped once it lands)
    pending = { cur: shot.reloaded || after.cur, next: after.next, left: after.left };
    // after a power-up the cannon keeps its bubbles: nothing moves up
    loadAnim = reducedMotion || !after.left || shot.power ? null : { t0: performance.now() + 60 };
    loop();
    cur.timer = setTimeout(() => land(cur, false), flight);
  }

  /** The shot sticks: the board changes, pops and falls start, the view moves. fast: cut short, so no waiting. */
  function land(cur, fast) {
    const { shot, after } = cur;
    cur.stage = 'settle';
    flying = null;
    pending = null;
    const now = performance.now();
    st = { ...after, cells: after.cells.slice() };
    landSound(shot, fast);
    if (!reducedMotion) {
      // pops ripple out from where the shot landed; falls start a moment later (these play on, also when cut short)
      // a wave: each pop a little after the ones nearer to where the shot landed, so a big pop reads as a chain
      const [lx, ly] = origin(shot);
      const popAt = (i) => (fast ? 0 : Math.min(900, Math.hypot(cellX(L, i) - lx, cellY(L, i) - ly) * POP_WAVE));
      for (const i of shot.popped) {
        const x = cellX(L, i), y = cellY(L, i);
        const v = shot.before[i] || shot.color;
        effects.push({ kind: 'pop', cell: i, color: v, x, y, t0: now + popAt(i), rot: deco === 'christmas' ? tilt(i) : 0, ...popParts(v) });
      }
      for (const i of shot.blasts ?? []) {
        const x = cellX(L, i), y = cellY(L, i);
        effects.push({ kind: 'blast', x, y, t0: now + popAt(i) + SWELL, dur: 480 });
      }
      for (const i of shot.bombs ?? []) {
        const x = cellX(L, i), y = cellY(L, i);
        effects.push({ kind: 'blast', big: true, x, y, t0: now + popAt(i) + SWELL, dur: 700 });
      }
      for (const [i, d] of shot.lines ?? []) { // a turning breaker: the row breaker's lightning, across or along its slant
        const fx = { kind: 'row', x: cellX(L, i), y: cellY(L, i), t0: now + popAt(i) + SWELL, dur: 650, glow: '#9fd8ff' };
        if (d === 0) { effects.push(fx); continue; }
        // the slant's ends: its last cells on screen, up and down the line (to the walls, as across), and half a bubble on
        const line = lineCells(L, i, d, Math.max(0, Math.ceil(view))).filter((j) => L.valid[j]);
        const dir = { x: d === 1 ? 0.5 : -0.5, y: -RH }, dl = Math.hypot(dir.x, dir.y);
        const along = (j) => ((cellX(L, j) - fx.x) * dir.x + (cellY(L, j) - fx.y) * dir.y) / dl;
        const far = line.map(along);
        effects.push({ ...fx, ang: Math.atan2(dir.y, dir.x), r: Math.max(0, ...far) + 0.5, l: -Math.min(0, ...far) + 0.5 });
      }
      for (const [from, to] of shot.moved ?? []) {
        effects.push({ kind: 'fly', cell: to, v: after.cells[to], x: cellX(L, from), y: cellY(L, from), tx: cellX(L, to), ty: cellY(L, to), t0: now + (fast ? 0 : 200), dur: 650 });
      }
      // the fireball burns on to where it leaves the screen
      if (shot.power === 'fire') {
        const end = shot.path[shot.path.length - 1], d = Math.hypot(end.x - lx, end.y - ly);
        effects.push({ kind: 'fireball', x: lx, y: ly, tx: end.x, ty: end.y, t0: now, dur: Math.max(1, (d / SPEED) * 1000) });
      }
      // what changed without popping: ice melting, glass taking a colour, paint, locks opening (a ring), and fireflies
      // set free (they fly up and away)
      const ring = (list, color, delay) => { for (const i of list ?? []) effects.push({ kind: 'ring', x: cellX(L, i), y: cellY(L, i), color, t0: now + delay + (fast ? 0 : popAt(i)), dur: 520 }); };
      ring(shot.melted, '#d6f2ff', SWELL);
      ring(shot.tinted, '#ffffff', SWELL);
      // a paint bucket's splash: a wave of the shot's colour two cells wide, then the bubbles it reached light up
      const paintC = COLS[shot.color]?.[1] ?? '#ffffff';
      if (shot.painted?.length) for (const i of shot.popped) if (isPaint(shot.before[i])) {
        effects.push({ kind: 'wave', x: cellX(L, i), y: cellY(L, i), color: paintC, t0: now + (fast ? 0 : SWELL), dur: 420 });
      }
      ring(shot.painted, paintC, SWELL + 160); // after the shot's pop: the splash comes second
      ring(shot.opened, '#ffd34d', SWELL + 120);
      for (const i of shot.freed ?? []) effects.push({ kind: 'free', x: cellX(L, i), y: cellY(L, i), t0: now + (fast ? 0 : popAt(i) + SWELL), dur: 1500, side: Math.random() < 0.5 ? -1 : 1 });
      for (const r of shot.rows ?? []) {
        const i = shot.popped.find((c) => isBreaker(shot.before[c]) && Math.floor(c / L.W) === r) ?? r * L.W;
        effects.push({ kind: 'row', x: cellX(L, i), y: cellY(L, i), t0: now + popAt(i) + SWELL, dur: 650, glow: COLS[colorOf(shot.before[i])]?.[1] });
      }
      // falls start once the pops beside them are through, rippling outwards too
      const popEnd = shot.popped.length && !fast ? SWELL + 100 : 0;
      const fallAt = (i) => (fast ? 0 : popEnd + Math.min(700, Math.hypot(cellX(L, i) - lx, cellY(L, i) - ly) * FALL_WAVE) + Math.random() * 40);
      const falls = new Map();
      for (const i of shot.dropped) {
        const at = fallAt(i);
        falls.set(i, at);
        effects.push({ kind: 'fall', cell: i, color: shot.before[i], x: cellX(L, i), y: cellY(L, i), t0: now + at, dur: 900, rot: deco === 'christmas' ? tilt(i) : 0, vx: (Math.random() - 0.5) * 1.6, vy: -1 - Math.random() * 2 });
      }
      // every bubble shows what it scored, where it went; a big shot shows its sum too
      const sc = shot.score;
      if (sc && !fast) {
        shot.popped.forEach((i, k) => sc.pop[k] && effects.push({ kind: 'num', text: String(sc.pop[k]), x: cellX(L, i), y: cellY(L, i), t0: now + popAt(i) + SWELL + 30, dur: 750, big: false }));
        shot.dropped.forEach((i, k) => sc.drop[k] && effects.push({ kind: 'num', text: String(sc.drop[k]), x: cellX(L, i), y: cellY(L, i), t0: now + (falls.get(i) ?? 0) + 30, dur: 850, big: sc.drop[k] >= 100 }));
      }
    }
    const total = typeof shot.points === 'number' ? shot.points : shot.score?.total ?? 0;
    if (total >= 300 && !reducedMotion) {
      const [ox, oy] = origin(shot);
      effects.push({ kind: 'text', text: `+${total.toLocaleString()}`, x: ox, y: oy, t0: now + (fast ? 0 : 260), dur: 1100, size: total / 1500 });
    }
    if (fast) { if (follow) view = after.top; scroll = null; loop(); return; }
    // the colour coming up left the board: the cannon swaps it, while the pops run
    if (shot.reloaded && !reducedMotion) { reload = { from: shot.reloaded, t0: now + 90 }; crew.hopT0 = now + 90; }
    const settle = reducedMotion ? 0 : shot.popped.length || shot.dropped.length ? 220 : 0;
    if (follow && after.top !== view) scroll = { from: view, to: after.top, t0: now + settle, dur: reducedMotion ? 1 : 450 };
    loop();
    cur.timer = setTimeout(() => end(cur), settle + (scroll && !reducedMotion ? 200 : 0));
  }

  /**
   * What a landing sounds like: a soft bong when nothing pops, else a pop for each bubble as the wave reaches it (at
   * most 8, rising in pitch: a big pop sounds like a chain), the blasts, and the falls once the pops are through.
   */
  /** Where a shot's pops ripple out from: the cell it landed in, or where a fireball first burned. */
  function origin(shot) {
    if (shot.cell >= 0) return [cellX(L, shot.cell), cellY(L, shot.cell)];
    if (shot.popped.length) return [cellX(L, shot.popped[0]), cellY(L, shot.popped[0])];
    const e = shot.path[shot.path.length - 1];
    return [e.x, e.y];
  }
  function landSound(shot, fast) {
    const quick = fast || reducedMotion;
    const [lx, ly] = origin(shot);
    const dist = (i) => Math.hypot(cellX(L, i) - lx, cellY(L, i) - ly);
    const pops = shot.popped.map((i) => (quick ? 0 : Math.min(900, dist(i) * POP_WAVE) / 1000)).sort((a, b) => a - b);
    if (!pops.length) sound('land');
    const n = Math.min(quick ? 2 : 8, pops.length);
    for (let k = 0; k < n; k++) {
      const at = pops[Math.round((k * (pops.length - 1)) / Math.max(1, n - 1))];
      sound('pop', { delay: at, rate: 1 + (0.5 * k) / Math.max(1, n - 1) * Math.min(1, pops.length / 8), gain: k ? 0.8 : 1 });
    }
    const booms = [...(shot.blasts ?? []), ...(shot.bombs ?? [])];
    booms.slice(0, 3).forEach((i, k) => sound('blast', { delay: quick ? 0 : Math.min(900, dist(i) * POP_WAVE) / 1000 + k * 0.05, gain: k ? 0.6 : 1 }));
    if (shot.dropped.length) sound('fall', { delay: quick ? 0 : (shot.popped.length ? 0.12 : 0) + 0.06, rate: shot.dropped.length > 6 ? 0.85 : 1 });
    if (shot.rows?.length) sound('blast', { delay: quick ? 0 : 0.05, rate: 1.35, gain: 0.6 }); // a breaker clears its row
    if (shot.lines?.length) sound('blast', { delay: quick ? 0 : 0.05, rate: 1.2, gain: 0.6 }); // a turning breaker clears its line
    if (shot.turned?.length) sound('land', { delay: quick ? 0 : 0.25, rate: 0.6, gain: 0.9 }); // a countdown ran out: it and its neighbours set as stone
    if (shot.moved?.length) sound('shoot', { delay: quick ? 0 : 0.2, rate: 0.8, gain: 0.7 }); // a bomb flies to a new hold
    if (shot.reloaded) sound('swap', { delay: quick ? 0 : 0.09, rate: 0.9, gain: 0.8 }); // the cannon changes the colour
    if (shot.melted?.length) sound('swap', { delay: quick ? 0 : 0.18, rate: 1.5, gain: 0.6 }); // ice melts: a bright clink
    if (shot.tinted?.length || shot.painted?.length) sound('swap', { delay: quick ? 0 : 0.16, rate: 1.25, gain: 0.55 }); // a colour runs into a bubble
    if (shot.opened?.length) sound('click', { delay: quick ? 0 : 0.24, rate: 1.1 }); // locks open
    if (shot.freed?.length) sound('bonus', { delay: quick ? 0 : 0.3, rate: 1.5, gain: 0.6 }); // fireflies fly free
    if (shot.charged) sound('star', { delay: quick ? 0 : 0.35, rate: 1.2, gain: 0.7 }); // the power meter is full: a charge
  }

  function end(cur) {
    if (current === cur) current = null;
    cur.done();
  }

  /** Jumps to the end of the shot on screen, if there is one: what is left of its flight and the cannon's moves. */
  function finish() {
    const cur = current;
    if (!cur) return;
    clearTimeout(cur.timer);
    if (cur.stage !== 'settle') land(cur, true);
    else if (scroll) { view = scroll.to; scroll = null; }
    fireAnim = null; loadAnim = null; reload = null; swapAnim = null;
    end(cur);
  }

  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize);
  observer?.observe(stage);
  const offTheme = onThemeChange((th) => { C = ROOMS[th]; sprites.clear(); draw(); });

  return {
    /** Shows a state at once (a new level, undo, restart). */
    load(state) {
      // a new board (undo, restart): what was on its way is dropped, not finished
      tosses.forEach(clearTimeout); tosses = [];
      if (current) { clearTimeout(current.timer); const cur = current; current = null; cur.done(); }
      st = state; view = state.top; flying = null; effects = []; scroll = null; reload = null; pending = null;
      loadAnim = null; swapAnim = null; fireAnim = null; smoke = [];
      crew.pullT0 = -1; crew.hopT0 = -1; crew.bangT0 = -1; crew.mood = null; crew.partyEnd = 0; rewindT0 = -1e9;
      resize();
      loop(); // and idle from here on
    },
    /**
     * The board moved down by `rows` (new rows came on top, core/arcade.js grow): everything on screen moves with it,
     * so nothing seems to jump.
     */
    grew(state, rows) {
      st = state;
      if (rows) {
        view += rows;
        if (scroll) { scroll.from += rows; scroll.to += rows; }
        for (const e of effects) { e.y += rows * RH; if (e.cell != null) e.cell += rows * L.W; }
      }
      if (follow && !scroll && Math.abs(state.top - view) > 1e-9) scroll = { from: view, to: state.top, t0: performance.now(), dur: reducedMotion ? 1 : 450 };
      loop();
    },
    /** Rush: puts the view's top row where the clock says (a fraction of a row is fine). */
    setView(top) {
      view = top;
      if (st) st = { ...st, top };
      if (idle()) draw(); // else the loop draws it
    },
    /** Shows a state where nothing moved on the board. */
    show(state) { st = state; if (!flying) draw(); },
    /** Shows a swap: the current and the next bubble trade places. */
    swap(state) {
      finish();
      sound('swap');
      st = state;
      if (reducedMotion) { draw(); return; }
      swapAnim = { t0: performance.now() };
      crew.hopT0 = swapAnim.t0;
      loop();
    },
    /** The level is lost (or goes on after an undo): without the aim line and what it would do. */
    setOver(is) { if (over === is) return; over = is; if (idle()) draw(); },
    /** Hides the aim line and its outlines while a held finger calls the shot off (below the cannon). */
    setAimOff(off) { if (aimOff === off) return; aimOff = off; if (idle()) draw(); },
    setAim(deg) { aim = deg == null ? null : Math.min(180 - MIN_ANGLE, Math.max(MIN_ANGLE, deg)); crew.aim = aim; if (idle()) draw(); },
    /** Loads a power-up into the cannon in place of its bubble ('blast', 'fire', 'wild'), or takes it out (null). */
    setPower(kind) { armed = kind; popCache = null; if (idle()) draw(); },
    /** The character's face: 'happy' (a win), 'shock' (lost) or null. */
    /** The character's face: 'happy' at a win (with a few happy bounces), 'shock' at a loss, null for none. */
    setMood(mood) {
      crew.mood = mood;
      crew.partyEnd = 0;
      crew.moodT0 = mood === 'happy' && !reducedMotion ? performance.now() : -1;
      if (crew.moodT0 >= 0) loop();
      else if (idle()) draw();
    },
    /**
     * A win with shots left: the bubbles left fly up out of the cannon one after another, in the level's colours, each
     * with its points (`each`) at the top of its arc; onEach(k) runs as the k-th number shows. The character keeps
     * jumping until the last number is up. Returns the ms until then (0 with reduced motion or nothing left).
     */
    celebrate(n, colors, each, onEach) {
      crew.mood = 'happy';
      if (reducedMotion && n > 0) sound('bonus', { rate: 1.3 });
      if (reducedMotion || n <= 0) { crew.moodT0 = reducedMotion ? -1 : performance.now(); crew.partyEnd = 0; loop(); for (let k = 0; k < n; k++) onEach?.(k); return 0; }
      const now = performance.now(), gap = Math.max(90, Math.min(260, 2400 / n));
      const x0 = cannonX(L), y0 = cannonY(view, L.view) - BARREL; // the muzzle, the barrel turned straight up
      aim = 90; crew.aim = 90;
      pending = { cur: 0, next: 0, left: 0 }; // the cannon is empty: what is left flies out
      let last = 0;
      for (let k = 0; k < n; k++) {
        const t0 = now + TOSS_DELAY + k * gap, color = colors[k % colors.length] || 1;
        const vx = (Math.random() - 0.5) * 5, vy = -(20 + Math.random() * 6), top = -vy / (2 * TOSS_G); // seconds to the top
        effects.push({ kind: 'toss', color, x: x0, y: y0, vx, vy, t0, dur: 1600 });
        const at = t0 + top * 1000;
        effects.push({ kind: 'num', text: `+${each}`, x: x0 + vx * top, y: y0 + vy * top + TOSS_G * top * top, t0: at, dur: 900, big: true });
        tosses.push(setTimeout(() => { sound('bonus', { rate: Math.min(2, 1 + k * 0.06) }); onEach?.(k); }, at - now));
        const mx = sx(x0), my = cy() - BARREL;
        for (let j = 0; j < 4; j++) smoke.push({ x: mx, y: my, vx: (Math.random() - 0.5) * 1.6, vy: -0.4 - Math.random(), t0: t0 + j * 12, dur: 500 + Math.random() * 200, r: 0.2 + Math.random() * 0.12 });
        last = at - now;
      }
      crew.moodT0 = now; crew.partyEnd = now + last; // bounces without dying down until the last number shows
      loop();
      return last;
    },
    /** Undo: shows `state` at once, through the tape-rewind effect. */
    rewind(state) {
      this.load(state);
      sound('undo');
      crew.mood = null;
      if (reducedMotion) return;
      rewindT0 = performance.now();
      loop();
    },
    /**
     * Plays a shot: the wind-up, the flight along `shot.path`, then the pops, the falls and the view moving to the new
     * state. Resolves when that is over, or at once when a new shot, a swap or a new board cuts it short.
     */
    play(shot, after) {
      finish(); // a shot still on its way ends at once
      return new Promise((done) => {
        const cur = { stage: 'wind', timer: 0, shot, after, done };
        current = cur;
        swapAnim = null;
        if (reducedMotion) { launch(cur); return; }
        // the character pulls the lever; the cannon draws back first, then fires
        fireAnim = { t0: performance.now() };
        crew.pullT0 = fireAnim.t0;
        crew.bangT0 = fireAnim.t0 + WIND_MS; // the moment it fires
        loop();
        cur.timer = setTimeout(() => launch(cur), WIND_MS);
      });
    },
    /** What a point on the screen means: { swap } on the next bubble, { cannon } on the cannon, else the angle to it and whether it is below the cannon. */
    /** Where the mouse is (client coordinates), or null when it left the board: the crosshair follows it. */
    setPointer(clientX, clientY) {
      if (clientX == null) pointer = null;
      else {
        const b = canvas.getBoundingClientRect();
        pointer = { x: ((clientX - b.left) / b.width) * TW, y: ((clientY - b.top) / b.height) * TH };
      }
      if (idle()) draw(); // else the loop draws it
    },
    pointAt(clientX, clientY) {
      const b = canvas.getBoundingClientRect();
      const x = ((clientX - b.left) / b.width) * TW, y = ((clientY - b.top) / b.height) * TH;
      const n = nextAt();
      if (Math.hypot(x - n.x, y - n.y) < 0.8) return { swap: true, cannon: false, deg: null, below: true };
      const dx = x - sx(cannonX(L)), dy = cy() - y;
      return { swap: false, cannon: Math.hypot(dx, dy) < 0.8, deg: (Math.atan2(Math.max(dy, 0.01), dx) * 180) / Math.PI, below: dy < 0.4 };
    },
    /** The board cell nearest a point of the screen (the editor), or -1 off the board. */
    cellAt(clientX, clientY) {
      const b = canvas.getBoundingClientRect();
      const x = ((clientX - b.left) / b.width) * TW - WALL, y = ((clientY - b.top) / b.height) * TH - TOP + view * RH;
      if (x < 0 || x > L.W || y < -0.6) return -1;
      let best = -1, bestD = 0.6;
      for (const r of [Math.floor(y / RH), Math.floor(y / RH) + 1]) {
        if (r < 0 || r >= L.H) continue;
        const c = Math.floor(x - (r & 1 ? 0.5 : 0)), i = r * L.W + c;
        if (c < 0 || c >= L.rowW(r) || !L.valid[i]) continue;
        const d = Math.hypot(x - cellX(L, i), y - cellY(L, i));
        if (d < bestD) { best = i; bestD = d; }
      }
      return best;
    },
    /** Draws again: the hand, the character's outfit or the holiday's looks (switched on or off) have changed. */
    dress() { dressUp(); if (idle()) draw(); },
    /** A shot on its way ends without a sound; what waits for it goes on, and has to see for itself that the board is gone. */
    destroy() {
      cancelAnimationFrame(raf); clearTimeout(idleTimer); raf = idleTimer = -1; observer?.disconnect(); offTheme();
      tosses.forEach(clearTimeout); tosses = [];
      if (current) { clearTimeout(current.timer); const cur = current; current = null; cur.done(); }
    },
  };
}

/** Rows above the screen that still hold bubbles. */
export function rowsAbove(L, st) {
  for (let i = 0; i < st.top * L.W; i++) if (st.cells[i]) return st.top - Math.floor(i / L.W);
  return 0;
}
export { LOW_ROW };
