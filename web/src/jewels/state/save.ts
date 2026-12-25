// Saved progress of Jewels (shared/levels/scored-save.ts); its second badge (`optimal`) is Gem Cutter: a win
// without undo with as many special jewels made by own moves as the level asks for, whatever its stars.
import { createScoredSave } from '../../shared/levels/scored-save';
import { starsFor } from '../core/engine.js';
import type { JewelLevel } from '../levels';

export const createSave = (storage?: Storage) => createScoredSave<JewelLevel>({ key: 'games.jewels.v1', starsFor, quick: true, over: (lv, made) => (lv.craft ? made - lv.craft : -1) }, storage);
export const save = createSave();
