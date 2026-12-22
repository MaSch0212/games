// Hive overview: the next level on top, then the campaign's levels as one grid in play order (as in the other games:
// the chapters that bring each clue stay in the order, unnamed).
import { A, useLocation, useNavigate } from '@solidjs/router';
import { createMemo, createSignal, For, Match, onMount, Show, Switch } from 'solid-js';
import { fitTabs } from '../../shared/fitTabs';
import { EndlessTab } from './EndlessTab';
import { ChallengesTab } from './ChallengesTab';
import { WorkshopTab } from './WorkshopTab';
import { HolidayLevels } from './HolidayBoard';
import { now } from '../../shared/holiday';
import { localToday, refreshDaily, todaysDaily } from '../state/daily';
import { BackLink } from '../../shared/BackLink';
import { HeadLinks } from '../../shared/account-ui';
import { Icon } from '../../shared/Icon';
import { createLevelFilters, filterText, Filters, goalText, nextUpOf } from '../../shared/LevelFilters';
import { UpdateNotice } from '../../shared/UpdateNotice';
import { VirtualGrid } from '../../shared/VirtualGrid';
import { missing } from '../state/filters';
import { usePageClass } from '../../shared/page';
import { testing } from '../../crates/state/testing';
import { t } from '../i18n';
import { LEVELS } from '../levels';
import { Badges, Pips, Stars, TipMark } from '../Stars';
import { save } from '../state/save';
import { progress } from '../state/progress';
import { HelpDialog } from '../game/HelpDialog';
import { GUIDE_ALL, taughtTechs } from '../game/guide-scenes.js';

const TABS = [
  { id: 'levels', icon: 'layout-grid', label: 'tabLevels' },
  { id: 'challenges', icon: 'trophy', label: 'tabChallenges' },
  { id: 'endless', icon: 'infinity', label: 'tabEndless' },
  { id: 'workshop', icon: 'hammer', label: 'tabWorkshop' },
] as const;
type Tab = (typeof TABS)[number]['id'];

/** The help's pages after the basics, in the campaign's order: each clue, and the other combs where they come in. */
/** Where the campaign's introduction ends: the main part's first level (core/campaign.js). */
const INTRO = LEVELS.findIndex((l) => l.chapter === 'main');
const HELP_FEATURES = ['radius', 'line', 'together', 'oct', 'apart', 'hidden', 'blocks', 'lineRun', 'hole', 'patch'];

export function HubPage() {
  usePageClass('hub', t('title'));
  const location = useLocation();
  const navigate = useNavigate();
  const tab = (): Tab => (['#daily', '#holidays', '#legacy'].includes(location.hash) ? 'challenges' : TABS.find((x) => `#${x.id}` === location.hash)?.id ?? 'levels');
  onMount(() => void refreshDaily());
  // today's challenge, while it is not won yet (not on the Challenges tab itself)
  const reminder = () => { const l = todaysDaily(localToday(now())); return l && !save.isDone(l) && tab() !== 'challenges' ? l : null; };
  const next = createMemo(() => save.nextUp(LEVELS));
  const done = createMemo(() => LEVELS.filter((l) => save.isDone(l)).length);
  const [help, setHelp] = createSignal(false);
  const found = () => HELP_FEATURES.filter((f) => testing() || save.seen(f));
  const playable = (i: number) => testing() || save.isPlayable(LEVELS, i);
  // the campaign's next level; once all are done the first still missing 3 stars, then Flawless, then Swift
  const up = createMemo(() => nextUpOf(LEVELS, (l) => save.isDone(l), next(), missing));
  const second = { filter: t('notSwift'), goal: t('goSwift') };
  const filters = createLevelFilters<(typeof LEVELS)[number]>(missing);
  const shown = createMemo(() => LEVELS.map((level, i) => ({ level, i }))
    .filter(({ level, i }) => !filters.active() || (playable(i) && filters.passes(level))));
  // the introduction (a chapter per clue, with its lessons) and the main part are two grids with a line between them;
  // a filter's matches are one list
  const split = () => !filters.active() && INTRO > 0;
  const tile = ({ level, i }: { level: (typeof LEVELS)[number]; i: number }) => {
    const lesson = !!(level.teach || level.lesson);
    return (
      <Show when={playable(i)} fallback={
        <button type="button" class="lvl" classList={{ lesson }} data-tier={level.tier} disabled aria-label={t('levelLocked', { n: i + 1 })}><span>{i + 1}</span><Icon name="lock" /></button>
      }>
        <A class="lvl" classList={{ lesson, done: save.isDone(level), current: i === up()?.i, 'in-play': progress.inProgress(level.id) }} data-tier={level.tier} href={`/hive/level/${i + 1}${filters.query()}`}
          title={lesson ? t('lesson') : undefined}>
          <span>{i + 1}</span>
          <span class="stars"><Stars n={save.starsOf(level)} assisted={save.assisted(level.id)} /></span>
          <span class="pips" title={t('label.' + level.label)}><Pips tier={level.tier} /></span>
          <Badges flawless={save.flawless(level.id)} swift={save.swift(level.id)} />
          <Show when={save.assisted(level.id)}><TipMark /></Show>
        </A>
      </Show>
    );
  };
  return (
    <>
      <div class="hub-top">
        <header>
          <BackLink href="/" label={t('back')} />
          <h1>{t('title')} <span class="beta-tag" title={t('betaTitle')}>{t('beta')}</span></h1>
          <HeadLinks game="hive" onHelp={() => setHelp(true)} />
        </header>
        <nav class="tabs" role="tablist" ref={(el) => onMount(() => fitTabs(el))}>
          <For each={TABS}>
            {(x) => (
              <button type="button" role="tab" aria-selected={tab() === x.id ? 'true' : 'false'} aria-label={t(x.label)}
                onClick={() => navigate(x.id === 'levels' ? '/hive' : x.id === 'challenges' ? '/hive#daily' : `/hive#${x.id}`, { replace: true, scroll: false })}>
                <Icon name={x.icon} /> <span class="tab-label">{t(x.label)}</span>
              </button>
            )}
          </For>
        </nav>
        <Show when={tab() !== 'challenges'}><Filters filters={filters} second={second} /></Show>
      </div>
      <Show when={reminder()}>
        {(l) => (
          <p class="daily-reminder" role="note">
            <Icon name="calendar-days" /> <span>{t('dailyReminder')}</span>{' '}
            <button type="button" class="primary" onClick={() => navigate(`/hive/daily/${l().date}`)}><Icon name="play" /> {t('play')}</button>
          </p>
        )}
      </Show>
      <UpdateNotice />
      <main>
        <section role="tabpanel">
        <Switch>
        <Match when={tab() === 'challenges'}><ChallengesTab view={location.hash === '#holidays' ? 'holidays' : location.hash === '#legacy' ? 'legacy' : 'daily'} /></Match>
        <Match when={tab() === 'endless'}><EndlessTab filters={filters} /></Match>
        <Match when={tab() === 'workshop'}><WorkshopTab filters={filters} /></Match>
        <Match when={tab() === 'levels'}>
          <Show when={!filters.active() && up()}>
            {(u) => {
              const lv = () => LEVELS[u().i];
              const playing = () => progress.inProgress(lv().id);
              return (
                <A class="continue" href={`/hive/level/${u().i + 1}`} data-tier={lv().tier}>
                  <div class="c-main">
                    <div class="c-kicker">{u().goal ? goalText(u().goal!, second) : playing() ? t('inPlay') : t('nextUp')}</div>
                    <div class="c-title">{t('level')} {u().i + 1}</div>
                    <div class="c-meta">
                      <span class="chip" data-tier={lv().tier}>{t('label.' + lv().label)} <span class="pips"><Pips tier={lv().tier} /></span></span>
                      <Show when={u().goal} fallback={<span class="muted">{t('progress', { done: done(), total: LEVELS.length })}</span>}>
                        <span class="c-score">
                          <span class="stars"><Stars n={save.starsOf(lv())} assisted={save.assisted(lv().id)} /></span>
                          <Badges flawless={save.flawless(lv().id)} swift={save.swift(lv().id)} />
                        </span>
                      </Show>
                    </div>
                  </div>
                  <div class="c-go"><Icon name="play" /> {playing() ? t('resume') : t('play')}</div>
                </A>
              );
            }}
          </Show>
          <Show when={!filters.active()}><HolidayLevels /></Show>
          <VirtualGrid id="level-list" class="level-grid" items={split() ? shown().slice(0, INTRO) : shown()}>{tile}</VirtualGrid>
          <Show when={split()}>
            <p class="lessons-end"><span>{t('lessonsEnd')}</span></p>
            <VirtualGrid id="level-list-main" class="level-grid" items={shown().slice(INTRO)}>{tile}</VirtualGrid>
          </Show>
          <Show when={!shown().length}><p class="muted center">{filterText('noMatch')}</p></Show>
        </Match>
        </Switch>
        </section>
      </main>
      <Show when={help()}>
        <HelpDialog basics feats={found()} taught={testing() ? [...GUIDE_ALL] : taughtTechs((key: string) => save.seen(key))} review onClose={() => setHelp(false)} />
      </Show>
    </>
  );
}
