import { beforeEach, expect, test, vi } from 'vitest';

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const level = (id: string) => ({ id, rows: ['###', '#@#', '###'] });
const offline = () => Promise.reject(new Error('offline'));
const sent: { level: string; stars: number; rows: string[]; app: string }[] = [];

/** A server answering with the given statuses, then 204. */
function server(...statuses: number[]) {
  vi.stubGlobal('fetch', vi.fn(async (_: string, init: RequestInit) => {
    const status = statuses.shift() ?? 204;
    if (status === 204) sent.push(JSON.parse(String(init.body)));
    return new Response(status === 204 ? null : 'no', { status });
  }));
}

let ratings: typeof import('./ratings');
beforeEach(async () => {
  vi.unstubAllGlobals();
  vi.resetModules();
  sent.length = 0;
  ratings = await import('./ratings');
});

test('a rating given offline is remembered, and sent once when the server is back', async () => {
  vi.stubGlobal('fetch', offline);
  ratings.rate(level(A), 4);
  await ratings.flush();
  expect(ratings.ratingOf(A)).toBe(4);
  server();
  await Promise.all([ratings.flush(), ratings.flush()]);
  await ratings.flush();
  expect(sent).toEqual([{ level: A, stars: 4, rows: level(A).rows, app: expect.stringMatching(/^\d/) }]);
});

test('a refused rating does not hold up the next one', async () => {
  vi.stubGlobal('fetch', offline);
  ratings.rate(level(A), 1);
  ratings.rate(level(B), 5);
  await ratings.flush();
  server(400);
  await ratings.flush();
  expect(sent.map((s) => s.level)).toEqual([B]);
});

test.each([500, 401, 429, 200])('after an answer of %d the rating is kept for later', async (status) => {
  server(status);
  ratings.rate(level(A), 3);
  await ratings.flush();
  server();
  await ratings.flush();
  expect(sent.map((s) => s.level)).toEqual([A]);
});

test('a vote cannot be changed', async () => {
  server();
  ratings.rate(level(A), 3);
  ratings.rate(level(A), 5);
  await ratings.flush();
  expect([ratings.ratingOf(A), sent.length]).toEqual([3, 1]);
});

test('works with blocked storage', async () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota'); });
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
  server();
  ratings.rate(level(A), 2);
  await ratings.flush();
  expect([ratings.ratingOf(A), sent.length]).toEqual([2, 1]);
});

test('works with broken stored data', () => {
  localStorage.setItem('games.sokoban.ratings.v1', '{"votes":null}');
  expect(ratings.ratingOf(A)).toBe(0);
});

test('only levels with a permanent id can be rated', () => {
  expect([ratings.canRate(A), ratings.canRate('e1')]).toEqual([true, false]);
});
