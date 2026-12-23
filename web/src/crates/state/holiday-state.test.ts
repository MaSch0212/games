import { describe, expect, it } from 'vitest';
import { createWardrobe } from './outfit';
import { createSave } from './save';
import { bestDay, createYears, reviewYear } from './year';

const memory = (): Storage => {
  const m = new Map<string, string>();
  return {
    getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k),
    clear: () => m.clear(), key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; },
  };
};

describe('wardrobe', () => {
  it('keeps a holiday outfit once a level was won on the holiday', () => {
    const save = createSave(memory());
    const w = createWardrobe(save);
    expect(w.owned()).toEqual([]);
    expect(w.earn('christmas')).toBe('santa');
    expect(w.earn('christmas')).toBe(null);
    expect(w.earn(null)).toBe(null);
    expect(w.owned()).toEqual(['santa']);
    expect(save.seen('outfit-santa')).toBe(true);
  });

  it('dresses up on holidays by default and wears a chosen outfit every day', () => {
    const w = createWardrobe(createSave(memory()));
    w.earn('easter');
    expect(w.worn('auto', 'halloween')).toBe('witch');
    expect(w.worn('auto', null)).toBe(null);
    expect(w.worn('none', 'christmas')).toBe(null);
    expect(w.worn('bunny', null)).toBe('bunny');
    expect(w.worn('santa', null)).toBe(null); // not in the wardrobe
  });
});

describe('your year', () => {
  it('adds up the wins of a year and finds the best day', () => {
    const y = createYears(memory());
    const win = (id: string, stars = 3) => ({ id, moves: 10, stars, flawless: stars === 3, optimal: false });
    y.record(new Date(2026, 11, 20, 10), win('a'));
    y.record(new Date(2026, 11, 21, 10), win('b', 2));
    y.record(new Date(2026, 11, 21, 11), win('a'));
    const log = y.of(2026)!;
    expect(log).toMatchObject({ since: '2026-12-20', wins: 3, moves: 30, threeStars: 2, flawless: 2, levels: ['a', 'b'] });
    expect(bestDay(log)).toEqual(['2026-12-21', 2]);
    expect(y.of(2027)).toBe(null);
  });

  it('looks back from 27 December to 7 January', () => {
    expect(reviewYear(new Date(2026, 11, 26))).toBe(null);
    expect(reviewYear(new Date(2026, 11, 27))).toBe(2026);
    expect(reviewYear(new Date(2027, 0, 7))).toBe(2026);
    expect(reviewYear(new Date(2027, 0, 8))).toBe(null);
  });
});
