// One attempt at a level: the current state, the undo history and whether undo was used.
import { createSignal } from 'solid-js';
import { DIR_LIST, isWon, parseLevel, step } from '../core/engine.js';
import type { LevelDef } from '../state/types';

export type Dir = 'up' | 'down' | 'left' | 'right';

export function createSession(def: LevelDef) {
  const L = parseLevel(def.rows);
  const [state, setState] = createSignal<any>(L.start);
  const [moves, setMoves] = createSignal(0);
  const [depth, setDepth] = createSignal(0);
  const [won, setWon] = createSignal(false);
  const [usedUndo, setUsedUndo] = createSignal(false); // set when undo is used; restart or a new level clears it
  let history: any[] = [];

  const back = () => {
    setState(history.pop());
    setDepth(history.length);
    setMoves((m) => m - 1);
    setUsedUndo(true);
  };

  return {
    L,
    state,
    moves,
    won,
    usedUndo,
    canUndo: () => depth() > 0 && !won(),
    /** The step's event, or null when the move is not possible. pull: drag the box behind the player (uses a magnet). */
    move(dir: Dir, pull = false): any {
      if (won()) return null;
      const r = step(L, state(), DIR_LIST.indexOf(dir) + (pull ? 4 : 0));
      if (!r) return null;
      history.push(state());
      setDepth(history.length);
      setState(r.state);
      setMoves((m) => m + 1);
      if (isWon(L, r.state)) setWon(true);
      return r.ev;
    },
    undo() {
      if (!won() && history.length) back();
    },
    restart() {
      history = [];
      setDepth(0);
      setState(L.start);
      setMoves(0);
      setUsedUndo(false);
      setWon(false);
    },
    /** Undo back to the most recent state that `isStuck` accepts. */
    undoWhile(isStuck: (state: any) => boolean) {
      while (!won() && history.length && isStuck(state())) back();
    },
  };
}
