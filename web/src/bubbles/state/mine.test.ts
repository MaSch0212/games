import { beforeEach, expect, test, vi } from 'vitest';
import type { BubbleCheck, MyBubbleLevel } from './mine';

const rows = ['11223344556', '1122334455'];
const ok: BubbleCheck = { status: 'ok', par: 3, shots: 6, points: 900, stars: [300, 500, 800], tier: 1, label: 'Easy', mech: [] };
const input = { rows, seed: 9, powers: false };

let account: typeof import('../../shared/account');
let mod: typeof import('./mine');
beforeEach(async () => {
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.resetModules();
  account = await import('../../shared/account');
  mod = await import('./mine');
});

/** A server with one signed-in player; levels: what the account holds of Bubbles. */
function server(levels: MyBubbleLevel[]) {
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (url === '/api/auth/providers') return Response.json({ providers: ['google'] });
    if (url === '/api/account') return Response.json({ identities: [{ provider: 'google', name: 'Ann', email: '' }] });
    if (url === '/api/bubbles/levels/mine') {
      for (const l of JSON.parse(String(init!.body)).levels as MyBubbleLevel[]) {
        const i = levels.findIndex((x) => x.id === l.id);
        if (i < 0) levels.push(l);
        else if (!levels[i].publishedAt && l.updatedAt > levels[i].updatedAt) levels[i] = l;
      }
      return Response.json({ levels });
    }
    if (url === '/api/bubbles/levels/publish') return Response.json({ ...JSON.parse(String(init!.body)), publishedAt: '2026-12-18T00:00:00Z' });
    return new Response('no', { status: 404 });
  }));
}

test('levels are kept on the device with their seed, a changed level drops its check, deletion leaves a marker', () => {
  const l = mod.mine.create('One', rows, 9, true, ok);
  expect(mod.playable(mod.mine.find(l.id)!)).toMatchObject({ id: l.id, cols: 11, seed: 9, powers: true, par: 3, shots: 6, name: 'One' });
  mod.mine.update(l.id, 'One', rows, 10, true);
  expect(mod.mine.find(l.id)!.check).toBeUndefined();
  expect(mod.playable(mod.mine.find(l.id)!)).toBeNull();
  // a check for what the level no longer is (the old seed) is not taken
  mod.mine.setCheck(l.id, { ...input, seed: 9 }, ok);
  expect(mod.mine.find(l.id)!.check).toBeUndefined();
  mod.mine.remove(l.id);
  expect(mod.mine.list()).toEqual([]);
  expect(mod.mine.snapshot()[0]).toMatchObject({ id: l.id, deleted: true });
  mod.mine.reload();
  expect(mod.mine.owns(l.id)).toBe(true);
});

test('signed in, levels go to the account and come back from other devices', async () => {
  const other: MyBubbleLevel = { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', name: 'From the phone', rows, seed: 4, updatedAt: 5, check: { ...ok, mech: undefined } as any };
  const held = [other];
  server(held);
  await account.refreshAccount();
  mod.mine.create('Here', rows, 9, false);
  await mod.createMineSync().now();
  expect(held.map((x) => x.name)).toEqual(['From the phone', 'Here']);
  expect(mod.mine.list().map((x) => x.name).sort()).toEqual(['From the phone', 'Here']);
  expect(mod.mine.find(other.id)!.check).toMatchObject({ status: 'ok', mech: [] });
});

test('only a level that can be cleared can be shared, and a shared one never changes', async () => {
  server([]);
  const l = mod.mine.create('Draft', rows, 9, false);
  expect(await mod.mine.publish(l.id, 'Ann')).toBe('refused');
  mod.mine.setCheck(l.id, input, ok);
  expect(await mod.mine.publish(l.id, 'Ann')).toBe('signin');
  await account.refreshAccount();
  expect(await mod.mine.publish(l.id, 'Ann')).toBe('ok');
  expect(mod.mine.find(l.id)).toMatchObject({ author: 'Ann', publishedAt: '2026-12-18T00:00:00Z' });
  expect(mod.mine.update(l.id, 'Changed', rows, 9, false)).toBe(false);
  expect(mod.mine.remove(l.id)).toBe(false);
});

test('a check that ends late does not win over a newer edit from another device', () => {
  const l = mod.mine.create('Late', rows, 9, false), theirs = { ...l, name: 'Theirs', updatedAt: l.updatedAt + 500 };
  vi.spyOn(Date, 'now').mockReturnValue(l.updatedAt + 9000);
  mod.mine.setCheck(l.id, { ...input, powers: false }, ok);
  vi.restoreAllMocks();
  expect(mod.mine.find(l.id)!.updatedAt).toBeGreaterThan(l.updatedAt); // the account hears of it
  mod.mine.absorb([theirs]);
  expect(mod.mine.find(l.id)!.name).toBe('Theirs');
});

test('an edit is newer than what it changes, whatever the clocks say', () => {
  const l = mod.mine.create('Late', rows, 9, false), ahead = l.updatedAt + 1e6;
  mod.mine.absorb([{ ...l, name: 'From a fast clock', updatedAt: ahead }]);
  mod.mine.setCheck(l.id, { ...input, powers: false }, ok);
  const checked = mod.mine.find(l.id)!.updatedAt;
  expect(checked).toBeGreaterThan(ahead);
  mod.mine.update(l.id, 'Next', rows, 9, false);
  expect(mod.mine.find(l.id)!.updatedAt).toBeGreaterThan(checked);
});

test('a check that found nothing is not sent, and does not replace one that did', () => {
  const l = mod.mine.create('Late', rows, 9, false), sent = vi.fn();
  mod.mine.onChange(sent);
  mod.mine.setCheck(l.id, { ...input, powers: false }, { status: 'unknown' });
  expect(mod.mine.find(l.id)).toMatchObject({ check: { status: 'unknown' }, updatedAt: l.updatedAt });
  expect(sent).not.toHaveBeenCalled();
  mod.mine.absorb([{ ...l, check: ok, updatedAt: l.updatedAt + 1 }]);
  mod.mine.setCheck(l.id, { ...input, powers: false }, { status: 'unknown' });
  expect(mod.mine.find(l.id)!.check).toMatchObject({ status: 'ok' });
});
