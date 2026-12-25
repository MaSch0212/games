// Jewels' level filter (shared/LevelFilters.tsx): 3 stars, Flawless and Gem Cutter (`optimal`: the second badge in every game's save).
import type { JewelLevel } from '../levels';
import { save } from './save';

/** Whether level `lv` still misses what `mode` asks for. */
export const missing = (mode: 'stars' | 'flawless' | 'optimal', lv: JewelLevel) =>
  mode === 'stars' ? save.starsOf(lv) < 3 : mode === 'flawless' ? !save.flawless(lv.id) : lv.craft > 0 && !save.optimal(lv.id);
