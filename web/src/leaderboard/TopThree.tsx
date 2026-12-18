// A small board for a game's page: the first three of a leaderboard and the player's own place below them, linked to
// the whole leaderboard. Shown only when the server offers sign-in (else there is no leaderboard) and someone is on it.
import { A } from '@solidjs/router';
import { createResource, For, Show } from 'solid-js';
import { signInEnabled } from '../shared/account';
import { useCameFrom } from '../shared/BackLink';
import { createI18n } from '../shared/i18n';
import { Icon } from '../shared/Icon';
import { Avatar, fmtTime, loadBoards, type Board, type Entry } from './LeaderboardPage';

const { lang, t } = createI18n({
  en: { title: 'Leaderboard', all: 'All players', you: 'you' },
  de: { title: 'Bestenliste', all: 'Alle Spieler', you: 'du' },
});

/** key: the board's id, a game or "<game>-<mode>" (as the leaderboard page's hash). */
export function TopThree(props: { board: string }) {
  const cameFrom = useCameFrom();
  const [boards] = createResource(() => signInEnabled() || undefined, () => loadBoards().catch(() => [] as Board[]));
  const board = () => boards()?.find((b) => (b.mode ? `${b.game}-${b.mode}` : b.game) === props.board);
  const value = (n: number) => (board()?.unit === 'ms' ? fmtTime(n) : n.toLocaleString(lang));
  const own = () => { const b = board(); return b?.me && b.me.rank > 3 ? b.me : null; };
  const Row = (p: { e: Entry }) => (
    <li class="tt-row" classList={{ me: !!p.e.me }} data-medal={p.e.rank <= 3 ? ['gold', 'silver', 'bronze'][p.e.rank - 1] : undefined}>
      <span class="tt-rank">{p.e.rank}</span>
      <Avatar name={p.e.username} />
      <span class="tt-name">{p.e.username}<Show when={p.e.me}> <span class="you">({t('you')})</span></Show></span>
      <b class="tt-value">{value(p.e.score)}</b>
    </li>
  );
  return (
    <Show when={board()?.entries.length}>
      <A class="top-three" href={`/leaderboard#${props.board}`} state={cameFrom()}>
        <div class="tt-head"><Icon name="podium" /> {t('title')}<span class="tt-all">{t('all')} <Icon name="chevron-right" /></span></div>
        <ol>
          <For each={board()!.entries.slice(0, 3)}>{(e) => <Row e={e} />}</For>
          <Show when={own()}>{(m) => <><li class="tt-gap" aria-hidden="true">⋯</li><Row e={m()} /></>}</Show>
        </ol>
      </A>
    </Show>
  );
}
