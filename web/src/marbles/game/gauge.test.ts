import { expect, test } from 'vitest';
import { starLimits } from '../core/stars.js';
import { gaugeOf, STARS_AT } from './paint';

test('the bar starts full, gets shorter with every three marbles, and reaches just the stars a win has', () => {
  for (let room = 4; room <= 14; room++) for (let par = 0; par < room * 3; par += 3) {
    const n = room * 3, limits = starLimits(par, room), all = Array.from({ length: room + 1 }, (_, k) => gaugeOf(n, k * 3, limits));
    expect(all[0]!.reach).toBeCloseTo(1);
    expect(all[0]!.lit).toEqual([true, true, true]);
    all.forEach((x, k) => {
      if (k) expect(x.reach, `${room} ${par} ${k}`).toBeLessThan(all[k - 1]!.reach);
      expect(STARS_AT.map((a) => x.reach >= a - 1e-9), `${room} ${par} ${k}`).toEqual(x.lit);
    });
  }
  expect(gaugeOf(12, 15, starLimits(9, 4)).lit[0]).toBe(false); // run over
});
