// Bubbles overview, in tabs: Levels (the next level on top, then all levels as one grid in play order), Challenges (the
// daily challenges and the holiday levels, as in Crates, and Rush: a board that comes down), Zen (a board without end),
// Endless (generated levels) and Workshop (levels players build).
import { A, useLocation, useNavigate } from '@solidjs/router';
import { createMemo, createSignal, For, Match, onMount, Show, Switch } from 'solid-js';
import { fitTabs } from '../../shared/fitTabs';
import { BackLink } from '../../shared/BackLink';
import { HeadLinks } from '../../shared/account-ui';
import { Icon } from '../../shared/Icon';
import { createLevelFilters, filterText, Filters, goalText, nextUpOf } from '../../shared/LevelFilters';
import { missing } from '../state/filters';
import { UpdateNotice } from '../../shared/UpdateNotice';
import { VirtualGrid } from '../../shared/VirtualGrid';
import { usePageClass } from '../../shared/page';
import { setTesting, testing } from '../../crates/state/testing';
import { t, tr } from '../i18n';
import { LEVELS } from '../levels';
import { CHAPTERS } from '../core/features.js';
import { Badges, Pips, Stars } from '../Stars';
import { save } from '../state/save';
import { EndlessTab } from './EndlessTab';
import { HolidayLevels } from './HolidayBoard';
import { HelpDialog } from '../game/HelpDialog';
import { ArcadeTab } from './ArcadeTab';
import { ChallengesTab } from './ChallengesTab';
import { WorkshopTab } from './WorkshopTab';
import { now } from '../../shared/holiday';
import { localToday, refreshDaily, todaysDaily } from '../state/daily';

const TABS = [
  { id: 'levels', icon: 'layout-grid', label: 'tabLevels' },
  { id: 'challenges', icon: 'trophy', label: 'tabChallenges' },
  { id: 'zen', icon: 'orbit', label: 'tabZen' },
  { id: 'endless', icon: 'infinity', label: 'tabEndless' },
  { id: 'workshop', icon: 'hammer', label: 'tabWorkshop' },
] as const;
type Tab = (typeof TABS)[number]['id'];

/** The special bubbles, the fireflies and the power meter, in the order the campaign brings them. */
const HELP_FEATURES = CHAPTERS.filter((c) => c !== 'basics');

export function HubPage() {
  usePageClass('hub', t('title'));
  const location = useLocation();
  const navigate = useNavigate();
  const tab = (): Tab => (['#daily', '#holidays', '#rush'].includes(location.hash) ? 'challenges' : TABS.find((x) => `#${x.id}` === location.hash)?.id ?? 'levels');
  onMount(() => void refreshDaily());
  // today's challenge, while it is not won yet (not on the Challenges tab itself)
  const reminder = () => { const l = todaysDaily(localToday(now())); return l && !save.isDone(l) && tab() !== 'challenges' ? l : null; };
  const next = createMemo(() => save.nextUp(LEVELS));
  const done = createMemo(() => LEVELS.filter((l) => save.isDone(l)).length);
  // the campaign's next level; once all are done the first still missing 3 stars, then Flawless, then Optimal
  const up = createMemo(() => nextUpOf(LEVELS, (l) => save.isDone(l), next(), missing));
  // the help from the menu: the basics and every special bubble met so far (in testing mode, all of them)
  const [help, setHelp] = createSignal(false);
  const found = () => HELP_FEATURES.filter((f) => testing() || save.seen(f));
  const playable = (i: number) => testing() || save.isPlayable(LEVELS, i);
  // one flat list, as in Crates; the filter shows only the open levels still missing what it asks for
  const filters = createLevelFilters<(typeof LEVELS)[number]>(missing);
  const shown = createMemo(() => LEVELS.map((level, i) => ({ level, i }))
    .filter(({ level, i }) => !filters.active() || (playable(i) && filters.passes(level))));
  const progress = () => t('progress', { done: done(), total: LEVELS.length });
  return (
    <>
      <div class="hub-top">
        <header>
          <BackLink href="/" label={t('back')} />
          <h1>{t('title')} <span class="beta-tag" title={t('betaTitle')}>{t('beta')}</span></h1>
          <HeadLinks game="bubbles" onHelp={() => setHelp(true)} />
        </header>
        <nav class="tabs" role="tablist" ref={(el) => onMount(() => fitTabs(el))}>
          <For each={TABS}>
            {(x) => (
              <button type="button" role="tab" aria-selected={tab() === x.id ? 'true' : 'false'} aria-label={t(x.label)}
                onClick={() => navigate(x.id === 'levels' ? '/bubbles' : x.id === 'challenges' ? '/bubbles#daily' : `/bubbles#${x.id}`, { replace: true, scroll: false })}>
                <Icon name={x.icon} /> <span class="tab-label">{t(x.label)}</span>
              </button>
            )}
          </For>
        </nav>
        <Show when={tab() === 'levels' || tab() === 'endless' || tab() === 'workshop'}><Filters filters={filters} /></Show>
      </div>
      <Show when={testing() && !(tab() === 'levels' && filters.active())}>
        <p class="testing-note" role="note">
          <Icon name="flask-conical" /> <span>{t('testingNote')}</span>{' '}
          <button type="button" onClick={() => setTesting(false)}>{t('testingOff')}</button>
        </p>
      </Show>
      <Show when={reminder()}>
        {(l) => (
          <p class="daily-reminder" role="note">
            <Icon name="calendar-days" /> <span>{t('dailyReminder')}</span>{' '}
            <button type="button" class="primary" onClick={() => navigate(`/bubbles/daily/${l().date}`)}><Icon name="play" /> {t('play')}</button>
          </p>
        )}
      </Show>
      <UpdateNotice />
      <main>
        <section role="tabpanel">
        <Switch>
        <Match when={tab() === 'challenges'}><ChallengesTab view={location.hash === '#holidays' ? 'holidays' : location.hash === '#rush' ? 'rush' : 'daily'} /></Match>
        <Match when={tab() === 'endless'}><EndlessTab filters={filters} /></Match>
        <Match when={tab() === 'workshop'}><WorkshopTab filters={filters} /></Match>
        <Match when={tab() === 'zen'}><ArcadeTab mode="zen" /></Match>
        <Match when={tab() === 'levels'}>
        {/* next up; while a filter is on, the levels only */}
        <Show when={!filters.active()}>
        <Show when={up()}>
          {(u) => {
            const lv = () => LEVELS[u().i];
            return (
              <A class="continue" href={`/bubbles/level/${u().i + 1}`} data-tier={lv().tier}>
                <div class="c-main">
                  <div class="c-kicker">{u().goal ? goalText(u().goal!) : t('nextUp')}</div>
                  <div class="c-title">{t('levelNo', { n: u().i + 1 })}</div>
                  <div class="c-meta">
                    <span class="chip" data-tier={lv().tier}>{tr('label.', lv().label)} <span class="pips"><Pips tier={lv().tier} /></span></span>
                    <Show when={u().goal} fallback={<span class="muted">{progress()}</span>}>
                      {/* the result so far, against what is still missing */}
                      <span class="c-score">
                        <span class="stars"><Stars n={save.starsOf(lv())} /></span>
                        <Badges flawless={save.flawless(lv().id)} optimal={save.optimal(lv().id)} />
                        <span class="muted">{t('pointsN', { n: save.best(lv().id) ?? 0 })}</span>
                      </span>
                    </Show>
                  </div>
                </div>
                <div class="c-go"><Icon name="play" /> {t('play')}</div>
              </A>
            );
          }}
        </Show>
        {/* the holiday's own levels while it is on */}
        <HolidayLevels />
        </Show>
        <VirtualGrid id="level-list" class="level-grid" items={shown()}>
          {({ level, i }) => (
            <Show
              when={playable(i)}
              fallback={
                <button type="button" class="lvl" data-tier={level.tier} disabled aria-label={t('levelLocked', { n: i + 1 })}>
                  <span>{i + 1}</span><Icon name="lock" />
                </button>
              }
            >
              <A class="lvl" classList={{ done: save.isDone(level), current: i === up()?.i }} data-tier={level.tier} href={`/bubbles/level/${i + 1}${filters.query()}`}>
                <span>{i + 1}</span>
                <span class="stars"><Stars n={save.starsOf(level)} /></span>
                <span class="pips" title={tr('label.', level.label)}><Pips tier={level.tier} /></span>
                <Badges flawless={save.flawless(level.id)} optimal={save.optimal(level.id)} />
              </A>
            </Show>
          )}
        </VirtualGrid>
        <Show when={!shown().length}><p class="muted center">{filterText('noMatch')}</p></Show>
        </Match>
        </Switch>
        </section>
      </main>
      <Show when={help()}>
        <HelpDialog basics feats={found()} review onClose={() => setHelp(false)} />
      </Show>
    </>
  );
}
