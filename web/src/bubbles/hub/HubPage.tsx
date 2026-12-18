// Bubbles overview, in tabs: Levels (the next level on top, then all levels as one grid in play order), Endless
// (generated levels), Zen (a board without end) and Rush (a board that comes down).
import { A, useLocation, useNavigate } from '@solidjs/router';
import { createMemo, createSignal, For, Match, Show, Switch } from 'solid-js';
import { BackLink } from '../../shared/BackLink';
import { HeadLinks } from '../../shared/account-ui';
import { Icon } from '../../shared/Icon';
import { createLevelFilters, filterText, Filters } from '../../shared/LevelFilters';
import { missing } from '../state/filters';
import { VirtualGrid } from '../../shared/VirtualGrid';
import { usePageClass } from '../../shared/page';
import { setTesting, testing } from '../../sokoban/state/testing';
import { t, tr } from '../i18n';
import { LEVELS } from '../levels';
import { Badges, Pips, Stars } from '../Stars';
import { save } from '../state/save';
import { EndlessTab } from './EndlessTab';
import { HelpDialog } from '../game/HelpDialog';
import { ArcadeTab } from './ArcadeTab';

const TABS = [
  { id: 'levels', icon: 'layout-grid', label: 'tabLevels' },
  { id: 'endless', icon: 'infinity', label: 'tabEndless' },
  { id: 'zen', icon: 'orbit', label: 'tabZen' },
  { id: 'rush', icon: 'zap', label: 'tabRush' },
] as const;
type Tab = (typeof TABS)[number]['id'];

/** A chapter's name: the basics, a special feature's name, or the challenge. */

/** The special bubbles, in the order the campaign brings them. */
const HELP_FEATURES = ['stone', 'blast', 'breaker', 'wild', 'bomb', 'pegs'];

export function HubPage() {
  usePageClass('hub', t('title'));
  const location = useLocation();
  const navigate = useNavigate();
  const tab = (): Tab => (TABS.find((x) => `#${x.id}` === location.hash)?.id ?? 'levels');
  const next = createMemo(() => save.nextUp(LEVELS));
  const done = createMemo(() => LEVELS.filter((l) => save.isDone(l)).length);
  // the help from the menu: the basics and every special bubble met so far (in testing mode, all of them)
  const [help, setHelp] = createSignal(false);
  const found = () => HELP_FEATURES.filter((f) => testing() || save.seen(f));
  const playable = (i: number) => testing() || save.isPlayable(LEVELS, i);
  // one flat list, as in Sokoban; the filter shows only the open levels still missing what it asks for
  const filters = createLevelFilters<(typeof LEVELS)[number]>(missing);
  const shown = createMemo(() => LEVELS.map((level, i) => ({ level, i }))
    .filter(({ level, i }) => !filters.active() || (playable(i) && filters.passes(level))));
  const progress = () => t('progress', { done: done(), total: LEVELS.length });
  const up = () => LEVELS[next()];
  return (
    <>
      <div class="hub-top">
        <header>
          <BackLink href="/" label={t('back')} />
          <h1>{t('title')} <span class="beta-tag" title={t('betaTitle')}>{t('beta')}</span></h1>
          <HeadLinks onHelp={() => setHelp(true)} />
        </header>
        <nav class="tabs" role="tablist">
          <For each={TABS}>
            {(x) => (
              <button type="button" role="tab" aria-selected={tab() === x.id ? 'true' : 'false'} aria-label={t(x.label)}
                onClick={() => navigate(x.id === 'levels' ? '/bubbles' : `/bubbles#${x.id}`, { replace: true, scroll: false })}>
                <Icon name={x.icon} /> <span class="tab-label">{t(x.label)}</span>
              </button>
            )}
          </For>
        </nav>
        <Show when={tab() === 'levels'}><Filters filters={filters} /></Show>
      </div>
      <Show when={testing() && !(tab() === 'levels' && filters.active())}>
        <p class="testing-note" role="note">
          <Icon name="flask-conical" /> <span>{t('testingNote')}</span>{' '}
          <button type="button" onClick={() => setTesting(false)}>{t('testingOff')}</button>
        </p>
      </Show>
      <main>
        <section role="tabpanel">
        <Switch>
        <Match when={tab() === 'endless'}><EndlessTab /></Match>
        <Match when={tab() === 'zen'}><ArcadeTab mode="zen" /></Match>
        <Match when={tab() === 'rush'}><ArcadeTab mode="rush" /></Match>
        <Match when={tab() === 'levels'}>
        {/* next up; while a filter is on, the levels only */}
        <Show when={!filters.active()}>
        <Show
          when={done() < LEVELS.length}
          fallback={
            <a class="continue">
              <div class="c-main"><div class="c-kicker">{progress()}</div><div class="c-title">{t('allDone')}</div><div class="muted">{t('allDoneText')}</div></div>
            </a>
          }
        >
          <A class="continue" href={`/bubbles/level/${next() + 1}`} data-tier={up().tier}>
            <div class="c-main">
              <div class="c-kicker">{t('nextUp')}</div>
              <div class="c-title">{t('levelNo', { n: next() + 1 })}</div>
              <div class="c-meta">
                <span class="chip" data-tier={up().tier}>{tr('label.', up().label)} <span class="pips"><Pips tier={up().tier} /></span></span>
                <span class="muted">{progress()}</span>
              </div>
            </div>
            <div class="c-go"><Icon name="play" /> {t('play')}</div>
          </A>
        </Show>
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
              <A class="lvl" classList={{ done: save.isDone(level), current: i === next() }} data-tier={level.tier} href={`/bubbles/level/${i + 1}${filters.query()}`}>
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
