import { expect, test } from 'vitest';
import type { LevelDef } from './types';
import { createSave } from './save';

const def = { id: 'a', par: 3 } as LevelDef;

test('reads progress written by the old app', () => {
  localStorage.setItem('games.sokoban.v2', JSON.stringify({ best: { 'basics-01': 3 }, flawless: {}, seen: ['basic'] }));
  const s = createSave(localStorage);
  expect([s.best('basics-01'), s.seen('basic')]).toEqual([3, true]);
});

test.each(['not json', 'null', '5', '{"best":null}'])('survives stored garbage %s', (raw) => {
  localStorage.setItem('games.sokoban.v2', raw);
  expect(createSave(localStorage).best('x')).toBeUndefined();
});

test('works when storage throws', () => {
  const broken = { getItem: () => { throw new Error(); }, setItem: () => { throw new Error(); } } as unknown as Storage;
  const s = createSave(broken);
  expect(() => s.recordWin(def, 3, false)).not.toThrow();
  expect(s.best('a')).toBe(3);
});

test('a win keeps the best result and awards flawless only without undo', () => {
  const s = createSave(localStorage);
  expect(s.recordWin(def, 9, false)).toEqual({ isBest: true, hadBest: false, stars: 1, flawless: false });
  expect(s.recordWin(def, 3, true)).toMatchObject({ isBest: true, stars: 3, flawless: false });
  expect(s.recordWin(def, 3, false)).toMatchObject({ isBest: false, flawless: true });
  expect([s.best('a'), s.flawless('a'), s.starsOf(def)]).toEqual([3, true, 3]);
  expect(createSave(localStorage).best('a')).toBe(3);
});

test('levels unlock one after another', () => {
  const s = createSave(localStorage);
  const levels = [{ id: 'a', par: 3 }, { id: 'b', par: 3 }, { id: 'c', par: 3 }] as LevelDef[];
  expect(s.maxUnlocked(levels)).toBe(0);
  s.recordWin(levels[0], 3, false);
  expect(s.maxUnlocked(levels)).toBe(1);
});
