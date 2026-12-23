// The first three on steps: the second left, the first in the middle, the third right. A tap on one of them shows their
// stars, badges and levels, which everyone else has in the list.
import { createSignal, For, Show } from 'solid-js';
import { Icon } from '../shared/Icon';
import { place } from '../shared/play/Others';
import { Avatar } from '../shared/ui/Avatar';
import { Card } from '../shared/ui/Card';
import { FitLine } from '../shared/ui/FixedValue';
import { Menu } from '../shared/ui/Menu';
import { You } from './Board';
import { fmt, scored, show, timed, type Board, type Entry } from './boards';
import { t } from './strings';

const ORDER = [1, 0, 2];

/** A value with its unit in words: "11,465 points", "9:05". */
const inWords = (b: Board, n: number) => (timed(b) ? show(b, n) : n === 1 ? t('point') : t('points', { n: fmt(n) }));

function About(props: { b: Board; e: Entry }) {
  return (
    <div class="board-about">
      <strong>{props.e.username}</strong>
      <span>{place(props.e.rank)} · {inWords(props.b, props.e.score)}</span>
      <ul>
        <li><Icon name="star" class="ui-i board-star" />{props.e.stars === 1 ? t('star') : t('stars', { n: fmt(props.e.stars) })}</li>
        <li><Icon name="badge-check" class="ui-i board-badge" />{props.e.badges === 1 ? t('badge') : t('badges', { n: fmt(props.e.badges) })}</li>
        <li><Icon name="circle-check" class="ui-i board-solved" />{t('solvedOf', { n: fmt(props.e.solved), of: fmt(props.b.levels) })}</li>
      </ul>
    </div>
  );
}

export function Podium(props: { b: Board }) {
  const [about, setAbout] = createSignal<{ i: number; at: HTMLElement } | null>(null);
  const Step = (p: { e: Entry }) => {
    const value = () => show(props.b, p.e.score);
    return (
      <>
        <Show when={p.e.rank === 1}><Icon name="crown" class="board-crown" /></Show>
        <Avatar name={p.e.username} size={p.e.rank === 1 ? 60 : 48} />
        <span class="board-step-name"><FitLine text={p.e.username} least={13} cut /><Show when={p.e.me}><You /></Show></span>
        <span class="board-step-value" style={{ '--long': value().length }}>{value()}</span>
        <span class="board-block">{p.e.rank}</span>
      </>
    );
  };
  return (
    <Card class="board-podium">
      <ol aria-label={t('podium')}>
        <For each={ORDER}>
          {(i) => (
            <Show when={props.b.entries[i]} fallback={<li class="board-step board-step-free" data-rank={i + 1} aria-hidden="true"><span class="board-block">{i + 1}</span></li>}>
              {(e) => (
                <li class="board-step" data-rank={e().rank} aria-label={t('place', { n: e().rank, name: e().username })}>
                  <Show when={!scored(props.b)} fallback={<div class="board-step-in"><Step e={e()} /></div>}>
                    <button type="button" class="board-step-in" aria-haspopup="dialog" aria-expanded={about()?.i === i} data-sfx="open"
                      aria-label={t('more', { name: e().username, value: inWords(props.b, e().score) })} onClick={(ev) => setAbout({ i, at: ev.currentTarget })}>
                      <Step e={e()} />
                    </button>
                  </Show>
                </li>
              )}
            </Show>
          )}
        </For>
      </ol>
      <Show when={about()}>{(a) => (
        <Show when={props.b.entries[a().i]}>{(e) => (
          <Menu role="dialog" anchor={a().at} label={e().username} width={250} onClose={() => setAbout(null)}><About b={props.b} e={e()} /></Menu>
        )}</Show>
      )}</Show>
    </Card>
  );
}
