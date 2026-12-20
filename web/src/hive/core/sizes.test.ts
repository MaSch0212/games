import { expect, test } from 'vitest';
import { cellsOn, sizeFor } from './sizes.js';
import { geometryOf } from './tilings/index.js';

const S3 = Math.sqrt(3);
const HEX = [[7, 5], [10, 7], [12, 8], [14, 9], [16, 10], [22, 12], [33, 17]];

test('hexagon sizes stay as they are', () => {
  for (const [w, h] of HEX) expect(sizeFor('hex', w, h)).toEqual({ w, h });
});

for (const tiling of ['oct', 'blocks']) test(`${tiling} sizes: about as many cells, the same shape`, () => {
  for (const [w, h] of HEX) {
    const got = sizeFor(tiling, w, h), geo = geometryOf({ tiling, w: got.w, h: got.h });
    expect(got.w).toBeLessThanOrEqual(geo.maxW);
    expect(got.h).toBeLessThanOrEqual(geo.maxH);
    if (tiling === 'oct') { expect(got.w % 2).toBe(1); expect(got.h % 2).toBe(1); }
    const clamped = got.w === geo.maxW || got.h === geo.maxH;
    if (clamped) continue;
    const cells = cellsOn(tiling, got.w, got.h);
    expect(cells / (w * h), `${w}x${h} -> ${got.w}x${got.h}`).toBeGreaterThan(0.75);
    expect(cells / (w * h), `${w}x${h} -> ${got.w}x${got.h}`).toBeLessThan(1.25);
    const want = (1.5 * w + 0.5) / (S3 * (h + 0.5));
    const aspect = tiling === 'oct' ? (got.w + 1) / (got.h + 1) : got.w / got.h;
    expect(aspect / want, `${w}x${h} -> ${got.w}x${got.h}`).toBeGreaterThan(0.8);
    expect(aspect / want, `${w}x${h} -> ${got.w}x${got.h}`).toBeLessThan(1.2);
  }
});
