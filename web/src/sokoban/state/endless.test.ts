import { expect, test, vi } from 'vitest';
import { createEndless } from './endless';

const fake = () => ({ postMessage: vi.fn(), terminate: vi.fn(), onmessage: null as any, onerror: null as any });
const level = { rows: ['###'], used: ['ice'], par: 5, score: 9, tier: 2, label: 'Medium' };

test('a finished generation stores the level under the next number', async () => {
  const worker = fake();
  const e = createEndless(localStorage, () => worker);
  const job = e.generate(e.settings());
  worker.onmessage({ data: { type: 'done', level } });
  expect(await job.promise).toMatchObject({ id: 'e1', n: 1, rows: ['###'], mech: ['ice'], tier: 2 });
  expect([e.count(), e.find('e1')?.par, e.page(0, 10).length]).toEqual([1, 5, 1]);
  expect(createEndless(localStorage, fake).count()).toBe(1);
});

test('a cancelled generation stores nothing and resolves null', async () => {
  const worker = fake();
  const e = createEndless(localStorage, () => worker);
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
