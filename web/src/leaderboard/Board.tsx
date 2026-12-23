// Everyone below the podium. Who is further down than the list goes stands at its end, after the dots.
import { For, Show } from 'solid-js';
import { Icon } from '../shared/Icon';
import { Avatar } from '../shared/ui/Avatar';
import { Card } from '../shared/ui/Card';
import { fmt, scored, show, type Board, type Entry } from './boards';
import { t } from './strings';

export const You = () => <span class="board-you">({t('you')})</span>;

/** The own entry when it is further down than the list goes. */
const below = (b: Board) => (b.me && !b.entries.some((e) => e.me) ? b.me : null);
/** Whether there is anyone below the podium. */
export const hasList = (b: Board) => b.entries.length > 3 || !!below(b);

const Count = (props: { icon: string; class: string; n: number; one: string; many: string }) => (
  <span role="img" aria-label={props.n === 1 ? t(props.one) : t(props.many, { n: fmt(props.n) })}><Icon name={props.icon} class={`ui-i ${props.class}`} />{fmt(props.n)}</span>
);

function Row(props: { b: Board; e: Entry }) {
  return (
    <li class="board-row" aria-current={props.e.me ? 'true' : undefined}>
      <span class="board-rank">{props.e.rank}</span>
      <Avatar name={props.e.username} />
      <span class="board-who">
        <span class="board-name">{props.e.username}<Show when={props.e.me}> <You /></Show></span>
        <Show when={!scored(props.b)}>
          <span class="board-counts">
            <Count icon="star" class="board-star" n={props.e.stars} one="star" many="stars" />
            <Count icon="badge-check" class="board-badge" n={props.e.badges} one="badge" many="badges" />
            <Count icon="circle-check" class="board-solved" n={props.e.solved} one="solvedOne" many="solved" />
          </span>
        </Show>
      </span>
      <span class="board-value">{show(props.b, props.e.score)}</span>
    </li>
  );
}

export const List = (props: { b: Board }) => (
  <Card class="board-list">
    <ol aria-label={t('rest')}>
      <For each={props.b.entries.slice(3)}>{(e) => <Row b={props.b} e={e} />}</For>
      <Show when={below(props.b)}>{(me) => <><li class="board-gap" aria-hidden="true">· · ·</li><Row b={props.b} e={me()} /></>}</Show>
    </ol>
  </Card>
);
