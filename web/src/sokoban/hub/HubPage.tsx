// Sokoban overview: "Levels" tab (next level on top, then all levels as one grid in play order), "Challenges" tab
// (Daily: one level a day, the weeks as floor plans; Holidays: the holiday levels), "Endless" tab (generated levels,
// newest first, loaded lazily) and "Workshop" tab (own and shared levels). While today's daily challenge is not solved,
// a reminder sits on top of everything but the daily challenges.
import { useLocation, useNavigate } from '@solidjs/router';
import { createSignal, For, Match, onCleanup, onMount, Show, Switch } from 'solid-js';
import { fitTabs } from '../../shared/fitTabs';
import { BackLink } from '../../shared/BackLink';
import { AccountPrompt, HeadLinks, SignInNotice, UsernamePrompt } from '../../shared/account-ui';
import { Icon } from '../../shared/Icon';
import { InstallHint } from '../../shared/InstallHint';
import { usePageClass } from '../../shared/page';
import { UpdateNotice } from '../../shared/UpdateNotice';
import { t } from '../i18n';
import { refreshDaily, todaysDaily } from '../state/daily';
import { save } from '../state/save';
import { setTesting, testing } from '../state/testing';
import { ChallengesTab, type ChallengesView } from './ChallengesTab';
import { EndlessTab } from './EndlessTab';
import { Filters } from '../../shared/LevelFilters';
import { createFilters } from './filters';
import { LevelsTab } from './LevelsTab';
import { useHubScroll } from './scroll';
import { WorkshopTab } from './WorkshopTab';
import { TutorialDialog } from '../game/TutorialDialog';
import { RULES } from '../game/TutorialScene';
import { controlsTutorial } from '../state/prefs';

const TABS = [
  { id: 'levels', icon: 'layout-grid', label: 'tabLevels' },
  { id: 'challenges', icon: 'trophy', label: 'tabChallenges' },
  { id: 'endless', icon: 'infinity', label: 'tabEndless' },
  { id: 'workshop', icon: 'hammer', label: 'tabWorkshop' },
];

export function HubPage() {
  usePageClass('hub', 'Sokoban');
  useHubScroll();
  const location = useLocation();
  const navigate = useNavigate();
  const filters = createFilters();
  const tab = () => (['#daily', '#holidays'].includes(location.hash) ? 'challenges' : ['#endless', '#workshop'].includes(location.hash) ? location.hash.slice(1) : 'levels');
  const view = (): ChallengesView => (location.hash === '#holidays' ? 'holidays' : 'daily');
  onMount(() => void refreshDaily());
  const filtered = () => tab() === 'levels' && filters.active(); // the Levels tab shows its levels only, then
  const reminder = () => { const l = todaysDaily(); return l && !save.isDone(l) && location.hash !== '#daily' ? l : null; };
  // The top part (header, tabs, filters) stays at the top while the list scrolls under it: it casts a shadow once
  // something is under it, and its height keeps focused tiles clear of it (scroll-padding-top).
  let top!: HTMLDivElement;
  const [under, setUnder] = createSignal(false);
  onMount(() => {
    const onScroll = () => setUnder(window.scrollY > 0);
    onScroll();
    addEventListener('scroll', onScroll, { passive: true });
    const size = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => document.documentElement.style.setProperty('--hub-top', `${top.offsetHeight}px`));
    size?.observe(top);
    onCleanup(() => { removeEventListener('scroll', onScroll); size?.disconnect(); document.documentElement.style.removeProperty('--hub-top'); });
  });
  // the help from the menu: the basics, every feature met so far (in testing mode, all of them) and the controls
  const [help, setHelp] = createSignal(false);
  const found = () => ['basic', ...Object.keys(RULES).filter((f) => f !== 'basic' && (testing() || save.seen(f))), controlsTutorial()];
  return (
    <>
      <div class="hub-top" classList={{ under: under() }} ref={top}>
        <header>
          <BackLink href="/" label={t('back')} />
          <h1>Sokoban</h1>
          <HeadLinks game="sokoban" onHelp={() => setHelp(true)} />
        </header>
        <nav class="tabs" role="tablist" ref={(el) => onMount(() => fitTabs(el))}>
          <For each={TABS}>
            {(x) => (
              <button type="button" role="tab" aria-selected={tab() === x.id ? 'true' : 'false'} aria-label={t(x.label)}
                onClick={() => navigate(x.id === 'levels' ? `/sokoban${filters.query()}` : x.id === 'challenges' ? '/sokoban#daily' : `/sokoban${filters.query()}#${x.id}`, { replace: true, scroll: false })}>
                <Icon name={x.icon} /> <span class="tab-label">{t(x.label)}</span>
              </button>
            )}
          </For>
        </nav>
        <Show when={tab() !== 'challenges'}><Filters filters={filters} /></Show>
      </div>
      {/* above the list: the testing note, today's challenge, the notes; while a filter is on, only the challenge */}
      <Show when={testing() && !filtered()}>
        <p class="testing-note" role="note">
          <Icon name="flask-conical" /> <span>{t('testingNote')}</span>{' '}
          <button type="button" onClick={() => setTesting(false)}>{t('testingOff')}</button>
        </p>
      </Show>
      <Show when={reminder()}>
        {(l) => (
          <p class="daily-reminder" role="note">
            <Icon name="calendar-days" /> <span>{t('dailyReminder')}</span>{' '}
            <button type="button" class="primary" onClick={() => navigate(`/sokoban/daily/${l().date}`)}><Icon name="play" /> {t('play')}</button>
          </p>
        )}
      </Show>
      <Show when={!filtered()}>
        <SignInNotice />
        <UpdateNotice />
        <InstallHint />
        <AccountPrompt />
        <UsernamePrompt />
      </Show>
      <main>
        <section role="tabpanel">
          <Switch>
            <Match when={tab() === 'levels'}><LevelsTab filters={filters} /></Match>
            <Match when={tab() === 'challenges'}><ChallengesTab view={view()} /></Match>
            <Match when={tab() === 'endless'}><EndlessTab filters={filters} /></Match>
            <Match when={tab() === 'workshop'}><WorkshopTab filters={filters} /></Match>
          </Switch>
        </section>
      </main>
      <Show when={help()}>
        <TutorialDialog features={found()} review onClose={() => setHelp(false)} />
      </Show>
    </>
  );
}
