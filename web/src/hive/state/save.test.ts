import { expect, test } from 'vitest';
import { createSave, starsFor } from './save';

const store = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) } as unknown as Storage; };
const lv = { id: 'x', stars: [3, 1] as [number, number], par: 100 };

test('stars by mistakes: three up to the second line, two up to the first, else one', () => {
  expect(starsFor(lv, 0)).toBe(3);
  expect(starsFor(lv, 1)).toBe(3);
  expect(starsFor(lv, 3)).toBe(2);
  expect(starsFor(lv, 4)).toBe(1);
});

test('a win keeps the fewest mistakes (zero is a best), Flawless and Swift once earned', () => {
  const s = createSave(store());
  let r = s.recordWin(lv, 2, 50);
  expect(r).toMatchObject({ stars: 2, flawless: false, swift: false, isBest: true, hadBest: false });
  r = s.recordWin(lv, 0, 150);
  expect(r).toMatchObject({ flawless: true, swift: false, isBest: true });
  r = s.recordWin(lv, 0, 90);
  expect(r).toMatchObject({ flawless: true, swift: true, hadFlawless: true });
  r = s.recordWin(lv, 5, 10);
  expect(s.best('x')).toBe(0);
  expect(s.flawless('x') && s.swift('x')).toBe(true);
});

test('absorb takes the better best, and badges only for won levels', () => {
  const s = createSave(store());
  expect(s.absorb({ best: { x: 0, y: -1 }, swift: { x: true, z: true } })).toBe(true);
  expect(s.best('x')).toBe(0);
  expect(s.best('y')).toBeUndefined();
  expect(s.swift('z')).toBe(false);
});
