// Jewels: the board on a canvas. A tray of wells holds the jewels; Pim stands on the ledge below it. The engine has
// worked out a whole move (core/engine.js play); this only shows it, phase by phase. In the modes a move goes on bit by bit
// (`run`): the next bit is asked for once the last has been shown, so what the player does meanwhile is part of it.
// Every phase knows the cells that are `busy` in it; the jewels in the others are at rest and can be picked up.
// Performance (as the other games' renderers, for a phone's battery): at most MAX_FPS while something moves, IDLE_FPS
// otherwise, also while a tip stands (Pim breathes, the jewels stir); the tray is kept in a layer that is drawn anew only
// when its frost, size, theme or holiday (festive.js) changes, every jewel is a picture, and the fire and lightning of a special one is drawn
// CHARGE_FPS times a second; every frame tells shared/frames.js, so that the holiday background draws with it.
// When what goes in a clearing is worked out in blasts.js; the light of it is drawn by blast-art.js.
// Units: a cell is 1 wide; the canvas is TW × TH of them.
import { climb, sfx } from '../../shared/audio';
import { boardFrame } from '../../shared/frames';
import { drawFestive } from './festive.js';
import { christmasDays, holiday, now as today } from '../../shared/holiday';
import { leftHanded } from '../../shared/prefs';
import { onThemeChange, theme } from '../../shared/theme';
import { drawPlayer, outfit, setDeco, use } from '../../crates/game/paint.js';
import { wardrobe } from '../../crates/state/outfit';
import { AURORA, colorOf, EMBER, EMPTY, GAP, holdsOf, isLantern, isSpecial, isStone, kindOf, movable, PLAIN, PRISM, THUNDER, withHolds, withKind } from '../core/cells.js';
import { TIME_JEWEL_MS } from '../core/arcade.js';
import { above, blockAt } from '../core/engine.js';
import { boltPoints, explosion, FIRE, flare, noise, shard, skyBolt, strokeBolt, sunbeam, VOLT } from './blast-art.js';
import { ARC_MS, fall, KICK_MS, plan, pushed, STRIKE_MS, TOUCH } from './blasts.js';
import { ICE, paintCell, paintCharge, paintIce, sheen, TONES } from './jewel-art.js';

const IDLE_FPS = 24, MAX_FPS = 60, CHARGE_FPS = 15;
/** Half the width of a special jewel's picture, in cells: its flames and rays reach past the cell. */
const REACH = 0.8;
/** So many of them lie side by side in the sheet. */
const ACROSS = 4;
const pixelRatio = () => Math.min(2, window.devicePixelRatio || 1);
export const reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
export const EDGE = 0.28, LEDGE = 1.35;
const SWAP_MS = 170, CLEAR_MS = 230, BURST_MS = 170, OUT_MS = 260, REFUSE_MS = 260, RISE_MS = 240, DIG_MS = 420, AWAY_MS = 620, SHUFFLE_MS = 420, HOP_MS = 520, FLASH_MS = 420;
/** Every so often a band of light passes over the board; so long it takes. */
const SHEEN_EVERY_MS = 6500, SHEEN_MS = 1500;
const R = 0.41; // a jewel's radius
const TRAYS = {
  dark: { frame: ['#4b5678', '#2b3249'], rim: '#6f7ca0', bed: '#141824', well: ['#232a3e', '#1c2233'], ledge: ['#5b6587', '#323955'] },
  light: { frame: ['#aab4cb', '#7c87a4'], rim: '#d6dcea', bed: '#c3cbdb', well: ['#eef1f7', '#e0e6f0'], ledge: ['#b3bcd2', '#77829f'] },
};
/** A special jewel made: the rarer, the higher (by kind: Ember, Thunder, Prism, Aurora), in the key of the music. */
const MADE_RATE = [1, 1.122, 1.26, 1.5, 2];
const out3 = (t) => 1 - (1 - t) ** 3;
const inOut = (t) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
const STILL = { dx: 0, dy: 0, sx: 1, sy: 1, spin: 0, seed: 0 };
/** A fall that touches down at TOUCH of its time, with a small bounce after it. */
const drop = (t) => (t < TOUCH ? (t / TOUCH) ** 2 : 1 - 0.07 * Math.sin(((t - TOUCH) / (1 - TOUCH)) * Math.PI));

/** opts.silent: no sound (the help's scenes, the editor). opts.bare: the tray alone, without Pim's ledge. onSize: the board's size in px. */
export function createRenderer(canvas, stage, L, opts = {}) {
  const ctx = canvas.getContext('2d'), sound = opts.silent ? () => {} : (...a) => { if (!quiet) sfx(...a); };
  let quiet = false;
  const TW = L.cols + 2 * EDGE, TH = L.rows + 2 * EDGE + (opts.bare ? 0 : LEDGE);
  let C = TRAYS[theme()], scale = 40, raf = 0, idleTimer = 0, due = 0, dead = false;
  let cells = new Int16Array(L.cols * L.rows), frost = new Uint8Array(L.cols * L.rows);
  let playing = null; // { phases, at, t0, state, done, more }
  /** Moves made while something else is shown: their jewels change places at once. { move, slide, t0 } */
  let early = [];
  let held = []; // cells of moves that have to wait: framed
  let nudge = null; // a swap that lines up nothing: { a, b, t0 }, the two swing out and back, whatever else goes on
  let times = 1; // what the points of the move being shown are multiplied with
  let floats = [], sparks = []; // (one can be due later: its t0 lies ahead)
  let fx = [], shocks = []; // the light of what goes off ({ t0, dur, draw(k, ms) }), and what pushes the jewels around it (blasts.js)
  let calm = 0, drawnAt = 0, flashAt = -1e9; // calm: how much the jewels stir, from 0 (a move is shown) to 1
  let selected = -1, cursor = -1, tip = null, tipT0 = 0;
  const pim = { mood: null, t0: -1, blinkAt: 0, look: null };
  const sprites = new Map(), charges = new Map(); // charges: the special jewels shown, each with its place in the sheet
  const layer = document.createElement('canvas'); // the tray
  const sheet = document.createElement('canvas'); // the special jewels as they burn just now
  let burntAt = 0;
  let layerOf = ''; // what the layer shows
  const colOf = (i) => i % L.cols, rowOf = (i) => Math.floor(i / L.cols);
  const mid = (i) => [EDGE + colOf(i) + 0.5, EDGE + rowOf(i) + 0.5];
  let deco = null; // the holiday the board is dressed up for
  const dress = () => { if (opts.bare) return; deco = holiday(); setDeco(deco, wardrobe.worn(), deco === 'christmas' && christmasDays(today())); };
  dress();

  function sprite(v) {
    const px = Math.ceil(1.12 * scale * pixelRatio()), key = `${v}|${px}`;
    let pic = sprites.get(key);
    if (!pic) {
      pic = document.createElement('canvas'); pic.width = pic.height = px;
      const g = pic.getContext('2d');
      if (g) { g.translate(px / 2, px / 2); g.scale((px / 1.12) * R, (px / 1.12) * R); paintCell(g, v); }
      sprites.set(key, pic);
    }
    return pic;
  }
  /** A special jewel with its fire or lightning, `px` wide around (0, 0). `seed`: no two burn alike. */
  function paintSpecial(g, v, seed, px) {
    const t = reducedMotion ? undefined : performance.now() / 1000 + seed, k = (px / (2 * REACH)) * R;
    g.scale(k, k);
    if (kindOf(v) === PRISM) { paintCell(g, v, t); return; }
    paintCharge(g, v, t ?? 0.4, true);
    g.drawImage(sprite(withKind(v, PLAIN)), -0.56 / R, -0.56 / R, 1.12 / R, 1.12 / R);
    paintCharge(g, v, t ?? 0.4, false);
  }
  const slotPx = () => Math.ceil(2 * REACH * scale * pixelRatio());
  function paintSlot(c) {
    const g = sheet.getContext('2d'), px = slotPx(), x = (c.slot % ACROSS) * px, y = Math.floor(c.slot / ACROSS) * px;
    if (!g) return;
    g.save(); g.beginPath(); g.rect(x, y, px, px); g.clip(); g.clearRect(x, y, px, px); g.translate(x + px / 2, y + px / 2);
    paintSpecial(g, c.v, c.seed, px); g.restore();
  }
  /** Draws the fire and lightning anew, all in one go (one sheet: to change from canvas to canvas costs as much as to draw). Those no longer shown go. */
  function burn(t) {
    if (reducedMotion && charges.size > 32) charges.clear(); // (they stand still: only that the sheet does not grow for ever)
    if (!charges.size || reducedMotion || t - burntAt < 1000 / CHARGE_FPS - 4) return;
    burntAt = t;
    let n = 0;
    for (const [key, c] of charges) { if (c.used) { c.slot = n++; c.used = false; } else charges.delete(key); }
    for (const c of charges.values()) paintSlot(c);
  }
  /** Draws a special jewel around (0, 0). */
  function special(v, seed) {
    const key = `${v}|${seed}`, px = slotPx();
    let c = charges.get(key);
    if (!c) {
      const free = new Set([...charges.values()].map((o) => o.slot));
      let slot = 0;
      while (free.has(slot)) slot++;
      charges.set(key, c = { v, seed, slot, used: true });
      const w = ACROSS * px, h = (Math.floor(slot / ACROSS) + 1) * px;
      if (sheet.width !== w || sheet.height < h) { sheet.width = w; sheet.height = h; for (const o of charges.values()) paintSlot(o); } else paintSlot(c);
    }
    c.used = true;
    if (sheet.width) ctx.drawImage(sheet, (c.slot % ACROSS) * px, Math.floor(c.slot / ACROSS) * px, px, px, -REACH, -REACH, 2 * REACH, 2 * REACH);
  }
  /** `o`: how it stirs just now (idle): moved, stretched, turned. */
  function jewel(v, x, y, size = 1, alpha = 1, o = STILL) {
    if (v <= 0 || size <= 0.02 || alpha <= 0) return;
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x + o.dx, y + o.dy); ctx.rotate(o.spin); ctx.scale(size * o.sx, size * o.sy);
    if (isSpecial(v)) special(v, o.seed);
    else ctx.drawImage(sprite(v), -0.56, -0.56, 1.12, 1.12);
    ctx.restore();
  }
  /** How the jewel in cell i stirs at rest: each kind in a way of its own, and no two at the same moment. */
  function idle(v, i) {
    const o = { dx: 0, dy: 0, sx: 1, sy: 1, spin: 0, seed: i * 1.37 };
    if (reducedMotion || !calm || isStone(v) || (!movable(v) && !isSpecial(v))) return o;
    const t = drawnAt / 1000 + noise(i) * 9, a = calm, wave = (speed) => Math.sin(t * speed);
    if (isLantern(v)) { o.spin = 0.075 * a * wave(1.7); o.dy = 0.02 * a * wave(2.3); return o; }
    switch (colorOf(v)) {
      case 1: { const p = (t * 0.75) % 1, beat = (from) => (p > from && p < from + 0.16 ? Math.sin(((p - from) / 0.16) * Math.PI) : 0); o.sx = o.sy = 1 + a * (0.075 * beat(0) + 0.05 * beat(0.2)); break; } // a heart beats
      case 2: { const w = wave(2.6); o.sx = 1 - 0.035 * a * w; o.sy = 1 + 0.045 * a * w; o.dy = -0.012 * a * w; break; } // a drop wobbles
      case 3: o.spin = 0.1 * a * wave(1.6); break; // the navette rocks
      case 4: o.sx = 1 - 0.13 * a * Math.max(0, wave(1.5)) ** 2; break; // the baguette turns about itself
      case 5: o.spin = 0.06 * a * wave(2); o.dy = -0.018 * a * Math.abs(wave(2)); break; // the trillion tips from corner to corner
      case 6: o.spin = 0.14 * a * wave(1.2); o.sx = o.sy = 1 + 0.045 * a * wave(2.9); break; // the star twinkles
      case 7: o.dy = 0.026 * a * wave(1.8); break; // the hexagon floats
      default: o.spin = 0.07 * a * wave(1.8); // a key swings
    }
    return o;
  }
  /** The jewel of cell i, drawn at (x, y): it stirs, and what goes off nearby pushes it. */
  function gem(i, x, y, size = 1, alpha = 1, v = cells[i]) {
    if (v <= 0) return;
    const o = idle(v, i);
    if (nudge && (i === nudge.a || i === nudge.b)) {
      const [x0, y0] = mid(i), [x1, y1] = mid(i === nudge.a ? nudge.b : nudge.a), k = Math.sin(Math.max(0, Math.min(1, (drawnAt - nudge.t0) / REFUSE_MS)) * Math.PI) * 0.45;
      o.dx += (x1 - x0) * k; o.dy += (y1 - y0) * k;
    }
    if (shocks.length) { const [dx, dy] = pushed(shocks, x, y, drawnAt), k = isStone(v) ? 0.35 : 1; o.dx += dx * k; o.dy += dy * k; }
    jewel(v, x, y, size, alpha, o);
  }

  /** The tray, the frost and the ledge, from the layer. */
  function tray() {
    const now = `${canvas.width}|${canvas.height}|${theme()}|${deco}|${leftHanded()}|${frost.join('')}`, g = layerOf === now ? null : layer.getContext('2d');
    if (g) {
      const k = canvas.width / TW;
      layer.width = canvas.width; layer.height = canvas.height; layerOf = now;
      g.setTransform(k, 0, 0, k, 0, 0); paintTray(g); if (!opts.bare) paintLedge(g);
    }
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); if (layer.width && layer.height) ctx.drawImage(layer, 0, 0); ctx.restore();
    // framed: the lanterns that leave with the next move
    for (let i = 0; i < cells.length; i++) if (isLantern(cells[i]) && above(L, i) < 0) {
      ctx.strokeStyle = '#ff5a5f'; ctx.lineWidth = 0.09; ctx.beginPath(); ctx.roundRect(EDGE + colOf(i) + 0.06, EDGE + rowOf(i) + 0.06, 0.88, 0.88, 0.18); ctx.stroke();
    }
  }
  function paintTray(ctx) {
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
    }
  }
  function paintLedge(ctx) {
    const tray = L.rows + 2 * EDGE, y = tray + LEDGE - 0.26;
    const g = ctx.createLinearGradient(0, y, 0, y + 0.26); g.addColorStop(0, C.ledge[0]); g.addColorStop(1, C.ledge[1]);
    ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(0.1, y, TW - 0.2, 0.26, 0.12); ctx.fill();
    drawFestive(ctx, deco, { w: TW, tray, ledge: y, left: leftHanded() });
  }
  function drawPim(t) {
    const top = L.rows + 2 * EDGE, y = top + LEDGE - 0.26;
    // smaller with a hat on, which would reach into the last row
    const size = outfit() ? 1.4 : 1.75, r = size * 0.33, x = leftHanded() ? 0.95 : TW - 0.95, dpr = canvas.width / (TW * scale);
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

  // ---- what goes off ----
  const show = (dur, draw) => fx.push({ t0: performance.now(), dur, draw });
  const shock = (x, y, power, reach) => shocks.push({ x, y, t0: performance.now(), power, reach });
  /** Breaks a jewel into shards. (dx, dy): away from what broke it, longer the harder; without it they fly all round. */
  function shatter(v, x, y, dx = 0, dy = 0, n = 6) {
    if (reducedMotion || sparks.length > 420) return;
    const tones = TONES[colorOf(v)] ?? (kindOf(v) === PRISM ? ['#ffffff', '#ffe07a', '#ffc233'] : ['#e3e8f3', '#a4acc0', '#535c74']), hard = Math.hypot(dx, dy), way = Math.atan2(dy, dx);
    for (let k = 0; k < n; k++) {
      const a = hard ? way + (Math.random() - 0.5) * 1.1 : Math.random() * Math.PI * 2, speed = hard ? hard * (0.45 + Math.random() * 0.9) : 1 + Math.random() * 2.2;
      sparks.push({ x: x + (Math.random() - 0.5) * 0.4, y: y + (Math.random() - 0.5) * 0.4, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - (hard ? 0.6 : 1.2), t0: performance.now(), dur: 420 + Math.random() * 320, color: tones[k % 3], size: 0.05 + Math.random() * 0.07, turn: Math.random() * 6, spin: (Math.random() - 0.5) * 22 });
    }
  }
  /** Glowing sparks out of (x, y). */
  function embers(x, y, n, speed, colors) {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random());
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t0: performance.now(), dur: 420 + Math.random() * 480, color: `rgb(${colors[k % colors.length]})`, size: 0.03 + Math.random() * 0.045, round: true, floats: true });
    }
  }
  /** Lightning from (x, y) along its row and column (and the diagonals) to the edge of the board, `wide` of them side by side. */
  function lightning(at, wide, diagonal, colors) {
    const [x, y] = mid(at), far = Math.max(L.cols, L.rows), seed = Math.random() * 1000, arms = [], r = (wide - 1) / 2;
    const inside = (px, py) => px > EDGE && px < EDGE + L.cols && py > EDGE && py < EDGE + L.rows;
    for (let n = -r; n <= r; n++) for (const s of [-1, 1]) for (const [px, py, dx, dy] of [[x, y + n, s, 0], [x + n, y, 0, s]]) if (inside(px, py)) arms.push([px, py, dx, dy]);
    if (diagonal) for (const dx of [-1, 1]) for (const dy of [-1, 1]) arms.push([x, y, dx, dy]);
    const edge = ([px, py, dx, dy]) => Math.min(dx ? (dx > 0 ? EDGE + L.cols - px : px - EDGE) : 99, dy ? (dy > 0 ? EDGE + L.rows - py : py - EDGE) : 99);
    show(far * ARC_MS + 260, (k, ms) => {
      arms.forEach((arm, n) => {
        const [px, py, dx, dy] = arm, end = edge(arm), head = Math.min(end, (ms / ARC_MS) + 0.4), late = ms - end * ARC_MS, a = late < 0 ? 1 : 1 - late / 260;
        if (a <= 0) return;
        const shape = seed + n * 19 + Math.floor(ms / 70) * 41;
        strokeBolt(ctx, boltPoints(px, py, px + dx * head, py + dy * head, shape, 0.17), wide > 1 ? 0.042 : 0.058, colors, a);
        if (late < 0) flare(ctx, px + dx * head, py + dy * head, 0.42, 0.9, colors[1]);
      });
    });
  }
  /** A special jewel goes off (a shot of blasts.js). `loud`: whether it is heard. */
  function goOff({ at, does, kind }, loud) {
    const [x, y] = mid(at), tones = does.aurora ? FIRE.aurora : FIRE.ember, volts = does.aurora ? VOLT.aurora : VOLT.thunder, seed = Math.random() * 1000;
    if (loud) boom(kind, does);
    if (does.fire) {
      show(560, (k) => explosion(ctx, x, y, does.fire, k, seed, tones));
      shock(x, y, 0.62 * Math.sqrt(does.fire), 3.2 + 1.8 * does.fire);
      embers(x, y, Math.round(26 * does.fire), 5.5 * does.fire, tones);
    }
    if (does.wide) {
      show(380, (k) => skyBolt(ctx, x, y, k, seed, volts));
      shock(x, y, 0.3, 2.6);
      embers(x, y, 12, 4, volts);
      if (performance.now() - flashAt > FLASH_MS) { // (never a flicker: at most two in a second)
        flashAt = performance.now();
        show(180, (k) => { ctx.fillStyle = `rgba(214, 226, 255, ${0.2 * (1 - k)})`; ctx.beginPath(); ctx.roundRect(0, 0, TW, L.rows + 2 * EDGE, 0.42); ctx.fill(); });
      }
    }
  }
  /** What a special jewel sounds like that goes off. */
  function boom(kind, does) {
    if (does.beams) { sound('prism', { gain: 0.8 }); return; }
    if (does.fire) sound('blast', { rate: does.aurora ? 1.1 : 0.85, gain: 0.9 });
    if (does.wide) sound('thunder', { gain: does.fire ? 0.7 : 0.9 });
  }

  // ---- a move as phases: what each shows (`draw`, k from 0 to 1) and leaves behind (`end`) ----
  const ALL = new Set(Array.from({ length: L.cols * L.rows }, (_, i) => i));
  const resting = (i) => !early.some((e) => e.slide.busy.has(i)) && !(playing && playing.phases.some((p, n) => n >= playing.at && p.busy.has(i)));
  /** Whether a jewel is on its way into cell i just now. */
  const landing = (i) => early.some((e) => e.slide.busy.has(i)) || !!playing?.phases[playing.at]?.lands?.has(i);
  /** Every cell but those in `skip`, at rest. */
  const rest = (skip) => { for (let i = 0; i < cells.length; i++) if (!skip.has(i) && !early.some((e) => e.slide.busy.has(i))) gem(i, ...mid(i)); };
  const slide = (pairs, dur, ease) => ({
    dur, busy: new Set(pairs.flatMap(([a, b]) => [a, b])), to: (i) => pairs.find(([a]) => a === i)?.[1] ?? i,
    draw(k) { rest(new Set(pairs.map(([a]) => a))); this.over(k); },
    /** Only the jewels that move. */
    over(k) {
      const e = ease(k);
      for (const [a, b, arc] of pairs) {
        const [x0, y0] = mid(a), [x1, y1] = mid(b);
        if (!arc) { gem(a, x0 + (x1 - x0) * e, y0 + (y1 - y0) * e); continue; }
        const turn = (e * Math.PI) / 2, dx = x0 - arc[0], dy = y0 - arc[1];
        gem(a, arc[0] + dx * Math.cos(turn) - dy * Math.sin(turn), arc[1] + dx * Math.sin(turn) + dy * Math.cos(turn));
      }
    },
    end() { const was = cells.slice(); for (const [a, b] of pairs) cells[b] = was[a]; },
  });
  function clearing(step) {
    const gone = new Set(step.cleared), made = new Map(step.made.map((m) => [m.at, m.cell])), hit = new Set(step.hit), found = new Set(step.found);
    const p = plan(step, L.cols), when = (i) => p.at.get(i) ?? 0, kinds = new Map(step.fired.map((f) => [f.at, f.kind]));
    const dur = p.end + CLEAR_MS + (p.shots.length ? 60 : 0);
    /** What stands in a cell until it goes: a Prism makes some of them special ones first. */
    const was = (i) => (kinds.has(i) && colorOf(cells[i]) ? withKind(cells[i], kinds.get(i)) : cells[i]);
    const events = [];
    if (!reducedMotion) {
      for (const [n, s] of p.shots.entries()) {
        events.push([s.t, () => goOff(s, n < 4)]);
        if (s.does.wide) events.push([s.t + STRIKE_MS, () => lightning(s.at, s.does.wide, s.does.diagonal, s.does.aurora ? VOLT.aurora : VOLT.thunder)]);
        s.order.forEach((i, k) => {
          const [x0, y0] = mid(k ? s.order[k - 1] : s.at), [x1, y1] = mid(i), gap = s.beams[0] - s.t, seed = Math.random() * 6;
          // the beam is on its way before its jewel goes
          events.push([s.beams[k] - Math.min(50, gap), () => show(430, (q) => sunbeam(ctx, x0, y0, x1, y1, q, seed))]);
          if (gap > 45 || k % 3 === 0) events.push([s.beams[k], () => sound('match', { rate: climb(k, s.order.length), gain: 0.4 })]);
        });
      }
      for (const i of step.cleared) events.push([when(i), () => {
        const [x, y] = mid(i), shot = p.by.get(i);
        if (!shot) { shatter(found.has(i) ? 0 : cells[i], x, y); return; }
        const [bx, by] = mid(shot.at), dx = x - bx, dy = y - by, d = Math.hypot(dx, dy) || 1, { fire, wide, beams } = shot.does;
        // thrown away from the blast, harder the closer it was; lightning rather cracks them, along its way
        const hard = fire && d < 1.5 + fire ? 9.5 * Math.sqrt(fire) / Math.sqrt(d) : wide ? 3.4 : 0;
        shatter(cells[i], x, y, (dx / d) * hard, (dy / d) * hard, 8);
        if (wide) { shock(x, y, 0.2, 2.1); show(220, (k) => flare(ctx, x, y, 0.75, 1 - k, (shot.does.aurora ? VOLT.aurora : VOLT.thunder)[1])); }
        if (beams) shock(x, y, 0.08, 1.8);
      }]);
      for (const i of step.thawed) events.push([when(i), () => { if (frost[i]) { frost[i]--; thawed.add(i); } }]);
      events.sort((a, b) => a[0] - b[0]);
    }
    const thawed = new Set();
    let due = 0;
    return {
      clears: true, dur, busy: new Set([...gone, ...made.keys(), ...hit]), to: (i) => (gone.has(i) || made.has(i) ? -1 : i),
      start() {
        if (step.cleared.length) sound('match', { rate: climb(Math.min(7, step.chain - 1), 8) });
        if (reducedMotion) for (const s of p.shots.slice(0, 2)) boom(s.kind, s.does); // (else each as it goes off)
        for (const m of step.made) sound('pickup', { rate: MADE_RATE[kindOf(m.cell)], gain: 0.8, delay: 0.08 });
        if (step.hit.some((i) => isStone(cells[i]))) sound('crumble', { delay: 0.05 });
        if (step.hit.some((i) => !isStone(cells[i]))) sound('click', { delay: 0.05 });
        if (step.thawed.length) sound('melt', { delay: 0.05 });
        if (step.time) sound('star', { delay: 0.1 });
        if (step.caught.length) sound('bonus', { rate: 1.5, gain: 0.8, delay: 0.06 });
        if (step.found.length) { sound('star', { rate: 0.749, delay: 0.06 }); cheer(); }
        const t0 = performance.now() + (reducedMotion ? 0 : p.end * 0.6); // the points once most of it has gone
        if (step.points) {
          const n = step.cleared.length || 1, [x, y] = step.cleared.reduce(([a, b], i) => { const [c, d] = mid(i); return [a + c / n, b + d / n]; }, [0, 0]);
          floats.push({ text: `+${step.points * times}`, points: step.points * times, x: x || TW / 2, y: y || TH / 2, t0, big: step.chain > 2 || step.fired.length > 0 || step.found.length > 0 });
          pim.look = step.cleared[0] ?? null;
        }
        if (step.time) floats.push({ text: `+${(step.time * TIME_JEWEL_MS) / 1000} s`, x: TW / 2, y: EDGE + 0.9, t0, big: true });
        if (step.chain >= 3 || step.fired.length) cheer();
      },
      draw(k) {
        const ms = k * dur, part = (i, len) => Math.max(0, Math.min(1, (ms - when(i)) / len));
        while (due < events.length && events[due][0] <= ms) events[due++][1]();
        rest(new Set([...gone, ...made.keys(), ...hit]));
        for (const i of gone) {
          if (made.has(i)) continue;
          const [x, y] = mid(i), shot = p.by.get(i), fires = p.hit.get(i);
          if (ms < when(i)) {
            if (fires == null || ms < fires) { gem(i, x, y); continue; }
            // hit: it swells and shakes until it goes off
            const c = Math.min(1, (ms - fires) / 120), shake = 0.045 * c;
            flare(ctx, x, y, 0.95 * c, 0.75 * c, kinds.get(i) === THUNDER ? VOLT.thunder[1] : '255, 214, 120');
            jewel(was(i), x + (Math.random() - 0.5) * shake, y + (Math.random() - 0.5) * shake, 1 + 0.24 * c, 1, idle(cells[i], i));
          } else if (shot || fires != null) { // blown up: out at once, thrown a little by a fire
            const b = part(i, BURST_MS), [bx, by] = shot ? mid(shot.at) : [x, y], d = Math.hypot(x - bx, y - by) || 1, far = shot?.does.fire && d < 3 ? (0.75 * out3(b)) / d : 0;
            jewel(was(i), x + (x - bx) * far, y + (y - by) * far, 1.12 - 0.5 * b, 1 - b, { ...STILL, spin: far * 1.4 });
          } else { const q = part(i, CLEAR_MS); jewel(cells[i], x, y, q < 0.3 ? 1 + q * 0.5 : 1.15 * (1 - (q - 0.3) / 0.7), 1 - Math.max(0, q - 0.5) * 2); }
        }
        for (const i of hit) { const [x, y] = mid(i), q = part(i, CLEAR_MS); gem(i, x + Math.sin(q * Math.PI * 5) * 0.05 * (1 - q), y); }
        const q = Math.min(1, ms / CLEAR_MS);
        for (const [i, v] of made) gem(i, ...mid(i), q < 0.6 ? 0.5 + q * 1.2 : 1.22 - (q - 0.6) * 0.55, 1, v);
        for (const i of found) { const [x, y] = mid(i), u = part(i, CLEAR_MS); if (u > 0) jewel(withHolds(cells[i], 0), x, y - u * 0.7, 1 + u * 0.4, 1 - Math.max(0, u - 0.6) * 2.5); }
      },
      end() {
        for (const i of step.thawed) if (!thawed.has(i) && frost[i]) frost[i]--;
        for (const i of hit) cells[i] = withHolds(cells[i], holdsOf(cells[i]) - 1);
        for (const i of gone) cells[i] = EMPTY;
        for (const [i, v] of made) cells[i] = v;
      },
    };
  }
  const leaving = (step) => ({
    dur: OUT_MS, busy: new Set(step.out), start() { sound('pickup'); cheer(); },
    draw(k) { rest(new Set(step.out)); for (const i of step.out) { const [x, y] = mid(i); jewel(cells[i], x, y + k * 0.8, 1, 1 - k); } },
    end() { for (const i of step.out) cells[i] = EMPTY; },
  });
  /** The lanterns rise past what lies above them, and those at the top drift away. */
  function rising(step) {
    const up = slide(step.rose, RISE_MS, inOut);
    let gone = [];
    const lit = new Map(step.lit.map((s) => [s.at, s.cell]));
    return {
      dur: step.away.length ? AWAY_MS : RISE_MS, busy: new Set([...up.busy, ...step.away, ...lit.keys()]), to: up.to,
      start() { gone = step.away.map((i) => [i, cells[i]]); for (const [i] of gone) cells[i] = EMPTY; if (gone.length) sound('away'); },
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
    dur: DIG_MS, busy: ALL, to: (i) => Math.max(-1, i - L.cols),
    start() { sound('stone', { gain: 0.7 }); },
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
    const to = (i, way) => ({ col: colOf(i), row: rowOf(i), way }), n = step.fell.length;
    const { falls, dur, lands } = fall([...step.fell.map(([a, b]) => to(b, rowOf(b) - rowOf(a))), ...step.spawned.map((s) => to(s.at, rowOf(s.at) + s.above))]);
    let due = 0;
    const way = new Map(step.fell);
    /** Each jewel is heard as it touches down (one a frame, should several have landed since the last), no two quite alike. */
    const clink = (ms) => {
      const was = due;
      while (due < lands.length && lands[due] <= ms) due++;
      if (due > was) sound('settle', { gain: 0.8, rate: 0.92 + Math.random() * 0.2 });
    };
    return {
      lands: new Set([...step.fell.map(([, b]) => b), ...step.spawned.map((s) => s.at)]),
      dur, busy: new Set([...step.fell.flat(), ...step.spawned.map((s) => s.at)]), to: (i) => way.get(i) ?? i,
      start() { if (reducedMotion) sound('settle'); }, // (there is no fall to see)
      draw(k) {
        const ms = k * dur, at = (j) => drop(Math.max(0, Math.min(1, (ms - falls[j].wait) / falls[j].time)));
        clink(ms);
        rest(new Set(step.fell.map(([a]) => a)));
        ctx.save(); ctx.beginPath(); ctx.rect(0, EDGE - 0.04, TW, L.rows + 0.08); ctx.clip();
        step.fell.forEach(([a, b], j) => { const [x, y0] = mid(a), [, y1] = mid(b); gem(a, x, y0 + (y1 - y0) * at(j)); });
        step.spawned.forEach((s, j) => { const [x, y] = mid(s.at); jewel(s.cell, x, y - falls[n + j].way * (1 - at(n + j))); });
        ctx.restore();
      },
      end() {
        const was = cells.slice();
        for (const [a] of step.fell) cells[a] = EMPTY;
        for (const [a, b] of step.fell) cells[b] = was[a];
        for (const s of step.spawned) cells[s.at] = s.cell;
        clink(dur);
      },
    };
  }
  /** The jewels of these moves change places. */
  function trading(moves) {
    const pairs = moves.flatMap((m) => {
      if (m.kind === 'swap') return [[m.a, m.b], [m.b, m.a]];
      const b = blockAt(L, m.at), [x, y] = mid(m.at);
      return b.map((i, k) => [i, b[(k + 1) % 4], [x + 0.5, y + 0.5]]);
    });
    return { ...slide(pairs, SWAP_MS + (L.turn ? 50 : 0), inOut), start: () => sound('trade', ...(L.turn ? [{ rate: 0.85 }] : [])) };
  }
  /** What is left of the moves shown early, together with those that are new (`fresh`): the board has them once it is through. */
  function landed(fresh) {
    const now = performance.now(), was = early.slice(), left = Math.max(0, ...was.map((e) => e.t0 + e.slide.dur - now)), more = fresh.length ? trading(fresh) : null;
    const dur = Math.max(left, more?.dur ?? 0);
    return {
      dur, busy: new Set([...was.flatMap((e) => [...e.slide.busy]), ...(more?.busy ?? [])]), to: (i) => more?.to(i) ?? i,
      start() { more?.start(); },
      draw(k) { if (more) more.draw(Math.min(1, (k * dur) / more.dur)); else rest(new Set()); },
      end() { more?.end(); for (const e of was) e.slide.end(); early = early.filter((e) => !was.includes(e)); },
    };
  }
  /** The moves (several only in the modes: they never share a cell) and what comes of them. */
  function phasesOf(result, moves) {
    const phases = [], fresh = moves.filter((m) => !early.some((e) => e.move === m));
    if (early.length) phases.push(landed(fresh)); else if (fresh.length) phases.push(trading(fresh));
    for (const step of result.steps) {
      if (step.cleared.length || step.hit.length) phases.push(clearing(step));
      if (step.out.length) phases.push(leaving(step));
      if (step.fell.length || step.spawned.length) phases.push(falling(step));
      if (step.rose.length || step.away.length || step.lit.length) phases.push(rising(step));
      if (step.dug.length) phases.push(deeper(step));
    }
    if (result.shuffled) phases.push({ dur: SHUFFLE_MS, busy: ALL, to: () => -1, start: () => sound('shuffle'), draw(k) { for (let i = 0; i < cells.length; i++) jewel(k < 0.5 ? cells[i] : result.state.cells[i], ...mid(i), Math.abs(1 - 2 * k)); }, end() { cells = result.state.cells.slice(); } });
    return phases;
  }

  function next(t) {
    const p = playing, was = p.phases[p.at];
    was.end();
    if (selected >= 0) selected = was.to ? was.to(selected) : selected; // what is picked up stays so where it comes to rest
    p.at++; p.t0 = t;
    if (p.at >= p.phases.length && p.more) { p.phases = bit(p); p.at = 0; }
    if (p.at < p.phases.length) p.phases[p.at].start?.(); else finish();
    opts.onStep?.();
  }
  /** The phases of the next bit of a move that goes on bit by bit; none: it is through. */
  function bit(p) {
    for (let b; (b = p.more());) {
      p.state = b.state; times = b.factor;
      const phases = phasesOf({ steps: b.step ? [b.step] : [], shuffled: b.shuffled, state: b.state }, b.moves);
      if (phases.length) { tip = null; return phases; }
    }
    p.more = null;
    return [];
  }
  /** Ends what is being shown at once: the board stands as the move leaves it. */
  function finish() {
    const p = playing;
    if (!p) return;
    playing = null; pim.look = null; early = [];
    if (p.more) { selected = -1; for (let b; (b = p.more());) p.state = b.state; }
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
  function start(phases, state, more = null) {
    return new Promise((done) => {
      playing = { phases, at: 0, t0: performance.now(), state, done, more };
      if (reducedMotion || !phases.length) { atOnce(phases); finish(); wake(); return; }
      phases[0].start?.();
      loop();
    });
  }
  function cheer() { if (pim.mood === 'shock') return; pim.mood = 'happy'; pim.t0 = performance.now(); clearTimeout(pim.timer); pim.timer = setTimeout(() => { if (pim.mood === 'happy' && !pim.stays) { pim.mood = null; wake(); } }, 1100); }

  /** Now and then a band of light passes over the jewels at rest, from the upper left to the lower right. */
  function shine(t) {
    if (reducedMotion) return;
    const far = L.cols + L.rows, at = ((t % SHEEN_EVERY_MS) / SHEEN_MS) * (far + 3) - 2;
    if (at > far + 1) return;
    for (let i = 0; i < cells.length; i++) {
      const v = cells[i], k = (at - colOf(i) - rowOf(i)) / 1.4;
      if (Math.abs(k) >= 1 || !colorOf(v) || isLantern(v)) continue;
      const [x, y] = mid(i), o = idle(v, i);
      ctx.save(); ctx.translate(x + o.dx, y + o.dy); ctx.rotate(o.spin); ctx.scale(R * o.sx, R * o.sy); sheen(ctx, colorOf(v), k); ctx.restore();
    }
  }
  function marks(t) {
    const ring = (i, w, h, color, width) => { const x = EDGE + colOf(i), y = EDGE + rowOf(i); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); ctx.roundRect(x + 0.04, y + 0.04, w - 0.08, h - 0.08, 0.2); ctx.stroke(); };
    const box = L.turn ? 2 : 1;
    if (cursor >= 0 && (!playing || playing.more) && (!L.turn || blockAt(L, cursor))) { ring(cursor, box, box, 'rgba(12, 16, 30, 0.85)', 0.15); ring(cursor, box, box, '#ffffff', 0.07); }
    if (selected >= 0 && resting(selected)) { ring(selected, 1, 1, 'rgba(60, 30, 0, 0.6)', 0.14); ring(selected, 1, 1, '#ffc768', 0.08); }
    for (const i of held) ring(i, 1, 1, '#ffc768', 0.08);
    if (tip && !playing) {
      const p = reducedMotion ? 1 : 0.55 + 0.45 * Math.sin((t - tipT0) / 200);
      ctx.globalAlpha = p;
      for (const [color, width] of [['rgba(60, 30, 0, 0.6)', 0.17], ['#ffe07a', 0.1]]) {
        if (tip.kind === 'turn') ring(tip.at, 2, 2, color, width); else for (const i of [tip.a, tip.b]) ring(i, 1, 1, color, width);
      }
      ctx.globalAlpha = 1;
    }
  }
  function extras(t) {
    fx = fx.filter((f) => t - f.t0 < f.dur);
    for (const f of fx) { const ms = Math.max(0, t - f.t0); f.draw(ms / f.dur, ms); }
    sparks = sparks.filter((s) => t - s.t0 < s.dur);
    for (const s of sparks) shard(ctx, s, t - s.t0);
    floats = floats.filter((f) => t - f.t0 < 900);
    for (const f of floats) {
      if (t < f.t0) continue;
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
    const k = canvas.width / TW, dt = Math.min(100, Math.max(0, t - drawnAt));
    drawnAt = t;
    calm = playing ? Math.max(0, calm - dt / 140) : Math.min(1, calm + dt / 700);
    if (nudge && t - nudge.t0 >= REFUSE_MS) nudge = null;
    shocks = shocks.filter((s) => t - s.t0 < KICK_MS + s.reach * 18);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.setTransform(k, 0, 0, k, 0, 0);
    burn(t);
    tray();
    const p = playing && playing.phases[playing.at];
    if (p) p.draw(Math.max(0, Math.min(1, (t - playing.t0) / p.dur))); else rest(new Set());
    for (const e of early) e.slide.over(Math.max(0, Math.min(1, (t - e.t0) / e.slide.dur)));
    if (!playing) shine(t);
    marks(t);
    if (!opts.bare) drawPim(t);
    extras(t);
  }
  const busy = (t) => !!playing || !!nudge || sparks.length > 0 || fx.length > 0 || shocks.length > 0 || floats.length > 0 || (pim.t0 >= 0 && t - pim.t0 < HOP_MS);
  function loop() { if (!raf && !dead) { clearTimeout(idleTimer); idleTimer = 0; raf = requestAnimationFrame(frame); } }
  function frame(t) {
    raf = 0;
    if (dead) return;
    if (t < due - 2) { loop(); return; }
    due = t - due > 1000 / MAX_FPS ? t + 1000 / MAX_FPS : due + 1000 / MAX_FPS; // (the cadence is kept: a 90 Hz screen draws two frames out of three)
    const now = performance.now();
    while (playing && now - playing.t0 >= playing.phases[playing.at].dur) next(playing.t0 + playing.phases[playing.at].dur);
    draw(now);
    boardFrame(t);
    if (busy(now)) loop();
    else if (!reducedMotion) idleTimer = setTimeout(() => { idleTimer = 0; loop(); }, Math.max(0, t + 1000 / IDLE_FPS - performance.now()));
  }
  const wake = () => { if (reducedMotion) { draw(); if (floats.length) setTimeout(() => draw(), 920); } else loop(); };

  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    scale = Math.max(8, Math.min(w / TW, h / TH, 84));
    const dpr = pixelRatio();
    canvas.width = Math.round(TW * scale * dpr); canvas.height = Math.round(TH * scale * dpr);
    canvas.style.width = `${TW * scale}px`; canvas.style.height = `${TH * scale}px`;
    sprites.clear(); charges.clear(); sheet.width = 0;
    opts.onSize?.({ unit: scale, width: TW * scale, height: TH * scale });
    draw();
  }
  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize);
  observer?.observe(stage);
  const offTheme = onThemeChange((th) => { C = TRAYS[th]; draw(); });

  return {
    /** Shows a state at once. */
    load(st) { finish(); nudge = null; held = []; cells = st.cells.slice(); frost = st.frost.slice(); selected = -1; tip = null; floats = []; sparks = []; fx = []; shocks = []; pim.stays = false; pim.mood = null; resize(); wake(); },
    /** Shows a move (the engine's result of it). Resolves once it is through, or at once when something newer cuts it short. */
    play(result, move) { finish(); selected = -1; tip = null; times = 1; return start(phasesOf(result, [move]), result.state); },
    /**
     * Shows a move that goes on bit by bit: `more` gives the next one whenever the last has been shown (the moves that begin
     * it, the engine's step, the state after it, what its points are multiplied with), null once all is through. Resolves then.
     */
    run(more) {
      finish(); selected = -1; tip = null;
      const p = { more, state: null }, phases = bit(p);
      if (!reducedMotion) return start(phases, p.state, p.more);
      while (p.more) phases.push(...bit(p));
      return start(phases, p.state);
    },
    /** A move that joins what is being shown: its jewels change places at once, what comes of it follows with a next bit of `run`. */
    join(move) { const s = trading([move]); early.push({ move, slide: s, t0: performance.now() }); s.start(); tip = null; loop(); },
    /** Frames the cells of moves that are taken, but have to wait. */
    hold(list) { held = list; wake(); },
    /** A swap that lines up nothing: the two swing out and back. */
    refuse(a, b) {
      sound('bump', { gain: 0.6 });
      if (reducedMotion) { draw(); return; }
      nudge = { a, b, t0: performance.now() };
      loop();
    },
    finish,
    playing: () => !!playing,
    /** Whether nothing happens to cell i just now: neither cleared nor falling. */
    resting,
    landing,
    /** Calls `f` whenever something has been shown, and other jewels may be at rest now. */
    onStep(f) { opts = { ...opts, onStep: f }; },
    select(i) { if (i >= 0 && i !== selected) sound('gem'); selected = i; wake(); },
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
