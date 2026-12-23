import { expect, test, vi } from 'vitest';
import { FEATURES } from '../core/endless-gen.js';
import { createEndless } from './endless';

const fake = () => ({ postMessage: vi.fn(), terminate: vi.fn(), onmessage: null as any, onerror: null as any });
const level = { rows: ['###'], used: ['ice'], par: 5, score: 9, tier: 2, label: 'Medium' };

test('a finished generation stores the level under the next number', async () => {
  const worker = fake();
  const e = createEndless(localStorage, () => worker, 1);
  const job = e.generate(e.random());
  worker.onmessage({ data: { type: 'done', level } });
  const def = (await job.promise)!;
  expect(def).toMatchObject({ n: 1, rows: ['###'], mech: ['ice'], tier: 2 });
  expect(def.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  expect([e.count(), e.find(def.id)?.par, e.page(0, 10).length]).toEqual([1, 5, 1]);
  expect(createEndless(localStorage, fake).count()).toBe(1);
});

test('a cancelled generation stores nothing and resolves null', async () => {
  const worker = fake();
  const e = createEndless(localStorage, () => worker, 1);
  const job = e.generate(e.random());
  job.cancel();
  worker.onmessage?.({ data: { type: 'done', level } });
  expect(await job.promise).toBeNull();
  expect(e.count()).toBe(0);
  expect(worker.terminate).toHaveBeenCalled();
});

test('garbage in storage starts empty with the Options at their start', () => {
  localStorage.setItem('games.crates.endless.v1', '{"levels":"x"');
  const e = createEndless(localStorage, fake);
  expect(e.count()).toBe(0);
  expect(e.options()).toEqual({ mode: 'mix', off: [], pick: [], size: [0, 2] });
});

const reply = (w: ReturnType<typeof fake>, tier: number, exact: boolean, score = 10) =>
  w.onmessage({ data: { type: 'done', level: { ...level, tier, exact, score } } });
const pool = () => {
  const workers: ReturnType<typeof fake>[] = [];
  const e = createEndless(localStorage, () => { const w = fake(); workers.push(w); return w; }, 3);
  return { e, workers };
};
const targetOf = (w: ReturnType<typeof fake>) => w.postMessage.mock.calls[0][0].target;

test('all workers aim for the same difficulty and the first exact level wins', async () => {
  const { e, workers } = pool();
  const job = e.generate(e.random());
  expect(workers.map(targetOf)).toEqual([targetOf(workers[0]), targetOf(workers[0]), targetOf(workers[0])]);
  expect([1, 2, 3, 4, 5]).toContain(targetOf(workers[0]));
  reply(workers[1], 3, true);
  expect((await job.promise)?.tier).toBe(3);
  expect(e.count()).toBe(1);
  expect(workers.every((w) => w.terminate.mock.calls.length > 0)).toBe(true);
});

test('without an exact level the one closest to the target is kept', async () => {
  const { e, workers } = pool();
  const job = e.generate({ size: 'medium', difficulty: 'expert', feats: [] });
  expect(targetOf(workers[0])).toBe(4);
  reply(workers[0], 2, false);
  reply(workers[1], 4, false);
  reply(workers[2], 3, false);
  expect((await job.promise)?.tier).toBe(4);
});

test('cancel stops every worker', async () => {
  const { e, workers } = pool();
  const job = e.generate(e.random());
  job.cancel();
  expect(await job.promise).toBeNull();
  expect(workers.map((w) => w.terminate.mock.calls.length > 0)).toEqual([true, true, true]);
});

test('levels stored under the old numbered ids are still found', () => {
  localStorage.setItem('games.crates.endless.v1', JSON.stringify({ n: 1, levels: [{ id: 'e1', n: 1, rows: ['#'] }] }));
  expect(createEndless(localStorage, fake, 1).find('e1')?.n).toBe(1);
});

const KEY = 'games.crates.endless.v1';
const many = (e: ReturnType<typeof createEndless>) => Array.from({ length: 60 }, () => e.random());

test('"New level" draws a tier from the range, a size that suits it and a random mix', () => {
  const { e } = pool();
  e.setRange([2, 3]);
  for (const s of many(e)) {
    expect(['medium', 'hard']).toContain(s.difficulty);
    expect(['small', 'medium']).toContain(s.size); // the size suits the tier
  }
  e.setRange([5, 5]);
  for (const s of many(e)) expect(['medium', 'large']).toContain(s.size); // Extra large never comes by itself
  e.setRange([1, 1]);
  expect(e.random()).toEqual({ size: 'small', difficulty: 'easy', feats: [], mix: true }); // nothing off: no allow, no pick
  e.setRange([2, 3]);
  expect(createEndless(localStorage, fake).range()).toEqual([2, 3]); // kept
});

test('the size is drawn within the range of the Options: one that suits the tier, else the nearest', () => {
  const { e } = pool();
  const sizes = (tier: number, size: [number, number]) => {
    e.setRange([tier, tier]);
    e.setOptions({ ...e.options(), size });
    return [...new Set(many(e).map((s) => s.size))].sort();
  };
  expect(sizes(2, [0, 3])).toEqual(['medium', 'small']);
  expect(sizes(2, [1, 3])).toEqual(['medium']);
  expect(sizes(1, [2, 3])).toEqual(['large']);
  expect(sizes(5, [0, 0])).toEqual(['small']);
  expect(sizes(5, [3, 3])).toEqual(['xlarge']);
});

test('the Options reach the workers and are kept; each way keeps its choice', () => {
  const { e, workers } = pool();
  e.setOptions({ ...e.options(), off: ['ice', 'color'], pick: ['door'] });
  e.generate(e.random()).cancel();
  const mix = workers[0].postMessage.mock.calls[0][0].params;
  expect(mix.allow).toHaveLength(FEATURES.length - 2);
  expect(mix.allow).not.toContain('ice');
  expect(mix.pick).toBeUndefined();

  e.setOptions({ ...e.options(), mode: 'pick' });
  e.generate(e.random()).cancel();
  const own = workers[3].postMessage.mock.calls[0][0].params;
  expect([own.pick, own.allow]).toEqual([['door'], undefined]);
  expect(createEndless(localStorage, fake).options()).toEqual({ mode: 'pick', off: ['color', 'ice'], pick: ['door'], size: [0, 2] });
  e.setOptions(e.start);
  expect(e.options()).toEqual(e.start);
});

test('a store from before Options: the same levels, numbers and range, Surprise me, and the old features wait as the pick', async () => {
  const levels = [
    { id: 'a', n: 7, rows: ['#'], custom: { size: 'xlarge', difficulty: 'easy', feats: ['ice'] } },
    { id: 'b', n: 8, rows: ['##'] },
  ];
  localStorage.setItem(KEY, JSON.stringify({ n: 8, levels, range: [2, 4], settings: { size: 'xlarge', difficulty: 'master', feats: ['ice', 'gone', 'color'], mix: false } }));
  const worker = fake();
  const e = createEndless(localStorage, () => worker, 1);
  expect(e.options()).toEqual({ mode: 'mix', off: [], pick: ['color', 'ice'], size: [0, 2] });
  expect(e.range()).toEqual([2, 4]);
  expect(e.page(0, 10)).toEqual([levels[1], levels[0]]);
  // after a win, a level made with Play custom too, "New level" goes by the Options
  expect(e.nextFor()).toMatchObject({ feats: [], mix: true });
  expect(e.nextFor().size).not.toBe('xlarge');
  const job = e.generate(e.nextFor());
  worker.onmessage({ data: { type: 'done', level } });
  expect((await job.promise)?.n).toBe(9);
  // stored in the new form, still the same
  const again = createEndless(localStorage, fake);
  expect([again.count(), again.range(), again.options()]).toEqual([3, [2, 4], e.options()]);
  expect(again.find('a')).toEqual(levels[0]);
});

test('broken Options fall back, the levels stay', () => {
  localStorage.setItem(KEY, JSON.stringify({ n: 1, levels: [{ id: 'a', n: 1, rows: ['#'] }], range: [4, 2], options: { mode: 'x', off: 'ice', pick: {}, size: [3, 9] } }));
  const e = createEndless(localStorage, fake);
  expect([e.count(), e.range(), e.options()]).toEqual([1, [1, 5], e.start]);
});
