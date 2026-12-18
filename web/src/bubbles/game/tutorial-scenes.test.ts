import { describe, expect, it } from 'vitest';
import { CLOUD, isCham, isCount, isWon, shoot, swapped } from '../core/engine.js';
import { aimAt, cellOf, SCENES, sceneLevel } from './tutorial-scenes.js';

/** What each scene's shots must do, so its card shows what its line says. */
const SHOWS: Record<string, (r: NonNullable<ReturnType<typeof shoot>>) => boolean> = {
  match: (r) => r.popped.length === 3,
  drop: (r) => r.dropped.length >= 2,
  swap: (r) => r.popped.length === 3,
  bounce: (r) => r.path.length > 2 && r.popped.length === 3,
  tall: (r) => r.state.top < 2,
  stars: (r) => isWon(r.state),
  stone: (r) => r.dropped.length >= 1,
  blast: (r) => r.blasts.length >= 2,
  breaker: (r) => r.rows.length === 1,
  wild: (r) => r.combos.length === 1,
  bomb: (r) => r.bombs.length === 1,
  pegs: (r) => r.path.some((p: { peg?: boolean }) => p.peg) && r.popped.length === 3,
  cloud: (r) => r.popped.some((i: number) => r.before[i] === CLOUD) && r.dropped.length >= 2,
  turn: (r) => r.lines.length === 1 && r.dropped.length >= 2,
  // one countdown pops; the other runs out and takes the bubbles around it to stone with it
  countdown: (r) => r.popped.some((i: number) => isCount(r.before[i])) && r.turned.some((i: number) => isCount(r.before[i])) && r.turned.length > 1,
  chameleon: (r) => r.popped.some((i: number) => isCham(r.before[i])) && r.popped.length >= 4,
};

describe('the tutorial scenes', () => {
  it.each(Object.keys(SCENES))('%s plays out as its card says', (id) => {
    let { L, st } = sceneLevel(id);
    let last = null;
    for (const s of SCENES[id].steps) {
      if (s === 'swap') { st = swapped(st); continue; }
      if (s === 'party') continue;
      const deg = aimAt(L, st, cellOf(s.at), s.via);
      expect(deg).not.toBeNull();
      last = shoot(L, st, deg!);
      expect(last).not.toBeNull();
      st = last!.state;
    }
    expect(SHOWS[id](last!)).toBe(true);
  });
});
