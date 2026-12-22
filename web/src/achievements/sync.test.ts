// Signing in on a new device: the account's progress and its achievements arrive one after the other, in any order.
import { expect, test, vi } from 'vitest';

const wins = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`h${i}`, 0]));

test.each([['the progress first', 0, 30], ['the achievements first', 30, 0]])('signing in on a new device shows no banner for what the account has: %s', async (_, progressMs, achievementsMs) => {
  vi.resetModules();
  localStorage.clear();
  const later = <T,>(ms: number, body: T) => new Promise<Response>((done) => setTimeout(() => done(new Response(JSON.stringify(body))), ms));
  vi.stubGlobal('fetch', vi.fn((url: string) =>
    url === '/api/hive/progress' ? later(progressMs, { best: wins(40) }) : later(achievementsMs, { earned: { 'hive.test': [1000] }, devices: {} })));
  localStorage.setItem('games.account.providers', '["google"]');
  localStorage.setItem('games.account', '[{"provider":"google","name":"","email":""}]');
  const { createSync } = await import('../shared/sync');
  const { onSynced } = await import('../shared/synced');
  const { createSave } = await import('../hive/state/save');
  const { createAchievements } = await import('./store');
  const { createAchievementSync } = await import('./sync');
  const save = createSave();
  const store = createAchievements(() => false);
  store.register({
    game: 'hive', counters: [], groups: [], ready: async () => {},
    defs: [{ id: 'hive.test', game: 'hive', group: 'a', icon: 'star', tiers: [{ medal: 'bronze', goal: 10 }, { medal: 'silver', goal: 30 }], title: () => '', text: () => '' }],
    values: () => ({ 'hive.test': Object.keys(save.snapshot().best ?? {}).length }),
  });
  await store.check();
  const off = onSynced(store.settle);
  await Promise.all([createSync(save, '/api/hive/progress').now(), createAchievementSync(store).now()]);
  await store.check();
  off();
  expect(store.earned('hive.test')).toBe(2);
  expect(store.queue()).toEqual([]);
  vi.unstubAllGlobals();
});
