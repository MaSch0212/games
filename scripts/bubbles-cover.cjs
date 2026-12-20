// Draws the Bubbles cover for the home page (web/public/covers/bubbles.webp) with the game's own renderer: a board with
// its specials, the cannon and Pim, tilted on the night sky, with bubbles cut loose falling past it.
// Needs Playwright with a Chromium (not a dependency of this project; CHROMIUM=<path> picks a Chromium of its own) and
// the dev server running (`pnpm dev`):
//   node scripts/bubbles-cover.cjs web/public/covers/bubbles.webp
// Run it again after changing the drawing in web/src/bubbles/game/renderer.js.
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined }); const p = await (await b.newContext({ viewport: { width: 1300, height: 800 }, deviceScaleFactor: 1 })).newPage();
  await p.goto(process.env.DEV_URL || 'http://localhost:5173/');
  await p.evaluate(() => { localStorage.setItem('games.holidays', 'off'); localStorage.setItem('games.soundSetup', 'done'); localStorage.setItem('games.theme', 'dark'); });
  await p.goto(process.env.DEV_URL || 'http://localhost:5173/'); await p.waitForTimeout(400);
  await p.evaluate(async () => {
    const E = await import('/src/bubbles/core/engine.js');
    const { createRenderer } = await import('/src/bubbles/game/renderer.js');
    // the board: clumps of colour with a special or two of every kind the campaign teaches
    const rows = [
      '22113344556',
      '2211334455',
      '22S1335B456',
      '5513.344662',
      '55.3123.462',
      '5..1.226.2',
      '6.....2....',
    ];
    const def = { cols: 11, view: 9, low: 2, shots: 20, rows };
    const L0 = E.loadLevel(def);
    const st0 = E.initialState(L0);
    const put = (r, c, v) => { st0.cells[r * L0.W + c] = v; };
    put(0, 5, E.ICE + 3); put(1, 8, E.ROW + 5); put(0, 9, E.KEY + 6); put(3, 9, E.LOCK + 4);
    put(1, 1, E.FLY + 2); put(2, 9, E.FLY + 6); put(3, 5, E.FLY + 3); put(2, 4, E.PAINT); put(4, 1, E.CLEAR);
    put(4, 8, E.BOMB); put(5, 0, E.TURN + 1); put(3, 2, E.CHAM ? E.chameleon(1, 3) : 1);
    // a stage the size of the board's picture, off screen
    document.body.innerHTML = '';
    const stage = document.createElement('div'); stage.style.cssText = 'position:fixed;left:0;top:0;width:760px;height:600px;display:flex;align-items:center;justify-content:center';
    const cv = document.createElement('canvas'); stage.appendChild(cv); document.body.appendChild(stage);
    const r = createRenderer(cv, stage, L0, { silent: true, follow: false });
    r.load({ ...st0, top: 0, cur: 2, next: 4 });
    r.setAim(66);
    window.__board = cv; window.__L = L0;
  });
  await p.waitForTimeout(900); // the renderer's first frames: the sprites, the idle sway
  const url = await p.evaluate(async () => {
    const E = await import('/src/bubbles/core/engine.js');
    const board = window.__board, L = window.__L;
    const W = 1200, H = 675, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    // backdrop: night blue with warm and violet glows, as Sokoban's
    const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#1f2747'); bg.addColorStop(1, '#10131d');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    for (const [x, y, rr, c] of [[W * 0.85, H * 0.15, 420, 'rgba(56, 208, 224, 0.22)'], [W * 0.1, H * 0.95, 460, 'rgba(169, 124, 255, 0.3)'], [W * 0.45, H * 0.4, 520, 'rgba(80, 140, 255, 0.18)']]) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, rr); g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    for (let i = 0; i < 70; i++) { const x = (Math.sin(i * 91.7) * 0.5 + 0.5) * W, y = (Math.sin(i * 47.3) * 0.5 + 0.5) * H; ctx.fillStyle = `rgba(255,255,255,${0.15 + 0.35 * ((i * 37) % 10) / 10})`; ctx.beginPath(); ctx.arc(x, y, 0.8 + (i % 3) * 0.6, 0, Math.PI * 2); ctx.fill(); }
    // the board's units: the renderer's room is the board's width plus two walls, its height the view plus the floor
    const TH = 0.62 + L.view * E.RH + 1.8, unit = board.height / TH, TW = board.width / unit, wall = (TW - L.W) / 2;
    const cellAt = (i) => ({ x: (wall + E.cellX(L, i)) * unit, y: (0.62 + E.cellY(L, i)) * unit });
    const bw = board.width, bh = board.height, k = Math.min(1, 600 / bh);
    ctx.save();
    ctx.translate(W / 2, H / 2 + 10); ctx.rotate(-0.05); ctx.scale(k, k); ctx.translate(-bw / 2, -bh / 2);
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 60; ctx.shadowOffsetY = 30; ctx.fillStyle = '#10131c'; ctx.fillRect(0, 0, bw, bh); ctx.restore();
    ctx.drawImage(board, 0, 0);
    ctx.restore();
    // bubbles cut loose, falling past the board's right side: copies of bubbles drawn by the renderer
    const R = unit * 0.5 * k;
    const copy = (i, x, y, s, rot) => {
      const c = cellAt(i);
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha = 0.95;
      ctx.beginPath(); ctx.arc(0, 0, R * s, 0, Math.PI * 2); ctx.clip();
      ctx.drawImage(board, c.x - unit * 0.52, c.y - unit * 0.52, unit * 1.04, unit * 1.04, -R * s * 1.04, -R * s * 1.04, R * s * 2.08, R * s * 2.08);
      ctx.restore();
    };
    const at = (r, c) => r * L.W + c;
    for (const [i, x, y, s, rot] of [[at(0, 0), 1050, 140, 1.15, 0.4], [at(0, 3), 1110, 300, 0.95, -0.3], [at(0, 6), 990, 470, 1.25, 0.2], [at(1, 9), 150, 210, 1.1, -0.5], [at(0, 8), 90, 430, 0.9, 0.3], [at(1, 5), 200, 560, 1.0, 0.1]]) copy(i, x, y, s, rot);
    // sparkles where a group just popped
    const spark = (x, y, rr, col) => { ctx.save(); ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 14; ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, q = i % 2 ? rr * 0.3 : rr; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } ctx.fill(); ctx.restore(); };
    for (const [x, y, rr, c] of [[1000, 380, 12, '#ffe27a'], [1080, 210, 9, '#ffffff'], [140, 320, 11, '#9ccbff'], [230, 470, 8, '#ffe27a'], [1130, 520, 8, '#a8f3cc']]) spark(x, y, rr, c);
    const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, W * 0.7); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
    return cv.toDataURL('image/webp', 0.86);
  });
  fs.writeFileSync(process.argv[2], Buffer.from(url.split(',')[1], 'base64'));
  await require('./cover-square.cjs')(p, process.argv[2]); // and the small square one beside it
  await b.close();
})();
