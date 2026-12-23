// A level in a list: its difficulty as dots, its number, its stars, its badges at the bottom edge. Green when solved, gold with
// Pim on it when it is the next one, dark with a lock while it cannot be played.
import { A } from '@solidjs/router';
import { Index, Show } from 'solid-js';
import { Icon } from '../Icon';
import { Pim } from '../ui/Pim';
import { Badges, Stars } from '../ui/Signs';
import type { HubGame, LevelResult, LevelTier } from './game';
import { t } from './strings';
import './level-tile.css';

/** The difficulty as five dots, with a sign beside them for one beyond the five; its style sheet says in which colours (on a tile, on a day of the week). */
export const Dots = (props: { tier: LevelTier }) => (
  <span class="ui-dots" data-tier={props.tier.tier} data-mark={props.tier.mark}>
    <Index each={[1, 2, 3, 4, 5]}>{(i) => <i classList={{ 'ui-on': !!props.tier.mark || i() <= props.tier.tier }} />}</Index>
    <Show when={props.tier.mark}>{(m) => <Icon name={m() === 'extreme' ? 'flame' : 'alert'} class="ui-i" />}</Show>
  </span>
);

/** `name`: what is read out ("Level 12"); `text`: what stands on it when that is not its number (a date). */
export function LevelTile(props: {
  n: number; name?: string; text?: string; href: string; tier: LevelTier; badges: HubGame['badges'];
  result?: LevelResult | null; locked?: boolean; next?: boolean; inPlay?: boolean; lesson?: string;
}) {
  const name = () => props.name ?? t('level', { n: props.n });
  const said = () => {
    const r = props.result;
    return [name(), props.tier.name, props.lesson, props.inPlay && t('inPlay'), r && t(r.tip ? 'starsTip' : 'stars', { n: r.stars }), r?.first && props.badges.first, r?.second && props.badges.second].filter(Boolean).join(', ');
  };
  return (
    <Show when={!props.locked} fallback={
      <button type="button" class="ui-level" data-state="locked" disabled aria-label={t('locked', { n: props.n })}>
        <Dots tier={props.tier} /><strong>{props.text ?? props.n}</strong><Icon name="lock" class="ui-i" />
      </button>
    }>
      <A class="ui-level" classList={{ 'ui-level-begun': props.inPlay, 'ui-level-lesson': !!props.lesson }} data-state={props.next ? 'next' : props.result ? 'done' : 'open'} href={props.href} aria-label={said()} title={said()}>
        <Dots tier={props.tier} /><strong>{props.text ?? props.n}</strong>
        <Show when={props.next} fallback={<Stars n={props.result?.stars ?? 0} tip={props.result?.tip} size={13} />}>
          <span class="ui-level-room" /><span class="ui-level-pim"><Pim size={46} outfit="worn" /></span>
        </Show>
        <Show when={!props.next && props.result}>{(r) => <Show when={!r().tip} fallback={<Icon name="lightbulb" class="ui-i ui-level-tip" />}><Badges first={r().first ? props.badges.first : undefined} second={r().second ? props.badges.second : undefined} size={18} /></Show>}</Show>
      </A>
    </Show>
  );
}
