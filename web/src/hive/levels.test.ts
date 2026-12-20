import { expect, test } from 'vitest';
import levels from '../../../server/internal/catalog/data/hive.json';
import { campaignSlots } from './core/campaign.js';
import { levelErrors, parse } from './core/rules.js';
import { isSolvable } from './core/solver.js';

const bySlot = new Map((levels as any[]).map((l) => [l.slot, l]));

test('every campaign slot has its level, a tiling slot one of its tiling, sound and solvable', () => {
  const slots = campaignSlots((levels as any[]).filter((l) => l.chapter === 'tail').length) as any[];
  expect(levels.length).toBe(slots.length);
  for (const s of slots.filter((x) => x.tiling)) {
    const l = bySlot.get(s.key);
    expect(l, s.key).toBeTruthy();
    expect(l.tiling, s.key).toBe(s.tiling);
    expect(levelErrors(l), s.key).toEqual([]);
    expect(isSolvable(parse(l)), s.key).toBe(true);
  }
});

test('a tiling intro is Easy with counts only', () => {
  for (const key of ['oct-intro', 'blocks-intro']) {
    const l = bySlot.get(key);
    expect(l?.tier, key).toBe(1);
    expect(l.lines, key).toEqual([]);
    expect(l.marks.join('').replace(/[.n]/g, ''), key).toBe('');
  }
});

// Stars and results are kept per level id: a hexagon level is never made anew. campaign-ids.json pins each hexagon
// slot's id (add a line for a new slot; a changed id means players lose that level's progress).
test('every hexagon level keeps its id', async () => {
  const pinned = (await import('./campaign-ids.json')).default as Record<string, string>;
  for (const [slot, id] of Object.entries(pinned)) expect(bySlot.get(slot)?.id, slot).toBe(id);
});
