// Draws the Hive cover for the home page (web/public/covers/hive.webp) with the game's own renderer: a campaign board
// half uncovered, a line clue's spotlight on, Pim with the smoker, tilted on the night sky, with loose cells and bees.
// Needs Playwright with a Chromium (not a dependency of this project; CHROMIUM=<path> picks a Chromium of its own) and
// the dev server running (`pnpm dev`):
//   node scripts/hive-cover.cjs web/public/covers/hive.webp
// Run it again after changing the drawing in web/src/hive/game/renderer.js.
const { chromium } = require('playwright'); const fs = require('fs');

/** Runs in the page (also pasted into a browser by hand): resolves to the cover as a webp data URL. */
async function drawCover() {
  // --- cover:start
  const { parse } = await import('/src/hive/core/rules.js');
  const { solve } = await import('/src/hive/core/solver.js');
  const { newPlay, stepOf } = await import('/src/hive/core/game.js');
  const { createRenderer } = await import('/src/hive/game/renderer.js');
  const { LEVELS } = await import('/src/hive/levels.ts');
  const def = LEVELS.find((l) => l.chapter === 'challenge' && l.w === 14) ?? LEVELS[47];
  const board = parse(def), play = newPlay(board), st = stepOf(board, solve(board));
  const last = Math.max(...st);
  for (let c = 0; c < board.n; c++) if (st[c] >= 0 && st[c] < last * 0.45) play.open[c] = 1;
  document.body.innerHTML = '';
  const stage = document.createElement('div'); stage.style.cssText = 'position:fixed;left:0;top:0;width:760px;height:520px';
  const cvs = document.createElement('canvas'); cvs.style.cssText = 'width:100%;height:100%;display:block'; stage.appendChild(cvs); document.body.appendChild(stage);
  const r = createRenderer(cvs, stage, board, {});
  r.load(play);
  await new Promise((ok) => setTimeout(ok, 1500)); // the first frames: the sprites, Pim's idle and a puff of smoke
  const W = 1200, H = 675, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  // backdrop: night blue with warm honey and violet glows, as the other covers
  const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#1f2747'); bg.addColorStop(1, '#10131d');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  for (const [x, y, rr, c] of [[W * 0.85, H * 0.18, 420, 'rgba(255, 186, 60, 0.22)'], [W * 0.1, H * 0.95, 460, 'rgba(169, 124, 255, 0.28)'], [W * 0.45, H * 0.4, 520, 'rgba(255, 150, 40, 0.12)']]) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, rr); g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  for (let i = 0; i < 70; i++) { const x = (Math.sin(i * 91.7) * 0.5 + 0.5) * W, y = (Math.sin(i * 47.3) * 0.5 + 0.5) * H; ctx.fillStyle = `rgba(255,255,255,${0.15 + 0.35 * ((i * 37) % 10) / 10})`; ctx.beginPath(); ctx.arc(x, y, 0.8 + (i % 3) * 0.6, 0, Math.PI * 2); ctx.fill(); }
  const bw = cvs.width, bh = cvs.height, k = Math.min(1, 600 / bh, 1000 / bw);
  ctx.save();
  ctx.translate(W / 2, H / 2 + 8); ctx.rotate(-0.045); ctx.scale(k, k); ctx.translate(-bw / 2, -bh / 2);
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 60; ctx.shadowOffsetY = 30; ctx.fillStyle = '#1b130b'; ctx.beginPath(); ctx.roundRect(0, 0, bw, bh, 18); ctx.fill(); ctx.restore();
  ctx.beginPath(); ctx.roundRect(0, 0, bw, bh, 18); ctx.clip();
  ctx.drawImage(cvs, 0, 0);
  ctx.restore();
  // loose cells drifting past the sides: hexes of honey and wax, and bees
  const hex = (x, y, s, rot, top, mid, low) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    const g = ctx.createLinearGradient(-s, -s, s, s); g.addColorStop(0, top); g.addColorStop(0.55, mid); g.addColorStop(1, low);
    ctx.beginPath(); for (let i = 0; i < 6; i++) ctx.lineTo(Math.cos(i * Math.PI / 3) * s, Math.sin(i * Math.PI / 3) * s); ctx.closePath();
    ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 8; ctx.fillStyle = g; ctx.fill();
    ctx.shadowColor = 'transparent'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(90, 55, 10, 0.8)'; ctx.stroke(); ctx.restore();
  };
  const honey = ['#ffcf5a', '#f0a21b', '#b5650a'], wax = ['#f6e2a6', '#e7c46f', '#b98d3a'];
  for (const [x, y, s, rot, c] of [[1085, 150, 34, 0.3, honey], [1130, 330, 26, -0.2, wax], [1040, 500, 38, 0.15, honey], [110, 190, 30, -0.4, wax], [70, 420, 36, 0.25, honey], [170, 570, 24, 0.1, wax]]) hex(x, y, s, rot, ...c);
  const bee = (x, y, s, rot) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
    ctx.fillStyle = 'rgba(220, 240, 255, 0.7)'; ctx.beginPath(); ctx.ellipse(-3, -9, 6, 9, -0.5, 0, Math.PI * 2); ctx.ellipse(5, -9, 6, 9, 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffc43a'; ctx.beginPath(); ctx.ellipse(0, 0, 13, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2a1a0a'; ctx.fillRect(-5, -9, 4, 18); ctx.fillRect(3, -9, 4, 18);
    ctx.beginPath(); ctx.arc(12, -1, 4, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  };
  for (const [x, y, s, rot] of [[1000, 250, 1.6, -0.3], [1150, 440, 1.2, 0.4], [200, 320, 1.4, 0.2], [120, 520, 1.1, -0.5]]) bee(x, y, s, rot);
  const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, W * 0.7); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.45)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  r.destroy();
  return cv.toDataURL('image/webp', 0.86);
  // --- cover:end
}

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined }); const p = await (await b.newContext({ viewport: { width: 1300, height: 800 }, deviceScaleFactor: 1 })).newPage();
  await p.goto(process.env.DEV_URL || 'http://localhost:5173/');
  await p.evaluate(() => { localStorage.setItem('games.holidays', 'off'); localStorage.setItem('games.soundSetup', 'done'); localStorage.setItem('games.theme', 'dark'); });
  await p.goto(process.env.DEV_URL || 'http://localhost:5173/'); await p.waitForTimeout(400);
  const url = await p.evaluate(drawCover);
  fs.writeFileSync(process.argv[2], Buffer.from(url.split(',')[1], 'base64'));
  await require('./cover-square.cjs')(p, process.argv[2]); // and the small square one beside it
  await b.close();
})();
