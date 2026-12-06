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
let level, walls, targets, boxes, player, history, moves, pushes, won, tile, offX, offY;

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
  $('win').hidden = true;
  updateStats();
  resize();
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
  if (pushed) {
    boxes.delete(pushed.from);
    boxes.add(pushed.to);
    pushes++;
  }
  player = nk;
  moves++;
  updateStats();
  draw();
  if ([...boxes].every((b) => targets.has(b))) win();
}

function undo() {
  if (won || !history.length) return;
  const h = history.pop();
  if (h.pushed) {
    boxes.delete(h.pushed.to);
    boxes.add(h.pushed.from);
    pushes--;
  }
  player = h.player;
  moves--;
  updateStats();
  draw();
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
  $('win').hidden = false;
  $(level.index >= LEVELS.length - 1 ? 'win-again' : 'win-next').focus();
}

function updateStats() {
  $('level-num').textContent = `${level.index + 1} / ${LEVELS.length}`;
  $('moves').textContent = moves;
  $('pushes').textContent = pushes;
  const b = save.best[level.index];
  $('best').textContent = b == null ? '–' : b;
  $('undo').disabled = !history.length || won;
}

// ---------- rendering ----------
function resize() {
  const stage = $('stage');
  const maxW = stage.clientWidth;
  const maxH = Math.max(200, window.innerHeight - stage.getBoundingClientRect().top - 190);
  tile = Math.max(16, Math.min(64, Math.floor(Math.min(maxW / level.w, maxH / level.h))));
  const dpr = window.devicePixelRatio || 1;
  const cw = tile * level.w, ch = tile * level.h;
  canvas.style.width = cw + 'px';
  canvas.style.height = ch + 'px';
  canvas.width = cw * dpr;
  canvas.height = ch * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  draw();
}

function draw() {
  const t = tile;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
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
  for (const k of boxes) {
    const x = (k % level.w) * t, y = ((k / level.w) | 0) * t;
    const on = targets.has(k);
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
  }
  const px = (player % level.w) * t + t / 2, py = ((player / level.w) | 0) * t + t / 2;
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

let touch = null;
canvas.addEventListener('pointerdown', (e) => { touch = { x: e.clientX, y: e.clientY }; });
canvas.addEventListener('pointerup', (e) => {
  if (!touch) return;
  const dx = e.clientX - touch.x, dy = e.clientY - touch.y;
  touch = null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return;
  tryMove(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
});
canvas.addEventListener('pointercancel', () => { touch = null; });

document.querySelectorAll('.dpad [data-dir]').forEach((b) =>
  b.addEventListener('click', () => tryMove(b.dataset.dir)));
$('undo').addEventListener('click', undo);
$('restart').addEventListener('click', () => loadLevel(level.index));
$('levels-btn').addEventListener('click', openLevels);
$('levels-close').addEventListener('click', () => { $('levels').hidden = true; });
$('win-again').addEventListener('click', () => loadLevel(level.index));
$('win-next').addEventListener('click', () => loadLevel(level.index + 1));
window.addEventListener('resize', () => level && resize());

loadLevel(save.current);
