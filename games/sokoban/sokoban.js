import { LEVELS } from './levels.js';

const STORE_KEY = 'games.sokoban.v1';
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

const $ = (id) => document.getElementById(id);
const canvas = $('board');
const ctx = canvas.getContext('2d');

// ---------- persistence ----------
function loadSave() {
  try {
    const s = JSON.parse(localStorage.getItem(STORE_KEY));
    if (s && typeof s === 'object') return { current: s.current | 0, best: s.best || {} };
  } catch { /* ignore */ }
  return { current: 0, best: {} };
}
const save = loadSave();
function persist() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(save)); } catch { /* storage unavailable */ }
}

// ---------- game state ----------
let level, walls, targets, boxes, player, history, moves, pushes, won, tile;

// ---------- animation state ----------
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const MOVE_MS = REDUCED ? 0 : 110;
let slide = null;      // { t0, pFrom, bFrom, bTo }  player (and pushed box) sliding between cells
let pop = null;        // { t0, k }                  box landed on a target
let introT0 = 0;       // level fade-in start
let particles = [];    // win confetti
let winTimer = 0;
let raf = 0;
const now = () => performance.now();
const ease = (p) => 1 - Math.pow(1 - p, 3);

function parse(rows) {
  const w = Math.max(...rows.map((r) => r.length));
  const h = rows.length;
  const lv = { w, h, walls: new Set(), targets: new Set(), boxes: new Set(), player: null };
  rows.forEach((row, y) => {
    for (let x = 0; x < w; x++) {
      const c = row[x] ?? ' ';
      const k = y * w + x;
      if (c === '#') lv.walls.add(k);
      if (c === '.' || c === '*' || c === '+') lv.targets.add(k);
      if (c === '$' || c === '*') lv.boxes.add(k);
      if (c === '@' || c === '+') lv.player = k;
    }
  });
  return lv;
}

// Floor tiles reachable from the player; everything else outside the walls stays blank.
function computeInside(lv) {
  const inside = new Set([lv.player]);
  const stack = [lv.player];
  while (stack.length) {
    const k = stack.pop();
    const x = k % lv.w, y = (k / lv.w) | 0;
    for (const [dx, dy] of Object.values(DIRS)) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= lv.w || ny >= lv.h) continue;
      const nk = ny * lv.w + nx;
      if (inside.has(nk) || lv.walls.has(nk)) continue;
      inside.add(nk);
      stack.push(nk);
    }
  }
  return inside;
}

function loadLevel(i) {
  i = Math.max(0, Math.min(LEVELS.length - 1, i));
  save.current = i;
  persist();
  const lv = parse(LEVELS[i]);
  level = { index: i, w: lv.w, h: lv.h, inside: computeInside(lv) };
  walls = lv.walls;
  targets = lv.targets;
  boxes = lv.boxes;
  player = lv.player;
  history = [];
  moves = 0;
  pushes = 0;
  won = false;
  slide = pop = null;
  particles = [];
  clearTimeout(winTimer);
  introT0 = REDUCED ? 0 : now();
  $('win').hidden = true;
  updateStats();
  resize();
  kick(); // run the intro fade; resize() alone only draws one frame
}

function tryMove(dirName) {
  if (won) return;
  const [dx, dy] = DIRS[dirName];
  const x = player % level.w, y = (player / level.w) | 0;
  const nk = (y + dy) * level.w + (x + dx);
  if (walls.has(nk)) return;
  let pushed = null;
  if (boxes.has(nk)) {
    const bk = (y + 2 * dy) * level.w + (x + 2 * dx);
    if (walls.has(bk) || boxes.has(bk)) return;
    pushed = { from: nk, to: bk };
  }
  history.push({ player, pushed });
  startSlide(player, pushed);
  if (pushed) {
    boxes.delete(pushed.from);
    boxes.add(pushed.to);
    pushes++;
    if (targets.has(pushed.to) && !targets.has(pushed.from)) pop = { t0: now(), k: pushed.to };
  }
  player = nk;
  moves++;
  updateStats();
  kick();
  if ([...boxes].every((b) => targets.has(b))) win();
}

function startSlide(pFrom, pushed) {
  slide = MOVE_MS ? { t0: now(), pFrom, bFrom: pushed?.from ?? null, bTo: pushed?.to ?? null } : null;
}

function undo() {
  if (won || !history.length) return;
  const h = history.pop();
  startSlide(player, h.pushed && { from: h.pushed.to, to: h.pushed.from });
  if (h.pushed) {
    boxes.delete(h.pushed.to);
    boxes.add(h.pushed.from);
    pushes--;
  }
  player = h.player;
  moves--;
  updateStats();
  kick();
}

function spawnConfetti() {
  const colors = ['#ffb547', '#5ed39a', '#5aa9ff', '#ff7b9c', '#e8ebf3'];
  const cx = canvas.clientWidth / 2, cy = canvas.clientHeight / 2;
  for (let i = 0; i < 90; i++) {
    const a = Math.random() * Math.PI * 2, v = 120 + Math.random() * 380;
    particles.push({
      x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 150,
      rot: Math.random() * 6, vr: (Math.random() - 0.5) * 14,
      size: 4 + Math.random() * 5, color: colors[i % colors.length], t0: now(), life: 1100 + Math.random() * 600,
    });
  }
}

function win() {
  won = true;
  const prev = save.best[level.index];
  const isBest = prev == null || moves < prev;
  if (isBest) { save.best[level.index] = moves; persist(); }
  updateStats();
  $('win-text').textContent =
    `${moves} moves, ${pushes} pushes.` + (isBest ? (prev == null ? '' : ' New best!') : ` Best: ${prev}.`);
  $('win-next').hidden = level.index >= LEVELS.length - 1;
  if (!REDUCED) spawnConfetti();
  kick();
  winTimer = setTimeout(() => {
    $('win').hidden = false;
    $(level.index >= LEVELS.length - 1 ? 'win-again' : 'win-next').focus();
  }, REDUCED ? 0 : 700);
}

function setStat(id, v) {
  const el = $(id);
  if (el.textContent === String(v)) return;
  el.textContent = v;
  el.classList.remove('bump');
  void el.offsetWidth; // restart the CSS animation
  el.classList.add('bump');
}

function updateStats() {
  $('level-num').textContent = `${level.index + 1} / ${LEVELS.length}`;
  setStat('moves', moves);
  setStat('pushes', pushes);
  const b = save.best[level.index];
  $('best').textContent = b == null ? '–' : b;
  $('undo').disabled = !history.length || won;
}

// ---------- rendering ----------
function resize() {
  const stage = $('stage');
  const maxW = stage.clientWidth;
  const maxH = stage.clientHeight;
  tile = Math.max(12, Math.min(64, Math.floor(Math.min(maxW / level.w, maxH / level.h))));
  const dpr = window.devicePixelRatio || 1;
  const cw = tile * level.w, ch = tile * level.h;
  canvas.style.width = cw + 'px';
  canvas.style.height = ch + 'px';
  canvas.width = cw * dpr;
  canvas.height = ch * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  draw();
}

function kick() {
  if (!raf) raf = requestAnimationFrame(frame);
}

function frame() {
  raf = 0;
  const t = now();
  if (slide && t - slide.t0 >= MOVE_MS) slide = null;
  if (pop && t - pop.t0 >= 300) pop = null;
  particles = particles.filter((p) => t - p.t0 < p.life);
  draw();
  if (slide || pop || particles.length || t - introT0 < 400) kick();
}

const cellX = (k) => (k % level.w) * tile;
const cellY = (k) => ((k / level.w) | 0) * tile;

function draw() {
  const t = tile;
  const tNow = now();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  const intro = Math.min(1, (tNow - introT0) / 400);
  if (intro < 1) {
    const e = ease(intro);
    ctx.globalAlpha = e;
    ctx.translate(canvas.clientWidth / 2, canvas.clientHeight / 2);
    ctx.scale(0.92 + 0.08 * e, 0.92 + 0.08 * e);
    ctx.translate(-canvas.clientWidth / 2, -canvas.clientHeight / 2);
  }
  for (let y = 0; y < level.h; y++) {
    for (let x = 0; x < level.w; x++) {
      const k = y * level.w + x;
      const px = x * t, py = y * t;
      if (walls.has(k)) {
        ctx.fillStyle = '#3a4156';
        ctx.fillRect(px, py, t, t);
        ctx.fillStyle = '#4b546e';
        ctx.fillRect(px + 2, py + 2, t - 4, t / 2 - 3);
        ctx.fillStyle = '#2b3042';
        ctx.fillRect(px + 2, py + t / 2 + 1, t - 4, t / 2 - 3);
      } else if (level.inside.has(k)) {
        ctx.fillStyle = (x + y) % 2 ? '#222838' : '#1f2433';
        ctx.fillRect(px, py, t, t);
      }
      if (targets.has(k)) {
        ctx.fillStyle = '#ffb547';
        ctx.beginPath();
        ctx.arc(px + t / 2, py + t / 2, t * 0.14, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const sp = slide ? ease(Math.min(1, (tNow - slide.t0) / MOVE_MS)) : 1;
  for (const k of boxes) {
    let x = cellX(k), y = cellY(k);
    if (slide && k === slide.bTo) {
      x = cellX(slide.bFrom) + (x - cellX(slide.bFrom)) * sp;
      y = cellY(slide.bFrom) + (y - cellY(slide.bFrom)) * sp;
    }
    const on = targets.has(k);
    ctx.save();
    if (pop && pop.k === k) {
      const s = 1 + 0.25 * Math.sin(Math.PI * Math.min(1, (tNow - pop.t0) / 300));
      ctx.translate(x + t / 2, y + t / 2);
      ctx.scale(s, s);
      ctx.translate(-(x + t / 2), -(y + t / 2));
    }
    const m = t * 0.1;
    ctx.fillStyle = on ? '#3fae7c' : '#b9783a';
    ctx.fillRect(x + m, y + m, t - 2 * m, t - 2 * m);
    ctx.strokeStyle = on ? '#2a7d57' : '#7d4c1d';
    ctx.lineWidth = Math.max(2, t * 0.07);
    ctx.strokeRect(x + m * 1.8, y + m * 1.8, t - 3.6 * m, t - 3.6 * m);
    ctx.beginPath();
    ctx.moveTo(x + m * 1.8, y + m * 1.8);
    ctx.lineTo(x + t - m * 1.8, y + t - m * 1.8);
    ctx.moveTo(x + t - m * 1.8, y + m * 1.8);
    ctx.lineTo(x + m * 1.8, y + t - m * 1.8);
    ctx.stroke();
    ctx.restore();
  }
  let px = cellX(player) + t / 2, py = cellY(player) + t / 2;
  if (slide) {
    px = cellX(slide.pFrom) + t / 2 + (px - cellX(slide.pFrom) - t / 2) * sp;
    py = cellY(slide.pFrom) + t / 2 + (py - cellY(slide.pFrom) - t / 2) * sp;
  }
  ctx.fillStyle = '#5aa9ff';
  ctx.beginPath();
  ctx.arc(px, py, t * 0.33, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0d1b2e';
  for (const ex of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(px + ex * t * 0.11, py - t * 0.05, t * 0.045, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  for (const p of particles) {
    const s = (tNow - p.t0) / 1000;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - (tNow - p.t0) / p.life);
    ctx.translate(p.x + p.vx * s, p.y + p.vy * s + 500 * s * s);
    ctx.rotate(p.rot + p.vr * s);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    ctx.restore();
  }
}

// ---------- level select ----------
function openLevels() {
  const grid = $('level-grid');
  grid.replaceChildren();
  LEVELS.forEach((_, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = i + 1;
    if (save.best[i] != null) { b.classList.add('solved'); b.title = `Best: ${save.best[i]} moves`; }
    if (i === level.index) b.classList.add('current');
    b.addEventListener('click', () => { $('levels').hidden = true; loadLevel(i); });
    grid.append(b);
  });
  $('levels').hidden = false;
}

// ---------- input ----------
const KEYS = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right',
};
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (!$('levels').hidden) { if (e.key === 'Escape') $('levels').hidden = true; return; }
  if (!$('win').hidden) {
    if (e.key === 'Enter' || e.key === ' ') return; // let focused button handle it
    if (e.key === 'r' || e.key === 'R') loadLevel(level.index);
    return;
  }
  const dir = KEYS[e.key];
  if (dir) { e.preventDefault(); tryMove(dir); }
  else if (e.key === 'z' || e.key === 'Z' || e.key === 'Backspace') { e.preventDefault(); undo(); }
  else if (e.key === 'r' || e.key === 'R') loadLevel(level.index);
});

const dirOf = (dx, dy) => (Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));

// Touch / pen / mouse on the board:
//  - drag: one step per tile-ish of finger travel, so a long drag walks several steps
//  - tap: one step toward the tapped side of the player
let drag = null;
canvas.addEventListener('pointerdown', (e) => {
  if (!e.isPrimary) return;
  canvas.setPointerCapture(e.pointerId);
  drag = { x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, moved: false };
});
canvas.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  const step = Math.max(24, tile * 0.7);
  if (Math.max(Math.abs(dx), Math.abs(dy)) < step) return;
  drag.moved = true;
  drag.x = e.clientX;
  drag.y = e.clientY;
  tryMove(dirOf(dx, dy));
});
canvas.addEventListener('pointerup', (e) => {
  const d = drag;
  drag = null;
  if (!d || d.moved) return;
  if (Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > 12) return;
  const r = canvas.getBoundingClientRect();
  const dx = e.clientX - (r.left + cellX(player) + tile / 2);
  const dy = e.clientY - (r.top + cellY(player) + tile / 2);
  if (Math.hypot(dx, dy) < tile * 0.4) return; // tapped the player itself
  tryMove(dirOf(dx, dy));
});
canvas.addEventListener('pointercancel', () => { drag = null; });

// D-pad: press to step, hold to repeat
let holdTimer = 0, holdInterval = 0;
function stopHold() { clearTimeout(holdTimer); clearInterval(holdInterval); holdTimer = holdInterval = 0; }
document.querySelectorAll('.dpad [data-dir]').forEach((b) => {
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    stopHold();
    tryMove(b.dataset.dir);
    holdTimer = setTimeout(() => { holdInterval = setInterval(() => tryMove(b.dataset.dir), 130); }, 300);
  });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, stopHold);
  b.addEventListener('contextmenu', (e) => e.preventDefault());
});
window.addEventListener('blur', stopHold);
$('undo').addEventListener('click', undo);
$('restart').addEventListener('click', () => loadLevel(level.index));
$('levels-btn').addEventListener('click', openLevels);
$('levels-close').addEventListener('click', () => { $('levels').hidden = true; });
$('win-again').addEventListener('click', () => loadLevel(level.index));
$('win-next').addEventListener('click', () => loadLevel(level.index + 1));
// Observe the stage itself: covers rotation, iOS toolbar show/hide and split-screen resizes.
new ResizeObserver(() => level && resize()).observe($('stage'));

loadLevel(save.current);
