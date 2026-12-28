// One attempt at a level: the taps made, undo and restart. The rules are core/play.js.
import { createSignal } from 'solid-js';
import { compile } from '../core/board.js';
import { allowed, apply, happened, isOver, isWon, load, resultOf, start } from '../core/play.js';
import type { Happened, Layout, State, Tap } from '../core/types';

export function createSession(level: Layout) {
  const B = compile(level);
  if (B.errors) throw new Error(`Marbles: not a level (${B.errors.join(', ')}): ${level.rows.join('/')}`);
  const [states, setStates] = createSignal<State[]>([start(B)]);
  let taps: Tap[] = [];
  const [undone, setUndone] = createSignal(false);
  const state = () => states().at(-1)!;
  /** the belt has run over; nothing more can be opened then, also when the last box is out */
  const lost = () => isOver(B, state());
  return {
    B, state, lost,
    taps: () => state().taps,
    won: () => isWon(B, state()) && !lost(),
    /** Marbles on the belt now, and the most there were (the result). */
    belt: () => load(B, state()) * 3,
    made: () => resultOf(state()),
    canUndo: () => states().length > 1,
    usedUndo: undone,
    history: states,
    /** Opens a box, when it is free: what that did, else null. */
    tap(b: Tap): Happened | null {
      if (lost() || !allowed(B, state(), b)) return null;
      const ev = happened(), next = apply(B, state(), b, ev);
      taps.push(b);
      setStates([...states(), next]);
      return ev;
    },
    /** Takes back `n` taps; how many it were. */
    undo(n = 1): number {
      const all = states(), k = Math.min(n, all.length - 1);
      if (!k) return 0;
      taps = taps.slice(0, -k);
      setUndone(true);
      setStates(all.slice(0, -k));
      return k;
    },
    restart() { taps = []; setUndone(false); setStates([start(B)]); },
    /** What to keep, to go on another time. */
    steps: () => ({ taps: [...taps], undone: undone() }),
    /** Plays kept steps from the start; false when they do not fit the level. */
    resume(k: { taps: Tap[]; undone: boolean }): boolean {
      const all = [start(B)];
      for (const b of k.taps) { if (isOver(B, all.at(-1)!) || !allowed(B, all.at(-1)!, b)) return false; all.push(apply(B, all.at(-1)!, b)); }
      taps = [...k.taps];
      setUndone(!!k.undone);
      setStates(all);
      return true;
    },
  };
}
export type Session = ReturnType<typeof createSession>;
