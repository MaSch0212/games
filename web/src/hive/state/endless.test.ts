import { expect, test, vi } from 'vitest';
import { createEndless } from './endless';

const fake = () => ({ postMessage: vi.fn(), terminate: vi.fn(), onmessage: null as any, onerror: null as any });
const made = { w: 7, h: 5, rows: ['eh'], marks: ['..'], lines: [], tier: 2, stars: [1, 0], par: 60, features: ['count'], exact: true };

test('"New level" aims at a tier from the range; "Play custom" sends its features; both are kept, newest first', async () => {
  localStorage.clear();
  const workers: ReturnType<typeof fake>[] = [];
  const e = createEndless(localStorage, () => { const w = fake(); workers.push(w); return w; }, 1);
  e.setRange([4, 4]);
  const job = e.generate(e.random());
  expect(workers[0].postMessage.mock.calls[0][0]).toMatchObject({ tier: 4, features: null });
  workers[0].onmessage({ data: { type: 'done', level: made } });
  const random = (await job.promise)!;
  expect(random.label).toBe('medium');
  expect(e.nextFor(random)).toEqual({ range: [4, 4] });

  const mine = e.generate({ difficulty: 'easy', feats: ['radius'] });
  const w = workers.find((x) => x.postMessage.mock.calls[0]?.[0].features)!;
  expect(w.postMessage.mock.calls[0][0]).toMatchObject({ tier: 1, features: ['radius'] });
  w.onmessage({ data: { type: 'done', level: made } });
  const custom = (await mine.promise)!;
  expect(e.nextFor(custom)).toEqual({ difficulty: 'easy', feats: ['radius'], size: 'auto' });
  expect(e.list().map((l) => l.n)).toEqual([2, 1]);
  expect(createEndless(localStorage, fake).range()).toEqual([4, 4]);
});

test('the tilings on: all three by default and for an old save, sent to the workers, never none', () => {
  localStorage.clear();
  localStorage.setItem('games.hive.endless.v1', JSON.stringify({ n: 0, custom: { difficulty: 'mixed', feats: [] }, range: [1, 5], levels: [] }));
  const workers: ReturnType<typeof fake>[] = [];
  const e = createEndless(localStorage, () => { const w = fake(); workers.push(w); return w; }, 1);
  expect(e.tilings()).toEqual(['hex', 'oct', 'blocks']);
  e.setTilings(['oct']);
  e.setTilings([]);
  expect(e.tilings()).toEqual(['oct']);
  expect(createEndless(localStorage, fake).tilings()).toEqual(['oct']);
  e.generate(e.random());
  expect(workers[0].postMessage.mock.calls[0][0]).toMatchObject({ tilings: ['oct'] });
});

test('"Play custom" with a size and Extreme: both go to the worker, are kept for the next level, and an Extreme is named so', async () => {
  localStorage.clear();
  const workers: ReturnType<typeof fake>[] = [];
  const e = createEndless(localStorage, () => { const w = fake(); workers.push(w); return w; }, 1);
  e.setCustom({ difficulty: 'extreme', feats: [], size: 'huge' });
  expect(createEndless(localStorage, fake).custom()).toEqual({ difficulty: 'extreme', feats: [], size: 'huge' });
  const job = e.generate(e.custom());
  expect(workers[0].postMessage.mock.calls[0][0]).toMatchObject({ tier: 6, size: 'huge' });
  workers[0].onmessage({ data: { type: 'done', level: { ...made, tier: 5, extreme: true } } });
  const level = (await job.promise)!;
  expect([level.tier, level.label, level.extreme]).toEqual([5, 'extreme', true]);
  expect(e.nextFor(level)).toEqual({ difficulty: 'extreme', feats: [], size: 'huge' });
  expect(e.find(level.id)!.label).toBe('extreme');
  // a size the app does not know (a save from another version) is the difficulty's own
  localStorage.setItem('games.hive.endless.v1', JSON.stringify({ n: 0, custom: { difficulty: 'hard', feats: [], size: 'gigantic' }, range: [1, 5], levels: [] }));
  expect(createEndless(localStorage, fake).custom().size).toBe('auto');
});

