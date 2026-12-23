// While something is on its way: grey shapes where it will stand, so nothing jumps. They wait 300 ms: what comes at once
// needs none, and shapes that only flash are worse than nothing.
import { createEffect, createSignal, onCleanup, Show, type JSX } from 'solid-js';
import { Pim } from './Pim';
import './base.css';
import './loading.css';

/** True once `when` has been true for `ms` without a break. */
export function late(when: () => boolean, ms = 300): () => boolean {
  const [on, setOn] = createSignal(false);
  createEffect(() => {
    setOn(false);
    if (!when()) return;
    const timer = setTimeout(() => setOn(true), ms);
    onCleanup(() => clearTimeout(timer));
  });
  return () => when() && on();
}

/** One grey shape. */
export const Skeleton = (props: { width?: string; height: number; round?: boolean }) => (
  <span class="ui-skeleton" style={{ width: props.width ?? '100%', height: `${props.height}px`, 'border-radius': props.round ? '999px' : undefined }} />
);

/** `shapes`: Skeletons as large as what comes; `label`: what comes, for screen readers. */
export function Loading(props: { when: boolean; label: string; shapes: JSX.Element; children: JSX.Element }) {
  const shown = late(() => props.when);
  return (
    <Show when={props.when} fallback={props.children}>
      <Show when={shown()}>
        <div class="ui-loading" aria-hidden="true">{props.shapes}</div>
        <span class="ui-unseen" role="status">{props.label}</span>
      </Show>
    </Show>
  );
}

/** In place of a board on its way: Pim, waiting. `now`: whoever shows it has waited already. */
export function PimLoading(props: { label: string; now?: boolean }) {
  const shown = late(() => !props.now);
  return <Show when={props.now || shown()}><div class="ui-pim-loading" role="status"><Pim mood="looking" size={110} motion="bob" /><span>{props.label}</span></div></Show>;
}
