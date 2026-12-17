// Bubbles overview: the next level on top, then all levels as one grid in play order.
import { A } from '@solidjs/router';
import { createMemo, For, Show } from 'solid-js';
import { BackLink } from '../../shared/BackLink';
import { HeadLinks } from '../../shared/account-ui';
import { Icon } from '../../shared/Icon';
import { usePageClass } from '../../shared/page';
import { setTesting, testing } from '../../sokoban/state/testing';
import { t, tr } from '../i18n';
import { LEVELS } from '../levels';
import { Badges, Pips, Stars } from '../Stars';
import { save } from '../state/save';

export function HubPage() {
  usePageClass('hub', t('title'));
  const next = createMemo(() => save.nextUp(LEVELS));
  const done = createMemo(() => LEVELS.filter((l) => save.isDone(l)).length);
  const playable = (i: number) => testing() || save.isPlayable(LEVELS, i);
  const progress = () => t('progress', { done: done(), total: LEVELS.length });
  const up = () => LEVELS[next()];
  return (
    <>
      <div class="hub-top">
        <header>
          <BackLink href="/" label={t('back')} />
          <h1>{t('title')} <span class="beta-tag" title={t('betaTitle')}>{t('beta')}</span></h1>
          <HeadLinks />
        </header>
      </div>
      <Show when={testing()}>
        <p class="testing-note" role="note">
          <Icon name="flask-conical" /> <span>{t('testingNote')}</span>{' '}
          <button type="button" onClick={() => setTesting(false)}>{t('testingOff')}</button>
        </p>
      </Show>
      <main>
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
        <div id="level-list" class="level-grid">
          <For each={LEVELS}>
            {(level, i) => (
              <Show
                when={playable(i())}
                fallback={
                  <button type="button" class="lvl" data-tier={level.tier} disabled aria-label={t('levelLocked', { n: i() + 1 })}>
                    <span>{i() + 1}</span><Icon name="lock" />
                  </button>
                }
              >
                <A class="lvl" classList={{ done: save.isDone(level), current: i() === next() }} data-tier={level.tier} href={`/bubbles/level/${i() + 1}`}>
                  <span>{i() + 1}</span>
                  <span class="stars"><Stars n={save.starsOf(level)} /></span>
                  <span class="pips" title={tr('label.', level.label)}><Pips tier={level.tier} /></span>
                  <Badges flawless={save.flawless(level.id)} optimal={save.optimal(level.id)} />
                </A>
              </Show>
            )}
          </For>
        </div>
      </main>
    </>
  );
}
