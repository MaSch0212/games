// Sokoban overview: "Levels" tab (next level on top, then all levels as one grid in play order), "Endless" tab
// (generated levels, newest first, loaded lazily) and "Workshop" tab (own and shared levels).
import { useLocation, useNavigate } from '@solidjs/router';
import { For, Match, Show, Switch } from 'solid-js';
import { BackLink } from '../../shared/BackLink';
import { AccountPrompt, HeadLinks, SignInNotice, UsernamePrompt } from '../../shared/account-ui';
import { Icon } from '../../shared/Icon';
import { InstallHint } from '../../shared/InstallHint';
import { usePageClass } from '../../shared/page';
import { UpdateNotice } from '../../shared/UpdateNotice';
import { t } from '../i18n';
import { setTesting, testing } from '../state/testing';
import { EndlessTab } from './EndlessTab';
import { createFilters, Filters } from './Filters';
import { LevelsTab } from './LevelsTab';
import { useHubScroll } from './scroll';
import { WorkshopTab } from './WorkshopTab';

const TABS = [
  { id: 'levels', icon: 'layout-grid', label: 'tabLevels' },
  { id: 'endless', icon: 'infinity', label: 'tabEndless' },
  { id: 'workshop', icon: 'hammer', label: 'tabWorkshop' },
];

export function HubPage() {
  usePageClass('hub', 'Sokoban');
  useHubScroll();
  const location = useLocation();
  const navigate = useNavigate();
  const filters = createFilters();
  const tab = () => (['#endless', '#workshop'].includes(location.hash) ? location.hash.slice(1) : 'levels');
  return (
    <>
      <header>
        <BackLink href="/" label={t('back')} />
        <h1>Sokoban</h1>
        <HeadLinks game="sokoban" />
      </header>
      <Show when={testing()}>
        <p class="testing-note" role="note">
          <Icon name="flask-conical" /> <span>{t('testingNote')}</span>{' '}
          <button type="button" onClick={() => setTesting(false)}>{t('testingOff')}</button>
        </p>
      </Show>
      <SignInNotice />
      <UpdateNotice />
      <InstallHint />
      <AccountPrompt />
      <UsernamePrompt />
      <nav class="tabs" role="tablist">
        <For each={TABS}>
          {(x) => (
            <button type="button" role="tab" aria-selected={tab() === x.id ? 'true' : 'false'} aria-label={t(x.label)}
              onClick={() => navigate(x.id === 'levels' ? '/sokoban' : `/sokoban#${x.id}`, { replace: true, scroll: false })}>
              <Icon name={x.icon} /> <span class="tab-label">{t(x.label)}</span>
            </button>
          )}
        </For>
      </nav>
      <Filters filters={filters} />
      <main>
        <section role="tabpanel">
          <Switch>
            <Match when={tab() === 'levels'}><LevelsTab filters={filters} /></Match>
            <Match when={tab() === 'endless'}><EndlessTab filters={filters} /></Match>
            <Match when={tab() === 'workshop'}><WorkshopTab filters={filters} /></Match>
          </Switch>
        </section>
      </main>
    </>
  );
}
