// Sokoban's level filter (shared/LevelFilters.tsx): 3 stars without a tip, Flawless and Optimal.
import { createLevelFilters } from '../../shared/LevelFilters';
import { save } from '../state/save';
import type { LevelDef } from '../state/types';

/** Whether level `lv` still misses what `mode` asks for. */
export const missing = (mode: 'stars' | 'flawless' | 'optimal', lv: LevelDef) => {
  switch (mode) {
    case 'stars': return save.starsOf(lv) < 3 || save.assisted(lv.id);
    case 'flawless': return !save.flawless(lv.id);
    case 'optimal': return !save.optimal(lv.id);
  }
};

/** The level filter, shared by all tabs, kept in the address. */
export const createFilters = () => createLevelFilters<LevelDef>(missing);
export type LevelFilters = ReturnType<typeof createFilters>;
