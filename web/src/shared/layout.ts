// Which of the five layouts is shown (docs/ui-style.md). One place decides, so every page changes at the same width;
// style sheets read it from <html>: [data-layout] for pages, [data-play] for play areas and editors.
import { createSignal } from 'solid-js';
import { touchScreen } from './prefs';

export type Layout = 'phone' | 'phone-side' | 'tablet' | 'tablet-side' | 'desktop';

export function layoutFor(width: number, height: number): Layout {
  if (width > height && height < 500) return 'phone-side';
  if (width < 600) return 'phone';
  if (width < 1000) return 'tablet';
  return width < 1280 ? 'tablet-side' : 'desktop';
}

/** A play area goes by the pointer too: a desktop's bar is for a mouse and keys, large tools at the edge for fingers. */
export function playLayoutFor(width: number, height: number, touch: boolean): Layout {
  const l = layoutFor(width, height);
  if (l !== 'tablet-side' && l !== 'desktop') return l;
  if (!touch) return 'desktop';
  return height > width ? 'tablet' : 'tablet-side';
}

const read = () => layoutFor(innerWidth, innerHeight);
const readPlay = () => playLayoutFor(innerWidth, innerHeight, touchScreen());
const [layout, setLayout] = createSignal<Layout>(read());
const [playLayout, setPlayLayout] = createSignal<Layout>(readPlay());
export { layout, playLayout };

/** Follows the window from now on (once, when the app starts). */
export function watchLayout() {
  const update = () => {
    const root = document.documentElement;
    root.dataset.layout = setLayout(read());
    root.dataset.play = setPlayLayout(readPlay());
  };
  update();
  addEventListener('resize', update);
  // turned or resized while out of sight: some browsers say nothing, or say it before the new size is known
  document.addEventListener('visibilitychange', update);
  window.visualViewport?.addEventListener('resize', update);
  // a mouse plugged in or out: the window stays as it is
  if (typeof matchMedia === 'function') matchMedia('(pointer: coarse)').addEventListener?.('change', update);
}
