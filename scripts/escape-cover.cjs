// Draws the Escape covers for the home page (web/public/covers/escape.webp and escape-light.webp) with the game's own art:
// a field of blocks, one of them shooting out through its gate, and Pim cheering beside it.
// Needs Playwright with a Chromium (not a dependency of this project; CHROMIUM=<path> picks a Chromium of its own) and
// the dev server running (`pnpm dev`; DEV_URL=<url> for another address):
//   node scripts/escape-cover.cjs web/public/covers/escape.webp
//   node scripts/escape-cover.cjs web/public/covers/escape-light.webp light
// Run it again after changing the drawing in web/src/escape/game/paint.ts.

/** Runs in the page (also pasted into a browser by hand), in the theme that is set there: resolves to the cover as a webp data URL. */
async function drawCover() {
  // --- cover:start
  const { boundsOf, drawBlock, drawBoard, viewOfLayout } = await import('/src/escape/game/paint.ts');
  const { drawPlayer, setDeco, use } = await import('/src/crates/game/paint.js');
  const light = document.documentElement.dataset.theme === 'light';
  const W = 1200, H = 675, TAU = Math.PI * 2, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  // backdrop: the sky of the other covers, with a warm and a violet glow
  const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, light ? '#dfe9fb' : '#222b4d'); bg.addColorStop(1, light ? '#f6f1fb' : '#10131d');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  for (const [x, y, rr, c] of [[W * 0.64, H * 0.45, 580, light ? 'rgba(255, 150, 190, 0.32)' : 'rgba(240, 104, 159, 0.28)'], [W * 0.05, H * 0.9, 520, light ? 'rgba(169, 150, 255, 0.35)' : 'rgba(169, 124, 255, 0.32)']]) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, rr); g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  if (!light) for (let i = 0; i < 70; i++) { const x = (Math.sin(i * 91.7) * 0.5 + 0.5) * W, y = (Math.sin(i * 47.3) * 0.5 + 0.5) * H; ctx.fillStyle = `rgba(255,255,255,${0.15 + 0.35 * ((i * 37) % 10) / 10})`; ctx.beginPath(); ctx.arc(x, y, 0.8 + (i % 3) * 0.6, 0, TAU); ctx.fill(); }

  // the field, tilted, a little larger than the cover's right part
  const v = viewOfLayout({
    rows: ['##22######', '#.......##', '#.......##', '1........#', '1........4', '#........4', '##.......#', '#####33###'],
    blocks: ['..........', '.AAA.BBC..', '.D.EEB.C..', '..........', '...FFFHH..', '.II.FKKH..', '..IL.KK.M.', '..........'],
    kinds: ['A5', 'B3', 'C2k', 'D2', 'E4', 'F6', 'H4', 'I7', 'K2i3', 'L5', 'M3f7'], exits: [],
  });
  const t = 98, box = boundsOf(v);
  ctx.save();
  ctx.translate(790, 344); ctx.rotate(-0.06); ctx.translate(-(box.x + box.w / 2) * t, -(box.y + box.h / 2) * t);
  ctx.save(); ctx.shadowColor = light ? 'rgba(60, 70, 120, 0.35)' : 'rgba(0, 0, 0, 0.55)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 22;
  const board = document.createElement('canvas'); board.width = (v.W + 2) * t; board.height = (v.H + 2) * t;
  const g = board.getContext('2d'); g.translate(t, t); drawBoard(g, v, t);
  ctx.drawImage(board, -t, -t); ctx.restore();

  // the red block on its way out: lines of its run between it and the gate
  const by = 2.1 * t, bx = -2.75 * t;
  ctx.lineCap = 'round'; ctx.lineWidth = 9;
  for (const [y, from, l] of [[0.3, 0.15, 0.62], [0.78, 0.05, 0.4], [1.22, 0.1, 0.66], [1.72, 0.05, 0.45]]) { ctx.strokeStyle = light ? 'rgba(207, 53, 69, 0.4)' : 'rgba(255, 143, 143, 0.6)'; ctx.beginPath(); ctx.moveTo(bx + (2 + from) * t, by + y * t); ctx.lineTo(bx + (2 + from + l) * t, by + y * t); ctx.stroke(); }
  ctx.translate(bx, by); ctx.translate(t, t); ctx.rotate(-0.09); ctx.translate(-t, -t);
  drawBlock(ctx, { cells: [0, 1, 2, 3], color: 1, inner: 0, ice: 0, fuse: 0, axis: '', key: false, lock: false }, 2, t, { lift: 1 });
  ctx.restore();

  // Pim, in the air for joy
  setDeco(null, null); use(ctx);
  ctx.save(); ctx.translate(150, 574); ctx.scale(2.5, 2.5); drawPlayer(0, 0, 32 / 0.33, 1, { happy: true, lookX: 0.7, lookY: -0.5, sx: 0.96, sy: 1.06, lift: 0.16, tilt: 0.12 }); ctx.restore();

  // sparkles
  const spark = (x, y, rr, col) => { ctx.save(); ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = light ? 4 : 14; ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, q = i % 2 ? rr * 0.3 : rr; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } ctx.fill(); ctx.restore(); };
  const gold = light ? '#f0a81c' : '#ffe27a', pale = light ? '#ff8fb8' : '#ffffff';
  for (const [x, y, rr, c] of [[60, 90, 15, gold], [196, 130, 10, pale], [330, 88, 12, gold], [300, 590, 11, gold], [1150, 640, 12, pale]]) spark(x, y, rr, c);
  return cv.toDataURL('image/webp', 0.88);
  // --- cover:end
}

(async () => {
  const { chromium } = require('playwright'); const fs = require('fs');
  const [, , file, theme = 'dark'] = process.argv, url = process.env.DEV_URL || 'http://localhost:5173/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined }); const p = await b.newPage({ viewport: { width: 1300, height: 800 } });
  await p.goto(url);
  await p.evaluate((look) => { localStorage.setItem('games.holidays', 'off'); localStorage.setItem('games.soundSetup', 'done'); localStorage.setItem('games.theme', look); }, theme);
  await p.goto(url); await p.waitForTimeout(400);
  const cover = await p.evaluate(drawCover);
  fs.writeFileSync(file, Buffer.from(cover.split(',')[1], 'base64'));
  await b.close();
})();
