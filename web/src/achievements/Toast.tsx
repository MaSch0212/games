// The toast that tells of an unlocked achievement (or of something else earned, like a new outfit): one at a time, on top of any page, gone after a few seconds (or a
// tap on its close button). It never takes the focus, so a level goes on being played with the keys.
import { A } from '@solidjs/router';
import { createEffect, Match, on, onCleanup, Show, Switch } from 'solid-js';
import { sfx } from '../shared/audio';
import { useCameFrom } from '../shared/BackLink';
import { Icon } from '../shared/Icon';
import { Medal } from './Medal';
import { achievements as defaultStore, type Achievements, type Unlock } from './store';
import { t } from './strings';

const SHOWN_MS = 5000;

export function AchievementToast(props: { store?: Achievements }) {
  const store = props.store ?? defaultStore;
  const cameFrom = useCameFrom();
  const current = (): Unlock | undefined => store.queue()[0];
  let timer: ReturnType<typeof setTimeout> | undefined;
  const next = () => { clearTimeout(timer); store.shift(); };
  let heard: Unlock | undefined; // the toast its sound played for: the queue changing behind it plays none
  createEffect(on(current, (u) => {
    clearTimeout(timer);
    if (u) timer = setTimeout(next, SHOWN_MS);
    if (u && u !== heard) sfx('found');
    heard = u;
  }));
  onCleanup(() => clearTimeout(timer));

  return (
    <Show when={current()} keyed>
      {(u) => (
        <div class="ach-toast-wrap">
          <div class="ach-toast" role="status" aria-live="polite" data-medal={'def' in u ? u.def.tiers[u.tier].medal : 'gold'}>
            <Switch>
              <Match when={'notice' in u && u.notice}>
                {(n) => (
                  <>
                    <Medal medal="gold" icon={n().icon} big burst />
                    <span class="text">
                      <span class="kicker">{n().kicker}</span>
                      <b>{n().title}</b>
                      <span class="muted small">{n().text}</span>
                    </span>
                    <A class="ach-toast-link" href={n().href} state={cameFrom()} onClick={next}>{t('show')}</A>
                  </>
                )}
              </Match>
              <Match when={'welcome' in u}>
              <>
                <Medal medal="gold" icon="trophy" big burst />
                <span class="text">
                  <b>{'welcome' in u && u.welcome === 1 ? t('welcome1') : t('welcome', { n: 'welcome' in u ? u.welcome : 0 })}</b>
                  <span class="muted small">{t('welcomeText')}</span>
                </span>
                <A class="ach-toast-link" href="/achievements" state={cameFrom()} onClick={next}>{t('show')}</A>
              </>
              </Match>
              <Match when={'def' in u && u}>
              {(d) => (
                <>
                  <Medal medal={d().def.tiers[d().tier].medal} icon={d().def.icon} big burst />
                  <span class="text">
                    <span class="kicker">{t('unlockedMedal', { medal: t(d().def.tiers[d().tier].medal) })}</span>
                    <b>{d().def.title()}</b>
                    <span class="muted small">{d().def.text(d().def.tiers[d().tier].goal)}</span>
                  </span>
                  <A class="ach-toast-link" href={d().def.game === 'global' ? '/achievements' : `/achievements#${d().def.game}`} state={cameFrom()} onClick={next}>{t('show')}</A>
                </>
              )}
              </Match>
            </Switch>
            <button type="button" class="ach-toast-close" aria-label={t('close')} title={t('close')} onClick={next}><Icon name="plus" /></button>
            <i class="ach-toast-timer" style={{ 'animation-duration': `${SHOWN_MS}ms` }} aria-hidden="true" />
          </div>
        </div>
      )}
    </Show>
  );
}
