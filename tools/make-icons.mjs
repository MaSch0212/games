// Draws the app icons (a crate on the app's background) into web/public. Run after changing the artwork:
//   node tools/make-icons.mjs
import { writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';

const BG = [0x14, 0x17, 0x1f], WOOD = [0xd9, 0x9a, 0x4e], EDGE = [0x8a, 0x57, 0x24];

// signed distance to a rounded square of half width h around the middle
const box = (x, y, h, r) => {
  const dx = Math.abs(x) - h + r, dy = Math.abs(y) - h + r;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
};

// x and y in -0.5..0.5, relative to the crate's size
function colour(x, y) {
  if (box(x, y, 0.5, 0.09) > 0) return BG;
  if (box(x, y, 0.37, 0.03) > 0) return EDGE;
  if (Math.abs(x - y) < 0.085 || Math.abs(x + y) < 0.085) return EDGE;
  return WOOD;
}

function png(size, scale) {
  const SS = 4; // samples per pixel and axis
  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const sum = [0, 0, 0];
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const c = colour(((px + (sx + 0.5) / SS) / size - 0.5) / scale, ((py + (sy + 0.5) / SS) / size - 0.5) / scale);
          c.forEach((v, i) => { sum[i] += v; });
        }
      }
      sum.forEach((v, i) => { raw[py * (size * 3 + 1) + 1 + px * 3 + i] = Math.round(v / (SS * SS)); });
    }
  }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 2, 0, 0, 0], 8); // 8 bit RGB
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

// the maskable icon keeps the crate inside the inner circle that every platform mask leaves visible
for (const [name, size, scale] of [['icon-192', 192, 0.72], ['icon-512', 512, 0.72], ['icon-maskable-512', 512, 0.54], ['apple-touch-icon', 180, 0.68]]) {
  writeFileSync(new URL(`../web/public/${name}.png`, import.meta.url), png(size, scale));
}
