import { A } from '@solidjs/router';
import { createMemo, createResource, Show } from 'solid-js';
import { Icon } from '../../shared/Icon';
import { VirtualGrid } from '../../shared/VirtualGrid';
import { t, tr } from '../i18n';
import { Badges, Pips, Stars } from '../Stars';
import { catalogVersion, loadCampaign } from '../state/levels';
import { save } from '../state/save';
import { testing } from '../state/testing';
import { goalText, nextUpOf } from '../../shared/LevelFilters';
import { missing, type LevelFilters } from './filters';
import { LevelTile } from './LevelTile';
import { EggHunt, HolidayLevels, YearReview } from './HolidayCards';

export function LevelsTab(props: { filters: LevelFilters }) {
  const [levels] = createResource(catalogVersion, loadCampaign);
  const list = () => (levels.error ? [] : levels() ?? []);
  const next = createMemo(() => save.nextUp(list()));
  const done = createMemo(() => list().filter((l) => save.isDone(l)).length);
  // the campaign's next level; once all are done the first still missing 3 stars, then Flawless, then Optimal
  const up = createMemo(() => nextUpOf(list(), (l) => save.isDone(l), next(), missing));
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
        <Show when={up()}>
          {(u) => {
            const lv = () => list()[u().i];
            return (
              <A class="continue" href={`/sokoban/level/${u().i + 1}`} data-tier={lv().tier}>
                <div class="c-main">
                  <div class="c-kicker">{u().goal ? goalText(u().goal!) : t('nextUp')}</div>
                  <div class="c-title">{t('levelNo', { n: u().i + 1 })}</div>
                  <div class="c-meta">
                    <span class="chip" data-tier={lv().tier}>{tr('label.', lv().label)} <span class="pips"><Pips tier={lv().tier} /></span></span>
                    <Show when={u().goal} fallback={<span class="muted">{progress()}</span>}>
                      {/* the result so far, against what is still missing */}
                      <span class="c-score">
                        <span class="stars"><Stars n={save.starsOf(lv())} assisted={save.assisted(lv().id)} /></span>
                        <Badges flawless={save.flawless(lv().id)} optimal={save.optimal(lv().id)} />
                        <span class="muted">{t('resultsMoves', { n: save.best(lv().id) ?? 0 })}</span>
                      </span>
                    </Show>
                  </div>
                </div>
                <div class="c-go"><Icon name="play" /> {t('play')}</div>
              </A>
            );
          }}
        </Show>
        <YearReview />
        <HolidayLevels />
        <EggHunt levels={list()} />
      </Show>
      <Show when={!levels.error} fallback={<div id="level-list" class="level-grid">{t('loadError', { msg: (levels.error as Error).message })}</div>}>
        {/* only the rows near the screen are drawn: over 700 tiles at once made older phones lag */}
        <VirtualGrid id="level-list" class="level-grid" items={shown()}>
          {({ level, i }) => <LevelTile level={level} number={i + 1} href={`/sokoban/level/${i + 1}${props.filters.query()}`} locked={!playable(i)} current={i === up()?.i} />}
        </VirtualGrid>
      </Show>
      <Show when={list().length && !shown().length}><p class="muted center">{t('noMatch')}</p></Show>
    </>
  );
}
