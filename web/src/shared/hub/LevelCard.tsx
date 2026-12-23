// The card of the one level that matters most on a page: the next one, today's, a holiday's. The whole card leads into
// the level, whose picture fills its right side.
import { Show, type JSX } from 'solid-js';
import { Icon } from '../Icon';
import { Card } from '../ui/Card';
import { TierBars } from '../ui/Signs';
import type { LevelTier } from './game';
import { t } from './strings';
import './level-card.css';

export const TierSign = (props: { tier: LevelTier }) => (
  <span class="ui-tier-sign" data-tier={props.tier.tier} data-mark={props.tier.mark}>
    <Show when={props.tier.mark} fallback={<TierBars tier={props.tier.tier} name={props.tier.name} size={14} />}>{(m) => <Icon name={m() === 'extreme' ? 'flame' : 'alert'} class="ui-i" />}</Show>
    <span>{props.tier.name}</span>
  </span>
);

/** `play`: the word on its button ("Play" when left out). `children`: below the difficulty (the result so far). */
export function LevelCard(props: { href: string; state?: unknown; kicker: string; title: string; tier?: LevelTier; picture?: string; play?: string; edge?: JSX.Element; children?: JSX.Element }) {
  const label = () => `${props.kicker}: ${[props.title, props.tier?.name].filter(Boolean).join(', ')}. ${props.play ?? t('play')}`;
  return (
    <Card class="ui-level-card" lit href={props.href} state={props.state} label={label()} edge={props.edge}>
      <Show when={props.picture}>{(src) => <span class="ui-level-card-picture"><img src={src()} alt="" draggable={false} /></span>}</Show>
      <span class="ui-level-card-text">
        <span class="ui-level-card-kicker">{props.kicker}</span>
        <strong>{props.title}</strong>
        <Show when={props.tier}>{(x) => <TierSign tier={x()} />}</Show>
        {props.children}
        <span class="ui-btn ui-gold ui-pill ui-level-card-play"><Icon name="play" class="ui-i" /><span>{props.play ?? t('play')}</span></span>
      </span>
    </Card>
  );
}
