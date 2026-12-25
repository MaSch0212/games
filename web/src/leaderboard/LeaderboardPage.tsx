// The leaderboard: one board over all games, one per game and one per score-based mode (Bubbles Zen and Rush, apart
// from the overall one; their value is points or a time instead of a score from levels; and Hive's Legacy, the levels
// from before its difficulty was reworked, which adds into no other board). A picker chooses the game, a second button
// beside it the board of a game with several. Everyone can look; to be on it takes an account and a username (MyPlace.tsx).
import { createEffect, createMemo, createResource, createSignal, For, on, onCleanup, onMount, Show } from 'solid-js';
import { signedIn, username } from '../shared/account';
import { SignInNotice } from '../shared/account-ui';
import { gameTitle, loadGames } from '../shared/games';
import { Icon } from '../shared/Icon';
import { AppPage, useAppTab, type AppPageProps } from '../shared/page/AppPage';
import { Button } from '../shared/ui/Button';
import { Card } from '../shared/ui/Card';
import { FitLine } from '../shared/ui/FixedValue';
import { GamePicker, type PickGame } from '../shared/ui/GamePicker';
import { Loading, Skeleton } from '../shared/ui/Loading';
import { Menu, MenuItem } from '../shared/ui/Menu';
import { StateCard } from '../shared/ui/StateCard';
import { hasList, List } from './Board';
import { fmt, keyOf, loadBoards, timed, type Board } from './boards';
import { How, MyPlace, nameless } from './MyPlace';
import { Podium } from './Podium';
import { EXPLAINED, t } from './strings';
import './leaderboard.css';

export { fmtTime, loadBoards, type Board, type Entry } from './boards';
export { Avatar } from '../shared/ui/Avatar';

/** A mode's sign in the list of boards; `main`: the levels. */
const MODE_ICON: Record<string, string> = { main: 'layout-grid', classic: 'gem', zen: 'orbit', rush: 'zap', whirl: 'rotate-cw', lanterns: 'lantern', dig: 'pickaxe', legacy: 'scroll-text' };
const boardName = (b: Board) => t(`mode.${b.mode ?? 'main'}`);

/** The boards; asked for again when someone else plays here now, or the player has just chosen a name. */
function useBoards() {
  const [boards, setBoards] = createSignal<Board[]>();
  const [failed, setFailed] = createSignal<false | 'offline' | 'failed'>(false), [busy, setBusy] = createSignal(false);
  let asked = 0;
  const load = async () => {
    const mine = ++asked;
    setBusy(true); setFailed(false);
    const got = await loadBoards().catch((e: unknown) => (e instanceof TypeError ? 'offline' as const : 'failed' as const));
    if (mine !== asked) return;
    if (typeof got === 'string') { setBoards(undefined); setFailed(got); } else setBoards(got);
    setBusy(false);
  };
  onMount(() => void load());
  createEffect(on([signedIn, username], () => void load(), { defer: true }));
  onCleanup(() => { asked++; });
  return { boards, failed, busy, load };
}

/** The button beside the picker, for a game with several boards: the open one's name, and a list of all with the own places. */
function BoardButton(props: { boards: Board[]; board: Board; onChange: (key: string) => void }) {
  let button!: HTMLElement;
  const [open, setOpen] = createSignal(false);
  const pick = (key: string) => {
    if (key === keyOf(props.board)) return;
    props.onChange(key);
    (button.closest('.ui-page-over') ?? window).scrollTo(0, 0); // as after the picker: a new board from its top
  };
  return (
    <>
      <Button class="ui-picker-button" ref={(el) => { button = el; }} label={`${t('boards')}: ${boardName(props.board)}`} popup="menu" expanded={open()} sfx={open() ? 'close' : 'open'} onClick={() => setOpen(!open())}>
        <FitLine text={boardName(props.board)} cut />
        <Icon name="chevron-down" class="ui-i ui-picker-more" />
      </Button>
      <Show when={open()}>
        <Menu anchor={button} label={t('boards')} onClose={() => setOpen(false)}>
          <For each={props.boards}>
            {(b) => (
              <MenuItem icon={MODE_ICON[b.mode ?? 'main']} checked={keyOf(b) === keyOf(props.board)} hint={b.me ? `#${fmt(b.me.rank)}` : undefined} onClick={() => pick(keyOf(b))}>
                {boardName(b)}
              </MenuItem>
            )}
          </For>
        </Menu>
      </Show>
    </>
  );
}

/** The own place, the three steps and the list, as shapes. */
const Shapes = () => (
  <div class="board-cols">
    <div class="board-first">
      <div class="board-shape-own"><Skeleton height={72} /></div>
      <div class="board-shape board-shape-steps"><For each={[120, 160, 96]}>{(h) => <span><Skeleton width="64px" height={13} /><Skeleton height={h} /></span>}</For></div>
    </div>
    <div class="board-rest">
      <div class="board-shape"><For each={[92, 70, 110, 84, 100, 76]}>{(w) => <span class="board-shape-row"><Skeleton width="38px" height={38} round /><Skeleton width={`${w}px`} height={13} /><Skeleton width="58px" height={13} /></span>}</For></div>
    </div>
  </div>
);

export function LeaderboardPage(props: AppPageProps) {
  const [tab, setTab] = useAppTab('leaderboard', 'overall', props);
  const { boards, failed, busy, load } = useBoards();
  const [games] = createResource(loadGames);
  const gameOf = (id: string) => games()?.find((g) => g.id === id);
  const title = (id: string) => { const game = gameOf(id); return game ? gameTitle(game) : id; };
  /** the open board: the one in the address ("bubbles-rush"), else its game's own, else the overall one */
  const board = () => {
    const all = boards(), game = tab().split('-')[0];
    return all?.find((b) => keyOf(b) === tab()) ?? all?.find((b) => b.game === game && !b.mode) ?? all?.[0];
  };
  // until the boards are there, the address says which game it will be
  const open = () => board()?.game ?? tab().split('-')[0];
  const siblings = () => boards()?.filter((b) => b.game === board()?.game) ?? [];
  const modeName = (b: Board) => (b.mode ? `${title(b.game)} ${t(`mode.${b.mode}`)}` : undefined);
  /** a game in the picker, with the own place on its main board */
  const entry = (id: string, name: string, icon: string): PickGame => {
    const rank = boards()?.find((b) => b.game === id && !b.mode)?.me?.rank;
    return { id, name, icon, ...(rank ? { value: `#${fmt(rank)}`, says: t('myPlace', { n: fmt(rank) }) } : {}) };
  };
  // the games with a board; all of them until the boards are there, and the boards' own where there is no list of games
  const picks = createMemo(() => {
    const listed = games() ?? [], all = boards();
    const ids = listed.length ? listed.map((g) => g.id).filter((id) => all?.some((b) => b.game === id) ?? true)
      : games.loading ? [] : [...new Set(all?.map((b) => b.game))].filter((id) => id !== 'overall');
    return ids.map((id) => entry(id, title(id), gameOf(id)?.icon ?? 'gamepad-2'));
  });
  /** over a run that is timed: it is not saved, so signing in from here ends it */
  const run = () => !!props.over && boards()?.some((b) => keyOf(b) === props.start && timed(b));

  const Empty = (p: { b: Board }) => (
    <Show when={!nameless()} fallback={<Card class="board-none"><p>{t('empty')}</p></Card>}>
      <StateCard mood="happy" title={t('empty')} text={p.b.mode ? t('emptyMode', { mode: modeName(p.b) }) : t('emptyText')}
        action={props.over ? { name: t('play'), icon: 'play', onClick: props.over } : { name: t('play'), icon: 'play', href: `${gameOf(p.b.game)?.path ?? '/'}${p.b.mode ? `#${p.b.mode}` : ''}` }} />
    </Show>
  );

  return (
    <AppPage page="leaderboard" over={props.over} picker={
      <>
        <GamePicker label={t('chooseGame')} all={entry('overall', t('overall'), 'podium')} games={picks()} value={open()} onChange={setTab} />
        <Show when={siblings().length > 1 && board()}>{(b) => <BoardButton boards={siblings()} board={b()} onChange={setTab} />}</Show>
      </>
    }>
      <Show when={!props.over}><SignInNotice /></Show>
      <div class="board">
        <Show when={!failed()} fallback={
          <div class="board-failed"><StateCard mood="shocked" failed large title={t(failed() || 'failed')} text={t(`${failed()}Text`)} action={{ name: t('retry'), icon: 'rotate-ccw', onClick: () => void load() }} /></div>
        }>
          <Loading when={!boards()} label={t('loading')} shapes={<Shapes />}>
            <Show when={board()}>
              {(b) => {
                const how = () => <Show when={EXPLAINED.includes(keyOf(b())) && keyOf(b())} keyed>{(key) => <How text={t(`how.${key}`)} />}</Show>;
                return (
                  <div class="board-cols">
                    <div class="board-first">
                      <MyPlace b={b()} busy={busy()} mode={modeName(b())} run={run()} />
                      <Show when={b().entries.length > 0 && keyOf(b())} keyed>{(_) => <Podium b={b()} />}</Show>
                      <Show when={hasList(b()) || !b().entries.length}><div class="board-last">{how()}</div></Show>
                    </div>
                    <div class="board-rest">
                      <Show when={b().entries.length} fallback={<Empty b={b()} />}>
                        <Show when={hasList(b())} fallback={how()}><List b={b()} /></Show>
                      </Show>
                    </div>
                  </div>
                );
              }}
            </Show>
          </Loading>
        </Show>
      </div>
    </AppPage>
  );
}
