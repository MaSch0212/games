// Jewels' level filter (shared/LevelFilters.tsx): 3 stars, Flawless and Optimal.
import type { JewelLevel } from '../levels';
import { save } from './save';

/** Whether level `lv` still misses what `mode` asks for. */
export const missing = (mode: 'stars' | 'flawless' | 'optimal', lv: JewelLevel) =>
  mode === 'stars' ? save.starsOf(lv) < 3 : mode === 'flawless' ? !save.flawless(lv.id) : !save.optimal(lv.id);
