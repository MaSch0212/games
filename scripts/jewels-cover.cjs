// Draws the Jewels cover for the home page with the game's own art: a tray full of jewels with Pim on its ledge, tilted
// on the sky, and large jewels flying past it. Dark, and light with a second argument.
// Needs Playwright with a Chromium (not a dependency of this project; CHROMIUM=<path> picks a Chromium of its own) and
// the dev server running (`pnpm dev`):
//   node scripts/jewels-cover.cjs web/public/covers/jewels.webp
//   node scripts/jewels-cover.cjs web/public/covers/jewels-light.webp light
// Run it again after changing the drawing in web/src/jewels/game/renderer.js or jewel-art.js.
const { chromium } = require('playwright'); const fs = require('fs');

/** Runs in the page (also pasted into a browser by hand): resolves to the cover as a webp data URL. */
async function drawCover(light) {
  // --- cover:start
  const { setTheme } = await import('/src/shared/theme.ts'); setTheme(light ? 'light' : 'dark');
  const { loadLevel, initialState } = await import('/src/jewels/core/engine.js');
  const { parseCell } = await import('/src/jewels/core/cells.js');
  const { createRenderer } = await import('/src/jewels/game/renderer.js');
  const { paintCell } = await import('/src/jewels/game/jewel-art.js');
  const L = loadLevel({ seed: 3, colors: 7, goals: { points: 1 }, rows: ['a.b.c.d.e.f.g.a.b.', 'c.d.bee.f.aug.b.c.', 'e.fef.g.P.b.c.d.e.', 'g.a.b.cbd.e.f.gea.', 'b.c.d.e.f.g.axb.c.'] });
  document.body.innerHTML = '';
  const stage = document.createElement('div'); stage.style.cssText = 'position:fixed;left:0;top:0;width:900px;height:640px;display:grid;place-items:center';
  const board = document.createElement('canvas'); stage.appendChild(board); document.body.appendChild(stage);
  const r = createRenderer(board, stage, L, { silent: true });
  r.load(initialState(L));
  await new Promise((ok) => setTimeout(ok, 700)); // the first frames
  const W = 1200, H = 675, TAU = Math.PI * 2, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  // the sky with a rose and a violet glow, as the other covers
  const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, light ? '#eaf1fd' : '#27244c'); bg.addColorStop(1, light ? '#fbeaf2' : '#11131f');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  for (const [x, y, rr, c] of light
    ? [[W * 0.9, H * 0.1, 480, 'rgba(255, 170, 205, 0.55)'], [W * 0.06, H * 0.95, 520, 'rgba(190, 170, 255, 0.55)']]
    : [[W * 0.9, H * 0.1, 480, 'rgba(255, 90, 150, 0.26)'], [W * 0.06, H * 0.95, 520, 'rgba(150, 110, 255, 0.34)'], [W * 0.5, H * 0.45, 560, 'rgba(90, 140, 255, 0.18)']]) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, rr); g.addColorStop(0, c); g.addColorStop(1, c.replace(/[\d.]+\)$/, '0)')); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  for (let i = 0; i < 70; i++) { const x = (Math.sin(i * 91.7) * 0.5 + 0.5) * W, y = (Math.sin(i * 47.3) * 0.5 + 0.5) * H; ctx.fillStyle = `rgba(255,255,255,${0.15 + 0.35 * ((i * 37) % 10) / 10})`; ctx.beginPath(); ctx.arc(x, y, 0.8 + (i % 3) * 0.6, 0, TAU); ctx.fill(); }

  // the tray, tilted
  const k = 820 / board.width;
  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.rotate(-0.05); ctx.scale(k, k);
  ctx.shadowColor = light ? 'rgba(60, 70, 120, 0.35)' : 'rgba(0, 0, 0, 0.6)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 26;
  ctx.drawImage(board, -board.width / 2, -board.height / 2);
  ctx.restore();
  r.destroy();

  // jewels flying past it: large, so their cut is seen
  const jewel = (text, x, y, rr, turn) => {
    const one = document.createElement('canvas'); one.width = one.height = Math.ceil(rr * 2.6);
    const g = one.getContext('2d'); g.translate(one.width / 2, one.width / 2); g.rotate(turn); g.scale(rr, rr); paintCell(g, parseCell(text));
    ctx.save(); ctx.shadowColor = light ? 'rgba(60, 70, 120, 0.4)' : 'rgba(0, 0, 0, 0.55)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 14;
    ctx.drawImage(one, x - one.width / 2, y - one.width / 2); ctx.restore();
  };
  for (const [text, x, y, rr, turn] of [['a.', 92, 176, 92, -0.3], ['e.', 170, 388, 58, 0.35], ['b.', 74, 556, 74, 0.25], ['f.', 1108, 128, 80, 0.3], ['c.', 1050, 330, 56, -0.35], ['d.', 1120, 520, 92, 0.2]]) jewel(text, x, y, rr, turn);
  const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, W * 0.7); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, light ? 'rgba(80,90,150,0.12)' : 'rgba(0,0,0,0.4)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  return cv.toDataURL('image/webp', 0.88);
  // --- cover:end
}

(async () => {
  // a pixel ratio of 2: the tray is drawn larger than it lands on the cover
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined }); const p = await (await b.newContext({ viewport: { width: 1300, height: 800 }, deviceScaleFactor: 2 })).newPage();
  await p.goto(process.env.DEV_URL || 'http://localhost:5173/');
  await p.evaluate(() => localStorage.setItem('games.holidays', 'off')); await p.reload(); // no outfit on Pim
  const url = await p.evaluate(drawCover, process.argv[3] === 'light');
  fs.writeFileSync(process.argv[2], Buffer.from(url.split(',')[1], 'base64'));
  await b.close();
})();
