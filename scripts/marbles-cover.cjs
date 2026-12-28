// Draws the Marbles covers with the game's own art: a box tips its marbles out, and the last ones drop into their tray.
//   node scripts/marbles-cover.cjs web/public/covers/marbles.webp
//   node scripts/marbles-cover.cjs web/public/covers/marbles-light.webp light
// What it needs: scripts/cover-kit.cjs. Run it again after changing web/src/marbles/game/paint.ts.
const { run } = require('./cover-kit.cjs');

run(async (light) => {
  const { drawBox, drawMarble, drawTray } = await import('/src/marbles/game/paint.ts');
  const { start, edged, spark, done } = window.coverKit;
  const { cv, ctx } = start(light ? { from: '#e4ffd9', to: '#7fd68b', glow: '255, 255, 255, 0.55', x: 700 } : { from: '#4fc46c', to: '#0f6a45', glow: '190, 255, 150, 0.4', x: 700 });
  const shade = 'rgba(0, 40, 20, 0.45)', RED = 1, BLUE = 2, YELLOW = 3;

  // the trays: the blue one waits behind, the red one is filled
  edged(ctx, (g) => { g.translate(1050, 372); g.rotate(-0.05); drawTray(g, { color: BLUE, hidden: false, lock: false }, 330, true, 3); }, '#12295e', 7, shade);
  edged(ctx, (g) => { g.translate(230, 530); g.rotate(0.05); drawTray(g, { color: YELLOW, hidden: false, lock: false }, 330, true, 1); }, '#5e3b00', 7, shade);
  edged(ctx, (g) => { g.translate(690, 560); g.rotate(-0.03); drawTray(g, { color: RED, hidden: false, lock: false }, 470, true, 2); }, '#5c0f1d', 8, shade);

  // the box, tipped over to the right
  edged(ctx, (g) => { g.translate(470, 215); g.rotate(0.5); g.translate(-150, -150); drawBox(g, { color: RED, hidden: false, free: true, arrow: -1, key: 0, geode: false }, 300); }, '#5c0f1d', 8, shade);
  for (const [x, y, r] of [[690, 205, 47], [775, 300, 47], [830, 410, 47]]) edged(ctx, (g) => drawMarble(g, RED, x, y, r), '#5c0f1d', 7, shade);
  for (const [x, y, r] of [[930, 130, 40], [1105, 175, 26], [110, 330, 26]]) spark(ctx, x, y, r, light ? '#ffffff' : '#f3ffd0');
  return done(cv);
});
