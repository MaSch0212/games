// One attempt at a level: the current state, the undo history and whether undo was used.
import { createSignal } from 'solid-js';
import { DIR_LIST, isWon, parseLevel, step } from '../core/engine.js';
import type { LevelDef } from '../state/types';

export type Dir = 'up' | 'down' | 'left' | 'right';

/** The moves made as letters (u, d, l, r; a capital: a pull), and whether undo was used: all it takes to come back. */
export type Steps = { moves: string; undone: boolean };
const LETTERS: Record<Dir, string> = { up: 'u', down: 'd', left: 'l', right: 'r' };
const DIR_OF = Object.fromEntries(Object.entries(LETTERS).map(([d, c]) => [c, d])) as Record<string, Dir>;

export function createSession(def: LevelDef) {
  const L = parseLevel(def.rows);
  const [state, setState] = createSignal<any>(L.start);
  const [moves, setMoves] = createSignal(0);
  const [depth, setDepth] = createSignal(0);
  const [won, setWon] = createSignal(false);
  const [usedUndo, setUsedUndo] = createSignal(false); // set when undo is used; restart or a new level clears it
  let history: any[] = [], letters = '';

  const back = () => {
    setState(history.pop());
    letters = letters.slice(0, -1);
    setDepth(history.length);
    setMoves((m) => m - 1);
    setUsedUndo(true);
  };

  const restart = () => {
    history = [];
    letters = '';
    setDepth(0);
    setState(L.start);
    setMoves(0);
    setUsedUndo(false);
    setWon(false);
  };
  /** The step's event, or null when the move is not possible. pull: drag the box behind the player (uses a magnet). */
  const move = (dir: Dir, pull = false): any => {
    if (won()) return null;
    const r = step(L, state(), DIR_LIST.indexOf(dir) + (pull ? 4 : 0));
    if (!r) return null;
    history.push(state());
    letters += pull ? LETTERS[dir].toUpperCase() : LETTERS[dir];
    setDepth(history.length);
    setState(r.state);
    setMoves((m) => m + 1);
    if (isWon(L, r.state)) setWon(true);
    return r.ev;
  };

  return {
    L,
    state,
    moves,
    won,
    usedUndo,
    canUndo: () => depth() > 0 && !won(),
    move,
    undo() {
      if (!won() && history.length) back();
    },
    restart,
    steps: (): Steps => ({ moves: letters, undone: usedUndo() }),
    /** Plays kept steps again; `onMove` gets the event of each. false: they do not fit this level (or solve it), and it starts fresh. */
    resume(steps: Steps, onMove?: (ev: any) => void): boolean {
      restart();
      const fits = typeof steps.moves === 'string' && [...steps.moves].every((c) => { const dir = DIR_OF[c.toLowerCase()]; const ev = dir && move(dir, c !== c.toLowerCase()); if (ev) onMove?.(ev); return !!ev; });
      if (!fits || won()) { restart(); return false; }
      setUsedUndo(!!steps.undone);
      return true;
    },
    /** Undo back to the most recent state that `isStuck` accepts. */
    undoWhile(isStuck: (state: any) => boolean) {
      while (!won() && history.length && isStuck(state())) back();
    },
  };
}
