// What a level asks for: a sign and what is still missing of each goal, beside the board; the same as words in More.
import { For, Show } from 'solid-js';
import { Icon } from '../../shared/Icon';
import { goalsLeft, type loadLevel } from '../core/engine.js';
import { fmt, t } from '../i18n';
import type { Goals as Asked } from '../levels';
import { cellPicture, featurePicture, icePicture } from './pictures';
import './goals.css';

type Goal = { id: string; asks: string; left: number; says: string; sign: { picture?: string; icon?: string } };
type State = Parameters<typeof goalsLeft>[1];

export function goalsOf(L: ReturnType<typeof loadLevel>, st: State): Goal[] {
  const left = goalsLeft(L, st), asked = L.goals as Asked, out: Goal[] = [];
  const goal = (id: string, asks: string, n: number, sign: Goal['sign'], says = t(`left.${id}`, { n: fmt(n) })) => out.push({ id, asks, left: n, says, sign });
  if (asked.points) goal('points', t('goal.points', { n: fmt(asked.points) }), left.points!, { icon: 'trophy' });
  for (const [c, n] of Object.entries(asked.collect ?? {})) {
    const jewel = t(`jewel.${c}`), k = left.collect![c]!;
    goal(`collect-${c}`, t('goal.collect', { jewel, n }), k, { picture: cellPicture(`${c}.`) }, t('left.collect', { jewel, n: k }));
  }
  if (asked.frost) goal('frost', t('goal.frost'), left.frost!, { picture: icePicture() });
  if (asked.keys) goal('keys', t('goal.keys'), left.keys!, { picture: cellPicture('K.') });
  if (asked.lanterns) goal('lanterns', t(asked.lanterns === 1 ? 'goal.lanterns1' : 'goal.lanterns', { n: asked.lanterns }), left.lanterns!, { picture: cellPicture('bl') });
  if (asked.treasure) goal('treasure', t('goal.treasure'), left.treasure!, { picture: featurePicture('treasure') });
  if (asked.clear) goal('clear', t('goal.clear'), left.clear!, { icon: 'gem' });
  return out;
}

export const GoalSign = (props: { sign: Goal['sign'] }) => <Show when={props.sign.icon} fallback={<img class="jewels-goal-sign" src={props.sign.picture} alt="" />}>{(n) => <Icon name={n()} class="ui-i jewels-goal-sign" />}</Show>;

export const CraftSign = (props: { done: boolean }) => <Icon name="badge-star" class={`ui-i jewels-craft${props.done ? ' jewels-craft-done' : ''}`} />;

/** craft: the special jewels made for the Gem Cutter badge, where they are not beside the moves. */
export const Goals = (props: { goals: Goal[]; craft?: { text: string; says: string; done: boolean } }) => (
  <ul class="jewels-goals" aria-label={t('goals')}>
    <For each={props.goals.map((g) => g.id)}>{(id) => {
      const g = () => props.goals.find((x) => x.id === id)!;
      return (
        <li class="jewels-goal" classList={{ 'jewels-goal-done': !g().left }} title={g().asks}>
          <GoalSign sign={g().sign} />
          <Show when={g().left} fallback={<Icon name="check" class="ui-i" label={`${g().asks}: ${t('reached')}`} />}><b role="img" aria-label={g().says}>{fmt(g().left)}</b></Show>
        </li>
      );
    }}</For>
    <Show when={props.craft}>{(c) => <li class="jewels-goal"><CraftSign done={c().done} /><b role="img" aria-label={c().says}>{c().text}</b></li>}</Show>
  </ul>
);
