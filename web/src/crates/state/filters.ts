// Crates' level filter (shared/LevelFilters.tsx): 3 stars without a tip, Flawless and Optimal.
import { save } from './save';
import type { LevelDef } from './types';

/** Whether level `lv` still misses what `mode` asks for. */
export const missing = (mode: 'stars' | 'flawless' | 'optimal', lv: LevelDef) => {
  switch (mode) {
    case 'stars': return save.starsOf(lv) < 3 || save.assisted(lv.id);
    case 'flawless': return !save.flawless(lv.id);
    case 'optimal': return !save.optimal(lv.id);
  }
};
