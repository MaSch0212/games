// Draws the Hive covers with the game's own art: Pim as the beekeeper before a few large cells, one of them dripping.
//   node scripts/hive-cover.cjs web/public/covers/hive.webp
//   node scripts/hive-cover.cjs web/public/covers/hive-light.webp light
// What it needs: scripts/cover-kit.cjs. Run it again after changing web/src/hive/game/keeper.js or drawPlayer in crates/game/paint.js.
// The cells are drawn here as web/src/hive/game/renderer.js draws them (its `sprite`), which has none this large to give away.
const { run } = require('./cover-kit.cjs');

run(async (light) => {
  const { drawBee, drawHat } = await import('/src/hive/game/keeper.js');
  const { drawPlayer, setDeco, use } = await import('/src/crates/game/paint.js');
  const { TAU, start, edged, spark, done } = window.coverKit;
  const { cv, ctx } = start(light ? { from: '#fffbe9', to: '#f4c862', glow: '255, 255, 255, 0.6' } : { from: '#8f5122', to: '#2b1206', glow: '255, 170, 50, 0.34' });
  const EDGE = '#2c1303';

  // --- the cells
  const hex = (g, x, y, r) => { g.beginPath(); for (let k = 0; k < 6; k++) g.lineTo(x + r * Math.cos((k * TAU) / 6), y + r * Math.sin((k * TAU) / 6)); g.closePath(); };
  const down = (g, y, r, tones) => { const l = g.createLinearGradient(0, y - r, 0, y + r); tones.forEach((c, k) => l.addColorStop(k / (tones.length - 1), c)); return l; };
  const drop = (g, x, y, s) => { g.beginPath(); g.moveTo(x, y - s); g.bezierCurveTo(x + s * 0.7, y - s * 0.1, x + s * 0.6, y + s * 0.75, x, y + s * 0.75); g.bezierCurveTo(x - s * 0.6, y + s * 0.75, x - s * 0.7, y - s * 0.1, x, y - s); g.fill(); };
  const R = 172, RISE = 40;
  const cell = (kind, x, y) => edged(ctx, (g) => {
    g.fillStyle = '#7a4d18'; for (let k = 0; k <= RISE; k++) { hex(g, x, y + k, R * 0.95); g.fill(); } // its side
    hex(g, x, y, R * 0.95); g.fillStyle = kind === 'cap' ? down(g, y, R, ['#fff3cb', '#f0cf7e', '#cf9c45']) : down(g, y, R, ['#f7dc98', '#c08f3e']); g.fill();
    if (kind === 'cap') { // its wax
      const s = g.createRadialGradient(x - R * 0.35, y - R * 0.4, 0, x - R * 0.35, y - R * 0.4, R * 0.8); s.addColorStop(0, 'rgba(255, 255, 255, 0.7)'); s.addColorStop(1, 'rgba(255, 255, 255, 0)');
      hex(g, x, y, R * 0.86); g.fillStyle = s; g.fill(); return;
    }
    const q = R * 0.79;
    hex(g, x, y, q);
    if (kind === 'honey') {
      const l = g.createRadialGradient(x - q * 0.3, y - q * 0.35, q * 0.1, x, y, q * 1.05); l.addColorStop(0, '#ffd564'); l.addColorStop(0.6, '#f9a51c'); l.addColorStop(1, '#e0800d');
      g.fillStyle = l; g.fill();
    } else {
      g.fillStyle = down(g, y, q, ['#4d3222', '#3a2417']); g.fill();
      g.save(); g.clip(); g.fillStyle = 'rgba(0, 0, 0, 0.42)'; g.beginPath(); g.rect(x - R, y - R, 2 * R, 2 * R); for (let k = 5; k >= 0; k--) g.lineTo(x + q * Math.cos((k * TAU) / 6), y + q * 0.24 + q * Math.sin((k * TAU) / 6)); g.fill('evenodd'); g.restore(); // hollow
    }
    hex(g, x, y, q); g.strokeStyle = '#7d4710'; g.lineWidth = 7; g.stroke();
    if (kind === 'honey') {
      g.fillStyle = 'rgba(255, 255, 255, 0.55)'; g.beginPath(); g.ellipse(x - q * 0.34, y - q * 0.5, q * 0.3, q * 0.11, -0.5, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255, 248, 225, 0.92)'; drop(g, x, y + 4, R * 0.36);
    }
  }, EDGE, 7);
  const cx = 742, cy = 262, dx = R * 1.5, dy = R * 0.866;
  cell('cap', cx + dx, cy - dy - 8); cell('comb', cx + 2 * dx, cy); cell('honey', cx + dx, cy + dy + 8); cell('honey', cx, cy);

  // honey running over the wall of the first cell
  const y = cy + R * 0.69, amber = `rgb(${ctx.getImageData(cx, y - 16, 1, 1).data.slice(0, 3).join(', ')})`; // the honey's tone where it leaves the cell
  edged(ctx, (g) => {
    const l = g.createLinearGradient(0, y, 0, y + 200); l.addColorStop(0, amber); l.addColorStop(0.08, amber); l.addColorStop(1, '#ffb52e');
    g.fillStyle = l; g.beginPath(); g.moveTo(cx - 60, y);
    g.bezierCurveTo(cx - 60, y + 40, cx - 64, y + 90, cx - 64, y + 116); g.bezierCurveTo(cx - 62, y + 146, cx - 22, y + 146, cx - 20, y + 116); // a short run
    g.bezierCurveTo(cx - 20, y + 84, cx + 6, y + 84, cx + 6, y + 116);
    g.lineTo(cx + 6, y + 190); g.bezierCurveTo(cx - 6, y + 236, cx + 66, y + 236, cx + 54, y + 190); g.lineTo(cx + 54, y + 90); // a long one
    g.bezierCurveTo(cx + 54, y + 60, cx + 60, y + 40, cx + 60, y); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255, 246, 200, 0.85)'; g.lineWidth = 11; g.lineCap = 'round'; for (const [x, a, b] of [[cx + 20, 64, 180], [cx - 50, 60, 108]]) { g.beginPath(); g.moveTo(x, y + a); g.lineTo(x, y + b); g.stroke(); }
  }, '#7a3c04', 6, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = amber; ctx.fillRect(cx - 60, y - 8, 120, 14); // no edge where it leaves the cell

  // --- Pim, hat and all, looking up at the honey
  setDeco(null, null);
  const S = 4.25, r = 32, px = 318, ground = 628;
  edged(ctx, (g) => {
    use(g); g.translate(px, ground); g.scale(S, S); g.translate(0, -r * 0.92);
    drawPlayer(0, 0, r / 0.33, 1, { lookX: 0.8, lookY: -0.7, sx: 1, sy: 1, tilt: 0.06 });
    g.translate(0, r); g.rotate(0.06); g.translate(0, -r); drawHat(g, 0, -r, r);
  }, '#0f1c3a', 6);

  // --- a bee on its way there
  const s = 112, bx = 470, by = 138;
  ctx.save(); ctx.strokeStyle = light ? 'rgba(120, 66, 10, 0.6)' : 'rgba(255, 226, 150, 0.7)'; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.setLineDash([1, 24]);
  ctx.beginPath(); ctx.moveTo(bx - 96, by + 14); ctx.bezierCurveTo(290, 240, 330, 60, 220, 128); ctx.stroke(); ctx.restore();
  edged(ctx, (g) => {
    g.save(); g.translate(bx, by); g.rotate(0.12); g.fillStyle = '#d9ecf8'; // (its wings are see-through: on this ground they would be brown)
    for (const k of [-1, 1]) { g.beginPath(); g.ellipse(s * (0.025 + k * 0.125), -s * 0.55, s * 0.35, s * 0.2, k * 0.4, 0, TAU); g.fill(); }
    g.restore();
    drawBee(g, bx, by, s, 0.12);
    g.translate(bx, by); g.rotate(0.12); g.fillStyle = '#2a1d0e'; g.beginPath(); g.arc(s * 0.56, -s * 0.03, s * 0.2, 0, TAU); g.fill(); // (at this size it needs a head)
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(s * 0.63, -s * 0.09, s * 0.065, 0, TAU); g.fill();
  }, EDGE, 6, 'rgba(0, 0, 0, 0.2)');
  for (const [x, y, q] of [[612, 470, 26], [880, 610, 24]]) spark(ctx, x, y, q, light ? '#ffffff' : '#ffe7a0');
  return done(cv);
});
