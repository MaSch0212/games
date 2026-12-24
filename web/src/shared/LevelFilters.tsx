// The level filter of a game's overview: all levels, or only the solved ones still missing 3 stars, Flawless or Optimal. One
// choice at a time, kept in the address; the game says what each choice means for a level.
import { useSearchParams } from '@solidjs/router';
import { createI18n } from './i18n';

const { t } = createI18n({
  en: { filters: 'Filter', all: 'All levels', stars: 'Fewer than 3 stars', starsWhy: 'of those you have solved', goStars: 'Go for 3 stars', goFlawless: 'Go for Flawless' },
  de: { filters: 'Filter', all: 'Alle Level', stars: 'Unter 3 Sternen', starsWhy: 'von deinen gelösten Leveln', goStars: 'Ziel: 3 Sterne', goFlawless: 'Ziel: makellos' },
});
export { t as filterText };

/** Which levels the overview shows. */
export type FilterMode = 'all' | 'stars' | 'flawless' | 'optimal';
const MODES: FilterMode[] = ['all', 'stars', 'flawless', 'optimal'];

/** What "Next up" goes for once the campaign is done: 3 stars, then Flawless, then Optimal. */
export type NextGoal = Exclude<FilterMode, 'all'>;
const GOALS: NextGoal[] = ['stars', 'flawless', 'optimal'];
/** `second`: what the game says for its second badge (Optimal; Hive's is Swift). */
export const goalText = (g: NextGoal, second: string) => (g === 'optimal' ? second : t(g === 'stars' ? 'goStars' : 'goFlawless'));

/**
 * The level "Next up" offers: the campaign's next level (`next`) while some are not done; then the first level still
 * missing 3 stars, then the first not Flawless, then the first not Optimal (with that goal); null once all is earned.
 */
export function nextUpOf<L>(list: L[], isDone: (l: L) => boolean, next: number, missing: (mode: NextGoal, l: L) => boolean): { i: number; goal: NextGoal | null } | null {
  if (!list.length) return null;
  if (!list.every(isDone)) return { i: next, goal: null };
  for (const goal of GOALS) {
    const i = list.findIndex((l) => missing(goal, l));
    if (i >= 0) return { i, goal };
  }
  return null;
}

/** The filter in an address's query (`?filter=stars`), or 'all'. */
export function filterIn(search: string): FilterMode {
  const f = new URLSearchParams(search).get('filter');
  return MODES.includes(f as FilterMode) ? (f as FilterMode) : 'all';
}
/** What to add to a link so it keeps the filter of the page shown now: '' or '?filter=stars'. */
export const filterQuery = (mode: FilterMode = typeof location === 'undefined' ? 'all' : filterIn(location.search)) => (mode === 'all' ? '' : `?filter=${mode}`);

/**
 * The filter, kept in the address (`?filter=…`), so a level opened from a filtered list, its way back and its "Next"
 * keep it. `missing(mode, level)`: whether a solved level still misses what `mode` asks for.
 */
export function createLevelFilters<L>(missing: (mode: Exclude<FilterMode, 'all'>, level: L) => boolean) {
  const [params, setParams] = useSearchParams();
  const show = () => filterIn(params.filter ? `filter=${params.filter}` : '');
  return {
    state: { get show() { return show(); } },
    pick(mode: FilterMode) { setParams({ filter: mode === 'all' ? undefined : mode }, { replace: true, scroll: false }); },
    active: () => show() !== 'all',
    /** Whether `mode` (left out: the one chosen) shows a level. */
    passes: (level: L, mode = show()) => mode === 'all' || missing(mode, level),
    /** '' or '?filter=…', for links. */
    query: () => filterQuery(show()),
  };
}
