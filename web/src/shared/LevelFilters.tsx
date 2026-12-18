// The level filter of a game's overview: all levels, or only those still missing 3 stars, Flawless or Optimal. One
// choice at a time, remembered per game; the game says what each choice means for a level.
import { For } from 'solid-js';
import { createStore } from 'solid-js/store';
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

function stored(key: string): FilterMode {
  try {
    const s = JSON.parse(localStorage.getItem(key)!);
    if (MODES.some((m) => m.id === s?.show)) return s.show;
    // Sokoban's earlier toggles: "Badge missing" is now "Not Optimal" (Optimal never comes without Flawless)
    return s?.stars ? 'stars' : s?.badge ? 'optimal' : 'all';
  } catch { return 'all'; }
}

/** The filter, remembered under `key`; `missing(mode, level)`: whether a level still misses what `mode` asks for. */
export function createLevelFilters<L>(key: string, missing: (mode: Exclude<FilterMode, 'all'>, level: L) => boolean) {
  const [state, set] = createStore({ show: stored(key) });
  return {
    state,
    pick(show: FilterMode) {
      set('show', show);
      try { localStorage.setItem(key, JSON.stringify({ show })); } catch { /* storage unavailable */ }
    },
    active: () => state.show !== 'all',
    passes: (level: L) => state.show === 'all' || missing(state.show, level),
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
