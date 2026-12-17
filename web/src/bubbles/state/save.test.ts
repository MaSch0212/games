import { beforeEach, describe, expect, it } from 'vitest';
import { LEVELS } from '../levels';
import { createSave } from './save';

describe('bubbles save: Par badge', () => {
  beforeEach(() => localStorage.clear());

  const load = async () => createSave(localStorage);

  it('earns Par (and Flawless) in par shots without undo, keeps it after a worse win', async () => {
    const save = await load();
    const lv = LEVELS[0];
    const r = save.recordWin(lv, lv.shots - lv.par, false);
    expect(r).toMatchObject({ par: true, hadPar: false, underPar: false, flawless: true, stars: 3 });
    expect(save.par(lv.id)).toBe(true);
    const again = save.recordWin(lv, 1, false);
    expect(again).toMatchObject({ par: false, hadPar: true });
    expect(save.par(lv.id)).toBe(true);
  });

  it('gives no Par with undo, and Beyond par below it', async () => {
    const save = await load();
    const lv = LEVELS[0];
    expect(save.recordWin(lv, lv.shots - lv.par, true).par).toBe(false);
    expect(save.par(lv.id)).toBe(false);
    expect(save.recordWin(lv, lv.shots - lv.par + 1, false)).toMatchObject({ par: true, underPar: true });
  });
});
