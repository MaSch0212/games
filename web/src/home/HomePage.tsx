// The home page: what there is to say (Messages), where to carry on, today's challenges, the games, and the links to the
// release notes and the code. The games come from web/public/games.json, what is known of each from its own home.ts
// (home/game.ts), so a new game needs an entry there and that file. What comes first and when it stays put says home/pick.ts.
import { useLocation, useNavigate } from '@solidjs/router';
import { createEffect, createMemo, createResource, createSignal, on, Show, untrack } from 'solid-js';
import { signInEnabled } from '../shared/account';
import { useCameFrom } from '../shared/back';
import { feedbackOn, openFeedback } from '../shared/feedback';
import { fetchGames } from '../shared/games';
import { createI18n } from '../shared/i18n';
import { Icon } from '../shared/Icon';
import { layout } from '../shared/layout';
import { usePageClass } from '../shared/page';
import { PageFrame } from '../shared/page/PageFrame';
import { Button } from '../shared/ui/Button';
import { late } from '../shared/ui/Loading';
import { StateCard } from '../shared/ui/StateCard';
import { deployedVersion } from '../shared/versions';
import { CarryOn } from './CarryOn';
import { DoneButton, EditGames, editTitle } from './EditGames';
import { Games } from './Games';
import { Messages } from './Messages';
import { carryOn, todayOf, useHome, type Shown, type TodayNumbers } from './pick';
import { Today } from './Today';
import './home.css';

/** The project on GitHub: its releases (every change, from the changesets) and its code. */
const REPO = 'https://github.com/MaSch0212/games';
const EDIT = '#edit';

const { t } = createI18n({
  en: {
    title: 'Games', achievements: 'Achievements', leaderboard: 'Leaderboard', settings: 'Settings',
    loading: 'The games are loading', failed: 'The games didn’t load', failedText: 'There may be no connection right now. Try again in a moment.', again: 'Try again',
    hidden: 'All games are hidden', hiddenText: 'Their progress is kept.', edit: 'Edit',
    releases: 'Release notes', releasesTitle: 'Every change of every version, on GitHub. This server runs version {v}: a newer one is out there? Ask whoever runs it to update.', source: 'GitHub', sourceTitle: 'The source code of the games, on GitHub',
  },
  de: {
    title: 'Spiele', achievements: 'Erfolge', leaderboard: 'Bestenliste', settings: 'Einstellungen',
    loading: 'Die Spiele werden geladen', failed: 'Die Spiele wurden nicht geladen', failedText: 'Vielleicht gibt es gerade keine Verbindung. Versuche es gleich noch einmal.', again: 'Erneut versuchen',
    hidden: 'Alle Spiele sind ausgeblendet', hiddenText: 'Ihr Fortschritt bleibt erhalten.', edit: 'Bearbeiten',
    releases: 'Versionshinweise', releasesTitle: 'Jede Änderung jeder Version, auf GitHub. Dieser Server hat Version {v}: Gibt es eine neuere? Bitte den Betreiber, sie zu installieren.', sourceTitle: 'Der Quellcode der Spiele, auf GitHub',
  },
});

/** Stand in for the games until their list is there: they give the shapes their size and are never seen. */
const BLANK: Shown[] = [0, 1, 2, 3, 4].map((i) => ({ id: `blank-${i}`, title: '\u00a0', path: '/', game: { id: `blank-${i}`, title: '\u00a0', path: '/' }, view: null }));

const isSmall = () => layout() === 'phone' || layout() === 'phone-side';

type ContentProps = { favorites: Shown[]; more: Shown[]; hidden: number; today: TodayNumbers; carry: string[]; settled: boolean; onEdit: () => void };
/** Carry on, Today and the games. Until all has settled they are laid out unseen, with shapes in their place, so everything has its size from the start. */
export function HomeContent(props: ContentProps) {
  const slow = late(() => !props.settled);
  const games = createMemo(() => [...props.favorites, ...props.more]);
  const carry = createMemo(() => props.carry.flatMap((id) => games().find((g) => g.id === id) ?? []));
  const today = () => <Today games={games()} today={props.today} small={isSmall()} />;
  const carries = () => <CarryOn games={carry()} row={isSmall()} />;
  return (
    <>
      <Show when={slow()}><span class="ui-unseen" role="status">{t('loading')}</span></Show>
      <div class="home-content" classList={{ 'home-waits': !props.settled, 'home-shapes': slow() }} aria-hidden={props.settled ? undefined : 'true'}>
        <div class="home-top"><Show when={isSmall()} fallback={<>{carries()}{today()}</>}>{today()}{carries()}</Show></div>
        <Games favorites={props.favorites} more={props.more} hidden={props.hidden} small={isSmall()} onEdit={props.onEdit} />
      </div>
    </>
  );
}

export function HomePage() {
  usePageClass('home', t('title'));
  const cameFrom = useCameFrom();
  const location = useLocation<{ edit?: boolean }>();
  const navigate = useNavigate();
  const [list, { refetch }] = createResource(fetchGames);
  const games = () => (list.error ? [] : list() ?? []);
  const home = useHome(games);
  const blank = () => list.loading && !games().length;
  const failed = () => !!list.error && !list.loading;
  const wide = () => layout() === 'tablet-side' || layout() === 'desktop';

  // the edit view has an address, so that the device's way back closes it. `inside`: it was opened while this page was
  // there, whatever led to it (Edit, an announcement), so Done is that way back; `from`: how far down the page was then
  const view = createMemo<{ editing: boolean; inside: boolean; from: number }>((was) => {
    const editing = location.hash === EDIT;
    if (was?.editing === editing) return was;
    return { editing, inside: editing && !!was, from: editing && was ? scrollY : was?.from ?? 0 };
  });
  const editing = () => view().editing;
  // (the state is for a view opened from here that was loaded anew since)
  const edit = () => navigate(`/${EDIT}`, { state: { edit: true } });
  const done = () => (view().inside || location.state?.edit ? navigate(-1) : navigate('/', { replace: true }));
  const [closed, setClosed] = createSignal(false);
  createEffect(on(editing, (now, before) => {
    if (!before || now) return;
    home.rearrange();
    setClosed(true);
  }));
  // back to where the page was, and the focus to the button that opens the view (or to the one in its place), once that is in reach
  createEffect(() => {
    if (!closed() || !(home.settled() || failed())) return;
    setClosed(false);
    queueMicrotask(() => {
      const { from } = untrack(view);
      if (from) scrollTo(0, from);
      document.querySelector<HTMLElement>('.home-edit, .home-page .ui-state .ui-btn')?.focus({ preventScroll: true });
    });
  });

  const corner = (icon: string, name: string, href: string) => (
    <Button icon={icon} href={href} state={cameFrom()} label={name} shape={wide() ? 'pill' : 'round'}>{wide() ? name : undefined}</Button>
  );
  const Failed = () => <StateCard failed mood="shocked" title={t('failed')} text={t('failedText')} action={{ name: t('again'), icon: 'rotate-ccw', onClick: () => void refetch() }} />;
  /** On phones the edit view fills the screen: its name and Done stand in place of the title and the buttons. */
  const over = () => editing() && isSmall();
  return (
    <PageFrame class={`home-page ${over() ? 'home-page-edit' : ''}`.trim()} title={over() ? editTitle() : t('title')} icon={over() ? undefined : 'gamepad-2'} corner={
      <Show when={!over()} fallback={<DoneButton onDone={done} quiet={failed()} />}>
        {corner('medal', t('achievements'), '/achievements')}
        <Show when={signInEnabled()}>{corner('podium', t('leaderboard'), '/leaderboard')}</Show>
        {corner('settings', t('settings'), '/settings')}
      </Show>
    }>
      <Show when={!editing()}><Messages /></Show>
      <Show when={!editing()} fallback={
        <EditGames games={games()} small={isSmall()} focus={view().inside} onDone={done} loading={blank()} failed={failed()}>
          <Show when={failed()}><Failed /></Show>
        </EditGames>
      }>
        <Show when={!failed()} fallback={<Failed />}>
          <Show when={blank() || home.shown().length} fallback={
            <Show when={games().length}><StateCard mood="looking" title={t('hidden')} text={t('hiddenText')} action={{ name: t('edit'), icon: 'pencil', onClick: edit }} /></Show>
          }>
            <HomeContent favorites={home.groups().favorites} more={blank() ? BLANK : home.groups().more} hidden={home.groups().hidden.length} today={blank() ? todayOf(BLANK) : home.today()}
              carry={blank() ? carryOn(BLANK, {}, 1) : home.carry()} settled={home.settled()} onEdit={edit} />
          </Show>
        </Show>
      </Show>
      {/* the full release notes and the code, in a new tab (What's new shows only the big things); the version the server
          runs, so a player can tell whether their host is behind */}
      <Show when={!editing()}>
        <nav class="home-links">
          <a href={`${REPO}/releases`} target="_blank" rel="noopener" title={t('releasesTitle', { v: deployedVersion() })}>
            <Icon name="scroll-text" class="ui-i" /> {t('releases')} v{deployedVersion()}
          </a>
          <a href={REPO} target="_blank" rel="noopener" title={t('sourceTitle')}><Icon name="logo-github" class="ui-i" /> {t('source')}</a>
          <Show when={feedbackOn()}><button type="button" data-sfx="open" aria-haspopup="dialog" onClick={() => openFeedback({ place: 'Home page' })}><Icon name="megaphone" class="ui-i" /> Feedback</button></Show>
        </nav>
      </Show>
    </PageFrame>
  );
}
