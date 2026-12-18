import { beforeEach, describe, expect, it } from 'vitest';
import { bestScore, starLimits } from '../core/engine.js';
import { LEVELS } from '../levels';
import { createSave } from './save';

describe('bubbles save: Optimal badge', () => {
  beforeEach(() => localStorage.clear());

  const load = async () => createSave(localStorage);

  it('earns Optimal (and Flawless) in par shots without undo, keeps it after a worse win', async () => {
    const save = await load();
    const lv = LEVELS[0];
    const r = save.recordWin(lv, bestScore(lv), lv.par, false);
    expect(r).toMatchObject({ optimal: true, hadOptimal: false, beyond: false, flawless: true, hadFlawless: false, stars: 3 });
    expect(save.optimal(lv.id)).toBe(true);
    const again = save.recordWin(lv, 10, lv.shots - 1, false);
    expect(again).toMatchObject({ optimal: false, hadOptimal: true, hadFlawless: true });
    expect(save.optimal(lv.id)).toBe(true);
  });

  it('gives no Optimal with undo, and beyond below par', async () => {
    const save = await load();
    const lv = LEVELS[0];
    expect(save.recordWin(lv, bestScore(lv), lv.par, true).optimal).toBe(false);
    expect(save.optimal(lv.id)).toBe(false);
    expect(save.recordWin(lv, bestScore(lv), lv.par - 1, false)).toMatchObject({ optimal: true, beyond: true });
  });

  it('gives no Optimal in par shots without three stars', async () => {
    const save = await load();
    const lv = LEVELS[0];
    expect(save.recordWin(lv, starLimits(lv).three - 10, lv.par, false)).toMatchObject({ stars: 2, optimal: false });
  });

  it('does not count a cleared board under one star as solved', async () => {
    const save = await load();
    const lv = LEVELS[0];
    expect(save.recordWin(lv, starLimits(lv).one - 10, lv.par, false)).toMatchObject({ stars: 0, optimal: false });
    expect(save.isDone(lv)).toBe(false);
  });
});
