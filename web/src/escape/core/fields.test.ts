import { expect, test } from 'vitest';
import { drawField, OUTLINES } from './fields.js';
import { makeRng } from './random.js';

test('every outline reaches all four sides of its field, whatever was cut away', () => {
  for (const kind of Object.keys(OUTLINES)) for (let seed = 1; seed <= 300; seed++) {
    const m = drawField(makeRng(seed), 5 + (seed % 4), 5 + (seed % 5), [kind]);
    const row = (y: number) => Array.from({ length: m.w }, (_, x) => m.at[y * m.w + x]), column = (x: number) => Array.from({ length: m.h }, (_, y) => m.at[y * m.w + x]);
    for (const side of [row(0), row(m.h - 1), column(0), column(m.w - 1)]) expect(side, `${kind} ${seed}`).toContain(1);
  }
});
