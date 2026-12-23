// A line over an editor's board that says how the tool in use works (Hive's line clues). Closed once, it never comes back.
import { createEffect, createSignal, onCleanup, Show } from 'solid-js';
import { Bubble } from '../ui/Bubble';
import { markSeen, seen } from './once';

/** `id`: where it is remembered that it was closed; `done`: the player did what it says, which closes it too; `ref`: its box, null once it is gone. */
export function Hint(props: { id: string; done?: boolean; ref?: (el: HTMLElement | null) => void; children: string }) {
  const [gone, setGone] = createSignal(seen(props.id));
  const close = () => { markSeen(props.id); setGone(true); };
  createEffect(() => { if (props.done && !gone()) close(); });
  const Box = () => {
    onCleanup(() => props.ref?.(null));
    return <div ref={(el) => props.ref?.(el)}><Bubble icon="info" onClose={close}>{props.children}</Bubble></div>;
  };
  return <Show when={!gone()}><Box /></Show>;
}
