// Hive overview: the next level on top, then the campaign's levels as one grid in play order (as in the other games:
// the chapters that bring each clue stay in the order, unnamed).
import { A } from '@solidjs/router';
import { createMemo, createSignal, Show } from 'solid-js';
import { BackLink } from '../../shared/BackLink';
import { HeadLinks } from '../../shared/account-ui';
import { Icon } from '../../shared/Icon';
import { createLevelFilters, filterText, Filters, goalText, nextUpOf } from '../../shared/LevelFilters';
import { VirtualGrid } from '../../shared/VirtualGrid';
import { missing } from '../state/filters';
import { usePageClass } from '../../shared/page';
import { testing } from '../../sokoban/state/testing';
import { t } from '../i18n';
import { LEVELS } from '../levels';
import { Badges, Pips, Stars, TipMark } from '../Stars';
import { save } from '../state/save';
import { progress } from '../state/progress';
import { HelpDialog } from '../game/HelpDialog';

const HELP_FEATURES = ['radius', 'line', 'together', 'apart', 'hidden', 'lineRun', 'hole'];

export function HubPage() {
  usePageClass('hub', t('title'));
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
  return (
    <>
      <div class="hub-top">
        <header>
          <BackLink href="/" label={t('back')} />
          <h1>{t('title')} <span class="beta-tag" title={t('betaTitle')}>{t('beta')}</span></h1>
          <HeadLinks game="hive" onHelp={() => setHelp(true)} />
        </header>
        <Filters filters={filters} second={second} />
      </div>
      <main>
        <section>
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
          <VirtualGrid id="level-list" class="level-grid" items={shown()}>
            {({ level, i }) => (
              <Show when={playable(i)} fallback={
                <button type="button" class="lvl" data-tier={level.tier} disabled aria-label={t('levelLocked', { n: i + 1 })}><span>{i + 1}</span><Icon name="lock" /></button>
              }>
                <A class="lvl" classList={{ done: save.isDone(level), current: i === up()?.i, 'in-play': progress.inProgress(level.id) }} data-tier={level.tier} href={`/hive/level/${i + 1}${filters.query()}`}>
                  <span>{i + 1}</span>
                  <span class="stars"><Stars n={save.starsOf(level)} assisted={save.assisted(level.id)} /></span>
                  <span class="pips" title={t('label.' + level.label)}><Pips tier={level.tier} /></span>
                  <Badges flawless={save.flawless(level.id)} swift={save.swift(level.id)} />
                  <Show when={save.assisted(level.id)}><TipMark /></Show>
                </A>
              </Show>
            )}
          </VirtualGrid>
          <Show when={!shown().length}><p class="muted center">{filterText('noMatch')}</p></Show>
        </section>
      </main>
      <Show when={help()}>
        <HelpDialog basics feats={found()} review onClose={() => setHelp(false)} />
      </Show>
    </>
  );
}
