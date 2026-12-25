import { beforeEach, expect, test, vi } from 'vitest';
import type { MyLevel } from './types';

const rows = ['#####', '#@$.#', '#####'];
const ok = { status: 'ok' as const, par: 1, score: 2, tier: 1, label: 'Easy', mech: [] };

let account: typeof import('../../shared/account');
let mod: typeof import('./mine');
beforeEach(async () => {
  vi.unstubAllGlobals();
  vi.resetModules();
  account = await import('../../shared/account');
  mod = await import('./mine');
});

/** A server with one signed-in player; levels: what the account holds. */
function server(levels: MyLevel[], calls: string[] = []) {
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    calls.push(`${init?.method ?? 'GET'} ${url}`);
    if (url === '/api/auth/providers') return Response.json({ providers: ['google'] });
    if (url === '/api/account') return Response.json({ identities: [{ provider: 'google', name: 'Ann', email: '' }] });
    if (url === '/api/levels/mine') {
      for (const l of JSON.parse(String(init!.body)).levels as MyLevel[]) {
        const i = levels.findIndex((x) => x.id === l.id);
        if (i < 0) levels.push(l);
        else if (!levels[i].publishedAt && l.updatedAt > levels[i].updatedAt) levels[i] = l;
      }
      return Response.json({ levels });
    }
    if (url === '/api/levels/publish') {
      const l = JSON.parse(String(init!.body));
      return Response.json({ ...l, publishedAt: '2026-12-11T00:00:00Z' });
    }
    return new Response('no', { status: 404 });
  }));
}

test('levels are kept on the device, a new layout drops its check, deletion leaves a marker', () => {
  const l = mod.mine.create('One', rows, ok);
  expect(mod.playable(mod.mine.find(l.id)!)).toMatchObject({ id: l.id, par: 1, name: 'One' });
  mod.mine.update(l.id, 'One', ['#####', '#@ $.#'.slice(0, 5), '#####']);
  expect(mod.mine.find(l.id)!.check).toBeUndefined();
  expect(mod.playable(mod.mine.find(l.id)!)).toBeNull();
  mod.mine.remove(l.id);
  expect(mod.mine.list()).toEqual([]);
  expect(mod.mine.snapshot()[0]).toMatchObject({ id: l.id, deleted: true });
  mod.mine.reload();
  expect(mod.mine.owns(l.id)).toBe(true);
});

test('signed in, levels go to the account and come back from other devices', async () => {
  const other: MyLevel = { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', name: 'From the phone', rows, updatedAt: 5, check: { status: 'ok', par: 1, score: 2, tier: 1, label: 'Easy' } as any };
  const held = [other];
  server(held);
  await account.refreshAccount();
  const l = mod.mine.create('Here', rows);
  await mod.createMineSync().now();
  expect(held.map((x) => x.name)).toEqual(['From the phone', 'Here']);
  expect(mod.mine.list().map((x) => x.name).sort()).toEqual(['From the phone', 'Here']);
  expect(mod.mine.find(other.id)!.check).toMatchObject({ status: 'ok', mech: [] }); // the server leaves out empty lists
  expect(mod.mine.find(l.id)).not.toBeNull();
});

test('only a solvable level can be shared, and a shared one never changes', async () => {
  server([]);
  const l = mod.mine.create('Draft', rows);
  expect(await mod.mine.publish(l.id, 'Ann')).toBe('refused'); // not checked yet
  mod.mine.setCheck(l.id, rows, ok);
  expect(await mod.mine.publish(l.id, 'Ann')).toBe('signin');
  await account.refreshAccount();
  expect(await mod.mine.publish(l.id, 'Ann')).toBe('ok');
  expect(mod.mine.find(l.id)).toMatchObject({ author: 'Ann', publishedAt: '2026-12-11T00:00:00Z' });
  expect(mod.mine.update(l.id, 'Changed', rows)).toBe(false);
  expect(mod.mine.remove(l.id)).toBe(false);
  expect(mod.mine.find(l.id)!.name).toBe('Draft');
});

test('the author can play an own level without a known solution, to try things out, but not an incomplete one', () => {
  const l = mod.mine.create('Try', rows);
  expect(mod.ownPlay(l)).toMatchObject({ experiment: 'unknown', def: { id: l.id, par: 0 } }); // not checked yet
  mod.mine.setCheck(l.id, rows, { status: 'unsolvable' });
  expect(mod.ownPlay(mod.mine.find(l.id)!)?.experiment).toBe('unsolvable');
  mod.mine.setCheck(l.id, rows, ok);
  expect(mod.ownPlay(mod.mine.find(l.id)!)).toEqual({ def: expect.objectContaining({ par: 1 }) });
  const incomplete = mod.mine.create('No player', ['#####', '# $.#', '#####']);
  expect(mod.ownPlay(incomplete)).toBeNull();
});

test('a copy keeps its copied mark through edits and syncing, and the mark is never taken away', () => {
  const { mine } = mod;
  const copy = mine.create('Copy', rows, ok, true);
  const fresh = mine.create('Fresh', rows, ok);
  expect(mine.find(fresh.id)!.copied).toBeUndefined();
  mine.update(copy.id, 'Edited', ['######', '#@$ .#', '######']);
  expect(mine.find(copy.id)).toMatchObject({ name: 'Edited', copied: true });
  // a newer version from the account without the mark (an older app) keeps it
  mine.absorb([{ ...mine.find(copy.id)!, copied: undefined, name: 'Newer', updatedAt: Date.now() + 1e6 }]);
  expect(mine.find(copy.id)).toMatchObject({ name: 'Newer', copied: true });
  // an older version with the mark sets it here too
  mine.absorb([{ ...mine.find(fresh.id)!, copied: true, name: 'Old', updatedAt: 1 }]);
  expect(mine.find(fresh.id)).toMatchObject({ name: 'Fresh', copied: true });
  const other = mine.create('Other', rows, ok);
  mine.markCopied(other.id);
  mine.reload();
  expect(mine.find(other.id)!.copied).toBe(true);
});

test('a check that ends late does not win over a newer edit from another device', () => {
  const l = mod.mine.create('Late', rows), theirs = { ...l, name: 'Theirs', updatedAt: l.updatedAt + 500 };
  vi.spyOn(Date, 'now').mockReturnValue(l.updatedAt + 9000);
  mod.mine.setCheck(l.id, rows, ok);
  vi.restoreAllMocks();
  expect(mod.mine.find(l.id)!.updatedAt).toBeGreaterThan(l.updatedAt); // the account hears of it
  mod.mine.absorb([theirs]);
  expect(mod.mine.find(l.id)!.name).toBe('Theirs');
});

test('an edit is newer than what it changes, whatever the clocks say', () => {
  const l = mod.mine.create('Late', rows), ahead = l.updatedAt + 1e6;
  mod.mine.absorb([{ ...l, name: 'From a fast clock', updatedAt: ahead }]);
  mod.mine.setCheck(l.id, rows, ok);
  const checked = mod.mine.find(l.id)!.updatedAt;
  expect(checked).toBeGreaterThan(ahead);
  mod.mine.update(l.id, 'Next', rows);
  expect(mod.mine.find(l.id)!.updatedAt).toBeGreaterThan(checked);
});

test('a check that found nothing is not sent, and does not replace one that did', () => {
  const l = mod.mine.create('Late', rows), sent = vi.fn();
  mod.mine.onChange(sent);
  mod.mine.setCheck(l.id, rows, { status: 'unknown' });
  expect(mod.mine.find(l.id)).toMatchObject({ check: { status: 'unknown' }, updatedAt: l.updatedAt });
  expect(sent).not.toHaveBeenCalled();
  mod.mine.absorb([{ ...l, check: ok, updatedAt: l.updatedAt + 1 }]);
  mod.mine.setCheck(l.id, rows, { status: 'unknown' });
  expect(mod.mine.find(l.id)!.check).toMatchObject({ status: 'ok' });
});
