// The moves of a level in play as they are kept on the device (shared/play/kept.ts): '12-13' a swap, 't5' a turn. Played
// again they give the board and the undo history.
import { initialState, isLost, isWon, play } from '../core/engine.js';
import type { Move } from '../levels';

type Level = Parameters<typeof initialState>[0];
type State = ReturnType<typeof initialState>;

export const moveText = (m: Move) => (m.kind === 'turn' ? `t${m.at}` : `${m.a}-${m.b}`);
export function moveOf(text: unknown): Move | null {
  const [, at, a, b] = (typeof text === 'string' && /^(?:t(\d+)|(\d+)-(\d+))$/.exec(text)) || [];
  return at ? { kind: 'turn', at: +at } : a && b ? { kind: 'swap', a: +a, b: +b } : null;
}

/** null: they do not fit this level, or it is over with them. */
export function replayed(L: Level, moves: unknown): { state: State; history: State[] } | null {
  if (!Array.isArray(moves)) return null;
  let state = initialState(L);
  const history: State[] = [];
  for (const text of moves) {
    const move = moveOf(text), r = move && play(L, state, move);
    if (!r) return null;
    history.push(state);
    state = r.state;
  }
  return isWon(L, state) || isLost(L, state) ? null : { state, history };
}
