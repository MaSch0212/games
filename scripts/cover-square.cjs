// The small square cover beside a game's big one, for the home page's compact list on phones: a crop of the big
// picture around its most telling part (Pim and the pieces), written next to it as <name>-square.webp. The cover
// scripts call it after drawing; on its own it crops the covers as they are (needs Playwright, like them):
//   node scripts/cover-square.cjs web/public/covers/sokoban.webp web/public/covers/bubbles.webp web/public/covers/hive.webp
const fs = require('fs'); const path = require('path');

/** Each game's square: centre x, y and side, in the big picture's 1200 × 675 pixels. */
const CROPS = {
  sokoban: { x: 560, y: 360, side: 560 },
  bubbles: { x: 600, y: 340, side: 600 },
  hive: { x: 555, y: 345, side: 650 },
};
const SIZE = 360;

async function writeSquare(page, file) {
  const { x, y, side } = CROPS[path.basename(file, '.webp')];
  const src = `data:image/webp;base64,${fs.readFileSync(file).toString('base64')}`;
  const sq = await page.evaluate(async ([src, x, y, side, size]) => {
    const img = new Image(); img.src = src; await img.decode();
    const cv = document.createElement('canvas'); cv.width = cv.height = size;
    const ctx = cv.getContext('2d'); ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, x - side / 2, y - side / 2, side, side, 0, 0, size, size);
    return cv.toDataURL('image/webp', 0.86);
  }, [src, x, y, side, SIZE]);
  fs.writeFileSync(file.replace(/\.webp$/, '-square.webp'), Buffer.from(sq.split(',')[1], 'base64'));
}
module.exports = writeSquare;

if (require.main === module) (async () => {
  const { chromium } = require('playwright');
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined }); const p = await b.newPage();
  for (const f of process.argv.slice(2)) await writeSquare(p, f);
  await b.close();
})();
