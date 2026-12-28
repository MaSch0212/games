// Marbles's level filter (shared/LevelFilters.tsx): 3 stars, Flawless and Swift (in Optimal's place, 'optimal' here).
import type { MarblesLevel } from '../levels';
import { save } from './save';

/** Whether level `lv` still misses what `mode` asks for (three stars with a tip do not count). */
export const missing = (mode: 'stars' | 'flawless' | 'optimal', lv: MarblesLevel) =>
  mode === 'stars' ? save.starsOf(lv) < 3 || save.assisted(lv.id) : mode === 'flawless' ? !save.flawless(lv.id) : !save.optimal(lv.id);
