// A tip or a mistake in words, beside the honey sign (note-place.ts says where). It stays until it is closed, and the board
// under it goes on.
import { createEffect, createSignal, onCleanup, onMount, type ComponentProps } from 'solid-js';
import { Bubble } from '../../shared/ui/Bubble';
import { placeNote, type Place } from './note-place';

/** `place`: the layout, the room and the sign now; `cells`: what it must not cover. */
export function Note(props: { place: () => Place; cells: () => Place['sign'][] } & Pick<ComponentProps<typeof Bubble>, 'kind' | 'icon' | 'actions' | 'children'>) {
  let el!: HTMLDivElement;
  const [at, setAt] = createSignal<ReturnType<typeof placeNote>>();
  const put = () => {
    const spot = placeNote(props.place(), (width) => { el.style.width = `${width}px`; return el.offsetHeight; }, props.cells());
    el.style.width = `${spot.width}px`;
    setAt(spot);
  };
  onMount(() => {
    const ro = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(put);
    ro?.observe(el);
    onCleanup(() => ro?.disconnect());
  });
  createEffect(() => { props.place(); props.cells(); queueMicrotask(put); });
  return (
    <div class="hive-note" ref={el} style={{ left: `${at()?.left ?? 0}px`, top: `${at()?.top ?? 0}px`, visibility: at() ? undefined : 'hidden' }}>
      <Bubble flow kind={props.kind} icon={props.icon} actions={props.actions}>{props.children}</Bubble>
    </div>
  );
}
