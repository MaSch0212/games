import { expect, test } from 'vitest';
import { dailyPlan } from './daily.js';
import { configFor } from './endless-gen.js';

test('Sunday is the big room of the week: an xlarge room with 5 boxes', () => {
  // 2026-12-07 is a Monday
  expect(dailyPlan('2026-12-07')).toMatchObject({ difficulty: 'hard', size: 'medium', boxes: undefined });
  expect(dailyPlan('2026-12-12')).toMatchObject({ difficulty: 'expert', size: 'medium', boxes: undefined });
  expect(dailyPlan('2026-12-13')).toMatchObject({ difficulty: 'expert', size: 'xlarge', boxes: 5 });
});

test('a fixed number of boxes is kept, whatever the room size draws', () => {
  for (let seed = 1; seed <= 50; seed++) {
    let s = seed;
    const rng = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    expect(configFor(rng, { size: 'xlarge', feats: ['color'], w: undefined, h: undefined, boxes: 5 }, 4).boxes).toBe(5);
    expect(configFor(rng, { size: 'xlarge', feats: [], w: undefined, h: undefined, boxes: 5 }, 4).boxes).toBe(5);
  }
});
