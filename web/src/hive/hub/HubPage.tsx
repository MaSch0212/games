// Hive overview: the next level on top, then the campaign's levels by chapter. (Challenges, Endless and the Workshop
// come with the rest of the frame: docs/superpowers/plans.)
import { A } from '@solidjs/router';
import { createMemo, createSignal, For, Show } from 'solid-js';
import { BackLink } from '../../shared/BackLink';
import { HeadLinks } from '../../shared/account-ui';
import { Icon } from '../../shared/Icon';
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
  // the levels by chapter, in play order
  const chapters = createMemo(() => {
    const out: { id: string; items: { i: number }[] }[] = [];
    LEVELS.forEach((l, i) => {
      const id = l.chapter ?? 'tail';
      if (!out.length || out[out.length - 1].id !== id) out.push({ id, items: [] });
      out[out.length - 1].items.push({ i });
    });
    return out;
  });
  return (
    <>
      <div class="hub-top">
        <header>
          <BackLink href="/" label={t('back')} />
          <h1>{t('title')} <span class="beta-tag" title={t('betaTitle')}>{t('beta')}</span></h1>
          <HeadLinks game="hive" onHelp={() => setHelp(true)} />
        </header>
      </div>
      <main>
        <section>
          <Show when={LEVELS[next()]}>
            {(lv) => (
              <A class="continue" href={`/hive/level/${next() + 1}`} data-tier={lv().tier}>
                <div class="c-main">
                  <div class="c-kicker">{progress.inProgress(lv().id) ? t('inPlay') : t('nextUp')}</div>
                  <div class="c-title">{t('level')} {next() + 1}</div>
                  <div class="c-meta">
                    <span class="chip" data-tier={lv().tier}>{t('label.' + lv().label)} <span class="pips"><Pips tier={lv().tier} /></span></span>
                    <span class="muted">{t('progress', { done: done(), total: LEVELS.length })}</span>
                  </div>
                </div>
                <div class="c-go"><Icon name="play" /> {progress.inProgress(lv().id) ? t('resume') : t('play')}</div>
              </A>
            )}
          </Show>
          <For each={chapters()}>
            {(ch) => (
              <>
                <h2 class="hive-chapter">{t('chapter.' + ch.id)}</h2>
                <div class="level-grid">
                  <For each={ch.items}>
                    {({ i }) => {
                      const level = LEVELS[i];
                      return (
                        <Show when={playable(i)} fallback={
                          <button type="button" class="lvl" data-tier={level.tier} disabled aria-label={t('locked')}><span>{i + 1}</span><Icon name="lock" /></button>
                        }>
                          <A class="lvl" classList={{ done: save.isDone(level), current: i === next(), 'in-play': progress.inProgress(level.id) }} data-tier={level.tier} href={`/hive/level/${i + 1}`}>
                            <span>{i + 1}</span>
                            <span class="stars"><Stars n={save.starsOf(level)} assisted={save.assisted(level.id)} /></span>
                            <span class="pips" title={t('label.' + level.label)}><Pips tier={level.tier} /></span>
                            <Badges flawless={save.flawless(level.id)} swift={save.swift(level.id)} />
                            <Show when={save.assisted(level.id)}><TipMark /></Show>
                          </A>
                        </Show>
                      );
                    }}
                  </For>
                </div>
              </>
            )}
          </For>
        </section>
      </main>
      <Show when={help()}>
        <HelpDialog basics feats={found()} review onClose={() => setHelp(false)} />
      </Show>
    </>
  );
}
