// Draws the Escape covers with the game's own art: a block slides out through its gate, another one waits behind it.
//   node scripts/escape-cover.cjs web/public/covers/escape.webp
//   node scripts/escape-cover.cjs web/public/covers/escape-light.webp light
// What it needs: scripts/cover-kit.cjs. Run it again after changing web/src/escape/game/paint.ts.
const { run } = require('./cover-kit.cjs');

run(async (light) => {
  const { drawBlock, drawBoard, viewOfLayout } = await import('/src/escape/game/paint.ts');
  const { start, edged, spark, speed, done } = window.coverKit;
  const { cv, ctx } = start(light ? { from: '#fff0e8', to: '#ff9f88', glow: '255, 255, 255, 0.5', x: 960 } : { from: '#ee6a58', to: '#a3263c', glow: '255, 160, 110, 0.45', x: 960 });

  // the field, which runs out of the cover on the left; its gate is one cell larger than the block, so it is seen
  const v = viewOfLayout({
    rows: ['######', '#....#', '#....2', '#....2', '#....2', '######'],
    blocks: ['......', '......', '.AA...', '.A....', '......', '......'], kinds: ['A3'], exits: [],
  });
  const t = 164, turn = (g) => { g.translate(600, 337); g.rotate(-0.045); g.translate(-600 - 128, -337 - 158); };
  edged(ctx, (g) => { turn(g); drawBoard(g, v, t); }, light ? '#4b5572' : '#141828', 6, 'rgba(60, 0, 10, 0.45)');

  // the blue block, half through
  const x = 4.42 * t, y = 2.02 * t;
  ctx.save(); turn(ctx);
  speed(ctx, [[x - 26, y + 50, 90], [x - 26, y + 164, 130], [x - 26, y + 278, 80]], light ? 'rgba(47, 105, 214, 0.55)' : 'rgba(141, 188, 255, 0.75)');
  ctx.restore();
  edged(ctx, (g) => { turn(g); g.translate(x, y); drawBlock(g, { cells: [0, 1, 2, 3], color: 2, inner: 0, ice: 0, fuse: 0, crate: 0, axis: '', key: false, lock: false }, 2, t, { lift: 1 }); }, '#12295e', 7, 'rgba(50, 0, 10, 0.45)');
  for (const [px, py, r] of [[1096, 150, 44], [1140, 470, 30], [960, 590, 26]]) spark(ctx, px, py, r, light ? '#ffffff' : '#ffe9c4');
  return done(cv);
});
