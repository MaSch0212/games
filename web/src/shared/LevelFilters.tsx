// The level filter of a game's overview: all levels, or only those still missing 3 stars, Flawless or Optimal. One
// choice at a time, kept in the address; the game says what each choice means for a level.
import { useSearchParams } from '@solidjs/router';
import { For } from 'solid-js';
import { createI18n } from './i18n';
import { Icon } from './Icon';

const { t } = createI18n({
  en: { filters: 'Filter', all: 'All', stars: 'Not 3 stars', flawless: 'Not Flawless', optimal: 'Not Optimal', noMatch: 'No levels match the filter.' },
  de: { filters: 'Filter', all: 'Alle', stars: 'Nicht 3 Sterne', flawless: 'Nicht makellos', optimal: 'Nicht optimal', noMatch: 'Keine Level entsprechen dem Filter.' },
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
export function Filters(props: { filters: { state: { show: FilterMode }; pick: (m: FilterMode) => void } }) {
  return (
    <div class="filters" role="group" aria-label={t('filters')}>
      <For each={MODES}>
        {(m) => (
          <button type="button" class={`filter-${m.id}`} aria-pressed={props.filters.state.show === m.id ? 'true' : 'false'}
            aria-label={t(m.id)} title={t(m.id)} onClick={() => props.filters.pick(m.id)}>
            <Icon name={m.icon} /> <span class="filter-label">{t(m.id)}</span>
          </button>
        )}
      </For>
    </div>
  );
}
