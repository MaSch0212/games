import { expect, it } from 'vitest';
import { HOLIDAYS } from '../../shared/holiday';
import { DECORATED, drawFestive } from './festive.js';

it('every holiday dresses the board up', () => {
  expect([...DECORATED].sort()).toEqual([...HOLIDAYS].sort());
});
it('each can be drawn, whichever hand', () => {
  const c = new Proxy({} as Record<string, unknown>, { get: (o, k) => (k in o ? o[k as string] : () => ({ addColorStop() {} })) });
  for (const id of HOLIDAYS) for (const left of [true, false]) expect(() => drawFestive(c as never, id, { w: 8.56, tray: 8.56, ledge: 9.65, left })).not.toThrow();
});
