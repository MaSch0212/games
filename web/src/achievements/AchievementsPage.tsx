// The achievements: an overview over all games and a tab per game with its achievements in sections. The same page lies
// over a level (`over`); nothing in it leads away from there.
import { createResource, createSignal, Match, onMount, Show, Switch } from 'solid-js';
import { signedIn, signInEnabled, username } from '../shared/account';
import { Icon } from '../shared/Icon';
import { AppPage, useAppTab, type AppPageProps } from '../shared/page/AppPage';
import { Button } from '../shared/ui/Button';
import { Card } from '../shared/ui/Card';
import { Loading, Skeleton } from '../shared/ui/Loading';
import { OfflineLine } from '../shared/ui/StateCard';
import { testing } from '../crates/state/testing';
import { AllDialog, AllView, TopCollectors } from './Collectors';
import { GameTab } from './GameTab';
import { Overview } from './Overview';
import type { Opened } from './parts';
import { achievements } from './store';
import { lang, t } from './strings';
import { loadCollectors, loadStats, type Collectors } from './sync';
import './achievements.css';

type Game = { id: string; title: string; icon?: string; i18n?: Record<string, { title?: string }> };
/** What a game is called and its icon (web/public/games.json). */
export type GameName = { name: string; icon: string };

async function loadGames(): Promise<Game[]> {
  try {
    const res = await fetch('/games.json');
    return res.ok ? await res.json() : [];
  } catch {
    return [];
  }
}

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

  const game = (id: string): GameName => { const g = games()?.find((x) => x.id === id); return { name: g?.i18n?.[lang]?.title ?? g?.title ?? id, icon: g?.icon ?? 'gamepad-2' }; };
  const tabs = () => [{ id: 'overview', name: t('overview'), icon: 'medal' }, ...achievements.sources().map((s) => ({ id: s.game, ...game(s.game) }))];
  /** An address with a tab there is not (an old link) shows the first. */
  const tab = () => (achievements.sources().some((s) => s.game === asked()) ? asked() : 'overview');
  const source = () => achievements.sources().find((s) => s.game === tab());
  const go = (id: string) => { setEveryone(false); setTab(id); };
  const box = () => root.closest<HTMLElement>('.ui-page-over');
  const toGame = (id: string) => {
    go(id);
    (box() ?? window).scrollTo(0, 0);
    document.getElementById(`tab-${id}`)?.focus({ preventScroll: true }); // the card that was pressed is gone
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

  return (
    <AppPage page="achievements" tabs={tabs()} tab={tab()} onTab={go} over={props.over}>
      <div class="ui-ach" ref={root}>
        <Show when={testing()}><TestingPanel /></Show>
        <Switch fallback={<Overview game={game} onGame={toGame} stats={stats()} opened={opened} over={!!props.over} collectors={collectors()} />}>
          <Match when={source()} keyed>{(s) => <GameTab source={s} game={game(s.game)} stats={stats()} opened={opened} />}</Match>
          <Match when={props.over && everyone() && list()}>{(all) => <AllView all={all()} onBack={back} />}</Match>
        </Switch>
      </div>
      <Show when={!props.over && everyone() && list()}>{(all) => <AllDialog all={all()} onClose={() => setEveryone(false)} />}</Show>
    </AppPage>
  );
}
