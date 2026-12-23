// The steps of a level in play as they are kept on the device (shared/play/kept.ts): 's' a swap, '80.5' a shot at that
// angle, '80.5:blast' one with a power-up. Played again they give the board and the undo history.
import { canPower, initialState, POWERS, shoot, shotsLeft, swapped } from '../core/engine.js';

type Level = Parameters<typeof initialState>[0];
type State = ReturnType<typeof initialState>;

export const shotStep = (deg: number, power: string | null) => (power ? `${deg}:${power}` : `${deg}`);
/** Without the last shot and the swaps after it: the board before it is what an undo shows. */
export const undoStep = (steps: string[]) => steps.slice(0, Math.max(0, steps.findLastIndex((s) => s !== 's')));

/** null: they do not fit this level, or it is over with them. */
export function replay(L: Level, steps: unknown): { state: State; history: State[]; swapped: boolean } | null {
  if (!Array.isArray(steps) || !steps.every((s) => typeof s === 'string')) return null;
  let state = initialState(L);
  const history: State[] = [];
  for (const step of steps as string[]) {
    if (step === 's') { state = swapped(state); continue; }
    const [angle, power = null] = step.split(':'), deg = Number(angle);
    if (!(deg >= 9 && deg <= 171) || (power && !(POWERS.includes(power) && canPower(L, state)))) return null;
    const shot = shoot(L, state, deg, power);
    if (!shot) return null;
    history.push(state);
    state = shot.state;
  }
  return state.left === 0 || shotsLeft(L, state) <= 0 ? null : { state, history, swapped: steps.includes('s') };
}
