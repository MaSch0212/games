import { beforeEach, expect, test, vi } from 'vitest';
import { createEndless } from './endless';

const fake = () => ({ postMessage: vi.fn(), terminate: vi.fn(), onmessage: null as any, onerror: null as any });
const made = { rows: ['#'], blocks: ['.'], kinds: [], exits: [], par: 9, tier: 5, features: [], exact: true };
/** A store with `n` workers per level; `sent(k)`: what the k-th worker was asked for, `answer(k)`: it is done. */
const setup = (n: number) => {
  const workers: ReturnType<typeof fake>[] = [];
  const e = createEndless(localStorage, () => { const w = fake(); workers.push(w); return w; }, n);
  return { e, workers, sent: (k: number) => workers[k]!.postMessage.mock.calls[0]![0], answer: (k: number, level: object = made) => workers[k]!.onmessage({ data: { type: 'done', level } }) };
};
const settle = () => new Promise((r) => setTimeout(r, 0));
beforeEach(() => localStorage.clear());

test('the next level is made in the background by one worker; whoever asks before it is there gets the others to help, for the same tier', async () => {
  const { e, workers, sent, answer } = setup(3);
  const first = e.generate(e.random());
  expect(workers).toHaveLength(3);
  expect(sent(0).calm).toBe(false);
  answer(1);
  await first.promise;
  expect(workers).toHaveLength(4);
  expect(sent(3).calm).toBe(true);
  const second = e.generate(e.nextFor());
  expect(workers).toHaveLength(6);
  expect([sent(4).tier, sent(5).tier]).toEqual([sent(3).tier, sent(3).tier]);
  answer(5, { ...made, par: 11 });
  expect((await second.promise)!.par).toBe(11);
  expect(workers[3]!.terminate).toHaveBeenCalled(); // the one from the background has nothing to do any more
  expect(e.count()).toBe(2);
});

test('one that is ready is there at once', async () => {
  const { e, workers, answer } = setup(3);
  const first = e.generate(e.random());
  answer(0);
  await first.promise;
  answer(3, { ...made, par: 12 });
  await settle();
  expect((await e.generate(e.nextFor()).promise)!.par).toBe(12);
  expect(workers).toHaveLength(5); // the first three, the ready one, and the next in the background
});

test('Cancel stops everything that was at work', async () => {
  const { e, workers, answer } = setup(3);
  const first = e.generate(e.random());
  answer(0);
  await first.promise;
  const second = e.generate(e.nextFor());
  second.cancel();
  expect(await second.promise).toBeNull();
  expect(workers.slice(3).every((w) => w.terminate.mock.calls.length > 0)).toBe(true);
  expect(e.count()).toBe(1);
});
