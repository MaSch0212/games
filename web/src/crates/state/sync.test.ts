import { beforeEach, expect, test, vi } from 'vitest';
import type { LevelDef } from './types';

const def = { id: 'a', par: 3 } as LevelDef;
type Server = { progress: Record<string, number>; status?: number; calls: string[] };

/** A server with one signed-in player whose account holds `progress`. */
function server(s: Server) {
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    s.calls.push(`${init?.method ?? 'GET'} ${url}`);
    if (s.status) return new Response('{}', { status: s.status });
    if (url === '/api/auth/providers') return Response.json({ providers: ['google', 'github'] });
    if (url === '/api/account') return Response.json({ identities: [{ provider: 'google', name: 'Ann', email: 'a@example.com' }] });
    if (url === '/api/progress') {
      const sent = JSON.parse(String(init!.body));
      for (const [id, moves] of Object.entries(sent.best as Record<string, number>)) s.progress[id] = Math.min(s.progress[id] ?? Infinity, moves);
      return Response.json({ best: s.progress, flawless: {}, seen: [] });
    }
    return new Response('no', { status: 404 });
  }));
}

let account: typeof import('../../shared/account');
let saves: typeof import('./save');
let sync: typeof import('./sync');
beforeEach(async () => {
  vi.unstubAllGlobals();
  vi.resetModules();
  account = await import('../../shared/account');
  saves = await import('./save');
  sync = await import('./sync');
});

test('signed out, nothing is sent', async () => {
  const s: Server = { progress: {}, calls: [] };
  server(s);
  saves.save.recordWin(def, 5, false);
  await sync.sync.now();
  expect(s.calls).toEqual([]);
});

test('signed in, the progress of both sides ends up on both', async () => {
  const s: Server = { progress: { b: 7 }, calls: [] };
  server(s);
  saves.save.recordWin(def, 5, false);
  await account.refreshAccount();
  expect(account.signedIn()).toBe(true);
  await sync.sync.now();
  expect(s.progress).toEqual({ a: 5, b: 7 });
  expect(saves.save.best('b')).toBe(7);
  expect(account.sync().status).toBe('ok');
});

test('offline, the account stays and the sync waits', async () => {
  const s: Server = { progress: {}, calls: [] };
  server(s);
  await account.refreshAccount();
  vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')));
  await account.refreshAccount();
  await sync.sync.now();
  expect([account.signedIn(), account.sync().status]).toEqual([true, 'offline']);
});

test('a session ended elsewhere signs this device out, its progress stays', async () => {
  const s: Server = { progress: {}, calls: [] };
  server(s);
  saves.save.recordWin(def, 5, false);
  await account.refreshAccount();
  s.status = 401;
  await sync.sync.now();
  expect(account.signedIn()).toBe(false);
  expect(saves.save.best('a')).toBe(5);
});

test('a win during a sync is sent before that sync is said to be done', async () => {
  const s: Server = { progress: {}, calls: [] };
  server(s);
  await account.refreshAccount();
  await sync.sync.now();
  const first = sync.sync.now(); // its snapshot is taken: the win below is not in it
  saves.save.recordWin(def, 5, false);
  await sync.sync.now();
  expect(s.progress).toEqual({ a: 5 });
  await first;
});
