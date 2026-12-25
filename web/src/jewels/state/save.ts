// Saved progress of Jewels (shared/levels/scored-save.ts); Optimal is a win within par, whatever its stars.
import { createScoredSave } from '../../shared/levels/scored-save';
import { starsFor } from '../core/engine.js';
import type { JewelLevel } from '../levels';

export const createSave = (storage?: Storage) => createScoredSave<JewelLevel>({ key: 'games.jewels.v1', starsFor, quick: true }, storage);
export const save = createSave();
