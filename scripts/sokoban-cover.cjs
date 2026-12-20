// Draws the Sokoban cover for the home page (web/public/covers/sokoban.webp) with the game's own tile art.
// Needs Playwright with a Chromium (not a dependency of this project) and the dev server running (`pnpm dev`):
//   node scripts/sokoban-cover.cjs web/public/covers/sokoban.webp
// Run it again after changing the drawing in web/src/sokoban/game/paint.js.
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined }); const p = await (await b.newContext({ viewport: { width: 1300, height: 800 } })).newPage();
  await p.goto(process.env.DEV_URL || 'http://localhost:5173/');
  await p.evaluate(() => { localStorage.setItem('games.holidays', 'off'); localStorage.setItem('games.soundSetup', 'done'); localStorage.setItem('games.theme', 'dark'); });
  await p.goto(process.env.DEV_URL || 'http://localhost:5173/'); await p.waitForTimeout(400);
  const url = await p.evaluate(async () => {
    const P = await import('/src/sokoban/game/paint.js');
    const W = 1200, H = 675, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    document.body.innerHTML = ''; document.body.appendChild(cv);
    const ctx = cv.getContext('2d'); P.use(ctx); P.setClock(1650);
    // backdrop: night blue with warm and violet glows
    const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#1f2747'); bg.addColorStop(1, '#10131d');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    for (const [x, y, r, c] of [[W * 0.82, H * 0.2, 420, 'rgba(255, 170, 70, 0.28)'], [W * 0.1, H * 0.95, 460, 'rgba(140, 90, 255, 0.3)'], [W * 0.45, H * 0.4, 520, 'rgba(80, 140, 255, 0.18)']]) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    // stars in the sky
    for (let i = 0; i < 70; i++) { const x = (Math.sin(i * 91.7) * 0.5 + 0.5) * W, y = (Math.sin(i * 47.3) * 0.5 + 0.5) * H; ctx.fillStyle = `rgba(255,255,255,${0.15 + 0.35 * ((i * 37) % 10) / 10})`; ctx.beginPath(); ctx.arc(x, y, 0.8 + (i % 3) * 0.6, 0, Math.PI * 2); ctx.fill(); }
    // the room, tilted a little
    const map = [
      '############',
      '#T...#..k..#',
      '#.$..D..*..#',
      '#..*_.@$.o.#',
      '#~~~...>>>T#',
      '############'];
    const t = 80, rows = map.length, cols = map[0].length;
    ctx.save();
    ctx.translate(W / 2, H / 2 + 18); ctx.rotate(-0.07); ctx.translate(-cols * t / 2, -rows * t / 2);
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 60; ctx.shadowOffsetY = 30; ctx.fillStyle = '#10131c'; ctx.fillRect(0, 0, cols * t, rows * t); ctx.restore();
    const wall = (x, y) => map[y]?.[x] === '#';
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const c = map[y][x], X = x * t, Y = y * t;
      if (c === '#') continue;
      if (c === '~') P.drawIce(X, Y, t, x + y, (map[y][x - 1] === '~' ? 4 : 0) | (map[y][x + 1] === '~' ? 8 : 0)); else P.drawFloor(X, Y, t, x, y);
      P.drawWallShadow(X, Y, t, (wall(x, y - 1) ? 1 : 0) | (wall(x - 1, y) ? 4 : 0) | (wall(x + 1, y) ? 8 : 0));
    }
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (wall(x, y)) P.drawWall(x * t, y * t, t, (wall(x, y - 1) ? 1 : 0) | (wall(x, y + 1) ? 2 : 0) | (wall(x - 1, y) ? 4 : 0) | (wall(x + 1, y) ? 8 : 0));
    const at = (x, y) => [x * t, y * t];
    P.drawTele(...at(1, 1), t, 1); P.drawTele(...at(10, 4), t, 1);
    P.drawKey(...at(10, 1), t);
    P.drawDoor(...at(5, 2), t, 0, true);
    P.drawPlate(...at(4, 3), t, 0, true);
    for (let x = 7; x <= 9; x++) P.drawBelt(...at(x, 4), t, 3, x > 7 ? 3 : -1, x === 7, x === 9);
    P.drawTarget(...at(8, 2), t, 0); P.drawTarget(...at(9, 3), t, 0);
    P.drawBox(...at(2, 2), t, 2, false);
    P.drawBox(...at(4, 3), t, 0, false);
    P.drawBox(...at(3, 3), t, 1, false);
    P.drawBox(...at(8, 2), t, 0, true, 1, 1, 0.14);
    P.drawBox(...at(7, 3), t, 0, false);
    P.drawPlayer(6.5 * t, 3.5 * t, t, 1.05, { happy: true, lift: 0.18, sy: 1.08, sx: 0.95 });
    // sparkles round the box that just landed
    const spark = (x, y, r, col) => { ctx.save(); ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 14; ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, q = i % 2 ? r * 0.3 : r; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } ctx.fill(); ctx.restore(); };
    for (const [dx, dy, r, c] of [[-0.55, -0.5, 13, '#ffe27a'], [0.6, -0.45, 10, '#ffffff'], [0.75, 0.2, 8, '#7ee8b5'], [-0.7, 0.1, 7, '#ffe27a'], [0.1, -0.8, 9, '#ffe27a']]) spark((8.5 + dx) * t, (2.5 + dy) * t, r, c);
    ctx.strokeStyle = 'rgba(94, 211, 154, 0.5)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(8.5 * t, 2.5 * t, t * 0.62, 0, Math.PI * 2); ctx.stroke();
    // motion lines behind the player
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (const [y, l] of [[3.3, 0.35], [3.55, 0.5], [3.8, 0.3]]) { ctx.beginPath(); ctx.moveTo(5.95 * t, y * t); ctx.lineTo((5.95 - l) * t, y * t); ctx.stroke(); }
    ctx.restore();
    // confetti falling across the scene
    const cols2 = ['#ffb547', '#5ed39a', '#5aa9ff', '#ff7b9c', '#c58bff', '#e8ebf3'];
    for (let i = 0; i < 46; i++) {
      const x = (Math.sin(i * 12.9898) * 0.5 + 0.5) * W, y = (Math.sin(i * 78.233) * 0.5 + 0.5) * H * 0.55;
      ctx.save(); ctx.translate(x, y); ctx.rotate(i); ctx.fillStyle = cols2[i % 6]; ctx.globalAlpha = 0.85;
      if (i % 4 === 0) { ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill(); } else ctx.fillRect(-7, -3, 14, 6);
      ctx.restore();
    }
    // a gentle vignette
    const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, W * 0.7); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
    return cv.toDataURL('image/webp', 0.86);
  });
  fs.writeFileSync(process.argv[2], Buffer.from(url.split(',')[1], 'base64'));
  await require('./cover-square.cjs')(p, process.argv[2]); // and the small square one beside it
  await b.close();
})();
