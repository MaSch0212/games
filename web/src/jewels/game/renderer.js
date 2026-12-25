// Jewels: the board on a canvas. A tray of wells holds the jewels; Pim stands on the ledge below it. The engine has
// worked out a whole move (core/engine.js play); this only shows it, phase by phase, and jumps to the end when the next
// move comes first. It draws at full rate only while something moves, else it idles (Pim breathes).
// Units: a cell is 1 wide; the canvas is TW × TH of them.
import { sfx } from '../../shared/audio';
import { boardFrame } from '../../shared/frames';
import { christmasDays, holiday, now as today } from '../../shared/holiday';
import { leftHanded } from '../../shared/prefs';
import { onThemeChange, theme } from '../../shared/theme';
import { drawPlayer, setDeco, use } from '../../crates/game/paint.js';
import { wardrobe } from '../../crates/state/outfit';
import { AURORA, BEACON, EMBER, EMPTY, GAP, holdsOf, isLantern, kindOf, PRISM, withHolds } from '../core/cells.js';
import { TIME_JEWEL_MS } from '../core/arcade.js';
import { above, blockAt } from '../core/engine.js';
import { glint, ICE, paintCell, paintIce, TONES } from './jewel-art.js';

const IDLE_FPS = 24, MAX_FPS = 60;
export const reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
export const EDGE = 0.28, LEDGE = 1.35;
const SWAP_MS = 170, CLEAR_MS = 230, FIRE_MS = 330, OUT_MS = 260, REFUSE_MS = 260, RISE_MS = 240, DIG_MS = 420, AWAY_MS = 620, SHUFFLE_MS = 420, HOP_MS = 520, SHINE_MS = 620;
const R = 0.41; // a jewel's radius
const TRAYS = {
  dark: { frame: ['#4b5678', '#2b3249'], rim: '#6f7ca0', bed: '#141824', well: ['#232a3e', '#1c2233'], ledge: ['#5b6587', '#323955'] },
  light: { frame: ['#aab4cb', '#7c87a4'], rim: '#d6dcea', bed: '#c3cbdb', well: ['#eef1f7', '#e0e6f0'], ledge: ['#b3bcd2', '#77829f'] },
};
const out3 = (t) => 1 - (1 - t) ** 3;
const inOut = (t) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
/** A fall with a small bounce at its end. */
const drop = (t) => (t < 0.8 ? (t / 0.8) ** 2 : 1 - 0.07 * Math.sin(((t - 0.8) / 0.2) * Math.PI));

/** opts.silent: no sound (the help's scenes, the editor). opts.bare: the tray alone, without Pim's ledge. onSize: the board's size in px. */
export function createRenderer(canvas, stage, L, opts = {}) {
  const ctx = canvas.getContext('2d'), sound = opts.silent ? () => {} : (...a) => { if (!quiet) sfx(...a); };
  let quiet = false;
  const TW = L.cols + 2 * EDGE, TH = L.rows + 2 * EDGE + (opts.bare ? 0 : LEDGE);
  let C = TRAYS[theme()], scale = 40, raf = 0, idleTimer = 0, due = 0, dead = false;
  let cells = new Int16Array(L.cols * L.rows), frost = new Uint8Array(L.cols * L.rows);
  let playing = null; // { phases, at, t0, end, done }
  let times = 1; // what the points of the move being shown are multiplied with
  let floats = [], sparks = [], shine = { i: -1, t0: 0 }; // shine: the jewel that catches the light just now
  let selected = -1, cursor = -1, tip = null, tipT0 = 0;
  const pim = { mood: null, t0: -1, blinkAt: 0, look: null };
  const sprites = new Map();
  const colOf = (i) => i % L.cols, rowOf = (i) => Math.floor(i / L.cols);
  const mid = (i) => [EDGE + colOf(i) + 0.5, EDGE + rowOf(i) + 0.5];
  const dress = () => { const h = holiday(); if (!opts.bare) setDeco(h, wardrobe.worn(), h === 'christmas' && christmasDays(today())); };
  dress();

  function sprite(v) {
    const px = Math.ceil(1.12 * scale * Math.min(2, window.devicePixelRatio || 1)), key = `${v}|${px}`;
    let pic = sprites.get(key);
    if (!pic) {
      pic = document.createElement('canvas'); pic.width = pic.height = px;
      const g = pic.getContext('2d');
      if (g) { g.translate(px / 2, px / 2); g.scale((px / 1.12) * R, (px / 1.12) * R); paintCell(g, v); }
      sprites.set(key, pic);
    }
    return pic;
  }
  function jewel(v, x, y, size = 1, alpha = 1, spin = 0) {
    if (v <= 0 || size <= 0.02) return;
    ctx.globalAlpha = alpha;
    if (kindOf(v) === PRISM || spin) {
      ctx.save(); ctx.translate(x, y); ctx.scale(R * size, R * size); ctx.rotate(spin);
      paintCell(ctx, v, reducedMotion ? 0 : performance.now() / 1800); ctx.restore();
    } else ctx.drawImage(sprite(v), x - 0.56 * size, y - 0.56 * size, 1.12 * size, 1.12 * size);
    ctx.globalAlpha = 1;
  }

  function tray() {
    const h = L.rows + 2 * EDGE, g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, C.frame[0]); g.addColorStop(1, C.frame[1]);
    ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(0, 0, TW, h, 0.42); ctx.fill();
    ctx.strokeStyle = C.rim; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.roundRect(0.05, 0.05, TW - 0.1, h - 0.1, 0.38); ctx.stroke();
    ctx.fillStyle = C.bed; ctx.beginPath(); ctx.roundRect(EDGE - 0.08, EDGE - 0.08, L.cols + 0.16, L.rows + 0.16, 0.26); ctx.fill();
    for (let i = 0; i < cells.length; i++) {
      if (L.start[i] === GAP) continue;
      const x = EDGE + colOf(i), y = EDGE + rowOf(i);
      ctx.fillStyle = C.well[(colOf(i) + rowOf(i)) % 2]; ctx.beginPath(); ctx.roundRect(x + 0.02, y + 0.02, 0.96, 0.96, 0.2); ctx.fill();
      if (frost[i]) paintIce(ctx, x, y, frost[i], ICE[theme()]);
      if (isLantern(cells[i]) && above(L, i) < 0) { ctx.strokeStyle = '#ff5a5f'; ctx.lineWidth = 0.09; ctx.beginPath(); ctx.roundRect(x + 0.06, y + 0.06, 0.88, 0.88, 0.18); ctx.stroke(); }
    }
  }
  function ledge(t) {
    const top = L.rows + 2 * EDGE, y = top + LEDGE - 0.26;
    const g = ctx.createLinearGradient(0, y, 0, y + 0.26); g.addColorStop(0, C.ledge[0]); g.addColorStop(1, C.ledge[1]);
    ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(0.1, y, TW - 0.2, 0.26, 0.12); ctx.fill();
    const size = 1.75, r = size * 0.33, x = leftHanded() ? 0.95 : TW - 0.95, dpr = canvas.width / (TW * scale);
    const o = { sx: 1, sy: 1, lift: 0, lookX: 0, lookY: -0.45, happy: pim.mood === 'happy', shock: pim.mood === 'shock' ? 1 : 0 };
    if (pim.look != null) { const [lx, ly] = mid(pim.look); o.lookX = Math.max(-1, Math.min(1, (lx - x) / 3)); o.lookY = Math.max(-0.8, -Math.abs(top - ly) / 5); }
    if (!reducedMotion) {
      const b = Math.sin(t / 420); o.sy += 0.035 * b; o.sx -= 0.025 * b;
      if (t > pim.blinkAt) pim.blinkAt = t + 2200 + Math.random() * 3000;
      if (pim.blinkAt - t < 130 && !o.shock) o.blink = Math.sin(Math.PI * (1 - (pim.blinkAt - t) / 130));
      const k = pim.t0 < 0 ? 1 : (t - pim.t0) / HOP_MS;
      if (o.happy && k < 1) { const u = Math.abs(Math.sin(k * Math.PI * 2)) * (1 - k * 0.5); o.lift = 0.16 * u; o.sy += 0.08 * u; o.sx -= 0.06 * u; o.bob = u; }
    }
    ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); use(ctx); drawPlayer(x * scale, (y - r + 0.03) * scale, size * scale, 1, o); ctx.restore();
  }

  /** The light of a special jewel that goes off, k from 0 to 1. */
  function blaze({ at, kind }, k) {
    const [x, y] = mid(at), a = 1 - k, left = EDGE, top = EDGE;
    ctx.save(); ctx.beginPath(); ctx.rect(EDGE, EDGE, L.cols, L.rows); ctx.clip();
    if (kind === EMBER || kind === PRISM) {
      const r = (kind === EMBER ? 1.6 : 3.4) * out3(k), g = ctx.createRadialGradient(x, y, r * 0.4, x, y, Math.max(0.01, r));
      g.addColorStop(0, 'rgba(255, 240, 190, 0)'); g.addColorStop(0.75, `rgba(255, 214, 120, ${0.7 * a})`); g.addColorStop(1, 'rgba(255, 170, 60, 0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, Math.max(0.01, r), 0, Math.PI * 2); ctx.fill();
    } else {
      const w = kind === BEACON ? 0.5 : 1.5, reach = out3(k) * 10, c = kind === AURORA ? '190, 255, 226' : '255, 246, 205';
      for (const [bx, by, bw, bh] of [[Math.max(left, x - reach), y - (w * a) / 2, reach * 2, w * a], [x - (w * a) / 2, Math.max(top, y - reach), w * a, reach * 2]]) {
        ctx.fillStyle = `rgba(${c}, ${0.75 * a})`; ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, Math.min(bw, bh) / 2); ctx.fill();
      }
    }
    ctx.restore();
  }

  // ---- a move as phases: what each shows (`draw`, k from 0 to 1) and leaves behind (`end`) ----
  /** Every cell but those in `skip`, at rest. */
  const rest = (skip) => { for (let i = 0; i < cells.length; i++) if (!skip.has(i)) jewel(cells[i], ...mid(i)); };
  const slide = (pairs, dur, ease, arc) => ({
    dur, draw(k) {
      const e = ease(k), skip = new Set(pairs.map(([a]) => a));
      rest(skip);
      for (const [a, b] of pairs) {
        const [x0, y0] = mid(a), [x1, y1] = mid(b);
        if (!arc) { jewel(cells[a], x0 + (x1 - x0) * e, y0 + (y1 - y0) * e); continue; }
        const turn = (e * Math.PI) / 2, dx = x0 - arc[0], dy = y0 - arc[1];
        jewel(cells[a], arc[0] + dx * Math.cos(turn) - dy * Math.sin(turn), arc[1] + dx * Math.sin(turn) + dy * Math.cos(turn));
      }
    },
    end() { const was = cells.slice(); for (const [a, b] of pairs) cells[b] = was[a]; },
  });
  function clearing(step) {
    const gone = new Set(step.cleared), made = new Map(step.made.map((m) => [m.at, m.cell])), hit = new Set(step.hit), found = new Set(step.found);
    return {
      clears: true, dur: step.fired.length ? FIRE_MS : CLEAR_MS,
      start() {
        if (step.cleared.length) sound('target', { rate: Math.min(2, 0.84 + step.chain * 0.12) });
        for (const f of step.fired.slice(0, 3)) sound('blast', { rate: f.kind === EMBER || f.kind === BEACON ? 0.9 : 1.3, gain: 0.8 });
        for (const m of step.made) sound('pickup', { rate: 0.9 + 0.12 * kindOf(m.cell), delay: 0.08 });
        if (step.hit.length) sound('click', { delay: 0.05 });
        if (step.thawed.length) sound('bounce', { rate: 1.7, gain: 0.7, delay: 0.05 });
        if (step.time) sound('star', { delay: 0.1 });
        if (step.caught.length) sound('bonus', { rate: 1.45, gain: 0.8, delay: 0.06 });
        if (step.found.length) { sound('star', { rate: 0.8, delay: 0.06 }); cheer(); }
        if (step.points) {
          const n = step.cleared.length || 1, [x, y] = step.cleared.reduce(([a, b], i) => { const [c, d] = mid(i); return [a + c / n, b + d / n]; }, [0, 0]);
          floats.push({ text: `+${step.points * times}`, points: step.points * times, x: x || TW / 2, y: y || TH / 2, t0: performance.now(), big: step.chain > 2 || step.fired.length > 0 || step.found.length > 0 });
          pim.look = step.cleared[0] ?? null;
        }
        if (step.time) floats.push({ text: `+${(step.time * TIME_JEWEL_MS) / 1000} s`, x: TW / 2, y: EDGE + 0.9, t0: performance.now(), big: true });
        if (step.chain >= 3 || step.fired.length) cheer();
        if (!reducedMotion) for (const i of step.cleared.slice(0, 24)) for (let k = 0; k < 4; k++) {
          const [x, y] = mid(i), a = Math.random() * Math.PI * 2, v = 1 + Math.random() * 2;
          sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, t0: performance.now(), dur: 380 + Math.random() * 200, color: TONES[cells[i] & 7]?.[0] ?? (found.has(i) ? '#ffcf4d' : '#cfd6e6') });
        }
      },
      draw(k) {
        rest(new Set([...gone, ...made.keys(), ...hit]));
        for (const i of gone) if (!made.has(i)) jewel(cells[i], ...mid(i), k < 0.3 ? 1 + k * 0.5 : 1.15 * (1 - (k - 0.3) / 0.7), 1 - Math.max(0, k - 0.5) * 2);
        for (const i of hit) { const [x, y] = mid(i); jewel(cells[i], x + Math.sin(k * Math.PI * 5) * 0.05 * (1 - k), y); }
        for (const [i, v] of made) jewel(v, ...mid(i), k < 0.6 ? 0.5 + k * 1.2 : 1.22 - (k - 0.6) * 0.55);
        for (const f of step.fired) blaze(f, k);
        for (const i of found) { const [x, y] = mid(i); jewel(withHolds(cells[i], 0), x, y - k * 0.7, 1 + k * 0.4, 1 - Math.max(0, k - 0.6) * 2.5); }
      },
      end() {
        for (const i of step.thawed) if (frost[i]) frost[i]--;
        for (const i of hit) cells[i] = withHolds(cells[i], holdsOf(cells[i]) - 1);
        for (const i of gone) cells[i] = EMPTY;
        for (const [i, v] of made) cells[i] = v;
      },
    };
  }
  const leaving = (step) => ({
    dur: OUT_MS, start() { sound('bonus', { rate: 1.2 }); cheer(); },
    draw(k) { rest(new Set(step.out)); for (const i of step.out) { const [x, y] = mid(i); jewel(cells[i], x, y + k * 0.8, 1, 1 - k); } },
    end() { for (const i of step.out) cells[i] = EMPTY; },
  });
  /** The lanterns rise past what lies above them, and those at the top drift away. */
  function rising(step) {
    const up = slide(step.rose, RISE_MS, inOut);
    let gone = [];
    const lit = new Map(step.lit.map((s) => [s.at, s.cell]));
    return {
      dur: step.away.length ? AWAY_MS : RISE_MS,
      start() { gone = step.away.map((i) => [i, cells[i]]); for (const [i] of gone) cells[i] = EMPTY; if (gone.length) sound('undo', { rate: 0.8 }); },
      draw(k) {
        up.draw(Math.min(1, k * (gone.length ? AWAY_MS / RISE_MS : 1)));
        for (const [i, v] of gone) { const [x, y] = mid(i); jewel(v, x + Math.sin(k * 5) * 0.12, y - k * 1.1, 1, 1 - k); }
        for (const [i, v] of lit) if (k > 0.5) jewel(v, ...mid(i), 1, k * 2 - 1);
      },
      end() { up.end(); for (const [i, v] of lit) cells[i] = v; },
    };
  }
  /** The board goes a row deeper: all of it moves up, the top row out of the board and new ground in from below. */
  const deeper = (step) => ({
    dur: DIG_MS,
    start() { sound('land', { rate: 0.6 }); },
    draw(k) {
      const up = inOut(k);
      ctx.save(); ctx.beginPath(); ctx.rect(0, EDGE - 0.04, TW, L.rows + 0.08); ctx.clip();
      for (let i = 0; i < cells.length; i++) { const [x, y] = mid(i); jewel(cells[i], x, y - up); }
      for (const s of step.dug) { const [x, y] = mid(s.at); jewel(s.cell, x, y + 1 - up); }
      ctx.restore();
    },
    end() { cells.copyWithin(0, L.cols); for (const s of step.dug) cells[s.at] = s.cell; },
  });
  function falling(step) {
    const far = Math.max(0, ...step.fell.map(([a, b]) => rowOf(b) - rowOf(a)), ...step.spawned.map((s) => rowOf(s.at) + s.above));
    return {
      dur: 130 + 75 * far,
      draw(k) {
        rest(new Set(step.fell.map(([a]) => a)));
        ctx.save(); ctx.beginPath(); ctx.rect(0, EDGE - 0.04, TW, L.rows + 0.08); ctx.clip();
        const at = (way) => drop(Math.min(1, k * Math.sqrt(far / Math.max(1, way))));
        for (const [a, b] of step.fell) { const [x, y0] = mid(a), [, y1] = mid(b); jewel(cells[a], x, y0 + (y1 - y0) * at(rowOf(b) - rowOf(a))); }
        for (const s of step.spawned) { const [x, y] = mid(s.at), way = rowOf(s.at) + s.above; jewel(s.cell, x, y - way * (1 - at(way))); }
        ctx.restore();
      },
      end() {
        const was = cells.slice();
        for (const [a] of step.fell) cells[a] = EMPTY;
        for (const [a, b] of step.fell) cells[b] = was[a];
        for (const s of step.spawned) cells[s.at] = s.cell;
        if (step.fell.length) sound('land', { gain: 0.5, rate: 1.2 });
      },
    };
  }
  function phasesOf(result, move) {
    const phases = [];
    if (move.kind === 'swap') phases.push({ ...slide([[move.a, move.b], [move.b, move.a]], SWAP_MS, inOut), start: () => sound('swap') });
    else { const b = blockAt(L, move.at), [x, y] = mid(move.at); phases.push({ ...slide(b.map((i, k) => [i, b[(k + 1) % 4]]), SWAP_MS + 50, inOut, [x + 0.5, y + 0.5]), start: () => sound('swap', { rate: 0.85 }) }); }
    for (const step of result.steps) {
      if (step.cleared.length || step.hit.length) phases.push(clearing(step));
      if (step.out.length) phases.push(leaving(step));
      if (step.fell.length || step.spawned.length) phases.push(falling(step));
      if (step.rose.length || step.away.length || step.lit.length) phases.push(rising(step));
      if (step.dug.length) phases.push(deeper(step));
    }
    if (result.shuffled) phases.push({ dur: SHUFFLE_MS, start: () => sound('restart'), draw(k) { for (let i = 0; i < cells.length; i++) jewel(k < 0.5 ? cells[i] : result.state.cells[i], ...mid(i), Math.abs(1 - 2 * k)); }, end() {} });
    return phases;
  }

  function next(t) {
    const p = playing;
    p.phases[p.at]?.end();
    p.at++; p.t0 = t;
    if (p.at < p.phases.length) p.phases[p.at].start?.(); else finish();
  }
  /** Ends what is being shown at once: the board stands as the move leaves it. */
  function finish() {
    const p = playing;
    if (!p) return;
    playing = null; pim.look = null;
    if (p.state) { cells = p.state.cells.slice(); frost = p.state.frost.slice(); }
    p.done();
  }
  /** Without motion a move is through at once: the sounds of its first clearing, and all its points as one number. */
  function atOnce(phases) {
    const before = floats, points = (list) => list.reduce((n, f) => n + (f.points ?? 0), 0);
    let clearings = 0;
    floats = [];
    for (const p of phases) { if (p.clears) clearings++; quiet = clearings > 1; p.start?.(); }
    quiet = false;
    const sum = points(floats), last = floats.findLast((f) => f.points);
    floats = [...before.filter((f) => !f.points), ...floats.filter((f) => !f.points), ...(last ? [{ ...last, points: sum, text: `+${sum}` }] : [])];
  }
  function start(phases, state) {
    finish();
    return new Promise((done) => {
      playing = { phases, at: 0, t0: performance.now(), state, done };
      if (reducedMotion || !phases.length) { atOnce(phases); finish(); wake(); return; }
      phases[0].start?.();
      loop();
    });
  }
  function cheer() { if (pim.mood === 'shock') return; pim.mood = 'happy'; pim.t0 = performance.now(); clearTimeout(pim.timer); pim.timer = setTimeout(() => { if (pim.mood === 'happy' && !pim.stays) { pim.mood = null; wake(); } }, 1100); }

  /** Now and then a jewel at rest catches the light. */
  function twinkle(t) {
    if (reducedMotion || opts.bare) return;
    if (t - shine.t0 > SHINE_MS * 2) shine = { i: Math.floor(Math.random() * cells.length), t0: t };
    const k = (t - shine.t0) / SHINE_MS;
    if (k > 1 || cells[shine.i] <= 0 || kindOf(cells[shine.i]) > AURORA) return;
    const [x, y] = mid(shine.i);
    glint(ctx, x - 0.14, y - 0.16, 0.34 * Math.sin(k * Math.PI), Math.sin(k * Math.PI));
  }
  function marks(t) {
    const ring = (i, w, h, color, width) => { const x = EDGE + colOf(i), y = EDGE + rowOf(i); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); ctx.roundRect(x + 0.04, y + 0.04, w - 0.08, h - 0.08, 0.2); ctx.stroke(); };
    const box = L.turn ? 2 : 1;
    if (cursor >= 0 && (!L.turn || blockAt(L, cursor))) { ring(cursor, box, box, 'rgba(12, 16, 30, 0.85)', 0.15); ring(cursor, box, box, '#ffffff', 0.07); }
    if (selected >= 0) { ring(selected, 1, 1, 'rgba(60, 30, 0, 0.6)', 0.14); ring(selected, 1, 1, '#ffc768', 0.08); }
    if (tip) {
      const p = reducedMotion ? 1 : 0.55 + 0.45 * Math.sin((t - tipT0) / 200);
      ctx.globalAlpha = p;
      for (const [color, width] of [['rgba(60, 30, 0, 0.6)', 0.17], ['#ffe07a', 0.1]]) {
        if (tip.kind === 'turn') ring(tip.at, 2, 2, color, width); else for (const i of [tip.a, tip.b]) ring(i, 1, 1, color, width);
      }
      ctx.globalAlpha = 1;
    }
  }
  function extras(t) {
    sparks = sparks.filter((s) => t - s.t0 < s.dur);
    for (const s of sparks) { const e = (t - s.t0) / 1000, k = (t - s.t0) / s.dur; ctx.globalAlpha = 1 - k; ctx.fillStyle = s.color; ctx.beginPath(); ctx.arc(s.x + s.vx * e, s.y + s.vy * e + 4 * e * e, 0.07 * (1 - k * 0.5), 0, Math.PI * 2); ctx.fill(); }
    floats = floats.filter((f) => t - f.t0 < 900);
    for (const f of floats) {
      const k = (t - f.t0) / 900, s = (f.big ? 0.62 : 0.46) / 40;
      ctx.save(); ctx.globalAlpha = k < 0.7 ? 1 : (1 - k) / 0.3; ctx.translate(f.x, f.y - (reducedMotion ? 0.3 : out3(k) * 0.8)); ctx.scale(s, s);
      ctx.font = '800 40px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      ctx.lineWidth = 9; ctx.strokeStyle = 'rgba(16, 18, 30, 0.85)'; ctx.strokeText(f.text, 0, 0); ctx.fillStyle = f.big ? '#ffe07a' : '#ffffff'; ctx.fillText(f.text, 0, 0);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
  function draw(t = performance.now()) {
    if (!ctx || dead) return;
    const k = canvas.width / TW;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.setTransform(k, 0, 0, k, 0, 0);
    tray();
    const p = playing && playing.phases[playing.at];
    if (p) p.draw(Math.max(0, Math.min(1, (t - playing.t0) / p.dur))); else rest(new Set());
    if (!playing) { twinkle(t); marks(t); }
    if (!opts.bare) ledge(t);
    extras(t);
  }
  const busy = (t) => !!playing || sparks.length > 0 || floats.length > 0 || !!tip || (pim.t0 >= 0 && t - pim.t0 < HOP_MS);
  function loop() { if (!raf && !dead) { clearTimeout(idleTimer); idleTimer = 0; raf = requestAnimationFrame(frame); } }
  function frame(t) {
    raf = 0;
    if (dead) return;
    if (t < due - 2) { loop(); return; }
    due = t + 1000 / MAX_FPS - 4;
    const now = performance.now();
    while (playing && now - playing.t0 >= playing.phases[playing.at].dur) next(playing.t0 + playing.phases[playing.at].dur);
    draw(now);
    boardFrame(t);
    if (busy(now)) loop();
    else if (!reducedMotion && !opts.bare) idleTimer = setTimeout(() => { idleTimer = 0; loop(); }, 1000 / IDLE_FPS);
  }
  const wake = () => { if (reducedMotion) { draw(); if (floats.length) setTimeout(() => draw(), 920); } else loop(); };

  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    scale = Math.max(8, Math.min(w / TW, h / TH, 84));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(TW * scale * dpr); canvas.height = Math.round(TH * scale * dpr);
    canvas.style.width = `${TW * scale}px`; canvas.style.height = `${TH * scale}px`;
    sprites.clear();
    opts.onSize?.({ unit: scale, width: TW * scale, height: TH * scale });
    draw();
  }
  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize);
  observer?.observe(stage);
  const offTheme = onThemeChange((th) => { C = TRAYS[th]; draw(); });

  return {
    /** Shows a state at once. */
    load(st) { finish(); cells = st.cells.slice(); frost = st.frost.slice(); selected = -1; tip = null; floats = []; sparks = []; pim.stays = false; pim.mood = null; resize(); wake(); },
    /** Shows a move (the engine's result of it), its points `factor` times. Resolves once it is through, or at once when something newer cuts it short. */
    play(result, move, factor = 1) { selected = -1; tip = null; times = factor; return start(phasesOf(result, move), result.state); },
    /** A swap that lines up nothing: the two swing out and back. */
    refuse(a, b) {
      sound('bump', { gain: 0.6 }); selected = -1;
      if (reducedMotion) { draw(); return Promise.resolve(); }
      const there = slide([[a, b], [b, a]], REFUSE_MS, (k) => Math.sin(k * Math.PI) * 0.45);
      return start([{ ...there, end() {} }], null);
    },
    finish,
    playing: () => !!playing,
    select(i) { selected = i; wake(); },
    /** The jewel that is picked up; -1: none. */
    selected: () => selected,
    setCursor(i) { if (cursor !== i) { cursor = i; wake(); } },
    /** Shows a move to make, until the next one (null: none). */
    hint(move) { tip = move; tipT0 = performance.now(); if (move) sound('tip'); wake(); },
    /** Pim's face: 'happy' (stays until the next board), 'shock' or null. */
    setMood(mood) { pim.mood = mood; pim.stays = mood === 'happy'; pim.t0 = mood === 'happy' ? performance.now() : -1; wake(); },
    dress() { dress(); wake(); },
    /** The cell at a point of the screen, -1 beside the board; `block`: the top left cell of the nearest 2 × 2 block. */
    cellAt(clientX, clientY, block = false) {
      const b = canvas.getBoundingClientRect(), x = ((clientX - b.left) / b.width) * TW - EDGE, y = ((clientY - b.top) / b.height) * TH - EDGE;
      if (x < 0 || y < 0 || x >= L.cols || y >= L.rows) return -1;
      if (!block) return Math.floor(y) * L.cols + Math.floor(x);
      return Math.max(0, Math.min(L.rows - 2, Math.round(y) - 1)) * L.cols + Math.max(0, Math.min(L.cols - 2, Math.round(x) - 1));
    },
    destroy() { dead = true; cancelAnimationFrame(raf); clearTimeout(idleTimer); clearTimeout(pim.timer); observer?.disconnect(); offTheme(); finish(); },
  };
}
