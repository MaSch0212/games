// The home page: what there is to say (Messages), today's challenges of every game, a card per game, and the links to the
// release notes and the code. The games come from web/public/games.json, what is known of each from its own home.ts
// (home/game.ts), so a new game needs an entry there and that file.
import { createEffect, createMemo, createResource, createSignal, For, mapArray, Show } from 'solid-js';
import { signInEnabled } from '../shared/account';
import { useCameFrom } from '../shared/BackLink';
import { createI18n } from '../shared/i18n';
import { Icon } from '../shared/Icon';
import { layout } from '../shared/layout';
import { usePageClass } from '../shared/page';
import { PageFrame } from '../shared/page/PageFrame';
import { Button } from '../shared/ui/Button';
import { Loading, Skeleton } from '../shared/ui/Loading';
import { StateCard } from '../shared/ui/StateCard';
import { deployedVersion } from '../shared/versions';
import { openHome, viewOf, type GameHome } from './game';
import { GameCard, gameTitle, type Game } from './GameCard';
import { Messages } from './Messages';
import { TodayStrip } from './TodayStrip';
import './home.css';

/** The project on GitHub: its releases (every change, from the changesets) and its code. */
const REPO = 'https://github.com/MaSch0212/games';

const { t } = createI18n({
  en: {
    title: 'Games', achievements: 'Achievements', leaderboard: 'Leaderboard', settings: 'Settings',
    loading: 'The games are loading', failed: 'The games didn’t load', failedText: 'There may be no connection right now. Try again in a moment.', again: 'Try again',
    releases: 'Release notes', releasesTitle: 'Every change of every version, on GitHub. This server runs version {v}: a newer one is out there? Ask whoever runs it to update.', source: 'GitHub', sourceTitle: 'The source code of the games, on GitHub',
  },
  de: {
    title: 'Spiele', achievements: 'Erfolge', leaderboard: 'Bestenliste', settings: 'Einstellungen',
    loading: 'Die Spiele werden geladen', failed: 'Die Spiele wurden nicht geladen', failedText: 'Vielleicht gibt es gerade keine Verbindung. Versuche es gleich noch einmal.', again: 'Erneut versuchen',
    releases: 'Versionshinweise', releasesTitle: 'Jede Änderung jeder Version, auf GitHub. Dieser Server hat Version {v}: Gibt es eine neuere? Bitte den Betreiber, sie zu installieren.', sourceTitle: 'Der Quellcode der Spiele, auf GitHub',
  },
});

async function loadGames(): Promise<Game[]> {
  const res = await fetch('/games.json');
  const list: unknown = res.ok ? await res.json() : null;
  if (!Array.isArray(list)) throw new Error('no list of games');
  return list;
}

export function HomePage() {
  usePageClass('home', t('title'));
  const cameFrom = useCameFrom();
  const [list, { refetch }] = createResource(loadGames);
  const games = () => (list.error ? [] : list() ?? []);
  // undefined: on its way; null: it did not load
  const [homes, setHomes] = createSignal<Record<string, GameHome | null>>({});
  createEffect(() => { for (const g of games()) void openHome(g.id).then((home) => setHomes((all) => ({ ...all, [g.id]: home }))); });
  const shown = createMemo(mapArray(games, (game) => {
    const view = createMemo(() => viewOf(homes()[game.id]));
    return {
      game, id: game.id, title: gameTitle(game), icon: game.icon ?? 'gamepad-2', path: game.path,
      get view() { return view(); },
      get waiting() { return homes()[game.id] === undefined || view()?.ready === false; },
    };
  }));
  const wide = () => layout() === 'tablet-side' || layout() === 'desktop';
  const corner = (icon: string, name: string, href: string) => (
    <Button icon={icon} href={href} state={cameFrom()} label={name} shape={wide() ? 'pill' : 'round'}>{wide() ? name : undefined}</Button>
  );
  return (
    <PageFrame class="home-page" title={t('title')} icon="gamepad-2" corner={
      <>
        {corner('medal', t('achievements'), '/achievements')}
        <Show when={signInEnabled()}>{corner('podium', t('leaderboard'), '/leaderboard')}</Show>
        {corner('settings', t('settings'), '/settings')}
      </>
    }>
      <Messages />
      <Show when={!list.error || list.loading} fallback={
        <StateCard failed mood="shocked" title={t('failed')} text={t('failedText')} action={{ name: t('again'), icon: 'rotate-ccw', onClick: () => void refetch() }} />
      }>
        <Loading when={list.loading} label={t('loading')} shapes={<><Skeleton height={128} /><div class="home-games"><For each={[0, 1, 2]}>{() => <Skeleton height={158} />}</For></div></>}>
          <TodayStrip games={shown()} />
          <div class="home-games">
            <For each={shown()}>{(x) => <GameCard game={x.game} view={x.view} waiting={x.waiting} />}</For>
          </div>
        </Loading>
      </Show>
      {/* the full release notes and the code, in a new tab (What's new shows only the big things); the version the server
          runs, so a player can tell whether their host is behind */}
      <nav class="home-links">
        <a href={`${REPO}/releases`} target="_blank" rel="noopener" title={t('releasesTitle', { v: deployedVersion() })}>
          <Icon name="scroll-text" class="ui-i" /> {t('releases')} v{deployedVersion()}
        </a>
        <a href={REPO} target="_blank" rel="noopener" title={t('sourceTitle')}><Icon name="logo-github" class="ui-i" /> {t('source')}</a>
      </nav>
    </PageFrame>
  );
}
