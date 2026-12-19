import { beforeEach, expect, test, vi } from 'vitest';

beforeEach(() => { localStorage.clear(); vi.resetModules(); });

const level = { id: 'p1', name: 'Patched', author: 'Ann', w: 3, h: 2, rows: ['heE', 'eeh'], marks: ['.nn', 'nn.'], lines: [], tier: 2, label: 'Medium', stars: [1, 0], par: 60, features: ['count', 'patch'], publishedAt: '2026-12-19T20:00:00Z' };

test('a shared level keeps its patches when kept on the device and played', async () => {
  localStorage.setItem('games.hive.shared.v1', JSON.stringify([{ ...level, patches: ['.a.', '.a.'] }, { ...level, id: 'p2', patches: 'oops' }]));
  const mod = await import('./shared');
  expect(mod.sharedLevels().map((l) => l.id)).toEqual(['p1']);
  expect(mod.sharedDef(mod.sharedLevels()[0]).patches).toEqual(['.a.', '.a.']);
});
