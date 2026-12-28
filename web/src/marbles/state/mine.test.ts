import { beforeEach, expect, test, vi } from 'vitest';
import type { Layout } from '../core/types';
import type { MarblesCheck, MyMarblesLevel } from './mine';

const field: Layout = { rows: ['#####', '#...1', '#####'], blocks: ['.....', '.A...', '.....'], kinds: ['A1'], exits: [] };
const ok: MarblesCheck = { status: 'ok', tier: 2, label: 'Medium', par: 9, features: ['ice'] };

let account: typeof import('../../shared/account');
let mod: typeof import('./mine');
beforeEach(async () => {
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.resetModules();
  account = await import('../../shared/account');
  mod = await import('./mine');
});

/** A server with one signed-in player; levels: what the account holds of Marbles (a level without a check comes back "unknown", as the Go server does). */
function server(levels: MyMarblesLevel[]) {
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (url === '/api/auth/providers') return Response.json({ providers: ['google'] });
    if (url === '/api/account') return Response.json({ identities: [{ provider: 'google', name: 'Ann', email: '' }] });
    if (url === '/api/marbles/levels/mine') {
      for (const l of JSON.parse(String(init!.body)).levels as MyMarblesLevel[]) {
        const i = levels.findIndex((x) => x.id === l.id);
        const kept = { ...l, check: l.check ?? { status: 'unknown' as const } };
        if (i < 0) levels.push(kept);
        else if (!levels[i].publishedAt && l.updatedAt > levels[i].updatedAt) levels[i] = kept;
      }
      return Response.json({ levels });
    }
    if (url === '/api/marbles/levels/publish') return Response.json({ ...JSON.parse(String(init!.body)), publishedAt: '2026-12-19T00:00:00Z' });
    return new Response('no', { status: 404 });
  }));
}

test('levels are kept on the device, a changed field drops its check, deletion leaves a marker', () => {
  const l = mod.mine.create('One', field, ok);
  expect(mod.playable(mod.mine.find(l.id)!)).toMatchObject({ id: l.id, rows: field.rows, tier: 2, label: 'Medium', par: 9, name: 'One', features: ['ice'] });
  const changed = { ...field, kinds: ['A2'] };
  mod.mine.update(l.id, 'One', changed);
  expect(mod.mine.find(l.id)!.check).toBeUndefined();
  expect(mod.playable(mod.mine.find(l.id)!)).toBeNull();
  // a check for what the level no longer is is not taken
  mod.mine.setCheck(l.id, field, ok);
  expect(mod.mine.find(l.id)!.check).toBeUndefined();
  mod.mine.setCheck(l.id, changed, ok);
  expect(mod.mine.find(l.id)!.check).toEqual(ok);
  // a new name only keeps the check
  mod.mine.update(l.id, 'Renamed', changed);
  expect(mod.mine.find(l.id)!.check).toEqual(ok);
  mod.mine.remove(l.id);
  expect(mod.mine.list()).toEqual([]);
  expect(mod.mine.snapshot()[0]).toMatchObject({ id: l.id, deleted: true });
  mod.mine.reload();
  expect(mod.mine.owns(l.id)).toBe(true);
});

test('signed in, levels go to the account and come back from other devices; the server\'s "unknown" is no check', async () => {
  const other: MyMarblesLevel = { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', name: 'From the phone', ...field, updatedAt: 5, check: { ...ok, features: undefined } as any };
  const held = [other];
  server(held);
  await account.refreshAccount();
  const here = mod.mine.create('Here', field);
  await mod.createMineSync().now();
  expect(held.map((x) => x.name)).toEqual(['From the phone', 'Here']);
  expect(mod.mine.list().map((x) => x.name).sort()).toEqual(['From the phone', 'Here']);
  expect(mod.mine.find(other.id)!.check).toMatchObject({ status: 'ok', features: [] });
  expect(mod.mine.find(here.id)!.check).toBeUndefined();
  // checked here meanwhile: the server's answer without a check does not take it away
  mod.mine.setCheck(here.id, field, ok);
  await mod.createMineSync().now();
  expect(mod.mine.find(here.id)!.check).toEqual(ok);
});

test('only a level that can be won can be shared, and a shared one never changes', async () => {
  server([]);
  const l = mod.mine.create('Draft', field);
  expect(await mod.mine.publish(l.id, 'Ann')).toBe('refused');
  mod.mine.setCheck(l.id, field, { status: 'unsolvable' });
  expect(await mod.mine.publish(l.id, 'Ann')).toBe('refused');
  mod.mine.setCheck(l.id, field, ok);
  expect(await mod.mine.publish(l.id, 'Ann')).toBe('signin');
  await account.refreshAccount();
  expect(await mod.mine.publish(l.id, 'Ann')).toBe('ok');
  expect(mod.mine.find(l.id)).toMatchObject({ author: 'Ann', publishedAt: '2026-12-19T00:00:00Z', check: ok });
  expect(mod.mine.update(l.id, 'Changed', field)).toBe(false);
  expect(mod.mine.remove(l.id)).toBe(false);
});

