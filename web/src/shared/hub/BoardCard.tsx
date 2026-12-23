// A leaderboard as a card on a game's page: the first few and the player's own place, leading to the whole one. A view
// asks for the board once (`useBoard`), wherever the layout puts the card. Without sign-in there is no leaderboard.
import { A } from '@solidjs/router';
import { createEffect, createSignal, For, Index, on, onCleanup, Show } from 'solid-js';
import { fmtTime, loadBoards, type Board, type Entry } from '../../leaderboard/LeaderboardPage';
import { signInEnabled } from '../account';
import { useCameFrom } from '../BackLink';
import { createI18n } from '../i18n';
import { Icon } from '../Icon';
import { Card } from '../ui/Card';
import { Skeleton } from '../ui/Loading';
import { Pim } from '../ui/Pim';
import { StateCard } from '../ui/StateCard';
import type { LoadState } from './game';
import './board-card.css';

const { lang, t } = createI18n({
  en: { title: 'Leaderboard', all: 'All players', open: 'Leaderboard, {name}: show all players', you: 'You', loading: 'Loading the leaderboard', failed: 'No connection', failedText: 'The leaderboard needs one. Your points are safe.', again: 'Try again', empty: 'Nobody is here yet' },
  de: { title: 'Bestenliste', all: 'Alle Spieler', open: 'Bestenliste, {name}: alle Spieler zeigen', you: 'Du', loading: 'Bestenliste wird geladen', failed: 'Keine Verbindung', failedText: 'Die Bestenliste braucht eine. Deine Punkte sind sicher.', again: 'Erneut versuchen', empty: 'Noch niemand hier' },
});

/** `on`: whether there is a leaderboard at all. */
export type SmallBoard = { id: string; on: () => boolean; state: () => LoadState; board: () => Board | null; retry: () => void };

/** `id`: a game or "<game>-<mode>", as in the leaderboard's address. */
export function useBoard(id: string): SmallBoard {
  const [state, setState] = createSignal<LoadState>('loading');
  const [board, setBoard] = createSignal<Board | null>(null);
  let shown = true;
  onCleanup(() => { shown = false; });
  const load = async () => {
    setState('loading');
    try {
      const all = await loadBoards();
      if (!shown) return;
      setBoard(all.find((b) => (b.mode ? `${b.game}-${b.mode}` : b.game) === id) ?? null);
      setState('ok');
    } catch { if (shown) setState('failed'); }
  };
  createEffect(on(signInEnabled, (yes) => { if (yes) void load(); }));
  return { id, on: signInEnabled, state, board, retry: () => void load() };
}

/** `name`: what is played, as read out; `places`: how many of the first are shown; `empty`: how to be the first; `quiet`: shows nothing when it did not load. Until it is there the card stands with quiet rows, so nothing jumps. */
export function BoardCard(props: { of: SmallBoard; name: string; places: number; empty: string; quiet?: boolean }) {
  const cameFrom = useCameFrom();
  const entries = () => props.of.board()?.entries ?? [];
  const rows = (): Entry[] => {
    const first = entries().slice(0, props.places), me = props.of.board()?.me;
    return me && !first.some((e) => e.me || e.username === me.username) ? [...first, { ...me, me: true }] : first;
  };
  const value = (n: number) => (props.of.board()?.unit === 'ms' ? fmtTime(n) : n.toLocaleString(lang));
  const Head = () => (
    <A class="ui-board-head" href={`/leaderboard#${props.of.id}`} state={cameFrom()} aria-label={t('open', { name: props.name })}>
      <Icon name="podium" class="ui-i" /><strong>{t('title')}</strong><span>{t('all')}</span><Icon name="chevron-right" class="ui-i" />
    </A>
  );
  return (
    <Show when={props.of.on()}>
      <Show when={props.of.state() !== 'loading'} fallback={
        <Card class="ui-board-card" label={`${t('title')}, ${props.name}`}>
          <Head />
          <ol aria-hidden="true"><Index each={Array.from({ length: props.places })}>{(_, i) => <li><Skeleton width="26px" height={26} round /><Skeleton width={`${44 - (i * 7) % 20}%`} height={14} /><Skeleton width="44px" height={14} /></li>}</Index></ol>
          <span class="ui-unseen" role="status">{t('loading')}</span>
        </Card>
      }>
        <Show when={props.of.state() === 'ok'} fallback={
          <Show when={!props.quiet}><StateCard mood="shocked" failed title={t('failed')} text={t('failedText')} action={{ name: t('again'), icon: 'rotate-ccw', kind: 'raised', onClick: props.of.retry }} /></Show>
        }>
          <Show when={rows().length} fallback={<StateCard mood="happy" title={t('empty')} text={props.empty} />}>
            <Card class="ui-board-card" label={`${t('title')}, ${props.name}`}>
              <Head />
              <ol>
                <For each={rows()}>
                  {(e) => (
                    <li value={e.rank} aria-current={e.me ? 'true' : undefined}>
                      <span class="ui-place" data-place={e.rank}>{e.rank}</span>
                      <Show when={e.me}><Pim size={30} /></Show>
                      <span class="ui-board-name">{e.me ? t('you') : e.username}</span>
                      <b>{value(e.score)}</b>
                    </li>
                  )}
                </For>
              </ol>
            </Card>
          </Show>
        </Show>
      </Show>
    </Show>
  );
}
