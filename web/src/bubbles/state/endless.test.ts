import { beforeEach, expect, test, vi } from 'vitest';
import { CUSTOM } from '../core/endless-gen.js';
import { createEndless } from './endless';

const KEY = 'games.bubbles.endless.v1';
const fake = () => ({ postMessage: vi.fn(), terminate: vi.fn(), onmessage: null as any, onerror: null as any });
const made = { cols: 9, seed: 1, rows: ['1'], shots: 5, par: 3, tier: 2, label: 'Medium', solution: [], exact: true };
/** A store with one worker per level; `sent(k)`: what the k-th worker was asked for, `answer(k)`: it is done. */
const setup = () => {
  const workers: ReturnType<typeof fake>[] = [];
  const e = createEndless(localStorage, () => { const w = fake(); workers.push(w); return w; }, 1);
  return { e, workers, sent: (k: number) => workers[k].postMessage.mock.calls[0][0], answer: (k: number) => workers[k].onmessage({ data: { type: 'done', level: made } }) };
};
beforeEach(() => localStorage.clear());

test('"New level" aims at a tier from the range with special bubbles by chance; a choice made by hand is sent as it is', async () => {
  const { e, workers, sent, answer } = setup();
  e.setRange([4, 4]);
  const job = e.generate(e.random());
  expect(sent(0)).toMatchObject({ target: 4, choice: null });
  expect([sent(0).allow, sent(0).pick]).toEqual([undefined, undefined]); // nothing off: levels as ever
  answer(0);
  await job.promise;
  expect(sent(1)).toMatchObject({ target: 4, choice: null }); // the next one, in the background

  const own = e.generate({ difficulty: 'easy', feats: ['wild', 'bomb'] });
  expect(workers[1].terminate).toHaveBeenCalled();
  expect(sent(2)).toMatchObject({ target: 1, choice: ['wild', 'bomb'] });
  answer(2);
  await own.promise;
  // after it, "New level" goes by the range and the Options again
  expect(e.nextFor()).toEqual({ range: [4, 4] });
  expect(sent(3)).toMatchObject({ target: 4, choice: null });
  expect(createEndless(localStorage, fake).range()).toEqual([4, 4]);
});

test('the Options reach the workers and are kept; each way keeps its choice', () => {
  const { e, sent } = setup();
  e.setOptions({ ...e.options(), off: ['ice'], pick: ['key'] });
  e.generate(e.random()).cancel();
  expect(sent(0).allow).toEqual(CUSTOM.filter((f) => f !== 'ice'));
  expect(sent(0).pick).toBeUndefined();
  e.setOptions({ ...e.options(), mode: 'pick' });
  e.generate(e.random()).cancel();
  expect([sent(1).allow, sent(1).pick]).toEqual([undefined, ['key']]);
  expect(createEndless(localStorage, fake).options()).toEqual({ mode: 'pick', off: ['ice'], pick: ['key'] });
  e.setOptions(e.start);
  expect(e.random()).toEqual({ range: [1, 5] });
});

test('the level made ahead is taken while it still fits, and thrown away when the range or the Options change it', async () => {
  const { e, workers, sent, answer } = setup();
  e.setRange([3, 3]);
  const first = e.generate(e.random());
  answer(0);
  await first.promise;
  e.setOptions({ ...e.options(), pick: ['key'] }); // waits under "Only my pick": the next level is the same
  const second = e.generate(e.nextFor());
  expect(workers).toHaveLength(2); // no new worker: the one made ahead
  answer(1);
  expect((await second.promise)?.n).toBe(2);

  e.setOptions({ ...e.options(), off: ['stone'] });
  const third = e.generate(e.nextFor());
  expect(workers[2].terminate).toHaveBeenCalled();
  expect(sent(3).allow).not.toContain('stone');
  answer(3);
  await third.promise;
  expect(sent(4).allow).not.toContain('stone'); // and the next one ahead follows

  e.setRange([1, 1]);
  e.generate(e.nextFor());
  expect(workers[4].terminate).toHaveBeenCalled();
  expect(sent(5).target).toBe(1);
});

test('a store from before Options: the same levels, numbers and range, Surprise me, and the old special bubbles wait as the pick', () => {
  const levels = [{ id: 'a', n: 4, rows: ['1'], custom: { difficulty: 'easy', feats: ['ice'] } }, { id: 'b', n: 5, rows: ['2'] }];
  localStorage.setItem(KEY, JSON.stringify({ n: 5, custom: { difficulty: 'easy', feats: ['wild', 'gone', 'blast'] }, range: [2, 4], levels }));
  const { e } = setup();
  expect(e.options()).toEqual({ mode: 'mix', off: [], pick: ['blast', 'wild'] });
  expect(e.nextFor()).toEqual({ range: [2, 4] });
  expect(e.list()).toEqual([levels[1], levels[0]]);
  e.setRange([2, 5]); // stored in the new form
  const again = createEndless(localStorage, fake);
  expect([again.list(), again.options()]).toEqual([e.list(), e.options()]);
});

test('broken Options fall back, the levels stay', () => {
  localStorage.setItem(KEY, JSON.stringify({ n: 1, custom: 'x', range: 'x', options: { mode: 1, off: 'ice', pick: {} }, levels: [{ id: 'a', n: 1 }] }));
  const { e } = setup();
  expect([e.count(), e.range(), e.options()]).toEqual([1, [1, 5], e.start]);
});
