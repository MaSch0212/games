// Sokoban's level filter (shared/LevelFilters.tsx): 3 stars without a tip, Flawless and Optimal.
import { createLevelFilters } from '../../shared/LevelFilters';
import { save } from '../state/save';
import type { LevelDef } from '../state/types';


/** The level filter, shared by all tabs and remembered. */
export const createFilters = () => createLevelFilters<LevelDef>('sokoban.filters', (mode, lv) => {
  switch (mode) {
    case 'stars': return save.starsOf(lv) < 3 || save.assisted(lv.id);
    case 'flawless': return !save.flawless(lv.id);
    case 'optimal': return !save.optimal(lv.id);
  }
});
export type LevelFilters = ReturnType<typeof createFilters>;
