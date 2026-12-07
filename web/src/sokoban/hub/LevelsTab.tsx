import { A } from '@solidjs/router';
import { createMemo, createResource, For, Show } from 'solid-js';
import { Icon } from '../../shared/Icon';
import { t, tr } from '../i18n';
import { Pips } from '../Stars';
import { catalogVersion, loadCampaign } from '../state/levels';
import { save } from '../state/save';
import type { LevelFilters } from './Filters';
import { LevelTile } from './LevelTile';

export function LevelsTab(props: { filters: LevelFilters }) {
  const [levels] = createResource(catalogVersion, loadCampaign);
  const list = () => (levels.error ? [] : levels() ?? []);
  const unlocked = createMemo(() => save.maxUnlocked(list()));
  const done = createMemo(() => list().filter((l) => save.isDone(l)).length);
  // locked levels have nothing to filter on
  const shown = createMemo(() => list()
    .map((level, i) => ({ level, i }))
    .filter(({ level, i }) => !props.filters.active() || (i <= unlocked() && props.filters.passes(level))));
  const progress = () => t('progress', { done: done(), total: list().length });
  return (
    <>
      <Show when={list().length}>
        <Show
          when={done() < list().length}
          fallback={
            <a class="continue">
              <div class="c-main"><div class="c-kicker">{progress()}</div><div class="c-title">{t('allDone')}</div><div class="muted">{t('allDoneText')}</div></div>
            </a>
          }
        >
          <A class="continue" href={`/sokoban/level/${unlocked() + 1}`} data-tier={list()[unlocked()].tier}>
            <div class="c-main">
              <div class="c-kicker">{t('nextUp')}</div>
              <div class="c-title">{t('levelNo', { n: unlocked() + 1 })}</div>
              <div class="c-meta">
                <span class="chip" data-tier={list()[unlocked()].tier}>{tr('label.', list()[unlocked()].label)} <span class="pips"><Pips tier={list()[unlocked()].tier} /></span></span>
                <span class="muted">{progress()}</span>
              </div>
            </div>
            <div class="c-go"><Icon name="play" /> {t('play')}</div>
          </A>
        </Show>
      </Show>
      <div id="level-list" class="level-grid">
        <Show when={!levels.error} fallback={t('loadError', { msg: (levels.error as Error).message })}>
          <For each={shown()}>
            {({ level, i }) => <LevelTile level={level} number={i + 1} href={`/sokoban/level/${i + 1}`} locked={i > unlocked()} current={i === unlocked()} />}
          </For>
        </Show>
      </div>
      <Show when={list().length && !shown().length}><p class="muted center">{t('noMatch')}</p></Show>
    </>
  );
}
