import { Index, Show } from 'solid-js';
import { ICONS } from '../shared/Icon';
import { t } from './i18n';

/** `assisted`: earned with a tip, drawn in silver. */
export const Stars = (props: { n: number; assisted?: boolean }) => (
  <Index each={[0, 1, 2]}>
    {(i) => (
      <svg class="star" classList={{ on: i() < props.n, assisted: !!props.assisted }} style={{ '--n': i() }} aria-hidden="true"><use href={`${ICONS}#star`} /></svg>
    )}
  </Index>
);

export const Pips = (props: { tier: number }) => (
  <Index each={[1, 2, 3, 4, 5]}>{(i) => <i class="pip" classList={{ on: i() <= props.tier }} />}</Index>
);

/**
 * The badges of a level: Flawless (3 stars without undo) and Optimal (the best possible number of moves), Optimal
 * stacked on top of Flawless when both are earned.
 */
export const Badges = (props: { flawless: boolean; optimal: boolean }) => (
  <Show when={props.flawless || props.optimal}>
    <span class="badges">
      <Show when={props.flawless}><svg class="badge" role="img" aria-label={t('flawless')}><use href={`${ICONS}#badge-check`} /></svg></Show>
      <Show when={props.optimal}><svg class="badge optimal" role="img" aria-label={t('optimal')}><use href={`${ICONS}#badge-star`} /></svg></Show>
    </span>
  </Show>
);

/** Marks a level solved only with the help of a tip. */
export const TipMark = () => (
  <svg class="tip-mark" role="img" aria-label={t('assisted')}><use href={`${ICONS}#lightbulb`} /></svg>
);
