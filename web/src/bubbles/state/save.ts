// Saved progress of Bubbles (shared/levels/scored-save.ts); Optimal takes three stars.
// v2: scores instead of the bubbles left (Bubbles was in Beta then: the old progress started over).
import { createScoredSave } from '../../shared/levels/scored-save';
import { starsFor } from '../core/engine.js';
import type { BubbleLevel } from '../levels';

export const createSave = (storage?: Storage) => createScoredSave<BubbleLevel>({ key: 'games.bubbles.v2', starsFor, over: (lv, shots) => lv.par - shots }, storage);
export const save = createSave();
