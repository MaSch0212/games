// The level filter of a game's overview: all levels, or only those still missing 3 stars, Flawless or Optimal. One
// choice at a time, kept in the address; the game says what each choice means for a level.
import { useSearchParams } from '@solidjs/router';
import { For } from 'solid-js';
import { createI18n } from './i18n';
import { Icon } from './Icon';

const { t } = createI18n({
  en: { filters: 'Filter', all: 'All', stars: 'Not 3 stars', flawless: 'Not Flawless', optimal: 'Not Optimal', noMatch: 'No levels match the filter.', goStars: 'Go for 3 stars', goFlawless: 'Go for Flawless', goOptimal: 'Go for Optimal' },
  de: { filters: 'Filter', all: 'Alle', stars: 'Nicht 3 Sterne', flawless: 'Nicht makellos', optimal: 'Nicht optimal', noMatch: 'Keine Level entsprechen dem Filter.', goStars: 'Ziel: 3 Sterne', goFlawless: 'Ziel: makellos', goOptimal: 'Ziel: optimal' },
});
export { t as filterText };

/** Which levels the overview shows. */
export type FilterMode = 'all' | 'stars' | 'flawless' | 'optimal';
const MODES: { id: FilterMode; icon: string }[] = [
  { id: 'all', icon: 'layout-grid' },
  { id: 'stars', icon: 'star' },
  { id: 'flawless', icon: 'badge-check' },
  { id: 'optimal', icon: 'badge-star' },
];

/** What "Next up" goes for once the campaign is done: 3 stars, then Flawless, then Optimal. */
export type NextGoal = Exclude<FilterMode, 'all'>;
const GOALS: NextGoal[] = ['stars', 'flawless', 'optimal'];
/** `second`: a game whose second badge is not Optimal names it (Hive: Swift). */
export type SecondBadge = { filter: string; goal: string };
export const goalText = (g: NextGoal, second?: SecondBadge) => (g === 'optimal' && second ? second.goal : t(g === 'stars' ? 'goStars' : g === 'flawless' ? 'goFlawless' : 'goOptimal'));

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
  return MODES.some((m) => m.id === f) ? (f as FilterMode) : 'all';
}
/** What to add to a link so it keeps the filter of the page shown now: '' or '?filter=stars'. */
export const filterQuery = (mode: FilterMode = typeof location === 'undefined' ? 'all' : filterIn(location.search)) => (mode === 'all' ? '' : `?filter=${mode}`);

/**
 * The filter, kept in the address (`?filter=…`), so a level opened from a filtered list, its way back and its "Next"
 * keep it. `missing(mode, level)`: whether a level still misses what `mode` asks for.
 */
export function createLevelFilters<L>(missing: (mode: Exclude<FilterMode, 'all'>, level: L) => boolean) {
  const [params, setParams] = useSearchParams();
  const show = () => filterIn(params.filter ? `filter=${params.filter}` : '');
  return {
    state: { get show() { return show(); } },
    pick(mode: FilterMode) { setParams({ filter: mode === 'all' ? undefined : mode }, { replace: true, scroll: false }); },
    active: () => show() !== 'all',
    passes: (level: L) => { const m = show(); return m === 'all' || missing(m, level); },
    /** '' or '?filter=…', for links. */
    query: () => filterQuery(show()),
  };
}

/** One choice at a time; the chosen one also shows its name. */
export function Filters(props: { filters: { state: { show: FilterMode }; pick: (m: FilterMode) => void }; second?: SecondBadge }) {
  const name = (m: FilterMode) => (m === 'optimal' && props.second ? props.second.filter : t(m));
  return (
    <div class="filters" role="group" aria-label={t('filters')}>
      <For each={MODES}>
        {(m) => (
          <button type="button" class={`filter-${m.id}`} aria-pressed={props.filters.state.show === m.id ? 'true' : 'false'}
            aria-label={name(m.id)} title={name(m.id)} onClick={() => props.filters.pick(m.id)}>
            <Icon name={m.icon} /> <span class="filter-label">{name(m.id)}</span>
          </button>
        )}
      </For>
    </div>
  );
}
