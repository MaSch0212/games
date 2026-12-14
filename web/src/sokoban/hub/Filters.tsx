import { createStore } from 'solid-js/store';
import { t } from '../i18n';
import { save } from '../state/save';
import type { LevelDef } from '../state/types';

const KEY = 'sokoban.filters';

/** The level filters, shared by all tabs and remembered. */
export function createFilters() {
  const stored = () => { try { return JSON.parse(localStorage.getItem(KEY)!) || {}; } catch { return {}; } };
  const [state, set] = createStore({ stars: false, badge: false, ...stored() });
  return {
    state,
    toggle(key: 'stars' | 'badge') {
      set(key, !state[key]);
      try { localStorage.setItem(KEY, JSON.stringify({ stars: state.stars, badge: state.badge })); } catch { /* storage unavailable */ }
    },
    active: () => state.stars || state.badge,
    passes: (lv: LevelDef) => (!state.stars || save.starsOf(lv) < 3 || save.assisted(lv.id)) && (!state.badge || !save.flawless(lv.id) || !save.optimal(lv.id)),
  };
}
export type LevelFilters = ReturnType<typeof createFilters>;

export const Filters = (props: { filters: LevelFilters }) => (
  <div class="filters" role="group" aria-label={t('filters')}>
    <button type="button" aria-pressed={props.filters.state.stars ? 'true' : 'false'} onClick={() => props.filters.toggle('stars')}>{t('fNotThree')}</button>
    <button type="button" aria-pressed={props.filters.state.badge ? 'true' : 'false'} onClick={() => props.filters.toggle('badge')}>{t('fNoBadge')}</button>
  </div>
);
