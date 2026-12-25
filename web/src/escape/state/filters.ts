// Escape's level filter (shared/LevelFilters.tsx): 3 stars, Flawless and Optimal.
import type { EscapeLevel } from '../levels';
import { save } from './save';

/** Whether level `lv` still misses what `mode` asks for (three stars with a tip do not count). */
export const missing = (mode: 'stars' | 'flawless' | 'optimal', lv: EscapeLevel) =>
  mode === 'stars' ? save.starsOf(lv) < 3 || save.assisted(lv.id) : mode === 'flawless' ? !save.flawless(lv.id) : !save.optimal(lv.id);
