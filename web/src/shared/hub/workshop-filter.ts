// The Workshop's search and filter for the levels of other players: what it asks for, and the levels that are left.
import type { NextGoal } from '../LevelFilters';
import type { Range } from '../ui/RangeBar';

/** The player's own result: not solved, solved, or still without 3 stars or one of the game's two badges (solved or not, as on the Levels tab). */
export type OwnResult = 'all' | 'unsolved' | 'solved' | NextGoal;
export type Order = 'new' | 'easy' | 'hard';
/** `tiers`: two difficulties counted from 0, the lower first. */
export type WorkshopFilter = { text: string; tiers: Range; result: OwnResult; order: Order };

export const HARDEST = 4;
export const NO_FILTER: WorkshopFilter = { text: '', tiers: [0, HARDEST], result: 'all', order: 'new' };

export const allTiers = ([from, to]: Range) => from === 0 && to === HARDEST;
/** Whether the filter does anything; the search stands beside it and does not count. */
export const filtering = (f: WorkshopFilter) => !allTiers(f.tiers) || f.result !== 'all' || f.order !== 'new';
/** The filter as at the start, the search as it is. */
export const reset = (f: WorkshopFilter): WorkshopFilter => ({ ...NO_FILTER, text: f.text });

/** What is asked of a level. `misses`: as the filter of the Levels tab. */
export type Asked = { name: string; author: string; tier: number; solved: () => boolean; misses: (goal: NextGoal) => boolean };

/** Upper case and accents make no difference. */
const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** The levels that are left, in the filter's order. `levels`: newest first, which also decides between equals. */
export function filtered<T>(levels: T[], f: WorkshopFilter, ask: (level: T) => Asked): T[] {
  const words = plain(f.text).split(/\s+/).filter(Boolean);
  const kept = levels.map((level) => ({ level, a: ask(level) })).filter(({ a }) => {
    if (a.tier < f.tiers[0] + 1 || a.tier > f.tiers[1] + 1) return false;
    const text = words.length ? plain(`${a.name} ${a.author}`) : '';
    if (!words.every((w) => text.includes(w))) return false;
    if (f.result === 'all') return true;
    if (f.result === 'unsolved') return !a.solved();
    return f.result === 'solved' ? a.solved() : a.misses(f.result);
  });
  if (f.order !== 'new') { const way = f.order === 'easy' ? 1 : -1; kept.sort((x, y) => way * (x.a.tier - y.a.tier)); }
  return kept.map((x) => x.level);
}
