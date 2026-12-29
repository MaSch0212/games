// The holidays behind every page: a canvas under the content with snow at Christmas, fireworks at New Year, a bunny and
// grass at Easter, confetti at Carnival, rising hearts on Valentine's Day and bats under a moon at Halloween. The game
// and editor pages get less (lighter snow, no fireworks, grass or visitors). It runs at 24 frames a second, as a
// board idles, and pauses while the page is hidden; with reduced motion it draws one still picture (no fireworks, no
// bunny, no bats). Between a page and a game it fades out and in again. Behind a board it draws in the board's own frames (shared/frames.ts), so that the screen is not
// updated more often than the board updates it anyway.
// Also the words of the greeting on the home page (home/Today.tsx), with the countdown to midnight on New Year's Eve.
import { createEffect, createSignal, onCleanup, onMount } from 'solid-js';
import { drawBurstPiece } from '../crates/game/holiday-paint.js';
import { boardDrawing, onBoardFrame } from './frames';
import { christmasDays, clockNow, holiday, now, type HolidayId } from './holiday';
import { bladeOf, GRASS, wobble } from './grass';
import { createI18n } from './i18n';
import { layout } from './layout';

const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const FPS = 24;
// in a board's frames: at most every other one while it moves (60 a second), every one while it idles (24)
const BOARD_GAP = 1000 / 30 - 2;
/** How long it takes to fade out as a level opens, and in again, in seconds. */
const FADE_S = 0.6;
const TAU = Math.PI * 2;
const CONFETTI = ['#ff5c8a', '#ffd23f', '#5aa9ff', '#5ed39a', '#c58bff', '#ff9f1c'];

type Bit = { x: number; y: number; vx: number; vy: number; s: number; ph: number; c: string; shape?: string; life?: number; age?: number; g?: number };

const page = () => {
  const b = document.body.classList;
  if (b.contains('game') || b.contains('editor')) return 'game'; // an editor shows a board too
  if (b.contains('home')) return 'home';
  return document.querySelector(':is(.ui-tabs, .ui-picks)[data-place="bar"]') ? 'wide' : 'other'; // a page with its tabs or its picker on top, so its bottom is free
};
const light = () => document.documentElement.dataset.theme === 'light';
const rand = (a: number, b: number) => a + Math.random() * (b - a);
/** Whether holiday `hd` animates on page `pg` (else one still picture is enough, or nothing). */
const moves = (hd: HolidayId | null, pg: string) => !!hd && hd !== 'aprilfools' && (pg !== 'game' || hd === 'christmas');

function bunny(c: CanvasRenderingContext2D, x: number, y: number, s: number, hop: number) {
  c.save();
  c.translate(x, y);
  c.fillStyle = light() ? '#ffffff' : '#f1ede6'; c.strokeStyle = 'rgba(60, 50, 40, 0.5)'; c.lineWidth = 1.2;
  const stretch = 1 + hop * 0.15;
  c.beginPath(); c.ellipse(0, -s * 0.5, s * 0.75 * (2 - stretch), s * 0.5 * stretch, -0.2 * hop, 0, TAU); c.fill(); c.stroke(); // body
  c.beginPath(); c.arc(s * 0.65, -s * 0.95, s * 0.38, 0, TAU); c.fill(); c.stroke(); // head
  for (const [ox, a] of [[0.55, -0.35], [0.8, 0.05]]) { // ears
    c.save(); c.translate(s * ox, -s * 1.25); c.rotate(a - hop * 0.3);
    c.beginPath(); c.ellipse(0, -s * 0.35, s * 0.12, s * 0.4, 0, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = '#ffb3c7'; c.beginPath(); c.ellipse(0, -s * 0.35, s * 0.05, s * 0.28, 0, 0, TAU); c.fill();
    c.fillStyle = light() ? '#ffffff' : '#f1ede6';
    c.restore();
  }
  c.beginPath(); c.arc(-s * 0.72, -s * 0.6, s * 0.16, 0, TAU); c.fill(); // tail
  c.fillStyle = '#222'; c.beginPath(); c.arc(s * 0.8, -s * 1.0, s * 0.05, 0, TAU); c.fill();
  c.fillStyle = '#ff8fab'; c.beginPath(); c.arc(s * 1.01, -s * 0.9, s * 0.05, 0, TAU); c.fill();
  c.restore();
}

function grass(c: CanvasRenderingContext2D, w: number, h: number) {
  const g = c.createLinearGradient(0, h - 46, 0, h);
  g.addColorStop(0, 'rgba(95, 174, 74, 0)'); g.addColorStop(0.5, 'rgba(95, 174, 74, 0.35)'); g.addColorStop(1, 'rgba(70, 140, 55, 0.6)');
  c.fillStyle = g; c.fillRect(0, h - 46, w, 46);
  c.strokeStyle = 'rgba(95, 174, 74, 0.75)'; c.lineWidth = 2; c.lineCap = 'round';
  for (let x = 0; x < w; x += 7) {
    const k = Math.sin(x * 12.9898) * 43758.5453, r = k - Math.floor(k);
    c.beginPath(); c.moveTo(x, h); c.lineTo(x + (r - 0.5) * 8, h - 14 - r * 18); c.stroke();
  }
  for (let x = 60, i = 0; x < w; x += 170 + (i * 53) % 90, i++) { // eggs in the grass
    const cols = [['#ffe27a', '#e0901a'], ['#ffc2dc', '#d9487f'], ['#bfe9ff', '#2f8fd6'], ['#d4f7a8', '#5aa02c'], ['#e2c9ff', '#7d4fd6']][i % 5];
    c.save(); c.translate(x, h - 16); c.rotate(((i % 3) - 1) * 0.25);
    drawBurstPiece(c, { shape: 'egg', size: 11, color: cols[0], dark: cols[1], pattern: i });
    c.restore();
  }
}

// high grass with large eggs and flowers, for a wide page with a free bottom; its blades are kept for as long as the width stays
let blades: { w: number; paths: Path2D[] } | undefined;
function meadow(c: CanvasRenderingContext2D, w: number, h: number) {
  if (blades?.w !== w) {
    const paths = GRASS.map(() => new Path2D());
    for (let i = 0; i < w / 6; i++) paths[i % 3].addPath(new Path2D(bladeOf(i * 6 + 3, 0, 58 * (0.45 + wobble(i, 1) * 0.55), (wobble(i, 2) - 0.5) * 8)));
    blades = { w, paths };
  }
  c.save(); c.translate(0, h);
  blades.paths.forEach((p, i) => { c.fillStyle = GRASS[i]; c.fill(p); });
  c.lineWidth = 2;
  for (const [i, x] of [0.017, 0.067, 0.32, 0.61, 0.94, 0.985].entries()) { // flowers
    const y = -42 - (i % 3) * 7;
    c.strokeStyle = GRASS[0]; c.beginPath(); c.moveTo(x * w, y); c.lineTo(x * w, y + 24); c.stroke();
    c.fillStyle = ['#ffffff', '#ff8fb0', '#ffd6e4'][i % 3];
    for (let a = 0; a < 5; a++) { c.beginPath(); c.arc(x * w + 5.9 * Math.cos(a * TAU / 5), y + 5.9 * Math.sin(a * TAU / 5), 4.2, 0, TAU); c.fill(); }
    c.fillStyle = '#ffd24a'; c.beginPath(); c.arc(x * w, y, 3.6, 0, TAU); c.fill();
  }
  const cols = [['#ff8fb0', '#d9487f'], ['#6ec8ff', '#2f8fd6'], ['#ffd24a', '#e0901a']];
  for (const [i, x] of [0.042, 0.285, 0.66].entries()) {
    c.save(); c.translate(x * w, -20); c.rotate(i % 2 ? 0.17 : -0.16);
    drawBurstPiece(c, { shape: 'egg', size: 21, color: cols[i][0], dark: cols[i][1], pattern: i });
    c.restore();
  }
  c.restore();
}

/** At the top right, behind the title's buttons; under the bar where a page has one. */
function moon(c: CanvasRenderingContext2D, w: number, pg: string) {
  const small = layout() === 'phone' || layout() === 'phone-side', bar = !small && pg !== 'home';
  const r = small ? 46 : bar ? 38 : 48, x = w - (bar ? 50 : 56), y = small ? 54 : bar ? 152 : 66;
  const g = c.createRadialGradient(x, y, r * 0.6, x, y, r * 2.2);
  g.addColorStop(0, 'rgba(255, 236, 170, 0.25)'); g.addColorStop(1, 'rgba(255, 236, 170, 0)');
  c.fillStyle = g; c.fillRect(x - r * 2.2, y - r * 2.2, r * 4.4, r * 4.4);
  c.fillStyle = 'rgba(255, 240, 190, 0.85)';
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  c.fillStyle = 'rgba(220, 200, 140, 0.5)';
  for (const [dx, dy, s] of [[-0.3, -0.24, 0.2], [0.35, 0.18, 0.15], [-0.12, 0.41, 0.12]]) { c.beginPath(); c.arc(x + dx * r, y + dy * r, s * r, 0, TAU); c.fill(); }
}

/** Runs the ambience on `canvas`; returns the way to stop it. */
function runAmbience(canvas: HTMLCanvasElement): () => void {
  const c = canvas.getContext('2d');
  if (!c) return () => {};
  let raf = 0, tick = 0, last = 0, w = 0, h = 0, shown: HolidayId | null | undefined, where = '';
  let bits: Bit[] = [], sparks: Bit[] = [];
  let nextShot = 0, nextVisit = 0, visitor: { kind: string; t0: number; y: number; dir: number; dur: number } | null = null;
  let fade = 1; // how much of it is seen

  /** Whether page `pg` gets another picture than the one that is shown, which moves: that one fades out first. */
  const leaves = (hd: HolidayId | null, pg: string) => hd === shown && (pg === 'game') !== (where === 'game') && moves(hd, where);
  /** Whether there are frames to draw. */
  const lively = (hd: HolidayId | null, pg: string) => !REDUCED && !!hd && (moves(hd, pg) || fade < 1 || leaves(hd, pg));

  const size = () => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    w = window.innerWidth; h = window.innerHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  // the particles that are always there, for holiday `hd` on page `pg`
  const seed = (hd: HolidayId | null, pg: string) => {
    bits = []; sparks = []; visitor = null;
    const area = (w * h) / 10000;
    if (hd === 'christmas') {
      const n = Math.min(160, area * (christmasDays(now()) ? 1.1 : 0.7)) * (pg === 'game' ? 0.4 : 1);
      for (let i = 0; i < n; i++) bits.push({ x: rand(0, w), y: rand(0, h), vx: 0, vy: rand(18, 50), s: rand(1.2, 3.4), ph: rand(0, TAU), c: '' });
    } else if (hd === 'carnival') {
      for (let i = 0; i < Math.min(70, area * 0.5); i++) {
        bits.push({ x: rand(0, w), y: rand(0, h), vx: 0, vy: rand(25, 60), s: rand(5, 9), ph: rand(0, TAU), c: CONFETTI[i % CONFETTI.length], shape: i % 6 === 0 ? 'streamer' : undefined });
      }
    } else if (hd === 'valentine') {
      for (let i = 0; i < Math.min(26, area * 0.2); i++) bits.push({ x: rand(0, w), y: rand(0, h), vx: 0, vy: -rand(12, 30), s: rand(6, 13), ph: rand(0, TAU), c: ['#ff4d6d', '#ff8fab', '#e0435e'][i % 3] });
    }
  };

  const shoot = (t: number) => { // a firework rocket bursts high up
    const x = rand(w * 0.1, w * 0.9), y = rand(h * 0.1, h * 0.45), col = CONFETTI[Math.floor(rand(0, CONFETTI.length))];
    const n = 40 + Math.floor(rand(0, 20));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, v = rand(60, 150);
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, s: rand(1.2, 2.4), ph: 0, c: i % 6 ? col : '#ffffff', life: rand(1.2, 1.9), age: -0.55, g: 60 });
    }
    sparks.push({ x, y: h, vx: 0, vy: (y - h) / 0.55, s: 2, ph: 0, c: '#fff3c4', life: 0.55, age: 0, shape: 'rocket' });
    // more often in the last minutes of the year and the first of the new one
    const d = clockNow(), m = d.getHours() * 60 + d.getMinutes();
    const near = (d.getMonth() === 11 && m >= 23 * 60 + 50) || (d.getMonth() === 0 && d.getDate() === 1 && m < 15);
    nextShot = t + (near ? rand(250, 700) : rand(1800, 4500));
  };

  // its own frames, FPS a second, while no board draws (a timer: a frame request would wake the page at the screen's
  // rate, up to 120 times a second, only to wait)
  const schedule = (t: number) => {
    clearTimeout(tick);
    tick = window.setTimeout(() => {
      tick = 0;
      if (boardDrawing() && lively(holiday(), page())) schedule(performance.now()); // drawn with the board's frames
      else raf = requestAnimationFrame(frame);
    }, Math.max(0, t + 1000 / FPS - performance.now()));
  };
  const frame = (t: number) => {
    raf = 0;
    const hd = holiday(), pg = page(), moving = lively(hd, pg);
    if (moving && !document.hidden) schedule(t);
    paint(t, hd, pg, moving);
  };
  const stopBoard = onBoardFrame((t) => {
    if (document.hidden || t - last < BOARD_GAP) return;
    const hd = holiday(), pg = page(), moving = lively(hd, pg);
    if (moving && tick) paint(t, hd, pg, moving); // once its own loop runs (check starts it)
  });

  const paint = (t: number, hd: HolidayId | null, pg: string, moving: boolean) => {
    const dt = moving ? Math.min(0.1, (t - last) / 1000 || 0) : 0;
    last = t;
    const leaving = moving && leaves(hd, pg);
    fade = !moving ? 1 : Math.min(1, Math.max(0, fade + (leaving ? -dt : dt) / FADE_S));
    if (leaving && fade > 0) pg = where; // still the old picture
    if (hd !== shown || pg !== where || canvas.width !== Math.round(window.innerWidth * Math.min(2, window.devicePixelRatio || 1))) {
      const again = hd !== shown || (pg === 'game') !== (where === 'game') || canvas.width !== Math.round(window.innerWidth * Math.min(2, window.devicePixelRatio || 1));
      const flip = !!where && (pg === 'game') !== (where === 'game');
      size();
      shown = hd; where = pg;
      if (again) seed(hd, pg);
      if (flip) fade = moving && moves(hd, pg) ? 0 : 1; // in again, if there is anything
      nextShot = t + 800; nextVisit = t + rand(3000, 8000);
    }
    canvas.style.opacity = fade < 1 ? `${fade}` : '';
    c.clearRect(0, 0, w, h);
    if (!hd || (pg === 'game' && hd !== 'christmas')) return;
    const lt = light();
    if (hd === 'christmas') {
      c.fillStyle = lt ? 'rgba(140, 165, 210, 0.75)' : 'rgba(255, 255, 255, 0.8)';
      for (const b of bits) {
        b.y += b.vy * dt * (b.s / 2.5); b.ph += dt;
        b.x += Math.sin(b.ph * 0.9) * 12 * dt;
        if (b.y > h + 5) { b.y = -5; b.x = rand(0, w); }
        c.beginPath(); c.arc(b.x, b.y, b.s, 0, TAU); c.fill();
      }
    } else if (hd === 'carnival') {
      for (const b of bits) {
        b.y += b.vy * dt; b.ph += dt * 3;
        b.x += Math.sin(b.ph) * 20 * dt;
        if (b.y > h + 10) { b.y = -10; b.x = rand(0, w); }
        c.save(); c.translate(b.x, b.y); c.rotate(b.ph); c.scale(1, Math.cos(b.ph * 1.7)); c.globalAlpha = 0.7;
        drawBurstPiece(c, { shape: b.shape, size: b.s, color: b.c, wob: b.ph });
        c.restore();
      }
    } else if (hd === 'valentine') {
      for (const b of bits) {
        b.y += b.vy * dt; b.ph += dt;
        b.x += Math.sin(b.ph) * 10 * dt;
        if (b.y < -15) { b.y = h + 15; b.x = rand(0, w); }
        c.save(); c.translate(b.x, b.y); c.rotate(Math.sin(b.ph) * 0.3); c.globalAlpha = 0.45;
        drawBurstPiece(c, { shape: 'heart', size: b.s, color: b.c });
        c.restore();
      }
    } else if (hd === 'easter') {
      if (pg !== 'game') (pg === 'wide' ? meadow : grass)(c, w, h); // in the game it would run under the controls
      if (!REDUCED && pg !== 'game') { // now and then a bunny hops along the bottom
        if (!visitor && t > nextVisit) visitor = { kind: 'bunny', t0: t, y: h - 8, dir: Math.random() < 0.5 ? 1 : -1, dur: rand(7000, 10000) };
        if (visitor) {
          const p = (t - visitor.t0) / visitor.dur;
          if (p >= 1) { visitor = null; nextVisit = t + rand(12000, 25000); }
          else {
            const hopP = (p * 14) % 1, x = visitor.dir > 0 ? -40 + p * (w + 80) : w + 40 - p * (w + 80);
            c.save(); c.translate(x, 0); c.scale(visitor.dir, 1);
            bunny(c, 0, visitor.y - Math.sin(Math.PI * hopP) * 28, 16, Math.sin(Math.PI * hopP));
            c.restore();
          }
        }
      }
    } else if (hd === 'halloween') {
      moon(c, w, pg);
      if (!REDUCED && pg !== 'game') { // bats flutter across
        if (!visitor && t > nextVisit) visitor = { kind: 'bats', t0: t, y: rand(h * 0.1, h * 0.5), dir: Math.random() < 0.5 ? 1 : -1, dur: rand(4000, 6500) };
        if (visitor) {
          const p = (t - visitor.t0) / visitor.dur;
          if (p >= 1) { visitor = null; nextVisit = t + rand(6000, 14000); }
          else for (let i = 0; i < 3; i++) {
            const q = p - i * 0.05, x = visitor.dir > 0 ? -40 + q * (w + 80) : w + 40 - q * (w + 80);
            c.save(); c.translate(x, visitor.y + i * 26 + Math.sin(t / 300 + i) * 18); c.scale(visitor.dir, 0.5 + 0.5 * Math.abs(Math.sin(t / 90 + i)));
            drawBurstPiece(c, { shape: 'bat', size: 14 - i * 2, color: '#1d1628' });
            c.restore();
          }
        }
      }
    } else if (hd === 'newyear' && !REDUCED && pg !== 'game') {
      if (t > nextShot && !leaving) shoot(t);
      c.globalCompositeOperation = 'lighter';
      sparks = sparks.filter((s) => (s.age! += dt) < s.life!);
      for (const s of sparks) {
        if (s.age! < 0) continue;
        if (s.shape === 'rocket') {
          const y = s.y + s.vy * s.age!;
          c.fillStyle = s.c; c.globalAlpha = 0.9;
          c.beginPath(); c.arc(s.x, y, 2, 0, TAU); c.fill();
          c.fillRect(s.x - 0.5, y, 1, 18);
          continue;
        }
        const a = s.age!, drag = (1 - Math.exp(-a * 1.8)) / 1.8;
        c.globalAlpha = Math.max(0, 1 - a / s.life!) * (lt ? 0.9 : 1);
        c.fillStyle = s.c;
        c.beginPath(); c.arc(s.x + s.vx * drag, s.y + s.vy * drag + s.g! * a * a, s.s, 0, TAU); c.fill();
      }
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
    }
  };

  // Draws when something changed: a still picture, or the start of the animation. Checked every second (the holiday
  // starts at midnight, the page changes), so no frame is drawn for nothing on the days without a holiday.
  const check = () => {
    if (raf || tick || document.hidden) return;
    const hd = holiday(), pg = page();
    if (hd === shown && pg === where && !moves(hd, pg) && canvas.width === Math.round(window.innerWidth * Math.min(2, window.devicePixelRatio || 1))) return;
    last = performance.now();
    frame(last);
  };
  const onVisible = () => { if (document.hidden) { cancelAnimationFrame(raf); clearTimeout(tick); raf = tick = 0; } else check(); };
  const onResize = () => { shown = undefined; check(); };
  document.addEventListener('visibilitychange', onVisible);
  window.addEventListener('resize', onResize);
  const timer = setInterval(check, 1000);
  check();
  return () => {
    cancelAnimationFrame(raf);
    clearTimeout(tick);
    stopBoard();
    clearInterval(timer);
    document.removeEventListener('visibilitychange', onVisible);
    window.removeEventListener('resize', onResize);
  };
}

/** The canvas behind all pages. */
export function Festive() {
  let canvas!: HTMLCanvasElement;
  onMount(() => onCleanup(runAmbience(canvas)));
  return <canvas class="festive" ref={canvas} aria-hidden="true" />;
}

// ---- the greeting on the home page ----

const { t } = createI18n({
  en: {
    advent: 'Happy Advent!', adventDoor: 'Advent: door {n} is open', doorSub: 'Door {n} is open in every game.',
    christmas: 'Merry Christmas!', eve: "Happy New Year's Eve!", until: '{time} until {year}', newyear: 'Happy New Year {year}!',
    between: 'Happy days between the years!', days: '{n} days until {year}', day: 'Tomorrow is New Year\'s Eve',
    easter: 'Happy Easter!',
    carnival: 'Happy Carnival! Helau and Alaaf!', carnivalShort: 'Helau and Alaaf!', valentine: "Happy Valentine's Day!", halloween: 'Happy Halloween!',
    aprilfools: 'Nothing unusual today.',
  },
  de: {
    advent: 'Schönen Advent!', adventDoor: 'Advent: Türchen {n} ist offen', doorSub: 'Türchen {n} ist in jedem Spiel offen.',
    christmas: 'Frohe Weihnachten!', eve: 'Guten Rutsch!', until: 'Noch {time} bis {year}', newyear: 'Frohes neues Jahr {year}!',
    between: 'Schöne Tage zwischen den Jahren!', days: 'Noch {n} Tage bis {year}', day: 'Morgen ist Silvester',
    easter: 'Frohe Ostern!',
    carnival: 'Helau und Alaaf!', carnivalShort: 'Helau und Alaaf!', valentine: 'Schönen Valentinstag!', halloween: 'Happy Halloween!',
    aprilfools: 'Heute ist alles ganz normal.',
  },
});

const two = (n: number) => String(n).padStart(2, '0');

/** `short`: all of it in one line of a small phone (about 30 letters), where there is no room for `sub`. `live`: `sub` counts down. */
export type Greeting = { title: string; sub?: string; short: string; live?: boolean };

/** "Merry Christmas!" and friends, in Advent with the day's door; on New Year's Eve a countdown to midnight that becomes "Happy New Year". */
export function useGreeting(): () => Greeting | null {
  const [tick, setTick] = createSignal(clockNow());
  createEffect(() => {
    if (holiday() !== 'newyear') return; // the other days change with now(), every minute
    setTick(clockNow());
    const timer = setInterval(() => setTick(clockNow()), 1000);
    onCleanup(() => clearInterval(timer));
  });
  const plain = (title: string, sub?: string): Greeting => ({ title, sub, short: title });
  return () => {
    const h = holiday();
    switch (h) {
      case 'christmas': {
        const d = now(), n = d.getDate(), title = t(christmasDays(d) ? 'christmas' : 'advent');
        if (n > 24) return plain(title);
        return { title, sub: t('doorSub', { n }), short: christmasDays(d) ? title : t('adventDoor', { n }) };
      }
      case 'newyear': {
        const d = tick();
        if (d.getMonth() === 0) return plain(t('newyear', { year: d.getFullYear() }));
        if (d.getDate() < 31) { // 27-30 December: the days between the years
          const n = 32 - d.getDate();
          const left = n === 2 ? t('day') : t('days', { n, year: d.getFullYear() + 1 });
          return { title: t('between'), sub: left, short: left };
        }
        const left = Math.max(0, Math.ceil((new Date(d.getFullYear() + 1, 0, 1).getTime() - d.getTime()) / 1000));
        const hh = Math.floor(left / 3600), mm = Math.floor((left % 3600) / 60), ss = left % 60;
        const time = left <= 60 ? `${left} s` : hh ? `${hh}:${two(mm)}:${two(ss)}` : `${mm}:${two(ss)}`;
        const until = t('until', { time, year: d.getFullYear() + 1 });
        return { title: t('eve'), sub: until, short: until, live: true };
      }
      case 'carnival': return { title: t('carnival'), short: t('carnivalShort') };
      case null: return null;
      default: return plain(t(h));
    }
  };
}
