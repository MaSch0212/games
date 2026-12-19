import { Index, Show } from 'solid-js';
import { ICONS } from '../shared/Icon';
import { t } from './i18n';

/** `assisted`: earned with a tip, drawn in silver. */
export const Stars = (props: { n: number; assisted?: boolean }) => (
  <Index each={[0, 1, 2]}>
    {(i) => <svg class="star" classList={{ on: i() < props.n, assisted: !!props.assisted }} style={{ '--n': i() }} aria-hidden="true"><use href={`${ICONS}#star`} /></svg>}
  </Index>
);

/** Marks a level won only with the help of a tip so far. */
export const TipMark = () => (
  <svg class="tip-mark" role="img" aria-label={t('assisted')}><use href={`${ICONS}#lightbulb`} /></svg>
);

export const Pips = (props: { tier: number }) => (
  <Index each={[1, 2, 3, 4, 5]}>{(i) => <i class="pip" classList={{ on: i() <= props.tier }} />}</Index>
);

/** The badges of a level: Flawless, and Swift stacked on top of it (Swift always comes with Flawless). */
export const Badges = (props: { flawless: boolean; swift: boolean }) => (
  <Show when={props.flawless || props.swift}>
    <span class="badges">
      <Show when={props.flawless}><svg class="badge" role="img" aria-label={t('flawless')}><use href={`${ICONS}#badge-check`} /></svg></Show>
      <Show when={props.swift}><svg class="badge optimal" role="img" aria-label={t('swift')}><use href={`${ICONS}#badge-star`} /></svg></Show>
    </span>
  </Show>
);

/** Seconds as m:ss (h:mm:ss from an hour). */
export function clock(s: number) {
  s = Math.max(0, Math.floor(s));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`;
}
