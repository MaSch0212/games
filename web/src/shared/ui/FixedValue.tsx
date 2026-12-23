// A value that changes while it is looked at (time, moves, points): its box keeps the width of the usual longest one
// and a longer one gets smaller, so nothing beside it ever moves.
import { createEffect, createSignal, onCleanup, onMount } from 'solid-js';
import { layout } from '../layout';
import './fixed-value.css';

/** How much smaller a text of width `text` must be drawn to fit into `box` (1: as it is). */
export const fitScale = (box: number, text: number) => (box > 0 && text > box ? box / text : 1);

/** How a name is written into `box`: `base` px, less when it is too wide, and at the `least` size on two lines. */
export function fitText(box: number, text: number, base: number, least: number): { px: number; lines: 1 | 2 } {
  const px = base * fitScale(box, text);
  return px < least ? { px: least, lines: 2 } : { px, lines: 1 };
}

/** The least of the steps 0 to 3 that `fits`, each making a bar tighter; 3 when none does. */
export function tighten(fits: (level: number) => boolean): number {
  let level = 0;
  while (level < 3 && !fits(level)) level++;
  return level;
}

/** A title whose words change with the day, or a name, on one line: as large as its place says, smaller when it is longer; only at the `least` size it takes two
 * lines, or with `cut` ends in "…" there. */
export function FitLine(props: { text: string; least?: number; cut?: boolean }) {
  let box!: HTMLSpanElement, text!: HTMLSpanElement;
  const fit = () => {
    text.style.cssText = 'white-space: nowrap; max-width: none';
    const { px, lines } = fitText(box.clientWidth, text.offsetWidth, parseFloat(getComputedStyle(box).fontSize), props.least ?? 14);
    text.style.cssText = `font-size: ${px}px; white-space: ${lines === 1 || props.cut ? 'nowrap' : 'normal'}`;
  };
  onMount(() => {
    if (typeof ResizeObserver === 'undefined') return; // tests (jsdom)
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    createEffect(() => { props.text; layout(); fit(); });
    onCleanup(() => ro.disconnect());
  });
  return <span class="ui-fit" classList={{ 'ui-fit-cut': props.cut }} title={props.cut ? props.text : undefined} ref={box}><span ref={text}>{props.text}</span></span>;
}

/** `usual`: the longest value that is common, such as "59:59"; it sets the width. */
export function FixedValue(props: { value: string; usual: string; class?: string }) {
  let box!: HTMLSpanElement, text!: HTMLSpanElement;
  const [scale, setScale] = createSignal(1);
  onMount(() => {
    if (typeof ResizeObserver === 'undefined') return; // tests (jsdom)
    const ro = new ResizeObserver(() => setScale(fitScale(box.clientWidth, text.offsetWidth)));
    ro.observe(box); ro.observe(text);
    onCleanup(() => ro.disconnect());
  });
  return (
    <span class={`ui-fixed ${props.class ?? ''}`.trim()} ref={box}>
      <span class="ui-fixed-usual" aria-hidden="true">{props.usual}</span>
      <span class="ui-fixed-text" ref={text} style={{ transform: `translate(-50%, -50%) scale(${scale()})` }}>{props.value}</span>
    </span>
  );
}
