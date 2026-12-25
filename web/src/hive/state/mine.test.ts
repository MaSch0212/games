import { beforeEach, expect, test, vi } from 'vitest';
import type { HiveCheck, Layout, MyHiveLevel } from './mine';

const comb: Layout = { w: 3, h: 2, rows: ['heE', 'eeh'], marks: ['.nn', 'nn.'], lines: [[0, 0, 's', '']] };
const ok: HiveCheck = { status: 'ok', tier: 2, label: 'Medium', stars: [1, 0], par: 90, features: ['count', 'line'] };

let account: typeof import('../../shared/account');
let mod: typeof import('./mine');
beforeEach(async () => {
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.resetModules();
  account = await import('../../shared/account');
  mod = await import('./mine');
});

/** A server with one signed-in player; levels: what the account holds of Hive (a level without a check comes back "unknown", as the Go server does). */
function server(levels: MyHiveLevel[]) {
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (url === '/api/auth/providers') return Response.json({ providers: ['google'] });
    if (url === '/api/account') return Response.json({ identities: [{ provider: 'google', name: 'Ann', email: '' }] });
    if (url === '/api/hive/levels/mine') {
      for (const l of JSON.parse(String(init!.body)).levels as MyHiveLevel[]) {
        const i = levels.findIndex((x) => x.id === l.id);
        const kept = { ...l, check: l.check ?? { status: 'unknown' as const } };
        if (i < 0) levels.push(kept);
        else if (!levels[i].publishedAt && l.updatedAt > levels[i].updatedAt) levels[i] = kept;
      }
      return Response.json({ levels });
    }
    if (url === '/api/hive/levels/publish') return Response.json({ ...JSON.parse(String(init!.body)), publishedAt: '2026-12-19T00:00:00Z' });
    return new Response('no', { status: 404 });
  }));
}

test('levels are kept on the device, a changed comb drops its check, deletion leaves a marker', () => {
  const l = mod.mine.create('One', comb, ok);
  expect(mod.playable(mod.mine.find(l.id)!)).toMatchObject({ id: l.id, w: 3, h: 2, tier: 2, label: 'medium', stars: [1, 0], par: 90, name: 'One', features: ['count', 'line'] });
  const changed = { ...comb, lines: [] };
  mod.mine.update(l.id, 'One', changed);
  expect(mod.mine.find(l.id)!.check).toBeUndefined();
  expect(mod.playable(mod.mine.find(l.id)!)).toBeNull();
  // a check for what the level no longer is is not taken
  mod.mine.setCheck(l.id, comb, ok);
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
  const other: MyHiveLevel = { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', name: 'From the phone', ...comb, updatedAt: 5, check: { ...ok, features: undefined } as any };
  const held = [other];
  server(held);
  await account.refreshAccount();
  const here = mod.mine.create('Here', comb);
  await mod.createMineSync().now();
  expect(held.map((x) => x.name)).toEqual(['From the phone', 'Here']);
  expect(mod.mine.list().map((x) => x.name).sort()).toEqual(['From the phone', 'Here']);
  expect(mod.mine.find(other.id)!.check).toMatchObject({ status: 'ok', features: [] });
  expect(mod.mine.find(here.id)!.check).toBeUndefined();
  // checked here meanwhile: the server's answer without a check does not take it away
  mod.mine.setCheck(here.id, comb, ok);
  await mod.createMineSync().now();
  expect(mod.mine.find(here.id)!.check).toEqual(ok);
});

test('only a level that can be won without a guess can be shared, and a shared one never changes', async () => {
  server([]);
  const l = mod.mine.create('Draft', comb);
  expect(await mod.mine.publish(l.id, 'Ann')).toBe('refused');
  mod.mine.setCheck(l.id, comb, { status: 'unsolvable' });
  expect(await mod.mine.publish(l.id, 'Ann')).toBe('refused');
  mod.mine.setCheck(l.id, comb, ok);
  expect(await mod.mine.publish(l.id, 'Ann')).toBe('signin');
  await account.refreshAccount();
  expect(await mod.mine.publish(l.id, 'Ann')).toBe('ok');
  expect(mod.mine.find(l.id)).toMatchObject({ author: 'Ann', publishedAt: '2026-12-19T00:00:00Z', check: ok });
  expect(mod.mine.update(l.id, 'Changed', comb)).toBe(false);
  expect(mod.mine.remove(l.id)).toBe(false);
});

test('patches stay with an own level: kept, played, synced, and a changed patch drops the check', async () => {
  const withPatch: Layout = { ...comb, patches: ['.a.', '.a.'] };
  const l = mod.mine.create('Patched', withPatch, ok);
  expect(mod.mine.find(l.id)!.patches).toEqual(['.a.', '.a.']);
  expect(mod.playable(mod.mine.find(l.id)!)!.patches).toEqual(['.a.', '.a.']);
  mod.mine.update(l.id, 'Patched', { ...comb, patches: ['aa.', '...'] });
  expect(mod.mine.find(l.id)!.check).toBeUndefined();
  vi.resetModules();
  const again = await import('./mine');
  expect(again.mine.find(l.id)!.patches).toEqual(['aa.', '...']);
  const held: MyHiveLevel[] = [];
  server(held);
  await account.refreshAccount();
  await mod.createMineSync().now();
  expect(held.find((x) => x.id === l.id)!.patches).toEqual(['aa.', '...']);
});

test('a level turned back into hexagons loses its tiling', () => {
  const l = mod.mine.create('Blocks', { ...comb, tiling: 'blocks', blocks: ['...', '...'] });
  mod.mine.update(l.id, 'Blocks', comb);
  expect(mod.mine.find(l.id)!.tiling).toBeUndefined();
  expect(mod.mine.find(l.id)!.blocks).toBeUndefined();
});

test('a check that ends late does not win over a newer edit from another device', () => {
  const l = mod.mine.create('Late', comb), theirs = { ...l, name: 'Theirs', updatedAt: l.updatedAt + 500 };
  vi.spyOn(Date, 'now').mockReturnValue(l.updatedAt + 9000);
  mod.mine.setCheck(l.id, comb, ok);
  vi.restoreAllMocks();
  expect(mod.mine.find(l.id)!.updatedAt).toBeGreaterThan(l.updatedAt); // the account hears of it
  mod.mine.absorb([theirs]);
  expect(mod.mine.find(l.id)!.name).toBe('Theirs');
});

test('an edit is newer than what it changes, whatever the clocks say', () => {
  const l = mod.mine.create('Late', comb), ahead = l.updatedAt + 1e6;
  mod.mine.absorb([{ ...l, name: 'From a fast clock', updatedAt: ahead }]);
  mod.mine.setCheck(l.id, comb, ok);
  const checked = mod.mine.find(l.id)!.updatedAt;
  expect(checked).toBeGreaterThan(ahead);
  mod.mine.update(l.id, 'Next', comb);
  expect(mod.mine.find(l.id)!.updatedAt).toBeGreaterThan(checked);
});

test('a check that found nothing is not sent, and does not replace one that did', () => {
  const l = mod.mine.create('Late', comb), sent = vi.fn();
  mod.mine.onChange(sent);
  mod.mine.setCheck(l.id, comb, { status: 'unknown' });
  expect(mod.mine.find(l.id)).toMatchObject({ check: { status: 'unknown' }, updatedAt: l.updatedAt });
  expect(sent).not.toHaveBeenCalled();
  mod.mine.absorb([{ ...l, check: ok, updatedAt: l.updatedAt + 1 }]);
  mod.mine.setCheck(l.id, comb, { status: 'unknown' });
  expect(mod.mine.find(l.id)!.check).toMatchObject({ status: 'ok' });
});
