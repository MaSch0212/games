// The achievements: an overview over all games and one game with its achievements in sections, chosen with the picker or on
// the overview's shelf. The same page lies over a level (`over`); nothing in it leads away from there.
import { createMemo, createResource, createSignal, Match, onMount, Show, Switch } from 'solid-js';
import { signedIn, signInEnabled, username } from '../shared/account';
import { gameTitle, loadGames } from '../shared/games';
import { Icon } from '../shared/Icon';
import { AppPage, useAppTab, type AppPageProps } from '../shared/page/AppPage';
import { Button } from '../shared/ui/Button';
import { Card } from '../shared/ui/Card';
import { GamePicker, type PickGame } from '../shared/ui/GamePicker';
import { Loading, Skeleton } from '../shared/ui/Loading';
import { OfflineLine } from '../shared/ui/StateCard';
import { testing } from '../crates/state/testing';
import { AllDialog, AllView, TopCollectors } from './Collectors';
import { GameTab } from './GameTab';
import { Overview } from './Overview';
import { countOf, fmt, type Opened } from './parts';
import { achievements, type Def } from './store';
import { t } from './strings';
import { loadCollectors, loadStats, type Collectors } from './sync';
import './achievements.css';

/** What a game is called and its icon (web/public/games.json). */
export type GameName = { name: string; icon: string };

function TestingPanel() {
  const sample = () => achievements.defs().find((d) => d.id === 'crates.steady-hands') ?? achievements.defs()[0];
  return (
    <Card class="ui-ach-testing">
      <p><Icon name="flask-conical" class="ui-i" /> {t('testing')}</p>
      <div>
        <Button onClick={() => achievements.resetTest()}>{t('testReset')}</Button>
        <Button onClick={() => achievements.resetTest(true)}>{t('testClear')}</Button>
        <Button onClick={() => { const d = sample(); if (d) achievements.push({ def: d, tier: d.tiers.length - 1 }); }}>{t('testToast')}</Button>
      </div>
    </Card>
  );
}

export function AchievementsPage(props: AppPageProps) {
  let root!: HTMLDivElement;
  const [asked, setTab] = useAppTab('achievements', 'overview', props);
  const [games] = createResource(loadGames);
  const [stats] = createResource(() => (signInEnabled() ? true : null), loadStats);
  // asked again when the player signs in, or takes or changes the name they are listed under
  const [players, { refetch }] = createResource(() => (signInEnabled() ? `${signedIn()} ${username() ?? ''}` : null), loadCollectors);
  const list = (): Collectors | null => { const p = players(); return p && p !== 'offline' ? p : null; };
  const [everyone, setEveryone] = createSignal(false);
  const [open, setOpen] = createSignal<ReadonlySet<string>>(new Set());
  const opened: Opened = { has: (key) => open().has(key), toggle: (key) => setOpen((s) => { const n = new Set(s); if (!n.delete(key)) n.add(key); return n; }) };
  onMount(() => void achievements.check());

  const game = (id: string): GameName => { const g = games()?.find((x) => x.id === id); return { name: g ? gameTitle(g) : id, icon: g?.icon ?? 'gamepad-2' }; };
  /** The games with achievements, in the order of games.json; kept until their names change, so the shelf's cards stay. */
  const listed = createMemo(() => {
    const at = (id: string) => { const i = games()?.findIndex((g) => g.id === id) ?? -1; return i < 0 ? Number.MAX_SAFE_INTEGER : i; };
    return [...achievements.sources()].sort((a, b) => at(a.game) - at(b.game)).map((s) => ({ id: s.game, ...game(s.game), defs: s.defs }));
  });
  const pick = (id: string, name: string, icon: string, defs: Def[]): PickGame => {
    const c = countOf(defs);
    return { id, name, icon, value: `${fmt(c.done)}/${fmt(c.total)}`, says: t('progress', { n: fmt(c.done), goal: fmt(c.total) }) };
  };
  /** An address with a game there is not (an old link) shows all of them. */
  const tab = () => (achievements.sources().some((s) => s.game === asked()) ? asked() : 'overview');
  const source = () => achievements.sources().find((s) => s.game === tab());
  const go = (id: string) => { setEveryone(false); setTab(id); };
  const box = () => root.closest<HTMLElement>('.ui-page-over');
  const toGame = (id: string) => {
    go(id);
    (box() ?? window).scrollTo(0, 0);
    // the card that was pressed is gone; the picker says which game is open now
    root.closest('.ui-page')?.querySelector<HTMLElement>('.ui-picker-button')?.focus({ preventScroll: true });
  };

  let before = 0; // how far down the overview was when everyone took its place
  const showAll = () => { before = box()?.scrollTop ?? 0; setEveryone(true); };
  const back = () => {
    setEveryone(false);
    queueMicrotask(() => {
      const el = box();
      if (el) el.scrollTop = before;
      root.querySelector<HTMLElement>('.ui-ach-all-button')?.focus({ preventScroll: true });
    });
  };
  const collectors = () => (
    <Show when={signInEnabled()}>
      <Loading when={players.loading && players() === undefined} label={t('collectorsLoading')} shapes={<Skeleton height={430} />}>
        <Show when={players() !== 'offline'} fallback={<OfflineLine text={t('collectorsOffline')} onRetry={() => void refetch()} />}>
          <Show when={list()}>{(all) => <TopCollectors all={all()} over={!!props.over} onAll={showAll} />}</Show>
        </Show>
      </Loading>
    </Show>
  );

  const picks = createMemo(() => listed().map((g) => pick(g.id, g.name, g.icon, g.defs)));

  return (
    <AppPage page="achievements" over={props.over} picker={
      <GamePicker label={t('chooseGame')} all={pick('overview', t('everyGame'), 'medal', achievements.defs())}
        games={picks()} value={tab()} onChange={go} />
    }>
      <div class="ui-ach" ref={root}>
        <Show when={testing()}><TestingPanel /></Show>
        <Switch fallback={<Overview games={listed()} game={game} onGame={toGame} stats={stats()} opened={opened} over={!!props.over} collectors={collectors()} />}>
          <Match when={source()} keyed>{(s) => <GameTab source={s} game={game(s.game)} stats={stats()} opened={opened} />}</Match>
          <Match when={props.over && everyone() && list()}>{(all) => <AllView all={all()} onBack={back} />}</Match>
        </Switch>
      </div>
      <Show when={!props.over && everyone() && list()}>{(all) => <AllDialog all={all()} onClose={() => setEveryone(false)} />}</Show>
    </AppPage>
  );
}
