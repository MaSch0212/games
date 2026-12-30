// Hive's board on a canvas: its cells (hexagons, octagons and squares, or blocks: core/tilings), wax caps, amber honey,
// dark comb with its counts, line clues on tabs outside the comb, hint overlays, and Pim on a wooden ledge in the lower
// left corner, in a beekeeper's hat (unless he wears a holiday outfit) beside his smoker. A holiday's looks on all of
// it: festive.js. The canvas is transparent: the comb sits on the page. The board is fit to the stage; the wheel or two fingers zoom, a drag pans (a little past the
// edges, so a cell under Pim can be moved out). Paused, the board fades to the comb's bare shape: no numbers, no clues.
//
// Performance (as Bubbles' renderer): the cells are drawn from pictures cached per kind and size, the static board is
// kept in a layer redrawn only when something on it changes, frames run at up to MAX_FPS while something moves and at
// IDLE_FPS otherwise (Pim breathes), and every frame tells shared/frames.js (the holiday background draws with it).
import { christmasDays, holiday, now as today } from '../../shared/holiday';
import { onThemeChange, theme } from '../../shared/theme';
import { boardFrame } from '../../shared/frames';
import { drawBang, drawPlayer, outfit, setDeco, use } from '../../crates/game/paint.js';
import { wardrobe } from '../../crates/state/outfit';
import { honeyLeft } from '../core/game.js';
import { t } from '../i18n';
import { COMB_ASPECT, drawComb } from './comb-icon.js';
import { APART, HIDDEN, RADIUS, TOGETHER, clueValue } from '../core/rules.js';
import { UNIT } from '../core/tilings/blocks.js';
import { cornerJoints } from '../core/tilings/joints.js';
import { badgeAt, badgesOf, patchAt, patchEdges } from './patches.js';
import { capVariant, decorateCap, drawBat, drawLedgeDecor, drawPuff, drawTrail } from './festive.js';
import { drawBee, drawHat, drawSmokerCan } from './keeper.js';
import { lowerChain, pickCell, scaled, shapePath, standPath, upperChain } from './shape-path.js';

const IDLE_FPS = 24;
const MAX_FPS = 60;
export const reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const pixelRatio = () => Math.min(2, window.devicePixelRatio || 1);
const SQ3 = Math.sqrt(3);
const OPEN_MS = 280, SHAKE_MS = 420, BEE_MS = 650, WIN_MS = 1400;
/**
 * A mistake: Pim's shocked face (FACE_MS), and the "!" over his head (FLINCH_MS, fading at its end). While the
 * mistake is explained on the board the face stays, and eases off in CALM_MS once the explanation goes.
 */
const FACE_MS = 700, FLINCH_MS = 1400, CALM_MS = 250;
/** Pim's hop when a cap comes off. */
const HOP_MS = 340;
/** The honey sign's pop when its number changes. */
const POP_MS = 420;
/** How far every cell stands up (of its radius), and how deep an empty cell's hollow is (honey fills its cell). */
const RISE = 0.26, SINK = 0.22;
/** A blocks joint's half-diagonal (board units). */
const JOINT = 0.17 * UNIT;
/** How far a line clue's tab stands up (of a cell's radius). */
const TAB_SIDE = 0.16;

/** Pausing and resuming: the board fades between its play and its bare shape. */
const FADE_MS = 450;
/** Pim's tile, CSS pixels (he stands in the stage's lower left corner, over the board): grows with the stage. */
const PIM_MIN = 64, PIM_MAX = 148, PIM_OF = 0.162; // (of the stage's shorter side)
/** The largest a cell is drawn to fit (its radius, CSS pixels): small levels do not fill the screen with huge cells. */
const FIT_MAX = 57, FIT_SMALL = 40; // in a play area; in the editor's and small boards
/** In the help's scenes, whose boards are only a few cells wide: a share of the scene's width, up to this. */
const FIT_HELP = 55, HELP_OF = 0.139;
/** The most a cell grows when zoomed in, CSS pixels across. */
const MAX_CELL = 160, MAX_SMALL = 96;

/** Where a line clue sits: the edge it faces (its outward direction) and how its number turns to read along it. */
const EDGE = {
  s: { nx: 0, ny: -1, rot: 0 },
  se: { nx: -SQ3 / 2, ny: -0.5, rot: -Math.PI / 3 },
  sw: { nx: SQ3 / 2, ny: -0.5, rot: Math.PI / 3 },
};

const PALETTE = {
  dark: {
    bg: '#1d150c', bgDot: 'rgba(255, 214, 140, 0.04)',
    cap: ['#f6e2a6', '#e7c46f', '#b98d3a'], capEdge: '#7a5a22', capSide: ['#9a6f2c', '#5e4119'], wall: ['#d2aa60', '#a07936'], tabSide: '#5e4119',
    honey: ['#ffcf5a', '#f3a621', '#dc8412'], honeyEdge: '#6b3a06', drop: 'rgba(255, 248, 225, 0.85)',
    comb: ['#4d3624', '#3a2819'], combEdge: '#21160c', num: '#f8ead0', numDim: '#bfa98a',
    line: '#f8ead0', tab: '#3a2819', tabEdge: '#a9864f',
    shape: '#4a3a22', shapeEdge: '#2e2414', shapeSide: '#2a2012', edgeMark: '#f2c35a', edgeShade: 'rgba(22, 14, 6, 0.88)',
    seam: 'rgba(226, 190, 104, 0.92)', patchEdge: '#120a04',
    signBg: 'rgba(40, 24, 8, 0.88)', signRim: 'rgba(200, 160, 90, 0.5)', signText: '#ffe7a8', signLabel: 'rgba(255, 220, 150, 0.75)',
    tip: '#8ee7ff', clue: '#dca8ff', veil: 'rgba(16, 9, 3, 0.6)', washEdge: 'rgba(255, 244, 200, 0.95)', hover: 'rgba(255, 255, 255, 0.75)', miss: '#ff5d4a',
  },
  light: {
    bg: '#f4e6c6', bgDot: 'rgba(120, 80, 20, 0.06)',
    cap: ['#fff3c9', '#f2d488', '#c99a45'], capEdge: '#9b7330', capSide: ['#c08f45', '#8a6128'], wall: ['#e6c27a', '#bb924a'], tabSide: '#8a6128',
    honey: ['#ffd56a', '#f5aa25', '#de8814'], honeyEdge: '#7a4307', drop: 'rgba(255, 250, 232, 0.9)',
    comb: ['#6b4a2f', '#553a24'], combEdge: '#3a2716', num: '#fff3dc', numDim: '#d8c3a2',
    line: '#4a3220', tab: '#fff3dc', tabEdge: '#9b7330',
    shape: '#dcc690', shapeEdge: '#b89a5c', shapeSide: '#a88a4e', edgeMark: '#f2c35a', edgeShade: 'rgba(70, 44, 12, 0.9)',
    seam: 'rgba(238, 205, 128, 0.92)', patchEdge: '#3a2412',
    signBg: 'rgba(255, 246, 222, 0.95)', signRim: 'rgba(150, 110, 50, 0.45)', signText: '#5a3507', signLabel: 'rgba(110, 70, 20, 0.8)',
    tip: '#0d84b8', clue: '#8a3fd1', veil: 'rgba(60, 40, 20, 0.45)', washEdge: 'rgba(130, 80, 10, 0.9)', hover: 'rgba(60, 35, 10, 0.7)', miss: '#d8392b',
  },
};

/**
 * The position (on the board and the lattice) whose centre is nearest a point in board units, if the point lies within
 * about half a cell's spacing of it (the editor's pointer); else null.
 * @param {import('../core/tilings/index.js').Geometry} geo @param {number} bx @param {number} by
 * @returns {[number, number] | null}
 */
export function positionAt(geo, bx, by) {
  const [ox, oy] = geo.at(0, 0), ux = geo.at(1, 0)[0] - ox, uy = geo.at(0, 1)[1] - oy;
  // the spacing of neighbours, from a position away from the edges
  const mid = [Math.min(2, geo.w - 1), Math.min(2, geo.h - 1)], [mx, my] = geo.at(mid[0], mid[1]);
  const gap = Math.min(...geo.positionsAround(mid[0], mid[1]).map(([x, y]) => { const [px, py] = geo.at(x, y); return Math.hypot(px - mx, py - my); }));
  let best = null, bd = geo.id === 'hex' ? 0.95 : 0.56 * gap;
  const gx = Math.round((bx - ox) / ux), gy = Math.round((by - oy) / uy);
  for (let X = gx - 2; X <= gx + 2; X++) for (let Y = gy - 2; Y <= gy + 2; Y++) {
    if (X < 0 || Y < 0 || X >= geo.w || Y >= geo.h || !geo.onLattice(X, Y)) continue;
    const [px, py] = geo.at(X, Y), d = Math.hypot(bx - px, by - py);
    if (d < bd) { bd = d; best = /** @type {[number, number]} */ ([X, Y]); }
  }
  return best;
}

/** A polygon's path (corners relative to its centre, board units scaled by s) around a screen point (editor gaps). */
function gapPath(g, x, y, s, points) {
  g.beginPath();
  points.forEach(([px, py], k) => (k ? g.lineTo(x + px * s, y + py * s) : g.moveTo(x + px * s, y + py * s)));
  g.closePath();
}
/** No cells: what a gap's outline is asked with (a lone position, as a 1 × 1 cell). */
const gapIdx = new WeakMap();
const GAP_IDX = (board) => { if (!gapIdx.has(board)) gapIdx.set(board, new Int16Array(board.w * board.h).fill(-1)); return gapIdx.get(board); };

/** A hexagon's path (flat-topped) around (x, y) with radius r (the editor's gaps; cells: shape-path.js). */
function hexPath(g, x, y, r) {
  g.beginPath();
  for (let k = 0; k < 6; k++) {
    const a = (Math.PI / 3) * k;
    const px = x + r * Math.cos(a), py = y + r * Math.sin(a);
    if (k) g.lineTo(px, py); else g.moveTo(px, py);
  }
  g.closePath();
}

/** How far an outline reaches from its middle along either axis (a hexagon: 1). */
const reach = (points) => Math.max(...points.map(([x, y]) => Math.max(Math.abs(x), Math.abs(y))));
/** Half an outline's width and height. @returns {[number, number]} */
const halves = (points) => {
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
  return [(Math.max(...xs) - Math.min(...xs)) / 2, (Math.max(...ys) - Math.min(...ys)) / 2];
};

/** The text of an empty cell's clue: n, {n}, -n- or ?. */
export function cellText(board, c) {
  const m = board.mark[c];
  if (m === HIDDEN) return '?';
  const v = clueValue(board, { kind: 'cell', cell: c });
  return m === TOGETHER ? `{${v}}` : m === APART ? `-${v}-` : String(v);
}

/** A line clue's text. */
export function lineText(board, line) {
  const v = clueValue(board, { kind: 'line', line });
  return line.mod === TOGETHER ? `{${v}}` : line.mod === APART ? `-${v}-` : String(v);
}

/**
 * board: rules.js parse(). opts.silent: no Pim (the help cards' small boards). opts.sign: false, Pim without the honey
 * sign over him (a cover). opts.editor: the Workshop's editor (with silent): the whole w × h workspace is laid out,
 * zoomed and moved freely, the gaps given to setOutline() drawn as
 * outlines; every cell shows what it holds (a capped one under a see-through cap), setBoard() swaps the board of the
 * same frame, setSlots() shows the spots a line clue may go, frameView() brings positions into view, and pick() tells
 * what is under a point. opts.edge: CSS px kept clear round the board (4; more where a tip's ring, which glows past its
 * cell, may be at the very edge). opts.help: a scene of the help. Returns the renderer's methods; the caller owns
 * the play state and passes it with load().
 */
export function createRenderer(canvas, stage, board, opts = {}) {
  const ctx = canvas.getContext('2d');
  const layer = document.createElement('canvas');
  const lctx = layer.getContext('2d');
  const edge = opts.edge ?? 4;
  /** The largest a cell may be to fit. */
  const fitMost = () => (opts.help ? Math.min(FIT_HELP, W * HELP_OF) : opts.silent ? FIT_SMALL : FIT_MAX);
  let C = PALETTE[theme()];
  // the help cards' small boards stay plain: they show what a cell means
  let deco = null;
  /** The holiday's looks and Pim's outfit (shared), as they are now. */
  function dressUp() {
    const h = holiday();
    deco = opts.silent ? null : h;
    setDeco(h, wardrobe.worn(), h === 'christmas' && christmasDays(today()));
  }
  dressUp();

  // board units: a hexagon's radius is 1; the cells' middles and outlines come from the board's tiling (core/tilings)
  let centres = null, outlines = null;
  const cx = (c) => (centres ??= board.pos.map((_, k) => board.geo.centre(board, k)))[c][0];
  const cy = (c) => (centres ??= board.pos.map((_, k) => board.geo.centre(board, k)))[c][1];
  /** @returns {{ key: string, points: [number, number][] }} */
  const outlineOf = (c) => (outlines ??= board.pos.map((_, k) => board.geo.outline(board, k)))[c];
  const jointsOf = () => (board.tiling === 'blocks' ? (board._joints ??= cornerJoints(board)) : []);
  /** A cell's outline with its corners cut where a joint sits, along the joint's edges (for outlines drawn on it). */
  const cutOutlineOf = (c) => {
    const o = outlineOf(c), joints = jointsOf();
    if (!joints.length) return o;
    const at = new Set(joints.map((j) => `${Math.round(j.x * 100)},${Math.round(j.y * 100)}`)), x0 = cx(c), y0 = cy(c), n = o.points.length;
    const points = [];
    o.points.forEach((p, i) => {
      if (!at.has(`${Math.round((x0 + p[0]) * 100)},${Math.round((y0 + p[1]) * 100)}`)) { points.push(p); return; }
      for (const q of [o.points[(i + n - 1) % n], o.points[(i + 1) % n]]) {
        const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
        points.push([p[0] + ((q[0] - p[0]) / len) * JOINT, p[1] + ((q[1] - p[1]) / len) * JOINT]);
      }
    });
    return { key: o.key + '/cut', points };
  };
  /** A line clue's tab: out from its cell's edge, and further by what of its side (TAB_SIDE, straight down) points at it. */
  const tabAt = (line) => board.geo.tab(...(line.at ?? board.pos[line.cell]), line.dir);
  /** How big a cell's numbers are against a hexagon's: by its height or width, whichever is less (at most 1.5). */
  const textScale = (c) => { const o = outlineOf(c); if (o.key === 'hex') return 1; const [a, b] = halves(o.points); return Math.min(1.5, (2 * Math.min(a, b)) / SQ3); };
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const grow = (x, y, r) => { x0 = Math.min(x0, x - r); y0 = Math.min(y0, y - r); x1 = Math.max(x1, x + r); y1 = Math.max(y1, y + r); };
  // the editor: positions of the frame (cell or gap) and line clue spots, as for cells
  const posX = (x, y = 0) => board.geo.at(x, y)[0], posY = (x, y) => board.geo.at(x, y)[1];
  const slotAt = (s) => board.geo.tab(s.x, s.y, s.dir);
  if (opts.editor) {
    for (let x = 0; x < board.w; x++) for (let y = 0; y < board.h; y++) grow(posX(x, y), posY(x, y), 1);
    for (let x = 0; x < board.w; x++) for (const dir of board.geo.lineDirs) { const t = slotAt({ x, y: 0, dir }); grow(t.x, t.y, 0.55); }
  }
  for (let c = 0; c < board.n; c++) grow(cx(c), cy(c), reach(outlineOf(c).points));
  for (const l of board.lines) { const t = tabAt(l); grow(t.x, t.y, 0.55); }
  for (const b of badgesOf(board)) grow(b.x, b.y, 0.5);
  if (!board.n && !opts.editor) grow(0, 0, 1);
  const BW = x1 - x0 + 0.4, BH = y1 - y0 + 0.4;
  x0 -= 0.2; y0 -= 0.2;

  // the view: fit (CSS px per unit), zoom (1 = fit), offset of the board's corner (CSS px)
  let W = 1, H = 1, fit = 20, zoom = 1, ox = 0, oy = 0;
  let fitted = 20; // the size the stage gives (fit is that, or a little less where Pim needs the room: place())
  // CSS px along each edge kept clear of the board at rest (what lies over the canvas there)
  let IL = 0, IR = 0, IT = 0, IB = 0;
  // a phone: no ledge; the honey sign stands alone, `x` px from the hand's edge and `bottom` px from the lower one, and Pim
  // is outside that edge. He looks in at a mistake (peek: 0 outside, 1 in)
  let sign = null;
  const peek = { from: 0, to: 0, t0: -1 };
  // Pim's size and spot (resize sets them): tile, body radius, x of his middle
  let PIM = PIM_MIN, PR = PIM * 0.33, PX = 10 + PIM * 0.42;
  // left-handed: Pim in the lower right corner, drawn mirrored (he faces the comb either way)
  let mirror = false;
  const mx = (x) => (mirror ? W - x : x);
  const unit = () => fit * zoom;
  const maxZoom = () => Math.max(1, (opts.silent ? MAX_SMALL : MAX_CELL) / 2 / fit);
  // the editor: the gaps outlined to draw on ([x, y]), and the positions to bring into view at the next resize
  let outline = [];
  let focusOn = null;
  /** The editor: zooms and moves the view so the positions (a box in board units) fill it, within the zoom's range. */
  function applyFocus() {
    const { box: [bx0, by0, bx1, by1], below } = focusOn, top = IT + below;
    focusOn = null;
    const u = Math.min((W - IL - IR - 16) / (bx1 - bx0), (H - top - IB - 16) / (by1 - by0));
    zoom = Math.min(maxZoom(), Math.max(1, u / fit));
    sprites.clear();
    ox = IL + (W - IL - IR) / 2 - ((bx0 + bx1) / 2 - x0) * unit();
    oy = top + (H - top - IB) / 2 - ((by0 + by1) / 2 - y0) * unit();
    clampView();
  }
  /** How far the board may be moved past where it would stop (CSS px): enough to take a cell out from under Pim. */
  const slack = () => (opts.silent ? 0 : PIM * 1.7);
  function clampView() {
    const u = unit(), bw = BW * u, bh = BH * u, m = slack();
    // the board stays on screen: around the middle when it fits, else no further than its edges (give or take the slack)
    const lim = (o, size, room) => (size <= room ? Math.min((room - size) / 2 + m, Math.max((room - size) / 2 - m, o)) : Math.min(m, Math.max(room - size - m, o)));
    ox = IL + lim(ox - IL, bw, W - IL - IR); oy = IT + lim(oy - IT, bh, H - IT - IB);
  }
  /** The board in the middle; if a cell or clue would sit under Pim, moved right (within the slack and the stage) until
   none does, or made a little smaller when it cannot move. */
  function place() {
    if (fit !== fitted) { fit = fitted; sprites.clear(); }
    const u = unit();
    ox = IL + (W - IL - IR - BW * u) / 2; oy = IT + (H - IT - IB - BH * u) / 2;
    // a phone upright: over the sign if it fits there, which also leaves room for a tip beside the sign
    if (sign && IB && BH * u <= signBox().top - IT) oy = IT + (signBox().top - IT - BH * u) / 2;
    if (opts.silent) return;
    // Pim, his ledge (longer at a holiday: its props) and the honey sign over him
    const s = sign && signBox(), px1 = s ? s.right - s.left + sign.x : PIM * (deco ? 1.95 : 1.75), py0 = s ? s.top - 4 : H - PIM * (opts.editor ? 1.35 : 2.2);
    const under = () => {
      for (let c = 0; c < board.n; c++) {
        const [sx, sy] = toScreen(cx(c), cy(c));
        if ((mirror ? sx + u > W - px1 : sx - u < px1) && sy + u > py0) return true;
      }
      return false;
    };
    // moved aside no further than the stage's edge; a board with no room left to move shrinks a little instead
    const room = (step) => (mirror ? ox - step >= IL : ox + BW * unit() + step <= W - IR);
    for (let shrink = 0; ; shrink++) {
      for (let k = 0; k < 12 && under() && room(slack() / 12); k++) ox += (mirror ? -1 : 1) * slack() / 12;
      if (!under() || shrink === 8) break;
      fit *= 0.95; sprites.clear();
      ox = IL + (W - IL - IR - BW * unit()) / 2; oy = IT + (H - IT - IB - BH * unit()) / 2;
    }
    clampView();
  }
  const toScreen = (x, y) => [ox + (x - x0) * unit(), oy + (y - y0) * unit()];
  /** The editor: the path of a gap's outline. */
  function gapShape(g, x, y) {
    const [sx, sy] = toScreen(posX(x, y), posY(x, y)), r = unit() * 0.9;
    if (board.geo.id === 'hex') hexPath(g, sx, sy, r);
    else gapPath(g, sx, sy, r, board.geo.outline({ pos: [[x, y]], idx: GAP_IDX(board), w: board.w, h: board.h }, 0).points);
  }
  const toBoard = (sx, sy) => [(sx - ox) / unit() + x0, (sy - oy) / unit() + y0];

  let play = { open: Uint8Array.from(board.open), mistakes: 0 };
  let hidden = false; // paused: no clue shows
  const hints = new Set(); // 'r<cell>' or 'l<line>'
  let held = null;
  // a tip: the cell to work out next (a pulsing ring) and the clues it rests on ('c<cell>', 'l<line>', 'p<patch>'):
  // each rimmed in violet, the caps they count and the honey they have outlined, the rest of the board dimmed
  // (a tip may ring several cells that only together lead on: `tip.cells`)
  let tip = null;
  const tipCells = () => (tip ? (tip.cells ? tip.cells.map((x) => x.cell) : [tip.cell]) : []);
  // (`tip.wrong`: not a tip but a mistake explained, the cell the player got wrong and the clues that move went
  // against: drawn the same way, in the colour of a mistake)
  const ringColor = () => (tip?.wrong ? C.miss : C.tip), rimColor = () => (tip?.wrong ? C.miss : C.clue);
  let ring = null; // the cap chosen with the keyboard
  let pointer = null; // mouse position (CSS px), for the hover outline
  // the editor: the gaps a line clue may go on ({ cells: [{ x, y, dir }], taken }), shown while placing them; a spot
  // sits where its clues' tabs would (their middle), so a tap there turns the clue
  let slots = [];
  const spotAt = (s) => { let x = 0, y = 0; for (const c of s.cells) { const t = slotAt(c); x += t.x; y += t.y; } return { x: x / s.cells.length, y: y / s.cells.length }; };
  let dirty = true, raf = 0, idleTimer = 0, due = 0;
  let fx = []; // { kind: 'open' | 'shake' | 'bee', c, t0, honey? }
  let smoke = [];
  const pim = { mood: null, moodT0: -1, flinchT0: -1, calmT0: -1, puffAt: 0, blinkAt: 0, hopT0: -1 };
  // a fade between the board before and after pausing: the old picture fades out over the new from t0
  const fade = { pic: document.createElement('canvas'), t0: -1 };
  const sprites = new Map();

  function resize() {
    // zoomed in: the board point in the middle of the view before, to keep it there (a turned phone, a resized window)
    const mid = W > 1 && zoom !== 1 ? [x0 + (IL + (W - IL - IR) / 2 - ox) / unit(), y0 + (IT + (H - IT - IB) / 2 - oy) / unit()] : null;
    // the layout size, not the box on screen: a help card sliding in is scaled for a moment, and its scene would keep that size
    W = Math.max(1, stage.clientWidth); H = Math.max(1, stage.clientHeight);
    PIM = Math.round(Math.min(PIM_MAX, Math.max(PIM_MIN, Math.min(W, H) * PIM_OF))); PR = PIM * 0.33; PX = 10 + PIM * 0.42;
    const dpr = pixelRatio();
    // only when it changes: setting it, even to the same, empties the canvas until the next frame (a flicker when only the insets change)
    const pw = Math.round(W * dpr), ph = Math.round(H * dpr);
    for (const cv of [canvas, layer]) if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
    canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;
    const before = unit();
    fit = fitted = Math.max(4, Math.min((W - IL - IR - 2 * edge) / BW, (H - IT - IB - 2 * edge) / BH, fitMost()));
    zoom = Math.min(zoom, maxZoom());
    if (before !== unit()) sprites.clear();
    if (focusOn) applyFocus();
    else if (zoom === 1) place();
    else {
      if (mid) { ox = IL + (W - IL - IR) / 2 - (mid[0] - x0) * unit(); oy = IT + (H - IT - IB) / 2 - (mid[1] - y0) * unit(); }
      clampView();
    }
    dirty = true;
    loop();
  }

  /**
   * Cell c's picture at the current size: 'cap', 'honey', 'comb' or 'shape' (paused). Seen a little from the front,
   * like Crates' blocks: every cell stands up alike, its side showing below its lower edges; an empty cell is hollow,
   * its upper wall in shade. The picture is square, as wide as the cell's widest reach and taller by its side; its top
   * part is the cell (draw it with `put`). Kept per kind, cell shape and size.
   */
  function sprite(kind, c) {
    const o = outlineOf(c), dpr = pixelRatio(), S = unit() * dpr, rr = S * 0.97, hex = o.key === 'hex';
    /** the outline at a hexagon's size f, in device px */
    const at = (f) => scaled(o, f).map(([x, y]) => /** @type {[number, number]} */ ([x * S, y * S]));
    // a cap's holiday picture: one of a few per holiday (festive.js), by the cell
    const v = kind === 'cap' && !opts.editor ? capVariant(deco, c) : 0;
    const top = at(0.97), px = Math.ceil(2 * reach(top)) + 4, key = `${kind}|${o.key}|${px}|${v}`;
    let pic = sprites.get(key);
    if (pic) return pic;
    pic = document.createElement('canvas');
    const m = px / 2, rise = rr * RISE;
    // half its width and height (a hexagon: its radius both ways), for the light and shade
    const [ex, ey] = hex ? [rr, rr] : halves(top);
    pic.width = px; pic.height = px + Math.ceil(rise);
    const g = pic.getContext('2d');
    const trace = (pts, dy = 0) => shapePath(g, pts, m, m + dy, 1);
    {
      // the side: the lower edges set down by its height, darker to the bottom; the top covers all but its lower rim
      const side = g.createLinearGradient(0, m, 0, m + ey + rise);
      const [s0, s1] = kind === 'shape' ? [C.shapeSide, C.shapeSide] : C.capSide;
      side.addColorStop(0, s0); side.addColorStop(1, s1);
      const low = lowerChain(top);
      g.beginPath();
      for (const [x, y] of low) g.lineTo(m + x, m + y + rise);
      for (const [x, y] of [...low].reverse()) g.lineTo(m + x, m + y);
      g.closePath(); g.fillStyle = side; g.fill();
      g.lineWidth = Math.max(1, rr * 0.04); g.strokeStyle = kind === 'shape' ? C.shapeEdge : C.capEdge; g.stroke();
      // the side's corners: an edge where two faces meet
      g.strokeStyle = 'rgba(0, 0, 0, 0.18)'; g.lineWidth = Math.max(1, rr * 0.04);
      for (const [x, y] of low.slice(1, -1)) { g.beginPath(); g.moveTo(m + x, m + y); g.lineTo(m + x, m + y + rise); g.stroke(); }
    }
    if (kind === 'shape') {
      trace(top); g.fillStyle = C.shape; g.fill();
      g.lineWidth = Math.max(1, rr * 0.08); g.strokeStyle = C.shapeEdge; g.stroke();
    } else if (kind === 'cap') {
      const grad = g.createLinearGradient(m - ex, m - ey, m + ex * 0.6, m + ey);
      grad.addColorStop(0, C.cap[0]); grad.addColorStop(0.55, C.cap[1]); grad.addColorStop(1, C.cap[2]);
      trace(top); g.fillStyle = grad; g.fill();
      g.lineWidth = Math.max(1, rr * 0.08); g.strokeStyle = C.capEdge; g.stroke();
      // the wax's sheen: a soft light at the upper left
      const sheen = g.createRadialGradient(m - ex * 0.35, m - ey * 0.4, 0, m - ex * 0.35, m - ey * 0.4, Math.min(ex, ey) * 0.8);
      sheen.addColorStop(0, 'rgba(255, 255, 255, 0.55)'); sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
      trace(at(0.97 * 0.9)); g.fillStyle = sheen; g.fill();
      // a light rim on its upper edges, where the top meets the light
      g.beginPath();
      for (const [x, y] of upperChain(at(0.97 * 0.92))) g.lineTo(m + x, m + y);
      g.lineWidth = Math.max(1, rr * 0.07); g.strokeStyle = 'rgba(255, 255, 255, 0.45)'; g.stroke();
      if (deco && !opts.editor) decorateCap(g, deco, v, { m, top, upper: upperChain(top), ex, ey, rr });
    } else {
      // an opened cell: the same wax wall round every one, only what is inside differs (honey, or the empty hollow)
      const wall = g.createLinearGradient(m, m - ey, m, m + ey);
      wall.addColorStop(0, C.wall[0]); wall.addColorStop(1, C.wall[1]);
      trace(top); g.fillStyle = wall; g.fill();
      g.lineWidth = Math.max(1, rr * 0.08); g.strokeStyle = C.capEdge; g.stroke();
      const inner = at(0.97 * 0.9), q = rr * 0.9; // the inside: most of the cell, a thin wall round it
      const [qx, qy] = hex ? [q, q] : halves(inner);
      if (kind === 'honey') {
        const grad = g.createRadialGradient(m - qx * 0.3, m - qy * 0.35, Math.min(qx, qy) * 0.1, m, m, Math.max(qx, qy) * 1.05);
        grad.addColorStop(0, C.honey[0]); grad.addColorStop(0.6, C.honey[1]); grad.addColorStop(1, C.honey[2]);
        trace(inner); g.fillStyle = grad; g.fill();
        g.fillStyle = 'rgba(255, 255, 255, 0.35)';
        const k = Math.min(qx, qy);
        g.beginPath(); g.ellipse(m - qx * 0.32, m - qy * 0.42, k * 0.32, k * 0.12, -0.5, 0, Math.PI * 2); g.fill();
      } else {
        const grad = g.createLinearGradient(m, m - qy, m, m + qy);
        grad.addColorStop(0, C.comb[0]); grad.addColorStop(1, C.comb[1]);
        trace(inner); g.fillStyle = grad; g.fill();
        // hollow: its upper inner wall in shade (the hollow less itself set down)
        g.save(); trace(inner); g.clip();
        // from the corner where the lower edges start (a hexagon's right corner), round and back the other way set down
        const s0 = inner.indexOf(lowerChain(inner)[0]), ring = [...inner.slice(s0), ...inner.slice(0, s0)];
        g.beginPath();
        ring.forEach(([x, y], i) => (i ? g.lineTo(m + x, m + y) : g.moveTo(m + x, m + y)));
        g.closePath();
        for (const [x, y] of [...ring].reverse()) g.lineTo(m + x, m + y + q * SINK);
        g.closePath();
        g.fillStyle = 'rgba(0, 0, 0, 0.42)'; g.fill('evenodd');
        g.restore();
      }
      // where the wall meets what is inside: the same line for both
      trace(inner); g.lineWidth = Math.max(1, rr * 0.05); g.strokeStyle = C.capEdge; g.stroke();
    }
    sprites.set(key, pic);
    return pic;
  }

  /** Draws a cell's picture with its cell at (x, y), scaled by k (1: its size). */
  function put(g, pic, x, y, k = 1) {
    const dpr = pixelRatio(), w = (pic.width / dpr) * k, h = (pic.height / dpr) * k;
    g.drawImage(pic, x - w / 2, y - w / 2, w, h);
  }

  /** Cells in drawing order: from the top of the screen down, so a cap's side lies over the cell under it. */
  let order = null;
  const drawOrder = () => order ??= [...Array(board.n).keys()].sort((a, b) => cy(a) - cy(b) || cx(a) - cx(b));

  /** A honey drop, so honey is told apart from comb without its colour. */
  function drop(g, x, y, s) {
    g.fillStyle = C.drop;
    g.beginPath();
    g.moveTo(x, y - s);
    g.bezierCurveTo(x + s * 0.7, y - s * 0.1, x + s * 0.6, y + s * 0.75, x, y + s * 0.75);
    g.bezierCurveTo(x - s * 0.6, y + s * 0.75, x - s * 0.7, y - s * 0.1, x, y - s);
    g.fill();
  }

  function label(g, text, x, y, size, color, rot = 0) {
    g.save();
    g.translate(x, y);
    if (rot) g.rotate(rot);
    g.fillStyle = color;
    g.font = `700 ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 0, size * 0.04);
    g.restore();
  }

  /** The cells the clues of `keys` count ('c<cell>', 'r<cell>', 'l<line>', 'p<patch>'; 't', the honey sign: every cap). */
  const countedBy = (keys) => {
    const set = new Set();
    for (const h of keys) {
      if (h === 't') { for (let c = 0; c < board.n; c++) if (!play.open[c]) set.add(c); continue; }
      const at = +h.slice(1);
      if (h[0] === 'r') for (const c of board.radius[at]) set.add(c);
      else if (h[0] === 'p') for (const c of board.patches[at].cells) set.add(c);
      else if (h[0] === 'c') for (const c of board.honey[at] ? board.radius[at] : board.rings[at].filter((v) => v >= 0)) set.add(c);
      else for (const c of board.lines[at].cells) set.add(c);
    }
    return set;
  };
  /** The player's own hints (a clue tapped or held). */
  const ownHints = () => [...hints, ...(held ? [held] : [])];
  const hintCells = () => {
    const set = countedBy(ownHints());
    // a tip's clues: of the cells they count, the caps (what a clue still asks about) and the honey found (what it has
    // already). An open empty cell says nothing about them, and lit beside them its number reads as a clue of the tip
    if (tip) for (const c of countedBy(tip.from)) if (!play.open[c] || board.honey[c]) set.add(c);
    if (set.size) for (const c of tipCells()) set.add(c);
    return set;
  };

  /** The static board: every cell as it is now, the clues, the hint overlays. */
  function drawLayer() {
    const dpr = pixelRatio(), u = unit();
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.clearRect(0, 0, layer.width, layer.height);
    lctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const fontN = u * 0.78, fontS = u * 0.6;
    const lit = hidden ? new Set() : hintCells();
    // the honey counts asked about: kept bright (not counted themselves, but what the spotlight is for)
    const sources = new Set(hidden ? [] : [...hints, ...(held ? [held] : []), ...(tip?.from ?? [])].filter((h) => h[0] === 'r' || h[0] === 'c').map((h) => +h.slice(1)));
    // a tip that counts the honey left: that counts every cap, so the caps none of its clues counts stay bright too,
    // without an outline (they are what is left over: "the rest", which the sum is about)
    if (tip?.total && !hidden) for (let c = 0; c < board.n; c++) if (!play.open[c]) sources.add(c);
    if (opts.editor) { // the gaps near the comb: a faint outline each, so there is something to draw on
      lctx.save(); lctx.setLineDash([u * 0.18, u * 0.14]); lctx.lineWidth = Math.max(1, u * 0.05); lctx.strokeStyle = C.tabEdge; lctx.globalAlpha = 0.55;
      for (const [x, y] of outline) {
        if (board.idx[y * board.w + x] >= 0) continue;
        gapShape(lctx, x, y);
        lctx.stroke();
      }
      lctx.restore();
    }
    // from the top down, so each cell's side lies under the cell in front of it
    for (const c of drawOrder()) {
      const [sx, sy] = toScreen(cx(c), cy(c));
      if (sx < -u * 2 || sy < -u * 2 || sx > W + u * 2 || sy > H + u * 2) continue;
      if (hidden) { // paused: the comb's bare shape, nothing to read in it
        put(lctx, sprite('shape', c), sx, sy);
        continue;
      }
      // the editor shows every cell open; a capped one gets its cap over it, see-through (below)
      const open = opts.editor || play.open[c], k = textScale(c);
      put(lctx, sprite(!open ? 'cap' : board.honey[c] ? 'honey' : 'comb', c), sx, sy);
      if (open && board.honey[c]) {
        if (board.mark[c] === RADIUS) label(lctx, String(clueValue(board, { kind: 'cell', cell: c })), sx, sy, fontN * k, '#3b2003');
        else drop(lctx, sx, sy, u * 0.32 * k);
      } else if (open) {
        const text = cellText(board, c);
        label(lctx, text, sx, sy, (text.length > 2 ? fontS : fontN) * k, board.mark[c] === HIDDEN ? C.numDim : C.num);
      }
      if (opts.editor && !board.open[c]) { lctx.globalAlpha = 0.55; put(lctx, sprite('cap', c), sx, sy); lctx.globalAlpha = 1; }
      // a hint on: every cell it does not count dimmed, side and all, before the cells in front of it are drawn
      if (lit.size && !lit.has(c) && !sources.has(c)) {
        standPath(lctx, scaled(outlineOf(c), 0.97), sx, sy, u, u * 0.97 * RISE); lctx.fillStyle = C.veil; lctx.fill();
      }
    }
    // blocks: where two cells touch only at a corner, a small wax joint (they count each other)
    // in the cells' border colour, with a side set down like theirs; under a hint it dims with the rest
    for (const j of jointsOf()) {
      const [sx, sy] = toScreen(j.x, j.y), d = JOINT * u, rise = u * 0.97 * RISE;
      const diamond = (dy) => { lctx.beginPath(); lctx.moveTo(sx, sy - d + dy); lctx.lineTo(sx + d, sy + dy); lctx.lineTo(sx, sy + d + dy); lctx.lineTo(sx - d, sy + dy); lctx.closePath(); };
      // its side, as tall as the cells': only where a gap lies below (on a cell, that cell's top hides it)
      const sides = new Path2D();
      if (j.below[0] < 0) { sides.moveTo(sx - d, sy); sides.lineTo(sx, sy + d); sides.lineTo(sx, sy + d + rise); sides.lineTo(sx - d, sy + rise); sides.closePath(); }
      if (j.below[1] < 0) { sides.moveTo(sx, sy + d); sides.lineTo(sx + d, sy); sides.lineTo(sx + d, sy + rise); sides.lineTo(sx, sy + d + rise); sides.closePath(); }
      lctx.lineWidth = Math.max(1, u * 0.04); lctx.strokeStyle = hidden ? C.shapeEdge : C.tabSide;
      if (j.below[0] < 0 || j.below[1] < 0) {
        const g = lctx.createLinearGradient(0, sy, 0, sy + d + rise); g.addColorStop(0, hidden ? C.shapeSide : C.capSide[0]); g.addColorStop(1, hidden ? C.shapeSide : C.capSide[1]);
        lctx.fillStyle = g; lctx.fill(sides); lctx.stroke(sides);
      }
      // the top: the very colour of the borders between the cells, edge and all
      diamond(0);
      lctx.fillStyle = lctx.strokeStyle = hidden ? C.shapeEdge : C.capEdge;
      lctx.fill(); lctx.stroke();
      if (lit.size) { lctx.fillStyle = C.veil; diamond(0); lctx.fill(); lctx.fill(sides); }
    }
    // patches: the seams between their own cells soft, a dark border round each (where two touch, one border)
    if (!hidden && board.patches.length) {
      const seg = (e) => { const [a, b] = toScreen(e[0], e[1]), [c, d] = toScreen(e[2], e[3]); lctx.moveTo(a, b); lctx.lineTo(c, d); };
      lctx.save(); lctx.lineCap = 'round';
      for (const p of board.patches) {
        const { inner, between } = patchEdges(board, p);
        lctx.beginPath(); for (const e of inner) seg(e);
        lctx.lineWidth = Math.max(3, u * 0.24); lctx.strokeStyle = C.seam; lctx.stroke();
        // a hint on: a seam dims with its cells, when both of them are dimmed (not the whole patch or none of it:
        // a hint often counts one cell of a patch only)
        if (lit.size) {
          const dim = (c) => !lit.has(c) && !sources.has(c);
          lctx.beginPath(); inner.forEach((e, i) => { if (dim(between[i][0]) && dim(between[i][1])) seg(e); });
          lctx.strokeStyle = C.veil; lctx.stroke();
        }
      }
      lctx.beginPath(); for (const p of board.patches) for (const e of patchEdges(board, p).outer) seg(e);
      lctx.lineWidth = Math.max(3, u * 0.2); lctx.strokeStyle = C.patchEdge; lctx.stroke();
      lctx.restore();
    }
    // the cells the hint counts: outlined
    for (const c of lit) {
      const [sx, sy] = toScreen(cx(c), cy(c));
      if (sx < -u * 2 || sy < -u * 2 || sx > W + u * 2 || sy > H + u * 2) continue;
      shapePath(lctx, scaled(cutOutlineOf(c), 0.98), sx, sy, u); lctx.lineWidth = Math.max(1.5, u * 0.09); lctx.strokeStyle = C.washEdge; lctx.stroke();
    }
    // a tip's clues on cells (a count, a honey count): rimmed in the clues' colour, as its line clues and patches are
    // (not the tip's blue: that is the ring around the cell to work out)
    if (tip && !hidden) for (const h of tip.from) {
      if (h[0] !== 'c' && h[0] !== 'r') continue;
      const c = +h.slice(1), [sx, sy] = toScreen(cx(c), cy(c));
      shapePath(lctx, scaled(cutOutlineOf(c), 0.98), sx, sy, u); lctx.lineWidth = Math.max(2, u * 0.11); lctx.strokeStyle = rimColor(); lctx.stroke();
    }
    // line clues: a tab just outside the cell's top edge, its number turned to read along it
    // top to bottom: a lower tab covers the side of the one above it
    const tabOrder = board.lines.map((_, i) => i).sort((a, b) => tabAt(board.lines[a]).y - tabAt(board.lines[b]).y);
    tabOrder.forEach((i) => {
      const line = board.lines[i];
      if (hidden) return;
      const t = tabAt(line), [sx, sy] = toScreen(t.x, t.y), k = (t.h ?? 0.72) / 0.72, hw = (u * (t.w ?? 1)) / 2, hh = u * 0.36 * k, rad = u * 0.2 * k;
      const tipped = !hidden && !!tip?.from.includes('l' + i);
      const on = !hidden && (hints.has('l' + i) || held === 'l' + i || tipped);
      lctx.save();
      // its side: the tab set down a little, so it stands like the caps
      lctx.save(); lctx.translate(sx, sy + u * TAB_SIDE); lctx.rotate(t.rot);
      lctx.beginPath(); lctx.roundRect(-hw, -hh, hw * 2, hh * 2, rad); lctx.fillStyle = C.tabSide; lctx.fill();
      lctx.restore();
      lctx.translate(sx, sy); lctx.rotate(t.rot);
      lctx.beginPath(); lctx.roundRect(-hw, -hh, hw * 2, hh * 2, rad);
      lctx.fillStyle = on ? C.washEdge : C.tab; lctx.fill();
      // (a tip's clue: rimmed in the clues' colour)
      lctx.lineWidth = tipped ? Math.max(2, u * 0.11) : Math.max(1, u * 0.06); lctx.strokeStyle = tipped ? rimColor() : C.tabEdge; lctx.stroke();
      // a small pointer into the line
      lctx.beginPath(); lctx.moveTo(-u * 0.16 * k, hh); lctx.lineTo(0, hh + u * 0.19 * k); lctx.lineTo(u * 0.16 * k, hh); lctx.closePath();
      lctx.fillStyle = C.tabEdge; lctx.fill();
      lctx.restore();
      if (!hidden) {
        const text = lineText(board, line);
        label(lctx, text, sx, sy, (text.length > 2 ? u * 0.5 : u * 0.62) * Math.min(1, (t.w ?? 1) / 0.9), on ? C.tab : C.line, t.rot);
      }
      // a hint or tip on: a line clue outside it dims like the cells, side and all
      if (lit.size && !on) {
        // one path (the tab, its pointer, its side set down) so the overlaps are not dimmed twice
        const shape = (dy) => {
          const m = new DOMMatrix().translate(sx, sy + dy).rotate((t.rot * 180) / Math.PI), p = new Path2D();
          p.roundRect(-hw - u * 0.03, -hh - u * 0.03, hw * 2 + u * 0.06, hh * 2 + u * 0.06, rad + u * 0.01);
          // wound the same way as the rectangle, so where they overlap the union is filled, not cut out
          p.moveTo(u * 0.18 * k, hh); p.lineTo(0, hh + u * 0.22 * k); p.lineTo(-u * 0.18 * k, hh); p.closePath();
          const out = new Path2D(); out.addPath(p, m); return out;
        };
        const veil = new Path2D(); veil.addPath(shape(0)); veil.addPath(shape(u * TAB_SIDE));
        lctx.fillStyle = C.veil; lctx.fill(veil, 'nonzero');
      }
    });
    // patch numbers: a dark badge on an inner edge; faint once every cell of the patch is open
    board.patches.forEach((p, i) => {
      if (hidden) return;
      const b = badgeAt(board, p), [sx, sy] = toScreen(b.x, b.y), key = 'p' + i;
      const tipped = !!tip?.from.includes(key);
      const on = hints.has(key) || held === key || tipped;
      const done = !opts.editor && p.cells.every((c) => play.open[c]);
      let k = 0;
      for (const c of p.cells) k += board.honey[c];
      lctx.beginPath(); lctx.arc(sx, sy, u * 0.44, 0, Math.PI * 2);
      lctx.fillStyle = on ? C.washEdge : C.patchEdge; lctx.fill();
      lctx.lineWidth = tipped ? Math.max(2, u * 0.11) : Math.max(1, u * 0.05); lctx.strokeStyle = tipped ? rimColor() : C.tabEdge; lctx.stroke();
      label(lctx, String(k), sx, sy, k > 9 ? u * 0.52 : u * 0.64, on ? C.tab : done ? C.numDim : C.line);
      if (lit.size && !on) { lctx.beginPath(); lctx.arc(sx, sy, u * 0.47, 0, Math.PI * 2); lctx.fillStyle = C.veil; lctx.fill(); }
    });
    // the editor: the free gaps for a line clue, each a faint dot (a tap puts a clue there and turns it)
    if (slots.length) {
      lctx.save(); lctx.globalAlpha = 0.5; lctx.fillStyle = C.tabEdge;
      for (const s of slots) {
        if (s.taken) continue;
        const t = spotAt(s), [sx, sy] = toScreen(t.x, t.y);
        lctx.beginPath(); lctx.arc(sx, sy, Math.max(2, u * 0.09), 0, Math.PI * 2); lctx.fill();
      }
      lctx.restore();
    }
    // the strategy guide's marks (a tip never carries them): the cells a step speaks of washed in the clues' colour,
    // and arrows from a clue to them
    if (tip && !hidden && (tip.group?.length || tip.arrows?.length)) {
      lctx.save();
      for (const c of tip.group ?? []) {
        const [sx, sy] = toScreen(cx(c), cy(c));
        shapePath(lctx, scaled(cutOutlineOf(c), 0.9), sx, sy, u);
        lctx.globalAlpha = 0.38; lctx.fillStyle = rimColor(); lctx.fill();
        lctx.globalAlpha = 1; lctx.lineWidth = Math.max(1.5, u * 0.08); lctx.strokeStyle = rimColor(); lctx.stroke();
      }
      lctx.lineCap = 'round'; lctx.lineJoin = 'round';
      for (const [from, to] of tip.arrows ?? []) {
        const src = typeof from === 'string' ? tabAt(board.lines[+from.slice(1)]) : { x: cx(from), y: cy(from) };
        const [ax, ay] = toScreen(src.x, src.y), [bx, by] = toScreen(cx(to), cy(to));
        const d = Math.hypot(bx - ax, by - ay);
        if (d < u * 0.5) continue;
        const nx = (bx - ax) / d, ny = (by - ay) / d, head = u * 0.26;
        // from the clue's edge to just inside the cell it points at
        const x0 = ax + nx * u * 0.52, y0 = ay + ny * u * 0.52, x1 = bx - nx * u * 0.34, y1 = by - ny * u * 0.34;
        const shaft = () => {
          lctx.beginPath(); lctx.moveTo(x0, y0); lctx.lineTo(x1, y1);
          lctx.moveTo(x1 - nx * head - ny * head * 0.7, y1 - ny * head + nx * head * 0.7); lctx.lineTo(x1, y1);
          lctx.lineTo(x1 - nx * head + ny * head * 0.7, y1 - ny * head - nx * head * 0.7);
        };
        // (a dark edge under it: the arrow reads on wax, honey and comb alike)
        shaft(); lctx.lineWidth = Math.max(4, u * 0.2); lctx.strokeStyle = 'rgba(20, 10, 2, 0.75)'; lctx.stroke();
        shaft(); lctx.lineWidth = Math.max(2, u * 0.1); lctx.strokeStyle = rimColor(); lctx.stroke();
      }
      lctx.restore();
    }
    dirty = false;
  }

  // Pim's spot: he stands at (PX, py()), on a ledge in the lower left corner; his smoker stands beside him on it
  const pimY = () => H - PR - PIM * 0.4;
  /** Where the bees come from, CSS px: the smoker's spout, or outside the edge where Pim is. */
  const spout = () => (sign ? [mx(-14), signBox().top - 60] : [mx(PX + PR * 2.05), pimY() - PR * 0.55]);
  const PEEK_MS = 320, PEEK_R = 40;
  /** How far he looks in now, 0 to 1. */
  const peeked = (now) => { const k = peek.t0 < 0 ? 1 : Math.min(1, (now - peek.t0) / PEEK_MS), e = 1 - (1 - k) ** 3; return peek.from + (peek.to - peek.from) * e; };
  function lookIn(on) {
    const to = on ? 1 : 0, now = performance.now();
    if (peek.to === to) return;
    peek.from = peeked(now); peek.to = to; peek.t0 = reducedMotion ? -1 : now;
  }
  /** The ledge: a wooden step in the corner, Pim's ground. */
  function drawLedge(now) {
    // at a holiday the ledge is longer: its props stand past the smoker
    const top = pimY() + PR * 0.9, w = PX + PR * (deco ? 3.7 : 2.75);
    const wood = ctx.createLinearGradient(0, top, 0, H);
    wood.addColorStop(0, '#c48a47'); wood.addColorStop(0.18, '#9a6430'); wood.addColorStop(1, '#6e431c');
    ctx.fillStyle = wood;
    ctx.beginPath(); ctx.moveTo(0, top); ctx.lineTo(w - 6, top); ctx.quadraticCurveTo(w, top, w, top + 6); ctx.lineTo(w, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(60, 30, 8, 0.55)'; ctx.lineWidth = 1;
    ctx.stroke();
    // the top board's edge and the grain of the planks below it
    ctx.fillStyle = 'rgba(255, 220, 160, 0.35)'; ctx.fillRect(0, top, w - 6, 2);
    ctx.strokeStyle = 'rgba(50, 25, 6, 0.35)';
    for (const f of [0.45, 0.75]) { const y = top + (H - top) * f; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(255, 230, 190, 0.12)';
    for (let k = 0; k < 4; k++) { const y = top + 6 + k * 3.5; ctx.beginPath(); ctx.moveTo(4 + k * 9, y); ctx.quadraticCurveTo(w * 0.5, y + 1.5, w - 10 - k * 6, y); ctx.stroke(); }
    drawLedgeDecor(ctx, deco, { top, w, H, r: PR, px: PX, sx: PX + PR * 2.05, now });
  }

  /** The smoker beside him; smoke curls from the spout. */
  function drawSmoker(now) {
    const r = PR, bx = PX + r * 2.05, base = pimY() + r * 0.9, h = r * 1.15, w = r * 0.72;
    drawSmokerCan(ctx, bx, base, r);
    smoke.forEach((p, i) => {
      const a = (now - p.t0) / 1800;
      if (a < 0 || a >= 1) return;
      const x = bx + w * 0.2 + p.dx * a * r * 1.6 + a * r * 0.6, y = base - h * 1.25 - a * r * 2.2;
      if (drawPuff(ctx, deco, x, y, r * (0.22 + 0.22 * a), a, Math.round(p.t0) + i)) return; // the holiday's puff
      ctx.fillStyle = `rgba(235, 235, 230, ${0.45 * (1 - a)})`;
      ctx.beginPath(); ctx.arc(x, y, r * (0.14 + 0.32 * a), 0, Math.PI * 2); ctx.fill();
    });
  }

  /**
   * Pim on his ledge: hat and veil (unless a holiday outfit is on), smoker beside him; he hops when a cap comes off,
   * starts with a shocked face and a "!" at a mistake, and bounces at a win.
   */
  function drawPim(now) {
    if (opts.silent) return;
    const into = sign ? peeked(now) : 1;
    if (into <= 0) return;
    const dpr = pixelRatio(), r = sign ? PEEK_R : PR, t = sign ? r / 0.33 : PIM, px = sign ? r * (2.4 * into - 1.7) : PX, py = sign ? signBox().top - r * 1.55 : pimY();
    ctx.save();
    // mirrored: everything of his drawn as on the left, then flipped over to the right
    if (mirror) ctx.setTransform(-dpr, 0, 0, dpr, W * dpr, 0); else ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    use(ctx);
    if (!sign) { drawLedge(now); drawSmoker(now); }
    const o = { lookX: 0.6, lookY: -0.1, bang: false };
    const flinch = pim.flinchT0 >= 0 ? now - pim.flinchT0 : -1;
    const shocked = flinch >= 0 && flinch < FACE_MS;
    // a mistake explained on the board (`tip.wrong`): the face stays as long as it shows, then eases off
    const held = !!tip?.wrong, calm = pim.calmT0 >= 0 ? now - pim.calmT0 : -1;
    if (shocked) { o.shock = held ? 1 : 1 - flinch / FACE_MS; o.sx = 1.05; o.sy = 0.92; o.tilt = -0.08; }
    else {
      const breathe = reducedMotion ? 0 : Math.sin(now / 480);
      o.sy = 1 + 0.03 * breathe; o.sx = 1 - 0.02 * breathe;
      if (held) o.shock = 1;
      else if (calm >= 0 && calm < CALM_MS) o.shock = 1 - calm / CALM_MS;
      else {
        if (!pim.blinkAt || now > pim.blinkAt) pim.blinkAt = now + 2400 + Math.random() * 3000;
        const b = pim.blinkAt - now;
        if (b < 130) o.blink = Math.sin(Math.PI * (1 - b / 130));
      }
    }
    let lift = 0;
    if (pim.mood === 'happy' && pim.moodT0 >= 0) {
      const w = now - pim.moodT0;
      if (w < WIN_MS) { lift = Math.abs(Math.sin((Math.PI * w) / 350)) * (1 - w / WIN_MS) * 0.3; o.happy = true; o.lookY = -0.3; }
      else o.happy = true;
    }
    const hop = pim.hopT0 >= 0 ? now - pim.hopT0 : -1;
    if (hop >= 0 && hop < HOP_MS) lift = Math.max(lift, Math.sin((Math.PI * hop) / HOP_MS) * 0.16);
    if (lift) o.lift = lift;
    drawPlayer(px, py, t, 1, o);
    const ry = r * (o.sy ?? 1), cy = py + r - ry - lift * t, top = cy - ry;
    if (!outfit()) drawHat(ctx, px, top, r); // (a holiday outfit has its own)
    // the "!": over the hat, longer than the shocked face, fading at its end
    if (flinch >= 0 && flinch < FLINCH_MS) {
      const k = Math.min(1, flinch / 150, (FLINCH_MS - flinch) / 300); // pops in, stays, fades
      ctx.save(); ctx.globalAlpha = Math.min(1, k);
      drawBang(px, cy - r * 0.45, r * (o.sx ?? 1), ry, t, k);
      ctx.restore();
    }
    ctx.restore();
  }

  /** The sign's measures: a piece of capped comb, taller than the plaque; the number, "Left" under it. */
  function signSize(n) {
    const h = sign ? sign.height : PR * 1.85, sans = 'system-ui, -apple-system, "Segoe UI", sans-serif';
    const numFont = `800 ${Math.round(h * 0.55)}px ${sans}`, labelFont = `700 ${Math.round(h * 0.24)}px ${sans}`;
    const wide = (font, text, guess) => { if (!ctx) return h * guess; ctx.font = font; return ctx.measureText(text).width; };
    const jar = h * 1.15, jw = jar * COMB_ASPECT, col = Math.max(wide(numFont, String(n), 0.7), wide(labelFont, t('honeySign'), 0.5)), w = h * 0.15 + jw + h * 0.12 + col + h * 0.3;
    const bottom = sign ? H - sign.bottom : pimY() - PR * 2.4; // room over Pim's hat
    // over Pim, but within the screen
    const mid = sign ? (mirror ? W - sign.x - w / 2 : sign.x + w / 2) : mirror ? Math.min(W - w / 2 - 8, mx(PX)) : Math.max(w / 2 + 8, PX);
    return { h, w, jw, jar, col, numFont, labelFont, left: mid - w / 2, bottom };
  }
  // (as wide as it was with the most honey, so that nothing beside it moves)
  const most = honeyLeft(board, { open: board.open });
  const signBox = () => { const s = signSize(most); return { left: s.left, top: s.bottom - s.h, right: s.left + s.w, bottom: s.bottom }; };

  /** The honey still capped, on a sign over Pim (the last clues of a level may count with it). */
  const honey = { left: -1, popT0: -1 }, hasSign = !opts.silent && !opts.editor && opts.sign !== false; // sign: false, a picture of the game
  function drawHoneySign(now) {
    if (!hasSign) return;
    const n = honeyLeft(board, play);
    if (honey.left >= 0 && n !== honey.left && !reducedMotion) honey.popT0 = now;
    honey.left = n;
    const text = String(n), label = t('honeySign'), { h, w, jw, jar, col, numFont, labelFont, left, bottom } = signSize(n);
    const cx0 = left + w / 2;
    const p = honey.popT0 >= 0 ? (now - honey.popT0) / POP_MS : 1, k = p < 1 ? 1 + 0.18 * Math.sin(Math.PI * p) : 1;
    if (p >= 1) honey.popT0 = -1;
    ctx.save();
    ctx.translate(cx0, bottom - h / 2); ctx.scale(k, k);
    const x0 = -w / 2, y0 = -h / 2, round = h * 0.36;
    // the plaque: dark wax with an amber rim, the tip's ring when the tip counts the honey
    // (asked about, it is lit as a line clue's tab is)
    const on = !hidden && (hints.has('t') || held === 't');
    ctx.fillStyle = on ? C.washEdge : C.signBg; ctx.strokeStyle = n ? '#f2b233' : C.signRim; ctx.lineWidth = Math.max(1.5, h * 0.06);
    ctx.beginPath(); ctx.roundRect(x0, y0, w, h, round); ctx.fill(); ctx.stroke();
    if (tip?.total && !hidden) {
      const q = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(now / 260);
      ctx.strokeStyle = rimColor(); ctx.lineWidth = Math.max(2.5, h * (0.07 + 0.04 * q)); ctx.shadowColor = rimColor(); ctx.shadowBlur = 6 + 10 * q;
      ctx.beginPath(); ctx.roundRect(x0 - 3, y0 - 3, w + 6, h + 6, round + 3); ctx.stroke(); ctx.shadowBlur = 0;
    }
    drawComb(ctx, x0 + h * 0.15 + jw / 2, -h * 0.06, jar, C, n > 0);
    // the number, and under it what it counts
    const mid = x0 + h * 0.15 + jw + h * 0.12 + col / 2;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = on ? C.tab : n ? C.signText : C.signRim; ctx.font = numFont;
    ctx.fillText(text, mid, -h * 0.1);
    ctx.fillStyle = on ? C.tab : C.signLabel; ctx.font = labelFont;
    ctx.fillText(label, mid, h * 0.27);
    ctx.restore();
  }

  const idle = () => {
    const now = performance.now();
    return !fx.length && !(pim.flinchT0 >= 0 && now - pim.flinchT0 < FLINCH_MS) && !(pim.calmT0 >= 0 && now - pim.calmT0 < CALM_MS) && !(pim.mood === 'happy' && now - pim.moodT0 < WIN_MS) &&
      !(pim.hopT0 >= 0 && now - pim.hopT0 < HOP_MS) && honey.popT0 < 0 && !(peek.t0 >= 0 && now - peek.t0 < PEEK_MS) && fade.t0 < 0 && !(tip && !hidden && !reducedMotion);
  };

  function draw() {
    const now = performance.now(), dpr = pixelRatio(), u = unit();
    if (dirty) drawLayer();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height); // no backdrop: the comb sits on the page
    if (fade.t0 >= 0) { // pausing or resuming: the new picture fades in over the old
      const k = Math.min(1, (now - fade.t0) / FADE_MS), e = k * k * (3 - 2 * k);
      ctx.globalAlpha = 1 - e; ctx.drawImage(fade.pic, 0, 0);
      ctx.globalAlpha = e; ctx.drawImage(layer, 0, 0);
      ctx.globalAlpha = 1;
      if (k >= 1) fade.t0 = -1;
    } else ctx.drawImage(layer, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fx = fx.filter((f) => now - f.t0 < (f.kind === 'open' ? OPEN_MS : f.kind === 'shake' ? SHAKE_MS : BEE_MS));
    for (const f of fx) {
      const cap = sprite('cap', f.c), o = outlineOf(f.c);
      const [sx, sy] = toScreen(cx(f.c), cy(f.c)), p = (now - f.t0) / (f.kind === 'open' ? OPEN_MS : f.kind === 'shake' ? SHAKE_MS : BEE_MS);
      if (f.kind === 'open' && !hidden) { // the cap lifts off: shrinks and fades over the opened cell
        const k = 1 - p;
        ctx.globalAlpha = k;
        put(ctx, cap, sx, sy - p * u * 0.4, 0.6 + 0.4 * k);
        ctx.globalAlpha = 1;
      } else if (f.kind === 'shake') { // a wrong guess: the cap shakes, with a red rim
        const dx = Math.sin(p * Math.PI * 7) * u * 0.12 * (1 - p);
        const r = reach(o.points) * u * 1.1;
        ctx.save(); shapePath(ctx, scaled(o, 1.02), sx, sy, u); ctx.clip(); ctx.clearRect(sx - r, sy - r, 2 * r, 2 * r); ctx.restore();
        put(ctx, cap, sx + dx, sy);
        shapePath(ctx, scaled(o, 0.95), sx + dx, sy, u); ctx.lineWidth = Math.max(2, u * 0.12); ctx.strokeStyle = C.miss; ctx.globalAlpha = 1 - p; ctx.stroke(); ctx.globalAlpha = 1;
      } else if (f.kind === 'bee' && !opts.silent) { // a bee from Pim's smoker to the opened cell
        const [hx, hy] = spout(), mx = (hx + sx) / 2, my = Math.min(hy, sy) - 60;
        const q = 1 - (1 - p) ** 2, x = (1 - q) ** 2 * hx + 2 * (1 - q) * q * mx + q * q * sx, y = (1 - q) ** 2 * hy + 2 * (1 - q) * q * my + q * q * sy;
        const bs = Math.max(6, Math.min(12, u * 0.35));
        // its trail (a holiday's sparkles, hearts or snowflakes): where it was a little before
        if (deco && deco !== 'halloween') for (let k = 1; k <= 3; k++) {
          const qk = Math.max(0, q - k * 0.07), tx = (1 - qk) ** 2 * hx + 2 * (1 - qk) * qk * mx + qk * qk * sx, ty = (1 - qk) ** 2 * hy + 2 * (1 - qk) * qk * my + qk * qk * sy;
          ctx.globalAlpha = 1 - k * 0.28; drawTrail(ctx, deco, tx, ty, bs, now, k); ctx.globalAlpha = 1;
        }
        if (deco === 'halloween') drawBat(ctx, x, y + Math.sin(now / 40) * 1.5, bs * 1.1, now);
        else drawBee(ctx, x, y + Math.sin(now / 40) * 1.5, bs, Math.atan2(sy - hy, sx - hx) * 0.3);
      }
    }
    // the tip's cell (or cells): a ring breathing in and out
    if (tip && !hidden) for (const c of tipCells()) {
      const [sx, sy] = toScreen(cx(c), cy(c)), k = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(now / 260);
      shapePath(ctx, scaled(outlineOf(c), 1.04 + 0.08 * k), sx, sy, u); ctx.lineWidth = Math.max(2.5, u * (0.1 + 0.06 * k)); ctx.strokeStyle = ringColor();
      ctx.shadowColor = ringColor(); ctx.shadowBlur = 6 + 10 * k; ctx.stroke(); ctx.shadowBlur = 0;
    }
    // the keyboard's cap: a white ring along its own edge, dark below so that it shows on wax and on a light page
    if (ring !== null && !hidden) {
      const [sx, sy] = toScreen(cx(ring), cy(ring)), w = Math.max(3, u * 0.1);
      ctx.lineJoin = 'round';
      shapePath(ctx, scaled(cutOutlineOf(ring), 0.97), sx, sy, u);
      ctx.lineWidth = w * 1.9; ctx.strokeStyle = 'rgba(20, 12, 4, 0.75)'; ctx.stroke();
      ctx.lineWidth = w; ctx.strokeStyle = '#fff'; ctx.shadowColor = 'rgba(255, 255, 255, 0.7)'; ctx.shadowBlur = 7; ctx.stroke(); ctx.shadowBlur = 0;
    }
    // the mouse's cell; in the editor what a press would change: a cell, a gap to draw on, a line clue's spot
    if (pointer && opts.editor) {
      const h = positionOrSlot(pointer[0], pointer[1]), c = h?.kind === 'pos' ? board.idx[h.y * board.w + h.x] : -1;
      ctx.lineWidth = Math.max(1.5, u * 0.07); ctx.strokeStyle = C.hover;
      if (h?.kind === 'slot') {
        const t = spotAt(slots[h.i]), [sx, sy] = toScreen(t.x, t.y);
        ctx.beginPath(); ctx.arc(sx, sy, u * 0.34, 0, Math.PI * 2); ctx.stroke();
      } else if (c >= 0) {
        const [sx, sy] = toScreen(cx(c), cy(c));
        shapePath(ctx, scaled(cutOutlineOf(c), 0.92), sx, sy, u); ctx.stroke();
      } else if (h && outline.some(([x, y]) => x === h.x && y === h.y)) {
        gapShape(ctx, h.x, h.y); ctx.stroke();
      }
    } else if (pointer && !hidden) {
      const h = hitAt(pointer[0], pointer[1]);
      if (h && (h.kind === 'cell' || h.kind === 'radius')) {
        const [sx, sy] = toScreen(cx(h.c), cy(h.c));
        shapePath(ctx, scaled(cutOutlineOf(h.c), 0.92), sx, sy, u); ctx.lineWidth = Math.max(1.5, u * 0.07); ctx.strokeStyle = C.hover; ctx.stroke();
      }
    }
    // smoke: a puff now and then while idle
    if (!reducedMotion && !opts.silent && now > pim.puffAt) { smoke.push({ t0: now, dx: Math.random() - 0.3 }); pim.puffAt = now + 2600 + Math.random() * 2400; }
    smoke = smoke.filter((p) => now - p.t0 < 1800);
    drawPim(now);
    drawHoneySign(now);
    // over Pim: what lies out of view must show wherever it is
    drawOffscreen();
    drawTipArrow(now);
  }

  /** Where the tip's arrow sits when its cell is out of view: at the edge towards it ({ x, y, ang }), else null. */
  function tipArrow() {
    if (!tip || hidden || opts.silent) return null;
    const u = unit(), [sx, sy] = toScreen(cx(tip.cell), cy(tip.cell)), m = u * 0.6;
    if (sx >= Math.max(m, IL) && sx <= W - Math.max(m, IR) && sy >= Math.max(m, IT) && sy <= H - Math.max(m, IB)) return null;
    const pad = 26, x = Math.min(W - IR - pad, Math.max(IL + pad, sx)), y = Math.min(H - IB - pad, Math.max(IT + pad, sy));
    return { x, y, ang: Math.atan2(sy - y, sx - x) };
  }
  /** The tip's cell out of view: a blue badge at the edge with an arrow to it (a tap on it brings the cell in). */
  function drawTipArrow(now) {
    const a = tipArrow();
    if (!a) return;
    const k = reducedMotion ? 0 : 0.5 + 0.5 * Math.sin(now / 260), r = 15 + 2 * k;
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.shadowColor = ringColor(); ctx.shadowBlur = 6 + 8 * k; ctx.fillStyle = ringColor(); ctx.fill(); ctx.shadowBlur = 0;
    ctx.lineWidth = 2; ctx.strokeStyle = C.edgeShade; ctx.stroke();
    ctx.rotate(a.ang);
    ctx.beginPath(); ctx.moveTo(-7, -6); ctx.lineTo(6, 0); ctx.lineTo(-7, 6); ctx.lineTo(-3, 0); ctx.closePath();
    ctx.fillStyle = C.edgeShade; ctx.fill();
    ctx.restore();
  }

  /**
   * Where cells or line clues lie out of view (zoomed or panned): at that edge, a bar along the stretch they are in and an
   * arrow at its middle pointing out. A clue counts to the board's end, so the cells it counts must be findable.
   */
  function drawOffscreen() {
    if (opts.silent) return;
    const u = unit(), out = u * 0.5; // hidden: its middle at least half a cell past the edge
    const ranges = { left: [Infinity, -Infinity], right: [Infinity, -Infinity], top: [Infinity, -Infinity], bottom: [Infinity, -Infinity] };
    const add = (x, y) => {
      const ax = Math.min(W, Math.max(0, x)), ay = Math.min(H, Math.max(0, y));
      if (x < -out) { ranges.left[0] = Math.min(ranges.left[0], ay); ranges.left[1] = Math.max(ranges.left[1], ay); }
      if (x > W + out) { ranges.right[0] = Math.min(ranges.right[0], ay); ranges.right[1] = Math.max(ranges.right[1], ay); }
      if (y < -out) { ranges.top[0] = Math.min(ranges.top[0], ax); ranges.top[1] = Math.max(ranges.top[1], ax); }
      if (y > H + out) { ranges.bottom[0] = Math.min(ranges.bottom[0], ax); ranges.bottom[1] = Math.max(ranges.bottom[1], ax); }
    };
    for (let c = 0; c < board.n; c++) { const [sx, sy] = toScreen(cx(c), cy(c)); add(sx, sy); }
    for (const line of board.lines) { const t = tabAt(line), [sx, sy] = toScreen(t.x, t.y); add(sx, sy); }
    const thick = 4, a = 5, pad = 3, badge = 12;
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const [side, [lo, hi]] of Object.entries(ranges)) {
      if (lo > hi) continue;
      const vertical = side === 'left' || side === 'right', len = vertical ? H : W;
      const from = Math.max(pad + badge, lo - u * 0.6), to = Math.min(len - pad - badge, hi + u * 0.6), mid = (from + to) / 2;
      // the bar along the edge: dark under amber, so it shows over the comb and over the sky
      const at = (along, inset) => side === 'left' ? [inset, along] : side === 'right' ? [W - inset, along] : side === 'top' ? [along, inset] : [along, H - inset];
      ctx.beginPath(); ctx.moveTo(...at(from, thick / 2 + 1)); ctx.lineTo(...at(to, thick / 2 + 1));
      ctx.lineWidth = thick + 3; ctx.strokeStyle = C.edgeShade; ctx.stroke();
      ctx.lineWidth = thick; ctx.strokeStyle = C.edgeMark; ctx.stroke();
      // the badge at its middle: a dark disc with an arrow pointing out
      const [bx, by] = at(mid, badge + 2 + { left: IL, right: IR, top: IT, bottom: IB }[side]);
      ctx.beginPath(); ctx.arc(bx, by, badge, 0, Math.PI * 2);
      ctx.fillStyle = C.edgeShade; ctx.fill();
      ctx.lineWidth = 1.5; ctx.strokeStyle = C.edgeMark; ctx.stroke();
      const [dx, dy] = side === 'left' ? [-1, 0] : side === 'right' ? [1, 0] : side === 'top' ? [0, -1] : [0, 1];
      ctx.beginPath();
      ctx.moveTo(bx - dx * a * 0.4 - dy * a, by - dy * a * 0.4 - dx * a);
      ctx.lineTo(bx + dx * a * 0.6, by + dy * a * 0.6);
      ctx.lineTo(bx - dx * a * 0.4 + dy * a, by - dy * a * 0.4 + dx * a);
      ctx.lineWidth = 2.5; ctx.strokeStyle = C.edgeMark; ctx.stroke();
    }
    ctx.restore();
  }

  function loop() {
    if (!ctx || !lctx) return; // no canvas to draw on (tests): draw nothing
    if (idleTimer) { clearTimeout(idleTimer); idleTimer = 0; }
    if (!raf) raf = requestAnimationFrame(tick);
  }
  function tick() {
    raf = 0;
    const t = performance.now();
    if (t < due - 2) { raf = requestAnimationFrame(tick); return; }
    due = t - due > 1000 / MAX_FPS ? t + 1000 / MAX_FPS : due + 1000 / MAX_FPS;
    draw();
    boardFrame(t);
    if (!idle()) loop();
    else if (!reducedMotion && !idleTimer) idleTimer = setTimeout(() => { idleTimer = 0; loop(); }, Math.max(0, t + 1000 / IDLE_FPS - performance.now()));
  }

  /**
   * What is under (x, y) (CSS px in the canvas): { kind: 'cell', c } a cap, { kind: 'radius', c } an open honey cell
   * with a count, { kind: 'line', i }, { kind: 'open', c }, or null.
   * @returns {{ kind: 'cell' | 'radius' | 'open', c: number } | { kind: 'line' | 'patch', i: number } | { kind: 'tipArrow' | 'sign' } | null}
   */
  function hitAt(x, y) {
    const arrow = tipArrow();
    if (arrow && Math.hypot(x - arrow.x, y - arrow.y) < 24) return { kind: 'tipArrow' };
    if (hasSign) { const s = signBox(); if (x >= s.left - 4 && x <= s.right + 4 && y >= s.top - 6 && y <= s.bottom + 6) return { kind: 'sign' }; } // it lies over the comb
    const [bx, by] = toBoard(x, y);
    if (!hidden) { const p = patchAt(board, bx, by, 0.42); if (p >= 0) return { kind: 'patch', i: p }; }
    for (let i = 0; i < board.lines.length; i++) {
      const t = tabAt(board.lines[i]);
      if (Math.hypot(bx - t.x, by - t.y) < 0.55 * (t.w ?? 1)) return { kind: 'line', i };
    }
    const best = pickCell(board, bx, by);
    if (best < 0) return null;
    if (!play.open[best]) return { kind: 'cell', c: best };
    return board.honey[best] && board.mark[best] === RADIUS ? { kind: 'radius', c: best } : { kind: 'open', c: best };
  }

  /**
   * The editor: a line clue's spot (slots[i]) under (x, y), or a position of the frame, cell or gap; else null.
   * @returns {{ kind: 'slot', i: number } | { kind: 'pos', x: number, y: number } | null}
   */
  function positionOrSlot(x, y) {
    const [bx, by] = toBoard(x, y);
    let best = -1, bd = 0.6; // a gap's spot: a generous target, they lie a cell apart
    slots.forEach((s, i) => { const t = spotAt(s), d = Math.hypot(bx - t.x, by - t.y); if (d < bd) { bd = d; best = i; } });
    if (best >= 0) return { kind: 'slot', i: best };
    const p = positionAt(board.geo, bx, by);
    return p ? { kind: 'pos', x: p[0], y: p[1] } : null;
  }

  const offTheme = onThemeChange((th) => { C = PALETTE[th]; sprites.clear(); dirty = true; loop(); });
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null;
  ro?.observe(stage);
  resize();

  return {
    /** The play state to show (the caller's object; call again after changing it outside reveal/miss). */
    load(p) { play = p; dirty = true; loop(); },
    /** Draws the board at once, not with the next frame: for a picture of it (scene-pictures.ts). */
    drawNow() { if (ctx && lctx) draw(); },
    /** Cell c was opened right: the cap lifts off, a bee flies to it (honey). */
    reveal(c) {
      dirty = true;
      if (!reducedMotion) { fx.push({ kind: 'open', c, t0: performance.now() }); if (board.honey[c]) fx.push({ kind: 'bee', c, t0: performance.now() }); pim.hopT0 = performance.now(); }
      loop();
    },
    /** A wrong guess on c: the cap shakes, Pim flinches. */
    miss(c) {
      if (!reducedMotion) { fx.push({ kind: 'shake', c, t0: performance.now() }); pim.flinchT0 = performance.now(); }
      loop();
    },
    celebrate() { pim.mood = 'happy'; pim.moodT0 = reducedMotion ? -1 : performance.now(); loop(); },
    calm() { pim.mood = null; loop(); },
    hitAt, countedBy,
    /** Where cell c is drawn (CSS px in the canvas): for the help's pointer. @returns {[number, number]} */
    pointOf(c) { const p = toScreen(cx(c), cy(c)); return [p[0], p[1]]; },
    /** Where line clue i's tab is drawn (CSS px in the canvas). @returns {[number, number]} */
    tabPoint(i) { const t = tabAt(board.lines[i]), p = toScreen(t.x, t.y); return [p[0], p[1]]; },
    /** Where patch i's number is drawn (CSS px in the canvas). @returns {[number, number]} */
    badgePoint(i) { const b = badgeAt(board, board.patches[i]), p = toScreen(b.x, b.y); return [p[0], p[1]]; },
    /** Toggles a hint on (key 'c<cell>', 'r<cell>', 'l<line>', 'p<patch>' or 't', the honey sign); returns whether it is on now. */
    toggleHint(key) { const on = !hints.has(key); if (on) hints.add(key); else hints.delete(key); dirty = true; loop(); return on; },
    setHeld(key) { if (held === key) return; held = key; dirty = true; loop(); },
    clearHints() { hints.clear(); held = null; dirty = true; loop(); },
    /**
     * Shows a tip ({ cell, from }: the cell to work out, the clues it rests on) or, with null, none. With `wrong`: a
     * mistake explained, the cell and the clues the move went against, in red. The strategy guide's steps also give
     * `group` (cells washed in the clues' colour: what the step speaks of) and `arrows` ([from, to]: a cell or a line
     * clue 'l<i>' to a cell), and may ring no cell (`cells: []`).
     */
    setTip(t) {
      // (a mistake's explanation going: Pim's face eases off, unless another mistake follows at once)
      if (tip?.wrong && !t?.wrong) pim.calmT0 = reducedMotion ? -1 : performance.now();
      lookIn(!!t?.wrong);
      tip = t; dirty = true; loop();
    },
    /** Draws again: Pim's outfit has changed, or the holiday's looks are switched on or off. */
    dress() {
      const was = deco;
      dressUp();
      if (deco !== was) { sprites.clear(); if (zoom === 1) place(); else clampView(); } // (Pim's ledge is longer at a holiday)
      dirty = true; loop();
    },
    /** Left-handed (true): Pim in the lower right corner. */
    setMirror(m) { m = !!m; if (m === mirror) return; mirror = m; if (zoom === 1) place(); else clampView(); dirty = true; loop(); },
    /** Keeps this many CSS px along each edge clear of the board at rest; moved or enlarged it runs under what is there. */
    setInsets({ top, right, bottom, left }) {
      if (top === IT && right === IR && bottom === IB && left === IL) return;
      IT = top; IR = right; IB = bottom; IL = left; resize();
    },
    /** A phone: the honey sign alone, `x` px from the hand's edge, `bottom` px from the lower one; null: over Pim on his ledge. */
    setSign(s) {
      if (s?.x === sign?.x && s?.bottom === sign?.bottom && s?.height === sign?.height) return;
      sign = s; peek.t0 = -1; peek.from = peek.to = tip?.wrong ? 1 : 0; if (zoom === 1) place(); else clampView(); dirty = true; loop();
    },
    /** The sign's box, CSS px in the canvas, with the widest number this level shows. */
    signBox,
    /** Whether a cell or a line clue lies behind this box (CSS px in the canvas). */
    behind(b) {
      const u = unit(), at = (x, y, r) => { const [sx, sy] = toScreen(x, y); return sx + r > b.left && sx - r < b.right && sy + r > b.top && sy - r < b.bottom; };
      for (let c = 0; c < board.n; c++) if (at(cx(c), cy(c), u * 0.95)) return true;
      return board.lines.some((l) => { const p = tabAt(l); return at(p.x, p.y, u * 0.5); });
    },
    /** The boxes of the caps still closed, CSS px in the canvas. */
    capBoxes() {
      const r = unit() * 0.9;
      return board.pos.flatMap((_, c) => { if (play.open[c]) return []; const [x, y] = toScreen(cx(c), cy(c)); return [{ left: x - r, top: y - r, right: x + r, bottom: y + r }]; });
    },
    /** The boxes of the tip's cells and of the clues it names, CSS px in the canvas. */
    tipBoxes() {
      const u = unit(), clues = tip?.from ?? [];
      const at = [
        ...[...tipCells(), ...clues.filter((h) => h[0] === 'c' || h[0] === 'r').map((h) => +h.slice(1))].map((c) => [cx(c), cy(c), 1]),
        ...clues.filter((h) => h[0] === 'l' && board.lines[+h.slice(1)]).map((h) => { const t = tabAt(board.lines[+h.slice(1)]); return [t.x, t.y, 0.6]; }),
      ];
      return at.map(([wx, wy, k]) => { const [x, y] = toScreen(wx, wy), r = u * k; return { left: x - r, top: y - r, right: x + r, bottom: y + r }; });
    },
    /** The editor: the gaps to outline ([x, y] positions). */
    setOutline(list) { outline = list || []; dirty = true; loop(); },
    /** The editor: zooms and moves the view onto these positions ([x, y]), now or once the canvas has its size; `below`: CSS px kept free over them for a moment (a card). */
    frameView(list, below = 0) {
      if (!list.length) return;
      let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
      for (const [x, y] of list) { a = Math.min(a, posX(x, y) - 1); b = Math.min(b, posY(x, y) - 1); c = Math.max(c, posX(x, y) + 1); d = Math.max(d, posY(x, y) + 1); }
      focusOn = { box: [a, b - 0.6, c, d], below }; // room above for line clues
      if (W > 1) { applyFocus(); dirty = true; loop(); }
    },
    /** The editor: another board of the same frame (w × h) to show. */
    setBoard(b) { board = b; order = null; centres = null; outlines = null; dirty = true; loop(); },
    /** The editor: the spots a line clue may go ({ x, y, dir }; none: not shown). */
    setSlots(s) { slots = s || []; dirty = true; loop(); },
    /**
     * The editor: what is under (x, y) (CSS px in the canvas): { kind: 'slot', i } (slots[i], a line clue's spot) or
     * { kind: 'pos', x, y } (a position of the frame, cell or gap), or null.
     * @returns {{ kind: 'slot', i: number } | { kind: 'pos', x: number, y: number } | null}
     */
    pick: positionOrSlot,
    /** Pans the tip's cell to the middle of the view. */
    focusTip() {
      if (!tip) return;
      const [sx, sy] = toScreen(cx(tip.cell), cy(tip.cell));
      ox += IL + (W - IL - IR) / 2 - sx; oy += IT + (H - IT - IB) / 2 - sy; clampView(); dirty = true; loop();
    },
    /** Paused (h) or not: the board fades to its bare shape and back (at once with `instant` or reduced motion). */
    setHidden(h, instant = false) {
      if (hidden !== h) {
        if (!instant && !reducedMotion) {
          // keep the picture as it is now to fade out from
          if (dirty) drawLayer();
          fade.pic.width = layer.width; fade.pic.height = layer.height;
          fade.pic.getContext('2d').drawImage(layer, 0, 0);
          fade.t0 = performance.now();
        }
        hidden = h; dirty = true;
      }
      loop();
    },
    /** The cap chosen with the keyboard (null: none); a zoomed board moves until it is in view. */
    setRing(c) {
      ring = c;
      if (c !== null && zoom > 1) {
        const [sx, sy] = toScreen(cx(c), cy(c)), r = unit() * 1.3, into = (v, from, to) => (v < from ? from - v : v > to ? to - v : 0);
        const mx = into(sx, IL + r, W - IR - r), my = into(sy, IT + r, H - IB - r);
        if (mx || my) { ox += mx; oy += my; clampView(); dirty = true; }
        // out from under the honey sign and Pim: to the side, or else up, as far as the board goes
        if (hasSign) {
          const b = signBox(), left = b.left < W / 2;
          const hid = () => { const [x, y] = toScreen(cx(c), cy(c)); return y + r > b.top && (left ? x - r < b.right : x + r > b.left); };
          for (const up of [false, true]) if (hid()) {
            const [x, y] = toScreen(cx(c), cy(c));
            if (up) oy -= y + r - b.top; else ox += left ? b.right - (x - r) : b.left - (x + r);
            clampView(); dirty = true;
          }
        }
      }
      loop();
    },
    setPointer(x, y) { pointer = x == null ? null : [x, y]; loop(); },
    pan(dx, dy) { ox += dx; oy += dy; clampView(); dirty = true; loop(); },
    zoomAt(x, y, f) {
      const z = Math.min(maxZoom(), Math.max(1, zoom * f));
      if (z === zoom) return;
      const [bx, by] = toBoard(x, y);
      zoom = z;
      ox = x - (bx - x0) * unit(); oy = y - (by - y0) * unit();
      sprites.clear();
      clampView();
      dirty = true;
      loop();
    },
    zoomed: () => zoom > 1.001,
    resize,
    destroy() {
      cancelAnimationFrame(raf); clearTimeout(idleTimer);
      ro?.disconnect(); offTheme();
    },
  };
}
