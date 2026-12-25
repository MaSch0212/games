// Draws the Crates covers with the game's own art: Pim pushes one large crate towards its glowing target.
//   node scripts/crates-cover.cjs web/public/covers/crates.webp
//   node scripts/crates-cover.cjs web/public/covers/crates-light.webp light
// What it needs: scripts/cover-kit.cjs. Run it again after changing drawBox, drawTarget or drawPlayer in web/src/crates/game/paint.js.
const { run } = require('./cover-kit.cjs');

run(async (light) => {
  const { drawArm, drawBox, drawPlayer, drawTarget, setClock, setDeco, use } = await import('/src/crates/game/paint.js');
  const { TAU, start, edged, spark, speed, done } = window.coverKit;
  const { cv, ctx } = start(light ? { from: '#d9fbf3', to: '#7fd3c8', glow: '255, 255, 255, 0.55' } : { from: '#17857f', to: '#053740', glow: '60, 220, 200, 0.32' });
  setDeco(null, null); setClock(1650);
  const t = 340, top = 178; // a tile, and the row's upper edge
  const turn = (g) => { g.translate(600, 352); g.rotate(-0.045); g.scale(1.06, 1.06); g.translate(-600, -345); };
  turn(ctx);

  // the path: slabs of stone in the ground's colour, seen from above as the game's floor is
  const slab = (x) => {
    ctx.fillStyle = light ? '#58b3a8' : '#04282f'; ctx.beginPath(); ctx.roundRect(x + 8, top + 30, t - 16, t, 34); ctx.fill();
    const g = ctx.createLinearGradient(0, top, 0, top + t); g.addColorStop(0, light ? '#f2fffb' : '#2a9a92'); g.addColorStop(1, light ? '#c3ece4' : '#14686a');
    ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(x + 8, top + 8, t - 16, t - 16, 34); ctx.fill();
    ctx.strokeStyle = light ? 'rgba(255, 255, 255, 0.95)' : 'rgba(255, 255, 255, 0.16)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.roundRect(x + 14, top + 14, t - 28, t - 28, 28); ctx.stroke();
  };
  for (const k of [-1, 0, 1, 2]) slab(135 + k * t);

  // the target, with a column of its light
  const goal = 135 + 2 * t, gx = goal + t / 2, gy = top + t / 2;
  const beam = ctx.createLinearGradient(0, gy, 0, -60); beam.addColorStop(0, light ? 'rgba(255, 178, 40, 0.75)' : 'rgba(255, 200, 90, 0.75)'); beam.addColorStop(1, 'rgba(255, 200, 90, 0)');
  ctx.fillStyle = beam; ctx.beginPath(); ctx.moveTo(gx - 118, gy); ctx.lineTo(gx - 150, -60); ctx.lineTo(gx + 150, -60); ctx.lineTo(gx + 118, gy); ctx.ellipse(gx, gy, 118, 118, 0, 0, Math.PI); ctx.fill();
  use(ctx); drawTarget(goal, top, t, 0); drawTarget(goal, top, t, 0);
  ctx.strokeStyle = light ? '#ff9d0a' : '#ffc85c'; ctx.lineWidth = 16; ctx.beginPath(); ctx.arc(gx, gy, 112, 0, TAU); ctx.stroke();
  for (const [x, y, r] of [[gx - 60, 110, 26], [gx + 72, 60, 20], [gx + 84, 196, 16]]) spark(ctx, x, y, r, light ? '#ff9d0a' : '#ffe9a8');

  // Pim, leaning into the crate
  speed(ctx, [[138, 268, 96], [112, 346, 130], [138, 424, 82]], light ? 'rgba(12, 105, 105, 0.35)' : 'rgba(255, 255, 255, 0.4)');
  const turned = (g) => { turn(g); use(g); };
  edged(ctx, (g) => { turned(g); drawPlayer(312, top + t * 0.55, t, 1.2, { lookX: 0.75, lookY: -0.35, sx: 1.03, sy: 0.98, tilt: 0.2 }); }, '#0b2350', 6, 'rgba(0, 0, 0, 0)');
  // the crate, on its way. At this size its boards are seen: the panel behind the brace is set back, with joints in it
  const s = t * 1.08, x = 480, y = top - 26, bx = x + s * 0.08, by = y + s * 0.04, i = s * 0.13 + s * 0.0275, w = s * 0.84, h = s * 0.7;
  edged(ctx, (g) => {
    turned(g); drawBox(x, y, s, 0, false);
    const x0 = bx + i, x1 = bx + w - i, y0 = by + i, y1 = by + h - i, b = s * 0.045;
    for (const [corners, up] of [[[[x0, y0], [x1 - b, y0], [x0, y1 - b * 0.9]], 1], [[[x1, y1], [x0 + b, y1], [x1, y0 + b * 0.9]], 0]]) {
      g.save(); g.beginPath(); for (const p of corners) g.lineTo(...p); g.closePath(); g.clip();
      g.fillStyle = 'rgba(70, 32, 4, 0.42)'; g.fillRect(x0, y0, x1 - x0, y1 - y0);
      g.fillStyle = 'rgba(40, 16, 0, 0.4)'; for (const k of [1, 2, 3]) g.fillRect(x0 + ((x1 - x0) * k) / 4 - 3, y0, 6, y1 - y0);
      if (up) g.fillRect(x0, y0, x1 - x0, 12);
      g.restore();
    }
    g.strokeStyle = 'rgba(70, 32, 4, 0.28)'; g.lineWidth = 4; g.lineCap = 'round'; // grain on the frame
    for (const [ax, ay, dx] of [[0.2, 0.055, 0.22], [0.52, 0.075, 0.26], [0.16, 0.63, 0.3], [0.56, 0.65, 0.2]]) { g.beginPath(); g.moveTo(bx + ax * w, by + ay * s + 4); g.lineTo(bx + (ax + dx) * w, by + ay * s + 4); g.stroke(); }
  }, '#3d1d08', 8);
  edged(ctx, (g) => { turned(g); drawArm(398, 452, 506, 420, 34); }, '#0b2350', 5, 'rgba(0, 0, 0, 0)');
  return done(cv);
});
