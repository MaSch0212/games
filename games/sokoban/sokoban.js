import { search } from './solver.js';
import { parseLevel, step, isWon, stateKey, pressedPlates, starsFor, starLimits, K, DIR_LIST } from './engine.js';

const STORE_KEY = 'games.sokoban.v2';
const ICON = '../../shared/icons.svg';
const $ = (id) => document.getElementById(id);
const canvas = $('board');
let ctx = canvas.getContext('2d'); // reassigned briefly when drawing tutorial illustrations

// ---------- colours ----------
const BOX = [['#b9783a', '#7d4c1d'], ['#d9505e', '#8f2633'], ['#3f8cf0', '#1f5aa8'], ['#9b6cf2', '#5f3bb0']];
const ID_COL = ['#ffb547', '#38d0e0', '#ff7eb6'];

// ---------- persistence ----------
function loadSave() {
  try {
    const s = JSON.parse(localStorage.getItem(STORE_KEY));
    if (s && typeof s === 'object') return { current: s.current || null, best: s.best || {}, flawless: s.flawless || {}, seen: Array.isArray(s.seen) ? s.seen : [] };
  } catch { /* ignore */ }
  return { current: null, best: {}, flawless: {}, seen: [] };
}
const save = loadSave();
function persist() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(save)); } catch { /* storage unavailable */ }
}

// ---------- small helpers ----------
function starsHTML(n, big = false) {
  let h = '';
  for (let i = 0; i < 3; i++) {
    h += `<svg class="star${i < n ? ' on' : ''}" style="--n:${i}" aria-hidden="true"><use href="${ICON}#star"/></svg>`;
  }
  return h;
}
const badgeHTML = () => `<svg class="badge" role="img" aria-label="Flawless"><use href="${ICON}#badge-check"/></svg>`;
const isDone = (lv) => save.best[lv.id] != null;
// A level is playable once every level before it has been completed.
function maxUnlocked() {
  let i = 0;
  while (i < LEVELS.length - 1 && isDone(LEVELS[i])) i++;
  return i;
}
const starsOf = (def) => (save.best[def.id] == null ? 0 : starsFor(save.best[def.id], def.par));

// ---------- game state ----------
let LEVELS = [];
let index = 0, def, L, S, history, moves, won, tile, inside;
let usedUndo = false; // set when undo is used in this attempt; restart or a new level clears it

// ---------- animation state ----------
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const MOVE_MS = REDUCED ? 0 : 110;
let anim = null;       // { t0, dur, total, pFrom, pWalk, pEnd, tele, box }
let pop = null;        // { t0, k }
let introT0 = 0;
let particles = [];
let winTimer = 0;
let raf = 0;
const now = () => performance.now();
const ease = (p) => 1 - Math.pow(1 - p, 3);
const clamp01 = (v) => Math.max(0, Math.min(1, v));

function computeInside() {
  const seeds = [S.p, ...S.bp];
  for (let i = 0; i < L.n; i++) if (L.kind[i] === K.TELE) seeds.push(i);
  const set = new Set(seeds);
  const stack = [...seeds];
  while (stack.length) {
    const k = stack.pop();
    const x = k % L.w, y = (k / L.w) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= L.w || ny >= L.h) continue;
      const nk = ny * L.w + nx;
      if (!set.has(nk) && L.kind[nk] !== K.WALL) { set.add(nk); stack.push(nk); }
    }
  }
  return set;
}

function loadLevel(i) {
  index = Math.max(0, Math.min(maxUnlocked(), i));
  def = LEVELS[index];
  L = parseLevel(def.rows);
  S = L.start;
  inside = computeInside();
  history = [];
  moves = 0;
  usedUndo = false;
  won = false;
  anim = pop = null;
  particles = [];
  clearTimeout(winTimer);
  clearTimeout(checkTimer);
  levelToken++;
  verdicts.clear();
  verdicts.set(stateKey(S), 'ok'); // every shipped level is verified solvable
  stuck = false;
  $('stuck').hidden = true;
  $('diff').hidden = $('goal').hidden = false;
  $('undo').classList.remove('alert');
  worker?.postMessage({ type: 'init', lvl: levelToken, rows: def.rows });
  save.current = def.id;
  persist();
  introT0 = REDUCED ? 0 : now();
  $('win').hidden = true;
  updateHUD();
  resize();
  kick();
  const fresh = ['basic', ...L.mech].filter((f) => !save.seen.includes(f));
  if (fresh.length) showTutorial(fresh);
}

// ---------- stuck detection ----------
// After every move the current state is checked for solvability: instantly for the obvious dead corners,
// otherwise by a full search in a web worker. A level is only declared stuck when the search has
// exhausted every reachable state (a proof), never on a guess.
let worker = null, workerFailed = false;
try { worker = new Worker(new URL('./stuck-worker.js', import.meta.url), { type: 'module' }); }
catch { worker = null; }
let stuck = false, checkTimer = 0, checkId = 0, levelToken = 0;
const verdicts = new Map(); // state key -> 'ok' | 'stuck' | 'unknown' (per level)

if (worker) {
  worker.onmessage = (e) => {
    const m = e.data;
    if (m.lvl !== levelToken) return;
    verdicts.set(m.key, m.result);
    if (m.key === stateKey(S)) setStuck(m.result === 'stuck');
  };
  worker.onerror = () => { worker = null; };
}

// A box in a corner can never move again. Only valid on levels without special tiles.
function cornerDead(st) {
  if (L.mech.length) return false;
  const wall = (x, y) => x < 0 || y < 0 || x >= L.w || y >= L.h || L.kind[y * L.w + x] === K.WALL;
  for (let i = 0; i < st.bp.length; i++) {
    const k = st.bp[i], x = k % L.w, y = (k / L.w) | 0;
    if (L.target[k] === st.bc[i] + 1) continue;
    if ((wall(x - 1, y) || wall(x + 1, y)) && (wall(x, y - 1) || wall(x, y + 1))) return true;
  }
  return false;
}

function setStuck(v) {
  if (stuck === v) return;
  stuck = v;
  $('stuck').hidden = !v;
  $('diff').hidden = $('goal').hidden = v;
  $('undo').classList.toggle('alert', v);
  kick();
}

function checkStuck(parentWasStuck = false) {
  clearTimeout(checkTimer);
  if (won) { setStuck(false); return; }
  const key = stateKey(S);
  if (parentWasStuck) verdicts.set(key, 'stuck'); // anything reachable from a dead state is dead
  const known = verdicts.get(key);
  if (known) { setStuck(known === 'stuck'); return; }
  if (cornerDead(S)) { verdicts.set(key, 'stuck'); setStuck(true); return; }
  setStuck(false);
  if (!worker) return;
  const id = ++checkId, state = S, lvl = levelToken;
  checkTimer = setTimeout(() => worker?.postMessage({ type: 'check', lvl, id, key, state }), 120);
}

// Verdict for any state, computed on the spot if the worker has not reported it yet.
function verdictOf(st) {
  const key = stateKey(st);
  let v = verdicts.get(key);
  if (!v) {
    if (cornerDead(st)) v = 'stuck';
    else { const r = search(L, st, { maxStates: 300000 }); v = r.solvable ? 'ok' : r.exhausted ? 'stuck' : 'unknown'; }
    verdicts.set(key, v);
  }
  return v;
}

// Undo back to the most recent state that can still be solved.
function undoToSafe() {
  if (won) return;
  while (history.length && verdictOf(S) === 'stuck') { S = history.pop(); moves--; usedUndo = true; }
  anim = null;
  updateHUD();
  checkStuck();
  kick();
}

function tryMove(dirName) {
  if (won || !$('tutorial').hidden) return;
  const r = step(L, S, DIR_LIST.indexOf(dirName));
  if (!r) return;
  history.push(S);
  const ev = r.ev;
  const parentStuck = stuck;
  S = r.state;
  moves++;
  startAnim(ev);
  if (ev.box && !ev.box.consumed) {
    const t = L.target[ev.box.to];
    if (t && t - 1 === ev.box.color) pop = { t0: now(), k: ev.box.to };
  }
  updateHUD();
  kick();
  if (isWon(L, S)) win(); else checkStuck(parentStuck);
}

function startAnim(ev) {
  if (!MOVE_MS) { anim = null; return; }
  const dist = Math.max(
    Math.abs((ev.walkEnd % L.w) - (ev.from % L.w)) + Math.abs(((ev.walkEnd / L.w) | 0) - ((ev.from / L.w) | 0)),
    ev.box ? Math.abs((ev.box.to % L.w) - (ev.box.from % L.w)) + Math.abs(((ev.box.to / L.w) | 0) - ((ev.box.from / L.w) | 0)) : 0,
  );
  const dur = MOVE_MS * Math.min(3, 1 + (dist - 1) * 0.5);
  anim = { t0: now(), dur, total: dur + (ev.teleport ? 160 : 0), pFrom: ev.from, pWalk: ev.walkEnd, pEnd: ev.to, tele: ev.teleport, box: ev.box };
}

function undo() {
  if (won || !history.length) return;
  usedUndo = true;
  S = history.pop();
  moves--;
  anim = null;
  updateHUD();
  checkStuck();
  kick();
}

function win() {
  won = true;
  const prev = save.best[def.id];
  const isBest = prev == null || moves < prev;
  if (isBest) { save.best[def.id] = moves; persist(); }
  const stars = starsFor(moves, def.par);
  const flawless = !usedUndo && stars === 3;
  if (flawless && !save.flawless[def.id]) { save.flawless[def.id] = true; persist(); }
  $('win-stars').innerHTML = starsHTML(stars);
  $('win-badge').hidden = !flawless;
  const lim = starLimits(def.par);
  $('win-title').textContent = flawless ? 'Flawless!' : stars === 3 ? 'Perfect!' : stars === 2 ? 'Great job!' : 'Level complete!';
  $('win-dialog').dataset.stars = stars;
  $('win-moves').textContent = REDUCED ? moves : '0';
  $('win-best').textContent = def.par;
  $('win-goal').textContent = '≤ ' + lim.three;
  $('win-goal-stat').classList.toggle('ok', stars === 3);
  $('win-tag').hidden = !(isBest && prev != null);
  $('win-text').textContent = flawless ? 'No undo needed. Impressive!'
    : stars === 3 && !save.flawless[def.id] ? 'Solve it without undo for the Flawless badge.'
    : stars < 3 ? `Finish in ${lim.three} moves or fewer for 3 stars.` : '';
  const last = index >= LEVELS.length - 1;
  $('win-next').hidden = last;
  updateHUD();
  if (!REDUCED) spawnConfetti(stars);
  kick();
  winTimer = setTimeout(() => {
    $('win').hidden = false;
    $(last ? 'win-again' : 'win-next').focus();
    countUp($('win-moves'), moves);
  }, REDUCED ? 0 : 700);
}

// Counts a number up from 0 so the result feels earned.
function countUp(el, to, ms = 700) {
  if (REDUCED || to <= 1) { el.textContent = to; return; }
  const t0 = now();
  const tick = () => {
    const p = clamp01((now() - t0) / ms);
    el.textContent = Math.round(to * ease(p));
    if (p < 1) requestAnimationFrame(tick);
  };
  tick();
}

function spawnConfetti(stars) {
  const colors = ['#ffb547', '#5ed39a', '#5aa9ff', '#ff7b9c', '#e8ebf3'];
  const cx = canvas.clientWidth / 2, cy = canvas.clientHeight / 2;
  const n = 30 + stars * 30;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = 120 + Math.random() * 380;
    particles.push({
      x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 150,
      rot: Math.random() * 6, vr: (Math.random() - 0.5) * 14,
      size: 4 + Math.random() * 5, color: colors[i % colors.length], t0: now(), life: 1100 + Math.random() * 600,
    });
  }
}

function setStat(id, v) {
  const el = $(id);
  if (el.textContent === String(v)) return;
  el.textContent = v;
  el.classList.remove('bump');
  void el.offsetWidth; // restart the CSS animation
  el.classList.add('bump');
}

function updateHUD() {
  $('level-num').textContent = `${index + 1} / ${LEVELS.length}`;
  setStat('moves', moves);
  const b = save.best[def.id];
  $('best').textContent = b == null ? '–' : b;
  $('best-stars').innerHTML = b == null ? '' : starsHTML(starsOf(def)) + (save.flawless[def.id] ? badgeHTML() : '');
  const chip = $('diff');
  chip.dataset.tier = def.tier;
  chip.innerHTML = `${def.label} <span class="pips">${[1, 2, 3, 4, 5].map((i) => `<i class="pip${i <= def.tier ? ' on' : ''}"></i>`).join('')}</span>`;
  chip.title = `Difficulty ${def.score}/100`;
  const lim = starLimits(def.par);
  $('goal').innerHTML = `<svg class="i star on" aria-hidden="true"><use href="${ICON}#star"/></svg> ≤ ${lim.three} moves`;
  $('undo').disabled = !history.length || won;
  $('next').disabled = !isDone(def) || index >= LEVELS.length - 1;
}

// ---------- rendering ----------
function resize() {
  if (!L) return;
  const stage = $('stage');
  tile = Math.max(12, Math.min(64, Math.floor(Math.min(stage.clientWidth / L.w, stage.clientHeight / L.h))));
  const dpr = window.devicePixelRatio || 1;
  const cw = tile * L.w, ch = tile * L.h;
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
  if (anim && t - anim.t0 >= anim.total) anim = null;
  if (pop && t - pop.t0 >= 300) pop = null;
  particles = particles.filter((p) => t - p.t0 < p.life);
  draw();
  if (anim || pop || particles.length || t - introT0 < 400) kick();
}

const cellX = (k) => (k % L.w) * tile;
const cellY = (k) => ((k / L.w) | 0) * tile;
const lerp = (a, b, p) => a + (b - a) * p;

function drawWall(px, py, t) {
  ctx.fillStyle = '#3a4156';
  ctx.fillRect(px, py, t, t);
  ctx.fillStyle = '#4b546e';
  ctx.fillRect(px + 2, py + 2, t - 4, t / 2 - 3);
  ctx.fillStyle = '#2b3042';
  ctx.fillRect(px + 2, py + t / 2 + 1, t - 4, t / 2 - 3);
}

function drawIce(px, py, t, k) {
  ctx.fillStyle = (k % 2) ? '#2d5877' : '#2a5270';
  ctx.fillRect(px, py, t, t);
  ctx.strokeStyle = 'rgba(190, 235, 255, 0.55)';
  ctx.lineWidth = Math.max(1.5, t * 0.05);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(px + t * 0.2, py + t * 0.45); ctx.lineTo(px + t * 0.45, py + t * 0.2);
  ctx.moveTo(px + t * 0.5, py + t * 0.8); ctx.lineTo(px + t * 0.8, py + t * 0.5);
  ctx.stroke();
}

function drawArrow(px, py, t, dir) {
  ctx.save();
  ctx.translate(px + t / 2, py + t / 2);
  ctx.rotate([-Math.PI / 2, Math.PI / 2, Math.PI, 0][dir]);
  ctx.strokeStyle = 'rgba(143, 180, 255, 0.9)';
  ctx.lineWidth = Math.max(2, t * 0.09);
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-t * 0.22, 0); ctx.lineTo(t * 0.22, 0);
  ctx.moveTo(t * 0.04, -t * 0.2); ctx.lineTo(t * 0.24, 0); ctx.lineTo(t * 0.04, t * 0.2);
  ctx.stroke();
  ctx.restore();
}

function drawHole(px, py, t) {
  const cx = px + t / 2, cy = py + t / 2;
  const g = ctx.createRadialGradient(cx, cy, t * 0.05, cx, cy, t * 0.42);
  g.addColorStop(0, '#05070b'); g.addColorStop(0.8, '#0b0e15'); g.addColorStop(1, '#2a3042');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(cx, cy, t * 0.4, 0, Math.PI * 2); ctx.fill();
}

function drawFilled(px, py, t) {
  ctx.fillStyle = '#383e52';
  ctx.beginPath(); ctx.roundRect(px + t * 0.15, py + t * 0.15, t * 0.7, t * 0.7, t * 0.12); ctx.fill();
}

function drawPlate(px, py, t, id, pressed) {
  ctx.strokeStyle = ID_COL[id];
  ctx.fillStyle = ID_COL[id];
  ctx.lineWidth = Math.max(2, t * 0.07);
  ctx.globalAlpha = pressed ? 1 : 0.8;
  ctx.beginPath(); ctx.roundRect(px + t * 0.22, py + t * 0.22, t * 0.56, t * 0.56, t * 0.1); ctx.stroke();
  ctx.globalAlpha = pressed ? 0.85 : 0.18;
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawDoor(px, py, t, id, open) {
  const col = ID_COL[id];
  if (open) {
    ctx.strokeStyle = col;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = Math.max(2, t * 0.06);
    ctx.setLineDash([t * 0.14, t * 0.12]);
    ctx.strokeRect(px + t * 0.12, py + t * 0.12, t * 0.76, t * 0.76);
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    return;
  }
  ctx.fillStyle = '#242a3b';
  ctx.fillRect(px + 2, py + 2, t - 4, t - 4);
  ctx.fillStyle = col;
  for (let i = 0; i < 3; i++) ctx.fillRect(px + 4, py + t * (0.2 + i * 0.28), t - 8, t * 0.12);
}

function drawTele(px, py, t, id) {
  const cx = px + t / 2, cy = py + t / 2;
  const col = ID_COL[id % 3];
  ctx.strokeStyle = col;
  ctx.lineWidth = Math.max(2, t * 0.07);
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    ctx.globalAlpha = 1 - i * 0.28;
    ctx.beginPath();
    ctx.arc(cx, cy, t * (0.38 - i * 0.12), i * 1.1, i * 1.1 + Math.PI * 1.5);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawTarget(px, py, t, col) {
  const cx = px + t / 2, cy = py + t / 2;
  if (col === 0) {
    ctx.fillStyle = '#ffb547';
    ctx.beginPath(); ctx.arc(cx, cy, t * 0.14, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.strokeStyle = BOX[col][0];
    ctx.fillStyle = BOX[col][0];
    ctx.lineWidth = Math.max(2, t * 0.07);
    ctx.beginPath(); ctx.arc(cx, cy, t * 0.24, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 0.3;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

function drawBox(x, y, t, col, home, scale = 1, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  if (scale !== 1) {
    ctx.translate(x + t / 2, y + t / 2);
    ctx.scale(scale, scale);
    ctx.translate(-(x + t / 2), -(y + t / 2));
  }
  const m = t * 0.1;
  if (home) { ctx.shadowColor = '#5ed39a'; ctx.shadowBlur = t * 0.3; }
  ctx.fillStyle = BOX[col][0];
  ctx.fillRect(x + m, y + m, t - 2 * m, t - 2 * m);
  ctx.shadowBlur = 0;
  ctx.strokeStyle = home ? '#5ed39a' : BOX[col][1];
  ctx.lineWidth = Math.max(2, t * 0.07);
  ctx.strokeRect(x + m * 1.8, y + m * 1.8, t - 3.6 * m, t - 3.6 * m);
  ctx.beginPath();
  ctx.moveTo(x + m * 1.8, y + m * 1.8); ctx.lineTo(x + t - m * 1.8, y + t - m * 1.8);
  ctx.moveTo(x + t - m * 1.8, y + m * 1.8); ctx.lineTo(x + m * 1.8, y + t - m * 1.8);
  ctx.stroke();
  ctx.restore();
}

function drawPlayer(px, py, t, pScale = 1) {
  ctx.fillStyle = '#5aa9ff';
  ctx.beginPath();
  ctx.arc(px, py, t * 0.33 * pScale, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0d1b2e';
  for (const ex of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(px + ex * t * 0.11 * pScale, py - t * 0.05 * pScale, t * 0.045 * pScale, 0, Math.PI * 2);
    ctx.fill();
  }
}

function draw() {
  if (!L) return;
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
  const pr = pressedPlates(L, S);

  for (let y = 0; y < L.h; y++) {
    for (let x = 0; x < L.w; x++) {
      const k = y * L.w + x;
      const px = x * t, py = y * t;
      const kind = L.kind[k];
      if (kind === K.WALL) { drawWall(px, py, t); continue; }
      if (!inside.has(k)) continue;
      if (kind === K.ICE) drawIce(px, py, t, x + y);
      else {
        ctx.fillStyle = (x + y) % 2 ? '#222838' : '#1f2433';
        ctx.fillRect(px, py, t, t);
      }
      if (S.fl.includes(k)) drawFilled(px, py, t);
      else if (kind === K.HOLE) drawHole(px, py, t);
      else if (kind === K.ARROW) drawArrow(px, py, t, L.aux[k]);
      else if (kind === K.PLATE) drawPlate(px, py, t, L.aux[k], pr[L.aux[k]]);
      else if (kind === K.DOOR) drawDoor(px, py, t, L.aux[k], pr[L.aux[k]]);
      else if (kind === K.TELE) drawTele(px, py, t, L.aux[k]);
      if (L.target[k]) drawTarget(px, py, t, L.target[k] - 1);
    }
  }

  const sp = anim ? ease(clamp01((tNow - anim.t0) / anim.dur)) : 1;
  const mv = anim?.box;
  const matches = (k, col) => L.target[k] === col + 1;
  for (let i = 0; i < S.bp.length; i++) {
    const k = S.bp[i], col = S.bc[i];
    let x = cellX(k), y = cellY(k), scale = 1;
    if (mv && !mv.consumed && k === mv.to && col === mv.color) {
      x = lerp(cellX(mv.from), x, sp);
      y = lerp(cellY(mv.from), y, sp);
    }
    if (pop && pop.k === k) scale = 1 + 0.25 * Math.sin(Math.PI * clamp01((tNow - pop.t0) / 300));
    drawBox(x, y, t, col, matches(k, col), scale);
  }
  if (mv && mv.consumed) { // box falling into a hole
    const fall = clamp01((sp - 0.5) / 0.5);
    drawBox(lerp(cellX(mv.from), cellX(mv.to), sp), lerp(cellY(mv.from), cellY(mv.to), sp), t, mv.color, false, 1 - fall * 0.9, 1 - fall);
  }

  let px = cellX(S.p) + t / 2, py = cellY(S.p) + t / 2, pScale = 1;
  if (anim) {
    const walkDone = clamp01((tNow - anim.t0) / anim.dur);
    if (tNow - anim.t0 < anim.dur || !anim.tele) {
      const wx = cellX(anim.pWalk) + t / 2, wy = cellY(anim.pWalk) + t / 2;
      px = lerp(cellX(anim.pFrom) + t / 2, wx, sp);
      py = lerp(cellY(anim.pFrom) + t / 2, wy, sp);
      if (anim.tele) pScale = 1 - 0.7 * walkDone * walkDone;
    } else {
      pScale = ease(clamp01((tNow - anim.t0 - anim.dur) / 160)); // pop in at the other teleporter
    }
  }
  drawPlayer(px, py, t, pScale);
  if (stuck && !won) { // red wash and frame: this position can no longer be solved
    ctx.fillStyle = 'rgba(255, 70, 70, 0.10)';
    ctx.fillRect(0, 0, L.w * t, L.h * t);
    ctx.strokeStyle = '#ff5c5c';
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, L.w * t - 3, L.h * t - 3);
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

// ---------- tutorial ----------
// Every special tile type is explained the first time a level contains it ("basic" is shown on the very first level).
const FEATURES = {
  basic: {
    title: 'Push the boxes',
    text: 'Push every box onto a target dot. You can only push, never pull, and only one box at a time. Stuck? Undo or restart.',
    cols: 5, rows: 1,
    draw: (t) => { floorGrid(5, 1, t); drawTarget(t * 3, 0, t, 0); drawBox(t, 0, t, 0, false); drawPlayer(t * 0.5, t / 2, t); },
  },
  color: {
    title: 'Coloured boxes',
    text: 'A coloured box only counts on a target ring of the same colour. Plain boxes go on plain dots.',
    cols: 5, rows: 2,
    draw: (t) => {
      floorGrid(5, 2, t);
      drawBox(t, 0, t, 1, false); drawTarget(t * 3, 0, t, 1);
      drawBox(t, t, t, 2, false); drawTarget(t * 3, t, t, 2);
    },
  },
  ice: {
    title: 'Ice',
    text: 'Ice is slippery: once you step onto it you keep sliding until something stops you. Boxes you push onto ice slide too.',
    cols: 5, rows: 1,
    draw: (t) => {
      floorGrid(5, 1, t);
      for (const x of [1, 2, 3]) drawIce(x * t, 0, t, x);
      drawBox(t, 0, t, 0, false); drawPlayer(t * 0.5, t / 2, t);
      drawTarget(t * 4, 0, t, 0);
    },
  },
  arrow: {
    title: 'One-way arrows',
    text: 'Arrow tiles can only be entered and left in the direction of the arrow. This is true for you and for boxes.',
    cols: 5, rows: 1,
    draw: (t) => { floorGrid(5, 1, t); drawArrow(t, 0, t, 3); drawArrow(t * 2, 0, t, 3); drawArrow(t * 3, 0, t, 3); drawPlayer(t * 0.5, t / 2, t); },
  },
  tele: {
    title: 'Teleporters',
    text: 'Step onto a teleporter to jump to its twin. Boxes do not teleport, and a box standing on the exit blocks it.',
    cols: 5, rows: 1,
    draw: (t) => { floorGrid(5, 1, t); drawTele(0, 0, t, 0); drawTele(t * 4, 0, t, 0); drawPlayer(t / 2, t / 2, t); },
  },
  hole: {
    title: 'Holes',
    text: 'You cannot walk over a hole. Push a box into it: the box and the hole both disappear, leaving normal floor. There are spare boxes for this.',
    cols: 5, rows: 1,
    draw: (t) => { floorGrid(5, 1, t); drawBox(t, 0, t, 0, false); drawHole(t * 2, 0, t); drawPlayer(t * 0.5, t / 2, t); drawFilled(t * 4, 0, t); },
  },
  door: {
    title: 'Doors and plates',
    text: 'A door is open only while a box or you stand on the plate of the same colour. Park a box on the plate to keep the door open.',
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
      ctx.fillStyle = (x + y) % 2 ? '#2d3550' : '#283048';
      ctx.fillRect(x * t, y * t, t, t);
    }
  }
}

function drawIllustration(cv, feat) {
  const t = 46, dpr = window.devicePixelRatio || 1;
  cv.width = feat.cols * t * dpr;
  cv.height = feat.rows * t * dpr;
  cv.style.width = feat.cols * t + 'px';
  cv.style.height = feat.rows * t + 'px';
  const saved = ctx;
  ctx = cv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  feat.draw(t);
  ctx = saved;
}

let tutorialFeatures = [];
function showTutorial(ids, { review = false } = {}) {
  tutorialFeatures = ids;
  const body = $('tut-body');
  body.replaceChildren();
  $('tut-title').textContent = review ? 'How to play'
    : ids.length === 1 && ids[0] === 'basic' ? 'Welcome!'
    : ids.length === 1 ? 'New feature' : 'New features';
  for (const id of ids) {
    const f = FEATURES[id];
    const el = document.createElement('div');
    el.className = 'tut';
    el.innerHTML = `${review || ids.length === 1 ? '' : '<span class="new">New</span>'}<h3>${f.title}</h3><canvas></canvas><p></p>`;
    el.querySelector('p').textContent = f.text;
    body.append(el);
    drawIllustration(el.querySelector('canvas'), f);
  }
  $('tut-ok').textContent = review ? 'Close' : "Let's go";
  $('tutorial').hidden = false;
  $('tut-ok').focus();
}

function closeTutorial() {
  for (const id of tutorialFeatures) if (!save.seen.includes(id)) save.seen.push(id);
  persist();
  $('tutorial').hidden = true;
}

// ---------- level select ----------
function openLevels() {
  const list = $('level-list');
  list.replaceChildren();
  const unlocked = maxUnlocked();
  // consecutive levels with the same chapter name form one group
  const groups = [];
  LEVELS.forEach((lv, i) => {
    const last = groups[groups.length - 1];
    if (last && last.name === lv.chapter) last.idxs.push(i);
    else groups.push({ name: lv.chapter, idxs: [i] });
  });
  let currentBtn = null;
  for (const g of groups) {
    const done = g.idxs.filter((i) => isDone(LEVELS[i])).length;
    const h = document.createElement('h3');
    h.innerHTML = `<span>${g.name}</span><span>${done} / ${g.idxs.length}</span>`;
    const grid = document.createElement('div');
    grid.className = 'level-grid';
    for (const i of g.idxs) {
      const lv = LEVELS[i];
      const b = document.createElement('button');
      b.type = 'button';
      if (i > unlocked) {
        b.disabled = true;
        b.setAttribute('aria-label', `Level ${i + 1}, locked`);
        b.innerHTML = `<span>${i + 1}</span><svg class="i" aria-hidden="true"><use href="${ICON}#lock"/></svg>`;
      } else {
        const n = starsOf(lv);
        b.innerHTML = `<span>${i + 1}</span><span class="stars">${starsHTML(n)}</span>`;
        if (n) b.classList.add('done');
        if (save.flawless[lv.id]) { b.insertAdjacentHTML('beforeend', badgeHTML()); b.title = 'Flawless'; }
        b.addEventListener('click', () => { $('levels').hidden = true; loadLevel(i); });
      }
      if (i === index) { b.classList.add('current'); currentBtn = b; }
      grid.append(b);
    }
    list.append(h, grid);
  }
  $('levels').hidden = false;
  currentBtn?.scrollIntoView({ block: 'center' });
}

// ---------- input ----------
const KEYS = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right',
};
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || !L) return;
  if (!$('tutorial').hidden) { if (e.key === 'Escape') closeTutorial(); return; } // Enter/Space activate the focused button
  if (!$('levels').hidden) { if (e.key === 'Escape') $('levels').hidden = true; return; }
  if (!$('win').hidden) {
    if (e.key === 'Enter' || e.key === ' ') return; // let focused button handle it
    if (e.key === 'r' || e.key === 'R') loadLevel(index);
    return;
  }
  const dir = KEYS[e.key];
  if (dir) { e.preventDefault(); tryMove(dir); }
  else if (e.key === 'z' || e.key === 'Z' || e.key === 'Backspace') { e.preventDefault(); undo(); }
  else if (e.key === 'r' || e.key === 'R') loadLevel(index);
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
  const stepPx = Math.max(24, tile * 0.7);
  if (Math.max(Math.abs(dx), Math.abs(dy)) < stepPx) return;
  drag.moved = true;
  drag.x = e.clientX;
  drag.y = e.clientY;
  tryMove(dirOf(dx, dy));
});
canvas.addEventListener('pointerup', (e) => {
  const d = drag;
  drag = null;
  if (!d || d.moved || !L) return;
  if (Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > 12) return;
  const r = canvas.getBoundingClientRect();
  const dx = e.clientX - (r.left + cellX(S.p) + tile / 2);
  const dy = e.clientY - (r.top + cellY(S.p) + tile / 2);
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
$('stuck-undo').addEventListener('click', undoToSafe);
$('restart').addEventListener('click', () => loadLevel(index));
$('levels-btn').addEventListener('click', openLevels);
$('levels-close').addEventListener('click', () => { $('levels').hidden = true; });
$('win-again').addEventListener('click', () => loadLevel(index));
$('win-next').addEventListener('click', () => loadLevel(index + 1));
$('next').addEventListener('click', () => { if (isDone(def)) loadLevel(index + 1); });
$('help').addEventListener('click', () => showTutorial(['basic', ...L.mech], { review: true }));
$('tut-ok').addEventListener('click', closeTutorial);

// Observe the stage itself: covers rotation, iOS toolbar show/hide and split-screen resizes.
new ResizeObserver(resize).observe($('stage'));

// ---------- start ----------
try {
  const res = await fetch('levels.json');
  if (!res.ok) throw new Error(res.status + ' ' + res.statusText);
  LEVELS = (await res.json()).levels;
  const saved = LEVELS.findIndex((l) => l.id === save.current);
  loadLevel(saved >= 0 ? saved : 0);
} catch (e) {
  $('stage').textContent = 'Could not load levels.json (' + e.message + '). Serve this folder over HTTP instead of opening the file directly.';
}
