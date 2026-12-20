import { expect, test } from 'vitest';
import { geometryOf } from '../core/tilings/index.js';
import { positionAt } from './renderer.js';

const SQ3 = Math.sqrt(3);
test('a point on the board is the position whose centre is nearest (hexagons as before), none far outside', () => {
  for (const tiling of [undefined, 'oct', 'blocks'] as const) {
    const geo = geometryOf({ tiling, w: 11, h: 9 });
    let rnd = 7;
    const r = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 300; i++) {
      // a point near a lattice position's centre
      const x = Math.floor(r() * 11), y = Math.floor(r() * 9);
      if (!geo.onLattice(x, y)) continue;
      const [cx, cy] = geo.at(x, y), px = cx + (r() - 0.5) * 0.5, py = cy + (r() - 0.5) * 0.5;
      expect(positionAt(geo, px, py), `${tiling} ${x},${y}`).toEqual([x, y]);
    }
    expect(positionAt(geo, -20, -20)).toBeNull();
  }
  const hex = geometryOf({ w: 11, h: 9 });
  expect(hex.at(3, 2)).toEqual([4.5, SQ3 * 2.5]);
});
