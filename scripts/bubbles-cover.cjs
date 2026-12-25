// Draws the Bubbles covers with the game's own art: the cannon shoots a bubble at a cluster of its colour.
//   node scripts/bubbles-cover.cjs web/public/covers/bubbles.webp
//   node scripts/bubbles-cover.cjs web/public/covers/bubbles-light.webp light
// What it needs: scripts/cover-kit.cjs. Run it again after changing the cannon in web/src/bubbles/game/renderer.js (its outline
// is written down here, to cut it out of the board) or web/src/bubbles/game/bubble-art.js.
const { run } = require('./cover-kit.cjs');

run(async (light) => {
  const E = await import('/src/bubbles/core/engine.js');
  const { COLS, FOOT, TOP, createRenderer, glyph } = await import('/src/bubbles/game/renderer.js');
  const { paintBubble } = await import('/src/bubbles/game/bubble-art.js');
  const { TAU, start, edged, spark, speed, done } = window.coverKit;
  const RED = 1, GOLD = 3, PURPLE = 5, AIM = 36;

  // the renderer draws a small board off the cover, so its cannon is large; it is loaded with gold, the shot is red
  const L = E.loadLevel({ cols: 5, view: 3, low: 2, shots: 9, rows: ['1....'] });
  document.body.innerHTML = '';
  const stage = document.createElement('div'); stage.style.cssText = 'position:fixed;left:0;top:0;width:1200px;height:780px;display:flex;align-items:center;justify-content:center';
  const board = document.createElement('canvas'); stage.appendChild(board); document.body.appendChild(stage);
  const r = createRenderer(board, stage, L, { silent: true, follow: false });
  r.load({ ...E.initialState(L), top: 0, cur: GOLD, next: 0 }); r.setAim(AIM);
  await new Promise((ok) => setTimeout(ok, 900)); // the first frames
  const unit = board.height / (TOP + L.view * E.RH + FOOT), cx = board.width / 2, cy = board.height - FOOT * unit;
  const cut = document.createElement('canvas'); cut.width = board.width; cut.height = board.height;
  const c = cut.getContext('2d'), fill = (path) => { c.beginPath(); path(); c.fill(); };
  c.translate(cx, cy); c.scale(unit, unit);
  fill(() => { c.arc(0, 0.32, 0.95, Math.PI, 0); c.lineTo(0.95, 0.96); c.quadraticCurveTo(0, 1.08, -0.95, 0.96); }); // the dome
  fill(() => c.arc(0, 0, 0.58, 0, TAU)); // the socket
  c.save(); c.rotate(((90 - AIM) * Math.PI) / 180); // the barrel, its bands and its muzzle
  fill(() => { c.moveTo(-0.36, 0); c.lineTo(-0.27, -1.12); c.lineTo(0.27, -1.12); c.lineTo(0.36, 0); });
  fill(() => c.roundRect(-0.37, -0.56, 0.74, 0.12, 0.04)); fill(() => c.roundRect(-0.34, -0.92, 0.68, 0.12, 0.04)); fill(() => c.roundRect(-0.35, -1.26, 0.7, 0.2, 0.06));
  c.restore();
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-in'; c.drawImage(board, 0, 0);
  r.destroy();

  const { cv, ctx } = start(light ? { from: '#e6f7ff', to: '#79c3f8', glow: '255, 255, 255, 0.6' } : { from: '#1f78d1', to: '#07245a', glow: '90, 190, 255, 0.38' });
  const EDGES = { [RED]: '#5c0f22', [GOLD]: '#6b3503', [PURPLE]: '#351b70' };
  const bubble = (color, x, y, rr) => edged(ctx, (g) => { g.translate(x - rr, y - rr); paintBubble(g, null, COLS[color], rr, rr, glyph, color); }, EDGES[color], 7);

  // the cluster: three of the shot's colour in front, others behind them at the cover's edge
  const R = 104, d = 2 * R + 8, h = d * 0.866, X = 852, Y = 88;
  for (const [color, col, row] of [[GOLD, 1.5, 1], [PURPLE, 1, 2], [RED, 0, 0], [RED, 1, 0], [RED, 0.5, 1]]) bubble(color, X + col * d, Y + row * h, R);

  // the shot on its way, the cannon's smoke behind it
  const a = (AIM * Math.PI) / 180, k = 226, px = 268, py = 498, tip = [px + Math.cos(a) * k * 1.3, py - Math.sin(a) * k * 1.3], shot = [px + Math.cos(a) * k * 2.42, py - Math.sin(a) * k * 2.42];
  ctx.fillStyle = light ? '#ffffff' : '#dcecff'; ctx.beginPath(); // one shape: the puffs run into each other
  for (const [f, side, rr] of [[0.02, 0.62, 40], [0, -0.7, 46], [0.12, 0.1, 58], [0.3, 0.45, 26], [0.34, -0.3, 30]]) {
    ctx.moveTo(0, 0); ctx.arc(tip[0] + (Math.cos(a) * f + Math.sin(a) * side * 0.45) * k, tip[1] + (-Math.sin(a) * f + Math.cos(a) * side * 0.45) * k, rr, 0, TAU); ctx.closePath();
  }
  ctx.fill();
  const back = (side, away, l) => [shot[0] - Math.cos(a) * away + Math.sin(a) * side, shot[1] + Math.sin(a) * away + Math.cos(a) * side, l];
  speed(ctx, [back(-66, 96, 70), back(66, 96, 70)], light ? 'rgba(20, 90, 170, 0.5)' : 'rgba(255, 255, 255, 0.6)', -a);
  bubble(RED, ...shot, R);
  edged(ctx, (g) => { g.translate(px, py); g.scale(k / unit, k / unit); g.drawImage(cut, -cx, -cy); }, light ? '#2b3450' : '#10152a', 7);
  for (const [x, y, rr] of [[566, 150, 30], [820, 470, 34], [640, 520, 20]]) spark(ctx, x, y, rr);
  return done(cv);
});
