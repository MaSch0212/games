// Hive's board on a canvas: flat-topped hexagons in columns (odd columns half a cell down), wax caps, amber honey,
// dark comb with its counts, line clues on tabs outside the comb, hint overlays, and Pim at the lower corner in a
// beekeeper's veil with a smoker. The board is fit to the stage; the wheel or two fingers zoom, a drag pans.
//
// Performance (as Bubbles' renderer): the cells are drawn from pictures cached per kind and size, the static board is
// kept in a layer redrawn only when something on it changes, frames run at up to MAX_FPS while something moves and at
// IDLE_FPS otherwise (Pim breathes), and every frame tells shared/frames.js (the holiday background draws with it).
import { christmasDays, holiday, now as today } from '../../shared/holiday';
import { onThemeChange, theme } from '../../shared/theme';
import { boardFrame } from '../../shared/frames';
import { drawPlayer, setDeco, use } from '../../sokoban/game/paint.js';
import { wardrobe } from '../../sokoban/state/outfit';
import { APART, HIDDEN, RADIUS, TOGETHER, clueValue } from '../core/rules.js';

const IDLE_FPS = 24;
const MAX_FPS = 60;
export const reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const pixelRatio = () => Math.min(2, window.devicePixelRatio || 1);
const SQ3 = Math.sqrt(3);
const OPEN_MS = 280, SHAKE_MS = 420, BEE_MS = 650, FLINCH_MS = 450, WIN_MS = 1400;
/** Pim's tile, CSS pixels (it stands at the stage's lower left corner, over the board). */
const PIM = 64;
/** The largest a cell is drawn to fit (its radius, CSS pixels): small levels do not fill the screen with huge cells. */
const FIT_MAX = 40;
/** The most a cell grows when zoomed in, CSS pixels across. */
const MAX_CELL = 96;

/** Where a line clue sits: the edge it faces (its outward direction) and how its number turns to read along it. */
const EDGE = {
  s: { nx: 0, ny: -1, rot: 0 },
  se: { nx: -SQ3 / 2, ny: -0.5, rot: -Math.PI / 3 },
  sw: { nx: SQ3 / 2, ny: -0.5, rot: Math.PI / 3 },
};

const PALETTE = {
  dark: {
    bg: '#1d150c', bgDot: 'rgba(255, 214, 140, 0.04)',
    cap: ['#f6e2a6', '#e7c46f', '#b98d3a'], capEdge: '#7a5a22',
    honey: ['#ffcf5a', '#f0a21b', '#b5650a'], honeyEdge: '#6b3a06', drop: 'rgba(255, 248, 225, 0.85)',
    comb: ['#4d3624', '#3a2819'], combEdge: '#21160c', num: '#f8ead0', numDim: '#bfa98a',
    line: '#f8ead0', tab: '#3a2819', tabEdge: '#a9864f',
    veil: 'rgba(16, 9, 3, 0.6)', washEdge: 'rgba(255, 244, 200, 0.95)', hover: 'rgba(255, 255, 255, 0.75)', miss: '#ff5d4a',
  },
  light: {
    bg: '#f4e6c6', bgDot: 'rgba(120, 80, 20, 0.06)',
    cap: ['#fff3c9', '#f2d488', '#c99a45'], capEdge: '#9b7330',
    honey: ['#ffd56a', '#f3a51f', '#b9680c'], honeyEdge: '#7a4307', drop: 'rgba(255, 250, 232, 0.9)',
    comb: ['#6b4a2f', '#553a24'], combEdge: '#3a2716', num: '#fff3dc', numDim: '#d8c3a2',
    line: '#4a3220', tab: '#fff3dc', tabEdge: '#9b7330',
    veil: 'rgba(60, 40, 20, 0.45)', washEdge: 'rgba(130, 80, 10, 0.9)', hover: 'rgba(60, 35, 10, 0.7)', miss: '#d8392b',
  },
};

/** A hexagon's path (flat-topped) around (x, y) with radius r. */
function hexPath(g, x, y, r) {
  g.beginPath();
  for (let k = 0; k < 6; k++) {
    const a = (Math.PI / 3) * k;
    const px = x + r * Math.cos(a), py = y + r * Math.sin(a);
    if (k) g.lineTo(px, py); else g.moveTo(px, py);
  }
  g.closePath();
}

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
 * board: rules.js parse(). opts.silent: no Pim (the help cards' small boards). Returns the renderer's methods; the
 * caller owns the play state and passes it with load().
 */
export function createRenderer(canvas, stage, board, opts = {}) {
  const ctx = canvas.getContext('2d');
  const layer = document.createElement('canvas');
  const lctx = layer.getContext('2d');
  let C = PALETTE[theme()];
  const deco = holiday();
  setDeco(deco, wardrobe.worn(), deco === 'christmas' && christmasDays(today()));

  // board units: a cell's radius is 1
  const cx = (c) => 1.5 * board.pos[c][0];
  const cy = (c) => SQ3 * (board.pos[c][1] + 0.5 * (board.pos[c][0] & 1));
  const tabAt = (line) => {
    const e = EDGE[line.dir], d = SQ3 / 2 + 0.5;
    return { x: cx(line.cell) + e.nx * d, y: cy(line.cell) + e.ny * d, rot: e.rot };
  };
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const grow = (x, y, r) => { x0 = Math.min(x0, x - r); y0 = Math.min(y0, y - r); x1 = Math.max(x1, x + r); y1 = Math.max(y1, y + r); };
  for (let c = 0; c < board.n; c++) grow(cx(c), cy(c), 1);
  for (const l of board.lines) { const t = tabAt(l); grow(t.x, t.y, 0.55); }
  if (!board.n) grow(0, 0, 1);
  const BW = x1 - x0 + 0.4, BH = y1 - y0 + 0.4;
  x0 -= 0.2; y0 -= 0.2;

  // the view: fit (CSS px per unit), zoom (1 = fit), offset of the board's corner (CSS px)
  let W = 1, H = 1, fit = 20, zoom = 1, ox = 0, oy = 0;
  const unit = () => fit * zoom;
  const maxZoom = () => Math.max(1, MAX_CELL / 2 / fit);
  function clampView() {
    const u = unit(), bw = BW * u, bh = BH * u;
    // the board stays on screen: centred when it fits, else no further than its edges
    ox = bw <= W ? (W - bw) / 2 : Math.min(0, Math.max(W - bw, ox));
    oy = bh <= H ? (H - bh) / 2 : Math.min(0, Math.max(H - bh, oy));
  }
  const toScreen = (x, y) => [ox + (x - x0) * unit(), oy + (y - y0) * unit()];
  const toBoard = (sx, sy) => [(sx - ox) / unit() + x0, (sy - oy) / unit() + y0];

  let play = { open: Uint8Array.from(board.open), mistakes: 0 };
  let hidden = false; // paused: no clue shows
  const hints = new Set(); // 'r<cell>' or 'l<line>'
  let held = null;
  let pointer = null; // mouse position (CSS px), for the hover outline
  let dirty = true, raf = 0, idleTimer = 0, due = 0;
  let fx = []; // { kind: 'open' | 'shake' | 'bee', c, t0, honey? }
  let smoke = [];
  const pim = { mood: null, moodT0: -1, flinchT0: -1, puffAt: 0, blinkAt: 0 };
  const sprites = new Map();

  function resize() {
    // the layout size, not the box on screen: a help card sliding in is scaled for a moment, and its scene would keep that size
    W = Math.max(1, stage.clientWidth); H = Math.max(1, stage.clientHeight);
    const dpr = pixelRatio();
    for (const cv of [canvas, layer]) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;
    const before = unit();
    fit = Math.max(4, Math.min((W - 8) / BW, (H - 8) / BH, FIT_MAX));
    zoom = Math.min(zoom, maxZoom());
    if (before !== unit()) sprites.clear();
    clampView();
    dirty = true;
    loop();
  }

  /** A cell's picture at the current size: 'cap', 'honey' or 'comb'. */
  function sprite(kind) {
    const dpr = pixelRatio(), r = unit() * 0.97, px = Math.ceil(2 * r * dpr) + 4, key = `${kind}|${px}`;
    let pic = sprites.get(key);
    if (pic) return pic;
    pic = document.createElement('canvas');
    pic.width = pic.height = px;
    const g = pic.getContext('2d');
    const m = px / 2, rr = r * dpr;
    if (kind === 'cap') {
      const grad = g.createLinearGradient(m - rr, m - rr, m + rr * 0.6, m + rr);
      grad.addColorStop(0, C.cap[0]); grad.addColorStop(0.55, C.cap[1]); grad.addColorStop(1, C.cap[2]);
      hexPath(g, m, m, rr); g.fillStyle = grad; g.fill();
      g.lineWidth = Math.max(1, rr * 0.08); g.strokeStyle = C.capEdge; g.stroke();
      // the wax's sheen: a soft light at the upper left
      const sheen = g.createRadialGradient(m - rr * 0.35, m - rr * 0.4, 0, m - rr * 0.35, m - rr * 0.4, rr * 0.8);
      sheen.addColorStop(0, 'rgba(255, 255, 255, 0.55)'); sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
      hexPath(g, m, m, rr * 0.9); g.fillStyle = sheen; g.fill();
    } else if (kind === 'honey') {
      const grad = g.createRadialGradient(m - rr * 0.3, m - rr * 0.35, rr * 0.1, m, m, rr * 1.05);
      grad.addColorStop(0, C.honey[0]); grad.addColorStop(0.5, C.honey[1]); grad.addColorStop(1, C.honey[2]);
      hexPath(g, m, m, rr); g.fillStyle = grad; g.fill();
      g.lineWidth = Math.max(1, rr * 0.08); g.strokeStyle = C.honeyEdge; g.stroke();
      g.fillStyle = 'rgba(255, 255, 255, 0.35)';
      g.beginPath(); g.ellipse(m - rr * 0.32, m - rr * 0.42, rr * 0.32, rr * 0.12, -0.5, 0, Math.PI * 2); g.fill();
    } else {
      const grad = g.createLinearGradient(m, m - rr, m, m + rr);
      grad.addColorStop(0, C.comb[0]); grad.addColorStop(1, C.comb[1]);
      hexPath(g, m, m, rr); g.fillStyle = grad; g.fill();
      g.lineWidth = Math.max(1, rr * 0.1); g.strokeStyle = C.combEdge; g.stroke();
      hexPath(g, m, m, rr * 0.82); g.lineWidth = Math.max(1, rr * 0.04); g.strokeStyle = 'rgba(0, 0, 0, 0.25)'; g.stroke();
    }
    sprites.set(key, pic);
    return pic;
  }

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

  const hintCells = () => {
    const set = new Set();
    for (const h of [...hints, ...(held ? [held] : [])]) {
      if (h[0] === 'r') for (const c of board.radius[+h.slice(1)]) set.add(c);
      else for (const c of board.lines[+h.slice(1)].cells) set.add(c);
    }
    return set;
  };

  /** The static board: every cell as it is now, the clues, the hint overlays. */
  function drawLayer() {
    const dpr = pixelRatio(), u = unit();
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.clearRect(0, 0, layer.width, layer.height);
    lctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const pics = { cap: sprite('cap'), honey: sprite('honey'), comb: sprite('comb') };
    const fontN = u * 0.78, fontS = u * 0.6;
    const lit = hidden ? new Set() : hintCells();
    // the honey counts asked about: kept bright (not counted themselves, but what the spotlight is for)
    const sources = new Set(hidden ? [] : [...hints, ...(held ? [held] : [])].filter((h) => h[0] === 'r').map((h) => +h.slice(1)));
    for (let c = 0; c < board.n; c++) {
      const [sx, sy] = toScreen(cx(c), cy(c));
      if (sx < -u * 2 || sy < -u * 2 || sx > W + u * 2 || sy > H + u * 2) continue;
      const open = play.open[c] && !hidden;
      const pic = !open ? pics.cap : board.honey[c] ? pics.honey : pics.comb;
      lctx.drawImage(pic, sx - pic.width / dpr / 2, sy - pic.height / dpr / 2, pic.width / dpr, pic.height / dpr);
      if (!open) continue;
      if (board.honey[c]) {
        if (board.mark[c] === RADIUS) label(lctx, String(clueValue(board, { kind: 'cell', cell: c })), sx, sy, fontN, '#3b2003');
        else drop(lctx, sx, sy, u * 0.32);
      } else {
        const text = cellText(board, c);
        label(lctx, text, sx, sy, text.length > 2 ? fontS : fontN, board.mark[c] === HIDDEN ? C.numDim : C.num);
      }
    }
    // hint overlays: a spotlight, every cell the clue does not count dimmed, the counted ones outlined
    if (lit.size) {
      for (let c = 0; c < board.n; c++) {
        const [sx, sy] = toScreen(cx(c), cy(c));
        if (sx < -u * 2 || sy < -u * 2 || sx > W + u * 2 || sy > H + u * 2) continue;
        hexPath(lctx, sx, sy, u * 0.98);
        if (lit.has(c)) { lctx.lineWidth = Math.max(1.5, u * 0.09); lctx.strokeStyle = C.washEdge; lctx.stroke(); }
        else if (!sources.has(c)) { lctx.fillStyle = C.veil; lctx.fill(); }
      }
    }
    // line clues: a tab just outside the cell's top edge, its number turned to read along it
    board.lines.forEach((line, i) => {
      const t = tabAt(line), [sx, sy] = toScreen(t.x, t.y);
      const on = !hidden && (hints.has('l' + i) || held === 'l' + i);
      lctx.save();
      lctx.translate(sx, sy); lctx.rotate(t.rot);
      lctx.beginPath(); lctx.roundRect(-u * 0.5, -u * 0.36, u, u * 0.72, u * 0.2);
      lctx.fillStyle = on ? C.washEdge : C.tab; lctx.fill();
      lctx.lineWidth = Math.max(1, u * 0.06); lctx.strokeStyle = C.tabEdge; lctx.stroke();
      // a small pointer into the line
      lctx.beginPath(); lctx.moveTo(-u * 0.16, u * 0.36); lctx.lineTo(0, u * 0.55); lctx.lineTo(u * 0.16, u * 0.36); lctx.closePath();
      lctx.fillStyle = C.tabEdge; lctx.fill();
      lctx.restore();
      if (!hidden) {
        const text = lineText(board, line);
        label(lctx, text, sx, sy, text.length > 2 ? u * 0.5 : u * 0.62, on ? C.tab : C.line, t.rot);
      }
    });
    dirty = false;
  }

  /** Pim at the lower left: beekeeper's veil, smoker in hand; flinches at a mistake, bounces at a win. */
  function drawPim(now) {
    if (opts.silent) return;
    const dpr = pixelRatio();
    const t = PIM, r = t * 0.33, px = 10 + t * 0.4, py = H - r - 6;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    use(ctx);
    const o = { lookX: 0.6, lookY: -0.1 };
    const flinch = pim.flinchT0 >= 0 ? now - pim.flinchT0 : -1;
    if (flinch >= 0 && flinch < FLINCH_MS) { o.shock = 1 - flinch / FLINCH_MS; o.sx = 1.05; o.sy = 0.92; o.tilt = -0.08; }
    else {
      const breathe = reducedMotion ? 0 : Math.sin(now / 480);
      o.sy = 1 + 0.03 * breathe; o.sx = 1 - 0.02 * breathe;
      if (!pim.blinkAt || now > pim.blinkAt) pim.blinkAt = now + 2400 + Math.random() * 3000;
      const b = pim.blinkAt - now;
      if (b < 130) o.blink = Math.sin(Math.PI * (1 - b / 130));
    }
    let lift = 0;
    if (pim.mood === 'happy' && pim.moodT0 >= 0) {
      const w = now - pim.moodT0;
      if (w < WIN_MS) { lift = Math.abs(Math.sin((Math.PI * w) / 350)) * (1 - w / WIN_MS); o.lift = 0.3 * lift; o.happy = true; o.lookY = -0.3; }
      else o.happy = true;
    }
    drawPlayer(px, py, t, 1, o);
    // the veil: a straw hat and a mesh hanging from its brim
    const top = py - r - lift * 0.3 * t;
    ctx.fillStyle = 'rgba(240, 240, 235, 0.32)';
    ctx.beginPath();
    ctx.moveTo(px - r * 1.15, top + r * 0.18);
    ctx.lineTo(px + r * 1.15, top + r * 0.18);
    ctx.lineTo(px + r * 1.05, top + r * 1.25);
    ctx.quadraticCurveTo(px, top + r * 1.45, px - r * 1.05, top + r * 1.25);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(60, 60, 60, 0.22)'; ctx.lineWidth = 0.8;
    for (let k = -4; k <= 4; k++) { ctx.beginPath(); ctx.moveTo(px + k * r * 0.25, top + r * 0.2); ctx.lineTo(px + k * r * 0.23, top + r * 1.3); ctx.stroke(); }
    ctx.fillStyle = '#e9cf8a';
    ctx.beginPath(); ctx.ellipse(px, top + r * 0.16, r * 1.3, r * 0.22, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d7b866';
    ctx.beginPath(); ctx.ellipse(px, top - r * 0.08, r * 0.62, r * 0.36, 0, Math.PI, 0); ctx.fill();
    ctx.fillRect(px - r * 0.62, top - r * 0.08, r * 1.24, r * 0.22);
    // the smoker: a tin can with a spout, held at its right
    const sx = px + r * 1.25, sy = py + r * 0.35;
    ctx.fillStyle = '#a9b1bd'; ctx.strokeStyle = '#59616d'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(sx - r * 0.28, sy - r * 0.45, r * 0.56, r * 0.8, r * 0.1); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx - r * 0.2, sy - r * 0.45); ctx.lineTo(sx, sy - r * 0.75); ctx.lineTo(sx + r * 0.2, sy - r * 0.45); ctx.closePath(); ctx.fill(); ctx.stroke();
    for (const p of smoke) {
      const a = (now - p.t0) / 1800;
      if (a < 0 || a >= 1) continue;
      ctx.fillStyle = `rgba(235, 235, 230, ${0.4 * (1 - a)})`;
      ctx.beginPath(); ctx.arc(sx + p.dx * a * r * 2, sy - r * 0.8 - a * r * 2.2, r * (0.15 + 0.35 * a), 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  /** Where Pim's smoker is, CSS px (bees start there). */
  const pimHand = () => [10 + PIM * 0.4 + PIM * 0.33 * 1.25, H - PIM * 0.33 - 6 - PIM * 0.1];

  function drawBee(g, x, y, s, a) {
    g.save();
    g.translate(x, y); g.rotate(a);
    g.fillStyle = 'rgba(255, 255, 255, 0.75)';
    g.beginPath(); g.ellipse(-s * 0.1, -s * 0.55, s * 0.35, s * 0.2, -0.4, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(s * 0.15, -s * 0.55, s * 0.35, s * 0.2, 0.4, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#f6c22e';
    g.beginPath(); g.ellipse(0, 0, s * 0.6, s * 0.4, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#2a1d0e';
    for (const k of [-0.2, 0.15]) g.fillRect(s * k, -s * 0.38, s * 0.14, s * 0.76);
    g.restore();
  }

  const idle = () => !fx.length && !(pim.flinchT0 >= 0 && performance.now() - pim.flinchT0 < FLINCH_MS) && !(pim.mood === 'happy' && performance.now() - pim.moodT0 < WIN_MS);

  function draw() {
    const now = performance.now(), dpr = pixelRatio(), u = unit();
    if (dirty) drawLayer();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(layer, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fx = fx.filter((f) => now - f.t0 < (f.kind === 'open' ? OPEN_MS : f.kind === 'shake' ? SHAKE_MS : BEE_MS));
    const cap = sprite('cap');
    for (const f of fx) {
      const [sx, sy] = toScreen(cx(f.c), cy(f.c)), p = (now - f.t0) / (f.kind === 'open' ? OPEN_MS : f.kind === 'shake' ? SHAKE_MS : BEE_MS);
      if (f.kind === 'open' && !hidden) { // the cap lifts off: shrinks and fades over the opened cell
        const k = 1 - p;
        ctx.globalAlpha = k;
        const w = (cap.width / dpr) * (0.6 + 0.4 * k);
        ctx.drawImage(cap, sx - w / 2, sy - w / 2 - p * u * 0.4, w, w);
        ctx.globalAlpha = 1;
      } else if (f.kind === 'shake') { // a wrong guess: the cap shakes, with a red rim
        const dx = Math.sin(p * Math.PI * 7) * u * 0.12 * (1 - p);
        hexPath(ctx, sx, sy, u * 1.02); ctx.fillStyle = C.bg; ctx.fill();
        ctx.drawImage(cap, sx + dx - cap.width / dpr / 2, sy - cap.height / dpr / 2, cap.width / dpr, cap.height / dpr);
        hexPath(ctx, sx + dx, sy, u * 0.95); ctx.lineWidth = Math.max(2, u * 0.12); ctx.strokeStyle = C.miss; ctx.globalAlpha = 1 - p; ctx.stroke(); ctx.globalAlpha = 1;
      } else if (f.kind === 'bee' && !opts.silent) { // a bee from Pim's smoker to the opened cell
        const [hx, hy] = pimHand(), mx = (hx + sx) / 2, my = Math.min(hy, sy) - 60;
        const q = 1 - (1 - p) ** 2, x = (1 - q) ** 2 * hx + 2 * (1 - q) * q * mx + q * q * sx, y = (1 - q) ** 2 * hy + 2 * (1 - q) * q * my + q * q * sy;
        drawBee(ctx, x, y + Math.sin(now / 40) * 1.5, Math.max(6, Math.min(12, u * 0.35)), Math.atan2(sy - hy, sx - hx) * 0.3);
      }
    }
    // the mouse's cell
    if (pointer && !hidden) {
      const h = hitAt(pointer[0], pointer[1]);
      if (h && (h.kind === 'cell' || h.kind === 'radius')) {
        const [sx, sy] = toScreen(cx(h.c), cy(h.c));
        hexPath(ctx, sx, sy, u * 0.92); ctx.lineWidth = Math.max(1.5, u * 0.07); ctx.strokeStyle = C.hover; ctx.stroke();
      }
    }
    // smoke: a puff now and then while idle
    if (!reducedMotion && !opts.silent && now > pim.puffAt) { smoke.push({ t0: now, dx: Math.random() - 0.3 }); pim.puffAt = now + 2600 + Math.random() * 2400; }
    smoke = smoke.filter((p) => now - p.t0 < 1800);
    drawPim(now);
  }

  function loop() {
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
   * @returns {{ kind: 'cell' | 'radius' | 'open', c: number } | { kind: 'line', i: number } | null}
   */
  function hitAt(x, y) {
    const [bx, by] = toBoard(x, y);
    for (let i = 0; i < board.lines.length; i++) {
      const t = tabAt(board.lines[i]);
      if (Math.hypot(bx - t.x, by - t.y) < 0.55) return { kind: 'line', i };
    }
    let best = -1, bd = 0.92;
    const gx = Math.round(bx / 1.5);
    for (let X = gx - 1; X <= gx + 1; X++) {
      if (X < 0 || X >= board.w) continue;
      const gy = Math.round(by / SQ3 - 0.5 * (X & 1));
      for (let Y = gy - 1; Y <= gy + 1; Y++) {
        if (Y < 0 || Y >= board.h) continue;
        const c = board.idx[Y * board.w + X];
        if (c < 0) continue;
        const d = Math.hypot(bx - cx(c), by - cy(c));
        if (d < bd) { bd = d; best = c; }
      }
    }
    if (best < 0) return null;
    if (!play.open[best]) return { kind: 'cell', c: best };
    return board.honey[best] && board.mark[best] === RADIUS ? { kind: 'radius', c: best } : { kind: 'open', c: best };
  }

  const offTheme = onThemeChange((th) => { C = PALETTE[th]; sprites.clear(); dirty = true; loop(); });
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null;
  ro?.observe(stage);
  resize();

  return {
    /** The play state to show (the caller's object; call again after changing it outside reveal/miss). */
    load(p) { play = p; dirty = true; loop(); },
    /** Cell c was opened right: the cap lifts off, a bee flies to it (honey). */
    reveal(c) {
      dirty = true;
      if (!reducedMotion) { fx.push({ kind: 'open', c, t0: performance.now() }); if (board.honey[c]) fx.push({ kind: 'bee', c, t0: performance.now() }); }
      loop();
    },
    /** A wrong guess on c: the cap shakes, Pim flinches. */
    miss(c) {
      if (!reducedMotion) { fx.push({ kind: 'shake', c, t0: performance.now() }); pim.flinchT0 = performance.now(); }
      loop();
    },
    celebrate() { pim.mood = 'happy'; pim.moodT0 = reducedMotion ? -1 : performance.now(); loop(); },
    calm() { pim.mood = null; loop(); },
    hitAt,
    /** Where cell c is drawn (CSS px in the canvas): for the help's pointer. @returns {[number, number]} */
    pointOf(c) { const p = toScreen(cx(c), cy(c)); return [p[0], p[1]]; },
    /** Where line clue i's tab is drawn (CSS px in the canvas). @returns {[number, number]} */
    tabPoint(i) { const t = tabAt(board.lines[i]), p = toScreen(t.x, t.y); return [p[0], p[1]]; },
    /** Toggles a hint on (key 'r<cell>' or 'l<line>'); returns whether it is on now. */
    toggleHint(key) { const on = !hints.has(key); if (on) hints.add(key); else hints.delete(key); dirty = true; loop(); return on; },
    setHeld(key) { if (held === key) return; held = key; dirty = true; loop(); },
    clearHints() { hints.clear(); held = null; dirty = true; loop(); },
    setHidden(h) { hidden = h; dirty = true; loop(); },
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
