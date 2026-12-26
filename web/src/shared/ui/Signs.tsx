// The small signs of a level: its difficulty, its stars, its badges. The same in every game.
import { Index, Show } from 'solid-js';
import { Icon, iconHref } from '../Icon';
import { createI18n } from '../i18n';
import './signs.css';

const { t } = createI18n({
  en: { stars: '{n} of 3 stars', starsTip: '{n} of 3 stars, with a tip' },
  de: { stars: '{n} von 3 Sternen', starsTip: '{n} von 3 Sternen, mit Tipp' },
});

/** Five bars, `tier` of them lit in the tier's colour (1 Easy to 5 Master); `size`: the height of the tallest in px. */
export const TierBars = (props: { tier: number; name: string; size?: number }) => (
  <span class="ui-tiers" role="img" aria-label={props.name} title={props.name} data-tier={props.tier} style={{ '--h': `${props.size ?? 16}px` }}>
    <Index each={[1, 2, 3, 4, 5]}>{(i) => <i classList={{ 'ui-on': i() <= props.tier }} style={{ '--n': i() }} />}</Index>
  </span>
);

/** `tip`: earned with a tip, drawn in silver. */
export const Stars = (props: { n: number; tip?: boolean; size?: number }) => (
  <span class="ui-stars" classList={{ 'ui-stars-tip': props.tip }} role="img" aria-label={t(props.tip ? 'starsTip' : 'stars', { n: props.n })} style={{ '--h': `${props.size ?? 16}px` }}>
    <Index each={[0, 1, 2]}>
      {(i) => <svg classList={{ 'ui-on': i() < props.n }} style={{ '--n': i() }} aria-hidden="true"><use href={iconHref('star')} /></svg>}
    </Index>
  </span>
);

/** The two badges of a level, by their names in the game (Crates: Flawless and Optimal), each when it is earned; the second lies on the first. */
export const Badges = (props: { first?: string; second?: string; size?: number }) => (
  <Show when={props.first || props.second}>
    <span class="ui-badges" style={{ '--h': `${props.size ?? 20}px` }}>
      <Show when={props.first}>{(name) => <Icon name="badge-check" class="ui-badge" label={name()} />}</Show>
      <Show when={props.second}>{(name) => <Icon name="badge-star" class="ui-badge ui-badge-top" label={name()} />}</Show>
    </span>
  </Show>
);
