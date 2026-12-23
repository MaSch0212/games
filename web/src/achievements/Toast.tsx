// The pop-up that tells of an unlocked achievement (or of something else earned, like a new outfit): one at a time, on top of
// any page, gone after five seconds (or a tap on its cross). A tap anywhere else on it leads to what it tells of. It never
// takes the focus, so a level goes on being played with the keys. It lies over an open dialog too and stays in reach there
// (`data-ui-above`, shared/ui/overlay.ts): Tab leads into it, and it waits while the focus or the mouse is on it.
import { A } from '@solidjs/router';
import { createEffect, createSignal, on, onCleanup, onMount, Show } from 'solid-js';
import { Portal } from 'solid-js/web';
import { sfx } from '../shared/audio';
import { useCameFrom } from '../shared/BackLink';
import { Icon } from '../shared/Icon';
import { closeAll } from '../shared/ui/overlay';
import { Medal } from './Medal';
import { achievements as defaultStore, type Achievements, type Medal as MedalKind, type Unlock } from './store';
import { t } from './strings';
import './toast.css';

const SHOWN_MS = 5000;

export function AchievementToast(props: { store?: Achievements }) {
  const store = props.store ?? defaultStore;
  const current = (): Unlock | undefined => store.queue()[0];
  let heard: Unlock | undefined; // the one its sound played for: the queue changing behind it plays none
  createEffect(on(current, (u) => {
    if (u && u !== heard && !('notice' in u && u.notice.tone)) sfx('found');
    heard = u;
  }));
  return (
    <Show when={current()} keyed>
      {(u) => <Portal ref={(el) => { el.dataset.uiAbove = ''; el.style.display = 'contents'; }}><Shown unlock={u} next={() => store.shift()} /></Portal>}
    </Show>
  );
}

type Words = { tone?: string; medal: MedalKind; icon: string; kicker?: string; title: string; text: string; href: string };
function wordsOf(u: Unlock): Words {
  if ('notice' in u) return { medal: 'gold', ...u.notice };
  if ('welcome' in u) return { medal: 'gold', icon: 'trophy', title: u.welcome === 1 ? t('welcome1') : t('welcome', { n: u.welcome }), text: t('welcomeText'), href: '/achievements' };
  const { medal, goal } = u.def.tiers[u.tier];
  return {
    medal, icon: u.def.icon, kicker: t('unlockedMedal', { medal: t(medal) }), title: u.def.title(), text: u.def.text(goal),
    href: u.def.game === 'global' ? '/achievements' : `/achievements#${u.def.game}`,
  };
}

function Shown(props: { unlock: Unlock; next: () => void }) {
  const w = wordsOf(props.unlock), next = () => props.next();
  const cameFrom = useCameFrom();
  let el!: HTMLDivElement;
  // it goes after a while, but not from under the focus or the mouse
  let timer: ReturnType<typeof setTimeout> | undefined, left = SHOWN_MS, since = 0, gone = false, focused = false, hovered = false;
  const [waits, setWaits] = createSignal(false);
  const run = () => { since = performance.now(); timer = setTimeout(next, left); };
  const settle = () => {
    const hold = focused || hovered;
    if (gone || hold === waits()) return;
    setWaits(hold);
    if (hold) { clearTimeout(timer); left = Math.max(0, left - (performance.now() - since)); } else run();
  };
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
    <div class="ui-pop-place">
      <div class="ui-pop" ref={el} role="status" aria-live="polite" data-medal={w.tone ? undefined : w.medal} data-tone={w.tone} data-waits={waits() ? '' : undefined}
        onPointerEnter={(e) => { if (e.pointerType !== 'touch') { hovered = true; settle(); } }}
        onPointerLeave={() => { hovered = false; settle(); }}
        onFocusIn={(e) => { if (inside(e.relatedTarget)) return; from = e.relatedTarget as HTMLElement | null; focused = true; settle(); }}
        onFocusOut={(e) => { if (!inside(e.relatedTarget)) { focused = false; settle(); } }}>
        <A class="ui-pop-link" href={w.href} state={cameFrom()} onClick={follow}>
          <Show when={w.tone} fallback={<Medal medal={w.medal} icon={w.icon} big burst />}><Icon name={w.icon} class="ui-i ui-pop-icon" /></Show>
          <span class="ui-pop-text">
            <Show when={w.kicker}><span class="ui-pop-kicker">{w.kicker}</span></Show>
            <b>{w.title}</b>
            <span class="ui-pop-what">{w.text}</span>
          </span>
        </A>
        <button type="button" class="ui-pop-x" aria-label={t('close')} title={t('close')} data-sfx="close" onClick={next}><Icon name="x" class="ui-i" /></button>
        <i class="ui-pop-time" style={{ 'animation-duration': `${SHOWN_MS}ms` }} aria-hidden="true" />
      </div>
    </div>
  );
}
