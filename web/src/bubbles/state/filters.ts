// Bubbles' level filter (shared/LevelFilters.tsx): 3 stars, Flawless and Optimal.
import type { BubbleLevel } from '../levels';
import { save } from './save';

/** Whether level `lv` still misses what `mode` asks for. */
export const missing = (mode: 'stars' | 'flawless' | 'optimal', lv: BubbleLevel) =>
  mode === 'stars' ? save.starsOf(lv) < 3 : mode === 'flawless' ? !save.flawless(lv.id) : !save.optimal(lv.id);
