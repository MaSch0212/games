import { beforeEach, expect, test, vi } from 'vitest';

beforeEach(() => { localStorage.clear(); vi.unstubAllGlobals(); vi.resetModules(); });

const level = {
  id: 's1', name: 'Icy', author: 'Ann', rows: ['*.*.*.', '*.*.*.', '*.*.*.'], colors: 4, seed: 3, goals: { points: 500 }, moves: 9, craft: 2,
  stars: [1, 600, 800], tier: 1, label: 'Easy', features: ['turn'], solution: [{ kind: 'turn', at: 0 }], publishedAt: '2026-12-25T00:00:00Z',
};

test('shared levels are kept on the device, the damaged ones left out', async () => {
  localStorage.setItem('games.jewels.shared.v1', JSON.stringify([level, null, { ...level, id: 's2', stars: [1] }, { ...level, id: 's3', author: undefined }]));
  expect((await import('./shared')).sharedLevels()).toEqual([level]);
});

test('one that uses no feature comes without them and can be played', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ levels: [{ ...level, features: null }] })));
  const mod = await import('./shared');
  expect(await mod.findShared('s1')).toEqual({ ...level, features: [] });
  expect([mod.sharedState(), await mod.findShared('nope')]).toEqual(['ok', null]);
});

test('without the network the last list stays', async () => {
  localStorage.setItem('games.jewels.shared.v1', JSON.stringify([level]));
  vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('offline'); }));
  const mod = await import('./shared');
  await mod.refreshShared();
  expect([mod.sharedState(), mod.sharedLevels().length]).toEqual(['offline', 1]);
});
