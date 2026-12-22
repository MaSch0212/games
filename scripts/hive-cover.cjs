// Draws the Hive cover for the home page (web/public/covers/hive.webp) with the game's own art: a comb half uncovered,
// floating on the night sky as on the play page, and Pim running along a ledge in the corner with the bees behind them.
// Needs Playwright with a Chromium (not a dependency of this project; CHROMIUM=<path> picks a Chromium of its own) and
// the dev server running (`pnpm dev`):
//   node scripts/hive-cover.cjs web/public/covers/hive.webp
// Run it again after changing the drawing in web/src/hive/game/renderer.js or keeper.js.
const { chromium } = require('playwright'); const fs = require('fs');

/** Runs in the page (also pasted into a browser by hand): resolves to the cover as a webp data URL. */
async function drawCover() {
  // --- cover:start
  const { parse } = await import('/src/hive/core/rules.js');
  const { solve } = await import('/src/hive/core/solver.js');
  const { newPlay, stepOf } = await import('/src/hive/core/game.js');
  const { createRenderer } = await import('/src/hive/game/renderer.js');
  const { drawBee, drawHat, drawSmokerCan } = await import('/src/hive/game/keeper.js');
  const { drawPlayer, setDeco, use } = await import('/src/crates/game/paint.js');
  // a level of its own (it was in the campaign once), so the cover stays when the campaign changes
  const def = {
    w: 10, h: 7,
    rows: ['..........', '...e...h..', '..heeheeE.', '..ehh.e.HE', '...eHhH.he', '...Eheeehh', '....hehee.'],
    marks: ['..........', '...n......', '...qn.nan.', '..n...n.rn', '...nr....n', '...c.nnn..', '.....a.qn.'],
    lines: [[4, 2, 'sw', ''], [9, 4, 'sw', ''], [3, 5, 'se', ''], [3, 1, 's', '']],
  };
  const board = parse(def), play = newPlay(board), st = stepOf(board, solve(board));
  const last = Math.max(...st);
  for (let c = 0; c < board.n; c++) if (st[c] >= 0 && st[c] < last * 0.6) play.open[c] = 1;
  document.body.innerHTML = '';
  const stage = document.createElement('div'); stage.style.cssText = 'position:fixed;left:0;top:0;width:720px;height:640px';
  const cvs = document.createElement('canvas'); cvs.style.cssText = 'width:100%;height:100%;display:block'; stage.appendChild(cvs); document.body.appendChild(stage);
  const r = createRenderer(cvs, stage, board, { silent: true }); // silent: the comb alone, Pim is drawn below
  r.load(play);
  await new Promise((ok) => setTimeout(ok, 600)); // the first frames
  const W = 1200, H = 675, TAU = Math.PI * 2, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  // backdrop: night blue with warm honey and violet glows, as the other covers
  const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#222b4d'); bg.addColorStop(1, '#10131d');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  for (const [x, y, rr, c] of [[W * 0.61, H * 0.48, 580, 'rgba(255, 176, 60, 0.26)'], [W * 0.05, H * 0.9, 520, 'rgba(169, 124, 255, 0.32)']]) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, rr); g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  for (let i = 0; i < 70; i++) { const x = (Math.sin(i * 91.7) * 0.5 + 0.5) * W, y = (Math.sin(i * 47.3) * 0.5 + 0.5) * H; ctx.fillStyle = `rgba(255,255,255,${0.15 + 0.35 * ((i * 37) % 10) / 10})`; ctx.beginPath(); ctx.arc(x, y, 0.8 + (i % 3) * 0.6, 0, TAU); ctx.fill(); }

  // the comb, tilted, straight on the sky; larger than the frame, it runs out of it
  const k = 1110 / cvs.height;
  ctx.save();
  ctx.translate(824, 380); ctx.rotate(-0.05); ctx.scale(k, k);
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 22;
  ctx.drawImage(cvs, -cvs.width / 2, -cvs.height / 2);
  ctx.restore();
  r.destroy();

  // the vignette before Pim, who stands in front of it all
  const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, W * 0.7); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.45)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);

  // Pim's scene, drawn large and set small into the lower left corner: the comb is what the cover is about
  ctx.save(); ctx.translate(0, H); ctx.scale(0.58, 0.58); ctx.translate(0, -H);
  // the ledge: the game's wooden step
  const top = 588, end = 560;
  const wood = ctx.createLinearGradient(0, top, 0, H);
  wood.addColorStop(0, '#c48a47'); wood.addColorStop(0.18, '#9a6430'); wood.addColorStop(1, '#6e431c');
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 30; ctx.fillStyle = wood;
  ctx.beginPath(); ctx.roundRect(-20, top, end + 20, H - top + 30, [0, 16, 0, 0]); ctx.fill(); ctx.restore();
  ctx.fillStyle = 'rgba(255, 220, 160, 0.4)'; ctx.fillRect(0, top, end - 14, 4);
  ctx.strokeStyle = 'rgba(50, 25, 6, 0.4)'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(0, top + 46); ctx.lineTo(end, top + 46); ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 230, 190, 0.14)'; ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) { const y = top + 13 + i * 9; ctx.beginPath(); ctx.moveTo(12 + i * 40, y); ctx.quadraticCurveTo(end * 0.5, y + 5, end - 30 - i * 26, y); ctx.stroke(); }

  // the smoker at the ledge's end, puffing towards the comb
  const big = (x, y, s, draw) => { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); draw(); ctx.restore(); };
  for (const [x, y, rr, a] of [[494, 444, 10, 0.55], [510, 408, 17, 0.38], [490, 360, 25, 0.26], [512, 296, 33, 0.15]]) { ctx.fillStyle = `rgba(235, 235, 230, ${a})`; ctx.beginPath(); ctx.arc(x, y, rr, 0, TAU); ctx.fill(); }
  big(474, top + 2, 3, () => drawSmokerCan(ctx, 0, 0, 32));

  // Pim, running: off the ground, leaning into it, the hat along with them
  const R = 32, S = 3.7, lean = 0.2, lift = 0.3;
  // dust kicked up behind, and the lines of the run
  const dust = ctx.createLinearGradient(20, 0, 165, 0); dust.addColorStop(0, 'rgba(240, 222, 190, 0.12)'); dust.addColorStop(1, 'rgba(240, 222, 190, 0.6)');
  ctx.fillStyle = dust; ctx.beginPath(); // one shape: the puffs run into each other
  for (const [x, y, rr] of [[150, 577, 12], [122, 569, 20], [84, 559, 29], [44, 568, 20]]) { ctx.moveTo(x + rr, y); ctx.arc(x, y, rr, 0, TAU); }
  ctx.save(); ctx.clip(); ctx.fillRect(0, 0, 200, top); ctx.restore();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  for (const [x, y, l] of [[108, 392, 58], [84, 440, 74], [104, 488, 50]]) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - l, y); ctx.stroke(); }
  setDeco(null, null); use(ctx);
  big(248, top - R * S * 0.92, S, () => {
    const t = R / 0.33, sx = 0.97, sy = 1.05, ry = R * sy;
    drawPlayer(0, 0, t, 1, { happy: true, lookX: 0.75, lookY: -0.25, sx, sy, lift, tilt: lean });
    ctx.translate(0, R); ctx.rotate(lean); ctx.translate(0, -R); // the lean drawPlayer gives them, about the feet
    drawHat(ctx, 0, R - 2 * ry - lift * t, R);
  });

  // the bees after them, each with a dotted trail of its loops
  const chase = (x, y, s, a, loop) => {
    ctx.save(); ctx.strokeStyle = 'rgba(255, 226, 150, 0.5)'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.setLineDash([1, 11]);
    ctx.beginPath(); ctx.moveTo(x - s * 0.8, y); ctx.bezierCurveTo(...loop); ctx.stroke(); ctx.restore();
    drawBee(ctx, x, y, s, a);
    // (the renderer's bee is a few pixels: this size needs a head)
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillStyle = '#2a1d0e'; ctx.beginPath(); ctx.arc(s * 0.6, -s * 0.03, s * 0.19, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s * 0.66, -s * 0.09, s * 0.055, 0, TAU); ctx.fill(); ctx.restore();
  };
  chase(98, 270, 44, 0.25, [20, 200, -10, 330, -20, 180]);
  chase(172, 148, 36, 0.3, [100, 60, 60, 190, -20, 90]);
  chase(338, 92, 30, 0.1, [270, 30, 240, 130, 200, 40]);
  ctx.restore();
  chase(300, 262, 34, 0.15, [230, 190, 190, 330, 130, 280]);

  // sparkles around the comb
  const spark = (x, y, rr, col) => { ctx.save(); ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 14; ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, q = i % 2 ? rr * 0.3 : rr; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } ctx.fill(); ctx.restore(); };
  for (const [x, y, rr, c] of [[232, 118, 14, '#ffe27a'], [120, 226, 9, '#ffffff'], [404, 600, 10, '#ffe27a'], [1120, 70, 12, '#ffe27a']]) spark(x, y, rr, c);
  return cv.toDataURL('image/webp', 0.88);
  // --- cover:end
}

(async () => {
  // a pixel ratio of 2: the comb is drawn larger than it lands on the cover
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined }); const p = await (await b.newContext({ viewport: { width: 1300, height: 800 }, deviceScaleFactor: 2 })).newPage();
  await p.goto(process.env.DEV_URL || 'http://localhost:5173/');
  await p.evaluate(() => { localStorage.setItem('games.holidays', 'off'); localStorage.setItem('games.soundSetup', 'done'); localStorage.setItem('games.theme', 'dark'); });
  await p.goto(process.env.DEV_URL || 'http://localhost:5173/'); await p.waitForTimeout(400);
  const url = await p.evaluate(drawCover);
  fs.writeFileSync(process.argv[2], Buffer.from(url.split(',')[1], 'base64'));
  await b.close();
})();
