import { describe, expect, test } from 'vitest';
import { campaignSlots } from './core/campaign.js';
import { isWon, loadLevel } from './core/engine.js';
import { replay } from './core/solver.js';
import { LEVELS } from './levels';

describe('the campaign as shipped', () => {
  test('has a level for every slot, each with an id of its own', () => {
    expect(LEVELS.map((l) => [l.tier, l.features])).toEqual(campaignSlots().map((s) => [s.tier, s.features]));
    expect(new Set(LEVELS.map((l) => l.id)).size).toBe(LEVELS.length);
  });

  test.each(LEVELS.map((l, i) => [i + 1, l] as const))('level %i: its solution wins within its moves, its star lines rise', (_, def) => {
    const L = loadLevel(def), end = replay(L, def.solution)!;
    expect(isWon(L, end)).toBe(true);
    expect(end.moves).toBeLessThanOrEqual(def.moves);
    expect([...def.stars].sort((a, b) => a - b)).toEqual(def.stars);
  });
});
