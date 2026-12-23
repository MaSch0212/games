// The toast that tells of an unlocked achievement (or of something else earned, like a new outfit): one at a time, on top of any page, gone after a few seconds (or a
// tap on its close button). It never takes the focus, so a level goes on being played with the keys. It lies over an open
// dialog too and stays in reach there (`data-ui-above`, shared/ui/overlay.ts): Tab leads into it, and it waits while the
// focus is in it.
import { A } from '@solidjs/router';
import { createEffect, Match, on, onCleanup, onMount, Show, Switch } from 'solid-js';
import { Portal } from 'solid-js/web';
import { sfx } from '../shared/audio';
import { useCameFrom } from '../shared/BackLink';
import { Icon } from '../shared/Icon';
import { closeAll } from '../shared/ui/overlay';
import { Medal } from './Medal';
import { achievements as defaultStore, type Achievements, type Unlock } from './store';
import { t } from './strings';

const SHOWN_MS = 5000;

export function AchievementToast(props: { store?: Achievements }) {
  const store = props.store ?? defaultStore;
  const current = (): Unlock | undefined => store.queue()[0];
  let heard: Unlock | undefined; // the toast its sound played for: the queue changing behind it plays none
  createEffect(on(current, (u) => {
    if (u && u !== heard) sfx('found');
    heard = u;
  }));
  return (
    <Show when={current()} keyed>
      {(u) => <Portal ref={(el) => { el.dataset.uiAbove = ''; el.style.display = 'contents'; }}><Shown unlock={u} next={() => store.shift()} /></Portal>}
    </Show>
  );
}

function Shown(props: { unlock: Unlock; next: () => void }) {
  const u = props.unlock, next = () => props.next();
  const cameFrom = useCameFrom();
  let el!: HTMLDivElement;
  // it goes after a while, but not from under the focus
  let timer: ReturnType<typeof setTimeout> | undefined, left = SHOWN_MS, since = 0, gone = false;
  const run = () => { if (gone) return; clearTimeout(timer); since = performance.now(); timer = setTimeout(next, left); };
  const wait = () => { clearTimeout(timer); left = Math.max(0, left - (performance.now() - since)); };
  /** what had the focus before it: gets it back */
  let from: HTMLElement | null = null;
  const inside = (t: EventTarget | null) => t instanceof Node && el.contains(t);
  onMount(run);
  onCleanup(() => {
    gone = true; // (the focus leaving it now starts nothing)
    clearTimeout(timer);
    if (inside(document.activeElement) && from?.isConnected) from.focus({ preventScroll: true });
  });
  /** Its link leaves the page: what is open over the page goes first (not when it opens in a tab of its own). */
  const follow = (e: MouseEvent) => {
    if (e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) closeAll();
    next();
  };
  return (
    <div class="ach-toast-wrap" ref={el}
      onFocusIn={(e) => { if (inside(e.relatedTarget)) return; from = e.relatedTarget as HTMLElement | null; wait(); }}
      onFocusOut={(e) => { if (!inside(e.relatedTarget)) run(); }}>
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
                <A class="ach-toast-link" href={n().href} state={cameFrom()} onClick={follow}>{t('show')}</A>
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
            <A class="ach-toast-link" href="/achievements" state={cameFrom()} onClick={follow}>{t('show')}</A>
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
              <A class="ach-toast-link" href={d().def.game === 'global' ? '/achievements' : `/achievements#${d().def.game}`} state={cameFrom()} onClick={follow}>{t('show')}</A>
            </>
          )}
          </Match>
        </Switch>
        <button type="button" class="ach-toast-close" aria-label={t('close')} title={t('close')} onClick={next}><Icon name="plus" /></button>
        <i class="ach-toast-timer" style={{ 'animation-duration': `${SHOWN_MS}ms` }} aria-hidden="true" />
      </div>
    </div>
  );
}
