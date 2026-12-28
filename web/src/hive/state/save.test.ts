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

test('a win keeps the fastest time, with or without mistakes', () => {
  const s = createSave(store());
  expect(s.bestTime('x')).toBeUndefined();
  s.recordWin(lv, 2, 80);
  expect(s.bestTime('x')).toBe(80);
  s.recordWin(lv, 0, 120);
  expect(s.bestTime('x')).toBe(80);
  s.recordWin(lv, 1, 45);
  expect(s.bestTime('x')).toBe(45);
});

test('absorb takes the faster time, for won levels only', () => {
  const s = createSave(store());
  s.recordWin(lv, 0, 90);
  expect(s.absorb({ best: { x: 0 }, time: { x: 60, y: 10 } })).toBe(true);
  expect(s.bestTime('x')).toBe(60);
  expect(s.bestTime('y')).toBeUndefined();
  expect(s.absorb({ time: { x: 70 } })).toBe(false);
});

test('a win with a tip is shown (assisted) only while there is no win without one, and earns no badge or time', () => {
  const s = createSave(store());
  let r = s.recordWin(lv, 0, 50, false, true);
  expect(r).toMatchObject({ stars: 3, flawless: false, swift: false, isBest: true, hadBest: false });
  expect([s.best('x'), s.assisted('x'), s.isDone(lv), s.starsOf(lv), s.flawless('x'), s.bestTime('x')]).toEqual([0, true, true, 3, false, undefined]);
  r = s.recordWin(lv, 2, 90, false, true);
  expect(r.isBest).toBe(false);
  s.recordWin(lv, 4, 200);
  expect([s.best('x'), s.assisted('x'), s.starsOf(lv), s.bestTime('x')]).toEqual([4, false, 1, 200]);
  s.recordWin(lv, 0, 30, false, true);
  expect([s.best('x'), s.assisted('x')]).toEqual([4, false]);
});

test('assisted results are taken in from the account, while there is no win without a tip', () => {
  const s = createSave(store());
  expect(s.absorb({ assisted: { a: 2, b: 0, c: -1 } })).toBe(true);
  expect([s.best('a'), s.assisted('a'), s.best('b'), s.isDone({ id: 'c' })]).toEqual([2, true, 0, false]);
  expect(s.absorb({ assisted: { a: 3 } })).toBe(false);
  expect(s.absorb({ best: { a: 5 } })).toBe(true);
  expect([s.best('a'), s.assisted('a')]).toEqual([5, false]);
});

test('the help cards seen can be forgotten: each counts again once seen anew, and the account does not bring the old ones back', () => {
  const a = createSave(store()), b = createSave(store());
  for (const s of [a, b]) { s.markSeen('basic'); s.markSeen('tech.single.need'); }
  a.forgetSeen(1);
  expect([a.seen('basic'), a.seen('tech.single.need')]).toEqual([false, false]);
  a.markSeen('basic');
  expect([a.seen('basic'), a.seen('tech.single.need')]).toEqual([true, false]);
  // the other device still has the old cards: merged (the server adds both lists up), both start over where a is
  const merged = { seen: [...new Set([...a.snapshot().seen, ...b.snapshot().seen])] };
  expect(b.absorb(merged)).toBe(true);
  a.absorb(merged);
  for (const s of [a, b]) expect([s.seen('basic'), s.seen('tech.single.need')]).toEqual([true, false]);
  // every name fits what the server keeps (accounts/progress.go: "hive-" before it, 48 characters in all)
  for (const f of a.snapshot().seen) expect('hive-' + f).toMatch(/^[a-z][a-z0-9_.-]{0,47}$/);
  // the same asked on the other device: done already, the cards seen since stay seen
  b.forgetSeen(1);
  for (const s of [a, b]) expect(s.seen('basic')).toBe(true);
  // forgotten again
  b.forgetSeen(2);
  expect(b.seen('basic')).toBe(false);
  expect(b.snapshot().seen).toContain('round.2');
});

test('a daily challenge won on its day with a tip stays on time on other devices and with a second tab open', () => {
  const a = createSave(store()), b = createSave(store());
  a.recordWin(lv, 1, 50, true, true);
  expect(b.absorb(a.snapshot())).toBe(true);
  expect([b.assisted('x'), b.onTime('x')]).toEqual([true, true]);
  // a device that has the result already, but lost the mark, gets it back
  const c = createSave(store());
  c.recordWin(lv, 1, 50, false, true);
  expect(c.absorb(a.snapshot())).toBe(true);
  expect(c.onTime('x')).toBe(true);
  // two tabs on one storage: the one that writes last keeps the other's mark
  const shared = store(), one = createSave(shared), two = createSave(shared);
  one.recordWin(lv, 1, 50, true, true);
  two.markSeen('basic');
  expect(createSave(shared).onTime('x')).toBe(true);
  // no result, no mark
  expect(b.absorb({ onTime: { z: true } })).toBe(false);
});

test('a level won stays open when the one before it is not won (the order of the campaign changed)', () => {
  const s = createSave(store()), list = ['a', 'b', 'x', 'c', 'd'].map((id) => ({ id }));
  s.recordWin({ ...lv, id: 'a' }, 0, 50);
  s.recordWin(lv, 0, 50);
  expect(list.map((_, i) => s.isPlayable(list, i))).toEqual([true, true, true, true, false]);
  expect(s.nextUp(list)).toBe(1);
});
