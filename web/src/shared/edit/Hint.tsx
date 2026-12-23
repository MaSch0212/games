// A line over an editor's board that says how the tool in use works (Hive's line clues). Closed once, it never comes back.
import { createSignal, Show } from 'solid-js';
import { Bubble } from '../ui/Bubble';
import { markSeen, seen } from './once';

/** `id`: where it is remembered that it was closed. */
export function Hint(props: { id: string; children: string }) {
  const [gone, setGone] = createSignal(seen(props.id));
  return <Show when={!gone()}><Bubble icon="info" onClose={() => { markSeen(props.id); setGone(true); }}>{props.children}</Bubble></Show>;
}
