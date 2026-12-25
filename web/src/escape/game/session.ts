// One attempt at a level: the moves made, undo and restart. The rules are core/play.js.
import { createSignal } from 'solid-js';
import { compile } from '../core/board.js';
import { allowed, apply, burnt, isWon, start } from '../core/play.js';
import type { Happened, Layout, Move, State } from '../core/types';

export function createSession(level: Layout) {
  const B = compile(level);
  if (B.errors) throw new Error(`Escape: not a level (${B.errors.join(', ')}): ${level.rows.join('/')}`);
  const [states, setStates] = createSignal<State[]>([start(B)]);
  let moves: Move[] = [];
  const [undone, setUndone] = createSignal(false);
  const state = () => states().at(-1)!;
  const lost = () => burnt(B, state());
  return {
    B, state,
    moves: () => state().moves,
    won: () => isWon(B, state()),
    /** the block whose fuse ran out, or -1 */
    lost,
    canUndo: () => states().length > 1,
    usedUndo: undone,
    history: states,
    /** Makes a move, when it is allowed: what it did, else null. */
    move(m: Move): Happened | null {
      if (!allowed(B, state(), m)) return null;
      const ev: Happened = {}, next = apply(B, state(), m, ev);
      moves.push(m);
      setStates([...states(), next]);
      return ev;
    },
    /** Takes back `n` moves: the first of them, the one made in the state that is back. */
    undo(n = 1): Move | undefined {
      const all = states(), k = Math.min(n, all.length - 1);
      if (!k) return undefined;
      const first = moves.at(-k);
      moves = moves.slice(0, -k);
      setUndone(true);
      setStates(all.slice(0, -k));
      return first;
    },
    restart() { moves = []; setUndone(false); setStates([start(B)]); },
    /** What to keep, to go on another time. */
    steps: () => ({ moves: moves.map((m) => [...m]), undone: undone() }),
    /** Plays kept steps from the start; false when they do not fit the level. */
    resume(k: { moves: Move[]; undone: boolean }): boolean {
      const all = [start(B)];
      for (const m of k.moves) { if (!allowed(B, all.at(-1)!, m)) return false; all.push(apply(B, all.at(-1)!, m)); }
      moves = [...k.moves];
      setUndone(!!k.undone);
      setStates(all);
      return true;
    },
  };
}
export type Session = ReturnType<typeof createSession>;
