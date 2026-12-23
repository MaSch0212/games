// The leaderboard: one board over all games, one per game and one per score-based mode (Bubbles Zen and Rush, apart
// from the overall one; their value is points or a time instead of a score from levels; and Hive's Legacy, the levels
// from before its difficulty was reworked, which adds into no other board). A game has one tab; its boards are a switch
// on top of it. Everyone can look; to be on it takes an account and a username (MyPlace.tsx).
import { createEffect, createResource, createSignal, For, on, onCleanup, onMount, Show } from 'solid-js';
import { signedIn, username } from '../shared/account';
import { SignInNotice } from '../shared/account-ui';
import { detectLang } from '../shared/i18n';
import { AppPage, useAppTab, type AppPageProps } from '../shared/page/AppPage';
import { Card } from '../shared/ui/Card';
import { Choice } from '../shared/ui/Choice';
import { Loading, Skeleton } from '../shared/ui/Loading';
import { StateCard } from '../shared/ui/StateCard';
import { hasList, List } from './Board';
import { keyOf, loadBoards, timed, type Board } from './boards';
import { How, MyPlace, nameless } from './MyPlace';
import { Podium } from './Podium';
import { EXPLAINED, t } from './strings';
import './leaderboard.css';

export { fmtTime, loadBoards, type Board, type Entry } from './boards';
export { Avatar } from '../shared/ui/Avatar';

/** An entry of web/public/games.json, as far as the tabs need it. */
type Game = { id: string; title: string; path?: string; icon?: string; i18n?: Record<string, { title?: string }> };

async function loadGames(): Promise<Game[]> {
  try {
    const res = await fetch('/games.json');
    return res.ok ? await res.json() : [];
  } catch {
    return [];
  }
}

/** A mode's sign in the switch; one without stands there by its name. */
const MODE_ICON: Record<string, string> = { zen: 'sparkles', rush: 'clock' };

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
  const lang = detectLang();
  const gameOf = (id: string) => games()?.find((g) => g.id === id);
  const title = (id: string) => (id === 'overall' ? t('overall') : gameOf(id)?.i18n?.[lang]?.title ?? gameOf(id)?.title ?? id);
  // until the boards are there, the games say which tabs there will be
  const ids = () => [...new Set(boards()?.map((b) => b.game) ?? ['overall', ...(games() ?? []).map((g) => g.id)])];
  /** the open board: the one in the address ("bubbles-rush"), else its game's own, else the overall one */
  const board = () => {
    const all = boards(), game = tab().split('-')[0];
    return all?.find((b) => keyOf(b) === tab()) ?? all?.find((b) => b.game === game && !b.mode) ?? all?.[0];
  };
  const open = () => board()?.game ?? ids().find((id) => id === tab().split('-')[0]) ?? 'overall';
  const siblings = () => boards()?.filter((b) => b.game === board()?.game) ?? [];
  const modeName = (b: Board) => (b.mode ? `${title(b.game)} ${t(`mode.${b.mode}`)}` : undefined);
  /** over a run that is timed: it is not saved, so signing in from here ends it */
  const run = () => !!props.over && boards()?.some((b) => keyOf(b) === props.start && timed(b));

  const Empty = (p: { b: Board }) => (
    <Show when={!nameless()} fallback={<Card class="board-none"><p>{t('empty')}</p></Card>}>
      <StateCard mood="happy" title={t('empty')} text={p.b.mode ? t('emptyMode', { mode: modeName(p.b) }) : t('emptyText')}
        action={props.over ? { name: t('play'), icon: 'play', onClick: props.over } : { name: t('play'), icon: 'play', href: `${gameOf(p.b.game)?.path ?? '/'}${p.b.mode ? `#${p.b.mode}` : ''}` }} />
    </Show>
  );

  return (
    <AppPage page="leaderboard" tabs={ids().map((id) => ({ id, name: title(id), icon: id === 'overall' ? 'podium' : gameOf(id)?.icon ?? 'gamepad-2' }))} tab={open()} onTab={setTab} over={props.over}>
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
                      <Show when={siblings().length > 1}>
                        <Choice wide gold label={t('boards')} value={keyOf(b())} onChange={setTab}
                          options={siblings().map((s) => ({ id: keyOf(s), name: t(`mode.${s.mode ?? 'main'}`), icon: s.mode && MODE_ICON[s.mode] }))} />
                      </Show>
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
