import { Index, Show } from 'solid-js';
import { ICONS } from '../shared/Icon';
import { t } from './i18n';

export const Stars = (props: { n: number }) => (
  <Index each={[0, 1, 2]}>
    {(i) => <svg class="star" classList={{ on: i() < props.n }} style={{ '--n': i() }} aria-hidden="true"><use href={`${ICONS}#star`} /></svg>}
  </Index>
);

export const Pips = (props: { tier: number }) => (
  <Index each={[1, 2, 3, 4, 5]}>{(i) => <i class="pip" classList={{ on: i() <= props.tier }} />}</Index>
);

/** The badges of a level: Flawless, and Optimal stacked on top of it (Optimal always comes with Flawless). */
export const Badges = (props: { flawless: boolean; optimal: boolean }) => (
  <Show when={props.flawless || props.optimal}>
    <span class="badges">
      <Show when={props.flawless}><svg class="badge" role="img" aria-label={t('flawless')}><use href={`${ICONS}#badge-check`} /></svg></Show>
      <Show when={props.optimal}><svg class="badge optimal" role="img" aria-label={t('optimal')}><use href={`${ICONS}#badge-star`} /></svg></Show>
    </span>
  </Show>
);
