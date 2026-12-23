// A place in a part that a caller may fill: its box is there only when something is in it. What is handed over is made
// once: reading `props.children` twice (once for a <Show when>, once inside it) makes it twice, with everything it does
// when it appears.
import { children, Show, type JSX } from 'solid-js';
import { Dynamic } from 'solid-js/web';

export const filled = (made: unknown[]) => made.some((x) => x !== null && x !== undefined && typeof x !== 'boolean' && x !== '');

export function Slot(props: { tag?: 'div' | 'span' | 'h2' | 'p'; class: string; children?: JSX.Element }) {
  const made = children(() => props.children);
  return <Show when={filled(made.toArray())}><Dynamic component={props.tag ?? 'div'} class={props.class}>{made()}</Dynamic></Show>;
}
