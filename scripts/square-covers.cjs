// Draws the small square covers for the home page's compact list on phones (web/public/covers/<game>-square.webp):
// not a crop of the big covers but scenes of their own, made for about 100 px: a few large pieces and Pim up close,
// drawn with each game's own art. Needs Playwright with a Chromium (CHROMIUM=<path> picks one of its own) and the dev
// server running (`pnpm dev`):
//   node scripts/square-covers.cjs web/public/covers
// Run it again after changing a game's drawing (web/src/<game>/game/paint.js or renderer.js).
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');

const S = 384; // pixels: about 3× the size the list shows them at

/** Runs in the page: the backdrop all three share, night blue with two glows of the game's colours and a few stars. */
function backdrop(ctx, S, warm, cool) {
  const bg = ctx.createLinearGradient(0, 0, 0, S); bg.addColorStop(0, '#222b4d'); bg.addColorStop(1, '#10131d');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, S, S);
  for (const [x, y, r, c] of [[S * 0.85, S * 0.12, S * 0.7, warm], [S * 0.05, S * 0.95, S * 0.75, cool]]) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
  }
  for (let i = 0; i < 26; i++) {
    const x = (Math.sin(i * 91.7) * 0.5 + 0.5) * S, y = (Math.sin(i * 47.3) * 0.5 + 0.5) * S;
    ctx.fillStyle = `rgba(255,255,255,${0.2 + 0.4 * ((i * 37) % 10) / 10})`; ctx.beginPath(); ctx.arc(x, y, 0.7 + (i % 3) * 0.5, 0, Math.PI * 2); ctx.fill();
  }
}

/** Runs in the page: a soft dark edge, so the picture sits in its rounded frame. */
function vignette(ctx, S) {
  const v = ctx.createRadialGradient(S / 2, S / 2, S * 0.38, S / 2, S / 2, S * 0.75); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.4)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, S, S);
}

/** Sokoban: Pim, happy, pushing a crate onto its glowing target, in a corner of a room seen close up. */
async function sokoban([S, backdropSrc, vignetteSrc]) {
  const backdrop = new Function(`return ${backdropSrc}`)(), vignette = new Function(`return ${vignetteSrc}`)();
  const P = await import('/src/sokoban/game/paint.js');
  const cv = document.createElement('canvas'); cv.width = cv.height = S;
  const ctx = cv.getContext('2d'); P.use(ctx); P.setClock(1650);
  backdrop(ctx, S, 'rgba(255, 170, 70, 0.3)', 'rgba(140, 90, 255, 0.32)');
  // three by three tiles and a wall along the top, the room running off the edges
  const map = ['#####', '#....', '#....', '#....'];
  const t = S / 3.35, rows = map.length, cols = map[0].length;
  ctx.save();
  ctx.translate(S / 2, S / 2 + t * 0.12); ctx.rotate(-0.08); ctx.translate(-2.75 * t, -2.35 * t);
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 20; ctx.fillStyle = '#10131c'; ctx.fillRect(0, 0, cols * t, rows * t); ctx.restore();
  const wall = (x, y) => map[y]?.[x] === '#';
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    if (wall(x, y)) continue;
    P.drawFloor(x * t, y * t, t, x, y);
    P.drawWallShadow(x * t, y * t, t, (wall(x, y - 1) ? 1 : 0) | (wall(x - 1, y) ? 4 : 0) | (wall(x + 1, y) ? 8 : 0));
  }
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (wall(x, y)) P.drawWall(x * t, y * t, t, (wall(x, y - 1) ? 1 : 0) | (wall(x, y + 1) ? 2 : 0) | (wall(x - 1, y) ? 4 : 0) | (wall(x + 1, y) ? 8 : 0));
  P.drawTarget(3 * t, 2 * t, t, 0);
  P.drawBox(2 * t, 1 * t, t, 2, false); // a blue one waiting up the room
  P.drawBox(3 * t, 2 * t, t, 0, true, 1, 1, 0.14); // landing on its target
  P.drawPlayer(2.4 * t, 2.5 * t, t, 1.05, { happy: true, lift: 0.18, sy: 1.08, sx: 0.95 });
  // the landing: a ring and sparkles
  ctx.strokeStyle = 'rgba(94, 211, 154, 0.6)'; ctx.lineWidth = t * 0.05; ctx.beginPath(); ctx.arc(3.5 * t, 2.5 * t, t * 0.64, 0, Math.PI * 2); ctx.stroke();
  const spark = (x, y, r, col) => { ctx.save(); ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = r; ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, q = i % 2 ? r * 0.3 : r; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } ctx.fill(); ctx.restore(); };
  for (const [dx, dy, r, c] of [[-0.5, -0.55, 0.15, '#ffe27a'], [0.62, -0.42, 0.12, '#ffffff'], [0.72, 0.25, 0.1, '#7ee8b5'], [0.1, -0.82, 0.11, '#ffe27a']]) spark((3.5 + dx) * t, (2.5 + dy) * t, r * t, c);
  // the push: motion lines behind Pim
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = t * 0.06; ctx.lineCap = 'round';
  for (const [y, l] of [[2.32, 0.32], [2.55, 0.46], [2.78, 0.28]]) { ctx.beginPath(); ctx.moveTo(1.85 * t, y * t); ctx.lineTo((1.85 - l) * t, y * t); ctx.stroke(); }
  ctx.restore();
  vignette(ctx, S);
  return cv.toDataURL('image/webp', 0.88);
}

/** Bubbles: a small board of big bubbles, the aim, the cannon and Pim beside it. */
async function bubbles([S, backdropSrc, vignetteSrc]) {
  const backdrop = new Function(`return ${backdropSrc}`)(), vignette = new Function(`return ${vignetteSrc}`)();
  const E = await import('/src/bubbles/core/engine.js');
  const { createRenderer } = await import('/src/bubbles/game/renderer.js');
  const def = { cols: 6, view: 6, low: 2, shots: 9, rows: ['112233', '41223', '4.153', '...5', '......'] };
  const L = E.loadLevel(def), st = E.initialState(L);
  st.cells[1 * L.W + 4] = E.FLY + 3; st.cells[0 * L.W + 5] = E.BOMB;
  document.body.innerHTML = '';
  const stage = document.createElement('div'); stage.style.cssText = 'position:fixed;left:0;top:0;width:520px;height:600px;display:flex;align-items:center;justify-content:center';
  const board = document.createElement('canvas'); stage.appendChild(board); document.body.appendChild(stage);
  const r = createRenderer(board, stage, L, { silent: true, follow: false });
  r.load({ ...st, top: 0, cur: 2, next: 4 });
  r.setAim(80);
  await new Promise((ok) => setTimeout(ok, 900)); // the first frames: the sprites, the idle sway
  const cv = document.createElement('canvas'); cv.width = cv.height = S;
  const ctx = cv.getContext('2d');
  backdrop(ctx, S, 'rgba(56, 208, 224, 0.28)', 'rgba(169, 124, 255, 0.34)');
  // the board filling the square, tilted a little, its walls running off the sides
  const k = Math.max(S * 1.0 / board.width, S * 0.9 / board.height);
  ctx.save();
  ctx.translate(S / 2, S / 2 + S * 0.03); ctx.rotate(-0.05); ctx.scale(k, k); ctx.translate(-board.width / 2, -board.height / 2);
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 18; ctx.fillStyle = '#141826'; ctx.fillRect(0, 0, board.width, board.height); ctx.restore();
  ctx.drawImage(board, 0, 0);
  ctx.restore();
  r.destroy?.();
  vignette(ctx, S);
  return cv.toDataURL('image/webp', 0.88);
}

/** Hive: a few big cells, some honey uncovered, a number, and Pim with the smoker on his ledge. */
async function hive([S, backdropSrc, vignetteSrc]) {
  const backdrop = new Function(`return ${backdropSrc}`)(), vignette = new Function(`return ${vignetteSrc}`)();
  const { parse } = await import('/src/hive/core/rules.js');
  const { newPlay } = await import('/src/hive/core/game.js');
  const { createRenderer } = await import('/src/hive/game/renderer.js');
  const def = { id: 'square', w: 4, h: 3, rows: ['.hhe', 'ehhe', '.eh.'], marks: ['....', 'n..n', '.n..'], lines: [], stars: [1, 0], par: 30 };
  const board = parse(def), play = newPlay(board);
  for (let c = 0; c < board.n; c++) play.open[c] = 1;
  play.open[1] = 0; // one still capped
  document.body.innerHTML = '';
  // a small stage drawn at a high pixel ratio (the page's, set for this scene): the cells and Pim larger, still sharp
  const css = Math.round(S / devicePixelRatio);
  const stage = document.createElement('div'); stage.style.cssText = `position:fixed;left:0;top:0;width:${css}px;height:${css}px`;
  const cvs = document.createElement('canvas'); cvs.style.cssText = 'width:100%;height:100%;display:block'; stage.appendChild(cvs); document.body.appendChild(stage);
  const r = createRenderer(cvs, stage, board, { sign: false }); // no honey sign: too small to read here
  r.load(play);
  await new Promise((ok) => setTimeout(ok, 1500)); // the first frames: the sprites, Pim's idle and a puff of smoke
  const cv = document.createElement('canvas'); cv.width = cv.height = S;
  const ctx = cv.getContext('2d');
  backdrop(ctx, S, 'rgba(255, 186, 60, 0.3)', 'rgba(169, 124, 255, 0.32)');
  ctx.drawImage(cvs, 0, 0, S, S);
  r.destroy();
  vignette(ctx, S);
  return cv.toDataURL('image/webp', 0.88);
}

(async () => {
  const out = process.argv[2] || 'web/public/covers';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
  const p = await (await b.newContext({ viewport: { width: 1000, height: 800 }, deviceScaleFactor: 1 })).newPage();
  await p.goto(process.env.DEV_URL || 'http://localhost:5173/');
  await p.evaluate(() => { localStorage.setItem('games.holidays', 'off'); localStorage.setItem('games.soundSetup', 'done'); localStorage.setItem('games.theme', 'dark'); });
  const args = [S, backdrop.toString(), vignette.toString()];
  // Hive's scene at a higher pixel ratio (see hive())
  const p2 = await (await b.newContext({ viewport: { width: 1000, height: 800 }, deviceScaleFactor: 1.6 })).newPage();
  await p2.goto(process.env.DEV_URL || 'http://localhost:5173/');
  await p2.evaluate(() => { localStorage.setItem('games.holidays', 'off'); localStorage.setItem('games.soundSetup', 'done'); localStorage.setItem('games.theme', 'dark'); });
  for (const [name, draw, page] of [['sokoban', sokoban, p], ['bubbles', bubbles, p], ['hive', hive, p2]]) {
    const p = page;
    await p.goto(process.env.DEV_URL || 'http://localhost:5173/'); await p.waitForTimeout(400);
    const url = await p.evaluate(draw, args);
    fs.writeFileSync(path.join(out, `${name}-square.webp`), Buffer.from(url.split(',')[1], 'base64'));
  }
  await b.close();
})();
