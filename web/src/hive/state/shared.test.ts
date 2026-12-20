import { beforeEach, expect, test, vi } from 'vitest';

beforeEach(() => { localStorage.clear(); vi.resetModules(); });

const level = { id: 'p1', name: 'Patched', author: 'Ann', w: 3, h: 2, rows: ['heE', 'eeh'], marks: ['.nn', 'nn.'], lines: [], tier: 2, label: 'Medium', stars: [1, 0], par: 60, features: ['count', 'patch'], publishedAt: '2026-12-19T20:00:00Z' };

test('a shared level keeps its patches when kept on the device and played', async () => {
  localStorage.setItem('games.hive.shared.v1', JSON.stringify([{ ...level, patches: ['.a.', '.a.'] }, { ...level, id: 'p2', patches: 'oops' }]));
  const mod = await import('./shared');
  expect(mod.sharedLevels().map((l) => l.id)).toEqual(['p1']);
  expect(mod.sharedDef(mod.sharedLevels()[0]).patches).toEqual(['.a.', '.a.']);
});

test('a shared octagon or block level stays one: kept on the device and played as such; a bad tiling is dropped', async () => {
  const oct = { ...level, id: 'o1', w: 3, h: 3, rows: ['e.e', '.h.', 'e.E'], marks: ['n.n', '...', 'n.n'], tiling: 'oct' };
  const blocks = { ...level, id: 'b1', w: 2, h: 2, rows: ['ee', 'ee'], marks: ['n.', '..'], tiling: 'blocks', blocks: ['aa', 'aa'] };
  localStorage.setItem('games.hive.shared.v1', JSON.stringify([oct, blocks, { ...level, id: 'x1', tiling: 'tri' }, { ...blocks, id: 'x2', blocks: ['a'] }]));
  const mod = await import('./shared');
  expect(mod.sharedLevels().map((l) => l.id)).toEqual(['o1', 'b1']);
  expect(mod.sharedDef(mod.sharedLevels()[0]).tiling).toBe('oct');
  expect(mod.sharedDef(mod.sharedLevels()[1])).toMatchObject({ tiling: 'blocks', blocks: ['aa', 'aa'] });
});
