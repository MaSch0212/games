import { beforeEach, expect, test, vi } from 'vitest';
import { CUSTOM } from '../core/endless.js';
import { boardSizeFor, createEndless } from './endless';

const KEY = 'games.hive.endless.v1';
const ALL = ['hex', 'oct', 'blocks'];
const fake = () => ({ postMessage: vi.fn(), terminate: vi.fn(), onmessage: null as any, onerror: null as any });
const made = { w: 7, h: 5, rows: ['eh'], marks: ['..'], lines: [], tier: 2, stars: [1, 0], par: 60, features: ['count'], exact: true };
/** A store with one worker per level; `sent(k)`: what the k-th worker was asked for, `answer(k)`: it is done. */
const setup = () => {
  const workers: ReturnType<typeof fake>[] = [];
  const e = createEndless(localStorage, () => { const w = fake(); workers.push(w); return w; }, 1);
  return { e, workers, sent: (k: number) => workers[k].postMessage.mock.calls[0][0], answer: (k: number, level: object = made) => workers[k].onmessage({ data: { type: 'done', level } }) };
};
beforeEach(() => localStorage.clear());

test('"New level" aims at a tier from the range; a choice made by hand sends its features; both are kept, newest first', async () => {
  const { e, sent, answer } = setup();
  e.setRange([4, 4]);
  const job = e.generate(e.random());
  expect(sent(0)).toMatchObject({ tier: 4, features: null, size: 'auto', tilings: ALL });
  expect([sent(0).allow, sent(0).pick]).toEqual([undefined, undefined]); // nothing off: levels as ever
  answer(0);
  expect((await job.promise)!.label).toBe('medium');

  const mine = e.generate({ difficulty: 'easy', feats: ['radius'] });
  expect(sent(2)).toMatchObject({ tier: 1, features: ['radius'], size: 'auto' });
  answer(2);
  await mine.promise;
  // after it, "New level" goes by the range and the Options again, the one made ahead too
  expect(e.nextFor()).toEqual({ range: [4, 4], sizes: [0, 3], tilings: ALL });
  expect(sent(3)).toMatchObject({ tier: 4, features: null });
  expect(e.list().map((l) => l.n)).toEqual([2, 1]);
  expect(createEndless(localStorage, fake).range()).toEqual([4, 4]);
});

test('a choice made by hand with a size and Extreme: both go to the worker, and an Extreme is named so', async () => {
  const { e, sent, answer } = setup();
  const job = e.generate({ difficulty: 'extreme', feats: [], size: 'huge' });
  expect(sent(0)).toMatchObject({ tier: 6, size: 'huge' });
  answer(0, { ...made, tier: 5, extreme: true });
  const level = (await job.promise)!;
  expect([level.tier, level.label, level.extreme]).toEqual([5, 'extreme', true]);
  expect(e.find(level.id)!.label).toBe('extreme');
});

test('Extreme comes only when the range is pulled there, and is kept', () => {
  const { e, sent } = setup();
  expect(e.range()).toEqual([1, 5]);
  e.setRange([6, 6]);
  e.generate(e.random());
  expect(sent(0).tier).toBe(6);
  expect(createEndless(localStorage, fake).range()).toEqual([6, 6]);
  e.setRange([3, 7]);
  expect(e.range()).toEqual([1, 5]);
});

test('the Options reach the workers and are kept: clues, tilings (never none) and size', () => {
  const { e, sent } = setup();
  e.setRange([5, 5]);
  e.setOptions({ ...e.options(), off: ['hidden'], pick: ['line'], size: [0, 1], tilings: ['oct'] });
  e.generate(e.random()).cancel();
  expect(sent(0)).toMatchObject({ allow: CUSTOM.filter((f) => f !== 'hidden'), tilings: ['oct'], size: 'medium' });
  expect(sent(0).pick).toBeUndefined();
  e.setOptions({ ...e.options(), mode: 'pick' });
  e.generate(e.random()).cancel();
  expect([sent(1).allow, sent(1).pick]).toEqual([undefined, ['line']]);
  expect(createEndless(localStorage, fake).options()).toEqual({ mode: 'pick', off: ['hidden'], pick: ['line'], size: [0, 1], tilings: ['oct'] });
  e.setOptions({ ...e.options(), tilings: [] });
  expect(e.options().tilings).toEqual(ALL);
});

test('a size: the tier\'s own boards while the range holds them, else one within it, the nearest at worst', () => {
  for (const tier of [1, 2, 3, 4, 5, 6]) expect(boardSizeFor(tier, [0, 3])).toBe('auto');
  expect(boardSizeFor(1, [0, 1])).toBe('auto');
  expect(boardSizeFor(1, [0, 0])).toBe('small'); // one stop: that size alone
  expect(boardSizeFor(2, [1, 3])).toBe('medium');
  expect(boardSizeFor(1, [2, 3])).toBe('large');
  expect(boardSizeFor(6, [0, 1])).toBe('medium');
});

test('the level made ahead is taken while it still fits, and thrown away when the range or the Options change it', async () => {
  const { e, workers, sent, answer } = setup();
  e.setRange([3, 3]);
  const first = e.generate(e.random());
  answer(0);
  await first.promise;
  e.setOptions({ ...e.options(), pick: ['line'] }); // waits under "Only my pick": the next level is the same
  const second = e.generate(e.nextFor());
  expect(workers).toHaveLength(2); // no new worker: the one made ahead
  answer(1);
  expect((await second.promise)?.n).toBe(2);

  e.setOptions({ ...e.options(), tilings: ['blocks'] });
  const third = e.generate(e.nextFor());
  expect(workers[2].terminate).toHaveBeenCalled();
  expect(sent(3).tilings).toEqual(['blocks']);
  answer(3);
  await third.promise;
  expect(sent(4).tilings).toEqual(['blocks']); // and the next one ahead follows

  e.setRange([1, 1]);
  e.generate(e.nextFor());
  expect(workers[4].terminate).toHaveBeenCalled();
  expect(sent(5).tier).toBe(1);
});

test('a store from before Options: the same levels, numbers, range and tilings, Surprise me, and the old clues wait as the pick', () => {
  const levels = [{ ...made, id: 'a', n: 4, custom: { difficulty: 'easy', feats: ['line'], size: 'huge' } }, { ...made, id: 'b', n: 5 }];
  localStorage.setItem(KEY, JSON.stringify({ n: 5, custom: { difficulty: 'extreme', feats: ['line', 'gone', 'radius'], size: 'huge' }, range: [2, 4], tilings: ['oct'], levels }));
  const { e } = setup();
  expect(e.options()).toEqual({ mode: 'mix', off: [], pick: ['radius', 'line'], size: [0, 3], tilings: ['oct'] });
  expect(e.nextFor()).toEqual({ range: [2, 4], sizes: [0, 3], tilings: ['oct'] });
  expect(e.list()).toMatchObject([levels[1], levels[0]]);
  e.setRange([2, 5]); // stored in the new form
  const again = createEndless(localStorage, fake);
  expect([again.list(), again.options()]).toEqual([e.list(), e.options()]);
});

test('no tilings stored (a save from before them): all three; broken Options fall back, the levels stay', () => {
  localStorage.setItem(KEY, JSON.stringify({ n: 0, custom: { difficulty: 'mixed', feats: [] }, range: [1, 5], levels: [] }));
  expect(createEndless(localStorage, fake).options().tilings).toEqual(ALL);
  localStorage.setItem(KEY, JSON.stringify({ n: 1, range: [0, 9], options: { mode: 1, off: 'x', pick: {}, size: [2, 1], tilings: ['gone'] }, levels: [{ ...made, id: 'a', n: 1 }] }));
  const e = createEndless(localStorage, fake);
  expect([e.count(), e.range(), e.options()]).toEqual([1, [1, 5], e.start]);
});

test('a level stays the same object while others are made: the page that plays it is not set up anew', async () => {
  const { e, answer } = setup();
  const first = e.generate(e.random());
  answer(0);
  const { id } = (await first.promise)!, before = e.find(id);
  const second = e.generate(e.random()); // (the one made ahead)
  answer(1);
  await second.promise;
  expect(e.count()).toBe(2);
  expect(e.find(id)).toBe(before);
});
