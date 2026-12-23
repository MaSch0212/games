// "Zen has moved": a message at the Endless tab, on every tab of the overview, for players who know Zen from before
// (state/zen-moved.ts). It covers no tab, the page stays usable, and it stays until it is answered or Zen is opened.
import { createEffect, createSignal, on, onCleanup, onMount, Show } from 'solid-js';
import type { Hub } from '../../shared/hub/game';
import { layout } from '../../shared/layout';
import { Bubble } from '../../shared/ui/Bubble';
import { zenFound, zenMoved } from '../state/zen-moved';
import { t } from './arcade-strings';
import './zen-moved.css';

type Box = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>;
type Size = { width: number; height: number };
export type Place = { left: number; top: number; point: 'down' | 'up' | 'left'; at: number };

/** Beside the row of tabs, its tip at the middle of `tab`: right of tabs on the left edge, below a bar on top, above one at the bottom. */
export function placeAtTab(tab: Box, tabs: Box, me: Size, win: Size): Place {
  const GAP = 14, EDGE = 12, within = (v: number, size: number, room: number) => Math.max(EDGE, Math.min(v, room - size - EDGE));
  const x = tab.left + tab.width / 2, y = tab.top + tab.height / 2, tip = (v: number, size: number) => Math.max(24, Math.min(v, size - 24));
  if (tabs.height > tabs.width) {
    const top = within(y - me.height / 2, me.height, win.height);
    return { left: tabs.left + tabs.width + GAP, top, point: 'left', at: tip(y - top, me.height) };
  }
  const left = within(x - me.width / 2, me.width, win.width), above = tabs.top > win.height / 2;
  return { left, top: above ? tabs.top - GAP - me.height : tabs.top + tabs.height + GAP, point: above ? 'down' : 'up', at: tip(x - left, me.width) };
}

function Message(props: { hub: Hub }) {
  let el!: HTMLDivElement;
  const [at, setAt] = createSignal<Place & { ring: Box }>();
  const look = () => {
    const tab = document.getElementById('tab-endless'), tabs = tab?.parentElement;
    if (!tab || !tabs) return;
    const ring = tab.getBoundingClientRect();
    setAt({ ...placeAtTab(ring, tabs.getBoundingClientRect(), { width: el.offsetWidth, height: el.offsetHeight }, { width: innerWidth, height: innerHeight }), ring });
  };
  onMount(() => {
    look();
    addEventListener('resize', look);
    // the tabs' names get their size after they are drawn, and a dot may come
    const ro = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(look);
    const tab = document.getElementById('tab-endless');
    for (const x of [el, tab, tab?.parentElement]) if (x) ro?.observe(x);
    createEffect(on(layout, () => requestAnimationFrame(look)));
    onCleanup(() => { removeEventListener('resize', look); ro?.disconnect(); });
  });
  return (
    <>
      <Show when={at()}>{(p) => <span class="ui-zen-ring" aria-hidden="true" style={{ left: `${p().ring.left}px`, top: `${p().ring.top}px`, width: `${p().ring.width}px`, height: `${p().ring.height}px` }} />}</Show>
      <div class="ui-zen-moved" ref={el} style={{ left: `${at()?.left ?? 12}px`, top: `${at()?.top ?? 12}px` }}>
        <Bubble icon="orbit" flow point={at()?.point} at={at()?.at} live="polite" actions={[
          { name: t('movedGo'), kind: 'gold', onClick: () => { zenFound(); props.hub.go('zen'); scrollTo(0, 0); } },
          { name: t('movedOk'), sfx: 'close', onClick: zenFound },
        ]}>
          <strong>{t('moved')}</strong><p>{t('movedText')}</p>
        </Bubble>
      </div>
    </>
  );
}

export const ZenMoved = (props: { hub: Hub }) => <Show when={zenMoved()}><Message hub={props.hub} /></Show>;
