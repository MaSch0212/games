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

/** The badges of a level: Flawless, and Par stacked on top of it (Par always comes with Flawless). */
export const Badges = (props: { flawless: boolean; par: boolean }) => (
  <Show when={props.flawless || props.par}>
    <span class="badges">
      <Show when={props.flawless}><svg class="badge" role="img" aria-label={t('flawless')}><use href={`${ICONS}#badge-check`} /></svg></Show>
      <Show when={props.par}><svg class="badge optimal" role="img" aria-label={t('parBadge')}><use href={`${ICONS}#badge-star`} /></svg></Show>
    </span>
  </Show>
);
