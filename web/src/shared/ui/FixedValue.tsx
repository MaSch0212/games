// A value that changes while it is looked at (time, moves, points): its box keeps the width of the usual longest one
// and a longer one gets smaller, so nothing beside it ever moves.
import { createSignal, onCleanup, onMount } from 'solid-js';
import './fixed-value.css';

/** How much smaller a text of width `text` must be drawn to fit into `box` (1: as it is). */
export const fitScale = (box: number, text: number) => (box > 0 && text > box ? box / text : 1);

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
