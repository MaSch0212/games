// Whether the level can still be won, asked after every move in a web worker. Only levels with an extra that can take
// something away for good (core/solver.js canGoWrong) are asked about; only a proof counts, never a guess.
import { burnt } from '../core/play.js';
import { canGoWrong } from '../core/solver.js';
import type { Board, State } from '../core/types';
import type { Found } from './tips';

type Ask = (state: State) => Promise<Found>;

export function createStuckWatch(B: Board, ask: Ask, onChange: (stuck: boolean, back: number) => void) {
  const known = new WeakMap<State, Found['status']>(), watched = canGoWrong(B);
  let states: State[] = [], told = '', busy = false, gone = false;
  /** How many moves an undo has to take back to a position that is not proved lost; the first one is always worth a try. */
  const back = () => { let n = 0; while (n < states.length - 1 && known.get(states[states.length - 1 - n]!) === 'stuck') n++; return n; };
  const tell = () => {
    const stuck = known.get(states.at(-1)!) === 'stuck', n = back(), now = `${stuck} ${n}`;
    if (now !== told) { told = now; onChange(stuck, n); }
  };
  /** The newest position first; when that is lost, the ones before it until one is not. */
  async function work() {
    if (busy || gone) return;
    const next = states.at(-1 - back());
    if (!next || known.has(next) || states.length < 2) return;
    busy = true;
    const r = await ask(next);
    busy = false;
    if (gone) return;
    known.set(next, r.status);
    tell();
    void work();
  }
  return {
    /** The positions so far, the one on the board last. */
    look(now: State[]) {
      if (!watched) return;
      states = now;
      // a lost position stays lost; a burnt one needs no search
      if (burnt(B, now.at(-1)!) >= 0 || (now.length > 1 && known.get(now.at(-2)!) === 'stuck')) known.set(now.at(-1)!, 'stuck');
      tell();
      void work();
    },
    destroy() { gone = true; },
  };
}
