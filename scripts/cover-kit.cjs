// What the scripts that draw the covers (scripts/<game>-cover.cjs) share: the page they draw in, and the ground, sparkles
// and lines that make the covers one family. Each script draws one clear scene, 1200 x 675: two to four large things that
// are still told apart at 170 px, the upper left calm (the Beta ribbon lies there), the game's own colour as the ground.
//
// Needs Playwright with a Chromium (not a dependency of this project; NODE_PATH=<folder> finds one installed elsewhere,
// CHROMIUM=<path> picks a Chromium of its own) and the dev server running (`pnpm dev`; DEV_URL=<url> for another address).

/** Runs in the page: leaves `coverKit` there. */
function kit() {
  const W = 1200, H = 675, TAU = Math.PI * 2;
  /** A canvas of the cover's size on its ground: `from` the colour at the light (upper left to middle), `to` at the edges, `glow` behind the scene around (x, y). */
  const start = ({ from, to, glow, x = 760, y = 330 }) => {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d'), bg = ctx.createRadialGradient(W * 0.35, -80, 60, W * 0.5, H * 0.4, W * 0.75);
    bg.addColorStop(0, from); bg.addColorStop(1, to);
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    const g = ctx.createRadialGradient(x, y, 0, x, y, 560); g.addColorStop(0, `rgba(${glow})`); g.addColorStop(1, `rgba(${glow.replace(/[^,]+$/, ' 0')})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    return { cv, ctx };
  };
  const sheet = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
  /**
   * Draws `paint` on a layer of its own and sets it down with a dark edge of `w` px round it, and a shadow. What is
   * see-through in it (a shadow on the floor, a veil) gets no edge.
   */
  const edged = (ctx, paint, color, w = 7, shadow = 'rgba(0, 0, 0, 0.35)') => {
    const layer = sheet(), solid = sheet(), edge = sheet(), l = layer.getContext('2d'), s = solid.getContext('2d'), g = edge.getContext('2d');
    paint(l);
    const px = l.getImageData(0, 0, W, H);
    for (let i = 3; i < px.data.length; i += 4) px.data[i] = Math.max(0, Math.min(255, (px.data[i] - 200) * 5));
    s.putImageData(px, 0, 0);
    for (let i = 0; i < 48; i++) g.drawImage(solid, Math.cos((i / 48) * TAU) * w, Math.sin((i / 48) * TAU) * w);
    g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, W, H);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(layer, 0, 0); // what is see-through, below the edge
    ctx.save(); ctx.shadowColor = shadow; ctx.shadowBlur = 26; ctx.shadowOffsetY = 16; ctx.drawImage(edge, 0, 0); ctx.restore();
    ctx.drawImage(solid, 0, 0); ctx.restore();
  };
  /** A sparkle with four points. */
  const spark = (ctx, x, y, r, color = '#ffffff') => {
    ctx.save(); ctx.fillStyle = color; ctx.shadowColor = color; ctx.shadowBlur = r * 0.5; ctx.beginPath();
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, q = i % 2 ? r * 0.26 : r; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
    ctx.fill(); ctx.restore();
  };
  /** Lines of speed: each [x, y, length], drawn to the left of its point, turned by `turn`. */
  const speed = (ctx, lines, color, turn = 0, width = 14) => {
    ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round';
    for (const [x, y, l] of lines) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - Math.cos(turn) * l, y - Math.sin(turn) * l); ctx.stroke(); }
    ctx.restore();
  };
  window.coverKit = { W, H, TAU, start, edged, spark, speed, done: (cv) => cv.toDataURL('image/webp', 0.9) };
}

/** Draws a cover: `node scripts/<game>-cover.cjs <file> [light]`. `draw(light)` runs in the page, in the theme that is set there, and resolves to a data URL. */
exports.run = async (draw) => {
  const { chromium } = require('playwright'), { writeFileSync } = require('node:fs');
  const [, , file, look = 'dark'] = process.argv, url = process.env.DEV_URL || 'http://localhost:5173/';
  if (!file || !['dark', 'light'].includes(look)) { console.error('Usage: node scripts/<game>-cover.cjs <file.webp> [light]'); process.exit(1); }
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
  try {
    // a pixel ratio of 2: what a renderer draws is cut out larger than it lands on the cover
    const p = await (await b.newContext({ viewport: { width: 1300, height: 800 }, deviceScaleFactor: 2 })).newPage();
    // no holiday's looks, whatever the day
    await p.addInitScript((theme) => { localStorage.setItem('games.holidays', 'off'); localStorage.setItem('games.soundSetup', 'done'); localStorage.setItem('games.theme', theme); }, look);
    await p.goto(url); await p.waitForTimeout(400);
    await p.evaluate(kit);
    const cover = await p.evaluate(draw, look === 'light');
    writeFileSync(file, Buffer.from(cover.split(',')[1], 'base64'));
  } finally { await b.close(); }
};
