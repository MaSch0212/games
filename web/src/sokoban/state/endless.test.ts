import { expect, test, vi } from 'vitest';
import { createEndless } from './endless';

const fake = () => ({ postMessage: vi.fn(), terminate: vi.fn(), onmessage: null as any, onerror: null as any });
const level = { rows: ['###'], used: ['ice'], par: 5, score: 9, tier: 2, label: 'Medium' };

test('a finished generation stores the level under the next number', async () => {
  const worker = fake();
  const e = createEndless(localStorage, () => worker, 1);
  const job = e.generate(e.settings());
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
  const job = e.generate(e.settings());
  job.cancel();
  worker.onmessage?.({ data: { type: 'done', level } });
  expect(await job.promise).toBeNull();
  expect(e.count()).toBe(0);
  expect(worker.terminate).toHaveBeenCalled();
});

test('garbage in storage starts empty with default settings', () => {
  localStorage.setItem('games.sokoban.endless.v1', '{"levels":"x"');
  const e = createEndless(localStorage, fake);
  expect([e.count(), e.settings().size]).toEqual([0, 'medium']);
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
  const job = e.generate(e.settings());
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
  const job = e.generate(e.settings());
  job.cancel();
  expect(await job.promise).toBeNull();
  expect(workers.map((w) => w.terminate.mock.calls.length > 0)).toEqual([true, true, true]);
});

test('levels stored under the old numbered ids are still found', () => {
  localStorage.setItem('games.sokoban.endless.v1', JSON.stringify({ n: 1, levels: [{ id: 'e1', n: 1, rows: ['#'] }] }));
  expect(createEndless(localStorage, fake, 1).find('e1')?.n).toBe(1);
});

test('"New level" draws a tier from the range with a random mix; a "Play custom" level makes another like it', async () => {
  const { e, workers } = pool();
  e.setRange([2, 3]);
  for (let k = 0; k < 20; k++) {
    const s = e.random();
    expect(['medium', 'hard']).toContain(s.difficulty);
    expect(['small', 'medium']).toContain(s.size); // the size suits the tier
  }
  e.setRange([5, 5]);
  expect(['medium', 'large']).toContain(e.random().size);
  e.setRange([1, 1]);
  expect(e.random()).toMatchObject({ size: 'small', difficulty: 'easy', feats: [], mix: true });
  e.setRange([2, 3]);
  expect(createEndless(localStorage, fake).range()).toEqual([2, 3]); // kept

  const job = e.generate({ size: 'large', difficulty: 'easy', feats: [], mix: false }); // no features: none at all
  expect(workers[0].postMessage.mock.calls[0][0].params).toMatchObject({ feats: [], mix: false });
  reply(workers[0], 1, true);
  const custom = (await job.promise)!;
  expect(e.nextFor(custom)).toEqual({ size: 'large', difficulty: 'easy', feats: [], mix: false });

  const plain = e.generate(e.random());
  reply(workers[3], 2, true);
  expect(e.nextFor((await plain.promise)!)).toMatchObject({ mix: true }); // and an older level without settings
  expect(e.nextFor({ ...custom, custom: undefined })).toMatchObject({ mix: true });
});
