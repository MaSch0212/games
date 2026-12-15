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
  expect(s.recordWin(def, 9, false)).toEqual({ isBest: true, hadBest: false, stars: 1, flawless: false, optimal: false });
  expect(s.recordWin(def, 3, true)).toMatchObject({ isBest: true, stars: 3, flawless: false });
  expect(s.recordWin(def, 3, false)).toMatchObject({ isBest: false, flawless: true });
  expect([s.best('a'), s.flawless('a'), s.starsOf(def)]).toEqual([3, true, 3]);
  expect(createSave(localStorage).best('a')).toBe(3);
});

test('levels unlock one after another', () => {
  const s = createSave(localStorage);
  const levels = [{ id: 'a', par: 3 }, { id: 'b', par: 3 }, { id: 'c', par: 3 }] as LevelDef[];
  expect(s.nextUp(levels)).toBe(0);
  expect(levels.map((_, i) => s.isPlayable(levels, i))).toEqual([true, false, false]);
  s.recordWin(levels[0], 3, false);
  expect(s.nextUp(levels)).toBe(1);
  expect(levels.map((_, i) => s.isPlayable(levels, i))).toEqual([true, true, false]);
});

test('levels inserted before completed ones do not lock them', () => {
  const s = createSave(localStorage);
  const old = [{ id: 'p1', par: 3 }, { id: 'p2', par: 3 }, { id: 'p3', par: 3 }, { id: 'p4', par: 3 }] as LevelDef[];
  for (const l of old.slice(0, 3)) s.recordWin(l, 3, false);
  // two new levels arrive between p1 and p2
  const levels = [old[0], { id: 'n1', par: 3 }, { id: 'n2', par: 3 }, old[1], old[2], old[3]] as LevelDef[];
  expect(levels.map((_, i) => s.isPlayable(levels, i))).toEqual([true, true, false, true, true, true]);
  expect(s.nextUp(levels)).toBe(1);
  expect(s.isPlayable(levels, 99)).toBe(false);
});

test('progress from the account is taken in: fewest moves, flawless kept, tutorials combined', () => {
  const s = createSave(localStorage);
  s.recordWin(def, 5, false);
  s.markSeen(['basic']);
  let changes = 0;
  s.onChange(() => changes++);
  expect(s.absorb({ best: { a: 7, b: 4 }, flawless: { a: true, c: true }, seen: ['ice', 'basic'] })).toBe(true);
  expect([s.best('a'), s.best('b'), s.flawless('a'), s.flawless('c'), s.seen('ice')]).toEqual([5, 4, true, false, true]);
  expect(s.absorb({ best: { a: 5, b: 0 }, flawless: {}, seen: [] })).toBe(false);
  expect(changes).toBe(0); // nothing of this device's own to send back
  expect(createSave(localStorage).best('b')).toBe(4); // stored
  s.recordWin(def, 4, true);
  expect(changes).toBe(1);
  expect(s.snapshot()).toEqual({ best: { a: 4, b: 4 }, flawless: { a: true }, seen: ['basic', 'ice'], assisted: {}, optimal: {}, onTime: {} });
});

test('the Optimal badge: a win without a tip and without undo in at most the best possible number of moves', () => {
  const s = createSave(localStorage);
  const lv = { ...def, par: 3 };
  expect(s.recordWin(lv, 3, false, true)).toMatchObject({ optimal: false }); // with a tip
  expect(s.optimal('a')).toBe(false);
  expect(s.recordWin(lv, 4, false)).toMatchObject({ stars: 3, flawless: true, optimal: false });
  expect(s.optimal('a')).toBe(false);
  expect(s.recordWin(lv, 3, true)).toMatchObject({ isBest: true, flawless: false, optimal: false }); // with undo
  expect(s.optimal('a')).toBe(false);
  expect(s.recordWin(lv, 3, false)).toMatchObject({ isBest: false, flawless: true, optimal: true });
  expect([s.optimal('a'), createSave(localStorage).optimal('a')]).toEqual([true, true]); // stored
  expect(s.snapshot().optimal).toEqual({ a: true });
  const other = createSave(new Map() as never);
  expect(other.absorb({ optimal: { a: true } })).toBe(false); // not without a result
  expect(other.absorb({ best: { a: 3 }, optimal: { a: true } })).toBe(true);
  expect(other.optimal('a')).toBe(true);
});

test('a win with a tip counts as assisted until the level is solved without one', () => {
  const s = createSave(localStorage);
  expect(s.recordWin(def, 3, false, true)).toEqual({ isBest: true, hadBest: false, stars: 3, flawless: false, optimal: false });
  expect([s.best('a'), s.assisted('a'), s.isDone(def), s.starsOf(def), s.flawless('a')]).toEqual([3, true, true, 3, false]);
  expect(s.recordWin(def, 9, false)).toMatchObject({ isBest: true, hadBest: false, stars: 1 }); // the first win of its own
  expect([s.best('a'), s.assisted('a'), s.starsOf(def)]).toEqual([9, false, 1]);
  expect(s.recordWin(def, 3, false, true)).toMatchObject({ isBest: false }); // a tip no longer improves it
  expect(s.best('a')).toBe(9);
});

test('assisted results are taken in from the account', () => {
  const s = createSave(localStorage);
  s.recordWin(def, 8, false, true);
  expect(s.absorb({ assisted: { a: 6, b: 4, c: 0 } })).toBe(true);
  expect([s.best('a'), s.assisted('b'), s.isDone({ id: 'c' })]).toEqual([6, true, false]);
  expect(s.absorb({ assisted: { a: 7 } })).toBe(false);
});

test('the Optimal badge is given once to Flawless results at the best possible from before it was stored', () => {
  localStorage.setItem('games.sokoban.v2', JSON.stringify({ best: { a: 3, b: 2, c: 3, d: 4 }, flawless: { a: true, b: true, d: true }, seen: [] }));
  const s = createSave(localStorage);
  expect(s.optimalFilled()).toBe(false);
  // a at par and b below it (Flawless): Optimal; c at par with undo and d over par: not
  s.fillOptimal([{ id: 'a', par: 3 }, { id: 'b', par: 3 }, { id: 'c', par: 3 }, { id: 'd', par: 3 }, { id: 'e', par: 3 }]);
  expect(['a', 'b', 'c', 'd', 'e'].map((id) => s.optimal(id))).toEqual([true, true, false, false, false]);
  expect(s.snapshot().optimal).toEqual({ a: true, b: true }); // sent to the account
  const again = createSave(localStorage); // only once: later results follow the rule of the win
  expect(again.optimalFilled()).toBe(true);
  again.recordWin({ id: 'c', par: 3 } as LevelDef, 4, false); // Flawless now, but not at par
  again.fillOptimal([{ id: 'c', par: 3 }]);
  expect(again.optimal('c')).toBe(false);
});

test('a daily challenge solved on its day stays on time, also after a later win and from the account', () => {
  localStorage.clear();
  const s = createSave(localStorage);
  const day = { id: 'daily-2026-12-15', rows: [], par: 10, score: 40, tier: 3, label: 'Hard', mech: [] };
  s.recordWin(day, 14, true, false, true);
  s.recordWin(day, 10, false, false, false); // replayed later
  expect(s.onTime(day.id)).toBe(true);
  expect(s.snapshot().onTime).toEqual({ [day.id]: true });
  expect(s.absorb({ onTime: { 'daily-2026-12-16': true, 'daily-2026-12-17': 'yes' as unknown as boolean } })).toBe(true);
  expect(s.onTime('daily-2026-12-16')).toBe(true);
  expect(s.onTime('daily-2026-12-17')).toBe(false);
});
