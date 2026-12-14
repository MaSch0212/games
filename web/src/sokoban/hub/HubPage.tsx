// Sokoban overview: "Levels" tab (next level on top, then all levels as one grid in play order), "Endless" tab
// (generated levels, newest first, loaded lazily), "Workshop" tab (own and shared levels) and the temporary "AI lab" tab.
import { A, useLocation, useNavigate } from '@solidjs/router';
import { For, Match, Show, Switch } from 'solid-js';
import { AccountPrompt, HeadLinks, SignInNotice, UsernamePrompt } from '../../shared/account-ui';
import { Icon } from '../../shared/Icon';
import { InstallHint } from '../../shared/InstallHint';
import { usePageClass } from '../../shared/page';
import { UpdateNotice } from '../../shared/UpdateNotice';
import { t } from '../i18n';
import { LabTab } from '../lab/LabTab';
import { setTesting, testing } from '../state/testing';
import { EndlessTab } from './EndlessTab';
import { createFilters, Filters } from './Filters';
import { LevelsTab } from './LevelsTab';
import { WorkshopTab } from './WorkshopTab';

const TABS = [
  { id: 'levels', icon: 'layout-grid', label: 'tabLevels' },
  { id: 'endless', icon: 'infinity', label: 'tabEndless' },
  { id: 'workshop', icon: 'hammer', label: 'tabWorkshop' },
  { id: 'lab', icon: 'flask-conical', label: 'tabLab' },
];

export function HubPage() {
  usePageClass('hub', 'Sokoban');
  const location = useLocation();
  const navigate = useNavigate();
  const filters = createFilters();
  const tab = () => (['#endless', '#workshop', '#lab'].includes(location.hash) ? location.hash.slice(1) : 'levels');
  return (
    <>
      <header>
        <A href="/" class="back" end><Icon name="arrow-left" /> <span>{t('back')}</span></A>
        <h1>Sokoban</h1>
        <HeadLinks game="sokoban" fallback />
      </header>
      <p class="alpha-note" role="note"><span class="alpha-tag">Alpha</span> <span>{t('alphaNote')}</span></p>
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
            <Match when={tab() === 'lab'}><LabTab filters={filters} /></Match>
          </Switch>
        </section>
      </main>
    </>
  );
}
