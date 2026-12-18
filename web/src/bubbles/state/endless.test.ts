import { expect, test, vi } from 'vitest';
import { createEndless } from './endless';

const fake = () => ({ postMessage: vi.fn(), terminate: vi.fn(), onmessage: null as any, onerror: null as any });
const made = { cols: 9, seed: 1, rows: ['1'], shots: 5, par: 3, tier: 2, label: 'Medium', solution: [], exact: true };

test('"New level" aims at a tier from the range with special bubbles by chance; "Play custom" sends its choice', async () => {
  localStorage.clear();
  const workers: ReturnType<typeof fake>[] = [];
  const e = createEndless(localStorage, () => { const w = fake(); workers.push(w); return w; }, 1);
  e.setRange([4, 4]);
  const job = e.generate(e.random());
  expect(workers[0].postMessage.mock.calls[0][0]).toMatchObject({ target: 4, choice: null });
  workers[0].onmessage({ data: { type: 'done', level: made } });
  const random = (await job.promise)!;
  expect(random.custom).toBeUndefined();
  expect(e.nextFor(random)).toEqual({ range: [4, 4] });

  const own = e.generate({ difficulty: 'easy', feats: ['wild', 'bomb'] });
  const w = workers.find((x) => x.postMessage.mock.calls[0]?.[0].choice)!;
  expect(w.postMessage.mock.calls[0][0]).toMatchObject({ target: 1, choice: ['wild', 'bomb'] });
  w.onmessage({ data: { type: 'done', level: made } });
  const custom = (await own.promise)!;
  expect(e.nextFor(custom)).toEqual({ difficulty: 'easy', feats: ['wild', 'bomb'] });
  expect(createEndless(localStorage, fake).range()).toEqual([4, 4]);
});
