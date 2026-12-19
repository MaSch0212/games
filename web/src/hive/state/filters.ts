// Hive's level filter (shared/LevelFilters.tsx): 3 stars, Flawless and Swift (in Optimal's place).
import type { HiveLevel } from '../levels';
import { save } from './save';

/** Whether level `lv` still misses what `mode` asks for ('optimal' is Swift here). */
export const missing = (mode: 'stars' | 'flawless' | 'optimal', lv: HiveLevel) =>
  mode === 'stars' ? save.starsOf(lv) < 3 : mode === 'flawless' ? !save.flawless(lv.id) : !save.swift(lv.id);
