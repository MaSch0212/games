import { A } from '@solidjs/router';
import { createMemo, createResource, Show } from 'solid-js';
import { Icon } from '../../shared/Icon';
import { VirtualGrid } from '../../shared/VirtualGrid';
import { t, tr } from '../i18n';
import { Pips } from '../Stars';
import { catalogVersion, loadCampaign } from '../state/levels';
import { save } from '../state/save';
import { testing } from '../state/testing';
import type { LevelFilters } from './filters';
import { LevelTile } from './LevelTile';
import { EggHunt, HolidayLevels, YearReview } from './HolidayCards';

export function LevelsTab(props: { filters: LevelFilters }) {
  const [levels] = createResource(catalogVersion, loadCampaign);
  const list = () => (levels.error ? [] : levels() ?? []);
  const next = createMemo(() => save.nextUp(list()));
  const done = createMemo(() => list().filter((l) => save.isDone(l)).length);
  const playable = (i: number) => testing() || save.isPlayable(list(), i);
  // locked levels have nothing to filter on
  const shown = createMemo(() => list()
    .map((level, i) => ({ level, i }))
    .filter(({ level, i }) => !props.filters.active() || (playable(i) && props.filters.passes(level))));
  const progress = () => t('progress', { done: done(), total: list().length });
  return (
    <>
      {/* next up, then the season's levels; while a filter is on, the levels only */}
      <Show when={!props.filters.active()}>
        <Show when={list().length}>
          <Show
            when={done() < list().length}
            fallback={
              <a class="continue">
                <div class="c-main"><div class="c-kicker">{progress()}</div><div class="c-title">{t('allDone')}</div><div class="muted">{t('allDoneText')}</div></div>
              </a>
            }
          >
            <A class="continue" href={`/sokoban/level/${next() + 1}`} data-tier={list()[next()].tier}>
              <div class="c-main">
                <div class="c-kicker">{t('nextUp')}</div>
                <div class="c-title">{t('levelNo', { n: next() + 1 })}</div>
                <div class="c-meta">
                  <span class="chip" data-tier={list()[next()].tier}>{tr('label.', list()[next()].label)} <span class="pips"><Pips tier={list()[next()].tier} /></span></span>
                  <span class="muted">{progress()}</span>
                </div>
              </div>
              <div class="c-go"><Icon name="play" /> {t('play')}</div>
            </A>
          </Show>
        </Show>
        <YearReview />
        <HolidayLevels />
        <EggHunt levels={list()} />
      </Show>
      <Show when={!levels.error} fallback={<div id="level-list" class="level-grid">{t('loadError', { msg: (levels.error as Error).message })}</div>}>
        {/* only the rows near the screen are drawn: over 700 tiles at once made older phones lag */}
        <VirtualGrid id="level-list" class="level-grid" items={shown()}>
          {({ level, i }) => <LevelTile level={level} number={i + 1} href={`/sokoban/level/${i + 1}${props.filters.query()}`} locked={!playable(i)} current={i === next()} />}
        </VirtualGrid>
      </Show>
      <Show when={list().length && !shown().length}><p class="muted center">{t('noMatch')}</p></Show>
    </>
  );
}
