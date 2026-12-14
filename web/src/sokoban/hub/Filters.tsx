import { For } from 'solid-js';
import { createStore } from 'solid-js/store';
import { Icon } from '../../shared/Icon';
import { t } from '../i18n';
import { save } from '../state/save';
import type { LevelDef } from '../state/types';

const KEY = 'sokoban.filters';

/** Which levels the overview shows: all, or only those still missing 3 stars, Flawless or Optimal. */
export type Show = 'all' | 'stars' | 'flawless' | 'optimal';
const MODES: { id: Show; icon: string; label: string }[] = [
  { id: 'all', icon: 'layout-grid', label: 'fAll' },
  { id: 'stars', icon: 'star', label: 'fNotThree' },
  { id: 'flawless', icon: 'badge-check', label: 'fNotFlawless' },
  { id: 'optimal', icon: 'badge-star', label: 'fNotOptimal' },
];

const stored = (): Show => {
  try {
    const s = JSON.parse(localStorage.getItem(KEY)!);
    if (MODES.some((m) => m.id === s?.show)) return s.show;
    // the earlier toggles: "Badge missing" is now "Not Optimal" (Optimal never comes without Flawless)
    return s?.stars ? 'stars' : s?.badge ? 'optimal' : 'all';
  } catch { return 'all'; }
};

/** The level filter, shared by all tabs and remembered. */
export function createFilters() {
  const [state, set] = createStore({ show: stored() });
  return {
    state,
    pick(show: Show) {
      set('show', show);
      try { localStorage.setItem(KEY, JSON.stringify({ show })); } catch { /* storage unavailable */ }
    },
    active: () => state.show !== 'all',
    passes: (lv: LevelDef) => {
      switch (state.show) {
        case 'stars': return save.starsOf(lv) < 3 || save.assisted(lv.id);
        case 'flawless': return !save.flawless(lv.id);
        case 'optimal': return !save.optimal(lv.id);
        default: return true;
      }
    },
  };
}
export type LevelFilters = ReturnType<typeof createFilters>;

/** One choice at a time; the chosen one also shows its name. */
export const Filters = (props: { filters: LevelFilters }) => (
  <div class="filters-row">
    <span class="filters-title" aria-hidden="true">{t('filters')}</span>
    <div class="filters" role="group" aria-label={t('filters')}>
      <For each={MODES}>
        {(m) => (
          <button type="button" class={`filter-${m.id}`} aria-pressed={props.filters.state.show === m.id ? 'true' : 'false'}
            aria-label={t(m.label)} title={t(m.label)} onClick={() => props.filters.pick(m.id)}>
            <Icon name={m.icon} /> <span class="filter-label">{t(m.label)}</span>
          </button>
        )}
      </For>
    </div>
  </div>
);
