import { describe, expect, it } from 'vitest';
import { compile } from '../core/board.js';
import { FEATURES } from '../core/features.js';
import { apply, start } from '../core/play.js';
import type { Happened, Layout, Move } from '../core/types';
import { EVENT_SOUNDS, FEATURE_SOUNDS, moveSounds } from './sounds';

const at = (x: number, y: number) => y * 5 + x;
/** What is heard when the moves are made one after the other. */
function heard(level: Layout, moves: Move[]) {
  const B = compile(level);
  if (B.errors) throw new Error(B.errors.join());
  let S = start(B);
  return moves.map((m) => { const ev: Happened = {}, before = S; S = apply(B, S, m, ev); expect(Object.keys(ev).filter((k) => !(k in EVENT_SOUNDS))).toEqual([]); return moveSounds(B, before, S, ev, false).map((s) => s.id); });
}
const rows = ['#####', '1...2', '#####'], none = '.....';

describe('escape sounds', () => {
  it('has a sound, or a reason for none, for every extra', () => {
    expect(FEATURES.filter((f: string) => !(f in FEATURE_SOUNDS)), 'add these to FEATURE_SOUNDS in sounds.ts (see docs/audio.md)').toEqual([]);
  });
  it('a block put down, one that leaves, one that loses its outer colour', () => {
    expect(heard({ rows, blocks: [none, '.A...', none], kinds: ['A12'], exits: [] }, [[0, at(2, 1)], [0, at(1, 1), 3], [0, at(3, 1), 1]])).toEqual([['block'], ['leave', 'peel'], ['leave', 'target']]);
  });
  it('ice, locks and shutters answer', () => {
    expect(heard({ rows, blocks: [none, '.A.B.', none], kinds: ['A1k', 'B2i1'], exits: [] }, [[0, at(1, 1), 3]])).toEqual([['leave', 'target', 'melt']]);
    expect(heard({ rows, blocks: [none, '.A.B.', none], kinds: ['A1k', 'B2l'], exits: [] }, [[0, at(1, 1), 3]])).toEqual([['leave', 'target', 'click']]);
    expect(heard({ rows: ['#####', 'A...2', '#####'], blocks: [none, '.A.B.', none], kinds: ['A1', 'B2'], exits: ['A1o'] }, [[0, at(2, 1)]])).toEqual([['block', 'gate']]);
  });
  it('a crate falls apart, a frozen and a locked exit open', () => {
    const wide = ['#####', 'A...2', '#####'], play = (kinds: string[], exit: string) => heard({ rows: wide, blocks: [none, '.ACB.', none], kinds, exits: [exit] }, [[1, at(3, 1), 1]]);
    expect(heard({ rows, blocks: [none, '.ACB.', none], kinds: ['A1', 'B2', 'C0c1'], exits: [] }, [[1, at(3, 1), 1]])).toEqual([['leave', 'target', 'smash']]);
    expect(play(['A1', 'B2', 'C0'], 'A1i1')).toEqual([['leave', 'target', 'melt']]);
    expect(play(['A1', 'B2k', 'C0'], 'A1l')).toEqual([['leave', 'target', 'click']]);
  });
});
