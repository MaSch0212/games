import { beforeEach, expect, test, vi } from 'vitest';
import type { JewelCheck, Layout, MyJewelLevel } from './mine';

const board: Layout = { rows: ['*.*.*.', '*.K.*.', '*.*.S1'], frost: ['000', '010', '000'], colors: 5, seed: 7, turn: true, goals: { collect: { c: 9, a: 12 }, frost: true } };
const ok: JewelCheck = { status: 'ok', moves: 12, craft: 2, stars: [1, 900, 1400], tier: 2, label: 'Medium', features: ['collect', 'frost'], solution: [{ kind: 'turn', at: 0 }] };

let account: typeof import('../../shared/account');
let mod: typeof import('./mine');
beforeEach(async () => {
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.resetModules();
  account = await import('../../shared/account');
  mod = await import('./mine');
});

/** A server with one signed-in player; levels: what the account holds of Jewels (a level without a check comes back "unknown", as the Go server does). */
function server(levels: MyJewelLevel[]) {
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (url === '/api/auth/providers') return Response.json({ providers: ['google'] });
    if (url === '/api/account') return Response.json({ identities: [{ provider: 'google', name: 'Ann', email: '' }] });
    if (url === '/api/jewels/levels/mine') {
      for (const l of JSON.parse(String(init!.body)).levels as MyJewelLevel[]) {
        const i = levels.findIndex((x) => x.id === l.id);
        const kept = { ...l, check: l.check ?? { status: 'unknown' as const } };
        if (i < 0) levels.push(kept);
        else if (!levels[i].publishedAt && l.updatedAt > levels[i].updatedAt) levels[i] = kept;
      }
      return Response.json({ levels });
    }
    if (url === '/api/jewels/levels/publish') return Response.json({ ...JSON.parse(String(init!.body)), publishedAt: '2026-12-25T00:00:00Z' });
    return new Response('no', { status: 404 });
  }));
}

test('levels are kept on the device, a changed layout drops its check, deletion leaves a marker', () => {
  const l = mod.mine.create('One', board, ok);
  const { status, ...found } = ok;
  expect(mod.playable(mod.mine.find(l.id)!)).toEqual({ id: l.id, name: 'One', ...board, ...found });
  const changed = { ...board, seed: 8 };
  mod.mine.update(l.id, 'One', changed);
  expect(mod.mine.find(l.id)!.check).toBeUndefined();
  expect(mod.playable(mod.mine.find(l.id)!)).toBeNull();
  // a check for what the level no longer is is not taken
  mod.mine.setCheck(l.id, board, ok);
  expect(mod.mine.find(l.id)!.check).toBeUndefined();
  mod.mine.setCheck(l.id, changed, ok);
  // a new name only keeps the check
  mod.mine.update(l.id, 'Renamed', changed);
  expect(mod.mine.find(l.id)).toMatchObject({ name: 'Renamed', check: ok });
  mod.mine.remove(l.id);
  expect(mod.mine.list()).toEqual([]);
  expect(mod.mine.snapshot()[0]).toMatchObject({ id: l.id, deleted: true });
  mod.mine.reload();
  expect(mod.mine.owns(l.id)).toBe(true);
});

test('what says nothing is not kept, and the order of the goals does not matter', () => {
  const l = mod.mine.create('Plain', { ...board, frost: ['000', '000', '000'], turn: false, goals: { points: 0, collect: { c: 2, a: 1, b: 0 }, keys: false } });
  expect(mod.mine.find(l.id)).not.toHaveProperty('frost');
  expect(mod.mine.find(l.id)).not.toHaveProperty('turn');
  expect(mod.mine.find(l.id)!.goals).toEqual({ collect: { a: 1, c: 2 } });
  expect(mod.layoutKey(l)).toBe(mod.layoutKey({ ...l, goals: { collect: { a: 1, c: 2 } } }));
  // frost and turning taken away again
  const full = mod.mine.create('Full', board);
  mod.mine.update(full.id, 'Full', { ...board, frost: undefined, turn: false });
  expect([mod.mine.find(full.id)!.frost, mod.mine.find(full.id)!.turn]).toEqual([undefined, undefined]);
});

test('an update that changes nothing is no change to send', () => {
  const l = mod.mine.create('Same', board, ok), at = l.updatedAt;
  expect(mod.mine.update(l.id, 'Same', { ...board })).toBe(true);
  mod.mine.setCheck(l.id, board, ok);
  expect(mod.mine.find(l.id)!.updatedAt).toBe(at);
});

test('signed in, levels go to the account and come back from other devices; the server\'s "unknown" is no check', async () => {
  const other = { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', name: 'From the phone', ...board, updatedAt: 5, check: { ...ok, features: undefined } } as unknown as MyJewelLevel;
  const held = [other];
  server(held);
  await account.refreshAccount();
  const here = mod.mine.create('Here', board);
  await mod.createMineSync().now();
  expect(held.map((x) => x.name)).toEqual(['From the phone', 'Here']);
  expect(mod.mine.list().map((x) => x.name).sort()).toEqual(['From the phone', 'Here']);
  expect(mod.mine.find(other.id)!.check).toEqual({ ...ok, features: [] });
  expect(mod.mine.find(here.id)!.check).toBeUndefined();
  // checked here meanwhile: the server's answer without a check does not take it away
  mod.mine.setCheck(here.id, board, ok);
  await mod.createMineSync().now();
  expect(mod.mine.find(here.id)!.check).toEqual(ok);
});

test('only a level with a known way to win can be shared, and a shared one never changes', async () => {
  server([]);
  const l = mod.mine.create('Draft', board);
  expect(await mod.mine.publish(l.id, 'Ann')).toBe('refused');
  mod.mine.setCheck(l.id, board, { status: 'unsolvable' });
  expect(await mod.mine.publish(l.id, 'Ann')).toBe('refused');
  mod.mine.setCheck(l.id, board, ok);
  expect(await mod.mine.publish(l.id, 'Ann')).toBe('signin');
  await account.refreshAccount();
  expect(await mod.mine.publish(l.id, 'Ann')).toBe('ok');
  expect(mod.mine.find(l.id)).toMatchObject({ author: 'Ann', publishedAt: '2026-12-25T00:00:00Z', check: ok });
  expect(mod.mine.update(l.id, 'Changed', board)).toBe(false);
  expect(mod.mine.remove(l.id)).toBe(false);
});

test('a check that ends late does not win over a newer edit from another device', () => {
  const l = mod.mine.create('Late', board), theirs = { ...l, name: 'Theirs', updatedAt: l.updatedAt + 500 };
  vi.spyOn(Date, 'now').mockReturnValue(l.updatedAt + 9000);
  mod.mine.setCheck(l.id, board, ok);
  vi.restoreAllMocks();
  expect(mod.mine.find(l.id)!.updatedAt).toBeGreaterThan(l.updatedAt); // the account hears of it
  mod.mine.absorb([theirs]);
  expect(mod.mine.find(l.id)!.name).toBe('Theirs');
});

test('an edit is newer than what it changes, whatever the clocks say', () => {
  const l = mod.mine.create('Late', board), ahead = l.updatedAt + 1e6;
  mod.mine.absorb([{ ...l, name: 'From a fast clock', updatedAt: ahead }]);
  mod.mine.setCheck(l.id, board, ok);
  const checked = mod.mine.find(l.id)!.updatedAt;
  expect(checked).toBeGreaterThan(ahead);
  mod.mine.update(l.id, 'Next', board);
  expect(mod.mine.find(l.id)!.updatedAt).toBeGreaterThan(checked);
});

test('a check that found nothing is not sent, and does not replace one that did', () => {
  const l = mod.mine.create('Late', board), sent = vi.fn();
  mod.mine.onChange(sent);
  mod.mine.setCheck(l.id, board, { status: 'unknown' });
  expect(mod.mine.find(l.id)).toMatchObject({ check: { status: 'unknown' }, updatedAt: l.updatedAt });
  expect(sent).not.toHaveBeenCalled();
  mod.mine.absorb([{ ...l, check: ok, updatedAt: l.updatedAt + 1 }]);
  mod.mine.setCheck(l.id, board, { status: 'unknown' });
  expect(mod.mine.find(l.id)!.check).toMatchObject({ status: 'ok' });
});
