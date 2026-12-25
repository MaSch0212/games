// Draws the Jewels covers with the game's own art: three jewels of one kind in a line, bursting into light.
//   node scripts/jewels-cover.cjs web/public/covers/jewels.webp
//   node scripts/jewels-cover.cjs web/public/covers/jewels-light.webp light
// What it needs: scripts/cover-kit.cjs. Run it again after changing web/src/jewels/game/jewel-art.js.
const { run } = require('./cover-kit.cjs');

run(async (light) => {
  const { parseCell } = await import('/src/jewels/core/cells.js');
  const { paintCell, TONES } = await import('/src/jewels/game/jewel-art.js');
  const { TAU, start, edged, spark, done } = window.coverKit;
  const { cv, ctx } = start(light ? { from: '#f3eaff', to: '#c3a0f7', glow: '255, 255, 255, 0.7', x: 640 } : { from: '#6a38c9', to: '#240b5e', glow: '190, 120, 255, 0.4', x: 640 });
  const row = [[262, 408], [620, 356], [978, 304]], R = 168;

  // the light: rays from the middle jewel, a beam through all three
  const [mx, my] = row[1];
  ctx.save(); if (!light) ctx.globalCompositeOperation = 'screen'; // light adds up: gold on violet would be mud
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * TAU + 0.1, w = 0.085, far = k % 2 ? 560 : 780, g = ctx.createRadialGradient(mx, my, 80, mx, my, far);
    g.addColorStop(0, light ? 'rgba(255, 255, 255, 0.95)' : 'rgba(255, 226, 150, 0.6)'); g.addColorStop(1, 'rgba(255, 226, 150, 0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + Math.cos(a - w) * far, my + Math.sin(a - w) * far); ctx.lineTo(mx + Math.cos(a + w) * far, my + Math.sin(a + w) * far); ctx.fill();
  }
  ctx.lineCap = 'round';
  const [[x0, y0], , [x1, y1]] = row;
  for (const [w, c] of light ? [[190, 'rgba(255, 190, 60, 0.35)'], [120, 'rgba(255, 214, 110, 0.75)'], [54, '#ffffff']] : [[200, 'rgba(255, 170, 50, 0.25)'], [126, 'rgba(255, 205, 90, 0.6)'], [54, '#fffbe0']]) {
    ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  }
  ctx.restore();

  row.forEach(([x, y], k) => edged(ctx, (g) => { g.translate(x, y); g.rotate(-0.14 + (k - 1) * 0.08); g.scale(k === 1 ? R * 1.12 : R, k === 1 ? R * 1.12 : R); paintCell(g, parseCell('a.')); }, '#4d0526', 7, 'rgba(40, 5, 80, 0.45)'));

  // shards flying off, and glints
  const [pale, base, dark] = TONES[1];
  for (const [x, y, r, a, c] of [[446, 200, 34, 0.4, base], [500, 590, 30, 1.9, base], [782, 128, 38, 2.6, pale], [806, 566, 36, 0.9, base], [1112, 118, 30, 1.2, base], [1090, 520, 26, 2.2, pale], [392, 610, 20, 0.2, pale], [120, 586, 26, 1, base]]) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.lineJoin = 'round'; ctx.fillStyle = c; ctx.strokeStyle = dark; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(r, 0); ctx.lineTo(-r * 0.7, r * 0.62); ctx.lineTo(-r * 0.5, -r * 0.7); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.restore();
  }
  for (const [x, y, r] of [[566, 116, 40], [858, 478, 40], [1130, 420, 34], [690, 612, 30], [930, 86, 26]]) spark(ctx, x, y, r, '#ffffff');
  return done(cv);
});
