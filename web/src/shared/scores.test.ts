import { expect, test, vi } from 'vitest';
import * as account from './account';
import { flushScores, localDay, submitScore } from './scores';

type Sent = { game: string; mode: string; day: string; value: number };

/** A server that takes scores while signed in (or answers with status), and records what it got. */
function serve(signedIn: boolean, status = 204) {
  const sent: Sent[] = [];
  const state = { signedIn, status, offline: false };
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (url === '/api/auth/providers') return Response.json({ providers: ['google'] });
    if (url === '/api/account') return state.signedIn ? Response.json({ identities: [{ provider: 'google', name: 'Ann', email: '' }] }) : new Response('{}', { status: 401 });
    if (url === '/api/scores') {
      if (state.offline) throw new TypeError('offline');
      if (!state.signedIn) return new Response('{}', { status: 401 });
      sent.push(JSON.parse(String(init?.body)));
      return new Response(null, { status: state.status });
    }
    return new Response('no', { status: 404 });
  }));
  return { sent, state };
}

const pending = () => JSON.parse(localStorage.getItem('games.scores.pending') ?? '{}');

test('a signed-in player\'s score goes out at once, for today', async () => {
  const { sent } = serve(true);
  await account.refreshAccount();
  submitScore('bubbles', 'zen', 1234.7);
  await flushScores();
  expect(sent).toEqual([{ game: 'bubbles', mode: 'zen', day: localDay(), value: 1234 }]);
  expect(pending()).toEqual({});
});

test('signed out or offline, the best value per day waits and goes out after signing in', async () => {
  const { sent, state } = serve(false);
  await account.refreshAccount();
  submitScore('bubbles', 'rush', 60_000, '2000-01-01'); // too old to keep
  const today = localDay();
  submitScore('bubbles', 'rush', 60_000);
  submitScore('bubbles', 'rush', 45_000); // a worse run of the same day changes nothing
  submitScore('bubbles', 'zen', 100);
  submitScore('bubbles', 'zen', 250);
  submitScore('bubbles', 'zen', -1); // nonsense is ignored
  submitScore('bubbles', 'zen', Number.NaN);
  await flushScores();
  expect(sent).toEqual([]);
  expect(pending()).toMatchObject({ [`bubbles|rush|${today}`]: 60_000, [`bubbles|zen|${today}`]: 250 });

  state.signedIn = true;
  state.offline = true;
  await account.refreshAccount();
  await flushScores();
  expect(sent).toEqual([]);

  state.offline = false;
  await flushScores();
  expect(sent).toEqual([
    { game: 'bubbles', mode: 'rush', day: today, value: 60_000 },
    { game: 'bubbles', mode: 'zen', day: today, value: 250 },
  ]);
  expect(pending()).toEqual({});
});

test('a server error keeps the value; it never throws', async () => {
  const { sent, state } = serve(true, 500);
  await account.refreshAccount();
  submitScore('bubbles', 'zen', 10);
  await flushScores();
  expect(sent).toHaveLength(1);
  expect(pending()).toEqual({ [`bubbles|zen|${localDay()}`]: 10 });
  state.status = 204;
  vi.stubGlobal('localStorage', undefined);
  expect(() => submitScore('bubbles', 'zen', 20)).not.toThrow();
  vi.unstubAllGlobals();
});
